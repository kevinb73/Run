// Section « Muscu » (phase 2) : programme haut du corps, esthétique (sec, dessiné, harmonieux).
// Pédagogique : pour chaque exercice, la machine, le pas à pas, les erreurs, le tempo,
// une illustration (SVG, hors-ligne) et un lien démo vidéo.
import { esc } from '../format.js';
import { DAY_SHORT, persist, state, today, toast, view } from '../core.js';
import { route } from '../app.js';

// Petite illustration au trait (hérite de la couleur du texte, marche hors-ligne).
const FIG = (inner) => `<svg class="exo-fig" viewBox="0 0 48 48" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
// Recherche vidéo via Google (robuste sur mobile : pas de détournement vers l'app YouTube
// qui gère mal les liens de recherche ; les vidéos remontent en tête des résultats).
const demo = (q) => `https://www.google.com/search?q=${encodeURIComponent(q + ' musculation technique exécution')}`;

export const MUSCU_PROGRAM = {
  intro: 'Objectif : un physique sec et dessiné (pas de volume de bodybuilder). 2 séances/semaine, haut du corps, espacées de 48-72 h. Échauffe-toi 5-10 min (cardio léger + une série légère par exercice). Charge : les 2-3 dernières répétitions doivent être dures mais propres. Progresse en ajoutant une répétition, puis un peu de charge, quand une série devient facile.',
  sessions: [
    {
      name: 'Séance A — Dos & biceps (tirer)',
      focus: 'Largeur et épaisseur du dos, biceps',
      exercises: [
        {
          name: 'Tirage poulie haute', muscle: 'Grand dorsal (dos large, effet « V »)',
          equip: 'Machine « lat pulldown » / poulie haute', alt: 'À défaut : tractions assistées, ou élastique accroché en hauteur',
          sets: '3 × 10-12', rest: '90 s',
          steps: ['Assieds-toi, cuisses bloquées sous les coussins, prise un peu plus large que les épaules.', 'Tire la barre vers le haut de la poitrine en serrant les omoplates, coudes vers le bas.', 'Retiens la remontée (ne laisse pas la barre te tirer vers le haut).'],
          mistakes: 'Ne tire pas avec les bras ni en te penchant en arrière : c\'est le dos qui travaille.',
          tempo: 'Tire en 1 s, remonte en 2-3 s. Expire en tirant.',
          fig: FIG('<path d="M12 9h24"/><path d="M18 9v3M30 9v3"/><circle cx="24" cy="21" r="3.2"/><path d="M24 24v9"/><path d="M24 25l-7-12M24 25l7-12"/><path d="M24 40v5M21 42l3 3 3-3"/>'),
        },
        {
          name: 'Rowing (tirage horizontal)', muscle: 'Épaisseur du dos, milieu du dos',
          equip: 'Machine rowing assis, ou poulie basse', alt: 'À défaut : rowing haltère un bras appuyé sur un banc',
          sets: '3 × 10-12', rest: '90 s',
          steps: ['Dos droit, poitrine sortie, bras tendus devant.', 'Tire les poignées vers le bas des côtes / le nombril, coudes près du corps.', 'Serre les omoplates en fin de mouvement, puis reviens contrôlé.'],
          mistakes: 'Ne t\'avachis pas et n\'utilise pas l\'élan du dos : le buste reste fixe.',
          tempo: 'Tire en 1 s, reviens en 2-3 s. Expire en tirant.',
          fig: FIG('<circle cx="14" cy="16" r="3.2"/><path d="M14 19v8l-2 7"/><path d="M14 22l9 2"/><path d="M23 24l6-2"/><path d="M34 20l-5 2 3 4" /><path d="M23 24h-9"/>'),
        },
        {
          name: 'Oiseau / face pull', muscle: 'Épaules arrière (posture, épaules rondes)',
          equip: 'Poulie à hauteur de visage (corde), ou machine « reverse pec-deck »', alt: 'À défaut : oiseau avec haltères légers, buste penché',
          sets: '3 × 15', rest: '60 s',
          steps: ['Saisis la corde/poignées bras tendus devant, à hauteur des yeux.', 'Tire vers le visage en écartant les mains, coudes hauts.', 'Reviens lentement, bras tendus.'],
          mistakes: 'Va léger et propre : c\'est un exercice de santé d\'épaule, pas de force.',
          tempo: 'Tire en 1 s, reviens en 2-3 s.',
          fig: FIG('<circle cx="24" cy="12" r="3.2"/><path d="M24 15v12"/><path d="M24 18l-8-3M24 18l8-3"/><path d="M16 15l-4 4M32 15l4 4"/><path d="M24 27l-4 8M24 27l4 8"/>'),
        },
        {
          name: 'Curl biceps', muscle: 'Biceps',
          equip: 'Haltères, ou barre EZ, ou poulie basse', alt: 'À défaut : élastique sous les pieds',
          sets: '3 × 10-12', rest: '60 s',
          steps: ['Debout, coudes collés au corps, bras tendus, paumes vers l\'avant.', 'Monte les charges en pliant les coudes, sans bouger les épaules.', 'Redescends lentement jusqu\'à bras tendus.'],
          mistakes: 'Ne balance pas avec le dos et ne monte pas les coudes : seuls les avant-bras bougent.',
          tempo: 'Monte en 1 s, descends en 2-3 s. La descente fait grossir le bras.',
          fig: FIG('<circle cx="24" cy="11" r="3.2"/><path d="M24 14v13"/><path d="M24 17l-7 6 2 4M24 17l7 6-2 4"/><path d="M24 27l-4 8M24 27l4 8"/>'),
        },
      ],
    },
    {
      name: 'Séance B — Épaules, poitrine & triceps (pousser)',
      focus: 'Largeur d\'épaules, poitrine, triceps',
      exercises: [
        {
          name: 'Développé épaules', muscle: 'Épaules (le plus important pour la largeur)',
          equip: 'Machine « shoulder press », ou haltères assis dossier droit', alt: 'À défaut : développé haltères debout',
          sets: '3 × 10-12', rest: '90 s',
          steps: ['Assis, dos calé, charges au niveau des épaules, coudes vers l\'avant-bas.', 'Pousse vers le haut sans verrouiller brutalement les coudes.', 'Redescends contrôlé jusqu\'aux épaules.'],
          mistakes: 'Ne cambre pas le bas du dos : gaine les abdos, buste stable.',
          tempo: 'Pousse en 1 s, descends en 2-3 s. Expire en poussant.',
          fig: FIG('<circle cx="24" cy="21" r="3.2"/><path d="M24 24v10"/><path d="M24 25l-6 2M24 25l6 2"/><path d="M18 27l-2-7M30 27l2-7"/><path d="M16 11h4M28 11h4"/><path d="M24 34l-4 6M24 34l4 6"/>'),
        },
        {
          name: 'Développé couché', muscle: 'Poitrine, épaules avant, triceps',
          equip: 'Machine « chest press », ou haltères/barre sur banc plat', alt: 'À défaut : pompes (lesté si trop facile)',
          sets: '3 × 10-12', rest: '90 s',
          steps: ['Allongé (ou machine), poignées au niveau de la poitrine.', 'Pousse vers l\'avant/haut, amplitude complète.', 'Reviens lentement, sans relâcher d\'un coup.'],
          mistakes: 'Garde les omoplates serrées et les poignets dans l\'axe des avant-bras.',
          tempo: 'Pousse en 1 s, reviens en 2-3 s. Expire en poussant.',
          fig: FIG('<path d="M8 32h28"/><circle cx="13" cy="28" r="3"/><path d="M16 29h13"/><path d="M29 29l5-6M29 29l5 1"/><path d="M34 20v12M30 22l4-2 4 2"/>'),
        },
        {
          name: 'Élévations latérales', muscle: 'Épaules sur les côtés (LA clé de la largeur)',
          equip: 'Haltères légers, ou poulie basse un bras', alt: 'À défaut : élastique sous les pieds',
          sets: '3 × 15', rest: '60 s',
          steps: ['Debout, bras le long du corps, légère flexion des coudes.', 'Monte les bras sur les côtés jusqu\'à l\'horizontale (hauteur épaules).', 'Redescends lentement, sans relâcher.'],
          mistakes: 'Va léger et propre, pas de triche : ne monte pas plus haut que les épaules, pas d\'élan.',
          tempo: 'Monte en 1-2 s, descends en 2-3 s.',
          fig: FIG('<circle cx="24" cy="12" r="3.2"/><path d="M24 15v14"/><path d="M24 18l-10 1M24 18l10 1"/><path d="M14 19l-1 5M34 19l1 5"/><path d="M24 29l-4 8M24 29l4 8"/><path d="M11 24l3-3 3 3M31 24l3-3 3 3"/>'),
        },
        {
          name: 'Extensions triceps à la poulie', muscle: 'Triceps (2/3 du volume du bras)',
          equip: 'Poulie haute (corde ou barre)', alt: 'À défaut : extensions haltère au-dessus de la tête, ou dips entre deux bancs',
          sets: '3 × 12-15', rest: '60 s',
          steps: ['Face à la poulie haute, coudes collés au corps, avant-bras vers le haut.', 'Tends les bras vers le bas sans décoller les coudes.', 'Remonte lentement, coudes toujours fixes.'],
          mistakes: 'Seuls les avant-bras bougent : les coudes restent collés et immobiles.',
          tempo: 'Tends en 1 s, remonte en 2-3 s. Expire en tendant.',
          fig: FIG('<path d="M24 6h4"/><path d="M26 6v8"/><circle cx="20" cy="14" r="3.2"/><path d="M20 17v12"/><path d="M20 19l5 -4"/><path d="M25 15l1 10M26 25l-4 4" /><path d="M20 29l-3 8" /><path d="M31 23v4M29 25l2 2 2-2"/>'),
        },
      ],
    },
    {
      name: 'Séance C — Jambes (presse, ischios, mollets)',
      focus: 'Force des jambes : explosivité (accélération, appuis, contre-attaques), stabilité et prévention des blessures. Espace-la de 48-72 h des autres séances.',
      exercises: [
        {
          name: 'Presse à cuisses', muscle: 'Quadriceps et fessiers (base de la poussée)',
          equip: 'Machine « presse à cuisses » (leg press)', alt: 'À défaut : squat au poids du corps sur une chaise (assis-debout contrôlé)',
          sets: '3 × 10-12', rest: '120 s',
          steps: ['Cale bien le dos et les fesses contre le dossier, pieds largeur d\'épaules au milieu du plateau.', 'Descends en pliant les genoux jusqu\'à ~90°, genoux dans l\'axe des pieds (sans décoller les fesses).', 'Pousse avec les talons sans verrouiller brutalement les genoux en fin de mouvement.'],
          mistakes: 'Ne décolle pas les fesses du siège et ne claque pas les genoux en extension : tu es lourd, protège les articulations.',
          tempo: 'Pousse en 1 s, descends en 2-3 s. Expire en poussant.',
          fig: FIG('<path d="M9 10v24"/><circle cx="14" cy="15" r="3"/><path d="M11 24h5"/><path d="M16 24l7 -3 6 5"/><path d="M31 18v12"/><path d="M33 21h4M33 29h4"/>'),
        },
        {
          name: 'Leg curl (ischio-jambiers)', muscle: 'Arrière des cuisses (sprint, freinage, anti-claquage)',
          equip: 'Machine « leg curl » (assis ou allongé)', alt: 'À défaut : pont fessier sur une jambe, ou glissement des talons au sol',
          sets: '3 × 10-12', rest: '90 s',
          steps: ['Règle la machine : l\'axe aligné avec tes genoux, le rouleau juste au-dessus des talons.', 'Ramène les talons vers les fesses en contractant l\'arrière des cuisses.', 'Retiens le retour sur 2-3 s, ne laisse pas la charge redescendre seule.'],
          mistakes: 'Ne décolle pas le bassin et ne prends pas d\'élan : c\'est l\'arrière de la cuisse qui travaille, pas le dos.',
          tempo: 'Fléchis en 1 s, reviens en 2-3 s.',
          fig: FIG('<circle cx="12" cy="15" r="3"/><path d="M12 18v6"/><path d="M12 24h13"/><path d="M25 24v7"/><path d="M25 31l6 3"/><path d="M29 36h4"/>'),
        },
        {
          name: 'Fentes', muscle: 'Quadriceps, fessiers et équilibre (appuis, changements de direction)',
          equip: 'Au poids du corps, puis avec 2 haltères le long du corps', alt: 'À défaut : presse à cuisses une jambe, ou montées sur un step',
          sets: '3 × 10 par jambe', rest: '90 s',
          steps: ['Fais un grand pas en avant et descends le genou arrière vers le sol, buste droit.', 'Le genou avant reste au-dessus de la cheville (ne dépasse pas trop les orteils).', 'Pousse sur le talon avant pour revenir, puis change de jambe. Commence au poids du corps.'],
          mistakes: 'Ne laisse pas le genou avant partir vers l\'intérieur. Au début, tiens-toi à un appui pour l\'équilibre.',
          tempo: 'Descends en 2 s, remonte en 1 s. Contrôle, ne te laisse pas tomber.',
          fig: FIG('<circle cx="22" cy="10" r="3"/><path d="M22 13v10"/><path d="M22 23l-8 12"/><path d="M14 35h5"/><path d="M22 23l8 9"/><path d="M30 32v5"/><path d="M22 16l-6 3M22 16l6 3"/>'),
        },
        {
          name: 'Mollets debout', muscle: 'Mollets (poussée, détente, solidité de la cheville)',
          equip: 'Machine « mollets debout », ou à la presse (pointes de pieds sur le plateau)', alt: 'À défaut : montées sur la pointe des pieds sur une marche, une main en appui',
          sets: '3 × 15', rest: '60 s',
          steps: ['Pointes de pieds sur le bord d\'une marche ou du plateau, talons dans le vide.', 'Monte le plus haut possible sur la pointe des pieds, marque 1 s en haut.', 'Descends lentement jusqu\'à sentir l\'étirement du mollet.'],
          mistakes: 'Ne fais pas de petits rebonds rapides : amplitude complète et temps d\'arrêt en haut.',
          tempo: 'Monte en 1 s, pause 1 s en haut, descends en 2 s.',
          fig: FIG('<circle cx="24" cy="10" r="3"/><path d="M24 13v13"/><path d="M24 26l-5 10"/><path d="M24 26l5 10"/><path d="M15 36h6M27 36h6"/><path d="M24 16l-6 2M24 16l6 2"/>'),
        },
      ],
    },
  ],
};

