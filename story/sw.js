// SwishFish Story Studio — Dedicated Offline / Airplane Mode Service Worker
// Scoped strictly to /story/ (completely separate from the Plane Game's root sw.js).

const SHELL_CACHE = 'swishstory-shell-v1';
const MEDIA_CACHE = 'swishstory-media-v1';

const CORE_SHELL = [
  './',
  './index.html',
  './studio.css?v=4',
  './studio.js?v=4',
  './config.js?v=4',
  './manifest.json?v=1',
  './data/manuscript.json?v=4',
  './assets/refs/refs_manifest.json?v=4',
  './assets/refs/ref_01.webp',
  './assets/refs/ref_02.webp',
  './assets/refs/ref_03.webp',
  './assets/refs/ref_04.webp',
  './assets/refs/ref_05.webp',
  './assets/icons/apple-touch-icon.png?v=1',
  './assets/icons/icon-192.png?v=1',
  './assets/icons/favicon-32.png?v=1',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          CORE_SHELL.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                k.startsWith('swishstory-') &&
                k !== SHELL_CACHE &&
                k !== MEDIA_CACHE
            )
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function baseUrlWithoutQuery(urlStr) {
  const u = new URL(urlStr);
  return u.origin + u.pathname;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept Supabase REST / RPC API calls (handled by studio.js offline queue)
  if (url.pathname.includes('/rest/v1/')) return;

  // Cache Supabase Storage public images too so cloud-uploaded versions work offline!
  const isSupabaseStorageImg =
    url.hostname.endsWith('.supabase.co') &&
    url.pathname.includes('/storage/v1/object/public/story-assets/');

  const isSameOrigin = url.origin === self.location.origin;
  if (!isSameOrigin && !isSupabaseStorageImg) return;

  const isImage =
    isSupabaseStorageImg ||
    /\.(webp|png|jpe?g|gif|svg)$/i.test(url.pathname);

  // 1. Images: Cache-First (ignoring ?t= cache-bust params on lookup) + background cache fill
  if (isImage) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(MEDIA_CACHE);
        const cleanKey = baseUrlWithoutQuery(request.url);
        const cached =
          (await cache.match(cleanKey)) ||
          (await cache.match(request, { ignoreSearch: true }));
        if (cached) return cached;

        try {
          const netRes = await fetch(request);
          if (netRes && (netRes.status === 200 || netRes.type === 'opaque')) {
            cache.put(cleanKey, netRes.clone()).catch(() => {});
          }
          return netRes;
        } catch {
          return new Response('', { status: 503, statusText: 'Offline' });
        }
      })()
    );
    return;
  }

  // 2. HTML / CSS / JS / JSON Shell: Network-First with seamless offline cache fallback
  event.respondWith(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      const cleanKey = baseUrlWithoutQuery(request.url);
      try {
        const netRes = await fetch(request);
        if (netRes && netRes.status === 200) {
          cache.put(request, netRes.clone()).catch(() => {});
          cache.put(cleanKey, netRes.clone()).catch(() => {});
        }
        return netRes;
      } catch {
        const cached =
          (await cache.match(request)) ||
          (await cache.match(cleanKey)) ||
          (await cache.match(request, { ignoreSearch: true }));
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const fallback =
            (await cache.match('./index.html')) || (await cache.match('./'));
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      }
    })()
  );
});
