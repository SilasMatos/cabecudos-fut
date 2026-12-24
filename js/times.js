/* ============================================================================
 * Times — SAEP, clubes e seleções, com elenco, uniforme e estádio. Sem DOM.
 *
 * Quem é de time não tem poder especial: ganha na bola, na cabeça e no chute.
 * Por isso entra em PJ.CHAR (qualquer parte do jogo sabe desenhar e simular),
 * mas não em PJ.CHARS, que continua sendo só o elenco do folclore.
 *
 * Para mudar um time, mexa aqui: nome, apelido, atributos e uniforme. O rosto
 * de cada um está em img/cabecas/<id>.webp e o escudo em img/escudos.webp.
 *
 * Atributos, na ordem: velocidade, chute, pulo, arranque, efeito, fôlego.
 * Elencos da temporada 2026; janela de transferência muda isso o tempo todo.
 * ========================================================================== */
(function (PJ) {
  'use strict';

  /* ---------------------------------------------------------------- estádios --- */
  const GRAMA = { quique: 0.67, atrito: 0.05, rolo: 0.6, vento: 0, grav: 1 };
  const E = (id, nome, nota, apoio, fis) => ({
    id, nome, nota, estadio: true, fis: Object.assign({}, GRAMA, fis),
    cor: { ceu: '#16244F', ceu2: '#0F1A3C', longe: '#22356B', meio: '#101B3E', sol: '#FFF4CF', chao: '#4C8F2E', chao2: '#6FA24E', apoio },
  });
  const ESTADIOS = [
    E('saep', 'Arena SAEP', 'A casa do SAEP: gramado novo e quique na medida.', '#F2B632'),
    E('maracana', 'Maracanã', 'Quique na medida e arquibancada cheia.', '#D8232A'),
    E('nubank', 'Nubank Parque', 'Piso rápido: a bola corre mais.', '#1E9E55', { rolo: 0.34, quique: 0.7 }),
    E('itaquera', 'Neo Química Arena', 'Grama curta: a bola quica alto.', '#F4F4F4', { quique: 0.75, rolo: 0.5 }),
    E('morumbis', 'Morumbis', 'Tarde de sol e quique na medida.', '#E0262C'),
    E('vila', 'Vila Belmiro', 'Gramado fofo: a bola perde força.', '#F4F4F4', { quique: 0.61, rolo: 0.95 }),
    E('mineirao', 'Mineirão', 'Grama baixa: passe rasteiro vai longe.', '#2A62E0', { rolo: 0.42 }),
    E('gremio', 'Arena do Grêmio', 'Vento de lado empurra a bola no alto.', '#2FA6EA', { vento: 95 }),
    E('fontenova', 'Arena Fonte Nova', 'Campo seco: quique alto.', '#E0322E', { quique: 0.76, atrito: 0.03 }),
    E('mane', 'Mané Garrincha', 'Ar seco: a bola fica mais leve.', '#FFD91A', { grav: 0.92 }),
    E('monumental', 'Monumental de Núñez', 'Vento forte vindo do rio.', '#7CC4F0', { vento: 130 }),
    E('paris', 'Stade de France', 'Quique na medida.', '#3357C9'),
    E('bernabeu', 'Santiago Bernabéu', 'Piso rápido: a bola corre mais.', '#F2B632', { rolo: 0.36 }),
    E('wembley', 'Wembley', 'Grama molhada: a bola desliza e quica baixo.', '#E0322E', { quique: 0.6, rolo: 0.28 }),
    E('luz', 'Estádio da Luz', 'Quique na medida.', '#D8232A'),
    E('oslo', 'Ullevaal Stadion', 'Frio: a bola fica pesada.', '#D8232A', { grav: 1.09, quique: 0.62 }),
    E('munique', 'Allianz Arena', 'Grama curta: a bola quica alto.', '#F4F4F4', { quique: 0.73 }),
    E('final', 'Nova York/Nova Jersey', 'O palco da final de 2026.', '#F2B632', { quique: 0.69 }),
  ];
  PJ.CAMPOS_FOLCLORE = PJ.ARENAS.slice();
  PJ.ESTADIOS = ESTADIOS;
  for (const a of ESTADIOS) { PJ.ARENAS.push(a); PJ.ARENA[a.id] = a; }

  /* ------------------------------------------------------------------- times ---
   * uni: camisa { t: desenho, c: cores }, gola, manga, calcao, meiao, chuteira
   *   desenho: liso | v (listras em pé) | h (deitadas) | peito (faixas no peito)
   *            faixa (diagonal) | meio (duas metades) | mangas
   * fora: segundo uniforme [camisa, gola e punho, calção, meião], usado por
   *       quem joga à direita quando as camisas são parecidas
   * -------------------------------------------------------------------------- */
  const J = (id, nome, curto, stats, papel, o) => Object.assign({ id, nome, curto, stats, funcao: papel }, o);
  const T = (id, nome, sigla, tipo, cor, arena, uni, elenco) => ({ id, nome, sigla, tipo, cor, arena, uni, elenco });

  PJ.TIMES = [
    T('saep', 'SAEP', 'SAEP', 'casa', ['#15161B', '#F2B632', '#FFFFFF'], 'saep',
      { t: 'faixa', c: ['#17181D', '#F2B632', '#FFFFFF'], gola: '#F2B632', manga: '#17181D', punho: '#F2B632', calcao: '#17181D', meiao: '#F2B632', chuteira: 'preta', fora: ['#F7F7F7', '#F2B632', '#F7F7F7', '#17181D'] }, [
        J('saep_silas', 'Silas', 'Silas', [7, 7, 6, 6, 7, 6], 'Completo: faz de tudo um pouco', { camisa: 10 }),
        J('saep_carla', 'Carla', 'Carla', [8, 6, 6, 7, 6, 6], 'Velocidade pelas pontas', { camisa: 7 }),
        J('saep_jean', 'Jean', 'Jean', [6, 8, 6, 6, 7, 6], 'Chute de fora da área', { camisa: 8 }),
        J('saep_bagre', 'Bagre Damaceno', 'Bagre', [5, 9, 6, 5, 8, 7], 'Pancada com efeito', { camisa: 5 }),
        J('saep_dokadevea', 'Dokadevea', 'Dokadevea', [8, 6, 8, 6, 5, 6], 'Perna rápida e pulo alto', { camisa: 11 }),
        J('saep_neri', 'Neri', 'Neri', [7, 6, 7, 8, 5, 6], 'Arranque que ninguém acompanha', { camisa: 6 }),
        J('saep_john', 'John Tesão de Cachorro', 'John', [6, 9, 7, 6, 5, 7], 'Força no chute e na cabeça', { camisa: 9 }),
        J('saep_mika', 'Mika Matador de Erick', 'Mika', [7, 9, 5, 7, 5, 6], 'Finalização sem dó', { camisa: 99 }),
        J('saep_pudin', 'Pudin APX', 'Pudin', [5, 7, 8, 5, 8, 8], 'Dono da área e da curva', { camisa: 1 }),
        J('saep_joab', 'Joab Muse Return Padaria', 'Joab', [6, 8, 7, 5, 6, 8], 'Firme no corpo e no chute', { camisa: 4 }),
        J('saep_maumau', 'Maumau', 'Maumau', [8, 6, 7, 8, 5, 6], 'Sai na frente e não volta', { camisa: 3 }),
        J('saep_railan', 'Railan Pass', 'Railan', [6, 7, 6, 6, 9, 6], 'Bola com muito efeito', { camisa: 2 }),
        J('saep_diegol', 'Diegol', 'Diegol', [7, 8, 7, 6, 6, 5], 'Faro de gol dentro da área', { camisa: 21 }),
      ]),

    T('fla', 'Flamengo', 'FLA', 'clube', ['#C8181E', '#121212', '#FFFFFF'], 'maracana',
      { t: 'h', c: ['#C8181E', '#141414'], gola: '#C8181E', manga: '#C8181E', punho: '#141414', calcao: '#F6F6F6', meiao: '#C8181E', chuteira: 'branca', fora: ['#F7F7F7', '#C8181E', '#17181D', '#F7F7F7'] }, [
        J('fla_arrascaeta', 'Arrascaeta', 'Arrascaeta', [6, 7, 5, 5, 9, 6], 'Meia'),
        J('fla_pedro', 'Pedro', 'Pedro', [4, 9, 8, 4, 6, 6], 'Centroavante'),
        J('fla_lino', 'Samuel Lino', 'Lino', [8, 7, 5, 8, 5, 6], 'Ponta'),
      ]),
    T('pal', 'Palmeiras', 'PAL', 'clube', ['#0B6B3A', '#FFFFFF', '#063F22'], 'nubank',
      { t: 'liso', c: ['#0C7440'], gola: '#FFFFFF', manga: '#0C7440', punho: '#FFFFFF', calcao: '#F6F6F6', meiao: '#0C7440', chuteira: 'branca', fora: ['#F7F7F7', '#0C7440', '#0C7440', '#F7F7F7'] }, [
        J('pal_roque', 'Vitor Roque', 'V. Roque', [8, 7, 6, 7, 4, 6], 'Atacante'),
        J('pal_flaco', 'Flaco López', 'Flaco', [5, 8, 9, 4, 5, 6], 'Centroavante'),
        J('pal_gomez', 'Gustavo Gómez', 'G. Gómez', [4, 7, 9, 5, 4, 9], 'Zagueiro'),
      ]),
    T('cor', 'Corinthians', 'COR', 'clube', ['#F4F4F4', '#121212', '#B9BEC8'], 'itaquera',
      { t: 'liso', c: ['#F4F4F4'], gola: '#141414', manga: '#F4F4F4', punho: '#141414', calcao: '#141414', meiao: '#F4F4F4', chuteira: 'preta', fora: ['#17181D', '#F4F4F4', '#F4F4F4', '#17181D'] }, [
        J('cor_memphis', 'Memphis Depay', 'Memphis', [6, 8, 6, 5, 8, 6], 'Atacante'),
        J('cor_yuri', 'Yuri Alberto', 'Y. Alberto', [7, 7, 6, 7, 4, 6], 'Centroavante'),
        J('cor_garro', 'Rodrigo Garro', 'Garro', [5, 8, 4, 5, 9, 6], 'Meia'),
      ]),
    T('sao', 'São Paulo', 'SAO', 'clube', ['#F4F4F4', '#D61F26', '#121212'], 'morumbis',
      { t: 'peito', c: ['#F4F4F4', '#D61F26', '#141414'], gola: '#F4F4F4', manga: '#F4F4F4', punho: '#D61F26', calcao: '#F6F6F6', meiao: '#F4F4F4', chuteira: 'preta', fora: ['#D61F26', '#17181D', '#17181D', '#D61F26'] }, [
        J('sao_calleri', 'Calleri', 'Calleri', [5, 8, 9, 5, 4, 7], 'Centroavante'),
        J('sao_luciano', 'Luciano', 'Luciano', [6, 7, 6, 6, 7, 6], 'Atacante'),
        J('sao_lucas', 'Lucas Moura', 'Lucas', [8, 6, 5, 8, 6, 5], 'Meia-atacante'),
      ]),
    T('san', 'Santos', 'SAN', 'clube', ['#F7F7F7', '#121212', '#C9CDD6'], 'vila',
      { t: 'liso', c: ['#FAFAFA'], gola: '#141414', manga: '#FAFAFA', punho: '#141414', calcao: '#F6F6F6', meiao: '#F6F6F6', chuteira: 'preta', fora: ['#17181D', '#FAFAFA', '#17181D', '#17181D'] }, [
        J('san_neymar', 'Neymar', 'Neymar', [7, 7, 4, 7, 9, 5], 'Atacante'),
        J('san_gabigol', 'Gabigol', 'Gabigol', [6, 9, 5, 6, 6, 6], 'Atacante'),
        J('san_coutinho', 'Philippe Coutinho', 'Coutinho', [6, 8, 4, 5, 9, 5], 'Meia'),
      ]),
    T('cru', 'Cruzeiro', 'CRU', 'clube', ['#1546B8', '#FFFFFF', '#0B2A78'], 'mineirao',
      { t: 'liso', c: ['#184DC4'], gola: '#FFFFFF', manga: '#184DC4', punho: '#FFFFFF', calcao: '#F6F6F6', meiao: '#184DC4', chuteira: 'branca', fora: ['#F7F7F7', '#184DC4', '#184DC4', '#F7F7F7'] }, [
        J('cru_matheus', 'Matheus Pereira', 'M. Pereira', [6, 7, 4, 6, 9, 6], 'Meia'),
        J('cru_kaio', 'Kaio Jorge', 'K. Jorge', [7, 8, 7, 6, 4, 6], 'Centroavante'),
        J('cru_gerson', 'Gerson', 'Gerson', [6, 7, 6, 6, 7, 8], 'Meio-campista'),
      ]),
    T('gre', 'Grêmio', 'GRE', 'clube', ['#1C8FDB', '#121212', '#FFFFFF'], 'gremio',
      { t: 'v', c: ['#2399E3', '#141414', '#F6F6F6'], gola: '#141414', manga: '#2399E3', punho: '#141414', calcao: '#141414', meiao: '#F6F6F6', chuteira: 'preta', fora: ['#F7F7F7', '#2399E3', '#F7F7F7', '#F7F7F7'] }, [
        J('gre_vinicius', 'Carlos Vinícius', 'C. Vinícius', [5, 9, 8, 4, 4, 7], 'Centroavante'),
        J('gre_tete', 'Tetê', 'Tetê', [8, 6, 4, 8, 6, 5], 'Ponta'),
        J('gre_amuzu', 'Francis Amuzu', 'Amuzu', [9, 6, 5, 8, 4, 5], 'Ponta'),
      ]),
    T('bah', 'Bahia', 'BAH', 'clube', ['#1559C9', '#E0262C', '#FFFFFF'], 'fontenova',
      { t: 'peito', c: ['#F7F7F7', '#1559C9', '#E0262C'], gola: '#1559C9', manga: '#F7F7F7', punho: '#E0262C', calcao: '#1559C9', meiao: '#E0262C', chuteira: 'branca', fora: ['#1559C9', '#E0262C', '#F7F7F7', '#1559C9'] }, [
        J('bah_juba', 'Luciano Juba', 'Juba', [7, 8, 4, 6, 7, 6], 'Lateral'),
        J('bah_everton', 'Everton Ribeiro', 'E. Ribeiro', [5, 7, 4, 6, 10, 5], 'Meia'),
        J('bah_willian', 'Willian José', 'W. José', [4, 8, 9, 4, 6, 7], 'Centroavante'),
      ]),

    T('bra', 'Brasil', 'BRA', 'selecao', ['#FFD91A', '#0A8F3C', '#1B3F9C'], 'mane',
      { t: 'liso', c: ['#FFD91A'], gola: '#0A8F3C', manga: '#FFD91A', punho: '#0A8F3C', calcao: '#2148B0', meiao: '#F6F6F6', chuteira: 'preta', fora: ['#2148B0', '#FFD91A', '#F7F7F7', '#2148B0'] }, [
        J('bra_vini', 'Vini Jr.', 'Vini Jr.', [9, 7, 5, 9, 5, 5], 'Ponta'),
        J('bra_raphinha', 'Raphinha', 'Raphinha', [8, 8, 5, 7, 6, 6], 'Ponta'),
        J('bra_endrick', 'Endrick', 'Endrick', [7, 9, 6, 7, 4, 6], 'Atacante'),
      ]),
    T('arg', 'Argentina', 'ARG', 'selecao', ['#7CC4F0', '#FFFFFF', '#F2B632'], 'monumental',
      { t: 'v', c: ['#7CC4F0', '#FAFAFA'], gola: '#FAFAFA', manga: '#7CC4F0', punho: '#141414', calcao: '#1A1C24', meiao: '#F6F6F6', chuteira: 'branca', fora: ['#232A55', '#7CC4F0', '#232A55', '#232A55'] }, [
        J('arg_messi', 'Messi', 'Messi', [6, 8, 3, 7, 10, 5], 'Atacante'),
        J('arg_julian', 'Julián Álvarez', 'J. Álvarez', [7, 8, 6, 7, 6, 7], 'Atacante'),
        J('arg_enzo', 'Enzo Fernández', 'Enzo', [6, 8, 5, 6, 8, 7], 'Meio-campista'),
      ]),
    T('fra', 'França', 'FRA', 'selecao', ['#1C2C63', '#FFFFFF', '#E0322E'], 'paris',
      { t: 'liso', c: ['#22357A'], gola: '#FFFFFF', manga: '#22357A', punho: '#E0322E', calcao: '#F6F6F6', meiao: '#E0322E', chuteira: 'branca', fora: ['#F7F7F7', '#22357A', '#22357A', '#F7F7F7'] }, [
        J('fra_mbappe', 'Mbappé', 'Mbappé', [10, 8, 5, 8, 4, 5], 'Atacante'),
        J('fra_dembele', 'Dembélé', 'Dembélé', [9, 6, 4, 9, 7, 5], 'Ponta'),
        J('fra_olise', 'Michael Olise', 'Olise', [7, 7, 4, 7, 9, 5], 'Ponta'),
      ]),
    T('esp', 'Espanha', 'ESP', 'selecao', ['#C8102E', '#FFC72C', '#1B2550'], 'bernabeu',
      { t: 'mangas', c: ['#CF1530', '#FFC72C'], gola: '#FFC72C', manga: '#CF1530', punho: '#FFC72C', calcao: '#1B2550', meiao: '#1B2550', chuteira: 'branca', fora: ['#F3E9C6', '#CF1530', '#F3E9C6', '#F3E9C6'] }, [
        J('esp_yamal', 'Lamine Yamal', 'Yamal', [9, 7, 4, 7, 8, 5], 'Ponta'),
        J('esp_rodri', 'Rodri', 'Rodri', [5, 8, 7, 4, 8, 8], 'Volante'),
        J('esp_ferran', 'Ferran Torres', 'Ferran', [7, 8, 6, 7, 5, 6], 'Atacante'),
      ]),
    T('ing', 'Inglaterra', 'ING', 'selecao', ['#F7F7F7', '#1B2550', '#D61F26'], 'wembley',
      { t: 'liso', c: ['#FAFAFA'], gola: '#1B2550', manga: '#FAFAFA', punho: '#D61F26', calcao: '#1B2550', meiao: '#F6F6F6', chuteira: 'preta', fora: ['#CF1530', '#1B2550', '#F7F7F7', '#CF1530'] }, [
        J('ing_kane', 'Harry Kane', 'Kane', [4, 10, 7, 4, 8, 7], 'Centroavante'),
        J('ing_bellingham', 'Jude Bellingham', 'Bellingham', [7, 7, 8, 6, 6, 7], 'Meia'),
        J('ing_saka', 'Bukayo Saka', 'Saka', [8, 7, 4, 8, 7, 5], 'Ponta'),
      ]),
    T('por', 'Portugal', 'POR', 'selecao', ['#A6192E', '#0A6B3C', '#F2B632'], 'luz',
      { t: 'meio', c: ['#0A6B3C', '#B81C33'], gola: '#F2B632', manga: '#B81C33', punho: '#0A6B3C', calcao: '#0A6B3C', meiao: '#B81C33', chuteira: 'branca', fora: ['#F7F7F7', '#B81C33', '#0A6B3C', '#F7F7F7'] }, [
        J('por_cristiano', 'Cristiano Ronaldo', 'Cristiano', [6, 9, 10, 5, 4, 6], 'Atacante'),
        J('por_bruno', 'Bruno Fernandes', 'B. Fernandes', [5, 8, 5, 6, 9, 7], 'Meia'),
        J('por_leao', 'Rafael Leão', 'R. Leão', [9, 7, 7, 8, 3, 5], 'Ponta'),
      ]),
    T('nor', 'Noruega', 'NOR', 'selecao', ['#C8102E', '#FFFFFF', '#1B2550'], 'oslo',
      { t: 'peito', c: ['#CF1530', '#F7F7F7', '#1B2550'], gola: '#1B2550', manga: '#CF1530', punho: '#F7F7F7', calcao: '#F6F6F6', meiao: '#1B2550', chuteira: 'preta', fora: ['#F7F7F7', '#1B2550', '#1B2550', '#F7F7F7'] }, [
        J('nor_haaland', 'Haaland', 'Haaland', [8, 10, 8, 5, 2, 7], 'Centroavante'),
        J('nor_odegaard', 'Martin Ødegaard', 'Ødegaard', [6, 7, 4, 6, 10, 6], 'Meia'),
        J('nor_nusa', 'Antonio Nusa', 'Nusa', [8, 7, 5, 9, 5, 5], 'Ponta'),
      ]),
    T('ale', 'Alemanha', 'ALE', 'selecao', ['#F4F4F4', '#121212', '#F2B632'], 'munique',
      { t: 'peito', c: ['#FAFAFA', '#141414', '#E0322E'], gola: '#141414', manga: '#FAFAFA', punho: '#F2B632', calcao: '#141414', meiao: '#F6F6F6', chuteira: 'preta', fora: ['#17181D', '#F2B632', '#F7F7F7', '#17181D'] }, [
        J('ale_wirtz', 'Florian Wirtz', 'Wirtz', [7, 7, 4, 7, 9, 6], 'Meia'),
        J('ale_kimmich', 'Joshua Kimmich', 'Kimmich', [6, 7, 5, 6, 9, 8], 'Volante'),
        J('ale_havertz', 'Kai Havertz', 'Havertz', [6, 7, 9, 5, 6, 6], 'Atacante'),
      ]),
  ];

  /* O folclore também entra em campo como time, sem poder como todo mundo */
  PJ.TIMES.push(T('fol', 'Folclore', 'FOL', 'folclore', ['#6D3FA8', '#5FB25A', '#F2A03D'], 'feira', null, PJ.CHARS));

  PJ.TIME = {};
  for (const t of PJ.TIMES) {
    PJ.TIME[t.id] = t; t.ids = t.elenco.map((j) => j.id);
    if (t.tipo === 'folclore') continue;
    const claro = parseInt(t.cor[0].slice(1, 3), 16) + parseInt(t.cor[0].slice(3, 5), 16) + parseInt(t.cor[0].slice(5, 7), 16) > 660;
    for (const j of t.elenco) PJ.CHAR[j.id] = Object.assign(j, { time: t.id, poder: null, livre: true, de: 'de', com: 'com', papel: claro ? '#C9D2E6' : t.cor[0] === '#15161B' ? t.cor[1] : t.cor[0], luz: '#FFFFFF', verso: [] });
  }
  delete PJ.TIME.fol.elenco; PJ.TIME.fol.elenco = PJ.CHARS;

  PJ.timeDe = (char) => PJ.TIME[PJ.CHAR[char].time || 'fol'];
  /* Peleja sem poder: quando a regra pede ou quando alguém em campo não tem */
  PJ.semPoder = (cfg) => !!cfg.semPoder || cfg.players.some((p) => !PJ.CHAR[p.char].poder);
})(globalThis.PJ);
