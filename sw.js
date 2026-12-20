// SwishFish: The Plane Game — Offline PWA Service Worker
// Enables full Airplane Mode gameplay (all art, islands, Outer Space, Christmas theme & iOS Range audio)
// while keeping code/HTML Network-First so online users always receive updates immediately.

const CACHE_VERSION = 'swishfish-offline-v23';

// Core shell + JS/CSS + all active art & audio precached on install
const CORE_PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './styles.css',
  './src/main.js',
  './src/constants.js',
  './src/storage.js',
  './src/audio.js',
  './src/renderer.js',
  './src/engine.js',
  './src/ui.js',
  './src/config.js',
  './src/leaderboard.js',
  './src/cloud.js',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-16.png',
  './assets/icons/favicon-32.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/art/splash-welcome.jpg',
  './assets/art/swishfish-brand-logo.webp',
  './assets/art/title-logo-plane.webp',
  './assets/art/title-logo-game.webp',
  './assets/art/lose-clouds.jpg',
  './assets/art/lose-fuel.jpg',
  './assets/art/lose-space-clouds.jpg',
  './assets/art/lose-space-fuel.jpg',
  './assets/art/lose-space-alien.jpg',
  './assets/art/lose-xmas-clouds.jpg',
  './assets/art/lose-xmas-fuel.jpg',
  './assets/art/lose-retro-clouds.jpg',
  './assets/art/lose-retro-fuel.jpg',
];

const MEDIA_PRECACHE = [
  // Tropical islands & boats
  './assets/art/islands/island-atoll.webp',
  './assets/art/islands/island-cove.webp',
  './assets/art/islands/island-lighthouse.webp',
  './assets/art/islands/island-pyramid.webp',
  './assets/art/islands/island-village.webp',
  './assets/art/islands/island-volcano.webp',
  './assets/art/boats/boat-cruiser.webp',
  './assets/art/boats/boat-pirate.webp',
  './assets/art/boats/boat-sailboat.webp',
  // Outer Space sprites
  './assets/art/space/space-astronaut.webp',
  './assets/art/space/space-icegiant.webp',
  './assets/art/space/space-mars.webp',
  './assets/art/space/space-moon.webp',
  './assets/art/space/space-rocket.webp',
  './assets/art/space/space-satellite.webp',
  './assets/art/space/space-saturn.webp',
  // Christmas islands & Christmas Outer Space sprites
  './assets/art/xmas/xmas-castle.webp',
  './assets/art/xmas/xmas-gingerbread.webp',
  './assets/art/xmas/xmas-lighthouse.webp',
  './assets/art/xmas/xmas-snowman.webp',
  './assets/art/xmas/xmas-village.webp',
  './assets/art/xmas/xmas-workshop.webp',
  './assets/art/xmas/space-xmas-astronaut.webp',
  './assets/art/xmas/space-xmas-icegiant.webp',
  './assets/art/xmas/space-xmas-mars.webp',
  './assets/art/xmas/space-xmas-moon.webp',
  './assets/art/xmas/space-xmas-rocket.webp',
  './assets/art/xmas/space-xmas-satellite.webp',
  './assets/art/xmas/space-xmas-saturn.webp',
  // 8-Bit Retro islands & 8-Bit Outer Space sprites
  './assets/art/retro/retro-castle.webp',
  './assets/art/retro/retro-lighthouse.webp',
  './assets/art/retro/retro-palm.webp',
  './assets/art/retro/retro-pyramid.webp',
  './assets/art/retro/retro-village.webp',
  './assets/art/retro/retro-volcano.webp',
  './assets/art/retro/space-retro-astronaut.webp',
  './assets/art/retro/space-retro-icegiant.webp',
  './assets/art/retro/space-retro-mars.webp',
  './assets/art/retro/space-retro-moon.webp',
  './assets/art/retro/space-retro-rocket.webp',
  './assets/art/retro/space-retro-satellite.webp',
  './assets/art/retro/space-retro-saturn.webp',
  // Classic music & SFX audio
  './assets/audio/Menu.mp3',
  './assets/audio/StoreMusic.mp3',
  './assets/audio/Gameplay.mp3',
  './assets/audio/SoundFX-ButtonPress.wav',
  './assets/audio/SoundFX-Jump.wav',
  './assets/audio/SoundFX-Crash.wav',
  './assets/audio/SoundFX-PowerUp.wav',
  './assets/audio/SoundFX-Thunder.wav',
  './assets/audio/adventuresStampPreload.wav',
  './assets/audio/growingup.mp3',
  './assets/audio/halfTokenFuelRemaining.mp3',
  './assets/audio/jetJumpPowerup.wav',
  './assets/audio/outOfFuelFalling.m4a',
  './assets/audio/reserveTokenPowerUp.mp3',
  './assets/audio/shieldPowerUp.mp3',
  './assets/audio/shinyDingToken.mp3',
  './assets/audio/shrinkingPowerUp.mp3',
  './assets/audio/storeBuy.mp3',
  './assets/audio/useOfWindGust.mp3',
];

