# 6. Outras melhorias

Itens menores ou que dependem dos anteriores. Cada um tem o problema que resolve, a solução proposta e o porte.

## 6.1 Juros, multa e desconto

**Problema:** cobranças em atraso não mostram o valor atualizado, e quem dá a baixa calcula à mão.

**Solução:**
- Na configuração da empresa: **multa** (%), **juros ao mês** (% pró-rata por dia) e **desconto** por pagamento antecipado, com a opção de sobrescrever por cliente ou por recorrência.
- Valor atualizado calculado na listagem (`valor_atualizado`) e mostrado nas cobranças em atraso.
- Nova variável de mensagem `{valor_atualizado}`.
- Na baixa, o valor sugerido passa a ser o atualizado. A diferença aparece no fluxo como **receita financeira**.
- Os mesmos parâmetros vão para o boleto e o Pix com vencimento ([itens 2](02-boletos.md) e [3](03-pix-dinamico-e-conciliacao.md)).

**Porte:** pequeno.

## 6.2 Exportação e relatórios

**Problema:** o contador e o dono precisam dos números fora do sistema.

**Solução:**
- Botão **Exportar** (CSV e Excel) em Contas a receber, Contas a pagar, Fluxo de caixa, Clientes e Notas, sempre com o filtro da tela.
- Relatórios em PDF: **inadimplência por cliente**, **recebimentos do período**, **notas emitidas no mês** (para conferência fiscal) e **DRE simplificada** (receitas, despesas por categoria, resultado).
- Exportação do XML de todas as notas do mês num arquivo `.zip`.

**Porte:** pequeno a médio.

## 6.3 Repasse ao proprietário (imobiliárias)

**Problema:** a imobiliária recebe o aluguel, desconta a taxa de administração e repassa o restante ao proprietário. Hoje o sistema não modela isso.

**Solução:**
- Cadastro de **imóveis** (endereço, proprietário, inquilino, valor do aluguel, taxa de administração em % ou valor, dia do repasse).
- A recorrência do inquilino gera a cobrança do aluguel. Ao ser paga, gera um **repasse a pagar** ao proprietário (aluguel − taxa − despesas descontadas, como IPTU ou condomínio, se combinadas).
- **Demonstrativo do proprietário** em PDF, mês a mês.
- A NFS-e é emitida **sobre a taxa de administração**, e não sobre o aluguel.
- No fluxo de caixa, o aluguel recebido e o repassado ficam separados da receita própria.

**Porte:** médio.

## 6.4 Anexos

**Problema:** contratos, comprovantes e documentos ficam fora do sistema.

**Solução:** anexar arquivos (PDF, imagens) ao cliente, à cobrança, à despesa e ao orçamento.
- **Local:** pasta `dados/anexos/<tabela>/<id>/`, com tamanho máximo por arquivo.
- **No Supabase:** Storage privado, com regras por empresa ([veja](07-supabase-banco-oficial.md#78-arquivos-no-storage)).

O comprovante anexado na baixa ajuda na conciliação.

**Porte:** pequeno.

## 6.5 Lembretes automáticos

**Problema:** hoje o sistema monta a mensagem, mas a pessoa precisa enviar uma a uma.

**Solução, em etapas:**
1. **E-mail automático:** configuração de SMTP (do provedor de e-mail do escritório) e **régua de cobrança** (por exemplo: 3 dias antes, no dia, 3 e 10 dias depois), usando os modelos que já existem. Cada envio fica no histórico.
2. **WhatsApp automático:** pela **API oficial do WhatsApp Business** (Meta), com número verificado e **modelos aprovados** pela Meta. Envios iniciados pela empresa têm custo por mensagem. Ferramentas não oficiais que automatizam o WhatsApp Web violam os termos de uso e arriscam o bloqueio do número, e não devem ser usadas.
3. Pausar a régua por cliente (acordo de pagamento) e parar sozinha quando a cobrança é paga.

**Porte:** médio. O envio automático por WhatsApp depende de conta e aprovação na Meta.

## 6.6 Importação de dados

**Problema:** cadastrar dezenas de clientes à mão no primeiro uso.

**Solução:** importar **clientes** e **recorrências** de uma planilha (CSV/Excel) com um modelo pronto para baixar, prévia com os erros encontrados antes de gravar e busca de CNPJ em lote (respeitando o limite da BrasilAPI).

**Porte:** pequeno.

## 6.7 Outras ideias

| Ideia | Valor |
|---|---|
| **Acordos e parcelamentos** de dívidas em atraso | Transforma várias cobranças vencidas em parcelas novas, com histórico. |
| **Centros de custo** e categorias de receita | Análise por área (contábil, fiscal, pessoal). |
| **Metas** de faturamento e de inadimplência no Painel | Acompanhamento mensal. |
| **Contratos** com reajuste por índice (IPCA, IGP-M) na data de aniversário | Reajuste individual automático em vez do reajuste em lote. |
| **Aplicativo instalável (PWA)** | Atalho no celular e na área de trabalho, depois que houver acesso fora do computador. |
| **Portal do cliente** | O cliente vê boletos, notas e recibos dele (exige login e servidor na internet). |

## 6.8 Lista de verificação geral

- [ ] Cada melhoria entregue com testes, manual e documentação técnica atualizados
- [ ] Melhorias com dinheiro (juros, repasse, acordos) validadas com o escritório antes de ir para produção
