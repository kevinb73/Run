import { PHASES, SPORTS } from '../engine/plan.js';
import { adaptPlan, currentWeek } from '../engine/adapt.js';
import { canAddBonus, addBonus, suggestedBonusKm, canMoveToToday, moveSession, movableToToday, downgradeToEasy, findSafeDay, missedKeySession, makeUp, shortenEasy, arbitrageAdjacent, HARD_TYPES } from '../engine/reschedule.js';
import { loadStatus, manualActivities, extraSportActivities, muscuActivities, watchSports, LOAD_LABELS } from '../engine/load.js';
import { readinessAdvice, readinessNeedsRefresh, LEVEL_FR, HRV_FR } from '../engine/readiness.js';
import { api } from '../garmin.js';
import { buildRecap } from '../engine/recap.js';
import { bonusRunIds, coreKm, splitRuns } from '../engine/runs.js';
import { weeklyEffort } from '../engine/monthly.js';
import { painAdvice } from '../engine/pain.js';
import { daysBetween, addDays } from '../engine/dates.js';
import { esc, pace, duration, dateLong, dateShort } from '../format.js';
import { route } from '../app.js';
import { bindCareBlocks, painBlock, pauseBlock } from '../care.js';
import { DAY_SHORT, VERDICT, allSessions, bonusNote, isBonusRun, runDone, sportOn, closeSheet, extraSportOn, findSession, frDates, garminOn, iconOf, isRunType, onPause, persist, showSheet, sportIcon, state, toast, today, view, weekOf } from '../core.js';
import { newCycle } from './onboarding.js';
import { celebrationCard, bindCelebration } from '../achievements.js';
import { proposalCards, bindProposals, fetchProposals } from '../proposals.js';
import { analyzePending, detectTestResults, fetchWeight, pushWeek, refreshPushed, repushIfNeeded, syncActivities, toPush, weeklyCoach } from '../sync.js';
import { latestWeightKg, weightTrend, weightCoachLine } from '../engine/weight.js';
import { weekday } from '../engine/dates.js';
import { ICONS } from '../icons.js';
import { effortBar, num } from '../ui.js';
import { bindDay, dayCard, dayItems, doneStats, sportsDone } from './semaine.js';
import { editSheet, logSheet, skipSession } from './session.js';

/** Déjà couru aujourd'hui (séance du plan, bonus ou course libre) : on ne propose pas une 2e course. */
export function alreadyRan(t) {
  return allSessions().some((x) => x.date === t && isRunType(x) && state.log[x.id]?.done && !state.log[x.id]?.replacedBy)
    || state.freeRuns.some((r) => r.date === t);
}

/** Renforcement du jour (facultatif) : une ligne, cochable directement. */
export function strengthToday(t) {
  const s = allSessions().find((x) => x.date === t && x.type === 'strength');
  if (!s) return '';
  const done = state.log[s.id]?.done;
  return `<div class="also strength-card"><a class="next-link" href="#/session/${s.id}"><span class="icon">${iconOf(s)}</span>
    <span><strong>Renforcement</strong><small class="muted">${s.min} min · chevilles, genoux, hanches</small></span></a>
    ${done ? `<span class="tick on">${ICONS.check}</span>` : `<button type="button" class="tick" data-log="${s.id}" aria-label="Renforcement fait">${ICONS.check}</button>`}</div>`;
}

/** Muscu (phase 2) les jours choisis : rappel + saisie rapide pour qu'elle compte dans la charge. */
export function muscuCard(t) {
  const m = state.muscu;
  if (!m?.enabled || !(m.days ?? []).includes(weekday(t))) return '';
  const e = (m.log ?? []).find((x) => x.date === t && x.done);
  return `<div class="also"><a class="next-link" href="#/muscu"><span class="icon">${ICONS.muscu}</span>
    <span><strong>${e ? 'Muscu faite' : 'Muscu'}</strong><small class="muted">${e ? `${e.min} min · ${SPORT_FEEL[e.feel] ?? ''} · comptée dans ta charge` : 'Voir le programme'}</small></span></a>
    <button type="button" class="tick ${e ? 'on' : ''}" data-muscu-date="${t}" aria-label="${e ? 'Modifier ma muscu' : 'J\'ai fait ma muscu'}">${ICONS.check}</button></div>`;
}

