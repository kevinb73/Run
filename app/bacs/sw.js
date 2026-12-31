// Réseau d'abord (mises à jour immédiates), cache en secours : la dernière base relevée reste consultable hors ligne.
const CACHE = 'bacs-v5';
const ASSETS = ['./', './index.html', './style.css', './manifest.webmanifest', './js/app.js', './js/base.js', './js/player.js', './js/dates.js', './js/podcasts.js', './fonts/archivo.woff2', './icons/icon.svg', './icons/icon-180.png'];
const DONNEES = 'https://raw.githubusercontent.com/kevinb73/Run/bacs-donnees/';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Ne touche qu'à ses propres caches : d'autres apps vivent sur la même origine.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('bacs-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { url, method } = e.request;
  if (method !== 'GET' || !(url.startsWith(DONNEES) || new URL(url).origin === location.origin)) return;
  e.respondWith(fetch(url, { cache: 'no-cache' })
    .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ?? Response.error()));
});
