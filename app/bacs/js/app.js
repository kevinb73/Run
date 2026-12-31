import { loadBase, loadPlaylists, loadConcerts, loadPodcasts, tracksOf, search, prefs, savePrefs, toggleFollow, cover, portrait, deezer, isKept, toggleKeep, unmissable, topMonth, followAll } from './base.js';
import { iso, day, dayTitle, fullDate, shortDate, clock, span, ago, gap } from './dates.js';
import { play, stop, previews, jsonp, onPlayer, now } from './player.js';

import { podcastUI } from './podcasts.js';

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
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
  ticket: '<path d="M3.5 7h17v3.2a1.8 1.8 0 0 0 0 3.6V17h-17v-3.2a1.8 1.8 0 0 0 0-3.6zM14.5 7v10"/>',
  pod: '<circle cx="12" cy="10" r="2.4"/><path d="M10.4 15h3.2l-.7 6h-1.8zM7.6 14.4a6 6 0 1 1 8.8 0M5 17.2a10 10 0 1 1 14 0"/>',
  list: '<path d="M4 6h16M4 11h16M4 16h7"/><path d="M15 14v6l5-3z"/>', find: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  chart: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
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

const keepBtn = (r, cls = 'keep') => `<button class="${cls}" data-keep="${r.id}" aria-pressed="${isKept(r.id)}" aria-label="Garder ${esc(r.t)} à écouter">${icon('mine')}</button>`;
const card = (r, lead) => `<div class="card${lead ? ' lead' : ''}"><a href="#/sortie/${r.id}">
  ${img(cover(r, lead ? 1000 : 500), 'cover')}
  <span class="t">${esc(r.t)}</span><span class="a">${names(r)}</span>
  <span class="m">${fresh(r)}${r.k === 'ep' ? 'EP, ' : ''}${r.n} titre${r.n > 1 ? 's' : ''}</span></a>${keepBtn(r)}</div>`;

const row = (r, date, rank) => `<li class="row">${rank ? `<b class="rank">${rank}</b>` : ''}
  <button class="pc" data-play="${r.id}" aria-label="Écouter un extrait de ${esc(r.t)}">${img(cover(r, 250), 'cover')}<i>${icon('play')}</i></button>
  <a class="txt" href="#/sortie/${r.id}"><span class="t">${esc(r.t)}</span><span class="a">${names(r)}</span>${date || isNew(r) ? `<span class="m">${fresh(r)}${date ? `${KINDS[r.k]}, ${shortDate(r.d)}` : ''}</span>` : ''}</a>
  ${date === 'garde' ? keepBtn(r, 'ib kept') : ''}<a class="dz" href="${deezer('album', r.id)}" target="_blank" rel="noopener" aria-label="Ouvrir ${esc(r.t)} sur Deezer">Deezer</a></li>`;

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
function pageFeed(cat) {
  if (cat && cat !== prefs.cat) { prefs.cat = cat; savePrefs(); }
  const all = base.sorties.filter((r) => r.c === prefs.cat && ofKind(r)), t = today();
  const next = all.filter((r) => r.d > t).reverse(), out = all.filter((r) => r.d <= t);
  const must = prefs.top ? [] : unmissable(base, prefs.cat, t, gap);
  view.innerHTML = `<header class="top"><div class="h"><h1>${CATS[prefs.cat]}</h1><a class="ib" href="#/recherche" aria-label="Rechercher">${icon('find')}</a></div>
    <p class="maj">Relevé ${ago(base.maj, Date.now())}</p><div class="bar">${kindTabs()}<button class="top30" data-top aria-pressed="${prefs.top}">${icon('chart')}Top du mois</button></div></header>
    ${must.length ? `<section class="next must"><h2>À ne pas rater</h2><div class="strip">${must.map((r) => `<a href="#/sortie/${r.id}">${img(cover(r, 250), 'cover')}<span class="t">${esc(r.t)}</span><span class="a">${names(r)}</span><span class="m">${KINDS[r.k]}, ${t === r.d ? "aujourd'hui" : gap(t, r.d) === 1 ? 'hier' : part(r.d, { weekday: 'long' })}</span></a>`).join('')}</div></section>` : ''}
    ${next.length && !prefs.top ? `<section class="next"><h2>À venir</h2><div class="strip">${next.slice(0, 20).map((r) => `<a href="#/sortie/${r.id}">${img(cover(r, 250), 'cover')}<b>${dayTitle(r.d, t) === 'Demain' ? 'Demain' : shortDate(r.d)}</b><span class="t">${esc(r.t)}</span><span class="a">${names(r)}</span></a>`).join('')}</div></section>` : ''}
    <div id="list"></div>`;
  if (prefs.top) {
    const best = topMonth(base, t, gap, (r) => r.c === prefs.cat && ofKind(r));
    $('#list').innerHTML = best.length ? `<section class="day"><h2>Les plus écoutés sur 30 jours</h2><p class="note">D'après la popularité de leurs titres sur Deezer. Une sortie toute fraîche met quelques jours à monter.</p><ul class="rows">${best.map((r, k) => row(r, true, k + 1)).join('')}</ul></section>` : empty('Classement en préparation', 'Il arrive avec le prochain relevé.');
  } else if (out.length) timeline($('#list'), out, prefs.kind === 'singles');
  else $('#list').innerHTML = empty('Rien pour le moment', 'Aucune sortie relevée dans cette catégorie.');
}

