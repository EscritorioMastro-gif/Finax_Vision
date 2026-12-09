# 7. Supabase como banco de dados oficial

**Tipo:** decisão estratégica · **Porte:** grande · **Antes disso:** [backup e testes automatizados](05-backup-testes-e-migracoes.md)

O **Supabase** é uma plataforma que entrega um **Postgres gerenciado** e, junto com ele:
- **login de usuários** (Auth);
- **armazenamento de arquivos** (Storage);
- **funções na nuvem** (Edge Functions);
- **cofre de segredos** (Vault);
- **atualização em tempo real** (Realtime);
- **backups**.

Este capítulo explica como o Finax Vision trocaria o SQLite local pelo Supabase, o que muda no código e como migrar os dados sem perder nada.

Arquivos de apoio nesta pasta:
- [`supabase/001_esquema_inicial.sql`](supabase/001_esquema_inicial.sql): o **esquema completo** em Postgres, com multiempresa, RLS, visões, numeração, auditoria e Storage;
- [`supabase/testar-esquema.mjs`](supabase/testar-esquema.mjs): o teste que aplica o esquema num Postgres em memória e confere 23 comportamentos (veja a seção 7.4).

---

## 7.1 Vale a pena? Quando usar

| Situação do escritório | Recomendação |
|---|---|
| Uma pessoa, um computador, sem integrações bancárias | **Ficar no SQLite** com [backup automático](05-backup-testes-e-migracoes.md). É mais simples, não tem custo e funciona sem internet. |
| Várias pessoas, acesso de casa ou do celular | **Supabase**: login pronto, dados acessíveis de qualquer lugar com segurança. |
| Boletos e Pix com **baixa automática por webhook** | **Supabase** (Edge Function recebe o aviso do banco) ou servidor publicado. Sem nuvem, só por consulta periódica. |
| Planos de oferecer o sistema a **outros escritórios** | **Supabase**: o esquema já é multiempresa, com isolamento por RLS. |
| Exigência de dados **só no escritório** | Ficar local, com login próprio e VPN ([item 4](04-login-usuarios-e-rede.md)). |

**Ganhos:** backup diário gerenciado (no plano pago), login e recuperação de senha prontos, acesso de vários lugares, webhooks e arquivos na nuvem. Também a base para crescer: multiempresa, portal do cliente, aplicativo.

**Custos e perdas:** depende de **internet** (sem ela, o sistema para), tem mensalidade e exige reescrever a camada de dados, porque o acesso ao banco passa de **síncrono** para **assíncrono**.

---

## 7.2 Arquitetura: três caminhos

### Caminho A — "Só o banco na nuvem" (primeiro passo recomendado)

```
Computador do escritório                          Supabase (região São Paulo)
┌───────────────────────────────┐                 ┌──────────────────────────────┐
│ Navegador ── Node (Express)   │  Postgres/TLS   │ Postgres (dados + RLS)       │
│              ├─ regras.js     │ ───────────────►│ Auth (login)                 │
│              └─ Python (ponte)│                 │ Storage (XML, PDF, anexos)   │
└───────────────────────────────┘                 │ Edge Function (webhooks) ◄── banco/gateway
                                                  └──────────────────────────────┘
```

- O Node continua no computador, com as **mesmas regras e telas**. Só a camada de dados muda.
- Os dados, os backups e os arquivos passam a ficar na nuvem. Login pelo Supabase Auth.
- O segredo de conexão com o banco fica **só nesse computador**, como hoje o banco inteiro fica.
- Ainda não permite acessar de fora (o servidor continua em `127.0.0.1`), mas prepara tudo para o caminho B.

### Caminho B — "Sistema na nuvem" (destino)

- O **Node + Python** vão para um servidor hospedado (VPS ou plataforma de aplicações, de preferência no Brasil), com **HTTPS**.
- Os usuários entram pelo navegador, de qualquer lugar, com login. O `Finax Vision.exe` vira só um atalho para o endereço.
- O segredo do banco e o certificado ficam **só no servidor**, nunca nos computadores dos usuários.

