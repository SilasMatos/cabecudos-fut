/* ============================================================================
 * Bichos e objetos: mascotes, bola, perigos da Assombração e troféus.
 * Mesma técnica dos retratos; cada função devolve um canvas pronto.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const Wd = PJ.Wood, { TINTA, PAPEL, Print, forma: F, elipse: E, ret, reta, goiva } = Wd, { flor, chama } = PJ.Portraits;
  const BX = { w: 120, h: 110, ox: 58, oy: 92 }; // mascotes: pés em y = 0

  const olhinho = (g, x, y, r) => { g.peca(E(x, y, r, r * 1.05, { tremor: 0.15 }), PAPEL, 2); g.ink(E(x + r * 0.3, y, r * 0.5, r * 0.6, { tremor: 0.1 })); };
  const pata = (g, x, cor, h) => { g.corpo(reta([[x - 4, -(h || 18)], [x + 4, -(h || 18)], [x + 5, 0], [x - 5, 0]]), cor, 2.6, 0.6); };

  const PETS = {
    bode(g) {
      for (const x of [-22, -10, 12, 22]) pata(g, x, '#E9DFCB');
      g.corpo(F([[-34, -30], [-24, -46], [6, -48], [28, -40], [30, -22], [8, -14], [-24, -14]]), '#E9DFCB', 3.4);
      g.borda(F([[-34, -30], [-24, -46], [6, -48], [28, -40], [30, -22], [8, -14], [-24, -14]]), { de: 80, ate: 230, n: 9, len: 13, w: 4 });
      g.corpo(F([[-34, -38], [-48, -48, 1], [-40, -32]]), '#E9DFCB', 2.6);
      g.corpo(F([[20, -44], [22, -64], [36, -72], [50, -62], [56, -50], [44, -44], [34, -36]]), '#E9DFCB', 3.4);
      for (const d of [0, 9]) g.corpo(F([[26 + d, -68], [18 + d, -82], [4 + d, -86, 1], [16 + d, -74], [30 + d, -62]]), '#8A5A34', 2.6, 0.6);
      g.corpo(F([[42, -42], [50, -44], [48, -28, 1]]), '#8A5A34', 2.4, 0.4); olhinho(g, 40, -60, 4.6); g.t(34, -68, 46, -64, 3.6); g.t(50, -50, 54, -50, 2.4); g.corpo(F([[22, -62], [10, -58, 1], [22, -54]]), '#E9DFCB', 2.2, 0.4);
    },
    guine(g) {
      for (const x of [-4, 8]) { g.t(x, -18, x, 0, 3.4, 0, 0.2); g.t(x, -1, x + 9, 0, 2.6); g.t(x, -1, x - 6, 0, 2.6); }
      const c = F([[-40, -40], [-24, -56], [4, -56], [26, -42], [24, -22], [0, -13], [-26, -18]]); g.corpo(c, '#4A5570', 3.4);
      for (const [x, y] of [[-26, -38], [-16, -48], [-14, -30], [-4, -40], [6, -50], [8, -28], [16, -38], [-24, -26], [-2, -22], [-34, -42]]) { g.cut(E(x, y, 2.6, 2.6, { tremor: 0 })); g.fill(E(x, y, 2.6, 2.6, { tremor: 0 }), PAPEL); }
      g.corpo(F([[16, -46], [18, -66], [28, -76], [40, -70], [38, -56], [28, -44]]), '#8FB3D9', 3); g.corpo(reta([[38, -70], [52, -64], [38, -61]]), '#F7C23E', 2.4, 0.4); g.corpo(F([[24, -76], [28, -90, 1], [34, -76]]), '#D8362F', 2.4, 0.4); g.corpo(E(38, -56, 3.6, 5.4), '#D8362F', 2, 0.3); olhinho(g, 31, -68, 4);
    },
    tatu(g) {
      for (const x of [-16, -4, 12, 22]) pata(g, x, '#C99A6B', 12);
      const c = F([[-38, -10, 1], [-34, -32], [-14, -48], [10, -48], [28, -34], [32, -10, 1]]); g.corpo(c, '#B98552', 3.6);
      for (const x of [-22, -12, -2, 8, 18]) g.t(x, -12, x + 2, -46 + Math.abs(x) * 0.4, 3, 3); for (const y of [-20, -30]) for (let x = -30; x < 28; x += 9) g.t(x, y, x + 5, y, 1.8);
      g.corpo(F([[26, -26], [40, -30], [56, -16], [46, -9], [28, -10]]), '#C99A6B', 3); g.corpo(F([[28, -28], [26, -42], [36, -44], [38, -30]]), '#C99A6B', 2.4, 0.4); olhinho(g, 40, -21, 3.8); g.ink(E(55, -16, 2.4, 2)); g.corpo(F([[-36, -14], [-54, -6, 1], [-36, -6]]), '#C99A6B', 2.6, 0.4);
    },
    jegue(g) {
      for (const x of [-24, -12, 10, 20]) pata(g, x, '#8C8078', 24);
      const c = F([[-36, -36], [-28, -54], [6, -56], [26, -48], [28, -28], [6, -20], [-26, -20]]); g.corpo(c, '#A0938A', 3.6); g.borda(c, { de: 80, ate: 230, n: 9, len: 14, w: 4.2 });
      const cg = F([[-20, -60], [10, -62], [14, -34], [-22, -32]]); g.corpo(cg, '#D8362F', 3); for (const y of [-52, -42]) g.t(-20, y, 12, y - 1, 2.4);
      g.corpo(F([[18, -52], [20, -78], [34, -86], [52, -74], [60, -60], [52, -52], [38, -52], [32, -42]]), '#A0938A', 3.4); g.fill(E(53, -62, 7, 6), '#EADFD2'); g.t(47, -56, 60, -58, 2.4);
      for (const d of [0, 11]) g.corpo(F([[22 + d, -82], [16 + d, -104], [24 + d, -108, 1], [32 + d, -86]]), '#A0938A', 2.8, 0.6); olhinho(g, 40, -72, 5); g.t(33, -78, 47, -77, 3.4); g.t(-36, -46, -48, -26, 4, -4);
    },
    vagalume(g) {
      const luz = E(-10, -34, 20, 18); g.corpo(luz, '#FFF07A', 3); for (let i = 0; i < 9; i++) { const a = 1.6 + i * 0.36; g.t(-10 + Math.cos(a) * 24, -34 + Math.sin(a) * 22, -10 + Math.cos(a) * 34, -34 + Math.sin(a) * 31, 3); }
      for (const [a, b] of [[-26, -78], [4, -84]]) { const w = F([[4, -44, 1], [a, b + 12], [a + 14, b], [16, -52]]); g.corpo(w, '#DDF1F5', 2.8, 0.5); g.t(8, -50, a + 10, b + 10, 1.8); }
      g.corpo(F([[-2, -48], [18, -50], [22, -34], [4, -26]]), '#5B3524', 3); g.corpo(E(28, -44, 13, 12), '#7A4A2E', 3); olhinho(g, 32, -46, 5); for (const d of [0, 8]) g.t(28 + d, -56, 36 + d, -72, 2.4, 3);
    },
    beijaflor(g) {
      const as = F([[-4, -46, 1], [-30, -72], [-42, -92, 1], [-8, -82], [10, -52]]); g.corpo(as, '#3BA9A0', 3); for (const k of [0, 1, 2]) g.t(-2 - k * 4, -50 - k * 3, -30 - k * 3, -80 + k * 6, 2);
      g.corpo(F([[-14, -34], [-44, -20, 1], [-32, -30], [-50, -34, 1], [-18, -44]]), '#1F6F74', 3); const c = F([[-20, -40], [-4, -54], [18, -56], [24, -44], [10, -28], [-10, -28]]); g.corpo(c, '#3FBF8A', 3.4); g.fill(F([[4, -34], [20, -44], [22, -36], [10, -28]]), '#F25C78');
      g.corpo(E(24, -58, 12, 11), '#3FBF8A', 3); g.t(34, -58, 62, -52, 4.4, 1, 0.1); olhinho(g, 27, -60, 4.4);
    },
  };

  /* Enfeite de evolução: lenço no 2º estágio, estrela no 3º */
  function enfeite(g, id, n) {
    if (n < 1) return;
    const p = { bode: [30, -46], guine: [22, -46], tatu: [28, -18], jegue: [26, -50], vagalume: [18, -34], beijaflor: [16, -48] }[id];
    g.corpo(F([[p[0] - 10, p[1] - 4], [p[0] + 9, p[1] - 6], [p[0] + 2, p[1] + 13, 1]]), n > 1 ? '#F7C23E' : '#D8362F', 2.4, 0.4);
    if (n > 1) { const s = PJ.Portraits.estrela(p[0], p[1] + 2, 5); g.ink(s); }
  }

  function pet(id, n, esc) { const g = new Print(BX.w, BX.h, esc, { ox: BX.ox, oy: BX.oy, seed: 5 }); PETS[id](g); enfeite(g, id, n); return g.finish({ halo: PAPEL, haloW: 2 }); }

  function bola(esc) {
    const g = new Print(60, 60, esc, { ox: 30, oy: 30, seed: 4 }), c = E(0, 0, 21.5, 21.5, { n: 26, tremor: 0.35 });
    g.corpo(c, PAPEL, 3.6, 1);
    const p = reta(Array.from({ length: 5 }, (_, i) => [Math.cos(i * 1.2566 - 1.57) * 8.4, Math.sin(i * 1.2566 - 1.57) * 8.4]), { tremor: 0.2 }); g.ink(p);
    g.dentro(c, () => { for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; g.t(Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a) * 17, Math.sin(a) * 17, 2.8, 0, 0.3); const q = reta([[Math.cos(a - 0.36) * 23, Math.sin(a - 0.36) * 23], [Math.cos(a) * 15.5, Math.sin(a) * 15.5], [Math.cos(a + 0.36) * 23, Math.sin(a + 0.36) * 23]], { tremor: 0.1 }); g.ink(q); } });
    return g.finish({ halo: PAPEL, haloW: 2, sal: 0.01 });
  }

  function morcego(q, esc) {
    const g = new Print(100, 70, esc, { ox: 50, oy: 36, seed: 6 }), y = q ? -20 : 16;
    for (const d of [-1, 1]) { const a = F([[d * 6, -6], [d * 24, y - 4], [d * 44, y, 1], [d * 36, y * 0.4 + 6], [d * 30, y * 0.5 + 12, 1], [d * 20, 8], [d * 14, 13, 1], [d * 6, 8]]); g.corpo(a, '#4A2E57', 3, 0.6); }
    g.corpo(E(0, 0, 11, 13), '#4A2E57', 3); for (const d of [-1, 1]) { g.corpo(reta([[d * 3, -11], [d * 9, -22], [d * 10, -8]]), '#4A2E57', 2.4, 0.3); g.fill(E(d * 4, -2, 2.8, 3), '#FFE14A'); g.cut(E(d * 4, -2, 2.8, 3)); }
    g.cut(reta([[-4, 6], [-1, 6], [-2.5, 11]])); g.cut(reta([[1, 6], [4, 6], [2.5, 11]])); g.fill(E(0, 7, 6, 5), PAPEL);
    return g.finish({ halo: PAPEL, haloW: 2 });
  }

  function fatuo(esc) {
    const g = new Print(80, 100, esc, { ox: 40, oy: 62, seed: 8 });
    chama(g, [[-22, 14], [-28, -8], [-16, -26], [-20, -48, 1], [-2, -36], [8, -58, 1], [14, -32], [26, -14], [24, 12], [0, 28]], '#7FE3E8', 3.6); chama(g, [[-13, 12], [-15, -6], [-4, -22], [2, -34, 1], [8, -18], [15, -4], [12, 12], [0, 19]], '#E9FFFB', 2);
    for (const d of [-1, 1]) g.ink(E(d * 6, -2, 3.4, 5)); g.ink(E(0, 9, 4, 5));
    return g.finish({ halo: PAPEL, haloW: 1.6 });
  }

  /* Taça de campeão; no menu, na tabela e no resultado */
  function taca(esc, cor) {
    const g = new Print(120, 140, esc, { ox: 60, oy: 70, seed: 12 }), c = cor || '#F7C23E';
    for (const d of [-1, 1]) { const a = F([[d * 28, -44], [d * 54, -46], [d * 50, -14], [d * 24, -4], [d * 26, -12], [d * 40, -20], [d * 42, -36], [d * 28, -34]]); g.corpo(a, c, 3.6); }
    const b = F([[-34, -56, 1], [34, -56, 1], [30, -14], [10, 12], [-10, 12], [-30, -14]]); g.corpo(b, c, 4.2, 2); g.borda(b, { de: 110, ate: 220, n: 8, len: 20, w: 5 }); g.fill(goiva(18, -50, 14, -12, 6, -3), PAPEL);
    const s = PJ.Portraits.estrela(0, -30, 13); g.peca(s, PAPEL, 3); g.corpo(ret(-7, 10, 14, 20), c, 3.4); g.corpo(ret(-28, 28, 56, 14), '#7A4326', 3.8); g.corpo(ret(-36, 42, 72, 12), '#7A4326', 3.8); g.corpo(F([[-38, -62, 1], [38, -62, 1], [36, -52, 1], [-36, -52, 1]]), c, 3.4);
    return g.finish({ halo: PAPEL, haloW: 2.4 });
  }

  /* Moeda "conto" */
  function conto(esc) {
    const g = new Print(48, 48, esc, { ox: 24, oy: 24, seed: 2 }), a = E(0, 0, 18, 18, { n: 22 }); g.corpo(a, '#F7C23E', 3.2, 1.2); g.line(E(0, 0, 12.5, 12.5, { n: 18 }), 2);
    g.t(5, -6, -5, -5, 4, -4); g.t(-5, -5, -5, 6, 4, -4); g.t(-5, 6, 6, 5, 4, -3);
    return g.finish({ halo: PAPEL, haloW: 1.4 });
  }

  PJ.Critters = { pet, bola, morcego, fatuo, taca, conto, BX };
})(globalThis.PJ);
