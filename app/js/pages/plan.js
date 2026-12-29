import { PHASES } from '../engine/plan.js';
import { currentWeek, recentStats } from '../engine/adapt.js';
import { daysBetween, addDays } from '../engine/dates.js';
import { esc, dateShort, dateFull, duration, pace } from '../format.js';
import { DAY_LONG, fmtDays, onPause, sessionCard, state, today, view } from '../core.js';
import { pauseSheet } from '../care.js';
import { actionRow, num, planTabs } from '../ui.js';
import { daysSheet } from './profile.js';
import { doAdapt } from './today.js';

export function renderPlan(openIdx) {
  const t = today();
  const cur = currentWeek(state.plan, t);
  const upcoming = state.plan.weeks.find((w) => w.sessions.some((x) => x.date >= t)) ?? state.plan.weeks[0];
  const open = openIdx != null ? Number(openIdx) : (cur ?? upcoming).index;
  const phaseHead = (w) => `<div class="phase-head"><h2>${PHASES[w.phase].label}</h2><p>${esc(PHASES[w.phase].goal)}</p></div>`;
  const list = (weeks) => weeks.map((w, i) => {
    const done = w.sessions.filter((s) => !s.optional && state.log[s.id]?.done).length;
    return `${w.phase !== weeks[i - 1]?.phase ? phaseHead(w) : ''}<details class="week ${w === cur ? 'current' : ''}" ${w.index === open ? 'open' : ''} id="w${w.index}">
      <summary><span><strong>Semaine ${w.index + 1}</strong> <span class="muted">${esc(dateShort(w.start))}</span>${w.recovery ? ' <span class="badge">allégée</span>' : ''}${w.raceWeek ? ' <span class="badge race">course</span>' : ''}</span>
      <span class="muted">${num(w.volumeKm)} km${done ? ` · ${done}/${w.sessions.filter((s) => !s.optional).length} ✓` : ''}</span></summary>
      <div class="week-sessions">${w.sessions.map((s) => sessionCard(s)).join('')}</div>
    </details>`;
  }).join('');
  const past = state.plan.weeks.filter((w) => addDays(w.start, 7) <= t && w !== cur);
  const rest = state.plan.weeks.filter((w) => !past.includes(w));
  const p = state.plan;
  const fitness = p.mode === 'fitness';
  const stats = recentStats(p, state.log, t);
  const canAdapt = stats.done >= 3 && p.profile.fitnessGoal !== 'restart';
  view.innerHTML = `<h1 class="sr">Mon plan</h1>${planTabs('plan')}
    <section class="card goal-card">
      <div class="goal-big">${fitness ? `${(cur ?? upcoming).index + 1}<small>/${p.weeks.length}</small>` : `J-${daysBetween(t, p.profile.raceDate)}`}</div>
      <div><strong>${esc(p.raceLabel)}</strong><small class="muted">${fitness ? `${p.weeks.length} semaines` : `${esc(dateFull(p.profile.raceDate))} · ${p.weeks.length} semaines`}</small>
      <small class="muted">${fitness ? esc(p.goalText) : `Objectif ${duration(p.predictedGoalSec)} · ${pace(p.racePace)}/km`}</small></div>
      <div class="volume-chart" aria-label="Volume hebdomadaire">${volumeChart()}</div>
    </section>
    ${past.length ? `<details class="fold" ${past.some((w) => w.index === open) ? 'open' : ''}><summary>${past.length} semaine${past.length > 1 ? 's' : ''} terminée${past.length > 1 ? 's' : ''}</summary>${list(past)}</details>` : ''}
    ${list(rest)}
    <h2 class="section-title">Ajuster</h2>
    <section class="card rows">
      ${canAdapt ? actionRow({ icon: 'progress', title: 'Réajuster le plan', sub: `14 jours : ${Math.round((stats.completion ?? 0) * 100)} % des séances faites, ${Math.round(stats.hardShare * 100)} % ressenties dures`, attrs: 'id="adapt"' }) : ''}
      ${actionRow({ icon: 'plan', title: 'Modifier mes jours', sub: `Course ${fmtDays(p.profile.days)} · longue le ${DAY_LONG[p.profile.longRunDay]}`, attrs: 'id="plan-days"' })}
      ${onPause(t) ? '' : actionRow({ icon: 'pause', title: 'Faire une pause', sub: 'Maladie, blessure, vacances', attrs: 'id="plan-pause"' })}
    </section>
    ${p.warnings.map((w) => `<p class="muted small">${esc(w)}</p>`).join('')}`;
  view.querySelector('#adapt')?.addEventListener('click', () => doAdapt());
  view.querySelector('#plan-days').addEventListener('click', daysSheet);
  view.querySelector('#plan-pause')?.addEventListener('click', pauseSheet);
  if (openIdx != null) document.getElementById(`w${open}`)?.scrollIntoView({ block: 'center' });
}

export function volumeChart() {
  const weeks = state.plan.weeks;
  const max = Math.max(...weeks.map((w) => w.volumeKm));
  const cur = currentWeek(state.plan, today());
  return weeks.map((w) => `<a href="#/plan/${w.index}" class="bar phase-${w.phase} ${w === cur ? 'current' : ''}" style="height:${(w.volumeKm / max) * 100}%" title="S${w.index + 1} : ${w.volumeKm} km"></a>`).join('');
}
