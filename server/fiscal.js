// Emissão de NFS-e (padrão nacional).
//
// Nesta versão o ambiente é de SIMULAÇÃO: o sistema numera a nota, calcula o ISS e
// monta o XML da DPS no leiaute nacional (via ponte Python), mas não assina nem
// transmite para a Sefin Nacional. A transmissão real entra em integracoes/ponte.py
// usando o certificado guardado no cofre.
import { q, q1, inserir, atualizar, getConfig, setConfig, hoje, registrar } from './db.js';
import { python } from './python.js';
import { erro, soDigitos, brl } from './regras.js';

export const FISCAL_PADRAO = {
  ambiente: 'simulacao',
  serie: '1',
  proximo_numero: 1,
  aliquota_iss: 2,
  emissao_automatica: true,
};

export const fiscalConfig = () => ({ ...FISCAL_PADRAO, ...getConfig('fiscal') });

export async function emitirNotas(pedidos, origem = 'manual') {
  if (!pedidos.length) return [];
  const empresa = getConfig('empresa');
  const fiscal = fiscalConfig();
  if (soDigitos(empresa.cnpj).length !== 14 || soDigitos(empresa.cod_municipio).length !== 7) {
    throw erro(400, 'Preencha o CNPJ e o código IBGE do município em "Minha empresa" antes de emitir notas.');
  }
  if (fiscal.ambiente !== 'simulacao') {
    throw erro(501, 'A transmissão para a Sefin Nacional ainda não está ativada nesta versão. Use o ambiente de simulação.');
  }
  let numero = Number(fiscal.proximo_numero) || 1;
  const itens = pedidos.map((p) => {
    const valor = Number(p.valor) || 0;
    const quem = p.tomador_nome ? ` (${p.tomador_nome})` : '';
    if (!p.tomador_nome) throw erro(400, 'Informe o tomador do serviço.');
    if (valor <= 0) throw erro(400, `Informe o valor do serviço${quem}.`);
    if (!/^\d{6}$/.test(String(p.ctribnac || ''))) {
      throw erro(400, `Falta o código de tributação nacional do serviço${quem}. Defina-o na Tabela de serviços ou escolha um código na emissão.`);
    }
    const aliquota = Number(p.aliquota ?? fiscal.aliquota_iss) || 0;
    return {
      ...p,
      valor,
      aliquota,
      iss: Math.round(valor * aliquota) / 100,
      numero: numero++,
      serie: String(fiscal.serie || '1'),
      competencia: p.competencia || hoje(),
      tomador_doc: soDigitos(p.tomador_doc),
    };
  });

  const dps = await python('nfse.dps', { empresa, fiscal, notas: itens });
  const ids = itens.map((n, i) => {
    const id = inserir('notas', { ...n, id_dps: dps[i].id, xml: dps[i].xml, status: 'simulada', ambiente: 'simulacao', origem });
    if (n.cobranca_id) atualizar('cobrancas', n.cobranca_id, { nota_id: id });
    registrar(n.cliente_id, 'nota', `NFS-e nº ${n.numero} gerada em simulação: ${brl(n.valor)}`);
    return id;
  });
  setConfig('fiscal', { ...getConfig('fiscal'), proximo_numero: numero });
  return ids;
}

// Monta o pedido de nota a partir de uma cobrança paga (emissão automática e em lote).
export function pedidoDaCobranca(id) {
  const c = q1(
    `SELECT c.id, c.cliente_id, c.descricao, c.valor, c.valor_pago, c.pago_em, c.nota_id,
       cl.nome, cl.documento, cl.email, cl.telefone, cl.cep, cl.endereco, cl.numero AS nro, cl.bairro, cl.cod_municipio,
       COALESCE(s.ctribnac, s2.ctribnac) AS ctribnac
     FROM cobrancas c
     JOIN clientes cl ON cl.id = c.cliente_id
     LEFT JOIN servicos s ON s.id = c.servico_id
     LEFT JOIN assinaturas a ON a.id = c.assinatura_id
     LEFT JOIN servicos s2 ON s2.id = a.servico_id
     WHERE c.id = ?`,
    id,
  );
  if (!c) throw erro(404, 'Cobrança não encontrada.');
  if (c.nota_id) throw erro(400, 'Esta cobrança já tem nota emitida.');
  return {
    cobranca_id: c.id,
    cliente_id: c.cliente_id,
    tomador_nome: c.nome,
    tomador_doc: c.documento,
    tomador: { email: c.email, telefone: c.telefone, cep: c.cep, endereco: c.endereco, numero: c.nro, bairro: c.bairro, cod_municipio: c.cod_municipio },
    descricao: c.descricao,
    ctribnac: c.ctribnac || fiscalConfig().ctribnac_padrao || '',
    valor: c.valor_pago || c.valor,
    competencia: (c.pago_em || hoje()).slice(0, 10),
  };
}

export const cobrancasSemNota = () =>
  q(
    `SELECT c.id, c.descricao, c.valor, c.valor_pago, c.pago_em, cl.nome AS cliente_nome
     FROM cobrancas c JOIN clientes cl ON cl.id = c.cliente_id
     WHERE c.status = 'paga' AND c.emitir_nfse = 1 AND c.nota_id IS NULL ORDER BY c.pago_em`,
  );
