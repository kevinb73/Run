// Moteur de planning : fonctions pures, sans réseau ni DOM (testées dans tests/voyage.test.mjs).
import { visitState } from './hours.js';

export const CATS = {
  museum: { label: 'Musée', dur: 90, w: 1.05, gem: 1.1, like: 'musees' },
  gallery: { label: "Galerie d'art", dur: 45, w: 0.8, gem: 1.1, like: 'musees' },
  castle: { label: 'Château ou palais', dur: 75, w: 1.15, gem: 1.1, like: 'histoire' },
  monument: { label: 'Monument', dur: 30, w: 1, gem: 0.8, like: 'histoire' },
  bridge: { label: 'Pont', dur: 15, w: 0.6, gem: 0.6, like: 'histoire' },
  ruins: { label: 'Site historique', dur: 45, w: 1, gem: 1, like: 'histoire' },
  church: { label: 'Lieu de culte', dur: 25, w: 0.8, gem: 0.7, like: 'histoire' },
  square: { label: 'Place', dur: 20, w: 0.9, gem: 0.8, like: 'histoire' },
  attraction: { label: 'Lieu à voir', dur: 40, w: 1, gem: 1, like: 'histoire' },
  viewpoint: { label: 'Point de vue', dur: 25, w: 1.1, gem: 1.4, like: 'vues' },
  park: { label: 'Parc ou jardin', dur: 45, w: 0.9, gem: 1.25, like: 'nature' },
  beach: { label: 'Plage', dur: 90, w: 1, gem: 1.2, like: 'nature' },
  fun: { label: "Parc d'attractions", dur: 300, w: 0.7, gem: 0.5, like: 'nature' },
  zoo: { label: 'Zoo ou aquarium', dur: 180, w: 0.75, gem: 0.6, like: 'nature' },
  market: { label: 'Marché', dur: 45, w: 1.1, gem: 1.4, like: 'marches' },
  street: { label: 'Art de rue', dur: 15, w: 0.9, gem: 1.2, like: 'artderue' },
  culture: { label: 'Lieu culturel', dur: 30, w: 0.7, gem: 0.9, like: 'musees' },
  custom: { label: 'Mon lieu', dur: 60, w: 1, gem: 1, like: '' },
};

export const PACES = {
  chill: { label: 'Tranquille', hint: '3 visites max, départ 10 h 30, vraie pause déjeuner, pause en terrasse', start: 630, end: 1050, max: 3, lunch: 90, snack: 45, buffer: 20, k: 1.15 },
  normal: { label: 'Équilibré', hint: '5 visites max, départ 9 h 30', start: 570, end: 1110, max: 5, lunch: 75, snack: 30, buffer: 10, k: 1 },
  dense: { label: 'Cadencé', hint: '7 visites max, départ 9 h', start: 540, end: 1200, max: 7, lunch: 45, snack: 0, buffer: 5, k: 0.9 },
};

// Part de lieux peu connus dans le planning.
export const MIXES = {
  classic: { label: 'Les incontournables', gems: 0.1 },
  mix: { label: 'Un peu des deux', gems: 0.4 },
  local: { label: 'Hors des sentiers', gems: 0.8 },
};

export const LIKES = { histoire: 'Monuments', musees: 'Musées et art', nature: 'Parcs et plages', vues: 'Points de vue', marches: 'Marchés', artderue: 'Art de rue' };

/** Distance à vol d'oiseau, en mètres. */
export function meters(a, b) {
  const r = Math.PI / 180;
  const x = Math.sin((b.lat - a.lat) * r / 2) ** 2
    + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(x)));
}

/** Estimation de trajet : rues ≈ 1,3 × le vol d'oiseau ; à pied jusqu'à ~2,2 km (30 min), transports au-delà. */
export function travel(a, b) {
  const m = meters(a, b) * 1.3;
  if (m <= 2200) return { mode: 'walk', m, min: Math.round(m / 75) };
  return { mode: 'transit', m, min: Math.round(12 + m / 300) };
}

export const weekdayOf = (date, i = 0) => {
  if (!date) return null;
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d + i).getDay();
};

