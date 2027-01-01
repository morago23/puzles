const APP_CACHE = 'puzzlearte-app-v3';
const REMOTE_CACHE = 'puzzlearte-remote-v2';
const MAX_REMOTE_ENTRIES = 120;

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icon.svg',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './src/app.js',
  './src/audio.js',
  './src/gallery.js',
  './src/photos.js',
  './src/puzzleEngine.js',
  './src/storage.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([APP_CACHE, REMOTE_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !validCaches.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxEntries) {
    const excess = keys.length - maxEntries;
    await Promise.all(keys.slice(0, excess).map((req) => cache.delete(req)));
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Navegación principal: primero red, si no hay conexión devuelve la caché
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(APP_CACHE).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // Archivos locales de la app: caché primero, con actualización en segundo plano
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(APP_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  // Fotos remotas (picsum.photos): caché bajo demanda para que las ya abiertas funcionen offline.
  // Importante: no devolver respuestas opacas (no-cors) a peticiones CORS (canvas), porque el navegador
  // las rechaza y falla al iniciar el puzzle.
  if (url.hostname === 'picsum.photos' || url.hostname.endsWith('.picsum.photos')) {
    event.respondWith(
      caches.open(REMOTE_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const canUseCached =
          cached && (request.mode !== 'cors' || cached.type !== 'opaque');
        if (canUseCached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok && response.type === 'cors') {
            cache.put(request, response.clone());
            trimCache(REMOTE_CACHE, MAX_REMOTE_ENTRIES);
          }
          return response;
        } catch {
          return canUseCached ? cached : Response.error();
        }
      })
    );
  }
});
