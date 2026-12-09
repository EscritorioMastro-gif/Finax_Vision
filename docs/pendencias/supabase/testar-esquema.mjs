// Aplica o esquema do Supabase num Postgres em memória (PGlite) com imitações mínimas de auth e storage,
// e confere o comportamento: RLS entre empresas, FKs compostas, numeração, visões, auditoria e restrições.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';

const esquema = fs.readFileSync(process.argv[2], 'utf8');
const db = new PGlite();

const STUBS = `
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as
  $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema public, auth, storage to authenticated, anon;
`;

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FALHA'} ${msg}`); if (!cond) falhas++; };
const espera_erro = async (fn, trecho, msg) => {
  try { await fn(); ok(false, `${msg} (deveria falhar)`); }
  catch (e) { ok(!trecho || String(e.message).includes(trecho), `${msg} -> ${String(e.message).split('\n')[0]}`); }
};

await db.exec(STUBS);
await db.exec(esquema);
console.log('esquema aplicado');
await db.exec(`
  grant select, insert, update, delete on all tables in schema public to authenticated;
  grant usage, select on all sequences in schema public to authenticated;
  grant select, insert on storage.objects to authenticated;
`);

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const userA = 'aaaaaaaa-0000-0000-0000-00000000000a';
const userB = 'bbbbbbbb-0000-0000-0000-00000000000b';
const leitor = 'cccccccc-0000-0000-0000-00000000000c';
await db.exec(`
  insert into auth.users values ('${userA}'), ('${userB}'), ('${leitor}');
  insert into public.empresas (id, razao_social) values ('${A}', 'Empresa A'), ('${B}', 'Empresa B');
  insert into public.membros values ('${A}', '${userA}', 'dono'), ('${B}', '${userB}', 'dono'), ('${A}', '${leitor}', 'leitura');
`);

// Executa como um usuário logado (o mesmo que o servidor fará com "set local role" + claims).
async function como(user, fn) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: user, role: 'authenticated' })]);
    await tx.exec('set local role authenticated');
    return fn(tx);
  });
}

// 1. Cadastros da empresa A
const clienteA = await como(userA, async (tx) => {
  const c = await tx.query(`insert into public.clientes (empresa_id, nome) values ($1, 'Padaria') returning id`, [A]);
  const s = await tx.query(`insert into public.servicos (empresa_id, nome, preco, ctribnac) values ($1, 'Honorários', 890, '171901') returning id`, [A]);
  const ass = await tx.query(
    `insert into public.assinaturas (empresa_id, cliente_id, servico_id, valor, dia_vencimento) values ($1, $2, $3, 890, 10) returning id`,
    [A, c.rows[0].id, s.rows[0].id]);
  // 3 cobranças: paga com 4 dias de atraso, paga em dia, aberta vencida
  await tx.query(`insert into public.cobrancas (empresa_id, cliente_id, assinatura_id, valor, vencimento, competencia, status, pago_em, valor_pago)
                  values ($1, $2, $3, 890, current_date - 60, to_char(current_date - 60, 'YYYY-MM'), 'paga', current_date - 56, 890)`, [A, c.rows[0].id, ass.rows[0].id]);
  await tx.query(`insert into public.cobrancas (empresa_id, cliente_id, valor, vencimento, competencia, status, pago_em)
                  values ($1, $2, 890, current_date - 30, to_char(current_date - 30, 'YYYY-MM'), 'paga', current_date - 34)`, [A, c.rows[0].id]);
  await tx.query(`insert into public.cobrancas (empresa_id, cliente_id, valor, vencimento, competencia)
                  values ($1, $2, 890, current_date - 5, to_char(current_date - 5, 'YYYY-MM'))`, [A, c.rows[0].id]);
  return { id: c.rows[0].id, assinatura: ass.rows[0].id };
});
ok(!!clienteA.id, 'dono da empresa A cadastra cliente, serviço, recorrência e cobranças');

// 2. Isolamento entre empresas
const vistosPorB = await como(userB, (tx) => tx.query('select count(*)::int as n from public.clientes'));
ok(vistosPorB.rows[0].n === 0, 'usuário da empresa B não vê clientes da empresa A');
const vistosPorA = await como(userA, (tx) => tx.query('select count(*)::int as n from public.clientes'));
ok(vistosPorA.rows[0].n === 1, 'usuário da empresa A vê o próprio cliente');
await espera_erro(() => como(userB, (tx) => tx.query(`insert into public.clientes (empresa_id, nome) values ($1, 'Invasor')`, [A])),
  'row-level security', 'usuário B não grava na empresa A');
const alterados = await como(userB, (tx) => tx.query(`update public.clientes set nome = 'X' where id = $1`, [clienteA.id]));
ok(alterados.affectedRows === 0, 'usuário B não altera cliente da empresa A');

// 3. FK composta: B não liga cobrança dele a cliente de A
await espera_erro(async () => {
  await como(userB, (tx) => tx.query(`insert into public.cobrancas (empresa_id, cliente_id, valor, vencimento, competencia) values ($1, $2, 10, current_date, to_char(current_date, 'YYYY-MM'))`, [B, clienteA.id]));
}, 'foreign key', 'cobrança da empresa B não aponta para cliente da empresa A');