function exerciseCard(e) {
  return `<div class="exo">
    <div class="exo-head">
      <div class="exo-illus">${e.fig}</div>
      <div class="exo-title">
        <strong>${esc(e.name)}</strong>
        <span class="pace">${esc(e.sets)} · récup ${esc(e.rest)}</span>
        <small class="muted">${esc(e.muscle)}</small>
      </div>
    </div>
    <p class="exo-equip"><span class="tag">🏋️ ${esc(e.equip)}</span></p>
    <p class="muted small">${esc(e.alt)}</p>
    <ol class="steps tight">${e.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <p class="exo-note">⚠️ ${esc(e.mistakes)}</p>
    <p class="muted small">⏱️ ${esc(e.tempo)}</p>
    <a class="btn ghost small-btn" href="${demo(e.name)}" target="_blank" rel="noopener">▶ Voir la démo vidéo</a>
  </div>`;
}

// ---------- Mode guidé : « lancer la séance » (comme suivre une recette) ----------
const FEELS = { easy: 'Facile', ok: 'Correct', hard: 'Dur' };
const parseSets = (s) => { const m = /^(\d+)\s*×\s*(.+)$/.exec(s); return m ? { count: Number(m[1]), reps: m[2].trim() } : { count: 3, reps: s }; };
const parseRest = (s) => { const m = /(\d+)/.exec(s); return m ? Number(m[1]) : 60; };