/** Temps sur place estimé : par type, et plus long pour les très grands sites (le Louvre n'est pas un musée de quartier). */
export function baseDuration(cat, links) {
  if (cat === 'museum') return links >= 100 ? 180 : links >= 40 ? 120 : 90;
  if (cat === 'castle') return links >= 80 ? 180 : links >= 25 ? 100 : 75;
  if (cat === 'ruins') return links >= 60 ? 150 : 45;
  if (cat === 'church') return links >= 60 ? 60 : 25;
  return CATS[cat].dur;
}

/** Temps sur place retenu : celui choisi à la main (`mine`) passe toujours avant l'estimation. */
export const visitMinutes = (p, pace) => p.mine || Math.round((p.dur * PACES[pace].k) / 5) * 5;

/** Marque chaque lieu « pépite » ou non, relativement à la ville (le seuil d'une métropole n'est pas celui d'un village). */
export function markGems(pool) {
  const links = pool.map((p) => p.links).sort((a, b) => b - a);
  const limit = Math.min(20, Math.max(4, links[Math.min(25, links.length - 1)] ?? 4));
  for (const p of pool) p.gem = p.links < limit;
  return pool;
}

const liked = (p, likes) => (!likes?.length ? 1 : likes.includes(CATS[p.cat].like) ? 1.5 : 0.6);

/** Notoriété : nombre de langues de Wikipédia qui parlent du lieu (échelle log). */
export const classicScore = (p, likes) => Math.log2(1 + p.links) * CATS[p.cat].w * liked(p, likes);

/** Intérêt d'une pépite : lieu documenté et du type qui se découvre bien en flânant. */
export const gemScore = (p, likes) => (1 + (p.img ? 1.5 : 0) + (p.wiki ? 1 : 0) + (p.desc ? 0.5 : 0) + (p.web ? 0.4 : 0)
  + (p.hours ? 0.4 : 0) + Math.log2(1 + p.links) * 0.4) * CATS[p.cat].gem * liked(p, likes);

export const score = (p, likes) => (p.gem ? gemScore(p, likes) : classicScore(p, likes) + 2);

function pick(list, n, scoreFn, chosen, days) {
  const left = [...list];
  const out = [];
  while (out.length < n && left.length) {
    let best = 0;
    let bestScore = -Infinity;
    left.forEach((p, i) => {
      const same = [...chosen, ...out].filter((q) => q.cat === p.cat).length;
      const s = scoreFn(p, [...chosen, ...out]) / (1 + (0.35 * same) / days); // variété
      if (s > bestScore) { bestScore = s; best = i; }
    });
    out.push(left.splice(best, 1)[0]);
  }
  return out;
}

/** Marché où l'on mange (pas les puces ni les fleurs) : à viser pour la pause de midi. */
const NOT_FOOD = /(?<!\p{L})(puces|flea|fleurs|flores|flower|brocante|antiquités|antiques|artisanat|artesanía|artisan|livres?|libros|books?|timbres|jueves|rastro|feira da ladra|oiseaux|bétail)(?!\p{L})/iu;
export const isFoodMarket = (p) => p.cat === 'market' && !NOT_FOOD.test(`${p.name} ${p.desc || ''}`);

/** Glisse un marché alimentaire à l'heure du déjeuner, si le détour et les horaires le permettent. */
function marketAtLunch(route, hotel, day, pace, weekday, len) {
  const run = (r) => schedule({ ...day, stops: r }, hotel, pace, weekday).items.filter((x) => x.type === 'stop');
  const warns = (items) => items.filter((x) => x.warn).length;
  const now = run(route);
  if (!route.some(isFoodMarket) || now.some((x) => x.feast)) return route;
  let best = route;
  let bestLen = len(route) + 2500; // détour maximal accepté, en mètres
  for (const m of route.filter(isFoodMarket)) {
    const others = route.filter((p) => p !== m);
    for (const base of [others, [...others].reverse()]) {
      for (let i = 0; i <= base.length; i++) {
        const alt = [...base.slice(0, i), m, ...base.slice(i)];
        const items = run(alt);
        if (len(alt) < bestLen && items.some((x) => x.feast) && warns(items) <= warns(now)) { best = alt; bestLen = len(alt); }
      }
    }
  }
  return best;
}

