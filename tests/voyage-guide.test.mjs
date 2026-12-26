// Flâne : guide de voyage, durées, visites regroupées sous un même billet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyGuide, guideHoods, guideHours, isShut, parseGuide } from '../app/voyage/js/guide.js';
import { appeal, baseDuration, bundle, classicScore, doubt, orderStops, planTrip, refresh, schedule, weekdayOf } from '../app/voyage/js/engine.js';
import { atDate, hoursFor, visitState } from '../app/voyage/js/hours.js';
import { backup, readBackup } from '../app/voyage/js/share.js';

const hotel = { lat: 37.3886, lon: -5.9953, name: 'Centre', city: 'Séville', area: true };
const place = (id, o = {}) => ({ id, name: `Lieu ${id}`, desc: 'Texte', lat: hotel.lat, lon: hotel.lon, cat: 'monument', dur: 30, links: 20, hours: '', img: 'x', web: '', wiki: '', fee: '', gem: false, ...o });

test('guide : horaires convertis pour le mois du séjour, vides au moindre doute', () => {
  const season = 'Apr-Sep: Mon-Sat 10:00-20:00; Oct-Mar: Mon-Sat 10:00-18:00';
  assert.equal(guideHours(season, 2), 'Mo-Sa 10:00-18:00');
  assert.equal(guideHours(season, 6), 'Mo-Sa 10:00-20:00');
  assert.equal(guideHours(season), '', 'sans dates, on ne devine pas la saison');
  assert.equal(guideHours('Jul-Aug: Mon 09:30-14:30, Tue-Sat 09:30-14:00, Sun 14:30-18:00; Sep-Jun: Mon 11:00-15:30, Tue-Sat 11:00-17:00, Sun 14:30-18:00', 2), 'Mo 11:00-15:30; Tu-Sa 11:00-17:00; Su 14:30-18:00');
  assert.equal(guideHours('Tue-Sat 09:30-17:00 (last entry: 16:30); Sun and public holidays 10:00-14:00 (last entry: 13:30); Mon closed'), 'Tu-Sa 09:30-17:00; Su 10:00-14:00; Mo off');
  assert.equal(guideHours('Daily 11:00-14:00, 15:00-20:00'), 'Mo-Su 11:00-14:00,15:00-20:00');
  for (const s of ['Mon-Fri 10:30-19:30 (Jul Aug 09:00-15:00)', '1 Sep – 31 Jul: Tue-Sat 09:00-21:00', 'by appointment', 'Mon-Sat from 10', '10AM-6PM', 'sunrise to sunset', '']) assert.equal(guideHours(s, 2), '', s);
  assert.deepEqual(hoursFor(guideHours(season, 2), 0), [], 'fermé le dimanche');
});

const EN = `==Get in==
* {{listing | name=Airport | lat=37.4 | long=-5.9 | content=x}}
==See==
===Landmarks===
* {{see
| name=Cathedral | alt=Catedral | url=http://www.cat.es/ | address=Av [[Constitution|de la Constitución]]
| lat=37.3859 | long=-5.9931 | hours=Mon-Sat 11:00-17:00 | price=Adult €10
| wikidata=Q231606 | content=Huge church. Admission includes '''La Giralda''', the minaret {{convert|10|m}}.
}}
* '''Barrio Santa Cruz''' is the old quarter.
* {{see | name=Palacio de Lebrija | lat=37.39 | long=-5.99 | price=Free | content=a}} {{Dead link}}
==Eat==
* {{eat | name=Bar | lat=37.38 | long=-5.99}}`;
const FR = `== Voir ==
* {{voir
| nom=La Cathédrale | latitude=37.3857 | longitude=-5.9940 | wikidata=Q231606 | prix= | description=grande
}}
* {{voir
| nom=Triana | latitude= | longitude= | description=quartier
}}`;

test('guide : seules les rubriques à voir et à faire sont lues, dans les deux langues', () => {
  const [en, fr] = [parseGuide(EN, 2), parseGuide(FR)];
  assert.deepEqual(en.places.map((p) => p.name), ['Cathedral', 'Palacio de Lebrija']);
  assert.deepEqual([en.places[0].q, en.places[0].hours, en.places[0].fee, en.places[0].has, en.places[1].fee], ['Q231606', 'Mo-Sa 11:00-17:00', 'Payant', ['La Giralda'], 'Gratuit']);
  assert.deepEqual(en.bold, ['Barrio Santa Cruz']);
  assert.deepEqual(fr.places.map((p) => p.name), ['La Cathédrale', 'Triana']);
  assert.doesNotThrow(() => parseGuide('== See ==\n* {{see | name=Coupé'), 'page tronquée');
  const pool = [place('Q231606', { lat: 37.3859, lon: -5.9931 }), place('Q5', { name: 'Palais de Lebrija', lat: 37.3905, lon: -5.99, hours: 'Mo-Su 09:00-12:00' }), place('Q6', { name: 'Bibliothèque', lat: 37.3912, lon: -5.991 })];
  assert.equal(applyGuide(pool, [en, fr]), 3);
  assert.deepEqual(pool.map((p) => p.guide), [2, 1, undefined]);
  assert.equal(pool[1].hours, 'Mo-Su 09:00-12:00', 'les horaires de la carte priment');
  assert.equal(pool[0].hours, 'Mo-Sa 11:00-17:00');
});

