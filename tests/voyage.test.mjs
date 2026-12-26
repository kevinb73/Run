import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoursFor, visitState } from '../app/voyage/js/hours.js';
import { planTrip, repaceDay, schedule, spareTime, suggestions, markGems, meters, travel, weekdayOf, baseDuration, flightWindow, airportLead, countDays, orderStops, insertStop, isFoodMarket, rateLodging, transitRides, excursions, excursionDay, putExcursion, isExcursion, earliest, setVisitTime, idealDays, fullDays, inCity, PACES } from '../app/voyage/js/engine.js';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dayRows, pdfName } from '../app/voyage/js/pdf.js';
import { toFood, rankFood, breaks, foodLabel } from '../app/voyage/js/food.js';
import { kindOf } from '../app/voyage/js/kinds.js';
import { toPlaces, categorize, merge, dedupe, fetchPlaces, fetchStation, fetchFar, fetchKnown } from '../app/voyage/js/api.js';

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const cats = ['museum', 'monument', 'park', 'viewpoint', 'market', 'church', 'square'];
const hours = ['', '', 'Tu-Su 10:00-18:00', 'Mo-Su 09:00-19:00', 'Mo-Fr 09:00-12:00'];
const hotel = { lat: 38.713, lon: -9.139, city: 'Lisbonne' };
const makePool = (n) => markGems(Array.from({ length: n }, (_, i) => {
  const cat = cats[i % cats.length];
  return { id: `p${i}`, name: `Lieu ${i}`, lat: hotel.lat + (rnd() - 0.5) * 0.06, lon: hotel.lon + (rnd() - 0.5) * 0.07, cat, dur: 40, links: i < 40 ? 100 - i * 2 : Math.floor(rnd() * 10), hours: hours[i % hours.length], img: i % 2 ? 'x' : '' };
}));
const base = (o = {}) => ({ id: 't', hotel, date: '2027-05-03', nbDays: 4, pace: 'chill', mix: 'mix', likes: [], banned: [], days: [], pool: makePool(150), ...o });
const ids = (t) => t.days.flatMap((d) => d.stops.map((p) => p.id));

test('horaires : formats courants, fermetures, et doute = inconnu', () => {
  assert.deepEqual(hoursFor('Mo-Fr 09:00-18:00; Sa 10:00-14:00', 1), [[540, 1080]]);
  assert.deepEqual(hoursFor('Mo-Fr 09:00-18:00', 0), []);
  assert.deepEqual(hoursFor('10:00-18:00; Tu off', 2), []);
  assert.deepEqual(hoursFor('Mo-Su 09:00-12:00, 14:00-18:00', 3), [[540, 720], [840, 1080]]);
  assert.deepEqual(hoursFor('Fr-Mo 10:00-17:00; PH off', 0), [[600, 1020]]);
  for (const s of ['sunrise-sunset', 'Apr-Oct: Mo-Su 09:00-18:00', 'Mo[1] 10:00-12:00', 'n’importe quoi', '']) assert.equal(hoursFor(s, 1), null, s);
  assert.equal(visitState('Tu-Su 10:00-18:00', 1, 700, 60).allDay, true);
  assert.equal(visitState('10:00-18:00', 1, 700, 60).state, 'open');
});

test('planning : rythmes respectés, sans doublon ni porte close', () => {
  for (const pace of Object.keys(PACES)) for (const mix of ['classic', 'mix', 'local']) for (const nbDays of [1, 3, 7]) {
    const t = planTrip(base({ pace, mix, nbDays }));
    assert.equal(t.days.length, nbDays);
    assert.equal(new Set(ids(t)).size, ids(t).length, 'aucun doublon');
    t.days.forEach((d, i) => {
      assert.ok(d.stops.length >= 1 && d.stops.length <= PACES[pace].max, `${pace} ${d.stops.length}`);
      const s = schedule(d, hotel, pace, weekdayOf(t.date, i));
      assert.equal(s.over, 0);
      assert.ok(!s.items.some((x) => x.warn), 'aucune visite fermée');
      assert.equal(s.items.filter((x) => x.type === 'lunch' || x.feast).length, 1, 'une pause déjeuner, sur un marché ou non');
    });
  }
});

test('« hors des sentiers » propose plus de pépites que « incontournables »', () => {
  const pool = makePool(150);
  const gems = (mix) => planTrip(base({ pool, mix, pace: 'normal' })).days.flatMap((d) => d.stops).filter((p) => p.gem).length;
  assert.ok(gems('local') > gems('mix') && gems('mix') > gems('classic'));
});

