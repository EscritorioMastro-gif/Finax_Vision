# 7. Regras de negócio

As regras ficam no servidor, principalmente em `server/regras.js`, `server/fiscal.js` e `server/index.js`. A interface só exibe o resultado.

"Hoje" é sempre a **data local** do computador.

---

## 7.1 Situação de uma cobrança

O banco grava só `aberta`, `paga` ou `cancelada`. A **situação** mostrada é calculada a cada consulta:

| Situação | Regra |
|---|---|
| `paga` | `status = 'paga'` |
| `cancelada` | `status = 'cancelada'` |
| `atrasada` | `status = 'aberta'` **e** `vencimento < hoje` |
| `aberta` | `status = 'aberta'` e `vencimento ≥ hoje` |

`dias_atraso = hoje − vencimento` (dias inteiros) para as atrasadas, ou 0 nos outros casos.

O mesmo vale para **contas a pagar**: `atrasada` = aberta com vencimento anterior a hoje.

---

## 7.2 Geração das cobranças do mês

`gerarCobrancas(competencia)`, disparada pelo botão "Gerar cobranças do mês":

1. A competência precisa estar no formato `AAAA-MM`.
2. Seleciona as recorrências que cumprem tudo isto:
   - a recorrência está **ativa**;
   - o **cliente está ativo**;
   - `inicio` está vazio ou é até o último dia do mês;
   - `fim` está vazio ou é a partir do primeiro dia do mês.
3. Para cada uma:
   - se **já existe** cobrança com a mesma `assinatura_id` e `competencia`, pula e conta como "existente";
   - se não existe, cria a cobrança com:
     - **descrição** `"<descrição da recorrência ou nome do serviço ou 'Mensalidade'> - MM/AAAA"`;
     - **valor** = valor atual da recorrência;
     - **vencimento** = `dia_vencimento` no mês, limitado ao último dia (dia 31 em fevereiro vira 28 ou 29);
     - **forma** e **emitir_nfse** iguais aos da recorrência.
4. Devolve quantas foram criadas, quantas já existiam e o valor total criado.

Por isso o botão pode ser usado várias vezes no mesmo mês sem duplicar nada.

---

## 7.3 Baixa (pagamento) e reabertura

**Baixar** (`baixarCobranca` + rota `baixar`):

1. Recusa cobranças canceladas.
2. `valor_pago` = valor informado (se maior que zero) ou o valor da cobrança.
3. `pago_em` = data informada ou hoje. `forma` = forma informada ou a da cobrança.
4. Registra no histórico do cliente: *"Pagamento de R$ X recebido: <descrição>"*.
5. **Nota fiscal:** emite se o pedido trouxer `emitir_nfse`. Sem esse campo, emite se a cobrança tem `emitir_nfse = 1` **e** a emissão automática está ligada. Uma cobrança que já tem nota não é emitida de novo.
6. Se a emissão falhar, o pagamento **continua valendo**: a cobrança fica marcada para emitir depois e a resposta traz o aviso com o motivo.
7. Se pedido, gera o recibo.

**Reabrir** (desfazer pagamento):
- Recusa se houver nota fiscal **não cancelada**: *"Cancele a nota nº X antes de reabrir esta cobrança."*.
- Volta para `aberta` e limpa `pago_em`, `valor_pago` e `nota_id`.
- Registra *"Cobrança reaberta"* no histórico.

**Excluir:** recusado se houver nota vinculada.

---

## 7.4 Recorrências

- **Reajuste em lote:** percentual diferente de zero, maior que −100% e até +100%. Aplica `valor = round(valor × (1 + p/100), 2)` a **todas as recorrências ativas**. Cobranças já geradas não mudam.
- **Projeção em 12 meses** (tela): receita recorrente mensal × 12.
- **Recorrência sem cobrança no mês:** ativa, de cliente ativo, vigente no mês e sem cobrança daquela competência. Aparece no Radar.

---

## 7.5 Despesas fixas

Ao **pagar** uma despesa com `recorrente = 1`:

1. Calcula o vencimento do mês seguinte: mesmo dia, limitado ao último dia do mês.
2. Se ainda **não existe** despesa com a **mesma descrição** naquele mês, cria uma cópia em aberto (mesmo fornecedor, categoria, valor e observações).
3. A resposta informa a data da próxima (`proxima`).

