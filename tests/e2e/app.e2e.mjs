// Tests de bout en bout : l'app tourne dans un iPhone simulé, avec un faux serveur Garmin.
// Lancement : npm run test:e2e   (nécessite Playwright + Chromium, et les dépendances Python du serveur)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServers, newPage, seed, stored, setActivities, garminCalls, failUploads, GARMIN_CFG, USER_PROFILE, APP } from './harness.mjs';

let env;
before(async () => { env = await startServers(); });
after(async () => { await env?.stop(); });

/** Ouvre « Changer » sur la fiche séance (toutes les modifications y sont regroupées) puis choisit une ligne. */
const edit = async (p, sel) => { await p.click('#edit-session'); await p.waitForTimeout(150); await p.click(`.sheet ${sel}`); };

const noErrors = (page) => assert.deepEqual(page.errors, [], 'aucune erreur dans la console');

test('questionnaire complet → plan créé, écran Aujourd\'hui', async () => {
  const p = await newPage(env.browser);
  const next = () => p.click('button[type=submit]');
  await p.click('text=Remise en forme'); await next();
  await p.click('text=Courir régulièrement'); await next();
  await p.click('text=12 semaines'); await next();
  await p.click('text=Intermédiaire'); await next();
  await p.click('[name=noref]'); await next();
  await p.fill('[name=ep-m]', '9'); await p.fill('[name=ep-s]', '30'); await next();
  for (let i = 0; i < 5; i++) await next();
  await p.waitForSelector('.cycle-strip');
  const st = await stored(p);
  assert.ok(st.plan.weeks.length === 12);
  assert.ok(st.plan.weeks[0].sessions.some((s) => s.type === 'strength'), 'renfo dans le plan');
  noErrors(p);
});