test('refaire : garde les ajouts, exclut les lieux retirés', () => {
  const t = planTrip(base());
  const out = t.days[0].stops[0];
  const mine = { ...suggestions(t, 0)[5].p, pinned: true };
  const t2 = planTrip({ ...t, banned: [out.id], days: t.days.map((d, i) => (i ? d : { ...d, stops: [...d.stops, mine] })) });
  assert.ok(!ids(t2).includes(out.id));
  assert.ok(ids(t2).includes(mine.id));
});

test('rythme d’une seule journée : les autres ne bougent pas', () => {
  const t = planTrip(base({ pace: 'normal' }));
  const t2 = repaceDay(t, 1, 'chill');
  assert.ok(t2.days[1].stops.length <= 3);
  assert.deepEqual(t2.days[0], t.days[0]);
  assert.ok(repaceDay(t2, 1, 'dense').days[1].stops.length > 3);
});

test('arrivée tardive et départ matinal allègent les journées', () => {
  const t = planTrip(base({ pace: 'normal', firstStart: 960, lastEnd: 660 }));
  assert.ok(t.days[0].stops.length <= 2 && t.days[0].start === 960);
  assert.ok(t.days[3].stops.length <= 1);
  assert.equal(planTrip(base({ firstStart: 1200 })).days[0].stops.length, 0);
});

test('un peu de temps : tout tient dans la durée', () => {
  const r = spareTime(planTrip(base()), hotel, 90);
  assert.ok(r.length && r.every((x) => x.total <= 90));
});

test('petites villes : ni plantage ni invention', () => {
  for (const n of [0, 1, 3]) assert.equal(ids(planTrip(base({ pool: makePool(n), date: '' }))).length, n);
});

test('lieux OSM : doublons fusionnés, privés ignorés', () => {
  const el = (id, tags, lat = 1) => ({ type: 'node', id, lat, lon: 1, tags });
  const out = toPlaces([el(1, { name: 'Château', historic: 'castle', wikidata: 'Q1' }), el(2, { name: 'chateau', tourism: 'attraction' }), el(3, { name: 'X', wikidata: 'Q1' }, 2),
    el(4, { name: 'Privé', leisure: 'garden', access: 'private' }), el(5, { name: 'Y', website: 'javascript:alert(1)' }, 3)]);
  assert.deepEqual(out.map((p) => p.name), ['Château', 'Y']);
  assert.equal(out[1].web, '');
  assert.equal(categorize({ tourism: 'viewpoint' }), 'viewpoint');
  assert.equal(travel(hotel, hotel).min, 0);
  assert.ok(Math.abs(meters({ lat: 48.8584, lon: 2.2945 }, { lat: 48.8606, lon: 2.3376 }) - 3160) < 50);
});

test('fusion Wikidata + OSM et quasi-doublons', () => {
  const w = { id: 'Q1', cat: 'attraction', links: 12, name: '', lat: 1, lon: 1, hours: '' };
  const [m, extra] = merge([w], [{ id: 'Q1', cat: 'castle', links: 0, name: 'Fort', lat: 1, lon: 1, hours: '10:00-18:00' }, { id: 'n2', name: 'Marché' }]);
  assert.deepEqual([m.cat, m.links, m.hours, extra.id], ['castle', 12, '10:00-18:00', 'n2']);
  const at = (name, links, lat = 45.898) => ({ name, links, lat, lon: 6.12 });
  assert.deepEqual(dedupe([at("musée-château d'Annecy", 2), at("Château d'Annecy", 12), at('Pont Morens', 1), at("Château d'Annecy", 1, 45.91)]).map((p) => p.links), [12, 1, 1]);
});

