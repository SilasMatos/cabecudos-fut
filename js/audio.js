/* ============================================================================
 * Som — música, torcida e efeitos.
 *
 * Música: nove faixas em som/, carregadas só na hora de tocar e sorteadas pelo
 * lugar (menu, estádio, campo do folclore, decisão). Pela internet vão para a
 * memória e dão a volta sem buraco; aberto por dois cliques, <audio> comum, uma
 * faixa passando para a outra. Torcida: gravações reais que moram em
 * js/sons-dados.js, buscado depois do primeiro gesto.
 * Efeitos de bola e a reserva de tudo são sintetizados aqui: se um arquivo
 * faltar, o sequenciador e o coro de ondas tocam no lugar.
 * O navegador só deixa tocar depois de um gesto; `acorda` cuida disso.
 * Origem e licença de cada gravação: som/CREDITOS.md.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp } = PJ.U;
  let ctx = null, mestre, vSom, vAb, vMus, vEfe, vTor, vEco, ruido, torcida = null, relogio = null;
  let volMus = 0.55, volEfe = 0.8, mudo = false;

  function acorda() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return false; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -7; comp.knee.value = 6; comp.ratio.value = 10; comp.attack.value = 0.002; comp.release.value = 0.2; const teto = ctx.createGain(); teto.gain.value = 0.9; comp.connect(teto); teto.connect(ctx.destination); // o compressor devolve volume sozinho: o teto evita estouro
    mestre = ctx.createGain(); mestre.connect(comp);
    vSom = ctx.createGain(); vAb = ctx.createGain(); vMus = ctx.createGain(); vMus.gain.value = 0; vEfe = ctx.createGain(); vTor = ctx.createGain(); for (const g of [vAb, vEfe, vTor]) g.connect(mestre); vMus.connect(vSom); vSom.connect(vAb);
    ruido = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 3.7), ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    fazEco(); volumes(); setInterval(batida, 100); buscaSons(); if (pedida) musica(pedida);
    return true;
  }
  function volumes(m, e, q) {
    if (m != null) volMus = m; if (e != null) volEfe = e; if (q != null) mudo = q;
    if (!ctx) return; const t = ctx.currentTime;
    mestre.gain.setTargetAtTime(mudo ? 0 : 1, t, 0.02); vSom.gain.setTargetAtTime(volMus * 0.5, t, 0.05); vEfe.gain.setTargetAtTime(volEfe, t, 0.02); vTor.gain.setTargetAtTime(volEfe * 0.6, t, 0.05);
  }

  /* --------------------------------------------------------------- tijolos --- */
  const env = (g, t, a, pico, d, fim) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pico, t + a); g.gain.exponentialRampToValueAtTime(fim || 0.0008, t + a + d); };
  function tom(o) { // oscilador com queda de altura
    const t = o.t || ctx.currentTime, s = ctx.createOscillator(), g = ctx.createGain(); s.type = o.tipo || 'sine';
    s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + (o.td || o.d)); if (o.det) s.detune.value = o.det;
    env(g, t, o.a || 0.002, o.v || 0.3, o.d); s.connect(g); let u = g; if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; g.connect(f); u = f; }
    u.connect(o.saida || vEfe); s.start(t); s.stop(t + (o.a || 0.002) + o.d + 0.05);
  }
  function sopro(o) { // ruído filtrado
    const t = o.t || ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; s.loop = true;
    f.type = o.tipo || 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d); f.Q.value = o.q || 1;
    env(g, t, o.a || 0.002, o.v || 0.3, o.d); s.connect(f); f.connect(g); g.connect(o.saida || vEfe); s.start(t, Math.random()); s.stop(t + (o.a || 0.002) + o.d + 0.05);
  }
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* Sanfona: duas palhetas quase afinadas */
  function sanfona(m, t, d, v, saida) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2300; f.Q.value = 0.6;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.018); g.gain.setValueAtTime(v * 0.85, t + Math.max(0.02, d - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.03);
    for (const [k, det, q, tp] of [[1, -7, 0.5, 'sawtooth'], [1, 8, 0.45, 'sawtooth'], [2, 3, 0.16, 'square']]) { const s = ctx.createOscillator(), w = ctx.createGain(); s.type = tp; s.frequency.value = hz(m) * k; s.detune.value = det; w.gain.value = q; s.connect(w); w.connect(f); s.start(t); s.stop(t + d + 0.06); }
    f.connect(g); g.connect(saida || vMus);
  }
  /* Metais da arquibancada: o som abre depois que o ar entra */
  function corneta(m, t, d, v, saida) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(3000, t + 0.045); f.frequency.linearRampToValueAtTime(1700, t + Math.max(0.06, d));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.022); g.gain.setValueAtTime(v * 0.8, t + Math.max(0.03, d - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.05);
    for (const [k, det, q] of [[1, -5, 0.5], [1, 6, 0.45], [0.5, 0, 0.2]]) { const s = ctx.createOscillator(), w = ctx.createGain(); s.type = 'sawtooth'; s.frequency.value = hz(m) * k; s.detune.value = det; w.gain.value = q; s.connect(w); w.connect(f); s.start(t); s.stop(t + d + 0.08); }
    f.connect(g); g.connect(saida || vMus);
  }
  /* Apito de juiz: dois tons colados que tremem por causa da bolinha, mais o sopro */
  function silvo(t, d, v) {
    const g = ctx.createGain(), am = ctx.createGain(), bola = ctx.createOscillator(), treme = ctx.createGain(), pica = ctx.createGain(), fim = t + d + 0.06; bola.frequency.value = 37; treme.gain.value = 75; pica.gain.value = 0.3; am.gain.value = 0.7;
    bola.connect(treme); bola.connect(pica); pica.connect(am.gain); bola.start(t); bola.stop(fim); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.014); g.gain.setValueAtTime(v, t + d); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.045);
    for (const [f, k] of [[2780, 1], [2925, 0.7], [5620, 0.1]]) { const s = ctx.createOscillator(), w = ctx.createGain(); s.frequency.setValueAtTime(f * 0.93, t); s.frequency.linearRampToValueAtTime(f, t + 0.03); treme.connect(s.frequency); w.gain.value = k; s.connect(w); w.connect(am); s.start(t); s.stop(fim); }
    am.connect(g); g.connect(vEfe); sopro({ t, f: 3100, q: 4, d: d + 0.04, v: v * 0.6, a: 0.01 });
  }
  /* Muita gente gritando junta: vozes desafinadas passando pela mesma boca.
   * boca: [[frequência, aperto, força]…] diz a vogal; cai: para onde o tom vai no fim */
  function coro(o) {
    const t = o.t || ctx.currentTime, g = ctx.createGain(), fim = t + o.d; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v, t + o.a); g.gain.setValueAtTime(o.v, t + Math.max(o.a, o.d * 0.4)); g.gain.exponentialRampToValueAtTime(0.0008, fim);
    const boca = o.boca.map(([f, q, k]) => { const b = ctx.createBiquadFilter(), w = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; w.gain.value = k; b.connect(w); w.connect(g); return b; });
    for (let i = 0; i < (o.n || 10); i++) { const s = ctx.createOscillator(), f = o.f * (0.74 + Math.random() * 0.8), q = Math.random() * 0.09; s.type = 'sawtooth'; s.frequency.setValueAtTime(f * 0.88, t + q); s.frequency.linearRampToValueAtTime(f * 1.05, t + q + o.d * 0.2); s.frequency.linearRampToValueAtTime(f * (o.cai || 0.94), fim); for (const b of boca) s.connect(b); s.start(t + q); s.stop(fim + 0.05); }
    g.connect(o.saida || vTor);
  }
  const O = [[500, 4, 1], [860, 5, 0.7], [2500, 3, 0.16]], U = [[330, 5, 1], [720, 6, 0.4]]; // "ô" de gol e "uh" de quase
  const surdo = (t, v) => { tom({ t, f: 92, f2: 49, td: 0.12, d: 0.36, v: v * 0.95, saida: vMus }); sopro({ t, f: 240, q: 0.8, d: 0.03, v: v * 0.2, saida: vMus }); };
  const caixa = (t, v) => { sopro({ t, tipo: 'highpass', f: 2300, q: 0.7, d: 0.045, v: v * 0.17, saida: vMus }); if (v > 0.6) tom({ t, f: 240, f2: 170, d: 0.05, v: v * 0.1, tipo: 'triangle', saida: vMus }); };
  const tamborim = (t, v) => tom({ t, f: 1180, f2: 960, d: 0.032, v: v * 0.1, tipo: 'triangle', saida: vMus }), agogo = (t, f, v) => { tom({ t, f, d: 0.09, v: v * 0.05, tipo: 'square', lp: 3200, saida: vMus }); tom({ t, f: f * 2.4, d: 0.05, v: v * 0.02, saida: vMus }); };
  const palma = (t, v) => { for (const q of [0, 0.011, 0.023]) sopro({ t: t + q, f: 1350, q: 1.1, d: 0.05, v: v * 0.16, saida: vMus }); };
  const zabumba = (t, v) => { tom({ t, f: 118, f2: 52, td: 0.09, d: 0.26, v: v * 0.95, saida: vMus }); sopro({ t, f: 420, q: 0.8, d: 0.03, v: v * 0.22, saida: vMus }); };
  const bacalhau = (t, v) => { sopro({ t, f: 1900, q: 1.4, d: 0.045, v: v * 0.42, saida: vMus }); tom({ t, f: 330, f2: 250, d: 0.05, v: v * 0.14, tipo: 'triangle', saida: vMus }); };
  const triangulo = (t, aberto, v) => { for (const [f, k] of [[4180, 1], [6720, 0.6], [9150, 0.35]]) tom({ t, f, d: aberto ? 0.2 : 0.03, v: v * k * 0.06, saida: vMus }); };

  /* ----------------------------------------------------------------- música --- */
  // cada compasso (2/4) tem 8 passos; notas: [passo, altura MIDI, duração em passos]
  const N = (s) => s.trim().split(/\s+/).map((x) => x.split(',').map(Number));
  const TEMA = {
    a: [N('0,74,2 2,74,1 3,76,2 5,74,1 6,71,2'), N('0,67,2 2,69,1 3,71,2 5,69,1 6,67,2'), N('0,72,2 2,72,1 3,74,2 5,72,1 6,69,2'), N('0,65,3 3,67,1 4,69,4'),
      N('0,74,2 2,74,1 3,77,2 5,76,1 6,74,2'), N('0,71,2 2,72,1 3,74,2 5,71,1 6,67,2'), N('0,69,2 2,72,1 3,71,2 5,69,1 6,65,2'), N('0,67,6')],
    b: [N('0,76,3 3,76,1 4,79,2 6,76,2'), N('0,74,3 3,72,1 4,76,4'), N('0,74,3 3,74,1 4,77,2 6,74,2'), N('0,71,3 3,69,1 4,71,4'),
      N('0,72,2 2,74,1 3,76,2 5,74,1 6,72,2'), N('0,71,2 2,72,1 3,74,2 5,72,1 6,71,2'), N('0,69,2 2,71,1 3,72,2 5,69,1 6,65,2'), N('0,67,4 4,71,2 6,74,2')],
    f: [N('0,79,1 1,79,1 2,79,1 3,79,1 4,77,1 5,77,1 6,76,2'), N('0,74,1 1,74,1 2,74,1 3,74,1 4,71,2 6,74,2'), N('0,77,1 1,77,1 2,77,1 3,77,1 4,76,1 5,76,1 6,74,2'), N('0,72,2 2,71,1 3,69,2 5,67,3')],
  };
  const ACORDE = { a: 'GGFFGGFG', b: 'CCGGCGFG', f: 'GGFG' }, TON = { G: [43, [59, 62, 65]], F: [41, [57, 60, 65]], C: [48, [60, 64, 67]] };
  /* Tema da arquibancada: "o" e "u" são melodia, "x" é só bateria e palma */
  const TEMA_E = {
    x: [[], [], [], []],
    o: [N('0,67,2 2,71,1 3,74,3 6,71,2'), N('0,76,3 3,74,1 4,71,4'), N('0,72,2 2,71,1 3,72,3 6,76,2'), N('0,74,5 6,69,2'),
      N('0,71,2 2,74,1 3,79,3 6,74,2'), N('0,76,3 3,79,1 4,76,2 6,74,2'), N('0,72,2 2,76,1 3,74,2 5,72,1 6,69,2'), N('0,67,5')],
    u: [N('0,76,4 4,79,4'), N('0,74,6'), N('0,72,4 4,76,4'), N('0,71,6'), N('0,76,3 3,76,1 4,79,2 6,76,2'), N('0,74,3 3,71,1 4,74,4'), N('0,72,2 2,72,1 3,74,2 5,76,1 6,74,2'), N('0,74,4 4,78,2 6,74,2')],
  };
  const ACORDE_E = { x: 'GGGD', o: 'GEADGEDG', u: 'CGAECGAD' }, TON_E = { G: [43, [59, 62, 67]], E: [40, [59, 64, 67]], A: [45, [60, 64, 69]], D: [38, [60, 66, 69]], C: [48, [60, 64, 67]] };
  const TELECO = 'x.x.xx.x.x.xx.x.', AGOGO = 'a.a.gg.a.a.g.g..'; // desenhos de dois compassos
  const ESTILO = { baiao: { tema: TEMA, acorde: ACORDE, ton: TON, forma: ['a', 'a', 'b', 'a', 'f', 'b'] }, estadio: { tema: TEMA_E, acorde: ACORDE_E, ton: TON_E, forma: ['x', 'o', 'o', 'u', 'x', 'o', 'u'] } };
  const jogo = () => { const J = PJ.App && PJ.App.J; return (J && (J.m || (J.rep && J.rep.m))) || null; }, partida = () => { const m = jogo(); return m && m.arena; }, emEstadio = () => { const a = partida(); return !a || !!a.estadio; }; // fora de campo também vale o estádio
  /* Faixas de som/. O laço tem compassos inteiros: dura 240 / bpm × compassos. O
   * arquivo traz sobra igual dos dois lados, então qualquer janela desse tamanho emenda. */
  const FAIXAS = {
    isobel: ['Samba Isobel', 'menu', 95.01, 32, 'USUAN1700071'], leblon: ['Leblon', 'menu', 122, 52, 'USUAN1100866'],
    lagoa: ['Lagoa v2', 'estadio', 130.02, 48, 'USUAN1100865'], merengue: ['Notanico Merengue', 'estadio', 120, 48, 'USUAN1100130'], arranque: ['Exhilarate', 'estadio', 169.98, 64, 'USUAN1300028'], festa: ['Who Likes to Party', 'estadio', 116.99, 40, 'USUAN1200075'],
    riobravo: ['Del Rio Bravo', 'rua', 120, 44, 'USUAN1900031'], cumbia: ['No Frills Cumbia', 'rua', 96, 40, 'USUAN1100892'], decisao: ['Movement Proposition', 'final', 125.96, 40, 'USUAN1100778'],
  };
  const NARede = /^http/.test(location.protocol), COMECO = 0.1, volta = (id) => (240 / FAIXAS[id][2]) * FAIXAS[id][3], falhou = {}, ultima = {}, tocadores = []; // tocadores: a faixa atual e as que ainda estão saindo
  let pedida = null, tocando = null, seq = null, papel = null, atual = null, escolha = null, guardada = null, vez = 0, tenso = false, quente = false, fita = null;
  let ab = 1, abAlvo = 1, abAte = 0; // abaixa a música enquanto a torcida fala mais alto

  const papelDe = (nome) => { if (nome === 'menu') return 'menu'; const a = partida(); return tenso || (a && a.id === 'final') ? 'final' : emEstadio() ? 'estadio' : 'rua'; };
  function sorteia(p) {
    if (escolha && !falhou[escolha]) return escolha; const L = Object.keys(FAIXAS).filter((k) => FAIXAS[k][1] === p && !falhou[k]), M = L.length > 1 ? L.filter((k) => k !== ultima[p]) : L;
    return (ultima[p] = M[Math.floor(Math.random() * M.length)]) || null;
  }
  function busca(id) { // só a última faixa fica na memória: cada uma ocupa uns 30 MB depois de aberta
    if (fita && fita.id === id) return fita.p;
    const p = fetch(`som/${id}.mp3`).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(abreMp3); fita = { id, p }; return p;
  }
  const abreMp3 = (b) => new Promise((ok, ruim) => { ctx.decodeAudioData(b, ok, ruim); });

  function musica(nome) { // 'peleja' | 'menu' | null
    pedida = nome; if (!ctx || tocando === nome) return; tocando = nome;
    if (!nome) { vez++; if (atual && atual.id) guardada = { id: atual.id, papel, pos: posicao(atual) }; sai(atual, 0.35); atual = null; return; }
    if (nome === 'menu') { tenso = quente = false; } poe(papelDe(nome));
  }
  async function poe(p) {
    const eu = ++vez, g = guardada; guardada = null; papel = p; let id = g && g.papel === p && !falhou[g.id] && (!escolha || escolha === g.id) ? g.id : sorteia(p), pos = g && g.id === id ? g.pos : 0;
    if (atual && atual.id === id && id) return;
    while (id) {
      if (!NARede) { entra(porElemento(id, pos)); return; }
      let b = null; try { b = await busca(id); } catch (e) { falhou[id] = true; if (fita && fita.id === id) fita = null; }
      if (eu !== vez) return; if (b) { entra(porMemoria(id, b, pos)); return; } id = sorteia(p); pos = 0;
    }
    entra({ seq: true }); ligaSeq(p);
  }
  function entra(p) { const passa = atual ? 1.8 : 0.5; sai(atual, passa); atual = p; tocadores.push(p); if (p.g) { const t = ctx.currentTime; p.g.gain.setValueAtTime(0, t); p.g.gain.linearRampToValueAtTime(1, t + passa); } else if (p.el) p.anda = 1 / passa; ritmo(); }
  function sai(p, seg) {
    if (!p) return; const t = ctx.currentTime;
    if (p.g) { p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0, t + seg); p.f.stop(t + seg + 0.05); } else if (p.el) { p.anda = -1 / seg; return; } else { clearInterval(relogio); relogio = null; seq = null; vMus.gain.setTargetAtTime(0, t, seg / 4); }
    tocadores.splice(tocadores.indexOf(p), 1);
  }
  function porMemoria(id, b, pos) { const f = ctx.createBufferSource(), g = ctx.createGain(); f.buffer = b; f.loop = true; f.loopStart = COMECO; f.loopEnd = COMECO + volta(id); f.connect(g); g.connect(vSom); f.start(0, COMECO + pos); return { id, f, g, t0: ctx.currentTime - pos }; }
  function porElemento(id, pos) {
    const el = new Audio(`som/${id}.mp3`), p = { id, el, v: 0, anda: 1 }; el.volume = 0; el.currentTime = COMECO + pos;
    el.onerror = () => { falhou[id] = true; const i = tocadores.indexOf(p); if (i >= 0) tocadores.splice(i, 1); if (atual === p) { atual = null; if (tocando) poe(papel); } };
    el.play().catch(() => {}); return p;
  }
  const posicao = (p) => (p.el ? Math.max(0, p.el.currentTime - COMECO) : p.f ? (ctx.currentTime - p.t0) % volta(p.id) : 0);
  /* <audio> não passa pela mistura: volume, passagem e troca no fim da faixa são feitos aqui */
  function cuidaElementos(dt) {
    ab += (abAlvo - ab) * Math.min(1, dt * (abAlvo < ab ? 9 : 1.2));
    for (let i = tocadores.length - 1; i >= 0; i--) {
      const p = tocadores[i]; if (!p.el) continue; p.v = clamp(p.v + p.anda * dt, 0, 1); p.el.volume = mudo ? 0 : clamp(volMus * 0.5 * ab * p.v, 0, 1);
      if (p.anda < 0 && p.v <= 0) { p.el.onerror = null; p.el.pause(); p.el.removeAttribute('src'); tocadores.splice(i, 1); continue; }
      if (p === atual && p.el.currentTime > COMECO + volta(p.id) - 1.8) { const id = sorteia(papel); if (id) entra(porElemento(id, 0)); }
    }
  }
  function abaixa(v, seg) { const t = ctx.currentTime; abAlvo = v; abAte = t + seg; vAb.gain.cancelScheduledValues(t); vAb.gain.setTargetAtTime(v, t, 0.09); }
  function ligaSeq(p) { // reserva: o sequenciador
    const menu = p === 'menu', bpm = menu ? 92 : 112; seq = { e: ESTILO[p === 'rua' ? 'baiao' : 'estadio'], parte: 0, comp: 0, passo: 0, t: ctx.currentTime + 0.08, bpm, alvo: quente ? 138 : bpm, menor: tenso, menu };
    vMus.gain.cancelScheduledValues(ctx.currentTime); vMus.gain.setTargetAtTime(1, ctx.currentTime, 0.1); clearInterval(relogio); relogio = setInterval(agenda, 30);
  }
  /* Últimos segundos: a faixa corre um pouco mais */
  function ritmo() { const r = quente ? 1.05 : 1; if (atual && atual.f) atual.f.playbackRate.setTargetAtTime(r, ctx.currentTime, 0.4); else if (atual && atual.el) atual.el.playbackRate = r; }
  function clima(o) {
    if (o.bpm) quente = o.bpm > 130; if (o.menor != null) tenso = o.menor; if (!ctx || tocando !== 'peleja') return;
    if (seq) { if (o.bpm) seq.alvo = o.bpm; if (o.menor != null) seq.menor = o.menor; } ritmo(); pulso.prox = 0; pulso.n = 0;
    if (papelDe('peleja') !== papel) poe(papelDe('peleja'));
  }
  /* Para a tela de Ajustes. faixaAtual devolve a escolhida, ou null no sorteio */
  const faixas = () => [{ id: null, nome: 'Sorteio' }, ...Object.keys(FAIXAS).filter((k) => !falhou[k]).map((id) => ({ id, nome: FAIXAS[id][0] }))];
  function faixa(id) { const n = FAIXAS[id] ? id : null; if (n === escolha) return; escolha = n; const S = PJ.Save; if (S && S.d && (S.d.ajustes.faixa || null) !== n) { S.d.ajustes.faixa = n; S.grava(); } if (ctx && tocando) { guardada = null; poe(papelDe(tocando)); } }
  const faixaAtual = () => (escolha ? { id: escolha, nome: FAIXAS[escolha][0] } : null);
  const creditos = () => [...Object.values(FAIXAS).map(([nome, , , , isrc]) => ({ nome, autor: 'Kevin MacLeod (incompetech.com)', licenca: 'CC BY 4.0', url: 'https://incompetech.com/music/royalty-free/index.html?isrc=' + isrc })), { nome: 'Sons de torcida, foguete, bateria e apito', autor: 'gravações do Freesound, lista em som/CREDITOS.md', licenca: 'CC0 1.0', url: 'https://freesound.org/' }];

  function baiao(t, s, dt, p, comp, baixo, tri, mol, menu) {
    const f = menu ? 0.5 : 0.8;
    if (s === 0 || s === 3) zabumba(t, f); if (s === 7 && seq.comp % 2) zabumba(t, f * 0.45); if (s === 6 || (s === 2 && !menu)) bacalhau(t, f * (s === 6 ? 0.8 : 0.4));
    triangulo(t, s % 4 === 2, s % 4 === 2 ? 1 : 0.5);
    if (s === 0) tom({ t, f: hz(baixo), d: dt * 2.6, v: 0.3, tipo: 'triangle', lp: 420, saida: vMus }); if (s === 3) tom({ t, f: hz(baixo + 7), d: dt * 2.4, v: 0.24, tipo: 'triangle', lp: 420, saida: vMus }); if (s === 6) tom({ t, f: hz(baixo), d: dt * 1.8, v: 0.2, tipo: 'triangle', lp: 420, saida: vMus });
    if (s === 2 || s === 6) for (const n of tri) sanfona(mol(n), t, dt * 0.9, 0.035);
    for (const [q, n, d] of comp) if (q === s) sanfona(mol(n), t, dt * d * 0.92, menu ? 0.09 : 0.12);
  }
  /* Surdo no segundo tempo, caixa correndo, tamborim, agogô e palma da torcida */
  function bateria(t, s, dt, p, comp, baixo, tri, mol, menu) {
    const f = menu ? 0.5 : 0.85, k = s + (seq.comp % 2) * 8, so = p === 'x', g = hz(mol(baixo));
    if (s === 4) surdo(t, f); if (s === 0) surdo(t, f * 0.5); if (s === 7 && seq.comp % 2) surdo(t, f * 0.4);
    caixa(t, f * [0.9, 0.35, 0.45, 0.8, 0.4, 0.35, 1, 0.45][s]); if (TELECO[k] === 'x') tamborim(t, f * (so ? 1.2 : 0.8)); if (AGOGO[k] !== '.' && (so || !menu)) agogo(t, AGOGO[k] === 'a' ? 880 : 660, f * (so ? 1.2 : 0.7));
    if (so ? s === 0 || s === 3 || s === 4 : s === 4 && !menu) palma(t, f * (so ? 1.1 : 0.6));
    if (s === 0 || s === 4) tom({ t, f: s ? g * 1.5 : g, d: dt * 2.4, v: 0.26, tipo: 'triangle', lp: 420, saida: vMus }); if (s === 3 || s === 7) tom({ t, f: g, d: dt * 0.9, v: 0.18, tipo: 'triangle', lp: 420, saida: vMus });
    if (!so && (s === 1 || s === 4 || s === 6)) for (const n of tri) corneta(mol(n), t, dt * 0.55, 0.022);
    for (const [q, n, d] of comp) if (q === s) corneta(mol(n), t, dt * d * 0.9, menu ? 0.06 : 0.085);
  }

  function agenda() {
    if (!ctx || ctx.state !== 'running') return;
    if (seq.t < ctx.currentTime - 0.3) seq.t = ctx.currentTime + 0.05; // voltou de outra aba
    while (seq.t < ctx.currentTime + 0.14) {
      seq.bpm += clamp(seq.alvo - seq.bpm, -1.2, 1.2);
      const dt = 60 / seq.bpm / 4, s = seq.passo, E = seq.e, p = E.forma[seq.parte], comp = E.tema[p][seq.comp], menu = seq.menu, t = seq.t + (s % 2 ? dt * (menu ? 0.14 : 0.04) : 0);
      const [baixo, tri] = E.ton[E.acorde[p][seq.comp]], mol = (n) => (seq.menor && (n % 12 === 11 || n % 12 === 4) ? n - 1 : n); // si e mi caem meio tom
      if (volMus > 0 && !mudo) (E === ESTILO.baiao ? baiao : bateria)(t, s, dt, p, comp, baixo, tri, mol, menu);
      seq.t += dt;
      if (++seq.passo === 8) { seq.passo = 0; if (++seq.comp >= E.tema[p].length) { seq.comp = 0; seq.parte = (seq.parte + 1) % E.forma.length; } }
    }
  }

  /* ---------------------------------------------------------------- torcida --- */
  /* B guarda as gravações já abertas. Enquanto não chegam (ou se faltarem), vale o
   * murmúrio de ruído filtrado e o coro sintetizado. */
  const B = {}, LACO = {}, TEMPO = 0.4856, FURA = 0.03, giro = {}; // TEMPO: um tempo da bateria e dos cantos; FURA: silêncio que o mp3 põe na frente
  let vozes = 0, festa = null, puxa = null, ultQuase = -9, donoBola = null; const pulso = { prox: 0, n: 0 };
  function buscaSons() {
    const s = document.createElement('script'); s.src = 'js/sons-dados.js'; s.async = true; s.onerror = () => s.remove();
    s.onload = async () => {
      const D = PJ.SonsDados; if (!D) return; PJ.SonsDados = null; Object.assign(LACO, D.laco);
      await Promise.all(Object.keys(D.mp3).map(async (k) => { try { const x = atob(D.mp3[k]), b = new Uint8Array(x.length); for (let i = 0; i < b.length; i++) b[i] = x.charCodeAt(i); B[k] = await abreMp3(b.buffer); } catch (e) { /* esse som fica com a reserva */ } }));
      s.remove(); if (torcida && !torcida.real) { ligaTorcida(false); ligaTorcida(true); }
    };
    document.head.appendChild(s);
  }
  /* Eco de arquibancada, para apito, corneta, palma e foguete */
  function fazEco() {
    const n = Math.floor(ctx.sampleRate * 1.3), b = ctx.createBuffer(2, n, ctx.sampleRate), c = ctx.createConvolver(), g = ctx.createGain();
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const u = i / n; y += (Math.random() * 2 - 1 - y) * (0.5 - 0.35 * u); d[i] = i < n * 0.03 ? 0 : y * Math.exp(-5.5 * u); } }
    c.buffer = b; vEco = ctx.createGain(); vEco.connect(c); c.connect(g); g.gain.value = 0.7; g.connect(vTor);
  }
  /* Toca uma gravação. o: { t, v, rate, dur, pan, lp, saida, eco, laco }. Devolve a fonte, ou null se não houver */
  function amostra(nome, o) {
    const b = B[nome]; if (!b) return null; if (vozes > 34 && !o.laco) return {}; const t = o.t || ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; if (o.rate) s.playbackRate.value = o.rate; g.gain.value = o.v;
    let u = s; if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; u.connect(f); u = f; } u.connect(g); let fim = g; if (o.pan && ctx.createStereoPanner) { fim = ctx.createStereoPanner(); fim.pan.value = clamp(o.pan, -1, 1); g.connect(fim); }
    fim.connect(o.saida || vTor); if (o.eco && !(torcida && torcida.rua)) { const w = ctx.createGain(); w.gain.value = o.eco; fim.connect(w); w.connect(vEco); }
    if (o.laco) { s.loop = true; s.loopStart = 0.06; s.loopEnd = 0.06 + LACO[nome]; s.start(t, o.laco === 'solto' ? Math.random() * LACO[nome] : 0.18); } else s.start(t, FURA);
    if (o.dur) { g.gain.setValueAtTime(o.v, t + o.dur * 0.75); g.gain.linearRampToValueAtTime(0, t + o.dur); s.stop(t + o.dur + 0.02); }
    vozes++; s.onended = () => { vozes--; }; return s;
  }
  /* Reveza as variações (gol1, gol2…) sem repetir a anterior */
  const VAR = { gol: 3, uh: 3, ruagol: 2 };
  function prox(k) { let i; do i = 1 + Math.floor(Math.random() * VAR[k]); while (i === giro[k]); giro[k] = i; return k === 'ruagol' && i === 1 ? k : k + i; }

  function ligaTorcida(sim) {
    if (!ctx) return; const t = ctx.currentTime;
    if (!sim) { if (!torcida) return; const T = torcida, seg = partida() ? 0.4 : 2.2; torcida = null; T.g.gain.cancelScheduledValues(t); T.g.gain.setValueAtTime(T.g.gain.value, t); T.g.gain.linearRampToValueAtTime(0, t + seg); for (const s of T.s) s.stop(t + seg + 0.05); cala(festa, seg); cala(puxa, seg); festa = puxa = null; abAte = 0; return; } // depois do apito final a festa some devagar
    if (torcida) return; const rua = !emEstadio(), g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.6); g.connect(vTor);
    if (!B.cama || !B.agito || !B.rua) { murmurio(g, rua); return; }
    const T = torcida = { real: true, rua, porte: rua ? 0.55 : 1, g, s: [], cama: ctx.createGain(), agito: ctx.createGain(), mul: 1, volta: 0, v: 0.1, puxa: t + 10 + Math.random() * 6 }; T.cama.gain.value = 0; T.agito.gain.value = 0; T.cama.connect(g); T.agito.connect(g);
    for (const [k, pan, saida] of rua ? [['rua', -0.5, T.cama], ['rua', 0.5, T.cama]] : [['cama', -0.7, T.cama], ['cama', 0.7, T.cama], ['agito', -0.5, T.agito], ['agito', 0.5, T.agito]]) T.s.push(amostra(k, { v: 1, pan, saida, laco: 'solto', rate: 0.98 + Math.random() * 0.04 })); animo(0.1); // o mesmo laço em dois pontos e em velocidades um pouco diferentes: não se percebe a volta
  }
  /* Reserva: dois lados de arquibancada feitos de ruído, cada um respirando no seu ritmo */
  function murmurio(saida, rua) {
    const t = ctx.currentTime, lados = [], s = [];
    for (const [f, q, k, pan, resp] of [[430, 0.6, 1, -0.45, 0.11], [560, 0.55, 0.9, 0.45, 0.17], [1500, 0.8, 0.3, 0, 0.29]]) {
      const r = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), w = ctx.createGain(), vai = ctx.createGain(); r.buffer = ruido; r.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0.0001; o.frequency.value = resp; w.gain.value = 0.28; vai.gain.value = 0.72;
      o.connect(w); w.connect(vai.gain); r.connect(b); b.connect(vai); vai.connect(g); let fim = g; if (pan && ctx.createStereoPanner) { fim = ctx.createStereoPanner(); fim.pan.value = pan; g.connect(fim); } fim.connect(saida); r.start(t, Math.random() * 3); o.start(t); s.push(r, o); lados.push({ f, k, b, g });
    }
    torcida = { s, lados, g: saida, rua, porte: rua ? 0.55 : 1 }; animo(0.1);
  }
  /* v: 0 (bola no meio) a 1 (gol). Últimos segundos e morte súbita já partem de cima */
  function animo(v) {
    const T = torcida; if (!T) return; const t = ctx.currentTime;
    if (!T.real) { for (const l of T.lados) { l.g.gain.setTargetAtTime((0.034 + v * 0.13) * l.k * T.porte, t, 0.25); l.b.frequency.setTargetAtTime(l.f * (0.9 + v * 0.65), t, 0.3); } return; }
    T.v = v; const a = Math.min(1, v + (tenso ? 0.35 : quente ? 0.3 : 0)); if (T.mul < 1 && t > T.volta) T.mul = Math.min(1, T.mul + 0.05);
    T.cama.gain.setTargetAtTime((T.rua ? 0.13 + 0.14 * a : 0.16 + 0.08 * a) * T.mul, t, 0.25); T.agito.gain.setTargetAtTime(0.4 * Math.pow(a, 1.2) * T.mul, t, a > T.v ? 0.18 : 0.3);
  }

  /* Bateria e canto tocando juntos, no mesmo compasso. Devolve o grupo, que `cala` desliga */
  function cantoria(L, t, v) { const g = ctx.createGain(), s = []; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.5); g.connect(vTor); for (const [k, q, pan] of L) { const f = amostra(k, { t, v: q, pan, laco: true, saida: g }); if (f && f.stop) s.push(f); } return { g, s, t }; }
  function cala(q, seg) { if (!q) return; const t = ctx.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setValueAtTime(q.g.gain.value, t); q.g.gain.linearRampToValueAtTime(0, t + seg); for (const s of q.s) s.stop(Math.max(t, q.t) + seg + 0.05); }
  const CANTOS = [[['bateria', 0.55], ['canto', 0.6]], [['bateria', 0.5], ['ole', 0.62]], [['bateria', 0.8]], [['canto', 0.62]]];
  function puxada() { let i; do i = Math.floor(Math.random() * CANTOS.length); while (i === giro.canto); giro.canto = i; const t = ctx.currentTime + 0.05; puxa = cantoria(CANTOS[i], t, 1); puxa.fim = t + TEMPO * (i === 2 ? 16 : 32); puxa.palma = i !== 2; pulso.prox = t; pulso.n = 0; abaixa(0.22, puxa.fim - t); }

  /* Dez vezes por segundo: música em <audio>, volta do volume, cantos e palmas */
  function batida() {
    if (ctx.state !== 'running') return; const t = ctx.currentTime; if (abAlvo < 1 && t > abAte) { abAlvo = 1; vAb.gain.cancelScheduledValues(t); vAb.gain.setTargetAtTime(1, t, 0.8); } cuidaElementos(0.1);
    const T = torcida; if (!T || !T.real) return; const m = jogo(), rola = !!m && m.phase === 'play' && m.rng !== null;
    if (puxa && (t > puxa.fim || quente || tenso)) { cala(puxa, 1.2); puxa = null; T.puxa = t + 14 + Math.random() * 10; }
    if (festa && t > festa.fim) fimFesta();
    if (!puxa && !festa && rola && !T.rua && !quente && !tenso && t > T.puxa) puxada();
    // palma no segundo e no quarto tempo do canto; nos dez segundos finais, palma e bumbo cada vez mais juntos; no gol de ouro, coração
    const canto = festa || (puxa && puxa.palma ? puxa : null), passo = canto ? TEMPO : !rola ? 0 : tenso ? 0.9 : quente ? 0.3 + 0.032 * clamp(m.clock, 0, 10) : 0; if (!passo) return;
    if (pulso.prox < t - 0.3) { pulso.prox = t + 0.05; } while (pulso.prox < t + 0.16) {
      const q = pulso.prox, n = pulso.n++, p = n % 2 ? 'palma2' : 'palma'; pulso.prox += passo;
      if (canto) { if (n % 2) amostra(p, { t: q, v: 0.7, pan: Math.random() - 0.5, eco: 0.4 }); } else if (tenso) { amostra('bumbo', { t: q, v: 0.55 }); amostra('bumbo', { t: q + 0.24, v: 0.35, rate: 0.94 }); } else { amostra(p, { t: q, v: 0.8, eco: 0.4 }); if (n % 2 === 0) amostra('bumbo', { t: q, v: 0.6 }); }
    }
  }

  /* Rojão no ritmo do desenho (festa.js): sobe um terço de segundo e estoura */
  function rojoes(n, dura, v, lp) { const t = ctx.currentTime; for (let i = 0; i < n; i++) { const q = t + (i / n) * Math.max(0.6, dura - 0.7) + Math.random() * 0.12 + 0.33, pan = Math.random() * 1.6 - 0.8, rate = 0.88 + Math.random() * 0.28; if (i % 3 === 0 && !lp) amostra('foguete', { t: Math.max(t, q - 0.7 / rate), v: v * 1.1, pan, rate, eco: 0.4 }); else amostra(i % 3 === 1 ? 'estouro1' : i % 2 ? 'rajada' : 'estouro2', { t: q, v, pan, rate, lp, eco: 0.35 }); } }
  function festaGol(nosso, m) {
    const t = ctx.currentTime, reprise = !!m && m.rng === null, rua = !!m && !m.arena.estadio, dura = PJ.Match.T.gol, grande = !!m && !reprise && (m.sudden || (!m.cfg.semRelogio && m.clock <= 5)), T = torcida;
    if (reprise) { if (nosso) { amostra(rua ? prox('ruagol') : prox('gol'), { v: 0.8 }); amostra('bumbo', { v: 0.6 }); } else amostra(rua ? 'ruauh' : prox('uh'), { v: 0.8 }); return; }
    cala(puxa, 0.12); puxa = null; cala(festa, 0.2); festa = null; if (T) T.puxa = t + 16 + Math.random() * 8; abaixa(nosso ? 0.12 : 0.3, nosso ? 24 : 4);
    if (nosso) {
      amostra('bumbo', { v: 1.1 }); const cor = () => ({ pan: Math.random() - 0.5, rate: 0.97 + Math.random() * 0.06, eco: 0.5 });
      if (rua) { // campo de rua: grito de perto, sanfona e dois rojões
        amostra(prox('ruagol'), { v: 1.35 }); if (grande) amostra(prox('ruagol'), { t: t + 0.3, v: 0.9, pan: 0.4 }); rojoes(grande ? 5 : 2, dura, 0.7); [67, 71, 74, 79, 76, 79].forEach((n, i, L) => sanfona(n, t + 0.25 + i * 0.1, i === L.length - 1 ? 0.6 : 0.09, 0.13, vEfe)); for (let i = 0; i < 6; i++) amostra(i % 2 ? 'palma' : 'palma2', { t: t + 1.1 + i * 0.3, v: 0.7 }); return;
      }
      amostra(prox('gol'), { v: 1.5, rate: 0.98 + Math.random() * 0.04 }); amostra('corneta', Object.assign(cor(), { t: t + 0.5, v: 0.4 })); rojoes(7, dura, 0.95);
      if (grande) { amostra(prox('gol'), { t: t + 0.22, v: 1.1, pan: 0.5 }); amostra(prox('gol'), { t: t + 2.6, v: 1.1, pan: -0.5 }); amostra('buzina', { t: t + 0.9, v: 0.4, eco: 0.4 }); amostra('bumbo', { t: t + 0.45, v: 1 }); setTimeout(() => { if (torcida && ctx.state === 'running') rojoes(6, 2.8, 0.85); }, dura * 1000 - 300); } else if (Math.random() < 0.5) amostra('buzina', { t: t + 1.4, v: 0.3, pan: -0.4, eco: 0.4 });
      const c = t + 1.15; festa = cantoria([['bateria', 0.75], [Math.random() < 0.5 ? 'canto' : 'ole', 0.85]], c, 1); festa.fim = c + 20; pulso.prox = c; pulso.n = 0; return;
    }
    // gol sofrido: a casa murcha e só o cantinho do visitante faz festa, longe
    if (T && T.real) { T.mul = 0.25; T.volta = t + 1.8; animo(T.v); }
    if (rua) { amostra('ruauh', { v: 1.3 }); amostra(prox('ruagol'), { t: t + 0.35, v: 0.3, lp: 1100, pan: 0.7 }); return; }
    amostra(prox('uh'), { v: 1.05, rate: 0.93 }); amostra(prox('uh'), { t: t + 0.25, v: 0.45, rate: 0.86, pan: -0.4 }); amostra(prox('gol'), { t: t + 0.4, v: grande ? 0.45 : 0.24, lp: 1000, pan: 0.8 }); rojoes(2, 2.2, 0.22, 500); if (grande || Math.random() < 0.5) amostra('vaia', { t: t + 1.7, v: 0.5, pan: -0.3 });
  }
  function fimFesta() { if (!festa) { if (abAte > ctx.currentTime + 1.5) abAte = ctx.currentTime + 1; return; } cala(festa, 1.1); festa = null; abAte = ctx.currentTime + 0.4; }
  /* Apito final: quem ganhou canta até a tela mudar */
  function fimDeJogo(m, meu) {
    const v = m && m.result ? m.result.vencedor : -1, t = ctx.currentTime, rua = !!m && !m.arena.estadio; if (v < 0) return;
    if (meu != null && v !== meu) { amostra(rua ? 'ruauh' : 'vaia', { t: t + 0.9, v: 0.8 }); return; }
    abaixa(0.15, 6); amostra(rua ? prox('ruagol') : prox('gol'), { t: t + 0.8, v: 1.2 }); if (rua || festa) return; festa = cantoria([['bateria', 0.75], ['ole', 0.85]], t + 1.2, 1); festa.fim = t + 12; pulso.prox = t + 1.2; pulso.n = 0;
  }
  /* Bola tirada em cima da linha: "uuuh" */
  function defesa(e, m) {
    const antes = donoBola; donoBola = e.side; if (!m || m.rng === null || m.phase !== 'play' || antes == null || antes === e.side || !(e.f > 520)) return;
    if (e.side === 0 ? e.x > 260 : e.x < 1020) return; const t = ctx.currentTime; if (t - ultQuase < 5 || t - (ult.uh || -9) < 3) return; ultQuase = t; toca('uh');
  }

  /* ---------------------------------------------------------------- efeitos --- */
  const S = {
    clique() { tom({ f: 760, f2: 520, d: 0.05, v: 0.16, tipo: 'triangle' }); sopro({ f: 2600, q: 2, d: 0.018, v: 0.1 }); },
    volta() { tom({ f: 460, f2: 300, d: 0.06, v: 0.14, tipo: 'triangle' }); },
    nega() { tom({ f: 170, f2: 120, d: 0.13, v: 0.22, tipo: 'square', lp: 700 }); },
    compra() { for (const [i, f] of [[0, 1320], [1, 1760], [2, 2210]]) tom({ t: ctx.currentTime + i * 0.055, f, d: 0.16, v: 0.13, tipo: 'triangle' }); },
    conquista() { [67, 71, 74, 79].forEach((n, i) => solo()(n, ctx.currentTime + i * 0.1, i === 3 ? 0.5 : 0.1, 0.16, vEfe)); },
    vitoria() { const toque = solo(); [[67, 0], [71, 0.12], [74, 0.24], [76, 0.36], [79, 0.5]].forEach(([n, q], i) => { toque(n, ctx.currentTime + q, i === 4 ? 0.9 : 0.12, 0.16, vEfe); if (i === 4) for (const k of [71, 74]) toque(k, ctx.currentTime + q, 0.9, 0.09, vEfe); }); if (!amostra(prox('gol'), { t: ctx.currentTime + 0.2, v: 0.55 })) coro({ t: ctx.currentTime + 0.45, f: 185, d: 1.7, a: 0.2, v: 0.17, boca: O, saida: vEfe }); },
    derrota() { [[74, 0], [72, 0.2], [69, 0.4], [67, 0.62]].forEach(([n, q], i) => solo()(n - 12, ctx.currentTime + q, i === 3 ? 0.9 : 0.2, 0.17, vEfe)); },
    apito() { if (!amostra('apito', { v: 0.2, dur: 0.32, saida: vEfe, eco: 0.5 })) silvo(ctx.currentTime, 0.2, 0.1); },
    inicio() { if (amostra('apito', { v: 0.22, rate: 0.98, saida: vEfe, eco: 0.6 })) { if (torcida && !torcida.rua) amostra(prox('gol'), { t: ctx.currentTime + 0.1, v: 0.5, dur: 2.6 }); return; } silvo(ctx.currentTime, 0.62, 0.12); coro({ t: ctx.currentTime + 0.12, f: 180, d: 1.3, a: 0.3, v: 0.2, boca: O }); },
    apitao() { if (B.apito) { for (const [q, d] of [[0, 0.26], [0.36, 0.26], [0.72, 0.95]]) amostra('apito', { t: ctx.currentTime + q, v: 0.22, dur: d, rate: d > 0.5 ? 0.9 : 1, saida: vEfe, eco: 0.6 }); return; } for (const [q, d] of [[0, 0.2], [0.34, 0.2], [0.68, 0.95]]) silvo(ctx.currentTime + q, d, 0.12); },
    buzina() { if (amostra('buzina', { v: 0.55, eco: 0.5 })) { amostra(prox('gol'), { v: 0.6, dur: 3 }); return; } for (const [f, k] of [[110, 1], [165, 0.7], [220, 0.5]]) tom({ f, d: 1.2, v: 0.2 * k, tipo: 'sawtooth', lp: 1300, a: 0.05 }); S.uh(); },
    uh() { if (amostra(torcida && torcida.rua ? 'ruauh' : prox('uh'), { v: 1.25, rate: 0.96 + Math.random() * 0.08 })) { abaixa(0.5, 1.2); return; } coro({ f: 165, d: 1, a: 0.16, v: 0.34, cai: 0.72, boca: U }); sopro({ f: 520, f2: 380, q: 0.7, d: 0.8, v: 0.24, a: 0.12, saida: vTor }); },
    chute(f) { const v = clamp(f / 1300, 0.35, 1); tom({ f: 210, f2: 62, td: 0.07, d: 0.15, v: 0.55 * v }); sopro({ f: 1100, f2: 380, q: 0.9, d: 0.06, v: 0.34 * v }); },
    cabeca(f) { const v = clamp(f / 700, 0.2, 1); tom({ f: 520, f2: 330, d: 0.07, v: 0.3 * v, tipo: 'triangle' }); sopro({ f: 1500, q: 2.4, d: 0.025, v: 0.16 * v }); },
    corpo(f) { tom({ f: 170, f2: 90, d: 0.08, v: 0.3 * clamp(f / 600, 0.2, 1) }); },
    quique(f) { const v = clamp(f / 1000, 0.08, 0.8); tom({ f: 150, f2: 88, d: 0.08, v: 0.34 * v }); sopro({ f: 700, q: 1, d: 0.03, v: 0.1 * v }); },
    /* Tubo de aço: os sons parciais não são múltiplos uns dos outros, e cada par bate */
    trave(f) { const v = clamp(f / 800, 0.3, 1); for (const [q, k, d] of [[388, 0.6, 0.5], [1071, 1, 1.05], [2098, 0.6, 0.62], [3470, 0.36, 0.34], [5180, 0.18, 0.18]]) for (const b of [0, 4]) tom({ f: q + b, f2: (q + b) * 0.997, d, v: 0.12 * v * k }); tom({ f: 200, f2: 110, d: 0.06, v: 0.22 * v }); sopro({ f: 4300, q: 1.1, d: 0.022, v: 0.32 * v }); },
    /* Rede: o tranco da bola e o chiado da malha correndo */
    rede(f) { const v = clamp((f || 500) / 900, 0.35, 1); sopro({ f: 5400, f2: 1500, q: 0.8, d: 0.2, v: 0.28 * v, a: 0.006 }); sopro({ t: ctx.currentTime + 0.05, f: 2700, f2: 700, q: 0.7, d: 0.34, v: 0.22 * v, a: 0.02 }); tom({ f: 135, f2: 70, d: 0.1, v: 0.18 * v }); },
    pulo() { tom({ f: 190, f2: 380, d: 0.09, v: 0.1, tipo: 'triangle' }); },
    pouso() { sopro({ f: 260, q: 0.9, d: 0.05, v: 0.12 }); },
    arranque() { sopro({ f: 500, f2: 2600, q: 1.1, d: 0.15, v: 0.2, a: 0.02 }); },
    pernada() { sopro({ f: 900, f2: 1900, q: 1.6, d: 0.07, v: 0.07, a: 0.01 }); },
    canelada() { tom({ f: 260, f2: 74, td: 0.05, d: 0.13, v: 0.42, tipo: 'triangle' }); sopro({ f: 1700, q: 1, d: 0.04, v: 0.26 }); },
    tonto() { for (let i = 0; i < 4; i++) tom({ t: ctx.currentTime + i * 0.09, f: 900 - i * 90, f2: 1200 - i * 90, d: 0.08, v: 0.09, tipo: 'sine' }); },
    cheio() { [79, 83, 86].forEach((n, i) => sanfona(n, ctx.currentTime + i * 0.05, i === 2 ? 0.22 : 0.05, 0.08, vEfe)); },
    poder() { for (const n of [43, 50, 55, 59]) sanfona(n, ctx.currentTime, 0.5, 0.13, vEfe); tom({ f: 70, f2: 240, d: 0.5, v: 0.3, tipo: 'sawtooth', lp: 900, a: 0.04 }); sopro({ f: 300, f2: 3400, q: 0.8, d: 0.5, v: 0.2, a: 0.1 }); },
    lanca() { tom({ f: 420, f2: 70, td: 0.2, d: 0.3, v: 0.44, tipo: 'sawtooth', lp: 1600 }); sopro({ f: 2200, f2: 300, q: 0.7, d: 0.26, v: 0.34 }); },
    contra(n) { const k = 1 + Math.min(n || 1, 6) * 0.08; for (const q of [980, 1470, 2210]) tom({ f: q * k, d: 0.42, v: 0.13, tipo: 'triangle' }); tom({ f: 300, f2: 60, d: 0.24, v: 0.5 }); sopro({ f: 3200, f2: 700, q: 0.8, d: 0.2, v: 0.36 }); },
    acertou() { tom({ f: 150, f2: 40, d: 0.32, v: 0.6 }); sopro({ f: 900, f2: 200, q: 0.6, d: 0.28, v: 0.42 }); },
    agua() { sopro({ f: 700, f2: 2100, q: 0.9, d: 0.32, v: 0.26, a: 0.02 }); tom({ f: 260, f2: 620, d: 0.16, v: 0.14 }); },
    transforma() { tom({ f: 110, f2: 330, d: 0.6, v: 0.34, tipo: 'sawtooth', lp: 1100, a: 0.12 }); tom({ f: 114, f2: 342, d: 0.6, v: 0.24, tipo: 'sawtooth', lp: 1300, a: 0.12 }); },
    engole() { tom({ f: 420, f2: 60, d: 0.26, v: 0.5 }); tom({ t: ctx.currentTime + 0.2, f: 90, f2: 60, d: 0.18, v: 0.4 }); },
    pet() { tom({ f: 700, f2: 980, d: 0.08, v: 0.13, tipo: 'square', lp: 2200 }); tom({ t: ctx.currentTime + 0.09, f: 900, f2: 620, d: 0.09, v: 0.12, tipo: 'square', lp: 2200 }); },
    aviso() { tom({ f: 620, f2: 600, d: 0.12, v: 0.13, tipo: 'square', lp: 1500 }); },
    raio() { sopro({ f: 5200, f2: 160, q: 0.5, d: 0.6, v: 0.6 }); tom({ f: 90, f2: 34, d: 0.5, v: 0.5 }); },
    tremor() { sopro({ tipo: 'lowpass', f: 160, q: 0.8, d: 0.8, v: 0.8, a: 0.04 }); tom({ f: 58, f2: 32, d: 0.7, v: 0.5 }); },
    tique() { tom({ f: 1180, d: 0.05, v: 0.2, tipo: 'triangle' }); },
    sino() { for (const [f, k] of [[392, 1], [784, 0.5], [1090, 0.4], [1570, 0.2]]) tom({ f, d: 1.5, v: 0.24 * k }); },
    gol(meu) {
      const t = ctx.currentTime, k = torcida ? torcida.porte : 1, toque = solo();
      if (meu) { // explode: o "ô" de todo mundo, o rugido por baixo e o assobio por cima
        coro({ t: t + 0.04, f: 195, d: 2.9, a: 0.14, v: 0.5 * k, n: 14, boca: O }); coro({ t: t + 0.1, f: 330, d: 2.3, a: 0.2, v: 0.2 * k, n: 8, boca: O });
        sopro({ t, f: 720, f2: 1250, q: 0.42, d: 2.8, v: 0.7 * k, a: 0.1, saida: vTor }); sopro({ t, f: 1700, q: 0.7, d: 2, v: 0.34 * k, a: 0.06, saida: vTor }); for (const q of [0.5, 0.95]) tom({ t: t + q, f: 1900, f2: 2700, d: 0.34, v: 0.05 * k, a: 0.06, saida: vTor });
      } else { S.uh(); sopro({ t, f: 700, f2: 900, q: 0.5, d: 1.4, v: 0.4 * k, a: 0.1, saida: vTor }); } // gol contra a sua torcida: lamento, e a festa longe
      (meu ? [67, 71, 74, 79, 76, 79] : [67, 65, 62, 59]).forEach((n, i, L) => toque(n, t + i * 0.085, i === L.length - 1 ? 0.5 : 0.08, 0.17, vEfe));
    },
  };
  const solo = () => (emEstadio() ? corneta : sanfona); // quem faz a festa em cada campo
  const ult = {};
  function toca(nome, a) {
    if (!ctx || mudo || volEfe <= 0 || !S[nome]) return;
    const t = ctx.currentTime; if (t - (ult[nome] || -1) < 0.03) return; ult[nome] = t; // evita estalo de eventos empilhados
    try { S[nome](a); } catch (e) { /* aba sem áudio */ }
  }

  /* Eventos da simulação → som. `meu` = lado de quem está ouvindo */
  const DIRETO = { pulo: 'pulo', pouso: 'pouso', arranque: 'arranque', pernada: 'pernada', canelada: 'canelada', tonto: 'tonto', cheio: 'cheio', poder: 'poder', lanca: 'lanca', acertou: 'acertou', transforma: 'transforma', engole: 'engole', pet: 'pet', ovo: 'corpo', aviso: 'aviso', raio: 'raio', tremor: 'tremor', tique: 'tique',  mergulha: 'agua', emerge: 'agua', quebra: 'agua', suga: 'arranque', renda: 'rede', espanta: 'canelada', perigo: 'canelada', espeto: 'trave', porteira: 'corpo', pisao: 'cabeca' };
  function evento(e, m, meu) {
    if (!ctx) return;
    switch (e.e) {
      case 'chute': toca('chute', e.f); defesa(e, m); break;
      case 'toque': toca(e.k === 'cabeca' ? 'cabeca' : 'corpo', e.f); defesa(e, m); break;
      case 'quique': case 'rede': toca(e.e, e.f); break;
      case 'trave': toca('trave', e.f); if (e.f > 380 && m && m.phase === 'play' && ctx.currentTime - (ult.uh || -9) > 1.6) toca('uh'); break; // quase!
      case 'apito': fimFesta(); toca(m && !m.sudden && m.score[0] + m.score[1] === 0 && m.clock >= (m.cfg.dur || 60) - 0.1 ? 'inicio' : 'apito'); break;
      case 'morteSubita': toca(emEstadio() ? 'buzina' : 'sino'); break;
      case 'contra': toca('contra', e.n); break;
      case 'gol': { const nosso = meu == null || e.side === meu; if (!B.gol1) toca('gol', nosso); else if (!mudo && volEfe > 0) festaGol(nosso, m); break; }
      case 'fim': toca('apitao'); if (B.gol1 && !mudo && volEfe > 0) fimDeJogo(m, meu); break;
      case 'proximo': toca('conquista'); if (tocando === 'peleja' && papelDe('peleja') !== papel) poe(papelDe('peleja')); break;
      default: if (DIRETO[e.e]) toca(DIRETO[e.e], e.f);
    }
  }

  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { ctx.suspend().catch(() => {}); for (const p of tocadores) if (p.el) p.el.pause(); } else { ctx.resume().catch(() => {}); for (const p of tocadores) if (p.el) p.el.play().catch(() => {}); } });

  PJ.Audio = { acorda, volumes, musica, clima, toca, evento, ligaTorcida, animo, faixas, faixa, faixaAtual, creditos, get pronto() { return !!ctx; }, get mudo() { return mudo; } };
})(globalThis.PJ);
