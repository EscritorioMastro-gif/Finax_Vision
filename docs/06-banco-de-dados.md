# 6. Banco de dados

O banco é um arquivo **SQLite** em `dados/finaxvision.db`, aberto pelo módulo nativo `node:sqlite` (`DatabaseSync`) em `server/db.js`. As chaves estrangeiras ficam ligadas (`PRAGMA foreign_keys = ON`).

## 6.1 Diagrama

```
clientes ─┬─< assinaturas >── servicos
          │        │
          │        └─< cobrancas >── servicos
          │               │   └──> notas (nota_id)
          ├─< cobrancas   │
          ├─< notas       └─< recibos (cobranca_id)
          ├─< orcamentos
          ├─< recibos
          ├─< eventos
          └─< atividades

config  (chave → JSON: empresa, fiscal, certificado, demo, semeado)
modelos (independente)
despesas (independente)
```

`A ─< B` significa "um A tem vários B".

## 6.2 Convenções

- **Chave primária:** `id INTEGER PRIMARY KEY AUTOINCREMENT` em todas as tabelas, menos `config`.
- **Datas:** texto. `AAAA-MM-DD` para datas, `AAAA-MM-DD HH:MM` para eventos e `AAAA-MM-DD HH:MM:SS` (hora local) em `criado_em` e `emitida_em`.
- **Competência:** texto `AAAA-MM`.
- **Booleanos:** `INTEGER` 0/1.
- **Dinheiro:** `REAL` em reais. Os cálculos arredondam para centavos onde importa (reajuste, fluxo, ISS).
- **Lista branca:** só as colunas listadas em `CAMPOS` (`db.js`) podem ser gravadas por `inserir` e `atualizar`.

## 6.3 Tabelas

### `clientes`

| Coluna | Tipo | Padrão | Observação |
|---|---|---|---|
| `id` | INTEGER | auto | |
| `tipo` | TEXT | `'PJ'` | `PJ` ou `PF`. |
| `nome` | TEXT | — | **Obrigatório.** Razão social ou nome. |
| `fantasia` | TEXT | | Nome fantasia. |
| `contato` | TEXT | | Pessoa de contato (vira `{contato}` nas mensagens). |
| `documento` | TEXT | | CNPJ ou CPF (só dígitos ou formatado). |
| `email`, `telefone` | TEXT | | O telefone é usado no link do WhatsApp. |
| `cep`, `endereco`, `numero`, `bairro`, `cidade`, `uf` | TEXT | | Endereço. |
| `cod_municipio` | TEXT | | Código IBGE (7 dígitos), usado no XML da nota. |
| `tags` | TEXT | | Etiquetas separadas por vírgula. |
| `observacoes` | TEXT | | |
| `ativo` | INTEGER | `1` | Inativos não geram cobranças. |
| `criado_em` | TEXT | agora | |

### `servicos`

| Coluna | Tipo | Padrão | Observação |
|---|---|---|---|
| `nome` | TEXT | — | **Obrigatório.** |
| `descricao` | TEXT | | Texto para orçamentos. |
| `preco` | REAL | `0` | |
| `unidade` | TEXT | `'un'` | `mês`, `un`, `hora`... |
| `ctribnac` | TEXT | | Código de tributação nacional (6 dígitos). |
| `ativo` | INTEGER | `1` | |

### `assinaturas` (recorrências)

| Coluna | Tipo | Padrão | Observação |
|---|---|---|---|
| `cliente_id` | INTEGER | — | **Obrigatório.** FK `clientes`, **ON DELETE CASCADE**. |
| `servico_id` | INTEGER | | FK `servicos`, ON DELETE SET NULL. |
| `descricao` | TEXT | | Texto da cobrança (recebe " - MM/AAAA" ao gerar). |
| `valor` | REAL | `0` | **Obrigatório.** Valor mensal. |
| `dia_vencimento` | INTEGER | `10` | 1–31. Limitado ao último dia do mês. |
| `forma` | TEXT | `'pix'` | `pix`, `boleto`, `transferencia`, `dinheiro` ou `cartao`. |
| `emitir_nfse` | INTEGER | `1` | As cobranças geradas herdam este valor. |
| `inicio`, `fim` | TEXT | | Vigência (`AAAA-MM-DD`). Vazio = sem limite. |
| `ativo` | INTEGER | `1` | |
| `criado_em` | TEXT | agora | |

