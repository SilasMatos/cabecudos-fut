/* ============================================================================
 * Telas: início, modos, montagem de cada jogo (times, chave, tabela, noites…),
 * elenco, barraca, façanhas, ajustes e resultado.
 *
 * Uma tela é uma função que devolve um <section class="tela">. O atributo
 * data-campo diz qual foto de campo fica por trás (ver ui.js).
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { h, bt, abas, topo, vai, refaz, num, maiuscula, contos, icone, tecla, abre, fecha, ficha, pessoasDe, escolheChar, escolheTime, pergunta, Telas, som, avisa, parado } = PJ.UI, A = PJ.MenuArt, S = PJ.Save, M = PJ.Modos, U = M.util;
  /* Pedaço da tela na cor do time (ou da pessoa) dele */
  const cor = (id) => ({ style: A.tinta(id) });
  const nome = (t) => PJ.nomeDe(t.c, t.e), timeDe = (id) => PJ.TIME[PJ.CHAR[id].time] || null;
  /* Os modos do folclore pedem alguém com poder: vale a última pessoa de lá */
  const doFolclore = (id) => [id, S.d.vistos.folc, 'vaqueiro'].find((x) => PJ.CHAR[x] && PJ.CHAR[x].poder && S.tem(x));
  /* Vai buscando as imagens do próximo jogo enquanto a pessoa escolhe */
  const adianta = (id, c) => { try { PJ.App.adianta(id, c); } catch (e) { /* corrida de versão antiga: a tela conserta */ } };
  /* Só o treino e a Encantaria pedem poder; nos outros modos joga quem a pessoa quiser */
  const PEDE_PODER = new Set(['treino', 'encanto']), quemJoga = (modo, id) => (!PEDE_PODER.has(modo) && PJ.CHAR[id] && S.tem(id) ? id : doFolclore(id));
  const lembraChar = (id) => { S.d.ultimo.char = id; if (PJ.CHAR[id].poder) S.d.vistos.folc = id; };

  /* ----------------------------------------------------------------- início --- */
  /* Clássico do dia: a data escolhe uma das rivalidades de modes.js. Todas passam
   * antes de alguma se repetir, e o dia é o mesmo para todo mundo. */
  let rixas = null;
  function doDia() {
    if (!rixas) { const l = PJ.TIMES.filter((t) => t.tipo === 'clube' || t.tipo === 'selecao'); rixas = []; l.forEach((a, i) => l.slice(i + 1).forEach((b) => { const k = U.classico(a.id, b.id); if (k) rixas.push([a.id, b.id, k]); })); }
    const hoje = new Date(), dia = Math.floor(Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) / 864e5), n = rixas.length, [x, y, k] = new PJ.RNG(7 + Math.floor(dia / n)).shuffle(rixas.slice())[dia % n], r = new PJ.RNG(dia * 31 + 5), meu = S.d.futebol.time === y, [a, b] = meu ? [y, x] : [x, y];
    const quem = (t) => (t === S.d.futebol.time ? S.d.futebol.char : r.pick(PJ.TIME[t].ids)), A1 = { t: a, c: quem(a) }, B1 = { t: b, c: quem(b) }; return { a: A1, b: B1, nome: k[0], frase: k[1], arena: PJ.TIME[r.pick([x, y])].arena };
  }
  /* A corrida que ficou no meio: a última jogada vem primeiro */
  function emCurso() {
    for (const id of [S.d.vistos.corrida, 'taca', ...M.ordem]) { const c = S.d.corridas[id]; if (!c || !M[id] || !M[id].proxima) continue; try { const p = M[id].proxima(c); return { id, c, p, eu: c.char }; } catch (e) { /* corrida de versão antiga: a tela do modo resolve */ } } return null;
  }

  /* Lista de texto em que o item apontado explica a si mesmo numa linha só.
   * itens: [chave, nome, explicação, ação, estado]; ao apontar, chama `aponta(chave)` */
  function lista(itens, linha, aponta) {
    return itens.map(([k, txt, sobre, f, estado]) => { const ve = () => { linha.textContent = sobre; if (aponta) aponta(k); }; return h('button.item', { type: 'button', 'data-k': k, 'aria-label': `${txt}. ${sobre}`, onclick: () => { som('clique'); f(); }, onfocus: ve, onpointerenter: ve }, h('span', null, txt), estado ? h('em', null, estado) : null); });
  }
  const botaoSom = () => {
    const b = h('button.so-icone', { type: 'button', 'data-k': 'som', onclick: () => { S.d.ajustes.mudo = !S.d.ajustes.mudo; S.grava(); PJ.App.aplicaAjustes(); PJ.Audio.acorda(); pinta(); som('clique'); } }), pinta = () => { const m = S.d.ajustes.mudo; b.replaceChildren(icone(m ? 'mudo' : 'som', 22)); b.setAttribute('aria-label', m ? 'Ligar o som' : 'Desligar o som'); }; pinta(); return b;
  };
  const botaoCheia = () => {
    if (!document.fullscreenEnabled) return null; const b = h('button.so-icone', { type: 'button', 'data-k': 'cheia', onclick: () => { som('clique'); (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => avisa('O navegador não deixou')); } });
    const pinta = () => { if (b.isConnected || !b.firstChild) { const f = !!document.fullscreenElement; b.replaceChildren(icone(f ? 'janela' : 'cheia', 20)); b.setAttribute('aria-label', f ? 'Sair da tela cheia' : 'Tela cheia'); } else document.removeEventListener('fullscreenchange', pinta); }; pinta(); document.addEventListener('fullscreenchange', pinta); return b;
  };

  Telas.inicio = (arg) => {
    const c = M.raiz.nova(S.d.futebol.char), T = PJ.TIME[c.time], R = PJ.TIME[c.rivalTime], C = PJ.CHAR[c.char], arena = PJ.ARENA[c.arena || T.arena], dia = doDia(), corre = emCurso(), novato = !S.d.vistos.treino && S.d.est.jogos < 3, abreModo = (id, o) => vai('modo', Object.assign({ id }, o)), clica = (f) => () => { som('clique'); f(); };
    const troca = async () => { const x = await escolheChar('Quem vai jogar?', { valor: c.char }); if (x && x !== c.char) { S.lembra({ time: PJ.timeDe(x).id, char: x }); arg.mexeu = true; refaz(); } };
    const linha = h('p.explica', { 'aria-hidden': 'true' }), onde = `Sem poder, só na bola. Estádio: ${arena.nome}.`; linha.textContent = onde;
    const naCopa = S.d.corridas.taca ? `Em andamento: ${M.taca.estado(S.d.corridas.taca)}.` : 'Oito times, três jogos e uma taça.', p = corre && corre.p, contra = p && (corre.id === 'taca' ? PJ.TIME[p.rival.t].nome : nome(p.rival)), b = figura(c.char); bonecos([b]);
    const nav = (k, txt) => h('button', { type: 'button', 'data-k': k, onclick: clica(() => vai(k)) }, txt), aviso = (k, rot, txt, f) => h('button.recorte', { type: 'button', 'data-k': k, onclick: clica(f) }, h('b', null, rot), h('span', null, txt));
    return h('section.tela.inicio', { 'data-campo': T.arena, 'data-quem': c.char },
      h('header.barra-alta', null, h('h1.logo', null, 'Peleja dos Cabeçudos'), h('nav', { 'aria-label': 'Seu clube' }, nav('elenco', 'Elenco'), nav('barraca', 'Barraca'), nav('facanhas', 'Façanhas'), nav('ajustes', 'Ajustes')),
        h('button.saldo', { type: 'button', 'data-k': 'saldo', 'aria-label': `${num(S.d.contos)} contos. Abrir a barraca`, onclick: clica(() => vai('barraca')) }, contos(S.d.contos, 20)), botaoSom(), botaoCheia()),
      h('div.cartaz' + (arg.mexeu ? '.entra' : ''), null, h('strong.atras', { 'aria-hidden': 'true', style: { '--n': T.nome.length } }, T.nome), b.el,
        h('button.quem-joga', { type: 'button', 'data-k': 'time', 'aria-label': `Seu time: ${T.nome}, com ${C.nome}. Trocar`, onclick: clica(troca) }, A.escudo(T.id, 44), h('span', null, h('b', null, C.curto), h('span', null, T.nome)), h('i', null, 'Trocar'))),
      h('nav.menu', { 'aria-label': 'Modos de jogo' },
        h('button.jogar', { type: 'button', 'data-foco': true, 'data-k': 'jogar', 'aria-label': `Jogar: ${T.nome} contra ${R.nome}`, onfocus: () => { linha.textContent = onde; }, onpointerenter: () => { linha.textContent = onde; }, onclick: clica(() => { S.lembra(c); PJ.App.joga('raiz', c); }) }, h('strong', null, 'Jogar'), h('span', null, `${T.nome} x ${R.nome}`)),
        h('button.item.menor', { type: 'button', 'data-k': 'montar', onclick: clica(() => abreModo('raiz', { c })) }, h('span', null, 'Mudar rival e estádio')),
        lista([['taca', 'Copa dos Times', naCopa, () => abreModo('taca')], ['online', 'Online', 'Contra outra pessoa, com convite por link.', () => vai('online')], ['dois', 'Dois jogadores', 'No mesmo teclado ou com dois controles.', () => abreModo('dois')], ['folc', 'Folclore', 'Saci, Cuca, Curupira e companhia, com poderes.', () => vai('modos', { folclore: true })], ['todos', 'Todos os jogos', 'Do treino de dois minutos à Liga.', () => vai('modos')]], linha), linha),
      h('div.recortes', null,
        corre ? aviso('continua', `Continuar: ${M[corre.id].nome}`, `${p.titulo}, contra ${contra}`, () => abreModo(corre.id)) : novato ? aviso('treino', 'Primeira vez?', 'Treino de dois minutos', () => abreModo('treino')) : null,
        aviso('dia', 'Clássico do dia', `${PJ.TIME[dia.a.t].nome} x ${PJ.TIME[dia.b.t].nome}`, () => abreModo('raiz', { c: M.raiz.nova(null, { time: dia.a.t, char: dia.a.c, rivalTime: dia.b.t, rival: dia.b.c, arena: dia.arena }) }))));
  };

  /* ------------------------------------------------------------------ modos --- */
  const FUTEBOL = ['raiz', 'taca', 'amistoso', 'dois', 'online', 'treino'];
  Telas.modos = (arg) => {
    const online = { nome: 'Online', txt: 'Contra outra pessoa, pela internet ou na mesma rede.', estado: () => 'Sala com convite' }, linha = h('p.explica', { 'aria-hidden': 'true' }), mostra = h('div.mostra', { 'aria-hidden': 'true' }), arte = h('div.arte-modo'); mostra.append(arte, linha); let agora = null;
    const aponta = (k) => { if (k === agora) return; agora = k; arte.replaceChildren(A.capa(k, { lado: 0.5 })); }, grupo = (ids) => { const el = lista(ids.map((id) => { const m = M[id] || online, corrida = S.d.corridas[id]; return [id, m.nome, m.txt, () => (M[id] ? vai('modo', { id }) : vai(id)), (corrida ? 'Em andamento: ' : '') + m.estado(corrida)]; }), linha, aponta); for (const e of el) { e.append(h('small', { 'aria-hidden': 'true' }, (M[e.dataset.k] || online).txt)); if (e.dataset.k === (arg.folclore ? 'arcade' : 'raiz')) e.dataset.foco = ''; } return el; };
    const el = h('section.tela.t-modos', null, topo('Escolha o jogo'), h('div.indice', null, h('nav', { 'aria-label': 'Futebol' }, h('h2', null, 'Futebol'), grupo(FUTEBOL.filter((id) => M[id] || id === 'online'))), h('nav', { 'aria-label': 'Folclore' }, h('h2', { id: 'folclore' }, 'Folclore, com poderes'), grupo(M.ordem.filter((id) => !FUTEBOL.includes(id)))), mostra));
    const p = arg.folclore ? 'arcade' : 'raiz'; aponta(p); linha.textContent = M[p].txt; if (arg.folclore) requestAnimationFrame(() => { const f = el.querySelector('#folclore'); if (f) f.scrollIntoView({ block: 'nearest' }); });
    return el;
  };

  /* ----------------------------------------------- pedaços usados nos modos --- */
  const barra = (s, v, base) => h('div.atrib', null, h('span', null, s.nome), h('div.barra', { 'aria-hidden': 'true' }, h('i.base', { style: { width: (Math.min(v, base) / PJ.STAT_MAX) * 100 + '%' } }), v > base ? h('i.mais', { style: { width: ((v - base) / PJ.STAT_MAX) * 100 + '%' } }) : null), h('b', null, v));
  /* Atributos. Só na bola, "Poder" vira efeito e o fôlego não conta. */
  function atribs(id, soBola, st) {
    const bs = PJ.baseStats(id); st = st || bs; return h('div.atribs', null, PJ.STATS.filter((s) => !(soBola && s.id === 'survival')).map((s) => barra(soBola && s.bola ? Object.assign({}, s, s.bola) : PJ.statDe(s, id), st[s.id], bs[s.id])));
  }
  const ondeJoga = (ar) => h('p.onde', null, A.campo(ar.id, 92), h('span', null, h('b', null, ar.nome), h('span.miudo', null, ar.nota)));

  /* Figuras de corpo inteiro: respiram, e chutam quando entram ou quando clicam nelas */
  function bonecos(l) { if (!parado()) PJ.UI.anima((dt) => l.forEach((b) => b.quadro(dt))); }
  function figura(id, o) {
    const b = new A.Figura(Object.assign({ char: id, enc: S.vaiEncantado(id), itens: S.itensDe(id) }, o)); b.el.addEventListener('click', () => { b.chuta(); if (parado()) { b.quadro(0.1); setTimeout(() => { b.p.kT = -1; b.quadro(0); }, 260); } }); return b;
  }

  /* Próximo rival: quem é, o que faz e onde se joga */
  function cartaRival(p) {
    const t = p.rival, C = PJ.CHAR[t.c], T = timeDe(t.c), d = PJ.semPoder(p.cfg) ? null : PJ.Abilities.defs[C.poder];
    return h('section.rival', cor(t.c), h('div.cara', null, A.cabeca(t.c, 190, { enc: t.e, vira: true })), h('div.quem', null, h('h2', null, nome(t)), h('p.fase', null, p.titulo + (T ? `. ${T.nome}` : '')), p.nota ? h('p', null, p.nota) : null,
      d ? [h('p', null, h('b', null, `${d.nome}. `), d.desc), h('p', null, h('b', null, 'Para rebater: '), d.dica)] : atribs(t.c, true), ondeJoga(PJ.ARENA[p.cfg.arena]), p.perigos ? h('p.miudo', null, h('b', null, 'Perigos: '), `${Array.from(new Set(p.perigos)).map((x) => PJ.Hazards.NOMES[x].toLowerCase()).join(' e ')}.`) : null));
  }
  const meuBoneco = (char, trocar, rot, tam) => h('div.eu', null, A.cabeca(char, tam || 64, { enc: S.vaiEncantado(char), itens: S.itensDe(char) }), h('div', null, h('b', null, PJ.nomeDe(char, S.vaiEncantado(char))), h('span.miudo', null, [rot || 'Quem joga', timeDe(char) && timeDe(char).nome].filter(Boolean).join(', '))), trocar ? h('button.bt.papel.pequeno', { type: 'button', 'data-k': 'troca' + (rot || ''), 'aria-label': `Trocar ${rot || 'quem joga'}`, onclick: () => { som('clique'); trocar(); } }, 'Trocar') : h('span.miudo.fixo', null, 'Até o fim'));

  function segmento(rotulo, ops, valor, muda) {
    return h('div.campo', { role: 'group', 'aria-label': rotulo }, h('span.rot', null, rotulo), h('div.seg', null, ops.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': v === valor ? 'true' : 'false', 'data-k': rotulo + v, onclick: () => { som('clique'); muda(v); } }, t))));
  }
  const dureza = (c, muda) => segmento('Dureza', PJ.NIVEIS.map((n) => [n.id, n.nome]), c.nivel, (v) => { S.d.ajustes.nivel = v; muda(v); });

  /* O que aparece grande ao lado das escolhas. Cada uma devolve { el, quadro } */
  const previa = {
    pessoa(id) { const C = PJ.CHAR[id], T = timeDe(id), b = figura(id); b.chuta(); return { quadro: parado() ? null : (dt) => b.quadro(dt), el: h('div.dentro', cor(id), b.el, h('strong', null, C.curto), h('span.miudo', null, [T ? T.nome : 'Folclore', C.funcao].filter(Boolean).join('. ')), atribs(id, !!T)) }; },
    time(id) { const T = PJ.TIME[id], ids = pessoasDe(id); return { el: h('div.dentro', cor(id), A.escudo(id, 200), h('strong', null, T.nome), h('span.miudo', null, id === 'fol' ? 'Só na bola, sem poder' : `Casa: ${PJ.ARENA[T.arena].nome}`), h('div.caras', null, ids.map((x) => A.cabeca(x, ids.length > 3 ? 52 : 84)))) }; },
    campo(id) {
      const a = PJ.ARENA[id], f = a.fis, reta = (n, v) => h('div.atrib', null, h('span', null, n), h('div.barra', null, h('i.base', { style: { width: Math.round(Math.min(1, Math.max(0.04, v)) * 100) + '%' } }))); return { el: h('div.dentro.so-campo', null, A.campo(id, 300, 220), h('strong', null, a.nome), h('span.miudo', null, a.nota), h('div.atribs', null, reta('Quique', (f.quique - 0.46) / 0.4), reta('Velocidade', 1 - (f.rolo - 0.2) / 1.3), reta('Vento', f.vento / 170))) };
    },
  };

  /* Escolha do campo em dois grupos, estádios e folclore. Devolve o id ou null. */
  function escolheCampo(valor, casa) {
    return new Promise((ok) => {
      let r = null; const um = (a) => h('button', { type: 'button', 'aria-pressed': a.id === valor ? 'true' : 'false', 'data-previa': a.id, 'data-foco': a.id === valor, onclick: () => { som('clique'); r = a.id; fecha(); } }, A.campo(a.id, 176), h('b', null, a.nome), h('span.miudo', null, a.nota));
      PJ.UI.abreEscolha('Onde vai ser?', h('div.escolha', null, casa ? h('div.linha', null, bt([A.escudo(casa.id, 32), h('span', null, `Casa do time: ${PJ.ARENA[casa.arena].nome}`)], () => { r = 'casa'; fecha(); }, 'papel')) : null, h('h3', null, 'Estádios'), h('div.campos', null, PJ.ESTADIOS.map(um)), h('h3', null, 'Campos do folclore'), h('div.campos', null, PJ.CAMPOS_FOLCLORE.map(um))), 'campo', valor, () => ok(r));
    });
  }
  /* Campo escolhido, com foto; clicar abre a escolha */
  function campoDe(c, muda, casa) {
    const a = PJ.ARENA[c.arena] || PJ.ARENAS[0]; return h('div.campo', { role: 'group', 'aria-label': 'Campo' }, h('span.rot', null, 'Campo'), h('button.estadio', { type: 'button', 'data-k': 'campo', 'aria-label': `${a.nome}. ${a.nota} Trocar o campo`, onclick: async () => { som('clique'); const x = await escolheCampo(c.arena, casa); if (x && x !== c.arena) muda(x); } }, A.campo(a.id, 96), h('span', null, h('b', null, a.nome), h('span.miudo', null, a.nota)), h('i', { 'aria-hidden': 'true' }, 'Trocar')));
  }

  /* ------------------------------------------------------- chave e tabela ---- */
  const time = (c, i, extra) => { const t = c.times[i], T = t.t && PJ.TIME[t.t]; return h('span.time' + (t.eu ? '.eu-mesmo' : ''), null, T ? A.escudo(T.id, 34) : A.cabeca(t.c, 34, { enc: t.eu ? S.vaiEncantado(t.c) : t.e }), h('span', null, T ? T.nome : t.eu ? 'Você' : PJ.nomeDe(t.c, 0, true) + (t.e ? ' ✶' : ''), T && t.eu ? h('span.so-voz', null, ' (você)') : null), extra); };
  function chave(c) {
    const n0 = c.chave[0].length, cols = []; let k = 0;
    for (let n = n0; n >= 1; n /= 2, k++) {
      const r = c.chave[k]; cols.push(h('div.rodada', null, h('h3', null, U.FASES[n]), Array.from({ length: n }, (_, i) => { const j = r && r[i], p = j && j.p; return h('div.jogo' + (j && (c.times[j.a].eu || c.times[j.b].eu) ? '.meu' : ''), null, j ? [time(c, j.a, h('b' + (p && p[0] < p[1] ? '.caiu' : ''), null, p ? p[0] : '')), time(c, j.b, h('b' + (p && p[1] < p[0] ? '.caiu' : ''), null, p ? p[1] : ''))] : [h('span.time.vago', null, 'a definir'), h('span.time.vago', null, 'a definir')]); })));
    }
    return h('div.chave', { 'data-rola': true, tabindex: 0, role: 'group', 'aria-label': 'Chave' }, cols);
  }
  function tabela(c, ids, o) {
    o = o || {}; const l = U.ordena(ids, c.tab);
    return h('table.tab', null, o.titulo ? h('caption', null, o.titulo) : null, h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, 'Time'), h('th', { scope: 'col', title: 'Pontos' }, 'P'), h('th', { scope: 'col', title: 'Jogos' }, 'J'), o.cheia ? ['V', 'E', 'D'].map((x) => h('th.op', { scope: 'col' }, x)) : null, h('th', { scope: 'col', title: 'Saldo de gols' }, 'SG'))),
      h('tbody', null, l.map((i, p) => { const t = c.tab[i], z = o.zona ? o.zona(p) : ''; return h('tr' + (c.times[i].eu ? '.meu' : '') + (z ? '.' + z : ''), null, h('td.pos', null, p + 1), h('td', null, time(c, i)), h('td', null, h('b', null, t.p)), h('td', null, t.j), o.cheia ? [t.v, t.e, t.d].map((x) => h('td.op', null, x)) : null, h('td', null, (t.gp - t.gc > 0 ? '+' : '') + (t.gp - t.gc))); })));
  }

  /* ---------------------------------------------------------- jogo de times ---
   * Um lado do confronto, na cor do time: a pessoa de corpo inteiro, as trocas por
   * seta ou por lista e os atributos. muda.time e muda.char trocam; sem elas, fica fixo. */
  function passo(rot, k, txt, sub, abreLista, anda) {
    const seta = (d, r) => h('button.seta', { type: 'button', 'data-k': k + (d > 0 ? '+' : '-'), 'aria-label': `${rot}: ${r}`, onclick: () => { som('clique'); anda(d); } }, icone(d > 0 ? 'prox' : 'ant', 22)), miolo = [h('strong', null, txt), sub ? h('span', null, sub) : null];
    return anda ? h('div.passo', null, seta(-1, 'anterior'), h('button.nome', { type: 'button', 'data-k': k, 'aria-label': `${rot}: ${txt}. Ver a lista`, onclick: async () => { som('clique'); const x = await abreLista(); if (x) anda(0, x); } }, miolo), seta(1, 'próximo')) : h('div.passo.fixo', null, h('div.nome', null, miolo));
  }
  function lado(rot, tId, char, muda, vira, vivos, entra, contra) {
    const T = PJ.TIME[tId], C = PJ.CHAR[char], b = figura(char, { vira, enc: 0, itens: vira ? [] : S.itensDe(char) }), ids = pessoasDe(tId), times = PJ.TIMES.map((t) => t.id), volta = (l, x, d) => l[(l.indexOf(x) + d + l.length) % l.length]; vivos.push(b); if (entra) b.chuta();
    const novoTime = (d, x) => { const n = x || volta(times, tId, d); if (n !== tId) muda.time(n, pessoasDe(n)[0]); }, novaPessoa = (d, x) => { const n = x || volta(ids, char, d); if (n !== char) muda.char(n); };
    return h('section.lado' + (vira ? '.visita' : '.casa'), { 'aria-label': rot, style: A.tinta(tId, contra) }, h('div.dados', null, h('div.cabeco', null, A.escudo(tId, 52), passo(rot, 'time' + rot, T.nome, null, () => escolheTime(vira ? 'Contra qual time?' : 'Qual é o seu time?', { valor: tId }), muda.time ? novoTime : null)),
      passo(`${rot}, quem joga`, 'char' + rot, C.curto, C.funcao ? C.funcao.split(':')[0] : null, () => escolheNoTime(tId, char), muda.char && ids.length > 1 ? novaPessoa : null), atribs(char, true)), h('div.pe' + (entra ? '.entra' : ''), null, C.camisa ? h('b.numero', { 'aria-hidden': 'true' }, C.camisa) : null, b.el));
  }
  const escolheNoTime = (tId, valor) => new Promise((ok) => { let r = null; PJ.UI.abreEscolha(PJ.TIME[tId].nome, h('div.escolha', null, h('div.elenco-mini', null, pessoasDe(tId).map((x) => ficha(x, (y) => { r = y; fecha(); }, { valor, tam: 96 })))), 'pessoa', valor, () => ok(r)); });
  const estadio = (a, casa, muda) => h('button.estadio', { type: 'button', 'data-k': 'campo', disabled: !muda, 'aria-label': `Estádio: ${a.nome}. ${a.nota}${muda ? ' Trocar' : ''}`, onclick: async () => { som('clique'); const x = await escolheCampo(a.id, casa); if (x) muda(x); } }, A.campo(a.id, 84), h('span', null, h('b', null, a.nome), h('span.miudo', null, a.nota)));

  function telaRaiz(arg) {
    const m = M.raiz, c = arg.c = m.ajeita(arg.c || m.nova(S.d.futebol.char)); adianta('raiz', c); const vivos = [], mexeu = arg.mexeu, muda = (o, q) => { Object.assign(c, o); m.ajeita(c); S.lembra(c); arg.mexeu = q; refaz(); }, casa = PJ.TIME[c.time], duelo = U.classico(c.time, c.rivalTime); arg.mexeu = null;
    const el = h('section.tela.t-raiz', { 'data-quem': c.char }, topo(m.nome, { meio: duelo ? h('p.rixa', null, h('b', null, duelo[0]), h('span', null, duelo[1])) : null }),
      h('div.duelo', null, lado('Seu time', c.time, c.char, { time: (time, char) => muda({ time, char }, 'casa'), char: (char) => muda({ char }, 'casa') }, false, vivos, mexeu === 'casa'), lado('Rival', c.rivalTime, c.rival, { time: (rivalTime, rival) => muda({ rivalTime, rival }, 'visita'), char: (rival) => muda({ rival }, 'visita') }, true, vivos, mexeu === 'visita', c.time)),
      h('div.barra-jogo', null, estadio(PJ.ARENA[c.arena || casa.arena], casa, (v) => muda({ arena: v === 'casa' ? null : v })), dureza(c, (v) => muda({ nivel: v })), bt('Sortear', () => { m.sorteia(c); muda({}, 'visita'); }, 'papel', { 'data-k': 'sorteia', 'aria-label': 'Sortear rival e campo' }), bt('Entrar em campo', () => { S.lembra(c); PJ.App.joga('raiz', c); }, 'amarelo', { 'data-foco': true, 'data-k': 'ir', cls: 'enorme' })));
    bonecos(vivos); return el;
  }

  function telaTaca(arg) {
    const m = M.taca, c = arg.c = arg.c || S.d.corridas.taca || null, vivos = [], mexeu = arg.mexeu; arg.mexeu = null;
    if (!c) { // ainda não começou: conjunto, time e pessoa
      const e = arg.e = arg.e || { time: S.d.futebol.time, char: S.d.futebol.char, conjunto: S.d.futebol.conjunto }, muda = (o, q) => { Object.assign(e, o); S.lembra(e); arg.mexeu = q; refaz(); }, vale = { clubes: ['clube'], selecoes: ['selecao'], todos: ['casa', 'clube', 'selecao'] }[e.conjunto];
      const el = h('section.tela.t-raiz.t-taca.t-abre', { 'data-quem': e.char }, topo(m.nome), h('div.duelo', null, lado('Seu time', e.time, e.char, { time: (time, char) => muda({ time, char }, 1), char: (char) => muda({ char }, 1) }, false, vivos, mexeu),
        h('section.lado.visita.regulamento', { 'aria-label': 'Como é a Copa' }, h('div.dados', null, h('h2', null, m.txt), h('ul.regras', null, m.regras.map((r) => h('li', null, r))), h('div.mini-brasoes', { 'aria-hidden': 'true' }, PJ.TIMES.filter((t) => vale.includes(t.tipo) && t.id !== e.time).map((t) => A.escudo(t.id, 36)))))),
        h('div.barra-jogo', null, segmento('Quem disputa', m.conjuntos.map((k) => [k.id, k.nome]), e.conjunto, (v) => muda({ conjunto: v })), h('span.miudo.sorteio', null, 'Os sete rivais saem no sorteio.'), bt('Começar a Copa', () => { arg.c = S.d.corridas.taca = m.nova(e.char, { time: e.time, conjunto: e.conjunto }); S.lembra(e); refaz(); }, 'amarelo', { 'data-foco': true, 'data-k': 'ir', cls: 'enorme' })));
      bonecos(vivos); return el;
    }
    adianta('taca', c); const p = m.proxima(c), guarda = () => { S.d.corridas.taca = c; S.d.vistos.corrida = 'taca'; S.grava(); };
    const el = h('section.tela.t-raiz.t-taca', { 'data-quem': c.char }, topo(m.nome, { meio: h('p.rixa', null, h('b', null, p.titulo), p.nota ? h('span', null, p.nota) : null) }), h('div.duelo', null, lado('Seu time', c.time, c.char, { char: (y) => { m.escala(c, y); guarda(); arg.mexeu = 1; refaz(); } }, false, vivos, mexeu), lado('Rival', p.rival.t, p.rival.c, {}, true, vivos, false, c.time)),
      h('div.barra-jogo', null, estadio(PJ.ARENA[p.cfg.arena]), bt('Entrar em campo', () => { guarda(); PJ.App.joga('taca', c); }, 'amarelo', { 'data-foco': true, 'data-k': 'ir', cls: 'enorme' })), h('div.depois', null, h('h2', null, 'Chave'), chave(c), largar('taca', arg, 'A Copa atual some e outra começa do zero.')));
    bonecos(vivos); return el;
  }
  const largar = (id, arg, aviso) => h('button.link', { type: 'button', onclick: async () => { if (await pergunta('Largar a competição?', aviso, 'Largar')) { delete S.d.corridas[id]; S.grava(); arg.c = null; refaz(); } } }, 'Largar a competição');

  /* ------------------------------------------------ montagem dos outros modos --- */
  const PAGA = { torneio: 1, copa: 1, liga: 1 }; // corridas que começam e terminam de propósito
  Telas.modo = (arg) => {
    const id = arg.id, m = M[id]; if (!m || !m.nova) return Telas.modos({}); if (id === 'raiz') return telaRaiz(arg); if (id === 'taca') return telaTaca(arg);
    const avulso = id === 'amistoso' || id === 'dois', salva = S.d.corridas[id], c = arg.c || salva || (PAGA[id] ? null : m.nova(quemJoga(id, S.d.ultimo.char), S.d.vistos['cfg-' + id] || null)); arg.c = c; if (c) adianta(id, c);
    const guarda = () => { S.d.corridas[id] = c; S.d.vistos.corrida = id; S.grava(); };
    const joga = () => { if (avulso) S.d.vistos['cfg-' + id] = { char: c.char, rival: c.rival, arena: c.arena, nivel: c.nivel, regra: c.regra, semPoder: c.semPoder }; else { guarda(); lembraChar(c.char); } S.grava(); PJ.App.joga(id, c); };
    const troca = async () => { const x = await escolheChar('Quem vai jogar?', { valor: c.char, folclore: PEDE_PODER.has(id) }); if (!x) return; const zera = id === 'briga' || id === 'sobrevive'; if (zera) { arg.c = m.nova(x); delete S.d.corridas[id]; } else { c.char = x; if (salva) guarda(); } lembraChar(x); S.grava(); refaz(); };
    const ir = (txt) => h('div.linha.acao', null, bt(txt, joga, 'amarelo', { 'data-foco': true, 'data-k': 'ir', cls: 'enorme' })), corpo = [];

    if (PAGA[id] && !c) { // ainda não começou
      const char = arg.char || quemJoga(id, S.d.ultimo.char), custo = m.entrada || 0, serie = id === 'liga' ? S.d.liga : null;
      const comeca = () => { if (custo && !S.paga(custo)) { som('nega'); avisa(`Faltam ${num(custo - S.d.contos)} contos para a inscrição`, null, 'Jogue o Futebol Raiz ou o Arcade para juntar.'); return; } lembraChar(char); arg.c = m.nova(char); S.d.corridas[id] = arg.c; S.grava(); refaz(); };
      corpo.push(h('div.folha', null, h('h2', null, id === 'liga' ? `Temporada ${serie.temporada}, Série ${M.liga.SERIES[serie.serie]}` : 'Inscrição'), h('p', null, 'Quem você escolher joga a competição inteira.'), meuBoneco(char, async () => { const x = await escolheChar('Quem vai jogar?', { valor: char }); if (x) { arg.char = x; refaz(); } }),
        h('div.linha', null, bt(custo ? [`Entrar por ${custo} contos`] : 'Começar a temporada', comeca, 'amarelo', { 'data-foco': true, 'data-k': 'ir', cls: 'enorme' }))));
      if (serie && serie.hist.length) corpo.push(h('div.folha', null, h('h2', null, 'Temporadas passadas'), h('ul.lista', null, serie.hist.slice(0, 6).map((x) => h('li', null, `${x.t}ª: ${x.pos}º na Série ${M.liga.SERIES[x.s]}, ${x.p} pontos com ${PJ.nomeDe(x.c)}`)))));
    } else if (avulso) { const [monta, teclas] = telaAvulso(id, c, arg); corpo.push(monta, h('div.barra-jogo', null, bt('Entrar em campo', joga, 'amarelo', { 'data-foco': true, 'data-k': 'ir', cls: 'enorme' })), teclas); }
    else if (id === 'treino') corpo.push(h('div.folha', null, h('h2', null, 'O que você vai aprender'), h('ol.licoes', null, ['Andar e pular', 'Chutar', 'Rasteiro e cobertura', 'Cabecear', 'Arranque', 'Usar o poder', 'Rebater o poder do rival', 'Fazer um gol'].map((x) => h('li', null, x))), meuBoneco(c.char, troca), ir('Começar o treino')));
    else {
      const p = m.proxima(c), pronto = id === 'encanto' && S.encantado(c.char);
      if (pronto) corpo.push(h('div.folha', null, h('h2', null, `${PJ.nomeDe(c.char, 1)} já despertou`), h('p', null, 'Escolha outra pessoa do folclore para fazer as provas.'), meuBoneco(c.char, troca)));
      else corpo.push(cartaRival(p), h('div.linha.acao', null, bt(id === 'arcade' && c.etapa ? 'Seguir viagem' : 'Entrar em campo', joga, 'amarelo', { 'data-foco': true, 'data-k': 'ir', cls: 'enorme' }), meuBoneco(c.char, PAGA[id] ? null : troca)));
      if (!PJ.CHAR[c.char].poder) corpo.push(h('p.miudo', null, h('b', null, 'Sem poderes. '), 'Com gente de time em campo, ninguém usa poder. Treino, equipamento e mascote valem.'));
      corpo.push(...andamento(id, m, c));
    }
    return h('section.tela.t-modo', { 'data-quem': c ? c.char : arg.char || quemJoga(id, S.d.ultimo.char) }, topo(m.nome), h('div.duas', null, h('aside.capa', null, A.capa(id, 300), h('p', null, m.txt), m.regras && m.regras.length ? h('ul.regras', null, m.regras.map((r) => h('li', null, r))) : null, PAGA[id] && c ? largar(id, arg, 'A corrida atual some e a inscrição não volta.') : null), h('div.corpo', null, corpo)));
  };

  /* Amistoso e dois jogadores: qualquer pessoa, qualquer campo, com ou sem poder */
  function telaAvulso(id, c, arg) {
    const dois = id === 'dois', muda = (k) => (v) => { c[k] = v; refaz(); }, quem = (k, rot, todos) => async () => { const x = await escolheChar(rot, { valor: c[k], todos }); if (x) { c[k] = x; if (k === 'char') lembraChar(x); refaz(); } };
    if (!PJ.ARENA[c.arena]) c.arena = 'maracana'; if (!S.tem(c.char)) c.char = 'vaqueiro'; if (dois && !S.tem(c.rival)) c.rival = 'saci';
    const deTime = [c.char, c.rival].some((x) => !PJ.CHAR[x].poder), sem = deTime || !!c.semPoder;
    return [h('div.folha', null, h('div.versus', null, meuBoneco(c.char, quem('char', dois ? 'Jogador 1' : 'Quem vai jogar?'), dois ? 'Jogador 1' : null, 104), h('span.x', { 'aria-hidden': 'true' }, 'x'), meuBoneco(c.rival, quem('rival', dois ? 'Jogador 2' : 'Contra quem?', !dois), dois ? 'Jogador 2' : 'Rival', 104)), h('div.ajuste-jogo', null,
      deTime ? h('p.miudo', null, h('b', null, 'Sem poderes. '), 'Com gente de time em campo, ninguém usa poder.') : segmento('Poderes', [[false, 'Ligados'], [true, 'Desligados']], sem, muda('semPoder')),
      dois ? null : dureza(c, muda('nivel')), segmento('Regra', [['normal', 'Só gol'], ['briga', 'Briga, com barra de vida']], c.regra, muda('regra')), campoDe(c, muda('arena')))), dois ? comandosDois(sem) : null];
  }
  function comandosDois(sem) {
    const t = (q) => { const mp = PJ.Input.mapa(q), n = PJ.Input.nomeTecla; return h('dl.teclas', null, PJ.Input.ACOES.filter(({ b }) => !(sem && b === 'p')).map(({ b, nome: nm }) => [h('dt', null, nm), h('dd', null, h('kbd', null, tecla(n(mp[b][0]))))])); };
    return h('div.folha.versus.so-teclado', null, h('div', null, h('h3', null, 'Jogador 1'), t('a')), h('div', null, h('h3', null, 'Jogador 2'), t('b')));
  }

  /* O que já aconteceu e o que falta em cada modo de corrida */
  function andamento(id, m, c) {
    const f = [];
    if (id === 'arcade') f.push(h('div.folha', null, h('h2', null, c.volta > 1 ? `Estrada, ${c.volta}ª volta` : 'Estrada'), h('ol.estrada', null, m.lista(c).map((x, i) => h('li' + (i < c.etapa ? '.foi' : i === c.etapa ? '.agora' : ''), null, i <= c.etapa ? A.cabeca(x, 64, { enc: c.volta > 1 }) : A.sombra(x, 64), h('span', null, i < c.etapa ? 'Já foi' : i === c.etapa ? 'Agora' : `${i + 1}ª`))))));
    if (id === 'torneio' || (id === 'copa' && c.chave)) f.push(h('div.folha', null, h('h2', null, 'Chave'), chave(c)));
    if (id === 'copa') f.push(h(c.chave ? 'details.folha' : 'div.folha', null, h(c.chave ? 'summary' : 'h2', null, 'Grupos'), h('div.grupos', null, c.grupos.map((g, i) => tabela(c, g, { titulo: `Grupo ${'ABCD'[i]}`, zona: (q) => (q < 2 ? 'sobe' : '') })))));
    if (id === 'liga') f.push(h('div.folha', null, h('h2', null, `Série ${m.SERIES[c.serie]}, temporada ${c.temporada}`), tabela(c, c.times.map((_, i) => i), { cheia: true, zona: (q) => (q < 2 && c.serie > 0 ? 'sobe' : q > 5 && c.serie < 3 ? 'cai' : '') }), h('p.miudo', null, `${c.serie > 0 ? 'Faixa verde sobe. ' : ''}${c.serie < 3 ? 'Faixa vermelha cai.' : ''}`),
      c.ult.length ? [h('h3', null, `Resultados da ${c.rodada}ª rodada`), h('ul.placares', null, c.ult.map(([a, b, x, y]) => h('li', null, time(c, a), h('b', null, `${x} x ${y}`), time(c, b))))] : null));
    if (id === 'noites') f.push(h('div.folha', null, h('h2', null, 'As nove noites'), h('div.noites', null, m.NOITES.map((N, i) => { const ok = i <= S.conta('maxNoites'); return h('button.noite', { type: 'button', disabled: !ok, 'aria-pressed': i === c.noite ? 'true' : 'false', 'data-k': 'n' + i, onclick: () => { som('clique'); c.noite = i; refaz(); } }, ok ? A.cabeca(N.c, N.chefe ? 78 : 62, { enc: N.e }) : A.sombra(N.c, 62), h('b', null, `${i + 1}ª`), h('span', null, ok ? N.nome : 'Ainda não')); }))));
    if (id === 'encanto') f.push(h('div.folha', null, h('h2', null, `Provas ${PJ.CHAR[c.char].de} ${PJ.CHAR[c.char].nome}`), h('ol.provas', null, m.PROVAS.map((p, i) => { const n = S.d.enc[c.char] || 0; return h('li' + (i < n ? '.foi' : i === n ? '.agora' : ''), null, h('b', null, p.nome), h('span', null, p.txt), h('em', null, i < n ? 'Feita' : i === n ? 'Agora' : 'Depois')); }))));
    if (id === 'sobrevive') f.push(h('div.folha', null, h('h2', null, 'Seu fôlego'), h('p', null, `${PJ.CHAR[c.char].nome} aguenta ${3 + Math.floor(PJ.sumStats(c.char, S.d.treino[c.char], S.itensDe(c.char), S.vaiEncantado(c.char)).survival / 2)} gols. ${m.estado()}.`)));
    if (id === 'briga') f.push(h('div.folha', null, h('h2', null, 'Sequência'), h('p', null, c.seq ? `${c.seq} ${c.seq === 1 ? 'vitória' : 'vitórias seguidas'}. A próxima paga ${Math.round(12 * c.seq)}% a mais.` : 'Ainda no zero.', S.conta('maxBriga') ? ` Recorde: ${S.conta('maxBriga')}.` : '')));
    return f;
  }

  /* ----------------------------------------------------------------- elenco ---
   * Seleção de personagem. A tira de rostos manda: focar um rosto (seta, Tab,
   * controle) ou clicar nele troca a cena na hora, sem redesenhar a tela. */
  let visto = 'saep_silas'; // quem estava aberto na última visita
  Telas.elenco = (arg) => {
    let id = arg.id = visto = arg.id || visto; const T = timeDe(id), cena = h('div.cena', { 'aria-live': 'polite' }), l = T ? T.ids : PJ.CHARS.map((c) => c.id);
    const pinta = (dir) => { const b = figura(id); bonecos([b]); if (dir) b.chuta(); cena.style.setProperty('--vem', dir || 0); cena.classList.toggle('entra', !!dir); cena.replaceChildren(...(T ? cenaTime(T, id) : cenaFolclore(id)), b.el); PJ.UI.veste(id); };
    const mostra = (x) => { if (x === id) return; const d = Math.sign(l.indexOf(x) - l.indexOf(id)) || 1; id = arg.id = visto = x; cena.classList.remove('entra'); void cena.offsetWidth; pinta(d); for (const q of rostos.children) q.setAttribute('aria-pressed', q.dataset.k === 'f' + x ? 'true' : 'false'); };
    const rostos = h('div.rostos', { role: 'group', 'aria-label': T ? `Elenco: ${T.nome}` : 'Personagens do folclore', 'data-rola': true }, l.map((x) => { const f = ficha(x, mostra, { valor: id, tam: 72, fechada: !S.tem(x) }); f.addEventListener('focus', () => mostra(x)); return f; }));
    const abre1 = (x) => { arg.id = x; refaz(); }, el = h('section.tela.t-elenco', { 'data-quem': id }, topo('Elenco', { meio: abas('Elenco', [['times', 'Times'], ['folclore', 'Folclore']], T ? 'times' : 'folclore', (v) => abre1(v === 'times' ? S.d.futebol.char : doFolclore(S.d.ultimo.char))) }), cena,
      h('div.escala', { role: 'tabpanel' }, T ? h('div.escudos', { role: 'group', 'aria-label': 'Times', 'data-rola': true }, PJ.TIMES.filter((t) => t.tipo !== 'folclore').map((t) => h('button', { type: 'button', 'aria-pressed': t === T ? 'true' : 'false', 'aria-label': t.nome, title: t.nome, 'data-k': 't' + t.id, onclick: () => { som('clique'); abre1(t.ids[0]); } }, A.escudo(t.id, 40)))) : null, rostos)); pinta(0); return el;
  };
  function cenaTime(T, id) {
    const C = PJ.CHAR[id], ar = PJ.ARENA[T.arena];
    return [C.camisa ? h('b.numero', { 'aria-hidden': 'true' }, C.camisa) : null, h('div.ficha-esq', null, h('p.do-time', null, A.escudo(T.id, 40), T.nome), h('h2', { style: { '--n': C.curto.length } }, C.curto), h('p', null, C.funcao ? `${C.funcao}.` : ''), h('p.miudo', null, `Casa: ${ar.nome}. ${ar.nota}`),
      h('div.linha', null, bt(`Jogar com ${C.curto}`, () => vai('modo', { id: 'raiz', c: M.raiz.nova(id) }), 'amarelo', { 'data-k': 'usar' }), bt('Levar para a Copa', () => { const c = S.d.corridas.taca; if (c && c.time === T.id) M.taca.escala(c, id); S.lembra({ time: T.id, char: id }); vai('modo', { id: 'taca' }); }, 'papel', { 'data-k': 'levar' }), bt('Equipar', () => vai('barraca', { char: id, aba: 'itens' }), 'papel', { 'data-k': 'equipar' }))), atribs(id, true)].filter(Boolean);
  }
  function cenaFolclore(id) {
    const C = PJ.CHAR[id], d = PJ.Abilities.defs[C.poder], tem = S.tem(id), enc = S.vaiEncantado(id), pg = S.progresso(id), st = PJ.sumStats(id, S.d.treino[id], S.itensDe(id), enc);
    const compra = () => { if (S.compraChar(id)) { som('conquista'); avisa(`${C.nome} entrou para o elenco`, A.cabeca(id, 56)); PJ.App.confere(); refaz(); } else { som('nega'); avisa(`Faltam ${num(C.preco - S.d.contos)} contos`); } };
    return [h('div.ficha-esq', null, h('h2', { style: { '--n': C.curto.length } }, C.curto), h('p', null, h('b', null, `${d.nome}. `), d.desc), tem ? null : h('p', null, h('b', null, 'Para ganhar: '), `${pg.txt} (${pg.v} de ${pg.n}).`),
      tem ? h('div.linha', null, bt(`Jogar com ${C.curto}`, () => { lembraChar(id); S.grava(); vai('modos', { folclore: true }); }, 'amarelo', { 'data-k': 'usar' }), bt('Treinar', () => vai('barraca', { char: id }), 'papel', { 'data-k': 'treinar' }), S.encantado(id) ? h('button.bt.papel', { type: 'button', 'aria-pressed': enc ? 'true' : 'false', 'data-k': 'enc', onclick: () => { som('clique'); S.d.usaEnc[id] = !enc; S.grava(); refaz(); } }, enc ? 'Usar a versão comum' : 'Usar a versão encantada') : bt('Despertar', () => { S.d.corridas.encanto = M.encanto.nova(id); S.grava(); vai('modo', { id: 'encanto' }); }, 'papel', { 'data-k': 'despertar' }))
        : h('div.linha', null, bt(`Comprar por ${num(C.preco)} contos`, compra, S.d.contos >= C.preco ? 'amarelo' : 'papel', { 'data-k': 'compra' }))), h('div.ficha-dir', null, atribs(id, false, st), h('p.verso', null, C.verso.map((v, i) => [v, i < 5 ? h('br') : null])))];
  }

  /* ---------------------------------------------------------------- barraca --- */
  Telas.barraca = (arg) => {
    const aba = arg.aba || 'treino', char = arg.char = quemJoga('barraca', arg.char || S.d.futebol.char); arg.aba = aba;
    const guias = abas('Barraca', [['treino', 'Treino'], ['itens', 'Equipamento'], ['pets', 'Mascotes']], aba, (k) => { arg.aba = k; refaz(); });
    const falta = (n) => { som('nega'); avisa(`Faltam ${num(n - S.d.contos)} contos`); }, feito = () => { som('compra'); PJ.App.confere(); refaz(); };
    const preco = (v, k, rot, f, antes) => h('button.bt.preco' + (S.d.contos >= v ? '' : '.falta'), { type: 'button', 'data-k': k, 'aria-label': `${rot} por ${v} contos`, onclick: f }, antes || null, contos(v, 22));
    const quem = meuBoneco(char, async () => { const x = await escolheChar('Quem você quer arrumar?', { valor: char }); if (x) { arg.char = x; refaz(); } }, aba === 'treino' ? 'Treinando' : 'Vestindo'); let corpo;
    if (aba === 'treino') {
      const bs = PJ.baseStats(char), st = PJ.sumStats(char, S.d.treino[char], S.itensDe(char), S.vaiEncantado(char));
      corpo = [quem, h('div.treinos', null, PJ.STATS.map((s0) => { const s = s0.bola && !PJ.CHAR[char].poder ? Object.assign({}, s0, s0.bola) : s0, c = S.custoTreino(char, s.id), n = S.nivelTreino(char, s.id); return h('div.treino', null, h('div', null, barra(s, st[s.id], bs[s.id]), h('p.miudo', null, `${s.desc} Treino ${n} de 5.`)), c == null ? h('span.usando', null, 'No máximo') : preco(c, 't' + s.id, `Treinar ${s.nome}`, () => (S.treina(char, s.id) ? feito() : falta(c)), '+1')); }))];
    } else if (aba === 'itens') {
      const veste = S.itensDe(char);
      corpo = [quem, PJ.SLOTS.map((sl) => h('section', null, h('h2', null, sl.nome), h('div.prateleira', null, PJ.ITEMS.filter((i) => i.slot === sl.id).map((i) => { const meu = S.d.itens[i.id], on = veste.includes(i.id); return h('div.produto' + (on ? '.on' : ''), null, A.item(i.id, 92), h('b', null, i.nome), h('span.miudo', null, PJ.itemTexto(i)), meu ? bt(on ? 'Tirar' : 'Vestir', () => { S.veste(char, i.id); refaz(); }, on ? 'papel' : 'tinta', { 'data-k': 'i' + i.id, 'aria-label': `${on ? 'Tirar' : 'Vestir'} ${i.nome}` }) : preco(i.preco, 'i' + i.id, `Comprar ${i.nome}`, () => { if (S.compraItem(i.id)) { S.veste(char, i.id); feito(); } else falta(i.preco); })); }))))];
    } else {
      corpo = [h('p', null, 'Um mascote por jogo. Ele acompanha quem você escolher, de time ou do folclore.'), h('div.prateleira.larga', null, PJ.PETS.map((p) => {
        const n = S.d.pets[p.id] || 0, on = S.d.pet === p.id, ev = n && n < 3 ? PJ.PET_EVOLUI[n - 1] : 0;
        return h('div.produto' + (on ? '.on' : ''), null, A.pet(p.id, Math.max(0, n - 1), 120), h('b', null, p.nome), h('span.etiqueta', null, maiuscula(p.cat)), h('span.miudo', null, p.desc), n ? h('span.estagio', { role: 'img', 'aria-label': `Estágio ${n} de 3` }, [1, 2, 3].map((k) => h('i' + (k <= n ? '.on' : '')))) : null,
          n ? bt(on ? 'Deixar em casa' : 'Levar', () => { S.levaPet(p.id); refaz(); }, on ? 'papel' : 'tinta', { 'data-k': 'p' + p.id, 'aria-pressed': on ? 'true' : 'false' }) : preco(p.preco, 'p' + p.id, `Comprar ${p.nome}`, () => (S.compraPet(p.id) ? feito() : falta(p.preco))),
          ev ? preco(ev, 'e' + p.id, `Evoluir ${p.nome}`, () => (S.evoluiPet(p.id) ? feito() : falta(ev)), 'Evoluir') : null);
      }))];
    }
    return h('section.tela.t-barraca', { 'data-quem': char }, topo('Barraca'), h('p.recado', null, 'Vale para todo mundo no Amistoso, no Arcade, na Liga e nos outros modos do folclore. No Futebol Raiz e na Copa dos Times o equipamento aparece, mas não muda os atributos.'), guias, h('div.balcao', { role: 'tabpanel' }, corpo));
  };

  /* --------------------------------------------------------------- façanhas --- */
  Telas.facanhas = () => {
    const D = S.d, e = D.est, n = Object.keys(D.feitas).length, on = S.temporada(), dv = S.divisao(on.pontos), dado = (v, t) => h('div', null, h('b', null, v), h('span', null, t));
    return h('section.tela.t-facanhas', null, topo('Façanhas'), h('div.numeros', null, dado(num(e.jogos), 'jogos'), dado(num(e.v), 'vitórias'), dado(num(e.gols), 'gols'), dado(num(S.conta('raizes')), 'no Futebol Raiz'), dado(num(S.conta('tacas')), 'Copas dos Times'), dado(num(S.conta('contras')), 'contra-ataques'), dado(num(S.conta('maxSobreviveu')), 'na Sobrevivência'), dado(`Série ${M.liga.SERIES[D.liga.serie]}`, 'na Liga'), dado(dv.nome, `online, ${on.pontos} pontos`)),
      h('h2', null, `${n} de ${PJ.FEITOS.length} feitas`), h('ul.feitos', null, PJ.FEITOS.map((f) => { const ok = D.feitas[f.id], v = Math.min(f.n, D.cont[f.k] || 0); return h('li' + (ok ? '.ok' : ''), null, A.peca(ok ? 'taca' : 'taca2', 44), h('div', null, h('b', null, f.nome), h('span', null, f.txt)), ok ? h('span.carimbo', null, 'Feita') : h('span.vai', null, f.n > 1 ? h('span.miudo', null, `${v} de ${f.n}`) : null, contos(f.premio, 20))); })));
  };

  /* ---------------------------------------------------------------- ajustes --- */
  Telas.ajustes = () => {
    const J = S.d.ajustes, volume = (k, t) => h('label.campo.faixa-som', null, h('span.rot', null, t), h('input', { type: 'range', min: 0, max: 100, value: Math.round(J[k] * 100), 'data-k': k, oninput: (e) => { J[k] = e.target.value / 100; PJ.Audio.acorda(); PJ.Audio.volumes(J.musica, J.efeitos); S.grava(); }, onchange: () => som('cabeca') }));
    const muda = (k) => (v) => { J[k] = v; S.grava(); PJ.App.aplicaAjustes(); refaz(); };
    /* Troca de faixa: só aparece se o áudio tiver mais de uma para oferecer */
    const faixas = () => {
      const X = PJ.Audio, F = (X.faixas && X.faixa && X.faixas()) || []; if (F.length < 2) return null;
      const qual = () => { const a = X.faixaAtual ? X.faixaAtual() : null, i = F.findIndex((f) => f.id === (a && a.id !== undefined ? a.id : a)); return i < 0 ? 0 : i; }, nome = h('b', { 'aria-live': 'polite' }, F[qual()].nome);
      const passa = (d, rot, k) => h('button.bt.papel.quad.pequeno', { type: 'button', 'aria-label': rot, 'data-k': k, onclick: () => { som('clique'); const f = F[(qual() + d + F.length) % F.length]; J.faixa = f.id; S.grava(); X.acorda(); X.faixa(f.id); nome.textContent = f.nome; } }, icone(d > 0 ? 'prox' : 'ant', 20));
      return h('div.campo.troca-faixa', { role: 'group', 'aria-label': 'Faixa da música' }, h('span.rot', { 'aria-hidden': 'true' }, 'Faixa'), h('div', null, passa(-1, 'Faixa anterior', 'faixa-'), nome, passa(1, 'Próxima faixa', 'faixa+')));
    };
    const creditos = () => { const L = PJ.Audio.creditos ? PJ.Audio.creditos() : []; return L.length ? h('details.creditos', null, h('summary', null, 'Créditos das músicas e dos sons'), h('ul', null, L.map((x) => h('li', null, h('a', { href: x.url, target: '_blank', rel: 'noopener' }, x.nome), `, ${x.autor}. Licença ${x.licenca}.`)))) : null; };
    const grupo = (q, titulo) => { const mp = PJ.Input.mapa(q); return h('div', null, h('h3', null, titulo), h('div.remapa', null, PJ.Input.ACOES.map(({ b, nome: n }) => h('div', null, h('span', null, n), h('button.tecla', { type: 'button', 'data-k': q + b, 'aria-label': `${n}: ${PJ.Input.nomeTecla(mp[b][0])}. Trocar tecla`, onclick: (e) => { const el = e.currentTarget; el.textContent = 'Aperte…'; el.classList.add('ouve'); PJ.Input.escuta((c) => { if (c !== 'Escape') { const m = (J.teclas[q] = J.teclas[q] || {}); for (const k in m) if (m[k] === c) delete m[k]; m[b] = c; PJ.Input.usaMapas(J.teclas); S.grava(); } refaz(); }); } }, tecla(PJ.Input.nomeTecla(mp[b][0]))))))); };
    const tela = document.fullscreenEnabled ? bt(document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia', () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).then(() => refaz()).catch(() => avisa('O navegador não deixou')); }, 'papel') : null;
    return h('section.tela.t-ajustes', null, topo('Ajustes', { semContos: true }), h('div.colunas', null,
      h('div.folha', null, h('h2', null, 'Som'), volume('musica', 'Música'), faixas(), volume('efeitos', 'Efeitos e torcida'), segmento('Som geral', [[false, 'Ligado'], [true, 'Mudo']], J.mudo, muda('mudo'))),
      h('div.folha', null, h('h2', null, 'No jogo'), segmento('Repeteco dos gols', [['nunca', 'Nunca'], ['especiais', 'Só os bonitos'], ['todos', 'Todos']], J.repeteco, muda('repeteco')), segmento('Movimento e tremor da tela', [[true, 'Completo'], [false, 'Reduzido']], J.tremor, muda('tremor')), tela ? h('div.linha', null, tela) : null),
      h('div.folha.so-teclado', null, h('h2', null, 'Teclas'), h('p.miudo', null, 'Clique na tecla e aperte a nova. Direção duas vezes também dá arranque. Controle de videogame funciona direto.'), h('div.tres', null, grupo('um', 'Jogando só'), grupo('a', 'Jogador 1'), grupo('b', 'Jogador 2')), Object.keys(J.teclas).length ? h('div.linha', null, bt('Voltar às teclas de fábrica', () => { J.teclas = {}; PJ.Input.usaMapas(J.teclas); S.grava(); refaz(); }, 'papel')) : null),
      h('div.folha', null, h('h2', null, 'Progresso'), h('p', null, 'Fica guardado neste navegador.', PJ.App.nuvem ? ' Também acompanha a sua conta.' : ''), h('div.linha', null, bt('Apagar tudo', async () => { if (await pergunta('Apagar todo o progresso?', 'Contos, personagens, treinos e façanhas voltam ao zero. Não dá para desfazer.', 'Apagar tudo')) { S.zera(); PJ.App.aplicaAjustes(); PJ.UI.zeraPilha(); vai('inicio', null, { limpa: true }); } }, 'vermelho')), h('p.miudo', null, 'Letras: Archivo, da Omnibus-Type, e Londrina Solid, de Marcelo Magalhães (licença SIL OFL).'), creditos())));
  };

  /* -------------------------------------------------------------- resultado --- */
  const VERSOS = {
    v: [['A rede balançou tanto', 'que quase pediu arrego;', 'quem perdeu foi para casa', 'sem bola, prumo ou sossego.'], ['Acabou-se a cantoria,', 'foi peleja de valor:', 'na cabeça de quem ganha', 'cabe a taça e o andor.'], ['Foi cabeçada certeira,', 'foi canela, foi capricho;', 'o outro saiu do campo', 'correndo que nem um bicho.'], ['Quem duvidou na largada', 'agora bate o chapéu:', 'tem cabeçudo na terra', 'com a testa lá no céu.']],
    d: [['Perder também é da vida,', 'diz o velho no mercado;', 'cabeça inchada se cura', 'com treino e milho assado.'], ['A bola bateu na trave,', 'a sorte bateu na porta;', 'amanhã tem outra feira,', 'quem levanta é o que importa.'], ['Caiu do burro e do sonho,', 'mas não caiu da memória:', 'cabeçudo que se preza', 'volta pra mudar a história.']],
    e: [['Nem pra lá e nem pra cá,', 'ninguém levou a melhor:', 'dividiram a poeira', 'e enxugaram o suor.']],
    k: [['A testa beijou o chão,', 'contou estrela e planeta;', 'quem apanha dessa forma', 'só levanta com muleta.']],
  };
  Telas.resultado = (arg) => {
    const { m, id, c, ap, rec, p, gols, online } = arg, r = m.result, eu = online ? online.lado : 0, v = r.vencedor, ganhou = v === eu, tipo = r.motivo === 'nocaute' && ganhou ? 'k' : v < 0 ? 'e' : ganhou || ap.local ? 'v' : 'd';
    const soBola = m.players.every((q) => q.semPoder || !PJ.CHAR[q.char].poder), [a, b] = m.players, dono = v < 0 ? a : m.players[v], st = m.stats, linha = (t, k) => h('tr', null, h('td', null, st[0][k]), h('th', { scope: 'row' }, t), h('td', null, st[1][k]));
    if (!soBola) arg.verso = arg.verso || VERSOS[tipo][Math.floor(Math.random() * VERSOS[tipo].length)]; // cordel é coisa do folclore
    const de = (i) => (online ? online.nomes[i] : ap.local ? `Jogador ${i + 1}` : i === 0 ? 'Você' : PJ.nomeDe(m.players[1].char, m.players[1].enc)), acoes = [];
    const segue = () => PJ.App.joga(id, c), painel = () => vai('modo', { id }, { troca: true }), foi = (q, i) => { const T = timeDe(q.char); return h('div' + (v === i ? '.venceu' : v < 0 ? '' : '.perdeu'), null, A.cabeca(q.char, 200, { enc: q.enc, itens: q.itens, vira: i === 1, expr: v === i ? 'grito' : v < 0 ? 'normal' : 'dor' }), h('b', null, T ? T.nome : de(i)), T ? h('span', null, i === 0 || online || ap.local ? `${de(i)}, com ${PJ.CHAR[q.char].curto}` : PJ.CHAR[q.char].curto) : null); };
    if (online) acoes.push(...online.acoes);
    else if (ap.fim && ap.continua && !arg.pago) {
      acoes.push(bt([`Continuar por ${ap.continua} contos`], () => { if (!S.paga(ap.continua)) { som('nega'); avisa(`Faltam ${num(ap.continua - S.d.contos)} contos`); return; } delete c.caiu; S.d.corridas[id] = c; S.grava(); segue(); }, S.d.contos >= ap.continua ? 'amarelo' : 'papel', { 'data-foco': S.d.contos >= ap.continua }), bt('Encerrar', () => { delete S.d.corridas[id]; S.grava(); painel(); }, 'papel'));
    } else if (ap.fim && ap.denovo) {
      acoes.push(bt(ap.local || id === 'amistoso' || id === 'raiz' ? 'Revanche' : 'De novo', () => { if (id === 'briga' || id === 'sobrevive') { const n = M[id].nova(c.char); S.d.corridas[id] = n; S.grava(); PJ.App.joga(id, n); } else segue(); }, 'amarelo', { 'data-foco': true }));
      if (id === 'raiz') acoes.push(bt('Outro rival', () => { M.raiz.sorteia(c); S.lembra(c); segue(); }, 'tinta')); acoes.push(bt(id === 'raiz' ? 'Mudar os times' : 'Mudar o jogo', painel, 'papel'));
    } else if (ap.fim) acoes.push(bt('Continuar', painel, 'amarelo', { 'data-foco': true }));
    else acoes.push(bt(ganhou ? 'Próximo jogo' : 'Tentar de novo', segue, 'amarelo', { 'data-foco': true }), bt({ taca: 'Ver a chave e o time', arcade: 'Ver a estrada', torneio: 'Ver a chave', copa: 'Ver a Copa', liga: 'Ver a tabela', noites: 'Ver as noites', encanto: 'Ver as provas' }[id] || 'Detalhes', painel, 'papel'));
    if (gols && gols.length) acoes.push(bt(gols.length === 1 ? 'Ver o gol' : `Ver os ${gols.length} gols`, () => PJ.App.verGols(gols, arg), 'papel', { 'data-k': 'gols' })); if (!online) acoes.push(bt('Início', () => vai('inicio', null, { limpa: true }), 'papel'));

    const fecho = rec && rec.linhas.length ? h('div.folha.recibo', null, h('h2', null, 'Seus contos'), h('dl', null, rec.linhas.map((l) => [h('dt', null, l.txt), h('dd', null, '+' + num(l.v))]), rec.feitos.map((f) => [h('dt', null, `Façanha: ${f.nome}`), h('dd', null, '+' + num(f.premio))])), h('p.total', null, h('span', null, 'Total'), contos(rec.total + rec.feitos.reduce((x, f) => x + f.premio, 0), 30))) : null;
    const novos = (rec ? rec.soltos : []).concat(ap.despertou ? [ap.despertou] : []);
    return h('section.tela.t-resultado', { 'data-campo': m.arena && m.arena.id, 'data-quem': dono.char }, h('div.podio', null, h('h1', null, ap.titulo), ap.texto ? h('p.sub', null, ap.texto) : null, ap.taca ? A.taca(110) : null,
      h('div.placarzao', { role: 'group', 'aria-label': `${de(0)} ${m.score[0]}, ${de(1)} ${m.score[1]}` }, foi(a, 0), h('div.gols', null, h('strong', null, m.surv ? m.surv.derrubados : m.score[0]), m.surv ? null : [h('i', { 'aria-hidden': 'true' }), h('strong', null, m.score[1])]), foi(b, 1))),
      novos.length ? h('div.novos', null, novos.map((x) => h('div.folha', cor(x), A.cabeca(x, 120, { enc: x === ap.despertou, expr: 'grito' }), h('div', null, h('h2', null, PJ.nomeDe(x, x === ap.despertou)), h('p', null, x === ap.despertou ? 'Despertou. A versão encantada já pode jogar.' : 'Entrou para o seu elenco.'))))) : null,
      h('div.linha.acoes', null, acoes), arg.verso ? h('p.verso', null, arg.verso.map((x, i) => [x, i < 3 ? h('br') : null])) : null, h('div.duas-folhas', null, fecho, h('div.folha', null, h('h2', null, 'No jogo'), h('table.dados', null, h('tbody', null, soBola ? linha('Chutes', 'chutes') : [linha('Poderes usados', 'poderes'), linha('Contra-ataques', 'contras')], linha('Gols de cabeça', 'golsCabeca'), linha('Pulos', 'pulos'), linha('Arranques', 'arranques'))), m.maiorRali > 1 && !soBola ? h('p.miudo', null, `Maior troca de rebates: ${m.maiorRali}.`) : null)));
  };

  /* `cor` recebe também a cor de papel, como o online ainda manda */
  PJ.Telas = { previa, VERSOS, segmento, cartaRival, meuBoneco, campoDe, cor: (c) => (PJ.CHAR[c] || PJ.TIME[c] ? cor(c) : null) };
})(globalThis.PJ);