const releaseOf = (id) => base.byId.get(Number(id)) ?? prefs.garde.find((r) => r.id === Number(id));
async function pageRelease(id) {
  const r = releaseOf(id);
  if (!r) return view.innerHTML = backBar() + empty('Sortie introuvable', 'Elle a peut-être été retirée de Deezer.');
  const [first, ...rest] = r.a, known = (x) => base.artistes[x];
  const who = [first, ...rest].map((x, k) => known(x) ? `<a href="#/artiste/${x}">${esc(r.an[k])}</a>` : esc(r.an[k])).join(', ');
  const future = r.d > today();
  view.innerHTML = `${backBar(`${keepBtn(r, 'ib kept')}<button class="ib" data-share="${r.id}" aria-label="Partager">${icon('share')}</button>`)}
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
    <div id="live"></div>
    ${albums.length ? `<section class="day"><h2>Albums et EP</h2><div class="grid">${albums.map((r) => card(r)).join('')}</div></section>` : ''}
    ${singles.length ? `<section class="day"><h2>Singles</h2><ul class="rows">${singles.map((r) => row(r, true)).join('')}</ul></section>` : ''}`;
  const here = location.hash;
  getGigs().then((g) => { const l = upcoming(g).filter((c) => c.a.includes(Number(id))); if (l.length && location.hash === here) $('#live').innerHTML = `<section class="day"><h2>En concert en France</h2><ul class="rows gigs">${l.map((c) => gig(c, true)).join('')}</ul></section>`; }, () => {});
}

const artistRow = ([id, a]) => `<li class="row"><a class="pc" href="#/artiste/${id}" tabindex="-1" aria-hidden="true">${img(portrait(a), 'photo')}</a><a class="txt" href="#/artiste/${id}"><span class="t">${esc(a.n)}</span><span class="a">${CATS[a.c]}</span></a>${followBtn(id, a.n)}</li>`;
let query = '';
function pageSearch() {
  view.innerHTML = `${backBar()}<header class="top tight"><h1>Recherche</h1><input id="q" type="search" placeholder="Artiste, album, podcast" aria-label="Artiste, album ou podcast" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(query)}"></header><div id="res"></div><div id="respod"></div>`;
  const draw = () => {
    const q = query;
    if (!q.trim()) $('#respod').innerHTML = '';
    else pods.search(q).then((h) => { if (q === query && $('#respod')) $('#respod').innerHTML = h ? `<section class="day"><h2>Podcasts</h2><ul class="rows">${h}</ul></section>` : ''; }, () => {});
    const { artists, releases } = search(base, query);
    $('#res').innerHTML = !query.trim() ? `<section class="day"><h2>Les plus suivis</h2><ul class="rows">${Object.entries(base.artistes).filter(([, a]) => a.c === prefs.cat).sort((x, y) => y[1].g - x[1].g).slice(0, 12).map(artistRow).join('')}</ul></section>`
      : !artists.length && !releases.length ? empty('Aucun résultat en musique', 'La base couvre les sorties des douze derniers mois. Vérifie l\'orthographe ou essaie un seul mot.')
        : `${artists.length ? `<section class="day"><h2>Artistes</h2><ul class="rows">${artists.map(artistRow).join('')}</ul></section>` : ''}${releases.length ? `<section class="day"><h2>Sorties</h2><ul class="rows">${releases.map((r) => row(r, true)).join('')}</ul></section>` : ''}`;
    paintPlayer();
  };
  $('#q').addEventListener('input', (e) => { query = e.target.value; draw(); });
  draw();
}

