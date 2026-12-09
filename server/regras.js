// Regras de negócio: cobranças recorrentes, situação dos clientes, painel e fluxo de caixa.
import { q, q1, run, atualizar, hoje, maisDias, mesDe, diaDoMes, ultimoDia, getConfig, registrar } from './db.js';
import { pixDaCobranca } from './pix.js';

export const brl = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0).replace(/ /g, ' ');
export const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
export const soDigitos = (s) => String(s || '').replace(/\D/g, '');
export const erro = (status, msg) => Object.assign(new Error(msg), { status });
const soma = (sql, ...p) => q1(sql, ...p)?.v || 0;
const centavos = (v) => Math.round(v * 100) / 100;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeMes = (mes) => MESES[Number(mes.slice(5, 7)) - 1];

// ------------------------------------------------------------------ Cobranças
const SQL_COBRANCAS = `
SELECT c.*, cl.nome AS cliente_nome, cl.telefone AS cliente_telefone, cl.email AS cliente_email,
  cl.documento AS cliente_documento, cl.contato AS cliente_contato,
  CASE WHEN c.status = 'aberta' AND c.vencimento < ?1 THEN 'atrasada' ELSE c.status END AS situacao,
  CASE WHEN c.status = 'aberta' AND c.vencimento < ?1
       THEN CAST(julianday(?1) - julianday(c.vencimento) AS INTEGER) ELSE 0 END AS dias_atraso,
  n.numero AS nota_numero, n.status AS nota_status
FROM cobrancas c
JOIN clientes cl ON cl.id = c.cliente_id
LEFT JOIN notas n ON n.id = c.nota_id`;

export function listarCobrancas(f = {}) {
  const cond = [];
  const p = [hoje()];
  const e = (sql, v) => {
    p.push(v);
    cond.push(sql.replace('?', `?${p.length}`));
  };
  if (f.id) e('c.id = ?', Number(f.id));
  if (f.mes) e('substr(c.vencimento, 1, 7) = ?', f.mes);
  if (f.cliente_id) e('c.cliente_id = ?', Number(f.cliente_id));
  if (f.situacao === 'atrasada') cond.push("c.status = 'aberta' AND c.vencimento < ?1");
  if (f.situacao === 'aberta') cond.push("c.status = 'aberta'");
  return q(`${SQL_COBRANCAS} ${cond.length ? `WHERE ${cond.join(' AND ')}` : ''} ORDER BY c.vencimento, cl.nome COLLATE NOCASE`, ...p);
}

export const cobranca = (id) => listarCobrancas({ id })[0];

