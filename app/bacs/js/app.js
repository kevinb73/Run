import { loadBase, tracksOf, search, prefs, savePrefs, toggleFollow, cover, portrait, deezer } from './base.js';
import { iso, dayTitle, fullDate, shortDate, clock, span, ago, gap } from './dates.js';
import { play, stop, previews, onPlayer, now } from './player.js';

const $ = (s) => document.querySelector(s);
const view = $('#view');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const CATS = { rap: 'Rap français', reggaeton: 'Reggaeton' };
const KINDS = { album: 'Album', ep: 'EP', single: 'Single' };
const I = {
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>',
  pause: '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  share: '<path d="M12 15V3.5M8 7l4-4 4 4M5 12v8h14v-8"/>',
  bin: '<path d="M4 10h16v10H4zM6 7h12M8 4h8"/>', find: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  mine: '<path d="M6 3.5h12V21l-6-4.5L6 21z"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const today = () => iso(new Date());

let base = null;
const lastVisit = prefs.visite;
const isNew = (r) => lastVisit && r.s > lastVisit && Math.abs(gap(today(), r.d)) <= 10;

// ---------- Morceaux d'interface ----------
const img = (src, cls, eager) => src ? `<img class="${cls}" src="${src}" alt="" ${eager ? '' : 'loading="lazy"'} decoding="async">` : `<span class="${cls} vide"></span>`;
const names = (r) => esc(r.an.join(', '));
const fresh = (r) => isNew(r) ? '<span class="neuf">Nouveau</span>' : '';

const card = (r, lead) => `<a class="card${lead ? ' lead' : ''}" href="#/sortie/${r.id}">
  ${img(cover(r, lead ? 1000 : 500), 'cover')}
  <span class="t">${esc(r.t)}</span><span class="a">${names(r)}</span>
  <span class="m">${fresh(r)}${r.k === 'ep' ? 'EP, ' : ''}${r.n} titre${r.n > 1 ? 's' : ''}</span></a>`;

const row = (r, date) => `<li class="row">
  <button class="pc" data-play="${r.id}" aria-label="Écouter un extrait de ${esc(r.t)}">${img(cover(r, 250), 'cover')}<i>${icon('play')}</i></button>
  <a class="txt" href="#/sortie/${r.id}"><span class="t">${esc(r.t)}</span><span class="a">${names(r)}</span>${date || isNew(r) ? `<span class="m">${fresh(r)}${date ? `${KINDS[r.k]}, ${shortDate(r.d)}` : ''}</span>` : ''}</a>
  <a class="dz" href="${deezer('album', r.id)}" target="_blank" rel="noopener" aria-label="Ouvrir ${esc(r.t)} sur Deezer">Deezer</a></li>`;

const followBtn = (id, name) => {
  const on = prefs.suivis.includes(Number(id));
  return `<button class="btn follow" data-follow="${id}" aria-pressed="${on}" aria-label="${on ? 'Ne plus suivre' : 'Suivre'} ${esc(name)}">${on ? 'Suivi' : 'Suivre'}</button>`;
};

/** Sorties regroupées par jour, ajoutées au fil du défilement. */
function timeline(el, list, asRows) {
  const days = [...Map.groupBy(list, (r) => r.d)];
  let i = 0;
  const more = () => {
    let count = 0, html = '';
    while (i < days.length && count < 40) {
      const [d, rs] = days[i++]; count += rs.length;
      html += `<section class="day"><h2>${dayTitle(d, today())}</h2>${asRows ? `<ul class="rows">${rs.map((r) => row(r)).join('')}</ul>`
        : `<div class="grid${rs.length === 1 ? ' solo' : ''}">${rs.map((r, k) => card(r, k === 0 && rs.length > 2)).join('')}</div>`}</section>`;
    }
    el.insertAdjacentHTML('beforeend', html); paintPlayer();
  };
  more();
  const end = document.createElement('div'); el.after(end);
  const io = new IntersectionObserver((es) => { if (!es[0].isIntersecting) return; if (i >= days.length) return io.disconnect(); more(); io.unobserve(end); io.observe(end); }, { rootMargin: '1200px' });
  io.observe(end);
}

const kindTabs = () => `<div class="tabs" role="group" aria-label="Format">
  ${[['albums', 'Albums et EP'], ['singles', 'Singles']].map(([k, l]) => `<button data-kind="${k}" aria-pressed="${prefs.kind === k}">${l}</button>`).join('')}</div>`;
const ofKind = (r) => (r.k === 'single') === (prefs.kind === 'singles');
const empty = (t, p) => `<div class="empty"><h2>${t}</h2><p>${p}</p></div>`;

// ---------- Pages ----------
function pageFeed() {
  const all = base.sorties.filter((r) => r.c === prefs.cat && ofKind(r)), t = today();
  const next = all.filter((r) => r.d > t).reverse(), out = all.filter((r) => r.d <= t);
  view.innerHTML = `<header class="top"><h1 class="cats">${Object.entries(CATS).map(([k, l]) => `<button data-cat="${k}" aria-pressed="${prefs.cat === k}">${l}</button>`).join(' ')}</h1>
    <div class="bar">${kindTabs()}<span class="maj">Relevé ${ago(base.maj, Date.now())}</span></div></header>
    ${next.length ? `<section class="next"><h2>À venir</h2><div class="strip">${next.slice(0, 20).map((r) => `<a href="#/sortie/${r.id}">${img(cover(r, 250), 'cover')}<b>${dayTitle(r.d, t) === 'Demain' ? 'Demain' : shortDate(r.d)}</b><span class="t">${esc(r.t)}</span><span class="a">${names(r)}</span></a>`).join('')}</div></section>` : ''}
    <div id="list"></div>`;
  if (out.length) timeline($('#list'), out, prefs.kind === 'singles');
  else $('#list').innerHTML = empty('Rien pour le moment', 'Aucune sortie relevée dans cette catégorie.');
}

async function pageRelease(id) {
  const r = base.byId.get(Number(id));
  if (!r) return view.innerHTML = backBar() + empty('Sortie introuvable', 'Elle a peut-être été retirée de Deezer.');
  const [first, ...rest] = r.a, known = (x) => base.artistes[x];
  const who = [first, ...rest].map((x, k) => known(x) ? `<a href="#/artiste/${x}">${esc(r.an[k])}</a>` : esc(r.an[k])).join(', ');
  const future = r.d > today();
  view.innerHTML = `${backBar(`<button class="ib" data-share="${r.id}" aria-label="Partager">${icon('share')}</button>`)}
    <article class="sheet"><div class="side">${img(cover(r, 1000), 'cover', true)}</div><div class="body">
      <h1>${esc(r.t)}</h1><p class="who">${who}</p>
      <p class="facts">${KINDS[r.k]}, ${r.n} titre${r.n > 1 ? 's' : ''}${r.m ? `, ${span(r.m)}` : ''}<br>${future ? 'Sort le' : 'Sorti le'} ${fullDate(r.d)}${r.l ? `<br>${esc(r.l)}` : ''}</p>
      <div class="acts"><a class="btn main" href="${deezer('album', r.id)}" target="_blank" rel="noopener">${future ? 'Voir sur Deezer' : 'Écouter sur Deezer'}</a>${known(first) ? followBtn(first, r.an[0]) : ''}</div>
      <ol class="tracks" id="tracks"><li class="wait">Chargement des titres</li></ol></div></article>
    ${moreFrom(first, r.id)}`;
  previews(r.id).catch(() => {}); // prêts avant le premier appui
  let list; try { list = await tracksOf(r); } catch { list = null; }
  const el = $('#tracks'); if (!el || location.hash !== `#/sortie/${id}`) return;
  el.innerHTML = list?.length ? list.map(([tid, t, s, x], k) => `<li><button class="tr" data-track="${tid}" data-of="${r.id}" data-title="${esc(t)}"><span class="no"><b>${k + 1}</b><i>${icon('play')}</i></span><span class="t">${esc(t)}${x ? ' <abbr title="Paroles explicites">E</abbr>' : ''}</span><span class="m">${s ? clock(s) : ''}</span></button><a class="dz" href="${deezer('track', tid)}" target="_blank" rel="noopener" aria-label="Ouvrir ${esc(t)} sur Deezer">Deezer</a></li>`).join('')
    : `<li class="wait">${list ? 'La liste des titres n\'est pas encore publiée.' : 'Titres indisponibles hors connexion.'}</li>`;
  paintPlayer();
}
function moreFrom(id, except) {
  const rs = base.sorties.filter((x) => x.a[0] === id && x.id !== except).slice(0, 6);
  return rs.length ? `<section class="day plus"><h2>Aussi de ${esc(base.artistes[id].n)}</h2><ul class="rows">${rs.map((x) => row(x, true)).join('')}</ul></section>` : '';
}

function pageArtist(id) {
  const a = base.artistes[id];
  if (!a) return view.innerHTML = backBar() + empty('Artiste introuvable', 'Aucune sortie relevée pour cet artiste.');
  const rs = base.sorties.filter((r) => r.a.includes(Number(id)));
  const albums = rs.filter((r) => r.k !== 'single'), singles = rs.filter((r) => r.k === 'single');
  view.innerHTML = `${backBar()}<header class="artist">${img(portrait(a, 500), 'photo', true)}<div><h1>${esc(a.n)}</h1>
    <p class="facts">${CATS[a.c]}, ${new Intl.NumberFormat('fr-FR').format(a.g)} fans sur Deezer</p>
    <div class="acts"><a class="btn main" href="${deezer('artist', id)}" target="_blank" rel="noopener">Voir sur Deezer</a>${followBtn(id, a.n)}</div></div></header>
    ${albums.length ? `<section class="day"><h2>Albums et EP</h2><div class="grid">${albums.map((r) => card(r)).join('')}</div></section>` : ''}
    ${singles.length ? `<section class="day"><h2>Singles</h2><ul class="rows">${singles.map((r) => row(r, true)).join('')}</ul></section>` : ''}`;
}

const artistRow = ([id, a]) => `<li class="row"><a class="pc" href="#/artiste/${id}" tabindex="-1" aria-hidden="true">${img(portrait(a), 'photo')}</a><a class="txt" href="#/artiste/${id}"><span class="t">${esc(a.n)}</span><span class="a">${CATS[a.c]}</span></a>${followBtn(id, a.n)}</li>`;
let query = '';
function pageSearch() {
  view.innerHTML = `<header class="top"><h1>Recherche</h1><input id="q" type="search" placeholder="Artiste, album ou single" aria-label="Artiste, album ou single" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(query)}"></header><div id="res"></div>`;
  const draw = () => {
    const { artists, releases } = search(base, query);
    $('#res').innerHTML = !query.trim() ? `<section class="day"><h2>Les plus suivis</h2><ul class="rows">${Object.entries(base.artistes).filter(([, a]) => a.c === prefs.cat).sort((x, y) => y[1].g - x[1].g).slice(0, 12).map(artistRow).join('')}</ul></section>`
      : !artists.length && !releases.length ? empty('Aucun résultat', 'La base couvre les sorties des douze derniers mois. Vérifie l\'orthographe ou essaie un seul mot.')
        : `${artists.length ? `<section class="day"><h2>Artistes</h2><ul class="rows">${artists.map(artistRow).join('')}</ul></section>` : ''}${releases.length ? `<section class="day"><h2>Sorties</h2><ul class="rows">${releases.map((r) => row(r, true)).join('')}</ul></section>` : ''}`;
    paintPlayer();
  };
  $('#q').addEventListener('input', (e) => { query = e.target.value; draw(); });
  draw();
}

function pageMine() {
  const ids = new Set(prefs.suivis), t = today();
  const mine = Object.entries(base.artistes).filter(([id]) => ids.has(Number(id))).sort((x, y) => x[1].n.localeCompare(y[1].n, 'fr'));
  const rs = base.sorties.filter((r) => r.a.some((x) => ids.has(x)));
  view.innerHTML = `<header class="top"><h1>Mes artistes</h1></header>${!ids.size ? `${empty('Personne pour l\'instant', 'Suis un artiste depuis sa page ou une sortie : tout ce qu\'il publie arrivera ici, albums et singles réunis.')}<p class="center"><a class="btn main" href="#/recherche">Trouver un artiste</a></p>`
    : `<div class="strip faces">${mine.map(([id, a]) => `<a href="#/artiste/${id}">${img(portrait(a), 'photo')}<span class="t">${esc(a.n)}</span></a>`).join('')}</div>
    ${rs.length ? `<section class="day"><h2>Leurs sorties</h2><ul class="rows">${rs.slice(0, 100).map((r) => row(r, true)).join('')}</ul></section>` : ''}`}`;
}

const backBar = (extra = '') => `<div class="backbar"><button class="ib" data-back aria-label="Retour">${icon('back')}</button>${extra}</div>`;

// ---------- Navigation ----------
const scrolls = {}; let current = null, depth = 0;
function route(keep) {
  const [, page = '', id] = location.hash.split('/');
  if (current !== null && current !== location.hash) { scrolls[current] = scrollY; depth++; }
  const back = scrolls[location.hash]; current = location.hash;
  ({ sortie: pageRelease, artiste: pageArtist, recherche: pageSearch, suivis: pageMine }[page] ?? pageFeed)(id);
  $('#nav').innerHTML = `<a class="logo" href="#/">Bacs</a>${[['', 'Sorties', 'bin'], ['recherche', 'Recherche', 'find'], ['suivis', 'Mes artistes', 'mine']].map(([p, l, i]) => `<a href="#/${p}" ${page === p ? 'aria-current="page"' : ''}>${icon(i)}<span>${l}</span></a>`).join('')}`;
  const title = view.querySelector('.sheet h1, .artist h1')?.textContent; document.title = title ? `${title} · Bacs` : 'Bacs';
  if (!keep) scrollTo(0, ['', 'recherche', 'suivis'].includes(page) ? back ?? 0 : 0);
  paintPlayer();
}

function paintPlayer() {
  const p = $('#player'), t = now.track;
  p.hidden = !t; document.body.classList.toggle('sounding', !!t);
  for (const b of document.querySelectorAll('[data-play],[data-track]')) {
    const on = t && (b.dataset.track ? Number(b.dataset.track) === t.id : !t.id && Number(b.dataset.play) === t.album.id);
    b.classList.toggle('on', !!on); const i = b.querySelector('i'); if (i) i.innerHTML = icon(on && (now.playing || now.loading) ? 'pause' : 'play');
  }
  if (!t) return;
  p.innerHTML = `<button class="ib" data-toggle aria-label="${now.playing ? 'Pause' : 'Lecture'}">${icon(now.playing || now.loading ? 'pause' : 'play')}</button>
    <a class="txt" href="#/sortie/${t.album.id}"><span class="t">${esc(t.title)}</span><span class="a">${now.loading ? 'Chargement' : 'Extrait'}, ${esc(t.artist)}</span></a>
    <a class="dz" href="${t.id ? deezer('track', t.id) : deezer('album', t.album.id)}" target="_blank" rel="noopener">Deezer</a><button class="ib" data-stop aria-label="Fermer l'extrait">${icon('close')}</button>`;
  p.style.setProperty('--at', now.at);
}
onPlayer(paintPlayer);

let toastT;
function toast(s) { const t = $('#toast'); t.textContent = s; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2800); }
const listen = async (track) => { if (!await play(track)) toast('Pas d\'extrait disponible pour ce titre.'); };

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.cat) { prefs.cat = d.cat; savePrefs(); pageFeed(); scrollTo(0, 0); paintPlayer(); }
  else if (d.kind) { prefs.kind = d.kind; savePrefs(); pageFeed(); scrollTo(0, 0); paintPlayer(); }
  else if ('back' in d) { if (depth > 0) history.back(); else location.hash = '#/'; }
  else if (d.play) { const r = base.byId.get(Number(d.play)); listen({ id: 0, title: r.t, artist: r.an[0], album: r }); }
  else if (d.track) { const r = base.byId.get(Number(d.of)); listen({ id: Number(d.track), title: d.title, artist: r.an[0], album: r }); }
  else if ('toggle' in d) { if (now.track) listen(now.track); }
  else if ('stop' in d) stop();
  else if (d.follow) {
    const on = toggleFollow(d.follow), n = base.artistes[d.follow].n;
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${on ? 'Ne plus suivre' : 'Suivre'} ${n}`); b.textContent = on ? 'Suivi' : 'Suivre';
  } else if (d.share) {
    const r = base.byId.get(Number(d.share)), url = deezer('album', r.id);
    if (navigator.share) navigator.share({ title: `${r.an[0]}, ${r.t}`, url }).catch(() => {});
    else navigator.clipboard?.writeText(url).then(() => toast('Lien copié.'), () => toast('Copie impossible.'));
  } else if ('retry' in d) start();
});
// Une pochette qui ne charge pas laisse un carré neutre plutôt qu'une icône cassée.
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') { const s = document.createElement('span'); s.className = `${e.target.className} vide`; e.target.replaceWith(s); } }, true);

async function start() {
  view.innerHTML = '<p class="boot">Chargement des sorties</p>';
  try { base = await loadBase(); } catch { view.innerHTML = `${empty('Pas de connexion', 'Impossible de charger les sorties.')}<p class="center"><button class="btn main" data-retry>Réessayer</button></p>`; return; }
  prefs.visite = base.maj; savePrefs();
  route();
}
addEventListener('hashchange', () => base && route());
// L'app installée reste ouverte des jours : au retour, on recharge la base si elle a plus d'une heure.
let loadedAt = Date.now();
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !base || Date.now() - loadedAt < 36e5) return;
  loadedAt = Date.now();
  try { const b = await loadBase(); if (b.maj !== base.maj) { base = b; prefs.visite = b.maj; savePrefs(); if (!/sortie|recherche/.test(location.hash)) route(true); } } catch { /* on garde la base affichée */ }
});
history.scrollRestoration = 'manual';
start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
