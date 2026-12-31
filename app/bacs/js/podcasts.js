// Onglet Podcasts. Les choix (nouveaux, pépites, top) sont des fonctions pures ; l'affichage reçoit ses outils de app.js.
import { prefs, savePrefs, norm } from './base.js';
import { iso, dayTitle, shortDate, fullDate, span } from './dates.js';

export const THEMES = { crime: 'True crime', tech: 'Tech', societe: 'Société', histoire: 'Histoire', humour: 'Humour', business: 'Business', science: 'Science', sante: 'Santé et bien-être', sport: 'Sport', actu: 'Actualité', savoirs: 'Savoirs', arts: 'Arts et culture', fiction: 'Fiction', loisirs: 'Loisirs', cine: 'Ciné et séries', musique: 'Musique' };
const FAVORIS = ['crime', 'tech'];
const LONG = 600; // sous dix minutes, trop court pour un trajet

export const themeOf = (p) => Object.entries(p.r).sort((a, b) => a[1] - b[1])[0]?.[0];
const best = (p) => Math.min(201, ...Object.values(p.r));
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
const inTheme = (theme) => (p) => !theme || p.r[theme];

/** Derniers épisodes : un par podcast et par jour, podcasts suivis d'abord, puis les mieux classés. */
export function newest(pods, theme, followed, now, days = 10, perDay = 20, outsiders = 8) {
  const mine = new Set(followed), rows = [];
  for (const p of pods.filter(inTheme(theme))) {
    const seen = new Set();
    for (const e of p.e) {
      const d = iso(new Date(e.d));
      if (now - Date.parse(e.d) > days * 864e5 || seen.has(d) || (e.m && e.m < LONG && !mine.has(p.id))) continue;
      seen.add(d); rows.push({ p, e, d });
    }
  }
  const rank = ({ p }) => (mine.has(p.id) ? -1000 : 0) + (theme ? p.r[theme] : best(p) + (p.g ?? 250) / 4);
  return [...Map.groupBy(rows, (r) => r.d)].sort((a, b) => b[0].localeCompare(a[0])).map(([d, l]) => {
    // Les mieux classés, plus quelques pépites : sinon les grosses radios prennent toute la place.
    l.sort((a, b) => rank(a) - rank(b));
    const lead = l.slice(0, perDay - outsiders), rest = l.slice(perDay - outsiders);
    return [d, [...lead, ...rest.filter((x) => x.p.o).slice(0, outsiders)]];
  });
}
export const top = (pods, theme) => pods.filter((p) => theme ? p.r[theme] : p.g).sort((a, b) => theme ? a.r[theme] - b.r[theme] : a.g - b.g).slice(0, 100);

/** Pépites : la sélection tourne chaque jour, sans perdre de vue le classement. Sans thème choisi, une sur trois est true crime ou tech. */
export function gems(pods, theme, followed, day, n = 30) {
  const mine = new Set(followed), score = (p) => (theme ? p.r[theme] : best(p)) / 200 * .6 + hash(`${p.id}${day}`) - Math.min(p.j ?? 0, 60) / 200;
  const l = pods.filter((p) => p.o && !mine.has(p.id)).filter(inTheme(theme)).sort((a, b) => score(a) - score(b));
  if (theme) return l.slice(0, n);
  const fav = l.filter((p) => FAVORIS.includes(themeOf(p))), rest = l.filter((p) => !FAVORIS.includes(themeOf(p))), out = [];
  while (out.length < n && (fav.length || rest.length)) out.push((out.length % 3 === 0 ? fav.shift() ?? rest.shift() : rest.shift() ?? fav.shift()));
  return out;
}
export const findPods = (pods, text) => { const w = norm(text).split(' ').filter(Boolean); return w.length ? pods.filter((p) => { const q = ` ${norm(`${p.n} ${p.by}`)}`; return w.every((x) => q.includes(` ${x}`)); }).sort((a, b) => best(a) - best(b)).slice(0, 12) : []; };

