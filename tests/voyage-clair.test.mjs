// Flâne : noms fiables, adresses, visites voisines regroupées, remplacement.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchMistaken, fetchPlaces, isHere, toAddress, toPlaces } from '../app/voyage/js/api.js';
import { advise, closeBy, flightWindow, insertStop, refly, settleIn, meters, planTrip, schedule, suggestions, weekdayOf, PACES } from '../app/voyage/js/engine.js';

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const hotel = { lat: 37.389, lon: -5.995, name: 'Centre', city: 'Séville', area: true };
const place = (id, dLat, dLon, o = {}) => ({ id, name: `Lieu ${id}`, desc: 'Texte', lat: hotel.lat + dLat, lon: hotel.lon + dLon, cat: 'monument', dur: 40, links: 40, hours: '', img: 'x', web: '', wiki: '', fee: '', gem: false, ...o });
const make = (pool, o = {}) => planTrip({ id: 'a', hotel, city: hotel, date: '2027-03-09', nbDays: 3, pace: 'chill', mix: 'classic', likes: [], banned: [], days: [], pool, ...o });

test('un bâtiment ne prend jamais le nom ni la photo de son architecte', async () => {
  const pavilion = { lat: 37.40641, lon: -6.00471 };
  assert.equal(isHere(undefined, pavilion), false, 'une personne n\'a pas de position');
  assert.equal(isHere('Point(19.04 47.49)', pavilion), false, 'siège à Budapest');
  assert.equal(isHere('Point(-6.0047 37.4064)', pavilion), true);
  const osm = [{ type: 'way', id: 72144798, center: pavilion, tags: { name: 'Pabellón de Hungría', historic: 'monument', tourism: 'attraction', wikidata: 'Q338824', 'addr:street': 'Calle Marie Curie', 'addr:housenumber': '3', 'addr:postcode': '41092', 'addr:city': 'Sevilla' } }];
  globalThis.fetch = async (url, o) => {
    const body = decodeURIComponent(String(o?.body ?? '') + url).replaceAll('+', ' ');
    const json = String(url).includes('interpreter') ? { elements: osm }
      : { results: { bindings: body.includes('wd:Q338824') ? [{ i: { value: 'http://www.wikidata.org/entity/Q338824' }, l: { value: 'Imre Makovecz' }, d: { value: 'architecte hongrois' }, n: { value: '20' }, img: { value: 'http://x/portrait.jpg' } }] : [] } };
    return new Response(JSON.stringify(json));
  };
  const { places } = await fetchPlaces(hotel, 3000);
  assert.equal(places.length, 1);
  assert.equal(places[0].name, 'Pabellón de Hungría');
  assert.equal(places[0].id, 'w72144798');
  assert.ok(!places[0].img && !places[0].desc);
  assert.equal(places[0].addr, '3 Calle Marie Curie, 41092 Sevilla');
});

test('voyage déjà créé : seules les fiches trompeuses sont repérées', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ results: { bindings: [
    { i: { value: 'http://www.wikidata.org/entity/Q1' } },
    { i: { value: 'http://www.wikidata.org/entity/Q2' }, at: { value: `Point(${hotel.lon} ${hotel.lat})` } },
  ] } }));
  const wrong = await fetchMistaken([place('Q1', 0, 0), place('Q2', 0, 0), place('Q3', 0, 0), place('w12', 0, 0)]);
  assert.deepEqual(wrong.map((p) => p.id), ['Q1'], 'sans réponse sur Q3, on ne conclut rien');
});

