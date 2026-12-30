// Robot de Bacs : interroge l'API publique de Deezer (sans clé) et tient la base des sorties à jour.
//   node server/bacs/scan.mjs <dossier de données> [--mois 12] [--decouverte 60]
// Dossier : sorties.json (sorties + artistes, lu par l'app), titres/AAAA-MM.json (titres), robot.json (mémoire du robot).
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pickArtist, judge, dedupe, toRelease, toTracks, validDate, norm } from './regles.mjs';

const dir = process.argv[2];
if (!dir) { console.error('Usage : node scan.mjs <dossier>'); process.exit(1); }
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : Number(process.argv[i + 1]); };
const MOIS = opt('mois', 12), DECOUVERTE = opt('decouverte', 60);
const API = process.env.DEEZER_API ?? 'https://api.deezer.com';
const now = new Date(), today = now.toISOString().slice(0, 10);
const cutoff = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - MOIS, 1)).toISOString().slice(0, 10);
const horizon = new Date(now.getTime() + 180 * 864e5).toISOString().slice(0, 10);

const load = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw e; } };
const save = (f, d) => writeFile(join(dir, f), JSON.stringify(d));

// Deezer accepte 50 requêtes par 5 s : un départ toutes les 110 ms, et une pause quand il signale le dépassement.
const GAP = process.env.DEEZER_API ? 0 : 110;
let slot = 0, calls = 0, failures = 0;
async function dz(path) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const at = Math.max(Date.now(), slot); slot = at + GAP;
    await new Promise((r) => setTimeout(r, at - Date.now()));
    calls++;
    try {
      const res = await fetch(API + path, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json();
      if (j.error?.code === 4) { slot = Date.now() + 5000; continue; }
      if (j.error) return null; // introuvable ou indisponible : définitif
      return j;
    } catch { slot = Date.now() + 1000 * 2 ** attempt; }
  }
  failures++;
  return undefined; // panne : on réessaiera au prochain passage
}
async function each(list, fn, width = 8) {
  const it = list[Symbol.iterator]();
  await Promise.all(Array.from({ length: width }, async () => { for (let n = it.next(); !n.done; n = it.next()) await fn(n.value); }));
}

