// Códigos de Tributação Nacional (cTribNac) da NFS-e padrão nacional e a
// correspondência sugerida a partir do CNAE.
//
// O código tem 6 dígitos: item (2) + subitem (2) da LC 116/2003 + desdobro nacional (2).
// Esta é uma seleção dos serviços mais comuns; alguns subitens têm mais de um
// desdobro na lista oficial. Antes de transmitir notas reais, confira o código
// no Emissor Nacional (a correspondência CNAE -> serviço é uma sugestão, não uma regra legal).

const L = [
  ['010101', 'Análise e desenvolvimento de sistemas'],
  ['010201', 'Programação'],
  ['010301', 'Processamento, armazenamento ou hospedagem de dados, textos, imagens, vídeos, páginas eletrônicas, aplicativos e sistemas de informação'],
  ['010401', 'Elaboração de programas de computadores, inclusive de jogos eletrônicos'],
  ['010501', 'Licenciamento ou cessão de direito de uso de programas de computação'],
  ['010601', 'Assessoria e consultoria em informática'],
  ['010701', 'Suporte técnico em informática, inclusive instalação, configuração e manutenção de programas e bancos de dados'],
  ['010801', 'Planejamento, confecção, manutenção e atualização de páginas eletrônicas'],
  ['020101', 'Serviços de pesquisas e desenvolvimento de qualquer natureza'],
  ['030301', 'Exploração de salões de festas, centros de convenções, escritórios virtuais, stands e congêneres'],
  ['040101', 'Medicina e biomedicina'],
  ['040801', 'Terapia ocupacional, fisioterapia e fonoaudiologia'],
  ['041201', 'Odontologia'],
  ['041601', 'Psicologia'],
  ['050101', 'Medicina veterinária e zootecnia'],
  ['060101', 'Barbearia, cabeleireiros, manicuros, pedicuros e congêneres'],
  ['060201', 'Esteticistas, tratamento de pele, depilação e congêneres'],
  ['060401', 'Ginástica, dança, esportes, natação, artes marciais e demais atividades físicas'],
  ['070101', 'Engenharia, agronomia, agrimensura, arquitetura, geologia, urbanismo, paisagismo e congêneres'],
  ['070201', 'Execução, por administração, empreitada ou subempreitada, de obras de construção civil, hidráulica ou elétrica'],
  ['070301', 'Elaboração de planos diretores, estudos de viabilidade, anteprojetos, projetos básicos e executivos de engenharia'],
  ['070501', 'Reparação, conservação e reforma de edifícios, estradas, pontes, portos e congêneres'],
  ['071001', 'Limpeza, manutenção e conservação de vias e logradouros públicos, imóveis, chaminés, piscinas, parques e jardins'],
  ['071901', 'Acompanhamento e fiscalização da execução de obras de engenharia, arquitetura e urbanismo'],
  ['080201', 'Instrução, treinamento, orientação pedagógica e educacional, avaliação de conhecimentos de qualquer natureza'],
  ['090201', 'Agenciamento, organização, promoção, intermediação e execução de programas de turismo, passeios, viagens e hospedagens'],
  ['100101', 'Agenciamento, corretagem ou intermediação de câmbio, de seguros, de cartões de crédito, de planos de saúde e de previdência privada'],
  ['100201', 'Agenciamento, corretagem ou intermediação de títulos em geral, valores mobiliários e contratos quaisquer'],
  ['100501', 'Agenciamento, corretagem ou intermediação de bens móveis ou imóveis, não abrangidos em outros itens ou subitens'],
  ['100901', 'Representação de qualquer natureza, inclusive comercial'],
  ['110201', 'Vigilância, segurança ou monitoramento de bens, pessoas e semoventes'],
  ['130301', 'Fotografia e cinematografia, inclusive revelação, ampliação, cópia, reprodução, trucagem e congêneres'],
  ['140101', 'Lubrificação, limpeza, revisão, conserto, restauração, manutenção e conservação de máquinas, veículos, aparelhos e equipamentos'],
  ['140601', 'Instalação e montagem de aparelhos, máquinas e equipamentos, prestados ao usuário final'],
  ['170101', 'Assessoria ou consultoria de qualquer natureza, não contida em outros itens da lista'],
  ['170201', 'Datilografia, digitação, expediente, secretaria em geral, redação, revisão, tradução, apoio e infraestrutura administrativa'],
  ['170301', 'Planejamento, coordenação, programação ou organização técnica, financeira ou administrativa'],
  ['170401', 'Recrutamento, agenciamento, seleção e colocação de mão de obra'],
  ['170501', 'Fornecimento de mão de obra, mesmo em caráter temporário'],
  ['170601', 'Propaganda e publicidade, inclusive promoção de vendas, planejamento de campanhas e elaboração de materiais publicitários'],
  ['170801', 'Franquia (franchising)'],
  ['170901', 'Perícias, laudos, exames técnicos e análises técnicas'],
  ['171001', 'Planejamento, organização e administração de feiras, exposições, congressos e congêneres'],
  ['171101', 'Organização de festas e recepções; bufê'],
  ['171201', 'Administração em geral, inclusive de bens e negócios de terceiros'],
  ['171301', 'Leilão e congêneres'],
  ['171401', 'Advocacia'],
  ['171501', 'Arbitragem de qualquer espécie, inclusive jurídica'],
  ['171601', 'Auditoria'],
  ['171701', 'Análise de Organização e Métodos'],
  ['171801', 'Atuária e cálculos técnicos de qualquer natureza'],
  ['171901', 'Contabilidade, inclusive serviços técnicos e auxiliares'],
  ['172001', 'Consultoria e assessoria econômica ou financeira'],
  ['172101', 'Estatística'],
  ['172201', 'Cobrança em geral'],
  ['172301', 'Assessoria, análise, avaliação, cadastro, gerenciamento de informações e administração de contas a receber ou a pagar (factoring)'],
  ['172401', 'Apresentação de palestras, conferências, seminários e congêneres'],
  ['230101', 'Serviços de programação e comunicação visual, desenho industrial e congêneres'],
  ['240101', 'Serviços de chaveiros, confecção de carimbos, placas, sinalização visual, banners, adesivos e congêneres'],
  ['260101', 'Coleta, remessa ou entrega de correspondências, documentos, objetos, bens ou valores; courrier e congêneres'],
  ['280101', 'Serviços de avaliação de bens e serviços de qualquer natureza'],
  ['310101', 'Serviços técnicos em edificações, eletrônica, eletrotécnica, mecânica, telecomunicações e congêneres'],
  ['330101', 'Serviços de desembaraço aduaneiro, comissários, despachantes e congêneres'],
  ['350101', 'Serviços de reportagem, assessoria de imprensa, jornalismo e relações públicas'],
];

