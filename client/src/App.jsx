import { useEffect, useMemo, useRef, useState } from 'react';
import { CtxApp } from './contexto.js';
import { api } from './api.js';
import { ProvedorUI, useRota, useDados, useUI, useJanela, temJanelaAberta, ir, Icone, Botao, BotaoIcone } from './ui.jsx';
import { plural } from './util.js';
import Painel from './pages/Painel.jsx';
import Clientes from './pages/Clientes.jsx';
import Agenda from './pages/Agenda.jsx';
import Receber from './pages/Receber.jsx';
import { Recorrencias, Pagar, Fluxo } from './pages/Financeiro.jsx';
import { Notas, Orcamentos, Servicos } from './pages/Fiscal.jsx';
import { Mensagens, Empresa } from './pages/Ajustes.jsx';

const NAV = [
  { grupo: null, itens: [['/painel', 'Painel', 'painel'], ['/clientes', 'Clientes', 'clientes'], ['/agenda', 'Agenda', 'agenda']] },
  { grupo: 'Financeiro', itens: [['/receber', 'Contas a receber', 'receber'], ['/recorrencias', 'Recorrências', 'recorrencia'], ['/pagar', 'Contas a pagar', 'pagar'], ['/fluxo', 'Fluxo de caixa', 'fluxo']] },
  { grupo: 'Fiscal', itens: [['/notas', 'Notas fiscais', 'notas'], ['/orcamentos', 'Orçamentos e recibos', 'orcamentos'], ['/servicos', 'Tabela de serviços', 'servicos']] },
  { grupo: 'Ajustes', itens: [['/mensagens', 'Mensagens', 'mensagens'], ['/empresa', 'Minha empresa', 'empresa']] },
];

const ROTAS = {
  '/painel': Painel, '/clientes': Clientes, '/agenda': Agenda, '/receber': Receber, '/recorrencias': Recorrencias,
  '/pagar': Pagar, '/fluxo': Fluxo, '/notas': Notas, '/orcamentos': Orcamentos, '/servicos': Servicos,
  '/mensagens': Mensagens, '/empresa': Empresa,
};

const TITULOS = Object.fromEntries(NAV.flatMap((g) => g.itens).map(([caminho, nome]) => [caminho, nome]));

// No celular, as quatro telas do dia a dia ficam na barra inferior; o resto abre pelo "Menu".
const ATALHOS = [['/painel', 'Painel', 'painel'], ['/receber', 'Receber', 'receber'], ['/agenda', 'Agenda', 'agenda'], ['/clientes', 'Clientes', 'clientes']];

const ACOES = [
  ['/clientes?novo=1', 'Novo cliente', 'mais'],
  ['/receber?novo=1', 'Nova cobrança', 'mais'],
  ['/pagar?novo=1', 'Nova conta a pagar', 'mais'],
  ['/notas?novo=1', 'Emitir nota fiscal avulsa', 'notas'],
  ['/orcamentos?novo=1', 'Novo orçamento', 'orcamentos'],
  ['/agenda?novo=1', 'Novo compromisso', 'agenda'],
];

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Em telas estreitas as tabelas viram cartões (ver styles.css): cada célula precisa saber o nome da sua coluna.
// A primeira coluna com nome vira o título do cartão; a coluna "Ações" fica sem rótulo.
function rotularTabelas(raiz) {
  raiz.querySelectorAll('table.tabela').forEach((tabela) => {
    const nomes = [...tabela.querySelectorAll('thead th')].map((th) => th.textContent.trim());
    if (!nomes.length) return;
    if (!tabela.hasAttribute('data-cartoes')) tabela.setAttribute('data-cartoes', '');
    const titulo = nomes.findIndex((n) => n && n !== 'Ações');
    tabela.querySelectorAll('tbody > tr').forEach((tr) => {
      if (tr.children.length !== nomes.length) return;
      [...tr.children].forEach((td, i) => {
        const nome = nomes[i] === 'Ações' ? '' : nomes[i];
        if (td.getAttribute('data-rotulo') !== nome) td.setAttribute('data-rotulo', nome);
        if (i === titulo && !td.hasAttribute('data-titulo')) td.setAttribute('data-titulo', '');
      });
    });
  });
}

