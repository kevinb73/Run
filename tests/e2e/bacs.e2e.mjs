// Bacs : parcours complet sur un iPhone simulé, avec une petite base et un faux Deezer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire(import.meta.url)('playwright'); }
const { chromium, devices } = pw.chromium ? pw : pw.default;
const ROOT = resolve(import.meta.dirname, '../../app');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };

const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const rel = (id, t, a, an, n, k, c, s = '2020-01-01T00:00Z') => ({ id, t, a, an, d: day(n), k, c, p: id * 100001, i: 'c'.repeat(32), n: k === 'single' ? 1 : 3, m: 540, l: 'Label', s });
const sorties = [
  rel(1, 'À venir <b>', [10], ['Ninho'], 9, 'album', 'rap'), rel(2, 'Disque du jour', [10], ['Ninho'], 0, 'album', 'rap', new Date().toISOString()),
  rel(3, 'Le single', [10, 77], ['Ninho', 'Invité'], -1, 'single', 'rap'), rel(4, 'Fuego', [20], ['KAROL G'], -2, 'album', 'reggaeton'), rel(5, 'Deuxième', [11], ['Été 92'], -2, 'album', 'rap')];
const base = { maj: new Date().toISOString(), artistes: { 10: { n: 'Ninho', g: 9e6, p: '', c: 'rap' }, 11: { n: 'Été 92', g: 50, p: '', c: 'rap' }, 20: { n: 'KAROL G', g: 5e6, p: '', c: 'reggaeton' } }, sorties };
const titles = [[201, 'Intro', 60, 1], [202, "L'été", 200, 0], [203, 'Outro', 280, 0]];

const pl = (deezer) => ({ deezer, titres: [{ id: 202, t: "L'été", an: 'Ninho', alb: 2, i: '', m: 200, bpm: 85 }] });
const playlists = { maj: base.maj, listes: [{ id: 'run', nom: 'Run', desc: 'Foulée', versions: { mix: pl(null), rap: pl(1234), reggaeton: pl(null) } }] };
const show = (id, n, a, an, c, v, o = {}) => ({ id, d: day(n), h: '20:00', a: [a], an: [an], c: [c], s: 'Zénith', v, u: `https://www.ticketmaster.fr/${id}`, ...o });
const concerts = { maj: base.maj, artistes: {}, concerts: [show('a', 5, 10, 'Ninho', 'rap', 'Paris'), show('b', 40, 11, 'Été 92', 'rap', 'Lyon', { e: 'ferme' }), show('c', 50, 20, 'KAROL G', 'reggaeton', 'Paris'), show('d', -1, 10, 'Ninho', 'rap', 'Nice')] };
const ep = (id, t, n = 1) => ({ id, t, d: new Date(Date.now() - n * 864e5).toISOString(), m: 3600, x: 'Résumé' });
const podcasts = { maj: base.maj, podcasts: [
  { id: 1, n: 'Crimes <b>', by: 'Indé', i: '', t: 'Des affaires', u: 'https://podcasts.apple.com/fr/podcast/c/id1', nb: 50, r: { crime: 40 }, o: 1, j: 3, e: [ep(11, 'Affaire une'), ep(12, 'Affaire deux', 4)] },
  { id: 2, n: 'Grosse Radio', by: 'RTL', i: '', t: 'Rires', u: 'https://podcasts.apple.com/fr/podcast/g/id2', nb: 900, g: 1, r: { humour: 1 }, j: 3, e: [ep(21, 'Intégrale')] }] };

