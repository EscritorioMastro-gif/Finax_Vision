# 4. Login, usuários e acesso em rede

**Prioridade:** média · **Porte:** médio · **Depende de:** decidir entre manter o servidor local ou usar o [Supabase](07-supabase-banco-oficial.md)

## 4.1 Onde estamos

- Sem login: quem usa o computador usa o sistema.
- O servidor escuta só em `127.0.0.1`. Outros computadores e o celular não acessam.
- O histórico do cliente registra o que aconteceu (pagamento, mensagem, nota), mas **não quem fez**.

## 4.2 O que precisa existir

| Recurso | Detalhe |
|---|---|
| **Login** | E-mail e senha, com "esqueci a senha". Opcional: verificação em duas etapas para o dono. |
| **Usuários e papéis** | **Dono** (tudo, inclusive certificado, empresa e usuários), **Financeiro** (cobranças, pagamentos, notas), **Auxiliar** (clientes, agenda, mensagens, sem excluir nem dar baixa), **Leitura** (só consulta, por exemplo o contador externo). |
| **Permissões por ação** | Verificadas **no servidor** em cada rota, e não só escondendo botões. |
| **Auditoria** | Tabela `auditoria`: quem, quando, o quê (tabela, id, antes e depois) em criações, edições, exclusões, baixas, reaberturas e emissões. |
| **Sessão** | Expira após inatividade. Botão "Sair". |
| **Acesso de outros computadores e do celular** | Com HTTPS e login, nunca exposto sem eles. |

## 4.3 Dois caminhos

### Caminho 1: continua local, com login próprio

Para quem quer manter os dados **só no escritório**.

1. Tabela `usuarios` (nome, e-mail, hash da senha com **bcrypt** ou **argon2**, papel, ativo) e `sessoes`.
2. Login com cookie de sessão `HttpOnly`, `Secure` e `SameSite=Strict`, e proteção **CSRF** nas rotas que alteram dados.
3. Middleware no Express: identifica o usuário, confere o papel da rota e grava a auditoria.
4. Para acesso por outros computadores da **mesma rede**:
   - escutar no IP da rede local, e **só** com login ativo;
   - HTTPS com certificado interno (por exemplo, gerado com `mkcert` e instalado nos computadores do escritório);
   - regra de firewall do Windows liberando a porta só para a rede local.
5. Acesso de fora do escritório: **VPN** (por exemplo, Tailscale ou WireGuard), nunca a porta aberta na internet.

**Prós:** dados no escritório, sem custo mensal. **Contras:** o computador servidor precisa ficar ligado. HTTPS interno, VPN e backups ficam por conta do escritório.

### Caminho 2: Supabase Auth (com o banco no Supabase)

Para quem quer acessar **de qualquer lugar** e sem manter servidor.

1. Login e recuperação de senha pelo **Supabase Auth** (e-mail/senha, link mágico, verificação em duas etapas).
2. Tabela `membros (empresa_id, user_id, papel)` liga cada usuário à empresa.
3. **Row Level Security (RLS)** no banco: cada usuário só enxerga as linhas da própria empresa, mesmo que haja erro no código.
4. O servidor Node valida o token do usuário em cada requisição e confere o papel.

O detalhamento completo está em [Supabase como banco oficial](07-supabase-banco-oficial.md#76-login-e-permissões).

## 4.4 Mudanças na interface

- Tela de **login** (com o logo e o tema atual) e "esqueci a senha".
- Menu do usuário na barra do topo: nome, papel, **Sair**.
- Em Ajustes, nova tela **Usuários** (só para o dono): convidar, mudar papel, desativar.
- Botões que o papel não permite ficam ocultos **e** o servidor recusa com `403`.
- Histórico do cliente e auditoria mostram **quem** fez cada ação.

## 4.5 Lista de verificação

- [ ] Caminho escolhido (local com login próprio ou Supabase Auth)
- [ ] Login, logout, expiração de sessão e recuperação de senha
- [ ] Papéis e permissões conferidos no servidor em todas as rotas
- [ ] Auditoria gravando quem fez cada ação
- [ ] HTTPS em qualquer acesso que não seja `127.0.0.1`
- [ ] Proteção CSRF (caminho 1) ou validação do token (caminho 2)
- [ ] Teste: usuário "Leitura" não consegue alterar nada pela API
- [ ] Documentação de segurança atualizada ([10-seguranca-e-privacidade.md](../10-seguranca-e-privacidade.md))
