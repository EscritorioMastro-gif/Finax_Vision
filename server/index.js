// Finax Vision - servidor da API (Express) e da interface (React compilado em client/dist).
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { q, q1, run, inserir, atualizar, getConfig, setConfig, hoje, maisDias, registrar, raiz, CAMPOS } from './db.js';
import {
  erro, brl, soDigitos, listarCobrancas, cobranca, gerarCobrancas, baixarCobranca, modeloSugerido, montarMensagem,
  filaLembretes, listarClientes, resumoCliente, fluxo, painel,
} from './regras.js';
import { emitirNotas, pedidoDaCobranca, cobrancasSemNota, fiscalConfig } from './fiscal.js';
import { buscarCodigos, sugestoesPorCnae, codigoInfo } from './tabelas-fiscais.js';
import { pixDaCobranca, qrSvg } from './pix.js';
import { certificadoInfo, guardarCertificado } from './cofre.js';
import { python } from './python.js';
import { pdfOrcamento, pdfRecibo } from './pdf.js';
import { SEGMENTOS } from './segmentos.js';
import { semear, limparDemo } from './seed.js';

semear();

const app = express();
app.use(express.json({ limit: '8mb' }));
const id = (req) => Number(req.params.id);
const proximoNumero = (tabela) => (q1(`SELECT MAX(numero) AS n FROM ${tabela}`).n || 0) + 1;

// ------------------------------------------------------------------ CRUD genérico
const OBRIGATORIOS = {
  clientes: { nome: 'o nome' },
  servicos: { nome: 'o nome do serviço' },
  assinaturas: { cliente_id: 'o cliente', valor: 'o valor' },
  despesas: { descricao: 'a descrição', valor: 'o valor', vencimento: 'o vencimento' },
  eventos: { titulo: 'o título', inicio: 'a data e hora' },
  modelos: { nome: 'o nome do modelo', texto: 'o texto' },
};

function validar(tabela, dados, parcial) {
  for (const [campo, nome] of Object.entries(OBRIGATORIOS[tabela] || {})) {
    if (parcial && dados[campo] === undefined) continue;
    if (dados[campo] === undefined || dados[campo] === null || dados[campo] === '') throw erro(400, `Informe ${nome}.`);
  }
}

for (const tabela of ['clientes', 'servicos', 'assinaturas', 'despesas', 'eventos', 'modelos']) {
  app.post(`/api/${tabela}`, (req, res) => {
    validar(tabela, req.body, false);
    const novo = inserir(tabela, req.body);
    res.status(201).json(q1(`SELECT * FROM ${tabela} WHERE id = ?`, novo));
  });
  app.put(`/api/${tabela}/:id`, (req, res) => {
    validar(tabela, req.body, true);
    atualizar(tabela, id(req), req.body);
    res.json(q1(`SELECT * FROM ${tabela} WHERE id = ?`, id(req)));
  });
}

for (const tabela of ['servicos', 'assinaturas', 'despesas', 'eventos', 'modelos']) {
  app.delete(`/api/${tabela}/:id`, (req, res) => {
    run(`DELETE FROM ${tabela} WHERE id = ?`, id(req));
    res.json({ ok: true });
  });
}

// ------------------------------------------------------------------ Painel
app.get('/api/painel', (req, res) => res.json(painel(certificadoInfo())));

// ------------------------------------------------------------------ Clientes
app.get('/api/clientes', (req, res) => res.json(listarClientes()));
app.get('/api/clientes/:id/resumo', (req, res) => res.json(resumoCliente(id(req))));
app.delete('/api/clientes/:id', (req, res) => {
  const usos = q1('SELECT (SELECT COUNT(*) FROM cobrancas WHERE cliente_id = ?1) + (SELECT COUNT(*) FROM notas WHERE cliente_id = ?1) AS n', id(req)).n;
  if (usos) throw erro(409, 'Este cliente tem cobranças ou notas no histórico. Para preservar os registros, marque-o como inativo em vez de excluir.');
  run('DELETE FROM clientes WHERE id = ?', id(req));
  res.json({ ok: true });
});

