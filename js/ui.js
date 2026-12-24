/* ============================================================================
 * Interface — base: criação de elementos, troca de telas, foco, diálogos e
 * avisos. As telas em si estão em screens.js.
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

  const SETA = { volta: 'M30 8 12 24l18 16v-9h14V17H30Z', ant: 'M30 8 12 24l18 16Z', prox: 'M18 8l18 16-18 16Z', som: 'M8 18h9l12-10v32L17 30H8ZM34 16c5 4 5 12 0 16ZM38 10c10 7 10 21 0 28', mudo: 'M8 18h9l12-10v32L17 30H8ZM34 18l10 12M44 18 34 30', pausa: 'M13 9h9v30h-9ZM27 9h9v30h-9Z', x: 'M12 7 24 19 36 7l5 5-12 12 12 12-5 5-12-12-12 12-5-5 12-12L7 12Z', cadeado: 'M14 22v-6a10 10 0 0 1 20 0v6h3v18H11V22Zm6 0h8v-6a4 4 0 0 0-8 0Z' };
  function icone(n, t) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('width', t || 24); s.setAttribute('height', t || 24); s.setAttribute('aria-hidden', 'true'); s.classList.add('ic'); if (n === 'som' || n === 'mudo') s.classList.add('traco'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', SETA[n]); s.append(p); return s; }

  /* Nome de tecla; as setas viram desenho */
  const GIRO = { '→': 0, '↓': 90, '←': 180, '↑': 270 };
  function tecla(txt) {
    if (GIRO[txt] == null) return document.createTextNode(txt); const s = icone('prox', 20); s.firstChild.setAttribute('d', 'M6 19h18V9l18 15-18 15V29H6Z'); s.firstChild.setAttribute('transform', `rotate(${GIRO[txt]} 24 24)`);
    s.removeAttribute('aria-hidden'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'seta para ' + { '→': 'a direita', '←': 'a esquerda', '↑': 'cima', '↓': 'baixo' }[txt]); return s;
  }

  const num = (v) => Math.round(v).toLocaleString('pt-BR');
  const contos = (v, t) => h('span.contos', { 'aria-label': `${num(v)} contos` }, A.conto(t || 26), h('b', null, num(v)));
  const bt = (txt, f, cls, o) => h('button.bt' + (cls ? '.' + cls : ''), Object.assign({ type: 'button', onclick: (e) => { som('clique'); f(e); } }, o), txt);

  /* ------------------------------------------------------------- navegação --- */
  const Telas = {};
  let atual = null, pilha = [], quadroDaTela = null;
  const raiz = () => $('#telas');

  function vai(nome, arg, o) {
    o = o || {}; const f = Telas[nome]; if (!f) return vai('inicio');
    if (atual && !o.volta && !o.troca) pilha.push(atual); if (o.limpa) pilha = [];
    if (o.troca && pilha.length && pilha[pilha.length - 1].nome === nome) pilha.pop(); // voltou para onde já tinha passado
    quadroDaTela = null; atual = { nome, arg }; const el = f(arg || {}); el.dataset.tela = nome;
    const r = raiz(); r.replaceChildren(el); r.hidden = false; r.scrollTop = 0; document.body.dataset.tela = nome;
    const foco = $('[data-foco]', el) || $('h1,h2', el); if (foco && !o.semFoco) { if (!foco.matches('button,a,input,select')) foco.tabIndex = -1; foco.focus({ preventScroll: true }); }
    try { const hs = '#' + nome + (arg && arg.id ? '-' + arg.id : ''); if (location.hash !== hs) history.replaceState(null, '', hs); } catch (e) { /* moldura sem histórico */ }
  }
  /* Redesenha a tela atual mantendo rolagem e foco (pela chave data-k) */
  function refaz() {
    if (!atual || raiz().hidden) return; const r = raiz(), y = r.scrollTop, k = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null, lados = Array.from(r.querySelectorAll('[data-rola]')).map((e) => e.scrollLeft);
    quadroDaTela = null; const el = Telas[atual.nome](atual.arg || {}); el.dataset.tela = atual.nome; el.classList.add('parada'); r.replaceChildren(el); r.scrollTop = y; r.querySelectorAll('[data-rola]').forEach((e, i) => { e.scrollLeft = lados[i] || 0; });
    const f = k && Array.from(el.querySelectorAll('[data-k]')).find((x) => x.dataset.k === k); if (f) f.focus({ preventScroll: true });
  }
  function volta() {
    if (camadas.length) { fecha(); return; }
    const f = atual && Telas[atual.nome] && Telas[atual.nome].volta; if (f) { som('volta'); f(); return; } // tela que tem o que desfazer antes de sair
    const p = pilha.pop(); som('volta'); if (p) vai(p.nome, p.arg, { volta: true }); else if (atual && atual.nome !== 'inicio') vai('inicio', null, { troca: true });
  }
  const esconde = () => { raiz().hidden = true; raiz().replaceChildren(); quadroDaTela = null; };

  /* Cabeçalho comum: voltar, título, contos */
  function topo(titulo, o) {
    o = o || {};
    return h('header.topo', null, h('button.bt.quad', { type: 'button', 'aria-label': 'Voltar', onclick: () => (o.volta ? o.volta() : volta()) }, icone('volta')), h('h1', null, titulo), o.semContos ? null : h('button.saldo', { type: 'button', 'aria-label': `${num(S.d.contos)} contos. Abrir a barraca`, onclick: () => { if (atual.nome !== 'barraca') { som('clique'); vai('barraca'); } } }, contos(S.d.contos)));
  }

  /* --------------------------------------------------------------- diálogos --- */
  const camadas = [];
  function abre(conteudo, o) {
    o = o || {}; const antes = document.activeElement, el = h('div.camada' + (o.cls ? '.' + o.cls : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.rotulo || '' }, h('div.folha', null, conteudo));
    if (!o.preso) el.addEventListener('pointerdown', (e) => { if (e.target === el) fecha(); });
    document.body.append(el); camadas.push({ el, antes, aoFechar: o.aoFechar, preso: o.preso }); const f = $('[data-foco]', el) || $('button,input', el); if (f) f.focus({ preventScroll: true }); return el;
  }
  function fecha(v) { const c = camadas.pop(); if (!c) return; c.el.remove(); if (c.antes && c.antes.isConnected) c.antes.focus({ preventScroll: true }); if (c.aoFechar) c.aoFechar(v); }
  const fechaTudo = () => { while (camadas.length) { const c = camadas.pop(); c.el.remove(); } };

  /* Pergunta sim/não dentro da página (o quadro do artefato bloqueia confirm) */
  const pergunta = (titulo, texto, sim, cls) => new Promise((ok) => { let r = false; abre([h('h2', null, titulo), texto ? h('p', null, texto) : null, h('div.linha', null, bt(sim, () => { r = true; fecha(); }, cls || 'vermelho'), bt('Cancelar', () => fecha(), 'papel', { 'data-foco': true }))], { rotulo: titulo, cls: 'pequena', aoFechar: () => ok(r) }); });

  /* Escolha de personagem: devolve o id ou null */
  function escolheChar(titulo, o) {
    o = o || {};
    return new Promise((ok) => {
      let r = null; const lista = PJ.CHARS.filter((c) => (o.todos ? true : S.tem(c.id)));
      abre([h('h2', null, titulo), h('div.elenco-mini', null, lista.map((c) => h('button.ficha', { type: 'button', style: { '--papel-c': c.papel, '--bloco-c': A.blocoDe(c.papel) }, 'aria-pressed': c.id === o.valor ? 'true' : 'false', 'data-foco': c.id === o.valor, onclick: () => { som('clique'); r = c.id; fecha(); } }, A.cabeca(c.id, 84, { enc: !o.todos && S.vaiEncantado(c.id), itens: o.todos ? [] : S.itensDe(c.id) }), h('span', null, c.nome)))),
        !o.todos && lista.length < 12 ? h('p.miudo', null, `Você tem ${lista.length} de 12. Os outros se conquistam no Elenco.`) : null, h('div.linha', null, bt('Cancelar', () => fecha(), 'papel'))], { rotulo: titulo, aoFechar: () => ok(r) });
    });
  }

  /* ----------------------------------------------------------------- avisos --- */
  let fila = Promise.resolve();
  function avisa(txt, arte, sub) {
    fila = fila.then(() => new Promise((ok) => { const e = h('div.aviso', { role: 'status' }, arte || null, h('div', null, h('b', null, txt), sub ? h('span', null, sub) : null)); $('#avisos').append(e); setTimeout(() => { e.classList.add('sai'); setTimeout(() => { e.remove(); ok(); }, 220); }, sub ? 2900 : 2000); }));
  }

  /* -------------------------------------------- setas e controle nos menus --- */
  const FOCAVEL = 'button:not([disabled]),a[href],input:not([disabled]),select,summary,[tabindex="0"]';
  function mexe(dx, dy) {
    const base = camadas.length ? camadas[camadas.length - 1].el : raiz(), cand = Array.from(base.querySelectorAll(FOCAVEL)).filter((e) => e.offsetParent !== null || e.getClientRects().length), de = document.activeElement;
    if (!cand.length) return; if (!de || !base.contains(de) || !cand.includes(de)) { cand[0].focus(); return; }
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
    if (campo) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || (faixa && d[0])) return; e.preventDefault(); mexe(d[0], d[1]);
  });

  /* Chamado a cada quadro fora da partida */
  function quadro(dt) {
    if (quadroDaTela) quadroDaTela(dt);
    const g = PJ.Input.menu(); if (g.l) mexe(-1, 0); if (g.r) mexe(1, 0); if (g.cima) mexe(0, -1); if (g.baixo) mexe(0, 1);
    if (g.j && document.activeElement && document.activeElement.click) document.activeElement.click(); if (g.d) volta();
  }

  PJ.UI = { h, $, icone, tecla, num, contos, bt, som, Telas, vai, refaz, volta, esconde, topo, abre, fecha, fechaTudo, pergunta, escolheChar, avisa, quadro, anima: (f) => { quadroDaTela = f; }, get atual() { return atual; }, get aberto() { return camadas.length > 0; }, zeraPilha: () => { pilha = []; }, semente: (n) => { pilha = [{ nome: 'inicio' }, { nome: n }]; } };
})(globalThis.PJ);
