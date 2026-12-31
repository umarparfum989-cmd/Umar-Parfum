// Ilova internetsiz ham ochilsin. /api/ hech qachon saqlanmaydi: narx va buyurtma doim serverdan.
const SHELL = 'qobiq-1', PICS = 'rasm-1';
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(['/', '/manifest.webmanifest', '/belgi-192.png'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== PICS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') { // avval yangi sahifa, internet bo'lmasa saqlangani
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok && u.pathname === '/') { const c = r.clone(); e.waitUntil(caches.open(SHELL).then(s => s.put('/', c))); }
      return r;
    }).catch(() => caches.match('/')));
  } else if (u.pathname.startsWith('/rasm/')) {
    e.respondWith(caches.open(PICS).then(async s => {
      const hit = await s.match(e.request); if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) { const c = r.clone(); e.waitUntil(s.put(e.request, c).then(() => s.keys()).then(ks => Promise.all(ks.slice(0, Math.max(0, ks.length - 150)).map(k => s.delete(k)))).catch(() => {})); }
      return r;
    }));
  } else e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then(r => r || Response.error())));
});
