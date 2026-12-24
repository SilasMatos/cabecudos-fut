/* ============================================================================
 * Placar e letreiros — o que fica por cima do campo: placar de transmissão,
 * barra de poder, vida, cartaz de abertura, "Gol!" e a moldura do repeteco.
 * Tudo entra como método do Renderer (renderer.js).
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { TAU, clamp, lerp, ease } = PJ.U, Po = PJ.Portraits, A = PJ.Arte, Es = PJ.Estadio, { novoCanvas } = PJ.Wood, { LETRA, rgba } = A, BRANCO = '#FFFFFF', OURO = '#F2B632';

  /* Tudo é liso e reto. A faixa da camisa, inclinada sempre no mesmo ângulo, é o único enfeite. */
  const PRETO = '#0C0E13', CINZA = '#AEB4C2', TG = 0.2126, tinta = (cor) => (A.clara(cor) ? PRETO : BRANCO);
  function chapa(c, x, y, w, h, cor, a, corte) { // corte: 0 reto, 1 inclina os dois lados, 'e' só o esquerdo, 'd' só o direito
    const k = (h * TG) / 2, e = corte === 1 || corte === 'e' ? k : 0, d = corte === 1 || corte === 'd' ? k : 0;
    c.fillStyle = a == null ? cor : rgba(cor, a); c.beginPath(); c.moveTo(x + e, y); c.lineTo(x + w + d, y); c.lineTo(x + w - d, y + h); c.lineTo(x - e, y + h); c.closePath(); c.fill();
  }
  /* Escreve encolhendo até caber; o tamanho achado fica guardado */
  const medidas = new Map();
  function cabe(c, s, x, y, tam, larg, cor) {
    const k = `${s}|${tam}|${Math.round(larg)}`; let t = medidas.get(k); if (!t) { t = tam; c.font = `900 condensed ${t}px ${LETRA}`; while (c.measureText(s).width > larg && t > 9) { t -= 1; c.font = `900 condensed ${t}px ${LETRA}`; } if (medidas.size > 300) medidas.clear(); medidas.set(k, t); } c.font = `900 condensed ${t}px ${LETRA}`;
    c.fillStyle = cor; c.fillText(s, x, y); return t;
  }

  Object.assign(PJ.Renderer.prototype, {
    carimbo(txt, tam, o) {
      const k = txt + tam + JSON.stringify(o || {}); let s = this.carimbos.get(k);
      if (!s) { if (this.carimbos.size > 40) this.carimbos.clear(); const e = clamp(this.v.dpr * this.v.hud, 1, 2); s = { c: A.titulo(txt, tam, e, o), e }; this.carimbos.set(k, s); }
      return s;
    },

    /* ----------------------------------------------------------- placar ---- */
    hud(c, m, o) {
      const v = this.v, e = v.hud, w = v.w / e, meio = w / 2, junto = v.emPe, y = 12, H = 50, M = this.cena.marcas; c.save(); c.scale(e, e); c.textBaseline = 'middle';
      const txt = (s, x, yy, t, cor) => { c.font = `900 condensed ${t}px ${LETRA}`; c.textAlign = 'center'; c.fillStyle = cor || BRANCO; c.fillText(s, x, yy); };
      const L = junto ? Math.min(420, w - 128) : 420, x0 = junto ? 14 : meio - L / 2, cx = x0 + L / 2; // em pé, abre espaço para o botão de pausa
      if (m.cfg.treino || m.surv) {
        chapa(c, cx - 110, y, 220, 62, PRETO, 0.9, 1);
        if (m.surv) { txt(String(m.surv.derrubados), cx, y + 26, 40); txt(m.surv.derrubados === 1 ? 'derrubado' : 'derrubados', cx, y + 51, 15, CINZA); } else { txt('Lição', cx, y + 16, 16, CINZA); txt(m.licao || '', cx, y + 41, 30); }
      } else {
        const RE = 36, LG = 56, bl = L / 2 - RE; // relógio no meio, gols dos dois lados dele, time nas pontas
        chapa(c, x0, y, L, H, PRETO, 0.9, 1);
        for (const s of [0, 1]) {
          const q = M[s], d = s ? -1 : 1, bx = s ? x0 + L : x0, C = PJ.CHAR[m.players[s].char], t = PJ.TIME[C.time || 'fol'], cor = PJ.Festa.viva(q), gol = m.gol && m.phase === 'gol' && m.gol.side === s, gx = cx + (s ? RE : -RE - LG);
          chapa(c, s ? cx + RE : x0, y + H - 4, bl, 4, cor, 1); if (gol) chapa(c, gx, y, LG, H, cor, 1, 1);
          A.pintaEscudo(c, t.id, bx + d * 29, y + 23, 36); c.textAlign = 'center'; const vao = bl - LG - 52; cabe(c, C.time && M[0].escudo !== M[1].escudo ? t.sigla : C.curto || C.nome, bx + d * (50 + vao / 2), y + 24.5, 27, vao - 4, BRANCO);
          txt(String(m.score[s]), gx + LG / 2, y + 26, 42, gol ? tinta(cor) : BRANCO);
        }
        const seg = Math.max(0, Math.ceil(m.clock)), fim = m.clock <= 10 && !m.sudden && !m.cfg.semRelogio;
        if (m.cfg.semRelogio) txt('×', cx, y + 25, 26, CINZA);
        else if (m.sudden) { chapa(c, cx - RE, y, RE * 2, H, '#D8232A', 1, 1); txt('Gol', cx, y + 16, 19); txt('de ouro', cx, y + 34, 17); }
        else { chapa(c, cx - RE, y, RE * 2, H, fim ? '#D8232A' : '#F4F2EC', 1, 1); txt(String(seg), cx, y + 26, 34, fim ? BRANCO : PRETO); }
      }
      // cada lado: retrato, nome, poder e vida
      const larg = junto ? Math.min(meio - 22, 300) : Math.min(meio - L / 2 - 30, 330), yy = junto ? y + H + 14 : y;
      m.players.forEach((p, i) => this.lado(c, m, p, i, i ? w - 14 : 14, yy, larg, o)); c.restore();
    },

    lado(c, m, p, i, x, y, larg, o) {
      const d = i ? -1 : 1, f = this.figura(p), q = this.cena.marcas[i], C = PJ.CHAR[p.char], L = Math.max(120, larg - 70), simples = p.semPoder, cor = PJ.Festa.viva(q), X = 68;
      c.save(); c.translate(x, y); c.scale(d, 1);
      // retrato: chapa na cor do time, com a cabeça saindo por cima
      const pe = 52, k = (pe * TG) / 2 * d; c.fillStyle = cor; c.beginPath(); c.moveTo(2 + k, 0); c.lineTo(58 + k, 0); c.lineTo(58 - k, pe); c.lineTo(2 - k, pe); c.closePath(); c.fill();
      c.save(); c.beginPath(); c.rect(-14, -12, 88, 12 + pe); c.clip(); c.drawImage(p.fx.stun > 0 ? f.dor : f.normal, 30 - Po.CAB.ox * 0.5, 36 - Po.CAB.oy * 0.5, Po.CAB.w * 0.5, Po.CAB.h * 0.5); c.restore();
      // nome, sobre um fundo que some para o lado do campo
      const g = c.createLinearGradient(X - 4, 0, X + L, 0); g.addColorStop(0, rgba(PRETO, 0.86)); g.addColorStop(0.6, rgba(PRETO, 0.66)); g.addColorStop(1, rgba(PRETO, 0)); c.fillStyle = g; c.fillRect(X - 4, 0, L + 4, 28);
      const escreve = (s, yy, t, tom) => { c.save(); c.translate(X + 6, yy); c.scale(d, 1); c.textAlign = i ? 'right' : 'left'; cabe(c, s, 0, 0, t, L - 14, tom); c.restore(); };
      const rot = o.rotulos && o.rotulos[i], nome = rot || PJ.nomeDe(p.char, p.enc); c.font = `900 condensed 22px ${LETRA}`; escreve(!rot && c.measureText(nome).width > L - 14 ? PJ.nomeDe(p.char, p.enc, true) : nome, 15, 22, BRANCO);
      let yy = 33; if (!simples) { this.barraPoder(c, X, yy, L, p, cor, m, d, o, i); yy += 21; }
      if (m.cfg.hp) { const n = clamp(p.hp / p.hpMax, 0, 1); chapa(c, X, yy, L, 9, PRETO, 0.8); if (n > 0.005) chapa(c, X, yy, L * n, 9, n > 0.35 ? '#F4F2EC' : '#E5333A', 1); yy += 14; }
      if (simples && !m.cfg.hp && !m.surv) { c.fillStyle = g; c.fillRect(X - 4, 28, L + 4, 24); escreve(C.time ? q.nome : 'Folclore', 39, 16, '#D5D9E2'); }
      if (m.surv && i === 0) for (let j = 0; j < m.surv.vidas; j++) this.coracao(c, X + 12 + (j % 10) * 22, yy + 9 + Math.floor(j / 10) * 20, 8, j < m.surv.vidas - m.surv.sofridos);
      if (m.surv && i === 1) for (let j = 0; j < m.cfg.sobrevive.alvo; j++) { const bx = X + 14 + j * 25; if (j < m.surv.nele) A.pintaBola(c, bx, yy + 9, 9, 0.4); else { c.beginPath(); c.arc(bx, yy + 9, 8, 0, TAU); c.fillStyle = rgba(PRETO, 0.75); c.fill(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.6)'; c.stroke(); } }
      c.restore();
    },

    /* Barra de poder: dez gomos inclinados que acendem um a um */
    barraPoder(c, x, y, L, p, cor, m, d, o, i) {
      const usando = p.carga > 0 || p.fx.beast > 0, cheia = p.energia >= 100, q = clamp(usando ? (p.carga > 0 ? p.carga : p.fx.beast) / 8 : p.energia / 100, 0, 1), n = 10, w = L / n, h = 16, k = ((h * TG) / 2) * d;
      const gomo = (a, b, tom) => { c.fillStyle = tom; c.beginPath(); c.moveTo(a + k, y); c.lineTo(b + k, y); c.lineTo(b - k, y + h); c.lineTo(a - k, y + h); c.closePath(); c.fill(); };
      if (cheia || p.carga > 0) {
        gomo(x, x + L - 3, OURO); const s = p.carga > 0 ? 'Toque na bola!' : !p.cpu && o.tecla && o.tecla[i] ? `Poder pronto (${o.tecla[i]})` : 'Poder pronto';
        if (p.carga > 0) gomo(x + (L - 3) * q, x + L - 3, '#A87A14'); c.save(); c.translate(x + L / 2, y + h / 2 + 1); c.scale(d, 1); c.textAlign = 'center'; cabe(c, s, 0, 0, 15, L - 16, PRETO); c.restore(); return;
      }
      for (let j = 0; j < n; j++) { const a = x + j * w, b = a + w - 3, z = clamp(q * n - j, 0, 1); gomo(a, b, rgba(PRETO, 0.72)); if (z > 0.02) gomo(a, a + (w - 3) * z, usando ? OURO : z < 1 ? rgba(cor, 0.6) : cor); }
    },

    /* --------------------------------------------- cartazes e letreiros --- */
    /* Cartaz de abertura: os dois lados frente a frente, nas cores de cada um */
    cartaz(m) {
      const e = clamp(this.v.dpr * Math.max(0.8, this.v.hud), 1, 2), w = 860, h = 440, s = novoCanvas(w * e, h * e), c = s.getContext('2d'), M = this.cena.marcas, B = 104, F = h - B, k = (F * TG) / 2; c.scale(e, e); c.imageSmoothingQuality = 'high'; c.textBaseline = 'middle';
      m.players.forEach((p, i) => {
        const C = PJ.CHAR[p.char], q = M[i], cor = PJ.Festa.viva(q), x = i ? w : 0, d = i ? -1 : 1, cx = i ? w - 214 : 214, meio = w / 2 + (i ? 5 : -5), H = 1.72;
        c.save(); c.beginPath(); c.moveTo(x, 0); c.lineTo(meio + k, 0); c.lineTo(meio - k, F); c.lineTo(x, F); c.closePath(); c.fillStyle = cor; c.fill(); c.clip();
        c.globalAlpha = 0.16; if (q.escudo) A.pintaEscudo(c, q.escudo, cx + d * 96, 150, 330); c.globalAlpha = 1;
        const im = Po.cabeca(p.char, 'grito', clamp(e * H, 0.8, 2.6), { enc: p.enc, itens: p.itens }); c.translate(cx, 212); c.scale(i ? -H : H, H); c.drawImage(im, -Po.CAB.ox, -Po.CAB.oy, Po.CAB.w, Po.CAB.h); c.restore();
      });
      c.fillStyle = PRETO; c.fillRect(0, F, w, B);
      m.players.forEach((p, i) => {
        const C = PJ.CHAR[p.char], q = M[i], x = i ? w - 24 : 24, d = i ? -1 : 1; c.textAlign = i ? 'right' : 'left'; if (q.escudo) A.pintaEscudo(c, q.escudo, x + d * 32, F + B / 2, 68); const tx = x + (q.escudo ? d * 80 : 0), l = 210 + (q.escudo ? 0 : 80);
        cabe(c, PJ.nomeDe(p.char, p.enc), tx, F + 40, 46, l, BRANCO); cabe(c, C.time ? `${q.nome}${C.camisa ? `, camisa ${C.camisa}` : C.funcao ? `, ${C.funcao.toLowerCase()}` : ''}` : 'Folclore', tx, F + 75, 19, l, CINZA);
      });
      c.textAlign = 'center'; cabe(c, m.cfg.subtitulo || 'Peleja dos Cabeçudos', w / 2, F + 41, 21, 200, BRANCO); cabe(c, m.arena.nome, w / 2, F + 67, 17, 200, CINZA); this.cartazC = { c: s, w, h };
    },
    /* Letreiros que com certeza vão aparecer: ficam prontos antes de a bola rolar */
    letreiros(m) {
      const L = [], cores = new Set(this.cena.marcas.map((q) => tinta(PJ.Festa.viva(q)))); for (const cor of cores) L.push(this.carimbo('Fim de jogo!', 112, { cor, liso: 1 })); if (this.fx.meu != null) L.push(this.carimbo('Levou gol!', 96, { cor: BRANCO, liso: 1 })); for (const p of m.players) L.push(this.carimbo(PJ.nomeDe(p.char, p.enc), 38, { liso: 1 }));
      for (const cor of cores) for (const q of '!LOG') L.push(this.carimbo(q, 170, { cor, liso: 1 })); return L;
    },

    faixas(c, m, dt, o) {
      const v = this.v, e = v.hud, cx = v.w / 2, cy = v.oy + 285 * v.esc;
      const estampa = (s, x, y, k, r) => { c.save(); c.translate(x, y); if (r) c.rotate(r); const w = (s.c.width / s.e) * k, h = (s.c.height / s.e) * k; c.drawImage(s.c, -w / 2, -h / 2, w, h); c.restore(); };
      const caber = (s, k) => Math.min(k, (v.w * 0.94) / (s.c.width / s.e));
      if (m.phase === 'intro' && this.cartazC) {
        const q = m.pt, ent = ease.outCubic(clamp(q / 0.36, 0, 1)), sai = ease.inCubic(clamp((q - 2.2) / 0.4, 0, 1)), P = this.cartazC, k = Math.min(e * 1.02, (v.w * 0.97) / P.w, (v.h * 0.9) / P.h);
        c.fillStyle = PRETO; c.globalAlpha = 0.6 * (1 - sai); c.fillRect(0, 0, v.w, v.h); c.globalAlpha = 1 - sai; const z = k, desl = this.fx.reduz ? 0 : (1 - ent) * -90 * e + sai * 90 * e; c.globalAlpha *= ent; c.drawImage(P.c, cx - (P.w * z) / 2 + desl, v.h * 0.5 - (P.h * z) / 2 - desl * TG, P.w * z, P.h * z); c.globalAlpha = 1;
      }
      if (this.corte) { // corte de cena do poder
        const q = (this.corte.t += dt) / 0.62; if (q >= 1) this.corte = null; else {
          const C = this.corte, d = C.side ? -1 : 1, en = ease.outCubic(clamp(q / 0.25, 0, 1)), sa = ease.inCubic(clamp((q - 0.78) / 0.22, 0, 1)), h = 190 * e, cor = PJ.CHAR[C.char].papel, y = cy - h * 0.55;
          c.save(); c.translate(cx, y + h / 2); c.rotate(-0.045 * d); c.translate((1 - en) * -d * v.w * 1.2 + sa * d * v.w * 1.2, 0);
          c.fillStyle = PRETO; c.fillRect(-v.w, -h / 2, v.w * 2, h); c.save(); c.beginPath(); c.rect(-v.w, -h / 2, v.w * 2, h); c.clip(); chapa(c, d > 0 ? -v.w * 1.5 : v.w * 0.04, -h / 2, v.w * 1.46, h, cor, 1, 1);
          const f = this.figura(m.players[C.side]), k = 1.5 * e, hx = -d * Math.min(v.w * 0.3, 330 * e); c.save(); c.translate(hx, 26 * e); c.scale(d * k, k); c.drawImage(f.grito, -Po.CAB.ox, -Po.CAB.oy, Po.CAB.w, Po.CAB.h); c.restore(); c.restore();
          const s = this.carimbo(C.nome, 70, {}), kk = Math.min(e, (v.w * 0.58) / (s.c.width / s.e)); estampa(s, d * Math.min(v.w * 0.16, 150 * e), 4 * e, kk, 0); c.restore();
        }
      }
      if (m.phase === 'gol' && m.gol && !o.replay) { // primeiro se vê a bola na rede, depois o letreiro
        const G = m.players[m.gol.side], p = m.pt - 0.16, puro = !m.gol.contra && m.gol.como !== 'contra', levou = this.fx.meu != null && this.fx.meu !== m.gol.side; this.moldaGol(c, PJ.Festa.viva(Es.marcas(m)[m.gol.side]), clamp(m.pt / 0.1, 0, 1) * clamp((PJ.Match.T.gol - m.pt) / 0.4, 0, 1) * (levou ? 0.4 : 1));
        if (p > 0) {
          const q = ease.outCubic(clamp(p / 0.26, 0, 1)), viva = PJ.Festa.viva(Es.marcas(m)[m.gol.side]), tom = tinta(viva), y = cy - 20 * e; this.faixa(c, y, levou ? 118 * e : 158 * e, levou ? PRETO : viva, q, levou ? 0.88 : 0.96);
          if (puro && !levou) this.grito(c, p, cx, y, tom); else { const s = this.carimbo(puro ? 'Levou gol!' : m.gol.contra ? 'Gol contra!' : 'Gol de rebate!', levou ? 96 : 132, { cor: levou ? BRANCO : tom, liso: 1 }); estampa(s, cx + (1 - q) * 160 * e, y, caber(s, e), 0); }
          this.tarja(c, m.gol.contra ? 'Que azar!' : PJ.nomeDe(G.char, G.enc), cx, y + (levou ? 59 : 79) * e, ease.outCubic(clamp((p - 0.36) / 0.24, 0, 1)));
        }
      }
      if (m.phase === 'aviso' && m.aviso) {
        const q = ease.outCubic(clamp(m.pt / 0.28, 0, 1)), dx = (1 - q) * 160 * e, morte = m.aviso.k === 'morte', cor = morte ? '#D8232A' : PJ.CHAR[m.aviso.char].papel, s = this.carimbo(morte ? 'Gol de ouro!' : `Lá vem ${PJ.CHAR[m.aviso.char].nome}!`, 104, { cor: tinta(cor), liso: 1 }); this.faixa(c, cy - 20 * e, 140 * e, cor, q, 0.96); estampa(s, cx + dx, cy - 20 * e, caber(s, e), 0);
        if (morte) this.tarja(c, 'O próximo gol decide', cx, cy + 50 * e, q);
      }
      if (m.phase === 'fim' && m.result) {
        const q = ease.outCubic(clamp(m.pt / 0.3, 0, 1)), r = m.result, V = m.players[r.vencedor], cor = V ? PJ.Festa.viva(Es.marcas(m)[r.vencedor]) : '#F4F2EC', s = this.carimbo(r.motivo === 'nocaute' ? 'Nocaute!' : r.vencedor < 0 ? 'Deu empate!' : 'Fim de jogo!', 112, { cor: tinta(cor), liso: 1 }); this.faixa(c, cy - 20 * e, 150 * e, cor, q, 0.96); estampa(s, cx + (1 - q) * 160 * e, cy - 20 * e, caber(s, e), 0);
        if (V) this.tarja(c, `Vitória: ${PJ.nomeDe(V.char, V.enc)}`, cx, cy + 55 * e, q);
      }
      if (m.phase === 'play' && m.clock <= 3 && m.clock > 0 && !m.sudden && !m.cfg.semRelogio) { const n = Math.ceil(m.clock), q = n - m.clock, s = this.carimbo(String(n), 170, {}); c.globalAlpha = 0.6 * (1 - q); estampa(s, cx, cy - 40 * e, e * (1 + q * 0.5), 0); c.globalAlpha = 1; }
    },

    /* A faixa: atravessa a tela inteira, com as pontas no ângulo da camisa */
    faixa(c, y, h, cor, q, a) { const v = this.v, w = v.w + h * TG, x = this.fx.reduz ? 0 : (q - 1) * w; c.save(); if (this.fx.reduz) c.globalAlpha = q; chapa(c, x - h * TG / 2, y - h / 2, w, h, cor, a, 1); c.restore(); },
    /* Tarja escura presa embaixo da faixa, com o nome de quem decidiu */
    tarja(c, txt, cx, y, q) { if (q < 0.01) return; const v = this.v, s = this.carimbo(txt, 38, { liso: 1 }), w0 = s.c.width / s.e, k = Math.min(v.hud, (v.w * 0.8) / w0), w = w0 * k, h = (s.c.height / s.e) * k, x = cx + (this.fx.reduz ? 0 : (1 - q) * 60 * v.hud); c.save(); c.globalAlpha = q; chapa(c, x - w / 2 - 14 * k, y, w + 28 * k, h, PRETO, 0.94, 1); c.drawImage(s.c, x - w / 2, y - 1.5 * k, w, h); c.restore(); },
    /* GOOOOOOL: os "O" vão nascendo um a um, como no grito, e cada letra pula no seu tempo */
    grito(c, p, cx, cy, cor) {
      const v = this.v, T = 170, n = clamp(1 + (p - 0.08) / 0.1, 1, 6), cheios = Math.floor(n), L = [['G', 1]]; for (let i = 0; i < cheios; i++) L.push(['O', 1]); if (n > cheios) L.push(['O', ease.outCubic(n - cheios)]); L.push(['L', 1], ['!', 1]);
      const peca = (q) => this.carimbo(q, T, { cor, liso: 1 }), larg = ([q, k]) => { const s = peca(q); return (s.c.width / s.e - T * 0.4) * k; }, total = L.reduce((x, q) => x + larg(q), 0), k = Math.min(v.hud, (v.w * 0.92) / (total + T * 0.3)); c.save(); c.translate(cx, cy); c.scale(k, k);
      let x = -total / 2; L.forEach((l, i) => { const s = peca(l[0]), w = larg(l), W = s.c.width / s.e, H = s.c.height / s.e, y = this.fx.reduz ? 0 : -Math.max(0, Math.sin(p * 8.5 - i * 0.62)) * 12 * clamp(p / 0.4, 0, 1); c.save(); c.translate(x + w / 2, y); c.scale(l[1], l[1]); c.drawImage(s.c, -W / 2, -H / 2, W, H); c.restore(); x += w; });
      c.restore();
    },
    /* Luz na cor do time tomando as bordas da tela */
    moldaGol(c, cor, a) {
      if (a < 0.01) return; const v = this.v, w = Math.min(v.w * 0.16, 190), k = a * (0.24 + 0.12 * Math.sin(this.t * 9)); c.save(); c.globalCompositeOperation = 'lighter';
      for (const d of [0, 1]) { const g = c.createLinearGradient(d ? v.w : 0, 0, d ? v.w - w : w, 0); g.addColorStop(0, rgba(cor, k)); g.addColorStop(1, rgba(cor, 0)); c.fillStyle = g; c.fillRect(d ? v.w - w : 0, 0, w, v.h); } c.restore();
    },

    /* Repeteco: tarjas de cinema e o selo piscando */
    moldura(c) {
      const v = this.v, e = v.hud, b = Math.min(v.h * 0.09, 54 * e); c.fillStyle = PRETO; c.fillRect(0, 0, v.w, b); c.fillRect(0, v.h - b, v.w, b);
      const s = this.carimbo('Repeteco', 40, { liso: 1 }), h = Math.min((s.c.height / s.e) * e, b * 1.25), w = (h * s.c.width) / s.c.height, r = 7 * e; if (this.fx.reduz || Math.sin(this.t * 6) > -0.3) { c.beginPath(); c.arc(24 * e, b / 2, r, 0, TAU); c.fillStyle = '#E5333A'; c.fill(); } c.drawImage(s.c, 34 * e, b / 2 - h * 0.5, w, h);
    },
  });
})(globalThis.PJ);
