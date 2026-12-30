// Dates en français (fonctions pures). Les jours sont des chaînes AAAA-MM-JJ, au fuseau du téléphone.
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const day = (s) => new Date(`${s}T12:00:00`);
export const gap = (a, b) => Math.round((day(a) - day(b)) / 864e5);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const fmt = (o) => { const f = new Intl.DateTimeFormat('fr-FR', o); return (s) => f.format(day(s)).replace(/\b1 (?=\p{L})/u, '1er '); };
const long = fmt({ weekday: 'long', day: 'numeric', month: 'long' }), full = fmt({ day: 'numeric', month: 'long', year: 'numeric' }), short = fmt({ day: 'numeric', month: 'short' });

export function dayTitle(s, today) {
  const n = gap(today, s);
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return 'Hier';
  if (n === -1) return 'Demain';
  return cap(long(s)) + (s.slice(0, 4) !== today.slice(0, 4) && Math.abs(n) > 60 ? ` ${s.slice(0, 4)}` : '');
}
export const fullDate = full, shortDate = short;
export const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
export const span = (sec) => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
export function ago(isoTime, now) {
  const m = Math.max(0, Math.round((now - new Date(isoTime)) / 6e4));
  return m < 60 ? `il y a ${Math.max(1, m)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`;
}
