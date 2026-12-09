# 2. Manual do usuário

Este manual explica como usar cada tela do Finax Vision no dia a dia. Para instalar e abrir o sistema, veja [Instalação e operação](03-instalacao-e-operacao.md).

---

## 2.1 Primeiros passos

### Os dados de demonstração

Na primeira abertura, o sistema vem preenchido com um **escritório de contabilidade fictício**: 12 clientes com recorrências, 6 meses de histórico de pagamentos, contas a pagar, agenda e orçamentos. Nenhuma nota vem emitida: os pagamentos do mês aparecem como "aguardando emissão", para você testar a emissão. Uma faixa de aviso (amarela) no topo indica isso. Use esses dados para conhecer o sistema à vontade.

Quando quiser começar de verdade:

1. Clique em **"Começar com meus dados"**, na faixa de aviso.
2. Confirme em **"Apagar demonstração"**.

Isso apaga clientes, cobranças, recorrências, despesas, notas, orçamentos, recibos, agenda e serviços, e não tem como desfazer. Os modelos de mensagem voltam ao padrão, e um certificado digital já importado é mantido. Depois disso, o sistema leva você para **Minha empresa**.

### Configuração inicial recomendada

Faça nesta ordem:

1. **Minha empresa → Dados da empresa.** Digite o CNPJ e clique em **"Buscar na Receita Federal"**. Razão social, nome fantasia, endereço, código IBGE do município, regime e atividades (CNAEs) são preenchidos sozinhos. Confira e ajuste o **regime tributário**.
2. **Minha empresa → Segmento de atuação.** Escolha *contabilidade*, *imobiliária*, *advocacia* ou *outro* e clique em **"Carregar tabela de serviços sugerida"**.
3. **Minha empresa → Recebimento por Pix.** Informe o tipo e a chave Pix da empresa. Sem isso as cobranças não ganham QR Code.
4. **Minha empresa → Certificado digital (A1).** Importe o arquivo `.pfx` ou `.p12` com a senha. O sistema passa a avisar quando ele estiver para vencer.
5. **Minha empresa → Notas fiscais (NFS-e).** Confira série, próximo número, alíquota de ISS e se a nota deve sair **automaticamente quando o cliente pagar**.
6. Clique em **"Salvar alterações"**.
7. **Tabela de serviços:** ajuste preços e códigos de tributação.
8. **Clientes:** cadastre os clientes.
9. **Recorrências:** cadastre os contratos mensais.
10. **Contas a receber → "Gerar cobranças do mês"**.

---

## 2.2 Navegação

- **Menu lateral** (computador): agrupado em Financeiro, Fiscal e Ajustes. O cartão no rodapé mostra a situação do certificado digital.
- **Barra inferior** (celular): Painel, Receber, Agenda, Clientes e **Menu**, que abre o restante.
- **Busca rápida: Ctrl + K** (ou o campo "Buscar cliente, tela ou ação" no topo). Digite parte de um nome, CNPJ, tela ou ação ("nova cobrança", "orçamento"...). Use ↑ ↓ e Enter para escolher e Esc para fechar.
- **Tema claro/escuro:** botão de lua/sol no canto superior direito. A escolha fica guardada no navegador.
- **Teclado:** todas as telas funcionam só com o teclado. A primeira tecla Tab mostra **"Pular para o conteúdo"**, e Esc fecha janelas, uma de cada vez.
- **Avisos:** depois de uma ação, uma mensagem aparece no canto da tela. Alguns avisos têm o botão **Desfazer**, por exemplo depois de registrar um pagamento.

---

## 2.3 Painel

A primeira tela, com o resumo do momento:

| Bloco | O que mostra |
|---|---|
| **Recebido em (mês)** | Quanto das cobranças que vencem no mês já foi pago, a barra de progresso e quanto ainda falta receber. |
| **Em atraso** | Total vencido e não pago, e quantos clientes estão em atraso. |
| **A pagar em 7 dias** | Contas a pagar em aberto até daqui a 7 dias, incluindo as já vencidas. |
| **Receita recorrente** | Soma mensal dos contratos ativos. |
| **Resultado do mês (caixa)** | O que entrou menos o que saiu no mês, pela data do pagamento. |
| **Entradas e saídas dos últimos 6 meses** | Gráfico de barras. No mês atual aparecem também os valores ainda a realizar. |
| **Radar** | Lista do que precisa de atenção, cada item com um botão que leva à tela certa: certificado vencido ou vencendo, clientes em atraso, contas vencidas ou vencendo hoje, recorrências sem cobrança no mês, notas aguardando emissão, orçamentos aguardando resposta e compromissos de hoje. |
| **Maiores pendências** | Os 5 clientes com mais valor em atraso. |
| **Próximos compromissos** | Os próximos 6 itens da agenda. |

