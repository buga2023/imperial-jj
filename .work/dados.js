
  /* ============================================================
     DADOS EDITÁVEIS — tudo que o dono da academia precisa confirmar
     mora aqui em cima. Trocar valor não exige mexer em markup.
     ============================================================ */

  // [[dono confirma]] — números da barra de prova.
  const PROOF_NUMBERS = [
    { value: '8',      label: 'anos de tatame' },
    { value: '+120',   label: 'alunos ativos' },
    { value: '34',     label: 'medalhas em 2025' },
    { value: '+1.500', label: 'na família Imperial no Instagram' },
  ];

  // [[dono confirma]] — a linha de micro-prova do hero.
  const HERO_PROOF = '+120 alunos · faixa-preta no tatame · 1ª aula grátis';

  // [[dono confirma]] — preços. price: null mostra "Consultar no WhatsApp"
  // e o CTA vira link de WhatsApp, em vez de inventar valor.
  const PLANS = [
    {
      name: 'Mensal', badge: null, price: 180, note: 'sem fidelidade',
      items: ['Gi + No-Gi', 'Todos os horários', 'Kimono emprestado no 1º mês'],
    },
    {
      name: 'Trimestral', badge: 'Mais escolhido', featured: true, price: null,
      note: 'cobrado a cada 3 meses',
      items: ['Tudo do Mensal', '1 camisa da equipe', 'Prioridade em campeonato'],
    },
    {
      name: 'Anual', badge: 'Melhor valor', price: null,
      note: 'equivale a 2 meses grátis',
      items: ['Tudo do Trimestral', 'Kimono da equipe', 'Graduação inclusa'],
    },
  ];

  // [[dono confirma]] — plano infantil. Pai e mãe decidem por preço e
  // horário, então os dois ficam visíveis sem precisar de clique.
  const PLAN_KIDS = {
    name: 'Kids & Teens · 5 a 15 anos',
    badge: 'Ter · Qui · 17h',
    price: null,
    note: 'irmãos com desconto',
    items: ['Turma separada por idade', 'Professor dedicado', 'Pais assistem', 'Graduação infantil'],
  };

  // As mesmas 6 perguntas alimentam a seção #duvidas e os atalhos do chat.
  const FAQ_ITEMS = [
    {
      q: 'Nunca treinei. Vou apanhar?',
      a: 'Não. A primeira aula é técnica guiada, sem luta livre. Você aprende um movimento e treina com alguém experiente escolhido pelo professor.',
      cta: true,
    },
    {
      q: 'Não tenho kimono.',
      a: 'A gente empresta na primeira aula. Vem com uma camiseta, um short sem bolso e uma garrafa de água.',
    },
    {
      q: 'Tô fora de forma.',
      a: 'O treino se ajusta a você. Tem aluno que começou aos 40 sem nunca ter feito esporte. Ninguém fica pra trás.',
    },
    {
      q: 'Quanto custa?',
      a: 'Os planos estão logo abaixo. A primeira aula é grátis e sem compromisso — você decide depois de sentir o tatame.',
      cta: true,
    },
    {
      q: 'Tem idade mínima ou máxima?',
      a: 'Kids a partir de 5 anos (Ter/Qui 17h). Adulto não tem limite — a turma vai de 16 a 60+.',
    },
    {
      q: 'Tive lesão / tenho limitação.',
      a: 'Fala com o professor na chegada. Ele adapta o treino e você faz só o que for seguro pra você.',
    },
  ];