Reabrir uma despesa paga não apaga a do mês seguinte.

---

## 7.6 Perfil de pagador

Calculado em `listarClientes()` para cada cliente:

- `pagas` = número de cobranças pagas (com data de pagamento);
- `atraso_medio` = média de `max(0, pago_em − vencimento)` em dias, nas cobranças pagas (pagar adiantado conta como 0);
- `atrasadas` = cobranças em aberto já vencidas.

```
se pagas = 0 e atrasadas = 0:   grau = "Novo", score = null
senão:
  score = max(0, round(100 − min(40, atraso_medio × 3) − min(45, atrasadas × 15)))
  grau  = A se score ≥ 85 · B se ≥ 70 · C se ≥ 50 · D abaixo
```

Exemplos:

| Situação | Cálculo | Score | Grau |
|---|---|---|---|
| Sempre em dia, nada vencido | 100 − 0 − 0 | 100 | A |
| Atraso médio de 4 dias, nada vencido | 100 − 12 − 0 | 88 | A |
| Atraso médio de 8 dias, 1 cobrança vencida | 100 − 24 − 15 | 61 | C |
| Atraso médio de 15 dias, 3 vencidas | 100 − 40 − 45 | 15 | D |

Na lista também aparecem `mensalidade` (soma das recorrências ativas), `em_aberto` (soma das cobranças abertas), `atrasadas` e `valor_atrasado`.

---

## 7.7 Mensagens e lembretes

### Modelo sugerido

| Situação da cobrança | Gatilho sugerido |
|---|---|
| Paga | `agradecimento` |
| Atrasada | `atraso` |
| Vence hoje | `vencimento` |
| Em aberto, vence depois | `lembrete` |

Se não houver modelo com o gatilho, usa o primeiro modelo cadastrado.

### Montagem

1. Divide o texto em parágrafos (separados por linha em branco).
2. Se **não houver código Pix** (empresa sem chave ou cobrança paga), **remove os parágrafos que contêm `{pix}`**.
3. Troca as variáveis: `{cliente}`, `{contato}` (contato ou nome), `{valor}` (R$), `{vencimento}` (DD/MM/AAAA), `{descricao}`, `{dias_atraso}`, `{empresa}` (fantasia ou razão social) e `{pix}`. Variáveis desconhecidas ficam como estão.
4. Reduz linhas em branco repetidas.
5. **Link do WhatsApp:** se o telefone tem 10 dígitos ou mais, gera `https://wa.me/<55 + número>?text=<texto>`. O 55 é acrescentado se o número tiver até 11 dígitos.
6. **Link de e-mail:** se o cliente tem e-mail, gera `mailto:` com assunto `"<empresa>: <descrição>"` e o texto no corpo.

### Fila de lembretes

Cobranças em aberto com **vencimento até hoje + 3 dias**, ou seja, as atrasadas e as que vencem em breve, cada uma com o modelo sugerido já montado.

O sistema **não envia** mensagens. Ele abre o WhatsApp ou o e-mail com o texto pronto e registra no histórico do cliente que a mensagem foi enviada.

---

## 7.8 Fluxo de caixa

Regime de **caixa**: o dinheiro conta no mês em que efetivamente entrou ou saiu (`pago_em`).

Para cada mês da série (padrão: 12 meses para trás, contando o atual, e 3 para a frente):

| Campo | Regra |
|---|---|
| `entradas` | Soma de `valor_pago` (ou `valor`) das cobranças **pagas** com `pago_em` no mês. |
| `saidas` | Soma das despesas **pagas** com `pago_em` no mês. |
| `entradas_prev` | Só no mês atual e nos futuros. Cobranças **abertas** com vencimento no mês. Nos meses **futuros**, soma também as recorrências ativas (com `fim` vazio ou a partir do início do mês) que ainda não têm cobrança gerada naquela competência. |
| `saidas_prev` | Só no mês atual e nos futuros. Despesas **abertas** com vencimento no mês. Nos meses **futuros**, soma também cada despesa fixa (pela descrição) ainda não lançada naquele mês. |
| `resultado` | `entradas − saidas`. |
| `acumulado` | Soma dos resultados desde o primeiro mês da série. `null` nos meses futuros. |

Totais do período (só meses realizados): entradas, saídas, resultado e **margem** = `resultado ÷ entradas × 100`.

