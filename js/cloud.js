/* ============================================================================
 * Progresso na conta e placar da temporada (Ranking System, documento, seção 12).
 *
 * Só existem quando o jogo está publicado como página do claude.ai. Em qualquer
 * outro lugar este arquivo não faz nada, e o progresso mora no navegador
 * (progression.js).
 *
 *   data/users/<id>/jogo   documento particular: ninguém mais lê
 *   placar/<id>            apelido, personagem e pontos de quem jogou online e
 *                          não pediu para ficar de fora
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { h } = PJ.UI, S = PJ.Save, A = PJ.MenuArt, T = PJ.Telas;
  let db = null, eu = null, doc = null, pronto = false, parado = false;

  /* ------------------------------------------------------------- progresso ---
   * Cada gravação tem um número (a hora em que foi feita). O navegador lembra
   * qual foi a última igual à da conta (`nv`), e com isso dá para saber quem
   * mudou desde então: só um lado, copia; os dois, junta. */
  const maiores = (a, b) => { const o = Object.assign({}, a); for (const k in b) o[k] = Math.max(+o[k] || 0, +b[k] || 0); return o; };
  function junta(a, b) {
    if (a.era !== b.era) return a.era > b.era ? a : b; // apagar tudo vale mais que qualquer gravação de antes
    const [n, v] = a.quando >= b.quando ? [a, b] : [b, a], j = JSON.parse(JSON.stringify(n));
    j.contos = Math.max(n.contos, v.contos); j.soltos = Array.from(new Set(n.soltos.concat(v.soltos)));
    for (const k of ['enc', 'pets', 'cont', 'est']) j[k] = maiores(n[k], v[k]);
    for (const k of ['treino', 'porChar']) { j[k] = Object.assign({}, v[k], n[k]); for (const c in j[k]) j[k][c] = maiores((n[k] || {})[c], (v[k] || {})[c]); }
    for (const k of ['itens', 'feitas', 'vistos']) j[k] = Object.assign({}, v[k], n[k]);
    const on = (x) => x.online.mes + String(1e6 + x.online.v + x.online.e + x.online.d); if (on(v) > on(n)) j.online = Object.assign({}, v.online, { nome: n.online.nome || v.online.nome });
    return j;
  }

  const minhas = new Set(); // gravações que saíram desta página
  function adota(x, nv) {
    S.troca(Object.assign({}, x, { nv })); const app = PJ.App; if (app.R) app.aplicaAjustes();
    if (app.R && !app.J && !PJ.UI.aberto && PJ.UI.atual && !document.activeElement.matches('input,textarea')) PJ.UI.refaz();
  }
  /* Devolve true quando a conta já respondeu de verdade */
  function chegou(s) {
    if (parado || s.metadata.fromCache || s.metadata.hasPendingWrites) return false; const L = S.d;
    if (!s.exists) { pronto = true; if (L.quando) agenda(400); return true; }
    const x = s.data(); if (!x || x.v !== 1 || typeof x.quando !== 'number') { desliga(); return true; } // gravação de uma versão mais nova do jogo: não mexe
    pronto = true;
    if (x.quando === L.quando || minhas.has(x.quando)) S.igualou(x.quando);
    else if (x.quando === L.nv) { /* a conta não mudou desde a última vez */ }
    else if (!L.quando || L.quando === L.nv) adota(x, x.quando);
    else { adota(junta(L, S.arruma(x)), x.quando); S.grava(); }
    if (S.d.quando !== S.d.nv) agenda(400); return true;
  }

  /* Uma gravação por vez, depois de uma pausa nas mudanças */
  let relogio = null, enviando = false, falhas = 0;
  function agenda(ms) { if (!pronto || parado) return; clearTimeout(relogio); relogio = setTimeout(envia, ms); }
  async function envia() {
    if (enviando || !pronto || parado) return; const q = S.d.quando; if (!q || q === S.d.nv) return;
    enviando = true; const x = JSON.parse(JSON.stringify(S.d)); delete x.nv; minhas.add(q); let espera = 1500;
    try { await doc.set(x); S.igualou(q); falhas = 0; }
    catch (e) { if (['unavailable', 'resource_exhausted'].includes(e && e.code) && ++falhas < 8) espera = Math.min(60000, 3000 * 2 ** falhas) * (0.7 + Math.random() * 0.6); else desliga(); } // só leitura, cota cheia ou acesso retirado
    enviando = false; if (S.d.quando !== S.d.nv) agenda(espera);
  }
  function desliga() { pronto = false; parado = true; PJ.App.nuvem = false; if (PJ.UI.atual && PJ.UI.atual.nome === 'ajustes') PJ.UI.refaz(); }

  async function liga() {
    if (!(window.claude && window.claude.use)) return;
    const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!d || !u) return;
    const id = await u.id(); if (!id) return; db = d; eu = id; doc = d.doc(`data/users/${id}/jogo`);
    S.on('gravou', () => agenda(document.hidden ? 0 : 1500)); document.addEventListener('visibilitychange', () => { if (document.hidden) agenda(0); });
    await new Promise((ok) => { doc.onSnapshot((s) => { if (chegou(s)) { PJ.App.nuvem = pronto; ok(); } }, () => { desliga(); ok(); }); });
  }

  /* ---------------------------------------------------------------- placar --- */
  let linhas = null, mesVisto = '', tira = null, vez = Promise.resolve();
  /* Publica (ou retira) a minha linha. Chamado no fim de cada peleja online. */
  function placar() {
    if (!db) return; const o = S.temporada(), ref = db.doc(`placar/${eu}`);
    vez = vez.then(() => (o.oculto ? ref.delete() : ref.set({ n: PJ.Rede.nomeLimpo(o.nome, 'Cabeçudo'), c: S.d.ultimo.char, p: o.pontos, v: o.v, e: o.e, d: o.d, mes: o.mes }))).catch(() => {});
  }
  function olha(mes) {
    if (mesVisto === mes) return; mesVisto = mes; if (tira) tira();
    tira = db.collection('placar').where('mes', '==', mes).orderBy('p', 'desc').limit(100).onSnapshot((s) => {
      const n = (v) => Math.max(0, Math.min(99999, Math.floor(+v) || 0));
      linhas = s.docs.map((d) => { const x = d.data() || {}; return { eu: d.id === eu, n: PJ.Rede.nomeLimpo(x.n, 'Cabeçudo'), c: Object.prototype.hasOwnProperty.call(PJ.CHAR, x.c) ? x.c : 'vaqueiro', p: n(x.p), v: n(x.v), d: n(x.d) }; });
      if (PJ.UI.atual && PJ.UI.atual.nome === 'online' && !PJ.App.J && !document.activeElement.matches('input')) PJ.UI.refaz();
    }, () => { linhas = null; });
  }
  function tabela() {
    if (!db) return null; const o = S.temporada(); olha(o.mes); const l = linhas || [], pos = l.findIndex((x) => x.eu), vistos = l.slice(0, 10); if (pos > 9) vistos.push(l[pos]);
    return h('div.folha', null, h('h2', null, 'Placar desta página'),
      vistos.length ? h('table.tab', null, h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, 'Quem'), h('th', { scope: 'col' }, 'Pontos'), h('th.op', { scope: 'col', title: 'Vitórias' }, 'V'), h('th.op', { scope: 'col', title: 'Derrotas' }, 'D'))),
        h('tbody', null, vistos.map((x) => h('tr' + (x.eu ? '.meu' : ''), null, h('td.pos', null, l.indexOf(x) + 1), h('td', null, h('span.time', null, A.cabeca(x.c, 34), h('span', null, x.n))), h('td', null, h('b', null, x.p)), h('td.op', null, x.v), h('td.op', null, x.d)))))
        : h('p', null, linhas ? 'Ninguém pontuou neste mês ainda.' : 'Buscando o placar…'),
      T.segmento('Aparecer no placar', [[true, 'Sim'], [false, 'Não']], !o.oculto, (v) => { o.oculto = !v; S.grava(); if (!v || pos >= 0 || o.v + o.e + o.d) placar(); PJ.UI.refaz(); }),
      h('p.miudo', null, 'Seu apelido, personagem e pontos ficam visíveis para quem abre esta página, depois da sua primeira partida online do mês.'));
  }

  PJ.Nuvem = { liga, placar, tabela, junta };
})(globalThis.PJ);