async function cacheUrlsSafely(cache, urls, batchSize = 3) {
  for (let i = 0; i < urls.length; i += batchSize) {
    const chunk = urls.slice(i, i + batchSize);
    await Promise.allSettled(
      chunk.map(async (url) => {
        try {
          const res = await fetch(new Request(url, { cache: 'reload' }));
          if (res && res.status === 200) {
            await cache.put(url, res);
          }
        } catch {
          // Ignore individual flaky asset fetches so install still succeeds
        }
      })
    );
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      await cacheUrlsSafely(cache, CORE_PRECACHE, 4);
      await cacheUrlsSafely(cache, MEDIA_PRECACHE, 3);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => (key !== CACHE_VERSION ? caches.delete(key) : Promise.resolve()))
      );
      await self.clients.claim();
    })()
  );
});

// Serve proper HTTP 206 Partial Content from cached full audio responses (required by iOS Safari <audio>!)
async function buildRangeResponse(request, fullResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader) return fullResponse;

  const buf = await fullResponse.arrayBuffer();
  const total = buf.byteLength;
  const match = /bytes=(\d*)-(\d*)/i.exec(rangeHeader);
  if (!match) return fullResponse;

  let start = match[1] ? parseInt(match[1], 10) : 0;
  let end = match[2] ? parseInt(match[2], 10) : total - 1;
  if (Number.isNaN(start) || start < 0) start = 0;
  if (Number.isNaN(end) || end >= total) end = total - 1;
  if (start > end || start >= total) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    });
  }

  const sliced = buf.slice(start, end + 1);
  const headers = new Headers(fullResponse.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
  headers.set('Content-Length', String(sliced.byteLength));
  headers.set('Accept-Ranges', 'bytes');

  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers,
  });
}

async function matchFromCache(request) {
  const cache = await caches.open(CACHE_VERSION);
  const exact = await cache.match(request);
  if (exact) return exact;
  return cache.match(request, { ignoreSearch: true });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept cross-origin requests (Supabase Cloud Save / Global Leaderboard APIs)
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  // Never cache the Admin Portal, Story Studio, or Tower Defense — always hit live network
  if (
    path.startsWith('/story') ||
    path.startsWith('/towerdefense') ||
    path.endsWith('/admin.html') ||
    path.endsWith('/admin.js') ||
    path.endsWith('/admin.css')
  ) return;
  const isNav = request.mode === 'navigate' || path.endsWith('/') || path.endsWith('/index.html');
  const isCode =
    isNav ||
    path.endsWith('.js') ||
    path.endsWith('.css') ||
    path.endsWith('.json');
  const hasRange = request.headers.has('range');

  // 1. HTML / JS / CSS / Manifest: Network-First so online users always get fresh updates,
  //    falling back seamlessly to cached files when offline (Airplane Mode)!
  if (isCode) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.status === 200) {
            cache.put(request, networkRes.clone()).catch(() => {});
            // Also keep base pathname fresh for ignoreSearch offline lookups
            if (url.search) {
              cache.put(url.origin + url.pathname, networkRes.clone()).catch(() => {});
            }
          }
          return networkRes;
        } catch {
          const cached = await matchFromCache(request);
          if (cached) return cached;
          if (isNav) {
            const fallback = await cache.match('./index.html') || (await cache.match('./'));
            if (fallback) return fallback;
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        }
      })()
    );
    return;
  }

  // 2. Static Art, Icons & Audio: Cache-First (with proper 206 Range slicing for iOS Safari audio)
  //    and automatic background cache fill for any newly added asset!
  event.respondWith(
    (async () => {
      const cached = await matchFromCache(request);
      if (cached) {
        return hasRange ? buildRangeResponse(request, cached.clone()) : cached;
      }

      try {
        const networkRes = await fetch(request);
        if (networkRes && networkRes.status === 200) {
          const cache = await caches.open(CACHE_VERSION);
          cache.put(request, networkRes.clone()).catch(() => {});
          if (url.search) {
            cache.put(url.origin + url.pathname, networkRes.clone()).catch(() => {});
          }
        }
        return networkRes;
      } catch {
        return new Response('', { status: 503, statusText: 'Offline' });
      }
    })()
  );
});
