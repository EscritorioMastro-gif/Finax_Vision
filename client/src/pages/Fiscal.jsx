import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../contexto.js';
import {
  useDados, useUI, useAcao, Cabecalho, Cartao, Kpi, Botao, BotaoIcone, Icone, Selo, Estado, Vazio, Fichas,
  Modal, ModalForm, Campo, EntradaMoeda, ir,
} from '../ui.jsx';
import { brl, num, dataBR, hojeISO, mesAtual, somaDias, mascaraDoc, mascaraCodigo, soDigitos, plural, FORMAS, nomeForma } from '../util.js';

// ====================================================================== Seletor do código de tributação nacional
// Mostra primeiro os códigos que correspondem ao CNAE da empresa; a busca cobre o resto da lista.
export function SeletorCodigo({ valor, onMudar }) {
  const { dados: sugestoes } = useDados('/fiscal/sugestoes');
  const [termo, setTermo] = useState('');
  const t = termo.trim();
  const { dados: achados } = useDados(t.length >= 2 ? `/fiscal/codigos?q=${encodeURIComponent(t)}` : null);
  const { dados: doValor } = useDados(valor ? `/fiscal/codigos?q=${valor}` : null);
  const sugeridos = useMemo(() => {
    const m = new Map();
    (sugestoes || []).forEach((s) => s.codigos.forEach((c) => m.set(c.codigo, c)));
    return [...m.values()];
  }, [sugestoes]);

  if (valor) {
    const atual = sugeridos.find((c) => c.codigo === valor) || (doValor || []).find((c) => c.codigo === valor) || { codigo: valor, descricao: 'Código informado manualmente' };
    return (
      <div className="codigo-atual">
        <div>
          <strong>{mascaraCodigo(atual.codigo)}</strong>
          <span>{atual.descricao}</span>
        </div>
        <Botao pequeno onClick={() => onMudar('')}>Trocar</Botao>
      </div>
    );
  }

  const digitos = soDigitos(t);
  return (
    <div className="seletor-codigo">
      {sugeridos.length > 0 && (
        <>
          <span className="mini-rotulo">Correspondem ao CNAE da sua empresa</span>
          <div className="chips">
            {sugeridos.map((c) => (
              <button type="button" className="chip" key={c.codigo} onClick={() => onMudar(c.codigo)} title={c.descricao}>
                <b>{mascaraCodigo(c.codigo)}</b>
                <span>{c.descricao}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <label className="busca-campo">
        <Icone nome="busca" tam={16} />
        <input value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Buscar outro serviço por palavra ou número (ex.: consultoria, 17.01)" aria-label="Buscar código de serviço" />
      </label>
      {t.length >= 2 && achados && (
        <div className="resultados">
          {achados.slice(0, 8).map((c) => (
            <button type="button" key={c.codigo} className="resultado" onClick={() => { onMudar(c.codigo); setTermo(''); }}>
              <b>{mascaraCodigo(c.codigo)}</b>
              <span>{c.descricao}</span>
            </button>
          ))}
          {!achados.length && (digitos.length === 6 ? (
            <button type="button" className="resultado" onClick={() => onMudar(digitos)}><b>{mascaraCodigo(digitos)}</b><span>Usar este código mesmo assim</span></button>
          ) : (
            <p className="mudo">Nenhum serviço encontrado. Se você já sabe o código, digite os 6 números.</p>
          ))}
        </div>
      )}
    </div>
  );
}

// ====================================================================== Notas fiscais
function ModalEmitir({ clienteInicial, onFechar, onFeito }) {
  const { dados: clientes } = useDados('/clientes');
  const { dados: servicos } = useDados('/servicos');
  const app = useApp();
  const { avisar } = useUI();
  const [emitindo, setEmitindo] = useState(false);
  const [erro, setErro] = useState('');
  const [v, setV] = useState({ modo: clienteInicial ? 'cliente' : 'avulso', cliente_id: clienteInicial || '', tomador_nome: '', tomador_doc: '', servico_id: '', ctribnac: '', descricao: '', valor: 0 });
  const aliquota = Number(app.fiscal?.aliquota_iss) || 0;

  const escolherServico = (idServico) => {
    const s = (servicos || []).find((x) => x.id === Number(idServico));
    setV(s ? { ...v, servico_id: idServico, ctribnac: s.ctribnac || v.ctribnac, descricao: s.nome, valor: s.preco || v.valor } : { ...v, servico_id: '' });
  };

  const emitir = async () => {
    setErro('');
    if (v.modo === 'cliente' && !v.cliente_id) return setErro('Escolha o cliente.');
    setEmitindo(true);
    try {
      const corpo = { descricao: v.descricao, ctribnac: v.ctribnac, valor: v.valor };
      if (v.modo === 'cliente') corpo.cliente_id = v.cliente_id;
      else Object.assign(corpo, { tomador_nome: v.tomador_nome, tomador_doc: v.tomador_doc });
      const n = await api.post('/notas', corpo);
      avisar(`NFS-e nº ${n.numero} gerada em simulação.`);
      onFeito();
      onFechar();
    } catch (e) {
      setErro(e.message);
      setEmitindo(false);
    }
    return undefined;
  };

  return (
    <Modal
      titulo="Emitir nota avulsa"
      sub="Só o essencial: para quem, qual serviço e quanto."
      onFechar={onFechar}
      largura={640}
      rodape={
        <>
          <span className="mudo">ISS estimado ({num(aliquota, 2)}%): <strong>{brl((v.valor * aliquota) / 100)}</strong></span>
          <span className="espaco" />
          <Botao variante="fantasma" onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" icone="notas" carregando={emitindo} onClick={emitir}>Emitir nota</Botao>
        </>
      }
    >
      <div className="form-grade">
        <Campo rotulo="Tomador do serviço" bloco>
          <Fichas valor={v.modo} onMudar={(m) => setV({ ...v, modo: m })} opcoes={[{ valor: 'avulso', nome: 'Cliente esporádico' }, { valor: 'cliente', nome: 'Cliente cadastrado' }]} />
        </Campo>
        {v.modo === 'cliente' ? (
          <Campo rotulo="Cliente *">
            <select className="entrada" value={v.cliente_id} onChange={(e) => setV({ ...v, cliente_id: e.target.value })}>
              <option value="">Escolha o cliente</option>
              {(clientes || []).filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
        ) : (
          <>
            <Campo rotulo="Nome ou razão social *" col={7}><input className="entrada" value={v.tomador_nome} onChange={(e) => setV({ ...v, tomador_nome: e.target.value })} /></Campo>
            <Campo rotulo="CPF ou CNPJ" col={5}><input className="entrada" inputMode="numeric" value={v.tomador_doc} onChange={(e) => setV({ ...v, tomador_doc: mascaraDoc(e.target.value) })} /></Campo>
          </>
        )}
        <Campo rotulo="Serviço da tabela de preços" dica="Opcional. Preenche descrição, valor e código de uma vez.">
          <select className="entrada" value={v.servico_id} onChange={(e) => escolherServico(e.target.value)}>
            <option value="">Escolher depois ou digitar abaixo</option>
            {(servicos || []).filter((s) => s.ativo).map((s) => <option key={s.id} value={s.id}>{s.nome} · {brl(s.preco)}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Código de tributação nacional *" bloco>
          <SeletorCodigo valor={v.ctribnac} onMudar={(c) => setV({ ...v, ctribnac: c })} />
        </Campo>
        <Campo rotulo="Descrição do serviço *" col={8}><input className="entrada" value={v.descricao} onChange={(e) => setV({ ...v, descricao: e.target.value })} placeholder="Ex.: Declaração de IRPF 2026" /></Campo>
        <Campo rotulo="Valor *" col={4}><EntradaMoeda valor={v.valor} onMudar={(x) => setV({ ...v, valor: x })} /></Campo>
      </div>
      {erro && <p className="erro-form">{erro}</p>}
    </Modal>
  );
}

function ModalXml({ nota, onFechar }) {
  const [xml, setXml] = useState('Carregando...');
  useEffect(() => {
    fetch(`/api/notas/${nota.id}/xml`).then((r) => r.text()).then(setXml).catch(() => setXml('Não foi possível carregar o XML.'));
  }, [nota.id]);
  return (
    <Modal
      titulo={`XML da DPS · nota nº ${nota.numero}`}
      sub={nota.id_dps}
      onFechar={onFechar}
      largura={780}
      rodape={
        <>
          <span className="espaco" />
          <a className="btn" href={`/api/notas/${nota.id}/xml?baixar=1`}><Icone nome="baixar" tam={17} /><span>Baixar XML</span></a>
          <Botao variante="primario" onClick={onFechar}>Fechar</Botao>
        </>
      }
    >
      <pre className="xml">{xml}</pre>
    </Modal>
  );
}

const ORIGEM = { manual: 'Avulsa', automatica: 'Automática', lote: 'Em lote' };

export function Notas({ params }) {
  const { dados, carregando, erro, recarregar } = useDados('/notas');
  const [modal, setModal] = useState(null);
  const [emitindo, setEmitindo] = useState(false);
  const { confirmar, avisar } = useUI();
  const acao = useAcao();

  useEffect(() => {
    if (params.get('novo')) setModal({ tipo: 'emitir', cliente: params.get('cliente') || '' });
  }, [params]);

  const notas = dados?.notas || [];
  const pendentes = dados?.pendentes || [];
  const doMes = notas.filter((n) => n.status !== 'cancelada' && String(n.emitida_em).slice(0, 7) === mesAtual());
  const cert = dados?.certificado;

  const emitirLote = async () => {
    setEmitindo(true);
    const r = await acao(() => api.post('/notas/lote'));
    if (r) avisar(`${plural(r.emitidas, 'nota gerada', 'notas geradas')} em simulação.`);
    setEmitindo(false);
    recarregar();
  };

  const cancelar = async (n) => {
    if (!(await confirmar({ titulo: `Cancelar a nota nº ${n.numero}?`, texto: `${n.tomador_nome} · ${brl(n.valor)}. A cobrança vinculada volta para a fila de emissão.`, confirmar: 'Cancelar nota', perigo: true }))) return;
    await acao(() => api.post(`/notas/${n.id}/cancelar`), 'Nota cancelada.');
    recarregar();
  };

  return (
    <>
      <Cabecalho titulo="Notas fiscais de serviço" sub="NFS-e no padrão nacional: automática para quem pagou, ou avulsa em poucos campos.">
        <Botao variante="primario" icone="mais" onClick={() => setModal({ tipo: 'emitir', cliente: '' })}>Emitir nota avulsa</Botao>
      </Cabecalho>

      <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar}>
        <div className="pilha">
          <div className="faixa-info">
            <Icone nome="info" tam={18} />
            <div>
              <strong>Ambiente de simulação</strong>
              <p>
                As notas são numeradas, o ISS é calculado e o XML da DPS é montado no leiaute nacional, mas nada é assinado nem enviado à Sefin Nacional ainda.
                A transmissão real é a próxima etapa e usa o certificado A1 da empresa.
              </p>
            </div>
            {cert ? (
              <Selo tom={cert.situacao === 'ok' ? 'ok' : cert.situacao === 'atencao' ? 'alerta' : 'critico'} icone="escudo">
                {cert.situacao === 'vencido' ? 'Certificado vencido' : `Certificado válido por ${plural(cert.dias_restantes, 'dia', 'dias')}`}
              </Selo>
            ) : (
              <Botao pequeno icone="escudo" onClick={() => ir('/empresa')}>Importar certificado</Botao>
            )}
          </div>

          <div className="grade c4">
            <Cartao><Kpi rotulo="Notas no mês" valor={doMes.length} detalhe="Emitidas e válidas" /></Cartao>
            <Cartao><Kpi rotulo="Faturado no mês" valor={brl(doMes.reduce((t, n) => t + n.valor, 0))} detalhe="Soma das notas do mês" /></Cartao>
            <Cartao><Kpi rotulo="ISS estimado" valor={brl(doMes.reduce((t, n) => t + (n.iss || 0), 0))} detalhe={`Alíquota de ${num(dados?.fiscal?.aliquota_iss, 2)}%`} /></Cartao>
            <Cartao><Kpi rotulo="Aguardando emissão" valor={pendentes.length} tom={pendentes.length ? 'alerta' : ''} detalhe={pendentes.length ? brl(pendentes.reduce((t, c) => t + (c.valor_pago || c.valor), 0)) : 'Fila vazia'} /></Cartao>
          </div>

          {pendentes.length > 0 && (
            <Cartao titulo={`Pagaram e ainda não têm nota (${pendentes.length})`} acoes={<Botao variante="primario" icone="raio" carregando={emitindo} onClick={emitirLote}>Emitir todas</Botao>}>
              <ul className="lista">
                {pendentes.map((c) => (
                  <li key={c.id} className="lista-item">
                    <div className="lista-texto"><strong>{c.cliente_nome}</strong><span>{c.descricao} · pago em {dataBR(c.pago_em)}</span></div>
                    <div className="lista-fim"><strong>{brl(c.valor_pago || c.valor)}</strong></div>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}

          <Cartao semPad>
            {notas.length ? (
              <table className="tabela">
                <thead>
                  <tr><th scope="col">Nº</th><th scope="col">Emissão</th><th scope="col">Tomador</th><th scope="col">Serviço</th><th scope="col" className="num">Valor</th><th scope="col" className="num">ISS</th><th scope="col">Situação</th><th scope="col" className="num">Ações</th></tr>
                </thead>
                <tbody>
                  {notas.map((n) => (
                    <tr key={n.id} className={n.status === 'cancelada' ? 'linha-apagada' : ''}>
                      <td className="forte">{n.numero}</td>
                      <td>{dataBR(n.emitida_em)}<span className="sub">{ORIGEM[n.origem] || n.origem}</span></td>
                      <td><strong>{n.tomador_nome}</strong><span className="sub">{mascaraDoc(n.tomador_doc) || 'Sem documento'}</span></td>
                      <td>{n.descricao}<span className="sub">Código {mascaraCodigo(n.ctribnac)}</span></td>
                      <td className="num forte">{brl(n.valor)}</td>
                      <td className="num">{brl(n.iss)}</td>
                      <td>{n.status === 'cancelada' ? <Selo icone="x">Cancelada</Selo> : <Selo tom="info">Simulação</Selo>}</td>
                      <td className="num">
                        <div className="acoes">
                          <BotaoIcone icone="codigo" titulo="Ver XML da DPS" onClick={() => setModal({ tipo: 'xml', nota: n })} />
                          <a className="btn-icone" href={`/api/notas/${n.id}/xml?baixar=1`} title="Baixar XML" aria-label="Baixar XML"><Icone nome="baixar" tam={17} /></a>
                          {n.status !== 'cancelada' && <BotaoIcone icone="x" titulo="Cancelar nota" onClick={() => cancelar(n)} />}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Vazio icone="notas" titulo="Nenhuma nota emitida ainda" texto="Quando um cliente pagar, a nota aparece na fila acima. Para clientes esporádicos, use Emitir nota avulsa." />
            )}
          </Cartao>
        </div>
      </Estado>

      {modal?.tipo === 'emitir' && <ModalEmitir clienteInicial={modal.cliente} onFechar={() => setModal(null)} onFeito={recarregar} />}
      {modal?.tipo === 'xml' && <ModalXml nota={modal.nota} onFechar={() => setModal(null)} />}
    </>
  );
}

// ====================================================================== Orçamentos e recibos
const STATUS_ORC = { rascunho: ['neutro', 'Rascunho'], enviado: ['info', 'Enviado'], aprovado: ['ok', 'Aprovado'], recusado: ['critico', 'Recusado'] };

function EditorOrcamento({ inicial, clientes, servicos, onFechar, onSalvo, onExcluir }) {
  const [v, setV] = useState(inicial);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const subtotal = v.itens.reduce((t, i) => t + (Number(i.qtd) || 0) * (Number(i.preco) || 0), 0);
  const total = Math.max(0, subtotal - (Number(v.desconto) || 0));

  const adicionar = (idServico) => {
    const s = servicos.find((x) => x.id === Number(idServico));
    setV({ ...v, itens: [...v.itens, s ? { servico_id: s.id, nome: s.nome, descricao: s.descricao || '', qtd: 1, preco: s.preco } : { servico_id: null, nome: '', descricao: '', qtd: 1, preco: 0 }] });
  };
  const mudarItem = (i, campo, valor) => setV({ ...v, itens: v.itens.map((it, k) => (k === i ? { ...it, [campo]: valor } : it)) });
  const removerItem = (i) => setV({ ...v, itens: v.itens.filter((_, k) => k !== i) });

  const salvar = async (abrirPdf) => {
    setErro('');
    setSalvando(true);
    // A aba do PDF é aberta antes da chamada para não ser barrada pelo bloqueador de pop-ups.
    const aba = abrirPdf ? window.open('about:blank', '_blank') : null;
    try {
      const corpo = { cliente_id: v.cliente_id || null, cliente_nome: v.cliente_nome, itens: v.itens, desconto: v.desconto, validade: v.validade, observacoes: v.observacoes };
      const o = v.id ? await api.put(`/orcamentos/${v.id}`, corpo) : await api.post('/orcamentos', corpo);
      if (aba) aba.location.href = `/api/orcamentos/${o.id}/pdf`;
      onSalvo(o);
      onFechar();
    } catch (e) {
      if (aba) aba.close();
      setErro(e.message);
      setSalvando(false);
    }
  };

  return (
    <Modal
      titulo={v.id ? `Orçamento nº ${v.numero}` : 'Novo orçamento'}
      sub="Monte a proposta com os serviços da tabela de preços e exporte em PDF."
      onFechar={onFechar}
      largura={880}
      rodape={
        <>
          {onExcluir && <Botao variante="fantasma perigo" icone="lixo" onClick={onExcluir}>Excluir</Botao>}
          <span className="espaco" />
          <Botao variante="fantasma" onClick={onFechar}>Cancelar</Botao>
          <Botao carregando={salvando} onClick={() => salvar(false)}>Salvar</Botao>
          <Botao variante="primario" icone="pdf" carregando={salvando} onClick={() => salvar(true)}>Salvar e abrir PDF</Botao>
        </>
      }
    >
      <div className="form-grade">
        <Campo rotulo="Cliente cadastrado" col={6}>
          <select className="entrada" value={v.cliente_id || ''} onChange={(e) => setV({ ...v, cliente_id: e.target.value })}>
            <option value="">Ainda não é cliente (digitar o nome)</option>
            {clientes.filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </Campo>
        {!v.cliente_id && (
          <Campo rotulo="Nome do interessado *" col={6}><input className="entrada" value={v.cliente_nome || ''} onChange={(e) => setV({ ...v, cliente_nome: e.target.value })} /></Campo>
        )}
      </div>

      <table className="tabela itens-orc">
        <thead>
          <tr><th scope="col">Serviço</th><th scope="col" className="num">Qtd</th><th scope="col" className="num">Valor unitário</th><th scope="col" className="num">Total</th><th scope="col"><span className="sr">Ações</span></th></tr>
        </thead>
        <tbody>
          {v.itens.map((it, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <tr key={i}>
              <td>
                <input className="entrada" value={it.nome} onChange={(e) => mudarItem(i, 'nome', e.target.value)} placeholder="Nome do serviço" aria-label="Nome do serviço" />
                <input className="entrada fina" value={it.descricao} onChange={(e) => mudarItem(i, 'descricao', e.target.value)} placeholder="Detalhe (opcional)" aria-label="Detalhe do serviço" />
              </td>
              <td className="num"><input className="entrada curta" type="number" min="0" step="0.5" value={it.qtd} onChange={(e) => mudarItem(i, 'qtd', e.target.value)} aria-label="Quantidade" /></td>
              <td className="num"><EntradaMoeda valor={it.preco} onMudar={(x) => mudarItem(i, 'preco', x)} aria-label="Valor unitário" /></td>
              <td className="num forte">{brl((Number(it.qtd) || 0) * (Number(it.preco) || 0))}</td>
              <td className="num"><BotaoIcone icone="lixo" titulo="Remover item" onClick={() => removerItem(i)} /></td>
            </tr>
          ))}
          {!v.itens.length && <tr><td colSpan={5} className="mudo centro">Adicione serviços da tabela de preços ou um item livre.</td></tr>}
        </tbody>
      </table>

      <div className="orc-pe">
        <div className="orc-adicionar">
          <select className="entrada" value="" onChange={(e) => e.target.value && adicionar(e.target.value)} aria-label="Adicionar serviço da tabela">
            <option value="">+ Adicionar serviço da tabela de preços</option>
            {servicos.filter((s) => s.ativo).map((s) => <option key={s.id} value={s.id}>{s.nome} · {brl(s.preco)}</option>)}
          </select>
          <Botao icone="mais" onClick={() => adicionar(null)}>Item livre</Botao>
        </div>
        <div className="orc-totais">
          <div><span>Subtotal</span><strong>{brl(subtotal)}</strong></div>
          <div><span>Desconto</span><EntradaMoeda valor={v.desconto} onMudar={(x) => setV({ ...v, desconto: x })} aria-label="Desconto" /></div>
          <div className="total"><span>Total</span><strong>{brl(total)}</strong></div>
        </div>
      </div>

      <div className="form-grade">
        <Campo rotulo="Válido até" col={4}><input className="entrada" type="date" value={v.validade || ''} onChange={(e) => setV({ ...v, validade: e.target.value })} /></Campo>
        <Campo rotulo="Observações e condições" col={8}><textarea className="entrada" rows={2} value={v.observacoes || ''} onChange={(e) => setV({ ...v, observacoes: e.target.value })} placeholder="Forma de pagamento, prazo de entrega, o que está incluso..." /></Campo>
      </div>
      {erro && <p className="erro-form">{erro}</p>}
    </Modal>
  );
}

export function Orcamentos({ params }) {
  const [aba, setAba] = useState('orcamentos');
  const orc = useDados('/orcamentos');
  const rec = useDados('/recibos');
  const { dados: clientes } = useDados('/clientes');
  const { dados: servicos } = useDados('/servicos');
  const [modal, setModal] = useState(null);
  const { confirmar, avisar } = useUI();
  const acao = useAcao();
  const hoje = hojeISO();

  const novoOrc = () => setModal({ tipo: 'orc', o: { cliente_id: '', cliente_nome: '', itens: [], desconto: 0, validade: somaDias(hoje, 15), observacoes: '' } });

  useEffect(() => {
    if (params.get('novo')) novoOrc();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const mudarStatus = async (o, status) => {
    await acao(() => api.put(`/orcamentos/${o.id}`, { status }));
    orc.recarregar();
  };

  const aprovar = async (o) => {
    if (!(await confirmar({ titulo: `Aprovar o orçamento nº ${o.numero}?`, texto: `Será criada uma cobrança de ${brl(o.total)} para ${o.cliente_nome}, com vencimento em 7 dias. Você pode ajustar a cobrança depois.`, confirmar: 'Aprovar e gerar cobrança' }))) return;
    const r = await acao(() => api.post(`/orcamentos/${o.id}/aprovar`));
    if (r) avisar(`Orçamento aprovado. Cobrança de ${brl(r.cobranca.valor)} criada para ${dataBR(r.cobranca.vencimento)}.`);
    orc.recarregar();
  };

  const excluirOrc = async (o) => {
    if (!(await confirmar({ titulo: `Excluir o orçamento nº ${o.numero}?`, texto: o.cliente_nome, confirmar: 'Excluir', perigo: true }))) return;
    await acao(() => api.del(`/orcamentos/${o.id}`), 'Orçamento excluído.');
    setModal(null);
    orc.recarregar();
  };

  const excluirRec = async (r) => {
    if (!(await confirmar({ titulo: `Excluir o recibo nº ${r.numero}?`, texto: `${r.pagador_nome} · ${brl(r.valor)}`, confirmar: 'Excluir', perigo: true }))) return;
    await acao(() => api.del(`/recibos/${r.id}`), 'Recibo excluído.');
    rec.recarregar();
  };

  const camposRecibo = [
    { nome: 'cliente_id', rotulo: 'Cliente cadastrado', tipo: 'select', vazio: 'Outra pessoa (digitar abaixo)', opcoes: (clientes || []).map((c) => ({ valor: c.id, nome: c.nome })) },
    { nome: 'pagador_nome', rotulo: 'Nome de quem pagou', col: 7, quando: (x) => !x.cliente_id },
    { nome: 'pagador_doc', rotulo: 'CPF ou CNPJ', tipo: 'doc', col: 5, quando: (x) => !x.cliente_id },
    { nome: 'valor', rotulo: 'Valor recebido', tipo: 'moeda', col: 4, obrigatorio: true },
    { nome: 'data', rotulo: 'Data', tipo: 'date', col: 4 },
    { nome: 'forma', rotulo: 'Forma', tipo: 'select', col: 4, opcoes: FORMAS },
    { nome: 'referente', rotulo: 'Referente a', tipo: 'area', linhas: 2, exemplo: 'Ex.: Declaração de IRPF 2026' },
  ];

  const salvarRecibo = async (v) => {
    const r = await api.post('/recibos', { ...v, cliente_id: v.cliente_id || null, pagador_doc: soDigitos(v.pagador_doc) });
    avisar(`Recibo nº ${r.numero} gerado.`);
    rec.recarregar();
  };

  return (
    <>
      <Cabecalho titulo="Orçamentos e recibos" sub="Propostas montadas a partir da tabela de preços e recibos, tudo em PDF.">
        <Botao icone="mais" onClick={() => setModal({ tipo: 'recibo' })}>Novo recibo</Botao>
        <Botao variante="primario" icone="mais" onClick={novoOrc}>Novo orçamento</Botao>
      </Cabecalho>

      <div className="barra-filtros">
        <Fichas valor={aba} onMudar={setAba} opcoes={[{ valor: 'orcamentos', nome: 'Orçamentos', conta: orc.dados?.length }, { valor: 'recibos', nome: 'Recibos', conta: rec.dados?.length }]} />
      </div>

      {aba === 'orcamentos' ? (
        <Estado {...orc}>
          <Cartao semPad>
            {orc.dados?.length ? (
              <table className="tabela">
                <thead>
                  <tr><th scope="col">Nº</th><th scope="col">Cliente</th><th scope="col">Serviços</th><th scope="col" className="num">Total</th><th scope="col">Validade</th><th scope="col">Situação</th><th scope="col" className="num">Ações</th></tr>
                </thead>
                <tbody>
                  {orc.dados.map((o) => {
                    const [tom, nome] = STATUS_ORC[o.status] || STATUS_ORC.rascunho;
                    const vencido = o.status === 'enviado' && o.validade && o.validade < hoje;
                    return (
                      <tr key={o.id}>
                        <td className="forte">{String(o.numero).padStart(4, '0')}</td>
                        <td><strong>{o.cliente_nome}</strong><span className="sub">{o.cliente_id ? 'Cliente cadastrado' : 'Ainda não é cliente'}</span></td>
                        <td>{o.itens[0]?.nome || '-'}{o.itens.length > 1 && <span className="sub">e mais {plural(o.itens.length - 1, 'item', 'itens')}</span>}</td>
                        <td className="num forte">{brl(o.total)}</td>
                        <td>{dataBR(o.validade)}</td>
                        <td>{vencido ? <Selo tom="alerta" icone="relogio">Validade vencida</Selo> : <Selo tom={tom}>{nome}</Selo>}</td>
                        <td className="num">
                          <div className="acoes">
                            {o.status === 'rascunho' && <Botao pequeno icone="enviar" onClick={() => mudarStatus(o, 'enviado')}>Marcar enviado</Botao>}
                            {o.status === 'enviado' && <Botao pequeno variante="primario" icone="check" onClick={() => aprovar(o)}>Aprovar</Botao>}
                            <a className="btn-icone" href={`/api/orcamentos/${o.id}/pdf`} target="_blank" rel="noreferrer" title="Abrir PDF" aria-label="Abrir PDF"><Icone nome="pdf" tam={17} /></a>
                            <BotaoIcone icone="editar" titulo="Editar" onClick={() => setModal({ tipo: 'orc', o: { ...o, cliente_id: o.cliente_id || '' } })} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <Vazio icone="orcamentos" titulo="Nenhum orçamento ainda" texto="Monte uma proposta em segundos com os serviços da tabela de preços.">
                <Botao variante="primario" icone="mais" onClick={novoOrc}>Novo orçamento</Botao>
              </Vazio>
            )}
          </Cartao>
        </Estado>
      ) : (
        <Estado {...rec}>
          <Cartao semPad>
            {rec.dados?.length ? (
              <table className="tabela">
                <thead>
                  <tr><th scope="col">Nº</th><th scope="col">Pagador</th><th scope="col">Referente a</th><th scope="col">Data</th><th scope="col">Forma</th><th scope="col" className="num">Valor</th><th scope="col" className="num">Ações</th></tr>
                </thead>
                <tbody>
                  {rec.dados.map((r) => (
                    <tr key={r.id}>
                      <td className="forte">{String(r.numero).padStart(4, '0')}</td>
                      <td><strong>{r.pagador_nome}</strong><span className="sub">{mascaraDoc(r.pagador_doc)}</span></td>
                      <td>{r.referente || '-'}</td>
                      <td>{dataBR(r.data)}</td>
                      <td>{nomeForma(r.forma)}</td>
                      <td className="num forte">{brl(r.valor)}</td>
                      <td className="num">
                        <div className="acoes">
                          <a className="btn pequeno" href={`/api/recibos/${r.id}/pdf`} target="_blank" rel="noreferrer"><Icone nome="pdf" tam={15} /><span>PDF</span></a>
                          <BotaoIcone icone="lixo" titulo="Excluir recibo" onClick={() => excluirRec(r)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Vazio icone="pdf" titulo="Nenhum recibo emitido" texto="Gere o recibo ao registrar um pagamento em Contas a receber, ou crie um recibo avulso.">
                <Botao variante="primario" icone="mais" onClick={() => setModal({ tipo: 'recibo' })}>Novo recibo</Botao>
              </Vazio>
            )}
          </Cartao>
        </Estado>
      )}

      {modal?.tipo === 'orc' && clientes && servicos && (
        <EditorOrcamento
          inicial={modal.o}
          clientes={clientes}
          servicos={servicos}
          onFechar={() => setModal(null)}
          onSalvo={(o) => { avisar(`Orçamento nº ${o.numero} salvo.`); orc.recarregar(); }}
          onExcluir={modal.o.id ? () => excluirOrc(modal.o) : undefined}
        />
      )}
      {modal?.tipo === 'recibo' && (
        <ModalForm
          titulo="Novo recibo"
          campos={camposRecibo}
          inicial={{ cliente_id: '', pagador_nome: '', pagador_doc: '', valor: 0, data: hoje, forma: 'pix', referente: '' }}
          textoSalvar="Gerar recibo"
          onSalvar={(v) => salvarRecibo(v).then(() => setAba('recibos'))}
          onFechar={() => setModal(null)}
        />
      )}
    </>
  );
}

// ====================================================================== Tabela de serviços (preços)
export function Servicos() {
  const { dados, carregando, erro, recarregar } = useDados('/servicos');
  const app = useApp();
  const [form, setForm] = useState(null);
  const { confirmar, avisar } = useUI();
  const acao = useAcao();

  const campos = [
    { nome: 'nome', rotulo: 'Serviço', obrigatorio: true, col: 12, exemplo: 'Ex.: Honorários contábeis mensais' },
    { nome: 'descricao', rotulo: 'Descrição para orçamentos', col: 12 },
    { nome: 'preco', rotulo: 'Preço', tipo: 'moeda', col: 6 },
    { nome: 'unidade', rotulo: 'Unidade', tipo: 'select', col: 6, opcoes: ['un', 'mês', 'hora', 'func.', '%', 'diária'].map((u) => ({ valor: u, nome: u })) },
    { nome: 'ctribnac', rotulo: 'Código de tributação nacional (para a NFS-e)', tipo: 'livre', render: (v, set) => <SeletorCodigo valor={v} onMudar={set} /> },
    { nome: 'ativo', tipo: 'sim', texto: 'Disponível para novos orçamentos e cobranças' },
  ];

  const salvar = async (v) => {
    if (v.id) await api.put(`/servicos/${v.id}`, v);
    else await api.post('/servicos', v);
    recarregar();
  };

  const excluir = async (s) => {
    if (!(await confirmar({ titulo: `Excluir "${s.nome}"?`, texto: 'Cobranças e orçamentos já criados não são alterados.', confirmar: 'Excluir', perigo: true }))) return;
    await acao(() => api.del(`/servicos/${s.id}`), 'Serviço excluído.');
    setForm(null);
    recarregar();
  };

  const carregarModelo = async () => {
    const segmento = app.empresa?.segmento;
    if (!segmento) {
      avisar('Escolha o segmento da empresa em Minha empresa para carregar a tabela sugerida.', 'info');
      return ir('/empresa');
    }
    const r = await acao(() => api.post('/servicos-modelo', { segmento }));
    if (r) avisar(r.criados ? `${plural(r.criados, 'serviço adicionado', 'serviços adicionados')}. Ajuste os preços à sua realidade.` : 'A tabela sugerida já estava carregada.', r.criados ? 'ok' : 'info');
    return recarregar();
  };

  const novo = () => setForm({ nome: '', descricao: '', preco: 0, unidade: 'un', ctribnac: '', ativo: 1 });

  return (
    <>
      <Cabecalho titulo="Tabela de serviços" sub="Seus preços em um só lugar. Alimenta orçamentos, cobranças e o código da nota fiscal.">
        <Botao icone="baixar" onClick={carregarModelo}>Carregar tabela do meu segmento</Botao>
        <Botao variante="primario" icone="mais" onClick={novo}>Novo serviço</Botao>
      </Cabecalho>

      <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar}>
        <Cartao semPad>
          {dados?.length ? (
            <table className="tabela">
              <thead>
                <tr><th scope="col">Serviço</th><th scope="col" className="num">Preço</th><th scope="col">Unidade</th><th scope="col">Código nacional</th><th scope="col">Situação</th><th scope="col"><span className="sr">Ações</span></th></tr>
              </thead>
              <tbody>
                {dados.map((s) => (
                  <tr key={s.id} className="linha-clicavel" onClick={() => setForm({ ...s, ctribnac: s.ctribnac || '' })}>
                    <td><strong>{s.nome}</strong><span className="sub">{s.descricao}</span></td>
                    <td className="num forte">{s.preco ? brl(s.preco) : 'A combinar'}</td>
                    <td>{s.unidade === 'un' ? 'por unidade' : s.unidade === '%' ? 'percentual' : `por ${s.unidade}`}</td>
                    <td>{s.ctribnac ? <Selo tom="info">{mascaraCodigo(s.ctribnac)}</Selo> : <Selo tom="alerta" icone="alerta">Definir</Selo>}</td>
                    <td>{s.ativo ? <Selo tom="ok">Ativo</Selo> : <Selo>Inativo</Selo>}</td>
                    <td className="num"><BotaoIcone icone="editar" titulo="Editar" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Vazio icone="servicos" titulo="Tabela de serviços vazia" texto="Comece pela tabela sugerida para o seu segmento e ajuste os preços.">
              <Botao variante="primario" icone="baixar" onClick={carregarModelo}>Carregar tabela do meu segmento</Botao>
            </Vazio>
          )}
        </Cartao>
      </Estado>

      {form && (
        <ModalForm
          titulo={form.id ? 'Editar serviço' : 'Novo serviço'}
          campos={campos}
          inicial={form}
          largura={620}
          onSalvar={salvar}
          onFechar={() => setForm(null)}
          onExcluir={form.id ? () => excluir(form) : undefined}
        />
      )}
    </>
  );
}
