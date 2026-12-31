/**
 * pwaProjectPackager.ts — Endlock Studio
 * Builds a complete Cloudflare Pages-ready Vite + React + TypeScript + Tailwind + schema.sql
 * + installable iOS/Android Mobile PWA (manifest.json + sw.js + PNG icons) project bundle.
 */

import type { StudioVfsMap } from './inBrowserCompiler';
import type { AppBlueprintGraph } from './appArchitectBrain';
import { getExecutiveTheme } from './themeEngine';
import { getScriptLayoutStyle } from './i18nEngine';

function parseHexRgb(hex: string): [number, number, number] {
  const clean = String(hex || '#047857').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16) || 4,
    parseInt(full.slice(2, 4), 16) || 120,
    parseInt(full.slice(4, 6), 16) || 87,
  ];
}

// CRC32 lookup table for valid PNG chunks (zero external dependencies)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function writeU32BE(target: Uint8Array, offset: number, val: number): void {
  target[offset] = (val >>> 24) & 0xff;
  target[offset + 1] = (val >>> 16) & 0xff;
  target[offset + 2] = (val >>> 8) & 0xff;
  target[offset + 3] = val & 0xff;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(4 + 4 + data.length + 4);
  writeU32BE(chunk, 0, data.length);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  const crc = crc32(chunk.subarray(4, 8 + data.length));
  writeU32BE(chunk, 8 + data.length, crc);
  return chunk;
}

function deflateStored(raw: Uint8Array): Uint8Array {
  const maxBlock = 65535;
  const blocks: Uint8Array[] = [];
  let pos = 0;
  while (pos < raw.length || pos === 0) {
    const end = Math.min(raw.length, pos + maxBlock);
    const len = end - pos;
    const isFinal = end >= raw.length ? 1 : 0;
    const hdr = new Uint8Array(5 + len);
    hdr[0] = isFinal;
    hdr[1] = len & 0xff;
    hdr[2] = (len >>> 8) & 0xff;
    const nlen = ~len & 0xffff;
    hdr[3] = nlen & 0xff;
    hdr[4] = (nlen >>> 8) & 0xff;
    hdr.set(raw.subarray(pos, end), 5);
    blocks.push(hdr);
    pos = end;
    if (raw.length === 0) break;
  }
  const bodyLen = blocks.reduce((acc, b) => acc + b.length, 0);
  const out = new Uint8Array(2 + bodyLen + 4);
  out[0] = 0x78;
  out[1] = 0x01;
  let off = 2;
  for (const b of blocks) {
    out.set(b, off);
    off += b.length;
  }
  writeU32BE(out, off, adler32(raw));
  return out;
}

/** Generates a real valid RGBA PNG brand icon (180x180, 192x192, or 512x512) with safe-zone rounded emblem */
export function generateSolidBrandPng(
  size: number,
  bgHex: string,
  accentHex: string,
  maskable: boolean
): Uint8Array {
  const [br, bg, bb] = parseHexRgb(bgHex);
  const [ar, ag, ab] = parseHexRgb(accentHex);

  const stride = size * 3 + 1;
  const raw = new Uint8Array(stride * size);
  const padRatio = maskable ? 0.2 : 0.12;
  const minBound = Math.floor(size * padRatio);
  const maxBound = Math.ceil(size * (1 - padRatio));
  const center = size / 2;
  const innerRadius = size * (maskable ? 0.16 : 0.2);

  for (let y = 0; y < size; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // no filter
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 3;
      const inSquare = x >= minBound && x < maxBound && y >= minBound && y < maxBound;
      const dx = x - center;
      const dy = y - center;
      const inEmblem = Math.sqrt(dx * dx + dy * dy) <= innerRadius;
      if (inEmblem) {
        raw[px] = 255;
        raw[px + 1] = 255;
        raw[px + 2] = 255;
      } else if (inSquare) {
        raw[px] = ar;
        raw[px + 1] = ag;
        raw[px + 2] = ab;
      } else {
        raw[px] = br;
        raw[px + 1] = bg;
        raw[px + 2] = bb;
      }
    }
  }

  const ihdr = new Uint8Array(13);
  writeU32BE(ihdr, 0, size);
  writeU32BE(ihdr, 4, size);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = makePngChunk('IHDR', ihdr);
  const idatChunk = makePngChunk('IDAT', deflateStored(raw));
  const iendChunk = makePngChunk('IEND', new Uint8Array(0));

  const png = new Uint8Array(sig.length + ihdrChunk.length + idatChunk.length + iendChunk.length);
  let off = 0;
  for (const part of [sig, ihdrChunk, idatChunk, iendChunk]) {
    png.set(part, off);
    off += part.length;
  }
  return png;
}

