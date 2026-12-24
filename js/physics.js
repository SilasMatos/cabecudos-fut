/* ============================================================================
 * Physics Engine — corpos, contatos, gravidade e impulsos.
 *
 * Solver próprio, só com círculos e segmentos: a bola é um círculo; cada
 * jogador é cabeça + corpo (dois círculos) + pé (círculo ativo durante o
 * chute); as traves são segmentos com espessura. Passo fixo de 1/120 s.
 *
 * A bola é um corpo rígido de verdade: tem velocidade (vx, vy) e giro (w, em
 * rad/s, positivo no sentido do relógio). O giro nasce do atrito em cada
 * contato e do jeito do chute, e muda duas coisas:
 *   – no ar, ela faz curva (efeito Magnus): girando para trás, flutua;
 *     girando para a frente, mergulha;
 *   – no quique, ela trava, escorrega ou dispara, conforme o giro.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, approach } = PJ.U, W = PJ.WORLD;

  const K = {
    GRAV: 2350,        // gravidade dos jogadores
    GRAV_BALL: 1500,   // a da bola é menor: dá tempo de ler a jogada
    ARRASTO: 0.00019,  // resistência do ar: cresce com o quadrado da velocidade
    MAGNUS: 0.0105,    // quanto o giro entorta a trajetória
    GIRO: 46,          // giro máximo, em rad/s
    MU: 0.17,          // atrito básico da bola com o campo
    VMAX: 2000,
    REDE: 34,          // folga da rede: onde a bola começa a ser segurada
    TESTA: 0.42,       // quanto a bola devolve ao bater na cabeça
    PEITO: 0.32,       // …e no corpo
    IMPULSO: 0.42,     // quanto do pulo passa para a bola no cabeceio
    TETO_CAB: 780,     // velocidade até onde uma testada leva a bola (mais a força do chute)…
    TETO_CORPO: 720,   // …e uma peitada: correr contra a bola não pode valer mais que chutar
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

  /* Voo livre: gravidade, vento, resistência do ar e efeito. Vale para a bola em
   * campo e para as contas da IA, que assim nunca discordam. */
  function voa(b, fis, vento, dt) {
    const w = b.w || 0, v = Math.sqrt(b.vx * b.vx + b.vy * b.vy), freio = 1 - Math.min(0.5, K.ARRASTO * v * dt);
    const ax = vento - K.MAGNUS * w * b.vy, ay = K.GRAV_BALL * fis.grav + K.MAGNUS * w * b.vx;
    b.vx = (b.vx + ax * dt) * freio; b.vy = (b.vy + ay * dt) * freio; b.w = w * (1 - 0.3 * dt);
    b.x += b.vx * dt; b.y += b.vy * dt;
  }

  /* Choque da bola com uma superfície de normal (nx, ny) que se move a (sx, sy).
   *   e: quanto da pancada volta · mu: atrito
   * O atrito age no ponto de contato e troca velocidade por giro (esfera oca:
   * I = 2/3·m·r²), sem nunca passar do que o aperto permite. Devolve a força. */
  function choque(b, nx, ny, sx, sy, e, mu) {
    const rx = b.vx - sx, ry = b.vy - sy, vn = rx * nx + ry * ny;
    if (vn >= 0) return 0;
    const J = -(1 + e) * vn, tx = -ny, ty = nx, u = rx * tx + ry * ty - b.w * b.r, a = clamp(-0.4 * u, -mu * J, mu * J);
    b.vx += J * nx + a * tx; b.vy += J * ny + a * ty;
    b.w = clamp(b.w - (1.5 * a) / b.r, -K.GIRO, K.GIRO);
    return -vn;
  }

  const limita = (b) => { const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy); if (v > K.VMAX) { b.vx *= K.VMAX / v; b.vy *= K.VMAX / v; } };

  /* Velocidade escrita na mão (bicho, assombração, fim de golpe): solta da rede e
   * com um giro que combina com o rumo, para o efeito não entortar a jogada. */
  function manda(b, vx, vy, giro) { b.vx = vx; b.vy = vy; b.w = clamp(giro == null ? vx * 0.012 : giro, -K.GIRO, K.GIRO); b.redeT = 0; b.preso = 0; }

  /* Chão: quica perdendo mais quando bate mais forte; devagar, rola até parar */
  const piso = (f) => K.MU + 2.4 * f.atrito;
  function chao(b, f, dt) {
    const y = W.G - b.r; let imp = 0;
    if (b.y > y) {
      b.y = y;
      if (b.vy > 0) {
        imp = b.vy; const e = f.quique * (1 - Math.min(0.16, imp * 0.00012));
        if (imp * e < 80) b.vy = 0; else { choque(b, 0, -1, 0, 0, e, piso(f)); b.vx *= 1 - 0.5 * f.atrito; }
      }
      b.chao = true;
    } else b.chao = b.y > y - 1.5 && Math.abs(b.vy) < 30;
    if (b.chao && b.vy === 0) { // rolando: o atrito acerta o giro e o gramado segura
      const max = (piso(f) + 0.35) * K.GRAV_BALL * dt, a = clamp(-0.4 * (b.vx - b.w * b.r), -max, max);
      b.vx += a; b.w -= (1.5 * a) / b.r;
      b.vx = approach(b.vx, 0, (26 + 110 * f.rolo) * dt) * (1 - 0.3 * f.rolo * dt);
      if (!b.vx) b.w = approach(b.w, 0, 60 * dt);
    }
    return imp;
  }

  /* Bola contra chão, paredes, teto, traves e rede. Devolve true se bateu na trave. */
  function ballStatic(m, b, dt) {
    const f = m.arena.fis, r = b.r, imp = chao(b, f, dt || PJ.DT);
    let trave = false;
    if (imp > 130) m.ev('quique', { x: b.x, y: W.G, f: imp });

    // teto
    if (b.y < W.CEIL + r) { b.y = W.CEIL + r; if (b.vy < 0) b.vy = -b.vy * 0.4; }

    // travessões: a ponta é de ferro; o resto é a rede de cima, que amortece
    for (const s of BARS) {
      const [cx, cy] = closest(b.x, b.y, s.ax, s.ay, s.bx, s.by);
      const dx = b.x - cx, dy = b.y - cy, d = Math.sqrt(dx * dx + dy * dy), min = r + W.BAR;
      if (d < min) {
        const nx = d ? dx / d : 0, ny = d ? dy / d : -1, ferro = Math.abs(cx - s.bx) < 12;
        b.x = cx + nx * min; b.y = cy + ny * min;
        const bateu = choque(b, nx, ny, 0, 0, ferro ? 0.66 : ny > 0 ? 0.08 : 0.42, ferro ? 0.14 : 0.3);
        if (bateu > 140) { if (ferro) { m.ev('trave', { x: cx, y: cy, f: bateu }); trave = true; } else m.ev('rede', { x: cx, y: cy, f: bateu * 0.5 }); }
        if (ny < -0.5 && Math.abs(b.vx) < 90) b.vx += s.campo * 9; // escorre para o campo
      }
    }

    // fundo do gol: a rede cede, freia e devolve só um tiquinho
    for (const s of BARS) {
      const c = s.campo, x = c > 0 ? b.x : W.W - b.x, dentro = b.y > W.G - W.GH;
      if (dentro && x < r + K.REDE && x < W.GW) {
        const p = r + K.REDE - x, q = b.redeT > 0; b.redeT = 0.12;
        if (!q && b.vx * c < -150) m.ev('rede', { x: c > 0 ? 0 : W.W, y: b.y, f: -b.vx * c });
        const h = dt || PJ.DT;
        if (b.vx * c < 70) b.vx = b.vx * Math.max(0, 1 - 34 * h) + c * p * 620 * h;
        if (b.vx * c > 70) b.vx = c * 70;
        b.vy *= 1 - 5 * h; b.w *= 1 - 9 * h;
      }
      if (x < r) { b.x = c > 0 ? r : W.W - r; if (b.vx * c < 0) b.vx *= dentro ? -0.05 : -0.62; }
    }
    if (b.redeT > 0) b.redeT -= dt || PJ.DT;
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
          if (ny < -0.4 && p.vx * s.campo < 190) p.vx = s.campo * 190; // ninguém mora em cima do gol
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

  PJ.Phys = { K, BARS, closest, headOf, bodyOf, voa, choque, manda, chao, limita, ballStatic, playerStatic, playerPlayer };
})(globalThis.PJ);
