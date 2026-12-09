-- =====================================================================================
-- Finax Vision · esquema inicial para o Supabase (Postgres 15 ou mais novo)
--
-- Rascunho de referência do plano em docs/pendencias/07-supabase-banco-oficial.md.
-- Para usar: copiar para supabase/migrations/<data>_esquema_inicial.sql e aplicar com
-- "supabase db push" (ou colar no SQL Editor de um projeto de TESTE). Revisar antes de produção.
--
-- Diferenças principais em relação ao SQLite atual:
--   * multiempresa: toda tabela tem empresa_id, e o RLS só mostra as linhas das empresas do usuário;
--   * dinheiro em numeric(12,2), datas em date/timestamptz, booleanos de verdade, itens em jsonb;
--   * a tabela "config" vira as tabelas "empresas", "numeradores" e "certificados";
--   * regras que o código fazia sozinho viram restrições (uma cobrança por recorrência e mês, etc.).
-- =====================================================================================

-- ------------------------------------------------------------------ utilitários

-- "Hoje" no fuso do escritório. O servidor do Supabase roda em UTC: current_date viraria o dia às 21h.
create or replace function public.hoje()
returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end
$$;

-- ------------------------------------------------------------------ empresas e usuários

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  razao_social text not null default '',
  fantasia text,
  cnpj text,
  inscricao_municipal text,
  regime text not null default 'simples' check (regime in ('simples', 'mei', 'presumido', 'real')),
  segmento text check (segmento in ('contabilidade', 'imobiliaria', 'advocacia', 'outros')),
  email text,
  telefone text,
  cep text,
  endereco text,
  numero text,
  bairro text,
  cidade text,
  uf char(2),
  cod_municipio char(7),
  cnaes jsonb not null default '[]'::jsonb,
  pix_tipo text not null default 'cnpj' check (pix_tipo in ('cnpj', 'cpf', 'email', 'telefone', 'aleatoria')),
  pix_chave text,
  pix_nome text,
  -- ambiente, serie, aliquota_iss, emissao_automatica, ctribnac_padrao (o próximo número fica em "numeradores")
  fiscal jsonb not null default '{"ambiente": "simulacao", "serie": "1", "aliquota_iss": 2, "emissao_automatica": true}'::jsonb,
  demo boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Quem pode usar cada empresa, e com qual papel.
create table public.membros (
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  papel text not null default 'financeiro' check (papel in ('dono', 'financeiro', 'auxiliar', 'leitura')),
  criado_em timestamptz not null default now(),
  primary key (empresa_id, user_id)
);
create index membros_user_idx on public.membros (user_id);

-- Empresas do usuário logado. "security definer" evita recursão nas políticas da própria tabela membros.
create or replace function public.minhas_empresas()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$ select m.empresa_id from public.membros m where m.user_id = (select auth.uid()) $$;

create or replace function public.tenho_papel(p_empresa uuid, p_papeis text[])
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros m
    where m.empresa_id = p_empresa and m.user_id = (select auth.uid()) and m.papel = any (p_papeis)
  )
$$;

-- ------------------------------------------------------------------ numeração (notas, orçamentos, recibos)

-- Substitui o "MAX(numero) + 1" e o fiscal.proximo_numero: seguro com vários usuários ao mesmo tempo.
create table public.numeradores (
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  tipo text not null check (tipo in ('nota', 'orcamento', 'recibo')),
  serie text not null default '',
  proximo bigint not null default 1 check (proximo >= 1),
  primary key (empresa_id, tipo, serie)
);

-- Reserva "p_qtd" números seguidos e devolve o primeiro. Chamar DENTRO da mesma transação que grava os
-- documentos: se algo falhar, o rollback devolve os números e a sequência não fica com buracos.
create or replace function public.reservar_numero(p_empresa uuid, p_tipo text, p_serie text default '', p_qtd int default 1)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  v_primeiro bigint;
begin
  if not exists (select 1 from public.minhas_empresas() e where e = p_empresa) then
    raise exception 'Sem acesso a esta empresa.' using errcode = '42501';
  end if;
  insert into public.numeradores (empresa_id, tipo, serie) values (p_empresa, p_tipo, p_serie)
  on conflict (empresa_id, tipo, serie) do nothing;
  update public.numeradores set proximo = proximo + p_qtd
  where empresa_id = p_empresa and tipo = p_tipo and serie = p_serie
  returning proximo - p_qtd into v_primeiro;
  return v_primeiro;
