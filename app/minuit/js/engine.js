// Moteur du jeu : fonctions pures sur un état JSON. Un seul téléphone (l'hôte) le fait tourner ; les autres reçoivent view().
import { QUIZ, CASINO, QUI, BLUFF, GAGES } from './questions.js';

export const MAX_LIVES = 5;
export const MAX_PLAYERS = 8;
export const ROUNDS = [
  { name: 'Quiz bombe', icon: '💣', rule: 'Bonne réponse : tu refiles la bombe. Mauvaise : tu la gardes. Elle explose quand elle veut, et ça coûte une vie.' },
  { name: 'Qui de nous ?', icon: '👀', rule: 'Vote pour quelqu’un, puis parie sur qui le groupe va élire. Les moins bons devins perdent une vie.' },
  { name: 'Le bluff', icon: '🎭', rule: 'Invente une fausse réponse crédible, puis trouve la vraie. 2 points pour la vérité, 1 par personne piégée. Les derniers perdent une vie.' },
  { name: 'Casino', icon: '🎰', rule: 'Tu vois le thème, tu mises tes vies, puis la question tombe. Bonne réponse : tu gagnes ta mise. Mauvaise : tu la perds.' },
  { name: 'La finale', icon: '🔥', rule: 'Les fantômes reviennent avec une vie. La mèche est courte. On joue jusqu’au dernier survivant.' },
];
export const T = { intro: 14000, wrong: 2000, boom: 5500, qui: 40000, quiR: 7000, bluffW: 75000, bluffV: 40000, bluffR: 12000, bet: 20000, casQ: 20000, casR: 7000, roundEnd: 9000 };
const COUNT = { bombs: 3, qui: 4, bluff: 3, casino: 3 };
export const POWERS = { shake: 'Séisme', flip: 'Tête en bas', swap: 'Autre question' };

export const clean = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const norm = (t) => clean(t, 200).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim()
  .replace(/^((l|d|c|de|des|du|le|la|les|un|une|est|a|avec|en) )+/, '');