// Durée estimée d'une séance (min) : échauffement + Σ séries × (travail + repos), arrondie à 5 min.
const WARMUP_SEC = 8 * 60;
const WORK_PER_SET_SEC = 45;
function sessionMinutes(session) {
  let sec = WARMUP_SEC;
  session.exercises.forEach((ex) => { sec += parseSets(ex.sets).count * (WORK_PER_SET_SEC + parseRest(ex.rest)); });
  return Math.round(sec / 60 / 5) * 5;
}

let player = null; // { sIdx, steps:[...], i, phase:'work'|'rest'|'done', left, timer, startTs }

function buildSteps(session) {
  const steps = [];
  session.exercises.forEach((ex) => {
    const { count, reps } = parseSets(ex.sets);
    for (let k = 1; k <= count; k++) steps.push({ ex, setNo: k, count, reps, rest: parseRest(ex.rest) });
  });
  return steps;
}
function clearTimer() { if (player?.timer) { clearInterval(player.timer); player.timer = null; } }

function renderPlayer(sIdx) {
  const session = MUSCU_PROGRAM.sessions[sIdx];
  if (!session) { location.hash = '#/muscu'; return; }
  if (!player || player.sIdx !== sIdx) player = { sIdx, steps: buildSteps(session), i: 0, phase: 'work', left: 0, timer: null, startTs: Date.now() };
  drawPlayer();
}