/** Feuille « noter ma muscu » un jour donné : durée + ressenti, pour la charge (pas de suivi série par série). */
export function muscuSheet(date) {
  const existing = (state.muscu?.log ?? []).find((x) => x.date === date);
  showSheet(`<h2>Ma séance de muscu</h2>
    <p class="muted">Saisie rapide pour qu'elle compte dans ta charge, comme ton arbitrage. Pas besoin de détailler les séries.</p>
    <form id="muscu-form">
      <label class="field">Durée (min)<input type="number" inputmode="numeric" name="min" min="10" max="150" value="${existing?.min ?? 45}"></label>
      ${minChips([30, 45, 60, 75])}
      <p class="field-label">Ressenti</p>
      <div class="choices">${Object.entries(SPORT_FEEL).map(([v, l]) => `<label class="choice small"><input type="radio" name="feel" value="${v}" ${(existing?.feel ?? 'ok') === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <div class="actions">
        ${existing ? '<button type="button" class="btn ghost" id="muscu-remove">Retirer</button>' : '<button type="button" class="btn ghost" data-close>Annuler</button>'}
        <button type="submit" class="btn primary">Enregistrer</button>
      </div>
    </form>`, (sheet) => {
    bindMinChips(sheet);
    sheet.querySelector('#muscu-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const f = ev.currentTarget;
      const min = Math.min(150, Math.max(10, Math.round(Number(f.min.value) || 45)));
      const feel = f.querySelector('[name=feel]:checked')?.value ?? 'ok';
      const log = (state.muscu.log ?? []).filter((x) => x.date !== date);
      state.muscu = { ...state.muscu, log: [...log, { date, min, feel, done: true }] };
      persist();
      closeSheet();
      toast('Muscu enregistrée 💪 — comptée dans ta charge.');
      route();
    });
    sheet.querySelector('#muscu-remove')?.addEventListener('click', () => {
      state.muscu = { ...state.muscu, log: (state.muscu.log ?? []).filter((x) => x.date !== date) };
      persist();
      closeSheet();
      toast('Séance retirée.');
      route();
    });
  });
}

/** Première phrase du mot du coach (récap) pour une séance faite. */
export function coachLine(s, e) {
  if (!e?.analysis && !e?.feel) return null;
  try { return buildRecap(s, e, { paces: weekOf(s.date)?.paces, hr: state.hr, next: null }).conclusion[0] ?? null; } catch { return null; }
}

/** Haut de l'écran quand rien n'est à faire aujourd'hui : séance faite (résumé) ou repos. */
const SPORT_FEEL = { easy: 'Facile', ok: 'Correct', hard: 'Dur' };
export const ACT_KINDS = [['referee', 'Arbitrage'], ['futsal', 'Futsal'], ['hiit', 'HIIT'], ['muscu', 'Muscu']];

/** Sport fait aujourd'hui (futsal, arbitrage…) : affiché comme une vraie séance, avec ses chiffres et son récap. */
function sportDoneBlock(t) {
  return sportsDone(t).map((x) => `<section class="today">
      <h1 class="mega">${esc(x.label)} ✓</h1>
      ${x.replaces ? '<p class="today-detail">À la place de ta course</p>' : ''}
      ${doneStats({ sport: x })}
      <a class="coach-quote" href="#/recap/${x.recapId}"><span class="coach-head">Le mot du coach</span>${esc(sportRecap(x).conclusion[0])}</a>
      <div class="hero-actions"><a class="btn" href="#/recap/${x.recapId}">Voir le récap</a></div>
    </section>`).join('');
}

/** Récap d'un sport : ses chiffres, sans les comparer à une course qui n'a pas eu lieu. */
export function sportRecap(x, next = null) {
  return buildRecap({ id: x.recapId, type: 'sport', title: x.label, steps: [] }, x.entry, { hr: state.hr, next });
}

export function todayState(t) {
  const sportsHtml = sportDoneBlock(t);
  const xs = extraSportOn(t);
  if (xs && !sportsHtml) {
    return `<section class="today">
      <h1 class="mega">${esc(SPORTS[xs.kind].label)}${xs.done ? ' ✓' : ''}</h1>
      <p class="today-detail">${xs.done ? `${xs.sportMin} min${xs.feel ? ` · ${SPORT_FEEL[xs.feel]}` : ''} · compté dans ta charge` : 'Prévu aujourd\'hui — note la durée après ta séance'}</p>
      <div class="hero-actions"><button class="btn ${xs.done ? '' : 'primary'}" data-sport-date="${t}">${xs.done ? 'Modifier' : 'Noter ma séance'}</button></div>
    </section>`;
  }
  const done = allSessions().filter((x) => x.date === t && isRunType(x) && state.log[x.id]?.done && !state.log[x.id]?.replacedBy);
  const sport = allSessions().find((x) => x.date === t && x.type === 'sport');
  const free = state.freeRuns.filter((r) => r.date === t);
  if (done.length) {
    const s = done[0], e = state.log[s.id];
    const km = e.actualKm ?? s.km, min = e.durationSec ? e.durationSec / 60 : s.min;
    const fr = num;
    return `${sportsHtml}<section class="today">
      <h1 class="mega">Séance faite ✓</h1>
      <p class="today-detail">${esc(s.title)}</p>
      <div class="today-stats"><div><b>${fr(km)}</b><span>km</span></div><div><b>${Math.round(min)}</b><span>min</span></div>${e.avgHr ? `<div><b>${e.avgHr}</b><span>bpm moy.</span></div>` : ''}</div>
      ${coachLine(s, e) ? `<a class="coach-quote" href="#/recap/${s.id}"><span class="coach-head">Le mot du coach</span>${esc(frDates(coachLine(s, e)))}</a>` : ''}
      <div class="hero-actions"><a class="btn" href="#/recap/${s.id}">Voir le récap</a></div>
    </section>`;
  }
  if (free.length) {
    const r = free[0];
    return `${sportsHtml}<section class="today">
      <h1 class="mega">Course libre ✓</h1>
      <div class="today-stats"><div><b>${Number(r.distanceKm).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</b><span>km</span></div></div></section>`;
  }
  if (sportsHtml) return sportsHtml;
  return `<section class="today rest">
    <h1 class="mega">Repos</h1>
    <p class="today-detail">${sport ? `${sportIcon(sport.sport)} ${esc(sport.title)}` : 'Pas de course prévue : la récupération fait partie de l\'entraînement.'}</p>
  </section>`;
}

/** Prochaine séance, en version compacte, sous l'état du jour. */
export function nextCard(s, t, canMove, bonusOk) {
  const E = weekOf(s.date)?.paces?.E;
  return `<section class="card next-card">
    <p class="eyebrow">Prochaine séance · ${esc(dateShort(s.date))}</p>
    <a class="next-link" href="#/session/${s.id}"><span class="icon">${iconOf(s)}</span><span><strong>${esc(s.title)}</strong>
      <small class="muted">${num(s.km)} km · ${Math.round(s.min)} min${['easy', 'long'].includes(s.type) && E ? ` · ${pace(E[0])}–${pace(E[1])}/km` : ''}</small></span><span class="row-end">${ICONS.next}</span></a>
    ${isBonusRun(s) ? `<p class="muted small">${bonusNote(s)}</p>` : ''}
    ${canMove || bonusOk ? `<div class="hero-actions">
      ${canMove ? `<button class="btn" data-move="${s.id}">La faire aujourd'hui</button>` : ''}
      ${bonusOk ? '<button class="btn" id="add-bonus">Footing en plus</button>' : ''}</div>` : ''}
  </section>`;
}

/** Grand bloc « séance du jour » : toucher la carte = détail, « C'est fait » = saisie directe, « Changer » = tout le reste. */
export function todayHero(s, t) {
  const [main, ...rest] = s.title.split(' — ');
  const detail = rest.join(' — ');
  const E = weekOf(s.date)?.paces?.E;
  const paceStat = ['easy', 'long'].includes(s.type) && E ? `<div><b>${pace(E[0])}–${pace(E[1])}</b><span>par km</span></div>` : '';
  return `<section class="today">
    <a class="today-link" href="#/session/${s.id}">
      <h1 class="mega">${esc(main)}</h1>
      ${detail ? `<p class="today-detail">${esc(detail)}</p>` : ''}
      ${effortBar(s.steps)}
      <div class="today-stats"><div><b>${num(s.km)}</b><span>km</span></div><div><b>${Math.round(s.min)}</b><span>min</span></div>${paceStat}</div>
      <span class="more-link">Voir le détail ${ICONS.next}</span>
    </a>
    ${isBonusRun(s) ? `<p class="muted today-alt">${bonusNote(s)}</p>` : ''}
    ${formNote(t, s)}
    ${s.alt ? `<p class="muted today-alt">ou ${sportIcon(s.alt)} ${esc(SPORTS[s.alt].label.toLowerCase())} si tu y vas</p>` : ''}
    <div class="hero-actions"><button class="btn primary" data-log="${s.id}">C'est fait</button><button class="btn" data-edit="${s.id}">Changer</button></div>
  </section>`;
}

/** Avis « forme du jour » sans décision à prendre : une simple ligne dans la carte de la séance. */
function formNote(t, next) {
  const rd = state.readiness;
  if (rd?.date !== t || !rd.data) return '';
  // Jamais de « feu vert » tant qu'une douleur est signalée : le conseil douleur, plus haut, prime.
  if (painAdvice(state.plan, state.log, t, state.painResolvedAt)) return '';
  const advice = readinessAdvice(rd.data, next);
  if (!advice || (advice.action !== 'none' && !rd.handled)) return '';
  return `<p class="form-note">${esc(advice.text)}</p>`;
}

/** Durées courantes en un geste, pour éviter le clavier. */
const minChips = (list = [45, 60, 75, 90, 120]) => `<div class="chips mins">${list.map((m) => `<button type="button" class="chip" data-min="${m}" aria-label="${m} minutes">${m}</button>`).join('')}</div>`;
function bindMinChips(root) {
  const input = root.querySelector('[name=min]');
  const paint = () => root.querySelectorAll('[data-min]').forEach((b) => b.classList.toggle('on', b.dataset.min === input.value));
  root.querySelectorAll('[data-min]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.min; paint(); }));
  input.addEventListener('input', paint);
  paint();
}

/**
 * Feuille de saisie d'activité (sport libre + muscu), partagée par les deux entrées :
 * « Noter une activité » (accueil, jour choisi, muscu incluse) et « Je fais un autre sport à la place »
 * (jour verrouillé, remplace la séance prévue, peut être simplement « à venir »).
 */
function activitySheet({ date, kind: wanted = null, lockDate = false, allowMuscu = false, allowPlanned = false, title, intro }) {
  const existing = extraSportOn(date);
  const kinds = allowMuscu ? ACT_KINDS : ACT_KINDS.filter(([k]) => k !== 'muscu');
  const curKind = wanted ?? existing?.kind ?? kinds[0][0];
  const defaultFeel = existing?.feel ?? (allowPlanned ? '' : 'ok');
  showSheet(`<h2>${esc(title)}</h2>
    <p class="muted">${esc(intro)}</p>
    <form id="act-form">
      ${lockDate ? `<input type="hidden" name="date" value="${date}">`
        : `<label class="field">Quel jour ?<input type="date" name="date" value="${date}" max="${today()}"></label>`}
      <p class="field-label">Quelle activité ?</p>
      <div class="choices">${kinds.map(([k, l]) => `<label class="choice small"><input type="radio" name="kind" value="${k}" ${curKind === k ? 'checked' : ''}><span>${sportIcon(k)} ${esc(l)}</span></label>`).join('')}</div>
      <label class="field">Durée (min)${allowPlanned ? '<small class="muted"> · laisse vide si c\'est à venir</small>' : ''}<input type="number" inputmode="numeric" name="min" min="0" max="300" value="${existing?.sportMin ?? ''}" placeholder="ex. 60"></label>
      ${minChips()}
      <p class="field-label">Ressenti</p>
      <div class="choices">${Object.entries(SPORT_FEEL).map(([v, l]) => `<label class="choice small"><input type="radio" name="feel" value="${v}" ${defaultFeel === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <div class="actions">
        ${existing ? '<button type="button" class="btn ghost" id="act-remove">Retirer</button>' : '<button type="button" class="btn ghost" data-close>Annuler</button>'}
        <button type="submit" class="btn primary">Enregistrer</button>
      </div>
    </form>`, (sheet) => {
    bindMinChips(sheet);
    sheet.querySelector('#act-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const f = ev.currentTarget;
      const d = lockDate ? date : (f.date.value || date);
      const kind = f.querySelector('[name=kind]:checked')?.value ?? curKind;
      const min = Math.min(300, Math.max(0, Math.round(Number(f.min.value) || 0)));
      const feel = f.querySelector('[name=feel]:checked')?.value;
      if (!allowPlanned && min < 10) { toast('Indique la durée (au moins 10 min).'); return; }
      if (min > 0 && !feel) { toast('Indique ton ressenti (Facile / Correct / Dur).'); return; }
      if (kind === 'muscu') {
        const log = (state.muscu?.log ?? []).filter((x) => x.date !== d);
        state.muscu = { ...state.muscu, log: [...log, { date: d, min: min || 45, feel: feel || 'ok', done: true }] };
      } else {
        const rest = (state.extraSports ?? []).filter((x) => x.date !== d && x.date !== date);
        state.extraSports = [...rest, { date: d, kind, sportMin: min || undefined, feel: feel || undefined, done: min > 0 }];
      }
      persist();
      closeSheet();
      toast(min > 0 ? 'Activité enregistrée 💪 — comptée dans ta charge.' : 'Sport prévu : il remplace la séance de ce jour.');
      route();
    });
    sheet.querySelector('#act-remove')?.addEventListener('click', () => {
      state.extraSports = (state.extraSports ?? []).filter((x) => x.date !== date);
      persist();
      closeSheet();
      toast('Sport retiré.');
      route();
    });
  });
}

/** « Je fais un autre sport à la place » un jour donné : remplace la séance prévue (peut être « à venir »). */
export function sportSheet(defaultDate, { lockDate = false } = {}) {
  activitySheet({
    date: defaultDate, lockDate, allowMuscu: false, allowPlanned: true,
    title: extraSportOn(defaultDate) ? 'Ton sport ce jour-là' : 'Un autre sport',
    intro: 'Arbitrage basket, futsal… il remplace la séance prévue ce jour-là (ou s\'ajoute un jour de repos) et compte dans ta charge.',
  });
}

/** Entrée unique « noter une activité » (accueil) : arbitrage, futsal, HIIT ou muscu, en un seul écran. */
export function logActivitySheet(date, kind = null) {
  activitySheet({
    date, kind, lockDate: false, allowMuscu: true, allowPlanned: false,
    title: 'Noter une activité',
    intro: 'Arbitrage, futsal, HIIT ou muscu : ça compte dans ta charge, au même titre que tes courses.',
  });
}

// Compteur de la semaine (partagé accueil ↔ « Ma semaine ») : courses (colonne vertébrale) et sport
// bonus comptés à part, avec un garde-fou : on n'incite jamais à finir le compteur quand le corps doit
// récupérer (douleur, charge élevée, semaine allégée).
export function weekSummaryData(t) {
  const week = weekOf(t) ?? currentWeek(state.plan, t);
  if (!week) return null;
  const start = week.start;
  const end = addDays(start, 7);
  const runsAll = week.sessions.filter((s) => !s.optional && isRunType(s));
  const { core, bonus } = splitRuns(week, state.log, t, runDone); // objectif : 2 courses, la 3e en bonus
  const runsDone = core.filter(runDone).length;
  const extraDone = bonus.filter(runDone).length;
  const runDates = new Set(runsAll.map((s) => s.date));
  const sportBonus = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => sportOn(d) && !runDates.has(d)).length;
  const muscuDone = (state.muscu?.log ?? []).filter((x) => x.done && x.date >= start && x.date < end).length;
  const load = currentLoad();
  const pain = painAdvice(state.plan, state.log, t, state.painResolvedAt);
  const easeReason = (pain && (pain.level === 'stop' || pain.level === 'caution'))
    ? `ton corps te signale une douleur (${pain.zone}), le repos prime`
    : (load.enoughData && (load.zone === 'high' || load.zone === 'elevated'))
      ? 'ta charge est élevée cette semaine'
      : week.recovery ? 'c\'est une semaine allégée, l\'objectif est de récupérer' : null;
  return { runsDone, runsTarget: core.length, extraDone, extraLeft: bonus.some((s) => isBonusRun(s) && !state.log[s.id]?.skipped && s.date >= t), sportBonus, muscuDone, easeReason };
}

/** Texte du compteur (sans cadre) : réutilisé sous les 7 pastilles de l'accueil et dans la vue semaine. */
function weekCount(t) {
  const d = weekSummaryData(t);
  if (!d) return '';
  const { runsDone, runsTarget, extraDone, extraLeft, sportBonus, muscuDone, easeReason } = d;
  const left = runsTarget - runsDone;
  let note;
  if (left <= 0) note = easeReason ? `Tes courses sont faites — et n'en rajoute surtout pas : ${easeReason}.` : extraLeft ? `Objectif de la semaine atteint. ${sportBonus ? 'Avec ton sport en plus, tu peux laisser la 3e course de côté.' : 'La 3e course est un bonus, seulement si tu es frais.'}` : 'Objectif de la semaine atteint, bravo !';
  else if (easeReason) note = `Tu es à ${runsDone}/${runsTarget}, et c'est très bien comme ça : ${easeReason}. La ou les courses restantes ne sont pas une obligation cette semaine.`;
  else note = `Encore ${left} course${left > 1 ? 's' : ''} pour ton objectif de la semaine${extraLeft ? ', la 3e est facultative' : ''}.`;
  const km = weekKm(t);
  return `<p class="wk-count"><strong>Courses ${runsDone}/${runsTarget}</strong>${extraDone ? ` · <strong>+${extraDone} en bonus</strong>` : ''}${km ? ` · ${num(km.done)} / ${num(km.planned)} km` : ''}${sportBonus ? ` · <strong>+${sportBonus} sport bonus</strong>` : ''}${muscuDone ? ` · ${muscuDone} muscu` : ''}</p>
    ${km ? `<div class="meter"><div style="width:${Math.min(100, (km.done / km.planned) * 100)}%"></div></div>` : ''}
    <p class="muted small">${note}${sportBonus && !easeReason ? ' Le sport (futsal, arbitrage) est compté en bonus, pas comme une course.' : ''}</p>`;
}

/** Kilomètres courus / prévus cette semaine (courses du plan + courses libres). */
function weekKm(t) {
  const week = currentWeek(state.plan, t);
  if (!week?.volumeKm) return null;
  const end = addDays(week.start, 7);
  const done = week.sessions.filter((s) => !s.optional && state.log[s.id]?.done).reduce((a, s) => a + (state.log[s.id].actualKm ?? s.km ?? 0), 0)
    + state.freeRuns.filter((r) => r.date >= week.start && r.date < end).reduce((a, r) => a + r.distanceKm, 0);
  return { done, planned: coreKm(week, state.log, t, runDone) };
}

export function weekCountCard(t) {
  const html = weekCount(t);
  return html && `<section class="card wk-summary${weekSummaryData(t).easeReason ? ' wk-ease' : ''}">${html}</section>`;
}

// ---- Les 7 jours de la semaine, en haut de l'accueil. Toucher un jour montre ce qu'il contient, sur place. ----
let pickedDay = null, pickedOn = null;
/** Jour affiché : celui qu'on a touché aujourd'hui, sinon aujourd'hui. */
const shownDay = (t) => (pickedDay && pickedOn === t ? pickedDay : t);

/** Pastilles des 7 jours : vert = fait, cercle vide = repos ou passé. `attr` porte la date touchée. */
export function dayDots(days, t, sel, attr) {
  return days.map((d) => {
    const items = dayItems(d, t);
    const main = items.find((x) => x.main) ?? items[0];
    const st = !main ? 'rest' : items.some((x) => x.main && x.status === 'done') || main.status === 'done' ? 'done' : main.status;
    return `<button type="button" class="day-dot st-${st}${d === t ? ' is-today' : ''}" ${attr}="${d}" aria-pressed="${d === sel}" aria-label="${esc(dateLong(d))} : ${esc(main ? main.label : 'repos')}${st === 'done' ? ', fait' : ''}">
      <small>${'LMMJVSD'[weekday(d)]}</small><span>${st === 'done' ? ICONS.check : main ? main.icon : ''}</span></button>`;
  }).join('');
}

function weekStrip(t) {
  const start = weekOf(t)?.start ?? addDays(t, -weekday(t));
  return `<div class="strip" role="group" aria-label="Ma semaine">${dayDots(Array.from({ length: 7 }, (_, i) => addDays(start, i)), t, shownDay(t), 'data-day')}</div>`;
}

function dayPanel(t) {
  const d = shownDay(t);
  return d === t ? '' : `${dayCard(d, t)}<button type="button" class="btn ghost wide" data-day="${t}">Revenir à aujourd'hui</button>`;
}

/** Saisie rapide depuis une ligne de jour (sport noté, muscu). */
export function bindDayRows(root) {
  root.querySelectorAll('[data-sport-date]').forEach((b) => b.addEventListener('click', () => sportSheet(b.dataset.sportDate, { lockDate: true })));
  root.querySelectorAll('[data-muscu-date]').forEach((b) => b.addEventListener('click', () => muscuSheet(b.dataset.muscuDate)));
}

function weekHead(t) {
  return `<section class="card wk-summary wk-head${weekSummaryData(t)?.easeReason ? ' wk-ease' : ''}">${weekStrip(t)}<a class="wk-link" href="#/semaine">${weekCount(t) || 'Voir ma semaine'}</a></section>`;
}

const EFFORT_LABEL = { run: 'Course', strength: 'Renforcement', muscu: 'Muscu', walk: 'Marche', other: 'Autre activité' };
const EFFORT_ICON = { run: 'easy', walk: 'easy', other: 'progress' };

/** Tout l'effort de la semaine en cours : courses, sports, renfo et muscu. */
function weekEffort(t) {
  const week = currentWeek(state.plan, t);
  return week && weeklyEffort(state, week.start, addDays(week.start, 7));
}

// Carte « Ta dépense cette semaine » : chaque séance (course comprise) avec ses vraies calories Garmin quand
// elles existent, et le total. Le compteur de courses, lui, reste à part (weekCount).
export function weekEffortCard(t) {
  const w = weekEffort(t);
  if (!w?.items.length) return '';
  const rows = w.items.map((i) => `<div class="row between effort-row"><span>${sportIcon(EFFORT_ICON[i.kind] ?? i.kind)} ${esc(EFFORT_LABEL[i.kind] ?? SPORTS[i.kind]?.label ?? 'Sport')} <small class="muted">${DAY_SHORT[weekday(i.date)].toLowerCase()} · ${i.min} min</small></span><span>${i.kcal} kcal <small class="muted">${i.estimated ? 'estimé' : i.low ? 'minimum' : 'mesuré'}</small></span></div>`).join('');
  return `<section class="card">
    <h2>Ta dépense cette semaine</h2>
    ${rows}
    <div class="row between effort-row total"><strong>Total</strong><strong>${num(w.totalKcal)} kcal ≈ ${w.grammes} g de gras</strong></div>
    <p class="muted small">Depuis lundi, toutes activités comprises. C'est un ordre de grandeur, pas une perte de poids promise.${w.anyEstimated ? ' « estimé » = noté sans montre.' : ''}${w.anyLow ? ' « minimum » = la ceinture a mal capté, tu as sans doute dépensé plus.' : ''}</p>
  </section>`;
}

export function renderToday() {
  const p = state.plan;
  const t = today();
  const daysLeft = daysBetween(t, p.profile.raceDate);
  const upcoming = allSessions().filter((s) => s.date >= t && !s.optional && !state.log[s.id]?.done && !state.log[s.id]?.skipped && !extraSportOn(s.date));
  const next = upcoming[0];
  const week = currentWeek(p, t);
  const bonusIds = bonusRunIds(p, state.log, t, runDone);
  // Objectif atteint sans elle : une course facultative non faite n'est ni à rattraper, ni à justifier.
  const missedKey = missedKeySession(p, state.log, t, state.extraSports);
  const makeup = missedKey && !bonusIds.has(missedKey.id) ? missedKey : null;
  const missed = allSessions().filter((s) => s.date < t && !s.optional && !state.log[s.id] && s.id !== makeup?.id && !bonusIds.has(s.id) && !extraSportOn(s.date)).slice(-3);

  const fitness = p.mode === 'fitness';
  const goal = fitness
    ? `<b>S${week ? week.index + 1 : 1}<small>/${p.weeks.length}</small></b><span>${esc(p.raceLabel)}</span>`
    : `<b>J-${daysLeft}</b><span>${esc(p.raceLabel)} · ${duration(p.predictedGoalSec)}</span>`;
  const finished = fitness
    ? `<section class="card"><h2>Cycle terminé</h2><p>Le cycle suivant repart de ton niveau actuel${p.profile.fitnessGoal === 'restart' ? ' : passage au mode « Courir régulièrement »' : ''}.</p><button class="btn primary" id="new-cycle">Lancer le cycle suivant</button></section>`
    : '<section class="card"><p>Plan terminé. Bravo ! Refais le questionnaire (onglet Profil) pour un nouvel objectif.</p></section>';
  const painStop = painAdvice(p, state.log, t, state.painResolvedAt)?.level === 'stop';
  const ranToday = alreadyRan(t);
  const canMove = next && !ranToday && canMoveToToday(next, state.log, t) && !painStop;
  const bonusOk = next && !ranToday && next.date !== t && !painStop && !onPause(t) && canAddBonus(p, state.log, t);
  // Ordre de l'accueil : sécurité (pause, douleur) → ma semaine → ma séance → une décision à la fois → mes chiffres.
  const also = strengthToday(t) + muscuCard(t);
  view.innerHTML = `
    <header class="home-head"><p>${esc(dateLong(t))}</p><a class="cycle-strip" href="#/plan" aria-label="Voir le programme">${goal}</a></header>
    ${pauseBlock(t)}
    ${painBlock(t)}
    ${weekHead(t)}
    <div id="day-panel" ${dayPanel(t) ? '' : 'hidden'}>${dayPanel(t)}</div>
    <div id="today-main" ${dayPanel(t) ? 'hidden' : ''}>
    ${next ? (next.date === t ? sportDoneBlock(t) + todayHero(next, t) : todayState(t)) : finished}
    ${also ? `<section class="card rows">${also}</section>` : ''}
    ${todoBlock([feelPrompt(t), readinessBlock(t, next), ...proposalCards(t), arbitrageBlock(t), makeupBlock(t, makeup), loadAlert(t), missedBlock(missed)])}
    ${next && next.date !== t ? nextCard(next, t, canMove, bonusOk) : ''}
    </div>
    ${celebrationCard(t)}
    ${tiles(t)}
    ${syncLine(t)}`;
  // Toucher un jour montre ce jour-là à la place d'aujourd'hui ; un second appui (ou le bouton) revient à aujourd'hui.
  const pickDay = (d) => {
    pickedDay = shownDay(t) === d || d === t ? null : d;
    pickedOn = t;
    view.querySelectorAll('.day-dot').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.day === shownDay(t))));
    const panel = view.querySelector('#day-panel');
    panel.innerHTML = dayPanel(t);
    panel.hidden = !panel.innerHTML;
    view.querySelector('#today-main').hidden = !panel.hidden;
    bindDay(panel);
    panel.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => pickDay(b.dataset.day)));
  };
  view.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => pickDay(b.dataset.day)));
  view.querySelectorAll('[data-log]').forEach((b) => b.addEventListener('click', () => logSheet(findSession(b.dataset.log))));
  view.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editSheet(findSession(b.dataset.edit))));
  view.querySelectorAll('[data-skip]').forEach((b) => b.addEventListener('click', () => skipSession(findSession(b.dataset.skip))));
  view.querySelectorAll('[data-tile]').forEach((b) => b.addEventListener('click', () => tileSheet(b.dataset.tile, t)));
  view.querySelector('#new-cycle')?.addEventListener('click', newCycle);
  view.querySelector('[data-move]')?.addEventListener('click', (ev) => moveToToday(ev.currentTarget.dataset.move));
  view.querySelector('#add-bonus')?.addEventListener('click', addBonusToday);
  bindDayRows(view);
  view.querySelector('[data-arb-ease]')?.addEventListener('click', (ev) => {
    const id = ev.currentTarget.dataset.arbEase;
    const s = findSession(id);
    state.plan = s?.type === 'long' ? shortenEasy(state.plan, id) : downgradeToEasy(state.plan, id);
    persist();
    repushIfNeeded([id]);
    toast('Séance allégée : tu abordes ton arbitrage plus frais.');
    renderToday();
  });
  view.querySelector('[data-arb-keep]')?.addEventListener('click', (ev) => {
    state.log[ev.currentTarget.dataset.arbKeep] = { ...state.log[ev.currentTarget.dataset.arbKeep], arbKept: true };
    persist();
    renderToday();
  });
  view.querySelectorAll('[data-feel]').forEach((b) => b.addEventListener('click', () => {
    const [id, feel] = b.dataset.feel.split(':');
    state.log[id] = { ...state.log[id], feel };
    persist();
    renderToday();
    analyzePending();
  }));
  bindCoachBlocks(t, next, makeup);
  bindCareBlocks(t);
  bindCelebration(view, renderToday);
  bindProposals(view, renderToday);
  view.querySelector('#push-week')?.addEventListener('click', () => pushWeek({ retry: true }));
  view.querySelector('#sync-now')?.addEventListener('click', () => syncActivities(true));
  syncActivities(false).then(async () => {
    if (await fetchProposals() && (location.hash === '' || location.hash === '#/')) renderToday();
    if (await fetchWeight() && (location.hash === '' || location.hash === '#/')) renderToday();
    weeklyCoach();
    detectTestResults();
    await analyzePending();
    await refreshReadiness();
    return pushWeek({ silent: true });
  });
}


