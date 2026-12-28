// Minuit moins une : écran unique, redessiné à partir de la vue envoyée par le téléphone hôte.
import * as G from './engine.js';
import * as A from './art.js';
import * as snd from './sound.js';
import { connect, ready } from './net.js';

const $ = (q) => document.querySelector(q);
const main = $('#view');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Texte affiché : apostrophes et espaces insécables à la française. */
const tx = (t) => esc(String(t ?? '').replace(/'/g, '’').replace(/« ?/g, '«\u00a0').replace(/ ([»?!:;])/g, '\u00a0$1'));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(`minuit.${k}`)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(`minuit.${k}`, JSON.stringify(v)); } catch { /* mémoire pleine ou navigation privée */ } };
const rand = (n, abc = 'abcdefghjkmnpqrstuvwxyz23456789') => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => abc[x % abc.length]).join('');

const myId = load('id') ?? rand(16); save('id', myId);
let me = load('me', { name: '' });
let net = null, host = null, code = null, v = null, vAt = 0, online = false, screen = 'home', dirty = false;
let draft = {}, back = false, seen = {}, toastT, lock;

const toast = (t) => { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2800); };
const seat = () => (v && Object.hasOwn(v.alias, myId) ? v.alias[myId] : myId);
const pl = (id) => v.players.find((p) => p.id === id) ?? v.gone?.find((p) => p.id === id) ?? { name: '?', color: 0, lives: 0 };
const nm = (id) => `<b>${esc(pl(id).name)}</b>`;
const names = (ids) => (ids.length ? ids.map(nm).join(', ') : 'personne');
const hello = () => ({ t: 'join', id: myId, name: me.name, seen: load('seen', []), back });
const gone = () => !!v?.gone?.some((g) => g.ids.includes(myId));

/* ---------- Partie : hôte et invités ---------- */
const newCode = () => rand(7);
function enter(c, state) {
  leaveRoom();
  code = c; screen = 'game'; v = null; back = true; seen = {};
  history.replaceState(null, '', `#${c}`);
  if (state) {
    host = state;
    // Reprise après un rechargement : les autres sont présumés là, le temps qu'ils se manifestent.
    for (const p of host.players) if (p.on) seen[p.id] = Date.now();
    G.join(host, hello()); publish(); }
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
  if (!m || typeof m.id !== 'string' || !host || (m.t !== 'join' && G.isGone(host, m.id))) return;
  const id = G.seatOf(host, m.id), p = host.players.find((x) => x.id === id);
  seen[id] = Date.now();
  if (m.t === 'join' && G.join(host, m)) dirty = true;
  if (p && !p.on) { p.on = true; dirty = true; }
  if (m.t === 'claim' && G.claim(host, m.id, m.seat)) { seen[m.seat] = Date.now(); dirty = true; }
  if (m.t === 'act' && m.a && G.act(host, id, m.a, Date.now())) dirty = true;
  if (m.t === 'bye') { G.leave(host, id); dirty = true; }
  if (dirty) publish();
}
function onHost(m) { if (m?.t === 'v' && m.v) { v = m.v; vAt = performance.now(); if (v.players.some((p) => p.id === seat())) back = false; react(); draw(); } }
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
  if (v.used && v.phase !== prev.phase) save('seen', [...new Set([...load('seen', []), ...v.used])]);
  const k = { phase: v.phase, step: v.step, holder: v.holder, last: !!v.last };
  if (k.phase !== prev.phase || k.step !== prev.step) {
    if (k.phase !== prev.phase) draft = {};
    const mine = k.holder === seat();
    if (k.phase === 'boom' && prev.phase !== 'boom') { snd.boom(); A.burst('boom'); }
    else if (k.phase === 'bomb' && mine && prev.holder !== k.holder) { snd.got(); navigator.vibrate?.(120); }
    else if (k.phase === 'bomb' && prev.holder === seat()) { if (k.last && !prev.last) snd.bad(); else if (!mine || v.passing) snd.good(); }
    else if (k.phase === 'mime' && prev.phase === 'mime') (v.words.at(-1)?.ok ? snd.good : snd.tick)();
    else if (k.phase === 'mimeR') { snd.bad(); navigator.vibrate?.(300); }
    else if (k.phase === 'end' && prev.phase !== 'end') { snd.fanfare(); A.burst('end'); }
    else if (['quiR', 'bluffR', 'intro', 'laughR'].includes(k.phase) && k.phase !== prev.phase || k.phase === 'reveal') snd.got();
  }
  prev = k;
}

