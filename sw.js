// Keeps the site on the phone: pages and code come from the network when it answers within 2 s
// (so updates show at once), otherwise from the saved copy; word data is saved the first time it is used.
const CACHE = 'de-phonics-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/data/')) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const net = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
    const slow = new Promise(res => setTimeout(res, 2000)).then(() => c.match(req, { ignoreSearch: true }));
    try { return (await Promise.race([net, slow])) || await net; }
    catch { return (await c.match(req, { ignoreSearch: true })) || Response.error(); }
  }));
});
