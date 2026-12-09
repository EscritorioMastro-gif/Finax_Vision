// Componentes de interface reutilizados por todas as telas.
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from './api.js';
import { mascaraDoc, mascaraFone, nomeMes, somaMes, mesAtual, maiuscula } from './util.js';

// ------------------------------------------------------------------ ícones
const I = {
  painel: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  clientes: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.8 2.7 2.4 3 5.2" /></>,
  agenda: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  receber: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v9M8.5 13l3.5 3.5 3.5-3.5" /></>,
  pagar: <><circle cx="12" cy="12" r="9" /><path d="M12 16.5v-9M8.5 11l3.5-3.5 3.5 3.5" /></>,
  recorrencia: <><path d="M4 11a8 8 0 0 1 14-4.5L20 8" /><path d="M20 4v4h-4" /><path d="M20 13a8 8 0 0 1-14 4.5L4 16" /><path d="M4 20v-4h4" /></>,
  fluxo: <path d="M5 20V11M10.5 20V4M16 20v-6M2.5 20h19" />,
  notas: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h5" /></>,
  orcamentos: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3" /></>,
  servicos: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.3" /></>,
  mensagens: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12.5h5" /></>,
  empresa: <><path d="M4 21V5l8-2v18M12 9h8v12M2 21h20" /><path d="M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2" /></>,
  busca: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.8-3.8" /></>,
  mais: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  editar: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>,
  lixo: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  baixar: <path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14" />,
  enviar: <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20.5 14v.01M14 20.5v.01M17.5 20.5h3v-3" /></>,
  alerta: <><path d="M12 3l10 17H2z" /><path d="M12 10v4.5M12 17.5v.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5v.01" /></>,
  escudo: <><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" /><path d="M9 12l2.2 2.2L15 10.5" /></>,
  lua: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  sol: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></>,
  esquerda: <path d="M15 5l-7 7 7 7" />,
  direita: <path d="M9 5l7 7-7 7" />,
  relogio: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5.5l3.5 2" /></>,
  raio: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  whatsapp: <><path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 19z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-.8.8c-.9-.4-1.6-1.1-2-2l.8-.8-1-2z" /></>,
  email: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 7l8.5 6.5L20.5 7" /></>,
  copiar: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  pdf: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
  desfazer: <><path d="M4 9h10a6 6 0 0 1 0 12H8" /><path d="M8 5L4 9l4 4" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  codigo: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" />,
  upload: <path d="M12 16V5M7.5 9L12 4.5 16.5 9M5 20h14" />,
  cifrao: <><path d="M12 3v18" /><path d="M16.5 7.5c-.6-1.4-2.2-2.2-4.5-2.2-2.6 0-4.5 1.3-4.5 3.3 0 4.4 9.5 2.2 9.5 6.8 0 2-2 3.4-5 3.4-2.6 0-4.4-1-5-2.6" /></>,
  percent: <><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></>,
  telefone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  pino: <><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.800 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  bandeira: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  lista: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  colunas: <><rect x="3" y="4" width="8" height="16" rx="1.5" /><rect x="13" y="4" width="8" height="16" rx="1.5" /></>,
};

export function Icone({ nome, tam = 18 }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="icone">
      {I[nome] || null}
    </svg>
  );
}