test('sources : le planning survit à la panne d’OSM ou de Wikidata, sans perdre un lieu connu', async (t) => {
  const v = (value) => ({ value: String(value) });
  const wikiRow = (q, name, n) => ({ i: v(`http://www.wikidata.org/entity/${q}`), types: v('Q33506'), at: v(`Point(2.${n + 200} 48.85)`), n: v(n), l: v(name) });
  const osmEl = { type: 'node', id: 5, lat: 48.87, lon: 2.34, tags: { name: 'Belvédère', tourism: 'viewpoint', wikidata: 'Q9' } };
  const run = (down) => {
    t.mock.method(globalThis, 'fetch', async (url, opts) => {
      const isOsm = !String(url).includes('wikidata');
      if (down === (isOsm ? 'osm' : 'wiki')) return { ok: false, status: 504 };
      if (isOsm) return { ok: true, json: async () => ({ elements: [osmEl, { ...osmEl, id: 6, lon: 2.371, lat: 48.85, tags: { name: 'Louvre', tourism: 'museum', wikidata: 'Q1', opening_hours: '09:00-18:00' } }] }) };
      const around = String(opts.body.get('query')).includes('nearcoord');
      if (!around && down === 'extra') return { ok: false, status: 429 };
      return { ok: true, json: async () => ({ results: { bindings: around ? [wikiRow('Q1', 'musée du Louvre', 171)] : [{ i: v('http://www.wikidata.org/entity/Q9'), n: v(3), at: v('Point(2.34 48.87)') }] } }) };
    });
    return fetchPlaces({ lat: 48.86, lon: 2.36 }, 5000);
  };
  const all = await run('');
  assert.deepEqual(all.places.map((p) => [p.name, p.links, p.hours]), [['Musée du Louvre', 171, '09:00-18:00'], ['Belvédère', 3, '']]);
  assert.ok(all.osm && all.rated);
  const extra = await run('extra');
  assert.ok(!extra.rated && extra.places.length === 2, 'un complément raté ne supprime rien');
  const noOsm = await run('osm');
  assert.ok(!noOsm.osm && noOsm.places[0].name === 'Musée du Louvre');
  const noWiki = await run('wiki');
  assert.ok(!noWiki.rated && noWiki.places.length === 2);
});

test('temps sur place : compté dans la journée, modifiable, déjeuner inclus dans une longue visite', () => {
  assert.ok(baseDuration('museum', 171) > baseDuration('museum', 5));
  const near = (id, mine) => ({ id, name: id, lat: 38.714, lon: -9.139, cat: 'museum', dur: 90, links: 5, hours: '', mine, pinned: !!mine });
  const day = { start: 630, end: 1050, stops: [near('a'), near('b')], pace: 'chill' };
  const short = schedule(day, hotel, 'chill', 1);
  const long = schedule({ ...day, stops: [near('a', 240), near('b')] }, hotel, 'chill', 1);
  assert.equal(long.items[0].dur, 240, 'durée choisie appliquée telle quelle');
  assert.ok(long.items[0].lunchIn && long.items[0].until - long.items[0].at === 240 + PACES.chill.lunch);
  assert.ok(long.end > short.end && long.over > 0, 'la suite est décalée et le dépassement signalé');
  const t = repaceDay(base({ nbDays: 1, pool: [], days: [{ ...day, stops: [near('a', 240), near('b')] }] }), 0, 'chill');
  assert.deepEqual(ids(t), ['a'], 'alléger garde la longue visite choisie');
});

test('vols : arrivée à 10 h = vraie première journée, départ à 10 h = dernier jour sans visite', () => {
  assert.equal(countDays('2027-03-26', '2027-03-29'), 4, 'changement d’heure compris');
  const go = (land, leave, pace = 'chill') => planTrip(base({ pace, land, leave, ...flightWindow({ land, leave, transfer: 45 }) }));
  const t = go(600, 600);
  assert.equal(t.days[0].start, 690, 'atterrissage 10 h, visites dès 11 h 30');
  assert.ok(t.days[0].stops.length >= 2);
  assert.equal(t.days[3].stops.length, 0);
  assert.equal(go(1380, null).days[0].stops.length, 0, 'arrivée à 23 h');
  assert.ok(go(null, 1200).days[3].stops.length >= 2, 'décollage à 20 h : la journée compte');
  const noon = go(null, 885, 'normal').days[3]; // au logement à 12 h
  assert.ok(noon.stops.length >= 1, 'matinée utilisable avant un vol de 14 h 45');
  for (const pace of Object.keys(PACES)) for (let h = 0; h < 1440; h += 45) {
    const x = go(h, h, pace);
    x.days.forEach((d, i) => { if (d.stops.length) assert.equal(schedule(d, hotel, pace, weekdayOf(x.date, i)).over, 0, `${pace} ${h}`); });
  }
});

test('PDF : vols, visites et horaires du programme, nom de fichier propre', () => {
  const t = planTrip(base({ land: 600, leave: 600, ...flightWindow({ land: 600, leave: 600, transfer: 45 }) }));
  const first = dayRows(t, 0);
  assert.equal(first[0].title, 'Atterrissage');
  assert.deepEqual(first.filter((r) => r.main).map((r) => r.title), t.days[0].stops.map((p) => p.name));
  assert.deepEqual(dayRows(t, 3).map((r) => r.title), ["Départ pour l'aéroport", "Arrivée à l'aéroport", 'Décollage']);
  assert.equal(pdfName({ hotel: { city: 'Séville' }, date: '2027-05-04' }), 'Seville-2027-05-04.pdf');
  assert.equal(pdfName({ hotel: { city: '東京' } }), 'voyage.pdf');
});

