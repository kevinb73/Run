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

/** Horaires pour un jour de semaine : [[début, fin], …] en minutes, [] si fermé, null si inconnu. */
export function hoursFor(spec, weekday) {
  if (!spec || weekday == null) return null;
  const clean = spec.trim().replace(/\s*([,-])\s*/g, '$1').replace(/\s+/g, ' ');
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

/** Peut-on visiter à partir de `at` ? Il faut pouvoir y passer au moins les trois quarts du temps prévu. { state: 'open' | 'closed' | 'unknown', opensAt? } */
export function visitState(spec, weekday, at, dur) {
  const h = hoursFor(spec, weekday);
  if (!h) return { state: 'unknown' };
  if (h.some(([a, b]) => at >= a && at + Math.max(Math.min(dur, 30), dur * 0.75) <= b)) return { state: 'open' };
  const next = h.find(([a]) => a > at);
  return { state: 'closed', opensAt: next?.[0], allDay: h.length === 0 };
}