/** Ajoute un lieu à une journée. Si l'ordre a été choisi à la main, il est respecté : on insère au détour minimal. */
export function insertStop(hotel, day, p, weekday, pace) {
  if (!day.manual) return orderStops(hotel, [...day.stops, p], weekday, day, pace);
  const path = [hotel, ...day.stops, hotel];
  let at = 0;
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const extra = meters(path[i], p) + meters(p, path[i + 1]) - meters(path[i], path[i + 1]);
    if (extra < best) { best = extra; at = i; }
  }
  return [...day.stops.slice(0, at), p, ...day.stops.slice(at)];
}

/** Ordre de visite : plus proche voisin puis 2-opt, en boucle depuis le logement. */
export function orderStops(hotel, stops, weekday = null, day = null, pace = 'normal') {
  if (day?.manual) return [...stops];
  const left = [...stops];
  let route = [];
  let at = hotel;
  while (left.length) {
    left.sort((a, b) => meters(at, a) - meters(at, b));
    at = left.shift();
    route.push(at);
  }
  const len = (r) => r.reduce((s, p, i) => s + meters(i ? r[i - 1] : hotel, p), 0) + (r.length ? meters(r[r.length - 1], hotel) : 0);
  for (let improved = true; improved;) {
    improved = false;
    for (let i = 0; i < route.length - 1; i++) {
      for (let j = i + 1; j < route.length; j++) {
        const alt = [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)];
        if (len(alt) < len(route) - 1) { route = alt; improved = true; }
      }
    }
  }
  if (day && weekday != null) { // même boucle dans l'autre sens si ça évite des portes closes
    const closed = (r) => schedule({ ...day, stops: r }, hotel, pace, weekday).items.filter((x) => x.warn).length;
    const back = [...route].reverse();
    if (closed(back) < closed(route)) route = back;
  }
  return day ? marketAtLunch(route, hotel, day, pace, weekday, len) : route;
}

const round5 = (min) => Math.ceil(min / 5) * 5; // les trajets sont estimés : pas de fausse précision

/** Horaires d'une journée : trajets, visites, déjeuner, pause gourmande, retour. La pause saute si elle fait déborder la journée. */
export function schedule(day, hotel, pace, weekday, strict = false) {
  const full = timeline(day, hotel, pace, weekday, true);
  return strict || !full.over || !full.items.some((x) => x.type === 'snack') ? full : timeline(day, hotel, pace, weekday, false);
}

function timeline(day, hotel, pace, weekday, withSnack) {
  const P = PACES[pace];
  let t = day.start;
  let prev = hotel;
  let walked = 0;
  let onSite = 0;
  let snacked = false;
  let ate = day.start >= 810;
  const items = [];
  const eat = () => { items.push({ type: 'lunch', at: t, dur: P.lunch }); t += P.lunch; ate = true; };
  day.stops.forEach((p, i) => {
    const dur = visitMinutes(p, pace);
    const leg = travel(prev, p);
    const eta = round5(t + leg.min);
    const feast = !ate && isFoodMarket(p) && eta >= 705 && eta <= 870 && visitState(p.hours, weekday, eta, dur).state !== 'closed';
    if (!feast && !ate && (t >= 735 || (t >= 690 && t + leg.min + dur > 825))) eat();
    if (leg.mode === 'walk') walked += leg.m;
    t = round5(t + leg.min);
    let v = visitState(p.hours, weekday, t, dur);
    let wait = 0;
    if (v.state === 'closed' && v.opensAt - t <= 45) {
      wait = v.opensAt - t;
      t = v.opensAt;
      v = { state: 'open' };
    }
    const warn = v.state !== 'closed' ? '' : v.allDay ? 'Fermé ce jour-là' : v.opensAt ? `Ouvre à ${clock(v.opensAt)}` : 'Fermé à cette heure';
    const lunchIn = feast || (!ate && t < 735 && t + dur > 870); // longue visite à cheval sur midi : on déjeune sur place
    if (lunchIn) ate = true;
    const stay = feast ? Math.max(dur, P.lunch) : dur + (lunchIn ? P.lunch : 0);
    onSite += dur;
    items.push({ type: 'stop', p, i, at: t, dur, until: t + stay, lunchIn, feast, leg, wait, warn, known: v.state !== 'unknown' });
    t += stay;
    const last = i === day.stops.length - 1;
    if (withSnack && P.snack && !snacked && ate && !lunchIn && t <= 1080 && (t >= 930 || (last && t >= 870))) { // vers 15 h 30, ou après la dernière visite
      t = round5(t + 5);
      items.push({ type: 'snack', at: t, dur: P.snack });
      t += P.snack;
      snacked = true;
    } else if (!last) t += P.buffer;
    prev = p;
  });
  if (!ate && t >= 690 && day.end >= 810 && day.stops.length) eat(); // départ en fin de matinée : pas de déjeuner imposé
  const back = day.stops.length ? travel(prev, hotel) : { mode: 'walk', m: 0, min: 0 };
  if (back.mode === 'walk') walked += back.m;
  return { items, back, end: round5(t + back.min), walked, onSite, over: Math.max(0, round5(t + back.min) - day.end) };
}

