/* ============================================================================
 * Xilogravura em código.
 *
 * Toda a arte do jogo é desenhada aqui, sem imagens. O processo imita o da
 * gravura de cordel: uma chapa de cor, impressa um pouco fora de registro, e
 * por cima a chapa preta, em que o claro é o que a goiva tirou da madeira.
 *
 *   const g = new PJ.Wood.Print(160, 160, escala, { ox: 80, oy: 80 });
 *   g.fill(forma, '#c33');      chapa de cor
 *   g.ink(forma);               preto cheio        g.line(forma, 4)  contorno
 *   g.cut(forma);               abre claro no preto
 *   const canvas = g.finish({ halo: '#fff' });
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, lerp, TAU } = PJ.U;
  const TINTA = '#17110E', PAPEL = '#FFF8E7';

  const novoCanvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  /* Curva que passa pelos pontos [x, y] ou [x, y, 1] (1 = canto vivo),
   * amostrada em facetas curtas e tremidas, como corte à mão. */
  function forma(pts, o) {
    o = o || {};
    const fechada = o.aberta ? false : true, passo = o.passo || 6, tremor = o.tremor == null ? 0.55 : o.tremor;
    const rng = new PJ.RNG(o.seed || Math.round(Math.abs(pts[0][0] * 31 + pts[0][1] * 17 + pts.length * 101)) + 1);
    const n = pts.length, out = [];
    const at = (i) => pts[((i % n) + n) % n];
    const segs = fechada ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p1 = at(i), p2 = at(i + 1);
      const p0 = !fechada && i === 0 ? p1 : at(i - 1), p3 = !fechada && i === n - 2 ? p2 : at(i + 2);
      const t1 = p1[2] ? [p2[0] - p1[0], p2[1] - p1[1]] : [(p2[0] - p0[0]) * 0.5, (p2[1] - p0[1]) * 0.5];
      const t2 = p2[2] ? [p2[0] - p1[0], p2[1] - p1[1]] : [(p3[0] - p1[0]) * 0.5, (p3[1] - p1[1]) * 0.5];
      const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(1, Math.round(len / passo));
      for (let j = 0; j < k; j++) {
        const t = j / k, a = 2 * t * t * t - 3 * t * t + 1, b = t * t * t - 2 * t * t + t, c = -2 * t * t * t + 3 * t * t, d = t * t * t - t * t;
        const tr = j === 0 && p1[2] ? 0 : tremor;
        out.push([a * p1[0] + b * t1[0] + c * p2[0] + d * t2[0] + rng.range(-tr, tr), a * p1[1] + b * t1[1] + c * p2[1] + d * t2[1] + rng.range(-tr, tr)]);
      }
    }
    if (!fechada) out.push([pts[n - 1][0], pts[n - 1][1]]);
    return caminho(out, fechada);
  }

  function caminho(pts, fechada) {
    const p = new Path2D();
    pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
    if (fechada !== false) p.closePath();
    return { pts, path: p };
  }

  const elipse = (cx, cy, rx, ry, o) => {
    o = o || {};
    const n = o.n || Math.max(8, Math.round((rx + ry) / 5)), rot = o.rot || 0, pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    return forma(pts, o);
  };
  const ret = (x, y, w, h, o) => forma([[x, y, 1], [x + w, y, 1], [x + w, y + h, 1], [x, y + h, 1]], Object.assign({ passo: 14 }, o));
  const reta = (pts, o) => forma(pts.map((p) => [p[0], p[1], 1]), Object.assign({ passo: 12 }, o));

  /* Traço de goiva: fino nas pontas, gordo no meio. `curva` dobra o traço. */
  function goiva(x0, y0, x1, y1, w, curva, pico) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, n = Math.max(4, Math.min(12, Math.round(L / 7)));
    const c = curva || 0, pk = pico || 0.42, A = [], B = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, e = t < pk ? t / pk : (1 - t) / (1 - pk), ww = (w / 2) * Math.pow(e, 0.65), b = c * 4 * t * (1 - t);
      const x = x0 + dx * t + nx * b, y = y0 + dy * t + ny * b;
      A.push([x + nx * ww, y + ny * ww]); B.push([x - nx * ww, y - ny * ww]);
    }
    return caminho(A.concat(B.reverse()));
  }
  /* Dente de hachura: base larga que afina até a ponta */
  function dente(x0, y0, x1, y1, w, curva) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, c = curva || 0;
    const mx = x0 + dx * 0.5 + nx * c, my = y0 + dy * 0.5 + ny * c;
    return caminho([[x0 + nx * w * 0.5, y0 + ny * w * 0.5], [mx + nx * w * 0.28, my + ny * w * 0.28], [x1, y1], [mx - nx * w * 0.28, my - ny * w * 0.28], [x0 - nx * w * 0.5, y0 - ny * w * 0.5]]);
  }

  class Print {
    constructor(w, h, esc, o) {
      o = o || {};
      this.w = w; this.h = h; this.esc = esc; this.ox = o.ox || 0; this.oy = o.oy || 0;
      this.rng = new PJ.RNG(o.seed || 7);
      this.C = novoCanvas(w * esc, h * esc); this.Kc = novoCanvas(w * esc, h * esc);
      this.c = this.C.getContext('2d'); this.k = this.Kc.getContext('2d');
      for (const g of [this.c, this.k]) { g.scale(esc, esc); g.translate(this.ox, this.oy); g.lineJoin = 'round'; g.lineCap = 'round'; g.fillStyle = TINTA; g.strokeStyle = TINTA; }
    }
    /* chapa de cor */
    fill(f, cor) { this.c.fillStyle = cor; this.c.fill(f.path); return this; }
    risco(f, cor, w) { this.c.strokeStyle = cor; this.c.lineWidth = w; this.c.stroke(f.path); return this; }
    /* chapa preta */
    ink(f) { this.k.fill(f.path); return this; }
    line(f, w) { this.k.lineWidth = w || 3.6; this.k.stroke(f.path); return this; }
    /* contorno com peso de sombra embaixo e atrás */
    contorno(f, w, sombra) {
      const s = sombra == null ? 1.6 : sombra;
      this.line(f, w || 3.8);
      if (s) { this.k.save(); this.k.translate(-s, s); this.k.lineWidth = w || 3.8; this.k.stroke(f.path); this.k.restore(); }
      return this;
    }
    cut(f) { const k = this.k; k.globalCompositeOperation = 'destination-out'; k.fill(f.path); k.globalCompositeOperation = 'source-over'; return this; }
    cutLine(f, w) { const k = this.k; k.globalCompositeOperation = 'destination-out'; k.lineWidth = w; k.stroke(f.path); k.globalCompositeOperation = 'source-over'; return this; }
    /* Peça que passa na frente do que já existe: apaga o preto de baixo,
     * depois imprime cor e contorno. `corpo` tem peso de sombra, `peca` não. */
    corpo(f, cor, w, sombra) { return this.cut(f).fill(f, cor).contorno(f, w, sombra); }
    peca(f, cor, w) { return this.cut(f).fill(f, cor).line(f, w); }

    g(x0, y0, x1, y1, w, c, p) { return this.cut(goiva(x0, y0, x1, y1, w, c, p)); }   // goiva: abre claro
    t(x0, y0, x1, y1, w, c, p) { return this.ink(goiva(x0, y0, x1, y1, w, c, p)); }   // traço preto
    dentro(f, fn) { for (const g of [this.c, this.k]) { g.save(); g.clip(f.path); } fn(this); for (const g of [this.c, this.k]) g.restore(); return this; }

    /* Hachura que nasce no contorno e aponta para dentro, entre dois ângulos
     * (graus, 0 = direita, 90 = baixo). É a sombra típica da gravura. */
    borda(f, o) {
      const P = f.pts, cx = o.cx != null ? o.cx : P.reduce((s, p) => s + p[0], 0) / P.length, cy = o.cy != null ? o.cy : P.reduce((s, p) => s + p[1], 0) / P.length;
      const a0 = o.de, a1 = o.ate, n = o.n || 10, rng = this.rng;
      const pts = P.map((p) => { let a = (Math.atan2(p[1] - cy, p[0] - cx) * 180) / Math.PI; while (a < a0) a += 360; return { p, a }; });
      this.k.save(); this.k.clip(f.path);
      for (let i = 0; i < n; i++) {
        const alvo = lerp(a0, a1, (i + 0.5) / n), m = pts.reduce((b, q) => (Math.abs(q.a - alvo) < Math.abs(b.a - alvo) ? q : b), pts[0]);
        const q = (i + 0.5) / n, forca = o.plano ? 1 : Math.sin(Math.PI * clamp(q, 0.08, 0.92));
        const L = o.len * forca * rng.range(0.75, 1.2), x = lerp(m.p[0], cx, -0.03), y = lerp(m.p[1], cy, -0.03);
        const d = Math.hypot(cx - x, cy - y) || 1, tw = ((o.torce || 0) * Math.PI) / 180, ux = (cx - x) / d, uy = (cy - y) / d;
        const vx = ux * Math.cos(tw) - uy * Math.sin(tw), vy = ux * Math.sin(tw) + uy * Math.cos(tw);
        const fz = dente(x, y, x + vx * L, y + vy * L, (o.w || 4) * rng.range(0.85, 1.15), o.curva || 0);
        if (o.claro) this.cut(fz); else this.ink(fz);
      }
      this.k.restore();
      return this;
    }

    /* Linhas paralelas de goiva dentro de uma forma */
    trama(f, o) {
      const a = ((o.ang || 0) * Math.PI) / 180, rng = this.rng, P = f.pts;
      const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cy = P.reduce((s, p) => s + p[1], 0) / P.length;
      const R = Math.max(...P.map((p) => Math.hypot(p[0] - cx, p[1] - cy))), ux = Math.cos(a), uy = Math.sin(a);
      this.k.save(); this.k.clip(f.path);
      for (let v = -R; v < R; v += o.esp) {
        let u = -R + rng.range(0, o.len * 0.6);
        while (u < R) {
          const L = o.len * rng.range(0.5, 1.3), vv = v + rng.range(-o.esp * 0.15, o.esp * 0.15);
          const x0 = cx + ux * u - uy * vv, y0 = cy + uy * u + ux * vv;
          const fz = goiva(x0, y0, x0 + ux * L, y0 + uy * L, o.w * rng.range(0.7, 1.2), rng.range(-1, 1));
          if (o.cor) { this.c.save(); this.c.clip(f.path); this.fill(fz, o.cor); this.c.restore(); } else if (o.claro) this.cut(fz); else this.ink(fz);
          u += L + o.len * rng.range(0.15, 0.5);
        }
      }
      this.k.restore();
      return this;
    }

    /* Falhas de impressão na chapa preta */
    sal(densidade) {
      const k = this.k, n = Math.round(this.w * this.h * densidade), r = this.rng;
      k.save(); k.setTransform(this.esc, 0, 0, this.esc, 0, 0); k.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < n; i++) { const s = r.range(0.35, 1.15); k.globalAlpha = r.range(0.35, 1); k.fillRect(r.range(0, this.w), r.range(0, this.h), s, s * r.range(0.6, 1.6)); }
      k.restore();
      return this;
    }

    /* Imprime. halo: cor do papel deixado em volta (destaca do fundo).
     * negativo: versão "encantada", com a chapa invertida na cor dada. */
    finish(o) {
      o = o || {};
      const e = this.esc, W = this.C.width, H = this.C.height, d = o.desvio || [1.1, -0.9];
      if (o.sal !== 0) this.sal(o.sal || 0.02);
      const out = novoCanvas(W, H), x = out.getContext('2d');
      const silhueta = (cor, engorda) => {
        const s = novoCanvas(W, H), c = s.getContext('2d');
        if (engorda) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.drawImage(this.C, Math.cos(a) * engorda * e, Math.sin(a) * engorda * e); c.drawImage(this.Kc, Math.cos(a) * engorda * e, Math.sin(a) * engorda * e); }
        c.drawImage(this.C, 0, 0); c.drawImage(this.Kc, 0, 0);
        c.globalCompositeOperation = 'source-in'; c.fillStyle = cor; c.fillRect(0, 0, W, H);
        return s;
      };
      if (o.negativo) {
        x.drawImage(silhueta(PAPEL, (o.haloW || 3) + 2.4), 0, 0); x.drawImage(silhueta(o.negativo, o.haloW || 3), 0, 0);
        x.drawImage(silhueta(TINTA, 0.4), 0, 0);
        x.globalAlpha = 0.34; x.drawImage(this.C, 0, 0); x.globalAlpha = 1;
        x.drawImage(tinge(this.Kc, o.negativo), 0, 0);
        return out;
      }
      if (o.halo) x.drawImage(silhueta(o.halo, o.haloW || 2.6), 0, 0);
      x.drawImage(this.C, d[0] * e, d[1] * e);
      x.drawImage(o.tinta ? tinge(this.Kc, o.tinta) : this.Kc, 0, 0);
      return out;
    }
  }

  function tinge(src, cor) {
    const s = novoCanvas(src.width, src.height), c = s.getContext('2d');
    c.drawImage(src, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = cor; c.fillRect(0, 0, s.width, s.height);
    return s;
  }

  /* Palavra carimbada: letra de tipo de madeira, com falhas e contorno */
  function carimbo(txt, tam, esc, o) {
    o = o || {};
    const med = novoCanvas(4, 4).getContext('2d'), fonte = `900 ${tam}px "Londrina Solid", "Arial Black", sans-serif`;
    med.font = fonte;
    const w = med.measureText(txt).width + tam * 0.5, h = tam * 1.35, g = new Print(w, h, esc, { seed: txt.length * 97 + tam });
    for (const c of [g.c, g.k]) { c.font = fonte; c.textBaseline = 'alphabetic'; c.textAlign = 'center'; }
    const x = w / 2, y = tam * 1.02;
    g.k.lineWidth = tam * (o.borda || 0.16); g.k.strokeText(txt, x, y); g.k.fillText(txt, x, y);
    g.k.globalCompositeOperation = 'destination-out'; g.k.fillText(txt, x, y); g.k.globalCompositeOperation = 'source-over';
    g.c.fillStyle = o.cor || PAPEL; g.c.fillText(txt, x, y); g.c.lineWidth = tam * 0.05; g.c.strokeStyle = o.cor || PAPEL; g.c.strokeText(txt, x, y);
    if (o.goiva !== false) { // veios abertos na letra
      const c = g.c; c.globalCompositeOperation = 'source-atop'; c.fillStyle = o.veio || TINTA; c.globalAlpha = o.veioA || 0.9;
      for (let i = 0; i < w / 7; i++) { const gx = g.rng.range(0, w), gy = g.rng.range(tam * 0.55, tam * 1.05); c.fill(goiva(gx, gy, gx + tam * 0.03, gy + tam * g.rng.range(0.1, 0.26), tam * 0.03).path); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    return g.finish({ sal: 0.012, halo: o.halo, haloW: o.haloW, desvio: [tam * 0.015, -tam * 0.012] });
  }

  PJ.Wood = { TINTA, PAPEL, Print, forma, caminho, elipse, ret, reta, goiva, dente, carimbo, tinge, novoCanvas };
})(globalThis.PJ);
