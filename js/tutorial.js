/* ============================================================================
 * Treino — oito lições jogadas dentro de uma partida de verdade, sem placar.
 * O Mandacaru faz o papel de parceiro: fica parado, lança um poder para você
 * rebater e, na última lição, joga de leve.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { h, $ } = PJ.UI, W = PJ.WORLD, P = PJ.Player, Ball = PJ.Ball, PREMIO = 150;

  /* Nome do comando do jeito que a pessoa está jogando: tecla ou botão da tela */
  const T = (b) => (PJ.Input.temToque() ? h('b.bot', null, { l: 'seta da esquerda', r: 'seta da direita', j: 'Pular', k: 'Chutar', p: 'Poder', d: 'Arranque' }[b]) : h('kbd', null, PJ.UI.tecla(PJ.Input.tecla(0, b))));
  const jaAge = (p) => PJ.Abilities.defs[PJ.CHAR[p.char].poder].tipo === 'ja';

  const LICOES = [
    { tit: 'Andar e pular', n: 3, txt: () => ['Ande com ', T('l'), ' e ', T('r'), '. ', T('j'), ' pula; segure para subir mais.'], faltam: ['para a esquerda', 'para a direita', 'um pulo'] },
    { tit: 'Chutar', n: 2, bola: 120, txt: () => ['Chegue perto da bola e aperte ', T('k'), '.'] },
    { tit: 'Rasteiro e cobertura', n: 2, bola: 110, txt: () => ['A direção muda o chute. Segure ', T('r'), ' e chute: sai rasteiro. Segure ', T('l'), ' e chute: sai por cobertura.'], faltam: ['um rasteiro', 'um por cobertura'] },
    { tit: 'Cabecear', n: 2, bola: 6, txt: () => ['Fique embaixo da bola e deixe cair na testa. Pulando na hora, ela sai mais forte.'] },
    { tit: 'Arranque', n: 2, txt: () => [T('d'), ' dá um arranque. Tocar duas vezes na mesma direção também. Use para chegar antes na bola.'] },
    { tit: 'Usar o poder', n: 1, bola: 110, txt: (m) => ['A sanfona lá em cima encheu. Aperte ', T('p'), ' e ', jaAge(m.players[0]) ? 'veja o que acontece; depois chute a bola.' : 'encoste na bola para soltar o golpe.'] },
    { tit: 'Rebater o poder do rival', n: 1, txt: () => ['O Mandacaru vai soltar o golpe dele. Espere a bola chegar e aperte ', T('k'), ' na hora: ela volta mais rápida.'] },
    { tit: 'Fazer um gol', n: 1, txt: () => ['Agora vale. Passe pelo Mandacaru e faça um gol.'] },
  ];

  class Aula {
    constructor(m, ao) { this.m = m; this.ao = ao; this.i = -1; this.el = $('#licao'); this.el.hidden = false; m.phase = 'play'; m.travado = false; m.pt = 0; this.proxima(); }
    get L() { return LICOES[this.i]; }

    proxima() {
      this.i++; if (this.i >= LICOES.length) { this.fecha(); this.ao(); return; }
      const m = this.m, [p, q] = m.players; this.feito = new Set(); this.q = 0; this.t = 0; this.longe = 0; this.pausa = 0; this.x0 = null; this.tent = 0; this.recado = ''; m.licao = `${this.i + 1} de ${LICOES.length}`;
      P.reset(p, 330); P.reset(q, 1010); p.carga = q.carga = 0; p.energia = this.i === 5 ? 100 : 0; q.energia = 0; m.props = []; q.cpu = false; m.score = [0, 0];
      if (this.L.bola != null) this.traz(); else Ball.reset(m.ball, this.i === 7 ? 640 : this.i === 6 ? 1010 : 830, 0);
      if (this.i === 6) this.saca(); if (this.i === 7) { q.cpu = true; q.lvl = 0.02; q.ai = null; } this.pinta();
    }
    traz() { const p = this.m.players[0]; Ball.reset(this.m.ball, PJ.U.clamp(p.x + this.L.bola, 170, 900), 0); this.m.ball.y = 190; this.longe = 0; }
    /* O parceiro prepara o golpe: poder armado e bola caindo na testa dele */
    saca() { const m = this.m, q = m.players[1]; P.reset(m.players[0], 300); P.reset(q, 1010); m.props = []; q.carga = P.CARGA; Ball.reset(m.ball, 1004, 0); m.ball.y = 60; this.esperaSaque = 0; }

    pinta() {
      const L = this.L, falta = L.faltam && this.q < L.n ? L.faltam.filter((_, k) => !this.feito.has(k)) : null;
      this.el.replaceChildren(h('b.tit', null, L.tit), h('p', null, L.txt(this.m)), h('div.linha', null, h('span.pontos', { 'aria-label': `${this.q} de ${L.n}` }, Array.from({ length: L.n }, (_, k) => h('i' + (k < this.q ? '.on' : '')))), this.recado ? h('em', null, this.recado) : falta && falta.length < L.n ? h('em', null, 'Falta ' + falta.join(' e ')) : null, h('button.link', { type: 'button', onclick: (e) => { e.currentTarget.blur(); if (!this.pausa) this.proxima(); } }, 'Pular lição')));
    }
    ponto(k) { if (this.pausa || this.feito.has(k)) return; this.feito.add(k); this.q = this.feito.size; const p = this.m.players[0]; this.recado = ''; if (this.q >= this.L.n) { this.pausa = 1.15; this.ao.boa(p); } else PJ.Audio.toca('compra'); this.pinta(); }
    diz(s) { if (this.recado !== s) { this.recado = s; this.pinta(); } }

    /* Câmera lenta nas primeiras tentativas de rebater */
    get vel() { const b = this.m.ball; return this.i === 6 && this.tent < 3 && b.sp && b.sp.owner === 1 && b.x - this.m.players[0].x < 330 && b.x > this.m.players[0].x ? 0.4 : 1; }

    /* Depois de cada passo. Devolve os eventos que devem virar som e efeito */
    passo(dt) {
      const m = this.m, [p, q] = m.players, b = m.ball, i = this.i, evs = m.events.filter((e) => i === 7 || (e.e !== 'gol' && e.e !== 'fim')); m.events.length = 0; this.t += dt;
      if (this.pausa) { this.pausa -= dt; if (this.pausa <= 0) { this.pausa = 0; this.proxima(); return evs; } }
      if (i !== 5 && i !== 7) p.energia = 0; if (i !== 6) q.carga = 0; m.score[0] = m.score[1] = 0;
      if (i === 0) { if (this.x0 == null) this.x0 = p.x; if (p.x < this.x0 - 90) { this.ponto(0); this.x0 = this.feito.has(1) ? this.x0 : p.x; } if (p.x > this.x0 + 90) { this.ponto(1); this.x0 = this.feito.has(0) ? this.x0 : p.x; } }
      for (const e of evs) {
        if (e.side !== 0) continue;
        if (i === 0 && e.e === 'pulo') this.ponto(2);
        else if (i === 1 && e.e === 'chute') this.ponto(this.q);
        else if (i === 2 && e.e === 'chute') { const f = (p.mx || 0) * p.dir; if (f > 0) this.ponto(0); else if (f < 0) this.ponto(1); else this.diz('Esse saiu médio: segure uma direção'); }
        else if (i === 3 && e.e === 'toque' && e.k === 'cabeca') this.ponto(this.q);
        else if (i === 4 && e.e === 'arranque') this.ponto(this.q);
        else if (i === 5 && (e.e === 'lanca' || e.e === 'dispara')) this.ponto(0);
        else if (i === 6 && e.e === 'contra') this.ponto(0);
        else if (i === 7 && e.e === 'gol') this.ponto(0);
      }
      if (i === 5 && !this.pausa && p.energia < 100 && p.carga <= 0 && p.fx.beast <= 0 && !b.sp && !m.props.length && m.hitstop <= 0) p.energia = 100;
      if (i === 6 && !this.pausa) {
        const levou = evs.some((e) => e.e === 'acertou' && e.side === 0), passou = m.phase === 'gol'; this.esperaSaque += dt;
        if (levou || passou) { this.tent++; this.diz(levou ? 'Quase: chute um tiquinho antes' : 'Passou: fique na linha da bola'); this.volta = 1.3; }
        if (this.volta > 0) { this.volta -= dt; if (this.volta <= 0) this.saca(); } else if (!b.sp && q.carga <= 0 && this.esperaSaque > 2.6) this.saca();
      }
      if (m.phase === 'gol' && i !== 7) { m.phase = 'play'; m.travado = false; m.gol = null; if (this.L.bola != null) this.traz(); else if (i !== 6) Ball.reset(b, 830, 0); }
      if (this.L.bola != null && !b.sp && !this.pausa) { const d = Math.abs(b.x - p.x); this.longe = d > 300 || b.x < p.x - 60 ? this.longe + dt : 0; if (this.longe > 1.5) this.traz(); }
      return evs;
    }
    parceiro() { return P.semComando(); }
    fecha() { this.el.hidden = true; this.el.replaceChildren(); }
  }

  /* Tela de fim de treino */
  PJ.UI.Telas.formado = (arg) => {
    const { vai, bt, contos } = PJ.UI;
    return h('section.tela.t-formado', { style: { '--fundo': '#D9C49A' } }, h('div.podio', null, PJ.MenuArt.cabeca(arg.char, 220, { expr: 'grito', itens: PJ.Save.itensDe(arg.char), enc: PJ.Save.vaiEncantado(arg.char) }), h('h1', null, 'Treino feito'), h('p.verso', null, 'Já conhece o pé, a testa,', h('br'), 'o arranque e o contragolpe;', h('br'), 'falta agora achar a festa', h('br'), 'e botar tudo a galope.'),
      arg.premio ? h('p.ganho', null, 'Pelo esforço: ', contos(arg.premio, 30)) : null, h('div.linha.acoes', null, bt('Jogar o Arcade', () => vai('modo', { id: 'arcade' }, { troca: true }), 'amarelo', { 'data-foco': true }), bt('Ver todos os modos', () => vai('modos', null, { troca: true }), 'papel'))));
  };

  PJ.Treino = { Aula, LICOES, PREMIO };
})(globalThis.PJ);