// Busca rápida (Ctrl+K): telas, ações e clientes.
function Paleta({ onFechar }) {
  const ref = useJanela(onFechar);
  const [termo, setTermo] = useState('');
  const [pos, setPos] = useState(0);
  const { dados: clientes } = useDados('/clientes');
  const itens = useMemo(() => {
    const t = semAcento(termo).trim();
    const bate = (nome) => !t || semAcento(nome).includes(t);
    return [
      ...ACOES.filter(([, nome]) => bate(nome)).map(([rota, nome, icone]) => ({ rota, nome, icone, tipo: 'Ação' })),
      ...NAV.flatMap((g) => g.itens).filter(([, nome]) => bate(nome)).map(([rota, nome, icone]) => ({ rota, nome, icone, tipo: 'Tela' })),
      ...(clientes || []).filter((c) => t && (bate(c.nome) || bate(c.fantasia) || String(c.documento || '').includes(t))).slice(0, 8).map((c) => ({ rota: `/clientes?id=${c.id}`, nome: c.nome, icone: 'clientes', tipo: 'Cliente' })),
    ];
  }, [termo, clientes]);
  const escolher = (item) => {
    if (!item) return;
    ir(item.rota);
    onFechar();
  };
  useEffect(() => {
    document.getElementById(`paleta-op-${pos}`)?.scrollIntoView({ block: 'nearest' });
  }, [pos]);
  // Esc é tratado pela própria janela (useJanela).
  const tecla = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setPos((p) => Math.min(itens.length - 1, p + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPos((p) => Math.max(0, p - 1)); }
    else if (e.key === 'Enter') escolher(itens[pos]);
  };
  return (
    <div className="fundo-modal paleta-fundo" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div ref={ref} className="paleta" role="dialog" aria-modal="true" aria-label="Busca rápida" tabIndex={-1}>
        <div className="paleta-busca">
          <Icone nome="busca" />
          <input
            data-foco-inicial=""
            role="combobox"
            aria-expanded="true"
            aria-controls="paleta-lista"
            aria-autocomplete="list"
            aria-activedescendant={itens.length ? `paleta-op-${pos}` : undefined}
            aria-label="Buscar cliente, tela ou ação"
            autoComplete="off"
            value={termo}
            onChange={(e) => { setTermo(e.target.value); setPos(0); }}
            onKeyDown={tecla}
            placeholder="Buscar cliente, tela ou ação..."
          />
          <kbd>Esc</kbd>
        </div>
        {itens.length ? (
          <div className="paleta-lista" id="paleta-lista" role="listbox" aria-label="Resultados">
            {itens.map((item, i) => (
              <button key={item.rota} id={`paleta-op-${i}`} type="button" role="option" aria-selected={i === pos} tabIndex={-1} className={`paleta-item ${i === pos ? 'ativo' : ''}`} onMouseEnter={() => setPos(i)} onClick={() => escolher(item)}>
                <Icone nome={item.icone} tam={16} />
                <span>{item.nome}</span>
                <small>{item.tipo}</small>
              </button>
            ))}
          </div>
        ) : (
          <p className="paleta-vazio" id="paleta-lista" role="status">Nada encontrado para "{termo}".</p>
        )}
      </div>
    </div>
  );
}

function CertMini({ cert }) {
  if (!cert) {
    return (
      <button type="button" className="cert-mini" onClick={() => ir('/empresa')}>
        <Icone nome="escudo" tam={16} />
        <span><strong>Certificado digital</strong><small>Não importado</small></span>
      </button>
    );
  }
  const texto = cert.situacao === 'vencido' ? `Vencido há ${plural(Math.abs(cert.dias_restantes), 'dia', 'dias')}` : `Vence em ${plural(cert.dias_restantes, 'dia', 'dias')}`;
  return (
    <button type="button" className={`cert-mini ${cert.situacao}`} onClick={() => ir('/empresa')}>
      <Icone nome="escudo" tam={16} />
      <span><strong>Certificado A1</strong><small>{texto}</small></span>
    </button>
  );
}

