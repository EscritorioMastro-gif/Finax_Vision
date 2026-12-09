# 1. Visão geral

## O que é o Finax Vision

O Finax Vision é um sistema de **gestão financeira, fiscal e de clientes** para escritórios de serviços que vivem de receita recorrente:

- **escritórios de contabilidade**: honorários mensais, abertura de empresas, IRPF;
- **imobiliárias**: taxa de administração, intermediação, vistorias;
- **escritórios de advocacia**: partido mensal, consultas, pareceres;
- **outras empresas de serviços**: mensalidades, consultoria, serviços avulsos.

O sistema responde às perguntas do dia a dia do financeiro: *quem já pagou, quem está atrasado, quanto vai entrar, quanto vai sair, quais notas faltam emitir e o que precisa de atenção hoje*.

## Para quem é

O sistema foi pensado para **uma pessoa ou uma pequena equipe usando o mesmo computador**. Pode ser o dono do escritório, o responsável pelo financeiro ou o auxiliar administrativo. Ele roda localmente, não exige servidor na internet e não tem mensalidade de hospedagem.

## Módulos

| Grupo | Tela | Resumo |
|---|---|---|
| — | **Painel** | Recebido no mês, inadimplência, contas a pagar da semana, receita recorrente, resultado do caixa, gráfico de 6 meses, maiores devedores, próximos compromissos e o **Radar** de pendências. |
| — | **Clientes** | Cadastro PJ/PF com busca de CNPJ na Receita, ficha do cliente com histórico, cobranças, notas, contratos e **perfil de pagador** (notas A a D). |
| — | **Agenda** | Calendário mensal de reuniões, tarefas, prazos, visitas e ligações, vinculados ou não a clientes. |
| Financeiro | **Contas a receber** | Cobranças do mês, baixa de pagamento, Pix com QR Code, recibo, lembretes por WhatsApp ou e-mail e visão "quem pagou / quem não pagou". |
| Financeiro | **Recorrências** | Contratos mensais que geram as cobranças do mês em lote, com reajuste anual em lote. |
| Financeiro | **Contas a pagar** | Despesas por categoria, com contas fixas que se repetem sozinhas. |
| Financeiro | **Fluxo de caixa** | Entradas e saídas pelo regime de caixa, resultado acumulado, projeção de 3 meses e destino do dinheiro por categoria. |
| Fiscal | **Notas fiscais** | NFS-e no padrão nacional (DPS), emissão avulsa, em lote ou automática no pagamento. **Nesta versão é só simulação.** |
| Fiscal | **Orçamentos e recibos** | Propostas em PDF que viram cobrança quando aprovadas, e recibos com valor por extenso. |
| Fiscal | **Tabela de serviços** | Serviços com preço, unidade e código de tributação nacional, com tabela pronta por segmento. |
| Ajustes | **Mensagens** | Modelos de mensagem com variáveis (`{cliente}`, `{valor}`, `{pix}` etc.). |
| Ajustes | **Minha empresa** | Dados cadastrais, regime, segmento, CNAEs, chave Pix, certificado A1 e configurações da NFS-e. |

Recursos gerais:
- busca rápida com **Ctrl + K**, que encontra telas, ações e clientes;
- tema **claro e escuro**;
- uso no **celular**, com barra de navegação inferior e tabelas que viram cartões;
- interface acessível: contraste WCAG AA, foco sempre visível, navegação por teclado e leitores de tela;
- **dados de demonstração** na primeira abertura, apagáveis com um clique.

## Como funciona, em uma frase

Um servidor **Node.js** roda no próprio computador e guarda tudo num arquivo **SQLite** (`dados/finaxvision.db`). A interface em **React** é aberta no navegador em `http://localhost:3210`, e as integrações externas (CNPJ, certificado digital, XML da NFS-e) ficam num script **Python**.

Detalhes técnicos em [Arquitetura](04-arquitetura.md).

## O que esta versão (0.1) ainda não faz

| Tema | Situação atual | O que falta |
|---|---|---|
| **NFS-e** | Numera, calcula o ISS e gera o XML da DPS no leiaute nacional, em **simulação**. | Assinar a DPS com o certificado A1 e transmitir à Sefin Nacional. |
| **Pix** | Pix **estático** (copia e cola + QR Code) com o valor preenchido, direto na chave da empresa. | Pix dinâmico com confirmação automática (precisa de banco ou gateway). |
| **Baixa de pagamentos** | **Manual**: alguém clica em "Receber". | Conciliação automática por extrato ou webhook. |
| **Boleto** | Existe só como forma de pagamento. | Emissão de boleto registrado. |
| **Mensagens** | O sistema monta o texto e abre o WhatsApp ou o e-mail. Quem envia é a pessoa. | Disparo automático. |
| **Usuários** | Sem login. Qualquer pessoa no computador acessa. | Login e permissões. |
| **Rede** | Só o próprio computador acessa (`127.0.0.1`). | Uso por vários computadores. |
| **Backup** | Manual (copiar a pasta `dados`). | Backup automático. |

O plano para esses itens está em [Histórico e próximos passos](14-historico-e-proximos-passos.md), e o passo a passo de cada um na pasta [`pendencias`](pendencias/README.md).

## Glossário

| Termo | Significado no sistema |
|---|---|
| **Cobrança** | Um valor a receber de um cliente, com vencimento. Fica *em aberto*, *paga* ou *em atraso* (aberta e vencida). |
| **Recorrência** | Contrato mensal de um cliente (ex.: honorários). Gera uma cobrança por mês. No código, `assinatura`. |
| **Competência** | Mês de referência de uma cobrança, no formato `AAAA-MM`. |
| **Baixa** | Registrar que uma cobrança foi paga. |
| **Conta a pagar** | Despesa do escritório. No código, `despesa`. Pode ser fixa (*recorrente*). |
| **NFS-e** | Nota Fiscal de Serviço eletrônica, no padrão nacional. |
| **DPS** | Declaração de Prestação de Serviço: o XML que dá origem à NFS-e nacional. |
| **cTribNac** | Código de Tributação Nacional do serviço (6 dígitos), exigido na DPS. |
| **CNAE** | Classificação da atividade econômica da empresa. O sistema sugere o cTribNac a partir dele. |
| **Tomador** | Quem contrata o serviço e recebe a nota (o cliente). |
| **Certificado A1** | Certificado digital em arquivo `.pfx`/`.p12`, usado para assinar documentos fiscais. |
| **BR Code** | Padrão do Banco Central para o Pix copia e cola. |
| **Radar** | Lista no Painel com o que precisa de atenção (atrasos, certificado, notas pendentes...). |
| **Perfil de pagador** | Nota de A a D calculada pelo histórico de pontualidade do cliente. |
