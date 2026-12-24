/* ============================================================================
 * Mascotes em campo (documento, seção 10): ataque, defesa e recuperação.
 * Cada mascote espera a recarga e age sozinho quando a jogada pede.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { approach, hypot } = PJ.U, W = PJ.WORLD, K = PJ.Phys.K, P = PJ.Player;

  /* Descanso: atrás da linha do próprio gol, à vista do jogador */
  const casa = (side) => (side === 0 ? W.GW + 44 : W.W - W.GW - 44);

  function create(side, id, nivel) {
    const d = PJ.PET[id];
    return { side, id, n: Math.max(0, Math.min(2, (nivel || 1) - 1)), cd: d.cd[0] * 0.45, x: casa(side), y: W.G, dir: side === 0 ? 1 : -1, est: 'casa', t: 0, giro: 0 };
  }

  /* Tira o golpe da bola (se houver) e manda ela para longe do gol */
  function espalma(m, dir, vx, vy) {
    const b = m.ball;
    b.sp = null; b.hid = false; b.r = K.BALL_R; b.vx = dir * vx; b.vy = vy; b.rally = 0;
  }

  const acoes = {
    bode(m, a, p, dt) {
      const b = m.ball, d = PJ.PET.bode, perto = Math.abs(b.x - a.x) < 440 && b.y > W.G - 150;
      if (a.est === 'casa') { if (a.cd <= 0 && !b.sp && !b.hid && perto && (b.x - a.x) * a.dir > -40) { a.est = 'corre'; a.t = 1.5; } return; }
      if (a.est === 'corre') {
        a.t -= dt; a.x += Math.sign(b.x - a.x) * 690 * dt; a.giro += dt * 16;
        if (!b.sp && !b.hid && hypot(b.x - a.x, b.y - (W.G - 34)) < 56) {
          b.vx = a.dir * d.forca[a.n]; b.vy = -300; b.last = a.side; b.como = 'mascote'; b.ox = b.x;
          m.ev('pet', { x: b.x, y: b.y, side: a.side, k: 'bode' }); a.est = 'volta'; a.cd = d.cd[a.n];
        } else if (a.t <= 0) { a.est = 'volta'; a.cd = d.cd[a.n] * 0.5; }
      }
    },
    guine(m, a, p, dt) {
      const d = PJ.PET.guine, q = m.players[1 - a.side];
      if (a.est === 'casa' && a.cd <= 0) { a.est = 'corre'; a.t = 1.6; a.ax = Math.max(W.GW + 80, Math.min(W.W - W.GW - 80, (q.x + p.x) / 2)); }
      if (a.est === 'corre') {
        a.t -= dt; a.x = approach(a.x, a.ax, 460 * dt); a.giro += dt * 18;
        if (Math.abs(a.x - a.ax) < 4 || a.t <= 0) {
          m.props.push({ k: 'ovo', side: a.side, x: a.x, t: 6, T: 6, f: d.forca[a.n] });
          m.ev('pet', { x: a.x, y: W.G - 20, side: a.side, k: 'guine' }); a.est = 'volta'; a.cd = d.cd[a.n];
        }
      }
    },
    tatu(m, a) {
      const b = m.ball, d = PJ.PET.tatu;
      if (a.est !== 'casa' || a.cd > 0 || b.hid) return;
      const linha = a.side === 0 ? W.GW : W.W - W.GW, vindo = b.vx * a.dir < -120, dx = Math.abs(b.x - linha);
      if (vindo && dx < 74 && b.y > W.G - W.GH + 10) {
        a.x = linha + a.dir * 14; a.y = Math.min(W.G, b.y + 24); a.est = 'salva'; a.t = 0.5; a.cd = d.cd[a.n];
        b.x = linha + a.dir * (b.r + 34); espalma(m, a.dir, 560, -430); b.last = a.side; b.como = 'mascote';
        m.stats[a.side].defesas++;
        m.ev('pet', { x: b.x, y: b.y, side: a.side, k: 'tatu' });
      }
    },
    jegue(m, a, p, dt) {
      const b = m.ball, d = PJ.PET.jegue, meio = (b.x - W.W / 2) * a.dir < 0, posto = a.side === 0 ? W.GW + 74 : W.W - W.GW - 74;
      if (a.est === 'casa') { if (a.cd <= 0 && meio) { a.est = 'empaca'; a.t = d.forca[a.n]; m.ev('pet', { x: posto, y: W.G - 40, side: a.side, k: 'jegue' }); } return; }
      if (a.est === 'empaca') {
        a.t -= dt; a.x = approach(a.x, posto, 420 * dt);
        const cx = a.x, cy = W.G - 44, dx = b.x - cx, dy = b.y - cy, dd = hypot(dx, dy), min = 46 + Math.min(b.r, 26);
        if (!b.hid && dd < min && dx * a.dir > -10) {
          const nx = dx / (dd || 1), ny = dy / (dd || 1), vn = b.vx * nx + b.vy * ny;
          b.x = cx + nx * min; b.y = Math.min(W.G - b.r, cy + ny * min);
          if (b.sp) { espalma(m, a.dir, 420, -380); m.stats[a.side].defesas++; } else if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vy -= 1.7 * vn * ny; }
          if (vn < -80) m.ev('toque', { x: b.x, y: b.y, side: a.side, f: -vn, k: 'jegue' });
        }
        if (a.t <= 0) { a.est = 'volta'; a.cd = d.cd[a.n]; }
      }
    },
    vagalume(m, a, p) {
      const d = PJ.PET.vagalume;
      if (a.cd > 0 || m.sudden || p.semPoder || p.energia >= 100 || p.carga > 0) return; // RN: energia parada na morte súbita
      p.energia = Math.min(100, p.energia + d.forca[a.n]); a.cd = d.cd[a.n]; a.est = 'brilha'; a.t = 0.6;
      m.ev('pet', { x: p.x, y: p.y - 150, side: a.side, k: 'vagalume' });
      if (p.energia >= 100) m.ev('cheio', { x: p.x, y: p.y, side: p.side });
    },
    beijaflor(m, a, p) {
      const d = PJ.PET.beijaflor;
      if (a.cd > 0) return;
      const mal = P.RUINS.some((f) => f !== 'lift' && p.fx[f] > 0.5), ferido = m.cfg.hp && p.hp < p.hpMax * 0.7;
      if (!mal && !ferido && p.dizzy < 2.5) return;
      for (const f of P.RUINS) if (f !== 'lift') p.fx[f] = 0;
      p.dizzy = 0; if (m.cfg.hp) p.hp = Math.min(p.hpMax, p.hp + d.forca[a.n]);
      a.cd = d.cd[a.n]; a.est = 'brilha'; a.t = 0.6;
      m.ev('pet', { x: p.x, y: p.y - 150, side: a.side, k: 'beijaflor' });
    },
  };

  const VOADOR = { vagalume: true, beijaflor: true };

  function step(m, dt) {
    for (const a of m.pets) {
      const p = m.players[a.side];
      if (m.phase === 'play') a.cd = Math.max(0, a.cd - dt);
      if (VOADOR[a.id]) { // acompanha o dono pelo ar
        const tx = p.x - p.dir * 62, ty = p.y - 150 - Math.sin(m.t * 3) * 10;
        a.x += (tx - a.x) * Math.min(1, dt * 5); a.y += (ty - a.y) * Math.min(1, dt * 5);
        if (a.t > 0) { a.t -= dt; if (a.t <= 0) a.est = 'casa'; }
      } else if (a.est === 'volta') {
        a.x = approach(a.x, casa(a.side), 330 * dt); a.y = approach(a.y, W.G, 600 * dt); a.giro += dt * 9;
        if (Math.abs(a.x - casa(a.side)) < 2) a.est = 'casa';
      } else if (a.est === 'salva') { a.t -= dt; a.giro += dt * 22; if (a.t <= 0) a.est = 'volta'; }
      if (m.phase === 'play') acoes[a.id](m, a, p, dt);
    }
    // ovo da galinha-d'angola: o rival pisa e escorrega
    for (const o of m.props) {
      if (o.k !== 'ovo' || o.t <= 0) continue;
      const q = m.players[1 - o.side];
      if (q.chao && Math.abs(q.x - o.x) < 26 * q.s && q.fx.stun <= 0) { o.t = 0; P.apply(m, q, 'stun', 0.55 * o.f); q.vy = -200; m.ev('ovo', { x: o.x, y: W.G, side: q.side }); }
    }
  }

  PJ.Pets = { create, step, casa };
})(globalThis.PJ);