app.get('/api/cnpj/:cnpj', async (req, res) => res.json(await python('cnpj.consultar', { cnpj: req.params.cnpj })));

// ------------------------------------------------------------------ Serviços
app.get('/api/servicos', (req, res) => res.json(q('SELECT * FROM servicos ORDER BY ativo DESC, nome COLLATE NOCASE')));
app.post('/api/servicos-modelo', (req, res) => {
  const seg = SEGMENTOS[req.body.segmento];
  if (!seg) throw erro(400, 'Escolha o segmento da empresa.');
  let criados = 0;
  for (const s of seg.servicos) {
    if (q1('SELECT id FROM servicos WHERE nome = ?', s.nome)) continue;
    inserir('servicos', s);
    criados++;
  }
  res.json({ criados });
});

// ------------------------------------------------------------------ Recorrências
app.get('/api/assinaturas', (req, res) =>
  res.json(
    q(`SELECT a.*, cl.nome AS cliente_nome, s.nome AS servico_nome
       FROM assinaturas a JOIN clientes cl ON cl.id = a.cliente_id LEFT JOIN servicos s ON s.id = a.servico_id
       ORDER BY a.ativo DESC, cl.nome COLLATE NOCASE`),
  ),
);
app.post('/api/assinaturas-reajuste', (req, res) => {
  const pct = Number(req.body.percentual);
  if (!pct || pct <= -100 || pct > 100) throw erro(400, 'Informe um percentual de reajuste válido.');
  const r = run('UPDATE assinaturas SET valor = ROUND(valor * (1 + ? / 100.0), 2) WHERE ativo = 1', pct);
  res.json({ reajustadas: Number(r.changes) });
});

// ------------------------------------------------------------------ Cobranças (contas a receber)
app.get('/api/cobrancas', (req, res) => res.json(listarCobrancas(req.query)));
app.get('/api/lembretes', (req, res) => res.json(filaLembretes()));

app.post('/api/cobrancas/gerar', (req, res) => res.json(gerarCobrancas(req.body.competencia)));

app.post('/api/cobrancas', (req, res) => {
  const d = req.body;
  if (!d.cliente_id) throw erro(400, 'Escolha o cliente.');
  if (!(Number(d.valor) > 0)) throw erro(400, 'Informe o valor.');
  if (!d.vencimento) throw erro(400, 'Informe o vencimento.');
  const novo = inserir('cobrancas', { ...d, status: 'aberta', competencia: d.competencia || d.vencimento.slice(0, 7), pago_em: undefined, valor_pago: undefined, nota_id: undefined });
  res.status(201).json(cobranca(novo));
});

app.put('/api/cobrancas/:id', (req, res) => {
  const { cliente_id, servico_id, descricao, valor, vencimento, forma, emitir_nfse } = req.body;
  atualizar('cobrancas', id(req), { cliente_id, servico_id, descricao, valor, vencimento, forma, emitir_nfse });
  res.json(cobranca(id(req)));
});

app.delete('/api/cobrancas/:id', (req, res) => {
  const c = q1('SELECT * FROM cobrancas WHERE id = ?', id(req));
  if (c?.nota_id) throw erro(409, 'Esta cobrança tem nota fiscal vinculada e não pode ser excluída.');
  run('DELETE FROM cobrancas WHERE id = ?', id(req));
  res.json({ ok: true });
});

function reciboDaCobranca(cobrancaId) {
  const c = cobranca(cobrancaId);
  if (!c || c.status !== 'paga') throw erro(400, 'Só é possível gerar recibo de uma cobrança paga.');
  const existente = q1('SELECT * FROM recibos WHERE cobranca_id = ?', cobrancaId);
  if (existente) return existente;
  const novo = inserir('recibos', {
    numero: proximoNumero('recibos'), cliente_id: c.cliente_id, pagador_nome: c.cliente_nome, pagador_doc: c.cliente_documento,
    valor: c.valor_pago || c.valor, referente: c.descricao, data: (c.pago_em || hoje()).slice(0, 10), cobranca_id: cobrancaId, forma: c.forma,
  });
  return q1('SELECT * FROM recibos WHERE id = ?', novo);
}

