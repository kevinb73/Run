// Minuit moins une : écran unique, redessiné à partir de la vue envoyée par le téléphone hôte.
import * as G from './engine.js';
import * as snd from './sound.js';
import { connect, ready } from './net.js';

const $ = (q) => document.querySelector(q);
const main = $('#view');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(`minuit.${k}`)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(`minuit.${k}`, JSON.stringify(v)); } catch { /* mémoire pleine ou navigation privée */ } };
const rand = (n, abc = 'abcdefghjkmnpqrstuvwxyz23456789') => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => abc[x % abc.length]).join('');

const myId = load('id') ?? rand(16); save('id', myId);
let me = load('me', { name: '', gage: '', qs: [] });
let net = null, host = null, code = null, v = null, vAt = 0, online = false, screen = 'home', dirty = false;
let draft = {}, kicked = new Set(), seen = {}, toastT, lock;

const toast = (t) => { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2800); };
const seat = () => (v && Object.hasOwn(v.alias, myId) ? v.alias[myId] : myId);
const pl = (id) => v.players.find((p) => p.id === id) ?? { name: '?', color: 0, lives: 0 };
const nm = (id) => `<b class="c${pl(id).color}">${esc(pl(id).name)}</b>`;
const names = (ids) => (ids.length ? ids.map(nm).join(', ') : 'personne');
const hello = () => ({ t: 'join', id: myId, name: me.name, qs: me.qs, gage: me.gage });

/* ---------- Partie : hôte et invités ---------- */
const newCode = () => rand(7);
function enter(c, state) {
  leaveRoom();
  code = c; screen = 'game'; v = null; kicked = new Set(); seen = {};
  history.replaceState(null, '', `#${c}`);
  if (state) { host = state; G.join(host, hello()); publish(); }
  net = connect(c, state ? onGuest : onHost, (ok) => { online = ok; if (ok) { if (host) publish(); else net?.send(hello()); } draw(); });
  wakeLock(); draw();
}
function leaveRoom() { net?.close(); net = null; host = null; v = null; code = null; online = false; }

function publish() {
  const now = Date.now();
  v = G.view(host, now); vAt = performance.now();
  net?.send({ t: 'v', v });
  save('host', { code, at: now, s: host });
  dirty = false; react(); draw();
}
function onGuest(m) {
  if (!m || typeof m.id !== 'string' || !host || kicked.has(m.id)) return;
  const id = G.seatOf(host, m.id), p = host.players.find((x) => x.id === id);
  seen[id] = Date.now();
  if (m.t === 'join' && G.join(host, m)) dirty = true;
  if (p && !p.on) { p.on = true; dirty = true; }
  if (m.t === 'claim' && G.claim(host, m.id, m.seat)) { seen[m.seat] = Date.now(); dirty = true; }
  if (m.t === 'act' && m.a && G.act(host, id, m.a, Date.now())) dirty = true;
  if (m.t === 'bye') { G.leave(host, id); dirty = true; }
  if (dirty) publish();
}
function onHost(m) { if (m?.t === 'v' && m.v) { v = m.v; vAt = performance.now(); react(); draw(); } }
function act(a) {
  a = { ...a, step: v.step };
  if (host) { if (G.act(host, seat(), a, Date.now())) publish(); } else net?.send({ t: 'act', id: myId, a });
}
let beat = 0;
setInterval(() => {
  const now = Date.now();
  if (host) {
    for (const p of host.players) {
      if (p.bot || p.id === seat()) continue;
      const on = now - (seen[p.id] ?? 0) < 8000;
      if (p.on !== on) { p.on = on; dirty = true; }
    }
    if (!host.paused && G.botAct(host, now)) dirty = true;
    if (G.tick(host, now)) dirty = true;
    if (dirty || ++beat % 8 === 0) publish();
  } else if (net && ++beat % 12 === 0) {
    const known = v?.players.some((p) => p.id === seat());
    net.send(known || !v ? { t: 'ping', id: myId } : hello());
    draw();
  }
}, 200);

