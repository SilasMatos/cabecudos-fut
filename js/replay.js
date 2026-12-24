/* ============================================================================
 * Repeteco — gravação e replay (documento, seção 12).
 *
 * A fita guarda 30 fotografias por segundo da partida (Match.pack) e os
 * eventos. Quando sai gol, recorta os últimos segundos. Para exibir, uma
 * partida de mentira recebe as fotografias e o mesmo renderizador a desenha.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const Mt = PJ.Match, { clamp } = PJ.U;
  const CADA = 4, ANTES = 276, DEPOIS = 66, MAX = 120; // em passos de 1/120 s
  const VALE = new Set(['chute', 'toque', 'quique', 'trave', 'pulo', 'pouso', 'arranque', 'canelada', 'tonto', 'lanca', 'dispara', 'contra', 'acertou', 'gol', 'mergulha', 'emerge', 'quebra', 'renda', 'transforma', 'engole', 'pet', 'ovo', 'raio', 'tremor', 'espeto', 'porteira', 'espirro', 'rede', 'vira', 'suga', 'pisao', 'espanta', 'perigo']);

  /* Guarda do elenco em campo o que o desenho precisa */
  const base = (m) => ({ cfg: m.cfg, arena: m.arena, surv: !!m.surv, players: m.players.map((p) => Object.assign({}, p, { fx: Object.assign({}, p.fx), inp: null, prev: null, ai: null })) });

  function sombra(b) {
    return {
      cfg: b.cfg, arena: b.arena, rng: null, t: 0, tick: 0, phase: 'play', pt: 0, travado: false, hitstop: 0, clock: 60, sudden: false, suddenT: 0, score: [0, 0], vento: 0,
      players: b.players.map((p) => Object.assign({}, p, { fx: Object.assign({}, p.fx) })), ball: PJ.Ball.create(), props: [], pets: [], hazards: [], events: [], stats: [{}, {}], maiorRali: 0,
      gol: null, aviso: null, result: null, acabou: false, surv: b.surv ? {} : null, ev() {},
    };
  }

  class Fita {
    constructor() { this.n = 0; this.fotos = []; this.evs = []; this.gols = []; this.golN = 0; this.pronto = null; }
    /* Chamado depois de cada passo, antes de esvaziar m.events */
    passo(m) {
      this.n++;
      if (m.phase === 'saida' || m.phase === 'aviso' || m.phase === 'intro') { this.fotos.length = 0; this.evs.length = 0; this.golN = 0; return; }
      for (const e of m.events) { if (VALE.has(e.e)) this.evs.push({ n: this.n, e: Object.assign({}, e) }); if (e.e === 'gol') { this.golN = this.n; this.info = e; } }
      if (this.n % CADA === 0) { this.fotos.push({ n: this.n, s: Mt.pack(m) }); if (this.fotos.length > MAX) this.fotos.shift(); }
      if (this.golN && this.n === this.golN + DEPOIS) {
        const de = this.golN - ANTES, fotos = this.fotos.filter((f) => f.n >= de), evs = this.evs.filter((x) => x.n >= de);
        this.pronto = fotos.length > 8 ? { base: base(m), fotos, evs, gol: this.golN, info: this.info } : null; if (this.pronto) this.gols.push(this.pronto); this.golN = 0;
      }
      if (this.evs.length > 600) this.evs.splice(0, 200);
    }
  }

  class Repeteco {
    constructor(corte) { this.c = corte; this.m = sombra(corte.base); this.t = corte.fotos[0].n; this.i = 0; this.ie = 0; this.fim = false; this.novos = []; this.passo(0); }
    /* Corre normal até perto do gol e aí vai em câmera lenta */
    passo(dt) {
      const F = this.c.fotos, falta = (this.c.gol - this.t) / 120, vel = falta > 0.62 ? 1.1 : falta > -0.3 ? 0.42 : 0.8; this.t += dt * 120 * vel; this.novos.length = 0;
      while (this.i < F.length - 2 && F[this.i + 1].n <= this.t) this.i++;
      const A = F[this.i], B = F[this.i + 1]; Mt.unpack(this.m, A.s, B.s, clamp((this.t - A.n) / (B.n - A.n), 0, 1)); this.m.clock = Math.max(9, this.m.clock);
      const E = this.c.evs; while (this.ie < E.length && E[this.ie].n <= this.t) this.novos.push(E[this.ie++].e);
      if (this.t >= F[F.length - 1].n) this.fim = true; return this.novos;
    }
  }

  /* Gol que merece ser visto de novo mesmo com o repeteco em "só os bonitos" */
  const bonito = (g, m) => !g.contra && (g.como === 'poder' || g.como === 'contra' || g.longe || g.rali > 1 || m.sudden || (!m.cfg.semRelogio && g.relogio < 3));

  PJ.Replay = { Fita, Repeteco, sombra, base, bonito };
})(globalThis.PJ);
