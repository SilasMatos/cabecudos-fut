/* ============================================================================
 * Arte 3D — carrega as imagens de img/ e monta as figuras do jogo.
 *
 * As imagens são modelos renderizados: cabeças com quatro expressões, corpos,
 * calçados, mascotes, escudos e estádios. Uniforme, braço, perna, bola e letra
 * em relevo são desenhados aqui, com luz sempre vinda do alto à esquerda, para
 * casar com elas. As medidas de recorte ficam em arte-dados.js.
 *
 * Se uma imagem não carregar, a figura do folclore volta para o entalhe antigo
 * (portraits.js) e a de time vira um boneco liso: o jogo nunca para por isso.
 * Nada aqui lê pixel de imagem: aberto com dois cliques (file://), o navegador
 * não deixa.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, lerp, TAU } = PJ.U, D = PJ.ArteDados, Po = PJ.Portraits, Cr = PJ.Critters, Wd = PJ.Wood, { novoCanvas } = Wd, { CAB } = Po, mix = PJ.Scenery.mix;
  const NOITE = '#0B1230', LETRA = '"Archivo", "Arial Narrow", Arial, sans-serif', LOGO = '"Londrina Solid", "Arial Black", sans-serif';
  /* Bolinha macia de luz ou de sombra, a base de brilhos, poeira e sombras */
  const macios = new Map();
  function macio(cor) {
    let s = macios.get(cor); if (s) return s; if (macios.size > 80) macios.clear(); s = novoCanvas(64, 64);
    const c = s.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, rgba(cor, 1)); g.addColorStop(0.35, rgba(cor, 0.6)); g.addColorStop(0.7, rgba(cor, 0.16)); g.addColorStop(1, rgba(cor, 0)); c.fillStyle = g; c.fillRect(0, 0, 64, 64); macios.set(cor, s); return s;
  }
  const clara = (c) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11 > 150; // cor que pede letra escura
  const rgba = (c, a) => `rgba(${parseInt(c.slice(1, 3), 16)},${parseInt(c.slice(3, 5), 16)},${parseInt(c.slice(5, 7), 16)},${a})`;

  /* ------------------------------------------------------------------ carga --- */
  const banco = new Map();
  function pede(url) {
    let r = banco.get(url); if (r && !(r.erro && Date.now() - r.erro > 6000)) return r;
    const im = new Image(); r = { im, ok: false, erro: 0 }; banco.set(url, r);
    r.p = new Promise((fim) => {
      im.onload = () => { const ok = () => { r.ok = true; fim(true); }; if (im.decode) im.decode().then(ok, ok); else ok(); };
      im.onerror = () => { r.erro = Date.now(); fim(false); };
    });
    im.src = 'img/' + url + (url === 'rostos.webp' ? '?v=' + Object.keys(D.ROSTOS.id).length : ''); return r; // gente nova muda a folha: o navegador não pode usar a guardada
  }
  const temos = (url) => { const r = banco.get(url); return r && r.ok ? r.im : null; };
  const tira = (id) => `cabecas/${id}.webp`, campo = (id) => `campos/${id}.webp`;
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

  /* O mínimo para qualquer tela: rostos, peças, escudos e miniaturas */
  const inicio = () => Promise.race([Promise.all(['rostos.webp', 'pecas.webp', 'escudos.webp', 'miniaturas.webp'].map((u) => pede(u).p)), espera(9000)]);
  /* Pede as cabeças completas e os fundos; a promessa cumpre mesmo se faltar algo */
  const garante = (ids, campos, ms) => Promise.race([Promise.all((ids || []).filter((i) => D.CABECAS[i]).map((i) => pede(tira(i)).p).concat((campos || []).filter((a) => D.CAMPOS.id[a]).map((a) => pede(campo(a)).p))), espera(ms || 8000)]);
  const pronto = (ids, campos) => (ids || []).every((i) => !D.CABECAS[i] || temos(tira(i))) && (campos || []).every((a) => !D.CAMPOS.id[a] || temos(campo(a)));
  const nitido = (id) => (temos(tira(id)) ? 2 : temos('rostos.webp') ? 1 : 0);

  /* ------------------------------------------------------------------ peças --- */
  const temPeca = (n) => !!(D.PECAS[n] && temos('pecas.webp'));
  /* Desenha uma peça dentro da caixa (x, y, larg); a altura segue a proporção */
  function peca(c, n, x, y, larg, alt) { const p = D.PECAS[n], im = temos('pecas.webp'); if (!p || !im) return false; c.drawImage(im, p[0], p[1], p[2], p[3], x, y, larg, alt == null ? (larg * p[3]) / p[2] : alt); return true; }
  /* Peça centrada, cabendo num quadro */
  function pecaEm(c, n, cx, cy, tam) { const p = D.PECAS[n]; if (!p) return false; const k = tam / Math.max(p[2], p[3]); return peca(c, n, cx - (p[2] * k) / 2, cy - (p[3] * k) / 2, p[2] * k); }

  function pintaEscudo(c, id, cx, cy, tam) {
    const E = D.ESCUDOS, i = E.id[id], im = temos('escudos.webp');
    if (im && i != null) { c.drawImage(im, (i % E.c) * E.n, Math.floor(i / E.c) * E.n, E.n, E.n, cx - tam / 2, cy - tam / 2, tam, tam); return; }
    const t = PJ.TIME[id]; if (!t) return; // reserva: escudo liso com a sigla
    const r = tam * 0.42; c.save(); c.translate(cx, cy); c.beginPath(); c.moveTo(-r * 0.8, -r); c.lineTo(r * 0.8, -r); c.lineTo(r * 0.8, r * 0.2); c.quadraticCurveTo(r * 0.6, r * 0.8, 0, r * 1.1); c.quadraticCurveTo(-r * 0.6, r * 0.8, -r * 0.8, r * 0.2); c.closePath(); c.fillStyle = t.cor[0]; c.fill(); c.lineWidth = tam * 0.06; c.strokeStyle = t.cor[1]; c.stroke();
    c.font = `900 condensed ${tam * 0.26}px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = t.cor[2]; c.fillText(t.sigla, 0, 0); c.restore();
  }
  function escudo(id, tam) { const s = novoCanvas(tam, tam); pintaEscudo(s.getContext('2d'), id, tam / 2, tam / 2, tam); return s; }

  /* --------------------------------------------------------------- cabeças --- */
  const CEL = { normal: 0, pisca: 1, grito: 2, dor: 3 };
  /* Desenha na unidade do retrato, origem no centro da cabeça. Devolve 2 (tira
   * completa), 1 (rosto da folha, só calmo) ou 0 (nada carregado). */
  function pintaCabeca(c, id, expr) {
    const b = D.CABECAS[id], im = b && temos(tira(id)); if (!b) return 0;
    if (im) { const w = im.naturalWidth / 4; c.drawImage(im, w * (CEL[expr] || 0), 0, w, im.naturalHeight, b[0], b[1], b[2], b[3]); return 2; }
    const R = D.ROSTOS, r = R.id[id], f = temos('rostos.webp'); if (!f || !r) return 0;
    const [i, x, y, w, h] = r, k = Math.min(R.n / w, R.n / h), pw = Math.floor(w * k), ph = Math.floor(h * k);
    c.drawImage(f, (i % R.c) * R.n + Math.floor((R.n - pw) / 2), Math.floor(i / R.c) * R.n + R.n - ph, pw, ph, x, y, w, h); return 1;
  }
  /* Caixa do rosto calmo, para enquadrar nos menus */
  const caixa = (id) => { const r = D.ROSTOS.id[id]; return r ? { x: r[1], y: r[2], w: r[3], h: r[4] } : { x: -58, y: -78, w: 116, h: 132 }; };

  /* Chapéu da barraca: peça, largura, centro e base, em unidades do retrato */
  const CHAPEU = { palha: ['palha', 140, 2, -20], couro: ['couro', 122, 0, -26], bone: ['bone', 128, 12, -26], chita: ['chita', 118, -4, -20], coroa: ['coroa', 84, 0, -44] };
  /* Ajuste por cabeça: x, y, escala, giro */
  const ASSENTO = {
    vaqueiro: [-2, -18, 1.02, 0], rendeira: [2, -4, 1.02, 0.02], saci: [6, -14, 1, 0.04], curupira: [2, -14, 1.02, 0.02], iara: [-2, -2, 1.05, 0], boitata: [-14, -10, 0.86, -0.1],
    mula: [-4, -26, 0.84, 0.04], boto: [-10, -20, 0.92, -0.06], lobisomem: [-6, -16, 0.92, -0.02], mandacaru: [-4, -10, 0.92, 0], cuca: [-10, -8, 0.96, -0.06], mapinguari: [0, -4, 1.08, 0],
  };

  const antiga = Po.cabeca;
  /* Mesma assinatura do retrato entalhado: devolve um canvas de CAB x escala */
  function cabeca(id, expr, esc, o) {
    o = o || {}; const s = novoCanvas(CAB.w * esc, CAB.h * esc), x = s.getContext('2d'), un = (c) => { c.setTransform(esc, 0, 0, esc, CAB.ox * esc, CAB.oy * esc); c.imageSmoothingQuality = 'high'; };
    un(x); const t = novoCanvas(s.width, s.height), y = t.getContext('2d'); un(y);
    if (!pintaCabeca(y, id, expr)) { if (Po.R[id]) return antiga(id, expr, esc, o); bonecoLiso(y, id, expr); }
    const ch = (o.itens || []).find((i) => CHAPEU[i]);
    if (ch) { const [n, w, cx, base] = CHAPEU[ch], [ax, ay, k, a] = ASSENTO[id] || [0, 0, 1, 0], p = D.PECAS[n], h = (w * p[3]) / p[2]; y.save(); y.translate(cx + ax, base + ay); y.rotate(a); y.scale(k, k); peca(y, n, -w / 2, -h, w); y.restore(); }
    if (o.enc) encanta(t, PJ.CHAR[id].papel);
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (o.enc) { x.shadowColor = PJ.CHAR[id].luz || '#BDF3FF'; x.shadowBlur = 9 * esc; x.drawImage(t, 0, 0); x.drawImage(t, 0, 0); }
    else if (o.sombra !== false) { x.shadowColor = 'rgba(8,12,34,.5)'; x.shadowBlur = 3.2 * esc; x.shadowOffsetY = 1.6 * esc; x.drawImage(t, 0, 0); }
    x.shadowColor = 'transparent'; x.drawImage(t, 0, 0); return s;
  }
  /* Encantado: a figura inteira ganha a cor do luar por cima, sem perder o volume */
  function encanta(t, cor) {
    const x = t.getContext('2d'), m = novoCanvas(t.width, t.height), y = m.getContext('2d'), g = y.createLinearGradient(0, 0, t.width * 0.4, t.height);
    g.addColorStop(0, '#8FF3FF'); g.addColorStop(0.5, cor); g.addColorStop(1, '#5B35C9'); y.fillStyle = g; y.fillRect(0, 0, m.width, m.height); y.globalCompositeOperation = 'destination-in'; y.drawImage(t, 0, 0);
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'color'; x.globalAlpha = 0.62; x.drawImage(m, 0, 0); x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.2; x.drawImage(m, 0, 0); x.restore();
  }
  /* Cabeça de reserva, para quem não tem entalhe e ficou sem imagem */
  function bonecoLiso(c, id, expr) {
    const p = D.PELE[id] || '#C07C4D', g = c.createRadialGradient(-16, -26, 6, 0, 0, 58); g.addColorStop(0, mix(p, '#FFFFFF', 0.4)); g.addColorStop(0.55, p); g.addColorStop(1, mix(p, '#000000', 0.4));
    c.fillStyle = g; c.beginPath(); c.ellipse(0, -6, 47, 56, 0, 0, TAU); c.fill(); c.fillStyle = '#2A1A14'; c.beginPath(); c.arc(0, -18, 48, Math.PI * 1.02, TAU * 0.99); c.quadraticCurveTo(20, -50, -46, -14); c.fill();
    for (const [x, r] of [[10, 9], [33, 7]]) { if (expr === 'pisca' || expr === 'dor') { c.strokeStyle = '#2A1A14'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - r, -4); c.lineTo(x + r, -4); c.stroke(); } else { c.fillStyle = '#FFFFFF'; c.beginPath(); c.ellipse(x, -5, r, r * 1.05, 0, 0, TAU); c.fill(); c.fillStyle = '#1B130F'; c.beginPath(); c.arc(x + 2, -4, r * 0.5, 0, TAU); c.fill(); } }
    c.fillStyle = expr === 'grito' ? '#7A1420' : '#6B3524'; c.beginPath(); c.ellipse(22, 26, 13, expr === 'grito' ? 11 : 3, 0, 0, TAU); c.fill();
  }

  /* ---------------------------------------------------------------- corpos ----
   * Tudo em unidades do mundo, origem no chão entre os pés, olhando para a direita. */
  const FOLC = {
    vaqueiro: { manga: '#F1E4C9', pele: '#B1633B', perna: '#5B3A22', pe: 'bota' }, rendeira: { manga: '#E0619A', pele: '#8E4E30', perna: '#8E4E30', pe: 'sandalia', larg: 54 },
    saci: { pele: '#6B4231', perna: '#6B4231', pe: 'descalco2', pernas: 1 }, curupira: { pele: '#B5673A', perna: '#B5673A', pe: 'descalco', virado: true, larg: 54 },
    iara: { manga: '#F08DB4', pele: '#C0703C', perna: '#25B7B4', pe: 'cauda', pernas: 0, base: -3 }, boitata: { pele: '#E8792B', perna: '#E8792B', pe: 'rabo', pernas: 0, base: 2, larg: 56 },
    mula: { pele: '#5A3823', mao: '#2C2320', perna: '#5A3823', pe: 'casco' }, boto: { manga: '#EFE9DD', pele: '#EE8FB0', perna: '#EFE9DD', pe: 'sapato' },
    lobisomem: { manga: '#B5312A', pele: '#8A82A6', perna: '#4A4666', pe: 'pata' }, mandacaru: { pele: '#6FA024', perna: '#5C8A1E', pe: 'bota' },
    cuca: { manga: '#7E3FA0', pele: '#7DA32E', perna: '#7DA32E', pe: 'garra', larg: 56 }, mapinguari: { pele: '#A9552C', perna: '#A9552C', pe: 'garra2', escPe: 1.2, larg: 60 },
  };
  const TB = { x: -40, y: -66, w: 80, h: 70 }; // quadro do tronco
  /* Calçado: peça, largura, distância do calcanhar ao tornozelo */
  const PES = { chuteira: [33, 11], chuteira2: [33, 11], bota: [32, 12], sandalia: [33, 11], descalco: [33, 11], descalco2: [33, 11], sapato: [33, 12], casco: [29, 12], pata: [34, 12], garra: [34, 12], garra2: [35, 13], mola: [29, 12], alpercata: [34, 12], depato: [48, 10] };

  /* Ficha do corpo de qualquer pessoa: de time usa o uniforme, do folclore a tabela */
  function corpo(id, itens, fora) {
    const t = PJ.CHAR[id].time && PJ.TIME[PJ.CHAR[id].time], eq = (itens || []).find((i) => PES[i] || i === 'chuteira'); let k;
    if (t) { const f = t.uni.fora, u = fora ? { t: 'liso', c: [f[0]], gola: f[1], manga: f[0], punho: f[1], calcao: f[2], meiao: f[3], chuteira: t.uni.chuteira } : t.uni; k = { uni: u, time: t, pele: D.PELE[id] || '#B9764A', manga: u.manga, punho: u.punho, perna: u.meiao, pernas: 2, pe: u.chuteira === 'preta' ? 'chuteira2' : 'chuteira', camisa: PJ.CHAR[id].camisa }; }
    else k = Object.assign({ pernas: 2 }, FOLC[id]);
    if (eq && k.pernas) { k.pe = eq; k.virado = false; k.escPe = 1; } return k;
  }
  /* As duas camisas se confundem? Aí quem está à direita joga com a segunda */
  function choca(a, b) {
    const cor = (id) => { const t = PJ.CHAR[id].time && PJ.TIME[PJ.CHAR[id].time]; if (!t) return null; const c = 'vhm'.includes(t.uni.t[0]) && t.uni.t !== 'mangas' ? t.uni.c : [t.uni.c[0]], v = c.map((q) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16))); return [0, 1, 2].map((i) => v.reduce((x, q) => x + q[i], 0) / v.length); };
    const x = cor(a), y = cor(b); return !!(x && y) && Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 85;
  }

  /* Camisa: ombro redondo, peito cheio, cintura mais fina e barra solta por cima do calção */
  const TRONCO = (c) => { c.beginPath(); c.moveTo(-10, -60); c.bezierCurveTo(-20, -59, -26.5, -53, -26, -44); c.bezierCurveTo(-25.6, -37, -22.6, -32, -23.2, -22.5); c.bezierCurveTo(-12, -17, 12, -17, 23.6, -22.5); c.bezierCurveTo(23, -32, 26, -37, 26.4, -44); c.bezierCurveTo(27, -53, 20, -59, 11, -60); c.quadraticCurveTo(0, -55, -10, -60); c.closePath(); };
  /* Quadril do calção; cada perna do calção é desenhada junto com a perna (ver calca) */
  const QUADRIL = (c) => { c.beginPath(); c.moveTo(-21.5, -28); c.lineTo(21.5, -28); c.lineTo(20.5, -17); c.quadraticCurveTo(10, -13.5, 0, -14); c.quadraticCurveTo(-10, -13.5, -20.5, -17); c.closePath(); };
  /* Luz e sombra de um volume já pintado (usa o recorte atual) */
  function volume(c, x0, y0, x1, y1) {
    const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(0.36, 'rgba(255,255,255,0)'); g.addColorStop(0.58, 'rgba(8,12,40,0)'); g.addColorStop(1, 'rgba(8,12,40,.5)'); c.fillStyle = g; c.fillRect(TB.x, TB.y, TB.w, TB.h);
  }
  /* Tecido em corpo redondo: beiradas fogem para a sombra, luz no peito, dobras e luz de recorte */
  function tecido(c) {
    let g = c.createLinearGradient(-26, 0, 27, 0); for (const [p, q] of [[0, 'rgba(8,12,40,.5)'], [0.14, 'rgba(8,12,40,.14)'], [0.3, 'rgba(255,255,255,.1)'], [0.46, 'rgba(255,255,255,.06)'], [0.7, 'rgba(8,12,40,.1)'], [1, 'rgba(8,12,40,.6)']]) g.addColorStop(p, q); c.fillStyle = g; c.fillRect(TB.x, TB.y, TB.w, TB.h);
    g = c.createRadialGradient(-10, -42, 0, -10, -42, 19); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(TB.x, TB.y, TB.w, TB.h);
    c.lineCap = 'round'; for (const [x0, y0, mx, my, x1, y1] of [[-24, -34, -17, -30, -12, -31], [-22, -27, -14, -22.5, -5, -24], [24, -35, 18, -30, 12, -32], [23, -27, 15, -22.5, 8, -24]]) for (const [d, q, w] of [[0, 'rgba(8,12,40,.22)', 1.5], [1.3, 'rgba(255,255,255,.16)', 1]]) { c.strokeStyle = q; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0 + d); c.quadraticCurveTo(mx, my + d, x1, y1 + d); c.stroke(); }
  }
  function uniforme(c, k, esq) {
    const u = k.uni, C = u.c;
    c.save(); QUADRIL(c); c.clip(); c.fillStyle = u.calcao; c.fillRect(TB.x, TB.y, TB.w, TB.h); volume(c, -20, -30, 20, -10); let g = c.createLinearGradient(0, -22, 0, -15); g.addColorStop(0, 'rgba(8,12,40,.55)'); g.addColorStop(1, 'rgba(8,12,40,0)'); c.fillStyle = g; c.fillRect(-30, -22, 60, 10); c.restore(); // sombra da barra da camisa
    c.save(); TRONCO(c); c.clip(); c.fillStyle = C[0]; c.fillRect(TB.x, TB.y, TB.w, TB.h);
    // as listras fecham perto das beiradas, como num cilindro
    if (u.t === 'v') { const n = C.length === 3 ? [0, 1, 2] : [0, 1], N = C.length === 3 ? 11 : 7, X = (q) => 27 * Math.sin(((q / N) * 2 - 1) * 1.4) / Math.sin(1.4); for (let i = 0; i < N; i++) { const a = X(i), b = X(i + 1) + 0.3; c.fillStyle = C[n[i % n.length]]; c.beginPath(); c.moveTo(a, -62); c.quadraticCurveTo(a * 1.02, -44, a * 0.88, -14); c.lineTo(b * 0.88, -14); c.quadraticCurveTo(b * 1.02, -44, b, -62); c.fill(); } }
    else if (u.t === 'h') for (let i = 0, y = -62; y < -14; i++, y += 7.2) { c.fillStyle = C[i % 2]; c.beginPath(); c.moveTo(-28, y - 1); c.quadraticCurveTo(0, y + 6, 28, y - 1); c.lineTo(28, y + 6.5); c.quadraticCurveTo(0, y + 13.5, -28, y + 6.5); c.fill(); }
    else if (u.t === 'peito') [[-41, 5, 1], [-35.8, 5, 2]].forEach(([y, h, q]) => { c.fillStyle = C[q]; c.beginPath(); c.moveTo(-28, y - 1); c.quadraticCurveTo(0, y + 6, 28, y - 1); c.lineTo(28, y + h - 1); c.quadraticCurveTo(0, y + h + 6, -28, y + h - 1); c.fill(); });
    else if (u.t === 'faixa') for (const [w, q] of [[16, 2], [12, 1]]) { c.fillStyle = C[q]; c.beginPath(); c.moveTo(-17 - w / 2, -60); c.lineTo(-17 + w / 2 + 3, -60); c.quadraticCurveTo(6 + w / 2, -38, 20 + w / 2, -14); c.lineTo(17 - w / 2, -14); c.quadraticCurveTo(2 - w / 2, -36, -17 - w / 2, -60); c.fill(); }
    else if (u.t === 'meio') { c.fillStyle = C[1]; c.beginPath(); c.moveTo(1, -62); c.quadraticCurveTo(4, -40, 1, -14); c.lineTo(30, -14); c.lineTo(30, -62); c.fill(); }
    else if (u.t === 'mangas') { c.fillStyle = C[1]; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 15, -62); c.quadraticCurveTo(s * 20, -40, s * 18.5, -14); c.lineTo(s * 29, -14); c.lineTo(s * 29, -62); c.fill(); } }
    c.fillStyle = u.gola; c.beginPath(); c.moveTo(-14, -62); c.quadraticCurveTo(0, -46, 15, -62); c.lineTo(12, -64); c.quadraticCurveTo(0, -53, -11, -64); c.fill();
    c.strokeStyle = u.punho; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-24, -22.6); c.bezierCurveTo(-12, -17.2, 12, -17.2, 24, -22.6); c.stroke(); // barra da camisa
    tecido(c);
    const certo = (x, y, f) => { c.save(); c.translate(x, y); if (esq) c.scale(-1, 1); f(); c.restore(); }; // quem olha para a esquerda é desenhado espelhado: número e escudo vão ao contrário para sair certos
    if (k.camisa) certo(-7, -30.5, () => { c.font = `900 condensed 15px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 2.8; c.strokeStyle = C[0]; c.strokeText(k.camisa, 0, 0); c.fillStyle = clara(C[0]) ? NOITE : '#FFFFFF'; c.fillText(k.camisa, 0, 0); });
    certo(12, -36, () => pintaEscudo(c, k.time.id, 0, 0, 12));
    g = c.createLinearGradient(0, -52, 0, -36); g.addColorStop(0, 'rgba(8,12,40,.6)'); g.addColorStop(1, 'rgba(8,12,40,0)'); c.fillStyle = g; c.fillRect(TB.x, -66, TB.w, 32); c.restore(); // sombra do queixo
  }
  /* Uma perna do calção: cone de pano que acompanha a coxa e abre na barra */
  function calca(c, x0, y0, x1, y1, s, cor, friso) {
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), r0 = 9 * s, r1 = 9.8 * s; c.save(); c.translate(x0, y0); c.rotate(a);
    const forma = () => { c.beginPath(); c.moveTo(0, -r0); c.lineTo(L, -r1); c.quadraticCurveTo(L + 3.4 * s, 0, L, r1); c.lineTo(0, r0); c.arc(0, 0, r0, Math.PI / 2, -Math.PI / 2); c.closePath(); };
    forma(); c.fillStyle = cor; c.fill(); c.save(); c.clip(); c.strokeStyle = friso; c.lineWidth = 2.6 * s; c.beginPath(); c.moveTo(L - 1.2 * s, -r1); c.quadraticCurveTo(L + 2.2 * s, 0, L - 1.2 * s, r1); c.stroke();
    const cima = Math.cos(a) >= -0.05 && a < 1.2 ? -1 : 1, g = c.createLinearGradient(0, cima * r1, 0, -cima * r1); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(8,12,40,.08)'); g.addColorStop(1, 'rgba(8,12,40,.5)'); c.fillStyle = g; c.fillRect(-r0, -r1 * 1.2, L + r0 * 2, r1 * 2.4); c.restore(); c.restore();
  }
  /* Mão fechada: punho, dedos e polegar. a: para onde o braço aponta */
  function mao(c, x, y, r, cor, a, lado) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(1, lado); const som = mix(cor, '#0A1030', 0.45), g = c.createRadialGradient(-r * 0.1, -r * 0.45, r * 0.1, r * 0.1, 0, r * 1.25); g.addColorStop(0, mix(cor, '#FFFFFF', 0.34)); g.addColorStop(0.5, cor); g.addColorStop(1, som);
    c.fillStyle = g; c.beginPath(); c.moveTo(-r * 0.8, -r * 0.62); c.bezierCurveTo(-r * 0.2, -r * 1.08, r * 0.95, -r * 1.05, r * 1.08, -r * 0.3); c.bezierCurveTo(r * 1.2, r * 0.5, r * 0.8, r * 1.02, r * 0.1, r * 0.98); c.bezierCurveTo(-r * 0.5, r * 0.95, -r * 0.8, r * 0.8, -r * 0.8, r * 0.6); c.closePath(); c.fill();
    c.lineCap = 'round'; c.strokeStyle = rgba(som, 0.75); c.lineWidth = r * 0.13; for (const v of [-0.38, 0.06, 0.5]) { c.beginPath(); c.moveTo(r * 0.5, r * v); c.lineTo(r * 1.02, r * (v * 0.95)); c.stroke(); }
    c.strokeStyle = som; c.lineWidth = r * 0.66; c.beginPath(); c.moveTo(-r * 0.25, -r * 0.5); c.lineTo(r * 0.36, -r * 0.72); c.stroke(); c.strokeStyle = mix(cor, '#FFFFFF', 0.16); c.lineWidth = r * 0.5; c.stroke(); c.restore();
  }
  /* Chuteira de cano baixo, com a cor do time na sola, na faixa e no calcanhar */
  function chuteira(c, k) {
    const preta = k.uni.chuteira === 'preta', base = preta ? '#20232E' : '#F5F7FC', viva = k.time.cor.concat(k.uni.meiao).map((q) => { const v = [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16)); return [q, Math.max(...v) - Math.min(...v)]; }).sort((x, y) => y[1] - x[1])[0], cor = viva[1] > 60 ? viva[0] : preta ? '#F5F7FC' : '#2A2F40';
    const forma = () => { c.beginPath(); c.moveTo(-10.4, -5.4); c.bezierCurveTo(-13, -1, -12.6, 3.6, -11, 6.6); c.lineTo(20.5, 6.6); c.bezierCurveTo(25.6, 6.6, 25.8, 1.6, 21, -0.6); c.bezierCurveTo(16, -2.7, 11.6, -3.6, 7, -7.4); c.quadraticCurveTo(-2, -4.2, -10.4, -5.4); c.closePath(); };
    c.save(); c.translate(-0.6, 1); c.scale(0.93, 0.87); c.fillStyle = mix(cor, '#0A1030', 0.3); for (const x of [-9, -4.4, 7.4, 12.6, 17.8]) { c.beginPath(); c.moveTo(x - 1.9, 7); c.lineTo(x + 1.9, 7); c.lineTo(x + 1.1, 10.4); c.lineTo(x - 1.1, 10.4); c.fill(); } // travas
    let g = c.createLinearGradient(0, 5, 0, 8.6); g.addColorStop(0, mix(cor, '#FFFFFF', 0.35)); g.addColorStop(1, mix(cor, '#0A1030', 0.3)); c.fillStyle = g; c.beginPath(); c.moveTo(-11.8, 5); c.lineTo(23.4, 5); c.quadraticCurveTo(23.6, 8.4, 19.6, 8.4); c.lineTo(-9.4, 8.4); c.quadraticCurveTo(-12, 8, -11.8, 5); c.fill();
    forma(); c.fillStyle = base; c.fill(); c.save(); c.clip();
    c.fillStyle = cor; c.beginPath(); c.moveTo(-14, -8); c.lineTo(-7.6, -8); c.quadraticCurveTo(-9.4, -1, -7.4, 7); c.lineTo(-14, 7); c.fill(); c.beginPath(); c.moveTo(-4.6, 7); c.quadraticCurveTo(1.6, 2.6, 5, -5); c.lineTo(9.2, -4); c.quadraticCurveTo(6.4, 3.4, 1.4, 7); c.fill();
    g = c.createLinearGradient(0, -7, 0, 7); g.addColorStop(0, preta ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.5)'); g.addColorStop(0.42, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(8,12,40,${preta ? 0.55 : 0.4})`); c.fillStyle = g; c.fillRect(-15, -9, 42, 18);
    g = c.createRadialGradient(17, 0.6, 0, 17, 0.6, 6); g.addColorStop(0, `rgba(255,255,255,${preta ? 0.62 : 0.95})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.save(); c.translate(0, 0.3); c.scale(1, 0.5); c.fillStyle = g; c.fillRect(8, -8, 20, 20); c.restore(); c.restore();
    forma(); c.strokeStyle = 'rgba(8,12,40,.45)'; c.lineWidth = 0.9; c.stroke();
    c.lineCap = 'round'; c.strokeStyle = preta ? '#F2F4FA' : cor; c.lineWidth = 1.25; for (const [x, y] of [[8, -6.2], [10.8, -4.4], [13.6, -3.1]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2.4, y + 3.3); c.stroke(); } // cadarço
    c.strokeStyle = mix(base, '#0A1030', 0.5); c.lineWidth = 1.7; c.beginPath(); c.moveTo(-10.2, -5.5); c.quadraticCurveTo(-2, -4.1, 6.8, -7.4); c.stroke(); c.restore();
  }
  /* Tronco pronto, num canvas do tamanho TB x escala. esq: vai ser desenhado espelhado */
  function tronco(id, esc, o) {
    o = o || {}; const k = corpo(id, o.itens, o.fora), s = novoCanvas(TB.w * esc, TB.h * esc), c = s.getContext('2d'); c.setTransform(esc, 0, 0, esc, -TB.x * esc, -TB.y * esc); c.imageSmoothingQuality = 'high';
    if (k.uni) uniforme(c, k, o.esq);
    else { const w = k.larg || 50, p = D.PECAS['c_' + id], h = (w * p[3]) / p[2], b = k.base == null ? -9 : k.base; if (!peca(c, 'c_' + id, -w / 2, b - h, w)) { c.fillStyle = PJ.CHAR[id].papel; TRONCO(c); c.fill(); c.save(); TRONCO(c); c.clip(); volume(c, -24, -56, 25, -14); c.restore(); }
      c.globalCompositeOperation = 'source-atop'; const q = c.createLinearGradient(0, -52, 0, -34); q.addColorStop(0, 'rgba(8,12,40,.55)'); q.addColorStop(1, 'rgba(8,12,40,0)'); c.fillStyle = q; c.fillRect(TB.x, -66, TB.w, 34); c.globalCompositeOperation = 'source-over'; }
    const am = (o.itens || []).find((i) => PJ.ITEM[i] && PJ.ITEM[i].slot === 'amuleto'); if (am) { c.strokeStyle = '#6B4A2A'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-11, -46); c.quadraticCurveTo(2, -30, 14, -46); c.stroke(); pecaEm(c, am, 2, -29, 14); }
    if (o.enc) encanta(s, PJ.CHAR[id].papel); return s;
  }
  /* Calçado num canvas próprio: origem no tornozelo, sola em y = +10 */
  const PB = { x: -20, y: -34, w: 76, h: 50 };
  function pe(id, esc, o) {
    o = o || {}; const k = corpo(id, o.itens, o.fora), n = k.pe, s = novoCanvas(PB.w * esc, PB.h * esc), c = s.getContext('2d'); c.setTransform(esc, 0, 0, esc, -PB.x * esc, -PB.y * esc); c.imageSmoothingQuality = 'high';
    const q = k.escPe || 1; let ok;
    if (k.uni && n.startsWith('chuteira')) { chuteira(c, k); ok = true; } else if (n === 'cauda') ok = peca(c, 'cauda', -19, -26, 50); else if (n === 'rabo') ok = peca(c, 'rabo', -14, -24, 50);
    else { const [w, t] = PES[n], p = D.PECAS[n], h = (w * p[3]) / p[2]; c.scale(q * (k.virado ? -1 : 1), q); ok = peca(c, n, -t, 10 / q - h, w); }
    if (!ok) { c.fillStyle = k.perna; c.beginPath(); c.ellipse(5, 4, 15, 7, 0, 0, TAU); c.fill(); }
    if (o.enc) encanta(s, PJ.CHAR[id].papel); return s;
  }

  /* Membro cilíndrico: três passadas de traço dão o volume sem gradiente */
  function tubo(c, x0, y0, x1, y1, w, cor, dobra, reta) {
    const mx = (x0 + x1) / 2 + (dobra || 0), my = (y0 + y1) / 2, dx = y1 - y0, dy = x0 - x1, n = Math.hypot(dx, dy) || 1, s = (dx / n) * -0.7 + (dy / n) * -0.7 > 0 ? 1 : -1, nx = (dx / n) * s, ny = (dy / n) * s;
    const risca = (k, d, q) => { c.strokeStyle = q; c.lineWidth = w * k; c.beginPath(); c.moveTo(x0 + nx * w * d, y0 + ny * w * d); c.quadraticCurveTo(mx + nx * w * d, my + ny * w * d, x1 + nx * w * d, y1 + ny * w * d); c.stroke(); };
    c.lineCap = reta ? 'butt' : 'round'; risca(1, 0, mix(cor, '#0A1030', 0.42)); risca(0.74, 0.1, cor); risca(0.24, 0.22, mix(cor, '#FFFFFF', 0.3));
  }
  /* Esfera pequena (mão) */
  function bolinha(c, x, y, r, cor) { const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05); g.addColorStop(0, mix(cor, '#FFFFFF', 0.38)); g.addColorStop(0.5, cor); g.addColorStop(1, mix(cor, '#0A1030', 0.45)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }

  /* ------------------------------------------------------------------ bola ----
   * O desenho dos gomos é a projeção de um icosaedro truncado; ele gira por
   * baixo de uma luz que fica parada, como numa bola de verdade. */
  const ICO = (() => { const f = (1 + Math.sqrt(5)) / 2, v = []; for (const a of [-1, 1]) for (const b of [-f, f]) v.push([0, a, b], [a, b, 0], [b, 0, a]); const n = Math.hypot(1, f), g = 0.36, h = 0.23, R = v.map((p) => p.map((q) => q / n)); return R.map(([x, y, z]) => { const y1 = y * Math.cos(g) - z * Math.sin(g), z1 = y * Math.sin(g) + z * Math.cos(g); return [x * Math.cos(h) + z1 * Math.sin(h), y1, -x * Math.sin(h) + z1 * Math.cos(h)]; }); })();
  function gomos(tam) {
    const s = novoCanvas(tam, tam), c = s.getContext('2d'), R = tam / 2, un = (p) => { const n = Math.hypot(...p); return p.map((v) => v / n); }, L = 1.0515;
    c.translate(R, R); c.beginPath(); c.arc(0, 0, R - 0.5, 0, TAU); c.clip(); c.fillStyle = '#FBFCFF'; c.fillRect(-R, -R, tam, tam); c.lineJoin = 'round';
    const viz = ICO.map((a) => ICO.filter((b) => b !== a && Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - L) < 0.02)), P = (p) => [p[0] * R, p[1] * R];
    c.strokeStyle = 'rgba(70,78,104,.75)'; c.lineWidth = tam * 0.014;
    ICO.forEach((a, i) => viz[i].forEach((b) => { const p = un([0, 1, 2].map((k) => a[k] * 2 + b[k])), q = un([0, 1, 2].map((k) => a[k] + b[k] * 2)); if (p[2] < -0.05 && q[2] < -0.05) return; c.beginPath(); for (let t = 0; t <= 6; t++) { const [x, y] = P(un([0, 1, 2].map((k) => lerp(p[k], q[k], t / 6)))); c[t ? 'lineTo' : 'moveTo'](x, y); } c.stroke(); }));
    c.fillStyle = '#1B1F30'; ICO.forEach((a, i) => { if (a[2] < -0.42) return; const e = Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], u = un([a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]]), w = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]], pts = viz[i].map((b) => un([0, 1, 2].map((k) => a[k] * 2 + b[k]))).sort((p, q) => Math.atan2(p[0] * w[0] + p[1] * w[1] + p[2] * w[2], p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) - Math.atan2(q[0] * w[0] + q[1] * w[1] + q[2] * w[2], q[0] * u[0] + q[1] * u[1] + q[2] * u[2]));
      c.beginPath(); pts.forEach((p, j) => { const q = pts[(j + 1) % pts.length]; for (let t = 0; t < 5; t++) { const m = un([0, 1, 2].map((k) => lerp(p[k], q[k], t / 5))), z = m[2] < 0 ? 1 / Math.hypot(m[0], m[1]) : 1; c[j || t ? 'lineTo' : 'moveTo'](m[0] * R * z, m[1] * R * z); } }); c.closePath(); c.fill(); });
    return s;
  }
  function luzDaBola(tam) {
    const s = novoCanvas(tam, tam), c = s.getContext('2d'), R = tam / 2; c.translate(R, R); c.beginPath(); c.arc(0, 0, R - 0.5, 0, TAU); c.clip();
    let g = c.createRadialGradient(-R * 0.34, -R * 0.42, R * 0.2, -R * 0.12, -R * 0.14, R * 1.16); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(20,28,70,.1)'); g.addColorStop(0.82, 'rgba(12,18,54,.46)'); g.addColorStop(1, 'rgba(8,12,40,.78)'); c.fillStyle = g; c.fillRect(-R, -R, tam, tam);
    g = c.createRadialGradient(R * 0.2, R * 1.02, 0, R * 0.2, R * 1.02, R * 0.8); g.addColorStop(0, 'rgba(120,210,90,.32)'); g.addColorStop(1, 'rgba(120,210,90,0)'); c.fillStyle = g; c.fillRect(-R, -R, tam, tam); // reflexo da grama
    g = c.createRadialGradient(-R * 0.36, -R * 0.46, 0, -R * 0.36, -R * 0.46, R * 0.44); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.4, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-R, -R, tam, tam);
    return s;
  }
  let bG = null, bL = null;
  function pintaBola(c, x, y, r, rot) { if (!bG) { bG = gomos(160); bL = luzDaBola(160); } c.save(); c.translate(x, y); c.save(); c.rotate(rot); c.drawImage(bG, -r, -r, r * 2, r * 2); c.restore(); c.drawImage(bL, -r, -r, r * 2, r * 2); c.restore(); }

  /* ------------------------------------------------------- letra dos letreiros ----
   * Condensada, inclinada e lisa, com uma sombra curta só para se ler sobre a torcida. */
  function titulo(txt, tam, esc, o) {
    o = o || {}; txt = txt.replace(/ /g, ' \u200A'); const fonte = `italic 900 condensed ${tam}px ${LETRA}`, med = novoCanvas(4, 4).getContext('2d'); med.font = fonte;
    const s = novoCanvas((med.measureText(txt).width + tam * 0.4) * esc, tam * 1.3 * esc), c = s.getContext('2d'); c.scale(esc, esc); c.font = fonte; c.textBaseline = 'alphabetic';
    if (!o.liso) { c.shadowColor = 'rgba(6,7,11,.8)'; c.shadowBlur = tam * 0.16 * esc; c.shadowOffsetY = tam * 0.03 * esc; } c.fillStyle = o.cor || '#FFFFFF'; c.fillText(txt, tam * 0.2, tam * 1.0); return s;
  }

  /* ------------------------------------------------------- letra em relevo, do logotipo ----
   * Mesma assinatura de Wood.carimbo: devolve um canvas com o texto pronto.
   * so: 'contorno' ou 'miolo' faz só uma das camadas, para juntar letras soltas. */
  function letra(txt, tam, esc, o) {
    o = o || {}; const med = novoCanvas(4, 4).getContext('2d'), fonte = `900 ${tam}px ${LOGO}`, vao = tam * 0.055; med.font = fonte;
    const L = [...txt].map((q) => ({ q, w: med.measureText(q).width })); let x = tam * 0.28; for (const l of L) { l.x = x; x += l.w + vao; } // o contorno grosso pede letras um pouco mais soltas
    const w = x - vao + tam * 0.28, h = tam * 1.5, s = novoCanvas(w * esc, h * esc), c = s.getContext('2d'), cor = /^#[0-9a-f]{6}$/i.test(o.cor || '') ? o.cor : '#FFFFFF', y = tam * 1.04, fundo = Math.max(2, tam * (o.fundo || 0.11)), poe = (f, dy) => { for (const l of L) c[f](l.q, l.x, y + dy); };
    c.scale(esc, esc); c.font = fonte; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    const passo = Math.max(tam * 0.011, 1.1 / esc);
    if (o.so !== 'miolo') {
      c.strokeStyle = NOITE; c.fillStyle = NOITE; c.lineWidth = tam * 0.21; c.shadowColor = 'rgba(4,8,28,.55)'; c.shadowBlur = tam * 0.12 * esc; c.shadowOffsetY = tam * 0.05 * esc; poe('strokeText', fundo); c.shadowColor = 'transparent';
      for (let k = fundo; k > 0; k -= passo) poe('strokeText', k); poe('strokeText', 0);
    }
    if (o.so === 'contorno') return s;
    const lado = mix(cor, '#101A4A', 0.52); c.fillStyle = lado; c.strokeStyle = lado; c.lineWidth = tam * 0.035; for (let k = fundo * 0.9; k > 0; k -= passo) { poe('fillText', k); poe('strokeText', k); }
    const g = c.createLinearGradient(0, y - tam * 0.78, 0, y + tam * 0.04); g.addColorStop(0, mix(cor, '#FFFFFF', 0.72)); g.addColorStop(0.46, mix(cor, '#FFFFFF', 0.2)); g.addColorStop(0.5, cor); g.addColorStop(1, mix(cor, '#1A1240', 0.2)); c.fillStyle = g; c.strokeStyle = g; c.lineWidth = tam * 0.03; poe('strokeText', 0); poe('fillText', 0);
    return s;
  }

  /* ------------------------------------- troca dos desenhos antigos pelos novos --- */
  const ou = (n, novo, velho) => (...a) => (temPeca(typeof n === 'function' ? n(...a) : n) ? novo(...a) : velho(...a));
  const quadro = (w, h, esc, f) => { const s = novoCanvas(w * esc, h * esc), c = s.getContext('2d'); c.scale(esc, esc); c.imageSmoothingQuality = 'high'; f(c); return s; };
  /* mascotes: caixa de 120 x 110 com os pés em y = 92; [largura, base] e a cabeça, para a coroa do 3º estágio */
  const BICHO = { bode: [98, 94, 86, 14], guine: [84, 94, 78, 14], tatu: [104, 94, 88, 40], jegue: [100, 94, 70, 6], vagalume: [94, 84, 82, 20], beijaflor: [106, 86, 66, 24] };
  const icones = Po.icone, V = { pet: Cr.pet, bola: Cr.bola, morcego: Cr.morcego, fatuo: Cr.fatuo, taca: Cr.taca, conto: Cr.conto };
  Object.assign(Cr, {
    pet: ou((id) => id, (id, n, esc) => quadro(Cr.BX.w, Cr.BX.h, esc, (c) => { const [w, b, hx, hy] = BICHO[id], p = D.PECAS[id], h = (w * p[3]) / p[2]; c.shadowColor = 'rgba(8,12,34,.45)'; c.shadowBlur = 3 * esc; peca(c, id, 60 - w / 2, b - h, w); c.shadowColor = 'transparent'; if (n === 1) { bolinha(c, 60, b - h * 0.44, 8.5, '#F2B632'); c.fillStyle = '#FFFFFF'; const e = Po.estrela(60, b - h * 0.44, 5); c.fill(e.path); } if (n > 1) pecaEm(c, 'coroa', hx, hy, 30); }), V.pet),
    bola: (esc) => quadro(60, 60, esc, (c) => pintaBola(c, 30, 30, 26, 0.4)),
    morcego: ou('morcego1', (q, esc) => quadro(100, 70, esc, (c) => pecaEm(c, q ? 'morcego1' : 'morcego0', 50, 35, 94)), V.morcego),
    fatuo: ou('fatuo', (esc) => quadro(80, 100, esc, (c) => pecaEm(c, 'fatuo', 40, 50, 96)), V.fatuo),
    taca: ou('taca', (esc, cor) => quadro(120, 140, esc, (c) => pecaEm(c, cor === 'prata' ? 'taca2' : 'taca', 60, 70, 134)), V.taca),
    conto: ou('conto', (esc) => quadro(48, 48, esc, (c) => pecaEm(c, 'conto', 24, 24, 44)), V.conto),
  });
  const PECA_ITEM = { chuteira: 'chuteira2' };
  Po.icone = ou((id) => PECA_ITEM[id] || id, (id, esc) => quadro(110, 110, esc, (c) => pecaEm(c, PECA_ITEM[id] || id, 55, 55, 98)), icones);
  Po.cabeca = cabeca; Wd.carimbo = letra;

  PJ.Arte = { titulo, inicio, garante, pronto, nitido, temos, campo, peca, pecaEm, escudo, pintaEscudo, pintaCabeca, cabeca, caixa, corpo, choca, tronco, pe, TB, PB, tubo, calca, mao, bolinha, pintaBola, letra, encanta, macio, rgba, clara, NOITE, LETRA };
})(globalThis.PJ);
