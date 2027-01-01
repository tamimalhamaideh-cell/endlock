/**
 * endlock-sw.js — Endlock Studio (Virtual OS Layer 3)
 * Safe Scoped Service Worker Virtual Preview Server
 *
 * STRICT SCOPE ISOLATION:
 *   - Registered ONLY with `{ scope: '/__preview__/' }`
 *   - Intercepts ONLY `/__preview__/<projectId>/*` requests (NEVER `/`, `/api/*`, or app assets)
 *   - Serves compiled JS/CSS/HTML bundles from memory
 *   - Supports client-side multi-page React routing (`history.pushState` fallback to `index.html`)
 *   - Caches `esm.sh` / `cdn.jsdelivr.net` CDN packages locally for preview clients
 */

const PREVIEW_PREFIX = '/__preview__/';
const CDN_CACHE_NAME = 'endlock-preview-cdn-v1';
const ALLOWED_CDN_HOSTS = new Set(['esm.sh', 'cdn.jsdelivr.net', 'unpkg.com']);

// Map<projectId, { indexHtml: string, files: Record<string, { body: string, contentType: string }> }>
const previewBundles = new Map();

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'REGISTER_PREVIEW_BUNDLE' && typeof data.projectId === 'string') {
    const projectId = data.projectId.trim();
    if (!projectId) return;
    previewBundles.set(projectId, {
      indexHtml: typeof data.indexHtml === 'string' ? data.indexHtml : '<!doctype html><html><body></body></html>',
      files: data.files && typeof data.files === 'object' ? data.files : {},
    });
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({ ok: true, projectId });
    }
  } else if (data.type === 'DELETE_PREVIEW_BUNDLE' && typeof data.projectId === 'string') {
    previewBundles.delete(data.projectId.trim());
  }
});

function inferContentType(path) {
  const lower = String(path || '').toLowerCase();
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'application/javascript; charset=utf-8';
  if (lower.endsWith('.css')) return 'text/css; charset=utf-8';
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.html')) return 'text/html; charset=utf-8';
  return 'text/plain; charset=utf-8';
}

function hasFileExtension(subPath) {
  const lastSegment = String(subPath || '').split('/').pop() || '';
  return /\.[a-zA-Z0-9]{1,8}$/.test(lastSegment);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // 1. Intercept ONLY same-origin `/__preview__/<projectId>/*` requests
  if (url.origin === self.location.origin && url.pathname.startsWith(PREVIEW_PREFIX)) {
    const rest = url.pathname.slice(PREVIEW_PREFIX.length);
    const slashIdx = rest.indexOf('/');
    const projectId = slashIdx === -1 ? rest : rest.slice(0, slashIdx);
    const subPath = slashIdx === -1 ? 'index.html' : rest.slice(slashIdx + 1) || 'index.html';

    const bundle = previewBundles.get(projectId);
    if (!bundle) {
      event.respondWith(
        new Response('<!doctype html><html><body style="font-family:sans-serif;padding:24px;">Preview bundle not registered yet.</body></html>', {
          status: 404,
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        })
      );
      return;
    }

    const directFile = bundle.files[subPath];
    if (directFile) {
      event.respondWith(
        new Response(directFile.body, {
          status: 200,
          headers: {
            'Content-Type': directFile.contentType || inferContentType(subPath),
            'Cache-Control': 'no-store',
          },
        })
      );
      return;
    }

    // SPA client-side routing fallback for history.pushState routes inside preview
    if (request.mode === 'navigate' || !hasFileExtension(subPath)) {
      event.respondWith(
        new Response(bundle.indexHtml, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        })
      );
      return;
    }

    event.respondWith(new Response('Not found in preview bundle', { status: 404 }));
    return;
  }

  // 2. Cache esm.sh / jsdelivr CDN modules locally for instant offline repeat preview loads
  if (ALLOWED_CDN_HOSTS.has(url.hostname)) {
    event.respondWith(
      (async () => {
        try {
          const cache = await caches.open(CDN_CACHE_NAME);
          const hit = await cache.match(request);
          if (hit) return hit;
          const res = await fetch(request);
          if (res && res.ok) {
            cache.put(request, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          return fetch(request);
        }
      })()
    );
  }
});
