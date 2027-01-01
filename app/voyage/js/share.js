// Partage et sauvegarde : un voyage tient dans un lien, tous les voyages tiennent dans un fichier. Aucun serveur.
// Ce qui arrive de l'extérieur n'est jamais cru sur parole : chaque champ est recopié et vérifié, le reste est jeté.
import { CATS, PACES, MIXES, LIKES, countDays, flightWindow, markGems } from './engine.js';

const MAX = 8e6; // caractères acceptés après décompression
const MAX_DAYS = 21;

const text = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : '');
const num = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);
const url = (v) => { const s = text(v, 1000); return /^https?:\/\//i.test(s) ? s : ''; };
const isDate = (v) => typeof v === 'string' && /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const listOf = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
const some = (l) => (l.length ? l : null);
const opt = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== false && v !== ''));

function cleanSpot(s) {
  const [lat, lon] = [num(s?.lat, -90, 90), num(s?.lon, -180, 180)];
  if (lat == null || lon == null) return null;
  return { lat, lon, name: text(s.name), detail: text(s.detail, 300), city: text(s.city), cc: /^[a-z]{2}$/.test(s.cc) ? s.cc : '', ...(s.area === true ? { area: true } : {}) };
}

function cleanPlace(p) {
  const [lat, lon] = [num(p?.lat, -90, 90), num(p?.lon, -180, 180)];
  if (lat == null || lon == null || !text(p.id) || !text(p.name) || !Object.hasOwn(CATS, p.cat)) return null;
  const at = num(p.at, 0, 1439);
  return {
    id: text(p.id, 60), name: text(p.name), lat, lon, cat: p.cat, dur: num(p.dur, 5, 720) ?? CATS[p.cat].dur, links: num(p.links, 0, 1000) ?? 0, gem: p.gem === true,
    desc: text(p.desc, 400), ...opt({ guide: num(p.guide, 0, 2), facade: p.facade === true, look: p.look === true, star: p.star === true, soft: p.soft === true, local: text(p.local), off: some(listOf(p.off, 7).filter((d) => Number.isInteger(d) && d >= 0 && d < 7)), with: some(listOf(p.with, 4).map((x) => text(x)).filter(Boolean)), parts: some(listOf(p.parts, 60).filter((x) => /^Q\d+$/.test(x))) }), hours: text(p.hours, 400), img: url(p.img), web: url(p.web), wiki: url(p.wiki), fee: ['Gratuit', 'Payant'].includes(p.fee) ? p.fee : '',
    ...opt({ mine: num(p.mine, 5, 720), pinned: p.pinned === true, far: p.far === true }), ...(at == null ? {} : { at }),
    ...(p.booked && typeof p.booked === 'object' ? { booked: { date: isDate(p.booked.date) ? p.booked.date : '', at: num(p.booked.at, 0, 1439) } } : {}),
  };
}
const places = (v, n) => listOf(v, n).map(cleanPlace).filter(Boolean);

const KINDS = ['restaurant', 'cafe', 'bar', 'pub', 'ice_cream', 'bakery', 'pastry'];
function cleanEat(eat) {
  const out = {};
  for (const type of ['lunch', 'snack']) {
    const p = eat?.[type]?.p;
    const [lat, lon] = [num(p?.lat, -90, 90), num(p?.lon, -180, 180)];
    if (lat == null || lon == null || !text(p.name) || !KINDS.includes(p.kind)) continue;
    out[type] = { key: text(eat[type].key, 60), p: { id: text(p.id, 60), name: text(p.name), lat, lon, kind: p.kind, cuisine: text(p.cuisine), hours: text(p.hours, 400), terrace: p.terrace === true, food: p.food === true, filled: num(p.filled, 0, 3) ?? 0, m: num(p.m, 0, 5000) ?? 0, open: p.open === true, local: p.local === true, quiet: p.quiet === true } };
  }
  return Object.keys(out).length ? out : undefined;
}

