/* ============================================================================
 * Player Controller — movimento, pulo, chute, arranque, poder e efeitos.
 * (documento, seção 3). Os comandos chegam prontos em p.inp, venham do
 * teclado, do toque, da IA ou da rede.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp, approach, lerp, ease } = PJ.U, W = PJ.WORLD, Phys = PJ.Phys, K = Phys.K;

  const KICK = { DUR: 0.3, ON: 0.02, OFF: 0.16 }; // janela em que o pé acerta
  const CARGA = 8;                                 // tempo para usar o poder armado
  const TONTO = 4;                                 // chutes seguidos até ficar tonto

  /* Efeitos possíveis, em segundos restantes:
   * stun tonto · sleep dormindo · bind amarrado · web enredado · slow espinhado
   * invert comandos trocados · burn em brasa · charm encantado · lift no ar
   * beast transformado (este é bom) */
  const FX = ['stun', 'sleep', 'bind', 'web', 'slow', 'invert', 'burn', 'charm', 'lift', 'beast'];
  const RUINS = FX.filter((f) => f !== 'beast');

  const semComando = () => ({ l: false, r: false, j: false, k: false, d: false, p: false });

  /* Atributos (1–15) → grandezas físicas */
  function derive(st) {
    return {
      vmax: 285 + 17 * st.speed,
      acc: 3000 + 90 * st.speed,
      jump: 800 + 15 * st.jump,
      kick: 620 + 40 * st.kick,
      efeito: 0.6 + 0.055 * st.power, // quanto a bola gira no chute
      dashV: 720 + 26 * st.dash,
      dashCd: 1.35 - 0.055 * st.dash,
      regen: 4.4 + 0.5 * st.power,
      hp: 84 + 7 * st.survival,
    };
  }

  function create(o) {
    const stats = o.stats || PJ.sumStats(o.char, o.extra, o.itens, o.enc);
    const k = derive(stats), fx = {};
    for (const f of FX) fx[f] = 0;
    const itens = o.itens || [];
    return {
      side: o.side, dir: o.side === 0 ? 1 : -1, char: o.char, stats, k,
      nome: o.nome || PJ.CHAR[o.char].curto,
      cpu: !!o.cpu, lvl: o.lvl == null ? 0.5 : o.lvl, enc: !!o.enc, itens,
      resiste: itens.reduce((v, i) => v + ((PJ.ITEM[i] && PJ.ITEM[i].resiste) || 0), 0),
      pet: o.pet || null, chefe: !!o.chefe, dobro: !!o.dobro, semPoder: !!o.semPoder || !PJ.CHAR[o.char].poder, // gente de time joga só na bola
      s: o.s || 1, s0: o.s || 1,
      x: 0, y: W.G, vx: 0, vy: 0, chao: true, ar: 0, jBuf: 0, pulando: false,
      kT: -1, kHitB: false, kHitP: false, kBuf: 0,
      dT: 0, dCd: 0, dDir: 0, dAr: false,
      energia: o.energia || 0, carga: 0,
      fx, dizzy: 0, imune: 0, ileso: 0, tToque: -9,
      hp: (o.hp || 1) * k.hp, hpMax: (o.hp || 1) * k.hp,
      inp: semComando(), prev: semComando(),
    };
  }

  /* Coloca o jogador na posição de saída, limpando o que sobrou do lance */
  function reset(p, x) {
    p.x = x; p.y = W.G; p.vx = p.vy = 0; p.chao = true; p.ar = 0;
    p.kT = -1; p.kBuf = p.jBuf = 0; p.dT = 0; p.pulando = false; p.dizzy = 0;
    for (const f of RUINS) p.fx[f] = 0;
  }

  const semControle = (p) => p.fx.stun > 0 || p.fx.sleep > 0 || p.fx.lift > 0;

  /* Aplica um efeito; o amuleto olho-de-boi encurta os ruins */
  function apply(m, p, efeito, dur) {
    const d = RUINS.includes(efeito) ? dur * (1 - p.resiste) : dur;
    if (d <= p.fx[efeito]) return;
    p.fx[efeito] = d;
    m.ev('efeito', { x: p.x, y: p.y - 80 * p.s, side: p.side, k: efeito, t: d });
  }

  function hurt(m, p, dano) {
    if (!m.cfg.hp || m.phase !== 'play') return;
    p.hp = Math.max(0, p.hp - dano);
    m.stats[p.side].dano += dano;
    m.ev('dano', { x: p.x, y: p.y - 120 * p.s, side: p.side, f: dano });
  }

  /* Onde está o pé: varre de trás para a frente durante o chute */
  function foot(p) {
    const s = p.s, t = p.kT;
    if (t < 0) return { x: p.x + p.dir * 12 * s, y: p.y - 10 * s, a: 0 };
    const q = ease.outCubic(clamp(t / 0.11, 0, 1));
    const volta = clamp((t - 0.17) / (KICK.DUR - 0.17), 0, 1);
    const ang = lerp(lerp(2.2, -0.12, q), 1.35, volta);
    const L = lerp(lerp(34, 58, q), 28, volta) * s;
    const x = p.x + p.dir * (6 * s + Math.cos(ang) * L);
    const y = Math.min(p.y - K.HIP_Y * s + Math.sin(ang) * L, p.y - 8 * s);
    return { x, y, a: 1.57 - ang };
  }

  function step(m, p, dt) {
    const fx = p.fx, inp = p.inp, prev = p.prev;
    const novo = (b) => inp[b] && !prev[b];

    // --- relógios -----------------------------------------------------------
    for (const f of FX) if (fx[f] > 0) { fx[f] -= dt; if (fx[f] <= 0) { fx[f] = 0; m.ev('fimEfeito', { x: p.x, y: p.y, side: p.side, k: f }); } }
    p.dCd = Math.max(0, p.dCd - dt);
    p.dizzy = Math.max(0, p.dizzy - 0.5 * dt);
    p.imune = Math.max(0, p.imune - dt);
    p.ileso = Math.max(0, p.ileso - dt);
    if (p.carga > 0) { p.carga -= dt; if (p.carga <= 0) { p.carga = 0; if (!m.sudden) p.energia = Math.max(p.energia, 50); } }
    const alvo = p.s0 * (fx.beast > 0 ? 1.2 : 1);
    p.s = approach(p.s, alvo, dt * 1.6);

    // --- energia: sobe com o tempo; para na morte súbita (seção 5) ----------
    if (m.phase === 'play' && !m.sudden && !p.semPoder && p.carga <= 0 && p.energia < 100 && fx.beast <= 0) {
      p.energia = Math.min(100, p.energia + p.k.regen * (p.enc ? 1.15 : 1) * (p.dobro ? 2 : 1) * dt);
      if (p.energia >= 100) m.ev('cheio', { x: p.x, y: p.y, side: p.side });
    }

    // --- redemoinho: o jogador sobe girando e é largado -----------------------
    if (fx.lift > 0) {
      p.vy = -170 * (fx.lift > 0.45 ? 1 : -0.6); p.vx *= 1 - 2 * dt;
      p.y = Math.min(W.G, p.y + p.vy * dt); p.x += p.vx * dt; p.kT = -1; p.chao = false;
      if (fx.lift <= dt) { apply(m, p, 'stun', 0.5); fx.lift = 0; }
      Phys.playerStatic(m, p);
      return;
    }

    const preso = semControle(p) || m.travado;
    let mx = preso ? 0 : (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    if (fx.invert > 0) mx = -mx;
    if (fx.charm > 0 && !preso) mx = p.dir;           // enfeitiçado: anda para longe do próprio gol
    const semPe = fx.bind > 0;
    if (semPe) mx = 0;
    p.mx = mx;

    // --- arranque -------------------------------------------------------------
    if (p.dT > 0) p.dT -= dt;
    if (novo('d') && !preso && !semPe && fx.web <= 0 && fx.slow <= 0 && p.dCd <= 0 && !p.dAr) {
      p.dDir = mx || p.dir; p.dT = 0.154; // 19 passos, longe do limite: o arredondamento da rede não muda a conta
      p.dCd = p.k.dashCd; p.dAr = !p.chao;
      m.stats[p.side].arranques++;
      m.ev('arranque', { x: p.x, y: p.y, side: p.side, d: p.dDir });
    }
    if (p.chao) p.dAr = false;

    // --- corrida --------------------------------------------------------------
    let lento = 1;
    if (fx.web > 0) lento *= 0.45;
    if (fx.slow > 0) lento *= 0.5;
    if (fx.charm > 0) lento *= 0.55;
    if (fx.beast > 0) lento *= 1.2;
    const vmax = p.k.vmax * lento;
    if (p.dT > 0) { p.vx = p.dDir * p.k.dashV; p.vy = Math.min(p.vy, 40); }
    else if (Math.abs(p.vx) > vmax + 30) p.vx = approach(p.vx, mx * vmax, (p.chao ? 2100 : 1100) * dt); // empurrado
    else if (mx) p.vx = approach(p.vx, mx * vmax, p.k.acc * (p.chao ? 1 : 0.72) * dt);
    else p.vx = approach(p.vx, 0, (p.chao ? 2900 : 900) * dt);

    // --- pulo: com tolerância antes de pousar e depois de sair do chão ---------
    p.ar = p.chao ? 0 : p.ar + dt;
    p.jBuf = novo('j') ? 0.1 : Math.max(0, p.jBuf - dt);
    const brasa = fx.burn > 0 && p.chao && !preso;    // chão quente: pula sem querer
    if (((p.jBuf > 0 && !preso) || brasa) && p.ar < 0.07 && !p.pulando && !semPe && (fx.web <= 0 || brasa)) {
      p.vy = -p.k.jump * (fx.slow > 0 ? 0.72 : 1) * (brasa && p.jBuf <= 0 ? 0.55 : 1);
      p.chao = false; p.pulando = true; p.ar = 1; p.jBuf = 0;
      m.stats[p.side].pulos += brasa ? 0 : 1;
      m.ev('pulo', { x: p.x, y: p.y, side: p.side });
    }
    if (p.pulando && !inp.j && !brasa && p.vy < -p.k.jump * 0.45) p.vy = approach(p.vy, -p.k.jump * 0.45, 9000 * dt);
    if (p.vy >= 0) p.pulando = false;

    p.vy += K.GRAV * (p.vy > 0 ? 1.12 : 1) * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    Phys.playerStatic(m, p);

    // --- chute ----------------------------------------------------------------
    p.kBuf = novo('k') ? 0.12 : Math.max(0, p.kBuf - dt);
    if (p.kT >= 0) { p.kT += dt; if (p.kT > KICK.DUR) p.kT = -1; }
    if (p.kBuf > 0 && p.kT < 0 && !preso) {
      p.kT = 0; p.kHitB = p.kHitP = false; p.kBuf = 0;
      m.stats[p.side].chutes++;
      m.ev('pernada', { x: p.x, y: p.y, side: p.side });
    }
    if (preso && p.kT > KICK.OFF) p.kT = -1;

    // --- poder ------------------------------------------------------------------
    if (novo('p') && !p.semPoder && !preso && m.phase === 'play' && p.energia >= 100 && p.carga <= 0 && fx.beast <= 0) {
      p.energia = 0;
      m.stats[p.side].poderes++;
      const def = PJ.Abilities.defs[PJ.CHAR[p.char].poder];
      m.hitstop = Math.max(m.hitstop, 0.55);
      m.ev('poder', { x: p.x, y: p.y - 70 * p.s, side: p.side, k: def.id });
      if (def.tipo === 'ja') def.ja(m, p); else p.carga = CARGA;
    }
  }

  const pePegando = (p) => p.kT >= KICK.ON && p.kT <= KICK.OFF;

  /* Chute no adversário: empurra, tonteia e, na Briga, tira vida */
  function kickFoe(m, p, q) {
    if (!pePegando(p) || p.kHitP || q.ileso > 0 || q.fx.lift > 0 || m.phase !== 'play') return;
    const f = foot(p), fr = K.FOOT_R * p.s;
    for (const c of [Phys.headOf(q), Phys.bodyOf(q)]) {
      const dx = c.x - f.x, dy = c.y - f.y, r = fr + c.r;
      if (dx * dx + dy * dy > r * r) continue;
      p.kHitP = true; q.ileso = 0.34;
      const forca = (230 + 11 * p.stats.kick) * (p.fx.beast > 0 ? 1.4 : 1) / (q.s * q.s);
      q.vx += p.dir * forca; q.vy = Math.min(q.vy, -170 / q.s);
      if (q.fx.sleep > 0) q.fx.sleep = Math.min(q.fx.sleep, 0.15); // acordou no tranco
      hurt(m, q, 2.4 + 0.3 * p.stats.kick);
      m.hitstop = Math.max(m.hitstop, 0.035);
      m.ev('canelada', { x: (f.x + c.x) / 2, y: (f.y + c.y) / 2, side: p.side, f: forca });
      if (q.imune <= 0 && !q.chefe) {
        q.dizzy += 1;
        if (q.dizzy >= TONTO) { q.dizzy = 0; q.imune = 3; apply(m, q, 'stun', 1.4); m.ev('tonto', { x: q.x, y: q.y, side: q.side }); }
      }
      return;
    }
  }

  PJ.Player = { KICK, FX, RUINS, CARGA, derive, create, reset, apply, hurt, foot, step, kickFoe, pePegando, semControle, semComando };
})(globalThis.PJ);
