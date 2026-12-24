/* ============================================================================
 * Player Controller (entrada) — teclado, toque e controle de videogame.
 * Entrega sempre a mesma coisa: { l, r, j, k, d, p } para cada jogador.
 *
 * Um toque mais rápido que um quadro nunca se perde: ele fica guardado em
 * `lat` até a simulação ler.
 * ========================================================================== */
(function (PJ) {
  'use strict';

  const ACOES = [
    { b: 'l', nome: 'Esquerda' }, { b: 'r', nome: 'Direita' }, { b: 'j', nome: 'Pular' },
    { b: 'k', nome: 'Chutar' }, { b: 'p', nome: 'Poder' }, { b: 'd', nome: 'Arranque' },
  ];

  /* Um jogador usa o teclado inteiro; dois jogadores dividem o teclado */
  const PADRAO = {
    um: { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], j: ['ArrowUp', 'KeyW'], k: ['Space', 'KeyX', 'KeyJ'], p: ['KeyC', 'KeyZ', 'KeyK'], d: ['ShiftLeft', 'ShiftRight', 'ArrowDown', 'KeyS', 'KeyL'] },
    a: { l: ['KeyA'], r: ['KeyD'], j: ['KeyW'], k: ['KeyF'], p: ['KeyG'], d: ['KeyS'] },
    b: { l: ['ArrowLeft'], r: ['ArrowRight'], j: ['ArrowUp'], k: ['KeyL', 'Numpad1'], p: ['KeyK', 'Numpad2'], d: ['ArrowDown'] },
  };

  const NOMES = { Space: 'Espaço', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Enter: 'Enter', Tab: 'Tab', Backspace: '⌫', Semicolon: 'Ç', Quote: '~', Comma: ',', Period: '.', Slash: ';', IntlRo: '/', Minus: '-', Equal: '=' };
  const nomeTecla = (c) => NOMES[c] || (c ? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ') : '—');

  const segura = new Set();
  const lat = [{}, {}], toque = {}, ultDir = [{}, {}];
  let mapas = null, modo = 'um', ativo = false, aoPausar = null, aoTocarTecla = null, usouToque = false;

  /* Ajustes do jogador: trocam a tecla principal, sem apagar as outras */
  function mapa(q) {
    const base = PADRAO[q], meu = (mapas && mapas[q]) || {}, out = {};
    const tomadas = new Set(Object.values(meu));
    for (const { b } of ACOES) out[b] = (meu[b] ? [meu[b]] : []).concat(base[b].filter((c) => c !== meu[b] && !tomadas.has(c)));
    return out;
  }
  let atual = [mapa('um'), null];
  function refaz() { atual = modo === 'dois' ? [mapa('a'), mapa('b')] : [mapa('um'), null]; }

  const doisToques = (i, b) => { // direção duas vezes seguidas = arranque
    const agora = performance.now(), u = ultDir[i];
    if (u.b === b && agora - u.t < 230) { lat[i].d = true; u.b = null; } else { u.b = b; u.t = agora; }
  };
  function aperta(i, b) { lat[i][b] = true; if (b === 'l' || b === 'r') doisToques(i, b); }

  addEventListener('keydown', (e) => {
    if (aoTocarTecla) { e.preventDefault(); e.stopImmediatePropagation(); const f = aoTocarTecla; aoTocarTecla = null; f(e.code); return; }
    if (!ativo || e.ctrlKey || e.metaKey) return;
    const pTomada = atual.some((m) => m && ACOES.some(({ b }) => m[b].includes('KeyP')));
    if (e.code === 'Escape' || (e.code === 'KeyP' && !pTomada)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && aoPausar) aoPausar(); return; } // sem isto, o mesmo Esc fecharia a pausa que acabou de abrir
    let usada = false;
    atual.forEach((m, i) => { if (m) for (const b in m) if (m[b].includes(e.code)) { usada = true; if (!e.repeat && !segura.has(e.code)) aperta(i, b); } });
    if (usada) { segura.add(e.code); usouToque = false; e.preventDefault(); }
  }, true);
  addEventListener('keyup', (e) => segura.delete(e.code), true);
  addEventListener('blur', () => solta());

  function solta() { segura.clear(); for (const k in toque) delete toque[k]; for (const o of lat) for (const k in o) delete o[k]; dedos.clear(); pinta(); }

  /* ----------------------------------------------------- controle (gamepad) -- */
  const padAnt = [{}, {}];
  function pads() { try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter((g) => g && g.connected); } catch (e) { return []; } }
  const botao = (g, i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5));
  const lePad = (g) => ({ l: g.axes[0] < -0.4 || botao(g, 14), r: g.axes[0] > 0.4 || botao(g, 15), j: botao(g, 0) || botao(g, 12), k: botao(g, 2), d: botao(g, 1) || botao(g, 5) || botao(g, 7), p: botao(g, 3) || botao(g, 4), start: botao(g, 9), cima: g.axes[1] < -0.5 || botao(g, 12), baixo: g.axes[1] > 0.5 || botao(g, 13) });
  let padAgora = [null, null];
  /* Chamado uma vez por quadro */
  function quadro() {
    const gs = pads(); padAgora = [null, null];
    for (let i = 0; i < 2; i++) {
      const lista = modo === 'dois' ? (gs[i] ? [gs[i]] : []) : i === 0 ? gs : [];
      if (!lista.length) { padAnt[i] = {}; continue; }
      const s = {}; for (const g of lista) { const q = lePad(g); for (const k in q) s[k] = s[k] || q[k]; }
      if (ativo) { for (const { b } of ACOES) if (s[b] && !padAnt[i][b]) lat[i][b] = true; if (s.start && !padAnt[i].start && aoPausar) aoPausar(); }
      padAnt[i] = s; padAgora[i] = s;
    }
  }
  /* Para os menus: devolve só o que acabou de ser apertado */
  const menuAnt = {};
  function menu() {
    const s = {}; for (const g of pads()) { const q = lePad(g); for (const k in q) s[k] = s[k] || q[k]; }
    const novo = {}; for (const k in s) { novo[k] = s[k] && !menuAnt[k]; menuAnt[k] = s[k]; } return novo;
  }

  /* Comandos do jogador i neste passo da simulação */
  function ler(i) {
    const m = atual[i], out = PJ.Player.semComando(), L = lat[i], pad = padAgora[i];
    for (const { b } of ACOES) {
      out[b] = !!((m && m[b].some((c) => segura.has(c))) || (i === 0 && toque[b]) || (pad && pad[b]) || L[b]);
      delete L[b];
    }
    if (out.l && out.r) out.l = out.r = false;
    return out;
  }

  /* ------------------------------------------------------------------ toque -- */
  const dedos = new Map();
  let caixa = null, zonas = [];
  const ICONES = {
    l: 'M44 14 18 40l26 26V52h22V28H44Z', r: 'M36 14 62 40 36 66V52H14V28h22Z',
    j: 'M40 10 16 36h14v14h20V36h14ZM22 58h36v10H22Z', d: 'M10 22h20l16 18-16 18H10l16-18ZM38 22h18l16 18-16 18H38l16-18Z',
    k: 'M20 12h22v26c10 3 24 6 26 14v10H16V40c4-8 6-16 4-28ZM16 66h52v6H16Z', p: 'M40 6 48 28 72 22 56 40 72 58 48 52 40 74 32 52 8 58 24 40 8 22 32 28Z',
  };
  function montaToque(el) {
    caixa = el; el.innerHTML = '';
    for (const { b, nome } of ACOES) {
      const d = document.createElement('div'); d.className = 'tq tq-' + b; d.dataset.b = b; d.setAttribute('role', 'button'); d.setAttribute('aria-label', nome);
      d.innerHTML = `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="${ICONES[b]}"/></svg><span>${b === 'l' || b === 'r' ? '' : nome}</span>`; el.appendChild(d);
    }
    const acha = (x, y) => { let m = null, dm = 1e9; for (const z of zonas) { const d = Math.hypot(x - z.x, y - z.y) / z.r; if (d < dm) { dm = d; m = z; } } return dm < 1.45 ? m.b : null; };
    const poe = (e) => { const b = acha(e.clientX, e.clientY), a = dedos.get(e.pointerId); if (a === b) return; dedos.set(e.pointerId, b); if (b) { aperta(0, b); usouToque = true; try { if (navigator.vibrate) navigator.vibrate(7); } catch (x) { /* sem vibração */ } } junta(); };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!zonas.length) mede(); poe(e); });
    el.addEventListener('pointermove', (e) => { if (dedos.has(e.pointerId)) { e.preventDefault(); poe(e); } });
    const sai = (e) => { if (dedos.delete(e.pointerId)) junta(); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, sai);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function junta() { for (const { b } of ACOES) toque[b] = false; for (const b of dedos.values()) if (b) toque[b] = true; pinta(); }
  function pinta() { if (caixa) for (const d of caixa.children) d.classList.toggle('on', !!toque[d.dataset.b]); }
  function mede() { zonas = caixa ? Array.from(caixa.children).map((d) => { const r = d.getBoundingClientRect(); return { b: d.dataset.b, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; }).filter((z) => z.r > 0) : []; }
  /* O botão de poder acende quando a sanfona enche */
  function acende(cheia) { const d = caixa && caixa.querySelector('.tq-p'); if (d) d.classList.toggle('cheia', !!cheia); }

  const temToque = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);

  PJ.Input = {
    ACOES, PADRAO, nomeTecla, ler, quadro, menu, solta, montaToque, mede, acende, temToque,
    usaMapas(m) { mapas = m; refaz(); },
    mapa,
    liga(q, pausa) { modo = q; aoPausar = pausa; ativo = true; refaz(); solta(); },
    desliga() { ativo = false; aoPausar = null; solta(); },
    escuta(f) { aoTocarTecla = f; },
    get ativo() { return ativo; }, get modo() { return modo; }, get usouToque() { return usouToque; },
    tecla: (i, b) => { const m = atual[i]; return m ? nomeTecla(m[b][0]) : ''; },
  };
})(globalThis.PJ);