test('guide : un nom en gras sans fiche compte, seulement s\'il est identique', () => {
  const pool = [place('Q1', { name: 'Jardin du Luxembourg' }), place('Q2', { name: 'Palais du Luxembourg', lat: 40 }), place('Q3', { name: 'Triana', lat: 41 })];
  applyGuide(pool, [parseGuide("==Children==\n* '''Jardin du Luxembourg''' in the 6th\n* '''Triana''' x"), { places: [], bold: [] }]);
  assert.deepEqual(pool.map((p) => p.guide), [1, undefined, undefined]);
});

test('guide : quartiers mis en avant, sans prendre tous les quartiers de la ville', () => {
  const hood = (id, name, links) => ({ id, name, names: [name], links, lat: 1, lon: 1, cat: 'hood' });
  const got = guideHoods([hood('Q1', 'Barrio de Santa Cruz', 8), hood('Q2', 'Triana Casco Antiguo', 3), hood('Q3', 'Triana Este', 2), hood('Q4', 'Nervión', 7)], [parseGuide(EN), parseGuide(FR)]);
  assert.deepEqual(got.map((h) => [h.id, h.name]), [['Q1', 'Barrio de Santa Cruz'], ['Q2', 'Triana']]);
});

test('un seul billet, une seule visite : la Giralda avec sa cathédrale, jamais la tour Eiffel avec son jardin', () => {
  const pool = [place('C', { name: 'Cathédrale', cat: 'church', links: 63, dur: 60 }), place('G', { name: 'Giralda', links: 44, lat: hotel.lat + 0.0005 }),
    place('J', { name: 'Champ-de-Mars', cat: 'park', links: 57, lat: 40 }), place('E', { name: 'Tour Eiffel', links: 193, lat: 40 }),
    place('M', { name: 'Musée', cat: 'museum', links: 30, lat: 41 }), place('A', { name: 'Annexe', cat: 'museum', links: 9, lat: 41.02 }), place('H', { name: 'Quartier', cat: 'hood', links: 80, lat: 41 })];
  const out = bundle(structuredClone(pool), [['G', 'C'], ['C', 'G'], ['E', 'J'], ['A', 'M'], ['M', 'H']]);
  assert.deepEqual(out.map((p) => p.name), ['Cathédrale et Giralda', 'Champ-de-Mars', 'Tour Eiffel', 'Musée', 'Annexe', 'Quartier']);
  assert.equal(out[0].dur, 90);
  assert.equal(bundle(structuredClone(pool), [['E', 'J', true]]).length, 6, 'accès commun vérifié : forcé');
  assert.deepEqual(out[0].parts, ['G']);
});

test('regroupement : ni musée fondu dans un pont, ni plusieurs musées réduits à un seul', () => {
  const pool = [place('P', { cat: 'bridge', links: 30 }), place('E', { cat: 'museum', links: 9 }), place('C', { cat: 'castle', links: 40, lat: 40 }),
    place('H', { cat: 'museum', links: 30, lat: 40 }), place('N', { cat: 'museum', links: 20, lat: 40 }), place('I', { links: 57, lat: 41 }), place('O', { cat: 'museum', links: 9, lat: 41 })];
  const out = bundle(pool, [['E', 'P'], ['H', 'C'], ['N', 'C'], ['O', 'I']]);
  assert.deepEqual(out.map((p) => p.id), ['P', 'E', 'C', 'H', 'N', 'I']);
  assert.equal(out.at(-1).dur, 75);
  assert.equal(baseDuration('castle', 53, { guide: 1 }), 60, 'palais sans billet ni horaires');
  assert.equal(baseDuration('castle', 53), 150, 'ville sans guide : inchangé');
});

