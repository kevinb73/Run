// Interface : accueil (questionnaire), planning, feuilles de détail. Tout est stocké sur le téléphone.
import {
  CATS, PACES, MIXES, LIKES, planTrip, repaceDay, schedule, suggestions, spareTime, orderStops, weekdayOf, clock, meters, visitMinutes,
} from './engine.js';
import { searchAddress, fetchPlaces, fetchSummary } from './api.js';
import { hoursFor } from './hours.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const view = $('#view');
const KEY = 'flane:trips';

let trips = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } })();
let undo = null;
let map = null;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(trips)); return true; } catch { toast('Stockage plein : supprime un ancien voyage pour enregistrer.'); return false; }
}
function toast(msg, onUndo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${onUndo ? '<button>Annuler</button>' : ''}`;
  t.hidden = false;
  if (onUndo) $('button', t).onclick = () => { t.hidden = true; onUndo(); };
  clearTimeout(undo);
  undo = setTimeout(() => { t.hidden = true; }, 6000);
}
const km = (m) => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
const dur = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`);
const legText = (l) => (l.mode === 'walk' ? `${l.min} min à pied` : `Environ ${l.min} min en transports`);
const dayDate = (date, i, opt) => { const [y, m, d] = date.split('-').map(Number); return new Date(y, m - 1, d + i).toLocaleDateString('fr-FR', opt); };
const thumb = (p) => (p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : '<span class="ph"></span>');
const meta = (p) => `${p.gem ? '<span class="gem">Pépite</span> ' : ''}<span class="muted small">${CATS[p.cat].label}</span>`;
const mapsPoint = (p) => (p.cat === 'custom' ? `${p.lat},${p.lon}` : `${p.name}, ${p.lat},${p.lon}`);
const goLink = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;
const infoLink = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsPoint(p))}`;
const hm = (v) => { if (!v) return null; const [h, m] = v.split(':').map(Number); return h * 60 + m; };

/* ---------- Accueil ---------- */
function home() {
  map?.remove(); map = null;
  let hotel = null;
  const radios = (name, set, def) => Object.entries(set).map(([k, o]) => `<label class="opt"><input type="radio" name="${name}" value="${k}" ${k === def ? 'checked' : ''}><b>${o.label}</b>${o.hint ? `<span class="small muted">${o.hint}</span>` : ''}</label>`).join('');
  view.innerHTML = `
  <header class="hero"><svg viewBox="0 0 220 260" aria-hidden="true"><path d="M10 250C130 250 60 160 130 150S110 60 180 50" fill="none" stroke="#3f8a90" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 17"/><circle cx="180" cy="50" r="22" fill="#ffcb2e"/></svg>
    <h1>Flâne</h1><p>Ton adresse, ton rythme. Le planning se fait tout seul.</p></header>
  <form class="wrap" id="form">
    ${trips.length ? `<section><h2>Mes voyages</h2><div class="trips">${trips.map((t) => `<div class="trip"><a href="#/${esc(t.id)}"><h3>${esc(t.hotel.city)}</h3><span class="small muted">${t.nbDays} jour${t.nbDays > 1 ? 's' : ''}${t.date ? `, dès le ${dayDate(t.date, 0, { day: 'numeric', month: 'long' })}` : ''}</span></a><button type="button" class="link" data-del="${esc(t.id)}" aria-label="Supprimer le voyage ${esc(t.hotel.city)}">Supprimer</button></div>`).join('')}</div></section><h2>Nouveau voyage</h2>` : ''}
    <div class="field"><label for="addr">Où vas-tu ?</label>
      <div id="pickBox"><input type="search" id="addr" placeholder="Ville, ou adresse de ton logement" autocomplete="off" enterkeyhint="search"><div class="results" id="res"></div>
      <p class="small muted">La ville suffit. Avec l'adresse de ton logement, les trajets partent de chez toi.</p></div>
      <div id="chosen" class="chosen" hidden></div></div>
    <div class="two"><div class="field"><label for="date">Arrivée</label><input type="date" id="date"></div>
      <div class="field"><label for="nb">Durée</label><select id="nb">${Array.from({ length: 10 }, (_, i) => `<option value="${i + 1}" ${i === 2 ? 'selected' : ''}>${i + 1} jour${i ? 's' : ''}</option>`).join('')}</select></div></div>
    <fieldset class="field"><legend>À quel rythme ?</legend><div class="opts">${radios('pace', PACES, 'chill')}</div></fieldset>
    <fieldset class="field"><legend>Quel genre de visites ?</legend><div class="opts">${radios('mix', MIXES, 'mix')}</div></fieldset>
    <fieldset class="field"><legend>Ce que tu préfères (facultatif)</legend><div class="chips">${Object.entries(LIKES).map(([k, l]) => `<label class="chip"><input type="checkbox" name="like" value="${k}">${l}</label>`).join('')}</div></fieldset>
    <details><summary>Plus de réglages</summary><div class="field"><label for="radius">Distance maximale</label><select id="radius"><option value="2500">Tout à pied (2,5 km)</option><option value="5000" selected>Toute la ville (5 km)</option><option value="10000">Et les environs (10 km)</option></select>
      <div class="two" style="margin-top:10px"><div class="field"><label for="first">1er jour dès</label><input type="time" id="first"></div><div class="field"><label for="last">Dernier jour jusqu'à</label><input type="time" id="last"></div></div></div></details>
    <p id="err" class="bad" role="alert" hidden></p>
    <button class="btn main wide">Créer mon planning</button>
    <p class="small muted">Lieux : © contributeurs OpenStreetMap, Wikidata, Wikipédia. Tes voyages restent sur ton téléphone.</p>
  </form>`;

  const err = (m) => { $('#err').textContent = m; $('#err').hidden = !m; };
  let timer; let seq = 0;
  const search = async () => {
    const q = $('#addr').value.trim();
    const n = ++seq;
    if (q.length < 3) { $('#res').innerHTML = ''; return; }
    try {
      const list = await searchAddress(q);
      if (n !== seq || !$('#res')) return;
      $('#res').innerHTML = list.length ? list.map((r, i) => `<button type="button" data-i="${i}"><b>${esc(r.name)}</b><br><span class="small muted">${esc(r.detail)}</span></button>`).join('') : '<p class="small">Aucune adresse trouvée. Essaie avec la rue et la ville.</p>';
      $$('#res button').forEach((b) => { b.onclick = () => choose(list[b.dataset.i]); });
    } catch { if (n === seq && $('#res')) $('#res').innerHTML = '<p class="small bad">Recherche impossible. Vérifie ta connexion et réessaie.</p>'; }
  };
  const choose = (r) => {
    hotel = r; err('');
    $('#pickBox').hidden = !!r; $('#chosen').hidden = !r;
    if (r) { $('#chosen').innerHTML = `<div><b>${esc(r.name)}</b><br><span class="small muted">${esc(r.detail)}</span></div><button type="button" class="link">Changer</button>`; $('#chosen button').onclick = () => { choose(null); $('#addr').focus(); }; }
  };
  $('#addr').oninput = () => {
    clearTimeout(timer);
    if (/airbnb\.|https?:/.test($('#addr').value)) { $('#res').innerHTML = '<p class="small">Un lien ne contient pas l\'adresse. Copie plutôt l\'adresse ou le quartier indiqué dans ta réservation.</p>'; seq++; return; }
    timer = setTimeout(search, 450);
  };
  $('#addr').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); search(); } };
  $$('[data-del]').forEach((b) => {
    b.onclick = () => { const old = trips; trips = trips.filter((t) => t.id !== b.dataset.del); save(); home(); toast('Voyage supprimé', () => { trips = old; save(); home(); }); };
  });
  $('#form').onsubmit = async (e) => {
    e.preventDefault();
    if (!hotel) { err('Choisis ta ville ou ton adresse dans la liste proposée.'); $('#addr').focus(); return; }
    const f = new FormData(e.target);
    const trip = {
      id: Date.now().toString(36), hotel, date: $('#date').value, nbDays: +$('#nb').value, pace: f.get('pace'), mix: f.get('mix'), likes: f.getAll('like'),
      radius: +$('#radius').value, firstStart: hm($('#first').value), lastEnd: hm($('#last').value), banned: [], days: [],
    };
    await create(trip);
  };
}

async function create(trip) {
  view.innerHTML = '<div class="loading" role="status"><div class="dots"><i></i><i></i><i></i></div><h2 id="step"></h2><p>Jusqu\'à une minute dans une très grande ville.</p></div>';
  try {
    const { places, rated, osm } = await fetchPlaces(trip.hotel, trip.radius, (s) => { if ($('#step')) $('#step').textContent = s; });
    if (places.length < 3) throw new Error('vide');
    const done = planTrip({ ...trip, pool: places });
    trips = [done, ...trips];
    save();
    location.hash = `#/${done.id}`;
    if (!osm) toast('Service de cartes saturé : lieux sans horaires cette fois. Recrée le voyage plus tard pour les avoir.');
    else if (!rated) toast('Notoriété des lieux indisponible : le tri est moins fin que d\'habitude.');
  } catch (e) {
    const empty = e.message === 'vide';
    view.innerHTML = `<div class="loading"><h2>${empty ? 'Presque rien à visiter dans ce périmètre' : 'Le service de cartes ne répond pas'}</h2><p>${empty ? 'Élargis la distance maximale dans les réglages.' : 'Il est gratuit et parfois saturé. Réessaie dans un instant.'}</p>${empty ? '' : '<button class="btn main" id="retry">Réessayer</button>'}<button class="btn" id="back">Retour</button></div>`;
    if ($('#retry')) $('#retry').onclick = () => create(trip);
    $('#back').onclick = home;
  }
}

