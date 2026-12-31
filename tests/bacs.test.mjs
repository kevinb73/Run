// Bacs : règles de tri, dates, et passage complet du robot contre un faux Deezer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, writeFile, readdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { norm, pickArtist, kindOf, popularity, judge, dedupe, validDate } from '../server/bacs/regles.mjs';
import { toConcert, uniques, ville } from '../server/bacs/concerts.mjs';
import { isFrench, isGem } from '../server/bacs/podcasts.mjs';
import { dayTitle, span, clock } from '../app/bacs/js/dates.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { gems, newest, apple } = await import('../app/bacs/js/podcasts.js');
const ROOT = resolve(import.meta.dirname, '..');

test('noms : accents, ponctuation et homonymes', () => {
  assert.equal(norm("Heuss L'enfoiré"), norm('HEUSS L’ENFOIRE'));
  assert.equal(pickArtist('SCH', [{ id: 1, name: 'SCH', nb_fan: 3 }, { id: 2, name: 'Sch', nb_fan: 900 }, { id: 3, name: 'Schubert', nb_fan: 1e6 }]).id, 2);
  assert.equal(pickArtist('TIF', [{ id: 1, name: 'Tiffany', nb_fan: 9 }]), null);
});
test('format : le nombre de titres corrige les étiquettes', () => {
  assert.equal(kindOf('album', 1), 'single'); assert.equal(kindOf('album', 14), 'album');
  assert.equal(kindOf('single', 2), 'single'); assert.equal(kindOf('ep', 6), 'ep'); assert.equal(kindOf('single', 5), 'ep');
});
test('découverte : un rappeur américain ou un chanteur pop n\'entre pas', () => {
  const rap = [116, 116, 116];
  assert.equal(judge('rap', { links: 3, genres: rap, isrcs: ['FR9W11234567', 'FRUM71234567'] }), true);
  assert.equal(judge('rap', { links: 3, genres: rap, isrcs: ['USUM71234567'] }), false);
  assert.equal(judge('rap', { links: 6, genres: rap, isrcs: ['QZHN91234567'] }), true);
  assert.equal(judge('rap', { links: 6, genres: [132, 132, 116], isrcs: ['FR9W11234567'] }), false);
  assert.equal(judge('rap', { links: 9, genres: [-1], isrcs: [] }), false);
});
test('doublons : une seule fiche, version explicite', () => {
  const r = (o) => ({ id: 1, t: 'Titre', a: [7], d: '2026-12-04', k: 'album', n: 12, s: 'b', ...o });
  const out = dedupe([r({}), r({ id: 2, x: 1, s: 'c' }), r({ id: 3, d: '2026-05-01' }), r({ id: 4, k: 'single' })]);
  assert.deepEqual(out.map((x) => x.id).sort(), [2, 3, 4]);
  assert.equal(out.find((x) => x.id === 2).s, 'b');
});
test('popularité : trois meilleurs titres, rien tant que Deezer n\'a pas de recul', () => {
  assert.equal(popularity([{ rank: 900000 }, { rank: 600000 }, { rank: 300000 }, { rank: 1 }]), 600000);
  assert.equal(popularity([{ rank: 100000 }, { rank: 100000 }]), undefined); assert.equal(popularity([]), undefined);
});
test('dates en français', () => {
  assert.equal(validDate('0000-00-00'), false);
  assert.equal(dayTitle('2026-12-30', '2026-12-30'), "Aujourd'hui");
  assert.equal(dayTitle('2026-12-25', '2026-12-30'), 'Vendredi 25 décembre');
  assert.equal(dayTitle('2027-01-01', '2026-12-30'), 'Vendredi 1er janvier');
  assert.equal(span(3900), '1 h 05'); assert.equal(clock(65), '1:05');
});
test('service worker : tous les modules sont en cache', async () => {
  const sw = readFileSync(join(ROOT, 'app/bacs/sw.js'), 'utf8');
  for (const f of await readdir(join(ROOT, 'app/bacs/js'))) assert.ok(sw.includes(`'./js/${f}'`), f);
});

