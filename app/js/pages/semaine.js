// Vue semaine unifiée : course + muscu + sports (notés ou importés de la montre), sur un seul écran,
// avec un repère de charge en haut pour éviter d'en empiler trop.
import { PHASES, SPORTS } from '../engine/plan.js';
import { currentWeek } from '../engine/adapt.js';
import { esc, dateShort } from '../format.js';
import { addDays, mondayOf, weekday } from '../engine/dates.js';
import { watchSports, LOAD_LABELS } from '../engine/load.js';
import { allSessions, DAY_LONG, extraSportOn, iconOf, isRunType, sportIcon, state, today, view, weekOf } from '../core.js';
import { ICONS } from '../icons.js';
import { num, planTabs } from '../ui.js';
import { bindDayRows, currentLoad, weekCountCard, weekSportsCard } from './today.js';

const ZONE = {
  low: { cls: '', txt: 'Tu peux pousser un peu si la forme suit.' },
  optimal: { cls: '', txt: 'Tu es au bon endroit.' },
  elevated: { cls: 'warn', txt: 'Surveille ta récup, évite d\'enchaîner les séances dures.' },
  high: { cls: 'warn', txt: 'Allège cette semaine (enlève une séance, pas la plus dure).' },
};

function loadBanner() {
  const l = currentLoad();
  if (!l.enoughData) {
    return `<section class="card"><p class="muted">Charge des 7 derniers jours : ${Math.round(l.acute)}. Le ratio sera fiable après ~2 semaines de données.</p></section>`;
  }
  const z = ZONE[l.zone] ?? ZONE.optimal;
  return `<section class="card ${z.cls}"><div class="row between"><h2>Charge ${LOAD_LABELS[l.zone]}</h2><span class="muted">ratio ${num(l.ratio, 2)}</span></div>
    <p class="muted">${z.txt}</p></section>`;
}

/** Tout ce qui est fait ou prévu un jour donné (course, renfo, muscu, sports), avec le lien ou l'action de chaque ligne. */
export function dayItems(d, t) {
  const items = [];
  const ws = watchSports(state.acts).filter((x) => x.date === d);
  const xs = extraSportOn(d);
  const sportDone = ws.length > 0 || !!(xs && xs.done);
  // Une course prévue ce jour, non faite mais « couverte » par un sport : le sport la remplace.
  const coversRun = sportDone && allSessions().some((x) => x.date === d && isRunType(x)
    && !state.log[x.id]?.done && !state.log[x.id]?.skipped);
  // Séances du plan (course, renfo) ce jour.
  for (const s of allSessions().filter((x) => x.date === d)) {
    const e = state.log[s.id];
    // Course non faite + sport fait ce jour → on ne l'affiche pas en double : le sport tient lieu de séance.
    if (isRunType(s) && !e?.done && !e?.skipped && sportDone) continue;
    const status = e?.done ? 'done' : e?.skipped ? 'skip' : d < t ? 'missed' : 'todo';
    const meta = s.type === 'strength' ? `~${s.min} min` : s.optional ? 'facultatif' : `${num(s.km)} km`;
    // Course faite → directement le récap ; sinon la fiche de la séance.
    const href = e?.done && isRunType(s) && !e.replacedBy ? `#/recap/${s.id}` : `#/session/${s.id}`;
    items.push({ icon: iconOf(s), label: s.title, meta, status, href, main: isRunType(s) || s.type === 'sport' });
  }
  const place = coversRun ? ' · à la place de ta course' : '';
  // Sports enregistrés par la montre (arbitrage/futsal/HIIT).
  for (const w of ws) {
    items.push({ icon: sportIcon(w.kind), label: SPORTS[w.kind]?.label ?? 'Sport', meta: `${Math.round((w.durationSec ?? 0) / 60)} min · montre ✓${place}`, status: 'done', main: true });
  }
  // Sport noté à la main (sauf si la montre l'a déjà capté ce jour-là).
  if (xs && !ws.length) {
    items.push({ icon: sportIcon(xs.kind), label: SPORTS[xs.kind]?.label ?? 'Sport', meta: xs.done ? `${xs.sportMin ?? '?'} min · noté${place}` : 'prévu', status: xs.done ? 'done' : 'todo', attrs: `data-sport-date="${d}"`, main: true });
  }
  // Muscu : faite (notée) ou prévue (jour choisi).
  const m = state.muscu;
  const mLog = (m?.log ?? []).find((x) => x.date === d && x.done);
  if (mLog) items.push({ icon: sportIcon('muscu'), label: 'Muscu', meta: `${mLog.min} min · noté`, status: 'done', attrs: `data-muscu-date="${d}"` });
  else if (m?.enabled && (m.days ?? []).includes(weekday(d))) items.push({ icon: sportIcon('muscu'), label: 'Muscu', meta: 'prévue', status: d < t ? 'skip' : 'todo', ...(d <= t ? { attrs: `data-muscu-date="${d}"` } : { href: '#/muscu' }) });
  return items;
}

