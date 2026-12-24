/* ============================================================================
 * Peleja dos Cabeçudos — núcleo
 * Utilidades compartilhadas. Este arquivo e todos os da simulação (physics,
 * player, ball, abilities, hazards, pets, ai, match) não tocam em DOM: rodam
 * também no Node, o que permite testar o jogo sem navegador.
 * ========================================================================== */
(function (root) {
  'use strict';
  const PJ = root.PJ = root.PJ || {};
  PJ.VERSION = '1.0.0';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const approach = (v, alvo, passo) => (v < alvo ? Math.min(v + passo, alvo) : Math.max(v - passo, alvo));

  PJ.U = {
    TAU, clamp, lerp, approach,
    sign: (v) => (v < 0 ? -1 : 1),
    hypot: (x, y) => Math.sqrt(x * x + y * y),
    ease: {
      outCubic: (t) => 1 - Math.pow(1 - t, 3),
      inCubic: (t) => t * t * t,
      inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
      outBack: (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
      outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
    },
    /* Escapa texto antes de entrar em HTML (nomes que vêm da rede, por exemplo). */
    esc: (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  };

  /* Gerador pseudoaleatório com semente (mulberry32): a mesma semente repete a
   * mesma partida, o que ajuda nos testes e deixa o estado serializável. */
  PJ.RNG = class {
    constructor(seed) { this.s = (seed >>> 0) || 1; }
    next() {
      let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(a, b) { return a + (b - a) * this.next(); }
    int(a, b) { return Math.floor(this.range(a, b + 1)); }
    chance(p) { return this.next() < p; }
    pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    }
  };

  /* Barramento de eventos simples, usado entre motor, telas e áudio. */
  PJ.Bus = class {
    constructor() { this.m = new Map(); }
    on(t, f) { if (!this.m.has(t)) this.m.set(t, new Set()); this.m.get(t).add(f); return () => this.m.get(t).delete(f); }
    emit(t, d) { const s = this.m.get(t); if (s) for (const f of [...s]) f(d); }
  };

  /* Medidas do mundo, em unidades de jogo (a tela só escala isto). */
  PJ.WORLD = {
    W: 1280, H: 720,
    G: 600,        // altura (y) do chão
    GW: 92,        // profundidade do gol
    GH: 200,       // altura do travessão em relação ao chão
    BAR: 7,        // raio do travessão
    ROOF: 18,      // desnível do teto do gol, para a bola escorrer para o campo
    CEIL: -190,    // teto invisível, acima da tela
  };
  PJ.DT = 1 / 120; // passo fixo da simulação
})(typeof globalThis !== 'undefined' ? globalThis : this);