app.post('/api/cobrancas/:id/baixar', async (req, res) => {
  const c = baixarCobranca(id(req), req.body);
  const saida = { cobranca: c, nota: null, recibo: null, aviso: null };
  const querNota = req.body.emitir_nfse ?? (c.emitir_nfse && fiscalConfig().emissao_automatica);
  if (querNota && !c.nota_id) {
    try {
      const [notaId] = await emitirNotas([pedidoDaCobranca(c.id)], 'automatica');
      saida.nota = q1('SELECT id, numero FROM notas WHERE id = ?', notaId);
    } catch (e) {
      atualizar('cobrancas', c.id, { emitir_nfse: 1 });
      saida.aviso = `Pagamento registrado, mas a nota não foi emitida: ${e.message}`;
    }
  }
  if (req.body.gerar_recibo) saida.recibo = reciboDaCobranca(c.id);
  saida.cobranca = cobranca(c.id);
  res.json(saida);
});

// Recibo da cobrança paga: cria na primeira vez e depois sempre devolve o mesmo.
app.get('/api/cobrancas/:id/recibo.pdf', (req, res) => pdfRecibo(res, reciboDaCobranca(id(req))));

app.post('/api/cobrancas/:id/reabrir', (req, res) => {
  const c = cobranca(id(req));
  if (!c) throw erro(404, 'Cobrança não encontrada.');
  if (c.nota_id && c.nota_status !== 'cancelada') throw erro(409, `Cancele a nota nº ${c.nota_numero} antes de reabrir esta cobrança.`);
  run("UPDATE cobrancas SET status = 'aberta', pago_em = NULL, valor_pago = NULL, nota_id = NULL WHERE id = ?", id(req));
  registrar(c.cliente_id, 'cobranca', `Cobrança reaberta: ${c.descricao}`);
  res.json(cobranca(id(req)));
});

app.get('/api/cobrancas/:id/pix', async (req, res) => {
  const c = cobranca(id(req));
  if (!c) throw erro(404, 'Cobrança não encontrada.');
  const codigo = pixDaCobranca(c, getConfig('empresa'));
  if (!codigo) throw erro(400, 'Cadastre a chave Pix da empresa em "Minha empresa" para gerar o QR Code.');
  res.json({ codigo, svg: await qrSvg(codigo), valor: c.valor, cliente: c.cliente_nome, descricao: c.descricao });
});

app.get('/api/cobrancas/:id/mensagem', (req, res) => {
  const c = cobranca(id(req));
  if (!c) throw erro(404, 'Cobrança não encontrada.');
  const modelos = q('SELECT * FROM modelos ORDER BY id');
  const sugerido = modeloSugerido(c);
  const modelo = modelos.find((m) => m.id === Number(req.query.modelo_id)) || modelos.find((m) => m.gatilho === sugerido) || modelos[0];
  res.json({ modelos: modelos.map(({ id: mid, nome, gatilho }) => ({ id: mid, nome, gatilho })), modelo_id: modelo?.id || null, ...montarMensagem(c, modelo) });
});

app.post('/api/cobrancas/:id/lembrete', (req, res) => {
  const c = cobranca(id(req));
  if (!c) throw erro(404, 'Cobrança não encontrada.');
  run('UPDATE cobrancas SET ultimo_lembrete = ? WHERE id = ?', hoje(), id(req));
  registrar(c.cliente_id, 'mensagem', `Mensagem enviada por ${req.body.canal || 'WhatsApp'}: ${c.descricao}`);
  res.json({ ok: true });
});

