import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../contexto.js';
import { useDados, useUI, useAcao, Cabecalho, Cartao, Botao, BotaoIcone, Icone, Selo, Estado, Vazio, ModalForm, Campo, Interruptor, ir } from '../ui.jsx';
import { dataBR, mascaraDoc, mascaraFone, mascaraCodigo, mascaraCnae, soDigitos, plural } from '../util.js';

// ====================================================================== Modelos de mensagem
const GATILHOS = [
  { valor: 'lembrete', nome: 'Lembrete antes do vencimento' },
  { valor: 'vencimento', nome: 'No dia do vencimento' },
  { valor: 'atraso', nome: 'Cobrança em atraso' },
  { valor: 'agradecimento', nome: 'Pagamento confirmado' },
  { valor: 'livre', nome: 'Uso livre' },
];
const CANAIS = [{ valor: 'whatsapp', nome: 'WhatsApp' }, { valor: 'email', nome: 'E-mail' }];
const VARIAVEIS = [
  ['{contato}', 'pessoa de contato'], ['{cliente}', 'nome do cliente'], ['{valor}', 'valor'], ['{vencimento}', 'data de vencimento'],
  ['{descricao}', 'descrição da cobrança'], ['{dias_atraso}', 'dias em atraso'], ['{pix}', 'código Pix copia e cola'], ['{empresa}', 'sua empresa'],
];