function pageMine() {
  const ids = new Set(prefs.suivis), follow = prefs.onglet === 'suivis';
  const head = `<header class="top"><h1>Pour moi</h1><div class="bar"><div class="tabs" role="group" aria-label="Liste">${[['garde', 'À écouter'], ['suivis', 'Mes artistes']].map(([k, l]) => `<button data-mine="${k}" aria-pressed="${prefs.onglet === k}">${l}</button>`).join('')}</div></div></header>`;
  if (!follow) {
    view.innerHTML = head + (prefs.garde.length ? `<section class="day"><p class="note">${prefs.garde.length} sortie${prefs.garde.length > 1 ? 's' : ''} de côté. Touche le marque-page une fois l'écoute faite.</p><ul class="rows">${prefs.garde.map((r) => row(r, 'garde')).join('')}</ul></section>`
      : empty('Rien de côté', 'Touche le marque-page sur une pochette pour la retrouver ici plus tard.'));
    return;
  }
  const mine = Object.entries(base.artistes).filter(([id]) => ids.has(Number(id))).sort((x, y) => x[1].n.localeCompare(y[1].n, 'fr'));
  const rs = base.sorties.filter((r) => r.a.some((x) => ids.has(x)));
  view.innerHTML = `${head}${mine.length ? `<div class="strip faces">${mine.map(([id, a]) => `<a href="#/artiste/${id}">${img(portrait(a), 'photo')}<span class="t">${esc(a.n)}</span></a>`).join('')}</div>` : ''}
    <section class="day import">${prefs.profil ? `<p class="note">Relié au profil Deezer ${esc(prefs.profil.nom)} : tes nouveaux favoris sont ajoutés chaque jour. <button data-unlink>Détacher</button></p>`
      : `<h2>Reprendre tes favoris Deezer</h2><p class="note">Écris ton pseudo Deezer et choisis ton profil : tes artistes préférés seront suivis d'un coup.</p><form id="who"><input type="search" name="q" aria-label="Pseudo Deezer" placeholder="Ton pseudo Deezer" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn main">Chercher</button></form><div id="found" aria-live="polite"></div>`}</section>
    ${rs.length ? `<section class="day"><h2>Leurs sorties</h2><ul class="rows">${rs.slice(0, 100).map((r) => row(r, true)).join('')}</ul></section>` : ''}`;
  $('#who')?.addEventListener('submit', findProfile);
}
async function findProfile(e) {
  e.preventDefault();
  const q = e.target.q.value.trim(), out = $('#found'); if (!q) return;
  e.target.q.blur(); out.innerHTML = '<p class="wait">Recherche du profil</p>';
  try {
    // Un lien de profil ou un numéro marche aussi. Un lien court (link.deezer.com) ne peut pas être suivi depuis une page web.
    if (/link\.deezer|page\.link/.test(q)) { out.innerHTML = '<p class="wait">Ce lien court ne contient pas ton numéro de profil. Ouvre-le dans Safari, puis copie l\'adresse complète.</p>'; return; }
    const id = q.match(/(?:profile|user)\/(\d+)/)?.[1] ?? q.match(/^\d{4,}$/)?.[0];
    const users = id ? [await jsonp(`/user/${id}`)] : (await jsonp(`/search/user?q=${encodeURIComponent(q)}&limit=15`)).data;
    if (!out.isConnected) return;
    const many = users.length >= 15 ? '<p class="note">Beaucoup de profils portent ce nom. Si le tien n\'est pas là, colle ici le lien complet de ton profil ou son numéro.</p>' : '';
    out.innerHTML = users.length ? `${many}<ul class="rows">${users.map((u) => `<li class="row"><span class="pc">${img(u.picture_medium?.startsWith('https://') ? esc(u.picture_medium) : '', 'photo')}</span><span class="txt"><span class="t">${esc(u.name)}</span><a class="a" href="${deezer('profile', Number(u.id))}" target="_blank" rel="noopener">Voir le profil</a></span><button class="btn" data-profile="${Number(u.id)}" data-name="${esc(u.name)}">C'est moi</button></li>`).join('')}</ul>`
      : '<p class="wait">Aucun profil à ce nom. Le pseudo exact est affiché sur ton profil Deezer.</p>';
  } catch { if (out.isConnected) out.innerHTML = '<p class="wait">Deezer ne répond pas. Réessaie dans un instant.</p>'; }
}
async function favourites(id) {
  const ids = [];
  for (let index = 0; index < 5000; index += 100) { const j = await jsonp(`/user/${id}/artists?limit=100&index=${index}`); ids.push(...j.data.map((a) => a.id)); if (!j.next) break; }
  return ids;
}
async function importFrom(id, name) {
  toast('Lecture de tes favoris');
  let ids; try { ids = await favourites(id); } catch { return toast('Favoris illisibles : ton profil Deezer est peut-être privé.'); }
  if (!ids.length) return toast('Aucun artiste favori visible sur ce profil.');
  prefs.profil = { id, nom: name, le: today(), vus: [] };
  const n = followAll(base, ids); route(true);
  const all = ids.filter((x) => base.artistes[x]).length;
  toast(all ? `${n} artiste${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} sur ${ids.length} favoris.` : `Aucun de tes ${ids.length} favoris n'a sorti de rap ou de reggaeton cette année.`);
}

