/* ============================================================================
 * Inventory System — equipamentos e mascotes (documento, seção 10).
 *
 * Equipamento: um item por lugar (cabeça, pés, amuleto). Soma atributos e
 * aparece no personagem. Mascote: um por peleja, em três categorias (ataque,
 * defesa, recuperação), com três estágios de evolução.
 * ========================================================================== */
(function (PJ) {
  'use strict';

  PJ.SLOTS = [
    { id: 'cabeca', nome: 'Cabeça' },
    { id: 'pes', nome: 'Pés' },
    { id: 'amuleto', nome: 'Amuleto' },
  ];

  PJ.ITEMS = [
    { id: 'palha', slot: 'cabeca', nome: 'Chapéu de palha', preco: 300, bonus: { speed: 2 } },
    { id: 'couro', slot: 'cabeca', nome: 'Chapéu de couro', preco: 350, bonus: { survival: 1, kick: 1 } },
    { id: 'bone', slot: 'cabeca', nome: 'Boné de aba reta', preco: 450, bonus: { jump: 1, dash: 1 } },
    { id: 'chita', slot: 'cabeca', nome: 'Lenço de chita', preco: 550, bonus: { power: 2 } },
    { id: 'coroa', slot: 'cabeca', nome: 'Coroa de Momo', preco: 1800, bonus: { speed: 1, kick: 1, jump: 1, dash: 1, power: 1, survival: 1 } },
    { id: 'alpercata', slot: 'pes', nome: 'Alpercata', preco: 300, bonus: { speed: 1, jump: 1 } },
    { id: 'chuteira', slot: 'pes', nome: 'Chuteira de society', preco: 600, bonus: { kick: 2 } },
    { id: 'mola', slot: 'pes', nome: 'Sapato de mola', preco: 700, bonus: { jump: 3, speed: -1 } },
    { id: 'depato', slot: 'pes', nome: 'Pé de pato', preco: 700, bonus: { kick: 3, speed: -1 } },
    { id: 'patua', slot: 'amuleto', nome: 'Patuá', preco: 400, bonus: { survival: 2 } },
    { id: 'figa', slot: 'amuleto', nome: 'Figa de madeira', preco: 550, bonus: { power: 2 } },
    { id: 'olhodeboi', slot: 'amuleto', nome: 'Semente olho-de-boi', preco: 800, bonus: {}, resiste: 0.3, nota: 'Feitiço do rival dura 30% menos' },
    { id: 'ferradura', slot: 'amuleto', nome: 'Ferradura', preco: 900, bonus: {}, sorte: 0.2, nota: '20% a mais de contos por jogo' },
  ];
  PJ.ITEM = {};
  for (const i of PJ.ITEMS) PJ.ITEM[i.id] = i;

  /* Texto curto do efeito: "+2 Chute, −1 Velocidade" */
  PJ.itemTexto = (it) => {
    const b = PJ.STATS.filter((s) => it.bonus[s.id]).map((s) => ({ s, v: it.bonus[s.id] }));
    if (b.length === PJ.STATS.length) return '+1 em todos os atributos';
    if (!b.length) return it.nota;
    return b.map(({ s, v }) => `${v > 0 ? '+' : '−'}${Math.abs(v)} ${s.nome}`).join(', ');
  };

  /* cd: segundos entre ações, por estágio */
  PJ.PETS = [
    { id: 'bode', cat: 'ataque', nome: 'Bode Brabo', preco: 700, cd: [12, 10, 8], forca: [820, 930, 1050], desc: 'Corre e cabeceia a bola para o gol rival.' },
    { id: 'guine', cat: 'ataque', nome: 'Galinha-d’angola', preco: 600, cd: [13, 11, 9], forca: [0.9, 1.1, 1.3], desc: 'Bota um ovo no caminho do rival. Pisou, escorregou.' },
    { id: 'tatu', cat: 'defesa', nome: 'Tatu-bola', preco: 800, cd: [18, 15, 12], forca: [1, 1, 1], desc: 'Enrola e salva a bola que ia entrar.' },
    { id: 'jegue', cat: 'defesa', nome: 'Jegue', preco: 750, cd: [17, 15, 13], forca: [2.4, 3.1, 3.8], desc: 'Empaca na frente do gol por uns segundos.' },
    { id: 'vagalume', cat: 'recuperação', nome: 'Vaga-lume', preco: 650, cd: [9, 8.5, 8], forca: [10, 14, 18], desc: 'Enche um pedaço da sua barra de poder. Só ajuda quem é do folclore.' },
    { id: 'beijaflor', cat: 'recuperação', nome: 'Beija-flor', preco: 650, cd: [12, 10, 8], forca: [8, 12, 16], desc: 'Tira feitiço e tontura. Na Briga, devolve vida.' },
  ];
  PJ.PET = {};
  for (const p of PJ.PETS) PJ.PET[p.id] = p;
  PJ.PET_EVOLUI = [500, 1000]; // custo do estágio 1→2 e 2→3
})(globalThis.PJ);
