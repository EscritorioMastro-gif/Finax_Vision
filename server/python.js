// Ponte para as integrações externas, que ficam em Python (integracoes/ponte.py):
// consulta de CNPJ, leitura do certificado digital e geração da DPS da NFS-e.
// O pedido vai em JSON pelo stdin (nunca em argumentos, para a senha do certificado
// não aparecer na lista de processos) e a resposta volta em JSON pelo stdout.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { raiz } from './db.js';

const script = path.join(raiz, 'integracoes', 'ponte.py');

export function python(acao, dados = {}, tempoMs = 25000) {
  return new Promise((resolve, reject) => {
    const falha = (msg, status = 502) => reject(Object.assign(new Error(msg), { status }));
    let proc;
    try {
      proc = spawn(process.env.PYTHON_BIN || 'python', ['-X', 'utf8', script], { windowsHide: true });
    } catch {
      return falha('Python não encontrado. Instale o Python 3 ou defina PYTHON_BIN.');
    }
    let saida = '';
    let erros = '';
    const relogio = setTimeout(() => {
      proc.kill();
      falha('A integração demorou demais para responder.', 504);
    }, tempoMs);
    proc.stdout.setEncoding('utf8');
    proc.stderr.setEncoding('utf8');
    proc.stdout.on('data', (d) => (saida += d));
    proc.stderr.on('data', (d) => (erros += d));
    proc.on('error', () => {
      clearTimeout(relogio);
      falha('Python não encontrado. Instale o Python 3 ou defina PYTHON_BIN.');
    });
    proc.on('close', () => {
      clearTimeout(relogio);
      try {
        const r = JSON.parse(saida);
        if (r.ok) resolve(r.dados);
        else falha(r.erro || 'Falha na integração.', 400);
      } catch {
        falha(`Resposta inválida da integração. ${erros.slice(0, 300)}`);
      }
    });
    proc.stdin.on('error', () => {});
    proc.stdin.end(JSON.stringify({ acao, dados }));
  });
}
