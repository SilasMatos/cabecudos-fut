/* ============================================================================
 * Treino — lições jogadas dentro de uma partida de verdade, sem placar.
 * O rival faz o papel de parceiro: fica parado, lança um poder para você rebater
 * e, na última lição, joga de leve. Quem treina com gente de time não tem poder,
 * então as duas lições de poder ficam de fora.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { h, $ } = PJ.UI, W = PJ.WORLD, P = PJ.Player, Ball = PJ.Ball, PREMIO = 150;

  /* Nome do comando do jeito que a pessoa está jogando: tecla ou botão da tela */
  const BOTAO = { l: ['←', 'seta da esquerda'], r: ['→', 'seta da direita'], j: ['Pular'], k: ['Chutar'], p: ['Poder'], d: ['Arranque'] };
  const T = (b) => (PJ.Input.temToque() ? h('b.bot', { 'aria-label': BOTAO[b][1] || BOTAO[b][0] }, BOTAO[b][0]) : h('kbd', null, PJ.UI.tecla(PJ.Input.tecla(0, b))));
  /* Golpe de alguém em campo, ou null se joga só na bola */
  const golpe = (p) => (!p.semPoder && PJ.Abilities.defs[PJ.CHAR[p.char].poder]) || null;

  const nomeDe = (p) => PJ.CHAR[p.char].nome;

  /* n: pontos para passar · bola: distância em que ela cai · faltam: nome de cada
   * ponto. Texto curto: no celular o quadro não pode cobrir quem está jogando. */
  const LICOES = [
    { id: 'andar', tit: 'Andar e pular', n: 3, txt: () => ['Ande com ', T('l'), ' e ', T('r'), '. ', T('j'), ' pula; segure para subir mais.'], faltam: ['para a esquerda', 'para a direita', 'um pulo'] },
    { id: 'chutar', tit: 'Chutar', n: 2, bola: 120, txt: () => ['Chegue perto da bola e aperte ', T('k'), '. Correndo, sai mais forte; no ar, sai mais reto.'] },
    { id: 'direcao', tit: 'Rasteiro e cobertura', n: 2, bola: 110, txt: () => ['Chute segurando ', T('r'), ': sai rasteiro e mergulha. Segurando ', T('l'), ', sai por cobertura, flutua e freia no quique.'], faltam: ['um rasteiro', 'um por cobertura'] },
    { id: 'cabecear', tit: 'Cabecear', n: 2, bola: 6, txt: () => ['Deixe a bola cair na testa. No pulo ela sai mais forte e dá para mirar: ', T('r'), ' manda reto, ', T('l'), ' manda para o alto.'], faltam: ['uma de pé', 'uma no pulo'] },
    { id: 'arranque', tit: 'Arranque', n: 2, txt: () => [T('d'), ' ou dois toques na mesma direção: você dispara. Serve para chegar antes, e o chute no embalo sai mais forte.'] },
    { id: 'poder', tit: 'Usar o poder', n: 1, bola: 110, txt: (m) => ['A barra de poder encheu: aperte ', T('p'), golpe(m.players[0]).tipo === 'ja' ? ' e depois chute a bola.' : ' e encoste na bola.', ' Só o folclore tem golpe; no Futebol Raiz ninguém usa poder.'] },
    { id: 'rebater', tit: 'Rebater o poder do rival', n: 1, txt: (m) => [`${nomeDe(m.players[1])} vai soltar um golpe. Quando a bola chegar, aperte `, T('k'), ' na hora: ela volta mais rápida.'] },
    { id: 'gol', tit: 'Fazer um gol', n: 1, txt: (m) => [`Agora vale. Passe por ${nomeDe(m.players[1])} e faça um gol.`] },
  ];

  class Aula {
    constructor(m, ao) {
      const [meu, dele] = m.players.map(golpe); this.lista = LICOES.filter((l) => (l.id === 'poder' ? meu : l.id === 'rebater' ? meu && dele && dele.tipo === 'bola' : true));
      this.m = m; this.ao = ao; this.i = -1; this.el = $('#licao'); this.el.hidden = false; m.phase = 'play'; m.travado = false; m.pt = 0; this.proxima();
    }
    get L() { return this.lista[this.i]; }

    proxima() {
      this.i++; if (this.i >= this.lista.length) { this.fecha(); this.ao(); return; }
      const m = this.m, [p, q] = m.players, id = this.L.id; this.feito = new Set(); this.q = 0; this.t = 0; this.longe = 0; this.pausa = 0; this.x0 = null; this.tent = 0; this.volta = 0; this.recado = ''; m.licao = `${this.i + 1} de ${this.lista.length}`;
      P.reset(p, 330); P.reset(q, 1010); p.carga = q.carga = 0; p.energia = id === 'poder' ? 100 : 0; q.energia = 0; m.props = []; q.cpu = false; m.score = [0, 0];
      if (this.L.bola != null) this.traz(); else Ball.reset(m.ball, id === 'gol' ? 640 : 830, 0);
      if (id === 'rebater') this.saca(); if (id === 'gol') { q.cpu = true; q.lvl = 0.02; q.ai = null; } this.pinta();
    }
    traz() { const p = this.m.players[0]; Ball.reset(this.m.ball, PJ.U.clamp(p.x + this.L.bola, 170, 900), 0); this.m.ball.y = 190; this.longe = 0; }
    /* O parceiro prepara o golpe: poder armado e bola caindo na testa dele */
    saca() { const m = this.m, q = m.players[1]; P.reset(m.players[0], 300); P.reset(q, 1010); m.props = []; q.carga = P.CARGA; Ball.reset(m.ball, 1004, 0); m.ball.y = 60; this.esperaSaque = 0; }

    pinta() {
      const L = this.L, falta = L.faltam && this.q < L.n ? L.faltam.filter((_, k) => !this.feito.has(k)) : null;
      this.el.replaceChildren(h('b.tit', null, L.tit), h('p', null, L.txt(this.m)), h('div.linha', null, h('span.pontos', { 'aria-label': `${this.q} de ${L.n}` }, Array.from({ length: L.n }, (_, k) => h('i' + (k < this.q ? '.on' : '')))), this.recado ? h('em', null, this.recado) : falta && falta.length < L.n ? h('em', null, 'Falta ' + falta.join(' e ')) : null, h('button.link', { type: 'button', onclick: (e) => { e.currentTarget.blur(); if (!this.pausa) this.proxima(); } }, 'Pular lição')));
    }
    ponto(k) { if (this.pausa || this.feito.has(k)) return; this.feito.add(k); this.q = this.feito.size; const p = this.m.players[0]; this.recado = ''; if (this.q >= this.L.n) { this.pausa = this.L.id === 'gol' ? 9 : 1.15; this.ao.boa(p); } else PJ.Audio.toca('compra'); this.pinta(); }
    diz(s) { if (this.recado !== s) { this.recado = s; this.pinta(); } }

    /* Câmera lenta nas primeiras tentativas de rebater */
    get vel() { const b = this.m.ball; return this.L && this.L.id === 'rebater' && this.tent < 3 && b.sp && b.sp.owner === 1 && b.x - this.m.players[0].x < 330 && b.x > this.m.players[0].x ? 0.4 : 1; }

    /* Depois de cada passo. Devolve os eventos que devem virar som e efeito */
    passo(dt) {
      const m = this.m, [p, q] = m.players, b = m.ball, id = this.L ? this.L.id : '', evs = m.events.filter((e) => id === 'gol' || (e.e !== 'gol' && e.e !== 'fim')); m.events.length = 0; this.t += dt;
      if (this.pausa) { // depois do último ponto, espera a festa do gol acabar
        this.pausa -= dt; if (this.pausa <= 0 || (id === 'gol' && m.phase !== 'gol')) { this.pausa = 0; this.proxima(); return evs; }
      }
      if (id !== 'poder' && id !== 'gol') p.energia = 0; if (id !== 'rebater') q.carga = 0; m.score[0] = m.score[1] = 0;
      if (id === 'andar') { if (this.x0 == null) this.x0 = p.x; if (p.x < this.x0 - 90) { this.ponto(0); this.x0 = this.feito.has(1) ? this.x0 : p.x; } if (p.x > this.x0 + 90) { this.ponto(1); this.x0 = this.feito.has(0) ? this.x0 : p.x; } }
      for (const e of evs) {
        if (e.side !== 0) continue;
        if (id === 'andar' && e.e === 'pulo') this.ponto(2);
        else if (id === 'chutar' && e.e === 'chute') this.ponto(this.q);
        else if (id === 'direcao' && e.e === 'chute') { const f = (p.mx || 0) * p.dir; if (f > 0) this.ponto(0); else if (f < 0) this.ponto(1); else this.diz('Esse saiu médio: segure uma direção'); }
        else if (id === 'cabecear' && e.e === 'toque' && e.k === 'cabeca') this.ponto(p.chao ? 0 : 1);
        else if (id === 'arranque' && e.e === 'arranque') this.ponto(this.q);
        else if (id === 'poder' && (e.e === 'lanca' || e.e === 'dispara')) this.ponto(0);
        else if (id === 'rebater' && e.e === 'contra') this.ponto(0);
        else if (id === 'gol' && e.e === 'gol') this.ponto(0);
      }
      if (id === 'poder' && !this.pausa && p.energia < 100 && p.carga <= 0 && p.fx.beast <= 0 && !b.sp && !m.props.length && m.hitstop <= 0) p.energia = 100;
      if (id === 'rebater' && !this.pausa) {
        const levou = evs.some((e) => e.e === 'acertou' && e.side === 0), passou = m.phase === 'gol'; this.esperaSaque += dt;
        if (levou || passou) { this.tent++; this.diz(levou ? 'Quase: chute um tiquinho antes' : 'Passou: fique na linha da bola'); this.volta = 1.3; }
        if (this.volta > 0) { this.volta -= dt; if (this.volta <= 0) this.saca(); } else if (!b.sp && q.carga <= 0 && this.esperaSaque > 2.6) this.saca();
      }
      if (m.phase === 'gol' && id !== 'gol') { m.phase = 'play'; m.travado = false; m.gol = null; if (this.L.bola != null) this.traz(); else if (id !== 'rebater') Ball.reset(b, 830, 0); }
      if (this.L.bola != null && !b.sp && !this.pausa) { const d = Math.abs(b.x - p.x); this.longe = d > 300 || b.x < p.x - 60 ? this.longe + dt : 0; if (this.longe > 1.5) this.traz(); }
      return evs;
    }
    parceiro() { return P.semComando(); }
    fecha() { this.el.hidden = true; this.el.replaceChildren(); }
  }

  /* Tela de fim de treino */
  PJ.UI.Telas.formado = (arg) => {
    const { vai, bt, contos } = PJ.UI;
    return h('section.tela.t-formado', null, h('div.podio', null, PJ.MenuArt.cabeca(arg.char, 220, { expr: 'grito', itens: PJ.Save.itensDe(arg.char), enc: PJ.Save.vaiEncantado(arg.char) }), h('h1', null, 'Treino feito'),
      h('p.sub', null, 'Pé, testa, arranque e contra-ataque: o básico você já tem. Agora é escolher um time e entrar no estádio, só na bola, ou levar os poderes para os campos do folclore.'),
      arg.premio ? h('p.ganho', null, 'Pelo esforço: ', contos(arg.premio, 30)) : null, h('div.linha.acoes', null, bt('Jogar Futebol Raiz', () => vai('modo', { id: 'raiz' }, { troca: true }), 'amarelo', { 'data-foco': true }), bt('Jogar com poderes', () => vai('modo', { id: 'arcade' }, { troca: true }), 'papel'), bt('Ver todos os modos', () => vai('modos', null, { troca: true }), 'papel'))));
  };

  PJ.Treino = { Aula, LICOES, PREMIO };
})(globalThis.PJ);
