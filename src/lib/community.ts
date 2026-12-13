import type { BusinessCommunityCategory } from '../types';

export const COMMUNITY_CATEGORIES: BusinessCommunityCategory[] = [
  'Comércio e revenda',
  'Negócios digitais',
  'Agricultura',
  'Alimentação e restauração',
  'Moda e beleza',
  'Tecnologia',
  'Importação e exportação',
  'Marketing e publicidade',
  'Prestação de serviços',
  'Pequenos negócios',
  'Ideias inovadoras',
];

export const COMMUNITY_COUNTRIES: Array<{ code: string; label: string }> = [
  { code: 'Angola', label: 'Angola' },
  { code: 'Moçambique', label: 'Moçambique' },
  { code: 'Cabo Verde', label: 'Cabo Verde' },
  { code: 'São Tomé e Príncipe', label: 'São Tomé e Príncipe' },
  { code: 'Guiné-Bissau', label: 'Guiné-Bissau' },
  { code: 'Portugal', label: 'Portugal' },
  { code: 'Brasil', label: 'Brasil' },
  { code: 'África do Sul', label: 'África do Sul' },
  { code: 'Internacional', label: 'Internacional' },
];

export function normalizeCommunityCountry(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return 'Angola';
  const upper = val.toUpperCase();
  if (upper === 'AO' || upper === 'ANGOLA') return 'Angola';
  if (upper === 'MZ' || upper === 'MOÇAMBIQUE' || upper === 'MOCAMBIQUE') return 'Moçambique';
  if (upper === 'CV' || upper === 'CABO VERDE') return 'Cabo Verde';
  if (upper === 'ST' || upper === 'SÃO TOMÉ E PRÍNCIPE' || upper === 'SAO TOME') return 'São Tomé e Príncipe';
  if (upper === 'GW' || upper === 'GUINÉ-BISSAU') return 'Guiné-Bissau';
  if (upper === 'PT' || upper === 'PORTUGAL') return 'Portugal';
  if (upper === 'BR' || upper === 'BRASIL') return 'Brasil';
  if (upper === 'ZA' || upper === 'ÁFRICA DO SUL') return 'África do Sul';
  return val.slice(0, 80);
}

export interface EditorialSeedIdea {
  id: string;
  title: string;
  description: string;
  category: BusinessCommunityCategory;
  country: string;
  howToStart: string;
  resourcesNeeded: string;
  firstCustomers: string;
  challenges: string;
  personalExperience: string;
  improvementSuggestions: string;
  featured: boolean;
}