/** Séances passées sans retour : on répond sur place, sans ouvrir chaque fiche. */
function missedBlock(missed) {
  if (!missed.length) return '';
  return `<section class="card warn"><h2>${missed.length} séance${missed.length > 1 ? 's' : ''} sans retour</h2>
    <p class="muted">Dis-moi si tu les as faites : c'est ce qui permet d'adapter le plan.</p>
    ${missed.map((s) => `<div class="missed-row"><a href="#/session/${s.id}"><strong>${esc(s.title)}</strong><small class="muted">${esc(dateShort(s.date))}</small></a>
      <span><button class="btn small-btn" data-skip="${s.id}">Pas faite</button><button class="btn small-btn" data-log="${s.id}">Faite</button></span></div>`).join('')}</section>`;
}

/** Charge trop haute avec une séance dure tout près : la décision remonte sur l'accueil. */
function loadAlert(t) {
  if (!garminOn() || !Object.keys(state.acts).length) return '';
  const l = currentLoad();
  if (l.zone !== 'high' && l.zone !== 'elevated') return '';
  const s = allSessions().find((x) => HARD_TYPES.includes(x.type) && x.date >= t && x.date <= addDays(t, 3) && !state.log[x.id]);
  if (!s) return '';
  return `<section class="card ${l.zone === 'high' ? 'warn' : ''}"><h2>Charge ${esc(LOAD_LABELS[l.zone])}</h2>
    <p>${l.zone === 'high' ? 'Charge trop élevée : risque de blessure accru.' : 'Charge élevée.'} Tu peux transformer « ${esc(s.title)} » (${esc(dateShort(s.date))}) en footing.</p>
    <button class="btn" id="load-ease" data-id="${s.id}">Alléger cette séance</button></section>`;
}

