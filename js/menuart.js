/* ============================================================================
 * Arte dos menus — capas de folheto, molduras entalhadas, título e figuras.
 * Usa as mesmas goivas do jogo (woodcut.js); devolve canvas prontos para pôr
 * na página, já no tamanho e na densidade da tela.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const Wd = PJ.Wood, { TINTA, PAPEL, Print, forma: F, elipse: E, ret, reta, goiva, novoCanvas, carimbo } = Wd, Po = PJ.Portraits, Sc = PJ.Scenery, Cr = PJ.Critters;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
  const cache = new Map();
  const guarda = (k, fn) => { if (!cache.has(k)) { if (cache.size > 160) cache.delete(cache.keys().next().value); cache.set(k, fn()); } return cache.get(k); };

  /* Cópia de um canvas guardado, para o mesmo desenho aparecer em dois lugares */
  function copia(src, w, h, o) {
    o = o || {}; const c = novoCanvas(src.width, src.height), x = c.getContext('2d'); if (o.vira) { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(src, 0, 0);
    c.style.width = w + 'px'; c.style.height = h + 'px'; c.setAttribute('aria-hidden', 'true'); if (o.cls) c.className = o.cls; return c;
  }

  /* --------------------------------------------------------------- cabeças --- */
  // onde está o desenho dentro do quadro do retrato, em unidades do retrato
  const caixa = (id, ex, o) => guarda(['cx', id, ex, (o.itens || []).join('.')].join('|'), () => {
    const e = 0.5, s = Po.cabeca(id, ex, e, { itens: o.itens }), w = s.width, h = s.height, d = s.getContext('2d').getImageData(0, 0, w, h).data; let l = w, t = h, r = 0, b = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 30) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
    return { x: l / e - 3, y: t / e - 3, w: (r - l) / e + 8, h: (b - t) / e + 8 };
  });
  /* Retrato aparado: a cabeça enche um quadrado, apoiada embaixo */
  function cabecaSrc(id, tam, o) {
    const ex = o.expr || 'normal', k = ['cab', id, tam, ex, o.enc ? 1 : 0, (o.itens || []).join('.')].join('|');
    return guarda(k, () => {
      const B = caixa(id, ex, o), n = tam * dpr(), k = n / Math.max(B.w, B.h), e = Math.min(4, k), s = Po.cabeca(id, ex, e, { enc: o.enc, itens: o.itens }), c = novoCanvas(n, n);
      c.getContext('2d').drawImage(s, B.x * e, B.y * e, B.w * e, B.h * e, (n - B.w * k) / 2, n - B.h * k, B.w * k, B.h * k); return c;
    });
  }
  const cabeca = (id, tam, o) => { o = o || {}; return copia(cabecaSrc(id, tam, o), tam, tam, o); };
  /* Silhueta de quem ainda está trancado */
  function sombra(id, tam, cor) { return copia(guarda(['som', id, tam, cor].join('|'), () => Wd.tinge(cabecaSrc(id, tam, {}), cor || TINTA)), tam, tam); }

  const item = (id, tam) => { const s = guarda(['it', id, tam].join('|'), () => Po.icone(id, (tam / 120) * dpr())); return copia(s, tam, (tam * s.height) / s.width); };
  const pet = (id, n, tam) => copia(guarda(['pet', id, n, tam].join('|'), () => Cr.pet(id, n, (tam / Cr.BX.w) * dpr())), tam, (tam * Cr.BX.h) / Cr.BX.w);
  const conto = (tam) => copia(guarda('conto' + tam, () => Cr.conto((tam / 48) * dpr())), tam, tam, { cls: 'moeda' });
  const taca = (tam, cor) => copia(guarda('taca' + tam + cor, () => Cr.taca((tam / 120) * dpr(), cor)), tam, (tam * 140) / 120);
  const bola = (tam) => copia(guarda('bola' + tam, () => Cr.bola((tam / 60) * dpr())), tam, tam);
  function letreiro(txt, tam, o) { o = o || {}; const e = Math.min(2, dpr()), s = guarda('let' + txt + tam + JSON.stringify(o), () => carimbo(txt, tam, e, o)); const c = copia(s, s.width / e, s.height / e); c.dataset.w = s.width / e; return c; }

  function sol(tam, cor, ponta) { return copia(guarda('sol' + tam + cor, () => { const g = new Print(200, 200, (tam / 200) * dpr(), { ox: 100, oy: 100, seed: 9 }); Sc.sol(g, 0, 0, 64, cor || '#FFF1C2', { corPonta: ponta || '#F0633B', w: 3.4 }); return g.finish({ sal: 0.012 }); }), tam, tam); }

  /* ---------------------------------------------- molduras em CSS (border-image) */
  function bloco(cor, tinta, borda, seed) {
    const g = new Print(96, 96, 2, { seed: seed || 5 }), r = g.rng, q = (v) => v + r.range(-1.3, 1.3), n = 7, p = [], a = 4, b = 92, L = b - a;
    for (let i = 0; i < n; i++) p.push([a + (L * i) / n, q(a)]); for (let i = 0; i < n; i++) p.push([q(b), a + (L * i) / n]); for (let i = 0; i < n; i++) p.push([b - (L * i) / n, q(b)]); for (let i = 0; i < n; i++) p.push([q(a), b - (L * i) / n]);
    const f = reta(p, { tremor: 0.3, passo: 9 }); g.fill(f, cor); if (borda) g.line(f, borda);
    if (!borda) for (let i = 0; i < 8; i++) { // lascas só na beirada
      const t = r.range(12, 78), l = i % 4 < 2 ? 5.4 : 90.6; g.c.globalCompositeOperation = 'destination-out'; g.c.fill((i % 2 ? goiva(t, l, t + r.range(6, 13), l + 0.6, 1.8) : goiva(l, t, l + 0.6, t + r.range(6, 13), 1.8)).path); g.c.globalCompositeOperation = 'source-over';
    }
    return g.finish({ sal: borda ? 0.006 : 0, desvio: borda ? [1, -0.8] : [0, 0], tinta: tinta }).toDataURL();
  }
  function prepara() {
    const s = document.documentElement.style, P = { tinta: [TINTA, null, 0], papel: [PAPEL, null, 3.4], amarelo: ['#F7C23E', null, 3.4], vermelho: ['#D8362F', null, 3.4], creme: ['#F3E6C6', null, 2.6], fino: ['#FFF8E7', null, 2.2] };
    let i = 3; for (const k in P) s.setProperty('--bloco-' + k, `url(${bloco(P[k][0], P[k][1], P[k][2], i++)})`);
    s.setProperty('--veio', `url(${veio()})`);
  }
  /* Moldura na cor pedida (papel de cada personagem ou modo) */
  const blocos = new Map();
  function blocoDe(cor) { if (!blocos.has(cor)) blocos.set(cor, `url(${bloco(cor, null, 3.4, 11 + blocos.size)})`); return blocos.get(cor); }
  /* Veio da madeira: riscos finos de goiva que se repetem sem emenda */
  function veio() {
    const n = 420, c = novoCanvas(n, n), x = c.getContext('2d'), r = new PJ.RNG(41); x.fillStyle = TINTA;
    for (let i = 0; i < 46; i++) { const px = r.range(0, n), py = r.range(0, n), L = r.range(40, 190), q = r.range(-5, 5), w = r.range(0.8, 2.1); x.globalAlpha = r.range(0.05, 0.13); for (const dx of [0, -n]) for (const dy of [0, -n]) { x.save(); x.translate(dx, dy); x.fill(goiva(px, py, px + L, py + q, w, r.range(-4, 4)).path); x.restore(); } }
    return c.toDataURL();
  }

  /* ------------------------------------------------------- capas de folheto --- */
  const W = 220, H = 200;
  const CAPAS = {
    arcade: { c: ['#F2B632', '#F9D36B'], fn(g) { g.c.fillStyle = '#C9673D'; g.c.fillRect(0, 150, W, 60); const e = F([[84, 150, 1], [136, 150, 1], [214, 204, 1], [6, 204, 1]]); g.corpo(e, '#8A4A2C', 3); for (const [y, h, w] of [[158, 8, 5], [172, 11, 8], [190, 14, 11]]) g.fill(reta([[110 - w / 2, y], [110 + w / 2, y], [110 + w * 0.7, y + h], [110 - w * 0.7, y + h]]), PAPEL); g.k.fillRect(0, 148, W, 4); Sc.mandacaru(g, 28, 152, 66, '#2F7D4F', 2.8); Sc.mandacaru(g, 196, 152, 50, '#2F7D4F', 2.6); }, x(q) { q('mapinguari', 110, 84, 156); q('vaqueiro', 58, 166, 62); } },
    torneio: { c: ['#E35B4B', '#EE8171'], fn() {}, x(q, c) { c(Cr.taca, 110, 98, 132, 154); q('saci', 38, 164, 74); q('cuca', 182, 164, 74, true); } },
    copa: { c: ['#58A9D6', '#85C4E6'], fn(g) { Sc.bandeirinhas(g, -10, 18, 230, 14, 14, ['#D8362F', '#F7C23E', PAPEL, '#3E8E4B'], 18); g.c.fillStyle = '#C98A4B'; g.c.fillRect(0, 160, W, 50); g.k.fillRect(0, 158, W, 4); }, x(q, c) { c(Cr.taca, 110, 92, 96, 112); [['iara', 26], ['boto', 68], ['mandacaru', 110], ['boitata', 154], ['lobisomem', 196]].forEach(([i, x], k) => q(i, x, 172 - (k % 2) * 6, 62, k > 2)); } },
    liga: { c: ['#5FB88C', '#8ACFAC'], fn(g) { const p = ret(102, 26, 16, 176); g.corpo(p, '#D9A05B', 3.2); g.trama(p, { ang: 90, esp: 5, len: 30, w: 1.8 }); const b = F([[118, 14, 1], [168, 22], [150, 34], [166, 48, 1], [118, 46, 1]]); g.corpo(b, '#D8362F', 3); g.corpo(E(110, 14, 10, 10), '#F7C23E', 3); }, x(q) { q('boitata', 136, 164, 74, true); q('rendeira', 82, 116, 74); q('curupira', 140, 76, 70, true); } }, // pau de sebo
    sobrevive: { c: ['#F08A3C', '#F7AE72'], fn(g) { g.c.fillStyle = '#8C3C1D'; g.c.fillRect(0, 166, W, 40); g.k.fillRect(0, 164, W, 4); }, x(q) { [['cuca', 208], ['lobisomem', 184], ['mula', 160], ['boto', 136]].forEach(([i, x], k) => q(i, x, 128 - (3 - k) * 14 + 14, 78 - (3 - k) * 5, true)); q('saci', 50, 138, 104); } },
    briga: { c: ['#C9673D', '#DE8A62'], fn(g) { const e = reta(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.283, r = i % 2 ? 50 : 92 + (i % 3) * 8; return [110 + Math.cos(a) * r, 98 + Math.sin(a) * r]; })); g.corpo(e, '#F7C23E', 4); }, x(q) { q('lobisomem', 58, 104, 124, false, 'grito'); q('curupira', 162, 108, 124, true, 'dor'); } },
    noites: { c: ['#8E3A6E', '#A9558A'], fn(g) { const l = E(110, 78, 56, 56, { n: 30 }); g.corpo(l, '#FFE9EF', 3.6); g.ink(E(92, 66, 11, 13)); g.ink(E(126, 65, 12, 13)); g.ink(reta([[106, 80], [113, 80], [116, 90], [102, 90]])); const b = F([[86, 98], [110, 104], [136, 97], [132, 112], [110, 118], [90, 112]]); g.ink(b); for (let i = 0; i < 5; i++) g.cut(ret(93 + i * 8.5, 98, 5.5, 15)); g.c.fillStyle = '#33121F'; g.c.fillRect(0, 168, W, 40); g.k.fillRect(0, 166, W, 4); Sc.arvoreSeca(g, 24, 170, 130, 1, '#33121F'); Sc.arvoreSeca(g, 200, 170, 120, -1, '#33121F'); }, x(q, c) { c((e) => Cr.morcego(1, e), 66, 34, 60, 42); c((e) => Cr.morcego(0, e), 170, 112, 48, 34); c((e) => Cr.fatuo(e), 110, 150, 42, 52); } },
    encanto: { c: ['#4FB3BF', '#7CCBD3'], fn(g) { g.c.fillStyle = '#17110E'; g.c.fillRect(110, 0, 110, H); }, meio: true, x() {} },
    amistoso: { c: ['#7FBF5A', '#A3D285'], fn(g) { g.c.fillStyle = '#B5532A'; g.c.fillRect(0, 160, W, 50); g.k.fillRect(0, 158, W, 4); Sc.sol(g, 110, 66, 30, '#FFF1C2', { corPonta: '#F0633B', w: 2.4 }); }, x(q, c) { q('rendeira', 48, 128, 106); q('vaqueiro', 172, 128, 106, true); c(Cr.bola, 110, 142, 36, 36); } },
    treino: { c: ['#D9C49A', '#E9DAB8'], fn(g) { for (const [r, c] of [[74, PAPEL], [54, '#D8362F'], [34, PAPEL], [15, '#D8362F']]) g.corpo(E(126, 88, r, r, { n: 26 }), c, 3.4); g.c.fillStyle = '#97622E'; g.c.fillRect(0, 172, W, 30); g.k.fillRect(0, 170, W, 4); }, x(q, c) { c(Cr.bola, 126, 88, 46, 46); q('vaqueiro', 46, 142, 96); } },
    dois: { c: ['#F28FA6', '#F7B4C4'], fn(g) { [['A', 34, 172], ['W', 66, 158], ['D', 98, 172]].forEach(([l, x, y]) => tecla(g, l, x, y)); [['←', 128, 172], ['↑', 160, 158], ['→', 192, 172]].forEach(([l, x, y]) => tecla(g, l, x, y)); }, x(q) { q('saci', 58, 88, 124); q('cuca', 162, 88, 124, true); } },
    online: { c: ['#8CCBE8', '#B3DEF2'], fn(g) { g.t(62, 118, 158, 118, 4, 26, 0.5); for (const [x, d] of [[52, 1], [168, -1]]) { const l = reta([[x - 13 * d, 100], [x + 9 * d, 104], [x + 9 * d, 132], [x - 13 * d, 136]]); g.corpo(l, '#D5DADF', 3); g.t(x - 6 * d, 102, x - 6 * d, 134, 2); } }, x(q) { q('boto', 32, 92, 104); q('iara', 188, 92, 104, true); } },
  };
  function tecla(g, l, x, y) {
    const b = ret(x - 15, y - 15, 30, 30); g.corpo(b, PAPEL, 3.2); const a = { '←': 3.1416, '→': 0, '↑': -1.5708 }[l];
    if (a != null) { const R = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]; g.ink(reta([R(9, 0), R(-1, -8), R(-1, -3), R(-8, -3), R(-8, 3), R(-1, 3), R(-1, 8)], { tremor: 0.2 })); return; }
    g.k.font = '900 21px "Londrina Solid", "Arial Black", sans-serif'; g.k.textAlign = 'center'; g.k.textBaseline = 'middle'; g.k.fillText(l, x, y + 1); }

  function capa(id, larg) {
    const e = (larg / W) * dpr(), C = CAPAS[id], src = guarda('capa' + id + larg, () => {
      const g = new Print(W, H, e, { seed: id.length * 13 + 5 }); g.c.fillStyle = C.c[0]; g.c.fillRect(0, 0, W, H); Sc.raiosDeSol(g, W / 2, H * 0.48, 10, 220, 18, C.c[1]); C.fn(g);
      const out = g.finish({ sal: 0.012 }), x = out.getContext('2d'); x.setTransform(e, 0, 0, e, 0, 0);
      const q = (ch, cx, cy, tam, vira, expr, enc) => { const s = Po.cabeca(ch, expr || 'normal', (tam / Po.CAB.w) * e * 1.02, { enc }), w = tam * 1.18, h = (w * Po.CAB.h) / Po.CAB.w; x.save(); x.translate(cx, cy); if (vira) x.scale(-1, 1); x.drawImage(s, -w * 0.5, -h * 0.58, w, h); x.restore(); };
      const c = (fn, cx, cy, w, h) => x.drawImage(fn((w / (fn === Cr.bola ? 60 : fn === Cr.taca ? 120 : 90)) * e), cx - w / 2, cy - h / 2, w, h);
      C.x(q, c);
      if (C.meio) { x.save(); x.beginPath(); x.rect(0, 0, W / 2, H); x.clip(); q('saci', 110, 112, 190); x.restore(); x.save(); x.beginPath(); x.rect(W / 2, 0, W / 2, H); x.clip(); q('saci', 110, 112, 190, false, 'normal', true); x.restore(); x.fillStyle = PAPEL; x.fillRect(W / 2 - 1.5, 0, 3, H); }
      return out;
    });
    return copia(src, larg, (larg * H) / W);
  }

  /* Miniatura de arena para escolher o campo */
  function campo(id, larg) {
    return copia(guarda('campo' + id + larg, () => { const e = Math.max(0.3, (larg / 1280) * dpr()), f = Sc.fundo(id, e), c = novoCanvas(1280 * e, 620 * e), x = c.getContext('2d'); x.drawImage(f.canvas, (f.box.x) * e, (f.box.y) * e, f.box.w * e, f.box.h * e); return c; }), larg, (larg * 620) / 1280);
  }

  /* Boneco de corpo inteiro, vivo: respira, anda no lugar e chuta quando pedem */
  class Boneco {
    constructor(canvas, larg, alt) {
      this.cv = canvas; canvas.width = larg * dpr(); canvas.height = alt * dpr(); canvas.style.width = larg + 'px'; canvas.style.height = alt + 'px';
      this.R = Object.create(PJ.Renderer.prototype); Object.assign(this.R, { spr: new Map(), an: [], fx: { pulo: 0 }, t: 0, trilha: [], v: { esc: alt / 206, dpr: dpr() } }); this.c = canvas.getContext('2d'); this.w = larg; this.h = alt; this.an = PJ.Renderer.prototype.novaAnim(); this.m = { hitstop: 0, phase: 'play', result: null, gol: null };
    }
    poe(o) { this.p = PJ.Player.create(Object.assign({ side: 0 }, o)); this.p.y = 0; this.quadro(0); }
    chuta() { if (this.p && this.p.kT < 0) this.p.kT = 0; }
    quadro(dt) {
      if (!this.p) return; const c = this.c, k = (this.h / 206) * dpr(), p = this.p; this.R.t += dt; if (p.kT >= 0) { p.kT += dt; if (p.kT > PJ.Player.KICK.DUR) p.kT = -1; }
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.setTransform(k, 0, 0, k, (this.w / 2) * dpr(), (this.h - 12) * dpr()); this.an.sq = 1 + Math.sin(this.R.t * 2.6) * 0.018; this.an.sqV = 0; this.R.jogador(c, this.m, p, this.an, dt);
    }
  }

  PJ.MenuArt = { blocoDe, cabeca, sombra, item, pet, conto, taca, bola, letreiro, sol, prepara, capa, campo, Boneco, CAPAS, limpa: () => cache.clear() };
})(globalThis.PJ);