export const EDITORIAL_BUSINESS_IDEAS: EditorialSeedIdea[] = [
  {
    id: 'editorial_idea_01',
    title: 'IDEIA 1 — Venda por encomenda através do WhatsApp',
    description:
      'Uma pessoa pode começar a vender roupas, calçados ou acessórios sem precisar de comprar grandes quantidades de mercadoria. Primeiro apresenta os produtos, recebe encomendas, confirma a disponibilidade com o fornecedor e organiza a entrega.',
    category: 'Comércio e revenda',
    country: 'Angola',
    howToStart:
      '1) Escolha 10 a 15 peças com boa procura junto de fornecedores locais ou armazenistas de confiança.\n2) Tire fotografias nítidas e defina preços já com margem de lucro e entrega.\n3) Monte um catálogo organizado no WhatsApp Business e receba encomendas com sinal antecipado (ex.: 50%) antes de levantar a mercadoria.',
    resourcesNeeded:
      'Telemóvel com WhatsApp Business, acordo prévio com 2 ou 3 fornecedores confiáveis, tabela de preços atualizada e um parceiro de entregas rápidas na sua zona.',
    firstCustomers:
      'Comece pelos contactos do telemóvel, estados diários do WhatsApp, grupos de bairro ou condomínio e recomendações de amigas/colegas que já gostam do seu estilo.',
    challenges:
      'Ruptura de stock no fornecedor após confirmar ao cliente, variações de tamanho/numeração e clientes que desistem se não houver sinal antecipado.',
    personalExperience:
      'Modelo ideal para iniciar com baixo capital em Angola e validar quais produtos vendem mais antes de investir em stock próprio.',
    improvementSuggestions:
      'Use a Minha Loja Online do VENDEFÁCIL AI para enviar um link limpo de catálogo e registe cada venda no sistema para acompanhar lucros reais.',
    featured: true,
  },
  {
    id: 'editorial_idea_02',
    title: 'IDEIA 2 — Entrega de produtos de pequenos comerciantes',
    description:
      'Criar um serviço local de entregas para lojas, vendedores de comida, lojas de roupa e pequenos comerciantes que não possuem entregadores próprios.',
    category: 'Prestação de serviços',
    country: 'Angola',
    howToStart:
      '1) Mapeie zonas comerciais movimentadas e feche uma tabela simples de preços por distância.\n2) Aborde 10 vendedores que vendem pelo WhatsApp ou Instagram e proponha pacotes semanais ou pagamento por corrida.\n3) Garanta confirmação de entrega por foto ou assinatura simples.',
    resourcesNeeded:
      'Motorizada (ou bicicleta elétrica em zonas curtas), mochila térmica/caixa protetora, WhatsApp para coordenação de rotas e controlo de recebimentos.',
    firstCustomers:
      'Marmitarias caseiras, pastelarias de bairro, lojas de cosméticos e vendedores de roupa online que perdem vendas por não terem entregas pontuais.',
    challenges:
      'Trânsito intenso em horas de ponta, endereços sem numeração exata e gestão cuidadosa de pagamentos na entrega (cash on delivery).',
    personalExperience:
      'Comerciantes que encontram um entregador pontual e de confiança tornam-se clientes recorrentes todas as semanas.',
    improvementSuggestions:
      'Crie horários fixos de recolha (ex.: manhã e tarde) para agrupar várias entregas na mesma rota e aumentar a rentabilidade por viagem.',
    featured: true,
  },
  {
    id: 'editorial_idea_03',
    title: 'IDEIA 3 — Cestas alimentares económicas',
    description:
      'Montar cestas com produtos essenciais, como arroz, óleo, açúcar, massa e feijão. Criar diferentes opções de preços e aceitar encomendas antecipadas.',
    category: 'Alimentação e restauração',
    country: 'Angola',
    howToStart:
      '1) Negocie compra em caixa ou saco diretamente em armazenistas grossistas.\n2) Crie 3 tamanhos de cesta (Básica, Familiar e Económica) com lista transparente de quantidades.\n3) Abra encomendas semanais até quinta-feira e faça entregas concentradas sexta e sábado.',
    resourcesNeeded:
      'Lista de armazenistas grossistas, sacos ou caixas resistentes, balança simples para conferência e capital inicial para o primeiro lote de encomendas confirmadas.',
    firstCustomers:
      'Famílias trabalhadoras, grupos de colegas de escritório, associações locais e familiares no exterior que querem enviar cestas mensais para Angola.',
    challenges:
      'Oscilação rápida dos preços dos produtos importados e margem apertada que exige controlo rigoroso dos custos de transporte.',
    personalExperience:
      'A compra antecipada em grupo reduz drasticamente o risco de ficar com mercadoria parada e melhora o preço final para as famílias.',
    improvementSuggestions:
      'Calcule exatamente o custo unitário e o lucro líquido de cada cesta no módulo Produtos e Despesas para nunca vender abaixo da margem.',
    featured: false,
  },
  {
    id: 'editorial_idea_04',
    title: 'IDEIA 4 — Gestão digital para pequenos negócios',
    description:
      'Oferecer aos comerciantes um serviço simples de organização de vendas, stock, despesas e clientes através de ferramentas digitais.',
    category: 'Tecnologia',
    country: 'Angola',
    howToStart:
      '1) Domine ferramentas acessíveis como o VENDEFÁCIL AI, planilhas e catálogo online.\n2) Visite salões, boutiques, cantinas e farmácias locais que ainda anotam tudo em cadernos.\n3) Ofereça um pacote inicial de implantação (cadastro de produtos + treino prático de 2 horas) e acompanhamento mensal.',
    resourcesNeeded:
      'Computador portátil ou tablet, telemóvel com internet estável, guias simples em português e competência didática para ensinar donos de lojas.',
    firstCustomers:
      'Lojas de bairro, restaurantes familiares, salões de beleza e revendedores que não sabem quanto lucram no final do mês.',
    challenges:
      'Resistência inicial à mudança de hábito do papel para o digital e falta de tempo dos comerciantes durante o expediente.',
    personalExperience:
      'Quando o comerciante vê o lucro líquido calculado em segundos e os alertas de stock baixo, percebe imediatamente o valor do serviço.',
    improvementSuggestions:
      'Entregue relatórios semanais simples em PDF/resumo ao cliente durante os primeiros 30 dias até que a equipa da loja ganhe autonomia.',
    featured: false,
  },
  {
    id: 'editorial_idea_05',
    title: 'IDEIA 5 — Divulgação de negócios nas redes sociais',
    description:
      'Criar um serviço de publicidade para pequenos comerciantes que têm bons produtos, mas não sabem escrever textos persuasivos, tirar boas fotos ou anunciar no Facebook, Instagram e WhatsApp.',
    category: 'Marketing e publicidade',
    country: 'Angola',
    howToStart:
      '1) Monte um pequeno portfólio com 3 exemplos de anúncios antes/depois.\n2) Ofereça um pacote mensal acessível com 8 a 12 publicações, legendas para WhatsApp/Instagram e suporte ao catálogo.\n3) Mostre resultados em mensagens recebidas e encomendas.',
    resourcesNeeded:
      'Telemóvel com boa câmara, luz natural ou aro de luz básico, ferramentas de edição rápida e o Estúdio Publicidade AI para acelerar roteiros e copy.',
    firstCustomers:
      'Barbearias, lojas de roupa feminina, restaurantes de bairro, prestadores de serviços técnicos e clínicas estéticas locais.',
    challenges:
      'Clientes esperarem vendas imediatas no primeiro dia sem responder rapidamente no WhatsApp ou sem manter stock atualizado.',
    personalExperience:
      'Unir boas fotos reais do produto com textos claros de preço, benefício e botão de WhatsApp gera respostas rápidas.',
    improvementSuggestions:
      'Ajude o comerciante a configurar respostas rápidas no WhatsApp e acompanhe quantos cliques ou encomendas vieram de cada campanha.',
    featured: false,
  },
  {
    id: 'editorial_idea_06',
    title: 'IDEIA 6 — Produtos agrícolas diretamente ao consumidor',
    description:
      'Conectar pequenos produtores rurais ou mercados abastecedores diretamente a consumidores finais e restaurantes urbanos, garantindo produtos frescos com preço justo e entrega combinada.',
    category: 'Agricultura',
    country: 'Angola',
    howToStart:
      '1) Estabeleça parceria com 2 ou 3 produtores de confiança (tomate, cebola, batata, fruta da época, mandioca ou ovos).\n2) Publique a lista de colheita semanal todas as segundas-feiras.\n3) Recolha encomendas antecipadas e distribua por bairros em dias fixos.',
    resourcesNeeded:
      'Caixas ventiladas para transporte sem amassar produtos, balança, contacto direto no campo/mercado abastecedor e carrinha ou parceiro logístico.',
    firstCustomers:
      'Condomínios residenciais, famílias preocupadas com frescura e pequenos restaurantes que compram legumes e frutas todas as semanas.',
    challenges:
      'Perecibilidade rápida se não houver escoamento no próprio dia e variações sazonais de qualidade e preço na colheita.',
    personalExperience:
      'Trabalhar por pré-encomenda semanal elimina quase todo o desperdício e fideliza clientes que valorizam qualidade fresca.',
    improvementSuggestions:
      'Crie combos semanais (ex.: Cabaz Verde da Semana) e envie lembretes no WhatsApp sempre que chegar produto fresco.',
    featured: false,
  },
  {
    id: 'editorial_idea_07',
    title: 'IDEIA 7 — Catálogo digital para lojas',
    description:
      'Ajudar lojas físicas que recebem dezenas de mensagens repetidas a terem um catálogo digital profissional com fotos, preços atualizados e envio direto do pedido para o WhatsApp.',
    category: 'Negócios digitais',
    country: 'Angola',
    howToStart:
      '1) Identifique lojas no Instagram que colocam "preço por DM" e perdem vendas por demora.\n2) Fotografe os 20 principais produtos e configure uma loja digital rápida.\n3) Cobrar taxa única de configuração mais atualização mensal opcional.',
    resourcesNeeded:
      'Telemóvel, computador, plataforma de catálogo online com ligação ao WhatsApp (como a Loja Online integrada no VENDEFÁCIL AI) e ficha técnica de produtos.',
    firstCustomers:
      'Lojas de eletrónicos, sapatarias, boutiques, papelarias e lojas de artigos para casa que recebem muitas perguntas de preço.',
    challenges:
      'Manter o stock e os preços atualizados quando o lojista altera mercadoria sem avisar.',
    personalExperience:
      'Um catálogo com link direto reduz em mais de metade o tempo gasto a responder "quanto custa?" no chat.',
    improvementSuggestions:
      'Ensine o cliente a atualizar o próprio catálogo em 2 minutos e imprima um código QR para colar na vitrine e nos sacos da loja.',
    featured: true,
  },
  {
    id: 'editorial_idea_08',
    title: 'IDEIA 8 — Formação prática de vendas',
    description:
      'Organizar formações curtas e práticas (presenciais ou via WhatsApp/Zoom) sobre atendimento ao cliente, vendas pelo WhatsApp, controlo de caixa e fidelização para equipas e jovens empreendedores.',
    category: 'Prestação de serviços',
    country: 'Angola',
    howToStart:
      '1) Estruture um workshop objetivo de 3 horas focado em casos reais do comércio local.\n2) Crie um caderno de exercícios e guiões de atendimento prontos a usar.\n3) Realize a primeira turma piloto com preço acessível ou parceria com associações juvenis.',
    resourcesNeeded:
      'Experiência prática em vendas, guião estruturado, material em PDF para participantes, sala parceira ou plataforma de vídeo online.',
    firstCustomers:
      'Jovens à procura do primeiro rendimento, vendedores de loja física, revendedores independentes e donos de pequenos negócios.',
    challenges:
      'Participantes procuram soluções práticas imediatas; formações demasiado teóricas não geram recomendações.',
    personalExperience:
      'Simulações reais de negociação, objeções de preço e fecho no WhatsApp geram resultados visíveis logo na semana seguinte.',
    improvementSuggestions:
      'Inclua um grupo de acompanhamento de 15 dias após o curso e partilhe casos de progresso autorizados para atrair novas turmas.',
    featured: false,
  },
  {
    id: 'editorial_idea_09',
    title: 'IDEIA 9 — Personalização de presentes',
    description:
      'Montar kits personalizados de aniversário, datas especiais, empresas e celebrações combinando canecas, flores, chocolates, mensagens impressas, t-shirts ou brindes em embalagens cuidadas.',
    category: 'Pequenos negócios',
    country: 'Angola',
    howToStart:
      '1) Crie 4 modelos de kits com visual impecável para fotografar bem.\n2) Estabeleça parcerias com gráficas locais para estampagem e caixas decorativas sob encomenda.\n3) Trabalhe com encomendas com 24h a 48h de antecedência.',
    resourcesNeeded:
      'Fitas, caixas rígidas, papel seda, gráfica parceira, cartão personalizado e câmara com boa iluminação para mostrar os acabamentos.',
    firstCustomers:
      'Namorados, famílias em datas festivas, colegas de trabalho e pequenas empresas que oferecem lembranças a clientes e colaboradores.',
    challenges:
      'Picos intensos em datas comemorativas (Dia da Mulher, Namorados, Natal) e risco de atraso na produção gráfica.',
    personalExperience:
      'Nos presentes, a apresentação visual e o cartão com mensagem emocional aumentam muito o valor percebido pelo comprador.',
    improvementSuggestions:
      'Aceite encomendas antecipadas com pagamento parcial e crie um calendário promocional 3 semanas antes de cada data especial.',
    featured: false,
  },
  {
    id: 'editorial_idea_10',
    title: 'IDEIA 10 — Intermediação de serviços locais',
    description:
      'Criar uma ponte organizada e de confiança entre clientes que precisam de serviços urgentes (canalizadores, eletricistas, técnicos de frio, limpeza, pintura) e profissionais qualificados da região.',
    category: 'Ideias inovadoras',
    country: 'Angola',
    howToStart:
      '1) Selecione 5 especialidades com alta procura e valide referências reais de técnicos pontuais.\n2) Divulgue um contacto único de atendimento rápido por bairro.\n3) Combine comissão fixa ou taxa de intermediação transparente sobre cada serviço fechado.',
    resourcesNeeded:
      'Lista verificada de técnicos por especialidade, ficha simples de orçamento/avaliação pós-serviço e canal rápido de WhatsApp.',
    firstCustomers:
      'Moradores ocupados, administradores de condomínios, escritórios, restaurantes e clínicas que precisam de manutenção confiável.',
    challenges:
      'Garantir pontualidade, postura profissional e qualidade técnica dos parceiros, já que a reputação recai sobre quem intermediou.',
    personalExperience:
      'As pessoas não têm tempo para procurar técnicos desconhecidos e pagam com gosto pela segurança e garantia do serviço bem feito.',
    improvementSuggestions:
      'Faça acompanhamento por mensagem 24 horas após o serviço concluído e mantenha apenas os técnicos com avaliação excelente.',
    featured: false,
  },
];