/** Une décision à la fois : la première est affichée en entier, les autres sont repliées avec leur nombre. */
function todoBlock(blocks) {
  const list = blocks.filter(Boolean);
  if (list.length < 2) return list.join('');
  const n = list.length - 1;
  return `${list[0]}<details class="fold" id="todo-more"><summary>${n} autre${n > 1 ? 's' : ''} point${n > 1 ? 's' : ''} à voir</summary>${list.slice(1).join('')}</details>`;
}

/** −0,8 / +1,2 (vrai signe moins). */
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n))}`;

// ---- Mes chiffres : lisibles d'un coup d'œil, le détail s'ouvre au toucher. Le poids n'y figure pas (choix de l'utilisateur) : il est dans Progrès. ----
function tiles(t) {
  const tile = (k, icon, label, value, sub, cls = '') => `<button type="button" class="m-tile ${cls}" data-tile="${k}"><span class="m-label">${ICONS[icon]}${label}</span><b>${value}</b><small>${sub}</small></button>`;
  const out = [];
  if (garminOn()) {
    const r = state.readiness?.date === t ? state.readiness.data ?? {} : null;
    out.push(tile('sleep', 'moon', 'Sommeil', r?.sleepScore != null ? `${r.sleepScore}<i>/100</i>` : '–',
      !r ? 'Vérification…' : r.sleepScore == null && r.score == null ? 'Pas encore reçu' : [r.score != null ? `forme ${r.score}` : null, r.hrvStatus ? `VFC ${HRV_FR[r.hrvStatus] ?? r.hrvStatus.toLowerCase()}` : null].filter(Boolean).join(' · ') || 'Reçu de ta montre'));
    if (Object.keys(state.acts).length) {
      const l = currentLoad();
      out.push(tile('load', 'gauge', 'Charge', l.ratio == null ? Math.round(l.acute) : num(l.ratio, 2), l.ratio == null ? 'sur 7 jours' : LOAD_LABELS[l.zone], l.zone === 'high' ? 'alert' : ''));
    }
  }
  const w = weekEffort(t);
  if (w?.items.length) out.push(tile('effort', 'hiit', 'Dépense', `${num(w.totalKcal)}<i>kcal</i>`, `${w.totalMin} min cette semaine`));
  return out.length ? `<div class="m-tiles n${out.length}">${out.join('')}</div>` : '';
}

function tileSheet(k, t) {
  const body = { sleep: sleepBlock, load: loadBlock, effort: weekEffortCard }[k](t);
  showSheet(`${body}<button class="btn" data-close>Fermer</button>`);
}

export function coachBlock(t) {
  const notes = state.coachNotes.filter((n) => n.date >= addDays(t, -7)).map((n) => ({ s: findSession(n.id), a: state.log[n.id]?.analysis })).filter((x) => x.s && x.a);
  if (!notes.length) return '';
  return `<section class="card"><h2>Analyse de tes séances</h2>${notes.map(({ s, a }) => {
    const v = VERDICT[a.verdict] ?? VERDICT.unknown;
    return `<a class="coach-row" href="#/recap/${s.id}"><span class="verdict ${v.cls}">${v.icon} ${v.label}</span>
      <span><strong>${esc(s.title)}</strong> <span class="muted">· ${esc(dateShort(s.date))}</span><small>${esc(frDates(a.note ?? a.details[0] ?? ''))}</small></span></a>`;
  }).join('')}</section>`;
}

export const currentLoad = () => {
  const acts = Object.values(state.acts);
  // Un sport déjà enregistré par la montre ce jour-là : on ignore la saisie manuelle du même jour (pas de double comptage).
  const watchDates = new Set(watchSports(acts).map((w) => w.date));
  return loadStatus([
    ...acts,
    ...manualActivities(state.plan, state.log),
    ...extraSportActivities(state.extraSports).filter((a) => !watchDates.has(a.date)),
    ...muscuActivities(state.muscu),
  ], today(), state.hr);
};

export function loadBlock(t) {
  if (!garminOn() || !Object.keys(state.acts).length) return '';
  const l = currentLoad();
  const pct = l.ratio ? Math.min(100, (l.ratio / 2) * 100) : 0;
  const warn = l.zone === 'high' || l.zone === 'elevated';
  const nextHard = allSessions().find((s) => HARD_TYPES.includes(s.type) && s.date >= t && s.date <= addDays(t, 3) && !state.log[s.id]);
  return `<section class="card ${l.zone === 'high' ? 'warn' : ''}"><div class="row between"><h2>Charge d'entraînement</h2>
      <span class="muted small">course, sports & muscu</span></div>
    ${l.ratio == null ? `<p class="muted">7 derniers jours : ${Math.round(l.acute)}. Le ratio semaine / mois sera fiable après 2 semaines de données.</p>`
      : `<div class="load-gauge"><div class="zone-ok"></div><span style="left:${pct}%"></span></div>
      <p>Ratio semaine / mois : <strong>${String(l.ratio).replace('.', ',')}</strong> · ${LOAD_LABELS[l.zone]}</p>
      <p class="muted small">7 jours : ${Math.round(l.acute)} · moyenne hebdo du mois : ${l.chronic}. Zone optimale : 0,8 à 1,3.</p>`}
    ${warn && nextHard ? '<p class="muted">La proposition d\'allègement est sur l\'écran Aujourd\'hui.</p>' : ''}</section>`;
}

/** Carte « Poids » : dernière pesée (lue dans le cockpit), tendance 30 j et une ligne de coach. */
export function weightCard(t) {
  const w = state.weight;
  const kg = latestWeightKg(w);
  if (kg == null) return '';
  const trend = weightTrend(w.history ?? []);
  const hasLoad = garminOn() && Object.keys(state.acts).length;
  const line = weightCoachLine(trend, { loadZone: hasLoad ? currentLoad().zone : null });
  const arrow = trend ? (trend.dir === 'down' ? '↓' : trend.dir === 'up' ? '↑' : '→') : '';
  const fr1 = (n) => String(Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 1 }));
  return `<section class="card">
    <div class="row between"><h2>Poids</h2><span class="muted small">dernière pesée · ${esc(dateShort(w.latest.date))}</span></div>
    <div class="today-stats"><div><b>${fr1(kg)}</b><span>kg</span></div>${trend ? `<div><b class="range">${arrow} ${signed(trend.deltaKg)}</b><span>kg / ${trend.spanDays} j</span></div>` : ''}</div>
    ${line ? `<p class="muted">${esc(line)}</p>` : ''}
    <p class="muted small">Mesuré dans ton appli de suivi, remonté automatiquement — rien à saisir ici.</p>
  </section>`;
}

export async function refreshReadiness() {
  const t = today();
  // On récupère la forme du jour même les jours de repos : c'est aussi le canal du score de sommeil.
  if (!garminOn()) return;
  const rd = state.readiness;
  // On réessaie tant que le sommeil n'est pas arrivé (Garmin le calcule souvent après la forme/VFC),
  // au plus toutes les 10 min. Avant, l'app s'arrêtait dès qu'elle avait la forme → le sommeil restait bloqué.
  if (!readinessNeedsRefresh(rd, t)) return;
  try {
    const r = await api(state.garmin, 'GET', `/readiness?day=${t}`);
    state.readiness = { date: t, data: r, at: Date.now(), handled: rd?.date === t ? rd.handled : false };
    persist();
    if (location.hash === '' || location.hash === '#/') renderToday();
  } catch { /* non bloquant */ }
}

/** Sommeil et forme du jour, toujours affichés (pour vérifier que Garmin a bien tout envoyé). */
export function sleepBlock(t) {
  if (!garminOn()) return '';
  const rd = state.readiness;
  if (rd?.date !== t) return '<section class="card sleep-card"><p class="muted small">😴 Vérification du sommeil et de la forme du jour…</p></section>';
  const r = rd.data || {};
  if (r.sleepScore != null || r.hrvStatus || r.score != null) {
    const bits = [
      r.sleepScore != null ? `😴 <strong>Sommeil ${r.sleepScore}/100</strong>` : '😴 Sommeil : pas encore reçu',
      r.hrvStatus ? `VFC ${HRV_FR[r.hrvStatus] ?? r.hrvStatus.toLowerCase()}` : null,
      r.score != null ? `disponibilité ${r.score}/100` : null,
      r.recoveryHours ? `récup. ${r.recoveryHours} h` : null,
    ].filter(Boolean);
    return `<section class="card sleep-card"><p class="muted small">${bits.join(' · ')} · pris en compte dans ta forme du jour</p></section>`;
  }
  return `<section class="card sleep-card"><p class="muted small">😴 Sommeil pas encore reçu de Garmin. Porte ta montre la nuit, puis ouvre Garmin Connect pour synchroniser (ça peut prendre quelques heures après le réveil).</p></section>`;
}

export function readinessBlock(t, next) {
  const rd = state.readiness;
  if (!rd || rd.date !== t || !next || next.date !== t) return '';
  const r = rd.data;
  const advice = readinessAdvice(r, next);
  if (!advice || advice.action === 'none' || rd.handled) return ''; // sans décision à prendre, l'avis est dans la carte de la séance
  const bits = [r.score != null ? `disponibilité ${r.score}/100 (${LEVEL_FR[r.level] ?? '—'})` : null,
    r.hrvStatus ? `VFC ${HRV_FR[r.hrvStatus] ?? r.hrvStatus.toLowerCase()}` : null,
    r.recoveryHours ? `récupération restante ${r.recoveryHours} h` : null].filter(Boolean);
  const actions = advice.action === 'swap' || advice.action === 'suggest'
    ? `<div class="actions"><button class="btn ghost" id="rd-keep">Garder</button><button class="btn primary" id="rd-ease">Alléger</button></div>`
    : advice.action === 'shorten' ? `<div class="actions"><button class="btn ghost" id="rd-keep">Garder</button><button class="btn primary" id="rd-short">Raccourcir</button></div>` : '';
  return `<section class="card ${advice.action === 'swap' ? 'warn' : ''}"><h2>Forme du jour</h2>
    <p class="muted">${esc(bits.join(' · '))}</p><p>${esc(advice.text)}</p>${actions}</section>`;
}

// Libellés d'un sport libre pour l'alerte « sport + séance rapprochés » : titre court + tournure de phrase.
const SPORT_TITLE = { referee: 'Arbitrage', futsal: 'Futsal', hiit: 'HIIT' };
const SPORT_PHRASE = { referee: 'un arbitrage', futsal: 'un match de futsal', hiit: 'une séance de HIIT' };

/** Séance dure/longue collée à un sport exigeant (veille ou lendemain) : proposer de l'alléger. */
export function arbitrageBlock(t) {
  const conflicts = arbitrageAdjacent(state.plan, state.log, state.extraSports, t);
  if (!conflicts.length) return '';
  const { session: s, relation, sportDate, kinds } = conflicts[0];
  const uniq = [...new Set((kinds ?? []).filter(Boolean))];
  const title = (uniq.map((k) => SPORT_TITLE[k]).filter(Boolean).join(' + ')) || 'Sport';
  const phrase = uniq.map((k) => SPORT_PHRASE[k]).filter(Boolean).join(' et ') || 'une séance de sport';
  return `<section class="card warn"><h2>${esc(title)} + séance rapprochés</h2>
    <p>Tu as <strong>${esc(phrase)} le ${esc(dateLong(sportDate))}</strong>, et « <strong>${esc(s.title)}</strong> » tombe ${relation === 'veille' ? '<strong>la veille</strong>' : '<strong>le lendemain</strong>'} (${esc(dateShort(s.date))}). Enchaîner une séance exigeante avec ${esc(phrase)}, c'est beaucoup pour le moment — je te propose de l'alléger en footing tranquille.</p>
    <div class="actions"><button class="btn ghost" data-arb-keep="${s.id}">Garder</button><button class="btn primary" data-arb-ease="${s.id}">Alléger</button></div>
  </section>`;
}

export function makeupBlock(t, m) {
  if (!m) return '';
  const target = findSafeDay(state.plan, state.log, m.id, addDays(t, -1));
  return `<section class="card warn"><h2>Séance clé manquée</h2>
    <p><strong>${esc(m.title)}</strong> (${esc(dateLong(m.date))}) n'a pas été faite.</p>
    ${target ? `<p class="muted">Je peux la replacer le <strong>${esc(dateLong(target.date))}</strong> à la place du footing, sans la coller à une autre séance dure ni au lendemain d'un futsal.</p>
      <div class="actions"><button class="btn ghost" data-mk-drop="${m.id}">La laisser tomber</button><button class="btn primary" data-mk-do="${m.id}:${target.id}">La replacer</button></div>`
      : `<p class="muted">Pas de jour sûr d'ici la fin de la semaine : mieux vaut la laisser tomber que surcharger. On reprend le plan normalement.</p>
      <button class="btn" data-mk-drop="${m.id}">OK</button>`}</section>`;
}

export function bindCoachBlocks(t, next) {
  view.querySelector('[data-mk-do]')?.addEventListener('click', async (ev) => {
    const [id, targetId] = ev.currentTarget.dataset.mkDo.split(':');
    const { plan, dropped } = makeUp(state.plan, state.log, id, targetId);
    state.plan = plan;
    state.log[dropped] = { skipped: true, reason: 'rattrapage', at: t };
    persist();
    if (state.pushed[dropped] && garminOn()) {
      api(state.garmin, 'DELETE', `/workouts/${encodeURIComponent(dropped)}`).catch(() => {});
      delete state.pushed[dropped];
    }
    toast('Séance replacée.');
    renderToday();
    pushWeek({ silent: true });
  });
  view.querySelector('[data-mk-drop]')?.addEventListener('click', (ev) => {
    state.log[ev.currentTarget.dataset.mkDrop] = { skipped: true, at: t };
    persist();
    renderToday();
  });
  view.querySelector('#rd-keep')?.addEventListener('click', () => { state.readiness.handled = true; persist(); renderToday(); });
  view.querySelector('#rd-ease')?.addEventListener('click', () => {
    const target = findSafeDay(state.plan, state.log, next.id, t);
    if (target) {
      const { plan } = moveSession(state.plan, next.id, target.date, state.log);
      state.plan = plan;
      toast(`Footing aujourd'hui, « ${next.title} » décalée au ${dateShort(target.date)}.`);
      repushIfNeeded([next.id, target.id]);
    } else {
      state.plan = downgradeToEasy(state.plan, next.id);
      toast('Séance transformée en footing.');
      repushIfNeeded([next.id]);
    }
    state.readiness.handled = true;
    persist();
    renderToday();
  });
  view.querySelector('#rd-short')?.addEventListener('click', () => {
    state.plan = shortenEasy(state.plan, next.id);
    state.readiness.handled = true;
    persist();
    repushIfNeeded([next.id]);
    toast('Footing raccourci.');
    renderToday();
  });
  view.querySelector('#load-ease')?.addEventListener('click', (ev) => {
    const id = ev.currentTarget.dataset.id;
    state.plan = downgradeToEasy(state.plan, id);
    persist();
    repushIfNeeded([id]);
    toast('Séance transformée en footing.');
    renderToday();
  });
}


