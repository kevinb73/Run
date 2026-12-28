import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../app/minuit/js/engine.js';
import { QUIZ, BLUFF, QUI, DESSINS, MIMES } from '../app/minuit/js/questions.js';

const seeded = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
function table(names = ['A', 'B', 'C', 'D'], bot = false) { const s = G.create(); names.forEach((n) => G.join(s, { id: n, name: n, bot })); return s; }
/** Amène la partie jusqu'à une phase donnée en laissant filer le temps. */
function until(s, phase, t, rng) { for (let i = 0; i < 1e5 && s.phase !== phase; i++) { t += 200; if (s.phase === 'mimeGo') G.act(s, s.guess, { k: 'go', step: s.step }, t, rng); if (s.phase === 'intro') for (const p of s.players) G.act(s, p.id, { k: 'ready', step: s.step }, t, rng); G.tick(s, t, rng); } assert.equal(s.phase, phase); return t; }

test('questions : 4 choix distincts, pas de doublon', () => {
  for (const x of QUIZ) { assert.equal(x.o.length, 4, x.q); assert.equal(new Set(x.o).size, 4, x.q); assert.ok(x.q); }
  for (const x of BLUFF) assert.equal(x.o.length, 3, x.q);
  for (const l of [QUIZ.map((x) => x.q), BLUFF.map((x) => x.q), QUI, DESSINS, MIMES]) assert.equal(new Set(l).size, l.length);
  assert.ok(QUIZ.length > 100);
});

test('300 parties de robots se terminent, avec un classement complet', () => {
  const durations = [];
  for (let g = 0; g < 300; g++) {
    const rng = seeded(g + 1), n = 2 + (g % 4);
    const s = table(['A', 'B', 'C', 'D', 'E'].slice(0, n), true);
    let t = 1e6; G.start(s, t);
    const t0 = t;
    while (s.phase !== 'end') {
      t += 200; G.botAct(s, t, rng); G.tick(s, t, rng);
      for (const p of s.players) assert.ok(p.lives >= 0 && p.lives <= G.MAX_LIVES);
      assert.ok(t - t0 < 3.6e6, 'partie de plus d’une heure');
    }
    assert.equal(new Set(s.rank).size, n); assert.equal(s.rank.length, n);
    durations.push((t - t0) / 60000);
  }
  durations.sort((a, b) => a - b);
  console.log('durée médiane avec robots (min)', durations[150].toFixed(1), 'max', durations.at(-1).toFixed(1));
});

test('la vue ne trahit rien', () => {
  const s = table(); const rng = seeded(3); G.start(s, 0);
  let t = until(s, 'bomb', 0, rng);
  let v = G.view(s, t);
  assert.equal(v.q.ok, undefined); assert.ok(!JSON.stringify(v).includes('fuse'));
  t = until(s, 'bluffW', t, rng);
  assert.ok(!JSON.stringify(G.view(s, t)).includes(s.q.truth));
});

test('bombe : bonne réponse, choix, pas de renvoi direct ; mauvaise réponse, on garde', () => {
  const s = table(); const rng = seeded(5); G.start(s, 0);
  const t = until(s, 'bomb', 0, rng), a = s.holder;
  assert.equal(G.act(s, 'ABCD'.replace(a, '')[0], { k: 'ans', i: s.q.ok, step: s.step }, t), false);
  assert.ok(G.act(s, a, { k: 'ans', i: s.q.ok, step: s.step }, t, rng));
  assert.ok(s.passing);
  const b = G.targets(s)[0];
  assert.ok(G.act(s, a, { k: 'pass', to: b, step: s.step }, t, rng));
  assert.equal(s.holder, b); assert.ok(!G.targets(s).includes(a));
  const old = s.step;
  assert.ok(G.act(s, b, { k: 'ans', i: (s.q.ok + 1) % 4, step: s.step }, t, rng));
  assert.equal(s.holder, b);
  assert.equal(G.act(s, b, { k: 'ans', i: s.q.ok, step: old }, t, rng), false);
});

