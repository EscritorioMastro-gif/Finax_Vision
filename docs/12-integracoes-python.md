# 12. Integrações (Python)

As integrações com o mundo de fora ficam em **um script Python**, `integracoes/ponte.py`, chamado pelo Node através de `server/python.js`.

## 12.1 Por que Python

- O padrão do projeto é usar **Node.js e React** no sistema, e **Python para integrações externas**.
- Python tem bibliotecas maduras para certificados ICP-Brasil (PKCS#12) e XML fiscal, e é o caminho natural para a futura assinatura XML e a transmissão à Sefin Nacional.
- O isolamento num processo separado mantém o servidor Node simples. Uma falha na integração vira uma mensagem de erro, sem derrubar o sistema.

## 12.2 Protocolo

```
Node (server/python.js)                         Python (integracoes/ponte.py)
────────────────────────                        ─────────────────────────────
spawn(PYTHON_BIN || "python", ["-X", "utf8", "integracoes/ponte.py"])
stdin  ── {"acao": "cnpj.consultar", "dados": {...}} ──►  ACOES[acao](dados)
stdout ◄── {"ok": true,  "dados": ...}
       ◄── {"ok": false, "erro": "mensagem para o usuário"}
```

| Item | Como funciona |
|---|---|
| Executável | `PYTHON_BIN` ou `python`. Roda com `-X utf8` e janela escondida no Windows. |
| Entrada | JSON pelo **stdin**, nunca por argumentos. Assim a senha do certificado não aparece na lista de processos. |
| Saída | JSON em UTF-8 pelo stdout. |
| Tempo limite | **25 s**. Depois disso o processo é encerrado e a API responde `504`. |
| Erro de negócio | `ValueError` no Python vira `{"ok": false, "erro": ...}`, e a API responde `400` com a mensagem. |
| Erro inesperado | Vira `"Falha na integração: <detalhe>"` e a API responde `400`. |
| Python ausente | *"Python não encontrado. Instale o Python 3 ou defina PYTHON_BIN."* (`502`). |
| Saída não-JSON | *"Resposta inválida da integração."* com até 300 caracteres do stderr (`502`). |

Cada chamada abre um processo novo. Não há processo Python residente.

## 12.3 Ações

### `cnpj.consultar`

Consulta dados cadastrais na **BrasilAPI** (`https://brasilapi.com.br/api/cnpj/v1/<cnpj>`), que espelha a base da Receita Federal.

- **Entrada:** `{ "cnpj": "00.000.000/0001-91" }`. A pontuação é ignorada, mas o CNPJ precisa ter 14 dígitos.
- **Rede:** HTTPS com limite de 15 s e identificador de cliente `finaxvision-gestao/0.1`.
- **Saída:**

```jsonc
{
  "cnpj": "00000000000191", "razao_social": "...", "fantasia": "...",
  "situacao": "ATIVA", "email": "...", "telefone": "1140000000",
  "cep": "01000000", "endereco": "RUA DAS ACACIAS", "numero": "100", "bairro": "CENTRO",
  "cidade": "SAO PAULO", "uf": "SP", "cod_municipio": "3550308",
  "regime": "simples",   // "mei" (opção pelo MEI), "simples" (opção pelo Simples) ou ""
  "cnaes": [ { "codigo": "6920601", "descricao": "...", "principal": true } ]
}
```

- **Erros:**

| Situação | Mensagem |
|---|---|
| HTTP 400/404 | *"CNPJ não encontrado na base da Receita Federal."* |
| HTTP 429 | *"Muitas consultas seguidas. Aguarde um minuto e tente de novo."* |
| Outro erro HTTP | *"Consulta de CNPJ indisponível agora (HTTP n). Preencha manualmente."* |
| Sem rede | *"Não foi possível consultar o CNPJ (sem internet ou serviço fora do ar). Preencha manualmente."* |

O regime vindo da Receita só distingue MEI e Simples. Lucro Presumido e Lucro Real precisam ser escolhidos à mão.

### `certificado.info`

Lê um certificado **A1** (`.pfx`/`.p12`) com a biblioteca `cryptography` (≥ 42, função `pkcs12.load_key_and_certificates`).

- **Entrada:** `{ "pfx": "<base64>", "senha": "..." }`
- **Saída:**

```jsonc
{
  "titular": "EMPRESA EXEMPLO LTDA",   // nome comum, sem o ":documento"
  "documento": "00000000000191",       // do padrão ICP-Brasil "NOME:CNPJ" ou "NOME:CPF"
  "emissor": "AC ...",
  "serie": "5A3F...",                  // número de série em hexadecimal
  "valido_de": "2026-01-10T12:00:00+00:00",
  "valido_ate": "2027-01-10T12:00:00+00:00",
  "tem_chave_privada": true
}
```

- **Erros:** arquivo inválido ou vazio; *"Não foi possível abrir o certificado. Confira a senha e se o arquivo é um A1 (.pfx ou .p12)."*; arquivo sem certificado. Sem a biblioteca `cryptography`, o erro sai como *"Falha na integração: No module named 'cryptography'"*.

O Node recusa certificados sem chave privada e guarda o arquivo cifrado (veja [Segurança](10-seguranca-e-privacidade.md)).

### `nfse.dps`

Monta o XML da **DPS** de uma ou mais notas, no leiaute da NFS-e nacional.

- **Entrada:** `{ "empresa": {...}, "fiscal": {...}, "notas": [ { numero, serie, competencia, tomador_nome, tomador_doc, tomador: {...}, descricao, ctribnac, valor, aliquota } ] }`
- **Saída:** `[ { "id": "DPS...", "xml": "<?xml ...>" } ]`, na mesma ordem das notas.
- **Validações:** CNPJ da empresa com 14 dígitos e código IBGE com 7 dígitos.
- **Ambiente:** `tpAmb` é `1` só se `fiscal.ambiente` for `producao`. Na simulação vai `2` e o XML leva o comentário de simulação.

A estrutura do XML está detalhada em [Notas fiscais](08-fiscal-nfse.md).

## 12.4 Constantes

| Constante | Valor |
|---|---|
| `NS_NFSE` | `http://www.sped.fazenda.gov.br/nfse` |
| `VERSAO_APLICATIVO` | `FinaxVision-0.1` (vai em `verAplic` na DPS) |

## 12.5 Como adicionar uma integração

1. Em `ponte.py`, escreva a função, que recebe `dados` (dict) e devolve algo serializável em JSON. Para erros que o usuário deve ver, lance `ValueError("mensagem clara")`.
2. Registre a função em `ACOES`: `"modulo.acao": funcao`.
3. No Node, chame `await python('modulo.acao', { ... })` dentro de uma rota em `server/index.js`. Erros viram respostas HTTP sozinhos.
4. Importe dependências pesadas **dentro** da função, como já é feito com `cryptography` e `urllib`. Assim uma biblioteca ausente só afeta aquela ação.
5. Não escreva nada no stdout além da resposta final.
6. Documente a ação neste capítulo.

Para testar à mão no PowerShell:

```powershell
'{"acao":"cnpj.consultar","dados":{"cnpj":"00000000000191"}}' | python -X utf8 integracoes\ponte.py
```

## 12.6 Próximas integrações previstas

| Ação | Para quê |
|---|---|
| `nfse.transmitir` | Assinar a DPS com o certificado A1 e enviar à Sefin Nacional (com o retorno: chave de acesso, XML da NFS-e e situação). |
| `nfse.cancelar` | Evento de cancelamento da NFS-e. |
| Banco ou gateway Pix | Pix dinâmico com webhook de pagamento, para a baixa automática. |
| Boleto registrado | Emissão e retorno de boletos. |
