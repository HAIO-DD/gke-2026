// Zorgt dat de app ook zonder internet opent. Met internet wordt altijd eerst de nieuwste versie opgehaald.
const CACHE = 'gke-app-v2', FONTS = 'gke-fonts-v1';
const FILES = ['./', 'mcq.html', 'stations.html', 'consultatie.html', 'longcase.html', 'vkr.html', 'huisartsenproef.html', 'koffie.html', 'config.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'no-cache' })).catch(() => {}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('gke-') && k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function site(url) {
  const c = await caches.open(CACHE);
  const key = (url.origin + url.pathname).replace(/index\.html$/, '');
  const net = fetch(url.href, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await c.put(key, r.clone()).catch(() => {});
    return r;
  });
  net.catch(() => {});
  const old = await c.match(key);
  if (!old) return net;
  const slow = new Promise(ok => setTimeout(() => ok(old), 5000));
  return Promise.race([net.then(r => r.ok ? r : old, () => old), slow]);
}
async function font(req) {
  const c = await caches.open(FONTS), old = await c.match(req);
  if (old) return old;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') c.put(req, r.clone()).catch(() => {});
  return r;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.href.startsWith(self.registration.scope)) e.respondWith(site(u));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(font(e.request));
});
