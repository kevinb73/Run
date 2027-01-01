// Interface : accueil (questionnaire), planning, feuilles de détail. Tout est stocké sur le téléphone.
import {
  advise, closeBy, refly, refresh, score as interest, settleIn,
  CATS, PACES, MIXES, LIKES, planTrip, repaceDay, schedule, suggestions, spareTime, orderStops, insertStop, weekdayOf, clock, meters, travel, visitMinutes, flightWindow, AIRPORT, airportLead, countDays, rateLodging, transitRides, excursions, excursionDay, isExcursion, putExcursion, auto, earliest, setVisitTime, idealDays, fullDays, isoPlus,
} from './engine.js';
import { searchAddress, fetchPlaces, fetchSummary, fetchFood, fetchStation, fetchFar, fetchKnown, fetchSites, fetchAddress, fetchMapName, fetchMistaken } from './api.js';
import { budget, LEVELS, MAX_PEOPLE } from './budget.js';
import { hoursFor, hoursGap } from './hours.js';
import { tripPdf } from './pdf.js';
import { breaks, rankFood, foodLabel } from './food.js';
import { ticketNeed, ticketIssue, ticketList, hasTicket, book, unbook } from './booking.js';
import { fetchWeather, forecastable, sky, rainy, dryDay, swapDays, RELIABLE } from './weather.js';
import { encodeTrip, decodeTrip, codeIn, secretIn, backup, readBackup, enrichTrip } from './share.js';
import { ask, shared, syncTrip, adopt, undoEdit, newSecret, isSecret } from './sync.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const view = $('#view');
const KEY = 'flane:trips';

let trips = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } })();
for (const t of trips) if (t.leave != null && t.hotel) Object.assign(t, flightWindow(t, t.hotel)); // voyages enregistrés avant les 3 h des vols long-courriers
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
const dayDate = (date, i, opt) => { const [y, m, d] = date.split('-').map(Number); return new Date(y, m - 1, d + i).toLocaleDateString('fr-FR', opt).replace(/\b1 (?=\p{L}{3})/u, '1er '); };
const thumb = (p) => (p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : '<span class="ph"></span>');
/** Ce que c'est, en clair : le type de lieu, puis sa description. */
// Version des règles de choix, notée dans chaque voyage : avec ou sans guide. En dessous, l'app propose d'améliorer le programme.
const [UNCOVERED, COVERED] = [5, 6];
const long = (s) => new Set(s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);
/** Nom affiché sur place, s'il ne se devine pas depuis le nom français (Tour de l'Argent : Torre de la Plata). */
const local = (p) => (p.local && ![...long(p.local)].some((w) => long(p.name).has(w)) ? `<span class="small what">Sur place : ${esc(p.local)}</span>` : '');
const what = (p) => `${p.gem ? '<span class="gem">Pépite</span> ' : ''}<span class="muted small what">${CATS[p.cat].label}${p.desc && p.cat !== 'custom' ? ` : ${esc(p.desc)}` : ''}</span>${p.facade ? '<span class="small muted what">Vue de l\'extérieur</span>' : p.look ? '<span class="small muted what">Vue de l\'extérieur, intérieur non garanti</span>' : ''}${local(p)}`;
const meta = (p) => `${p.gem ? '<span class="gem">Pépite</span> ' : ''}<span class="muted small">${CATS[p.cat].label}</span>`;
const mapsPoint = (p) => (p.cat === 'custom' ? `${p.lat},${p.lon}` : `${p.name}, ${p.lat},${p.lon}`);
const goLink = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;
const infoLink = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsPoint(p))}`;
const asTime = (min) => (min == null ? '' : `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
const MAX_DAYS = 21;

/** Champs « dates et vols », communs à l'accueil et à la modification d'un voyage. */
const stayFields = (t = {}) => `
  <div class="field"><label for="dates">Dates du séjour</label><button type="button" id="dates" aria-expanded="false" aria-controls="cal"></button><div id="cal" hidden></div>
    <input type="hidden" id="from" value="${t.date || ''}"><input type="hidden" id="to" value="${t.date ? isoPlus(t.date, t.nbDays - 1) : ''}"></div>
  <div class="field"><div class="two"><div class="field"><label for="land">Atterrissage aller</label><input type="time" id="land" value="${asTime(t.land)}"></div>
    <div class="field"><label for="leave">Décollage retour</label><input type="time" id="leave" value="${asTime(t.leave)}"></div></div>
    <p class="small muted">Facultatif, en heure locale. Le premier et le dernier jour s'adaptent à tes vols, avec ${dur(AIRPORT.before)} d'avance à l'aéroport au retour, ${dur(AIRPORT.longHaul)} pour un vol long-courrier.</p></div>
  <div class="field"><label for="transfer">Trajet aéroport – logement</label><select id="transfer">${[20, 30, 45, 60, 90, 120].map((m) => `<option value="${m}" ${m === (t.transfer ?? 45) ? 'selected' : ''}>${dur(m)}</option>`).join('')}</select></div>`;

/** Un seul calendrier pour tout le séjour : premier appui = arrivée, deuxième = départ. Rien n'est retenu sans la coche. */
function bindStay() {
  const [okFrom, okTo, cal, btn] = [$('#from'), $('#to'), $('#cal'), $('#dates')];
  let [from, to] = [okFrom.value, okTo.value]; // brouillon, tant que la coche n'est pas touchée
  const today = localToday();
  const floor = from && from < today ? from : today; // un voyage déjà commencé reste modifiable
  let month = (from || today).slice(0, 7);
  const step = (n) => { const [y, m] = month.split('-').map(Number); month = new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
  const nice = (d, opt) => dayDate(d, 0, opt);
  const label = () => {
    const short = { weekday: 'short', day: 'numeric', month: 'short' };
    const n = to ? countDays(from, to) : 0;
    btn.innerHTML = `<span>${!from ? 'Choisir mes dates' : `${nice(from, short)} → ${to ? nice(to, short) : '…'}`}</span><span class="muted small">${n ? `${n} jour${n > 1 ? 's' : ''}` : ''}</span>`;
  };
  const show = (on) => {
    cal.hidden = !on;
    btn.setAttribute('aria-expanded', on);
    [from, to] = [okFrom.value, okTo.value]; // fermer sans la coche rend les dates précédentes
    pending();
    label();
    if (on) { month = (from || today).slice(0, 7); draw(); cal.scrollIntoView({ block: 'nearest' }); }
  };
  const pending = () => { cal.dataset.pending = from !== okFrom.value || to !== okTo.value ? '1' : ''; };
  const choose = (d) => {
    if (from && !to && d >= from) to = d; else [from, to] = [d, ''];
    pending();
    draw();
    label();
    $(`[data-day="${d}"]`, cal).focus({ preventScroll: true });
  };
  function draw() {
    const first = `${month}-01`;
    const [y, m] = month.split('-').map(Number);
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // semaine à partir du lundi
    const waiting = from && !to;
    const days = Array.from({ length: count }, (_, k) => {
      const d = isoPlus(first, k);
      const off = d < floor || (waiting && d > isoPlus(from, MAX_DAYS - 1));
      const [start, end] = [d === from, d === (to || from)];
      const cls = [start && 'a', end && 'z', to && d >= from && d <= to && 'in', d === today && 'now'].filter(Boolean).join(' ');
      return `<button type="button" data-day="${d}" class="${cls}" ${off ? 'disabled' : ''} ${start || end ? 'aria-pressed="true"' : ''} aria-label="${nice(d, { weekday: 'long', day: 'numeric', month: 'long' })}" ${k ? '' : `style="grid-column:${lead + 1}"`}><span>${k + 1}</span></button>`;
    }).join('');
    const arrow = (id, name, path, off) => `<button type="button" class="glassbtn" id="${id}" aria-label="${name}" ${off ? 'disabled' : ''}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
    cal.innerHTML = `<div class="calhead">${arrow('mPrev', 'Mois précédent', 'M15 5l-7 7 7 7', month <= floor.slice(0, 7))}<b>${nice(`${month}-02`, { month: 'long', year: 'numeric' })}</b>${arrow('mNext', 'Mois suivant', 'M9 5l7 7-7 7')}</div>
      <p class="small muted" role="status">${waiting ? `Arrivée ${nice(from, { day: 'numeric', month: 'long' })}. Et ton dernier jour ?` : to && cal.dataset.pending ? 'C\'est bon ? Touche la coche pour valider.' : 'Touche ton premier jour, puis ton dernier jour.'}</p>
      <div class="week" aria-hidden="true">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<span>${d}</span>`).join('')}</div><div class="month">${days}</div>
      <button type="button" class="btn main wide" id="calOk" ${to ? '' : 'disabled'}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Valider ces dates</button>`;
    $('#calOk').onclick = () => { [okFrom.value, okTo.value] = [from, to]; show(false); btn.focus({ preventScroll: true }); };
    $('#mPrev').onclick = () => { step(-1); draw(); };
    $('#mNext').onclick = () => { step(1); draw(); };
    $$('[data-day]', cal).forEach((el) => { el.onclick = () => choose(el.dataset.day); });
  }
  btn.onclick = () => show(cal.hidden);
  label();
}

/** Lit les champs : { error } ou les données du séjour. */
function readStay(spot) {
  const [date, to] = [$('#from').value, $('#to').value];
  if (!$('#cal').hidden && $('#cal').dataset.pending) return { error: 'Valide tes dates avec la coche du calendrier.' };
  if (!date || !to) return { error: 'Indique tes dates de séjour.' };
  const nbDays = countDays(date, to);
  if (nbDays < 1) return { error: 'La date de fin est avant la date de début.' };
  if (nbDays > MAX_DAYS) return { error: `Le séjour est limité à ${MAX_DAYS} jours.` };
  const flights = { land: hm($('#land').value), leave: hm($('#leave').value), transfer: +$('#transfer').value };
  if (nbDays === 1 && flights.land != null && flights.leave != null && flights.leave <= flights.land) return { error: 'Le décollage est avant l\'atterrissage.' };
  return { date, nbDays, ...flights, ...flightWindow(flights, spot) };
}
const hm = (v) => { if (!v) return null; const [h, m] = v.split(':').map(Number); return h * 60 + m; };

/** Paysage de fond : il donne sa matière au verre. Couleurs de jour et de nuit dans la feuille de style. */
const SCENE = `<svg class="scene" viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x2="0" y2="1"><stop class="sky1"/><stop class="sky2" offset=".55"/><stop class="sky3" offset="1"/></linearGradient><linearGradient id="sea" x2="0" y2="1"><stop class="sea1"/><stop class="sea2" offset="1"/></linearGradient></defs>
<path fill="url(#sky)" d="M0 0h400v270H0z"/><circle class="halo" cx="312" cy="112" r="72"/><circle class="orb" cx="312" cy="112" r="40"/>
<path class="hill1" d="M0 216c50-34 92-40 140-14s86-30 142-34 84 22 118 14v90H0z"/>
<path class="town" d="M196 262v-40h16v-22h20v-14a17 17 0 0 1 34 0v14h12v-58l10-20 10 20v58h20v18h24v-26h26v26h32v44z"/><path class="shade" d="M249 262v-93a17 17 0 0 1 17 17v14h12v62zM288 122l10 20v120h-10zM355 196h13v66h-13zM222 200h10v62h-10z"/><path class="roof" d="M192 222l12-13h12l6 13zM318 218l12-13h12l8 13zM337 196l18-15 18 15zM229 186a20 20 0 0 1 40 0z"/>
<path class="hill2" d="M0 236c46-22 96-20 138 4s92 20 150 14 80-6 112-2v24H0z"/>
<path fill="url(#sea)" d="M0 264h400v156H0z"/><path class="glint" fill="none" stroke-width="4" stroke-linecap="round" d="M286 280h52M298 294h34M276 308h44M304 322h24"/>
<path class="sail" d="M112 250v44H82zM117 260l20 34h-20z"/><path class="roof" d="M74 298h70l-12 12H86z"/></svg>`;

/* ---------- Durée conseillée ---------- */
const jours = (n) => `${String(n).replace('.', ',')} jour${n >= 2 ? 's' : ''}`;
const idealHtml = (name, ideal) => `<h3>Combien de jours à ${esc(name)} ?</h3><div class="ideal">${Object.entries(PACES).map(([k, P]) => `<div><b>${jours(ideal[k])}</b><span class="small">${P.label}</span></div>`).join('')}</div>
  <p class="small muted">Jours pleins conseillés pour voir l'essentiel des lieux majeurs. Une arrivée ou un départ en milieu de journée ne compte pas en entier.</p>`;

/** Compare le séjour choisi à la durée conseillée pour ce rythme. */
function idealVerdict(ideal, stay, pace) {
  const [has, want] = [fullDays(stay, pace), ideal[pace]];
  const facts = `Tu as environ ${jours(has)} plein${has >= 2 ? 's' : ''}, pour ${want} conseillé${want > 1 ? 's' : ''} à ce rythme.`;
  if (has >= want + 2) return `${facts} Tu auras de la marge : idéal pour flâner ou faire une excursion.`;
  if (has >= want - 0.5) return `${facts} C'est la bonne durée.`;
  const faster = Object.keys(PACES).slice(Object.keys(PACES).indexOf(pace) + 1).find((k) => fullDays(stay, k) >= ideal[k] - 0.5);
  return `${facts} C'est ${has >= want * 0.6 ? 'un peu court' : 'court'} : tu profiteras, mais sans tout voir.${faster ? ` Pour en voir plus, le rythme ${PACES[faster].label.toLowerCase()} conviendrait.` : ''}`;
}

/* ---------- Onglets : recherche et voyages ---------- */
const lastDay = (t) => (t.date ? isoPlus(t.date, t.nbDays - 1) : '');
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const tabs = (on) => `<nav class="tabs" aria-label="Navigation"><a href="#/" ${on === 'search' ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>Rechercher</a><a href="#/voyages" ${on === 'trips' ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="8" width="17" height="12" rx="2"/><path d="M9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M8.5 8v12M15.5 8v12"/></svg>Mes voyages</a></nav>`;

/** Onglet « Mes voyages » : à venir (le plus proche d'abord), puis passés. */
function tripsPage() {
  map?.remove(); map = null;
  const today = localToday();
  const past = (t) => t.date && lastDay(t) < today;
  const card = (t) => {
    const stops = t.days.flatMap((d) => d.stops);
    const cover = stops.filter((p) => p.img).sort((x, y) => y.links - x.links)[0];
    const when = t.date ? `Du ${dayDate(t.date, 0, { day: 'numeric', month: 'long' })} au ${dayDate(t.date, t.nbDays - 1, { day: 'numeric', month: 'long', year: 'numeric' })}` : `${t.nbDays} jours, sans date`;
    return `<li class="card"><a href="#/${esc(t.id)}">${cover ? `<img class="cover" src="${esc(cover.img)}" alt="" loading="lazy">` : SCENE}<div><h2>${esc(t.hotel.city)}</h2><p>${when}</p><p class="small muted">${stops.length} visite${stops.length > 1 ? 's' : ''}, rythme ${PACES[t.pace].label.toLowerCase()}</p></div></a>
      <div class="cardacts"><button class="btn" data-pdf="${esc(t.id)}" aria-label="PDF du voyage ${esc(t.hotel.city)}">PDF</button><button class="btn" data-share="${esc(t.id)}" aria-label="Partager le voyage ${esc(t.hotel.city)}">Partager</button><button class="link" data-del="${esc(t.id)}" aria-label="Supprimer le voyage ${esc(t.hotel.city)}">Supprimer</button></div></li>`;
  };
  const next = trips.filter((t) => !past(t)).sort((x, y) => (x.date || '9999').localeCompare(y.date || '9999'));
  const old = trips.filter(past).sort((x, y) => y.date.localeCompare(x.date));
  view.innerHTML = `<header class="title"><h1>Mes voyages</h1></header><div class="wrap tabbed">
    ${next.length ? `<ul class="cards">${next.map(card).join('')}</ul>` : `<div class="empty"><h2>${old.length ? 'Aucun voyage à venir' : 'Aucun voyage pour l\'instant'}</h2><p class="muted">Tes programmes seront enregistrés ici automatiquement.</p><a class="btn main" href="#/">Préparer un voyage</a></div>`}
    ${old.length ? `<details><summary>Voyages passés (${old.length})</summary><ul class="cards">${old.map(card).join('')}</ul></details>` : ''}
    <button class="btn wide" id="keep">Sauvegarder ou importer</button></div>${tabs('trips')}`;
  $('#keep').onclick = keepSheet;
  $$('[data-share]').forEach((b) => { b.onclick = () => shareSheet(trips.find((t) => t.id === b.dataset.share)); });
  $$('[data-pdf]').forEach((b) => { b.onclick = () => pdfSheet(trips.find((t) => t.id === b.dataset.pdf)); });
  $$('[data-del]').forEach((b) => {
    b.onclick = () => {
      const before = trips;
      const again = () => { if (location.hash === '#/voyages') tripsPage(); };
      trips = trips.filter((t) => t.id !== b.dataset.del); save(); again();
      toast(before.find((t) => t.id === b.dataset.del)?.sync ? 'Supprimé de ce téléphone, toujours partagé avec les autres' : 'Voyage supprimé', () => { trips = before; save(); again(); });
    };
  });
}

const MAX_AWAY = 25000; // au-delà, le logement n'est plus dans la ville visitée

/** Champ de recherche d'adresse réutilisable : saisie, résultats, choix modifiable. */
const pickerHtml = (id, hint) => `<div id="${id}Box"><input type="search" id="${id}" placeholder="${esc(hint)}" autocomplete="off" enterkeyhint="search"><div class="results" id="${id}Res"></div></div><div id="${id}Ok" class="chosen" hidden></div>`;

function picker(id, { near = () => null, cities = false, onPick }) {
  const input = $(`#${id}`);
  const res = $(`#${id}Res`);
  const say = (m, bad) => { res.innerHTML = `<p class="small ${bad ? 'bad' : ''}">${m}</p>`; };
  let timer; let seq = 0;
  const choose = (r) => {
    $(`#${id}Box`).hidden = !!r;
    const ok = $(`#${id}Ok`);
    ok.hidden = !r;
    if (r) {
      ok.innerHTML = `<div><b>${esc(r.name)}</b><br><span class="small muted">${esc(r.detail)}</span></div><button type="button" class="link">Changer</button>`;
      $('button', ok).onclick = () => { choose(null); input.focus(); };
    }
    onPick(r);
  };
  const search = async () => {
    const q = input.value.trim();
    const n = ++seq;
    if (q.length < 3) { res.innerHTML = ''; return; }
    try {
      let list = await searchAddress(q, near());
      if (n !== seq || !input.isConnected) return;
      if (cities && list.some((r) => r.area)) list = list.filter((r) => r.area);
      list = list.filter((r, i) => list.findIndex((o) => o.name === r.name && o.detail === r.detail) === i);
      if (!list.length) { say(cities ? 'Aucune ville trouvée. Vérifie l\'orthographe.' : 'Aucune adresse trouvée. Essaie avec la rue et la ville.'); return; }
      res.innerHTML = list.map((r, i) => `<button type="button" data-i="${i}"><b>${esc(r.name)}</b><br><span class="small muted">${esc(r.detail)}</span></button>`).join('');
      $$('button', res).forEach((b) => { b.onclick = () => choose(list[b.dataset.i]); });
    } catch { if (n === seq && input.isConnected) say('Recherche impossible. Vérifie ta connexion et réessaie.', true); }
  };
  input.oninput = () => {
    clearTimeout(timer);
    if (/airbnb\.|https?:/.test(input.value)) { seq++; say('Un lien ne contient pas l\'adresse. Copie plutôt la rue ou le quartier indiqué dans l\'annonce.'); return; }
    timer = setTimeout(search, 450);
  };
  input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timer); search(); } };
}

