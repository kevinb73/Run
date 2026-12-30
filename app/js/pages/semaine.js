// Vue semaine unifiée : course + muscu + sports (notés ou importés de la montre), sur un seul écran,
// avec un repère de charge en haut pour éviter d'en empiler trop.
import { PHASES, SPORTS } from '../engine/plan.js';
import { currentWeek } from '../engine/adapt.js';
import { esc, dateLong, dateShort, pace } from '../format.js';
import { addDays, mondayOf, weekday } from '../engine/dates.js';
import { watchSportKind, LOAD_LABELS } from '../engine/load.js';
import { allSessions, bonusNote, isBonusRun, runDone, DAY_LONG, DAY_SHORT, findSession, extraSportOn, iconOf, isRunType, showSheet, sportIcon, state, today, view, weekOf } from '../core.js';
import { ICONS } from '../icons.js';
import { effortBar, num, planTabs } from '../ui.js';
import { coreKm, splitRuns } from '../engine/runs.js';
import { QUALITY_TYPES } from '../engine/analysis.js';
import { editSheet, logSheet } from './session.js';
import { bindDayRows, currentLoad, dayDots, weekCountCard, weekEffortCard } from './today.js';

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

/**
 * Sports faits un jour donné, sans doublon : une activité de la montre et la séance prévue qu'elle a cochée ne font qu'un.
 * `recapId` ouvre le récap (séance du plan, ou `act-…` pour une activité que rien ne prévoyait).
 */
export function sportsDone(d) {
  const acts = Object.values(state.acts).filter((a) => a.date === d && watchSportKind(a.type));
  const used = new Set();
  const make = (kind, a, e, s) => {
    const entry = { ...e, durationSec: a?.durationSec ?? e.durationSec ?? (e.sportMin ? e.sportMin * 60 : undefined), avgHr: a?.avgHr ?? e.avgHr, maxHr: a?.maxHr,
      calories: a?.calories ?? e.calories, actualKm: a?.distanceKm || undefined, paceSecPerKm: undefined, trainingEffect: a?.trainingEffect, trainingLoad: a?.trainingLoad, hrSuspect: a?.hrSuspect, garminLoad: a?.garminLoad,
      source: a ? 'garmin' : e.source };
    return { kind, s, entry, label: SPORTS[kind]?.label ?? 'Sport', min: Math.round((entry.durationSec ?? 0) / 60), watch: entry.source === 'garmin',
      replaces: !!e.replacedBy, recapId: s ? s.id : `act-${a.id}` };
  };
  const out = [];
  for (const s of allSessions().filter((x) => x.date === d)) {
    const e = state.log[s.id];
    if (!e?.done || !(s.type === 'sport' || e.replacedBy)) continue;
    const planned = e.replacedBy ?? s.sport;
    const a = state.acts[e.garminId] ?? acts.find((x) => !used.has(x.id) && watchSportKind(x.type) === planned);
    if (a) used.add(a.id);
    out.push(make(a && watchSportKind(a.type) === 'futsal' ? 'futsal' : planned, a, e, s));
  }
  for (const a of acts) if (!used.has(a.id)) out.push(make(watchSportKind(a.type), a, state.log[`act-${a.id}`] ?? {}, null));
  return out;
}

