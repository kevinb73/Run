// Météo du séjour : prévisions Open-Meteo (sans clé), et échange de journées quand la pluie tombe sur les visites en plein air.
import { countDays, schedule, visitMinutes, weekdayOf, isoPlus, PACES } from './engine.js';

export const HORIZON = 16; // jours de prévision disponibles
export const RELIABLE = 7; // au-delà, une prévision jour par jour n'est qu'une tendance

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Réponse Open-Meteo → { '2027-06-04': { code, max, min, rain, mm } } ; un jour incomplet est ignoré. */
export function toForecast(data) {
  const d = data?.daily ?? {};
  return Object.fromEntries((d.time ?? []).flatMap((date, i) => {
    const [code, max, min] = [d.weather_code?.[i], d.temperature_2m_max?.[i], d.temperature_2m_min?.[i]].map(num);
    if (code == null || max == null || min == null) return [];
    return [[date, { code, max: Math.round(max), min: Math.round(min), rain: num(d.precipitation_probability_max?.[i]), mm: num(d.precipitation_sum?.[i]) ?? 0 }]];
  }));
}

/** Le séjour (ou ce qu'il en reste) touche-t-il la période prévisible ? */
export const forecastable = (trip, today) => !!trip.date && countDays(today, isoPlus(trip.date, trip.nbDays - 1)) >= 1 && countDays(today, trip.date) <= HORIZON;

/** Position arrondie au kilomètre : inutile d'envoyer l'adresse du logement. */
export async function fetchWeather(spot) {
  const q = new URLSearchParams({
    latitude: spot.lat.toFixed(2), longitude: spot.lon.toFixed(2), timezone: 'auto', forecast_days: HORIZON,
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum',
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`météo ${res.status}`);
  const days = toForecast(await res.json());
  if (!Object.keys(days).length) throw new Error('météo vide');
  return days;
}

/** Codes météo de l'OMM → icône et mot. */
export function sky(code) {
  if (code <= 1) return ['sun', 'Beau temps'];
  if (code === 2) return ['part', 'Éclaircies'];
  if (code <= 48) return ['cloud', code >= 45 ? 'Brouillard' : 'Couvert'];
  if (code >= 95) return ['storm', 'Orages'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['snow', 'Neige'];
  return ['rain', code >= 80 ? 'Averses' : code <= 57 ? 'Bruine' : 'Pluie'];
}

/** Vraie journée de pluie, pas trois gouttes : au moins 3 mm, et une probabilité d'au moins 55 % quand elle est connue. */
export const rainy = (w) => !!w && w.mm >= 3 && (w.rain == null || w.rain >= 55);

const OPEN_AIR = { park: 1, beach: 1, viewpoint: 1, square: 1, avenue: 1, hood: 1, street: 1, bridge: 1, mount: 1, ruins: 1, zoo: 1, fun: 1, monument: 0.7, attraction: 0.5, market: 0.4, custom: 0.5 };
/** Part du temps de visite passée dehors, de 0 à 1. */
export function outdoors(day) {
  const total = day.stops.reduce((s, p) => s + visitMinutes(p, day.pace), 0);
  return total ? day.stops.reduce((s, p) => s + visitMinutes(p, day.pace) * (OPEN_AIR[p.cat] ?? 0), 0) / total : 0;
}

/** Journée déplaçable : ni billet, ni heure fixée, ni excursion, ni horaires de vol. */
const movable = (t, i) => {
  const d = t.days[i];
  return d.stops.length > 0 && !d.stops.some((p) => p.booked || p.at != null || p.far)
    && !(i === 0 && t.firstStart != null && t.firstStart > PACES[d.pace].start) && !(i === t.nbDays - 1 && t.lastEnd != null && t.lastEnd < PACES[d.pace].end);
};
const closed = (t, d, i) => schedule(d, t.hotel, d.pace, weekdayOf(t.date, i)).items.filter((x) => x.warn).length;

export function swapDays(t, a, b) {
  const days = [...t.days];
  [days[a], days[b]] = [days[b], days[a]];
  return { ...t, days };
}

/** Jour sec avec lequel échanger la journée i, ou -1. L'échange ne doit créer aucune porte close. */
export function dryDay(t, i, forecast, today) {
  const at = (k) => forecast?.[isoPlus(t.date, k)];
  const soon = (k) => { const n = countDays(today, isoPlus(t.date, k)); return n >= 1 && n <= RELIABLE; };
  if (!t.date || !soon(i) || !rainy(at(i)) || !movable(t, i)) return -1;
  const wet = outdoors(t.days[i]);
  let best = -1;
  let least = wet - 0.25; // en dessous, l'échange ne change presque rien
  t.days.forEach((d, k) => {
    if (k === i || !soon(k) || !at(k) || rainy(at(k)) || !movable(t, k) || outdoors(d) > least || (best >= 0 && outdoors(d) === least)) return; // à égalité, le premier jour
    if (closed(t, d, i) + closed(t, t.days[i], k) > closed(t, d, k) + closed(t, t.days[i], i)) return;
    best = k;
    least = outdoors(d);
  });
  return best;
}
