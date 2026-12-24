/* ============================================================================
 * Physics Engine — corpos, contatos, gravidade e impulsos.
 *
 * Solver próprio, só com círculos e segmentos: a bola é um círculo; cada
 * jogador é cabeça + corpo (dois círculos) + pé (círculo ativo durante o
 * chute); as traves são segmentos com espessura. Passo fixo de 1/120 s.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp } = PJ.U, W = PJ.WORLD;

  const K = {
    GRAV: 2350,        // gravidade dos jogadores
    GRAV_BALL: 1180,   // bola mais leve: dá tempo de ler a jogada
    VMAX: 1900,
    BALL_R: 22,
    HEAD_R: 41, HEAD_Y: 82,   // cabeça: raio e altura do centro, a partir do pé
    BODY_R: 25, BODY_Y: 25,
    FOOT_R: 19, HIP_Y: 34,
  };

  /* Ponto do segmento AB mais próximo de P */
  function closest(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return [ax + dx * t, ay + dy * t];
  }

  /* Travessões: o teto do gol é inclinado para a bola nunca ficar presa em cima */
  const BARS = [
    { ax: 0, ay: W.G - W.GH - W.ROOF, bx: W.GW, by: W.G - W.GH, campo: 1 },
    { ax: W.W, ay: W.G - W.GH - W.ROOF, bx: W.W - W.GW, by: W.G - W.GH, campo: -1 },
  ];

  const headOf = (p) => ({ x: p.x, y: p.y - K.HEAD_Y * p.s, r: K.HEAD_R * p.s });
  const bodyOf = (p) => ({ x: p.x, y: p.y - K.BODY_Y * p.s, r: K.BODY_R * p.s });

  /* Bola contra chão, paredes, teto e traves. Devolve true se bateu na trave. */
  function ballStatic(m, b) {
    const f = m.arena.fis, r = b.r;
    let trave = false;

    // chão
    if (b.y > W.G - r) {
      b.y = W.G - r;
      if (b.vy > 0) {
        const imp = b.vy;
        b.vy = -b.vy * f.quique;
        if (-b.vy < 70) b.vy = 0;
        b.vx *= 1 - f.atrito;
        if (imp > 130) m.ev('quique', { x: b.x, y: W.G, f: imp });
      }
      b.chao = true;
    } else b.chao = b.y > W.G - r - 1.5 && Math.abs(b.vy) < 30;

    // teto
    if (b.y < W.CEIL + r) { b.y = W.CEIL + r; if (b.vy < 0) b.vy = -b.vy * 0.5; }

    // travessões
    for (const s of BARS) {
      const [cx, cy] = closest(b.x, b.y, s.ax, s.ay, s.bx, s.by);
      const dx = b.x - cx, dy = b.y - cy, d = Math.sqrt(dx * dx + dy * dy), min = r + W.BAR;
      if (d < min) {
        const nx = d ? dx / d : 0, ny = d ? dy / d : -1;
        b.x = cx + nx * min; b.y = cy + ny * min;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.68 * vn * nx; b.vy -= 1.68 * vn * ny;
          if (-vn > 140) { m.ev('trave', { x: cx, y: cy, f: -vn }); trave = true; }
        }
        if (ny < -0.5 && Math.abs(b.vx) < 90) b.vx += s.campo * 9; // escorre para o campo
      }
    }

    // paredes laterais: dentro do gol é rede (amortece); acima dele, rebate
    const rede = b.y > W.G - W.GH;
    if (b.x < r) { b.x = r; if (b.vx < 0) { if (rede) { if (b.vx < -160) m.ev('rede', { x: 0, y: b.y, f: -b.vx }); b.vx *= -0.12; } else b.vx *= -0.74; } }
    if (b.x > W.W - r) { b.x = W.W - r; if (b.vx > 0) { if (rede) { if (b.vx > 160) m.ev('rede', { x: W.W, y: b.y, f: b.vx }); b.vx *= -0.12; } else b.vx *= -0.74; } }
    return trave;
  }

  /* Jogador contra chão, paredes e traves */
  function playerStatic(m, p) {
    const lado = 30 * p.s;
    if (p.x < lado) { p.x = lado; if (p.vx < 0) p.vx = 0; }
    if (p.x > W.W - lado) { p.x = W.W - lado; if (p.vx > 0) p.vx = 0; }

    for (const s of BARS) {
      for (const c of [headOf(p), bodyOf(p)]) {
        const [cx, cy] = closest(c.x, c.y, s.ax, s.ay, s.bx, s.by);
        const dx = c.x - cx, dy = c.y - cy, d = Math.sqrt(dx * dx + dy * dy), min = c.r + W.BAR;
        if (d < min) {
          const nx = d ? dx / d : s.campo, ny = d ? dy / d : 0;
          p.x += nx * (min - d); p.y += ny * (min - d);
          const vn = p.vx * nx + p.vy * ny;
          if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; }
          if (ny < -0.4) p.vx += s.campo * 26; // ninguém mora em cima do gol
        }
      }
    }

    if (p.y >= W.G) {
      if (!p.chao && p.vy > 260) m.ev('pouso', { x: p.x, y: W.G, f: p.vy, side: p.side });
      p.y = W.G; if (p.vy > 0) p.vy = 0;
      p.chao = true; p.ar = 0;
    } else p.chao = false;
  }

  /* Jogador contra jogador: separa os círculos e troca velocidade no eixo do
   * contato. Quem cai na cabeça do outro quica ("pisão"). */
  function playerPlayer(m, a, b) {
    if (a.fx.lift > 0 || b.fx.lift > 0) return;
    const ca = [headOf(a), bodyOf(a)], cb = [headOf(b), bodyOf(b)];
    ca[0].r *= 0.88; cb[0].r *= 0.88;
    const ma = a.s * a.s, mb = b.s * b.s;
    for (const p of ca) for (const q of cb) {
      let dx = q.x - p.x, dy = q.y - p.y;
      let d = Math.sqrt(dx * dx + dy * dy);
      const min = p.r + q.r;
      if (d >= min) continue;
      if (d < 0.01) { dx = b.side - a.side || 1; dy = 0; d = 1; }
      const nx = dx / d, ny = dy / d, pen = min - d;
      let wa = mb / (ma + mb), wb = ma / (ma + mb);
      if (ny < -0.6 && a.chao) { wa = 0; wb = 1; } else if (ny > 0.6 && b.chao) { wa = 1; wb = 0; }
      a.x -= nx * pen * wa; a.y -= ny * pen * wa;
      b.x += nx * pen * wb; b.y += ny * pen * wb;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) {
        if (ny < -0.7 && b.vy > 220) { b.vy = -430; m.ev('pisao', { x: q.x, y: q.y + q.r, side: b.side }); }
        else if (ny > 0.7 && a.vy > 220) { a.vy = -430; m.ev('pisao', { x: p.x, y: p.y + p.r, side: a.side }); }
        else { a.vx += vn * nx * wa; a.vy += vn * ny * wa; b.vx -= vn * nx * wb; b.vy -= vn * ny * wb; }
      }
      for (let i = 0; i < 2; i++) { // mantém os círculos em dia com a correção
        ca[i].x -= nx * pen * wa; ca[i].y -= ny * pen * wa;
        cb[i].x += nx * pen * wb; cb[i].y += ny * pen * wb;
      }
    }
    if (a.y > W.G) a.y = W.G;
    if (b.y > W.G) b.y = W.G;
  }

  PJ.Phys = { K, BARS, closest, headOf, bodyOf, ballStatic, playerStatic, playerPlayer };
})(globalThis.PJ);
