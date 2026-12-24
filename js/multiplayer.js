/* ============================================================================
 * Multiplayer System (ligação) e Matchmaking — canais, convites, fila, sala e
 * a peleja online dentro do laço do jogo (documento, seção 12).
 *
 * Dois jeitos de ligar duas pessoas, com a mesma conversa por cima:
 *   CanalSala  dentro do claude.ai a página já é um lugar em comum: bastam um
 *              código de cinco letras ou a fila da partida rápida;
 *   CanalFio   em qualquer outro lugar: WebRTC, navegador com navegador. Sem
 *              servidor no meio, o convite vai num link e a resposta volta num
 *              texto, que quem convidou cola na tela.
 *
 * Cada ponta publica uma "ficha" (apelido, personagem, pronto…) e, durante a
 * peleja, "quadros" (netcode.js). Nada do que chega é de confiança: tudo passa
 * por leFicha, por Net.confere ou por Match.poe antes de ser usado.
 *
 * VERSAO muda sempre que a física, a lista de pessoas e campos ou o formato das
 * mensagens muda: as duas pontas fazem a mesma conta e não podem discordar.
 * ========================================================================== */
(function (PJ) {
  'use strict';
  const { h, $, bt, vai, refaz, topo, avisa, abre, fecha, pergunta, escolheChar, Telas, som, num } = PJ.UI, A = PJ.MenuArt, S = PJ.Save, T = PJ.Telas, Mt = PJ.Match, I = PJ.Input, Ar = PJ.Arte;
  const VERSAO = 2, DESISTE = 15, agora = () => performance.now(), espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const tem = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), int = (v, max) => { v = Math.floor(+v); return v >= 0 && v <= (max || 1e6) ? v : 0; };

  /* ----------------------------------------------------------------- regras --- */
  const EVENTOS = [
    { id: 'sanfona', nome: 'Poder solto', txt: 'O poder enche duas vezes mais rápido.', poder: true, muda: (c) => c.players.forEach((p) => { p.dobro = true; }) },
    { id: 'gigante', nome: 'Cabeça de elefante', txt: 'Todo mundo entra em campo um quarto maior.', muda: (c) => c.players.forEach((p) => { p.s = 1.25; }) },
    { id: 'trovoada', nome: 'Trovoada', txt: 'Cai raio no campo. Olhe a marca no chão.', muda: (c) => { c.perigos = ['raio']; } },
    { id: 'ligeira', nome: 'Partida ligeira', txt: 'Só 30 segundos de relógio.', muda: (c) => { c.dur = 30; } },
    { id: 'alfinete', nome: 'Cabeça de alfinete', txt: 'Todo mundo menor: o gol fica enorme.', muda: (c) => c.players.forEach((p) => { p.s = 0.78; }) },
    { id: 'porteira', nome: 'Porteira aberta', txt: 'Uma porteira sobe e desce no meio do campo.', muda: (c) => { c.perigos = ['porteira']; } },
  ];
  const semana = () => EVENTOS[Math.floor((Date.now() / 864e5 + 3) / 7) % EVENTOS.length]; // troca toda segunda-feira
  /* O evento da sanfona pede poder: com gente de time em campo vale o seguinte da lista */
  const semPoder = (ids) => ids.some((c) => c && !PJ.CHAR[c].poder), eventoDe = (...ids) => { const e = semana(); return e.poder && semPoder(ids) ? EVENTOS[EVENTOS.indexOf(e) + 1] : e; };
  const REGRAS = { raiz: 'Raiz', normal: 'Com poderes', briga: 'Briga', evento: 'Evento da semana' };
  const regraBase = (c) => (PJ.CHAR[c].poder ? 'normal' : 'raiz');
  /* Uma linha que explica a regra, já contando com quem está na sala */
  const sobre = (r, ...ids) => { const e = eventoDe(...ids); return { raiz: ['Futebol Raiz. ', 'Sem poder para ninguém: vale a bola, o corpo e o efeito.'], normal: ['Com poderes. ', semPoder(ids) ? 'Mas com gente de time em campo ninguém usa poder: fica igual ao Raiz.' : 'Cada um com o seu golpe. Se entrar gente de time, ninguém usa poder.'], briga: ['Briga. ', 'Com barra de vida: pancada e gol tiram fôlego, e quem zerar perde.'], evento: [e.nome + '. ', e.txt] }[r]; };
  const linhaRegra = (r, ...ids) => { const [t, x] = sobre(r, ...ids); return h('p.miudo', null, h('b', null, t), x); };

  /* Campos que valem online: todos os da lista. O sorteio só deixa de fora a oficina, que é o campo do treino. */
  const CAMPOS = new Set(PJ.ARENAS.map((a) => a.id)), SORTEIO = PJ.ARENAS.map((a) => a.id).filter((id) => id !== 'oficina');
  const campoCerto = (id) => (typeof id === 'string' && CAMPOS.has(id) ? id : PJ.ARENAS[0].id), sorteiaCampo = (menos) => { const l = SORTEIO.filter((id) => id !== menos); return l[Math.floor(Math.random() * l.length)]; };

  /* Atributos de fábrica: online ninguém leva treino, equipamento, mascote ou encanto */
  function montaCfg(p) {
    const cfg = { modo: 'online', arena: p.ar, dur: 60, exigeVencedor: true, seed: p.s, subtitulo: 'Partida online', players: [0, 1].map((i) => ({ char: p.c[i], nome: p.n[i], itens: [] })) };
    if (p.r === 'raiz') Object.assign(cfg, { semPoder: true, subtitulo: 'Futebol Raiz online' });
    if (p.r === 'briga') Object.assign(cfg, { hp: true, golDano: 16, subtitulo: 'Briga online' });
    if (p.r === 'evento') { const e = EVENTOS.find((x) => x.id === p.ev) || EVENTOS[0]; e.muda(cfg); cfg.subtitulo = e.nome; } return cfg;
  }

  /* ---------------------------------------------------------- o que chega --- */
  const nomeLimpo = (n, vazio) => (typeof n === 'string' ? n.replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '') || vazio;
  const lePeleja = (p) => (p && typeof p === 'object' && Array.isArray(p.c) && Array.isArray(p.n) && tem(PJ.CHAR, p.c[0]) && tem(PJ.CHAR, p.c[1]) ? { k: int(p.k), s: int(p.s, 4294967295) || 1, r: tem(REGRAS, p.r) ? p.r : 'normal', ev: String(p.ev || '').slice(0, 12), ar: campoCerto(p.ar), c: [p.c[0], p.c[1]], n: [nomeLimpo(p.n[0], 'Rival'), nomeLimpo(p.n[1], 'Rival')] } : null);
  const CONTA = ['chutes', 'pulos', 'arranques', 'poderes', 'contras', 'defesas', 'dano', 'golsCabeca', 'golsPoder', 'golsContraAtaque', 'golsLonge', 'golsFim', 'atras'];
  const leFim = (f) => (f && typeof f === 'object' && Array.isArray(f.placar) && Array.isArray(f.stats) ? { k: int(f.k), vencedor: [0, 1].includes(f.vencedor) ? f.vencedor : -1, motivo: ['tempo', 'vida', 'nocaute', 'morteSubita', 'empate'].includes(f.motivo) ? f.motivo : 'tempo', placar: [int(f.placar[0], 99), int(f.placar[1], 99)], morteSubita: !!f.morteSubita, maiorRali: int(f.maiorRali, 99), stats: [0, 1].map((i) => { const o = {}; for (const c of CONTA) o[c] = int((f.stats[i] || {})[c], 9999); return o; }) } : null);
  const leFicha = (f) => (f && typeof f === 'object' ? { v: int(f.v), n: nomeLimpo(f.n, 'Rival'), c: tem(PJ.CHAR, f.c) ? f.c : 'vaqueiro', ok: int(f.ok), d: f.d ? 1 : 0, r: tem(REGRAS, f.r) ? f.r : 'normal', ar: campoCerto(f.ar), a: f.a ? 1 : 0, x: f.x ? 1 : 0, par: typeof f.par === 'string' ? f.par : null, p: lePeleja(f.p), fim: leFim(f.fim) } : null);

  /* ================================================================ canais ===
   * ficha(muda)  meu cartão; o outro lado sempre acaba recebendo a versão atual
   * quadro(q)    quadro da peleja; só o mais novo interessa
   * ao: { ficha, quadro, some, volta, vago, mediu, cai }                         */
  class Canal {
    constructor() { this.minha = {}; this.ao = {}; this.demoras = []; this.fechado = false; }
    chama(n, v) { if (!this.fechado && this.ao[n]) this.ao[n](v); }
    /* Tempo de ida e volta, em ms: a menor das últimas medidas */
    demora(ms) { if (ms >= 0 && ms < 5000) { this.demoras.push(ms); if (this.demoras.length > 8) this.demoras.shift(); this.chama('mediu'); } }
    get rtt() { return this.demoras.length ? Math.min(...this.demoras) : null; }
  }

  class CanalSala extends Canal {
    constructor(sala, dono) {
      super(); this.s = sala; this.dono = dono; this.par = null; this.ult = null; this.txt = ''; this.q = null; this.foi = null; this.cheia = null;
      this.tira = sala.onPeers(({ peers }) => this.gente(peers), () => { this.chama('cai', 'A sala fechou.'); });
      this.pulso = setInterval(() => { this.minha.pi = Math.round(agora()); sala.presence({ pi: this.minha.pi }).catch(() => {});
        if (this.foi && agora() - this.foi > DESISTE * 1000) { if (this.dono) this.solta(); else this.chama('cai', 'A sala fechou.'); }
        else if (this.cheia && agora() - this.cheia > (DESISTE + 3) * 1000) this.chama('cai', 'Essa sala já tem dois jogadores.'); }, 1000);
    }
    ficha(m) { Object.assign(this.minha, m); this.s.presence(m).catch(() => {}); }
    /* O cartão inteiro tem de caber em 4 KiB: se apertar, vão menos eventos repetidos */
    quadro(q) { while (q && q.e && q.e.length > 6 && JSON.stringify(q).length > 2700) q.e = q.e.slice(Math.ceil(q.e.length / 3)); this.s.presence({ q }).catch(() => {}); }
    /* Libera a vaga para outra pessoa */
    solta() { this.par = null; this.foi = null; this.txt = ''; this.ult = null; this.ficha({ par: null }); this.chama('vago'); this.gente(this.s.peers()); }
    gente(todos) {
      if (this.fechado) return; const g = todos.filter((p) => !p.sameTab && p.kind === 'viewer' && p.presence && p.presence.v != null && (!p.presence.x || p.peer === this.par)), eu = todos.find((p) => p.sameTab);
      let o = this.par && g.find((p) => p.peer === this.par);
      if (!o && !this.par) { o = this.dono ? g.find((p) => !p.presence.d) : g.find((p) => p.presence.d); if (o) { this.par = o.peer; if (this.dono) this.ficha({ par: o.peer }); } }
      if (!o) { if (this.par && !this.foi) { this.foi = agora(); this.chama('some'); } return; }
      if (this.foi) { this.foi = null; this.chama('volta'); }
      const f = o.presence; if (f === this.ult) return; this.ult = f;
      // vaga ocupada: espera um pouco, porque pode ser a minha, de antes de recarregar a página
      if (!this.dono) { if (eu && typeof f.par === 'string' && f.par !== eu.peer) { if (!this.cheia) this.cheia = agora(); return; } this.cheia = null; }
      const { q, pi, po, ...resto } = f;
      if (typeof pi === 'number' && pi !== this.pi) { this.pi = pi; this.s.presence({ po: [pi, Math.round(agora())] }).catch(() => {}); }
      if (Array.isArray(po) && po[0] !== this.po) { this.po = po[0]; if (po[0] === this.minha.pi) this.demora(agora() - po[0]); }
      if (q && q !== this.q) { this.q = q; this.chama('quadro', q); }
      const t = JSON.stringify(resto); if (t !== this.txt) { this.txt = t; this.chama('ficha', resto); if (resto.x && this.dono && !this.fechado) this.solta(); }
    }
    sai() { if (this.fechado) return; this.ficha({ x: 1, q: null }); this.fechado = true; clearInterval(this.pulso); this.tira(); setTimeout(() => this.s.leave().catch(() => {}), 250); }
  }

  /* Dois canais de dados: um que garante a entrega (ficha) e um que prefere a
   * pressa (quadros). */
  class CanalFio extends Canal {
    constructor(pc) {
      super(); this.pc = pc; this.visto = agora(); this.ligado = false;
      this.a = pc.createDataChannel('ficha', { negotiated: true, id: 0 }); this.b = pc.createDataChannel('quadro', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
      this.pronto = new Promise((ok) => { let n = 0; for (const c of [this.a, this.b]) c.addEventListener('open', () => { if (++n === 2) { this.ligado = true; this.visto = agora(); ok(this); } }); });
      this.a.addEventListener('message', (e) => this.chegou(e, true)); this.b.addEventListener('message', (e) => this.chegou(e, false)); this.a.addEventListener('close', () => { this.chama('some'); this.chama('cai', 'A ligação com o rival caiu.'); });
      this.pulso = setInterval(() => { if (!this.ligado) return; this.manda(this.b, { t: 'p', em: Math.round(agora()) }); const q = agora() - this.visto > 3000; if (q !== this.quieto) { this.quieto = q; this.chama(q ? 'some' : 'volta'); } if (agora() - this.visto > (DESISTE + 5) * 1000) this.chama('cai', 'A ligação com o rival caiu.'); }, 1000);
    }
    manda(c, o) { if (c.readyState !== 'open' || (c === this.b && c.bufferedAmount > 24000)) return; try { c.send(JSON.stringify(o)); } catch (e) { /* fila cheia: o próximo quadro resolve */ } }
    chegou(e, certo) {
      if (typeof e.data !== 'string' || e.data.length > 9000) return; let o; try { o = JSON.parse(e.data); } catch (x) { return; } if (!o || typeof o !== 'object') return; this.visto = agora();
      if (o.t === 'p') this.manda(this.b, { t: 'r', em: o.em }); else if (o.t === 'r') this.demora(agora() - o.em); else if (o.t === 'f' && certo) this.chama('ficha', o.f); else if (o.t === 'q') this.chama('quadro', o.q);
    }
    ficha(m) { for (const k in m) if (m[k] === null) delete this.minha[k]; else this.minha[k] = m[k]; this.manda(this.a, { t: 'f', f: this.minha }); }
    quadro(q) { if (q) this.manda(this.b, { t: 'q', q }); }
    sai() { if (this.fechado) return; this.ficha({ x: 1 }); this.fechado = true; clearInterval(this.pulso); setTimeout(() => { try { this.pc.close(); } catch (e) { /* já fechou */ } }, 300); }
  }

  /* --------------------------------------------------- convite em texto (SDP) ---
   * Uma ligação só de dados precisa de pouca coisa: senha, impressão digital e
   * endereços. O convite leva isso, e cada ponta remonta a descrição inteira. */
  const STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];
  const b64 = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), de64 = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const VALE_MIN = 720, minuto = () => Math.floor(Date.now() / 60000); // convite de ontem, achado na conversa, não liga mais
  function dobra(sdp, tipo, internet, de) {
    const pega = (r) => (sdp.match(r) || [])[1] || '', cand = [];
    for (const l of sdp.split(/\r?\n/)) { const m = l.match(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/i); if (m && cand.length < 6) cand.push([m[1].replace(/^([0-9a-f-]{36})\.local$/i, (x, u) => '~' + u.replace(/-/g, '')), +m[2], m[3].toLowerCase() === 'host' ? 0 : 1]); }
    const fp = pega(/a=fingerprint:sha-256 ([0-9A-F:]+)/i).split(':').map((x) => String.fromCharCode(parseInt(x, 16))).join('');
    return `PELEJA${tipo === 'offer' ? 'C' : 'R'}.` + b64(JSON.stringify([VERSAO, pega(/a=ice-ufrag:(\S+)/), pega(/a=ice-pwd:(\S+)/), b64(fp), cand, internet ? 1 : 0, pega(/a=setup:(\S+)/), pega(/a=mid:(\S+)/) || '0', minuto(), de || ''])) + '.'; // o ponto fecha o código: pode vir texto depois
  }
  /* Devolve { tipo, o } ou null. Só aceita formatos conhecidos, para nada estranho entrar na descrição. */
  function abreConvite(txt) {
    const m = String(txt).replace(/\s+/g, '').match(/PELEJA([CR])\.([A-Za-z0-9_-]{60,1600})/); if (!m) return null;
    try {
      const [v, u, p, f, c, net, setup, mid, min, de] = JSON.parse(de64(m[2])), fp = de64(f); if (v !== VERSAO) return { tipo: 'velho' }; if (!(Math.abs(minuto() - min) < VALE_MIN)) return { tipo: 'passou' };
      if (!/^[A-Za-z0-9+/]{4,256}$/.test(u) || !/^[A-Za-z0-9+/]{22,256}$/.test(p) || fp.length !== 32 || !/^[A-Za-z0-9]{1,16}$/.test(mid) || !/^(actpass|active|passive)$/.test(setup) || !Array.isArray(c)) return null;
      const cand = c.slice(0, 6).map(([ip, porta, tipo]) => { ip = String(ip); if (/^~[0-9a-f]{32}$/i.test(ip)) ip = ip.slice(1).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') + '.local'; else if (!/^[0-9a-f:.]{3,45}$/i.test(ip)) return null; porta = int(porta, 65535); return porta ? { ip, porta, tipo: tipo ? 'srflx' : 'host' } : null; }).filter(Boolean);
      return { tipo: m[1] === 'C' ? 'offer' : 'answer', internet: !!net, u, p, fp: Array.from(fp, (x) => x.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':'), cand, setup, mid, de: String(de || '') };
    } catch (e) { return null; }
  }
  const linhaCand = (c, i, volta) => `candidate:${i + 1 + (volta || 0) * 10} 1 udp ${(c.tipo === 'host' ? 2122260223 : 1686052607) - i} ${c.ip} ${c.porta} typ ${c.tipo}${c.tipo === 'srflx' ? ' raddr 0.0.0.0 rport 0' : ''}`;
  const desdobra = (o) => ({ type: o.tipo, sdp: ['v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', `a=group:BUNDLE ${o.mid}`, 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', `a=ice-ufrag:${o.u}`, `a=ice-pwd:${o.p}`, 'a=ice-options:trickle', `a=fingerprint:sha-256 ${o.fp}`, `a=setup:${o.setup}`, `a=mid:${o.mid}`, 'a=sctp-port:5000', 'a=max-message-size:262144', ...o.cand.map((c, i) => 'a=' + linhaCand(c, i)), ''].join('\r\n') });

  const novoPc = (internet) => new RTCPeerConnection({ iceServers: internet ? [{ urls: STUN }] : [] });
  const juntaEnderecos = (pc, ms) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
  const Fio = {
    async convida(internet) {
      const pc = novoPc(internet), canal = new CanalFio(pc); await pc.setLocalDescription(await pc.createOffer()); await juntaEnderecos(pc, internet ? 4000 : 2500);
      return { pc, canal, codigo: dobra(pc.localDescription.sdp, 'offer', internet), responde: (o) => pc.setRemoteDescription(desdobra(o)), senha: (pc.localDescription.sdp.match(/a=ice-ufrag:(\S+)/) || [])[1] };
    },
    async aceita(o) {
      /* Quem aceita fica no papel passivo e espera o cumprimento (DTLS) do outro lado.
       * Se puxasse a conversa, o convite ficaria preso à primeira página que o abriu,
       * e recarregar a aba ou abrir o link duas vezes estragaria tudo. */
      const pc = novoPc(o.internet), canal = new CanalFio(pc); await pc.setRemoteDescription(desdobra(Object.assign({}, o, { setup: 'active' }))); await pc.setLocalDescription(await pc.createAnswer()); await juntaEnderecos(pc, o.internet ? 4000 : 2500);
      // a resposta volta por mensagem, sem pressa: continua batendo na porta até o convite ser fechado do outro lado
      let volta = 0; const CADA = 7000, VEZES = 90, t = setInterval(() => { if (canal.ligado || canal.fechado || ++volta > VEZES) { clearInterval(t); return; } o.cand.forEach((c, i) => pc.addIceCandidate({ candidate: linhaCand(c, i, volta), sdpMid: o.mid, sdpMLineIndex: 0 }).catch(() => {})); }, CADA);
      return { pc, canal, codigo: dobra(pc.localDescription.sdp, 'answer', o.internet, o.u), dura: CADA * VEZES };
    },
  };

  /* ================================================================== estado === */
  const R = { modo: null, room: null, canal: null, papel: null, eu: null, ele: null, k: 0, placar: [0, 0], sessao: null, codigo: '', sumiu: false, rapida: false, conv: null, gente: 0 };
  const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', sorteiaCodigo = () => { const b = new Uint32Array(5); crypto.getRandomValues(b); return Array.from(b, (x) => LETRAS[x % LETRAS.length]).join(''); };
  const meuNome = (papel) => nomeLimpo(S.d.online.nome, papel === 'dono' ? 'Mandante' : 'Visitante'), naTela = (...n) => !$('#telas').hidden && PJ.UI.atual && n.includes(PJ.UI.atual.nome);
  /* Redesenha sem atrapalhar quem está digitando: o texto e o cursor voltam para o lugar */
  function redesenha(...n) {
    if (!naTela(...n)) return; const a = document.activeElement, k = a && a.matches('input.texto') && a.dataset.k, v = k && [a.value, a.selectionStart, a.selectionEnd]; refaz();
    const b = document.activeElement; if (k && b && b.dataset.k === k) { b.value = v[0]; b.setSelectionRange(v[1], v[2]); }
  }

  /* Descobre uma vez só por onde dá para jogar */
  let procura = null;
  function ambiente() {
    return procura || (procura = (async () => {
      if (!(window.claude && window.claude.use)) { R.modo = window.RTCPeerConnection ? 'fio' : 'nada'; return R.modo; }
      R.modo = 'busca'; let r = null; try { r = await window.claude.use('room'); } catch (e) { r = null; }
      if (r) { R.room = r; R.modo = 'sala'; r.onPeers(({ peers }) => { const n = peers.filter((p) => !p.sameTab && p.kind === 'viewer').length; if (n !== R.gente) { R.gente = n; redesenha('online'); } }, () => { R.modo = 'nada'; R.room = null; redesenha('online'); }); } else R.modo = 'nada';
      redesenha('online'); return R.modo;
    })());
  }

  /* Senta na sala com um canal já aberto */
  function senta(canal, papel, o) {
    o = o || {}; Object.assign(R, { canal, papel, ele: null, k: 0, placar: [0, 0], sessao: null, codigo: o.codigo || '', sumiu: false, rapida: !!o.rapida, conv: null, novato: !S.d.online.nome });
    const c = S.d.ultimo.char, ult = S.d.vistos.online || {}; R.eu = { v: VERSAO, n: meuNome(papel), c, ok: o.rapida ? 1 : 0 }; if (papel === 'dono') Object.assign(R.eu, { d: 1, r: o.r || (tem(REGRAS, ult.r) ? ult.r : regraBase(c)), ar: CAMPOS.has(ult.ar) && !o.rapida ? ult.ar : sorteiaCampo() });
    canal.ao = { ficha: chegouFicha, mediu: () => { const e = $('#ligacao'); if (e) e.textContent = ligacao(); }, quadro: (q) => { if (R.sessao) R.sessao.recebe(q); }, some: () => { R.sumiu = true; redesenha('sala'); }, volta: () => { R.sumiu = false; redesenha('sala'); }, vago: () => { R.sumiu = false; if (!R.ele) return; R.ele = null; R.placar = [0, 0]; if (naTela('resultado')) avisa('O rival saiu da sala'); if (!R.sessao) publica({ ok: 0 }); redesenha('sala'); }, cai };
    adianta(); canal.ficha(R.eu); if (canal.gente) canal.gente(canal.s.peers()); vai('sala', null, { troca: naTela('convite', 'sala') });
  }
  const ligacao = () => { const ms = R.canal ? R.canal.rtt : null; return ms == null ? '' : `ligação ${ms < 70 ? 'ótima' : ms < 140 ? 'boa' : ms < 230 ? 'regular' : 'ruim'}, ${Math.round(ms)}\u00A0ms`; };
  function publica(m) { Object.assign(R.eu, m); if (R.canal) R.canal.ficha(m); if (m.c || m.ar) adianta(); }
  /* As imagens de quem está na sala e do campo escolhido vão descendo enquanto se conversa */
  function adianta() { const { eu, ele } = R, d = R.papel === 'dono' ? eu : ele; Ar.garante([eu.c, ele && ele.c].filter(Boolean), d ? [d.ar] : []); }
  function cai(motivo) { const eraJogo = !!R.sessao, c = R.canal; if (eraJogo) interrompe(motivo); R.canal = null; R.ele = null; if (c) c.sai(); if (!eraJogo) avisa(motivo); if (naTela('sala')) vai('online', null, { troca: true }); }
  function levanta() { sairDaFila(); const c = R.canal; R.canal = null; R.ele = null; R.sessao = null; if (c) c.sai(); }

  function chegouFicha(bruta) {
    const f = leFicha(bruta), antes = R.ele; if (!f) return; if (f.v !== VERSAO) { cai('As duas pontas estão com versões diferentes do jogo. Recarreguem a página.'); return; }
    // quem chega a uma sala que já teve peleja acerta a conta das partidas com o dono
    if (R.papel === 'visita' && !antes && f.p && R.eu.ok !== f.p.k) R.k = f.p.k;
    R.ele = f; R.sumiu = false; if (!antes || antes.c !== f.c || antes.ar !== f.ar) adianta();
    // quem abriu o link pela primeira vez ainda não escolheu ninguém: não entra igual a quem convidou
    if (!antes && R.papel === 'visita' && R.novato && f.c === R.eu.c) publica({ c: PJ.CHARS.find((c) => c.livre && c.id !== f.c).id });
    if (f.x) { // saiu porque quis
      if (R.sessao) wo(); else if (naTela('resultado')) avisa(`${f.n} saiu da sala`); R.ele = null; if (R.papel === 'visita' || R.canal instanceof CanalFio) { const c = R.canal; R.canal = null; if (c) c.sai(); if (naTela('sala')) { avisa(`${f.n} saiu da sala`); vai('online', null, { troca: true }); } } else { publica({ ok: 0 }); redesenha('sala'); } return;
    }
    if (R.papel === 'visita' && antes && !R.sessao && (antes.r !== f.r || antes.ar !== f.ar) && R.eu.ok) publica({ ok: 0 }); // a regra mudou: confirma de novo
    if (!antes && naTela('sala')) som('conquista'); if (naTela('resultado') && f.ok > R.k && !(antes && antes.ok > R.k)) avisa(`${f.n} quer revanche`, A.cabeca(f.c, 44));
    if (R.sessao && R.papel === 'visita' && f.fim && f.fim.k === R.k) termina(f.fim); else tentaComecar(); redesenha('sala');
  }

  /* Os dois prontos para a peleja seguinte: o dono sorteia e avisa */
  function tentaComecar() {
    const { eu, ele, k } = R; if (!eu || !ele || R.sessao) return;
    if (R.papel === 'dono') {
      if (eu.ok !== k + 1 || ele.ok !== k + 1 || !naTela('sala')) return;
      const p = { k: k + 1, s: Math.floor(Math.random() * 4e9) + 1, r: eu.r, ev: eventoDe(eu.c, ele.c).id, ar: eu.ar, c: [eu.c, ele.c], n: [eu.n, ele.n] }; publica({ p, fim: null }); entraEmCampo(p);
    } else if (ele.p && ele.p.k === k + 1 && eu.ok === k + 1) entraEmCampo(ele.p);
  }

  /* ================================================================== peleja === */
  async function entraEmCampo(p) {
    R.k = p.k; const canal = R.canal;
    /* A imagem quase sempre já desceu na sala. Se não, ganha um tempinho: depois
     * dele a peleja começa do mesmo jeito, para as duas pontas não se perderem, e
     * o App põe a figura em cena quando ela chegar. */
    if (!Ar.pronto(p.c, [p.ar])) {
      const some = PJ.UI.carregando ? PJ.UI.carregando('Entrando em campo…') : null; await Ar.garante(p.c, [p.ar], 1600); if (some) some();
      if (R.canal !== canal || R.k !== p.k || !R.ele || R.sessao) return; // alguém saiu enquanto isso
    }
    const lado = R.papel === 'dono' ? 0 : 1, rtt = canal.rtt == null ? 90 : canal.rtt;
    const J = PJ.App.comeca({ id: 'online', c: {}, p, modo: null, cfg: montaCfg(p), meu: lado, rotulos: p.n, rede: { quadro, menu } });
    R.sessao = lado === 0 ? new PJ.Net.Dono(J.m, { k: p.k, cada: R.canal instanceof CanalSala ? 2 : 4, atraso: Math.max(2, Math.min(5, Math.round(rtt * 0.06))) }) : new PJ.Net.Visita(J.m, { k: p.k, largada: Math.round(rtt * 0.12) + 8 });
    R.sessao.aoPasso = (m) => J.fita.passo(m); R.mandou = 0; R.parou = 0; PJ.App.voz(`Partida contra ${p.n[1 - lado]}`);
  }

  function quadro(dt) {
    const J = PJ.App.J, s = R.sessao; if (!s) return; const m = J.m, dono = R.papel === 'dono';
    for (const e of s.anda(dt, () => Mt.paraBits(J.menu ? null : I.ler(0)))) { try { PJ.App.evento(e); } catch (x) { /* evento estranho não derruba o jogo */ } if (e.e === 'gol') J.fita.pronto = null; }
    const t = agora(); if (t - R.mandou >= (dono && R.canal instanceof CanalFio ? 30 : 15)) { const q = s.quadro(); if (q) { R.canal.quadro(q); R.mandou = t; } }
    if (dono && m.acabou) { const r = m.result, f = { k: R.k, vencedor: r.vencedor, motivo: r.motivo, placar: r.placar, morteSubita: r.morteSubita, maiorRali: m.maiorRali, stats: m.stats.map((x) => { const o = {}; for (const c of CONTA) if (x[c]) o[c] = Math.round(x[c]); return o; }) }; publica({ fim: f }); R.canal.quadro(null); termina(leFim(f)); return; }
    parado(s.esperando || s.t < 0, s.calado); if (!R.sessao) return; // a espera pode ter encerrado a peleja
    PJ.App.clima(m, dt); s.mostra(() => PJ.App.desenha(dt));
  }

  /* Rede em silêncio: avisa, espera um pouco e, se não voltar, encerra sem punir ninguém */
  function parado(sim, ha) {
    const el = $('#espera'); if (!sim) { if (!el.hidden) el.hidden = true; return; } if (ha < 0.6) return;
    if (el.hidden) { el.replaceChildren(h('b', null, R.ele && R.ele.a ? `${R.ele.n} saiu da aba` : `Esperando ${R.ele ? R.ele.n : 'o rival'}`), h('span', null, '')); el.hidden = false; }
    el.lastChild.textContent = `A partida volta sozinha. Encerra em ${Math.max(0, Math.ceil(DESISTE - ha))} s.`; if (ha > DESISTE) interrompe('A ligação com o rival caiu.');
  }
  function fechaPeleja() { const J = PJ.App.J; R.sessao = null; $('#espera').hidden = true; PJ.UI.fechaTudo(); if (J) J.menu = false; PJ.App.fechaCampo(); }
  function interrompe(motivo) { if (!R.sessao) return; fechaPeleja(); publica({ ok: 0 }); avisa(motivo, null, 'A partida não contou para ninguém.'); if (R.canal && R.papel === 'dono') vai('sala', null, { troca: true }); else { levanta(); vai('online', null, { troca: true }); } }

  function menu() {
    const J = PJ.App.J; if (!J || J.menu) return; J.menu = true; I.desliga();
    abre([h('h2', null, 'Partida online'), h('p', null, 'O jogo continua enquanto este menu está aberto.'), h('div.pilha', null, bt('Voltar ao jogo', () => fecha(), 'amarelo', { 'data-foco': true }), bt('Desistir', async () => { if (await pergunta('Desistir da partida?', 'O rival leva a vitória.', 'Desistir')) desiste(); }, 'papel'))],
      { rotulo: 'Partida online', cls: 'pequena', aoFechar: () => { if (PJ.App.J !== J || !R.sessao) return; J.menu = false; I.liga('um', menu); } });
  }
  function desiste() { if (!R.sessao) return; const lado = R.sessao.lado, m = PJ.App.J.m; R.sessao.saiu = true; const c = R.canal; R.canal = null; c.sai(); termina(leFim({ k: R.k, vencedor: 1 - lado, motivo: 'tempo', placar: m.score, stats: m.stats, maiorRali: m.maiorRali }), 'desisti'); }
  const wo = () => { const m = PJ.App.J.m, lado = R.sessao.lado; termina(leFim({ k: R.k, vencedor: lado, motivo: 'tempo', placar: m.score, stats: m.stats, maiorRali: m.maiorRali }), 'wo'); };

  /* Resultado: pontos da temporada, contos e volta para a sala */
  function termina(r, como) {
    const J = PJ.App.J, s = R.sessao; if (!J || !s || !r) return; const m = J.m, lado = s.lado, p = J.p, gols = J.fita.gols.slice(); fechaPeleja();
    Object.assign(m, { result: Object.assign({ surv: null, hp: [1, 1] }, r), score: r.placar.slice(), stats: r.stats, maiorRali: r.maiorRali, surv: null });
    const res = r.vencedor < 0 ? 'e' : r.vencedor === lado ? 'v' : 'd', pt = S.pontua(res), dif = pt.agora - pt.antes, eu = { result: Object.assign({}, m.result, { vencedor: r.vencedor < 0 ? -1 : r.vencedor === lado ? 0 : 1 }), score: lado ? [r.placar[1], r.placar[0]] : r.placar, stats: lado ? [r.stats[1], r.stats[0]] : r.stats, players: lado ? [m.players[1], m.players[0]] : m.players, maiorRali: r.maiorRali, surv: null };
    const rec = S.recebe(S.fechaPartida(eu, { mult: p.r === 'evento' ? 1.5 : 1.2 })); if (r.vencedor >= 0) R.placar[r.vencedor === lado ? 0 : 1]++; publica({ ok: 0 }); if (PJ.Nuvem && PJ.Nuvem.placar) PJ.Nuvem.placar();
    const texto = `${dif ? `${dif > 0 ? '+' : '−'}${Math.abs(dif)} ${Math.abs(dif) === 1 ? 'ponto' : 'pontos'} na temporada.` : 'Seus pontos não mudaram.'} Divisão ${pt.div.nome}, ${pt.agora} no total.`;
    const ap = { titulo: como === 'wo' ? 'O rival desistiu' : como === 'desisti' ? 'Você desistiu' : pt.subiu > 0 ? `Subiu para a ${pt.div.nome}!` : res === 'v' ? 'Vitória' : res === 'd' ? 'Derrota' : 'Empate', texto, fim: true, taca: pt.subiu > 0 };
    PJ.Audio.toca(res === 'v' ? 'vitoria' : res === 'd' ? 'derrota' : 'volta');
    const acoes = como || !R.canal ? [bt('Voltar ao online', () => { if (R.canal && R.papel === 'dono') vai('sala', null, { troca: true }); else { levanta(); vai('online', null, { troca: true }); } }, 'amarelo', { 'data-foco': true })]
      : [bt('Revanche', () => revanche(true), 'amarelo', { 'data-foco': true }), bt('Trocar de cabeçudo', () => revanche(false), 'papel'), bt('Sair da sala', () => { levanta(); vai('online', null, { troca: true }); }, 'papel')];
    vai('resultado', { m, id: 'online', c: {}, ap, rec, p, gols, online: { lado, nomes: p.n, acoes } }, { troca: true });
  }
  function revanche(pronto) { if (!R.canal) { avisa('O rival saiu da sala'); vai('online', null, { troca: true }); return; } if (pronto) publica({ ok: R.k + 1 }); vai('sala', null, { troca: true }); tentaComecar(); }

  /* ================================================== sala por código e fila === */
  const erroSala = (e) => ({ not_permitted: 'Esta página não deixou abrir a sala.', limit_reached: 'Salas demais abertas. Tente daqui a pouco.' }[e && e.code] || 'Não deu para ligar agora. Tente de novo.');
  async function criaSala() { const codigo = sorteiaCodigo(); try { senta(new CanalSala(await R.room.join('sala-' + codigo.toLowerCase()), true), 'dono', { codigo }); } catch (e) { avisa(erroSala(e)); } }
  async function entraSala(txt) { const codigo = String(txt).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (codigo.length !== 5) { som('nega'); avisa('O código tem 5 letras ou números'); return; } try { senta(new CanalSala(await R.room.join('sala-' + codigo.toLowerCase()), false), 'visita', { codigo }); } catch (e) { avisa(erroSala(e)); } }

  /* Partida rápida. Todos na fila fazem a mesma conta: quem espera há mais tempo
   * com a mesma regra joga junto. O par só vale quando um aponta para o outro. */
  function entraNaFila(r) {
    sairDaFila(); const F = R.fila = { r, t: Date.now(), alvo: null, desde: agora() }; const diz = () => R.room.presence({ f: { v: VERSAO, t: F.t, r, a: F.alvo } }).catch(() => {}); diz();
    F.tira = R.room.onPeers(({ peers }) => {
      const eu = peers.find((p) => p.sameTab), ok = (p) => { const f = p.presence.f; return p.kind === 'viewer' && f && typeof f === 'object' && f.v === VERSAO && f.r === r && Number.isFinite(f.t); }; if (!eu || R.fila !== F || F.casou) return;
      const l = peers.filter((p) => p.sameTab || (ok(p) && (!p.presence.f.ja || p.presence.f.a === eu.peer))).map((p) => ({ p, t: p.sameTab ? F.t : p.presence.f.t })).sort((a, b) => a.t - b.t || (a.p.peer < b.p.peer ? -1 : 1)), par = l[l.findIndex((x) => x.p === eu) ^ 1];
      const alvo = par ? par.p.peer : null; if (alvo !== F.alvo) { F.alvo = alvo; diz(); }
      if (par && par.p.presence.f.a === eu.peer) casa(F, eu.peer, alvo);
    }, () => { sairDaFila(); avisa(erroSala()); if (naTela('sala')) vai('online', null, { troca: true }); });
    vai('sala');
  }
  async function casa(F, eu, ele) {
    if (F.casou) return; F.casou = true; R.room.presence({ f: { v: VERSAO, t: F.t, r: F.r, a: ele, ja: 1 } }).catch(() => {}); const dono = eu < ele; let x = 0, y = 0; for (const c of dono ? eu + ele : ele + eu) { x = (Math.imul(x, 31) + c.charCodeAt(0)) >>> 0; y = (Math.imul(y, 131) + c.charCodeAt(0)) >>> 0; }
    try { const s = await R.room.join(`par-${x.toString(36)}-${y.toString(36)}`); if (R.fila !== F) { s.leave(); return; } F.tira(); R.fila = null; senta(new CanalSala(s, dono), dono ? 'dono' : 'visita', { rapida: true, r: F.r }); setTimeout(() => R.room.presence({ f: null }).catch(() => {}), 4000); }
    catch (e) { sairDaFila(); avisa(erroSala(e)); if (naTela('sala')) vai('online', null, { troca: true }); }
  }
  function sairDaFila() { const F = R.fila; R.fila = null; if (F && F.tira) F.tira(); if (F && R.room) R.room.presence({ f: null }).catch(() => {}); }

  /* =================================================================== telas === */
  async function copia(txt, campo, dica) {
    try { await navigator.clipboard.writeText(txt); avisa('Copiado', null, dica); return; } catch (e) { /* tenta do jeito antigo */ }
    if (campo) { campo.focus(); campo.select(); try { if (document.execCommand('copy')) { avisa('Copiado', null, dica); return; } } catch (e) { /* sem permissão */ } } avisa('Copie o texto selecionado');
  }
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], mesNome = (m) => { const [a, b] = String(m).split('-'); return `${MESES[+b - 1] || ''} de ${a}`; };

  function temporada() {
    const o = S.temporada(), d = S.divisao(o.pontos), q = d.ate ? (o.pontos - d.de) / (d.ate - d.de) : 1;
    return h('div.folha', null, h('h2', null, `Temporada de ${mesNome(o.mes)}`), h('p.divisao', null, h('b', null, `Divisão ${d.nome}`), h('span', null, d.ate ? `${o.pontos} de ${d.ate} pontos` : `${o.pontos} pontos`)), h('div.barra', { role: 'img', 'aria-label': d.ate ? `Faltam ${d.ate - o.pontos} pontos para subir` : 'Última divisão' }, h('i.mais', { style: { width: Math.round(q * 100) + '%' } })),
      h('p.miudo', null, o.v + o.e + o.d ? `${o.v} ${o.v === 1 ? 'vitória' : 'vitórias'}, ${o.e} ${o.e === 1 ? 'empate' : 'empates'}, ${o.d} ${o.d === 1 ? 'derrota' : 'derrotas'}. ` : '', 'Vitória vale 25 pontos, empate 5, derrota tira 15. Na virada do mês, metade fica.'),
      o.hist.length ? h('ul.lista', null, o.hist.slice(0, 4).map((x) => h('li', null, `${mesNome(x.mes)}: ${x.div}, ${x.pontos} pontos`))) : null);
  }
  function cartao() {
    const c = S.d.ultimo.char, muda = (e) => { S.d.online.nome = nomeLimpo(e.target.value, ''); S.grava(); };
    return h('div.folha', null, h('h2', null, 'Seu cartão'), h('div.versus', null, h('label.campo', null, h('span.rot', null, 'Apelido'), h('input.texto', { type: 'text', id: 'apelido', 'data-k': 'apelido', maxlength: 14, autocomplete: 'nickname', placeholder: 'Cabeçudo', value: S.d.online.nome || '', oninput: muda })), T.meuBoneco(c, async () => { const x = await escolheChar('Quem vai jogar?', { valor: c }); if (x) { S.d.ultimo.char = x; S.grava(); refaz(); } })));
  }

  Telas.online = (arg) => {
    ambiente(); const m = R.modo, eu = S.d.ultimo.char, ult = (S.d.vistos.online || {}).r, r = arg.r || (tem(REGRAS, ult) ? ult : regraBase(eu)), capa = h('aside.capa', null, A.capa('online', 300), h('p', null, 'Um contra um, de longe, com gente dos times ou do folclore. Todo mundo entra com atributos de fábrica: treino, equipamento, mascote e encanto ficam de fora.')); let jeito;
    if (m === 'sala') jeito = [
      h('div.folha', null, h('h2', null, 'Partida rápida'), h('p', null, R.gente ? `Tem mais ${R.gente} ${R.gente === 1 ? 'pessoa' : 'pessoas'} com o jogo aberto agora.` : 'Só você está com o jogo aberto agora. Mande o endereço desta página para alguém.'), T.segmento('Regra', Object.entries(REGRAS), r, (v) => { arg.r = v; S.d.vistos.online = Object.assign({}, S.d.vistos.online, { r: v }); S.grava(); refaz(); }), linhaRegra(r, eu), h('div.linha', null, bt('Procurar rival', () => entraNaFila(r), 'amarelo', { 'data-foco': true, 'data-k': 'fila' }))),
      h('div.folha', null, h('h2', null, 'Sala com código'), h('p', null, 'Crie a sala e mande o código, ou entre com o código que recebeu.'), h('div.linha', null, bt('Criar sala', criaSala, 'tinta', { 'data-k': 'cria' }), h('form.linha', { onsubmit: (e) => { e.preventDefault(); entraSala(e.target.elements.codigo.value); } }, h('input.texto.cod', { type: 'text', name: 'codigo', id: 'codigo', 'data-k': 'codigo', maxlength: 7, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Código da sala', placeholder: 'Código' }), h('button.bt.papel', { type: 'submit' }, 'Entrar'))))];
    else if (m === 'fio') jeito = [h('div.folha', null, h('h2', null, 'Jogar com outra pessoa'), h('p', null, 'Não precisa de cadastro: um jogo se liga direto no outro. São três passos:'),
      h('ol.lista', null, h('li', null, 'Você convida e manda o link, por WhatsApp ou como preferir.'), h('li', null, 'A outra pessoa abre o link e manda a resposta de volta.'), h('li', null, 'Você cola a resposta aqui, e a sala abre nas duas telas.')),
      h('div.linha', null, bt('Convidar alguém', () => { R.conv = { papel: 'dono' }; vai('convite'); }, 'amarelo', { 'data-foco': true }), bt('Recebi um convite', () => { R.conv = { papel: 'visita' }; vai('convite'); }, 'papel')), h('p.miudo', null, h('b', null, 'Na sala '), 'quem convida escolhe a regra (Raiz, com poderes, Briga ou o evento da semana) e o campo.'))];
    else if (m === 'busca') jeito = [h('div.folha', null, h('h2', null, 'Ligando…'), h('p', null, 'Procurando a sala desta página.'))];
    else jeito = [h('div.folha', null, h('h2', null, 'Online indisponível aqui'), h('p', null, window.claude ? 'Nesta página, o online é só para quem entrou na conta e tem acesso a ela.' : 'Este navegador não tem WebRTC, que é o que liga os dois jogadores.'), h('div.linha', null, bt('Dois jogadores aqui mesmo', () => vai('modo', { id: 'dois' }), 'amarelo', { 'data-foco': true })))];
    return h('section.tela.t-modo.t-online', { 'data-campo': 'final' }, topo('Online'), h('div.duas', null, capa, h('div.corpo', null, jeito, cartao(), temporada(), PJ.Nuvem && PJ.Nuvem.tabela ? PJ.Nuvem.tabela() : null, h('p.miudo', null, m === 'sala' ? 'Pontos e divisão valem para esta página.' : 'Pontos e divisão ficam neste navegador. Não existe ranking mundial.'))));
  };

  /* --------------------------------------------------------- convite por link --- */
  const codigoNoLink = () => { try { const s = decodeURIComponent((location.hash || '').slice(1)); return s.startsWith('convite-') ? s.slice(8) : ''; } catch (e) { return ''; } };
  // link aberto com o jogo já na tela: o navegador só troca o fim do endereço, sem recarregar
  addEventListener('hashchange', () => { if (codigoNoLink()) location.reload(); });

  Telas.convite = () => {
    if (window.claude && window.claude.use) return Telas.online({});
    if (!R.conv) { const s = codigoNoLink(); R.conv = s ? { papel: 'visita', veio: s, link: s } : { papel: 'dono' }; }
    const C = R.conv, dono = C.papel === 'dono', web = /^https?:$/.test(location.protocol), miudo = (t) => h('p.miudo', null, t), passo = (t, ...x) => h('div.folha', null, h('h2', null, t), ...x);
    // o código fica no endereço: se o celular recarregar a aba, o convite abre de novo
    if (C.link) setTimeout(() => { if (R.conv === C && naTela('convite')) try { history.replaceState(null, '', '#convite-' + C.link); } catch (e) { /* moldura sem histórico */ } });

    /* A mensagem vai pronta para uma conversa. O jogo só lê o código do fim. */
    const recado = (txt) => (!dono ? `Minha resposta para a Peleja dos Cabeçudos. Copie esta mensagem inteira e cole na tela do convite, que ficou aberta no jogo:\n\n${txt}`
      : web ? `Vem jogar Peleja dos Cabeçudos comigo! Abra este link, copie a resposta que aparecer e mande de volta para mim:\n\n${location.href.split('#')[0]}#convite-${txt}`
        : `Vem jogar Peleja dos Cabeçudos comigo!\n1. Abra o jogo e toque em Online.\n2. Toque em “Recebi um convite” e cole esta mensagem inteira.\n3. Mande de volta a resposta que aparecer.\n\n${txt}`);
    const mensagem = (txt, nome) => {
      const a = h('textarea.convite', { readonly: true, rows: 5, 'aria-label': nome, onclick: (e) => e.target.select() }), manda = !!navigator.share && I.temToque(); a.value = recado(txt);
      return [a, h('div.linha', null, manda ? bt('Mandar por…', () => navigator.share({ text: a.value }).catch(() => {}), 'amarelo', { 'data-foco': true }) : null,
        bt('Copiar ' + nome.toLowerCase(), () => copia(a.value, a, 'Agora é só colar na conversa.'), manda ? 'papel' : 'amarelo', manda ? null : { 'data-foco': true }))];
    };
    /* Por que o texto não serve; vazio se serve */
    const problema = (o) => (!o ? 'Isso não parece completo. Copie a mensagem inteira.' : o.tipo === 'velho' ? 'Esse código é de outra versão do jogo. Recarreguem a página dos dois lados e façam outro convite.' : o.tipo === 'passou' ? 'Esse código já passou do tempo. Façam outro convite.'
      : !dono ? (o.tipo === 'offer' ? '' : 'Essa é uma resposta. Aqui vai o convite.') : o.tipo !== 'answer' ? 'Esse é o convite. Aqui vai a resposta que a outra pessoa mandou.' : o.de !== C.x.senha ? 'Essa resposta é de outro convite. Mande o convite de cima e peça a resposta dele.' : '');
    const cola = (rot, f) => {
      const a = h('textarea.convite', { rows: 4, 'aria-label': rot, placeholder: rot, 'data-foco': !dono, autocomplete: 'off', spellcheck: 'false' }), el = h('p.miudo.erro', { role: 'status' }, C.erro || ''), pode = navigator.clipboard && navigator.clipboard.readText; let ant = '';
      const le = () => { const v = a.value.trim(); if (v === ant) return; ant = v; const o = abreConvite(v); C.erro = o || v.length > 40 ? problema(o) : ''; el.textContent = C.erro; if (o && !C.erro) f(o); }; a.addEventListener('input', le);
      return [a, pode ? h('div.linha', null, bt('Colar', async () => { try { a.value = await navigator.clipboard.readText(); le(); if (!ant) avisa('Não tem nada copiado'); } catch (e) { a.focus(); avisa('Toque no quadro e escolha Colar'); } }, 'papel')) : null, el];
    };
    const falhou = (t) => { if (R.conv !== C) return; C.erro = t; C.fase = 'erro'; if (C.canal) C.canal.sai(); redesenha('convite'); };
    const liga = async (x) => { C.canal = x.canal; const c = await x.canal.pronto; if (R.conv === C) senta(c, C.papel); };
    let corpo;
    if (C.fase === 'erro') corpo = passo('Não ligou', h('p', null, C.erro), h('p', null, 'Algumas redes de empresa e planos de celular barram a ligação direta. No mesmo Wi-Fi quase sempre funciona. De longe, vale trocar de rede ou trocar quem convida.'), h('div.linha', null, bt(dono ? 'Fazer outro convite' : 'Abrir outro convite', () => { R.conv = { papel: C.papel }; refaz(); }, 'amarelo', { 'data-foco': true })));
    else if (C.fase === 'gera') corpo = passo(dono ? 'Montando o convite…' : 'Lendo o convite…', h('p', null, 'Leva uns segundos.'));
    else if (dono && !C.codigo) {
      const gera = async (net) => { C.fase = 'gera'; refaz(); try { const x = await Fio.convida(net); if (R.conv !== C) { x.canal.sai(); return; } C.x = x; C.codigo = x.codigo; C.perto = net && !abreConvite(x.codigo).cand.some((c) => c.tipo === 'srflx'); C.fase = ''; liga(x); redesenha('convite'); } catch (e) { falhou('Este navegador não conseguiu montar o convite.'); } };
      corpo = passo('Onde está a outra pessoa?', h('div.escolhas', null,
        h('div', null, bt('Longe, pela internet', () => gera(true), 'amarelo', { 'data-foco': true }), miudo('Cada um na sua casa, no computador ou no celular. Para um achar o outro, o jogo pergunta a um servidor público (STUN, do Google ou da Cloudflare) qual é o seu endereço na internet. Ele vê o seu IP, não vê a partida.')),
        h('div', null, bt('Na mesma rede', () => gera(false), 'papel'), miudo('No mesmo Wi-Fi ou no mesmo computador. Nada sai da sua rede.'))));
    } else if (dono) {
      const junta = async (o) => { C.fase = 'liga'; redesenha('convite'); try { await C.x.responde(o); } catch (e) { falhou('A resposta não bate com este convite.'); return; } await espera(25000); if (R.conv === C && !C.canal.ligado) falhou('Os dois jogos não se acharam.'); };
      corpo = [passo('1. Mande o convite', h('p', null, 'Vale para uma pessoa só. Ele leva o endereço da sua rede: mande direto para quem vai jogar, sem postar em lugar aberto.'), C.perto ? h('p.miudo.erro', null, 'Não deu para descobrir o seu endereço na internet. Este convite só deve funcionar na mesma rede.') : null, mensagem(C.codigo, 'Convite'), miudo('Deixe esta tela aberta. Se ela fechar ou recarregar, o convite deixa de valer.')),
        passo('2. Cole a resposta', C.fase === 'liga' ? h('p', null, 'Ligando os dois jogos… Leva uns segundos.') : [h('p', null, 'Quem abrir o convite vai mandar uma mensagem com um código. Copie a mensagem inteira e cole aqui.'), cola('Cole aqui a resposta', junta)])];
    } else if (!C.codigo) {
      const responde = async (o) => { C.fase = 'gera'; redesenha('convite'); try { const x = await Fio.aceita(o); if (R.conv !== C) { x.canal.sai(); return; } C.codigo = x.codigo; C.fase = ''; liga(x); redesenha('convite'); await espera(x.dura); if (!x.canal.ligado) falhou('A resposta não foi colada a tempo.'); } catch (e) { falhou('Esse convite não abriu neste navegador.'); } };
      if (C.veio) { const o = abreConvite(C.veio); C.veio = null; C.erro = problema(o); if (!C.erro) { setTimeout(() => responde(o)); C.fase = 'gera'; return Telas.convite(); } }
      corpo = passo('Cole o convite que você recebeu', h('p', null, 'Se veio um link, basta abrir o link. Se veio um texto, copie a mensagem inteira e cole aqui.'), cola('Cole aqui o convite', responde));
    } else corpo = passo('Falta mandar a resposta', h('p', null, 'O convite abriu. Agora mande esta mensagem para quem convidou: quando for colada lá, a sala abre sozinha nas duas telas.'), mensagem(C.codigo, 'Resposta'), miudo('Deixe esta tela aberta enquanto espera.'));
    return h('section.tela.t-online.t-convite', { 'data-campo': 'final' }, topo(dono ? 'Convidar' : 'Aceitar convite'), h('div.corpo.meia', null, corpo));
  };
  Telas.convite.volta = () => { const C = R.conv; R.conv = null; if (C && C.canal) C.canal.sai(); vai('online', null, { troca: true }); };

  /* -------------------------------------------------------------------- sala --- */
  Telas.sala = () => {
    if (!R.canal && !R.fila) return Telas.online({});
    if (R.fila) return h('section.tela.t-online', { 'data-campo': 'final' }, topo('Partida rápida'), h('div.corpo.meia', null, h('div.folha.procura', null, h('div.bola-gira', { 'aria-hidden': 'true' }, A.bola(84)), h('h2', null, 'Procurando rival'), h('p', null, `Regra: ${REGRAS[R.fila.r]}. Fica na fila até alguém entrar.`), h('div.linha', null, bt('Cancelar', () => Telas.sala.volta(), 'papel', { 'data-foco': true })))));
    const { eu, ele } = R, dono = R.papel === 'dono', regra = dono ? eu : ele, pronto = eu.ok === R.k + 1, quem = (c) => { const C = PJ.CHAR[c], t = PJ.timeDe(c); return t && t.tipo !== 'folclore' ? `${C.curto}, ${t.nome}` : C.nome; };
    const lado = (f, meu) => h('div.jogador' + (f && f.ok === R.k + 1 ? '.pronto' : ''), f ? T.cor(PJ.CHAR[f.c].papel) : null, f ? A.cabeca(f.c, 150, { vira: !meu, expr: f.ok === R.k + 1 ? 'grito' : 'normal' }) : h('div.vaga', { 'aria-hidden': 'true' }, '?'), h('b', null, meu ? f.n : f ? f.n : dono ? 'Vaga aberta' : 'Procurando a sala'), f ? h('span', null, quem(f.c)) : null, h('span', null, f ? (!meu && R.sumiu ? 'Sem sinal' : f.a ? 'Saiu da aba' : f.ok === R.k + 1 ? 'Pronto' : 'Escolhendo') : dono ? 'Esperando alguém' : 'Confira o código'));
    const ids = [eu.c, ele && ele.c], muda = (k) => (v) => { publica({ [k]: v, ok: 0 }); S.d.vistos.online = { r: R.eu.r, ar: R.eu.ar }; S.grava(); refaz(); };
    const troca = async () => { const x = await escolheChar('Quem vai jogar?', { valor: eu.c }); if (!x || !R.canal) return; S.d.ultimo.char = x; S.grava(); publica({ c: x, ok: 0 }); redesenha('sala'); };
    const apelido = R.novato ? h('div.folha', null, h('label.campo', null, h('span.rot', null, 'Seu apelido'), h('input.texto', { type: 'text', 'data-k': 'apelido', maxlength: 14, autocomplete: 'nickname', placeholder: eu.n, value: S.d.online.nome || '', oninput: (e) => { S.d.online.nome = nomeLimpo(e.target.value, ''); S.grava(); publica({ n: meuNome(R.papel) }); const b = $('.t-sala .jogador b'); if (b) b.textContent = R.eu.n; } }))) : null;
    return h('section.tela.t-online.t-sala', { 'data-campo': (regra || eu).ar || 'final' }, topo('Sala', { semContos: true }), h('div.corpo.meia', null,
      R.codigo && dono && !ele ? h('div.folha.codigo', null, h('p', null, 'Mande este código para quem vai jogar:'), h('strong', { 'aria-label': R.codigo.split('').join(' ') }, R.codigo), h('div.linha', null, bt('Copiar código', () => copia(R.codigo), 'amarelo', { 'data-foco': true, 'data-k': 'copia' }))) : null,
      h('div.folha', null, h('div.confronto', null, lado(eu, true), h('div.meio', null, h('strong', null, `${R.placar[0]} x ${R.placar[1]}`), h('span.miudo', { id: 'ligacao' }, ligacao())), lado(ele, false)),
        h('div.linha.centro', null, ele ? h('button.bt.enorme.' + (pronto ? 'papel' : 'amarelo'), { type: 'button', 'data-k': 'pronto', 'data-foco': true, 'aria-pressed': pronto ? 'true' : 'false', onclick: () => { som('clique'); publica({ ok: pronto ? 0 : R.k + 1 }); refaz(); tentaComecar(); } }, pronto ? 'Esperando o rival' : 'Pronto') : null, bt('Trocar de cabeçudo', troca, 'papel', { 'data-k': 'troca' }))),
      dono ? h('div.folha', null, T.segmento('Regra', Object.entries(REGRAS), eu.r, muda('r')), linhaRegra(eu.r, ...ids), T.campoDe({ arena: eu.ar }, muda('ar')), h('div.linha', null, bt('Sortear campo', () => muda('ar')(sorteiaCampo(eu.ar)), 'papel', { 'data-k': 'sorteia' }))) : ele ? h('div.folha', null, h('p', null, h('b', null, 'Campo: '), `${PJ.ARENA[regra.ar].nome}. ${PJ.ARENA[regra.ar].nota}`), linhaRegra(regra.r, ...ids), h('p.miudo', null, `${ele.n} escolhe a regra e o campo.`)) : null, apelido));
  };
  Telas.sala.volta = async () => { if (R.canal && R.ele && !(await pergunta('Sair da sala?', 'O rival fica sozinho.', 'Sair'))) return; levanta(); vai('online', null, { troca: true }); };

  /* Quem sai da aba avisa; quem fecha a página tenta avisar */
  document.addEventListener('visibilitychange', () => { if (R.canal) R.canal.ficha({ a: document.hidden ? 1 : null }); });
  addEventListener('pagehide', () => { if (R.canal) R.canal.ficha({ x: 1 }); });

  PJ.Rede = { VERSAO, R, EVENTOS, REGRAS, semana, eventoDe, sorteiaCampo, montaCfg, leFicha, Fio, abreConvite, criaSala, entraSala, entraNaFila, levanta, nomeLimpo, mesNome };
})(globalThis.PJ);