test('mèche : jamais d’explosion sans avoir eu le temps de lire et de répondre', () => {
  for (let i = 0; i < 60; i++) {
    const s = table(); const rng = seeded(i + 20); G.start(s, 0);
    let t = until(s, 'bomb', 0, rng);
    t = s.fuse - 100; s.tick = t; // la bombe est sur le point de sauter
    G.act(s, s.holder, { k: 'ans', i: s.q.ok, step: s.step }, t, rng);
    assert.ok(s.passing && s.fuse - t >= G.GRACE.choose);
    G.act(s, s.holder, { k: 'pass', to: G.targets(s)[0], step: s.step }, t, rng);
    assert.ok(s.fuse - t >= G.GRACE.pass - G.GRACE.less);
    t = s.fuse - 100; s.tick = t;
    const h = s.holder;
    G.act(s, h, { k: 'ans', i: (s.q.ok + 1) % 4, step: s.step }, t, rng);
    for (let k = 0; k < 11 && s.phase === 'bomb'; k++) { t += 200; G.tick(s, t, rng); }
    assert.equal(s.phase, 'boom', 'une mauvaise réponse au dernier instant ne sauve pas');
  }
});

test('manche : elle démarre quand tout le monde a compris les règles', () => {
  const s = table(); const rng = seeded(1); G.start(s, 0); G.tick(s, 0, rng);
  for (const p of 'ABC') assert.ok(G.act(s, p, { k: 'ready', step: s.step }, 100, rng));
  for (let t = 200; t < 1.8e6; t += 1000) G.tick(s, t, rng);
  assert.equal(s.phase, 'intro', 'une demi-heure plus tard, on attend toujours D');
  G.act(s, 'D', { k: 'ready', step: s.step }, 1.8e6, rng); G.tick(s, 1.8e6, rng); assert.equal(s.phase, 'bomb');
});

test('bluff : vérité refusée, points, pas de vote pour soi', () => {
  const s = table(['A', 'B', 'C']); const rng = seeded(8); G.start(s, 0);
  let t = until(s, 'bluffW', 0, rng);
  assert.equal(G.act(s, 'A', { k: 'lie', text: ` ${s.q.truth.toUpperCase()} `, step: s.step }, t), false);
  for (const p of 'ABC') assert.ok(G.act(s, p, { k: 'lie', text: `zorglub ${p}`, step: s.step }, t));
  G.tick(s, t, rng); assert.equal(s.phase, 'bluffV');
  const mine = s.opts.findIndex((o) => o.by?.includes('A')), truth = s.opts.findIndex((o) => !o.by);
  assert.equal(G.act(s, 'A', { k: 'ans', i: mine, step: s.step }, t), false);
  G.act(s, 'A', { k: 'ans', i: truth, step: s.step }, t); G.act(s, 'B', { k: 'ans', i: mine, step: s.step }, t); G.act(s, 'C', { k: 'ans', i: mine, step: s.step }, t);
  G.tick(s, t, rng);
  assert.deepEqual(s.pts, { A: 4, B: 0, C: 0 });
});

test('pause et veille de l’hôte : la bombe n’explose pas au réveil', () => {
  const s = table(); const rng = seeded(2); G.start(s, 0);
  let t = until(s, 'bomb', 0, rng);
  const left = s.fuse - t;
  G.pause(s, t); t += 600000; G.tick(s, t, rng); G.pause(s, t); G.tick(s, t, rng);
  assert.equal(s.phase, 'bomb'); assert.equal(s.fuse - t, left);
  t += 600000; G.tick(s, t, rng); assert.equal(s.phase, 'bomb'); assert.equal(s.fuse - t, left);
});

test('absent : la bombe repart, sa place se reprend depuis un autre navigateur', () => {
  const s = table(); const rng = seeded(4); G.start(s, 0);
  const t = until(s, 'bomb', 0, rng), a = s.holder, p = s.players.find((x) => x.id === a);
  assert.equal(G.claim(s, 'neuf', a), false);
  p.on = false; G.tick(s, t, rng); assert.notEqual(s.holder, a);
  assert.ok(G.claim(s, 'neuf', a)); assert.equal(G.seatOf(s, 'neuf'), a);
  assert.equal(G.join(s, { id: 'intrus', name: 'X' }), false);
});

