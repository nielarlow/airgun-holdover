// Offline cache for the app shell. Bump VERSION on every release so phones pick up the update.
const VERSION = '2.5.0';
const CACHE = 'holdover-' + VERSION;
const ASSETS = ['./', './index.html', './target.html', './css/app.css', './fonts/LibreFranklin-latin.woff2',
  './js/app.js', './js/ballistics.js', './js/drag-tables.js', './js/data.js', './js/reticle.js', './js/animals.js', './js/silhouettes.js',
  './js/icons.js', './js/shotcheck.js', './js/groupmath.js', './js/measure.js', './js/scopeset.js', './js/targets.js', './js/fieldcheck.js',
  './js/zeroswitch.js', './js/air.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // weather goes straight to the network
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(resp => {
      if (resp.ok) { const copy = resp.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return resp;
    }).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
