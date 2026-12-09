# -*- coding: utf-8 -*-
"""Ponte de integrações externas do Finax Vision.

O sistema (Node.js) chama este script para tudo que conversa com o mundo de fora:

  cnpj.consultar    -> dados cadastrais e CNAEs de um CNPJ (BrasilAPI / Receita Federal)
  certificado.info  -> lê um certificado A1 (.pfx/.p12) e devolve titular e validade
  nfse.dps          -> monta o XML da DPS (Declaração de Prestação de Serviço) da NFS-e nacional

Protocolo: lê {"acao": "...", "dados": {...}} do stdin e responde
{"ok": true, "dados": ...} ou {"ok": false, "erro": "..."} no stdout.

A assinatura digital da DPS e a transmissão para a Sefin Nacional entram aqui na
próxima fase (ação nfse.transmitir), usando o certificado guardado pelo sistema.
"""
import base64
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from xml.etree import ElementTree as ET

NS_NFSE = "http://www.sped.fazenda.gov.br/nfse"
VERSAO_APLICATIVO = "FinaxVision-0.1"


def so_digitos(valor):
    return re.sub(r"\D", "", str(valor or ""))


# --------------------------------------------------------------------------- CNPJ
def cnpj_consultar(dados):
    import urllib.error
    import urllib.request

    cnpj = so_digitos(dados.get("cnpj"))
    if len(cnpj) != 14:
        raise ValueError("O CNPJ deve ter 14 dígitos.")
    pedido = urllib.request.Request(
        f"https://brasilapi.com.br/api/cnpj/v1/{cnpj}",
        headers={"User-Agent": "finaxvision-gestao/0.1", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(pedido, timeout=15) as resposta:
            j = json.load(resposta)
    except urllib.error.HTTPError as e:
        if e.code in (400, 404):
            raise ValueError("CNPJ não encontrado na base da Receita Federal.")
        if e.code == 429:
            raise ValueError("Muitas consultas seguidas. Aguarde um minuto e tente de novo.")
        raise ValueError(f"Consulta de CNPJ indisponível agora (HTTP {e.code}). Preencha manualmente.")
    except Exception:
        raise ValueError("Não foi possível consultar o CNPJ (sem internet ou serviço fora do ar). Preencha manualmente.")

    cnaes = []
    if j.get("cnae_fiscal"):
        cnaes.append({
            "codigo": so_digitos(j["cnae_fiscal"]).zfill(7),
            "descricao": j.get("cnae_fiscal_descricao") or "",
            "principal": True,
        })
    for c in j.get("cnaes_secundarios") or []:
        codigo = so_digitos(c.get("codigo"))
        if codigo and int(codigo) > 0:
            cnaes.append({"codigo": codigo.zfill(7), "descricao": c.get("descricao") or "", "principal": False})

    if j.get("opcao_pelo_mei"):
        regime = "mei"
    elif j.get("opcao_pelo_simples"):
        regime = "simples"
    else:
        regime = ""

    tipo_logradouro = (j.get("descricao_tipo_de_logradouro") or "").strip()
    logradouro = (j.get("logradouro") or "").strip()
    return {
        "cnpj": cnpj,
        "razao_social": j.get("razao_social") or "",
        "fantasia": j.get("nome_fantasia") or "",
        "situacao": j.get("descricao_situacao_cadastral") or "",
        "email": (j.get("email") or "").lower(),
        "telefone": so_digitos(j.get("ddd_telefone_1")),
        "cep": so_digitos(j.get("cep")),
        "endereco": f"{tipo_logradouro} {logradouro}".strip(),
        "numero": j.get("numero") or "",
        "bairro": j.get("bairro") or "",
        "cidade": j.get("municipio") or "",
        "uf": j.get("uf") or "",
        "cod_municipio": so_digitos(j.get("codigo_municipio_ibge")),
        "regime": regime,
        "cnaes": cnaes,
    }


# --------------------------------------------------------------------------- Certificado
def certificado_info(dados):
    from cryptography.hazmat.primitives.serialization import pkcs12
    from cryptography.x509.oid import NameOID

    try:
        bruto = base64.b64decode(dados.get("pfx") or "", validate=False)
    except Exception:
        raise ValueError("Arquivo de certificado inválido.")
    if not bruto:
        raise ValueError("Envie o arquivo do certificado (.pfx ou .p12).")
    senha = (dados.get("senha") or "").encode("utf-8")
    try:
        chave, cert, _ = pkcs12.load_key_and_certificates(bruto, senha or None)
    except Exception:
        raise ValueError("Não foi possível abrir o certificado. Confira a senha e se o arquivo é um A1 (.pfx ou .p12).")
    if cert is None:
        raise ValueError("O arquivo não contém um certificado.")

    def nome_comum(nome):
        attrs = nome.get_attributes_for_oid(NameOID.COMMON_NAME)
        return attrs[0].value if attrs else ""

    titular = nome_comum(cert.subject)
    # Padrão ICP-Brasil: "RAZAO SOCIAL:CNPJ" (e-CNPJ) ou "NOME:CPF" (e-CPF).
    m = re.search(r":(\d{14}|\d{11})$", titular)
    return {
        "titular": titular.split(":")[0].strip() if m else titular,
        "documento": m.group(1) if m else "",
        "emissor": nome_comum(cert.issuer),
        "serie": format(cert.serial_number, "X"),
        "valido_de": cert.not_valid_before_utc.isoformat(),
        "valido_ate": cert.not_valid_after_utc.isoformat(),
        "tem_chave_privada": chave is not None,
    }


# --------------------------------------------------------------------------- NFS-e (DPS)
def _no(pai, nome, texto=None):
    e = ET.SubElement(pai, nome)
    if texto is not None:
        e.text = str(texto)
    return e


def _dps(empresa, fiscal, nota, ambiente):
    cnpj = so_digitos(empresa.get("cnpj"))
    municipio = so_digitos(empresa.get("cod_municipio"))
    serie = so_digitos(nota.get("serie") or fiscal.get("serie") or "1") or "1"
    numero = int(nota["numero"])
    # Id = "DPS" + município emissor (7) + tipo de inscrição (2 = CNPJ) + inscrição (14) + série (5) + número (15)
    id_dps = f"DPS{municipio.zfill(7)}2{cnpj.zfill(14)}{serie.zfill(5)}{str(numero).zfill(15)}"

    dps = ET.Element("DPS", {"xmlns": NS_NFSE, "versao": "1.00"})
    inf = _no(dps, "infDPS")
    inf.set("Id", id_dps)
    _no(inf, "tpAmb", ambiente)
    _no(inf, "dhEmi", datetime.now(timezone(timedelta(hours=-3))).replace(microsecond=0).isoformat())
    _no(inf, "verAplic", VERSAO_APLICATIVO)
    _no(inf, "serie", serie)
    _no(inf, "nDPS", numero)
    _no(inf, "dCompet", (nota.get("competencia") or "")[:10])
    _no(inf, "tpEmit", "1")  # 1 = prestador
    _no(inf, "cLocEmi", municipio)

    prest = _no(inf, "prest")
    _no(prest, "CNPJ", cnpj)
    if empresa.get("inscricao_municipal"):
        _no(prest, "IM", so_digitos(empresa["inscricao_municipal"]))
    if so_digitos(empresa.get("telefone")):
        _no(prest, "fone", so_digitos(empresa["telefone"]))
    if empresa.get("email"):
        _no(prest, "email", empresa["email"])
    reg = _no(prest, "regTrib")
    regime = empresa.get("regime") or ""
    _no(reg, "opSimpNac", {"mei": "2", "simples": "3"}.get(regime, "1"))
    if regime == "simples":
        _no(reg, "regApTribSN", "1")
    _no(reg, "regEspTrib", "0")

    toma = _no(inf, "toma")
    doc = so_digitos(nota.get("tomador_doc"))
    if len(doc) == 14:
        _no(toma, "CNPJ", doc)
    elif len(doc) == 11:
        _no(toma, "CPF", doc)
    _no(toma, "xNome", nota.get("tomador_nome") or "")
    t = nota.get("tomador") or {}
    if so_digitos(t.get("cod_municipio")) and so_digitos(t.get("cep")) and t.get("endereco"):
        end = _no(toma, "end")
        nac = _no(end, "endNac")
        _no(nac, "cMun", so_digitos(t["cod_municipio"]))
        _no(nac, "CEP", so_digitos(t["cep"]))
        _no(end, "xLgr", t["endereco"])
        _no(end, "nro", t.get("numero") or "S/N")
        _no(end, "xBairro", t.get("bairro") or "Centro")
    if so_digitos(t.get("telefone")):
        _no(toma, "fone", so_digitos(t["telefone"]))
    if t.get("email"):
        _no(toma, "email", t["email"])

    serv = _no(inf, "serv")
    _no(_no(serv, "locPrest"), "cLocPrestacao", municipio)
    cserv = _no(serv, "cServ")
    _no(cserv, "cTribNac", so_digitos(nota.get("ctribnac")))
    _no(cserv, "xDescServ", nota.get("descricao") or "")

    valores = _no(inf, "valores")
    _no(_no(valores, "vServPrest"), "vServ", f"{float(nota['valor']):.2f}")
    trib = _no(valores, "trib")
    mun = _no(trib, "tribMun")
    _no(mun, "tribISSQN", "1")  # 1 = operação tributável
    _no(mun, "tpRetISSQN", "1")  # 1 = ISS não retido
    if regime not in ("simples", "mei"):
        _no(mun, "pAliq", f"{float(nota.get('aliquota') or 0):.2f}")
    tot = _no(trib, "totTrib")
    if regime in ("simples", "mei"):
        _no(tot, "pTotTribSN", f"{float(fiscal.get('aliquota_simples') or nota.get('aliquota') or 0):.2f}")
    else:
        _no(tot, "indTotTrib", "0")

    ET.indent(dps, space="  ")
    return id_dps, ET.tostring(dps, encoding="unicode")


def nfse_dps(dados):
    empresa = dados.get("empresa") or {}
    fiscal = dados.get("fiscal") or {}
    if len(so_digitos(empresa.get("cnpj"))) != 14:
        raise ValueError("CNPJ da empresa não informado.")
    if len(so_digitos(empresa.get("cod_municipio"))) != 7:
        raise ValueError("Código IBGE do município da empresa não informado.")
    simulacao = (fiscal.get("ambiente") or "simulacao") == "simulacao"
    ambiente = "1" if fiscal.get("ambiente") == "producao" else "2"
    saida = []
    for nota in dados.get("notas") or []:
        id_dps, xml = _dps(empresa, fiscal, nota, ambiente)
        aviso = "<!-- SIMULACAO: documento sem valor fiscal, nao assinado e nao transmitido a Sefin Nacional. -->\n" if simulacao else ""
        saida.append({"id": id_dps, "xml": f'<?xml version="1.0" encoding="UTF-8"?>\n{aviso}{xml}\n'})
    return saida


ACOES = {
    "cnpj.consultar": cnpj_consultar,
    "certificado.info": certificado_info,
    "nfse.dps": nfse_dps,
}


def main():
    try:
        pedido = json.loads(sys.stdin.buffer.read().decode("utf-8") or "{}")
        funcao = ACOES.get(pedido.get("acao"))
        if not funcao:
            raise ValueError(f"Ação desconhecida: {pedido.get('acao')}")
        resposta = {"ok": True, "dados": funcao(pedido.get("dados") or {})}
    except ValueError as e:
        resposta = {"ok": False, "erro": str(e)}
    except Exception as e:  # noqa: BLE001 - qualquer falha vira mensagem para o sistema
        resposta = {"ok": False, "erro": f"Falha na integração: {e}"}
    sys.stdout.buffer.write(json.dumps(resposta, ensure_ascii=False).encode("utf-8"))


if __name__ == "__main__":
    main()
