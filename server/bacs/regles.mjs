// Règles de tri de Bacs : fonctions pures, sans réseau (tests/bacs.test.mjs).

export const GENRES = { rap: [116], reggaeton: [122, 197] };
const ISRC_FRANCOPHONE = /^(FR|BE|CH|LU|MC)/;

export const norm = (s) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/&/g, ' et ').replace(/\$/g, 's').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Parmi des résultats de recherche Deezer, l'artiste qui porte exactement ce nom ; à égalité, le plus suivi. */
export function pickArtist(name, results) {
  return results.filter((r) => norm(r.name) === norm(name)).sort((a, b) => (b.nb_fan ?? 0) - (a.nb_fan ?? 0))[0] ?? null;
}

/** Album, EP ou single. Deezer étiquette parfois « album » un titre seul : le nombre de titres tranche. */
export function kindOf(recordType, nbTracks) {
  if (recordType === 'ep') return nbTracks <= 2 ? 'single' : 'ep';
  if (recordType === 'single') return nbTracks >= 7 ? 'album' : nbTracks >= 4 ? 'ep' : 'single';
  return nbTracks <= 3 ? 'single' : 'album';
}

/**
 * Un artiste inconnu a-t-il sa place dans une catégorie ?
 * `links` : nombre d'artistes déjà suivis de la catégorie auxquels il est relié (featuring ou « artistes similaires »).
 * `genres` : genre Deezer de ses dernières sorties. `isrcs` : codes d'enregistrement, dont le préfixe donne le pays.
 */
export function judge(cat, { links, genres, isrcs }) {
  const known = genres.filter((g) => g > 0);
  if (!known.length) return false;
  const share = known.filter((g) => GENRES[cat].includes(g)).length / known.length;
  if (share < 0.5) return false;
  if (cat === 'reggaeton') return links >= 4 && known.some((g) => g === 122);
  const fr = isrcs.length ? isrcs.filter((i) => ISRC_FRANCOPHONE.test(i)).length / isrcs.length : 0;
  // Beaucoup d'indépendants passent par un distributeur américain (code QZ…) : il faut alors davantage de liens.
  return fr >= 0.5 ? links >= 2 : links >= 5;
}

/** Même sortie publiée deux fois (version censurée, réédition le même jour) : on garde l'explicite, puis la plus complète. */
export function dedupe(releases) {
  const best = new Map();
  for (const r of releases) {
    const key = `${r.a[0]}|${norm(r.t)}|${r.k === 'single' ? 's' : 'a'}`;
    const same = best.get(key) ?? [];
    const i = same.findIndex((o) => Math.abs(Date.parse(o.d) - Date.parse(r.d)) <= 7 * 864e5);
    if (i < 0) { best.set(key, [...same, r]); continue; }
    const o = same[i];
    if ((r.x ?? 0) - (o.x ?? 0) || r.n - o.n) { if ((r.x ?? 0) > (o.x ?? 0) || ((r.x ?? 0) === (o.x ?? 0) && r.n > o.n)) same[i] = { ...r, s: o.s < r.s ? o.s : r.s }; }
  }
  return [...best.values()].flat();
}

/** Popularité d'une sortie : moyenne de ses trois titres les plus populaires (0 à 1 000 000). Deezer met 100 000 tant qu'il n'a pas de recul. */
export function popularity(tracks) {
  const r = (tracks ?? []).map((t) => t.rank ?? 0).sort((a, b) => b - a).slice(0, 3);
  const p = r.length ? Math.round(r.reduce((a, b) => a + b) / r.length) : 0;
  return p > 100000 ? p : undefined;
}

/** Fiche compacte d'une sortie, à partir de la réponse /album/{id}. */
export function toRelease(al, cat, seen) {
  const people = [al.artist, ...(al.contributors ?? []).filter((c) => c.id !== al.artist.id)];
  return {
    id: al.id, t: al.title, a: people.map((p) => p.id), an: people.map((p) => p.name),
    d: al.release_date, k: kindOf(al.record_type, al.nb_tracks), c: cat, i: al.md5_image,
    n: al.nb_tracks, m: al.duration, l: al.label || undefined, x: al.explicit_lyrics ? 1 : undefined, s: seen, p: popularity(al.tracks?.data),
  };
}

/** Liste des titres : [id, titre, durée, explicite]. */
export const toTracks = (al) => (al.tracks?.data ?? []).map((t) => [t.id, t.title, t.duration, t.explicit_lyrics ? 1 : 0]);

export const validDate = (d) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d ?? '');
