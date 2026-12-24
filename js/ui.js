/* ============================================================================
 * Interface — base: criação de elementos, troca de telas, foco, diálogos,
 * escolhas (pessoa, time) e avisos. As telas em si estão em screens.js.
 *
 * Tudo é operável por mouse, toque, teclado (setas andam pelos botões, Esc
 * volta) e controle de videogame.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const A = PJ.MenuArt, S = PJ.Save, som = (n) => PJ.Audio.toca(n);
  const $ = (q, r) => (r || document).querySelector(q);

  /* h('button.bt.amarelo', { onclick }, 'Jogar') */
  function h(tag, a, ...filhos) {
    const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
    for (const k in a || {}) {
      const v = a[k]; if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') { for (const p in v) if (p.startsWith('--')) e.style.setProperty(p, v[p]); else e.style[p] = v[p]; } else if (k === 'cls') e.className += ' ' + v; else e.setAttribute(k, v === true ? '' : v);
    }
    const poe = (f) => { if (f == null || f === false) return; if (Array.isArray(f)) f.forEach(poe); else e.append(f.nodeType ? f : document.createTextNode(String(f))); }; filhos.forEach(poe);
    return e;
  }

  const SETA = { volta: 'M27 9 12 24l15 15 4-4-8.300-8.200H42v-5.600H22.700L31 13Z', ant: 'M29 9 14 24l15 15 4-4-11-11 11-11Z', prox: 'M19 9l15 15-15 15-4-4 11-11-11-11Z', som: 'M8 18h9l12-10v32L17 30H8ZM34 16c5 4 5 12 0 16ZM38 10c10 7 10 21 0 28', mudo: 'M8 18h9l12-10v32L17 30H8ZM34 18l10 12M44 18 34 30', pausa: 'M13 9h9v30h-9ZM27 9h9v30h-9Z', cheia: 'M6 18V6h12v5H11v7ZM30 6h12v12h-5v-7h-7ZM42 30v12H30v-5h7v-7ZM18 42H6V30h5v7h7Z', janela: 'M18 6v12H6v-5h7V6ZM30 6h5v7h7v5H30ZM42 30v5h-7v7h-5V30ZM6 30h12v12h-5v-7H6Z', troca: 'M14 8v7h22v6H14v7L4 18ZM34 20v7H12v6h22v7l10-10Z', x: 'M12 7 24 19 36 7l5 5-12 12 12 12-5 5-12-12-12 12-5-5 12-12L7 12Z', cadeado: 'M14 22v-6a10 10 0 0 1 20 0v6h3v18H11V22Zm6 0h8v-6a4 4 0 0 0-8 0Z' };
  function icone(n, t) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 48 48'); s.style.width = s.style.height = (t || 24) / 16 + 'rem'; s.setAttribute('aria-hidden', 'true'); s.classList.add('ic'); if (n === 'som' || n === 'mudo') s.classList.add('traco'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', SETA[n]); s.append(p); return s; }

  /* Nome de tecla; as setas viram desenho */
  const GIRO = { '→': 0, '↓': 90, '←': 180, '↑': 270 };
  function tecla(txt) {
    if (GIRO[txt] == null) return document.createTextNode(txt); const s = icone('prox', 20); s.firstChild.setAttribute('d', 'M6 19h18V9l18 15-18 15V29H6Z'); s.firstChild.setAttribute('transform', `rotate(${GIRO[txt]} 24 24)`);
    s.removeAttribute('aria-hidden'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'seta para ' + { '→': 'a direita', '←': 'a esquerda', '↑': 'cima', '↓': 'baixo' }[txt]); return s;
  }

  const num = (v) => Math.round(v).toLocaleString('pt-BR');
  const maiuscula = (s) => s[0].toUpperCase() + s.slice(1);
  const contos = (v, t) => h('span.contos', { 'aria-label': `${num(v)} contos` }, A.conto(t || 26), h('b', null, num(v)));
  const bt = (txt, f, cls, o) => h('button.bt' + (cls ? '.' + cls : ''), Object.assign({ type: 'button', onclick: (e) => { som('clique'); f(e); } }, o), txt);
  /* Abas: ops = [[valor, texto], …] */
  const abas = (rotulo, ops, valor, muda) => h('div.abas', { role: 'tablist', 'aria-label': rotulo }, ops.map(([v, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': v === valor ? 'true' : 'false', 'data-k': 'aba' + v, onclick: () => { som('clique'); muda(v); } }, t)));

  /* Movimento reduzido: pedido no aparelho ou nos Ajustes. A classe leva a escolha ao CSS. */
  const calmo = matchMedia('(prefers-reduced-motion: reduce)'), parado = () => calmo.matches || !S.d.ajustes.tremor, acalma = () => document.documentElement.classList.toggle('calmo', !S.d.ajustes.tremor);

  /* ------------------------------------------------------------- navegação --- */
  const Telas = {};
  let atual = null, pilha = [], quadroDaTela = null;
  const raiz = () => $('#telas');
  /* Foto do campo por trás: só nas telas que a pedem com data-campo. A foto fica em
   * #telas, para não piscar quando a tela é redesenhada. */
  function foto(el, nome) {
    const r = raiz(), id = el.dataset.campo || ''; r.dataset.tela = nome; if ((r.dataset.foto || '') === id) return;
    r.dataset.foto = id; if (id) r.style.setProperty('--foto', `url("${new URL('img/' + PJ.Arte.campo(id), document.baseURI).href}")`); else r.style.removeProperty('--foto');
  }
  /* A cor de destaque da página inteira é a do time de quem está na tela (data-quem) */
  function veste(quem) { const o = A.tinta(PJ.CHAR[quem] || PJ.TIME[quem] ? quem : S.d.futebol.char), r = document.documentElement; for (const k in o) r.style.setProperty(k, o[k]); }

  /* A faixa atravessa a página na troca de tela: enfeite por cima, sem atrasar nada */
  function corte(paraTras) { if (parado()) return; const v = $('.corte'); if (v) v.remove(); const e = h('div.corte' + (paraTras ? '.volta' : ''), { 'aria-hidden': 'true' }); document.body.append(e); setTimeout(() => e.remove(), 300); }
  /* A tela que guarda alguma coisa viva (a cena do início) solta quando se sai dela */
  const sai = () => { const f = atual && Telas[atual.nome] && Telas[atual.nome].sai; if (f) f(); };

  function vai(nome, arg, o) {
    o = o || {}; const f = Telas[nome]; if (!f) return vai('inicio'); acalma();
    if (atual && !o.volta && !o.troca) pilha.push(atual); if (o.limpa) pilha = [];
    if (o.troca && pilha.length && pilha[pilha.length - 1].nome === nome) pilha.pop(); // voltou para onde já tinha passado
    if (atual && (atual.nome !== nome || raiz().hidden)) { if (atual.nome !== nome) sai(); corte(o.volta || o.limpa); } quadroDaTela = null; atual = { nome, arg: arg || {} }; const el = f(atual.arg); el.dataset.tela = nome; foto(el, nome); veste(el.dataset.quem);
    const r = raiz(); r.replaceChildren(el); r.hidden = false; r.scrollTop = 0; document.body.dataset.tela = nome;
    const foco = $('[data-foco]', el) || $('h1,h2', el); if (foco && !o.semFoco) { if (!foco.matches('button,a,input,select')) foco.tabIndex = -1; foco.focus({ preventScroll: true }); }
    try { const hs = '#' + nome + (arg && arg.id ? '-' + arg.id : ''); if (location.hash !== hs) history.replaceState(null, '', hs); } catch (e) { /* moldura sem histórico */ }
  }
  /* Redesenha a tela atual mantendo rolagem e foco (pela chave data-k) */
  function refaz() {
    if (!atual || raiz().hidden) return; acalma(); const r = raiz(), y = r.scrollTop, k = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null, lados = Array.from(r.querySelectorAll('[data-rola]')).map((e) => e.scrollLeft);
    quadroDaTela = null; const el = Telas[atual.nome](atual.arg); el.dataset.tela = atual.nome; foto(el, atual.nome); veste(el.dataset.quem); el.classList.add('parada'); r.replaceChildren(el); r.scrollTop = y; r.querySelectorAll('[data-rola]').forEach((e, i) => { e.scrollLeft = lados[i] || 0; });
    const f = k && Array.from(el.querySelectorAll('[data-k]')).find((x) => x.dataset.k === k); if (f) f.focus({ preventScroll: true });
  }
  function volta() {
    if (camadas.length) { fecha(); return; }
    const f = atual && Telas[atual.nome] && Telas[atual.nome].volta; if (f) { som('volta'); f(); return; } // tela que tem o que desfazer antes de sair
    const p = pilha.pop(); som('volta'); if (p) vai(p.nome, p.arg, { volta: true }); else if (atual && atual.nome !== 'inicio') vai('inicio', null, { troca: true });
  }
  const esconde = () => { sai(); if (!raiz().hidden) corte(); raiz().hidden = true; raiz().replaceChildren(); quadroDaTela = null; };

  /* Cabeçalho comum: voltar, título, contos */
  function topo(titulo, o) {
    o = o || {};
    return h('header.topo', null, h('button.bt.quad', { type: 'button', 'aria-label': 'Voltar', onclick: () => (o.volta ? o.volta() : volta()) }, icone('volta')), h('h1', null, titulo), o.meio || null, o.semContos ? null : h('button.saldo', { type: 'button', 'aria-label': `${num(S.d.contos)} contos. Abrir a barraca`, onclick: () => { if (atual.nome !== 'barraca') { som('clique'); vai('barraca'); } } }, contos(S.d.contos)));
  }

  /* --------------------------------------------------------------- diálogos --- */
  const camadas = [];
  function abre(conteudo, o) {
    o = o || {}; const antes = document.activeElement, el = h('div.camada' + (o.cls ? '.' + o.cls : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.rotulo || '' }, h('div.folha', null, o.x ? h('button.fecha', { type: 'button', 'aria-label': 'Fechar', onclick: () => { som('volta'); fecha(); } }, icone('x', 22)) : null, conteudo));
    if (!o.preso) el.addEventListener('pointerdown', (e) => { if (e.target === el) fecha(); });
    document.body.append(el); camadas.push({ el, antes, aoFechar: o.aoFechar, preso: o.preso }); const f = $('[data-foco]', el) || $('button:not(.fecha),input', el); if (f) { f.focus({ preventScroll: true }); if (o.x) f.scrollIntoView({ block: 'nearest' }); } return el;
  }
  /* Escolha com prévia: em tela larga, quem está sob o ponteiro ou em foco aparece
   * grande ao lado (o desenho vem de PJ.Telas.previa[tipo], em screens.js) */
  const largo = matchMedia('(min-width: 940px) and (min-height: 540px)');
  function abreEscolha(titulo, corpo, tipo, valor, aoFechar) {
    const lado = h('aside.previa', { 'aria-hidden': 'true' }), el = abre([lado, h('div.lista-escolha', null, h('h2', null, titulo), corpo)], { rotulo: titulo, x: true, cls: 'com-previa', aoFechar }), c = camadas[camadas.length - 1]; let agora = null;
    const mostra = (id) => { if (!id || id === agora || !largo.matches) return; agora = id; const p = PJ.Telas.previa[tipo](id); lado.replaceChildren(p.el); c.quadro = p.quadro; }, acha = (e) => { const q = e.target.closest && e.target.closest('[data-previa]'); if (q) mostra(q.dataset.previa); };
    corpo.addEventListener('pointermove', acha); corpo.addEventListener('focusin', acha); mostra(valor || ($('[data-previa]', corpo) || { dataset: {} }).dataset.previa); return el;
  }
  function fecha(v) { const c = camadas.pop(); if (!c) return; c.el.remove(); if (c.antes && c.antes.isConnected) c.antes.focus({ preventScroll: true }); if (c.aoFechar) c.aoFechar(v); }
  const fechaTudo = () => { while (camadas.length) { const c = camadas.pop(); c.el.remove(); } };

  /* Pergunta sim/não dentro da página (o quadro do artefato bloqueia confirm) */
  const pergunta = (titulo, texto, sim, cls) => new Promise((ok) => { let r = false; abre([h('h2', null, titulo), texto ? h('p', null, texto) : null, h('div.linha', null, bt(sim, () => { r = true; fecha(); }, cls || 'vermelho'), bt('Cancelar', () => fecha(), 'papel', { 'data-foco': true }))], { rotulo: titulo, cls: 'pequena', aoFechar: () => ok(r) }); });

  /* --------------------------------------------------- escolhas de pessoa --- */
  /* Botão com o rosto de alguém. o: valor (quem está marcado), tam, fechada */
  function ficha(id, clica, o) {
    o = o || {}; const C = PJ.CHAR[id], t = C.time && PJ.TIME[C.time], on = o.valor === id, tam = o.tam || 84;
    return h('button.ficha' + (o.fechada ? '.fechada' : ''), { type: 'button', 'aria-pressed': on ? 'true' : 'false', 'data-k': 'f' + id, 'data-previa': id, 'data-foco': on, 'aria-label': C.nome + (o.fechada ? ', falta conquistar' : t ? ', ' + t.nome : ''), onclick: () => { som('clique'); clica(id); } },
      o.fechada ? A.sombra(id, tam) : A.cabeca(id, tam, { enc: S.vaiEncantado(id), itens: S.itensDe(id) }), h('span', null, C.curto));
  }
  /* Quem pode entrar em campo por um time: do folclore, só quem já é do elenco */
  const pessoasDe = (time) => PJ.TIME[time].ids.filter((i) => S.tem(i));
  const grupoDe = (id) => { const t = PJ.CHAR[id] && PJ.CHAR[id].time; return t ? PJ.TIME[t].tipo : id ? 'folclore' : 'casa'; };
  const GRUPOS = [['casa', 'SAEP'], ['clube', 'Clubes'], ['selecao', 'Seleções'], ['folclore', 'Folclore']];

  /* Escolha de personagem: devolve o id ou null.
   * o: valor · folclore: só gente com poder · todos: mostra também quem falta conquistar */
  function escolheChar(titulo, o) {
    o = o || {}; let grupo = o.folclore ? 'folclore' : grupoDe(o.valor), r = null;
    return new Promise((ok) => {
      const pega = (id) => { r = id; fecha(); }, corpo = h('div.escolha');
      const pinta = (foco) => {
        const lista = PJ.CHARS.filter((c) => o.todos || S.tem(c.id)), um = (ids, tam) => ids.map((i) => ficha(i, pega, { valor: o.valor, tam }));
        corpo.replaceChildren(...[o.folclore ? null : abas('Grupo', GRUPOS, grupo, (v) => { grupo = v; pinta(true); }),
          grupo === 'folclore' ? h('div.elenco-mini', null, um(lista.map((c) => c.id), 84)) : grupo === 'casa' ? h('div.elenco-mini.nove', null, um(PJ.TIME.saep.ids, 96)) : h('div.blocos', null, PJ.TIMES.filter((t) => t.tipo === grupo).map((t) => h('section.bloco', null, h('h3', null, A.escudo(t.id, 34), t.nome), h('div.tira', null, um(t.ids, 72))))),
          grupo === 'folclore' && !o.todos && lista.length < 12 ? h('p.miudo', null, `Você tem ${lista.length} de 12. Os outros se conquistam no Elenco.`) : null].filter(Boolean));
        if (foco) { const f = $('[aria-selected="true"]', corpo); if (f) f.focus({ preventScroll: true }); }
      };
      pinta(); abreEscolha(titulo, corpo, 'pessoa', o.valor, () => ok(r));
    });
  }

  /* Escolha de time: devolve o id ou null. O SAEP fica sempre em cima. */
  function escolheTime(titulo, o) {
    o = o || {}; let grupo = o.valor && PJ.TIME[o.valor].tipo === 'selecao' ? 'selecao' : 'clube', r = null;
    return new Promise((ok) => {
      const um = (t, tam, sub) => h('button.brasao' + (sub ? '.largo' : ''), { type: 'button', 'aria-pressed': t.id === o.valor ? 'true' : 'false', 'data-previa': t.id, 'data-foco': t.id === o.valor, onclick: () => { som('clique'); r = t.id; fecha(); } }, A.escudo(t.id, tam), h('span', null, h('b', null, t.nome), sub ? h('span.miudo', null, sub) : null)), corpo = h('div.escolha');
      const pinta = (foco) => {
        corpo.replaceChildren(h('div.casa', null, um(PJ.TIME.saep, 78, `${PJ.TIME.saep.ids.length} pessoas no elenco`), um(PJ.TIME.fol, 78, `${pessoasDe('fol').length} de 12 no seu elenco, jogando sem poder`)), abas('Grupo', GRUPOS.slice(1, 3), grupo, (v) => { grupo = v; pinta(true); }), h('div.brasoes', null, PJ.TIMES.filter((t) => t.tipo === grupo).map((t) => um(t, 96))));
        if (foco) { const f = $('[aria-selected="true"]', corpo); if (f) f.focus({ preventScroll: true }); }
      };
      pinta(); abreEscolha(titulo, corpo, 'time', o.valor, () => ok(r));
    });
  }

  /* ----------------------------------------------------------------- avisos --- */
  let fila = Promise.resolve();
  function avisa(txt, arte, sub) {
    fila = fila.then(() => new Promise((ok) => { const e = h('div.aviso', { role: 'status' }, arte || null, h('div', null, h('b', null, txt), sub ? h('span', null, sub) : null)); $('#avisos').append(e); setTimeout(() => { e.classList.add('sai'); setTimeout(() => { e.remove(); ok(); }, 220); }, sub ? 2900 : 2000); }));
  }

  /* Cobre a página enquanto as imagens da peleja chegam. Devolve a função que fecha. */
  function carregando(texto) {
    const t = texto || 'Entrando em campo…', e = h('div.carregando', { role: 'status' }, h('b', null, t), h('i', { 'aria-hidden': 'true' })), de = document.activeElement;
    if (de && de !== document.body) de.blur(); // o Enter não pode entrar em campo duas vezes
    document.body.append(e); return () => e.remove();
  }

  /* -------------------------------------------- setas e controle nos menus --- */
  const FOCAVEL = 'button:not([disabled]),a[href],input:not([disabled]),select,summary,[tabindex="0"]';
  /* O botão principal da tela, para quem ainda não pôs o foco em nada (página recém-aberta) */
  const semFoco = () => { const d = document.activeElement; return !d || d === document.body; }, principal = () => { const b = camadas.length ? camadas[camadas.length - 1].el : raiz(), f = $('[data-foco]', b); return f && !raiz().hidden && f.getClientRects().length && !$('.carregando') ? f : null; };
  function mexe(dx, dy) {
    if ($('.carregando')) return;
    const base = camadas.length ? camadas[camadas.length - 1].el : raiz(), cand = Array.from(base.querySelectorAll(FOCAVEL)).filter((e) => e.offsetParent !== null || e.getClientRects().length), de = document.activeElement;
    if (!cand.length) return; if (!de || !base.contains(de) || !cand.includes(de)) { (principal() || cand[0]).focus({ preventScroll: true }); return; }
    const a = de.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let m = null, md = 1e9;
    for (const e of cand) {
      if (e === de) continue; const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const f = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom; if (f < -Math.min(12, (dx ? a.width : a.height) / 2)) continue;
      const cruz = dx ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)), d = Math.max(0, f) + cruz * 3 + (dx ? Math.abs(by - ay) : Math.abs(bx - ax)) * 0.25; if (d < md) { md = d; m = e; }
    }
    if (m) { m.focus({ preventScroll: true }); m.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' }); }
  }
  addEventListener('keydown', (e) => {
    if (PJ.Input.ativo || e.ctrlKey || e.metaKey || e.altKey) return;
    const alvo = e.target, campo = alvo && alvo.matches && alvo.matches('textarea,input[type=text],input:not([type]),select'), faixa = alvo && alvo.matches && alvo.matches('input[type=range]');
    if (e.key === 'Escape') { if (camadas.length && camadas[camadas.length - 1].preso) return; e.preventDefault(); volta(); return; }
    if (e.key === 'Tab' && camadas.length) { // o Tab dá a volta dentro do diálogo
      const l = Array.from(camadas[camadas.length - 1].el.querySelectorAll(FOCAVEL)).filter((x) => x.getClientRects().length), i = l.indexOf(alvo), n = e.shiftKey ? i - 1 : i + 1; if (l.length && (i < 0 || n < 0 || n >= l.length)) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } return;
    }
    if (e.key === 'Enter' && !e.repeat && semFoco()) { const f = principal(); if (f) { e.preventDefault(); f.click(); } return; }
    if (campo) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || (faixa && d[0])) return; e.preventDefault(); mexe(d[0], d[1]);
  });

  /* Chamado a cada quadro fora da partida */
  function quadro(dt) {
    const c = camadas[camadas.length - 1]; if (c && c.quadro) c.quadro(dt); if (quadroDaTela) quadroDaTela(dt);
    const g = PJ.Input.menu(); if (g.l) mexe(-1, 0); if (g.r) mexe(1, 0); if (g.cima) mexe(0, -1); if (g.baixo) mexe(0, 1);
    if (g.j) { const f = semFoco() ? principal() : document.activeElement; if (f && f.click) f.click(); } if (g.d) volta();
  }

  PJ.UI = { h, $, icone, tecla, num, maiuscula, contos, bt, abas, som, Telas, vai, refaz, volta, esconde, parado, veste, topo, abre, abreEscolha, fecha, fechaTudo, pergunta, ficha, pessoasDe, escolheChar, escolheTime, avisa, carregando, quadro, anima: (f) => { quadroDaTela = f; }, get atual() { return atual; }, get aberto() { return camadas.length > 0; }, zeraPilha: () => { pilha = []; }, semente: (n) => { pilha = [{ nome: 'inicio' }, { nome: n }]; } };
})(globalThis.PJ);
