/* ============================================================================
 * Efeitos de tela: lascas, poeira, riscos, números e tremor.
 * Nascem dos eventos da simulação e não influenciam o jogo.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { TAU, clamp } = PJ.U, { TINTA, PAPEL } = PJ.Wood, G = PJ.WORLD.G;
  const rnd = (a, b) => a + (b - a) * Math.random();

  class FX {
    constructor() { this.p = []; this.txt = []; this.treme = 0; this.reduz = false; this.pulo = 0; }
    limpa() { this.p.length = 0; this.txt.length = 0; this.treme = 0; this.pulo = 0; }
    tremor(v) { if (!this.reduz) this.treme = Math.min(22, Math.max(this.treme, v)); }

    add(o) { if (this.p.length < 340) this.p.push(Object.assign({ vx: 0, vy: 0, g: 0, r: rnd(0, TAU), vr: 0, t: 0, T: 0.6, s: 8, cor: PAPEL, k: 'lasca' }, o)); }

    /* lascas de madeira voando de um ponto */
    lascas(x, y, n, f, cor, dir) {
      for (let i = 0; i < n; i++) { const a = dir == null ? rnd(0, TAU) : dir + rnd(-0.7, 0.7), v = f * rnd(0.35, 1); this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 900, vr: rnd(-14, 14), T: rnd(0.35, 0.8), s: rnd(5, 12), cor: Array.isArray(cor) ? cor[i % cor.length] : cor || PAPEL }); }
    }
    poeira(x, y, n, cor, dx) { for (let i = 0; i < n; i++) this.add({ k: 'poeira', x: x + rnd(-14, 14), y: y - rnd(0, 5), vx: (dx || 0) + rnd(-100, 100), vy: rnd(-60, -8), T: rnd(0.22, 0.42), s: rnd(5, 10), cor: PJ.Scenery.mix(cor || PAPEL, PAPEL, 0.55) }); }
    estouro(x, y, s, cor, T) { this.add({ k: 'estouro', x, y, s, cor, T: T || 0.22, r: rnd(0, TAU) }); }
    risco(x, y, vx, vy, cor) { this.add({ k: 'risco', x, y, vx, vy, T: 0.18, s: Math.hypot(vx, vy) * 0.05, cor: cor || PAPEL }); }
    texto(x, y, s, o) { this.txt.push(Object.assign({ x, y, s, t: 0, T: 0.9, tam: 30, cor: PAPEL, vy: -60 }, o)); if (this.txt.length > 14) this.txt.shift(); }

    /* Traduz eventos da simulação em efeitos */
    evento(e, m) {
      const a = m.arena.cor, dono = (s) => PJ.CHAR[m.players[s].char].papel;
      switch (e.e) {
        case 'chute': this.estouro(e.x, e.y, clamp(e.f / 24, 26, 52), PAPEL); this.lascas(e.x, e.y, 5, 380, [PAPEL, a.apoio], e.side ? Math.PI : 0); this.tremor(clamp((e.f - 700) / 130, 0, 5)); break;
        case 'toque': if (e.f > 260) this.estouro(e.x, e.y, clamp(e.f / 22, 14, 30), PAPEL, 0.14); break;
        case 'quique': if (e.f > 330) this.poeira(e.x, G, 3, a.chao2); break;
        case 'pouso': if (e.f > 420) this.poeira(e.x, G, 4, a.chao2); break;
        case 'pulo': this.poeira(e.x, e.y, 3, a.chao2); break;
        case 'arranque': for (let i = 0; i < 6; i++) this.risco(e.x - e.d * rnd(0, 40), e.y - rnd(14, 116), -e.d * rnd(500, 1100), 0, PAPEL); this.poeira(e.x, e.y, 5, a.chao2, -e.d * 200); break;
        case 'trave': this.lascas(e.x, e.y, 8, 360, [PAPEL, TINTA]); this.tremor(clamp(e.f / 110, 2, 9)); break;
        case 'canelada': this.estouro(e.x, e.y, 38, a.apoio); this.lascas(e.x, e.y, 6, 330, [PAPEL, a.apoio]); this.tremor(3); break;
        case 'dano': if (e.f >= 3) this.texto(e.x + rnd(-14, 14), e.y, '−' + Math.round(e.f), { tam: 30, cor: '#FFD1C4' }); break;
        case 'tonto': this.texto(e.x, e.y - 150, 'Tonto!', { tam: 38 }); break;
        case 'pisao': this.estouro(e.x, e.y, 30, PAPEL); break;
        case 'rede': this.poeira(e.x, e.y, 4, PAPEL); break;
        case 'espirro': this.estouro(e.x, e.y, 40, PAPEL); break;
        case 'lanca': this.estouro(e.x, e.y, 90, dono(e.side), 0.3); this.lascas(e.x, e.y, 16, 620, [dono(e.side), PAPEL]); this.tremor(8); break;
        case 'dispara': this.estouro(e.x, e.y, 66, dono(e.side)); this.tremor(7); break;
        case 'contra': this.estouro(e.x, e.y, 130, PAPEL, 0.4); this.estouro(e.x, e.y, 84, dono(e.side), 0.36); this.lascas(e.x, e.y, 26, 820, [dono(e.side), PAPEL, TINTA]); this.tremor(13); this.texto(e.x, e.y - 96, e.n > 1 ? `Rebate ×${e.n}` : 'Contra-ataque!', { tam: 50, T: 1.1 }); break;
        case 'acertou': this.estouro(e.x, e.y, 100, dono(1 - e.side), 0.3); this.lascas(e.x, e.y, 18, 620, [dono(1 - e.side), PAPEL]); this.tremor(11); break;
        case 'mergulha': case 'emerge': for (let i = 0; i < 12; i++) this.add({ x: e.x + rnd(-24, 24), y: G, vx: rnd(-190, 190), vy: rnd(-460, -160), g: 1300, T: 0.7, s: rnd(5, 12), cor: ['#7CC7E8', PAPEL][i % 2], k: 'gota' }); this.tremor(5); break;
        case 'quebra': for (let i = 0; i < 26; i++) this.add({ x: e.x + rnd(-60, 60), y: G - rnd(0, 140), vx: rnd(-260, 260), vy: rnd(-520, -90), g: 1300, T: 0.8, s: rnd(6, 14), cor: ['#4FB3BF', PAPEL][i % 2], k: 'gota' }); this.tremor(9); break;
        case 'renda': this.estouro(e.x, e.y, 60, PAPEL); this.texto(e.x, e.y - 60, 'Segurou!', { tam: 32 }); break;
        case 'transforma': this.estouro(e.x, e.y, 150, '#FFE14A', 0.4); this.lascas(e.x, e.y, 20, 600, ['#75657F', PAPEL]); this.tremor(12); break;
        case 'engole': this.estouro(e.x, e.y, 70, '#D8362F'); this.tremor(6); break;
        case 'pet': this.estouro(e.x, e.y, 44, '#F7C23E'); break;
        case 'ovo': this.lascas(e.x, e.y, 10, 300, ['#FFFFFF', '#F7C23E']); break;
        case 'raio': this.tremor(12); this.lascas(e.x, G, 18, 620, ['#FFF1A8', PAPEL], -1.57); this.estouro(e.x, G - 10, 90, '#FFF1A8', 0.25); break;
        case 'espeto': case 'porteira': this.tremor(5); break;
        case 'tremor': this.tremor(20); for (let i = 0; i < 16; i++) this.poeira(rnd(60, 1220), G, 2, a.chao2); break;
        case 'perigo': this.estouro(e.x, e.y, 56, a.apoio); this.tremor(5); break;
        case 'espanta': this.estouro(e.x, e.y, 46, PAPEL); this.lascas(e.x, e.y, 8, 300, [TINTA, PAPEL]); break;
        case 'gol': {
          this.tremor(16); this.pulo = 1.9;
          const cx = e.side === 0 ? 1240 : 40, cs = [dono(e.side), PAPEL, a.apoio, '#F7C23E'];
          for (let i = 0; i < 90; i++) { const t = rnd(-2.6, -0.55); this.add({ x: cx + rnd(-20, 20), y: G - rnd(20, 180), vx: Math.cos(t) * rnd(200, 760), vy: Math.sin(t) * rnd(300, 900), g: 620, vr: rnd(-12, 12), T: rnd(0.9, 1.9), s: rnd(6, 14), cor: cs[i % 4], k: i % 3 ? 'lasca' : 'papel' }); }
          break;
        }
        default:
      }
    }

    passo(dt) {
      this.treme = Math.max(0, this.treme - this.treme * 7 * dt - 6 * dt); this.pulo = Math.max(0, this.pulo - dt);
      for (const o of this.p) { o.t += dt; o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.r += o.vr * dt; if (o.y > G + 60 && o.g) o.t = o.T; }
      this.p = this.p.filter((o) => o.t < o.T);
      for (const o of this.txt) { o.t += dt; o.y += o.vy * dt * (1 - o.t / o.T); }
      this.txt = this.txt.filter((o) => o.t < o.T);
    }

    desenha(c) {
      c.lineJoin = 'round';
      for (const o of this.p) {
        const q = o.t / o.T, s = o.s;
        if (o.k === 'risco') { const n = Math.hypot(o.vx, o.vy) || 1, L = s * (1 - q); c.strokeStyle = o.cor; c.lineWidth = 3.4 * (1 - q); c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x - (o.vx / n) * L, o.y - (o.vy / n) * L); c.stroke(); continue; }
        if (o.k === 'estouro') { // clarão em ponta, como explosão entalhada
          const n = 11, R = s * (0.55 + 0.6 * PJ.U.ease.outCubic(q)), r0 = R * (0.42 + q * 0.5);
          c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = o.r + (i / (n * 2)) * TAU, k = i % 2 ? r0 : R * (1 + ((i * 37) % 7) * 0.04); c[i ? 'lineTo' : 'moveTo'](o.x + Math.cos(a) * k, o.y + Math.sin(a) * k); } c.closePath();
          if (q < 0.55) { c.fillStyle = o.cor; c.fill(); } c.strokeStyle = TINTA; c.lineWidth = 4 * (1 - q) + 0.6; c.stroke(); continue;
        }
        c.save(); c.translate(o.x, o.y); c.rotate(o.r); c.fillStyle = o.cor; c.strokeStyle = TINTA; c.lineWidth = 1.8; c.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1;
        c.beginPath();
        if (o.k === 'poeira') { c.globalAlpha = 1; c.arc(0, 0, Math.max(0.6, s * Math.sin(Math.PI * Math.min(1, 0.25 + q * 0.75))), 0, TAU); c.fill(); c.lineWidth = 1.6; c.stroke(); }
        else if (o.k === 'gota') { c.arc(0, 0, s * 0.5, 0, TAU); c.fill(); c.stroke(); }
        else if (o.k === 'papel') { c.rect(-s * 0.6, -s * 0.4 * Math.abs(Math.cos(o.t * 9 + o.s)), s * 1.2, s * 0.8 * Math.abs(Math.cos(o.t * 9 + o.s)) + 1); c.fill(); c.stroke(); }
        else { c.moveTo(-s * 0.7, s * 0.25); c.lineTo(s * 0.8, 0); c.lineTo(-s * 0.4, -s * 0.35); c.closePath(); c.fill(); c.stroke(); }
        c.restore();
      }
    }

    textos(c) {
      for (const o of this.txt) {
        const q = o.t / o.T, k = o.t < 0.12 ? PJ.U.ease.outBack(o.t / 0.12) : 1;
        c.save(); c.translate(o.x, o.y); c.scale(k, k); c.globalAlpha = q > 0.75 ? (1 - q) / 0.25 : 1; c.rotate(-0.05);
        c.font = `900 ${o.tam}px "Londrina Solid", "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        c.strokeStyle = TINTA; c.lineWidth = o.tam * 0.26; c.strokeText(o.s, 0, 0); c.fillStyle = o.cor; c.fillText(o.s, 0, 0);
        c.restore();
      }
    }
  }
  PJ.FX = FX;
})(globalThis.PJ);
