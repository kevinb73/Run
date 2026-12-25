// Flâne : voyages partagés et synchronisés.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planTrip, markGems, repaceDay, schedule, setVisitTime, weekdayOf } from '../app/voyage/js/engine.js';
import { book } from '../app/voyage/js/booking.js';
import { backup, readBackup, decodeTrip, encodeTrip, secretIn } from '../app/voyage/js/share.js';
import { ask, shared, sameTrip, syncTrip, adopt, undoEdit, newSecret } from '../app/voyage/js/sync.js';

let seed = 5;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const hotel = { lat: 51.5, lon: -0.12, name: 'Rue secrète', detail: 'Soho', city: 'Londres', cc: 'gb' };
const cats = ['museum', 'monument', 'park', 'church', 'square', 'castle'];
const pool = () => markGems(Array.from({ length: 120 }, (_, i) => ({ id: `Q${100 + i}`, name: `Lieu ${i}`, desc: 'Texte', lat: hotel.lat + (rnd() - 0.5) * 0.05, lon: hotel.lon + (rnd() - 0.5) * 0.06, cat: cats[i % 6], dur: 40, links: i < 40 ? 100 - i * 2 : 5, hours: i % 4 ? '' : 'Mo-Su 09:00-19:00', img: 'https://x.org/a.jpg', web: '', wiki: '', fee: '' })));
const make = (o = {}) => planTrip({ id: 'abcdef12', hotel, city: null, tested: [], date: '2027-05-03', nbDays: 4, pace: 'normal', mix: 'mix', likes: [], banned: [], days: [], pool: pool(), poolCenter: { lat: 51.5, lon: -0.12 }, radius: 5000, land: null, leave: null, transfer: 45, firstStart: null, lastEnd: null, ...o });

/** Même règle que public.flane_sync (server/flane/schema.sql). */
function box() {
  const rows = new Map();
  const send = async ({ op, id, auth, rev, data }) => {
    send.calls++;
    if (send.down) throw new Error('réseau');
    const t = rows.get(id);
    if (!t) { if (op !== 'put' || rev !== 0) return { s: 'none' }; rows.set(id, { auth, rev: 1, data }); return { s: 'ok', rev: 1 }; }
    if (t.auth !== auth) return { s: 'none' };
    if (t.stopped) return { s: 'stopped' };
    if (op === 'get') return t.rev === rev ? { s: 'same', rev } : { s: 'ok', rev: t.rev, data: t.data };
    if (op === 'stop') { t.stopped = true; t.data = ''; return { s: 'stopped' }; }
    if (t.rev !== rev) return { s: 'conflict', rev: t.rev, data: t.data };
    t.rev++; t.data = data;
    return { s: 'ok', rev: t.rev };
  };
  return Object.assign(send, { rows, calls: 0, down: false });
}
const phone = (t, send) => { const me = { t, sync: (ready) => syncTrip(() => me.t, (x) => { me.t = x; }, ready, send), edit: (f) => { me.t = f(me.t); } }; return me; };
async function pair(t = make()) {
  const send = box();
  const s = newSecret();
  const base = shared(t);
  const { rev } = await ask('put', s, 0, base, send);
  const a = phone({ ...t, sync: { s, rev, base } }, send);
  const got = await ask('get', s, 0, null, send);
  const b = phone({ ...adopt({ id: 'autre123', days: [], tested: [], banned: [] }, got.trip), pool: t.pool, sync: { s, rev: got.rev, base: got.trip } }, send);
  return { a, b, send, s };
}
const names = (t) => t.days.map((d) => d.stops.map((p) => p.id));
const drop = (i, k = 0) => (t) => ({ ...t, days: t.days.map((d, n) => (n === i ? { ...d, stops: d.stops.filter((_, m) => m !== k) } : d)) });
const equal = (a, b) => assert.ok(sameTrip(shared(a.t), shared(b.t)), 'programmes identiques');
const valid = (t) => { const all = names(t).flat(); assert.equal(new Set(all).size, all.length, 'aucun doublon'); t.days.forEach((d, i) => schedule(d, t.hotel, d.pace, weekdayOf(t.date, i))); };