const MIX = { mix: 'Mélange', rap: 'Rap', reggaeton: 'Reggaeton' };
const mixTabs = () => `<div class="bar"><div class="tabs" role="group" aria-label="Style">${Object.entries(MIX).map(([k, l]) => `<button data-mix="${k}" aria-pressed="${prefs.mix === k}">${l}</button>`).join('')}</div></div>`;
const total = (ts) => `${ts.length} titres, ${span(ts.reduce((n, t) => n + t.m, 0))}`;
const mosaic = (ts, size) => `<span class="mosaic">${[...new Map(ts.map((t) => [t.i, t])).values()].slice(0, 4).map((t) => img(cover(t, size), 'cover', true)).join('')}</span>`;
let lists = null;
async function withLists(draw) {
  const here = location.hash;
  if (!lists) {
    view.innerHTML = '<p class="boot">Chargement des playlists</p>';
    try { lists = await loadPlaylists(); } catch { if (location.hash === here) view.innerHTML = `<header class="top"><h1>Playlists</h1></header>${empty('Playlists indisponibles', 'Elles se chargeront dès que la connexion revient.')}`; return; }
    if (location.hash !== here) return;
  }
  draw(); paintPlayer();
}
function pagePlaylists() {
  return withLists(() => {
    view.innerHTML = `<header class="top"><h1>Playlists</h1>${mixTabs()}</header><div class="pls">${lists.listes.map((l) => { const ts = l.versions[prefs.mix].titres;
      return `<a class="pl" href="#/playlist/${l.id}">${mosaic(ts, 250)}<span class="x"><span class="t">${esc(l.nom)}</span><span class="a">${esc(l.desc)}</span><span class="m">${total(ts)}</span></span></a>`; }).join('')}</div>`;
  });
}
function pagePlaylist(id) {
  return withLists(() => {
    const l = lists.listes.find((x) => x.id === id);
    if (!l) return view.innerHTML = backBar() + empty('Playlist introuvable', 'Elle a peut-être changé de nom.');
    const v = l.versions[prefs.mix], ts = v.titres;
    view.innerHTML = `${backBar()}<article class="sheet"><div class="side">${mosaic(ts, 500)}</div><div class="body"><h1>${esc(l.nom)}</h1><p class="facts">${esc(l.desc)}<br>${total(ts)}</p>
      <div class="acts">${v.deezer ? `<a class="btn main" href="${deezer('playlist', Number(v.deezer))}" target="_blank" rel="noopener">Lancer sur Deezer</a>` : `<button class="btn main" data-copy="${esc(id)}">Copier la liste</button>`}</div><div id="how"></div>${mixTabs()}
      <ol class="tracks mixed">${ts.map((t) => `<li><button class="tr" data-track="${t.id}" data-alb="${t.alb}" data-title="${esc(t.t)}" data-artist="${esc(t.an)}"><span class="pc">${img(cover(t, 250), 'cover')}<i>${icon('play')}</i></span><span class="two"><span class="t">${esc(t.t)}</span><span class="a">${esc(t.an)}</span></span></button><a class="dz" href="${deezer('track', t.id)}" target="_blank" rel="noopener" aria-label="Ouvrir ${esc(t.t)} sur Deezer">Deezer</a></li>`).join('')}</ol></div></article>`;
  });
}