### Caminho C — "Sem servidor próprio" (não recomendado)

A interface falaria direto com o Supabase, e as regras virariam funções SQL e Edge Functions. O problema são as **integrações em Python** (certificado, DPS, boletos): as Edge Functions rodam TypeScript/Deno e não Python. Seria preciso reescrevê-las, o que vai contra o padrão do projeto (Node + React, Python para integrações).

**Decisão sugerida:** fazer o **A** primeiro e evoluir para o **B** quando houver necessidade de acesso externo.

---

## 7.3 O que muda no banco

| Hoje (SQLite) | No Supabase (Postgres) | Por quê |
|---|---|---|
| Uma empresa implícita | Tabela `empresas` e coluna `empresa_id` em todas as tabelas | Vários usuários e, no futuro, várias empresas, com isolamento garantido pelo banco. |
| Tabela `config` (JSON por chave) | Tabelas `empresas`, `numeradores` e `certificados` | Colunas com tipo e validação. A numeração fica segura com acessos simultâneos. |
| `REAL` para dinheiro | `numeric(12,2)` | Sem erro de arredondamento em centavos. |
| Datas em texto | `date` e `timestamptz` | Cálculos de atraso e de mês direto no SQL. |
| Booleanos 0/1 | `boolean` | |
| `itens` em texto JSON | `jsonb` | Consultável e validado. |
| `MAX(numero) + 1` | Função `reservar_numero()` | Dois usuários não pegam o mesmo número de nota. |
| "Uma cobrança por recorrência no mês" só no código | `unique (assinatura_id, competencia)` | O banco recusa duplicidade, mesmo com erro no código. |
| Cobrança paga com data | `check ((status = 'paga') = (pago_em is not null))` | Consistência garantida. |
| Situação e perfil calculados no Node | Visões `v_cobrancas` e `v_clientes` (opcional usar) | Mesma regra, disponível também para relatórios. |
| Sem autor das ações | `auditoria` (gatilho) e `atividades.user_id` | Quem fez o quê. |
| XML da nota no banco | Arquivo no Storage, caminho na nota | Banco leve, arquivos com regras de acesso. |
| `segredo.key` + certificado cifrado no banco | Supabase **Vault** (ids na tabela `certificados`) | Segredo gerenciado e cifrado pela plataforma. |

### Fuso horário

O Postgres do Supabase roda em **UTC**. Usar `current_date` faria o "hoje" virar às **21h** no horário de Brasília. O esquema traz a função `public.hoje()`, que devolve a data em `America/Sao_Paulo`. Ela deve ser usada em **toda** regra de atraso e vencimento.

---

## 7.4 Esquema pronto (rascunho testado)

O arquivo [`supabase/001_esquema_inicial.sql`](supabase/001_esquema_inicial.sql) cria tudo de uma vez:

| Parte | Conteúdo |
|---|---|
| Utilitários | `hoje()` no fuso de São Paulo e gatilho `atualizado_em`. |
| Empresas e usuários | `empresas`, `membros` (papel: dono, financeiro, auxiliar, leitura), `minhas_empresas()` e `tenho_papel()`. |
| Numeração | `numeradores` + `reservar_numero(empresa, tipo, série, quantidade)`. |
| Tabelas | `clientes`, `servicos`, `assinaturas`, `notas`, `cobrancas`, `eventos_pagamento`, `despesas`, `orcamentos`, `recibos`, `eventos`, `modelos`, `atividades`, `certificados`, `auditoria`. |
| Integridade | Chaves estrangeiras **compostas** `(empresa_id, id)`: uma linha nunca aponta para registro de outra empresa. `on delete set null (coluna)` limpa só a ligação. |
| Visões | `v_cobrancas` (situação e dias de atraso) e `v_clientes` (mensalidade, em aberto, perfil A–D), com `security_invoker`, que respeita o RLS. |
| Segurança | RLS em todas as tabelas, `anon` sem acesso, bucket privado `documentos` com regras por pasta da empresa. |