function home() {
  map?.remove(); map = null;
  let city = null;
  let hotel = null;
  const radios = (name, set, def) => Object.entries(set).map(([k, o]) => `<label class="opt"><input type="radio" name="${name}" value="${k}" ${k === def ? 'checked' : ''}><b>${o.label}</b>${o.hint ? `<span class="small muted">${o.hint}</span>` : ''}</label>`).join('');
  view.innerHTML = `
  <header class="hero">${SCENE}<div><h1>Flâne</h1><p>Ton adresse, ton rythme. Le planning se fait tout seul.</p></div></header>
  <form class="wrap tabbed" id="form">
    <div class="step" id="s1"><div class="panel glass"><div class="field"><label for="city">Quelle ville ?</label>${pickerHtml('city', 'Séville, Londres…')}</div>
    <div class="field"><label for="addr">Ton logement (facultatif)</label>${pickerHtml('addr', 'Adresse ou quartier de ton Airbnb')}
      <p class="small muted">Pas encore réservé ? Laisse vide : tu pourras tester et comparer des adresses après.</p></div></div>
    <div class="panel"><div id="ideal" class="field" role="status" hidden></div>${stayFields()}</div></div>
    <div class="step" id="s2" hidden><div class="panel glass"><div class="chosen"><div id="recap"></div><button type="button" class="link" id="prev">Modifier</button></div>
    <fieldset class="field"><legend>À quel rythme ?</legend><div class="opts">${radios('pace', PACES, 'chill')}</div></fieldset><p class="note" id="paceTip" role="status" hidden></p></div>
    <div class="panel"><fieldset class="field"><legend>Quel genre de visites ?</legend><div class="opts">${radios('mix', MIXES, 'mix')}</div></fieldset>
    <fieldset class="field"><legend>Ce que tu préfères (facultatif)</legend><div class="chips">${Object.entries(LIKES).map(([k, l]) => `<label class="chip"><input type="checkbox" name="like" value="${k}">${l}</label>`).join('')}</div></fieldset>
    <details><summary>Plus de réglages</summary><div class="field"><label for="radius">Distance maximale</label><select id="radius"><option value="2500">Tout à pied (2,5 km)</option><option value="5000" selected>Toute la ville (s'adapte à sa taille)</option><option value="10000">Et les environs (tout jusqu'à 10 km)</option></select></div></details></div></div>
    <p id="err" class="bad" role="alert" hidden></p>
    <button class="btn main wide" id="go">Continuer</button>
    <button type="button" class="btn wide" id="prev2" hidden>Retour</button>
    <p class="small muted">Lieux : © contributeurs OpenStreetMap, Wikidata, Wikipédia. Tes voyages restent sur ton téléphone, sauf ceux que tu partages (chiffrés).</p>
  </form>${tabs('search')}`;
  const step = (n) => { $('#s1').hidden = n !== 1; $('#s2').hidden = n !== 2; $('#prev2').hidden = n !== 2; $('#go').textContent = n === 1 ? 'Continuer' : 'Créer mon planning'; scrollTo(0, 0); };
  $('#prev').onclick = $('#prev2').onclick = () => step(1);

  bindStay();
  const err = (m) => { $('#err').textContent = m; $('#err').hidden = !m; };
  // Conseil de durée : calculé en arrière-plan dès que la ville est connue, sans jamais bloquer la suite.
  let ideal = null; let stayed = null; let asked = 0;
  const tip = () => {
    const el = $('#paceTip');
    el.hidden = !ideal || !stayed;
    if (!el.hidden) el.textContent = idealVerdict(ideal, stayed, new FormData($('#form')).get('pace'));
  };
  const advise = async () => {
    const spot = city || hotel;
    const n = ++asked;
    const el = $('#ideal');
    ideal = null; tip();
    el.hidden = !spot;
    if (!spot) return;
    el.innerHTML = '<p class="small muted">Calcul du nombre de jours conseillé…</p>';
    let found = null;
    try { found = idealDays(spot, await fetchKnown(spot)); } catch { /* conseil facultatif */ }
    if (n !== asked || !el.isConnected) return;
    ideal = found;
    el.hidden = !ideal;
    if (ideal) el.innerHTML = idealHtml(city?.name || hotel.city, ideal);
    tip();
  };
  picker('city', { cities: true, onPick: (r) => { city = r; err(''); advise(); } });
  picker('addr', { near: () => city, onPick: (r) => { hotel = r; err(''); if (!city) advise(); } });
  $$('[name=pace]').forEach((r) => { r.addEventListener('change', tip); });
  $('#form').onsubmit = async (e) => {
    e.preventDefault();
    if (!city && !hotel) { err('Choisis une ville ou une adresse dans la liste proposée.'); $('#city').focus(); return; }
    if ($('#city').value.trim() && !city) { err('Touche ta ville dans la liste proposée.'); $('#city').focus(); return; }
    if ($('#addr').value.trim() && !hotel) { err('Touche ton adresse dans la liste, ou vide ce champ.'); $('#addr').focus(); return; }
    if (city && hotel && meters(city, hotel) > MAX_AWAY) { err(`Ce logement est à ${km(meters(city, hotel))} de ${city.name}. Vérifie l'adresse ou la ville.`); return; }
    const stay = readStay(city || hotel);
    if (stay.error) { err(stay.error); return; }
    err('');
    if ($('#s2').hidden) {
      $('#recap').innerHTML = `<b>${esc(city?.name || hotel.city)}</b><br><span class="small muted">Du ${dayDate(stay.date, 0, { day: 'numeric', month: 'long' })} au ${dayDate(stay.date, stay.nbDays - 1, { day: 'numeric', month: 'long' })}</span>`;
      stayed = stay;
      tip();
      step(2);
      return;
    }
    const f = new FormData(e.target);
    const trip = {
      id: Date.now().toString(36), city: city && { ...city, area: true }, tested: hotel && !hotel.area ? [hotel] : [],
      hotel: hotel ? { ...hotel, city: city?.name || hotel.city, cc: city?.cc || hotel.cc } : { ...city, city: city.name, area: true }, ...stay, pace: f.get('pace'), mix: f.get('mix'), likes: f.getAll('like'),
      radius: +$('#radius').value, banned: [], days: [],
    };
    await create(trip);
  };
}