/** Voyage reçu → voyage sûr et complet, ou null s'il est inutilisable. */
export function cleanTrip(t, own = false) {
  const hotel = cleanSpot(t?.hotel);
  const raw = Array.isArray(t?.days) ? t.days : [];
  if (!hotel || !hotel.city || !raw.length || raw.length > MAX_DAYS) return null;
  const pace = Object.hasOwn(PACES, t.pace) ? t.pace : 'chill';
  const seen = new Set();
  const days = raw.map((d) => {
    const own = Object.hasOwn(PACES, d?.pace) ? d.pace : pace;
    return {
      start: num(d?.start, 0, 2880) ?? PACES[own].start, end: num(d?.end, -1440, 2880) ?? PACES[own].end, pace: own, ...(d?.manual === true ? { manual: true } : {}), eat: cleanEat(d?.eat),
      stops: places(d?.stops, 20).filter((p) => !seen.has(p.id) && seen.add(p.id)),
    };
  });
  const flights = { land: num(t.land, 0, 1439), leave: num(t.leave, 0, 1439), transfer: num(t.transfer, 0, 300) ?? 45 };
  const center = cleanSpot(t.poolCenter);
  const known = places(t.pool, 500);
  const pool = known.length ? known : markGems(days.flatMap((d) => d.stops).map(({ at, booked, pinned, mine, far, ...p }) => p));
  const id = typeof t.id === 'string' && /^[a-z0-9]{6,20}$/.test(t.id) && !/^voyages$/.test(t.id) ? t.id : Date.now().toString(36);
  return {
    id, hotel, city: t.city ? cleanSpot(t.city) : null, tested: listOf(t.tested, 30).map(cleanSpot).filter(Boolean), date: isDate(t.date) ? t.date : null, nbDays: days.length, ...flights, ...flightWindow(flights, hotel),
    pace, mix: Object.hasOwn(MIXES, t.mix) ? t.mix : 'mix', likes: listOf(t.likes, 10).filter((k) => typeof k === 'string' && Object.hasOwn(LIKES, k)), radius: [2500, 5000, 10000].includes(t.radius) ? t.radius : 5000,
    banned: listOf(t.banned, 500).filter((x) => typeof x === 'string').map((x) => x.slice(0, 60)), days, pool, poolCenter: center ? { lat: center.lat, lon: center.lon } : { lat: hotel.lat, lon: hotel.lon },
    ...(t.budget && typeof t.budget === 'object' ? { budget: { level: text(t.budget.level, 10), people: num(t.budget.people, 1, 12) ?? 1, breakfast: t.budget.breakfast !== false, visits: t.budget.visits !== false } } : {}),
    ...(Array.isArray(t.far) ? { far: places(t.far, 100) } : {}), ...(t.light === true || !known.length ? { light: true } : {}),
    ...(own && /^[\w-]{43}$/.test(t.sync?.s ?? '') ? { sync: { s: t.sync.s } } : {}), // seulement depuis sa propre sauvegarde
  };
}

/** L'essentiel pour un lien court : le programme, sans la liste des autres lieux de la ville, retrouvée à l'arrivée. */
export function slim(t) {
  const r = (v) => Math.round(v * 1e5) / 1e5;
  const spot = (s) => s && opt({ lat: r(s.lat), lon: r(s.lon), name: s.name, detail: s.detail, city: s.city, cc: s.cc, area: s.area });
  const stop = (p) => ({ ...opt({ id: p.id, name: p.name, lat: r(p.lat), lon: r(p.lon), cat: p.cat, dur: p.dur, links: p.links, gem: p.gem, mine: p.mine, pinned: p.pinned, far: p.far, hours: p.hours, booked: p.booked }), ...(p.at == null ? {} : { at: p.at }) });
  return { id: t.id, hotel: spot(t.hotel), city: spot(t.city), poolCenter: t.poolCenter, date: t.date, land: t.land, leave: t.leave, transfer: t.transfer, pace: t.pace, mix: t.mix, likes: t.likes, radius: t.radius,
    days: t.days.map((d) => ({ start: d.start, end: d.end, pace: d.pace, manual: d.manual, eat: d.eat, stops: d.stops.map(stop) })) };
}