test('durées et priorités : le guide passe devant, un bâtiment sans visite se voit de l\'extérieur', () => {
  assert.equal(baseDuration('castle', 46, { guide: 2, fee: 'Payant' }), 150);
  assert.equal(baseDuration('square', 27, { guide: 2 }), 45);
  assert.equal(baseDuration('square', 27), 20);
  assert.equal(baseDuration('castle', 5, { facade: true }), 15);
  const cited = place('A', { cat: 'castle', links: 10, guide: 1 });
  assert.ok(classicScore(cited, []) > classicScore(place('B', { cat: 'castle', links: 19, guide: 0 }), []));
  assert.equal(appeal(place('C')), 1, 'ville sans guide : rien ne change');
  const pool = [cited, place('B', { cat: 'castle', links: 9, guide: 0, facade: true, dur: 15 })];
  const t = planTrip({ id: 'a', hotel, city: hotel, date: '2027-03-09', nbDays: 1, pace: 'normal', mix: 'classic', likes: [], banned: [], days: [], pool: [...pool, ...Array.from({ length: 6 }, (_, n) => place(`Q${n}`, { guide: 1, lat: hotel.lat + n * 0.001 }))] });
  assert.ok(!t.days[0].stops.some((p) => p.id === 'B'), 'une façade ne prend jamais une place');
});

test('une longue visite ne commence pas une demi-heure avant la fermeture', () => {
  assert.equal(visitState('Mo-Su 09:30-17:00', 3, 15 * 60 + 45, 90).state, 'closed');
  assert.equal(visitState('Mo-Su 09:30-17:00', 3, 15 * 60 + 35, 90).state, 'open');
  assert.equal(visitState('Mo-Su 09:30-17:00', 3, 16 * 60 + 40, 20).state, 'open');
});

test('améliorer un voyage existant : ajouts et billets gardés, la Giralda rejoint la cathédrale', () => {
  const old = Array.from({ length: 12 }, (_, n) => place(`Q${n}`, { lat: hotel.lat + n * 0.001, links: 20 + n }));
  const giralda = place('Q99', { name: 'Giralda', links: 44, pinned: true });
  const ticket = place('Q50', { name: 'Alcazar', links: 46, cat: 'castle', pinned: true, booked: { date: '2027-03-10', at: 840 }, at: 840 });
  const mine = place('c1', { name: 'Chez Paco', cat: 'custom', pinned: true });
  let t = planTrip({ id: 'a', hotel, city: hotel, date: '2027-03-09', nbDays: 3, pace: 'normal', mix: 'mix', likes: [], banned: [], days: [], pool: old });
  t = { ...t, days: t.days.map((d, i) => ({ ...d, stops: i === 0 ? [giralda, mine] : i === 1 ? [ticket] : d.stops })) };
  const pool = [...old.slice(3).map((p) => ({ ...p, guide: 1 })), place('Q100', { name: 'Cathédrale et Giralda', cat: 'church', links: 63, dur: 90, parts: ['Q99'], guide: 2 }), place('Q50', { name: 'Alcazar', links: 46, cat: 'castle', dur: 150, guide: 2 })];
  const next = refresh(t, pool);
  const ids = next.days.map((d) => d.stops.map((p) => p.id));
  assert.ok(ids.flat().includes('Q100') && !ids.flat().includes('Q99') && ids.flat().includes('c1'));
  const seat = next.days[1].stops.find((p) => p.id === 'Q50');
  assert.deepEqual([seat.at, seat.booked, seat.dur], [840, ticket.booked, 150]);
  assert.equal(new Set(ids.flat()).size, ids.flat().length);
  next.days.forEach((d, i) => assert.equal(schedule(d, hotel, d.pace, weekdayOf(t.date, i)).over, 0));
  const [back] = readBackup(backup([next]));
  const c = back.days.flatMap((d) => d.stops).find((p) => p.id === 'Q100');
  assert.deepEqual([c.guide, c.parts], [2, ['Q99']], 'gardé dans la sauvegarde');
});

test('horaires de saison : la bonne période, fermé hors saison, vide au moindre doute', () => {
  const spec = 'Oct 1-Mar 31: Mo-Su 09:30-17:00; Apr 1-Sep 30: Mo-Su 09:30-19:00; Jan 1,Dec 25 off; PH off';
  assert.equal(atDate(spec, '2027-03-07'), 'Mo-Su 09:30-17:00');
  assert.equal(atDate(spec, '2027-07-07'), 'Mo-Su 09:30-19:00');
  assert.equal(atDate(spec, null), '', 'sans date, pas de saison');
  assert.equal(atDate('Apr-Sep Tu-Su 10:00-20:00; Oct-Mar Tu-Su 10:00-18:00', '2027-12-31'), 'Tu-Su 10:00-18:00');
  assert.equal(atDate('Oct 15-Apr 10 10:00-16:00', '2027-04-10'), '10:00-16:00');
  assert.equal(atDate('Jul 1-20 10:00-16:00', '2027-07-21'), 'off');
  assert.deepEqual(hoursFor(atDate('Apr-Oct: Mo-Su 09:00-18:00', '2027-01-10'), 1), [], 'fermé l\'hiver');
  assert.equal(atDate('Mo-Fr 09:00-18:00', '2027-01-10'), 'Mo-Fr 09:00-18:00');
  assert.deepEqual(hoursFor('Mo-Fr 10:00-18:00, Sa 10:00-14:00', 6), [[600, 840]]);
  for (const x of ['sunrise-sunset', 'Mo[1] 10:00-12:00', 'Apr-Oct sunrise-sunset; Nov-Mar 10:00-12:00', '']) assert.equal(atDate(x, '2027-05-05'), '', x);
});