test('Flâne hors ligne : tous les fichiers mis en cache existent', () => {
  const sw = readFileSync('app/voyage/sw.js', 'utf8');
  for (const [, f] of sw.matchAll(/'(\.\.?\/[^']+)'/g)) assert.ok(existsSync(`app/voyage/${f}`), f);
  for (const f of ['app', 'engine', 'hours', 'api', 'pdf', 'food']) assert.ok(sw.includes(`./js/${f}.js`), f);
});

test('marché alimentaire : placé à midi, il remplace la pause déjeuner', () => {
  const at = (name, cat, dLat, hours = '') => ({ id: name, name, cat, lat: hotel.lat + dLat, lon: hotel.lon, dur: 45, links: 5, hours });
  const market = at('Mercado de Triana', 'market', 0.002);
  const stops = [market, at('Arènes', 'monument', 0.006), at('Tour', 'monument', 0.009)];
  for (const pace of ['chill', 'normal']) { // en cadencé, deux visites courtes finissent bien avant midi
    const day = { start: PACES[pace].start, end: PACES[pace].end, stops: [] };
    const run = (list) => schedule({ ...day, stops: orderStops(hotel, list, 2, day, pace) }, hotel, pace, 2).items;
    const items = run(stops);
    const m = items.find((x) => x.p === market);
    assert.ok(m.feast && m.at >= 705 && m.at <= 870, `${pace} ${m.at}`);
    assert.ok(!items.some((x) => x.type === 'lunch'), 'pas de second déjeuner');
    const morning = run([at('Mercado', 'market', 0.002, '08:00-11:30'), ...stops.slice(1)]);
    assert.ok(!morning.some((x) => x.feast || x.warn), 'marché fermé à midi : visité le matin');
  }
  for (const n of ['Marché aux puces', 'Mercado de las Flores', 'Feira da Ladra']) assert.ok(!isFoodMarket(at(n, 'market', 0)), n);
  assert.ok(isFoodMarket(at('Marché de Campo de Ourique', 'market', 0)));
});

test('ordre choisi à la main : respecté ensuite', () => {
  const t = planTrip(base({ pace: 'normal' }));
  const d = t.days[1];
  const swapped = [d.stops[1], d.stops[0], ...d.stops.slice(2)];
  const day = { ...d, stops: swapped, manual: true };
  assert.deepEqual(orderStops(hotel, swapped, 2, day, 'normal'), swapped);
  const extra = suggestions(t, 1)[0].p;
  assert.deepEqual(insertStop(hotel, day, extra, 2, 'normal').filter((p) => p !== extra), swapped);
});

test('Flâne : chaque fichier JavaScript est syntaxiquement valide', () => {
  for (const f of ['app', 'engine', 'hours', 'api', 'pdf', 'food']) execFileSync(process.execPath, ['--check', `app/voyage/js/${f}.js`], { stdio: 'pipe' });
  execFileSync(process.execPath, ['--check', 'app/voyage/sw.js'], { stdio: 'pipe' });
});

test('pause gourmande : l’après-midi, sans jamais faire déborder la journée', () => {
  for (const pace of ['chill', 'normal']) {
    const t = planTrip(base({ pace }));
    const plans = t.days.map((d, i) => schedule(d, hotel, pace, weekdayOf(t.date, i)));
    const snacks = plans.flatMap((s) => s.items.filter((x) => x.type === 'snack'));
    assert.ok(snacks.length >= 2, `${pace} ${snacks.length}`);
    assert.ok(snacks.every((x) => x.at >= 870 && x.at <= 1090) && plans.every((s) => !s.over));
  }
  const stop = { id: 'a', name: 'a', lat: hotel.lat, lon: hotel.lon, cat: 'museum', dur: 90, links: 1, hours: '', mine: 180 };
  const tight = { start: 780, end: 1070, stops: [stop] };
  assert.ok(!schedule(tight, hotel, 'chill', 1).over && !schedule(tight, hotel, 'chill', 1).items.some((x) => x.type === 'snack'));
});

