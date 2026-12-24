/* ============================================================================
 * Efeitos de tela: faíscas, poeira, grama, confete, clarões, números e tremor.
 * A festa da arquibancada fica em festa.js e é comandada daqui.
 * Nascem dos eventos da simulação e não influenciam o jogo.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { TAU, clamp, ease } = PJ.U, A = PJ.Arte, G = PJ.WORLD.G, mix = PJ.Scenery.mix, { macio, rgba, NOITE, LETRA } = A, BRANCO = '#FFFFFF', OURO = '#FFD23F';
  const rnd = (a, b) => a + (b - a) * Math.random();

  class FX {
    constructor() { this.p = []; this.txt = []; this.treme = 0; this.reduz = false; this.pulo = 0; this.festa = new PJ.Festa(); this.meu = null; } // meu: lado de quem joga; null = festa igual para os dois
    limpa() { this.p.length = 0; this.txt.length = 0; this.treme = 0; this.pulo = 0; this.festa.limpa(); }
    forca(lado) { return this.meu == null || this.meu === lado ? 1 : 0.45; }
    tremor(v) { if (!this.reduz) this.treme = Math.min(22, Math.max(this.treme, v)); }

    add(o) { if (this.p.length < 360) this.p.push(Object.assign({ vx: 0, vy: 0, g: 0, r: rnd(0, TAU), vr: 0, t: 0, T: 0.6, s: 8, cor: BRANCO, k: 'faisca' }, o)); }

    /* faíscas voando de um ponto */
    lascas(x, y, n, f, cor, dir) {
      for (let i = 0; i < n; i++) { const a = dir == null ? rnd(0, TAU) : dir + rnd(-0.7, 0.7), v = f * rnd(0.35, 1); this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 900, T: rnd(0.3, 0.7), s: rnd(2.4, 5), cor: Array.isArray(cor) ? cor[i % cor.length] : cor || BRANCO }); }
    }
    poeira(x, y, n, cor, dx) { for (let i = 0; i < n; i++) this.add({ k: 'poeira', x: x + rnd(-14, 14), y: y - rnd(0, 5), vx: (dx || 0) + rnd(-90, 90), vy: rnd(-56, -8), T: rnd(0.28, 0.6), s: rnd(12, 24), cor: mix(cor || '#D8C8A8', BRANCO, 0.45) }); }
    /* tufos arrancados do gramado */
    grama(x, n, f, dx) { for (let i = 0; i < n; i++) this.add({ k: 'folha', x: x + rnd(-12, 12), y: G - rnd(0, 4), vx: (dx || 0) + rnd(-150, 150) * f, vy: rnd(-330, -90) * f, g: 1050, vr: rnd(-14, 14), T: rnd(0.35, 0.75), s: rnd(4, 8), cor: ['#5FA32E', '#3F7D1C', '#8CC64A'][i % 3] }); }
    piso(m, x, n, f, dx) { if (m.arena.estadio || m.arena.id === 'mata') this.grama(x, n, f, dx); this.poeira(x, G, Math.ceil(n / 3), m.arena.cor.chao2, (dx || 0) * 0.6); }
    estouro(x, y, s, cor, T) { this.add({ k: 'estouro', x, y, s, cor, T: T || 0.24, r: rnd(0, TAU) }); }
    risco(x, y, vx, vy, cor) { this.add({ k: 'risco', x, y, vx, vy, T: 0.18, s: Math.hypot(vx, vy) * 0.05, cor: cor || BRANCO }); }
    texto(x, y, s, o) { this.txt.push(Object.assign({ x, y, s, t: 0, T: 0.9, tam: 30, cor: BRANCO, vy: -60 }, o)); if (this.txt.length > 14) this.txt.shift(); }

    /* Traduz eventos da simulação em efeitos */
    evento(e, m) {
      const a = m.arena.cor, dono = (s) => PJ.Estadio.marcas(m)[s].cor;
      switch (e.e) {
        case 'chute': this.estouro(e.x, e.y, clamp(e.f / 24, 26, 52), BRANCO); this.lascas(e.x, e.y, 6, 420, [BRANCO, OURO], e.side ? Math.PI : 0); if (e.y > G - 60) this.piso(m, e.x, 7, 1, e.side ? -120 : 120); this.tremor(clamp((e.f - 700) / 130, 0, 5)); break;
        case 'toque': if (e.f > 260) this.estouro(e.x, e.y, clamp(e.f / 22, 14, 30), BRANCO, 0.16); break;
        case 'quique': if (e.f > 330) this.piso(m, e.x, 5, clamp(e.f / 900, 0.4, 1)); break;
        case 'pouso': if (e.f > 420) this.piso(m, e.x, 6, 0.6); break;
        case 'pulo': this.piso(m, e.x, 4, 0.5); break;
        case 'arranque': for (let i = 0; i < 6; i++) this.risco(e.x - e.d * rnd(0, 40), e.y - rnd(14, 116), -e.d * rnd(500, 1100), 0, BRANCO); this.piso(m, e.x, 8, 0.8, -e.d * 200); break;
        case 'trave': if (e.f > 300) this.festa.susto = 1; this.estouro(e.x, e.y, 34, '#CFE0FF'); this.lascas(e.x, e.y, 12, 420, [BRANCO, '#CFE0FF', OURO]); this.tremor(clamp(e.f / 110, 2, 9)); break;
        case 'canelada': this.estouro(e.x, e.y, 38, a.apoio); this.lascas(e.x, e.y, 6, 330, [BRANCO, a.apoio]); this.tremor(3); break;
        case 'dano': if (e.f >= 3) this.texto(e.x + rnd(-14, 14), e.y, '−' + Math.round(e.f), { tam: 30, cor: '#FFB3A6' }); break;
        case 'tonto': this.texto(e.x, e.y - 150, 'Tonto!', { tam: 38 }); break;
        case 'pisao': this.estouro(e.x, e.y, 30, BRANCO); break;
        case 'rede': this.estouro(e.x, e.y, 26, '#DCE8FF', 0.2); break;
        case 'espirro': this.estouro(e.x, e.y, 40, BRANCO); break;
        case 'lanca': this.estouro(e.x, e.y, 90, dono(e.side), 0.32); this.lascas(e.x, e.y, 18, 640, [dono(e.side), BRANCO, OURO]); this.tremor(8); break;
        case 'dispara': this.estouro(e.x, e.y, 66, dono(e.side)); this.tremor(7); break;
        case 'contra': this.estouro(e.x, e.y, 130, BRANCO, 0.42); this.estouro(e.x, e.y, 84, dono(e.side), 0.36); this.lascas(e.x, e.y, 28, 860, [dono(e.side), BRANCO, OURO]); this.tremor(13); this.texto(e.x, e.y - 96, e.n > 1 ? `Rebate ×${e.n}` : 'Contra-ataque!', { tam: 50, T: 1.1, cor: OURO }); break;
        case 'acertou': this.estouro(e.x, e.y, 100, dono(1 - e.side), 0.32); this.lascas(e.x, e.y, 20, 640, [dono(1 - e.side), BRANCO]); this.tremor(11); break;
        case 'mergulha': case 'emerge': for (let i = 0; i < 14; i++) this.add({ x: e.x + rnd(-24, 24), y: G, vx: rnd(-190, 190), vy: rnd(-460, -160), g: 1300, T: 0.7, s: rnd(5, 11), cor: ['#5CC9E8', '#E8FAFF'][i % 2], k: 'gota' }); this.tremor(5); break;
        case 'quebra': for (let i = 0; i < 28; i++) this.add({ x: e.x + rnd(-60, 60), y: G - rnd(0, 140), vx: rnd(-260, 260), vy: rnd(-520, -90), g: 1300, T: 0.8, s: rnd(6, 13), cor: ['#3FAFD6', '#E8FAFF'][i % 2], k: 'gota' }); this.tremor(9); break;
        case 'renda': this.estouro(e.x, e.y, 60, '#FFD6EA'); this.texto(e.x, e.y - 60, 'Segurou!', { tam: 32 }); break;
        case 'transforma': this.estouro(e.x, e.y, 150, OURO, 0.42); this.lascas(e.x, e.y, 22, 620, ['#8A82A6', BRANCO, OURO]); this.tremor(12); break;
        case 'engole': this.estouro(e.x, e.y, 70, '#E0361F'); this.tremor(6); break;
        case 'pet': this.estouro(e.x, e.y, 44, OURO); break;
        case 'ovo': this.lascas(e.x, e.y, 10, 300, [BRANCO, OURO]); break;
        case 'raio': this.tremor(12); this.lascas(e.x, G, 20, 640, ['#FFF1A8', BRANCO], -1.57); this.estouro(e.x, G - 10, 90, '#FFF1A8', 0.28); break;
        case 'espeto': case 'porteira': this.tremor(5); break;
        case 'tremor': this.tremor(20); for (let i = 0; i < 16; i++) this.poeira(rnd(60, 1220), G, 2, a.chao2); break;
        case 'perigo': this.estouro(e.x, e.y, 56, a.apoio); this.tremor(5); break;
        case 'espanta': this.estouro(e.x, e.y, 46, BRANCO); this.lascas(e.x, e.y, 8, 300, ['#B79BE0', BRANCO]); break;
        case 'gol': {
          this.tremor(16); const dura = PJ.Match.T.gol, q = PJ.Estadio.marcas(m)[e.side]; this.pulo = dura + 0.3; this.festa.gol(q, e.side, this.forca(e.side), !!m.arena.estadio, dura); const cx = e.side === 0 ? 1236 : 44, cs = [q.cor, q.cor2, BRANCO, OURO];
          this.estouro(cx, G - 100, 170, mix(q.cor, BRANCO, 0.4), 0.5);
          for (let i = 0; i < 110; i++) { const t = rnd(-2.6, -0.55); this.add({ x: cx + rnd(-20, 20), y: G - rnd(20, 180), vx: Math.cos(t) * rnd(200, 760), vy: Math.sin(t) * rnd(300, 900), g: 560, ar: 1.6, vr: rnd(-9, 9), T: rnd(1.2, 2.3), s: rnd(6, 12), cor: cs[i % 4], k: i % 4 ? 'papel' : 'faisca' }); }
          for (let i = 0; i < 60; i++) this.add({ x: rnd(-60, 1340), y: rnd(-120, 60), vx: rnd(-60, 60), vy: rnd(60, 180), g: 40, ar: 0.8, vr: rnd(-8, 8), t: -rnd(0, 0.7), T: rnd(1.6, 2.6), s: rnd(6, 12), cor: cs[i % 4], k: 'papel' }); // papel picado da arquibancada
          break;
        }
        case 'fim': if (e.side >= 0) { this.pulo = PJ.Match.T.fim + 0.6; this.festa.vitoria(PJ.Estadio.marcas(m)[e.side], e.side, this.forca(e.side), !!m.arena.estadio); } break;
        default:
      }
    }

    passo(dt, animo) {
      this.festa.passo(dt, animo);
      this.treme = Math.max(0, this.treme - this.treme * 7 * dt - 6 * dt); this.pulo = Math.max(0, this.pulo - dt);
      for (const o of this.p) { o.t += dt; if (o.t < 0) continue; o.vy += o.g * dt; if (o.ar) { const k = Math.max(0, 1 - o.ar * dt); o.vx *= k; o.vy *= k; } o.x += o.vx * dt; o.y += o.vy * dt; o.r += o.vr * dt; if (o.y > G + 46 && o.g) { if (o.k === 'papel') { o.vx = o.vy = o.g = o.vr = 0; o.y = G + 46; } else o.t = o.T; } }
      this.p = this.p.filter((o) => o.t < o.T);
      for (const o of this.txt) { o.t += dt; o.y += o.vy * dt * (1 - o.t / o.T); }
      this.txt = this.txt.filter((o) => o.t < o.T);
    }

    desenha(c) {
      c.lineJoin = 'round'; c.lineCap = 'round';
      for (const o of this.p) {
        if (o.t < 0) continue; const q = o.t / o.T, s = o.s;
        if (o.k === 'risco') { const n = Math.hypot(o.vx, o.vy) || 1, L = s * (1 - q); c.strokeStyle = rgba(o.cor, 0.75 * (1 - q)); c.lineWidth = 3 * (1 - q); c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x - (o.vx / n) * L, o.y - (o.vy / n) * L); c.stroke(); continue; }
        if (o.k === 'estouro') { // clarão, raios curtos e um anel que abre
          const R = s * (0.55 + 0.75 * ease.outCubic(q)); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - q) * (s > 120 ? 0.6 : 0.95); const w = R * 1.5; c.drawImage(macio(o.cor), o.x - w, o.y - w, w * 2, w * 2); if (q < 0.5 && s < 120) { const n = R * 0.62; c.drawImage(macio(BRANCO), o.x - n, o.y - n, n * 2, n * 2); }
          c.strokeStyle = mix(o.cor, BRANCO, 0.55); c.lineWidth = Math.max(0.8, Math.min(5, s * 0.075) * (1 - q)); c.beginPath(); c.arc(o.x, o.y, R * 0.95, 0, TAU); c.stroke(); c.lineWidth = Math.max(0.8, Math.min(3.4, s * 0.05) * (1 - q)); c.beginPath(); for (let i = 0; i < 9; i++) { const a = o.r + (i / 9) * TAU, k = 1 + ((i * 37) % 7) * 0.05; c.moveTo(o.x + Math.cos(a) * R * 0.75, o.y + Math.sin(a) * R * 0.75); c.lineTo(o.x + Math.cos(a) * R * 1.32 * k, o.y + Math.sin(a) * R * 1.32 * k); } c.stroke(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; continue;
        }
        if (o.k === 'poeira') { const r = s * (0.6 + q * 0.9); c.globalAlpha = 0.42 * (1 - q); c.drawImage(macio(o.cor), o.x - r, o.y - r * 0.8, r * 2, r * 1.6); c.globalAlpha = 1; continue; }
        if (o.k === 'faisca') { const n = Math.hypot(o.vx, o.vy) || 1, L = clamp(n * 0.03, 3, 22); c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba(o.cor, 1 - q); c.lineWidth = s * (1 - q * 0.6); c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x - (o.vx / n) * L, o.y - (o.vy / n) * L); c.stroke(); c.globalCompositeOperation = 'source-over'; continue; }
        c.save(); c.translate(o.x, o.y); c.rotate(o.r); c.globalAlpha = q > 0.75 ? (1 - q) / 0.25 : 1;
        if (o.k === 'gota') A.bolinha(c, 0, 0, s * 0.5, o.cor);
        else if (o.k === 'papel') { const v = Math.cos(o.t * 9 + o.s), h = s * 0.8 * Math.abs(v) + 0.8; c.fillStyle = v > 0 ? mix(o.cor, BRANCO, 0.12) : mix(o.cor, NOITE, 0.3); c.fillRect(-s * 0.55, -h / 2, s * 1.1, h); }
        else { c.fillStyle = o.cor; c.beginPath(); c.moveTo(-s * 0.7, 0); c.quadraticCurveTo(0, -s * 0.35, s * 0.9, 0); c.quadraticCurveTo(0, s * 0.22, -s * 0.7, 0); c.fill(); }
        c.restore();
      }
      c.globalAlpha = 1;
    }

    textos(c) {
      for (const o of this.txt) {
        const q = o.t / o.T, k = o.t < 0.12 ? ease.outBack(o.t / 0.12) : 1;
        c.save(); c.translate(o.x, o.y); c.scale(k, k); c.globalAlpha = q > 0.75 ? (1 - q) / 0.25 : 1; c.rotate(-0.05);
        c.font = `900 condensed ${o.tam}px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        c.strokeStyle = 'rgba(10,11,16,.8)'; c.lineWidth = o.tam * 0.16; c.strokeText(o.s, 0, 0); c.fillStyle = o.cor; c.fillText(o.s, 0, 0);
        c.restore();
      }
    }
  }
  PJ.FX = FX;
})(globalThis.PJ);
