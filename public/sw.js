const CACHE_NAME = 'endlock-studio-offline-v2';
const RUNTIME_CACHE = 'endlock-studio-runtime-v2';

const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

const TRUSTED_RUNTIME_HOSTS = new Set([
  'cdn.babylonjs.com',
  'js.puter.com',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'cdnjs.cloudflare.com',
  'cdn.tailwindcss.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]);

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key !== CACHE_NAME && key !== RUNTIME_CACHE)
            .map(oldKey => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/__endlock_db/')) {
    return;
  }

  // Trusted CDN scripts & fonts: cache-first / stale-while-revalidate for zero-network boot
  if (url.origin !== self.location.origin) {
    if (!TRUSTED_RUNTIME_HOSTS.has(url.hostname)) return;
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(cache =>
        cache.match(request).then(cached => {
          const networkFetch = fetch(request)
            .then(res => {
              if (res && (res.ok || res.type === 'opaque')) {
                cache.put(request, res.clone()).catch(() => {});
              }
              return res;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // HTML page navigations: stale-while-revalidate + instant offline /index.html fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match('/index.html').then(cached => {
          const networkFetch = fetch(request)
            .then(response => {
              if (response && response.ok) {
                cache.put('/index.html', response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => cached || Response.error());
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Stale-while-revalidate for all Vite bundles, WASM modules, styles, and icons
  event.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(request).then(cached => {
        const fetchPromise = fetch(request)
          .then(response => {
            if (response && response.ok) {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    )
  );
});
