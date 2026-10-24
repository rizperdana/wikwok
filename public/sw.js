/* Wikwok service worker. The build script inlines the build id and precache list. */
const BUILD = '__BUILD__';
const PRECACHE = __PRECACHE__;
const SHELL = `wikwok-shell-${BUILD}`;
const API_CACHE = 'wikwok-api';
const IMAGE_CACHE = 'wikwok-images';
const KEEP_API = 50;
const KEEP_IMAGES = 80;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => {
        // First-ever install: activate right away. Updates wait for the user's "Reload" tap.
        if (!self.registration.active) return self.skipWaiting();
      })
      .catch(() => {}),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('wikwok-shell-') && k !== SHELL).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= max) return;
  await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res && res.ok) cache.put(request, res.clone()).catch(() => {});
  return res;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(API_CACHE);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      if (res && res.ok) {
        cache.put(request, res.clone()).catch(() => {});
        trim(API_CACHE, KEEP_API).catch(() => {});
      }
      return res;
    })
    .catch(() => null);
  if (hit) return hit;
  const res = await network;
  return res || new Response(JSON.stringify({}), { status: 503, headers: { 'Content-Type': 'application/json' } });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Same-origin: app shell and static files.
  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/sw.js')) return;
    if (request.mode === 'navigate') {
      event.respondWith(
        fetch(request)
          .then((res) => {
            if (res && res.status === 200) return res;
            throw new Error('not found');
          })
          .catch(async () => {
            const cache = await caches.open(SHELL);
            const exact = await cache.match(url.pathname);
            return exact || (await cache.match('/wikwok/index.html')) || (await cache.match('/wikwok/')) || Response.error();
          }),
      );
      return;
    }
    event.respondWith(
      cacheFirst(request, SHELL).catch(() => fetch(request)),
    );
    return;
  }

  // Wikipedia API JSON: stale-while-revalidate, except random batches (must always be fresh).
  if (url.hostname.endsWith('.wikipedia.org') && url.pathname === '/w/api.php') {
    if (url.searchParams.get('generator') === 'random') return; // network only
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  // Reader HTML and summary responses: stale-while-revalidate so opened articles stay readable offline.
  if (url.hostname.endsWith('.wikipedia.org') && url.pathname.startsWith('/api/rest_v1/page/')) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  // Wikimedia and Giphy images: cache-first with a cap.
  if (
    url.hostname === 'upload.wikimedia.org' ||
    url.hostname === 'thumb.wikimedia.org' ||
    /^media\d*\.giphy\.com$/.test(url.hostname)
  ) {
    event.respondWith(
      cacheFirst(request, IMAGE_CACHE)
        .then((res) => {
          trim(IMAGE_CACHE, KEEP_IMAGES).catch(() => {});
          return res;
        })
        .catch(() => fetch(request)),
    );
    return;
  }

  // Everything else (REST page HTML, metrics, ads) goes straight to the network.
});
