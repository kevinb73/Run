// Vue semaine unifiée : course + muscu + sports (notés ou importés de la montre), sur un seul écran,
// avec un repère de charge en haut pour éviter d'en empiler trop.
import { PHASES, SPORTS } from '../engine/plan.js';
import { currentWeek } from '../engine/adapt.js';
import { esc, dateLong, dateShort, pace } from '../format.js';
import { addDays, mondayOf, weekday } from '../engine/dates.js';
import { watchSports, LOAD_LABELS } from '../engine/load.js';
import { allSessions, DAY_LONG, DAY_SHORT, findSession, extraSportOn, iconOf, isRunType, sportIcon, state, today, view, weekOf } from '../core.js';
import { ICONS } from '../icons.js';
import { effortBar, num, planTabs } from '../ui.js';
import { QUALITY_TYPES } from '../engine/analysis.js';
import { editSheet, logSheet } from './session.js';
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

/** Séances qui demandent de la fraîcheur : elles ressortent dans la semaine et le programme. */
export const isHard = (s) => QUALITY_TYPES.includes(s.type) || ['long', 'race', 'test'].includes(s.type);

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
    items.push({ icon: iconOf(s), label: s.title, meta, status, href, main: isRunType(s) || s.type === 'sport', s, km: isRunType(s) ? e?.actualKm ?? s.km : 0,
      min: e?.sportMin ?? (e?.durationSec ? e.durationSec / 60 : s.min || 60), est: !e?.done && !s.min, hard: isRunType(s) && isHard(s) });
  }
  const place = coversRun ? ' · à la place de ta course' : '';
  // Sports enregistrés par la montre (arbitrage/futsal/HIIT).
  for (const w of ws) {
    items.push({ icon: sportIcon(w.kind), label: SPORTS[w.kind]?.label ?? 'Sport', meta: `${Math.round((w.durationSec ?? 0) / 60)} min · montre ✓${place}`, status: 'done', main: true, min: (w.durationSec ?? 0) / 60 });
  }
  // Sport noté à la main (sauf si la montre l'a déjà capté ce jour-là).
  if (xs && !ws.length) {
    items.push({ icon: sportIcon(xs.kind), label: SPORTS[xs.kind]?.label ?? 'Sport', meta: xs.done ? `${xs.sportMin ?? '?'} min · noté${place}` : 'prévu', status: xs.done ? 'done' : 'todo', attrs: `data-sport-date="${d}"`, main: true, min: xs.sportMin ?? 60, est: !xs.sportMin });
  }
  // Muscu : faite (notée) ou prévue (jour choisi).
  const m = state.muscu;
  const mLog = (m?.log ?? []).find((x) => x.date === d && x.done);
  if (mLog) items.push({ icon: sportIcon('muscu'), label: 'Muscu', meta: `${mLog.min} min · noté`, status: 'done', min: mLog.min, attrs: `data-muscu-date="${d}"` });
  else if (m?.enabled && (m.days ?? []).includes(weekday(d))) items.push({ icon: sportIcon('muscu'), label: 'Muscu', meta: 'prévue', status: d < t ? 'skip' : 'todo', min: 30, est: true, ...(d <= t ? { attrs: `data-muscu-date="${d}"` } : { href: '#/muscu' }) });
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

/** Le jour touché, en grand : la séance avec son profil d'effort et ses actions, puis le reste de la journée. */
function dayDetail(d, t) {
  const items = dayItems(d, t);
  const head = `<p class="eyebrow">${d === t ? 'Aujourd\'hui' : esc(dateLong(d))}</p>`;
  if (!items.length) return `<section class="card day-detail">${head}<h2 class="big">Repos</h2><p class="muted">Rien de prévu : la récupération fait partie de l'entraînement.</p></section>`;
  const main = items.find((it) => it.s && it.s.type !== 'strength' && it.status !== 'done');
  if (!main) return `<section class="card day-detail">${head}${items.map(dayItemRow).join('')}</section>`;
  const { s } = main;
  const E = weekOf(s.date)?.paces?.E;
  const stats = s.optional ? '' : `<div class="today-stats"><div><b>${num(s.km)}</b><span>km</span></div><div><b>${Math.round(s.min)}</b><span>min</span></div>${['easy', 'long'].includes(s.type) && E ? `<div><b>${pace(E[0])}–${pace(E[1])}</b><span>par km</span></div>` : ''}</div>`;
  return `<section class="card day-detail">
    <a class="today-link" href="${main.href}">${head}<h2 class="big">${esc(s.title)}</h2>
      ${main.status === 'skip' ? '<p class="muted">Sautée.</p>' : s.optional ? '<p class="muted">Facultatif</p>' : ''}
      ${effortBar(s.steps)}${stats}<span class="more-link">Voir le détail ${ICONS.next}</span></a>
    <div class="hero-actions">${d <= t && main.status !== 'skip' ? `<button class="btn primary" data-log="${s.id}">C'est fait</button>` : ''}<button class="btn" data-edit="${s.id}">Changer</button></div>
    ${items.filter((it) => it !== main).map(dayItemRow).join('')}
  </section>`;
}

const minLabel = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${String(Math.round(m % 60)).padStart(2, '0')}` : `${Math.round(m)}'`);

