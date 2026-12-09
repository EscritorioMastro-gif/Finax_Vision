# 3. Instalação e operação

Como instalar, abrir, desligar, fazer backup, atualizar e resolver problemas.

---

## 3.1 Requisitos

| Programa | Versão | Obrigatório? | Para quê |
|---|---|---|---|
| **Node.js** | 24 LTS (testado na 24.19) | Sim | Roda o servidor (usa o SQLite embutido `node:sqlite`) e compila a interface. |
| **Python 3** | 3.10 ou mais novo | Recomendado | Consulta de CNPJ, leitura do certificado digital e XML da NFS-e. |
| Pacote Python **cryptography** | 42 ou mais novo | Só para o certificado | Abrir o arquivo `.pfx`/`.p12`. |
| Navegador | Chrome, Edge ou Firefox atual | Sim | Usar o sistema. |
| **Git** | atual | Não | Baixar e atualizar o sistema pelo GitHub (seções 3.2 e 3.7). |
| Internet | — | Só para a consulta de CNPJ | O resto funciona sem internet, inclusive as fontes da interface. |

Sem Python o sistema abre e funciona. Só a **consulta de CNPJ**, a **importação do certificado** e a **geração de notas** mostram a mensagem *"Python não encontrado"*.

```powershell
python -m pip install "cryptography>=42"
```

---

## 3.2 Instalar numa máquina nova