/** Séances importées de Garmin sans ressenti : on le demande (c'est ce qui sert à adapter le plan). */
export function feelPrompt(t) {
  const todo = allSessions().filter((s) => state.log[s.id]?.source === 'garmin' && !state.log[s.id].feel && s.date >= addDays(t, -7));
  if (!todo.length) return '';
  return `<section class="card"><h2>Comment c'était ?</h2>${todo.map((s) => {
    const e = state.log[s.id];
    const size = e.actualKm != null ? `${num(e.actualKm)} km` : `${Math.round((e.durationSec ?? 0) / 60)} min`;
    return `<div class="feel-row"><p><strong>${esc(s.title.replace(' (si tu y vas)', ''))}</strong> <span class="muted">· ${esc(dateShort(s.date))} · ${size}${e.paceSecPerKm ? ` à ${pace(e.paceSecPerKm)}/km` : ''}${e.avgHr ? ` · ${e.avgHr} bpm` : ''}</span></p>
      <div class="choices">${[['easy', 'Facile'], ['ok', 'Correct'], ['hard', 'Dur']].map(([f, l]) => `<button class="btn small-btn" data-feel="${s.id}:${f}">${l}</button>`).join('')}</div></div>`;
  }).join('')}</section>`;
}

/** État de la montre : une ligne discrète ; le bouton d'envoi n'apparaît que s'il y a quelque chose à envoyer. */
export function syncLine(t) {
  if (!garminOn()) return '';
  const soon = toPush(t);
  const missing = soon.filter((s) => state.pushed[s.id]?.date !== s.date).length;
  const last = state.lastSync ? new Date(state.lastSync).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—';
  return `<section class="sync">
    <p><span>${ICONS.watch} ${missing ? `${missing} séance${missing > 1 ? 's' : ''} à envoyer sur ta montre` : 'Montre à jour'} · ${last}</span><button type="button" id="sync-now">Synchroniser</button></p>
    ${missing ? '<button class="btn" id="push-week">Envoyer sur ma montre</button>' : ''}
    ${state.syncNotices?.length ? `<details class="fold"><summary>Dernières courses importées</summary><ul class="adj">${state.syncNotices.map((n) => `<li>${esc(frDates(n))}</li>`).join('')}</ul></details>` : ''}</section>`;
}

