import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { useDados, useUI, useAcao, Cabecalho, Cartao, Botao, Icone, Estado, Vazio, NavMes, ModalForm } from '../ui.jsx';
import { iso, hojeISO, mesAtual, hora, diaRelativo, DIAS_SEMANA } from '../util.js';

export const TIPOS_EVENTO = [
  { valor: 'reuniao', nome: 'Reunião', icone: 'agenda' },
  { valor: 'tarefa', nome: 'Tarefa', icone: 'check' },
  { valor: 'prazo', nome: 'Prazo', icone: 'bandeira' },
  { valor: 'visita', nome: 'Visita', icone: 'pino' },
  { valor: 'ligacao', nome: 'Ligação', icone: 'telefone' },
];
const tipoDe = (t) => TIPOS_EVENTO.find((x) => x.valor === t) || TIPOS_EVENTO[0];

// 6 semanas completas (domingo a sábado) que cobrem o mês.
function grade(mes) {
  const [a, m] = mes.split('-').map(Number);
  const inicio = new Date(a, m - 1, 1 - new Date(a, m - 1, 1).getDay());
  return Array.from({ length: 42 }, (_, i) => iso(new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i)));
}

export default function Agenda({ params }) {
  const [mes, setMes] = useState(mesAtual());
  const [dia, setDia] = useState(hojeISO());
  const dias = useMemo(() => grade(mes), [mes]);
  const { dados, carregando, erro, recarregar } = useDados(`/eventos?de=${dias[0]}&ate=${dias[41]}`);
  const { dados: clientes } = useDados('/clientes');
  const [form, setForm] = useState(null);
  const { confirmar } = useUI();
  const acao = useAcao();
  const hoje = hojeISO();

  const novo = (data = dia, cliente = '') => setForm({ titulo: '', tipo: 'reuniao', cliente_id: cliente, data, hora: '10:00', hora_fim: '11:00', local: '', notas: '', concluido: 0 });

  useEffect(() => {
    if (params.get('novo')) novo(hojeISO(), params.get('cliente') || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const porDia = useMemo(() => {
    const m = new Map();
    for (const e of dados || []) {
      const d = e.inicio.slice(0, 10);
      if (!m.has(d)) m.set(d, []);
      m.get(d).push(e);
    }
    return m;
  }, [dados]);

  const campos = [
    { nome: 'titulo', rotulo: 'Título', obrigatorio: true, exemplo: 'Ex.: Reunião de fechamento' },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', col: 4, opcoes: TIPOS_EVENTO },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'select', col: 8, vazio: 'Sem cliente vinculado', opcoes: (clientes || []).filter((c) => c.ativo).map((c) => ({ valor: c.id, nome: c.nome })) },
    { nome: 'data', rotulo: 'Data', tipo: 'date', col: 4, obrigatorio: true },
    { nome: 'hora', rotulo: 'Início', tipo: 'time', col: 4 },
    { nome: 'hora_fim', rotulo: 'Fim', tipo: 'time', col: 4 },
    { nome: 'local', rotulo: 'Local ou link', exemplo: 'Escritório, endereço ou link da videochamada' },
    { nome: 'notas', rotulo: 'Pauta e anotações', tipo: 'area', linhas: 4 },
    { nome: 'concluido', tipo: 'sim', texto: 'Concluído' },
  ];

  const editar = (e) => setForm({ ...e, cliente_id: e.cliente_id || '', data: e.inicio.slice(0, 10), hora: hora(e.inicio), hora_fim: hora(e.fim) });

  const salvar = async (v) => {
    if (!v.data) throw new Error('Informe a data.');
    const corpo = {
      titulo: v.titulo, tipo: v.tipo, cliente_id: v.cliente_id || null, local: v.local, notas: v.notas, concluido: v.concluido ? 1 : 0,
      inicio: `${v.data}T${v.hora || '09:00'}`, fim: v.hora_fim ? `${v.data}T${v.hora_fim}` : null,
    };
    if (v.id) await api.put(`/eventos/${v.id}`, corpo);
    else await api.post('/eventos', corpo);
    setDia(v.data);
    setMes(v.data.slice(0, 7));
    recarregar();
  };

  const excluir = async (e) => {
    if (!(await confirmar({ titulo: 'Excluir compromisso?', texto: e.titulo, confirmar: 'Excluir', perigo: true }))) return;
    await acao(() => api.del(`/eventos/${e.id}`), 'Compromisso excluído.');
    setForm(null);
    recarregar();
  };

  const concluir = async (e) => {
    await acao(() => api.put(`/eventos/${e.id}`, { concluido: e.concluido ? 0 : 1 }));
    recarregar();
  };

  const doDia = porDia.get(dia) || [];

  return (
    <>
      <Cabecalho titulo="Agenda" sub="Reuniões, prazos, visitas e tarefas, vinculados aos clientes.">
        <Botao variante="primario" icone="mais" onClick={() => novo()}>Novo compromisso</Botao>
      </Cabecalho>

      <div className="grade col-2-1 agenda">
        <Cartao semPad>
          <div className="cal-topo">
            <NavMes mes={mes} onMudar={setMes} />
            <Botao pequeno onClick={() => { setMes(mesAtual()); setDia(hoje); }}>Hoje</Botao>
          </div>
          <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar} curto>
            <div className="cal">
              {DIAS_SEMANA.map((d) => <div key={d} className="cal-sem" aria-hidden="true">{d}</div>)}
              {dias.map((d) => {
                const evs = porDia.get(d) || [];
                const porExtenso = new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
                return (
                  <button key={d} type="button" className={`cal-dia ${d.slice(0, 7) !== mes ? 'fora' : ''} ${d === hoje ? 'hoje' : ''} ${d === dia ? 'sel' : ''}`} onClick={() => setDia(d)} onDoubleClick={() => novo(d)} aria-pressed={d === dia} aria-current={d === hoje ? 'date' : undefined} aria-label={`${porExtenso}, ${evs.length === 1 ? '1 compromisso' : `${evs.length} compromissos`}`}>
                    <span className="cal-num">{Number(d.slice(8))}</span>
                    {evs.slice(0, 3).map((e) => (
                      <span key={e.id} className={`cal-ev ${e.tipo} ${e.concluido ? 'feito' : ''}`}>
                        <b>{hora(e.inicio)}</b> {e.titulo}
                      </span>
                    ))}
                    {evs.length > 3 && <span className="cal-mais">+{evs.length - 3}</span>}
                  </button>
                );
              })}
            </div>
          </Estado>
        </Cartao>

        <Cartao titulo={diaRelativo(dia)} acoes={<Botao pequeno icone="mais" onClick={() => novo(dia)}>Adicionar</Botao>}>
          {doDia.length ? (
            <ul className="lista">
              {doDia.map((e) => (
                <li key={e.id} className={`lista-item ${e.concluido ? 'feito' : ''}`}>
                  <button type="button" className={`marcador ${e.concluido ? 'ok' : ''}`} onClick={() => concluir(e)} title={e.concluido ? 'Reabrir' : 'Marcar como concluído'} aria-label={e.concluido ? 'Reabrir' : 'Marcar como concluído'}>
                    {e.concluido ? <Icone nome="check" tam={14} /> : null}
                  </button>
                  <button type="button" className="lista-texto clicavel" onClick={() => editar(e)} title="Editar compromisso">
                    <strong>{e.titulo}</strong>
                    <span>
                      <span className={`ponto-tipo ${e.tipo}`} />
                      {[tipoDe(e.tipo).nome, e.cliente_nome, e.local].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                  <div className="lista-fim">
                    <strong>{hora(e.inicio)}</strong>
                    <span>{hora(e.fim) && hora(e.fim) !== hora(e.inicio) ? `até ${hora(e.fim)}` : ''}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Vazio icone="agenda" titulo="Dia livre" texto="Clique em Adicionar ou dê dois cliques em um dia do calendário." />
          )}
          <div className="legenda-tipos">
            {TIPOS_EVENTO.map((t) => <span key={t.valor}><span className={`ponto-tipo ${t.valor}`} />{t.nome}</span>)}
          </div>
        </Cartao>
      </div>

      {form && (
        <ModalForm
          titulo={form.id ? 'Editar compromisso' : 'Novo compromisso'}
          campos={campos}
          inicial={form}
          onSalvar={salvar}
          onFechar={() => setForm(null)}
          onExcluir={form.id ? () => excluir(form) : undefined}
        />
      )}
    </>
  );
}
