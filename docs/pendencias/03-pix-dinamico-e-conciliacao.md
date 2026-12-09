# 3. Pix dinâmico, Pix Automático e conciliação

**Prioridade:** alta · **Porte:** médio · **Depende de:** o mesmo banco ou gateway escolhido para os [boletos](02-boletos.md)

## 3.1 Onde estamos

O sistema gera um **Pix estático** (BR Code copia e cola + QR Code) com o valor da cobrança, direto na chave da empresa (veja [Pix e documentos](../09-pix-e-documentos.md)). Funciona com qualquer banco e sem integração, mas:
- o banco **não avisa** o sistema quando o cliente paga;
- a baixa é **manual**;
- o identificador `COB00000012` nem sempre aparece no extrato.

## 3.2 Três evoluções, da mais simples à mais completa

| Evolução | O que resolve | Precisa de |
|---|---|---|
| **A. Conciliação por extrato** | Baixa em lote a partir do extrato do banco, sem integração | Nada além do arquivo OFX do internet banking |
| **B. Pix dinâmico (cobrança imediata)** | QR Code único por cobrança, com confirmação automática do pagamento | API Pix do banco ou gateway (credenciais + certificado) |
| **C. Pix Automático** | Débito recorrente autorizado pelo cliente uma vez: ideal para **honorários mensais** | Provedor que ofereça Pix Automático |

A **A** pode ser feita **já**, e serve também como rede de segurança para as outras.

## 3.3 A. Conciliação por extrato (OFX)

1. Na tela Contas a receber, botão **"Conciliar extrato"**: a pessoa envia o arquivo **OFX** (ou CSV) baixado do internet banking.
2. O sistema lê as **entradas** do período e, para cada uma, procura cobranças em aberto:
   - mesmo **valor**, com vencimento próximo;
   - identificador `COB...` na descrição do lançamento, quando existir;
   - nome do pagador parecido com o do cliente.
3. Mostra uma lista de **sugestões** ("R$ 890,00 em 10/12 → Padaria Pão Dourado, honorários 12/2026"), com a confiança de cada uma.
4. A pessoa confere e confirma. A baixa usa a **data do lançamento** como `pago_em`.
5. Lançamentos sem par ficam numa lista "não identificados", para tratar à mão.

Também serve para as **contas a pagar**: saídas do extrato sugerem a baixa das despesas.

**Onde fica:** leitura do OFX em Python (`integracoes/extrato.py`, ação `extrato.ler`), o casamento em `server/conciliacao.js` e a tela em `Receber.jsx`. Não precisa de internet.

## 3.4 B. Pix dinâmico

No padrão da **API Pix do Banco Central**, oferecida pelos bancos (PSPs) e por gateways:

1. **Criar cobrança** (`cob`, imediata, ou `cobv`, com vencimento, juros e multa) com um **`txid`** próprio. Sugestão: o id da cobrança no Finax Vision, com prefixo.
2. Receber o **Pix copia e cola dinâmico** e o QR Code, e guardar na cobrança (substitui o Pix estático).
3. **Confirmação:**
   - por **webhook** do PSP, que exige endereço público: veja as opções em [Boletos](02-boletos.md#webhook-ou-consulta-periódica);
   - ou por **consulta** periódica das cobranças pagas pelo `txid`.
4. Baixa automática idempotente, igual à do boleto, com NFS-e e recibo.
5. **Devolução** (estorno) pela API, com registro no histórico.

A integração costuma exigir **certificado do PSP** (mTLS) e credenciais OAuth2, que devem ser guardados no cofre, como o certificado A1. Ações da ponte: `pix.criar`, `pix.consultar`, `pix.devolver` e `pix.pagos_desde`, no mesmo adaptador do boleto.

Com **boleto híbrido**, o QR Pix já vem no boleto e o pagamento chega pelo mesmo canal de aviso. Nesse caso o Pix dinâmico avulso serve para cobranças sem boleto.

## 3.5 C. Pix Automático (recorrência)

O **Pix Automático**, lançado pelo Banco Central em 2025, permite que o cliente **autorize uma vez** débitos recorrentes, como o honorário mensal. O valor sai da conta dele na data combinada, sem ele precisar pagar todo mês.

Encaixa direto nas **Recorrências** do sistema:

1. Na recorrência, opção **"Cobrar por Pix Automático"**.
2. O sistema cria a solicitação de autorização no provedor e envia o link ao cliente.
3. Guarda o id da autorização na recorrência e a situação (pendente, ativa, cancelada).
4. Na geração do mês, as cobranças dessas recorrências são **agendadas** no provedor.
5. A confirmação dá baixa sozinha. Uma falha (saldo insuficiente, autorização revogada) gera aviso no Radar e lembrete ao cliente.

Mudanças no banco: `assinaturas` ganha `pix_automatico_id` e `pix_automatico_situacao`, e `cobrancas` ganha `agendada_em`.

> Confirme no provedor escolhido se ele oferece Pix Automático via API, quais as tarifas e as regras de agendamento antes de prometer o recurso aos clientes.

## 3.6 Lista de verificação

- [ ] Conciliação por OFX: leitura, sugestões, confirmação e não identificados
- [ ] Conciliação também das contas a pagar
- [ ] Pix dinâmico: criar, mostrar QR, confirmar (polling e/ou webhook), devolver
- [ ] `txid` ligado à cobrança e idempotência dos avisos
- [ ] Pix Automático: autorização, agendamento, falhas no Radar
- [ ] Credenciais e certificado do PSP no cofre
- [ ] Testes com respostas simuladas e no sandbox
- [ ] Manual, API e banco de dados atualizados
