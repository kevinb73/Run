import * as store from '../store.js';
import { SPORTS, RACES } from '../engine/plan.js';
import { currentWeek } from '../engine/adapt.js';
import { replanDays } from '../engine/replan.js';
import { vdotFromPerformance, predictTime } from '../engine/vdot.js';
import { esc, pace, paceRange, duration, dateLong, dateShort, ZONES } from '../format.js';
import { route } from '../app.js';
import { pauseSheet } from '../care.js';
import { DAY_LONG, DAY_SHORT, closeSheet, fmtDays, normalize, onPause, persist, restoreSheet, setState, showSheet, sportsSummary, state, toast, today, view } from '../core.js';
import { restartOnboarding } from './onboarding.js';
import { doAdapt } from './today.js';
import { bindGarminProfile, garminProfileCard, pushWeek, refreshPushed } from '../sync.js';
import { api } from '../garmin.js';
import { actionRow } from '../ui.js';
import { ICONS } from '../icons.js';
import { pushSupported, loadPushPrefs, enablePush, updatePushPrefs, disablePush } from '../push.js';

/** Modifier ses jours (course, sortie longue, sports, renforcement) sans refaire le plan. */
export function daysSheet() {
  const pr = state.plan.profile;
  const sports = pr.otherSports ?? [];
  const row = (name, checked) => `<div class="days">${DAY_SHORT.map((l, d) => `<label class="day"><input type="checkbox" name="${name}" value="${d}" ${checked(d) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
  const min = state.plan.mode === 'fitness' ? 2 : 3;
  showSheet(`<h2>Mes jours</h2>
    <p class="muted">L'historique est conservé ; seules les séances à venir sont recalculées, à partir de ton niveau actuel.</p>
    <form id="df">
      <p class="lbl">Jours de course (${min} minimum)</p><p class="muted small">Avec 3 jours, l'objectif est de 2 courses par semaine : la 3e est facultative.</p>${row('run', (d) => pr.days.includes(d))}
      <label class="field">Sortie longue<select name="long">${DAY_LONG.map((l, d) => `<option value="${d}" ${d === pr.longRunDay ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${Object.keys(SPORTS).map((k) => `<p class="lbl">${esc(SPORTS[k].label)} (si tu y vas)</p>${row(`sp-${k}`, (d) => sports.some((x) => x.kind === k && x.day === d))}`).join('')}
      <label class="check"><input type="checkbox" name="strength" ${pr.strength === false ? '' : 'checked'}> Renforcement chevilles / genoux (2 × 15 min / sem.)</label>
      <p class="error"></p>
      <button class="btn primary" type="submit">Recalculer la suite du plan</button>
      <button class="btn" type="button" data-close>Annuler</button>
    </form>`, (sheet) => {
    sheet.querySelector('#df').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const f = ev.currentTarget;
      const vals = (n) => [...f.querySelectorAll(`[name="${n}"]:checked`)].map((i) => Number(i.value));
      const days = vals('run');
      const longRunDay = Number(f.long.value);
      const err = f.querySelector('.error');
      if (days.length < min) { err.textContent = `Choisis au moins ${min} jours de course.`; return; }
      if (!days.includes(longRunDay)) { err.textContent = 'Le jour de sortie longue doit être un jour de course.'; return; }
      const otherSports = Object.keys(SPORTS).flatMap((k) => vals(`sp-${k}`).map((day) => ({ day, kind: k })));
      try {
        const { plan, adjustment } = replanDays(state.plan, state.log, today(), { days, longRunDay, otherSports, strength: f.strength.checked });
        state.plan = plan;
        persist();
        closeSheet();
        refreshPushed().then(() => pushWeek({ silent: true }));
        toast(adjustment.reasons[0].split(' Historique')[0]);
        route();
      } catch (ex) { err.textContent = ex.message; }
    });
  });
}

/** Réglage repliable : l'état se lit sans ouvrir, le contenu se déplie sur place. */
const setting = ({ id, icon, title, sub, body, open = false }) => `<details class="setting" id="${id}" ${open ? 'open' : ''}>
    <summary class="act-row"><span class="icon" aria-hidden="true">${ICONS[icon]}</span><span class="row-txt"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span><span class="row-end" aria-hidden="true">${ICONS.next}</span></summary>
    <div class="setting-body">${body}</div></details>`;

/** Saisir un chrono (course ou test) : le plan se recalcule. */
export function newRaceSheet() {
  showSheet(`<h2>Nouveau chrono</h2><p class="muted">Tu as fait une course ou un test ? Le plan se recalcule à partir de ce résultat.</p><form id="nr">
      <div class="choices">${[[5000, '5 km'], [10000, '10 km'], [21097, 'Semi'], [42195, 'Marathon']].map(([m, l]) => `<label class="choice small"><input type="radio" name="d" value="${m}"><span>${l}</span></label>`).join('')}</div>
      ${timeFields()}<p class="error"></p><button class="btn primary" type="submit">Recalculer le plan</button></form>`, (sheet) => {
    sheet.querySelector('#nr').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const d = Number(sheet.querySelector('[name=d]:checked')?.value);
      const sec = readTimeFields(sheet);
      if (!d || !sec) { sheet.querySelector('.error').textContent = 'Distance et temps requis.'; return; }
      const v = vdotFromPerformance(d, sec);
      if (v < 20 || v > 85) { sheet.querySelector('.error').textContent = 'Chrono incohérent, vérifie la saisie.'; return; }
      closeSheet();
      doAdapt({ distanceM: d, timeSec: sec });
    });
  });
}

export function renderProfile() {
  const p = state.plan;
  const pr = p.profile;
  const cur = currentWeek(p, today()) ?? p.weeks[0];
  const restart = pr.fitnessGoal === 'restart';
  const g = state.garmin;
  const paused = onPause(today());
  const sports = pr.otherSports ?? [];
  view.innerHTML = `
    <h1>Profil</h1>
    <section class="card">
      <h2>Niveau et allures</h2>
      ${restart ? '<p class="muted">Pas de chrono à ce stade : l\'objectif est de courir 30 min sans s\'arrêter. Les allures ci-dessous sont indicatives, fie-toi surtout à l\'aisance respiratoire.</p>'
    : `<div class="today-stats"><div><b>${duration(predictTime(cur.vdot, pr.raceDistance))}</b><span>prédiction ${p.mode === 'fitness' ? '5 km' : esc(RACES[pr.raceDistance]?.label ?? `${Math.round(pr.raceDistance / 1000)} km`)}</span></div><div><b>${duration(p.predictedGoalSec)}</b><span>objectif du plan</span></div></div>
      <p class="muted small">VDOT ${String(cur.vdot).replace('.', ',')} (départ ${String(p.vdotStart).replace('.', ',')}, visé ${String(p.vdotGoal).replace('.', ',')})</p>`}
      <table class="paces">${Object.entries(cur.paces).map(([z, r]) => `<tr><td>${ZONES[z].label}</td><td>${paceRange(r)}</td></tr>`).join('')}
        ${p.racePace ? `<tr class="hl"><td>${p.mode === 'fitness' ? 'Allure objectif 5 km' : 'Allure course'}</td><td>${pace(p.racePace)}/km</td></tr>` : ''}</table>
      ${p.warnings.map((w) => `<p class="muted small">${esc(w)}</p>`).join('')}
      <button class="btn" id="new-race">Ajouter un chrono</button>
    </section>
    <h2 class="section-title">Entraînement</h2>
    <section class="card rows">
      ${actionRow({ icon: 'plan', title: 'Mes jours', sub: `Course ${fmtDays(pr.days)} · sortie longue le ${DAY_LONG[pr.longRunDay]}${sports.length ? ` · ${sportsSummary(sports)}` : ''} · renforcement ${pr.strength === false ? 'désactivé' : '2×/sem.'}`, attrs: 'id="days-btn"' })}
      ${paused ? `<div class="act-row"><span class="icon">${ICONS.pause}</span><span class="row-txt"><strong>En pause</strong><small>jusqu'au ${esc(dateLong(state.pause.until))} · reprise anticipée sur l'accueil</small></span></div>`
    : actionRow({ icon: 'pause', title: 'Faire une pause', sub: 'Maladie, blessure, vacances : reprise en douceur ensuite', attrs: 'id="pause-btn"' })}
      ${actionRow({ icon: 'muscu', title: 'Muscu', sub: 'Haut du corps et jambes (phase 2)', href: '#/muscu' })}
      ${p.adjustments.length ? setting({ id: 'set-adj', icon: 'history', title: 'Historique des ajustements', sub: `${p.adjustments.length} · dernier le ${dateShort(p.adjustments.at(-1).date)}`, body: `<ul class="adj">${p.adjustments.slice().reverse().map((a) => `<li><strong>${esc(dateShort(a.date))}</strong> — ${a.reasons.map(esc).join(' ')}</li>`).join('')}</ul>` }) : ''}
    </section>
    <h2 class="section-title">Connexions</h2>
    <section class="card rows">
      ${setting({ id: 'set-garmin', icon: 'watch', title: 'Montre Garmin', sub: g?.connected ? `Connectée${g.name ? ` · ${g.name}` : ''}` : g?.url ? 'Serveur OK, compte à connecter' : 'À connecter', body: garminProfileCard(), open: !g?.connected })}
      ${g?.connected ? setting({ id: 'rem-card', icon: 'bell', title: 'Rappels de séance', sub: 'La veille au soir et le jour même', body: '<p class="muted">Deux notifications possibles, chacune avec son heure : la veille au soir (anticiper) et le jour même (ne pas oublier). Rien les jours de repos.</p><div id="rem-body"><p class="muted">Chargement…</p></div>' })
      + setting({ id: 'gpt-card', icon: 'chat', title: 'Coach ChatGPT', sub: 'Lit ton plan pour en discuter avec toi', body: '<p class="muted">ChatGPT peut lire ton plan, tes séances, ta charge et ta forme pour en discuter avec toi. Il ne lit qu\'au moment où tu lui poses une question, et ne peut rien modifier.</p><button class="btn" id="gpt-url">Afficher l\'adresse du connecteur</button><div id="gpt-out" hidden></div>' })
      + setting({ id: 'convoc-card', icon: 'mail', title: 'Import des convocations', sub: 'Arbitrages lus dans tes mails', body: '<p class="muted">Une tâche automatique peut lire tes convocations d\'arbitrage (Gmail) et les déposer ici en propositions à valider. Cette adresse est en <strong>écriture seule</strong> : elle ne peut que proposer un arbitrage, jamais lire tes données ni modifier ton plan.</p><button class="btn" id="convoc-url">Afficher l\'adresse d\'import</button><div id="convoc-out" hidden></div>' }) : ''}
    </section>
    <h2 class="section-title">Données</h2>
    <section class="card rows">
      ${actionRow({ icon: 'save', title: 'Exporter', sub: g?.url ? 'Sauvegarde automatique sur ton serveur (20 versions), export en complément' : 'Tout est sur ton téléphone : exporte de temps en temps', attrs: 'id="export"' })}
      <label class="act-row"><span class="icon">${ICONS.history}</span><span class="row-txt"><strong>Importer</strong><small>Restaurer un fichier exporté</small></span><span class="row-end">${ICONS.next}</span><input type="file" accept="application/json" id="import" hidden></label>
      ${actionRow({ icon: 'edit', title: 'Refaire le questionnaire', sub: 'Nouvel objectif, nouveau plan', attrs: 'id="redo"' })}
    </section>
    <p class="muted center small">Run Coach · v1.0</p>`;

  bindGarminProfile();
  view.querySelector('#pause-btn')?.addEventListener('click', pauseSheet);
  view.querySelector('#days-btn')?.addEventListener('click', daysSheet);
  bindChatgpt();
  bindConvoc();
  bindReminders();
  view.querySelector('#g-restore')?.addEventListener('click', () => {
    if (confirm('Remplacer le plan de ce téléphone par la dernière sauvegarde du serveur ?')) restoreSheet();
  });
  view.querySelector('#new-race').addEventListener('click', newRaceSheet);
  view.querySelector('#export').addEventListener('click', () => {
    const blob = new Blob([store.exportJSON(state)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `run-coach-${today()}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  });
  view.querySelector('#import').addEventListener('change', async (ev) => {
    try {
      setState(normalize({ ...store.importJSON(await ev.target.files[0].text()), garmin: state.garmin }));
      persist();
      toast('Sauvegarde restaurée.');
      route();
    } catch (ex) { toast(ex.message); }
  });
  view.querySelector('#redo').addEventListener('click', () => {
    if (!confirm('Générer un nouveau plan ? L\'historique des séances du plan actuel sera effacé.')) return;
    restartOnboarding(p);
    location.hash = '#/onboarding';
  });
}


export function timeFields() {
  return `<div class="time-input">
    <label><input type="number" inputmode="numeric" min="0" name="h" placeholder="0"><span>h</span></label>
    <label><input type="number" inputmode="numeric" min="0" max="59" name="m" placeholder="00"><span>min</span></label>
    <label><input type="number" inputmode="numeric" min="0" max="59" name="s" placeholder="00"><span>s</span></label></div>`;
}

export function readTimeFields(root) {
  const v = (n) => Number(root.querySelector(`[name=${n}]`).value || 0);
  const t = v('h') * 3600 + v('m') * 60 + v('s');
  return t > 0 ? t : null;
}

function bindConvoc() {
  view.querySelector('#convoc-url')?.addEventListener('click', async (ev) => {
    const out = view.querySelector('#convoc-out');
    ev.currentTarget.disabled = true;
    try {
      const { path } = await api(state.garmin, 'GET', '/convoc-url');
      const url = state.garmin.url.replace(/\/$/, '') + path;
      out.innerHTML = `<p class="gpt-url"><code>${esc(url)}</code></p>
        <button class="btn primary" id="convoc-copy">Copier l'adresse</button>
        <p class="muted small">⚠️ À donner uniquement à la tâche d'import des convocations. Écriture seule, mais ne la partage pas publiquement.</p>`;
      out.hidden = false;
      out.querySelector('#convoc-copy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(url); toast('Adresse copiée.'); } catch { toast('Copie impossible : sélectionne l\'adresse à la main.'); }
      });
    } catch (ex) {
      out.innerHTML = `<p class="error">${/404|introuvable|Not Found/i.test(ex.message) ? 'Ton serveur n\'est pas encore à jour (mise à jour automatique dans l\'heure qui suit la fusion). Réessaie un peu plus tard.' : esc(ex.message)}</p>`;
      out.hidden = false;
    }
  });
}

