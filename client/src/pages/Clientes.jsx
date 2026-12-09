import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import {
  useDados, useUI, useAcao, Cabecalho, Cartao, Kpi, Botao, BotaoIcone, Icone, Selo, SeloSituacao, Estado, Vazio, Fichas,
  Gaveta, ModalForm, ir,
} from '../ui.jsx';
import { brl, dataBR, dataCurta, hora, mascaraDoc, mascaraFone, soDigitos, iniciais, plural } from '../util.js';

const CAMPOS = [
  { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', col: 4, opcoes: [{ valor: 'PJ', nome: 'Empresa (CNPJ)' }, { valor: 'PF', nome: 'Pessoa física (CPF)' }] },
  { nome: 'documento', rotulo: 'CNPJ ou CPF', tipo: 'doc', col: 4 },
  { nome: 'telefone', rotulo: 'WhatsApp', tipo: 'fone', col: 4 },
  { nome: 'nome', rotulo: 'Nome ou razão social', obrigatorio: true, col: 8 },
  { nome: 'fantasia', rotulo: 'Nome fantasia', col: 4 },
  { nome: 'contato', rotulo: 'Pessoa de contato', col: 4, dica: 'Aparece nas mensagens de cobrança' },
  { nome: 'email', rotulo: 'E-mail', tipo: 'email', col: 8 },
  { nome: 'cep', rotulo: 'CEP', col: 3 },
  { nome: 'endereco', rotulo: 'Endereço', col: 6 },
  { nome: 'numero', rotulo: 'Número', col: 3 },
  { nome: 'bairro', rotulo: 'Bairro', col: 4 },
  { nome: 'cidade', rotulo: 'Cidade', col: 4 },
  { nome: 'uf', rotulo: 'UF', col: 2 },
  { nome: 'cod_municipio', rotulo: 'Cód. IBGE', col: 2 },
  { nome: 'tags', rotulo: 'Etiquetas', exemplo: 'Separadas por vírgula. Ex.: Simples Nacional, Comércio' },
  { nome: 'observacoes', rotulo: 'Observações', tipo: 'area' },
  { nome: 'ativo', tipo: 'sim', texto: 'Cliente ativo' },
];

// Preenche o cadastro a partir do CNPJ (consulta pública da Receita, via ponte Python).
function BuscaCnpj({ v, setV }) {
  const [buscando, setBuscando] = useState(false);
  const { avisar } = useUI();
  const cnpj = soDigitos(v.documento);
  const buscar = async () => {
    setBuscando(true);
    try {
      const d = await api.get(`/cnpj/${cnpj}`);
      setV({
        ...v, tipo: 'PJ', documento: mascaraDoc(d.cnpj), nome: d.razao_social || v.nome, fantasia: d.fantasia || v.fantasia,
        email: d.email || v.email, telefone: d.telefone ? mascaraFone(d.telefone) : v.telefone, cep: d.cep, endereco: d.endereco,
        numero: d.numero, bairro: d.bairro, cidade: d.cidade, uf: d.uf, cod_municipio: d.cod_municipio,
      });
      avisar(d.situacao && d.situacao !== 'ATIVA' ? `Dados preenchidos. Atenção: situação cadastral ${d.situacao}.` : 'Dados preenchidos pela Receita Federal.', d.situacao && d.situacao !== 'ATIVA' ? 'info' : 'ok');
    } catch (e) {
      avisar(e.message, 'erro');
    }
    setBuscando(false);
  };
  return (
    <div className="dica-caixa">
      <Icone nome="raio" tam={16} />
      <span>Digite o CNPJ e preencha o cadastro automaticamente com os dados da Receita Federal.</span>
      <Botao pequeno carregando={buscando} disabled={cnpj.length !== 14} onClick={buscar}>Buscar CNPJ</Botao>
    </div>
  );
}

const GRAU = { A: 'ok', B: 'info', C: 'alerta', D: 'critico', Novo: 'neutro' };
const descricaoGrau = (c) => (c.score == null ? 'Sem histórico de pagamento ainda' : `Pontualidade ${c.score}/100 · atraso médio de ${String(c.atraso_medio).replace('.', ',')} dia(s)`);

function Ficha({ id, onFechar, onEditar }) {
  const { dados: r, carregando, erro, recarregar } = useDados(`/clientes/${id}/resumo`);
  const [aba, setAba] = useState('cobrancas');
  const c = r?.cliente;
  const fone = soDigitos(c?.telefone);
  return (
    <Gaveta onFechar={onFechar} rotulo={c ? `Ficha de ${c.nome}` : 'Ficha do cliente'}>
      <Estado dados={r} carregando={carregando} erro={erro} recarregar={recarregar} curto>
        {c && (
          <>
            <header className="ficha-cab">
              <span className="avatar grande">{iniciais(c.fantasia || c.nome)}</span>
              <div className="ficha-nome">
                <h2>{c.nome}</h2>
                <p>{[c.fantasia !== c.nome ? c.fantasia : null, mascaraDoc(c.documento)].filter(Boolean).join(' · ')}</p>
                <div className="linha quebra">
                  {!c.ativo && <Selo tom="neutro">Inativo</Selo>}
                  {String(c.tags || '').split(',').map((t) => t.trim()).filter(Boolean).map((t) => <Selo key={t}>{t}</Selo>)}
                </div>
              </div>
              <BotaoIcone icone="x" titulo="Fechar" onClick={onFechar} />
            </header>

            <div className="linha quebra ficha-acoes">
              <Botao pequeno icone="mais" onClick={() => ir(`/receber?novo=1&cliente=${c.id}`)}>Cobrança</Botao>
              <Botao pequeno icone="agenda" onClick={() => ir(`/agenda?novo=1&cliente=${c.id}`)}>Agendar</Botao>
              <Botao pequeno icone="notas" onClick={() => ir(`/notas?novo=1&cliente=${c.id}`)}>Emitir nota</Botao>
              {fone.length >= 10 && (
                <a className="btn pequeno" href={`https://wa.me/55${fone}`} target="_blank" rel="noreferrer"><Icone nome="whatsapp" tam={15} /><span>WhatsApp</span></a>
              )}
              <Botao pequeno icone="editar" onClick={() => onEditar(c)}>Editar</Botao>
            </div>

            <div className="grade c2 ficha-kpis">
              <Kpi rotulo="Mensalidade" valor={brl(c.mensalidade)} detalhe={plural(r.assinaturas.filter((a) => a.ativo).length, 'recorrência ativa', 'recorrências ativas')} />
              <Kpi rotulo="Em aberto" valor={brl(c.em_aberto)} tom={c.atrasadas ? 'critico' : ''} detalhe={c.atrasadas ? `${brl(c.valor_atrasado)} em atraso` : 'Nada vencido'} />
              <Kpi rotulo="Total já pago" valor={brl(r.total_pago)} detalhe="Desde o início" />
              <Kpi rotulo="Perfil de pagador" valor={c.grau === 'Novo' ? 'Novo' : `Nota ${c.grau}`} detalhe={descricaoGrau(c)} />
            </div>

            <Fichas
              valor={aba}
              onMudar={setAba}
              opcoes={[
                { valor: 'cobrancas', nome: 'Cobranças', conta: r.cobrancas.length },
                { valor: 'notas', nome: 'Notas', conta: r.notas.length },
                { valor: 'agenda', nome: 'Agenda', conta: r.eventos.length },
                { valor: 'historico', nome: 'Histórico' },
                { valor: 'dados', nome: 'Dados' },
              ]}
            />

            <div className="ficha-corpo">
              {aba === 'cobrancas' && (r.cobrancas.length ? (
                <table className="tabela compacta">
                  <tbody>
                    {r.cobrancas.map((x) => (
                      <tr key={x.id}>
                        <td><strong>{x.descricao}</strong><span className="sub">Vence em {dataBR(x.vencimento)}{x.pago_em ? ` · pago em ${dataBR(x.pago_em)}` : ''}</span></td>
                        <td className="num">{brl(x.valor)}</td>
                        <td className="num"><SeloSituacao situacao={x.situacao} dias={x.dias_atraso} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <Vazio icone="receber" titulo="Nenhuma cobrança" texto="As cobranças deste cliente aparecem aqui." />)}

              {aba === 'notas' && (r.notas.length ? (
                <table className="tabela compacta">
                  <tbody>
                    {r.notas.map((n) => (
                      <tr key={n.id}>
                        <td><strong>NFS-e nº {n.numero}</strong><span className="sub">{n.descricao} · {dataBR(n.emitida_em)}</span></td>
                        <td className="num">{brl(n.valor)}</td>
                        <td className="num"><Selo tom={n.status === 'cancelada' ? 'neutro' : 'info'}>{n.status === 'simulada' ? 'Simulação' : n.status}</Selo></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <Vazio icone="notas" titulo="Nenhuma nota emitida" />)}

              {aba === 'agenda' && (r.eventos.length ? (
                <ul className="lista">
                  {r.eventos.map((e) => (
                    <li key={e.id} className="lista-item">
                      <div className="lista-texto"><strong>{e.titulo}</strong><span>{e.local || 'Sem local'}</span></div>
                      <div className="lista-fim"><strong>{dataCurta(e.inicio)}</strong><span>{hora(e.inicio)}</span></div>
                    </li>
                  ))}
                </ul>
              ) : <Vazio icone="agenda" titulo="Nenhum compromisso com este cliente" />)}

              {aba === 'historico' && (r.atividades.length ? (
                <ul className="linha-tempo">
                  {r.atividades.map((a) => (
                    <li key={a.id}><i className={a.tipo} /><div><span>{a.descricao}</span><small>{dataBR(a.criado_em)} às {hora(a.criado_em.replace(' ', 'T'))}</small></div></li>
                  ))}
                </ul>
              ) : <Vazio icone="relogio" titulo="Sem histórico ainda" texto="Pagamentos, mensagens e notas ficam registrados aqui." />)}

              {aba === 'dados' && (
                <dl className="dados">
                  <dt>Contato</dt><dd>{c.contato || '-'}</dd>
                  <dt>WhatsApp</dt><dd>{c.telefone || '-'}</dd>
                  <dt>E-mail</dt><dd>{c.email || '-'}</dd>
                  <dt>Endereço</dt><dd>{[[c.endereco, c.numero].filter(Boolean).join(', '), c.bairro, [c.cidade, c.uf].filter(Boolean).join('/'), c.cep].filter(Boolean).join(' · ') || '-'}</dd>
                  <dt>Cliente desde</dt><dd>{dataBR(c.criado_em)}</dd>
                  <dt>Observações</dt><dd>{c.observacoes || '-'}</dd>
                </dl>
              )}
            </div>
          </>
        )}
      </Estado>
    </Gaveta>
  );
}

export default function Clientes({ params }) {
  const { dados, carregando, erro, recarregar } = useDados('/clientes');
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('ativos');
  const [form, setForm] = useState(null);
  const [aberto, setAberto] = useState(null);
  const { confirmar } = useUI();
  const acao = useAcao();

  useEffect(() => {
    if (params.get('novo')) setForm({ tipo: 'PJ', ativo: 1 });
    if (params.get('id')) setAberto(Number(params.get('id')));
  }, [params]);

  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return (dados || []).filter((c) => {
      if (filtro === 'ativos' && !c.ativo) return false;
      if (filtro === 'atraso' && !c.atrasadas) return false;
      if (filtro === 'inativos' && c.ativo) return false;
      return !t || [c.nome, c.fantasia, c.contato, c.documento, c.tags, c.email].some((x) => String(x || '').toLowerCase().includes(t));
    });
  }, [dados, busca, filtro]);

  const conta = (f) => (dados || []).filter(f).length;

  const salvar = async (v) => {
    const corpo = { ...v, documento: soDigitos(v.documento) };
    if (v.id) await api.put(`/clientes/${v.id}`, corpo);
    else await api.post('/clientes', corpo);
    recarregar();
  };

  const excluir = async (c) => {
    if (!(await confirmar({ titulo: `Excluir ${c.nome}?`, texto: 'O cadastro será removido. Clientes com cobranças ou notas não podem ser excluídos, apenas inativados.', confirmar: 'Excluir', perigo: true }))) return;
    if ((await acao(() => api.del(`/clientes/${c.id}`), 'Cliente excluído.')) !== undefined) {
      setForm(null);
      setAberto(null);
      recarregar();
    }
  };

  return (
    <>
      <Cabecalho titulo="Clientes" sub="Cadastro, situação financeira e histórico de cada cliente.">
        <Botao variante="primario" icone="mais" onClick={() => setForm({ tipo: 'PJ', ativo: 1 })}>Novo cliente</Botao>
      </Cabecalho>

      <div className="barra-filtros">
        <label className="busca-campo">
          <Icone nome="busca" tam={16} />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, CNPJ, contato ou etiqueta" aria-label="Buscar clientes" />
        </label>
        <Fichas
          valor={filtro}
          onMudar={setFiltro}
          opcoes={[
            { valor: 'ativos', nome: 'Ativos', conta: conta((c) => c.ativo) },
            { valor: 'atraso', nome: 'Em atraso', conta: conta((c) => c.atrasadas) },
            { valor: 'inativos', nome: 'Inativos', conta: conta((c) => !c.ativo) },
            { valor: 'todos', nome: 'Todos' },
          ]}
        />
      </div>

      <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar}>
        <Cartao semPad>
          {lista.length ? (
            <table className="tabela">
              <thead>
                <tr><th scope="col">Cliente</th><th scope="col">Contato</th><th scope="col" className="num">Mensalidade</th><th scope="col" className="num">Em aberto</th><th scope="col">Situação</th><th scope="col">Pagador</th></tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id} className="linha-clicavel" onClick={() => setAberto(c.id)}>
                    <td>
                      <div className="celula-cliente">
                        <span className="avatar">{iniciais(c.fantasia || c.nome)}</span>
                        {/* o nome é um botão: abre a ficha também pelo teclado (o clique na linha continua valendo) */}
                        <div><button type="button" className="link-linha" aria-haspopup="dialog">{c.nome}</button><span className="sub">{mascaraDoc(c.documento) || 'Sem documento'}</span></div>
                      </div>
                    </td>
                    <td>{c.contato || '-'}<span className="sub">{c.telefone || c.email || ''}</span></td>
                    <td className="num">{c.mensalidade ? brl(c.mensalidade) : '-'}</td>
                    <td className="num">{c.em_aberto ? brl(c.em_aberto) : '-'}</td>
                    <td>
                      {!c.ativo ? <Selo>Inativo</Selo> : c.atrasadas ? <Selo tom="critico" icone="alerta">{plural(c.atrasadas, 'vencida', 'vencidas')}</Selo> : <Selo tom="ok" icone="check">Em dia</Selo>}
                    </td>
                    <td><span title={descricaoGrau(c)}><Selo tom={GRAU[c.grau]}>{c.grau === 'Novo' ? 'Novo' : `Nota ${c.grau}`}</Selo></span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Vazio icone="clientes" titulo={dados?.length ? 'Nenhum cliente neste filtro' : 'Nenhum cliente cadastrado'} texto={dados?.length ? 'Ajuste a busca ou o filtro.' : 'Cadastre o primeiro cliente. Com o CNPJ, o sistema preenche o resto.'}>
              {!dados?.length && <Botao variante="primario" icone="mais" onClick={() => setForm({ tipo: 'PJ', ativo: 1 })}>Novo cliente</Botao>}
            </Vazio>
          )}
        </Cartao>
      </Estado>

      {aberto && !form && <Ficha id={aberto} onFechar={() => setAberto(null)} onEditar={(c) => setForm({ ...c, documento: mascaraDoc(c.documento) })} />}

      {form && (
        <ModalForm
          titulo={form.id ? 'Editar cliente' : 'Novo cliente'}
          campos={CAMPOS}
          inicial={form}
          largura={720}
          onSalvar={salvar}
          onFechar={() => setForm(null)}
          onExcluir={form.id ? () => excluir(form) : undefined}
          antes={(v, setV) => <BuscaCnpj v={v} setV={setV} />}
        />
      )}
    </>
  );
}