test('où manger : cuisine locale devant, chaînes et portes closes écartées, rien d’inventé', () => {
  const el = (id, tags, d = 0.001) => ({ type: 'node', id, lat: 37.39 + d, lon: -5.99, tags });
  const list = toFood([
    el(1, { name: 'Bodega', amenity: 'restaurant', cuisine: 'tapas;spanish', opening_hours: '12:00-16:00' }),
    el(2, { name: 'Pizza Go', amenity: 'restaurant', cuisine: 'pizza' }),
    el(3, { name: 'Fermé', amenity: 'restaurant', cuisine: 'spanish', opening_hours: '19:00-23:00' }),
    el(4, { name: 'Chaîne', amenity: 'cafe', brand: 'X' }),
    el(5, { name: 'La Plaza', amenity: 'cafe', outdoor_seating: 'yes' }, 0.002),
    el(6, { name: 'Café sans rien', amenity: 'cafe' }),
    el(7, { name: 'Loin', amenity: 'restaurant', cuisine: 'spanish' }, 0.02),
    el(8, { name: 'Face au site', amenity: 'restaurant', cuisine: 'tapas;spanish', opening_hours: '12:00-16:00' }, 0.003),
  ]);
  const spot = { lat: 37.39, lon: -5.99, at: 780 };
  const opt = { country: 'es', weekday: 2, sights: [{ lat: 37.393, lon: -5.99 }] };
  const lunch = rankFood(list, 'lunch', spot, opt);
  assert.deepEqual(lunch.map((p) => p.name), ['Bodega', 'Face au site', 'Pizza Go']);
  assert.equal(foodLabel(lunch[0]), 'Tapas, en retrait des grands sites, ouvert à cette heure');
  assert.deepEqual(rankFood(list, 'snack', { ...spot, at: 960 }, opt).map((p) => p.name), ['La Plaza', 'Café sans rien']);
  const plan = { items: [{ type: 'stop', p: { lat: 1, lon: 2 } }, { type: 'lunch', at: 750, dur: 60 }] };
  assert.equal(breaks(plan, hotel).lunch.key, 'lunch:1.000,2.000');
});

test('note du logement : baisse en s’éloignant, même échelle partout, muette sans repères', () => {
  const pool = Array.from({ length: 15 }, (_, i) => ({ id: `s${i}`, name: `s${i}`, cat: 'monument', links: 60 - i, dur: 30, hours: '', lat: hotel.lat + Math.cos(i) * 0.004, lon: hotel.lon + Math.sin(i) * 0.005 }));
  const at = (km) => rateLodging({ lat: hotel.lat + km / 111, lon: hotel.lon }, pool);
  const notes = [0, 1, 2, 3, 6].map((d) => at(d).note);
  assert.deepEqual([...notes].sort((a, b) => b - a), notes);
  assert.ok(notes[0] >= 9 && notes[4] === 0, notes.join());
  const wide = pool.map((p) => ({ ...p, lat: hotel.lat + (p.lat - hotel.lat) * 5, lon: hotel.lon + (p.lon - hotel.lon) * 5 }));
  const w = rateLodging(hotel, wide);
  assert.ok(w.note < notes[0] && w.max < 10 && w.max >= w.note, 'ville étendue : le centre n’a pas 10 d’office');
  assert.equal(rateLodging(hotel, [...pool, { ...pool[0], links: 999, lat: hotel.lat + 0.12 }], hotel).note, notes[0], 'hors périmètre ignoré');
  assert.equal(at(0).need, 'none');
  assert.equal(at(6).need, 'lots');
  assert.equal(rateLodging(hotel, pool.slice(0, 4)), null);
  const t = planTrip(base({ pool: markGems(pool) }));
  assert.equal(transitRides(t, hotel), 0);
  assert.ok(transitRides(t, { lat: hotel.lat + 6 / 111, lon: hotel.lon }) >= t.nbDays * 2, 'aller et retour chaque jour');
});

test('station : la plus proche, nom nettoyé, absence assumée', async (t) => {
  const v = (value) => ({ value });
  let rows = [{ at: v('Point(-9.139 38.720)'), types: v('Q55488'), l: v('Gare de Loin') }, { at: v('Point(-9.139 38.715)'), types: v('Q55488 Q928830'), l2: v('Estación de Puerta Jerez') }];
  let query = '';
  t.mock.method(globalThis, 'fetch', async (url, o) => { query = o.body.get('query'); return { ok: true, json: async () => ({ results: { bindings: rows } }) }; });
  assert.deepEqual(await fetchStation(hotel), { name: 'Puerta Jerez', kind: 'métro', min: 4 });
  assert.match(query, /P5817 wd:Q55654238/, 'uniquement les stations en service');
  rows = [];
  assert.deepEqual(await fetchStation(hotel), { none: true });
});

const studio = { id: 'hp', name: 'Studio', lat: hotel.lat + 0.2, lon: hotel.lon - 0.2, cat: 'expo', dur: 210, links: 12, hours: '' };

