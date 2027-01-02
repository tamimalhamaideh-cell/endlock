const CACHE_NAME = 'endlock-studio-offline-v3';
const RUNTIME_CACHE = 'endlock-studio-runtime-v3';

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

  // HTML page navigations: network-first so deploys never serve stale index.html referencing deleted /assets/*.js hashes
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        fetch(request)
          .then(response => {
            if (response && response.ok) {
              cache.put('/index.html', response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => cache.match('/index.html').then(cached => cached || Response.error()))
      )
    );
    return;
  }

  // Static Vite bundles, WASM modules, styles, and icons: never cache a text/html fallback response
  const isAssetFile =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/favicon') ||
    /\.(?:mjs|js|css|wasm|svg|png|jpe?g|webp|gif|ico|json|webmanifest|woff2?|ttf)$/i.test(url.pathname);

  event.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(request).then(cached => {
        const fetchPromise = fetch(request)
          .then(response => {
            const ct = (response.headers.get('content-type') || '').toLowerCase();
            if (response && response.ok && !(isAssetFile && ct.includes('text/html'))) {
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
