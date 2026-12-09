# 2. Boletos registrados

**Prioridade:** alta · **Porte:** médio · **Depende de:** escolher um banco ou gateway de pagamentos

## 2.1 Onde estamos

Hoje "Boleto" é só **uma das formas de pagamento** que se escolhe numa cobrança ou recorrência. O sistema **não gera** boleto, não registra no banco, não acompanha o pagamento e não dá baixa sozinho. A pessoa emite o boleto em outro sistema e marca a cobrança como paga à mão.

O objetivo é: ao gerar a cobrança, o boleto (de preferência **híbrido**, com QR Code Pix) sai registrado, o cliente recebe o link pela mensagem e, quando paga, o Finax Vision dá baixa e emite a NFS-e sozinho.

## 2.2 Caminhos possíveis

| Caminho | Como funciona | Prós | Contras |
|---|---|---|---|
| **A. API de cobrança do banco** (BB, Itaú, Bradesco, Santander, Caixa, Sicoob, Sicredi, Inter...) | O escritório usa a conta PJ que já tem. O sistema registra o boleto direto no banco. | Tarifas do próprio banco, dinheiro cai na conta de sempre. | Cada banco tem uma API diferente. Normalmente exige credenciais OAuth2 **e** certificado (mTLS). A homologação com o banco pode demorar. |
| **B. Gateway / conta de pagamentos** (Asaas, Efí, Iugu, Pagar.me, Cora...) | Uma API única para boleto, Pix e às vezes cartão, com webhooks prontos. | Integração mais rápida, sandbox simples, boleto híbrido e régua de cobrança prontos. | Taxa por boleto pago. O dinheiro passa pela conta do gateway até o saque ou repasse. |
| **C. Hub de boletos** (ex.: Kobana, TecnoSpeed) | Uma API que conversa com vários bancos. | Troca de banco sem reescrever a integração. | Custo adicional do hub. |
| **D. Arquivo CNAB 240/400** (remessa e retorno) | O sistema gera um arquivo, a pessoa envia pelo internet banking e depois importa o retorno. | Funciona com qualquer banco, sem API. | Manual, sem tempo real, formato antigo e trabalhoso. |

**Recomendação:** começar com **um** provedor que tenha **sandbox, boleto híbrido e webhook**:
- **caminho A**, se o banco do escritório tiver API de cobrança madura;
- **caminho B**, para entregar mais rápido.

O código deve ficar atrás de um **adaptador** (seção 2.5), para dar para trocar de provedor depois. Use o **mesmo** provedor para o [Pix dinâmico](03-pix-dinamico-e-conciliacao.md).

> Preços e condições mudam: compare as tarifas por boleto **registrado** e por boleto **pago**, o prazo de crédito e o custo de cancelamento antes de escolher.

## 2.3 Fluxos que precisam existir

| Fluxo | Quando | O que acontece |
|---|---|---|
| **Emitir** | Ao gerar as cobranças do mês (se a forma é boleto) ou pelo botão "Emitir boleto" | Registra no provedor e guarda: id externo, nosso número, linha digitável, código de barras, Pix copia e cola (híbrido) e link do PDF. |
| **Enviar** | Lembretes e mensagem | Novas variáveis nos modelos: `{boleto_link}`, `{linha_digitavel}`. O parágrafo some quando não há boleto, como já acontece com `{pix}`. |
| **Confirmar pagamento** | Webhook do provedor **ou** consulta periódica | Dá baixa: `pago_em` = data do crédito, `valor_pago` = valor efetivamente pago (com juros e multa, se houver). Dispara a NFS-e automática e o recibo, como na baixa manual. |
| **Alterar vencimento / segunda via** | O cliente pede | Atualiza no provedor e na cobrança. Envia a nova linha digitável. |
| **Cancelar (baixar o registro)** | Cobrança cancelada ou excluída | Pede a baixa do boleto no provedor **antes** de excluir. |
| **Desfazer pagamento** | Estorno ou baixa errada | A baixa automática não pode ser desfeita sem checar a situação no provedor. |

### Webhook ou consulta periódica?

O provedor avisa o pagamento por **webhook**, uma chamada HTTP para um endereço do sistema. Hoje o Finax Vision só aceita conexões do próprio computador (`127.0.0.1`), então o banco **não consegue chamá-lo**. Há três saídas:

