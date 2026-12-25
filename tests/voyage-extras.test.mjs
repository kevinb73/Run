// Flâne : billets, météo, partage et sauvegarde.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planTrip, repaceDay, schedule, markGems, weekdayOf, isoPlus, flightWindow, putExcursion, excursionDay, setVisitTime, PACES } from '../app/voyage/js/engine.js';
import { ticketNeed, ticketDay, ticketIssue, ticketList, book, unbook } from '../app/voyage/js/booking.js';
import { toForecast, forecastable, sky, rainy, outdoors, swapDays, dryDay } from '../app/voyage/js/weather.js';
import { encodeTrip, decodeTrip, cleanTrip, codeIn, backup, readBackup, enrichTrip } from '../app/voyage/js/share.js';
import { dayRows } from '../app/voyage/js/pdf.js';

let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const cats = ['museum', 'monument', 'park', 'viewpoint', 'market', 'church', 'square', 'castle'];
const hotel = { lat: 38.713, lon: -9.139, name: 'Rua da Rosa', detail: 'Bairro Alto', city: 'Lisbonne', cc: 'pt' };
const makePool = (n = 150) => markGems(Array.from({ length: n }, (_, i) => ({
  id: `Q${1000 + i}`, name: `Lieu ${i}`, desc: 'Un lieu', lat: hotel.lat + (rnd() - 0.5) * 0.06, lon: hotel.lon + (rnd() - 0.5) * 0.07, cat: cats[i % cats.length], dur: 40, links: i < 40 ? 100 - i * 2 : Math.floor(rnd() * 10),
  hours: ['', 'Tu-Su 10:00-18:00', 'Mo-Su 09:00-19:00'][i % 3], img: 'https://example.org/a.jpg', web: '', wiki: '', fee: '',
})));
const base = (o = {}) => ({ id: 'abcdef12', hotel, city: null, date: '2027-05-03', nbDays: 5, pace: 'chill', mix: 'mix', likes: [], banned: [], days: [], pool: makePool(), radius: 5000, transfer: 45, land: null, leave: null, ...o });
const find = (t, id) => t.days.flatMap((d, i) => d.stops.map((p, k) => ({ p, i, k }))).find((x) => x.p.id === id);
const arrival = (t, id) => { const { i, k } = find(t, id); const d = t.days[i]; return schedule(d, t.hotel, d.pace, weekdayOf(t.date, i)).items.find((x) => x.i === k); };
const unique = (t) => { const all = t.days.flatMap((d) => d.stops.map((p) => p.id)); assert.equal(new Set(all).size, all.length, 'aucun doublon'); };

test('réservations : sites très demandés, grands musées, et rien pour ce qui est libre', () => {
  assert.equal(ticketNeed({ id: 'Q9202', cat: 'monument', links: 159 }), 'early');
  assert.equal(ticketNeed({ id: 'Q1', cat: 'museum', links: 60 }), 'likely');
  assert.equal(ticketNeed({ id: 'Q1', cat: 'museum', links: 60, fee: 'Gratuit' }), '');
  assert.equal(ticketNeed({ id: 'Q1', cat: 'museum', links: 8 }), '');
  assert.equal(ticketNeed({ id: 'Q1', cat: 'park', links: 90 }), '');
  assert.equal(ticketNeed({ id: 'Q1', cat: 'castle', links: 20, far: true }), 'likely');
});

test('billet : jour et heure respectés à tous les rythmes, sans doublon ni retard', () => {
  for (const pace of Object.keys(PACES)) for (const at of [600, 690, 780, 870, 960]) for (let to = 0; to < 5; to++) {
    const t = planTrip(base({ pace }));
    const p = t.days[2].stops.find((x) => !x.hours) ?? t.days[2].stops[0];
    const n = book(t, p.id, to, at);
    unique(n);
    assert.equal(find(n, p.id).i, to);
    const x = arrival(n, p.id);
    assert.equal(x.at, at, `${pace} ${at} jour ${to}`);
    assert.equal(ticketIssue(n, to, x.p, x.at), '');
    const d = n.days[to];
    assert.ok(schedule(d, hotel, d.pace, weekdayOf(n.date, to)).over <= 60, 'journée allégée');
  }
});