export function buildCloudflarePwaProjectFiles(
  vfs: StudioVfsMap,
  graph: AppBlueprintGraph
): Record<string, string | Uint8Array> {
  const theme = getExecutiveTheme(graph.themeId);
  const layout = getScriptLayoutStyle(graph.lang);
  const accentHex = graph.buttonAccentOverride || theme.accent10;
  const isAr = graph.lang === 'ar' || graph.lang === 'ur';
  const appName = isAr ? graph.brandAr : graph.brandEn;
  const shortName = appName.slice(0, 12).trim() || 'EndlockApp';
  const safePkgName = graph.blueprintId.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'endlock-studio-app';

  const manifestObj = {
    id: '/',
    name: appName,
    short_name: shortName,
    description: isAr ? graph.subtitleAr : graph.subtitleEn,
    lang: graph.lang,
    dir: layout.dir,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: accentHex,
    background_color: theme.primary60,
    icons: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };

  const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${theme.primary60}"/>
  <rect x="64" y="64" width="384" height="384" rx="88" fill="${accentHex}"/>
  <circle cx="256" cy="256" r="88" fill="#FFFFFF"/>
</svg>
`;

  const swJs = `// Offline-first Service Worker — Generated by Endlock Studio
const CACHE_NAME = 'endlock-pwa-${safePkgName}-v1';
const APP_SHELL = ['/', '/index.html', '/manifest.json', '/icon.svg', '/pwa-192x192.png', '/pwa-512x512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          return res;
        })
    )
  );
});
`;

  const indexHtml = `<!doctype html>
<html lang="${graph.lang}" dir="${layout.dir}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${appName.replace(/</g, '&lt;')}</title>
    <meta name="theme-color" content="${accentHex}" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="${shortName.replace(/"/g, '')}" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="icon" type="image/svg+xml" href="/icon.svg" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+JP:wght@400;600;700&family=Noto+Sans+SC:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function() {
          navigator.serviceWorker.register('/sw.js').catch(function() {});
        });
      }
    </script>
  </body>
</html>
`;

  const mainTsx = `import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
`;

  const indexCss = `@import "tailwindcss";

html, body, #root {
  margin: 0;
  min-height: 100%;
  font-family: ${layout.fontFamily};
  line-height: ${layout.lineHeight};
  word-break: ${layout.wordBreak};
  background: ${theme.primary60};
  color: ${theme.bodyText};
}
`;

  const packageJson = JSON.stringify(
    {
      name: safePkgName,
      private: true,
      version: '1.0.0',
      type: 'module',
      scripts: {
        dev: 'vite',
        build: 'vite build',
        preview: 'vite preview',
      },
      dependencies: {
        react: '^19.0.0',
        'react-dom': '^19.0.0',
      },
      devDependencies: {
        '@tailwindcss/vite': '^4.1.0',
        '@types/react': '^19.0.0',
        '@types/react-dom': '^19.0.0',
        '@vitejs/plugin-react': '^4.4.0',
        tailwindcss: '^4.1.0',
        typescript: '^5.7.0',
        vite: '^6.2.0',
      },
    },
    null,
    2
  );

  const viteConfig = `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
`;

  const tsConfig = JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        useDefineForClassFields: true,
        lib: ['ES2022', 'DOM', 'DOM.Iterable'],
        module: 'ESNext',
        skipLibCheck: true,
        moduleResolution: 'bundler',
        allowImportingTsExtensions: true,
        isolatedModules: true,
        moduleDetection: 'force',
        noEmit: true,
        jsx: 'react-jsx',
        strict: true,
      },
      include: ['src'],
    },
    null,
    2
  );

  const readme = `# ${appName}

Generated by **Endlock Studio** — Vite + React + TypeScript + Tailwind CSS + Installable Mobile PWA + PostgreSQL \`schema.sql\`.

## Deploy to Cloudflare Pages (1 Click)
1. Push or sync this repository to GitHub.
2. In **Cloudflare Pages**, click **Connect to Git** and select this repository.
3. Use these build settings:
   - **Framework preset**: Vite
   - **Build command**: \`npm run build\`
   - **Build output directory**: \`dist\`

## Database Schema (Neon / Supabase)
Run \`schema.sql\` inside your Neon or Supabase SQL Editor to create all typed tables and indexes.

## Mobile PWA Support
Includes \`public/manifest.json\`, \`public/sw.js\`, \`public/icon.svg\`, \`public/pwa-192x192.png\`, \`public/pwa-512x512.png\`, \`public/pwa-maskable-512x512.png\`, and \`public/apple-touch-icon.png\`.
`;

  const bundle: Record<string, string | Uint8Array> = {
    'package.json': packageJson,
    'vite.config.ts': viteConfig,
    'tsconfig.json': tsConfig,
    'index.html': indexHtml,
    '_redirects': '/* /index.html 200\n',
    'README.md': readme,
    'schema.sql': vfs['schema.sql'] || graph.schemaSql,
    'public/manifest.json': JSON.stringify(manifestObj, null, 2),
    'public/sw.js': swJs,
    'public/icon.svg': iconSvg,
    'public/pwa-192x192.png': generateSolidBrandPng(192, theme.primary60, accentHex, false),
    'public/pwa-512x512.png': generateSolidBrandPng(512, theme.primary60, accentHex, false),
    'public/pwa-maskable-512x512.png': generateSolidBrandPng(512, theme.primary60, accentHex, true),
    'public/apple-touch-icon.png': generateSolidBrandPng(180, theme.primary60, accentHex, false),
    'src/main.tsx': mainTsx,
    'src/index.css': indexCss,
    'src/App.tsx': vfs['src/App.tsx'],
    'src/components/Navbar.tsx': vfs['src/components/Navbar.tsx'],
    'src/components/OwnerDashboard.tsx': vfs['src/components/OwnerDashboard.tsx'],
    'src/data/store.ts': vfs['src/data/store.ts'],
  };

  for (const [vfsPath, content] of Object.entries(vfs)) {
    if (!content || typeof content !== 'string') continue;
    if (vfsPath in bundle) continue;
    if (vfsPath === 'manifest.json') continue;
    bundle[vfsPath] = content;
  }

  return bundle;
}