/* ---------- Écrans ---------- */
const token = (p) => `<i class="tok t${p.color}" aria-hidden="true">${esc([...p.name][0] ?? '?')}</i>`;
const bar = () => '<div class="bar" aria-hidden="true"><i id="bar"></i></div>';
/** Bandeau présent sur tous les écrans de jeu : est-ce que c'est à moi de faire quelque chose ? */
function status() {
  const say = (t, c = '') => `<p class="turn-is ${c}" role="status">${t}</p>`;
  if (v.phase === 'bomb') return v.holder === seat() ? say(v.passing ? 'À toi de choisir' : 'À toi de jouer', 'go') : say('Ce n’est pas ton tour');
  if (v.phase === 'mimeGo' || v.phase === 'mime') return v.guess === seat() ? say('À toi de deviner', 'go') : say('Tu mimes, sans parler', 'go');
  if (!v.done) return '';
  if (!v.done.includes(seat())) return say(v.phase === 'intro' ? 'Nouveau jeu' : 'Tout le monde joue', 'go');
  const n = v.players.filter((p) => p.on && !v.done.includes(p.id));
  return say(`C’est noté. ${n.length ? `On attend ${names(n.map((p) => p.id))}` : ''}`);
}
const people = (extra) => `<ul class="people">${v.players.map((p) => `<li class="${p.on ? '' : 'off'} ${p.lives ? '' : 'dead'}">${token(p)}<span class="n">${esc(p.name)}${p.on ? '' : ' <small>absent</small>'}</span><span class="x">${extra ? extra(p) : A.cups(p.lives)}</span></li>`).join('')}</ul>`;
const options = (o, cls = () => '', attr = '') => `<div class="opts">${o.map((t, i) => `<button data-do="ans" data-i="${i}" class="opt ${cls(i)}" ${attr}>${tx(t)}</button>`).join('')}</div>`;
const who = (p, k, on, attr = '') => `<button class="seat ${on ? 'sel' : ''}" data-do="${k}" data-id="${esc(p.id)}" ${attr}>${token(p)}<span>${esc(p.name)}</span></button>`;
const HOURS = ['23:54', '23:55', '23:56', '23:57', '23:58', '23:59'];