test('excursion : une journée entière, gardée à sa date, échangeable et annulable', () => {
  assert.ok(isExcursion(studio, hotel));
  const t = planTrip(base({ firstStart: 1000, lastEnd: 600 }));
  const d = excursionDay(t, studio);
  assert.ok(d === 1 || d === 2, 'ni le jour d’arrivée ni celui du départ');
  const with1 = putExcursion(t, 1, studio);
  assert.deepEqual(with1.days[1].stops.map((p) => p.id), ['hp']);
  assert.ok(with1.days[1].start >= 540 && with1.days[1].start < PACES.chill.start, 'départ avancé');
  const again = planTrip({ ...with1, mix: 'local' });
  assert.deepEqual(again.days.map((x) => x.stops.some((p) => p.far)), [false, true, false, false], 'le jour ne bouge pas');
  assert.deepEqual(again.days[1].stops.map((p) => p.id), ['hp']);
  const moved = putExcursion(with1, 2, with1.days[1].stops[0]);
  assert.deepEqual(moved.days[2].stops.map((p) => p.id), ['hp']);
  assert.ok(moved.days[1].stops.length && !ids(moved).slice(0, -1).some((id, k, all) => all.indexOf(id) !== k), 'l’autre jour récupère un programme');
  assert.equal(repaceDay(with1, 1, 'dense').days[1].stops.length, 1);
  assert.equal(planTrip({ ...with1, nbDays: 1 }).days[0].stops[0].id, 'hp', 'séjour raccourci');
});

test('excursions proposées : loisirs remontés, un seul par site, rien de prévu ni d’écarté', () => {
  const at = (id, cat, links, dLat) => ({ id, name: id, cat, links, dur: 90, lat: hotel.lat + dLat, lon: hotel.lon });
  const far = [at('chateau', 'castle', 85, 0.2), at('parc du chateau', 'park', 30, 0.205), at('petit musée', 'museum', 15, 0.12), { ...studio }];
  const t = planTrip(base({ far }));
  assert.deepEqual(excursions(t).map((p) => p.id), ['chateau', 'hp', 'petit musée']);
  assert.deepEqual(excursions(putExcursion({ ...t, banned: ['chateau'] }, 1, studio)).map((p) => p.id), ['petit musée']);
});

test('excursions : exposition reconnue, coordonnées fausses écartées, une langue en panne tolérée', async (t) => {
  const v = (value) => ({ value });
  const row = (id, types, at, l) => ({ i: v(`http://x/${id}`), types: v(types), at: v(at), n: v('12'), l: v(l) });
  t.mock.method(globalThis, 'fetch', async (url, o) => {
    const q = o.body.get('query');
    assert.match(q, /-nearcoord:5000m/);
    if (q.includes('en.wikipedia.org"; wikibase:api')) return { ok: false, status: 429 };
    return { ok: true, json: async () => ({ results: { bindings: [row('Q1', 'Q464980 Q15206795', 'Point(-9.3 38.9)', 'Studio Tour'), row('Q2', 'Q22698', 'Point(80 38.9)', 'Parc')] } }) };
  });
  const far = await fetchFar(hotel, 5000);
  assert.deepEqual(far.map((p) => [p.id, p.cat, p.dur]), [['Q1', 'expo', 210]]);
});

const near = (id, k, more = {}) => ({ id, name: id, lat: hotel.lat + 0.003 * k, lon: hotel.lon, cat: 'monument', dur: 60, links: 20, hours: '', ...more });
const manualTrip = (stops, more = {}) => ({ ...base(), nbDays: 1, pool: [], days: [{ start: 570, end: 1110, pace: 'normal', stops }], ...more });
const planOf = (t, i = 0) => schedule(t.days[i], t.hotel, t.days[i].pace, weekdayOf(t.date, i));
const atOf = (t) => Object.fromEntries(planOf(t).items.map((x) => [x.p?.id ?? x.type, x.at]));

test('heure fixée : la première visite décale le départ et toute la suite', () => {
  const t = manualTrip([near('a', 1), near('b', 2), near('c', 3)]);
  const before = atOf(t);
  const next = setVisitTime(t, 0, 0, before.a + 30);
  const after = atOf(next);
  assert.equal(after.a, before.a + 30);
  assert.equal(after.b, before.b + 30);
  assert.equal(planOf(next).start, before.a + 30 - travel(hotel, t.days[0].stops[0]).min);
  assert.ok(planOf(next).end >= planOf(t).end);
  assert.ok(atOf(setVisitTime(t, 0, 0, 480)).a === 480, 'plus tôt aussi');
  assert.deepEqual(atOf(setVisitTime(next, 0, 0, null)), before, 'retour à l’automatique');
});

