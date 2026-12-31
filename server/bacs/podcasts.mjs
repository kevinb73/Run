// Podcasts francophones : classements et épisodes récents, d'après le catalogue public d'Apple (sans clé).
//   node server/bacs/podcasts.mjs <dossier de données> [--force]
// podcasts.json : lu par l'app. podcasts-memo.json : depuis combien de jours chaque podcast tient dans son classement.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const API = process.env.ITUNES_API ?? 'https://itunes.apple.com';
export const THEMES = { crime: 1488, tech: 1318, societe: 1324, histoire: 1487, humour: 1303, business: 1321, science: 1533, sante: 1512, sport: 1545, actu: 1489, savoirs: 1304, arts: 1301, fiction: 1483, loisirs: 1502, cine: 1309, musique: 1310 };
// Radios, télés, journaux et gros studios : jamais des « pépites », même bien cachés dans un classement.
const GROS = /radio ?france|france ?(inter|culture|info|bleu|musique|t[ée]l[ée]visions|24)|franceinfo|\brtl\b|\brmc\b|europe ?1|\bbfm|\btf1\b|\bm6\b|\barte\b|canal ?\+|le monde|figaro|parisien|l['’][ée]quipe|lib[ée]ration|les [ée]chos|radio classique|\brfi\b|\brts\b|rtbf|\bnrj\b|radio nova|skyrock|fun.?radio|konbini|binge audio|louie media|bababam|nouvelles [ée]coutes|choses [àa] savoir|\bslate\b|\bbrut\b|spotify|audible|initial studio|prisma|\blci\b|20 minutes|m[ée]diapart|sud radio|\brcf\b|\bbbc\b|le point|l['’]express|ouest.france|paris match|ch[ée]rie fm|nostalgie|\bted\b|deezer|amazon|acast france/i;

// Endormissement et hypnose : ce sont des podcasts pour la voiture.
const DODO = /dormir|sommeil|sleep|bruit blanc|white noise|relaxation|hypnose|asmr|m[ée]ditation/i;

const FR = new Set("le les des du une est et dans pour avec sur qui vous nous votre notre au aux ce cette ces sont plus par chaque semaine épisode épisodes découvrez histoire histoires c'est l'actualité je tu il elle on ou où ses leur leurs vos nos mon ma mes".split(' '));
const AUTRE = new Set(('the and of to in is for with you your this that we our from are on how what who weekly every episode about by his her their it at be as '
  + 'el los las una y con para por del como más esta este tu su lo il che di della per gli sono non è nel dei degli alla '
  + 'der die das und ist mit für von den ein eine auf wir een het van en ve bir ile de da do uma não os com em'.replace(/\b(en|de|da|do)\b/g, '')).split(/\s+/));
