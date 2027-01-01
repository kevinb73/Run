// Voyages partagés : chiffrés sur le téléphone, déposés dans une boîte aux lettres qui ne peut pas les lire, et fusionnés jour par jour.
// Tout part d'un secret contenu dans le lien : il donne l'adresse de la boîte, le droit d'y écrire et la clé de lecture.
import { orderStops, weekdayOf } from './engine.js';
import { slim, cleanTrip, enrichTrip, packText, unpackText, toB64, fromB64 } from './share.js';

const BOX = 'https://rjoksthwcbdnsmxgmosr.supabase.co/functions/v1/flane';
export const isSecret = (s) => typeof s === 'string' && /^[\w-]{43}$/.test(s);
export const newSecret = () => toB64(crypto.getRandomValues(new Uint8Array(32)));

const kept = new Map();
async function keysOf(secret) {
  if (!kept.has(secret)) {
    const part = async (use) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`flane|${use}|${secret}`)));
    const [id, auth, key] = await Promise.all(['id', 'auth', 'key'].map(part));
    kept.set(secret, { id: toB64(id.slice(0, 16)), auth: toB64(auth), key: await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt']) });
  }
  return kept.get(secret);
}
async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await packText(JSON.stringify(obj))));
  const all = new Uint8Array(12 + body.length);
  all.set(iv); all.set(body, 12);
  return toB64(all);
}
async function unseal(key, data) {
  const all = fromB64(data);
  return JSON.parse(await unpackText(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12)))));
}

async function post(body) {
  const res = await fetch(BOX, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`partage ${res.status}`);
  return res.json();
}

/** Un échange avec la boîte : { s: 'ok' | 'same' | 'conflict' | 'none' | 'stopped' | 'limit', rev, trip }. */
export async function ask(op, secret, rev = 0, trip = null, send = post) {
  const { id, auth, key } = await keysOf(secret);
  const r = await send({ op, id, auth, rev, ...(trip ? { data: await seal(key, trip) } : {}) });
  if (!['ok', 'same', 'conflict', 'none', 'stopped', 'limit'].includes(r?.s)) throw new Error('partage');
  if (!r.data) return { s: r.s, rev: r.rev };
  const clean = cleanTrip(await unseal(key, r.data));
  if (!clean) throw new Error('voyage');
  return { s: r.s, rev: r.rev, trip: shared(clean) };
}

/** Partie du voyage que l'on partage, toujours sous la même forme. L'identifiant reste propre à chaque téléphone. */
export function shared(t) {
  const { id, ...rest } = slim(cleanTrip(slim(t)));
  return JSON.parse(JSON.stringify(rest));
}

// Les horaires se complètent tout seuls d'un téléphone à l'autre : ce n'est pas une modification.
const same = (a, b) => JSON.stringify(a, (k, v) => (k === 'hours' ? undefined : v)) === JSON.stringify(b, (k, v) => (k === 'hours' ? undefined : v));
export const sameTrip = same;
const FIELDS = ['hotel', 'city', 'poolCenter', 'date', 'land', 'leave', 'transfer', 'pace', 'mix', 'likes', 'radius'];
const frame = (t) => [t.date, t.days.length];

/**
 * Fusion à trois : `base` est la dernière version commune. Jour modifié d'un seul côté : ce côté gagne. Des deux côtés : le mien, qui arrive en dernier,
 * et le jour est signalé. Un billet ajouté par l'autre, ou une visite que personne n'a retirée, ne disparaît jamais.
 * Rend { trip, days, all } : jours en conflit, ou séjour entier si les dates ont changé en même temps.
 */