function bindChatgpt() {
  view.querySelector('#gpt-url')?.addEventListener('click', async (ev) => {
    const out = view.querySelector('#gpt-out');
    ev.currentTarget.disabled = true;
    try {
      const { path } = await api(state.garmin, 'GET', '/mcp-url');
      const url = state.garmin.url.replace(/\/$/, '') + path;
      out.innerHTML = `<p class="gpt-url"><code>${esc(url)}</code></p>
        <button class="btn primary" id="gpt-copy">Copier l'adresse</button>
        <ol class="gpt-steps">
          <li>Sur <strong>chatgpt.com</strong> (navigateur, pas l'app) : Paramètres → Applications / Connecteurs → Avancé → active le <strong>mode développeur</strong>.</li>
          <li>Ajoute une application / un serveur MCP personnalisé : nom « Run Coach », colle l'adresse, authentification <strong>Aucune</strong>.</li>
          <li>Dans une conversation, active « Run Coach » puis demande par exemple : « Comment s'est passée ma semaine ? »</li>
        </ol>
        <p class="muted small">⚠️ Cette adresse donne accès à tes données d'entraînement : ne la partage pas. Les menus de ChatGPT changent souvent ; si l'intitulé diffère, cherche « connecteur » ou « MCP ».</p>`;
      out.hidden = false;
      out.querySelector('#gpt-copy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(url); toast('Adresse copiée.'); } catch { toast('Copie impossible : sélectionne l\'adresse à la main.'); }
      });
    } catch (ex) {
      out.innerHTML = `<p class="error">${/404|introuvable|Not Found/i.test(ex.message) ? 'Ton serveur n\'est pas encore à jour (mise à jour automatique dans l\'heure qui suit la fusion). Réessaie un peu plus tard.' : esc(ex.message)}</p>`;
      out.hidden = false;
      ev.currentTarget.disabled = false;
    }
  });
}

