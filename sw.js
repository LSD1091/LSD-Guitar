// Permite usar la app sin conexión. Con conexión siempre se pide la versión nueva,
// así que publicar cambios no requiere tocar este archivo (salvo si se añaden ficheros).
const CACHE = 'guitaros-v2';
const FILES = ['./', 'css/styles.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-180.png',
  ...['core','theory','audio','chords','scales','tuner','metronome','tabs','exercises','songs','suggester','recorder','data','app'].map(f => `js/${f}.js`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('guitaros-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  const isFont = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: !isFont });
    if (isFont && cached) return cached;
    try {
      const response = await fetch(request, isFont ? {} : { cache: 'no-cache' });
      if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
      return response;
    } catch (err) {
      return cached || (request.mode === 'navigate' && await cache.match('./')) || Response.error();
    }
  })());
});