export function merge(base, mine, theirs) {
  if (same(mine, theirs) || same(theirs, base)) return { trip: mine, days: [], all: false };
  if (same(mine, base)) return { trip: theirs, days: [], all: false };
  const [cutMine, cutTheirs] = [!same(frame(mine), frame(base)), !same(frame(theirs), frame(base))];
  if (cutMine || cutTheirs) return { trip: cutMine ? mine : theirs, days: [], all: true };
  const trip = { ...mine };
  for (const f of FIELDS) if (same(mine[f], base[f])) trip[f] = theirs[f];
  const clash = [];
  const repaired = new Set();
  const mineDay = [];
  trip.days = base.days.map((d, i) => {
    const [m, t] = [mine.days[i], theirs.days[i]];
    mineDay[i] = !same(m, d);
    if (!mineDay[i]) return { ...t, stops: [...t.stops] };
    if (!same(t, d) && !same(m, t)) clash.push(i);
    return { ...m, stops: [...m.stops] };
  });
  const find = (t, id) => { for (const [i, d] of t.days.entries()) { const p = d.stops.find((s) => s.id === id); if (p) return { i, p }; } return null; };
  const drop = (id, not) => trip.days.forEach((d, i) => { if (i !== not && d.stops.some((s) => s.id === id)) { d.stops = d.stops.filter((s) => s.id !== id); repaired.add(i); } });
  const put = ({ i, p }) => { trip.days[i].stops = [...trip.days[i].stops.filter((s) => s.id !== p.id), p]; repaired.add(i); };
  // Une visite déplacée des deux côtés : une seule place, celle du billet s'il y en a un, sinon la mienne.
  for (const id of new Set(trip.days.flatMap((d) => d.stops.map((s) => s.id)))) {
    const at = trip.days.flatMap((d, i) => (d.stops.some((s) => s.id === id) ? [i] : []));
    if (at.length < 2) continue;
    drop(id, at.find((i) => trip.days[i].stops.find((s) => s.id === id).booked) ?? at.find((i) => mineDay[i]) ?? at[0]);
  }
  for (const d of theirs.days) for (const p of d.stops) { // billet pris par l'autre pendant que je touchais au même jour
    const was = find(base, p.id)?.p.booked;
    if (!p.booked || same(p.booked, was) || !same(find(mine, p.id)?.p.booked, was)) continue;
    const now = find(trip, p.id);
    if (now && same(now.p.booked, p.booked)) continue;
    drop(p.id, -1);
    put(find(theirs, p.id));
  }
  for (const d of base.days) for (const { id } of d.stops) if (find(mine, id) && find(theirs, id) && !find(trip, id)) put(find(theirs, id));
  for (const i of repaired) {
    const d = trip.days[i];
    d.manual = undefined;
    d.stops = orderStops(trip.hotel, d.stops, weekdayOf(trip.date, i), { ...d, manual: false }, d.pace);
  }
  return { trip: shared(trip), days: clash, all: false };
}

/** Pose la version partagée sur le voyage de ce téléphone, sans perdre ce qui lui est propre (photos, lieux de la ville, météo…). */
export function adopt(local, part) {
  const t = cleanTrip({ ...part, id: local.id });
  const known = new Map([...(local.pool ?? []), ...(local.far ?? []), ...local.days.flatMap((d) => d.stops)].map((p) => [p.id, p]));
  const { pool, far, food, stations, weather, sites, addr, checked, guided, readOn, budget, tested, banned, light, sync } = local;
  const next = { ...t, tested, banned: banned.filter((id) => !t.days.some((d) => d.stops.some((p) => p.id === id))), sync };
  delete next.light;
  Object.entries({ far, food, stations, weather, sites, addr, checked, guided, readOn, budget, light }).forEach(([k, v]) => { if (v !== undefined) next[k] = v; });
  return { ...next, days: enrichTrip(t, [...known.values()]).days, pool };
}

/** Annule une modification sans annuler celles que l'autre a faites entre-temps. */
export function undoEdit(before, after, now) {
  if (!now.sync) return before;
  if (same(shared(now), shared(after))) return { ...before, sync: now.sync };
  return adopt(now, merge(shared(after), shared(before), shared(now)).trip);
}

/**
 * Met un voyage à jour dans les deux sens. `read()` rend le voyage actuel (ou null), `write(voyage)` l'enregistre ; `ready()` dit si l'écran peut changer.
 * Rend { s: 'ok' | 'wait' | 'stopped', changed, days, all }.
 */
export async function syncTrip(read, write, ready = () => true, send = post) {
  const out = { s: 'ok', changed: false, days: [], all: false };
  for (let n = 0; n < 6; n++) {
    const t = read();
    if (!t?.sync) return out;
    const { s: secret, rev = 0, base } = t.sync;
    const mine = shared(t);
    const dirty = base && !same(mine, base);
    const r = await ask(dirty ? 'put' : 'get', secret, rev, dirty ? mine : null, send);
    if (r.s === 'stopped' || r.s === 'none') return { ...out, s: 'stopped' };
    if (r.s === 'limit') throw new Error('limite');
    if (r.s === 'same') return out;
    const now = read();
    if (!now?.sync || now.sync.s !== secret) return out;
    if (dirty && r.s === 'ok') { write({ ...now, sync: { s: secret, rev: r.rev, base: mine } }); if (same(shared(now), mine)) return out; continue; }
    if (!ready()) return { ...out, s: 'wait' };
    const here = shared(now); // relu : une modification a pu arriver pendant l'échange
    const m = base ? merge(base, here, r.trip) : { trip: r.trip, days: [], all: false };
    out.days = [...new Set([...out.days, ...m.days])];
    out.all ||= m.all;
    out.changed ||= !same(m.trip, here);
    write({ ...(same(m.trip, here) ? now : adopt(now, m.trip)), sync: { s: secret, rev: r.rev, base: r.trip } });
  }
  return out;
}