// ------------------------------------------------------------------ navegação por hash
function lerRota() {
  const h = window.location.hash.replace(/^#/, '') || '/painel';
  const [caminho, busca = ''] = h.split('?');
  return { caminho, params: new URLSearchParams(busca) };
}

export function useRota() {
  const [rota, setRota] = useState(lerRota);
  useEffect(() => {
    const f = () => setRota(lerRota());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return rota;
}

export const ir = (caminho) => {
  window.location.hash = caminho;
};

// ------------------------------------------------------------------ dados
export function useDados(url) {
  const [estado, setEstado] = useState({ dados: null, carregando: true, erro: null });
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    if (!url) return undefined;
    let vivo = true;
    api
      .get(url)
      .then((d) => vivo && setEstado({ dados: d, carregando: false, erro: null }))
      .catch((e) => vivo && setEstado((s) => ({ ...s, carregando: false, erro: e.message })));
    return () => {
      vivo = false;
    };
  }, [url, versao]);
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  return { ...estado, recarregar };
}

// ------------------------------------------------------------------ botões e selos
// "carregando" mantém o texto e o foco: troca o ícone por um giro e ignora cliques repetidos.
export function Botao({ variante = '', icone, pequeno, carregando, children, className = '', onClick, ...p }) {
  return (
    <button
      type="button"
      className={`btn ${variante} ${pequeno ? 'pequeno' : ''} ${className}`}
      {...p}
      aria-busy={carregando || undefined}
      aria-disabled={carregando || undefined}
      onClick={carregando ? (e) => e.preventDefault() : onClick}
    >
      {carregando ? <span className="giro" aria-hidden="true" /> : icone && <Icone nome={icone} tam={pequeno ? 15 : 17} />}
      {children != null && <span>{children}</span>}
    </button>
  );
}

export function BotaoIcone({ icone, titulo, tom = '', ...p }) {
  return (
    <button type="button" className={`btn-icone ${tom}`} title={titulo} aria-label={titulo} {...p}>
      <Icone nome={icone} tam={17} />
    </button>
  );
}

export const Selo = ({ tom = 'neutro', icone, children }) => (
  <span className={`selo ${tom}`}>
    {icone && <Icone nome={icone} tam={13} />}
    {children}
  </span>
);

const SITUACOES = {
  paga: ['ok', 'check', 'Paga'],
  aberta: ['neutro', 'relogio', 'Em aberto'],
  atrasada: ['critico', 'alerta', 'Em atraso'],
  cancelada: ['neutro', 'x', 'Cancelada'],
};
export function SeloSituacao({ situacao, dias }) {
  const [tom, icone, nome] = SITUACOES[situacao] || SITUACOES.aberta;
  return (
    <Selo tom={tom} icone={icone}>
      {nome}
      {situacao === 'atrasada' && dias ? ` · ${dias}d` : ''}
    </Selo>
  );
}

// ------------------------------------------------------------------ estrutura de página
// O <h1> aceita foco (tabIndex -1) para receber o leitor de tela e o teclado a cada troca de tela.
export function Cabecalho({ titulo, sub, children }) {
  return (
    <header className="cab">
      <div className="cab-titulo">
        <h1 tabIndex={-1}>{titulo}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="cab-acoes">{children}</div>
    </header>
  );
}

export function Cartao({ titulo, acoes, semPad, className = '', children }) {
  return (
    <section className={`cartao ${semPad ? 'sem-pad' : ''} ${className}`}>
      {(titulo || acoes) && (
        <div className="cartao-cab">
          {titulo ? <h2>{titulo}</h2> : <span />}
          {acoes && <div className="linha">{acoes}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({ rotulo, valor, detalhe, tom = '' }) {
  return (
    <div className={`kpi ${tom}`}>
      <span className="kpi-rotulo">{rotulo}</span>
      <strong className="kpi-valor">{valor}</strong>
      {detalhe && <span className="kpi-det">{detalhe}</span>}
    </div>
  );
}

export function Vazio({ icone = 'info', titulo, texto, children }) {
  return (
    <div className="vazio">
      <span className="vazio-icone">
        <Icone nome={icone} tam={22} />
      </span>
      <strong>{titulo}</strong>
      {texto && <p>{texto}</p>}
      {children}
    </div>
  );
}

// Esqueleto no lugar do conteúdo enquanto os dados chegam ("curto" para gavetas e janelas).
export const Carregando = ({ curto }) => (
  <div className={`esqueleto ${curto ? 'curto' : ''}`} role="status">
    <span className="sr">Carregando...</span>
    <i />
    <i />
    <i />
    {!curto && <i />}
    {!curto && <i />}
  </div>
);

export function Estado({ dados, carregando, erro, recarregar, curto, children }) {
  if (erro) {
    return (
      <Vazio icone="alerta" titulo="Não foi possível carregar" texto={erro}>
        {recarregar && (
          <Botao icone="recorrencia" onClick={recarregar}>
            Tentar de novo
          </Botao>
        )}
      </Vazio>
    );
  }
  if (carregando && !dados) return <Carregando curto={curto} />;
  return children;
}

// Filtros de escolha única: um grupo de botões em que o escolhido fica marcado (aria-pressed).
export function Fichas({ opcoes, valor, onMudar, rotulo = 'Filtro' }) {
  return (
    <div className="fichas" role="group" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.valor} type="button" aria-pressed={valor === o.valor} className={`ficha ${valor === o.valor ? 'ativa' : ''}`} onClick={() => onMudar(o.valor)}>
          {o.icone && <Icone nome={o.icone} tam={15} />}
          {o.nome}
          {o.conta != null && <span className="ficha-conta">{o.conta}</span>}
        </button>
      ))}
    </div>
  );
}

export function NavMes({ mes, onMudar }) {
  return (
    <div className="nav-mes" role="group" aria-label="Mês">
      <BotaoIcone icone="esquerda" titulo="Mês anterior" onClick={() => onMudar(somaMes(mes, -1))} />
      <button type="button" className="nav-mes-nome" onClick={() => onMudar(mesAtual())} title="Voltar para o mês atual" aria-live="polite">
        {maiuscula(nomeMes(mes))}
      </button>
      <BotaoIcone icone="direita" titulo="Próximo mês" onClick={() => onMudar(somaMes(mes, 1))} />
    </div>
  );
}

// Barra fina no topo enquanto há chamada ao servidor demorando (só aparece depois de 250 ms).
export function BarraProgresso() {
  const [ativo, setAtivo] = useState(false);
  useEffect(() => {
    let espera = null;
    const ouvir = (e) => {
      if (e.detail > 0) {
        if (!espera) espera = setTimeout(() => setAtivo(true), 250);
      } else {
        clearTimeout(espera);
        espera = null;
        setAtivo(false);
      }
    };
    window.addEventListener('finaxvision:rede', ouvir);
    return () => {
      clearTimeout(espera);
      window.removeEventListener('finaxvision:rede', ouvir);
    };
  }, []);
  if (!ativo) return null;
  return (
    <div className="barra-progresso" role="progressbar" aria-label="Carregando">
      <i />
    </div>
  );
}

// ------------------------------------------------------------------ modal e gaveta
// Pilha de janelas abertas: só a do topo responde ao teclado (Esc fecha, Tab circula dentro dela).
const pilha = [];
const FOCAVEIS = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const PRIMEIRO_CAMPO = '.modal-corpo input:not([type="hidden"]):not([type="checkbox"]):not([type="file"]):not([disabled]), .modal-corpo select:not([disabled]), .modal-corpo textarea:not([disabled])';
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => pilha[pilha.length - 1]?.tecla(e));
}
export const temJanelaAberta = () => pilha.length > 0;

