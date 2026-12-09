# 13. Guia de desenvolvimento

Para quem vai manter ou evoluir o código.

## 13.1 Ambiente

- Node.js **24** e Python **3.10+** (com `cryptography` ≥ 42).
- Projeto num **disco local**. Nunca rode `npm` dentro do Google Drive, OneDrive ou Dropbox.
- Editor sugerido: VS Code. Não há linter nem formatador configurado. O código segue o estilo do que já existe: 2 espaços, aspas simples, ponto e vírgula, linhas de até cerca de 160 colunas.

```powershell
npm ci
```

## 13.2 Modo de desenvolvimento

Dois terminais:

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

| Processo | Endereço | Recarga |
|---|---|---|
| API (`node --watch server/index.js`) | `http://127.0.0.1:3210` | Reinicia ao salvar arquivos do servidor. |
| Interface (Vite) | <http://localhost:5173> | Atualiza a tela na hora (HMR). |

O Vite repassa `/api` para a porta 3210 (`client/vite.config.js`).

> Se o servidor já estiver ligado pelo `Finax Vision.exe`, o `dev:api` vai acusar porta em uso. Desligue o servidor antes (veja [Instalação](03-instalacao-e-operacao.md#34-desligar-o-servidor)).

Para não mexer nos dados reais, aponte para uma pasta de dados de teste:

```powershell
$env:FINAXVISION_DADOS = "$env:TEMP\finax-teste"; npm run dev:api
```

Uma pasta vazia recebe um banco novo com os dados de demonstração.

## 13.3 Build e execução

```powershell
npm run build
```

```powershell
npm start
```

O build gera `client/dist`, que o servidor serve como arquivos estáticos. **Não edite `client/dist`**: ele é apagado a cada build.

## 13.4 Convenções do código

- **Idioma:** nomes, comentários e mensagens em **português**. Mensagens de erro são escritas para o usuário final, com o motivo e o que fazer.
- **Módulos ES** (`"type": "module"`), `import`/`export`.
- **Servidor:**
  - `erro(status, mensagem)` (de `regras.js`) para falhas esperadas;
  - rotas `async` podem lançar erros direto, porque o Express 5 os encaminha;
  - SQL sempre parametrizado com `q`, `q1` e `run` (`db.js`), que convertem `undefined` e `''` em `NULL` e booleanos em 0/1;
  - datas com `hoje()`, `maisDias()`, `mesDe()` e `diaDoMes()`, sempre em horário local;
  - histórico do cliente com `registrar(cliente_id, tipo, descricao)`.
- **Interface:**
  - telas em `client/src/pages`, componentes comuns em `ui.jsx`;
  - formatação com `brl`, `dataBR`, `plural` etc. de `util.js`;
  - cores e espaços **só por tokens** (`var(--marca)`, `var(--e4)`...), nunca valores soltos;
  - todo botão só com ícone usa `BotaoIcone` com `titulo`.

## 13.5 Receitas

### Adicionar um campo a uma tabela

1. Em `server/db.js`, inclua a coluna no `CREATE TABLE` (para bancos novos).
2. Para bancos existentes, adicione um passo de migração idempotente logo após o `db.exec` do esquema. Use `db.prepare` direto, porque `q` só é definido mais abaixo no arquivo:

```js
const temColuna = (tabela, coluna) => db.prepare(`PRAGMA table_info(${tabela})`).all().some((c) => c.name === coluna);
if (!temColuna('clientes', 'whatsapp_alternativo')) db.exec('ALTER TABLE clientes ADD COLUMN whatsapp_alternativo TEXT');
```

3. Inclua a coluna em `CAMPOS` para ela poder ser gravada.
4. Na interface, adicione o campo na lista do `Formulario` da tela.
5. Atualize [Banco de dados](06-banco-de-dados.md) e [API](05-api.md).

### Adicionar uma rota

Em `server/index.js`, no bloco do assunto (antes do `app.use('/api', ... 404)`):

```js
app.get('/api/clientes/:id/aniversario', (req, res) => {
  const c = q1('SELECT nome FROM clientes WHERE id = ?', id(req));
  if (!c) throw erro(404, 'Cliente não encontrado.');
  res.json({ nome: c.nome });
});
```

### Adicionar uma tela

1. Crie o componente em `client/src/pages/` (ou exporte de um arquivo existente do mesmo grupo).
2. Em `client/src/App.jsx`:
   - importe o componente;
   - inclua `['/rota', 'Nome', 'icone']` no grupo certo de `NAV`;
   - inclua `'/rota': Componente` em `ROTAS`.
3. Use `Cabecalho` para o título (`h1`), `useDados('/api-sem-prefixo')` para os dados e `Estado` para carregando e erro.
4. Se a tela tiver uma ação de "criar", ela aparece na busca Ctrl+K quando incluída em `ACOES`.

### Adicionar um modelo de mensagem padrão ou um serviço de segmento

Edite `server/segmentos.js` (`MODELOS_PADRAO` ou `SEGMENTOS.<segmento>.servicos`). Modelos padrão só são criados em bancos **sem nenhum modelo**. Bancos existentes não recebem os novos automaticamente.

### Adicionar um código de tributação ou CNAE

Edite `server/tabelas-fiscais.js`: a lista `L` (`['código', 'descrição']`) e o `CNAE_MAPA` (`'CNAE7': { codigos: [...], obs }`).

## 13.6 O executável (Windows)

O `Finax Vision.exe` é um **abridor** pequeno escrito em C# 5 (`executavel/FinaxVision.cs`):

1. Encontra a pasta do projeto: a do próprio `.exe` ou a pasta acima dela, procurando `server\index.js`.
2. Testa `http://127.0.0.1:3210/api/empresa`.
3. Se não responde, roda `cmd /d /c node server\index.js > "dados\servidor.log" 2>&1` **escondido** e espera até 40 s. Se o processo terminar antes, mostra *"não conseguiu iniciar"*. Se o tempo acabar, encerra a árvore de processos e mostra *"demorou demais"*.
4. Abre `http://localhost:3210/` no `chrome.exe` encontrado em Arquivos de Programas (64 e 32 bits) ou no AppData local, numa aba comum. Sem Chrome, usa o navegador padrão.

**Compilar** (usa o compilador C# que vem com o .NET Framework 4 do Windows):

```powershell
executavel\compilar.cmd
```

Ele gera `Finax Vision.exe` na raiz, com o ícone `executavel\icone.ico`.

**Regenerar o ícone** depois de mudar o logo (desenha com System.Drawing nos tamanhos 16 a 256 px, com a versão simplificada em 16 e 24 px):

```powershell
powershell -ExecutionPolicy Bypass -File executavel\gerar-icone.ps1
```

Em seguida, compile o `.exe` de novo. Se mudar o logo, atualize também o SVG em `client/src/App.jsx` e o favicon em `client/index.html`, e mantenha os três iguais.

> **Cuidado ao testar o `.exe`:** ele abre uma aba no Chrome que o usuário já usa. Nunca feche janelas do Chrome pelo título em scripts de teste, porque isso pode fechar janelas do usuário. Para desligar o servidor de teste, encerre só o processo que escuta na porta 3210.

## 13.7 Verificação antes de entregar

Não há testes automatizados nesta versão. Antes de entregar uma mudança:

1. `npm run build` sem erros.
2. Com um banco de teste (`FINAXVISION_DADOS`), percorra as telas afetadas nos temas **claro e escuro**, no computador e com a janela estreita (celular).
3. Teste só com o **teclado**: Tab, Esc, Enter e Ctrl+K.
4. Confira o **contraste** de cores novas (texto ≥ 4,5:1, bordas e ícones ≥ 3:1).
5. Para mudanças no servidor, chame as rotas com `Invoke-RestMethod`:

```powershell
Invoke-RestMethod http://localhost:3210/api/painel | ConvertTo-Json -Depth 5
```

6. Atualize esta documentação.

Sugestão para a próxima fase: testes de regras com `node:test` (gerar cobranças, perfil de pagador, fluxo, BR Code com CRC conhecido) e testes de interface com Playwright.

## 13.8 Dependências

| Pacote | Versão | Uso |
|---|---|---|
| `express` | ^5.3.0 | Servidor HTTP |
| `pdfkit` | ^0.21.0 | PDFs |
| `qrcode` | ^1.5.4 | QR Code do Pix |
| `react`, `react-dom` | ^19.3.1 | Interface |
| `@fontsource-variable/inter` | ^5.3.1 | Fonte de texto |
| `@fontsource-variable/plus-jakarta-sans` | ^5.3.1 | Fonte de títulos |
| `vite` (dev) | ^8.4.1 | Build e servidor de desenvolvimento |
| `@vitejs/plugin-react` (dev) | ^6.3.1 | JSX e recarga rápida |
| Python `cryptography` | ≥ 42 | Certificado A1 |

O banco usa o `node:sqlite`, que já vem no Node 24, sem pacote nativo para compilar.
