// Sources ouvertes, sans clé : Photon (adresses), Overpass / OpenStreetMap (lieux), Wikidata (notoriété, photos), Wikipédia (textes).
import { CATS, baseDuration, bundle, inCity, markGems, meters } from './engine.js';
import { toFood } from './food.js';
import { applyGuide, fetchGuide, guideHoods } from './guide.js';
import { atDate } from './hours.js';
import { kindOf } from './kinds.js';

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

async function getJson(url, opts = {}, ms = 30000) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} a répondu ${res.status}`);
  return res.json();
}

/** Recherche d'adresse ou de lieu. `near` favorise les résultats proches. */
export async function searchAddress(q, near = null) {
  try { return await photon(q, near); } catch { return nominatim(q, near); }
}

async function nominatim(q, near) {
  const d = 0.4;
  const box = near ? `&viewbox=${near.lon - d},${near.lat + d},${near.lon + d},${near.lat - d}` : '';
  const data = await getJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&limit=6&accept-language=fr${box}`, {}, 10000);
  return data.map(({ lat, lon, name, display_name: full, addresstype: kind, address: a = {} }) => {
    const street = [a.house_number, a.road].filter(Boolean).join(' ');
    const label = name && name !== a.road ? name : street || full.split(',')[0];
    const city = a.city || a.town || a.village || a.municipality || a.county || label;
    return { lat: +lat, lon: +lon, name: label, city, cc: a.country_code || '', area: ['city', 'town', 'village', 'municipality'].includes(kind), detail: [...new Set([a.suburb, city, a.country])].filter((x) => x && x !== label).join(', ') };
  });
}