test('partage : un changement arrive sur l\'autre téléphone, dans les deux sens', async () => {
  const { a, b, send } = await pair();
  equal(a, b);
  a.edit(drop(1));
  await a.sync();
  assert.equal((await b.sync()).changed, true);
  equal(a, b);
  b.edit((t) => book(t, t.days[2].stops[0].id, 2, 840));
  await b.sync();
  await a.sync();
  equal(a, b);
  assert.equal(a.t.days[2].stops.some((p) => p.booked?.at === 840 && p.at === 840), true);
  assert.equal(a.t.id, 'abcdef12');
  assert.equal(b.t.id, 'autre123');
  assert.ok(a.t.pool.length === 120 && a.t.days[2].stops.every((p) => p.img), 'photos et lieux de la ville gardés');
  const n = send.calls;
  const r = await a.sync();
  assert.deepEqual([r.changed, send.calls - n], [false, 1], 'rien de neuf : un seul appel, aucune écriture');
});

test('partage : jours différents modifiés en même temps = tout est gardé ; même jour = signalé', async () => {
  const { a, b } = await pair();
  const [x, y] = [a.t.days[0].stops[0].id, a.t.days[3].stops[0].id];
  a.edit(drop(0)); b.edit(drop(3));
  await a.sync();
  assert.deepEqual((await b.sync()).days, []);
  await a.sync();
  equal(a, b);
  assert.ok(!names(a.t).flat().includes(x) && !names(a.t).flat().includes(y));
  a.edit(drop(1, 0)); b.edit(drop(1, 1));
  await a.sync();
  assert.deepEqual((await b.sync()).days, [1]);
  await a.sync();
  equal(a, b);
});

test('partage : un billet pris par l\'autre n\'est jamais perdu, une visite déplacée deux fois n\'est pas doublée', async () => {
  const { a, b } = await pair();
  const p = a.t.days[1].stops[0];
  a.edit((t) => book(t, p.id, 1, 870));
  b.edit(drop(1, 1));
  await a.sync(); await b.sync(); await a.sync();
  equal(a, b);
  assert.deepEqual(b.t.days[1].stops.find((x) => x.id === p.id).booked, { date: '2027-05-04', at: 870 });
  const q = a.t.days[0].stops[0].id;
  a.edit((t) => book(t, q, 2, 600)); b.edit((t) => book(t, q, 3, 600));
  await a.sync(); await b.sync(); await a.sync();
  equal(a, b); valid(a.t);
  assert.ok(names(a.t).flat().includes(q));
});

test('partage : hors ligne, puis dates changées des deux côtés', async () => {
  const { a, b, send } = await pair();
  send.down = true;
  a.edit(drop(2));
  await assert.rejects(a.sync());
  a.edit(drop(3));
  send.down = false;
  await a.sync(); await b.sync();
  equal(a, b);
  a.edit((t) => planTrip({ ...t, nbDays: 6 }));
  b.edit(drop(0));
  await a.sync();
  assert.equal((await b.sync()).all, true, 'signalé');
  await a.sync();
  equal(a, b);
  assert.equal(a.t.days.length, 6);
});

test('partage : fiche ouverte = on attend ; modification pendant l\'échange = rien n\'est perdu', async () => {
  const { a, b, send } = await pair();
  a.edit(drop(0)); await a.sync();
  const before = b.t;
  assert.equal((await b.sync(() => false)).s, 'wait');
  assert.equal(b.t, before);
  await b.sync();
  equal(a, b);
  const slow = async (m) => { const r = await send(m); if (m.op === 'put' && !slow.done) { slow.done = true; a.edit(drop(3)); } return r; };
  a.edit(drop(2));
  await syncTrip(() => a.t, (x) => { a.t = x; }, () => true, slow);
  await b.sync();
  equal(a, b);
  assert.ok(b.t.days[3].stops.length < before.days[3].stops.length);
});