/** Ajoute un footing facile aujourd'hui, en plus du plan (aucune séance déplacée). */
export function addBonusToday() {
  const t = today();
  const sugg = suggestedBonusKm(state.plan, t);
  showSheet(`<h2>Courir en plus aujourd'hui</h2>
    <p class="muted">Un footing facile en plus, sans toucher au reste du plan.</p>
    <label class="field">Distance (km)<input type="number" id="bonus-km" min="1" max="20" step="0.5" value="${sugg}"></label>
    <label class="check"><input type="checkbox" id="bonus-strides"> Avec lignes droites (quelques accélérations courtes en fin de footing)</label>
    <button class="btn primary" id="bonus-go">Ajouter le footing</button>
    <button class="btn ghost" data-close>Annuler</button>`, (sheet) => {
    sheet.querySelector('#bonus-go').addEventListener('click', () => {
      const km = Number(sheet.querySelector('#bonus-km').value) || sugg;
      const strides = sheet.querySelector('#bonus-strides').checked;
      const { plan, id } = addBonus(state.plan, t, { km, strides });
      state.plan = plan;
      delete state.log[id]; // bonus neuf : on efface un éventuel ancien statut (fait / sauté) du même jour
      persist();
      closeSheet();
      pushWeek({ silent: true });
      location.hash = `#/session/${id}`;
    });
  });
}

