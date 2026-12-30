import { PHASES } from '../engine/plan.js';
import { currentWeek, recentStats } from '../engine/adapt.js';
import { daysBetween, addDays } from '../engine/dates.js';
import { esc, dateLong, dateShort, dateFull, duration, pace } from '../format.js';
import { DAY_LONG, DAY_SHORT, fmtDays, onPause, runDone, sessionCard, showSheet, state, today, view } from '../core.js';
import { pauseSheet } from '../care.js';
import { actionRow, num, planTabs } from '../ui.js';
import { daysSheet } from './profile.js';
import { bindDayRows, doAdapt } from './today.js';
import { bindDay, dayCard, dayItemRow, dayItems, dayTile } from './semaine.js';
import { ICONS } from '../icons.js';
import { coreKm, splitRuns } from '../engine/runs.js';

/** Séances qui comptent (la course facultative est à part) et kilomètres de l'objectif. */
const counted = (w) => { const b = splitRuns(w, state.log, today(), runDone).bonus; return w.sessions.filter((s) => !s.optional && !b.includes(s)); };
const goalKm = (w) => coreKm(w, state.log, today(), runDone);

export function renderPlan(openIdx) {
  const t = today();
  const cur = currentWeek(state.plan, t);
  const upcoming = state.plan.weeks.find((w) => w.sessions.some((x) => x.date >= t)) ?? state.plan.weeks[0];
  const open = openIdx != null ? Number(openIdx) : (cur ?? upcoming).index;
  const weeks = state.plan.weeks;
  // Bande de phase au-dessus de ses semaines, puis une ligne par semaine : 7 jours, volume à droite.
  const grid = (list) => list.map((w, i) => {
    const runs = counted(w);
    const done = runs.filter((s) => state.log[s.id]?.done).length;
    const days = Array.from({ length: 7 }, (_, k) => addDays(w.start, k));
    const tag = w.raceWeek ? 'course' : w.recovery ? 'allégée' : done ? `${done}/${runs.length}` : 'km';
    return `${w.phase !== list[i - 1]?.phase ? `<div class="cal-phase"><strong>${PHASES[w.phase].label}</strong><small>${esc(PHASES[w.phase].goal)}</small></div>` : ''}
      <div class="cal-row${w === cur ? ' current' : ''}" id="w${w.index}">
        <button type="button" class="cal-wk" data-week="${w.index}" aria-expanded="false" aria-label="Semaine ${w.index + 1}, du ${esc(dateShort(w.start))}, ${num(goalKm(w))} km"><b>S${w.index + 1}</b><small>${Number(w.start.slice(8))}/${w.start.slice(5, 7)}</small></button>
        ${days.map((d) => dayCell(d, t)).join('')}
        <span class="cal-km${w.raceWeek ? ' race' : ''}"><b>${num(goalKm(w))}</b><small>${tag}</small></span>
      </div>`;
  }).join('');
  const past = weeks.filter((w) => addDays(w.start, 7) <= t && w !== cur);
  // La semaine en cours se lit sans rien toucher ; les autres restent sur une ligne.
  const lead = cur ?? upcoming;
  const leadRuns = counted(lead);
  const leadDone = leadRuns.filter((s) => state.log[s.id]?.done).length;
  const leadDays = Array.from({ length: 7 }, (_, k) => addDays(lead.start, k)).filter((d) => dayItems(d, t).length);
  const next = weeks.filter((w) => !past.includes(w) && w !== lead);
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
    <section class="lead-week" id="w${lead.index}">
      <a class="lead-head" href="#/semaine/${lead.index}"><span><strong>${lead === cur ? 'Cette semaine' : `Semaine ${lead.index + 1}`}</strong><small class="muted">S${lead.index + 1} · ${esc(PHASES[lead.phase].label)}${lead.recovery ? ' · allégée' : ''}</small></span><span class="lead-km"><strong>${num(goalKm(lead))} km</strong><small class="muted">${leadDone}/${leadRuns.length} faites</small></span></a>
      <div class="mosaic">${leadDays.map((d) => dayTile(d, t)).join('')}</div>
    </section>
    <h2 class="section-title">Les semaines suivantes</h2>
    <section class="card cal">
      <div class="cal-row cal-head"><span></span>${DAY_SHORT.map((d) => `<small>${d.slice(0, 1)}</small>`).join('')}<small>km</small></div>
      ${grid(next)}
      ${past.length ? `<details class="fold" ${past.some((w) => w.index === open && openIdx != null) ? 'open' : ''}><summary>${past.length} semaine${past.length > 1 ? 's' : ''} terminée${past.length > 1 ? 's' : ''}</summary>${grid(past)}</details>` : ''}
      <p class="cal-legend muted small"><span><i class="cal-dot done">${ICONS.check}</i>fait</span><span><i class="cal-dot hard"></i>séance clé</span><span><i class="cal-dot"></i>facile</span></p>
    </section>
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
  view.querySelectorAll('[data-tile-day]').forEach((b) => b.addEventListener('click', () => showSheet(dayCard(b.dataset.tileDay, t), bindDay)));
  view.querySelectorAll('[data-cell]').forEach((b) => b.addEventListener('click', () => togglePanel(b, `<p class="eyebrow">${esc(dateLong(b.dataset.cell))}</p>${dayItems(b.dataset.cell, t).map(dayItemRow).join('') || '<p class="muted">Repos</p>'}`)));
  view.querySelectorAll('[data-week]').forEach((b) => b.addEventListener('click', () => {
    const w = weeks[Number(b.dataset.week)];
    togglePanel(b, `<p class="eyebrow">Semaine ${w.index + 1}, du ${esc(dateShort(w.start))}</p>${w.sessions.map((s) => sessionCard(s)).join('')}<a class="btn wide" href="#/semaine/${w.index}">Voir cette semaine en grand</a>`);
  }));
  if (openIdx != null) {
    const row = document.getElementById(`w${open}`);
    row?.querySelector('.cal-wk')?.click();
    row?.scrollIntoView({ block: 'center' });
  }
}