async function pump(bytes, through) {
  const out = [];
  let size = 0;
  const reader = new Blob([bytes]).stream().pipeThrough(through).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX) { reader.cancel().catch(() => {}); throw new Error('trop gros'); }
    out.push(value);
  }
  return new Uint8Array(await new Blob(out).arrayBuffer());
}
export const toB64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const fromB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Texte compressé, précédé d'un octet qui dit comment le relire. */
export async function packText(str) {
  const raw = new TextEncoder().encode(str);
  const zip = typeof CompressionStream !== 'undefined';
  const body = zip ? await pump(raw, new CompressionStream('deflate-raw')) : raw;
  const all = new Uint8Array(1 + body.length);
  all[0] = zip ? 1 : 0; all.set(body, 1);
  return all;
}
export const unpackText = async (all) => new TextDecoder().decode(all[0] === 1 ? await pump(all.slice(1), new DecompressionStream('deflate-raw')) : all.slice(1));

/** Voyage → texte pour l'adresse d'un lien. Première lettre : z compressé, j brut (vieux navigateurs). */
export async function encodeTrip(t) {
  const bytes = new TextEncoder().encode(JSON.stringify(slim(t)));
  if (typeof CompressionStream === 'undefined') return `j${toB64(bytes)}`;
  return `z${toB64(await pump(bytes, new CompressionStream('deflate-raw')))}`;
}

/** Texte d'un lien → voyage vérifié. Lève une erreur si le lien est coupé ou abîmé. */
export async function decodeTrip(code) {
  if (!/^[zj][\w-]+$/.test(code) || code.length > 400000) throw new Error('lien');
  let bytes = fromB64(code.slice(1));
  if (code[0] === 'z') bytes = await pump(bytes, new DecompressionStream('deflate-raw'));
  const t = cleanTrip(JSON.parse(new TextDecoder().decode(bytes)));
  if (!t) throw new Error('voyage');
  return t;
}

/** Partie utile d'un lien collé, même entouré du texte d'un message. */
export const codeIn = (s) => /#\/partage\/([zj][\w-]+)/.exec(s || '')?.[1] ?? '';

/** Secret d'un voyage synchronisé dans un lien collé. */
export const secretIn = (s) => /#\/suivre\/([\w-]{43})(?![\w-])/.exec(s || '')?.[1] ?? '';

/** Sauvegarde complète. Les adresses de restaurants, volumineuses, se rechargent toutes seules. */
export const backup = (trips) => JSON.stringify({ app: 'flane', v: 1, trips: trips.map(({ food, stations, weather, ...t }) => t) });

export function readBackup(str) {
  const d = JSON.parse(str);
  if (d?.app !== 'flane' || !Array.isArray(d.trips)) throw new Error('fichier');
  const ids = new Set();
  return d.trips.slice(0, 200).map((t) => cleanTrip(t, true)).filter((t) => t && !ids.has(t.id) && ids.add(t.id));
}

/** Complète un voyage reçu par lien avec les lieux retrouvés : photos, textes et horaires reviennent, le programme ne bouge pas. */
export function enrichTrip(t, pool) {
  const by = new Map(pool.map((p) => [p.id, p]));
  const full = (p) => { const q = by.get(p.id); return q ? { ...p, img: p.img || q.img || '', desc: p.desc || q.desc || '', wiki: p.wiki || q.wiki || '', web: p.web || q.web || '', fee: p.fee || q.fee || '', hours: p.hours || q.hours || '' } : p; };
  const { light, ...rest } = t;
  const extra = t.days.flatMap((d) => d.stops).filter((p) => !by.has(p.id) && !p.far && p.cat !== 'custom').map(({ at, booked, pinned, mine, ...p }) => p);
  return { ...rest, pool: [...pool, ...extra], days: t.days.map((d) => ({ ...d, stops: d.stops.map(full) })) };
}
