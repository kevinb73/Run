// Budget sur place, vol et hébergement exclus. Fonctions pures, testées.
import { airportLead, AIRPORT, meters, transitRides } from './engine.js';
import { freeAccess } from './hours.js';

/** Niveau de prix des restaurants, New York = 100 (Numbeo, 2026). Un pays absent prend la valeur DEFAULT, et l'écran le dit. */
const COUNTRY = {
  is: 104, no: 88, dk: 89, gb: 72, ie: 76, nl: 79, be: 77, de: 66, at: 71, gr: 57, hr: 53, cz: 41, hu: 47, pl: 47, ro: 41, bg: 43, mt: 63, se: 67, fi: 74, ch: 108, fr: 65, es: 54, pt: 46, it: 64,
  si: 49, sk: 41, ee: 66, lv: 51, lt: 56, lu: 86, rs: 43, me: 46, al: 39, ba: 31, cy: 58, tr: 39, ge: 38, am: 41,
  sg: 54, hk: 46, kr: 33, jp: 31, cn: 21, tw: 27, th: 24, vn: 16, id: 13, my: 23, ph: 19, kh: 24, lk: 21, in: 14, np: 17, mv: 42, uz: 25, ae: 58, qa: 57, sa: 34, om: 40, jo: 41, lb: 48, il: 97,
  us: 72, ca: 61, mx: 45, cr: 51, pa: 43, do: 37, jm: 52, cu: 25, co: 30, br: 30, pe: 26, ec: 28, cl: 38, ar: 52, uy: 55, ma: 25, tn: 18, eg: 19, ke: 25, tz: 20, mu: 31, za: 36, au: 67, nz: 56,
};
/** Villes nettement différentes de leur pays. */
const CITY = { 'new york': 100, londres: 91, london: 91, paris: 76, milan: 75, milano: 75, rome: 61, roma: 61, lisbonne: 57, lisboa: 57, madrid: 64, barcelone: 63, barcelona: 63, athenes: 62, berlin: 70, vienne: 77, wien: 77, dublin: 84, prague: 46, tokyo: 36, istanbul: 51 };
const DEFAULT = 50;
/** Pays des villes ci-dessus dont les prix affichés sont trompeurs : les tout premiers voyages ne l'ont pas enregistré. */
const HOME = { 'new york': 'us', londres: 'gb', london: 'gb', istanbul: 'tr' };
/** Taxes et pourboire absents des prix affichés, sur les repas et les verres. */
const SERVICE = { us: 0.28, ca: 0.3, gb: 0.12, mx: 0.12 };
/** Verre d'alcool, en euros, là où les taxes le rendent bien plus cher que le reste. */
const DRINK = { sg: 13, ae: 13, qa: 14, no: 11, is: 12, tr: 8, ma: 7, tn: 5, id: 6, my: 7, mv: 12, eg: 5, jo: 8 };
/** Ticket de transport, en euros. */
const FARE = { fr: 2.55, it: 1.5, es: 1.5, pt: 1.9, gb: 3.6, nl: 3.4, dk: 3.2, jp: 1.5, tr: 1.2, us: 2.7 };

/** Parts de l'indice : déjeuner, dîner, verres par soir, prix d'un verre, fréquence et supplément d'une belle table. */
export const LEVELS = {
  simple: { label: 'Raisonnable', hint: 'Bistrots et cuisine simple, un verre un soir sur deux.', lunch: 0.23, dinner: 0.34, table: 0, bar: 0.5, glass: 1, every: 0, treat: 0 },
  free: { label: 'Je profite', hint: 'Vrai restaurant le soir avec un verre à table, deux verres en sortie, et une belle table tous les quatre soirs.', lunch: 0.28, dinner: 0.5, table: 1, bar: 2, glass: 1, every: 4, treat: 0.5 },
  grand: { label: 'Grand plaisir', hint: 'Bonnes tables midi et soir, cocktails, et un restaurant d\'exception tous les trois soirs.', lunch: 0.42, dinner: 0.75, table: 2, bar: 3, glass: 1.25, every: 3, treat: 0.75 },
};
export const MAX_PEOPLE = 12;

const plain = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Niveau de prix de la destination : { idx, known }. Dans les pays bon marché, les adresses où va un visiteur coûtent plus que la moyenne locale. */
export function priceLevel(hotel) {
  const raw = CITY[plain(hotel.city)] ?? COUNTRY[hotel.cc];
  const v = raw ?? DEFAULT;
  return { idx: v < 40 ? v + (40 - v) * 0.35 : v, known: raw != null };
}

/** Repas et pauses réellement pris sur place, selon les vols : { breakfast, lunch, snack, dinner, days }. */
export function meals(trip) {
  const n = { breakfast: 0, lunch: 0, snack: 0, dinner: 0, days: 0 };
  const last = trip.nbDays - 1;
  for (let i = 0; i <= last; i++) {
    const from = i === 0 && trip.land != null ? trip.land + AIRPORT.out : 0;
    const to = i === last && trip.leave != null ? trip.leave - airportLead(trip.hotel) : 1440;
    const here = { breakfast: from <= 570 && to >= 600, lunch: from <= 810 && to >= 810, snack: from <= 960 && to >= 1020, dinner: from <= 1260 && to >= 1260 };
    for (const k of Object.keys(here)) if (here[k]) n[k]++;
    if (Object.values(here).some(Boolean)) n.days++;
  }
  return n;
}