// ------------------------------------------------------------------ Contas a pagar
app.get('/api/despesas', (req, res) => {
  const h = hoje();
  const filtro = req.query.mes ? 'WHERE substr(vencimento, 1, 7) = ?2' : '';
  res.json(
    q(
      `SELECT *, CASE WHEN status = 'aberta' AND vencimento < ?1 THEN 'atrasada' ELSE status END AS situacao
       FROM despesas ${filtro} ORDER BY vencimento, descricao`,
      ...(req.query.mes ? [h, req.query.mes] : [h]),
    ),
  );
});

app.post('/api/despesas/:id/pagar', (req, res) => {
  const d = q1('SELECT * FROM despesas WHERE id = ?', id(req));
  if (!d) throw erro(404, 'Conta não encontrada.');
  atualizar('despesas', d.id, { status: 'paga', pago_em: req.body.pago_em || hoje() });
  // Despesa fixa: ao pagar, a do mês seguinte já fica lançada.
  let proxima = null;
  if (d.recorrente) {
    const [a, m, dia] = d.vencimento.split('-').map(Number);
    const ultimo = new Date(a, m + 1, 0).getDate();
    const venc = `${new Date(a, m, 1).getFullYear()}-${String(new Date(a, m, 1).getMonth() + 1).padStart(2, '0')}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`;
    if (!q1('SELECT id FROM despesas WHERE descricao = ? AND substr(vencimento, 1, 7) = ?', d.descricao, venc.slice(0, 7))) {
      inserir('despesas', { ...d, vencimento: venc, status: 'aberta', pago_em: undefined });
      proxima = venc;
    }
  }
  res.json({ ok: true, proxima });
});

app.post('/api/despesas/:id/reabrir', (req, res) => {
  run("UPDATE despesas SET status = 'aberta', pago_em = NULL WHERE id = ?", id(req));
  res.json({ ok: true });
});

app.get('/api/fluxo', (req, res) => res.json(fluxo(Math.min(24, Math.max(3, Number(req.query.meses) || 12)), 3)));

// ------------------------------------------------------------------ Agenda
app.get('/api/eventos', (req, res) => {
  const { de, ate } = req.query;
  const cond = de && ate ? 'WHERE substr(e.inicio, 1, 10) BETWEEN ? AND ?' : '';
  res.json(
    q(`SELECT e.*, cl.nome AS cliente_nome FROM eventos e LEFT JOIN clientes cl ON cl.id = e.cliente_id ${cond} ORDER BY e.inicio`, ...(de && ate ? [de, ate] : [])),
  );
});

app.get('/api/modelos', (req, res) => res.json(q('SELECT * FROM modelos ORDER BY id')));

// ------------------------------------------------------------------ Fiscal
app.get('/api/fiscal/codigos', (req, res) => res.json(buscarCodigos(req.query.q)));
app.get('/api/fiscal/sugestoes', (req, res) => res.json(sugestoesPorCnae(getConfig('empresa').cnaes)));

app.get('/api/notas', (req, res) =>
  res.json({
    notas: q(`SELECT n.id, n.numero, n.serie, n.id_dps, n.cliente_id, n.cobranca_id, n.tomador_nome, n.tomador_doc, n.descricao, n.ctribnac,
                n.valor, n.aliquota, n.iss, n.status, n.ambiente, n.origem, n.emitida_em
              FROM notas n ORDER BY n.id DESC LIMIT 500`),
    pendentes: cobrancasSemNota(),
    fiscal: fiscalConfig(),
    certificado: certificadoInfo(),
  }),
);