// 4. Papel "leitura"
const lidosPeloLeitor = await como(leitor, (tx) => tx.query('select count(*)::int as n from public.cobrancas'));
ok(lidosPeloLeitor.rows[0].n === 3, 'papel leitura vê as cobranças da empresa');
await espera_erro(() => como(leitor, (tx) => tx.query(`insert into public.clientes (empresa_id, nome) values ($1, 'Novo')`, [A])),
  'row-level security', 'papel leitura não cadastra');

// 5. Restrições de negócio
await espera_erro(() => como(userA, (tx) => tx.query(
  `insert into public.cobrancas (empresa_id, cliente_id, assinatura_id, valor, vencimento, competencia) values ($1, $2, $3, 890, current_date - 60, to_char(current_date - 60, 'YYYY-MM'))`,
  [A, clienteA.id, clienteA.assinatura])), 'duplicate key', 'não gera duas cobranças da mesma recorrência no mesmo mês');
await espera_erro(() => como(userA, (tx) => tx.query(
  `insert into public.cobrancas (empresa_id, cliente_id, valor, vencimento, competencia, status) values ($1, $2, 10, current_date, to_char(current_date, 'YYYY-MM'), 'paga')`,
  [A, clienteA.id])), 'check constraint', 'cobrança paga exige data de pagamento');
await espera_erro(() => como(userA, (tx) => tx.query(`delete from public.clientes where id = $1`, [clienteA.id])),
  'foreign key', 'cliente com cobranças não pode ser excluído');

// 6. Visões
const cob = await como(userA, (tx) => tx.query(`select situacao, dias_atraso from public.v_cobrancas where status = 'aberta'`));
ok(cob.rows[0]?.situacao === 'atrasada' && cob.rows[0]?.dias_atraso === 5, `v_cobrancas: aberta vencida = atrasada, 5 dias (${JSON.stringify(cob.rows[0])})`);
const cli = await como(userA, (tx) => tx.query(`select mensalidade, em_aberto, atrasadas, atraso_medio, score, grau from public.v_clientes`));
// atraso médio = (4 + 0) / 2 = 2 -> 100 - 6 - 15 = 79 -> B
ok(cli.rows[0]?.score === 79 && cli.rows[0]?.grau === 'B', `v_clientes: perfil de pagador (${JSON.stringify(cli.rows[0])})`);
const cliB = await como(userB, (tx) => tx.query(`select count(*)::int as n from public.v_clientes`));
ok(cliB.rows[0].n === 0, 'visões respeitam o RLS (security_invoker)');

// 7. Numeração
const nums = await como(userA, async (tx) => [
  (await tx.query(`select public.reservar_numero($1, 'nota', '1') as n`, [A])).rows[0].n,
  (await tx.query(`select public.reservar_numero($1, 'nota', '1', 3) as n`, [A])).rows[0].n,
  (await tx.query(`select public.reservar_numero($1, 'nota', '1') as n`, [A])).rows[0].n,
]);
ok(JSON.stringify(nums.map(Number)) === '[1,2,5]', `reservar_numero em sequência (${nums})`);
await espera_erro(() => como(userB, (tx) => tx.query(`select public.reservar_numero($1, 'nota', '1')`, [A])), 'Sem acesso', 'B não reserva número da empresa A');
try {
  await como(userA, async (tx) => {
    await tx.query(`select public.reservar_numero($1, 'recibo')`, [A]);
    throw new Error('falha simulada');
  });
} catch { /* esperado */ }
const rec = await como(userA, (tx) => tx.query(`select public.reservar_numero($1, 'recibo') as n`, [A]));
ok(Number(rec.rows[0].n) === 1, 'rollback devolve o número reservado');

// 8. Auditoria e atualizado_em
await como(userA, (tx) => tx.query(`update public.clientes set fantasia = 'Pão Dourado' where id = $1`, [clienteA.id]));
const aud = await como(userA, (tx) => tx.query(`select tabela, operacao, user_id from public.auditoria where tabela = 'clientes' order by id`));
ok(aud.rows.length === 2 && aud.rows[1].operacao === 'update' && aud.rows[1].user_id === userA, `auditoria registra quem fez (${aud.rows.map((r) => r.operacao)})`);
const audB = await como(userB, (tx) => tx.query(`select count(*)::int as n from public.auditoria`));
ok(audB.rows[0].n === 0, 'auditoria da empresa A invisível para B');

// 9. Storage
await espera_erro(() => como(userB, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('documentos', $1)`, [`${A}/notas/1/dps.xml`])),
  'row-level security', 'B não grava arquivo na pasta da empresa A');
await como(userA, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('documentos', $1)`, [`${A}/notas/1/dps.xml`]));
const arqs = await como(userB, (tx) => tx.query(`select count(*)::int as n from storage.objects`));
ok(arqs.rows[0].n === 0, 'B não vê arquivos da empresa A');

// 10. anon
await espera_erro(async () => {
  await db.transaction(async (tx) => { await tx.exec('set local role anon'); await tx.query('select * from public.clientes'); });
}, 'permission denied', 'anônimo não lê nada');

// 11. hoje() no fuso de São Paulo
const h = await db.query(`select public.hoje()::text as h`);
ok(/^\d{4}-\d{2}-\d{2}$/.test(h.rows[0].h), `hoje() = ${h.rows[0].h}`);

console.log(falhas ? `\n${falhas} FALHA(S)` : '\ntudo certo');
process.exit(falhas ? 1 : 0);