test('concerts : bons artistes, une date par ville, sans annexes', () => {
  const by = new Map([['ninho', { id: 1, n: 'Ninho', g: 9e6, c: 'rap' }], ['zed', { id: 2, n: 'Zed', g: 2e5, c: 'rap' }]]), now = '2026-12-30T10:00:00Z';
  const at = (name, genre) => ({ name, classifications: [{ genre: { name: genre } }] });
  const ev = (o = {}, bill = [at('NINHO', 'Hip-Hop/Rap')]) => ({ id: 'x', name: 'NINHO', url: 'https://www.ticketmaster.fr/x', dates: { start: { localDate: '2027-03-01', localTime: '20:00:00' }, status: { code: 'onsale' } }, _embedded: { attractions: bill, venues: [{ name: 'Zénith', city: { name: 'PARIS 19' } }] }, ...o });
  const c = toConcert(ev(), by, now);
  assert.deepEqual([c.an, c.v, c.h, c.t, c.e], [['Ninho'], 'Paris', '20:00', undefined, undefined]);
  assert.equal(toConcert(ev({}, [at('Zed', 'Rock')]), by, now), null); assert.equal(toConcert(ev({}, [at('Zed', 'Undefined')]), by, now), null, 'nom court non confirmé');
  assert.equal(toConcert(ev({ name: 'NINHO - PARKING' }), by, now), null); assert.equal(toConcert(ev({ url: 'javascript:1' }), by, now), null);
  assert.equal(toConcert(ev({ dates: { start: { localDate: '2026-12-01' } } }), by, now), null); assert.equal(toConcert(ev({ dates: { start: { localDate: '2027-03-01' }, status: { code: 'cancelled' } } }), by, now), null);
  assert.equal(toConcert(ev({ sales: { public: { startDateTime: '2027-01-05T09:00:00Z' } } }), by, now).o, '2027-01-05');
  assert.equal(toConcert(ev({ name: 'Les Ardentes Festival' }), by, now).t, 'Les Ardentes Festival');
  assert.equal(uniques([{ ...c, e: 'ferme' }, c]).length, 1); assert.equal(ville('SAINT-ETIENNE CEDEX 2'), 'Saint-Etienne');
});

test('podcasts : langue, gros médias, pépites', () => {
  assert.equal(isFrench("L'actualité de la tech, chaque semaine avec les experts"), true);
  assert.equal(isFrench('The weekly show about AI and the future of tech'), false);
  assert.equal(isFrench('El podcast de historia para los amantes del misterio y las leyendas'), false);
  assert.equal(isFrench('Il podcast che racconta storie di cronaca nera per gli appassionati'), false);
  const now = Date.parse('2026-12-31T12:00:00Z'), e = [1, 8, 15].map((n) => ({ d: new Date(now - n * 864e5).toISOString(), m: 2400 }));
  const p = (o) => ({ n: 'Dark Stories', by: 'Dark Stories', t: '', nb: 40, e, ...o });
  assert.equal(isGem(p(), now), true); assert.equal(isGem(p({ by: 'Europe 1' }), now), false); assert.equal(isGem(p({ g: 120 }), now), false);
  assert.equal(isGem(p({ n: 'Histoires pour dormir' }), now), false); assert.equal(isGem(p({ e: e.map((x) => ({ ...x, m: 300 })) }), now), false);
});
test('podcasts : sélection du jour et derniers épisodes', () => {
  const now = Date.parse('2026-12-31T12:00:00Z'), pod = (id, r, o = {}) => ({ id, n: `P${id}`, r, o: 1, j: 1, e: [{ id: id * 10, t: 'E', d: '2026-12-31T08:00:00Z', m: 1800 }], ...o });
  const l = [...Array(20)].map((_, i) => pod(i + 1, { [i % 2 ? 'crime' : 'sport']: i + 10 }));
  const a = gems(l, '', [], '2026-12-31', 9), b = gems(l, '', [], '2027-01-01', 9);
  assert.equal(a.filter((p) => p.r.crime).length, 3, 'une sur trois en true crime ou tech'); assert.notDeepEqual(a.map((p) => p.id), b.map((p) => p.id));
  assert.ok(!gems(l, '', [a[0].id], '2026-12-31', 20).some((p) => p.id === a[0].id), 'un podcast suivi n\'est plus à découvrir');
  const [[d, rows]] = newest([...l, pod(99, { actu: 1 }, { e: [{ id: 1, t: 'Flash', d: '2026-12-31T08:00:00Z', m: 120 }] })], '', [20], now);
  assert.equal(d, '2026-12-31'); assert.equal(rows[0].p.id, 20, 'suivi en premier'); assert.ok(!rows.some((x) => x.p.id === 99), 'trop court');
  assert.equal(apple({ u: 'https://podcasts.apple.com/fr/podcast/x/id5' }, { id: 7 }), 'https://podcasts.apple.com/fr/podcast/x/id5?i=7'); assert.match(apple({ u: 'javascript:1' }), /^https:\/\/podcasts/);
});