function countdown() {
  const now = new Date(), end = new Date(now.getFullYear() + 1, 0, 1), m = Math.floor((end - now) / 60000), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24;
  if (now.getMonth() === 0 && now.getDate() < 8) return `Bonne année ${now.getFullYear()}`;
  return d ? `Minuit dans ${d} jour${d > 1 ? 's' : ''} et ${h} h` : `Minuit dans ${h ? `${h} h ` : ''}${m % 60} min`;
}
function home() {
  const invited = location.hash.slice(1);
  const old = load('host');
  const resume = !invited && old?.s?.ver === 3 && Date.now() - old.at < 12 * 3600e3 && old.s.phase !== 'end' && old.s.players.length > 1;
  return `<div class="cover">${A.clock(59, 'live')}<h1>Minuit <em>moins une</em></h1><p class="count">${countdown()}</p></div>
  <form data-form="name"><label for="name">Ton prénom</label><input id="name" maxlength="14" autocomplete="given-name" value="${esc(draft.name ?? me.name)}" required>
  ${invited ? '<button class="big">Rejoindre la partie</button><button type="button" class="link mid" data-do="solo">Plutôt créer ma partie</button>' : '<button class="big">Créer la partie</button>'}</form>
  ${resume ? '<button class="sec" data-do="resume">Reprendre la partie en cours</button>' : ''}`;
}
const link = () => `${location.origin}${location.pathname}#${code}`;
/** Réservé à l'hôte : la croix qui retire un joueur. */
const out = (p) => (host && p.id !== seat() ? `<button class="ib" data-do="kick" data-id="${esc(p.id)}" aria-label="Retirer ${esc(p.name)}">${A.icon('close')}</button>` : '');
function lobby() {
  const inRoom = v.players.some((p) => p.id === seat()), few = v.players.length < 2;
  if (draft.qr) return `<div class="scan"><h1 class="t">Scanne pour jouer</h1>${A.qr(link())}<p>${v.players.length} joueur${few ? '' : 's'} à table : ${names(v.players.map((p) => p.id))}</p><button class="sec" data-do="qr">Fermer</button></div>`;
  return `<h1 class="t">La table se remplit</h1>
  ${ready() ? `<button class="invite" data-do="qr">${A.qr(link())}<span><b>Fais scanner ce code</b><small>Touche-le pour l’agrandir</small></span></button><button class="sec" data-do="share">Envoyer le lien</button>` : '<p class="note">Le jeu à plusieurs n’est pas encore activé. Tu peux essayer avec des robots.</p>'}
  ${people(out)}
  ${host ? `<button class="big" data-do="start" ${few ? 'disabled' : ''}>${few ? 'Il manque un joueur' : 'Lancer la partie'}</button><button class="sec" data-do="bot">Ajouter un robot</button><p class="soft">Garde cette page ouverte : ton téléphone fait tourner la partie.</p>` : `<p class="soft">${inRoom ? 'Tu es à table. La partie va bientôt commencer.' : 'Entrée en cours…'}</p>`}`;
}
/** Les joueurs autour du cadran. Quand je dois refiler la bombe, mes cibles deviennent des boutons. */
function ring(pick) {
  const n = v.players.length;
  return `<div class="ring n${n}">${A.table()}<div class="hub-bomb">${A.bombe()}</div>${v.players.map((p, i) => {
    const a = (i * 2 * Math.PI) / n, pos = `left:${(50 + 37 * Math.sin(a)).toFixed(1)}%;top:${(47 - 35 * Math.cos(a)).toFixed(1)}%`;
    const can = pick && v.targets.includes(p.id), body = `${token(p)}<b>${esc(p.name)}</b>${A.cups(p.lives)}`;
    return can ? `<button class="at can" style="${pos}" data-do="pass" data-id="${esc(p.id)}">${body}</button>` : `<div class="at ${p.id === v.holder ? 'has' : ''} ${pick && p.id !== v.holder ? 'no' : ''} ${p.on ? '' : 'off'} ${p.lives ? '' : 'dead'}" style="${pos}">${body}</div>`;
  }).join('')}</div>`;
}
function bomb() {
  const mine = v.holder === seat(), dead = !pl(seat()).lives;
  if (mine && v.passing) return `<h2 class="mid">Bien joué. À qui tu la refiles ?</h2>${ring(true)}`;
  const cls = (i) => (v.last ? (i === v.last.ok ? 'ok' : i === v.last.i ? 'ko' : 'dim') : '');
  if (mine) return `<div class="mine" id="bomb">${A.bombe()}<div><p class="who-has">Tu as la bombe !</p>${v.fx ? `<p class="tag">${esc(G.POWERS[v.fx.p])}, signé ${nm(v.fx.by)}</p>` : A.cups(pl(seat()).lives)}</div></div><div class="stage ${v.fx ? `fx-${v.fx.p}` : ''}"><h2 class="q">${tx(v.q.q)}</h2>${options(v.q.o, cls, v.last ? 'disabled' : '')}</div>`;
  // Pas de réponses affichées aux autres : rien ne doit donner envie de toucher l'écran quand ce n'est pas son tour.
  const q = v.passing ? `<h2 class="mid">${nm(v.holder)} choisit sa victime…</h2>`
    : v.last ? `<h2 class="mid">Raté pour ${nm(v.holder)}</h2><p class="mid heard">C’était : ${tx(v.q.o[v.last.ok])}</p>`
      : `<h2 class="mid">${nm(v.holder)} cherche la réponse</h2><p class="mid heard">${tx(v.q.q)}</p>`;
  const power = !dead ? '' : v.powers.includes(seat()) ? '<p class="soft">Pouvoir utilisé. Le prochain arrive avec la prochaine bombe.</p>'
    : `<p class="soft">Tu es fantôme : sabote ${nm(v.holder)}, une fois par bombe.</p><div class="row">${Object.entries(G.POWERS).map(([k, t]) => `<button class="sec" data-do="power" data-p="${k}" ${k === 'swap' && v.passing ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
  return `<div id="bomb">${ring(false)}</div><div class="stage">${q}</div>${power || '<p class="soft mid">Ton écran deviendra rouge quand ce sera à toi.</p>'}`;
}
function qui() {
  for (const k of ['vote', 'bet']) if (draft[k] && !v.done.includes(seat()) && !v.players.some((p) => p.id === draft[k])) draft[k] = null;
  const head = `${bar()}<h2 class="q">${tx(v.q.q)}</h2>`;
  if (v.done.includes(seat())) return `${head}<p class="elu">${esc(pl(draft.vote).name)}</p><p>Ton pari : ${nm(draft.bet)}</p>${people()}`;
  const grid = (k) => `<div class="seats">${v.players.map((p) => who(p, 'set', draft[k] === p.id, `data-k="${k}" aria-pressed="${draft[k] === p.id}"`)).join('')}</div>`;
  return `${head}<h3>Ton vote</h3>${grid('vote')}<h3>Ton pari : qui sera élu ?</h3>${grid('bet')}<button class="big" data-do="qui" ${draft.vote && draft.bet ? '' : 'disabled'}>Valider</button>`;
}
function bluffW() {
  return `${bar()}<h2 class="q">${tx(v.q.q)}</h2>${v.done.includes(seat()) ? `<p class="elu">« ${esc(draft.lie)} »</p>` : `<form data-form="lie"><label for="lie">Invente une réponse crédible</label><input id="lie" maxlength="60" autocomplete="off" value="${esc(draft.lie)}" required><button class="big">Tendre le piège</button></form>`}`;
}
const pts = () => people((p) => `<b class="num">${v.pts[p.id]}</b> pt${v.pts[p.id] > 1 ? 's' : ''}`);
/** Les cinq minutes de la partie, pour savoir où l'on en est. */
const track = (n) => `<ol class="track">${HOURS.map((h, i) => `<li class="${i < n ? 'past' : i === n ? 'now' : ''}"><i></i>${h}</li>`).join('')}</ol>`;
const STEPS = { bomb: 3, qui: 3, quiR: 3, bluffW: 3, bluffV: 3, bluffR: 3, mimeGo: -1, mime: -1, mimeR: -1 };
function where() {
  if (v.phase === 'reveal') return `<p class="where"><b>Le massacre</b><small>${v.turn + 1} sur ${v.chain.n}</small></p>`;
  if (v.round < 0 || ['intro', 'end', 'roundEnd', 'boom'].includes(v.phase)) return '';
  const k = v.round === 5 ? 0 : STEPS[v.phase], n = k === -1 ? v.players.length : k; // -1 : un tour par joueur
  return `<p class="where"><b>${G.ROUNDS[v.round].name}</b>${n ? `<small>${v.turn + 1} sur ${n}</small>` : ''}</p>`;
}
const SCREENS = {
  lobby, bomb, qui, bluffW,
  intro: () => {
    const r = G.ROUNDS[v.round], ok = v.done.includes(seat());
    return `<div class="intro">${A.emblem(v.round)}<p class="hour">Manche ${v.round + 1}</p><h1>${r.name}</h1></div><ol class="how">${r.how.map((t, i) => `<li><b class="num">${i + 1}</b><span>${tx(t)}</span></li>`).join('')}</ol>
    <button class="big stick" data-do="ready" ${ok ? 'disabled' : ''}>${ok ? 'Tu es prêt' : 'J’ai compris'}</button><div class="crew">${v.players.filter((p) => p.on).map((p) => `<span class="${v.done.includes(p.id) ? 'yes' : ''}">${token(p)}<small>${v.done.includes(p.id) ? 'prêt' : 'lit…'}</small></span>`).join('')}</div>${track(v.round)}`;
  },
  boom: () => `<div class="blast" aria-hidden="true">Boum</div><h2>${v.boom.id === seat() ? 'Tu as sauté.' : `${nm(v.boom.id)} a sauté.`}</h2><p>${v.boom.dead ? 'Plus de vie : bienvenue chez les fantômes.' : 'Une vie en moins.'}</p><p class="answer"><small>${tx(v.boom.q)}</small><b>${tx(v.boom.a)}</b></p>${people()}`,
  quiR: () => `${bar()}<h2 class="q">${tx(v.q.q)}</h2><p class="elu">${v.result.top.length ? names(v.result.top) : 'Voix éparpillées : personne n’est élu'}</p>${people((p) => `<b class="num">${v.result.votes[p.id] ?? 0}</b> voix`)}<p>Bons devins : ${names(v.result.good)}</p>`,
  bluffV: () => `${bar()}<h2 class="q">${tx(v.q.q)}</h2><h3>Où est la vérité ?</h3>${options(v.q.o, (i) => (draft.i === i ? 'sel' : ''))}`,
  bluffR: () => `${bar()}<h2 class="q">${tx(v.q.q)}</h2><ul class="rows">${v.result.rows.map((r) => `<li class="${r.truth ? 'ok' : ''}"><b>${tx(r.t)}</b><small>${r.truth ? 'La vérité' : r.by.length ? `Bluff de ${names(r.by)}` : 'Leurre du jeu'}. ${r.votes.length ? `Choisi par ${names(r.votes)}` : 'Personne n’a mordu'}</small></li>`).join('')}</ul>${pts()}`,
  draw: () => (v.done.includes(seat()) ? `${bar()}<h2 class="q">Chef-d’œuvre envoyé</h2>${A.sketch(draft.d)}`
    : `${bar()}<h2 class="q">${tx(v.task[seat()])}</h2><canvas id="pad" width="900" height="900" aria-label="Zone de dessin"></canvas><div class="tools">${A.INKS.map((c, i) => `<button class="ink ${(draft.c ?? 0) === i ? 'sel' : ''}" data-do="ink" data-i="${i}" style="--c:${c}" aria-label="Couleur ${['noire', 'rouge', 'bleue', 'verte'][i]}" aria-pressed="${(draft.c ?? 0) === i}"></button>`).join('')}<button class="sec" data-do="undo">Annuler</button></div><button class="big" data-do="drawn">J’ai fini</button>`),
  say: () => `${bar()}<h2 class="q">C’est censé être quoi ?</h2>${v.task[seat()]?.length ? A.sketch(v.task[seat()]) : '<p class="elu">Page blanche. Improvise.</p>'}${v.done.includes(seat()) ? `<p class="elu">« ${esc(draft.say)} »</p>` : `<form data-form="say"><label for="say">Décris ce que tu vois</label><input id="say" maxlength="80" autocomplete="off" value="${esc(draft.say)}" required><button class="big">Envoyer</button></form>`}`,
  reveal: () => `<div class="chain"><p class="soft">Au départ, il fallait dessiner</p><p class="elu">${tx(v.chain.t)}</p>${v.chain.items.map((x) => (x.d ? `<div class="it"><p>${nm(x.by)} dessine</p>${x.d.length ? A.sketch(x.d) : '<p class="elu">Rien du tout</p>'}</div>` : `<div class="it"><p>${nm(x.by)} y voit</p><p class="elu">« ${esc(x.t)} »</p></div>`)).join('')}</div>${host ? `<button class="big stick" data-do="skip">${v.chain.more ? 'La suite' : v.turn + 1 < v.chain.n ? 'Phrase suivante' : 'Au vote'}</button>` : ''}`,
  laugh: () => `${bar()}<h2 class="q">Lequel t’a fait le plus rire ?</h2><div class="gal">${v.art.map((x, i) => `<button data-do="ans" data-i="${i}" class="${draft.i === i ? 'sel' : ''}" ${x.by === seat() ? 'disabled' : ''}>${A.sketch(x.d)}<span>${x.by === seat() ? 'Le tien' : esc(pl(x.by).name)}</span></button>`).join('')}</div>`,
  laughR: () => `${bar()}${v.result.win.length ? `<h1>Une vie pour ${esc(pl(v.result.win[0].by).name)}</h1>${v.result.win.length > 1 ? `<p>À égalité : ${names([...new Set(v.result.win.map((x) => x.by))])}. Tout le monde y gagne une vie.</p>` : ''}${v.result.win.map((x) => A.sketch(x.d)).join('')}` : '<h1>Personne n’a voté</h1>'}`,
  mimeGo: () => (v.guess === seat()
    ? `<div class="intro">${token(pl(seat()))}<h1>C’est toi qui devines</h1><p>Pose ton téléphone et regarde les autres. Dis tout ce qui te passe par la tête : tu as 60 secondes.</p></div><button class="big" data-do="go">C’est parti</button>`
    : `<div class="intro">${token(pl(v.guess))}<h1>${esc(pl(v.guess).name)} devine</h1><p>Toi, tu mimes. Lève-toi et garde ton téléphone en main : le mot va s’y afficher. Interdit de parler !</p></div><p class="soft mid">Départ quand ${nm(v.guess)} sera prêt.</p>`),
  mime: () => {
    const n = v.words.filter((w) => w.ok).length, score = `<p class="mid soft"><b class="num">${n}</b> trouvé${n > 1 ? 's' : ''}</p>`;
    if (v.guess === seat()) return `${bar()}<div class="intro grow"><h1 class="huge">Regarde<br>les autres</h1>${score}</div>`;
    return `${bar()}<div class="word"><h1>${tx(v.word)}</h1></div>${score}<button class="big found" data-do="word" data-ok="1">Trouvé !</button><button class="sec" data-do="word">Passer</button>`;
  },
  mimeR: () => {
    const ok = v.words.filter((w) => w.ok);
    return `<div class="mid"><p class="hour">Temps écoulé</p><h1>${ok.length} pour ${esc(pl(v.guess).name)}</h1></div><ul class="words">${v.words.map((w) => `<li class="${w.ok ? 'yes' : ''}">${tx(w.t)}</li>`).join('')}</ul>${pts()}`;
  },
  roundEnd: () => {
    const two = [1, 2, 4].includes(v.round), next = G.ROUNDS[v.round + 1];
    return `<div class="mid"><p class="hour">Manche ${v.round + 1} terminée</p><h1>${G.ROUNDS[v.round].name}</h1></div>${two ? `<p class="mid">${v.result.losers.length ? `Une vie en moins : ${names(v.result.losers)}` : 'Personne ne perd de vie.'}</p>${v.result.back.length ? `<p class="mid">De retour parmi les vivants : ${names(v.result.back)}</p>` : ''}` : ''}
    ${people(two ? (p) => `<small>${v.pts[p.id]} pt${v.pts[p.id] > 1 ? 's' : ''}</small> ${A.cups(p.lives)}` : undefined)}<div class="next">${A.emblem(v.round + 1)}<span><small>Prochain jeu</small><b>${next.name}</b></span></div>${bar()}`;
  },
  end: () => {
    const w = pl(v.rank[0]);
    return `<div class="win"><p class="hour">00:00</p>${token(w)}<h1>${esc(w.name)}</h1><p>Dernier survivant de l’année</p></div><ol class="rank">${v.rank.slice(1).map((id, i) => `<li><b class="num">${i + 2}</b>${token(pl(id))}<span>${esc(pl(id).name)}</span></li>`).join('')}</ol>
    ${v.awards.length ? `<div class="palm"><h2>Le palmarès</h2><ul>${v.awards.map((a) => `<li><b>${esc(a.t)}</b><span>${nm(a.id)} ${esc(a.why)}</span></li>`).join('')}</ul></div>` : ''}
    ${host ? '<button class="big" data-do="again">Rejouer</button>' : ''}`;
  },
};
function game() {
  const lost = !host && performance.now() - vAt > 6000;
  if (!v) return `<div class="intro">${A.clock(59, 'live')}<h1 class="t">${online ? 'On cherche la partie…' : 'Connexion…'}</h1><p class="soft">${ready() ? 'Vérifie que le téléphone qui a créé la partie est allumé, page ouverte.' : 'Le jeu à plusieurs n’est pas encore activé.'}</p></div><button class="sec" data-do="quit">Accueil</button>`;
  const known = v.players.some((p) => p.id === seat());
  const ib = (k, ic, t) => `<button class="ib" data-do="${k}" aria-label="${t}" title="${t}">${A.icon(ic)}</button>`;
  const top = `<header>${ib('quit', 'close', 'Quitter')}${where()}<span class="r">${host && !['lobby', 'end'].includes(v.phase) ? `${v.paused || ['bomb', 'boom'].includes(v.phase) ? '' : ib('skip', 'skip', 'Passer')}${ib('pause', v.paused ? 'play' : 'pause', v.paused ? 'Reprendre la partie' : 'Pause')}` : ''}${ib('mute', snd.isMuted() ? 'mute' : 'sound', snd.isMuted() ? 'Activer le son' : 'Couper le son')}</span></header>`;
  const warn = lost || (!online && (!host || host.players.some((p) => !p.bot && p.id !== seat()))) ? '<p class="note">Connexion perdue. On réessaie tout seul…</p>' : '';
  if (!known && gone() && !back) return `${top}${warn}<div class="intro"><h1 class="t">Tu n’es plus à table</h1><p>${v.phase === 'lobby' ? 'L’hôte a libéré ta place. Une erreur ? Reviens t’asseoir.' : 'L’hôte a libéré ta place. Tu pourras revenir à la prochaine.'}</p></div>${v.phase === 'lobby' ? '<button class="big" data-do="back">Revenir à table</button>' : ''}`;
  if (!known && v.phase !== 'lobby') {
    const off = gone() ? [] : v.players.filter((p) => !p.on && !p.bot);
    return `${top}${warn}<h1 class="t">La partie est déjà lancée</h1>${off.length ? `<p>Tu en faisais partie ? Reprends ta place :</p><div class="seats">${off.map((p) => who(p, 'claim')).join('')}</div>` : '<p class="soft">Tu pourras entrer à la prochaine.</p>'}`;
  }
  if (v.paused) return `${top}${warn}<div class="intro"><h1>Pause</h1><p>La mèche est figée. Le temps de resservir.</p>${host ? '<button class="big" data-do="pause">Reprendre</button><p class="soft">Quelqu’un est parti ? Touche la croix pour le retirer.</p>' : ''}</div>${people((p) => A.cups(p.lives) + out(p))}`;
  return top + warn + status() + SCREENS[v.phase]();
}

/** L'aiguille va jusqu'à la personne visée, par le chemin le plus court, sans repartir de zéro à chaque dessin. */
let angle = 0;
function needle() {
  const el = $('#needle');
  if (!el) return;
  const to = (v.players.findIndex((p) => p.id === v.holder) * 360) / v.players.length;
  el.style.transform = `rotate(${angle}deg)`;
  angle += ((((to - angle) % 360) + 540) % 360) - 180;
  el.getBoundingClientRect();
  el.style.transform = `rotate(${angle}deg)`;
}
const GROUND = { home: '#0c2e26', lobby: '#0c2e26', boom: '#e8401f', end: '#0b0b0d', r0: '#12384f', r1: '#7a1c46', r2: '#6b4208', r3: '#2743a8', r4: '#0a5a3a', r5: '#0b0b0d', hot: '#c9301a' };

let revealed = 0, html = '', shown = '', enterT;
function draw() {
  const next = screen === 'game' ? game() : home();
  const ph = screen === 'game' && v ? v.phase : 'home', hot = ph === 'bomb' && v.holder === seat() && !v.paused;
  const ground = hot ? 'hot' : GROUND[ph] ? ph : v?.round >= 0 ? `r${v.round}` : 'home';
  Object.assign(document.body.dataset, { phase: ph, ground });
  document.body.classList.toggle('hot', hot);
  $('meta[name=theme-color]').content = GROUND[ground];
  // Les animations d'entrée ne jouent qu'à l'arrivée sur un nouvel écran.
  const key = `${screen}|${!!draft.qr}|${ph}|${v?.turn}|${v?.round}|${hot || ph === 'mime' ? v.step : ''}`;
  if (key !== shown) { shown = key; scrollTo(0, 0); document.body.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => document.body.classList.remove('enter'), 900); }
  if (next === html) return;
  const f = document.activeElement?.id, sel = document.activeElement?.selectionStart;
  html = next; main.innerHTML = next; needle(); paint();
  if (ph === 'reveal' && v.step !== revealed) { revealed = v.step; $('.chain').lastElementChild.classList.add('new'); if (v.chain.items.length) scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }
  if (f && $(`#${f}`)?.matches('input,textarea')) { const el = $(`#${f}`); el.focus(); try { el.setSelectionRange(sel, sel); } catch { /* champ sans curseur */ } }
}

