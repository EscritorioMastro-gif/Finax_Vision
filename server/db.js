// Banco de dados (SQLite embutido no Node) e utilitários de acesso.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const pastaDados = process.env.FINAXVISION_DADOS || path.join(raiz, 'dados');
fs.mkdirSync(pastaDados, { recursive: true });

// O sistema já se chamou Prumo e VisioFin: se ainda houver o banco com um nome antigo, ele passa a ser o do Finax Vision.
const arquivoBanco = path.join(pastaDados, 'finaxvision.db');
if (!fs.existsSync(arquivoBanco)) {
  const antigo = ['visiofin.db', 'prumo.db'].map((nome) => path.join(pastaDados, nome)).find((p) => fs.existsSync(p));
  if (antigo) fs.renameSync(antigo, arquivoBanco);
}

export const db = new DatabaseSync(arquivoBanco);
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT);

CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT DEFAULT 'PJ', nome TEXT NOT NULL, fantasia TEXT, contato TEXT, documento TEXT,
  email TEXT, telefone TEXT, cep TEXT, endereco TEXT, numero TEXT, bairro TEXT,
  cidade TEXT, uf TEXT, cod_municipio TEXT, tags TEXT, observacoes TEXT,
  ativo INTEGER DEFAULT 1, criado_em TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS servicos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL, descricao TEXT, preco REAL DEFAULT 0, unidade TEXT DEFAULT 'un',
  ctribnac TEXT, ativo INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS assinaturas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  servico_id INTEGER REFERENCES servicos(id) ON DELETE SET NULL,
  descricao TEXT, valor REAL NOT NULL DEFAULT 0, dia_vencimento INTEGER DEFAULT 10,
  forma TEXT DEFAULT 'pix', emitir_nfse INTEGER DEFAULT 1,
  inicio TEXT, fim TEXT, ativo INTEGER DEFAULT 1,
  criado_em TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS notas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero INTEGER, serie TEXT, id_dps TEXT,
  cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
  cobranca_id INTEGER,
  tomador_nome TEXT, tomador_doc TEXT, descricao TEXT, ctribnac TEXT,
  valor REAL, aliquota REAL, iss REAL, competencia TEXT,
  status TEXT DEFAULT 'simulada', ambiente TEXT DEFAULT 'simulacao',
  chave TEXT, xml TEXT, origem TEXT DEFAULT 'manual',
  emitida_em TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS cobrancas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  assinatura_id INTEGER REFERENCES assinaturas(id) ON DELETE SET NULL,
  servico_id INTEGER REFERENCES servicos(id) ON DELETE SET NULL,
  descricao TEXT, valor REAL NOT NULL DEFAULT 0,
  vencimento TEXT NOT NULL, competencia TEXT, forma TEXT DEFAULT 'pix',
  status TEXT DEFAULT 'aberta', pago_em TEXT, valor_pago REAL,
  emitir_nfse INTEGER DEFAULT 0, nota_id INTEGER REFERENCES notas(id) ON DELETE SET NULL,
  ultimo_lembrete TEXT, criado_em TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS ix_cobrancas_venc ON cobrancas(vencimento);
CREATE INDEX IF NOT EXISTS ix_cobrancas_cliente ON cobrancas(cliente_id);

CREATE TABLE IF NOT EXISTS despesas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  descricao TEXT NOT NULL, fornecedor TEXT, categoria TEXT DEFAULT 'Outros',
  valor REAL NOT NULL DEFAULT 0, vencimento TEXT NOT NULL,
  status TEXT DEFAULT 'aberta', pago_em TEXT, recorrente INTEGER DEFAULT 0,
  observacoes TEXT, criado_em TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS ix_despesas_venc ON despesas(vencimento);

CREATE TABLE IF NOT EXISTS orcamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero INTEGER, cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
  cliente_nome TEXT, itens TEXT DEFAULT '[]', desconto REAL DEFAULT 0, total REAL DEFAULT 0,
  validade TEXT, status TEXT DEFAULT 'rascunho', observacoes TEXT,
  criado_em TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS recibos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero INTEGER, cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
  pagador_nome TEXT, pagador_doc TEXT, valor REAL DEFAULT 0, referente TEXT,
  data TEXT, cobranca_id INTEGER, forma TEXT,
  criado_em TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo TEXT NOT NULL, tipo TEXT DEFAULT 'reuniao',
  cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
  inicio TEXT NOT NULL, fim TEXT, local TEXT, notas TEXT, concluido INTEGER DEFAULT 0,
  criado_em TEXT DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS modelos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL, gatilho TEXT DEFAULT 'livre', canal TEXT DEFAULT 'whatsapp', texto TEXT
);

