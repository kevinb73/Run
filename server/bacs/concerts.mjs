// Concerts à venir en France des artistes suivis, d'après l'API officielle de Ticketmaster (clé gratuite TICKETMASTER_KEY).
//   node server/bacs/concerts.mjs <dossier de données>      → concerts.json, lu par l'app
// On lit tous les concerts de France par tranches de dates, puis on garde ceux où joue un artiste suivi par le robot.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { norm } from './regles.mjs';

const API = process.env.TICKETMASTER_API ?? 'https://app.ticketmaster.com';
const SCENE = /hip-?hop|rap|urban|latin|reggaeton|r&b|reggae/i, AUTRE = /rock|metal|classical|jazz|country|folk|blues|theat|opera|children|religious|chanson/i;
const ANNEXE = /parking|\bvip\b|hospitalit|package|\bpack\b|navette|upgrade|camping/i;

/** L'artiste suivi qui correspond à un nom à l'affiche, ou null. Un nom court ou peu connu doit être confirmé par le genre. */
export function match(attraction, byName) {
  const a = byName.get(norm(attraction.name));
  if (!a) return null;
  const g = (attraction.classifications ?? []).flatMap((c) => [c.genre?.name, c.subGenre?.name]).filter((x) => x && x !== 'Undefined').join(' ');
  if (SCENE.test(g)) return a;
  if (AUTRE.test(g)) return null;
  return a.g >= 50000 && norm(a.n).length > 4 ? a : null;
}

export function toConcert(e, byName, now) {
  const d = e.dates?.start?.localDate, code = e.dates?.status?.code;
  if (!d || d < now.slice(0, 10) || /cancell?ed/.test(code) || ANNEXE.test(e.name) || !/^https:\/\//.test(e.url ?? '')) return null;
  const bill = e._embedded?.attractions ?? [], who = bill.map((x) => match(x, byName)).filter(Boolean);
  if (!who.length) return null;
  const v = e._embedded?.venues?.[0] ?? {}, open = e.sales?.public?.startDateTime;
  // Un artiste en première partie d'une tête d'affiche étrangère, ou un festival : le nom de l'événement passe devant.
  const fest = bill.length >= 4 || /festival/i.test(e.name);
  return {
    id: e.id, d, h: e.dates.start.localTime?.slice(0, 5), a: [...new Set(who.map((x) => x.id))], an: [...new Set(who.map((x) => x.n))],
    c: [...new Set(who.map((x) => x.c))], t: fest || !who.some((x) => norm(x.n) === norm(bill[0].name)) ? e.name : undefined,
    s: v.name ?? '', v: ville(v.city?.name), u: e.url,
    e: code === 'postponed' ? 'reporte' : open && open > now ? 'bientot' : code === 'offsale' ? 'ferme' : undefined, o: open && open > now ? open.slice(0, 10) : undefined,
  };
}
/** « PARIS 19 », « Paris Cedex 12 » → « Paris ». */
export const ville = (s) => (s ?? '').replace(/\s+(cedex.*|\d+.*)$/i, '').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, p, l) => p + l.toUpperCase()).trim();

/** Une date vendue sous plusieurs fiches (fosse, carré or…) n'apparaît qu'une fois. */
export function uniques(list) {
  const m = new Map();
  for (const c of list) { const k = `${c.d}|${c.a[0]}|${c.v}`; const o = m.get(k); if (!o || (o.e && !c.e)) m.set(k, c); }
  return [...m.values()].sort((x, y) => x.d.localeCompare(y.d) || (x.h ?? '').localeCompare(y.h ?? ''));
}

async function get(q, key) {
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, process.env.TICKETMASTER_API ? 0 : 260)); // 5 requêtes par seconde au plus
    const res = await fetch(`${API}/discovery/v2/events.json?${new URLSearchParams({ ...q, apikey: key })}`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (res?.ok) return res.json();
    if (res?.status === 401) throw new Error('clé Ticketmaster refusée');
    await new Promise((r) => setTimeout(r, process.env.TICKETMASTER_API ? 0 : 2000 * (i + 1)));
  }
  throw new Error('Ticketmaster ne répond pas');
}

async function main(dir) {
  const key = process.env.TICKETMASTER_KEY;
  if (!key) return console.log('Concerts : pas de clé TICKETMASTER_KEY, étape ignorée.');
  const A = JSON.parse(await readFile(join(dir, 'robot.json'), 'utf8')).artistes, byName = new Map();
  for (const [id, a] of Object.entries(A)) { const k = norm(a.n), o = byName.get(k); if (!o || a.g > o.g) byName.set(k, { id: Number(id), n: a.n, g: a.g, c: a.c }); }
  const now = new Date().toISOString(), z = (t) => new Date(t).toISOString().slice(0, 19) + 'Z', out = [];
  let read = 0;
  // L'API ne sert que les 1 000 premiers résultats : une tranche trop pleine est coupée en deux.
  const slices = Array.from({ length: 26 }, (_, i) => [Date.now() + i * 14 * 864e5, Date.now() + (i + 1) * 14 * 864e5]);
  while (slices.length) {
    const [from, to] = slices.shift();
    for (let page = 0, pages = 1; page < pages; page++) {
      const j = await get({ countryCode: 'FR', classificationName: 'music', startDateTime: z(from), endDateTime: z(to), size: 200, page, locale: '*' }, key);
      if (page === 0 && j.page.totalElements > 1000 && to - from > 864e5) { slices.push([from, (from + to) / 2], [(from + to) / 2, to]); break; }
      pages = Math.min(5, j.page.totalPages);
      for (const e of j._embedded?.events ?? []) { read++; const c = toConcert(e, byName, now); if (c) out.push(c); }
    }
  }
  if (!read) throw new Error('aucun concert lu : fichier inchangé');
  const concerts = uniques(out), artistes = {};
  for (const c of concerts) for (const id of c.a) artistes[id] ??= { n: A[id].n, p: A[id].p };
  await writeFile(join(dir, 'concerts.json'), JSON.stringify({ maj: now, artistes, concerts }));
  console.log(`Concerts : ${read} lus en France, ${concerts.length} gardés (rap ${concerts.filter((c) => c.c.includes('rap')).length}, reggaeton ${concerts.filter((c) => c.c.includes('reggaeton')).length})`);
  console.log(concerts.slice(0, 60).map((c) => `${c.d} ${c.an.join(', ')} | ${c.t ?? ''} | ${c.s}, ${c.v} | ${c.e ?? ''} | ${new URL(c.u).host}`).join('\n'));
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv[2]).catch((e) => { console.error('Concerts :', e.message); process.exit(1); });
