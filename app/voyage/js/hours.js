// Lecture prudente du format « opening_hours » d'OpenStreetMap.
// Principe : si une règle n'est pas comprise à 100 %, on répond « inconnu » (null) plutôt que d'inventer un horaire.
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']; // même index que Date.getDay()

function parseDays(txt) {
  const out = new Set();
  for (const part of txt.split(',')) {
    if (part === 'PH' || part === 'SH') continue;
    const [a, b] = part.split('-').map((d) => DAYS.indexOf(d));
    if (a < 0 || (part.includes('-') && !(b >= 0))) return null;
    if (b === undefined) { out.add(a); continue; }
    for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
  }
  return out;
}

function parseTimes(txt) {
  const out = [];
  for (const part of txt.split(',')) {
    const m = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/.exec(part);
    if (!m) return null;
    const from = +m[1] * 60 + +m[2];
    let to = +m[3] * 60 + +m[4];
    if (to <= from) to += 1440;
    out.push([from, to]);
  }
  return out;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DATE = `(?:${MONTHS.join('|')})(?: \\d{1,2})?`;
const SEASON = new RegExp(`^(${DATE}(?:-(?:${DATE}|\\d{1,2}))?(?:,${DATE}(?:-(?:${DATE}|\\d{1,2}))?)*)(?::? |:|$)(.*)$`);

/** Lieux à l'air libre, sans porte : des horaires inconnus n'y sont pas une information. */
export const freeAccess = (p) => /^(hood|avenue|square|bridge|viewpoint|custom)$/.test(p.cat) || (!p.fee && /\b(statue|quartier|rue|pont)\b/i.test(p.desc || ''));
const DAY_NAMES = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
/** Ce qu'on sait quand les horaires complets manquent : au moins le jour de fermeture. */
export const hoursGap = (p) => (p.off?.length ? `Fermé le ${p.off.map((d) => DAY_NAMES[d]).join(', le ')} d'après nos sources, horaires à vérifier` : freeAccess(p) ? '' : 'Horaires inconnus, à vérifier');

/**
 * Horaires valables à une date ('2027-03-10') : ne garde que les règles de la saison (« Oct-Mar: … »).
 * '' si une partie n'est pas comprise, 'off' si le lieu est fermé en cette saison.
 */
export function atDate(spec, date) {
  const clean = (spec || '').split('||')[0].replace(/"[^"]*"/g, '').replace(/\s*([,-])\s*/g, '$1').replace(/\s+/g, ' ').trim();
  const [, month, day] = (date || '').split('-').map(Number);
  const now = month * 100 + day;
  const at = (txt, end) => { const [m, d] = txt.split(' '); return (MONTHS.indexOf(m) + 1) * 100 + (d ? +d : end ? 31 : 1); };
  const out = [];
  let seasonal = false;
  for (const rule of clean.split(';').map((r) => r.trim()).filter(Boolean)) {
    if (/^(?:easter|PH|SH)\b(?!,)/.test(rule)) continue; // jours fériés seuls
    const m = SEASON.exec(rule);
    if (!m) { out.push(rule); continue; }
    if (!date) return '';
    const spans = m[1].split(',').map((x) => { const [a, b] = x.split('-'); return [at(a), b ? at(/^\d/.test(b) ? `${a.split(' ')[0]} ${b}` : b, true) : at(a, true)]; });
    if (spans.every(([a, b]) => a === b)) continue; // un jour précis (« Dec 25 off ») : pas une saison
    seasonal = true;
    if (spans.some(([a, b]) => (a <= b ? now >= a && now <= b : now >= a || now <= b))) out.push(m[2] || '24/7');
  }
  const res = out.join('; ');
  if (!res) return seasonal ? 'off' : '';
  return hoursFor(res, 1) ? res : '';
}

/** Horaires pour un jour de semaine : [[début, fin], …] en minutes, [] si fermé, null si inconnu. */
export function hoursFor(spec, weekday) {
  if (!spec || weekday == null) return null;
  const clean = spec.trim().replace(/\s*([,-])\s*/g, '$1').replace(/\s+/g, ' ')
    .replace(/(\d\d:\d\d|off),(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/g, '$1;');
  if (clean === '24/7') return [[0, 1440]];
  let result = null;
  let understood = false;
  for (const raw of clean.split(';').map((r) => r.trim()).filter(Boolean)) {
    if (/^(PH|SH)\b(?!,)/.test(raw)) continue; // jours fériés seuls : ignorés
    const m = /^(?:((?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)[A-Za-z,-]*) ?)?(.*)$/.exec(raw);
    const days = m[1] ? parseDays(m[1]) : new Set([0, 1, 2, 3, 4, 5, 6]);
    if (!days) return null;
    const closed = /^(off|closed)$/.test(m[2]);
    const times = closed ? [] : parseTimes(m[2]);
    if (!times) return null;
    understood = true;
    if (days.has(weekday)) result = times;
  }
  return understood ? (result ?? []) : null;
}

/** Peut-on visiter à partir de `at` ? Il faut pouvoir y passer presque tout le temps prévu : la dernière entrée précède la fermeture. { state: 'open' | 'closed' | 'unknown', opensAt? } */
export function visitState(spec, weekday, at, dur) {
  const h = hoursFor(spec, weekday);
  if (!h) return { state: 'unknown' };
  if (h.some(([a, b]) => at >= a && at + Math.max(Math.min(dur, 30), dur * 0.9) <= b)) return { state: 'open' };
  const next = h.find(([a]) => a > at);
  return { state: 'closed', opensAt: next?.[0], allDay: h.length === 0 };
}