end
$$;

-- ------------------------------------------------------------------ cadastros

create table public.clientes (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  tipo text not null default 'PJ' check (tipo in ('PJ', 'PF')),
  nome text not null check (nome <> ''),
  fantasia text,
  contato text,
  documento text,
  email text,
  telefone text,
  cep text,
  endereco text,
  numero text,
  bairro text,
  cidade text,
  uf char(2),
  cod_municipio char(7),
  tags text,
  observacoes text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id)
);
create index clientes_empresa_nome_idx on public.clientes (empresa_id, lower(nome));

create table public.servicos (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  nome text not null check (nome <> ''),
  descricao text,
  preco numeric(12, 2) not null default 0,
  unidade text not null default 'un',
  ctribnac char(6),
  nbs text, -- código NBS, exigido no leiaute da NFS-e com IBS/CBS
  ativo boolean not null default true,
  unique (empresa_id, id)
);

-- As chaves estrangeiras compostas (empresa_id, ...) impedem ligar uma linha a um registro de OUTRA empresa.
-- "on delete set null (coluna)" (Postgres 15+) limpa só a coluna de ligação, nunca o empresa_id.
create table public.assinaturas (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  cliente_id bigint not null,
  servico_id bigint,
  descricao text,
  valor numeric(12, 2) not null check (valor >= 0),
  dia_vencimento smallint not null default 10 check (dia_vencimento between 1 and 31),
  forma text not null default 'pix' check (forma in ('pix', 'boleto', 'transferencia', 'dinheiro', 'cartao')),
  emitir_nfse boolean not null default true,
  inicio date,
  fim date,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  check (fim is null or inicio is null or fim >= inicio),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id) on delete cascade,
  foreign key (empresa_id, servico_id) references public.servicos (empresa_id, id) on delete set null (servico_id)
);
create index assinaturas_cliente_idx on public.assinaturas (empresa_id, cliente_id);

-- ------------------------------------------------------------------ notas fiscais

create table public.notas (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  numero bigint not null,
  serie text not null default '1',
  id_dps text,
  chave text, -- chave de acesso da NFS-e autorizada
  cliente_id bigint,
  cobranca_id bigint, -- cobrança de origem (sem FK: cobrancas também aponta para notas)
  tomador_nome text not null,
  tomador_doc text,
  descricao text not null,
  ctribnac char(6) not null,
  valor numeric(12, 2) not null check (valor > 0),
  aliquota numeric(5, 2) not null default 0,
  iss numeric(12, 2) not null default 0,
  competencia date not null,
  status text not null default 'simulada'
    check (status in ('simulada', 'processando', 'autorizada', 'rejeitada', 'cancelada')),
  ambiente text not null default 'simulacao' check (ambiente in ('simulacao', 'homologacao', 'producao')),
  origem text not null default 'manual' check (origem in ('manual', 'automatica', 'lote')),
  xml_dps_caminho text, -- arquivo no Storage: <empresa_id>/notas/<id>/dps.xml
  xml_nfse_caminho text, -- arquivo no Storage: <empresa_id>/notas/<id>/nfse.xml
  mensagem_retorno text,
  emitida_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, ambiente, serie, numero),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id) on delete set null (cliente_id)
);

-- ------------------------------------------------------------------ contas a receber

