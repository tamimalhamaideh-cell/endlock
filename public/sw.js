const CACHE_NAME = 'endlock-v4';

const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

const STATIC_ASSET_RE =
  /\.(?:mjs|js|css|wasm|json|webmanifest|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|map)$/i;

function isStaticAssetPath(pathname) {
  return (
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/vendor/') ||
    pathname.startsWith('/favicon') ||
    STATIC_ASSET_RE.test(pathname)
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((oldKey) => caches.delete(oldKey)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Bypass ALL cross-origin requests (fonts.googleapis.com, fonts.gstatic.com, esm.sh, cdn.jsdelivr.net, image.pollinations.ai, etc.)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Bypass API, internal DB, and scoped preview endpoints
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/__endlock_db/') ||
    url.pathname.startsWith('/__preview__/')
  ) {
    return;
  }

  // HTML page navigations (strictly non-static paths): network-first so deploys always pick up fresh /assets/*.js hashes
  if (request.mode === 'navigate' && !isStaticAssetPath(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put('/index.html', copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.match('/index.html'))
            .then((cached) => cached || new Response('', { status: 504 }))
            .catch(() => new Response('', { status: 504 }))
        )
    );
    return;
  }

  // Static assets (/assets/*, .js, .css, .wasm, .json, .svg, .png, etc.):
  // Never serve or cache text/html fallback responses, and always resolve to a valid Response
  if (isStaticAssetPath(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        fetch(request)
          .then((response) => {
            const ct = (response.headers.get('content-type') || '').toLowerCase();
            if (response && response.ok && !ct.includes('text/html')) {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() =>
            cache
              .match(request)
              .then((cached) => {
                if (cached) {
                  const ct = (cached.headers.get('content-type') || '').toLowerCase();
                  if (!ct.includes('text/html')) return cached;
                }
                return new Response('', { status: 504 });
              })
              .catch(() => new Response('', { status: 504 }))
          )
      )
    );
    return;
  }

  // All other same-origin GET requests: network-first with safe 504 fallback
  event.respondWith(fetch(request).catch(() => new Response('', { status: 504 })));
});
