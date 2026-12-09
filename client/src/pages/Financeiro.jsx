import { useEffect, useState } from 'react';
import { api } from '../api.js';
import {
  useDados, useUI, useAcao, Cabecalho, Cartao, Kpi, Botao, BotaoIcone, Selo, SeloSituacao, Estado, Vazio, Fichas, NavMes,
  Modal, ModalForm, Campo,
} from '../ui.jsx';
import { GraficoFluxo, GraficoLinha, BarrasH } from '../charts.jsx';
import { ModalGerar } from './Receber.jsx';
import { brl, num, dataBR, hojeISO, mesAtual, nomeMes, plural, FORMAS, nomeForma, maiuscula } from '../util.js';

// ====================================================================== Recorrências
function ModalReajuste({ total, onFechar, onFeito }) {
  const [pct, setPct] = useState('');
  const [salvando, setSalvando] = useState(false);
  const { avisar } = useUI();
  const p = Number(String(pct).replace(',', '.')) || 0;
  const aplicar = async () => {
    setSalvando(true);
    try {
      const r = await api.post('/assinaturas-reajuste', { percentual: p });
      avisar(`${plural(r.reajustadas, 'recorrência reajustada', 'recorrências reajustadas')} em ${num(p, 2)}%.`);
      onFeito();
      onFechar();
    } catch (e) {
      avisar(e.message, 'erro');
      setSalvando(false);
    }
  };
  return (
    <Modal
      titulo="Reajuste anual em lote"
      sub="Aplica o mesmo percentual a todas as recorrências ativas. As cobranças já geradas não mudam."
      onFechar={onFechar}
      largura={480}
      rodape={
        <>
          <span className="espaco" />
          <Botao variante="fantasma" onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" icone="percent" carregando={salvando} disabled={!p} onClick={aplicar}>Aplicar reajuste</Botao>
        </>
      }
    >
      <div className="form-grade">
        <Campo rotulo="Percentual (%)" dica="Ex.: 4,5 para o IPCA do período. Use valor negativo para reduzir.">
          <input className="entrada" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} placeholder="0,00" autoFocus />
        </Campo>
      </div>
      {p !== 0 && (
        <p className="previa">
          Receita recorrente: <strong>{brl(total)}</strong> passa para <strong>{brl(total * (1 + p / 100))}</strong> por mês.
        </p>
      )}
    </Modal>
  );
}