test('bluff : la présentation ne trahit pas la vérité', () => {
  const s = table(['A', 'B']); const rng = seeded(6); G.start(s, 0);
  const t = until(s, 'bluffW', 0, rng);
  s.q.truth = "de l'urine";
  G.act(s, 'A', { k: 'lie', text: 'Du jus d’orange.', step: s.step }, t); G.act(s, 'B', { k: 'lie', text: 'du sable', step: s.step }, t);
  G.tick(s, t, rng);
  const o = G.view(s, t).q.o;
  for (const x of ['De l’urine', 'Du jus d’orange', 'Du sable']) assert.ok(o.includes(x), `${x} dans ${o}`);
});

test('qui de nous : des voix éparpillées n’élisent personne', () => {
  const s = table(); const rng = seeded(7); G.start(s, 0);
  const t = until(s, 'qui', 0, rng);
  for (const p of 'ABCD') G.act(s, p, { k: 'qui', vote: p, bet: p, step: s.step }, t);
  G.tick(s, t, rng);
  assert.deepEqual(s.result.top, []); assert.deepEqual(s.pts, { A: 0, B: 0, C: 0, D: 0 });
});

test('mèche : des joueurs très rapides finissent quand même par sauter', () => {
  // Cinq secondes par réponse, toujours juste : la bombe ne doit pas tourner sans fin.
  for (let i = 0; i < 30; i++) {
    const s = table(); const rng = seeded(i + 3); G.start(s, 0);
    let t = until(s, 'bomb', 0, rng); const t0 = t; let last = t, h = s.holder;
    while (s.phase === 'bomb' && t - t0 < 400000) {
      t += 200; G.tick(s, t, rng); if (s.phase !== 'bomb') break;
      if (s.holder !== h) { h = s.holder; last = t; }
      if (t - last >= 5000) { G.act(s, h, { k: 'ans', i: s.q.ok, step: s.step }, t, rng); if (s.passing) G.act(s, h, { k: 'pass', to: G.targets(s)[0], step: s.step }, t, rng); }
    }
    assert.equal(s.phase, 'boom'); assert.ok(t - t0 < 240000, `${(t - t0) / 1000} s`);
  }
});

test('questions : aucune redite d’une partie à l’autre, y compris celles vues par un invité', () => {
  let used = []; const spent = [];
  const quiz = new Set(QUIZ.map(G.key)); assert.equal(quiz.size, QUIZ.length);
  const seenByGuest = QUIZ.slice(0, 20).map(G.key);
  for (let g = 0; g < 2; g++) {
    const rng = seeded(g + 50), s = G.create(used), before = new Set([...used, ...seenByGuest]);
    for (const n of 'ABCD') G.join(s, { id: n, name: n, bot: n > 'B', seen: n === 'B' ? seenByGuest : [] });
    let t = 0; G.start(s, t); const shown = new Set(); let step = -1;
    while (s.phase !== 'end') { t += 200; G.botAct(s, t, rng, () => true); G.tick(s, t, rng); if (s.phase === 'bomb' && s.step !== step) { step = s.step; shown.add(G.key(s.q)); } }
    // Tant qu'il reste du neuf, on ne ressert rien.
    const fresh = [...quiz].filter((k) => !before.has(k)).length;
    assert.ok([...shown].slice(0, fresh).every((k) => !before.has(k)), 'question déjà vue');
    spent.push(shown.size); used = s.used;
  }
  console.log('questions de quiz par partie', spent.join(', '));
});

test('seul avec des robots : on ne pioche que dans le stock d’essai', () => {
  const rng = seeded(77), s = G.create(); G.join(s, { id: 'A', name: 'A' }); G.join(s, { id: 'B', name: 'B', bot: true });
  const trial = new Set([QUIZ, QUI, BLUFF, MIMES, DESSINS].flatMap((l) => l.filter((_, i) => i % 2 === 0).map(G.key)));
  let t = 0; G.start(s, t);
  while (s.phase !== 'end') { t += 200; G.botAct(s, t, rng, () => true); G.tick(s, t, rng); }
  for (const k of s.used) assert.ok(trial.has(k));
});

