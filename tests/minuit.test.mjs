import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../app/minuit/js/engine.js';
import { QUIZ, CASINO, BLUFF, QUI } from '../app/minuit/js/questions.js';

const seeded = (n) => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
function table(names = ['A', 'B', 'C', 'D'], bot = false) { const s = G.create(); names.forEach((n) => G.join(s, { id: n, name: n, bot })); return s; }
/** Amène la partie jusqu'à une phase donnée en laissant filer le temps. */
function until(s, phase, t, rng) { for (let i = 0; i < 1e5 && s.phase !== phase; i++) { t += 200; G.tick(s, t, rng); } assert.equal(s.phase, phase); return t; }

test('questions : 4 choix distincts, pas de doublon', () => {
  for (const x of [...QUIZ, ...CASINO]) { assert.equal(x.o.length, 4, x.q); assert.equal(new Set(x.o).size, 4, x.q); assert.ok(x.q); }
  for (const x of BLUFF) assert.equal(x.o.length, 3, x.q);
  for (const l of [QUIZ.map((x) => x.q), CASINO.map((x) => x.q), BLUFF.map((x) => x.q), QUI]) assert.equal(new Set(l).size, l.length);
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
  t = until(s, 'bet', t, rng);
  assert.equal(G.view(s, t).q.q, undefined);
  t = until(s, 'casQ', t, rng);
  assert.equal(G.view(s, t).q.ok, undefined);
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

test('question maison : jamais posée à son auteur', () => {
  for (let i = 0; i < 40; i++) {
    const rng = seeded(i + 9), s = table(['A', 'B']);
    G.join(s, { id: 'A', name: 'A', qs: [{ q: 'maison', o: ['x', 'y'] }] });
    G.start(s, 0); let t = until(s, 'bomb', 0, rng);
    for (let k = 0; k < 20; k++) { if (s.phase !== 'bomb') break; if (s.q.q === 'maison') assert.equal(s.holder, 'B'); G.act(s, s.holder, { k: 'ans', i: s.q.ok, step: s.step }, t, rng); }
  }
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
