// Vue semaine unifiée : course + muscu + sports (notés ou importés de la montre), sur un seul écran,
// avec un repère de charge en haut pour éviter d'en empiler trop.
import { PHASES, SPORTS } from '../engine/plan.js';
import { currentWeek } from '../engine/adapt.js';
import { esc, dateShort } from '../format.js';
import { addDays, mondayOf, weekday } from '../engine/dates.js';
import { watchSports, LOAD_LABELS } from '../engine/load.js';
import { painAdvice } from '../engine/pain.js';
import { allSessions, DAY_LONG, extraSportOn, iconOf, isRunType, sportIcon, state, today, view, weekOf } from '../core.js';
import { currentLoad } from './today.js';

const ZONE = {
  low: { cls: '', txt: 'Charge en baisse — tu peux pousser un peu si la forme suit.' },
  optimal: { cls: '', txt: 'Charge en zone optimale — tu es au bon endroit. 👍' },
  elevated: { cls: 'warn', txt: 'Charge élevée — surveille ta récup, évite d\'enchaîner les séances dures.' },
  high: { cls: 'warn', txt: 'Charge trop élevée ⚠️ — allège cette semaine (enlève une séance, pas la plus dure).' },
};

function loadBanner() {
  const l = currentLoad();
  if (!l.enoughData) {
    return `<section class="card"><p class="muted">Charge des 7 derniers jours : ${Math.round(l.acute)}. Le ratio sera fiable après ~2 semaines de données.</p></section>`;
  }
  const z = ZONE[l.zone] ?? ZONE.optimal;
  return `<section class="card ${z.cls}"><div class="row between"><h2>Charge ${LOAD_LABELS[l.zone]}</h2><span class="muted">ratio ${l.ratio}</span></div>
    <p class="muted">${z.txt}</p></section>`;
}

function dayItems(d, t) {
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
    const meta = s.type === 'strength' ? `~${s.min} min` : s.optional ? 'facultatif' : `${s.km} km`;
    items.push({ icon: iconOf(s), label: s.title, meta, status });
  }
  const place = coversRun ? ' · à la place de ta course' : '';
  // Sports enregistrés par la montre (arbitrage/futsal/HIIT).
  for (const w of ws) {
    items.push({ icon: sportIcon(w.kind), label: SPORTS[w.kind]?.label ?? 'Sport', meta: `${Math.round((w.durationSec ?? 0) / 60)} min · montre ✓${place}`, status: 'done' });
  }
  // Sport noté à la main (sauf si la montre l'a déjà capté ce jour-là).
  if (xs && !ws.length) {
    items.push({ icon: sportIcon(xs.kind), label: SPORTS[xs.kind]?.label ?? 'Sport', meta: xs.done ? `${xs.sportMin ?? '?'} min · noté${place}` : 'prévu', status: xs.done ? 'done' : 'todo' });
  }
  // Muscu : faite (notée) ou prévue (jour choisi).
  const m = state.muscu;
  const mLog = (m?.log ?? []).find((x) => x.date === d && x.done);
  if (mLog) items.push({ icon: sportIcon('muscu'), label: 'Muscu', meta: `${mLog.min} min · noté`, status: 'done' });
  else if (m?.enabled && (m.days ?? []).includes(weekday(d))) items.push({ icon: sportIcon('muscu'), label: 'Muscu', meta: 'prévue', status: 'todo' });
  return items;
}

export function renderSemaine() {
  const t = today();
  const wkToday = weekOf(t);
  const week = wkToday ?? currentWeek(state.plan, t) ?? state.plan.weeks[0];
  // La semaine du plan contient aujourd'hui par construction ; sinon on retombe sur la semaine calendaire
  // pour que la ligne « aujourd'hui » soit toujours présente.
  const start = wkToday ? week.start : mondayOf(t);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const rows = days.map((d) => {
    const items = dayItems(d, t);
    const body = items.length
      ? items.map((it) => `<div class="wk-item st-${it.status}"><span class="icon">${it.icon}</span><span class="wk-lbl"><span>${esc(it.label)}</span><small class="muted">${esc(it.meta)}</small></span></div>`).join('')
      : '<div class="wk-rest muted">repos</div>';
    return `<div class="wk-day ${d === t ? 'today' : ''}">
      <div class="wk-date"><strong>${DAY_LONG[weekday(d)]}</strong><small class="muted">${esc(dateShort(d))}</small></div>
      <div class="wk-items">${body}</div>
    </div>`;
  }).join('');
  // Compteur clair : les courses (la colonne vertébrale) et le sport en bonus, comptés séparément.
  const sportOn = (d) => watchSports(state.acts).some((w) => w.date === d) || !!(extraSportOn(d)?.done);
  const runsAll = week.sessions.filter((s) => !s.optional && isRunType(s));
  const runsDone = runsAll.filter((s) => state.log[s.id]?.done || sportOn(s.date)).length;
  const runDates = new Set(runsAll.map((s) => s.date));
  const sportBonus = days.filter((d) => sportOn(d) && !runDates.has(d)).length;
  const end = addDays(start, 7);
  const muscuDone = (state.muscu?.log ?? []).filter((x) => x.done && x.date >= start && x.date < end).length;
  const left = runsAll.length - runsDone;
  // Garde-fou : on n'incite JAMAIS à finir le compteur quand le corps doit récupérer (douleur, charge
  // élevée, semaine allégée). L'incitation s'efface, voire s'inverse en « ne force pas ».
  const load = currentLoad();
  const pain = painAdvice(state.plan, state.log, t, state.painResolvedAt);
  const easeReason = (pain && (pain.level === 'stop' || pain.level === 'caution'))
    ? `ton corps te signale une douleur (${pain.zone}), le repos prime`
    : (load.enoughData && (load.zone === 'high' || load.zone === 'elevated'))
      ? 'ta charge est élevée cette semaine'
      : week.recovery ? 'c\'est une semaine allégée, l\'objectif est de récupérer' : null;
  let note;
  if (left <= 0) {
    note = easeReason ? `Tes courses sont faites — et n'en rajoute surtout pas : ${easeReason}.` : 'Toutes tes courses sont faites, bravo ! 🎉';
  } else if (easeReason) {
    note = `Tu es à ${runsDone}/${runsAll.length}, et c'est très bien comme ça : ${easeReason}. La ou les courses restantes ne sont pas une obligation cette semaine.`;
  } else {
    note = `Plus que ${left} course${left > 1 ? 's' : ''} cette semaine 💪`;
  }
  const summary = `<section class="card wk-summary${easeReason ? ' wk-ease' : ''}">
    <p class="wk-count"><strong>Courses ${runsDone}/${runsAll.length}</strong>${sportBonus ? ` · <strong>+${sportBonus} sport bonus</strong> 🔥` : ''}${muscuDone ? ` · ${muscuDone} muscu` : ''}</p>
    <p class="muted small">${note}${sportBonus && !easeReason ? ' Le sport (futsal, arbitrage) est compté en bonus, pas comme une course.' : ''}</p>
  </section>`;
  view.innerHTML = `<h1>Ma semaine</h1>
    <p class="muted">Semaine ${week.index + 1} · ${PHASES[week.phase].label}${week.recovery ? ' · allégée' : ''}</p>
    ${summary}
    ${loadBanner()}
    <section class="card wk">${rows}</section>
    <a class="btn ghost" href="#/">← Retour à l'accueil</a>`;
}