function FaixaDemo({ recarregar }) {
  const { confirmar, avisar } = useUI();
  const limpar = async () => {
    const ok = await confirmar({
      titulo: 'Começar com os seus dados?',
      texto: 'Todos os clientes, cobranças, despesas e notas de demonstração serão apagados. Os modelos de mensagem são mantidos. Esta ação não pode ser desfeita.',
      confirmar: 'Apagar demonstração',
      perigo: true,
    });
    if (!ok) return;
    try {
      await api.post('/demo/limpar');
      recarregar();
      avisar('Demonstração removida. Comece cadastrando a sua empresa.');
      ir('/empresa');
    } catch (e) {
      avisar(e.message, 'erro');
    }
  };
  return (
    <div className="faixa-demo" role="note">
      <Icone nome="info" tam={16} />
      <span>Você está vendo <strong>dados de demonstração</strong> de um escritório fictício. Explore à vontade.</span>
      <Botao pequeno onClick={limpar}>Começar com meus dados</Botao>
    </div>
  );
}

function Casca() {
  const rota = useRota();
  const empresa = useDados('/empresa');
  const [menu, setMenu] = useState(false);
  const [paleta, setPaleta] = useState(false);
  const [tema, setTema] = useState(() => document.documentElement.dataset.theme || 'light');
  const principal = useRef(null);
  const lateral = useRef(null);
  const botaoMenu = useRef(null);
  const primeiraTela = useRef(true);

  useEffect(() => {
    document.documentElement.dataset.theme = tema;
    try { localStorage.setItem('finaxvision-tema', tema); } catch { /* sem armazenamento local */ }
  }, [tema]);

  useEffect(() => {
    const f = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        // abre a busca; se ela já está aberta, fecha. Com outra janela aberta, não faz nada.
        setPaleta((aberta) => (aberta ? false : !temJanelaAberta()));
      } else if (e.key === 'Escape' && !e.defaultPrevented && !temJanelaAberta()) {
        setMenu(false);
      }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);

  // A cada troca de tela: fecha o menu, volta ao topo, atualiza o título da aba e leva o foco ao título da tela.
  useEffect(() => {
    setMenu(false);
    principal.current?.scrollTo(0, 0);
    document.title = `${TITULOS[rota.caminho] || 'Painel'} · Finax Vision`;
    if (primeiraTela.current) {
      primeiraTela.current = false;
      return;
    }
    const alvo = principal.current?.querySelector('main h1') || principal.current?.querySelector('main');
    alvo?.focus({ preventScroll: true });
  }, [rota.caminho]);

  // Menu do celular: ao abrir, o foco entra nele.
  useEffect(() => {
    if (menu) lateral.current?.querySelector('a.nav-item')?.focus();
  }, [menu]);
  const fecharMenu = () => {
    setMenu(false);
    botaoMenu.current?.focus();
  };

  // Mantém as tabelas rotuladas para a versão em cartões, inclusive as que aparecem depois (modais, filtros).
  useEffect(() => {
    let espera = 0;
    const rodar = () => {
      espera = 0;
      rotularTabelas(document.body);
    };
    const observador = new MutationObserver(() => {
      if (!espera) espera = setTimeout(rodar, 0);
    });
    observador.observe(document.body, { childList: true, subtree: true });
    rodar();
    return () => {
      observador.disconnect();
      clearTimeout(espera);
    };
  }, []);

  const app = useMemo(() => ({ ...(empresa.dados || {}), recarregarEmpresa: empresa.recarregar }), [empresa.dados, empresa.recarregar]);
  const Pagina = ROTAS[rota.caminho] || Painel;
  const nomeEmpresa = app.empresa?.fantasia || app.empresa?.razao_social || 'Minha empresa';
  const foraDosAtalhos = !ATALHOS.some(([caminho]) => caminho === rota.caminho) && !!ROTAS[rota.caminho];
  const irAoConteudo = () => (principal.current?.querySelector('main h1') || principal.current?.querySelector('main'))?.focus();

  return (
    <CtxApp.Provider value={app}>
      <div className={`app ${menu ? 'menu-aberto' : ''}`}>
        <button type="button" className="pular" onClick={irAoConteudo}>Pular para o conteúdo</button>
        <aside className="lateral" id="menu-lateral" ref={lateral}>
          <div className="lateral-topo">
            <a className="marca" href="#/painel">
              {/* logotipo: degradê ciano → azul → índigo, cantos de foco (leitura/escaneamento),
                  olho geométrico e um gráfico subindo dentro da íris (visão do financeiro) */}
              <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
                <defs>
                  <linearGradient id="logo-degrade" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#22D3EE" />
                    <stop offset="0.45" stopColor="#2563EB" />
                    <stop offset="1" stopColor="#4338CA" />
                  </linearGradient>
                </defs>
                <rect width="32" height="32" rx="8" fill="url(#logo-degrade)" />
                <g fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.7">
                  <path d="M5.5 10V7A1.5 1.5 0 0 1 7 5.5h3" />
                  <path d="M22 5.5h3A1.5 1.5 0 0 1 26.5 7v3" />
                  <path d="M26.5 22v3a1.5 1.5 0 0 1-1.5 1.5h-3" />
                  <path d="M10 26.5H7A1.5 1.5 0 0 1 5.5 25v-3" />
                </g>
                <path d="M6 16Q16 5 26 16Q16 27 6 16Z" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
                <circle cx="16" cy="16" r="4.6" fill="#fff" />
                <path d="M13.6 17.6l1.6-1.6 1.2 1 2.2-2.4" fill="none" stroke="#1D4ED8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span><strong>Finax <b>Vision</b></strong><small>{nomeEmpresa}</small></span>
            </a>
            <BotaoIcone icone="x" titulo="Fechar menu" tom="so-movel" onClick={fecharMenu} />
          </div>
          <nav className="nav" aria-label="Principal">
            {NAV.map((g) => (
              <div key={g.grupo || 'inicio'} role="group" aria-label={g.grupo || 'Início'}>
                {g.grupo && <span className="nav-grupo" aria-hidden="true">{g.grupo}</span>}
                {g.itens.map(([caminho, nome, icone]) => (
                  <a key={caminho} href={`#${caminho}`} className={`nav-item ${rota.caminho === caminho ? 'ativo' : ''}`} aria-current={rota.caminho === caminho ? 'page' : undefined} onClick={() => setMenu(false)}>
                    <Icone nome={icone} tam={18} />
                    {nome}
                  </a>
                ))}
              </div>
            ))}
          </nav>
          <div className="lateral-pe">
            <CertMini cert={app.certificado} />
          </div>
        </aside>

        <div className="principal" ref={principal}>
          <div className="barra-topo">
            <button type="button" className="busca-gatilho" onClick={() => setPaleta(true)} aria-haspopup="dialog" aria-keyshortcuts="Control+K">
              <Icone nome="busca" tam={16} />
              <span>Buscar cliente, tela ou ação</span>
              <kbd>Ctrl K</kbd>
            </button>
            <span className="espaco" />
            <BotaoIcone icone={tema === 'dark' ? 'sol' : 'lua'} titulo={tema === 'dark' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'} onClick={() => setTema(tema === 'dark' ? 'light' : 'dark')} />
          </div>
          {app.demo && <FaixaDemo recarregar={empresa.recarregar} />}
          <main className="conteudo" id="conteudo" tabIndex={-1}>
            <Pagina key={rota.caminho} params={rota.params} />
          </main>
        </div>

        <nav className="nav-inferior" aria-label="Atalhos">
          {ATALHOS.map(([caminho, nome, icone]) => (
            <a key={caminho} href={`#${caminho}`} className={`nav-inf-item ${rota.caminho === caminho ? 'ativo' : ''}`} aria-current={rota.caminho === caminho ? 'page' : undefined}>
              <i aria-hidden="true"><Icone nome={icone} tam={20} /></i>
              {nome}
            </a>
          ))}
          <button ref={botaoMenu} type="button" className={`nav-inf-item ${menu || foraDosAtalhos ? 'ativo' : ''}`} aria-expanded={menu} aria-controls="menu-lateral" onClick={() => setMenu((v) => !v)}>
            <i aria-hidden="true"><Icone nome="menu" tam={20} /></i>
            Menu
          </button>
        </nav>
        {menu && <div className="veu-menu" onClick={fecharMenu} aria-hidden="true" />}
      </div>
      {paleta && <Paleta onFechar={() => setPaleta(false)} />}
    </CtxApp.Provider>
  );
}

export default function App() {
  return (
    <ProvedorUI>
      <Casca />
    </ProvedorUI>
  );
}
