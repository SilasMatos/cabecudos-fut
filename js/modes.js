/* ============================================================================
 * Modos de jogo (documento, seção 8). Sem DOM.
 *
 * Um modo é um objeto com três funções:
 *   nova(char)          cria a corrida: objeto simples, gravável em disco
 *   proxima(c)          diz quem é o próximo rival e monta a partida
 *   aplica(c, m)        lê a partida encerrada e anda com a corrida;
 *                       devolve { titulo, texto, extra[], fim, continua }
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, lerp } = PJ.U, S = PJ.Save, IDS = PJ.CHARS.map((c) => c.id);

  /* Campo de cada personagem do folclore quando joga em casa; gente de time
   * joga no estádio do time */
  const CASA = { vaqueiro: 'caatinga', rendeira: 'praia', saci: 'feira', curupira: 'mata', iara: 'rio', boitata: 'rio', mula: 'encruzilhada', boto: 'saojoao', lobisomem: 'encruzilhada', mandacaru: 'caatinga', cuca: 'mata', mapinguari: 'mata' };
  const casaDe = (id) => CASA[id] || PJ.timeDe(id).arena;
  /* Lições e provas de poder pedem alguém que tenha poder */
  const comPoder = (id) => (PJ.CHAR[id] && PJ.CHAR[id].poder ? id : 'vaqueiro');

  const semente = () => Math.floor(Math.random() * 1e9) + 1;
  const bonus = (n) => { const o = {}; for (const s of PJ.STATS) o[s.id] = n; return o; };
  const cpu = (t, lvl, n, o) => Object.assign({ char: t.c, enc: !!t.e, cpu: true, lvl: clamp(lvl, 0, 0.98), extra: bonus(n || 0), itens: [] }, o);
  const cfg = (modo, eu, rival, o) => Object.assign({ modo, arena: casaDe(rival.char), dur: 60, exigeVencedor: true, seed: semente(), players: [eu, rival] }, o);
  const venceu = (m) => m.result.vencedor === 0;
  const nome = (t) => PJ.nomeDe(t.c, t.e);

  /* ------------------------------------------- jogos que você não vê: sorteio -- */
  const forca = (t) => PJ.CHAR[t.c].stats.reduce((a, b) => a + b, 0) + (t.e ? 6 : 0);
  function gols(rng, media) { const L = Math.exp(-media); let k = 0, p = 1; do { k++; p *= rng.next(); } while (p > L && k < 12); return k - 1; }
  function sorteia(rng, a, b, empate) {
    const d = (forca(a) - forca(b)) / 9; let x = gols(rng, 2.3 * Math.exp(d * 0.3)), y = gols(rng, 2.3 * Math.exp(-d * 0.3));
    if (x === y && !empate) { if (rng.chance(0.5 + clamp(d * 0.1, -0.3, 0.3))) x++; else y++; }
    return [x, y];
  }

  /* ----------------------------------------------------- chave de mata-mata --- */
  const rodadaDe = (ids) => { const r = []; for (let i = 0; i < ids.length; i += 2) r.push({ a: ids[i], b: ids[i + 1], p: null }); return r; };
  const FASES = { 4: 'Quartas de final', 2: 'Semifinal', 1: 'Final' };
  const minha = (c) => { const r = c.chave[c.chave.length - 1]; return r.find((j) => c.times[j.a].eu || c.times[j.b].eu); };
  const outro = (c, j) => (c.times[j.a].eu ? c.times[j.b] : c.times[j.a]);
  const ganhador = (j) => (j.p[0] > j.p[1] ? j.a : j.b);
  /* Registra o meu jogo e, se passei, resolve os outros. Devolve 'fora' | 'segue' | 'campeao' */
  function andaChave(c, m) {
    const r = c.chave[c.chave.length - 1], j = minha(c), eu = c.times[j.a].eu ? 0 : 1, rng = new PJ.RNG(semente());
    if (!venceu(m)) { c.caiu = m.score.slice(); return 'fora'; }
    delete c.caiu; j.p = eu === 0 ? [m.score[0], m.score[1]] : [m.score[1], m.score[0]];
    for (const q of r) if (!q.p) q.p = sorteia(rng, c.times[q.a], c.times[q.b], false);
    if (r.length === 1) return 'campeao';
    c.chave.push(rodadaDe(r.map(ganhador))); return 'segue';
  }

  const M = {};

  /* ================================================================ futebol ===
   * Futebol Raiz e Copa dos Times: só na bola. Ninguém leva poder, mascote,
   * treino nem encanto. O equipamento aparece no corpo, mas vale a ficha limpa. */
  const limpo = (char) => ({ char, itens: S.itensDe(char), stats: PJ.baseStats(char), enc: false, pet: null });
  const nivelDe = (c) => PJ.NIVEIS.find((x) => x.id === c.nivel) || PJ.NIVEIS[1];
  const nomeTime = (id) => PJ.TIME[id].nome;
  /* Quem a pessoa pode escalar: o time inteiro; do folclore, só quem já entrou no elenco */
  const elencoDe = (time) => PJ.TIME[time].ids.filter(S.tem);
  const daCasa = (time, char) => !!(PJ.TIME[time] && elencoDe(time).includes(char));

  /* Rivalidades: [nome, frase], pela sigla dos dois em ordem alfabética */
  const CLASSICOS = {
    'cor pal': ['Dérbi Paulista', 'Em semana de dérbi ninguém dorme direito.'],
    'cor sao': ['Majestoso', 'Nome de rei para jogo de arrepiar.'],
    'pal sao': ['Choque-Rei', 'Dois reis e uma bola só.'],
    'san sao': ['San-São', 'Um sobe a serra, o outro desce.'],
    'pal san': ['Clássico da Saudade', 'Quem viu os dois nos anos 60 não esquece.'],
    'cor san': ['Clássico Alvinegro', 'Preto e branco dos dois lados.'],
    'cor fla': ['Jogo das multidões', 'As duas maiores torcidas do Brasil.'],
    'fla pal': ['Reencontro de Libertadores', 'Os dois já decidiram a América.'],
    'cru gre': ['Duelo de copeiros', 'Dois times que gostam de mata-mata.'],
    'arg bra': ['Superclássico das Américas', 'Perder para o vizinho dói o ano inteiro.'],
    'esp por': ['Dérbi Ibérico', 'A fronteira hoje é a linha do meio.'],
    'arg esp': ['A final de 2026, de novo', 'A primeira só acabou na prorrogação.'],
    'arg fra': ['A final de 2022, de novo', 'Aquela foi parar nos pênaltis.'],
    'ale arg': ['A final de 2014, de novo', 'Aquela só acabou na prorrogação.'],
    'ale bra': ['A final de 2002, de novo', 'E ninguém esqueceu o 7 a 1.'],
    'bra fra': ['A final de 1998, de novo', 'O troco ainda está na conta.'],
    'ale ing': ['A final de 1966, de novo', 'Até hoje discutem se aquela bola entrou.'],
  };
  function classico(a, b) {
    if (a === b) return ['Coletivo', 'Treino entre gente do mesmo time.'];
    const k = CLASSICOS[[a, b].sort().join(' ')]; if (k) return k;
    if (a === 'fol' || b === 'fol') return ['Folclore em campo', 'Hoje sem feitiço: é só bola.'];
    return a === 'saep' || b === 'saep' ? ['Desafio do SAEP', 'Camisa pesada não ganha jogo.'] : null;
  }

  M.raiz = {
    id: 'raiz', nome: 'Futebol Raiz', cor: '#2E9E3F', txt: 'Monte o confronto, escolha o estádio e ganhe só na bola.',
    regras: ['Sem poder, sem mascote e sem equipamento.', 'Um minuto de jogo. Empatou? O próximo gol decide.', 'Quanto mais duro o rival, mais contos.'],
    /* char de time joga pelo time dele; qualquer outro volta à última escolha.
     * `o` vale mais que os dois: { time, char, rivalTime, rival, arena, nivel } */
    nova(char, o) {
      const F = S.d.futebol, c = { modo: 'raiz', time: F.time, char: F.char, rivalTime: F.rivalTime, rival: F.rival, arena: F.arena, nivel: F.nivel || S.d.ajustes.nivel }, t = PJ.CHAR[char] && PJ.CHAR[char].time; o = o || {};
      if (t) { if (t !== c.time && t === c.rivalTime) c.rivalTime = c.rival = null; c.time = t; c.char = char; }
      if (PJ.CHAR[o.char] && !o.time) c.time = PJ.timeDe(o.char).id; if (PJ.CHAR[o.rival] && !o.rivalTime) c.rivalTime = PJ.timeDe(o.rival).id;
      for (const k of ['time', 'char', 'rivalTime', 'rival', 'arena', 'nivel']) if (o[k] !== undefined) c[k] = o[k];
      return this.ajeita(c);
    },
    /* A tela pode trocar só o time: a pessoa que não é dele dá lugar a uma que é */
    ajeita(c) {
      if (!PJ.TIME[c.time]) c.time = 'saep'; if (!daCasa(c.time, c.char)) c.char = elencoDe(c.time)[0];
      if (!PJ.TIME[c.rivalTime]) c.rivalTime = c.time === 'fla' ? 'pal' : 'fla';
      const r = PJ.TIME[c.rivalTime].ids; if (!r.includes(c.rival) || c.rival === c.char) c.rival = r.find((x) => x !== c.char);
      if (!PJ.ARENA[c.arena]) c.arena = null; c.nivel = nivelDe(c).id; return c;
    },
    proxima(c) {
      this.ajeita(c); const n = nivelDe(c), t = { c: c.rival, e: 0, t: c.rivalTime }, k = classico(c.time, c.rivalTime);
      return {
        rival: t, titulo: k ? k[0] : 'Jogo avulso', nota: k ? k[1] : null, mult: n.mult,
        cfg: cfg('raiz', limpo(c.char), cpu(t, n.lvl, n.id === 'bruto' ? 1 : 0), { semPoder: true, arena: c.arena || PJ.TIME[c.time].arena, subtitulo: k ? k[0] : 'Futebol Raiz' }),
      };
    },
    /* Rival e estádio ao acaso; o meu lado fica como está */
    sorteia(c) {
      const rng = new PJ.RNG(semente()), t = rng.pick(PJ.TIMES.filter((x) => x.tipo !== 'folclore' && x.id !== c.time && x.id !== c.rivalTime));
      c.rivalTime = t.id; c.rival = rng.pick(t.ids); c.arena = rng.pick(PJ.ESTADIOS.filter((x) => x.id !== c.arena)).id; return c;
    },
    aplica(c, m) {
      const v = venceu(m), [a, b] = m.score; if (v) S.soma('raizes');
      return { titulo: v ? (a - b >= 4 ? 'Goleada!' : 'Ganhou na bola') : b - a >= 4 ? 'Hoje não deu' : 'Perdeu na bola', texto: `${m.arena.nome}: ${nomeTime(c.time)} ${a} x ${b} ${nomeTime(c.rivalTime)}.`, fim: true, denovo: true };
    },
    estado() { const n = S.conta('raizes'); return n ? `${n} ${n === 1 ? 'vitória' : 'vitórias'}` : 'Sem poder, só bola'; },
  };

  M.taca = {
    id: 'taca', nome: 'Copa dos Times', cor: '#1C62E0', txt: 'Oito times, três jogos e uma taça. Aqui também é só na bola.',
    regras: ['Quartas, semifinal e final. Empate vai para a morte súbita.', 'Entre uma fase e outra, dá para trocar quem joga.', 'A final é em Nova York/Nova Jersey e a taça paga 500 contos.', 'Caiu? Dá para continuar pagando 150.'],
    conjuntos: [{ id: 'clubes', nome: 'Clubes' }, { id: 'selecoes', nome: 'Seleções' }, { id: 'todos', nome: 'Todos' }],
    nova(char, o) {
      o = o || {}; const F = S.d.futebol, rng = new PJ.RNG(semente()), ok = (x) => this.conjuntos.some((k) => k.id === x), conjunto = ok(o.conjunto) ? o.conjunto : ok(F.conjunto) ? F.conjunto : 'todos';
      let time = o.time || (PJ.CHAR[char] && S.tem(char) ? PJ.timeDe(char).id : F.time); if (!PJ.TIME[time]) time = 'saep'; if (!daCasa(time, char)) char = daCasa(time, F.char) ? F.char : elencoDe(time)[0];
      const vale = { clubes: ['clube'], selecoes: ['selecao'], todos: ['clube', 'selecao', 'casa'] }[conjunto], outros = rng.shuffle(PJ.TIMES.filter((t) => t.id !== time && vale.includes(t.tipo))).slice(0, 7);
      const times = rng.shuffle(outros.map((t) => ({ c: rng.pick(t.ids), e: 0, t: t.id })).concat([{ c: char, e: 0, eu: 1, t: time }]));
      return { modo: 'taca', time, char, conjunto, semente: semente(), times, chave: [rodadaDe(times.map((_, i) => i))] };
    },
    /* Entre as fases dá para trocar quem joga, dentro do mesmo time */
    escala(c, char) { if (daCasa(c.time, char)) { c.char = char; c.times.find((t) => t.eu).c = char; } return c; },
    /* Quartas na casa de quem manda; semifinal na de um dos dois, no sorteio; final em campo neutro */
    campo(c) { const f = c.chave.length - 1, j = minha(c); return f === 2 ? 'final' : PJ.TIME[c.times[f === 1 && new PJ.RNG(c.semente + f).chance(0.5) ? j.b : j.a].t].arena; },
    proxima(c) {
      const eu = c.times.find((t) => t.eu); if (c.char !== eu.c) { this.escala(c, c.char); c.char = eu.c; }
      const t = outro(c, minha(c)), f = c.chave.length - 1, tit = Math.min(5, S.conta('tacas')), fase = FASES[c.chave[f].length], k = classico(c.time, t.t);
      return {
        rival: t, titulo: fase, nota: k ? `${k[0]}. ${k[1]}` : null, mult: 1 + 0.15 * f,
        cfg: cfg('taca', limpo(c.char), cpu(t, 0.34 + f * 0.16 + tit * 0.05, f === 2 && tit > 2 ? 1 : 0), { semPoder: true, arena: this.campo(c), subtitulo: `Copa dos Times, ${fase.toLowerCase()}` }),
      };
    },
    aplica(c, m) {
      const r = andaChave(c, m), f = c.chave.length - 1, eu = nomeTime(c.time);
      if (r === 'fora') return { titulo: f === 2 ? 'Vice-campeão' : 'Fora da Copa', texto: `${nomeTime(outro(c, minha(c)).t)} ${f === 2 ? 'ficou com a taça.' : 'passou. Mata-mata não perdoa.'}`, fim: true, continua: 150, extra: f === 2 ? [{ txt: 'Vice-campeão', v: 150 }] : f === 1 ? [{ txt: 'Semifinalista', v: 60 }] : [] };
      if (r === 'segue') {
        const rng = new PJ.RNG(semente()); for (const j of c.chave[f]) for (const i of [j.a, j.b]) if (!c.times[i].eu) c.times[i].c = rng.pick(PJ.TIME[c.times[i].t].ids); // cada rival escala quem quiser para a fase nova
        return { titulo: 'Passou de fase', texto: `Vem aí a ${FASES[c.chave[f].length].toLowerCase()}: ${eu} x ${nomeTime(outro(c, minha(c)).t)}.` };
      }
      S.soma('tacas'); if (c.time === 'saep') S.soma('tacasSaep');
      return { titulo: 'É campeão!', texto: `${eu} levantou a taça da Copa dos Times.`, fim: true, taca: true, extra: [{ txt: 'Prêmio de campeão', v: 500 }] };
    },
    estado(c) { return c ? `${FASES[c.chave[c.chave.length - 1].length]}, ${nomeTime(c.time)}` : S.conta('tacas') ? `${S.conta('tacas')} ${S.conta('tacas') === 1 ? 'taça' : 'taças'}` : 'Entrada livre'; },
  };

  /* ----------------------------------------------------------------- arcade --- */
  const ESCADA = ['rendeira', 'vaqueiro', 'saci', 'curupira', 'iara', 'boitata', 'boto', 'mandacaru', 'mula', 'lobisomem', 'cuca', 'mapinguari'];
  M.arcade = {
    id: 'arcade', nome: 'Arcade', cor: '#F2B632', txt: 'Uma estrada de rivais, do quintal até o Mapinguari.',
    regras: ['Um rival de cada vez, cada um mais duro que o anterior.', 'Perdeu? Tente de novo do mesmo ponto.', 'No fim da estrada, começa outra volta, mais difícil.'],
    lista: (c) => ESCADA.filter((x) => x !== c.char),
    nova: (char) => ({ modo: 'arcade', char, etapa: 0, volta: 1 }),
    proxima(c) {
      const l = this.lista(c), i = Math.min(c.etapa, l.length - 1), q = i / (l.length - 1), v = c.volta - 1, fim = i === l.length - 1, t = { c: l[i], e: v > 0 };
      return {
        rival: t, titulo: fim ? 'Fim da estrada' : `${i + 1}ª parada de ${l.length}`, mult: 0.8 + 0.6 * q + v * 0.2,
        cfg: cfg('arcade', S.jogador(c.char), cpu(t, lerp(0.08, 0.8, q) + v * 0.13, Math.floor(q * 2.9) + v * 2, fim ? { s: 1.22, chefe: true } : {}), { subtitulo: fim ? 'A última da estrada' : `Arcade, ${i + 1}ª parada` }),
      };
    },
    aplica(c, m) {
      const l = this.lista(c); if (!venceu(m)) return { titulo: 'A estrada continua', texto: 'O rival ainda está no caminho. Respire e volte.' };
      c.etapa++; if (c.etapa < l.length) return { titulo: 'Caminho aberto', texto: `Próxima parada: ${PJ.nomeDe(l[c.etapa])}.` };
      S.soma('arcades'); const v = c.volta; c.volta++; c.etapa = 0;
      return { titulo: 'Fim da estrada!', texto: 'Você passou por todo mundo. A próxima volta é com os encantados.', extra: [{ txt: `Arcade completo, ${v}ª volta`, v: 500 + 150 * v }], taca: true };
    },
    estado: (c) => (c ? `${c.etapa + 1}ª parada${c.volta > 1 ? `, ${c.volta}ª volta` : ''}` : 'Comece a estrada'),
  };

  /* ---------------------------------------------------------------- torneio --- */
  M.torneio = {
    id: 'torneio', nome: 'Torneio', cor: '#E35B4B', txt: 'Oito cabeçudos na chave. Perdeu, saiu.', entrada: 50,
    regras: ['Quartas, semifinal e final.', 'Empate vai para a morte súbita.', 'Caiu? Dá para continuar pagando 150 contos.'],
    nova(char) {
      const rng = new PJ.RNG(semente()), tit = S.conta('torneios'), r = rng.shuffle(IDS.filter((x) => x !== char)).slice(0, 7).map((x) => ({ c: x, e: rng.chance(Math.min(0.6, tit * 0.12)) ? 1 : 0 }));
      const times = rng.shuffle(r.concat([{ c: char, eu: 1 }])); return { modo: 'torneio', char, times, chave: [rodadaDe(times.map((_, i) => i))] };
    },
    proxima(c) {
      const t = outro(c, minha(c)), f = c.chave.length - 1, tit = Math.min(5, S.conta('torneios')), fase = FASES[c.chave[f].length];
      return { rival: t, titulo: fase, mult: 1 + 0.15 * f, cfg: cfg('torneio', S.jogador(c.char), cpu(t, 0.32 + f * 0.17 + tit * 0.05, f + Math.floor(tit / 2)), { arena: f === 2 ? 'oficina' : CASA[t.c], subtitulo: `Torneio, ${fase.toLowerCase()}` }) };
    },
    aplica(c, m) {
      const r = andaChave(c, m), f = c.chave.length - 1;
      if (r === 'fora') return { titulo: 'Fora da chave', texto: 'Mata-mata não perdoa.', fim: true, continua: 150, extra: f === 2 ? [{ txt: 'Vice-campeão', v: 150 }] : [] };
      if (r === 'segue') return { titulo: 'Passou de fase', texto: `Agora é a ${FASES[c.chave[f].length].toLowerCase()}, contra ${nome(outro(c, minha(c)))}.` };
      S.soma('torneios'); return { titulo: 'Campeão do Torneio!', texto: 'A taça é sua e a praça inteira viu.', fim: true, taca: true, extra: [{ txt: 'Prêmio de campeão', v: 500 }] };
    },
    estado: (c) => (c ? FASES[c.chave[c.chave.length - 1].length] : 'Entrada: 50 contos'),
  };

  /* ------------------------------------------------------------------- liga --- */
  const SERIES = ['A', 'B', 'C', 'D'];
  const linha = () => ({ p: 0, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0 });
  function anota(t, a, b) { t.j++; t.gp += a; t.gc += b; if (a > b) { t.v++; t.p += 3; } else if (a === b) { t.e++; t.p++; } else t.d++; }
  const ordena = (ids, tab) => ids.slice().sort((x, y) => tab[y].p - tab[x].p || (tab[y].gp - tab[y].gc) - (tab[x].gp - tab[x].gc) || tab[y].gp - tab[x].gp || x - y);
  function rodadas(n) { // todos contra todos, método do círculo
    const a = Array.from({ length: n }, (_, i) => i), out = [];
    for (let r = 0; r < n - 1; r++) { const l = []; for (let i = 0; i < n / 2; i++) l.push([a[i], a[n - 1 - i]]); out.push(l); a.splice(1, 0, a.pop()); }
    return out;
  }
  const PREMIO_LIGA = [1000, 600, 400, 250];
  M.liga = {
    id: 'liga', nome: 'Liga', cor: '#5FB88C', txt: 'Temporadas de sete rodadas, da Série D até a Série A.', SERIES,
    regras: ['Oito times, todos contra todos. Vitória vale 3 pontos, empate vale 1.', 'Os dois primeiros sobem de série; os dois últimos caem.', 'Aqui o empate vale: não tem morte súbita.'],
    nova(char) {
      const rng = new PJ.RNG(semente()), serie = S.d.liga.serie, enc = [0.6, 0.25, 0, 0][serie];
      const r = rng.shuffle(IDS.filter((x) => x !== char)).slice(0, 7).map((x) => ({ c: x, e: rng.chance(enc) ? 1 : 0, q: +rng.range(-0.07, 0.07).toFixed(3) }));
      const times = [{ c: char, eu: 1 }].concat(r); return { modo: 'liga', char, serie, temporada: S.d.liga.temporada, times, tab: times.map(linha), rodada: 0, ult: [] };
    },
    proxima(c) {
      const [a, b] = rodadas(8)[c.rodada].find((j) => j.includes(0)), t = c.times[a === 0 ? b : a], lvl = [0.8, 0.6, 0.4, 0.2][c.serie] + (t.q || 0), casa = c.rodada % 2 === 0;
      return {
        rival: t, titulo: `Série ${SERIES[c.serie]}, ${c.rodada + 1}ª rodada de 7`, mult: [1.6, 1.3, 1.1, 0.9][c.serie],
        cfg: cfg('liga', S.jogador(c.char), cpu(t, lvl, [4, 3, 1, 0][c.serie]), { exigeVencedor: false, arena: casa ? casaDe(c.char) : CASA[t.c], subtitulo: `Liga, Série ${SERIES[c.serie]}, ${c.rodada + 1}ª rodada` }),
      };
    },
    aplica(c, m) {
      const rng = new PJ.RNG(semente()); c.ult = [];
      for (const [a, b] of rodadas(8)[c.rodada]) {
        const p = a === 0 ? [m.score[0], m.score[1]] : b === 0 ? [m.score[1], m.score[0]] : sorteia(rng, c.times[a], c.times[b], true);
        anota(c.tab[a], p[0], p[1]); anota(c.tab[b], p[1], p[0]); c.ult.push([a, b, p[0], p[1]]);
      }
      c.rodada++; const pos = ordena(c.times.map((_, i) => i), c.tab).indexOf(0) + 1, falta = 7 - c.rodada;
      if (falta > 0) return { titulo: `${pos}º lugar na Série ${SERIES[c.serie]}`, texto: falta === 1 ? 'Falta 1 rodada.' : `Faltam ${falta} rodadas.` };
      const L = S.d.liga, sobe = pos <= 2 && c.serie > 0, cai = pos >= 7 && c.serie < 3, extra = [];
      L.hist.unshift({ t: c.temporada, s: c.serie, pos, p: c.tab[0].p, c: c.char }); L.hist = L.hist.slice(0, 20); L.temporada++;
      if (pos === 1) extra.push({ txt: `Campeão da Série ${SERIES[c.serie]}`, v: PREMIO_LIGA[c.serie] }); else if (pos === 2) extra.push({ txt: 'Vice-campeão', v: PREMIO_LIGA[c.serie] / 2 }); else extra.push({ txt: `${pos}º lugar na temporada`, v: 60 });
      if (pos === 1 && c.serie === 0) S.soma('ligas');
      if (sobe) { S.soma('acessos'); L.serie--; } if (cai) L.serie++;
      return {
        titulo: pos === 1 ? `Campeão da Série ${SERIES[c.serie]}!` : sobe ? 'Subiu de série!' : cai ? 'Rebaixado' : 'Fim de temporada',
        texto: sobe ? `Na próxima temporada, Série ${SERIES[L.serie]}.` : cai ? `Você volta para a Série ${SERIES[L.serie]}. Dá para subir de novo.` : `Terminou em ${pos}º, com ${c.tab[0].p} pontos.`,
        fim: true, taca: pos === 1, extra,
      };
    },
    estado: (c) => (c ? `Série ${SERIES[c.serie]}, ${c.rodada + 1}ª rodada` : `Série ${SERIES[S.d.liga.serie]}`),
  };

  /* ------------------------------------------------------------------- copa --- */
  const TABELA4 = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
  M.copa = {
    id: 'copa', nome: 'Copa do Sertão', cor: '#58A9D6', txt: 'Dezesseis times, quatro grupos e depois mata-mata.', entrada: 100,
    regras: ['Três jogos no grupo; passam os dois primeiros.', 'No grupo vale empate. No mata-mata, morte súbita.', 'Campeão leva 800 contos.'],
    nova(char) {
      const rng = new PJ.RNG(semente()), enc = rng.shuffle(IDS).slice(0, 4).map((x) => ({ c: x, e: 1 }));
      const times = [{ c: char, eu: 1 }].concat(IDS.filter((x) => x !== char).map((x) => ({ c: x, e: 0 })), enc).slice(0, 16), o = rng.shuffle(times.map((_, i) => i));
      return { modo: 'copa', char, times, grupos: [0, 1, 2, 3].map((g) => o.slice(g * 4, g * 4 + 4)), tab: times.map(linha), rodada: 0, chave: null };
    },
    meuGrupo: (c) => c.grupos.findIndex((g) => g.includes(0)),
    proxima(c) {
      let t, lvl, titulo, sub, n;
      if (!c.chave) {
        const q = this.meuGrupo(c), g = c.grupos[q], eu = g.indexOf(0), j = TABELA4[c.rodada].find((x) => x.includes(eu));
        t = c.times[g[j[0] === eu ? j[1] : j[0]]]; lvl = 0.3 + c.rodada * 0.08; titulo = `Grupo ${'ABCD'[q]}, ${c.rodada + 1}º jogo`; sub = `grupo ${'ABCD'[q]}, ${c.rodada + 1}º jogo`; n = 1;
      } else { const f = c.chave.length - 1; t = outro(c, minha(c)); lvl = 0.5 + f * 0.13; titulo = FASES[c.chave[f].length]; sub = titulo.toLowerCase(); n = 1 + f; }
      return { rival: t, titulo, mult: c.chave ? 1.3 : 1.1, cfg: cfg('copa', S.jogador(c.char), cpu(t, lvl, n), { exigeVencedor: !!c.chave, arena: c.chave && c.chave.length === 3 ? 'oficina' : CASA[t.c], subtitulo: `Copa do Sertão, ${sub}` }) };
    },
    aplica(c, m) {
      if (!c.chave) {
        const rng = new PJ.RNG(semente());
        for (const g of c.grupos) for (const [x, y] of TABELA4[c.rodada]) {
          const a = g[x], b = g[y], p = a === 0 ? [m.score[0], m.score[1]] : b === 0 ? [m.score[1], m.score[0]] : sorteia(rng, c.times[a], c.times[b], true);
          anota(c.tab[a], p[0], p[1]); anota(c.tab[b], p[1], p[0]);
        }
        c.rodada++; const pos = ordena(c.grupos[this.meuGrupo(c)], c.tab).indexOf(0) + 1;
        if (c.rodada < 3) return { titulo: `${pos}º lugar no grupo`, texto: 'Os dois primeiros passam.' };
        if (pos > 2) return { titulo: 'Fora no grupo', texto: `Terminou em ${pos}º. Ano que vem tem mais.`, fim: true, extra: [{ txt: 'Participação', v: 40 }] };
        const o = c.grupos.map((g) => ordena(g, c.tab)); c.chave = [rodadaDe([o[0][0], o[1][1], o[2][0], o[3][1], o[1][0], o[0][1], o[3][0], o[2][1]])];
        return { titulo: 'Classificado!', texto: `Passou em ${pos}º. Agora é mata-mata.`, extra: [{ txt: 'Passou do grupo', v: 100 }] };
      }
      const r = andaChave(c, m), f = c.chave.length - 1;
      if (r === 'fora') return { titulo: 'Fim da linha', texto: `Caiu na ${FASES[c.chave[f].length].toLowerCase()}.`, fim: true, continua: 200, extra: f === 2 ? [{ txt: 'Vice-campeão', v: 300 }] : f === 1 ? [{ txt: 'Semifinalista', v: 150 }] : [] };
      if (r === 'segue') return { titulo: 'Avançou na Copa', texto: `Vem aí ${nome(outro(c, minha(c)))}.` };
      S.soma('copas'); return { titulo: 'Campeão do Sertão!', texto: 'Tem festa em toda feira daqui até o rio.', fim: true, taca: true, extra: [{ txt: 'Prêmio de campeão', v: 800 }] };
    },
    estado(c) { return c ? (c.chave ? FASES[c.chave[c.chave.length - 1].length] : `Grupo ${'ABCD'[this.meuGrupo(c)]}`) : 'Entrada: 100 contos'; },
  };

  /* ---------------------------------------------------------- sobrevivência --- */
  M.sobrevive = {
    id: 'sobrevive', nome: 'Sobrevivência', cor: '#F08A3C', txt: 'Rival atrás de rival, até acabar o fôlego.',
    regras: ['Dois gols derrubam cada rival. O próximo já entra em campo.', 'Seu atributo Fôlego diz quantos gols você aguenta.', 'Não tem relógio.'],
    nova: (char) => ({ modo: 'sobrevive', char, semente: semente() }),
    proxima(c) {
      const l = new PJ.RNG(c.semente).shuffle(IDS.filter((x) => x !== c.char));
      const rival = (n) => { const t = { c: l[n % l.length], e: n >= 9 }; return Object.assign(cpu(t, 0.1 + n * 0.058, Math.floor(n / 4)), { arena: CASA[t.c] }); }, p = rival(0);
      return { rival: { c: p.char, e: 0 }, titulo: 'Rival atrás de rival', mult: 1, cfg: cfg('sobrevive', S.jogador(c.char), p, { semRelogio: true, sobrevive: { alvo: 2, proximo: rival }, subtitulo: 'Sobrevivência' }) };
    },
    aplica(c, m) {
      const n = m.surv.derrubados, rec = S.conta('maxSobreviveu'); S.maior('maxSobreviveu', n);
      return { titulo: n > rec ? 'Novo recorde!' : 'Acabou o fôlego', texto: `Você derrubou ${n} ${n === 1 ? 'rival' : 'rivais'}.${n > rec || !rec ? '' : ` Seu recorde é ${rec}.`}`, fim: true, denovo: true, taca: n > rec && n > 2 };
    },
    estado: () => (S.conta('maxSobreviveu') ? `Recorde: ${S.conta('maxSobreviveu')}` : 'Sem recorde ainda'),
  };

  /* ------------------------------------------------------------------ briga --- */
  M.briga = {
    id: 'briga', nome: 'Briga', cor: '#C9673D', txt: 'Bola, canelada e barra de vida. Zerou, caiu.',
    regras: ['Chute no rival, poder e gol tiram vida.', 'Nocaute encerra na hora. No fim do tempo, vence quem fez mais gols.', 'Cada vitória seguida paga mais.'],
    nova: (char) => ({ modo: 'briga', char, seq: 0, semente: semente() }),
    proxima(c) {
      const l = new PJ.RNG(c.semente).shuffle(IDS.filter((x) => x !== c.char)), t = { c: l[c.seq % l.length], e: c.seq >= 8 };
      return { rival: t, titulo: `${c.seq + 1}ª briga`, mult: 1 + 0.12 * c.seq, cfg: cfg('briga', S.jogador(c.char), cpu(t, 0.2 + c.seq * 0.075, Math.floor(c.seq / 3)), { hp: true, golDano: 16, subtitulo: `Briga, ${c.seq + 1}ª da sequência` }) };
    },
    aplica(c, m) {
      if (!venceu(m)) return { titulo: 'Fim da sequência', texto: c.seq === 1 ? '1 vitória seguida.' : `${c.seq} vitórias seguidas.`, fim: true, denovo: true };
      c.seq++; S.maior('maxBriga', c.seq); return { titulo: c.seq === 1 ? '1 vitória' : `${c.seq} seguidas`, texto: 'Tem mais gente na fila querendo apanhar.' };
    },
    estado: (c) => (c && c.seq ? `${c.seq} ${c.seq === 1 ? 'vitória' : 'seguidas'}` : S.conta('maxBriga') ? `Recorde: ${S.conta('maxBriga')}` : 'Sem recorde ainda'),
  };

  /* ------------------------------------------------------------ assombração --- */
  const NOITES = [
    { nome: 'Rastro trocado', c: 'curupira', per: ['morcego'], lvl: 0.26, arena: 'mata' },
    { nome: 'Fogo no brejo', c: 'boitata', per: ['fogofatuo'], lvl: 0.36, arena: 'rio' },
    { nome: 'Lua cheia', c: 'lobisomem', per: ['raio'], lvl: 0.4, arena: 'encruzilhada', chefe: { s: 1.35, hp: 1.3 } },
    { nome: 'Casco na madrugada', c: 'mula', per: ['espeto'], lvl: 0.48, arena: 'encruzilhada' },
    { nome: 'Canto do fundo do rio', c: 'iara', per: ['porteira', 'morcego'], lvl: 0.54, arena: 'rio' },
    { nome: 'Na casa da Cuca', c: 'cuca', per: ['fogofatuo', 'fogofatuo'], lvl: 0.6, arena: 'mata', chefe: { s: 1.4, hp: 1.8 } },
    { nome: 'Assobio no escuro', c: 'saci', e: 1, per: ['raio', 'espeto'], lvl: 0.66, arena: 'encruzilhada' },
    { nome: 'Porteira de espinho', c: 'mandacaru', e: 1, per: ['porteira', 'raio'], lvl: 0.72, arena: 'caatinga' },
    { nome: 'O dono da mata', c: 'mapinguari', per: ['tremor', 'morcego'], lvl: 0.8, arena: 'mata', chefe: { s: 1.55, hp: 2.2 } },
  ];
  M.noites = {
    id: 'noites', nome: 'Assombração', cor: '#8E7CC3', txt: 'Nove noites com raio, espeto, morcego e três chefões.', NOITES,
    regras: ['O campo também joga contra você. Todo perigo avisa antes de machucar.', 'Vença nos gols ou derrube o rival zerando a vida dele.', 'A cada três noites, um chefão.'],
    nova: (char, o) => ({ modo: 'noites', char, noite: clamp(o && o.noite != null ? o.noite : S.conta('maxNoites'), 0, 8) }),
    proxima(c) {
      const N = NOITES[c.noite], t = { c: N.c, e: N.e || 0 };
      return {
        rival: t, titulo: `${c.noite + 1}ª noite: ${N.nome}`, mult: 1 + 0.08 * c.noite, chefe: !!N.chefe, perigos: N.per,
        cfg: cfg('noites', S.jogador(c.char), cpu(t, N.lvl, Math.floor(c.noite / 2), N.chefe ? Object.assign({ chefe: true }, N.chefe) : {}), { arena: N.arena, hp: true, golDano: 12, perigos: N.per, subtitulo: `${c.noite + 1}ª noite: ${N.nome}` }),
      };
    },
    aplica(c, m) {
      if (!venceu(m)) return { titulo: 'A noite foi mais forte', texto: 'Olhe os avisos no chão e tente de novo.' };
      const n = c.noite + 1, nova = n > S.conta('maxNoites'), extra = nova ? [{ txt: `${n}ª noite vencida`, v: 100 + 40 * n }] : []; S.maior('maxNoites', n);
      if (n === 9) return { titulo: 'Amanheceu!', texto: 'Nove noites, e quem ficou com medo foi a assombração.', fim: true, taca: nova, extra };
      c.noite = n; return { titulo: 'O galo cantou', texto: `Vem aí a ${n + 1}ª noite: ${NOITES[n].nome}.`, extra };
    },
    estado: () => (S.conta('maxNoites') >= 9 ? 'Nove noites vencidas' : `${S.conta('maxNoites') + 1}ª noite`),
  };

  /* ------------------------------------------------------------- encantaria --- */
  const PROVAS = [
    { nome: 'O reflexo', txt: 'Vença você mesmo no espelho d’água.' },
    { nome: 'Mão vazia', txt: 'Vença sem poder contra quem tem poder em dobro.' },
    { nome: 'O encantado', txt: 'Vença a sua versão encantada por 2 gols de diferença.' },
  ];
  M.encanto = {
    id: 'encanto', nome: 'Encantaria', cor: '#4FB3BF', txt: 'Três provas para despertar cada personagem.', PROVAS,
    regras: ['Cada personagem tem três provas, na ordem.', 'Quem passa ganha a versão encantada: +1 em tudo, barra de poder 15% mais rápida e golpe mais forte.'],
    nova: (char) => ({ modo: 'encanto', char: comPoder(char) }),
    proxima(c) {
      c.char = comPoder(c.char);
      const n = Math.min(2, S.d.enc[c.char] || 0), eu = S.jogador(c.char), prox = IDS[(IDS.indexOf(c.char) + 5) % IDS.length], t = n === 1 ? { c: prox, e: 0 } : { c: c.char, e: n === 2 ? 1 : 0 };
      if (n === 1) eu.semPoder = true;
      return { rival: t, titulo: `${n + 1}ª prova: ${PROVAS[n].nome}`, mult: 1.2, nota: PROVAS[n].txt, cfg: cfg('encanto', eu, cpu(t, [0.48, 0.52, 0.66][n], n, n === 1 ? { dobro: true } : {}), { exigeVencedor: n !== 2, arena: n === 0 ? 'rio' : CASA[t.c], subtitulo: `Encantaria, ${n + 1}ª prova` }) };
    },
    aplica(c, m) {
      const n = S.d.enc[c.char] || 0, dif = m.score[0] - m.score[1];
      if (n >= 3) return { titulo: venceu(m) ? 'Continua encantado' : 'Jogo perdido', texto: 'Este personagem já despertou.', fim: true };
      if (!venceu(m) || (n === 2 && dif < 2)) return { titulo: n === 2 && venceu(m) ? 'Faltou um gol' : 'Prova não vencida', texto: n === 2 ? 'A última prova pede 2 gols de diferença.' : 'O encanto continua dormindo. Tente de novo.' };
      S.d.enc[c.char] = n + 1; if (n < 2) return { titulo: `${n + 1}ª prova vencida`, texto: `A próxima: ${PROVAS[n + 1].txt}`, extra: [{ txt: 'Prova vencida', v: 120 + 60 * n }] };
      S.d.usaEnc[c.char] = true; S.soma('encantados'); return { titulo: 'Despertou!', texto: `${PJ.nomeDe(c.char, 1)} entrou para o elenco.`, fim: true, taca: true, despertou: c.char, extra: [{ txt: 'Personagem despertado', v: 400 }] };
    },
    estado: () => `${PJ.CHARS.filter((x) => S.encantado(x.id)).length} de 12 despertos`,
  };

  /* ------------------------------------------- amistoso, dois jogadores, treino --- */
  const naBola = (c) => !!c.semPoder || !PJ.CHAR[c.char].poder || !PJ.CHAR[c.rival].poder; // ninguém usa poder
  const avulso = (c, sem, nm) => Object.assign({ arena: c.arena || casaDe(c.rival), semPoder: sem }, c.regra === 'briga' ? { hp: true, golDano: 16 } : null, sem ? { subtitulo: `${nm} sem poder` } : null);
  M.amistoso = {
    id: 'amistoso', nome: 'Amistoso', cor: '#7FBF5A', txt: 'Escolha rival, campo e dureza.',
    regras: ['Um jogo avulso contra a CPU.', 'Com ou sem poder. Gente de time joga sempre sem.', 'Quanto mais duro o rival, mais contos.'],
    nova: (char, o) => Object.assign({ modo: 'amistoso', char, rival: 'rendeira', arena: 'maracana', nivel: S.d.ajustes.nivel, regra: 'normal', semPoder: false }, o),
    proxima(c) {
      const n = nivelDe(c), sem = naBola(c), t = { c: c.rival, e: n.id === 'bruto' && !sem ? 1 : 0 };
      return { rival: t, titulo: `Amistoso ${n.nome.toLowerCase()}`, mult: n.mult, cfg: cfg('amistoso', S.jogador(c.char, c.semPoder ? { pet: null } : null), cpu(t, n.lvl, PJ.NIVEIS.indexOf(n)), avulso(c, sem, 'Amistoso')) };
    },
    aplica: (c, m) => ({ titulo: venceu(m) ? 'Vitória' : 'Derrota', texto: '', fim: true, denovo: true }),
    estado: () => 'Contra a CPU',
  };
  M.dois = {
    id: 'dois', nome: 'Dois jogadores', cor: '#F28FA6', txt: 'No mesmo teclado ou com dois controles.',
    regras: [],
    nova: (char, o) => Object.assign({ modo: 'dois', char, rival: 'saci', arena: 'maracana', regra: 'normal', semPoder: false }, o),
    proxima: (c) => ({ rival: { c: c.rival, e: 0 }, titulo: 'Dois jogadores', mult: 0, cfg: cfg('dois', S.jogador(c.char, { pet: null }), S.jogador(c.rival, { pet: null }), avulso(c, naBola(c), 'Dois jogadores')) }),
    aplica: (c, m) => ({ titulo: m.result.vencedor === 0 ? 'Jogador 1 venceu' : 'Jogador 2 venceu', texto: '', fim: true, denovo: true, local: true }),
    estado: () => 'Mesma tela',
  };
  M.treino = {
    id: 'treino', nome: 'Treino', cor: '#D9C49A', txt: 'Os seis comandos e o contra-ataque, em dois minutos.',
    regras: ['Oito lições curtas na oficina.', 'Pode errar à vontade: ninguém marca ponto.'],
    nova: (char) => ({ modo: 'treino', char: comPoder(char) }),
    proxima(c) { c.char = comPoder(c.char); return { rival: { c: 'mandacaru', e: 0 }, titulo: 'Treino', mult: 0, cfg: cfg('treino', S.jogador(c.char, { pet: null }), { char: 'mandacaru', cpu: false, itens: [] }, { arena: 'oficina', treino: true, semRelogio: true, exigeVencedor: false, subtitulo: 'Treino na oficina' }) }; },
    aplica: () => ({ titulo: 'Treino feito', texto: '', fim: true }),
    estado: () => (S.d.vistos.treino ? 'Feito' : 'Comece por aqui'),
  };

  M.ordem = ['raiz', 'taca', 'arcade', 'torneio', 'copa', 'liga', 'sobrevive', 'briga', 'noites', 'encanto', 'amistoso', 'treino'];
  M.util = { CASA, FASES, ordena, rodadas, minha, outro, ganhador, forca, cpu, cfg, casaDe, elencoDe, classico };
  PJ.Modos = M;
})(globalThis.PJ);