app.post('/api/notas', async (req, res) => {
  const d = req.body;
  const pedido = { tomador_nome: d.tomador_nome, tomador_doc: d.tomador_doc, descricao: d.descricao, ctribnac: d.ctribnac, valor: d.valor };
  if (d.cliente_id) {
    const cl = q1('SELECT * FROM clientes WHERE id = ?', Number(d.cliente_id));
    if (!cl) throw erro(404, 'Cliente não encontrado.');
    Object.assign(pedido, {
      cliente_id: cl.id, tomador_nome: cl.nome, tomador_doc: cl.documento,
      tomador: { email: cl.email, telefone: cl.telefone, cep: cl.cep, endereco: cl.endereco, numero: cl.numero, bairro: cl.bairro, cod_municipio: cl.cod_municipio },
    });
  }
  if (!pedido.descricao) throw erro(400, 'Descreva o serviço prestado.');
  const [novo] = await emitirNotas([pedido], 'manual');
  res.status(201).json(q1('SELECT id, numero, valor, status FROM notas WHERE id = ?', novo));
});

app.post('/api/notas/lote', async (req, res) => {
  const ids = Array.isArray(req.body.cobranca_ids) && req.body.cobranca_ids.length ? req.body.cobranca_ids.map(Number) : cobrancasSemNota().map((c) => c.id);
  const criadas = await emitirNotas(ids.map(pedidoDaCobranca), 'lote');
  res.json({ emitidas: criadas.length });
});

app.get('/api/notas/:id/xml', (req, res) => {
  const n = q1('SELECT numero, xml FROM notas WHERE id = ?', id(req));
  if (!n?.xml) throw erro(404, 'XML não encontrado.');
  if (req.query.baixar) res.setHeader('Content-Disposition', `attachment; filename="dps-${String(n.numero).padStart(6, '0')}.xml"`);
  res.type('application/xml').send(n.xml);
});

app.post('/api/notas/:id/cancelar', (req, res) => {
  const n = q1('SELECT * FROM notas WHERE id = ?', id(req));
  if (!n) throw erro(404, 'Nota não encontrada.');
  run("UPDATE notas SET status = 'cancelada' WHERE id = ?", n.id);
  run('UPDATE cobrancas SET nota_id = NULL WHERE nota_id = ?', n.id);
  registrar(n.cliente_id, 'nota', `NFS-e nº ${n.numero} cancelada`);
  res.json({ ok: true });
});

// ------------------------------------------------------------------ Orçamentos e recibos
const comItens = (o) => ({ ...o, itens: JSON.parse(o.itens || '[]') });

function dadosOrcamento(d) {
  const itens = (Array.isArray(d.itens) ? d.itens : [])
    .filter((i) => i && i.nome)
    .map((i) => ({ servico_id: i.servico_id || null, nome: String(i.nome), descricao: i.descricao || '', qtd: Number(i.qtd) || 0, preco: Number(i.preco) || 0 }));
  if (!itens.length) throw erro(400, 'Adicione pelo menos um serviço ao orçamento.');
  if (!d.cliente_id && !d.cliente_nome) throw erro(400, 'Informe o cliente do orçamento.');
  const desconto = Number(d.desconto) || 0;
  const subtotal = itens.reduce((t, i) => t + i.qtd * i.preco, 0);
  const cliente = d.cliente_id ? q1('SELECT nome FROM clientes WHERE id = ?', Number(d.cliente_id)) : null;
  return {
    cliente_id: d.cliente_id || null, cliente_nome: cliente?.nome || d.cliente_nome, itens: JSON.stringify(itens), desconto,
    total: Math.max(0, subtotal - desconto), validade: d.validade || maisDias(hoje(), 15), observacoes: d.observacoes || '',
  };
}