// Comportamento de janela: foco entra ao abrir, fica preso dentro e volta para onde estava ao fechar.
export function useJanela(onFechar) {
  const ref = useRef(null);
  const fechar = useRef(onFechar);
  fechar.current = onFechar;
  useEffect(() => {
    const no = ref.current;
    const anterior = document.activeElement;
    const visiveis = () => [...no.querySelectorAll(FOCAVEIS)].filter((x) => x.tabIndex >= 0 && x.getClientRects().length);
    const eu = {
      tecla(e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          fechar.current();
          return;
        }
        if (e.key !== 'Tab') return;
        const itens = visiveis();
        const atual = document.activeElement;
        if (!itens.length) e.preventDefault();
        else if (!no.contains(atual) || atual === no) {
          e.preventDefault();
          (e.shiftKey ? itens[itens.length - 1] : itens[0]).focus();
        } else if (e.shiftKey && atual === itens[0]) {
          e.preventDefault();
          itens[itens.length - 1].focus();
        } else if (!e.shiftKey && atual === itens[itens.length - 1]) {
          e.preventDefault();
          itens[0].focus();
        }
      },
    };
    pilha.push(eu);
    // No toque o foco fica na janela (não abre o teclado sem pedir); com mouse e teclado vai ao primeiro campo.
    const toque = window.matchMedia('(pointer: coarse)').matches;
    const alvo = no.querySelector('[data-foco-inicial]') || (!toque && no.querySelector(PRIMEIRO_CAMPO)) || no;
    alvo.focus({ preventScroll: true });
    return () => {
      pilha.splice(pilha.indexOf(eu), 1);
      // volta ao controle que abriu a janela; se ele sumiu (ex.: a linha mudou), fica no conteúdo da tela
      if (anterior && anterior !== document.body && document.contains(anterior)) anterior.focus({ preventScroll: true });
      else if (!pilha.length) document.getElementById('conteudo')?.focus({ preventScroll: true });
    };
  }, []);
  return ref;
}