/** La semaine en colonnes : hauteur = durée, plein = fait. On voit d'un coup d'œil les jours lourds et les jours légers. */
function weekColumns(days, t, sel) {
  const perDay = days.map((d) => ({ d, items: dayItems(d, t) }));
  const total = (x) => x.items.reduce((a, it) => a + (it.min || 0), 0);
  const max = Math.max(60, ...perDay.map(total));
  return `<div class="cols">${perDay.map((x) => {
    const m = total(x);
    const main = x.items.find((it) => it.main) ?? x.items[0];
    return `<button type="button" class="col-day${x.d === t ? ' is-today' : ''}" data-col="${x.d}" aria-pressed="${x.d === sel}" aria-label="${esc(dateLong(x.d))} : ${esc(x.items.map((it) => it.label).join(', ') || 'repos')}">
      <span class="col-bars">${m ? `<small>${x.items.some((it) => it.est) ? '~' : ''}${minLabel(m)}</small>` : ''}${x.items.map((it) => `<i class="st-${it.status}${it.hard ? ' hard' : ''}" style="height:${Math.max(6, (it.min / max) * 88)}px"></i>`).join('') || '<i class="none"></i>'}</span>
      <span class="col-icon">${main ? main.icon : ''}</span><b>${DAY_SHORT[weekday(x.d)].slice(0, 1)}</b><span class="col-n">${Number(x.d.slice(8))}</span></button>`;
  }).join('')}</div>`;
}

let picked = null;

export function renderSemaine(arg) {
  const t = today();
  const weeks = state.plan.weeks;
  const wkToday = weekOf(t);
  const cur = wkToday ?? currentWeek(state.plan, t) ?? weeks[0];
  const week = (arg != null && arg !== '' && weeks[Number(arg)]) || cur;
  const isCur = week === cur;
  // La semaine du plan contient aujourd'hui par construction ; sinon on retombe sur la semaine calendaire
  // pour que « aujourd'hui » soit toujours présent.
  const start = isCur && !wkToday ? mondayOf(t) : week.start;
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  // Jour affiché : celui qu'on a touché, sinon aujourd'hui, sinon la première séance de la semaine.
  const sel = days.includes(picked) ? picked : days.includes(t) ? t : days.find((d) => dayItems(d, t).some((it) => it.main)) ?? days[0];
  const i = weeks.indexOf(week);
  const nav = (j, icon, label) => (weeks[j] ? `<a class="nav-btn" href="#/semaine/${j}" aria-label="${label}">${icon}</a>` : `<span class="nav-btn off">${icon}</span>`);
  view.innerHTML = `<h1 class="sr">Ma semaine</h1>${planTabs('semaine')}
    <div class="wk-nav">${nav(i - 1, ICONS.prev, 'Semaine précédente')}
      <div><strong>${isCur ? 'Cette semaine' : `Semaine ${week.index + 1}`}</strong>
      <small class="muted">${isCur ? `Semaine ${week.index + 1} · ` : `du ${esc(dateShort(week.start))} · `}${PHASES[week.phase].label}${week.recovery ? ' · allégée' : ''}</small></div>
      ${nav(i + 1, ICONS.next, 'Semaine suivante')}</div>
    <section class="card wk">${weekColumns(days, t, sel)}</section>
    ${dayDetail(sel, t)}
    ${isCur ? weekCountCard(t) + weekSportsCard(t) + loadBanner()
    : `<section class="card"><p><strong>${num(week.volumeKm)} km</strong> prévus sur ${week.sessions.filter((s) => !s.optional && isRunType(s)).length} courses.</p></section>
      <a class="btn" href="#/semaine">Revenir à cette semaine</a>`}`;
  view.querySelectorAll('[data-col]').forEach((b) => b.addEventListener('click', () => { picked = b.dataset.col; renderSemaine(arg); }));
  view.querySelector('[data-log]')?.addEventListener('click', (ev) => logSheet(findSession(ev.currentTarget.dataset.log)));
  view.querySelector('[data-edit]')?.addEventListener('click', (ev) => editSheet(findSession(ev.currentTarget.dataset.edit)));
  bindDayRows(view);
}