// ---------- Concerts ----------
let gigs = null, hasGigs = false; // l'onglet n'apparaît que si des dates ont été relevées
const getGigs = () => gigs ??= loadConcerts().catch((e) => { gigs = null; throw e; });
const upcoming = (g) => g.concerts.filter((c) => c.d >= today());
const part = (d, o) => new Intl.DateTimeFormat('fr-FR', o).format(day(d));
const STATE = { reporte: () => 'Reporté', ferme: () => 'Vente fermée', bientot: (c) => `En vente le ${shortDate(c.o)}` };
const gig = (c, short) => `<li class="row gig"><time datetime="${c.d}"><b>${Number(c.d.slice(8))}</b><span>${part(c.d, short ? { month: 'short' } : { weekday: 'short' })}</span></time>
  <div class="txt"><span class="t">${base.artistes[c.a[0]] && !c.t ? `<a href="#/artiste/${c.a[0]}">${esc(c.an.join(', '))}</a>` : esc(c.t ?? c.an.join(', '))}</span><span class="a">${c.t ? `${esc(c.an.join(', '))}, ` : ''}${esc(c.v)}</span><span class="m">${esc(c.s)}${c.h ? `, ${c.h.replace(':', ' h ')}` : ''}${c.e ? `<em>${STATE[c.e](c)}</em>` : ''}</span></div>
  <a class="dz" href="${esc(c.u)}" target="_blank" rel="noopener" aria-label="Billets pour ${esc(c.t ?? c.an[0])}, ${esc(c.v)}, ${shortDate(c.d)}">Billets</a></li>`;
async function pageConcerts() {
  const here = location.hash, head = '<header class="top"><h1>Concerts</h1>';
  view.innerHTML = `${head}</header><p class="wait pad">Chargement des dates</p>`;
  let g; try { g = await getGigs(); } catch { if (location.hash === here) view.innerHTML = `${head}</header>${empty('Dates indisponibles', 'Elles se chargeront dès que la connexion revient.')}`; return; }
  if (location.hash !== here) return;
  const all = upcoming(g), mine = new Set(prefs.suivis), S = { tout: 'Tout', rap: 'Rap', reggaeton: 'Reggaeton', suivis: 'Suivis' };
  const scene = all.filter((c) => prefs.scene === 'tout' || (prefs.scene === 'suivis' ? c.a.some((x) => mine.has(x)) : c.c.includes(prefs.scene)));
  const towns = [...Map.groupBy(all, (c) => c.v)].filter(([v]) => v).sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0], 'fr'));
  if (!towns.some(([v]) => v === prefs.ville)) prefs.ville = '';
  const list = scene.filter((c) => !prefs.ville || c.v === prefs.ville);
  view.innerHTML = `${head}<div class="bar"><div class="tabs" role="group" aria-label="Style">${Object.entries(S).map(([k, l]) => `<button data-scene="${k}" aria-pressed="${prefs.scene === k}">${l}</button>`).join('')}</div></div>
    <select id="town" aria-label="Ville"><option value="">Toute la France</option>${towns.map(([v, l]) => `<option ${v === prefs.ville ? 'selected' : ''} value="${esc(v)}">${esc(v)} (${l.length})</option>`).join('')}</select></header>
    <div id="list">${list.length ? [...Map.groupBy(list, (c) => c.d.slice(0, 7))].map(([m, l]) => `<section class="day"><h2>${part(`${m}-01`, { month: 'long', year: 'numeric' }).replace(/^./, (x) => x.toUpperCase())}</h2><ul class="rows gigs">${l.map((c) => gig(c)).join('')}</ul></section>`).join('')
      : prefs.scene === 'suivis' && !mine.size ? empty('Tu ne suis encore personne', 'Suis des artistes pour retrouver leurs dates ici.') : empty('Aucune date', prefs.ville ? 'Essaie une autre ville ou toute la France.' : 'Aucun concert annoncé pour cette sélection.')}</div>
    <p class="wait pad">Dates et billets : Ticketmaster. Un concert vendu uniquement ailleurs peut manquer.</p>`;
  $('#town').addEventListener('change', (e) => { prefs.ville = e.target.value; savePrefs(); route(true); });
}

