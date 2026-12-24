/* ============================================================================
 * AI Controller — adversários da CPU.
 *
 * A IA aperta os mesmos botões que uma pessoa. Para decidir, ela ensaia: copia
 * o campo para uma partida de mentira, testa umas poucas jogadas (correr,
 * pular, chutar rasteiro ou por cobertura, arrancar) com a física de verdade
 * por 0,7 s e escolhe a que termina melhor. Um ensaio por passo, para não
 * pesar no quadro.
 *
 * Ela não vê o futuro nem os seus botões: enxerga a bola com atraso de reação.
 * O nível (0 a 1) mexe no atraso, no repertório, na pontaria e na hesitação.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { lerp, clamp, hypot } = PJ.U, W = PJ.WORLD, Phys = PJ.Phys, K = Phys.K, P = PJ.Player, Ball = PJ.Ball;

  const PASSO = 1 / 40, H = 1 / 60, PASSOS = 42;

  /* Voo livre da bola: gravidade, chão e paredes, sem jogadores */
  function preve(b, n, fis) {
    const out = [], o = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, w: b.w || 0, r: K.BALL_R, chao: false };
    for (let i = 0; i < n; i++) {
      Phys.voa(o, fis, 0, PASSO); Phys.chao(o, fis, PASSO);
      if (o.x < K.BALL_R) { o.x = K.BALL_R; o.vx *= -0.62; }
      if (o.x > W.W - K.BALL_R) { o.x = W.W - K.BALL_R; o.vx *= -0.62; }
      out.push({ t: (i + 1) * PASSO, x: o.x, y: o.y, vx: o.vx, vy: o.vy, h: W.G - o.y });
    }
    return out;
  }

  /* Jogadas ensaiadas. mv: direção (1 = ataque) ou 'a' = ir ao ponto de encontro
   * j: quando pular (−1 não pula) · mira: 1 rasteiro, 0 médio, −1 cobertura,
   * null não chuta · d: arranque. As primeiras são o repertório de iniciante. */
  const JOGADAS = [
    { mv: 'a', j: -1, mira: 1 }, { mv: 'a', j: -1, mira: 0 }, { mv: 1, j: -1, mira: 1 }, { mv: -1, j: -1, mira: 1 }, { mv: 'a', j: 0, mira: 1 }, { mv: 0, j: 0, mira: null },
    { mv: 1, j: 0, mira: 1 }, { mv: 'a', j: -1, mira: -1 }, { mv: -1, j: 0, mira: null }, { mv: 0, j: -1, mira: 0 },
    { mv: 'a', j: 0.14, mira: 1 }, { mv: 1, j: 0, mira: null }, { mv: 'a', j: 0, mira: 0 }, { mv: 'a', j: -1, mira: 1, d: true },
    { mv: -1, j: 0.12, mira: 0 }, { mv: -1, j: -1, mira: null, d: true }, { mv: 0, j: 0.1, mira: 1 }, { mv: 1, j: 0.16, mira: null },
  ];

  /* O iniciante não tem as jogadas do fim da lista e travava com a bola parada entre
   * ele e o próprio gol: esta passa por cima dela. O atraso no pulo solta o botão
   * que pode ter vindo apertado da jogada anterior. */
  const INICIANTE = JOGADAS.slice(0, 8).concat({ mv: -1, j: 0.08, mira: null });

  const nada = () => {};
  const copia = (d, p) => { const { fx, inp, prev } = d; Object.assign(d, p); d.fx = Object.assign(fx || {}, p.fx); d.fx.beast = 0; d.carga = 0; d.ai = null; d.inp = Object.assign(inp || {}, p.inp); d.prev = Object.assign(prev || {}, p.prev); return d; };

  function novo(m, p) {
    const st = () => ({ chutes: 0, pulos: 0, arranques: 0, contras: 0, dano: 0 });
    return {
      hist: [], alvo: 200, k: 0, kCd: 0, j: 0, jCd: 0, d: 0, p: 0, dir: 0, dirT: 0, spId: null, vai: false, erro: 0, conf: 0, pausa: 0,
      plano: JOGADAS[0], planoT: 0, i: -1, notas: [], disputa: true, gana: lerp(0.3, 0.8, m.rng.next()), mao: 0, espera: 0,
      // campo de ensaio: mesma forma da partida, sem eventos e sem consequência
      mm: { cfg: {}, arena: m.arena, phase: 'play', travado: false, sudden: true, hitstop: 0, vento: 0, t: 0, tick: 0, players: [{}, {}], ball: Ball.create(), props: [], pets: [], hazards: [], events: [], stats: [st(), st()], rng: new PJ.RNG(p.side + 77), ev: nada },
      base: { p: [{}, {}], b: Ball.create() },
    };
  }

  /* Tempo para os pés subirem `h` depois do pulo; infinito se não alcança */
  function sobe(p, h) {
    if (h <= 0) return 0;
    const v = p.k.jump * (p.fx.slow > 0 ? 0.72 : 1), q = v * v - 2 * K.GRAV * h;
    return q < 0 ? Infinity : (v - Math.sqrt(q)) / K.GRAV;
  }

  /* A bola estará ao alcance do pé quando a perna esticar? */
  function alcance(p, b, erro) {
    const q = 0.075 + (erro || 0), dx = (b.x - p.x + (b.vx - p.vx) * q) * p.dir / p.s, h = (p.y - b.y - (b.vy - p.vy) * q) / p.s;
    return (dx > 6 && dx < 62 && h < 62 && h > -10) || hypot(dx - 60, h - 34) < 39;
  }

  /* Comandos de uma jogada no instante t; vale no ensaio e em campo */
  function comanda(p, b, J, t, alvo, est, erro) {
    const o = est.o, D = p.dir; let mx = J.mv === 'a' ? (Math.abs(alvo - p.x) > 10 ? Math.sign(alvo - p.x) : 0) : J.mv * D;
    o.j = J.j >= 0 && t >= J.j && t < J.j + 0.3; o.d = !!J.d && t < 0.04; o.k = false;
    if (o.d) mx = J.mv === 'a' ? (alvo > p.x ? 1 : -1) : mx;
    if (est.mira > 0) { est.mira -= est.dt; mx = J.mira * D; }
    else if (J.mira !== null && p.kT < 0 && alcance(p, b, erro)) { o.k = true; est.mira = 0.14; mx = J.mira * D; }
    o.r = mx > 0; o.l = mx < 0; o.p = false; return o;
  }

  const estE = { o: P.semComando(), mira: 0, dt: H };

  /* Joga a jogada J no campo de ensaio e dá uma nota */
  function ensaia(a, side, J, alvo) {
    const mm = a.mm, base = a.base, b = mm.ball, X = (x) => (side === 0 ? x : W.W - x);
    copia(mm.players[0], base.p[0]); copia(mm.players[1], base.p[1]); Object.assign(b, base.b);
    const me = mm.players[side], op = mm.players[1 - side], opV = Math.sign(op.vx) * (Math.abs(op.vx) > 60 ? 1 : 0);
    estE.mira = 0; let tocou = -1, nota = 0, fim = 0; b.last = -1;
    for (let i = 0; i < PASSOS; i++) {
      const t = i * H, c = comanda(me, b, J, t, alvo, estE, 0), v = me.prev; me.prev = me.inp; me.inp = v; Object.assign(v, c);
      const w = op.prev; op.prev = op.inp; op.inp = w; w.j = w.k = w.d = w.p = false; w.r = opV > 0 && t < 0.25; w.l = opV < 0 && t < 0.25;
      mm.tick++; P.step(mm, me, H); P.step(mm, op, H); Phys.playerPlayer(mm, mm.players[0], mm.players[1]);
      Ball.kick(mm, me); Ball.step(mm, H); if (b.last === side && tocou < 0) tocou = t;
      const g = Ball.golDe(b); if (g >= 0) { fim = g === side ? 1 : -1; nota += fim > 0 ? 130 - 40 * t : -170 + 50 * t; break; }
    }
    const bx = X(b.x), mx = X(me.x), d = bx - mx;
    if (!fim) { // o que a bola faz depois que o ensaio acaba
      const o = a.solta || (a.solta = {}), f = mm.arena.fis; o.x = b.x; o.y = b.y; o.vx = b.vx; o.vy = b.vy; o.w = b.w; o.r = K.BALL_R; o.chao = b.chao;
      for (let i = 0; i < 26; i++) {
        Phys.voa(o, f, 0, 0.04); Phys.chao(o, f, 0.04);
        const x = o.x, qx = X(x), t = i * 0.04, alto = W.G - o.y;
        if (Math.abs(x - op.x) < 56 * op.s && alto < 118 * op.s) { nota -= 3; break; }
        if (qx > W.W - W.GW + 6) { nota += alto < W.GH - 20 ? 74 - 26 * t : -4; break; }
        if (Math.abs(x - me.x) < 50 * me.s && alto < 118 * me.s && i > 3) break;
        if (qx < W.GW - 6) { if (alto < W.GH) nota -= 96 - 30 * t; break; }
      }
      nota += (bx - 640) * 0.018 + clamp(side === 0 ? b.vx : -b.vx, -900, 900) * 0.012;
    }
    if (d < 4) nota -= 16 + Math.min(34, -d * 0.12) * (bx < 420 ? 1.5 : 1); // bola nas costas
    nota -= Math.abs(me.x - alvo) * 0.03;
    if (tocou >= 0) nota += a.querTocar ? 40 - tocou * 30 : 5 - tocou * 3;
    if (J.j >= 0 && tocou < 0) nota -= 4; if (J.d) nota -= 3; if (mx < W.GW + 24) nota -= 5;
    return nota;
  }

  /* Tira a fotografia do campo e a adianta até a hora em que a decisão sai */
  function fotografa(m, p, a, ciclo, atraso) {
    const mm = a.mm, base = a.base, h = a.hist[0], f = m.arena.fis; mm.arena = m.arena; mm.vento = m.vento;
    copia(base.p[0], m.players[0]); copia(base.p[1], m.players[1]); Object.assign(base.b, m.ball); const b = base.b;
    b.x = h.x; b.y = h.y; b.vx = h.vx; b.vy = h.vy; b.sp = null; const q = base.p[1 - p.side]; q.x = h.qx; q.y = h.qy; q.vx = h.qv;
    const n = Math.round((atraso + ciclo) / H * PJ.DT), me = base.p[p.side]; b.w = h.w;
    for (let i = 0; i < n; i++) { Phys.voa(b, f, mm.vento, H); Phys.ballStatic(mm, b, H); }
    b.x = clamp(b.x, b.r, W.W - b.r);
    const nc = Math.round(ciclo / H * PJ.DT); for (let i = 0; i < nc; i++) { const v = me.prev; me.prev = me.inp; me.inp = v; Object.assign(v, me.prev, { k: false, d: false, p: false }); P.step(mm, me, H); }
    q.x += q.vx * n * H * 0.7; Phys.playerStatic(mm, q);
  }

  /* Onde esperar a bola: ir disputar ou fechar o caminho do gol */
  function pontoDeEncontro(m, p, a, L, rng) {
    const X = (x) => (p.side === 0 ? x : W.W - x), b = a.base.b, me = a.base.p[p.side], q = a.base.p[1 - p.side], s = p.side === 0 ? 1 : -1;
    const path = preve({ x: X(b.x), y: b.y, vx: b.vx * s, vy: b.vy, w: b.w * s }, 48, m.arena.fis), ex = X(me.x), qx = X(q.x), vmax = p.k.vmax * (p.fx.web > 0 ? 0.45 : p.fx.slow > 0 ? 0.5 : 1);
    let ponto = null, dele = 9;
    for (const c of path) { if (!ponto && c.x > W.GW - 10 && c.h < 78 && Math.abs(c.x - 66 - ex) / vmax <= c.t + 0.05) ponto = c; if (dele > 8 && c.h < 110 && Math.abs(c.x + 60 - qx) / q.k.vmax <= c.t + 0.05) dele = c.t; }
    const meu = ponto ? ponto.t : 9, bx = path[0].x; if (!ponto) ponto = path[path.length - 1];
    // disputa a bola em que chega junto; nas outras, recua e espera: quem se atira em todas leva por cobertura
    a.disputa = meu < dele + 0.02 + 0.06 * a.gana || p.carga > 0 || bx < 380 || bx < ex || b.parada > 0.4;
    let alvo = a.disputa ? ponto.x - 66 : clamp(bx * 0.52 - 20, 150, 560);
    if (bx < ex - 6) alvo = Math.min(alvo, bx - 80); // dá a volta por trás da bola
    return X(clamp(alvo + (1 - L) * rng.range(-46, 46), 40, W.W - W.GW - 40));
  }

  function think(m, p) {
    const a = p.ai || (p.ai = novo(m, p)), dt = PJ.DT, L = p.lvl, rng = m.rng, b = m.ball, q = m.players[1 - p.side];
    const atraso = Math.round(lerp(0.22, 0.025, Math.pow(L, 0.7)) / dt), erro = (1 - L) * 26;
    a.hist.push({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, w: b.w, qx: q.x, qy: q.y, qv: q.vx }); if (a.hist.length > atraso + 1) a.hist.shift();
    for (const k of ['k', 'j', 'd', 'p', 'kCd', 'jCd', 'dirT', 'conf', 'pausa', 'mao']) if (a[k] > 0) a[k] -= dt;

    const cmd = P.semComando();
    if (m.phase !== 'play') { a.k = a.j = a.d = a.p = 0; a.hist.length = 0; a.i = -1; a.planoT = 0; a.plano = JOGADAS[0]; a.alvo = p.x; if (a.est) a.est.mira = 0; return cmd; }

    let mx = 0;
    if (b.sp) { mx = contraGolpe(m, p, a, L, rng); a.i = -1; a.planoT = 9; }
    else {
      const lista = L < 0.3 ? INICIANTE : JOGADAS, total = L < 0.3 ? lista.length : Math.round(lerp(6, JOGADAS.length, clamp(L * 1.25, 0, 1))), porPasso = L > 0.75 ? 2 : 1, ciclo = Math.ceil(total / porPasso);
      if (a.i < 0) { // começa uma rodada de ensaios
        if (a.espera > 0) a.espera--; else {
          fotografa(m, p, a, ciclo, atraso); const e = a.base.b; e.x = clamp(e.x + rng.range(-erro, erro), e.r, W.W - e.r); e.y = Math.min(W.G - e.r, e.y + rng.range(-erro, erro));
          a.querTocar = p.carga > 0; a.novoAlvo = pontoDeEncontro(m, p, a, L, rng); a.i = 0; a.notas.length = 0;
        }
      }
      if (a.i >= 0) {
        for (let k = 0; k < porPasso && a.i < total; k++, a.i++) a.notas.push(ensaia(a, p.side, lista[a.i], a.novoAlvo) + rng.range(-1, 1) * lerp(26, 0.6, Math.sqrt(L)));
        if (a.i >= total) {
          let mel = 0; a.notas.forEach((n, i) => { if (n > a.notas[mel]) mel = i; });
          a.alvo = a.novoAlvo; a.plano = lista[mel]; a.planoT = 0; a.i = -1; a.espera = Math.round(lerp(14, 0, L));
          if (rng.chance((0.5 - L) * 0.55)) a.pausa = rng.range(0.1, 0.34); // hesitação de iniciante
        }
      }
      const e = a.est || (a.est = { o: P.semComando(), mira: 0, dt }), vista = a.hist[0], bola = { x: vista.x + vista.vx * atraso * dt, y: Math.min(W.G - b.r, vista.y + vista.vy * atraso * dt), vx: vista.vx, vy: vista.vy };
      const c = comanda(p, bola, a.plano, a.planoT, a.alvo, e, a.mao > 0 ? 0 : (1 - L) * 0.05 * (a.gana - 0.5)); a.planoT += dt;
      if (a.pausa <= 0) { mx = (c.r ? 1 : 0) - (c.l ? 1 : 0); if (c.k) a.k = 0.05; if (c.j) a.j = 0.03; if (c.d && p.dCd <= 0) a.d = 0.03; }
      usaPoder(m, p, a, L, rng); batida(m, p, q, a, bola, L, rng);
    }
    if (a.dirT > 0) mx = a.dir * p.dir;
    if (p.fx.invert > 0) { if (a.conf <= 0) mx = -mx; } else a.conf = lerp(1.6, 0.25, L);
    cmd.r = mx > 0; cmd.l = mx < 0; cmd.j = a.j > 0; cmd.k = a.k > 0; cmd.d = a.d > 0; cmd.p = a.p > 0;
    return cmd;
  }

  const chuta = (a) => { if (a.kCd <= 0) { a.k = 0.05; a.kCd = 0.24; return true; } return false; };
  const pula = (a, t) => { if (a.jCd <= 0) { a.j = t || 0.28; a.jCd = 0.34; } };

  /* Poder: usa quando está bem para tocar na bola */
  function usaPoder(m, p, a, L, rng) {
    if (p.semPoder || p.energia < 100 || p.carga > 0 || m.tick % 12) return;
    const b = m.ball, q = m.players[1 - p.side], dx = (b.x - p.x) * p.dir, d = hypot(b.x - p.x, b.y - (p.y - 60)), dq = hypot(b.x - q.x, b.y - (q.y - 60)), tipo = PJ.CHAR[p.char].poder;
    const bom = tipo === 'bocarra' ? dx > 0 && dx < 480 : tipo === 'luacheia' ? d < 340 : dx > -20 && d < 270 && d < dq + 60;
    if (bom && rng.chance(0.1 + 0.4 * L)) a.p = 0.05;
  }

  /* Pancada no adversário, quando a bola não está na jogada */
  function batida(m, p, q, a, bola, L, rng) {
    const dr = (q.x - p.x) * p.dir, longe = hypot(bola.x - p.x, bola.y - (p.y - 50)) > 150 * p.s;
    if (dr > 0 && dr < 104 * p.s && Math.abs(q.y - p.y) < 90 && longe && rng.chance((m.cfg.hp ? 0.02 : 0.006) * (0.4 + a.gana) * (0.4 + L))) chuta(a);
  }

  /* Golpe em andamento: posição e hora do contra-ataque. Aqui as contas usam
   * coordenadas espelhadas (a IA sempre defende a esquerda). */
  function contraGolpe(m, p, a, L, rng) {
    const X = (x) => (p.side === 0 ? x : W.W - x), V = (v) => (p.side === 0 ? v : -v), b = m.ball, sp = b.sp;
    const ex = X(p.x), bola = { x: X(b.x), y: b.y, vx: V(b.vx), vy: b.vy }, vai = (alvo) => (Math.abs(alvo - ex) > 9 ? Math.sign(alvo - ex) * p.dir : 0);
    if (sp.owner === p.side) return vai(clamp(bola.x - 120, 200, 940));

    const chave = sp.id + sp.owner + b.rally + ':' + m.stats[0].poderes + m.stats[1].poderes;
    if (a.spId !== chave) { a.spId = chave; a.vai = rng.chance(lerp(0.06, 0.82, L) * Math.pow(0.88, b.rally)); a.erro = lerp(0.085, 0.01, L) * rng.range(-1, 1); a.pulou = false; }
    let pos = vai(clamp(Math.min(bola.x - 200, 250), 150, 300)); if (sp.id === 'ninar' && a.vai) pos = vai(clamp(bola.x - 80, 150, 700));
    if (b.hid) return pos;
    const dx = bola.x - ex, h = p.y - bola.y; let v = Math.max(60, -bola.vx);
    if (sp.id === 'coice' && sp.f === 0) { if (a.vai && 0.5 - sp.t + (dx - 70) / 1720 < 0.05 + a.erro) chuta(a); return pos; }
    if (bola.vx > -40 && sp.id !== 'redemoinho') return pos;
    if (sp.id === 'redemoinho') v = sp.v;
    const tc = (dx - 74 * p.s) / v;
    if (sp.id === 'banzeiro') {
      const tw = (X(sp.wx) - ex) / sp.v;
      if (a.vai && !a.pulou && tw < 0.24 && tw > 0) { a.pulou = true; pula(a, 0.32); }
      if (!p.chao && dx < 118 && dx > -10 && Math.abs(h - 40) < 70) chuta(a);
      return pos;
    }
    const hc = W.G - (bola.y + clamp(bola.vy, -500, 700) * clamp(tc, 0, 0.5)); // altura da bola na chegada
    if (!a.vai) { if (hc > 150 && hc < 300 && tc < 0.25 && tc > 0) pula(a, 0.2); return pos; }
    if (hc < 104) { if (tc < 0.05 + a.erro && dx > -20) chuta(a); }
    else {
      const ts = sobe(p, hc - 52);
      if (p.chao && ts < 1 && tc < ts + 0.05 && tc > 0) pula(a, 0.3);
      if (!p.chao && tc < 0.05 + a.erro && dx > -20) chuta(a);
    }
    return pos;
  }

  PJ.AI = { think, preve, JOGADAS };
})(globalThis.PJ);