test('billet l\'après-midi : la matinée reste remplie et on déjeune à une heure normale', () => {
  for (const pace of Object.keys(PACES)) for (const at of [840, 870, 930, 960, 1020]) {
    const t = planTrip(base({ pace }));
    const p = t.days[1].stops[0];
    for (const n of [book(t, p.id, 1, at), planTrip(book(t, p.id, 1, at))]) {
      const s = schedule(n.days[1], hotel, pace, weekdayOf(n.date, 1));
      assert.ok(s.start <= 720, `${pace} ${at} : départ ${s.start}`);
      const lunch = s.items.find((x) => x.type === 'lunch' || x.feast || x.lunchIn);
      assert.ok(lunch && lunch.at <= 870, `${pace} ${at} : déjeuner ${lunch?.at}`);
    }
  }
});

test('billet : garde sa place quand on refait le planning, change le rythme ou les dates', () => {
  const t = planTrip(base());
  const { id } = t.days[1].stops[0];
  const b = book(t, id, 3, 840);
  for (const pace of Object.keys(PACES)) {
    const again = planTrip({ ...b, pace });
    unique(again);
    assert.equal(find(again, id).i, 3);
    assert.equal(arrival(again, id).at, 840);
    const slow = repaceDay(b, 3, pace);
    assert.equal(arrival(slow, id).at, 840);
  }
  const later = planTrip({ ...b, date: '2027-05-05' }); // arrivée deux jours plus tard : le billet du 6 tombe au 2e jour
  assert.equal(find(later, id).i, 1);
  assert.equal(arrival(later, id).at, 840);
  const gone = planTrip({ ...b, date: '2027-06-10' }); // hors séjour : la visite reste, l'alerte le dit
  assert.equal(ticketDay(gone, find(gone, id).p), -1);
  assert.equal(ticketIssue(gone, find(gone, id).i, find(gone, id).p, 600), 'date');
  assert.equal(find(gone, id).p.at, undefined);
  const back = planTrip({ ...gone, date: '2027-05-03' }); // dates rétablies : le billet retrouve son jour et son heure
  assert.equal(find(back, id).i, 3);
  assert.equal(arrival(back, id).at, 840);
});

test('billet : deux billets le même jour, billet sans heure, annulation et liste', () => {
  const t = planTrip(base({ pace: 'normal' }));
  const [a, b] = [t.days[0].stops[0], t.days[4].stops[0]];
  let n = book(book(t, a.id, 2, 600), b.id, 2, 900);
  n = planTrip(n);
  unique(n);
  assert.deepEqual([a, b].map((p) => arrival(n, p.id).at), [600, 900]);
  assert.equal(ticketList(n).done.length, 2);
  assert.ok(ticketList(n).todo.every((r) => !r.p.booked));
  const free = book(t, a.id, 1);
  assert.equal(find(planTrip(free), a.id).i, 1);
  assert.equal(find(planTrip(free), a.id).p.at, undefined);
  const off = unbook(n, a.id);
  assert.equal(find(off, a.id).p.booked, undefined);
  assert.equal(find(off, a.id).p.at, undefined);
  const { i, k } = find(n, b.id);
  assert.equal(setVisitTime(n, i, k, 930).days[i].stops[k].booked.at, 930, 'le billet suit l\'heure corrigée');
});

test('billet : impossible avec le vol d\'arrivée = signalé, jamais caché', () => {
  const t = planTrip(base());
  const { id } = t.days[0].stops[0];
  const b = book(t, id, 0, 660);
  const flights = { land: 720, leave: null, transfer: 45 };
  const n = planTrip({ ...b, ...flights, ...flightWindow(flights) });
  const { p, i } = find(n, id);
  assert.equal(i, 0);
  assert.equal(ticketIssue(n, i, p, arrival(n, id).at), 'time');
});

test('billet d\'excursion : garde son jour, et une excursion ne chasse pas un billet', () => {
  const far = { id: 'Q9', name: 'Sintra', lat: 38.79, lon: -9.39, cat: 'castle', dur: 150, links: 60, hours: '' };
  const t = putExcursion(planTrip(base()), 2, far);
  const b = book(t, 'Q9', 3, 660);
  assert.equal(find(b, 'Q9').i, 3);
  assert.equal(arrival(b, 'Q9').at, 660);
  const again = planTrip(b);
  unique(again);
  assert.equal(find(again, 'Q9').i, 3);
  assert.equal(arrival(again, 'Q9').at, 660);
  const city = planTrip(base());
  const c = book(city, city.days[1].stops[0].id, 1, 840);
  assert.notEqual(excursionDay(c, far), 1);
  const both = planTrip(putExcursion(c, 2, far)); // l'excursion sans billet cède si besoin
  assert.equal(find(both, city.days[1].stops[0].id).i, 1);
  assert.equal(find(both, 'Q9').i, 2);
});

