# 4. Arquitetura

## 4.1 Visão de cima

```
┌──────────────────────────── computador do usuário ────────────────────────────┐
│                                                                                │
│  Navegador (Chrome)                                                            │
│  └─ Interface React (client/dist)  ── fetch /api/... (JSON) ──┐                │
│                                                               ▼                │
│  Node.js 24 · Express 5 · 127.0.0.1:3210                                       │
│  ├─ server/index.js     rotas da API + arquivos da interface                   │
│  ├─ server/regras.js    cobranças, clientes, painel, fluxo                     │
│  ├─ server/fiscal.js    NFS-e (simulação)                                      │
│  ├─ server/pix.js       BR Code + QR Code                                      │
│  ├─ server/pdf.js       orçamento e recibo (pdfkit)                            │
│  ├─ server/cofre.js     certificado cifrado (AES-256-GCM)                      │
│  ├─ server/db.js        SQLite (node:sqlite) ──► dados/finaxvision.db          │
│  └─ server/python.js    spawn ──► integracoes/ponte.py (stdin/stdout JSON)     │
│                                     ├─ cnpj.consultar ──► BrasilAPI (internet) │
│                                     ├─ certificado.info  (cryptography)        │
│                                     └─ nfse.dps          (XML da DPS)          │
└────────────────────────────────────────────────────────────────────────────────┘
```

