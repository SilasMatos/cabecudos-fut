/* ============================================================================
 * Festa da torcida — sinalizador com fumaça, foguetes, jatos de faísca atrás das
 * placas, canhões de luz, bandeirão e as luzes de celular na arquibancada.
 *
 * Mora dentro do FX (fx.js), que avisa quando sai gol, bola na trave ou apito
 * final, e é desenhada pelo estadio.js entre a arquibancada e o gramado: nunca
 * passa na frente da bola. Quase tudo é conta direta do tempo, sem guardar
 * estado de cada faísca.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { TAU, clamp, lerp, ease } = PJ.U, A = PJ.Arte, { macio, rgba, LETRA } = A, mix = PJ.Scenery.mix, { novoCanvas } = PJ.Wood, OURO = '#FFD23F', BRANCO = '#FFFFFF', NOITE = '#0B1230';
  const rnd = (a, b) => a + (b - a) * Math.random(), sorte = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const CHAO = 476;                                    // de onde sobem foguete, jato e fumaça: logo atrás das placas
  const PANO = { w: 430, h: 112, y: 364, x: [350, 930] }; // bandeirão: tamanho, topo e o centro de cada torcida

  /* A cor mais viva do time, com preferência pela principal: fumaça preta não parece festa */
  function viva(q) {
    let melhor = BRANCO, nota = 0.2;
    for (const [cor, peso] of [[q.cor, 1.9], [q.cor2, 1.1], [q.cor3, 0.7]]) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), n = (mx - Math.min(r, g, b)) * peso; if (n > nota) { nota = n; melhor = cor; } }
    return melhor;
  }

  /* Facho de um canhão de luz, com a ponta em cima */
  const fachos = new Map();
  function facho(cor) {
    let s = fachos.get(cor); if (s) return s; if (fachos.size > 12) fachos.clear(); s = novoCanvas(160, 512); const c = s.getContext('2d');
    let g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, rgba(mix(cor, BRANCO, 0.6), 0.95)); g.addColorStop(0.35, rgba(cor, 0.42)); g.addColorStop(1, rgba(cor, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(74, 0); c.lineTo(86, 0); c.lineTo(160, 512); c.lineTo(0, 512); c.fill();
    c.globalCompositeOperation = 'destination-in'; g = c.createLinearGradient(0, 0, 160, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 160, 512); fachos.set(cor, s); return s;
  }

  /* Bandeirão de um lado: listras do time, escudo no meio e o nome dos dois lados */
  function pano(q, e) {
    const s = novoCanvas(PANO.w * e, PANO.h * e), c = s.getContext('2d'), { w, h } = PANO; c.scale(e, e); c.imageSmoothingQuality = 'high';
    [q.cor, q.cor2, q.cor].forEach((cor, i) => { c.fillStyle = cor; c.fillRect(0, (h * i) / 3, w, h / 3 + 0.5); });
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const larg = q.escudo ? w / 2 - 74 : w - 40; let t = 44; c.font = `900 condensed ${t}px ${LETRA}`; while (c.measureText(q.nome).width > larg && t > 14) { t -= 2; c.font = `900 condensed ${t}px ${LETRA}`; }
    for (const x of q.escudo ? [w * 0.2, w * 0.8] : [w / 2]) { c.strokeStyle = NOITE; c.lineWidth = t * 0.22; c.strokeText(q.nome, x, h / 2 + 2); c.fillStyle = BRANCO; c.fillText(q.nome, x, h / 2 + 2); }
    if (q.escudo) { c.fillStyle = 'rgba(255,255,255,.94)'; c.beginPath(); c.arc(w / 2, h / 2, 51, 0, TAU); c.fill(); A.pintaEscudo(c, q.escudo, w / 2, h / 2, 88); }
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3); return s;
  }

  class Festa {
    constructor() { this.limpa(); }
    limpa() { this.t = 0; this.fogos = []; this.jatos = []; this.sinais = []; this.fumo = []; this.luz = 0; this.luzT = 0; this.cores = [OURO, BRANCO]; this.lado = null; this.panoT = 9; this.panoQ = 0; this.animo = 0.15; this.susto = 0; this.brilho = 0; this.brilhoCor = BRANCO; }

    /* Entrada em campo: cada torcida acende a sua cor */
    entrada(marcas, estadio) {
      if (!estadio) return; this.cores = marcas.map(viva); this.luzT = 4.6;
      marcas.forEach((q, s) => { for (const x of [170, 420]) this.sinal(s ? 1280 - x : x, viva(q), rnd(3.4, 4.6), rnd(0, 0.5)); });
    }
    /* Gol. forca: 1 para a casa em festa, menos quando quem marcou foi o rival */
    gol(q, lado, forca, estadio, dura) {
      const cor = viva(q), n = Math.round((estadio ? 7 : 5) * forca); this.cores = [cor, BRANCO, OURO]; this.lado = forca < 0.8 ? lado : null; this.brilho = forca; this.brilhoCor = cor;
      for (let i = 0; i < n; i++) this.foguete((i / n) * (dura - 0.7) + rnd(0, 0.12), [cor, OURO, BRANCO, mix(cor, BRANCO, 0.45)][i % 4]);
      if (!estadio) return; this.luzT = dura * forca; this.panoT = 0; this.panoQ = lado; this.panoFim = dura + 0.5;
      const xs = (forca < 0.8 ? [60, 610] : [60, 610, 700, 820, 960, 1180]).map((x) => (lado ? 1280 - x : x)); // sinalizadores fora do bandeirão
      xs.forEach((x, i) => this.sinal(x + rnd(-24, 24), i % 3 === 2 ? BRANCO : cor, dura * rnd(0.7, 1), rnd(0, 0.35)));
      if (forca >= 0.8) [70, 262, 454, 826, 1018, 1210].forEach((x, i) => this.jatos.push({ x, t: -Math.abs(i - 2.5) * 0.07, T: 1.15, cor: i % 2 ? OURO : mix(cor, BRANCO, 0.35) }));
    }
    /* Apito final com vitória: a festa segue até a tela trocar */
    vitoria(q, lado, forca, estadio) { this.gol(q, lado, forca, estadio, 2.6); }
    foguete(t, cor) { this.fogos.push({ x: rnd(90, 1190), y: rnd(40, 210), t: -t, sobe: rnd(0.26, 0.4), T: rnd(1.1, 1.5), v: rnd(380, 560), n: 54, s: Math.random() * 1000, cor }); }
    sinal(x, cor, T, t) { this.sinais.push({ x, y: rnd(CHAO - 34, CHAO - 14), cor, T, t: -(t || 0), solta: 0 }); }

    passo(dt, alvo) {
      this.t += dt; this.animo += ((alvo == null ? 0.15 : alvo) - this.animo) * Math.min(1, dt * 2.2); this.susto = Math.max(0, this.susto - dt * 1.7); this.brilho = Math.max(0, this.brilho - dt * 0.9);
      this.luzT = Math.max(0, this.luzT - dt); this.luz += ((this.luzT > 0 ? 1 : 0) - this.luz) * Math.min(1, dt * 3); this.panoT += dt;
      for (const f of this.fogos) f.t += dt; this.fogos = this.fogos.filter((f) => f.t < f.sobe + f.T); for (const j of this.jatos) j.t += dt; this.jatos = this.jatos.filter((j) => j.t < j.T);
      for (const s of this.sinais) { s.t += dt; if (s.t < 0) continue; s.solta -= dt; if (s.solta <= 0 && this.fumo.length < 54) { s.solta = 0.11; this.fumo.push({ x: s.x + rnd(-5, 5), y: s.y - 10, vx: rnd(-16, 16) + Math.sin(s.x) * 12, vy: rnd(-74, -44), t: 0, T: rnd(1.9, 2.9), r: rnd(46, 82), cor: s.cor }); } }
      this.sinais = this.sinais.filter((s) => s.t < s.T); for (const p of this.fumo) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 1 - 0.35 * dt; } this.fumo = this.fumo.filter((p) => p.t < p.T);
    }

    /* Bandeirão aberto deste lado? As bandeiras da frente dele descem */
    cobre(lado, x) { return this.panoQ === lado && this.panoT > 0.05 && this.panoT < (this.panoFim || 0) && Math.abs(x - PANO.x[lado]) < PANO.w / 2; }

    /* ---------------------------------------------------------- desenho ---- */
    /* Atrás de tudo que joga: luzes, foguetes, bandeirão e fumaça */
    atras(c, cena, dx, o) {
      const { esq, dir, topo, calmo } = o, L = 'lighter';
      if (cena.est && !calmo) this.celulares(c, cena, dx, o.escuro);
      if (this.brilho > 0.01) { c.globalCompositeOperation = L; const g = c.createLinearGradient(0, 0, 0, CHAO + 40); g.addColorStop(0, rgba(this.brilhoCor, 0)); g.addColorStop(1, rgba(mix(this.brilhoCor, BRANCO, 0.3), 0.17 * this.brilho)); c.fillStyle = g; c.fillRect(esq, topo, dir - esq, CHAO + 44 - topo); c.globalCompositeOperation = 'source-over'; }
      if (this.luz > 0.02 && !calmo) { c.globalCompositeOperation = L; [130, 420, 860, 1150].forEach((x, i) => { const a = Math.sin(this.t * (1.5 + i * 0.23) + i * 1.9) * 0.5 + (x < 640 ? -0.16 : 0.16); const y = Math.min(-110, topo - 30); c.save(); c.globalAlpha = 0.3 * this.luz; c.translate(x + dx, y); c.rotate(a * (660 / (550 - y))); c.drawImage(facho(this.cores[i % this.cores.length]), -120, 0, 240, 550 - y); c.restore(); }); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      if (this.panoT < (this.panoFim || 0) && cena.pano) this.bandeirao(c, cena.pano[this.panoQ], PANO.x[this.panoQ] + dx, calmo);
      for (const p of this.fumo) { const q = p.t / p.T, r = lerp(12, p.r, ease.outCubic(q)); c.globalAlpha = 0.5 * Math.sin(Math.min(1, q * 3.2) * 1.571) * (1 - q); c.drawImage(macio(p.cor), p.x + dx - r, p.y - r * 0.9, r * 2, r * 1.8); }
      c.globalAlpha = 1; c.globalCompositeOperation = L; c.lineCap = 'round';
      for (const s of this.sinais) { if (s.t < 0) continue; const k = clamp((s.T - s.t) / 0.4, 0, 1), r = (34 + 9 * Math.sin(this.t * 41 + s.x) + 6 * Math.sin(this.t * 67)) * k; c.drawImage(macio(s.cor), s.x + dx - r * 1.5, s.y - r * 1.5, r * 3, r * 3); c.drawImage(macio(BRANCO), s.x + dx - r * 0.34, s.y - r * 0.34, r * 0.68, r * 0.68); }
      for (const f of this.fogos) this.estoura(c, f, dx, calmo);
      for (const j of this.jatos) this.jorra(c, j, dx);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }

    estoura(c, f, dx, calmo) {
      if (f.t < 0) return; const x = f.x + dx;
      if (f.t < f.sobe) { const q = ease.outCubic(f.t / f.sobe), y = lerp(CHAO, f.y, q), y0 = lerp(CHAO, f.y, Math.max(0, q - 0.2)); c.strokeStyle = rgba(mix(f.cor, BRANCO, 0.6), 0.9); c.lineWidth = 3; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y); c.stroke(); return; }
      const t = f.t - f.sobe, q = t / f.T, some = (1 - q) ** 1.4, K = 2.6, onde = (i, u) => { const a = (i / f.n) * TAU + f.s, v = f.v * (0.62 + 0.38 * sorte(i + f.s)) * (i % 3 ? 1 : 0.55), p = (v * (1 - Math.exp(-K * u))) / K; return [x + Math.cos(a) * p, f.y + Math.sin(a) * p + 95 * u * u]; };
      const R = 150 + q * 130; c.globalAlpha = 0.62 * (1 - q) ** 2.4; c.drawImage(macio(f.cor), x - R, f.y - R, R * 2, R * 2);
      for (const [resto, cor, w] of [[0, mix(f.cor, BRANCO, 0.25), 4.4], [1, mix(f.cor, BRANCO, 0.75), 2.8]]) { c.globalAlpha = some; c.strokeStyle = cor; c.lineWidth = w; c.beginPath(); for (let i = resto; i < f.n; i += 2) { if (q > 0.45 && !calmo && Math.random() < q * 0.6) continue; const [x1, y1] = onde(i, t), [x0, y0] = onde(i, Math.max(0, t - 0.07 - q * 0.07)); c.moveTo(x0, y0); c.lineTo(x1, y1 + 0.1); } c.stroke(); }
    }
    /* Jato de faíscas em chafariz: cada faísca é uma parábola que se repete */
    jorra(c, j, dx) {
      if (j.t < 0) return; const k = Math.min(1, j.t / 0.12) * clamp((j.T - j.t) / 0.35, 0, 1), x = j.x + dx, n = 18; c.globalAlpha = 0.85 * k; c.drawImage(macio(j.cor), x - 46, CHAO - 66, 92, 120);
      c.strokeStyle = mix(j.cor, BRANCO, 0.4); c.lineWidth = 2.4; c.beginPath();
      for (let i = 0; i < n; i++) { const u = (j.t * 1.9 + sorte(i)) % 1, a = (sorte(i + 40) - 0.5) * 0.52, v = (250 + 150 * sorte(i + 80)) * k, P = (w) => [x + Math.sin(a) * v * w * 0.9, CHAO - v * w * 0.92 + 190 * w * w]; const [x0, y0] = P(Math.max(0, u - 0.07)), [x1, y1] = P(u); c.moveTo(x0, y0); c.lineTo(x1, y1); }
      c.stroke();
    }
    /* Pano gigante que desce por cima da torcida e ondula */
    bandeirao(c, im, cx, calmo) {
      const { w, h, y } = PANO, abre = ease.outCubic(clamp(this.panoT / 0.55, 0, 1)) * clamp((this.panoFim - this.panoT) / 0.35, 0, 1), n = 40, sw = im.width / n, H = h * abre, t = calmo ? 0 : this.t; if (H < 2) return;
      const onda = (u) => Math.sin(u * 9 - t * 6) * 3.4 + Math.sin(u * 4.1 - t * 3.3) * 2.2, x0 = cx - w / 2, X = (u) => x0 + u * w;
      for (let i = 0; i < n; i++) c.drawImage(im, i * sw, 0, sw, im.height * abre, X(i / n), y + onda((i + 0.5) / n), w / n + 0.6, H);
      const g = c.createLinearGradient(X(0), 0, X(1), 0); for (let j = 0; j <= 14; j++) { const a = Math.cos((j / 14) * 9 - t * 6) * 0.26; g.addColorStop(j / 14, a > 0 ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(4,8,30,${(-a * 1.5).toFixed(3)})`); }
      c.fillStyle = g; c.beginPath(); for (let j = 0; j <= n; j++) c[j ? 'lineTo' : 'moveTo'](X(j / n), y + onda(j / n)); for (let j = n; j >= 0; j--) c.lineTo(X(j / n), y + onda(j / n) + H); c.closePath(); c.fill();
    }
    /* Celulares acesos: em três grupos que piscam em tempos diferentes */
    celulares(c, cena, dx, escuro) {
      const f = clamp(escuro || 0, 0, 1); if (f < 0.02 || !cena.pontos) return; c.globalCompositeOperation = 'lighter';
      cena.pontos.forEach((P, k) => { c.globalAlpha = f * (0.5 + 0.5 * Math.sin(this.t * (1.6 + k * 0.5) + k * 2.1)); c.fillStyle = '#EAF2FF'; c.beginPath(); for (let i = 0; i < P.length; i += 2) c.rect(P[i] + dx, P[i + 1], 2.3, 2.3); c.fill(); });
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
  }

  PJ.Festa = Festa; Festa.pano = pano; Festa.viva = viva;
})(globalThis.PJ);