/* Barre de temps, et tic-tac sur le seul téléphone qui tient la bombe. */
let nextTick = 0;
(function frame() {
  requestAnimationFrame(frame);
  if (screen !== 'game' || !v || v.paused) return;
  const el = $('#bar'), dt = performance.now() - vAt;
  if (el && v.total) el.style.transform = `scaleX(${Math.max(0, Math.min(1, (v.left - dt) / v.total))})`;
  // Dix dernières secondes du mime : tic-tac sur tous les téléphones.
  if (v.phase === 'mime' && v.left - dt < 10000 && v.left > dt && performance.now() > nextTick) { snd.tick(); nextTick = performance.now() + 1000; }
  if (v.phase === 'bomb') {
    const age = v.age + dt, gap = Math.max(220, 900 - age * 0.018);
    $('#bomb')?.style.setProperty('--beat', `${Math.round(gap / 100) * 100}ms`);
    if (v.holder === seat() && performance.now() > nextTick) { snd.tick(); nextTick = performance.now() + gap; }
  }
})();

/* ---------- Dessin au doigt ---------- */
let line = null;
function paint() {
  const c = $('#pad'); if (!c) return;
  const g = c.getContext('2d'); g.setTransform(3, 0, 0, 3, 0, 0); g.clearRect(0, 0, 300, 300); g.lineWidth = 5; g.lineCap = g.lineJoin = 'round';
  for (const [k, ...p] of draft.d ?? []) { g.strokeStyle = A.INKS[k]; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }
}
const spot = (e) => { const r = $('#pad').getBoundingClientRect(), f = (n) => Math.max(0, Math.min(300, Math.round(n))); return [f(((e.clientX - r.left) / r.width) * 300), f(((e.clientY - r.top) / r.height) * 300)]; };
document.addEventListener('pointerdown', (e) => {
  if (e.target.id !== 'pad' || line) return;
  e.preventDefault(); const [x, y] = spot(e);
  line = [draft.c ?? 0, x, y, x + 0, y + 1]; line.id = e.pointerId; (draft.d ??= []).push(line); paint();
});
document.addEventListener('pointermove', (e) => {
  if (!line || e.pointerId !== line.id) return;
  if (!$('#pad')) { line = null; return; }
  for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [x, y] = spot(q), n = line.length; if (Math.hypot(x - line[n - 2], y - line[n - 1]) >= 3) line.push(x, y); }
  paint();
});
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, (e) => { if (line && e.pointerId === line.id) line = null; });
/** Le temps est presque écoulé : on envoie ce qui est là plutôt que de le perdre. */
setInterval(() => {
  if (screen !== 'game' || !v || v.paused || !v.done || v.done.includes(seat()) || v.left - (performance.now() - vAt) > 1200) return;
  if (v.phase === 'draw' && draft.d?.length) DO.drawn();
  if (v.phase === 'say' && draft.say) act({ k: 'say', text: draft.say });
  if (v.phase === 'bluffW' && draft.lie) act({ k: 'lie', text: draft.lie });
}, 400);

