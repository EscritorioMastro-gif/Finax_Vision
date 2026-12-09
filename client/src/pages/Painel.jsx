import { useApp } from '../contexto.js';
import { useDados, Cabecalho, Cartao, Kpi, Botao, Icone, Estado, Vazio, ir } from '../ui.jsx';
import { GraficoFluxo } from '../charts.jsx';
import { brl, nomeMes, hora, diaRelativo, plural, dataCurta, maiuscula } from '../util.js';

const TIPO_EVENTO = { reuniao: 'agenda', tarefa: 'check', prazo: 'bandeira', visita: 'pino', ligacao: 'telefone' };

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

export default function Painel() {
  const { dados: d, carregando, erro, recarregar } = useDados('/painel');
  const app = useApp();
  const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <Cabecalho titulo={`${saudacao()}${app.empresa?.fantasia ? `, ${app.empresa.fantasia}` : ''}`} sub={maiuscula(hoje)}>
        <Botao icone="mais" onClick={() => ir('/receber?novo=1')}>Nova cobrança</Botao>
        <Botao variante="primario" icone="clientes" onClick={() => ir('/clientes?novo=1')}>Novo cliente</Botao>
      </Cabecalho>

      <Estado dados={d} carregando={carregando} erro={erro} recarregar={recarregar}>
        {d && (
          <div className="pilha">
            <div className="grade painel-topo">
              <section className="hero">
                <span className="hero-rotulo">Recebido em {nomeMes(d.mes, false)}</span>
                <strong className="hero-num">{brl(d.hero.recebido)}</strong>
                <span className="hero-sub">de {brl(d.hero.previsto)} previstos para o mês</span>
                <div className="hero-barra" role="img" aria-label={`${d.hero.percentual}% recebido`}>
                  <i style={{ width: `${Math.min(100, d.hero.percentual)}%` }} />
                </div>
                <div className="hero-pe">
                  <span><b>{d.hero.percentual}%</b> recebido</span>
                  <span><b>{brl(d.hero.em_aberto)}</b> ainda a receber</span>
                  <a href="#/receber">Ver contas a receber <Icone nome="direita" tam={14} /></a>
                </div>
              </section>

              <div className="grade c2 kpis">
                <a className="cartao kpi-link" href="#/receber?f=atrasada">
                  <Kpi rotulo="Em atraso" valor={brl(d.atrasado.total)} tom={d.atrasado.n ? 'critico' : ''} detalhe={d.atrasado.n ? `${plural(d.atrasado.n, 'cobrança', 'cobranças')} de ${plural(d.atrasado.clientes, 'cliente', 'clientes')}` : 'Ninguém em atraso'} />
                </a>
                <a className="cartao kpi-link" href="#/pagar">
                  <Kpi rotulo="A pagar em 7 dias" valor={brl(d.a_pagar.total)} detalhe={plural(d.a_pagar.n, 'conta', 'contas')} />
                </a>
                <a className="cartao kpi-link" href="#/recorrencias">
                  <Kpi rotulo="Receita recorrente" valor={brl(d.recorrencia.total)} detalhe={`${plural(d.recorrencia.n, 'contrato ativo', 'contratos ativos')} por mês`} />
                </a>
                <a className="cartao kpi-link" href="#/fluxo">
                  <Kpi rotulo="Resultado do mês (caixa)" valor={brl(d.caixa.entradas - d.caixa.saidas)} detalhe={`${brl(d.caixa.entradas)} entraram, ${brl(d.caixa.saidas)} saíram`} />
                </a>
              </div>
            </div>

            <div className="grade col-2-1 topo">
              <div className="pilha">
                <Cartao titulo="Entradas e saídas dos últimos 6 meses" acoes={<a className="link" href="#/fluxo">Fluxo de caixa completo</a>}>
                  <GraficoFluxo serie={d.fluxo} altura={270} />
                </Cartao>

                <div className="grade c2">
                  <Cartao titulo="Próximos compromissos" acoes={<a className="link" href="#/agenda">Abrir agenda</a>}>
                    {d.proximos.length ? (
                      <ul className="lista">
                        {d.proximos.map((e) => (
                          <li key={e.id} className="lista-item">
                            <span className={`ev-icone ${e.tipo}`}><Icone nome={TIPO_EVENTO[e.tipo] || 'agenda'} tam={16} /></span>
                            <div className="lista-texto">
                              <strong>{e.titulo}</strong>
                              <span>{[e.cliente_nome, e.local].filter(Boolean).join(' · ') || 'Sem cliente vinculado'}</span>
                            </div>
                            <div className="lista-fim">
                              <strong>{diaRelativo(e.inicio)}</strong>
                              <span>{hora(e.inicio)}</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Vazio icone="agenda" titulo="Agenda livre" texto="Nenhum compromisso marcado para os próximos dias." />
                    )}
                  </Cartao>

                  <Cartao titulo="Maiores pendências" acoes={<a className="link" href="#/receber?f=atrasada">Cobrar todos</a>}>
                    {d.devedores.length ? (
                      <ul className="lista">
                        {d.devedores.map((c) => (
                          <li key={c.id} className="lista-item">
                            <a className="lista-texto clicavel" href={`#/clientes?id=${c.id}`}>
                              <strong>{c.nome}</strong>
                              <span>{plural(c.n, 'cobrança vencida', 'cobranças vencidas')} · desde {dataCurta(c.desde)}</span>
                            </a>
                            <div className="lista-fim">
                              <strong>{brl(c.total)}</strong>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Vazio icone="check" titulo="Nenhum cliente em atraso" texto="Todas as cobranças vencidas foram pagas." />
                    )}
                  </Cartao>
                </div>
              </div>

              <Cartao titulo="Radar" className="radar-cartao">
                {d.radar.length ? (
                  <ul className="radar">
                    {d.radar.map((r) => (
                      <li key={r.titulo} className={`radar-item ${r.tom}`}>
                        <span className="radar-icone"><Icone nome={r.tom === 'info' ? 'info' : 'alerta'} tam={16} /></span>
                        <div>
                          <strong>{r.titulo}</strong>
                          <p>{r.detalhe}</p>
                        </div>
                        <Botao pequeno onClick={() => ir(r.rota)}>{r.acao}</Botao>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Vazio icone="check" titulo="Tudo em dia" texto="Nenhuma pendência no momento." />
                )}
              </Cartao>
            </div>
          </div>
        )}
      </Estado>
    </>
  );
}