### `cobrancas` (contas a receber)

| Coluna | Tipo | Padrão | Observação |
|---|---|---|---|
| `cliente_id` | INTEGER | — | **Obrigatório.** FK `clientes` (sem cascata: impede excluir cliente com cobranças). |
| `assinatura_id` | INTEGER | | FK `assinaturas`, ON DELETE SET NULL. Preenchido quando gerada por recorrência. |
| `servico_id` | INTEGER | | FK `servicos`, ON DELETE SET NULL. |
| `descricao` | TEXT | | |
| `valor` | REAL | `0` | Valor cobrado. |
| `vencimento` | TEXT | — | **Obrigatório.** Indexado (`ix_cobrancas_venc`). |
| `competencia` | TEXT | | `AAAA-MM`. Chave da regra "uma cobrança por recorrência por mês". |
| `forma` | TEXT | `'pix'` | |
| `status` | TEXT | `'aberta'` | `aberta`, `paga` ou `cancelada`. **"Atrasada" não é gravado**: é calculado. |
| `pago_em` | TEXT | | Data do pagamento (base do regime de caixa). |
| `valor_pago` | REAL | | Valor efetivamente recebido. |
| `emitir_nfse` | INTEGER | `0` | 1 = deve ter nota quando paga. |
| `nota_id` | INTEGER | | FK `notas`, ON DELETE SET NULL. |
| `ultimo_lembrete` | TEXT | | Data do último lembrete registrado. |
| `criado_em` | TEXT | agora | |

Índice extra: `ix_cobrancas_cliente (cliente_id)`.

### `notas` (NFS-e)

| Coluna | Tipo | Padrão | Observação |
|---|---|---|---|
| `numero` | INTEGER | | Número sequencial da nota (DPS). |
| `serie` | TEXT | | |
| `id_dps` | TEXT | | Identificador da DPS (`DPS` + município + CNPJ + série + número). |
| `cliente_id` | INTEGER | | FK `clientes`, ON DELETE SET NULL. |
| `cobranca_id` | INTEGER | | Cobrança de origem (sem FK). |
| `tomador_nome`, `tomador_doc` | TEXT | | Cópia do tomador no momento da emissão. |
| `descricao` | TEXT | | Descrição do serviço. |
| `ctribnac` | TEXT | | Código de tributação nacional. |
| `valor`, `aliquota`, `iss` | REAL | | Valor do serviço, alíquota (%) e ISS calculado. |
| `competencia` | TEXT | | Data de competência (`AAAA-MM-DD`). |
| `status` | TEXT | `'simulada'` | `simulada` ou `cancelada`. |
| `ambiente` | TEXT | `'simulacao'` | |
| `chave` | TEXT | | Reservado para a chave de acesso da NFS-e real. |
| `xml` | TEXT | | XML da DPS. |
| `origem` | TEXT | `'manual'` | `manual`, `automatica` (no pagamento) ou `lote`. |
| `emitida_em` | TEXT | agora | |

### `despesas` (contas a pagar)

| Coluna | Tipo | Padrão | Observação |
|---|---|---|---|
| `descricao` | TEXT | — | **Obrigatório.** Também identifica a despesa fixa de um mês para o outro. |
| `fornecedor` | TEXT | | |
| `categoria` | TEXT | `'Outros'` | Aluguel, Pessoal, Impostos, Software, Infraestrutura, Marketing, Serviços de terceiros, Financeiras, Outros. |
| `valor` | REAL | `0` | **Obrigatório.** |
| `vencimento` | TEXT | — | **Obrigatório.** Indexado (`ix_despesas_venc`). |
| `status` | TEXT | `'aberta'` | `aberta` ou `paga` (atraso é calculado). |
| `pago_em` | TEXT | | |
| `recorrente` | INTEGER | `0` | 1 = despesa fixa mensal. |
| `observacoes` | TEXT | | |
| `criado_em` | TEXT | agora | |

### `orcamentos`

