/* ============================================================================
 * Ball Controller — voo da bola, chute, cabeceio, disputa e detecção de gol.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, hypot } = PJ.U, W = PJ.WORLD, Phys = PJ.Phys, K = Phys.K, P = PJ.Player;

  const create = () => ({
    x: W.W / 2, y: 160, vx: 0, vy: 0, r: K.BALL_R, rot: 0, chao: false, hid: false,
    sp: null,               // poder em andamento (abilities.js)
    last: -1, como: '',     // quem tocou por último e de que jeito
    ox: W.W / 2,            // de onde saiu o último toque
    ant: null, tAnt: 9,     // último toque do outro lado, para dar o gol a quem chutou
    rally: 0, preso: 0, parada: 0,
  });

  function reset(b, x, vx) {
    Object.assign(b, { x, y: 130, vx, vy: 0, chao: false, hid: false, sp: null, last: -1, como: '', ox: x, ant: null, tAnt: 9, rally: 0, preso: 0, parada: 0, r: K.BALL_R });
  }

  function toque(b, p, como) {
    if (b.last >= 0 && b.last !== p.side) { b.ant = { como: b.como, ox: b.ox }; b.tAnt = 0; }
    b.last = p.side; b.como = como; b.ox = b.x; b.rally = 0;
  }

  /* Chute: a direção nasce de três coisas que o jogador controla:
   *   – direcional: para a frente sai rasteiro, neutro sai médio, para trás
   *     sai por cobertura;
   *   – estar no ar, que achata o chute (voleio);
   *   – a altura da bola em relação ao pé.                                   */
  function kick(m, p) {
    const b = m.ball;
    if (!P.pePegando(p) || p.kHitB || b.hid || m.phase !== 'play') return;
    const f = P.foot(p), folga = b.sp ? 12 : 3, rr = K.FOOT_R * p.s + b.r + folga;
    const dx = b.x - f.x, dy = b.y - f.y;
    if (dx * dx + dy * dy > rr * rr) return;

    if (b.sp) {
      if (b.sp.owner !== p.side) { p.kHitB = true; PJ.Abilities.counter(m, p); }
      return;
    }
    p.kHitB = true;
    if (p.carga > 0) { PJ.Abilities.launch(m, p); return; }

    const frente = (p.mx || 0) * p.dir;
    let ang = frente > 0 ? 20 : frente < 0 ? 60 : 37;
    if (W.G - p.y > 24) ang -= 22;
    ang += clamp(-dy / rr, -1, 1) * 10;
    const a = (ang * Math.PI) / 180;
    const fera = p.fx.beast > 0;
    const v = p.k.kick * (frente < 0 ? 0.93 : 1) * (p.dT > 0 ? 1.12 : 1) * (fera ? 1.3 : 1) + 0.12 * hypot(b.vx, b.vy);
    b.vx = p.dir * Math.cos(a) * v + p.vx * 0.22;
    b.vy = -Math.sin(a) * v + Math.min(0, p.vy) * 0.12;
    toque(b, p, W.G - p.y > 60 ? 'voleio' : 'chute');
    if (fera) PJ.Abilities.garra(m, p);
    m.hitstop = Math.max(m.hitstop, clamp((v - 800) / 9000, 0, 0.045));
    m.ev('chute', { x: b.x, y: b.y, side: p.side, f: v });
  }

  /* Bola contra cabeça e corpo de um jogador. Devolve true se encostou. */
  function hitPlayer(m, p) {
    const b = m.ball;
    if (b.sp || b.hid) return false;
    let tocou = false;
    const partes = [Phys.headOf(p), Phys.bodyOf(p)];
    for (let i = 0; i < 2; i++) {
      const c = partes[i], cabeca = i === 0;
      let dx = b.x - c.x, dy = b.y - c.y, d = hypot(dx, dy);
      const min = c.r + b.r;
      if (d >= min) continue;
      if (p.carga > 0 && m.phase === 'play' && !P.semControle(p)) { PJ.Abilities.launch(m, p); return true; }
      tocou = true;
      if (d < 0.01) { dx = p.dir; dy = -1; d = 1.41; }
      let nx = dx / d, ny = dy / d;

      // bola pisada: escapa de lado em vez de afundar no chão
      if (ny > 0.45 && b.y > W.G - b.r - 4) {
        const lado = Math.abs(dx) > 3 ? Math.sign(dx) : p.dir;
        b.x += lado * (min - d + 1);
        b.vx = lado * Math.max(240, Math.abs(b.vx));
        toque(b, p, 'corpo');
        continue;
      }

      const pen = min - d;
      b.x += nx * pen; b.y += ny * pen;
      // sem espaço para a bola (parede atrás): quem recua é o jogador
      if (b.x < b.r || b.x > W.W - b.r) { p.x -= nx * pen; b.x = clamp(b.x, b.r, W.W - b.r); }

      const rvx = b.vx - p.vx, rvy = b.vy - p.vy, vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const e = cabeca ? 0.62 : 0.34;
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
        if (cabeca) {
          const forca = clamp(-vn / 520, 0, 1), subindo = p.vy < -90;
          b.vx += p.dir * forca * (46 + (subindo ? 110 + 9 * p.stats.kick : 0) + Math.abs(p.mx || 0) * 60);
          b.vy -= forca * (subindo ? 90 : 20);
        }
        if (-vn > 60) {
          toque(b, p, cabeca ? 'cabeca' : 'corpo');
          m.ev('toque', { x: b.x - nx * b.r, y: b.y - ny * b.r, side: p.side, f: -vn, k: cabeca ? 'cabeca' : 'corpo' });
        }
      }
      // não deixa a bola grudar na testa
      const sai = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
      if (sai < 135) { b.vx += nx * (135 - sai); b.vy += ny * (135 - sai); }
    }
    return tocou;
  }

  function step(m, dt) {
    const b = m.ball, f = m.arena.fis;
    b.tAnt += dt;
    if (b.sp) { PJ.Abilities.stepShot(m, dt); b.rot += clamp(b.vx, -900, 900) * dt * 0.03; return; }

    b.vy += K.GRAV_BALL * f.grav * dt;
    if (m.vento) b.vx += m.vento * dt * (b.chao ? 0.25 : 1);
    b.vx *= 1 - 0.1 * dt;
    if (b.chao) b.vx *= 1 - f.rolo * dt;
    const v = hypot(b.vx, b.vy);
    if (v > K.VMAX) { b.vx *= K.VMAX / v; b.vy *= K.VMAX / v; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.rot += (b.vx / b.r) * dt;
    if (Phys.ballStatic(m, b)) b.bateuTrave = m.t;

    const t0 = hitPlayer(m, m.players[0]);
    const t1 = !b.sp && hitPlayer(m, m.players[1]);
    if (b.sp) return;

    // bola prensada entre os dois: espirra para cima
    if (t0 && t1) {
      b.preso += dt;
      if (b.preso > 0.05) {
        b.vy = -560 - m.rng.range(0, 160); b.vx = m.rng.range(-150, 150); b.preso = 0;
        const topo = Math.min(m.players[0].y - 122 * m.players[0].s, m.players[1].y - 122 * m.players[1].s);
        b.y = Math.min(b.y, topo - b.r);
        m.ev('espirro', { x: b.x, y: b.y });
      }
    } else b.preso = Math.max(0, b.preso - dt * 0.5);
    b.x = clamp(b.x, b.r, W.W - b.r); b.y = Math.min(b.y, W.G - b.r);

    // bola esquecida: se ninguém mexer nela, ela dá um pulinho para o meio
    if (m.phase === 'play' && Math.abs(b.vx) < 14 && b.chao) {
      b.parada += dt;
      if (b.parada > 4) { b.vy = -520; b.vx = (W.W / 2 - b.x) * 0.45; b.parada = 0; m.ev('espirro', { x: b.x, y: b.y }); }
    } else b.parada = 0;
  }

  /* RN-002: devolve o lado que MARCOU (0 ou 1) ou -1. Vale quando a bola passa
   * inteira da linha, por baixo do travessão. */
  function golDe(b) {
    if (b.hid || b.y < W.G - W.GH + b.r * 0.2) return -1;
    if (b.x < W.GW - b.r * 0.85) return 1;
    if (b.x > W.W - W.GW + b.r * 0.85) return 0;
    return -1;
  }

  PJ.Ball = { create, reset, step, kick, golDe, toque };
})(globalThis.PJ);
