/* ============================================================================
 * Arte dos menus — cabeças enquadradas, escudos, capas dos modos, miniaturas de
 * campo, a figura de corpo inteiro e a cor de destaque de cada time.
 *
 * Tudo é montado com as imagens de arte.js. Cada função devolve um canvas pronto
 * para a página, no tamanho e na densidade da tela. Se só o rosto da folha ou a
 * miniatura já chegou, a figura aparece com eles e se repinta sozinha quando a
 * imagem completa carrega.
 *
 * Nada aqui lê pixel nem exporta imagem: aberto com dois cliques (file://), o
 * navegador não deixa. O enquadramento vem das medidas de Arte.caixa.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const Ar = PJ.Arte, D = PJ.ArteDados, Po = PJ.Portraits, Cr = PJ.Critters, { novoCanvas } = PJ.Wood, { CAB } = Po, { macio, rgba } = Ar, { TAU, clamp } = PJ.U, HU = 0.86;
  /* A página inteira é medida em rem e cresce com a janela (ver html no CSS). Os
   * desenhos têm largura em rem e densidade acompanhando, para não perder nitidez. */
  let escala = 1; const mede = () => { const k = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16; if (Math.abs(k - escala) > 0.01) { escala = k; cache.clear(); } };
  const pontos = () => Math.min(window.devicePixelRatio || 1, 2), dpr = () => Math.min(pontos() * escala, 3);
  const cache = new Map();
  mede(); addEventListener('resize', mede);
  const guarda = (k, fn) => { let s = cache.get(k); if (!s) { if (cache.size > 260) cache.delete(cache.keys().next().value); cache.set(k, (s = fn())); } return s; };

  /* Passa um desenho guardado para outro canvas, para ele aparecer em dois lugares */
  function passa(c, src, vira) { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); if (vira) x.setTransform(-1, 0, 0, 1, c.width, 0); x.drawImage(src, 0, 0); return c; }
  function copia(src, w, h, o) {
    o = o || {}; const c = passa(novoCanvas(src.width, src.height), src, o.vira);
    c.style.width = w / 16 + 'rem'; c.style.height = h / 16 + 'rem'; c.setAttribute('aria-hidden', 'true'); if (o.cls) c.className = o.cls; return c;
  }
  /* Figura que se repinta quando as imagens pedidas chegam */
  function viva(faz, w, h, o, ids, campos) {
    const c = copia(faz(), w, h, o); if (!Ar.pronto(ids, campos)) Ar.garante(ids, campos, 25000).then(() => passa(c, faz(), o && o.vira)); return c;
  }
  const folha = (w, h) => { const s = novoCanvas(w, h), x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; return [s, x]; };

  /* --------------------------------------------------------------- cabeças --- */
  const temChapeu = (itens) => (itens || []).some((i) => PJ.ITEM[i] && PJ.ITEM[i].slot === 'cabeca');
  /* Retrato aparado: a cabeça enche um quadrado, apoiada embaixo */
  function cabecaSrc(id, tam, o) {
    const ex = o.expr || 'normal';
    return guarda(['cab', id, tam, ex, o.enc ? 1 : 0, (o.itens || []).join('.'), Ar.nitido(id)].join('|'), () => {
      const q = D.CABECAS[id], b = (ex === 'grito' || ex === 'dor') && q ? { x: q[0], y: q[1], w: q[2], h: q[3] } : Ar.caixa(id), t = temChapeu(o.itens) ? 34 : 4, w = b.w + 10, h = b.h + t + 5;
      const n = tam * dpr(), e = n / Math.max(w, h), s = Po.cabeca(id, ex, e, { enc: o.enc, itens: o.itens }), [c, x] = folha(n, n);
      x.drawImage(s, (n - w * e) / 2 - (CAB.ox + b.x - 5) * e, n - (CAB.oy + b.y + b.h + 5) * e); return c;
    });
  }
  /* Rosto pequeno sai da folha de rostos; grande, ou com careta, pede a imagem da pessoa */
  function cabeca(id, tam, o) {
    o = o || {}; const faz = () => cabecaSrc(id, tam, o); return tam * dpr() > 170 || (o.expr && o.expr !== 'normal') ? viva(faz, tam, tam, o, [id]) : copia(faz(), tam, tam, o);
  }
  /* Vulto de quem ainda não está no elenco */
  function sombra(id, tam) {
    return copia(guarda(['som', id, tam, Ar.nitido(id)].join('|'), () => {
      const s = cabecaSrc(id, tam, {}), [c, x] = folha(s.width, s.height);
      x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#343A47'; x.fillRect(0, 0, c.width, c.height); return c;
    }), tam, tam);
  }

  /* ---------------------------------------------------------------- objetos --- */
  const quadro = (k, w, h, pinta, o) => copia(guarda(k, () => { const [s, x] = folha(w * dpr(), h * dpr()); x.scale(dpr(), dpr()); pinta(x); return s; }), w, h, o);
  const escudo = (id, tam, o) => quadro('esc' + id + tam, tam, tam, (x) => Ar.pintaEscudo(x, id, tam / 2, tam / 2, tam), o);
  const peca = (n, tam, o) => quadro('pec' + n + tam, tam, tam, (x) => Ar.pecaEm(x, n, tam / 2, tam / 2, tam), o);
  const item = (id, tam) => { const s = guarda('it' + id + tam, () => Po.icone(id, (tam / 110) * dpr())); return copia(s, tam, (tam * s.height) / s.width); };
  const pet = (id, n, tam) => copia(guarda(['pet', id, n, tam].join('|'), () => Cr.pet(id, n, (tam / Cr.BX.w) * dpr())), tam, (tam * Cr.BX.h) / Cr.BX.w);
  const conto = (tam) => copia(guarda('conto' + tam, () => Cr.conto((tam / 48) * dpr())), tam, tam, { cls: 'moeda' });
  const taca = (tam, cor) => copia(guarda('taca' + tam + cor, () => Cr.taca((tam / 120) * dpr(), cor)), tam, (tam * 140) / 120);
  const bola = (tam) => copia(guarda('bola' + tam, () => Cr.bola((tam / 60) * dpr())), tam, tam);

  /* ----------------------------------------------------------------- campos --- */
  /* Pinta o campo cobrindo a caixa: foto inteira se já chegou, senão a miniatura */
  function pintaCampo(x, id, X, Y, W, H) {
    const C = D.CAMPOS, q = C.id[id], im = Ar.temos(Ar.campo(id)), mi = Ar.temos('miniaturas.webp'); let s, sx, sy, sw, sh;
    if (q && im) { const b = Math.min(im.naturalHeight, q.l + 90), a = Math.max(0, b - 864); s = im; sx = 0; sy = a; sw = im.naturalWidth; sh = b - a; } // o mesmo recorte da miniatura
    else if (q && mi) { s = mi; sx = (q.i % C.c) * C.w + 0.5; sy = Math.floor(q.i / C.c) * C.h + 0.5; sw = C.w - 1; sh = C.h - 1; }
    else { const k = PJ.ARENA[id].cor, g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, k.ceu2); g.addColorStop(0.84, k.ceu); g.addColorStop(0.85, k.chao); g.addColorStop(1, k.chao2); x.fillStyle = g; x.fillRect(X, Y, W, H); return; }
    const r = W / H, r0 = C.w / C.h; if (r < r0) { const n = (sw * r) / r0; sx += (sw - n) / 2; sw = n; } else { const n = (sh * r0) / r; sy += sh - n; sh = n; } // sobra: corta dos lados ou do alto
    x.drawImage(s, sx, sy, sw, sh, X, Y, W, H);
  }
  /* Miniatura para escolher o campo, na proporção da folha */
  function campo(id, larg, alt) {
    const h = alt || Math.round((larg * 9) / 16), nitida = larg * dpr() > 330, faz = () => guarda(['cam', id, larg, h, nitida && Ar.pronto([], [id]) ? 1 : 0].join('|'), () => { const [s, x] = folha(larg * dpr(), h * dpr()); pintaCampo(x, id, 0, 0, s.width, s.height); return s; });
    return nitida ? viva(faz, larg, h, null, [], [id]) : copia(faz(), larg, h);
  }

  /* ---------------------------------------------------------- capas dos modos ---
   * Quadro de 300 x 200. As figuras passam um pouco da borda de baixo, para o
   * queixo sumir na moldura. */
  const W = 300, H = 200;
  const CAPAS = {
    raiz: { campo: 'maracana', fn(p) { p.cab('saep_carla', 34, 158, 92); p.cab('arg_messi', 268, 158, 92, { vira: true }); p.cab('saep_silas', 97, 212, 150, { giro: 0.05 }); p.cab('san_neymar', 206, 212, 150, { vira: true, giro: -0.05 }); p.bola(151, 48, 25); } },
    taca: { campo: 'final', fn(p) { p.escudo('fla', 48, 66, 66, -0.12); p.escudo('arg', 252, 66, 66, 0.12); p.escudo('saep', 84, 138, 96, -0.06); p.escudo('bra', 216, 138, 96, 0.06); p.peca('taca', 150, 100, 176); } },
    amistoso: { campo: 'bernabeu', fn(p) { p.cab('curupira', 86, 210, 146); p.cab('fra_mbappe', 218, 210, 144, { vira: true }); p.peca('apito', 152, 46, 58, -0.1); } },
    dois: { campo: 'wembley', fn(p) { p.cab('saep_dokadevea', 72, 170, 124); p.cab('saci', 230, 170, 120, { vira: true }); p.peca('controle', 150, 150, 96, -0.06); } },
    online: { campo: 'munique', fn(p) { p.peca('globo', 150, 88, 134); p.cab('saep_pudin', 52, 210, 118); p.cab('iara', 252, 210, 118, { vira: true }); } },
    treino: { campo: 'mineirao', fn(p) { p.peca('cones', 220, 140, 126); p.cab('vaqueiro', 72, 208, 138); p.bola(160, 178, 23); p.peca('apito', 250, 48, 52, 0.2); } },
    arcade: { campo: 'caatinga', fn(p) { p.cab('boitata', 262, 150, 70, { vira: true }); p.cab('mapinguari', 176, 178, 158, { vira: true }); p.cab('vaqueiro', 68, 212, 122); } },
    torneio: { campo: 'saojoao', fn(p) { p.cab('saci', 60, 208, 128); p.cab('cuca', 238, 208, 128, { vira: true }); p.peca('taca2', 150, 94, 156); } },
    copa: { campo: 'feira', fn(p) { p.peca('taca', 150, 72, 126); p.cab('lobisomem', 262, 178, 80, { vira: true }); p.cab('iara', 38, 178, 80); p.cab('boto', 98, 206, 92); p.cab('boitata', 206, 206, 92, { vira: true }); } },
    liga: { campo: 'rio', fn(p) { p.degrau(24, 142, 84, '2'); p.degrau(192, 154, 84, '3'); p.degrau(108, 116, 84, '1'); p.cab('rendeira', 66, 144, 82); p.cab('curupira', 234, 156, 82, { vira: true }); p.cab('mula', 150, 118, 98); } },
    sobrevive: { campo: 'praia', fn(p) { p.cab('mapinguari', 278, 152, 62, { vira: true }); p.cab('cuca', 244, 164, 76, { vira: true }); p.cab('lobisomem', 200, 180, 92, { vira: true }); p.cab('saci', 80, 212, 150); } },
    briga: { campo: 'oficina', fn(p) { p.cab('lobisomem', 72, 206, 138, { expr: 'grito', giro: 0.08 }); p.cab('curupira', 232, 206, 134, { vira: true, expr: 'dor', giro: 0.1 }); p.peca('luvas', 150, 66, 96, 0.08); } },
    noites: { campo: 'encruzilhada', fn(p) { p.peca('morcego1', 62, 46, 62, -0.1); p.peca('morcego0', 246, 60, 52, 0.12); p.cab('cuca', 214, 206, 126, { vira: true }); p.cab('mula', 92, 208, 138); p.peca('fatuo', 156, 122, 74); } },
    encanto: { campo: 'mata', fn(p) { p.cab('saci', 76, 206, 132); p.cab('saci', 226, 206, 138, { vira: true, enc: true }); p.peca('cristal', 150, 158, 78); } },
  };
  /* Pincel das capas: cada figura com a sombra dela no chão da foto */
  function pincel(x, e, quer) {
    const em = (cx, cy, giro, f) => { x.save(); x.translate(cx, cy); if (giro) x.rotate(giro); f(); x.restore(); };
    return {
      vulto(cx, cy, r, a) { x.save(); x.globalAlpha = a; x.drawImage(macio('#05060A'), cx - r, cy - r, r * 2, r * 2); x.restore(); },
      bola(cx, cy, r) { this.vulto(cx, cy + r * 0.25, r * 1.5, 0.55); Ar.pintaBola(x, cx, cy, r, 0.4); },
      peca(n, cx, cy, tam, giro) { this.vulto(cx, cy + tam * 0.08, tam * 0.62, 0.5); em(cx, cy, giro, () => Ar.pecaEm(x, n, 0, 0, tam)); },
      escudo(id, cx, cy, tam, giro) { this.vulto(cx, cy + tam * 0.06, tam * 0.66, 0.6); em(cx, cy, giro, () => Ar.pintaEscudo(x, id, 0, 0, tam)); },
      /* cx: meio do rosto; base: queixo; tam: altura do rosto */
      cab(id, cx, base, tam, o) {
        o = o || {}; const b = Ar.caixa(id), k = tam / b.h, s = Po.cabeca(id, o.expr || 'normal', clamp(k * e, 0.4, 3), { enc: o.enc, sombra: false }); if (tam * e > 185 || (o.expr && o.expr !== 'normal')) quer.add(id);
        this.vulto(cx, base - tam * 0.42, tam * 0.78, 0.62); x.save(); x.translate(cx, base); if (o.giro) x.rotate(o.giro); if (o.vira) x.scale(-1, 1); x.scale(k, k); x.drawImage(s, -CAB.ox - (b.x + b.w / 2), -CAB.oy - (b.y + b.h), CAB.w, CAB.h); x.restore();
      },
      degrau(px, y, w, n) { x.fillStyle = '#1D212A'; x.fillRect(px, y, w, H - y); x.fillStyle = '#F6F3EC'; x.fillRect(px, y, w, 3); x.font = '900 extra-condensed 38px "Archivo", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, px + w / 2, y + 28); },
    };
  }
  /* Arte que enche a caixa onde foi posta: um canvas que se repinta quando a caixa
   * muda de tamanho e quando as imagens que ele pediu chegam.
   * pinta(x, w, h, e, quer): em pontos da tela; e: densidade; quer: quem ele quer nítido */
  const pedidos = new Map(); // quem cada arte quer com a imagem completa, sabido depois da primeira demão
  function moldura(chave, pinta) {
    const c = novoCanvas(1, 1); c.className = 'arte'; c.setAttribute('aria-hidden', 'true'); let w = 0, h = 0;
    const faz = () => {
      if (!w || !h) return; const e = dpr(), k = [chave, w, h].join('|'), s = guarda([k, e, (pedidos.get(k) || []).map(Ar.nitido).join('')].join('|'), () => { const [q, x] = folha(w * e, h * e), quer = new Set(); x.scale(e, e); pinta(x, w, h, e, quer); pedidos.set(k, [...quer]); return q; });
      c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); const ids = pedidos.get(k) || []; if (!Ar.pronto(ids)) Ar.garante(ids, null, 25000).then(() => { if (c.isConnected) faz(); });
    };
    new ResizeObserver(() => { const a = c.clientWidth, b = c.clientHeight; if (a && b && (a !== w || b !== h)) { w = a; h = b; faz(); } }).observe(c); return c;
  }
  /* Capa de um modo. lado: para onde a cena vai quando a caixa é mais larga que ela
   * (0 esquerda, 0.5 meio, 1 direita) · zoom: aproxima a cena · alto: 1 encosta em cima
   * o que sobra na altura · sobe: quanto as figuras sobem, para a letra não cobrir */
  function capa(id, o) {
    const C = CAPAS[id] || CAPAS.amistoso, fixa = typeof o === 'number' ? o : 0; o = Object.assign({ lado: 0.5, zoom: 1, alto: 0, sobe: 0 }, o);
    const cv = moldura(['capa', id, o.lado, o.zoom, o.alto, o.sobe].join(), (x, w, h, e, quer) => {
      const k = Math.max(h / H, (w / W) * (w / h > 1.5 ? 0 : 1)) * o.zoom, larg = w / k, alt = h / k; x.scale(k, k); pintaCampo(x, C.campo, 0, 0, larg, alt); const p = pincel(x, e * k, quer);
      x.save(); x.translate((larg - W) * (larg > W ? o.lado : 0.5), (alt - H) * (1 - o.alto) - o.sobe); x.fillStyle = 'rgba(12,14,19,.58)'; x.fillRect(-larg, -alt, larg * 3, alt * 3);
      C.fn(p); x.restore();
    });
    if (fixa) { cv.className = 'capa-fixa'; cv.style.width = fixa / 16 + 'rem'; cv.style.height = (fixa * H) / W / 16 + 'rem'; } return cv; // capa(id, 300): caixa de 3 por 2
  }

  /* --------------------------------------------------------- figuras vivas ----
   * Usam o desenho de corpo inteiro do campo (Renderer.jogador) com um
   * renderizador de faz de conta, que só tem o que ele consulta. */
  const palco = (esc) => Object.assign(Object.create(PJ.Renderer.prototype), { spr: new Map(), an: [], fx: { pulo: 0 }, t: 0, trilha: [], v: { esc, dpr: dpr() } });
  const calma = () => ({ hitstop: 0, phase: 'play', result: null, gol: null });
  const chaoDe = (c, w) => { c.globalAlpha = 0.6; c.drawImage(macio('#000000'), -w, -w * 0.22, w * 2, w * 0.5); c.globalAlpha = 1; };

  /* Uma pessoa de corpo inteiro: respira, pisca e chuta quando pedem. Enche a caixa
   * onde foi posta: `el` é a caixa, com o tamanho dado pelo CSS. */
  class Figura {
    constructor(o) {
      this.el = document.createElement('div'); this.el.className = 'fig'; this.el.setAttribute('role', 'img'); this.el.setAttribute('aria-label', PJ.CHAR[o.char].nome); this.cv = novoCanvas(1, 1); this.el.append(this.cv); this.c = this.cv.getContext('2d'); this.m = calma(); this.w = 0;
      this.p = PJ.Player.create(Object.assign({ side: o.vira ? 1 : 0 }, o)); this.p.y = 0; if (o.vira) this.p.dir = -1;
      new ResizeObserver(() => this.mede()).observe(this.el); if (!Ar.pronto([o.char])) Ar.garante([o.char], null, 25000).then(() => this.quadro(0));
    }
    mede() {
      const w = this.el.clientWidth, h = this.el.clientHeight, e = Math.min(pontos(), 1800 / Math.max(w, h, 1)); if (!w || !h || (w === this.w && h === this.h)) return; Object.assign(this, { w, h, e, k: Math.min(h / 178, w / 128) });
      this.cv.width = Math.round(w * e); this.cv.height = Math.round(h * e); this.R = palco(this.k); this.R.v.dpr = e; this.an = this.an || this.R.novaAnim(); this.quadro(0);
    }
    chuta() { if (this.p.kT < 0) this.p.kT = 0; }
    quadro(dt) {
      if (!this.w) return; const c = this.c, k = this.k * this.e, p = this.p; this.R.t += dt; if (p.kT >= 0) { p.kT += dt; if (p.kT > PJ.Player.KICK.DUR) p.kT = -1; }
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.imageSmoothingQuality = 'high'; c.setTransform(k, 0, 0, k, (this.w / 2) * this.e, (this.h - 12 * this.k) * this.e); chaoDe(c, 50);
      this.an.sq = 1 + Math.sin(this.R.t * 2.2) * 0.012; this.an.sqV = 0; this.R.jogador(c, this.m, p, this.an, dt);
    }
  }

  /* Destaque: a cor do time, garantida contra o fundo quase preto. Preto, branco,
   * cinza e azul-escuro passam a vez para a cor seguinte; time todo preto e branco
   * fica com o branco. A cor sobe de tom até ter contraste, e a tinta do texto que
   * vai por cima (`sobre`) é a que se lê melhor. */
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), hex = (q) => '#' + q.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const brilho = (q) => { const [r, g, b] = q.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return r * 0.2126 + g * 0.7152 + b * 0.0722; }, contraste = (a, b) => { const x = brilho(a), y = brilho(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const FUNDO = rgb('#0C0E13'), CLARA = rgb('#FFFFFF'), cores = new Map();
  function corDe(id, contra) {
    const T = PJ.TIME[id] || PJ.TIME[(PJ.CHAR[id] || {}).time], lista = T ? T.cor : [PJ.CHAR[id].papel], k = lista.join() + (contra || ''); if (cores.has(k)) return cores.get(k);
    const viva = (q) => { const m = Math.max(...q); return (m - Math.min(...q)) / m > 0.3 && brilho(q) > 0.035; }, sobe = (q, alvo) => { for (let i = 0; i < 24 && contraste(q, FUNDO) < alvo; i++) q = q.map((v) => v + (255 - v) * 0.06); return q; };
    const perto = (q) => contra && Math.hypot(...rgb(corDe(contra).cor).map((v, i) => v - q[i])) < 110; // confronto de cores parecidas: o visitante joga com a outra cor
    const cor = [...lista.map(rgb).filter(viva), rgb('#F1EFEA')].map((q) => sobe(q, 3.3)).find((q, i, l) => !perto(q) || i === l.length - 1), o = { cor: hex(cor), letra: hex(sobe(cor, 5)), sobre: contraste(cor, CLARA) > contraste(cor, FUNDO) ? '#FFFFFF' : '#0C0E13' }; cores.set(k, o); return o;
  }
  const tinta = (id, contra) => { const o = corDe(id, contra); return { '--cor': o.cor, '--sobre': o.sobre, '--cor-letra': o.letra }; };

  /* Pede cedo as imagens da tela inicial, para ela abrir pronta */
  const prepara = () => { const c = PJ.Modos.raiz.nova(PJ.Save.d.futebol.char); Ar.garante([c.char], [PJ.timeDe(c.char).arena], 20000); };

  PJ.MenuArt = { cabeca, sombra, escudo, peca, item, pet, conto, taca, bola, prepara, capa, campo, pintaCampo, Figura, corDe, tinta, CAPAS, limpa: () => cache.clear() };
})(globalThis.PJ);
