/* ============================================================================
 * Character System — elenco original, atributos e condições de desbloqueio.
 *
 * Personagens tirados do folclore brasileiro (domínio público) e de tipos do
 * sertão. Atributos de 1 a 10 na ficha; melhorias e equipamentos podem levar
 * até 15.  Ordem dos atributos: velocidade, chute, pulo, arranque, poder,
 * fôlego (no documento: Speed, Kick, Jump, Dash, Power, Survival).
 *
 * O quinto atributo tem duas leituras: enche a sanfona e dá curva ao chute.
 * Gente de time (times.js) não tem golpe especial, então nela só vale a curva;
 * PJ.statDe devolve o nome certo para cada personagem.
 * ========================================================================== */
(function (PJ) {
  'use strict';

  PJ.STATS = [
    { id: 'speed', nome: 'Velocidade', curto: 'Vel', desc: 'Deslocamento pelo campo.' },
    { id: 'kick', nome: 'Chute', curto: 'Chu', desc: 'Força aplicada à bola.' },
    { id: 'jump', nome: 'Pulo', curto: 'Pul', desc: 'Altura do salto.' },
    { id: 'dash', nome: 'Arranque', curto: 'Arr', desc: 'Impulso e recarga do arranque.' },
    { id: 'power', nome: 'Poder', curto: 'Pod', desc: 'Rapidez com que a barra de poder enche e curva da bola no chute.', bola: { nome: 'Efeito', curto: 'Efe', desc: 'Quanto a bola gira e faz curva no chute.' } },
    { id: 'survival', nome: 'Fôlego', curto: 'Fôl', desc: 'Gols que aguenta na Sobrevivência e vida na Briga.' },
  ];
  PJ.STAT_MAX = 15;
  PJ.statDe = (s, id) => (s.bola && PJ.CHAR[id] && !PJ.CHAR[id].poder ? Object.assign({}, s, s.bola) : s);

  const C = (id, d) => Object.assign({ id }, d);

  PJ.CHARS = [
    C('vaqueiro', {
      nome: 'Tião Vaqueiro', curto: 'Tião', de: 'de', com: 'com', papel: '#F2B632', luz: '#FFE9B0',
      stats: [5, 6, 5, 5, 6, 5], poder: 'laco',
      verso: ['Tião nasceu no gibão,', 'montado em burro ligeiro;', 'laça boi, laça trovão,', 'laça até o goleiro.', 'Quem duvida desse laço', 'vai dormir no formigueiro.'],
      livre: true,
    }),
    C('rendeira', {
      nome: 'Dona Filó', curto: 'Filó', de: 'de', com: 'com', papel: '#EE7F9B', luz: '#FFD9E2',
      stats: [5, 4, 5, 4, 6, 8], poder: 'renda',
      verso: ['Dona Filó tece renda', 'com bilro, linha e paciência;', 'a bola que cai na trama', 'perde o rumo e a potência.', 'Quem zomba da sua idade', 'leva aula de ciência.'],
      livre: true,
    }),
    C('saci', {
      nome: 'Saci', curto: 'Saci', de: 'do', com: 'com o', papel: '#5FB88C', luz: '#CFF3DF',
      stats: [7, 4, 8, 5, 5, 3], poder: 'redemoinho',
      verso: ['O Saci, de uma só perna,', 'corre mais que quem tem duas;', 'faz do vento a sua bola,', 'gira o jogo pelas ruas.', 'Pisca o olho, some e volta', 'rindo das canelas tuas.'],
      livre: true,
    }),
    C('curupira', {
      nome: 'Curupira', curto: 'Curupira', de: 'do', com: 'com o', papel: '#7FBF5A', luz: '#E2F5CF',
      stats: [6, 6, 6, 8, 5, 3], poder: 'pevirado',
      verso: ['Quem seguir o Curupira', 'vai parar no lado errado:', 'o calcanhar vai na frente,', 'o dedão vem atrasado.', 'Ele chuta para um canto', 'e o gol sai pelo outro lado.'],
      preco: 600, feito: { k: 'vitorias', n: 3, txt: 'Vença 3 jogos em qualquer modo' },
    }),
    C('iara', {
      nome: 'Iara', curto: 'Iara', de: 'da', com: 'com a', papel: '#4FB3BF', luz: '#D2F4F5',
      stats: [5, 5, 6, 4, 7, 5], poder: 'banzeiro',
      verso: ['Canta a Iara na corrente', 'e o zagueiro perde o tino;', 'vem a onda, leva a bola,', 'leva junto o seu destino.', 'Quem não sabe nadar, reze', 'ou aprenda de menino.'],
      preco: 900, feito: { k: 'semSofrer', n: 3, txt: 'Vença 3 vezes sem sofrer gol' },
    }),
    C('boitata', {
      nome: 'Boitatá', curto: 'Boitatá', de: 'do', com: 'com o', papel: '#F08A3C', luz: '#FFE0B8',
      stats: [6, 5, 4, 7, 7, 3], poder: 'fogo',
      verso: ['Lá no brejo, à meia-noite,', 'corre um fogo sem fogueira:', 'é a cobra Boitatá', 'serpenteando a ladeira.', 'Quem tentar pisar na bola', 'dança em brasa a noite inteira.'],
      preco: 1100, feito: { k: 'contras', n: 5, txt: 'Faça 5 contra-ataques' },
    }),
    C('mula', {
      nome: 'Mula sem Cabeça', curto: 'Mula', de: 'da', com: 'com a', papel: '#E35B4B', luz: '#FFD3C2',
      stats: [7, 8, 6, 6, 5, 3], poder: 'coice',
      verso: ['Numa peleja de testa,', 'ela joga sem cabeça!', 'Traz um fogo no pescoço', 'que não há quem não conheça;', 'dá um coice na redonda', 'e o goleiro que agradeça.'],
      preco: 1300, feito: { k: 'goleadas', n: 1, txt: 'Vença por 5 gols de diferença' },
    }),
    C('boto', {
      nome: 'Boto', curto: 'Boto', de: 'do', com: 'com o', papel: '#F4A7B9', luz: '#FFE8EE',
      stats: [6, 5, 7, 6, 6, 3], poder: 'mergulho',
      verso: ['De chapéu e terno branco,', 'sai do rio o sedutor;', 'mergulha a bola na terra,', 'que ressurge feito flor.', 'O zagueiro, apaixonado,', 'larga o gol por esse amor.'],
      preco: 1500, feito: { k: 'torneios', n: 1, txt: 'Seja campeão do Torneio' },
    }),
    C('lobisomem', {
      nome: 'Lobisomem', curto: 'Lobis', de: 'do', com: 'com o', papel: '#8E7CC3', luz: '#E6DFFF',
      stats: [7, 7, 6, 6, 5, 4], poder: 'luacheia',
      verso: ['Sexta-feira, lua cheia,', 'cai no mato um pobre homem;', 'rasga a blusa, cresce o pelo,', 'e os bons modos logo somem:', 'quem levanta e pede a bola', 'já se chama Lobisomem.'],
      preco: 1800, feito: { k: 'sobreviveu', n: 5, txt: 'Derrube 5 rivais seguidos na Sobrevivência' },
    }),
    C('mandacaru', {
      nome: 'Mandacaru', curto: 'Manda', de: 'do', com: 'com o', papel: '#F6CF57', luz: '#FFF3C4',
      stats: [3, 7, 3, 3, 8, 10], poder: 'espinho',
      verso: ['Nunca bebe, nunca corre,', 'nunca muda de lugar;', 'dá flor na seca mais braba', 'e espinho em quem se encostar.', 'Mandacaru na defesa:', 'quero ver você passar.'],
      preco: 2000, feito: { k: 'copas', n: 1, txt: 'Vença a Copa do Sertão' },
    }),
    C('cuca', {
      nome: 'Cuca', curto: 'Cuca', de: 'da', com: 'com a', papel: '#A6C84C', luz: '#EDF7C6',
      stats: [5, 5, 6, 4, 8, 5], poder: 'ninar',
      verso: ['Dorme, dorme, atacante,', 'que a Cuca já vem pegar;', 'ferve a bola na panela', 'com erva de cochilar.', 'Quando o bocejo aparece,', 'é tarde para acordar.'],
      preco: 2400, feito: { k: 'noites', n: 6, txt: 'Passe da 6ª noite da Assombração' },
    }),
    C('mapinguari', {
      nome: 'Mapinguari', curto: 'Mapin', de: 'do', com: 'com o', papel: '#C9673D', luz: '#FFD9BF',
      stats: [3, 10, 4, 4, 6, 9], poder: 'bocarra',
      verso: ['Tem um olho só na testa', 'e uma boca na barriga;', 'come bola, trave e rede,', 'come até quem faz intriga.', 'Ronca o bucho do gigante,', 'corre até quem ama a briga.'],
      preco: 3200, feito: { k: 'noites', n: 9, txt: 'Vença a 9ª noite da Assombração' },
    }),
  ];

  PJ.CHAR = {};
  for (const c of PJ.CHARS) PJ.CHAR[c.id] = c;

  /* Ficha em objeto: { speed, kick, ... } */
  PJ.baseStats = (id) => {
    const o = {};
    PJ.STATS.forEach((s, i) => { o[s.id] = PJ.CHAR[id].stats[i]; });
    return o;
  };

  /* Soma ficha + treino + equipamento + encanto, sem passar do teto. */
  PJ.sumStats = (id, extra, itens, encantado) => {
    const o = PJ.baseStats(id);
    for (const s of PJ.STATS) {
      let v = o[s.id] + ((extra && extra[s.id]) || 0) + (encantado ? 1 : 0);
      for (const it of itens || []) { const d = PJ.ITEM && PJ.ITEM[it]; if (d && d.bonus[s.id]) v += d.bonus[s.id]; }
      o[s.id] = PJ.U.clamp(v, 1, PJ.STAT_MAX);
    }
    return o;
  };

  const FEM = ['rendeira', 'iara', 'mula', 'cuca'];
  /* "Cuca Encantada", "Saci Encantado" */
  PJ.nomeDe = (id, enc, curto) => PJ.CHAR[id][curto ? 'curto' : 'nome'] + (enc ? (FEM.includes(id) ? ' Encantada' : ' Encantado') : '');

  /* "A peleja do Saci com a Cuca" */
  PJ.titulo = (a, b) => `A peleja ${PJ.CHAR[a].de} ${PJ.CHAR[a].nome} ${PJ.CHAR[b].com} ${PJ.CHAR[b].nome}`;
})(globalThis.PJ);