test('dessin : chaque feuille passe par quatre mains, le vote rapporte une vie', () => {
  const s = table(); const rng = seeded(12); G.start(s, 0);
  let t = until(s, 'draw', 0, rng);
  const first = G.view(s, t).task, line = [0, 10, 10, 50, 50];
  assert.equal(new Set(Object.values(first)).size, 4);
  for (let leg = 0; leg < 4; leg++) {
    const draw = leg % 2 === 0; assert.equal(s.phase, draw ? 'draw' : 'say');
    for (const p of 'ABCD') assert.ok(G.act(s, p, draw ? { k: 'draw', d: [line], step: s.step } : { k: 'say', text: `vu par ${p}`, step: s.step }, t));
    G.tick(s, t, rng);
  }
  assert.equal(s.phase, 'reveal');
  for (const c of s.chains) assert.equal(new Set(c.items.map((x) => x.by)).size, 4);
  while (s.phase === 'reveal') G.skip(s, t, rng);
  assert.equal(s.phase, 'laugh');
  const art = G.view(s, t).art, a = art.findIndex((x) => x.by === 'A'), was = s.players[0].lives;
  assert.equal(G.act(s, 'A', { k: 'ans', i: a, step: s.step }, t), false);
  for (const p of 'BCD') G.act(s, p, { k: 'ans', i: a, step: s.step }, t);
  G.act(s, 'A', { k: 'ans', i: art.findIndex((x) => x.by === 'B'), step: s.step }, t);
  G.tick(s, t, rng); assert.equal(s.players[0].lives, was + 1);
});

test('dessin : données douteuses nettoyées', () => {
  assert.deepEqual(G.cleanDrawing('x'), []); assert.deepEqual(G.cleanDrawing([null, [0, 1], ['"><b>', '9', -5, 900, 'a', 7]]), [[0, 9, 0, 300, 0]]);
  const big = G.cleanDrawing([...Array(50)].map(() => Array(400).fill(5))); assert.ok(big.flat().length <= 2600); for (const l of big) assert.equal(l.length % 2, 1);
});

test('questions : aucune redite pendant trois essais d’affilée avec des robots', () => {
  let used = [];
  for (let g = 0; g < 3; g++) {
    const rng = seeded(g + 90), s = G.create(used), had = new Set(used), shown = [];
    for (const n of 'ABCD') G.join(s, { id: n, name: n, bot: n > 'A' });
    let t = 0, step = -1; G.start(s, t);
    while (s.phase !== 'end') { t += 200; G.botAct(s, t, rng, () => true); G.tick(s, t, rng); if (s.phase === 'bomb' && s.step !== step) { step = s.step; if (!s.passing && !s.last && shown.at(-1) !== s.q.q) shown.push(s.q.q); } }
    console.log('essai', g + 1, ':', shown.length, 'questions,', shown.filter((q) => had.has(G.key(q))).length, 'déjà vues');
    assert.equal(new Set(shown).size, shown.length, 'redite dans une même partie');
    assert.ok(g > 1 || !shown.some((q) => had.has(G.key(q))), 'redite entre deux essais');
    used = s.used;
  }
});

test('mime : seuls les mimes valident, un double appui ne compte qu’une fois, chacun devine à son tour', () => {
  const s = table(); const rng = seeded(31); G.start(s, 0);
  let t = until(s, 'mimeGo', 0, rng); const turns = [];
  assert.equal(G.act(s, 'B', { k: 'go', step: s.step }, t, rng), false);
  for (let k = 0; k < 4; k++) {
    turns.push(s.guess); assert.equal(G.view(s, t).word, null);
    t = until(s, 'mime', t, rng); t += 1000;
    const step = s.step, g = s.guess, [x, y] = 'ABCD'.replace(g, '');
    assert.equal(G.act(s, g, { k: 'word', ok: true, step }, t, rng), false, 'celui qui devine ne valide pas');
    assert.ok(G.act(s, x, { k: 'word', ok: true, step }, t, rng));
    assert.equal(G.act(s, y, { k: 'word', ok: true, step }, t, rng), false);
    assert.equal(G.act(s, y, { k: 'word', ok: true, step: s.step }, t + 200, rng), false, 'appui involontaire sur le mot suivant');
    assert.ok(G.act(s, y, { k: 'word', ok: false, step: s.step }, t + 1000, rng));
    assert.equal(s.pts[g], 1);
    t = until(s, 'mimeR', t, rng); if (k < 3) { do { t += 200; G.tick(s, t, rng); } while (s.phase === 'mimeR'); }
  }
  assert.deepEqual(turns, ['A', 'B', 'C', 'D']);
});

