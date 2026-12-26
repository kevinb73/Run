// Guide de voyage libre Wikivoyage : ce qui se visite vraiment, avec horaires et prix. Sert à classer les lieux, pas à les remplacer.
import { meters } from './engine.js';
import { hoursFor } from './hours.js';

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const SEE = /^(see|voir|a voir|voir aussi)$/;
const DO = /^(do|faire|a faire)$/;

/** Champs d'une fiche `{{see | name=… | lat=…}}`, en ignorant les barres des liens et modèles imbriqués. */
function fields(body) {
  const out = {};
  let depth = 0;
  let part = '';
  const push = () => { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).trim(); part = ''; };
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === '{{' || two === '[[') { depth++; part += two; i++; } else if (two === '}}' || two === ']]') { depth--; part += two; i++; } else if (body[i] === '|' && !depth) push(); else part += body[i];
  }
  push();
  return out;
}

const DAY = { mon: 'Mo', tue: 'Tu', tues: 'Tu', wed: 'We', thu: 'Th', thur: 'Th', thurs: 'Th', fri: 'Fr', sat: 'Sa', sun: 'Su', m: 'Mo', tu: 'Tu', w: 'We', th: 'Th', f: 'Fr', sa: 'Sa', su: 'Su' };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
const D = '(?:mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)[a-z]*';
const T = '\\d{1,2}:\\d{2} ?- ?\\d{1,2}:\\d{2}';

/**
 * Horaires du guide au format d'OpenStreetMap, pour le mois du séjour. Vide au moindre doute : mieux vaut « inconnu » que faux.
 * « Oct-Mar: Mon-Sat 10:00-18:00 » → « Mo-Sa 10:00-18:00 ».
 */
