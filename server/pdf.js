// PDFs de orçamento e recibo.
import PDFDocument from 'pdfkit';
import { getConfig } from './db.js';
import { brl, dataBR, soDigitos, nomeMes } from './regras.js';

const COR = { tinta: '#18181B', suave: '#64748B', linha: '#E2E8F0', marca: '#2563EB', fundo: '#FAFAFA' };
const ESQ = 50;
const DIR = 545;

export function formatarDoc(d) {
  const s = soDigitos(d);
  if (s.length === 14) return s.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  if (s.length === 11) return s.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  return d || '';
}

// ------------------------------------------------------------ valor por extenso
const U = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

function ate999(n) {
  if (n === 100) return 'cem';
  const partes = [];
  if (n >= 100) partes.push(C[Math.floor(n / 100)]);
  const r = n % 100;
  if (r >= 20) partes.push(D[Math.floor(r / 10)] + (r % 10 ? ` e ${U[r % 10]}` : ''));
  else if (r > 0) partes.push(U[r]);
  return partes.join(' e ');
}

function inteiro(n) {
  if (n === 0) return 'zero';
  const grupos = [
    [Math.floor(n / 1e6), (v) => `${ate999(v)} ${v === 1 ? 'milhão' : 'milhões'}`],
    [Math.floor((n % 1e6) / 1e3), (v) => (v === 1 ? 'mil' : `${ate999(v)} mil`)],
    [n % 1e3, (v) => ate999(v)],
  ].filter(([v]) => v > 0);
  return grupos
    .map(([v, f], i) => {
      if (i === 0) return f(v);
      const ultimo = i === grupos.length - 1;
      return (ultimo && (v < 100 || v % 100 === 0) ? ' e ' : ' ') + f(v);
    })
    .join('');
}

export function extenso(valor) {
  const centavosTotais = Math.round((Number(valor) || 0) * 100);
  const reais = Math.floor(centavosTotais / 100);
  const centavos = centavosTotais % 100;
  const partes = [];
  if (reais) partes.push(`${inteiro(reais)} ${reais === 1 ? 'real' : reais % 1e6 === 0 ? 'de reais' : 'reais'}`);
  if (centavos) partes.push(`${inteiro(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`);
  return partes.join(' e ') || 'zero real';
}