export const apple = (p, e) => (/^https:\/\/(podcasts|itunes)\.apple\.com\//.test(p.u) ? `${p.u}${e ? `?i=${Number(e.id)}` : ''}` : 'https://podcasts.apple.com/fr/');
export const youtube = (p, e) => `https://www.youtube.com/results?search_query=${encodeURIComponent(e ? `${p.n} ${e.t}` : `${p.n} podcast`)}`;
const art = (p, s) => (/^https:\/\/[\w.-]+\.mzstatic\.com\//.test(p.i) ? `${p.i}/${s}x${s}bb.jpg` : '');
const kept = (id) => prefs.pgarde.some((x) => x.id === Number(id));

export function podcastUI({ $, view, esc, img, icon, empty, backBar, toast, route, load }) {
  let data = null, byId = null;
  const get = async () => { if (!data) { data = (await load()).podcasts; byId = new Map(data.map((p) => [p.id, p])); } return data; };
  const keep = (p, e) => `<button class="ib kept" data-pkeep="${p.id}-${e.id}" aria-pressed="${kept(e.id)}" aria-label="Garder ${esc(e.t)} à écouter">${icon('mine')}</button>`;
  const listen = (p, e) => `<a class="dz" href="${esc(apple(p, e))}" target="_blank" rel="noopener" aria-label="Écouter ${esc(e.t)} sur Apple Podcasts">Écouter</a>`;
  const mins = (e) => (e.m ? span(e.m) : '');
  const epRow = (p, e, own) => `<li class="row ep">${own ? '' : `<a class="pc" href="#/podcast/${p.id}" tabindex="-1" aria-hidden="true">${img(art(p, 160), 'cover')}</a>`}
    <a class="txt" href="#/episode/${p.id}-${e.id}"><span class="t">${esc(e.t)}</span><span class="a">${own ? '' : esc(p.n)}</span><span class="m">${[own || !p.e ? shortDate(iso(new Date(e.d))) : '', mins(e), !own && p.o ? 'pépite' : ''].filter(Boolean).join(', ')}</span></a>${keep(p, e)}${listen(p, e)}</li>`;
  const follow = (p) => { const on = prefs.pods.includes(p.id); return `<button class="btn follow" data-pfollow="${p.id}" aria-pressed="${on}" aria-label="${on ? 'Ne plus suivre' : 'Suivre'} ${esc(p.n)}">${on ? 'Suivi' : 'Suivre'}</button>`; };
  const showRow = (p, rank) => `<li class="row">${rank ? `<b class="rank">${rank}</b>` : ''}<a class="pc" href="#/podcast/${p.id}" tabindex="-1" aria-hidden="true">${img(art(p, 160), 'cover')}</a><a class="txt" href="#/podcast/${p.id}"><span class="t">${esc(p.n)}</span><span class="a">${esc(p.by)}</span></a>${follow(p)}</li>`;
  const gem = (p) => `<article class="gem"><a class="pic" href="#/podcast/${p.id}" tabindex="-1" aria-hidden="true">${img(art(p, 300), 'cover')}</a><div><a href="#/podcast/${p.id}"><h3>${esc(p.n)}</h3><p class="by">${esc(p.by)}, ${THEMES[themeOf(p)].toLowerCase()}</p><p class="d">${esc(p.t)}</p></a>
    <p class="last"><a href="#/episode/${p.id}-${p.e[0].id}">${esc(p.e[0].t)}</a><span>${[mins(p.e[0]), `${p.nb} épisodes`].filter(Boolean).join(', ')}</span></p></div></article>`;

  const wait = '<p class="boot">Chargement des podcasts</p>';
  async function ready(draw) {
    const here = location.hash;
    if (!data) { view.innerHTML = wait; try { await get(); } catch { if (location.hash === here) view.innerHTML = `<header class="top"><h1>Podcasts</h1></header>${empty('Podcasts indisponibles', 'Ils se chargeront dès que la connexion revient.')}`; return; } if (location.hash !== here) return; }
    draw();
  }
  const page = () => ready(() => {
    const tab = prefs.ptab, th = THEMES[prefs.ptheme] ? prefs.ptheme : '', day = iso(new Date());
    let body;
    if (tab === 'liste') {
      const mine = prefs.pods.map((id) => byId.get(id)).filter(Boolean);
      const fresh = newest(mine, '', prefs.pods, Date.now(), 30, 30).flatMap(([, l]) => l).slice(0, 30);
      body = `${prefs.pgarde.length ? `<section class="day"><h2>À écouter</h2><p class="note">${prefs.pgarde.length} épisode${prefs.pgarde.length > 1 ? 's' : ''}${prefs.pgarde.some((e) => e.m) ? `, ${span(prefs.pgarde.reduce((n, e) => n + (e.m || 0), 0))} d'écoute` : ''}. Touche le marque-page une fois terminé.</p><ul class="rows">${prefs.pgarde.map((x) => epRow(x.p, x)).join('')}</ul></section>` : ''}
        ${mine.length ? `<section class="day"><h2>Mes podcasts</h2><div class="strip faces pods">${mine.map((p) => `<a href="#/podcast/${p.id}">${img(art(p, 300), 'cover')}<span class="t">${esc(p.n)}</span></a>`).join('')}</div>${fresh.length ? `<ul class="rows">${fresh.map(({ p, e }) => epRow({ ...p, e: null }, e)).join('')}</ul>` : ''}</section>` : ''}
        ${!prefs.pgarde.length && !mine.length ? empty('Ta liste est vide', 'Garde un épisode avec le marque-page, ou suis un podcast : tout sera prêt ici avant de prendre la route.') : ''}`;
    } else if (tab === 'top') {
      const l = top(data, th);
      body = l.length ? `<section class="day"><h2>${th ? `Top ${THEMES[th]}` : 'Les plus écoutés en France'}</h2><ul class="rows">${l.map((p, k) => showRow(p, k + 1)).join('')}</ul></section>` : empty('Classement vide', 'Essaie un autre thème.');
    } else if (tab === 'nouveaux') {
      const l = newest(data, th, prefs.pods, Date.now());
      body = l.length ? l.map(([d, rs]) => `<section class="day"><h2>${dayTitle(d, day)}</h2><ul class="rows">${rs.map(({ p, e }) => epRow(p, e)).join('')}</ul></section>`).join('') : empty('Rien de neuf', 'Aucun épisode de plus de dix minutes ces derniers jours dans ce thème.');
    } else {
      const l = gems(data, th, prefs.pods, day);
      body = l.length ? `<section class="day"><h2>Pépites du jour</h2><p class="note">Des indépendants hors du top 200, réguliers et bien classés dans leur thème. La sélection change chaque jour.</p><div class="gems">${l.map(gem).join('')}</div></section>` : empty('Pas de pépite ici', 'Essaie un autre thème.');
    }
    view.innerHTML = `<header class="top"><div class="h"><h1>Podcasts</h1><a class="ib" href="#/recherche" aria-label="Rechercher">${icon('find')}</a></div><div class="bar"><div class="tabs" role="group" aria-label="Liste">${[['pepites', 'Pépites'], ['nouveaux', 'Nouveaux'], ['top', 'Top'], ['liste', 'Ma liste']].map(([k, l]) => `<button data-ptab="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div></div>
      ${tab === 'liste' ? '' : `<div class="chips" role="group" aria-label="Thème">${[['', 'Tout'], ...Object.entries(THEMES)].map(([k, l]) => `<button data-ptheme="${k}" aria-pressed="${th === k}">${l}</button>`).join('')}</div>`}</header><div id="list">${body}</div>`;
    const on = view.querySelector('.chips [aria-pressed=true]'); if (on?.previousElementSibling) on.parentElement.scrollLeft = on.offsetLeft - 60;
  });
  const both = (p, e) => `<div class="acts two"><a class="btn main" href="${esc(apple(p, e))}" target="_blank" rel="noopener">Apple Podcasts</a><a class="btn" href="${esc(youtube(p, e))}" target="_blank" rel="noopener">Chercher sur YouTube</a></div>`;
  const show = (id) => ready(() => {
    const p = byId.get(Number(id));
    if (!p) return void (view.innerHTML = backBar() + empty('Podcast introuvable', 'Il est sorti des classements ou ne publie plus.'));
    const rank = Object.entries(p.r).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([t, r]) => `n° ${r} en ${THEMES[t].toLowerCase()}`).join(', ');
    view.innerHTML = `${backBar()}<article class="sheet"><div class="side">${img(art(p, 600), 'cover', true)}</div><div class="body"><h1>${esc(p.n)}</h1><p class="who">${esc(p.by)}</p><p class="facts">${rank}<br>${p.nb} épisodes</p>${both(p)}<div class="acts">${follow(p)}</div><p class="desc">${esc(p.t)}</p>
      <section class="day flat"><h2>Derniers épisodes</h2><ul class="rows">${p.e.map((e) => epRow(p, e, true)).join('')}</ul></section></div></article>`;
  });
  const episode = (key) => ready(() => {
    const [s, id] = key.split('-').map(Number), k = prefs.pgarde.find((x) => x.id === id), p = byId.get(s) ?? k?.p, e = p?.e?.find((x) => x.id === id) ?? k;
    if (!e) return void (view.innerHTML = backBar() + empty('Épisode introuvable', 'Il n\'est plus parmi les derniers épisodes.'));
    view.innerHTML = `${backBar(keep(p, e))}<article class="sheet"><div class="side">${img(art(p, 600), 'cover', true)}</div><div class="body"><h1 class="long">${esc(e.t)}</h1><p class="who">${byId.has(p.id) ? `<a href="#/podcast/${p.id}">${esc(p.n)}</a>` : esc(p.n)}</p><p class="facts">${fullDate(iso(new Date(e.d)))}${e.m ? `, ${span(e.m)}` : ''}</p>${both(p, e)}<p class="desc">${esc(e.x ?? '')}</p></div></article>`;
  });
  function click(d, b) {
    if (d.ptab) { prefs.ptab = d.ptab; savePrefs(); route(true); scrollTo(0, 0); }
    else if ('ptheme' in d) { prefs.ptheme = d.ptheme; savePrefs(); route(true); scrollTo(0, 0); }
    else if (d.pfollow) {
      const id = Number(d.pfollow), on = !prefs.pods.includes(id);
      prefs.pods = on ? [...prefs.pods, id] : prefs.pods.filter((x) => x !== id); savePrefs();
      b.setAttribute('aria-pressed', on); b.textContent = on ? 'Suivi' : 'Suivre'; b.setAttribute('aria-label', `${on ? 'Ne plus suivre' : 'Suivre'} ${byId.get(id)?.n ?? ''}`);
    } else if (d.pkeep) {
      const [s, id] = d.pkeep.split('-').map(Number), on = !kept(id), p = byId.get(s), e = p?.e.find((x) => x.id === id);
      if (on && e) prefs.pgarde = [{ ...e, p: { id: p.id, n: p.n, i: p.i, u: p.u } }, ...prefs.pgarde]; else prefs.pgarde = prefs.pgarde.filter((x) => x.id !== id);
      savePrefs(); toast(on ? 'Gardé dans « Ma liste ».' : 'Retiré de « Ma liste ».');
      for (const x of document.querySelectorAll(`[data-pkeep="${d.pkeep}"]`)) x.setAttribute('aria-pressed', on);
      if (!on && prefs.ptab === 'liste' && location.hash === '#/podcasts') route(true);
    } else return false;
    return true;
  }
  return { page, show, episode, click, search: async (q) => findPods(await get(), q).map((p) => showRow(p)).join(''), forget: () => { data = null; } };
}