create table public.cobrancas (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  cliente_id bigint not null,
  assinatura_id bigint,
  servico_id bigint,
  nota_id bigint,
  descricao text,
  valor numeric(12, 2) not null check (valor >= 0),
  vencimento date not null,
  competencia char(7) not null check (competencia ~ '^\d{4}-\d{2}$'),
  forma text not null default 'pix' check (forma in ('pix', 'boleto', 'transferencia', 'dinheiro', 'cartao')),
  status text not null default 'aberta' check (status in ('aberta', 'paga', 'cancelada')),
  pago_em date,
  valor_pago numeric(12, 2),
  emitir_nfse boolean not null default false,
  ultimo_lembrete date,
  -- integração de boleto e Pix (docs/pendencias/02 e 03)
  provedor text,
  externo_id text,
  linha_digitavel text,
  pix_copia_cola text,
  boleto_url text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (assinatura_id, competencia), -- a geração do mês nunca duplica
  unique (provedor, externo_id),
  check ((status = 'paga') = (pago_em is not null)),
  -- sem "on delete": cliente com cobranças não pode ser excluído (mesma regra de hoje)
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id),
  foreign key (empresa_id, assinatura_id) references public.assinaturas (empresa_id, id) on delete set null (assinatura_id),
  foreign key (empresa_id, servico_id) references public.servicos (empresa_id, id) on delete set null (servico_id),
  foreign key (empresa_id, nota_id) references public.notas (empresa_id, id) on delete set null (nota_id)
);
create index cobrancas_vencimento_idx on public.cobrancas (empresa_id, vencimento);
create index cobrancas_cliente_idx on public.cobrancas (empresa_id, cliente_id);
create index cobrancas_pago_em_idx on public.cobrancas (empresa_id, pago_em) where status = 'paga';

-- Avisos de pagamento recebidos de bancos e gateways (webhook ou consulta). Idempotente por (provedor, evento_id).
create table public.eventos_pagamento (
  id bigint generated always as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  provedor text not null,
  evento_id text not null,
  cobranca_id bigint,
  tipo text not null, -- pago, vencido, cancelado, estornado...
  valor numeric(12, 2),
  data date,
  bruto jsonb not null,
  recebido_em timestamptz not null default now(),
  processado_em timestamptz,
  erro text,
  unique (provedor, evento_id),
  foreign key (empresa_id, cobranca_id) references public.cobrancas (empresa_id, id) on delete set null (cobranca_id)
);

-- ------------------------------------------------------------------ contas a pagar

create table public.despesas (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  descricao text not null check (descricao <> ''),
  fornecedor text,
  categoria text not null default 'Outros',
  valor numeric(12, 2) not null check (valor >= 0),
  vencimento date not null,
  status text not null default 'aberta' check (status in ('aberta', 'paga')),
  pago_em date,
  recorrente boolean not null default false,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, id),
  check ((status = 'paga') = (pago_em is not null))
);
create index despesas_vencimento_idx on public.despesas (empresa_id, vencimento);

-- ------------------------------------------------------------------ orçamentos, recibos, agenda, mensagens

create table public.orcamentos (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  numero bigint not null,
  cliente_id bigint,
  cliente_nome text not null,
  itens jsonb not null default '[]'::jsonb check (jsonb_typeof(itens) = 'array'),
  desconto numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  validade date,
  status text not null default 'rascunho' check (status in ('rascunho', 'enviado', 'aprovado', 'recusado')),
  observacoes text,
  criado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, numero),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id) on delete set null (cliente_id)
);

create table public.recibos (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  numero bigint not null,
  cliente_id bigint,
  pagador_nome text not null,
  pagador_doc text,
  valor numeric(12, 2) not null check (valor > 0),
  referente text,
  data date not null,
  cobranca_id bigint,
  forma text,
  criado_em timestamptz not null default now(),
  unique (empresa_id, id),
  unique (empresa_id, numero),
  unique (cobranca_id), -- no máximo um recibo por cobrança
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id) on delete set null (cliente_id),
  foreign key (empresa_id, cobranca_id) references public.cobrancas (empresa_id, id) on delete set null (cobranca_id)
);

create table public.eventos (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  titulo text not null check (titulo <> ''),
  tipo text not null default 'reuniao' check (tipo in ('reuniao', 'tarefa', 'prazo', 'visita', 'ligacao')),
  cliente_id bigint,
  inicio timestamptz not null,
  fim timestamptz,
  local text,
  notas text,
  concluido boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (empresa_id, id),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id) on delete set null (cliente_id)
);
create index eventos_inicio_idx on public.eventos (empresa_id, inicio);

create table public.modelos (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  nome text not null check (nome <> ''),
  gatilho text not null default 'livre' check (gatilho in ('livre', 'lembrete', 'vencimento', 'atraso', 'agradecimento')),
  canal text not null default 'whatsapp' check (canal in ('whatsapp', 'email')),
  texto text not null,
  unique (empresa_id, id)
);

