// Cofre: guarda o certificado digital (.pfx) e a senha cifrados em disco (AES-256-GCM).
// A chave fica em dados/segredo.key, fora do banco. Quem copiar só o banco não abre o certificado.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pastaDados, getConfig, setConfig } from './db.js';

const arquivoChave = path.join(pastaDados, 'segredo.key');

function chave() {
  if (!fs.existsSync(arquivoChave)) fs.writeFileSync(arquivoChave, crypto.randomBytes(32), { mode: 0o600 });
  return fs.readFileSync(arquivoChave);
}

export function cifrar(conteudo) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', chave(), iv);
  const corpo = Buffer.concat([c.update(Buffer.isBuffer(conteudo) ? conteudo : Buffer.from(String(conteudo), 'utf8')), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corpo]).toString('base64');
}

export function decifrar(texto) {
  const b = Buffer.from(texto, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', chave(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}

// Dados públicos do certificado (sem o arquivo nem a senha) + contagem de dias.
export function certificadoInfo() {
  const c = getConfig('certificado', null);
  if (!c || !c.valido_ate) return null;
  const dias = Math.floor((new Date(c.valido_ate).getTime() - Date.now()) / 86400000);
  const total = Math.max(1, Math.round((new Date(c.valido_ate) - new Date(c.valido_de)) / 86400000));
  const { pfx_cifrado, senha_cifrada, ...publico } = c;
  return {
    ...publico,
    dias_restantes: dias,
    dias_totais: total,
    situacao: dias < 0 ? 'vencido' : dias <= 30 ? 'critico' : dias <= 60 ? 'atencao' : 'ok',
  };
}

export function guardarCertificado(info, pfxBase64, senha, nomeArquivo) {
  setConfig('certificado', {
    ...info,
    nome_arquivo: nomeArquivo || 'certificado.pfx',
    importado_em: new Date().toISOString(),
    pfx_cifrado: cifrar(Buffer.from(pfxBase64, 'base64')),
    senha_cifrada: cifrar(senha),
  });
}

// Usado pela transmissão de NFS-e (próxima fase): devolve o .pfx e a senha em claro, só em memória.
export function abrirCertificado() {
  const c = getConfig('certificado', null);
  if (!c?.pfx_cifrado) return null;
  return { pfx: decifrar(c.pfx_cifrado).toString('base64'), senha: decifrar(c.senha_cifrada).toString('utf8') };
}