/** Rappels de séance : « la veille au soir » et « le jour même », heures réglables. */
const remRow = (k, label, cfg) => `<label class="check rem-on"><input type="checkbox" name="${k}-on" ${cfg.enabled ? 'checked' : ''}> ${label}</label>
  <label class="field rem-time">Heure<input type="time" name="${k}-time" value="${esc(cfg.time)}"></label>`;

function renderReminders(prefs, msg = '') {
  const body = view.querySelector('#rem-body');
  if (!body) return;
  if (!pushSupported()) {
    body.innerHTML = '<p class="muted">Pour recevoir les rappels, ouvre l\'app depuis l\'icône de ton écran d\'accueil (pas dans Safari).</p>';
    return;
  }
  body.innerHTML = `<form id="rem-form">
    <p class="lbl">La veille au soir</p>${remRow('eve', 'Activer', prefs.eve)}
    <p class="lbl">Le jour même</p>${remRow('day', 'Activer', prefs.day)}
    <p class="error">${esc(msg)}</p>
    <button class="btn primary" type="submit">${prefs.subscribed ? 'Enregistrer' : 'Activer les rappels'}</button>
    ${prefs.subscribed ? '<button class="btn ghost" type="button" id="rem-off">Désactiver tous les rappels</button>' : ''}
  </form>`;
  body.querySelector('#rem-form').addEventListener('submit', (ev) => saveReminders(ev, prefs.subscribed));
  body.querySelector('#rem-off')?.addEventListener('click', async () => {
    try { await disablePush(); toast('Rappels désactivés.'); renderReminders({ subscribed: false, eve: prefs.eve, day: prefs.day }); }
    catch (ex) { toast(ex.message); }
  });
}

