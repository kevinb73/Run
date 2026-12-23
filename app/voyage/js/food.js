// Idées pour manger : où chercher (points de pause) et comment trier. Fonctions pures, testées dans tests/voyage.test.mjs.
// OpenStreetMap ne contient ni avis ni prix : on ne trie que sur des faits vérifiables, sans jamais prétendre noter la qualité.
import { meters } from './engine.js';
import { visitState } from './hours.js';

// Cuisine du pays, par code pays.
const LOCAL = {
  es: 'spanish|tapas|andalusian|basque|catalan|galician|paella', pt: 'portuguese|petiscos|bacalhau', fr: 'french|crepe|lyonnaise|bistro|savoyard|breton',
  it: 'italian|pizza|pasta|roman|sicilian|neapolitan|venetian|tuscan', gr: 'greek|souvlaki', gb: 'british|english|scottish|welsh|fish_and_chips|pie', ie: 'irish',
  de: 'german|bavarian|swabian|currywurst', at: 'austrian|viennese', be: 'belgian|friture', nl: 'dutch', ch: 'swiss|fondue', ma: 'moroccan|tajine|couscous',
  tn: 'tunisian|couscous', tr: 'turkish|kebab|meze', hr: 'croatian|dalmatian', cz: 'czech|bohemian', pl: 'polish', hu: 'hungarian', dk: 'danish|smorrebrod', se: 'swedish',
  no: 'norwegian', jp: 'japanese|sushi|ramen|udon|soba|izakaya', th: 'thai', vn: 'vietnamese', kr: 'korean', cn: 'chinese|cantonese', in: 'indian', mx: 'mexican|tacos',
  us: 'american|burger|barbecue|diner', lb: 'lebanese', mt: 'maltese', ro: 'romanian', bg: 'bulgarian',
};
const TYPICAL = /regional|local|traditional|tapas/;
const GENERIC = /burger|pizza|kebab|american|sandwich|international|chicken|steak_house|sushi/;
const CUISINES = {
  tapas: 'Tapas', spanish: 'Cuisine espagnole', andalusian: 'Cuisine andalouse', portuguese: 'Cuisine portugaise', french: 'Cuisine française', italian: 'Cuisine italienne',
  greek: 'Cuisine grecque', british: 'Cuisine britannique', moroccan: 'Cuisine marocaine', turkish: 'Cuisine turque', japanese: 'Cuisine japonaise', indian: 'Cuisine indienne',
  thai: 'Cuisine thaïe', vietnamese: 'Cuisine vietnamienne', chinese: 'Cuisine chinoise', mexican: 'Cuisine mexicaine', lebanese: 'Cuisine libanaise', german: 'Cuisine allemande',
  regional: 'Cuisine régionale', local: 'Cuisine locale', mediterranean: 'Cuisine méditerranéenne', seafood: 'Poissons et fruits de mer', fish: 'Poissons', pizza: 'Pizzeria',
  vegetarian: 'Végétarien', vegan: 'Végan', crepe: 'Crêperie', sushi: 'Sushi', burger: 'Burgers', ice_cream: 'Glaces', cake: 'Pâtisseries', coffee_shop: 'Café', asian: 'Cuisine asiatique',
};
const KINDS = { restaurant: 'Restaurant', cafe: 'Café', bar: 'Bar', pub: 'Pub', ice_cream: 'Glacier', bakery: 'Boulangerie', pastry: 'Pâtisserie' };

export const spotKey = (p) => `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`;

/** Pauses d'une journée déjà calculée : { lunch, snack }, chacune avec son lieu et son heure. */
export function breaks(plan, hotel) {
  const out = {};
  let at = hotel;
  for (const x of plan.items) {
    if (x.type === 'stop') at = x.p;
    else out[x.type] = { lat: at.lat, lon: at.lon, at: x.at, dur: x.dur, key: `${x.type}:${spotKey(at)}` };
  }
  return out;
}

/** Réponse OSM → adresses compactes, sans chaînes ni lieux fermés. */
export function toFood(elements) {
  const seen = new Set();
  return elements.flatMap((e) => {
    const t = e.tags || {};
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    const kind = KINDS[t.amenity] ? t.amenity : KINDS[t.shop] ? t.shop : '';
    const id = `${e.type[0]}${e.id}`;
    if (lat == null || !t.name || !kind || seen.has(id) || t.brand || t['brand:wikidata'] || t.disused === 'yes' || /^(private|no)$/.test(t.access || '')) return [];
    seen.add(id);
    const web = t.website || t['contact:website'] || '';
    return [{
      id, name: t.name, lat, lon, kind, cuisine: (t.cuisine || '').toLowerCase(), hours: t.opening_hours || '', terrace: t.outdoor_seating === 'yes' || /^(terrace|sidewalk|garden|patio)$/.test(t.outdoor_seating || ''),
      food: kind === 'restaurant' || !!t.cuisine || t.food === 'yes', filled: (t.opening_hours ? 1 : 0) + (web || t.phone || t['contact:phone'] ? 1 : 0) + (t.check_date || t['check_date:opening_hours'] ? 1 : 0),
    }];
  });
}

/** Meilleures adresses pour une pause. `sights` : lieux très connus, autour desquels se concentrent les adresses à touristes. */
export function rankFood(list, type, spot, { country = '', weekday = null, sights = [], limit = 10 } = {}) {
  const local = LOCAL[country] ? new RegExp(`(?:^|;|_| )(?:${LOCAL[country]})(?:$|;|_| )`) : null;
  const names = new Set();
  return list.flatMap((p) => {
    const lunch = type === 'lunch';
    if (lunch ? !p.food || /^(ice_cream|bakery|pastry)$/.test(p.kind) : p.kind === 'restaurant' || (p.kind === 'bar' || p.kind === 'pub') && !p.terrace) return [];
    const m = meters(spot, p) * 1.3;
    if (m > 700) return [];
    const open = visitState(p.hours, weekday, spot.at + 5, 30).state;
    if (open === 'closed') return [];
    const isLocal = !!local?.test(p.cuisine) || TYPICAL.test(p.cuisine);
    const quiet = sights.every((s) => meters(s, p) > 150);
    const s = (lunch ? (isLocal ? 3 : GENERIC.test(p.cuisine) ? -2 : 0) : (p.terrace ? 3 : 0) + (/^(pastry|ice_cream|cafe)$/.test(p.kind) ? 1 : 0))
      + (lunch && p.terrace ? 0.5 : 0) + (quiet ? 1.5 : 0) + (open === 'open' ? 1.5 : 0) + p.filled * 0.5 - m / 300;
    return [{ ...p, m, open: open === 'open', local: isLocal, quiet: quiet && sights.length > 0, s }];
  }).sort((a, b) => b.s - a.s).filter((p) => { const k = p.name.toLowerCase(); return !names.has(k) && names.add(k); }).slice(0, limit);
}

/** Description factuelle, en français. */
export function foodLabel(p) {
  const c = p.cuisine.split(';').map((x) => CUISINES[x.trim()]).find(Boolean);
  return [c || KINDS[p.kind], p.terrace && 'terrasse', p.quiet && 'en retrait des grands sites', p.open && 'ouvert à cette heure'].filter(Boolean).join(', ');
}