export const clock = (min) => `${Math.floor(min / 60) % 24} h ${String(Math.round(min % 60)).padStart(2, '0')}`;

const maxStops = (day, pace) => {
  const P = PACES[pace];
  return Math.max(0, Math.min(P.max, Math.round((P.max * (day.end - day.start)) / (P.end - P.start))));
};

/** Répartit les lieux par zones, avec un nombre maximum par jour. */
function cluster(stops, caps, hotel) {
  if (!stops.length) return caps.map(() => []);
  const seeds = [];
  while (seeds.length < caps.length) {
    let far = stops[0];
    let best = -1;
    for (const p of stops) {
      const d = Math.min(...(seeds.length ? seeds : [hotel]).map((s) => meters(s, p)));
      if (d > best) { best = d; far = p; }
    }
    seeds.push({ lat: far.lat, lon: far.lon });
  }
  let groups;
  for (let n = 0; n < 8; n++) {
    groups = caps.map(() => []);
    const pairs = stops.flatMap((p) => seeds.map((s, k) => ({ p, k, d: meters(p, s) }))).sort((a, b) => a.d - b.d);
    const done = new Set();
    for (const { p, k } of pairs) {
      if (done.has(p) || groups[k].length >= caps[k]) continue;
      groups[k].push(p);
      done.add(p);
    }
    groups.forEach((g, k) => {
      if (g.length) seeds[k] = { lat: g.reduce((s, p) => s + p.lat, 0) / g.length, lon: g.reduce((s, p) => s + p.lon, 0) / g.length };
    });
  }
  return groups;
}

const closedCount = (stops, wd) => stops.filter((p) => visitState(p.hours, wd, 720, 0).allDay).length;

/** Retire les étapes les moins intéressantes tant que la journée déborde (jamais celles ajoutées à la main). */
function trim(day, hotel, pace, wd, likes) {
  const cap = maxStops(day, pace);
  for (;;) {
    day.stops = orderStops(hotel, day.stops, wd, day, pace);
    const s = schedule(day, hotel, pace, wd, true);
    const shut = s.items.filter((x) => x.warn).map((x) => x.p);
    if (day.stops.length <= cap && !s.over && !shut.some((p) => !p.pinned)) return day;
    const free = (shut.some((p) => !p.pinned) ? shut : day.stops).filter((p) => !p.pinned);
    if (!free.length) return day;
    const worst = free.reduce((a, b) => (score(a, likes) <= score(b, likes) ? a : b));
    day.stops = day.stops.filter((p) => p !== worst);
  }
}

/** Complète une journée trop vide avec les meilleurs lieux proches de son parcours. */
function fill(day, hotel, pace, wd, candidates, likes, mix) {
  const ratio = MIXES[mix].gems;
  const near = (p) => Math.min(...[hotel, ...day.stops].map((q) => meters(p, q)));
  const ranked = candidates.map((p) => ({ p, s: (score(p, likes) * (p.gem ? 0.5 + ratio : 1.5 - ratio)) / (1 + near(p) / 800) }))
    .sort((a, b) => b.s - a.s).slice(0, 25);
  for (const { p } of ranked) {
    if (day.stops.length >= maxStops(day, pace)) break;
    const stops = insertStop(hotel, day, p, wd, pace);
    const s = schedule({ ...day, stops }, hotel, pace, wd, true);
    if (!s.over && !s.items.some((x) => x.warn && !x.p.pinned)) day.stops = stops;
  }
  return day;
}

// Marges de voyage, en minutes : sortie de l'avion et bagages, puis avance à l'aéroport au retour.
export const AIRPORT = { out: 45, before: 120 };

