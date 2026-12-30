// Objectif de la semaine : 2 courses, la 3e est un bonus.
//
// Avec 3 courses prévues, le socle est la sortie longue + une course courte. La 3e ajoute du volume quand on est frais ;
// la laisser de côté n'est ni une séance manquée, ni un malus dans le bilan. Une semaine avec un autre nombre de courses
// (2, 4 ou plus) et la semaine de la course restent telles quelles.
// Rien n'est écrit dans le plan : le socle se déduit de ce qui est fait, donc n'importe quelle course compte.

import { HARD_TYPES } from './reschedule.js';

export const CORE_RUNS = 2;

export const isPlannedRun = (s) => !s.optional && s.type !== 'sport' && s.type !== 'strength';

/**
 * @param isDone fonction optionnelle : séance considérée faite (par défaut, cochée dans le journal).
 * @returns { core: [séances qui comptent pour l'objectif], bonus: [courses facultatives] }
 */
export function splitRuns(week, log, today, isDone = (s) => !!log?.[s.id]?.done) {
  const runs = week.sessions.filter(isPlannedRun);
  const planned = runs.filter((s) => !s.bonus); // un footing ajouté à la main ne change pas l'objectif
  if (planned.length !== CORE_RUNS + 1 || week.raceWeek || runs.some((s) => s.type === 'race')) return { core: runs, bonus: [] };
  const rank = (s) => {
    if (isDone(s)) return 0;
    if (log?.[s.id]?.skipped) return 5;
    if (s.type === 'long') return 1;
    if (s.date < today) return 4;
    return HARD_TYPES.includes(s.type) ? 2 : 3;
  };
  const sorted = [...runs].sort((a, b) => rank(a) - rank(b) || a.date.localeCompare(b.date));
  const byDate = (a, b) => a.date.localeCompare(b.date);
  return { core: sorted.slice(0, CORE_RUNS).sort(byDate), bonus: sorted.slice(CORE_RUNS).sort(byDate) };
}

/** Identifiants des courses facultatives de tout le plan. */
export const bonusRunIds = (plan, log, today, isDone) => new Set(plan.weeks.flatMap((w) => splitRuns(w, log, today, isDone).bonus.map((s) => s.id)));

/** Kilomètres de l'objectif de la semaine (sans la course facultative). */
export function coreKm(week, log, today, isDone) {
  const { bonus } = splitRuns(week, log, today, isDone);
  return Math.round((week.volumeKm - bonus.reduce((a, s) => a + (s.km ?? 0), 0)) * 10) / 10;
}
