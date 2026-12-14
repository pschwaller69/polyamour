// Rend l'application installable et affiche une page hors ligne.
// Les pages viennent toujours du serveur ; seuls les fichiers statiques sont en cache.
const VERSION = 'poly-0.1.0';
const STATIQUES = ['/assets/app.css?v=0.1.0', '/assets/app.js?v=0.1.0', '/assets/icons/icon.svg', '/assets/icons/icon-192.png', '/offline.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(STATIQUES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(fetch(req).catch(() => caches.match('/offline.html'))); return; }
  if (u.pathname.startsWith('/assets/')) {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
