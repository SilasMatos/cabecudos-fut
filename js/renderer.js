/* ============================================================================
 * Game Engine (desenho) — transforma o estado da partida em tela.
 *
 * Lê o objeto da partida e nunca o altera, por isso serve igualmente para o
 * jogo ao vivo, para o repeteco e para quem recebe a partida pela rede.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { TAU, clamp, lerp, ease } = PJ.U, W = PJ.WORLD, G = W.G, K = PJ.Phys.K, Po = PJ.Portraits, Sc = PJ.Scenery, { TINTA, PAPEL } = PJ.Wood;
  const HU = 0.86;                       // unidade do retrato → mundo
  const LETRA = '"Londrina Solid", "Arial Black", sans-serif';
  const BRACO = { vaqueiro: '#B4602B', boto: PAPEL, lobisomem: '#75657F', curupira: '#B06C38' };

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.c = canvas.getContext('2d', { alpha: false });
      this.fx = new PJ.FX(); this.spr = new Map(); this.carimbos = new Map();
      this.an = [this.novaAnim(), this.novaAnim()]; this.trilha = []; this.t = 0; this.corte = null; this.zoom = 1;
      this.v = { esc: 1, ox: 0, oy: 0, w: 1280, h: 720, dpr: 1 };
    }
    novaAnim() { return { fase: 0, sq: 1, sqV: 0, pisca: 2, giro: 0, chao: true, rot: 0, nome: 0 }; }

    /* Enquadramento: o campo inteiro sempre cabe. Sobra lateral vira cenário;
     * no toque, o campo encolhe um pouco para os botões não cobrirem os gols. */
    medir(toque) {
      const r = this.cv.getBoundingClientRect(), w = Math.max(320, r.width), h = Math.max(200, r.height), dpr = Math.min(window.devicePixelRatio || 1, 2);
      const alt = toque && w > h ? 806 : 720, esc = Math.min(w / W.W, h / alt), sobra = h - alt * esc, em_pe = h > w * 1.05;
      const v = { w, h, dpr, esc, ox: (w - W.W * esc) / 2, oy: em_pe ? Math.max(0, sobra * 0.36) : sobra * 0.5, emPe: em_pe, toque: !!toque };
      v.hud = em_pe ? clamp(w / 640, 0.52, 1) : clamp(Math.min(w / 1180, h / 640), 0.56, 1.5);
      if (this.cv.width !== Math.round(w * dpr) || this.cv.height !== Math.round(h * dpr)) { this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); }
      const antes = this.v; this.v = v;
      if (Math.abs((antes.esc * antes.dpr) / (v.esc * v.dpr) - 1) > 0.12) { this.spr.clear(); this.cena = null; }
      return v;
    }

    get px() { return this.v.esc * this.v.dpr; }

    /* Figuras do jogador, geradas uma vez e guardadas */
    figura(p) {
      const k = [p.char, p.enc ? 1 : 0, (p.itens || []).join('.')].join('|');
      let f = this.spr.get(k);
      if (!f) {
        const e = clamp(this.px * HU * Math.max(1, p.s0 || 1) * 1.05, 0.6, 2.6), o = { enc: p.enc, itens: p.itens }, R = Po.R[p.char];
        f = { tronco: Po.tronco(p.char, e, o), pe: Po.pe(p.char, e, o), R, cor: PJ.CHAR[p.char].papel };
        for (const x of ['normal', 'pisca', 'grito', 'dor']) f[x] = Po.cabeca(p.char, x, e, o);
        this.spr.set(k, f);
      }
      return f;
    }
    peca(k, fn) { let s = this.spr.get(k); if (!s) { s = fn(clamp(this.px * 1.05, 0.6, 2.4)); this.spr.set(k, s); } return s; }
    carimbo(txt, tam, o) {
      const k = txt + tam + JSON.stringify(o || {}); let s = this.carimbos.get(k);
      if (!s) { if (this.carimbos.size > 40) this.carimbos.clear(); const e = clamp(this.v.dpr * this.v.hud, 1, 2); s = { c: PJ.Wood.carimbo(txt, tam, e, o), e }; this.carimbos.set(k, s); }
      return s;
    }

    /* Prepara tudo o que a partida vai usar (evita engasgo no primeiro quadro) */
    prepara(m) {
      this.fx.limpa(); this.trilha.length = 0; this.an = [this.novaAnim(), this.novaAnim()]; this.corte = null; this.cartazC = null;
      this.arena(m); m.players.forEach((p) => this.figura(p)); this.peca('bola', PJ.Critters.bola);
      for (const a of m.pets) this.peca('pet' + a.id + a.n, (e) => PJ.Critters.pet(a.id, a.n, e));
      this.cartaz(m);
    }
    arena(m) {
      if (this.cena && this.cena.id === m.arena.id) return this.cena;
      const e = clamp(this.px, 0.6, 2);
      return (this.cena = { id: m.arena.id, f: Sc.fundo(m.arena.id, e), p: Sc.plateia(m.arena.id, e), g: Sc.trave(clamp(this.px * 1.05, 0.6, 2.2)) });
    }

    evento(e, m) {
      this.fx.evento(e, m);
      const a = this.an[e.side];
      if (e.e === 'poder') { const p = m.players[e.side]; this.corte = { t: 0, side: e.side, char: p.char, enc: p.enc, nome: PJ.Abilities.defs[e.k].nome }; }
      else if (e.e === 'pulo' && a) { a.sq = 1.16; a.sqV = 0; }
      else if (e.e === 'pouso' && a) { a.sq = clamp(1 - e.f / 4200, 0.74, 0.96); a.sqV = 0; }
      else if (e.e === 'canelada') { this.an[1 - e.side].sq = 0.84; }
      else if (e.e === 'proximo') { this.an[1] = this.novaAnim(); }
    }

    /* ------------------------------------------------------------ quadro ---- */
    quadro(m, dt, o) {
      o = o || {};
      const c = this.c, v = this.v, f = this.fx; this.t += dt; f.passo(dt);
      const cena = this.arena(m), cor = m.arena.cor, b = m.ball;

      // trilha da bola (para rastros e para o corpo da cobra)
      if (!m.hitstop) { this.trilha.push({ x: b.x, y: b.y, h: b.hid }); if (this.trilha.length > 34) this.trilha.shift(); }
      const ult = this.trilha[this.trilha.length - 2]; if (ult && Math.hypot(b.x - ult.x, b.y - ult.y) > 240) this.trilha.length = 0;

      c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      c.fillStyle = cor.ceu; c.fillRect(0, 0, v.w, v.h);
      const golpe = b.sp && b.sp.id !== 'garra', zAlvo = golpe && !f.reduz ? 1.035 : 1; this.zoom += (zAlvo - this.zoom) * Math.min(1, dt * 6);
      const tr = f.treme, sx = tr ? Math.sin(this.t * 91) * tr * 0.6 : 0, sy = tr ? Math.cos(this.t * 77) * tr * 0.6 : 0, z = this.zoom;
      const mundo = () => { c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); c.translate(v.ox + (640 + sx) * v.esc, v.oy + (G + sy) * v.esc); c.scale(v.esc * z, v.esc * z); c.translate(-640, -G); };
      mundo();

      // fundo e chão
      const B = cena.f.box, fc = cena.f.canvas; c.fillStyle = cor.chao; c.fillRect(-2000, G, 5280, 3000);
      c.drawImage(fc, B.x, B.y, B.w, B.h);
      this.vivo(c, m, cor);
      // plateia balançando
      const ani = f.pulo > 0 ? 1 : 0.16; cena.p.filas.forEach((k, i) => { const y = ani > 0.5 ? -Math.abs(Math.sin(this.t * 9 + i * 1.3)) * 17 : Math.sin(this.t * (1.7 + i * 0.4) + i * 2) * 2.6; c.drawImage(k, cena.p.x, G + 2 - cena.p.base + y + (2 - i) * -1, cena.p.w, cena.p.h); });
      const y0 = (G - 3 - B.y) / B.h; c.drawImage(fc, 0, fc.height * y0, fc.width, fc.height * (1 - y0), B.x, G - 3, B.w, B.h * (1 - y0));

      this.trave(c, cena.g, 'tras');
      this.props(c, m, 'tras'); this.perigos(c, m, 'tras');
      for (const p of m.players) this.sombra(c, p.x, p.y, 34 * p.s, cor.chao2);
      if (!b.hid) this.sombra(c, b.x, b.y + b.r, b.r * 1.05, cor.chao2);
      for (const a of m.pets) this.pet(c, a);
      if (b.sp) this.golpe(c, m, 'tras');
      const ordem = b.last === 0 ? [1, 0] : [0, 1];
      for (const i of ordem) this.jogador(c, m, m.players[i], this.an[i], dt);
      if (m.phase !== 'intro') this.bola(c, m);
      if (b.sp) this.golpe(c, m, 'frente');
      this.props(c, m, 'frente'); this.perigos(c, m, 'frente');
      this.trave(c, cena.g, 'frente');
      f.desenha(c); f.textos(c);
      this.setas(c, m, o);

      c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      if (o.replay) this.moldura(c); else if (!o.semHud) this.hud(c, m, o);
      this.faixas(c, m, dt, o);
    }

    sombra(c, x, y, r, cor) { const h = clamp((G - y) / 420, 0, 1); c.globalAlpha = 0.75 - h * 0.45; c.fillStyle = cor; c.beginPath(); c.ellipse(x, G + 7, r * (1.1 - h * 0.5), 6.5 * (1 - h * 0.4), 0, 0, TAU); c.fill(); c.globalAlpha = 1; }

    trave(c, g, qual) {
      const im = g[qual];
      for (const s of [1, -1]) { c.save(); if (s < 0) { c.translate(W.W, 0); c.scale(-1, 1); } c.drawImage(im, -g.ox, G - g.oy, g.w, g.h); c.restore(); }
    }

    /* Vida do cenário: fogueira, vaga-lumes, vento */
    vivo(c, m, cor) {
      const t = this.t, id = m.arena.id;
      if (id === 'saojoao') for (const [s, k] of [[1, '#E0402A'], [0.68, '#F98B1F'], [0.38, '#FFDB4D']]) this.labareda(c, 640, 480, 46 * s, 128 * s, k, t * 7 + s * 9, s === 1 ? 4 : 0);
      if (id === 'mata') for (let i = 0; i < 14; i++) { const x = (i * 173 + Math.sin(t * 0.5 + i) * 60) % 1280, y = 250 + ((i * 97) % 260) + Math.sin(t * 0.9 + i * 2) * 26, a = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7); c.globalAlpha = a; c.fillStyle = '#FFF6A0'; c.beginPath(); c.arc(x, y, 4.2, 0, TAU); c.fill(); } c.globalAlpha = 1;
      if (Math.abs(m.vento) > 40) { // riscos de vento
        const d = Math.sign(m.vento), n = Math.round(Math.abs(m.vento) / 22); c.strokeStyle = PAPEL; c.lineWidth = 3; c.lineCap = 'round'; c.globalAlpha = 0.55;
        for (let i = 0; i < n; i++) { const x = (((i * 331 + t * 620 * d) % 1600) + 1600) % 1600 - 160, y = 90 + ((i * 113) % 380); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 36 * d, y - 8, x + 82 * d, y + 2); c.stroke(); } c.globalAlpha = 1;
      }
    }
    labareda(c, x, y, w, h, cor, f, lin) {
      c.beginPath(); c.moveTo(x - w, y);
      const P = [[-0.9, 0.42], [-0.62, 0.78], [-0.34, 0.5], [0, 1], [0.32, 0.55], [0.6, 0.84], [0.92, 0.4]];
      P.forEach(([a, b], i) => { const px = x + a * w + Math.sin(f + i * 1.9) * w * 0.13, py = y - b * h * (0.88 + 0.16 * Math.sin(f * 1.3 + i * 2.3)); c.lineTo(px, py); }); c.lineTo(x + w, y); c.quadraticCurveTo(x, y + w * 0.35, x - w, y); c.closePath();
      c.fillStyle = cor; c.fill(); if (lin) { c.strokeStyle = TINTA; c.lineWidth = lin; c.lineJoin = 'round'; c.stroke(); }
    }

    /* ----------------------------------------------------------- jogador ---- */
    jogador(c, m, p, an, dt) {
      const f = this.figura(p), R = f.R, fx = p.fx, s = p.s, d = p.dir, vf = p.vx * d, t = this.t, parado = m.hitstop > 0;
      if (!parado) {
        an.fase += vf * dt * 0.07; an.sqV += (1 - an.sq) * 260 * dt; an.sqV *= 1 - 13 * dt; an.sq = clamp(an.sq + an.sqV * dt, 0.7, 1.25);
        an.pisca -= dt; if (an.pisca < -0.12) an.pisca = 1.6 + Math.random() * 3; an.giro = fx.lift > 0 ? an.giro + dt * 15 : 0;
      }
      const vence = (m.phase === 'gol' && m.gol && m.gol.side === p.side) || (m.phase === 'fim' && m.result && m.result.vencedor === p.side);
      const perde = (m.phase === 'gol' && m.gol && m.gol.side !== p.side) || (m.phase === 'fim' && m.result && m.result.vencedor === 1 - p.side);
      const pulinho = vence && p.chao ? Math.abs(Math.sin(t * 9)) * 26 : 0;

      if (p.carga > 0 || fx.beast > 0) this.aura(c, p.x, p.y - 74 * s, 92 * s, fx.beast > 0 ? '#FFE14A' : f.cor, p.carga > 0 && p.carga < 2 ? 18 : 6);
      if (p.dT > 0) { c.globalAlpha = 0.28; for (const k of [1, 2]) this.cabeca(c, f.normal, p.x - p.dDir * 34 * k, p.y, s, d, 0, 1); c.globalAlpha = 1; }

      c.save(); c.translate(p.x, p.y - pulinho); c.scale(d, 1);
      if (fx.lift > 0) { c.translate(0, -60 * s); c.rotate(an.giro); c.translate(0, 60 * s); }
      if (perde && m.phase === 'fim' && m.result.motivo === 'nocaute') { c.translate(0, -14); c.rotate(-1.25 * ease.outCubic(clamp(m.pt / 0.5, 0, 1))); }

      const k = clamp(Math.abs(vf) / 130, 0, 1), si = Math.sin(an.fase), co = Math.cos(an.fase), ar = !p.chao, chut = p.kT >= 0;
      const esp = R.pernas === 0 ? 0 : 1, um = R.pernas === 1;
      let salto = um && p.chao ? Math.abs(si) * 13 * k * s : 0; if (R.pernas === 0 && p.chao) salto = Math.abs(si) * 6 * k * s;
      const quadril = -24 * s - salto;
      let A = ar ? [13 * s, -6 * s] : [lerp(11, si * 21, k) * s, -Math.max(0, co) * 13 * k * s], Bk = ar ? [-12 * s, -11 * s] : [lerp(-11, -si * 21, k) * s, -Math.max(0, -co) * 13 * k * s];
      if (um) { A = [2 * s, ar ? -7 * s : -salto]; Bk = null; } if (!esp) { A = [16 * s, -salto + (ar ? -4 : 0)]; Bk = null; }
      let angA = ar ? 0.25 : 0; if (chut) { const pe = PJ.Player.foot(p); A = [(pe.x - p.x) * d, pe.y - p.y + pulinho]; angA = -clamp(pe.a, -0.5, 1.5) * 0.75; }
      if (fx.invert > 0) angA += Math.sin(t * 14) * 0.3;

      const pele = p.enc ? TINTA : BRACO[p.char] || R.pele, borda = p.enc ? f.cor : TINTA, cPerna = p.enc ? TINTA : R.perna;
      const osso = (x0, y0, x1, y1, w, cor) => { c.lineCap = 'round'; c.strokeStyle = borda; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + 3 * s, (y0 + y1) / 2, x1, y1); c.stroke(); c.strokeStyle = cor; c.lineWidth = w - 5.4; c.stroke(); };
      const pe = (q, a) => { c.save(); c.translate(q[0], q[1] - 9 * s); c.rotate(a); c.scale(HU * s, HU * s); c.drawImage(f.pe, -Po.PE.ox, -Po.PE.oy, Po.PE.w, Po.PE.h); c.restore(); };
      const mao = (lado, erguida) => { const bal = erguida ? 0 : Math.sin(an.fase + (lado > 0 ? Math.PI : 0)) * 11 * k * s, ox = lado * 17 * s, oy = -50 * s - salto; const hx = erguida ? lado * 48 * s : lado * (36 + (ar ? 6 : 0)) * s + bal, hy = erguida ? -104 * s - salto - Math.sin(t * 14 + lado) * 5 : (ar ? -66 : -38) * s - salto - Math.abs(bal) * 0.3; osso(ox, oy, hx, hy, 11.5 * s, pele); c.fillStyle = p.enc ? TINTA : R.pele; c.strokeStyle = borda; c.lineWidth = 3; c.beginPath(); c.arc(hx, hy, 6.6 * s, 0, TAU); c.fill(); c.stroke(); };
      const ergue = vence || p.carga > 0 && p.carga > 7.4;

      mao(-1, ergue);
      if (Bk) { osso(-7 * s, quadril, Bk[0], Bk[1] - 10 * s, 11 * s, cPerna); pe(Bk, ar ? 0.35 : 0); }
      c.save(); c.translate(0, quadril); c.scale(HU * s * (2 - an.sq), HU * s * an.sq); c.drawImage(f.tronco, -Po.TRO.ox, -Po.TRO.oy, Po.TRO.w, Po.TRO.h); c.restore();
      if (esp) osso((um ? 0 : 7) * s, quadril, A[0], A[1] - 10 * s, 11 * s, cPerna); else if (chut) osso(4 * s, quadril + 8 * s, A[0], A[1] - 8 * s, 15 * s, cPerna);
      pe(A, angA); mao(1, ergue);

      const cara = fx.stun > 0 || fx.lift > 0 || perde ? 'dor' : fx.sleep > 0 ? 'pisca' : chut && p.kT < 0.22 || p.carga > 0 || fx.beast > 0 || vence ? 'grito' : an.pisca < 0 ? 'pisca' : 'normal';
      const incl = clamp(vf / 1500, -0.17, 0.17) + (chut ? -0.13 * Math.sin(clamp(p.kT / 0.3, 0, 1) * Math.PI) : 0) + (fx.stun > 0 ? Math.sin(t * 6) * 0.12 : 0) + (fx.sleep > 0 ? 0.22 + Math.sin(t * 2) * 0.04 : 0) + (perde ? 0.16 : 0);
      const by = -Math.abs(si) * 3 * k * s - salto;
      c.save(); c.translate(0, -K.HEAD_Y * s + by + (1 - an.sq) * 26 * s); c.rotate(incl); c.scale(HU * s * (2 - an.sq), HU * s * an.sq); c.drawImage(f[cara], -Po.CAB.ox, -Po.CAB.oy, Po.CAB.w, Po.CAB.h); c.restore();
      c.restore();
      this.estados(c, m, p, t);
    }
    cabeca(c, im, x, y, s, d, r, sq) { c.save(); c.translate(x, y - K.HEAD_Y * s); c.scale(d * HU * s, HU * s * sq); c.rotate(r); c.drawImage(im, -Po.CAB.ox, -Po.CAB.oy, Po.CAB.w, Po.CAB.h); c.restore(); }

    /* Raios em volta de quem está com o poder armado */
    aura(c, x, y, r, cor, vel) {
      const n = 14, t = this.t; c.beginPath();
      for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU + t * 0.9, q = i % 2 ? r * 0.8 : r * (1.06 + 0.09 * Math.sin(t * vel + i)); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
      c.closePath(); c.fillStyle = cor; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 3.4; c.lineJoin = 'round'; c.stroke();
    }

    /* Marcas visíveis de cada efeito */
    estados(c, m, p, t) {
      const fx = p.fx, s = p.s, x = p.x, topo = p.y - 142 * s;
      const letra = (txt, px, py, tam, cor) => { c.font = `900 ${tam}px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = TINTA; c.lineWidth = tam * 0.28; c.strokeText(txt, px, py); c.fillStyle = cor; c.fillText(txt, px, py); };
      const estrela = (px, py, r, cor, a0) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = a0 + (i / 10) * TAU, q = i % 2 ? r * 0.45 : r; c[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * q, py + Math.sin(a) * q); } c.closePath(); c.fillStyle = cor; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 2.6; c.stroke(); };
      if (fx.stun > 0) for (let i = 0; i < 4; i++) { const a = t * 5 + i * 1.57; estrela(x + Math.cos(a) * 46 * s, topo + Math.sin(a) * 11, 11 + Math.sin(a) * 3, '#FFDB4D', a); }
      if (fx.sleep > 0) for (let i = 0; i < 3; i++) { const q = (t * 0.6 + i / 3) % 1; c.globalAlpha = 1 - q; letra('z', x + 26 + q * 40 + Math.sin(q * 9) * 8, topo + 24 - q * 66, 24 + q * 20, PAPEL); c.globalAlpha = 1; }
      if (fx.bind > 0) for (const h of [40, 58, 76]) for (const [w, cor] of [[9, TINTA], [5, '#E3B06A']]) { c.strokeStyle = cor; c.lineWidth = w; c.beginPath(); c.ellipse(x, p.y - h * s, (h === 40 ? 28 : 42) * s, 9 * s, Math.sin(t * 20 + h) * 0.04, 0, TAU); c.stroke(); }
      if (fx.web > 0) { c.save(); c.translate(x, p.y - 62 * s); c.scale(s, s); for (const [w, cor] of [[6, TINTA], [3, PAPEL]]) { c.strokeStyle = cor; c.lineWidth = w; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 58, Math.sin(a) * 66); } for (const r of [22, 40, 57]) for (let i = 0; i <= 8; i++) { const a = (i / 8) * TAU + 0.2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r * 1.13); } c.stroke(); } c.restore(); }
      if (fx.slow > 0) for (const [dx, dy, a] of [[-34, 96, 2.6], [36, 84, 0.4], [-22, 34, 2.9], [24, 40, 0.2], [2, 118, -1.5], [-40, 66, 3.2]]) { const px = x + dx * s, py = p.y - dy * s; c.beginPath(); c.moveTo(px + Math.sin(a) * 5, py - Math.cos(a) * 5); c.lineTo(px + Math.cos(a) * 22, py + Math.sin(a) * 22); c.lineTo(px - Math.sin(a) * 5, py + Math.cos(a) * 5); c.closePath(); c.fillStyle = '#7CCB7F'; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 2.4; c.stroke(); }
      if (fx.invert > 0) for (const q of [-1, 1]) { const px = x + q * 25 + Math.sin(t * 8) * 5 * q, py = topo - 6; c.beginPath(); c.moveTo(px + q * 20, py); c.lineTo(px + q * 2, py - 14); c.lineTo(px + q * 2, py - 6); c.lineTo(px - q * 13, py - 6); c.lineTo(px - q * 13, py + 6); c.lineTo(px + q * 2, py + 6); c.lineTo(px + q * 2, py + 14); c.closePath(); c.fillStyle = '#9CD05B'; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 3; c.stroke(); }
      if (fx.burn > 0) for (const q of [-18, 4, 22]) { this.labareda(c, x + q * s, p.y, 12 * s, 38 * s, '#E0402A', t * 14 + q, 2.6); this.labareda(c, x + q * s, p.y, 7 * s, 22 * s, '#FFDB4D', t * 14 + q, 0); }
      if (fx.charm > 0) for (let i = 0; i < 4; i++) { const q = (t * 0.9 + i / 4) % 1, px = x + Math.sin(i * 2.4 + t * 2) * 34, py = topo + 40 - q * 66, r = 8 + q * 4; c.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1; c.beginPath(); c.moveTo(px, py + r); c.bezierCurveTo(px - r * 1.7, py - r * 0.2, px - r * 0.8, py - r * 1.4, px, py - r * 0.4); c.bezierCurveTo(px + r * 0.8, py - r * 1.4, px + r * 1.7, py - r * 0.2, px, py + r); c.fillStyle = '#F2557A'; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 2.6; c.stroke(); c.globalAlpha = 1; }
      if (p.dizzy > 1.6 && fx.stun <= 0) for (let i = 0; i < Math.floor(p.dizzy); i++) { const a = t * 3 + i * 2.1; estrela(x + Math.cos(a) * 40, topo + 4 + Math.sin(a) * 8, 6, PAPEL, a); }
    }

    /* Etiquetas sobre os jogadores e seta para a bola fora da tela */
    setas(c, m, o) {
      const b = m.ball;
      if (m.phase === 'play' || m.phase === 'saida') m.players.forEach((p, i) => {
        const n = o.nomes && o.nomes[i]; if (!n) return;
        const y = p.y - 158 * p.s + Math.sin(this.t * 4) * 3, w = 15; if (p.fx.stun > 0 || p.fx.invert > 0) return;
        const chapeu = { boitata: 8, mula: 22, saci: 12, rendeira: 14, curupira: 12, mandacaru: 14, mapinguari: 8 }[p.char] || 0, yy = y - chapeu * p.s;
        c.font = `900 21px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.strokeStyle = TINTA; c.lineWidth = 6; c.strokeText(n, p.x, yy - 12); c.fillStyle = i ? '#FFD1C4' : PAPEL; c.fillText(n, p.x, yy - 12);
        c.beginPath(); c.moveTo(p.x - w * 0.6, yy - 6); c.lineTo(p.x + w * 0.6, yy - 6); c.lineTo(p.x, yy + 5); c.closePath(); c.strokeStyle = TINTA; c.lineWidth = 4; c.stroke(); c.fill();
      });
      const limite = -this.v.oy / this.v.esc + 8;
      if (b.y < limite - 14 && !b.hid) { const y = limite + 70; c.beginPath(); c.moveTo(b.x, y - 20); c.lineTo(b.x - 16, y + 6); c.lineTo(b.x + 16, y + 6); c.closePath(); c.fillStyle = PAPEL; c.strokeStyle = TINTA; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); c.fill(); }
    }

    pet(c, a) {
      const im = this.peca('pet' + a.id + a.n, (e) => PJ.Critters.pet(a.id, a.n, e)), X = PJ.Critters.BX, t = this.t;
      const corre = a.est === 'corre' || a.est === 'volta', y = a.y - (corre ? Math.abs(Math.sin(a.giro)) * 13 : 0), d = a.est === 'volta' ? -a.dir : a.dir;
      if (a.y > G - 4) this.sombra(c, a.x, G, 24, '#00000055');
      c.save(); c.translate(a.x, y); c.scale(d * 0.82, 0.82);
      if (a.est === 'salva') { c.translate(0, -30); c.rotate(a.giro); c.translate(0, 30); }
      if (a.est === 'empaca') c.scale(1.22, 1.22 + Math.sin(t * 8) * 0.02);
      if (a.est === 'brilha') { c.beginPath(); c.arc(0, -40, 44, 0, TAU); c.fillStyle = '#FFF6A0AA'; c.fill(); }
      c.drawImage(im, -X.ox, -X.oy, X.w, X.h); c.restore();
    }

    bola(c, m) {
      const b = m.ball; if (b.hid) return;
      const im = this.peca('bola', PJ.Critters.bola), v = Math.hypot(b.vx, b.vy), T = this.trilha;
      if (!b.sp && v > 620 && T.length > 4) { // rastro de goiva
        c.fillStyle = PAPEL; c.globalAlpha = clamp((v - 620) / 700, 0, 0.75); const n = T.length, L = Math.min(9, n - 1); c.beginPath();
        for (let i = 0; i <= L; i++) { const q = T[n - 1 - i], w = b.r * 0.78 * (1 - i / L); c[i ? 'lineTo' : 'moveTo'](q.x, q.y - w); } for (let i = L; i >= 0; i--) { const q = T[n - 1 - i], w = b.r * 0.78 * (1 - i / L); c.lineTo(q.x, q.y + w); } c.closePath(); c.fill(); c.globalAlpha = 1;
      }
      const e = b.r / K.BALL_R, est = clamp(v / 5200, 0, 0.22), a = Math.atan2(b.vy, b.vx);
      c.save(); c.translate(b.x, b.y); if (!m.hitstop && est > 0.08) { c.rotate(a); c.scale(1 + est, 1 - est); c.rotate(-a); } c.rotate(b.rot); c.scale(e, e); c.drawImage(im, -30, -30, 60, 60); c.restore();
    }

    /* ------------------------------------------------------------ golpes ---- */
    golpe(c, m, camada) {
      const b = m.ball, s = b.sp, t = this.t, tras = camada === 'tras', T = this.trilha, dono = m.players[s.owner], cor = PJ.CHAR[dono.char].papel, D = s.d;
      const linha = (cor2, w) => { c.strokeStyle = cor2; c.lineWidth = w; c.stroke(); }; c.lineCap = 'round'; c.lineJoin = 'round';
      const cometa = (corA, corB, L, larg) => { const n = T.length; if (n < 4) return; const q = Math.min(L, n - 1); for (const [k, w] of [[TINTA, larg + 9], [corA, larg], [corB, larg * 0.5]]) { c.beginPath(); for (let i = 0; i <= q; i++) { const p = T[n - 1 - i], u = (w * (1 - i / q)) / 2; c[i ? 'lineTo' : 'moveTo'](p.x, p.y - u); } for (let i = q; i >= 0; i--) { const p = T[n - 1 - i], u = (w * (1 - i / q)) / 2; c.lineTo(p.x, p.y + u); } c.closePath(); c.fillStyle = k; c.fill(); } };
      switch (s.id) {
        case 'laco': if (tras) { const hx = dono.x + D * 30, hy = dono.y - 92; for (const [k, w] of [[TINTA, 9], ['#E3B06A', 5]]) { c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo((hx + b.x) / 2, Math.min(hy, b.y) - (s.f ? 10 : 46), b.x, b.y); linha(k, w); } } else for (const [k, w] of [[TINTA, 9], ['#E3B06A', 5]]) { c.beginPath(); c.ellipse(b.x, b.y, 29, 14, t * 9, 0, TAU); linha(k, w); } break;
        case 'renda': if (tras) { const n = T.length; for (let i = 2; i < Math.min(26, n); i += 3) { const p = T[n - 1 - i], r = 17 * (1 - i / 30); c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fillStyle = PAPEL; c.fill(); linha(TINTA, 3); for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(p.x + Math.cos(k * 1.047 + i) * r * 0.55, p.y + Math.sin(k * 1.047 + i) * r * 0.55, r * 0.16, 0, TAU); c.fillStyle = TINTA; c.fill(); } } } break;
        case 'redemoinho': for (let i = 0; i < 8; i++) { const y = G - 6 - i * 26, r = 16 + i * 8.6, ox = Math.sin(t * 11 + i * 0.8) * 9, a0 = t * 15 + i; c.beginPath(); if (tras) c.ellipse(s.cx + ox, y, r, r * 0.3, 0, Math.PI, TAU); else c.ellipse(s.cx + ox, y, r, r * 0.3, 0, 0, Math.PI); linha(TINTA, 11); linha(i % 2 ? PAPEL : cor, 6); if (!tras && i % 2) { c.beginPath(); c.arc(s.cx + ox + Math.cos(a0) * r, y + Math.sin(a0) * r * 0.3, 5, 0, TAU); c.fillStyle = '#B5532A'; c.fill(); linha(TINTA, 2.4); } } break;
        case 'pevirado': if (tras) { cometa('#7FBF5A', PAPEL, s.f === 2 ? 14 : 7, 34); } else { c.save(); c.translate(b.x, b.y); c.rotate(t * 10); for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.moveTo(24, -7); c.lineTo(40, 0); c.lineTo(24, 7); c.closePath(); c.fillStyle = '#9CD05B'; c.fill(); linha(TINTA, 3); } c.restore(); } break;
        case 'fogo': if (tras) { const n = T.length, L = Math.min(30, n); for (const [k, ex] of [[TINTA, 5], ['#F39A2D', 0]]) for (let i = L - 1; i > 0; i--) { const p = T[n - i] || T[0], q = 1 - i / 31; c.beginPath(); c.arc(p.x, p.y, 7 + q * 17 + ex, 0, TAU); c.fillStyle = k; c.fill(); if (!ex && i % 4 === 0) { c.beginPath(); c.arc(p.x, p.y + 2, 3 + q * 7, 0, TAU); c.fillStyle = '#FFE59A'; c.fill(); } } this.labareda(c, b.x - D * 12, b.y + 8, 34, 72, '#DC3522', t * 13, 3.4); } else { const im = this.cobra || (this.cobra = Po.cabeca('boitata', 'grito', clamp(this.px * 0.7, 0.6, 1.6))); c.save(); c.translate(b.x, b.y); c.scale(D * 0.62, 0.62); c.rotate(clamp(b.vy / 1500, -0.6, 0.6)); c.drawImage(im, -Po.CAB.ox, -Po.CAB.oy, Po.CAB.w, Po.CAB.h); c.restore(); } break;
        case 'banzeiro': {
          const x = s.wx, w = Math.sin(t * 9) * 5, alt = 150 + w; if (tras) break; c.globalAlpha = 0.93;
          c.beginPath(); c.moveTo(x - D * 230, G); c.quadraticCurveTo(x - D * 120, G - 40, x - D * 70, G - alt * 0.72); c.quadraticCurveTo(x - D * 30, G - alt - 4, x + D * 16, G - alt + 12); c.quadraticCurveTo(x + D * 52, G - alt + 32, x + D * 40, G - alt + 66); c.quadraticCurveTo(x + D * 26, G - alt + 44, x + D * 4, G - alt + 58); c.quadraticCurveTo(x - D * 22, G - 52, x + D * 34, G); c.closePath(); c.fillStyle = '#2F8FA3'; c.fill(); linha(TINTA, 5); c.globalAlpha = 1;
          for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x - D * (190 - i * 34), G - 8 - i * 3); c.quadraticCurveTo(x - D * (96 - i * 18), G - 34 - i * 16, x - D * (52 - i * 10), G - 62 - i * 17); linha('#BDEAF0', 4); }
          for (const [dx, dy, r] of [[14, -alt + 12, 13], [36, -alt + 30, 11], [44, -alt + 52, 8], [-6, -alt + 6, 10], [30, -12, 12], [50, -8, 9]]) { c.beginPath(); c.arc(x + D * dx, G + dy + Math.sin(t * 13 + dx) * 3, r, 0, TAU); c.fillStyle = PAPEL; c.fill(); linha(TINTA, 3); }
          this.bola(c, m); break;
        }
        case 'coice': if (s.f === 0) { if (!tras) { const q = clamp(s.t / 0.5, 0, 1); for (let i = 0; i < 10; i++) { const a = i * 0.628 + t * 3, r0 = 74 - q * 44, r1 = r0 + 26; c.beginPath(); c.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0); c.lineTo(b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1); linha(TINTA, 7); linha('#FFDB4D', 3.4); } } else this.labareda(c, b.x, b.y + 22, 26, 66, '#E0402A', t * 16, 3); } else if (tras) cometa('#E0402A', '#FFDB4D', 20, 58); break;
        case 'mergulho': if (s.f === 1) { if (!tras) { const x = b.x; for (const [r, a] of [[62, 0.5], [40, 0.8], [20, 1]]) { c.globalAlpha = a; c.beginPath(); c.ellipse(x - D * (62 - r) * 0.8, G + 5, r + Math.sin(t * 12) * 4, r * 0.18 + 3, 0, 0, TAU); c.fillStyle = r === 20 ? PAPEL : '#7CC7E8'; c.fill(); linha(TINTA, 3); } c.globalAlpha = 1; c.beginPath(); c.moveTo(x - 13, G + 2); c.quadraticCurveTo(x - D * 4, G - 30 - Math.sin(t * 9) * 4, x - D * 14, G - 34); c.quadraticCurveTo(x + D * 12, G - 26, x + 15, G + 2); c.closePath(); c.fillStyle = '#F08CA5'; c.fill(); linha(TINTA, 3.4); } } else if (tras) cometa('#7CC7E8', PAPEL, 10, 36); break;
        case 'garra': if (tras) { const n = T.length, L = Math.min(9, n - 1); for (const oy of [-20, 0, 20]) for (const [k, w] of [[TINTA, 13], ['#FFE14A', 7]]) { c.beginPath(); for (let i = 0; i <= L; i++) { const p = T[n - 1 - i], u = (w * (1 - i / L)) / 2; c[i ? 'lineTo' : 'moveTo'](p.x, p.y + oy - u); } for (let i = L; i >= 0; i--) { const p = T[n - 1 - i], u = (w * (1 - i / L)) / 2; c.lineTo(p.x, p.y + oy + u); } c.closePath(); c.fillStyle = k; c.fill(); } } break;
        case 'espinho': if (tras) for (let i = 0; i < 9; i++) { const a = i * 0.698 + b.rot; c.beginPath(); c.moveTo(b.x + Math.cos(a - 0.24) * 20, b.y + Math.sin(a - 0.24) * 20); c.lineTo(b.x + Math.cos(a) * 42, b.y + Math.sin(a) * 42); c.lineTo(b.x + Math.cos(a + 0.24) * 20, b.y + Math.sin(a + 0.24) * 20); c.closePath(); c.fillStyle = '#5DBB6E'; c.fill(); linha(TINTA, 3); } break;
        case 'ninar': if (!tras) { const r = b.r * 1.32 + Math.sin(t * 5) * 2; c.beginPath(); c.ellipse(b.x, b.y, r * (1 + Math.sin(t * 6) * 0.04), r * (1 - Math.sin(t * 6) * 0.04), 0, 0, TAU); c.fillStyle = '#B79BE055'; c.fill(); linha(TINTA, 4.4); c.beginPath(); c.arc(b.x, b.y, r * 0.74, 3.6, 4.6); linha(PAPEL, 5); c.font = `900 26px ${LETRA}`; c.textAlign = 'center'; for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; c.globalAlpha = 1 - q; c.strokeStyle = TINTA; c.lineWidth = 7; c.strokeText('z', b.x - D * (r + q * 50), b.y - q * 40); c.fillStyle = PAPEL; c.fillText('z', b.x - D * (r + q * 50), b.y - q * 40); } c.globalAlpha = 1; } break;
        case 'bocarra': if (s.f && tras) { cometa('#D8362F', '#FFD9BF', 12, 46); for (const q of [0, 1, 2]) { c.beginPath(); c.arc(b.x - D * (34 + q * 30), b.y, 24 + q * 8, D > 0 ? -1 : Math.PI - 1, D > 0 ? 1 : Math.PI + 1); linha(TINTA, 7); linha(PAPEL, 3.4); } } break;
        case 'rebate': if (tras) { cometa(cor, PAPEL, 18, 50); this.aura(c, b.x, b.y, 40, PAPEL, 20); } break;
        default:
      }
    }

    props(c, m, camada) {
      const t = this.t, tras = camada === 'tras'; c.lineJoin = 'round';
      for (const o of m.props) {
        const vida = o.t / (o.T || o.t || 1);
        if (o.k === 'brasa' && !tras) { const h = 34 * clamp(vida * 2, 0.2, 1); this.labareda(c, o.x, G + 3, 13, h, '#E0402A', t * 12 + o.x, 2.4); this.labareda(c, o.x, G + 3, 7, h * 0.55, '#FFDB4D', t * 12 + o.x, 0); }
        else if (o.k === 'espinho' && !tras) { const q = vida > 0.85 ? (1 - vida) / 0.15 : clamp(vida * 3, 0, 1); for (const [dx, h, a] of [[-14, 34, -0.2], [0, 52, 0], [14, 38, 0.2]]) { c.beginPath(); c.moveTo(o.x + dx - 8, G + 3); c.lineTo(o.x + dx + a * 40, G - h * q); c.lineTo(o.x + dx + 8, G + 3); c.closePath(); c.fillStyle = '#5DBB6E'; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 3; c.stroke(); } }
        else if (o.k === 'renda' && !tras) {
          if (o.t < 1.2 && Math.sin(t * 24) < -0.2) continue;
          const s = o.side === 0 ? 1 : -1, x = o.x; c.save(); c.translate(x, 0); c.scale(s, 1); c.beginPath(); c.moveTo(-9, G); for (let y = G; y > G - W.GH; y -= 25) c.quadraticCurveTo(19 + Math.sin(t * 5 + y) * 2, y - 12, 8, y - 25); c.lineTo(-9, G - W.GH); c.closePath(); c.fillStyle = PAPEL; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 3.4; c.stroke();
          c.fillStyle = TINTA; for (let y = G - 12; y > G - W.GH; y -= 25) { c.beginPath(); c.arc(6, y, 4, 0, TAU); c.fill(); c.beginPath(); c.arc(-3, y - 12, 2.4, 0, TAU); c.fill(); } c.restore();
        } else if (o.k === 'ovo' && tras) { c.beginPath(); c.ellipse(o.x, G - 9, 9, 12, 0.15, 0, TAU); c.fillStyle = '#FFFFFF'; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 3; c.stroke(); }
        else if (o.k === 'boca' && !tras) {
          const p = m.players[o.side], x = p.x + p.dir * 24 * p.s, y = p.y - 44 * p.s, r = (32 + Math.sin(t * 26) * 4) * p.s;
          for (let i = 0; i < 14; i++) { const q = 1 - ((t * 1.9 + i / 14) % 1), a = i * 2.4 + p.x * 0.01, L = 70 + q * 250; c.globalAlpha = 1 - q; c.beginPath(); c.moveTo(x + Math.cos(a) * L, y + Math.sin(a) * L * 0.6); c.lineTo(x + Math.cos(a) * (L + 46), y + Math.sin(a) * (L + 46) * 0.6); c.strokeStyle = PAPEL; c.lineWidth = 4; c.stroke(); } c.globalAlpha = 1;
          c.beginPath(); c.ellipse(x, y, r, r * 0.82, 0, 0, TAU); c.fillStyle = '#7A1420'; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 5; c.stroke(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, a1 = a - 0.18, a2 = a + 0.18; c.beginPath(); c.moveTo(x + Math.cos(a1) * r, y + Math.sin(a1) * r * 0.82); c.lineTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.5); c.lineTo(x + Math.cos(a2) * r, y + Math.sin(a2) * r * 0.82); c.closePath(); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 2; c.stroke(); }
        }
      }
    }

    /* Obstáculos da Assombração */
    perigos(c, m, camada) {
      const t = this.t, tras = camada === 'tras'; c.lineJoin = 'round'; c.lineCap = 'round'; const st = (cor, w) => { c.strokeStyle = cor; c.lineWidth = w; c.stroke(); };
      const alvo = (x, r) => { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 18); c.beginPath(); c.ellipse(x, G + 8, r, r * 0.2, 0, 0, TAU); c.fillStyle = '#F7C23E'; c.fill(); st(TINTA, 3); c.globalAlpha = 1; };
      for (const h of m.hazards) {
        if (h.k === 'raio' && !tras) {
          if (h.est === 'aviso') { alvo(h.x, 52); c.beginPath(); c.arc(h.x - 26, 60, 26, 0, TAU); c.arc(h.x + 10, 46, 34, 0, TAU); c.arc(h.x + 42, 64, 22, 0, TAU); c.fillStyle = '#3A1226'; c.fill(); }
          else if (h.est === 'cai') { const P = [[0, -90], [26, 90], [-14, 150], [22, 300], [-10, 360], [8, G]], q = [[8, G], [-2, 372], [44, 288], [6, 164], [48, 74], [30, -90]]; c.beginPath(); P.concat(q).forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](h.x + x, y)); c.closePath(); c.fillStyle = '#FFF1A8'; c.fill(); st(TINTA, 5); }
        } else if (h.k === 'morcego' && h.est === 'voa' && !tras) { const q = Math.sin(t * 22) > 0 ? 1 : 0, im = this.peca('morcego' + q, (e) => PJ.Critters.morcego(q, e)); c.drawImage(im, h.x - 45, h.y - 32, 90, 63); }
        else if (h.k === 'espeto') {
          if (h.est === 'aviso' && tras) for (const x of h.xs) alvo(x, 38);
          if (h.est === 'fora' && !tras) { const q = clamp((1.1 - h.t) / 0.1, 0, 1) * clamp(h.t / 0.15, 0, 1); for (const x of h.xs) for (const [dx, a, A] of [[-22, -0.12, 50], [0, 0, 74], [22, 0.12, 54]]) { c.beginPath(); c.moveTo(x + dx - 10, G + 4); c.lineTo(x + dx + a * 60, G - A * q); c.lineTo(x + dx + 10, G + 4); c.closePath(); c.fillStyle = '#FFE9EF'; c.fill(); st(TINTA, 3.6); } }
        } else if (h.k === 'fogofatuo' && h.est === 'segue' && !tras) { const im = this.peca('fatuo', PJ.Critters.fatuo); c.save(); c.translate(h.x, h.y); c.scale(m.players[0].x < h.x ? -0.72 : 0.72, 0.72 + Math.sin(t * 9) * 0.05); c.drawImage(im, -40, -62, 80, 100); c.restore(); }
        else if (h.k === 'porteira') {
          if (h.est === 'aviso' && tras) alvo(h.x, 40);
          if (h.alt > 3 && !tras) { const y = G - h.alt; c.fillStyle = '#A4643A'; c.fillRect(h.x - 15, y, 30, h.alt + 3); c.strokeStyle = TINTA; c.lineWidth = 4.4; c.strokeRect(h.x - 15, y, 30, h.alt + 3); for (let i = 0; i < 4; i++) { const yy = y + 14 + i * 26; if (yy < G - 6) { c.beginPath(); c.moveTo(h.x - 14, yy); c.lineTo(h.x + 14, yy + 4); st(TINTA, 3); } } }
        } else if (h.k === 'tremor' && h.est === 'aviso' && tras) { for (let i = 0; i < 9; i++) { const x = 110 + i * 132 + Math.sin(t * 50 + i) * 4; c.beginPath(); c.moveTo(x, G + 6); c.lineTo(x + 16, G + 20); c.lineTo(x + 5, G + 34); c.lineTo(x + 22, G + 50); st('#F7C23E', 5); } }
      }
    }

    /* ------------------------------------------------------------- placar --- */
    hud(c, m, o) {
      const v = this.v, e = v.hud, w = v.w / e, meio = w / 2; c.save(); c.scale(e, e);
      const y = 10, junto = v.emPe;
      // tabuleta central
      const LW = m.surv ? 250 : 230, x0 = meio - LW / 2; c.fillStyle = TINTA; this.bloco(c, x0, y, LW, 74); c.fillStyle = PAPEL; c.textAlign = 'center'; c.textBaseline = 'middle';
      const txt = (s, x, yy, t, cor) => { c.font = `900 ${t}px ${LETRA}`; c.fillStyle = cor || PAPEL; c.fillText(s, x, yy); };
      if (m.surv) { txt(String(m.surv.derrubados), meio, y + 30, 48); txt(m.surv.derrubados === 1 ? 'derrubado' : 'derrubados', meio, y + 60, 17); }
      else {
        const pulsa = m.phase === 'gol' && m.gol ? 1 + 0.25 * Math.abs(Math.sin(m.pt * 9)) : 1;
        if (m.cfg.treino) { txt('lição', meio, y + 24, 22); txt(m.licao || '', meio, y + 51, 34); }
        else for (const s of [0, 1]) { c.save(); c.translate(meio + (s ? 76 : -76), y + 40); if (m.gol && m.phase === 'gol' && m.gol.side === s) c.scale(pulsa, pulsa); txt(String(m.score[s]), 0, 0, 56); c.restore(); }
        const seg = Math.max(0, Math.ceil(m.clock)), fim = m.clock <= 10 && !m.sudden && !m.cfg.semRelogio;
        if (m.cfg.semRelogio) { if (!m.cfg.treino) txt('×', meio, y + 38, 26); }
        else if (m.sudden) { txt('morte', meio, y + 28, 21, '#FF8D7A'); txt('súbita', meio, y + 48, 21, '#FF8D7A'); }
        else { c.fillStyle = fim ? '#D8362F' : PAPEL; this.bloco(c, meio - 38, y + 12, 76, 50); txt(String(seg), meio, y + 39, 42, fim ? PAPEL : TINTA); }
      }
      // cada lado: retrato, nome, sanfona e vida
      const larg = junto ? Math.min(meio - 22, 300) : Math.min(meio - LW / 2 - 28, 350), yy = junto ? y + 88 : y;
      m.players.forEach((p, i) => this.lado(c, m, p, i, i ? w - 14 : 14, yy, larg, o));
      c.restore();
    }
    bloco(c, x, y, w, h) { c.beginPath(); c.moveTo(x + 3, y); c.lineTo(x + w - 5, y + 2); c.lineTo(x + w, y + h - 4); c.lineTo(x + w - 4, y + h); c.lineTo(x + 5, y + h - 1); c.lineTo(x, y + 5); c.closePath(); c.fill(); }

    lado(c, m, p, i, x, y, larg, o) {
      const d = i ? -1 : 1, f = this.figura(p), t = this.t;
      c.save(); c.translate(x, y); c.scale(d, 1);
      c.fillStyle = f.cor; c.strokeStyle = TINTA; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(2, 2); c.lineTo(70, 0); c.lineTo(72, 72); c.lineTo(0, 74); c.closePath(); c.fill(); c.stroke();
      c.save(); c.clip(); c.drawImage(p.fx.stun > 0 ? f.dor : f.normal, 36 - 112 * 0.6, 44 - 142 * 0.6, 220 * 0.6, 232 * 0.6); c.restore(); c.stroke();
      // nome (desfaz o espelho para o texto ficar legível)
      c.save(); c.translate(84, 16); c.scale(d, 1); c.font = `900 23px ${LETRA}`; c.textAlign = i ? 'right' : 'left'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = TINTA; const nome = (o.rotulos && o.rotulos[i]) || PJ.CHAR[p.char].nome; c.strokeText(nome, 0, 0); c.fillStyle = PAPEL; c.fillText(nome, 0, 0); c.restore();
      this.sanfona(c, 84, 32, Math.max(120, larg - 88), p, f.cor, t, m, d, o, i);
      if (m.cfg.hp) { const L = Math.max(120, larg - 88), q = clamp(p.hp / p.hpMax, 0, 1); c.fillStyle = TINTA; this.bloco(c, 82, 72, L + 4, 18); c.fillStyle = q > 0.35 ? '#E8573F' : Math.sin(t * 12) > 0 ? '#FFDB4D' : '#D8362F'; c.fillRect(86, 76, (L - 5) * q, 10); }
      if (m.surv && i === 0) for (let k = 0; k < m.surv.vidas; k++) { const cx = 94 + (k % 10) * 21, cy = 86 + Math.floor(k / 10) * 20, vivo = k < m.surv.vidas - m.surv.sofridos; c.beginPath(); c.moveTo(cx, cy + 7); c.bezierCurveTo(cx - 13, cy - 2, cx - 6, cy - 11, cx, cy - 4); c.bezierCurveTo(cx + 6, cy - 11, cx + 13, cy - 2, cx, cy + 7); c.fillStyle = vivo ? '#E8573F' : TINTA; c.fill(); c.lineWidth = 2.6; c.strokeStyle = TINTA; c.stroke(); }
      if (m.surv && i === 1) for (let k = 0; k < m.cfg.sobrevive.alvo; k++) { c.beginPath(); c.arc(96 + k * 24, 85, 8, 0, TAU); c.fillStyle = k < m.surv.nele ? '#F7C23E' : TINTA; c.fill(); c.lineWidth = 3; c.stroke(); }
      c.restore();
    }

    /* Barra de poder: uma sanfona que abre conforme enche */
    sanfona(c, x, y, L, p, cor, t, m, d, o, i) {
      const cheia = p.energia >= 100, usando = p.carga > 0 || p.fx.beast > 0, q = usando ? (p.carga > 0 ? p.carga / 8 : p.fx.beast / 8) : p.energia / 100;
      const fole = L - 56, abre = lerp(0.13, 1, clamp(q, 0, 1)) * fole, n = 13, h = 30, tr = cheia ? Math.sin(t * 22) * 1.8 : 0;
      c.save(); c.translate(x, y + tr); c.lineJoin = 'round'; c.strokeStyle = TINTA; c.lineWidth = 3;
      c.fillStyle = TINTA; c.globalAlpha = 0.28; c.fillRect(24, 13, fole + 8, 6); c.globalAlpha = 1;
      for (let k = 0; k < n; k++) { const a = 24 + (abre * k) / n, b = 24 + (abre * (k + 1)) / n, mi = (a + b) / 2; c.beginPath(); c.moveTo(a, 3); c.lineTo(mi, -1); c.lineTo(b, 3); c.lineTo(b, h - 3); c.lineTo(mi, h + 1); c.lineTo(a, h - 3); c.closePath(); c.fillStyle = cheia || usando ? (k % 2 ? '#FFDB4D' : '#E8573F') : k % 2 ? cor : Sc.mix(cor, TINTA, 0.28); c.fill(); c.lineWidth = 2.2; c.stroke(); }
      c.lineWidth = 3.4; c.fillStyle = PAPEL; c.beginPath(); c.rect(0, -3, 25, h + 6); c.fill(); c.stroke(); for (let k = 0; k < 5; k++) { c.fillStyle = TINTA; c.fillRect(2, 1 + k * 6, k % 2 ? 9 : 14, 3); }
      const bx = 24 + abre; c.fillStyle = '#D8362F'; c.beginPath(); c.rect(bx, -3, 24, h + 6); c.fill(); c.stroke(); c.fillStyle = PAPEL; for (let a = 0; a < 2; a++) for (let b = 0; b < 4; b++) { c.beginPath(); c.arc(bx + 7.5 + a * 9, 3.5 + b * 7.6, 2.1, 0, TAU); c.fill(); }
      if (cheia || p.carga > 0) { c.save(); c.translate(24 + fole / 2, h / 2); c.scale(d, 1); c.font = `900 22px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = TINTA; c.lineWidth = 7; const s = p.carga > 0 ? 'Toque na bola!' : !p.cpu && o.tecla && o.tecla[i] ? `Poder! (${o.tecla[i]})` : 'Poder!'; c.strokeText(s, 0, 1); c.fillStyle = PAPEL; c.fillText(s, 0, 1); c.restore(); }
      c.restore();
    }

    /* ----------------------------------------------- cartazes e letreiros --- */
    /* Capa de folheto da peleja */
    cartaz(m) {
      const e = clamp(this.v.dpr * Math.max(0.8, this.v.hud), 1, 2), w = 620, h = 420, A = m.arena.cor, [a, b] = m.players;
      const g = new PJ.Wood.Print(w, h, e, { seed: 77 }), F = PJ.Wood; g.corpo(F.ret(8, 8, w - 16, h - 16), Sc.mix(A.ceu, PAPEL, 0.12), 5, 3); g.line(F.ret(20, 20, w - 40, h - 40), 3);
      const q = F.ret(36, 122, w - 72, 212); g.dentro(q, () => { g.c.fillStyle = A.sol; g.c.fillRect(0, 0, w, h); Sc.raiosDeSol(g, w / 2, 250, 20, 420, 26, A.ceu2); g.c.fillStyle = A.chao; g.c.fillRect(0, 306, w, 60); g.k.fillRect(0, 304, w, 5); }); g.line(q, 4);
      const base = g.finish({ sal: 0.014 }), x = base.getContext('2d'); x.scale(e, e);
      const fa = this.figura(a), fb = this.figura(b), H = 0.92; x.drawImage(fa.grito, 172 - Po.CAB.ox * H, 236 - Po.CAB.oy * H + 16, Po.CAB.w * H, Po.CAB.h * H); x.save(); x.translate(w, 0); x.scale(-1, 1); x.drawImage(fb.grito, 172 - Po.CAB.ox * H, 236 - Po.CAB.oy * H + 16, Po.CAB.w * H, Po.CAB.h * H); x.restore();
      x.drawImage(this.peca('bola', PJ.Critters.bola), w / 2 - 33, 208, 66, 66);
      x.fillStyle = TINTA; x.textAlign = 'center'; x.textBaseline = 'middle'; const cab = (s, y, t, max) => { x.font = `900 ${t}px ${LETRA}`; let tt = t; while (x.measureText(s).width > max && tt > 14) { tt -= 1; x.font = `900 ${tt}px ${LETRA}`; } x.fillText(s, w / 2, y); };
      const A1 = PJ.CHAR[a.char], B1 = PJ.CHAR[b.char]; cab('A peleja', 50, 30, 400); cab(`${A1.de} ${PJ.nomeDe(a.char, a.enc)} ${B1.com} ${PJ.nomeDe(b.char, b.enc)}`, 88, 42, w - 76);
      cab(m.cfg.subtitulo || m.arena.nome, 366, 28, w - 90); this.cartazC = { c: base, w, h };
    }

    faixas(c, m, dt, o) {
      const v = this.v, e = v.hud, cx = v.w / 2, cy = v.oy + 300 * v.esc;
      const estampa = (s, x, y, k, r) => { c.save(); c.translate(x, y); if (r) c.rotate(r); const w = (s.c.width / s.e) * k, h = (s.c.height / s.e) * k; c.drawImage(s.c, -w / 2, -h / 2, w, h); c.restore(); };
      const caber = (s, k) => Math.min(k, (v.w * 0.94) / (s.c.width / s.e));
      if (m.phase === 'intro' && this.cartazC) {
        const q = m.pt, ent = ease.outBack(clamp(q / 0.45, 0, 1)), sai = ease.inCubic(clamp((q - 2.2) / 0.4, 0, 1)), k = Math.min(e * 1.08, (v.w * 0.94) / 620, (v.h * 0.86) / 420), P = this.cartazC;
        c.fillStyle = TINTA; c.globalAlpha = 0.5 * (1 - sai); c.fillRect(0, 0, v.w, v.h); c.globalAlpha = 1; c.save(); c.translate(cx, v.h * 0.5 - (1 - ent) * v.h - sai * v.h); c.rotate(-0.025 + (1 - ent) * 0.12); c.drawImage(P.c, (-P.w * k) / 2, (-P.h * k) / 2, P.w * k, P.h * k); c.restore();
      }
      if (this.corte) { // corte de cena do poder
        const q = (this.corte.t += dt) / 0.62; if (q >= 1) this.corte = null; else {
          const C = this.corte, d = C.side ? -1 : 1, en = ease.outCubic(clamp(q / 0.25, 0, 1)), sa = ease.inCubic(clamp((q - 0.78) / 0.22, 0, 1)), h = 190 * e, cor = PJ.CHAR[C.char].papel, y = cy - h * 0.55;
          c.save(); c.translate(cx, y + h / 2); c.rotate(-0.045 * d); const des = (1 - en) * -d * v.w * 1.2 + sa * d * v.w * 1.2; c.translate(des, 0);
          c.fillStyle = TINTA; c.fillRect(-v.w, -h / 2 - 7, v.w * 2, h + 14); c.fillStyle = cor; c.fillRect(-v.w, -h / 2, v.w * 2, h); c.save(); c.beginPath(); c.rect(-v.w, -h / 2, v.w * 2, h); c.clip();
          c.fillStyle = Sc.mix(cor, TINTA, 0.16); for (let i = -12; i < 13; i++) { c.beginPath(); c.moveTo(i * 90 * e + this.t * 380 * d, -h); c.lineTo((i * 90 + 34) * e + this.t * 380 * d, -h); c.lineTo((i * 90 - 60) * e + this.t * 380 * d, h); c.lineTo((i * 90 - 94) * e + this.t * 380 * d, h); c.fill(); }
          const f = this.figura(m.players[C.side]), k = 1.5 * e, hx = -d * Math.min(v.w * 0.3, 330 * e); c.save(); c.translate(hx, 26 * e); c.scale(d * k, k); c.drawImage(f.grito, -Po.CAB.ox, -Po.CAB.oy, Po.CAB.w, Po.CAB.h); c.restore(); c.restore();
          const s = this.carimbo(C.nome, 70, {}); const kk = Math.min(e, (v.w * 0.58) / (s.c.width / s.e)); estampa(s, d * Math.min(v.w * 0.16, 150 * e), 4 * e, kk, 0); c.restore();
        }
      }
      if (m.phase === 'gol' && m.gol && !o.replay) {
        const q = clamp(m.pt / 0.32, 0, 1), s = this.carimbo(m.gol.contra ? 'Gol contra!' : m.gol.como === 'contra' ? 'Gol de rebate!' : 'Gol!', 150, { cor: PJ.CHAR[m.players[m.gol.side].char].papel }); estampa(s, cx, cy - 20 * e, caber(s, e * 1.15) * lerp(2.1, 1, ease.outCubic(q)), -0.06);
      }
      if (m.phase === 'aviso' && m.aviso) {
        const q = ease.outBack(clamp(m.pt / 0.35, 0, 1)); if (m.aviso.k === 'morte') { const s = this.carimbo('Morte súbita!', 120, { cor: '#FF8D7A' }); estampa(s, cx, cy - 30 * e, caber(s, e) * q, -0.04); const s2 = this.carimbo('O próximo gol decide', 44, {}); estampa(s2, cx, cy + 66 * e, caber(s2, e) * q, 0); }
        else { const s = this.carimbo(`Lá vem ${PJ.CHAR[m.aviso.char].nome}!`, 92, { cor: PJ.CHAR[m.aviso.char].papel }); estampa(s, cx, cy - 10 * e, caber(s, e) * q, -0.03); }
      }
      if (m.phase === 'fim' && m.result) {
        const q = ease.outBack(clamp(m.pt / 0.4, 0, 1)), r = m.result, s = this.carimbo(r.motivo === 'nocaute' ? 'Nocaute!' : r.vencedor < 0 ? 'Deu empate!' : 'Fim de peleja!', 118, { cor: r.vencedor < 0 ? PAPEL : PJ.CHAR[m.players[r.vencedor].char].papel }); estampa(s, cx, cy - 16 * e, caber(s, e) * q, -0.04);
      }
      if (m.phase === 'play' && m.clock <= 3 && m.clock > 0 && !m.sudden && !m.cfg.semRelogio) { const n = Math.ceil(m.clock), q = n - m.clock, s = this.carimbo(String(n), 170, {}); c.globalAlpha = 0.55 * (1 - q); estampa(s, cx, cy - 40 * e, e * (1 + q * 0.5), 0); c.globalAlpha = 1; }
    }

    moldura(c) {
      const v = this.v, e = v.hud, b = 16 * e; c.fillStyle = TINTA; c.fillRect(0, 0, v.w, b); c.fillRect(0, v.h - b, v.w, b); c.fillRect(0, 0, b, v.h); c.fillRect(v.w - b, 0, b, v.h);
      const s = this.carimbo('Repeteco', 46, { cor: '#F7C23E' }), w = (s.c.width / s.e) * e, h = (s.c.height / s.e) * e; c.drawImage(s.c, b + 8 * e, b + 2 * e, w, h);
    }
  }

  PJ.Renderer = Renderer;
})(globalThis.PJ);