function readReminders(form) {
  return {
    eve: { enabled: form['eve-on'].checked, time: form['eve-time'].value || '20:00' },
    day: { enabled: form['day-on'].checked, time: form['day-time'].value || '07:00' },
  };
}

async function saveReminders(ev, alreadyOn) {
  ev.preventDefault();
  const form = ev.currentTarget;
  const btn = form.querySelector('[type=submit]');
  btn.disabled = true;
  const prefs = readReminders(form);
  try {
    if (alreadyOn) await updatePushPrefs(prefs); else await enablePush(prefs);
    toast('Rappels enregistrés.');
    renderReminders({ subscribed: true, ...prefs });
  } catch (ex) {
    btn.disabled = false;
    form.querySelector('.error').textContent = ex.message;
  }
}

/** Les réglages se chargent à l'ouverture du volet (plus de bouton intermédiaire). */
function bindReminders() {
  const card = view.querySelector('#rem-card');
  card?.addEventListener('toggle', async () => {
    if (!card.open || card.dataset.loaded) return;
    card.dataset.loaded = '1';
    try {
      renderReminders(pushSupported() ? await loadPushPrefs() : { eve: { enabled: true, time: '20:00' }, day: { enabled: true, time: '07:00' }, subscribed: false });
    } catch (ex) {
      delete card.dataset.loaded;
      view.querySelector('#rem-body').innerHTML = `<p class="error">${esc(ex.message)}</p>`;
    }
  });
}
