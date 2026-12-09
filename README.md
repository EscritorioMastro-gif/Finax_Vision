# Finax Vision

Gestão financeira, fiscal e de clientes para **escritórios de contabilidade, imobiliárias e escritórios de advocacia**.
Num só lugar ficam os clientes, as cobranças recorrentes com Pix, as contas a pagar, o fluxo de caixa, a agenda, os orçamentos e recibos e as notas fiscais de serviço (NFS-e).

O sistema roda **no próprio computador**: o servidor fica na máquina, os dados ficam num arquivo local e o uso é pelo navegador, em `http://localhost:3210`.

A documentação completa (manual do usuário, instalação, arquitetura, API, banco de dados, regras de negócio, fiscal, segurança e design) está na pasta [`docs`](docs/README.md).

O código está no GitHub: <https://github.com/EscritorioMastro-gif/Finax_Vision>.

---

## O que o produto faz

| Tela | Para que serve |
|---|---|
| **Painel** | Resumo do mês: quanto entrou, quanto está em atraso, o que vence nos próximos 7 dias, receita recorrente e resultado do caixa. Tem um gráfico de entradas e saídas dos últimos 6 meses e um **Radar** com o que precisa de atenção (atrasos, contas vencidas, certificado vencendo). |
| **Clientes** | Cadastro de clientes com **preenchimento automático pelo CNPJ** (dados da Receita via BrasilAPI). Cada cliente tem resumo financeiro e histórico. |
| **Contas a receber** | Cobranças do mês com situação (paga, em aberto, em atraso). Para cada uma: **Pix copia e cola e QR Code** com o valor preenchido, **recibo em PDF**, baixa do pagamento e **lembrete por WhatsApp ou e-mail** com a mensagem pronta (também em lote). |
| **Recorrências** | Contratos mensais (honorários, aluguéis, mensalidades). Geram as cobranças do mês com um clique e aceitam **reajuste em lote** por percentual. |
| **Contas a pagar** | Despesas do escritório, com vencimento e marcação de pagamento. |
| **Fluxo de caixa** | Entradas e saídas realizadas e previstas, mês a mês. |
| **Agenda** | Calendário de compromissos: reuniões, tarefas, prazos, visitas e ligações. |
| **Notas fiscais** | NFS-e no **padrão nacional**: sugere o código de tributação a partir do CNAE da empresa, calcula o ISS e gera o XML da DPS. A emissão pode ser avulsa ou em lote a partir das cobranças pagas. |
| **Orçamentos e recibos** | Orçamentos e recibos avulsos em PDF. Um orçamento aprovado vira cobrança automaticamente. |
| **Tabela de serviços** | Serviços com preço, unidade e código fiscal. Vem com uma tabela sugerida para cada segmento (contabilidade, imobiliária, advocacia). |
| **Mensagens** | Modelos de mensagem de cobrança e lembrete usados no WhatsApp e no e-mail. |
| **Minha empresa** | Dados da empresa, chave Pix, segmento e **certificado digital A1**, guardado cifrado e com aviso de vencimento. |

Também tem tema claro e escuro, uso no celular (o menu vira uma barra inferior) e busca rápida com **Ctrl + K** para telas, ações e clientes. A interface segue o contraste mínimo de leitura (WCAG AA).

Na primeira abertura o sistema mostra **dados de demonstração** de um escritório fictício. O botão **"Começar com meus dados"** apaga a demonstração e deixa o sistema em branco.

### Limites desta versão (0.1)

- **NFS-e em simulação:** a nota é numerada, o ISS é calculado e o XML da DPS é gerado, mas **nada é transmitido à Sefin Nacional**. A transmissão real ainda não está ativada.
- **Pix estático:** o pagamento cai direto na chave Pix da empresa e a baixa é **manual**. Baixa automática depende de integração com banco ou gateway.
- **Boleto:** aparece só como forma de pagamento. O sistema ainda não gera boleto registrado.
- **Mensagens:** o sistema monta o texto e abre o WhatsApp ou o e-mail, mas **o envio é feito pela pessoa**. Não há disparo automático.
- **Uso local, sem login:** o servidor só aceita conexões do próprio computador (`127.0.0.1`), e qualquer pessoa com acesso a esse computador abre o sistema.

---

## Como rodar em outra máquina

### 1. O que instalar

