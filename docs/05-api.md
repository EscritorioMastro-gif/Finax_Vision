# 5. Referência da API

API HTTP com JSON, servida pelo mesmo processo da interface.

- **Base:** `http://localhost:3210/api`
- **Formato:** corpo e resposta em JSON (`Content-Type: application/json`). Limite de corpo de **8 MB**, por causa do certificado em base64.
- **Autenticação:** nenhuma. O servidor só aceita conexões de `127.0.0.1`.
- **Datas:** texto `AAAA-MM-DD`. Data e hora: `AAAA-MM-DD HH:MM` ou ISO. Mês ou competência: `AAAA-MM`.
- **Valores:** número decimal em reais (`1250.5`).
- **Booleanos no banco:** `0` ou `1`. A API aceita `true`/`false` e converte.

## 5.1 Erros

Toda falha responde com status HTTP de erro e corpo:

```json
{ "erro": "Mensagem pronta para mostrar ao usuário." }
```

| Status | Quando |
|---|---|
| `400` | Dado faltando ou inválido; violação de restrição do banco; erro de negócio vindo do Python (CNPJ não encontrado, senha do certificado...). |
| `404` | Registro não encontrado, ou rota `/api/...` inexistente (`"Rota não encontrada."`). |
| `409` | Conflito com o histórico: excluir cliente com movimento, excluir cobrança com nota, reabrir cobrança com nota ativa. |
| `501` | Emissão fiscal fora do ambiente de simulação (não disponível nesta versão). |
| `502` | Falha ao executar o Python ("Python não encontrado...", resposta inválida da integração). |
| `504` | Integração Python passou de 25 segundos. |
| `500` | Erro inesperado (registrado no console do servidor). |

Violação de chave estrangeira vira `400` com a mensagem *"Registro vinculado não encontrado (cliente ou serviço)."*.

---

## 5.2 CRUD genérico

Para as tabelas `clientes`, `servicos`, `assinaturas` (recorrências), `despesas`, `eventos` e `modelos`:

| Método | Rota | Resposta |
|---|---|---|
| `POST` | `/api/<tabela>` | `201` com o registro criado. |
| `PUT` | `/api/<tabela>/:id` | `200` com o registro atualizado. Só os campos enviados mudam. |
| `DELETE` | `/api/<tabela>/:id` | `{ "ok": true }`. **Não existe para `clientes`**, que tem rota própria. |

Só os campos da lista branca (`CAMPOS` em `server/db.js`) são gravados. O resto é ignorado. Campos obrigatórios:

| Tabela | Obrigatórios | Campos aceitos |
|---|---|---|
| `clientes` | `nome` | `tipo`, `nome`, `fantasia`, `contato`, `documento`, `email`, `telefone`, `cep`, `endereco`, `numero`, `bairro`, `cidade`, `uf`, `cod_municipio`, `tags`, `observacoes`, `ativo` |
| `servicos` | `nome` | `nome`, `descricao`, `preco`, `unidade`, `ctribnac`, `ativo` |
| `assinaturas` | `cliente_id`, `valor` | `cliente_id`, `servico_id`, `descricao`, `valor`, `dia_vencimento`, `forma`, `emitir_nfse`, `inicio`, `fim`, `ativo` |
| `despesas` | `descricao`, `valor`, `vencimento` | `descricao`, `fornecedor`, `categoria`, `valor`, `vencimento`, `status`, `pago_em`, `recorrente`, `observacoes` |
| `eventos` | `titulo`, `inicio` | `titulo`, `tipo`, `cliente_id`, `inicio`, `fim`, `local`, `notas`, `concluido` |
| `modelos` | `nome`, `texto` | `nome`, `gatilho`, `canal`, `texto` |

No `PUT`, os obrigatórios só são checados se vierem no corpo, e não podem vir vazios.

Exemplo:

```http
POST /api/clientes
{ "tipo": "PJ", "nome": "Padaria Exemplo Ltda", "documento": "00000000000191", "telefone": "(11) 90000-0000" }
```

---

## 5.3 Painel

### `GET /api/painel`