- **Uma aplicação só**: o mesmo processo Node serve a API (`/api/...`) e a interface compilada (`client/dist`).
- **Sem serviços externos obrigatórios**: o banco é um arquivo, as fontes são servidas localmente e a única chamada à internet é a consulta de CNPJ na BrasilAPI.
- **Python só nas integrações**: o Node chama o Python apenas para conversar com o mundo de fora ou lidar com formatos específicos (certificado PKCS#12, XML fiscal).

## 4.2 Tecnologias

| Camada | Tecnologia | Por quê |
|---|---|---|
| Servidor | **Node.js 24** (ESM) | SQLite nativo (`node:sqlite`), sem dependências nativas para compilar. |
| HTTP | **Express 5.3** | Rotas simples. Erros de funções `async` chegam ao tratador de erros sem `try/catch`. |
| Banco | **SQLite** via `node:sqlite` (`DatabaseSync`) | Um arquivo, sem instalação, transações síncronas. |
| PDF | **pdfkit 0.21** | Orçamentos e recibos gerados no servidor e enviados como stream. |
| Pix | **qrcode 1.5** | QR Code em SVG a partir do BR Code. |
| Interface | **React 19** + **Vite 8** | Componentes próprios, sem biblioteca de UI. |
| Fontes | **Inter Variable** e **Plus Jakarta Sans Variable** (`@fontsource-variable`) | Empacotadas no build e servidas pelo próprio sistema, sem internet. |
| Gráficos | SVG feito à mão (`client/src/charts.jsx`) | Sem dependência de biblioteca de gráficos. |
| Integrações | **Python 3** + `cryptography` ≥ 42 | Leitura do certificado A1 e montagem do XML fiscal. |
| Executável | **C# 5** compilado com o `csc.exe` do .NET Framework 4 | Já vem no Windows e gera um `.exe` pequeno, sem instalador. |

## 4.3 Estrutura de pastas

```
Finax_Vision/
├── package.json             scripts e dependências (nome "finax-vision", versão 0.1.0)
├── package-lock.json
├── README.md                o que é e como rodar
├── Finax Vision.exe         abre o sistema com um clique (Windows)
├── docs/                    esta documentação
├── client/                  interface
│   ├── index.html           página única; aplica o tema salvo antes do React carregar
│   ├── vite.config.js       porta 5173 em desenvolvimento e proxy de /api para a 3210
│   ├── src/
│   │   ├── main.jsx         ponto de entrada: fontes, estilos e <App/>
│   │   ├── App.jsx          casca: menu, barra do topo, busca Ctrl+K, tema, rotas
│   │   ├── api.js           cliente HTTP (fetch) com contador de requisições
│   │   ├── contexto.js      contexto React do app (resposta de /api/empresa + recarregarEmpresa)
│   │   ├── ui.jsx           componentes: botões, selos, cartões, modais, formulários, avisos
│   │   ├── charts.jsx       gráficos SVG: fluxo, linha, barras horizontais, medidor
│   │   ├── util.js          formatação (moeda, datas), formas de pagamento, cópia
│   │   ├── styles.css       tokens de design, temas claro e escuro, responsivo
│   │   └── pages/           uma tela (ou grupo de telas) por arquivo
│   │       ├── Painel.jsx
│   │       ├── Clientes.jsx
│   │       ├── Agenda.jsx
│   │       ├── Receber.jsx                       Contas a receber
│   │       ├── Financeiro.jsx                    Recorrências, Contas a pagar, Fluxo de caixa
│   │       ├── Fiscal.jsx                        Notas, Orçamentos e recibos, Tabela de serviços
│   │       └── Ajustes.jsx                       Mensagens, Minha empresa
│   └── dist/                interface compilada (gerada; não editar)
├── server/
│   ├── index.js             app Express: todas as rotas, arquivos estáticos e erros
│   ├── db.js                conexão, esquema, lista branca de campos, utilitários de data
│   ├── regras.js            regras de cobrança, clientes, mensagens, fluxo e painel
│   ├── fiscal.js            configuração fiscal e emissão de NFS-e
│   ├── tabelas-fiscais.js   códigos de tributação nacional e mapa CNAE → código
│   ├── segmentos.js         serviços sugeridos por segmento e modelos de mensagem
│   ├── pix.js               BR Code (EMV), CRC16, QR Code
│   ├── pdf.js               layout dos PDFs
│   ├── cofre.js             cifra do certificado digital
│   ├── python.js            chamada à ponte Python
│   └── seed.js              dados de demonstração e limpeza
├── integracoes/
│   └── ponte.py             CNPJ, certificado e DPS
├── executavel/
│   ├── FinaxVision.cs       código do .exe
│   ├── compilar.cmd         gera o .exe
│   ├── gerar-icone.ps1      gera o icone.ico a partir do desenho do logo
│   └── icone.ico
└── dados/                   criado na primeira execução (fora do controle de versão)
    ├── finaxvision.db
    ├── segredo.key
    └── servidor.log
```

## 4.4 Fluxo de uma requisição

Exemplo: o usuário registra um pagamento.

1. **Interface:** `Receber.jsx` chama `api.post('/cobrancas/12/baixar', { valor_pago, pago_em, forma, emitir_nfse, gerar_recibo })`.
2. **`api.js`:** soma 1 ao contador de requisições, dispara o evento `finaxvision:rede` (que acende a barra de progresso do topo) e faz o `fetch` com JSON.
3. **`index.js`:** a rota `POST /api/cobrancas/:id/baixar` chama `baixarCobranca` (`regras.js`), que marca a cobrança como paga e registra a atividade no histórico do cliente.
4. Se a nota deve sair, chama `emitirNotas` (`fiscal.js`), que valida, numera, calcula o ISS e pede o XML ao Python (`python.js` → `ponte.py nfse.dps`). Uma falha na nota **não desfaz** o pagamento: volta como `aviso`.
5. Se pedido, cria o recibo.
6. Responde `{ cobranca, nota, recibo, aviso }`. A tela mostra um aviso com **Desfazer**, que chama `POST /api/cobrancas/12/reabrir`.

Erros lançados com `erro(status, mensagem)` viram `{ "erro": "mensagem" }` com o status HTTP correspondente. A interface mostra a mensagem como está, por isso todas as mensagens de erro do servidor são escritas para o usuário final.

## 4.5 Decisões de projeto

| Decisão | Motivo |
|---|---|
| **Servidor só em `127.0.0.1`** | Dados financeiros e certificado não ficam expostos na rede local. Também dispensa login nesta versão. |
| **SQLite num arquivo** | Instalação zero, backup por cópia, desempenho de sobra para um escritório. |
| **Configurações como JSON na tabela `config`** | Empresa, fiscal, certificado e demonstração mudam de forma sem exigir migração de colunas. |
| **CRUD genérico com lista branca (`CAMPOS`)** | Menos código repetido. Campos fora da lista são ignorados, o que impede gravar colunas indevidas. |
| **Regras no servidor** | Situação "em atraso", dias de atraso, perfil de pagador e fluxo são calculados no SQL e em `regras.js`. A interface só exibe. |
| **"Atrasada" é calculada, não gravada** | O status gravado é só `aberta`, `paga` ou `cancelada`. Atraso é `aberta` com vencimento antes de hoje, então nunca fica desatualizado. |
| **Python por processo, sob demanda** | Cada chamada abre o `ponte.py`, envia JSON pelo **stdin** (a senha do certificado nunca aparece na linha de comando) e lê o JSON do stdout, com limite de 25 s. |
| **Roteamento por hash** (`#/receber`) | Funciona com qualquer servidor estático e com atualização da página, sem configuração. |
| **Interface sem biblioteca de componentes** | Controle total de acessibilidade, contraste e tamanho do pacote. |
| **Simulação fiscal explícita** | O ambiente é forçado para `simulacao` no servidor. Nenhuma nota sai sem que a transmissão seja implementada de propósito. |

## 4.6 Interface (cliente)

- **Casca (`App.jsx`):** menu lateral agrupado, barra do topo com busca e tema, faixa de demonstração, barra inferior no celular, link "Pular para o conteúdo" e a **paleta Ctrl+K** (telas, ações e clientes).
- **Rotas:** `#/painel`, `#/clientes`, `#/agenda`, `#/receber`, `#/recorrencias`, `#/pagar`, `#/fluxo`, `#/notas`, `#/orcamentos`, `#/servicos`, `#/mensagens`, `#/empresa`. Parâmetros vão depois de `?`: `?novo=1` abre o formulário de criação, `?id=5` abre um cliente e `?f=atrasada` filtra cobranças.
- **Dados:** o hook `useDados(url)` busca e guarda o resultado, com `recarregar()`. O `useAcao` executa uma ação, mostra o aviso de sucesso ou de erro e devolve o resultado. O contexto `useApp()` dá acesso aos dados da empresa, à configuração fiscal e ao certificado em qualquer tela.
- **Título da aba:** `"<Tela> · Finax Vision"`.
- **Tabelas → cartões:** em telas estreitas, `rotularTabelas` copia o nome de cada coluna para `data-rotulo` em cada célula, e o CSS transforma as linhas em cartões.

Detalhes visuais em [Interface e design](11-interface-e-design.md).

## 4.7 Limites conhecidos da arquitetura

- **Um usuário por vez, uma máquina.** Não há controle de concorrência entre computadores. O banco aceita várias abas abertas na mesma máquina.
- **Sem autenticação.** Quem usa o computador usa o sistema.
- **Sem testes automatizados** nesta versão. A verificação foi manual e por scripts de auditoria visual (contraste e alvos de toque).
- **Sem migração versionada.** Mudanças de esquema futuras precisam de passos de `ALTER TABLE` em `db.js` (veja [Banco de dados](06-banco-de-dados.md#65-criação-e-migração)).
