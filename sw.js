// Caché de la app para que abra al instante y funcione sin conexión.
const CACHE = 'finanzas-2026.12.13-4';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'model.js', 'store.js', 'charts.js', 'csv.js', 'demo.js', 'manifest.webmanifest', 'icon-192.png', 'version.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return; // la API de GitHub nunca se cachea
  // red primero (para recibir actualizaciones), caché si no hay conexión
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