test('footing bonus : ajouté sans rien décaler, boutons masqués une fois couru', async () => {
  const p = await newPage(env.browser);
  await seed(p);
  const before = (await stored(p)).plan.weeks.flatMap((w) => w.sessions).length;
  await p.click('#add-bonus'); await p.waitForTimeout(300);
  await p.fill('#bonus-km', '4'); await p.check('#bonus-strides');
  await p.click('#bonus-go'); await p.waitForTimeout(400);
  const st = await stored(p);
  assert.equal(st.plan.weeks.flatMap((w) => w.sessions).length, before + 1);
  const bonus = st.plan.weeks.flatMap((w) => w.sessions).find((s) => s.id === 'bonus-2026-11-14');
  assert.ok(bonus.km >= 3.5 && bonus.km <= 5, `distance choisie respectée (${bonus.km} km)`);
  assert.match(bonus.title, /lignes droites/, 'option lignes droites prise en compte');
  await p.evaluate(() => { const k = 'run-coach:v1'; const s = JSON.parse(localStorage.getItem(k)); s.log['bonus-2026-11-14'] = { done: true, feel: 'ok', at: '2026-11-14', actualKm: 2.6, durationSec: 1290, avgHr: 152 }; localStorage.setItem(k, JSON.stringify(s)); });
  await p.reload(); await p.evaluate(() => { location.hash = '#/'; }); await p.waitForTimeout(600);
  assert.match(await p.evaluate(() => location.hash), /#\/recap\//, 'le récap s\'ouvre tout seul après la séance');
  await p.evaluate(() => { location.hash = '#/'; }); await p.waitForTimeout(400);
  assert.equal(await p.locator('#add-bonus, [data-move]').count(), 0, 'plus de 2e course proposée');
  assert.ok(await p.locator('text=Séance faite').count(), 'écran « Séance faite »');
  assert.ok(await p.locator('.coach-quote').count(), 'mot du coach visible');
  noErrors(p);
});

test('footing bonus : ré-ajout efface un ancien statut « sauté » et réapparaît sur Aujourd\'hui', async () => {
  const p = await newPage(env.browser);
  await seed(p, { mutate: `
    st.plan.weeks[0].sessions.push({ id: 'bonus-2026-11-14', date: '2026-11-14', type: 'easy', title: 'Footing bonus', bonus: true, steps: [], km: 2.5, min: 24 });
    st.log['bonus-2026-11-14'] = { skipped: true, at: '2026-11-14' };` });
  // Au départ, le bonus sauté n'apparaît pas comme séance du jour
  assert.ok(await p.locator('#add-bonus').count(), 'on peut quand même rajouter un bonus');
  await p.click('#add-bonus'); await p.waitForTimeout(300);
  await p.click('#bonus-go'); await p.waitForTimeout(400);
  const st = await stored(p);
  assert.ok(!st.log['bonus-2026-11-14']?.skipped, 'ancien statut « sauté » effacé');
  assert.equal(st.plan.weeks.flatMap((w) => w.sessions).filter((s) => s.id === 'bonus-2026-11-14').length, 1, 'pas de doublon');
  await p.evaluate(() => { location.hash = '#/'; }); await p.waitForTimeout(500);
  assert.match(await p.locator('#view').innerText(), /Footing bonus/, 'le bonus réapparaît sur Aujourd\'hui');
  noErrors(p);
});

test('renfo : carte du jour, fiche avec exercices, « C\'est fait »', async () => {
  const p = await newPage(env.browser);
  await seed(p, { now: '2026-11-16T08:00:00' });
  await p.click('.strength-card a'); await p.waitForTimeout(300);
  assert.ok(await p.locator('text=Montées sur pointes').count());
  await p.click('#log-open');
  await p.click('#log-form label.choice:has-text("Correct")');
  await p.click('#log-form button[type=submit]'); await p.waitForTimeout(300);
  const st = await stored(p);
  const id = st.plan.weeks[0].sessions.find((s) => s.type === 'strength').id;
  assert.ok(st.log[id]?.done);
  noErrors(p);
});

test('sport sans montre : durée enregistrée (arbitrage, futsal à la place d\'une course)', async () => {
  const p = await newPage(env.browser);
  await seed(p, { now: '2026-11-21T20:00:00' });
  const st0 = await stored(p);
  const ref = st0.plan.weeks[0].sessions.find((s) => s.sport === 'referee').id;
  await p.evaluate((id) => { location.hash = `#/session/${id}`; }, ref); await p.waitForTimeout(300);
  await p.click('#log-open');
  await p.click('#log-form label.choice:has-text("Dur")'); await p.fill('[name=sportMin]', '90');
  await p.click('#log-form button[type=submit]'); await p.waitForTimeout(300);
  const alt = st0.plan.weeks[0].sessions.find((s) => s.alt).id;
  await p.evaluate((id) => { location.hash = `#/session/${id}`; }, alt); await p.waitForTimeout(300);
  await p.click('#log-open');
  await p.click('#log-form label.choice:has-text("Correct")'); await p.fill('[name=sportMin]', '60'); await p.click('#replaced'); await p.waitForTimeout(300);
  const st = await stored(p);
  assert.equal(st.log[ref].sportMin, 90);
  assert.equal(st.log[alt].sportMin, 60);
  assert.equal(st.log[alt].replacedBy, 'futsal');
  noErrors(p);
});

test('alerte « sport rapprochés » : nomme le vrai sport (futsal, pas arbitrage)', async () => {
  const p = await newPage(env.browser);
  await seed(p, { mutate: `
    const all = st.plan.weeks.flatMap((w) => w.sessions);
    const long = all.find((s) => s.type === 'long' && s.date >= '2026-11-15');
    const d = new Date(long.date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1);
    const veille = d.toISOString().slice(0, 10);
    st.extraSports = (st.extraSports || []).concat([{ date: veille, kind: 'futsal', done: true, sportMin: 80, feel: 'dur' }]);` });
  const warn = p.locator('.card.warn', { hasText: 'rapprochés' });
  await warn.waitFor({ timeout: 2000 });
  const txt = await warn.innerText();
  assert.match(txt, /futsal/i, 'l\'alerte nomme le futsal');
  assert.doesNotMatch(txt, /arbitrage/i, 'un futsal n\'est pas étiqueté arbitrage');
  noErrors(p);
});

test('cartouche « Dépense » : total de toute la semaine, course de la veille comprise', async () => {
  const p = await newPage(env.browser);
  await seed(p, { now: '2026-11-18T18:00:00', mutate: `
    st.acts = Object.assign(st.acts || {}, { 777: { id: 777, date: '2026-11-18', type: 'indoor_soccer', name: 'Futsal', durationSec: 4800, calories: 812 },
      778: { id: 778, date: '2026-11-17', type: 'running', name: 'Footing', distanceKm: 2.1, durationSec: 1200, calories: 187 } });` });
  assert.match((await p.locator('[data-tile=effort]').innerText()).replace(/\s/g, ''), /999kcal100mincettesemaine/, 'futsal + course, lisible sans ouvrir');
  await p.click('[data-tile=effort]');
  const card = p.locator('.sheet', { hasText: 'Ta dépense cette semaine' });
  await card.waitFor({ timeout: 2000 });
  const txt = await card.innerText();
  for (const re of [/Futsal/, /812 kcal/, /Course/, /187 kcal/, /999 kcal/, /mesuré/]) assert.match(txt, re);
  noErrors(p);
});

test('accueil : le compteur de la semaine (courses / sport bonus) est visible sur la page d\'accueil', async () => {
  const p = await newPage(env.browser);
  await seed(p, { now: '2026-11-18T18:00:00' });
  const txt = await p.locator('#view').innerText();
  assert.match(txt, /Courses \d\/\d/, 'le compteur de courses est directement sur l\'accueil');
  noErrors(p);
});

test('vue semaine : une course remplacée par un sport fusionne en une seule ligne (pas de doublon)', async () => {
  const p = await newPage(env.browser);
  await seed(p, { now: '2026-11-18T18:00:00', mutate: `
    const run = st.plan.weeks[0].sessions.find((s) => (s.type === 'easy' || s.type === 'long') && !s.optional);
    st.extraSports = [{ date: run.date, kind: 'futsal', done: true, sportMin: 80 }];` });
  const st = await stored(p);
  const run = st.plan.weeks[0].sessions.find((s) => (s.type === 'easy' || s.type === 'long') && !s.optional);
  await p.evaluate(() => { location.hash = '#/semaine'; }); await p.waitForTimeout(400);
  await p.click(`[data-go="${run.date}"]`); await p.waitForTimeout(150);
  const txt = await p.locator('#view').innerText();
  assert.match(txt, /à la place de ta course/, 'le sport indique qu\'il remplace la course');
  assert.match(txt, /Courses \d\/\d/, 'compteur de courses clair');
  // Dans la journée du sport, la course remplacée ne doit PAS réapparaître en ligne séparée.
  const cell = await p.locator(`[data-card="${run.date}"]`).innerText();
  assert.ok(!cell.includes(run.title), 'la course remplacée n\'apparaît pas en doublon dans la journée');
  noErrors(p);
});

test('vue semaine : le compteur n\'incite pas à finir quand une douleur est signalée', async () => {
  const p = await newPage(env.browser);
  await seed(p, { now: '2026-11-18T18:00:00', mutate: `
    const all = st.plan.weeks.flatMap((w) => w.sessions);
    const past = all.find((s) => s.date <= '2026-11-18' && (s.type === 'easy' || s.type === 'long'));
    st.log[past.id] = { done: true, pain: { zone: 'achilles', level: 5 }, at: past.date };` });
  await p.evaluate(() => { location.hash = '#/semaine'; }); await p.waitForTimeout(400);
  const txt = await p.locator('.wk-summary').innerText();
  assert.match(txt, /Courses \d\/\d/, 'le compteur reste affiché');
  assert.match(txt, /pas une obligation|n'en rajoute/, 'l\'incitation s\'efface au profit d\'un message de repos');
  assert.doesNotMatch(txt, /💪/, 'pas d\'incitation à en faire plus quand le corps doit récupérer');
  noErrors(p);
});

test('Mes jours : recalcul de la suite, résumé mis à jour', async () => {
  const p = await newPage(env.browser);
  await seed(p, { route: '#/profile' });
  await p.click('#days-btn'); await p.waitForTimeout(200);
  for (const d of [0, 2, 6]) await p.click(`#df [name=run][value="${d}"] + span`);
  for (const d of [1, 3, 5]) await p.click(`#df [name=run][value="${d}"] + span`);
  await p.selectOption('#df [name=long]', '5');
  await p.click('#df [name="sp-futsal"][value="6"] + span');
  await p.click('#df [name="sp-referee"][value="5"] + span');
  await p.click('#df button[type=submit]'); await p.waitForTimeout(500);
  await p.evaluate(() => { location.hash = '#/profile'; }); await p.waitForTimeout(300);
  const txt = await p.locator('#days-btn').locator('..').innerText();
  assert.match(txt, /mar, jeu, sam/);
  assert.match(txt, /sortie longue le samedi/);
  noErrors(p);
});

test('ancien plan : mis à niveau une seule fois, historique conservé', async () => {
  const p = await newPage(env.browser);
  await seed(p, {
    mutate: `delete st.plan.engine; for (const w of st.plan.weeks) w.sessions = w.sessions.filter((s) => s.type !== 'strength');
      st.plan.weeks[0].sessions.push({ id: 'bonus-2026-11-14', date: '2026-11-14', type: 'easy', title: 'Footing bonus', bonus: true, steps: [], km: 2.5, min: 24 });
      st.log['bonus-2026-11-14'] = { done: true, feel: 'ok', at: '2026-11-14' };`,
  });
  assert.ok(await p.locator('text=Plan mis à jour').count(), 'message de mise à jour');
  const st = await stored(p);
  const all = st.plan.weeks.flatMap((w) => w.sessions);
  assert.ok(st.plan.engine >= 3);
  assert.ok(all.some((s) => s.id === 'bonus-2026-11-14'), 'bonus conservé');
  assert.ok(all.some((s) => s.type === 'strength'), 'renfo ajouté');
  await p.reload(); await p.waitForTimeout(600);
  assert.equal(await p.locator('text=Plan mis à jour').count(), 0, 'pas deux fois');
  noErrors(p);
});

test('Garmin : course importée, séance avancée retirée de la montre à sa date d\'origine', async () => {
  await setActivities([{ activityId: 77, activityName: 'Course', startTimeLocal: '2026-11-14 15:00:00', distance: 2300, duration: 1300, movingDuration: 1290, averageHR: 150, activityType: { typeKey: 'running' } }]);
  const p = await newPage(env.browser, '2026-11-14T18:00:00');
  await seed(p, {
    now: '2026-11-14T18:00:00', extra: { garmin: GARMIN_CFG },
    mutate: `const s = st.plan.weeks[0].sessions.find((x) => x.type === 'easy'); st.pushed = { [s.id]: { date: s.date, workoutId: 1 } };
      s.movedFrom = s.date; s.date = '2026-11-14'; st.plan.weeks[0].sessions.sort((a, b) => a.date.localeCompare(b.date)); st.__id = s.id;`,
  });
  await p.waitForTimeout(2500);
  const st = await stored(p);
  assert.ok(st.log[st.__id]?.done, 'séance cochée par l\'import');
  assert.ok(p.requests.some((r) => r.startsWith('DELETE') && r.includes(`/workouts/${st.__id}`)), 'retirée de la montre');
  assert.ok((await garminCalls()).uploaded.length > 0, 'séances à venir envoyées');
  await setActivities([]);
  noErrors(p);
});

test('import mal rattaché : « pas faite » sur le footing ré-importe la course sur la sortie longue', async () => {
  // Régression du gros bug vécu : la longue courue avait coché le footing court du même jour.
  await setActivities([{ activityId: 88, activityName: 'Sortie longue', startTimeLocal: '2026-11-14 10:00:00', distance: 10800, duration: 3600, movingDuration: 3600, averageHR: 150, activityType: { typeKey: 'running' } }]);
  const p = await newPage(env.browser, '2026-11-14T18:00:00');
  await seed(p, {
    now: '2026-11-14T18:00:00', extra: { garmin: GARMIN_CFG },
    mutate: `
      const ss = st.plan.weeks.flatMap((w) => w.sessions);
      const foot = ss.find((s) => s.type === 'easy'); foot.date = '2026-11-14'; foot.km = 2.5;
      const long = ss.find((s) => s.type === 'long'); long.date = '2026-11-14';
      st.plan.weeks.forEach((w) => w.sessions.sort((a, b) => a.date.localeCompare(b.date)));
      // État « buggé » : la course est faussement collée au footing court.
      st.log[foot.id] = { done: true, source: 'garmin', garminId: 88, actualKm: 10.8, feel: 'ok', at: '2026-11-14' };
      st.known = { 88: foot.id };
      st.__foot = foot.id; st.__long = long.id;`,
  });
  await p.waitForTimeout(800);
  const { __foot, __long } = await stored(p);
  await p.evaluate((i) => { location.hash = `#/session/${i}`; }, __foot); await p.waitForTimeout(400);
  await edit(p, '#skip'); await p.waitForTimeout(2500); // décoche + ré-synchronise
  const st = await stored(p);
  assert.ok(!st.log[__foot]?.done, 'le footing court n\'est plus marqué fait');
  assert.ok(st.log[__long]?.done && st.log[__long]?.source === 'garmin', 'la course est ré-importée sur la sortie longue');
  assert.ok((st.log[__long].actualKm ?? 0) > 9, 'avec la vraie distance (~10,8 km)');
  await setActivities([]);
  noErrors(p);
});

test('pas dispo : la séance passe au jour proposé (sans toucher aux autres), ou est sautée', async () => {
  const p = await newPage(env.browser);
  await seed(p);
  const st0 = await stored(p);
  const s = st0.plan.weeks[0].sessions.find((x) => x.type === 'easy');
  await p.evaluate((id) => { location.hash = `#/session/${id}`; }, s.id); await p.waitForTimeout(300);
  await edit(p, '#unavail'); await p.waitForTimeout(200);
  const date = await p.locator('.unav-opt').first().getAttribute('data-date');
  await p.locator('.unav-opt').first().click(); await p.waitForTimeout(300);
  const st = await stored(p);
  const moved = st.plan.weeks.flatMap((w) => w.sessions).find((x) => x.id === s.id);
  assert.equal(moved.date, date);
  assert.equal(moved.movedFrom, s.date);
  assert.equal(st.plan.weeks.flatMap((w) => w.sessions).filter((x) => x.date === date && !x.optional && x.type !== 'strength').length, 1, 'une seule course ce jour-là');
  // Sauter
  await p.evaluate((id) => { location.hash = `#/session/${id}`; }, s.id); await p.waitForTimeout(300);
  await edit(p, '#unavail'); await p.waitForTimeout(200); await p.click('#unav-skip'); await p.waitForTimeout(300);
  assert.ok((await stored(p)).log[s.id]?.skipped);
  noErrors(p);
});

test('séance clé : « pas faite » en un clic ne la perd pas (confirmation, propose de déplacer)', async () => {
  // Régression : après avoir amené sa sortie longue à aujourd'hui, un clic « pas faite »
  // destiné à l'ancienne séance sautait en fait la longue, qui disparaissait du planning.
  const p = await newPage(env.browser);
  await seed(p, { mutate: 'st.plan.weeks.flatMap((w) => w.sessions).find((s) => s.type === \'long\').date = \'2026-11-14\';' });
  const id = (await stored(p)).plan.weeks.flatMap((w) => w.sessions).find((s) => s.type === 'long').id;
  await p.evaluate((i) => { location.hash = `#/session/${i}`; }, id); await p.waitForTimeout(300);
  await edit(p, '#skip'); await p.waitForTimeout(250);
  assert.match(await p.locator('.sheet').innerText(), /Sauter|déplacer/i, 'une confirmation s\'affiche avant de sauter une séance clé');
  assert.ok(!(await stored(p)).log[id]?.skipped, 'la longue n\'est pas sautée en un seul clic');
  await p.click('#sk-move'); await p.waitForTimeout(250);
  assert.match(await p.locator('.sheet').innerText(), /Pas dispo/i, 'propose plutôt de la déplacer (jours de remplacement)');
  assert.ok(!(await stored(p)).log[id]?.skipped, 'toujours pas sautée après avoir choisi de déplacer');
  await p.click('.sheet [data-close]'); await p.waitForTimeout(150);
  // En revanche, confirmer explicitement « je la saute » fonctionne toujours.
  await edit(p, '#skip'); await p.waitForTimeout(250);
  await p.click('#sk-skip'); await p.waitForTimeout(250);
  assert.ok((await stored(p)).log[id]?.skipped, 'on peut quand même la sauter en confirmant');
  noErrors(p);
});

test('séance sautée dans le futur : bouton pour la remettre dans le planning', async () => {
  const p = await newPage(env.browser);
  const idRef = { v: null };
  await seed(p, { mutate: `
    const long = st.plan.weeks.flatMap((w) => w.sessions).find((s) => s.type === 'long' && s.date > '2026-11-14');
    st.log[long.id] = { skipped: true, at: '2026-11-14' };` });
  const id = (await stored(p)).plan.weeks.flatMap((w) => w.sessions).find((s) => s.type === 'long' && s.date > '2026-11-14').id;
  await p.evaluate((i) => { location.hash = `#/session/${i}`; }, id); await p.waitForTimeout(300);
  assert.ok(await p.locator('#unskip').count(), 'bouton « remettre dans mon planning » présent sur une séance future sautée');
  await p.click('#unskip'); await p.waitForTimeout(250);
  assert.ok(!(await stored(p)).log[id]?.skipped, 'la séance n\'est plus sautée');
  assert.equal(await p.locator('#unskip').count(), 0, 'le bouton disparaît une fois remise');
  noErrors(p);
});

test('reprogrammer une séance passée : replacée à un jour à venir, ancien créneau libéré', async () => {
  const p = await newPage(env.browser);
  await seed(p, { mutate: `
    const e = st.plan.weeks.flatMap((w) => w.sessions).find((s) => s.type === 'easy');
    e.date = '2026-11-12';` });
  const id = (await stored(p)).plan.weeks.flatMap((w) => w.sessions).find((s) => s.date === '2026-11-12' && s.type === 'easy').id;
  await p.evaluate((i) => { location.hash = `#/session/${i}`; }, id); await p.waitForTimeout(300);
  await edit(p, '#reprogram'); await p.waitForTimeout(200);
  const date = await p.locator('.rp-opt').first().getAttribute('data-date');
  await p.locator('.rp-opt').first().click(); await p.waitForTimeout(300);
  const st = await stored(p);
  const moved = st.plan.weeks.flatMap((w) => w.sessions).find((x) => x.id === id);
  assert.equal(moved.date, date, 'déplacée au jour choisi');
  assert.ok(moved.date >= '2026-11-14', 'jamais laissée dans le passé');
  assert.equal(moved.movedFrom, '2026-11-12', 'origine mémorisée');
  assert.ok(!st.plan.weeks.flatMap((w) => w.sessions).some((x) => x.date === '2026-11-12' && x.id !== id && !x.optional && x.type !== 'strength'),
    'ancien créneau passé libéré (aucune séance renvoyée dans le passé)');
  noErrors(p);
});

test('noter une activité : un seul écran, l\'arbitrage compte dans la charge', async () => {
  const p = await newPage(env.browser);
  await seed(p);
  await p.click('#fab'); await p.click('[data-add=referee]'); await p.waitForTimeout(200);
  assert.ok(await p.locator('#act-form').count(), 'formulaire direct, sans étape intermédiaire');
  // Arbitrage et « Correct » sont cochés par défaut : on renseigne juste la durée.
  assert.ok(await p.locator('.sheet input[name=kind][value=referee]').isChecked(), 'arbitrage proposé par défaut');
  await p.fill('.sheet input[name=min]', '75');
  await p.click('.sheet button[type=submit]'); await p.waitForTimeout(300);
  const st = await stored(p);
  const xs = (st.extraSports ?? []).find((x) => x.kind === 'referee');
  assert.ok(xs, 'arbitrage enregistré dans extraSports');
  assert.equal(xs.sportMin, 75);
  assert.equal(xs.done, true);
  noErrors(p);
});

test('feuille d\'activité partagée : « un autre sport à la place » utilise le même formulaire et remplace la séance', async () => {
  const p = await newPage(env.browser);
  await seed(p);
  const s = (await stored(p)).plan.weeks.flatMap((w) => w.sessions).find((x) => x.type === 'easy' && x.date > '2026-11-14');
  await p.evaluate((id) => { location.hash = `#/session/${id}`; }, s.id); await p.waitForTimeout(300);
  await edit(p, '#replace-sport'); await p.waitForTimeout(200);
  assert.ok(await p.locator('#act-form').count(), 'même formulaire partagé (#act-form)');
  assert.equal(await p.locator('.sheet input[name=kind][value=muscu]').count(), 0, 'pas de muscu pour un remplacement de séance');
  await p.fill('.sheet input[name=min]', '80');
  await p.click('.sheet label.choice:has-text("Correct")');
  await p.click('.sheet button[type=submit]'); await p.waitForTimeout(300);
  const st = await stored(p);
  const xs = (st.extraSports ?? []).find((x) => x.date === s.date);
  assert.ok(xs, 'sport enregistré sur le jour de la séance');
  assert.equal(xs.sportMin, 80);
  assert.equal(xs.done, true);
  noErrors(p);
});

test('récupérer depuis la montre : attacher une activité à une séance, détachée d\'où elle était', async () => {
  await setActivities([]);
  const p = await newPage(env.browser, '2026-11-14T18:00:00');
  await seed(p, {
    now: '2026-11-14T18:00:00', extra: { garmin: GARMIN_CFG },
    mutate: `
      const ss = st.plan.weeks.flatMap((w) => w.sessions);
      const foot = ss.find((s) => s.type === 'easy'); foot.date = '2026-11-14'; foot.km = 2.5;
      const long = ss.find((s) => s.type === 'long'); long.date = '2026-11-14';
      st.plan.weeks.forEach((w) => w.sessions.sort((a, b) => a.date.localeCompare(b.date)));
      st.acts = { 88: { id: 88, date: '2026-11-14', type: 'running', name: 'Longue', distanceKm: 10.8, durationSec: 3600, avgHr: 150, paceSecPerKm: 333 } };
      st.log[foot.id] = { done: true, source: 'garmin', garminId: 88, actualKm: 10.8, feel: 'ok', at: '2026-11-14' };
      st.known = { 88: foot.id };
      st.__foot = foot.id; st.__long = long.id;`,
  });
  await p.waitForTimeout(600);
  const { __foot, __long } = await stored(p);
  await p.evaluate((i) => { location.hash = `#/session/${i}`; }, __long); await p.waitForTimeout(400);
  await edit(p, '#attach-garmin'); await p.waitForTimeout(300);
  await p.click('.act-pick'); await p.waitForTimeout(400);
  const st = await stored(p);
  assert.ok(st.log[__long]?.done && st.log[__long]?.source === 'garmin' && st.log[__long].actualKm > 9, 'activité rattachée à la longue');
  assert.ok(!st.log[__foot], 'détachée du footing court');
  assert.equal(String(st.known[88]), String(__long), 'known pointe vers la longue');
  noErrors(p);
});

test('arbitrage confirmé : détails + retrait direct « match annulé » sur la fiche du jour', async () => {
  const p = await newPage(env.browser);
  await seed(p, { mutate: `
    const run = st.plan.weeks.flatMap((w) => w.sessions).find((s) => !s.optional && s.type !== 'strength' && s.date >= '2026-11-14');
    st.extraSports = [{ date: run.date, kind: 'referee', rencontre: '128', venue: 'La Ravoire', time: '15:00', done: false }];
    st.__run = run.id; st.__date = run.date;` });
  const id = (await stored(p)).__run;
  await p.evaluate((i) => { location.hash = `#/session/${i}`; }, id); await p.waitForTimeout(400);
  const txt = await p.locator('#view').innerText();
  assert.match(txt, /Arbitrage confirmé/i, 'l\'arbitrage convoqué est marqué confirmé');
  assert.match(txt, /La Ravoire/, 'la salle est affichée');
  assert.match(txt, /15:00/, 'l\'heure est affichée');
  assert.ok(await p.locator('#cancel-arb').count(), 'bouton de retrait direct présent');
  await p.click('#cancel-arb'); await p.waitForTimeout(300);
  assert.equal((await stored(p)).extraSports.length, 0, 'l\'arbitrage est retiré');
  assert.equal(await p.locator('#cancel-arb').count(), 0, 'le bouton disparaît, la séance reprend sa place');
  noErrors(p);
});

test('bilan mensuel : carte dans Progrès, fenêtre le 1er du mois suivant (une seule fois)', async () => {
  const p = await newPage(env.browser);
  await seed(p, {
    now: '2026-12-02T09:00:00',
    mutate: `const all = st.plan.weeks.flatMap((w) => w.sessions);
      const run = all.find((s) => s.type === 'easy' && s.date < '2026-12-01');
      const fut = all.find((s) => s.alt === 'futsal' && s.date < '2026-12-01' && s.id !== run.id);
      st.acts = { 9: { id: 9, date: run.date, type: 'running', distanceKm: 2.6, durationSec: 1320, avgHr: 150, paceSecPerKm: 508, calories: 250 } };
      st.known = { 9: run.id };
      st.log[run.id] = { done: true, garminId: 9, source: 'garmin', actualKm: 2.6, feel: 'ok', at: run.date };
      st.log[fut.id] = { done: true, feel: 'hard', sportMin: 60, replacedBy: 'futsal', actualKm: 0, at: fut.date };
      st.monthlyShown = '2026-10';`,
  });
  await p.waitForTimeout(600);
  assert.ok(await p.locator('text=Ton bilan de novembre 2026').count(), 'fenêtre de bilan');
  await p.click('#see-month'); await p.waitForTimeout(400);
  assert.ok(await p.locator('text=Bilan de novembre 2026').count());
  const txt = await p.locator('#monthly').innerText();
  assert.match(txt, /2,6/); assert.match(txt, /Futsal/);
  await p.click('#monthly [aria-label="Mois suivant"]'); await p.waitForTimeout(200);
  assert.ok(await p.locator('text=Bilan de décembre 2026').count(), 'navigation');
  await p.evaluate(() => { location.hash = '#/'; }); await p.reload(); await p.waitForTimeout(800);
  assert.equal(await p.locator('text=Ton bilan de novembre 2026').count(), 0, 'pas deux fois');
  noErrors(p);
});

test('records : célébration sur Aujourd\'hui (une fois), carte dans Progrès', async () => {
  const p = await newPage(env.browser);
  await seed(p, {
    now: '2026-11-22T20:00:00',
    mutate: `st.acts = { 1: { id: 1, date: '2026-11-14', type: 'running', distanceKm: 2.6, durationSec: 1290, paceSecPerKm: 496 },
      3: { id: 3, date: '2026-11-22', type: 'running', distanceKm: 3.4, durationSec: 1830, paceSecPerKm: 538 } };`,
  });
  assert.ok(await p.locator('#celebrate').count(), 'carte de célébration');
  const txt = await p.locator('#celebrate').innerText();
  assert.match(txt, /Plus longue sortie/); assert.match(txt, /30 min de course/);
  await p.click('#celebrate-ok'); await p.waitForTimeout(300);
  assert.equal(await p.locator('#celebrate').count(), 0, 'disparaît une fois vue');
  await p.evaluate(() => { location.hash = '#/progress'; }); await p.waitForTimeout(400);
  const rec = await p.locator('.records').innerText();
  assert.match(rec, /3,4 km/); assert.match(rec, /Prochain cap/);
  noErrors(p);
});

test('coach ChatGPT : adresse secrète affichée, le connecteur répond (protocole MCP)', async () => {
  const p = await newPage(env.browser);
  await seed(p, { extra: { garmin: GARMIN_CFG }, route: '#/profile' });
  await p.waitForTimeout(800);
  await p.click('#gpt-card > summary'); await p.click('#gpt-url'); await p.waitForTimeout(500);
  const url = (await p.locator('.gpt-url code').innerText()).trim();
  assert.match(url, /\/mcp\/[0-9a-f]{32}$/);
  // Sauvegarde de l'état de l'app sur le serveur (comme le fait l'app après chaque modification).
  const put = await fetch(`${GARMIN_CFG.url}/backup`, { method: 'PUT', headers: { 'X-Api-Key': GARMIN_CFG.key, 'content-type': 'application/json' }, body: JSON.stringify(await stored(p)) });
  assert.equal(put.status, 200);
  const call = async (method, params) => (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json();
  assert.equal((await call('initialize', { protocolVersion: '2025-06-18' })).result.serverInfo.name, 'run-coach');
  const res = (await call('tools/call', { name: 'profil_et_plan', arguments: {} })).result;
  assert.equal(res.isError, false, JSON.stringify(res));
  assert.deepEqual(res.structuredContent.jours_course, ['lundi', 'mercredi', 'dimanche']);
  noErrors(p);
});

test('envoi refusé par le serveur (renfo) : pas de boucle de réaffichage, le défilement reste fluide', async () => {
  await failUploads('Renforcement');
  const p = await newPage(env.browser, '2026-11-15T10:00:00');
  await seed(p, { now: '2026-11-15T10:00:00', extra: { garmin: GARMIN_CFG } });
  await p.waitForTimeout(2500); // synchro + envoi (le renfo échoue)
  await p.evaluate(() => {
    window.__renders = 0;
    new MutationObserver(() => { window.__renders++; }).observe(document.getElementById('view'), { childList: true });
    window.scrollTo(0, 400);
  });
  await p.waitForTimeout(3000);
  const { renders, y } = await p.evaluate(() => ({ renders: window.__renders, y: window.scrollY }));
  assert.ok(renders <= 1, `écran réaffiché ${renders} fois en 3 s`);
  assert.ok(y > 100, `position de défilement conservée (${y})`);
  // Bouton « Envoyer » : retente, échoue, et redevient utilisable (jamais bloqué sur « Envoi en cours… »)
  await p.click('#push-week'); await p.waitForTimeout(1500);
  assert.equal((await p.locator('#push-week').innerText()).trim().toLowerCase(), 'envoyer sur ma montre');
  assert.ok(!(await p.locator('#push-week').isDisabled()));
  await failUploads(null);
  await p.click('#push-week'); await p.waitForTimeout(1500);
  assert.equal(await p.locator('#push-week').count(), 0, 'une fois le serveur à jour, tout part et le bouton disparaît');
  noErrors(p);
});

test('ChatGPT propose, l\'utilisateur applique ou refuse dans l\'app', async () => {
  const p = await newPage(env.browser, '2026-11-15T10:00:00');
  await seed(p, { now: '2026-11-15T10:00:00', extra: { garmin: GARMIN_CFG }, route: '#/profile' });
  await p.click('#gpt-card > summary'); await p.click('#gpt-url'); await p.waitForTimeout(400);
  const url = (await p.locator('.gpt-url code').innerText()).trim();
  const st0 = await stored(p);
  await fetch(`${GARMIN_CFG.url}/backup`, { method: 'PUT', headers: { 'X-Api-Key': GARMIN_CFG.key, 'content-type': 'application/json' }, body: JSON.stringify(st0) });
  const all = st0.plan.weeks.flatMap((w) => w.sessions);
  // Dates robustes à l'horloge réelle du serveur MCP : on vise des séances strictement à venir
  // (sinon le serveur refuse à juste titre une modification sur une date passée).
  const serverToday = new Date().toISOString().slice(0, 10);
  const future = all.filter((s) => s.date > serverToday);
  const easy = future.find((s) => s.type === 'easy');
  const long = future.find((s) => s.type === 'long');
  const call = async (args) => (await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'proposer_modification', arguments: args } }) })).json()).result;
  const r1 = await call({ action: 'alleger', date: long.date, raison: 'Futsal la veille : on garde des jambes.' });
  assert.equal(r1.isError, false, JSON.stringify(r1));
  const r2 = await call({ action: 'sauter', date: easy.date, raison: 'Mauvaise nuit annoncée.' });
  assert.equal(r2.isError, false);
  await p.evaluate(() => { location.hash = '#/'; }); await p.reload(); await p.waitForTimeout(2500);
  assert.equal(await p.locator('.proposal').count(), 2, 'deux cartes « ChatGPT propose »');
  assert.equal(await p.locator('.proposal:visible').count(), 1, 'une décision à la fois');
  if (await p.locator('#todo-more').count()) await p.click('#todo-more > summary');
  // Appliquer l'allègement de la sortie longue
  await p.locator('.proposal', { hasText: 'Alléger' }).locator('[data-apply]').click(); await p.waitForTimeout(600);
  await p.click('[data-close]');
  let st = await stored(p);
  const after = st.plan.weeks.flatMap((w) => w.sessions).find((s) => s.id === long.id);
  assert.ok(after.downgraded, 'sortie longue allégée');
  // Refuser le saut (l'autre proposition est passée en tête, sans rien déplier)
  await p.locator('.proposal [data-refuse]').click(); await p.waitForTimeout(500);
  st = await stored(p);
  assert.ok(!st.log[easy.id]?.skipped, 'refusée : rien ne change');
  assert.equal(await p.locator('.proposal').count(), 0);
  const server = await (await fetch(`${GARMIN_CFG.url}/proposals`, { headers: { 'X-Api-Key': GARMIN_CFG.key } })).json();
  assert.deepEqual(server.proposals.map((x) => x.status).sort(), ['applied', 'refused']);
  noErrors(p);
});