1. **Consulta periódica (polling):** o servidor local pergunta ao provedor, a cada 15 ou 30 minutos e ao abrir o sistema, quais boletos foram pagos. Funciona **sem expor nada à internet**. Recomendado para a versão local.
2. **Função na nuvem recebendo o webhook:** por exemplo uma **Edge Function do Supabase**, que grava o evento numa tabela. O sistema lê de lá. Natural se a decisão for [usar o Supabase](07-supabase-banco-oficial.md#79-webhooks-de-boleto-e-pix).
3. **Servidor publicado** com HTTPS: só junto com login (veja [Login e rede](04-login-usuarios-e-rede.md)).

Em qualquer caso, a **consulta periódica** deve existir como rede de segurança, porque webhooks podem falhar.

## 2.4 Mudanças no banco de dados

Em `cobrancas`:

| Coluna | Tipo | Uso |
|---|---|---|
| `provedor` | TEXT | `inter`, `asaas`, `efi`... |
| `externo_id` | TEXT | Id do boleto no provedor (único por provedor). |
| `nosso_numero` | TEXT | Identificação bancária do boleto. |
| `linha_digitavel` | TEXT | Para copiar e colar. |
| `codigo_barras` | TEXT | |
| `pix_copia_cola` | TEXT | Do boleto híbrido. Substitui o Pix estático nessa cobrança. |
| `boleto_url` | TEXT | PDF ou página do boleto. |
| `situacao_provedor` | TEXT | Situação crua no provedor (registrado, pago, baixado...). |
| `tarifa` | REAL | Custo cobrado pelo provedor (vira despesa, veja abaixo). |

Nova tabela `eventos_pagamento` (registro de tudo o que o provedor informou):

| Coluna | Uso |
|---|---|
| `provedor`, `evento_id` | **Únicos juntos**: garantem que o mesmo aviso não é processado duas vezes (idempotência). |
| `cobranca_id` | Cobrança relacionada (pode ser nula se não for encontrada). |
| `tipo` | `pago`, `vencido`, `cancelado`, `estornado`... |
| `valor`, `data` | Valor e data do pagamento ou crédito. |
| `bruto` | JSON recebido, para auditoria. |
| `processado_em`, `erro` | Controle do processamento. |

Na configuração da empresa: provedor escolhido, ambiente (sandbox ou produção), credenciais **cifradas** com o mesmo cofre do certificado (`server/cofre.js`), juros, multa e desconto padrão, e dias para baixa automática do registro após o vencimento.

## 2.5 Onde fica o código

As integrações externas ficam no Python, seguindo o padrão do projeto, com **um adaptador por provedor**:

```
integracoes/
├── ponte.py                    registra as ações abaixo
└── cobranca/
    ├── base.py                 interface comum: emitir, consultar, alterar, cancelar, listar_pagos
    ├── inter.py                adaptador de um banco (exemplo)
    └── asaas.py                adaptador de um gateway (exemplo)
```

| Ação da ponte | Entrada | Saída |
|---|---|---|
| `boleto.emitir` | cobrança, cliente (pagador), configuração | `externo_id`, `nosso_numero`, `linha_digitavel`, `codigo_barras`, `pix_copia_cola`, `boleto_url` |
| `boleto.consultar` | `externo_id` | situação, valor pago, data |
| `boleto.alterar` | `externo_id`, novo vencimento ou valor | dados atualizados |
| `boleto.cancelar` | `externo_id` | ok |
| `boleto.pagos_desde` | data e hora | lista de pagamentos (para a consulta periódica) |

No Node:
- `server/cobranca.js` (novo) com `emitirBoleto`, `sincronizarPagamentos` (polling) e `processarEvento` (baixa idempotente);
- rotas `POST /api/cobrancas/:id/boleto`, `POST /api/cobrancas/:id/boleto/cancelar` e `POST /api/boletos/sincronizar`;
- um temporizador no servidor que chama `sincronizarPagamentos` a cada intervalo.

## 2.6 Casos que precisam de regra

| Caso | Regra sugerida |
|---|---|
| Pago **a mais** (juros e multa) | `valor_pago` = valor recebido. A diferença aparece no fluxo como receita financeira. |
| Pago **a menos** | Dar baixa e avisar no Radar, ou manter em aberto com saldo (decidir com o escritório). |
| Pago **duas vezes** | Registrar o segundo evento como crédito do cliente e avisar no Radar. |
| Pago **depois de cancelado** | Avisar no Radar para reabrir a cobrança ou devolver o valor. |
| **Estorno** | Reabrir a cobrança e avisar. Não cancelar a nota sozinho. |
| **Tarifa** do provedor | Lançar como despesa paga, na categoria "Financeiras", agrupada por mês. |
| Pagamento em fim de semana ou feriado | Usar a **data do crédito** informada pelo provedor como `pago_em`. |

## 2.7 Segurança

- Credenciais e certificados do provedor **cifrados** no cofre, nunca em texto no banco nem no código.
- Webhook: validar token ou assinatura do provedor, responder rápido e processar de forma **idempotente**.
- Registrar cada chamada ao provedor (sem dados sensíveis) para auditoria.
- Testar tudo no **sandbox** antes de ativar a produção.

## 2.8 Lista de verificação

- [ ] Provedor escolhido (tarifas comparadas) e conta de sandbox criada
- [ ] Adaptador com emitir, consultar, alterar, cancelar e listar pagos
- [ ] Boleto híbrido emitido a partir da cobrança e da geração do mês
- [ ] Variáveis `{boleto_link}` e `{linha_digitavel}` nos modelos de mensagem
- [ ] Baixa automática (polling e, se houver, webhook) com idempotência
- [ ] NFS-e e recibo disparados pela baixa automática
- [ ] Cancelamento e alteração de vencimento sincronizados
- [ ] Casos da seção 2.6 tratados e avisados no Radar
- [ ] Tarifas lançadas como despesa
- [ ] Testes automatizados com respostas simuladas do provedor
- [ ] Manual do usuário, API e banco de dados atualizados