app.get('/api/orcamentos', (req, res) => res.json(q('SELECT * FROM orcamentos ORDER BY id DESC').map(comItens)));
app.post('/api/orcamentos', (req, res) => {
  const novo = inserir('orcamentos', { ...dadosOrcamento(req.body), numero: proximoNumero('orcamentos'), status: 'rascunho' });
  res.status(201).json(comItens(q1('SELECT * FROM orcamentos WHERE id = ?', novo)));
});
app.put('/api/orcamentos/:id', (req, res) => {
  const d = req.body.itens ? dadosOrcamento(req.body) : {};
  if (req.body.status) d.status = req.body.status;
  // cliente_id pode voltar a ser nulo (orçamento para quem ainda não é cliente)
  if (req.body.itens && !d.cliente_id) run('UPDATE orcamentos SET cliente_id = NULL WHERE id = ?', id(req));
  atualizar('orcamentos', id(req), d);
  res.json(comItens(q1('SELECT * FROM orcamentos WHERE id = ?', id(req))));
});
app.delete('/api/orcamentos/:id', (req, res) => {
  run('DELETE FROM orcamentos WHERE id = ?', id(req));
  res.json({ ok: true });
});
app.get('/api/orcamentos/:id/pdf', (req, res) => {
  const o = q1('SELECT * FROM orcamentos WHERE id = ?', id(req));
  if (!o) throw erro(404, 'Orçamento não encontrado.');
  pdfOrcamento(res, comItens(o), o.cliente_id ? q1('SELECT * FROM clientes WHERE id = ?', o.cliente_id) : null);
});
// Orçamento aprovado vira cobrança em um clique.
app.post('/api/orcamentos/:id/aprovar', (req, res) => {
  const o = q1('SELECT * FROM orcamentos WHERE id = ?', id(req));
  if (!o) throw erro(404, 'Orçamento não encontrado.');
  if (!o.cliente_id) throw erro(400, 'Vincule o orçamento a um cliente cadastrado antes de aprovar (edite o orçamento e escolha o cliente).');
  const itens = JSON.parse(o.itens || '[]');
  const novo = inserir('cobrancas', {
    cliente_id: o.cliente_id, servico_id: itens[0]?.servico_id || null,
    descricao: `${itens[0]?.nome || 'Serviços'}${itens.length > 1 ? ` e mais ${itens.length - 1}` : ''} (orçamento nº ${o.numero})`,
    valor: o.total, vencimento: req.body.vencimento || maisDias(hoje(), 7), competencia: hoje().slice(0, 7), forma: 'pix', status: 'aberta', emitir_nfse: 1,
  });
  atualizar('orcamentos', o.id, { status: 'aprovado' });
  registrar(o.cliente_id, 'orcamento', `Orçamento nº ${o.numero} aprovado: ${brl(o.total)}`);
  res.json({ cobranca: cobranca(novo) });
});

app.get('/api/recibos', (req, res) => res.json(q('SELECT * FROM recibos ORDER BY id DESC')));
app.post('/api/recibos', (req, res) => {
  const d = req.body;
  if (d.cobranca_id) return res.status(201).json(reciboDaCobranca(Number(d.cobranca_id)));
  if (!(Number(d.valor) > 0)) throw erro(400, 'Informe o valor do recibo.');
  const cl = d.cliente_id ? q1('SELECT * FROM clientes WHERE id = ?', Number(d.cliente_id)) : null;
  if (!cl && !d.pagador_nome) throw erro(400, 'Informe quem pagou.');
  const novo = inserir('recibos', {
    numero: proximoNumero('recibos'), cliente_id: cl?.id, pagador_nome: cl?.nome || d.pagador_nome, pagador_doc: cl?.documento || d.pagador_doc,
    valor: Number(d.valor), referente: d.referente, data: d.data || hoje(), forma: d.forma,
  });
  res.status(201).json(q1('SELECT * FROM recibos WHERE id = ?', novo));
});
app.delete('/api/recibos/:id', (req, res) => {
  run('DELETE FROM recibos WHERE id = ?', id(req));
  res.json({ ok: true });
});
app.get('/api/recibos/:id/pdf', (req, res) => {
  const r = q1('SELECT * FROM recibos WHERE id = ?', id(req));
  if (!r) throw erro(404, 'Recibo não encontrado.');
  pdfRecibo(res, r);
});

