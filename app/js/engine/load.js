// Charge d'entraînement : course + futsal + arbitrage, comparée semaine (aiguë) / mois (chronique).
// Ratio aigu/chronique (Gabbett) : 0,8–1,3 zone optimale ; > 1,5 risque de blessure nettement accru.

import { addDays, daysBetween } from './dates.js';

const RPE_SCALE = 0.45; // 60 min de futsal « Correct » (RPE 6) ≈ 160, de l'ordre de la charge Garmin d'un match
export const FEEL_RPE = { easy: 4, ok: 6, hard: 8 };

/** Sports notés à la main avec une durée (pas d'activité Garmin) → pseudo-activités pour la charge. */
export function manualActivities(plan, log) {
  return plan.weeks.flatMap((w) => w.sessions)
    .map((s) => ({ s, e: log[s.id] }))
    .filter(({ e }) => e?.done && e.sportMin > 0 && e.source !== 'garmin')
    .map(({ s, e }) => ({ id: `manual-${s.id}`, date: s.date, durationSec: e.sportMin * 60, rpe: FEEL_RPE[e.feel] ?? 6 }));
}

/** Sports libres ajoutés à la main (arbitrage/futsal/basket un jour donné) → pseudo-activités pour la charge. */
export function extraSportActivities(extraSports = []) {
  return extraSports
    .filter((x) => x.done && x.sportMin > 0)
    .map((x) => ({ id: `xsport-${x.date}-${x.kind}`, date: x.date, durationSec: x.sportMin * 60, rpe: FEEL_RPE[x.feel] ?? 6 }));
}

/** Séances de muscu notées (phase 2) → pseudo-activités pour la charge (même méthode RPE que les sports). */
export function muscuActivities(muscu) {
  return (muscu?.log ?? [])
    .filter((x) => x.done && x.min > 0)
    .map((x) => ({ id: `muscu-${x.date}`, date: x.date, durationSec: x.min * 60, rpe: FEEL_RPE[x.feel] ?? 6 }));
}

/** Classe une activité Garmin (hors course/muscu) en genre de sport de l'app, ou null si non reconnu. */
export function watchSportKind(type) {
  const s = String(type || '').toLowerCase();
  if (/run|cours|jog|trail|tread/.test(s)) return null; // course : gérée par applyActivities
  if (/strength|muscu|weight|renfo/.test(s)) return null; // muscu : gérée à part
  if (/basket/.test(s)) return 'referee';
  if (/futsal|indoor.?soccer|soccer|foot/.test(s)) return 'futsal';
  if (/hiit|interval|cardio|bootcamp|crossfit|metcon/.test(s)) return 'hiit';
  return null;
}

/** Activités Garmin reconnues comme sports (arbitrage/futsal/HIIT) → pour l'affichage de la semaine. */
export function watchSports(acts = []) {
  const list = Array.isArray(acts) ? acts : Object.values(acts);
  return list
    .map((a) => ({ a, kind: watchSportKind(a.type) }))
    .filter(({ kind }) => kind)
    .map(({ a, kind }) => ({ date: a.date, kind, durationSec: a.durationSec, trainingLoad: a.trainingLoad, avgHr: a.avgHr, name: a.name, source: 'garmin' }));
}

const RUNNING = /run|cours|jog|trail|tread/i;

/**
 * Cœur mesuré trop bas pour être vrai : une course ou un sport d'au moins 15 min dont la moyenne reste sous
 * 30 % de la réserve (l'effort d'une marche). La ceinture a décroché, et charge et calories sont sous-estimées.
 */
export function hrSuspect(a, hr) {
  if (!a?.avgHr || !hr?.maxHr || (a.durationSec ?? 0) < 15 * 60) return false;
  if (!watchSportKind(a.type) && !RUNNING.test(a.type ?? '')) return false;
  return hr.restHr && hr.maxHr > hr.restHr ? (a.avgHr - hr.restHr) / (hr.maxHr - hr.restHr) < 0.3 : a.avgHr / hr.maxHr < 0.5;
}

