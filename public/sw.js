/* Wizard Chess 3D - offline service worker.
 * __BUILD_ID__ is stamped at build time (vite.config.ts), so every deploy gets
 * its own cache and the old one is deleted on activate.
 *  - Navigations: network first, cached app shell as the offline fallback.
 *  - Content-hashed build files (assets/*-<hash>.js|css): cache first, they never change.
 *  - Everything else (3D models, icons, manifest): stale-while-revalidate, so an
 *    updated model is picked up on the next visit instead of being stuck forever.
 */
const BUILD_ID = '__BUILD_ID__';
const CACHE_NAME = `wizard-chess-${BUILD_ID}`;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const HASHED = /\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.(?:js|css)$/;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // allSettled-style: one missing optional file must not abort the install
      .then((cache) => Promise.all(SHELL.map((u) => cache.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('wizard-chess-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function put(request, response) {
  if (response && response.status === 200 && response.type === 'basic') {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => put('./index.html', response))
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  if (HASHED.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((r) => put(request, r)))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((r) => put(request, r)).catch(() => cached);
      return cached || network;
    })
  );
});