// Com "onEnviar" a janela vira um <form>: Enter em qualquer campo salva.
export function Modal({ titulo, sub, onFechar, largura = 560, children, rodape, onEnviar }) {
  const ref = useJanela(onFechar);
  const id = useId();
  const Tag = onEnviar ? 'form' : 'div';
  const comoForm = onEnviar
    ? {
        noValidate: true,
        onSubmit: (e) => {
          e.preventDefault();
          if (e.target === e.currentTarget) onEnviar();
        },
        // Enter dentro de uma busca interna (ex.: código de serviço) não deve salvar o formulário.
        onKeyDown: (e) => {
          if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.closest('.busca-campo')) e.preventDefault();
        },
      }
    : {};
  return createPortal(
    <div className="fundo-modal" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <Tag ref={ref} className="modal" style={{ maxWidth: largura }} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} {...comoForm}>
        <header>
          <div>
            <h2 id={id}>{titulo}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <BotaoIcone icone="x" titulo="Fechar" onClick={onFechar} />
        </header>
        <div className="modal-corpo">{children}</div>
        {rodape && <footer>{rodape}</footer>}
      </Tag>
    </div>,
    document.body,
  );
}

export function Gaveta({ onFechar, children, largura = 620, rotulo = 'Detalhes' }) {
  const ref = useJanela(onFechar);
  return createPortal(
    <div className="fundo-modal gaveta-fundo" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <aside ref={ref} className="gaveta" style={{ maxWidth: largura }} role="dialog" aria-modal="true" aria-label={rotulo} tabIndex={-1}>
        {children}
      </aside>
    </div>,
    document.body,
  );
}

// ------------------------------------------------------------------ formulários
export function Campo({ rotulo, dica, erro, obrigatorio, col = 12, bloco, children }) {
  // "bloco" usa <div> em vez de <label>, para campos com vários controles dentro.
  const Tag = bloco ? 'div' : 'label';
  const grupo = bloco && typeof rotulo === 'string' && rotulo.trim() ? { role: 'group', 'aria-label': rotulo } : {};
  return (
    <Tag className="campo" style={{ gridColumn: `span ${col}` }} {...grupo}>
      {rotulo && (
        <span className="rotulo">
          {rotulo}
          {obrigatorio && <span aria-hidden="true"> *</span>}
        </span>
      )}
      {children}
      {erro ? (
        <small className="erro-campo" role="alert">
          {erro}
        </small>
      ) : (
        dica && <small>{dica}</small>
      )}
    </Tag>
  );
}