const backBar = (extra = '') => `<div class="backbar"><button class="ib" data-back aria-label="Retour">${icon('back')}</button>${extra}</div>`;

const pods = podcastUI({ $, view, esc, img, icon, empty, backBar, toast: (s) => toast(s), route: (k) => route(k), load: loadPodcasts });

// ---------- Navigation ----------
const scrolls = {}; let current = null, depth = 0;
function paintNav() {
  const page = location.hash.split('/')[1] || prefs.cat;
  $('#nav').innerHTML = `<a class="logo" href="#/">Bacs</a>${[['rap', 'Rap', 'mic'], ['reggaeton', 'Reggaeton', 'sun'], ['playlists', 'Playlists', 'list'], ['podcasts', 'Podcasts', 'pod'], ['concerts', 'Concerts', 'ticket'], ['suivis', 'Pour moi', 'mine']].filter(([p]) => p !== 'concerts' || hasGigs).map(([p, l, i]) => `<a href="#/${p}" ${page === p ? 'aria-current="page"' : ''}>${icon(i)}<span>${l}</span></a>`).join('')}`;
}
function route(keep) {
  const [, asked, id] = location.hash.split('/'), page = asked || prefs.cat; // l'app rouvre sur le dernier univers consulté
  if (current !== null && current !== location.hash) { scrolls[current] = scrollY; depth++; }
  const back = scrolls[location.hash]; current = location.hash;
  ({ sortie: pageRelease, artiste: pageArtist, recherche: pageSearch, suivis: pageMine, playlists: pagePlaylists, playlist: pagePlaylist, concerts: pageConcerts, podcasts: pods.page, podcast: pods.show, episode: pods.episode }[page] ?? (() => pageFeed(CATS[page] ? page : null)))(id);
  paintNav();
  const title = view.querySelector('.sheet h1, .artist h1')?.textContent; document.title = title ? `${title} · Bacs` : 'Bacs';
  if (!keep) scrollTo(0, ['rap', 'reggaeton', 'playlists', 'podcasts', 'concerts', 'recherche', 'suivis'].includes(page) ? back ?? 0 : 0);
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
    <a class="txt" ${base.byId.has(t.album.id) ? `href="#/sortie/${t.album.id}"` : ''}><span class="t">${esc(t.title)}</span><span class="a">${now.loading ? 'Chargement' : 'Extrait'}, ${esc(t.artist)}</span></a>
    <a class="dz" href="${t.id ? deezer('track', t.id) : deezer('album', t.album.id)}" target="_blank" rel="noopener">Deezer</a><button class="ib" data-stop aria-label="Fermer l'extrait">${icon('close')}</button>`;
  p.style.setProperty('--at', now.at);
}
onPlayer(paintPlayer);

let toastT;
function toast(s) { const t = $('#toast'); t.textContent = s; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2800); }
const listen = async (track) => { if (!await play(track)) toast('Pas d\'extrait disponible pour ce titre.'); };

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (pods.click(d, b)) return;
  if (d.keep) {
    const r = releaseOf(d.keep) ?? null, on = r && toggleKeep(r);
    for (const x of document.querySelectorAll(`[data-keep="${d.keep}"]`)) x.setAttribute('aria-pressed', !!on);
    toast(on ? 'Gardé dans « À écouter ».' : 'Retiré de « À écouter ».');
    if (!on && location.hash === '#/suivis') route(true);
  }
  else if ('top' in d) { prefs.top = !prefs.top; savePrefs(); pageFeed(); scrollTo(0, 0); paintPlayer(); }
  else if (d.mine) { prefs.onglet = d.mine; savePrefs(); route(true); scrollTo(0, 0); }
  else if (d.profile) importFrom(Number(d.profile), d.name);
  else if ('unlink' in d) { prefs.profil = null; savePrefs(); route(true); }
  else if (d.kind) { prefs.kind = d.kind; savePrefs(); pageFeed(); scrollTo(0, 0); paintPlayer(); }
  else if ('back' in d) { if (depth > 0) history.back(); else location.hash = '#/'; }
  else if (d.play) { const r = releaseOf(d.play); listen({ id: 0, title: r.t, artist: r.an[0], album: r }); }
  else if (d.alb) listen({ id: Number(d.track), title: d.title, artist: d.artist, album: { id: Number(d.alb) } });
  else if (d.scene) { prefs.scene = d.scene; savePrefs(); route(); scrollTo(0, 0); }
  else if (d.mix) { prefs.mix = d.mix; savePrefs(); const y = scrollY; route(true); scrollTo(0, y); }
  else if (d.copy) {
    const text = lists.listes.find((l) => l.id === d.copy).versions[prefs.mix].titres.map((t) => `${t.an.split(', ')[0]} - ${t.t}`).join('\n');
    navigator.clipboard?.writeText(text).then(() => {
      toast('Liste copiée.');
      if ($('#how')) $('#how').innerHTML = `<ol class="how"><li>Ouvre <a href="https://www.tunemymusic.com/fr/transfer/freetext-to-deezer" target="_blank" rel="noopener">TuneMyMusic</a>, un site indépendant qui crée la playlist sur ton compte.</li><li>Colle la liste dans la zone de texte.</li><li>Choisis Deezer, connecte-toi et lance le transfert.</li></ol>`;
    }, () => toast('Copie impossible.'));
  }
  else if (d.track) { const r = releaseOf(d.of); listen({ id: Number(d.track), title: d.title, artist: r.an[0], album: r }); }
  else if ('toggle' in d) { if (now.track) listen(now.track); }
  else if ('stop' in d) stop();
  else if (d.follow) {
    const on = toggleFollow(d.follow), n = base.artistes[d.follow].n;
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${on ? 'Ne plus suivre' : 'Suivre'} ${n}`); b.textContent = on ? 'Suivi' : 'Suivre';
  } else if (d.share) {
    const r = releaseOf(d.share), url = deezer('album', r.id);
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
  getGigs().then((g) => { hasGigs = upcoming(g).length > 0; if (hasGigs) paintNav(); }, () => {});
  // Les favoris ajoutés sur Deezer depuis la dernière fois rejoignent les artistes suivis.
  if (prefs.profil && prefs.profil.le !== today()) favourites(prefs.profil.id).then((ids) => { prefs.profil.le = today(); followAll(base, ids); }, () => {});
}
addEventListener('hashchange', () => base && route());
// L'app installée reste ouverte des jours : au retour, on recharge la base si elle a plus d'une heure.
let loadedAt = Date.now();
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !base || Date.now() - loadedAt < 36e5) return;
  loadedAt = Date.now(); gigs = null; pods.forget();
  try { const b = await loadBase(); if (b.maj !== base.maj) { base = b; prefs.visite = b.maj; savePrefs(); if (!/sortie|recherche/.test(location.hash)) route(true); } } catch { /* on garde la base affichée */ }
});
history.scrollRestoration = 'manual';
start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
