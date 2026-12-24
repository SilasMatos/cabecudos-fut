/* ============================================================================
 * Multiplayer System (sincronização) — as duas pontas da mesma peleja. Sem DOM.
 *
 * Quem cria a sala é o DONO: a simulação dele é a que vale. A VISITA não espera
 * resposta para se mexer: ela roda um pouquinho à frente, com os próprios
 * comandos e um palpite sobre os do dono. Quando chega uma fotografia (30 por
 * segundo), ela volta para aquele passo, refaz a conta até agora e disfarça a
 * diferença em poucos quadros.
 *
 * Nada depende de ordem nem de entrega garantida: cada mensagem repete os
 * últimos comandos e eventos, e perder uma ou outra não faz falta. O que chega
 * é conferido antes de usar.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { clamp } = PJ.U, Mt = PJ.Match, DT = PJ.DT, W = PJ.WORLD;

  const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; // seis botões = 64 combinações
  const APERTO = 4 | 8 | 16 | 32;     // pulo, chute, arranque e poder contam pelo aperto
  const CADA = 4;                     // passos entre fotografias (a sala do claude.ai já junta os envios: lá são 2)
  const REPETE = 60;                  // comandos repetidos em cada mensagem: meio segundo
  const LEMBRA = 72;                  // passos em que um evento continua sendo repetido
  const SILENCIO = 1.2;               // segundos sem notícia até o jogo esperar
  const SOBRA = 2;                    // folga mínima, em passos, para os comandos chegarem a tempo
  const ADIANTE = 150;                // o máximo que a visita anda sem confirmação

  /* Comandos de um lado: um número por passo */
  class Trilha {
    constructor() { this.v = []; this.ult = -1; }
    poe(t, n) { const u = this.ult < 0 ? 0 : this.v[this.ult]; for (let i = this.ult + 1; i < t; i++) this.v[i] = u; this.v[t] = n; if (t > this.ult) this.ult = t; }
    le(t) { return this.ult < 0 ? 0 : this.v[Math.min(t, this.ult)] || 0; } // depois do último, repete o que estava apertado
    texto(de) { let s = ''; for (let t = Math.max(0, de); t <= this.ult; t++) s += LETRAS[this.v[t] || 0]; return [this.ult, s]; }
    /* Junta o que chegou; `tarde(aperto)` avisa de botão apertado num passo que já passou */
    junta(q, agora, tarde) {
      if (!Array.isArray(q)) return; const [u, s] = q; if (!Number.isInteger(u) || typeof s !== 'string' || s.length > 400 || u > agora + 1200) return;
      for (let j = 0, t = u - s.length + 1; j < s.length; j++, t++) {
        if (t <= this.ult) continue; const n = LETRAS.indexOf(s[j]); if (n < 0) return;
        if (tarde && t < agora) tarde(n & ~this.le(t - 1) & APERTO); this.poe(t, n);
      }
    }
  }

  /* Evento → versão curta para viajar, e de volta com conferência */
  const enxuga = (e) => { const o = {}; for (const k in e) { const v = e[k]; if (typeof v === 'number') o[k] = Math.round(v * 10) / 10; else if (typeof v === 'string' || v === true) o[k] = v; } return o; };
  const EVENTOS = new Set(['chute', 'toque', 'quique', 'trave', 'rede', 'espirro', 'pulo', 'pouso', 'pisao', 'arranque', 'pernada', 'canelada', 'tonto', 'dano', 'efeito', 'fimEfeito', 'cheio', 'poder', 'lanca', 'dispara', 'vira', 'quebra', 'mergulha', 'emerge', 'transforma', 'suga', 'engole', 'vazio', 'contra', 'acertou', 'renda', 'apito', 'tique', 'gol', 'morteSubita', 'fim', 'aviso', 'raio', 'espanta', 'espeto', 'porteira', 'tremor', 'perigo']);
  const GRAVES = new Set(['gol', 'morteSubita', 'fim', 'apito']);
  function confere(e) {
    if (!e || typeof e !== 'object' || !EVENTOS.has(e.e)) return null; const o = { e: e.e };
    for (const k of ['x', 'y', 'f', 't', 'n', 'd', 'rali', 'relogio']) if (typeof e[k] === 'number' && Number.isFinite(e[k])) o[k] = clamp(e[k], -5000, 5000);
    if (e.side === 0 || e.side === 1) o.side = e.side; if (typeof e.k === 'string' && /^[a-zA-Z]{1,14}$/.test(e.k)) o.k = e.k; if (typeof e.como === 'string') o.como = e.como.slice(0, 12); if (e.contra === true) o.contra = true; if (e.longe === true) o.longe = true;
    if (o.e === 'poder' && (o.side == null || !Object.prototype.hasOwnProperty.call(PJ.Abilities.defs, o.k))) return null;
    if (['lanca', 'dispara', 'contra', 'acertou', 'gol', 'canelada'].includes(o.e) && o.side == null) return null;
    return o;
  }

  /* ------------------------------------------------------------------- dono --- */
  class Dono {
    /* atraso: passos que os meus comandos esperam, para a visita saber deles
     * com antecedência (divide a demora da rede entre os dois) */
    constructor(m, o) { this.m = m; this.k = o.k; this.atraso = o.atraso || 0; this.cada = o.cada || CADA; this.meu = new Trilha(); this.dele = new Trilha(); this.tarde = 0; this.folga = 99; this.evs = []; this.id = 0; this.acum = 0; this.foi = -99; this.h = 0; this.hDele = null; this.calado = 0; this.aoPasso = null; this.atrasados = 0; }
    get lado() { return 0; }
    recebe(q) {
      if (!q || q.k !== this.k) return; if (q.h !== this.hDele) { this.hDele = q.h; this.calado = 0; }
      this.dele.junta(q.i, this.m.tick, (n) => { this.tarde |= n; });
    }
    get esperando() { return this.calado > SILENCIO; }
    /* Avança o tempo e devolve os eventos novos */
    anda(dt, ler) {
      this.calado += dt; const novos = []; if (this.esperando) { this.acum = 0; return novos; }
      this.acum += dt; let n = 0; const m = this.m;
      while (this.acum >= DT && n < 14 && !m.acabou) {
        this.acum -= DT; n++; const t = m.tick; this.meu.poe(t + this.atraso, ler()); const dele = this.dele.le(t) | this.tarde; this.tarde = 0;
        const f = this.dele.ult - t; if (f < this.folga) this.folga = f; if (f < 0) this.atrasados++;
        Mt.tick(m, [Mt.deBits(this.meu.le(t)), Mt.deBits(dele)]); if (this.aoPasso) this.aoPasso(m);
        for (const e of m.events.splice(0)) { this.evs.push([++this.id, m.tick, enxuga(e)]); novos.push(e); }
      }
      if (n >= 14) this.acum = 0; this.evs = this.evs.filter(([, t, e]) => t >= m.tick - (GRAVES.has(e.e) ? 480 : LEMBRA)); return novos;
    }
    /* Mensagem a mandar agora, ou null se ainda não é hora */
    quadro() {
      const m = this.m; if (!this.esperando && m.tick - this.foi < this.cada) return null; this.foi = m.tick; const f = this.folga; this.folga = 99;
      return { k: this.k, h: ++this.h, s: Mt.estado(m), a: this.dele.ult, f: f === 99 ? this.dele.ult - m.tick : f, i: this.meu.texto(m.tick), e: this.evs.slice(-24) };
    }
    mostra(f) { f(); }
  }

  /* ----------------------------------------------------------------- visita --- */
  const VAZIO = () => [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], LIMITE = [230, 230, 280];
  class Visita {
    /* largada: quantos passos à frente do dono começar (tempo de ida e volta) */
    constructor(m, o) { this.m = m; this.k = o.k; this.largada = o.largada || 14; m.previsao = true; this.meu = new Trilha(); this.dele = new Trilha(); this.t = -1; this.nova = null; this.acum = 0; this.vel = 1; this.folgas = []; this.pulou = { ate: -1, n: 0 }; this.id = 0; this.palpites = []; this.fila = []; this.off = VAZIO(); this.h = 0; this.hDele = null; this.calado = 0; this.aoPasso = null; this.erros = []; }
    get lado() { return 1; }
    get esperando() { return this.calado > SILENCIO; }
    recebe(q) {
      if (!q || q.k !== this.k || !Array.isArray(q.s)) return; if (q.h !== this.hDele) { this.hDele = q.h; this.calado = 0; }
      const t = q.s[0]; if (!Number.isInteger(t) || t <= this.t || (this.nova && t <= this.nova.s[0])) return; this.nova = q;
    }
    lugares() { const [a, b] = this.m.players, c = this.m.ball; return [a, b, c].map((o) => ({ x: o.x, y: o.y })); }
    aplica(q) {
      const m = this.m, primeira = this.t < 0, G = m.tick, antes = this.lugares(), faseAntes = m.phase;
      Mt.poe(m, q.s); const B = this.t = m.tick; this.dele.junta(q.i, B);
      // a visita precisa estar adiantada o bastante para os comandos chegarem a tempo
      let alvo = primeira ? B + this.largada : Math.max(G, B); if (typeof q.f === 'number' && typeof q.a === 'number' && !primeira) { this.folgas.push(q.f + (q.a < this.pulou.ate ? this.pulou.n : 0)); if (this.folgas.length > 20) this.folgas.shift(); }
      const menor = this.folgas.length ? Math.min(...this.folgas) : SOBRA, falta = SOBRA - menor; this.vel = 1 + clamp(falta * 0.004, falta < -24 ? -0.35 : -0.03, 0.04);
      if (falta > 14 && this.folgas.length > 3) { const n = Math.min(60, falta); alvo += n; this.pulou = { ate: alvo, n: n }; this.folgas = this.folgas.map((f) => f + n); }
      alvo = Math.min(alvo, B + 360);
      for (let t = B; t < alvo; t++) { if (t > this.meu.ult) this.meu.poe(t, this.meu.le(t) & 3); Mt.tick(m, [Mt.deBits(this.dele.le(t)), Mt.deBits(this.meu.le(t))]); m.events.length = 0; }
      // disfarça a diferença entre o palpite e o que era
      const nova = (m.phase === 'saida' || m.phase === 'aviso') && m.phase !== faseAntes, agora = this.lugares();
      this.off.forEach((o, i) => { const x = antes[i].x - agora[i].x, y = antes[i].y - agora[i].y; if (!primeira && alvo === G) this.erros.push([i, Math.hypot(x, y)]); o.x += x; o.y += y; if (primeira || nova || Math.hypot(o.x, o.y) > LIMITE[i]) o.x = o.y = 0; }); if (this.erros.length > 900) this.erros.splice(0, 300);
      // eventos do dono que ainda não foram mostrados por conta própria
      for (const q2 of Array.isArray(q.e) ? q.e.slice(0, 40) : []) {
        if (!Array.isArray(q2) || !(q2[0] > this.id)) continue; const [id, t, bruto] = q2; this.id = id; const e = confere(bruto); if (!e) continue;
        const p = this.palpites.find((x) => !x.ok && x.e === e.e && x.side === e.side && Math.abs(x.t - t) < 30); if (p) { p.ok = true; continue; }
        if (B - t > 90 && !GRAVES.has(e.e)) continue; this.fila.push(e); this.palpites.push({ e: e.e, side: e.side, t, ok: true });
      }
    }
    anda(dt, ler) {
      this.calado += dt; const m = this.m, novos = [];
      if (this.nova) { const q = this.nova; this.nova = null; try { this.aplica(q); } catch (e) { this.t = Math.max(this.t, 0); } }
      if (this.t < 0 || this.esperando) { this.acum = 0; return novos; }
      let fita = this.fila; novos.push(...this.fila); this.fila = [];
      this.acum += dt * this.vel; let n = 0;
      while (this.acum >= DT && n < 16) {
        this.acum -= DT; n++; const t = m.tick; if (t - this.t > ADIANTE) { this.acum = 0; break; } if (t > this.meu.ult) this.meu.poe(t, ler());
        Mt.tick(m, [Mt.deBits(this.dele.le(t)), Mt.deBits(this.meu.le(t))]);
        for (const e of m.events.splice(0)) { if (this.palpites.some((x) => x.e === e.e && x.side === e.side && Math.abs(m.tick - x.t) < 5)) continue; this.palpites.push({ e: e.e, side: e.side, t: m.tick, ok: false }); novos.push(e); fita.push(e); }
        if (this.aoPasso) { m.events = fita; this.aoPasso(m); m.events = []; } fita = [];
      }
      if (n >= 16) this.acum = 0; if (this.palpites.length > 80) this.palpites = this.palpites.filter((x) => m.tick - x.t < 240);
      const q = Math.exp(-dt * 13); for (const o of this.off) { o.x *= q; o.y *= q; } return novos;
    }
    quadro() { return { k: this.k, h: ++this.h, i: this.meu.texto(this.meu.ult - REPETE + 1) }; }
    /* Desenha com a correção suavizada */
    mostra(f) {
      const L = [this.m.players[0], this.m.players[1], this.m.ball], era = this.lugares();
      L.forEach((o, i) => { o.x += this.off[i].x; o.y = Math.min(o.y + this.off[i].y, Math.max(era[i].y, W.G)); }); try { f(); } finally { L.forEach((o, i) => { o.x = era[i].x; o.y = era[i].y; }); }
    }
  }

  PJ.Net = { Dono, Visita, Trilha, SILENCIO, confere };
})(globalThis.PJ);