Resumo do mês atual.

```jsonc
{
  "mes": "2026-12",
  "hero": { "previsto": 18400, "recebido": 12100, "percentual": 66, "em_aberto": 6300 },
  "atrasado": { "n": 4, "total": 3200, "clientes": 3 },
  "a_pagar": { "n": 2, "total": 900 },         // abertas com vencimento até hoje + 7 dias
  "recorrencia": { "n": 12, "total": 18400 },  // recorrências ativas
  "notas_mes": { "n": 9, "total": 11000 },
  "caixa": { "entradas": 12500, "saidas": 7300 }, // pagos no mês (data do pagamento)
  "radar": [ { "tom": "critico", "titulo": "...", "detalhe": "...", "rota": "/receber?f=atrasada", "acao": "Cobrar" } ],
  "devedores": [ { "id": 3, "nome": "...", "n": 2, "total": 1800, "desde": "2026-10-10" } ],
  "proximos": [ /* até 6 eventos não concluídos de hoje em diante */ ],
  "fluxo": [ /* série de 6 meses, mesmo formato de /api/fluxo */ ]
}
```

Os itens do Radar estão em [Regras de negócio](07-regras-de-negocio.md#radar-do-painel).

---

## 5.4 Clientes

| Rota | Descrição |
|---|---|
| `GET /api/clientes` | Todos os clientes, ordenados por nome, com os campos calculados `mensalidade`, `em_aberto`, `atrasadas`, `valor_atrasado`, `atraso_medio`, `score` (0–100 ou `null`) e `grau` (`A`, `B`, `C`, `D` ou `Novo`). |
| `GET /api/clientes/:id/resumo` | `{ cliente, cobrancas (até 36, mais recentes primeiro), assinaturas, notas (até 24), eventos (até 20), atividades (até 40), total_pago }`. `404` se não existir. |
| `DELETE /api/clientes/:id` | Exclui. **`409`** se o cliente tiver cobranças ou notas: *"marque-o como inativo em vez de excluir"*. Recorrências e atividades dele são apagadas junto (cascata). |
| `GET /api/cnpj/:cnpj` | Consulta a Receita via BrasilAPI (Python). Resposta: `cnpj`, `razao_social`, `fantasia`, `situacao`, `email`, `telefone`, `cep`, `endereco`, `numero`, `bairro`, `cidade`, `uf`, `cod_municipio`, `regime` (`mei`, `simples` ou vazio), `cnaes[]` (`codigo`, `descricao`, `principal`). |

---

## 5.5 Serviços e recorrências

| Rota | Descrição |
|---|---|
| `GET /api/servicos` | Serviços, ativos primeiro, por nome. |
| `POST /api/servicos-modelo` | Corpo `{ "segmento": "contabilidade" \| "imobiliaria" \| "advocacia" \| "outros" }`. Cria os serviços sugeridos do segmento que ainda não existem (compara pelo nome). Resposta `{ "criados": 3 }`. |
| `GET /api/assinaturas` | Recorrências com `cliente_nome` e `servico_nome`, ativas primeiro. |
| `POST /api/assinaturas-reajuste` | Corpo `{ "percentual": 4.5 }` (diferente de zero, maior que −100 e até 100). Aplica o percentual a **todas as recorrências ativas**, com arredondamento em centavos. Resposta `{ "reajustadas": 12 }`. |

---

## 5.6 Cobranças (contas a receber)

### `GET /api/cobrancas`

Filtros opcionais na query: `mes=AAAA-MM` (pelo vencimento), `cliente_id`, `situacao=atrasada|aberta` e `id`.

Cada item traz os campos da tabela e mais `cliente_nome`, `cliente_telefone`, `cliente_email`, `cliente_documento`, `cliente_contato`, `situacao` (`aberta`, `atrasada`, `paga` ou `cancelada`), `dias_atraso`, `nota_numero` e `nota_status`. A ordem é por vencimento e nome.

### `POST /api/cobrancas`

Cobrança avulsa. Obrigatórios: `cliente_id`, `valor` (> 0) e `vencimento`. Opcionais: `servico_id`, `descricao`, `forma`, `emitir_nfse` e `competencia` (padrão: o mês do vencimento). Sempre nasce `aberta`. Resposta `201` com a cobrança.

### `PUT /api/cobrancas/:id`

Altera só `cliente_id`, `servico_id`, `descricao`, `valor`, `vencimento`, `forma` e `emitir_nfse`. Status e pagamento mudam pelas rotas `baixar` e `reabrir`.

### `DELETE /api/cobrancas/:id`

**`409`** se houver nota vinculada.

### `POST /api/cobrancas/gerar`

Corpo `{ "competencia": "2026-12" }`. Gera as cobranças do mês para as recorrências ativas (veja [Regras](07-regras-de-negocio.md#72-geração-das-cobranças-do-mês)). Resposta:

```json
{ "criadas": 10, "existentes": 2, "total": 15800, "competencia": "2026-12" }
```

### `POST /api/cobrancas/:id/baixar`

Registra o pagamento.

```jsonc
{
  "valor_pago": 1500,          // opcional; padrão = valor da cobrança
  "pago_em": "2026-12-09",     // opcional; padrão = hoje
  "forma": "pix",              // opcional; padrão = forma da cobrança
  "emitir_nfse": true,         // opcional; padrão = cobrança.emitir_nfse E fiscal.emissao_automatica
  "gerar_recibo": true         // opcional
}
```

Resposta:

```jsonc
{
  "cobranca": { /* cobrança atualizada */ },
  "nota": { "id": 31, "numero": 31 },  // ou null
  "recibo": { /* recibo */ },          // ou null
  "aviso": null                        // ou "Pagamento registrado, mas a nota não foi emitida: <motivo>"
}
```

Se a nota falhar, o pagamento **continua registrado** e a cobrança fica com `emitir_nfse = 1`, aparecendo em "aguardando emissão". `400` se a cobrança estiver cancelada.

### `POST /api/cobrancas/:id/reabrir`

Desfaz o pagamento: volta para `aberta` e limpa `pago_em`, `valor_pago` e `nota_id`. **`409`** se houver nota que não esteja cancelada.

### `GET /api/cobrancas/:id/recibo.pdf`

PDF do recibo, aberto no navegador (`inline`, nome `recibo-0001.pdf`). Cria o recibo na primeira vez. `400` se a cobrança não estiver paga.

### `GET /api/cobrancas/:id/pix`

```json
{ "codigo": "000201...6304ABCD", "svg": "<svg ...>", "valor": 1500, "cliente": "...", "descricao": "..." }
```

`400` se a empresa não tiver chave Pix.

### `GET /api/cobrancas/:id/mensagem?modelo_id=`

Monta a mensagem com o modelo pedido ou com o **sugerido** para a situação.

```jsonc
{
  "modelos": [ { "id": 1, "nome": "Lembrete antes do vencimento", "gatilho": "lembrete" } ],
  "modelo_id": 1,
  "texto": "Olá, Ana! ...",
  "whatsapp": "https://wa.me/5511900000000?text=...",   // null sem telefone válido
  "email": "mailto:...?subject=...&body=...",           // null sem e-mail
  "telefone": "(11) 90000-0000",
  "email_cliente": "financeiro@cliente.com.br"
}
```

### `POST /api/cobrancas/:id/lembrete`

Corpo `{ "canal": "WhatsApp" }`. A interface envia `WhatsApp`, `e-mail` ou `cópia`. Grava `ultimo_lembrete = hoje` e registra *"Mensagem enviada por <canal>"* no histórico do cliente. **Não envia nada**: só registra que a pessoa enviou.

### `GET /api/lembretes`

Fila de lembretes: cobranças abertas que estão **em atraso ou vencem nos próximos 3 dias**. Cada item traz `{ cobranca, gatilho, modelo_nome, texto, whatsapp, email, telefone, email_cliente }`.

---

## 5.7 Contas a pagar e fluxo de caixa

| Rota | Descrição |
|---|---|
| `GET /api/despesas?mes=AAAA-MM` | Despesas (do mês, se informado) com `situacao` (`aberta`, `atrasada` ou `paga`). |
| `POST /api/despesas/:id/pagar` | Corpo `{ "pago_em": "AAAA-MM-DD" }` (opcional). Marca como paga. Se a despesa é **recorrente**, cria a do mês seguinte (mesmo dia, limitado ao último dia do mês), caso ainda não exista outra com a mesma descrição naquele mês. Resposta `{ "ok": true, "proxima": "2027-01-10" \| null }`. |
| `POST /api/despesas/:id/reabrir` | Volta para `aberta` e limpa `pago_em`. |
| `GET /api/fluxo?meses=12` | Fluxo de caixa com `meses` realizados (3 a 24, padrão 12) e mais 3 meses projetados. |

Resposta de `/api/fluxo`:

```jsonc
{
  "serie": [
    {
      "mes": "2026-12", "futuro": false, "atual": true,
      "entradas": 12500, "saidas": 7300,          // realizados (data do pagamento)
      "entradas_prev": 5900, "saidas_prev": 1200, // ainda por realizar (mês atual e futuros)
      "resultado": 5200, "acumulado": 48100       // acumulado = null nos meses futuros
    }
  ],
  "categorias": [ { "categoria": "Pessoal", "total": 42000 } ],
  "totais": { "entradas": 150000, "saidas": 98000, "resultado": 52000, "margem": 34.67 }
}
```

---

## 5.8 Agenda e mensagens

| Rota | Descrição |
|---|---|
| `GET /api/eventos?de=AAAA-MM-DD&ate=AAAA-MM-DD` | Eventos com `cliente_nome`, por início. Sem `de` e `ate`, devolve todos. |
| `GET /api/modelos` | Modelos de mensagem. |

`eventos.inicio` e `fim` são texto `AAAA-MM-DD HH:MM`. `tipo` pode ser `reuniao`, `tarefa`, `prazo`, `visita` ou `ligacao`.

---

## 5.9 Fiscal e notas

| Rota | Descrição |
|---|---|
| `GET /api/fiscal/codigos?q=contab` | Busca nos códigos de tributação nacional (até 30), por início do código ou por todas as palavras da descrição, sem acento. Sem `q`, devolve os 30 primeiros. Cada item: `codigo`, `item`, `descricao`. |
| `GET /api/fiscal/sugestoes` | Para cada CNAE da empresa: `{ cnae, descricao, principal, codigos[], origem: "correspondencia" \| "aproximada" \| "sem", obs }`. |
| `GET /api/notas` | `{ notas (até 500, sem o XML), pendentes (cobranças pagas sem nota), fiscal (configuração), certificado (dados públicos ou null) }`. |
| `POST /api/notas` | Nota avulsa (veja abaixo). |
| `POST /api/notas/lote` | Corpo `{ "cobranca_ids": [1, 2] }`, ou vazio para **todas as pendentes**. Resposta `{ "emitidas": 5 }`. |
| `GET /api/notas/:id/xml` | XML da DPS (`application/xml`). Com `?baixar=1`, vem como anexo `dps-000031.xml`. |
| `POST /api/notas/:id/cancelar` | Marca `status = cancelada` e solta a cobrança vinculada (`nota_id = NULL`). |

### `POST /api/notas`

```jsonc
{
  "cliente_id": 5,              // OU tomador_nome + tomador_doc
  "tomador_nome": "Fulano",
  "tomador_doc": "00000000000",
  "descricao": "Consultoria tributária",   // obrigatório
  "ctribnac": "172001",                    // obrigatório, 6 dígitos
  "valor": 800                             // obrigatório, > 0
}
```

Com `cliente_id`, nome, documento e endereço do tomador vêm do cadastro. Resposta `201` com `{ id, numero, valor, status }`. Erros comuns (`400`): empresa sem CNPJ ou código IBGE, tomador ausente, valor zero, código de tributação ausente.

---

## 5.10 Orçamentos e recibos

| Rota | Descrição |
|---|---|
| `GET /api/orcamentos` | Orçamentos, mais novos primeiro, com `itens` já convertidos de JSON. |
| `POST /api/orcamentos` | Cria com número sequencial e status `rascunho`. |
| `PUT /api/orcamentos/:id` | Com `itens`, recalcula tudo. Só com `status`, troca a situação (`rascunho`, `enviado`, `aprovado` ou `recusado`). |
| `DELETE /api/orcamentos/:id` | Exclui. |
| `GET /api/orcamentos/:id/pdf` | PDF (`orcamento-0001.pdf`, inline). |
| `POST /api/orcamentos/:id/aprovar` | Corpo `{ "vencimento": "AAAA-MM-DD" }` (opcional, padrão hoje + 7). Exige `cliente_id`. Cria a cobrança e marca `aprovado`. Resposta `{ cobranca }`. |
| `GET /api/recibos` | Recibos, mais novos primeiro. |
| `POST /api/recibos` | `{ "cobranca_id": 9 }` gera ou devolve o recibo da cobrança paga. Avulso: `{ cliente_id \| pagador_nome, pagador_doc, valor (> 0), referente, data, forma }`. |
| `DELETE /api/recibos/:id` | Exclui. |
| `GET /api/recibos/:id/pdf` | PDF (`recibo-0001.pdf`, inline). |

Corpo de orçamento:

```jsonc
{
  "cliente_id": 5,                 // OU cliente_nome (interessado não cadastrado)
  "itens": [
    { "servico_id": 2, "nome": "Abertura de empresa", "descricao": "...", "qtd": 1, "preco": 1200 }
  ],                               // pelo menos 1 item com nome
  "desconto": 100,
  "validade": "2026-12-24",        // padrão: hoje + 15 dias
  "observacoes": "Pagamento em até 2x."
}
```

`total = max(0, soma(qtd × preço) − desconto)`.

---

## 5.11 Empresa, certificado e demonstração

### `GET /api/empresa`

```jsonc
{
  "empresa": { /* config "empresa" (ver Banco de dados) */ },
  "fiscal": { "ambiente": "simulacao", "serie": "1", "proximo_numero": 32, "aliquota_iss": 2, "emissao_automatica": true },
  "certificado": { /* dados públicos + dias_restantes, dias_totais, situacao */ },  // ou null
  "sugestoes": [ /* igual a /api/fiscal/sugestoes */ ],
  "segmentos": [ { "chave": "contabilidade", "nome": "Escritório de contabilidade" } ],
  "demo": true
}
```

### `PUT /api/empresa`

Corpo `{ "empresa": { ... }, "fiscal": { ... } }`. As duas partes são opcionais e **mescladas** com o que já existe. Na parte fiscal:
- `ambiente` é sempre forçado para `simulacao`;
- `proximo_numero` tem mínimo de 1;
- `aliquota_iss` fica entre 0 e 5;
- `ctribnac_padrao`, se enviado, precisa ter 6 dígitos.

Resposta: o mesmo que o `GET`.

### `POST /api/certificado`

```json
{ "arquivo": "<.pfx em base64>", "senha": "...", "nome": "empresa.pfx" }
```

Lê o certificado no Python, exige chave privada e guarda arquivo e senha **cifrados**. Resposta `{ certificado, aviso }`. O `aviso` aparece quando o CNPJ do certificado é diferente do CNPJ da empresa. Erros: arquivo ausente, senha errada ou arquivo não A1, sem chave privada, `cryptography` não instalado.

### `DELETE /api/certificado`

Apaga o certificado guardado. A chave `segredo.key` continua no disco.

### `POST /api/demo/limpar`

Apaga os dados de demonstração (veja [Banco de dados](06-banco-de-dados.md#66-dados-de-demonstração)). `400` se já foram apagados. Resposta: o mesmo que `GET /api/empresa`.

---

## 5.12 Rotas fora da API

| Rota | Resposta |
|---|---|
| Arquivos de `client/dist` | Interface compilada (JS, CSS, fontes, ícone). |
| Qualquer outra rota | `client/dist/index.html` (a interface usa rotas com `#`). |
| Sem `client/dist` | Texto *"Interface ainda não compilada. Rode: npm run build"*. |
