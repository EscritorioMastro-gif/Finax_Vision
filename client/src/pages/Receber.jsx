import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import {
  useDados, useUI, useAcao, Cabecalho, Cartao, Kpi, Botao, BotaoIcone, Icone, Selo, SeloSituacao, Estado, Vazio, Fichas, NavMes,
  Modal, ModalForm, Campo, EntradaMoeda, Interruptor, ir,
} from '../ui.jsx';
import { Medidor } from '../charts.jsx';
import { brl, dataBR, dataCurta, hojeISO, mesAtual, somaMes, somaDias, nomeMes, soDigitos, copiar, plural, iniciais, FORMAS, nomeForma, maiuscula } from '../util.js';

const linkWhats = (telefone, texto) => {
  const d = soDigitos(telefone);
  return d.length >= 10 ? `https://wa.me/${d.length <= 11 ? `55${d}` : d}?text=${encodeURIComponent(texto)}` : null;
};
const linkEmail = (email, assunto, texto) => (email ? `mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(texto)}` : null);

// ------------------------------------------------------------------ Receber (dar baixa)
function ModalBaixa({ c, onFechar, onFeito }) {
  const [v, setV] = useState({ pago_em: hojeISO(), valor_pago: c.valor, forma: c.forma || 'pix', emitir_nfse: !!c.emitir_nfse && !c.nota_id, gerar_recibo: false });
  const [salvando, setSalvando] = useState(false);
  const { avisar } = useUI();
  const confirmar = async () => {
    if (salvando) return;
    setSalvando(true);
    try {
      const r = await api.post(`/cobrancas/${c.id}/baixar`, v);
      const extras = [r.nota ? `NFS-e nº ${r.nota.numero} gerada${r.nota.status === 'simulada' ? ' em simulação' : ''}` : null, r.recibo ? `recibo nº ${r.recibo.numero} gerado` : null].filter(Boolean).join(' e ');
      // Sem nota nem recibo gerados, a baixa pode ser desfeita direto no aviso.
      const desfazer = () =>
        api
          .post(`/cobrancas/${c.id}/reabrir`)
          .then(() => {
            avisar(`Pagamento de ${c.cliente_nome} desfeito. A cobrança voltou para em aberto.`, 'info');
            onFeito();
          })
          .catch((e) => avisar(e.message, 'erro'));
      avisar(`Pagamento de ${c.cliente_nome} registrado${extras ? `, ${extras}` : ''}.`, 'ok', r.nota || r.recibo ? undefined : { acao: { rotulo: 'Desfazer', fn: desfazer } });
      if (r.aviso) avisar(r.aviso, 'erro');
      onFeito();
      onFechar();
    } catch (e) {
      avisar(e.message, 'erro');
      setSalvando(false);
    }
  };
  return (
    <Modal
      titulo="Registrar pagamento"
      sub={`${c.cliente_nome} · ${c.descricao}`}
      onFechar={onFechar}
      onEnviar={confirmar}
      largura={520}
      rodape={
        <>
          <span className="espaco" />
          <Botao variante="fantasma" onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" icone="check" type="submit" carregando={salvando}>Confirmar recebimento</Botao>
        </>
      }
    >
      <div className="form-grade">
        <Campo rotulo="Valor recebido" col={6}><EntradaMoeda valor={v.valor_pago} onMudar={(x) => setV({ ...v, valor_pago: x })} /></Campo>
        <Campo rotulo="Data do pagamento" col={6}><input className="entrada" type="date" value={v.pago_em} onChange={(e) => setV({ ...v, pago_em: e.target.value })} /></Campo>
        <Campo rotulo="Forma de pagamento">
          <select className="entrada" value={v.forma} onChange={(e) => setV({ ...v, forma: e.target.value })}>
            {FORMAS.map((f) => <option key={f.valor} value={f.valor}>{f.nome}</option>)}
          </select>
        </Campo>
        <Campo bloco><Interruptor valor={v.emitir_nfse} onMudar={(x) => setV({ ...v, emitir_nfse: x })}>Emitir a NFS-e deste pagamento agora</Interruptor></Campo>
        <Campo bloco><Interruptor valor={v.gerar_recibo} onMudar={(x) => setV({ ...v, gerar_recibo: x })}>Gerar recibo</Interruptor></Campo>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Pix
function ModalPix({ c, onFechar }) {
  const { dados, carregando, erro } = useDados(`/cobrancas/${c.id}/pix`);
  const { avisar } = useUI();
  return (
    <Modal titulo="Cobrar por Pix" sub={`${c.cliente_nome} · ${brl(c.valor)}`} onFechar={onFechar} largura={460}>
      {erro ? (
        <Vazio icone="qr" titulo="Chave Pix não cadastrada" texto={erro}>
          <Botao variante="primario" onClick={() => ir('/empresa')}>Cadastrar chave Pix</Botao>
        </Vazio>
      ) : carregando ? (
        <p className="mudo">Gerando QR Code...</p>
      ) : (
        <div className="pix">
          <div className="pix-qr" dangerouslySetInnerHTML={{ __html: dados.svg }} />
          <p className="mudo">O cliente aponta a câmera do aplicativo do banco ou usa o código abaixo (Pix copia e cola). O valor já vai preenchido.</p>
          <textarea className="entrada mono" readOnly rows={4} value={dados.codigo} onFocus={(e) => e.target.select()} />
          <Botao variante="primario" icone="copiar" onClick={async () => (await copiar(dados.codigo)) && avisar('Código Pix copiado.')}>Copiar código</Botao>
          <p className="nota-rodape">O Pix cai direto na sua conta. Como ainda não há integração bancária, a baixa é manual: clique em Receber quando o dinheiro entrar.</p>
        </div>
      )}
    </Modal>
  );
}

// ------------------------------------------------------------------ Mensagem para um cliente
function ModalMensagem({ c, onFechar, onFeito }) {
  const [modeloId, setModeloId] = useState('');
  const { dados, erro } = useDados(`/cobrancas/${c.id}/mensagem${modeloId ? `?modelo_id=${modeloId}` : ''}`);
  const [texto, setTexto] = useState('');
  const { avisar } = useUI();
  useEffect(() => {
    if (dados) setTexto(dados.texto);
  }, [dados]);
  const registrar = (canal) => api.post(`/cobrancas/${c.id}/lembrete`, { canal }).then(onFeito).catch(() => {});
  const whats = linkWhats(c.cliente_telefone, texto);
  const email = linkEmail(c.cliente_email, c.descricao || 'Cobrança', texto);
  return (
    <Modal
      titulo="Enviar mensagem"
      sub={`${c.cliente_nome} · ${c.descricao}`}
      onFechar={onFechar}
      largura={600}
      rodape={
        <>
          <Botao variante="fantasma" icone="copiar" onClick={async () => { if (await copiar(texto)) { avisar('Mensagem copiada.'); registrar('cópia'); } }}>Copiar</Botao>
          <span className="espaco" />
          {email && <a className="btn" href={email} onClick={() => registrar('e-mail')}><Icone nome="email" tam={17} /><span>E-mail</span></a>}
          {whats ? (
            <a className="btn primario" href={whats} target="_blank" rel="noreferrer" onClick={() => registrar('WhatsApp')}><Icone nome="whatsapp" tam={17} /><span>Abrir no WhatsApp</span></a>
          ) : (
            <Selo tom="alerta" icone="alerta">Cliente sem WhatsApp cadastrado</Selo>
          )}
        </>
      }
    >
      {erro && <p className="erro-form">{erro}</p>}
      {dados && (
        <div className="form-grade">
          <Campo rotulo="Modelo de mensagem">
            <select className="entrada" value={modeloId || dados.modelo_id || ''} onChange={(e) => setModeloId(e.target.value)}>
              {dados.modelos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Mensagem" dica="Você pode ajustar o texto antes de enviar. Os modelos ficam em Ajustes > Mensagens.">
            <textarea className="entrada" rows={11} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </Campo>
        </div>
      )}
    </Modal>
  );
}

// ------------------------------------------------------------------ Lembretes em lote
function ModalLembretes({ onFechar, onFeito }) {
  const { dados, carregando, erro, recarregar } = useDados('/lembretes');
  const [enviados, setEnviados] = useState(() => new Set());
  const { avisar } = useUI();
  const marcar = (item, canal) => {
    setEnviados((s) => new Set(s).add(item.cobranca.id));
    api.post(`/cobrancas/${item.cobranca.id}/lembrete`, { canal }).then(onFeito).catch(() => {});
  };
  return (
    <Modal titulo="Lembretes em lote" sub="Cobranças vencidas ou que vencem nos próximos 3 dias, já com a mensagem certa para cada situação." onFechar={onFechar} largura={720}>
      <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar}>
        {dados && !dados.length && <Vazio icone="check" titulo="Nada para lembrar" texto="Nenhuma cobrança vencida ou perto do vencimento." />}
        <ul className="fila">
          {(dados || []).map((item) => {
            const c = item.cobranca;
            const feito = enviados.has(c.id);
            const whats = linkWhats(item.telefone, item.texto);
            const email = linkEmail(item.email_cliente, c.descricao, item.texto);
            return (
              <li key={c.id} className={`fila-item ${feito ? 'feito' : ''}`}>
                <div className="fila-cab">
                  <div>
                    <strong>{c.cliente_nome}</strong>
                    <span className="sub">{c.descricao} · {brl(c.valor)} · vence {dataBR(c.vencimento)}</span>
                  </div>
                  <SeloSituacao situacao={c.situacao} dias={c.dias_atraso} />
                </div>
                <p className="fila-texto">{item.texto}</p>
                <div className="linha quebra">
                  <Selo>{item.modelo_nome}</Selo>
                  {c.ultimo_lembrete && <Selo tom="info">Último envio: {dataBR(c.ultimo_lembrete)}</Selo>}
                  <span className="espaco" />
                  {feito && <Selo tom="ok" icone="check">Enviado</Selo>}
                  <Botao pequeno icone="copiar" onClick={async () => { if (await copiar(item.texto)) { avisar('Mensagem copiada.'); marcar(item, 'cópia'); } }}>Copiar</Botao>
                  {email && <a className="btn pequeno" href={email} onClick={() => marcar(item, 'e-mail')}><Icone nome="email" tam={15} /><span>E-mail</span></a>}
                  {whats && <a className="btn pequeno primario" href={whats} target="_blank" rel="noreferrer" onClick={() => marcar(item, 'WhatsApp')}><Icone nome="whatsapp" tam={15} /><span>WhatsApp</span></a>}
                </div>
              </li>
            );
          })}
        </ul>
      </Estado>
    </Modal>
  );
}

// ------------------------------------------------------------------ Gerar cobranças do mês
export function ModalGerar({ onFechar, onFeito, mesInicial }) {
  const [comp, setComp] = useState(mesInicial || mesAtual());
  const [gerando, setGerando] = useState(false);
  const { avisar } = useUI();
  const opcoes = [mesAtual(), somaMes(mesAtual(), 1), somaMes(mesAtual(), 2)];
  if (!opcoes.includes(comp)) opcoes.unshift(comp);
  const gerar = async () => {
    setGerando(true);
    try {
      const r = await api.post('/cobrancas/gerar', { competencia: comp });
      avisar(r.criadas ? `${plural(r.criadas, 'cobrança gerada', 'cobranças geradas')} para ${nomeMes(comp)}: ${brl(r.total)}.` : `As cobranças de ${nomeMes(comp)} já estavam todas geradas.`, r.criadas ? 'ok' : 'info');
      onFeito(comp);
      onFechar();
    } catch (e) {
      avisar(e.message, 'erro');
      setGerando(false);
    }
  };
  return (
    <Modal
      titulo="Gerar cobranças do mês"
      sub="Cria de uma vez as cobranças de todas as recorrências ativas."
      onFechar={onFechar}
      largura={480}
      rodape={
        <>
          <span className="espaco" />
          <Botao variante="fantasma" onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" icone="raio" carregando={gerando} onClick={gerar}>Gerar cobranças</Botao>
        </>
      }
    >
      <Campo rotulo="Competência" dica="Pode rodar mais de uma vez: quem já tem cobrança naquele mês é pulado, sem duplicar.">
        <select className="entrada" value={comp} onChange={(e) => setComp(e.target.value)}>
          {opcoes.map((m) => <option key={m} value={m}>{maiuscula(nomeMes(m))}</option>)}
        </select>
      </Campo>
    </Modal>
  );
}

// ------------------------------------------------------------------ Tela
export default function Receber({ params }) {
  const soAtrasadas = params.get('f') === 'atrasada';
  const [mes, setMes] = useState(mesAtual());
  const [filtro, setFiltro] = useState('todas');
  const [visao, setVisao] = useState('lista');
  const { dados, carregando, erro, recarregar } = useDados(soAtrasadas ? '/cobrancas?situacao=atrasada' : `/cobrancas?mes=${mes}`);
  const { dados: clientes } = useDados('/clientes');
  const { dados: servicos } = useDados('/servicos');
  const [modal, setModal] = useState(null);
  const { confirmar } = useUI();
  const acao = useAcao();

  const nova = (cliente = '') => setModal({ tipo: 'form', c: { cliente_id: cliente, servico_id: '', descricao: '', valor: 0, vencimento: somaDias(hojeISO(), 7), forma: 'pix', emitir_nfse: 1 } });

  useEffect(() => {
    if (params.get('novo')) nova(params.get('cliente') || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const t = useMemo(() => {
    const ativas = (dados || []).filter((c) => c.situacao !== 'cancelada');
    const s = (f, campo = 'valor') => ativas.filter(f).reduce((tot, c) => tot + (campo === 'pago' ? c.valor_pago || c.valor : c.valor), 0);
    return {
      previsto: s(() => true), recebido: s((c) => c.situacao === 'paga', 'pago'), aberto: s((c) => c.situacao === 'aberta'), atrasado: s((c) => c.situacao === 'atrasada'),
      n: { todas: ativas.length, paga: ativas.filter((c) => c.situacao === 'paga').length, aberta: ativas.filter((c) => c.situacao === 'aberta').length, atrasada: ativas.filter((c) => c.situacao === 'atrasada').length },
    };
  }, [dados]);

  const lista = (dados || []).filter((c) => filtro === 'todas' || c.situacao === filtro);

  const campos = [
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'select', obrigatorio: true, vazio: 'Escolha o cliente', opcoes: (clientes || []).filter((c) => c.ativo).map((c) => ({ valor: c.id, nome: c.nome })) },
    { nome: 'servico_id', rotulo: 'Serviço da tabela', tipo: 'select', vazio: 'Nenhum (descrever abaixo)', opcoes: (servicos || []).filter((s) => s.ativo).map((s) => ({ valor: s.id, nome: `${s.nome} · ${brl(s.preco)}` })), dica: 'Preenche a descrição, o valor e o código usado na nota fiscal.' },
    { nome: 'descricao', rotulo: 'Descrição', obrigatorio: true },
    { nome: 'valor', rotulo: 'Valor', tipo: 'moeda', col: 4, obrigatorio: true },
    { nome: 'vencimento', rotulo: 'Vencimento', tipo: 'date', col: 4, obrigatorio: true },
    { nome: 'forma', rotulo: 'Forma', tipo: 'select', col: 4, opcoes: FORMAS },
    { nome: 'emitir_nfse', tipo: 'sim', texto: 'Emitir NFS-e automaticamente quando for paga' },
  ];

  const aoMudar = (novo, anterior) => {
    if (novo.servico_id && novo.servico_id !== anterior.servico_id) {
      const s = (servicos || []).find((x) => x.id === Number(novo.servico_id));
      if (s) return { ...novo, descricao: s.nome, valor: s.preco || novo.valor };
    }
    return novo;
  };

  const salvar = async (v) => {
    if (!v.descricao) throw new Error('Informe a descrição.');
    const corpo = { cliente_id: v.cliente_id, servico_id: v.servico_id || null, descricao: v.descricao, valor: v.valor, vencimento: v.vencimento, forma: v.forma, emitir_nfse: v.emitir_nfse ? 1 : 0 };
    if (v.id) await api.put(`/cobrancas/${v.id}`, corpo);
    else await api.post('/cobrancas', corpo);
    if (!soAtrasadas && v.vencimento) setMes(v.vencimento.slice(0, 7));
    recarregar();
  };

  const excluir = async (c) => {
    if (!(await confirmar({ titulo: 'Excluir cobrança?', texto: `${c.cliente_nome} · ${c.descricao} · ${brl(c.valor)}`, confirmar: 'Excluir', perigo: true }))) return;
    if ((await acao(() => api.del(`/cobrancas/${c.id}`), 'Cobrança excluída.')) !== undefined) {
      setModal(null);
      recarregar();
    }
  };

  const reabrir = async (c) => {
    if (!(await confirmar({ titulo: 'Reabrir cobrança?', texto: `O pagamento de ${c.cliente_nome} será desfeito e a cobrança volta para "em aberto".`, confirmar: 'Reabrir' }))) return;
    await acao(() => api.post(`/cobrancas/${c.id}/reabrir`), 'Cobrança reaberta.');
    recarregar();
  };

  const acoesDe = (c) =>
    c.situacao === 'paga' ? (
      <>
        <a className="btn-icone" href={`/api/cobrancas/${c.id}/recibo.pdf`} target="_blank" rel="noreferrer" title="Recibo em PDF" aria-label="Recibo em PDF"><Icone nome="pdf" tam={17} /></a>
        <BotaoIcone icone="enviar" titulo="Enviar mensagem" onClick={() => setModal({ tipo: 'mensagem', c })} />
        <BotaoIcone icone="desfazer" titulo="Desfazer pagamento" onClick={() => reabrir(c)} />
      </>
    ) : (
      <>
        <Botao pequeno variante="primario" icone="check" onClick={() => setModal({ tipo: 'baixa', c })}>Receber</Botao>
        <BotaoIcone icone="qr" titulo="Cobrar por Pix" onClick={() => setModal({ tipo: 'pix', c })} />
        <BotaoIcone icone="enviar" titulo="Enviar mensagem" onClick={() => setModal({ tipo: 'mensagem', c })} />
        <BotaoIcone icone="editar" titulo="Editar" onClick={() => setModal({ tipo: 'form', c: { ...c, servico_id: c.servico_id || '' } })} />
      </>
    );

  const pagos = (dados || []).filter((c) => c.situacao === 'paga');
  const pendentes = (dados || []).filter((c) => c.situacao === 'aberta' || c.situacao === 'atrasada');

  return (
    <>
      <Cabecalho titulo="Contas a receber" sub={soAtrasadas ? 'Todas as cobranças vencidas e não pagas, de qualquer mês.' : 'Quem já pagou, quem ainda vai pagar e quem está em atraso.'}>
        <Botao icone="enviar" onClick={() => setModal({ tipo: 'lembretes' })}>Lembretes em lote</Botao>
        <Botao icone="raio" onClick={() => setModal({ tipo: 'gerar' })}>Gerar cobranças do mês</Botao>
        <Botao variante="primario" icone="mais" onClick={() => nova()}>Nova cobrança</Botao>
      </Cabecalho>

      <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar}>
        <div className="pilha">
          {soAtrasadas ? (
            <div className="faixa-filtro">
              <Selo tom="critico" icone="alerta">{plural(t.n.atrasada, 'cobrança em atraso', 'cobranças em atraso')} · {brl(t.atrasado)}</Selo>
              <Botao pequeno icone="x" onClick={() => ir('/receber')}>Voltar para a visão do mês</Botao>
            </div>
          ) : (
            <Cartao className="resumo-receber">
              <div className="grade c4">
                <Kpi rotulo={`Previsto em ${nomeMes(mes, false)}`} valor={brl(t.previsto)} detalhe={plural(t.n.todas, 'cobrança', 'cobranças')} />
                <Kpi rotulo="Recebido" valor={brl(t.recebido)} tom="ok" detalhe={`${plural(t.n.paga, 'cliente pagou', 'clientes pagaram')}`} />
                <Kpi rotulo="Em aberto" valor={brl(t.aberto)} detalhe={`${plural(t.n.aberta, 'cobrança', 'cobranças')} a vencer`} />
                <Kpi rotulo="Em atraso" valor={brl(t.atrasado)} tom={t.atrasado ? 'critico' : ''} detalhe={t.n.atrasada ? plural(t.n.atrasada, 'cobrança vencida', 'cobranças vencidas') : 'Nenhuma vencida'} />
              </div>
              <Medidor partes={[{ nome: 'Recebido', valor: t.recebido, tom: 'ok' }, { nome: 'Em aberto', valor: t.aberto, tom: 'aberto' }, { nome: 'Em atraso', valor: t.atrasado, tom: 'critico' }]} />
            </Cartao>
          )}

          {!soAtrasadas && (
            <div className="barra-filtros">
              <NavMes mes={mes} onMudar={setMes} />
              <Fichas
                valor={filtro}
                onMudar={setFiltro}
                opcoes={[
                  { valor: 'todas', nome: 'Todas', conta: t.n.todas },
                  { valor: 'paga', nome: 'Pagas', conta: t.n.paga },
                  { valor: 'aberta', nome: 'Em aberto', conta: t.n.aberta },
                  { valor: 'atrasada', nome: 'Em atraso', conta: t.n.atrasada },
                ]}
              />
              <span className="espaco" />
              <Fichas valor={visao} onMudar={setVisao} opcoes={[{ valor: 'lista', nome: 'Lista', icone: 'lista' }, { valor: 'quem', nome: 'Quem pagou', icone: 'colunas' }]} />
            </div>
          )}

          {visao === 'quem' && !soAtrasadas ? (
            <div className="grade c2">
              <Cartao titulo={`Pagaram (${pagos.length})`} acoes={<strong className="total-coluna ok">{brl(t.recebido)}</strong>}>
                {pagos.length ? (
                  <ul className="lista">
                    {pagos.map((c) => (
                      <li key={c.id} className="lista-item">
                        <span className="avatar ok"><Icone nome="check" tam={15} /></span>
                        <div className="lista-texto"><strong>{c.cliente_nome}</strong><span>Pago em {dataBR(c.pago_em)} · {nomeForma(c.forma)}</span></div>
                        <div className="lista-fim"><strong>{brl(c.valor_pago || c.valor)}</strong></div>
                      </li>
                    ))}
                  </ul>
                ) : <Vazio icone="relogio" titulo="Ninguém pagou ainda" />}
              </Cartao>
              <Cartao titulo={`Ainda não pagaram (${pendentes.length})`} acoes={<strong className="total-coluna">{brl(t.aberto + t.atrasado)}</strong>}>
                {pendentes.length ? (
                  <ul className="lista">
                    {pendentes.map((c) => (
                      <li key={c.id} className="lista-item">
                        <span className={`avatar ${c.situacao === 'atrasada' ? 'critico' : ''}`}>{iniciais(c.cliente_nome)}</span>
                        <div className="lista-texto">
                          <strong>{c.cliente_nome}</strong>
                          <span>{c.situacao === 'atrasada' ? `Venceu em ${dataCurta(c.vencimento)}, há ${plural(c.dias_atraso, 'dia', 'dias')}` : `Vence em ${dataCurta(c.vencimento)}`} · {brl(c.valor)}</span>
                        </div>
                        <div className="linha">
                          <BotaoIcone icone="enviar" titulo="Enviar mensagem" onClick={() => setModal({ tipo: 'mensagem', c })} />
                          <Botao pequeno variante="primario" icone="check" onClick={() => setModal({ tipo: 'baixa', c })}>Receber</Botao>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <Vazio icone="check" titulo="Todos pagaram" texto="Nenhuma cobrança pendente neste mês." />}
              </Cartao>
            </div>
          ) : (
            <Cartao semPad>
              {lista.length ? (
                <table className="tabela">
                  <thead>
                    <tr><th scope="col">Cliente</th><th scope="col">Vencimento</th><th scope="col" className="num">Valor</th><th scope="col">Forma</th><th scope="col">Situação</th><th scope="col">NFS-e</th><th scope="col" className="num">Ações</th></tr>
                  </thead>
                  <tbody>
                    {lista.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.cliente_nome}</strong><span className="sub">{c.descricao}</span></td>
                        <td className="nq">{dataBR(c.vencimento)}{c.pago_em && <span className="sub">Pago em {dataBR(c.pago_em)}</span>}</td>
                        <td className="num forte">{brl(c.valor)}</td>
                        <td>{nomeForma(c.forma)}</td>
                        <td><SeloSituacao situacao={c.situacao} dias={c.dias_atraso} /></td>
                        <td className="nq">{c.nota_numero ? <Selo tom="info">nº {c.nota_numero}</Selo> : c.emitir_nfse ? <span className="mudo">{c.situacao === 'paga' ? 'Pendente' : 'Ao receber'}</span> : <span className="mudo">-</span>}</td>
                        <td className="num"><div className="acoes">{acoesDe(c)}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Vazio icone="receber" titulo={dados?.length ? 'Nenhuma cobrança neste filtro' : `Nenhuma cobrança em ${nomeMes(mes)}`} texto={dados?.length ? '' : 'Gere as cobranças das recorrências em lote ou crie uma cobrança avulsa.'}>
                  {!dados?.length && !soAtrasadas && <Botao variante="primario" icone="raio" onClick={() => setModal({ tipo: 'gerar' })}>Gerar cobranças do mês</Botao>}
                </Vazio>
              )}
            </Cartao>
          )}
        </div>
      </Estado>

      {modal?.tipo === 'form' && (
        <ModalForm
          titulo={modal.c.id ? 'Editar cobrança' : 'Nova cobrança'}
          campos={campos}
          inicial={modal.c}
          aoMudar={aoMudar}
          onSalvar={salvar}
          onFechar={() => setModal(null)}
          onExcluir={modal.c.id ? () => excluir(modal.c) : undefined}
        />
      )}
      {modal?.tipo === 'baixa' && <ModalBaixa c={modal.c} onFechar={() => setModal(null)} onFeito={recarregar} />}
      {modal?.tipo === 'pix' && <ModalPix c={modal.c} onFechar={() => setModal(null)} />}
      {modal?.tipo === 'mensagem' && <ModalMensagem c={modal.c} onFechar={() => setModal(null)} onFeito={recarregar} />}
      {modal?.tipo === 'lembretes' && <ModalLembretes onFechar={() => setModal(null)} onFeito={recarregar} />}
      {modal?.tipo === 'gerar' && <ModalGerar mesInicial={mes} onFechar={() => setModal(null)} onFeito={(m) => { setMes(m); recarregar(); }} />}
    </>
  );
}
