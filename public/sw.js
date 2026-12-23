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
const isHashedAsset = (pathname) => pathname.includes('/assets/') && /-[A-Za-z0-9_-]{8,}\\./.test(pathname) && /\\.(?:js|css)$/.test(pathname);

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

/**
 * Cache a successful same-origin response and resolve with the original
 * response only after Cache Storage has finished writing its clone. Keeping
 * the write in the promise chain lets fetch handlers attach it to waitUntil.
 */
function cacheResponse(request, response) {
  if (!response || response.status !== 200 || response.type !== 'basic') {
    return Promise.resolve(response);
  }
  return caches.open(CACHE_NAME)
    .then((cache) => cache.put(request, response.clone()))
    .catch(() => {})
    .then(() => response);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const network = fetch(request).then((response) => cacheResponse('./index.html', response));
    event.waitUntil(network.then(() => undefined).catch(() => undefined));
    event.respondWith(network.catch(() => caches.match('./index.html')));
    return;
  }

  if (isHashedAsset(url.pathname)) {
    const responsePromise = caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => cacheResponse(request, response));
    });
    event.waitUntil(responsePromise.then(() => undefined).catch(() => undefined));
    event.respondWith(responsePromise);
    return;
  }

  const cached = caches.match(request);
  const revalidated = fetch(request)
    .then((response) => cacheResponse(request, response))
    .catch(() => cached);

  // Attach the revalidation to the fetch event synchronously. A worker may
  // otherwise be terminated after returning the stale cached response but
  // before the refreshed model/icon/manifest is written.
  event.waitUntil(revalidated.then(() => undefined).catch(() => undefined));
  event.respondWith(cached.then((hit) => hit || revalidated));
});