-- Histórico exibido na ficha do cliente (o mesmo de hoje, agora com o autor).
create table public.atividades (
  id bigint generated by default as identity primary key,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  cliente_id bigint not null,
  user_id uuid default auth.uid(),
  tipo text not null,
  descricao text not null,
  criado_em timestamptz not null default now(),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id) on delete cascade
);
create index atividades_cliente_idx on public.atividades (empresa_id, cliente_id, id desc);

-- ------------------------------------------------------------------ certificado digital

-- Só os dados públicos ficam na tabela. O .pfx e a senha ficam no Supabase Vault (cifrados);
-- aqui guardamos apenas os ids dos segredos.
create table public.certificados (
  empresa_id uuid primary key references public.empresas (id) on delete cascade,
  titular text,
  documento text,
  emissor text,
  serie text,
  valido_de timestamptz,
  valido_ate timestamptz,
  nome_arquivo text,
  importado_em timestamptz not null default now(),
  segredo_pfx uuid,
  segredo_senha uuid
);

-- ------------------------------------------------------------------ auditoria

create table public.auditoria (
  id bigint generated always as identity primary key,
  empresa_id uuid not null,
  user_id uuid,
  tabela text not null,
  registro_id bigint,
  operacao text not null,
  antes jsonb,
  depois jsonb,
  em timestamptz not null default now()
);
create index auditoria_empresa_idx on public.auditoria (empresa_id, em desc);

create or replace function public.auditar()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_depois jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_antes jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_ref jsonb := coalesce(v_depois, v_antes);
begin
  insert into public.auditoria (empresa_id, user_id, tabela, registro_id, operacao, antes, depois)
  values ((v_ref ->> 'empresa_id')::uuid, auth.uid(), tg_table_name, (v_ref ->> 'id')::bigint, lower(tg_op), v_antes, v_depois);
  return coalesce(new, old);
end
$$;

-- ------------------------------------------------------------------ gatilhos

do $$
declare
  t text;
begin
  foreach t in array array['empresas', 'clientes', 'assinaturas', 'notas', 'cobrancas', 'despesas'] loop
    execute format(
      'create trigger tocar_atualizado_em before update on public.%I for each row execute function public.tocar_atualizado_em()', t);
  end loop;
  foreach t in array array['clientes', 'servicos', 'assinaturas', 'notas', 'cobrancas', 'despesas', 'orcamentos', 'recibos'] loop
    execute format(
      'create trigger auditar after insert or update or delete on public.%I for each row execute function public.auditar()', t);
  end loop;
end
$$;

-- ------------------------------------------------------------------ visões com os campos calculados

-- Mesma lógica de SQL_COBRANCAS (server/regras.js). security_invoker: a visão respeita o RLS de quem consulta.
create view public.v_cobrancas with (security_invoker = true) as
select
  c.*,
  cl.nome as cliente_nome,
  cl.telefone as cliente_telefone,
  cl.email as cliente_email,
  cl.documento as cliente_documento,
  cl.contato as cliente_contato,
  case when c.status = 'aberta' and c.vencimento < public.hoje() then 'atrasada' else c.status end as situacao,
  case when c.status = 'aberta' and c.vencimento < public.hoje() then public.hoje() - c.vencimento else 0 end as dias_atraso,
  n.numero as nota_numero,
  n.status as nota_status
from public.cobrancas c
join public.clientes cl on cl.id = c.cliente_id
left join public.notas n on n.id = c.nota_id;

-- Mesma lógica de listarClientes() + nota() (perfil de pagador A a D).
create view public.v_clientes with (security_invoker = true) as
with hist as (
  select cliente_id, count(*) as pagas, avg(greatest(0, pago_em - vencimento)) as atraso_medio
  from public.cobrancas
  where status = 'paga' and pago_em is not null
  group by cliente_id
),
abertas as (
  select
    cliente_id,
    sum(valor) as em_aberto,
    count(*) filter (where vencimento < public.hoje()) as atrasadas,
    coalesce(sum(valor) filter (where vencimento < public.hoje()), 0) as valor_atrasado
  from public.cobrancas
  where status = 'aberta'
  group by cliente_id
),
mensal as (
  select cliente_id, sum(valor) as mensalidade from public.assinaturas where ativo group by cliente_id
)
select
  cl.*,
  coalesce(m.mensalidade, 0) as mensalidade,
  coalesce(a.em_aberto, 0) as em_aberto,
  coalesce(a.atrasadas, 0) as atrasadas,
  coalesce(a.valor_atrasado, 0) as valor_atrasado,
  round(coalesce(h.atraso_medio, 0), 1) as atraso_medio,
  s.score,
  case
    when s.score is null then 'Novo'
    when s.score >= 85 then 'A'
    when s.score >= 70 then 'B'
    when s.score >= 50 then 'C'
    else 'D'
  end as grau