async function photon(q, near) {
  const bias = near ? `&lat=${near.lat}&lon=${near.lon}` : '';
  const data = await getJson(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=fr${bias}`, {}, 5000);
  return data.features.map(({ geometry, properties: p }) => {
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const name = p.name || street || p.city || '';
    const city = p.city || (['city', 'town', 'village'].includes(p.osm_value) ? p.name : '') || p.county || p.state || '';
    const detail = [...new Set([p.name ? street : '', p.district, p.city, p.country])].filter((x) => x && x !== name).join(', ');
    return { lat: geometry.coordinates[1], lon: geometry.coordinates[0], name, city: city || name, cc: (p.countrycode || '').toLowerCase(), detail, area: ['city', 'town', 'village'].includes(p.osm_value) || p.type === 'city' };
  }).filter((r) => r.name);
}

export function overpassQuery({ lat, lon }, radius) {
  const a = `(around:${radius},${lat.toFixed(5)},${lon.toFixed(5)})`;
  const wide = `(around:${reach(radius)},${lat.toFixed(5)},${lon.toFixed(5)})`; // horaires des grands sites plus éloignés
  return `[out:json][timeout:40];
(
nwr${a}[tourism~"^(attraction|museum|gallery|viewpoint|zoo|aquarium|theme_park)$"][name][wikidata];
nwr${a}[historic~"^(monument|castle|palace|ruins|archaeological_site|city_gate|fort|tower|citywalls|aqueduct|manor)$"][name][wikidata];
nwr${a}[leisure~"^(park|garden|nature_reserve)$"][name][wikidata];
nwr${a}[amenity~"^(marketplace|arts_centre|theatre|library|place_of_worship)$"][name][wikidata];
nwr${a}[place=square][name][wikidata];
nwr${a}[man_made~"^(lighthouse|pier|tower|bridge)$"][name][wikidata];
nwr${a}[natural=beach][name];
);
out tags center 3000;
(
nwr${a}[tourism~"^(museum|viewpoint)$"][name][!wikidata];
nwr${a}[amenity=marketplace][name][!wikidata];
nwr${a}[leisure=garden][name][!wikidata][access!~"private|no"];
nwr${a}[tourism=artwork][artwork_type~"mural|graffiti"][name];
);
out tags center 800;${reach(radius) > radius ? `
nwr${wide}[tourism~"^(attraction|museum|zoo|aquarium)$"][name][wikidata][opening_hours];
out tags center 600;` : ''}`;
}

export function categorize(t) {
  if (t.tourism === 'museum') return 'museum';
  if (t.tourism === 'gallery') return 'gallery';
  if (t.tourism === 'viewpoint') return 'viewpoint';
  if (t.tourism === 'zoo' || t.tourism === 'aquarium') return 'zoo';
  if (t.tourism === 'theme_park') return 'fun';
  if (t.tourism === 'artwork') return 'street';
  if (t.amenity === 'marketplace') return 'market';
  if (t.amenity === 'place_of_worship') return 'church';
  if (/castle|palace|fort|manor/.test(t.historic || '')) return 'castle';
  if (/ruins|archaeological_site/.test(t.historic || '')) return 'ruins';
  if (t.natural === 'beach') return 'beach';
  if (/^(park|garden|nature_reserve)$/.test(t.leisure || '')) return 'park';
  if (/arts_centre|theatre|library/.test(t.amenity || '')) return 'culture';
  if (t.place === 'square') return 'square';
  if (t.man_made === 'bridge') return 'bridge';
  if (t.historic || t.man_made) return 'monument';
  return 'attraction';
}

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const webUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');

/** Transforme la réponse Overpass en lieux uniques, visitables et compacts. */
export function toPlaces(elements) {
  const out = [];
  const qids = new Set();
  for (const e of elements) {
    const t = e.tags || {};
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    if (lat == null || !t.name || /^(private|no)$/.test(t.access || '')) continue;
    if (t.disused === 'yes' || t.abandoned === 'yes' || t.ruined === 'yes') continue;
    const q = /^Q\d+$/.test(t.wikidata || '') ? t.wikidata : '';
    if (q && qids.has(q)) continue;
    const name = t['name:fr'] || t.name;
    const key = plain(name);
    if (out.some((p) => p.key === key && meters(p, { lat, lon }) < 400)) continue;
    if (q) qids.add(q);
    const cat = categorize(t);
    out.push({
      id: q || `${e.type[0]}${e.id}`, q, key, name, lat, lon, cat, dur: CATS[cat].dur, links: 0,
      osm: `${e.type[0]}${e.id}`, addr: [t['addr:street'] && [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), t['addr:street'] && [t['addr:postcode'], t['addr:city']].filter(Boolean).join(' ')].filter(Boolean).join(', '),
      open: !!(t.opening_hours || t.fee || /^(museum|attraction|gallery|viewpoint|zoo|aquarium|theme_park)$/.test(t.tourism || '')),
      hours: t.opening_hours || '', web: webUrl(t.website || t['contact:website']), fee: t.fee === 'no' ? 'Gratuit' : t.fee === 'yes' ? 'Payant' : '',
      pre: (t.wikipedia ? 3 : 0) + (t.tourism === 'attraction' || t.tourism === 'museum' ? 2 : 0) + (t.heritage ? 1 : 0)
        + (t.opening_hours ? 1 : 0) + (t.website ? 1 : 0) + Math.min(3, Object.keys(t).filter((k) => k.startsWith('name:')).length / 4),
    });
  }
  return out;
}

async function sparql(query, retry = true) {
  try {
    return await getJson('https://query.wikidata.org/sparql', {
      method: 'POST', body: new URLSearchParams({ query, format: 'json' }), headers: { Accept: 'application/sparql-results+json' },
    }, 25000);
  } catch (e) {
    if (!retry) throw e;
    await new Promise((done) => { setTimeout(done, 1500); });
    return sparql(query, false);
  }
}

/**
 * La fiche Wikidata décrit-elle bien ce lieu ? La carte renvoie parfois vers son architecte, son sujet ou son enseigne :
 * une personne n'a pas de position, un siège social est ailleurs.
 */
export function isHere(at, p) {
  const [lon, lat] = (at?.match(/-?[\d.]+/g) ?? []).map(Number);
  return lat != null && meters({ lat, lon }, p) < 3000;
}

/** Parmi ces lieux déjà enregistrés, ceux dont la fiche décrit autre chose. */
export async function fetchMistaken(places) {
  const list = places.filter((p) => /^Q\d+$/.test(p.id));
  if (!list.length) return [];
  const data = await sparql(`SELECT ?i (SAMPLE(?c) AS ?at) WHERE { VALUES ?i { ${list.map((p) => `wd:${p.id}`).join(' ')} } ?i wikibase:sitelinks ?s. OPTIONAL { ?i wdt:P625 ?c. } } GROUP BY ?i`);
  const at = new Map(data.results.bindings.map((b) => [b.i.value.split('/').pop(), b.at?.value]));
  return list.filter((p) => at.has(p.id) && !isHere(at.get(p.id), p)); // fiche absente de la réponse : on ne conclut rien
}

/** Nom du lieu sur la carte, retrouvé par la fiche à laquelle il renvoie à tort. */
export async function fetchMapName({ id, lat, lon }) {
  const found = await overpass(`[out:json][timeout:20];nwr(around:500,${lat.toFixed(5)},${lon.toFixed(5)})[wikidata=${id}][name];out tags 1;`);
  return found[0]?.tags['name:fr'] || found[0]?.tags.name || '';
}

/** Adresse à ces coordonnées : { name, text, exact }. Exacte seulement si la carte y connaît ce lieu sous ce nom. */
export async function fetchAddress(p) {
  const d = await getJson(`https://nominatim.openstreetmap.org/reverse?lat=${p.lat}&lon=${p.lon}&format=jsonv2&accept-language=fr&zoom=18`, {}, 10000);
  return toAddress(d, p);
}
export function toAddress({ name = '', address: a = {} }, p) {
  const road = a.road || a.pedestrian || a.square || a.footway || a.path || '';
  const [m, n] = [plain(name), plain(p.name)];
  const exact = !!m && !!n && (m.includes(n) || n.includes(m));
  const city = a.city || a.town || a.village || a.municipality || '';
  const street = [exact && a.house_number !== a.postcode ? a.house_number : '', road].filter(Boolean).join(' ') || a.neighbourhood || a.suburb || '';
  return { name, text: [street, [a.postcode, city].filter(Boolean).join(' ')].filter(Boolean).join(', '), exact };
}

/** Complète les lieux connus d'OSM seul. Un lot à la fois : Wikidata refuse les rafales. Un échec n'efface jamais un lieu. */
async function enrich(places) {
  let ok = true;
  const byQ = new Map(places.map((p) => [p.q, p]));
  const ids = [...byQ.keys()];
  for (let i = 0; i < ids.length; i += 200) {
    const query = `SELECT ?i (SAMPLE(?s) AS ?n) (SAMPLE(?c) AS ?at) ${INFO} WHERE {
VALUES ?i { ${ids.slice(i, i + 200).map((q) => `wd:${q}`).join(' ')} }
?i wikibase:sitelinks ?s. OPTIONAL { ?i wdt:P625 ?c. }
${INFO_WHERE}
} GROUP BY ?i`;
    try {
      const data = await sparql(query);
      for (const b of data.results.bindings) {
        const p = byQ.get(b.i.value.split('/').pop());
        if (!p) continue;
        if (p.lat == null && b.at) [p.lon, p.lat] = b.at.value.match(/-?[\d.]+/g).map(Number);
        if (isHere(b.at?.value, p)) Object.assign(p, infoOf(b, p.name));
        else Object.assign(p, { id: p.osm, q: '' }); // la fiche décrit autre chose : on garde le nom de la carte
      }
    } catch { ok = false; }
  }
  return ok;
}

// Nom, description, photo et article : mêmes champs pour toutes les requêtes Wikidata.
const INFO = '(SAMPLE(?lf) AS ?l) (SAMPLE(?le) AS ?l2) (SAMPLE(?df) AS ?d) (SAMPLE(?de) AS ?d2) (SAMPLE(?im) AS ?img) (SAMPLE(?ar) AS ?art)';
const INFO_WHERE = `OPTIONAL { ?i rdfs:label ?lf. FILTER(LANG(?lf)="fr") }
OPTIONAL { ?i rdfs:label ?le. FILTER(LANG(?le)="en") }
OPTIONAL { ?i schema:description ?df. FILTER(LANG(?df)="fr") }
OPTIONAL { ?i schema:description ?de. FILTER(LANG(?de)="en") }
OPTIONAL { ?i wdt:P18 ?im. }
OPTIONAL { ?ar schema:about ?i; schema:isPartOf <https://fr.wikipedia.org/>. }
FILTER NOT EXISTS { ?i wdt:P576 ?end. FILTER NOT EXISTS { ?i wdt:P571 ?born. FILTER(?born >= ?end) } } FILTER NOT EXISTS { ?i wdt:P3999 [] }
FILTER NOT EXISTS { ?i wdt:P31 wd:Q19860854 } FILTER NOT EXISTS { ?i wdt:P5816 wd:Q56556915 }`; // détruit (et pas reconstruit, comme Sainte-Sophie), fermé définitivement
const infoOf = (b, name = '') => {
  const n = b.l?.value || name || b.l2?.value || '';
  return {
    name: n && n[0].toUpperCase() + n.slice(1), links: +b.n.value, desc: b.d?.value || b.d2?.value || '', wiki: b.art?.value || '',
    img: b.img ? `${b.img.value.replace(/^http:/, 'https:')}?width=500` : '',
  };
};

// Types Wikidata retenus (et leurs sous-types directs).
const TYPES = {
  museum: 'Q33506 Q207694 Q17431399 Q16735822 Q2087181', gallery: 'Q1007870', castle: 'Q23413 Q16560 Q57831 Q751876 Q53536964 Q1785071',
  church: 'Q16970 Q2977 Q120560 Q44613 Q160742 Q32815 Q34627 Q56242215 Q1088552 Q317557 Q5393308 Q845945 Q427287 Q842402 Q199451 Q132834 Q697295', square: 'Q174782', market: 'Q330284 Q219760 Q385870',
  monument: 'Q4989906 Q12518 Q82117 Q483453 Q39715 Q143912 Q1930585 Q57346 Q474 Q13218676', ruins: 'Q839954 Q109607', viewpoint: 'Q6017969', bridge: 'Q12280',
  park: 'Q22698 Q1107656 Q167346 Q22746', beach: 'Q40080', fun: 'Q194195', zoo: 'Q43501 Q2281788', culture: 'Q24354 Q153562 Q7075 Q3469910', street: 'Q219423', attraction: 'Q570116 Q1193438 Q166118',
};
// Types trop courants pour être tous proposés : gratte-ciel, sommets, rues… seulement les très célèbres.
const FAMOUS = [['monument', 48, 'Q11303 Q1021645 Q18142 Q7886778'], ['mount', 25, 'Q8502 Q54050'], ['avenue', 52, 'Q79007 Q7543083 Q21000333']];
const CAT_OF = new Map([...Object.entries(TYPES), ...FAMOUS.map(([cat, , v]) => [cat, v])].flatMap(([cat, v]) => v.split(' ').map((q) => [q, cat])));
const wd = (v) => v.split(' ').map((q) => `wd:${q}`).join(', ');

/** Pages Wikipédia proches, les plus citées d'abord, réduites aux types visitables et encore existants. */
const asked = new Map(); // la recherche faite pour conseiller une durée resservira à créer le voyage
function once(ask, spot, radius, lang) {
  const key = `${ask.name},${spot.lat.toFixed(4)},${spot.lon.toFixed(4)},${radius},${lang}`;
  if (!asked.has(key)) {
    const job = ask(spot, radius, lang);
    job.catch(() => asked.delete(key));
    asked.set(key, job);
  }
  return asked.get(key).then((list) => list.map((p) => ({ ...p })));
}
const fromWiki = (spot, radius, lang) => once(askWiki, spot, radius, lang);
async function askWiki({ lat, lon }, radius, lang) {
  const data = await sparql(`SELECT ?i (GROUP_CONCAT(DISTINCT STRAFTER(STR(?t), "entity/"); separator=" ") AS ?types) (SAMPLE(?c) AS ?at) (SAMPLE(?s) AS ?n) ${INFO} WHERE {
hint:Query hint:optimizer "None".
SERVICE wikibase:mwapi { bd:serviceParam wikibase:endpoint "${lang}.wikipedia.org"; wikibase:api "Generator"; wikibase:limit 1000; mwapi:generator "search"; mwapi:gsrsearch "nearcoord:${radius}m,${lat.toFixed(5)},${lon.toFixed(5)}"; mwapi:gsrsort "incoming_links_desc"; mwapi:gsrlimit "max"; mwapi:prop "pageprops"; mwapi:ppprop "wikibase_item". ?i wikibase:apiOutputItem mwapi:item. }
?i wikibase:sitelinks ?s; wdt:P31/wdt:P279? ?t.
FILTER(?t IN (${wd(Object.values(TYPES).join(' '))})${FAMOUS.map(([, n, v]) => ` || (?s >= ${n} && ?t IN (${wd(v)}))`).join('')})
?i wdt:P625 ?c. FILTER NOT EXISTS { ?i wdt:P31 wd:Q122228860 }
${INFO_WHERE}
} GROUP BY ?i`);
  return data.results.bindings.map((b) => {
    const q = b.i.value.split('/').pop();
    const cats = b.types.value.split(' ').map((t) => CAT_OF.get(t));
    const cat = [...Object.keys(TYPES), 'mount', 'avenue'].find((k) => cats.includes(k)); // du plus précis au plus vague
    const [x, y] = b.at.value.match(/-?[\d.]+/g).map(Number);
    const types = b.types.value.split(' ');
    const own = types.includes('Q1193438') ? { cat: 'attraction', stay: 60 } : types.includes('Q166118') ? { stay: 60 } : {}; // arènes, archives
    return { ...infoOf(b), id: q, q, lat: y, lon: x, cat, dur: CATS[cat].dur, hours: '', web: '', fee: '', pre: 0, ...own };
  });
}

/**
 * Tous les lieux célèbres (au moins 22 langues de Wikipédia), sans filtre de type : `kindOf` écarte ensuite ce qui ne se visite pas.
 * C'est le filet qui rattrape les incontournables dont le type n'était pas prévu.
 */
async function askFamous({ lat, lon }, radius, lang) {
  const data = await sparql(`SELECT ?i (GROUP_CONCAT(DISTINCT ?tl; separator="|") AS ?types) (SAMPLE(?c) AS ?at) (SAMPLE(?s) AS ?n) (COUNT(DISTINCT ?v) AS ?guide) ${INFO} WHERE {
hint:Query hint:optimizer "None".
SERVICE wikibase:mwapi { bd:serviceParam wikibase:endpoint "${lang}.wikipedia.org"; wikibase:api "Generator"; wikibase:limit 1500; mwapi:generator "search"; mwapi:gsrsearch "nearcoord:${radius}m,${lat.toFixed(5)},${lon.toFixed(5)}"; mwapi:gsrsort "incoming_links_desc"; mwapi:gsrlimit "max"; mwapi:prop "pageprops"; mwapi:ppprop "wikibase_item". ?i wikibase:apiOutputItem mwapi:item. }
?i wikibase:sitelinks ?s. FILTER(?s >= 22) ?i wdt:P625 ?c; wdt:P31 ?t. ?t rdfs:label ?tl. FILTER(LANG(?tl)="en")
OPTIONAL { ?v schema:about ?i; schema:isPartOf ?w. VALUES ?w { <https://en.wikivoyage.org/> <https://fr.wikivoyage.org/> } }
${INFO_WHERE.replace(/FILTER NOT EXISTS \{ \?i wdt:P576[^\n]*/, '')}
} GROUP BY ?i`);
  return data.results.bindings.flatMap((b) => {
    const cat = kindOf(b.types.value.split('|'), +b.n.value, +b.guide?.value > 0);
    const id = b.i.value.split('/').pop();
    const [x, y] = b.at.value.match(/-?[\d.]+/g).map(Number);
    return cat ? [{ ...infoOf(b), id, q: id, lat: y, lon: x, cat: cat === 'art' ? 'monument' : cat, art: cat === 'art', hours: '', web: '', fee: '', pre: 0 }] : [];
  });
}

/** Ajoute les lieux célèbres manquants, sauf les œuvres abritées par un musée ou une église déjà présents. */
function withFamous(list, famous) {
  const ids = new Set(list.map((p) => p.id));
  const all = [...list, ...famous.filter((p) => !ids.has(p.id))];
  return all.filter((p) => !p.art || !all.some((h) => ['museum', 'church', 'castle'].includes(h.cat) && meters(h, p) < 200)).map(({ art, ...p }) => p);
}

// Excursions : types qui justifient à eux seuls le déplacement, du plus précis au plus vague.
const FAR = [['expo', 'Q464980 Q15206795'], ['fun', `${TYPES.fun} Q2416723`], ...['zoo', 'castle', 'ruins', 'museum', 'church', 'monument', 'park', 'beach', 'attraction'].map((c) => [c, TYPES[c]])];

/** Lieux connus entre le périmètre de visite et 45 km : châteaux, parcs à thème, studios… */
export async function fetchFar({ lat, lon }, radius) {
  const at = `${lat.toFixed(5)},${lon.toFixed(5)}`;
  const ask = (lang) => sparql(`SELECT ?i (GROUP_CONCAT(DISTINCT STRAFTER(STR(?t), "entity/"); separator=" ") AS ?types) (SAMPLE(?c) AS ?at) (SAMPLE(?s) AS ?n) (SAMPLE(?w) AS ?web) ${INFO} WHERE {
hint:Query hint:optimizer "None".
SERVICE wikibase:mwapi { bd:serviceParam wikibase:endpoint "${lang}.wikipedia.org"; wikibase:api "Generator"; wikibase:limit 1500; mwapi:generator "search"; mwapi:gsrsearch "nearcoord:45km,${at} -nearcoord:${radius}m,${at}"; mwapi:gsrsort "incoming_links_desc"; mwapi:gsrlimit "max"; mwapi:prop "pageprops"; mwapi:ppprop "wikibase_item". ?i wikibase:apiOutputItem mwapi:item. }
?i wdt:P31/wdt:P279? ?t. FILTER(?t IN (${FAR.flatMap(([, q]) => q.split(' ')).map((q) => `wd:${q}`).join(', ')}))
?i wdt:P625 ?c; wikibase:sitelinks ?s. FILTER(?s >= 8)
OPTIONAL { ?i wdt:P856 ?w. }
${INFO_WHERE}
} GROUP BY ?i`);
  const res = await Promise.allSettled([ask('fr'), ask('en')]);
  if (res.every((r) => r.status === 'rejected')) throw res[0].reason;
  const byId = new Map();
  for (const b of res.flatMap((r) => r.value?.results.bindings ?? [])) {
    const id = b.i.value.split('/').pop();
    const types = b.types.value.split(' ');
    const [cat] = FAR.find(([, q]) => q.split(' ').some((x) => types.includes(x)));
    const [x, y] = b.at.value.match(/-?[\d.]+/g).map(Number);
    const p = { ...infoOf(b), id, lat: y, lon: x, cat, hours: '', web: webUrl(b.web?.value), fee: '', gem: false };
    if (!p.name || (cat !== 'ruins' && !visitable(p)) || meters({ lat, lon }, p) > 50000) continue; // coordonnées parfois fausses dans la base
    p.dur = cat === 'expo' && /studio/i.test(p.name) ? 210 : Math.max(90, baseDuration(cat, p.links));
    byId.set(id, p);
  }
  return [...byId.values()].sort((a, b) => b.links - a.links).slice(0, 60);
}

const fromOsm = (hotel, radius) => overpass(overpassQuery(hotel, radius));

/** Interroge le serveur principal, puis un miroir en parallèle s'il tarde. */
async function overpass(data) {
  const ask = async (url, wait) => {
    await new Promise((ok) => { setTimeout(ok, wait); });
    const raw = await getJson(url, { method: 'POST', body: new URLSearchParams({ data }) }, 30000 - wait);
    if (!raw.elements?.length && raw.remark) throw new Error(raw.remark); // délai dépassé côté serveur
    return raw.elements;
  };
  return Promise.any(OVERPASS.map((u, i) => ask(u, i * 8000)));
}

/** Fusionne les deux sources : catégorie et notoriété de Wikidata, horaires et site d'OSM. */
export function merge(wiki, osm) {
  const byId = new Map(wiki.map((p) => [p.id, { ...p }]));
  for (const p of osm) {
    const w = byId.get(p.id);
    if (!w) { byId.set(p.id, p); continue; }
    const cat = w.cat === 'attraction' ? p.cat : w.cat;
    byId.set(p.id, { ...w, name: w.name || p.name, cat, dur: CATS[cat].dur, hours: p.hours, web: p.web, fee: p.fee, pre: p.pre, addr: p.addr, open: p.open });
  }
  return [...byId.values()];
}

// Existe sur la carte, mais ne se visite pas (ou plus).
const NOT_VISITABLE = /(?<!\p{L})(?:détruite?|démolie?|demeure royale|édifice législatif|disparue?|ambassade|ministère|résidence officielle|ancienne ville|ville antique|cité (?:gallo-)?romaine|siège d[eu]|université|île artificielle)(?!\p{L})/iu;
/** « Résidence officielle » d'un sultan ou « siège » d'un archevêque : un musée ou une cathédrale se visitent quand même. */
const visitable = (p) => !NOT_VISITABLE.test((p.desc || '').replace(p.cat === 'museum' ? /résidence officielle|demeure royale/gi : p.cat === 'church' ? /siège d[eu]/gi : /$^/, ''));
const words = (n) => plain(n).split(' ').filter((w) => w.length > 2 && !/^(les|des|the|and|del|sur)$/.test(w));

/** Retire les quasi-doublons : même endroit (moins de 250 m) et un nom inclus dans l'autre. */
export function dedupe(pool) {
  const out = [];
  const core = (n) => { const w = words(n); const c = w.filter((x) => !/^(musee|palais|chateau)$/.test(x)); return c.length ? c : w; };
  for (const p of [...pool].sort((a, b) => b.links - a.links)) {
    const a = core(p.name);
    if (!out.some((q) => {
      if (p.cat === 'mount' && q.cat !== 'hood' && meters(p, q) < 400) return true; // le Corcovado, c'est la visite du Christ
      if (p.cat === 'hood' && q.cat !== 'hood' && q.links > p.links * 2 && meters(p, q) < 250) return true; // Liberty Island, c'est la statue
      if (meters(p, q) > 250) return false;
      const b = core(q.name);
      if (p.links >= 25 && a.length !== b.length) return false; // deux lieux célèbres : National Gallery et National Portrait Gallery
      const [s, l] = a.length < b.length ? [a, b] : [b, a];
      return s.length > 0 && s.every((w) => l.includes(w));
    })) out.push(p);
  }
  return out;
}

/** Accès commun vérifié : la chapelle Sixtine ne se visite que par les musées du Vatican ; Ellis Island est sur le trajet du ferry de la Statue de la Liberté. */
const ONE_WAY_IN = [['Q2943', 'Q182955', true], ['Q202175', 'Q9202', true], ['Q359939', 'Q9202', true]];
/** Sites atteints seulement par un bateau : traversée, contrôles et visite comptés ensemble. */
const ON_ISLAND = { Q9202: 210 }; // statue de la Liberté

/** « Toute la ville » (5 km) va chercher les grands lieux jusqu'à 10 km ; les autres choix sont pris au pied de la lettre. */
const reach = (radius) => (radius === 5000 ? 10000 : radius);
/** Une requête proche et une large : la large seule, limitée en nombre, oublierait les petits lieux du centre. */
const around = (spot, radius, langs) => langs.flatMap((lang) => [...new Set([radius, reach(radius)])].map((r) => fromWiki(spot, r, lang)));
const unique = (list) => [...new Map(list.map((p) => [p.id, p])).values()];

/** Lieux connus d'une ville : assez pour estimer la durée d'un séjour. */
export async function fetchKnown(spot, radius = 5000) {
  const [famous, ...lists] = await Promise.all([once(askFamous, spot, reach(radius), 'en').catch(() => []), ...around(spot, radius, ['fr'])]);
  const found = withFamous(unique(lists.flat()), famous).filter((p) => p.name && visitable(p));
  const pool = dedupe(reach(radius) > radius ? inCity(found, spot) : found);
  for (const p of pool) p.dur = ON_ISLAND[p.id] ?? baseDuration(p.cat, p.links);
  return pool;
}

/** Tous les lieux intéressants autour du logement. */
export async function fetchPlaces(hotel, radius, onStep = () => {}, home = null, date = null) {
  onStep('Recherche des lieux autour de ton logement');
  const month = date ? +date.slice(5, 7) - 1 : null;
  const [map, book, hoods, famous, ...wikis] = await Promise.allSettled([fromOsm(hotel, radius), fetchGuide(hotel, month, date ? +date.slice(0, 4) : null), fetchHoods(hotel, radius), once(askFamous, hotel, reach(radius), 'en'), ...around(hotel, radius, ['fr', 'en'])]);
  const failed = [famous, ...wikis].some((r) => r.status === 'rejected');
  const osm = map.status === 'fulfilled';
  const wiki = withFamous(unique(wikis.flatMap((r) => r.value ?? [])), famous.value ?? []);
  if (!osm && wikis.every((r) => r.status === 'rejected')) throw wikis[0].reason;
  const merged = merge(wiki, osm ? toPlaces(map.value) : []);
  const guide = book.value ?? [{ places: [], bold: [] }, { places: [], bold: [] }];
  const have = new Set(merged.map((p) => p.id));
  const extra = [...new Map([...guide[0].places, ...guide[1].places].filter((x) => x.see && x.q && !have.has(x.q) && (x.lat == null || meters(x, hotel) < reach(radius))).map((x) => [x.q, x])).values()]
    .map((x) => { const cat = kindByName(`${x.name} ${x.alt}`); return { id: x.q, q: x.q, osm: `g${x.q}`, name: x.name, lat: x.lat, lon: x.lon, cat, dur: CATS[cat].dur, links: 0, hours: '', web: '', fee: '', pre: 50 }; });
  const all = [...(reach(radius) > radius ? inCity(merged, hotel, home) : merged), ...extra];
  onStep(`${all.length} lieux trouvés, tri des plus intéressants`);
  const known = all.filter((p) => p.links);
  const partial = all.filter((p) => p.q && !p.links).sort((a, b) => b.pre - a.pre).slice(0, 400);
  const unknown = all.filter((p) => !p.q).sort((a, b) => b.pre - a.pre).slice(0, 80);
  const rated = await enrich(partial);
  if (!rated) partial.forEach((p) => { p.links ||= Math.round(p.pre * 3); }); // notoriété indisponible : indices OSM
  const found = dedupe([...known, ...partial, ...unknown].filter((p) => p.name && p.lat != null && meters(p, hotel) <= reach(radius) * 1.2 && visitable(p)));
  for (const p of found) p.hours = atDate(p.hours, date); // saison du séjour ; une fiche illisible laisse la place au guide
  const listed = applyGuide(found, guide);
  const [facts, parts] = await Promise.all([fetchFacts(found, LANG_OF[(home ?? hotel).cc || hotel.cc]).catch(() => null), fetchParts(found).catch(() => [])]);
  for (const p of found) {
    const f = facts?.get(p.id);
    if (f?.off.length && !p.hours) p.off = [...new Set([...(p.off ?? []), ...f.off])];
    if (f?.shut) p.shut = true;
    if (f?.local && plain(f.local) !== plain(p.name)) p.local = f.local;
  }
  const covered = listed >= 10; // le guide couvre vraiment cette ville : son silence veut dire quelque chose
  for (const p of found) {
    if (covered && !p.guide) p.guide = 0;
    if (p.cat === 'attraction' && p.fee !== 'Payant' && /^(biblioth[eè]que|biblioteca|library)\b/i.test(p.name)) p.cat = 'culture';
    p.facade = p.guide === 0 && !p.hours && !p.fee && p.links < 40 && /^(castle|culture)$/.test(p.cat);
    p.look = (covered || osm) && !p.facade && !p.hours && !p.fee && /^(castle|monument|attraction)$/.test(p.cat) && BUILDING.test(`${p.name} ${p.local ?? ''} ${p.desc}`);
    p.dur = ON_ISLAND[p.id] ?? (p.stay && !p.facade ? p.stay : baseDuration(p.cat, p.links, p));
  }
  const said = found.flatMap((h) => (h.has ?? []).flatMap((n) => found.filter((p) => p !== h && meters(p, h) < 300 && sameName(p.name, n)).map((p) => [p.id, h.id])));
  const pool = bundle(found, [...ONE_WAY_IN, ...said, ...parts]).filter((p) => !p.shut);
  for (const h of guideHoods(hoods.value ?? [], guide)) if (!pool.some((p) => p.id === h.id || p.parts?.includes(h.id) || (p.cat === 'hood' && sameName(p.name, h.name)))) pool.push({ ...h, dur: baseDuration('hood', h.links) });
  markGems(pool);
  // On garde les plus connus et les meilleures pépites : assez de choix, sans saturer le stockage du téléphone.
  const richness = (p) => (p.guide ?? 0) * 6 + (p.img ? 2 : 0) + (p.wiki ? 1 : 0) + (p.desc ? 1 : 0) + CATS[p.cat].gem * 2 + (p.pre ?? 0) / 10; // un quartier du guide n'a pas de `pre`
  const top = pool.filter((p) => !p.gem).sort((a, b) => b.links - a.links).slice(0, 150);
  const gems = pool.filter((p) => p.gem).sort((a, b) => richness(b) - richness(a)).slice(0, 180);
  return { rated: rated && !failed, osm, places: [...top, ...gems].map(({ q, key, pre, osm: _, addr, facade, look, open, shut, stay, has, ...p }) => ({ ...p, ...(look ? { look } : {}), ...(addr ? { addr } : {}), ...(facade ? { facade } : {}) })), guided: covered };
}

const KIND_WORDS = [['museum', /museum|museo|mus[ée]e|museu|archiv|galler/i], ['church', /cathedral|church|iglesia|[ée]glise|chiesa|igreja|basili|chapel|capilla|convent|monaster/i], ['castle', /palac|palais|palazzo|castle|castillo|ch[âa]teau|castelo|alc[áa]zar/i], ['park', /park|parque|parc|jard[ií]n|garden|giardin/i], ['market', /market|mercado|march[ée]|mercato/i], ['square', /plaza|square|piazza|pra[çc]a/i], ['viewpoint', /viewpoint|mirador|miradouro|belv/i]];
const kindByName = (n) => KIND_WORDS.find(([, re]) => re.test(n))?.[0] ?? 'attraction';
const sameName = (a, b) => { const [x, y] = [words(a), words(b)]; return x.length > 0 && y.length > 0 && (x.every((w) => y.includes(w)) || y.every((w) => x.includes(w))); };

// Bâtiments : sans prix ni horaires, rien ne dit qu'on y entre. Les noms anglais et locaux servent quand la description manque.
const BUILDING = /palais|palace|palac|palazz|h[ôo]tel|b[âa]timent|building|edifi|f[áa]bri|usine|\btours?\b|tower|\btorre|universit|\bparle|assembl|mairie|city hall|si[èe]ge|gratte-ciel|skyscraper|manoir|\bvilla\b/i;
// Langue des panneaux, pour retrouver sur place un lieu dont le nom est traduit.
const LANG_OF = { es: 'es', mx: 'es', ar: 'es', cl: 'es', co: 'es', pe: 'es', pt: 'pt', br: 'pt', it: 'it', de: 'de', at: 'de', nl: 'nl', gb: 'en', us: 'en', ie: 'en', au: 'en', nz: 'en', dk: 'da', se: 'sv', no: 'nb', pl: 'pl', cz: 'cs', hu: 'hu', ro: 'ro', hr: 'hr', gr: 'el', tr: 'tr', jp: 'ja' };
const WEEK = { Q132: 0, Q105: 1, Q127: 2, Q128: 3, Q129: 4, Q130: 5, Q131: 6 };

/** Jours de fermeture, fermeture au public et nom local, selon Wikidata. */
async function fetchFacts(places, lang) {
  const ids = places.filter((p) => /^Q\d+$/.test(p.id)).sort((a, b) => b.links - a.links).slice(0, 400).map((p) => `wd:${p.id}`).join(' ');
  if (!ids) return new Map();
  const data = await sparql(`SELECT ?i (GROUP_CONCAT(DISTINCT STRAFTER(STR(?o), "entity/"); separator=" ") AS ?off) (GROUP_CONCAT(DISTINCT ?u; separator="|") AS ?use) (SAMPLE(?n) AS ?local) WHERE { VALUES ?i { ${ids} }
OPTIONAL { ?i wdt:P3026 ?o. } OPTIONAL { ?i wdt:P5817 ?s. ?s rdfs:label ?u. FILTER(LANG(?u) = "en") }${lang ? ` OPTIONAL { ?i rdfs:label ?n. FILTER(LANG(?n) = "${lang}") }` : ''} } GROUP BY ?i`, false);
  return new Map(data.results.bindings.map((b) => [b.i.value.split('/').pop(), {
    off: (b.off?.value ?? '').split(' ').map((q) => WEEK[q]).filter((d) => d != null),
    shut: /closed/.test(b.use?.value ?? ''), local: (b.local?.value ?? '').replace(/ \([^)]*\)$/, '').replace(/^./, (c) => c.toUpperCase()),
  }]));
}

