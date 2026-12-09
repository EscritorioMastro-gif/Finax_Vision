// Tabelas de serviços sugeridas por segmento e modelos de mensagem padrão.
// [nome, descrição, preço, unidade, código de tributação nacional]
const S = (nome, descricao, preco, unidade, ctribnac) => ({ nome, descricao, preco, unidade, ctribnac });

export const SEGMENTOS = {
  contabilidade: {
    nome: 'Escritório de contabilidade',
    recorrencia: 'Honorários contábeis',
    servicos: [
      S('Honorários contábeis mensais', 'Escrituração contábil e fiscal, folha e obrigações acessórias', 890, 'mês', '171901'),
      S('Abertura de empresa', 'Contrato social, CNPJ, inscrições e alvará', 1200, 'un', '171901'),
      S('Alteração contratual', 'Elaboração e registro da alteração', 650, 'un', '171901'),
      S('Declaração de IRPF', 'Imposto de renda da pessoa física', 280, 'un', '171901'),
      S('Folha de pagamento', 'Processamento por funcionário', 45, 'func.', '171901'),
      S('BPO financeiro', 'Contas a pagar, a receber e conciliação', 1500, 'mês', '170201'),
      S('Consultoria tributária', 'Planejamento e revisão tributária', 350, 'hora', '170101'),
      S('Certidões e regularizações', 'Emissão de certidões e regularização de pendências', 180, 'un', '171901'),
    ],
  },
  imobiliaria: {
    nome: 'Imobiliária',
    recorrencia: 'Aluguel e taxa de administração',
    servicos: [
      S('Taxa de administração de locação', 'Administração mensal do contrato de aluguel', 250, 'mês', '171201'),
      S('Intermediação de locação', 'Captação do inquilino (equivalente ao primeiro aluguel)', 2500, 'un', '100501'),
      S('Corretagem de venda', 'Intermediação na compra e venda de imóvel', 18000, 'un', '100501'),
      S('Avaliação de imóvel', 'Parecer de avaliação mercadológica', 600, 'un', '280101'),
      S('Vistoria de imóvel', 'Laudo de vistoria de entrada ou saída', 250, 'un', '170901'),
      S('Elaboração de contrato', 'Contrato de locação ou de compra e venda', 350, 'un', '170201'),
      S('Administração de condomínio', 'Gestão administrativa e financeira', 1800, 'mês', '171201'),
    ],
  },
  advocacia: {
    nome: 'Escritório de advocacia',
    recorrencia: 'Honorários advocatícios',
    servicos: [
      S('Assessoria jurídica mensal', 'Honorários de partido: consultivo recorrente', 2500, 'mês', '171401'),
      S('Consulta jurídica', 'Atendimento e orientação', 400, 'hora', '171401'),
      S('Elaboração de contrato', 'Redação e revisão contratual', 1200, 'un', '171401'),
      S('Parecer jurídico', 'Análise e parecer por escrito', 1800, 'un', '171401'),
      S('Acompanhamento processual', 'Acompanhamento mensal por processo', 600, 'mês', '171401'),
      S('Audiência ou diligência', 'Participação em audiência ou diligência externa', 500, 'un', '171401'),
      S('Honorários de êxito', 'Percentual sobre o proveito econômico', 0, '%', '171401'),
    ],
  },
  outros: {
    nome: 'Outro tipo de empresa de serviços',
    recorrencia: 'Mensalidade',
    servicos: [
      S('Mensalidade de serviço', 'Serviço recorrente mensal', 400, 'mês', '170101'),
      S('Consultoria', 'Hora técnica de consultoria', 250, 'hora', '170101'),
      S('Serviço avulso', 'Atendimento pontual', 300, 'un', '170101'),
    ],
  },
};

export const MODELOS_PADRAO = [
  {
    nome: 'Lembrete antes do vencimento',
    gatilho: 'lembrete',
    canal: 'whatsapp',
    texto:
      'Olá, {contato}! Tudo bem?\n\nPassando para lembrar que *{descricao}*, no valor de *{valor}*, vence em *{vencimento}*.\n\nPara pagar por Pix, copie e cole o código abaixo:\n{pix}\n\nQualquer dúvida, é só chamar.\n{empresa}',
  },
  {
    nome: 'Vence hoje',
    gatilho: 'vencimento',
    canal: 'whatsapp',
    texto:
      'Olá, {contato}! Hoje vence *{descricao}*, no valor de *{valor}*.\n\nPix copia e cola:\n{pix}\n\nSe já pagou, pode desconsiderar. Obrigado!\n{empresa}',
  },
  {
    nome: 'Cobrança em atraso',
    gatilho: 'atraso',
    canal: 'whatsapp',
    texto:
      'Olá, {contato}. Não identificamos o pagamento de *{descricao}* ({valor}), vencido em {vencimento}, há {dias_atraso} dia(s).\n\nSe o pagamento já foi feito, por favor nos envie o comprovante.\n\nPara regularizar por Pix, copie e cole o código abaixo:\n{pix}\n\nPrecisando negociar, fale com a gente.\n{empresa}',
  },
  {
    nome: 'Agradecimento pelo pagamento',
    gatilho: 'agradecimento',
    canal: 'whatsapp',
    texto: 'Olá, {contato}! Confirmamos o recebimento de *{valor}* referente a {descricao}. Muito obrigado pela pontualidade!\n{empresa}',
  },
  {
    nome: 'Envio de nota fiscal',
    gatilho: 'livre',
    canal: 'email',
    texto: 'Olá, {contato}.\n\nSegue a nota fiscal de serviço referente a {descricao}, no valor de {valor}.\n\nAtenciosamente,\n{empresa}',
  },
];