| Coluna | Tipo | Padrão | Observação |
|---|---|---|---|
| `numero` | INTEGER | | Sequencial (maior número + 1). |
| `cliente_id` | INTEGER | | FK `clientes`, ON DELETE SET NULL. Opcional. |
| `cliente_nome` | TEXT | | Nome do cliente ou do interessado. |
| `itens` | TEXT | `'[]'` | JSON: `[{ servico_id, nome, descricao, qtd, preco }]`. |
| `desconto`, `total` | REAL | `0` | `total = max(0, subtotal − desconto)`. |
| `validade` | TEXT | | Padrão: criação + 15 dias. |
| `status` | TEXT | `'rascunho'` | `rascunho`, `enviado`, `aprovado` ou `recusado`. |
| `observacoes` | TEXT | | |
| `criado_em` | TEXT | agora | |

### `recibos`

| Coluna | Tipo | Observação |
|---|---|---|
| `numero` | INTEGER | Sequencial. |
| `cliente_id` | INTEGER | FK `clientes`, ON DELETE SET NULL. |
| `pagador_nome`, `pagador_doc` | TEXT | |
| `valor` | REAL | |
| `referente` | TEXT | "Referente a..." |
| `data` | TEXT | Data do pagamento. |
| `cobranca_id` | INTEGER | Cobrança de origem (no máximo um recibo por cobrança). |
| `forma` | TEXT | |
| `criado_em` | TEXT | |

### `eventos` (agenda)

| Coluna | Tipo | Padrão | Observação |
|---|---|---|---|
| `titulo` | TEXT | — | **Obrigatório.** |
| `tipo` | TEXT | `'reuniao'` | `reuniao`, `tarefa`, `prazo`, `visita` ou `ligacao`. |
| `cliente_id` | INTEGER | | FK `clientes`, ON DELETE SET NULL. |
| `inicio` | TEXT | — | **Obrigatório.** `AAAA-MM-DD HH:MM`. |
| `fim` | TEXT | | |
| `local` | TEXT | | Endereço ou link. |
| `notas` | TEXT | | Pauta e anotações. |
| `concluido` | INTEGER | `0` | |

### `modelos` (mensagens)

| Coluna | Tipo | Padrão | Observação |
|---|---|---|---|
| `nome` | TEXT | — | **Obrigatório.** |
| `gatilho` | TEXT | `'livre'` | `lembrete`, `vencimento`, `atraso`, `agradecimento` ou `livre`. |
| `canal` | TEXT | `'whatsapp'` | `whatsapp` ou `email`. |
| `texto` | TEXT | | Com variáveis `{...}`. |

### `atividades` (histórico do cliente)

| Coluna | Tipo | Observação |
|---|---|---|
| `cliente_id` | INTEGER | FK `clientes`, **ON DELETE CASCADE**. |
| `tipo` | TEXT | `pagamento`, `cobranca`, `mensagem`, `nota` ou `orcamento`. |
| `descricao` | TEXT | Texto pronto para exibir. |
| `criado_em` | TEXT | |

Gravada pela função `registrar()` em pagamentos, reaberturas, mensagens, notas geradas ou canceladas e orçamentos aprovados.

### `config`

| Coluna | Tipo | Observação |
|---|---|---|
| `chave` | TEXT PK | Nome da configuração. |
| `valor` | TEXT | JSON. |

## 6.4 Chaves de `config`

### `empresa`

```jsonc
{
  "razao_social": "", "fantasia": "", "cnpj": "", "inscricao_municipal": "",
  "regime": "simples",          // simples | mei | presumido | real
  "segmento": "contabilidade",  // contabilidade | imobiliaria | advocacia | outros
  "email": "", "telefone": "",
  "cep": "", "endereco": "", "numero": "", "bairro": "", "cidade": "", "uf": "",
  "cod_municipio": "",          // IBGE, 7 dígitos (obrigatório para emitir nota)
  "cnaes": [ { "codigo": "6920601", "descricao": "...", "principal": true } ],
  "pix_tipo": "cnpj",           // cnpj | cpf | email | telefone | aleatoria
  "pix_chave": "",
  "pix_nome": ""                // opcional; padrão: fantasia ou razão social
}
```

### `fiscal`

```jsonc
{
  "ambiente": "simulacao",      // único valor aceito nesta versão
  "serie": "1",
  "proximo_numero": 1,          // avança a cada nota gerada
  "aliquota_iss": 2,            // 0 a 5 (%)
  "emissao_automatica": true,   // emitir ao registrar pagamento
  "ctribnac_padrao": "",        // opcional; só pela API
  "aliquota_simples": null      // opcional; se presente, vai como pTotTribSN na DPS (Simples/MEI)
}
```