**Categorias:** despesas pagas desde o primeiro mês da série, agrupadas por categoria, da maior para a menor.

Cobranças vencidas de meses anteriores **não** entram como previsão: elas aparecem em "Em atraso".

---

## 7.9 Painel

| Indicador | Regra |
|---|---|
| **Previsto no mês** | Soma das cobranças não canceladas com **vencimento** no mês. |
| **Recebido no mês** | Soma de `valor_pago` (ou `valor`) das cobranças **pagas** com **vencimento** no mês. |
| **Percentual** | `recebido ÷ previsto`, arredondado. |
| **Ainda a receber** | `max(0, previsto − recebido)`. |
| **Em atraso** | Cobranças abertas vencidas: quantidade, total e número de clientes. |
| **A pagar em 7 dias** | Despesas abertas com vencimento **até hoje + 7**, incluindo as vencidas. |
| **Receita recorrente** | Soma e quantidade das recorrências ativas. |
| **Resultado do mês (caixa)** | Entradas pagas no mês − despesas pagas no mês, pela data do pagamento. |
| **Maiores pendências** | Os 5 clientes com maior total vencido, com a data do vencimento mais antigo. |
| **Próximos compromissos** | 6 eventos não concluídos de hoje em diante. |

> "Recebido no mês" usa o **vencimento** (quanto das cobranças do mês já foi pago). "Resultado do mês (caixa)" usa a **data do pagamento**. Por isso os dois números podem ser diferentes: um cliente que pagou em dezembro uma cobrança de novembro entra no caixa de dezembro, mas não no recebido de dezembro.

### Radar do painel

Na ordem em que aparecem:

| Condição | Tom | Leva para |
|---|---|---|
| Certificado vencido | crítico | Minha empresa |
| Certificado vence em até 30 dias / até 60 dias | crítico / alerta | Minha empresa |
| Certificado não importado | informação | Minha empresa |
| Há cobranças em atraso | crítico | Contas a receber, filtro "em atraso" |
| Há contas a pagar vencidas | crítico | Contas a pagar |
| Há contas a pagar vencendo hoje | alerta | Contas a pagar |
| Há recorrências sem cobrança no mês | alerta | Recorrências |
| Há cobranças pagas aguardando nota | informação | Notas fiscais |
| Há orçamentos com status "enviado" | informação | Orçamentos |
| Há compromissos não concluídos hoje | informação | Agenda |

Sem nenhum item, o Radar mostra "Tudo em dia".

---

## 7.10 Orçamentos

- Precisa de pelo menos **um item com nome** e de um cliente (cadastrado ou só o nome).
- `total = max(0, Σ(qtd × preço) − desconto)`.
- Validade padrão: **15 dias** a partir de hoje.
- Número sequencial: maior número existente + 1.
- Ciclo: `rascunho` → `enviado` → `aprovado`. O status `recusado` também existe.
- **Aprovar** exige cliente cadastrado e cria uma cobrança com:
  - **descrição** `"<1º item>[ e mais N] (orçamento nº X)"`;
  - **valor** = total;
  - **vencimento** = data informada ou hoje + 7;
  - **competência** = mês atual, **forma** = Pix e **emitir_nfse** = 1;
  - **serviço** = o do primeiro item.

  O orçamento passa para `aprovado` e o histórico do cliente registra a aprovação.
- Na tela, um orçamento `enviado` com validade vencida fica destacado.

---

## 7.11 Recibos

- O recibo de cobrança só existe para cobrança **paga** e é **único** por cobrança. O primeiro pedido cria, os seguintes devolvem o mesmo.
- Dados copiados da cobrança: cliente, documento, valor pago, descrição (vira "referente a"), data do pagamento e forma.
- Recibo avulso: valor maior que zero e um pagador (cliente cadastrado ou nome).
- Número sequencial (maior + 1).

---

## 7.12 Clientes

- Excluir só é permitido sem cobranças e sem notas. Com movimento, a orientação é marcar como **inativo**.
- Ao excluir um cliente, as recorrências e o histórico dele são apagados (cascata). Eventos, orçamentos, recibos e notas ficam, sem o vínculo.
- Cliente inativo não gera cobranças nem conta em "recorrências sem cobrança".

---

## 7.13 Notas fiscais

Veja o capítulo [Notas fiscais (NFS-e)](08-fiscal-nfse.md).
