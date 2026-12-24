/* ============================================================================
 * Game Engine (ciclo) — laço principal e troca de cenas. Liga a partida às
 * telas, ao som, ao repeteco e ao progresso.
 *
 * A simulação anda sempre em passos de 1/120 s; o desenho acontece uma vez por
 * quadro. Assim o jogo é igual em tela de 60, 120 ou 144 Hz.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { h, $, vai, bt, avisa, abre, fecha, pergunta } = PJ.UI, S = PJ.Save, A = PJ.MenuArt, I = PJ.Input, Au = PJ.Audio, Mt = PJ.Match, Rp = PJ.Replay, DT = PJ.DT;
  const reduz = matchMedia('(prefers-reduced-motion: reduce)');
  let R = null, J = null, ult = 0, toque = false;

  /* Corridas em que largar a peleja no meio conta no resultado */
  const SERIO = { torneio: 'Conta como derrota por 3 a 0.', copa: 'Conta como derrota por 3 a 0.', liga: 'Conta como derrota por 3 a 0.', briga: 'A sequência de vitórias acaba aqui.', sobrevive: 'A corrida acaba aqui, com os rivais que você já derrubou.' };
  const GUARDA = { arcade: 1, torneio: 1, copa: 1, liga: 1, briga: 1, noites: 1, encanto: 1 }; // o que fica salvo entre uma peleja e outra

  /* ------------------------------------------------------------------ campo --- */
  function mostraToque(sim) { toque = sim; $('#toque').hidden = !sim; document.body.classList.toggle('com-toque', sim); }
  function mede() { if (!R || $('#campo').hidden) return; const v = R.medir(toque); I.mede(); document.body.classList.toggle('em-pe', v.emPe); }
  function abreCampo(comToque) { PJ.UI.fechaTudo(); PJ.UI.esconde(); $('#campo').hidden = false; document.body.dataset.tela = 'campo'; mostraToque(!!comToque); $('#pula').hidden = true; $('#pausa').hidden = false; mede(); }
  function fechaCampo() { I.desliga(); $('#campo').hidden = true; $('#licao').hidden = true; $('#gire').hidden = true; J = null; Au.ligaTorcida(false); Au.musica('menu'); }
  const voz = (s) => { $('#voz').textContent = s; };

  /* Começa uma partida. o: { id, c, p, modo, cfg, dois, rede, meu } */
  function comeca(o) {
    const m = Mt.create(o.cfg); abreCampo(I.temToque() && !o.dois);
    J = Object.assign({ m, acum: 0, fita: new Rp.Fita(), meu: 0, clima: '', cheia: null, tq: 0 }, o); R.prepara(m); I.liga(o.dois ? 'dois' : 'um', pausa);
    const tp = I.tecla(0, 'p'); J.op = { nomes: ['', ''], tecla: toque ? null : o.dois ? [tp, I.tecla(1, 'p')] : J.meu ? ['', tp] : [tp, ''], rotulos: o.rotulos };
    Au.musica('peleja'); Au.ligaTorcida(true); giro();
    if (o.id === 'treino') { const fim = () => { const c = J.c, premio = S.d.vistos.treino ? 0 : PJ.Treino.PREMIO; S.d.vistos.treino = 1; if (premio) S.ganha(premio); S.grava(); fechaCampo(); Au.toca('vitoria'); vai('formado', { char: c.char, premio }, { troca: true }); }; fim.boa = (p) => { Au.toca('conquista'); R.fx.texto(p.x, p.y - 190, 'Boa!', { tam: 56, T: 1 }); }; J.aula = new PJ.Treino.Aula(m, fim); }
    return J;
  }
  function joga(id, c) { const modo = PJ.Modos[id], p = modo.proxima(c); comeca({ id, c, p, modo, cfg: p.cfg, dois: id === 'dois', rotulos: id === 'dois' ? [`J1 ${PJ.CHAR[c.char].curto}`, `J2 ${PJ.CHAR[c.rival].curto}`] : null }); }

  /* Convite para deitar o celular */
  function giro() {
    const g = $('#gire'), v = R.v; g.hidden = true; if (!toque || !v.emPe || (J && J.id === 'treino')) return;
    const pode = document.fullscreenEnabled && screen.orientation && screen.orientation.lock; g.replaceChildren(h('span', null, 'Deitado, o campo fica maior.'), pode ? h('button.link', { type: 'button', onclick: async () => { try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch (e) { avisa('Vire o celular de lado'); } g.hidden = true; } }, 'Deitar a tela') : ''); g.hidden = false; setTimeout(() => { g.hidden = true; }, 6000);
  }

  /* ------------------------------------------------------------------ passos --- */
  function evento(e) {
    const m = J.m; R.evento(e, m); Au.evento(e, m, J.dois ? null : J.meu);
    if (e.e === 'gol') voz(`Gol. ${PJ.CHAR[m.players[0].char].nome} ${m.score[0]}, ${PJ.CHAR[m.players[1].char].nome} ${m.score[1]}.`);
    else if (e.e === 'morteSubita') voz('Morte súbita. O próximo gol decide.');
  }
  function passos(dt) {
    const m = J.m; J.acum += dt * (J.aula ? J.aula.vel : 1); let n = 0;
    while (J.acum >= DT && n < 14) {
      J.acum -= DT; n++; const a = I.ler(0), b = J.dois ? I.ler(1) : J.aula ? J.aula.parceiro() : null;
      if (m.phase === 'intro' && (a.k || a.j || (b && (b.k || b.j)))) Mt.pulaIntro(m);
      Mt.tick(m, [a, b]); if (!J.aula) J.fita.passo(m);
      for (const e of J.aula ? J.aula.passo(DT) : m.events.splice(0)) evento(e);
      if (!J) return false;
      if (m.phase === 'gol' && J.fita.pronto && m.pt >= Mt.T.gol - DT * 2) { const q = J.fita.pronto; J.fita.pronto = null; const g = S.d.ajustes.repeteco; if (g === 'todos' || (g !== 'nunca' && Rp.bonito(m.gol, m))) { comecaRep(q); return true; } }
      if (m.acabou) { encerra(); return false; }
    }
    if (n >= 14) J.acum = 0; return true;
  }
  /* Música e torcida seguem o jogo */
  function clima(m, dt) {
    const k = m.sudden ? 'morte' : !m.cfg.semRelogio && m.clock <= 10 && m.phase !== 'intro' ? 'fim' : 'normal';
    if (k !== J.clima) { J.clima = k; Au.clima(k === 'morte' ? { bpm: 126, menor: true } : k === 'fim' ? { bpm: 138, menor: false } : { bpm: 112, menor: false }); }
    J.tq -= dt; if (J.tq <= 0) { J.tq = 0.2; const b = m.ball, perto = Math.max(0, Math.abs(b.x - 640) - 220) / 420; Au.animo(m.phase === 'gol' ? 1 : m.phase === 'play' ? Math.min(1, perto * 0.6 + (b.sp ? 0.45 : 0)) : 0.1); }
    const cheia = m.players[J.meu].energia >= 100 && m.players[J.meu].carga <= 0; if (cheia !== J.cheia) { J.cheia = cheia; I.acende(cheia); }
  }
  function desenha(dt) {
    const m = J.m, o = J.op, ini = (m.phase === 'saida' || m.phase === 'play') && (m.t < 9 || m.players[0].char === m.players[1].char); // dois iguais: o nome fica a peleja toda
    o.nomes = J.dois ? ['J1', 'J2'] : ini ? (J.meu ? ['', 'Você'] : ['Você', '']) : ['', '']; R.quadro(m, dt, o);
  }

  /* --------------------------------------------------------------- repeteco --- */
  function comecaRep(corte) {
    J.guarda = { an: R.an, trilha: R.trilha, fx: R.fx, corte: R.corte, zoom: R.zoom }; const f = new PJ.FX(); f.reduz = R.fx.reduz; Object.assign(R, { an: [R.novaAnim(), R.novaAnim()], trilha: [], fx: f, corte: null, zoom: 1 });
    J.rep = new Rp.Repeteco(corte); $('#pula').hidden = false; $('#pausa').hidden = true; I.solta();
  }
  function fimRep() { const g = J.guarda; J.rep = null; if (g) { Object.assign(R, g); R.fx.limpa(); J.guarda = null; } $('#pula').hidden = true; $('#pausa').hidden = false; I.solta(); if (J.cinema) proximoGol(); }
  function tocaRep(dt) {
    const r = J.rep, a = I.ler(0), b = J.dois ? I.ler(1) : a; if (a.k || a.j || a.p || b.k || b.j) return fimRep();
    for (const e of r.passo(dt)) { R.evento(e, r.m); Au.evento(e, r.m, J.meu); }
    R.quadro(r.m, dt * 0.6, { replay: true, rotulos: J.rotulos }); if (r.fim) fimRep();
  }
  /* Todos os gols em seguida, a partir da tela de resultado */
  function verGols(gols, arg) { abreCampo(false); J = { cinema: true, lista: gols.slice(), arg, meu: arg.online ? arg.online.lado : 0, op: {}, rotulos: null }; I.liga('um', () => { if (J) { J.lista.length = 0; fimRep(); } }); Au.ligaTorcida(true); proximoGol(); }
  function proximoGol() {
    const q = J.lista.shift(); if (!q) { const arg = J.arg; fechaCampo(); vai('resultado', arg, { troca: true }); return; }
    const s = Rp.sombra(q.base); R.prepara(s); comecaRep(q); J.guarda = null; $('#pula').textContent = J.lista.length ? 'Próximo gol' : 'Voltar';
  }

  /* ------------------------------------------------------------------- pausa --- */
  function pausa() {
    if (!J || J.pausado || PJ.UI.aberto) return; if (J.rep) return fimRep(); if (J.rede) return J.rede.menu(); if (J.m.phase === 'fim') return;
    J.pausado = true; const eu = J, id = J.id, aj = S.d.ajustes; I.desliga(); Au.ligaTorcida(false); Au.musica(null);
    const volume = (k, t) => h('label.campo.faixa', null, h('span.rot', null, t), h('input', { type: 'range', min: 0, max: 100, value: Math.round(aj[k] * 100), oninput: (e) => { aj[k] = e.target.value / 100; Au.volumes(aj.musica, aj.efeitos); S.grava(); }, onchange: () => Au.toca('cabeca') }));
    const sair = async () => { if (SERIO[id] && !(await pergunta('Desistir da peleja?', SERIO[id], 'Desistir'))) return; if (J !== eu) return; PJ.UI.fechaTudo(); abandona(); };
    abre([h('h2', null, 'Pausa'), h('div.pilha', null, bt('Continuar', () => fecha(), 'amarelo', { 'data-foco': true }), SERIO[id] ? null : bt('Recomeçar', () => { PJ.UI.fechaTudo(); const { c } = J; I.desliga(); joga(id, c); }, 'papel'), bt(SERIO[id] ? 'Desistir' : 'Sair da peleja', sair, 'papel')), volume('musica', 'Música'), volume('efeitos', 'Efeitos')],
      { rotulo: 'Pausa', cls: 'pequena', aoFechar: () => { if (J !== eu) return; J.pausado = false; I.liga(J.dois ? 'dois' : 'um', pausa); Au.musica('peleja'); Au.ligaTorcida(true); J.clima = ''; ult = performance.now(); } });
  }
  function abandona() {
    const { m, id } = J; J.pausado = false; if (!SERIO[id]) { fechaCampo(); vai(id === 'treino' ? 'modos' : 'modo', id === 'treino' ? null : { id }, { troca: true }); return; }
    if (id !== 'sobrevive' && id !== 'briga' && m.score[0] >= m.score[1]) m.score = [0, 3];
    m.result = { vencedor: 1, motivo: 'desistencia', placar: m.score.slice(), morteSubita: false, stats: m.stats, maiorRali: m.maiorRali, surv: m.surv, hp: [0, 1] }; encerra();
  }

  /* Fim da peleja: o modo anda, o recibo é pago e aparece o resultado */
  function encerra() {
    const { m, id, c, p, modo, dois, fita } = J; fechaCampo(); const ap = modo.aplica(c, m); let rec = null;
    if (!dois) rec = S.recebe(S.fechaPartida(m, { mult: p.mult, extra: ap.extra }));
    if (GUARDA[id]) { if (ap.fim) delete S.d.corridas[id]; else S.d.corridas[id] = c; } S.grava();
    const v = m.result.vencedor; Au.toca(v === 0 || dois ? 'vitoria' : v < 0 ? 'volta' : 'derrota'); vai('resultado', { m, id, c, ap, rec, p, gols: fita.gols }, { troca: true });
  }

  /* ---------------------------------------------------------------- o laço --- */
  function quadro(agora) {
    requestAnimationFrame(quadro); let dt = (agora - ult) / 1000; ult = agora; if (!(dt > 0)) return; if (Math.abs(dt - 1 / 60) < 0.0022) dt = 1 / 60; dt = Math.min(dt, 0.1);
    if (!J || J.pausado) { PJ.UI.quadro(dt); return; }
    I.quadro(); if (J.rep) { tocaRep(dt); return; } if (J.rede) { J.rede.quadro(dt); return; }
    if (passos(dt)) { if (J.rep) return; clima(J.m, dt); desenha(dt); }
  }

  /* Façanhas que vêm de compra, fora de campo */
  function confere() { const r = S.recebe([]); for (const f of r.feitos) avisa(`Façanha: ${f.nome}`, A.conto(34), `Você ganhou ${f.premio} contos.`); }
  function aplicaAjustes() { const a = S.d.ajustes; Au.volumes(a.musica, a.efeitos, a.mudo); I.usaMapas(a.teclas); if (R) R.fx.reduz = !a.tremor || reduz.matches; }

  const ROTAS = ['inicio', 'modos', 'elenco', 'barraca', 'facanhas', 'ajustes', 'online', 'convite'];
  function rota() {
    const o = { semFoco: true };
    const s = decodeURIComponent((location.hash || '').slice(1)), [t, ...r] = s.split('-'), id = r.join('-'); if (t === 'modo' && PJ.Modos[id] && PJ.Modos[id].nova) { PJ.UI.semente('modos'); return vai('modo', { id }, o); }
    if (t === 'elenco' && PJ.CHAR[id]) return vai('elenco', { id }, o); if (ROTAS.includes(t) && PJ.UI.Telas[t]) return vai(t, null, o); return vai('inicio', null, o);
  }

  async function inicia() {
    S.carrega(); const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
    try { await Promise.race([Promise.all(['900 40px "Londrina Solid"', '400 20px "Londrina Solid"', '500 16px "Besley"', 'italic 500 16px "Besley"'].map((f) => document.fonts.load(f, 'Açãé 0'))), espera(3000)]); } catch (e) { /* segue com a letra do sistema */ }
    R = new PJ.Renderer($('#tela')); App.R = R; A.prepara(); aplicaAjustes(); I.montaToque($('#toque')); if (PJ.Nuvem) await Promise.race([PJ.Nuvem.liga().catch(() => {}), espera(1800)]); aplicaAjustes();
    $('#pausa').addEventListener('click', () => { $('#pausa').blur(); pausa(); }); $('#pula').addEventListener('click', () => { $('#pula').blur(); if (J && J.rep) fimRep(); });
    $('#campo').addEventListener('pointerdown', (e) => { if (!J) return; if (e.pointerType === 'touch' && !toque && !J.dois && !J.cinema) { mostraToque(true); mede(); } if (J.rep && !e.target.closest('button')) fimRep(); else if (J.m && J.m.phase === 'intro' && !J.rede) Mt.pulaIntro(J.m); });
    const gesto = () => { if (Au.acorda() && !Au.pronto) return; for (const t of ['pointerdown', 'keydown']) removeEventListener(t, gesto, true); }; for (const t of ['pointerdown', 'keydown']) addEventListener(t, gesto, true); Au.musica('menu');
    let rs = 0; const ajeita = () => { cancelAnimationFrame(rs); rs = requestAnimationFrame(() => { mede(); if (J && J.pausado && J.m) desenha(0); if (J && !J.cinema) $('#gire').hidden = $('#gire').hidden || !R.v.emPe; }); }; addEventListener('resize', ajeita); if (window.visualViewport) visualViewport.addEventListener('resize', ajeita);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { S.agora(); if (J && !J.cinema && !J.rede && !J.rep) pausa(); } }); addEventListener('blur', () => { if (J && !J.cinema && !J.rede && !J.rep) pausa(); }); addEventListener('pagehide', () => S.agora());
    reduz.addEventListener('change', aplicaAjustes); document.body.classList.add('pronto'); rota(); requestAnimationFrame((t) => { ult = t; requestAnimationFrame(quadro); });
  }

  const App = PJ.App = { inicia, joga, comeca, verGols, confere, aplicaAjustes, fechaCampo, desenha, clima, evento, voz, nuvem: false, R: null, get J() { return J; } };
})(globalThis.PJ);
