/* ============================================================================
 * Obstáculos do modo Assombração (documento, seção 8: "Death Mode").
 * Todo perigo avisa antes de machucar: há sempre um tempo de telégrafo (`av`).
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, approach, hypot } = PJ.U, W = PJ.WORLD, K = PJ.Phys.K, Phys = PJ.Phys, P = PJ.Player;

  const NOMES = {
    raio: 'Raio', morcego: 'Morcegos', espeto: 'Espetos', fogofatuo: 'Fogo-fátuo', porteira: 'Porteira', tremor: 'Tremor de terra',
  };

  /* Cria o controlador de cada perigo pedido na configuração da noite */
  function create(m, lista) {
    return (lista || []).map((k, i) => {
      const h = { k, t: 1.6 + i * 1.3, est: 'espera', x: W.W / 2, y: W.G, vx: 0, vy: 0, d: 1, fase: 0 };
      if (k === 'porteira') { h.x = W.W / 2; h.alt = 0; h.t = 3; }
      if (k === 'espeto') h.xs = [];
      return h;
    });
  }

  const alvo = (m) => (m.rng.chance(0.65) ? m.players[0] : m.players[1]);
  const pega = (m, q, dano, efeito, dur, vy) => {
    if (q.ileso > 0) return false;
    q.ileso = 0.8; P.hurt(m, q, q.chefe ? dano * 0.5 : dano); if (efeito) P.apply(m, q, efeito, dur);
    if (vy) q.vy = vy; m.ev('perigo', { x: q.x, y: q.y - 60, side: q.side }); return true;
  };
  const perto = (q, x, y, r) => [Phys.headOf(q), Phys.bodyOf(q)].some((c) => hypot(c.x - x, c.y - y) < c.r + r);

  const passo = {
    raio(m, h, dt) {
      h.t -= dt;
      if (h.est === 'espera' && h.t <= 0) { h.est = 'aviso'; h.t = 0.95; h.x = clamp(alvo(m).x + m.rng.range(-60, 60), W.GW + 30, W.W - W.GW - 30); m.ev('aviso', { x: h.x, y: W.G, k: 'raio' }); }
      else if (h.est === 'aviso' && h.t <= 0) {
        h.est = 'cai'; h.t = 0.22; m.ev('raio', { x: h.x, y: W.G });
        for (const q of m.players) if (Math.abs(q.x - h.x) < 34 + 24 * q.s) pega(m, q, 14, 'stun', 0.7, -260);
        const b = m.ball; if (!b.sp && !b.hid && Math.abs(b.x - h.x) < 52) { b.vy = -760; b.vx += m.rng.range(-220, 220); }
      } else if (h.est === 'cai' && h.t <= 0) { h.est = 'espera'; h.t = m.rng.range(2.6, 4.4); }
    },
    morcego(m, h, dt) {
      if (h.est === 'espera') { h.t -= dt; if (h.t <= 0) { h.est = 'voa'; h.d = m.rng.chance(0.5) ? 1 : -1; h.x = h.d > 0 ? -30 : W.W + 30; h.y0 = W.G - m.rng.range(120, 250); h.fase = 0; m.ev('aviso', { x: h.d > 0 ? 30 : W.W - 30, y: h.y0, k: 'morcego' }); } return; }
      h.fase += dt; h.x += h.d * 330 * dt; h.y = h.y0 + Math.sin(h.fase * 5) * 46;
      const some = () => { h.est = 'espera'; h.t = m.rng.range(1.8, 3.6); };
      for (const q of m.players) {
        if (P.pePegando(q)) { const f = P.foot(q); if (hypot(f.x - h.x, f.y - h.y) < 44) { m.ev('espanta', { x: h.x, y: h.y }); return some(); } }
        if (perto(q, h.x, h.y, 14) && pega(m, q, 8, null, 0, -200)) q.vx += h.d * 260;
      }
      const b = m.ball; if (!b.sp && !b.hid && hypot(b.x - h.x, b.y - h.y) < b.r + 18) { b.vx = h.d * 420; b.vy = -260; m.ev('espanta', { x: h.x, y: h.y }); return some(); }
      if (h.x < -60 || h.x > W.W + 60) some();
    },
    espeto(m, h, dt) {
      h.t -= dt;
      if (h.est === 'espera' && h.t <= 0) {
        h.est = 'aviso'; h.t = 0.85; const c = alvo(m).x;
        h.xs = [c, c + 150 * (m.rng.chance(0.5) ? 1 : -1), W.W - c].map((x) => clamp(x, W.GW + 50, W.W - W.GW - 50));
        for (const x of h.xs) m.ev('aviso', { x, y: W.G, k: 'espeto' });
      } else if (h.est === 'aviso' && h.t <= 0) { h.est = 'fora'; h.t = 1.1; m.ev('espeto', { x: h.xs[0], y: W.G }); }
      else if (h.est === 'fora') {
        for (const x of h.xs) for (const q of m.players) if (Math.abs(q.x - x) < 26 + 18 * q.s && q.y > W.G - 58) pega(m, q, 10, null, 0, -520);
        if (h.t <= 0) { h.est = 'espera'; h.t = m.rng.range(2.4, 4); }
      }
    },
    fogofatuo(m, h, dt) {
      if (h.est === 'espera') { h.t -= dt; if (h.t <= 0) { h.est = 'segue'; h.t = 9; h.x = m.rng.chance(0.5) ? W.GW + 40 : W.W - W.GW - 40; h.y = W.G - 260; m.ev('aviso', { x: h.x, y: h.y, k: 'fogofatuo' }); } return; }
      h.t -= dt; h.fase += dt;
      const q = m.players[0], dx = q.x - h.x, dy = q.y - 80 - h.y, d = hypot(dx, dy) || 1;
      h.x += (dx / d) * 118 * dt; h.y += (dy / d) * 92 * dt + Math.sin(h.fase * 4) * 0.5;
      const some = () => { h.est = 'espera'; h.t = m.rng.range(2.5, 4.5); };
      for (const g of m.players) {
        if (P.pePegando(g)) { const f = P.foot(g); if (hypot(f.x - h.x, f.y - h.y) < 46) { m.ev('espanta', { x: h.x, y: h.y }); return some(); } }
        if (perto(g, h.x, h.y, 12) && pega(m, g, 7, 'burn', 1.3)) return some();
      }
      if (h.t <= 0) some();
    },
    porteira(m, h, dt) {
      const ALT = 104;
      h.t -= dt;
      if (h.est === 'espera' && h.t <= 0) { h.est = 'aviso'; h.t = 0.8; m.ev('aviso', { x: h.x, y: W.G, k: 'porteira' }); }
      else if (h.est === 'aviso' && h.t <= 0) { h.est = 'fora'; h.t = 3.4; m.ev('porteira', { x: h.x, y: W.G }); }
      else if (h.est === 'fora' && h.t <= 0) { h.est = 'espera'; h.t = 3.2; }
      h.alt = approach(h.alt, h.est === 'fora' ? ALT : 0, 620 * dt);
      if (h.alt < 4) return;
      const L = 15, topo = W.G - h.alt;
      const bate = (o, r, e) => { // círculo contra retângulo em pé
        const cx = clamp(o.x, h.x - L, h.x + L), cy = Math.max(o.y, topo), dx = o.x - cx, dy = o.y - cy, d = hypot(dx, dy);
        if (d >= r) return null;
        if (d < 0.01) return { nx: 0, ny: -1, pen: r + (o.y - topo) };
        return { nx: dx / d, ny: dy / d, pen: r - d };
      };
      const b = m.ball;
      if (!b.hid) {
        const c = bate(b, Math.min(b.r, 26)); if (c) {
          b.x += c.nx * c.pen; b.y += c.ny * c.pen; const vn = b.vx * c.nx + b.vy * c.ny;
          if (b.sp) { const vx = b.vx; b.sp = null; b.r = K.BALL_R; b.vx = -vx * 0.5; b.vy = -260; } else if (vn < 0) { b.vx -= 1.7 * vn * c.nx; b.vy -= 1.7 * vn * c.ny; }
          if (vn < -120) m.ev('trave', { x: b.x, y: b.y, f: -vn });
        }
      }
      for (const q of m.players) for (const parte of [Phys.headOf(q), Phys.bodyOf(q)]) {
        const c = bate(parte, parte.r); if (!c) continue;
        q.x += c.nx * c.pen; q.y = Math.min(W.G, q.y + c.ny * c.pen);
        const vn = q.vx * c.nx + q.vy * c.ny; if (vn < 0) { q.vx -= vn * c.nx; q.vy -= vn * c.ny; }
        if (c.ny < -0.8) { q.ar = 0; q.chao = true; q.pulando = false; }
      }
    },
    tremor(m, h, dt) {
      h.t -= dt;
      if (h.est === 'espera' && h.t <= 0) { h.est = 'aviso'; h.t = 1.0; m.ev('aviso', { x: W.W / 2, y: W.G, k: 'tremor' }); }
      else if (h.est === 'aviso' && h.t <= 0) {
        h.est = 'espera'; h.t = m.rng.range(5.5, 8); m.ev('tremor', { x: W.W / 2, y: W.G });
        for (const q of m.players) if (q.chao && !q.chefe) pega(m, q, 9, null, 0, -430);
        const b = m.ball; if (b.chao && !b.sp) b.vy = -520;
      }
    },
  };

  function step(m, dt) { if (m.phase === 'play') for (const h of m.hazards) passo[h.k](m, h, dt); }

  PJ.Hazards = { create, step, NOMES };
})(globalThis.PJ);