/** Avance une séance à aujourd'hui, en vérifiant les règles de sécurité. */
export function moveToToday(id) {
  const t = today();
  const s = findSession(id);
  const { plan, swappedWith, conflict, afterSport } = moveSession(state.plan, id, t, state.log);
  state.plan = plan;
  persist();
  const msgs = [`<strong>${esc(s.title)}</strong> est prévue aujourd'hui. Le ${esc(dateLong(s.date))} devient un jour de repos.`];
  if (swappedWith) msgs[0] = `<strong>${esc(s.title)}</strong> est prévue aujourd'hui, et la séance d'aujourd'hui passe au ${esc(dateLong(s.date))}.`;
  if (afterSport) msgs.push('⚠️ Tu as fait du sport intense hier : écoute tes sensations, et n\'hésite pas à lever le pied.');
  if (conflict) {
    const c = findSession(conflict);
    msgs.push(`⚠️ Demain, tu as aussi une séance dure (<strong>${esc(c.title)}</strong>). Deux séances dures d'affilée augmentent le risque de blessure.`);
    showSheet(`<h2>Séance déplacée</h2>${msgs.map((m) => `<p>${m}</p>`).join('')}
      <button class="btn primary" id="dg">Transformer celle de demain en footing</button>
      <button class="btn" data-close>Garder les deux</button>`, (sheet) => {
      sheet.querySelector('#dg').addEventListener('click', () => {
        state.plan = downgradeToEasy(state.plan, conflict);
        persist();
        repushIfNeeded([conflict]);
        closeSheet();
        toast('Séance de demain transformée en footing.');
        route();
      });
    });
  } else {
    showSheet(`<h2>Séance déplacée</h2>${msgs.map((m) => `<p>${m}</p>`).join('')}<button class="btn primary" data-close>OK</button>`);
  }
  repushIfNeeded([id, swappedWith].filter(Boolean));
  if (location.hash === `#/session/${id}`) route(); else location.hash = `#/session/${id}`;
}

