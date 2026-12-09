# 9. Pix, PDFs e mensagens

## 9.1 Pix copia e cola e QR Code

Implementado em `server/pix.js`, sem depender de banco ou intermediário: o dinheiro cai **direto na chave Pix da empresa**.

### Como o código é montado

É um **BR Code estático** no padrão EMV do Banco Central. Cada campo é `ID (2) + tamanho (2) + valor`:

| ID | Conteúdo | Valor usado |
|---|---|---|
| `00` | Versão do formato | `01` |
| `26` | Conta do recebedor | `00` = `br.gov.bcb.pix` e `01` = chave Pix |
| `52` | Categoria do comerciante | `0000` |
| `53` | Moeda | `986` (real) |
| `54` | Valor | Valor da cobrança com 2 casas (omitido se zero) |
| `58` | País | `BR` |
| `59` | Nome do recebedor | `pix_nome`, fantasia ou razão social: sem acentos, maiúsculas, até 25 caracteres |
| `60` | Cidade | Cidade da empresa: sem acentos, maiúsculas, até 15 caracteres |
| `62` | Dados adicionais | `05` = identificador `COB00000012` (o `id` da cobrança com 8 dígitos) |
| `63` | CRC16 | CRC16-CCITT (polinômio `0x1021`, início `0xFFFF`), em hexadecimal |

### Normalização da chave

| Tipo | Tratamento |
|---|---|
| `cnpj`, `cpf` | Só dígitos. |
| `telefone` | Só dígitos com `+55` na frente (se o número já começa com 55 e tem mais de 11 dígitos, só ganha o `+`). |
| `email` | Minúsculas. |
| `aleatoria` | Como digitada (sem espaços nas pontas). |

### QR Code

`qrSvg()` gera um SVG com margem 1 e correção de erro nível **M**, exibido na tela "Cobrar por Pix".

### Limitações

- **Estático:** o banco não avisa o sistema quando o Pix é pago. A **baixa é manual** em Contas a receber.
- O identificador `COB...` aparece no extrato de alguns bancos e ajuda a conciliar, mas não é garantido em todos.
- Sem chave cadastrada, a tela pede para cadastrar e as mensagens perdem o parágrafo do Pix.

Para baixa automática, a evolução é um **Pix dinâmico** (cobrança com `txid` registrada via API de um banco ou gateway, com webhook de pagamento). Veja [Próximos passos](14-historico-e-proximos-passos.md).

---

## 9.2 PDFs (orçamento e recibo)

Gerados no servidor por `server/pdf.js` com **pdfkit**, em A4, e enviados como `inline` (abrem no navegador, prontos para imprimir ou salvar).

### Visual comum

- **Cores:** tinta `#18181B`, texto secundário `#64748B`, linhas `#E2E8F0`, destaque `#2563EB` e fundo de caixas `#FAFAFA`.
- **Fonte:** Helvetica (embutida no PDF).
- **Cabeçalho:** faixa azul no topo, nome e dados da empresa (CNPJ, endereço, contatos), título do documento, número e data.
- **Rodapé:** *"Documento gerado pelo Finax Vision"*.

### Orçamento — `orcamento-0001.pdf`

1. Cabeçalho com "ORÇAMENTO", número e data.
2. Dados do cliente (do cadastro, se vinculado, ou só o nome do interessado) e **"Válido até"**.
3. Tabela de itens: **Serviço** (nome e descrição), **Qtd**, **Unitário** e **Total**.
4. **Subtotal**, **Desconto** (se houver) e **Total**.
5. Observações e condições.

### Recibo — `recibo-0001.pdf`

1. Cabeçalho com "RECIBO", número e data.
2. Caixa com o **valor recebido** em destaque e a **forma** de pagamento.
3. Texto: *"Recebemos de \<pagador\>, CNPJ/CPF nº \<documento\>, a importância de R$ X (\<valor por extenso\>), referente a \<descrição\>."*
4. Frase de quitação.
5. Cidade e data por extenso (ex.: "São Paulo, 9 de dezembro de 2026.").
6. Linha de assinatura com a razão social e o CNPJ da empresa.

**Valor por extenso** (`extenso()`): converte reais e centavos para texto em português, por exemplo *"mil duzentos e cinquenta reais e cinquenta centavos"*.

---

## 9.3 Mensagens (WhatsApp e e-mail)

O sistema **monta** a mensagem e **abre** o canal. Quem envia é a pessoa.

- **WhatsApp:** link `https://wa.me/55DDDNUMERO?text=...`. Abre o WhatsApp Web ou o aplicativo com a conversa e o texto prontos.
- **E-mail:** link `mailto:` com destinatário, assunto `"<empresa>: <descrição>"` e corpo. Abre o programa de e-mail padrão.
- **Copiar:** copia o texto para a área de transferência.

Cada envio fica registrado no histórico do cliente e atualiza a data do último lembrete da cobrança.

### Modelos padrão

Criados na instalação e recriados ao apagar a demonstração (`MODELOS_PADRAO`, em `server/segmentos.js`):

| Modelo | Gatilho | Canal | Resumo |
|---|---|---|---|
| Lembrete antes do vencimento | `lembrete` | WhatsApp | Lembra o vencimento e traz o Pix copia e cola. |
| Vence hoje | `vencimento` | WhatsApp | Avisa que vence hoje, com o Pix. |
| Cobrança em atraso | `atraso` | WhatsApp | Informa os dias de atraso, pede o comprovante se já pagou e traz o Pix. |
| Agradecimento pelo pagamento | `agradecimento` | WhatsApp | Confirma o recebimento e agradece. |
| Envio de nota fiscal | `livre` | E-mail | Texto para acompanhar a nota fiscal. |

Regras de montagem e variáveis em [Regras de negócio](07-regras-de-negocio.md#77-mensagens-e-lembretes).