test('heure fixée plus tard : temps libre avant, déjeuner casé, trop tôt signalé', () => {
  const t = manualTrip([near('a', 1), near('b', 2), near('c', 3)]);
  const s = planOf(setVisitTime(t, 0, 1, 870));
  const b = s.items.find((x) => x.p?.id === 'b');
  assert.equal(b.at, 870);
  assert.ok(b.free > 0 && !b.late);
  const lunch = s.items.find((x) => x.type === 'lunch');
  assert.ok(lunch.at + lunch.dur <= 870, 'on déjeune avant');
  const min = earliest(t, 0, 1);
  assert.equal(planOf(setVisitTime(t, 0, 1, min)).items.find((x) => x.i === 1).late, false);
  assert.equal(planOf(setVisitTime(t, 0, 1, min - 5)).items.find((x) => x.i === 1).late, true);
  assert.equal(earliest({ ...t, firstStart: 900 }, 0, 0) >= 900, true, 'jamais avant le vol');
});

test('heure fixée : tenue en changeant de rythme, remise à zéro si tout est refait', () => {
  const fixed = setVisitTime(manualTrip([near('a', 1), near('b', 2), near('c', 3)]), 0, 2, 840);
  const lighter = planOf(repaceDay(fixed, 0, 'chill')).items.find((x) => x.p?.id === 'c');
  assert.ok(lighter.at === 840 && !lighter.late);
  assert.ok(planTrip({ ...fixed, pool: makePool(60) }).days[0].stops.every((p) => p.at == null), 'planning refait : heures remises à zéro');
  assert.equal(planOf(setVisitTime(manualTrip([near('m', 1, { hours: 'Mo-Su 10:00-18:00' })]), 0, 0, 570)).items[0].at, 570, 'le choix de l’utilisateur prime sur les horaires connus');
});

test('durée conseillée : plus longue en rythme tranquille et dans une grande ville, muette sans repères', () => {
  const city = (n) => Array.from({ length: n }, (_, k) => ({ id: `v${k}`, name: `v${k}`, cat: k % 3 ? 'monument' : 'museum', dur: k % 3 ? 45 : 120, links: 80 - k, hours: '', lat: hotel.lat + Math.cos(k) * 0.01, lon: hotel.lon + Math.sin(k) * 0.01 }));
  const big = idealDays(hotel, city(40));
  const small = idealDays(hotel, city(6));
  assert.ok(big.chill > big.normal && big.normal >= big.dense, JSON.stringify(big));
  assert.ok(big.chill <= 8 && big.normal >= 3 && big.normal <= 5, JSON.stringify(big));
  assert.ok(small.chill < big.chill && small.chill >= 2);
  assert.equal(idealDays(hotel, city(4)), null);
});

test('jours pleins : arrivée et départ au prorata', () => {
  assert.equal(fullDays({ nbDays: 4 }, 'chill'), 4);
  assert.equal(fullDays({ nbDays: 4, firstStart: 840, lastEnd: 400 }, 'chill'), 2.5);
});

test('durée conseillée : une seule requête, réutilisée pour créer le voyage', async (t) => {
  const v = (value) => ({ value });
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).includes('wikidata')) calls++; else return { ok: false, status: 500 };
    return { ok: true, json: async () => ({ results: { bindings: [{ i: v('http://x/Q9'), types: v('Q33506'), at: v('Point(10 50)'), n: v('45'), l: v('Musée') }] } }) };
  });
  const spot = { lat: 50, lon: 10 };
  const known = await fetchKnown(spot);
  assert.equal(known[0].dur, 120);
  await fetchKnown(spot);
  assert.equal(calls, 3, 'proche, large, célèbres');
  known[0].name = 'modifié';
  assert.equal((await fetchKnown(spot))[0].name, 'Musée', 'copie indépendante');
});

test('étendue de la ville : les grands lieux jusqu’à 10 km, pas la banlieue', () => {
  const at = (id, km, links) => ({ id, cat: 'museum', links, lat: hotel.lat + km / 111.2, lon: hotel.lon });
  const ids = (pool) => inCity(pool, hotel).map((p) => p.id).join(' ');
  assert.equal(ids([at('a', 1, 90), at('b', 2, 80), at('c', 3, 70), at('petit', 4, 1), at('met', 8.5, 88), at('banlieue', 7, 10), at('loin', 14, 99)]), 'a b c petit met');
  assert.equal(ids([at('a', 1, 9), at('b', 2, 5), at('village', 8, 6)]), 'a b', 'petite ville : seuil plancher');
});