**Teste feito:** o esquema foi aplicado num Postgres 19 em memória (PGlite 0.6), com imitações mínimas dos esquemas `auth` e `storage` do Supabase. O esquema só usa recursos que existem desde o **Postgres 15**, a versão mínima dos projetos Supabase atuais (`on delete set null (coluna)` e visões com `security_invoker`). Os 23 comportamentos conferidos passaram:
- isolamento entre empresas na leitura, na escrita e nos arquivos;
- papel "leitura" sem escrita;
- FKs compostas;
- duplicidade recusada;
- perfil de pagador igual ao do Node;
- numeração sequencial com rollback;
- auditoria com o autor;
- `anon` bloqueado.

Para repetir o teste sem conta no Supabase, numa pasta temporária:

```powershell
npm install @electric-sql/pglite
```

```powershell
node testar-esquema.mjs 001_esquema_inicial.sql
```

(copie os dois arquivos de `docs/pendencias/supabase/` para essa pasta antes.)

> É um **rascunho de referência**: aplique primeiro num projeto de **teste** do Supabase e revise com o código real antes de produção.

---

## 7.5 Segurança por linha (RLS)

O **Row Level Security** faz o próprio Postgres filtrar as linhas de cada consulta pelo usuário logado. Mesmo que o código esqueça um `where empresa_id = ...`, o banco **não devolve** dados de outra empresa.

As regras do esquema:

| Tabela | Ler | Gravar |
|---|---|---|
| Dados do dia a dia (clientes, cobranças, despesas, notas...) | Qualquer membro da empresa | Dono, financeiro e auxiliar (não "leitura") |
| `empresas` | Membros | Só o dono |
| `membros` (equipe) | Membros | Só o dono |
| `certificados` | Membros (só dados públicos) | Só o dono |
| `auditoria` | Só o dono | Ninguém pela API (o gatilho grava) |
| Arquivos (`documentos/<empresa_id>/...`) | Membros | Dono, financeiro e auxiliar |

Regras mais finas, como "auxiliar não exclui nem dá baixa", ficam **no servidor Node**, que confere o papel antes de cada ação. O RLS é a segunda barreira.

**Como o servidor usa o RLS:** em cada requisição, o Node abre uma transação, informa ao Postgres **quem é o usuário** e assume o papel `authenticated`. Assim as políticas valem também para as consultas do servidor (veja 7.7).

---

## 7.6 Login e permissões

1. **Supabase Auth** com e-mail e senha, recuperação de senha por e-mail e, opcionalmente, verificação em duas etapas para o dono.
2. No primeiro acesso, o dono cria a conta, e o sistema cria a `empresa` e o vínculo em `membros` com papel `dono`.
3. O dono **convida** os demais pela tela Usuários (Auth envia o convite) e define o papel.
4. A interface usa o `supabase-js` **só para o login**. Todas as outras chamadas continuam indo para a API do Node, com o token do usuário:

```js
// client/src/supabase.js
import { createClient } from '@supabase/supabase-js';
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

// client/src/api.js (dentro de pedir)
const { data } = await supabase.auth.getSession();
const headers = { Authorization: `Bearer ${data.session?.access_token ?? ''}` };
```

5. A **chave pública** (publishable/anon) pode ficar na interface, porque o RLS protege os dados. A **chave secreta** (secret/service_role) e a **senha do banco** **nunca** vão para a interface nem para o repositório.

---

## 7.7 Mudanças no servidor Node

### Camada de dados