export function Mensagens() {
  const { dados, carregando, erro, recarregar } = useDados('/modelos');
  const [form, setForm] = useState(null);
  const { confirmar } = useUI();
  const acao = useAcao();

  const campos = [
    { nome: 'nome', rotulo: 'Nome do modelo', obrigatorio: true, col: 12 },
    { nome: 'gatilho', rotulo: 'Quando usar', tipo: 'select', col: 7, opcoes: GATILHOS, dica: 'O sistema sugere o modelo certo conforme a situação da cobrança.' },
    { nome: 'canal', rotulo: 'Canal preferido', tipo: 'select', col: 5, opcoes: CANAIS },
    { nome: 'texto', rotulo: 'Texto', tipo: 'area', linhas: 10, obrigatorio: true },
  ];

  const salvar = async (v) => {
    if (v.id) await api.put(`/modelos/${v.id}`, v);
    else await api.post('/modelos', v);
    recarregar();
  };

  const excluir = async (m) => {
    if (!(await confirmar({ titulo: `Excluir o modelo "${m.nome}"?`, confirmar: 'Excluir', perigo: true }))) return;
    await acao(() => api.del(`/modelos/${m.id}`), 'Modelo excluído.');
    setForm(null);
    recarregar();
  };

  return (
    <>
      <Cabecalho titulo="Mensagens" sub="Textos padrão de cobrança. O sistema preenche nome, valor, vencimento e Pix para cada cliente.">
        <Botao variante="primario" icone="mais" onClick={() => setForm({ nome: '', gatilho: 'livre', canal: 'whatsapp', texto: '' })}>Novo modelo</Botao>
      </Cabecalho>

      <Estado dados={dados} carregando={carregando} erro={erro} recarregar={recarregar}>
        <div className="grade c2">
          {(dados || []).map((m) => (
            <Cartao key={m.id} titulo={m.nome} acoes={<BotaoIcone icone="editar" titulo="Editar modelo" onClick={() => setForm(m)} />} className="modelo">
              <div className="linha quebra">
                <Selo tom="info">{GATILHOS.find((g) => g.valor === m.gatilho)?.nome || m.gatilho}</Selo>
                <Selo icone={m.canal === 'email' ? 'email' : 'whatsapp'}>{m.canal === 'email' ? 'E-mail' : 'WhatsApp'}</Selo>
              </div>
              <p className="modelo-texto">{m.texto}</p>
            </Cartao>
          ))}
        </div>
        {dados && !dados.length && <Vazio icone="mensagens" titulo="Nenhum modelo" texto="Crie o primeiro texto padrão de cobrança." />}
      </Estado>

      {form && (
        <ModalForm
          titulo={form.id ? 'Editar modelo' : 'Novo modelo'}
          campos={campos}
          inicial={form}
          largura={640}
          onSalvar={salvar}
          onFechar={() => setForm(null)}
          onExcluir={form.id ? () => excluir(form) : undefined}
          antes={(v, setV) => (
            <div className="variaveis">
              <span className="mini-rotulo">Clique para inserir no texto</span>
              <div className="chips">
                {VARIAVEIS.map(([chave, nome]) => (
                  <button type="button" key={chave} className="chip pequeno" title={nome} onClick={() => setV({ ...v, texto: `${v.texto || ''}${chave}` })}>
                    <b>{chave}</b>
                    <span>{nome}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        />
      )}
    </>
  );
}

// ====================================================================== Minha empresa
const REGIMES = [
  { valor: 'simples', nome: 'Simples Nacional (ME/EPP)' },
  { valor: 'mei', nome: 'MEI' },
  { valor: 'presumido', nome: 'Lucro Presumido' },
  { valor: 'real', nome: 'Lucro Real' },
];
const TIPOS_PIX = [
  { valor: 'cnpj', nome: 'CNPJ' }, { valor: 'cpf', nome: 'CPF' }, { valor: 'email', nome: 'E-mail' },
  { valor: 'telefone', nome: 'Celular' }, { valor: 'aleatoria', nome: 'Chave aleatória' },
];

const lerBase64 = (arquivo) =>
  new Promise((ok, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result).split(',')[1] || '');
    leitor.onerror = () => falha(new Error('Não foi possível ler o arquivo.'));
    leitor.readAsDataURL(arquivo);
  });

function Certificado({ cert, onMudou }) {
  const [trocando, setTrocando] = useState(false);
  const [arquivo, setArquivo] = useState(null);
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const entrada = useRef(null);
  const { avisar, confirmar } = useUI();

  const importar = async () => {
    setEnviando(true);
    try {
      const r = await api.post('/certificado', { arquivo: await lerBase64(arquivo), senha, nome: arquivo.name });
      avisar(`Certificado de ${r.certificado.titular} importado. Vence em ${dataBR(r.certificado.valido_ate)}.`);
      if (r.aviso) avisar(r.aviso, 'info');
      setArquivo(null);
      setSenha('');
      setTrocando(false);
      onMudou();
    } catch (e) {
      avisar(e.message, 'erro');
    }
    setEnviando(false);
  };

  const remover = async () => {
    if (!(await confirmar({ titulo: 'Remover o certificado?', texto: 'O arquivo e a senha guardados serão apagados deste sistema. Você pode importar de novo quando quiser.', confirmar: 'Remover', perigo: true }))) return;
    await api.del('/certificado');
    avisar('Certificado removido.');
    onMudou();
  };

  if (cert && !trocando) {
    const usado = Math.min(100, Math.max(0, 100 - (cert.dias_restantes / cert.dias_totais) * 100));
    const tom = cert.situacao === 'ok' ? 'ok' : cert.situacao === 'atencao' ? 'alerta' : 'critico';
    return (
      <div className="cert">
        <div className={`cert-dias ${tom}`}>
          <strong>{cert.dias_restantes < 0 ? 0 : cert.dias_restantes}</strong>
          <span>{cert.dias_restantes < 0 ? 'vencido' : cert.dias_restantes === 1 ? 'dia restante' : 'dias restantes'}</span>
        </div>
        <div className="cert-dados">
          <div className="linha quebra">
            <strong>{cert.titular}</strong>
            <Selo tom={tom} icone={tom === 'ok' ? 'check' : 'alerta'}>
              {cert.situacao === 'vencido' ? `Vencido em ${dataBR(cert.valido_ate)}` : cert.situacao === 'ok' ? 'Válido' : 'Renove em breve'}
            </Selo>
          </div>
          <dl className="dados compacto">
            <dt>{soDigitos(cert.documento).length === 11 ? 'CPF' : 'CNPJ'}</dt><dd>{mascaraDoc(cert.documento) || 'Não identificado no certificado'}</dd>
            <dt>Validade</dt><dd>{dataBR(cert.valido_de)} até {dataBR(cert.valido_ate)}</dd>
            <dt>Emitido por</dt><dd>{cert.emissor || '-'}</dd>
            <dt>Arquivo</dt><dd>{cert.nome_arquivo} · importado em {dataBR(cert.importado_em)}</dd>
          </dl>
          <div className={`cert-barra ${tom}`} role="img" aria-label={`${Math.round(usado)}% da validade já transcorrida`}><i style={{ width: `${usado}%` }} /></div>
          <div className="linha">
            <Botao pequeno icone="upload" onClick={() => setTrocando(true)}>Substituir</Botao>
            <Botao pequeno variante="fantasma perigo" icone="lixo" onClick={remover}>Remover</Botao>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cert-importar">
      <input ref={entrada} type="file" accept=".pfx,.p12" hidden onChange={(e) => setArquivo(e.target.files?.[0] || null)} />
      <button type="button" className={`soltar ${arquivo ? 'com-arquivo' : ''}`} onClick={() => entrada.current?.click()}>
        <Icone nome={arquivo ? 'escudo' : 'upload'} tam={22} />
        <strong>{arquivo ? arquivo.name : 'Selecionar o certificado A1'}</strong>
        <span>{arquivo ? 'Clique para escolher outro arquivo' : 'Arquivo .pfx ou .p12 da empresa'}</span>
      </button>
      <div className="form-grade">
        <Campo rotulo="Senha do certificado" col={8}>
          <input className="entrada" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="off" />
        </Campo>
        <div className="campo alinhado-fim" style={{ gridColumn: 'span 4' }}>
          <Botao variante="primario" icone="escudo" carregando={enviando} disabled={!arquivo} onClick={importar}>Importar</Botao>
        </div>
      </div>
      <p className="nota-rodape">
        O arquivo e a senha ficam guardados cifrados (AES-256) apenas neste computador, para a emissão das notas. O sistema lê a data de validade e avisa no painel 60 e 30 dias antes de vencer.
        {trocando && <> <button type="button" className="link" onClick={() => setTrocando(false)}>Cancelar a substituição</button></>}
      </p>
    </div>
  );
}

export function Empresa() {
  const app = useApp();
  const { dados, carregando, erro, recarregar } = useDados('/empresa');
  const [e, setE] = useState(null);
  const [f, setF] = useState(null);
  const [sujo, setSujo] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [novoCnae, setNovoCnae] = useState({ codigo: '', descricao: '' });
  const { avisar } = useUI();
  const acao = useAcao();

  useEffect(() => {
    if (dados) {
      setE({ ...dados.empresa, cnpj: mascaraDoc(dados.empresa.cnpj) });
      setF(dados.fiscal);
      setSujo(false);
    }
  }, [dados]);

  const atualizarTudo = () => {
    recarregar();
    app.recarregarEmpresa?.();
  };

  const mudar = (campo, valor) => {
    setE((x) => ({ ...x, [campo]: valor }));
    setSujo(true);
  };
  const mudarFiscal = (campo, valor) => {
    setF((x) => ({ ...x, [campo]: valor }));
    setSujo(true);
  };

  const salvar = async (extra = {}, mensagem = 'Dados da empresa salvos.') => {
    setSalvando(true);
    const r = await acao(() => api.put('/empresa', { empresa: { ...e, ...extra, cnpj: soDigitos(extra.cnpj ?? e.cnpj) }, fiscal: f }), mensagem);
    setSalvando(false);
    if (r) atualizarTudo();
  };

  const buscarCnpj = async () => {
    setBuscando(true);
    try {
      const d = await api.get(`/cnpj/${soDigitos(e.cnpj)}`);
      const novo = {
        razao_social: d.razao_social, fantasia: d.fantasia || e.fantasia || d.razao_social, email: d.email || e.email,
        telefone: d.telefone ? mascaraFone(d.telefone) : e.telefone, cep: d.cep, endereco: d.endereco, numero: d.numero, bairro: d.bairro,
        cidade: d.cidade, uf: d.uf, cod_municipio: d.cod_municipio || e.cod_municipio, regime: d.regime || e.regime, cnaes: d.cnaes,
      };
      await salvar(novo, `Dados e ${plural(d.cnaes.length, 'CNAE carregado', 'CNAEs carregados')} da Receita Federal.`);
    } catch (x) {
      avisar(x.message, 'erro');
    }
    setBuscando(false);
  };

  const adicionarCnae = () => {
    const codigo = soDigitos(novoCnae.codigo);
    if (codigo.length !== 7) return avisar('O CNAE tem 7 dígitos (ex.: 6920-6/01).', 'erro');
    const cnaes = [...(e.cnaes || []), { codigo, descricao: novoCnae.descricao, principal: !(e.cnaes || []).length }];
    setNovoCnae({ codigo: '', descricao: '' });
    return salvar({ cnaes }, 'CNAE adicionado.');
  };

  const carregarServicos = async () => {
    if (!e.segmento) return avisar('Escolha o segmento primeiro.', 'info');
    if (sujo) await salvar();
    const r = await acao(() => api.post('/servicos-modelo', { segmento: e.segmento }));
    if (r) {
      avisar(r.criados ? `${plural(r.criados, 'serviço adicionado', 'serviços adicionados')} à tabela de preços.` : 'A tabela sugerida já estava carregada.', r.criados ? 'ok' : 'info');
      ir('/servicos');
    }
    return undefined;
  };

  const texto = (campo, rotulo, col, extra = {}) => (
    <Campo rotulo={rotulo} col={col}>
      <input className="entrada" value={e[campo] ?? ''} onChange={(ev) => mudar(campo, extra.mascara ? extra.mascara(ev.target.value) : ev.target.value)} placeholder={extra.exemplo} />
    </Campo>
  );

  return (
    <>
      <Cabecalho titulo="Minha empresa" sub="Dados do prestador, atividades, certificado digital, Pix e configuração das notas.">
        <Botao variante="primario" icone="check" carregando={salvando} disabled={!sujo} onClick={() => salvar()}>Salvar alterações</Botao>
      </Cabecalho>

      <Estado dados={dados && e && f} carregando={carregando} erro={erro} recarregar={recarregar}>
        {e && f && (
          <div className="pilha empresa">
            <Cartao titulo="Dados da empresa">
              <div className="form-grade">
                <Campo rotulo="CNPJ" col={4}>
                  <input className="entrada" inputMode="numeric" value={e.cnpj || ''} onChange={(ev) => mudar('cnpj', mascaraDoc(ev.target.value))} placeholder="00.000.000/0000-00" />
                </Campo>
                <div className="campo alinhado-fim" style={{ gridColumn: 'span 8' }}>
                  <div className="linha">
                    <Botao icone="raio" carregando={buscando} disabled={soDigitos(e.cnpj).length !== 14} onClick={buscarCnpj}>Buscar na Receita Federal</Botao>
                    <span className="mudo">Preenche o cadastro e traz os CNAEs da empresa.</span>
                  </div>
                </div>
                {texto('razao_social', 'Razão social', 7)}
                {texto('fantasia', 'Nome fantasia', 5)}
                <Campo rotulo="Regime tributário" col={4}>
                  <select className="entrada" value={e.regime || ''} onChange={(ev) => mudar('regime', ev.target.value)}>
                    {REGIMES.map((r) => <option key={r.valor} value={r.valor}>{r.nome}</option>)}
                  </select>
                </Campo>
                {texto('inscricao_municipal', 'Inscrição municipal', 4)}
                {texto('telefone', 'Telefone', 4, { mascara: mascaraFone })}
                {texto('email', 'E-mail', 6)}
                {texto('cep', 'CEP', 3)}
                {texto('cod_municipio', 'Cód. IBGE do município', 3, { exemplo: '7 dígitos' })}
                {texto('endereco', 'Endereço', 6)}
                {texto('numero', 'Número', 2)}
                {texto('bairro', 'Bairro', 4)}
                {texto('cidade', 'Cidade', 9)}
                {texto('uf', 'UF', 3)}
              </div>
            </Cartao>

            <Cartao titulo="Segmento de atuação">
              <div className="form-grade">
                <Campo rotulo="Tipo de empresa" col={7} dica="Define a tabela de serviços sugerida e o vocabulário das cobranças recorrentes.">
                  <select className="entrada" value={e.segmento || ''} onChange={(ev) => mudar('segmento', ev.target.value)}>
                    <option value="">Escolha o segmento</option>
                    {dados.segmentos.map((s) => <option key={s.chave} value={s.chave}>{s.nome}</option>)}
                  </select>
                </Campo>
                <div className="campo alinhado-meio" style={{ gridColumn: 'span 5' }}>
                  <Botao icone="baixar" onClick={carregarServicos}>Carregar tabela de serviços sugerida</Botao>
                </div>
              </div>
            </Cartao>

            <Cartao titulo="Atividades (CNAE) e códigos da nota fiscal">
              <p className="mudo intro">
                Para cada CNAE da empresa, o sistema aponta os códigos de tributação nacional correspondentes. São eles que aparecem como sugestão ao emitir notas e ao cadastrar serviços.
              </p>
              {dados.sugestoes.length ? (
                <ul className="cnaes">
                  {dados.sugestoes.map((s) => (
                    <li key={s.cnae}>
                      <div className="cnae-cab">
                        <div>
                          <strong>{mascaraCnae(s.cnae)}</strong> {s.descricao}
                          {s.principal && <Selo tom="info">Principal</Selo>}
                        </div>
                        <BotaoIcone icone="x" titulo="Remover este CNAE" onClick={() => salvar({ cnaes: e.cnaes.filter((c) => soDigitos(c.codigo).padStart(7, '0') !== s.cnae) }, 'CNAE removido.')} />
                      </div>
                      {s.codigos.length ? (
                        <div className="cnae-codigos">
                          {s.codigos.map((c) => (
                            <span key={c.codigo} className="codigo-item"><b>{mascaraCodigo(c.codigo)}</b>{c.descricao}</span>
                          ))}
                          {s.origem === 'aproximada' && <small className="mudo">Correspondência aproximada pela descrição: confira antes de usar.</small>}
                        </div>
                      ) : (
                        <p className="mudo">{s.obs || 'Sem correspondência direta na lista de serviços. Na emissão, busque o serviço pelo nome.'}</p>
                      )}
                      {s.obs && s.codigos.length > 0 && <p className="mudo">{s.obs}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <Vazio icone="servicos" titulo="Nenhum CNAE cadastrado" texto="Use Buscar na Receita Federal, acima, ou adicione manualmente." />
              )}
              <div className="form-grade cnae-novo">
                <Campo rotulo="Adicionar CNAE" col={3}><input className="entrada" value={novoCnae.codigo} onChange={(ev) => setNovoCnae({ ...novoCnae, codigo: ev.target.value })} placeholder="6920-6/01" /></Campo>
                <Campo rotulo="Descrição" col={6}><input className="entrada" value={novoCnae.descricao} onChange={(ev) => setNovoCnae({ ...novoCnae, descricao: ev.target.value })} placeholder="Atividades de contabilidade" /></Campo>
                <div className="campo alinhado-fim" style={{ gridColumn: 'span 3' }}><Botao icone="mais" onClick={adicionarCnae}>Adicionar</Botao></div>
              </div>
              <p className="nota-rodape">A correspondência entre CNAE e código de serviço é uma sugestão para agilizar. Antes de transmitir notas reais, confirme o código no Emissor Nacional da NFS-e.</p>
            </Cartao>

            <Cartao titulo="Certificado digital (A1)">
              <Certificado cert={dados.certificado} onMudou={atualizarTudo} />
            </Cartao>

            <div className="grade c2">
              <Cartao titulo="Recebimento por Pix">
                <div className="form-grade">
                  <Campo rotulo="Tipo de chave" col={5}>
                    <select className="entrada" value={e.pix_tipo || 'cnpj'} onChange={(ev) => mudar('pix_tipo', ev.target.value)}>
                      {TIPOS_PIX.map((t) => <option key={t.valor} value={t.valor}>{t.nome}</option>)}
                    </select>
                  </Campo>
                  {texto('pix_chave', 'Chave Pix', 7)}
                  {texto('pix_nome', 'Nome do recebedor (opcional)', 12, { exemplo: 'Como aparece no banco. Padrão: nome fantasia' })}
                </div>
                <p className="nota-rodape">Com a chave cadastrada, cada cobrança ganha QR Code e Pix copia e cola com o valor preenchido. Boleto registrado e baixa automática dependem de conectar um banco ou gateway, que é a próxima etapa.</p>
              </Cartao>

              <Cartao titulo="Notas fiscais (NFS-e)">
                <div className="form-grade">
                  <Campo rotulo="Ambiente" col={12}>
                    <div className="entrada falsa"><Selo tom="info">Simulação</Selo><span className="mudo">Transmissão à Sefin Nacional: próxima etapa</span></div>
                  </Campo>
                  <Campo rotulo="Série" col={4}><input className="entrada" value={f.serie ?? ''} onChange={(ev) => mudarFiscal('serie', ev.target.value)} /></Campo>
                  <Campo rotulo="Próximo número" col={4}><input className="entrada" type="number" min="1" value={f.proximo_numero ?? 1} onChange={(ev) => mudarFiscal('proximo_numero', ev.target.value)} /></Campo>
                  <Campo rotulo="Alíquota de ISS (%)" col={4}><input className="entrada" type="number" min="0" max="5" step="0.01" value={f.aliquota_iss ?? 0} onChange={(ev) => mudarFiscal('aliquota_iss', ev.target.value)} /></Campo>
                  <Campo col={12} bloco>
                    <Interruptor valor={f.emissao_automatica} onMudar={(x) => mudarFiscal('emissao_automatica', x)}>Emitir a nota automaticamente quando o cliente pagar</Interruptor>
                  </Campo>
                </div>
              </Cartao>
            </div>

            {sujo && (
              <div className="barra-salvar">
                <span>Há alterações não salvas.</span>
                <Botao variante="primario" icone="check" carregando={salvando} onClick={() => salvar()}>Salvar alterações</Botao>
              </div>
            )}
          </div>
        )}
      </Estado>
    </>
  );
}