test('billet : visible dans le PDF', () => {
  const t = planTrip(base());
  const { id, name } = t.days[1].stops[0];
  const rows = dayRows(book(t, id, 1, 840), 1);
  assert.match(rows.find((r) => r.title === name).note, /BILLET RÉSERVÉ/);
});

const forecast = (t, wet, o = {}) => Object.fromEntries(t.days.map((_, i) => [isoPlus(t.date, i), { code: wet.includes(i) ? 63 : 1, max: 20, min: 12, rain: wet.includes(i) ? 90 : 5, mm: wet.includes(i) ? 9 : 0, ...o }]));
const place = (id, cat, k) => ({ id, name: id, cat, dur: 60, links: 20, hours: '', lat: hotel.lat + k / 500, lon: hotel.lon });
const week = () => {
  const day = (stops) => ({ start: 630, end: 1050, pace: 'chill', stops });
  return base({ nbDays: 4, days: [day([place('a', 'museum', 1)]), day([place('b', 'park', 1), place('c', 'viewpoint', 2)]), day([place('d', 'museum', 1), place('e', 'church', 2)]), day([place('f', 'square', 1)])] });
};

test('météo : lecture tolérante, vraie pluie seulement, période prévisible', () => {
  const f = toForecast({ daily: { time: ['2027-05-03', '2027-05-04'], weather_code: [61, null], temperature_2m_max: [19.6, null], temperature_2m_min: [11.2, null], precipitation_probability_max: [null, null], precipitation_sum: [5, null] } });
  assert.deepEqual(f, { '2027-05-03': { code: 61, max: 20, min: 11, rain: null, mm: 5 } });
  assert.deepEqual(toForecast({}), {});
  assert.deepEqual(toForecast(null), {});
  assert.equal(rainy({ mm: 0.5, rain: 90 }), false);
  assert.equal(rainy({ mm: 6, rain: 30 }), false);
  assert.equal(rainy({ mm: 6, rain: 80 }), true);
  assert.deepEqual([0, 2, 3, 45, 53, 63, 73, 80, 86, 95].map((c) => sky(c)[0]), ['sun', 'part', 'cloud', 'cloud', 'rain', 'rain', 'snow', 'rain', 'snow', 'storm']);
  const t = week();
  assert.equal(forecastable(t, '2027-05-01'), true);
  assert.equal(forecastable(t, '2027-05-06'), true);
  assert.equal(forecastable(t, '2027-05-07'), false, 'séjour fini');
  assert.equal(forecastable(t, '2027-04-01'), false, 'trop loin');
  assert.equal(forecastable({ ...t, date: null }, '2027-05-01'), false);
});

test('météo : propose un jour sec pour les visites en plein air, et rien quand c\'est inutile', () => {
  const t = week();
  assert.equal(outdoors(t.days[1]), 1);
  const at = (trip, i, wet, today = '2027-05-02', o) => dryDay(trip, i, forecast(trip, wet, o), today);
  assert.equal(at(t, 1, [1]), 0);
  assert.equal(at(t, 1, [0, 1]), 2, 'jamais un autre jour de pluie');
  assert.equal(at(t, 1, [0, 1, 2]), -1, 'le jour 4 est aussi en plein air');
  assert.equal(at(t, 2, [2]), -1, 'musées sous la pluie : parfait');
  assert.equal(at(t, 1, []), -1);
  assert.equal(at(t, 1, [1], '2027-04-20'), -1, 'prévision trop lointaine');
  assert.equal(at(t, 1, [1], '2027-05-04'), 2, 'jamais un jour passé');
  const s = swapDays(t, 1, 0);
  assert.deepEqual(s.days.map((d) => d.stops[0].id), ['b', 'a', 'd', 'f']);
  assert.equal(dryDay(s, 0, forecast(s, [1]), '2027-05-02'), -1, 'rien de plus à proposer après l\'échange');
});

test('météo : l\'échange respecte billets, heures fixées, vols et fermetures', () => {
  const t = week();
  const f = forecast(t, [1]);
  const edit = (i, more) => ({ ...t, days: t.days.map((d, k) => (k === i ? { ...d, stops: d.stops.map((p, n) => (n ? p : { ...p, ...more })) } : d)) });
  const ask = (x) => dryDay(x, 1, f, '2027-05-02');
  assert.equal(ask(edit(1, { booked: { date: '2027-05-04', at: null } })), -1);
  assert.equal(ask(edit(0, { booked: { date: '2027-05-03', at: null } })), 2);
  assert.equal(ask(edit(0, { at: 700 })), 2);
  assert.equal(ask({ ...t, firstStart: 840 }), 2, 'jour d\'arrivée raccourci');
  assert.equal(ask(edit(0, { hours: 'Mo 10:00-18:00' })), 2, 'fermé le mardi');
});