test('adresse : exacte si la carte y connaît ce lieu, sinon la rue sans numéro', () => {
  const address = { house_number: '2', road: 'Paseo Catalina', postcode: '41004', city: 'Séville' };
  assert.deepEqual(toAddress({ name: 'Torre del Oro', address }, { name: 'Torre del Oro' }), { name: 'Torre del Oro', text: '2 Paseo Catalina, 41004 Séville', exact: true });
  assert.deepEqual(toAddress({ name: 'Tombeau de Colomb', address }, { name: 'Cathédrale' }), { name: 'Tombeau de Colomb', text: 'Paseo Catalina, 41004 Séville', exact: false });
  assert.equal(toAddress({ name: '', address: { ...address, house_number: '41004' } }, { name: '' }).exact, false);
  assert.equal(toAddress({}, { name: 'X' }).text, '');
  assert.equal(toPlaces([{ type: 'node', id: 1, lat: 1, lon: 1, tags: { name: 'A', tourism: 'museum' } }])[0].addr, '');
});

test('des visites voisines tombent le même jour, sans dépasser le rythme', () => {
  const spots = [[0.03, 0], [-0.03, 0.02], [0, -0.045]];
  const pool = spots.flatMap(([a, b], z) => [0, 1, 2].map((n) => place(`Q${z}${n}`, a + n * 0.001, b + n * 0.001, { links: 40 + ((z * 7 + n * 11) % 9) })));
  const t = make(pool);
  for (const [i, d] of t.days.entries()) {
    assert.equal(new Set(d.stops.map((p) => p.id[1])).size, 1, `jour ${i + 1} : un seul secteur`);
    assert.ok(d.stops.length <= PACES.chill.max);
    assert.equal(schedule(d, hotel, 'chill', weekdayOf(t.date, i)).over, 0);
  }
});

test('à deux pas : la visite d\'un autre jour est proposée, avec le trajet évité, et la journée tient', () => {
  const [a, near, far, x] = [place('Q1', 0.03, 0), place('Q2', 0.032, 0.001), place('Q3', -0.03, 0), place('Q4', -0.031, 0.001)];
  const t = make([a, near, far, x], { nbDays: 2 });
  t.days[0].stops = [a]; t.days[1].stops = [far, near, x];
  const [hint] = closeBy(t, 0);
  assert.equal(hint.p.id, 'Q2');
  assert.equal(hint.day, 1);
  assert.ok(hint.min <= 10 && hint.saves >= 5);
  const day = { ...t.days[0], stops: insertStop(hotel, t.days[0], near, weekdayOf(t.date, 0), 'chill') };
  assert.equal(schedule(day, hotel, 'chill', weekdayOf(t.date, 0)).over, 0);
  assert.equal(schedule(day, hotel, 'chill', weekdayOf(t.date, 0)).end, hint.end, 'l\'heure de retour annoncée est la vraie');
  t.days[1].stops = [far, { ...near, booked: { date: '2027-03-10', at: null } }, x];
  assert.equal(closeBy(t, 0).length, 0, 'un billet daté ne se déplace pas');
  t.days[1].stops = [far, near, x];
  t.days[0].stops = [{ ...a, mine: 420 }];
  assert.equal(closeBy(t, 0).length, 0, 'journée pleine : rien');
});

test('remplacer : des lieux du même secteur, ouverts ce jour-là, jamais celui qu\'on écarte', () => {
  const art = place('Q1', 0, 0, { cat: 'museum' });
  const pool = [art, place('Q2', 0.002, 0), place('Q3', 0.001, 0, { hours: 'We-Su 10:00-18:00' }), place('Q4', 0.09, 0, { links: 45 })];
  const t = make(pool, { nbDays: 1, days: [] });
  t.days[0].stops = [art];
  const alts = suggestions(t, 0, { near: art, limit: 8 }); // mardi 9 mars 2027
  assert.equal(alts[0].p.id, 'Q2');
  assert.ok(!alts.some((x) => ['Q1', 'Q3'].includes(x.p.id)));
  assert.ok(meters(art, alts[0].p) < 500);
});