1. Instale o Node.js 24 e o Python 3 (no instalador do Python, marque **"Add python.exe to PATH"**).
2. Baixe o projeto para um **disco local**, por exemplo `C:\Projetos\Finax_Vision`, de uma destas formas:
   - **Com o Git (recomendado):** `git clone https://github.com/EscritorioMastro-gif/Finax_Vision.git C:\Projetos\Finax_Vision`.
   - **Sem o Git:** na [página do repositório](https://github.com/EscritorioMastro-gif/Finax_Vision), **Code → Download ZIP**. Extraia e renomeie a pasta `Finax_Vision-main` para `Finax_Vision`.
   - **De outro computador:** copie a pasta do projeto, **sem `node_modules`**, que é recriada no passo 3.
   - **Não use pasta sincronizada** (Google Drive, OneDrive, Dropbox). O `npm` corrompe a instalação nesse tipo de pasta (arquivos com 0 bytes) e a sincronização pode estragar o banco.
3. No PowerShell, **dentro da pasta do projeto**:

```powershell
npm ci
```

```powershell
npm run build
```

4. Abra o sistema:

```powershell
npm start
```

5. Quando aparecer `Finax Vision no ar: http://localhost:3210`, abra <http://localhost:3210>.

Na primeira vez, a pasta `dados` é criada com um banco novo cheio de **dados de demonstração**.

---

## 3.3 Abrir com um clique (Windows)

O arquivo **`Finax Vision.exe`**, na raiz do projeto, faz o seguinte:

1. Verifica se o servidor já responde em `http://127.0.0.1:3210/api/empresa`.
2. Se não responder, liga o servidor **escondido**, sem janela de terminal, gravando as mensagens em `dados\servidor.log`, e espera até 40 segundos ele ficar pronto.
3. Abre `http://localhost:3210/` numa **aba normal do Google Chrome**. Se não houver Chrome, usa o navegador padrão.

Se o sistema já estiver ligado, um novo clique só abre outra aba.

Observações:
- O `.exe` precisa ficar **na pasta do projeto** (ou numa subpasta direta dela), porque procura `server\index.js` ao lado dele ou uma pasta acima.
- Para criar o atalho na Área de Trabalho: botão direito no `.exe` → **Mostrar mais opções** → **Enviar para** → **Área de trabalho (criar atalho)**.
- O Node precisa estar instalado e o `npm run build` precisa ter sido feito.
- O `.exe` sempre usa a porta **3210**.
- Se o servidor não ficar pronto em 40 segundos, o `.exe` desliga o que tentou ligar e avisa que os detalhes estão em `dados\servidor.log`.
- O Windows pode avisar que o programa é desconhecido, porque ele não tem assinatura digital. O código está em `executavel\FinaxVision.cs` e pode ser recompilado com `executavel\compilar.cmd` (veja [Desenvolvimento](13-desenvolvimento.md#136-o-executável-windows)).

---

## 3.4 Desligar o servidor

- **Aberto com `npm start`:** aperte **Ctrl + C** no terminal.
- **Aberto pelo `.exe`:** o servidor fica em segundo plano até o computador ser desligado. Fechar o navegador não desliga o servidor. Para desligar sem reiniciar o computador, rode no PowerShell:

```powershell
Get-NetTCPConnection -LocalPort 3210 -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess }
```

Outra forma é encerrar o processo **Node.js JavaScript Runtime** no Gerenciador de Tarefas.

Desligue o servidor antes de copiar a pasta `dados` ou de atualizar o sistema.

---

## 3.5 Onde ficam os dados

Tudo fica na pasta **`dados`**, na raiz do projeto, ou na pasta indicada pela variável `FINAXVISION_DADOS`:

| Arquivo | Conteúdo |
|---|---|
| `finaxvision.db` | Banco SQLite com **todo** o conteúdo: empresa, clientes, cobranças, notas, despesas, agenda, modelos e certificado (cifrado). |
| `segredo.key` | Chave AES-256 que abre o certificado digital guardado no banco. Só é criada quando um certificado é importado. |
| `servidor.log` | Mensagens do servidor quando ele é ligado pelo `.exe`. Recriado a cada vez que o `.exe` liga o servidor. |

Bancos de versões antigas (`visiofin.db` ou `prumo.db`) são **renomeados sozinhos** para `finaxvision.db` na primeira abertura.

> A pasta `dados` contém informações de clientes e o certificado da empresa. É **confidencial**: não envie por e-mail, não suba em repositórios e não deixe em pastas compartilhadas. Ela já está no `.gitignore`.

---

## 3.6 Backup e restauração

### Fazer backup

1. Desligue o servidor (seção 3.4).
2. Copie a pasta `dados` **inteira** para um lugar seguro, como um disco externo ou um armazenamento cifrado.
3. Ligue o sistema de novo.

Copie sempre **`finaxvision.db` e `segredo.key` juntos**. Sem a chave, o certificado guardado não abre e precisa ser importado de novo. O resto dos dados continua legível.

> Não há backup automático nesta versão. Faça a cópia com frequência, por exemplo toda sexta-feira ou antes de qualquer atualização.

### Restaurar

1. Desligue o servidor.
2. Substitua a pasta `dados` pela cópia do backup.
3. Ligue o sistema.

### Levar para outra máquina

Instale o sistema na máquina nova (seção 3.2) e, **antes de abrir pela primeira vez**, copie a pasta `dados` da máquina antiga para a raiz do projeto.

---

## 3.7 Atualizar o sistema

1. Desligue o servidor e faça um backup da pasta `dados`.
2. Baixe a versão nova:
   - **Instalado com o Git:** rode `git pull` dentro da pasta do projeto. A pasta `dados` não é tocada, porque fica fora do repositório.
   - **Instalado pelo ZIP ou por cópia:** substitua os arquivos do projeto pelos da versão nova, **mantendo a pasta `dados`**.
3. Rode:

```powershell
npm ci
```

```powershell
npm run build
```

4. Ligue o sistema de novo e recarregue a página com **Ctrl + F5**.

As tabelas do banco são criadas com `CREATE TABLE IF NOT EXISTS` na inicialização (veja [Banco de dados](06-banco-de-dados.md#65-criação-e-migração)).

---

## 3.8 Configurações (variáveis de ambiente)

| Variável | Padrão | Uso |
|---|---|---|
| `PORT` | `3210` | Porta HTTP do servidor. |
| `FINAXVISION_DADOS` | `<projeto>/dados` | Pasta do banco e da chave do certificado. |
| `PYTHON_BIN` | `python` | Comando ou caminho do Python. No macOS/Linux normalmente é `python3`. |

PowerShell:

```powershell
$env:PORT = '4000'; $env:FINAXVISION_DADOS = 'D:\FinaxDados'; npm start
```

macOS/Linux:

```bash
PYTHON_BIN=python3 PORT=4000 npm start
```

O servidor escuta **apenas em `127.0.0.1`**, ou seja, só o próprio computador acessa. Veja [Segurança](10-seguranca-e-privacidade.md#102-acesso-pela-rede).

---

## 3.9 Scripts do npm

| Comando | O que faz |
|---|---|
| `npm start` | Liga o servidor (`node server/index.js`). Serve a API e a interface compilada. |
| `npm run build` | Compila a interface React para `client/dist` (Vite). |
| `npm run app` | `build` e `start` em sequência. |
| `npm run dev:api` | Servidor com recarga automática (`node --watch`). |
| `npm run dev:web` | Interface em modo de desenvolvimento em <http://localhost:5173>, repassando `/api` para a porta 3210. |

---

## 3.10 Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| `O Finax Vision já está aberto: http://localhost:3210` | Já existe um servidor ligado (talvez pelo `.exe`). | Abra o endereço no navegador ou desligue o outro servidor (seção 3.4). |
| "Sem conexão com o servidor do Finax Vision" | O servidor foi desligado. | Rode `npm start` ou clique no `Finax Vision.exe`. |
| "Interface ainda não compilada. Rode: npm run build" | Falta a pasta `client/dist`. | Rode `npm run build`. |
| Tela em branco depois de atualizar | Interface antiga em cache. | `npm run build` e **Ctrl + F5**. |
| `npm ci` falha ou deixa arquivos vazios | Pasta sincronizada (Google Drive, OneDrive). | Mova o projeto para um disco local e rode de novo. |
| "Python não encontrado" | Python ausente ou fora do PATH. | Instale o Python marcando *Add to PATH*, ou defina `PYTHON_BIN`. |
| Erro mencionando `cryptography` | Pacote não instalado. | `python -m pip install "cryptography>=42"`. |
| "Não foi possível abrir o certificado" | Senha errada ou arquivo que não é A1. | Confira a senha e use o `.pfx`/`.p12` do certificado A1. |
| "CNPJ não encontrado" ou "Consulta de CNPJ indisponível" | CNPJ inexistente, BrasilAPI fora do ar ou sem internet. | Preencha os dados manualmente. |
| "Muitas consultas seguidas" | Limite da BrasilAPI. | Aguarde um minuto. |
| "Código IBGE do município da empresa não informado" ao emitir nota | Cadastro da empresa incompleto. | Preencha o código IBGE em **Minha empresa** (a busca por CNPJ preenche). |
| `.exe`: "O servidor do Finax Vision não conseguiu iniciar" ou "demorou demais para responder" | Node ausente, dependências não instaladas ou erro no servidor. | Leia `dados\servidor.log`. Rode `npm start` num terminal para ver o erro na hora. |
| `.exe`: "Não encontrei os arquivos do sistema" | O `.exe` foi copiado para fora da pasta do projeto. | Use um **atalho** para o `.exe`, sem mover o arquivo. |
| Porta 3210 ocupada por outro programa | Outro sistema usa a porta. | Use `PORT` com outra porta e `npm start`. O `.exe` só funciona na 3210. |