test('partage : aller-retour fidèle, lien court', async () => {
  const t = planTrip(base({ land: 600, ...flightWindow({ land: 600 }), city: { ...hotel, area: true } }));
  const b = book(t, t.days[1].stops[0].id, 1, 840);
  const code = await encodeTrip(b);
  assert.ok(code.length < 4500, `lien de ${code.length} caractères`);
  assert.equal(codeIn(`Regarde : https://x.fr/voyage/#/partage/${code} à bientôt`), code);
  const r = await decodeTrip(code);
  assert.equal(r.light, true);
  assert.deepEqual([r.id, r.date, r.nbDays, r.pace, r.land, r.firstStart, r.hotel.name], [b.id, b.date, 5, b.pace, 600, b.firstStart, 'Rua da Rosa']);
  const plan = (x) => x.days.map((d, i) => schedule(d, x.hotel, d.pace, weekdayOf(x.date, i)).items.map((y) => [y.type, y.at, y.p?.id, y.p?.booked]));
  assert.deepEqual(plan(r), plan(b), 'mêmes visites, mêmes heures, mêmes billets');
  const full = enrichTrip(r, b.pool);
  assert.equal(full.light, undefined);
  assert.ok(full.pool.length >= b.pool.length);
  assert.ok(full.days[0].stops[0].img);
  assert.deepEqual(plan(full), plan(b));
  unique(planTrip(full));
});

test('partage : lien coupé, abîmé ou piégé', async () => {
  const code = await encodeTrip(planTrip(base()));
  for (const bad of ['', 'z', 'zabc', code.slice(0, -40), code.slice(0, 60), `x${code}`, `j${Buffer.from('{}').toString('base64url')}`, `j${Buffer.from('null').toString('base64url')}`]) await assert.rejects(decodeTrip(bad), undefined, bad.slice(0, 20));
  assert.equal(codeIn('https://example.org'), '');
  const evil = '<img src=x onerror=alert(1)>';
  const t = cleanTrip({
    id: 'voyages', hotel: { ...hotel, cc: evil }, date: '2027-02-31', pace: '__proto__', mix: evil, likes: [evil, 'constructor'], radius: 9e9, banned: [evil, {}],
    days: [{ pace: 'constructor', start: 'x', end: 1e99, stops: [
      { id: evil, name: 'Musée', lat: 1, lon: 1, cat: 'museum', links: 5, web: 'javascript:alert(1)', img: 'data:text/html,x', wiki: 'JAVASCRIPT:1', fee: evil, at: '9', booked: { date: evil, at: evil } },
      { id: 'x', name: 'Y', lat: 200, lon: 1, cat: 'museum' }, { id: 'y', name: 'Y', lat: 1, lon: 1, cat: 'toString' }, null] }],
  });
  assert.notEqual(t.id, 'voyages');
  assert.deepEqual([t.date, t.pace, t.mix, t.likes, t.radius, t.hotel.cc], [null, 'chill', 'mix', [], 5000, '']);
  assert.equal(t.days[0].stops.length, 1);
  const [p] = t.days[0].stops;
  assert.deepEqual([p.web, p.img, p.wiki, p.fee, p.at, p.booked], ['', '', '', '', undefined, { date: '', at: null }]);
  assert.equal(cleanTrip({ hotel, days: Array(22).fill({ stops: [] }) }), null);
  assert.equal(cleanTrip({ hotel, days: [] }), null);
});

test('sauvegarde : tout revient, un fichier étranger est refusé', () => {
  const trips = [planTrip(base()), planTrip(base({ id: 'zzzzzz99', nbDays: 2 }))];
  const back = readBackup(backup(trips.map((t) => ({ ...t, food: { x: [1] }, weather: {} }))));
  assert.equal(back.length, 2);
  back.forEach((t, i) => {
    assert.deepEqual(t.days.map((d) => d.stops.map((p) => p.id)), trips[i].days.map((d) => d.stops.map((p) => p.id)));
    assert.equal(t.pool.length, trips[i].pool.length);
    assert.equal(t.light, undefined);
    assert.equal(t.food, undefined);
  });
  for (const bad of ['', '[]', '{"app":"autre","trips":[]}', 'null']) assert.throws(() => readBackup(bad));
});