/* ---------- Planning ---------- */
let current = null; // { id, day }
const trip = () => trips.find((t) => t.id === current.id);
function update(next, msg) {
  const old = trips;
  trips = trips.map((t) => (t.id === next.id ? next : t));
  save(); render();
  if (msg) toast(msg, () => { trips = old; save(); render(); });
}
const withDay = (t, i, stops) => ({ ...t, days: t.days.map((d, k) => (k === i ? { ...d, stops } : d)) });
const insert = (t, i, p) => { const d = t.days[i]; return withDay(t, i, orderStops(t.hotel, [...d.stops, { ...p, pinned: true }], weekdayOf(t.date, i), d, d.pace)); };

function render() {
  const t = trip();
  const i = current.day;
  const day = t.days[i];
  const plan = schedule(day, t.hotel, day.pace, weekdayOf(t.date, i));
  const scroll = scrollY;
  const daysLeft = $('.days')?.scrollLeft || 0;
  if (!$('#map')) {
    map?.remove();
    view.innerHTML = '<header class="top"><a class="link" href="#/" style="line-height:44px">Voyages</a><h1></h1><button class="link" id="redo">Refaire</button></header><div id="map"></div><nav class="days" aria-label="Jours"></nav><div class="trippage"></div><div class="dock"><button class="btn main wide" id="spare">J\'ai un peu de temps</button></div>';
    map = L.map('map', { zoomControl: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    map.pins = L.layerGroup().addTo(map);
    $('#redo').onclick = redoSheet;
    $('#spare').onclick = () => spareSheet();
  }
  $('.top h1').textContent = t.hotel.city;
  $('.days').innerHTML = t.days.map((_, k) => `<button class="chip" aria-pressed="${k === i}" data-d="${k}">${t.date ? dayDate(t.date, k, { weekday: 'short', day: 'numeric' }) : `Jour ${k + 1}`}</button>`).join('');
  $('.days').scrollLeft = daysLeft;
  $$('.days button').forEach((b) => { b.onclick = () => { current.day = +b.dataset.d; render(); }; });

  const pts = day.stops;
  const route = pts.length ? `https://www.google.com/maps/dir/?api=1&origin=${t.hotel.lat},${t.hotel.lon}&destination=${t.hotel.lat},${t.hotel.lon}&travelmode=walking&waypoints=${encodeURIComponent(pts.map((p) => `${p.lat},${p.lon}`).join('|'))}` : '';
  const unknown = plan.items.filter((x) => x.type === 'stop' && !x.known && x.p.cat !== 'custom' && !['viewpoint', 'square', 'street', 'beach', 'monument'].includes(x.p.cat)).length;
  $('.trippage').innerHTML = `<div class="dayhead"><h2>${t.date ? esc(dayDate(t.date, i, { weekday: 'long', day: 'numeric', month: 'long' })) : `Jour ${i + 1}`}</h2>
      <p class="muted">${pts.length ? `${pts.length} visite${pts.length > 1 ? 's' : ''}, ${dur(plan.onSite)} sur place, ${km(plan.walked)} à pied, retour vers ${clock(plan.end)}` : 'Journée libre'}</p>
      <div class="seg" role="group" aria-label="Rythme de la journée">${Object.entries(PACES).map(([k, p]) => `<button data-pace="${k}" aria-pressed="${k === day.pace}">${p.label}</button>`).join('')}</div>
      ${plan.over > 15 && pts.length ? `<p class="note">Journée chargée : elle dépasse de ${dur(plan.over)} le rythme ${PACES[day.pace].label.toLowerCase()}. </p><button class="btn" id="fit">Alléger la journée</button>` : ''}
      <button class="btn" id="lodge">${t.hotel.area ? 'Ajouter mon logement' : 'Changer de logement'}</button></div>
    <ol class="line">${pts.length ? `<li class="fixed"><span class="t">${clock(day.start)}</span><span>Départ ${t.hotel.area ? 'du centre-ville' : 'de ton logement'}</span></li>` : ''}${plan.items.map((x) => (x.type === 'lunch'
    ? `<li class="fixed"><span class="t">${clock(x.at)}</span><span>Pause déjeuner, ${dur(x.dur)}</span></li>`
    : `<li><div class="leg">${legText(x.leg)}</div><button class="stop" data-s="${x.i}"><span class="t">${clock(x.at)}</span><span><h3>${esc(x.p.name)}</h3>${meta(x.p)}<br><span class="small"><b>${dur(x.dur)} sur place</b>, jusqu'à ${clock(x.until)}${x.lunchIn ? ', déjeuner compris' : ''}</span>${x.warn ? `<br><span class="bad small">${x.warn}</span>` : ''}</span>${thumb(x.p)}</button></li>`)).join('')}
    ${pts.length ? `<li><div class="leg">${legText(plan.back)}</div><div class="fixed"><span class="t">${clock(plan.end)}</span><span>Retour ${t.hotel.area ? 'au centre-ville' : 'au logement'}</span></div></li>` : ''}</ol>
    ${unknown ? `<p class="small muted" style="margin-top:12px">Horaires inconnus pour ${unknown} lieu${unknown > 1 ? 'x' : ''} : vérifie avant d'y aller.</p>` : ''}
    <div class="actions"><button class="btn wide" id="add">Ajouter une visite</button>${pts.length > 1 ? '<button class="btn wide" id="opt">Raccourcir les trajets</button>' : ''}${route ? `<a class="btn wide" href="${esc(route)}" target="_blank" rel="noopener">Ouvrir l'itinéraire dans Google Maps</a>` : ''}</div>`;
  $$('[data-pace]').forEach((b) => { b.onclick = () => { if (b.dataset.pace !== day.pace) update(repaceDay(t, i, b.dataset.pace), `Journée en rythme ${PACES[b.dataset.pace].label.toLowerCase()}`); }; });
  $$('[data-s]').forEach((b) => { b.onclick = () => stopSheet(+b.dataset.s); });
  $('#lodge').onclick = lodgeSheet;
  if ($('#fit')) $('#fit').onclick = () => update(repaceDay(t, i, day.pace), 'Journée allégée');
  $('#add').onclick = () => addSheet();
  if ($('#opt')) $('#opt').onclick = () => update(withDay(t, i, orderStops(t.hotel, pts, weekdayOf(t.date, i), day, day.pace)), 'Trajets raccourcis');

  map.pins.clearLayers();
  const pin = (p, cls, txt) => L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', html: `<div class="pin ${cls}">${txt}</div>`, iconSize: [30, 30] }), title: p.name, alt: p.name }).addTo(map.pins);
  pin(t.hotel, 'h', '⌂');
  pts.forEach((p, k) => pin(p, p.gem ? 'g' : '', k + 1).on('click', () => stopSheet(k)));
  const line = [t.hotel, ...pts, t.hotel].map((p) => [p.lat, p.lon]);
  L.polyline(line, { color: '#0b4f57', weight: 3, dashArray: '2 8' }).addTo(map.pins);
  map.fitBounds(L.latLngBounds(line).pad(0.15), { animate: false, maxZoom: 16 });
  scrollTo(0, scroll);
}

/* ---------- Feuilles ---------- */
const sheet = $('#sheet');
function open(title, html) {
  $('#sheetBody').innerHTML = `<div class="shead"><h2>${esc(title)}</h2><button class="link" id="close">Fermer</button></div>${html}`;
  $('#close').onclick = () => sheet.close();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };
const dayName = (t, k) => (t.date ? dayDate(t.date, k, { weekday: 'long', day: 'numeric' }) : `Jour ${k + 1}`);

const dayTimes = (h) => (h === null ? 'Horaires inconnus' : !h.length ? 'Fermé ce jour-là' : h[0][1] - h[0][0] >= 1440 ? 'Ouvert en continu' : h.map(([a, b]) => `${clock(a)} à ${clock(b)}`).join(', '));
function about(p, wd) {
  setTimeout(async () => { // le texte arrive après l'ouverture
    const el = $('#about');
    try { const txt = await fetchSummary(p.wiki); if (txt && el?.isConnected) el.textContent = txt; } catch { /* hors ligne : on garde la description courte */ }
  });
  return `${p.img ? `<img class="photo" src="${esc(p.img)}" alt="${esc(p.name)}">` : ''}<p>${meta(p)}${p.fee ? ` <span class="muted small">${p.fee}</span>` : ''}</p><p id="about">${esc(p.desc)}</p>
    ${p.cat !== 'custom' && wd != null ? `<p class="small muted">${dayTimes(hoursFor(p.hours, wd))}</p>` : ''}
    <div class="grid2"><a class="btn main" href="${goLink(p)}" target="_blank" rel="noopener">Y aller</a><a class="btn" href="${esc(p.web || p.wiki || infoLink(p))}" target="_blank" rel="noopener">${p.web ? 'Site officiel' : p.wiki ? 'Wikipédia' : 'Voir sur Maps'}</a></div>`;
}

const STAYS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480];
function stopSheet(k) {
  const t = trip(); const i = current.day; const { stops } = t.days[i]; const p = stops[k];
  const now = visitMinutes(p, t.days[i].pace);
  open(p.name, `${about(p, weekdayOf(t.date, i))}
    <div class="field"><label for="stay">Temps sur place</label><select id="stay">${[...new Set([...STAYS, now])].sort((a, b) => a - b).map((m) => `<option value="${m}" ${m === now ? 'selected' : ''}>${dur(m)}${m === now && !p.mine ? ' (estimation)' : ''}</option>`).join('')}</select></div>
    <div class="grid2"><button class="btn" id="swap">Remplacer</button><button class="btn" id="rm">Retirer</button>
    <button class="btn" id="up" ${k ? '' : 'disabled'}>Visiter plus tôt</button><button class="btn" id="down" ${k < stops.length - 1 ? '' : 'disabled'}>Visiter plus tard</button></div>
    ${t.nbDays > 1 ? `<div class="field"><label for="move">Déplacer vers un autre jour</label><select id="move"><option value="">Choisir</option>${t.days.map((_, d) => (d === i ? '' : `<option value="${d}">${esc(dayName(t, d))}</option>`)).join('')}</select></div>` : ''}`);
  $('#stay').onchange = (e) => { const mine = +e.target.value; sheet.close(); update(withDay(t, i, stops.map((s, n) => (n === k ? { ...s, mine, pinned: true } : s))), `${p.name} : ${dur(mine)} sur place`); };
  const without = stops.filter((_, n) => n !== k);
  $('#rm').onclick = () => { sheet.close(); update({ ...withDay(t, i, without), banned: [...t.banned, p.id] }, `${p.name} retiré`); };
  $('#swap').onclick = () => {
    const alts = suggestions(t, i, { near: p, limit: 8 });
    open('Remplacer par', list(alts.map((x) => ({ p: x.p, note: `À ${km(x.m)}` })), 'Choisir'));
    bind(alts.map((x) => x.p), (q) => { update({ ...withDay(t, i, stops.map((s, n) => (n === k ? { ...q, pinned: true } : s))), banned: [...t.banned, p.id] }, `${q.name} remplace ${p.name}`); });
  };
  const shift = (d) => () => { const s = [...stops]; [s[k], s[k + d]] = [s[k + d], s[k]]; sheet.close(); update(withDay(t, i, s), 'Ordre modifié'); };
  $('#up').onclick = shift(-1); $('#down').onclick = shift(1);
  if ($('#move')) $('#move').onchange = (e) => { if (e.target.value === '') return; const d = +e.target.value; sheet.close(); update(insert(withDay(t, i, without), d, p), `${p.name} déplacé`); };
}

const list = (rows, label) => (rows.length ? rows.map(({ p, note }, n) => `<div class="sug">${thumb(p)}<div><h3>${esc(p.name)}</h3>${meta(p)}<p class="small muted">${esc(note)}</p>${p.desc ? `<p class="small">${esc(p.desc)}</p>` : ''}</div><button class="btn" data-n="${n}" aria-label="${label} ${esc(p.name)}">${label}</button></div>`).join('') : '<p class="note">Rien à proposer avec ces critères.</p>');
const bind = (places, fn) => $$('[data-n]', sheet).forEach((b) => { b.onclick = () => { sheet.close(); fn(places[+b.dataset.n]); }; });

function addSheet(gemsOnly = false, q = '') {
  const t = trip(); const i = current.day;
  const add = (p) => update({ ...insert(t, i, p), banned: t.banned.filter((id) => id !== p.id) }, `${p.name} ajouté`);
  open('Ajouter une visite', `<div class="chips"><button class="chip" aria-pressed="${!gemsOnly}" id="all">Tout</button><button class="chip" aria-pressed="${gemsOnly}" id="gems">Pépites peu touristiques</button></div>
    <div class="field"><label for="find">Chercher un lieu, un restaurant…</label><input type="search" id="find" enterkeyhint="search" autocomplete="off"></div><div id="list"></div>`);
  $('#all').onclick = () => addSheet(false, $('#find').value); $('#gems').onclick = () => addSheet(true, $('#find').value);
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let timer; let seq = 0;
  const show = (extra = null) => {
    const text = norm($('#find').value.trim());
    const planned = new Set(t.days.flatMap((d) => d.stops.map((p) => p.id)));
    const rows = text ? t.pool.filter((p) => !planned.has(p.id) && norm(p.name).includes(text) && (!gemsOnly || p.gem)).slice(0, 12).map((p) => ({ p, note: `À ${km(meters(t.hotel, p))} du logement` }))
      : suggestions(t, i, { gemsOnly }).map((x) => ({ p: x.p, note: `À ${km(x.m)} de ton parcours, ${dur(visitMinutes(x.p, t.days[i].pace))}` }));
    if (extra) rows.push(...extra.filter((p) => !planned.has(p.id) && !rows.some((r) => norm(r.p.name) === norm(p.name))).map((p) => ({ p, note: `À ${km(meters(t.hotel, p))} du logement` })));
    $('#list').innerHTML = list(rows, 'Ajouter');
    bind(rows.map((r) => r.p), add);
  };
  $('#find').value = q;
  const search = () => {
    clearTimeout(timer); const n = ++seq; const text = $('#find').value.trim(); show();
    if (text.length < 3) return;
    timer = setTimeout(async () => {
      try {
        const res = await searchAddress(text, t.hotel);
        if (n !== seq || !$('#list')) return;
        show(res.filter((r) => meters(t.hotel, r) < 60000).map((r) => ({ id: `c${r.lat},${r.lon}`, name: r.name, desc: r.detail, lat: r.lat, lon: r.lon, cat: 'custom', dur: 60, links: 0, hours: '', gem: false })));
      } catch { /* hors ligne : la recherche locale reste affichée */ }
    }, 450);
  };
  $('#find').oninput = search;
  search();
}

function spareSheet(minutes = 120, from = null) {
  const t = trip();
  const now = new Date();
  const near = from && meters(from, t.hotel) < 30000;
  const start = near ? from : t.hotel;
  const rows = spareTime(t, start, minutes, near ? { weekday: now.getDay(), min: now.getHours() * 60 + now.getMinutes() } : null);
  open('J\'ai un peu de temps', `<div class="chips">${[60, 120, 180, 240].map((m) => `<button class="chip" data-m="${m}" aria-pressed="${m === minutes}">${dur(m)}</button>`).join('')}</div>
    <p class="muted small">Aller, visite et retour compris, depuis ${near ? 'ta position' : t.hotel.area ? 'le centre-ville' : 'ton logement'}.</p>${near ? '' : '<button class="btn" id="geo">Partir de ma position</button>'}
    <div>${list(rows.map((x) => ({ p: x.p, note: `${legText(x.leg)}, ${dur(x.total)} en tout${x.open === 'open' ? ', ouvert à ton arrivée' : ''}` })), 'Voir')}</div>`);
  $$('[data-m]', sheet).forEach((b) => { b.onclick = () => spareSheet(+b.dataset.m, from); });
  if ($('#geo')) $('#geo').onclick = () => {
    if (!navigator.geolocation) { toast('Position indisponible sur cet appareil.'); return; }
    $('#geo').textContent = 'Localisation…';
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const me = { lat: coords.latitude, lon: coords.longitude };
      if (!sheet.open) return;
      if (meters(me, t.hotel) >= 30000) { sheet.close(); toast('Tu es trop loin de cette destination : je pars du logement.'); } else spareSheet(minutes, me);
    }, () => { sheet.close(); toast('Position refusée ou introuvable. Autorise-la dans les réglages du navigateur.'); }, { timeout: 10000, maximumAge: 60000 });
  };
  $$('[data-n]', sheet).forEach((b) => {
    b.onclick = () => {
      const { p } = rows[+b.dataset.n];
      open(p.name, `${about(p, near ? now.getDay() : weekdayOf(t.date, current.day))}<button class="btn wide" id="put">Ajouter à ${esc(dayName(t, current.day))}</button>`);
      $('#put').onclick = () => { sheet.close(); update(insert(t, current.day, p), `${p.name} ajouté`); };
    };
  });
}

/** Précise ou change le point de départ : les visites restent, seul leur ordre est recalculé. */
function lodgeSheet() {
  const t = trip();
  open('Mon logement', '<div class="field"><label for="where">Adresse de ton Airbnb ou hôtel</label><input type="search" id="where" enterkeyhint="search" autocomplete="off"></div><div class="results" id="found"></div>');
  let timer; let seq = 0;
  $('#where').oninput = () => {
    clearTimeout(timer); const n = ++seq; const q = $('#where').value.trim();
    if (q.length < 3) return;
    timer = setTimeout(async () => {
      let rows = null;
      try { rows = (await searchAddress(q, t.hotel)).filter((r) => meters(r, t.hotel) < 15000); } catch { /* signalé plus bas */ }
      if (n !== seq || !$('#found')) return;
      $('#found').innerHTML = rows?.length ? rows.map((r, k) => `<button data-i="${k}"><b>${esc(r.name)}</b><br><span class="small muted">${esc(r.detail)}</span></button>`).join('')
        : `<p class="small">${rows ? 'Aucune adresse trouvée près de cette destination.' : 'Recherche impossible. Vérifie ta connexion et réessaie.'}</p>`;
      $$('#found button').forEach((b) => {
        b.onclick = () => {
          const hotel = { ...rows[+b.dataset.i], city: t.hotel.city };
          sheet.close();
          update({ ...t, hotel, days: t.days.map((d, k) => ({ ...d, stops: orderStops(hotel, d.stops, weekdayOf(t.date, k), d, d.pace) })) }, 'Logement enregistré, trajets recalculés');
        };
      });
    }, 450);
  };
}

function redoSheet() {
  const t = trip();
  const radios = (name, set, def) => Object.entries(set).map(([k, o]) => `<label class="opt"><input type="radio" name="${name}" value="${k}" ${k === def ? 'checked' : ''}><b>${o.label}</b></label>`).join('');
  open('Refaire le planning', `<form id="rf" class="opts"><p class="muted">Tes ajouts sont gardés, les lieux retirés ne reviennent pas.</p>
    <fieldset class="field"><legend>Rythme</legend><div class="opts">${radios('pace', PACES, t.pace)}</div></fieldset><fieldset class="field"><legend>Genre de visites</legend><div class="opts">${radios('mix', MIXES, t.mix)}</div></fieldset>
    <button class="btn main wide">Refaire tout le séjour</button></form>${t.banned.length ? `<button class="btn wide" id="unban">Réautoriser les ${t.banned.length} lieux retirés</button>` : ''}`);
  $('#rf').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); sheet.close(); update(planTrip({ ...t, pace: f.get('pace'), mix: f.get('mix') }), 'Planning refait'); };
  if ($('#unban')) $('#unban').onclick = () => { sheet.close(); update({ ...t, banned: [] }, 'Lieux réautorisés'); };
}

/* ---------- Navigation ---------- */
function route() {
  const id = location.hash.replace(/^#\/?/, '');
  if (sheet.open) sheet.close();
  const t = trips.find((x) => x.id === id);
  if (!t) { current = null; home(); scrollTo(0, 0); return; }
  const today = t.date ? t.days.findIndex((_, k) => dayDate(t.date, k) === new Date().toLocaleDateString('fr-FR')) : -1;
  current = { id, day: Math.max(0, today) };
  render(); scrollTo(0, 0);
}
addEventListener('hashchange', route);
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG' && !e.target.closest('#map')) { if (e.target.className === 'photo') e.target.remove(); else { const s = document.createElement('span'); s.className = 'ph'; e.target.replaceWith(s); } } }, true);
route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