O `node:sqlite` é **síncrono**, e o Postgres é acessado pela rede, de forma **assíncrona**. A biblioteca sugerida é a [`postgres`](https://github.com/porsager/postgres) (Postgres.js), leve e com consultas parametrizadas por template:

```js
// server/db.js (versão Supabase)
import postgres from 'postgres';

// Conexão pelo pooler do Supabase (endereço e porta no painel: Project Settings → Database).
// prepare: false é necessário no modo "transaction" do pooler.
export const sql = postgres(process.env.SUPABASE_DB_URL, { ssl: 'require', prepare: false, max: 5 });

// Executa as consultas de uma requisição como o usuário logado: o RLS passa a valer para o servidor também.
export function comoUsuario(usuario, fn) {
  return sql.begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: usuario.id, role: 'authenticated' })}, true)`;
    await tx`set local role authenticated`;
    return fn(tx);
  });
}
```

### Autenticação nas rotas

```js
// server/index.js
import { createClient } from '@supabase/supabase-js';
const auth = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY);

app.use('/api', async (req, res, next) => {
  const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
  const { data } = token ? await auth.auth.getUser(token) : { data: {} };
  if (!data?.user) return res.status(401).json({ erro: 'Sua sessão expirou. Entre de novo.' });
  req.usuario = data.user;
  next();
});

app.get('/api/clientes', async (req, res) =>
  res.json(await comoUsuario(req.usuario, (tx) => tx`select * from public.v_clientes order by lower(nome)`)));
```

O `getUser` consulta o Auth a cada requisição. Para menos latência, dá para validar o token localmente pelas **chaves públicas (JWKS)** do projeto.

### O que reescrever

| Arquivo | Mudança |
|---|---|
| `server/db.js` | `q`, `q1` e `run` viram funções assíncronas sobre `tx`. `transacao` vira `sql.begin`. `getConfig` e `setConfig` viram leituras e escritas em `empresas`. |
| `server/regras.js` | Todas as funções viram `async` e recebem `tx` e `empresaId`. As consultas trocam a sintaxe (tabela abaixo). `listarCobrancas` e `listarClientes` podem usar as visões. |
| `server/fiscal.js` | Numeração por `reservar_numero(...)` dentro da transação. XML enviado ao Storage. |
| `server/cofre.js` | Certificado lido do **Vault** (ou mantido local no caminho A, veja 7.10). |
| `server/index.js` | Todas as rotas `async`, middleware de login, verificação de papel. |
| `server/seed.js` | A demonstração passa a ser criada numa empresa própria "Demonstração", para não misturar com os dados reais. |

### Tradução das consultas

| SQLite (hoje) | Postgres |
|---|---|
| `?` e `?1` | Parâmetros do template: `${valor}` |
| `substr(vencimento, 1, 7) = ?` | `vencimento >= ${inicio} and vencimento < ${inicio}::date + interval '1 month'` (usa o índice) |
| `julianday(a) - julianday(b)` | `a - b` (diferença de datas já sai em dias) |
| `datetime('now','localtime')` | `now()` (e `public.hoje()` para a data local) |
| `ORDER BY nome COLLATE NOCASE` | `order by lower(nome)` |
| `SELECT descricao, valor, MAX(vencimento) ... GROUP BY descricao` (colunas "soltas") | `select distinct on (descricao) descricao, valor, vencimento ... order by descricao, vencimento desc` |
| `lastInsertRowid` | `insert ... returning id` |
| `JSON.parse(o.itens)` | Não precisa: `jsonb` já volta como objeto |
| `0/1` | `true/false` |

> **Cuidado:** o Postgres.js devolve `numeric` como **texto** (`"890.00"`), para não perder precisão. Converter para número na leitura (opção `types` da biblioteca ou `::float8` nas somas que vão para a tela), senão somas na interface concatenam textos.

---

## 7.8 Arquivos no Storage

Bucket **privado** `documentos`, com uma pasta por empresa:

```
documentos/
└── <empresa_id>/
    ├── notas/<nota_id>/dps.xml
    ├── notas/<nota_id>/nfse.xml
    ├── notas/<nota_id>/danfse.pdf
    ├── recibos/<recibo_id>.pdf          (opcional: hoje o PDF é gerado na hora)
    └── anexos/<tabela>/<id>/<arquivo>
