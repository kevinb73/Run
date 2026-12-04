// Section « Muscu » (phase 2) : programme haut du corps de référence, indépendant du plan de course.
// Objectif esthétique (sec, dessiné, harmonieux). Pas de suivi à cocher : c'est une référence à suivre.
import { esc } from '../format.js';
import { DAY_SHORT, persist, state, toast, view } from '../core.js';
import { route } from '../app.js';

export const MUSCU_PROGRAM = {
  intro: 'Objectif : un physique sec et dessiné. 2 séances/semaine, haut du corps, espacées de 48-72 h. Échauffe-toi 5-10 min. Charge : les 2-3 dernières répétitions doivent être dures mais propres. Progresse en ajoutant une répétition ou un peu de charge quand une série devient facile. Priorité épaules + dos (la largeur, l\'effet « V »), puis les bras.',
  sessions: [
    {
      name: 'Séance A — Dos & biceps (tirer)',
      focus: 'Largeur et épaisseur du dos, biceps',
      exercises: [
        { name: 'Tirage poulie haute (lat pulldown)', sets: '3 × 10-12', rest: '90 s', cue: 'Coudes vers le bas, serre les omoplates. C\'est lui qui donne le dos large (effet V).' },
        { name: 'Rowing haltère ou machine', sets: '3 × 10-12', rest: '90 s', cue: 'Tire vers la hanche, dos droit. Travaille l\'épaisseur du dos.' },
        { name: 'Oiseau / face pull (épaules arrière)', sets: '3 × 15', rest: '60 s', cue: 'Léger et propre. Épaules rondes + meilleure posture.' },
        { name: 'Curl biceps haltères', sets: '3 × 10-12', rest: '60 s', cue: 'Contrôle la descente, ne balance pas avec le dos.' },
      ],
    },
    {
      name: 'Séance B — Épaules, poitrine & triceps (pousser)',
      focus: 'Largeur d\'épaules, poitrine, triceps',
      exercises: [
        { name: 'Développé épaules haltères ou machine', sets: '3 × 10-12', rest: '90 s', cue: 'Le plus important pour des épaules larges.' },
        { name: 'Développé couché haltères ou machine', sets: '3 × 10-12', rest: '90 s', cue: 'Descente contrôlée, amplitude complète.' },
        { name: 'Élévations latérales', sets: '3 × 15', rest: '60 s', cue: 'LA clé de la largeur d\'épaules. Va léger et propre, pas de triche.' },
        { name: 'Extensions triceps à la poulie', sets: '3 × 12-15', rest: '60 s', cue: 'Le triceps = 2/3 du volume du bras.' },
      ],
    },
  ],
};

export function renderMuscu() {
  const m = state.muscu ?? { enabled: false, days: [] };
  view.innerHTML = `
    <h1>Muscu <span class="muted">· Phase 2</span></h1>
    <section class="card note"><p>${esc(MUSCU_PROGRAM.intro)}</p>
      <p class="muted small">⚠️ À <strong>lancer quand ta récupération est stable</strong> (sommeil, fatigue, poids en baisse). D'ici là, c'est une référence : consulte-la, mais ne l'ajoute pas si la course te fatigue déjà.</p></section>
    ${MUSCU_PROGRAM.sessions.map((s) => `<section class="card">
      <h2>${esc(s.name)}</h2><p class="muted">${esc(s.focus)}</p>
      <ol class="steps">${s.exercises.map((e) => `<li class="step"><span class="what"><span><strong>${esc(e.name)}</strong> <span class="pace">${esc(e.sets)} · récup ${esc(e.rest)}</span></span><small>${esc(e.cue)}</small></span></li>`).join('')}</ol>
    </section>`).join('')}
    <section class="card"><h2>Programmer sur mon calendrier</h2>
      <p class="muted">Facultatif : fais apparaître 2 rappels par semaine sur ta page d'accueil, les jours choisis. Les jours de muscu, tu pourras la noter en un geste (durée + ressenti) : elle <strong>comptera alors dans ta charge</strong>, comme ton arbitrage, pour que l'app t'alerte si tu en fais trop.</p>
      <label class="choice"><input type="checkbox" id="muscu-on" ${m.enabled ? 'checked' : ''}><span>Activer les rappels</span></label>
      <div id="muscu-days" ${m.enabled ? '' : 'hidden'}>
        <p class="field-label">Mes jours de muscu</p>
        <div class="days">${DAY_SHORT.map((d, i) => `<label class="day"><input type="checkbox" name="mday" value="${i}" ${(m.days ?? []).includes(i) ? 'checked' : ''}><span>${esc(d)}</span></label>`).join('')}</div>
      </div>
      <button class="btn primary" id="muscu-save">Enregistrer</button>
    </section>`;
  view.querySelector('#muscu-on').addEventListener('change', (ev) => { view.querySelector('#muscu-days').hidden = !ev.target.checked; });
  view.querySelector('#muscu-save').addEventListener('click', () => {
    const enabled = view.querySelector('#muscu-on').checked;
    const days = [...view.querySelectorAll('[name=mday]:checked')].map((c) => Number(c.value));
    state.muscu = { enabled, days };
    persist();
    toast(enabled ? (days.length ? 'Muscu programmée 💪' : 'Active, mais choisis tes jours.') : 'Rappels muscu désactivés.');
    route();
  });
}