function drawPlayer() {
  clearTimer();
  if (player.phase === 'done') return drawFinish();
  const total = player.steps.length;
  const step = player.steps[player.i];
  const header = `<div class="row between"><a class="btn ghost small-btn" href="#/muscu">✕ Quitter</a><span class="muted small">Série ${player.i + 1} / ${total}</span></div>`;
  if (player.phase === 'rest') {
    const next = player.steps[player.i + 1];
    view.innerHTML = `<h1>Repos</h1>${header}
      <section class="card center">
        <div class="rest-timer" id="rest-left">${step.rest}</div>
        <p class="muted">${next ? `Ensuite : <strong>${esc(next.ex.name)}</strong> — série ${next.setNo} / ${next.count}` : 'Dernière série passée.'}</p>
        <button class="btn primary big-cta" id="rest-skip">Passer le repos</button>
      </section>`;
    view.querySelector('#rest-skip').addEventListener('click', advance);
    player.left = step.rest;
    player.timer = setInterval(() => {
      const el = view.querySelector('#rest-left');
      if (!el) { clearInterval(player?.timer); return; } // on a quitté la vue
      player.left -= 1;
      el.textContent = Math.max(0, player.left);
      if (player.left <= 0) { try { navigator.vibrate?.(300); } catch { /* pas de vibreur */ } advance(); }
    }, 1000);
    return;
  }
  const ex = step.ex;
  const session = MUSCU_PROGRAM.sessions[player.sIdx];
  view.innerHTML = `<h1>${esc(session.name.split(' — ')[0])}</h1>${header}
    <section class="card">
      <div class="exo-head"><div class="exo-illus">${ex.fig}</div>
        <div class="exo-title"><strong>${esc(ex.name)}</strong>
          <span class="pace">Série ${step.setNo} / ${step.count} · ${esc(step.reps)} répétitions</span>
          <small class="muted">${esc(ex.muscle)}</small></div></div>
      <p class="exo-equip"><span class="tag">🏋️ ${esc(ex.equip)}</span></p>
      <p class="muted small">${esc(ex.alt)}</p>
      <ol class="steps tight">${ex.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="muted small">⏱️ ${esc(ex.tempo)}</p>
      <a class="btn ghost small-btn" href="${demo(ex.name)}" target="_blank" rel="noopener">▶ Démo vidéo</a>
    </section>
    <button class="btn primary big-cta" id="set-done">✓ Série faite</button>`;
  view.querySelector('#set-done').addEventListener('click', onSetDone);
}

