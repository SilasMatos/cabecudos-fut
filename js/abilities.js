/* ============================================================================
 * Ability System — um poder por personagem, contra-ataque e efeitos
 * (documento, seção 5).
 *
 * Fluxo: sanfona cheia → tecla de poder → 8 s de "carga" → o próximo toque na
 * bola dispara o golpe. Dois poderes agem na hora (tipo 'ja').
 * Enquanto a bola carrega um poder (ball.sp), a física comum fica suspensa e
 * quem manda na trajetória é a função `passo` de cada golpe.
 *
 *   – chutou a bola na hora certa → contra-ataque: ela volta mais rápida;
 *   – levou no corpo             → sofre o efeito, mas pode ter salvado o gol.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, lerp, approach, hypot } = PJ.U, W = PJ.WORLD, Phys = PJ.Phys, K = Phys.K, P = PJ.Player;

  const defs = {};
  const def = (id, o) => { defs[id] = Object.assign({ id, tipo: 'bola' }, o); };

  const vel = (sp) => (sp.enc ? 1.15 : 1);   // despertado: golpe mais rápido…
  const dur = (sp) => (sp.enc ? 1.35 : 1);   // …e efeito mais longo

  /* Velocidade para acertar o gol adversário a uma altura `alt` do chão */
  function mira(sp, b, alt) {
    const gx = sp.d > 0 ? W.W - W.GW * 0.4 : W.GW * 0.4, gy = W.G - alt;
    const dx = gx - b.x, dy = gy - b.y, d = hypot(dx, dy) || 1;
    return [(dx / d) * sp.v, (dy / d) * sp.v];
  }
  const dispara = (m, b, sp, v, alt) => {
    sp.v = v * vel(sp); [b.vx, b.vy] = mira(sp, b, alt);
    m.ev('dispara', { x: b.x, y: b.y, side: sp.owner, k: sp.id });
  };
  const anda = (b, dt) => { b.x += b.vx * dt; b.y += b.vy * dt; };

  function empurra(q, sp, f, vy) { const s2 = q.s * q.s; q.vx += (sp.d * f) / s2; q.vy = Math.min(q.vy, (vy == null ? -220 : vy) / q.s); q.kT = -1; }

  /* Fim do golpe: a bola volta à física comum */
  function solta(m, vx, vy) {
    const b = m.ball, sp = b.sp;
    b.sp = null; b.hid = false; b.r = K.BALL_R;
    Phys.manda(b, sp.d * vx, vy); b.y = Math.min(b.y, W.G - b.r);
  }

  /* ---------------------------------------------------------------- golpes -- */

  def('laco', {
    nome: 'Laço de Boi Brabo', cat: 'Restrição',
    desc: 'Laça a bola, roda no ar e arremessa. Quem leva fica amarrado.',
    dica: 'Vem de cima para baixo: espere descer e chute.',
    lanca(m, p, b, sp) { sp.max = 3; sp.a = Math.atan2(b.y - (p.y - 150 * p.s), b.x - p.x); },
    passo(m, b, sp, dt) {
      if (sp.f === 0) {
        const p = m.players[sp.owner];
        if (P.semControle(p)) { solta(m, 0, 0); return; }
        sp.a += sp.d * 21 * dt;
        const R = 34 + 40 * Math.min(1, sp.t * 3), q = Math.min(1, dt * 20);
        b.x = lerp(b.x, p.x + Math.cos(sp.a) * R, q);
        b.y = lerp(b.y, p.y - 158 * p.s + Math.sin(sp.a) * R * 0.5, q);
        b.vx = b.vy = 0;
        if (sp.t > 0.5) { sp.f = 1; dispara(m, b, sp, 1100, sp.alto ? 110 : 62); }
      } else anda(b, dt);
    },
    acerta(m, q, b, sp) { P.apply(m, q, 'bind', 1.6 * dur(sp)); empurra(q, sp, 200); solta(m, 230, -330); },
  });

  def('renda', {
    nome: 'Renda de Bilro', cat: 'Defesa',
    desc: 'O chute arrasta uma renda que enreda o rival, e outra fecha o seu gol por 5 segundos.',
    dica: 'A renda do gol aguenta duas boladas. Gaste as duas.',
    lanca(m, p, b, sp) {
      sp.max = 3; sp.px = b.x; sp.py = b.y; dispara(m, b, sp, 860, sp.alto ? 110 : 70);
      m.props = m.props.filter((o) => !(o.k === 'renda' && o.side === p.side));
      m.props.push({ k: 'renda', side: p.side, x: p.side === 0 ? W.GW : W.W - W.GW, t: 5 * dur(sp), n: sp.enc ? 3 : 2 });
    },
    passo(m, b, sp, dt) {
      sp.px += b.vx * dt; sp.py += b.vy * dt;
      b.x = sp.px; b.y = sp.py + Math.sin(sp.t * 16) * 20 * Math.min(1, sp.t * 5);
    },
    acerta(m, q, b, sp) { P.apply(m, q, 'web', 1.8 * dur(sp)); empurra(q, sp, 170); solta(m, 190, -300); },
  });

  def('redemoinho', {
    nome: 'Redemoinho', cat: 'Trajetória',
    desc: 'A bola vira um pé de vento que suspende e solta quem estiver na frente.',
    dica: 'O vento pega de longe: chute quando a bola passar na frente dele.',
    lanca(m, p, b, sp) { sp.max = 3.4; sp.v = 530 * vel(sp); sp.cx = b.x; sp.cy = b.y; sp.a = 0; m.ev('dispara', { x: b.x, y: b.y, side: sp.owner, k: sp.id }); },
    passo(m, b, sp, dt) {
      sp.cx += sp.d * sp.v * dt; sp.cy = approach(sp.cy, W.G - 98, 420 * dt); sp.a += sp.d * 12 * dt;
      const R = Math.min(54, sp.t * 190);
      b.x = sp.cx + Math.cos(sp.a) * R; b.y = sp.cy + Math.sin(sp.a) * R;
      b.vx = sp.d * sp.v; b.vy = 0;
    },
    toca: (m, q, b, sp) => Math.abs(q.x - sp.cx) < 46 + 20 * q.s && q.y > W.G - 190 && sp.t > 0.12,
    acerta(m, q, b, sp) {
      empurra(q, sp, 90, -100); q.s > 1.2 ? P.apply(m, q, 'stun', 0.9 * dur(sp)) : P.apply(m, q, 'lift', 0.95 * dur(sp));
      solta(m, 300, -390);
    },
  });

  def('pevirado', {
    nome: 'Pé Virado', cat: 'Controle',
    desc: 'A bola vai, volta e vai de novo. Quem leva fica com esquerda e direita trocadas.',
    dica: 'Não chute na ida. Espere ela voltar e partir de novo.',
    lanca(m, p, b, sp) { sp.max = 3; dispara(m, b, sp, 880, sp.alto ? 125 : 75); },
    passo(m, b, sp, dt) {
      if (sp.f === 0 && sp.t > 0.3) { sp.f = 1; b.vx = -sp.d * 430; b.vy = -b.vy * 0.3; m.ev('vira', { x: b.x, y: b.y, side: sp.owner }); }
      else if (sp.f === 1 && sp.t > 0.62) { sp.f = 2; dispara(m, b, sp, 1280, sp.alto ? 105 : 62); }
      anda(b, dt);
    },
    acerta(m, q, b, sp) { P.apply(m, q, 'invert', 3.4 * dur(sp)); empurra(q, sp, 180); solta(m, 260, -360); },
  });

  def('fogo', {
    nome: 'Fogo Corredor', cat: 'Elemental',
    desc: 'Serpenteia pelo campo deixando brasa no chão. Quem queima não para de pular.',
    dica: 'Ela sobe e desce: ataque quando estiver embaixo.',
    /* A cobra parte de onde a bola está: `a` é o ponto da onda nessa altura e `y0`, o que passa da crista, some aos poucos */
    lanca(m, p, b, sp) { const h = W.G - b.y; sp.max = 3.2; sp.v = 680 * vel(sp); sp.a = Math.asin(clamp((h - 108) / 86, -1, 1)); sp.y0 = Math.max(0, h - 194); sp.u = 0; m.ev('dispara', { x: b.x, y: b.y, side: sp.owner, k: sp.id }); },
    passo(m, b, sp, dt) {
      sp.a += 9.2 * dt; sp.y0 = approach(sp.y0, 0, 420 * dt);
      b.vx = sp.d * sp.v; b.vy = (W.G - (108 + 86 * Math.sin(sp.a) + sp.y0) - b.y) / dt; anda(b, dt);
      sp.u -= dt;
      if (b.y > W.G - 62 && sp.u <= 0) { sp.u = 0.055; m.props.push({ k: 'brasa', side: sp.owner, x: b.x, t: 2.2 * dur(sp), T: 2.2 * dur(sp) }); }
    },
    acerta(m, q, b, sp) { P.apply(m, q, 'burn', 2.6 * dur(sp)); empurra(q, sp, 280); solta(m, 250, -420); },
  });

  def('banzeiro', {
    nome: 'Banzeiro', cat: 'Empurrão',
    desc: 'Uma onda carrega a bola na crista e arrasta o rival para dentro do gol.',
    dica: 'Pule a onda e acerte a bola lá em cima.',
    lanca(m, p, b, sp) { sp.max = 4; sp.v = 520 * vel(sp); sp.wx = p.x - sp.d * 10; m.ev('dispara', { x: b.x, y: b.y, side: sp.owner, k: sp.id }); },
    passo(m, b, sp, dt) {
      sp.wx += sp.d * sp.v * dt;
      const q = Math.min(1, dt * 9), ny = W.G - 155 + Math.sin(sp.t * 9) * 8;
      b.x = lerp(b.x, sp.wx - sp.d * 4, q); b.y = lerp(b.y, ny, q); b.vx = sp.d * sp.v; b.vy = 0;
      const f = m.players[1 - sp.owner], rel = (f.x - sp.wx) * sp.d;
      if (rel > -74 && rel < 30 && f.y > W.G - 92 && f.fx.lift <= 0) {
        f.vx = (sp.d * (sp.v + 30)) / Math.max(1, f.s); f.kT = -1;
        if (!sp.pegou) { sp.pegou = true; P.hurt(m, f, 12); m.ev('efeito', { x: f.x, y: f.y - 80, side: f.side, k: 'onda', t: 0.6 }); }
      }
      const linha = sp.d > 0 ? W.W - W.GW - 26 : W.GW + 26;
      if ((sp.wx - linha) * sp.d > 0) { m.ev('quebra', { x: sp.wx, y: W.G, side: sp.owner }); b.x = sp.wx; solta(m, 540, -40); }
    },
    acerta(m, q, b, sp) { empurra(q, sp, 220, 0); solta(m, 210, -300); },
  });

  def('coice', {
    nome: 'Coice de Brasa', cat: 'Força bruta',
    desc: 'Prepara, vira de costas e solta o chute mais rápido do sertão.',
    dica: 'Conte o preparo: meio segundo. Chute um tiquinho depois.',
    lanca(m, p, b, sp) { sp.max = 2.4; },
    passo(m, b, sp, dt) {
      const p = m.players[sp.owner];
      if (sp.f === 0) {
        if (P.semControle(p)) { solta(m, 0, 0); return; }
        const q = Math.min(1, dt * 24);
        b.x = lerp(b.x, p.x + sp.d * 64 * p.s, q); b.y = lerp(b.y, Math.min(p.y - 34 * p.s, W.G - b.r), q);
        b.vx = b.vy = 0; p.vx *= 1 - 7 * dt; if (p.vy > 0) p.vy *= 1 - 9 * dt;
        if (sp.t > 0.5) { sp.f = 1; dispara(m, b, sp, 1720, sp.alto ? 100 : 58); }
      } else anda(b, dt);
    },
    acerta(m, q, b, sp) { empurra(q, sp, 640, -300); P.apply(m, q, 'stun', 0.95 * dur(sp)); solta(m, 330, -360); },
  });

  def('mergulho', {
    nome: 'Mergulho', cat: 'Trajetória',
    desc: 'A bola some no chão e salta na cara do gol. Quem leva sai andando, enfeitiçado.',
    dica: 'Siga a marola no chão. Ela sempre sobe perto do gol.',
    lanca(m, p, b, sp) { sp.max = 4; sp.v = 620 * vel(sp); b.vx = sp.d * 200; b.vy = -120; },
    passo(m, b, sp, dt) {
      if (sp.f === 0) {
        b.vy += 3000 * dt; anda(b, dt);
        if (b.y > W.G + 10) { sp.f = 1; b.hid = true; b.y = W.G + 30; m.ev('mergulha', { x: b.x, y: W.G, side: sp.owner }); }
      } else if (sp.f === 1) {
        b.vx = sp.d * sp.v; b.x += b.vx * dt;
        const alvo = sp.d > 0 ? W.W - W.GW - 215 : W.GW + 215;
        if ((b.x - alvo) * sp.d >= 0) {
          sp.f = 2; b.hid = false; b.y = W.G - b.r; const falta = Math.max(60, Math.abs((sp.d > 0 ? W.W - W.GW : W.GW) - b.x));
          b.vx = sp.d * (falta / 0.54); b.vy = -655; m.ev('emerge', { x: b.x, y: W.G, side: sp.owner });
        }
      } else {
        b.vy += 1500 * dt; anda(b, dt);
        if (b.vy > 0 && b.y > W.G - b.r) solta(m, Math.abs(b.vx) * 0.7, -160);
      }
    },
    acerta(m, q, b, sp) { P.apply(m, q, 'charm', 1.7 * dur(sp)); empurra(q, sp, 60, -280); solta(m, 170, -430); },
  });

  def('luacheia', {
    nome: 'Lua Cheia', cat: 'Transformação', tipo: 'ja',
    desc: 'Cresce, corre mais e cada chute vira uma garra por 7 segundos.',
    dica: 'Dá para devolver a garra. Difícil é ter coragem.',
    ja(m, p) { P.apply(m, p, 'beast', 7 * (p.enc ? 1.35 : 1)); m.ev('transforma', { x: p.x, y: p.y - 70, side: p.side }); },
  });

  /* Garra: cada chute do Lobisomem transformado */
  def('garra', {
    nome: 'Garra', oculto: true,
    passo(m, b, sp, dt) { b.vy += 300 * dt; anda(b, dt); if (b.y > W.G - b.r) { b.y = W.G - b.r; b.vy = -Math.abs(b.vy) * 0.6; } },
    acerta(m, q, b, sp) { empurra(q, sp, 380, -240); P.apply(m, q, 'stun', 0.4 * dur(sp)); solta(m, 260, -300); },
  });

  def('espinho', {
    nome: 'Espinho Brabo', cat: 'Lentidão',
    desc: 'Espinhos brotam do chão atrás da bola. Espinhado, o rival anda devagar e pula baixo.',
    dica: 'Pule por cima de tudo ou devolva de primeira.',
    lanca(m, p, b, sp) { sp.max = 3; dispara(m, b, sp, 740, sp.alto ? 100 : 66); sp.u = b.x; },
    passo(m, b, sp, dt) {
      anda(b, dt);
      while ((b.x - sp.u) * sp.d > 44) { sp.u += sp.d * 44; if (sp.u > W.GW && sp.u < W.W - W.GW) m.props.push({ k: 'espinho', side: sp.owner, x: sp.u - sp.d * 40, t: 0.95 * dur(sp), T: 0.95 * dur(sp) }); }
    },
    acerta(m, q, b, sp) { P.apply(m, q, 'slow', 2.8 * dur(sp)); empurra(q, sp, 250); solta(m, 260, -340); },
  });

  def('ninar', {
    nome: 'Nana, Neném', cat: 'Sono',
    desc: 'Uma bolha de sono atravessa o campo devagar. Encostou, dormiu.',
    dica: 'Lenta, mas enorme. Chute sem medo antes que chegue ao gol.',
    lanca(m, p, b, sp) { sp.max = 4.4; sp.v = 390 * vel(sp); sp.y0 = b.y; m.ev('dispara', { x: b.x, y: b.y, side: sp.owner, k: sp.id }); },
    passo(m, b, sp, dt) {
      b.r = lerp(b.r, 37, Math.min(1, dt * 5));
      b.vx = sp.d * sp.v; b.x += b.vx * dt; b.vy = 0;
      b.y = lerp(b.y, W.G - (96 + 32 * Math.sin(sp.t * 3.1)), Math.min(1, dt * 5));
    },
    acerta(m, q, b, sp) { empurra(q, sp, 60, -60); P.apply(m, q, 'sleep', 2.1 * dur(sp)); solta(m, 160, -280); },
  });

  def('bocarra', {
    nome: 'Bocarra', cat: 'Domínio', tipo: 'ja',
    desc: 'A boca da barriga suga a bola de longe, engole e cospe. Engole até o poder dos outros.',
    dica: 'Chute a bola para longe ou acerte o Mapinguari enquanto ele puxa.',
    ja(m, p) { m.props.push({ k: 'boca', side: p.side, x: p.x, t: 1.2, T: 1.2 }); m.ev('suga', { x: p.x, y: p.y, side: p.side }); },
    passo(m, b, sp, dt) {
      const p = m.players[sp.owner];
      if (sp.f === 0) {
        b.hid = true; b.x = p.x + sp.d * 34 * p.s; b.y = Math.min(p.y - 42 * p.s, W.G - b.r); b.vx = b.vy = 0;
        if (P.semControle(p)) { solta(m, 120, -300); return; }
        if (sp.t > 0.4) { sp.f = 1; b.hid = false; dispara(m, b, sp, 1360, sp.alto ? 110 : 64); }
      } else anda(b, dt);
    },
    acerta(m, q, b, sp) { empurra(q, sp, 560, -280); P.apply(m, q, 'stun', 0.8 * dur(sp)); solta(m, 300, -340); },
  });

  def('rebate', {
    nome: 'Contra-ataque', oculto: true,
    passo(m, b, sp, dt) { anda(b, dt); },
    acerta(m, q, b, sp) { empurra(q, sp, 400, -240); P.apply(m, q, 'stun', 0.7); solta(m, 300, -340); },
  });

  /* --------------------------------------------------------------- controle -- */

  function novoSp(m, p, id) {
    const b = m.ball;
    b.last = p.side; b.como = 'poder'; b.ox = b.x; b.redeT = b.preso = 0;
    return (b.sp = { id, owner: p.side, d: p.dir, t: 0, f: 0, v: 0, max: 3, enc: p.enc, alto: W.G - p.y > 40 });
  }

  function launch(m, p) {
    const d = defs[PJ.CHAR[p.char].poder], b = m.ball;
    p.carga = 0; b.rally = 0;
    const sp = novoSp(m, p, d.id);
    m.hitstop = Math.max(m.hitstop, 0.09);
    m.ev('lanca', { x: b.x, y: b.y, side: p.side, k: d.id });
    d.lanca(m, p, b, sp);
  }

  function garra(m, p) {
    const b = m.ball, vx = b.vx, vy = b.vy, v = Math.max(1220, hypot(vx, vy)) * (p.enc ? 1.12 : 1), n = hypot(vx, vy) || 1;
    const sp = novoSp(m, p, 'garra'); sp.max = 0.6; sp.v = v;
    b.vx = (vx / n) * v; b.vy = (vy / n) * v;
    m.ev('dispara', { x: b.x, y: b.y, side: p.side, k: 'garra' });
  }

  /* Contra-ataque: um chute na hora certa devolve o golpe, 10% mais rápido a
   * cada troca. Dá para rebater o rebate. */
  function counter(m, p) {
    const b = m.ball, ant = b.sp, n = b.rally + 1;
    const v = clamp(Math.max(ant.v || 0, 940) * 1.1, 1000, 1780);
    b.hid = false; b.r = K.BALL_R;
    const sp = novoSp(m, p, 'rebate');
    sp.max = 2.4; sp.de = ant.de || ant.id; b.rally = n; b.como = 'contra';
    if (!m.sudden && !p.semPoder) p.energia = Math.min(100, p.energia + 12);
    const st = m.stats[p.side]; st.contras++; m.maiorRali = Math.max(m.maiorRali, n);
    m.hitstop = Math.max(m.hitstop, 0.24);
    m.ev('contra', { x: b.x, y: b.y, side: p.side, n });
    dispara(m, b, sp, v, sp.alto ? 112 : 70);
    sp.v = v;
  }

  /* Perna em movimento protege o corpo: se o golpe chega durante o começo do
   * chute, vira contra-ataque. Bola que vem por cima da testa só se rebate pulando. */
  const apara = (q, b, sp) => q.kT >= 0 && q.kT < 0.15 && !P.semControle(q) && (b.x - q.x) * q.dir > -6 * q.s && q.y - (sp.id === 'redemoinho' ? sp.cy : b.y) < 108 * q.s;

  function encosta(q, b, folga) {
    for (const c of [Phys.headOf(q), Phys.bodyOf(q)]) {
      const dx = b.x - c.x, dy = b.y - c.y, r = c.r + b.r + (folga || 0);
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  function stepShot(m, dt) {
    const b = m.ball, sp = b.sp, d = defs[sp.id], px = b.x, py = b.y;
    if (m.phase !== 'play') { b.x = clamp(b.x, b.r, W.W - b.r); solta(m, Math.min(420, Math.abs(b.vx) * 0.4), Math.min(0, b.vy)); return; } // apito no meio do golpe
    sp.t += dt;
    d.passo(m, b, sp, dt);
    if (b.sp !== sp) return;
    if (b.hid) return;

    if (b.y > W.G - b.r && sp.id !== 'mergulho') b.y = W.G - b.r;
    if (rendaSegura(m, b)) return;

    // trave: o golpe morre ali e a bola espirra
    for (const s of Phys.BARS) {
      const [cx, cy] = Phys.closest(b.x, b.y, s.ax, s.ay, s.bx, s.by);
      const dx = b.x - cx, dy = b.y - cy, r = Math.min(b.r, 26) + W.BAR;
      if (dx * dx + dy * dy < r * r) {
        const dd = hypot(dx, dy) || 1, nx = dx / dd, ny = dy / dd;
        const vx = (b.x - px) / dt, vy = (b.y - py) / dt, vn = Math.min(0, vx * nx + vy * ny);
        const rx = (vx - 1.8 * vn * nx) * 0.6, ry = (vy - 1.8 * vn * ny) * 0.6;
        m.ev('trave', { x: cx, y: cy, f: 900 }); b.bateuTrave = m.t;
        b.x = cx + nx * (r + 1); b.y = cy + ny * (r + 1);
        solta(m, rx * sp.d, ry); return;
      }
    }
    if ((b.x < b.r || b.x > W.W - b.r) && b.y < W.G - W.GH) { b.x = clamp(b.x, b.r, W.W - b.r); solta(m, -380, -120); return; }

    const q = m.players[1 - sp.owner];
    const bateu = d.toca ? d.toca(m, q, b, sp) : encosta(q, b, 2);
    if (bateu && q.fx.lift <= 0 && m.phase === 'play') {
      if (apara(q, b, sp)) { q.kHitB = true; counter(m, q); return; }
      m.hitstop = Math.max(m.hitstop, 0.08);
      m.ev('acertou', { x: b.x, y: b.y, side: q.side, k: sp.id });
      P.hurt(m, q, sp.id === 'garra' ? 8 : 15);
      d.acerta(m, q, b, sp);
      return;
    }
    if (sp.t > sp.max) solta(m, Math.abs(b.vx) * 0.5, b.vy * 0.5);
  }

  /* Cortina de renda na boca do gol: rebate a bola e vai se gastando */
  function rendaSegura(m, b) {
    for (const o of m.props) {
      if (o.k !== 'renda' || o.t <= 0) continue;
      const s = o.side === 0 ? 1 : -1, dentro = (b.x - o.x) * s;
      if (dentro < b.r && dentro > -b.r * 0.8 && b.y > W.G - W.GH && (b.vx * s < 0 || (b.sp && b.sp.d * s < 0))) {
        const v = Math.abs(b.vx) * 0.8 + 240;
        if (b.sp) solta(m, 0, -180);
        b.x = o.x + s * (b.r + 1); Phys.manda(b, s * Math.min(v, 1000), Math.min(b.vy, -120));
        if (--o.n <= 0) o.t = 0;
        m.ev('renda', { x: o.x, y: b.y, side: o.side });
        return true;
      }
    }
    return false;
  }

  /* Coisas soltas no campo: brasa, espinho, renda e boca */
  function stepProps(m, dt) {
    for (const o of m.props) {
      o.t -= dt;
      const q = m.players[1 - o.side];
      if (o.k === 'brasa' && q.chao && Math.abs(q.x - o.x) < 28 * q.s && q.fx.burn < 0.2) { P.apply(m, q, 'burn', 0.9); P.hurt(m, q, 3); }
      else if (o.k === 'espinho' && q.y > W.G - 44 && Math.abs(q.x - o.x) < 30 * q.s && q.fx.slow <= 0) { P.apply(m, q, 'slow', 2.2); P.hurt(m, q, 6); q.vy = -260 / q.s; }
      else if (o.k === 'boca') bocaStep(m, o, dt);
    }
    if (m.props.length) m.props = m.props.filter((o) => o.t > 0);
  }

  function bocaStep(m, o, dt) {
    const p = m.players[o.side], b = m.ball, q = m.players[1 - o.side];
    o.x = p.x;
    if (P.semControle(p)) { o.t = 0; return; }
    const mx = p.x + p.dir * 26 * p.s, my = p.y - 44 * p.s;
    const dx = mx - b.x, dy = my - b.y, d = hypot(dx, dy) || 1;
    const minha = b.sp && b.sp.owner === p.side;
    if (!b.hid && !minha && d < 76 * p.s) {
      o.t = 0; const sp = novoSp(m, p, 'bocarra'); b.r = K.BALL_R; sp.max = 3;
      m.ev('engole', { x: b.x, y: b.y, side: p.side }); return;
    }
    if (!b.sp && !b.hid && d < 700) {
      const f = 4600 * (1 - d / 900);
      b.vx = lerp(b.vx, (dx / d) * 900, Math.min(1, 5 * dt)) + (dx / d) * f * dt * 0.4;
      b.vy = lerp(b.vy, (dy / d) * 900, Math.min(1, 5 * dt)) + (dy / d) * f * dt * 0.4;
      b.w *= 1 - 6 * dt; // o vento da sucção mata o giro: o efeito não pode desviar a bola da boca
    }
    if (Math.abs(q.x - p.x) < 420 && !q.chefe) q.vx += Math.sign(p.x - q.x) * 520 * dt;
    if (o.t <= 0) { p.energia = m.sudden ? p.energia : Math.max(p.energia, 45); m.ev('vazio', { x: p.x, y: p.y, side: p.side }); }
  }

  PJ.Abilities = { defs, launch, garra, counter, stepShot, stepProps, rendaSegura };
})(globalThis.PJ);
