// Dados de demonstração: um escritório de contabilidade fictício com 12 clientes,
// 6 meses de histórico e o mês atual em andamento. Tudo é relativo à data de hoje.
import { db, q, q1, run, inserir, setConfig, getConfig, hoje, maisDias, mesDe, diaDoMes, transacao } from './db.js';
import { gerarCobrancas } from './regras.js';
import { SEGMENTOS, MODELOS_PADRAO } from './segmentos.js';
import { FISCAL_PADRAO } from './fiscal.js';

function digitos(base, pesos) {
  const r = base.split('').reduce((t, d, i) => t + Number(d) * pesos[i], 0) % 11;
  return r < 2 ? 0 : 11 - r;
}

// Números com dígitos verificadores válidos, só para a demonstração.
function cnpjFicticio(n) {
  const base = `${String(11000000 + n * 7310519).slice(0, 8)}0001`;
  const d1 = digitos(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = digitos(base + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${base}${d1}${d2}`;
}

function cpfFicticio(n) {
  const base = String(100000000 + n * 73105191).slice(0, 9);
  const d1 = digitos(base, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = digitos(base + d1, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${base}${d1}${d2}`;
}

// nome, fantasia, contato, tipo, mensalidade, dia de vencimento, perfil de pagador, etiquetas
const CLIENTES = [
  ['Padaria Pão Dourado Ltda', 'Pão Dourado', 'Marcos', 'PJ', 890, 5, 'bom', 'Simples Nacional, Comércio'],
  ['Clínica Vida Plena S/S', 'Vida Plena', 'Dra. Renata', 'PJ', 1850, 10, 'bom', 'Lucro Presumido, Saúde'],
  ['Auto Center Rota 66 Ltda', 'Rota 66', 'Juliano', 'PJ', 1200, 5, 'medio', 'Simples Nacional, Serviços'],
  ['Studio Bella Estética ME', 'Studio Bella', 'Camila', 'PJ', 450, 15, 'ruim', 'MEI, Beleza'],
  ['Construtora Alicerce Ltda', 'Alicerce', 'Paulo', 'PJ', 2800, 10, 'adiantado', 'Lucro Presumido, Construção'],
  ['Mercadinho Bom Preço Ltda', 'Bom Preço', 'Lúcia', 'PJ', 760, 5, 'devedor', 'Simples Nacional, Comércio'],
  ['TechNova Soluções em TI Ltda', 'TechNova', 'Bruno', 'PJ', 1500, 20, 'adiantado', 'Simples Nacional, Tecnologia'],
  ['Helena Prado', 'Helena Prado Arquitetura', 'Helena', 'PF', 350, 15, 'bom', 'Autônoma'],
  ['Restaurante Sabor da Serra Ltda', 'Sabor da Serra', 'Antônio', 'PJ', 980, 10, 'medio', 'Simples Nacional, Alimentação'],
  ['Farmácia Saúde Já Ltda', 'Saúde Já', 'Roberta', 'PJ', 1100, 20, 'bom', 'Simples Nacional, Comércio'],
  ['Transportadora Via Rápida Ltda', 'Via Rápida', 'Sérgio', 'PJ', 2400, 15, 'medio', 'Lucro Real, Transporte'],
  ['Pet Shop Amigo Fiel ME', 'Amigo Fiel', 'Tatiane', 'PJ', 680, 5, 'bom', 'Simples Nacional, Pet'],
];

// Dias de atraso (negativo = adiantado) em cada um dos 6 meses de histórico.
const ATRASOS = {
  bom: [0, -1, 0, 0, -2, 0],
  adiantado: [-3, -2, -4, -1, -3, -2],
  medio: [3, 0, 6, 2, 9, 4],
  ruim: [12, 5, 18, 8, 22, 14],
  devedor: [10, 15, 7, 20, 12, null], // null = não pagou
};

// descrição, fornecedor, categoria, valor, dia
const DESPESAS = [
  ['Folha de pagamento', 'Equipe', 'Pessoal', 4200, 5],
  ['Pró-labore', 'Sócios', 'Pessoal', 3000, 5],
  ['Aluguel do escritório', 'Imobiliária Central', 'Aluguel', 2400, 10],
  ['Internet e telefonia', 'Operadora', 'Infraestrutura', 289.9, 12],
  ['Sistema contábil', 'Software House', 'Software', 690, 15],
  ['Energia elétrica', 'Concessionária', 'Infraestrutura', 430, 18],
  ['DAS - Simples Nacional', 'Receita Federal', 'Impostos', 900, 20],
  ['Marketing digital', 'Agência Criativa', 'Marketing', 450, 25],
];

export function modelosPadrao() {
  if (q1('SELECT COUNT(*) AS n FROM modelos').n) return;
  MODELOS_PADRAO.forEach((m) => inserir('modelos', m));
}

export function semear() {
  if (getConfig('semeado', null)) return;
  const h = hoje();
  transacao(() => {
    setConfig('empresa', {
      razao_social: 'Escritório Modelo Contabilidade Ltda',
      fantasia: 'Escritório Modelo',
      cnpj: cnpjFicticio(99),
      inscricao_municipal: '',
      regime: 'simples',
      segmento: 'contabilidade',
      email: 'contato@escritoriomodelo.exemplo',
      telefone: '(11) 4000-0000',
      cep: '01000000',
      endereco: 'Rua das Acácias',
      numero: '100',
      bairro: 'Centro',
      cidade: 'São Paulo',
      uf: 'SP',
      cod_municipio: '3550308',
      cnaes: [
        { codigo: '6920601', descricao: 'Atividades de contabilidade', principal: true },
        { codigo: '6920602', descricao: 'Atividades de consultoria e auditoria contábil e tributária', principal: false },
        { codigo: '8211300', descricao: 'Serviços combinados de escritório e apoio administrativo', principal: false },
      ],
      pix_tipo: 'cnpj',
      pix_chave: '',
    });
    setConfig('fiscal', FISCAL_PADRAO);
    modelosPadrao();

    const servicos = SEGMENTOS.contabilidade.servicos.map((s) => ({ ...s, id: inserir('servicos', s) }));
    const honorarios = servicos[0];

    const clientes = CLIENTES.map(([nome, fantasia, contato, tipo, valor, dia, perfil, tags], i) => {
      const id = inserir('clientes', {
        tipo, nome, fantasia, contato, tags,
        documento: tipo === 'PJ' ? cnpjFicticio(i + 1) : cpfFicticio(i + 1),
        email: `financeiro@${fantasia.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}.exemplo`,
        telefone: `(11) 9${String(8000 + i * 37).padStart(4, '0')}-${String(1000 + i * 211).slice(0, 4)}`,
        cep: '01000000', endereco: 'Rua do Comércio', numero: String(100 + i * 12), bairro: 'Centro',
        cidade: 'São Paulo', uf: 'SP', cod_municipio: '3550308',
      });
      const assinatura = inserir('assinaturas', {
        cliente_id: id, servico_id: honorarios.id, descricao: 'Honorários contábeis', valor, dia_vencimento: dia,
        forma: i % 3 === 0 ? 'boleto' : 'pix', emitir_nfse: 1, inicio: diaDoMes(mesDe(-8), 1),
      });
      return { id, nome, valor, dia, perfil, assinatura };
    });

    // 6 meses de histórico
    for (let k = 0; k < 6; k++) {
      const mes = mesDe(k - 6);
      const rotulo = `${mes.slice(5, 7)}/${mes.slice(0, 4)}`;
      for (const c of clientes) {
        const venc = diaDoMes(mes, c.dia);
        const atraso = ATRASOS[c.perfil][k];
        const pago = atraso === null ? null : maisDias(venc, atraso);
        run(
          `INSERT INTO cobrancas (cliente_id, assinatura_id, servico_id, descricao, valor, vencimento, competencia, forma, status, pago_em, valor_pago, emitir_nfse)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pix', ?, ?, ?, 0)`,
          c.id, c.assinatura, honorarios.id, `Honorários contábeis - ${rotulo}`, c.valor, venc, mes,
          pago ? 'paga' : 'aberta', pago, pago ? c.valor : null,
        );
      }
      for (const [descricao, fornecedor, categoria, valor, dia] of DESPESAS) {
        const venc = diaDoMes(mes, dia);
        const v = descricao === 'Energia elétrica' ? valor + ((k * 37) % 90) - 30 : valor;
        inserir('despesas', { descricao, fornecedor, categoria, valor: v, vencimento: venc, status: 'paga', pago_em: venc, recorrente: 1 });
      }
    }

    // Serviços avulsos no histórico
    const avulso = (cliente, servico, mesesAtras, dia) => {
      const venc = diaDoMes(mesDe(-mesesAtras), dia);
      inserir('cobrancas', {
        cliente_id: cliente.id, servico_id: servico.id, descricao: servico.nome, valor: servico.preco, vencimento: venc,
        competencia: venc.slice(0, 7), forma: 'pix', status: 'paga', pago_em: venc, valor_pago: servico.preco, emitir_nfse: 0,
      });
    };
    avulso(clientes[6], servicos[2], 2, 12);
    avulso(clientes[7], servicos[3], 4, 22);
    avulso(clientes[1], servicos[6], 1, 18);

    // Mês atual: gera pelas recorrências e paga conforme o perfil de cada cliente
    gerarCobrancas(mesDe(0));
    for (const c of clientes) {
      const cob = q1('SELECT * FROM cobrancas WHERE assinatura_id = ? AND competencia = ?', c.assinatura, mesDe(0));
      const vencida = cob.vencimento < h;
      let pago = null;
      if (c.perfil === 'adiantado') pago = cob.vencimento <= h ? cob.vencimento : maisDias(h, -1);
      else if (c.perfil === 'bom' && vencida) pago = cob.vencimento;
      if (pago) run("UPDATE cobrancas SET status = 'paga', pago_em = ?, valor_pago = valor WHERE id = ?", pago, cob.id);
    }
    for (const [descricao, fornecedor, categoria, valor, dia] of DESPESAS) {
      const venc = diaDoMes(mesDe(0), dia);
      const paga = venc < h;
      inserir('despesas', { descricao, fornecedor, categoria, valor, vencimento: venc, status: paga ? 'paga' : 'aberta', pago_em: paga ? venc : null, recorrente: 1 });
    }
    inserir('despesas', { descricao: 'Anuidade do conselho de classe', fornecedor: 'Conselho Regional', categoria: 'Impostos', valor: 620, vencimento: h, status: 'aberta' });
    inserir('despesas', { descricao: 'Material de escritório', fornecedor: 'Papelaria Central', categoria: 'Outros', valor: 184.5, vencimento: maisDias(h, -1), status: 'aberta' });

    // Agenda
    const ev = (titulo, tipo, dias, hora, duracaoMin, cliente, local, concluido = 0) => {
      const dia = maisDias(h, dias);
      const [hh, mm] = hora.split(':').map(Number);
      const fim = new Date(2000, 0, 1, hh, mm + duracaoMin);
      inserir('eventos', {
        titulo, tipo, cliente_id: cliente?.id, local, concluido,
        inicio: `${dia}T${hora}`,
        fim: `${dia}T${String(fim.getHours()).padStart(2, '0')}:${String(fim.getMinutes()).padStart(2, '0')}`,
      });
    };
    ev('Reunião de alinhamento', 'reuniao', -3, '10:00', 60, clientes[8], 'Escritório', 1);
    ev('Fechamento mensal', 'reuniao', 0, '14:00', 60, clientes[1], 'Videochamada');
    ev('Ligar sobre pendências', 'ligacao', 0, '16:30', 15, clientes[5], '');
    ev('Onboarding do novo sistema', 'reuniao', 1, '10:00', 90, clientes[6], 'Videochamada');
    ev('Entrega dos balancetes', 'tarefa', 2, '09:00', 30, null, '');
    ev('Prazo: obrigações acessórias do mês', 'prazo', 4, '18:00', 0, null, '');
    ev('Visita ao cliente', 'visita', 6, '15:00', 120, clientes[4], 'Sede do cliente');
    ev('Planejamento tributário do próximo ano', 'reuniao', 9, '11:00', 90, clientes[10], 'Escritório');

    // Orçamentos
    inserir('orcamentos', {
      numero: 1, cliente_nome: 'Oficina Dois Irmãos (em prospecção)', status: 'enviado', validade: maisDias(h, 10), desconto: 100,
      total: 1990, observacoes: 'Pagamento da abertura em até 2x. Honorários mensais a partir do início das atividades.',
      itens: JSON.stringify([
        { servico_id: servicos[1].id, nome: servicos[1].nome, descricao: servicos[1].descricao, qtd: 1, preco: 1200 },
        { servico_id: servicos[0].id, nome: servicos[0].nome, descricao: 'Primeiro mês', qtd: 1, preco: 890 },
      ]),
    });
    inserir('orcamentos', {
      numero: 2, cliente_id: clientes[7].id, cliente_nome: clientes[7].nome, status: 'rascunho', validade: maisDias(h, 15), desconto: 0, total: 980,
      itens: JSON.stringify([
        { servico_id: servicos[3].id, nome: servicos[3].nome, descricao: servicos[3].descricao, qtd: 1, preco: 280 },
        { servico_id: servicos[6].id, nome: servicos[6].nome, descricao: 'Revisão do carnê-leão', qtd: 2, preco: 350 },
      ]),
    });

    // Histórico da ficha de cada cliente: um registro por pagamento já recebido
    for (const c of q("SELECT cliente_id, descricao, valor, valor_pago, pago_em FROM cobrancas WHERE status = 'paga' ORDER BY pago_em")) {
      const valor = (c.valor_pago ?? c.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      run('INSERT INTO atividades (cliente_id, tipo, descricao, criado_em) VALUES (?, ?, ?, ?)',
        c.cliente_id, 'pagamento', `Pagamento de ${valor} recebido: ${c.descricao}`, `${c.pago_em} 10:00:00`);
    }

    setConfig('demo', { ativo: true });
    setConfig('semeado', { em: new Date().toISOString() });
  });
}

// Apaga tudo o que é de demonstração e deixa o sistema pronto para os dados reais.
// O certificado digital, se já importado, é mantido.
export function limparDemo() {
  transacao(() => {
    for (const t of ['atividades', 'recibos', 'orcamentos', 'eventos', 'cobrancas', 'notas', 'assinaturas', 'despesas', 'servicos', 'clientes', 'modelos']) {
      db.exec(`DELETE FROM ${t}`);
    }
    db.exec('DELETE FROM sqlite_sequence');
    setConfig('empresa', { segmento: '', regime: 'simples', cnaes: [], pix_tipo: 'cnpj', pix_chave: '' });
    setConfig('fiscal', FISCAL_PADRAO);
    setConfig('demo', { ativo: false });
    setConfig('semeado', { em: new Date().toISOString() });
    modelosPadrao();
  });
  return q('SELECT COUNT(*) AS n FROM clientes')[0].n === 0;
}
