/* ============================================================================
 * Medidas das imagens de img/ (arquivo gerado junto com elas).
 *
 *   CABECAS  caixa [x, y, largura, altura] de cada cabeça, em unidades do
 *            retrato; a tira img/cabecas/<id>.webp tem 4 células iguais:
 *            calma, piscada, grito e dor
 *   PELE     tom de pele, para braços e mãos
 *   ROSTOS   posição de cada rosto em img/rostos.webp e a caixa dele, em
 *            unidades do retrato
 *   CAMPOS   por fundo: l = linha onde a arquibancada encontra o gramado,
 *            f = ponto de fuga das faixas da grama, c = centro, i = miniatura
 *   PECAS    recortes de img/pecas.webp: [x, y, largura, altura]
 *   ESCUDOS  posição de cada escudo em img/escudos.webp
 * ========================================================================== */
(function (PJ) {
  'use strict';
  PJ.ArteDados = {
  CABECAS: {
    saep_silas: [-56,-76,114,132], saep_carla: [-74,-76,150,130], saep_jean: [-72,-76,146,133], san_neymar: [-49,-76,101,137], san_gabigol: [-54,-76,110,138],
    san_coutinho: [-52,-76,106,135], vaqueiro: [-73,-69,144,128], rendeira: [-69,-71,134,130], saci: [-97,-73,151,134], saep_bagre: [-57,-76,117,132],
    saep_dokadevea: [-62,-76,126,133], saep_neri: [-56,-76,114,132], saep_john: [-60,-76,122,137], saep_mika: [-60,-76,122,134], saep_pudin: [-75,-76,152,130],
    fla_lino: [-50,-76,103,134], fla_pedro: [-51,-76,105,135], fla_arrascaeta: [-60,-76,122,133], pal_roque: [-55,-76,112,136], pal_flaco: [-52,-76,107,135],
    pal_gomez: [-53,-76,109,131], cor_memphis: [-57,-76,116,133], cor_yuri: [-56,-76,114,134], cor_garro: [-55,-76,113,133], sao_calleri: [-52,-76,106,135],
    sao_luciano: [-54,-76,111,136], sao_lucas: [-53,-76,108,132], cru_matheus: [-52,-76,107,135], cru_kaio: [-51,-76,104,138], cru_gerson: [-54,-76,110,131],
    gre_vinicius: [-55,-76,113,138], gre_tete: [-53,-76,109,136], gre_amuzu: [-57,-76,116,131], bah_juba: [-55,-76,112,136], bah_everton: [-53,-76,108,136],
    bah_willian: [-57,-76,116,135], bra_vini: [-54,-76,111,136], bra_raphinha: [-54,-76,110,138], bra_endrick: [-56,-76,115,132], arg_messi: [-51,-76,104,133],
    arg_julian: [-56,-76,114,135], arg_enzo: [-54,-76,110,132], fra_mbappe: [-57,-76,116,135], fra_dembele: [-53,-76,109,134], fra_olise: [-64,-76,132,131],
    esp_yamal: [-57,-76,116,135], esp_rodri: [-49,-76,100,135], esp_ferran: [-51,-76,104,132], ing_kane: [-48,-76,99,133], ing_bellingham: [-56,-76,114,136],
    ing_saka: [-61,-76,124,134], por_cristiano: [-54,-76,110,132], por_bruno: [-53,-76,110,134], por_leao: [-64,-76,130,132], nor_haaland: [-64,-76,130,132],
    nor_odegaard: [-59,-76,120,135], nor_nusa: [-59,-76,120,131], ale_wirtz: [-54,-76,110,135], ale_kimmich: [-52,-76,107,136], ale_havertz: [-58,-76,118,134],
    curupira: [-81,-88,141,147], iara: [-78,-63,137,134], boitata: [-80,-85,161,141], mula: [-67,-75,140,137], boto: [-68,-80,149,130],
    lobisomem: [-76,-73,148,138], mandacaru: [-75,-68,127,130], cuca: [-83,-71,159,133], mapinguari: [-71,-65,138,127], saep_joab: [-59,-76,120,133],
    saep_maumau: [-63,-76,129,133], saep_railan: [-64,-76,130,130], saep_diegol: [-53,-76,108,133],
  },
  PELE: {
    saep_silas: '#895234', saep_carla: '#c97b49', saep_jean: '#d38450', san_neymar: '#c07c4d', san_gabigol: '#C07A48', san_coutinho: '#d58d5e', vaqueiro: '#b1633b', rendeira: '#995336',
    saci: '#a45e42', saep_bagre: '#8A5030', saep_dokadevea: '#724027', saep_neri: '#8e4e2a', saep_john: '#a65b30', saep_mika: '#be6f3f', saep_pudin: '#ad6032', fla_lino: '#b46431',
    fla_pedro: '#d48854', fla_arrascaeta: '#d18553', pal_roque: '#b66d3e', pal_flaco: '#b37952', pal_gomez: '#c88252', cor_memphis: '#b56c3f', cor_yuri: '#d1875a', cor_garro: '#d7906b',
    sao_calleri: '#CB8A60', sao_luciano: '#ad6238', sao_lucas: '#ab673a', cru_matheus: '#925029', cru_kaio: '#b26837', cru_gerson: '#7E4A2E', gre_vinicius: '#784227', gre_tete: '#93522b',
    gre_amuzu: '#532d1f', bah_juba: '#c37d4f', bah_everton: '#c7885f', bah_willian: '#BC7A48', bra_vini: '#704228', bra_raphinha: '#ae6b3c', bra_endrick: '#7c4528', arg_messi: '#D28C64',
    arg_julian: '#d28964', arg_enzo: '#d58f6a', fra_mbappe: '#9e5c35', fra_dembele: '#61341e', fra_olise: '#a7633a', esp_yamal: '#a05c39', esp_rodri: '#b97651', esp_ferran: '#ae724e',
    ing_kane: '#c6845d', ing_bellingham: '#a86742', ing_saka: '#6c3e2a', por_cristiano: '#c47b51', por_bruno: '#bc7d5d', por_leao: '#854827', nor_haaland: '#bb7a58', nor_odegaard: '#c17853',
    nor_nusa: '#894e2c', ale_wirtz: '#d28861', ale_kimmich: '#d28b62', ale_havertz: '#ce8a61', curupira: '#c16a39', iara: '#C0703C', boitata: '#d39b54', mula: '#fca902',
    boto: '#eaadb0', lobisomem: '#c39d9a', mandacaru: '#798b1e', cuca: '#798716', mapinguari: '#b1582d', saep_joab: '#a25c34', saep_maumau: '#b0683c', saep_railan: '#9a5531',
    saep_diegol: '#a36d4b',
  },
  ROSTOS: { n: 168, c: 9, id: {
    ale_havertz: [0,-56.6,-74.6,114.4,127.8], ale_kimmich: [1,-50.1,-74.6,101.8,127], ale_wirtz: [2,-52.1,-74.6,106,126.9], arg_enzo: [3,-53,-74.6,107.7,127.7], arg_julian: [4,-54.1,-74.6,110.3,126.9], arg_messi: [5,-48.6,-75,99.6,127.8],
    bah_everton: [6,-51.1,-74.6,103.7,127.4], bah_juba: [7,-52.6,-74.6,107,127], bah_willian: [8,-55.1,-75,111.7,127.4], boitata: [9,-78.1,-83.1,153.9,134.8], boto: [10,-66.6,-78.1,145.2,124.8], bra_endrick: [11,-54.1,-74.6,110.1,127.2],
    bra_raphinha: [12,-51.6,-74.6,105.2,127.5], bra_vini: [13,-53,-75,107.9,127.9], cor_garro: [14,-53.6,-74.6,108.7,127.8], cor_memphis: [15,-55.1,-75,112,127.8], cor_yuri: [16,-53.6,-74.6,109.2,127.3], cru_gerson: [17,-52.1,-75,106.7,127.7],
    cru_kaio: [18,-49.6,-74.6,100.4,127.5], cru_matheus: [19,-50.6,-74.6,102.7,127.4], cuca: [20,-81.1,-69.6,155.4,130.1], curupira: [21,-79.6,-85.1,137,140.8], esp_ferran: [22,-49.1,-74.6,100.1,127.2], esp_rodri: [23,-47.1,-75,96,127.9],
    esp_yamal: [24,-55.6,-75,113.1,127.4], fla_arrascaeta: [25,-57.6,-74.6,117.7,127.8], fla_lino: [26,-48.1,-74.6,98.2,127.8], fla_pedro: [27,-49.6,-74.6,101.3,126.9], fra_dembele: [28,-51.1,-74.6,104.4,127.8], fra_mbappe: [29,-55.1,-75,112.2,127.9],
    fra_olise: [30,-62.1,-74.6,126.7,127.2], gre_amuzu: [31,-55.1,-75,112.4,127.7], gre_tete: [32,-51.1,-75,104.6,127.4], gre_vinicius: [33,-53.1,-75,108,127.5], iara: [34,-76.6,-61.1,133.5,131.1], ing_bellingham: [35,-54.1,-74.6,110.3,127.4],
    ing_kane: [36,-47,-75,96.3,127.8], ing_saka: [37,-59.6,-74.6,120.6,127.3], lobisomem: [38,-74.1,-71.1,143.7,131.3], mandacaru: [39,-71.7,-66.6,121,123.8], mapinguari: [40,-69.6,-62.6,134.6,122.2], mula: [41,-65.1,-73.6,135.6,133.7],
    nor_haaland: [42,-62.1,-75,126.8,127.7], nor_nusa: [43,-57.6,-74.6,116.7,127.7], nor_odegaard: [44,-57.6,-75,116.5,127.4], pal_flaco: [45,-49.6,-75,101.3,127.4], pal_gomez: [46,-51.1,-74.6,103.8,127.7], pal_roque: [47,-52.6,-75,107,127.9],
    por_bruno: [48,-51.6,-74.6,105.4,127.3], por_cristiano: [49,-52.1,-75,105.8,127.7], por_leao: [50,-62.1,-74.6,125.8,127.7], rendeira: [51,-67.1,-69.1,130,123.8], saci: [52,-95.6,-71.6,147.8,128.3], saep_bagre: [53,-55.6,-74.6,113.4,127.7],
    saep_carla: [54,-72.6,-75,146.2,127.6], saep_diegol: [55,-51.1,-74.6,104.4,127.8], saep_dokadevea: [56,-60.1,-74.6,122,127.8], saep_jean: [57,-70.1,-74.6,143,127.3], saep_joab: [58,-57.1,-75,116.3,128.2], saep_john: [59,-58.6,-75,118.4,127.5],
    saep_maumau: [60,-61.6,-75,124.9,128.2], saep_mika: [61,-58.1,-75,119.2,127.8], saep_neri: [62,-54.1,-75,110.6,128.2], saep_pudin: [63,-73.1,-74.6,148.6,127.1], saep_railan: [64,-62.1,-75,125.7,128.1], saep_silas: [65,-53.6,-74.6,110.1,127.2],
    san_coutinho: [66,-50.1,-74.6,101.7,126.9], san_gabigol: [67,-52.1,-74.6,106.1,127.1], san_neymar: [68,-47.6,-75,97,128], sao_calleri: [69,-50.1,-74.6,102.2,126.9], sao_lucas: [70,-52,-74.6,105.8,127.2], sao_luciano: [71,-52.6,-74.6,106.5,127],
    vaqueiro: [72,-71.1,-66.6,138.5,123.2],
  } },
  CAMPOS: { w: 272, h: 153, c: 6, id: {
    maracana: {l:793,f:710,c:762,ceu:'#0f224d',piso:'#456d0e',luz:'#644346',i:0},
    nubank: {l:772,f:643,c:774,ceu:'#83559d',piso:'#447311',luz:'#5c5349',i:1},
    itaquera: {l:779,f:655,c:768,ceu:'#0e1420',piso:'#477114',luz:'#5f5456',i:2},
    morumbis: {l:772,f:666,c:756,ceu:'#4485de',piso:'#5f7e0f',luz:'#775655',i:3},
    vila: {l:735,f:578,c:738,ceu:'#dc7e56',piso:'#4e5a08',luz:'#6d4c3a',i:4},
    mineirao: {l:774,f:689,c:768,ceu:'#5fa0f8',piso:'#4f7712',luz:'#5f5f7b',i:5},
    gremio: {l:753,f:681,c:756,ceu:'#29466d',piso:'#326718',luz:'#3e5d83',i:6},
    fontenova: {l:727,f:639,c:762,ceu:'#678fd1',piso:'#547711',luz:'#685863',i:7},
    mane: {l:765,f:698,c:768,ceu:'#5b8acb',piso:'#577810',luz:'#787569',i:8},
    monumental: {l:746,f:643,c:768,ceu:'#85a8db',piso:'#5b720a',luz:'#7b6b72',i:9},
    paris: {l:774,f:658,c:762,ceu:'#243a87',piso:'#446710',luz:'#5a4057',i:10},
    bernabeu: {l:780,f:674,c:756,ceu:'#383d50',piso:'#4b6e10',luz:'#6a4c50',i:11},
    wembley: {l:813,f:700,c:738,ceu:'#9d90b6',piso:'#547511',luz:'#6a4246',i:12},
    luz: {l:760,f:673,c:756,ceu:'#77a1ed',piso:'#50680c',luz:'#7e4236',i:13},
    oslo: {l:757,f:636,c:762,ceu:'#1b4786',piso:'#315012',luz:'#543744',i:14},
    munique: {l:780,f:689,c:762,ceu:'#1e2034',piso:'#4b6d13',luz:'#724847',i:15},
    final: {l:726,f:597,c:762,ceu:'#c67e9b',piso:'#49630b',luz:'#7e544e',i:16},
    saep: {l:748,f:608,c:762,ceu:'#17191d',piso:'#3f5f08',luz:'#4d341b',i:17},
    feira: {l:712,ceu:'#6990ab',piso:'#d86b2e',luz:'#987051',i:18},
    praia: {l:613,ceu:'#3d90d4',piso:'#f6b465',luz:'#7da3a7',i:19},
    caatinga: {l:628,ceu:'#f3724b',piso:'#e4682b',luz:'#ab7849',i:20},
    rio: {l:632,ceu:'#738684',piso:'#ab4a2d',luz:'#838186',i:21},
    mata: {l:590,ceu:'#46521e',piso:'#474611',luz:'#516635',i:22},
    saojoao: {l:597,ceu:'#35163e',piso:'#8c4320',luz:'#824848',i:23},
    encruzilhada: {l:748,ceu:'#4c187f',piso:'#4a1431',luz:'#883573',i:24},
    oficina: {l:703,ceu:'#723010',piso:'#dc7b34',luz:'#855031',i:25},
  } },
  PECAS: {
    taca2: [2,2,240,330], taca: [246,2,309,329], bode: [559,2,219,220], fatuo: [782,2,187,220], patua: [973,2,160,220], figa: [1137,2,153,220],
    olhodeboi: [1294,2,178,220], ferradura: [2,336,215,220], bola: [221,336,220,220], relogio: [445,336,188,220], cristal: [637,336,178,220], coroa: [819,336,240,219],
    guine: [1063,336,220,218], tatu_bola: [1287,336,220,216], luvas: [2,560,220,214], apito: [226,560,220,202], jegue: [450,560,220,200], chita: [674,560,240,193],
    couro: [918,560,240,186], vagalume: [1162,560,220,179], globo: [2,778,220,177], c_saci: [226,778,170,168], c_mula: [400,778,170,167], morcego0: [574,778,220,166],
    c_vaqueiro: [798,778,170,165], controle: [972,778,220,165], morcego1: [1196,778,220,163], c_mandacaru: [2,959,170,162], c_boto: [176,959,170,159], c_curupira: [350,959,170,158],
    c_boitata: [524,959,170,156], c_iara: [698,959,170,155], c_rendeira: [872,959,170,154], c_lobisomem: [1046,959,170,154], palha: [1220,959,240,152], nuvem: [2,1125,220,152],
    c_mapinguari: [226,1125,170,151], conto: [400,1125,135,150], c_cuca: [539,1125,170,149], beijaflor: [713,1125,220,149], cones: [937,1125,220,149], bone: [1161,1125,240,141],
    mola: [2,1281,140,128], tatu: [146,1281,220,126], bota: [370,1281,140,114], cauda: [514,1281,150,109], casco: [668,1281,140,108], pata: [812,1281,140,108],
    garra: [956,1281,140,107], garra2: [1100,1281,140,107], rabo: [1244,1281,150,102], descalco2: [2,1413,140,90], descalco: [146,1413,140,88], sandalia: [290,1413,140,86],
    chuteira: [434,1413,140,85], chuteira2: [578,1413,140,85], depato: [722,1413,150,81], sapato: [876,1413,140,78], alpercata: [1020,1413,140,68], ovo: [1164,1413,80,65],
  },
  ESCUDOS: { n: 280, c: 6, id: {saep:0,fla:1,pal:2,cor:3,sao:4,san:5,cru:6,gre:7,bah:8,bra:9,arg:10,fra:11,esp:12,ing:13,por:14,nor:15,ale:16,fol:17} },
  };
})(globalThis.PJ);