/** Même présentation pour toutes les réponses du bluff : une majuscule ou une apostrophe ne doit pas trahir la vraie. */
const pretty = (t) => { const x = t.replace(/['´`]/g, '’').replace(/[.!…\s]+$/, '') || t; return x[0].toUpperCase() + x.slice(1); };
const shuffle = (a, rng) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const one = (a, rng) => a[Math.floor(rng() * a.length)];

export function cleanQuestions(list) {
  return (Array.isArray(list) ? list : []).slice(0, 30)
    .map((x) => ({ q: clean(x?.q, 140), o: (Array.isArray(x?.o) ? x.o : []).slice(0, 4).map((t) => clean(t, 60)).filter(Boolean) }))
    .filter((x) => x.q && x.o.length >= 2 && new Set(x.o.map((t) => t.toLowerCase())).size === x.o.length);
}

export const create = (used = []) => ({ phase: 'lobby', step: 0, players: [], round: -1, used, until: 0, paused: 0, alias: {} });
export const seatOf = (s, id) => (Object.hasOwn(s.alias, id) ? s.alias[id] : id);
const P = (s, id) => s.players.find((p) => p.id === id);
const alive = (s) => s.players.filter((p) => p.lives > 0);

export function join(s, { id, name, qs, gage, bot = false }) {
  if (typeof id !== 'string' || !/^[\w-]{1,40}$/.test(id)) return false;
  let p = P(s, seatOf(s, id));
  if (!p) {
    if (s.phase !== 'lobby' || s.players.length >= MAX_PLAYERS) return false;
    const color = [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !s.players.some((x) => x.color === c));
    p = { id, name: '', lives: 3, color, on: true, bot, qs: [], gage: '' };
    s.players.push(p);
  }
  if (s.phase === 'lobby') {
    let n = clean(name, 14) || 'Joueur';
    for (let i = 2; s.players.some((x) => x !== p && x.name.toLowerCase() === n.toLowerCase()); i++) n = `${clean(name, 11) || 'Joueur'} ${i}`;
    p.name = n;
    if (qs) p.qs = cleanQuestions(qs);
    if (gage !== undefined) p.gage = clean(gage, 160);
  }
  p.on = true;
  return true;
}
/** Un joueur revient depuis un autre navigateur : il reprend la place d'un absent. */
export function claim(s, id, seat) {
  const p = P(s, seat);
  if (!p || p.on || p.bot || P(s, seatOf(s, id))) return false;
  s.alias[id] = seat; p.on = true;
  return true;
}
export const leave = (s, id) => { if (s.phase === 'lobby') s.players = s.players.filter((p) => p.id !== id); };

function pick(s, list, rng) {
  let free = list.filter((x) => !s.used.includes(x.q ?? x));
  if (!free.length) { const keys = new Set(list.map((x) => x.q ?? x)); s.used = s.used.filter((k) => !keys.has(k)); free = list; }
  const x = one(free, rng);
  s.used.push(x.q ?? x);
  return x;
}
const asQ = (x, rng, extra) => { const o = shuffle(x.o, rng); return { q: x.q, o, ok: o.indexOf(x.o[0]), ...extra }; };

function go(s, phase, now) { s.phase = phase; s.step++; s.until = T[phase] ? now + T[phase] : 0; s.done = {}; }

function dealBomb(s, rng) {
  // Les questions de la famille passent souvent, mais jamais à la personne qui les a écrites.
  const own = s.players.flatMap((p) => (p.id === s.holder ? [] : p.qs.map((x) => ({ ...x, by: p.name })))).filter((x) => !s.used.includes(x.q));
  const x = own.length && rng() < 0.45 ? pick(s, own, rng) : pick(s, QUIZ, rng);
  s.q = asQ(x, rng, x.by ? { by: x.by } : {});
  s.passing = false; s.step++;
}
function startBomb(s, now, rng, holder) {
  go(s, 'bomb', now);
  const last = s.round === 4;
  const [lo, hi] = last ? [Math.max(8, 13 - s.bombs), Math.max(16, 26 - s.bombs)] : [20, 45];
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
function passTo(s, to, rng) { s.from = s.holder; s.holder = to; s.fx = null; s.lock = 0; s.last = null; dealBomb(s, rng); }

function lose(s, p, n = 1) { p.lives = Math.max(0, p.lives - n); if (!p.lives && s.round === 4) s.out.push(p.id); }

function startRound(s, now, rng) {
  s.pts = Object.fromEntries(s.players.map((p) => [p.id, 0]));
  s.turn = 0; s.bombs = 0;
  if (s.round === 0) startBomb(s, now, rng);
  if (s.round === 1) startQui(s, now, rng);
  if (s.round === 2) startBluff(s, now, rng);
  if (s.round === 3) startBet(s, now, rng);
  if (s.round === 4) startBomb(s, now, rng);
}
function startQui(s, now, rng) { go(s, 'qui', now); s.q = { q: `Qui de nous ${pick(s, QUI, rng)}` }; s.result = null; }
function startBluff(s, now, rng) { go(s, 'bluffW', now); const x = pick(s, BLUFF, rng); s.q = { q: x.q, truth: x.o[0], decoys: x.o.slice(1) }; s.result = null; }
function startBet(s, now, rng) { go(s, 'bet', now); const x = pick(s, CASINO, rng); s.q = asQ(x, rng, { t: x.t }); s.bets = {}; s.result = null; }

function endRound(s, now) {
  const before = Object.fromEntries(s.players.map((p) => [p.id, p.lives]));
  let losers = [], back = [];
  if (s.round === 1 || s.round === 2) {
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

function finish(s, now) {
  const w = alive(s)[0];
  s.rank = [...(w ? [w.id] : []), ...[...s.out].reverse()];
  s.gage = null;
  go(s, 'end', now);
}

/** Fait avancer une phase terminée (tout le monde a répondu, temps écoulé, ou l'hôte passe). */
function advance(s, now, rng) {
  const ph = s.phase;
  if (ph === 'intro') return startRound(s, now, rng);
  if (ph === 'boom') {
    if (s.round === 4) return alive(s).length < 2 ? finish(s, now) : startBomb(s, now, rng, s.boom.id);
    return s.bombs >= COUNT.bombs || alive(s).length < 2 ? endRound(s, now) : startBomb(s, now, rng, s.boom.id);
  }
  if (ph === 'qui') {
    const votes = {};
    for (const d of Object.values(s.done)) votes[d.vote] = (votes[d.vote] ?? 0) + 1;
    const max = Math.max(0, ...Object.values(votes));
    // Des voix éparpillées n'élisent personne.
    const top = max < 2 ? [] : Object.keys(votes).filter((id) => votes[id] === max);
    const good = Object.keys(s.done).filter((id) => top.includes(s.done[id].bet));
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
      for (const id of r.by) s.pts[id] += r.votes.length;
    }
    s.result = { rows };
    return go(s, 'bluffR', now);
  }
  if (ph === 'bluffR') return ++s.turn < COUNT.bluff ? startBluff(s, now, rng) : endRound(s, now);
  if (ph === 'bet') { s.bets = Object.fromEntries(s.players.map((p) => [p.id, s.done[p.id]?.n ?? 0])); return go(s, 'casQ', now); }
  if (ph === 'casQ') {
    const delta = {};
    for (const p of s.players) {
      const n = s.bets[p.id], ok = s.done[p.id]?.i === s.q.ok, was = p.lives;
      if (n) p.lives = ok ? Math.min(MAX_LIVES, was + n) : Math.max(0, was - n);
      delta[p.id] = { ok, d: p.lives - was };
    }
    s.result = { delta };
    return go(s, 'casR', now);
  }
  if (ph === 'casR') return ++s.turn < COUNT.casino ? startBet(s, now, rng) : endRound(s, now);
  if (ph === 'roundEnd') {
    s.round++;
    if (s.round === 4) for (const p of s.players) if (!p.lives) p.lives = 1;
    return go(s, 'intro', now);
  }
}

export const start = (s, now) => {
  if (s.phase !== 'lobby' || s.players.length < 2) return false;
  for (const p of s.players) p.lives = 3;
  s.round = 0; s.out = []; s.rank = null;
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

const COLLECT = ['qui', 'bluffW', 'bluffV', 'bet', 'casQ'];
const canBet = (p) => Math.max(1, Math.min(3, p.lives)); // un fantôme peut miser son âme : 1 vie à gagner, rien à perdre

/** Action d'un joueur. `step` protège contre les réponses arrivées trop tard. */
export function act(s, id, a, now, rng = Math.random) {
  const p = P(s, id);
  if (!p || !a || s.paused) return false;
  if (s.phase === 'end') {
    if (a.k !== 'gage' || s.gage || id !== s.rank.at(-1)) return false;
    const pool = s.players.filter((x) => x.id !== id && x.gage).map((x) => ({ t: x.gage, by: x.name }));
    s.gage = pool.length ? one(pool, rng) : { t: one(GAGES, rng), by: null };
    s.step++;
    return true;
  }
  if (a.k === 'power') {
    if (s.phase !== 'bomb' || p.lives || s.powers[id] || !Object.hasOwn(POWERS, a.p)) return false;
    if (a.p === 'swap' && s.passing) return false;
    s.powers[id] = true;
    if (a.p === 'swap') { dealBomb(s, rng); s.lock = 0; s.last = null; }
    s.fx = { p: a.p, by: id, until: now + 5000 };
    return true;
  }
  if (a.step !== s.step) return false;
  if (s.phase === 'bomb') {
    if (id !== s.holder) return false;
    if (s.passing) { if (a.k !== 'pass' || !targets(s).includes(a.to)) return false; passTo(s, a.to, rng); return true; }
    if (a.k !== 'ans' || now < s.lock || !Number.isInteger(a.i) || !s.q.o[a.i]) return false;
    if (a.i === s.q.ok) {
      const t = targets(s);
      if (t.length === 1) passTo(s, t[0], rng); else { s.passing = true; s.step++; }
    } else { s.last = { i: a.i, ok: s.q.ok }; s.lock = now + T.wrong; s.step++; }
    return true;
  }
  if (!COLLECT.includes(s.phase)) return false;
  if (s.phase === 'qui') { if (a.k !== 'qui' || !P(s, a.vote) || !P(s, a.bet)) return false; s.done[id] = { vote: a.vote, bet: a.bet }; }
  if (s.phase === 'bluffW') {
    const text = clean(a.text, 60);
    if (a.k !== 'lie' || !norm(text) || norm(text) === norm(s.q.truth)) return false;
    s.done[id] = { text };
  }
  if (s.phase === 'bluffV') { if (a.k !== 'ans' || !s.opts[a.i] || s.opts[a.i].by?.includes(id)) return false; s.done[id] = { i: a.i }; }
  if (s.phase === 'bet') { if (a.k !== 'bet' || !Number.isInteger(a.n) || a.n < 0 || a.n > canBet(p)) return false; s.done[id] = { n: a.n }; }
  if (s.phase === 'casQ') { if (a.k !== 'ans' || s.done[id] || !Number.isInteger(a.i) || !s.q.o[a.i]) return false; s.done[id] = { i: a.i }; }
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
      lose(s, p); s.bombs++; s.boom = { id: p.id, dead: !p.lives };
      go(s, 'boom', now);
      return true;
    }
    let ch = false;
    if (s.fx && now >= s.fx.until) { s.fx = null; ch = true; }
    if (s.lock && now >= s.lock) { s.lock = 0; s.last = null; dealBomb(s, rng); ch = true; }
    if (!P(s, s.holder).on) { const t = targets(s).filter((id) => P(s, id).on); if (t.length) { passTo(s, one(t, rng), rng); ch = true; } }
    return ch;
  }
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
    players: s.players.map((p) => ({ id: p.id, name: p.name, lives: p.lives, color: p.color, on: p.on, bot: p.bot, nq: p.qs.length, gage: !!p.gage })),
  };
  if (s.phase === 'lobby') return v;
  if (s.phase === 'bomb') {
    Object.assign(v, { holder: s.holder, passing: s.passing, targets: s.passing ? targets(s) : [], q: { q: s.q.q, o: s.q.o, by: s.q.by }, last: s.last, age: ref - s.start, fx: s.fx && { p: s.fx.p, by: s.fx.by }, powers: Object.keys(s.powers) });
  }
  if (s.phase === 'boom') v.boom = s.boom;
  if (COLLECT.includes(s.phase)) v.done = Object.keys(s.done);
  if (s.phase === 'qui' || s.phase === 'quiR' || s.phase === 'bluffW') v.q = { q: s.q.q };
  if (s.phase === 'bluffV') v.q = { q: s.q.q, o: s.opts.map((o) => o.t) };
  if (s.phase === 'bluffR') v.q = { q: s.q.q };
  if (s.phase === 'bet') v.q = { t: s.q.t };
  if (s.phase === 'casQ') { v.q = { t: s.q.t, q: s.q.q, o: s.q.o }; v.bets = s.bets; }
  if (s.phase === 'casR') { v.q = { t: s.q.t, q: s.q.q, o: s.q.o, ok: s.q.ok }; v.bets = s.bets; }
  if (['quiR', 'bluffR', 'casR', 'roundEnd'].includes(s.phase)) { v.result = s.result; v.pts = s.pts; }
  if (s.phase === 'end') { v.rank = s.rank; v.gage = s.gage; }
  return v;
}

/** Robots d'essai : jouent au hasard, pour tester seul. */
export function botAct(s, now, rng = Math.random) {
  let ch = false;
  for (const p of s.players) {
    if (!p.bot || rng() > 0.09) continue;
    const step = s.step, right = rng() < 0.6;
    if (s.phase === 'bomb') {
      if (p.id === s.holder) ch = act(s, p.id, s.passing ? { k: 'pass', to: one(targets(s), rng), step } : { k: 'ans', i: right ? s.q.ok : Math.floor(rng() * s.q.o.length), step }, now, rng) || ch;
      else if (!p.lives && rng() < 0.1) ch = act(s, p.id, { k: 'power', p: one(Object.keys(POWERS), rng) }, now, rng) || ch;
    } else if (COLLECT.includes(s.phase) && !s.done[p.id]) {
      const who = () => one(s.players, rng).id;
      const a = { qui: () => ({ k: 'qui', vote: who(), bet: who() }), bluffW: () => ({ k: 'lie', text: one(s.q.decoys, rng) }), bluffV: () => ({ k: 'ans', i: Math.floor(rng() * s.opts.length) }),
        bet: () => ({ k: 'bet', n: Math.floor(rng() * (canBet(p) + 1)) }), casQ: () => ({ k: 'ans', i: right ? s.q.ok : Math.floor(rng() * s.q.o.length) }) }[s.phase]();
      ch = act(s, p.id, { ...a, step }, now, rng) || ch;
    } else if (s.phase === 'end' && !s.gage && s.rank.at(-1) === p.id) ch = act(s, p.id, { k: 'gage' }, now, rng) || ch;
  }
  return ch;
}
