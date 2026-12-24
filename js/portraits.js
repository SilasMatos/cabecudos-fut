/* ============================================================================
 * Retratos — o elenco entalhado.
 *
 * Cada personagem tem quatro peças: cabeça (com quatro expressões), tronco,
 * pé e, se quiser, chapéu próprio. Todos olham para a direita; quem joga do
 * outro lado é espelhado. Unidade: a cabeça tem raio 50 em volta de (0, 0).
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const Wd = PJ.Wood, { TINTA, PAPEL, Print, forma: F, elipse: E, ret, reta, goiva } = Wd;

  /* Expressões: olho + boca */
  const EXPR = {
    normal: { o: 'aberto', b: 'normal' },
    pisca: { o: 'fechado', b: 'normal' },
    grito: { o: 'bravo', b: 'grito' },
    dor: { o: 'x', b: 'dor' },
  };

  /* --- peças de rosto ------------------------------------------------------- */

  function olho(g, x, y, w, h, e, o) {
    o = o || {};
    if (e.o === 'x') { const k = Math.max(w, h) * 0.85; g.t(x - k, y - k, x + k, y + k, 5.4); g.t(x - k, y + k, x + k, y - k, 5.4); return; }
    if (e.o === 'fechado') { g.t(x - w * 1.15, y - h * 0.1, x + w * 1.15, y - h * 0.1, h * 0.55, h * 0.75); return; }
    const f = F([[x - w, y + h * 0.1, 1], [x - w * 0.35, y - h * 0.95], [x + w * 0.45, y - h * 0.9], [x + w, y, 1], [x + w * 0.35, y + h * 0.85], [x - w * 0.45, y + h * 0.8]], { passo: 4, tremor: 0.25 });
    g.peca(f, o.branco || PAPEL, 2.4);
    g.dentro(f, () => {
      const px = x + w * (o.px == null ? 0.28 : o.px);
      if (o.iris) { g.fill(E(px, y, h * 0.8, h * 0.85, { tremor: 0.2 }), o.iris); g.line(E(px, y, h * 0.8, h * 0.85, { tremor: 0.2 }), 1.4); }
      g.ink(o.fenda ? E(px, y, h * 0.26, h * 0.92, { tremor: 0.1 }) : E(px, y, h * (o.pup || 0.56), h * (o.pup || 0.62), { tremor: 0.15 }));
      g.cut(E(px - h * 0.18, y - h * 0.26, h * 0.17, h * 0.17, { tremor: 0 }));
      if (e.o === 'bravo') g.ink(reta([[x - w * 1.4, y - h * 1.6], [x + w * 1.4, y - h * 1.6], [x + w * 1.3, y - h * 0.02], [x - w * 1.3, y - h * 0.75]]));
      if (o.palpebra) { const p = ret(x - w * 1.4, y - h * 1.4, w * 2.8, h * (0.85 + o.palpebra), {}); g.fill(p, o.corPalpebra || o.pele); g.k.save(); g.cut(p); g.k.restore(); g.t(x - w * 1.2, y - h * (0.55 - o.palpebra), x + w * 1.2, y - h * (0.6 - o.palpebra), h * 0.42, -1); }
    });
    g.t(x - w * 1.2, y + h * 0.05, x + w * 1.15, y - h * 0.15, h * 0.62, -h * 1.05);
    if (o.cilio) for (const k of [-0.9, -0.3, 0.4]) g.t(x + w * k, y - h * 0.8, x + w * (k * 1.5) - 1, y - h * 1.75, 2.4, 0, 0.2);
  }

  function sobrancelha(g, x, y, w, esp, e) {
    const b = e.o === 'bravo', d = e.o === 'x';
    g.t(x - w, y + (b ? -esp * 0.9 : d ? esp : 0.6), x + w, y + (b ? esp * 1.1 : d ? -esp : 0), esp, b ? 1 : -w * 0.34, 0.4);
  }

  function boca(g, x, y, w, e, o) {
    o = o || {};
    if (e.b === 'grito') {
      const h = o.h || w * 0.78, f = F([[x - w * 0.9, y - h * 0.35], [x, y - h * 0.5], [x + w, y - h * 0.5], [x + w * 0.85, y + h * 0.35], [x + w * 0.1, y + h * 0.75], [x - w * 0.7, y + h * 0.3]], { passo: 4, tremor: 0.35 });
      g.peca(f, o.dentro || '#7A1420', 3.2);
      g.dentro(f, () => {
        const dn = F([[x - w, y - h * 0.62, 1], [x + w * 1.1, y - h * 0.7, 1], [x + w * 1.1, y - h * 0.2, 1], [x - w, y - h * 0.08, 1]]);
        g.fill(dn, o.dente || PAPEL); g.line(dn, 2);
        for (let i = -2; i <= 3; i++) g.t(x + (i * w) / 3, y - h * 0.62, x + (i * w) / 3, y - h * 0.16, 1.7);
        const lg = E(x + w * 0.1, y + h * 0.62, w * 0.55, h * 0.34, { tremor: 0.3 }); g.peca(lg, o.lingua || '#E8584F', 1.6);
      });
      return;
    }
    if (e.b === 'dor') { // dentes cerrados numa careta torta
      const h = w * 0.46, f = F([[x - w, y - h * 0.5, 1], [x - w * 0.35, y - h * 0.15], [x + w * 0.3, y - h * 0.85], [x + w, y - h * 0.4, 1], [x + w * 0.95, y + h * 0.6], [x + w * 0.3, y + h * 0.35], [x - w * 0.4, y + h * 1.05], [x - w, y + h * 0.6]], { passo: 4, tremor: 0.3 });
      g.peca(f, o.dente || PAPEL, 3.2); g.dentro(f, () => { for (let i = -3; i <= 3; i++) g.t(x + (i * w) / 3.6, y - h, x + (i * w) / 3.6, y + h * 1.2, 1.7); g.t(x - w, y + h * 0.05, x + w, y - h * 0.05, 2, h * 0.3); }); return;
    }
    if (o.riso) {
      const f = F([[x - w, y - w * 0.14, 1], [x, y + w * 0.02], [x + w, y - w * 0.28, 1], [x + w * 0.45, y + w * 0.42], [x - w * 0.4, y + w * 0.4]], { passo: 4, tremor: 0.25 });
      g.peca(f, o.dente || PAPEL, 2.8);
      g.dentro(f, () => { for (let i = -3; i <= 3; i++) g.t(x + (i * w) / 3.4, y - w * 0.3, x + (i * w) / 3.4, y + w * 0.5, 1.5); });
    } else g.t(x - w, y, x + w, y - w * 0.16, 4.2, w * (o.curva == null ? 0.26 : o.curva));
  }

  const flor = (g, x, y, r, cor, miolo) => {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 - 1.2, p = E(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.55, r * 0.42, { rot: a, tremor: 0.3 }); g.peca(p, cor, 2.2); }
    const m = E(x, y, r * 0.3, r * 0.3, { tremor: 0.2 }); g.peca(m, miolo || '#F7C23E', 1.8);
  };

  const estrela = (x, y, r, n, q) => { const p = []; n = n || 5; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.283 - 1.571, k = i % 2 ? r * (q || 0.42) : r; p.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); } return reta(p, { passo: 30, tremor: 0.2 }); };

  /* Labareda: base larga com pontas; pts já na ordem do contorno */
  const chama = (g, pts, cor, w) => { const f = F(pts, { passo: 5, tremor: 0.5 }); g.cut(f).fill(f, cor); if (w !== 0) g.contorno(f, w || 3.4, 1); return f; };

  /* ------------------------------------------------------------------ elenco -- */
  const R = {};

  R.vaqueiro = {
    pele: '#C67C46',
    cabeca(g, e) {
      const orelha = E(-37, 8, 8, 12); g.corpo(orelha, this.pele, 3); g.t(-40, 4, -34, 12, 3, 2);
      const f = F([[-37, -16], [-37, 10], [-30, 32], [-10, 48], [14, 49], [33, 36], [41, 12], [39, -18], [0, -30]]);
      g.corpo(f, this.pele, 3.8);
      g.fill(goiva(22, 38, 37, 14, 7, -3), '#E3A268'); g.fill(goiva(-6, -10, 12, -14, 5, -2), '#E3A268');
      g.borda(f, { de: 95, ate: 205, n: 13, len: 19, w: 4.6, torce: 14 });
      for (let i = 0; i < 13; i++) g.t(-6 + i * 2.7, 41 + (i % 3) * 2.2, -5 + i * 2.7, 44 + (i % 3) * 2.2, 1.6);
      olho(g, 6, 0, 9.5, 7.2, e); olho(g, 31, -2, 8, 6.8, e, { px: 0.32 });
      sobrancelha(g, 5, -11, 12, 6, e); sobrancelha(g, 32, -13, 9, 5.4, e);
      const n = F([[19, -3], [27, 0], [40, 12], [39, 21], [28, 24], [17, 22], [14, 14]]); g.cut(n).fill(n, '#DB9159'); g.t(19, -4, 41, 14, 4.2, -6); g.t(41, 12, 28, 24, 4.2, -5); g.t(13, 19, 30, 24, 3.6, 4); g.ink(E(27, 20, 3, 2.2, { tremor: 0.1 }));
      if (e.b !== 'normal') boca(g, 20, 38, 11, e, { h: 13 });
      const b = F([[-4, 34, 1], [6, 25], [20, 23], [27, 26], [36, 22], [47, 26], [52, 34, 1], [40, 32], [27, 32], [12, 36]]); g.ink(b);
      for (const [a, c, d, i] of [[2, 32, 14, 27], [10, 33, 22, 27], [32, 30, 42, 26], [38, 31, 48, 31]]) g.g(a, c, d, i, 1.7);
      g.t(-35, 14, 2, 50, 3, 8); // barbicacho
    },
    chapeu(g) {
      const copa = F([[-44, -20, 1], [-43, -44], [-24, -64], [6, -69], [32, -58], [43, -36], [42, -20, 1]]);
      g.corpo(copa, '#DE9142', 3.8); g.borda(copa, { de: 140, ate: 250, n: 10, len: 20, w: 5, torce: 10 });
      g.fill(goiva(12, -62, 36, -36, 7, -6), '#F2B870');
      const aba = F([[-60, -22], [-38, -29], [0, -28], [38, -29], [58, -25], [62, -15], [40, -17], [0, -13], [-38, -14], [-60, -10]]);
      g.corpo(aba, '#B4602B', 3.8); for (let i = 0; i < 9; i++) g.t(-48 + i * 12, -20 + Math.abs(i - 4) * 0.4, -42 + i * 12, -20 + Math.abs(i - 4) * 0.4, 2.6);
      const s = estrela(-2, -44, 12); g.peca(s, '#FFE9B0', 2.8);
      g.t(-30, -36, -18, -52, 2.6, -2); g.t(20, -54, 30, -38, 2.6, -2);
    },
    tronco(g) {
      const f = F([[-20, -40], [20, -40], [23, -8], [17, 6], [-17, 6], [-23, -8]]); g.corpo(f, '#B4602B', 3.4);
      const c = F([[2, -40, 1], [17, -40, 1], [13, 4, 1], [6, 4, 1]]); g.peca(c, '#F5E2B8', 2.4);
      g.borda(f, { de: 110, ate: 240, n: 7, len: 11, w: 4 }); for (const y of [-30, -18, -6]) g.ink(E(10, y, 1.8, 1.8, { tremor: 0 }));
    },
    pe: { tipo: 'bota', cor: '#8A4A22' }, perna: '#5B3A22',
  };

  R.rendeira = {
    pele: '#8C5030',
    cabeca(g, e) {
      const coque = E(-16, -58, 22, 18); g.corpo(coque, '#EFE7D8', 3.6); g.borda(coque, { de: 100, ate: 280, n: 9, len: 13, w: 3.6, torce: 30 }); g.t(-26, -60, -4, -62, 2.4, 6); g.t(-24, -52, -6, -54, 2.2, 5);
      const cabelo = F([[-46, 2], [-46, -24], [-28, -46], [2, -52], [28, -44], [42, -24], [42, -8], [20, -22], [-12, -26], [-32, -8], [-36, 12]]);
      const f = F([[-36, -14], [-37, 12], [-28, 34], [-8, 47], [14, 48], [32, 35], [40, 12], [38, -16], [0, -34]]);
      const orelha = E(-37, 8, 7, 11); g.corpo(orelha, this.pele, 3);
      g.corpo(f, this.pele, 3.8);
      g.fill(goiva(24, 38, 37, 12, 7, -3), '#B97849'); g.fill(goiva(-22, 24, -8, 36, 5, 3), '#B97849');
      g.borda(f, { de: 95, ate: 190, n: 11, len: 16, w: 4.2, torce: 14 });
      g.corpo(cabelo, '#EFE7D8', 3.6);
      for (let i = 0; i < 8; i++) g.t(-40 + i * 9, -20 - Math.sin(i / 2.4) * 14, -34 + i * 9, -38 - Math.sin(i / 2.4) * 8, 2.4, 3);
      // renda na testa
      const faixa = F([[-45, -14], [-20, -34], [6, -37], [30, -30], [43, -14], [40, -8], [24, -20], [4, -26], [-18, -23], [-40, -5]]); g.peca(faixa, PAPEL, 2.8);
      for (let i = 0; i < 7; i++) { const t = i / 6, x = -36 + t * 72, y = -13 - Math.sin(t * 3.1) * 18; g.ink(E(x, y, 2.3, 2.6, { tremor: 0.1 })); }
      const br = E(-38, 25, 6.5, 8, { tremor: 0.2 }); g.risco(br, '#F7C23E', 4); g.line(br, 1.6);
      olho(g, 5, 3, 8, 6.4, e); olho(g, 31, 1, 7.4, 6, e, { px: 0.32 });
      for (const [x, y, r] of [[5, 3, 14.5], [31, 1, 13]]) g.line(E(x, y, r, r, { tremor: 0.2, n: 18 }), 3.2);
      g.t(-9, 2, -34, 0, 3); sobrancelha(g, 4, -15, 11, 4, e); sobrancelha(g, 32, -16, 9, 4, e);
      g.t(20, 8, 28, 22, 3.2, -5); g.t(16, 23, 29, 22, 3, 3);
      boca(g, 20, 34, 12, e, { riso: true, h: 12 });
      g.t(3, 26, 1, 34, 2, -2); g.t(-14, 6, -20, 1, 1.8); g.t(-13, 10, -20, 9, 1.8);
      flor(g, -36, -34, 14, '#E2354A');
    },
    tronco(g) {
      const f = F([[-18, -40], [18, -40], [25, 4], [22, 8], [-22, 8], [-25, 4]]); g.corpo(f, '#D8436F', 3.4);
      for (const [x, y] of [[-10, -22], [6, -14], [-14, -4], [12, -28], [2, -2], [16, -2]]) { g.fill(E(x, y, 3.4, 3.4, { tremor: 0.3 }), '#FFE1A6'); g.ink(E(x, y, 1.2, 1.2, { tremor: 0 })); }
      const gola = F([[-19, -41], [0, -36], [19, -41], [18, -30], [9, -33], [0, -28], [-9, -33], [-18, -30]]); g.peca(gola, PAPEL, 2.4);
      g.borda(f, { de: 110, ate: 230, n: 7, len: 10, w: 3.8 });
    },
    pe: { tipo: 'sandalia', cor: '#7A3B22' }, perna: '#8C5030',
  };

  R.saci = {
    pele: '#5E3828',
    cabeca(g, e) {
      const orelha = E(-36, 6, 8, 12); g.corpo(orelha, this.pele, 3); g.fill(goiva(-39, 0, -34, 10, 4, 2), '#94603F');
      const f = F([[-36, -18], [-37, 8], [-29, 30], [-8, 47], [14, 49], [32, 36], [40, 12], [39, -18], [0, -32]]);
      g.corpo(f, this.pele, 3.8);
      for (const [a, b, c, d, w, k] of [[22, 40, 37, 14, 8, -3], [-28, 12, -12, 38, 6, 5], [-10, -14, 16, -18, 6, -2], [-18, 18, -8, 26, 3.4, 2]]) g.fill(goiva(a, b, c, d, w, k), '#94603F');
      const br = E(-37, 21, 5, 6, { tremor: 0.2 }); g.risco(br, '#F7C23E', 3.4); g.line(br, 1.4);
      olho(g, 6, 0, 10, 8, e); olho(g, 32, -2, 8.4, 7.4, e, { px: 0.32 });
      sobrancelha(g, 4, -14, 12, 5.6, e); sobrancelha(g, 34, -16, 9, 5, e);
      g.fill(goiva(20, 4, 30, 18, 5, -3), '#94603F'); g.t(20, 4, 31, 19, 2.8, -6); g.t(15, 21, 32, 19, 3, 4);
      boca(g, 18, 32, 15, e, { riso: true, h: 15 });
      g.fill(goiva(4, 27, 2, 36, 3, -2), '#94603F');
    },
    chapeu(g) {
      const c = F([[-44, -16, 1], [-46, -38], [-40, -58], [-52, -66], [-70, -58], [-80, -40, 1], [-86, -66], [-66, -88], [-34, -90], [6, -78], [34, -54], [42, -20, 1]]);
      g.corpo(c, '#DA3527', 4); g.borda(c, { de: 200, ate: 330, n: 10, len: 20, w: 4.6, torce: -20, cx: -10, cy: -44 });
      g.fill(goiva(4, -70, 32, -40, 8, -7), '#F26A4F'); g.t(-40, -58, -14, -62, 4, 7); g.t(-38, -48, -8, -46, 3, 6);
      const barra = F([[-49, -12], [-28, -25], [2, -29], [30, -26], [46, -14], [43, -6], [26, -16], [2, -19], [-26, -14], [-46, -3]]);
      g.corpo(barra, '#B3241C', 3.6);
    },
    tronco(g) {
      const f = F([[-15, -40], [15, -40], [17, -16], [15, -8], [-15, -8], [-17, -16]]); g.corpo(f, this.pele, 3.4); g.fill(goiva(4, -36, 10, -16, 6, -2), '#94603F'); g.t(0, -26, 0, -16, 2);
      const s = F([[-18, -14], [18, -14], [19, 6], [8, 8], [-8, 8], [-19, 6]]); g.corpo(s, '#DA3527', 3.4); g.borda(s, { de: 100, ate: 220, n: 5, len: 9, w: 3.6 });
    },
    pe: { tipo: 'descalco', cor: '#5E3828' }, perna: '#5E3828', pernas: 1,
  };

  R.curupira = {
    pele: '#B06C38',
    cabeca(g, e) {
      const fogo = chama(g, [[-40, 34, 1], [-58, 18], [-54, -4], [-72, -22, 1], [-52, -26], [-60, -52, 1], [-38, -46], [-38, -78, 1], [-18, -58], [-4, -90, 1], [8, -60], [28, -80, 1], [30, -52], [52, -56, 1], [44, -32], [44, -10], [0, 0]], '#E2412B', 4);
      g.borda(fogo, { de: 150, ate: 285, n: 13, len: 22, w: 5, cx: -8, cy: -10 });
      chama(g, [[-30, 0], [-48, -20, 1], [-32, -24], [-34, -50, 1], [-16, -38], [-4, -66, 1], [6, -40], [24, -60, 1], [26, -34], [40, -34, 1], [36, -8]], '#F9A11B', 2.4);
      const orelha = F([[-30, -2], [-54, -14, 1], [-44, 8], [-32, 16]]); g.corpo(orelha, this.pele, 3);
      const f = F([[-35, -14], [-36, 10], [-28, 32], [-6, 47], [14, 48], [32, 35], [40, 12], [38, -14], [20, -26], [-14, -27]]);
      g.corpo(f, this.pele, 3.8);
      g.fill(goiva(24, 38, 37, 12, 7, -3), '#D6975C');
      g.borda(f, { de: 95, ate: 200, n: 11, len: 17, w: 4.4, torce: 14 });
      // pintura de folha
      for (const [a, b, c, d] of [[-24, 14, -8, 18], [-24, 21, -9, 24]]) g.fill(goiva(a, b, c, d, 5, 1), '#3E8E4B');
      g.t(-24, 14, -8, 18, 1.6); g.t(-24, 21, -9, 24, 1.6);
      olho(g, 6, -1, 9.6, 8, e, { iris: '#F9A11B', pup: 0.42 }); olho(g, 31, -3, 8, 7.4, e, { iris: '#F9A11B', pup: 0.42, px: 0.3 });
      sobrancelha(g, 4, -14, 12, 6.6, e); sobrancelha(g, 33, -16, 9, 6, e);
      g.t(18, 4, 30, 18, 3, -5); g.t(16, 20, 31, 18, 3, 3);
      boca(g, 18, 32, 15, e, { riso: true, dente: '#9CD05B', h: 14 });
    },
    tronco(g) {
      const f = F([[-15, -40], [15, -40], [17, -14], [-17, -14]]); g.corpo(f, this.pele, 3.4); g.borda(f, { de: 110, ate: 240, n: 6, len: 9, w: 3.8 });
      for (let i = 0; i < 6; i++) { const x = -18 + i * 7.2, p = F([[x - 5, -16], [x + 5, -16], [x + 6, 2], [x + 1, 12, 1], [x - 5, 2]]); g.peca(p, i % 2 ? '#4FA052' : '#2F7D3F', 2.6); g.t(x, -12, x + 1, 6, 1.6); }
    },
    pe: { tipo: 'descalco', cor: '#B06C38', virado: true }, perna: '#B06C38',
  };

  R.iara = {
    pele: '#C08052',
    cabeca(g, e) {
      const cab = F([[10, -50], [36, -40], [46, -16], [40, -2], [20, -26], [-10, -28], [-30, -8], [-34, 20], [-28, 44], [-40, 62], [-34, 78, 1], [-58, 72], [-70, 50], [-58, 28], [-64, 4], [-54, -26], [-28, -48]]);
      const orelha = E(-34, 8, 6, 9); g.corpo(orelha, this.pele, 3);
      const f = F([[-34, -14], [-35, 10], [-27, 32], [-6, 48], [12, 49], [30, 35], [38, 12], [37, -14], [18, -30], [-14, -30]]);
      g.corpo(f, this.pele, 3.8);
      g.fill(goiva(22, 38, 35, 12, 7, -3), '#E5AE7C'); g.borda(f, { de: 95, ate: 185, n: 10, len: 13, w: 3.8, torce: 14 });
      for (const [x, y] of [[-20, 18], [-13, 22], [-20, 26], [-12, 30]]) g.t(x - 4, y, x + 4, y, 2, 3);
      g.corpo(cab, '#0F6B5C', 4);
      for (const [a, b, c, d, w, k] of [[-10, -42, -48, -4, 4, -10], [4, -44, 38, -22, 4, -5], [-20, -38, -52, 24, 3.4, -12], [-44, 20, -54, 60, 4, 6], [-36, 22, -44, 64, 3, 5], [-50, -10, -58, 14, 3, 3], [10, -38, 30, -28, 3, -2]]) { g.g(a, b, c, d, w, k); }
      for (const [a, b, c, d, w, k] of [[-14, -46, -56, 0, 3.4, -10], [-40, 12, -48, 66, 3, 6]]) g.fill(goiva(a, b, c, d, w, k), '#5FD0B4');
      olho(g, 6, 1, 9.6, 7.4, e, { iris: '#38B6A0', pup: 0.4, cilio: e.o !== 'x' }); olho(g, 30, -1, 8, 6.8, e, { iris: '#38B6A0', pup: 0.4, cilio: e.o !== 'x', px: 0.3 });
      sobrancelha(g, 4, -14, 10, 3.4, e); sobrancelha(g, 31, -16, 8, 3.2, e);
      g.t(20, 6, 27, 19, 2.6, -4); g.t(18, 21, 28, 20, 2.6, 3);
      if (e.b === 'normal') { const l = F([[10, 33, 1], [17, 29], [21, 31], [25, 28], [31, 31, 1], [21, 39]]); g.peca(l, '#D83A4E', 2.2); g.t(10, 33, 31, 31, 2, 2); } else boca(g, 20, 33, 10, e, { h: 14 });
      flor(g, -30, -30, 17, '#FFD3E0', '#F7C23E');
    },
    tronco(g) {
      const f = F([[-14, -40], [14, -40], [18, -22], [20, -4], [14, 10], [-14, 10], [-20, -4], [-17, -22]]); g.corpo(f, '#1E9C86', 3.4);
      const p = F([[-14, -41], [14, -41], [15, -32], [-15, -32]]); g.peca(p, this.pele, 2.4);
      for (let l = 0; l < 4; l++) for (let i = 0; i < 4; i++) g.t(-15 + i * 9 + (l % 2) * 4, -22 + l * 8, -7 + i * 9 + (l % 2) * 4, -22 + l * 8, 2.2, 4);
      const c = F([[-16, -32], [0, -26], [16, -32], [14, -21], [0, -19], [-14, -21]]); g.peca(c, '#FFD3E0', 2.4);
    },
    pe: { tipo: 'cauda', cor: '#1E9C86' }, perna: '#1E9C86', pernas: 0,
  };

  R.boitata = {
    pele: '#F39A2D',
    cabeca(g, e) {
      const cr = chama(g, [[-28, 40, 1], [-50, 38], [-66, 46, 1], [-60, 22], [-80, 10, 1], [-58, -4], [-72, -30, 1], [-50, -28], [-50, -58, 1], [-28, -46], [-14, -76, 1], [-2, -48], [20, -62, 1], [16, -34], [0, 0]], '#DC3522', 4);
      g.borda(cr, { de: 140, ate: 285, n: 12, len: 20, w: 5, cx: -8, cy: 0 });
      chama(g, [[-24, 22], [-46, 18, 1], [-36, 2], [-52, -14, 1], [-34, -20], [-34, -40, 1], [-16, -32], [-8, -54, 1], [4, -32], [0, 0]], '#FFC93C', 2.4);
      const q = F([[-20, 34], [10, 40], [40, 32], [58, 18], [46, 8], [0, 10], [-28, 16]]); g.corpo(q, '#FFE59A', 3.6);
      if (e.b === 'grito') { const bo = F([[14, 16, 1], [60, 6, 1], [54, 30], [24, 36]]); g.peca(bo, '#7A1420', 3); }
      const f = F([[-38, 18], [-42, -8], [-30, -34], [-2, -44], [26, -34], [48, -16], [62, -4], [60, 9], [34, 13], [2, 16]]);
      g.corpo(f, this.pele, 4); g.borda(f, { de: 170, ate: 290, n: 11, len: 18, w: 4.6 });
      for (const [x, y] of [[-22, -8], [-14, -18], [-24, -20], [-12, -30], [-30, 2], [-18, 2]]) g.t(x - 5, y, x + 4, y - 2, 2.2, 4);
      g.fill(goiva(20, -30, 52, -10, 6, -3), '#FFD27A');
      olho(g, 6, -14, 13, 11.5, e, { branco: '#FFF6B8', fenda: true, px: 0.22 }); olho(g, 35, -17, 8.6, 9, e, { branco: '#FFF6B8', fenda: true, px: 0.2 });
      g.ink(E(54, -5, 2.6, 2, { tremor: 0.1 })); g.t(47, -4, 50, -8, 2);
      if (e.b !== 'grito') { g.t(-8, 16, 62, 8, 3.6, 5); for (const x of [16, 30, 44]) { const p = reta([[x - 3, 14], [x + 4, 13], [x + 1, 23]], { tremor: 0 }); g.peca(p, PAPEL, 1.8); } if (e.b === 'normal') { g.t(56, 14, 76, 18, 3, 3); g.t(74, 17, 82, 12, 2.4); g.t(74, 17, 82, 23, 2.4); } }
      else for (const [x, y, d] of [[26, 14, 1], [48, 10, 1], [30, 34, -1], [46, 30, -1]]) { const p = reta([[x - 4, y], [x + 4, y], [x + 1, y + 10 * d]], { tremor: 0 }); g.peca(p, PAPEL, 1.8); }
    },
    tronco(g) { // espiral do rabo
      for (const [y, w, h] of [[2, 28, 10], [-12, 24, 10], [-26, 19, 10]]) { const a = E(0, y, w, h, { tremor: 0.4 }); g.corpo(a, this.pele, 3.4); g.fill(goiva(-w * 0.3, y + 4, w * 0.8, y + 2, 5, 3), '#FFE59A'); for (let i = -2; i < 3; i++) g.t((i * w) / 3 - 3, y - 4, (i * w) / 3 + 3, y - 4, 2, 3); g.borda(a, { de: 120, ate: 230, n: 5, len: 9, w: 3.6 }); }
    },
    pe: { tipo: 'rabo', cor: '#F39A2D' }, perna: '#F39A2D', pernas: 0,
  };

  R.mula = {
    pele: '#6E3E2A',
    cabeca(g, e) {
      const pesc = F([[-34, 28, 1], [-26, 8], [18, 8], [28, 28, 1], [24, 50], [-26, 50]]); g.corpo(pesc, this.pele, 4); g.borda(pesc, { de: 110, ate: 220, n: 8, len: 16, w: 4.4 });
      const f1 = chama(g, [[-32, 22, 1], [-48, 4], [-40, -18], [-58, -34, 1], [-36, -38], [-36, -70, 1], [-16, -54], [-6, -88, 1], [8, -60], [26, -74, 1], [28, -46], [52, -42], [64, -20], [60, 4], [40, 14], [24, 22, 1], [0, 16]], '#DC3522', 4.2);
      g.borda(f1, { de: 140, ate: 270, n: 10, len: 17, w: 4.6, cx: 0, cy: -8 });
      chama(g, [[-24, 14], [-34, -6], [-26, -24], [-34, -44, 1], [-16, -36], [-6, -64, 1], [6, -42], [20, -54, 1], [24, -34], [46, -28], [50, -8], [32, 6], [0, 12]], '#F98B1F', 2.6);
      chama(g, [[-14, 6], [-20, -10], [-8, -28], [0, -42, 1], [10, -28], [30, -22], [36, -8], [20, 2]], '#FFDB4D', 2);
      if (e.o === 'x') { olho(g, 2, -14, 8, 7, e); olho(g, 27, -16, 7, 6, e); }
      else if (e.o === 'fechado') { g.t(-8, -14, 10, -12, 5, 5); g.t(18, -16, 34, -15, 5, 4); }
      else { for (const [x, y, w] of [[1, -14, 10], [27, -17, 8]]) { const o = F([[x - w, y - 6, 1], [x + w, y - 1, 1], [x + w * 0.6, y + 6], [x - w * 0.5, y + 6]]); g.ink(o); g.cut(E(x + 2, y + 1.5, 2.6, 2.6, { tremor: 0 })); } if (e.o === 'bravo') { g.t(-12, -28, 12, -19, 5, 0); g.t(18, -23, 38, -30, 5, 0); } }
      if (e.b === 'grito') { const bo = F([[14, 0], [36, -4], [48, -6], [46, 8], [26, 14]]); g.ink(bo); g.fill(bo, '#7A1420'); }
      // freio de ferro
      const arg = E(38, 6, 6, 6, { tremor: 0.2 }); g.risco(arg, '#D9D4C8', 4.4); g.line(arg, 1.8);
      g.t(36, 2, 30, -40, 4.4, 7); g.t(32, 8, -28, 18, 4.6, 6); g.t(44, 0, 60, -10, 3.6, 4);
      for (const [x, y] of [[-16, 16], [0, 17], [14, 14]]) { g.fill(E(x, y, 2.4, 2.4, { tremor: 0 }), PAPEL); g.cut(E(x, y, 1.7, 1.7, { tremor: 0 })); }
    },
    tronco(g) {
      const f = F([[-21, -42], [19, -42], [25, -18], [20, 6], [-20, 6], [-25, -18]]); g.corpo(f, this.pele, 3.4); g.fill(goiva(8, -36, 16, -8, 7, -3), '#9A5F41'); g.borda(f, { de: 100, ate: 240, n: 9, len: 13, w: 4.2 });
    },
    pe: { tipo: 'casco', cor: '#2A1B16' }, perna: '#6E3E2A',
  };

  R.boto = {
    pele: '#F08CA5',
    cabeca(g, e) {
      const q = F([[-30, 26], [6, 40], [36, 26], [66, 16], [60, 6], [20, 10], [-30, 10]]); g.corpo(q, '#FFD9E1', 3.6);
      if (e.b === 'grito') { const bo = F([[24, 8, 1], [66, 2, 1], [60, 24], [32, 28]]); g.peca(bo, '#7A1420', 3); }
      const f = F([[-40, 18], [-43, -8], [-32, -34], [-4, -46], [22, -38], [34, -18], [58, -10], [73, -2], [68, 8], [40, 10], [14, 16], [-14, 22]]);
      g.corpo(f, this.pele, 4); g.borda(f, { de: 130, ate: 250, n: 12, len: 19, w: 4.6, torce: 8 });
      g.fill(goiva(8, -38, 30, -16, 7, -4), '#FFC0CE'); g.fill(goiva(40, -10, 66, -2, 4, -1), '#FFC0CE');
      if (e.b !== 'grito') { g.t(-2, 17, 70, 4, 3.6, 7); g.t(-2, 17, -8, 10, 3, 1); } else { for (let i = 0; i < 5; i++) { const x = 34 + i * 7, p = reta([[x - 2.6, 9 - i], [x + 2.6, 9 - i], [x, 14 - i]], { tremor: 0 }); g.peca(p, PAPEL, 1.4); } }
      olho(g, 6, -8, 10, 7.6, e, { iris: '#7A4FA3', pup: 0.42, palpebra: e.o === 'aberto' ? 0.12 : 0, pele: this.pele }); olho(g, 29, -12, 6.6, 6.2, e, { iris: '#7A4FA3', pup: 0.42 });
      sobrancelha(g, 4, -21, 11, 4.4, e);
      g.fill(E(-10, 6, 6, 3.6, { tremor: 0.3 }), '#E2607F');
    },
    chapeu(g) {
      const copa = F([[-34, -36, 1], [-34, -62], [-18, -76], [2, -72], [18, -76], [28, -60], [26, -36, 1]]); g.corpo(copa, PAPEL, 3.8); g.borda(copa, { de: 140, ate: 240, n: 7, len: 14, w: 3.6 }); g.t(-8, -73, 2, -62, 3, 3);
      const fita = F([[-35, -48, 1], [27, -48, 1], [27, -36, 1], [-35, -36, 1]]); g.ink(fita); g.fill(fita, TINTA);
      const aba = F([[-58, -30], [-34, -39], [0, -38], [34, -39], [52, -34], [54, -26], [30, -29], [0, -26], [-34, -27], [-56, -22]]); g.corpo(aba, PAPEL, 3.8); g.t(-46, -29, -10, -31, 2, 1);
    },
    tronco(g) {
      const f = F([[-19, -40], [19, -40], [22, -10], [18, 6], [-18, 6], [-22, -10]]); g.corpo(f, PAPEL, 3.4); g.borda(f, { de: 110, ate: 240, n: 7, len: 10, w: 3.6 });
      g.t(2, -40, 8, -10, 2.6, 2); g.t(18, -40, 9, -10, 2.6, -2); const gr = reta([[4, -38], [14, -42], [14, -32], [9, -36], [4, -31]], { tremor: 0.2 }); g.ink(gr); for (const y of [-14, -4]) g.ink(E(8, y, 1.7, 1.7, { tremor: 0 }));
    },
    pe: { tipo: 'sapato', cor: '#1B1512' }, perna: '#F4EFE2',
  };

  R.lobisomem = {
    pele: '#75657F',
    cabeca(g, e) {
      const j = F([[-34, 44, 1], [-46, 30], [-60, 34, 1], [-50, 12], [-66, 2, 1], [-50, -10], [-60, -30, 1], [-44, -32], [-46, -78, 1], [-20, -52], [0, -58], [14, -52], [30, -76, 1], [36, -42], [44, -20], [20, 20], [0, 48, 1], [-14, 40], [-22, 54, 1]], { passo: 5 });
      g.corpo(j, this.pele, 4); g.borda(j, { de: 90, ate: 290, n: 20, len: 24, w: 5, cx: -2, cy: -4 });
      const o1 = reta([[-41, -64], [-26, -50], [-38, -42]]); g.fill(o1, '#C98DA0'); const o2 = reta([[28, -64], [32, -44], [20, -48]]); g.fill(o2, '#C98DA0');
      const cara = F([[-22, -6], [-14, -30], [8, -34], [30, -32], [40, -14], [34, 8], [8, 26], [-16, 18]]); g.fill(cara, '#A797AE');
      const mx = e.b === 'grito';
      const mand = F([[0, 22], [34, 24], [54, 20], [50, mx ? 42 : 32], [26, mx ? 48 : 38], [4, 36]]); g.corpo(mand, '#8E7F98', 3.4);
      if (mx) { const bo = F([[14, 18, 1], [58, 12, 1], [52, 34], [24, 38]]); g.peca(bo, '#7A1420', 3); }
      const foc = F([[4, 2], [26, -8], [50, -6], [62, 4], [60, 16], [34, 20], [10, 22]]); g.corpo(foc, '#BCAEC2', 3.6);
      const nz = F([[50, -9], [62, -6], [66, 3], [56, 5], [49, -1]]); g.ink(nz); g.g(54, -5, 60, -4, 2);
      if (!mx) g.t(14, 24, 60, 15, 3.4, 5);
      for (const [x, y, d] of mx ? [[24, 18, 1], [40, 16, 1], [54, 13, 1], [30, 36, -1], [46, 33, -1]] : [[24, 24, 1], [48, 20, 1]]) { const p = reta([[x - 3.4, y], [x + 3.4, y], [x, y + 9 * d]], { tremor: 0 }); g.peca(p, PAPEL, 1.8); }
      olho(g, 4, -12, 10, 7.6, e, { branco: '#FFE14A', pup: 0.4 }); olho(g, 30, -15, 8, 6.8, e, { branco: '#FFE14A', pup: 0.4 });
      sobrancelha(g, 3, -24, 13, 7, e.o === 'aberto' ? { o: 'bravo' } : e); sobrancelha(g, 32, -26, 9, 6, e.o === 'aberto' ? { o: 'bravo' } : e);
      for (const [x, y] of [[30, 6], [36, 10], [27, 12]]) g.ink(E(x, y, 1.4, 1.4, { tremor: 0 }));
    },
    tronco(g) {
      const f = F([[-21, -42], [21, -42], [25, -14], [18, 8, 1], [10, 0], [3, 8, 1], [-6, 0], [-14, 9, 1], [-25, -10]]); g.corpo(f, '#C93A2E', 3.4);
      for (const x of [-12, 0, 12]) g.t(x, -42, x, 4, 2.4); for (const y of [-30, -18, -6]) g.t(-24, y, 24, y, 2.4);
      const p = F([[-4, -42, 1], [16, -42, 1], [8, -20, 1]]); g.peca(p, this.pele, 2.4); g.t(4, -38, 7, -28, 2);
    },
    pe: { tipo: 'pata', cor: '#75657F' }, perna: '#3E3A56',
  };

  R.mandacaru = {
    pele: '#3E9A58',
    cabeca(g, e) {
      const br = F([[-34, 14], [-56, 12], [-64, -4], [-62, -28], [-52, -34], [-46, -24], [-46, -6], [-34, -4]]); g.corpo(br, this.pele, 3.8); g.borda(br, { de: 120, ate: 250, n: 7, len: 9, w: 3.8 }); g.t(-54, -26, -54, 0, 2.2, -1);
      const f = F([[-33, 44], [-41, 14], [-42, -14], [-34, -42], [-14, -57], [14, -57], [34, -42], [42, -14], [41, 14], [33, 44], [0, 51]]);
      g.corpo(f, this.pele, 4.2); g.borda(f, { de: 110, ate: 235, n: 14, len: 15, w: 4.6 });
      for (const [x, k] of [[-22, 9], [-4, 3], [18, -6], [32, -9]]) g.t(x, -50 + Math.abs(x) * 0.45, x, 47 - Math.abs(x) * 0.2, 3, -k * 0.8);
      g.fill(goiva(24, -44, 34, 6, 6, -4), '#7CCB7F');
      for (const [x, y] of [[-30, -22], [-13, -40], [8, -44], [26, -32], [-32, 16], [-14, 36], [10, 42], [30, 30], [-13, -14], [37, -2]]) { g.c.lineWidth = 2; for (const a of [0.3, 1.4, 2.5]) { const dx = Math.cos(a) * 5.4, dy = Math.sin(a) * 5.4; g.fill(goiva(x - dx, y - dy, x + dx, y + dy, 2.6), PAPEL); g.cut(goiva(x - dx, y - dy, x + dx, y + dy, 2.2)); } }
      for (const [x, y, w] of [[4, 2, 12], [30, 0, 10]]) { const lim = E(x, y, w + 4, 11, { tremor: 0.2 }); g.fill(lim, this.pele); g.cut(lim); }
      olho(g, 4, 2, 10.5, 8, e, { palpebra: e.o === 'aberto' ? 0.2 : 0, pele: '#2F7D45' }); olho(g, 30, 0, 8.4, 7.4, e, { palpebra: e.o === 'aberto' ? 0.2 : 0, pele: '#2F7D45', px: 0.3 });
      const lb = E(18, 27, 17, 8, { tremor: 0.2 }); g.fill(lb, this.pele); g.cut(lb);
      boca(g, 18, 27, 14, e, { curva: 0.1, h: 14 });
      flor(g, 2, -62, 17, '#F0567F', '#FFE9B0');
    },
    tronco(g) { // vaso de barro
      const f = F([[-22, -32, 1], [22, -32, 1], [16, 6], [-16, 6]]); g.corpo(f, '#C9673D', 3.4); g.borda(f, { de: 110, ate: 230, n: 7, len: 11, w: 4 });
      for (let i = 0; i < 5; i++) g.t(-15 + i * 7, -16, -11 + i * 7, -10, 2.6); for (let i = 0; i < 4; i++) g.t(-11 + i * 7, -10, -8 + i * 7, -16, 2.6);
      const b = ret(-26, -42, 52, 12); g.corpo(b, '#E0824F', 3.4);
    },
    pe: { tipo: 'bota', cor: '#5C3B25' }, perna: '#2F7D45',
  };

  R.cuca = {
    pele: '#86B83F',
    cabeca(g, e) {
      const cab = F([[-10, -40], [-24, -62, 1], [-34, -46], [-56, -58, 1], [-54, -36], [-76, -30, 1], [-60, -14], [-78, 2, 1], [-60, 10], [-72, 32, 1], [-52, 30], [-54, 54, 1], [-32, 40], [-20, 20], [-20, -20]], { passo: 5 });
      g.corpo(cab, '#EDE6F2', 4); g.borda(cab, { de: 95, ate: 280, n: 16, len: 26, w: 4.4, cx: -18, cy: 0 });
      const mx = e.b === 'grito';
      const q = F([[-24, 26], [6, 32], [40, mx ? 40 : 28], [66, mx ? 34 : 20], [62, 8], [20, 10], [-26, 10]]); g.corpo(q, '#D9E89A', 3.8);
      if (mx) { const bo = F([[4, 14, 1], [66, 4, 1], [62, 28], [20, 28]]); g.peca(bo, '#7A1420', 3); }
      const f = F([[-32, 20], [-36, -8], [-26, -30], [-8, -38], [8, -30], [20, -36], [32, -30], [36, -12], [56, -14], [70, -8], [72, 6], [60, 12], [30, 14], [0, 20]]);
      g.corpo(f, this.pele, 4); g.borda(f, { de: 140, ate: 240, n: 10, len: 17, w: 4.6 });
      g.fill(goiva(38, -9, 66, -6, 5, -2), '#B9DC78');
      for (const [x, y] of [[-20, -2], [-14, 6], [-24, 8], [44, 2], [52, 0]]) g.ink(E(x, y, 1.8, 1.8, { tremor: 0.1 }));
      g.ink(E(63, -8, 3, 2.2, { tremor: 0.1 }));
      g.fill(E(-4, -18, 14, 12, { tremor: 0.4 }), '#7A4FA3'); g.fill(E(25, -21, 11, 10, { tremor: 0.4 }), '#7A4FA3');
      olho(g, -3, -14, 11, 8.4, e, { branco: '#FFF3A8', fenda: true, palpebra: e.o === 'aberto' ? 0.12 : 0, pele: '#7A4FA3', cilio: e.o !== 'x' }); olho(g, 25, -18, 8.6, 7.6, e, { branco: '#FFF3A8', fenda: true, palpebra: e.o === 'aberto' ? 0.12 : 0, pele: '#7A4FA3', cilio: e.o !== 'x' });
      if (!mx) g.t(-14, 20, 70, 8, 3.8, 6);
      for (let i = 0; i < 6; i++) { const x = 12 + i * 10, y = (mx ? 15 : 19) - i * 1.6, p = reta([[x - 4, y], [x + 4, y - 0.6], [x + 0.6, y + (i % 2 ? 7 : 9)]], { tremor: 0 }); g.peca(p, PAPEL, 1.7); }
      const v = E(48, -15, 4.4, 4, { tremor: 0.2 }); g.corpo(v, '#A8CF5E', 2, 0);
      // lenço
      const l = F([[-34, -8], [-30, -32], [-8, -46], [16, -42], [8, -34], [-12, -33], [-24, -20], [-28, 2]]); g.corpo(l, '#7A4FA3', 3.6); for (const [x, y] of [[-24, -26], [-12, -39], [2, -41]]) g.fill(E(x, y, 2.4, 2.4, { tremor: 0 }), '#F7C23E');
    },
    tronco(g) {
      const f = F([[-18, -40], [18, -40], [27, 6], [-27, 6]]); g.corpo(f, '#7A4FA3', 3.4); g.borda(f, { de: 110, ate: 230, n: 7, len: 11, w: 4 });
      const p = reta([[2, -18], [14, -20], [15, -7], [3, -6]]); g.peca(p, '#F7C23E', 2.2); for (const [a, b, c, d] of [[1, -15, 5, -15], [12, -13, 17, -13], [6, -8, 6, -3]]) g.t(a, b, c, d, 1.8);
      g.t(-14, -30, -18, 0, 2.2, 2);
    },
    pe: { tipo: 'garra', cor: '#86B83F' }, perna: '#86B83F',
  };

  R.mapinguari = {
    pele: '#A3552F',
    cabeca(g, e) {
      const pts = []; const n = 22; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.283, k = i % 2 ? 46 : 60 + (i % 6); pts.push([Math.cos(a) * k * 0.98, Math.sin(a) * k - 2, i % 2 ? 0 : 1]); }
      const j = F(pts, { passo: 6, tremor: 0.6 }); g.corpo(j, this.pele, 4); g.borda(j, { de: 80, ate: 280, n: 24, len: 26, w: 5.4 }); g.borda(j, { de: -70, ate: 70, n: 12, len: 11, w: 3.6 });
      for (const [a, b, c, d] of [[-24, -34, -10, -22], [-34, -10, -22, -6], [-30, 14, -18, 14], [-16, 32, -8, 22], [12, 38, 12, 26], [32, 28, 24, 20]]) g.fill(goiva(a, b, c, d, 6, 2), '#CB7A48');
      const cara = F([[-16, -6], [-6, -28], [16, -32], [36, -22], [42, 0], [32, 20], [10, 24], [-10, 14]]); g.corpo(cara, '#CB7A48', 3.2, 0.8);
      if (e.o === 'fechado') g.t(-6, -6, 34, -8, 7, 10);
      else if (e.o === 'x') olho(g, 14, -6, 14, 14, e);
      else {
        const o = E(14, -6, 19, 17, { tremor: 0.3 }); g.peca(o, PAPEL, 3.6);
        g.fill(E(19, -5, 10.5, 10.5, { tremor: 0.2 }), '#D8362F'); g.line(E(19, -5, 10.5, 10.5, { tremor: 0.2 }), 2); g.ink(E(20, -5, 5, 5.4, { tremor: 0.1 })); g.cut(E(17, -9, 2.4, 2.4, { tremor: 0 }));
        for (const [a, b, c, d] of [[-3, -8, 3, -6], [0, 2, 5, 0], [-1, -15, 5, -11]]) g.fill(goiva(a, b, c, d, 1.6), '#D8362F');
        g.dentro(o, () => { if (e.o === 'bravo') g.ink(reta([[-12, -30], [40, -30], [40, -8], [-12, -18]])); });
      }
      g.t(-14, e.o === 'bravo' ? -28 : -24, 42, e.o === 'bravo' ? -14 : -24, 8, e.o === 'bravo' ? 0 : -9);
      const nz = F([[20, 12], [34, 12], [36, 20], [26, 23], [18, 19]]); g.ink(nz); g.g(23, 15, 29, 15, 2);
      for (const [x, d] of [[-22, -1], [30, 1]]) { const c = F([[x - 8, -46, 1], [x - 4 + d * 8, -58], [x + d * 16, -74, 1], [x + 10, -50, 1]]); g.corpo(c, '#EADBB8', 3.4, 1); g.t(x - 2 + d * 2, -52, x + 4 + d * 5, -56, 2); }
    },
    tronco(g) { // a boca da barriga
      const f = F([[-24, -42], [24, -42], [30, -18], [24, 8], [-24, 8], [-30, -18]]); g.corpo(f, this.pele, 3.6); g.borda(f, { de: 100, ate: 260, n: 11, len: 10, w: 4.2 });
      const b = F([[-19, -20], [0, -30], [22, -22], [24, -10], [4, 0], [-17, -6]]); g.peca(b, '#7A1420', 3.4);
      g.dentro(b, () => { for (let i = 0; i < 6; i++) { const x = -15 + i * 7.6; for (const [y, d] of [[-30, 1], [2, -1]]) { const p = reta([[x - 4, y], [x + 4, y], [x, y + 12 * d]], { tremor: 0 }); g.peca(p, PAPEL, 1.8); } } });
    },
    pe: { tipo: 'garra', cor: '#8A4424', grande: 1.25 }, perna: '#A3552F',
  };

  /* -------------------------------------------------------------------- pés -- */
  /* Origem no tornozelo; a sola fica em y ≈ 10. */
  const PES = {
    bota(g, c) { const f = F([[-9, -14, 1], [8, -14, 1], [9, -2], [22, 2], [26, 9, 1], [-10, 9, 1]]); g.corpo(f, c, 3.2, 1); g.t(-9, 6, 25, 6, 2.4); g.t(-8, -8, 7, -8, 2.2); },
    sandalia(g, c, pele) { const f = F([[-9, -10], [6, -10], [10, -2], [22, 1], [24, 7], [-10, 7]]); g.corpo(f, pele, 3, 0.8); const s = ret(-11, 6, 36, 5); g.peca(s, c, 2.4); g.t(-9, -4, 10, -3, 4); g.t(6, -4, 16, 7, 3.6); },
    descalco(g, c) { const f = F([[-9, -12], [7, -12], [10, -2], [22, 0], [26, 6], [20, 10], [-9, 10], [-12, 4]]); g.corpo(f, c, 3.2, 1); for (const x of [16, 20]) g.t(x, 1, x + 1, 6, 1.7); },
    sapato(g, c) { const f = F([[-9, -9], [7, -9], [12, -3], [25, 2], [27, 9, 1], [-10, 9, 1]]); g.corpo(f, c, 3, 0); g.g(4, -3, 20, 3, 2.6, -2); },
    casco(g, c) { const f = F([[-9, -14, 1], [9, -14, 1], [16, 9, 1], [-12, 9, 1]]); g.corpo(f, c, 3, 0); g.g(-2, -8, 2, 6, 2.2); g.g(5, -8, 9, 5, 2); },
    pata(g, c) { const f = F([[-10, -12], [7, -12], [12, -3], [24, 0], [27, 6], [20, 10], [-10, 10]]); g.corpo(f, c, 3.2, 1); for (const x of [13, 19, 25]) { const u = reta([[x - 2.4, 5], [x + 2.4, 5], [x + 3, 12]], { tremor: 0 }); g.peca(u, PAPEL, 1.5); } g.borda(f, { de: 120, ate: 250, n: 5, len: 7, w: 3 }); },
    garra(g, c) { const f = F([[-10, -12], [7, -12], [11, -3], [23, 0], [25, 6], [18, 9], [-10, 9]]); g.corpo(f, c, 3.2, 1); for (const x of [10, 17, 24]) { const u = reta([[x - 3, 4], [x + 3, 4], [x + 5, 12]], { tremor: 0 }); g.peca(u, PAPEL, 1.6); } },
    cauda(g, c) { const f = F([[-7, -14], [7, -14], [9, -2], [28, -8, 1], [24, 4], [30, 14, 1], [8, 9], [-8, 7]]); g.corpo(f, c, 3.2, 1); g.t(8, 0, 24, -3, 2); g.t(9, 4, 24, 9, 2); },
    rabo(g, c) { const f = F([[-8, -12], [7, -12], [12, -2], [28, 0], [36, 8, 1], [16, 10], [-8, 9]]); g.corpo(f, c, 3.2, 1); chama(g, [[24, 0], [30, -10, 1], [36, -2], [46, -4, 1], [40, 8], [28, 10]], '#DC3522', 2.4); },
    // equipamentos
    alpercata(g, c, pele) { PES.sandalia(g, '#C8722C', pele); g.t(-8, -9, 6, -8, 3); },
    chuteira(g) { const f = F([[-10, -11], [7, -12], [13, -3], [26, 1], [28, 7, 1], [-11, 7, 1]]); g.corpo(f, '#2B6FA3', 3.2, 1); const l = reta([[-2, -9], [4, -9], [10, 5], [4, 5]]); g.peca(l, PAPEL, 1.6); for (const x of [-7, 2, 12, 22]) g.ink(ret(x - 2, 7, 4.4, 4.4)); },
    mola(g) { const f = F([[-10, -16], [8, -16], [13, -9], [25, -6], [26, -1, 1], [-11, -1, 1]]); g.corpo(f, '#D8362F', 3.2, 1); let y = 0; for (let i = 0; i < 3; i++) { g.t(-7 + (i % 2) * 20, y, 13 - (i % 2) * 20, y + 3.6, 3.4); y += 3.6; } },
    depato(g) { const f = F([[-9, -12], [7, -12], [10, -4], [36, 3], [40, 9, 1], [-10, 9, 1]]); g.corpo(f, '#F7C23E', 3.2, 1); for (const [a, b] of [[14, 22], [18, 32]]) g.t(a, -1, b, 7, 2.2); },
  };

  /* ---------------------------------------------- chapéus de equipamento ---- */
  const CHAPEUS = {
    palha(g) {
      const copa = F([[-32, -34, 1], [-30, -60], [-8, -70], [18, -68], [32, -56], [34, -34, 1]]); g.corpo(copa, '#F3CF6B', 3.8); g.trama(copa, { ang: 12, esp: 7, len: 16, w: 2.2 });
      const ft = ret(-33, -44, 68, 10); g.peca(ft, '#D8362F', 2.6);
      const aba = F([[-66, -30], [-36, -40], [0, -36], [36, -40], [64, -34], [58, -24], [30, -28], [0, -24], [-34, -26], [-60, -20]]); g.corpo(aba, '#F3CF6B', 3.8); for (let i = 0; i < 10; i++) g.t(-54 + i * 12, -28, -58 + i * 12.4, -20, 2);
    },
    couro(g) { R.vaqueiro.chapeu(g); },
    bone(g) {
      const c = F([[-42, -20, 1], [-42, -46], [-20, -64], [10, -64], [34, -48], [40, -22, 1]]); g.corpo(c, '#2B6FA3', 3.8); g.borda(c, { de: 150, ate: 260, n: 9, len: 17, w: 4.6 });
      const a = F([[24, -30], [60, -32], [78, -26], [76, -19, 1], [30, -17]]); g.corpo(a, '#174B73', 3.6); g.t(-4, -64, -2, -24, 2.4, 3); const s = E(16, -42, 11, 10, { tremor: 0.3 }); g.peca(s, PAPEL, 2.4); g.t(11, -46, 21, -38, 3.4); g.t(11, -38, 21, -46, 3.4);
    },
    chita(g) {
      const c = F([[-44, -8], [-46, -34], [-24, -58], [8, -62], [34, -48], [44, -20], [30, -27], [0, -30], [-28, -20]]); g.corpo(c, '#D8436F', 3.8);
      const n = F([[-42, -12], [-66, -22, 1], [-60, -8], [-70, 8, 1], [-48, 2]]); g.corpo(n, '#D8436F', 3.4);
      for (const [x, y] of [[-28, -36], [-6, -46], [18, -46], [32, -34], [6, -36], [-38, -22]]) flor(g, x, y, 6.4, '#FFE1A6', '#2F7D4F');
    },
    coroa(g) {
      const c = reta([[-38, -26], [-44, -66], [-24, -48], [-14, -78], [2, -50], [18, -78], [26, -48], [46, -64], [40, -26]]); g.corpo(c, '#F7C23E', 4); g.borda(c, { de: 130, ate: 230, n: 7, len: 13, w: 4 });
      const b = F([[-42, -34, 1], [0, -30], [43, -34, 1], [42, -20, 1], [0, -16], [-40, -20, 1]]); g.corpo(b, '#D8362F', 3.6); for (const [x, k] of [[-26, '#58C2C4'], [0, PAPEL], [26, '#58C2C4']]) { const p = E(x, -26, 5, 4.6, { tremor: 0.2 }); g.peca(p, k, 2); }
      for (const [x, y] of [[-44, -68], [-14, -80], [18, -80], [46, -66]]) { const p = E(x, y, 5, 5, { tremor: 0.2 }); g.peca(p, '#D8362F', 2.4); }
    },
  };
  /* Ajuste do chapéu de equipamento por personagem: x, y, escala, giro */
  const AJUSTE = {
    vaqueiro: [0, 0, 1, 0], rendeira: [-2, -6, 0.92, -0.05], saci: [0, -2, 0.98, 0], curupira: [0, 2, 0.98, 0], iara: [2, -2, 0.98, 0], boitata: [-6, 2, 0.8, -0.12],
    mula: [4, -22, 0.78, 0.1], boto: [-6, -2, 0.84, -0.08], lobisomem: [2, 0, 0.8, 0], mandacaru: [0, -16, 0.86, 0], cuca: [-8, 0, 0.82, -0.14], mapinguari: [4, -6, 0.98, 0],
  };

  const AMULETOS = {
    patua(g) { const p = ret(-6, 0, 12, 14); g.corpo(p, '#D8362F', 2.4, 0.6); g.t(-3, 7, 3, 7, 2); g.t(0, 4, 0, 11, 2); },
    figa(g) { const p = F([[-5, 0], [5, 0], [6, 9], [2, 16], [-5, 14], [-7, 6]]); g.corpo(p, '#8A4A22', 2.4, 0.6); g.t(-5, 6, 6, 6, 1.8); g.t(0, 6, 1, 13, 1.6); },
    olhodeboi(g) { const p = E(0, 7, 8, 7.4); g.corpo(p, '#5B2C1A', 2.4, 0.6); g.t(-7, 7, 7, 7, 3.4); g.g(-3, 3, 3, 3, 2); },
    ferradura(g) { const p = F([[-7, 0, 1], [-3, 0, 1], [-4, 8], [0, 12], [4, 8], [3, 0, 1], [7, 0, 1], [9, 9], [0, 18], [-9, 9]]); g.corpo(p, '#B9BEC4', 2.4, 0.6); },
  };

  /* ----------------------------------------------------------- montagem ------ */
  const CAB = { w: 220, h: 232, ox: 112, oy: 142 }, TRO = { w: 84, h: 74, ox: 42, oy: 54 }, PE = { w: 74, h: 44, ox: 22, oy: 24 };

  function cabeca(id, expr, esc, o) {
    o = o || {};
    const r = R[id], g = new Print(CAB.w, CAB.h, esc, { ox: CAB.ox, oy: CAB.oy, seed: id.length * 13 + 5 }), chap = (o.itens || []).find((i) => CHAPEUS[i]);
    r.cabeca(g, EXPR[expr] || EXPR.normal);
    if (chap) {
      const [x, y, s, a] = AJUSTE[id];
      if (r.chapeu && id === 'saci') r.chapeu(g);
      for (const c of [g.c, g.k]) { c.save(); c.translate(x, y - (id === 'saci' ? 10 : 0)); c.rotate(a); c.scale(s, s); }
      CHAPEUS[chap](g);
      for (const c of [g.c, g.k]) c.restore();
    } else if (r.chapeu) r.chapeu(g);
    return g.finish(o.enc ? { negativo: o.corEnc || PJ.CHAR[id].papel, haloW: 3.2 } : { halo: o.halo || PAPEL, haloW: o.haloW == null ? 2.4 : o.haloW });
  }

  function tronco(id, esc, o) {
    o = o || {};
    const g = new Print(TRO.w, TRO.h, esc, { ox: TRO.ox, oy: TRO.oy, seed: 11 }); R[id].tronco(g);
    const am = (o.itens || []).find((i) => AMULETOS[i]);
    if (am) { for (const c of [g.c, g.k]) { c.save(); c.translate(-2, -26); } g.t(-9, -12, 0, 1, 2, 2); g.t(9, -12, 0, 1, 2, -2); AMULETOS[am](g); for (const c of [g.c, g.k]) c.restore(); }
    return g.finish(o.enc ? { negativo: PJ.CHAR[id].papel, haloW: 3 } : { halo: PAPEL, haloW: 2.2 });
  }

  function pe(id, esc, o) {
    o = o || {};
    const r = R[id], eq = (o.itens || []).find((i) => PES[i]), g = new Print(PE.w, PE.h, esc, { ox: PE.ox, oy: PE.oy, seed: 3 }), k = r.pe.grande || 1;
    for (const c of [g.c, g.k]) { c.save(); if (r.pe.virado && !eq) c.scale(-1, 1); c.scale(k, k); }
    PES[eq || r.pe.tipo](g, r.pe.cor, r.pele);
    for (const c of [g.c, g.k]) c.restore();
    return g.finish(o.enc ? { negativo: PJ.CHAR[id].papel, haloW: 2.6 } : { halo: PAPEL, haloW: 1.8 });
  }

  /* Ícone de equipamento para a barraca */
  function icone(id, esc) {
    const it = PJ.ITEM[id], g = new Print(110, 110, esc, { ox: 55, oy: 55, seed: 9 });
    for (const c of [g.c, g.k]) c.save();
    if (it.slot === 'cabeca') { for (const c of [g.c, g.k]) { c.scale(0.66, 0.66); c.translate(id === 'bone' ? -16 : 0, id === 'coroa' ? 50 : 42); } CHAPEUS[id](g); }
    else if (it.slot === 'pes') { for (const c of [g.c, g.k]) { c.scale(1.9, 1.9); c.translate(id === 'depato' ? -14 : -8, 2); } PES[id](g, R.vaqueiro.pe.cor, R.vaqueiro.pele); }
    else { for (const c of [g.c, g.k]) { c.scale(3, 3); c.translate(0, -5); } g.t(-9, -11, 0, 1, 1.6, 2); g.t(9, -11, 0, 1, 1.6, -2); AMULETOS[id](g); }
    for (const c of [g.c, g.k]) c.restore();
    return g.finish({ halo: PAPEL, haloW: 2 });
  }

  PJ.Portraits = { R, EXPR, CAB, TRO, PE, cabeca, tronco, pe, icone, PES, CHAPEUS, estrela, flor, chama, olho, boca, sobrancelha };
})(globalThis.PJ);