| Programa | Versão | Para quê |
|---|---|---|
| **Node.js** | **24 LTS** (testado na 24.19) | Roda o servidor e compila a interface. Baixe em <https://nodejs.org>. |
| **Python 3** | 3.10 ou mais novo | Integrações: consulta de CNPJ, leitura do certificado digital e XML da NFS-e. Baixe em <https://www.python.org> e marque *"Add python.exe to PATH"* na instalação. |
| Pacote Python **cryptography** | 42 ou mais novo | Só para importar o certificado A1. |
| **Google Chrome** ou outro navegador | atual | Para usar o sistema. |
| **Git** | atual | Opcional: baixar e atualizar o sistema pelo GitHub. Baixe em <https://git-scm.com>. |

Depois de instalar o Python, instale o pacote do certificado:

```powershell
python -m pip install "cryptography>=42"
```

Para conferir as versões instaladas:

```powershell
node --version
python --version
```

> Sem Python o sistema abre e funciona. Só a consulta de CNPJ, a importação do certificado e a geração de notas mostram erro.

### 2. Baixar o projeto

Use **uma** das três formas abaixo e deixe o projeto num **disco local**, por exemplo `C:\Projetos\Finax_Vision`.

**a) Pelo GitHub, com o Git (recomendado).** É a forma mais fácil de atualizar depois (passo 6). No PowerShell:

```powershell
git clone https://github.com/EscritorioMastro-gif/Finax_Vision.git C:\Projetos\Finax_Vision
```

```powershell
cd C:\Projetos\Finax_Vision
```

**b) Pelo GitHub, sem o Git.** Na [página do repositório](https://github.com/EscritorioMastro-gif/Finax_Vision), clique em **Code → Download ZIP** e extraia o arquivo. A pasta extraída se chama `Finax_Vision-main`: renomeie para `Finax_Vision` e coloque em `C:\Projetos`.

**c) Copiando de outro computador.** Copie a pasta do projeto **sem a pasta `node_modules`**. Ela é instalada de novo no passo 3 e tem partes específicas de cada computador.

> **Não rode o sistema de dentro de uma pasta sincronizada** (Google Drive, OneDrive, Dropbox). A instalação de dependências falha nesse tipo de pasta e o banco de dados pode corromper com a sincronização.

O GitHub **não tem os dados do escritório**: a pasta `dados` fica fora do repositório de propósito. Para **levar os dados** (clientes, cobranças, notas etc.), copie a pasta `dados` do computador antigo para dentro da pasta do projeto, com o sistema desligado. Ela contém:

- `finaxvision.db`: o banco de dados com todo o conteúdo;
- `segredo.key`: a chave que abre o certificado digital guardado. Ela só existe depois que um certificado é importado. **Copie os dois juntos**, porque sem a chave o certificado precisa ser importado de novo.

> A pasta `dados` tem informações dos clientes e o certificado da empresa. Trate como confidencial e não envie por e-mail nem para repositórios.

Para começar do zero na outra máquina, não copie a pasta `dados`: o sistema cria um banco novo com os dados de demonstração.

### 3. Instalar as dependências e compilar

Abra o PowerShell (ou o Terminal no macOS/Linux) **dentro da pasta do projeto** e rode:

```powershell
npm ci
```

```powershell
npm run build
```

O `npm ci` instala exatamente as versões do `package-lock.json`. O `npm run build` gera a interface pronta em `client/dist`.

### 4. Abrir o sistema

```powershell
npm start
```

Quando aparecer `Finax Vision no ar: http://localhost:3210`, abra **<http://localhost:3210>** no navegador.
Para desligar, aperte **Ctrl + C** na janela do terminal.

O atalho `npm run app` faz o passo 3 (compilar) e o passo 4 (abrir) de uma vez.

### 5. (Windows, opcional) Abrir com um clique

A raiz do projeto tem o **`Finax Vision.exe`**. Com dois cliques, ele liga o servidor escondido, sem janela de terminal, e abre o sistema numa aba do Chrome (ou do navegador padrão, se não houver Chrome). Se o sistema já estiver ligado, ele só abre outra aba.