// Gera, de uma vez, as cobranças do mês para todas as recorrências ativas.
// É seguro rodar de novo: quem já tem cobrança naquela competência é pulado.
export function gerarCobrancas(competencia) {
  if (!/^\d{4}-\d{2}$/.test(competencia || '')) throw erro(400, 'Competência inválida.');
  const inicioMes = `${competencia}-01`;
  const fimMes = diaDoMes(competencia, ultimoDia(competencia));
  const assinaturas = q(
    `SELECT a.*, s.nome AS servico_nome FROM assinaturas a
     JOIN clientes cl ON cl.id = a.cliente_id AND cl.ativo = 1
     LEFT JOIN servicos s ON s.id = a.servico_id
     WHERE a.ativo = 1 AND (a.inicio IS NULL OR a.inicio <= ?) AND (a.fim IS NULL OR a.fim >= ?)`,
    fimMes, inicioMes,
  );
  let criadas = 0;
  let existentes = 0;
  let total = 0;
  const rotulo = `${competencia.slice(5, 7)}/${competencia.slice(0, 4)}`;
  for (const a of assinaturas) {
    if (q1('SELECT id FROM cobrancas WHERE assinatura_id = ? AND competencia = ?', a.id, competencia)) {
      existentes++;
      continue;
    }
    run(
      `INSERT INTO cobrancas (cliente_id, assinatura_id, servico_id, descricao, valor, vencimento, competencia, forma, emitir_nfse)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      a.cliente_id, a.id, a.servico_id, `${a.descricao || a.servico_nome || 'Mensalidade'} - ${rotulo}`,
      a.valor, diaDoMes(competencia, a.dia_vencimento || 10), competencia, a.forma || 'pix', a.emitir_nfse ? 1 : 0,
    );
    criadas++;
    total += a.valor;
  }
  return { criadas, existentes, total, competencia };
}

export function baixarCobranca(id, dados = {}) {
  const c = q1('SELECT * FROM cobrancas WHERE id = ?', id);
  if (!c) throw erro(404, 'Cobrança não encontrada.');
  if (c.status === 'cancelada') throw erro(400, 'Esta cobrança está cancelada.');
  const valor = Number(dados.valor_pago) > 0 ? Number(dados.valor_pago) : c.valor;
  atualizar('cobrancas', id, { status: 'paga', pago_em: dados.pago_em || hoje(), valor_pago: valor, forma: dados.forma || c.forma });
  registrar(c.cliente_id, 'pagamento', `Pagamento de ${brl(valor)} recebido: ${c.descricao}`);
  return cobranca(id);
}

// ------------------------------------------------------------------ Mensagens
export function modeloSugerido(c) {
  if (c.situacao === 'paga') return 'agradecimento';
  if (c.situacao === 'atrasada') return 'atraso';
  return c.vencimento === hoje() ? 'vencimento' : 'lembrete';
}

export function montarMensagem(c, modelo) {
  const empresa = getConfig('empresa');
  const pix = c.situacao === 'paga' ? '' : pixDaCobranca(c, empresa) || '';
  const variaveis = {
    cliente: c.cliente_nome,
    contato: String(c.cliente_contato || c.cliente_nome || '').trim(),
    valor: brl(c.valor),
    vencimento: dataBR(c.vencimento),
    descricao: c.descricao || '',
    dias_atraso: String(c.dias_atraso || 0),
    empresa: empresa.fantasia || empresa.razao_social || '',
    pix,
  };
  // Sem chave Pix (ou cobrança já paga), o parágrafo que apresenta o código sai inteiro.
  const base = String(modelo?.texto || '')
    .split(/\n{2,}/)
    .filter((par) => pix || !par.includes('{pix}'))
    .join('\n\n');
  const texto = base
    .replace(/\{(\w+)\}/g, (m, k) => (k in variaveis ? variaveis[k] : m))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const fone = soDigitos(c.cliente_telefone);
  const whats = fone.length >= 10 ? `https://wa.me/${fone.length <= 11 ? `55${fone}` : fone}?text=${encodeURIComponent(texto)}` : null;
  const assunto = encodeURIComponent(`${variaveis.empresa}: ${c.descricao || 'cobrança'}`);
  const email = c.cliente_email ? `mailto:${c.cliente_email}?subject=${assunto}&body=${encodeURIComponent(texto)}` : null;
  return { texto, whatsapp: whats, email, telefone: c.cliente_telefone, email_cliente: c.cliente_email };
}

// Fila de lembretes: tudo que está em atraso ou vence nos próximos 3 dias.
export function filaLembretes() {
  const h = hoje();
  const limite = maisDias(h, 3);
  const modelos = q('SELECT * FROM modelos');
  return listarCobrancas({ situacao: 'aberta' })
    .filter((c) => c.vencimento <= limite)
    .map((c) => {
      const gatilho = modeloSugerido(c);
      const modelo = modelos.find((m) => m.gatilho === gatilho) || modelos[0];
      return { cobranca: c, gatilho, modelo_nome: modelo?.nome || '', ...montarMensagem(c, modelo) };
    });
}

// ------------------------------------------------------------------ Clientes
function nota(pagas, atrasoMedio, abertasAtrasadas) {
  if (!pagas && !abertasAtrasadas) return { score: null, grau: 'Novo' };
  const s = Math.max(0, Math.round(100 - Math.min(40, (atrasoMedio || 0) * 3) - Math.min(45, abertasAtrasadas * 15)));
  return { score: s, grau: s >= 85 ? 'A' : s >= 70 ? 'B' : s >= 50 ? 'C' : 'D' };
}

export function listarClientes() {
  const h = hoje();
  const historico = new Map(
    q(`SELECT cliente_id, COUNT(*) AS pagas,
         AVG(MAX(0, julianday(substr(pago_em, 1, 10)) - julianday(vencimento))) AS atraso_medio
       FROM cobrancas WHERE status = 'paga' AND pago_em IS NOT NULL GROUP BY cliente_id`).map((r) => [r.cliente_id, r]),
  );
  return q(
    `SELECT cl.*,
      (SELECT COALESCE(SUM(valor), 0) FROM assinaturas a WHERE a.cliente_id = cl.id AND a.ativo = 1) AS mensalidade,
      (SELECT COALESCE(SUM(valor), 0) FROM cobrancas c WHERE c.cliente_id = cl.id AND c.status = 'aberta') AS em_aberto,
      (SELECT COUNT(*) FROM cobrancas c WHERE c.cliente_id = cl.id AND c.status = 'aberta' AND c.vencimento < ?1) AS atrasadas,
      (SELECT COALESCE(SUM(valor), 0) FROM cobrancas c WHERE c.cliente_id = cl.id AND c.status = 'aberta' AND c.vencimento < ?1) AS valor_atrasado
     FROM clientes cl ORDER BY cl.nome COLLATE NOCASE`,
    h,
  ).map((c) => {
    const hst = historico.get(c.id);
    return { ...c, ...nota(hst?.pagas || 0, hst?.atraso_medio || 0, c.atrasadas), atraso_medio: Math.round((hst?.atraso_medio || 0) * 10) / 10 };
  });
}

export function resumoCliente(id) {
  const cliente = listarClientes().find((c) => c.id === Number(id));
  if (!cliente) throw erro(404, 'Cliente não encontrado.');
  return {
    cliente,
    cobrancas: listarCobrancas({ cliente_id: id }).reverse().slice(0, 36),
    assinaturas: q('SELECT a.*, s.nome AS servico_nome FROM assinaturas a LEFT JOIN servicos s ON s.id = a.servico_id WHERE a.cliente_id = ? ORDER BY a.ativo DESC, a.id', id),
    notas: q('SELECT id, numero, descricao, valor, status, emitida_em FROM notas WHERE cliente_id = ? ORDER BY id DESC LIMIT 24', id),
    eventos: q('SELECT * FROM eventos WHERE cliente_id = ? ORDER BY inicio DESC LIMIT 20', id),
    atividades: q('SELECT * FROM atividades WHERE cliente_id = ? ORDER BY id DESC LIMIT 40', id),
    total_pago: soma("SELECT SUM(COALESCE(valor_pago, valor)) AS v FROM cobrancas WHERE cliente_id = ? AND status = 'paga'", id),
  };
}

// ------------------------------------------------------------------ Fluxo de caixa
// Regime de caixa: entra no mês em que o dinheiro entrou (pago_em), sai no mês em que saiu.
// Mês atual e futuros ganham também o que ainda está por realizar (previsto).
export function fluxo(meses = 12, projecao = 3) {
  const atual = mesDe(0);
  const recorrentes = q('SELECT descricao, valor, MAX(vencimento) AS ultimo FROM despesas WHERE recorrente = 1 GROUP BY descricao');
  const serie = [];
  let acumulado = 0;
  for (let i = -(meses - 1); i <= projecao; i++) {
    const mes = mesDe(i);
    const futuro = mes > atual;
    const entradas = soma("SELECT SUM(COALESCE(valor_pago, valor)) AS v FROM cobrancas WHERE status = 'paga' AND substr(pago_em, 1, 7) = ?", mes);
    const saidas = soma("SELECT SUM(valor) AS v FROM despesas WHERE status = 'paga' AND substr(pago_em, 1, 7) = ?", mes);
    let entradasPrev = 0;
    let saidasPrev = 0;
    if (mes >= atual) {
      entradasPrev = soma("SELECT SUM(valor) AS v FROM cobrancas WHERE status = 'aberta' AND substr(vencimento, 1, 7) = ?", mes);
      saidasPrev = soma("SELECT SUM(valor) AS v FROM despesas WHERE status = 'aberta' AND substr(vencimento, 1, 7) = ?", mes);
      if (futuro) {
        // Recorrências cujas cobranças ainda não foram geradas e despesas fixas ainda não lançadas.
        entradasPrev += soma(
          `SELECT SUM(a.valor) AS v FROM assinaturas a WHERE a.ativo = 1 AND (a.fim IS NULL OR a.fim >= ?)
           AND NOT EXISTS (SELECT 1 FROM cobrancas c WHERE c.assinatura_id = a.id AND c.competencia = ?)`,
          `${mes}-01`, mes,
        );
        for (const r of recorrentes) {
          if (!q1('SELECT 1 AS x FROM despesas WHERE descricao = ? AND substr(vencimento, 1, 7) = ?', r.descricao, mes)) saidasPrev += r.valor;
        }
      }
    }
    if (!futuro) acumulado = centavos(acumulado + entradas - saidas);
    serie.push({
      mes, futuro, atual: mes === atual,
      entradas: centavos(entradas), saidas: centavos(saidas),
      entradas_prev: centavos(entradasPrev), saidas_prev: centavos(saidasPrev),
      resultado: centavos(entradas - saidas), acumulado: futuro ? null : acumulado,
    });
  }
  const realizados = serie.filter((s) => !s.futuro);
  const entradas = centavos(realizados.reduce((t, s) => t + s.entradas, 0));
  const saidas = centavos(realizados.reduce((t, s) => t + s.saidas, 0));
  const categorias = q(
    "SELECT categoria, SUM(valor) AS total FROM despesas WHERE status = 'paga' AND substr(pago_em, 1, 7) >= ? GROUP BY categoria ORDER BY total DESC",
    mesDe(-(meses - 1)),
  );
  return {
    serie, categorias,
    totais: { entradas, saidas, resultado: centavos(entradas - saidas), margem: entradas ? ((entradas - saidas) / entradas) * 100 : 0 },
  };
}

// ------------------------------------------------------------------ Painel
export function painel(certificado) {
  const h = hoje();
  const mes = h.slice(0, 7);
  const previsto = soma("SELECT SUM(valor) AS v FROM cobrancas WHERE status != 'cancelada' AND substr(vencimento, 1, 7) = ?", mes);
  const recebido = soma("SELECT SUM(COALESCE(valor_pago, valor)) AS v FROM cobrancas WHERE status = 'paga' AND substr(vencimento, 1, 7) = ?", mes);
  const atrasado = q1("SELECT COUNT(*) AS n, COALESCE(SUM(valor), 0) AS total, COUNT(DISTINCT cliente_id) AS clientes FROM cobrancas WHERE status = 'aberta' AND vencimento < ?", h);
  const aPagar = q1("SELECT COUNT(*) AS n, COALESCE(SUM(valor), 0) AS total FROM despesas WHERE status = 'aberta' AND vencimento <= ?", maisDias(h, 7));
  const despVencidas = q1("SELECT COUNT(*) AS n, COALESCE(SUM(valor), 0) AS total FROM despesas WHERE status = 'aberta' AND vencimento < ?", h);
  const despHoje = q1("SELECT COUNT(*) AS n, COALESCE(SUM(valor), 0) AS total FROM despesas WHERE status = 'aberta' AND vencimento = ?", h);
  const recorrencia = q1('SELECT COUNT(*) AS n, COALESCE(SUM(valor), 0) AS total FROM assinaturas WHERE ativo = 1');
  const notasMes = q1("SELECT COUNT(*) AS n, COALESCE(SUM(valor), 0) AS total FROM notas WHERE status != 'cancelada' AND substr(emitida_em, 1, 7) = ?", mes);
  const semCobranca = soma(
    `SELECT COUNT(*) AS v FROM assinaturas a JOIN clientes cl ON cl.id = a.cliente_id AND cl.ativo = 1
     WHERE a.ativo = 1 AND (a.inicio IS NULL OR a.inicio <= ?) AND (a.fim IS NULL OR a.fim >= ?)
     AND NOT EXISTS (SELECT 1 FROM cobrancas c WHERE c.assinatura_id = a.id AND c.competencia = ?)`,
    diaDoMes(mes, 31), `${mes}-01`, mes,
  );
  const notasPendentes = soma("SELECT COUNT(*) AS v FROM cobrancas WHERE status = 'paga' AND emitir_nfse = 1 AND nota_id IS NULL");
  const orcAbertos = q1("SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS total FROM orcamentos WHERE status = 'enviado'");
  const eventosHoje = soma('SELECT COUNT(*) AS v FROM eventos WHERE concluido = 0 AND substr(inicio, 1, 10) = ?', h);

  const radar = [];
  const add = (tom, titulo, detalhe, rota, acao) => radar.push({ tom, titulo, detalhe, rota, acao });
  if (certificado?.situacao === 'vencido') add('critico', 'Certificado digital vencido', 'Sem ele não é possível emitir NFS-e. Importe o novo certificado.', '/empresa', 'Importar');
  else if (certificado && certificado.situacao !== 'ok') add(certificado.situacao === 'critico' ? 'critico' : 'alerta', `Certificado vence em ${certificado.dias_restantes} dias`, 'Renove com antecedência para não parar a emissão de notas.', '/empresa', 'Ver');
  else if (!certificado) add('info', 'Certificado digital não importado', 'Importe o A1 da empresa para emitir NFS-e e acompanhar o vencimento.', '/empresa', 'Importar');
  if (atrasado.n) add('critico', `${atrasado.clientes} cliente${atrasado.clientes > 1 ? 's' : ''} em atraso`, `${brl(atrasado.total)} em ${atrasado.n} cobrança${atrasado.n > 1 ? 's' : ''} vencida${atrasado.n > 1 ? 's' : ''}.`, '/receber?f=atrasada', 'Cobrar');
  if (despVencidas.n) add('critico', `${despVencidas.n} conta${despVencidas.n > 1 ? 's' : ''} a pagar vencida${despVencidas.n > 1 ? 's' : ''}`, `${brl(despVencidas.total)} em atraso.`, '/pagar', 'Pagar');
  if (despHoje.n) add('alerta', `${despHoje.n} conta${despHoje.n > 1 ? 's' : ''} vence${despHoje.n > 1 ? 'm' : ''} hoje`, brl(despHoje.total), '/pagar', 'Ver');
  if (semCobranca) add('alerta', `${semCobranca} recorrência${semCobranca > 1 ? 's' : ''} sem cobrança em ${nomeMes(mes)}`, 'Gere as cobranças do mês em lote com um clique.', '/recorrencias', 'Gerar');
  if (notasPendentes) add('info', `${notasPendentes} nota${notasPendentes > 1 ? 's' : ''} aguardando emissão`, 'Clientes que já pagaram e ainda não receberam a NFS-e.', '/notas', 'Emitir');
  if (orcAbertos.n) add('info', `${orcAbertos.n} orçamento${orcAbertos.n > 1 ? 's' : ''} aguardando resposta`, `${brl(orcAbertos.total)} em propostas enviadas.`, '/orcamentos', 'Ver');
  if (eventosHoje) add('info', `${eventosHoje} compromisso${eventosHoje > 1 ? 's' : ''} hoje`, 'Confira a agenda do dia.', '/agenda', 'Abrir');

  return {
    mes,
    hero: { previsto, recebido, percentual: previsto ? Math.round((recebido / previsto) * 100) : 0, em_aberto: Math.max(0, previsto - recebido) },
    atrasado, a_pagar: aPagar, recorrencia, notas_mes: notasMes,
    caixa: {
      entradas: soma("SELECT SUM(COALESCE(valor_pago, valor)) AS v FROM cobrancas WHERE status = 'paga' AND substr(pago_em, 1, 7) = ?", mes),
      saidas: soma("SELECT SUM(valor) AS v FROM despesas WHERE status = 'paga' AND substr(pago_em, 1, 7) = ?", mes),
    },
    radar,
    devedores: q(
      `SELECT cl.id, cl.nome, COUNT(*) AS n, SUM(c.valor) AS total, MIN(c.vencimento) AS desde
       FROM cobrancas c JOIN clientes cl ON cl.id = c.cliente_id
       WHERE c.status = 'aberta' AND c.vencimento < ? GROUP BY cl.id ORDER BY total DESC LIMIT 5`,
      h,
    ),
    proximos: q(
      `SELECT e.*, cl.nome AS cliente_nome FROM eventos e LEFT JOIN clientes cl ON cl.id = e.cliente_id
       WHERE e.concluido = 0 AND substr(e.inicio, 1, 10) >= ? ORDER BY e.inicio LIMIT 6`,
      h,
    ),
    fluxo: fluxo(6, 0).serie,
  };
}