/** Temps réellement disponible selon les vols : heure de départ possible le 1er jour, heure limite au logement le dernier. */
export function flightWindow({ land = null, leave = null, transfer = 45 }) {
  return {
    firstStart: land == null ? null : land + AIRPORT.out + transfer,
    lastEnd: leave == null ? null : leave - AIRPORT.before - transfer,
  };
}

/** Nombre de jours du séjour, arrivée et départ compris. */
export function countDays(from, to) {
  const utc = (d) => { const [y, m, j] = d.split('-').map(Number); return Date.UTC(y, m - 1, j); };
  return Math.round((utc(to) - utc(from)) / 86400000) + 1;
}

const dayWindow = (trip, i, pace) => {
  const P = PACES[pace];
  const start = i === 0 && trip.firstStart != null ? Math.max(P.start, trip.firstStart) : P.start;
  const end = i === trip.nbDays - 1 && trip.lastEnd != null ? Math.min(P.end, trip.lastEnd) : P.end;
  return { start, end };
};

const used = (days) => new Set(days.flatMap((d) => d.stops.map((p) => p.id)));

/** Lieux encore disponibles : ni déjà prévus, ni écartés par l'utilisateur. */
export function available(trip) {
  const inPlan = used(trip.days ?? []);
  const banned = new Set(trip.banned ?? []);
  return trip.pool.filter((p) => !inPlan.has(p.id) && !banned.has(p.id));
}

/** Génère toutes les journées du séjour. */
export function planTrip(trip) {
  const { hotel, pace, likes, mix } = trip;
  const kept = (trip.days ?? []).flatMap((d) => d.stops).filter((p) => p.pinned);
  const days = Array.from({ length: trip.nbDays }, (_, i) => ({ ...dayWindow(trip, i, pace), pace, stops: [] }));
  const caps = days.map((d) => maxStops(d, pace));
  const slots = Math.max(0, caps.reduce((a, b) => a + b, 0) - kept.length);
  const free = available({ ...trip, days: [{ stops: kept }] });
  const nbGems = Math.round(slots * MIXES[mix].gems);
  const top = pick(free.filter((p) => !p.gem), slots - nbGems, (p) => classicScore(p, likes) / (1 + meters(hotel, p) / 12000), kept, trip.nbDays);
  const anchors = [hotel, ...top, ...kept];
  const gems = pick(free.filter((p) => p.gem), slots - top.length,
    (p) => gemScore(p, likes) / (1 + Math.min(...anchors.map((a) => meters(a, p))) / 1200), [...kept, ...top], trip.nbDays);
  const all = [...kept, ...top, ...gems];
  while (caps.length && caps.reduce((a, b) => a + b, 0) < all.length) caps[caps.indexOf(Math.max(...caps))]++;
  const groups = cluster(all, caps, hotel);
  if (trip.date) { // échange des journées de même gabarit pour éviter les jours de fermeture
    for (let a = 0; a < groups.length; a++) {
      for (let b = a + 1; b < groups.length; b++) {
        if (caps[a] !== caps[b]) continue;
        const [wa, wb] = [weekdayOf(trip.date, a), weekdayOf(trip.date, b)];
        if (closedCount(groups[b], wa) + closedCount(groups[a], wb) < closedCount(groups[a], wa) + closedCount(groups[b], wb)) {
          [groups[a], groups[b]] = [groups[b], groups[a]];
        }
      }
    }
  }
  days.forEach((d, i) => { d.stops = groups[i]; trim(d, hotel, pace, weekdayOf(trip.date, i), likes); });
  const next = { ...trip, days };
  days.forEach((d, i) => fill(d, hotel, pace, weekdayOf(trip.date, i), available(next), likes, mix));
  return next;
}

/** Change le rythme d'une seule journée : allège ou étoffe sans toucher aux autres. */
export function repaceDay(trip, i, pace) {
  const day = { ...trip.days[i], ...dayWindow(trip, i, pace), pace, stops: [...trip.days[i].stops] };
  const wd = weekdayOf(trip.date, i);
  trim(day, trip.hotel, pace, wd, trip.likes);
  const days = trip.days.map((d, k) => (k === i ? day : d));
  fill(day, trip.hotel, pace, wd, available({ ...trip, days }), trip.likes, trip.mix);
  return { ...trip, days };
}