export const CODIGOS = L.map(([codigo, descricao]) => ({
  codigo,
  item: `${codigo.slice(0, 2)}.${codigo.slice(2, 4)}`,
  descricao,
}));

const porCodigo = new Map(CODIGOS.map((c) => [c.codigo, c]));
export const codigoInfo = (codigo) => porCodigo.get(String(codigo || '')) || null;

// CNAE (7 dígitos, sem pontuação) -> códigos nacionais sugeridos, do mais provável ao menos.
export const CNAE_MAPA = {
  '6920601': { codigos: ['171901'] },
  '6920602': { codigos: ['171601', '170101', '171901'] },
  '6911701': { codigos: ['171401'] },
  '6911702': { codigos: ['171401', '171501'] },
  '6911703': { codigos: ['170101'] },
  '6821801': { codigos: ['100501', '280101'] },
  '6821802': { codigos: ['100501'] },
  '6822600': { codigos: ['171201'] },
  '6810201': { codigos: [], obs: 'Compra e venda de imóveis próprios não é serviço: não gera NFS-e.' },
  '6810202': { codigos: [], obs: 'Aluguel de imóveis próprios não é serviço da LC 116: não gera NFS-e de ISS. A nota cobre a taxa de administração ou a intermediação.' },
  '7020400': { codigos: ['170101', '170301'] },
  '8211300': { codigos: ['170201'] },
  '8219999': { codigos: ['170201'] },
  '8291100': { codigos: ['172201'] },
  '8299799': { codigos: ['170201', '170101'] },
  '6201501': { codigos: ['010101', '010201', '010401'] },
  '6201502': { codigos: ['010801', '010101'] },
  '6202300': { codigos: ['010501', '010401'] },
  '6203100': { codigos: ['010501'] },
  '6204000': { codigos: ['010601'] },
  '6209100': { codigos: ['010701'] },
  '6311900': { codigos: ['010301'] },
  '6399200': { codigos: ['170101'] },
  '6619302': { codigos: ['100201'] },
  '6622300': { codigos: ['100101'] },
  '7111100': { codigos: ['070101'] },
  '7112000': { codigos: ['070101', '070301', '071901'] },
  '7119703': { codigos: ['310101'] },
  '7120100': { codigos: ['170901'] },
  '7311400': { codigos: ['170601'] },
  '7319002': { codigos: ['170601'] },
  '7319004': { codigos: ['170601', '170101'] },
  '7410202': { codigos: ['230101'] },
  '7410299': { codigos: ['230101'] },
  '7420001': { codigos: ['130301'] },
  '7490104': { codigos: ['100201'] },
  '7500100': { codigos: ['050101'] },
  '7810800': { codigos: ['170401'] },
  '7820500': { codigos: ['170501'] },
  '7911200': { codigos: ['090201'] },
  '8020001': { codigos: ['110201'] },
  '8121400': { codigos: ['071001'] },
  '8230001': { codigos: ['171001', '171101'] },
  '8599604': { codigos: ['080201'] },
  '8599699': { codigos: ['080201', '172401'] },
  '8630503': { codigos: ['040101'] },
  '8630504': { codigos: ['041201'] },
  '8650003': { codigos: ['041601'] },
  '8650004': { codigos: ['040801'] },
  '9313100': { codigos: ['060401'] },
  '9511800': { codigos: ['140101'] },
  '4520001': { codigos: ['140101'] },
  '9602501': { codigos: ['060101'] },
  '9602502': { codigos: ['060201'] },
  '4619200': { codigos: ['100901'] },
  '4618499': { codigos: ['100901'] },
};

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function buscarCodigos(termo, limite = 30) {
  const t = semAcento(termo).trim();
  if (!t) return CODIGOS.slice(0, limite);
  const digitos = t.replace(/\D/g, '');
  const palavras = t.split(/\s+/).filter((p) => p.length > 1);
  return CODIGOS.filter((c) => {
    if (digitos && c.codigo.startsWith(digitos)) return true;
    const alvo = semAcento(`${c.item} ${c.descricao}`);
    return palavras.length > 0 && palavras.every((p) => alvo.includes(p));
  }).slice(0, limite);
}

// Para cada CNAE da empresa, devolve os códigos nacionais correspondentes.
// Sem correspondência direta, tenta achar por palavras da descrição do CNAE.
export function sugestoesPorCnae(cnaes = []) {
  const ignorar = new Set(['atividades', 'servicos', 'outras', 'outros', 'exceto', 'para', 'geral', 'especificadas', 'anteriormente']);
  return cnaes.map((c) => {
    const codigo = String(c.codigo || '').replace(/\D/g, '').padStart(7, '0');
    const mapa = CNAE_MAPA[codigo];
    let codigos = mapa ? mapa.codigos.map(codigoInfo).filter(Boolean) : [];
    let origem = mapa ? 'correspondencia' : 'sem';
    if (!mapa) {
      const chaves = semAcento(c.descricao).split(/[^a-z]+/).filter((p) => p.length > 4 && !ignorar.has(p));
      const achados = CODIGOS.filter((k) => chaves.some((p) => semAcento(k.descricao).includes(p.slice(0, 7)))).slice(0, 3);
      if (achados.length) {
        codigos = achados;
        origem = 'aproximada';
      }
    }
    return { cnae: codigo, descricao: c.descricao || '', principal: !!c.principal, codigos, origem, obs: mapa?.obs || '' };
  });
}
