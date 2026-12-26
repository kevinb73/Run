// Minuit moins une : quatre téléphones simulés jouent une partie complète, à travers un faux service de diffusion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire(import.meta.url)('playwright'); }
const chromium = pw.chromium ?? pw.default.chromium;
const ROOT = resolve(import.meta.dirname, '../../app');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const SHOTS = process.env.SHOTS;

test('4 joueurs : du lien au gage, avec une coupure en route', { timeout: 240000 }, async () => {
  const srv = createServer(async (q, r) => {
    let p = new URL(q.url, 'http://x').pathname; if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPE[extname(p)] ?? 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
  }).listen(0);
  const base = `http://localhost:${srv.address().port}/minuit/`;
  const browser = await chromium.launch();
  const socks = new Set(), errors = [];
  const phone = async () => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 740 }, locale: 'fr-FR' });
    await ctx.addInitScript(() => { delete Navigator.prototype.share; });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept());
    await ctx.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "export const LIVE = { url: 'https://relais.test', key: 'k' };" }));
    // Attentes raccourcies pour le test.
    await ctx.route('**/js/engine.js', async (r) => { const t = await (await r.fetch()).text(); r.fulfill({ contentType: 'text/javascript', body: t.replace(/export const T = .*/, 'export const T = { intro: 1500, wrong: 300, boom: 1200, qui: 40000, quiR: 1500, bluffW: 75000, bluffV: 40000, bluffR: 1500, bet: 20000, casQ: 20000, casR: 1500, roundEnd: 1500 };').replace('[20, 45]', '[4, 6]').replace(/\[Math\.max\(8.*?\)\] :/, '[2, 4] :') }); });
    await ctx.routeWebSocket(/relais\.test/, (ws) => {
      socks.add(ws); ws.onClose(() => socks.delete(ws));
      ws.onMessage((m) => {
        const d = JSON.parse(m);
        if (d.event === 'broadcast') { for (const o of socks) if (o !== ws && o.topic === d.topic) o.send(JSON.stringify({ topic: d.topic, event: 'broadcast', payload: d.payload, ref: null })); return; }
        if (d.event === 'phx_join') ws.topic = d.topic;
        ws.send(JSON.stringify({ topic: d.topic, event: 'phx_reply', payload: { status: 'ok', response: {} }, ref: d.ref }));
      });
    });
    return p;
  };
  const shot = async (p, n) => { if (SHOTS) await p.waitForTimeout(450); if (SHOTS) await p.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: true }); };
  try {
    const ps = [await phone()];
    await ps[0].goto(base); await shot(ps[0], '00-accueil');
    await ps[0].click('text=Mes questions et mon gage');
    await ps[0].fill('#q', 'Question <b>maison</b> ?'); await ps[0].fill('#o0', 'oui'); await ps[0].fill('#o1', 'non');
    await ps[0].click('text=Ajouter la question'); await ps[0].fill('#gage', 'Chanter debout'); await ps[0].click('text=Enregistrer le gage');
    await shot(ps[0], '01-questions'); await ps[0].click('[data-do=home]');
    await ps[0].fill('#name', 'Alice'); await ps[0].click('text=Créer la partie');
    const url = (await ps[0].textContent('.url')).trim();
    for (const n of ['Bruno', 'Chloé', 'David']) { const p = await phone(); await p.goto(url); await p.fill('#name', n); await p.click('text=Rejoindre la partie'); ps.push(p); }
    await ps[0].waitForFunction(() => document.querySelectorAll('.people li').length === 4);
    await shot(ps[0], '02-salon');
    await ps[0].click('text=Lancer la partie');
    const got = new Set(); let cut = false, ended = 0;
    for (let i = 0; i < 1500 && ended < 4; i++) {
      ended = 0;
      for (const [k, p] of ps.entries()) {
        const ph = await p.evaluate(() => document.body.dataset.phase);
        if (ph === 'end') ended++;
        const hot = await p.evaluate(() => document.body.classList.contains('hot'));
        const key = ph + (hot ? '-moi' : '');
        if (!got.has(key)) { got.add(key); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `débordement : ${key}`); await shot(p, `10-${key}`); }
        await p.evaluate((name) => {
          const f = document.querySelector('#lie');
          if (f) { f.value = `bluff de ${name}`; f.dispatchEvent(new Event('input', { bubbles: true })); f.form.requestSubmit(); return; }
          const free = (s) => [...document.querySelectorAll(s)].filter((b) => !b.disabled);
          const any = (a) => a[Math.floor(Math.random() * a.length)]?.click();
          const ph = document.body.dataset.phase;
          if (ph === 'qui') { any(free('[data-k=vote]')); any(free('[data-k=bet]')); free('[data-do=qui]')[0]?.click(); return; }
          if (['bluffV', 'bet'].includes(ph) && document.querySelector('.sel') && Math.random() < 0.8) return;
          any(free('[data-do=ans],[data-do=pass],[data-do=bet],[data-do=power],[data-do=gage]'));
        }, k);
      }
      if (!cut && got.has('qui')) { cut = true; await ps[2].reload(); await ps[2].click('text=Rejoindre la partie'); await ps[0].reload(); await ps[0].click('text=Rejoindre la partie'); }
      await ps[0].waitForTimeout(60);
    }
    assert.equal(ended, 4, `phases vues : ${[...got]}`);
    await ps[3].waitForSelector('.gage .elu', { timeout: 5000 });
    for (const k of ['intro', 'bomb', 'bomb-moi', 'boom', 'qui', 'quiR', 'bluffW', 'bluffV', 'bluffR', 'bet', 'casQ', 'casR', 'roundEnd']) assert.ok(got.has(k), `écran ${k} vu`);
    await shot(ps[0], '90-fin');
    const ranks = await Promise.all(ps.map((p) => p.textContent('.rank'))); assert.equal(new Set(ranks).size, 1, 'même classement partout');
    await ps[0].click('text=Rejouer'); await ps[3].waitForSelector('text=Tu es à table');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); srv.close(); }
});