/**
 * Remplace la charge Garmin des activités au cœur incohérent par durée × ressenti (Foster), comme pour un sport noté
 * sans montre. Corrigée à la source : tous les écrans et la sauvegarde lue par le coach voient la même valeur.
 * La valeur de Garmin est gardée dans `garminLoad` ; sans ressenti, on compte « Correct ». Jamais plus bas que Garmin.
 */
export function checkLoads(st) {
  for (const [id, a] of Object.entries(st.acts ?? {})) {
    const raw = a.hrSuspect ? a.garminLoad : a.trainingLoad;
    if (!hrSuspect(a, st.hr)) {
      if (a.hrSuspect) { const { hrSuspect: _s, garminLoad, ...rest } = a; st.acts[id] = { ...rest, trainingLoad: garminLoad }; }
      continue;
    }
    const e = st.log?.[st.known?.[id]] ?? st.log?.[`act-${id}`];
    const load = Math.round((a.durationSec / 60) * (FEEL_RPE[e?.feel] ?? FEEL_RPE.ok) * RPE_SCALE);
    st.acts[id] = { ...a, hrSuspect: true, garminLoad: raw, trainingLoad: Math.max(load, raw ?? 0) };
  }
  return st;
}

/** Charge d'une activité : celle calculée par Garmin, sinon TRIMP de Banister, sinon durée × intensité moyenne. */
export function activityLoad(a, hr) {
  if (a.trainingLoad) return a.trainingLoad;
  // Sport noté à la main (sans montre) : méthode RPE de Foster (durée × effort perçu), ramenée à l'échelle Garmin.
  if (a.rpe) return Math.round(((a.durationSec ?? 0) / 60) * a.rpe * RPE_SCALE);
  const min = (a.durationSec ?? 0) / 60;
  if (a.avgHr && hr?.maxHr && hr?.restHr && hr.maxHr > hr.restHr) {
    const x = Math.min(1, Math.max(0, (a.avgHr - hr.restHr) / (hr.maxHr - hr.restHr)));
    return Math.round(min * x * 0.64 * Math.exp(1.92 * x));
  }
  return Math.round(min * 0.8);
}

/**
 * @param acts activités Garmin [{date, durationSec, avgHr, trainingLoad}]
 * @returns { acute, chronic, ratio, zone: 'low'|'optimal'|'elevated'|'high'|null, enoughData }
 */
export function loadStatus(acts, today, hr) {
  const inRange = (a, days) => a.date > addDays(today, -days) && a.date <= today;
  const sum = (days) => acts.filter((a) => inRange(a, days)).reduce((s, a) => s + activityLoad(a, hr), 0);
  const acute = sum(7);
  const chronic = sum(28) / 4;
  const first = acts.map((a) => a.date).sort()[0];
  const enoughData = !!first && daysBetween(first, today) >= 14 && chronic > 0;
  if (!enoughData) return { acute, chronic: Math.round(chronic), ratio: null, zone: null, enoughData };
  const ratio = acute / chronic;
  const zone = ratio < 0.8 ? 'low' : ratio <= 1.3 ? 'optimal' : ratio <= 1.5 ? 'elevated' : 'high';
  return { acute, chronic: Math.round(chronic), ratio: Math.round(ratio * 100) / 100, zone, enoughData };
}

export const LOAD_LABELS = {
  low: 'en baisse',
  optimal: 'zone optimale',
  elevated: 'élevée',
  high: 'trop élevée',
};

/**
 * Évolution de la « forme » (charge chronique) et de la fatigue (charge aiguë) dans le temps.
 * Un point par semaine, sur les N dernières semaines, seulement là où il y a assez d'historique.
 * @returns [{ date, fitness, fatigue, ratio, zone }]
 */
export function loadTrend(acts, today, hr, { weeks = 12 } = {}) {
  const pts = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const d = addDays(today, -w * 7);
    const st = loadStatus(acts.filter((a) => a.date <= d), d, hr);
    if (st.enoughData) pts.push({ date: d, fitness: st.chronic, fatigue: st.acute, ratio: st.ratio, zone: st.zone });
  }
  return pts;
}