test('rappels : la carte charge les réglages depuis le serveur (2 heures)', async () => {
  const p = await newPage(env.browser);
  await seed(p, { extra: { garmin: GARMIN_CFG }, route: '#/profile' });
  await p.waitForTimeout(400);
  assert.ok(await p.locator('#rem-card').count(), 'carte Rappels présente');
  await p.click('#rem-card > summary'); await p.waitForTimeout(600); // se charge à l'ouverture, sans bouton
  // Selon le support push du navigateur de test : soit le formulaire, soit le message « ouvre depuis l'icône ».
  if (await p.locator('#rem-form').count()) {
    assert.equal(await p.locator('#rem-form [name=eve-time]').inputValue(), '20:00');
    assert.equal(await p.locator('#rem-form [name=day-time]').inputValue(), '07:00');
  } else {
    assert.ok(await p.locator('#rem-body').innerText());
  }
  noErrors(p);
});

test('sommeil toujours affiché + avancer une autre séance (course / renfo) à aujourd\'hui', async () => {
  const p = await newPage(env.browser);
  await seed(p, { extra: { garmin: GARMIN_CFG } });
  await p.waitForTimeout(2500); // sync + readiness
  await p.click('[data-tile=sleep]'); await p.waitForTimeout(200);
  assert.ok(await p.locator('.sleep-card').count(), 'carte sommeil présente');
  assert.match(await p.locator('.sleep-card').innerText(), /[Ss]ommeil/);
  await p.click('.sheet [data-close]'); await p.waitForTimeout(200);
  // Sélecteur « une autre séance du plan », depuis le « + »
  await p.click('#fab'); await p.click('[data-add-advance]'); await p.waitForTimeout(300);
  const opts = await p.locator('[data-adv]').count();
  assert.ok(opts >= 2, 'plusieurs séances proposées');
  const st0 = await stored(p);
  const renfo = st0.plan.weeks.flatMap((w) => w.sessions).find((x) => x.type === 'strength' && x.date > '2026-11-14');
  await p.locator(`[data-adv="${renfo.id}"]`).click(); await p.waitForTimeout(400);
  await p.click('[data-close]');
  const st = await stored(p);
  const moved = st.plan.weeks.flatMap((w) => w.sessions).find((x) => x.id === renfo.id);
  assert.equal(moved.date, '2026-11-14', 'renfo avancé à aujourd\'hui');
  assert.equal(moved.movedFrom, renfo.date);
  noErrors(p);
});

