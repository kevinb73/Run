// Moteur du jeu : fonctions pures sur un état JSON. Un seul téléphone (l'hôte) le fait tourner ; les autres reçoivent view().
import { QUIZ, MIMES, QUI, BLUFF, DESSINS, BOT_MOTS } from './questions.js';

export const MAX_LIVES = 5;
export const MAX_PLAYERS = 8;
export const ROUNDS = [
  { name: 'Quiz bombe', how: ['Un seul joueur répond à la fois : celui qui a la bombe.', 'Bonne réponse, il la refile. Mauvaise, il la garde.', 'Quand elle explose, il perd une vie.'] },
  { name: 'Qui de nous ?', how: ['Tout le monde joue en même temps.', 'Vote pour quelqu’un, puis parie sur qui sera élu.', 'Les moins bons devins perdent une vie.'] },
  { name: 'Le bluff', how: ['Invente une fausse réponse crédible.', 'Retrouve ensuite la vraie parmi toutes les autres.', '2 points pour la vérité, 1 par personne piégée. Les derniers perdent une vie.'] },
  { name: 'Le dessin qui dérape', how: ['On te donne une phrase absurde : dessine-la.', 'Le suivant écrit ce qu’il croit y voir, puis un autre le redessine.', 'On découvre le massacre ensemble. Le plus drôle gagne une vie.'] },
  { name: 'Mime express', how: ['Chacun son tour devine : il pose son téléphone et regarde les autres.', 'Le mot s’affiche chez tous les autres, qui le miment sans parler.', 'Il a trouvé ? Un mime touche « Trouvé ! » et le mot suivant arrive. Celui qui en devine le moins perd une vie.'] },
  { name: 'La finale', how: ['La bombe revient, avec une mèche plus courte.', 'Les fantômes reprennent une vie.', 'On joue jusqu’au dernier survivant.'] },
];
const LAST = ROUNDS.length - 1;
// intro: 0 = pas de limite, le jeu attend que tout le monde ait touché « J'ai compris ».
export const T = { draw: 60000, say: 40000, reveal: 12000, laugh: 30000, laughR: 7000, intro: 0, wrong: 2000, boom: 5500, qui: 40000, quiR: 7000, bluffW: 75000, bluffV: 40000, bluffR: 12000, mimeGo: 0, mime: 60000, mimeR: 9000, roundEnd: 10000 };
const COUNT = { bombs: 3, qui: 3, bluff: 3 };
export const POWERS = { shake: 'Séisme', flip: 'Tête en bas', swap: 'Autre question' };

export const clean = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const norm = (t) => clean(t, 200).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim()
  .replace(/^((l|d|c|de|des|du|le|la|les|un|une|est|a|avec|en) )+/, '');