/** Couples [partie, ensemble] entre ces lieux : la Giralda fait partie de la cathédrale. */
async function fetchParts(places) {
  const ids = places.filter((p) => /^Q\d+$/.test(p.id) && p.links >= 3).map((p) => p.id).slice(0, 400);
  const known = new Set(ids);
  const data = await sparql(`SELECT DISTINCT ?a ?b WHERE { VALUES ?a { ${ids.map((q) => `wd:${q}`).join(' ')} } ?a wdt:P361|wdt:P276 ?b. }`, false);
  return data.results.bindings.map((b) => [b.a.value.split('/').pop(), b.b.value.split('/').pop()]).filter(([, b]) => known.has(b));
}

/** Quartiers autour du centre, avec leurs noms ; seuls ceux que le guide met en avant seront retenus. */
async function fetchHoods({ lat, lon }, radius) {
  const data = await sparql(`SELECT ?i (SAMPLE(?c) AS ?at) (SAMPLE(?s) AS ?n) (GROUP_CONCAT(DISTINCT ?x; separator="|") AS ?names) ${INFO} WHERE {
SERVICE wikibase:around { ?i wdt:P625 ?c. bd:serviceParam wikibase:center "Point(${lon.toFixed(4)} ${lat.toFixed(4)})"^^geo:wktLiteral; wikibase:radius "${Math.min(4, radius / 1000)}". }
VALUES ?t { wd:Q123705 wd:Q2983893 wd:Q75135432 wd:Q1523821 wd:Q3240715 wd:Q287414 } ?i wdt:P31/wdt:P279? ?t; wikibase:sitelinks ?s; rdfs:label ?x. FILTER(?s >= 2 && ?s <= 100 && LANG(?x) IN ("fr", "en", "es", "it", "pt", "de"))
${INFO_WHERE}
} GROUP BY ?i`, false); // simple complément : pas de second essai qui ferait attendre
  return data.results.bindings.map((b) => {
    const [x, y] = b.at.value.match(/-?[\d.]+/g).map(Number);
    const id = b.i.value.split('/').pop();
    const names = b.names.value.split('|');
    return { ...infoOf(b, names[0]), id, lat: y, lon: x, cat: 'hood', names, hours: '', web: '', fee: '' };
  });
}