/** Tout ce qui est fait ou prévu un jour donné (course, renfo, muscu, sports), avec le lien ou l'action de chaque ligne. */
export function dayItems(d, t) {
  const items = [];
  const sports = sportsDone(d);
  const byWatch = sports.some((x) => x.watch);
  const xs = extraSportOn(d);
  const sportDone = byWatch || !!(xs && xs.done);
  // Une course prévue ce jour, non faite mais « couverte » par un sport : le sport la remplace.
  const coversRun = sportDone && allSessions().some((x) => x.date === d && isRunType(x)
    && !state.log[x.id]?.done && !state.log[x.id]?.skipped);
  // Séances du plan (course, renfo) ce jour.
  for (const s of allSessions().filter((x) => x.date === d)) {
    const e = state.log[s.id];
    if (sports.some((x) => x.s === s)) continue; // listée plus bas, comme sport fait
    // Course non faite + sport fait ce jour → on ne l'affiche pas en double : le sport tient lieu de séance.
    if (isRunType(s) && !e?.done && !e?.skipped && sportDone) continue;
    const status = e?.done ? 'done' : e?.skipped ? 'skip' : d < t ? 'missed' : 'todo';
    const meta = s.type === 'strength' ? `~${s.min} min` : s.optional ? 'facultatif' : `${num(s.km)} km${isBonusRun(s) ? ' · facultative' : ''}`;
    // Course faite → directement le récap ; sinon la fiche de la séance.
    const href = e?.done && isRunType(s) && !e.replacedBy ? `#/recap/${s.id}` : `#/session/${s.id}`;
    items.push({ icon: iconOf(s), label: s.title, meta, status, href, main: isRunType(s) || s.type === 'sport', s, hard: isRunType(s) && isHard(s) });
  }
  const place = coversRun ? ' · à la place de ta course' : '';
  // Sports faits (arbitrage/futsal/HIIT), captés par la montre ou notés : chacun ouvre son récap.
  for (const x of sports) {
    items.push({ icon: sportIcon(x.kind), label: x.label, meta: `${x.min} min · ${x.watch ? 'montre ✓' : 'noté'}${x.replaces ? ' · à la place de ta course' : place}`, status: 'done', main: true, href: `#/recap/${x.recapId}`, sport: x });
  }
  // Sport noté à la main (sauf si la montre l'a déjà capté ce jour-là).
  if (xs && !byWatch) {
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

/** Chiffres d'une séance faite : distance pour une course, calories pour un sport. */
export function doneStats(it) {
  const e = it.sport?.entry ?? state.log[it.s.id];
  const min = e.durationSec ? e.durationSec / 60 : it.sport ? null : it.s.min;
  const list = [it.sport ? null : [num(e.actualKm ?? it.s.km), 'km'], min ? [Math.round(min), 'min'] : null,
    it.sport && e.calories ? [Math.round(e.calories), 'kcal'] : null, e.avgHr ? [Math.round(e.avgHr), 'bpm moy.'] : null].filter(Boolean);
  return `<div class="today-stats">${list.map(([v, u]) => `<div><b>${v}</b><span>${u}</span></div>`).join('')}</div>`;
}

/** Une journée en grand : la séance, son profil d'effort, ses actions, puis le reste de la journée. */
export function dayCard(d, t) {
  const items = dayItems(d, t);
  const head = `<p class="eyebrow">${d === t ? 'Aujourd\'hui' : esc(dateLong(d))}</p>`;
  if (!items.length) return `<section class="card day-detail">${head}<h2 class="big">Repos</h2><p class="muted">Rien de prévu : la récupération fait partie de l'entraînement.</p></section>`;
  const main = items.find((it) => it.s && it.s.type !== 'strength' && it.status !== 'done');
  if (!main) {
    // Journée faite : la séance en grand, avec ses chiffres et son récap.
    const done = items.find((it) => it.main && it.status === 'done' && it.href);
    if (!done) return `<section class="card day-detail">${head}${items.map(dayItemRow).join('')}</section>`;
    return `<section class="card day-detail">${head}<h2 class="big">${esc(done.label)} ✓</h2>${doneStats(done)}
      <div class="hero-actions"><a class="btn" href="${done.href}">Voir le récap</a></div>
      ${items.filter((it) => it !== done).map(dayItemRow).join('')}</section>`;
  }
  const { s } = main;
  const E = weekOf(s.date)?.paces?.E;
  const meta = [main.status === 'skip' ? 'sautée' : null, s.optional ? 'facultatif' : `${num(s.km)} km · ${Math.round(s.min)} min`, ['easy', 'long'].includes(s.type) && E ? `${pace(E[0])}–${pace(E[1])}/km` : null].filter(Boolean).join(' · ');
  return `<section class="card day-detail">
    <a class="today-link" href="${main.href}">${head}<h2 class="big">${esc(s.title)}</h2>${effortBar(s.steps)}<p class="day-meta">${esc(meta)}<span>${ICONS.next}</span></p></a>
    ${isBonusRun(s) ? `<p class="muted small">${bonusNote(s)}</p>` : ''}
    <div class="hero-actions">${d <= t && main.status !== 'skip' ? `<button class="btn primary" data-log="${s.id}">C'est fait</button>` : ''}<button class="btn" data-edit="${s.id}">Changer</button></div>
    ${items.filter((it) => it !== main).map(dayItemRow).join('')}
  </section>`;
}

/** Une journée en tuile : quand, quoi, combien. */
export function dayTile(d, t) {
  const items = dayItems(d, t);
  const main = items.find((it) => it.main) ?? items[0];
  const others = items.filter((it) => it !== main).map((it) => it.label.toLowerCase());
  const when = d === t ? 'Aujourd\'hui' : d === addDays(t, 1) ? 'Demain' : `${DAY_SHORT[weekday(d)]} ${Number(d.slice(8))}`;
  return `<button type="button" class="tile-day st-${main.status}${d === t ? ' now' : ''}" data-tile-day="${d}">
    <span class="td-top"><small>${when}</small><span class="td-ic">${main.status === 'done' ? ICONS.check : main.icon}</span></span>
    <strong>${esc(main.label.replace(' (si tu y vas)', ''))}</strong><small class="muted">${esc([main.meta, ...others].join(' + '))}</small></button>`;
}

const UPCOMING = 6;
/** Les prochaines journées avec quelque chose de prévu, à cheval sur la semaine suivante s'il le faut. */
function upcomingDays(t) {
  const end = addDays(state.plan.weeks.at(-1).start, 6);
  const out = [];
  for (let d = addDays(t, 1); d <= end && out.length < UPCOMING; d = addDays(d, 1)) if (dayItems(d, t).length) out.push(d);
  return out;
}

export function bindDay(root) {
  root.querySelectorAll('[data-log]').forEach((b) => b.addEventListener('click', () => logSheet(findSession(b.dataset.log))));
  root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editSheet(findSession(b.dataset.edit))));
  bindDayRows(root);
}

/** Les jours en cartes à glisser : les pastilles suivent la carte affichée, et y mènent. */
function bindDeck(sel) {
  const deck = view.querySelector('.deck');
  const dots = [...view.querySelectorAll('[data-go]')];
  const goTo = (d, behavior) => { const el = view.querySelector(`[data-card="${d}"]`); deck.scrollTo({ left: el.offsetLeft - (deck.clientWidth - el.offsetWidth) / 2, behavior }); };
  const mark = (d) => { picked = d; pickedOn = today(); dots.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.go === d))); };
  goTo(sel, 'instant');
  dots.forEach((b) => b.addEventListener('click', () => { mark(b.dataset.go); goTo(b.dataset.go, 'smooth'); }));
  // Fin du glissement détectée au calme (« scrollend » manque sur les iOS plus anciens).
  let timer;
  deck.addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(settle, 120); }, { passive: true });
  const settle = () => {
    if (!deck.isConnected) return;
    const mid = deck.scrollLeft + deck.clientWidth / 2;
    const near = [...deck.children].reduce((a, b) => (Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) ? b : a));
    mark(near.dataset.card);
  };
}

// Jour affiché, retenu pour la journée : demain, la page rouvre sur « aujourd'hui ».
let picked = null, pickedOn = null;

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
  const sel = pickedOn === t && days.includes(picked) ? picked : days.includes(t) ? t : days.find((d) => dayItems(d, t).some((it) => it.main)) ?? days[0];
  const tiles = isCur ? upcomingDays(t) : days.filter((d) => dayItems(d, t).length);
  const split = splitRuns(week, state.log, t, runDone);
  const i = weeks.indexOf(week);
  const nav = (j, icon, label) => (weeks[j] ? `<a class="nav-btn" href="#/semaine/${j}" aria-label="${label}">${icon}</a>` : `<span class="nav-btn off">${icon}</span>`);
  view.innerHTML = `<h1 class="sr">Ma semaine</h1>${planTabs('semaine')}
    <div class="wk-nav">${nav(i - 1, ICONS.prev, 'Semaine précédente')}
      <div><strong>${isCur ? 'Cette semaine' : `Semaine ${week.index + 1}`}</strong>
      <small class="muted">${isCur ? `Semaine ${week.index + 1} · ` : `du ${esc(dateShort(week.start))} · `}${PHASES[week.phase].label}${week.recovery ? ' · allégée' : ''}</small></div>
      ${nav(i + 1, ICONS.next, 'Semaine suivante')}</div>
    <div class="strip pager" role="group" aria-label="Jours de la semaine">${dayDots(days, t, sel, 'data-go')}</div>
    <div class="deck">${days.map((d) => `<div class="deck-item" data-card="${d}">${dayCard(d, t)}</div>`).join('')}</div>
    ${tiles.length ? `<h2 class="section-title">${isCur ? 'À venir' : 'Toute la semaine'}</h2><div class="mosaic">${tiles.map((d) => dayTile(d, t)).join('')}</div>` : ''}
    ${isCur ? weekCountCard(t) + weekEffortCard(t) + loadBanner()
    : `<section class="card"><p><strong>${num(coreKm(week, state.log, t, runDone))} km</strong> prévus sur ${split.core.length} courses${split.bonus.length ? `, plus une facultative de ${num(split.bonus[0].km)} km` : ''}.</p></section>
      <a class="btn" href="#/semaine">Revenir à cette semaine</a>`}`;
  bindDeck(sel);
  view.querySelectorAll('[data-tile-day]').forEach((b) => b.addEventListener('click', () => showSheet(dayCard(b.dataset.tileDay, t), bindDay)));
  bindDay(view);
}