Os valores que faltam vêm de `FISCAL_PADRAO` (`server/fiscal.js`).

### `certificado`

```jsonc
{
  "titular": "EMPRESA LTDA", "documento": "00000000000191", "emissor": "AC ...",
  "serie": "1A2B3C", "valido_de": "2026-01-10T...", "valido_ate": "2027-01-10T...",
  "tem_chave_privada": true, "nome_arquivo": "empresa.pfx", "importado_em": "2026-...",
  "pfx_cifrado": "<base64 AES-256-GCM>",
  "senha_cifrada": "<base64 AES-256-GCM>"
}
```

A API **nunca devolve** `pfx_cifrado` nem `senha_cifrada`. `certificadoInfo()` acrescenta `dias_restantes`, `dias_totais` e `situacao` (`ok`, `atencao`, `critico` ou `vencido`).

### `demo` e `semeado`

- `demo`: `{ "ativo": true }` enquanto os dados de demonstração existirem.
- `semeado`: `{ "em": "<ISO>" }`. Quando existe, a demonstração não é criada de novo.

## 6.5 Criação e migração

- Na inicialização, `db.js` cria a pasta de dados, renomeia `visiofin.db` ou `prumo.db` para `finaxvision.db` (se o novo ainda não existir) e roda `CREATE TABLE IF NOT EXISTS` e `CREATE INDEX IF NOT EXISTS` para todas as tabelas.
- **Não há migração versionada.** Para adicionar uma coluna numa versão futura, inclua em `db.js` um passo idempotente que verifique `PRAGMA table_info(<tabela>)` e rode `ALTER TABLE ... ADD COLUMN ...` quando faltar a coluna. Inclua também a coluna em `CAMPOS`.
- O modo de diário é o padrão do SQLite (`DELETE`): enquanto o servidor está parado, o banco é um arquivo só, fácil de copiar.

## 6.6 Dados de demonstração

`semear()` (`server/seed.js`) roda na inicialização se `config.semeado` não existir. Ele cria:

- a empresa *Escritório Modelo Contabilidade Ltda* (São Paulo/SP, Simples Nacional, 3 CNAEs de contabilidade), sem chave Pix;
- a configuração fiscal padrão e os 5 modelos de mensagem padrão;
- os serviços do segmento contabilidade;
- **12 clientes fictícios** (CNPJ/CPF com dígitos verificadores válidos, gerados), cada um com uma recorrência de honorários;
- **6 meses de histórico** de cobranças pagas conforme um perfil de pagador (bom, adiantado, médio, ruim, devedor), mais serviços avulsos;
- as cobranças do mês atual, pagas conforme o perfil;
- 8 despesas fixas mensais (folha, pró-labore, aluguel, internet, sistema, energia, DAS, marketing) com histórico, e 2 avulsas;
- compromissos na agenda e 2 orçamentos;
- o histórico de pagamentos na ficha de cada cliente.

`limparDemo()` (`POST /api/demo/limpar`) apaga, numa transação, todas as linhas de `atividades`, `recibos`, `orcamentos`, `eventos`, `cobrancas`, `notas`, `assinaturas`, `despesas`, `servicos`, `clientes` e `modelos`, e zera os contadores (`sqlite_sequence`). Depois:
- redefine `empresa` como vazia (regime `simples`, Pix tipo `cnpj`);
- redefine `fiscal` como padrão e `demo` como inativo;
- recria os modelos de mensagem padrão.

O **certificado é mantido**.

## 6.7 Consultas úteis

Abra o banco com qualquer cliente SQLite (por exemplo, o DB Browser for SQLite), **com o servidor desligado** ou em modo somente leitura.

```sql
-- Cobranças em atraso, por cliente
SELECT cl.nome, COUNT(*) AS n, SUM(c.valor) AS total
FROM cobrancas c JOIN clientes cl ON cl.id = c.cliente_id
WHERE c.status = 'aberta' AND c.vencimento < date('now', 'localtime')
GROUP BY cl.id ORDER BY total DESC;

-- Receita recebida por mês (regime de caixa)
SELECT substr(pago_em, 1, 7) AS mes, SUM(COALESCE(valor_pago, valor)) AS recebido
FROM cobrancas WHERE status = 'paga' GROUP BY mes ORDER BY mes;

-- Configuração da empresa
SELECT valor FROM config WHERE chave = 'empresa';
```
