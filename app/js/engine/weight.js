// Poids corporel : tendance et conséquences pour le coaching.
// Le poids vient de la table « pesees » (cockpit / Apple Santé), lu par le serveur — voir sync.js.
// Il sert à trois choses : juger le réalisme de l'objectif, nuancer le risque de blessure, et
// estimer les calories au vrai poids (au lieu d'un adulte ~75 kg codé en dur).

import { addDays, daysBetween } from './dates.js';

const fr1 = (n) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Poids le plus récent (kg) connu, ou null. */
export function latestWeightKg(weight) {
  const kg = weight?.latest?.kg;
  return typeof kg === 'number' ? kg : null;
}

/**
 * Tendance du poids sur ~`days` jours à partir de la dernière pesée.
 * @param history [{date:'YYYY-MM-DD', kg}] trié par date croissante
 * @returns null si < 2 points, sinon { from, to, deltaKg, perWeekKg|null, spanDays, dir:'down'|'up'|'stable' }
 */
export function weightTrend(history, { days = 30 } = {}) {
  const pts = (history ?? []).filter((p) => p && typeof p.kg === 'number' && typeof p.date === 'string');
  if (pts.length < 2) return null;
  const to = pts[pts.length - 1];
  const cutoff = addDays(to.date, -days);
  // Point d'ancrage : celui dont la date est la plus proche de « il y a `days` jours ».
  const from = pts.slice(0, -1).reduce((best, p) =>
    Math.abs(daysBetween(p.date, cutoff)) < Math.abs(daysBetween(best.date, cutoff)) ? p : best, pts[0]);
  if (from.date === to.date) return null;
  const spanDays = daysBetween(from.date, to.date);
  const deltaKg = Math.round((to.kg - from.kg) * 10) / 10;
  const perWeekKg = spanDays >= 7 ? Math.round((deltaKg / (spanDays / 7)) * 10) / 10 : null;
  const dir = deltaKg <= -0.4 ? 'down' : deltaKg >= 0.4 ? 'up' : 'stable';
  return { from, to, deltaKg, perWeekKg, spanDays, dir };
}

/**
 * Facteur d'ajustement des calories estimées (sans montre) selon le poids réel.
 * Référence 75 kg (le modèle kcal/min d'origine). Borné pour rester un ordre de grandeur raisonnable.
 */
export function kcalFactor(kg) {
  if (typeof kg !== 'number' || kg <= 0) return 1;
  return Math.min(1.8, Math.max(0.7, kg / 75));
}

/** Une ligne de coach reliant la tendance de poids à l'entraînement (ou null si pas assez de données). */
export function weightCoachLine(trend, { loadZone } = {}) {
  if (!trend) return null;
  const amt = Math.abs(trend.deltaKg);
  const span = trend.spanDays;
  if (trend.dir === 'down') {
    return `Poids en baisse (~${fr1(amt)} kg en ${span} j) 👍 — chaque kilo en moins, c'est moins d'impact à chaque foulée et des allures qui se rapprochent de ton objectif.`;
  }
  if (trend.dir === 'up') {
    if (loadZone === 'high' || loadZone === 'elevated') {
      return `Poids en légère hausse (~${fr1(amt)} kg en ${span} j) et charge élevée : deux raisons de ne pas forcer cette semaine. Garde le facile vraiment facile.`;
    }
    return `Poids en légère hausse (~${fr1(amt)} kg en ${span} j) — rien d'alarmant, mais garde un œil dessus : à l'entraînement, le poids compte autant que les séances.`;
  }
  return `Poids stable sur ${span} j. Régularité = la base ; c'est une bonne chose.`;
}
