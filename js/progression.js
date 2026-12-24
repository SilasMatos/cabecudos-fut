/* ============================================================================
 * Progression, Economy, Achievement e Ranking System
 * (documento, seções 6, 9, 11 e 12).
 *
 * Tudo que o jogador acumula mora num objeto só (`PJ.Save.d`), fácil de gravar
 * e de migrar. Moeda: contos. Este arquivo não toca em DOM; a gravação usa
 * `localStorage` se existir e avisa quem quiser copiar para outro lugar.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const CHAVE = 'peleja-dos-cabecudos';

  PJ.NIVEIS = [
    { id: 'facil', nome: 'Fácil', lvl: 0.16, mult: 0.7 },
    { id: 'normal', nome: 'Normal', lvl: 0.42, mult: 1 },
    { id: 'dificil', nome: 'Difícil', lvl: 0.68, mult: 1.3 },
    { id: 'bruto', nome: 'Bruto', lvl: 0.93, mult: 1.6 },
  ];

  /* --------------------------------------------------------------- façanhas --
   * k: contador · n: meta · premio: contos. Contadores que começam com "max"
   * guardam o melhor valor; os outros somam. */
  PJ.FEITOS = [
    { id: 'primeira', nome: 'Estreia', txt: 'Vença o primeiro jogo', k: 'vitorias', n: 1, premio: 100 },
    { id: 'dezena', nome: 'Freguesia', txt: 'Vença 10 jogos', k: 'vitorias', n: 10, premio: 250 },
    { id: 'centena', nome: 'Lenda da arquibancada', txt: 'Vença 50 jogos', k: 'vitorias', n: 50, premio: 1000 },
    { id: 'limpo', nome: 'Gol de barro', txt: 'Vença sem sofrer gol', k: 'semSofrer', n: 1, premio: 120 },
    { id: 'sempoder', nome: 'Na raça', txt: 'Vença sem usar poder', k: 'semPoder', n: 1, premio: 120 },
    { id: 'sempulo', nome: 'Pé no chão', txt: 'Vença sem pular', k: 'semPulo', n: 1, premio: 200 },
    { id: 'semarranque', nome: 'Devagar se vai ao longe', txt: 'Vença sem usar o arranque', k: 'semArranque', n: 1, premio: 120 },
    { id: 'semchute', nome: 'Só de testa', txt: 'Vença sem chutar', k: 'semChute', n: 1, premio: 300 },
    { id: 'contra1', nome: 'Volta para o dono', txt: 'Rebata um poder com um chute', k: 'contras', n: 1, premio: 120 },
    { id: 'contra20', nome: 'Parede de casa velha', txt: 'Rebata 20 poderes', k: 'contras', n: 20, premio: 400 },
    { id: 'rali', nome: 'Desafio de repentista', txt: 'Uma troca de 3 rebates seguidos', k: 'maxRali', n: 3, premio: 300 },
    { id: 'golcontra', nome: 'Feitiço contra o feiticeiro', txt: 'Faça um gol de rebate', k: 'golsContraAtaque', n: 1, premio: 150 },
    { id: 'goleada', nome: 'Chocolate', txt: 'Vença por 5 gols de diferença', k: 'goleadas', n: 1, premio: 200 },
    { id: 'virada', nome: 'Virada de lua', txt: 'Vença depois de estar 2 gols atrás', k: 'viradas', n: 1, premio: 200 },
    { id: 'subita', nome: 'Sangue frio', txt: 'Vença na morte súbita', k: 'subitas', n: 1, premio: 120 },
    { id: 'cabeca', nome: 'Cabeça feita', txt: 'Faça 20 gols de cabeça', k: 'golsCabeca', n: 20, premio: 300 },
    { id: 'longe', nome: 'Da outra margem', txt: 'Faça um gol do seu próprio campo', k: 'golsLonge', n: 1, premio: 150 },
    { id: 'fim', nome: 'No apagar das luzes', txt: 'Faça um gol nos 3 segundos finais', k: 'golsFim', n: 1, premio: 200 },
    { id: 'arcade', nome: 'Fim da estrada', txt: 'Complete o Arcade', k: 'arcades', n: 1, premio: 600 },
    { id: 'torneio', nome: 'Campeão de praça', txt: 'Seja campeão do Torneio', k: 'torneios', n: 1, premio: 300 },
    { id: 'copa', nome: 'Dono do sertão', txt: 'Vença a Copa do Sertão', k: 'copas', n: 1, premio: 500 },
    { id: 'acesso', nome: 'Subiu na vida', txt: 'Suba de série na Liga', k: 'acessos', n: 1, premio: 250 },
    { id: 'liga', nome: 'Primeira grandeza', txt: 'Seja campeão da Série A', k: 'ligas', n: 1, premio: 1000 },
    { id: 'raiz5', nome: 'Bola no pé', txt: 'Vença 5 jogos de Futebol Raiz', k: 'raizes', n: 5, premio: 200 },
    { id: 'taca', nome: 'Dono da taça', txt: 'Vença a Copa dos Times', k: 'tacas', n: 1, premio: 500 },
    { id: 'tacasaep', nome: 'Prata da casa', txt: 'Vença a Copa dos Times com o SAEP', k: 'tacasSaep', n: 1, premio: 400 },
    { id: 'sobre5', nome: 'Fôlego de vaqueiro', txt: 'Derrube 5 rivais na Sobrevivência', k: 'maxSobreviveu', n: 5, premio: 200 },
    { id: 'sobre12', nome: 'Fôlego de jegue', txt: 'Derrube 12 rivais na Sobrevivência', k: 'maxSobreviveu', n: 12, premio: 700 },
    { id: 'briga5', nome: 'Bom de briga', txt: 'Vença 5 Brigas seguidas', k: 'maxBriga', n: 5, premio: 300 },
    { id: 'noite3', nome: 'Dorme de luz acesa', txt: 'Passe da 3ª noite da Assombração', k: 'maxNoites', n: 3, premio: 200 },
    { id: 'noite9', nome: 'Assombração me teme', txt: 'Vença a 9ª noite da Assombração', k: 'maxNoites', n: 9, premio: 1000 },
    { id: 'encanto', nome: 'Desencantou', txt: 'Desperte um personagem na Encantaria', k: 'encantados', n: 1, premio: 400 },
    { id: 'encantos', nome: 'Festa dos encantados', txt: 'Desperte os 12 personagens', k: 'encantados', n: 12, premio: 3000 },
    { id: 'elenco', nome: 'Cordel completo', txt: 'Tenha os 12 personagens', k: 'maxElenco', n: 12, premio: 1500 },
    { id: 'mascote', nome: 'Bicho criado', txt: 'Leve um mascote ao 3º estágio', k: 'maxMascote', n: 3, premio: 300 },
    { id: 'bau', nome: 'Baú cheio', txt: 'Tenha 5 equipamentos', k: 'maxItens', n: 5, premio: 250 },
  ];

  /* Condição de desbloqueio dos personagens usa os mesmos contadores */
  const APELIDO = { sobreviveu: 'maxSobreviveu', noites: 'maxNoites' };
  const conta = (k) => D.cont[APELIDO[k] || k] || 0;

  const novo = () => ({
    v: 1, contos: 100,
    era: 0, quando: 0, nv: 0,            // apagou tudo quantas vezes · última gravação · última gravação igual à da conta
    soltos: PJ.CHARS.filter((c) => c.livre).map((c) => c.id),
    enc: {}, usaEnc: {}, treino: {}, itens: {}, usa: {}, pets: {}, pet: null,
    cont: {}, feitas: {}, corridas: {}, porChar: {},
    est: { jogos: 0, v: 0, e: 0, d: 0, gols: 0, sofridos: 0, ganhos: 0 },
    liga: { serie: 3, temporada: 1, hist: [] },
    online: { pontos: 0, v: 0, e: 0, d: 0, mes: '', hist: [], nome: '' },
    ajustes: { musica: 0.55, efeitos: 0.8, mudo: false, tremor: true, repeteco: 'especiais', nivel: 'normal', teclas: {} },
    ultimo: { char: 'vaqueiro', rival: 'rendeira', arena: 'feira', char2: 'saci' }, vistos: {},
    futebol: { time: 'saep', char: 'saep_silas', rivalTime: 'fla', rival: 'fla_pedro', arena: null, nivel: null, conjunto: 'todos' }, // última escolha nos modos de time; arena nula é a casa do time
  });
  let D = novo();
  const bus = new PJ.Bus();

  /* Junta o que foi gravado com o molde atual, descartando lixo e o que não existe mais */
  function arruma(x) {
    const n = novo(); if (!x || typeof x !== 'object' || x.v !== 1) return n;
    for (const k in n) if (x[k] != null && typeof x[k] === typeof n[k] && Array.isArray(x[k]) === Array.isArray(n[k])) n[k] = (typeof n[k] === 'object' && !Array.isArray(n[k])) ? Object.assign(n[k], x[k]) : x[k];
    n.contos = Math.max(0, Math.floor(+n.contos || 0));
    n.soltos = Array.from(new Set(novo().soltos.concat(n.soltos))).filter((c) => PJ.CHAR[c] && !deTime(c));
    for (const k in n.itens) if (!PJ.ITEM[k]) delete n.itens[k];
    for (const k in n.pets) if (!PJ.PET[k]) delete n.pets[k];
    n.pet = typeof x.pet === 'string' && n.pets[x.pet] ? x.pet : null;
    for (const c of ['char', 'rival', 'char2']) if (!PJ.CHAR[n.ultimo[c]]) n.ultimo[c] = 'vaqueiro';
    if (!n.soltos.includes(n.ultimo.char) && !deTime(n.ultimo.char)) n.ultimo.char = 'vaqueiro';
    if (!PJ.ARENA[n.ultimo.arena]) n.ultimo.arena = 'feira';
    const F = n.futebol, G = novo().futebol, joga = (t, c) => !!(PJ.TIME && PJ.TIME[t] && PJ.TIME[t].ids.includes(c));
    if (!joga(F.time, F.char) || (F.time === 'fol' && !n.soltos.includes(F.char))) Object.assign(F, { time: G.time, char: G.char });
    if (!joga(F.rivalTime, F.rival)) Object.assign(F, { rivalTime: G.rivalTime, rival: G.rival });
    if (!PJ.ARENA[F.arena]) F.arena = null; n.liga.hist = (Array.isArray(n.liga.hist) ? n.liga.hist : []).filter((x) => x && PJ.CHAR[x.c]);
    // elenco de time muda: escolha guardada ou corrida com quem saiu do jogo não tem como continuar
    for (const k in n.vistos) { const v = n.vistos[k]; if (v && typeof v === 'object' && ((v.char && !PJ.CHAR[v.char]) || (v.rival && !PJ.CHAR[v.rival]) || (v.arena && !PJ.ARENA[v.arena]))) delete n.vistos[k]; }
    for (const k in n.corridas) { const c = n.corridas[k]; if (!c || typeof c !== 'object' || (c.char && !PJ.CHAR[c.char]) || (k === 'taca' && !chaveBoa(c, joga))) delete n.corridas[k]; }
    return n;
  }
  const deTime = (id) => !!(PJ.CHAR[id] && PJ.CHAR[id].time);
  const chaveBoa = (c, joga) => joga(c.time, c.char) && Array.isArray(c.times) && c.times.length === 8 && c.times.every((t) => t && joga(t.t, t.c)) && c.times.filter((t) => t.eu).length === 1 && Array.isArray(c.chave) && c.chave.length > 0 && c.chave.length < 4 && c.chave.every((r, i) => Array.isArray(r) && r.length === 4 >> i && r.every((j) => j && c.times[j.a] && c.times[j.b]));
  function carrega() { try { D = arruma(JSON.parse(localStorage.getItem(CHAVE))); } catch (e) { D = novo(); } return D; }
  let adiado = null;
  function escreve() { adiado = null; D.quando = Date.now(); let ok = true; try { localStorage.setItem(CHAVE, JSON.stringify(D)); } catch (e) { ok = false; } bus.emit('gravou', { d: D, local: ok }); }
  function grava() { clearTimeout(adiado); adiado = setTimeout(escreve, 60); bus.emit('mudou', D); }
  /* Não espera: usado quando a página vai ser escondida ou fechada */
  function agora() { if (adiado) { clearTimeout(adiado); escreve(); } }

  /* ---------------------------------------------------------------- economia -- */
  const ganha = (n) => { D.contos += Math.round(n); D.est.ganhos += Math.max(0, Math.round(n)); };
  function paga(n) { if (D.contos < n) return false; D.contos -= n; return true; }

  const tem = (id) => D.soltos.includes(id) || deTime(id);
  const progresso = (c) => { const f = PJ.CHAR[c].feito; return f ? { v: Math.min(f.n, conta(f.k)), n: f.n, txt: f.txt } : null; };
  function solta(id) { if (!tem(id)) { D.soltos.push(id); D.cont.maxElenco = D.soltos.length; } }
  function compraChar(id) { if (tem(id) || !paga(PJ.CHAR[id].preco)) return false; solta(id); grava(); return true; }

  /* Treino: +1 por vez, até +5 por atributo em cada personagem */
  const TREINO = [120, 200, 300, 420, 560];
  const nivelTreino = (id, s) => (D.treino[id] && D.treino[id][s]) || 0;
  const custoTreino = (id, s) => (PJ.baseStats(id)[s] + nivelTreino(id, s) >= PJ.STAT_MAX ? null : TREINO[nivelTreino(id, s)] || null);
  function treina(id, s) { const c = custoTreino(id, s); if (c == null || !paga(c)) return false; (D.treino[id] = D.treino[id] || {})[s] = nivelTreino(id, s) + 1; grava(); return true; }

  function compraItem(id) { if (D.itens[id] || !paga(PJ.ITEM[id].preco)) return false; D.itens[id] = true; D.cont.maxItens = Object.keys(D.itens).length; grava(); return true; }
  function veste(char, id) { const s = PJ.ITEM[id].slot, u = (D.usa[char] = D.usa[char] || {}); if (u[s] === id) delete u[s]; else if (D.itens[id]) u[s] = id; grava(); }
  const itensDe = (char) => { const u = D.usa[char] || {}; return PJ.SLOTS.map((s) => u[s.id]).filter((i) => i && D.itens[i]); };

  function compraPet(id) { if (D.pets[id] || !paga(PJ.PET[id].preco)) return false; D.pets[id] = 1; D.pet = id; D.cont.maxMascote = Math.max(D.cont.maxMascote || 0, 1); grava(); return true; }
  function evoluiPet(id) { const n = D.pets[id]; if (!n || n > 2 || !paga(PJ.PET_EVOLUI[n - 1])) return false; D.pets[id] = n + 1; D.cont.maxMascote = Math.max(D.cont.maxMascote || 0, n + 1); grava(); return true; }
  function levaPet(id) { D.pet = D.pet === id ? null : D.pets[id] ? id : D.pet; grava(); }

  const encantado = (id) => (D.enc[id] || 0) >= 3;
  const vaiEncantado = (id) => encantado(id) && D.usaEnc[id] !== false;

  /* Última escolha nos modos de time: guarda só o que veio */
  function lembra(c) {
    const F = D.futebol, { time, char } = F; for (const k in F) if (c[k] !== undefined) F[k] = c[k];
    if (!c.rivalTime && F.rivalTime === F.time && time !== F.time) { F.rivalTime = time; F.rival = char; } // a taça não escolhe rival: o time de antes passa para o outro lado
    grava();
  }

  /* Ficha completa para entrar em campo */
  const jogador = (id, o) => Object.assign({ char: id, extra: D.treino[id] || null, itens: itensDe(id), enc: vaiEncantado(id), pet: D.pet ? { id: D.pet, n: D.pets[D.pet] } : null }, o);

  /* -------------------------------------------------------- fim de peleja ---- */
  /* m: partida encerrada · o: { mult, premiavel, extra } → recibo para a tela */
  function fechaPartida(m, o) {
    o = o || {};
    const r = m.result, st = m.stats[0], ganhou = r.vencedor === 0, empatou = r.vencedor < 0, dif = m.score[0] - m.score[1], linhas = [], c = D.cont;
    const mais = (k, n) => { if (n) c[k] = (c[k] || 0) + n; }, maior = (k, n) => { if (n > (c[k] || 0)) c[k] = n; };
    D.est.jogos++; D.est[ganhou ? 'v' : empatou ? 'e' : 'd']++; D.est.gols += m.score[0]; D.est.sofridos += m.score[1];
    const pc = (D.porChar[m.players[0].char] = D.porChar[m.players[0].char] || { j: 0, v: 0 }); pc.j++; if (ganhou) pc.v++;

    for (const k of ['contras', 'golsCabeca', 'golsContraAtaque', 'golsLonge', 'golsFim']) mais(k, st[k]);
    maior('maxRali', m.maiorRali);
    if (ganhou && !m.surv) {
      mais('vitorias', 1);
      if (!m.score[1]) mais('semSofrer', 1);
      if (dif >= 5) mais('goleadas', 1);
      if (st.atras >= 2) mais('viradas', 1);
      if (r.morteSubita) mais('subitas', 1);
      if (!st.poderes && !m.players.every((p) => p.semPoder)) mais('semPoder', 1); // sem poder para ninguém não é façanha
      if (!st.pulos) mais('semPulo', 1);
      if (!st.arranques) mais('semArranque', 1);
      if (!st.chutes) mais('semChute', 1);
    }

    if (o.premiavel !== false) {
      const mult = o.mult || 1, add = (txt, v) => { v = Math.round(v); if (v) linhas.push({ txt, v }); };
      if (m.surv) { const n = m.surv.derrubados; if (n) add(`${n} ${n === 1 ? 'rival derrubado' : 'rivais derrubados'}`, n * 45 + n * n * 4); else add('Pela coragem', 30); }
      else if (ganhou) {
        add('Vitória', 100 * mult);
        if (dif > 0) add(`Saldo de ${Math.min(5, dif)} ${dif === 1 ? 'gol' : 'gols'}`, 25 * Math.min(5, dif) * mult);
        if (!m.score[1]) add('Sem sofrer gol', 50 * mult);
        if (r.motivo === 'nocaute') add('Nocaute', 40 * mult);
      } else add(empatou ? 'Empate' : 'Pela coragem', (empatou ? 50 : 30) * mult);
      if (st.contras) add(`${st.contras} ${st.contras === 1 ? 'contra-ataque' : 'contra-ataques'}`, 20 * Math.min(6, st.contras));
      const sorte = m.players[0].itens.reduce((v, i) => v + ((PJ.ITEM[i] && PJ.ITEM[i].sorte) || 0), 0);
      if (sorte) add('Ferradura', linhas.reduce((v, l) => v + l.v, 0) * sorte);
    }
    for (const l of o.extra || []) if (l.v) linhas.push(l);
    return linhas;
  }

  /* Paga o recibo, confere façanhas e desbloqueios. Chamado uma vez por peleja,
   * depois que o modo também atualizou os contadores dele. */
  function recebe(linhas) {
    const total = linhas.reduce((v, l) => v + l.v, 0); ganha(total);
    const feitos = [], soltos = [];
    for (const c of PJ.CHARS) if (c.feito && !tem(c.id) && conta(c.feito.k) >= c.feito.n) { solta(c.id); soltos.push(c.id); }
    for (const f of PJ.FEITOS) if (!D.feitas[f.id] && (D.cont[f.k] || 0) >= f.n) { D.feitas[f.id] = Date.now(); ganha(f.premio); feitos.push(f); }
    grava();
    return { linhas, total, feitos, soltos };
  }

  /* --------------------------------------------------- ranking do modo online -- */
  const DIVISOES = [['Várzea', 0], ['Municipal', 100], ['Regional', 250], ['Estadual', 450], ['Nacional', 700]];
  const mesAtual = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const divisao = (p) => { let i = 0; DIVISOES.forEach((d, k) => { if (p >= d[1]) i = k; }); return { i, nome: DIVISOES[i][0], de: DIVISOES[i][1], ate: DIVISOES[i + 1] ? DIVISOES[i + 1][1] : null }; };
  function temporada() { // vira o mês: guarda o histórico e corta os pontos pela metade
    const o = D.online, mes = mesAtual();
    if (o.mes !== mes) { if (o.mes && (o.v || o.e || o.d)) { o.hist.unshift({ mes: o.mes, pontos: o.pontos, div: divisao(o.pontos).nome, v: o.v, e: o.e, d: o.d }); o.hist = o.hist.slice(0, 12); } o.pontos = Math.floor(o.pontos / 2); o.v = o.e = o.d = 0; o.mes = mes; grava(); }
    return o;
  }
  function pontua(res) { const o = temporada(), antes = o.pontos; o[res]++; o.pontos = Math.max(0, o.pontos + (res === 'v' ? 25 : res === 'e' ? 5 : -15)); grava(); return { antes, agora: o.pontos, div: divisao(o.pontos), subiu: divisao(o.pontos).i - divisao(antes).i }; }

  PJ.Save = {
    get d() { return D; }, on: (t, f) => bus.on(t, f), carrega, grava, agora, arruma, novo,
    troca(x) { D = arruma(x); try { localStorage.setItem(CHAVE, JSON.stringify(D)); } catch (e) { /* sem armazenamento */ } bus.emit('mudou', D); },
    zera() { const { era, nv } = D; D = novo(); D.era = era + 1; D.nv = nv; grava(); },
    /* A conta já tem a gravação de número q */
    igualou(q) { D.nv = q; try { localStorage.setItem(CHAVE, JSON.stringify(D)); } catch (e) { /* sem armazenamento */ } },
    ganha, paga, conta, tem, progresso, compraChar, TREINO, nivelTreino, custoTreino, treina, compraItem, veste, itensDe, compraPet, evoluiPet, levaPet,
    encantado, vaiEncantado, jogador, lembra, fechaPartida, recebe, DIVISOES, divisao, temporada, pontua,
    maior(k, n) { if (n > (D.cont[k] || 0)) D.cont[k] = n; }, soma(k, n) { D.cont[k] = (D.cont[k] || 0) + (n == null ? 1 : n); },
  };
})(globalThis.PJ);