test('reporter un renforcement à un autre jour depuis sa page', async () => {
  const p = await newPage(env.browser);
  await seed(p);
  const st0 = await stored(p);
  const renfo = st0.plan.weeks.flatMap((w) => w.sessions).find((x) => x.type === 'strength' && x.date >= '2026-11-14');
  await p.evaluate((id) => { location.hash = `#/session/${id}`; }, renfo.id); await p.waitForTimeout(300);
  await edit(p, '#postpone-strength'); await p.waitForTimeout(300);
  const target = await p.locator('.str-opt').first().getAttribute('data-date');
  await p.locator('.str-opt').first().click(); await p.waitForTimeout(400);
  const st = await stored(p);
  const moved = st.plan.weeks.flatMap((w) => w.sessions).find((x) => x.id === renfo.id);
  assert.equal(moved.date, target, 'renfo reporté au jour choisi');
  assert.equal(moved.movedFrom, renfo.date, 'origine mémorisée');
  noErrors(p);
});

test('accueil : la bande des 7 jours montre chaque journée sur place, sans changer de page', async () => {
  const p = await newPage(env.browser);
  await seed(p, { now: '2026-11-18T18:00:00' });
  assert.equal(await p.locator('.day-dot').count(), 7);
  const long = (await stored(p)).plan.weeks[0].sessions.find((s) => s.type === 'long');
  await p.locator('.day-dot').nth(6).click(); await p.waitForTimeout(200);
  assert.match(await p.locator('#day-panel').innerText(), new RegExp(long.title), 'le dimanche affiche la sortie longue');
  assert.equal(await p.evaluate(() => location.hash.replace('#/', '')), '', 'on n\'a pas quitté l\'accueil');
  assert.ok(!(await p.locator('#today-main').isVisible()), 'la journée d\'aujourd\'hui s\'efface : un seul jour à l\'écran');
  assert.equal(await p.locator('.day-dot[aria-pressed=true]').count(), 1, 'une seule pastille allumée');
  assert.ok(await p.locator(`#day-panel [data-edit="${long.id}"]`).isVisible(), 'la séance de ce jour reste modifiable');
  await p.locator('.day-dot').nth(6).click(); await p.waitForTimeout(200);
  assert.ok(!(await p.locator('#day-panel').isVisible()), 'un second appui referme');
  assert.ok(await p.locator('#today-main').isVisible());
  await p.locator('.day-dot').nth(6).click(); await p.click('#day-panel button[data-day]'); await p.waitForTimeout(200);
  assert.ok(await p.locator('#today-main').isVisible(), 'le bouton ramène à aujourd\'hui');
  noErrors(p);
});