test('partage : annuler ne défait que sa propre modification', async () => {
  const { a, b } = await pair();
  const before = a.t;
  a.edit(drop(1)); const after = a.t;
  await a.sync();
  b.edit(drop(3)); const gone = names(before)[3][0];
  await b.sync(); await b.sync(); await a.sync();
  a.edit((t) => undoEdit(before, after, t));
  await a.sync(); await b.sync();
  equal(a, b);
  assert.deepEqual(names(b.t)[1], names(before)[1], 'ma modification est annulée');
  assert.ok(!names(b.t).flat().includes(gone), 'la sienne reste');
});

test('partage : arrêt, mauvais secret, contenu illisible pour le service', async () => {
  const { a, b, send, s } = await pair();
  const stored = JSON.stringify([...send.rows]);
  for (const word of ['Rue secrète', 'Londres', 'Lieu', '2027', s]) assert.ok(!stored.includes(word), word);
  assert.equal((await ask('get', newSecret(), 0, null, send)).s, 'none');
  const row = [...send.rows.values()][0];
  const good = row.data;
  row.data = `${good.slice(0, 30)}${good[30] === 'A' ? 'B' : 'A'}${good.slice(31)}`;
  row.rev++;
  const keep = b.t;
  await assert.rejects(b.sync(), undefined, 'contenu falsifié refusé');
  assert.equal(b.t, keep);
  row.data = good;
  await ask('stop', s, 0, null, send);
  assert.equal((await a.sync()).s, 'stopped');
  assert.ok(a.t.days.length, 'le voyage reste');
});

test('partage : un secret ne voyage que dans son propre lien ou sa propre sauvegarde', async () => {
  const { a, send, s } = await pair();
  assert.equal((await decodeTrip(await encodeTrip(a.t))).sync, undefined);
  assert.equal(secretIn(`Voici https://x.fr/#/suivre/${s} !`), s);
  assert.equal(secretIn(`https://x.fr/#/suivre/${s.slice(0, 40)}`), '');
  const [back] = readBackup(backup([a.t]));
  assert.deepEqual(back.sync, { s });
  a.edit(drop(0)); await a.sync();
  const c = phone(back, send); // sauvegarde restaurée : elle reprend la version partagée
  await c.sync();
  equal(a, c);
});

test('partage : deux téléphones, 300 modifications au hasard, réseau instable = même programme à la fin', async () => {
  for (let round = 0; round < 6; round++) {
    const { a, b, send } = await pair(make({ nbDays: 3 + (round % 3) }));
    for (let n = 0; n < 50; n++) {
      const me = rnd() < 0.5 ? a : b;
      const i = Math.floor(rnd() * me.t.days.length);
      const { stops } = me.t.days[i];
      const k = Math.floor(rnd() * stops.length);
      const what = Math.floor(rnd() * 6);
      if (what === 0 && stops.length) me.edit(drop(i, k));
      if (what === 1) me.edit((t) => repaceDay(t, i, ['chill', 'normal', 'dense'][n % 3]));
      if (what === 2 && stops.length) me.edit((t) => book(t, stops[k].id, Math.floor(rnd() * t.days.length), rnd() < 0.5 ? null : 840));
      if (what === 3 && stops.length) me.edit((t) => setVisitTime(t, i, k, 700 + k * 90));
      if (what === 4 && rnd() < 0.2) me.edit((t) => planTrip({ ...t, nbDays: 3 + (n % 3) }));
      send.down = rnd() < 0.2;
      if (rnd() < 0.5) await a.sync().catch(() => {});
      if (rnd() < 0.5) await b.sync().catch(() => {});
      valid(a.t); valid(b.t);
    }
    send.down = false;
    await a.sync(); await b.sync(); await a.sync();
    equal(a, b);
  }
});