/** Sélecteur : amener à aujourd'hui la course ou le renfo de son choix (en forme, ou fatigué et on veut plus doux). */
export function advanceSheet() {
  const t = today();
  const list = movableToToday(state.plan, state.log, t);
  if (!list.length) { toast('Aucune séance à avancer.'); return; }
  const meta = (s) => (s.type === 'strength' ? `renforcement · ~${Math.round(s.min)} min`
    : `${Number(s.km).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km · ~${Math.round(s.min)} min`);
  showSheet(`<h2>Faire une séance aujourd'hui</h2>
    <p class="muted">Choisis la séance à amener à aujourd'hui. Celle d'aujourd'hui, si tu en as une, prendra sa place.</p>
    ${list.map((s) => `<button class="btn adv-opt" data-adv="${esc(s.id)}"><span class="icon">${iconOf(s)}</span>
      <span><strong>${esc(s.title)}</strong><small class="muted">${esc(dateShort(s.date))} · ${meta(s)}</small></span></button>`).join('')}
    <button class="btn ghost" data-close>Annuler</button>`, (sheet) => {
    sheet.querySelectorAll('[data-adv]').forEach((b) => b.addEventListener('click', () => {
      const s = findSession(b.dataset.adv);
      closeSheet();
      if (s.type === 'strength') advanceStrength(s.id); else moveToToday(s.id);
    }));
  });
}

/** Avance un renforcement à aujourd'hui sans toucher à la course du jour (les deux peuvent coexister). */
function advanceStrength(id) {
  const t = today();
  const s = findSession(id);
  const from = s.date;
  const copy = structuredClone(state.plan);
  const moved = copy.weeks.flatMap((w) => w.sessions).find((x) => x.id === id);
  moved.date = t;
  moved.movedFrom = moved.movedFrom ?? from;
  copy.weeks.forEach((w) => w.sessions.sort((a, b) => a.date.localeCompare(b.date)));
  state.plan = copy;
  persist();
  repushIfNeeded([id]);
  showSheet(`<h2>Renforcement avancé</h2><p>Ton renforcement est prévu aujourd'hui. Le ${esc(dateLong(from))} n'en a plus.</p>
    <button class="btn primary" data-close>OK</button>`);
  location.hash = `#/session/${id}`;
}

export function doAdapt(newRace = null) {
  const { plan, adjustment } = adaptPlan(state.plan, state.log, today(), newRace, state.hr, currentLoad());
  state.plan = plan;
  persist();
  refreshPushed();
  showSheet(`<h2>Plan réajusté</h2><ul>${adjustment.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    <button class="btn primary" data-close>OK</button>`);
  route();
}
