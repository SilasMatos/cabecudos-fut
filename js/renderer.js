/* ============================================================================
 * Game Engine (desenho) — transforma o estado da partida em tela.
 *
 * Lê o objeto da partida e nunca o altera, por isso serve igualmente para o
 * jogo ao vivo, para o repeteco e para quem recebe a partida pela rede.
 *
 * O campo em perspectiva é do estadio.js, as figuras são do arte.js e o placar
 * com os letreiros fica em placar.js. Aqui se monta o quadro: jogadores, bola,
 * golpes, mascotes e obstáculos.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { TAU, clamp, lerp, ease } = PJ.U, W = PJ.WORLD, G = W.G, K = PJ.Phys.K, Po = PJ.Portraits, A = PJ.Arte, Es = PJ.Estadio, mix = PJ.Scenery.mix, { NOITE, LETRA, TB, PB, macio, rgba } = A;
  const HU = 0.86;                       // unidade do retrato → mundo
  const VISTA = { w: 1350, h: 764, toque: 850, alto: 38 }; // recorte do mundo que sempre cabe na tela
  const TRACO = 'rgba(8,14,44,.6)', BRANCO = '#FFFFFF';

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.c = canvas.getContext('2d', { alpha: false });
      this.fx = new PJ.FX(); this.spr = new Map(); this.carimbos = new Map();
      this.an = [this.novaAnim(), this.novaAnim()]; this.trilha = []; this.t = 0; this.corte = null; this.zoom = 1; this.cam = 0; this.foco = { x: 640, y: G }; this.fila = [];
      this.v = { esc: 1, ox: 0, oy: 0, w: 1280, h: 720, dpr: 1 };
    }
    novaAnim() { return { fase: 0, sq: 1, sqV: 0, pisca: 2, giro: 0, chao: true, rot: 0, nome: 0 }; }

    /* Enquadramento: o campo inteiro sempre cabe. Sobra lateral vira cenário;
     * no toque, o campo encolhe um pouco para os botões não cobrirem os gols. */
    medir(toque) {
      const r = this.cv.getBoundingClientRect(), w = Math.max(320, r.width), h = Math.max(200, r.height), dpr = Math.min(window.devicePixelRatio || 1, 2);
      const alt = toque && w > h ? VISTA.toque : VISTA.h, esc = Math.min(w / VISTA.w, h / alt), sobra = h - alt * esc, em_pe = h > w * 1.05;
      const v = { w, h, dpr, esc, ox: (w - W.W * esc) / 2, oy: VISTA.alto * esc + (em_pe ? Math.max(0, sobra * (toque ? 0.27 : 0.4)) : sobra * 0.5), emPe: em_pe, toque: !!toque };
      v.hud = em_pe ? clamp(w / 640, 0.52, 1) : clamp(Math.min(w / 1180, h / 640), 0.56, 1.5);
      if (this.cv.width !== Math.round(w * dpr) || this.cv.height !== Math.round(h * dpr)) { this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); }
      const antes = this.v; this.v = v;
      if (Math.abs((antes.esc * antes.dpr) / (v.esc * v.dpr) - 1) > 0.12) { this.spr.clear(); this.cena = null; }
      return v;
    }

    get px() { return this.v.esc * this.v.dpr; }

    /* Figuras do jogador, geradas uma vez e guardadas. Se a imagem completa da
     * cabeça chegar depois, a figura é refeita com ela. */
    figura(p) {
      const fora = !!this.fora && p.side === 1, k = [p.char, p.enc ? 1 : 0, fora ? 2 : 1, (p.itens || []).join('.')].join('|'), n = A.nitido(p.char);
      let f = this.spr.get(k);
      if (!f || f.n < n) {
        const q = this.px * Math.max(1, p.s0 || 1), e = clamp(q * HU * 1.08, 0.6, 2.6), e2 = clamp(q * 1.08, 0.6, 3), o = { enc: p.enc, itens: p.itens, fora }, b = A.corpo(p.char, p.itens, fora), cor = PJ.CHAR[p.char].papel;
        if (p.enc) for (const x of ['pele', 'manga', 'punho', 'perna', 'mao']) if (b[x]) b[x] = mix(b[x], cor, 0.62);
        f = { n, b, cor, tronco: A.tronco(p.char, e2, o), troncoE: b.uni ? A.tronco(p.char, e2, Object.assign({ esq: true }, o)) : null, pe: A.pe(p.char, e2, o), calcao: b.uni ? (p.enc ? mix(b.uni.calcao, cor, 0.62) : b.uni.calcao) : null, friso: b.uni ? (b.uni.punho === b.uni.calcao ? b.uni.meiao : b.uni.punho) : null };
        for (const x of ['normal', 'pisca', 'grito', 'dor']) f[x] = n === 1 && f.normal ? f.normal : Po.cabeca(p.char, x, e, o);
        this.spr.set(k, f);
      }
      return f;
    }
    peca(k, fn) { let s = this.spr.get(k); if (!s) { s = fn(clamp(this.px * 1.05, 0.6, 2.4)); this.spr.set(k, s); } return s; }

    /* Prepara tudo o que a partida vai usar (evita engasgo no primeiro quadro) */
    prepara(m) {
      this.fx.limpa(); this.trilha.length = 0; this.an = [this.novaAnim(), this.novaAnim()]; this.corte = null; this.cartazC = null; this.cam = 0;
      if (this.spr.size > 40) this.spr.clear(); // muita gente já passou por aqui: solta a memória
      this.troca = true; this.arena(m); m.players.forEach((p) => this.figura(p)); if (m.phase === 'intro') this.fx.festa.entrada(this.cena.marcas, this.cena.est);
      for (const a of m.pets) this.peca('pet' + a.id + a.n, (e) => PJ.Critters.pet(a.id, a.n, e));
      this.cartaz(m); this.fila = this.letreiros(m).map((q) => q.c).concat(this.cena.pano || []);
    }
    /* Ensaio com o aviso de espera ainda na frente. Num navegador recém-aberto, a placa
     * de vídeo monta cada tipo de desenho na primeira vez que o usa, e isso travava a
     * abertura do primeiro jogo e o primeiro gol. Aqui ela vê de tudo antes. */
    ensaia(m) {
      this.prepara(m); this.quadro(m, 1 / 60, {}); m.phase = 'play'; for (let i = 0; i < 90; i++) PJ.Match.tick(m, [null, null]); m.events.length = 0; this.quadro(m, 1 / 60, { nomes: ['Você', ''] });
      m.phase = 'gol'; m.gol = { side: 0, como: 'chute', x: 1200, y: 500, rali: 0 }; m.pt = 0.9; this.evento({ e: 'gol', side: 0 }, m); for (let i = 0; i < 3; i++) this.quadro(m, 0.25, {});
      const s = PJ.Wood.novoCanvas(1, 1).getContext('2d'); for (const q of [this.cv, ...this.fila]) s.drawImage(q, 0, 0, 1, 1); s.getImageData(0, 0, 1, 1); this.fila = []; this.fx.limpa(); this.zoom = 1; // ler um ponto obriga a placa a terminar agora o que deixou para depois
    }
    arena(m) {
      if (this.cena && this.cena.id === m.arena.id && !this.troca) return this.cena;
      this.troca = false; this.fora = A.choca(m.players[0].char, m.players[1].char); return (this.cena = Es.prepara(m, clamp(this.px, 0.6, 2), this.cena));
    }

    evento(e, m) {
      this.fx.evento(e, m);
      const a = this.an[e.side];
      if (e.e === 'poder') { const p = m.players[e.side]; this.corte = { t: 0, side: e.side, char: p.char, enc: p.enc, nome: PJ.Abilities.defs[e.k].nome }; }
      else if (e.e === 'pulo' && a) { a.sq = 1.16; a.sqV = 0; }
      else if (e.e === 'pouso' && a) { a.sq = clamp(1 - e.f / 4200, 0.74, 0.96); a.sqV = 0; }
      else if (e.e === 'canelada') { this.an[1 - e.side].sq = 0.84; }
      else if (e.e === 'proximo') { this.an[1] = this.novaAnim(); this.troca = true; } // outro rival: refaz placas e bandeiras
    }

    /* ------------------------------------------------------------ quadro ---- */
    quadro(m, dt, o) {
      o = o || {};
      const c = this.c, v = this.v, f = this.fx, b = m.ball; this.t += dt; f.passo(dt, this.animo(m));
      const cena = this.arena(m), t = this.t;

      // trilha da bola (para rastros e para o corpo da cobra)
      if (!m.hitstop) { this.trilha.push({ x: b.x, y: b.y, h: b.hid }); if (this.trilha.length > 34) this.trilha.shift(); }
      const ult = this.trilha[this.trilha.length - 2]; if (ult && Math.hypot(b.x - ult.x, b.y - ult.y) > 240) this.trilha.length = 0;

      // câmera: segue a bola com atraso; quem pediu menos movimento fica com ela parada
      const alvo = f.reduz ? 0 : clamp((b.x - 640) * 0.21, -120, 120); this.cam += (alvo - this.cam) * Math.min(1, dt * 2.4); const cam = this.cam;
      this.enquadra(m, o, dt); const z = this.zoom, F = this.foco, tr = f.treme, sx = tr ? Math.sin(t * 91) * tr * 0.6 : 0, sy = tr ? Math.cos(t * 77) * tr * 0.6 : 0;
      c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); c.fillStyle = cena.d.ceu; c.fillRect(0, 0, v.w, v.h); c.imageSmoothingQuality = 'medium';
      c.translate(v.ox + (F.x + sx) * v.esc, v.oy + (F.y + sy) * v.esc); c.scale(v.esc * z, v.esc * z); c.translate(-F.x, -F.y);

      const folga = 40, gol = m.phase === 'gol' && m.gol ? m.gol.side : null;
      Es.atras(c, cena, cam, { t, dt, esq: -v.ox / v.esc - folga, dir: (v.w - v.ox) / v.esc + folga, topo: -v.oy / v.esc - folga, base: (v.h - v.oy) / v.esc + folga, fes: clamp(f.pulo / 0.6, 0, 1) * (f.festa.lado == null ? 1 : 0.55), gol, calmo: f.reduz, festa: f.festa, escuro: this.celular(m) });
      this.vivo(c, m); Es.balanca(cena, m, Math.min(dt, 0.033));
      for (const l of [0, 1]) Es.gol(c, cena, cam, l, 'tras');
      this.props(c, m, 'tras'); this.perigos(c, m, 'tras');
      for (const p of m.players) this.sombra(c, p.x, p.y, 46 * p.s);
      if (!b.hid) this.sombra(c, b.x, b.y + b.r, b.r * 1.35);
      for (const a of m.pets) this.pet(c, a);
      if (b.sp) this.golpe(c, m, 'tras');
      const ordem = b.last === 0 ? [1, 0] : [0, 1];
      for (const i of ordem) this.jogador(c, m, m.players[i], this.an[i], dt);
      if (m.phase !== 'intro') this.bola(c, m);
      if (b.sp) this.golpe(c, m, 'frente');
      this.props(c, m, 'frente'); this.perigos(c, m, 'frente');
      for (const l of [0, 1]) Es.gol(c, cena, cam, l, 'frente');
      f.desenha(c); f.textos(c);
      this.setas(c, m, o);

      c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      this.vinheta(c); if (this.fila.length) { c.globalAlpha = 0.01; c.drawImage(this.fila.pop(), v.w - 1, v.h - 1, 1, 1); c.globalAlpha = 1; } // um letreiro por quadro: no gol já está pronto na placa
      if (o.replay) this.moldura(c); else if (!o.semHud) this.hud(c, m, o);
      this.faixas(c, m, dt, o);
    }

    /* Câmera: no gol chega perto da rede e depois procura quem marcou; no repeteco
     * acompanha a bola. O zoom é em volta de um ponto da tela, então nunca mostra
     * a beirada do cenário. */
    enquadra(m, o, dt) {
      const b = m.ball, f = this.fx, F = this.foco, gl = m.phase === 'gol' && m.gol, fim = m.phase === 'fim' && m.result && m.result.vencedor >= 0; let z = 1, x = F.x, y = F.y;
      if (f.reduz) z = 1; else if (o.replay) { z = 1.15; x = b.x; y = b.y; } else if (b.sp && b.sp.id !== 'garra') { z = 1.035; x = 640; y = G; }
      else if (gl || fim) { const q = m.players[gl ? m.gol.side : m.result.vencedor], perto = gl && m.pt < 0.5; z = gl && m.pt > PJ.Match.T.gol - 0.4 ? 1 : perto ? 1.2 : 1.1; x = perto ? b.x : q.x; y = perto ? b.y : q.y - 60; }
      const k = Math.min(1, dt * (gl && m.pt < 0.5 ? 9 : 4.5)); if (this.zoom < 1.004) { F.x = clamp(x, 70, 1210); F.y = clamp(y, 150, G); } else { F.x += (clamp(x, 70, 1210) - F.x) * k; F.y += (clamp(y, 150, G) - F.y) * k; } this.zoom += (z - this.zoom) * k;
    }
    /* O quanto a torcida está agitada, de 0 a 1 */
    animo(m) {
      if (m.phase === 'gol' || m.phase === 'fim') return 1; if (m.phase !== 'play') return 0.25;
      return Math.min(1, clamp((Math.abs(m.ball.x - 640) - 180) / 420, 0, 1) * 0.55 + (m.ball.sp ? 0.3 : 0) + (m.sudden ? 0.4 : !m.cfg.semRelogio && m.clock <= 10 ? 0.35 : 0));
    }
    /* Celulares acesos: na entrada, no fim apertado, no gol de ouro e na festa */
    celular(m) { const quer = m.phase === 'intro' ? 0.7 : m.phase === 'gol' || m.phase === 'fim' ? 0.75 : m.sudden || m.phase === 'aviso' ? 0.9 : !m.cfg.semRelogio && m.clock <= 10 ? 0.6 : 0.16; this.cel = (this.cel || 0) + (quer - (this.cel || 0)) * 0.05; return this.cel; }

    vinheta(c) {
      const v = this.v; if (!this.vin) { const s = this.vin = PJ.Wood.novoCanvas(160, 90), x = s.getContext('2d'), g = x.createRadialGradient(80, 46, 34, 80, 45, 98); g.addColorStop(0, 'rgba(4,8,30,0)'); g.addColorStop(0.6, 'rgba(4,8,30,.06)'); g.addColorStop(1, 'rgba(4,8,30,.5)'); x.fillStyle = g; x.fillRect(0, 0, 160, 90); }
      c.drawImage(this.vin, 0, 0, v.w, v.h);
    }
    sombra(c, x, y, r) { const h = clamp((G - y) / 420, 0, 1), w = r * (1.12 - h * 0.42); c.globalAlpha = 0.72 - h * 0.46; c.drawImage(macio('#040A1C'), x - w, G + 3 - w * 0.27, w * 2, w * 0.54); c.globalAlpha = 1; }

    /* Vida do cenário: vaga-lumes, brasas no ar, vento */
    vivo(c, m) {
      const t = this.t, id = m.arena.id;
      if (id === 'mata' || id === 'encruzilhada') { const s = macio(id === 'mata' ? '#F2FF8A' : '#C79BFF'); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { const x = (i * 173 + Math.sin(t * 0.5 + i) * 60) % 1280, y = 230 + ((i * 97) % 270) + Math.sin(t * 0.9 + i * 2) * 26; c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7); c.drawImage(s, x - 11, y - 11, 22, 22); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      if (id === 'saojoao') { const s = macio('#FFB02E'); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 18; i++) { const q = (t * 0.16 + i * 0.137) % 1; c.globalAlpha = Math.sin(q * Math.PI) * 0.9; c.drawImage(s, 640 + Math.sin(i * 2.7 + t * 0.7) * (30 + q * 190) - 4, 500 - q * 420, 8, 8); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      if (Math.abs(m.vento) > 40) { // riscos de vento
        const d = Math.sign(m.vento), n = Math.round(Math.abs(m.vento) / 20); c.strokeStyle = 'rgba(255,255,255,.36)'; c.lineWidth = 2; c.lineCap = 'round';
        c.beginPath(); for (let i = 0; i < n; i++) { const x = (((i * 331 + t * 620 * d) % 1600) + 1600) % 1600 - 160, y = 90 + ((i * 113) % 380); c.moveTo(x, y); c.quadraticCurveTo(x + 46 * d, y - 9, x + 104 * d, y + 2); } c.stroke();
      }
    }
    /* Labareda com brilho: três línguas de fogo, uma dentro da outra */
    fogo(c, x, y, w, h, f) {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55; c.drawImage(macio('#FF6A14'), x - w * 2.3, y - h * 1.15, w * 4.6, h * 1.7); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      const P = [[-0.92, 0.4], [-0.6, 0.76], [-0.3, 0.52], [0, 1], [0.32, 0.56], [0.62, 0.82], [0.94, 0.38]];
      for (const [k, c0, c1] of [[1, '#E8300F', '#FF9A1F'], [0.66, '#FF8A1A', '#FFD84A'], [0.36, '#FFD23F', '#FFFBE6']]) {
        const w1 = w * k, h1 = h * k, g = c.createLinearGradient(0, y - h1, 0, y + w1 * 0.3); g.addColorStop(0, rgba(c0, 0.15)); g.addColorStop(0.35, c0); g.addColorStop(1, c1); c.fillStyle = g; c.beginPath(); c.moveTo(x - w1, y);
        let ax = x - w1, ay = y; for (const [i, [a, b]] of P.entries()) { const px = x + a * w1 + Math.sin(f + i * 1.9 + k * 4) * w1 * 0.16, py = y - b * h1 * (0.86 + 0.18 * Math.sin(f * 1.3 + i * 2.3)); c.quadraticCurveTo(ax, ay, (ax + px) / 2, (ay + py) / 2); ax = px; ay = py; }
        c.quadraticCurveTo(ax, ay, x + w1, y); c.quadraticCurveTo(x, y + w1 * 0.4, x - w1, y); c.fill();
      }
    }

    /* ----------------------------------------------------------- jogador ---- */
    jogador(c, m, p, an, dt) {
      const f = this.figura(p), B = f.b, fx = p.fx, s = p.s, d = p.dir, vf = p.vx * d, t = this.t, parado = m.hitstop > 0;
      if (!parado) {
        an.fase += vf * dt * 0.07; an.sqV += (1 - an.sq) * 260 * dt; an.sqV *= 1 - 13 * dt; an.sq = clamp(an.sq + an.sqV * dt, 0.7, 1.25);
        an.pisca -= dt; if (an.pisca < -0.12) an.pisca = 1.6 + Math.random() * 3; an.giro = fx.lift > 0 ? an.giro + dt * 15 : 0;
      }
      const vence = (m.phase === 'gol' && m.gol && m.gol.side === p.side) || (m.phase === 'fim' && m.result && m.result.vencedor === p.side);
      const perde = (m.phase === 'gol' && m.gol && m.gol.side !== p.side) || (m.phase === 'fim' && m.result && m.result.vencedor === 1 - p.side);
      const pulinho = vence && p.chao ? Math.abs(Math.sin(t * 9)) * 26 : 0;

      if (p.carga > 0 || fx.beast > 0) this.aura(c, p.x, p.y - 74 * s, 104 * s, fx.beast > 0 ? '#FFD23F' : f.cor, p.carga > 0 && p.carga < 2 ? 18 : 6);
      if (p.dT > 0) { for (const k of [1, 2, 3]) { c.globalAlpha = 0.34 - k * 0.08; this.cabeca(c, f.normal, p.x - p.dDir * 30 * k, p.y, s, d, 0, 1); } c.globalAlpha = 1; }

      c.save(); c.translate(p.x, p.y - pulinho); c.scale(d, 1);
      if (fx.lift > 0) { c.translate(0, -60 * s); c.rotate(an.giro); c.translate(0, 60 * s); }
      if (perde && m.phase === 'fim' && m.result.motivo === 'nocaute') { c.translate(0, -14); c.rotate(-1.25 * ease.outCubic(clamp(m.pt / 0.5, 0, 1))); }

      const k = clamp(Math.abs(vf) / 130, 0, 1), si = Math.sin(an.fase), co = Math.cos(an.fase), ar = !p.chao, chut = p.kT >= 0;
      const esp = B.pernas === 0 ? 0 : 1, um = B.pernas === 1;
      let salto = um && p.chao ? Math.abs(si) * 13 * k * s : 0; if (!esp && p.chao) salto = Math.abs(si) * 6 * k * s;
      const sobe = f.calcao ? 6 * s : 0, quadril = -20 * s - sobe - salto; // sobe: gente de time fica um pouco mais alta que o corpo da física, para as pernas aparecerem
      let Fr = ar ? [13 * s, -6 * s] : [lerp(11, si * 21, k) * s, -Math.max(0, co) * 13 * k * s], Tr = ar ? [-12 * s, -11 * s] : [lerp(-11, -si * 21, k) * s, -Math.max(0, -co) * 13 * k * s];
      if (um) { Fr = [2 * s, ar ? -7 * s : -salto]; Tr = null; } if (!esp) { Fr = [16 * s, -salto + (ar ? -4 : 0)]; Tr = null; }
      let ang = ar ? 0.25 : 0; if (chut) { const pe = PJ.Player.foot(p); Fr = [(pe.x - p.x) * d, pe.y - p.y + pulinho]; ang = -clamp(pe.a, -0.5, 1.5) * 0.75; }
      if (fx.invert > 0) ang += Math.sin(t * 14) * 0.3;

      const incl = clamp(vf / 1500, -0.17, 0.17) + (chut ? -0.13 * Math.sin(clamp(p.kT / 0.3, 0, 1) * Math.PI) : 0);
      const tubo = (x0, y0, x1, y1, w, cor, dob, reta) => A.tubo(c, x0, y0, x1, y1, w * s, cor, (dob || 0) * s, reta);
      // perna: no uniforme vem a pele da coxa, o meião com a dobra e, por cima, a perna do calção
      const perna = (x0, q) => {
        const y0 = quadril, x1 = q[0], y1 = q[1] - 9 * s; if (!f.calcao) { tubo(x0, y0, x1, y1, 11.5, B.perna, 3); return; } const X = (u) => lerp(x0, x1, u), Y = (u) => lerp(y0, y1, u), L = Math.hypot(x1 - x0, y1 - y0) || 1, h = clamp((8 * s) / L, 0.34, 0.56), j = Math.max(h + 0.16, 1 - (16 * s) / L);
        tubo(x0, y0, x1, y1, 11, B.pele); tubo(X(j), Y(j), x1, y1, 12.4, B.perna); tubo(X(j), Y(j), X(j + 0.1), Y(j + 0.1), 13.4, f.friso, 0, true); A.calca(c, x0, y0, X(h), Y(h), s, f.calcao, f.friso);
      };
      const pe = (q, a) => { c.save(); c.translate(q[0], q[1] - 9 * s); c.rotate(a); c.scale(s, s); c.drawImage(f.pe, PB.x, PB.y, PB.w, PB.h); c.restore(); };
      const braco = (lado, erguida) => {
        const bal = erguida ? 0 : Math.sin(an.fase + (lado > 0 ? Math.PI : 0)) * 11 * k * s, ox = lado * 17 * s, oy = -46 * s - sobe - salto, hx = erguida ? lado * 48 * s : lado * (35 + (ar ? 7 : 0)) * s + bal, hy = erguida ? -104 * s - salto - Math.sin(t * 14 + lado) * 5 : (ar ? -64 : -33) * s - sobe - salto - Math.abs(bal) * 0.3, X = (u) => lerp(ox, hx, u), Y = (u) => lerp(oy, hy, u);
        if (!f.calcao) { tubo(ox, oy, hx, hy, 10, B.pele, lado * 1.5); if (B.manga) tubo(ox, oy, X(0.46), Y(0.46), 13.4, B.manga); A.bolinha(c, hx, hy, 7.4 * s, B.mao || B.pele); return; }
        tubo(ox, oy, hx, hy, 10.6, B.pele, lado * 1.5); tubo(X(0.1), Y(0.1), X(0.62), Y(0.62), 16.4, B.punho, 0, true); tubo(ox, oy, X(0.5), Y(0.5), 16.4, B.manga, 0, true); tubo(ox, oy, X(0.12), Y(0.12), 16.4, B.manga); A.mao(c, hx, hy, 8.2 * s, B.pele, Math.atan2(hy - oy, hx - ox), lado);
      };
      const ergue = vence || (p.carga > 0 && p.carga > 7.4);

      braco(-1, ergue);
      const time = !!f.calcao; if (Tr) { perna(-(time ? 10 : 7) * s, Tr); pe(Tr, ar ? 0.35 : 0); }
      if (time && !chut) { perna(10 * s, Fr); pe(Fr, ang); } // as pernas saem de baixo da camisa; só a do chute passa na frente
      if (!esp) pe(Fr, ang);
      c.save(); c.translate(0, -salto - sobe); c.rotate(incl * 0.5); c.scale(s * (2 - an.sq), s * an.sq); c.drawImage(d < 0 && f.troncoE ? f.troncoE : f.tronco, TB.x, TB.y, TB.w, TB.h); c.restore();
      if (time) { if (chut) { perna(10 * s, Fr); pe(Fr, ang); } } else if (esp) { if (chut || ar || k > 0.05 || um) perna((um ? 0 : 7) * s, Fr); pe(Fr, ang); } else if (chut) { tubo(4 * s, quadril + 6 * s, Fr[0], Fr[1] - 8 * s, 15, B.perna); pe(Fr, ang); }
      braco(1, ergue);

      const cara = fx.stun > 0 || fx.lift > 0 || perde ? 'dor' : fx.sleep > 0 ? 'pisca' : (chut && p.kT < 0.22) || p.carga > 0 || fx.beast > 0 || vence ? 'grito' : an.pisca < 0 ? 'pisca' : 'normal';
      const gira = incl + (fx.stun > 0 ? Math.sin(t * 6) * 0.12 : 0) + (fx.sleep > 0 ? 0.22 + Math.sin(t * 2) * 0.04 : 0) + (perde ? 0.16 : 0);
      const by = -Math.abs(si) * 3 * k * s - salto - sobe;
      c.save(); c.translate(0, -K.HEAD_Y * s + by + (1 - an.sq) * 26 * s); c.rotate(gira); c.scale(HU * s * (2 - an.sq), HU * s * an.sq); c.drawImage(f[cara], -Po.CAB.ox, -Po.CAB.oy, Po.CAB.w, Po.CAB.h); c.restore();
      c.restore();
      this.estados(c, m, p, t);
    }
    cabeca(c, im, x, y, s, d, r, sq) { c.save(); c.translate(x, y - K.HEAD_Y * s); c.scale(d * HU * s, HU * s * sq); c.rotate(r); c.drawImage(im, -Po.CAB.ox, -Po.CAB.oy, Po.CAB.w, Po.CAB.h); c.restore(); }

    /* Clarão com raios girando em volta de quem está com o poder armado */
    aura(c, x, y, r, cor, vel) {
      const n = 12, t = this.t; c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x, y); c.globalAlpha = 0.8 + 0.2 * Math.sin(t * vel); c.drawImage(macio(cor), -r * 1.5, -r * 1.5, r * 3, r * 3); c.globalAlpha = 0.42; c.rotate(t * 0.9);
      const g = c.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.5); g.addColorStop(0, mix(cor, BRANCO, 0.6)); g.addColorStop(1, rgba(cor, 0)); c.fillStyle = g; c.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = r * (1.35 + 0.18 * Math.sin(t * vel + i * 2)); c.moveTo(0, 0); c.lineTo(Math.cos(a - 0.11) * q, Math.sin(a - 0.11) * q); c.lineTo(Math.cos(a + 0.11) * q, Math.sin(a + 0.11) * q); } c.fill(); c.restore();
    }

    /* Marcas visíveis de cada efeito */
    estados(c, m, p, t) {
      const fx = p.fx, s = p.s, x = p.x, topo = p.y - 142 * s;
      const luz = (px, py, r, a, b) => { const g = c.createRadialGradient(px - r * 0.3, py - r * 0.4, r * 0.05, px, py, r * 1.15); g.addColorStop(0, a); g.addColorStop(1, b); return g; }, contorno = (w) => { c.strokeStyle = TRACO; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); };
      const letra = (txt, px, py, tam, cor) => { c.font = `900 condensed ${tam}px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = NOITE; c.lineWidth = tam * 0.2; c.strokeText(txt, px, py); c.fillStyle = cor; c.fillText(txt, px, py); };
      const estrela = (px, py, r, a0) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = a0 + (i / 10) * TAU, q = i % 2 ? r * 0.48 : r; c[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * q, py + Math.sin(a) * q); } c.closePath(); c.fillStyle = luz(px, py, r, '#FFFBD6', '#F2A51F'); contorno(2.4); c.fill(); };
      if (fx.stun > 0) for (let i = 0; i < 4; i++) { const a = t * 5 + i * 1.57; estrela(x + Math.cos(a) * 46 * s, topo + Math.sin(a) * 11, 12 + Math.sin(a) * 3, a); }
      if (fx.sleep > 0) for (let i = 0; i < 3; i++) { const q = (t * 0.6 + i / 3) % 1; c.globalAlpha = 1 - q; letra('z', x + 26 + q * 40 + Math.sin(q * 9) * 8, topo + 24 - q * 66, 24 + q * 20, '#DDE8FF'); c.globalAlpha = 1; }
      if (fx.bind > 0) for (const h of [40, 58, 76]) for (const [w, cor] of [[9, '#5E3B1C'], [6.4, '#C8924E'], [2, '#F4D6A0']]) { c.strokeStyle = cor; c.lineWidth = w; c.beginPath(); c.ellipse(x, p.y - h * s - (w === 2 ? 1.4 : 0), (h === 40 ? 28 : 42) * s, 9 * s, Math.sin(t * 20 + h) * 0.04, 0, TAU); c.stroke(); }
      if (fx.web > 0) { c.save(); c.translate(x, p.y - 62 * s); c.scale(s, s); c.shadowColor = 'rgba(8,14,44,.7)'; c.shadowBlur = 5; c.strokeStyle = '#FFFFFF'; c.lineWidth = 2.6; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 58, Math.sin(a) * 66); } for (const r of [22, 40, 57]) for (let i = 0; i <= 8; i++) { const a = (i / 8) * TAU + 0.2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r * 1.13); } c.stroke(); c.restore(); }
      if (fx.slow > 0) for (const [dx, dy, a] of [[-34, 96, 2.6], [36, 84, 0.4], [-22, 34, 2.9], [24, 40, 0.2], [2, 118, -1.5], [-40, 66, 3.2]]) this.cone(c, x + dx * s, p.y - dy * s, a, 24, 5.5, '#6FCB5A');
      if (fx.invert > 0) for (const q of [-1, 1]) { const px = x + q * 25 + Math.sin(t * 8) * 5 * q, py = topo - 6; c.beginPath(); c.moveTo(px + q * 20, py); c.lineTo(px + q * 2, py - 14); c.lineTo(px + q * 2, py - 6); c.lineTo(px - q * 13, py - 6); c.lineTo(px - q * 13, py + 6); c.lineTo(px + q * 2, py + 6); c.lineTo(px + q * 2, py + 14); c.closePath(); contorno(3); c.fillStyle = luz(px, py - 4, 20, '#E6FFB8', '#6FB32A'); c.fill(); }
      if (fx.burn > 0) for (const q of [-18, 4, 22]) this.fogo(c, x + q * s, p.y, 11 * s, 40 * s, t * 14 + q);
      if (fx.charm > 0) for (let i = 0; i < 4; i++) { const q = (t * 0.9 + i / 4) % 1, px = x + Math.sin(i * 2.4 + t * 2) * 34, py = topo + 40 - q * 66, r = 8 + q * 4; c.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1; this.coracao(c, px, py, r, true); c.globalAlpha = 1; }
      if (p.dizzy > 1.6 && fx.stun <= 0) for (let i = 0; i < Math.floor(p.dizzy); i++) { const a = t * 3 + i * 2.1; estrela(x + Math.cos(a) * 40, topo + 4 + Math.sin(a) * 8, 7, a); }
    }
    coracao(c, px, py, r, vivo) { c.beginPath(); c.moveTo(px, py + r); c.bezierCurveTo(px - r * 1.7, py - r * 0.2, px - r * 0.8, py - r * 1.4, px, py - r * 0.4); c.bezierCurveTo(px + r * 0.8, py - r * 1.4, px + r * 1.7, py - r * 0.2, px, py + r); c.strokeStyle = TRACO; c.lineWidth = 2.4; c.stroke(); if (vivo) { const g = c.createRadialGradient(px - r * 0.4, py - r * 0.5, 0, px, py, r * 1.3); g.addColorStop(0, '#FFC2D2'); g.addColorStop(0.5, '#F2426E'); g.addColorStop(1, '#A3123C'); c.fillStyle = g; } else c.fillStyle = 'rgba(6,10,34,.75)'; c.fill(); }
    /* Espinho, folha ou garra: um cone com um lado na luz e outro na sombra */
    cone(c, x, y, a, L, w, cor) {
      const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, s = nx * -0.6 + ny * -0.8 > 0 ? 1 : -1;
      for (const [k, q] of [[s, mix(cor, BRANCO, 0.32)], [-s, mix(cor, NOITE, 0.42)]]) { c.fillStyle = q; c.beginPath(); c.moveTo(x + nx * w * k, y + ny * w * k); c.lineTo(x + ux * L, y + uy * L); c.lineTo(x - ux * w * 0.35 - nx * k * 0.4, y - uy * w * 0.35 - ny * k * 0.4); c.closePath(); c.fill(); }
    }

    /* Etiquetas sobre os jogadores e seta para a bola fora da tela */
    setas(c, m, o) {
      const b = m.ball;
      if (m.phase === 'play' || m.phase === 'saida') m.players.forEach((p, i) => {
        const n = o.nomes && o.nomes[i]; if (!n || p.fx.stun > 0 || p.fx.invert > 0) return;
        const chapeu = (p.itens || []).some((q) => PJ.ITEM[q] && PJ.ITEM[q].slot === 'cabeca') ? 24 : 0, y = p.y - (K.HEAD_Y + (chapeu - A.caixa(p.char).y) * HU + 17) * p.s + Math.sin(this.t * 4) * 3;
        c.font = `900 condensed 19px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(n).width + 20;
        const cor = PJ.Festa.viva(this.cena.marcas[i]), k = 2.6; c.fillStyle = cor; c.beginPath(); c.moveTo(p.x - w / 2 + k, y - 26); c.lineTo(p.x + w / 2 + k, y - 26); c.lineTo(p.x + w / 2 - k, y - 3); c.lineTo(p.x + 6, y - 3); c.lineTo(p.x, y + 5); c.lineTo(p.x - 6, y - 3); c.lineTo(p.x - w / 2 - k, y - 3); c.closePath(); c.strokeStyle = 'rgba(10,11,16,.55)'; c.lineWidth = 2; c.stroke(); c.fill();
        c.fillStyle = A.clara(cor) ? '#0C0E13' : BRANCO; c.fillText(n, p.x, y - 13.5);
      });
      const limite = -this.v.oy / this.v.esc + 8;
      if (b.y < limite - 14 && !b.hid) { const y = limite + 92; A.pintaBola(c, b.x, y + 22, 12, b.rot); c.beginPath(); c.moveTo(b.x, y - 18); c.lineTo(b.x - 14, y + 4); c.lineTo(b.x + 14, y + 4); c.closePath(); c.fillStyle = '#FFD23F'; c.strokeStyle = NOITE; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); c.fill(); }
    }

    pet(c, a) {
      const im = this.peca('pet' + a.id + a.n, (e) => PJ.Critters.pet(a.id, a.n, e)), X = PJ.Critters.BX, t = this.t;
      const corre = a.est === 'corre' || a.est === 'volta', y = a.y - (corre ? Math.abs(Math.sin(a.giro)) * 13 : 0), d = a.est === 'volta' ? -a.dir : a.dir;
      if (a.y > G - 4) this.sombra(c, a.x, G, 34);
      if (a.est === 'brilha') { c.globalCompositeOperation = 'lighter'; c.drawImage(macio('#FFF08A'), a.x - 74, y - 110, 148, 148); c.globalCompositeOperation = 'source-over'; }
      c.save(); c.translate(a.x, y); c.scale(d * 0.82, 0.82);
      if (a.est === 'salva') { c.translate(0, -30); c.rotate(a.giro); c.translate(0, 30); }
      if (a.est === 'empaca') c.scale(1.22, 1.22 + Math.sin(t * 8) * 0.02);
      c.drawImage(im, -X.ox, -X.oy, X.w, X.h); c.restore();
    }

    bola(c, m) {
      const b = m.ball; if (b.hid) return;
      const v = Math.hypot(b.vx, b.vy), T = this.trilha;
      if (!b.sp && v > 560 && T.length > 4) this.cometa(c, '#DCE8FF', BRANCO, 11, b.r * 1.7, clamp((v - 560) / 800, 0, 0.6));
      const est = clamp(v / 5200, 0, 0.2), a = Math.atan2(b.vy, b.vx);
      c.save(); c.translate(b.x, b.y); if (!m.hitstop && est > 0.08) { c.rotate(a); c.scale(1 + est, 1 - est); c.rotate(-a); } A.pintaBola(c, 0, 0, b.r, b.rot); c.restore();
    }
    /* Cauda que acompanha a trilha da bola e some na ponta */
    cometa(c, corA, corB, L, larg, forca) {
      const T = this.trilha, n = T.length, q = Math.min(L, n - 1); if (n < 4) return; const p0 = T[n - 1], p1 = T[n - 1 - q], F = forca == null ? 1 : forca;
      for (const [cor, w, a] of [[corA, larg * 1.5, 0.3], [corA, larg, 0.75], [corB, larg * 0.5, 0.95]]) {
        const g = c.createLinearGradient(p0.x, p0.y, p1.x + 0.01, p1.y); g.addColorStop(0, rgba(cor, a * F)); g.addColorStop(1, rgba(cor, 0)); c.fillStyle = g; c.beginPath();
        const lado = (i) => { const p = T[n - 1 - i], r = T[Math.max(0, n - 2 - i)], h = Math.hypot(p.x - r.x, p.y - r.y) || 1, u = (w * (1 - i / q)) / 2; return [p.x, p.y, (-(p.y - r.y) / h) * u, ((p.x - r.x) / h) * u]; };
        for (let i = 0; i <= q; i++) { const [x, y, nx, ny] = lado(i); c[i ? 'lineTo' : 'moveTo'](x + nx, y + ny); } for (let i = q; i >= 0; i--) { const [x, y, nx, ny] = lado(i); c.lineTo(x - nx, y - ny); } c.closePath(); c.fill();
      }
    }

    /* ------------------------------------------------------------ golpes ---- */
    golpe(c, m, camada) {
      const b = m.ball, s = b.sp, t = this.t, tras = camada === 'tras', T = this.trilha, dono = m.players[s.owner], cor = PJ.CHAR[dono.char].papel, D = s.d;
      const linha = (cor2, w) => { c.strokeStyle = cor2; c.lineWidth = w; c.stroke(); }, brilho = (q, x, y, r, a) => { c.globalCompositeOperation = 'lighter'; c.globalAlpha = a == null ? 1 : a; c.drawImage(macio(q), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }; c.lineCap = 'round'; c.lineJoin = 'round';
      const corda = () => { linha('#5E3B1C', 8); linha('#C8924E', 5.4); linha('#F4D6A0', 1.6); };
      switch (s.id) {
        case 'laco': if (tras) { const hx = dono.x + D * 30, hy = dono.y - 92; c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo((hx + b.x) / 2, Math.min(hy, b.y) - (s.f ? 10 : 46), b.x, b.y); corda(); } else { c.beginPath(); c.ellipse(b.x, b.y, 29, 14, t * 9, 0, TAU); corda(); } break;
        case 'renda': if (tras) { const n = T.length; for (let i = 2; i < Math.min(26, n); i += 3) { const p = T[n - 1 - i], r = 18 * (1 - i / 30); c.globalAlpha = 0.85 * (1 - i / 34); c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); linha(BRANCO, 2.6); for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(p.x + Math.cos(k * 1.047 + i) * r * 0.55, p.y + Math.sin(k * 1.047 + i) * r * 0.55, r * 0.18, 0, TAU); linha('#F7C9DE', 1.6); } c.globalAlpha = 1; } } else brilho('#FFD6EA', b.x, b.y, 44, 0.6); break;
        case 'redemoinho': for (let i = 0; i < 11; i++) { const y = G - 4 - i * 19, r = 14 + i * 6.8, ox = Math.sin(t * 11 + i * 0.8) * 9, a0 = t * 15 + i; c.beginPath(); if (tras) c.ellipse(s.cx + ox, y, r, r * 0.3, 0, Math.PI, TAU); else c.ellipse(s.cx + ox, y, r, r * 0.3, 0, 0, Math.PI); c.globalAlpha = tras ? 0.55 : 0.8; linha(i % 2 ? '#F1E6D6' : mix(cor, '#8A6A4A', 0.55), 13); linha(i % 2 ? BRANCO : mix(cor, BRANCO, 0.35), 4.5); c.globalAlpha = 1; if (!tras && i % 3 === 1) A.bolinha(c, s.cx + ox + Math.cos(a0) * r, y + Math.sin(a0) * r * 0.3, 5, '#B5532A'); } break;
        case 'pevirado': if (tras) this.cometa(c, '#7FBF3A', '#F2FFD0', s.f === 2 ? 14 : 7, 38); else for (let i = 0; i < 3; i++) { const a = t * 10 + (i * TAU) / 3; this.cone(c, b.x + Math.cos(a) * 25, b.y + Math.sin(a) * 25, a, 18, 7, '#8FDB3C'); } break;
        case 'fogo': if (tras) { const n = T.length, L = Math.min(30, n); c.globalCompositeOperation = 'lighter'; for (let i = L - 1; i > 0; i--) { const p = T[n - i] || T[0], q = 1 - i / 31, r = 16 + q * 26; c.globalAlpha = 0.25 + q * 0.5; c.drawImage(macio(i % 3 ? '#FF5A0F' : '#FFB02E'), p.x - r, p.y - r + Math.sin(t * 20 + i) * 3, r * 2, r * 2); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; this.fogo(c, b.x - D * 12, b.y + 8, 32, 74, t * 13); }
          else { const im = this.cobra && this.cobra.n >= A.nitido('boitata') ? this.cobra.im : (this.cobra = { n: A.nitido('boitata'), im: Po.cabeca('boitata', 'grito', clamp(this.px * 0.7, 0.6, 1.6)) }).im; c.save(); c.translate(b.x, b.y); c.scale(D * 0.62, 0.62); c.rotate(clamp(b.vy / 1500, -0.6, 0.6)); c.drawImage(im, -Po.CAB.ox, -Po.CAB.oy, Po.CAB.w, Po.CAB.h); c.restore(); } break;
        case 'banzeiro': {
          const x = s.wx, w = Math.sin(t * 9) * 5, alt = 150 + w; if (tras) break; const g = c.createLinearGradient(0, G - alt, 0, G); g.addColorStop(0, '#CFF6FF'); g.addColorStop(0.22, '#5CC9E8'); g.addColorStop(0.7, '#1F86B8'); g.addColorStop(1, '#0E5686'); c.globalAlpha = 0.92;
          c.beginPath(); c.moveTo(x - D * 230, G); c.quadraticCurveTo(x - D * 120, G - 40, x - D * 70, G - alt * 0.72); c.quadraticCurveTo(x - D * 30, G - alt - 4, x + D * 16, G - alt + 12); c.quadraticCurveTo(x + D * 52, G - alt + 32, x + D * 40, G - alt + 66); c.quadraticCurveTo(x + D * 26, G - alt + 44, x + D * 4, G - alt + 58); c.quadraticCurveTo(x - D * 22, G - 52, x + D * 34, G); c.closePath(); c.fillStyle = g; c.fill(); c.globalAlpha = 1;
          c.save(); c.clip(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.drawImage(macio('#8FE9FF'), x - 70, G - alt - 30, 140, 150); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; // luz na crista e listras de corrente por dentro
          for (let i = 0; i < 9; i++) { const q = (t * 0.7 + i / 9) % 1; c.beginPath(); c.moveTo(x - D * (230 - i * 24), G + 4); c.quadraticCurveTo(x - D * (104 - i * 12), G - 26 - i * 13, x - D * (34 - i * 5), G - 54 - i * 12 - q * 10); linha(`rgba(${i % 2 ? '235,253,255' : '20,110,160'},${i % 2 ? 0.5 : 0.35})`, 2.2 + (i % 3)); } c.restore();
          for (const [dx, dy, r] of [[14, -alt + 12, 15], [36, -alt + 30, 13], [44, -alt + 52, 10], [-6, -alt + 6, 12], [30, -12, 14], [50, -8, 11]]) A.bolinha(c, x + D * dx, G + dy + Math.sin(t * 13 + dx) * 3, r, '#EAFBFF');
          this.bola(c, m); break;
        }
        case 'coice': if (s.f === 0) { if (!tras) { const q = clamp(s.t / 0.5, 0, 1); brilho('#FFB02E', b.x, b.y, 66 - q * 24, 0.8); for (let i = 0; i < 10; i++) { const a = i * 0.628 + t * 3, r0 = 74 - q * 44, r1 = r0 + 26; c.beginPath(); c.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0); c.lineTo(b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1); linha('#FFE58A', 3.4); } } else this.fogo(c, b.x, b.y + 22, 26, 66, t * 16); } else if (tras) { this.cometa(c, '#FF4A12', '#FFE58A', 20, 62); brilho('#FF7A1A', b.x, b.y, 62, 0.8); } break;
        case 'mergulho': if (s.f === 1) { if (!tras) { const x = b.x; for (const [r, a] of [[62, 0.35], [40, 0.6], [20, 0.9]]) { c.globalAlpha = a; c.beginPath(); c.ellipse(x - D * (62 - r) * 0.8, G + 5, r + Math.sin(t * 12) * 4, r * 0.18 + 3, 0, 0, TAU); c.fillStyle = '#7CD3F2'; c.fill(); linha(BRANCO, 2.4); } c.globalAlpha = 1; c.beginPath(); c.moveTo(x - 13, G + 2); c.quadraticCurveTo(x - D * 4, G - 30 - Math.sin(t * 9) * 4, x - D * 14, G - 34); c.quadraticCurveTo(x + D * 12, G - 26, x + 15, G + 2); c.closePath(); const g = c.createLinearGradient(x - 14, G - 34, x + 14, G); g.addColorStop(0, '#FFC4D8'); g.addColorStop(1, '#D9628C'); c.fillStyle = g; c.fill(); } } else if (tras) this.cometa(c, '#5CC9E8', BRANCO, 10, 42); break;
        case 'garra': if (tras) { const n = T.length, L = Math.min(9, n - 1); if (L < 3) break; for (const oy of [-20, 0, 20]) for (const [q, w] of [['rgba(255,176,46,.4)', 15], ['#FFD23F', 7], ['#FFFBE0', 3]]) { c.fillStyle = q; c.beginPath(); for (let i = 0; i <= L; i++) { const p = T[n - 1 - i], u = (w * (1 - i / L)) / 2; c[i ? 'lineTo' : 'moveTo'](p.x, p.y + oy - u); } for (let i = L; i >= 0; i--) { const p = T[n - 1 - i], u = (w * (1 - i / L)) / 2; c.lineTo(p.x, p.y + oy + u); } c.closePath(); c.fill(); } } break;
        case 'espinho': if (tras) { for (let i = 0; i < 9; i++) { const a = i * 0.698 + b.rot; this.cone(c, b.x + Math.cos(a) * 17, b.y + Math.sin(a) * 17, a, 27, 7, '#4FB04A'); } } break;
        case 'ninar': if (!tras) { const r = b.r * 1.32 + Math.sin(t * 5) * 2, g = c.createRadialGradient(b.x - r * 0.3, b.y - r * 0.4, r * 0.1, b.x, b.y, r); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.45, 'rgba(183,155,224,.16)'); g.addColorStop(0.86, 'rgba(163,120,230,.42)'); g.addColorStop(1, 'rgba(255,220,255,.9)'); c.beginPath(); c.ellipse(b.x, b.y, r * (1 + Math.sin(t * 6) * 0.04), r * (1 - Math.sin(t * 6) * 0.04), 0, 0, TAU); c.fillStyle = g; c.fill(); c.beginPath(); c.arc(b.x, b.y, r * 0.76, 3.6, 4.6); linha('rgba(255,255,255,.9)', 5); c.font = `900 26px ${LETRA}`; c.textAlign = 'center'; for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; c.globalAlpha = 1 - q; c.strokeStyle = NOITE; c.lineWidth = 5; c.strokeText('z', b.x - D * (r + q * 50), b.y - q * 40); c.fillStyle = '#E9DDFF'; c.fillText('z', b.x - D * (r + q * 50), b.y - q * 40); } c.globalAlpha = 1; } break;
        case 'bocarra': if (s.f && tras) { this.cometa(c, '#E0361F', '#FFD9BF', 12, 52); for (const q of [0, 1, 2]) { c.beginPath(); c.arc(b.x - D * (34 + q * 30), b.y, 24 + q * 8, D > 0 ? -1 : Math.PI - 1, D > 0 ? 1 : Math.PI + 1); linha(`rgba(255,255,255,${0.75 - q * 0.2})`, 3.6); } } break;
        case 'rebate': if (tras) { this.cometa(c, cor, BRANCO, 18, 56); this.aura(c, b.x, b.y, 44, mix(cor, BRANCO, 0.4), 20); } break;
        default:
      }
    }

    props(c, m, camada) {
      const t = this.t, tras = camada === 'tras'; c.lineJoin = 'round';
      for (const o of m.props) {
        const vida = o.t / (o.T || o.t || 1);
        if (o.k === 'brasa' && !tras) this.fogo(c, o.x, G + 3, 13, 38 * clamp(vida * 2, 0.2, 1), t * 12 + o.x);
        else if (o.k === 'espinho' && !tras) { const q = vida > 0.85 ? (1 - vida) / 0.15 : clamp(vida * 3, 0, 1); for (const [dx, h, a] of [[-14, 34, -0.2], [14, 38, 0.2], [0, 54, 0]]) this.cone(c, o.x + dx, G + 3, -Math.PI / 2 + a, h * q, 8, '#4FB04A'); }
        else if (o.k === 'renda' && !tras) {
          if (o.t < 1.2 && Math.sin(t * 24) < -0.2) continue;
          const s = o.side === 0 ? 1 : -1, x = o.x; c.save(); c.translate(x, 0); c.scale(s, 1); c.beginPath(); c.moveTo(-9, G); for (let y = G; y > G - W.GH; y -= 25) c.quadraticCurveTo(19 + Math.sin(t * 5 + y) * 2, y - 12, 8, y - 25); c.lineTo(-9, G - W.GH); c.closePath(); const g = c.createLinearGradient(-9, 0, 18, 0); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#E7C3DA'); c.fillStyle = g; c.shadowColor = '#FFB8DC'; c.shadowBlur = 14; c.fill(); c.shadowBlur = 0;
          c.fillStyle = '#C66A9C'; for (let y = G - 12; y > G - W.GH; y -= 25) { c.beginPath(); c.arc(6, y, 3.6, 0, TAU); c.fill(); c.beginPath(); c.arc(-3, y - 12, 2.2, 0, TAU); c.fill(); } c.restore();
        } else if (o.k === 'ovo' && tras) { this.sombra(c, o.x, G, 15); if (!A.pecaEm(c, 'ovo', o.x, G - 9, 26)) A.bolinha(c, o.x, G - 9, 10, '#FFF6E6'); }
        else if (o.k === 'boca' && !tras) {
          const p = m.players[o.side], x = p.x + p.dir * 24 * p.s, y = p.y - 44 * p.s, r = (32 + Math.sin(t * 26) * 4) * p.s;
          for (let i = 0; i < 14; i++) { const q = 1 - ((t * 1.9 + i / 14) % 1), a = i * 2.4 + p.x * 0.01, L = 70 + q * 250; c.beginPath(); c.moveTo(x + Math.cos(a) * L, y + Math.sin(a) * L * 0.6); c.lineTo(x + Math.cos(a) * (L + 46), y + Math.sin(a) * (L + 46) * 0.6); c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - q)})`; c.lineWidth = 3; c.stroke(); }
          const g = c.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, '#24040A'); g.addColorStop(0.7, '#8A1426'); g.addColorStop(1, '#E0506A'); c.beginPath(); c.ellipse(x, y, r, r * 0.82, 0, 0, TAU); c.fillStyle = g; c.fill(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; this.cone(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.82, a + Math.PI, r * 0.42, r * 0.17, '#FFF3DC'); }
        }
      }
    }

    /* Obstáculos da Assombração */
    perigos(c, m, camada) {
      const t = this.t, tras = camada === 'tras'; c.lineJoin = 'round'; c.lineCap = 'round';
      const alvo = (x, r) => { const a = 0.55 + 0.45 * Math.sin(t * 18); c.save(); c.translate(x, G + 7); c.scale(1, 0.24); for (const [q, w, k] of [['#FFB02E', 6, 1], ['#FF4A2E', 4, 0.6]]) { c.globalAlpha = a; c.strokeStyle = q; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.stroke(); } c.globalAlpha = a * 0.4; c.fillStyle = '#FFB02E'; c.fill(); c.restore(); };
      for (const h of m.hazards) {
        if (h.k === 'raio' && !tras) {
          if (h.est === 'aviso') { alvo(h.x, 56); for (const [dx, dy, r] of [[-30, 60, 30], [44, 62, 26], [6, 44, 40]]) A.bolinha(c, h.x + dx, dy, r, '#5B5280'); }
          else if (h.est === 'cai') { const P = [[0, -90], [26, 90], [-14, 150], [22, 300], [-10, 360], [8, G]], q = [[8, G], [-2, 372], [44, 288], [6, 164], [48, 74], [30, -90]]; c.globalCompositeOperation = 'lighter'; c.drawImage(macio('#8FB4FF'), h.x - 150, -120, 320, G + 180); c.drawImage(macio('#FFF1A8'), h.x - 110, G - 70, 236, 130); c.globalCompositeOperation = 'source-over'; c.beginPath(); P.concat(q).forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](h.x + x, y)); c.closePath(); c.strokeStyle = 'rgba(150,190,255,.8)'; c.lineWidth = 9; c.stroke(); c.fillStyle = '#FFFDEB'; c.fill(); }
        } else if (h.k === 'morcego' && h.est === 'voa' && !tras) { const q = Math.sin(t * 22) > 0 ? 1 : 0, im = this.peca('morcego' + q, (e) => PJ.Critters.morcego(q, e)); c.save(); c.translate(h.x, h.y); c.scale(h.d || 1, 1); c.drawImage(im, -48, -34, 96, 67); c.restore(); }
        else if (h.k === 'espeto') {
          if (h.est === 'aviso' && tras) for (const x of h.xs) alvo(x, 42);
          if (h.est === 'fora' && !tras) { const q = clamp((1.1 - h.t) / 0.1, 0, 1) * clamp(h.t / 0.15, 0, 1); for (const x of h.xs) for (const [dx, a, H] of [[-22, -0.12, 52], [22, 0.12, 56], [0, 0, 78]]) this.cone(c, x + dx, G + 5, -Math.PI / 2 + a, H * q, 11, '#D9D3E6'); }
        } else if (h.k === 'fogofatuo' && h.est === 'segue' && !tras) { const im = this.peca('fatuo', PJ.Critters.fatuo); c.globalCompositeOperation = 'lighter'; c.drawImage(macio('#5CE0FF'), h.x - 60, h.y - 74, 120, 130); c.globalCompositeOperation = 'source-over'; c.save(); c.translate(h.x, h.y); c.scale(m.players[0].x < h.x ? -0.76 : 0.76, 0.76 + Math.sin(t * 9) * 0.05); c.drawImage(im, -40, -62, 80, 100); c.restore(); }
        else if (h.k === 'porteira') {
          if (h.est === 'aviso' && tras) alvo(h.x, 44);
          if (h.alt > 3 && !tras) { const y = G - h.alt, g = c.createLinearGradient(h.x - 15, 0, h.x + 15, 0); g.addColorStop(0, '#D49A62'); g.addColorStop(0.35, '#B0703C'); g.addColorStop(1, '#5E3619'); this.sombra(c, h.x + 6, G, 30); c.fillStyle = '#8A5228'; c.beginPath(); c.ellipse(h.x, y, 15, 4.5, 0, Math.PI, TAU); c.fill(); c.fillStyle = g; c.fillRect(h.x - 15, y, 30, h.alt + 4); c.strokeStyle = 'rgba(50,24,8,.5)'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { const yy = y + 14 + i * 26; if (yy < G - 6) { c.beginPath(); c.moveTo(h.x - 14, yy); c.quadraticCurveTo(h.x, yy + 5, h.x + 14, yy + 1); c.stroke(); } } c.fillStyle = '#E9C08A'; c.beginPath(); c.ellipse(h.x, y, 14.5, 4, 0, 0, TAU); c.fill(); }
        } else if (h.k === 'tremor' && h.est === 'aviso' && tras) for (const [cor, w] of [['rgba(30,10,4,.7)', 8], ['#FF8A2E', 3.4]]) { c.strokeStyle = cor; c.lineWidth = w; c.beginPath(); for (let i = 0; i < 9; i++) { const x = 110 + i * 132 + Math.sin(t * 50 + i) * 4; c.moveTo(x, G + 6); c.lineTo(x + 16, G + 20); c.lineTo(x + 5, G + 34); c.lineTo(x + 22, G + 50); } c.stroke(); }
      }
    }
  }

  PJ.Renderer = Renderer;
})(globalThis.PJ);
