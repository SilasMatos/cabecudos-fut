/* ============================================================================
 * Telas: início, varal de modos, corrida (chave, tabela, noites…), elenco,
 * barraca, façanhas, ajustes e resultado.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { h, bt, topo, vai, refaz, num, contos, icone, tecla, fecha, escolheChar, pergunta, Telas, som, avisa } = PJ.UI, A = PJ.MenuArt, S = PJ.Save, M = PJ.Modos, U = M.util;
  const papel = (c, o) => Object.assign({ '--papel-c': c, '--bloco-c': A.blocoDe(c) }, o), cor = (c) => ({ style: papel(c) });
  const nome = (t) => PJ.nomeDe(t.c, t.e);

  /* ----------------------------------------------------------------- início --- */
  Telas.inicio = () => {
    const eu = S.d.ultimo.char, outros = PJ.CHARS.filter((c) => c.id !== eu), rival = outros[Math.floor(Math.random() * outros.length)].id, novato = !S.d.vistos.treino && S.d.est.jogos < 3;
    return h('section.tela.inicio', null,
      h('div.bandeiras', { 'aria-hidden': 'true' }),
      h('h1.logo', { 'aria-label': 'Peleja dos Cabeçudos' }, A.letreiro('Peleja dos', 92, { cor: '#FFF1C2' }), A.letreiro('Cabeçudos', 170, { cor: '#D8362F' })),
      h('div.duelo', { 'aria-hidden': 'true' }, h('div.lado.esq', null, A.cabeca(eu, 380, { enc: S.vaiEncantado(eu), itens: S.itensDe(eu) })), h('div.lado.dir', null, A.cabeca(rival, 380, { vira: true })), h('div.voo', null, h('div.sobe', null, A.bola(64)))),
      h('nav.menu', { 'aria-label': 'Menu principal' },
        bt('Jogar', () => vai('modos'), 'amarelo', { 'data-foco': true, cls: 'enorme' }),
        novato ? bt('Primeira vez? Faça o treino', () => vai('modo', { id: 'treino' }), 'papel', { cls: 'larga' }) : null,
        h('div.miudos', null, bt('Dois jogadores', () => vai('modo', { id: 'dois' })), bt('Online', () => vai('online')), bt('Elenco', () => vai('elenco')), bt('Barraca', () => vai('barraca')), bt('Façanhas', () => vai('facanhas')), bt('Ajustes', () => vai('ajustes')))),
      h('button.saldo.solto', { type: 'button', 'aria-label': `${num(S.d.contos)} contos. Abrir a barraca`, onclick: () => { som('clique'); vai('barraca'); } }, contos(S.d.contos)));
  };

  /* ------------------------------------------------------------------ varal --- */
  Telas.modos = () => {
    const corda = h('div.corda', { 'data-rola': true, role: 'group', 'aria-label': 'Modos de jogo' }, M.ordem.map((id, i) => {
      const m = M[id], c = S.d.corridas[id]; return h('button.folheto', { type: 'button', 'data-k': id, 'data-foco': i === 0, style: papel(m.cor, { '--gira': [-1.2, 0.8, -0.6, 1.3, -0.9][i % 5] + 'deg' }), onclick: () => { som('clique'); vai('modo', { id }); } },
        h('span.pregador', { 'aria-hidden': 'true' }), h('strong', null, m.nome), A.capa(id, 212), h('span.txt', null, m.txt), h('span.selo', null, m.estado(c)));
    }));
    const passa = (d) => corda.scrollBy({ left: d * corda.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const setas = h('div.setas', null, bt(icone('ant'), () => passa(-1), 'quad', { 'aria-label': 'Modos anteriores' }), bt(icone('prox'), () => passa(1), 'quad', { 'aria-label': 'Próximos modos' }));
    return h('section.tela.t-modos', null, topo('Escolha a peleja'), h('div.varal', null, corda), setas);
  };

  /* --------------------------------------------------------- partes de modo --- */
  function cartaRival(p) {
    const t = p.rival, C = PJ.CHAR[t.c], d = PJ.Abilities.defs[C.poder], ar = PJ.ARENA[p.cfg.arena];
    return h('section.rival', cor(C.papel), h('div.cara', null, A.cabeca(t.c, p.chefe ? 190 : 156, { enc: t.e, vira: true })), h('div.quem', null, h('p.fase', null, p.titulo), h('h2', null, nome(t)), p.nota ? h('p.nota', null, p.nota) : null,
      h('p', null, h('b', null, `${d.nome}. `), d.desc), h('p', null, h('b', null, 'Para rebater: '), d.dica), h('p.miudo', null, `${ar.nome}. ${ar.nota}`), p.perigos ? h('p.miudo', null, `Perigos: ${Array.from(new Set(p.perigos)).map((x) => PJ.Hazards.NOMES[x].toLowerCase()).join(' e ')}.`) : null));
  }
  const meuBoneco = (char, trocar, rot) => h('div.eu', cor(PJ.CHAR[char].papel), A.cabeca(char, 76, { enc: S.vaiEncantado(char), itens: S.itensDe(char) }), h('div', null, h('span.miudo', null, rot || 'Seu cabeçudo'), h('b', null, PJ.nomeDe(char, S.vaiEncantado(char))), trocar ? h('button.link', { type: 'button', 'data-k': 'troca' + (rot || ''), onclick: trocar }, 'Trocar') : h('span.miudo', null, 'Fixo até o fim')));

  function segmento(rotulo, ops, valor, muda) {
    return h('div.campo', { role: 'group', 'aria-label': rotulo }, h('span.rot', null, rotulo), h('div.seg', null, ops.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': v === valor ? 'true' : 'false', 'data-k': rotulo + v, onclick: () => { som('clique'); muda(v); } }, t))));
  }
  const time = (c, i, extra) => { const t = c.times[i]; return h('span.time' + (t.eu ? '.eu-mesmo' : ''), null, A.cabeca(t.c, 34, { enc: t.eu ? S.vaiEncantado(t.c) : t.e }), h('span', null, t.eu ? 'Você' : PJ.nomeDe(t.c, 0, true) + (t.e ? ' ✶' : '')), extra); };

  function chave(c) {
    const n0 = c.chave[0].length, cols = []; let k = 0;
    for (let n = n0; n >= 1; n /= 2, k++) {
      const r = c.chave[k]; cols.push(h('div.rodada', null, h('h3', null, U.FASES[n]), Array.from({ length: n }, (_, i) => { const j = r && r[i]; return h('div.jogo' + (j && (c.times[j.a].eu || c.times[j.b].eu) ? '.meu' : ''), null, j ? [time(c, j.a, h('b', null, j.p ? j.p[0] : '')), time(c, j.b, h('b', null, j.p ? j.p[1] : ''))] : [h('span.time.vago', null, 'a definir'), h('span.time.vago', null, 'a definir')]); })));
    }
    return h('div.chave', { 'data-rola': true, tabindex: 0, role: 'group', 'aria-label': 'Chave do torneio' }, cols);
  }
  function tabela(c, ids, o) {
    o = o || {}; const l = U.ordena(ids, c.tab);
    return h('table.tab', null, o.titulo ? h('caption', null, o.titulo) : null, h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, 'Time'), h('th', { scope: 'col', title: 'Pontos' }, 'P'), h('th', { scope: 'col', title: 'Jogos' }, 'J'), o.cheia ? ['V', 'E', 'D'].map((x) => h('th.op', { scope: 'col' }, x)) : null, h('th', { scope: 'col', title: 'Saldo de gols' }, 'SG'))),
      h('tbody', null, l.map((i, p) => { const t = c.tab[i], z = o.zona ? o.zona(p) : ''; return h('tr' + (c.times[i].eu ? '.meu' : '') + (z ? '.' + z : ''), null, h('td.pos', null, p + 1), h('td', null, time(c, i)), h('td', null, h('b', null, t.p)), h('td', null, t.j), o.cheia ? [t.v, t.e, t.d].map((x) => h('td.op', null, x)) : null, h('td', null, (t.gp - t.gc > 0 ? '+' : '') + (t.gp - t.gc))); })));
  }

  const campoDe = (c, muda) => h('div.campo', { role: 'group', 'aria-label': 'Campo' }, h('span.rot', null, 'Campo'), h('div.campos', null, PJ.ARENAS.map((a) => h('button', { type: 'button', 'aria-pressed': a.id === c.arena ? 'true' : 'false', 'data-k': 'ar' + a.id, onclick: () => { som('clique'); muda(a.id); } }, A.campo(a.id, 132), h('span', null, a.nome)))), h('p.miudo', null, PJ.ARENA[c.arena].nota));

  /* ----------------------------------------------------------- tela do modo --- */
  const PAGA = { torneio: 1, copa: 1, liga: 1 }; // corridas que começam e terminam de propósito
  Telas.modo = (arg) => {
    const id = arg.id, m = M[id]; if (!m || !m.nova) return Telas.modos();
    const salva = S.d.corridas[id], c = arg.c || salva || (PAGA[id] ? null : m.nova(S.d.ultimo.char, S.d.vistos['cfg-' + id] || null)); arg.c = c;
    const guarda = () => { S.d.corridas[id] = c; S.grava(); };
    const joga = () => { if (id === 'amistoso' || id === 'dois') { S.d.vistos['cfg-' + id] = { rival: c.rival, arena: c.arena, nivel: c.nivel, regra: c.regra }; if (id === 'dois') S.d.vistos.dois1 = c.char; } else guarda(); S.d.ultimo.char = id === 'dois' ? S.d.ultimo.char : c.char; S.grava(); PJ.App.joga(id, c); };
    const troca = async () => { const x = await escolheChar('Quem vai jogar?', { valor: c.char }); if (!x) return; if (id === 'briga' || id === 'sobrevive') arg.c = m.nova(x); else { c.char = x; if (salva) guarda(); } S.d.ultimo.char = x; if (salva && (id === 'briga' || id === 'sobrevive')) delete S.d.corridas[id]; S.grava(); refaz(); };
    const corpo = [];

    if (PAGA[id] && !c) { // ainda não começou
      const char = arg.char || S.d.ultimo.char, custo = m.entrada || 0, serie = id === 'liga' ? S.d.liga : null;
      const comeca = () => { if (custo && !S.paga(custo)) { som('nega'); avisa(`Faltam ${num(custo - S.d.contos)} contos para a inscrição`, null, 'Jogue Arcade ou Amistoso para juntar.'); return; } S.d.ultimo.char = char; arg.c = m.nova(char); S.d.corridas[id] = arg.c; S.grava(); refaz(); };
      corpo.push(h('div.folha', null, h('h2', null, id === 'liga' ? `Temporada ${serie.temporada}, Série ${M.liga.SERIES[serie.serie]}` : 'Inscrição'), h('p', null, 'O personagem escolhido joga a competição inteira.'), meuBoneco(char, async () => { const x = await escolheChar('Quem vai jogar?', { valor: char }); if (x) { arg.char = x; refaz(); } }),
        h('div.linha', null, bt(custo ? [`Entrar por ${custo} contos`] : 'Começar a temporada', comeca, 'amarelo', { 'data-foco': true, 'data-k': 'ir' }))));
      if (serie && serie.hist.length) corpo.push(h('div.folha', null, h('h2', null, 'Temporadas passadas'), h('ul.lista', null, serie.hist.slice(0, 6).map((x) => h('li', null, `${x.t}ª: ${x.pos}º na Série ${M.liga.SERIES[x.s]}, ${x.p} pontos com ${PJ.nomeDe(x.c)}`)))));
    } else if (id === 'amistoso' || id === 'dois') {
      const dois = id === 'dois', rv = async () => { const x = await escolheChar(dois ? 'Jogador 2' : 'Contra quem?', { valor: c.rival, todos: !dois }); if (x) { c.rival = x; refaz(); } }, muda = (k) => (v) => { c[k] = v; if (k === 'nivel') S.d.ajustes.nivel = v; refaz(); };
      if (dois) { if (!S.tem(c.rival)) c.rival = 'saci'; if (S.d.vistos.dois1 && !arg.ja && S.tem(S.d.vistos.dois1)) c.char = S.d.vistos.dois1; arg.ja = true; }
      corpo.push(h('div.folha.monta', null, h('div.versus', null, meuBoneco(c.char, async () => { const x = await escolheChar(dois ? 'Jogador 1' : 'Quem vai jogar?', { valor: c.char }); if (x) { c.char = x; refaz(); } }, dois ? 'Jogador 1' : null), h('span.x', { 'aria-hidden': 'true' }, 'x'), meuBoneco(c.rival, rv, dois ? 'Jogador 2' : 'Rival')),
        dois ? null : segmento('Dureza', PJ.NIVEIS.map((n) => [n.id, n.nome]), c.nivel, muda('nivel')), segmento('Regra', [['normal', 'Só gol'], ['briga', 'Briga']], c.regra, muda('regra')), campoDe(c, muda('arena')), dois ? comandosDois() : null,
        h('div.linha', null, bt('Entrar em campo', joga, 'amarelo', { 'data-foco': true, 'data-k': 'ir' }))));
    } else if (id === 'treino') {
      corpo.push(h('div.folha', null, h('h2', null, 'O que você vai aprender'), h('ol.licoes', null, ['Andar e pular', 'Chutar', 'Rasteiro e cobertura', 'Cabecear', 'Arranque', 'Usar o poder', 'Rebater o poder do rival', 'Fazer um gol'].map((x) => h('li', null, x))), meuBoneco(c.char, troca), h('div.linha', null, bt('Começar o treino', joga, 'amarelo', { 'data-foco': true, 'data-k': 'ir' }))));
    } else {
      const p = m.proxima(c), pronto = id === 'encanto' && S.encantado(c.char);
      if (pronto) corpo.push(h('div.folha', null, h('h2', null, `${PJ.nomeDe(c.char, 1)} já despertou`), h('p', null, 'Escolha outro personagem para fazer as provas.'), meuBoneco(c.char, troca)));
      else corpo.push(cartaRival(p), h('div.linha.acao', null, bt(id === 'arcade' && c.etapa ? 'Seguir viagem' : 'Entrar em campo', joga, 'amarelo', { 'data-foco': true, 'data-k': 'ir', cls: 'enorme' }), meuBoneco(c.char, PAGA[id] ? null : troca)));

      if (id === 'arcade') { const l = m.lista(c); corpo.push(h('div.folha', null, h('h2', null, c.volta > 1 ? `Estrada, ${c.volta}ª volta` : 'Estrada'), h('ol.estrada', null, l.map((x, i) => h('li' + (i < c.etapa ? '.foi' : i === c.etapa ? '.agora' : ''), null, i <= c.etapa ? A.cabeca(x, 64, { enc: c.volta > 1 }) : A.sombra(x, 64, '#17110E'), h('span', null, i < c.etapa ? 'Vencido' : i === c.etapa ? 'Agora' : `${i + 1}ª`)))))); }
      if (id === 'torneio' || (id === 'copa' && c.chave)) corpo.push(h('div.folha', null, h('h2', null, 'Chave'), chave(c)));
      if (id === 'copa') corpo.push(h(c.chave ? 'details.folha' : 'div.folha', null, h(c.chave ? 'summary' : 'h2', null, 'Grupos'), h('div.grupos', null, c.grupos.map((g, i) => tabela(c, g, { titulo: `Grupo ${'ABCD'[i]}`, zona: (q) => (q < 2 ? 'sobe' : '') })))));
      if (id === 'liga') corpo.push(h('div.folha', null, h('h2', null, `Série ${m.SERIES[c.serie]}, temporada ${c.temporada}`), tabela(c, c.times.map((_, i) => i), { cheia: true, zona: (q) => (q < 2 && c.serie > 0 ? 'sobe' : q > 5 && c.serie < 3 ? 'cai' : '') }), h('p.miudo', null, `${c.serie > 0 ? 'Faixa verde sobe. ' : ''}${c.serie < 3 ? 'Faixa vermelha cai.' : ''}`),
        c.ult.length ? [h('h3', null, `Resultados da ${c.rodada}ª rodada`), h('ul.placares', null, c.ult.map(([a, b, x, y]) => h('li', null, time(c, a), h('b', null, `${x} x ${y}`), time(c, b))))] : null));
      if (id === 'noites') corpo.push(h('div.folha', null, h('h2', null, 'As nove noites'), h('div.noites', null, m.NOITES.map((N, i) => { const ok = i <= S.conta('maxNoites'); return h('button.noite', { type: 'button', disabled: !ok, 'aria-pressed': i === c.noite ? 'true' : 'false', 'data-k': 'n' + i, onclick: () => { som('clique'); c.noite = i; refaz(); } }, ok ? A.cabeca(N.c, N.chefe ? 78 : 62, { enc: N.e }) : A.sombra(N.c, 62, '#4B3A5E'), h('b', null, `${i + 1}ª`), h('span', null, ok ? N.nome : 'Trancada')); }))));
      if (id === 'encanto') corpo.push(h('div.folha', null, h('h2', null, `Provas ${PJ.CHAR[c.char].de} ${PJ.CHAR[c.char].nome}`), h('ol.provas', null, m.PROVAS.map((p2, i) => { const f = S.d.enc[c.char] || 0; return h('li' + (i < f ? '.foi' : i === f ? '.agora' : ''), null, h('b', null, p2.nome), h('span', null, p2.txt), h('em', null, i < f ? 'Vencida' : i === f ? 'Agora' : 'Depois')); }))));
      if (id === 'sobrevive') corpo.push(h('div.folha', null, h('h2', null, 'Seu fôlego'), h('p', null, `${PJ.CHAR[c.char].nome} aguenta ${3 + Math.floor(PJ.sumStats(c.char, S.d.treino[c.char], S.itensDe(c.char), S.vaiEncantado(c.char)).survival / 2)} gols. ${m.estado()}.`)));
      if (id === 'briga') corpo.push(h('div.folha', null, h('h2', null, 'Sequência'), h('p', null, c.seq ? `${c.seq} ${c.seq === 1 ? 'vitória' : 'vitórias seguidas'}. A próxima paga ${Math.round(12 * c.seq)}% a mais.` : 'Ainda no zero.', S.conta('maxBriga') ? ` Recorde: ${S.conta('maxBriga')}.` : '')));
    }

    const desiste = PAGA[id] && c ? h('button.link', { type: 'button', onclick: async () => { if (await pergunta('Largar a competição?', 'A corrida atual some e a inscrição não volta.', 'Largar')) { delete S.d.corridas[id]; S.grava(); arg.c = null; refaz(); } } }, 'Largar a competição') : null;
    return h('section.tela.t-modo', { style: { '--fundo': m.cor } }, topo(m.nome), h('div.duas', null, h('aside.capa', null, A.capa(id, 300), h('p', null, m.txt), m.regras && m.regras.length ? h('ul.regras', null, m.regras.map((r) => h('li', null, r))) : null, desiste), h('div.corpo', null, corpo)));
  };

  function comandosDois() {
    const t = (q) => { const mp = PJ.Input.mapa(q), n = PJ.Input.nomeTecla; return h('dl.teclas', null, PJ.Input.ACOES.map(({ b, nome: nm }) => [h('dt', null, nm), h('dd', null, h('kbd', null, tecla(n(mp[b][0]))))])); };
    return h('div.versus.so-teclado', null, h('div', null, h('h3', null, 'Jogador 1'), t('a')), h('div', null, h('h3', null, 'Jogador 2'), t('b')));
  }

  /* ----------------------------------------------------------------- elenco --- */
  const barra = (s, v, base) => h('div.atrib', null, h('span', null, s.nome), h('div.barra', { 'aria-hidden': 'true' }, h('i.base', { style: { width: (Math.min(v, base) / PJ.STAT_MAX) * 100 + '%' } }), v > base ? h('i.mais', { style: { width: ((v - base) / PJ.STAT_MAX) * 100 + '%' } }) : null), h('b', null, v));
  Telas.elenco = (arg) => {
    const id = arg.id || S.d.ultimo.char; arg.id = id; const C = PJ.CHAR[id], d = PJ.Abilities.defs[C.poder], tem = S.tem(id), enc = S.vaiEncantado(id), pg = S.progresso(id), st = PJ.sumStats(id, S.d.treino[id], S.itensDe(id), enc), bs = PJ.baseStats(id);
    const cv = h('canvas.boneco', { role: 'img', 'aria-label': C.nome }), b = new A.Boneco(cv, 230, 230); b.poe({ char: id, enc, itens: S.itensDe(id) }); let t = 1.4, parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!parado) PJ.UI.anima((dt) => { t -= dt; if (t < 0) { b.chuta(); t = 2.6; } b.quadro(dt); });
    cv.addEventListener('click', () => { b.chuta(); if (parado) b.quadro(0.1); });
    const compra = () => { if (S.compraChar(id)) { som('conquista'); avisa(`${C.nome} entrou para o elenco`, A.cabeca(id, 56)); PJ.App.confere(); refaz(); } else { som('nega'); avisa(`Faltam ${num(C.preco - S.d.contos)} contos`); } };
    const det = h('div.detalhe', cor(C.papel), h('div.figura', null, cv, tem ? null : h('span.tranca', null, icone('cadeado', 30), 'Trancado')), h('div.ficha-texto', null, h('h2', null, PJ.nomeDe(id, enc)), h('p.verso', null, C.verso.map((v, i) => [v, i < 5 ? h('br') : null])),
      h('p', null, h('b', null, `${d.nome} `), h('span.etiqueta', null, d.cat), h('br'), d.desc), h('div.atribs', null, PJ.STATS.map((s) => barra(s, st[s.id], bs[s.id]))),
      tem ? h('div.linha', null, id === S.d.ultimo.char ? h('span.usando', null, 'É o seu cabeçudo') : bt('Jogar com este', () => { S.d.ultimo.char = id; S.grava(); refaz(); }, 'amarelo', { 'data-k': 'usar' }), bt('Treinar', () => vai('barraca', { char: id }), 'papel'), S.encantado(id) ? h('button.bt.papel', { type: 'button', 'aria-pressed': enc ? 'true' : 'false', 'data-k': 'enc', onclick: () => { som('clique'); S.d.usaEnc[id] = !enc; S.grava(); refaz(); } }, enc ? 'Usar o comum' : 'Usar o encantado') : bt('Despertar', () => { const c = M.encanto.nova(id); S.d.corridas.encanto = c; S.grava(); vai('modo', { id: 'encanto' }); }, 'papel'))
        : h('div', null, h('p', null, h('b', null, 'Para ganhar: '), `${pg.txt} (${pg.v} de ${pg.n}).`), h('div.linha', null, bt(`Comprar por ${num(C.preco)} contos`, compra, S.d.contos >= C.preco ? 'amarelo' : 'papel', { 'data-k': 'compra' })))));
    const grade = h('div.grade', { role: 'group', 'aria-label': 'Personagens' }, PJ.CHARS.map((c) => { const ok = S.tem(c.id); return h('button.ficha' + (ok ? '' : '.fechada'), { type: 'button', style: papel(c.papel), 'aria-pressed': c.id === id ? 'true' : 'false', 'data-k': c.id, 'data-foco': c.id === id, 'aria-label': c.nome + (ok ? '' : ', trancado'), onclick: () => { som('clique'); arg.id = c.id; refaz(); } }, ok ? A.cabeca(c.id, 88, { enc: S.vaiEncantado(c.id), itens: S.itensDe(c.id) }) : A.sombra(c.id, 88, '#17110E'), h('span', null, c.nome.length > 12 ? [h('span.longo', null, c.nome), h('span.curto', null, c.curto)] : c.nome)); }));
    return h('section.tela.t-elenco', { style: { '--fundo': C.papel } }, topo('Elenco'), h('div.lados', null, grade, det));
  };

  /* ---------------------------------------------------------------- barraca --- */
  Telas.barraca = (arg) => {
    const aba = arg.aba || 'treino', char = arg.char && S.tem(arg.char) ? arg.char : S.d.ultimo.char; arg.aba = aba; arg.char = char;
    const abas = h('div.abas', { role: 'tablist' }, [['treino', 'Treino'], ['itens', 'Equipamento'], ['pets', 'Mascotes']].map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': k === aba ? 'true' : 'false', 'data-k': 'aba' + k, 'data-foco': k === aba, onclick: () => { som('clique'); arg.aba = k; refaz(); } }, t)));
    const falta = (n) => { som('nega'); avisa(`Faltam ${num(n - S.d.contos)} contos`); }, feito = () => { som('compra'); PJ.App.confere(); refaz(); };
    const quem = meuBoneco(char, async () => { const x = await escolheChar('De quem é a compra?', { valor: char }); if (x) { arg.char = x; refaz(); } }, aba === 'treino' ? 'Treinando' : 'Vestindo'); let corpo;
    if (aba === 'treino') {
      const bs = PJ.baseStats(char), st = PJ.sumStats(char, S.d.treino[char], S.itensDe(char), S.vaiEncantado(char));
      corpo = [quem, h('div.treinos', null, PJ.STATS.map((s) => { const c = S.custoTreino(char, s.id), n = S.nivelTreino(char, s.id); return h('div.treino', null, h('div', null, barra(s, st[s.id], bs[s.id]), h('p.miudo', null, `${s.desc} Treino\u00a0${n}\u00a0de\u00a05.`)), c == null ? h('span.usando', null, 'No máximo') : h('button.bt.preco' + (S.d.contos >= c ? '.amarelo' : '.papel'), { type: 'button', 'data-k': 't' + s.id, 'aria-label': `Treinar ${s.nome} por ${c} contos`, onclick: () => (S.treina(char, s.id) ? feito() : falta(c)) }, '+1 ', contos(c, 22))); }))];
    } else if (aba === 'itens') {
      const veste = S.itensDe(char);
      corpo = [quem, PJ.SLOTS.map((sl) => h('section', null, h('h2', null, sl.nome), h('div.prateleira', null, PJ.ITEMS.filter((i) => i.slot === sl.id).map((i) => { const meu = S.d.itens[i.id], on = veste.includes(i.id); return h('div.produto' + (on ? '.on' : ''), null, A.item(i.id, 92), h('b', null, i.nome), h('span.miudo', null, PJ.itemTexto(i)), meu ? h('button.bt.' + (on ? 'papel' : 'tinta'), { type: 'button', 'data-k': 'i' + i.id, onclick: () => { som('clique'); S.veste(char, i.id); refaz(); } }, on ? 'Tirar' : 'Vestir') : h('button.bt.preco' + (S.d.contos >= i.preco ? '.amarelo' : '.papel'), { type: 'button', 'data-k': 'i' + i.id, 'aria-label': `Comprar ${i.nome} por ${i.preco} contos`, onclick: () => { if (S.compraItem(i.id)) { S.veste(char, i.id); feito(); } else falta(i.preco); } }, contos(i.preco, 22))); }))))];
    } else {
      corpo = [h('p', null, 'Um mascote por peleja. Ele entra em campo com qualquer personagem.'), h('div.prateleira.larga', null, PJ.PETS.map((p) => {
        const n = S.d.pets[p.id] || 0, on = S.d.pet === p.id, ev = n && n < 3 ? PJ.PET_EVOLUI[n - 1] : 0;
        return h('div.produto' + (on ? '.on' : ''), null, A.pet(p.id, Math.max(0, n - 1), 120), h('b', null, p.nome), h('span.etiqueta', null, p.cat[0].toUpperCase() + p.cat.slice(1)), h('span.miudo', null, p.desc), n ? h('span.estagio', { 'aria-label': `Estágio ${n} de 3` }, [1, 2, 3].map((k) => h('i' + (k <= n ? '.on' : '')))) : null,
          n ? h('button.bt.' + (on ? 'papel' : 'tinta'), { type: 'button', 'data-k': 'p' + p.id, 'aria-pressed': on ? 'true' : 'false', onclick: () => { som('clique'); S.levaPet(p.id); refaz(); } }, on ? 'Deixar em casa' : 'Levar') : h('button.bt.preco' + (S.d.contos >= p.preco ? '.amarelo' : '.papel'), { type: 'button', 'data-k': 'p' + p.id, 'aria-label': `Comprar ${p.nome} por ${p.preco} contos`, onclick: () => (S.compraPet(p.id) ? feito() : falta(p.preco)) }, contos(p.preco, 22)),
          ev ? h('button.bt.preco' + (S.d.contos >= ev ? '.amarelo' : '.papel'), { type: 'button', 'data-k': 'e' + p.id, 'aria-label': `Evoluir ${p.nome} por ${ev} contos`, onclick: () => (S.evoluiPet(p.id) ? feito() : falta(ev)) }, 'Evoluir ', contos(ev, 22)) : null);
      }))];
    }
    return h('section.tela.t-barraca', null, topo('Barraca'), abas, h('div.folha.balcao', { role: 'tabpanel' }, corpo));
  };

  /* --------------------------------------------------------------- façanhas --- */
  Telas.facanhas = () => {
    const D = S.d, e = D.est, n = Object.keys(D.feitas).length, on = S.temporada(), dv = S.divisao(on.pontos), dado = (v, t) => h('div', null, h('b', null, v), h('span', null, t));
    return h('section.tela.t-facanhas', null, topo('Façanhas'), h('div.folha.numeros', null, dado(num(e.jogos), 'pelejas'), dado(num(e.v), 'vitórias'), dado(num(e.gols), 'gols'), dado(num(D.cont.contras || 0), 'contra-ataques'), dado(D.cont.maxSobreviveu || 0, 'na Sobrevivência'), dado(`Série ${M.liga.SERIES[D.liga.serie]}`, 'na Liga'), dado(dv.nome, `online, ${on.pontos} pontos`)),
      h('h2.fora', null, `${n} de ${PJ.FEITOS.length} feitas`), h('ul.feitos', null, PJ.FEITOS.map((f) => { const ok = D.feitas[f.id], v = Math.min(f.n, D.cont[f.k] || 0); return h('li' + (ok ? '.ok' : ''), null, h('div', null, h('b', null, f.nome), h('span', null, f.txt)), ok ? h('span.carimbo', null, 'Feita') : h('span.vai', null, f.n > 1 ? h('span.miudo', null, `${v} de ${f.n}`) : null, contos(f.premio, 20))); })));
  };

  /* ---------------------------------------------------------------- ajustes --- */
  Telas.ajustes = () => {
    const J = S.d.ajustes, volume = (k, t) => h('label.campo.faixa', null, h('span.rot', null, t), h('input', { type: 'range', min: 0, max: 100, value: Math.round(J[k] * 100), 'data-k': k, oninput: (e) => { J[k] = e.target.value / 100; PJ.Audio.acorda(); PJ.Audio.volumes(J.musica, J.efeitos); S.grava(); }, onchange: () => som('cabeca') }));
    const muda = (k) => (v) => { J[k] = v; S.grava(); PJ.App.aplicaAjustes(); refaz(); };
    const grupo = (q, titulo) => { const mp = PJ.Input.mapa(q); return h('div', null, h('h3', null, titulo), h('div.remapa', null, PJ.Input.ACOES.map(({ b, nome: n }) => h('div', null, h('span', null, n), h('button.tecla', { type: 'button', 'data-k': q + b, 'aria-label': `${n}: ${PJ.Input.nomeTecla(mp[b][0])}. Trocar tecla`, onclick: (e) => { const el = e.currentTarget; el.textContent = 'Aperte…'; el.classList.add('ouve'); PJ.Input.escuta((c) => { if (c !== 'Escape') { const m = (J.teclas[q] = J.teclas[q] || {}); for (const k in m) if (m[k] === c) delete m[k]; m[b] = c; PJ.Input.usaMapas(J.teclas); S.grava(); } refaz(); }); } }, tecla(PJ.Input.nomeTecla(mp[b][0]))))))); };
    const tela = document.fullscreenEnabled ? bt(document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia', () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).then(() => refaz()).catch(() => avisa('O navegador não deixou')); }, 'papel') : null;
    return h('section.tela.t-ajustes', null, topo('Ajustes', { semContos: true }), h('div.colunas', null,
      h('div.folha', null, h('h2', null, 'Som'), volume('musica', 'Música'), volume('efeitos', 'Efeitos e torcida'), segmento('Som geral', [[false, 'Ligado'], [true, 'Mudo']], J.mudo, muda('mudo'))),
      h('div.folha', null, h('h2', null, 'Na peleja'), segmento('Repeteco dos gols', [['nunca', 'Nunca'], ['especiais', 'Só os bonitos'], ['todos', 'Todos']], J.repeteco, muda('repeteco')), segmento('Tremor da tela', [[true, 'Ligado'], [false, 'Desligado']], J.tremor, muda('tremor')), tela ? h('div.linha', null, tela) : null),
      h('div.folha.so-teclado', null, h('h2', null, 'Teclas'), h('p.miudo', null, 'Clique na tecla e aperte a nova. Direção duas vezes também dá arranque. Controle de videogame funciona direto.'), h('div.tres', null, grupo('um', 'Sozinho'), grupo('a', 'Jogador 1'), grupo('b', 'Jogador 2')), Object.keys(J.teclas).length ? h('div.linha', null, bt('Voltar às teclas de fábrica', () => { J.teclas = {}; PJ.Input.usaMapas(J.teclas); S.grava(); refaz(); }, 'papel')) : null),
      h('div.folha', null, h('h2', null, 'Progresso'), h('p', null, 'Fica guardado neste navegador.', PJ.App.nuvem ? ' Também acompanha a sua conta.' : ''), h('div.linha', null, bt('Apagar tudo', async () => { if (await pergunta('Apagar todo o progresso?', 'Contos, personagens, treinos e façanhas voltam ao zero. Não dá para desfazer.', 'Apagar tudo')) { S.zera(); PJ.App.aplicaAjustes(); PJ.UI.zeraPilha(); vai('inicio', null, { limpa: true }); } }, 'vermelho')), h('p.miudo', null, 'Letras: Londrina Solid, de Marcelo Magalhães, e Besley, de Owen Earl (licença SIL OFL).'))));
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
    arg.verso = arg.verso || VERSOS[tipo][Math.floor(Math.random() * VERSOS[tipo].length)]; const [a, b] = m.players, dono = v < 0 ? a : m.players[v], st = m.stats, linha = (t, k) => h('tr', null, h('td', null, st[0][k]), h('th', { scope: 'row' }, t), h('td', null, st[1][k]));
    const de = (i) => (online ? online.nomes[i] : ap.local ? `Jogador ${i + 1}` : i === 0 ? 'Você' : PJ.nomeDe(m.players[1].char, m.players[1].enc)), acoes = [];
    const segue = () => PJ.App.joga(id, c), painel = () => vai('modo', { id }, { troca: true });
    if (online) acoes.push(...online.acoes);
    else if (ap.fim && ap.continua && !arg.pago) {
      acoes.push(bt([`Continuar por ${ap.continua} contos`], () => { if (!S.paga(ap.continua)) { som('nega'); avisa(`Faltam ${num(ap.continua - S.d.contos)} contos`); return; } delete c.caiu; S.d.corridas[id] = c; S.grava(); segue(); }, S.d.contos >= ap.continua ? 'amarelo' : 'papel', { 'data-foco': S.d.contos >= ap.continua }), bt('Encerrar', () => { delete S.d.corridas[id]; S.grava(); painel(); }, 'papel'));
    } else if (ap.fim && ap.denovo) acoes.push(bt(ap.local || id === 'amistoso' ? 'Revanche' : 'De novo', () => { if (id === 'briga' || id === 'sobrevive') { const n = M[id].nova(c.char); S.d.corridas[id] = n; S.grava(); PJ.App.joga(id, n); } else segue(); }, 'amarelo', { 'data-foco': true }), bt('Mudar a peleja', painel, 'papel'));
    else if (ap.fim) acoes.push(bt('Continuar', painel, 'amarelo', { 'data-foco': true }));
    else acoes.push(bt(ganhou ? 'Próxima peleja' : 'Tentar de novo', segue, 'amarelo', { 'data-foco': true }), bt({ arcade: 'Ver a estrada', torneio: 'Ver a chave', copa: 'Ver a Copa', liga: 'Ver a tabela', noites: 'Ver as noites', encanto: 'Ver as provas' }[id] || 'Detalhes', painel, 'papel'));
    if (gols && gols.length) acoes.push(bt(gols.length === 1 ? 'Ver o gol' : `Ver os ${gols.length} gols`, () => PJ.App.verGols(gols, arg), 'papel', { 'data-k': 'gols' })); if (!online) acoes.push(bt('Início', () => vai('inicio', null, { limpa: true }), 'papel'));

    const fecho = rec && rec.linhas.length ? h('div.folha.recibo', null, h('h2', null, 'Seus contos'), h('dl', null, rec.linhas.map((l) => [h('dt', null, l.txt), h('dd', null, '+' + num(l.v))]), rec.feitos.map((f) => [h('dt', null, `Façanha: ${f.nome}`), h('dd', null, '+' + num(f.premio))])), h('p.total', null, h('span', null, 'Total'), contos(rec.total + rec.feitos.reduce((x, f) => x + f.premio, 0), 30))) : null;
    const novos = (rec ? rec.soltos : []).concat(ap.despertou ? [ap.despertou] : []);
    return h('section.tela.t-resultado', { style: { '--fundo': PJ.CHAR[dono.char].papel } }, h('div.podio', null, ap.taca ? h('div.taca', null, A.taca(150)) : null, h('h1', null, ap.titulo), ap.texto ? h('p.sub', null, ap.texto) : null,
      h('div.placarzao', { role: 'group', 'aria-label': `${de(0)} ${m.score[0]}, ${de(1)} ${m.score[1]}` }, h('div', null, A.cabeca(a.char, 190, { enc: a.enc, itens: a.itens, expr: v === 0 ? 'grito' : v === 1 ? 'dor' : 'normal' }), h('span', null, de(0))), h('strong', null, m.surv ? m.surv.derrubados : m.score[0]), h('i', { 'aria-hidden': 'true' }, m.surv ? '' : 'x'), h('strong', null, m.surv ? '' : m.score[1]), h('div', null, A.cabeca(b.char, 190, { enc: b.enc, itens: b.itens, vira: true, expr: v === 1 ? 'grito' : v === 0 ? 'dor' : 'normal' }), h('span', null, de(1)))),
      h('p.verso', null, arg.verso.map((x, i) => [x, i < 3 ? h('br') : null]))),
      novos.length ? h('div.novos', null, novos.map((x) => h('div.folha', cor(PJ.CHAR[x].papel), A.cabeca(x, 120, { enc: x === ap.despertou, expr: 'grito' }), h('div', null, h('h2', null, PJ.nomeDe(x, x === ap.despertou)), h('p', null, x === ap.despertou ? 'Despertou. Já pode jogar encantado.' : 'Entrou para o seu elenco.'))))) : null,
      h('div.linha.acoes', null, acoes), h('div.duas-folhas', null, fecho, h('div.folha', null, h('h2', null, 'Na peleja'), h('table.dados', null, h('tbody', null, linha('Poderes usados', 'poderes'), linha('Contra-ataques', 'contras'), linha('Gols de cabeça', 'golsCabeca'), linha('Pulos', 'pulos'), linha('Arranques', 'arranques'))), m.maiorRali > 1 ? h('p.miudo', null, `Maior troca de rebates: ${m.maiorRali}.`) : null)));
  };

  PJ.Telas = { VERSOS, segmento, cartaRival, meuBoneco, campoDe, papel, cor };
})(globalThis.PJ);