/** Station de métro, tram ou train la plus proche (1,2 km), seulement si Wikidata la déclare en service : les projets y figurent aussi. */
export async function fetchStation(spot) {
  const data = await sparql(`SELECT ?i (SAMPLE(?c) AS ?at) (GROUP_CONCAT(DISTINCT STRAFTER(STR(?t), "entity/"); separator=" ") AS ?types) (SAMPLE(?lf) AS ?l) (SAMPLE(?lx) AS ?l2) WHERE {
SERVICE wikibase:around { ?i wdt:P625 ?c. bd:serviceParam wikibase:center "Point(${spot.lon.toFixed(5)} ${spot.lat.toFixed(5)})"^^geo:wktLiteral; wikibase:radius "1.2". }
?i wdt:P5817 wd:Q55654238; wdt:P31 ?x. ?x wdt:P279* ?t. VALUES ?t { wd:Q928830 wd:Q2175765 wd:Q55488 }
OPTIONAL { ?i rdfs:label ?lf. FILTER(LANG(?lf)="fr") } OPTIONAL { ?i rdfs:label ?lx. FILTER(LANG(?lx) IN ("en", "es", "it", "pt", "de", "mul")) }
FILTER NOT EXISTS { ?i wdt:P3999 [] } FILTER NOT EXISTS { ?i wdt:P576 [] }
} GROUP BY ?i`);
  const found = data.results.bindings.flatMap((b) => {
    const [lon, lat] = b.at.value.match(/-?[\d.]+/g).map(Number);
    const name = (b.l?.value || b.l2?.value || '').replace(/^(Estación|Estação|Stazione|Station|Gare) (de |do |da |di |du |)/i, '').replace(/ (metro |railway |tube |underground )?station$/i, '');
    const kind = b.types.value.includes('Q928830') ? 'métro' : b.types.value.includes('Q2175765') ? 'tram' : 'train';
    return name ? [{ name, kind, min: Math.max(1, Math.round((meters(spot, { lat, lon }) * 1.3) / 75)) }] : [];
  }).sort((a, b) => a.min - b.min);
  return found[0] ?? { none: true };
}