test('mime : si celui qui devine a disparu, on passe au suivant', () => {
  const s = table(); const rng = seeded(32); G.start(s, 0);
  const t = until(s, 'mimeGo', 0, rng); s.players[0].on = false; G.tick(s, t, rng);
  assert.equal(s.phase, 'mimeGo'); assert.equal(s.guess, 'B');
});

test('retirer un joueur à n’importe quel moment : la partie va toujours au bout', () => {
  const ALL = ['intro', 'bomb', 'boom', 'qui', 'quiR', 'bluffW', 'bluffV', 'bluffR', 'draw', 'say', 'reveal', 'laugh', 'laughR', 'mimeGo', 'mime', 'mimeR', 'roundEnd'], phases = new Set(); let lobby = 0;
  for (let g = 0; g < 400; g++) {
    const rng = seeded(g * 17 + 5), n = 3 + (g % 4), s = G.create();
    for (const x of 'ABCDEF'.slice(0, n)) G.join(s, { id: x, name: x, bot: true });
    let t = 0, left = 1 + (g % (n - 1)); G.start(s, t);
    const aim = ALL[g % ALL.length]; // premier retrait dans une phase visée, les suivants au hasard
    s.round = { q: 1, b: 2, d: 3, s: 3, r: 3, l: 3, m: 4 }[aim === 'bomb' || aim === 'boom' ? (g % 2 ? 'z' : 'x') : aim === 'roundEnd' ? 'q' : aim[0]] ?? (g % 2 ? 5 : 0);
    let first = true;
    for (let i = 0; i < 2e5 && !['end', 'lobby'].includes(s.phase); i++) {
      t += 200; G.botAct(s, t, rng); G.tick(s, t, rng);
      if (left && !['end', 'lobby'].includes(s.phase) && (first ? s.phase === aim && rng() < 0.3 : rng() < 0.02)) {
        first = false;
        const id = s.players[Math.floor(rng() * s.players.length)].id, ph = s.phase, before = ['draw', 'say'].includes(ph) ? G.view(s, t).task : null;
        if (rng() < 0.5) G.pause(s, t);
        assert.ok(G.remove(s, id, t, rng)); left--; phases.add(ph);
        const v = G.view(s, t);
        assert.ok(!v.players.some((p) => p.id === id));
        if (before && s.phase === ph) for (const p of s.players) assert.deepEqual(v.task[p.id], before[p.id], 'chacun garde sa feuille');
        if (s.phase === 'bomb') assert.ok(s.players.some((p) => p.id === s.holder && p.lives), 'bombe chez un vivant');
        if (s.phase.startsWith('mime') && s.phase !== 'mimeR') assert.equal(s.players[s.turn].id, s.guess);
        if (s.paused) { t += 1000; G.pause(s, t); }
      }
      G.view(s, t);
    }
    if (s.phase === 'lobby') { lobby++; assert.equal(s.players.length, 1); } else {
      assert.equal(s.phase, 'end', `bloquée en ${s.phase}`); assert.equal(s.paused, 0);
      assert.deepEqual([...s.rank].sort(), s.players.map((p) => p.id).sort(), 'classement sans absent ni doublon');
      for (const a of s.awards) assert.ok(s.players.some((p) => p.id === a.id));
    }
  }
  for (const k of ALL) assert.ok(phases.has(k), `retrait essayé en ${k}`);
  assert.ok(lobby);
});

test('un joueur retiré ne rentre pas tout seul, mais peut revenir s’il le demande', () => {
  const s = table(); G.remove(s, 'B', 0);
  assert.equal(G.join(s, { id: 'B', name: 'B' }), false);
  assert.ok(G.join(s, { id: 'B', name: 'B', back: true })); assert.equal(s.players.length, 4);
  assert.ok(G.join(s, { id: 'B', name: 'B' }));
  G.start(s, 0); G.remove(s, 'B', 0);
  assert.equal(G.join(s, { id: 'B', name: 'B', back: true }), false); assert.equal(G.claim(s, 'B', 'A'), false);
});
