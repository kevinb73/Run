// Accès à la base des sorties (écrite par server/bacs/scan.mjs) et aux préférences gardées sur le téléphone.
// En ligne : la branche « bacs-donnees », tenue à jour par le robot. À défaut : la copie livrée avec l'app.
const EN_LIGNE = 'https://raw.githubusercontent.com/kevinb73/Run/bacs-donnees/';
const LIVREE = './donnees/';

async function read(path) {
  for (const root of [EN_LIGNE, LIVREE]) {
    try { const r = await fetch(root + path); if (r.ok) return await r.json(); } catch { /* source suivante */ }
  }
  throw new Error('base injoignable');
}

export const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\$/g, 's').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export async function loadBase() {
  const b = await read('sorties.json');
  b.byId = new Map(b.sorties.map((r) => [r.id, r]));
  for (const r of b.sorties) r.q = ` ${norm(`${r.t} ${r.an.join(' ')}`)}`;
  return b;
}
export const loadPlaylists = () => read('playlists.json');
export const loadPodcasts = () => read('podcasts.json');
export const loadConcerts = () => read('concerts.json');
const months = {};
export async function tracksOf(r) {
  const m = r.d.slice(0, 7);
  months[m] ??= read(`titres/${m}.json`).catch((e) => { delete months[m]; throw e; });
  return (await months[m])[r.id] ?? [];
}

/** Recherche : chaque mot tapé doit commencer un mot du titre ou d'un artiste. */
export function search(b, text) {
  const words = norm(text).split(' ').filter(Boolean);
  if (!words.length) return { artists: [], releases: [] };
  const hit = (q) => words.every((w) => q.includes(` ${w}`));
  const artists = Object.entries(b.artistes).filter(([, a]) => hit(` ${norm(a.n)}`)).sort((x, y) => y[1].g - x[1].g).slice(0, 8);
  return { artists, releases: b.sorties.filter((r) => hit(r.q)).slice(0, 60) };
}

const KEY = 'bacs';
export const prefs = { cat: 'rap', kind: 'albums', mix: 'mix', scene: 'tout', ville: '', top: false, onglet: 'garde', garde: [], ptab: 'pepites', ptheme: '', pods: [], pgarde: [], profil: null, suivis: [], visite: null, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
export const savePrefs = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* stockage plein ou privé */ } };
export function toggleFollow(id) {
  id = Number(id);
  const on = !prefs.suivis.includes(id);
  prefs.suivis = on ? [...prefs.suivis, id] : prefs.suivis.filter((x) => x !== id);
  savePrefs();
  return on;
}

/** « À écouter » garde une copie de la fiche : elle reste lisible quand la sortie quitte la base, au bout d'un an. */
export const isKept = (id) => prefs.garde.some((r) => r.id === Number(id));
export function toggleKeep(r) {
  const on = !isKept(r.id);
  prefs.garde = on ? [{ id: r.id, t: r.t, a: r.a, an: r.an, d: r.d, k: r.k, c: r.c, i: r.i, n: r.n, m: r.m, s: r.s }, ...prefs.garde] : prefs.garde.filter((x) => x.id !== r.id);
  savePrefs();
  return on;
}

export const GROS = 1e6; // « gros nom » : un million de fans sur Deezer
/** À ne pas rater : sorties des 7 derniers jours des artistes suivis, puis des gros noms. */
export function unmissable(b, cat, today, gap) {
  const mine = new Set(prefs.suivis), own = (r) => r.a.some((x) => mine.has(x)), fans = (r) => b.artistes[r.a[0]]?.g ?? 0;
  return b.sorties.filter((r) => r.c === cat && gap(today, r.d) >= 0 && gap(today, r.d) < 7 && (own(r) || fans(r) >= GROS))
    .sort((x, y) => own(y) - own(x) || (x.k === 'single') - (y.k === 'single') || fans(y) - fans(x));
}
/** Sorties des 30 derniers jours, de la plus populaire à la moins populaire. */
export const topMonth = (b, today, gap, keep) => b.sorties.filter((r) => r.p && keep(r) && gap(today, r.d) >= 0 && gap(today, r.d) <= 30).sort((x, y) => y.p - x.p).slice(0, 50);

/** Suit les favoris d'un profil Deezer présents dans la base. Un artiste retiré à la main ensuite n'est pas remis. */
export function followAll(b, ids) {
  const done = new Set(prefs.profil?.vus ?? []), add = ids.filter((id) => b.artistes[id] && !done.has(id));
  const news = add.filter((id) => !prefs.suivis.includes(id));
  prefs.suivis = [...prefs.suivis, ...news];
  if (prefs.profil) prefs.profil.vus = [...done, ...add];
  savePrefs();
  return news.length;
}

export const cover = (r, size = 500) => r.i ? `https://cdn-images.dzcdn.net/images/cover/${r.i}/${size}x${size}-000000-80-0-0.jpg` : '';
export const portrait = (a, size = 250) => a.p ? `https://cdn-images.dzcdn.net/images/artist/${a.p}/${size}x${size}-000000-80-0-0.jpg` : '';
export const deezer = (type, id) => `https://www.deezer.com/${type}/${id}`;