test('futsal capté par la montre : affiché sur l\'accueil avec ses chiffres et un vrai récap, une seule fois', async () => {
  const p = await newPage(env.browser, '2026-11-18T21:00:00');
  // Futsal prévu (facultatif) et coché par la montre, puis un HIIT que rien ne prévoyait.
  await seed(p, { now: '2026-11-18T21:00:00', mutate: `
    const w = st.plan.weeks[0]; w.sessions = w.sessions.filter((s) => s.date !== '2026-11-18');
    w.sessions.push({ id: 'fut1', date: '2026-11-18', type: 'sport', sport: 'futsal', title: 'Futsal (si tu y vas)', optional: true, km: 0, min: 0, steps: [], description: '' });
    st.acts = { 71: { id: 71, date: '2026-11-18', type: 'soccer', distanceKm: 4.7, durationSec: 3840, avgHr: 141, maxHr: 178, calories: 640, trainingLoad: 120 },
                72: { id: 72, date: '2026-11-17', type: 'hiit', durationSec: 1500, avgHr: 150, calories: 260 } };
    st.log.fut1 = { done: true, durationSec: 3840, avgHr: 141, calories: 640, garminId: 71, source: 'garmin', at: '2026-11-18' };` });
  const home = await p.locator('#today-main').innerText();
  assert.match(home, /Futsal ✓/); assert.match(home, /640/); assert.match(home, /141/);
  assert.doesNotMatch(home, /undefined/, 'pas de distance manquante dans « Comment c\'était ? »');
  assert.doesNotMatch(home, /Repos|si tu y vas/, 'plus de « Repos » quand le sport est fait');
  await p.click('.today a.btn[href="#/recap/fut1"]'); await p.waitForTimeout(200);
  const recap = await p.locator('#view').innerText();
  assert.match(recap, /1 ?h ?04|64 min/); assert.match(recap, /640 kcal/); assert.match(recap, /178 bpm/);
  await p.fill('#note-form [name=note]', 'Bien, bon rythme'); await p.click('#note-form button'); await p.waitForTimeout(200);
  const st = await stored(p);
  assert.equal(st.log.fut1.note, 'Bien, bon rythme'); assert.equal(st.log.fut1.garminId, 71, 'les données de la montre restent rattachées');
  await p.evaluate(() => { location.hash = '#/semaine'; }); await p.waitForTimeout(300);
  assert.equal((await p.locator('[data-card="2026-11-18"]').innerText()).match(/Futsal/g).length, 1, 'une seule ligne, pas de doublon');
  await p.evaluate(() => { location.hash = '#/recap/act-72'; }); await p.waitForTimeout(300);
  assert.match(await p.locator('#view').innerText(), /260 kcal/, 'récap aussi pour un sport non prévu');
  await p.fill('#note-form [name=note]', 'Court'); await p.click('#note-form button'); await p.waitForTimeout(200);
  assert.equal(await p.locator('#note-form [name=note]').inputValue(), 'Court');
  noErrors(p);
});