const PAID = /^(museum|castle|zoo|expo|ruins|fun)$/;
/** Entrée estimée d'une visite, en euros ; 0 si elle est gratuite ou se voit de l'extérieur. */
export function entry(p, idx) {
  if (p.fee === 'Gratuit' || p.facade || p.look || p.cat === 'custom' || (p.fee !== 'Payant' && (freeAccess(p) || !PAID.test(p.cat)))) return 0;
  return Math.max(5, Math.round(idx * (/^(fun|zoo|expo)$/.test(p.cat) ? 0.5 : p.links >= 80 ? 0.32 : 0.2)));
}

/** Budget d'une personne et du groupe. Rend { people, level, total, each, perDay, low, high, lines, known, flights, booked }. */
export function budget(trip, prefs = {}) {
  const level = Object.hasOwn(LEVELS, prefs.level) ? prefs.level : 'free';
  const people = Math.min(MAX_PEOPLE, Math.max(1, Math.round(prefs.people) || 1));
  const L = LEVELS[level];
  const cc = trip.hotel.cc || HOME[plain(trip.hotel.city)];
  const paying = prefs.visits !== false;
  const { idx, known } = priceLevel(trip.hotel);
  const n = meals(trip);
  const coffee = Math.max(3, idx * 0.095);
  const glass = (DRINK[cc] ?? Math.max(4, idx * 0.11)) * L.glass;
  const treats = L.every ? Math.floor(n.dinner / L.every) : 0;
  const bar = Math.round(n.dinner * L.bar);
  const stops = trip.days.flatMap((d) => d.stops);
  const booked = stops.filter((p) => p.booked).length;
  const visits = stops.filter((p) => !p.booked).map((p) => entry(p, idx)).filter(Boolean);
  const rides = transitRides(trip, trip.hotel);
  const fare = FARE[cc] ?? Math.max(0.6, Math.min(3.5, idx * 0.035));
  const far = stops.filter((p) => p.far).reduce((s, p) => s + (meters(trip.hotel, p) / 1000) * 2 * 0.12 * (idx / 60), 0);
  const transfers = (trip.land != null) + (trip.leave != null);
  const s = (k) => (k > 1 ? 's' : '');
  const eur = (v) => `${v < 10 && v % 1 ? v.toFixed(2).replace('.', ',') : Math.round(v)} €`;
  const food = [
    prefs.breakfast === false ? null : { name: 'Petits-déjeuners', n: n.breakfast, unit: coffee },
    { name: 'Déjeuners', n: n.lunch, unit: idx * L.lunch },
    { name: 'Cafés, goûters, glaces', n: n.snack, unit: coffee },
    { name: L.table ? 'Dîners, boisson comprise' : 'Dîners', n: n.dinner, unit: idx * L.dinner + L.table * glass },
    { name: 'Verres en sortie', n: bar, unit: glass },
    { name: level === 'grand' ? 'Restaurant d\'exception, supplément' : 'Belle table, supplément', n: treats, unit: idx * L.treat },
  ].filter((x) => x?.n).map((x) => ({ name: x.name, detail: `${x.n} × ${eur(x.unit = Math.round(x.unit))}`, sum: x.n * x.unit }));
  const eaten = food.reduce((a, x) => a + x.sum, 0);
  const lines = [...food];
  if (SERVICE[cc]) lines.push({ name: 'Taxes et pourboires', detail: `${Math.round(SERVICE[cc] * 100)} % des repas et des verres, absents des prix affichés`, sum: eaten * SERVICE[cc] });
  const tickets = visits.reduce((a, b) => a + b, 0);
  if (tickets && paying) lines.push({ name: 'Entrées des visites', detail: `${visits.length} payante${s(visits.length)}, prix estimés`, sum: tickets });
  if (rides) lines.push({ name: 'Transports en ville', detail: `${rides} trajet${s(rides)} × ${eur(fare)}`, sum: rides * fare });
  if (far) lines.push({ name: 'Trajet des excursions', detail: 'Selon la distance', sum: far });
  if (transfers) lines.push({ name: 'Aéroport', detail: `${transfers} trajet${s(transfers)} en train ou navette`, sum: transfers * Math.max(4, idx * 0.17) });
  const base = lines.reduce((a, x) => a + x.sum, 0);
  lines.push({ name: 'Imprévus et souvenirs', detail: '10 %', sum: base * 0.1 });
  for (const x of lines) x.sum = Math.round(x.sum);
  const exact = lines.reduce((a, x) => a + x.sum, 0);
  const each = Math.ceil(exact / 10) * 10;
  const ten = (v) => Math.round(v / 10) * 10;
  return { people, level, breakfast: prefs.breakfast !== false, visits: paying, advance: paying ? 0 : tickets, lines, each, total: each * people, perDay: Math.round(each / Math.max(1, n.days) / 5) * 5, low: ten(each * people * 0.85), high: ten(each * people * 1.2), known, flights: transfers === 2, booked };
}
