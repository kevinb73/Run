// Moteur de planning : fonctions pures, sans réseau ni DOM (testées dans tests/voyage.test.mjs).
import { hoursFor, visitState } from './hours.js';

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
  mount: { label: 'Colline ou sommet', dur: 120, w: 1.05, gem: 1, like: 'vues' },
  avenue: { label: 'Rue à flâner', dur: 30, w: 0.8, gem: 0.8, like: 'histoire' },
  hood: { label: 'Quartier où flâner', dur: 90, w: 0.6, gem: 1.2, like: 'histoire' },
  street: { label: 'Art de rue', dur: 15, w: 0.9, gem: 1.2, like: 'artderue' },
  culture: { label: 'Lieu culturel', dur: 30, w: 0.7, gem: 0.9, like: 'musees' },
  expo: { label: 'Exposition ou studio', dur: 90, w: 1, gem: 1, like: 'musees' },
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

/** Estimation de trajet : rues ≈ 1,3 × le vol d'oiseau ; à pied jusqu'à ~2,2 km (30 min), transports au-delà, en train (plus rapide) après 10 km. */
export function travel(a, b) {
  const m = meters(a, b) * 1.3;
  if (m <= 2200) return { mode: 'walk', m, min: Math.round(m / 75) };
  return { mode: 'transit', m, min: Math.round(m <= 10000 ? 12 + m / 300 : 45 + (m - 10000) / 700) };
}

export const weekdayOf = (date, i = 0) => {
  if (!date) return null;
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d + i).getDay();
};

/**
 * Temps sur place estimé : par type, et plus long pour les très grands sites (le Louvre n'est pas un musée de quartier).
 * `p` précise ce qu'on sait du lieu : cité par le guide (`guide`), payant (`fee`), sans visite connue (`facade`),
 * bâtiment dont l'accès intérieur n'est pas confirmé (`look`).
 */
export function baseDuration(cat, links, p = {}) {
  if (p.facade) return 15;
  if (p.look) return links >= 60 ? 25 : 20;
  if (cat === 'bridge') return links >= ICONIC ? 40 : CATS.bridge.dur; // Brooklyn, Charles, Tower Bridge : on les traverse à pied
  if (cat === 'museum') return links >= 100 ? 180 : links >= 40 ? 120 : links >= 15 ? 90 : 60;
  if (cat === 'castle' && p.guide != null && p.fee !== 'Payant' && !p.hours && links < 80) return 60; // le Sénat, le Palais-Royal : façade et cour
  if (cat === 'castle') return links >= 80 ? 180 : links >= 40 ? 150 : links >= 25 ? 100 : 75;
  if (cat === 'ruins') return links >= 60 ? 150 : 45;
  if (cat === 'church') return links >= 60 ? 60 : p.guide && p.fee === 'Payant' ? 40 : 25;
  if (cat === 'monument') return links >= 90 ? 90 : p.guide && p.fee === 'Payant' ? 45 : 30; // tour Eiffel, Empire State : on y monte
  if (cat === 'park') return links >= 60 ? 90 : p.guide ? 60 : 45;
  if (cat === 'square') return p.guide ? (links >= 20 ? 45 : 40) : CATS.square.dur;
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

/** Pont célèbre : une vraie visite, pas un simple passage. */
const ICONIC = 60;
const minor = (p) => p.cat === 'bridge' && p.links < ICONIC;

const HOST = /^(museum|castle|church|culture|ruins)$/;
/**
 * Regroupe ce qui se visite d'un seul tenant : la Giralda avec sa cathédrale, les temples avec le Forum romain.
 * `links` : couples [partie, ensemble] ; le plus connu des deux doit être l'ensemble, et la partie s'y trouver vraiment
 * (sauf troisième valeur vraie : accès commun vérifié).
 */
export function bundle(pool, links) {
  const by = new Map(pool.map((p) => [p.id, p]));
  const inside = new Map();
  for (const [a, b, sure] of links) {
    const [p, host] = [by.get(a), by.get(b)];
    if (!p || !host || p === host || /^(hood|bridge)$/.test(host.cat) || (p.cat === 'hood' && !sure) || (p.cat === 'museum' && /^(square|park)$/.test(host.cat)) || (!sure && p.links > host.links * 1.1)) continue;
    const m = meters(p, host);
    if (sure || m <= 120 || (m <= 400 && host.links >= 40 && (HOST.test(host.cat) || (host.cat === 'square' && host.links >= 60)))) inside.set(p.id, host.id);
  }
  // plusieurs musées sous un même toit (palais de Chaillot) : autant de billets, donc autant de visites
  for (const h of new Set(inside.values())) {
    const own = [...inside].filter(([id, to]) => to === h && by.get(id).cat === 'museum');
    if (by.get(h).cat !== 'museum' && own.length > 1) for (const [id] of own) inside.delete(id);
  }
  const top = (id, n = 0) => (inside.has(id) && n < 5 ? top(inside.get(id), n + 1) : id);
  const out = pool.filter((p) => top(p.id) === p.id);
  for (const p of out) {
    const parts = pool.filter((q) => q !== p && top(q.id) === p.id).sort((a, b) => b.links - a.links);
    if (!parts.length) continue;
    const [star] = parts;
    if (parts.filter((q) => /ruins|church|monument/.test(q.cat)).length >= 6 && p.cat === 'square') { p.cat = 'ruins'; p.dur = baseDuration('ruins', p.links); } // un forum antique
    if (p.cat === 'monument' && parts.some((q) => q.cat === 'museum')) p.dur = Math.max(p.dur, 75);
    else if (star.links >= 25 && p.cat !== 'square') p.dur += Math.min(45, Math.max(30, Math.round(star.dur / 5) * 5));
    p.parts = parts.map((q) => q.id);
    p.with = parts.slice(0, 4).map((q) => q.name);
    if (star.links >= 25 && (star.links >= p.links * 0.65 || links.some(([a, b, sure]) => sure && a === star.id && b === p.id))) { p.name = `${p.name} et ${star.name}`; p.with = p.with.slice(1); }
    p.links = Math.max(p.links, star.links); // la chapelle Sixtine fait venir au musée, pas l'inverse
    p.guide = Math.max(p.guide ?? -1, ...parts.map((q) => q.guide ?? -1));
    if (p.guide < 0) delete p.guide;
  }
  return out;
}

const liked = (p, likes) => (!likes?.length ? 1 : likes.includes(CATS[p.cat].like) ? 1.5 : 0.6);

/**
 * Intérêt pour un visiteur, au-delà de la notoriété : un lieu cité par le guide de voyage passe devant ; là où le guide couvre
 * la ville (`guide` vaut 0 pour les absents), un lieu qu'il ignore recule, et plus encore si aucune visite n'est connue.
 */
export const appeal = (p) => (p.look && p.links < 60 ? 0.5 : 1) * (p.star ? 1.25 : 1) * (p.facade ? 0.3 : p.guide ? (p.guide > 1 ? 1.5 : 1.3) * (p.cat === 'culture' && p.fee !== 'Payant' ? 0.5 : 1) : p.guide === 0 ? (p.links >= 60 ? 0.9 : p.cat === 'culture' || p.gem ? 0.4 : 0.6) : 1);

/** Un quartier que le guide recommande vaut une vraie visite. */
const weight = (p) => (p.cat === 'hood' && p.guide ? 0.95 : p.cat === 'bridge' && !minor(p) ? 1 : CATS[p.cat].w);

/** Notoriété (nombre de langues de Wikipédia, échelle log) pondérée par l'intérêt. */
export const classicScore = (p, likes) => Math.log2(1 + p.links + (p.guide ? 10 * p.guide : 0)) * weight(p) * liked(p, likes) * appeal(p);

/** Intérêt d'une pépite : lieu documenté et du type qui se découvre bien en flânant. */
export const gemScore = (p, likes) => (1 + (p.img ? 1.5 : 0) + (p.wiki ? 1 : 0) + (p.desc ? 0.5 : 0) + (p.web ? 0.4 : 0)
  + (p.hours ? 0.4 : 0) + (p.guide ? 1.5 + p.guide : 0) + Math.log2(1 + p.links) * 0.4) * CATS[p.cat].gem * liked(p, likes) * appeal(p);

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
  if (day && stops.some((p) => p.at != null)) return aroundTimes(hotel, stops, weekday, day, pace);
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
  if (day && weekday != null) { // autre sens, ou grande visite d'abord, si ça évite des portes closes ou une grande visite tardive
    const big = (p) => p.dur >= 120 && (p.guide || p.links >= 40);
    const cost = (r) => schedule({ ...day, stops: r }, hotel, pace, weekday).items.reduce((n, x) => n + (x.warn ? 1e6 : 0) + (x.p && big(x.p) ? (Math.max(0, x.at - 660) * x.p.dur) / 8 : 0), len(r));
    const rounds = route.filter(big).flatMap((b) => { const rest = route.filter((p) => p !== b); return [[b, ...rest], [b, ...rest.reverse()]]; });
    route = [[...route].reverse(), ...rounds].reduce((a, b) => (cost(b) < cost(a) - 1 ? b : a), route);
  }
  return day ? marketAtLunch(route, hotel, day, pace, weekday, len) : route;
}

