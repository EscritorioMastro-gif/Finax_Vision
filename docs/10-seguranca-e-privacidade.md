# 10. Segurança e privacidade

O Finax Vision guarda dados financeiros de clientes, documentos como CPF e CNPJ, e o certificado digital da empresa. Este capítulo explica como esses dados são protegidos, o que fica de fora da proteção nesta versão e o que cabe a quem usa o sistema.

## 10.1 Resumo

| Tema | Como está |
|---|---|
| Onde ficam os dados | Só no computador, na pasta `dados`. Nada vai para nuvem. |
| Quem acessa | Só o próprio computador: o servidor escuta em `127.0.0.1`. |
| Login | **Não há.** Quem usa o computador usa o sistema. |
| Certificado digital | Arquivo e senha **cifrados** com AES-256-GCM. A chave fica separada do banco. |
| Comunicação externa | Só a consulta de CNPJ (BrasilAPI), quando o usuário pede. |
| Telemetria | Nenhuma. Não há rastreamento, análise de uso nem fontes ou scripts de terceiros. |
| Backup | Manual (cópia da pasta `dados`). |

## 10.2 Acesso pela rede

O servidor é iniciado com `app.listen(porta, '127.0.0.1')`. Outros computadores da rede, e a internet, **não conseguem** se conectar, mesmo sabendo o endereço e a porta.

Essa trava é o que compensa a falta de login nesta versão. **Não altere o endereço de escuta** (para `0.0.0.0`, por exemplo) sem antes:

1. implementar **login com senha** e sessões;
2. usar **HTTPS** (direto ou por um proxy reverso);
3. limitar o acesso por firewall ou VPN.

Para usar em vários computadores, o caminho recomendado é a evolução descrita em [Próximos passos](14-historico-e-proximos-passos.md).

## 10.3 Certificado digital

Implementado em `server/cofre.js`:

- **Algoritmo:** AES-256-GCM (cifra autenticada: detecta qualquer alteração no conteúdo cifrado).
- **Chave:** 32 bytes aleatórios (`crypto.randomBytes`), gravados em `dados/segredo.key` na **primeira importação** de certificado.
- **Formato guardado:** `base64( IV de 12 bytes + tag de 16 bytes + conteúdo cifrado )`, com um IV novo a cada cifragem.
- **O que é cifrado:** o arquivo `.pfx` inteiro e a senha, separadamente. Ficam em `config.certificado` como `pfx_cifrado` e `senha_cifrada`.
- **O que fica aberto:** titular, documento, emissor, série e validade, para mostrar a situação e avisar do vencimento.
- **A API nunca devolve** o arquivo nem a senha. `certificadoInfo()` remove esses campos.
- **Uso em claro:** só em memória, pela função `abrirCertificado()`, reservada para a futura transmissão de NFS-e.
- **Senha fora da linha de comando:** a senha vai ao Python pelo **stdin**, em JSON. Ela nunca aparece em argumentos de processo, onde outros programas poderiam vê-la.
- **Remover** o certificado apaga o registro do banco. O `segredo.key` continua e será reutilizado numa próxima importação.

**Consequências práticas:**
- Quem copiar **só o banco** não abre o certificado.
- Quem copiar a **pasta `dados` inteira** (banco + chave) abre. Proteja a pasta como protegeria o próprio arquivo `.pfx`.
- Perder o `segredo.key` só exige **importar o certificado de novo**. Os demais dados não dependem dele.

## 10.4 Dados pessoais (LGPD)

O sistema trata dados pessoais de clientes (nome, CPF, e-mail, telefone, endereço) e dados financeiros. O escritório que usa o Finax Vision é o **controlador** desses dados. Pontos de atenção:

| Direito ou princípio | No sistema |
|---|---|
| **Minimização** | Só os campos necessários para cobrar e emitir nota são pedidos. Quase todos são opcionais. |
| **Acesso e correção** | A ficha do cliente mostra tudo o que há sobre ele. Os dados são editáveis. |
| **Eliminação** | Cliente sem movimento pode ser excluído. Com cobranças ou notas, a exclusão é bloqueada para preservar registros contábeis e fiscais, que têm prazos legais de guarda. Nesse caso, marque como inativo e, se necessário, apague à mão os campos de contato. |
| **Segurança** | Dados no computador do escritório. Veja as recomendações abaixo. |
| **Compartilhamento** | O sistema só envia o **CNPJ consultado** para a BrasilAPI, e só quando o usuário clica em buscar. Mensagens de WhatsApp e e-mail saem pelos aplicativos do próprio usuário. |

## 10.5 Comunicação externa

| Destino | Quando | O que é enviado |
|---|---|---|
| `brasilapi.com.br` (HTTPS) | Botões "Buscar CNPJ" e "Buscar na Receita Federal" | Apenas o número do CNPJ, com o identificador de cliente `finaxvision-gestao/0.1`. |
| WhatsApp e e-mail | O usuário clica em enviar | O texto da mensagem segue no link `wa.me` ou `mailto:`, aberto pelo navegador ou pelo programa de e-mail do usuário. |

Nada mais sai do computador: fontes, ícones e gráficos são locais, e não há serviços de análise.

## 10.6 Robustez da API

- **Lista branca de campos:** o CRUD só grava colunas previstas (`CAMPOS`). Campos extras no corpo são ignorados.
- **SQL parametrizado:** todos os valores vão como parâmetros (`?`). Nomes de tabela só vêm de listas fixas do código.
- **Chaves estrangeiras ligadas:** impedem cobranças de clientes inexistentes e protegem o histórico.
- **Limite de corpo:** 8 MB por requisição.
- **Erros:** a resposta traz só a mensagem do erro, sem a pilha de execução. Erros `5xx` são registrados por completo no console do servidor (ou em `dados\servidor.log`, quando aberto pelo `.exe`). Uma resposta inválida do Python inclui até 300 caracteres da saída de erro dele, para facilitar o diagnóstico.
- **Tempo limite** de 25 s nas integrações Python, que são encerradas se passarem disso.

## 10.7 O que não está coberto nesta versão

- **Sem login e sem perfis de acesso.** Qualquer pessoa com acesso ao usuário do Windows usa o sistema.
- **Sem trilha de auditoria completa.** O histórico do cliente registra pagamentos, mensagens, notas e orçamentos, mas não registra quem fez nem edições de cadastro.
- **Banco não cifrado.** Só o certificado é cifrado. O restante depende da proteção do disco.
- **Sem backup automático.**
- **Sem proteção CSRF.** É desnecessária enquanto o servidor aceita só conexões locais e não há sessão, mas passa a ser obrigatória junto com o login.

## 10.8 Recomendações para o escritório

1. Use uma **conta do Windows com senha** para cada pessoa e bloqueie a tela ao sair (Win + L).
2. Ative a **criptografia do disco** (BitLocker ou Criptografia de dispositivo do Windows).
3. Faça **backup semanal** da pasta `dados` num disco externo ou armazenamento cifrado, e guarde uma cópia fora do escritório.
4. **Não sincronize** a pasta `dados` com Google Drive, OneDrive ou Dropbox enquanto o sistema estiver em uso.
5. Não envie a pasta `dados`, o `.pfx` ou o `segredo.key` por e-mail ou mensageiro.
6. Mantenha Node.js, Python e o Windows **atualizados**.
7. Ao trocar de computador, **apague** a pasta `dados` da máquina antiga depois de confirmar que a nova está funcionando.
