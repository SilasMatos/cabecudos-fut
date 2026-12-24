/* ============================================================================
 * Match System — estado da partida, placar, tempo e encerramento.
 * As regras do documento estão marcadas com o identificador (RN-001 …).
 *
 * A partida é um objeto comum (`m`) avançado por `tick`. Nada aqui desenha ou
 * toca som: a simulação só empilha eventos em m.events, e quem quiser que os
 * consuma (renderizador, áudio, conquistas, rede, replay).
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { lerp } = PJ.U, W = PJ.WORLD, P = PJ.Player, Ball = PJ.Ball, F = P.FX;

  const FASES = ['intro', 'saida', 'play', 'gol', 'aviso', 'fim'];
  const T = { intro: 2.6, saida: 0.8, gol: 2.7, aviso: 1.7, fim: 2.3 };
  const POS = [340, W.W - 340];

  const novasStats = () => ({ chutes: 0, pulos: 0, arranques: 0, poderes: 0, contras: 0, defesas: 0, dano: 0, golsCabeca: 0, golsPoder: 0, golsContraAtaque: 0, golsLonge: 0, golsFim: 0, atras: 0 });

  /* cfg: { modo, arena, dur, exigeVencedor, hp, golDano, perigos[], semRelogio,
   *        sobrevive:{ alvo, proximo(n) }, treino, semPoder, players:[opts, opts], seed }
   * Gente de time não tem golpe especial: se alguém assim estiver em campo, os
   * dois jogam só na bola, mesmo que o modo não tenha pedido. */
  function create(cfg) {
    const m = {
      cfg, semPoder: PJ.semPoder ? PJ.semPoder(cfg) : !!cfg.semPoder, arena: PJ.ARENA[cfg.arena] || PJ.ARENAS[0], rng: new PJ.RNG(cfg.seed || Math.floor(Math.random() * 1e9) + 1),
      t: 0, tick: 0, phase: 'intro', pt: 0, travado: true, hitstop: 0,
      clock: cfg.dur || 60,                       // RN-004: 60 segundos
      sudden: false, suddenT: 0, score: [0, 0], vento: 0,
      players: [], ball: Ball.create(), props: [], pets: [], hazards: [],
      events: [], stats: [novasStats(), novasStats()], maiorRali: 0,
      gol: null, aviso: null, result: null, acabou: false, surv: null,
    };
    m.ev = (e, d) => { m.events.push(Object.assign({ e }, d)); };
    m.players = [0, 1].map((s) => novoJogador(cfg.players[s], s, m.semPoder)); // RN-001: dois personagens
    m.hazards = PJ.Hazards.create(m, cfg.perigos);
    if (cfg.sobrevive) m.surv = { vidas: 3 + Math.floor(m.players[0].stats.survival / 2), sofridos: 0, derrubados: 0, nele: 0 };
    posiciona(m, 0);
    m.pets = m.players.filter((p) => p.pet).map((p) => PJ.Pets.create(p.side, p.pet.id, p.pet.n));
    m.ball.y = 130;
    return m;
  }

  function novoJogador(o, side, semPoder) {
    const sem = !!(o.semPoder || semPoder || !PJ.CHAR[o.char].poder), p = P.create(Object.assign({}, o, { side, semPoder: sem }));
    if (sem) p.energia = 0;
    p.lat = {};
    return p;
  }

  function posiciona(m, vx) {
    m.players.forEach((p, i) => P.reset(p, POS[i]));
    Ball.reset(m.ball, W.W / 2, vx);
    m.props = m.props.filter((o) => o.k === 'renda');
  }

  function fase(m, nome) { m.phase = nome; m.pt = 0; m.travado = nome !== 'play'; }

  /* Saída de bola: cai do alto, no meio, puxando de leve para quem levou o gol */
  function saida(m, vx) { posiciona(m, vx); fase(m, 'saida'); }

  function termina(m, vencedor, motivo) {
    m.result = { vencedor, motivo, placar: m.score.slice(), morteSubita: m.sudden, stats: m.stats, maiorRali: m.maiorRali, surv: m.surv && Object.assign({}, m.surv), hp: m.players.map((p) => p.hp / p.hpMax) };
    fase(m, 'fim');
    m.ev('fim', { side: vencedor, k: motivo });
  }

  const nocauteado = (m) => (m.cfg.hp ? m.players.findIndex((p) => p.hp <= 0) : -1);

  /* RN-003: cada gol vale um ponto para quem marcou */
  function marcou(m, lado) {
    const b = m.ball, sofreu = 1 - lado;
    // chute que só desviou no defensor continua sendo gol de quem chutou
    if (b.last === sofreu && b.ant && b.tAnt < 1) { b.last = lado; b.como = b.ant.como; b.ox = b.ant.ox; }
    const contra = b.last === sofreu && b.como !== 'poder';
    const st = m.stats[lado], linha = lado === 0 ? W.W - W.GW : W.GW;
    m.score[lado]++;
    const g = {
      side: lado, contra, como: b.como, k: b.sp ? b.sp.id : null, rali: b.rally,
      longe: !contra && b.last === lado && Math.abs(linha - b.ox) > 640, relogio: m.clock, placar: m.score.slice(), x: b.x, y: b.y,
    };
    if (!contra) {
      if (b.como === 'cabeca') st.golsCabeca++;
      if (b.como === 'poder') st.golsPoder++;
      if (b.como === 'contra') st.golsContraAtaque++;
      if (g.longe) st.golsLonge++;
      if (!m.cfg.semRelogio && !m.sudden && m.clock < 3) st.golsFim++;
    }
    m.stats[sofreu].atras = Math.max(m.stats[sofreu].atras, m.score[lado] - m.score[sofreu]);
    if (b.sp) { b.sp = null; b.hid = false; b.r = PJ.Phys.K.BALL_R; b.vx *= 0.4; b.vy *= 0.4; }
    if (m.cfg.hp && m.cfg.golDano) { const q = m.players[sofreu]; q.hp = Math.max(0, q.hp - m.cfg.golDano * (q.chefe ? 1.4 : 1)); }
    m.gol = g; m.hitstop = Math.max(m.hitstop, 0.13);
    fase(m, 'gol');
    m.ev('gol', g);
  }

  /* RN-005: no fim do tempo vence quem marcou mais.
   * RN-006: empate em modo que exige vencedor vai para a morte súbita.
   * RN-008: fases que admitem empate terminam empatadas. */
  function fimDoTempo(m) {
    m.clock = 0;
    const [a, b] = m.score;
    if (a !== b) return termina(m, a > b ? 0 : 1, 'tempo');
    if (m.cfg.hp) {
      const d = m.players[0].hp / m.players[0].hpMax - m.players[1].hp / m.players[1].hpMax;
      if (Math.abs(d) > 0.02) return termina(m, d > 0 ? 0 : 1, 'vida');
    }
    if (!m.cfg.exigeVencedor) return termina(m, -1, 'empate');
    m.sudden = true; m.aviso = { k: 'morte' };
    m.ev('morteSubita', {});
    posiciona(m, 0); fase(m, 'aviso');
  }

  function depoisDoGol(m) {
    const g = m.gol, ko = nocauteado(m);
    if (ko >= 0) return termina(m, 1 - ko, 'nocaute');
    if (m.sudden) return termina(m, g.side, 'morteSubita');      // RN-007: o próximo gol decide
    if (m.surv) {
      if (g.side === 1) {
        if (++m.surv.sofridos >= m.surv.vidas) return termina(m, 1, 'folego');
      } else if (++m.surv.nele >= m.cfg.sobrevive.alvo) return proximoRival(m);
    } else if (m.cfg.golsPara && m.score[g.side] >= m.cfg.golsPara) return termina(m, g.side, 'gols');
    else if (!m.cfg.semRelogio && m.clock <= 0) return fimDoTempo(m);
    saida(m, g.side === 0 ? 46 : -46);
  }

  /* Sobrevivência: caiu um rival, entra outro mais forte, sem parar o jogo */
  function proximoRival(m) {
    m.surv.derrubados++; m.surv.nele = 0;
    const o = m.cfg.sobrevive.proximo(m.surv.derrubados);
    m.players[1] = novoJogador(o, 1, m.semPoder);
    if (o.arena) m.arena = PJ.ARENA[o.arena];
    m.aviso = { k: 'proximo', char: o.char, n: m.surv.derrubados + 1 };
    m.ev('proximo', { side: 1, char: o.char, n: m.surv.derrubados });
    posiciona(m, 0); fase(m, 'aviso');
  }

  const BOTOES = ['j', 'k', 'd', 'p'];

  /* Avança um passo. `ent` = [comandos do lado 0, comandos do lado 1].
   * Com m.previsao ligado (visitante do modo online), a conta anda, mas gol,
   * nocaute e fim de tempo ficam para quem é dono da partida decidir. */
  function tick(m, ent) {
    const dt = PJ.DT;
    m.tick++;
    const cmd = m.players.map((p, i) => (p.cpu ? PJ.AI.think(m, p) : (ent && ent[i]) || P.semComando()));

    // pausa de impacto: o mundo congela, mas nenhum aperto de botão se perde
    if (m.hitstop > 0) {
      m.hitstop = Math.max(0, m.hitstop - dt);
      m.players.forEach((p, i) => { for (const b of BOTOES) if (cmd[i][b] && !p.inp[b]) p.lat[b] = true; });
      return;
    }
    m.players.forEach((p, i) => {
      p.prev = p.inp;
      p.inp = { l: !!cmd[i].l, r: !!cmd[i].r };
      for (const b of BOTOES) p.inp[b] = !!(cmd[i][b] || p.lat[b]);
      p.lat = {};
    });

    m.t += dt; m.pt += dt;
    const f = m.arena.fis;
    m.vento = f.vento ? f.vento * Math.sin(m.t * 0.45) * (0.6 + 0.4 * Math.sin(m.t * 1.7)) : 0;

    if (m.phase === 'intro') { if (m.pt >= T.intro) saida(m, 0); }
    else if (m.phase === 'aviso') { if (m.pt >= T.aviso) saida(m, 0); }

    // quem está no campo se mexe em qualquer fase; comandos só valem com a bola rolando
    for (const p of m.players) P.step(m, p, dt);
    PJ.Phys.playerPlayer(m, m.players[0], m.players[1]);

    if (m.phase === 'saida') { if (m.pt >= T.saida) { fase(m, 'play'); m.ev('apito', {}); } return; }
    if (m.phase === 'intro' || m.phase === 'aviso') return;

    // chutes antes da bola: o pé tem prioridade sobre o corpo (contra-ataque)
    const primeiro = m.tick % 2;
    for (const i of [primeiro, 1 - primeiro]) { Ball.kick(m, m.players[i]); P.kickFoe(m, m.players[i], m.players[1 - i]); }
    Ball.step(m, dt);
    if (!m.ball.sp) PJ.Abilities.rendaSegura(m, m.ball);
    PJ.Abilities.stepProps(m, dt);
    PJ.Pets.step(m, dt);
    PJ.Hazards.step(m, dt);

    if (m.previsao) { if (m.phase === 'play') { if (m.sudden) m.suddenT += dt; else if (!m.cfg.semRelogio) m.clock = Math.max(0.01, m.clock - dt); } return; }
    if (m.phase === 'play') {
      const lado = Ball.golDe(m.ball);              // RN-002
      if (lado >= 0) { marcou(m, lado); return; }
      const ko = nocauteado(m);
      if (ko >= 0) return termina(m, 1 - ko, 'nocaute');
      if (m.sudden) m.suddenT += dt;
      else if (!m.cfg.semRelogio) {
        const antes = m.clock; m.clock -= dt;
        if (Math.ceil(m.clock) < Math.ceil(antes) && m.clock <= 5 && m.clock > 0) m.ev('tique', { n: Math.ceil(m.clock) });
        if (m.clock <= 0) return fimDoTempo(m);
      }
    } else if (m.phase === 'gol') { if (m.pt >= T.gol || (m.pt > 1.6 && m.players.some((p) => !p.cpu && ((p.inp.k && !p.prev.k) || (p.inp.j && !p.prev.j))))) depoisDoGol(m); } // quem tem pressa aperta e segue
    else if (m.phase === 'fim') { if (m.pt >= T.fim) m.acabou = true; }
  }

  function pulaIntro(m) { if (m.phase === 'intro' && m.pt > 0.35) m.pt = T.intro; }

  /* --- fotografia compacta: usada pelo replay e pela rede ------------------- */
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  const PROPS = ['brasa', 'espinho', 'renda', 'boca', 'ovo'];

  function pack(m) {
    const b = m.ball, s = b.sp;
    return [
      FASES.indexOf(m.phase), r2(m.pt), r2(m.clock), m.sudden ? 1 : 0, m.score[0], m.score[1], Math.round(m.vento),
      m.players.map((p) => [r1(p.x), r1(p.y), Math.round(p.vx), Math.round(p.vy), r2(p.kT), r2(p.dT), p.dDir, r2(p.s), r1(p.energia), r2(p.carga), r1(p.hp), F.map((f) => r1(p.fx[f])), p.mx || 0, p.chao ? 1 : 0, r2(p.dCd)]),
      [r1(b.x), r1(b.y), Math.round(b.vx), Math.round(b.vy), r2(b.rot), r1(b.r), b.hid ? 1 : 0, b.rally, r1(b.w)],
      s ? [s.id, s.owner, r2(s.t), s.f, s.d, r1(s.cx || 0), r1(s.cy || 0), r1(s.wx || 0), r2(s.a || 0), s.de || 0, s.enc ? 1 : 0, s.alto ? 1 : 0] : 0,
      m.props.map((o) => [PROPS.indexOf(o.k), o.side, r1(o.x), r2(o.t), r2(o.T || o.t), o.n || 0]),
      m.pets.map((a) => [a.id, a.side, a.n, r1(a.x), r1(a.y), a.est, r2(a.t), r1(a.giro)]),
      m.hazards.map((h) => [h.k, h.est, r2(h.t), r1(h.x), r1(h.y), h.d, Math.round(h.alt || 0), (h.xs || []).map(Math.round)]),
      m.travado ? 1 : 0,
      m.surv ? [m.surv.vidas, m.surv.sofridos, m.surv.derrubados, m.surv.nele] : 0,
    ];
  }

  /* Escreve em `m` a mistura de duas fotografias (t de 0 a 1) */
  function unpack(m, A, B, t) {
    B = B || A; t = t || 0;
    const D = t > 0.5 ? B : A, L = (a, b, max) => (Math.abs(a - b) > (max || 260) ? (t > 0.5 ? b : a) : lerp(a, b, t));
    m.phase = FASES[D[0]]; m.pt = L(A[1], B[1], 1); m.clock = L(A[2], B[2], 2); m.sudden = !!D[3]; m.score = [D[4], D[5]]; m.vento = D[6];
    m.players.forEach((p, i) => {
      const a = A[7][i], b = B[7][i], d = D[7][i];
      p.x = L(a[0], b[0]); p.y = L(a[1], b[1]); p.vx = d[2]; p.vy = d[3];
      p.kT = a[4] >= 0 && b[4] >= a[4] ? lerp(a[4], b[4], t) : d[4]; p.dT = d[5]; p.dDir = d[6]; p.s = L(a[7], b[7], 9);
      p.energia = L(a[8], b[8], 40); p.carga = d[9]; p.hp = L(a[10], b[10], 60);
      F.forEach((f, j) => { p.fx[f] = d[11][j]; }); p.mx = d[12]; p.chao = !!d[13]; p.dCd = d[14];
    });
    const b = m.ball, a8 = A[8], b8 = B[8], d8 = D[8];
    b.x = L(a8[0], b8[0], 200); b.y = L(a8[1], b8[1], 200); b.vx = d8[2]; b.vy = d8[3]; b.rot = L(a8[4], b8[4], 9); b.r = L(a8[5], b8[5], 99); b.hid = !!d8[6]; b.rally = d8[7]; b.w = d8[8] || 0;
    const s = D[9]; b.sp = s ? { id: s[0], owner: s[1], t: s[2], f: s[3], d: s[4], cx: s[5], cy: s[6], wx: s[7], a: s[8], de: s[9] || undefined, enc: !!s[10], alto: !!s[11] } : null;
    if (b.sp && A[9] && B[9] && A[9][0] === B[9][0]) { b.sp.cx = L(A[9][5], B[9][5]); b.sp.cy = L(A[9][6], B[9][6]); b.sp.wx = L(A[9][7], B[9][7]); }
    m.props = D[10].map((o) => ({ k: PROPS[o[0]], side: o[1], x: o[2], t: o[3], T: o[4], n: o[5] }));
    m.pets = D[11].map((o, i) => ({ id: o[0], side: o[1], n: o[2], x: A[11][i] && B[11][i] ? L(A[11][i][3], B[11][i][3]) : o[3], y: o[4], est: o[5], t: o[6], giro: o[7], dir: o[1] === 0 ? 1 : -1 }));
    m.hazards = D[12].map((o, i) => ({ k: o[0], est: o[1], t: o[2], x: A[12][i] && B[12][i] ? L(A[12][i][3], B[12][i][3], 90) : o[3], y: A[12][i] && B[12][i] ? L(A[12][i][4], B[12][i][4], 90) : o[4], d: o[5], alt: o[6], xs: o[7] }));
    m.travado = !!D[13];
    if (D[14]) m.surv = { vidas: D[14][0], sofridos: D[14][1], derrubados: D[14][2], nele: D[14][3] };
    return m;
  }

  /* --- estado completo, para a rede ------------------------------------------
   * `pack` guarda o que se desenha; `estado` guarda tudo de que a conta precisa
   * para continuar do outro lado. `poe` não confia no que recebe: número vira
   * número dentro de limites, e nome que não existe é ignorado. */
  const BITS = [['l', 1], ['r', 2], ['j', 4], ['k', 8], ['d', 16], ['p', 32]];
  const paraBits = (o) => { let n = 0; if (o) for (const [b, v] of BITS) if (o[b]) n |= v; return n; };
  const deBits = (n) => { const o = {}; for (const [b, v] of BITS) o[b] = !!(n & v); return o; };
  const NP = ['x', 'y', 'vx', 'vy', 'ar', 'jBuf', 'kT', 'kBuf', 'dT', 'dCd', 'dDir', 'energia', 'carga', 'dizzy', 'imune', 'ileso', 'hp', 's', 'mx'], SP = ['chao', 'pulando', 'kHitB', 'kHitP', 'dAr'];
  const NB = ['x', 'y', 'vx', 'vy', 'r', 'rot', 'ox', 'tAnt', 'rally', 'preso', 'parada', 'last', 'w', 'redeT'];
  const NS = ['t', 'f', 'v', 'max', 'a', 'px', 'py', 'cx', 'cy', 'wx', 'u', 'y0'], SS = ['enc', 'alto', 'pegou'];
  const NO = ['side', 'x', 't', 'T', 'n', 'f'], NH = ['t', 'x', 'y', 'vx', 'vy', 'd', 'fase', 'y0', 'alt'];
  const COMO = ['', 'chute', 'voleio', 'cabeca', 'corpo', 'poder', 'contra', 'mascote'], EST = ['espera', 'aviso', 'cai', 'voa', 'fora', 'segue'], MOTIVO = ['tempo', 'vida', 'empate', 'nocaute', 'morteSubita', 'gols', 'desistencia', 'wo'];
  const cen = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v == null ? null : +v);
  const N = (v, a, b) => { v = +v; return v === v ? Math.max(a == null ? -1e5 : a, Math.min(b == null ? 1e5 : b, v)) : 0; };
  const flags = (o, L) => L.reduce((n, k, i) => (o[k] ? n | (1 << i) : n), 0), poeFlags = (o, L, n) => L.forEach((k, i) => { o[k] = !!(n & (1 << i)); });

  function estado(m) {
    const b = m.ball, s = b.sp;
    return [
      m.tick, FASES.indexOf(m.phase), cen(m.pt), cen(m.t), cen(m.hitstop), cen(m.clock), m.sudden ? 1 : 0, m.score[0], m.score[1], m.rng.s,
      m.players.map((p) => [NP.map((k) => cen(p[k] || 0)), flags(p, SP), paraBits(p.inp), paraBits(p.lat), F.reduce((l, f, i) => (p.fx[f] > 0 ? l.concat(i, cen(p.fx[f])) : l), [])]),
      [NB.map((k) => cen(b[k])), (b.chao ? 1 : 0) | (b.hid ? 2 : 0), COMO.indexOf(b.como), b.ant ? [COMO.indexOf(b.ant.como), cen(b.ant.ox)] : 0],
      s ? [s.id, s.owner, NS.map((k) => cen(s[k])), flags(s, SS), s.de || 0] : 0,
      m.props.map((o) => [PROPS.indexOf(o.k)].concat(NO.map((k) => cen(o[k])))),
      m.hazards.map((h) => [EST.indexOf(h.est), NH.map((k) => cen(h[k])), (h.xs || []).map(cen)]),
      m.gol ? [m.gol.side, m.gol.contra ? 1 : 0, COMO.indexOf(m.gol.como)] : 0,
      m.result ? [m.result.vencedor, MOTIVO.indexOf(m.result.motivo)] : 0,
    ];
  }

  function poe(m, e) {
    m.tick = N(e[0], 0, 1e7); m.phase = FASES[e[1]] || 'play'; m.travado = m.phase !== 'play'; m.pt = N(e[2]); m.t = N(e[3]); m.hitstop = N(e[4], 0, 1); m.clock = N(e[5]); m.sudden = !!e[6]; m.score = [N(e[7], 0, 99), N(e[8], 0, 99)]; m.rng.s = N(e[9], 0, 4294967295) >>> 0;
    m.players.forEach((p, i) => {
      const [n, fl, inp, lat, fx] = e[10][i]; NP.forEach((k, j) => { p[k] = N(n[j]); }); p.s = Math.max(0.3, Math.min(3, p.s)); if (p.semPoder) p.energia = p.carga = 0; poeFlags(p, SP, fl); p.inp = deBits(inp); p.lat = deBits(lat);
      for (const f of F) p.fx[f] = 0; for (let j = 0; j + 1 < fx.length && j < 20; j += 2) if (F[fx[j]]) p.fx[F[fx[j]]] = N(fx[j + 1], 0, 60);
    });
    const b = m.ball, [nb, fb, como, ant] = e[11]; NB.forEach((k, j) => { b[k] = N(nb[j]); }); b.r = Math.max(5, Math.min(60, b.r)); b.last = Math.round(Math.max(-1, Math.min(1, b.last))); b.chao = !!(fb & 1); b.hid = !!(fb & 2); b.como = COMO[como] || ''; b.ant = ant ? { como: COMO[ant[0]] || '', ox: N(ant[1]) } : null;
    b.sp = null; const s = e[12];
    if (s && Object.prototype.hasOwnProperty.call(PJ.Abilities.defs, s[0])) { const sp = b.sp = { id: s[0], owner: s[1] ? 1 : 0, d: s[1] ? -1 : 1 }; NS.forEach((k, j) => { if (s[2][j] != null) sp[k] = N(s[2][j]); }); poeFlags(sp, SS, s[3]); if (Object.prototype.hasOwnProperty.call(PJ.Abilities.defs, s[4])) sp.de = s[4]; }
    m.props = e[13].slice(0, 80).filter((o) => PROPS[o[0]]).map((o) => { const x = { k: PROPS[o[0]] }; NO.forEach((k, j) => { if (o[j + 1] != null) x[k] = N(o[j + 1]); }); x.side = x.side ? 1 : 0; return x; });
    m.hazards.forEach((h, i) => { const q = e[14][i]; if (!q) return; h.est = EST[q[0]] || 'espera'; NH.forEach((k, j) => { if (q[1][j] != null) h[k] = N(q[1][j]); }); h.xs = q[2].slice(0, 6).map((x) => N(x)); });
    m.gol = e[15] ? { side: e[15][0] ? 1 : 0, contra: !!e[15][1], como: COMO[e[15][2]] || '' } : null;
    m.aviso = m.phase === 'aviso' ? { k: 'morte' } : null; m.result = e[16] ? { vencedor: Math.round(N(e[16][0], -1, 1)), motivo: MOTIVO[e[16][1]] || 'tempo' } : null;
    m.vento = 0; m.acabou = false; return m;
  }

  PJ.Match = { create, tick, pack, unpack, estado, poe, paraBits, deBits, pulaIntro, T, FASES };
})(globalThis.PJ);