/* ---------- Gestes ---------- */
const DO = {
  solo: () => { me.name = G.clean($('#name').value, 14); save('me', me); history.replaceState(null, '', location.pathname); },
  resume: () => { const o = load('host'); o.s.tick = o.at; seen = {}; enter(o.code, o.s); },
  quit: () => {
    if (v && v.phase !== 'end' && !confirm(host ? 'Quitter ? La partie s’arrête pour tout le monde. Tu pourras la reprendre depuis l’accueil.' : 'Quitter la partie ?')) return;
    if (!host) net?.send({ t: 'bye', id: myId });
    const n = net; net = null; setTimeout(() => n?.close(), 200);
    leaveRoom(); screen = 'home'; history.replaceState(null, '', location.pathname);
  },
  mute: () => { snd.toggle(); },
  qr: () => { draft.qr = !draft.qr; },
  ink: (d) => { draft.c = +d.i; },
  undo: () => { draft.d?.pop(); paint(); },
  drawn: () => { if (draft.d?.length) act({ k: 'draw', d: draft.d.map((l) => [...l]) }); else toast('Dessine au moins un trait'); },
  ready: () => act({ k: 'ready' }),
  share: async () => {
    const url = link();
    try { if (navigator.share) { await navigator.share({ title: 'Minuit moins une', text: 'Rejoins la partie !', url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié'); } catch { toast('Impossible de copier : fais scanner le code'); }
  },
  kick: (d) => {
    const n = pl(d.id).name, live = v.phase !== 'lobby';
    if (live && !confirm(`Retirer ${n} ? La partie continue sans ce joueur, qui ne pourra revenir qu’à la prochaine.${v.players.length < 3 ? ' Il ne restera que toi : retour au salon.' : ''}`)) return;
    if (G.remove(host, d.id, Date.now())) { publish(); toast(`${n} a quitté la table`); }
  },
  back: () => { back = true; net?.send(hello()); },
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
  go: () => act({ k: 'go' }),
  word: (d) => act({ k: 'word', ok: !!d.ok }),
};
const FORMS = {
  name: () => {
    me.name = G.clean($('#name').value, 14); save('me', me);
    if (!me.name) return;
    const c = location.hash.slice(1), old = load('host');
    if (c && old?.code === c && old.s.ver === 3) { old.s.tick = old.at; enter(c, old.s); } else if (c) enter(c); else enter(newCode(), G.create([...load('seen', []), ...(old?.s?.used ?? [])]));
  },
  say: () => { draft.say = G.clean($('#say').value, 80); act({ k: 'say', text: draft.say }); },
  lie: () => { draft.lie = G.clean($('#lie').value, 60); const n = v.step; act({ k: 'lie', text: draft.lie }); setTimeout(() => { if (v?.step === n && v.phase === 'bluffW' && !v.done.includes(seat())) toast('Trop proche de la vérité ! Invente autre chose.'); }, 1200); },
};
document.addEventListener('click', (e) => { snd.unlock(); const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; DO[b.dataset.do](b.dataset); draw(); });
document.addEventListener('submit', (e) => { e.preventDefault(); FORMS[e.target.dataset.form]?.(); draw(); });
document.addEventListener('input', (e) => { if (e.target.id) draft[e.target.id] = e.target.value; });
addEventListener('hashchange', () => { if (location.hash.slice(1) !== (code ?? '')) location.reload(); });

if (location.hash && !/^#[a-z0-9]{7}$/.test(location.hash)) history.replaceState(null, '', location.pathname);
draw();