const MARK = { done: ICONS.check, missed: '?', skip: '–' };

/** Une ligne touchable : la séance, son récap, ou la saisie rapide. */
export function dayItemRow(it) {
  const inner = `<span class="icon">${it.icon}</span><span class="wk-lbl"><span>${esc(it.label)}</span><small class="muted">${esc(it.meta)}</small></span>${MARK[it.status] ? `<span class="wk-mark">${MARK[it.status]}</span>` : ''}`;
  const cls = `wk-item st-${it.status}`;
  if (it.href) return `<a class="${cls}" href="${it.href}">${inner}</a>`;
  if (it.attrs) return `<button type="button" class="${cls}" ${it.attrs}>${inner}</button>`;
  return `<div class="${cls}">${inner}</div>`;
}

export function renderSemaine(arg) {
  const t = today();
  const weeks = state.plan.weeks;
  const wkToday = weekOf(t);
  const cur = wkToday ?? currentWeek(state.plan, t) ?? weeks[0];
  const week = (arg != null && arg !== '' && weeks[Number(arg)]) || cur;
  const isCur = week === cur;
  // La semaine du plan contient aujourd'hui par construction ; sinon on retombe sur la semaine calendaire
  // pour que la ligne « aujourd'hui » soit toujours présente.
  const start = isCur && !wkToday ? mondayOf(t) : week.start;
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const rows = days.map((d) => {
    const items = dayItems(d, t);
    return `<div class="wk-day ${d === t ? 'today' : ''}">
      <div class="wk-date"><strong>${DAY_LONG[weekday(d)].slice(0, 3)}</strong><span>${Number(d.slice(8))}</span></div>
      <div class="wk-items">${items.length ? items.map(dayItemRow).join('') : '<div class="wk-rest muted">Repos</div>'}</div>
    </div>`;
  }).join('');
  const i = weeks.indexOf(week);
  const nav = (j, icon, label) => (weeks[j] ? `<a class="nav-btn" href="#/semaine/${j}" aria-label="${label}">${icon}</a>` : `<span class="nav-btn off">${icon}</span>`);
  view.innerHTML = `<h1 class="sr">Ma semaine</h1>${planTabs('semaine')}
    <div class="wk-nav">${nav(i - 1, ICONS.prev, 'Semaine précédente')}
      <div><strong>${isCur ? 'Cette semaine' : `Semaine ${week.index + 1}`}</strong>
      <small class="muted">${isCur ? `Semaine ${week.index + 1} · ` : `du ${esc(dateShort(week.start))} · `}${PHASES[week.phase].label}${week.recovery ? ' · allégée' : ''}</small></div>
      ${nav(i + 1, ICONS.next, 'Semaine suivante')}</div>
    <section class="card wk">${rows}</section>
    ${isCur ? weekCountCard(t) + weekSportsCard(t) + loadBanner()
    : `<section class="card"><p><strong>${num(week.volumeKm)} km</strong> prévus sur ${week.sessions.filter((s) => !s.optional && isRunType(s)).length} courses.</p></section>
      <a class="btn" href="#/semaine">Revenir à cette semaine</a>`}`;
  bindDayRows(view);
}