/** « J'ai un peu de temps » : aller, visite et retour tiennent dans la durée ; pépites d'abord. */
export function spareTime(trip, from, minutes, now = null) {
  return available(trip).map((p) => {
    const leg = travel(from, p);
    const total = leg.min * 2 + Math.round(p.dur / 5) * 5;
    const v = now ? visitState(p.hours, now.weekday, now.min + leg.min, p.dur) : { state: 'unknown' };
    return { p, leg, total, open: v.state };
  }).filter((x) => x.total <= minutes && x.open !== 'closed')
    .map((x) => ({ ...x, s: (score(x.p, trip.likes) * (x.p.gem ? 1.4 : 0.8)) / (1 + x.leg.min / 25) }))
    .sort((a, b) => b.s - a.s).slice(0, 12);
}

/** Suggestions pour une journée (ou pour remplacer une étape) : intéressantes et proches du parcours. */
export function suggestions(trip, i, { near = null, gemsOnly = false, limit = 20 } = {}) {
  const refs = near ? [near] : [trip.hotel, ...trip.days[i].stops];
  return available(trip).filter((p) => !gemsOnly || p.gem)
    .map((p) => { const m = Math.min(...refs.map((r) => meters(r, p))); return { p, m, s: score(p, trip.likes) / (1 + m / 900) }; })
    .sort((a, b) => b.s - a.s).slice(0, limit);
}

/* ---------- Emplacement du logement ---------- */

/** Les 15 lieux majeurs de la ville : ce sont eux qui justifient d'être bien placé. */
export function topSights(pool) {
  const known = pool.filter((p) => p.cat !== 'bridge' && p.cat !== 'custom').sort((a, b) => b.links - a.links);
  return known.slice(0, 15);
}

const walkMin = (a, b) => (meters(a, b) * 1.3) / 75;
/** Accessibilité à pied, de 0 à 1 : maximale sous 10 min, nulle au-delà de `limit` ; les lieux les plus connus pèsent plus. */
function reach(spot, sights, limit = 50) {
  let sum = 0;
  let total = 0;
  for (const p of sights) {
    const w = Math.log2(2 + p.links);
    sum += w * Math.min(1, Math.max(0, (limit - walkMin(spot, p)) / (limit - 10)));
    total += w;
  }
  return total ? sum / total : 0;
}

/** Point le mieux placé de la ville, avec un repère connu pour le nommer. */
export function bestArea(sights) {
  return sights.reduce((best, p) => { const s = reach(p, sights); return !best || s > best.s ? { p, s } : best; }, null);
}

/**
 * Note d'un logement sur 10, relative au meilleur emplacement possible dans cette ville,
 * et constats absolus (combien de lieux majeurs à pied) pour savoir s'il faut prévoir des transports.
 */
export function rateLodging(spot, pool) {
  const sights = topSights(pool);
  if (sights.length < 5) return null; // trop peu de repères pour une note honnête
  const best = bestArea(sights);
  const median = (from) => sights.map((p) => walkMin(from, p)).sort((a, b) => a - b)[Math.floor(sights.length / 2)];
  const limit = Math.min(90, Math.max(50, median(best.p) * 3)); // ville étendue : on est plus indulgent
  const note = Math.round(Math.min(1, reach(spot, sights, limit) / (reach(best.p, sights, limit) || 1)) * 10);
  const near = sights.filter((p) => walkMin(spot, p) <= 20).length;
  const far = sights.filter((p) => walkMin(spot, p) > 30).length;
  return {
    note, total: sights.length, near, far, median: Math.round(median(spot) / 5) * 5,
    verdict: note >= 9 ? 'Très bien placé' : note >= 7 ? 'Bien placé' : note >= 4 ? 'Un peu excentré' : 'Loin des visites',
    need: far <= sights.length * 0.15 ? 'none' : far <= sights.length * 0.5 ? 'some' : 'lots',
    best: best.p,
  };
}

/** Trajets en transports du programme si l'on dort à `hotel` (hors aéroport), par personne. */
export function transitRides(trip, hotel) {
  return trip.days.reduce((n, d, i) => {
    const wd = weekdayOf(trip.date, i);
    const s = schedule({ ...d, stops: orderStops(hotel, d.stops, wd, d, d.pace) }, hotel, d.pace, wd);
    return n + s.items.filter((x) => x.type === 'stop' && x.leg.mode === 'transit').length + (s.back.mode === 'transit' ? 1 : 0);
  }, 0);
}
