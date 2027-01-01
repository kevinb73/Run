import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { budget, entry, meals, priceLevel } from '../app/voyage/js/budget.js';
import { cleanTrip } from '../app/voyage/js/share.js';

const spot = (city, cc, lat = 37.39, lon = -5.99) => ({ name: city, city, cc, lat, lon, area: true });
const stop = (id, o = {}) => ({ id, name: id, cat: 'museum', links: 50, dur: 90, lat: 37.392, lon: -5.992, hours: '', ...o });
const trip = (o = {}) => ({ id: 'abcdef', hotel: spot('Séville', 'es'), date: '2027-03-09', nbDays: 4, pace: 'normal', land: null, leave: null, days: Array.from({ length: 4 }, (_, i) => ({ pace: 'normal', start: 570, end: 1110, stops: [stop(`S${i}`)] })), ...o });

test('budget : les repas suivent les horaires de vol', () => {
  assert.deepEqual(meals(trip()), { breakfast: 4, lunch: 4, snack: 4, dinner: 4, days: 4 });
  const n = meals(trip({ land: 15 * 60, leave: 12 * 60 })); // arrivée l'après-midi, départ à midi
  assert.deepEqual(n, { breakfast: 4 - 1, lunch: 2, snack: 3, dinner: 3, days: 4 });
});

test('budget : total cohérent, arrondi au-dessus, proportionnel au groupe', () => {
  const one = budget(trip());
  const sum = one.lines.reduce((a, x) => a + x.sum, 0);
  assert.ok(one.each >= sum && one.each < sum + 10);
  assert.equal(budget(trip(), { people: 3 }).total, one.total * 3);
  assert.ok(one.low < one.total && one.total < one.high);
  assert.ok(budget(trip(), { breakfast: false }).each < one.each);
});

test('budget : niveaux croissants, et destinations dans le bon ordre', () => {
  const at = (level) => budget(trip(), { level }).each;
  assert.ok(at('simple') < at('free') && at('free') < at('grand'));
  const day = (city, cc) => budget(trip({ hotel: spot(city, cc) })).perDay;
  const list = [day('Bangkok', 'th'), day('Séville', 'es'), day('Paris', 'fr'), day('New York', 'us')];
  assert.deepEqual(list, [...list].sort((a, b) => a - b));
  assert.ok(list[1] >= 80 && list[1] <= 130, `Séville ${list[1]}`);
  assert.ok(list[3] >= 180 && list[3] <= 270, `New York ${list[3]}`);
});

test('budget : taxes et pourboires aux États-Unis, pas en Espagne', () => {
  const has = (cc) => budget(trip({ hotel: spot('X', cc) })).lines.some((x) => /pourboires/.test(x.name));
  assert.ok(has('us') && !has('es'));
});

test('budget : entrées gratuites, vues de l\'extérieur et billets réservés non comptés', () => {
  assert.equal(entry(stop('a', { fee: 'Gratuit' }), 60), 0);
  assert.equal(entry(stop('a', { cat: 'monument', look: true }), 60), 0);
  assert.equal(entry(stop('a', { cat: 'hood' }), 60), 0);
  assert.equal(entry(stop('a', { cat: 'church' }), 60), 0);
  assert.ok(entry(stop('a', { cat: 'church', fee: 'Payant' }), 60) > 0);
  const t = trip();
  t.days[0].stops[0].booked = { date: '', at: null };
  const b = budget(t);
  assert.equal(b.booked, 1);
  assert.match(b.lines.find((x) => /Entrées/.test(x.name)).detail, /^3 /);
});

test('budget : pays inconnu signalé, réglages abîmés ignorés', () => {
  assert.equal(priceLevel(spot('X', 'zz')).known, false);
  assert.equal(priceLevel(spot('Athènes', 'gr')).idx, 62);
  for (const p of [null, undefined, {}, { level: 'constructor', people: 'x' }, { people: 900 }]) assert.ok(Number.isFinite(budget(trip(), p ?? undefined).total));
});

test('budget : réglages gardés dans la sauvegarde, fichier disponible hors ligne', () => {
  const t = cleanTrip({ ...trip(), budget: { level: 'grand', people: 2, breakfast: false, x: 1 } });
  assert.deepEqual(t.budget, { level: 'grand', people: 2, breakfast: false, visits: true });
  assert.match(fs.readFileSync('app/voyage/sw.js', 'utf8'), /\.\/js\/budget\.js/);
});

test('budget : entrées remboursées sorties du total, mais montant à avancer indiqué', () => {
  const [all, off] = [budget(trip()), budget(trip(), { visits: false })];
  const line = all.lines.find((x) => /Entrées/.test(x.name));
  assert.equal(off.advance, line.sum);
  assert.equal(all.advance, 0);
  assert.ok(off.each < all.each && !off.lines.some((x) => /Entrées/.test(x.name)));
});

test('budget : New York sans pays enregistré garde ses taxes et pourboires', () => {
  assert.equal(budget(trip({ hotel: spot('New York', '') })).each, budget(trip({ hotel: spot('New York', 'us') })).each);
});