```

- As políticas do esquema só deixam o usuário ler e gravar na pasta da própria empresa.
- Para baixar, o servidor gera um **link assinado** de curta duração (por exemplo, 5 minutos).
- PDFs de orçamento e recibo podem continuar sendo gerados na hora pelo pdfkit. Só se guarda o que é documento oficial (XML e DANFSe) e os anexos.

---

## 7.9 Webhooks de boleto e Pix

Este é um dos maiores ganhos do Supabase: uma **Edge Function** tem endereço público com HTTPS e recebe o aviso do banco ou gateway, mesmo com o Node rodando no computador do escritório (caminho A).

```
Banco/gateway ──POST──► Edge Function "webhook-pagamento" ──insert──► eventos_pagamento
                                                                           │
Node (escritório ou nuvem) ◄── consulta a cada minuto ou Realtime ─────────┘
   └─ processa: dá baixa na cobrança, emite a NFS-e (Python), gera o recibo, marca processado_em
```

Esboço da função, que **só registra** o evento. As regras continuam no Node, num lugar só:

```ts
// supabase/functions/webhook-pagamento/index.ts
import { createClient } from 'npm:@supabase/supabase-js@2';
import { traduzir } from './provedor.ts'; // adaptador: formato do provedor -> formato comum

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

Deno.serve(async (req) => {
  // 1. Autenticidade: token secreto ou assinatura do provedor
  if (req.headers.get('x-webhook-token') !== Deno.env.get('WEBHOOK_TOKEN')) return new Response('nao autorizado', { status: 401 });

  // 2. Traduz e localiza a cobrança pelo id externo
  const ev = traduzir(await req.json()); // { provedor, evento_id, externo_id, tipo, valor, data, bruto }
  const { data: cob } = await supabase.from('cobrancas')
    .select('id, empresa_id').eq('provedor', ev.provedor).eq('externo_id', ev.externo_id).maybeSingle();
  if (!cob) return new Response('cobranca desconhecida', { status: 200 }); // não pedir reenvio infinito; fica no log

  // 3. Registra (idempotente: o mesmo evento duas vezes viola a chave única e é ignorado)
  const { error } = await supabase.from('eventos_pagamento').insert({
    empresa_id: cob.empresa_id, cobranca_id: cob.id, provedor: ev.provedor, evento_id: ev.evento_id,
    tipo: ev.tipo, valor: ev.valor, data: ev.data, bruto: ev.bruto,
  });
  if (error && error.code !== '23505') return new Response('erro', { status: 500 }); // 500 = provedor tenta de novo
  return new Response('ok');
});
```

O Node processa `eventos_pagamento where processado_em is null`, aplicando as regras descritas em [Boletos](02-boletos.md#26-casos-que-precisam-de-regra). A emissão da NFS-e continua usando o mecanismo que já existe: cobranças pagas com "emitir NFS-e" e sem nota.

---

## 7.10 Certificado digital e segredos

| Caminho | Onde fica o certificado A1 |
|---|---|
| **A** (Node no escritório) | Pode continuar **local**, como hoje (`segredo.key` + cifrado). Só o computador que emite notas precisa dele. A tabela `certificados` guarda só os dados públicos (validade, titular), para o Radar de todos os usuários. |
| **B** (Node na nuvem) | No **Supabase Vault**: o `.pfx` (base64) e a senha viram segredos cifrados, e a tabela `certificados` guarda os ids. Só a conexão privilegiada do servidor lê `vault.decrypted_secrets`, e só na hora de assinar. |

Outros segredos (credenciais do banco/gateway, token do webhook, SMTP) seguem a mesma regra:
- **Vault** ou variáveis de ambiente do servidor e da Edge Function;
- **nunca** em tabelas comuns, no código ou na interface.

Proteja também a **conta do Supabase**: verificação em duas etapas, poucos administradores e acesso ao painel só para quem precisa.

---

## 7.11 Backup no Supabase

- **Plano Free:** sem backup automático. Serve só para testes.
- **Plano Pro:** backup **diário** com retenção de **7 dias**. Há recuperação a um ponto no tempo (PITR) como adicional pago.
- **Cópia própria:** mesmo no Pro, rodar semanalmente um `pg_dump` (ou `supabase db dump`) para um disco do escritório. Isso protege contra erro humano descoberto depois de 7 dias e contra problemas na conta.
- **Arquivos do Storage** não entram no backup do banco: sincronizar o bucket periodicamente, por exemplo com um script no Node.
- Testar a **restauração** pelo menos uma vez antes de depender dela.

---

## 7.12 Migração dos dados (SQLite → Supabase)

Um script único, `scripts/migrar-para-supabase.mjs`, roda **com o servidor local desligado**:

1. **Backup** da pasta `dados` (cópia completa).
2. Abre o SQLite **só leitura** e conecta no Supabase com a conexão do dono das tabelas. O dono não é afetado pelo RLS, então a migração enxerga tudo.
3. Numa **transação única**:
   1. cria a `empresa` a partir de `config.empresa` (troca `segmento: ''` por `null`, ajusta os tipos);
   2. cria os `numeradores` a partir de `fiscal.proximo_numero` e dos maiores números de orçamentos e recibos;
   3. copia as tabelas **na ordem das dependências**: `clientes`, `servicos`, `assinaturas`, `notas`, `cobrancas`, `despesas`, `orcamentos`, `recibos`, `eventos`, `modelos` e `atividades`. Em cada linha:
      - **mantém o `id`** (as colunas são `generated by default`, que aceitam o valor);
      - acrescenta o `empresa_id`;
      - converte 0/1 em booleano, texto em data e o JSON dos itens;
      - converte horários locais (`AAAA-MM-DD HH:MM`) para `timestamptz` com `-03:00`;
   4. envia o XML de cada nota ao Storage e grava o caminho;
   5. ajusta as sequências: `select setval(pg_get_serial_sequence('public.<tabela>', 'id'), (select coalesce(max(id), 0) + 1 from public.<tabela>), false)`.
4. **Confere** antes de liberar:
   - a quantidade de linhas de cada tabela é igual nos dois bancos;
   - as somas batem: valor e valor pago das cobranças, valor das despesas, valor das notas;
   - os números do **Painel** e do **Fluxo de caixa** são iguais nas duas versões do sistema, para o mês atual e para os 12 meses.
5. Apaga as linhas de `auditoria` geradas pela própria migração (sem `user_id`).
6. O **certificado** é importado de novo pela tela, depois da migração, em vez de ser copiado.
7. A pasta `dados` antiga fica guardada, só leitura, por pelo menos um ano.

Se qualquer conferência falhar, a transação é desfeita e o sistema local continua valendo.

---

## 7.13 Custos

| Item | Referência (conferir na página de preços) |
|---|---|
| Supabase **Free** | Gratuito: 2 projetos, banco de 500 MB, **pausa após 1 semana sem uso**, sem backup automático. Só para testes. |
| Supabase **Pro** | **A partir de US$ 25/mês** por organização, com créditos de computação para um projeto pequeno, backups diários (7 dias) e sem pausa. |
| Hospedagem do Node (só no caminho B) | Depende do provedor (VPS ou plataforma de aplicações). |
| Gateway ou banco (boleto e Pix) | Tarifa por transação, independente do Supabase. |

**Volume esperado** de um escritório pequeno (50 clientes): cerca de 600 cobranças por ano, poucos megabytes no banco e alguns kB por XML no Storage. Os limites do plano Pro sobram com folga.

---

## 7.14 Riscos e cuidados

| Risco | Como reduzir |
|---|---|
| **Sem internet, sem sistema** | Internet de qualidade (com 4G de reserva). No futuro, um modo de leitura com cache local. |
| **Latência**: cada consulta vai até São Paulo | Criar o projeto na **região São Paulo**. Juntar as consultas do Painel numa função SQL (RPC) em vez de 20 idas e voltas. Usar o pooler. |
| Fuso horário (UTC) | Usar sempre `public.hoje()`. Testar a virada do dia às 21h. |
| `numeric` como texto | Converter na camada de dados (7.7). Os testes devem cobrir. |
| Vazamento de chave secreta ou senha do banco | Só no servidor e na Edge Function. Rotação se houver suspeita. Nunca no repositório. |
| Plano Free pausa o projeto | Produção só no Pro. |
| Dependência do fornecedor | Baixa: é Postgres padrão. `pg_dump` leva os dados para qualquer Postgres. O que é específico (Auth, Storage, Vault) fica isolado em poucos arquivos. |
| LGPD | Região São Paulo, contrato de tratamento de dados (DPA) com o Supabase, acesso ao painel restrito, verificação em duas etapas. O escritório segue como controlador. |
| Erros na migração | Transação única, conferência de totais e banco antigo preservado (7.12). |

---

## 7.15 Plano em fases

| Fase | Entregas | Porte |
|---|---|---|
| **0. Preparação** | [Testes automatizados](05-backup-testes-e-migracoes.md#52-testes-automatizados) das regras (a rede de segurança da reescrita). Conta Supabase com verificação em duas etapas. Projetos **teste** e **produção** na região São Paulo. Supabase CLI no projeto (`supabase init`, `supabase start` para desenvolver localmente com Docker). | Pequeno |
| **1. Esquema** | `001_esquema_inicial.sql` revisado em `supabase/migrations/` e aplicado no projeto de teste (`supabase db push`). Testes de RLS. | Pequeno |
| **2. Camada de dados assíncrona** | `db.js`, `regras.js`, `fiscal.js` e `index.js` reescritos para o Postgres, com os mesmos testes passando. Variável `FINAXVISION_BANCO=sqlite\|supabase` durante a transição. | Grande |
| **3. Login** | Tela de login, middleware, papéis, tela Usuários. | Médio |
| **4. Arquivos** | XML e DANFSe no Storage, links assinados, anexos. | Pequeno |
| **5. Migração de dados** | Script, ensaio com uma cópia do banco real no projeto de teste, conferência. | Médio |
| **6. Virada** | Backup, migração para produção, conferência, uso assistido por uma semana com o SQLite guardado. | Pequeno |
| **7. Webhooks** | Edge Function + processamento no Node, junto com a integração de [boletos](02-boletos.md) e [Pix](03-pix-dinamico-e-conciliacao.md). | Médio |
| **8. Caminho B** (quando necessário) | Node + Python hospedados com HTTPS, certificado no Vault, `.exe` como atalho. | Médio |

---

## 7.16 Lista de verificação

- [ ] Decisão registrada: SQLite local ou Supabase (e caminho A ou B)
- [ ] Testes automatizados das regras passando **antes** da reescrita
- [ ] Projetos de teste e produção na região São Paulo, plano Pro na produção
- [ ] Esquema aplicado por migração versionada, com RLS testado
- [ ] Camada de dados assíncrona, `numeric` convertido, `hoje()` em todas as regras de data
- [ ] Login, papéis e auditoria funcionando
- [ ] Storage com bucket privado e links assinados
- [ ] Script de migração com conferência de quantidades e somas
- [ ] Painel e fluxo iguais antes e depois da migração
- [ ] Backup do Pro ativo + `pg_dump` semanal próprio + restauração testada
- [ ] Chaves secretas só no servidor e nas Edge Functions
- [ ] Documentação principal atualizada (instalação, arquitetura, banco, segurança)

## Referências

- Preços do Supabase: <https://supabase.com/pricing>
- Cobrança e limites: <https://supabase.com/docs/guides/platform/billing-faq>
- Documentação geral (Auth, RLS, Storage, Edge Functions, Vault, CLI): <https://supabase.com/docs>