from public.clientes cl
left join hist h on h.cliente_id = cl.id
left join abertas a on a.cliente_id = cl.id
left join mensal m on m.cliente_id = cl.id
cross join lateral (
  select case
    when coalesce(h.pagas, 0) = 0 and coalesce(a.atrasadas, 0) = 0 then null
    else greatest(0, round(100 - least(40, coalesce(h.atraso_medio, 0) * 3) - least(45, coalesce(a.atrasadas, 0) * 15)))::int
  end as score
) s;

-- ------------------------------------------------------------------ segurança por linha (RLS)

-- Quem não está logado (papel "anon") não acessa nada.
revoke all on all tables in schema public from anon;

do $$
declare
  t text;
begin
  foreach t in array array[
    'clientes', 'servicos', 'assinaturas', 'notas', 'cobrancas', 'eventos_pagamento', 'despesas',
    'orcamentos', 'recibos', 'eventos', 'modelos', 'atividades', 'numeradores'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    -- Leitura: qualquer membro da empresa.
    execute format(
      'create policy membros_leem on public.%I for select to authenticated using (empresa_id in (select public.minhas_empresas()))', t);
    -- Escrita: todos os papéis, menos "leitura". (Regras mais finas por papel ficam também no servidor.)
    execute format(
      'create policy membros_escrevem on public.%I for all to authenticated
         using (public.tenho_papel(empresa_id, array[''dono'', ''financeiro'', ''auxiliar'']))
         with check (public.tenho_papel(empresa_id, array[''dono'', ''financeiro'', ''auxiliar'']))', t);
  end loop;
end
$$;

alter table public.empresas enable row level security;
create policy membros_veem_a_empresa on public.empresas for select to authenticated
  using (id in (select public.minhas_empresas()));
create policy dono_altera_a_empresa on public.empresas for update to authenticated
  using (public.tenho_papel(id, array['dono'])) with check (public.tenho_papel(id, array['dono']));

alter table public.membros enable row level security;
create policy membros_veem_a_equipe on public.membros for select to authenticated
  using (empresa_id in (select public.minhas_empresas()));
create policy dono_gerencia_a_equipe on public.membros for all to authenticated
  using (public.tenho_papel(empresa_id, array['dono'])) with check (public.tenho_papel(empresa_id, array['dono']));

alter table public.certificados enable row level security;
create policy membros_veem_o_certificado on public.certificados for select to authenticated
  using (empresa_id in (select public.minhas_empresas()));
create policy dono_gerencia_o_certificado on public.certificados for all to authenticated
  using (public.tenho_papel(empresa_id, array['dono'])) with check (public.tenho_papel(empresa_id, array['dono']));

-- Auditoria: só o dono lê; ninguém altera pela API (quem grava é o gatilho, como security definer).
alter table public.auditoria enable row level security;
create policy dono_le_a_auditoria on public.auditoria for select to authenticated
  using (public.tenho_papel(empresa_id, array['dono']));

-- ------------------------------------------------------------------ arquivos (Storage)

-- Bucket privado. Caminho dos arquivos: <empresa_id>/<pasta>/<arquivo> (ex.: XML e PDF de notas, anexos).
insert into storage.buckets (id, name, public) values ('documentos', 'documentos', false)
on conflict (id) do nothing;

create policy documentos_da_empresa_leitura on storage.objects for select to authenticated
  using (
    bucket_id = 'documentos'
    and (storage.foldername(name))[1] in (select e::text from public.minhas_empresas() e)
  );
create policy documentos_da_empresa_escrita on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documentos'
    and (storage.foldername(name))[1] in (
      select m.empresa_id::text from public.membros m
      where m.user_id = (select auth.uid()) and m.papel in ('dono', 'financeiro', 'auxiliar')
    )
  );