test('jour de fermeture probable : musée sans horaires sûrs évité le lundi, jamais bloqué si le billet est pris', () => {
  const museum = place('M', { cat: 'museum' });
  assert.match(doubt(museum, 1), /lundi/);
  assert.equal(doubt(museum, 2), '');
  assert.equal(doubt({ ...museum, hours: 'Mo-Su 10:00-18:00' }, 1), '', 'confirmé par la carte');
  assert.match(doubt({ ...museum, hours: 'Mo-Su 10:00-18:00', soft: true }, 1), /lundi/, 'dit seulement par le guide');
  assert.equal(doubt({ ...museum, booked: { date: '', at: 600 } }, 1), '');
  assert.match(doubt(place('L', { off: [2] }), 2), /fermé/);
  const pool = Array.from({ length: 24 }, (_, n) => place(`Q${n}`, { lat: hotel.lat + Math.cos(n) * 0.01, lon: hotel.lon + Math.sin(n) * 0.01, cat: n % 3 ? 'monument' : 'museum', links: 60 - n, guide: 1 }));
  const t = planTrip({ id: 'a', hotel, city: hotel, date: '2027-03-07', nbDays: 4, pace: 'normal', mix: 'mix', likes: [], banned: [], days: [], pool });
  assert.ok(!t.days[1].stops.some((p) => p.cat === 'museum') && t.days.some((d) => d.stops.some((p) => p.cat === 'museum')));
});

test('grande visite le matin, quartier recommandé toujours présent', () => {
  const big = place('B', { cat: 'castle', dur: 150, links: 46, guide: 2, lat: hotel.lat + 0.004 });
  const small = [1, 2, 3].map((n) => place(`S${n}`, { lat: hotel.lat + n * 0.001 }));
  const day = { start: 570, end: 1140, pace: 'normal', stops: [] };
  assert.equal(orderStops(hotel, [...small, big], 3, day, 'normal')[0].id, 'B');
  const pool = [...Array.from({ length: 30 }, (_, n) => place(`Q${n}`, { links: 90 - n, guide: 2, lat: hotel.lat + n * 0.0006 })), place('H', { cat: 'hood', dur: 90, links: 8, guide: 2 })];
  for (const mix of ['classic', 'mix', 'local']) {
    const t = planTrip({ id: 'a', hotel, city: hotel, date: '2027-03-09', nbDays: 4, pace: 'normal', mix, likes: [], banned: [], days: [], pool });
    assert.ok(t.days.some((d) => d.stops.some((p) => p.id === 'H')), mix);
  }
});

test('guide : fermeture annoncée, sources contradictoires, horaires signalés comme moins sûrs', () => {
  const page = `== See ==
* {{see | name=Castillo Uno | wikidata=Q1 | content=Currently closed for restoration.}}
* {{see | name=Museo Dos | wikidata=Q2 | hours=Tue-Sun 10:00-18:00 | content=x}}
* {{see | name=Torre Tres | wikidata=Q3 | hours=Daily 10:00-18:00 | content=Closed on Mondays in winter}}`;
  const pool = [place('Q1'), place('Q2', { hours: 'Mo-Su 10:00-18:00' }), place('Q3')];
  applyGuide(pool, [parseGuide(page), { places: [], bold: [] }]);
  assert.deepEqual(pool.map((p) => [!!p.shut, p.off, !!p.soft]), [[true, undefined, false], [false, [1], false], [false, undefined, true]]);
});

test('fermeture : travaux en cours écartés, réouverture et anecdotes ignorées', () => {
  for (const x of ['Closed for renovation', 'closed its doors in 2025, expected to reopen in 2030', 'Fermé pour travaux', 'closed for a major renovation']) assert.ok(isShut(x, 2027), x);
  for (const x of ['closed due to a 2010 incident, reopened in May 2017', 'Closed until spring 2022', 'closed for lunch', 'closed on Monday', 'It closed for years']) assert.ok(!isShut(x, 2027), x);
  assert.ok(!isShut('closed its doors in 2025, expected to reopen in 2030', 2031));
});