// ------------------------------------------------------------------ Minha empresa, certificado e demonstração
const estadoEmpresa = () => {
  const empresa = getConfig('empresa');
  return {
    empresa,
    fiscal: fiscalConfig(),
    certificado: certificadoInfo(),
    sugestoes: sugestoesPorCnae(empresa.cnaes),
    segmentos: Object.entries(SEGMENTOS).map(([chave, s]) => ({ chave, nome: s.nome })),
    demo: !!getConfig('demo').ativo,
  };
};

app.get('/api/empresa', (req, res) => res.json(estadoEmpresa()));
app.put('/api/empresa', (req, res) => {
  if (req.body.empresa) setConfig('empresa', { ...getConfig('empresa'), ...req.body.empresa });
  if (req.body.fiscal) {
    const f = { ...getConfig('fiscal'), ...req.body.fiscal };
    f.ambiente = 'simulacao'; // único ambiente disponível nesta versão
    f.proximo_numero = Math.max(1, Number(f.proximo_numero) || 1);
    f.aliquota_iss = Math.min(5, Math.max(0, Number(f.aliquota_iss) || 0));
    if (f.ctribnac_padrao && !codigoInfo(f.ctribnac_padrao) && !/^\d{6}$/.test(f.ctribnac_padrao)) throw erro(400, 'Código de tributação padrão inválido.');
    setConfig('fiscal', f);
  }
  res.json(estadoEmpresa());
});

app.post('/api/certificado', async (req, res) => {
  const { arquivo, senha, nome } = req.body;
  if (!arquivo) throw erro(400, 'Selecione o arquivo do certificado (.pfx ou .p12).');
  const info = await python('certificado.info', { pfx: arquivo, senha: senha || '' });
  if (!info.tem_chave_privada) throw erro(400, 'O arquivo não contém a chave privada. Exporte o certificado A1 completo (.pfx).');
  guardarCertificado(info, arquivo, senha || '', nome);
  const cnpjEmpresa = soDigitos(getConfig('empresa').cnpj);
  const aviso = info.documento && cnpjEmpresa && info.documento !== cnpjEmpresa
    ? 'O CNPJ do certificado é diferente do CNPJ cadastrado em "Minha empresa". Confira antes de emitir notas.'
    : null;
  res.json({ certificado: certificadoInfo(), aviso });
});

app.delete('/api/certificado', (req, res) => {
  run("DELETE FROM config WHERE chave = 'certificado'");
  res.json({ ok: true });
});

app.post('/api/demo/limpar', (req, res) => {
  if (!getConfig('demo').ativo) throw erro(400, 'Os dados de demonstração já foram removidos.');
  limparDemo();
  res.json(estadoEmpresa());
});

// ------------------------------------------------------------------ Interface e erros
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

const dist = path.join(raiz, 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  app.use((req, res) => res.status(200).type('text/plain').send('Interface ainda não compilada. Rode: npm run build'));
}

// eslint-disable-next-line no-unused-vars
app.use((e, req, res, next) => {
  const status = e.status || (String(e.message).includes('constraint') ? 400 : 500);
  if (status >= 500) console.error(e);
  const msg = String(e.message).includes('FOREIGN KEY') ? 'Registro vinculado não encontrado (cliente ou serviço).' : e.message;
  res.status(status).json({ erro: msg || 'Erro inesperado.' });
});

const porta = Number(process.env.PORT) || 3210;
// Escuta só na própria máquina: os dados financeiros não ficam expostos na rede.
// No Express 5 este retorno também é chamado quando a porta não abre, com o erro.
app.listen(porta, '127.0.0.1', (falha) => {
  if (!falha) return console.log(`Finax Vision no ar: http://localhost:${porta}`);
  if (falha.code === 'EADDRINUSE') {
    console.error(`O Finax Vision já está aberto: http://localhost:${porta}`);
    console.error(`(a porta ${porta} está em uso; feche a outra janela do servidor antes de iniciar de novo)`);
  } else {
    console.error(`Não foi possível iniciar o servidor: ${falha.message}`);
  }
  process.exit(1);
});

export { CAMPOS };