Os botões **Nova cobrança** e **Novo cliente** ficam no topo.

---

## 2.4 Clientes

### Lista

Cada linha mostra o cliente, o contato, a **mensalidade** (soma dos contratos ativos), o valor **em aberto**, a **situação** (em dia ou em atraso) e o **perfil de pagador**. A busca encontra por nome, CNPJ/CPF, contato ou etiqueta.

**Perfil de pagador** é uma nota calculada pelo histórico:

| Nota | Significa |
|---|---|
| **A** | Paga em dia (pontuação 85 ou mais). |
| **B** | Atrasos ocasionais e curtos (70 a 84). |
| **C** | Atrasos frequentes (50 a 69). |
| **D** | Atrasa muito ou tem várias cobranças vencidas (abaixo de 50). |
| **Novo** | Ainda não tem pagamentos nem atrasos. |

O cálculo está em [Regras de negócio](07-regras-de-negocio.md#76-perfil-de-pagador).

### Cadastrar ou editar

Clique em **Novo cliente**. Para pessoa jurídica, digite o CNPJ e clique em **"Buscar CNPJ"**: os dados da Receita Federal preenchem o formulário. Os campos são tipo (PJ/PF), nome ou razão social, nome fantasia, pessoa de contato, CPF ou CNPJ, e-mail, WhatsApp, endereço completo com código IBGE do município, etiquetas e observações.

- O **WhatsApp** com DDD é o que permite enviar lembretes com um clique.
- **Endereço e código IBGE** entram no XML da nota fiscal.
- **Etiquetas** (ex.: "Simples Nacional, Comércio") servem para buscar e organizar.

### Ficha do cliente

Clique no nome para abrir a ficha lateral. Ela mostra mensalidade, valor em aberto, total já pago e perfil de pagador, e tem as abas **Cobranças**, **Notas**, **Agenda** e **Histórico**. O histórico registra pagamentos, mensagens, notas e orçamentos aprovados. Na ficha ficam os atalhos **Cobrança**, **Agendar**, **Emitir nota** e **Editar**.

### Excluir

Só é possível excluir um cliente **sem cobranças nem notas** no histórico. Se ele já tem movimento, marque-o como **inativo**: ele sai das gerações de cobrança e o histórico é preservado.

---

## 2.5 Contas a receber

### Visão do mês

Use as setas para trocar de mês. No topo ficam os totais **Recebido**, **Em aberto** e **Em atraso**. Filtre por **Todas**, **Pagas**, **Em aberto** e **Em atraso**, e alterne entre duas visões:

- **Lista:** tabela com cliente, vencimento, valor, forma, situação, NFS-e e ações.
- **Quem pagou:** duas colunas, "Pagaram" e "Ainda não pagaram".

O item "clientes em atraso" do Radar abre esta tela já filtrada só com as atrasadas, de todos os meses.

### Nova cobrança avulsa

Clique em **Nova cobrança** e informe cliente, serviço da tabela (opcional, preenche descrição e valor), descrição, valor, vencimento, forma de pagamento (Pix, boleto, transferência, dinheiro ou cartão) e se deve **emitir NFS-e quando for paga**.

### Gerar as cobranças do mês

Clique em **"Gerar cobranças do mês"**, escolha a competência e confirme. O sistema cria uma cobrança para cada recorrência ativa. Pode repetir sem medo: quem já tem cobrança naquele mês é pulado.

### Registrar um pagamento

Na linha da cobrança, clique em **Receber**. Confira o **valor recebido** (pode ser diferente do valor cobrado, por exemplo com desconto ou juros), a **data** e a **forma**, e escolha se quer:

- **Emitir a NFS-e deste pagamento agora**: já vem ligado quando a cobrança pede nota e a emissão automática está ativa;
- **Gerar recibo**.

Confirme em **"Confirmar recebimento"**. Se você se enganou, use **Desfazer** no aviso ou o botão **Desfazer pagamento** na linha. Uma cobrança com nota fiscal ativa só pode ser reaberta depois de cancelar a nota.

### Cobrar por Pix

O botão de Pix abre o **QR Code** e o código **copia e cola** com o valor preenchido. Copie e envie ao cliente, ou mostre o QR na tela. Sem chave Pix cadastrada, o sistema leva você para **Minha empresa**.

### Enviar lembrete

O botão de mensagem abre o texto pronto com o **modelo sugerido** para a situação: *lembrete* antes do vencimento, *vence hoje*, *atraso* ou *agradecimento* depois de pago. Dá para trocar o modelo e editar o texto. Depois escolha:

- **Abrir no WhatsApp:** abre a conversa com o cliente e o texto preenchido. É preciso ter o celular cadastrado;
- **E-mail:** abre o seu programa de e-mail com assunto e texto;
- **Copiar:** para colar onde quiser.

O envio fica registrado no histórico do cliente.

### Lembretes em lote

**"Lembretes em lote"** lista tudo que está **em atraso ou vence nos próximos 3 dias**, cada item com a mensagem certa pronta para enviar, um atrás do outro.

### Recibo

Para uma cobrança paga, o recibo em PDF abre no navegador. Ele é criado no primeiro pedido e depois é sempre o mesmo.

---

## 2.6 Recorrências

Contratos mensais: honorários, taxa de administração, mensalidade.

- **Indicadores:** receita recorrente mensal, contratos ativos, valor médio e projeção em 12 meses.
- **Nova recorrência:** informe cliente, serviço da tabela, descrição na cobrança, valor mensal, dia do vencimento, forma, início, término (opcional) e se emite NFS-e.
- **Gerar cobranças do mês:** igual ao botão de Contas a receber.
- **Reajustar:** aplica um percentual a **todos os contratos ativos** de uma vez (ex.: reajuste anual por índice). A tela mostra o antes e o depois antes de confirmar. As cobranças já geradas não mudam, só as próximas.

Se o dia do vencimento não existe no mês (ex.: dia 31 em fevereiro), a cobrança vence no último dia do mês.

---

## 2.7 Contas a pagar

- Navegue por mês e acompanhe os totais **Pago**, **A pagar** e **Vencidas**.
- **Nova conta:** descrição, fornecedor, categoria (Aluguel, Pessoal, Impostos, Software, Infraestrutura, Marketing, Serviços de terceiros, Financeiras, Outros), valor, vencimento e observações.
- **Despesa fixa:** marque *"ao pagar, a do mês seguinte já fica lançada"*. Ao clicar em **Pagar**, a conta do próximo mês é criada sozinha.
- **Desfazer pagamento** reabre a conta.

---

## 2.8 Fluxo de caixa

Mostra o dinheiro que **efetivamente entrou e saiu**, pelo regime de caixa (data do pagamento):

- totais do período: entradas, saídas, resultado e margem;
- gráfico de **entradas e saídas por mês**, com os **próximos 3 meses projetados** (cobranças e contas em aberto, recorrências ainda não geradas e despesas fixas ainda não lançadas);
- **resultado acumulado** no período;
- **para onde o dinheiro foi**: despesas pagas por categoria;
- **detalhe mês a mês**, com o que ainda falta receber e pagar.

---

## 2.9 Notas fiscais

> **Atenção:** nesta versão a emissão é uma **simulação**. A nota é numerada, o ISS é calculado e o XML da DPS é gerado no leiaute nacional, mas **nada é assinado nem enviado à prefeitura ou à Sefin Nacional**. A nota não tem valor fiscal.

- **Indicadores:** notas no mês, faturado no mês, ISS estimado e cobranças aguardando emissão.
- **"Pagaram e ainda não têm nota":** cobranças pagas marcadas para emitir NFS-e e sem nota. Use **"Emitir todas"** para gerar em lote.
- **Emitir nota avulsa:** escolha um cliente cadastrado ou informe nome e CPF/CNPJ do tomador, o serviço (opcional), o **código de tributação nacional**, a descrição e o valor.
- **Ver XML da DPS:** mostra e permite baixar o XML de cada nota.
- **Cancelar nota:** marca a nota como cancelada e solta a cobrança vinculada, que volta para "aguardando emissão".

Para emitir, a empresa precisa ter **CNPJ** e **código IBGE do município** em Minha empresa, e cada serviço precisa de um **código de tributação nacional** de 6 dígitos. O código vem do serviço da cobrança ou, se ele não tiver, do serviço da recorrência. Por isso, mantenha o código preenchido na **Tabela de serviços**. Mais detalhes em [Notas fiscais (NFS-e)](08-fiscal-nfse.md).

---

## 2.10 Orçamentos e recibos

### Orçamentos

1. **Novo orçamento:** escolha um cliente cadastrado ou digite o nome de um interessado que ainda não é cliente.
2. Adicione serviços da tabela ou **itens livres**, com quantidade e valor unitário.
3. Informe desconto, validade (padrão: 15 dias) e observações e condições.
4. **Salvar** ou **"Salvar e abrir PDF"**.

O orçamento passa por três situações: **Rascunho** → **"Marcar enviado"** → **"Aprovar"**. Ao aprovar, o sistema **cria uma cobrança** com o total, vencendo em 7 dias, por Pix e com emissão de NFS-e. Para aprovar, o orçamento precisa estar ligado a um cliente cadastrado. Um orçamento enviado e com a validade vencida fica destacado.

### Recibos

- Recibos de cobranças pagas nascem pela tela Contas a receber.
- **Novo recibo** cria um recibo avulso: cliente cadastrado ou nome de quem pagou, CPF/CNPJ, valor, referente a, data e forma.
- O PDF traz o valor **por extenso**, a cidade e a data, e o espaço para assinatura.

---

## 2.11 Tabela de serviços

Lista dos serviços com nome, descrição para orçamentos, preço, unidade (mês, un, hora...) e **código de tributação nacional**. **"Carregar tabela do meu segmento"** adiciona os serviços sugeridos para o segmento escolhido em Minha empresa, sem duplicar os que já existem.

---

## 2.12 Agenda

- Calendário do mês com os compromissos coloridos por tipo: **Reunião**, **Tarefa**, **Prazo**, **Visita** e **Ligação**.
- Clique num dia para ver a lista ao lado e **Adicionar**.
- Um compromisso tem título, tipo, cliente (opcional), data, início e fim, local ou link, pauta e anotações.
- Marque como **concluído** para riscá-lo.
- **Hoje** volta para o dia atual.

---

## 2.13 Mensagens

Modelos de texto usados em Contas a receber. Cada modelo tem nome, **quando usar** (lembrete, vence hoje, atraso, agradecimento ou livre), canal preferido (WhatsApp ou e-mail) e o texto.

Variáveis que o sistema troca pelos dados da cobrança:

| Variável | Vira |
|---|---|
| `{contato}` | Pessoa de contato (ou o nome do cliente) |
| `{cliente}` | Nome do cliente |
| `{valor}` | Valor da cobrança (R$) |
| `{vencimento}` | Data de vencimento |
| `{descricao}` | Descrição da cobrança |
| `{dias_atraso}` | Dias de atraso |
| `{empresa}` | Nome fantasia (ou razão social) da sua empresa |
| `{pix}` | Pix copia e cola da cobrança |

Se a empresa não tem chave Pix, ou se a cobrança já está paga, o **parágrafo inteiro** que contém `{pix}` sai da mensagem. No WhatsApp, texto entre `*asteriscos*` aparece em negrito.

---

## 2.14 Minha empresa

| Seção | Campos |
|---|---|
| **Dados da empresa** | CNPJ (com busca na Receita), razão social, nome fantasia, inscrição municipal, regime tributário (Simples Nacional, MEI, Lucro Presumido, Lucro Real), contatos, endereço e código IBGE. |
| **Segmento de atuação** | Tipo de empresa e o botão para carregar a tabela de serviços sugerida. |
| **Atividades (CNAE) e códigos da nota** | CNAEs da empresa (vindos da Receita ou adicionados à mão) e os **códigos de tributação sugeridos** para cada um. |
| **Certificado digital (A1)** | Importar, substituir ou remover. Mostra titular, CNPJ, emissor, validade e dias restantes. |
| **Recebimento por Pix** | Tipo de chave (CNPJ, CPF, e-mail, celular ou aleatória), a chave e o nome do recebedor. |
| **Notas fiscais (NFS-e)** | Ambiente (só simulação nesta versão), série, próximo número, alíquota de ISS (0 a 5%) e emissão automática quando o cliente pagar. |

O certificado é guardado **cifrado** no computador. Veja [Segurança e privacidade](10-seguranca-e-privacidade.md).

---

## 2.15 Usando no celular

O sistema se adapta a telas pequenas:
- a navegação vai para a **barra inferior**;
- as tabelas viram **cartões**, com o nome de cada campo;
- botões e campos ficam com **44 px** de altura, para tocar com o dedo.

Como o servidor só aceita conexões do próprio computador, para usar no celular é preciso, por enquanto, que o servidor esteja no próprio aparelho ou que se configure o acesso pela rede. Veja [Segurança](10-seguranca-e-privacidade.md#102-acesso-pela-rede).