test('de l\'accueil à Deezer : catégories, album, extrait, suivi, recherche', { timeout: 60000 }, async () => {
  const srv = createServer(async (q, r) => {
    let p = new URL(q.url, 'http://x').pathname; if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPE[extname(p)] ?? 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
  }).listen(0);
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ ...devices['iPhone 15'], locale: 'fr-FR', serviceWorkers: 'block' });
    const wav = Buffer.concat([Buffer.from('RIFF\x24\xe2\x04\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\0\xe2\x04\0', 'latin1'), Buffer.alloc(320000, 128)]);
    const cors = { 'access-control-allow-origin': '*' };
    await ctx.route(/raw\.githubusercontent\.com/, (r) => { const u = r.request().url(); r.fulfill({ headers: cors, json: u.endsWith('sorties.json') ? base : u.endsWith('podcasts.json') ? podcasts : u.endsWith('concerts.json') ? concerts : u.endsWith('playlists.json') ? playlists : { 2: titles } }); });
    await ctx.route(/dzcdn\.net\/images/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' }));
    await ctx.route(/preview\.test/, (r) => r.fulfill({ contentType: 'audio/wav', body: wav }));
    await ctx.route(/api\.deezer\.com/, (r) => { const u = new URL(r.request().url()); const id = u.pathname.split('/')[2]; const user = u.pathname === '/search/user' ? { data: [{ id: 555, name: 'Kev <i>' }] } : u.pathname === '/user/555/artists' ? { data: [{ id: 10 }, { id: 20 }, { id: 9999 }] } : null;
      if (user) return r.fulfill({ contentType: 'text/javascript', body: `${u.searchParams.get('callback')}(${JSON.stringify(user)})` });
      r.fulfill({ contentType: 'text/javascript', body: `${u.searchParams.get('callback')}(${JSON.stringify({ data: id === '2' ? titles.map(([i]) => ({ id: i, preview: `https://preview.test/${i}.wav` })) : [{ id: 1, preview: '' }] })})` }); });
    await ctx.addInitScript(() => { if (!localStorage.bacs) localStorage.bacs = JSON.stringify({ visite: '2025-01-01T00:00Z' }); });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`http://localhost:${srv.address().port}/bacs/`);

    await p.getByRole('heading', { name: 'À venir', exact: true }).waitFor();
    assert.equal(await p.locator('#list .card').count(), 2, 'albums rap déjà sortis');
    assert.deepEqual(await p.locator('.must .t').allInnerTexts(), ['Disque du jour', 'Le single'], 'gros noms de la semaine, sans l\'artiste peu connu');
    assert.equal(await p.locator('.neuf').count(), 1, 'une seule nouveauté depuis la dernière visite');
    assert.equal(await p.locator('#view b b').count(), 0, 'les titres sont échappés');
    await p.getByRole('link', { name: 'Reggaeton' }).click();
    await p.locator('#list', { hasText: 'Fuego' }).waitFor();
    await p.locator('#nav').getByRole('link', { name: 'Rap', exact: true }).click();
    await p.getByRole('heading', { name: 'Rap français' }).waitFor();
    await p.getByRole('button', { name: 'Garder Deuxième à écouter' }).click();
    await p.locator('.top30').click();
    assert.deepEqual(await p.locator('#list .row .t').allInnerTexts(), ['Deuxième', 'Disque du jour']); assert.equal(await p.locator('.must').count(), 0);
    await p.locator('.top30').click();
    await p.getByRole('button', { name: 'Singles' }).click();
    assert.equal(await p.getByRole('link', { name: 'Ouvrir Le single sur Deezer' }).getAttribute('href'), 'https://www.deezer.com/album/3');
    await p.getByRole('button', { name: 'Écouter un extrait de Le single' }).click();
    await p.getByText('Pas d\'extrait disponible').waitFor();

    await p.getByRole('button', { name: 'Albums et EP' }).click();
    await p.locator('.card', { hasText: 'Disque du jour' }).click();
    assert.equal(await p.getByRole('link', { name: 'Écouter sur Deezer' }).getAttribute('href'), 'https://www.deezer.com/album/2');
    assert.equal(await p.getByRole('link', { name: "Ouvrir L'été sur Deezer" }).getAttribute('href'), 'https://www.deezer.com/track/202');
    await p.locator('[data-track="202"]').click();
    await p.locator('#player [aria-label="Pause"]').waitFor();
    assert.equal(await p.locator('#player .dz').getAttribute('href'), 'https://www.deezer.com/track/202');
    await p.locator('#player [aria-label="Pause"]').click(); await p.locator('#player [aria-label="Lecture"]').waitFor();
    await p.getByRole('button', { name: 'Suivre Ninho' }).click();
    await p.getByRole('link', { name: 'Pour moi' }).click();
    await p.locator('.row', { hasText: 'Deuxième' }).waitFor();
    await p.getByRole('button', { name: 'Garder Deuxième à écouter' }).click(); await p.getByRole('heading', { name: 'Rien de côté' }).waitFor();
    await p.getByRole('button', { name: 'Mes artistes' }).click();
    await p.getByRole('heading', { name: 'Leurs sorties' }).waitFor();
    assert.equal(await p.locator('.rows .row').count(), 3);
    await p.getByLabel('Pseudo Deezer').fill('kev'); await p.getByRole('button', { name: 'Chercher' }).click();
    await p.getByRole('button', { name: "C'est moi" }).click();
    await p.getByText('1 artiste ajouté sur 3 favoris').waitFor(); assert.equal(await p.locator('.faces a').count(), 2); assert.equal(await p.locator('#view i i').count(), 0);
    await p.locator('#nav').getByRole('link', { name: 'Rap', exact: true }).click();
    await p.getByRole('link', { name: 'Rechercher' }).click();
    await p.getByRole('searchbox').fill('ete');
    assert.match(await p.locator('#res').innerText(), /Été 92/);
    await p.locator('#nav').getByRole('link', { name: 'Podcasts' }).click();
    await p.locator('.gem').waitFor(); assert.deepEqual(await p.locator('.gem h3').allInnerTexts(), ['Crimes <b>'], 'la grosse radio n\'est pas une pépite');
    await p.locator('[data-ptab="top"]').click(); await p.locator('.row', { hasText: 'Grosse Radio' }).waitFor();
    await p.locator('[data-ptab="nouveaux"]').click(); await p.getByRole('button', { name: 'Tech', exact: true }).click(); await p.getByRole('heading', { name: 'Rien de neuf' }).waitFor();
    await p.getByRole('button', { name: 'True crime' }).click();
    assert.equal(await p.getByRole('link', { name: 'Écouter Affaire une sur Apple Podcasts' }).getAttribute('href'), 'https://podcasts.apple.com/fr/podcast/c/id1?i=11');
    await p.getByRole('button', { name: 'Garder Affaire une à écouter' }).click();
    await p.locator('.ep .txt', { hasText: 'Affaire une' }).click();
    assert.match(await p.getByRole('link', { name: 'Chercher sur YouTube' }).getAttribute('href'), /youtube\.com\/results\?search_query=Crimes.*Affaire%20une/);
    await p.locator('.who a').click(); await p.getByRole('button', { name: /^Suivre Crimes/ }).click();
    await p.locator('#nav').getByRole('link', { name: 'Podcasts' }).click(); await p.locator('[data-ptab="liste"]').click();
    await p.getByRole('heading', { name: 'Mes podcasts' }).waitFor(); await p.getByText("1 épisode, 1 h 00 d'écoute").waitFor();
    await p.getByRole('link', { name: 'Concerts' }).click();
    await p.locator('.gig').first().waitFor(); assert.equal(await p.locator('.gig').count(), 3, 'les dates passées ne s\'affichent pas');
    await p.locator('#town').selectOption('Paris'); await p.waitForFunction(() => document.querySelectorAll('.gig').length === 2);
    await p.locator('[data-scene="rap"]').click(); await p.waitForFunction(() => document.querySelectorAll('.gig').length === 1);
    assert.equal(await p.getByRole('link', { name: /^Billets pour Ninho/ }).getAttribute('href'), 'https://www.ticketmaster.fr/a');
    await p.locator('.gig a').first().click(); await p.getByRole('heading', { name: 'En concert en France' }).waitFor();
    await p.getByRole('link', { name: 'Playlists' }).click();
    await p.locator('.pl', { hasText: 'Run' }).click();
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']); await p.getByRole('button', { name: 'Copier la liste' }).click();
    await p.getByRole('link', { name: 'TuneMyMusic' }).waitFor(); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), "Ninho - L'été");
    await p.locator('[data-mix="rap"]').click();
    assert.equal(await p.getByRole('link', { name: 'Lancer sur Deezer' }).getAttribute('href'), 'https://www.deezer.com/playlist/1234');
    await p.locator('.mixed .tr').click(); await p.locator('#player [aria-label="Pause"]').waitFor();
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'pas de débordement horizontal');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); srv.close(); }
});