/** Le classement français contient des émissions étrangères : on compte les petits mots de chaque langue. */
export function isFrench(text) {
  let fr = 0, en = 0;
  for (const w of text.toLowerCase().replace(/’/g, "'").split(/[^\p{L}']+/u)) { const x = w.replace(/^(l|d|c|j|qu|n|s|m|t)'/, ''); if (FR.has(w) || (x !== w && !/^(l|d)'/.test(w))) fr++; else if (AUTRE.has(w)) en++; }
  return fr > 0 && fr >= en * 1.5;
}
const clean = (s) => (s ?? '').replace(/<[^>]+>/g, ' ').replace(/h[ée]berg[ée] par .*$/is, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
export const short = (s, n) => { const c = clean(s); return c.length <= n ? c : `${c.slice(0, n).replace(/\s+\S*$/, '')}…`; };
export const isBig = (p) => GROS.test(`${p.n} ${p.by}`);

const median = (l) => l.length ? [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] : 0;
/**
 * Une pépite : podcast indépendant, absent du top 200 général, qui tient dans le classement de son thème,
 * publie encore, a déjà de quoi écouter, et fait des épisodes assez longs pour un trajet.
 */
export function isGem(p, now) {
  const last = p.e[0] && (now - Date.parse(p.e[0].d)) / 864e5;
  return !p.g && !isBig(p) && !DODO.test(`${p.n} ${p.t}`) && p.e.length >= 3 && last <= 45 && p.nb >= 8 && median(p.e.map((e) => e.m)) >= 900;
}

const wait = (ms) => new Promise((r) => setTimeout(r, process.env.ITUNES_API ? 0 : ms));
let last = 0;
async function get(path) {
  for (let i = 0; i < 5; i++) {
    await wait(Math.max(0, last + 3200 - Date.now())); last = Date.now(); // Apple tolère environ 20 demandes par minute
    const r = await fetch(API + path, { signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (r?.ok) { const j = await r.json().catch(() => null); if (j) return j; }
    await wait(20000 * (i + 1));
  }
  throw new Error(`Apple ne répond pas : ${path.slice(0, 60)}`);
}
const load = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw e; } };

async function main(dir, force) {
  const now = Date.now(), today = new Date(now).toISOString().slice(0, 10), old = await load(join(dir, 'podcasts.json'), null);
  if (!force && old && now - Date.parse(old.maj) < 5 * 36e5) return console.log('Podcasts : relevé récent, étape sautée.');
  const memo = await load(join(dir, 'podcasts-memo.json'), {}), P = new Map();
  const chart = async (genre) => [(await get(`/fr/rss/toppodcasts/limit=200${genre ? `/genre=${genre}` : ''}/json`)).feed.entry ?? []].flat();
  const read = (x) => {
    const id = Number(x.id.attributes['im:id']), sum = x.summary?.label ?? '', n = x['im:name'].label;
    if (!P.has(id)) P.set(id, { id, n, by: x['im:artist']?.label ?? '', i: x['im:image']?.at(-1)?.label ?? '', t: short(sum, 260), r: {}, fr: isFrench(`${n} ${clean(sum)}`), e: [] });
    return P.get(id);
  };
  (await chart()).forEach((x, k) => { read(x).g = k + 1; });
  for (const [t, genre] of Object.entries(THEMES)) (await chart(genre)).forEach((x, k) => { read(x).r[t] = k + 1; });
  const shows = [...P.values()].filter((p) => p.fr || !p.t); // sans description, la langue se jugera sur les épisodes
  for (let i = 0; i < shows.length; i += 25) {
    const j = await get(`/lookup?id=${shows.slice(i, i + 25).map((p) => p.id).join(',')}&country=fr&media=podcast&entity=podcastEpisode&limit=5`);
    for (const x of j.results) {
      const p = P.get(x.collectionId); if (!p) continue;
      if (x.kind === 'podcast') { p.nb = x.trackCount; p.u = x.collectionViewUrl; }
      else if (x.kind === 'podcast-episode' && /^https:\/\//.test(x.trackViewUrl ?? '')) p.e.push({ id: x.trackId, t: short(x.trackName, 150), d: x.releaseDate, m: Math.round((x.trackTimeMillis ?? 0) / 1000), x: short(x.description, 200) });
    }
  }
  const keep = shows.filter((p) => {
    p.e = p.e.filter((e) => Date.parse(e.d) <= now + 36e5).sort((a, b) => b.d.localeCompare(a.d));
    return p.e.length && p.u && now - Date.parse(p.e[0].d) < 120 * 864e5 && isFrench(`${p.n} ${p.t} ${p.e.map((e) => `${e.t} ${e.x}`).join(' ')}`);
  });
  if (keep.length < 200 && !process.env.ITUNES_API) throw new Error(`seulement ${keep.length} podcasts : fichier inchangé`);
  for (const p of keep) { const m = memo[p.id] ??= { j: 0, le: '' }; if (m.le !== today) { m.j++; m.le = today; } }
  const light = (e, k) => ({ ...e, x: k < 3 ? short(e.x, 150) : undefined });
  const out = keep.filter((p) => p.g || isGem(p, now) || Math.min(...Object.values(p.r)) <= 100).map((p) => ({ id: p.id, n: p.n, by: p.by, i: p.i.replace(/\/\d+x\d+bb\.\w+$/, ''), t: p.t, u: p.u.split('?')[0], nb: p.nb, g: p.g, r: p.r, o: isGem(p, now) ? 1 : undefined, j: memo[p.id].j, e: p.e.slice(0, 4).map(light) }));
  await writeFile(join(dir, 'podcasts.json'), JSON.stringify({ maj: new Date(now).toISOString(), podcasts: out }));
  await writeFile(join(dir, 'podcasts-memo.json'), JSON.stringify(memo));
  console.log(`Podcasts : ${P.size} classés, ${keep.length} francophones actifs, ${out.filter((p) => p.o).length} pépites`);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv[2], process.argv.includes('--force')).catch((e) => { console.error('Podcasts :', e.message); process.exit(1); });
