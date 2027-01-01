// Réseau d'abord pour l'app (mises à jour immédiates), cache en secours : le planning reste consultable hors ligne.
const CACHE = 'flane-v23';
const ASSETS = ['./', './index.html', './style.css', './manifest.webmanifest', './js/app.js', './js/engine.js', './js/hours.js', './js/api.js', './js/pdf.js', './js/food.js', './js/kinds.js', './js/booking.js', './js/weather.js', './js/share.js', './js/sync.js', './js/guide.js', './js/budget.js',
  './vendor/leaflet.js', './vendor/leaflet.css', './vendor/jspdf.umd.min.js', './vendor/DejaVuSansCondensed.ttf', './vendor/DejaVuSansCondensed-Bold.ttf', './icons/icon.svg', './icons/icon-180.png',
  '../fonts/inter-400.woff2', '../fonts/inter-600.woff2', '../fonts/inter-800.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Ne touche qu'à ses propres caches : Run Coach vit sur la même origine.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('flane-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' })
    .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
