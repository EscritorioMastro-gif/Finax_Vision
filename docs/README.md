# Documentação do Finax Vision

Gestão financeira, fiscal e de clientes para escritórios de contabilidade, imobiliárias e escritórios de advocacia. Versão **0.1.0**.

## Por onde começar

| Você quer... | Leia |
|---|---|
| Entender o que o sistema faz | [1. Visão geral](01-visao-geral.md) |
| Usar o sistema no dia a dia | [2. Manual do usuário](02-manual-do-usuario.md) |
| Instalar, abrir, fazer backup ou resolver um problema | [3. Instalação e operação](03-instalacao-e-operacao.md) |
| Mexer no código | [4. Arquitetura](04-arquitetura.md) e [13. Desenvolvimento](13-desenvolvimento.md) |
| Saber o que falta fazer e como | [Pendências](pendencias/README.md) (inclui o plano do Supabase) |

## Índice

### Para quem usa

1. [Visão geral](01-visao-geral.md): o produto, os módulos, os limites da versão e o glossário.
2. [Manual do usuário](02-manual-do-usuario.md): cada tela, passo a passo, do primeiro acesso ao fechamento do mês.
3. [Instalação e operação](03-instalacao-e-operacao.md): requisitos, instalação, executável, desligar, dados, backup, atualização, configurações e problemas comuns.

### Para quem mantém

4. [Arquitetura](04-arquitetura.md): componentes, tecnologias, pastas, fluxo de uma requisição e decisões de projeto.
5. [Referência da API](05-api.md): todas as rotas, com parâmetros, corpos, respostas e erros.
6. [Banco de dados](06-banco-de-dados.md): tabelas, colunas, relações, configurações, migração e dados de demonstração.
7. [Regras de negócio](07-regras-de-negocio.md): situação das cobranças, geração mensal, baixa, perfil de pagador, mensagens, fluxo de caixa, painel e Radar.
8. [Notas fiscais (NFS-e)](08-fiscal-nfse.md): códigos de tributação, emissão, XML da DPS, certificado e o que falta para a emissão real.
9. [Pix, PDFs e mensagens](09-pix-e-documentos.md): BR Code, QR Code, orçamento e recibo em PDF, WhatsApp e e-mail.
10. [Segurança e privacidade](10-seguranca-e-privacidade.md): acesso local, cofre do certificado, LGPD e recomendações.
11. [Interface e design](11-interface-e-design.md): paleta, tipografia, logo, componentes e acessibilidade.
12. [Integrações (Python)](12-integracoes-python.md): protocolo da ponte, CNPJ, certificado e DPS.
13. [Desenvolvimento](13-desenvolvimento.md): ambiente, convenções, receitas, executável e verificação.
14. [Histórico e próximos passos](14-historico-e-proximos-passos.md): de onde o sistema veio e para onde pode ir.

### O que falta fazer

A pasta [`pendencias`](pendencias/README.md) detalha tudo o que ainda não está pronto, com o passo a passo de cada item:
- [NFS-e com emissão real](pendencias/01-nfse-emissao-real.md);
- [boletos registrados](pendencias/02-boletos.md);
- [Pix dinâmico e conciliação](pendencias/03-pix-dinamico-e-conciliacao.md);
- [login e acesso em rede](pendencias/04-login-usuarios-e-rede.md);
- [backup, testes e migrações](pendencias/05-backup-testes-e-migracoes.md);
- [outras melhorias](pendencias/06-outras-melhorias.md);
- o plano para usar o [**Supabase como banco oficial**](pendencias/07-supabase-banco-oficial.md), com o esquema SQL pronto e testado.

## Resumo técnico

| | |
|---|---|
| Servidor | Node.js 24 · Express 5 · SQLite (`node:sqlite`) · pdfkit · qrcode |
| Interface | React 19 · Vite 8 · componentes e gráficos próprios |
| Integrações | Python 3 (`cryptography`), BrasilAPI |
| Endereço | `http://localhost:3210` (só o próprio computador) |
| Dados | `dados/finaxvision.db` + `dados/segredo.key` |
| Abrir com um clique | `Finax Vision.exe` (Windows) |

> **Importante:** nesta versão, as notas fiscais são geradas em **simulação**: sem valor fiscal e sem transmissão. O Pix é estático e a baixa dos pagamentos é manual.