test('ceinture qui décroche au futsal : charge recalculée, et mise à jour quand on donne son ressenti', async () => {
  const p = await newPage(env.browser, '2026-11-18T21:00:00');
  await seed(p, { now: '2026-11-18T21:00:00', mutate: `
    const w = st.plan.weeks[0]; w.sessions = w.sessions.filter((s) => s.date !== '2026-11-18');
    w.sessions.push({ id: 'fut1', date: '2026-11-18', type: 'sport', sport: 'futsal', title: 'Futsal (si tu y vas)', optional: true, km: 0, min: 0, steps: [], description: '' });
    st.hr = { maxHr: 200, restHr: 60 }; st.known = { 71: 'fut1' };
    st.acts = { 71: { id: 71, date: '2026-11-18', type: 'soccer', durationSec: 3600, avgHr: 90, calories: 423, trainingLoad: 8 } };
    st.log.fut1 = { done: true, durationSec: 3600, avgHr: 90, calories: 423, garminId: 71, source: 'garmin', at: '2026-11-18' };` });
  await p.click('[data-feel="fut1:hard"]'); await p.waitForTimeout(200);
  assert.equal((await stored(p)).acts[71].trainingLoad, 216, '60 min × 8 × 0,45');
  await p.click('[data-tile=effort]'); await p.waitForTimeout(200);
  assert.match(await p.locator('.sheet').innerText(), /423 kcal minimum/); await p.click('.sheet-x'); await p.waitForTimeout(400);
  await p.click('.today a.btn[href="#/recap/fut1"]'); await p.waitForTimeout(200);
  assert.match(await p.locator('#view').innerText(), /216 au lieu de 8/);
  noErrors(p);
});