async function wakeLock() { try { if (screen === 'game' && document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch { lock = null; } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { net?.wake(); wakeLock(); snd.unlock(); if (host) publish(); } });

/* ---------- Sons, selon ce qui vient de changer ---------- */
let prev = {};
function react() {
  const k = { phase: v.phase, step: v.step, holder: v.holder, last: !!v.last, gage: !!v.gage };
  if (k.phase !== prev.phase || k.step !== prev.step) {
    if (k.phase !== prev.phase) draft = {};
    const mine = k.holder === seat();
    if (k.phase === 'boom' && prev.phase !== 'boom') snd.boom();
    else if (k.phase === 'bomb' && mine && prev.holder !== k.holder) { snd.got(); navigator.vibrate?.(120); }
    else if (k.phase === 'bomb' && prev.holder === seat()) { if (k.last && !prev.last) snd.bad(); else if (!mine || v.passing) snd.good(); }
    else if (k.phase === 'casR') (v.result.delta[seat()]?.ok ? snd.good : snd.bad)();
    else if (k.phase === 'end' && prev.phase !== 'end') snd.fanfare();
    else if (['quiR', 'bluffR', 'intro'].includes(k.phase) && k.phase !== prev.phase) snd.got();
  }
  prev = k;
}

/* ---------- Écrans ---------- */
const hearts = (n) => (n ? `<span class="hearts" aria-label="${n} vie${n > 1 ? 's' : ''}">${'♥'.repeat(n)}</span>` : '<span class="ghost">fantôme</span>');
const bar = () => `<div class="bar" aria-hidden="true"><i id="bar"></i></div>`;
const waiting = () => { const n = v.players.filter((p) => p.on && !v.done.includes(p.id)); return `<p class="soft">${n.length ? `On attend ${names(n.map((p) => p.id))}` : 'C’est parti…'}</p>`; };
const people = (extra = () => '') => `<ul class="people">${v.players.map((p) => `<li class="${p.on ? '' : 'off'} ${p.lives ? '' : 'dead'} ${v.holder === p.id ? 'has' : ''}"><span>${nm(p.id)}${p.on ? '' : ' <small>absent</small>'}</span><span>${extra(p) || hearts(p.lives)}</span></li>`).join('')}</ul>`;
const options = (o, cls = () => '', attr = '') => `<div class="opts">${o.map((t, i) => `<button data-do="ans" data-i="${i}" class="opt ${cls(i)}" ${attr}>${esc(t)}</button>`).join('')}</div>`;

const LOGO = '<div class="logo" aria-hidden="true"><i class="fuse"></i><span>23:59</span></div>';

function home() {
  const invited = location.hash.slice(1);
  const old = load('host');
  const resume = !invited && old && Date.now() - old.at < 12 * 3600e3 && old.s.phase !== 'end' && old.s.players.length > 1;
  return `${LOGO}<h1>Minuit<br>moins une</h1>
  <form data-form="name"><label for="name">Ton prénom</label><input id="name" maxlength="14" autocomplete="given-name" value="${esc(draft.name ?? me.name)}" required>
  ${invited ? '<button class="big">Rejoindre la partie</button><button type="button" class="link" data-do="solo">Plutôt créer ma partie</button>' : '<button class="big">Créer la partie</button>'}</form>
  ${resume ? '<button class="sec" data-do="resume">Reprendre la partie en cours</button>' : ''}
  <button class="sec" data-do="prep">Mes questions et mon gage${me.qs.length ? ` (${me.qs.length})` : ''}</button>
  <p class="soft">Quatre épreuves, une finale, une bombe. Le perdant tire un gage au sort.</p>`;
}
function prep() {
  const d = draft;
  return `<button class="link back" data-do="home">Retour</button><h2>Tes questions sur la famille</h2>
  <p class="soft">Elles tomberont pendant les manches bombe, jamais sur toi. Elles restent sur ton téléphone et ne sont transmises qu’aux joueurs, pendant la partie.</p>
  <form data-form="q"><label for="q">Question</label><input id="q" maxlength="140" placeholder="Qui a raté son permis trois fois ?" value="${esc(d.q)}" required>
  <label for="o0">Bonne réponse</label><input id="o0" maxlength="60" value="${esc(d.o0)}" required>
  <label for="o1">Mauvaises réponses (une au moins)</label><input id="o1" maxlength="60" value="${esc(d.o1)}" required><input id="o2" aria-label="Deuxième mauvaise réponse" maxlength="60" value="${esc(d.o2)}"><input id="o3" aria-label="Troisième mauvaise réponse" maxlength="60" value="${esc(d.o3)}">
  <button class="big">Ajouter la question</button></form>
  ${me.qs.length ? `<ul class="qs">${me.qs.map((x, i) => `<li><span>${esc(x.q)}<small>${esc(x.o[0])}</small></span><button class="link" data-do="delq" data-i="${i}" aria-label="Supprimer : ${esc(x.q)}">Supprimer</button></li>`).join('')}</ul>` : ''}
  <h2>Ton gage secret</h2><form data-form="gage"><label for="gage">Le perdant en tirera un au sort, à faire avant minuit</label><textarea id="gage" maxlength="160" rows="3">${esc(d.gage ?? me.gage)}</textarea><button class="sec">Enregistrer le gage</button></form>`;
}
function lobby() {
  const inRoom = v.players.some((p) => p.id === seat());
  const url = `${location.origin}${location.pathname}#${code}`;
  return `<h2>La table se remplit</h2>
  ${ready() ? `<button class="big" data-do="share">Envoyer le lien</button><p class="url">${esc(url)}</p>` : '<p class="note">Le jeu à plusieurs n’est pas encore activé. Tu peux essayer avec des robots.</p>'}
  ${people((p) => `<small>${[p.nq ? `${p.nq} question${p.nq > 1 ? 's' : ''}` : '', p.gage ? 'gage prêt' : ''].filter(Boolean).join(', ')}</small>${host && p.id !== seat() ? `<button class="link" data-do="kick" data-id="${esc(p.id)}" aria-label="Retirer ${esc(p.name)}">Retirer</button>` : ' '}`)}
  ${host ? `<button class="big" data-do="start" ${v.players.length < 2 ? 'disabled' : ''}>Lancer la partie</button><button class="sec" data-do="bot">Ajouter un robot</button><p class="soft">Garde cette page ouverte : ton téléphone fait tourner la partie.</p>` : `<p class="soft">${inRoom ? 'Tu es à table. La partie va bientôt commencer.' : 'Entrée en cours…'}</p>`}
  <button class="sec" data-do="prep">Mes questions et mon gage</button>`;
}
function bomb() {
  const mine = v.holder === seat(), dead = !pl(seat()).lives;
  const fx = mine && v.fx ? ` fx-${v.fx.p}` : '';
  let body;
  if (v.passing) body = mine ? `<h2>Bien joué. À qui tu la refiles ?</h2><div class="opts">${v.targets.map((id) => `<button class="opt who c${pl(id).color}" data-do="pass" data-id="${esc(id)}">${esc(pl(id).name)}</button>`).join('')}</div>` : `<h2>${nm(v.holder)} choisit sa victime…</h2>`;
  else {
    body = `${v.q.by ? `<p class="tag">Question de ${esc(v.q.by)}</p>` : ''}<h2 class="q">${esc(v.q.q)}</h2>${options(v.q.o, (i) => (v.last ? (i === v.last.ok ? 'ok' : i === v.last.i ? 'ko' : 'dim') : ''), mine && !v.last ? '' : 'disabled')}`;
  }
  const power = dead && !mine ? (v.powers.includes(seat()) ? '<p class="soft">Pouvoir utilisé. Le prochain arrive avec la prochaine bombe.</p>' : `<p class="soft">Tu es fantôme : sabote ${nm(v.holder)}, une fois par bombe.</p><div class="row">${Object.entries(G.POWERS).map(([k, t]) => `<button class="sec" data-do="power" data-p="${k}" ${k === 'swap' && v.passing ? 'disabled' : ''}>${t}</button>`).join('')}</div>`) : '';
  return `<div class="bomb ${mine ? 'mine' : ''}" id="bomb" aria-hidden="true"><i class="fuse"></i></div>
  <p class="who-has">${mine ? 'Tu as la bombe !' : `${nm(v.holder)} a la bombe`}</p>${mine && v.fx ? `<p class="tag">${esc(G.POWERS[v.fx.p])}, signé ${nm(v.fx.by)}</p>` : ''}
  <div class="stage${fx}">${body}</div>${power}${people()}`;
}
function qui() {
  const grid = (k) => `<div class="opts">${v.players.map((p) => `<button class="opt who c${p.color} ${draft[k] === p.id ? 'sel' : ''}" data-do="set" data-k="${k}" data-id="${esc(p.id)}" aria-pressed="${draft[k] === p.id}">${esc(p.name)}</button>`).join('')}</div>`;
  if (v.done.includes(seat())) return `${bar()}<h2 class="q">${esc(v.q.q)}</h2>${waiting()}`;
  return `${bar()}<h2 class="q">${esc(v.q.q)}</h2><h3>Ton vote</h3>${grid('vote')}<h3>Ton pari : qui sera élu ?</h3>${grid('bet')}<button class="big" data-do="qui" ${draft.vote && draft.bet ? '' : 'disabled'}>Valider</button>`;
}
function bluffW() {
  return `${bar()}<h2 class="q">${esc(v.q.q)}</h2>${v.done.includes(seat()) ? `<p>Ton bluff : <b>${esc(draft.lie)}</b></p>${waiting()}` : `<form data-form="lie"><label for="lie">Invente une réponse crédible</label><input id="lie" maxlength="60" autocomplete="off" value="${esc(draft.lie)}" required><button class="big">Tendre le piège</button></form>`}`;
}
const pts = () => people((p) => `${v.pts[p.id]} pt${v.pts[p.id] > 1 ? 's' : ''}`);
const SCREENS = {
  lobby, bomb, qui, bluffW,
  intro: () => { const r = G.ROUNDS[v.round]; return `${bar()}<div class="intro"><div class="ico" aria-hidden="true">${r.icon}</div><p class="tag">Manche ${v.round + 1} sur 5</p><h1>${r.name}</h1><p>${r.rule}</p></div>${people()}`; },
  boom: () => `<div class="blast" aria-hidden="true">BOUM</div><h2>${v.boom.id === seat() ? 'Tu as sauté.' : `${nm(v.boom.id)} a sauté.`}</h2><p>${v.boom.dead ? 'Plus de vie : bienvenue chez les fantômes.' : 'Une vie en moins.'}</p>${people()}`,
  quiR: () => `${bar()}<h2 class="q">${esc(v.q.q)}</h2><p class="elu">${v.result.top.length ? names(v.result.top) : 'Voix éparpillées : personne n’est élu'}</p>${people((p) => `${v.result.votes[p.id] ?? 0} voix`)}<p>Bons devins : ${names(v.result.good)}</p>`,
  bluffV: () => `${bar()}<h2 class="q">${esc(v.q.q)}</h2><h3>Où est la vérité ?</h3>${options(v.q.o, (i) => (draft.i === i ? 'sel' : ''))}${v.done.includes(seat()) ? waiting() : ''}`,
  bluffR: () => `${bar()}<h2 class="q">${esc(v.q.q)}</h2><ul class="rows">${v.result.rows.map((r) => `<li class="${r.truth ? 'ok' : ''}"><b>${esc(r.t)}</b><small>${r.truth ? 'La vérité' : r.by.length ? `Bluff de ${names(r.by)}` : 'Leurre du jeu'}. ${r.votes.length ? `Choisi par ${names(r.votes)}` : 'Personne n’a mordu'}</small></li>`).join('')}</ul>${pts()}`,
  bet: () => {
    const p = pl(seat()), max = Math.max(1, Math.min(3, p.lives)), done = v.done.includes(seat());
    return `${bar()}<p class="tag">Question ${v.turn + 1} sur 3</p><h1>${esc(v.q.t)}</h1><h3>${p.lives ? 'Combien de vies tu mises ?' : 'Tu n’as rien à perdre : mise ton âme pour revenir.'}</h3><div class="row bets">${[...Array(max + 1).keys()].map((n) => `<button class="opt ${draft.n === n ? 'sel' : ''}" data-do="bet" data-n="${n}">${n}</button>`).join('')}</div>${done ? waiting() : ''}${people()}`;
  },
  casQ: () => { const done = v.done.includes(seat()); return `${bar()}<p class="tag">${esc(v.q.t)}, mise : ${v.bets[seat()] ?? 0}</p><h2 class="q">${esc(v.q.q)}</h2>${options(v.q.o, (i) => (draft.i === i ? 'sel' : ''), done ? 'disabled' : '')}${done ? waiting() : ''}`; },
  casR: () => `${bar()}<h2 class="q">${esc(v.q.q)}</h2>${options(v.q.o, (i) => (i === v.q.ok ? 'ok' : 'dim'), 'disabled')}${people((p) => { const d = v.result.delta[p.id]; return d ? `${d.ok ? '✓' : '✗'} ${d.d ? `${d.d > 0 ? '+' : '−'}${Math.abs(d.d)}` : '0'} ${hearts(p.lives)}` : ''; })}`,
  roundEnd: () => `${bar()}<h1>Fin de manche</h1>${v.round === 1 || v.round === 2 ? `<p>${v.result.losers.length ? `Une vie en moins : ${names(v.result.losers)}` : 'Personne ne perd de vie.'}</p>${v.result.back.length ? `<p>De retour parmi les vivants : ${names(v.result.back)}</p>` : ''}${pts()}` : ''}${people()}`,
  end: () => {
    const loser = v.rank.at(-1);
    return `<p class="tag">Dernier survivant</p><h1 class="c${pl(v.rank[0]).color}">${esc(pl(v.rank[0]).name)}</h1><ol class="rank">${v.rank.map((id) => `<li>${nm(id)}</li>`).join('')}</ol>
    <div class="gage"><h2>Le gage de ${nm(loser)}</h2>${v.gage ? `<p class="elu">${esc(v.gage.t)}</p>${v.gage.by ? `<p class="soft">Signé ${esc(v.gage.by)}</p>` : ''}` : loser === seat() ? '<button class="big" data-do="gage">Tirer mon gage</button>' : '<p class="soft">Le tirage est entre ses mains…</p>'}</div>
    ${host ? '<button class="big" data-do="again">Rejouer</button>' : ''}`;
  },
};
function game() {
  const lost = !host && performance.now() - vAt > 6000;
  if (!v) return `${LOGO}<h2>${online ? 'On cherche la partie…' : 'Connexion…'}</h2><p class="soft">${ready() ? 'Vérifie que le téléphone qui a créé la partie est allumé, page ouverte.' : 'Le jeu à plusieurs n’est pas encore activé.'}</p><button class="sec" data-do="quit">Accueil</button>`;
  const known = v.players.some((p) => p.id === seat());
  const top = `<header><button class="link" data-do="quit">Quitter</button><span class="r">${host && !['lobby', 'end'].includes(v.phase) ? `<button class="link" data-do="pause">${v.paused ? 'Reprendre' : 'Pause'}</button>${v.paused || ['bomb', 'boom'].includes(v.phase) ? '' : '<button class="link" data-do="skip">Passer</button>'}` : ''}<button class="link" data-do="mute">${snd.isMuted() ? 'Son coupé' : 'Son activé'}</button></span></header>`;
  const warn = lost || (!online && (!host || host.players.some((p) => !p.bot && p.id !== seat()))) ? '<p class="note">Connexion perdue. On réessaie tout seul…</p>' : '';
  if (!known && v.phase !== 'lobby') {
    const off = v.players.filter((p) => !p.on && !p.bot);
    return `${top}${warn}<h2>La partie est déjà lancée</h2>${off.length ? `<p>Tu en faisais partie ? Reprends ta place :</p><div class="opts">${off.map((p) => `<button class="opt who c${p.color}" data-do="claim" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>` : '<p class="soft">Tu pourras entrer à la prochaine.</p>'}`;
  }
  if (v.paused) return `${top}${warn}<div class="intro"><h1>Pause</h1><p>La mèche est figée. Le temps de resservir.</p>${host ? '<button class="big" data-do="pause">Reprendre</button>' : ''}</div>${people()}`;
  return top + warn + SCREENS[v.phase]();
}

let html = '';
function draw() {
  const next = screen === 'game' ? game() : screen === 'prep' ? prep() : home();
  document.body.dataset.phase = screen === 'game' && v ? v.phase : 'home';
  document.body.classList.toggle('hot', screen === 'game' && v?.phase === 'bomb' && v.holder === seat() && !v.paused);
  if (next === html) return;
  const f = document.activeElement?.id, sel = document.activeElement?.selectionStart;
  html = next; main.innerHTML = next;
  if (f && $(`#${f}`)?.matches('input,textarea')) { const el = $(`#${f}`); el.focus(); try { el.setSelectionRange(sel, sel); } catch { /* champ sans curseur */ } }
}

/* Barre de temps, et tic-tac sur le seul téléphone qui tient la bombe. */
let nextTick = 0;
(function frame() {
  requestAnimationFrame(frame);
  if (screen !== 'game' || !v || v.paused) return;
  const el = $('#bar'), dt = performance.now() - vAt;
  if (el && v.total) el.style.transform = `scaleX(${Math.max(0, Math.min(1, (v.left - dt) / v.total))})`;
  if (v.phase === 'bomb') {
    const age = v.age + dt, gap = Math.max(220, 900 - age * 0.018);
    $('#bomb')?.style.setProperty('--beat', `${Math.round(gap / 100) * 100}ms`);
    if (v.holder === seat() && performance.now() > nextTick) { snd.tick(); nextTick = performance.now() + gap; }
  }
})();

/* ---------- Gestes ---------- */
const DO = {
  home: () => { screen = code ? 'game' : 'home'; draft = {}; },
  prep: () => { screen = 'prep'; draft = {}; },
  solo: () => { me.name = G.clean($('#name').value, 14); save('me', me); history.replaceState(null, '', location.pathname); },
  resume: () => { const o = load('host'); o.s.tick = o.at; seen = {}; enter(o.code, o.s); },
  delq: (d) => { me.qs.splice(+d.i, 1); save('me', me); sync(); },
  quit: () => {
    if (v && v.phase !== 'end' && !confirm(host ? 'Quitter ? La partie s’arrête pour tout le monde. Tu pourras la reprendre depuis l’accueil.' : 'Quitter la partie ?')) return;
    if (!host) net?.send({ t: 'bye', id: myId });
    const n = net; net = null; setTimeout(() => n?.close(), 200);
    leaveRoom(); screen = 'home'; history.replaceState(null, '', location.pathname);
  },
  mute: () => { snd.toggle(); },
  share: async () => {
    const url = `${location.origin}${location.pathname}#${code}`;
    try { if (navigator.share) { await navigator.share({ title: 'Minuit moins une', text: 'Rejoins la partie !', url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié'); } catch { toast('Copie le lien affiché sous le bouton'); }
  },
  kick: (d) => { kicked.add(d.id); G.leave(host, d.id); publish(); },
  bot: () => { const n = ['Robert', 'Ginette', 'Marcel', 'Huguette', 'Raymond', 'Josiane', 'Gaston'].find((x) => !host.players.some((p) => p.name === x)); if (!n || !G.join(host, { id: `bot-${n}`, name: n, bot: true })) toast('La table est pleine'); publish(); },
  start: () => { if (G.start(host, Date.now())) publish(); },
  again: () => { G.again(host); publish(); },
  pause: () => { G.pause(host, Date.now()); publish(); },
  skip: () => { if (G.skip(host, Date.now())) publish(); },
  claim: (d) => net?.send({ t: 'claim', id: myId, seat: d.id }),
  ans: (d) => { draft.i = +d.i; act({ k: 'ans', i: +d.i }); },
  pass: (d) => act({ k: 'pass', to: d.id }),
  power: (d) => act({ k: 'power', p: d.p }),
  set: (d) => { draft[d.k] = d.id; },
  qui: () => act({ k: 'qui', vote: draft.vote, bet: draft.bet }),
  bet: (d) => { draft.n = +d.n; act({ k: 'bet', n: +d.n }); },
  gage: () => act({ k: 'gage' }),
};
/** Met à jour mes questions et mon gage dans la partie en attente. */
function sync() { if (!code) return; if (host) { G.join(host, hello()); publish(); } else net?.send(hello()); }
const FORMS = {
  name: () => {
    me.name = G.clean($('#name').value, 14); save('me', me);
    if (!me.name) return;
    const c = location.hash.slice(1), old = load('host');
    if (c && old?.code === c) { old.s.tick = old.at; enter(c, old.s); } else if (c) enter(c); else enter(newCode(), G.create(old?.s?.used));
  },
  q: () => {
    const x = G.cleanQuestions([{ q: $('#q').value, o: [0, 1, 2, 3].map((i) => $(`#o${i}`).value) }])[0];
    if (!x) return toast('Il faut une question et des réponses toutes différentes');
    if (me.qs.length >= 30) return toast('30 questions maximum');
    if (me.qs.some((y) => y.q === x.q)) return toast('Cette question existe déjà');
    me.qs.push(x); save('me', me); draft = { gage: draft.gage }; sync(); toast('Question ajoutée');
  },
  gage: () => { me.gage = G.clean($('#gage').value, 160); save('me', me); sync(); toast(me.gage ? 'Gage enregistré' : 'Gage effacé'); },
  lie: () => { draft.lie = G.clean($('#lie').value, 60); const n = v.step; act({ k: 'lie', text: draft.lie }); setTimeout(() => { if (v?.step === n && v.phase === 'bluffW' && !v.done.includes(seat())) toast('Trop proche de la vérité ! Invente autre chose.'); }, 1200); },
};
document.addEventListener('click', (e) => { snd.unlock(); const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; DO[b.dataset.do](b.dataset); draw(); });
document.addEventListener('submit', (e) => { e.preventDefault(); FORMS[e.target.dataset.form]?.(); draw(); });
document.addEventListener('input', (e) => { if (e.target.id) draft[e.target.id] = e.target.value; });
addEventListener('hashchange', () => { if (location.hash.slice(1) !== (code ?? '')) location.reload(); });

if (location.hash && !/^#[a-z0-9]{7}$/.test(location.hash)) history.replaceState(null, '', location.pathname);
draw();
