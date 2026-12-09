// Pix "copia e cola" (BR Code estático, padrão EMV do Banco Central) e QR Code.
// Não depende de banco: o pagamento cai direto na chave Pix da empresa.
// A baixa é manual até existir integração bancária (Pix dinâmico com webhook).
import QRCode from 'qrcode';

const campo = (id, v) => `${id}${String(v.length).padStart(2, '0')}${v}`;

const ascii = (s, max) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .-]/g, '')
    .trim()
    .slice(0, max)
    .trim()
    .toUpperCase();

// CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), exigido no fim do BR Code.
export function crc16(texto) {
  let crc = 0xffff;
  for (const b of Buffer.from(texto, 'utf8')) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function normalizarChave(tipo, chave) {
  const c = String(chave || '').trim();
  if (tipo === 'cnpj' || tipo === 'cpf') return c.replace(/\D/g, '');
  if (tipo === 'telefone') {
    const d = c.replace(/\D/g, '');
    return `+${d.startsWith('55') && d.length > 11 ? d : `55${d}`}`;
  }
  if (tipo === 'email') return c.toLowerCase();
  return c;
}

export function pixCopiaECola({ chave, nome, cidade, valor, txid }) {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', chave);
  let p = campo('00', '01') + campo('26', conta) + campo('52', '0000') + campo('53', '986');
  if (Number(valor) > 0) p += campo('54', Number(valor).toFixed(2));
  p += campo('58', 'BR') + campo('59', ascii(nome, 25) || 'RECEBEDOR') + campo('60', ascii(cidade, 15) || 'BRASIL');
  const id = String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  p += `${campo('62', campo('05', id))}6304`;
  return p + crc16(p);
}

export function pixDaCobranca(c, empresa) {
  if (!empresa?.pix_chave) return null;
  return pixCopiaECola({
    chave: normalizarChave(empresa.pix_tipo, empresa.pix_chave),
    nome: empresa.pix_nome || empresa.fantasia || empresa.razao_social,
    cidade: empresa.cidade,
    valor: c.valor,
    txid: `COB${String(c.id).padStart(8, '0')}`,
  });
}

export const qrSvg = (texto) => QRCode.toString(texto, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