/** Ordre d'une journée où des heures sont fixées : les visites libres se placent autour, dans le sens et aux rangs qui les respectent le mieux. */
function aroundTimes(hotel, stops, weekday, day, pace) {
  const cost = (r) => {
    const s = schedule({ ...day, stops: r }, hotel, pace, weekday, true);
    const tour = r.reduce((n, p, i) => n + meters(i ? r[i - 1] : hotel, p), 0) + meters(r[r.length - 1], hotel);
    return s.items.reduce((n, x) => n + (x.late ? 1e8 : 0) + (x.warn ? 1e6 : 0) + (x.free || 0) * 60 + (x.type === 'lunch' ? Math.max(0, x.at - 840) * 150 : 0), 0) + s.over * 1000 + tour;
  };
  const free = orderStops(hotel, stops.filter((p) => p.at == null), weekday, day, pace);
  const timed = stops.filter((p) => p.at != null).sort((a, b) => a.at - b.at);
  let best = null;
  for (const start of [free, [...free].reverse()]) {
    let route = start;
    for (const p of timed) {
      route = Array.from({ length: route.length + 1 }, (_, i) => [...route.slice(0, i), p, ...route.slice(i)]).map((r) => ({ r, c: cost(r) })).reduce((a, b) => (b.c < a.c ? b : a)).r;
    }
    const c = cost(route);
    if (!best || c < best.c) best = { route, c };
  }
  return best.route;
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
  let slack = 0; // battement après la visite précédente : sacrifié s'il ferait rater une heure fixée
  const first = day.stops[0];
  if (first?.at != null) t = first.at - travel(hotel, first).min; // l'heure fixée de la 1re visite décide du départ
  const start = t;
  let ate = t >= (first?.at != null ? 735 : 810);
  const items = [];
  const eat = (dur = P.lunch) => { items.push({ type: 'lunch', at: t, dur }); t += dur; ate = true; };
  day.stops.forEach((p, i) => {
    const dur = visitMinutes(p, pace);
    const leg = travel(prev, p);
    const want = p.at ?? null; // heure d'arrivée choisie à la main
    if (want != null) t -= slack;
    const reach = () => (want != null && t + leg.min <= want ? want : round5(t + leg.min));
    const eta = reach();
    const feast = !ate && isFoodMarket(p) && eta >= 705 && eta <= 870 && visitState(p.hours, weekday, eta, dur).state !== 'closed';
    const dep = want == null ? 0 : want - leg.min;
    if (!feast && !ate && want != null && t <= dep) { // on ne déjeune avant que si l'heure fixée reste tenable
      const from = round5(Math.max(t, Math.min(720, dep - P.lunch)));
      const room = Math.floor((dep - from) / 5) * 5;
      if (dep >= 735 && room >= 45) { t = from; eat(Math.min(P.lunch, room)); } // au besoin plus court : mieux que déjeuner à 16 h
    } else if (!feast && !ate && (t >= 735 || (t >= 690 && t + leg.min + dur > 825))) eat();
    if (leg.mode === 'walk') walked += leg.m;
    const free = i && want != null ? Math.max(0, want - round5(t + leg.min)) : 0;
    t = reach();
    const late = want != null && t > want;
    let v = visitState(p.hours, weekday, t, dur);
    let wait = 0;
    if (want == null && v.state === 'closed' && v.opensAt - t <= 45) {
      wait = v.opensAt - t;
      t = v.opensAt;
      v = { state: 'open' };
    }
    const warn = v.state !== 'closed' ? doubt(p, weekday) : v.allDay ? 'Fermé ce jour-là' : v.opensAt ? `Ouvre à ${clock(v.opensAt)}` : 'Fermé à cette heure';
    const lunchIn = feast || (!ate && t < 735 && t + dur > 870); // longue visite à cheval sur midi : on déjeune sur place
    if (lunchIn) ate = true;
    const stay = feast ? Math.max(dur, P.lunch) : dur + (lunchIn ? P.lunch : 0);
    onSite += dur;
    items.push({ type: 'stop', p, i, at: t, dur, until: t + stay, lunchIn, feast, leg, wait, warn, late, free, known: v.state !== 'unknown' });
    t += stay;
    const last = i === day.stops.length - 1;
    const next = day.stops[i + 1];
    const room = next?.at == null || round5(t + 5) + P.snack + travel(p, next).min <= next.at;
    slack = 0;
    if (withSnack && room && P.snack && !snacked && ate && !lunchIn && t <= 1080 && (t >= 930 || (last && t >= 870))) { // vers 15 h 30, ou après la dernière visite
      t = round5(t + 5);
      items.push({ type: 'snack', at: t, dur: P.snack });
      t += P.snack;
      snacked = true;
    } else if (!last) { t += P.buffer; slack = P.buffer; }
    prev = p;
  });
  if (!ate && t >= 690 && day.end >= 810 && day.stops.length) eat(); // départ en fin de matinée : pas de déjeuner imposé
  const back = day.stops.length ? travel(prev, hotel) : { mode: 'walk', m: 0, min: 0 };
  if (back.mode === 'walk') walked += back.m;
  return { items, back, start, end: round5(t + back.min), walked, onSite, over: Math.max(0, round5(t + back.min) - day.end) };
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

/** Doute sur l'ouverture ce jour-là : jour de fermeture annoncé par une autre source, ou musée un lundi sans horaires confirmés par la carte. */
export function doubt(p, wd) {
  if (wd == null || p.booked) return '';
  if (p.off?.includes(wd)) return 'Sans doute fermé ce jour-là';
  const known = p.off?.length || (p.soft && [0, 2, 3, 4, 5, 6].some((d) => hoursFor(p.hours, d)?.length === 0)); // il ferme un autre jour : le lundi n'a rien de suspect
  return p.cat === 'museum' && wd === 1 && !known && (p.soft || !hoursFor(p.hours, wd)) ? 'Souvent fermé le lundi, à vérifier' : '';
}

const shutOn = (p, wd) => !!visitState(p.hours, wd, 720, 0).allDay || !!doubt(p, wd);
const closedCount = (stops, wd) => stops.filter((p) => shutOn(p, wd)).length;

/** Débordement dû aux seuls billets : une entrée à 17 h fait rentrer tard, ce n'est pas une raison pour vider la matinée. */
function ticketOver(day, hotel, pace, wd) {
  const stops = day.stops.filter((p) => p.booked);
  return stops.length ? schedule({ ...day, stops: orderStops(hotel, stops, wd, { ...day, manual: false }, pace) }, hotel, pace, wd).over : 0;
}

/** Retire les étapes les moins intéressantes tant que la journée déborde (jamais celles ajoutées à la main). */
function trim(day, hotel, pace, wd, likes) {
  const cap = maxStops(day, pace);
  const over = ticketOver(day, hotel, pace, wd);
  const strict = !day.stops.some((p) => p.booked);
  for (;;) {
    day.stops = orderStops(hotel, day.stops, wd, day, pace);
    const s = schedule(day, hotel, pace, wd, strict);
    const shut = s.items.filter((x) => x.warn).map((x) => x.p);
    if (day.stops.length <= cap && s.over <= over && !s.items.some((x) => x.late) && !shut.some((p) => !p.pinned)) return day;
    const free = (shut.some((p) => !p.pinned) ? shut : day.stops).filter((p) => !p.pinned);
    if (!free.length) return day;
    const worst = free.reduce((a, b) => (score(a, likes) <= score(b, likes) ? a : b));
    day.stops = day.stops.filter((p) => p !== worst);
  }
}

/** Complète une journée trop vide avec les meilleurs lieux proches de son parcours. */
function fill(day, hotel, pace, wd, candidates, likes, mix) {
  const ratio = MIXES[mix].gems;
  const over = ticketOver(day, hotel, pace, wd);
  const strict = !day.stops.some((p) => p.booked);
  const near = (p) => Math.min(...[hotel, ...day.stops].map((q) => meters(p, q)));
  const ranked = candidates.filter((p) => !p.facade).map((p) => ({ p, s: (score(p, likes) * (p.gem ? 0.5 + ratio : 1.5 - ratio)) / (1 + near(p) / 800) }))
    .sort((a, b) => b.s - a.s).slice(0, 25);
  for (const { p } of ranked) {
    if (day.stops.length >= maxStops(day, pace)) break;
    const stops = insertStop(hotel, day, p, wd, pace);
    const s = schedule({ ...day, stops }, hotel, pace, wd, strict);
    if (s.over <= over && !s.items.some((x) => x.late || (x.warn && !x.p.pinned))) day.stops = stops;
  }
  return day;
}

/** Valeur d'une visite pour arbitrer entre deux lieux : proportionnelle à sa notoriété, un géant vaut plusieurs petits. */
const worth = (p, likes) => (1 + p.links + (p.guide ? 8 * p.guide : 0)) * weight(p) * liked(p, likes) * appeal(p);

/**
 * Recase les incontournables écartés faute de place : chacun est essayé dans chaque journée, quitte à y remplacer des lieux
 * nettement moins connus. Ne touche ni aux choix faits à la main, ni aux pépites si on en a demandé.
 */
function rescue(days, open, trip, only = null) {
  const { hotel, likes, mix } = trip;
  const keep = (p, rank) => p.pinned || (((p.gem && mix !== 'classic' && rank >= open.length) || (p.cat === 'hood' && p.guide)) && !only); // un incontournable perdu à cause d'un vol, ou l'un des tout premiers de la ville, passe avant une pépite
  const total = open.reduce((n, i) => n + maxStops(days[i], days[i].pace), 0);
  for (let round = 0; round < 2; round++) {
    let moved = false;
    const planned = used(days);
    const musts = available({ ...trip, days: [] }).filter((p) => !p.gem && !p.facade && !minor(p) && (!only || only.has(p.id))).sort((a, b) => worth(b, likes) - worth(a, likes)).slice(0, total);
    for (const [rank, p] of musts.entries()) {
      if (planned.has(p.id)) continue;
      let best = null;
      const value = worth(p, likes) * (rank < open.length ? 1.8 : 1); // les tout premiers d'une ville valent plus que deux visites moyennes
      for (const i of open) {
        const day = days[i];
        const { pace } = day;
        const wd = weekdayOf(trip.date, i);
        let rest = [...day.stops];
        let lost = 0;
        for (;;) {
          const stops = orderStops(hotel, [...rest, p], wd, day, pace);
          const s = schedule({ ...day, stops }, hotel, pace, wd, rank >= open.length * 2); // la pause gourmande ne cède que pour les plus grands
          if (stops.length <= maxStops(day, pace) && !s.over && !s.items.some((x) => x.late || (x.warn && !x.p.pinned))) {
            const gain = value - lost;
            if (gain > 0 && (!best || gain > best.gain)) best = { i, stops, gain };
            break;
          }
          const free = rest.filter((x) => !keep(x, rank));
          if (!free.length) break;
          const out = free.reduce((a, b) => (worth(a, likes) <= worth(b, likes) ? a : b));
          if (worth(out, likes) >= worth(p, likes)) break;
          lost += worth(out, likes) * 1.1; // on ne bouscule une journée que pour un vrai gain
          if (lost >= value) break;
          rest = rest.filter((x) => x !== out);
        }
      }
      if (!best) continue;
      days[best.i].stops.forEach((x) => planned.delete(x.id));
      best.stops.forEach((x) => planned.add(x.id));
      days[best.i].stops = best.stops;
      moved = true;
    }
    if (!moved) return;
  }
}

/** Minutes de trajet d'une journée, départ et retour au logement compris. */
const legs = (hotel, stops) => (stops.length ? stops.reduce((n, p, i) => n + travel(i ? stops[i - 1] : hotel, p).min, 0) + travel(stops[stops.length - 1], hotel).min : 0);

/** Échange ou déplace des visites entre les journées tant que cela raccourcit les trajets : ce qui est voisin se visite le même jour. */
function regroup(days, open, trip) {
  const { hotel, pace } = trip;
  const free = (p) => p.at == null && !p.booked;
  const memo = new Map();
  const cost = (stops) => {
    const key = stops.map((p) => p.id).sort().join();
    if (!memo.has(key)) { // deux lieux au même endroit le même jour : on n'y revient pas
      const pairs = stops.reduce((n, p, i) => n + stops.slice(i + 1).filter((q) => meters(p, q) < 250).length, 0);
      memo.set(key, legs(hotel, orderStops(hotel, stops)) - pairs * 14);
    }
    return memo.get(key);
  };
  const shut = (s) => s.items.filter((x) => x.warn).length;
  const settle = (i, stops) => { // ordre définitif, ou null si la journée ne tient plus
    const day = days[i];
    const wd = weekdayOf(trip.date, i);
    const next = orderStops(hotel, stops, wd, day, pace);
    const [was, now] = [day.stops, next].map((r) => schedule({ ...day, stops: r }, hotel, pace, wd, true));
    const over = (r) => schedule({ ...day, stops: r }, hotel, pace, wd).over;
    return now.over <= was.over && over(next) <= over(day.stops) && shut(now) <= shut(was) && !now.items.some((x) => x.late) ? next : null;
  };
  for (let round = 0; round < 30; round++) {
    const options = [];
    for (const i of open) {
      for (const j of open) {
        const [a, b] = [days[i].stops, days[j].stops];
        if (i === j) continue;
        const now = cost(a) + cost(b);
        for (const p of a.filter(free)) {
          const rest = a.filter((x) => x !== p);
          if (a.length > b.length && b.length < maxStops(days[j], pace)) options.push({ i, j, a: rest, b: [...b, p], gain: now - cost(rest) - cost([...b, p]) });
          if (i < j) for (const q of b.filter(free)) { const c = [...rest, q]; const d = [...b.filter((x) => x !== q), p]; options.push({ i, j, a: c, b: d, gain: now - cost(c) - cost(d) }); }
        }
      }
    }
    const best = options.filter((o) => o.gain >= 4).sort((x, y) => y.gain - x.gain).slice(0, 40).map((o) => ({ ...o, a: settle(o.i, o.a), b: settle(o.j, o.b) })).find((o) => o.a && o.b);
    if (!best) return;
    days[best.i].stops = best.a;
    days[best.j].stops = best.b;
  }
}

/**
 * Ce qui se trouve à deux pas du parcours d'une journée : une visite prévue un autre jour (la faire ici évite d'y revenir),
 * ou un lieu intéressant hors programme. Le nombre de visites du rythme peut être dépassé, jamais l'heure de fin.
 */
export function closeBy(trip, i) {
  const day = trip.days[i];
  if (!day.stops.length || day.stops.some((p) => p.far)) return [];
  const wd = weekdayOf(trip.date, i);
  const base = legs(trip.hotel, day.stops);
  const was = schedule(day, trip.hotel, day.pace, wd);
  const look = (p, max) => {
    const next = day.stops.map((q) => ({ q, leg: travel(q, p) })).filter((x) => x.leg.mode === 'walk').sort((a, b) => a.leg.min - b.leg.min)[0];
    if (!next || next.leg.min > max) return null;
    const stops = insertStop(trip.hotel, day, p, wd, day.pace);
    const plan = schedule({ ...day, stops }, trip.hotel, day.pace, wd);
    if (plan.over > 0 || plan.items.some((x) => x.late || (x.warn && x.p === p)) || plan.items.filter((x) => x.warn).length > was.items.filter((x) => x.warn).length) return null;
    return { p, from: next.q, min: Math.max(1, next.leg.min), end: plan.end, more: legs(trip.hotel, stops) - base };
  };
  const planned = trip.days.flatMap((d, j) => (j === i || d.stops.length < 2 ? [] : d.stops.filter((p) => !p.far && !p.booked && p.at == null).map((p) => {
    const x = look(p, 10);
    return x && { ...x, day: j, saves: legs(trip.hotel, d.stops) - legs(trip.hotel, d.stops.filter((q) => q !== p)) - x.more };
  }))).filter((x) => x && x.saves >= 5).sort((a, b) => b.saves - a.saves).slice(0, 2);
  const extra = available(trip).filter((p) => !minor(p) && !p.facade && (p.links >= 12 || (p.gem && p.img && p.desc))).sort((a, b) => score(b, trip.likes) - score(a, trip.likes)).slice(0, 80).map((p) => look(p, 6)).find(Boolean);
  return extra ? [...planned, { ...extra, day: -1 }] : planned;
}

/**
 * Où caser ce lieu ? Un avis par jour : `state` vaut 'ok', 'swap' (à la place de `out`), 'over' (déborde de `over` min),
 * 'closed' ou 'none' (vol, excursion). `best` désigne le meilleur jour : proche des autres visites, journée légère, porte ouverte.
 */
export function advise(trip, p) {
  const days = trip.days.map((day, i) => {
    if (day.stops.some((q) => q.far)) return { i, state: 'none', why: 'excursion' };
    if (!day.stops.length && !maxStops(day, day.pace)) return { i, state: 'none', why: 'flight' };
    const wd = weekdayOf(trip.date, i);
    const base = legs(trip.hotel, day.stops);
    const was = schedule(day, trip.hotel, day.pace, wd);
    const attempt = (rest) => {
      const stops = insertStop(trip.hotel, { ...day, stops: rest }, p, wd, day.pace);
      const s = schedule({ ...day, stops }, trip.hotel, day.pace, wd);
      const shut = s.items.filter((x) => x.warn);
      return { i, stops, end: s.end, over: s.over, more: legs(trip.hotel, stops) - base, warn: shut.find((x) => x.p === p)?.warn || '',
        fits: s.over <= was.over && !s.items.some((x) => x.late) && shut.every((x) => x.p === p || was.items.some((y) => y.p === x.p && y.warn)) };
    };
    const near = day.stops.map((q) => ({ q, leg: travel(q, p) })).sort((a, b) => a.leg.min - b.leg.min)[0] ?? null;
    const info = { near: near && near.leg.mode === 'walk' && near.leg.min <= 15 ? near : null, count: day.stops.length };
    const full = attempt(day.stops);
    if (full.warn) return { ...info, ...full, state: 'closed' };
    if (full.fits) return { ...info, ...full, state: 'ok', out: [] };
    const weak = day.stops.filter((q) => !q.pinned && !q.booked && q.at == null).sort((a, b) => worth(a, trip.likes) - worth(b, trip.likes));
    for (const out of [...weak.map((q) => [q]), weak.slice(0, 2)]) {
      if (!out.length || out.reduce((n, q) => n + worth(q, trip.likes), 0) > worth(p, trip.likes) * 1.5) continue; // jamais un grand site pour un petit
      const x = attempt(day.stops.filter((q) => !out.includes(q)));
      if (x.fits && !x.warn) return { ...info, ...x, state: 'swap', out };
    }
    return { ...info, ...full, state: 'over', out: [] };
  });
  const cost = (d) => d.more + d.count * 5 + (d.near ? 0 : 10) + (d.state === 'swap' ? 35 + d.out.length * 10 : 0);
  const good = days.filter((d) => d.state === 'ok' || d.state === 'swap').sort((a, b) => cost(a) - cost(b));
  return { days, best: good[0]?.i ?? -1 };
}

/** Applique l'avis d'un jour : le lieu rejoint la journée, à la place des visites annoncées. */
export function settleIn(trip, p, d) {
  const stops = d.stops.map((q) => (q === p ? { ...auto(p), pinned: true } : q));
  return { ...trip, banned: trip.banned.filter((id) => id !== p.id), days: trip.days.map((day, i) => (i === d.i ? { ...day, stops } : day)) };
}

// Marges de voyage, en minutes : sortie de l'avion et bagages, puis avance à l'aéroport au retour.
export const AIRPORT = { out: 45, before: 120, longHaul: 180 };
const PARIS = { lat: 48.8566, lon: 2.3522 };
/** Avance à l'aéroport au retour : 3 h pour un vol long-courrier (destination à plus de 3 500 km de Paris), 2 h sinon. */
export const airportLead = (spot) => (spot && meters(PARIS, spot) > 3500000 ? AIRPORT.longHaul : AIRPORT.before);

/** Temps réellement disponible selon les vols : heure de départ possible le 1er jour, heure limite au logement le dernier. */
export function flightWindow({ land = null, leave = null, transfer = 45 }, spot = null) {
  return {
    firstStart: land == null ? null : land + AIRPORT.out + transfer,
    lastEnd: leave == null ? null : leave - airportLead(spot) - transfer,
  };
}

/** Date du séjour, n jours après `date`. */
export const isoPlus = (date, n) => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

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

/** Jour où un billet daté est valable (-1 : aucun billet, ou hors du séjour). Sans dates de séjour, il garde son rang. */
const datedDay = (trip, p, i) => {
  if (!p.booked) return -1;
  const k = trip.date && p.booked.date ? countDays(trip.date, p.booked.date) - 1 : i;
  return k >= 0 && k < trip.nbDays ? k : -1;
};

/** Visite à l'heure de son billet ; sans heure si le vol d'arrivée la rend impossible (l'interface le signale). */
const seatedAt = (trip, p, day) => {
  const { at } = p.booked;
  const tooEarly = at != null && day === 0 && trip.firstStart != null && at < trip.firstStart + travel(trip.hotel, p).min;
  return { ...auto(p), pinned: true, ...(at == null || tooEarly ? {} : { at }) };
};

/** Place une visite avec billet : elle rejoint son jour, qui s'allège au besoin ; le jour quitté se complète. */
export function placeTicket(trip, p, i) {
  const from = trip.days.findIndex((d) => d.stops.some((s) => s.id === p.id));
  const mine = seatedAt(trip, p, i);
  if (p.far) {
    const moved = from === i ? trip : putExcursion(trip, i, auto(p));
    return { ...moved, days: moved.days.map((d, k) => (k === i ? { ...awayDay(trip, i, mine, d.pace), eat: from === i ? d.eat : undefined } : d)) };
  }
  let next = { ...trip, days: trip.days.map((d) => ({ ...d, stops: d.stops.filter((s) => s.id !== p.id) })) };
  const day = { ...next.days[i], manual: false, stops: [...next.days[i].stops, mine] };
  trim(day, trip.hotel, day.pace, weekdayOf(trip.date, i), trip.likes);
  next = { ...next, days: next.days.map((d, k) => (k === i ? day : d)) };
  if (next.days[i].stops.length < trip.days[i].stops.length) { // des visites n'ont plus trouvé leur place : d'autres, plus courtes ou plus proches, peut-être
    const gone = new Set(trip.days[i].stops.map((s) => s.id));
    fill(day, trip.hotel, day.pace, weekdayOf(trip.date, i), available(next).filter((s) => !gone.has(s.id)), trip.likes, trip.mix);
  }
  return from >= 0 && from !== i ? repaceDay(next, from, next.days[from].pace) : next;
}

/** Génère toutes les journées du séjour. */
export function planTrip(trip) {
  const { hotel, pace, likes, mix } = trip;
  const last = trip.nbDays - 1;
  const away = new Map(); // une excursion (billet souvent daté) garde son jour, s'il existe encore
  const before = (trip.days ?? []).flatMap((d, i) => d.stops.map((p) => ({ p, i, day: datedDay(trip, p, i) })));
  const seats = before.filter((x) => x.day >= 0 && !x.p.far); // billets datés : leur jour et leur heure ne bougent pas
  for (const { p, day } of before) if (p.far && day >= 0 && !away.has(day)) away.set(day, seatedAt(trip, p, day));
  for (const { p, i, day } of before) {
    if (!p.far || day >= 0) continue;
    const taken = (k) => away.has(k) || seats.some((x) => x.day === k);
    let k = Math.min(i, last);
    while (k > 0 && taken(k)) k--;
    if (!taken(k)) away.set(k, auto(p));
  }
  const seated = new Set(seats.filter((x) => !away.has(x.day)).map((x) => x.p.id));
  const kept = before.map((x) => x.p).filter((p) => p.pinned && !p.far && !seated.has(p.id)).map(auto); // jours redistribués : les heures fixées n'ont plus de sens
  const days = Array.from({ length: trip.nbDays }, (_, i) => ({ ...dayWindow(trip, i, pace), pace, stops: away.has(i) ? [] : seats.filter((x) => x.day === i).map((x) => seatedAt(trip, x.p, i)) }));
  const open = days.map((_, i) => i).filter((i) => !away.has(i));
  const caps = open.map((i) => Math.max(0, maxStops(days[i], pace) - days[i].stops.length));
  const slots = Math.max(0, caps.reduce((a, b) => a + b, 0) - kept.length);
  const free = available({ ...trip, days: [{ stops: kept }, ...days] }).filter((p) => !p.facade); // une façade ne prend pas la place d'une visite
  // Un séjour de quelques jours comprend une vraie flânerie dans les quartiers que le guide recommande.
  const hoods = free.filter((p) => p.cat === 'hood' && p.guide).sort((a, b) => b.links - a.links || meters(hotel, a) - meters(hotel, b))
    .slice(0, Math.max(0, Math.min(slots, (trip.nbDays >= 5 ? Math.max(2, Math.floor((trip.nbDays + 1) / 3)) : trip.nbDays >= 3 ? 1 : 0) - kept.filter((p) => p.cat === 'hood').length)));
  const nbGems = Math.round(slots * MIXES[mix].gems);
  const top = pick(free.filter((p) => !p.gem && !hoods.includes(p)), Math.max(0, slots - nbGems - hoods.length), (p) => classicScore(p, likes) / (1 + meters(hotel, p) / 30000), [...kept, ...hoods], trip.nbDays);
  top.unshift(...hoods);
  const anchors = [hotel, ...top, ...kept];
  const gems = pick(free.filter((p) => p.gem && !hoods.includes(p)), slots - top.length,
    (p) => gemScore(p, likes) / (1 + Math.min(...anchors.map((a) => meters(a, p))) / 1200), [...kept, ...top], trip.nbDays);
  const all = [...kept, ...top, ...gems];
  if (!open.length) return { ...trip, days: days.map((d, i) => awayDay(trip, i, away.get(i), pace)) };
  while (caps.reduce((a, b) => a + b, 0) < all.length) caps[caps.indexOf(Math.max(...caps))]++;
  const groups = cluster(all, caps, hotel);
  if (trip.date) { // échange des journées de même gabarit pour éviter les jours de fermeture
    for (let a = 0; a < groups.length; a++) {
      for (let b = a + 1; b < groups.length; b++) {
        if (caps[a] !== caps[b]) continue;
        const [wa, wb] = [weekdayOf(trip.date, open[a]), weekdayOf(trip.date, open[b])];
        if (closedCount(groups[b], wa) + closedCount(groups[a], wb) < closedCount(groups[a], wa) + closedCount(groups[b], wb)) {
          [groups[a], groups[b]] = [groups[b], groups[a]];
        }
      }
    }
  }
  open.forEach((i, k) => { days[i].stops = [...days[i].stops, ...groups[k]]; trim(days[i], hotel, pace, weekdayOf(trip.date, i), likes); });
  rescue(days, open, trip);
  regroup(days, open, trip);
  for (const [i, p] of away) days[i] = awayDay(trip, i, p, pace);
  const next = { ...trip, days };
  open.forEach((i) => fill(days[i], hotel, pace, weekdayOf(trip.date, i), available(next), likes, mix));
  regroup(days, open, trip);
  return next;
}

/* ---------- Heures choisies à la main ---------- */

/** Rend à une visite son heure automatique. */
export const auto = ({ at, ...p }) => p;

/** Arrivée la plus tôt possible pour la visite k, compte tenu de ce qui précède (ou de l'atterrissage). */
export function earliest(trip, i, k) {
  const day = trip.days[i];
  if (!k) return i === 0 && trip.firstStart != null ? round5(trip.firstStart + travel(trip.hotel, day.stops[0]).min) : 300;
  const stops = day.stops.map((p, n) => (n === k ? { ...p, at: 0 } : p));
  return schedule({ ...day, stops }, trip.hotel, day.pace, weekdayOf(trip.date, i)).items.find((x) => x.i === k).at;
}

/** Fixe l'heure d'arrivée d'une visite (null : automatique). La suite de la journée se décale, l'ordre ne bouge plus. */
export function setVisitTime(trip, i, k, at) {
  const day = trip.days[i];
  const seat = (p) => (p.booked ? { booked: { ...p.booked, at } } : {}); // un billet suit l'heure corrigée
  const stops = day.stops.map((p, n) => (n === k ? { ...(at == null ? auto(p) : { ...p, at, pinned: true }), ...seat(p) } : p));
  return { ...trip, days: trip.days.map((d, n) => (n === i ? { ...d, stops, manual: true } : d)) };
}

/* ---------- Excursions ---------- */

/** Trop loin pour être combiné à d'autres visites : au moins 50 min de trajet. */
export const isExcursion = (p, hotel) => travel(hotel, p).min >= 50;

/** Journée consacrée à une excursion : départ avancé (9 h au plus tôt) si le retour serait tardif. */
function awayDay(trip, i, p, pace) {
  const day = { ...dayWindow(trip, i, pace), pace, stops: [{ ...p, far: true, pinned: true }] };
  const early = Math.max(540, i === 0 && trip.firstStart != null ? trip.firstStart : 0);
  const { over } = schedule(day, trip.hotel, pace, weekdayOf(trip.date, i));
  return { ...day, start: Math.min(day.start, Math.max(early, Math.floor((day.start - over) / 15) * 15)) };
}

/** Consacre le jour i à l'excursion. Si elle était prévue un autre jour, les deux programmes s'échangent. */
export function putExcursion(trip, i, p) {
  const from = trip.days.findIndex((d) => d.stops.some((s) => s.id === p.id));
  const old = trip.days[i];
  const days = trip.days.map((d, k) => (k === i ? awayDay(trip, i, from >= 0 && from !== i ? auto(p) : p, d.pace) : d));
  if (from < 0 || from === i) return { ...trip, days };
  days[from] = { ...days[from], stops: old.stops.map(auto), manual: false, eat: undefined };
  return repaceDay({ ...trip, days }, from, days[from].pace);
}

/** Jour conseillé : le plus de temps disponible, le moins de choix personnels à sacrifier ; jamais un jour déjà pris. */
export function excursionDay(trip, p) {
  const cost = trip.days.map((d, i) => (d.stops.some((s) => s.far || s.booked) ? Infinity
    : schedule(awayDay(trip, i, p, d.pace), trip.hotel, d.pace, weekdayOf(trip.date, i)).over + d.stops.filter((s) => s.pinned).length * 60));
  const best = Math.min(...cost);
  return best === Infinity ? -1 : cost.indexOf(best);
}

// Wikipédia sous-estime les sorties de loisirs : peu de langues, mais des foules de visiteurs.
const FAR_W = { expo: 1.8, fun: 1.5, castle: 1.2, ruins: 1.15, park: 0.75 };
/** Incontournables autour de la ville, un seul par site (le château passe avant son parc). */
export function excursions(trip, limit = 12) {
  const planned = used(trip.days);
  const out = [];
  const rank = (p) => (Math.log2(1 + p.links) * (FAR_W[p.cat] ?? 0.9)) / (1 + meters(trip.hotel, p) / 200000);
  for (const p of [...(trip.far ?? [])].sort((a, b) => rank(b) - rank(a))) {
    if (!out.some((q) => meters(p, q) < (isExcursion(p, trip.hotel) ? 2000 : 800))) out.push(p);
  }
  const inPool = new Set(trip.pool.map((p) => p.id));
  return out.filter((p) => !planned.has(p.id) && !trip.banned.includes(p.id) && !inPool.has(p.id)).slice(0, limit);
}

/** Remplace les lieux connus de la ville par une liste plus à jour, puis refait le programme : choix faits à la main et billets restent. */
export function refresh(trip, pool) {
  const host = new Map(pool.flatMap((p) => (p.parts ?? []).map((id) => [id, p])));
  const by = new Map(pool.map((p) => [p.id, p]));
  const seen = new Set();
  const days = trip.days.map((d) => ({ ...d, stops: d.stops.flatMap((p) => {
    const q = p.booked ? by.get(p.id) : by.get(p.id) ?? host.get(p.id); // un billet garde son lieu exact
    const id = q?.id ?? p.id;
    if (seen.has(id)) return [];
    seen.add(id);
    if (!q) return [p];
    const { at, booked, pinned, mine, far } = p;
    return [Object.assign({ ...q }, ...Object.entries({ at, booked, pinned, mine, far }).filter(([, v]) => v !== undefined).map(([k, v]) => ({ [k]: v })))];
  }) }));
  return planTrip({ ...trip, days, pool });
}

/** Change le rythme d'une seule journée : allège ou étoffe sans toucher aux autres. */
export function repaceDay(trip, i, pace) {
  const far = trip.days[i].stops.find((p) => p.far);
  if (far) return { ...trip, days: trip.days.map((d, k) => (k === i ? { ...awayDay(trip, i, far, pace), eat: d.eat } : d)) };
  const day = { ...trip.days[i], ...dayWindow(trip, i, pace), pace, stops: [...trip.days[i].stops] };
  const min = i === 0 && trip.firstStart != null ? trip.firstStart : 0;
  if (day.stops[0]?.at != null && day.stops[0].at - travel(trip.hotel, day.stops[0]).min < min) day.stops[0] = auto(day.stops[0]); // vol décalé
  const wd = weekdayOf(trip.date, i);
  trim(day, trip.hotel, pace, wd, trip.likes);
  const days = trip.days.map((d, k) => (k === i ? day : d));
  fill(day, trip.hotel, pace, wd, available({ ...trip, days }), trip.likes, trip.mix);
  return { ...trip, days };
}

/** Nouveaux horaires de vol, mêmes dates : le premier et le dernier jour s'ajustent, et les visites marquantes qui en tombent rejoignent un autre jour. */
export function refly(trip) {
  let next = trip;
  for (const i of new Set([0, trip.nbDays - 1])) next = repaceDay(next, i, next.days[i].pace);
  const left = used(next.days);
  const lost = trip.days.flatMap((d) => d.stops).filter((p) => !left.has(p.id) && !p.far);
  if (!lost.length) return { trip: next, lost: [] };
  const days = next.days.map((d) => ({ ...d }));
  const pool = [...next.pool.filter((p) => !lost.some((q) => q.id === p.id)), ...lost.map(auto)];
  rescue(days, days.map((_, i) => i).filter((i) => !days[i].stops.some((p) => p.far)), { ...next, pool }, new Set(lost.map((p) => p.id)));
  const all = trip.days.flatMap((d) => d.stops).filter((p) => !p.far).sort((a, b) => b.links - a.links);
  const missing = (list) => { const now = used(list); return all.filter((p) => !now.has(p.id)); };
  const stars = new Set(all.filter((p) => !p.gem).slice(0, trip.nbDays).map((p) => p.id));
  const starsOut = (list) => missing(list).filter((p) => stars.has(p.id)).length;
  // Un géant n'a plus trouvé sa place : on répartit tout à nouveau, sauf si des heures ou un ordre ont été choisis à la main.
  if (starsOut(days) && !trip.days.some((d) => d.manual || d.stops.some((p) => p.at != null && !p.booked))) {
    const again = planTrip(trip);
    if (starsOut(again.days) < starsOut(days)) return { trip: again, lost: missing(again.days) };
  }
  return { trip: { ...next, days }, lost: missing(days) };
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
  const wd = weekdayOf(trip.date, i);
  return available(trip).filter((p) => (!gemsOnly || p.gem) && !(near && shutOn(p, wd))) // un remplaçant doit être ouvert ce jour-là
    .map((p) => { const m = Math.min(...refs.map((r) => meters(r, p))); return { p, m, s: score(p, trip.likes) / (1 + m / 900) }; })
    .sort((a, b) => b.s - a.s).slice(0, limit);
}

/* ---------- Étendue de la ville ---------- */

/** Site à part entière : sert de repère pour noter une ville. Ni un pont, ni un quartier, ni un lieu ajouté à la main. */
const isSight = (p) => !['bridge', 'hood', 'custom'].includes(p.cat);

export const CORE = 5500;
export const WIDE = 10500; // au-delà, le trajet approche l'heure : c'est une excursion

/**
 * Lieux de la ville, quelle que soit sa taille : tout jusqu'à 5 km du centre ; de 5 à 10 km, les plus connus et tout ce qui se trouve
 * à moins d'un quart d'heure à pied d'eux ou du logement. New York s'étend ainsi jusqu'à Central Park et aux petits musées voisins,
 * alors que Séville n'est pas noyée sous sa banlieue.
 */
export function inCity(pool, center, home = null) {
  const near = pool.filter((p) => meters(center, p) <= WIDE);
  const top = near.filter(isSight).map((p) => p.links).sort((a, b) => b - a);
  const limit = Math.max(12, (top[2] ?? 0) * 0.2);
  const hubs = near.filter((p) => p.links >= limit && isSight(p) && meters(center, p) > CORE - 900);
  return near.filter((p) => p.links >= limit || meters(center, p) <= CORE || hubs.some((h) => meters(h, p) <= 900) || (home && meters(home, p) <= 1500));
}

/* ---------- Durée conseillée ---------- */

/**
 * Jours pleins conseillés pour chaque rythme : on simule des séjours de plus en plus longs, jusqu'à voir environ 70 % des lieux majeurs
 * (pondérés par leur notoriété). Au-delà, chaque jour ajouté apporte de moins en moins. Moyenne de cinq seuils voisins : un lieu en plus
 * ou en moins dans les données ne doit pas changer le conseil d'un jour.
 */
export function idealDays(hotel, pool) {
  const known = inCity(pool, hotel).filter((p) => isSight(p) && !p.far).sort((a, b) => b.links - a.links);
  if (known.length < 5) return null; // trop peu de repères pour un conseil honnête
  const limit = Math.max(10, known[2].links * 0.3);
  const major = known.slice(0, Math.min(24, Math.max(5, known.filter((p) => p.links >= limit).length))).map((p) => ({ ...p, gem: false }));
  const weight = (list) => list.reduce((s, p) => s + 1 + p.links, 0);
  return Object.fromEntries(Object.keys(PACES).map((pace) => {
    const seen = [0]; // part des lieux majeurs vue en n jours
    while (seen.length < 11 && seen.at(-1) < 0.8) {
      const t = planTrip({ hotel, date: null, nbDays: seen.length, pace, mix: 'classic', likes: [], banned: [], days: [], pool: major });
      seen.push(Math.max(seen.at(-1), weight(t.days.flatMap((d) => d.stops)) / weight(major)));
    }
    const reach = (goal) => { // nombre de jours, fraction comprise, pour atteindre cette part
      const n = seen.findIndex((x) => x >= goal);
      return n < 0 ? seen.length - 1 : n - 1 + (goal - seen[n - 1]) / (seen[n] - seen[n - 1]);
    };
    // + une bonne demi-journée pour se perdre dans les rues : un séjour n'est pas une liste à cocher
    const less = pace === 'chill' ? 0.1 : 0; // en rythme tranquille, on accepte d'en voir un peu moins
    const mean = [0.6, 0.65, 0.7, 0.75, 0.8].reduce((s, g) => s + reach(g - less), 0) / 5;
    const least = pace === 'chill' ? (known.length >= 60 ? 3 : 2) : pace === 'normal' && known.length >= 20 ? 2 : 1;
    return [pace, Math.max(Math.round(mean + 0.75), least)];
  }));
}

/** Jours réellement disponibles : l'arrivée et le départ comptent au prorata du temps laissé par les vols. */
export function fullDays(trip, pace) {
  const P = PACES[pace];
  const sum = Array.from({ length: trip.nbDays }, (_, i) => dayWindow(trip, i, pace)).reduce((s, d) => s + Math.max(0, d.end - d.start) / (P.end - P.start), 0);
  return Math.round(sum * 2) / 2;
}

/* ---------- Emplacement du logement ---------- */

/** Les 15 lieux majeurs de la ville : même règle partout, pour des notes comparables. */
export function topSights(pool, center = null) {
  return (center ? inCity(pool, center) : pool).filter(isSight)
    .sort((a, b) => b.links - a.links).slice(0, 15);
}

const walkMin = (a, b) => (meters(a, b) * 1.3) / 75;

/** Temps de marche moyen vers ces lieux ; les plus connus pèsent davantage, chacun est plafonné à 1 h. */
function meanWalk(spot, sights) {
  let sum = 0;
  let total = 0;
  for (const p of sights) {
    const w = Math.log2(2 + p.links);
    sum += w * Math.min(60, walkMin(spot, p));
    total += w;
  }
  return sum / total;
}

/** Échelle fixe, identique dans toutes les villes : 10 min de marche en moyenne = 10, 1 h = 0. */
const walkNote = (min) => Math.round(Math.min(10, Math.max(0, 10 - (min - 10) / 5)));

/** Emplacement d'un logement, à pied. `max` : meilleure note possible dans cette ville, au pied du lieu `best`. */
export function rateLodging(spot, pool, center = null) {
  const sights = topSights(pool, center);
  if (sights.length < 5) return null; // trop peu de repères pour une note honnête
  const best = sights.map((p) => ({ p, m: meanWalk(p, sights) })).reduce((a, b) => (b.m < a.m ? b : a));
  const mean = meanWalk(spot, sights);
  const note = walkNote(mean);
  const far = sights.filter((p) => walkMin(spot, p) > 30).length;
  return {
    note, max: Math.max(note, walkNote(best.m)), mean: Math.round(mean), total: sights.length,
    near: sights.filter((p) => walkMin(spot, p) <= 20).length, far,
    verdict: note >= 8 ? 'Tout près des visites' : note >= 6 ? 'Bien placé à pied' : note >= 4 ? 'De bonnes marches à prévoir' : 'Loin des visites à pied',
    need: far <= sights.length * 0.15 ? 'none' : far <= sights.length * 0.5 ? 'some' : 'lots',
    best: best.p,
  };
}

/** Trajets en transports du programme si l'on dort à `hotel` (hors aéroport), par personne. */
export function transitRides(trip, hotel) {
  return trip.days.reduce((n, d, i) => {
    if (d.stops.some((p) => p.far)) return n; // une excursion se paie quel que soit le logement
    const wd = weekdayOf(trip.date, i);
    const s = schedule({ ...d, stops: orderStops(hotel, d.stops, wd, d, d.pace) }, hotel, d.pace, wd);
    return n + s.items.filter((x) => x.type === 'stop' && x.leg.mode === 'transit').length + (s.back.mode === 'transit' ? 1 : 0);
  }, 0);
}