const seed = await load(new URL('./artistes.json', import.meta.url), null);
const base = await load(join(dir, 'sorties.json'), { artistes: {}, sorties: [] });
const mem = await load(join(dir, 'robot.json'), { noms: {}, artistes: {}, vus: {}, juges: {} });
// artistes suivis : { id: { c, n, g (abonnés), p (photo), r (date du dernier relevé des similaires) } }
const A = mem.artistes;
const banned = new Set(seed.exclus.map((x) => norm(String(x))));
const isBanned = (id, name) => banned.has(String(id)) || banned.has(norm(name));
const photo = (a) => a.picture_medium?.match(/artist\/([0-9a-f]{32})\//)?.[1] ?? '';
const put = (a, c) => { if (!isBanned(a.id, a.name)) A[a.id] ??= { c, n: a.name, g: a.nb_fan ?? 0, p: photo(a) }; };

// 1. Artistes de départ : du nom à l'identifiant Deezer (une seule fois par nom).
const missing = [];
for (const c of ['rap', 'reggaeton']) await each([...new Set(seed[c])], async (entry) => {
  if (entry in mem.noms) return;
  const [name, forced] = entry.split('#');
  const res = forced ? await dz(`/artist/${forced}`) : await dz(`/search/artist?q=${encodeURIComponent(name)}&limit=25`);
  if (res === undefined) return;
  const a = forced ? res : pickArtist(name, res?.data ?? []);
  mem.noms[entry] = a?.id ?? 0;
  if (a) put(a, c); else missing.push(name);
});
// Un nom de départ à moins de 1 000 abonnés est presque toujours un homonyme (sauf identifiant forcé) ; un nom retiré de la liste s'en va aussi.
const seeds = new Set([...seed.rap, ...seed.reggaeton]);
for (const [entry, id] of Object.entries(mem.noms)) {
  if (!seeds.has(entry)) { delete mem.noms[entry]; if (!Object.entries(mem.noms).some(([e, i]) => i === id && seeds.has(e))) delete A[id]; }
  else if (!entry.includes('#') && A[id] && A[id].g < 1000) delete A[id];
}
for (const id of Object.keys(A)) if (isBanned(id, A[id].n)) delete A[id];

// 2. Découverte : les « artistes similaires » des artistes suivis, et les invités des sorties récentes.
const links = {}; // candidat → { a, rap: Set, reggaeton: Set }
const link = (a, from) => {
  if (A[a.id] || isBanned(a.id, a.name) || !A[from]) return;
  const l = links[a.id] ??= { a, rap: new Set(), reggaeton: new Set() };
  if (a.nb_fan) l.a = a;
  l[A[from].c].add(from);
};
if (DECOUVERTE) {
  const stale = Object.keys(A).sort((x, y) => (A[x].r ?? '').localeCompare(A[y].r ?? '') || A[y].g - A[x].g);
  await each(MOIS && base.sorties.length ? stale.slice(0, 150) : stale, async (id) => {
    const res = await dz(`/artist/${id}/related?limit=20`);
    if (res === undefined) return;
    A[id].r = today; A[id].s = (res?.data ?? []).map((x) => [x.id, x.name, x.nb_fan]);
  });
  for (const id of Object.keys(A)) for (const [i, name, nb_fan] of A[id].s ?? []) link({ id: i, name, nb_fan }, id);
  for (const r of base.sorties) for (const [k, id] of r.a.entries()) for (const o of r.a) if (o !== id) link({ id, name: r.an[k] }, o);
  const month = today.slice(0, 7);
  const cands = Object.values(links).map((l) => ({ ...l, c: l.rap.size >= l.reggaeton.size ? 'rap' : 'reggaeton' }))
    .map((l) => ({ ...l, k: l[l.c].size })).filter((l) => l.k >= 2 && mem.juges[l.a.id] !== `${month}:${l.k}`)
    .sort((x, y) => y.k - x.k).slice(0, DECOUVERTE);
  let added = 0;
  await each(cands, async ({ a, c, k }) => {
    const al = await dz(`/artist/${a.id}/albums?limit=15`);
    if (al === undefined) return;
    const list = al?.data ?? [], isrcs = [];
    if (c === 'rap' && list.length) for (const x of list.slice(0, 3)) isrcs.push(...((await dz(`/album/${x.id}/tracks?limit=5`))?.data ?? []).map((t) => t.isrc).filter(Boolean));
    mem.juges[a.id] = `${month}:${k}`;
    if (!judge(c, { links: k, genres: list.map((x) => x.genre_id), isrcs })) return;
    const full = await dz(`/artist/${a.id}`);
    if (full?.id) { put(full, c); added++; }
  });
  console.log(`Découverte : ${cands.length} candidats examinés, ${added} ajoutés`);
}

// 3. Sorties de chaque artiste suivi. Seules les nouvelles demandent un appel détaillé.
const have = new Map(base.sorties.map((r) => [r.id, r]));
const todo = new Map();
// vus : sorties écartées, [date, artiste principal]. Elles reviennent en jeu si cet artiste est suivi plus tard.
const dejaVu = (id) => mem.vus[id] && !A[mem.vus[id][1]];
await each(Object.keys(A), async (id) => {
  for (let index = 0; index < 1000; index += 100) {
    const res = await dz(`/artist/${id}/albums?limit=100&index=${index}`);
    if (!res) return;
    for (const x of res.data) {
      if (!validDate(x.release_date) || x.release_date < cutoff || x.release_date > horizon) continue;
      if (x.record_type === 'compile' || have.has(x.id) || dejaVu(x.id)) continue;
      todo.set(x.id, id);
    }
    if (!res.next) break;
  }
});
const titres = {};
const month = async (m) => titres[m] ??= await load(join(dir, 'titres', `${m}.json`), {});
const seen = now.toISOString().slice(0, 16) + 'Z';
// À relire : ce qui n'est pas encore sorti (date et titres peuvent changer) et le dernier mois (la popularité évolue).
const recent = new Date(now - 32 * 864e5).toISOString().slice(0, 10);
const refresh = base.sorties.filter((r) => r.d >= recent && A[r.a[0]]);
const addAlbum = async (id) => {
  const al = await dz(`/album/${id}`);
  if (al === undefined) return;
  if (!al?.artist) { mem.vus[id] = [today, 0]; return; }
  // Une sortie appartient à la catégorie de son artiste principal ; un simple featuring chez un artiste d'un autre genre ne compte pas.
  const cat = A[al.artist.id]?.c;
  if (!cat || !validDate(al.release_date) || al.release_date < cutoff) { mem.vus[id] = [today, cat ? 0 : al.artist.id]; return; }
  if ((al.tracks?.data?.length ?? 0) < al.nb_tracks) { const more = await dz(`/album/${id}/tracks?limit=500`); if (more?.data?.length) al.tracks = more; }
  const old = have.get(al.id);
  have.set(al.id, toRelease(al, cat, old?.s ?? seen));
  (await month(al.release_date.slice(0, 7)))[al.id] = toTracks(al);
};
await each([...new Set([...todo.keys(), ...refresh.map((r) => r.id)])], addAlbum);

// 4. Abonnés et photos : un septième des artistes par passage suffit.
const day = Math.floor(now / 864e5);
await each(Object.keys(A).filter((id) => Number(id) % 7 === day % 7 && A[id].v !== today), async (id) => {
  const a = await dz(`/artist/${id}`);
  if (a?.id) Object.assign(A[id], { n: a.name, g: a.nb_fan, p: photo(a), v: today });
});

// 5. Garde-fou : si Deezer est en panne, on ne publie rien plutôt qu'une base abîmée.
console.log(`${Object.keys(A).length} artistes, ${calls} requêtes, ${failures} échecs`);
if (failures > calls * 0.1 || !Object.keys(A).length) { console.error('Trop d\'échecs : base inchangée.'); process.exit(1); }

const sorties = dedupe([...have.values()].filter((r) => r.d >= cutoff && A[r.a[0]])).map((r) => ({ ...r, c: A[r.a[0]].c }))
  .sort((x, y) => y.d.localeCompare(x.d) || (A[y.a[0]].g - A[x.a[0]].g) || y.id - x.id);
const kept = new Set(sorties.map((r) => r.id));
for (const id of have.keys()) if (!kept.has(id)) mem.vus[id] = [today, 0]; // doublons
const artistes = {};
for (const r of sorties) { const id = r.a[0]; artistes[id] ??= { n: A[id].n, g: A[id].g, p: A[id].p, c: A[id].c }; }
await mkdir(join(dir, 'titres'), { recursive: true });
for (const [m, t] of Object.entries(titres)) m + '-31' >= cutoff ? await save(`titres/${m}.json`, t) : await rm(join(dir, 'titres', `${m}.json`), { force: true });
for (const id of Object.keys(mem.vus)) if (mem.vus[id][0] < cutoff) delete mem.vus[id];
await save('sorties.json', { maj: seen, suivis: Object.keys(A).length, artistes, sorties });
await save('robot.json', mem);
const n = (c, k) => sorties.filter((r) => r.c === c && (k === 'single') === (r.k === 'single')).length;
console.log(`Rap français : ${n('rap')} albums/EP, ${n('rap', 'single')} singles. Reggaeton : ${n('reggaeton')} albums/EP, ${n('reggaeton', 'single')} singles. Nouvelles fiches : ${todo.size}.`);
if (missing.length) console.log('Noms introuvables :', missing.join(', '));
