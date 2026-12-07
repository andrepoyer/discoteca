// Keeps the app's screens (HTML, CSS, JS, icons) available offline. Always tries the network first,
// so a new deploy shows up right away; the saved copy is only used when there is no network.
// The collection itself is saved by the app (store.js), and the API is never cached here.
const CACHE = 'discoteca-shell-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/covers/')) return;
  // Every page of the app is the same document (routes live in the hash).
  const key = req.mode === 'navigate' ? '/' : req;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res.ok) await cache.put(key, res.clone());
        return res;
      } catch (err) {
        const saved = await cache.match(key, { ignoreSearch: req.mode === 'navigate' });
        if (saved) return saved;
        throw err;
      }
    })(),
  );
});