test('hors programme : le bon jour est conseillé, les mauvais sont expliqués', () => {
  const p = place('Q9', 0.031, 0.001, { hours: 'Tu,We,Fr 10:00-18:00' });
  const t = make([p], { nbDays: 4, days: [] });
  const [a, b, c, d] = [place('Q1', -0.03, 0), place('Q2', 0.03, 0), place('Q3', 0.03, 0.002, { mine: 400, pinned: true }), place('Q4', 0, 0.02)];
  t.days[0].stops = [a, d]; t.days[1].stops = [b]; t.days[2].stops = []; t.days[3].stops = [c];
  const { days, best } = advise(t, p); // mardi 9 à vendredi 12 mars
  assert.equal(best, 1, 'à côté d\'une autre visite, et ouvert');
  assert.equal(days[1].near.q.id, 'Q2');
  assert.deepEqual(days.map((x) => x.state), ['ok', 'ok', 'closed', 'over']);
  assert.match(days[2].warn, /Fermé/);
  assert.ok(days[0].more > days[1].more && days[3].over > 0);
  const next = settleIn({ ...t, banned: ['Q9'] }, p, days[1]);
  assert.deepEqual(next.days[1].stops.map((x) => x.id).sort(), ['Q2', 'Q9']);
  assert.ok(next.days[1].stops.find((x) => x.id === 'Q9').pinned && !next.banned.length);
  assert.equal(schedule(next.days[1], hotel, 'chill', weekdayOf(t.date, 1)).end, days[1].end);
});

test('hors programme : journée pleine = échange annoncé, jamais un choix à toi ni un grand site pour un petit', () => {
  const big = place('Q9', 0.001, 0, { links: 90 });
  const t = make([big], { nbDays: 1, days: [] });
  const trio = [place('Q1', 0.002, 0, { links: 10, dur: 80 }), place('Q2', 0.003, 0, { links: 60, dur: 80 }), place('Q3', 0.004, 0, { links: 70, dur: 80 })];
  t.days[0].stops = trio;
  const { days: [d], best } = advise(t, big);
  assert.deepEqual([d.state, d.out.map((x) => x.id), best], ['swap', ['Q1'], 0]);
  assert.ok(!settleIn(t, big, d).days[0].stops.some((x) => x.id === 'Q1'));
  t.days[0].stops = trio.map((x) => ({ ...x, pinned: true, mine: 150 }));
  assert.equal(advise(t, big).days[0].state, 'over');
  t.days[0].stops = trio.map((x) => ({ ...x, links: 200 }));
  assert.notEqual(advise(t, { ...big, links: 3 }).days[0].state, 'swap');
  t.days[0].stops = [{ ...trio[0], far: true }];
  assert.deepEqual([advise(t, big).days[0].state, advise(t, big).best], ['none', -1]);
});

test('vols ajoutés après coup : l\'incontournable du jour perdu est recasé, tes choix ne bougent pas', () => {
  const pool = Array.from({ length: 30 }, (_, n) => place(`Q${n}`, Math.sin(n) * 0.015, Math.cos(n * 2) * 0.015, { links: 12 + n }));
  const star = place('Q99', 0.004, 0, { links: 170 });
  const t = make(pool, { nbDays: 4 });
  t.pool.push(star);
  const keep = { ...t.days[1].stops[0], pinned: true };
  t.days[1].stops[0] = keep;
  t.days[3].stops = [star, ...t.days[3].stops.slice(0, 2)];
  const { trip: next } = refly({ ...t, leave: 600, ...flightWindow({ leave: 600, transfer: 45 }) });
  assert.equal(next.days[3].stops.length, 0, 'vol à 10 h : plus de visite ce jour-là');
  assert.ok(next.days.slice(0, 3).some((d) => d.stops.some((p) => p.id === 'Q99')), 'recasé');
  assert.ok(next.days[1].stops.some((p) => p.id === keep.id));
  next.days.forEach((d, i) => d.stops.length && assert.equal(schedule(d, hotel, 'chill', weekdayOf(t.date, i)).over, 0));
  const all = next.days.flatMap((d) => d.stops.map((p) => p.id));
  assert.equal(new Set(all).size, all.length);
});