- O `.exe` precisa ficar **na pasta do projeto**, porque procura os arquivos do sistema ao lado dele.
- Para ter o ícone na Área de Trabalho: clique com o botão direito no `Finax Vision.exe` → **Mostrar mais opções** → **Enviar para** → **Área de trabalho (criar atalho)**.
- Os passos 1 a 3 continuam necessários (Node instalado, `npm ci` e `npm run build`).
- O servidor ligado pelo `.exe` fica em segundo plano até o computador ser desligado. As mensagens dele ficam em `dados\servidor.log`.
- Se o Windows avisar que o programa é desconhecido, é porque ele não tem assinatura digital. O código-fonte está em `executavel\FinaxVision.cs`, e o `.exe` pode ser gerado de novo na própria máquina com `executavel\compilar.cmd`, que usa o compilador C# que já vem no Windows.

### 6. Atualizar para uma versão nova

1. [Desligue o sistema](docs/03-instalacao-e-operacao.md#34-desligar-o-servidor) e faça um [backup da pasta `dados`](docs/03-instalacao-e-operacao.md#36-backup-e-restauração).
2. Dentro da pasta do projeto, baixe a versão nova:

```powershell
git pull
```

3. Instale as dependências e compile a interface de novo:

```powershell
npm ci
```

```powershell
npm run build
```

4. Ligue o sistema e recarregue a página com **Ctrl + F5**.

O `git pull` não mexe na pasta `dados`. Quem baixou pelo ZIP baixa o ZIP novo e substitui os arquivos do projeto, **mantendo a pasta `dados`**.

---

## Configurações opcionais

Variáveis de ambiente lidas na inicialização:

| Variável | Padrão | Uso |
|---|---|---|
| `PORT` | `3210` | Porta do servidor. |
| `FINAXVISION_DADOS` | `./dados` | Pasta do banco de dados e da chave do certificado. |
| `PYTHON_BIN` | `python` | Comando do Python. No macOS e no Linux normalmente é `python3`. |

Exemplo no PowerShell, para rodar na porta 4000:

```powershell
$env:PORT = '4000'; npm start
```

Exemplo no macOS/Linux:

```bash
PYTHON_BIN=python3 PORT=4000 npm start
```

> O `Finax Vision.exe` sempre usa a porta 3210.

---

## Para quem vai mexer no código

Modo de desenvolvimento, com recarga automática, em **dois terminais**:

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

Depois abra <http://localhost:5173>. O Vite repassa as chamadas `/api` para o servidor na porta 3210.

**Tecnologias:** Node.js com Express 5 e SQLite nativo do Node (`node:sqlite`), PDFs com pdfkit, QR Code do Pix com qrcode. Interface em React 19 com Vite. As integrações externas ficam em Python.

```
Finax_Vision/
├── client/                 interface (React)
│   ├── index.html
│   ├── src/                telas (pages/), componentes (ui.jsx), gráficos, estilos
│   └── dist/               interface compilada (gerada pelo npm run build)
├── server/                 API e regras de negócio (Node.js)
│   ├── index.js            rotas da API e servidor web
│   ├── db.js               banco SQLite e migração de nomes antigos
│   ├── regras.js           cobranças recorrentes, painel e fluxo de caixa
│   ├── fiscal.js           emissão de NFS-e (simulação)
│   ├── pix.js              Pix copia e cola e QR Code
│   ├── pdf.js              orçamentos e recibos em PDF
│   ├── cofre.js            certificado digital cifrado (AES-256-GCM)
│   └── seed.js             dados de demonstração
├── integracoes/ponte.py    CNPJ, certificado A1 e XML da DPS (Python)
├── docs/                   documentação completa
├── executavel/             código e ícone do Finax Vision.exe
├── dados/                  banco e chave do certificado (criada ao rodar; não versionar)
└── Finax Vision.exe        abre o sistema com um clique (Windows)
```

---

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| `O Finax Vision já está aberto: http://localhost:3210` | O sistema já está rodando. Abra o endereço no navegador ou feche o outro terminal antes. |
| A página mostra "Sem conexão com o servidor do Finax Vision" | O servidor foi desligado. Rode `npm start` de novo ou clique no `Finax Vision.exe`. |
| `npm ci` falha ou deixa arquivos vazios | Confirme que a pasta **não** está no Google Drive, OneDrive ou Dropbox e rode de novo num disco local. |
| Erro ao consultar CNPJ ou importar o certificado: "Python não encontrado" | Instale o Python 3 marcando *Add to PATH* ou defina `PYTHON_BIN` com o caminho do Python. |
| Erro ao importar o certificado mencionando `cryptography` | Rode `python -m pip install "cryptography>=42"`. |
| A tela aparece em branco depois de atualizar o código | Rode `npm run build` de novo e recarregue a página com Ctrl + F5. |
