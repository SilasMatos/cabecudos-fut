/* ============================================================================
 * Som — tudo sintetizado na hora, sem arquivo de áudio.
 *
 * Música: um baião original para zabumba, triângulo e sanfona, montado por um
 * sequenciador. Ele acelera nos dez segundos finais e vai para o modo menor na
 * morte súbita. Efeitos: madeira, couro, apito e torcida.
 * O navegador só deixa tocar depois de um gesto; `acorda` cuida disso.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp } = PJ.U;
  let ctx = null, mestre, vMus, vEfe, vTor, ruido, torcida = null, relogio = null;
  let volMus = 0.55, volEfe = 0.8, mudo = false;

  function acorda() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return false; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ctx.destination);
    mestre = ctx.createGain(); mestre.connect(comp);
    vMus = ctx.createGain(); vEfe = ctx.createGain(); vTor = ctx.createGain(); for (const g of [vMus, vEfe, vTor]) g.connect(mestre);
    ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumes(); if (pedida) musica(pedida);
    return true;
  }
  function volumes(m, e, q) {
    if (m != null) volMus = m; if (e != null) volEfe = e; if (q != null) mudo = q;
    if (!ctx) return; const t = ctx.currentTime;
    mestre.gain.setTargetAtTime(mudo ? 0 : 1, t, 0.02); vMus.gain.setTargetAtTime(volMus * 0.5, t, 0.05); vEfe.gain.setTargetAtTime(volEfe, t, 0.02); vTor.gain.setTargetAtTime(volEfe * 0.6, t, 0.05);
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
  const FORMA = ['a', 'a', 'b', 'a', 'f', 'b'];
  let pedida = null, tocando = null, seq = null;

  function musica(nome) { // 'peleja' | 'menu' | null
    pedida = nome; if (!ctx) return;
    if (tocando === nome) return; tocando = nome; clearInterval(relogio); relogio = null;
    if (!nome) return;
    seq = { parte: 0, comp: 0, passo: 0, t: ctx.currentTime + 0.08, bpm: nome === 'menu' ? 92 : 112, alvo: nome === 'menu' ? 92 : 112, menor: false, menu: nome === 'menu' };
    relogio = setInterval(agenda, 30);
  }
  function clima(o) { if (seq && !seq.menu) { if (o.bpm) seq.alvo = o.bpm; if (o.menor != null) seq.menor = o.menor; } }

  function agenda() {
    if (!ctx || ctx.state !== 'running') return;
    if (seq.t < ctx.currentTime - 0.3) seq.t = ctx.currentTime + 0.05; // voltou de outra aba
    while (seq.t < ctx.currentTime + 0.14) {
      seq.bpm += clamp(seq.alvo - seq.bpm, -1.2, 1.2);
      const dt = 60 / seq.bpm / 4, s = seq.passo, p = FORMA[seq.parte], comp = TEMA[p][seq.comp], menu = seq.menu, t = seq.t + (s % 2 ? dt * (menu ? 0.14 : 0.04) : 0);
      const [baixo, tri] = TON[ACORDE[p][seq.comp]], mol = (n) => (seq.menor && (n % 12 === 11 || n % 12 === 4) ? n - 1 : n); // si e mi caem meio tom
      if (volMus > 0 && !mudo) {
        const f = menu ? 0.5 : 0.8;
        if (s === 0 || s === 3) zabumba(t, f); if (s === 7 && seq.comp % 2) zabumba(t, f * 0.45); if (s === 6 || (s === 2 && !menu)) bacalhau(t, f * (s === 6 ? 0.8 : 0.4));
        triangulo(t, s % 4 === 2, s % 4 === 2 ? 1 : 0.5);
        if (s === 0) tom({ t, f: hz(baixo), d: dt * 2.6, v: 0.3, tipo: 'triangle', lp: 420, saida: vMus }); if (s === 3) tom({ t, f: hz(baixo + 7), d: dt * 2.4, v: 0.24, tipo: 'triangle', lp: 420, saida: vMus }); if (s === 6) tom({ t, f: hz(baixo), d: dt * 1.8, v: 0.2, tipo: 'triangle', lp: 420, saida: vMus });
        if (s === 2 || s === 6) for (const n of tri) sanfona(mol(n), t, dt * 0.9, 0.035);
        for (const [q, n, d] of comp) if (q === s) sanfona(mol(n), t, dt * d * 0.92, menu ? 0.09 : 0.12);
      }
      seq.t += dt;
      if (++seq.passo === 8) { seq.passo = 0; if (++seq.comp >= TEMA[p].length) { seq.comp = 0; seq.parte = (seq.parte + 1) % FORMA.length; } }
    }
  }

  /* ---------------------------------------------------------------- torcida --- */
  function ligaTorcida(sim) {
    if (!ctx) return;
    if (!sim) { if (torcida) { torcida.s.stop(); torcida = null; } return; }
    if (torcida) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.55; g.gain.value = 0.02; s.connect(f); f.connect(g); g.connect(vTor); s.start(); torcida = { s, f, g };
  }
  function animo(v) { if (torcida) { const t = ctx.currentTime; torcida.g.gain.setTargetAtTime(0.018 + v * 0.11, t, 0.25); torcida.f.frequency.setTargetAtTime(560 + v * 420, t, 0.3); } }

  /* ---------------------------------------------------------------- efeitos --- */
  const S = {
    clique() { tom({ f: 760, f2: 520, d: 0.05, v: 0.16, tipo: 'triangle' }); sopro({ f: 2600, q: 2, d: 0.018, v: 0.1 }); },
    volta() { tom({ f: 460, f2: 300, d: 0.06, v: 0.14, tipo: 'triangle' }); },
    nega() { tom({ f: 170, f2: 120, d: 0.13, v: 0.22, tipo: 'square', lp: 700 }); },
    compra() { for (const [i, f] of [[0, 1320], [1, 1760], [2, 2210]]) tom({ t: ctx.currentTime + i * 0.055, f, d: 0.16, v: 0.13, tipo: 'triangle' }); },
    conquista() { [67, 71, 74, 79].forEach((n, i) => sanfona(n, ctx.currentTime + i * 0.1, i === 3 ? 0.5 : 0.1, 0.16, vEfe)); },
    vitoria() { [[67, 0], [71, 0.12], [74, 0.24], [77, 0.36], [79, 0.5]].forEach(([n, q], i) => { sanfona(n, ctx.currentTime + q, i === 4 ? 0.9 : 0.12, 0.16, vEfe); if (i === 4) for (const k of [71, 74]) sanfona(k, ctx.currentTime + q, 0.9, 0.09, vEfe); }); },
    derrota() { [[74, 0], [72, 0.2], [69, 0.4], [67, 0.62]].forEach(([n, q], i) => sanfona(n - 12, ctx.currentTime + q, i === 3 ? 0.9 : 0.2, 0.17, vEfe)); },
    apito() { for (const q of [0, 0.16]) { const t = ctx.currentTime + q; tom({ t, f: 2350, d: 0.13, v: 0.11, tipo: 'square', lp: 4200, a: 0.01 }); tom({ t, f: 2410, d: 0.13, v: 0.1, tipo: 'square', lp: 4200, a: 0.01 }); } },
    apitao() { for (const [q, d] of [[0, 0.16], [0.22, 0.16], [0.44, 0.6]]) { const t = ctx.currentTime + q; for (const f of [2330, 2400]) tom({ t, f, d, v: 0.11, tipo: 'square', lp: 4200, a: 0.01 }); } },
    chute(f) { const v = clamp(f / 1300, 0.35, 1); tom({ f: 210, f2: 62, td: 0.07, d: 0.15, v: 0.55 * v }); sopro({ f: 1100, f2: 380, q: 0.9, d: 0.06, v: 0.34 * v }); },
    cabeca(f) { const v = clamp(f / 700, 0.2, 1); tom({ f: 520, f2: 330, d: 0.07, v: 0.3 * v, tipo: 'triangle' }); sopro({ f: 1500, q: 2.4, d: 0.025, v: 0.16 * v }); },
    corpo(f) { tom({ f: 170, f2: 90, d: 0.08, v: 0.3 * clamp(f / 600, 0.2, 1) }); },
    quique(f) { const v = clamp(f / 1000, 0.08, 0.8); tom({ f: 150, f2: 88, d: 0.08, v: 0.34 * v }); sopro({ f: 700, q: 1, d: 0.03, v: 0.1 * v }); },
    trave(f) { const v = clamp(f / 800, 0.3, 1); for (const [q, k] of [[430, 1], [688, 0.6], [1140, 0.35]]) tom({ f: q, f2: q * 0.985, d: 0.34, v: 0.2 * v * k, tipo: 'triangle' }); sopro({ f: 2400, q: 2, d: 0.03, v: 0.2 * v }); },
    rede() { sopro({ f: 2800, f2: 900, q: 0.7, d: 0.24, v: 0.18, a: 0.01 }); },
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
      sopro({ f: 760, f2: 1150, q: 0.45, d: 1.5, v: 0.6, a: 0.09, saida: vTor }); sopro({ f: 1500, q: 0.7, d: 0.9, v: 0.26, a: 0.05, saida: vTor });
      (meu ? [67, 71, 74, 79, 77, 79] : [67, 65, 62, 59]).forEach((n, i, L) => sanfona(n, ctx.currentTime + i * 0.085, i === L.length - 1 ? 0.5 : 0.08, 0.17, vEfe));
    },
  };
  const ult = {};
  function toca(nome, a) {
    if (!ctx || mudo || volEfe <= 0 || !S[nome]) return;
    const t = ctx.currentTime; if (t - (ult[nome] || -1) < 0.03) return; ult[nome] = t; // evita estalo de eventos empilhados
    try { S[nome](a); } catch (e) { /* aba sem áudio */ }
  }

  /* Eventos da simulação → som. `meu` = lado de quem está ouvindo */
  const DIRETO = { apito: 'apito', pulo: 'pulo', pouso: 'pouso', arranque: 'arranque', pernada: 'pernada', canelada: 'canelada', tonto: 'tonto', cheio: 'cheio', poder: 'poder', lanca: 'lanca', acertou: 'acertou', transforma: 'transforma', engole: 'engole', pet: 'pet', ovo: 'corpo', aviso: 'aviso', raio: 'raio', tremor: 'tremor', tique: 'tique', morteSubita: 'sino', rede: 'rede', mergulha: 'agua', emerge: 'agua', quebra: 'agua', suga: 'arranque', renda: 'rede', espanta: 'canelada', perigo: 'canelada', espeto: 'trave', porteira: 'corpo', pisao: 'cabeca', proximo: 'conquista' };
  function evento(e, m, meu) {
    if (!ctx) return;
    switch (e.e) {
      case 'chute': toca('chute', e.f); break;
      case 'toque': toca(e.k === 'cabeca' ? 'cabeca' : 'corpo', e.f); break;
      case 'quique': case 'trave': toca(e.e, e.f); break;
      case 'contra': toca('contra', e.n); break;
      case 'gol': toca('gol', meu == null || e.side === meu); break;
      case 'fim': toca('apitao'); break;
      default: if (DIRETO[e.e]) toca(DIRETO[e.e], e.f);
    }
  }

  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });

  PJ.Audio = { acorda, volumes, musica, clima, toca, evento, ligaTorcida, animo, get pronto() { return !!ctx; }, get mudo() { return mudo; } };
})(globalThis.PJ);