let making = 0;
async function create(trip) {
  const run = ++making;
  view.innerHTML = `<div class="loading" role="status">${SCENE}<div class="bubble"></div><div class="glass"><h2 id="step"></h2><p>Jusqu'à une minute dans une très grande ville.</p><button class="btn" id="cancel">Annuler</button></div></div>`;
  $('#cancel').onclick = () => { making++; home(); };
  try {
    const { places, rated, osm, guided } = await fetchPlaces(trip.city || trip.hotel, trip.radius, (s) => { if ($('#step')) $('#step').textContent = s; }, trip.hotel, trip.date);
    if (run !== making) return; // annulé ou quitté entre-temps
    if (places.length < 3) throw new Error('vide');
    const done = planTrip({ ...trip, guided: guided ? COVERED : UNCOVERED, readOn: localToday(), checked: true, pool: places, poolCenter: { lat: (trip.city || trip.hotel).lat, lon: (trip.city || trip.hotel).lon } });
    trips = [done, ...trips];
    save();
    navigator.storage?.persist?.().catch(() => {}); // demande au téléphone de ne pas effacer les voyages
    location.hash = `#/${done.id}`;
    if (!osm) toast('Service de cartes saturé : lieux sans horaires cette fois. Recrée le voyage plus tard pour les avoir.');
    else if (!rated) toast('Notoriété des lieux indisponible : le tri est moins fin que d\'habitude.');
  } catch (e) {
    if (run !== making) return;
    const empty = e.message === 'vide';
    view.innerHTML = `<div class="loading">${SCENE}<div class="glass"><h2>${empty ? 'Presque rien à visiter dans ce périmètre' : 'Le service de cartes ne répond pas'}</h2><p>${empty ? 'Élargis la distance maximale dans les réglages.' : 'Il est gratuit et parfois saturé. Réessaie dans un instant.'}</p>${empty ? '' : '<button class="btn main" id="retry">Réessayer</button>'}<button class="btn" id="back">Retour</button></div></div>`;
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
  save(); render(); soon(next.id);
  const undone = old.find((t) => t.id === next.id);
  if (msg) toast(msg, () => { trips = trips.map((t) => (t.id === next.id ? undoEdit(undone, next, t) : t)); save(); soon(next.id); if (!current) return; current.day = Math.min(current.day, trip().nbDays - 1); render(); });
}
const withDay = (t, i, stops, more = {}) => ({ ...t, days: t.days.map((d, k) => (k === i ? { ...d, stops, ...more } : d)) });
/** Intervertit les visites k et k + 1 ; cet ordre n'est ensuite plus modifié automatiquement. */
const swapStops = (t, i, k) => { const s = [...t.days[i].stops]; [s[k], s[k + 1]] = [s[k + 1], s[k]]; return withDay(t, i, s, { manual: true }); };
const insert = (t, i, p) => { const d = t.days[i]; return withDay(t, i, insertStop(t.hotel, d, { ...p, pinned: true }, weekdayOf(t.date, i), d.pace)); };

/* ---------- Excursions ---------- */
const farState = {}; // par voyage : 'loading' | 'failed'
/** Cherche une seule fois les incontournables autour de la ville, y compris pour les voyages créés avant cette fonction. */
async function loadFar(id, retry = false) {
  const t = trips.find((x) => x.id === id);
  if (!t || t.far || farState[id] === 'loading' || (farState[id] === 'failed' && !retry)) return;
  farState[id] = 'loading';
  try {
    const far = await fetchFar(t.city || t.poolCenter || t.hotel, t.radius || 5000);
    trips = trips.map((x) => (x.id === id ? { ...x, far } : x));
    save();
    farState[id] = '';
  } catch { farState[id] = 'failed'; }
  if (current?.id !== id) return;
  render();
  if (sheet.open && $('#farList')) farSheet();
}

function farSheet() {
  const t = trip();
  const rows = excursions(t);
  const body = !t.far ? (farState[t.id] === 'failed' ? '<p class="note">Le service ne répond pas.</p><button class="btn" id="again">Réessayer</button>' : '<p class="note">Recherche en cours…</p>')
    : rows.length ? list(rows.map((p) => { const l = travel(t.hotel, p); return { p, note: `À ${Math.round(meters(t.hotel, p) / 1000)} km, environ ${dur(Math.round(l.min / 5) * 5)} de trajet aller. ${dur(visitMinutes(p, t.pace))} sur place` }; }), 'Voir')
      : '<p class="note">Rien de très connu à moins de 45 km.</p>';
  open('Excursions', `<p class="muted small">Les lieux connus à moins de 45 km. Trajets estimés : vérifie-les sur Google Maps.</p><div id="farList">${body}</div>`);
  if ($('#again')) $('#again').onclick = () => { loadFar(t.id, true); farSheet(); };
  $$('[data-n]', sheet).forEach((b) => { b.onclick = () => farPlace(rows[+b.dataset.n], farSheet); });
}

/** Fiche d'un lieu éloigné, avec le choix du jour. Une vraie excursion remplace le programme de ce jour. */
function farPlace(p, back) {
  const t = trip();
  const whole = isExcursion(p, t.hotel);
  const best = whole ? excursionDay(t, p) : current.day;
  open(p.name, `${about(p, null)}
    <p class="note">${whole ? 'Compte la journée : elle remplacera les visites prévues ce jour-là. ' : ''}Billet souvent à réserver à l'avance, et horaires à vérifier.</p>
    <div class="field"><label for="farDay">Quel jour ?</label><select id="farDay">${t.days.map((d, k) => `<option value="${k}" ${k === best ? 'selected' : ''} ${whole && hasTicket(d) ? 'disabled' : ''}>${esc(dayName(t, k))}${whole && k === best ? ' (conseillé)' : ''}${hasTicket(d) ? ' : billet réservé' : d.stops.some((s) => s.far) ? ' : déjà une excursion' : ''}</option>`).join('')}</select></div>
    ${whole ? '<p class="small muted" id="farOut"></p>' : ''}<button class="btn main wide" id="farGo">Ajouter à mon programme</button>`, back);
  if (whole && t.days.every(hasTicket)) { $('#farGo').disabled = true; $('#farOut').textContent = 'Chaque jour a déjà un billet réservé.'; return; }
  const day = () => +$('#farDay').value;
  const show = () => {
    if (!whole) return;
    const next = putExcursion(t, day(), p).days[day()];
    const s = schedule(next, t.hotel, next.pace, weekdayOf(t.date, day()));
    const out = t.days[day()].stops.map((x) => x.name);
    $('#farOut').textContent = `Départ ${clock(next.start)}, retour vers ${clock(s.end)}.${s.over > 60 ? ' Trop juste ce jour-là : choisis-en un autre si possible.' : ''}${out.length ? ` Remplace : ${out.join(', ')}.` : ''}`;
  };
  $('#farDay').onchange = show;
  show();
  $('#farGo').onclick = () => {
    const d = day();
    const clean = { ...t, banned: t.banned.filter((id) => id !== p.id) };
    sheet.close();
    current.day = d;
    update(whole ? putExcursion(clean, d, p) : insert(clean, d, p), `${p.name} ajouté`);
  };
}

/* ---------- Où manger ---------- */
const foodState = {}; // par voyage : 'loading' | 'failed'
const dayBreaks = (t, i) => breaks(schedule(t.days[i], t.hotel, t.days[i].pace, weekdayOf(t.date, i)), t.hotel);

/** Cherche en arrière-plan les adresses manquantes pour toutes les pauses du séjour, puis les garde hors ligne. */
async function loadFood(id, retry = false) {
  const t = trips.find((x) => x.id === id);
  if (!t || foodState[id] === 'loading' || (foodState[id] === 'failed' && !retry)) return;
  const spots = [...new Map(t.days.flatMap((_, i) => Object.entries(dayBreaks(t, i)).map(([type, s]) => [s.key, { ...s, type }]))).values()].filter((s) => !t.food?.[s.key]);
  if (!spots.length) return;
  foodState[id] = 'loading';
  try {
    const found = await fetchFood(spots);
    const near = (s) => found.filter((p) => meters(p, s) < 500 && (s.type === 'lunch' ? p.food : p.kind !== 'restaurant'))
      .sort((a, b) => (s.type === 'snack' ? b.terrace - a.terrace : 0) || b.filled - a.filled || meters(a, s) - meters(b, s)).slice(0, 40);
    const food = Object.fromEntries(spots.map((s) => [s.key, near(s)]));
    trips = trips.map((x) => (x.id === id ? { ...x, food: { ...x.food, ...food } } : x));
    save();
    foodState[id] = '';
  } catch { foodState[id] = 'failed'; }
  if (current?.id === id) render();
}

/** Adresses triées pour une pause ; null si elles ne sont pas encore connues. */
function foodFor(t, i, spot, type, limit) {
  const list = t.food?.[spot.key];
  if (!list) return null;
  const stops = t.days[i].stops;
  return rankFood(list, type, spot, { country: t.hotel.cc, weekday: weekdayOf(t.date, i), sights: [...t.pool, ...stops].filter((p) => p.links >= 30 && !/park|bridge/.test(p.cat)), limit });
}
const pickOf = (day, spot, type) => (day.eat?.[type]?.key === spot.key ? day.eat[type].p : null);
const foodSearch = (spot, type) => `https://www.google.com/maps/search/${encodeURIComponent(type === 'lunch' ? 'restaurant' : 'café terrasse')}/@${spot.lat},${spot.lon},17z`;
const BREAK = { lunch: 'Pause déjeuner', snack: 'Pause gourmande' };

function breakRow(t, i, x, spot) {
  const pick = pickOf(t.days[i], spot, x.type);
  const ideas = pick ? null : foodFor(t, i, spot, x.type, 3);
  const body = pick ? `<b>${esc(pick.name)}</b><br><span class="small muted">${esc(foodLabel(pick))}</span>`
    : ideas?.length ? `<span class="small">${ideas.map((p) => esc(p.name)).join(', ')}</span>`
      : `<span class="small muted">${ideas ? 'Aucune adresse repérée tout près' : foodState[t.id] === 'failed' ? 'Adresses indisponibles pour le moment' : 'Recherche d\'adresses…'}</span>`;
  return `<li class="fixed eat"><span class="t">${clock(x.at)}</span><button data-eat="${x.type}"><span><b>${clock(x.at)}</b> · ${BREAK[x.type]}, ${dur(x.dur)}<br>${body}</span><span class="link">${pick ? 'Voir' : 'Idées'}</span></button></li>`;
}

function eatSheet(type) {
  const t = trip(); const i = current.day; const day = t.days[i];
  const spot = dayBreaks(t, i)[type];
  if (!spot) return;
  const rows = foodFor(t, i, spot, type, 10);
  const pick = pickOf(day, spot, type);
  const setPick = (p) => ({ ...t, days: t.days.map((d, k) => (k === i ? { ...d, eat: { ...d.eat, [type]: p && { key: spot.key, p } } } : d)) });
  open(BREAK[type], `<p class="muted small">Vers ${clock(spot.at)}, à quelques minutes de ta visite. ${rows?.length ? 'Triés par cuisine locale, terrasse, distance et calme. Les notes et les prix sont sur Google Maps.' : ''}</p>
    ${rows === null ? `<p class="note">${foodState[t.id] === 'failed' ? 'Le service de cartes ne répond pas.' : 'Recherche en cours…'}</p><button class="btn" id="again">Réessayer</button>` : rows.length ? '' : '<p class="note">Aucune adresse repérée tout près.</p>'}
    <div>${(rows ?? []).map((p, n) => `<div class="place"><h3>${esc(p.name)}</h3><p class="small muted">${esc(foodLabel(p))}. ${km(p.m)} à pied.</p><div class="grid2"><button class="btn ${pick?.id === p.id ? 'main' : ''}" data-n="${n}">${pick?.id === p.id ? 'Choisi' : 'Choisir'}</button><a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${t.hotel.city}`)}" target="_blank" rel="noopener">Avis et prix</a></div></div>`).join('')}</div>
    ${pick ? '<button class="btn wide" id="unpick">Annuler mon choix</button>' : ''}<a class="btn wide" href="${foodSearch(spot, type)}" target="_blank" rel="noopener">Chercher autour sur Google Maps</a>`);
  if ($('#again')) $('#again').onclick = () => { sheet.close(); loadFood(t.id, true); render(); };
  if ($('#unpick')) $('#unpick').onclick = () => { sheet.close(); update(setPick(null)); };
  $$('[data-n]', sheet).forEach((b) => { b.onclick = () => { const p = rows[+b.dataset.n]; sheet.close(); update(setPick(p), `${p.name} ajouté au programme`); }; });
}

function render() {
  const t = trip();
  const i = current.day;
  const day = t.days[i];
  const plan = schedule(day, t.hotel, day.pace, weekdayOf(t.date, i));
  const scroll = scrollY;
  const spots = breaks(plan, t.hotel);
  const score = t.hotel.area ? null : rateLodging(t.hotel, t.pool, t.city || t.poolCenter);
  const daysLeft = $('.days')?.scrollLeft || 0;
  if (!$('#map')) {
    map?.remove();
    view.innerHTML = '<header class="top"><a class="back" href="#/voyages"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Voyages</a><h1></h1><button class="link" id="redo">Refaire</button></header><div id="map"></div><nav class="days" aria-label="Jours"></nav><div class="trippage"></div>' + tabs('');
    map = L.map('map', { zoomControl: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    map.attributionControl.setPrefix(false);
    map.pins = L.layerGroup().addTo(map);
    $('#redo').onclick = redoSheet;
  }
  $('.top h1').innerHTML = `<span>${esc(t.hotel.city)}</span>`;
  $('.days').innerHTML = t.days.map((_, k) => `<button class="chip" aria-pressed="${k === i}" data-d="${k}">${t.date ? dayDate(t.date, k, { weekday: 'short', day: 'numeric' }) : `Jour ${k + 1}`}</button>`).join('');
  $('.days').scrollLeft = daysLeft;
  const cast = t.date && t.weather?.days;
  const today = localToday();
  if (cast) $$('.days button').forEach((b, k) => { const w = cast[isoPlus(t.date, k)]; if (w && isoPlus(t.date, k) >= today) b.insertAdjacentHTML('afterbegin', skyIcon(w)); });
  $$('.days button').forEach((b) => { b.onclick = () => { current.day = +b.dataset.d; render(); }; });

  const pts = day.stops;
  const landing = i === 0 && t.land != null;
  const leaving = i === t.nbDays - 1 && t.leave != null;
  const flightDay = landing || leaving;
  const away = pts.find((p) => p.far);
  const missed = leaving && pts.length ? plan.end - t.lastEnd : 0; // retard sur le départ pour l'aéroport
  const ideas = t.days.some((d) => d.stops.some((p) => p.far)) ? [] : excursions(t).filter((p) => isExcursion(p, t.hotel)).slice(0, 3);
  const route = away ? `https://www.google.com/maps/dir/?api=1&origin=${t.hotel.lat},${t.hotel.lon}&destination=${away.lat},${away.lon}&travelmode=transit` : pts.length ? `https://www.google.com/maps/dir/?api=1&origin=${t.hotel.lat},${t.hotel.lon}&destination=${t.hotel.lat},${t.hotel.lon}&travelmode=walking&waypoints=${encodeURIComponent(pts.map((p) => `${p.lat},${p.lon}`).join('|'))}` : '';
  const dry = cast ? dryDay(t, i, cast, today) : -1;
  const { todo, done } = ticketList(t);
  const close = closeBy(t, i);
  const rest = leftOut(t);
  const early = todo.filter((r) => r.need === 'early').length;
  const unknown = plan.items.filter((x) => x.type === 'stop' && !x.known && x.p.cat !== 'custom' && !['viewpoint', 'square', 'street', 'beach', 'monument', 'avenue', 'mount', 'hood', 'bridge'].includes(x.p.cat)).length;
  $('.trippage').innerHTML = `<div class="dayhead"><h2>${t.date ? esc(dayDate(t.date, i, { weekday: 'long', day: 'numeric', month: 'long' })) : `Jour ${i + 1}`}</h2>
      <p class="muted">${pts.length ? `${pts.length} visite${pts.length > 1 ? 's' : ''}, ${dur(plan.onSite)} sur place, ${km(plan.walked)} à pied, retour vers ${clock(plan.end)}` : flightDay ? 'Pas de visite prévue : pas assez de temps avec ton vol.' : 'Journée libre'}</p>
      ${t.sync ? `<p class="small muted" id="syncTxt">${syncText(t.id)}</p>` : ''}${cast ? weatherRow(t, i, cast, today) : ''}${dry >= 0 ? `<div class="note swapday"><p><b>Pluie prévue, et des visites en plein air.</b> ${esc(dayName(t, dry).replace(/^./, (c) => c.toUpperCase()))} s'annonce sec, avec plus de visites à l'abri.</p><button class="btn" id="dry">Échanger ces deux journées</button></div>` : ''}
      <div class="seg" role="group" aria-label="Rythme de la journée">${Object.entries(PACES).map(([k, p]) => `<button data-pace="${k}" aria-pressed="${k === day.pace}">${p.label}</button>`).join('')}</div>
      ${missed > 0 ? `<p class="note bad" id="missed">Trop juste pour ton vol : ce programme se termine ${dur(missed)} après l'heure de départ pour l'aéroport.</p>${away ? '' : '<button class="btn" id="fit">Alléger la journée</button>'}` : away ? `<p class="note">Journée d'excursion. Réserve ton billet et vérifie le trajet avant de partir.${plan.over > 15 ? ` Retour tardif, vers ${clock(plan.end)}.` : ''}</p>` : plan.over > 15 && pts.length ? `<p class="note">Journée chargée : elle dépasse de ${dur(plan.over)} le rythme ${PACES[day.pace].label.toLowerCase()}. </p><button class="btn" id="fit">Alléger la journée</button>` : ''}
      <div class="tiles"><button class="tile" id="spare"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg>Temps libre</button><button class="tile" id="stayBtn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4L3 11l7 3 3 7z"/><path d="M10 14l5-5"/></svg>Dates et vols</button><button class="tile" id="lodge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v8.5h-5.5V14h-5v5.5H4z"/></svg>${t.hotel.area ? 'Où loger ?' : `Logement${score ? ` ${score.note}/10` : ''}`}</button></div>
      ${todo.length || done.length ? `<button class="note far" id="tickets"><span><b>Billets et réservations</b><br><span class="small">${[early && `${early} à réserver tôt`, todo.length - early && `${todo.length - early} à prévoir`, done.length && `${done.length} réservé${done.length > 1 ? 's' : ''}`].filter(Boolean).join(', ')}</span></span><span class="link">Voir</span></button>` : ''}
      ${t.days.some((d) => d.stops.length) ? budgetCard(t) : ''}
      ${!(t.guided >= UNCOVERED) && !t.light && !t.days.every((d) => !d.stops.length) ? `<div class="note swapday"><p><b>L'app choisit mieux les visites.</b> Horaires mieux lus, jours de fermeture, visites d'un même billet regroupées, grandes visites plus tôt. Tes ajouts et tes billets sont gardés, pas les autres heures fixées.</p><button class="btn" id="better" ${improving ? 'disabled' : ''}>${improving ? 'Analyse de la ville en cours…' : 'Améliorer mon programme'}</button></div>` : ''}
      ${rest.length ? `<button class="note far" id="cata"><span><b>À voir, hors programme</b><br><span class="small">${rest.length} lieux repérés, dont ${rest.slice(0, 3).map((p) => esc(p.name)).join(', ')}</span></span><span class="link">Voir</span></button>` : ''}
      ${ideas.length ? `<button class="note far" id="farCard"><span><b>À voir autour de ${esc(t.hotel.city)}</b><br><span class="small">${ideas.map((p) => esc(p.name)).join(', ')}</span></span><span class="link">Voir</span></button>` : ''}</div>
    <ol class="line">${landing ? `<li class="fixed"><span class="t">${clock(t.land)}</span><span>Atterrissage, au ${t.hotel.area ? 'centre-ville' : 'logement'} vers ${clock(t.firstStart)}</span></li>` : ''}${pts.length ? `<li class="fixed"><span class="t">${clock(plan.start)}</span><span>Départ ${t.hotel.area ? 'du centre-ville' : 'de ton logement'}</span></li>` : ''}${plan.items.map((x) => (x.type !== 'stop'
    ? breakRow(t, i, x, spots[x.type])
    : `<li><div class="leg">${legText(x.leg)}${x.free >= 10 ? `, puis ${dur(x.free)} de libre` : ''}${x.i ? `<button class="swap" data-x="${x.i - 1}" aria-label="Intervertir ${esc(pts[x.i - 1].name)} et ${esc(x.p.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4"/></svg>Intervertir</button>` : ''}</div><button class="stop" data-s="${x.i}"><span><span class="t">${clock(x.at)}${x.p.booked ? ' <span class="set">Billet réservé</span>' : x.p.at != null && !x.late ? ' <span class="set">Heure fixée</span>' : ''}</span><h3>${esc(x.p.name)}</h3>${what(x.p)}<span class="small"><b>${dur(x.feast ? x.until - x.at : x.dur)} sur place</b>, jusqu'à ${clock(x.until)}${x.feast ? '. Déjeune sur le marché' : x.lunchIn ? ', déjeuner compris' : ''}</span>${x.late ? `<br><span class="bad small">Impossible d'y être à ${clock(x.p.at)}</span>` : ''}${x.warn ? `<br><span class="bad small">${x.warn}</span>` : ''}${ticketNote(t, i, x)}</span>${thumb(x.p)}</button></li>`)).join('')}
    ${pts.length ? `<li><div class="leg">${legText(plan.back)}</div><div class="fixed"><span class="t">${clock(plan.end)}</span><span>Retour ${t.hotel.area ? 'au centre-ville' : 'au logement'}</span></div></li>` : ''}${leaving ? `<li class="fixed"><span class="t">${clock((t.lastEnd + 1440) % 1440)}</span><span>Départ pour l'aéroport${t.lastEnd < 0 ? ' (la veille)' : ''}, ${dur(t.transfer ?? 45)} de trajet</span></li><li class="fixed"><span class="t">${clock((t.leave - airportLead(t.hotel) + 1440) % 1440)}</span><span>Arrivée à l'aéroport, ${dur(airportLead(t.hotel))} avant le vol</span></li><li class="fixed"><span class="t">${clock(t.leave)}</span><span>Décollage</span></li>` : ''}</ol>
    ${close.length ? `<section class="close"><h3>À deux pas de ton parcours</h3>${close.map((x, n) => `<div class="sug">${thumb(x.p)}<div><h3>${esc(x.p.name)}</h3><p class="small">À ${x.min} min à pied de ${esc(x.from.name)}</p><p class="small muted">${x.day >= 0 ? `Prévue ${t.date ? dayName(t, x.day) : `le jour ${x.day + 1}`}. La faire ici t'évite environ ${x.saves} min de trajet.` : `${dur(visitMinutes(x.p, day.pace))} sur place.`} Retour vers ${clock(x.end)}.</p></div><button class="btn" data-near="${n}" aria-label="Ajouter ${esc(x.p.name)} à cette journée">Ajouter</button></div>`).join('')}</section>` : ''}
    ${unknown ? `<p class="small muted" style="margin-top:12px">Horaires inconnus pour ${unknown} lieu${unknown > 1 ? 'x' : ''} : vérifie avant d'y aller.</p>` : ''}
    <div class="actions"><button class="btn wide" id="add">Ajouter une visite</button><button class="btn wide" id="far">Excursions autour de la ville</button>${pts.length > 1 && !pts.some((p) => p.at != null) ? '<button class="btn wide" id="opt">Optimiser l\'ordre des visites</button>' : ''}${route ? `<a class="btn wide" href="${esc(route)}" target="_blank" rel="noopener">Ouvrir l'itinéraire dans Google Maps</a>` : ''}<button class="btn wide" id="pdf">Enregistrer le programme en PDF</button><button class="btn wide" id="shareTrip">Partager ce voyage</button></div>
    ${cast ? '<p class="small muted">Météo : <a class="link" href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a></p>' : ''}`;
  $$('[data-pace]').forEach((b) => { b.onclick = () => { if (b.dataset.pace !== day.pace) update(repaceDay(t, i, b.dataset.pace), `Journée en rythme ${PACES[b.dataset.pace].label.toLowerCase()}`); }; });
  $$('[data-eat]').forEach((b) => { b.onclick = () => eatSheet(b.dataset.eat); });
  $$('[data-x]').forEach((b) => { b.onclick = () => update(swapStops(t, i, +b.dataset.x), 'Visites interverties'); });
  $$('[data-near]').forEach((b) => { b.onclick = () => {
    const { p, day: from } = close[+b.dataset.near];
    update(insert(from < 0 ? t : withDay(t, from, t.days[from].stops.filter((q) => q.id !== p.id)), i, p), from < 0 ? `${p.name} ajouté` : `${p.name} avancé, ${dayName(t, from)} est plus léger`);
  }; });
  $$('[data-s]').forEach((b) => { b.onclick = () => stopSheet(+b.dataset.s); });
  $('#lodge').onclick = () => lodgeSheet();
  $('#stayBtn').onclick = staySheet;
  $('#spare').onclick = () => spareSheet();
  $('#pdf').onclick = () => pdfSheet(trip());
  if ($('#fit')) $('#fit').onclick = () => update(repaceDay(t, i, day.pace), 'Journée allégée');
  $('#add').onclick = () => addSheet();
  $('#far').onclick = farSheet;
  $('#shareTrip').onclick = () => shareSheet(trip());
  if ($('#tickets')) $('#tickets').onclick = ticketsSheet;
  if ($('#budget')) $('#budget').onclick = budgetSheet;
  if ($('#dry')) $('#dry').onclick = () => update(swapDays(t, i, dry), 'Journées échangées');
  if ($('#farCard')) $('#farCard').onclick = farSheet;
  if ($('#better')) $('#better').onclick = () => improve(trip());
  if ($('#cata')) $('#cata').onclick = () => cataSheet();
  if ($('#opt')) $('#opt').onclick = () => update(withDay(t, i, orderStops(t.hotel, pts, weekdayOf(t.date, i), { ...day, manual: false }, day.pace), { manual: false }), 'Ordre optimisé');

  map.pins.clearLayers();
  const pin = (p, cls, txt) => L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', html: `<div class="pin ${cls}">${txt}</div>`, iconSize: [34, 34] }), title: p.name, alt: p.name }).addTo(map.pins);
  pin(t.hotel, 'h', '⌂');
  pts.forEach((p, k) => pin(p, p.gem ? 'g' : '', k + 1).on('click', () => stopSheet(k)));
  const line = [t.hotel, ...pts, t.hotel].map((p) => [p.lat, p.lon]);
  L.polyline(line, { color: '#0b4f57', weight: 3, dashArray: '2 8' }).addTo(map.pins);
  map.fitBounds(L.latLngBounds(line), { animate: false, maxZoom: 16, paddingTopLeft: [36, 90], paddingBottomRight: [36, 140] });
  scrollTo(0, scroll);
  loadFood(t.id);
  loadFar(t.id);
  loadWeather(t.id);
  loadPool(t.id);
  loadAddresses(t.id);
  mend(t.id);
}

/* ---------- Adresses et fiches trompeuses ---------- */
const addrOf = (t, p) => (p.addr ? { text: p.addr, exact: true } : t.addr?.[p.id]);
const patch = (id, fn) => { trips = trips.map((x) => (x.id === id ? fn(x) : x)); save(); };
const addrText = (a) => (!a ? 'Recherche de l\'adresse…' : !a.text ? 'Adresse inconnue : ouvre « Y aller » pour voir le lieu sur la carte.' : `${a.exact ? '' : 'Près de : '}${a.text}`);
let addrBusy = false;
/** Adresses des visites du voyage affiché, une par seconde (règle du service), gardées ensuite hors ligne. */
async function loadAddresses(id) {
  if (addrBusy) return;
  addrBusy = true;
  try {
    for (;;) {
      const t = trips.find((x) => x.id === id);
      if (!t || current?.id !== id) break;
      const stops = [...t.days[current.day]?.stops ?? [], ...t.days.flatMap((d) => d.stops)]; // la journée affichée d'abord
      const p = stops.find((s) => s.cat !== 'custom' && !addrOf(t, s));
      if (!p) break;
      const { text, exact } = await fetchAddress(p);
      patch(id, (x) => ({ ...x, addr: { ...x.addr, [p.id]: { text, exact } } }));
      const el = $('#addr');
      if (el?.dataset.id === p.id) showAddress(el, { text, exact });
      await new Promise((ok) => { setTimeout(ok, 1100); });
    }
  } catch { /* hors ligne : nouvel essai au prochain affichage */ } finally { addrBusy = false; }
}
/** Lieu hors programme : son adresse n'est cherchée que si on ouvre sa fiche. */
async function oneAddress(p, el) {
  const { id } = current;
  if (trip().days.some((d) => d.stops.some((s) => s.id === p.id))) return; // déjà dans la file ci-dessus
  try {
    const { text, exact } = await fetchAddress(p);
    patch(id, (x) => ({ ...x, addr: { ...x.addr, [p.id]: { text, exact } } }));
    if (el.isConnected) showAddress(el, { text, exact });
  } catch { if (el.isConnected) showAddress(el, { text: '' }); }
}
function showAddress(el, a) {
  el.querySelector('span').textContent = addrText(a);
  const b = el.querySelector('button');
  b.hidden = !a?.text;
  b.onclick = async () => { try { await navigator.clipboard.writeText(a.text); b.textContent = 'Copiée'; } catch { b.hidden = true; } };
}

const mended = {};
/** Voyages créés avant la correction : une visite qui portait le nom de son architecte retrouve le sien. Une seule fois par voyage. */
async function mend(id) {
  const t = trips.find((x) => x.id === id);
  if (!t || t.checked || t.light || mended[id]) return;
  mended[id] = true;
  try {
    const all = [...new Map([...t.pool, ...t.days.flatMap((d) => d.stops)].map((p) => [p.id, p])).values()];
    const wrong = await fetchMistaken(all);
    const fixed = new Map();
    for (const p of wrong.filter((x) => t.days.some((d) => d.stops.some((s) => s.id === x.id)))) {
      const name = await fetchMapName(p);
      const a = name ? null : await fetchAddress(p);
      fixed.set(p.id, { id: `m${p.lat.toFixed(5)},${p.lon.toFixed(5)}`, name: name || `${CATS[p.cat].label}, ${a.text}`, desc: '', img: '', wiki: '', web: '', links: 0 });
      await new Promise((ok) => { setTimeout(ok, 1100); });
    }
    const bad = new Set(wrong.map((p) => p.id));
    patch(id, (x) => ({ ...x, checked: true, pool: x.pool.filter((p) => !bad.has(p.id)), days: x.days.map((d) => (d.stops.some((s) => fixed.has(s.id)) ? { ...d, stops: d.stops.map((s) => (fixed.has(s.id) ? { ...s, ...fixed.get(s.id) } : s)) } : d)) }));
    if (!fixed.size) return;
    soon(id);
    if (current?.id === id && !sheet.open) { render(); toast('Nom d\'une visite corrigé'); }
  } catch { mended[id] = false; /* nouvel essai plus tard */ }
}

/* ---------- Météo ---------- */
const CLOUD = '<path d="M7 18.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.1A3.5 3.5 0 0 1 17 18.5z"/>';
const HIGH = '<path d="M7 14.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1.1 3.5 3.5 0 0 1-.2 6.9z"/>';
const SKY = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
  part: `<path d="M12 5V3M6.3 6.3L5 5M17.7 6.3L19 5"/>${CLOUD}`, cloud: CLOUD,
  rain: `${HIGH}<path d="M8 18l-1 3M12.5 18l-1 3M17 18l-1 3"/>`, snow: `${HIGH}<path d="M8 19h.01M12 19h.01M16 19h.01M10 21.5h.01M14 21.5h.01"/>`, storm: `${HIGH}<path d="M13 15l-3 3.5h3.5L11 22"/>`,
};
const skyIcon = (w) => { const [icon, word] = sky(w.code); return `<svg class="sky" viewBox="0 0 24 24" role="img" aria-label="${word}">${SKY[icon]}</svg>`; };
function weatherRow(t, i, cast, today) {
  const date = isoPlus(t.date, i);
  const w = cast[date];
  if (!w || date < today) return '';
  return `<p class="weather">${skyIcon(w)}<span><b>${w.max}° / ${w.min}°</b> ${sky(w.code)[1]}${w.rain != null && w.rain >= 20 ? `, risque de pluie ${w.rain} %` : rainy(w) ? `, ${Math.round(w.mm)} mm de pluie` : ''}${countDays(today, date) > RELIABLE ? '<br><span class="small muted">Simple tendance à cette distance</span>' : ''}</span></p>`;
}
const skyState = {}; // par voyage : heure du dernier essai
/** Prévisions gardées avec le voyage, renouvelées au plus toutes les trois heures. Facultatif : en cas d'échec, rien ne s'affiche. */
async function loadWeather(id) {
  const t = trips.find((x) => x.id === id);
  if (!t || !forecastable(t, localToday()) || Date.now() - Math.max(t.weather?.at ?? 0, skyState[id] ?? 0) < 3 * 3600e3) return;
  skyState[id] = Date.now();
  try {
    const days = await fetchWeather(t.city || t.poolCenter || t.hotel);
    trips = trips.map((x) => (x.id === id ? { ...x, weather: { at: Date.now(), days } } : x));
    save();
    if (current?.id === id) render();
  } catch { skyState[id] = Date.now() - 2.9 * 3600e3; } // nouvel essai possible dans quelques minutes
}

/* ---------- Billets ---------- */
const NEED_TICKET = { early: 'À réserver tôt : souvent complet', likely: 'Réservation conseillée' };
const ISSUE = { date: 'Le billet n\'est pas pour ce jour', time: 'Impossible à l\'heure du billet' };
const siteOf = (t, p) => p.web || t.sites?.[p.id] || '';
const ticketLink = (t, p) => siteOf(t, p) || `https://www.google.com/search?q=${encodeURIComponent(`${p.name} ${t.hotel.city} billets site officiel`)}`;
const ticketDate = (p) => (p.booked.date ? dayDate(p.booked.date, 0, { weekday: 'long', day: 'numeric', month: 'long' }) : '');
function ticketNote(t, i, x) {
  const bad = ticketIssue(t, i, x.p, x.at);
  if (bad) return `<br><span class="bad small">${ISSUE[bad]}${bad === 'date' ? ` (${ticketDate(x.p)})` : ` (${clock(x.p.booked.at)})`}</span>`;
  const need = !x.p.booked && ticketNeed(x.p);
  return need ? `<br><span class="need small">${need === 'early' ? 'À réserver tôt' : 'Réservation conseillée'}</span>` : '';
}

/** Sites officiels manquants, cherchés une fois et gardés avec le voyage. */
async function loadSites(id, places) {
  const t = trips.find((x) => x.id === id);
  const ids = places.filter((p) => !p.web && t.sites?.[p.id] == null && /^Q\d+$/.test(p.id)).map((p) => p.id);
  if (!ids.length) return false;
  try {
    const found = await fetchSites(ids);
    trips = trips.map((x) => (x.id === id ? { ...x, sites: { ...x.sites, ...Object.fromEntries(ids.map((q) => [q, found[q] ?? ''])) } } : x));
    save();
    return true;
  } catch { return false; }
}

function ticketsSheet() {
  const t = trip();
  const { todo, done } = ticketList(t);
  const when = ({ i, k }) => { const d = t.days[i]; const x = schedule(d, t.hotel, d.pace, weekdayOf(t.date, i)).items.find((y) => y.i === k); return { x, txt: `${dayName(t, i)}, ${clock(x.at)}` }; };
  const row = (r) => {
    const { x, txt } = when(r);
    const bad = ticketIssue(t, r.i, r.p, x.at);
    return `<div class="place"><h3>${esc(r.p.name)}</h3><p class="small">${esc(txt)}${r.p.booked ? '' : `<br><span class="${r.need === 'early' ? 'need' : 'muted'}">${NEED_TICKET[r.need]}</span>`}${bad ? `<br><span class="bad">${ISSUE[bad]}</span>` : ''}</p>
      <div class="grid2"><a class="btn" data-site="${esc(r.p.id)}" href="${esc(ticketLink(t, r.p))}" target="_blank" rel="noopener">${siteOf(t, r.p) ? 'Site officiel' : 'Chercher le site'}</a><button class="btn ${r.p.booked ? '' : 'main'}" data-book="${esc(r.p.id)}">${r.p.booked ? 'Modifier' : 'J\'ai réservé'}</button></div></div>`;
  };
  open('Billets et réservations', `<p class="muted small">Une estimation d'après la notoriété et le type de lieu : aucune source libre ne dit où la réservation est obligatoire. Vérifie sur le site officiel.</p>
    ${todo.length ? `<div><h3>À réserver</h3>${todo.map(row).join('')}</div>` : '<p class="note">Rien d\'autre à réserver dans ton programme.</p>'}
    ${done.length ? `<div><h3>Déjà réservé</h3>${done.map(row).join('')}</div>` : ''}`);
  $$('[data-book]', sheet).forEach((b) => { b.onclick = () => bookSheet(b.dataset.book, ticketsSheet); });
  loadSites(t.id, [...todo, ...done].map((r) => r.p)).then((ok) => { // sans redessiner : la liste ne bouge pas sous le doigt
    const now = ok && trips.find((x) => x.id === t.id);
    if (now) $$('[data-site]', sheet).forEach((a) => { const p = [...todo, ...done].find((r) => r.p.id === a.dataset.site)?.p; if (p && siteOf(now, p)) { a.href = siteOf(now, p); a.textContent = 'Site officiel'; } });
  });
}

/** Un billet : son jour et, s'il y en a une, son heure. La journée se réorganise autour. */
function bookSheet(id, back) {
  const t = trip();
  const from = t.days.findIndex((d) => d.stops.some((s) => s.id === id));
  const p = t.days[from].stops.find((s) => s.id === id);
  const busy = (k) => k !== from && (t.days[k].stops.some((s) => s.far) || (p.far && hasTicket(t.days[k])));
  open(p.booked ? 'Modifier le billet' : 'Mon billet', `<p><b>${esc(p.name)}</b></p><form id="bf" class="opts" style="gap:16px">
    <div class="field"><label for="bDay">Jour du billet</label><select id="bDay">${t.days.map((_, k) => `<option value="${k}" ${k === from ? 'selected' : ''} ${busy(k) ? 'disabled' : ''}>${esc(dayName(t, k))}${busy(k) ? ' : déjà pris' : ''}</option>`).join('')}</select></div>
    <div class="field"><label for="bAt">Heure d'entrée (facultatif)</label><input type="time" id="bAt" value="${asTime(p.booked?.at ?? p.at)}"><p class="small muted">Laisse vide si ton billet n'a pas d'heure.</p></div>
    <p class="small muted" id="bTxt" role="status"></p><button class="btn main wide">Enregistrer</button></form>
    ${p.booked ? '<button class="btn wide" id="unbook">Je n\'ai plus ce billet</button>' : ''}`, back);
  const make = () => book(t, id, +$('#bDay').value, hm($('#bAt').value));
  const show = () => {
    const k = +$('#bDay').value;
    const next = make().days[k];
    const s = schedule(next, t.hotel, next.pace, weekdayOf(t.date, k));
    const x = s.items.find((y) => y.p?.id === id);
    const gone = t.days[k].stops.filter((q) => !next.stops.some((y) => y.id === q.id)).map((q) => q.name);
    const come = next.stops.filter((q) => q.id !== id && !t.days[k].stops.some((y) => y.id === q.id)).map((q) => q.name);
    const bad = ticketIssue(t, k, x.p, x.at) || (x.late ? 'time' : '');
    $('#bTxt').textContent = `Départ ${clock(s.start)}, arrivée ${clock(x.at)}, retour vers ${clock(s.end)}.${gone.length ? ` Retiré faute de temps : ${gone.join(', ')}.` : ''}${come.length ? ` Ajouté : ${come.join(', ')}.` : ''}${bad ? ' Attention : ce billet ne tient pas avec ton programme ou ton vol.' : ''}${x.warn ? ` ${x.warn} d'après nos horaires : vérifie ton billet.` : ''}`;
  };
  $('#bDay').onchange = show;
  $('#bAt').oninput = show;
  show();
  $('#bf').onsubmit = (e) => { e.preventDefault(); const k = +$('#bDay').value; const next = make(); sheet.close(); current.day = k; update(next, `Billet enregistré : ${p.name}`); };
  if ($('#unbook')) $('#unbook').onclick = () => { sheet.close(); update(unbook(t, id), 'Billet retiré, la visite reste au programme'); };
}

/* ---------- Partage et sauvegarde ---------- */
const syncState = {}; // par voyage : { busy, ok, bad }
const linkOf = (t) => `${location.origin}${location.pathname}#/suivre/${t.sync.s}`;
function syncText(id) {
  const s = syncState[id] ?? {};
  return `Voyage partagé, ${s.bad ? 'pas encore synchronisé : nouvel essai automatique' : s.ok ? `à jour à ${clock(new Date(s.ok).getHours() * 60 + new Date(s.ok).getMinutes())}` : 'synchronisation…'}`;
}
let soonTimer = {};
const soon = (id) => { if (!trips.find((t) => t.id === id)?.sync) return; clearTimeout(soonTimer[id]); soonTimer[id] = setTimeout(() => sync(id), 1200); };

/** Synchronise un voyage partagé. Une fiche ouverte n'est jamais modifiée sous le doigt : on reprend à sa fermeture. */
async function sync(id) {
  const st = (syncState[id] ??= {});
  if (st.busy) { st.again = true; return; }
  st.busy = true;
  try {
    const r = await syncTrip(() => trips.find((t) => t.id === id), (t) => { trips = trips.map((x) => (x.id === id ? t : x)); save(); }, () => !sheet.open);
    st.ok = Date.now(); st.bad = false;
    const t = trips.find((x) => x.id === id);
    if (r.s === 'stopped') {
      trips = trips.map((x) => { if (x.id !== id) return x; const { sync: off, ...rest } = x; return rest; });
      save();
      toast(`${t.hotel.city} : le partage a été arrêté. Tu gardes ta version.`);
    } else if (r.changed || r.days.length || r.all) {
      if (current?.id === id) current.day = Math.min(current.day, t.nbDays - 1);
      toast(r.all ? 'Vous avez changé le séjour en même temps : vérifie le programme.' : r.days.length ? `${r.days.map((d) => dayName(t, d)).join(', ')} : vous avez modifié ce jour en même temps, ta version est gardée.` : `${t.hotel.city} : programme mis à jour`);
    }
    if (r.s === 'stopped' || r.changed) { if (current?.id === id && !sheet.open) render(); }
  } catch { st.bad = true; }
  st.busy = false;
  const el = $('#syncTxt');
  if (el && current?.id === id) el.textContent = syncText(id);
  if (st.again) { st.again = false; soon(id); }
}
const syncAll = () => { if (document.visibilityState === 'visible') trips.filter((t) => t.sync && (!t.date || lastDay(t) >= localToday())).forEach((t) => sync(t.id)); };

/** Partage synchronisé : un seul lien, valable pour toute la suite. */
function shareSheet(t0) {
  const t = trips.find((x) => x.id === t0.id);
  const what = `Toute personne qui a le lien peut voir et modifier le voyage${t.hotel.area ? '' : ', adresse du logement comprise'} : envoie-le seulement à tes proches.`;
  if (!t.sync) {
    open('Partager ce voyage', `<p>Vous préparez le même voyage à plusieurs : chaque changement arrive sur tous les téléphones.</p><p class="note">${what}</p><p class="small muted">Le voyage est chiffré avant de quitter ton téléphone.</p>
      <p id="shErr" class="bad" role="alert" hidden></p><button class="btn main wide" id="shOn">Créer le lien</button><button class="btn wide" id="shOnce">Envoyer plutôt une copie, sans synchronisation</button>`);
    $('#shOnce').onclick = () => copySheet(t);
    $('#shOn').onclick = async () => {
      const b = $('#shOn');
      b.disabled = true; b.textContent = 'Création du lien…';
      const s = newSecret();
      const base = shared(t);
      try {
        const r = await ask('put', s, 0, base);
        if (r.s !== 'ok') throw new Error(r.s);
        trips = trips.map((x) => (x.id === t.id ? { ...x, sync: { s, rev: r.rev, base } } : x));
        save();
        syncState[t.id] = { ok: Date.now() };
        if (current?.id === t.id) render();
        if (sheet.open && b.isConnected) shareSheet(t);
      } catch { if (b.isConnected) { b.disabled = false; b.textContent = 'Réessayer'; $('#shErr').textContent = 'Le service de partage ne répond pas. Réessaie, ou envoie une copie.'; $('#shErr').hidden = false; } }
    };
    return;
  }
  open('Voyage partagé', `<p>${syncText(t.id)}.</p><p class="note">${what}</p>
    ${navigator.share ? '<button class="btn main wide" id="shGo">Envoyer le lien</button>' : ''}<button class="btn wide" id="shCopy">Copier le lien</button><button class="btn wide" id="shOff">Arrêter le partage</button>`);
  const link = linkOf(t);
  if ($('#shGo')) $('#shGo').onclick = async () => { try { await navigator.share({ title: `Voyage à ${t.hotel.city}`, url: link }); sheet.close(); } catch (e) { if (e.name !== 'AbortError') copy(link); } };
  $('#shCopy').onclick = () => copy(link);
  $('#shOff').onclick = () => {
    open('Arrêter le partage ?', '<p>Le lien ne marchera plus, pour personne. Chacun garde sa version actuelle, sans synchronisation.</p><p id="shErr" class="bad" role="alert" hidden></p><button class="btn main wide" id="shYes">Arrêter le partage</button>', () => shareSheet(t));
    $('#shYes').onclick = async () => {
      $('#shYes').disabled = true;
      try { await ask('stop', t.sync.s); } catch { if ($('#shYes')) { $('#shYes').disabled = false; $('#shErr').textContent = 'Le service ne répond pas : le partage est toujours actif.'; $('#shErr').hidden = false; } return; }
      trips = trips.map((x) => { if (x.id !== t.id) return x; const { sync: off, ...rest } = x; return rest; });
      save(); sheet.close();
      if (current?.id === t.id) render();
      toast('Partage arrêté');
    };
  };
}

/** Copie figée, contenue dans le lien lui-même. */
async function copySheet(t) {
  open('Envoyer une copie', '<p id="shState" role="status">Préparation du lien…</p>');
  let link;
  try { link = `${location.origin}${location.pathname}#/partage/${await encodeTrip(t)}`; } catch { if ($('#shState')) $('#shState').textContent = 'Impossible de préparer le lien.'; return; }
  if (!$('#shState')) return;
  open('Envoyer une copie', `<p>La personne ouvre le lien et retrouve ton programme, jour par jour. Elle reçoit une copie : vos modifications ne se mélangent pas.</p>
    <p class="note">Le lien contient ${t.hotel.area ? '' : 'l\'adresse de ton logement, '}tes dates et tes vols. Envoie-le seulement à tes proches.</p>
    ${navigator.share ? '<button class="btn main wide" id="shGo">Envoyer le lien</button>' : ''}<button class="btn wide" id="shCopy">Copier le lien</button>`);
  if ($('#shGo')) $('#shGo').onclick = async () => { try { await navigator.share({ title: `Voyage à ${t.hotel.city}`, url: link }); sheet.close(); } catch (e) { if (e.name !== 'AbortError') copy(link); } };
  $('#shCopy').onclick = () => copy(link);
}
async function copy(link) {
  try { await navigator.clipboard.writeText(link); sheet.close(); toast('Lien copié'); } catch {
    if (!$('#shRaw') && sheet.open) $('#sheetBody').insertAdjacentHTML('beforeend', `<div class="field"><label for="shRaw">Copie ce lien</label><input id="shRaw" readonly value="${esc(link)}"></div>`);
    $('#shRaw')?.select();
  }
}

/** Fichier de sauvegarde, et entrée de tout ce qui vient d'ailleurs : fichier ou lien collé. */
function keepSheet() {
  open('Sauvegarder ou importer', `<div class="field"><h3>Sauvegarder</h3><p class="small muted">Tes voyages n'existent que sur ce téléphone. Garde ce fichier dans iCloud ou envoie-le-toi : il permet de tout retrouver.</p>
    <button class="btn main wide" id="bkGo" ${trips.length ? '' : 'disabled'}>${trips.length > 1 ? `Enregistrer mes ${trips.length} voyages` : trips.length ? 'Enregistrer mon voyage' : 'Aucun voyage à sauvegarder'}</button></div>
    <div class="field"><h3>Importer</h3><label for="inLink">Lien reçu</label><input type="text" id="inLink" placeholder="Colle le lien ici" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn wide" id="inGo">Ouvrir le lien</button></div>
    <div class="pickfile"><input type="file" id="inFile" accept=".json,application/json"><label class="btn wide" for="inFile">Choisir un fichier de sauvegarde</label></div><p id="inErr" class="bad" role="alert" hidden></p>`);
  const err = (m) => { if ($('#inErr')) { $('#inErr').textContent = m; $('#inErr').hidden = false; } };
  $('#bkGo').onclick = async () => {
    const file = new File([backup(trips)], `flane-sauvegarde-${localToday()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); sheet.close(); return; } catch (e) { if (e.name === 'AbortError') return; } }
    download(file);
  };
  $('#inGo').onclick = () => {
    const secret = secretIn($('#inLink').value);
    const code = codeIn($('#inLink').value);
    if (!code && !secret) { err('Ce n\'est pas un lien Flâne complet. Copie-le en entier et réessaie.'); return; }
    sheet.close();
    location.hash = secret ? `#/suivre/${secret}` : `#/partage/${code}`;
  };
  $('#inFile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const found = readBackup(await file.text());
      const fresh = found.filter((t) => !trips.some((x) => x.id === t.id));
      const before = trips;
      trips = [...trips, ...fresh];
      if (!save()) { trips = before; return; }
      sheet.close();
      tripsPage();
      const same = found.length - fresh.length;
      toast(fresh.length ? `${fresh.length} voyage${fresh.length > 1 ? 's' : ''} importé${fresh.length > 1 ? 's' : ''}${same ? `, ${same} déjà présent${same > 1 ? 's' : ''}` : ''}` : found.length ? 'Ces voyages sont déjà sur ton téléphone' : 'Aucun voyage dans ce fichier');
    } catch { err('Ce fichier n\'est pas une sauvegarde Flâne lisible.'); }
  };
}
function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/** Voyage reçu par lien : on montre d'abord, rien n'est enregistré sans accord. */
async function received(code, secret = '') {
  map?.remove(); map = null;
  const hash = location.hash;
  const page = (html) => { view.innerHTML = `<header class="title"><h1>Voyage reçu</h1></header><div class="wrap tabbed">${html}</div>${tabs('')}`; };
  page('<p role="status">Ouverture du voyage…</p>');
  let t;
  const linked = secret && trips.find((x) => x.sync?.s === secret);
  if (linked) { history.replaceState(null, '', `#/${linked.id}`); route(); return; }
  if (secret) {
    const fail = (m, again) => { if (location.hash !== hash) return; page(`<p class="note">${m}</p>${again ? '<button class="btn main wide" id="rcRe">Réessayer</button>' : ''}<a class="btn wide" href="#/voyages">Mes voyages</a>`); if (again) $('#rcRe').onclick = () => received('', secret); };
    if (!isSecret(secret)) { fail('Ce lien est incomplet. Demande à le recevoir de nouveau, en entier.'); return; }
    try {
      const r = await ask('get', secret);
      if (r.s !== 'ok') { fail('Ce voyage n\'est plus partagé, ou le lien est incomplet.'); return; }
      t = adopt({ id: Date.now().toString(36), days: [], tested: [], banned: [], light: true }, r.trip);
      t = { ...t, pool: t.days.flatMap((d) => d.stops), sync: { s: secret, rev: r.rev, base: r.trip } };
    } catch { fail('Impossible d\'ouvrir ce voyage pour le moment. Vérifie ta connexion.', true); return; }
  } else try { t = await decodeTrip(code); } catch { if (location.hash === hash) page('<p class="note">Ce lien est incomplet ou abîmé. Demande à le recevoir de nouveau, en entier.</p><a class="btn main wide" href="#/voyages">Mes voyages</a>'); return; }
  if (location.hash !== hash) return;
  const mine = trips.find((x) => x.id === t.id);
  const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  page(`<div class="panel"><h2>${esc(t.hotel.city)}</h2><p>${t.date ? `Du ${dayDate(t.date, 0, { day: 'numeric', month: 'long' })} au ${dayDate(t.date, t.nbDays - 1, { day: 'numeric', month: 'long', year: 'numeric' })}` : `${t.nbDays} jours`}</p>
    ${t.days.map((d, k) => `<p class="small"><b>${esc(dayName(t, k))}</b><br>${d.stops.map((p) => esc(p.name)).join(', ') || 'Journée libre'}</p>`).join('')}</div>
    ${secret ? '<p class="note">Voyage partagé : vos changements arriveront sur tous les téléphones.</p>' : ''}${mine ? '<p class="note">Ce voyage est déjà sur ton téléphone. Tu peux remplacer ta version par celle-ci, ou garder les deux.</p><button class="btn main wide" id="rcPut">Remplacer ma version</button><button class="btn wide" id="rcAdd">Garder les deux</button>' : '<button class="btn main wide" id="rcAdd">Ajouter à mes voyages</button>'}
    ${app ? '' : '<p class="small muted">Flâne est sur ton écran d\'accueil ? Copie le lien, ouvre l\'app, puis Mes voyages, « Sauvegarder ou importer » : l\'app et le navigateur ne partagent pas leurs voyages.</p><button class="btn wide" id="rcCopy">Copier le lien</button>'}`);
  const add = (list, msg) => { const before = trips; trips = list; if (!save()) { trips = before; return; } history.replaceState(null, '', `#/${list[0].id}`); route(); toast(msg, () => { trips = before; save(); location.hash = '#/voyages'; }); };
  $('#rcAdd').onclick = () => add([mine ? { ...t, id: `${Date.now().toString(36)}0` } : t, ...trips], 'Voyage ajouté');
  if (mine) $('#rcPut').onclick = () => add([t, ...trips.filter((x) => x.id !== t.id)], 'Voyage remplacé');
  if ($('#rcCopy')) $('#rcCopy').onclick = () => copy(location.href);
}

const poolState = {};
/** Voyage reçu par lien : retrouve en arrière-plan les autres lieux de la ville, les photos et les textes. */
async function loadPool(id) {
  const t = trips.find((x) => x.id === id);
  if (!t?.light || poolState[id]) return;
  poolState[id] = true;
  try {
    const { places } = await fetchPlaces(t.city || t.poolCenter, t.radius, () => {}, t.hotel);
    if (places.length < 3) return;
    trips = trips.map((x) => (x.id === id ? enrichTrip(x, places) : x));
    save();
    if (current?.id === id) render();
  } catch { /* nouvel essai à la prochaine ouverture */ }
}

/* ---------- Feuilles ---------- */
const sheet = $('#sheet');
function open(title, html, back = null) {
  $('#sheetBody').innerHTML = `<div class="shead">${back ? '<button class="glassbtn back" id="sback" aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' : ''}<h2>${esc(title)}</h2><button class="glassbtn" id="close" aria-label="Fermer"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${html}`;
  $('#close').onclick = () => sheet.close();
  if (back) $('#sback').onclick = back;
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
  setTimeout(() => { const el = $('#addr'); if (el && current && trip()) { showAddress(el, addrOf(trip(), p)); if (!addrOf(trip(), p)) oneAddress(p, el); } });
  return `${p.img ? `<img class="photo" src="${esc(p.img)}" alt="${esc(p.name)}">` : ''}<p>${meta(p)}${p.fee ? ` <span class="muted small">${p.fee}</span>` : ''}</p><p id="about">${esc(p.desc) || (p.wiki || p.cat === 'custom' ? '' : 'Peu d\'informations sur ce lieu dans les sources de l\'app. Regarde sa fiche sur Maps avant de te décider.')}</p>
    ${p.local ? `<p class="small"><b>Nom sur place :</b> ${esc(p.local)}</p>` : ''}${p.look ? '<p class="note">Je n\'ai trouvé ni horaires ni prix : l\'accès intérieur n\'est pas garanti. Compte un arrêt extérieur, sauf si le site officiel annonce des visites.</p>' : ''}${p.soft ? '<p class="small muted">Horaires venant d\'un guide tenu par des bénévoles : vérifie-les avant d\'y aller.</p>' : ''}${p.with?.length ? `<p class="small"><b>Comprend aussi :</b> ${p.with.map(esc).join(', ')}.</p>` : ''}${p.guide ? '<p class="small muted">Recommandé par le guide Wikivoyage.</p>' : p.facade ? '<p class="note">Je n\'ai trouvé aucune visite intérieure pour ce lieu : à voir de l\'extérieur, sauf si son site officiel dit le contraire.</p>' : ''}
    ${p.cat === 'custom' ? '' : `<div class="addr" id="addr" data-id="${esc(p.id)}"><span></span><button class="link" hidden>Copier</button></div>`}
    ${p.cat !== 'custom' && wd != null ? `<p class="small muted">${hoursFor(p.hours, wd) === null ? hoursGap(p) : dayTimes(hoursFor(p.hours, wd))}</p>` : ''}
    <div class="grid2"><a class="btn main" href="${goLink(p)}" target="_blank" rel="noopener">Y aller</a><a class="btn" href="${esc(p.web || p.wiki || infoLink(p))}" target="_blank" rel="noopener">${p.web ? 'Site officiel' : p.wiki ? 'Wikipédia' : 'Voir sur Maps'}</a></div>`;
}

/** Réglage d'une heure : aperçu de la journée recalculée avant d'appliquer. `make(min)` rend le voyage modifié. */
const timeForm = (id, label, value, fixed) => `<div class="when"><div class="field"><label for="${id}">${label}</label><input type="time" id="${id}" value="${asTime(value)}"></div><p class="small muted" id="${id}Txt" role="status">${fixed ? 'Heure fixée par toi.' : 'Heure calculée automatiquement. Change-la : la suite de la journée se décale.'}</p>
  <button class="btn main wide" id="${id}Ok" hidden>Appliquer cette heure</button>${fixed ? `<button class="btn wide" id="${id}Auto">Revenir à l'heure automatique</button>` : ''}</div>`;
function bindTime(id, i, value, min, make, done) {
  const input = $(`#${id}`);
  input.oninput = () => {
    const at = hm(input.value);
    const ok = at != null && at >= min;
    $(`#${id}Ok`).hidden = !ok || at === value;
    const next = ok && make(at).days[i];
    const plan = ok && schedule(next, trip().hotel, next.pace, weekdayOf(trip().date, i));
    const missed = ok && plan.items.find((x) => x.late);
    const shut = ok && plan.items.find((x) => x.warn);
    $(`#${id}Txt`).textContent = at == null ? 'Indique une heure.' : !ok ? `Au plus tôt ${clock(min)}${i === 0 && min > 300 && trip().land != null ? ', à cause des visites d\'avant ou de ton vol.' : min > 300 ? ', à cause des visites d\'avant.' : '.'}`
      : `Départ ${clock(plan.start)}. ${plan.items.map((x) => `${x.type === 'stop' ? x.p.name : BREAK[x.type]} ${clock(x.at)}`).join(', ')}. Retour vers ${clock(plan.end)}.${missed ? ` Attention : impossible d'être à ${clock(missed.p.at)} à ${missed.p.name}.` : ''}${shut ? ` ${shut.p.name} : ${shut.warn.toLowerCase()}.` : ''}`;
  };
  $(`#${id}Ok`).onclick = () => { const at = hm(input.value); sheet.close(); update(make(at), done(at)); };
  if ($(`#${id}Auto`)) $(`#${id}Auto`).onclick = () => { sheet.close(); update(make(null), 'Heure automatique, journée recalculée'); };
}

const STAYS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480];
function stopSheet(k) {
  const t = trip(); const i = current.day; const { stops } = t.days[i]; const p = stops[k];
  const now = visitMinutes(p, t.days[i].pace);
  const moves = p.far ? null : advise(withDay(t, i, stops.filter((s) => s !== p)), auto(p));
  const at = schedule(t.days[i], t.hotel, t.days[i].pace, weekdayOf(t.date, i)).items.find((x) => x.i === k).at;
  open(p.name, `${timeForm('at', 'Heure d\'arrivée', at, p.at != null)}${about(p, weekdayOf(t.date, i))}
    <div class="nope"><p><b>Pas envie de cette visite ?</b></p><div class="grid2">${p.booked ? '' : '<button class="btn" id="swap">Remplacer</button>'}<button class="btn" id="rm">Retirer</button></div></div>
    <div class="field"><label for="stay">Temps sur place</label><select id="stay">${[...new Set([...STAYS, now])].sort((a, b) => a - b).map((m) => `<option value="${m}" ${m === now ? 'selected' : ''}>${dur(m)}${m === now && !p.mine ? ' (estimation)' : ''}</option>`).join('')}</select></div>
    ${p.booked ? `<p class="note"><b>Billet réservé</b>${p.booked.date ? ` pour le ${ticketDate(p)}` : ''}${p.booked.at != null ? ` à ${clock(p.booked.at)}` : ''}. Cette visite garde sa place, même si tu refais le planning.</p>` : ticketNeed(p) ? `<p class="note">${NEED_TICKET[ticketNeed(p)]}. Vérifie sur le site officiel.</p>` : ''}
    <button class="btn wide" id="ticket">${p.booked ? 'Modifier le billet' : 'J\'ai un billet'}</button>
    ${t.nbDays > 1 && !p.booked ? `<div class="field"><label for="move">Déplacer vers un autre jour</label><select id="move"><option value="">Choisir</option>${t.days.map((_, d) => (d === i ? '' : `<option value="${d}">${esc(dayName(t, d))}${moves ? ({ ok: d === moves.best ? ' : conseillé' : '', swap: ' : déjà bien rempli', over: ' : trop plein', closed: ' : fermé', none: ' : pas de place' })[moves.days[d].state] : ''}</option>`)).join('')}</select></div>` : ''}`);
  bindTime('at', i, at, earliest(t, i, k), (m) => setVisitTime(t, i, k, m), (m) => `${p.name} à ${clock(m)}, journée recalculée`);
  $('#stay').onchange = (e) => { const mine = +e.target.value; sheet.close(); update(withDay(t, i, stops.map((s, n) => (n === k ? { ...s, mine, pinned: true } : s))), `${p.name} : ${dur(mine)} sur place`); };
  const without = stops.filter((_, n) => n !== k);
  $('#rm').onclick = () => { // sans son excursion, la journée se remplit à nouveau de visites
    sheet.close();
    const next = { ...withDay(t, i, without), banned: [...t.banned, p.id] };
    update(p.far ? repaceDay(next, i, t.days[i].pace) : next, `${p.name} retiré`);
  };
  $('#ticket').onclick = () => bookSheet(p.id, () => stopSheet(k));
  if ($('#swap')) $('#swap').onclick = () => {
    if (p.far) { farSheet(); return; }
    const alts = suggestions(t, i, { near: p, limit: 8 });
    open('Remplacer par', `<p class="muted small">Lieux du même secteur, sans ceux que l'on sait fermés ce jour-là. ${esc(p.name)} ne te sera plus proposé.</p>${list(alts.map((x) => ({ p: x.p, note: `${legText(travel(p, x.p))} de ${p.name}, ${dur(visitMinutes(x.p, t.days[i].pace))} sur place` })), 'Choisir')}`, () => stopSheet(k));
    bind(alts.map((x) => x.p), (q) => { update({ ...withDay(t, i, stops.map((s, n) => (n === k ? { ...q, pinned: true } : s))), banned: [...t.banned, p.id] }, `${q.name} remplace ${p.name}`); });
  };
  if ($('#move')) $('#move').onchange = (e) => { if (e.target.value === '') return; const d = +e.target.value; sheet.close(); update(p.far ? putExcursion(t, d, p) : insert(withDay(t, i, without), d, auto(p)), `${p.name} déplacé`); };
}

const list = (rows, label) => (rows.length ? rows.map(({ p, note }, n) => `<div class="sug">${thumb(p)}<div><h3>${esc(p.name)}</h3>${meta(p)}<p class="small muted">${esc(note)}</p>${p.desc ? `<p class="small">${esc(p.desc)}</p>` : ''}</div><button class="btn" data-n="${n}" aria-label="${label} ${esc(p.name)}">${label}</button></div>`).join('') : '<p class="note">Rien à proposer avec ces critères.</p>');
const bind = (places, fn) => $$('[data-n]', sheet).forEach((b) => { b.onclick = () => { sheet.close(); fn(places[+b.dataset.n]); }; });

function addSheet(gemsOnly = false, q = '') {
  const t = trip(); const i = current.day;
  const away = new Set((t.far ?? []).map((p) => p.id));
  const add = (p) => (away.has(p.id) ? farPlace(p, () => addSheet(gemsOnly, q)) : update({ ...insert(t, i, p), banned: t.banned.filter((id) => id !== p.id) }, `${p.name} ajouté`));
  open('Ajouter une visite', `<div class="chips"><button class="chip" aria-pressed="${!gemsOnly}" id="all">Tout</button><button class="chip" aria-pressed="${gemsOnly}" id="gems">Pépites peu touristiques</button></div>
    <div class="field"><label for="find">Chercher un lieu, un restaurant…</label><input type="search" id="find" enterkeyhint="search" autocomplete="off"></div><div id="list"></div>`);
  $('#all').onclick = () => addSheet(false, $('#find').value); $('#gems').onclick = () => addSheet(true, $('#find').value);
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let timer; let seq = 0;
  const show = (extra = null) => {
    const text = norm($('#find').value.trim());
    const planned = new Set(t.days.flatMap((d) => d.stops.map((p) => p.id)));
    const rows = text ? [...t.pool, ...(gemsOnly ? [] : t.far ?? [])].filter((p, n, all) => all.findIndex((x) => x.id === p.id) === n).filter((p) => !planned.has(p.id) && norm(p.name).includes(text) && (!gemsOnly || p.gem)).slice(0, 12).map((p) => ({ p, note: `À ${km(meters(t.hotel, p))} du logement` }))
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
      open(p.name, `${about(p, near ? now.getDay() : weekdayOf(t.date, current.day))}<button class="btn wide" id="put">Ajouter à ${esc(dayName(t, current.day))}</button>`, () => spareSheet(minutes, from));
      $('#put').onclick = () => { sheet.close(); update(insert(t, current.day, p), `${p.name} ajouté`); };
    };
  });
}

/** PDF en deux temps : l'iPhone n'ouvre le partage que juste après un appui. */
/* ---------- À voir, hors programme ---------- */
/** Lieux repérés mais absents du programme, les plus marquants d'abord. */
function leftOut(t) {
  const planned = new Set(t.days.flatMap((d) => d.stops.map((p) => p.id)));
  return t.pool.filter((p) => !planned.has(p.id) && !t.banned.includes(p.id)).sort((a, b) => (a.gem - b.gem) || (a.gem ? interest(b, t.likes) - interest(a, t.likes) : b.links - a.links));
}
const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
const names = (list) => list.map((p) => p.name).join(' et ');
/** Avis en une phrase sur un jour. */
function dayNote(d) {
  if (d.state === 'none') return d.why === 'excursion' ? 'Journée d\'excursion' : 'Pas assez de temps avec ton vol';
  if (d.state === 'closed') return d.warn;
  if (d.state === 'over') return d.over > 0 ? `Journée trop pleine : elle déborderait de ${dur(d.over)}` : 'Décalerait une visite à un moment où elle est fermée, ou un billet';
  const where = d.near ? `À ${Math.max(1, d.near.leg.min)} min à pied de ${d.near.q.name}` : d.count ? `${d.more > 0 ? `Environ ${d.more} min de trajet en plus` : 'Sur ton chemin'}` : 'Journée libre';
  return `${where}${d.state === 'swap' ? `, à la place de ${names(d.out)}` : `, retour vers ${clock(d.end)}`}`;
}
/** Pourquoi le jour conseillé vaut mieux que celui choisi. */
function betterDay(t, d, b) {
  const why = [d.state === 'closed' && 'c\'est ouvert', d.state === 'over' && 'ça tient dans la journée', d.state === 'swap' && b.state === 'ok' && 'aucune visite n\'est à retirer',
    b.near && `tu seras à ${Math.max(1, b.near.leg.min)} min à pied de ${b.near.q.name}`, b.more + 5 <= d.more && `${d.more - b.more} min de trajet en moins`, b.count < d.count && 'la journée est plus légère'].filter(Boolean).slice(0, 2);
  return why.length ? `Mieux vaut ${dayName(t, b.i)} : ${why.join(' et ')}.` : `${cap(dayName(t, b.i))} serait un peu mieux équilibré.`;
}
let cataKind = 'all';
function cataSheet(q = '', limit = 20) {
  const t = trip();
  const kinds = { all: 'Tout', top: 'Incontournables', gem: 'Pépites', ...LIKES };
  open(`À voir à ${t.hotel.city}`, `<p class="muted small">Repérés par l'app, mais absents de ton programme. Touche un lieu : je te dis quel jour lui va le mieux.</p>
    <div class="chips">${Object.entries(kinds).map(([k, l]) => `<button class="chip" data-kind="${k}" aria-pressed="${k === cataKind}">${l}</button>`).join('')}</div>
    <div class="field"><label for="cfind">Chercher dans la liste</label><input type="search" id="cfind" autocomplete="off" enterkeyhint="search"></div><div id="clist"></div>`);
  const all = leftOut(t);
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const show = () => {
    const text = norm($('#cfind').value.trim());
    const found = all.filter((p) => (cataKind === 'all' || (cataKind === 'top' ? !p.gem : cataKind === 'gem' ? p.gem : CATS[p.cat].like === cataKind)) && (!text || norm(p.name).includes(text)));
    const rows = found.slice(0, limit);
    $('#clist').innerHTML = rows.length ? `${rows.map((p, n) => {
      const { days, best } = advise(t, p);
      return `<button class="sug pick" data-p="${n}">${thumb(p)}<span><b>${esc(p.name)}</b><br>${what(p)}<span class="small ${best < 0 ? 'muted' : 'good'}">${best < 0 ? 'Aucun jour idéal' : `Idéal ${dayName(t, best)}${days[best].near ? `, à ${Math.max(1, days[best].near.leg.min)} min à pied de ${esc(days[best].near.q.name)}` : ''}`}</span></span></button>`;
    }).join('')}${found.length > rows.length ? `<button class="btn wide" id="cmore">Afficher plus (${found.length - rows.length})</button>` : ''}` : '<p class="note">Rien à proposer avec ces critères.</p>';
    $$('[data-p]', sheet).forEach((b) => { b.onclick = () => pickSheet(rows[+b.dataset.p], () => cataSheet($('#cfind')?.value ?? text, limit)); });
    if ($('#cmore')) $('#cmore').onclick = () => { limit += 20; show(); };
  };
  $('#cfind').value = q;
  $('#cfind').oninput = show;
  $$('[data-kind]', sheet).forEach((b) => { b.onclick = () => { cataKind = b.dataset.kind; $$('[data-kind]', sheet).forEach((x) => x.setAttribute('aria-pressed', x === b)); limit = 20; show(); }; });
  show();
}

/** Un lieu hors programme : sa fiche, puis un avis pour chaque jour. */
function pickSheet(p, back) {
  const t = trip();
  const { days, best } = advise(t, p);
  let day = best >= 0 ? best : days.find((d) => d.state !== 'none')?.i ?? -1;
  open(p.name, `${about(p, null)}<fieldset class="field"><legend>Quel jour ?</legend><div class="opts">${days.map((d) => `<label class="opt"><input type="radio" name="pday" value="${d.i}" ${d.i === day ? 'checked' : ''} ${d.state === 'none' ? 'disabled' : ''}><b>${esc(cap(dayName(t, d.i)))}${d.i === best ? ' <span class="set">Conseillé</span>' : ''}</b><span class="small ${['closed', 'over'].includes(d.state) ? 'bad' : 'muted'}">${esc(dayNote(d))}</span></label>`).join('')}</div></fieldset>
    <p class="note" id="pwarn" role="status" hidden></p><button class="btn main wide" id="pgo"></button>`, back);
  const show = () => {
    const d = days[day];
    const other = d && day !== best && best >= 0;
    $('#pgo').textContent = d ? `${d.state === 'over' || d.state === 'closed' ? 'Ajouter quand même' : 'Ajouter'} ${dayName(t, day)}` : 'Aucun jour possible';
    $('#pgo').disabled = !d;
    $('#pwarn').hidden = !other;
    if (other) $('#pwarn').textContent = betterDay(t, d, days[best]);
  };
  $$('[name=pday]', sheet).forEach((r) => { r.onchange = () => { day = +r.value; show(); }; });
  show();
  $('#pgo').onclick = () => {
    const d = days[day];
    sheet.close();
    current.day = day;
    update(settleIn(t, p, d), `${p.name} ajouté ${dayName(t, day)}${d.out?.length ? `, à la place de ${names(d.out)}` : ''}`);
  };
}

async function pdfSheet(t) {
  open('Programme en PDF', '<p id="pdfState" role="status">Préparation du document…</p>');
  let file;
  try { file = await tripPdf(t, (i, spot, type) => { const p = pickOf(t.days[i], spot, type); return p ? [p] : foodFor(t, i, spot, type, 3) ?? []; }); } catch {
    if ($('#pdfState')) $('#pdfState').textContent = 'Impossible de créer le PDF. Vérifie ta connexion et réessaie.';
    return;
  }
  if (!$('#pdfState')) return;
  const share = !!navigator.canShare?.({ files: [file] });
  open('Programme en PDF', `<p>Tout le séjour, jour par jour, avec un lien d'itinéraire pour chaque visite.</p>${share ? '<p class="small muted">Pour le garder sur ton iPhone, choisis « Enregistrer dans Fichiers ».</p>' : ''}<button class="btn main wide" id="pdfGo">${share ? 'Enregistrer ou partager' : 'Télécharger'}</button>`);
  $('#pdfGo').onclick = async () => {
    if (share) {
      try { await navigator.share({ files: [file] }); sheet.close(); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    download(file);
  };
}

/** Dates et vols : si seules les heures changent, seuls le premier et le dernier jour sont recalculés. */
function staySheet() {
  const t = trip();
  const ideal = idealDays(t.city || t.poolCenter || t.hotel, t.pool);
  open('Dates et vols', `<form id="sf" class="opts" style="gap:16px">${ideal ? `<div class="field">${idealHtml(t.hotel.city, ideal)}<p class="note">${idealVerdict(ideal, t, t.pace)}</p></div>` : ''}${stayFields(t)}<p id="serr" class="bad" role="alert" hidden></p><p class="small muted">Changer les dates refait le planning. Tes ajouts et tes billets sont gardés, mais pas les autres heures que tu as fixées.</p><button class="btn main wide">Enregistrer</button></form>`);
  bindStay();
  $('#sf').onsubmit = (e) => {
    e.preventDefault();
    const stay = readStay(t.hotel);
    if (stay.error) { $('#serr').textContent = stay.error; $('#serr').hidden = false; return; }
    let next = { ...t, ...stay };
    let msg = 'Dates et vols enregistrés';
    if (stay.date !== t.date || stay.nbDays !== t.nbDays) {
      if (stay.date.slice(5, 7) !== (t.date || '').slice(5, 7)) delete next.guided; // autre mois, autres horaires : à relire
      next = planTrip(next);
      current.day = Math.min(current.day, stay.nbDays - 1);
    } else {
      const { trip: flown, lost } = refly(next);
      next = flown;
      if (lost.length) msg = `Vols enregistrés. Plus au programme : ${lost.slice(0, 2).map((p) => p.name).join(', ')}${lost.length > 2 ? '…' : ''}`;
    }
    sheet.close();
    update(next, msg);
  };
}

/* ---------- Logement : note d'emplacement et comparaison ---------- */
const NEED = {
  none: 'Presque tout se fait à pied : pas de vrai budget transport à prévoir.',
  some: 'Beaucoup de choses à pied. Pour voir aussi les lieux plus éloignés, prévois quelques trajets en transports.',
  lots: 'La plupart des visites sont loin : prévois un budget transport.',
};
/* ---------- Budget sur place ---------- */
const euros = (v) => `${v.toLocaleString('fr-FR')} €`;
function budgetCard(t) {
  const b = budget(t, t.budget);
  return `<button class="note far" id="budget"><span><b>Budget sur place</b><br><span class="small">Environ ${euros(b.total)} ${b.people > 1 ? `pour ${b.people}` : 'par personne'}, hors vol et hébergement</span></span><span class="link">Voir</span></button>`;
}

function budgetSheet() {
  const t = trip();
  const b = budget(t, t.budget);
  const notes = [
    b.advance && `Entrées des visites hors budget : environ ${euros(b.advance * b.people)} à avancer si elles te sont remboursées${b.people > 1 ? `, pour ${b.people}` : ''}.`,
    !b.known && 'Je n\'ai pas le niveau de prix de ce pays : l\'estimation part d\'un prix moyen et peut être loin du compte.',
    !b.flights && 'Ajoute tes horaires de vol dans « Dates et vols » pour compter les trajets vers l\'aéroport et les bons repas.',
    b.booked && `${b.booked} visite${b.booked > 1 ? 's' : ''} avec billet réservé : considérée${b.booked > 1 ? 's' : ''} comme déjà payée${b.booked > 1 ? 's' : ''}.`,
  ].filter(Boolean);
  open('Budget sur place', `<div class="bud"><b class="sum">${euros(b.total)}</b><p>${b.people > 1 ? `Pour ${b.people}, soit ${euros(b.each)} par personne` : 'Pour une personne'}, environ ${euros(b.perDay)} par jour${b.people > 1 ? ' et par personne' : ''}.</p><p class="small muted">Selon tes choix sur place : de ${euros(b.low)} à ${euros(b.high)}. Vol et hébergement non compris.</p></div>
    <div class="seg" role="group" aria-label="Niveau de dépense">${Object.entries(LEVELS).map(([k, l]) => `<button data-lv="${k}" aria-pressed="${k === b.level}">${l.label}</button>`).join('')}</div>
    <p class="small">${LEVELS[b.level].hint}</p>
    <div class="field"><label for="bPeople">Nombre d'adultes</label><select id="bPeople">${Array.from({ length: MAX_PEOPLE }, (_, k) => `<option ${k + 1 === b.people ? 'selected' : ''}>${k + 1}</option>`).join('')}</select></div>
    <div class="field"><span class="small muted">À ma charge</span><div class="chips"><label class="chip"><input type="checkbox" id="bBreak" ${b.breakfast ? 'checked' : ''}>Petits-déjeuners</label><label class="chip"><input type="checkbox" id="bVisits" ${b.visits ? 'checked' : ''}>Entrées des visites</label></div></div>
    <div><h3>Détail par personne</h3><ul class="budl">${b.lines.map((x) => `<li><span><b>${esc(x.name)}</b><br><span class="small muted">${esc(x.detail)}</span></span><span>${euros(x.sum)}</span></li>`).join('')}</ul></div>
    ${notes.map((x) => `<p class="note">${x}</p>`).join('')}
    <p class="small muted">Estimation calculée avec ton programme et le niveau de prix des restaurants en 2026 selon <a class="link" href="https://www.numbeo.com/cost-of-living/" target="_blank" rel="noopener">Numbeo</a>. Ce ne sont pas des prix relevés dans chaque adresse.</p>`);
  const set = (more) => {
    trips = trips.map((x) => (x.id === t.id ? { ...x, budget: { level: b.level, people: b.people, breakfast: b.breakfast, visits: b.visits, ...more } } : x));
    save(); render();
    const y = sheet.scrollTop;
    budgetSheet();
    sheet.scrollTop = y;
  };
  $$('[data-lv]', sheet).forEach((x) => { x.onclick = () => { set({ level: x.dataset.lv }); $(`[data-lv="${x.dataset.lv}"]`, sheet).focus(); }; });
  $('#bPeople').onchange = (e) => { set({ people: +e.target.value }); $('#bPeople').focus(); };
  $('#bVisits').onchange = (e) => { set({ visits: e.target.checked }); $('#bVisits').focus(); };
  $('#bBreak').onchange = (e) => { set({ breakfast: e.target.checked }); $('#bBreak').focus(); };
}

const EURO = /^(es|fr|it|pt|de|be|nl|at|gr|ie|fi|hr|mt|cy|si|sk|ee|lv|lt|lu)$/;

const stKey = (p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;
const stText = (s) => (!s ? 'Recherche de la station la plus proche…' : s.none ? 'Aucune station de métro, tram ou train repérée à moins de 20 min à pied. Les bus ne sont pas comptés.'
  : `Station la plus proche : ${esc(s.name)} (${s.kind}), à ${s.min} min à pied.`);

/** Complète la fiche ouverte avec la station la plus proche, puis la garde pour le mode hors ligne. */
async function loadStation(t, spot) {
  const key = stKey(spot);
  if (t.stations?.[key]) return;
  let text;
  try {
    const s = await fetchStation(spot);
    trips = trips.map((x) => (x.id === t.id ? { ...x, stations: { ...x.stations, [key]: s } } : x));
    save();
    text = stText(s);
  } catch { text = 'Station la plus proche : non vérifiée, le service ne répond pas.'; }
  const el = $(`[data-st="${key}"]`, sheet);
  if (el) el.innerHTML = text;
}

function rateHtml(t, spot) {
  const r = rateLodging(spot, t.pool, t.city || t.poolCenter);
  if (!r) return '<p class="note">Trop peu de lieux connus ici pour noter un emplacement.</p>';
  const rides = transitRides(t, spot);
  const n = `${rides} trajet${rides > 1 ? 's' : ''}`;
  const cost = !rides ? 'Avec ton programme actuel, aucun trajet en transports.'
    : `Avec ton programme actuel : ${n} en transports par personne${EURO.test(t.hotel.cc || '') ? `, soit environ ${Math.ceil(rides * 1.5)} à ${rides * 3} € (à 1,50 – 3 € le ticket)` : ''}, hors aéroport.`;
  return `<div class="rate"><b class="note10">${r.note}<small>/10</small></b><div><h3>${r.verdict}</h3><p class="small">${r.mean >= 58 ? 'Près d\'une heure' : `${r.mean} min`} à pied en moyenne des ${r.total} lieux majeurs, dont ${r.near} à moins de 20 min.</p></div></div>
    ${r.max <= 8 ? `<p class="small muted">Ville étendue : ici, la meilleure note possible est ${r.max}.</p>` : ''}
    <p>${NEED[r.need]}</p><p class="small muted">${cost}</p><p class="small" data-st="${stKey(spot)}">${stText(t.stations?.[stKey(spot)])}</p>`;
}

/** Remplace le point de départ : les visites restent, seul leur ordre est recalculé. */
const withHotel = (t, spot) => {
  const hotel = { ...spot, city: t.hotel.city, cc: t.hotel.cc || spot.cc };
  return { ...t, hotel, days: t.days.map((d, k) => ({ ...d, stops: orderStops(hotel, d.stops, weekdayOf(t.date, k), d, d.pace) })) };
};
const same = (a, b) => meters(a, b) < 15;

function lodgeSheet(alert = '') {
  const t = trip();
  const center = t.city || t.hotel;
  const best = rateLodging(center, t.pool, t.city || t.poolCenter)?.best;
  const tested = (t.tested ?? []).map((h) => ({ h, r: rateLodging(h, t.pool, t.city || t.poolCenter) })).sort((a, b) => (b.r?.note ?? 0) - (a.r?.note ?? 0));
  open(t.hotel.area ? 'Où loger ?' : 'Mon logement', `${t.hotel.area ? '' : `<p><b>${esc(t.hotel.name)}</b> <span class="small muted">${esc(t.hotel.detail)}</span></p>${rateHtml(t, t.hotel)}`}
    ${best ? `<p class="note">Zone la mieux placée : <b>${esc(best.name)}</b> et ses alentours. <a class="link" href="${infoLink(best)}" target="_blank" rel="noopener">Voir la zone</a></p>` : ''}
    <div class="field"><label for="where">Tester une adresse</label>${pickerHtml('where', 'Rue ou quartier de l\'annonce')}<p class="small muted">Avant réservation, Airbnb ne montre qu'une zone approximative : entre le quartier ou une rue proche.</p>${alert ? `<p class="bad" role="alert">${esc(alert)}</p>` : ''}</div>
    ${tested.length ? `<div><h3>Adresses testées</h3>${tested.map(({ h, r }, k) => `<div class="tested"><b class="note10 s">${r ? r.note : '?'}</b><button data-see="${k}"><b>${esc(h.name)}</b><br><span class="small muted">${r ? r.verdict : 'Non noté'}${same(h, t.hotel) && !t.hotel.area ? ', logement actuel' : ''}</span></button><button class="link" data-forget="${k}" aria-label="Oublier ${esc(h.name)}">Oublier</button></div>`).join('')}</div>` : ''}
    ${!t.hotel.area && t.city ? '<button class="btn wide" id="nohome">Je n\'ai plus ce logement</button>' : ''}`);
  if (!t.hotel.area) loadStation(t, t.hotel);
  const keep = (list) => { trips = trips.map((x) => (x.id === t.id ? { ...x, tested: list } : x)); save(); };
  picker('where', {
    near: () => center,
    onPick: (r) => {
      if (!r) return;
      if (meters(r, center) > MAX_AWAY) { lodgeSheet(`${r.name} est à ${km(meters(r, center))} de ${t.hotel.city} : vérifie l'adresse.`); return; }
      keep([...(t.tested ?? []).filter((h) => !same(h, r)), r]);
      testSheet(r);
    },
  });
  $$('[data-see]', sheet).forEach((b) => { b.onclick = () => testSheet(tested[+b.dataset.see].h); });
  $$('[data-forget]', sheet).forEach((b) => { b.onclick = () => { keep(tested.filter((_, k) => k !== +b.dataset.forget).map((x) => x.h)); lodgeSheet(); }; });
  if ($('#nohome')) $('#nohome').onclick = () => { sheet.close(); update(withHotel(t, t.city), 'Trajets recalculés depuis le centre-ville'); };
}

function testSheet(h) {
  const t = trip();
  const current = !t.hotel.area && same(h, t.hotel);
  open(h.name, `<p class="small muted">${esc(h.detail)}</p>${rateHtml(t, h)}<p class="small muted">Même échelle dans toutes les villes : 10 pour 10 min de marche en moyenne, 0 pour une heure. Elle ne dit rien du calme, de la sécurité ni du prix.</p>
    ${current ? '<p class="note">C\'est ton logement actuel.</p>' : '<button class="btn main wide" id="use">Utiliser ce logement</button>'}<button class="btn wide" id="more">Tester une autre adresse</button>`, () => lodgeSheet());
  loadStation(t, h);
  $('#more').onclick = () => lodgeSheet();
  if ($('#use')) $('#use').onclick = () => { sheet.close(); update(withHotel(t, h), 'Logement enregistré, trajets recalculés'); };
}

function redoSheet() {
  const t = trip();
  const radios = (name, set, def) => Object.entries(set).map(([k, o]) => `<label class="opt"><input type="radio" name="${name}" value="${k}" ${k === def ? 'checked' : ''}><b>${o.label}</b></label>`).join('');
  open('Refaire le planning', `<form id="rf" class="opts"><p class="muted">Tes ajouts sont gardés, les lieux retirés ne reviennent pas. Tes billets ne bougent pas ; les autres heures fixées sont remises à zéro.</p>
    <fieldset class="field"><legend>Rythme</legend><div class="opts">${radios('pace', PACES, t.pace)}</div></fieldset><fieldset class="field"><legend>Genre de visites</legend><div class="opts">${radios('mix', MIXES, t.mix)}</div></fieldset>
    <button class="btn main wide">Refaire tout le séjour</button></form>${t.banned.length ? `<button class="btn wide" id="unban">Réautoriser les ${t.banned.length} lieux retirés</button>` : ''}`);
  $('#rf').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); sheet.close(); const next = { ...t, pace: f.get('pace'), mix: f.get('mix') }; if (next.guided >= UNCOVERED || next.light) update(planTrip(next), 'Planning refait'); else improve(next); };
  if ($('#unban')) $('#unban').onclick = () => { sheet.close(); update({ ...t, banned: [] }, 'Lieux réautorisés'); };
}

/** Voyage créé avant l'usage du guide : relit la ville, puis refait le programme en gardant les choix faits à la main. */
let improving = false;
async function improve(t) {
  if (improving) return;
  improving = true;
  const b = $('#better');
  if (b) { b.disabled = true; b.textContent = 'Analyse de la ville en cours…'; }
  toast('Je relis la ville avec le guide, jusqu\'à une minute…');
  try {
    const { places, guided } = await fetchPlaces(t.city || t.poolCenter || t.hotel, t.radius ?? 5000, () => {}, t.hotel, t.date);
    if (places.length < 3) throw new Error('vide');
    const now = trips.find((x) => x.id === t.id);
    if (!now || current?.id !== t.id) return; // écran quitté : rien ne change
    if (JSON.stringify(now.days) !== before(t)) { toast('Programme modifié entre-temps : relance l\'amélioration.'); return; }
    current.day = Math.min(current.day, t.nbDays - 1);
    update(refresh({ ...now, pace: t.pace, mix: t.mix, checked: true, guided: guided ? COVERED : UNCOVERED, readOn: localToday() }, places), guided ? 'Programme amélioré avec le guide' : 'Programme refait, mais le guide ne couvre pas assez cette ville');
  } catch { toast('Le guide ou la carte ne répond pas. Réessaie dans quelques minutes.'); } finally {
    improving = false;
    if ($('#better')) { $('#better').disabled = false; $('#better').textContent = 'Améliorer mon programme'; }
  }
}
const before = (t) => JSON.stringify(t.days);

/* ---------- Navigation ---------- */
function route() {
  making++;
  const id = location.hash.replace(/^#\/?/, '');
  if (sheet.open) sheet.close();
  if (id.startsWith('suivre/')) { current = null; received('', id.slice(7)); scrollTo(0, 0); return; }
  if (id.startsWith('partage/')) { current = null; received(id.slice(8)); scrollTo(0, 0); return; }
  const t = trips.find((x) => x.id === id);
  if (!t) { current = null; if (id === 'voyages') tripsPage(); else home(); scrollTo(0, 0); return; }
  const today = t.date ? t.days.findIndex((_, k) => dayDate(t.date, k) === new Date().toLocaleDateString('fr-FR')) : -1;
  current = { id, day: Math.max(0, today) };
  render(); scrollTo(0, 0);
  if (t.sync) sync(id);
}
addEventListener('hashchange', route);
addEventListener('online', syncAll);
document.addEventListener('visibilitychange', syncAll);
sheet.addEventListener('close', () => { if (current) soon(current.id); });
setInterval(syncAll, 30000);
addEventListener('scroll', () => { const m = $('#map'); document.body.classList.toggle('deep', !!m && scrollY > m.offsetHeight - 150); }, { passive: true });
// Appui sur l'onglet déjà ouvert : revient au début de cet écran.
document.addEventListener('click', (e) => {
  const tab = e.target.closest('.tabs a[aria-current]');
  if (!tab) return;
  e.preventDefault();
  if ($('#s2') && !$('#s2').hidden) $('#prev').click(); else scrollTo({ top: 0, behavior: 'smooth' });
});
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG' && !e.target.closest('#map')) { if (e.target.className === 'photo') e.target.remove(); else { const s = document.createElement('span'); s.className = 'ph'; e.target.replaceWith(s); } } }, true);
route();
syncAll();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