CREATE TABLE IF NOT EXISTS atividades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id) ON DELETE CASCADE,
  tipo TEXT, descricao TEXT, criado_em TEXT DEFAULT (datetime('now','localtime'))
);
`);

// node:sqlite não aceita undefined nem boolean como parâmetro.
const limpo = (v) => (v === undefined || v === '' ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);

export const q = (sql, ...p) => db.prepare(sql).all(...p.map(limpo));
export const q1 = (sql, ...p) => db.prepare(sql).get(...p.map(limpo));
export const run = (sql, ...p) => db.prepare(sql).run(...p.map(limpo));

export function transacao(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

// Campos graváveis de cada tabela (lista branca usada pelo CRUD).
export const CAMPOS = {
  clientes: ['tipo', 'nome', 'fantasia', 'contato', 'documento', 'email', 'telefone', 'cep', 'endereco', 'numero', 'bairro', 'cidade', 'uf', 'cod_municipio', 'tags', 'observacoes', 'ativo'],
  servicos: ['nome', 'descricao', 'preco', 'unidade', 'ctribnac', 'ativo'],
  assinaturas: ['cliente_id', 'servico_id', 'descricao', 'valor', 'dia_vencimento', 'forma', 'emitir_nfse', 'inicio', 'fim', 'ativo'],
  cobrancas: ['cliente_id', 'assinatura_id', 'servico_id', 'descricao', 'valor', 'vencimento', 'competencia', 'forma', 'status', 'pago_em', 'valor_pago', 'emitir_nfse', 'nota_id', 'ultimo_lembrete'],
  despesas: ['descricao', 'fornecedor', 'categoria', 'valor', 'vencimento', 'status', 'pago_em', 'recorrente', 'observacoes'],
  eventos: ['titulo', 'tipo', 'cliente_id', 'inicio', 'fim', 'local', 'notas', 'concluido'],
  modelos: ['nome', 'gatilho', 'canal', 'texto'],
  orcamentos: ['numero', 'cliente_id', 'cliente_nome', 'itens', 'desconto', 'total', 'validade', 'status', 'observacoes'],
  recibos: ['numero', 'cliente_id', 'pagador_nome', 'pagador_doc', 'valor', 'referente', 'data', 'cobranca_id', 'forma'],
  notas: ['numero', 'serie', 'id_dps', 'cliente_id', 'cobranca_id', 'tomador_nome', 'tomador_doc', 'descricao', 'ctribnac', 'valor', 'aliquota', 'iss', 'competencia', 'status', 'ambiente', 'chave', 'xml', 'origem'],
};

export function inserir(tabela, dados) {
  const campos = CAMPOS[tabela].filter((c) => dados[c] !== undefined);
  const r = run(
    `INSERT INTO ${tabela} (${campos.join(', ')}) VALUES (${campos.map(() => '?').join(', ')})`,
    ...campos.map((c) => dados[c]),
  );
  return Number(r.lastInsertRowid);
}

export function atualizar(tabela, id, dados) {
  const campos = CAMPOS[tabela].filter((c) => dados[c] !== undefined);
  if (!campos.length) return;
  run(`UPDATE ${tabela} SET ${campos.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, ...campos.map((c) => dados[c]), id);
}

export function getConfig(chave, padrao = {}) {
  const r = q1('SELECT valor FROM config WHERE chave = ?', chave);
  if (!r) return padrao;
  try {
    return JSON.parse(r.valor);
  } catch {
    return padrao;
  }
}

export function setConfig(chave, valor) {
  run('INSERT INTO config (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor', chave, JSON.stringify(valor));
}

// Datas sempre em horário local, no formato AAAA-MM-DD.
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoje = () => iso(new Date());
export const maisDias = (data, dias) => {
  const [a, m, d] = data.split('-').map(Number);
  return iso(new Date(a, m - 1, d + dias));
};
export const mesDe = (delta = 0, base = new Date()) => iso(new Date(base.getFullYear(), base.getMonth() + delta, 1)).slice(0, 7);
export const ultimoDia = (mes) => {
  const [a, m] = mes.split('-').map(Number);
  return new Date(a, m, 0).getDate();
};
export const diaDoMes = (mes, dia) => `${mes}-${String(Math.min(dia, ultimoDia(mes))).padStart(2, '0')}`;

export function registrar(cliente_id, tipo, descricao) {
  if (!cliente_id) return;
  run('INSERT INTO atividades (cliente_id, tipo, descricao) VALUES (?, ?, ?)', cliente_id, tipo, descricao);
}