export function EntradaMoeda({ valor, onMudar, ...p }) {
  const texto = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(valor) || 0);
  // O valor entra pelos centavos (digitar 35000 vira 350,00), então o cursor fica sempre no fim.
  const aoFim = (e) => {
    const el = e.target;
    const n = el.value.length;
    if (el.selectionStart === el.selectionEnd && el.selectionStart !== n) el.setSelectionRange(n, n);
  };
  return (
    <span className="entrada-moeda">
      <span aria-hidden="true">R$</span>
      <input className="entrada" inputMode="numeric" value={texto} onChange={(e) => onMudar(Number(e.target.value.replace(/\D/g, '')) / 100)} onFocus={aoFim} onSelect={aoFim} {...p} />
    </span>
  );
}

// Liga/desliga: é um <label>, então o texto também é área de clique. Não use dentro de outro <label>.
export function Interruptor({ valor, onMudar, children }) {
  return (
    <label className="interruptor">
      <input type="checkbox" role="switch" checked={!!valor} onChange={(e) => onMudar(e.target.checked)} />
      <i aria-hidden="true" />
      <span>{children}</span>
    </label>
  );
}

// "a" leva ao controle os atributos de acessibilidade (obrigatório, inválido).
function entrada(c, v, set, tudo, a) {
  switch (c.tipo) {
    case 'livre':
      return c.render(v, set, tudo);
    case 'moeda':
      return <EntradaMoeda valor={v} onMudar={set} {...a} />;
    case 'select':
      return (
        <select className="entrada" value={v ?? ''} onChange={(e) => set(e.target.value)} {...a}>
          {c.vazio !== undefined && <option value="">{c.vazio}</option>}
          {c.opcoes.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.nome}
            </option>
          ))}
        </select>
      );
    case 'area':
      return <textarea className="entrada" rows={c.linhas || 3} value={v ?? ''} onChange={(e) => set(e.target.value)} placeholder={c.exemplo} {...a} />;
    case 'sim':
      return (
        <Interruptor valor={v} onMudar={(x) => set(x ? 1 : 0)}>
          {c.texto}
        </Interruptor>
      );
    case 'doc':
      return <input className="entrada" inputMode="numeric" value={mascaraDoc(v)} onChange={(e) => set(mascaraDoc(e.target.value))} placeholder={c.exemplo} {...a} />;
    case 'fone':
      return <input className="entrada" inputMode="tel" autoComplete="off" value={mascaraFone(v)} onChange={(e) => set(mascaraFone(e.target.value))} placeholder="(00) 00000-0000" {...a} />;
    default:
      return <input className="entrada" type={c.tipo || 'text'} value={v ?? ''} onChange={(e) => set(e.target.value)} placeholder={c.exemplo} min={c.min} max={c.max} step={c.passo} {...a} />;
  }
}

// Confere os campos obrigatórios antes de ir ao servidor. Devolve { nomeDoCampo: mensagem }.
const semValor = (x) => x == null || (typeof x === 'string' && !x.trim()) || (Array.isArray(x) && !x.length);
export function validarCampos(campos, v) {
  const erros = {};
  for (const c of campos) {
    if (c.quando && !c.quando(v)) continue;
    const x = v[c.nome];
    if (c.obrigatorio) {
      if (c.tipo === 'moeda') {
        if (!(Number(x) > 0)) erros[c.nome] = 'Informe um valor maior que zero.';
      } else if (semValor(x)) {
        erros[c.nome] = c.tipo === 'select' ? 'Escolha uma opção.' : 'Preencha este campo.';
      }
    }
    const proprio = !erros[c.nome] && c.validar?.(x, v);
    if (proprio) erros[c.nome] = proprio;
  }
  return erros;
}