export function guideHours(text, month = null) {
  let s = (text || '').replace(/\[\[[^\]]*\|([^\]]*)\]\]/g, '$1').replace(/[–—]/g, '-').toLowerCase().replace(/\([^)]*last (?:entry|admission)[^)]*\)/g, '').replace(/\s+/g, ' ').trim().replace(/[.;]$/, '');
  if (!s || /[{<[(]/.test(s)) return '';
  const season = new RegExp(`(?:^|;) ?(?:\\d{1,2} )?(${MON}) ?- ?(?:\\d{1,2} )?(${MON}): ?`, 'g');
  const cuts = [...s.matchAll(season)];
  if (cuts.length) {
    if (month == null) return '';
    if (/\d{1,2} (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/.test(s)) return ''; // bascule en cours de mois
    const at = (m) => MONTHS.indexOf(m.slice(0, 3));
    if (cuts[0].index > 0) return '';
    const mine = cuts.findIndex((c) => { const [a, b] = [at(c[1]), at(c[2])]; return a <= b ? month >= a && month <= b : month >= a || month <= b; });
    if (mine < 0) return '';
    s = s.slice(cuts[mine].index + cuts[mine][0].length, cuts[mine + 1]?.index ?? s.length).trim();
  }
  s = s.replace(/public holidays?|holidays/g, '').replace(/ and |&/g, ' ').replace(/\s+/g, ' ');
  const rules = [];
  const item = new RegExp(`^[,; ]*(daily|every day|${D}(?:(?: ?- ?|,? ?)${D})*)?:? ?((?:${T})(?:, ?(?:${T}))*|closed)`);
  while (s.replace(/[,; ]/g, '')) {
    const m = item.exec(s);
    if (!m) return '';
    const times = m[2].replace(/ /g, '');
    if (!m[1] || /daily|every/.test(m[1])) { if (rules.length && !m[1]) return ''; rules.push(`Mo-Su ${times === 'closed' ? 'off' : times}`); } else {
      const days = m[1].replace(/ ?- ?/g, '-').split(/[, ]+/).filter(Boolean).map((r) => r.split('-').map((d) => DAY[d] ?? DAY[d.slice(0, 3)]));
      if (days.some((r) => r.some((d) => !d) || r.length > 2)) return '';
      rules.push(`${days.map((r) => r.join('-')).join(',')} ${times === 'closed' ? 'off' : times}`);
    }
    s = s.slice(m[0].length);
  }
  return rules.join('; ');
}

const priceOf = (s) => (!s ? '' : /^(free|gratuit)\b/i.test(s.trim()) ? 'Gratuit' : /[€$£¥]|\d/.test(s) ? 'Payant' : '');

const SHUT = /(?:temporarily|permanently|currently|indefinitely) closed|closed (?:its doors|for (?:\w+ ){0,2}(?:renovation|restoration|refurbishment|repair)|due to|until)|ferm[ée]e? (?:pour (?:travaux|r[ée]novation)|temporairement|d[ée]finitivement|jusqu)/i;
/** Fermeture annoncée et toujours en cours l'année du séjour : une réouverture passée ou prévue avant l'annule. */
export function isShut(text, year = null) {
  const m = SHUT.exec(text);
  if (!m || /re-?opened|rouvert/i.test(text)) return false;
  const back = /(?:until|re-?open\w*|jusqu\S*|r[ée]ouv\w*)[^.;]{0,40}?\b(20\d\d)\b/i.exec(text);
  return !back || !year || +back[1] >= year;
}

/** Lieux et quartiers cités dans les rubriques « À voir » et « À faire » d'une page du guide. */
export function parseGuide(wikitext, month = null, year = null) {
  const places = [];
  const bold = [];
  const parts = wikitext.split(/^==([^=].*?)==\s*$/m);
  for (let i = 1; i < parts.length; i += 2) {
    const title = plain(parts[i]);
    const see = SEE.test(title);
    const body = parts[i + 1];
    for (const m of body.matchAll(/^[*:#]+\s*'''([^'{}[\]]{3,50})'''/gm)) bold.push(m[1]);
    if (!see && !DO.test(title)) continue;
    for (const m of body.matchAll(/\{\{\s*(see|do|listing|marker|voir|faire)\s*\|/gi)) {
      let depth = 1;
      let end = m.index + m[0].length;
      const start = end;
      for (; end < body.length && depth; end++) { const two = body.slice(end, end + 2); if (two === '{{') { depth++; end++; } else if (two === '}}') { depth--; end++; } }
      const f = fields(body.slice(start, end - 2));
      const name = (f.name || f.nom || '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').trim();
      if (!name) continue;
      const [lat, lon] = [parseFloat(f.lat || f.latitude), parseFloat(f.long || f.longitude)];
      const text = f.content || f.description || '';
      const price = f.price || f.prix || '';
      places.push({
        name, alt: f.alt || '', q: /^Q\d+$/.test(f.wikidata || '') ? f.wikidata : '', lat: Number.isFinite(lat) ? lat : null, lon: Number.isFinite(lon) ? lon : null, see,
        hours: guideHours(f.hours || '', month), open: !!(f.hours || f.horaire || price), fee: priceOf(price), web: /^https?:\/\//.test(f.url || '') ? f.url : '', addr: (f.address || f.adresse || '').replace(/[[\]{}']/g, '').slice(0, 120),
        shut: isShut(`${f.hours || ''} ${text}`, year),
        has: [...text.matchAll(/(?:includes?|including|comprend|inclu[ts]?)[^.]{0,30}?'''([^']{3,40})'''/gi)].map((x) => x[1]),
      });
    }
  }
  return { places, bold };
}

/** Pages du guide autour de la ville (une ville peut y être découpée en quartiers), en une demande par langue. */
export async function fetchGuide({ lat, lon }, month = null, year = null) {
  const ask = async (lang) => {
    const url = `https://${lang}.wikivoyage.org/w/api.php?format=json&formatversion=2&origin=*&action=query&generator=geosearch&ggscoord=${lat.toFixed(4)}%7C${lon.toFixed(4)}&ggsradius=10000&ggslimit=30&prop=revisions&rvprop=content&rvslots=main`;
    for (let n = 0; ; n++) {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      const data = res.ok ? await res.json() : null;
      if (data?.query) return data.query.pages.map((p) => parseGuide(p.revisions?.[0]?.slots?.main?.content ?? '', lang === 'en' ? month : null, year));
      if (n) throw new Error('Wikivoyage');
      await new Promise((ok) => { setTimeout(ok, 2500); });
    }
  };
  const res = await Promise.allSettled([ask('en'), ask('fr')]);
  const pages = (r) => (r.status === 'fulfilled' ? r.value : []);
  return res.map((r) => ({ places: pages(r).flatMap((p) => p.places), bold: pages(r).flatMap((p) => p.bold) }));
}

const COMMON = /^(the|la|le|les|el|los|las|il|lo|de|des|del|della|di|du|da|do|dos|of|and|et|y|e|san|santa|saint|sainte|sao|plaza|place|piazza|praca|square|palacio|palais|palazzo|palace|museo|musee|museu|museum|iglesia|eglise|chiesa|igreja|church|casa|parc|park|parque|parco|jardin|jardins|calle|rue|via|city|seville|sevilla|real|royal|national|nacional|nationale)$/;
const key = (s) => plain(s).split(' ').filter((w) => w.length > 2 && !COMMON.test(w));
const alike = (a, b) => { const [x, y] = [key(a), key(b)]; return x.length > 0 && y.length > 0 && x.some((w) => y.includes(w)); };

/** Marque les lieux cités par le guide : `guide` = 2 dans les deux langues, 1 dans une seule. Horaires, prix et site complètent la carte. */
export function applyGuide(pool, [en, fr]) {
  const byId = new Map(pool.map((p) => [p.id, p]));
  const seen = [new Set(), new Set()];
  let listed = 0;
  [en, fr].forEach((g, k) => {
    for (const x of g.places) {
      const p = byId.get(x.q) ?? (x.lat == null ? null : pool.filter((c) => { const m = meters(c, x); return m < 40 || (m < 250 && (alike(c.name, x.name) || (x.alt && alike(c.name, x.alt)))); }).sort((a, b) => (alike(b.name, x.name) - alike(a.name, x.name)) || meters(a, x) - meters(b, x))[0]);
      if (!p || (!x.see && !x.q && meters(p, x) > 80)) continue;
      if (!seen[k].has(p.id)) { seen[k].add(p.id); listed++; }
      p.open ||= x.open;
      if (x.hours) {
        if (!p.hours) { p.hours = x.hours; p.soft = true; } // horaires de bénévoles : moins sûrs que la carte
        else if (!p.soft) { const off = [0, 1, 2, 3, 4, 5, 6].filter((d) => hoursFor(x.hours, d)?.length === 0 && hoursFor(p.hours, d)?.length); if (off.length) p.off = off; } // les deux sources se contredisent
      }
      p.shut ||= x.shut;
      p.fee ||= x.fee;
      p.web ||= x.web;
      p.addr ||= x.addr;
      if (x.has.length) p.has = [...(p.has ?? []), ...x.has];
    }
  });
  [en, fr].forEach((g, k) => { // « Jardin du Luxembourg » en gras, sans fiche : cité quand même, si le nom est exactement le même
    const names = new Set(g.bold.map(plain));
    for (const p of pool) if (!seen[k].has(p.id) && plain(p.name).includes(' ') && names.has(plain(p.name))) { seen[k].add(p.id); listed++; }
  });
  for (const p of pool) { const n = seen[0].has(p.id) + seen[1].has(p.id); if (n) p.guide = n; }
  return listed;
}

/** Quartiers que le guide met en avant : son nom y est écrit en gras ou a sa fiche. */
export function guideHoods(hoods, [en, fr]) {
  const bare = (s) => plain(s).replace(/^(?:barrio|bairro|quartier|quarter|rione|district|the|old)(?: (?:de|del|do|da|of|di))?(?: (?:la|el))? /, '').replace(/ (?:casco antiguo|district|quarter|neighbou?rhood)$/, '');
  const names = new Map([...en.bold, ...fr.bold, ...[...en.places, ...fr.places].map((p) => p.name)].map((n) => [bare(n), n]));
  const best = new Map();
  for (const h of hoods) {
    const k = [h.name, ...(h.names ?? [])].map(bare).find((n) => n.length > 3 && names.has(n));
    if (k && !(best.get(k)?.links >= h.links)) best.set(k, { ...h, name: h.name.toLowerCase().includes(names.get(k).toLowerCase()) ? names.get(k) : h.name });
  }
  return [...best.values()].map(({ names: _, ...h }) => ({ ...h, guide: 2 }));
}
