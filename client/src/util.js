// Formatação e datas (tudo em pt-BR, datas como AAAA-MM-DD).
const pad = (n) => String(n).padStart(2, '0');
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export const brl = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);
export const num = (v, casas = 0) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(Number(v) || 0);

// Valores compactos para eixos e cartões: R$ 950, R$ 12,5 mil, R$ 1,2 mi
export function brlCurto(v) {
  const n = Number(v) || 0;
  const a = Math.abs(n);
  if (a >= 1e6) return `R$ ${num(n / 1e6, a % 1e6 === 0 ? 0 : 1)} mi`;
  if (a >= 1e4) return `R$ ${num(n / 1e3, a % 1e3 === 0 ? 0 : 1)} mil`;
  return `R$ ${num(n)}`;
}

export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hojeISO = () => iso(new Date());
export const mesAtual = () => hojeISO().slice(0, 7);
export const somaMes = (mes, delta) => {
  const [a, m] = mes.split('-').map(Number);
  return iso(new Date(a, m - 1 + delta, 1)).slice(0, 7);
};
export const somaDias = (data, dias) => {
  const [a, m, d] = data.split('-').map(Number);
  return iso(new Date(a, m - 1, d + dias));
};
export const nomeMes = (mes, comAno = true) => `${MESES[Number(mes.slice(5, 7)) - 1]}${comAno ? ` de ${mes.slice(0, 4)}` : ''}`;
export const mesCurto = (mes) => MESES_CURTOS[Number(mes.slice(5, 7)) - 1];
export const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '-');
export const dataCurta = (d) => (d ? `${Number(String(d).slice(8, 10))} ${MESES_CURTOS[Number(String(d).slice(5, 7)) - 1]}` : '-');
export const hora = (d) => (d && d.length > 10 ? d.slice(11, 16) : '');
export const maiuscula = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

export function diaRelativo(data) {
  const h = hojeISO();
  const d = String(data).slice(0, 10);
  if (d === h) return 'Hoje';
  if (d === somaDias(h, 1)) return 'Amanhã';
  if (d === somaDias(h, -1)) return 'Ontem';
  const [a, m, dia] = d.split('-').map(Number);
  return `${DIAS_SEMANA[new Date(a, m - 1, dia).getDay()]}, ${dataCurta(d)}`;
}

export const soDigitos = (s) => String(s || '').replace(/\D/g, '');

export function mascaraDoc(v) {
  const d = soDigitos(v).slice(0, 14);
  if (d.length <= 11) {
    return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join('.') + (d.length > 9 ? `-${d.slice(9)}` : '');
  }
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}${d.length > 12 ? `-${d.slice(12)}` : ''}`;
}

export function mascaraFone(v) {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d;
  const meio = d.length > 10 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, meio)}${d.length > meio ? `-${d.slice(meio)}` : ''}`;
}

export const mascaraCodigo = (c) => (c && c.length === 6 ? `${c.slice(0, 2)}.${c.slice(2, 4)}.${c.slice(4)}` : c || '');
export const mascaraCnae = (c) => (c && c.length === 7 ? `${c.slice(0, 4)}-${c.slice(4, 5)}/${c.slice(5)}` : c || '');

export const iniciais = (nome) =>
  String(nome || '?')
    .split(/\s+/)
    .filter((p) => p.length > 2 || /^[A-Z]/.test(p))
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const a = document.createElement('textarea');
    a.value = texto;
    document.body.appendChild(a);
    a.select();
    const ok = document.execCommand('copy');
    a.remove();
    return ok;
  }
}

export const FORMAS = [
  { valor: 'pix', nome: 'Pix' },
  { valor: 'boleto', nome: 'Boleto' },
  { valor: 'transferencia', nome: 'Transferência' },
  { valor: 'dinheiro', nome: 'Dinheiro' },
  { valor: 'cartao', nome: 'Cartão' },
];
export const nomeForma = (f) => FORMAS.find((x) => x.valor === f)?.nome || f || '-';
