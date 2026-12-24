/* ============================================================================
 * Cenários — oito arenas gravadas.
 *
 * O fundo de cada arena é impresso uma vez só, num canvas grande, com a chapa
 * "preta" na cor escura da própria arena. Assim ele fica atrás: preto puro e
 * borda de papel são só dos jogadores, da bola e das traves.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const Wd = PJ.Wood, { TINTA, PAPEL, Print, forma: F, elipse: E, ret, reta, goiva, novoCanvas } = Wd;
  const { TAU, lerp } = PJ.U, W = PJ.WORLD, G = W.G;

  const BOX = { x: -220, y: -80, w: 1720, h: 880 };

  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.substr(i, 2), 16));
  const mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join(''); };

  /* ----------------------------------------------------- peças de paisagem -- */

  function raiosDeSol(g, cx, cy, r0, r1, n, cor, larg) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + g.rng.range(-0.02, 0.02), w = (TAU / n) * (larg || 0.42);
      g.fill(Wd.caminho([[cx + Math.cos(a - w * 0.18) * r0, cy + Math.sin(a - w * 0.18) * r0], [cx + Math.cos(a - w / 2) * r1, cy + Math.sin(a - w / 2) * r1], [cx + Math.cos(a + w / 2) * r1, cy + Math.sin(a + w / 2) * r1], [cx + Math.cos(a + w * 0.18) * r0, cy + Math.sin(a + w * 0.18) * r0]]), cor);
    }
  }

  /* Sol (ou lua) com rosto, como nas capas de folheto */
  function sol(g, x, y, r, cor, o) {
    o = o || {};
    const n = o.pontas == null ? 16 : o.pontas;
    if (n) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, L = i % 2 ? r * 1.42 : r * 1.3, q = r * 0.17; const p = F([[x + Math.cos(a - 0.17) * r * 1.03, y + Math.sin(a - 0.17) * r * 1.03, 1], [x + Math.cos(a) * r * 1.2 + Math.cos(a + 1.57) * q * 0.5, y + Math.sin(a) * r * 1.2 + Math.sin(a + 1.57) * q * 0.5], [x + Math.cos(a) * L, y + Math.sin(a) * L, 1], [x + Math.cos(a + 0.17) * r * 1.03, y + Math.sin(a + 0.17) * r * 1.03, 1]]); g.peca(p, o.corPonta || cor, o.w || 3); }
    const d = E(x, y, r, r, { n: 30 }); g.corpo(d, cor, o.w ? o.w * 1.2 : 3.6, 1);
    if (o.rosto === false) return;
    const s = r / 50;
    g.borda(d, { de: 95, ate: 260, n: 16, len: r * 0.3, w: 4.4 * s });
    for (const sx of [-1, 1]) {
      const ex = x + sx * 17 * s, o1 = F([[ex - 10 * s, y - 6 * s, 1], [ex, y - 13 * s], [ex + 10 * s, y - 6 * s, 1], [ex, y - 1 * s]], { passo: 4 * s });
      g.fill(o1, PAPEL).line(o1, 2.4 * s); g.ink(E(ex + 1 * s, y - 7 * s, 3.8 * s, 4.4 * s, { tremor: 0.1 }));
      g.t(ex - 12 * s, y - 15 * s, ex + 12 * s, y - 16 * s, 4 * s, -5 * s);
      g.fill(E(x + sx * 27 * s, y + 9 * s, 7 * s, 5 * s, { tremor: 0.3 }), o.bochecha || '#F08A6B');
    }
    g.t(x + 1 * s, y - 8 * s, x - 4 * s, y + 9 * s, 3 * s, 3 * s); g.t(x - 5 * s, y + 10 * s, x + 6 * s, y + 9 * s, 3 * s, 3 * s);
    const bc = F([[x - 15 * s, y + 18 * s, 1], [x, y + 22 * s], [x + 15 * s, y + 17 * s, 1], [x, y + 31 * s]], { passo: 4 * s }); g.fill(bc, o.labio || '#D8362F').line(bc, 2.6 * s); g.t(x - 13 * s, y + 19 * s, x + 13 * s, y + 18 * s, 2 * s, 3 * s);
  }

  function nuvem(g, x, y, s, cor) {
    const f = F([[x - 70 * s, y, 1], [x - 58 * s, y - 20 * s], [x - 30 * s, y - 24 * s], [x - 8 * s, y - 42 * s], [x + 24 * s, y - 32 * s], [x + 48 * s, y - 20 * s], [x + 74 * s, y, 1]]);
    g.fill(f, cor).line(f, 2.6); for (let i = 0; i < 5; i++) g.t(x - 50 * s + i * 22 * s, y - 5 * s, x - 34 * s + i * 22 * s, y - 6 * s, 2.4);
  }

  function casa(g, x, base, w, h, cor, porta) {
    const d = g.rng.int(0, 2), topo = base - h;
    const f = d === 0 ? reta([[x, base], [x, topo + 8], [x + w * 0.18, topo + 8], [x + w * 0.18, topo], [x + w * 0.36, topo], [x + w * 0.36, topo - 9], [x + w * 0.64, topo - 9], [x + w * 0.64, topo], [x + w * 0.82, topo], [x + w * 0.82, topo + 8], [x + w, topo + 8], [x + w, base]])
      : d === 1 ? F([[x, base, 1], [x, topo + 6, 1], [x + w * 0.2, topo + 6, 1], [x + w * 0.5, topo - 14], [x + w * 0.8, topo + 6, 1], [x + w, topo + 6, 1], [x + w, base, 1]]) : reta([[x, base], [x, topo], [x + w, topo], [x + w, base]]);
    g.corpo(f, cor, 2.8, 1); g.t(x + 3, topo + 14, x + w - 3, topo + 14, 2.4);
    const pw = w * 0.22, p = F([[x + w * 0.5 - pw / 2, base, 1], [x + w * 0.5 - pw / 2, base - h * 0.42, 1], [x + w * 0.5, base - h * 0.5], [x + w * 0.5 + pw / 2, base - h * 0.42, 1], [x + w * 0.5 + pw / 2, base, 1]]); g.peca(p, porta, 2.4); g.t(x + w * 0.5, base - 2, x + w * 0.5, base - h * 0.42, 1.8);
    for (const q of [0.18, 0.82]) { const j = ret(x + w * q - pw * 0.38, base - h * 0.46, pw * 0.76, h * 0.24); g.peca(j, porta, 2.2); g.t(x + w * q, base - h * 0.45, x + w * q, base - h * 0.23, 1.6); }
  }

  function igreja(g, x, base, s, cor, porta) {
    const c = reta([[x - 58 * s, base], [x - 58 * s, base - 120 * s], [x - 30 * s, base - 120 * s], [x, base - 160 * s], [x + 30 * s, base - 120 * s], [x + 58 * s, base - 120 * s], [x + 58 * s, base]]); g.corpo(c, cor, 3, 1.4);
    for (const d of [-1, 1]) {
      const t = ret(x + d * 72 * s - 20 * s, base - 170 * s, 40 * s, 170 * s); g.corpo(t, cor, 3, 1.4);
      const cp = F([[x + d * 72 * s - 23 * s, base - 170 * s, 1], [x + d * 72 * s - 12 * s, base - 198 * s], [x + d * 72 * s, base - 222 * s, 1], [x + d * 72 * s + 12 * s, base - 198 * s], [x + d * 72 * s + 23 * s, base - 170 * s, 1]]); g.corpo(cp, porta, 3, 1);
      const sn = F([[x + d * 72 * s - 9 * s, base - 124 * s, 1], [x + d * 72 * s - 9 * s, base - 146 * s, 1], [x + d * 72 * s, base - 156 * s], [x + d * 72 * s + 9 * s, base - 146 * s, 1], [x + d * 72 * s + 9 * s, base - 124 * s, 1]]); g.ink(sn);
      cruz(g, x + d * 72 * s, base - 222 * s, 12 * s);
    }
    cruz(g, x, base - 160 * s, 16 * s); g.line(E(x, base - 104 * s, 13 * s, 13 * s), 3); g.t(x - 13 * s, base - 104 * s, x + 13 * s, base - 104 * s, 2); g.t(x, base - 117 * s, x, base - 91 * s, 2);
    const p = F([[x - 16 * s, base, 1], [x - 16 * s, base - 44 * s, 1], [x, base - 60 * s], [x + 16 * s, base - 44 * s, 1], [x + 16 * s, base, 1]]); g.peca(p, porta, 3); g.t(x, base, x, base - 56 * s, 2.2);
  }
  const cruz = (g, x, y, h) => { g.t(x, y + 2, x, y - h, 3.4); g.t(x - h * 0.34, y - h * 0.62, x + h * 0.34, y - h * 0.62, 3.2); };

  function barraca(g, x, base, w, h, c1, c2) {
    for (const px of [x + 5, x + w - 5]) g.t(px, base, px, base - h, 5);
    const n = 6, bw = w / n;
    for (let i = 0; i < n; i++) { const f = F([[x + i * bw - 4 + i * 0.6, base - h - 34, 1], [x + (i + 1) * bw - 4 + i * 0.6, base - h - 34, 1], [x + (i + 1) * bw, base - h, 1], [x + (i + 0.5) * bw, base - h + 13], [x + i * bw, base - h, 1]]); g.peca(f, i % 2 ? c1 : c2, 2.6); }
    const m = ret(x + 2, base - 36, w - 4, 10); g.peca(m, c1, 2.6); g.fill(ret(x + 6, base - 26, w - 12, 26), c2); for (let i = 0; i < 6; i++) g.t(x + 10 + (i * (w - 20)) / 5, base - 24, x + 10 + (i * (w - 20)) / 5, base - 2, 2.2);
    for (let i = 0; i < 5; i++) { const q = E(x + 16 + (i * (w - 32)) / 4, base - 44, 8, 8); g.peca(q, i % 2 ? '#E8573F' : '#F7C23E', 2.4); }
  }

  /* Varal de bandeirinhas; usado também no menu */
  function bandeirinhas(g, x0, y0, x1, y1, barriga, cores, tam) {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / (tam * 1.35)); let ant = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t) + barriga * 4 * t * (1 - t);
      if (ant) g.t(ant[0], ant[1], x, y, 2.4); ant = [x, y];
      if (i === n) break;
      const s = tam, q = g.rng.range(-0.12, 0.12), f = Wd.caminho([[x - s * 0.42, y], [x + s * 0.42, y], [x + s * 0.42 + q * s, y + s], [x + q * s, y + s * 0.68], [x - s * 0.42 + q * s, y + s]]);
      g.fill(f, cores[i % cores.length]).line(f, 2.2);
    }
  }

  function mandacaru(g, x, base, h, cor, w) {
    const L = h * 0.11, f = F([[x - L, base, 1], [x - L, base - h * 0.42], [x - L * 3.1, base - h * 0.42], [x - L * 3.3, base - h * 0.76], [x - L * 2.5, base - h * 0.8], [x - L * 1.9, base - h * 0.74], [x - L * 1.8, base - h * 0.56], [x - L, base - h * 0.56], [x - L * 0.9, base - h * 0.94], [x, base - h], [x + L * 0.9, base - h * 0.94], [x + L, base - h * 0.44], [x + L * 1.9, base - h * 0.44], [x + L * 2, base - h * 0.68], [x + L * 2.7, base - h * 0.72], [x + L * 3.3, base - h * 0.66], [x + L * 3.1, base - h * 0.3], [x + L, base - h * 0.3], [x + L, base, 1]], { passo: 8 });
    g.corpo(f, cor, w || 3, 1.2); g.t(x - L * 0.3, base - 4, x - L * 0.3, base - h * 0.9, 2.4); g.t(x + L * 0.4, base - 4, x + L * 0.4, base - h * 0.86, 2); g.t(x - L * 2.6, base - h * 0.5, x - L * 2.6, base - h * 0.74, 2); g.t(x + L * 2.6, base - h * 0.38, x + L * 2.6, base - h * 0.62, 2);
  }

  function coqueiro(g, x, base, h, inc, corT, corF) {
    const tx = x + inc, ty = base - h, tr = F([[x - 11, base, 1], [x - 5 + inc * 0.3, base - h * 0.5], [tx - 6, ty, 1], [tx + 6, ty, 1], [x + 8 + inc * 0.3, base - h * 0.5], [x + 13, base, 1]]); g.corpo(tr, corT, 3, 1.2);
    for (let i = 1; i < 9; i++) { const t = i / 9; g.t(x - 8 + inc * t * t, base - h * t, x + 9 + inc * t * t, base - h * t - 2, 2.4, 2); }
    for (const [a, L] of [[-2.9, 96], [-2.45, 88], [-1.9, 74], [-1.2, 74], [-0.7, 88], [-0.2, 98], [0.25, 74], [2.9, 72]]) {
      const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.6 + 24, mx = tx + Math.cos(a) * L * 0.5, my = ty + Math.sin(a) * L * 0.75 - 8;
      const f = F([[tx, ty, 1], [mx, my - 9], [ex, ey, 1], [mx + 2, my + 11]]); g.corpo(f, corF, 2.8, 0.8);
      for (let i = 1; i < 6; i++) { const t = i / 6, px = lerp(lerp(tx, mx, t), lerp(mx, ex, t), t), py = lerp(lerp(ty, my, t), lerp(my, ey, t), t); g.t(px, py, px + Math.cos(a) * 6, py + 11, 2); }
    }
    for (const [dx, dy] of [[-7, 6], [6, 8], [0, 12]]) g.peca(E(tx + dx, ty + dy, 6.4, 6.8), mix(corT, '#000000', 0.2), 2);
  }

  function arvoreSeca(g, x, base, h, dir, cor) {
    const ramo = (x0, y0, a, L, w, n) => { const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L; const f = goiva(x0, y0, x1, y1, w, g.rng.range(-L * 0.12, L * 0.12), 0.1); g.fill(f, cor); g.ink(f); if (n > 0) for (const d of [-0.55, 0.5]) ramo(lerp(x0, x1, 0.86), lerp(y0, y1, 0.86), a + d + g.rng.range(-0.15, 0.15), L * 0.66, w * 0.62, n - 1); };
    ramo(x, base, -1.57 + dir * 0.12, h * 0.46, h * 0.13, 4);
  }

  function morro(g, pts, cor, w) { const f = F(pts.concat([[BOX.x + BOX.w + 40, G + 20, 1], [BOX.x - 40, G + 20, 1]]), { passo: 12, tremor: 1.1 }); g.cut(f).fill(f, cor); if (w) g.line(f, w); return f; }

  function ondas(g, y0, y1, passo, cor, claro) {
    let l = 0; for (let y = y0; y < y1; y += passo) { l++; for (let x = BOX.x - (l % 2) * 34; x < BOX.x + BOX.w; x += 68) { const L = 34 + g.rng.range(-6, 10); const f = goiva(x, y, x + L, y, 4.6, 6, 0.5); if (g.rng.chance(0.3)) g.fill(f, claro); else g.fill(f, cor); } }
  }

  /* Chão do campo, igual em estrutura para todas as arenas */
  function chao(g, c, o) {
    o = o || {};
    const f = ret(BOX.x - 10, G, BOX.w + 20, 260); g.cut(f).fill(f, c.chao);
    g.k.fillRect(BOX.x, G - 2, BOX.w, 6.5);
    if (o.rachado) {
      for (let i = 0; i < 46; i++) { let x = g.rng.range(BOX.x, BOX.x + BOX.w), y = G + g.rng.range(16, 180); for (let k = 0; k < 4; k++) { const a = g.rng.range(0, TAU), nx = x + Math.cos(a) * g.rng.range(18, 44), ny = y + Math.sin(a) * g.rng.range(5, 15); if (ny > G + 10) { g.t(x, y, nx, ny, 3); x = nx; y = ny; } } }
    } else if (o.madeira) {
      for (let y = G + 15; y < G + 200; y += 12) { let x = BOX.x; while (x < BOX.x + BOX.w) { const L = g.rng.range(60, 210); g.fill(goiva(x, y, x + L, y + g.rng.range(-3, 3), 4.4, g.rng.range(-4, 4)), c.chao2); x += L + g.rng.range(6, 40); } }
      for (const [x, y] of [[210, G + 60], [770, G + 92], [1130, G + 44]]) for (let r = 5; r < 24; r += 6) { g.c.strokeStyle = c.chao2; g.c.lineWidth = 3; g.c.stroke(E(x, y, r * 2, r, {}).path); }
    } else for (let l = 0, y = G + 17; y < G + 210; y += 13 + l * 2, l++) for (let x = BOX.x + g.rng.range(0, 60); x < BOX.x + BOX.w; x += g.rng.range(46, 120)) g.fill(goiva(x, y, x + g.rng.range(20, 62), y + g.rng.range(-2, 2), 5 + l * 0.6, g.rng.range(-3, 3)), c.chao2);
    for (const [x, w] of [[W.GW, 6], [W.W - W.GW, 6]]) g.fill(ret(x - w / 2, G + 5, w, 15), PAPEL); // risca do gol
    g.fill(E(640, G + 13, 13, 5), PAPEL);
  }

  /* Carranca do São Francisco: cara de assustar assombração, na proa do barco */
  function carranca(g, x, y, s) {
    const X = (v) => x + v * s, Y = (v) => y + v * s, P = (l) => F(l.map((p) => [X(p[0]), Y(p[1]), p[2]]), { passo: 6 }), T = (a, b, c, d, w, q) => g.t(X(a), Y(b), X(c), Y(d), w * s, (q || 0) * s);
    const pe = P([[-20, 30], [-16, 80], [20, 122], [60, 124], [52, 70], [38, 30]]); g.corpo(pe, '#F3E3BF', 3.8, 1.4); g.borda(pe, { de: 110, ate: 230, n: 6, len: 24 * s, w: 5 });
    const ju = P([[-52, -34], [-34, -66], [6, -78], [44, -64], [62, -28], [64, 16], [56, 62], [36, 44], [-34, 40], [-58, 8]]); g.ink(ju); for (const [a, b, c, d] of [[40, -52, 56, 40], [28, -64, 50, -36], [-30, -56, -48, -10], [-10, -70, 18, -70]]) g.g(X(a), Y(b), X(c), Y(d), 3 * s, 5 * s);
    g.fill(ju, '#D8362F');
    const cara = P([[-46, -30], [-26, -52], [10, -54], [40, -38], [46, -4], [40, 34], [18, 54], [-16, 54], [-42, 32], [-50, 0]]); g.corpo(cara, '#F3E3BF', 4, 1.6);
    for (const d of [-1, 1]) { const o = E(X(-2 + d * 21), Y(-16), 14 * s, 14 * s); g.fill(E(X(-2 + d * 21), Y(-15), 18 * s, 18 * s), '#D8362F'); g.peca(o, PAPEL, 3.4); g.ink(E(X(-2 + d * 19), Y(-14), 5.6 * s, 6 * s)); T(-2 + d * 40, -34, -2 + d * 4, -27, 10, d * -9); }
    const nz = P([[-14, 10], [-8, -8], [4, -8], [11, 10], [4, 17], [-7, 17]]); g.corpo(nz, '#D8362F', 3.2, 0.8); for (const d of [-1, 1]) g.ink(E(X(-1.5 + d * 6), Y(11), 2.6 * s, 2.2 * s));
    const bo = P([[-36, 20, 1], [0, 25], [33, 19, 1], [26, 45], [0, 51], [-28, 45]]); g.peca(bo, '#7A1420', 3.4); g.dentro(bo, () => { for (let i = -3; i < 4; i++) { g.peca(reta([[X(i * 9 - 5), Y(18)], [X(i * 9 + 5), Y(18)], [X(i * 9 + 4), Y(31)], [X(i * 9 - 4), Y(31)]]), PAPEL, 1.8); } g.fill(E(X(0), Y(49), 15 * s, 8 * s), '#E8584F'); });
    for (const d of [-1, 1]) { const o = P([[d * 40 - 2, -40], [d * 56 - 2, -62, 1], [d * 54 - 2, -26]]); g.corpo(o, '#F3E3BF', 3, 0.8); }
  }

  /* ----------------------------------------------------------------- arenas -- */
  const CENAS = {
    feira(g, c) {
      raiosDeSol(g, 1010, 150, 60, 1500, 30, c.ceu2); sol(g, 1010, 150, 62, c.sol, { corPonta: '#F08A3C', w: 3 });
      nuvem(g, 160, 150, 1.1, c.sol); nuvem(g, 640, 96, 0.8, c.sol);
      const cs = ['#EFA07A', '#F3C2A2', '#8FC7B4', '#F2D58A', '#E58E78', '#A9CFC0'];
      let x = BOX.x; let i = 0; while (x < BOX.x + BOX.w) { const w = g.rng.range(82, 128); if (Math.abs(x + w / 2 - 330) > 130) casa(g, x, 520, w, g.rng.range(84, 126), mix(cs[i % 6], c.ceu, 0.22), mix(c.meio, c.ceu, 0.25)); x += w + 3; i++; }
      igreja(g, 330, 520, 1.12, mix('#FFF3DC', c.ceu, 0.12), mix('#4F8FA8', c.ceu, 0.2));
      const cr = ['#D8362F', '#2B7F8E', '#F25C78', '#3E8E4B', '#FFF1C2'];
      bandeirinhas(g, -220, 60, 420, 30, 46, cr, 23); bandeirinhas(g, 420, 30, 960, 10, 60, cr, 23); bandeirinhas(g, 960, 10, 1520, 70, 60, cr, 23);
      for (const [bx, a, b] of [[-190, '#D8362F', PAPEL], [30, '#2B7F8E', PAPEL], [480, '#F08A3C', PAPEL], [760, '#D8362F', PAPEL], [1010, '#3E8E4B', PAPEL], [1290, '#2B7F8E', PAPEL]]) barraca(g, bx, 584, 168, 92, mix(a, c.ceu, 0.12), mix(b, c.ceu, 0.12));
      chao(g, c);
    },
    praia(g, c) {
      raiosDeSol(g, 640, 330, 130, 1500, 26, c.ceu2); sol(g, 640, 318, 96, '#FFE9A6', { pontas: 0, w: 3.4 });
      nuvem(g, 210, 130, 1.3, PAPEL); nuvem(g, 1010, 100, 1.1, PAPEL); nuvem(g, 1330, 190, 0.8, PAPEL);
      const mar = ret(BOX.x - 10, 392, BOX.w + 20, 220); g.cut(mar).fill(mar, c.longe); g.k.fillRect(BOX.x, 390, BOX.w, 4); ondas(g, 408, 560, 17, c.meio, '#8FE0DC');
      const jang = (x, y, s, cor) => { const v = F([[x, y - 118 * s, 1], [x + 56 * s, y - 34 * s], [x + 44 * s, y - 14 * s, 1], [x - 6 * s, y - 12 * s, 1]]); g.corpo(v, cor, 3, 1.2); g.t(x + 4 * s, y - 96 * s, x + 36 * s, y - 18 * s, 2.4, -6 * s); g.t(x - 2 * s, y - 118 * s, x - 6 * s, y, 4); const cs = F([[x - 60 * s, y - 8 * s, 1], [x + 66 * s, y - 8 * s, 1], [x + 54 * s, y + 7 * s], [x - 48 * s, y + 7 * s]]); g.corpo(cs, '#D9A05B', 3, 1); };
      jang(180, 452, 0.9, PAPEL); jang(420, 476, 1.3, c.apoio); jang(930, 462, 1.1, '#F7C23E'); jang(1210, 480, 1.4, PAPEL);
      const ar = F([[BOX.x - 10, 548], [40, 562], [330, 548], [660, 566], [980, 550], [1290, 564], [1520, 550], [1520, 620, 1], [BOX.x - 10, 620, 1]], { passo: 14 }); g.cut(ar).fill(ar, mix(c.chao, PAPEL, 0.35)).line(ar, 3);
      const gs = (x, y, s, a, b) => { g.t(x, y, x + 3, y - 86 * s, 4); for (let i = 0; i < 6; i++) { const x0 = x + 3 + (-54 + i * 18) * s, x1 = x0 + 18 * s, h = (t) => y - 86 * s - Math.sqrt(Math.max(0, 1 - ((t - x - 3) / (54 * s)) ** 2)) * 30 * s; const f = F([[x0, y - 80 * s, 1], [x0, h(x0), 1], [x1, h(x1), 1], [x1, y - 80 * s, 1], [(x0 + x1) / 2, y - 74 * s]]); g.peca(f, i % 2 ? a : b, 2.4); } };
      gs(330, 588, 0.95, c.apoio, PAPEL); gs(860, 590, 1, '#F7C23E', PAPEL); gs(560, 586, 0.8, '#2B6FA3', PAPEL);
      coqueiro(g, -40, 596, 330, 74, '#A66A3C', '#2F8F5B'); coqueiro(g, 1330, 596, 356, -84, '#A66A3C', '#2F8F5B'); coqueiro(g, 1420, 596, 268, 30, '#A66A3C', '#3BA067');
      chao(g, c);
    },
    caatinga(g, c) {
      raiosDeSol(g, 640, 232, 160, 1500, 36, c.ceu2, 0.46); sol(g, 640, 232, 118, c.sol, { corPonta: '#F7A83C', w: 3.6 });
      morro(g, [[BOX.x - 40, 470], [-40, 410], [140, 446], [330, 392], [560, 450], [800, 402], [1000, 452], [1220, 388], [1540, 462]], c.longe, 3);
      for (const [x, h] of [[-90, 120], [96, 84], [410, 96], [905, 88], [1120, 116], [1390, 96]]) mandacaru(g, x, 470, h, mix(c.longe, '#2F7D4F', 0.45), 2.6);
      const f = morro(g, [[BOX.x - 40, 520], [120, 496], [420, 522], [700, 500], [980, 524], [1250, 498], [1540, 520]], mix(c.meio, c.longe, 0.35), 3); g.trama(f, { ang: 2, esp: 16, len: 40, w: 3 });
      for (const [x, h] of [[-130, 210], [250, 170], [1040, 186], [1370, 226]]) mandacaru(g, x, 590, h, '#2F7D4F', 3.4);
      const ub = (x, y, s) => { g.t(x - 30 * s, y + 4 * s, x, y, 7 * s, 9 * s); g.t(x, y, x + 32 * s, y - 2 * s, 7 * s, 9 * s); }; ub(280, 120, 1); ub(360, 172, 0.7); ub(980, 104, 0.9);
      for (let x = BOX.x; x < 1520; x += 92) g.t(x, 594, x + g.rng.range(-4, 4), 536, 8); g.t(BOX.x, 552, 1520, 556, 3); g.t(BOX.x, 572, 1520, 570, 3);
      const cv = F([[700, 520], [716, 506], [738, 506], [754, 520], [746, 540], [736, 566], [718, 566], [708, 540]]); g.corpo(cv, PAPEL, 3.2); g.ink(E(718, 528, 5, 6)); g.ink(E(738, 528, 5, 6)); for (const d of [-1, 1]) { const h = F([[727 + d * 24, 516], [727 + d * 50, 500], [727 + d * 52, 478, 1], [727 + d * 40, 494], [727 + d * 20, 504]]); g.corpo(h, '#EADBB8', 2.8, 0.8); }
      chao(g, c, { rachado: true });
    },
    rio(g, c) {
      nuvem(g, 150, 150, 1.5, c.sol); nuvem(g, 560, 96, 1.1, c.sol); nuvem(g, 1000, 162, 1.7, c.sol); nuvem(g, 1370, 90, 1, c.sol); sol(g, 860, 210, 50, '#FFE08A', { corPonta: '#F7B53C', w: 2.8 });
      for (const [x, y, s] of [[420, 214, 1], [478, 188, 0.8], [360, 184, 0.7], [1160, 246, 0.9]]) { g.t(x - 32 * s, y - 9 * s, x, y, 7 * s, 8 * s); g.t(x, y, x + 34 * s, y - 13 * s, 7 * s, 8 * s); g.t(x - 4 * s, y + 1, x + 15 * s, y + 6 * s, 5 * s); }
      const cn = F([[BOX.x - 20, 300, 1], [-60, 292], [0, 330, 1], [90, 322], [120, 372, 1], [250, 366], [300, 420, 1], [BOX.x - 20, 440, 1]], { passo: 14 }); g.corpo(cn, mix('#D98A5B', c.ceu, 0.25), 3); g.trama(cn, { ang: 3, esp: 17, len: 60, w: 3.4 });
      const cd = F([[1520, 286, 1], [1330, 296], [1290, 342, 1], [1170, 338], [1130, 388, 1], [1010, 384], [960, 424, 1], [1520, 440, 1]], { passo: 14 }); g.corpo(cd, mix('#D98A5B', c.ceu, 0.25), 3); g.trama(cd, { ang: -3, esp: 17, len: 60, w: 3.4 });
      const ag = ret(BOX.x - 10, 418, BOX.w + 20, 200); g.cut(ag).fill(ag, c.longe); g.k.fillRect(BOX.x, 416, BOX.w, 3.6); ondas(g, 434, 596, 17, c.meio, '#CDEBF8');
      // barco com carranca
      const cs = F([[268, 446, 1], [340, 462], [640, 466], [910, 454, 1], [882, 520], [640, 560], [380, 556], [306, 510]]); g.corpo(cs, '#D8362F', 3.8); g.t(306, 484, 890, 478, 4, 14); g.fill(goiva(336, 474, 890, 466, 7, 8), PAPEL);
      const cb = ret(478, 376, 300, 86); g.corpo(cb, '#F2D58A', 3.4); for (let i = 0; i < 5; i++) { const j = ret(496 + i * 56, 394, 34, 34); g.peca(j, c.meio, 2.8); } const tl = reta([[454, 378], [478, 350], [780, 350], [806, 378]]); g.corpo(tl, '#2F8F5B', 3.4); for (let i = 0; i < 10; i++) g.t(484 + i * 31, 374, 492 + i * 30, 354, 2.4);
      carranca(g, 248, 398, 1);
      chao(g, c);
    },
    mata(g, c) {
      raiosDeSol(g, 640, -120, 40, 1300, 22, mix(c.ceu, c.sol, 0.32), 0.34);
      const tronco = (x, w, cor, lw, lados) => { const f = F([[x - w * 0.9, 612, 1], [x - w * 0.5, 540], [x - w * 0.42, 300], [x - w * 0.6, -90, 1], [x + w * 0.6, -90, 1], [x + w * 0.42, 300], [x + w * 0.55, 540], [x + w, 612, 1]], { passo: 14, tremor: 1.4 }); g.corpo(f, cor, lw, lados); g.trama(f, { ang: 90, esp: w * 0.2, len: 70, w: 3 }); };
      let i = 0; for (let x = BOX.x + 20; x < 1520; x += g.rng.range(74, 118)) { tronco(x, g.rng.range(26, 40), mix(c.longe, c.ceu, 0.42), 2.4, 0.6); i++; }
      const olhos = (x, y, s) => { for (const d of [-1, 1]) { const o = F([[x + d * 10 * s - 8 * s, y, 1], [x + d * 10 * s, y - 6 * s], [x + d * 10 * s + 8 * s, y, 1], [x + d * 10 * s, y + 5 * s]]); g.fill(o, '#F7E27A'); g.ink(E(x + d * 10 * s, y, 2 * s, 4 * s)); } };
      const cp = (y, cor, w) => { const p = [[BOX.x - 20, y]]; for (let x = BOX.x; x <= 1520; x += 58) p.push([x, y + g.rng.range(-8, 34) + (Math.round(x / 58) % 2) * 26]); const f = F([[BOX.x - 20, -100, 1], [1540, -100, 1]].concat(p.reverse()), { passo: 10, tremor: 1.2 }); g.cut(f).fill(f, cor).line(f, w); g.trama(f, { ang: 66, esp: 24, len: 30, w: 4 }); };
      const mg = F([[BOX.x - 20, 616, 1]].concat(Array.from({ length: 31 }, (_, k) => [BOX.x + k * 58, 520 + g.rng.range(-26, 20)])).concat([[1540, 616, 1]]), { passo: 10 }); g.cut(mg).fill(mg, c.longe).line(mg, 3); g.trama(mg, { ang: 72, esp: 22, len: 34, w: 3.6 });
      for (const [x, y, s] of [[120, 470, 1.1], [505, 430, 0.8], [770, 486, 1.2], [1180, 448, 1]]) { const h = E(x, y, 34 * s, 26 * s); g.ink(h); g.fill(h, c.meio); g.cut(E(x, y, 26 * s, 14 * s)); g.fill(E(x, y, 26 * s, 14 * s), c.meio); olhos(x, y, s * 1.15); }
      for (const [x, w] of [[-120, 92], [250, 74], [1010, 78], [1390, 98]]) tronco(x, w, c.meio, 3.8, 2);
      cp(66, c.meio, 3.6);
      for (const [x, s] of [[390, 1], [640, 0.8], [880, 1.1]]) { const ch = F([[x - 26 * s, 582, 1], [x - 18 * s, 562 - 14 * s], [x, 552 - 16 * s], [x + 18 * s, 562 - 14 * s], [x + 26 * s, 582, 1]]); g.corpo(ret(x - 7 * s, 578, 14 * s, 26), PAPEL, 2.8); g.corpo(ch, c.apoio, 3.2); for (const [dx, dy] of [[-10, -8], [4, -18], [12, -5]]) g.fill(E(x + dx * s, 580 + dy * s, 3.6 * s, 3 * s), PAPEL); }
      chao(g, c);
    },
    saojoao(g, c) {
      for (let i = 0; i < 90; i++) { const x = g.rng.range(BOX.x, 1500), y = g.rng.range(-70, 340), s = g.rng.range(2.4, 6); g.fill(goiva(x - s, y, x + s, y, s * 0.5), c.sol); g.fill(goiva(x, y - s, x, y + s, s * 0.5), c.sol); }
      sol(g, 1108, 258, 60, c.sol, { pontas: 0, w: 3.2 });
      morro(g, [[BOX.x - 40, 452], [80, 402], [360, 440], [640, 396], [900, 442], [1200, 400], [1540, 446]], c.longe, 3);
      const cs = ['#E0667E', '#F0A35B', '#6FB3B0', '#D9C27A', '#B07CC6']; let x = BOX.x, i = 0; while (x < 1500) { const w = g.rng.range(92, 132); if (Math.abs(x + w / 2 - 640) > 150) casa(g, x, 560, w, g.rng.range(90, 124), mix(cs[i % 5], c.ceu, 0.3), '#FFE08A'); x += w + 6; i++; }
      const cr = ['#F25C78', '#F7C23E', '#58C2C4', '#FFF1C2', '#7FBF5A'];
      for (const [a, b, d, e, h] of [[-220, 20, 330, 120, 40], [330, 120, 950, 96, 74], [950, 96, 1520, 20, 46], [-220, 170, 300, 60, 40], [300, 60, 980, 30, 60], [980, 30, 1520, 190, 40]]) bandeirinhas(g, a, b, d, e, h, cr, 26);
      const bal = (x, y, s, a, b) => { const f = F([[x - 14 * s, y + 44 * s, 1], [x - 36 * s, y + 4 * s], [x - 22 * s, y - 28 * s], [x, y - 42 * s, 1], [x + 22 * s, y - 28 * s], [x + 36 * s, y + 4 * s], [x + 14 * s, y + 44 * s, 1]]); g.corpo(f, a, 3, 1); const m = F([[x - 12 * s, y - 34 * s, 1], [x - 14 * s, y], [x - 6 * s, y + 44 * s, 1], [x + 6 * s, y + 44 * s, 1], [x + 14 * s, y], [x + 12 * s, y - 34 * s, 1]]); g.peca(m, b, 2.4); g.t(x, y - 42 * s, x, y - 74 * s, 2.4); };
      bal(210, 200, 1, '#F25C78', '#F7C23E'); bal(560, 236, 0.8, '#58C2C4', '#FFF1C2'); bal(840, 214, 0.9, '#F7C23E', '#F25C78');
      for (let k = 0; k < 6; k++) { // fogueira armada em grade, mais alta que a plateia
        const y = 592 - k * 22, w = 74 - k * 4;
        if (k % 2) for (const d of [-1, 0, 1]) { const e = E(640 + d * (w - 14), y, 13, 12); g.corpo(e, '#D9A05B', 3); g.line(E(640 + d * (w - 14), y, 6, 5.5), 1.8); }
        else { const t = F([[640 - w, y - 9], [640 + w, y - 11], [640 + w + 5, y], [640 + w, y + 9], [640 - w, y + 10], [640 - w - 5, y]]); g.corpo(t, '#9A5B34', 3); g.t(640 - w + 10, y - 1, 640 + w - 16, y - 3, 2.4, 2); }
      }
      chao(g, c);
    },
    encruzilhada(g, c) {
      raiosDeSol(g, 640, 210, 140, 1500, 40, c.ceu2, 0.4);
      const l = E(640, 206, 130, 130, { n: 40 }); g.corpo(l, c.sol, 4); g.borda(l, { de: 100, ate: 260, n: 20, len: 34, w: 7 });
      for (const [x, y, r] of [[598, 176, 23], [676, 174, 25]]) g.ink(E(x, y, r, r * 1.12)); g.ink(reta([[634, 208], [648, 208], [654, 230], [628, 230]])); // a lua é uma caveira
      const bc = F([[584, 250], [640, 262], [700, 248], [694, 274], [640, 288], [590, 276]]); g.ink(bc); for (let i = 0; i < 6; i++) g.cut(ret(594 + i * 17, 250, 11, 30));
      nuvem(g, 260, 190, 1.4, mix(c.ceu2, c.sol, 0.25)); nuvem(g, 1040, 130, 1.5, mix(c.ceu2, c.sol, 0.25));
      const mr = morro(g, [[BOX.x - 40, 470], [60, 430], [330, 476], [640, 440], [930, 478], [1230, 430], [1540, 470]], c.longe, 3.4); g.trama(mr, { ang: 0, esp: 20, len: 60, w: 3 });
      for (const [x, h, d] of [[-90, 420, 1], [210, 250, -1], [1060, 270, 1], [1380, 440, -1]]) arvoreSeca(g, x, 598, h, d, c.meio);
      const lap = (x, w, h) => { const f = F([[x - w, 596, 1], [x - w, 596 - h * 0.6, 1], [x, 596 - h], [x + w, 596 - h * 0.6, 1], [x + w, 596, 1]]); g.corpo(f, mix(c.longe, c.sol, 0.35), 3.4); g.borda(f, { de: 110, ate: 230, n: 6, len: w * 0.6, w: 4 }); cruz(g, x, 596 - h * 0.34, h * 0.36); };
      lap(90, 26, 70); lap(330, 30, 92); lap(470, 22, 58); lap(880, 28, 82); lap(1190, 26, 66);
      g.t(700, 600, 694, 420, 12, 0, 0.5); for (const [y, d, w] of [[448, 1, 92], [486, -1, 84]]) { const p = reta(d > 0 ? [[684, y - 14], [684 + w, y - 14], [700 + w, y], [684 + w, y + 14], [684, y + 14]] : [[708, y - 14], [708 - w, y - 14], [692 - w, y], [708 - w, y + 14], [708, y + 14]]); g.corpo(p, mix(c.longe, c.apoio, 0.4), 3.2); g.t(696, y, 696 + d * w * 0.8, y, 3, 1); }
      chao(g, c);
    },
    oficina(g, c) {
      g.trama(ret(BOX.x, BOX.y, BOX.w, 700), { ang: 0, esp: 26, len: 120, w: 2.4, cor: c.ceu2 });
      // folhetos gigantes no barbante
      const cor = ['#F28FA6', '#F7C23E', '#7CC9A0', '#8CCBE8', '#F4845C', '#F28FA6', '#F7C23E'], cx = [-130, 110, 350, 930, 1170, 1410];
      let ant = null; for (let i = 0; i <= 30; i++) { const x = BOX.x + (i * BOX.w) / 30, y = 74 + Math.sin(i * 0.52) * 16; if (ant) g.t(ant[0], ant[1], x, y, 5); ant = [x, y]; }
      cx.forEach((x, i) => {
        const y = 92, r = ret(x - 88, y, 176, 246); g.corpo(r, cor[i], 4.4, 2.4); const q = ret(x - 72, y + 62, 144, 166); g.fill(q, mix(cor[i], PAPEL, 0.55)).line(q, 3);
        for (const k of [0, 1]) { g.k.fillRect(x - 58 + k * 10, y + 20 + k * 17, 116 - k * 20, 9); }
        const p = ret(x - 5, y - 20, 11, 30); g.corpo(p, '#D9A05B', 2.8, 0.6);
        if (i % 3 === 0) { sol(g, x, y + 146, 36, '#FFF1C2', { corPonta: c.apoio, w: 2.4 }); } else if (i % 3 === 1) mandacaru(g, x, y + 222, 128, '#7CBF8A', 3); else { g.t(x - 54, y + 196, x + 54, y + 196, 5, 6); const b = E(x, y + 140, 34, 34); g.corpo(b, PAPEL, 3.4); const h = Wd.reta(Array.from({ length: 5 }, (_, k) => [x + Math.cos(k * 1.2566 - 1.57) * 13, y + 140 + Math.sin(k * 1.2566 - 1.57) * 13])); g.ink(h); for (let k = 0; k < 5; k++) g.t(x + Math.cos(k * 1.2566 - 1.57) * 13, y + 140 + Math.sin(k * 1.2566 - 1.57) * 13, x + Math.cos(k * 1.2566 - 1.57) * 33, y + 140 + Math.sin(k * 1.2566 - 1.57) * 33, 3); }
      });
      // goivas e rolo
      const gv = (x, a, cb) => { for (const q of [g.c, g.k]) { q.save(); q.translate(x, 402); q.rotate(a); } const h = F([[-15, 0, 1], [-19, 60], [-13, 118], [13, 118], [19, 60], [15, 0, 1]]); g.corpo(h, cb, 3.8); g.corpo(ret(-15, -10, 30, 14), '#F7C23E', 3); const l = reta([[-9, -10], [-9, -92], [0, -118], [9, -92], [9, -10]]); g.corpo(l, '#D5DADF', 3.4); g.t(0, -14, 0, -104, 3); for (const q of [g.c, g.k]) q.restore(); };
      gv(560, -0.22, c.meio); gv(640, 0.06, c.apoio); gv(720, 0.3, '#3E8E4B');
      const ms = ret(BOX.x - 10, 506, BOX.w + 20, 100); g.corpo(ms, c.longe, 4); g.trama(ms, { ang: 0, esp: 11, len: 90, w: 2.6 });
      'PELEJADOSCABEÇUDOS'.split('').forEach((l, i) => { const x = BOX.x + 28 + i * 98, b = ret(x, 450, 62, 60); g.corpo(b, i % 2 ? '#E9B872' : '#D9A05B', 3.4); g.k.font = '900 46px "Londrina Solid", "Arial Black", sans-serif'; g.k.textAlign = 'center'; g.k.fillText(l, x + 31, 496); });
      chao(g, c, { madeira: true });
    },
  };

  const cacheFundo = new Map();
  function fundo(id, esc) {
    const k = id + '@' + esc.toFixed(2);
    if (cacheFundo.has(k)) return cacheFundo.get(k);
    if (cacheFundo.size > 1) cacheFundo.delete(cacheFundo.keys().next().value); // guarda no máximo dois
    const a = PJ.ARENA[id], g = new Print(BOX.w, BOX.h, esc, { ox: -BOX.x, oy: -BOX.y, seed: id.length * 31 + 3 });
    g.c.fillStyle = a.cor.ceu; g.c.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
    CENAS[id](g, a.cor);
    const out = { canvas: g.finish({ tinta: mix(a.cor.meio, TINTA, id === 'oficina' ? 0.72 : a.noite ? 0.35 : 0.3), sal: 0.012, desvio: [1.4, -1.1] }), box: BOX };
    cacheFundo.set(k, out);
    return out;
  }

  /* Plateia: três fileiras de cabeçudos que balançam em tempos diferentes */
  function plateia(id, esc) {
    const a = PJ.ARENA[id], c = a.cor, n = 3, H = 120, filas = [], semente = id.split('').reduce((v, l) => (v * 31 + l.charCodeAt(0)) % 9973, 7);
    const assombro = id === 'encruzilhada', bicho = id === 'mata';
    for (let f = 0; f < n; f++) {
      const g = new Print(BOX.w, H, esc, { ox: -BOX.x, oy: H - 6, seed: semente + f * 7 }), rng = g.rng;
      const escuro = mix(c.meio, TINTA, 0.18 + f * 0.14); let placa = f > 0;
      for (let x = BOX.x + f * 26; x < BOX.x + BOX.w; x += rng.range(58, 92)) {
        const s = rng.range(0.82, 1.1), y = -22 - (n - 1 - f) * 15, r = 21 * s, cor = mix(rng.pick(['#C98A5B', '#8C5030', '#E0AE84', '#6B4230', c.apoio, c.sol]), escuro, 0.45 - f * 0.06);
        const corpo = F([[x - 21 * s, 10, 1], [x - 19 * s, y + 22 * s], [x, y + 14 * s], [x + 19 * s, y + 22 * s], [x + 21 * s, 10, 1]]); g.corpo(corpo, mix(rng.pick([c.apoio, c.ceu, c.sol, '#D8362F', '#2B7F8E', '#F7C23E']), escuro, 0.42), 2.8, 0.8);
        if (rng.chance(0.3)) for (const d of rng.chance(0.5) ? [-1, 1] : [1]) { g.t(x + d * 16 * s, y + 24 * s, x + d * 30 * s, y - 24 * s, 8, d * -5); }
        const cab = assombro ? F([[x - r, y - 2], [x - r * 0.8, y - r], [x, y - r * 1.2], [x + r * 0.8, y - r], [x + r, y - 2], [x + r * 0.6, y + r * 0.7], [x - r * 0.6, y + r * 0.7]]) : E(x, y, r, r * 1.08); g.corpo(cab, assombro ? mix('#FFE9EF', escuro, 0.2) : cor, 3, 0.8);
        if (assombro) { g.ink(E(x - 7 * s, y - 3, 5 * s, 6 * s)); g.ink(E(x + 8 * s, y - 3, 5 * s, 6 * s)); for (let i = -2; i < 3; i++) g.t(x + i * 4 * s, y + 8 * s, x + i * 4 * s, y + 14 * s, 1.8); }
        else { g.ink(E(x - 6 * s, y - 2, 2.4 * s, 3 * s)); g.ink(E(x + 8 * s, y - 2, 2.4 * s, 3 * s)); if (rng.chance(0.55)) g.ink(E(x + 1, y + 10 * s, 5.4 * s, 4.4 * s)); else g.t(x - 7 * s, y + 8 * s, x + 9 * s, y + 8 * s, 3, 5); }
        const q = rng.next();
        if (assombro) continue;
        if (bicho && q < 0.5) { for (const d of [-1, 1]) { const o = reta([[x + d * 6 * s, y - r * 0.85], [x + d * 20 * s, y - r * 1.65], [x + d * 17 * s, y - r * 0.5]]); g.corpo(o, cor, 2.6, 0.6); } }
        else if (q < 0.34) { const h = F([[x - 34 * s, y - 13 * s], [x, y - 17 * s], [x + 34 * s, y - 13 * s], [x + 17 * s, y - 20 * s], [x + 13 * s, y - 36 * s], [x - 13 * s, y - 36 * s], [x - 17 * s, y - 20 * s]]); g.corpo(h, mix(rng.pick(['#F3CF6B', '#B4602B', c.sol]), escuro, 0.3), 2.8, 0.8); }
        else if (q < 0.52) { const h = F([[x - r, y - 4, 1], [x - r * 0.9, y - r], [x, y - r * 1.36], [x + r * 0.9, y - r], [x + r, y - 4, 1], [x, y - 12 * s]]); g.ink(h); g.fill(h, escuro); }
        else if (q < 0.575 && !placa) { // cartaz pintado à mão
          placa = true; const b = ret(x - 37, y - 66, 74, 31); g.corpo(b, mix(c.sol, escuro, 0.12), 2.8, 0.8); g.t(x - 30, y - 36, x - 22, y, 4); g.t(x + 30, y - 36, x + 22, y, 4);
          g.k.font = '900 23px "Londrina Solid", "Arial Black", sans-serif'; g.k.textAlign = 'center'; g.k.fillText(rng.pick(['GOL!', 'OXE!', 'EITA!', 'VAI!', 'ARRE!', 'BORA!']), x, y - 42);
        } else if (q > 0.86) placa = false;
      }
      filas.push(g.finish({ tinta: mix(c.meio, TINTA, 0.55), sal: 0.01 }));
    }
    return { filas, x: BOX.x, w: BOX.w, h: H, base: H - 6 };
  }

  /* Trave: o fundo (rede) vai atrás dos jogadores; poste e travessão, na frente.
   * Desenhada para o lado esquerdo; o direito é espelhado. */
  function trave(esc) {
    const w = 190, h = 270, op = { ox: 40, oy: 250 }, topo = -W.GH, gw = W.GW;
    const t = new Print(w, h, esc, op);
    const rede = F([[-30, 0, 1], [-14, topo - W.ROOF, 1], [gw, topo, 1], [gw, 0, 1]], { passo: 20, tremor: 0.4 });
    t.c.globalAlpha = 0.34; t.fill(rede, PAPEL); t.c.globalAlpha = 1;
    t.dentro(rede, () => { for (let i = -6; i < 18; i++) { const a = goiva(-60 + i * 17, 10, 20 + i * 17, -260, 2.6, -8, 0.5), b = goiva(-70 + i * 17, -260, 30 + i * 17, 10, 2.6, 8, 0.5); t.risco(a, PAPEL, 2.2); t.risco(b, PAPEL, 2.2); t.ink(a); t.ink(b); } });
    t.t(-30, 2, -14, topo - W.ROOF, 7, 0, 0.5);
    const f = new Print(w, h, esc, op);
    const po = F([[gw - 6, 4, 1], [gw - 6, topo, 1], [gw + 6, topo, 1], [gw + 6, 4, 1]], { passo: 30, tremor: 0.4 }); f.corpo(po, PAPEL, 3.6, 1);
    for (const y of [-26, -70, -116, -160]) f.t(gw - 6, y, gw + 6, y - 3, 5);
    const tv = reta([[-20, topo - W.ROOF - 9], [gw + 4, topo - 7.5], [gw + 8, topo], [gw + 4, topo + 7.5], [-20, topo - W.ROOF + 7]], { passo: 22, tremor: 0.4 }); f.corpo(tv, PAPEL, 3.8, 1); for (const x of [4, 34, 64]) f.t(x, topo - W.ROOF * (1 - x / gw) - 8, x + 4, topo - W.ROOF * (1 - x / gw) + 7, 5);
    return { tras: t.finish({ sal: 0.004, desvio: [0, 0] }), frente: f.finish({ sal: 0.012, halo: PAPEL, haloW: 1.6 }), ox: 40, oy: 250, w, h };
  }

  PJ.Scenery = { BOX, fundo, plateia, trave, sol, nuvem, bandeirinhas, mandacaru, raiosDeSol, arvoreSeca, casa, igreja, coqueiro, morro, mix, limpaCache: () => cacheFundo.clear() };
})(globalThis.PJ);