export function Formulario({ campos, valor, onMudar, erros = {} }) {
  return (
    <div className="form-grade">
      {campos
        .filter((c) => !c.quando || c.quando(valor))
        .map((c) => {
          const erro = erros[c.nome];
          const a = { 'aria-required': c.obrigatorio || undefined, 'aria-invalid': erro ? true : undefined };
          return (
            <Campo key={c.nome} bloco={c.tipo === 'livre' || c.tipo === 'sim'} rotulo={c.tipo === 'sim' ? c.rotulo || ' ' : c.rotulo} obrigatorio={c.obrigatorio && c.tipo !== 'sim'} dica={c.dica} erro={erro} col={c.col || 12}>
              {entrada(c, valor[c.nome], (x) => onMudar({ ...valor, [c.nome]: x }), valor, a)}
            </Campo>
          );
        })}
    </div>
  );
}

// Modal com formulário: confere os obrigatórios, salva, mostra erro e fecha.
// "aoMudar(novo, anterior)" permite preencher campos em cascata (ex.: escolher o serviço preenche o valor).
// Fechar pelo X, pelo Esc ou clicando fora pede confirmação se algo foi preenchido; "Cancelar" fecha direto.
export function ModalForm({ titulo, sub, campos, inicial, onSalvar, onFechar, onExcluir, textoSalvar = 'Salvar', largura, antes, aoMudar }) {
  const { confirmar } = useUI();
  const [v, setVBruto] = useState(inicial);
  const base = useRef(JSON.stringify(inicial));
  const corpo = useRef(null);
  const setV = (novo) => setVBruto((anterior) => (aoMudar ? aoMudar(novo, anterior) : novo));
  const [erro, setErro] = useState('');
  const [tentou, setTentou] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const erros = tentou ? validarCampos(campos, v) : {};

  const salvar = async () => {
    if (salvando) return;
    setErro('');
    if (Object.keys(validarCampos(campos, v)).length) {
      setTentou(true);
      // depois que os erros aparecerem, leva o foco ao primeiro campo com problema
      setTimeout(() => corpo.current?.querySelector('.erro-campo')?.closest('.campo')?.querySelector('input, select, textarea, button')?.focus(), 0);
      return;
    }
    setSalvando(true);
    try {
      await onSalvar(v);
      onFechar();
    } catch (e) {
      setErro(e.message);
      setSalvando(false);
    }
  };

  const fecharComCuidado = async () => {
    if (salvando) return;
    if (JSON.stringify(v) === base.current) {
      onFechar();
      return;
    }
    const ok = await confirmar({
      titulo: 'Descartar o que você preencheu?',
      texto: 'As alterações deste formulário ainda não foram salvas.',
      confirmar: 'Descartar',
      cancelar: 'Continuar editando',
      perigo: true,
    });
    if (ok) onFechar();
  };

  return (
    <Modal
      titulo={titulo}
      sub={sub}
      onFechar={fecharComCuidado}
      onEnviar={salvar}
      largura={largura}
      rodape={
        <>
          {onExcluir && (
            <Botao variante="fantasma perigo" icone="lixo" onClick={onExcluir}>
              Excluir
            </Botao>
          )}
          <span className="espaco" />
          <Botao variante="fantasma" onClick={onFechar}>
            Cancelar
          </Botao>
          <Botao variante="primario" type="submit" carregando={salvando}>
            {textoSalvar}
          </Botao>
        </>
      }
    >
      <div ref={corpo}>
        {typeof antes === 'function' ? antes(v, setV) : antes}
        <Formulario campos={campos} valor={v} onMudar={setV} erros={erros} />
        {campos.some((c) => c.obrigatorio) && (
          <p className="obrig-nota">
            <span aria-hidden="true">* </span>Campos obrigatórios
          </p>
        )}
        {erro && (
          <p className="erro-form" role="alert">
            <Icone nome="alerta" tam={18} />
            <span>{erro}</span>
          </p>
        )}
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ avisos e confirmação
const CtxUI = createContext(null);
let serieAviso = 0;

export function ProvedorUI({ children }) {
  const [avisos, setAvisos] = useState([]);
  const [pergunta, setPergunta] = useState(null);
  const tempos = useRef(new Map());

  const fecharAviso = useCallback((id) => {
    clearTimeout(tempos.current.get(id));
    tempos.current.delete(id);
    setAvisos((a) => a.filter((x) => x.id !== id));
  }, []);

  const agendar = useCallback(
    (id, ms) => {
      clearTimeout(tempos.current.get(id));
      tempos.current.set(id, setTimeout(() => fecharAviso(id), ms));
    },
    [fecharAviso],
  );

  // avisar(texto, tom, { acao: { rotulo, fn }, duracao })
  // Com "acao" o aviso ganha um botão (ex.: Desfazer) e fica mais tempo na tela.
  const avisar = useCallback(
    (texto, tom = 'ok', { acao, duracao } = {}) => {
      serieAviso += 1;
      const id = serieAviso;
      const ms = duracao || (acao ? 10000 : tom === 'erro' ? 8000 : 5000);
      setAvisos((a) => [...a.slice(-2), { id, texto, tom, acao, ms }]);
      agendar(id, ms);
    },
    [agendar],
  );

  const confirmar = useCallback((opcoes) => new Promise((resolve) => setPergunta({ ...(typeof opcoes === 'string' ? { titulo: opcoes } : opcoes), resolve })), []);

  const responder = (resposta) => {
    pergunta.resolve(resposta);
    setPergunta(null);
  };

  const valor = useMemo(() => ({ avisar, confirmar }), [avisar, confirmar]);

  return (
    <CtxUI.Provider value={valor}>
      <BarraProgresso />
      {children}
      {createPortal(
        <div className="avisos" aria-live="polite">
          {avisos.map((a) => (
            // o relógio do aviso pausa enquanto o mouse ou o foco estiver nele
            <div
              key={a.id}
              className={`aviso ${a.tom}`}
              role={a.tom === 'erro' ? 'alert' : 'status'}
              onMouseEnter={() => clearTimeout(tempos.current.get(a.id))}
              onMouseLeave={() => agendar(a.id, a.ms)}
              onFocus={() => clearTimeout(tempos.current.get(a.id))}
              onBlur={() => agendar(a.id, a.ms)}
            >
              <Icone nome={a.tom === 'erro' ? 'alerta' : a.tom === 'info' ? 'info' : 'check'} />
              <span>{a.texto}</span>
              {a.acao && (
                <button
                  type="button"
                  className="aviso-acao"
                  onClick={() => {
                    fecharAviso(a.id);
                    a.acao.fn();
                  }}
                >
                  {a.acao.rotulo}
                </button>
              )}
              <BotaoIcone icone="x" titulo="Fechar aviso" onClick={() => fecharAviso(a.id)} />
            </div>
          ))}
        </div>,
        document.body,
      )}
      {pergunta && (
        <Modal
          titulo={pergunta.titulo}
          onFechar={() => responder(false)}
          largura={440}
          rodape={
            <>
              <span className="espaco" />
              {/* em ação destrutiva o foco começa no botão seguro */}
              <Botao variante="fantasma" onClick={() => responder(false)} data-foco-inicial={pergunta.perigo ? '' : undefined}>
                {pergunta.cancelar || 'Cancelar'}
              </Botao>
              <Botao variante={pergunta.perigo ? 'perigo' : 'primario'} onClick={() => responder(true)} data-foco-inicial={pergunta.perigo ? undefined : ''}>
                {pergunta.confirmar || 'Confirmar'}
              </Botao>
            </>
          }
        >
          <p className="texto-confirma">{pergunta.texto}</p>
        </Modal>
      )}
    </CtxUI.Provider>
  );
}

export const useUI = () => useContext(CtxUI);

// Executa uma ação da API mostrando o erro como aviso.
export function useAcao() {
  const { avisar } = useUI();
  return useCallback(
    async (fn, sucesso) => {
      try {
        const r = await fn();
        if (sucesso) avisar(typeof sucesso === 'function' ? sucesso(r) : sucesso);
        return r;
      } catch (e) {
        avisar(e.message, 'erro');
        return undefined;
      }
    },
    [avisar],
  );
}
