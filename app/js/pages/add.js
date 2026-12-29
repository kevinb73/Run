// Bouton « + » : une seule porte d'entrée pour tout ce qu'on ajoute (activité, course en plus, muscu, pause, chrono).
import { canAddBonus, movableToToday } from '../engine/reschedule.js';
import { painAdvice } from '../engine/pain.js';
import { esc } from '../format.js';
import { closeSheet, onPause, showSheet, sportIcon, state, today } from '../core.js';
import { pauseSheet } from '../care.js';
import { actionRow } from '../ui.js';
import { MUSCU_PROGRAM } from './muscu.js';
import { newRaceSheet } from './profile.js';
import { ACT_KINDS, addBonusToday, advanceSheet, alreadyRan, logActivitySheet } from './today.js';

export function addSheet() {
  const t = today();
  // Mêmes garde-fous que l'accueil : rien à courir en plus si une douleur impose l'arrêt, en pause, ou si on a déjà couru.
  const canRun = !alreadyRan(t) && !onPause(t) && painAdvice(state.plan, state.log, t, state.painResolvedAt)?.level !== 'stop';
  const bonus = canRun && canAddBonus(state.plan, state.log, t);
  const other = canRun && movableToToday(state.plan, state.log, t).length > 0;
  showSheet(`<h2>Noter une activité</h2>
    <div class="kinds">${ACT_KINDS.map(([k, l]) => `<button type="button" class="kind" data-add="${k}"><span class="icon">${sportIcon(k)}</span>${esc(l)}</button>`).join('')}</div>
    ${bonus || other ? `<h2>Courir aujourd'hui</h2><div class="rows">
      ${bonus ? actionRow({ icon: 'easy', title: 'Footing en plus', sub: 'Sans toucher au reste du plan', attrs: 'data-add-bonus' }) : ''}
      ${other ? actionRow({ icon: 'swap', title: 'Une autre séance du plan', sub: 'L\'amener à aujourd\'hui', attrs: 'data-add-advance' }) : ''}</div>` : ''}
    <h2>Lancer une muscu guidée</h2>
    <div class="kinds three">${MUSCU_PROGRAM.sessions.map((s, i) => {
    const [name, focus] = s.name.split(' — ');
    return `<a class="kind" href="#/muscu/${i}"><strong>${esc(name.replace('Séance ', ''))}</strong><small>${esc(focus.split(/[(,]/)[0])}</small></a>`;
  }).join('')}</div>
    <h2>Autre</h2><div class="rows">
      ${actionRow({ icon: 'race-pace', title: 'Nouveau chrono', sub: 'Course ou test : le plan se recalcule', attrs: 'data-add-race' })}
      ${onPause(t) ? '' : actionRow({ icon: 'pause', title: 'Faire une pause', sub: 'Maladie, blessure, vacances', attrs: 'data-add-pause' })}</div>`, (sheet) => {
    const on = (sel, fn) => sheet.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => { closeSheet(); fn(b); }));
    on('[data-add]', (b) => logActivitySheet(t, b.dataset.add));
    on('[data-add-bonus]', addBonusToday);
    on('[data-add-advance]', advanceSheet);
    on('[data-add-race]', newRaceSheet);
    on('[data-add-pause]', pauseSheet);
  });
}