/** Même présentation pour toutes les réponses du bluff : une majuscule ou une apostrophe ne doit pas trahir la vraie. */
const pretty = (t) => { const x = t.replace(/['´`]/g, '’').replace(/[.!…\s]+$/, '') || t; return x[0].toUpperCase() + x.slice(1); };
const shuffle = (a, rng) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const one = (a, rng) => a[Math.floor(rng() * a.length)];

/** Empreinte courte d'une question : chaque téléphone retient celles qu'il a vues sans stocker leur texte. */
export const key = (x) => { let h = 5381; for (const c of x.q ?? x) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return `k${h.toString(36)}`; };
const isKey = (k) => typeof k === 'string' && /^k[a-z0-9]{1,7}$/.test(k);
export const create = (used = []) => ({ ver: 3, phase: 'lobby', step: 0, players: [], round: -1, used: [...new Set(used.map((u) => (isKey(u) ? u : key(u))))], until: 0, paused: 0, alias: {} });
export const seatOf = (s, id) => (Object.hasOwn(s.alias, id) ? s.alias[id] : id);
const P = (s, id) => s.players.find((p) => p.id === id);
const alive = (s) => s.players.filter((p) => p.lives > 0);

/** Retiré par l'hôte : son téléphone ne rentre plus tout seul, il faut un geste (`back`). */
export const isGone = (s, id) => (s.gone ?? []).some((g) => g.ids.includes(id));

export function join(s, { id, name, seen, bot = false, back = false }) {
  if (typeof id !== 'string' || !/^[\w-]{1,40}$/.test(id)) return false;
  let p = P(s, seatOf(s, id));
  if (!p) {
    if (s.phase !== 'lobby' || s.players.length >= MAX_PLAYERS || (isGone(s, id) && !back && !bot)) return false;
    if (s.gone) s.gone = s.gone.filter((g) => !g.ids.includes(id));
    const color = [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !s.players.some((x) => x.color === c));
    p = { id, name: '', lives: 3, color, on: true, bot };
    s.players.push(p);
  }
  if (s.phase === 'lobby') {
    let n = clean(name, 14) || 'Joueur';
    for (let i = 2; s.players.some((x) => x !== p && x.name.toLowerCase() === n.toLowerCase()); i++) n = `${clean(name, 11) || 'Joueur'} ${i}`;
    p.name = n;
    // Ce qu'un invité a déjà vu ailleurs est écarté pour toute la table.
    if (Array.isArray(seen)) s.used = [...new Set([...seen.slice(0, 800).filter((k) => isKey(k) && !s.used.includes(k)), ...s.used])];
  }
  p.on = true;
  return true;
}
/** Un joueur revient depuis un autre navigateur : il reprend la place d'un absent. */
export function claim(s, id, seat) {
  const p = P(s, seat);
  if (!p || p.on || p.bot || isGone(s, id) || P(s, seatOf(s, id))) return false;
  s.alias[id] = seat; p.on = true;
  return true;
}
export const leave = (s, id) => { if (s.phase === 'lobby') s.players = s.players.filter((p) => p.id !== id); };

/** L'hôte retire un joueur, à tout moment. La manche en cours continue sans lui. */
export function remove(s, id, at, rng = Math.random) {
  const k = s.players.findIndex((p) => p.id === id), p = s.players[k], now = s.paused || at;
  if (!p || s.phase === 'end') return false;
  const ids = [id, ...Object.keys(s.alias).filter((a) => s.alias[a] === id)];
  for (const a of ids) delete s.alias[a];
  // On garde son nom : il a pu signer un dessin ou un bluff encore à l'écran.
  s.gone = [...(s.gone ?? []), { id, ids, name: p.name, color: p.color }].slice(-40);
  if (s.phase === 'draw' || s.phase === 'say') {
    // Sa feuille part avec lui, et chacun garde celle qu'il a en main.
    const c = s.chains.indexOf(sheet(s, id));
    s.chains.splice(c, 1);
    if (c > k) s.chains.push(s.chains.shift());
  }
  s.players.splice(k, 1);
  if (s.phase === 'lobby') return true;
  s.out = s.out.filter((x) => x !== id);
  if (s.players.length < 2) { again(s); return true; }
  delete s.done[id];
  if (s.phase === 'qui') for (const [x, d] of Object.entries(s.done)) if (d.vote === id || d.bet === id) delete s.done[x];
  if (s.phase === 'bomb') {
    if (alive(s).length < 2) { if (s.round === LAST) { finish(s, now); s.paused = 0; } else endRound(s, now); }
    else if (s.holder === id) { const on = alive(s).filter((x) => x.on); passTo(s, one(on.length ? on : alive(s), rng).id, now, rng); s.from = null; }
  } else if (s.phase.startsWith('mime')) {
    if (k < s.turn || (k === s.turn && s.phase === 'mimeR')) s.turn--;
    else if (k === s.turn) { if (s.turn < s.players.length) startMime(s, now); else endRound(s, now); }
  }
  return true;
}

function pick(s, all, rng) {
  // Seul avec des robots, on pioche dans une moitié réservée aux essais : le reste garde la surprise pour la vraie partie.
  const list = s.players.filter((p) => !p.bot).length < 2 ? all.filter((_, i) => i % 2 === 0) : all;
  let free = list.filter((x) => !s.used.includes(key(x)));
  // Tout a été vu : on reprend parmi les plus anciennes.
  if (!free.length) free = [...list].sort((a, b) => s.used.indexOf(key(a)) - s.used.indexOf(key(b))).slice(0, Math.ceil(list.length / 3));
  const x = one(free, rng), k = key(x);
  s.used = [...s.used.filter((u) => u !== k), k];
  return x;
}
const asQ = (x, rng, extra) => { const o = shuffle(x.o, rng); return { q: x.q, o, ok: o.indexOf(x.o[0]), ...extra }; };

function go(s, phase, now) { s.phase = phase; s.step++; s.until = T[phase] ? now + T[phase] : 0; s.done = {}; }

/** La mèche est secrète, mais jamais injuste : il reste toujours au moins `ms` pour lire et répondre. */
const atLeast = (s, now, ms) => { if (s.fuse - now < ms) s.fuse = now + ms; };
// Le délai garanti raccourcit à chaque passe, sinon des joueurs rapides se la renverraient sans fin.
export const GRACE = { pass: 9000, less: 600, floor: 4500, jitter: 2500, wrong: 6000, choose: 4500 };
function dealBomb(s, rng) { s.q = asQ(pick(s, QUIZ, rng), rng); s.passing = false; s.step++; }
function startBomb(s, now, rng, holder) {
  go(s, 'bomb', now);
  const last = s.round === LAST;
  const [lo, hi] = last ? [Math.max(9, 13 - s.bombs), Math.max(16, 26 - s.bombs)] : [20, 45];
  s.turn = s.bombs; s.wrongs = 0; s.passes = 0;
  s.start = now; s.fuse = now + (lo + rng() * (hi - lo)) * 1000;
  s.lock = 0; s.from = null; s.last = null; s.fx = null; s.powers = {};
  s.holder = holder && P(s, holder)?.lives > 0 && P(s, holder).on ? holder : one(alive(s).filter((p) => p.on).length ? alive(s).filter((p) => p.on) : alive(s), rng).id;
  dealBomb(s, rng);
}
export function targets(s) {
  const others = alive(s).filter((p) => p.id !== s.holder);
  const on = others.filter((p) => p.on);
  const pool = on.length ? on : others;
  const notBack = pool.filter((p) => p.id !== s.from);
  return (notBack.length ? notBack : pool).map((p) => p.id);
}
function passTo(s, to, now, rng) { s.from = s.holder; s.holder = to; s.fx = null; s.lock = 0; s.last = null; dealBomb(s, rng); atLeast(s, now, Math.max(GRACE.floor, GRACE.pass - GRACE.less * s.passes++) + rng() * GRACE.jitter); }

function lose(s, p, n = 1) { p.lives = Math.max(0, p.lives - n); if (!p.lives && s.round === LAST) s.out.push(p.id); }

function startRound(s, now, rng) {
  s.pts = Object.fromEntries(s.players.map((p) => [p.id, 0]));
  s.turn = 0; s.bombs = 0;
  if (s.round === 0) startBomb(s, now, rng);
  if (s.round === 1) startQui(s, now, rng);
  if (s.round === 2) startBluff(s, now, rng);
  if (s.round === 3) startDraw(s, now, rng);
  if (s.round === 4) startMime(s, now);
  if (s.round === LAST) startBomb(s, now, rng);
}
function startQui(s, now, rng) { go(s, 'qui', now); s.q = { q: `Qui de nous ${pick(s, QUI, rng)}` }; s.result = null; }
function startBluff(s, now, rng) { go(s, 'bluffW', now); const x = pick(s, BLUFF, rng); s.q = { q: x.q, truth: x.o[0], decoys: x.o.slice(1) }; s.result = null; }
function startDraw(s, now, rng) {
  s.chains = s.players.map(() => ({ t: pick(s, DESSINS, rng), items: [] }));
  go(s, 'draw', now);
}
/** Au tour n, chaque joueur reçoit la feuille de son voisin : jamais deux fois la même. */
const sheet = (s, id) => { const n = s.players.length; return s.chains[(s.players.findIndex((p) => p.id === id) - s.chains[0].items.length + 4 * n) % n]; };
const INK = 4;
export const DRAW = 300;
/** Un dessin : des traits [couleur, x, y, x, y…]. Tout ce qui dépasse est écarté. */
export function cleanDrawing(d) {
  let left = 2600; const out = [];
  for (const l of Array.isArray(d) ? d : []) {
    if (!Array.isArray(l) || l.length < 5 || left < 5) continue;
    const pts = l.slice(1, left - (left % 2 ? 0 : 1)).map((n) => Math.max(0, Math.min(DRAW, Math.round(+n || 0))));
    if (pts.length % 2) pts.pop();
    left -= pts.length + 1; out.push([Math.abs(Math.trunc(+l[0] || 0)) % INK, ...pts]);
  }
  return out;
}
const drawings = (s) => s.chains.flatMap((c) => c.items.filter((x) => x.d?.length));

function startMime(s, now) { s.guess = s.players[s.turn].id; s.words = []; s.word = null; go(s, 'mimeGo', now); }
const nextWord = (s, now, rng) => { s.word = pick(s, MIMES, rng); s.lock = now + 800; s.step++; };

function endRound(s, now) {
  const before = Object.fromEntries(s.players.map((p) => [p.id, p.lives]));
  let losers = [], back = [];
  if ([1, 2, 4].includes(s.round)) {
    const v = s.players.map((p) => s.pts[p.id]);
    const min = Math.min(...v), max = Math.max(...v);
    if (min !== max) {
      for (const p of s.players) {
        if (s.pts[p.id] === min && p.lives) { lose(s, p); losers.push(p.id); }
        if (s.pts[p.id] === max && !before[p.id]) { p.lives = 1; back.push(p.id); }
      }
    }
  }
  s.result = { losers, back };
  go(s, 'roundEnd', now);
}

/** Petits titres de fin : ce que chacun a fait de plus remarquable, pour le meilleur et pour le pire. */
const TITLES = { boom: ['Paratonnerre', 'a sauté le plus souvent'], liar: ['Baron du mensonge', 'a piégé le plus de monde'], fool: ['Grand naïf', 'a gobé le plus de bluffs'], art: ['Artiste incompris', 'a signé le dessin le plus drôle'], seer: ['Voyant extralucide', 'a deviné le plus de mimes'], star: ['Élu du peuple', 'a récolté le plus de votes'], wrong: ['Roi de l’à-peu-près', 'a donné le plus de mauvaises réponses'] };
const stat = (s, k, id, n = 1) => { const o = (s.stats ??= {})[k] ??= {}; o[id] = (o[id] ?? 0) + n; };
function awards(s) {
  return Object.keys(TITLES).flatMap((k) => {
    const o = s.stats?.[k] ?? {}, max = Math.max(0, ...Object.keys(o).filter((id) => P(s, id)).map((id) => o[id])), ids = Object.keys(o).filter((id) => o[id] === max && P(s, id));
    return max && ids.length === 1 ? [{ t: TITLES[k][0], why: TITLES[k][1], id: ids[0] }] : [];
  });
}
function finish(s, now) {
  const w = alive(s)[0];
  s.rank = [...(w ? [w.id] : []), ...[...s.out].reverse()];
  s.awards = awards(s);
  go(s, 'end', now);
}

/** Fait avancer une phase terminée (tout le monde a répondu, temps écoulé, ou l'hôte passe). */
function advance(s, now, rng) {
  const ph = s.phase;
  if (ph === 'intro') return startRound(s, now, rng);
  if (ph === 'boom') {
    if (s.round === LAST) return alive(s).length < 2 ? finish(s, now) : startBomb(s, now, rng, s.boom.id);
    return s.bombs >= COUNT.bombs || alive(s).length < 2 ? endRound(s, now) : startBomb(s, now, rng, s.boom.id);
  }
  if (ph === 'qui') {
    const votes = {};
    for (const d of Object.values(s.done)) votes[d.vote] = (votes[d.vote] ?? 0) + 1;
    const max = Math.max(0, ...Object.values(votes));
    // Des voix éparpillées n'élisent personne.
    const top = max < 2 ? [] : Object.keys(votes).filter((id) => votes[id] === max);
    const good = Object.keys(s.done).filter((id) => top.includes(s.done[id].bet));
    for (const [id, n] of Object.entries(votes)) stat(s, 'star', id, n);
    for (const id of good) s.pts[id]++;
    s.result = { votes, top, good };
    return go(s, 'quiR', now);
  }
  if (ph === 'quiR') return ++s.turn < COUNT.qui ? startQui(s, now, rng) : endRound(s, now);
  if (ph === 'bluffW') {
    const opts = [{ t: s.q.truth, by: null }];
    for (const [id, d] of Object.entries(s.done)) {
      const same = opts.find((o) => o.by && norm(o.t) === norm(d.text));
      if (same) same.by.push(id); else opts.push({ t: d.text, by: [id] });
    }
    for (const t of s.q.decoys) if (opts.length < 4 && !opts.some((o) => norm(o.t) === norm(t))) opts.push({ t, by: [] });
    s.opts = shuffle(opts.map((o) => ({ ...o, t: pretty(o.t) })), rng);
    return go(s, 'bluffV', now);
  }
  if (ph === 'bluffV') {
    const rows = s.opts.map((o, i) => ({ t: o.t, truth: !o.by, by: o.by ?? [], votes: Object.keys(s.done).filter((id) => s.done[id].i === i) }));
    for (const r of rows) {
      if (r.truth) for (const id of r.votes) s.pts[id] += 2;
      else for (const id of r.votes) stat(s, 'fool', id);
      for (const id of r.by) { s.pts[id] += r.votes.length; if (r.votes.length) stat(s, 'liar', id, r.votes.length); }
    }
    s.result = { rows };
    return go(s, 'bluffR', now);
  }
  if (ph === 'bluffR') return ++s.turn < COUNT.bluff ? startBluff(s, now, rng) : endRound(s, now);
  if (ph === 'draw' || ph === 'say') {
    const jobs = s.players.map((p) => [sheet(s, p.id), p.id]);
    for (const [c, id] of jobs) c.items.push(ph === 'draw' ? { by: id, d: s.done[id]?.d ?? [] } : { by: id, t: s.done[id]?.t || 'Aucune idée' });
    if (s.chains[0].items.length < Math.min(4, s.players.length)) return go(s, ph === 'draw' ? 'say' : 'draw', now);
    s.turn = 0; s.shown = 0;
    return go(s, 'reveal', now);
  }
  if (ph === 'reveal') {
    if (s.shown < s.chains[s.turn].items.length) s.shown++;
    else if (s.turn < s.chains.length - 1) { s.turn++; s.shown = 0; } else return drawings(s).length ? go(s, 'laugh', now) : endRound(s, now);
    return go(s, 'reveal', now);
  }
  if (ph === 'laugh') {
    const all = drawings(s), n = all.map((_, i) => Object.values(s.done).filter((d) => d.i === i).length), max = Math.max(...n);
    const win = max ? all.filter((_, i) => n[i] === max) : [];
    for (const id of new Set(win.map((x) => x.by))) { const p = P(s, id); if (!p) continue; p.lives = Math.min(MAX_LIVES, p.lives + 1); stat(s, 'art', id); }
    s.result = { win };
    return go(s, 'laughR', now);
  }
  if (ph === 'laughR') return endRound(s, now);
  if (ph === 'mimeGo') { go(s, 'mime', now); return nextWord(s, now, rng); }
  if (ph === 'mime') { s.words.push({ t: s.word, ok: false }); s.lock = 0; return go(s, 'mimeR', now); }
  if (ph === 'mimeR') return ++s.turn < s.players.length ? startMime(s, now) : endRound(s, now);
  if (ph === 'roundEnd') {
    s.round++;
    if (s.round === LAST) for (const p of s.players) if (!p.lives) p.lives = 1;
    return go(s, 'intro', now);
  }
}

export const start = (s, now) => {
  if (s.phase !== 'lobby' || s.players.length < 2) return false;
  for (const p of s.players) p.lives = 3;
  s.round = 0; s.out = []; s.rank = null; s.stats = {};
  go(s, 'intro', now);
  return true;
};
export function again(s) {
  s.phase = 'lobby'; s.step++; s.round = -1; s.until = 0; s.paused = 0; s.q = null;
  s.players = s.players.filter((p) => p.on);
}

function shift(s, d) { for (const k of ['until', 'fuse', 'start', 'lock']) if (s[k]) s[k] += d; if (s.fx) s.fx.until += d; }
export function pause(s, now) {
  if (s.phase === 'lobby' || s.phase === 'end') return;
  if (s.paused) { shift(s, now - s.paused); s.paused = 0; s.tick = now; } else s.paused = now;
}

const COLLECT = ['intro', 'qui', 'bluffW', 'bluffV', 'draw', 'say', 'laugh'];

/** Action d'un joueur. `step` protège contre les réponses arrivées trop tard. */
export function act(s, id, a, now, rng = Math.random) {
  const p = P(s, id);
  if (!p || !a || s.paused) return false;
  if (a.k === 'power') {
    if (s.phase !== 'bomb' || p.lives || s.powers[id] || !Object.hasOwn(POWERS, a.p)) return false;
    if (a.p === 'swap' && s.passing) return false;
    s.powers[id] = true;
    if (a.p === 'swap') { dealBomb(s, rng); atLeast(s, now, GRACE.wrong); s.lock = 0; s.last = null; }
    s.fx = { p: a.p, by: id, until: now + 5000 };
    return true;
  }
  if (a.step !== s.step) return false;
  if (s.phase === 'bomb') {
    if (id !== s.holder) return false;
    if (s.passing) { if (a.k !== 'pass' || !targets(s).includes(a.to)) return false; passTo(s, a.to, now, rng); return true; }
    if (a.k !== 'ans' || now < s.lock || !Number.isInteger(a.i) || !s.q.o[a.i]) return false;
    if (a.i === s.q.ok) {
      const t = targets(s);
      if (t.length === 1) passTo(s, t[0], now, rng); else { s.passing = true; s.step++; atLeast(s, now, GRACE.choose); }
    } else { stat(s, 'wrong', id); s.last = { i: a.i, ok: s.q.ok }; s.lock = now + T.wrong; s.step++; }
    return true;
  }
  if (s.phase === 'mimeGo') { if (a.k !== 'go' || id !== s.guess) return false; advance(s, now, rng); return true; }
  if (s.phase === 'mime') {
    // Un seul appui compte, même si deux mimes touchent « Trouvé ! » en même temps.
    if (a.k !== 'word' || id === s.guess || now < s.lock) return false;
    s.words.push({ t: s.word, ok: !!a.ok }); if (a.ok) { s.pts[s.guess]++; stat(s, 'seer', s.guess); }
    nextWord(s, now, rng);
    return true;
  }
  if (!COLLECT.includes(s.phase)) return false;
  if (s.phase === 'intro') { if (a.k !== 'ready' || s.done[id]) return false; s.done[id] = {}; }
  if (s.phase === 'qui') { if (a.k !== 'qui' || !P(s, a.vote) || !P(s, a.bet)) return false; s.done[id] = { vote: a.vote, bet: a.bet }; }
  if (s.phase === 'bluffW') {
    const text = clean(a.text, 60);
    if (a.k !== 'lie' || !norm(text) || norm(text) === norm(s.q.truth)) return false;
    s.done[id] = { text };
  }
  if (s.phase === 'bluffV') { if (a.k !== 'ans' || !s.opts[a.i] || s.opts[a.i].by?.includes(id)) return false; s.done[id] = { i: a.i }; }
  if (s.phase === 'draw') { if (a.k !== 'draw') return false; s.done[id] = { d: cleanDrawing(a.d) }; }
  if (s.phase === 'say') { const t = clean(a.text, 80); if (a.k !== 'say' || !t) return false; s.done[id] = { t }; }
  if (s.phase === 'laugh') { const x = drawings(s)[a.i]; if (a.k !== 'ans' || !x || x.by === id) return false; s.done[id] = { i: a.i }; }
  return true;
}

/** À appeler plusieurs fois par seconde. Rend true si quelque chose a changé. */
export function tick(s, now, rng = Math.random) {
  // Téléphone de l'hôte mis en veille : on décale tout au lieu de faire exploser la bombe au réveil.
  const gap = now - (s.tick ?? now);
  s.tick = now;
  if (s.phase === 'lobby' || s.phase === 'end' || s.paused) return false;
  if (gap > 3000) shift(s, gap);
  if (s.phase === 'bomb') {
    if (now >= s.fuse) {
      const p = P(s, s.holder);
      lose(s, p); s.bombs++; stat(s, 'boom', p.id); s.boom = { id: p.id, dead: !p.lives, q: s.q.q, a: s.q.o[s.q.ok] };
      go(s, 'boom', now);
      return true;
    }
    let ch = false;
    if (s.fx && now >= s.fx.until) { s.fx = null; ch = true; }
    if (s.lock && now >= s.lock) { s.lock = 0; s.last = null; dealBomb(s, rng); if (s.wrongs++ < 2) atLeast(s, now, GRACE.wrong); ch = true; }
    if (!P(s, s.holder).on) { const t = targets(s).filter((id) => P(s, id).on); if (t.length) { passTo(s, one(t, rng), now, rng); ch = true; } }
    return ch;
  }
  if (s.phase === 'mimeGo' && !P(s, s.guess).on) { if (++s.turn < s.players.length) startMime(s, now); else endRound(s, now); return true; }
  const wait = s.players.filter((p) => p.on);
  if ((COLLECT.includes(s.phase) && wait.length && wait.every((p) => s.done[p.id])) || (s.until && now >= s.until)) { advance(s, now, rng); return true; }
  return false;
}
export const skip = (s, now, rng = Math.random) => { if (s.paused || ['lobby', 'end', 'bomb', 'boom'].includes(s.phase)) return false; advance(s, now, rng); return true; };

/** Ce que tout le monde a le droit de voir : ni bonnes réponses, ni auteurs, ni mèche. */
export function view(s, now) {
  const ref = s.paused || now;
  const v = {
    phase: s.phase, step: s.step, round: s.round, paused: !!s.paused, alias: s.alias, turn: s.turn ?? 0,
    left: s.until ? Math.max(0, s.until - ref) : 0, total: T[s.phase] ?? 0,
    players: s.players.map((p) => ({ id: p.id, name: p.name, lives: p.lives, color: p.color, on: p.on, bot: p.bot })),
    gone: s.gone ?? [],
  };
  if (s.phase === 'lobby') return v;
  if (s.phase === 'bomb') {
    Object.assign(v, { holder: s.holder, passing: s.passing, targets: s.passing ? targets(s) : [], q: { q: s.q.q, o: s.q.o }, last: s.last, age: ref - s.start, fx: s.fx && { p: s.fx.p, by: s.fx.by }, powers: Object.keys(s.powers) });
  }
  if (s.phase === 'boom') v.boom = s.boom;
  if (COLLECT.includes(s.phase)) v.done = Object.keys(s.done);
  if (s.phase === 'qui' || s.phase === 'quiR' || s.phase === 'bluffW') v.q = { q: s.q.q };
  if (s.phase === 'bluffV') v.q = { q: s.q.q, o: s.opts.map((o) => o.t) };
  if (s.phase === 'bluffR') v.q = { q: s.q.q };
  if (s.phase === 'draw' || s.phase === 'say') v.task = Object.fromEntries(s.players.map((p) => { const c = sheet(s, p.id), x = c.items.at(-1); return [p.id, s.phase === 'say' ? x.d : x?.t ?? c.t]; }));
  if (s.phase === 'reveal') { const c = s.chains[s.turn]; v.chain = { t: c.t, items: c.items.slice(0, s.shown), more: s.shown < c.items.length, n: s.chains.length }; }
  if (s.phase === 'laugh') v.art = drawings(s);
  if (s.phase === 'laughR') v.result = s.result;
  if (s.phase.startsWith('mime')) Object.assign(v, { guess: s.guess, word: s.phase === 'mime' ? s.word : null, words: s.words, pts: s.pts });
  if (['quiR', 'bluffR', 'roundEnd'].includes(s.phase)) { v.result = s.result; v.pts = s.pts; }
  if (s.phase === 'roundEnd' || s.phase === 'end') v.used = s.used;
  if (s.phase === 'end') { v.rank = s.rank; v.awards = s.awards; }
  return v;
}

/** Robots d'essai : jouent au hasard, pour tester seul. */
export function botAct(s, now, rng = Math.random, plays = (p) => p.bot) {
  let ch = false;
  for (const p of s.players) {
    if (!plays(p) || rng() > (s.phase === 'bomb' ? 0.045 : 0.09)) continue;
    const step = s.step, right = rng() < 0.6;
    if (s.phase === 'bomb') {
      if (p.id === s.holder) ch = act(s, p.id, s.passing ? { k: 'pass', to: one(targets(s), rng), step } : { k: 'ans', i: right ? s.q.ok : Math.floor(rng() * s.q.o.length), step }, now, rng) || ch;
      else if (!p.lives && rng() < 0.1) ch = act(s, p.id, { k: 'power', p: one(Object.keys(POWERS), rng) }, now, rng) || ch;
    } else if (COLLECT.includes(s.phase) && !s.done[p.id]) {
      const who = () => one(s.players, rng).id;
      const a = { intro: () => ({ k: 'ready' }), qui: () => ({ k: 'qui', vote: who(), bet: who() }), bluffW: () => ({ k: 'lie', text: one(s.q.decoys, rng) }), bluffV: () => ({ k: 'ans', i: Math.floor(rng() * s.opts.length) }),
        laugh: () => ({ k: 'ans', i: Math.floor(rng() * drawings(s).length) }), say: () => ({ k: 'say', text: one(BOT_MOTS, rng) }),
        draw: () => ({ k: 'draw', d: [...Array(5)].map(() => { let x = 50 + rng() * 200, y = 50 + rng() * 200, a = rng() * 6; return [Math.floor(rng() * INK), ...[...Array(26)].flatMap(() => { a += (rng() - 0.4) * 1.3; x += Math.cos(a) * 11; y += Math.sin(a) * 11; return [x, y]; })]; }) }),
      }[s.phase]();
      ch = act(s, p.id, { ...a, step }, now, rng) || ch;
    } else if (s.phase === 'mimeGo' && p.id === s.guess) ch = act(s, p.id, { k: 'go', step }, now, rng) || ch;
    // Un robot ne touche à rien si une vraie personne mime : c'est à elle de dire si c'est trouvé.
    else if (s.phase === 'mime' && p.id !== s.guess && !s.players.some((x) => x.id !== s.guess && x.on && !plays(x)) && rng() < 0.12) ch = act(s, p.id, { k: 'word', ok: rng() < 0.75, step }, now, rng) || ch;
  }
  return ch;
}