/** Une case du calendrier : l'activité principale du jour, un point si une autre s'y ajoute (renfo, muscu). */
function dayCell(d, t) {
  const items = dayItems(d, t);
  const main = items.find((it) => it.main) ?? items[0];
  const cls = ['cal-day', main ? `st-${main.status}` : 'st-rest', main?.hard ? 'hard' : '', main?.s?.type === 'race' ? 'race' : '', main && !main.main ? 'minor' : '', d === t ? 'is-today' : ''].filter(Boolean).join(' ');
  return `<button type="button" class="${cls}" data-cell="${d}" aria-expanded="false" aria-label="${esc(dateLong(d))} : ${esc(items.map((it) => it.label).join(', ') || 'repos')}"><span>${!main ? '' : main.status === 'done' ? ICONS.check : main.icon}</span>${items.length > 1 ? '<i></i>' : ''}</button>`;
}

/** Ouvre le détail juste sous la ligne touchée (un seul à la fois) ; un second appui le referme. */
function togglePanel(btn, html) {
  const wasOpen = btn.getAttribute('aria-expanded') === 'true';
  view.querySelector('.cal-panel')?.remove();
  view.querySelectorAll('.cal [aria-expanded=true]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  if (wasOpen) return;
  btn.setAttribute('aria-expanded', 'true');
  const panel = document.createElement('div');
  panel.className = 'cal-panel';
  panel.innerHTML = html;
  btn.closest('.cal-row').after(panel);
  bindDayRows(panel);
}

export function volumeChart() {
  const weeks = state.plan.weeks;
  const max = Math.max(...weeks.map((w) => goalKm(w)));
  const cur = currentWeek(state.plan, today());
  return weeks.map((w) => `<a href="#/plan/${w.index}" class="bar phase-${w.phase} ${w === cur ? 'current' : ''}" style="height:${(goalKm(w) / max) * 100}%" title="S${w.index + 1} : ${w.volumeKm} km"></a>`).join('');
}