test('robot : premier relevé, puis nouveautés', async () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const md5 = 'a'.repeat(32);
  const booba = { id: 10, name: 'Booba', nb_fan: 5000, picture_medium: `https://x/images/artist/${md5}/250x250.jpg` }, other = { id: 99, name: 'Inconnu' };
  const album = (id, artist, d, n, extra = {}) => ({ id, title: `Disque ${id}`, artist, contributors: [artist], release_date: d, record_type: n > 3 ? 'album' : 'single', nb_tracks: n, duration: 200 * n, md5_image: md5, explicit_lyrics: true, tracks: { data: Array.from({ length: n }, (_, i) => ({ id: id * 100 + i, title: `T${i}`, duration: 200, explicit_lyrics: false })) }, ...extra });
  const albums = [album(1, booba, day(-3), 12), album(2, booba, day(-40), 1), album(3, booba, day(-900), 9), album(4, other, day(-5), 1), album(5, booba, '0000-00-00', 1)];
  const srv = createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), p = u.pathname.split('/'); let j = { data: [] };
    if (p[1] === 'search') j = { data: u.searchParams.get('q') === 'Booba' ? [booba] : [] };
    else if (p[1] === 'artist' && p[3] === 'albums') j = { data: p[2] === '10' ? albums.map(({ tracks, ...a }) => a) : [] };
    else if (p[1] === 'artist' && !p[3]) j = booba;
    else if (p[1] === 'album' && !p[3]) j = albums.find((a) => a.id === Number(p[2]));
    r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(j));
  }).listen(0);
  const dir = await mkdtemp(join(tmpdir(), 'bacs-'));
  const run = () => new Promise((ok) => { const c = spawn(process.execPath, [join(ROOT, 'server/bacs/scan.mjs'), dir], { env: { ...process.env, DEEZER_API: `http://localhost:${srv.address().port}` } }); c.on('exit', ok); });
  const read = async (f = 'sorties.json') => JSON.parse(await readFile(join(dir, f), 'utf8'));
  try {
    assert.equal(await run(), 0);
    let b = await read();
    assert.deepEqual(b.sorties.map((r) => [r.id, r.k, r.c]), [[1, 'album', 'rap'], [2, 'single', 'rap']], 'ni trop ancien, ni sans date, ni disque d\'un autre artiste');
    assert.equal(b.artistes[10].n, 'Booba');
    assert.equal((await read(`titres/${day(-3).slice(0, 7)}.json`))[1].length, 12);
    const first = b.sorties[0].s;
    albums.push(album(6, booba, day(0), 1), album(7, booba, day(20), 10));
    b.sorties.forEach((r) => { r.s = '2020-01-01T00:00Z'; }); await writeFile(join(dir, 'sorties.json'), JSON.stringify(b));
    assert.equal(await run(), 0);
    b = await read();
    assert.deepEqual(b.sorties.map((r) => r.id), [7, 6, 1, 2]);
    assert.equal(b.sorties[2].s, '2020-01-01T00:00Z', 'la date de découverte est conservée'); assert.ok(b.sorties[1].s >= first);
  } finally { srv.close(); }
});
