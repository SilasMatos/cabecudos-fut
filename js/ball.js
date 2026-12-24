/* ============================================================================
 * Ball Controller — voo da bola, chute, cabeceio, disputa e detecção de gol.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, hypot } = PJ.U, W = PJ.WORLD, Phys = PJ.Phys, K = Phys.K, P = PJ.Player;

  const create = () => ({
    x: W.W / 2, y: 160, vx: 0, vy: 0, r: K.BALL_R, rot: 0, chao: false, hid: false,
    w: 0,                   // giro, em rad/s (positivo: sentido do relógio)
    redeT: 0,               // a rede ainda está segurando a bola
    sp: null,               // poder em andamento (abilities.js)
    last: -1, como: '',     // quem tocou por último e de que jeito
    ox: W.W / 2,            // de onde saiu o último toque
    ant: null, tAnt: 9,     // último toque do outro lado, para dar o gol a quem chutou
    rally: 0, parada: 0,
    preso: 0,               // há quanto tempo está espremida; negativo: escapando do aperto
  });

  function reset(b, x, vx) {
    Object.assign(b, { x, y: 130, vx, vy: 0, w: 0, redeT: 0, chao: false, hid: false, sp: null, last: -1, como: '', ox: x, ant: null, tAnt: 9, rally: 0, preso: 0, parada: 0, r: K.BALL_R });
  }

  function toque(b, p, como) {
    if (b.last >= 0 && b.last !== p.side) { b.ant = { como: b.como, ox: b.ox }; b.tAnt = 0; }
    b.last = p.side; b.como = como; b.ox = b.x; b.rally = 0;
  }

  /* Chute: a direção nasce de três coisas que o jogador controla:
   *   – direcional: para a frente sai rasteiro, neutro sai médio, para trás
   *     sai por cobertura;
   *   – estar no ar, que achata o chute (voleio);
   *   – a altura da bola em relação ao pé.
   * A força soma a perna, a corrida e parte da pancada que a bola já trazia. O
   * mesmo gesto dá o efeito: rasteiro e voleio saem girando para a frente e
   * mergulham; a cavadinha sai girando para trás, flutua e trava no quique.  */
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

    const frente = (p.mx || 0) * p.dir, noAr = W.G - p.y > 24, porBaixo = clamp(-dy / rr, -1, 1);
    const ang = (frente > 0 ? 19 : frente < 0 ? 59 : 36) - (noAr ? 22 : 0) + porBaixo * 10;
    const a = (ang * Math.PI) / 180, cx = p.dir * Math.cos(a), cy = -Math.sin(a), fera = p.fx.beast > 0;
    const contra = Math.max(0, -(b.vx * cx + b.vy * cy)), embalo = Math.max(0, p.vx * p.dir);
    const v = p.k.kick * (frente < 0 ? 0.92 : 1) * (p.dT > 0 ? 1.12 : 1) * (fera ? 1.3 : 1) + 0.24 * contra + 0.16 * embalo;
    b.vx = cx * v + p.vx * 0.08;
    b.vy = cy * v + Math.min(0, p.vy) * 0.12;
    const giro = (frente > 0 ? 11 : frente < 0 ? -20 : -7) + (noAr ? (frente < 0 ? 6 : 13) : 0) - porBaixo * 7;
    b.w = clamp(p.dir * giro * p.k.efeito, -K.GIRO, K.GIRO);
    Phys.limita(b);
    toque(b, p, W.G - p.y > 60 ? 'voleio' : 'chute');
    if (fera) PJ.Abilities.garra(m, p);
    m.hitstop = Math.max(m.hitstop, clamp((v - 860) / 9000, 0, 0.045));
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

      const pen = Math.min(min - d, 16); // sobreposição grande se desfaz em poucos passos, sem salto
      b.x += nx * pen; b.y += ny * pen;
      // sem espaço para a bola (parede atrás): quem recua é o jogador
      if (b.x < b.r || b.x > W.W - b.r) { p.x -= nx * pen; b.x = clamp(b.x, b.r, W.W - b.r); }

      /* Cabeça: rebate firme e, no pulo, a testada empurra para onde o jogador
       * aponta (frente: para baixo; trás: para o alto). Corpo: amortece, então a
       * bola lenta fica perto do pé na corrida. */
      const vale = m.phase === 'play', vy = cabeca && p.vy < 0 ? p.vy * K.IMPULSO : p.vy, lento = !vale || hypot(b.vx - p.vx, b.vy - vy) < 260;
      const antes = hypot(b.vx, b.vy);
      const f = Phys.choque(b, nx, ny, p.vx, vy, lento ? 0.12 : cabeca ? K.TESTA : K.PEITO, cabeca ? 0.3 : 0.22);
      if (f > 0) {
        if (cabeca && vale) {
          const forca = clamp(f / 520, 0, 1), subindo = p.vy < -90, frente = (p.mx || 0) * p.dir;
          b.vx += p.dir * forca * (40 + (subindo ? 70 + 8 * p.stats.kick : 0) + (frente > 0 ? 50 : 0));
          b.vy += forca * ((subindo ? -90 : -20) + (frente > 0 && subindo ? 100 : frente < 0 ? -110 : 0));
        }
        if (f > 60) {
          toque(b, p, cabeca ? 'cabeca' : 'corpo');
          const faz = m.t - p.tToque; // toques colados contam como um só
          if (!(faz >= 0 && faz < 0.08) && (vale || f > 260)) { p.tToque = m.t; m.ev('toque', { x: b.x - nx * b.r, y: b.y - ny * b.r, side: p.side, f, k: cabeca ? 'cabeca' : 'corpo' }); }
        }
      }
      // corrida e arranque empurram a bola, mas só até certo ponto: canhão é o pé
      if (vale) { const teto = Math.max(cabeca ? K.TETO_CAB + 26 * p.stats.kick : K.TETO_CORPO, antes * 0.88), v = hypot(b.vx, b.vy); if (v > teto) { const q = (teto + (v - teto) * 0.3) / v; b.vx *= q; b.vy *= q; } }
      // não deixa a bola grudar na testa
      const min2 = !vale ? 0 : cabeca ? 135 : 85, sai = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
      if (sai < min2) { b.vx += nx * (min2 - sai); b.vy += ny * (min2 - sai); }
      Phys.limita(b);
    }
    return tocou;
  }

  /* Quanto a bola está dentro de um jogador (negativo: a distância que falta) */
  const dentro = (b, p) => { let f = -99; for (const c of [Phys.headOf(p), Phys.bodyOf(p)]) f = Math.max(f, c.r + b.r - hypot(b.x - c.x, b.y - c.y)); return f; };

  /* Bola prensada entre os dois, no chão ou no vão das cabeças. Ela segura os
   * corpos afastados, como qualquer coisa sólida; se o empurra-empurra
   * continua, espirra para o alto. */
  function aperto(m, b, p0, p1, dt) {
    const f0 = dentro(b, p0), f1 = dentro(b, p1);
    if (f0 < -12 || f1 < -12) { b.preso = Math.max(0, b.preso - dt * 0.5); return; }
    for (const [p, f] of [[p0, f0], [p1, f1]]) if (f > 1) { const lado = Math.sign(p.x - b.x) || (p.side ? 1 : -1); p.x += lado * Math.min(f, 6); if (p.vx * lado < 0) p.vx *= 0.7; }
    b.preso += dt;
    if (b.preso > 0.104) {
      b.vy = -760 - m.rng.range(0, 160); b.vx = m.rng.range(-150, 150); b.w = b.vx * 0.05; b.preso = -0.2;
      m.ev('espirro', { x: b.x, y: b.y });
    }
  }

  function step(m, dt) {
    const b = m.ball, f = m.arena.fis;
    b.tAnt += dt;
    if (b.sp) { PJ.Abilities.stepShot(m, dt); b.w = clamp(b.vx * 0.03, -27, 27); b.rot += b.w * dt; return; }

    Phys.limita(b);
    Phys.voa(b, f, m.vento ? m.vento * (b.chao ? 0.25 : 1) : 0, dt);
    b.rot += b.w * dt;
    if (Phys.ballStatic(m, b, dt)) b.bateuTrave = m.t;

    if (b.preso < 0) b.preso = Math.min(0, b.preso + dt); // espirrou: passa um instante pela frente dos dois
    else {
      const [p0, p1] = m.players;
      hitPlayer(m, p0); if (!b.sp) hitPlayer(m, p1);
      if (b.sp) return;
      aperto(m, b, p0, p1, dt);
    }
    b.x = clamp(b.x, b.r, W.W - b.r); b.y = Math.min(b.y, W.G - b.r);

    // bola esquecida: se ninguém mexer nela, ela dá um pulinho para o meio
    if (m.phase === 'play' && Math.abs(b.vx) < 14 && b.chao) {
      b.parada += dt;
      if (b.parada > 4) { b.vy = -560; b.vx = (W.W / 2 - b.x) * 0.45; b.parada = 0; m.ev('espirro', { x: b.x, y: b.y }); }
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