test('accueil : valider la séance du jour en 3 appuis, sans quitter l\'écran', async () => {
  const p = await newPage(env.browser, '2026-11-16T18:00:00');
  await seed(p, { now: '2026-11-16T18:00:00' });
  const run = (await stored(p)).plan.weeks[0].sessions.find((s) => s.date === '2026-11-16' && s.type !== 'strength');
  await p.click('.today [data-log]');
  assert.ok(await p.locator('#log-form .pain-levels').isVisible(), 'la douleur reste demandée à chaque fois');
  await p.click('#log-form label.choice:has-text("Correct")');
  await p.click('#log-form button[type=submit]'); await p.waitForTimeout(400);
  assert.ok((await stored(p)).log[run.id]?.done);
  assert.match(await p.locator('.today').innerText(), /Séance faite/);
  assert.equal(await p.locator('.sheet').count(), 0);
  noErrors(p);
});

test('séance manquée : tranchée depuis l\'accueil, sans ouvrir la fiche', async () => {
  const p = await newPage(env.browser, '2026-11-17T18:00:00');
  // Une seule course manquée : les 2 autres suffisent à l'objectif, l'app ne demande rien.
  await seed(p, { now: '2026-11-17T18:00:00' });
  const run = (await stored(p)).plan.weeks[0].sessions.find((s) => s.date === '2026-11-16' && s.type !== 'strength');
  assert.equal(await p.locator('[data-skip]').count(), 0);
  // Deux courses passées sans retour : il en manque une pour l'objectif, on demande.
  await seed(p, { now: '2026-11-20T18:00:00' });
  await p.click(`[data-skip="${run.id}"]`); await p.waitForTimeout(300);
  assert.ok((await stored(p)).log[run.id]?.skipped);
  assert.equal(await p.locator(`[data-skip="${run.id}"]`).count(), 0);
  noErrors(p);
});

test('objectif 2 courses : la 3e est facultative partout, sans reproche', async () => {
  const p = await newPage(env.browser, '2026-11-17T21:00:00');
  await seed(p, { now: '2026-11-17T21:00:00', mutate: `
    const run = st.plan.weeks[0].sessions.find((s) => s.date === '2026-11-16' && s.type !== 'strength');
    st.log[run.id] = { done: true, feel: 'ok', actualKm: 3, recapShown: true, at: '2026-11-16' };
    st.acts = { 71: { id: 71, date: '2026-11-17', type: 'soccer', durationSec: 3600, calories: 500 } };` });
  const { sessions } = (await stored(p)).plan.weeks[0];
  const [, second, long] = sessions.filter((s) => !s.optional && !['strength', 'sport'].includes(s.type));
  assert.equal(long.type, 'long');
  let txt = await p.locator('#view').innerText();
  assert.match(txt, /Courses 1\/2/); assert.match(txt, /la 3e est facultative/);
  assert.match(txt, /Course facultative\. Tu as déjà fait un autre sport/, 'prochaine séance signalée comme facultative');
  await p.evaluate((id) => { location.hash = `#/session/${id}`; }, second.id); await p.waitForTimeout(300);
  assert.match(await p.locator('#view').innerText(), /Course facultative/);
  await p.evaluate((id) => { location.hash = `#/session/${id}`; }, long.id); await p.waitForTimeout(300);
  assert.doesNotMatch(await p.locator('#view').innerText(), /facultative/, 'la sortie longue compte');
  // Sortie longue faite, 2e footing laissé de côté : objectif atteint, rien à justifier.
  await p.evaluate((id) => { const st = JSON.parse(localStorage.getItem('run-coach:v1')); st.log[id] = { done: true, feel: 'ok', actualKm: 4, recapShown: true, at: '2026-11-22' };
    localStorage.setItem('run-coach:v1', JSON.stringify(st)); localStorage.setItem('__now', '2026-11-22T20:00:00'); location.hash = '#/'; }, long.id);
  await p.reload(); await p.waitForTimeout(500);
  txt = await p.locator('#view').innerText();
  assert.match(txt, /Courses 2\/2/); assert.match(txt, /Objectif de la semaine atteint/);
  assert.doesNotMatch(txt, /sans retour/);
  noErrors(p);
});

test('vue semaine : valider la séance du jour directement', async () => {
  const p = await newPage(env.browser, '2026-11-16T18:00:00');
  await seed(p, { now: '2026-11-16T18:00:00', route: '#/semaine' });
  const run = (await stored(p)).plan.weeks[0].sessions.find((s) => s.date === '2026-11-16' && s.type !== 'strength');
  await p.click('[data-card="2026-11-16"] [data-log]');
  await p.click('#log-form label.choice:has-text("Correct")');
  await p.click('#log-form button[type=submit]'); await p.waitForTimeout(400);
  assert.ok((await stored(p)).log[run.id]?.done);
  assert.equal(await p.locator('.deck-item').count(), 7, 'on reste sur la semaine');
  noErrors(p);
});

test('vue semaine : glisser change de jour, et « À venir » montre la semaine suivante dès le dimanche', async () => {
  const p = await newPage(env.browser, '2026-11-22T10:00:00');
  await seed(p, { now: '2026-11-22T10:00:00', route: '#/semaine' });
  const centered = () => p.evaluate(() => { const d = document.querySelector('.deck').getBoundingClientRect(), mid = d.left + d.width / 2; return [...document.querySelectorAll('.deck-item')].find((c) => { const b = c.getBoundingClientRect(); return b.left <= mid && b.right >= mid; }).dataset.card; });
  assert.equal(await centered(), '2026-11-22', 'ouvre sur aujourd\'hui');
  await p.evaluate(() => { const d = document.querySelector('.deck'); d.scrollBy({ left: -d.querySelector('.deck-item').offsetWidth, behavior: 'smooth' }); }); await p.waitForTimeout(900);
  assert.equal(await centered(), '2026-11-21');
  assert.equal(await p.locator('[data-go][aria-pressed=true]').getAttribute('data-go'), '2026-11-21', 'la pastille suit la carte');
  const next = await p.locator('[data-tile-day]').evaluateAll((l) => l.map((x) => x.dataset.tileDay));
  assert.ok(next.length >= 4 && next.every((d) => d > '2026-11-22'), 'la suite, au-delà de la semaine en cours');
  await p.click('[data-tile-day] >> nth=0'); await p.waitForTimeout(200);
  await p.click('.sheet [data-edit]'); await p.waitForTimeout(200);
  assert.match(await p.locator('.sheet').innerText(), /modifier cette séance/i, 'modifiable depuis la tuile');
  noErrors(p);
});

test('« + » : tout ce qui s\'ajoute part du même bouton, depuis n\'importe quel écran', async () => {
  const p = await newPage(env.browser);
  await seed(p, { route: '#/progress' });
  await p.click('#fab'); await p.waitForTimeout(200);
  for (const sel of ['[data-add=referee]', '[data-add=futsal]', '[data-add=hiit]', '[data-add=muscu]', '[data-add-bonus]', '[data-add-advance]', '[href="#/muscu/0"]', '[data-add-race]', '[data-add-pause]']) {
    assert.ok(await p.locator(`.sheet ${sel}`).count(), `présent : ${sel}`);
  }
  await p.click('[data-add=futsal]'); await p.click('[data-min="60"]');
  await p.click('.sheet button[type=submit]'); await p.waitForTimeout(300);
  assert.equal((await stored(p)).extraSports.find((x) => x.kind === 'futsal')?.sportMin, 60, 'noté en 4 appuis, sans clavier');
  await p.click('#fab'); await p.click('.sheet [href="#/muscu/0"]'); await p.waitForTimeout(300);
  assert.equal(await p.locator('.sheet').count(), 0, 'la feuille se ferme en naviguant');
  assert.ok(await p.locator('#set-done').isVisible());
  noErrors(p);
});