// ------------------------------------------------------------ base dos documentos
function novo(res, arquivo, titulo) {
  const doc = new PDFDocument({ size: 'A4', margin: ESQ, info: { Title: titulo, Creator: 'Finax Vision' } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${arquivo}"`);
  doc.pipe(res);
  return doc;
}

function cabecalho(doc, empresa, titulo, numero, data) {
  const nome = empresa.fantasia || empresa.razao_social || 'Minha empresa';
  doc.rect(0, 0, 595.28, 8).fill(COR.marca);
  doc.fillColor(COR.tinta).font('Helvetica-Bold').fontSize(17).text(nome, ESQ, 42, { width: 290 });
  const linhas = [
    empresa.razao_social && empresa.razao_social !== nome ? empresa.razao_social : null,
    empresa.cnpj ? `CNPJ ${formatarDoc(empresa.cnpj)}` : null,
    [[empresa.endereco, empresa.numero].filter(Boolean).join(', '), empresa.bairro].filter(Boolean).join(' - '),
    [empresa.cidade, empresa.uf].filter(Boolean).join(' / '),
    [empresa.telefone, empresa.email].filter(Boolean).join('   '),
  ].filter(Boolean);
  doc.font('Helvetica').fontSize(8.5).fillColor(COR.suave);
  doc.moveDown(0.25);
  linhas.forEach((l) => doc.text(l, { width: 290 }));
  const fimEsquerda = doc.y;
  doc.font('Helvetica-Bold').fontSize(20).fillColor(COR.marca).text(titulo, 345, 42, { width: 200, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(11).fillColor(COR.tinta).text(`Nº ${String(numero).padStart(4, '0')}`, 345, 68, { width: 200, align: 'right' });
  doc.font('Helvetica').fontSize(9).fillColor(COR.suave).text(dataBR(data), 345, 84, { width: 200, align: 'right' });
  const y = Math.max(fimEsquerda, 100) + 14;
  doc.moveTo(ESQ, y).lineTo(DIR, y).lineWidth(0.7).strokeColor(COR.linha).stroke();
  return y + 20;
}

const rotulo = (doc, texto, x, y, opcoes = {}) =>
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COR.suave).text(texto.toUpperCase(), x, y, { characterSpacing: 0.6, ...opcoes });

function rodape(doc) {
  // Escreve abaixo da margem inferior sem deixar o pdfkit abrir uma página nova.
  const margem = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;
  doc.font('Helvetica').fontSize(7.5).fillColor(COR.suave).text('Documento gerado pelo Finax Vision', ESQ, 800, { width: DIR - ESQ, align: 'center', lineBreak: false });
  doc.page.margins.bottom = margem;
}

// ------------------------------------------------------------ orçamento
export function pdfOrcamento(res, o, cliente) {
  const empresa = getConfig('empresa');
  const doc = novo(res, `orcamento-${String(o.numero).padStart(4, '0')}.pdf`, `Orçamento ${o.numero}`);
  let y = cabecalho(doc, empresa, 'ORÇAMENTO', o.numero, o.criado_em);

  rotulo(doc, 'Cliente', ESQ, y);
  rotulo(doc, 'Válido até', 400, y, { width: 145, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(12).fillColor(COR.tinta).text(cliente?.nome || o.cliente_nome || 'Cliente', ESQ, y + 13, { width: 330 });
  const contato = [cliente?.documento ? formatarDoc(cliente.documento) : null, cliente?.email, cliente?.telefone].filter(Boolean).join('   ');
  if (contato) doc.font('Helvetica').fontSize(9).fillColor(COR.suave).text(contato, ESQ, doc.y + 2, { width: 330 });
  const fimCliente = doc.y;
  doc.font('Helvetica-Bold').fontSize(12).fillColor(COR.tinta).text(o.validade ? dataBR(o.validade) : '-', 400, y + 13, { width: 145, align: 'right' });
  y = Math.max(fimCliente, y + 30) + 22;

  // tabela de itens
  const col = { desc: ESQ + 10, qtd: 330, unit: 380, total: 460 };
  const cabecalhoTabela = () => {
    doc.rect(ESQ, y, DIR - ESQ, 22).fill(COR.fundo);
    rotulo(doc, 'Serviço', col.desc, y + 8);
    rotulo(doc, 'Qtd', col.qtd, y + 8, { width: 40, align: 'right' });
    rotulo(doc, 'Unitário', col.unit, y + 8, { width: 70, align: 'right' });
    rotulo(doc, 'Total', col.total, y + 8, { width: 75, align: 'right' });
    y += 30;
  };
  cabecalhoTabela();

  const itens = Array.isArray(o.itens) ? o.itens : [];
  let subtotal = 0;
  for (const it of itens) {
    const qtd = Number(it.qtd) || 0;
    const preco = Number(it.preco) || 0;
    const total = qtd * preco;
    subtotal += total;
    doc.font('Helvetica-Bold').fontSize(10);
    const hNome = doc.heightOfString(it.nome || 'Serviço', { width: 255 });
    doc.font('Helvetica').fontSize(8.5);
    const hDesc = it.descricao ? doc.heightOfString(it.descricao, { width: 255 }) + 2 : 0;
    const altura = hNome + hDesc + 14;
    if (y + altura > 730) {
      rodape(doc);
      doc.addPage();
      y = 60;
      cabecalhoTabela();
    }
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COR.tinta).text(it.nome || 'Serviço', col.desc, y, { width: 255 });
    if (it.descricao) doc.font('Helvetica').fontSize(8.5).fillColor(COR.suave).text(it.descricao, col.desc, y + hNome + 2, { width: 255 });
    doc.font('Helvetica').fontSize(10).fillColor(COR.tinta);
    doc.text(String(qtd).replace('.', ','), col.qtd, y, { width: 40, align: 'right' });
    doc.text(brl(preco), col.unit, y, { width: 70, align: 'right' });
    doc.font('Helvetica-Bold').text(brl(total), col.total, y, { width: 75, align: 'right' });
    y += altura;
    doc.moveTo(ESQ, y - 7).lineTo(DIR, y - 7).lineWidth(0.5).strokeColor(COR.linha).stroke();
  }

  // totais
  if (y > 660) {
    rodape(doc);
    doc.addPage();
    y = 60;
  }
  y += 8;
  const desconto = Number(o.desconto) || 0;
  const linhaTotal = (nome, valor, forte) => {
    doc.font(forte ? 'Helvetica-Bold' : 'Helvetica').fontSize(forte ? 13 : 10).fillColor(forte ? COR.tinta : COR.suave);
    doc.text(nome, 330, y, { width: 120, align: 'right' });
    doc.fillColor(COR.tinta).text(valor, 455, y, { width: 80, align: 'right' });
    y += forte ? 24 : 17;
  };
  linhaTotal('Subtotal', brl(subtotal));
  if (desconto > 0) linhaTotal('Desconto', `- ${brl(desconto)}`);
  y += 4;
  doc.rect(330, y - 6, DIR - 330, 30).fill(COR.fundo);
  y += 2;
  linhaTotal('Total', brl(Math.max(0, subtotal - desconto)), true);

  if (o.observacoes) {
    y += 14;
    rotulo(doc, 'Observações', ESQ, y);
    doc.font('Helvetica').fontSize(9.5).fillColor(COR.tinta).text(o.observacoes, ESQ, y + 13, { width: DIR - ESQ, lineGap: 2 });
  }
  rodape(doc);
  doc.end();
}

// ------------------------------------------------------------ recibo
export function pdfRecibo(res, r) {
  const empresa = getConfig('empresa');
  const nomeEmpresa = empresa.razao_social || empresa.fantasia || 'Minha empresa';
  const doc = novo(res, `recibo-${String(r.numero).padStart(4, '0')}.pdf`, `Recibo ${r.numero}`);
  let y = cabecalho(doc, empresa, 'RECIBO', r.numero, r.data);

  doc.rect(ESQ, y, DIR - ESQ, 62).fill(COR.fundo);
  rotulo(doc, 'Valor recebido', ESQ + 18, y + 14);
  doc.font('Helvetica-Bold').fontSize(24).fillColor(COR.tinta).text(brl(r.valor), ESQ + 18, y + 27);
  if (r.forma) {
    rotulo(doc, 'Forma', 380, y + 14, { width: 147, align: 'right' });
    doc.font('Helvetica-Bold').fontSize(12).fillColor(COR.tinta).text(String(r.forma).toUpperCase(), 380, y + 31, { width: 147, align: 'right' });
  }
  y += 92;

  const doc2 = soDigitos(r.pagador_doc);
  const identificacao = doc2 ? `, ${doc2.length === 14 ? 'CNPJ' : 'CPF'} nº ${formatarDoc(doc2)}` : '';
  const texto =
    `Recebemos de ${r.pagador_nome || 'pagador não informado'}${identificacao}, a importância de ` +
    `${brl(r.valor)} (${extenso(r.valor)}), referente a ${r.referente || 'serviços prestados'}.`;
  doc.font('Helvetica').fontSize(12).fillColor(COR.tinta).text(texto, ESQ, y, { width: DIR - ESQ, align: 'justify', lineGap: 5 });
  doc.moveDown(0.9);
  doc.text('Para maior clareza, firmamos o presente recibo, dando plena quitação pelo valor recebido.', { width: DIR - ESQ, align: 'justify', lineGap: 5 });

  const [a, m, d] = String(r.data || '').slice(0, 10).split('-');
  const local = empresa.cidade ? `${empresa.cidade}, ` : '';
  doc.moveDown(2.2);
  doc.text(`${local}${Number(d)} de ${nomeMes(`${a}-${m}`)} de ${a}.`, { width: DIR - ESQ, align: 'right' });

  y = doc.y + 80;
  doc.moveTo(170, y).lineTo(425, y).lineWidth(0.8).strokeColor(COR.tinta).stroke();
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(COR.tinta).text(nomeEmpresa, ESQ, y + 9, { width: DIR - ESQ, align: 'center' });
  if (empresa.cnpj) doc.font('Helvetica').fontSize(9).fillColor(COR.suave).text(`CNPJ ${formatarDoc(empresa.cnpj)}`, { width: DIR - ESQ, align: 'center' });
  rodape(doc);
  doc.end();
}
