# 14. Histórico e próximos passos

## 14.1 Histórico

| Etapa | O que mudou |
|---|---|
| **Prumo** | Primeira versão: um sistema financeiro, fiscal e de clientes para escritórios de contabilidade, imobiliárias e escritórios de advocacia, em Node.js e React, com integrações em Python. Painel com Radar, clientes com busca de CNPJ, cobranças recorrentes com Pix, contas a pagar, fluxo de caixa, agenda, orçamentos e recibos em PDF, NFS-e em simulação e certificado A1 cifrado. Revisão de UI/UX com foco em acessibilidade (WCAG AA), celular e teclado. |
| **VisioFin** | Novo nome. O banco `prumo.db` passou a ser renomeado sozinho. |
| **Finax Vision** | Nome atual. Paleta **"Clareza & Foco"**: grafite `#18181B`, azul royal `#2563EB` só para ações, cinza `#64748B`, fundo `#FAFAFA` e bordas `#E2E8F0`. Auditoria de contraste nas 12 telas, nos dois temas. O banco `visiofin.db` também é renomeado sozinho. |
| **Pasta local** | O projeto passou a ficar em `C:\Projetos\Finax_Vision`, fora de pastas sincronizadas: o `npm` corrompia a instalação dentro do Google Drive. |
| **Executável** | `Finax Vision.exe`: liga o servidor escondido e abre o sistema. Primeiro abria em "modo aplicativo" do Chrome. Por preferência do usuário, passou a abrir numa **aba normal do Chrome**. |
| **README** | Guia de instalação em outra máquina e resumo do produto. |
| **Novo logo** | Olho geométrico com gráfico na íris, degradê ciano → azul → índigo e cantos de foco. Aplicado no menu, no ícone da aba e no ícone do `.exe`. |
| **Documentação** | Esta pasta `docs`. |

Versão atual: **0.1.0**.

## 14.2 Limitações atuais

| Tema | Situação |
|---|---|
| NFS-e | Só simulação: nada é assinado nem transmitido. |
| Pagamentos | Pix estático com baixa manual. Sem conciliação bancária. |
| Boleto | Só como forma de pagamento: não é gerado. |
| Mensagens | Abertas no WhatsApp ou no e-mail do usuário: sem disparo automático. |
| Acesso | Um computador, sem login. |
| Backup | Manual. |
| Juros e multa | Não calculados nas cobranças em atraso. |
| Testes | Sem testes automatizados. |
| Migrações | Sem controle de versão do esquema. |

## 14.3 Próximos passos sugeridos

Em ordem de valor para o escritório e de risco. O passo a passo de cada item, e o plano para usar o Supabase como banco de dados oficial, está na pasta [`pendencias`](pendencias/README.md).

### Curto prazo

1. **Backup automático.** Cópia diária da pasta `dados` (com o servidor usando a API de backup do SQLite), mantendo as últimas N cópias numa pasta escolhida, e aviso no Radar se o último backup tiver mais de 7 dias.
2. **Testes automatizados** das regras críticas com `node:test`: geração de cobranças, perfil de pagador, fluxo de caixa, BR Code (CRC) e valor por extenso.
3. **Migrações versionadas**: tabela `versao_esquema` e passos numerados em `db.js`.
4. **Juros e multa** configuráveis, calculados na mensagem de atraso e na baixa.
5. **Exportação** de cobranças, despesas e fluxo para CSV/Excel, para o contador.

### Médio prazo

6. **NFS-e real** (veja [Notas fiscais](08-fiscal-nfse.md#89-o-que-falta-para-emitir-de-verdade)): assinatura da DPS, transmissão à Sefin Nacional em produção restrita, retorno com a chave de acesso, cancelamento por evento e DANFSe.
7. **Conciliação bancária**: importar o extrato (OFX) e sugerir a baixa das cobranças pelo valor e pelo identificador `COB...`.
8. **Pix dinâmico** por API de banco ou gateway, com webhook para a **baixa automática**.
9. **Boleto registrado** pelo mesmo banco ou gateway.
10. **Repasse ao proprietário** (imobiliárias): aluguel recebido menos a taxa de administração, com demonstrativo em PDF.

### Longo prazo

11. **Login e perfis** (sócio, financeiro, auxiliar), com registro de quem fez cada ação.
12. **Uso em rede** por vários computadores, com HTTPS e login (veja [Segurança](10-seguranca-e-privacidade.md#102-acesso-pela-rede)).
13. **Disparo automático de lembretes**, por API oficial do WhatsApp Business ou por e-mail SMTP, com agendamento.
14. **Anexos**: contratos, comprovantes e documentos na ficha do cliente.
15. **DRE simplificada** e indicadores por cliente (rentabilidade, horas).

Cada item deve vir com testes, atualização desta documentação e, no caso fiscal, validação com o contador responsável.
