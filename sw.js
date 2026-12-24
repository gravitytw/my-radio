// Roy's Radio service worker v4.7.6
// HTML / version.json / sw.js: network-first (always fresh, fixes version drift)
// css/js/icons (versioned with ?v=): cache-first
// Audio streams & cross-origin: never intercepted.
const CACHE = 'roy-radio-v4.7.6';
const CORE = ['./index.html', './manifest.json', './version.json', './icon-180.png', './icon-192.png', './icon-512.png',
  './css/style.css?v=4.7.6'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const isFresh = url.pathname.endsWith('.html') || url.pathname.endsWith('version.json') ||
    url.pathname.endsWith('sw.js') || url.pathname.endsWith('/');
  if (isFresh) {
    e.respondWith(fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
    return res;
  })));
});