export function Recorrencias() {
  const { dados, carregando, erro, recarregar } = useDados('/assinaturas');
  const { dados: clientes } = useDados('/clientes');
  const { dados: servicos } = useDados('/servicos');
  const [modal, setModal] = useState(null);
  const { confirmar } = useUI();
  const acao = useAcao();

  const ativas = (dados || []).filter((a) => a.ativo);
  const total = ativas.reduce((t, a) => t + a.valor, 0);

  const campos = [
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'select', obrigatorio: true, vazio: 'Escolha o cliente', opcoes: (clientes || []).filter((c) => c.ativo).map((c) => ({ valor: c.id, nome: c.nome })) },
    { nome: 'servico_id', rotulo: 'Serviço da tabela', tipo: 'select', vazio: 'Nenhum', opcoes: (servicos || []).filter((s) => s.ativo).map((s) => ({ valor: s.id, nome: `${s.nome} · ${brl(s.preco)}` })), dica: 'Define o código da nota fiscal e sugere descrição e valor.' },
    { nome: 'descricao', rotulo: 'Descrição na cobrança', exemplo: 'Ex.: Honorários contábeis, Aluguel + taxa de administração' },
    { nome: 'valor', rotulo: 'Valor mensal', tipo: 'moeda', col: 4, obrigatorio: true },
    { nome: 'dia_vencimento', rotulo: 'Dia do vencimento', tipo: 'number', min: 1, max: 31, col: 4 },
    { nome: 'forma', rotulo: 'Forma', tipo: 'select', col: 4, opcoes: FORMAS },
    { nome: 'inicio', rotulo: 'Início', tipo: 'date', col: 6 },
    { nome: 'fim', rotulo: 'Término (opcional)', tipo: 'date', col: 6 },
    { nome: 'emitir_nfse', tipo: 'sim', texto: 'Emitir NFS-e automaticamente a cada pagamento' },
    { nome: 'ativo', tipo: 'sim', texto: 'Recorrência ativa' },
  ];

  const aoMudar = (novo, anterior) => {
    if (novo.servico_id && novo.servico_id !== anterior.servico_id) {
      const s = (servicos || []).find((x) => x.id === Number(novo.servico_id));
      if (s) return { ...novo, descricao: novo.descricao || s.nome, valor: novo.valor || s.preco };
    }
    return novo;
  };

  const salvar = async (v) => {
    const corpo = { ...v, servico_id: v.servico_id || null, dia_vencimento: Math.min(31, Math.max(1, Number(v.dia_vencimento) || 10)), fim: v.fim || null };
    if (v.id) await api.put(`/assinaturas/${v.id}`, corpo);
    else await api.post('/assinaturas', corpo);
    recarregar();
  };

  const excluir = async (a) => {
    if (!(await confirmar({ titulo: 'Excluir recorrência?', texto: `${a.cliente_nome} · ${brl(a.valor)} por mês. As cobranças já geradas são mantidas.`, confirmar: 'Excluir', perigo: true }))) return;
    await acao(() => api.del(`/assinaturas/${a.id}`), 'Recorrência excluída.');
    setModal(null);
    recarregar();
  };

  const nova = () => setModal({ tipo: 'form', a: { cliente_id: '', servico_id: '', descricao: '', valor: 0, dia_vencimento: 10, forma: 'pix', emitir_nfse: 1, ativo: 1, inicio: hojeISO(), fim: '' } });

  return (
    <>
      <Cabecalho titulo="Recorrências" sub="Honorários, mensalidades e aluguéis cobrados todo mês. As cobranças são geradas em lote.">
        <Botao icone="percent" onClick={() => setModal({ tipo: 'reajuste' })}>Reajustar</Botao>
        <Botao icone="raio" onClick={() => setModal({ tipo: 'gerar' })}>Gerar cobranças do mês</Botao>
        <Botao variante="primario" icone="mais" onClick={nova}>Nova recorrência</Botao>
      </Cabecalho>

      <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar}>
        <div className="pilha">
          <div className="grade c4">
            <Cartao><Kpi rotulo="Receita recorrente mensal" valor={brl(total)} detalhe="Soma dos contratos ativos" /></Cartao>
            <Cartao><Kpi rotulo="Contratos ativos" valor={ativas.length} detalhe={`${(dados || []).length - ativas.length} pausados ou encerrados`} /></Cartao>
            <Cartao><Kpi rotulo="Valor médio" valor={brl(ativas.length ? total / ativas.length : 0)} detalhe="Por contrato" /></Cartao>
            <Cartao><Kpi rotulo="Projeção em 12 meses" valor={brl(total * 12)} detalhe="Mantidos os contratos atuais" /></Cartao>
          </div>

          <Cartao semPad>
            {(dados || []).length ? (
              <table className="tabela">
                <thead>
                  <tr><th scope="col">Cliente</th><th scope="col">Cobrança</th><th scope="col" className="num">Valor mensal</th><th scope="col">Vencimento</th><th scope="col">Forma</th><th scope="col">NFS-e</th><th scope="col">Situação</th><th scope="col"><span className="sr">Ações</span></th></tr>
                </thead>
                <tbody>
                  {dados.map((a) => (
                    <tr key={a.id} className="linha-clicavel" onClick={() => setModal({ tipo: 'form', a: { ...a, servico_id: a.servico_id || '', fim: a.fim || '' } })}>
                      <td><strong>{a.cliente_nome}</strong></td>
                      <td>{a.descricao || a.servico_nome || 'Mensalidade'}{a.servico_nome && a.descricao && !a.servico_nome.toLowerCase().startsWith(a.descricao.toLowerCase()) && <span className="sub">{a.servico_nome}</span>}</td>
                      <td className="num forte">{brl(a.valor)}</td>
                      <td>Todo dia {a.dia_vencimento}</td>
                      <td>{nomeForma(a.forma)}</td>
                      <td>{a.emitir_nfse ? <Selo tom="info">Automática</Selo> : <span className="mudo">Não emite</span>}</td>
                      <td>{a.ativo ? <Selo tom="ok" icone="check">Ativa</Selo> : <Selo>Pausada</Selo>}</td>
                      <td className="num"><BotaoIcone icone="editar" titulo="Editar" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Vazio icone="recorrencia" titulo="Nenhuma recorrência cadastrada" texto="Cadastre o que você cobra todo mês de cada cliente. Depois, um clique gera todas as cobranças.">
                <Botao variante="primario" icone="mais" onClick={nova}>Nova recorrência</Botao>
              </Vazio>
            )}
          </Cartao>
        </div>
      </Estado>

      {modal?.tipo === 'form' && (
        <ModalForm
          titulo={modal.a.id ? 'Editar recorrência' : 'Nova recorrência'}
          campos={campos}
          inicial={modal.a}
          aoMudar={aoMudar}
          onSalvar={salvar}
          onFechar={() => setModal(null)}
          onExcluir={modal.a.id ? () => excluir(modal.a) : undefined}
        />
      )}
      {modal?.tipo === 'gerar' && <ModalGerar onFechar={() => setModal(null)} onFeito={() => {}} />}
      {modal?.tipo === 'reajuste' && <ModalReajuste total={total} onFechar={() => setModal(null)} onFeito={recarregar} />}
    </>
  );
}

// ====================================================================== Contas a pagar
const CATEGORIAS = ['Aluguel', 'Pessoal', 'Impostos', 'Software', 'Infraestrutura', 'Marketing', 'Serviços de terceiros', 'Financeiras', 'Outros'];

export function Pagar({ params }) {
  const [mes, setMes] = useState(mesAtual());
  const [filtro, setFiltro] = useState('todas');
  const { dados, carregando, erro, recarregar } = useDados(`/despesas?mes=${mes}`);
  const [form, setForm] = useState(null);
  const { confirmar, avisar } = useUI();
  const acao = useAcao();

  const nova = () => setForm({ descricao: '', fornecedor: '', categoria: 'Outros', valor: 0, vencimento: hojeISO(), recorrente: 0, observacoes: '' });

  useEffect(() => {
    if (params.get('novo')) nova();
  }, [params]);

  const d = dados || [];
  const s = (f) => d.filter(f).reduce((t, x) => t + x.valor, 0);
  const n = (sit) => d.filter((x) => x.situacao === sit).length;
  const lista = d.filter((x) => filtro === 'todas' || x.situacao === filtro);

  const campos = [
    { nome: 'descricao', rotulo: 'Descrição', obrigatorio: true, col: 8, exemplo: 'Ex.: Aluguel do escritório' },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'select', col: 4, opcoes: CATEGORIAS.map((c) => ({ valor: c, nome: c })) },
    { nome: 'fornecedor', rotulo: 'Fornecedor', col: 12 },
    { nome: 'valor', rotulo: 'Valor', tipo: 'moeda', col: 6, obrigatorio: true },
    { nome: 'vencimento', rotulo: 'Vencimento', tipo: 'date', col: 6, obrigatorio: true },
    { nome: 'recorrente', tipo: 'sim', texto: 'Despesa fixa: ao pagar, a do mês seguinte já fica lançada' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'area', linhas: 2 },
  ];

  const salvar = async (v) => {
    if (!(v.valor > 0)) throw new Error('Informe o valor.');
    if (v.id) await api.put(`/despesas/${v.id}`, v);
    else await api.post('/despesas', v);
    if (v.vencimento) setMes(v.vencimento.slice(0, 7));
    recarregar();
  };

  const pagar = async (x) => {
    const r = await acao(() => api.post(`/despesas/${x.id}/pagar`));
    // O aviso traz "Desfazer": pagar por engano se corrige com um clique, sem procurar a conta de novo.
    if (r) {
      avisar(r.proxima ? `${x.descricao} paga. A de ${dataBR(r.proxima)} já foi lançada.` : `${x.descricao} paga.`, 'ok', {
        acao: { rotulo: 'Desfazer', fn: () => reabrir(x) },
      });
    }
    recarregar();
  };

  const reabrir = async (x) => {
    await acao(() => api.post(`/despesas/${x.id}/reabrir`), 'Pagamento desfeito.');
    recarregar();
  };

  const excluir = async (x) => {
    if (!(await confirmar({ titulo: 'Excluir conta?', texto: `${x.descricao} · ${brl(x.valor)}`, confirmar: 'Excluir', perigo: true }))) return;
    await acao(() => api.del(`/despesas/${x.id}`), 'Conta excluída.');
    setForm(null);
    recarregar();
  };

  return (
    <>
      <Cabecalho titulo="Contas a pagar" sub="Despesas do escritório, com as fixas se renovando sozinhas a cada mês.">
        <Botao variante="primario" icone="mais" onClick={nova}>Nova conta</Botao>
      </Cabecalho>

      <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar}>
        <div className="pilha">
          <div className="grade c4">
            <Cartao><Kpi rotulo={`Total de ${nomeMes(mes, false)}`} valor={brl(s(() => true))} detalhe={plural(d.length, 'conta', 'contas')} /></Cartao>
            <Cartao><Kpi rotulo="Pago" valor={brl(s((x) => x.situacao === 'paga'))} tom="ok" detalhe={plural(n('paga'), 'conta paga', 'contas pagas')} /></Cartao>
            <Cartao><Kpi rotulo="A pagar" valor={brl(s((x) => x.situacao === 'aberta'))} detalhe={plural(n('aberta'), 'conta a vencer', 'contas a vencer')} /></Cartao>
            <Cartao><Kpi rotulo="Vencidas" valor={brl(s((x) => x.situacao === 'atrasada'))} tom={n('atrasada') ? 'critico' : ''} detalhe={n('atrasada') ? plural(n('atrasada'), 'conta em atraso', 'contas em atraso') : 'Nenhuma em atraso'} /></Cartao>
          </div>

          <div className="barra-filtros">
            <NavMes mes={mes} onMudar={setMes} />
            <Fichas
              valor={filtro}
              onMudar={setFiltro}
              opcoes={[
                { valor: 'todas', nome: 'Todas', conta: d.length },
                { valor: 'aberta', nome: 'A pagar', conta: n('aberta') },
                { valor: 'atrasada', nome: 'Vencidas', conta: n('atrasada') },
                { valor: 'paga', nome: 'Pagas', conta: n('paga') },
              ]}
            />
          </div>

          <Cartao semPad>
            {lista.length ? (
              <table className="tabela">
                <thead>
                  <tr><th scope="col">Conta</th><th scope="col">Categoria</th><th scope="col">Vencimento</th><th scope="col" className="num">Valor</th><th scope="col">Situação</th><th scope="col" className="num">Ações</th></tr>
                </thead>
                <tbody>
                  {lista.map((x) => (
                    <tr key={x.id}>
                      <td><strong>{x.descricao}</strong><span className="sub">{[x.fornecedor, x.recorrente ? 'Despesa fixa' : null].filter(Boolean).join(' · ')}</span></td>
                      <td><Selo>{x.categoria}</Selo></td>
                      <td>{dataBR(x.vencimento)}{x.pago_em && <span className="sub">Paga em {dataBR(x.pago_em)}</span>}</td>
                      <td className="num forte">{brl(x.valor)}</td>
                      <td><SeloSituacao situacao={x.situacao} /></td>
                      <td className="num">
                        <div className="acoes">
                          {x.situacao === 'paga' ? (
                            <BotaoIcone icone="desfazer" titulo="Desfazer pagamento" onClick={() => reabrir(x)} />
                          ) : (
                            <Botao pequeno variante="primario" icone="check" onClick={() => pagar(x)}>Pagar</Botao>
                          )}
                          <BotaoIcone icone="editar" titulo="Editar" onClick={() => setForm(x)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Vazio icone="pagar" titulo={d.length ? 'Nenhuma conta neste filtro' : `Nenhuma conta em ${nomeMes(mes)}`} texto={d.length ? '' : 'Lance aluguel, folha, impostos e demais despesas para acompanhar o caixa.'} />
            )}
          </Cartao>
        </div>
      </Estado>

      {form && (
        <ModalForm
          titulo={form.id ? 'Editar conta a pagar' : 'Nova conta a pagar'}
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

// ====================================================================== Fluxo de caixa
export function Fluxo() {
  const [meses, setMeses] = useState(6);
  const { dados, carregando, erro, recarregar } = useDados(`/fluxo?meses=${meses}`);
  const realizados = (dados?.serie || []).filter((s) => !s.futuro);

  return (
    <>
      <Cabecalho titulo="Fluxo de caixa" sub="O que entrou, o que saiu e o que está previsto para os próximos 3 meses.">
        <Fichas valor={meses} onMudar={setMeses} opcoes={[{ valor: 6, nome: '6 meses' }, { valor: 12, nome: '12 meses' }]} />
      </Cabecalho>

      <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar}>
        {dados && (
          <div className="pilha">
            <div className="grade c4">
              <Cartao><Kpi rotulo="Entradas no período" valor={brl(dados.totais.entradas)} detalhe="Recebimentos confirmados" /></Cartao>
              <Cartao><Kpi rotulo="Saídas no período" valor={brl(dados.totais.saidas)} detalhe="Contas pagas" /></Cartao>
              <Cartao><Kpi rotulo="Resultado" valor={brl(dados.totais.resultado)} tom={dados.totais.resultado < 0 ? 'critico' : 'ok'} detalhe="Entradas menos saídas" /></Cartao>
              <Cartao><Kpi rotulo="Margem" valor={`${num(dados.totais.margem, 1)}%`} detalhe="Resultado sobre as entradas" /></Cartao>
            </div>

            <Cartao titulo="Entradas e saídas por mês">
              <GraficoFluxo serie={dados.serie} altura={300} />
            </Cartao>

            <div className="grade c2">
              <Cartao titulo="Resultado acumulado no período">
                <GraficoLinha pontos={realizados.map((s) => ({ mes: s.mes, valor: s.acumulado, resultado: s.resultado }))} />
              </Cartao>
              <Cartao titulo="Para onde o dinheiro foi">
                {dados.categorias.length ? <BarrasH itens={dados.categorias.map((c) => ({ nome: c.categoria, valor: c.total }))} /> : <Vazio icone="pagar" titulo="Sem despesas pagas no período" />}
              </Cartao>
            </div>

            <Cartao titulo="Detalhe mês a mês" semPad>
              <table className="tabela">
                <thead>
                  <tr><th scope="col">Mês</th><th scope="col" className="num">Entradas</th><th scope="col" className="num">Saídas</th><th scope="col" className="num">Resultado</th><th scope="col" className="num">Acumulado</th><th scope="col" className="num">A receber</th><th scope="col" className="num">A pagar</th></tr>
                </thead>
                <tbody>
                  {dados.serie.map((s) => (
                    <tr key={s.mes} className={s.futuro ? 'linha-prevista' : ''}>
                      <td><strong>{maiuscula(nomeMes(s.mes))}</strong>{s.atual && <Selo tom="info">Mês atual</Selo>}{s.futuro && <Selo>Previsão</Selo>}</td>
                      <td className="num">{s.futuro ? '-' : brl(s.entradas)}</td>
                      <td className="num">{s.futuro ? '-' : brl(s.saidas)}</td>
                      <td className="num forte">{s.futuro ? brl(s.entradas_prev - s.saidas_prev) : brl(s.resultado)}</td>
                      <td className="num">{s.futuro ? '-' : brl(s.acumulado)}</td>
                      <td className="num">{s.entradas_prev ? brl(s.entradas_prev) : '-'}</td>
                      <td className="num">{s.saidas_prev ? brl(s.saidas_prev) : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Cartao>
          </div>
        )}
      </Estado>
    </>
  );
}