export function foodQuery(spots) {
  const parts = spots.map(({ lat, lon, type }) => {
    const a = `(around:450,${lat.toFixed(4)},${lon.toFixed(4)})[name][!brand]`;
    return type === 'lunch' ? `nwr${a}[amenity=restaurant];\nnwr${a}[amenity~"^(bar|pub|cafe)$"][cuisine];\nnwr${a}[amenity~"^(bar|pub)$"][food=yes];`
      : `nwr${a}[amenity~"^(cafe|ice_cream)$"];\nnwr${a}[shop=pastry];\nnwr${a}[amenity~"^(bar|pub)$"][outdoor_seating][outdoor_seating!=no];`;
  });
  return `[out:json][timeout:25];\n(\n${parts.join('\n')}\n);\nout tags center 3000;`;
}

/** Restaurants et cafés autour des pauses, par petits lots. */
export async function fetchFood(spots) {
  const out = [];
  for (let i = 0; i < spots.length; i += 6) out.push(...toFood(await overpass(foodQuery(spots.slice(i, i + 6)))));
  return out;
}

/** Sites officiels de ces lieux (identifiants Wikidata) : { id: adresse }. */
export async function fetchSites(ids) {
  const data = await sparql(`SELECT ?i (SAMPLE(?u) AS ?w) WHERE { VALUES ?i { ${ids.map((q) => `wd:${q}`).join(' ')} } ?i wdt:P856 ?u. } GROUP BY ?i`);
  return Object.fromEntries(data.results.bindings.map((b) => [b.i.value.split('/').pop(), webUrl(b.w?.value)]).filter(([, u]) => u));
}

/** Résumé Wikipédia d'un lieu, à la demande. */
export async function fetchSummary(wiki) {
  if (!wiki) return '';
  const title = wiki.split('/wiki/')[1];
  const d = await getJson(`https://fr.wikipedia.org/api/rest_v1/page/summary/${title}`, {}, 10000);
  return d.extract || '';
}
