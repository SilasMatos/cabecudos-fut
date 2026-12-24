/* ============================================================================
 * Estádio — a cena em perspectiva onde a peleja acontece.
 *
 * A simulação continua num plano só. Esse plano é o z = 0: ele nunca se mexe na
 * tela, então o que se vê é exatamente o que a física calcula. Arquibancada,
 * placas, gramado e as laterais dos gols ficam em outros z e deslizam um pouco
 * com a câmera, que acompanha a bola. É isso que dá a profundidade.
 *
 *   s = DIST / (DIST + z)      X = 640 + cam + (x - 640 - cam) * s
 *                              Y = HOR + (y - HOR) * s
 *
 * Fundo e gramado são pintados uma vez por partida, em canvas próprios.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, lerp, TAU } = PJ.U, W = PJ.WORLD, G = W.G, A = PJ.Arte, D = PJ.ArteDados, { novoCanvas } = PJ.Wood, mix = PJ.Scenery.mix, { rgba, LETRA } = A;
  const DIST = 900, HOR = 330, CHAO = G - HOR;    // horizonte e altura do chão abaixo dele
  const Z_PLACA = 372, Z_LONGE = 300, Z_PERTO = -232, Z_TRAVE = 70;
  const escala = (z) => DIST / (DIST + z);
  const proj = (x, y, z, cam) => { const s = DIST / (DIST + z); return [640 + cam + (x - 640 - cam) * s, HOR + (y - HOR) * s]; };
  const Y_PLACA = HOR + CHAO * escala(Z_PLACA);  // onde as placas tocam a grama
  const FUNDO = { w: 1460, junta: Y_PLACA + 1 };
  const PISO = { x: -430, y: 514, w: 2140, h: 340 };
  /* Onde há gente em cada fundo: de cima para baixo, em pixels da imagem. Essas
   * faixas balançam o jogo todo, pulam no gol e acendem os celulares. */
  const TORCIDA = {
    saep: [[330, 455], [510, 712]], maracana: [[432, 545], [592, 745]], nubank: [[320, 408], [472, 540], [602, 740]], itaquera: [[348, 470], [548, 745]], morumbis: [[366, 428], [484, 556], [604, 728]], vila: [[382, 688]],
    mineirao: [[424, 508], [574, 738]], gremio: [[312, 380], [432, 505], [562, 712]], fontenova: [[405, 468], [528, 688]], mane: [[405, 480], [534, 735]], monumental: [[292, 356], [412, 484], [552, 702]], paris: [[334, 424], [462, 532], [604, 742]],
    bernabeu: [[348, 408], [452, 490], [532, 588], [640, 748]], wembley: [[418, 505], [558, 624], [668, 790]], luz: [[312, 390], [456, 518], [574, 718]], oslo: [[362, 478], [552, 712]], munique: [[374, 450], [514, 748]], final: [[312, 372], [432, 496], [556, 692]],
  };

  /* ----------------------------------------------------------------- fundo --- */
  function fundo(id, e, est) {
    const d = D.CAMPOS.id[id], im = A.temos(A.campo(id)), ky = est ? 0.78 : 0.8, linha = im ? d.l : 760, alt = linha * ky, s = novoCanvas(FUNDO.w * e, alt * e), c = s.getContext('2d'), w = s.width, h = s.height;
    c.imageSmoothingQuality = 'high';
    if (im) { c.filter = `blur(${(0.95 * e).toFixed(2)}px)`; c.drawImage(im, 0, 0, im.naturalWidth, d.l, -3, -3, w + 6, h + 6); c.filter = 'none'; }
    else if (!est) { const f = PJ.Scenery.fundo(id, Math.min(1, e)), B = f.box, k = w / 1460; c.drawImage(f.canvas, (B.x + 90) * k, h - (G + 2 - B.y) * k, B.w * k, B.h * k); }
    else arquibancada(c, w, h, PJ.ARENA[id].cor);
    // névoa que separa a torcida da jogada, e um escuro no alto para o placar
    let g = c.createLinearGradient(0, h * 0.35, 0, h); g.addColorStop(0, rgba(mix(d.luz, '#0B1230', 0.45), 0)); g.addColorStop(1, rgba(mix(d.luz, '#0B1230', 0.45), 0.3)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    g = c.createLinearGradient(0, 0, 0, h * 0.42); g.addColorStop(0, 'rgba(6,10,34,.5)'); g.addColorStop(1, 'rgba(6,10,34,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // cada faixa de torcida vira uma tira com as bordas esfumadas, que se mexe por cima do fundo parado
    const topo = FUNDO.junta - alt, ondas = !est ? [] : (im ? TORCIDA[id] || [] : [[linha * 0.3, linha * 0.62], [linha * 0.66, linha * 0.95]]).map(([a, b], i, L) => {
      const y = Math.round(a * ky * e), q = Math.round((b - a) * ky * e), t = novoCanvas(w, q), x = t.getContext('2d'), fim = i === L.length - 1; x.drawImage(s, 0, y, w, q, 0, 0, w, q);
      x.globalCompositeOperation = 'destination-in'; g = x.createLinearGradient(0, 0, 0, q); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.22, 'rgba(0,0,0,1)'); g.addColorStop(fim ? 1 : 0.84, 'rgba(0,0,0,1)'); if (!fim) g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, q);
      return { c: t, y: topo + a * ky, h: (b - a) * ky, forca: 0.45 + (0.55 * (i + 1)) / L.length };
    });
    return { c: s, y: topo, h: alt, ondas };
  }
  /* Reserva: arquibancada simples, para quando a imagem não veio */
  function arquibancada(c, w, h, cor) {
    let g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, cor.ceu2); g.addColorStop(1, cor.ceu); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = new PJ.RNG(7), tons = [cor.apoio, '#F4F4F4', '#C98B62', '#7A4A30', mix(cor.apoio, '#000000', 0.4)];
    for (const [a, b] of [[0.3, 0.62], [0.66, 0.97]]) { c.fillStyle = '#161B33'; c.fillRect(0, h * a, w, h * (b - a)); for (let i = 0; i < 2600; i++) { c.fillStyle = tons[r.int(0, 4)]; c.globalAlpha = 0.75; c.beginPath(); c.arc(r.range(0, w), h * r.range(a + 0.02, b), w * 0.0032, 0, TAU); c.fill(); } c.globalAlpha = 1; c.fillStyle = '#3A4470'; c.fillRect(0, h * b, w, h * 0.035); }
  }

  /* --------------------------------------------------------------- gramado --- */
  function gramado(id, e, est) {
    const d = D.CAMPOS.id[id], im = A.temos(A.campo(id)), B = PISO, s = novoCanvas(B.w * e, B.h * e), c = s.getContext('2d'), r = new PJ.RNG(41), kx = FUNDO.w / 1536, fim = B.y + B.h;
    c.setTransform(e, 0, 0, e, -B.x * e, -B.y * e); c.imageSmoothingQuality = 'high'; c.fillStyle = d.piso; c.fillRect(B.x, B.y, B.w, B.h);
    if (im) { // no estádio, as faixas da grama têm de fugir para o nosso horizonte
      const l = d.l + 3, ky = d.f ? (Y_PLACA - HOR) / (d.l - d.f) : (B.h - 6) / (im.naturalHeight - l), y = d.f ? HOR + (l - d.f) * ky : Y_PLACA - 1, cx = d.f ? d.c : 768, h = (im.naturalHeight - l) * ky;
      const x0 = 640 - cx * kx, copia = () => c.drawImage(im, 0, l, 1536, im.naturalHeight - l, x0, y, FUNDO.w, h); copia();
      for (const borda of [x0, x0 + FUNDO.w]) { c.save(); c.translate(borda * 2, 0); c.scale(-1, 1); copia(); c.restore(); } // espelha nas telas muito largas
    } else for (let i = -9; i < 9; i++) { c.fillStyle = i & 1 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; const q = (x, z) => proj(x, G, z, 0); faixa(c, [q(640 + i * 110, 900), q(750 + i * 110, 900), q(750 + i * 110, -430), q(640 + i * 110, -430)]); }

    folhas(c, r, est ? 5200 : 1500, est, d.piso, 0.2);
    // gasto na boca dos gols
    for (const x of [118, W.W - 118]) mancha(c, x, G, 120, 26, est ? '#7A5A2A' : '#3A2412', est ? 0.16 : 0.22);
    linhas(c, est);
    folhas(c, r, est ? 2600 : 700, est, d.piso, 0.16);

    let g = c.createLinearGradient(0, Y_PLACA, 0, G + 10); g.addColorStop(0, rgba(d.luz, 0.3)); g.addColorStop(1, rgba(d.luz, 0)); c.fillStyle = g; c.fillRect(B.x, B.y, B.w, 100);
    mancha(c, 640, G - 6, 760, 92, '#FFFFFF', est ? 0.15 : 0.1);
    g = c.createLinearGradient(0, G + 26, 0, fim); g.addColorStop(0, 'rgba(4,10,28,0)'); g.addColorStop(0.45, 'rgba(4,10,28,.34)'); g.addColorStop(1, 'rgba(4,10,28,.78)'); c.fillStyle = g; c.fillRect(B.x, G + 26, B.w, fim - G - 26);
    if (est) { g = c.createLinearGradient(0, Y_PLACA - 2, 0, Y_PLACA + 13); g.addColorStop(0, 'rgba(4,10,28,.55)'); g.addColorStop(1, 'rgba(4,10,28,0)'); c.fillStyle = g; c.fillRect(B.x, Y_PLACA - 4, B.w, 18); }
    else { c.globalCompositeOperation = 'destination-out'; g = c.createLinearGradient(0, Y_PLACA - 1, 0, Y_PLACA + 11); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(B.x, B.y, B.w, Y_PLACA + 11 - B.y); }
    return s;
  }
  const faixa = (c, P) => { c.beginPath(); P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); c.fill(); };
  function mancha(c, x, y, rx, ry, cor, a) { c.save(); c.translate(x, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, rgba(cor, a)); g.addColorStop(1, rgba(cor, 0)); c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore(); }
  /* Folhinhas de grama (ou pedrinhas, no chão batido), maiores perto da câmera */
  function folhas(c, r, n, est, piso, a) {
    const tons = est ? [mix(piso, '#F4FFB0', 0.5), mix(piso, '#0A1E08', 0.55), mix(piso, '#D8F58A', 0.3)] : [mix(piso, '#FFFFFF', 0.4), mix(piso, '#1A0C06', 0.55)];
    c.lineCap = 'round';
    for (const cor of tons) for (const perto of [0, 1]) {
      c.strokeStyle = rgba(cor, a * (perto ? 1.35 : 1)); c.lineWidth = perto ? 1.7 : 1; c.beginPath();
      for (let i = 0; i < n / tons.length / 2; i++) { const y = perto ? r.range(610, 760) : r.range(Y_PLACA + 3, 640), s = (y - HOR) / CHAO, x = r.range(PISO.x, PISO.x + PISO.w); c.moveTo(x, y); if (est) c.lineTo(x + r.range(-1.6, 1.6) * s, y - r.range(2.4, 6.4) * s); else c.lineTo(x + r.range(2, 7) * s, y + r.range(-0.5, 0.5)); }
      c.stroke();
    }
  }
  /* Marcação oficial, em retângulos do chão projetados um a um */
  function linhas(c, est) {
    c.fillStyle = est ? 'rgba(255,255,255,.88)' : 'rgba(255,248,226,.5)';
    const q = (x, z) => proj(x, G, z, 0), R = (x0, x1, z0, z1) => faixa(c, [q(x0, z1), q(x1, z1), q(x1, z0), q(x0, z0)]), L = W.GW, w = 4;
    const anel = (cx, r, a0, a1) => { const n = 56, P = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); P.push(q(cx + Math.cos(a) * (r + w), Math.sin(a) * (r + w))); } for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n); P.push(q(cx + Math.cos(a) * (r - w), Math.sin(a) * (r - w))); } faixa(c, P); };
    R(L, W.W - L, Z_LONGE - w, Z_LONGE + w); R(L, W.W - L, Z_PERTO - w, Z_PERTO + w); R(640 - w, 640 + w, Z_PERTO, Z_LONGE); anel(640, 112, 0, TAU);
    for (const v of [0, 1]) {
      const X = (x) => (v ? W.W - x : x), F = (a, b, z0, z1) => R(Math.min(X(a), X(b)), Math.max(X(a), X(b)), z0, z1);
      F(L - w, L + w, Z_PERTO, Z_LONGE);
      for (const [x, z] of [[300, 190], [184, 114]]) { F(L, x, z - w, z + w); F(L, x, -z - w, -z + w); F(x - w, x + w, -z - w, z + w); }
      const a = Math.acos(62 / 100); if (v) anel(X(238), 100, Math.PI - a, Math.PI + a); else anel(238, 100, -a, a);
      const [px, py] = q(X(238), 0); c.beginPath(); c.ellipse(px, py, 6.5, 2.4, 0, 0, TAU); c.fill();
    }
    const [mx, my] = q(640, 0); c.beginPath(); c.ellipse(mx, my, 8, 2.9, 0, 0, TAU); c.fill();
  }

  /* ---------------------------------------------------------- placas de LED --- */
  const PL = { alt: 40, passo: 330 };
  function fita(e, pecas) { // uma tira que se repete: cada peça tem fundo, texto e, se quiser, escudo
    const w = PL.passo * pecas.length, s = novoCanvas(w * e, PL.alt * e), c = s.getContext('2d'); c.scale(e, e); c.textBaseline = 'middle'; c.lineJoin = 'round';
    pecas.forEach((p, i) => {
      const x = i * PL.passo, g = c.createLinearGradient(0, 0, 0, PL.alt); g.addColorStop(0, mix(p.cor, '#FFFFFF', 0.16)); g.addColorStop(1, mix(p.cor, '#04081C', 0.34)); c.fillStyle = g; c.fillRect(x, 0, PL.passo, PL.alt);
      let t = 25; c.font = `900 condensed ${t}px ${LETRA}`; const cabe = PL.passo - (p.escudo ? 74 : 30); while (c.measureText(p.txt).width > cabe && t > 11) { t--; c.font = `900 condensed ${t}px ${LETRA}`; }
      const l = c.measureText(p.txt).width, x0 = x + (PL.passo - l - (p.escudo ? 44 : 0)) / 2; if (p.escudo) A.pintaEscudo(c, p.escudo, x0 + 17, PL.alt / 2, 34);
      c.textAlign = 'left'; c.fillStyle = p.tinta || '#FFFFFF'; c.fillText(p.txt, x0 + (p.escudo ? 44 : 0), PL.alt / 2 + 1.5);
      c.fillStyle = 'rgba(4,8,28,.85)'; c.fillRect(x - 0.9, 0, 1.8, PL.alt);
    });
    c.fillStyle = 'rgba(4,8,28,.2)'; for (let y = 0; y < PL.alt; y += 2.4) c.fillRect(0, y, w, 0.9); // linhas dos pontos de luz
    return { c: s, w, cor: pecas[0].cor };
  }
  const contraste = (cor) => (A.clara(cor) ? '#0B1230' : '#FFFFFF');
  /* Nome, cor e escudo que cada lado põe no placar, na placa e na bandeira.
   * Quem joga com o segundo uniforme usa as cores dele. */
  function marca(p, fora) {
    const C = PJ.CHAR[p.char], t = C.time && PJ.TIME[C.time]; if (!t) return { nome: C.nome, cor: C.papel, cor2: '#FFFFFF', cor3: mix(C.papel, '#0B1230', 0.4), escudo: null };
    const [cor, cor2, cor3] = fora ? t.uni.fora : t.cor; return { nome: t.nome, cor, cor2, cor3, escudo: t.id };
  }
  const marcas = (m) => m.players.map((p, i) => marca(p, i === 1 && A.choca(m.players[0].char, p.char)));

  function placas(m, e) {
    const [a, b] = marcas(m), P = (txt, cor, escudo) => ({ txt, cor, escudo, tinta: contraste(cor) }), N = '#0E1638';
    return { normal: fita(e, [P(a.nome, a.cor, a.escudo), P('Peleja dos Cabeçudos', N), P(b.nome, b.cor, b.escudo), P(m.arena.nome, '#F2B632'), P(a.nome, a.cor, a.escudo), P('Jogo limpo, bola cheia', N), P(b.nome, b.cor, b.escudo), P(m.cfg.subtitulo || 'Futebol de cabeça', '#1C4FC4')]),
      gol: [a, b].map((q) => fita(e, [P('GOOOOOOL', '#F2B632'), P(q.nome, q.cor, q.escudo), P('É GOL', N), P(q.nome, q.cor, q.escudo)])) };
  }

  /* ------------------------------------------------------------------ cena --- */
  function prepara(m, e, velha) {
    const id = m.arena.id, est = !!m.arena.estadio, d = D.CAMPOS.id[id], im = !!A.temos(A.campo(id)), v = velha && velha.id === id && velha.e === e && velha.im === im ? velha : null;
    const F = v ? v.fundo : fundo(id, e, est), M = marcas(m), pontos = [[], [], []]; F.ondas.forEach((o) => { for (let i = 0; i < 46; i++) pontos[i % 3].push(640 - FUNDO.w / 2 + Math.random() * FUNDO.w, o.y + o.h * (0.12 + Math.random() * 0.7)); });
    return { id, est, im, e, d, pontos, pano: est ? M.map((q) => PJ.Festa.pano(q, Math.min(e, 1.5))) : null, fundo: F, piso: v ? v.piso : gramado(id, e, est), placas: est ? placas(m, e) : null, marcas: M, flash: [], anda: 0, rede: [{ a: 0, y: G - 90, v: 0 }, { a: 0, y: G - 90, v: 0 }], trave: est ? '#FFFFFF' : '#B07A45' };
  }

  /* Tudo que fica atrás da jogada. `fes` vai de 0 a 1 na comemoração */
  function atras(c, cena, cam, o) {
    const { t, dt, esq, dir, topo, fes, gol, calmo } = o, F = cena.fundo, dx = cam * 0.4, x0 = 640 - FUNDO.w / 2 + dx;
    if (topo < F.y) { const g = c.createLinearGradient(0, topo, 0, F.y); g.addColorStop(0, mix(cena.d.ceu, '#060B24', 0.72)); g.addColorStop(1, cena.d.ceu); c.fillStyle = g; c.fillRect(esq, topo - 40, dir - esq, F.y - topo + 42); } // tela em pé: o céu continua
    c.drawImage(F.c, x0, F.y, FUNDO.w, F.h);
    if (esq < x0) { c.save(); c.translate(x0 * 2, 0); c.scale(-1, 1); c.drawImage(F.c, x0, F.y, FUNDO.w, F.h); c.restore(); }
    if (dir > x0 + FUNDO.w) { c.save(); c.translate((x0 + FUNDO.w) * 2, 0); c.scale(-1, 1); c.drawImage(F.c, x0, F.y, FUNDO.w, F.h); c.restore(); }
    if (topo < F.y) { const g = c.createLinearGradient(0, F.y, 0, F.y + 120); g.addColorStop(0, cena.d.ceu); g.addColorStop(1, rgba(cena.d.ceu, 0)); c.fillStyle = g; c.fillRect(esq, F.y - 1, dir - esq, 121); }

    if (F.ondas.length && !calmo) ola(c, F, x0, o);
    if (cena.est) {
      // flashes de câmera na torcida
      if (!calmo && Math.random() < dt * (fes ? 34 : 3.2)) cena.flash.push({ x: lerp(esq, dir, Math.random()), y: lerp(262, 470, Math.random()), t: 0, r: 7 + Math.random() * 11 });
      if (cena.flash.length) { c.globalCompositeOperation = 'lighter'; for (const f of cena.flash) { f.t += dt; const q = clamp(f.t / 0.16, 0, 1), r = f.r * (1 + fes * 0.5) * (1 - q * 0.4); c.globalAlpha = 1 - q; c.drawImage(A.macio('#FFFFFF'), f.x + dx - r, f.y - r, r * 2, r * 2); c.fillStyle = '#FFFFFF'; c.fillRect(f.x + dx - r * 0.95, f.y - 0.5, r * 1.9, 1); c.fillRect(f.x + dx - 0.5, f.y - r * 0.95, 1, r * 1.9); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; cena.flash = cena.flash.filter((f) => f.t < 0.16); }
      if (o.festa) o.festa.atras(c, cena, dx, o);
      bandeiras(c, cena, dx, t, fes, o.festa);
    } else if (o.festa) o.festa.atras(c, cena, dx, o);

    if (o.base > PISO.y + PISO.h - 2) { const y0 = PISO.y + PISO.h - 3, g = c.createLinearGradient(0, y0, 0, o.base); g.addColorStop(0, mix(cena.d.piso, '#0B0C10', 0.78)); g.addColorStop(0.4, mix(cena.d.piso, '#0C0E13', 0.86)); g.addColorStop(1, '#0C0E13'); c.fillStyle = g; c.fillRect(esq, y0, dir - esq, o.base - y0 + 60); } // tela em pé: a grama some no escuro, atrás dos botões
    // gramado: a câmera andando para o lado só inclina o plano
    c.save(); c.transform(1, 0, -cam / CHAO, 1, (cam * G) / CHAO, 0);
    if (esq < PISO.x + 60 || dir > PISO.x + PISO.w - 60) { c.fillStyle = cena.d.piso; c.fillRect(esq - 200, Y_PLACA, dir - esq + 400, 120); }
    c.drawImage(cena.piso, PISO.x, PISO.y, PISO.w, PISO.h); c.restore();

    if (cena.placas) {
      const f = gol != null ? cena.placas.gol[gol] : cena.placas.normal, dp = cam * (1 - escala(Z_PLACA)), y = Y_PLACA - PL.alt; if (!calmo) cena.anda += dt * (gol != null ? 210 : 24);
      let x = 640 + dp - 900 - (cena.anda % f.w); while (x + f.w < esq) x += f.w; for (; x < dir; x += f.w) c.drawImage(f.c, x, y, f.w, PL.alt);
      c.fillStyle = '#C9D3EE'; c.fillRect(esq, y - 2.4, dir - esq, 2.6); c.fillStyle = 'rgba(6,10,34,.6)'; c.fillRect(esq, Y_PLACA - 1.4, dir - esq, 2.4);
      if (gol != null && !calmo && Math.sin(t * 26) > 0.2) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(esq, y, dir - esq, PL.alt); c.globalCompositeOperation = 'source-over'; }
      // luz da placa caindo na grama
      const cor = gol != null ? '#F2B632' : f.cor, g = c.createLinearGradient(0, Y_PLACA, 0, Y_PLACA + 34); g.addColorStop(0, rgba(mix(cor, '#FFFFFF', 0.3), gol != null ? 0.42 : 0.22)); g.addColorStop(1, rgba(cor, 0)); c.fillStyle = g; c.fillRect(esq, Y_PLACA + 1, dir - esq, 34);
    }
  }

  /* A torcida nunca fica parada: balança com o jogo, levanta no susto e pula no gol.
   * Fatias vizinhas andam quase juntas, para a onda passar sem degrau. */
  function ola(c, F, x0, o) {
    const { t, fes } = o, f = o.festa, an = f ? f.animo : 0, su = f ? f.susto : 0, lado = f ? f.lado : null, n = fes > 0.02 || su > 0.02 ? 52 : 26, w = FUNDO.w / n, salto = Math.sin(Math.min(1, (1 - su) * 2.4) * Math.PI) * su * 13;
    F.ondas.forEach((B, k) => {
      const sw = B.c.width / n; for (let i = 0; i < n; i++) {
        const q = (i * 52) / n, meu = lado == null ? 1 : clamp(0.5 + (lado ? q - 26 : 26 - q) / 7, 0.08, 1), y = Math.sin(t * (2.3 + an * 3.4) - q * 0.42 + k * 1.4) * (0.7 + an * 1.9) + ((0.5 + 0.5 * Math.sin(t * 10.5 - q * 0.5 + k * 0.8)) * 11 * fes * meu + salto) * B.forca;
        c.drawImage(B.c, i * sw, 0, sw, B.c.height, x0 + i * w, B.y - y, w + 0.6, B.h);
      }
    });
  }

  /* Bandeiras da torcida: cada metade do estádio com as cores do seu lado */
  const MASTROS = [[96, 446, 1], [214, 470, 0.8], [330, 440, 0.9], [470, 466, 0.78], [806, 466, 0.78], [948, 440, 0.9], [1066, 470, 0.8], [1184, 446, 1]];
  function bandeiras(c, cena, dx, t, fes, festa) {
    MASTROS.forEach(([x0, y0, k], i) => {
      if (festa && festa.cobre(i < 4 ? 0 : 1, x0)) return;
      const q = cena.marcas[i < 4 ? 0 : 1], d = i < 4 ? 1 : -1, w = 62 * k, h = 40 * k, bal = Math.sin(t * (1.3 + fes * 3.4) + i * 1.7) * (0.1 + fes * 0.24), n = 9;
      c.save(); c.translate(x0 + dx, y0 + 34 * k); c.rotate(bal); c.strokeStyle = '#D9DEEE'; c.lineWidth = 2.2 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -66 * k); c.stroke();
      const onda = (u) => Math.sin(u * 5.2 - t * (6 + fes * 6) + i) * 5.4 * k * u, X = (u) => d * u * w, Y = (u, v) => -65 * k + v * h + onda(u);
      for (let b = 0; b < 3; b++) { c.fillStyle = [q.cor, q.cor2, q.cor3][b]; c.beginPath(); for (let j = 0; j <= n; j++) c[j ? 'lineTo' : 'moveTo'](X(j / n), Y(j / n, b / 3)); for (let j = n; j >= 0; j--) c.lineTo(X(j / n), Y(j / n, (b + 1) / 3) + 0.4); c.closePath(); c.fill(); }
      const g = c.createLinearGradient(X(0), 0, X(1), 0); for (let j = 0; j <= 8; j++) { const a = Math.cos((j / 8) * 5.2 - t * (6 + fes * 6) + i) * 0.34; g.addColorStop(j / 8, a > 0 ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(4,8,30,${(-a * 1.35).toFixed(3)})`); } // luz correndo nas dobras
      c.fillStyle = g; c.beginPath(); for (let j = 0; j <= n; j++) c[j ? 'lineTo' : 'moveTo'](X(j / n), Y(j / n, 0)); for (let j = n; j >= 0; j--) c.lineTo(X(j / n), Y(j / n, 1)); c.closePath(); c.fill();
      c.restore();
    });
  }

  /* ------------------------------------------------------------------ gols ---- */
  /* Rede: mola amortecida que estufa onde a bola bateu */
  function balanca(cena, m, dt) {
    const b = m.ball; for (const l of [0, 1]) { const R = cena.rede[l], x = l ? W.W - b.x : b.x, toca = !b.hid && b.y > G - W.GH && x < b.r + 34 && x < W.GW ? clamp((b.r + 34 - x) * 0.7, 0, 26) : 0; if (toca) { R.y += (b.y - R.y) * Math.min(1, dt * 18); } R.v += (toca - R.a) * 300 * dt; R.v *= 1 - Math.min(0.9, 7 * dt); R.a = clamp(R.a + R.v * dt, -14, 40); }
  }
  const fundoX = (y) => lerp(0, 18, clamp((G - y) / W.GH, 0, 1)); // a rede desce inclinada até o chão

  function gol(c, cena, cam, lado, parte) {
    const R = cena.rede[lado], TOPO = G - W.GH, Zt = Z_TRAVE, fr = parte === 'frente', quieta = Math.abs(R.a) < 0.3; // rede parada é só linha reta
    const P = (x, y, z) => { const f = quieta ? 0 : R.a * Math.exp(-(((y - R.y) / 62) ** 2)) * clamp(1 - x / W.GW, 0, 1) * (1 - Math.abs(z) / 150), X = lado ? W.W - x + f : x - f, s = DIST / (DIST + z); return [640 + cam + (X - 640 - cam) * s, HOR + (y - HOR) * s]; };
    const poli = (pts) => pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])), PONTAS = [0, 1], T4 = quieta ? PONTAS : [0, 0.3, 0.65, 1], T6 = quieta ? PONTAS : [0, 0.2, 0.4, 0.6, 0.8, 1];
    const lateral = (z) => { // malha de um dos lados
      for (let y = TOPO + 14; y < G - 2; y += 14) { const x0 = fundoX(y); poli(T4.map((q) => P(lerp(x0, W.GW, q), y, z))); }
      for (let x = 14; x < W.GW - 4; x += 13) { const y1 = x < 18 ? G - (x / 18) * W.GH : TOPO; const ini = Math.max(TOPO, Math.min(G, y1)); poli(T6.map((q) => P(x, lerp(ini, G, q), z))); }
    };
    const vara = (a, b, w, cor, reta) => { const p = proj(lado ? W.W - a[0] : a[0], a[1], a[2], cam), q = proj(lado ? W.W - b[0] : b[0], b[1], b[2], cam); A.tubo(c, p[0], p[1], q[0], q[1], w * escala((a[2] + b[2]) / 2), cor, 0, reta); };
    const fio = cena.est ? '#AEB9D8' : '#7A5230', cor = cena.trave;

    if (!fr) {
      { const p = proj(lado ? W.W - 44 : 44, G, 0, cam); c.globalAlpha = 0.34; c.drawImage(A.macio('#040A1C'), p[0] - 92, p[1] - 30, 184, 60); c.globalAlpha = 1; }
      const pano = [P(18, TOPO, Zt), P(W.GW, TOPO, Zt), P(W.GW, G, Zt), P(0, G, Zt), P(0, G, -Zt), P(18, TOPO, -Zt)]; c.fillStyle = 'rgba(225,234,255,.09)'; faixa(c, pano);
      c.strokeStyle = 'rgba(240,245,255,.5)'; c.lineWidth = 1.15; c.lineJoin = 'round'; c.beginPath(); lateral(Zt);
      for (let y = TOPO; y <= G - 1; y += 14) poli((quieta ? [-1, 1] : [-1, -0.5, 0, 0.5, 1]).map((q) => P(fundoX(y), y, q * Zt)));
      for (let z = -Zt; z <= Zt; z += 14) { poli(T6.map((q) => { const y = lerp(TOPO, G, q); return P(fundoX(y), y, z); })); poli([P(18, TOPO, z), P(W.GW, TOPO, z)]); }
      for (let x = 31; x < W.GW; x += 13) poli([P(x, TOPO, -Zt), P(x, TOPO, Zt)]);
      c.stroke();
      vara([18, TOPO, Zt], [W.GW, TOPO, Zt], 4, fio); vara([18, TOPO, Zt], [0, G, Zt], 4, fio); vara([0, G, -Zt], [0, G, Zt], 4, fio); vara([18, TOPO, -Zt], [18, TOPO, Zt], 4, fio);
      vara([W.GW, G + 2, Zt], [W.GW, TOPO, Zt], 12, cor); vara([W.GW, TOPO, -Zt], [W.GW, TOPO, Zt], 13, cor);
    } else {
      c.strokeStyle = 'rgba(244,248,255,.42)'; c.lineWidth = 1.25; c.lineJoin = 'round'; c.beginPath(); lateral(-Zt); c.stroke();
      vara([18, TOPO, -Zt], [W.GW, TOPO, -Zt], 4, fio); vara([18, TOPO, -Zt], [0, G, -Zt], 4, fio);
      vara([W.GW, TOPO, -Zt], [W.GW, TOPO, 0], 13, cor, true); vara([W.GW, G + 2, -Zt], [W.GW, TOPO, -Zt], 13, cor);
    }
  }

  PJ.Estadio = { prepara, atras, gol, balanca, proj, escala, marcas, contraste, faixa, mancha, HOR, Y_PLACA };
})(globalThis.PJ);
