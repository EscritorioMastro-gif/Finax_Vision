// Cliente da API do Finax Vision.
// Cada chamada avisa a tela (evento "finaxvision:rede") quantas requisições estão em andamento,
// o que alimenta a barra de progresso do topo.
let pendentes = 0;
const avisarRede = () => window.dispatchEvent(new CustomEvent('finaxvision:rede', { detail: pendentes }));

async function pedir(metodo, url, corpo) {
  pendentes += 1;
  avisarRede();
  try {
    let resposta;
    try {
      resposta = await fetch(`/api${url}`, {
        method: metodo,
        headers: corpo !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      });
    } catch {
      throw new Error('Sem conexão com o servidor do Finax Vision. Verifique se ele está em execução.');
    }
    const dados = await resposta.json().catch(() => null);
    if (!resposta.ok) throw new Error(dados?.erro || `Erro ${resposta.status}`);
    return dados;
  } finally {
    pendentes -= 1;
    avisarRede();
  }
}

export const api = {
  get: (url) => pedir('GET', url),
  post: (url, corpo = {}) => pedir('POST', url, corpo),
  put: (url, corpo = {}) => pedir('PUT', url, corpo),
  del: (url) => pedir('DELETE', url),
};