test('fenêtres du bas : fermées par la croix ou en glissant vers le bas', async () => {
  const p = await newPage(env.browser);
  await seed(p);
  const swipe = (dy) => p.evaluate((d) => {
    const el = document.querySelector('.sheet'), at = (y) => new Touch({ identifier: 1, target: el, clientX: 200, clientY: y });
    const fire = (type, y) => el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [at(y)], changedTouches: [at(y)] }));
    fire('touchstart', 200); for (let k = 1; k <= 5; k++) fire('touchmove', 200 + (d * k) / 5); fire('touchend', 200 + d);
  }, dy);
  await p.click('#fab');
  const x = await p.locator('.sheet-x').boundingBox();
  assert.ok(x.width >= 44 && x.height >= 44, 'croix assez grande pour le pouce');
  await p.click('.sheet-x'); assert.equal(await p.locator('.sheet').count(), 0, 'croix');
  await p.click('#fab'); await swipe(40); assert.equal(await p.locator('.sheet').count(), 1, 'un petit mouvement ne ferme pas');
  await swipe(160); assert.equal(await p.locator('.sheet').count(), 0, 'glisser vers le bas ferme');
  noErrors(p);
});

test('plan : semaine, programme et muscu en un appui, navigation entre semaines', async () => {
  const p = await newPage(env.browser);
  // « Réajuster » n'apparaît qu'à partir de 3 séances faites (règle inchangée).
  await seed(p, { now: '2026-11-23T20:00:00', mutate: `
    st.plan.weeks[0].sessions.filter((s) => !s.optional).forEach((s) => { st.log[s.id] = { done: true, feel: 'ok', at: s.date, actualKm: s.km, recapShown: true }; });` });
  await p.click('.tabbar a[href="#/semaine"]'); await p.waitForTimeout(200);
  await p.click('.wk-nav [aria-label="Semaine suivante"]'); await p.waitForTimeout(200);
  assert.match(await p.locator('.wk-nav').innerText(), /Semaine 3/);
  assert.equal(await p.locator('.deck-item').count(), 7, 'une carte par jour');
  await p.click('.seg a[href="#/plan"]'); await p.waitForTimeout(200);
  // La semaine en cours se lit en tuiles, titres compris ; toutes les autres sont dans le calendrier.
  const plan = (await stored(p)).plan;
  assert.equal(await p.locator('.cal-day').count(), (plan.weeks.length - 1) * 7, 'toutes les autres semaines du programme');
  const isLong = (s) => s.type === 'long';
  const now = plan.weeks[1].sessions.find(isLong);
  assert.match(await p.locator('#w1.lead-week').innerText(), new RegExp(now.title), 'séances de la semaine lisibles sans rien toucher');
  await p.click(`[data-tile-day="${now.date}"]`); await p.waitForTimeout(200);
  assert.ok(await p.locator(`.sheet [data-edit="${now.id}"]`).count(), 'une tuile ouvre la journée, modifiable');
  await p.click('.sheet-x'); await p.waitForTimeout(400);
  // Calendrier : toucher un jour ouvre son détail sous la ligne, toucher « S3 » liste toute la semaine.
  const long = plan.weeks[2].sessions.find(isLong);
  await p.click(`[data-cell="${long.date}"]`);
  assert.match(await p.locator('.cal-panel').innerText(), new RegExp(long.title));
  await p.click('[data-week="2"]');
  assert.equal(await p.locator('.cal-panel .session-card').count(), plan.weeks[2].sessions.length, 'toutes les séances de la semaine');
  await p.click('[data-week="2"]'); assert.equal(await p.locator('.cal-panel').count(), 0, 'un second appui referme');
  for (const sel of ['#adapt', '#plan-days', '#plan-pause']) assert.ok(await p.locator(sel).count(), `présent : ${sel}`);
  await p.click('.seg a[href="#/muscu"]'); await p.waitForTimeout(200);
  assert.ok(await p.locator('#muscu-save').count());
  assert.equal(await p.locator('.tabbar a.active').innerText(), 'Plan');
  noErrors(p);
});

test('fiche séance : une action principale, toutes les modifications derrière « Changer »', async () => {
  const p = await newPage(env.browser);
  await seed(p, { extra: { garmin: GARMIN_CFG } });
  const s = (await stored(p)).plan.weeks.flatMap((w) => w.sessions).find((x) => x.type === 'easy' && x.date > '2026-11-14');
  await p.evaluate((id) => { location.hash = `#/session/${id}`; }, s.id); await p.waitForTimeout(300);
  await p.click('#edit-session'); await p.waitForTimeout(200);
  assert.match(await p.locator('.sheet').innerText(), /modifier cette séance/i);
  for (const sel of ['#unavail', '#replace-sport', '#attach-garmin']) assert.ok(await p.locator(`.sheet ${sel}`).count(), `présent : ${sel}`);
  noErrors(p);
});

test('poids : dernière pesée + tendance dans Progrès, jamais sur l\'accueil', async () => {
  const p = await newPage(env.browser);
  await seed(p, { mutate: `
    st.weight = { latest: { date: '2026-11-14', kg: 80.0 }, history: [
      { date: '2026-10-15', kg: 82.5 }, { date: '2026-10-30', kg: 81.4 }, { date: '2026-11-14', kg: 80.0 }
    ], at: Date.now() };` });
  await p.waitForSelector('.today');
  assert.doesNotMatch(await p.locator('#view').innerText(), /Poids|\bkg\b/, 'rien sur l\'accueil');
  await p.click('.tabbar a[href="#/progress"]'); await p.click('[data-jump=poids]'); await p.waitForTimeout(200);
  const txt = await p.locator('#poids').innerText();
  assert.match(txt, /Poids/, 'carte poids présente');
  assert.match(txt, /80/, 'dernière pesée affichée');
  assert.match(txt, /baisse/i, 'ligne de coach sur la tendance');
  noErrors(p);
});

test('toutes les pages s\'ouvrent sans erreur', async () => {
  const p = await newPage(env.browser);
  await seed(p);
  for (const r of ['#/', '#/plan', '#/progress', '#/profile', '#/muscu', '#/muscu/0', '#/muscu/1', '#/muscu/2', '#/semaine']) {
    await p.evaluate((h) => { location.hash = h; }, r); await p.waitForTimeout(300);
  }
  const st = await stored(p);
  for (const s of st.plan.weeks[0].sessions) { await p.evaluate((id) => { location.hash = `#/session/${id}`; }, s.id); await p.waitForTimeout(150); }
  assert.ok(APP);
  noErrors(p);
});

test('muscu : chaque lien démo est une vraie URL absolue (jamais « undefined »)', async () => {
  const p = await newPage(env.browser);
  await seed(p);
  for (const r of ['#/muscu', '#/muscu/0', '#/muscu/1', '#/muscu/2']) {
    await p.evaluate((h) => { location.hash = h; }, r); await p.waitForTimeout(300);
    const hrefs = await p.$$eval('a', (as) => as
      .filter((a) => /démo/i.test(a.textContent))
      .map((a) => a.getAttribute('href')));
    assert.ok(hrefs.length > 0, `au moins un lien démo sur ${r}`);
    for (const h of hrefs) assert.match(h, /^https:\/\//, `lien démo absolu sur ${r} (reçu : ${h})`);
  }
  noErrors(p);
});

test('vue semaine : course, muscu et sport réunis sur un écran', async () => {
  const p = await newPage(env.browser);
  await seed(p, { mutate: `
    st.extraSports = [{ date: '2026-11-14', kind: 'referee', sportMin: 120, feel: 'hard', done: true }];
    st.muscu = { enabled: true, days: [0, 3], log: [{ date: '2026-11-14', min: 40, feel: 'ok', done: true }] };
  `, route: '#/semaine' });
  await p.waitForTimeout(300);
  assert.ok(await p.locator('text=Ma semaine').count(), 'titre de la vue semaine');
  assert.ok(await p.locator('[data-card="2026-11-14"] >> text=Arbitrage').count(), 'arbitrage affiché dans la semaine');
  assert.ok(await p.locator('.wk-item').count() >= 2, 'plusieurs activités réunies');
  noErrors(p);
});