test('lieux du monde entier : temples et palais-musées gardés, résidences officielles écartées', async (t) => {
  const v = (value) => ({ value: String(value) });
  const row = (id, type, desc) => ({ i: v(`x/${id}`), types: v(type), at: v('Point(10 50)'), n: v(60), l: v(id), d: v(desc) });
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => ({ results: { bindings: [
    row('Topkapi', 'Q16560 Q33506', 'résidence officielle du sultan'), row('Senso-ji', 'Q5393308', 'temple'), row('Empire State', 'Q11303', 'gratte-ciel'), row('Premier ministre', 'Q16560', 'résidence officielle')] } }) }));
  const pool = await fetchKnown({ lat: 50, lon: 10.0001 });
  assert.deepEqual(pool.map((p) => `${p.name} ${p.cat}`).sort(), ['Empire State monument', 'Senso-ji church', 'Topkapi museum']);
});

test('incontournables : un grand site lointain passe avant des lieux mineurs tout proches, les choix manuels restent', () => {
  const at = (id, km, links, cat = 'monument', dur = 30) => ({ id, name: id, cat, dur, links, hours: '', gem: false, lat: hotel.lat + km / 111.2, lon: hotel.lon });
  const pool = [...Array.from({ length: 12 }, (_, k) => at(`petit${k}`, 0.2 + k * 0.05, 14)), at('Met', 8.2, 92, 'museum', 120), at('Central Park', 8.0, 88, 'park', 90)];
  const trip = { hotel, date: null, nbDays: 2, pace: 'chill', mix: 'classic', likes: [], banned: [], days: [], pool };
  const days = planTrip(trip).days.map((d) => d.stops.map((p) => p.id));
  assert.ok(['Met', 'Central Park'].every((id) => days.flat().includes(id)), JSON.stringify(days));
  const mine = { ...pool[0], pinned: true };
  const again = planTrip({ ...trip, days: [{ stops: [mine] }] });
  assert.ok(again.days.some((d) => d.stops.some((p) => p.id === 'petit0')));
});

test('tri inversé : un lieu célèbre est gardé sauf s’il ne se visite clairement pas', () => {
  const k = (types, links = 60, guide = false) => kindOf(types.split('|'), links, guide);
  assert.deepEqual(['Anglican or Episcopal cathedral|cathedral library', 'wax museum', 'cemetery', 'deck arch bridge', 'national gallery|United States federal agency', 'building complex', 'type jamais vu'].map((t) => k(t)),
    ['church', 'museum', 'monument', 'bridge', 'museum', 'monument', 'attraction']);
  for (const t of ['public university', 'association football venue', 'battle', 'commune of France', 'dead-end railway station', 'Olympic Games edition', 'destroyed building or structure|palace', 'archdiocese', 'stock market', 'upper house', 'vertical campus building|skyscraper']) assert.equal(k(t), null, t);
  assert.deepEqual([k('neighborhood', 30, true), k('neighborhood', 30), k('skyscraper', 40), k('street', 45)], ['hood', null, null, null]);
});

test('étendue : les petits lieux restent proposés autour d’un grand site ou du logement', () => {
  const at = (id, km, links) => ({ id, cat: 'museum', links, lat: hotel.lat + km / 111.2, lon: hotel.lon });
  const pool = [at('a', 1, 90), at('b', 2, 80), at('c', 3, 70), at('met', 8.5, 88), at('voisin', 8.9, 3), at('isole', 6.8, 3)];
  const ids = (home) => inCity(pool, hotel, home).map((p) => p.id).join(' ');
  assert.equal(ids(null), 'a b c met voisin');
  assert.equal(ids(at('x', 6.5, 0)), 'a b c met voisin isole');
});

test('quasi-doublons : deux lieux célèbres voisins au nom proche restent distincts', () => {
  const at = (name, links) => ({ name, links, cat: 'museum', lat: 51.5, lon: -0.12 });
  assert.equal(dedupe([at('National Gallery', 71), at('National Portrait Gallery', 48)]).length, 2);
});

test('avance à l\'aéroport : 3 h pour un long-courrier, 2 h en Europe et autour', () => {
  for (const [name, lat, lon, lead] of [['New York', 40.71, -74.01, 180], ['Tokyo', 35.68, 139.69, 180], ['Dubaï', 25.2, 55.27, 180], ['La Réunion', -20.88, 55.45, 180], ['Séville', 37.39, -5.98, 120], ['Istanbul', 41.01, 28.98, 120], ['Marrakech', 31.63, -7.99, 120], ['Tenerife', 28.29, -16.63, 120], ['Reykjavik', 64.15, -21.94, 120]]) assert.equal(airportLead({ lat, lon }), lead, name);
  assert.equal(flightWindow({ leave: 1200, transfer: 60 }, { lat: 40.71, lon: -74.01 }).lastEnd, 960);
  assert.equal(flightWindow({ leave: 1200, transfer: 60 }).lastEnd, 1020);
});