function onSetDone() {
  clearTimer();
  if (player.i >= player.steps.length - 1) { player.phase = 'done'; drawPlayer(); return; }
  player.phase = 'rest';
  drawPlayer();
}
function advance() {
  clearTimer();
  player.i += 1;
  player.phase = 'work';
  drawPlayer();
}

function drawFinish() {
  const mins = Math.max(1, Math.round((Date.now() - player.startTs) / 60000));
  view.innerHTML = `<h1>Séance terminée 💪</h1>
    <section class="card center">
      <p><strong>${mins} min</strong> · ${player.steps.length} séries</p>
      <p class="muted">Note ton ressenti : la séance comptera dans ta charge.</p>
      <div class="choices center-choices">${Object.entries(FEELS).map(([v, l]) => `<label class="choice small"><input type="radio" name="feel" value="${v}" ${v === 'ok' ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <label class="field">Durée (min)<input type="number" inputmode="numeric" id="fin-min" min="10" max="150" value="${mins}"></label>
      <button class="btn primary big-cta" id="fin-save">Enregistrer</button>
      <a class="btn ghost" href="#/muscu">Ne pas enregistrer</a>
    </section>`;
  view.querySelector('#fin-save').addEventListener('click', () => {
    const feel = view.querySelector('[name=feel]:checked')?.value ?? 'ok';
    const min = Math.min(150, Math.max(10, Math.round(Number(view.querySelector('#fin-min').value) || mins)));
    const date = today();
    const log = (state.muscu?.log ?? []).filter((x) => x.date !== date);
    state.muscu = { ...state.muscu, log: [...log, { date, min, feel, done: true }] };
    persist();
    player = null;
    toast('Muscu enregistrée 💪 — comptée dans ta charge.');
    location.hash = '#/muscu';
  });
}

export function renderMuscu(arg) {
  clearTimer();
  if (arg != null && arg !== '') return renderPlayer(Number(arg));
  player = null;
  const m = state.muscu ?? { enabled: false, days: [], log: [] };
  view.innerHTML = `
    <h1>Muscu <span class="muted">· Phase 2</span></h1>
    <section class="card note"><p>${esc(MUSCU_PROGRAM.intro)}</p>
      <p class="muted small">⚠️ À <strong>lancer quand ta récupération est stable</strong> (sommeil, fatigue, poids en baisse). D'ici là, consulte le programme sans l'ajouter si la course te fatigue déjà.</p>
      <p class="muted small">💡 Chaque exercice indique <strong>sur quelle machine</strong> le faire, une alternative si elle est prise, le pas à pas, et un lien vidéo. Quand tu seras inscrit en salle, envoie-moi tes machines (ou des photos) : je verrouillerai le matériel exact de TA salle.</p></section>
    ${MUSCU_PROGRAM.sessions.map((s, i) => `<section class="card">
      <h2>${esc(s.name)}</h2><p class="muted">${esc(s.focus)}</p>
      <p class="muted small">⏱️ ≈ ${sessionMinutes(s)} min (échauffement compris) · ${s.exercises.length} exercices</p>
      <a class="btn primary big-cta" href="#/muscu/${i}">▶ Démarrer cette séance (guidé pas à pas)</a>
      ${s.exercises.map(exerciseCard).join('')}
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
    state.muscu = { ...state.muscu, enabled, days };
    persist();
    toast(enabled ? (days.length ? 'Muscu programmée 💪' : 'Active, mais choisis tes jours.') : 'Rappels muscu désactivés.');
    route();
  });
}
