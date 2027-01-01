/**
 * esbuildCompilerWorker.ts — Endlock Studio (Virtual OS Layer 2)
 * Dedicated non-blocking Web Worker running `esbuild-wasm@0.24.2` (cached via CacheStorage)
 * with a custom Virtual Filesystem plugin that resolves local relative imports (`./*`, `@/*`)
 * from memory and maps bare NPM imports to `https://esm.sh/<pkg>?deps=react@18.3.1,react-dom@18.3.1`.
 */

const ESBUILD_ESM_URL = 'https://esm.sh/esbuild-wasm@0.24.2';
const ESBUILD_WASM_URL = 'https://unpkg.com/esbuild-wasm@0.24.2/esbuild.wasm';
const ESBUILD_CACHE_NAME = 'endlock-esbuild-wasm-v1';
const PINNED_REACT_DEPS_QUERY = 'deps=react@18.3.1,react-dom@18.3.1';

interface EsbuildBuildRequest {
  requestId: string;
  files: Record<string, string>;
  entryPoint?: string;
}

interface EsbuildBuildResponse {
  requestId: string;
  ok: boolean;
  code?: string;
  warnings?: string[];
  error?: string;
  compileMs: number;
  engine: 'esbuild-wasm';
}

interface EsbuildPluginBuild {
  onResolve: (
    opts: { filter: RegExp },
    cb: (args: { path: string; importer: string }) => { path: string; namespace?: string; external?: boolean } | null
  ) => void;
  onLoad: (
    opts: { filter: RegExp; namespace: string },
    cb: (args: { path: string }) => { contents: string; loader: 'tsx' | 'ts' | 'jsx' | 'js' | 'css' | 'json' } | null
  ) => void;
}

interface EsbuildModuleLike {
  initialize: (opts: { wasmURL?: string; wasmModule?: WebAssembly.Module; worker?: boolean }) => Promise<void>;
  build: (opts: {
    entryPoints: string[];
    bundle: boolean;
    write: boolean;
    format: 'esm';
    platform: 'browser';
    jsx: 'transform';
    target: string[];
    plugins: Array<{ name: string; setup: (b: EsbuildPluginBuild) => void }>;
  }) => Promise<{
    outputFiles?: Array<{ text: string }>;
    warnings?: Array<{ text: string }>;
  }>;
}

let initPromise: Promise<EsbuildModuleLike> | null = null;

async function fetchCachedWasmModule(): Promise<WebAssembly.Module | null> {
  try {
    let response: Response | undefined;
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(ESBUILD_CACHE_NAME);
      response = (await cache.match(ESBUILD_WASM_URL)) || undefined;
      if (!response) {
        const fetched = await fetch(ESBUILD_WASM_URL);
        if (fetched.ok) {
          await cache.put(ESBUILD_WASM_URL, fetched.clone());
          response = fetched;
        }
      }
    } else {
      const fetched = await fetch(ESBUILD_WASM_URL);
      if (fetched.ok) response = fetched;
    }
    if (!response) return null;
    const bytes = await response.arrayBuffer();
    return await WebAssembly.compile(bytes);
  } catch {
    return null;
  }
}

async function ensureEsbuild(): Promise<EsbuildModuleLike> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const mod = (await import(/* @vite-ignore */ ESBUILD_ESM_URL)) as unknown as EsbuildModuleLike;
    const compiledModule = await fetchCachedWasmModule();
    if (compiledModule) {
      await mod.initialize({ wasmModule: compiledModule, worker: false });
    } else {
      await mod.initialize({ wasmURL: ESBUILD_WASM_URL, worker: false });
    }
    return mod;
  })().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}

function normalizePosix(basePath: string, rel: string): string {
  const joined = rel.startsWith('@/')
    ? `src/${rel.slice(2)}`
    : rel.startsWith('/')
      ? rel.slice(1)
      : `${basePath.split('/').slice(0, -1).join('/')}/${rel}`;
  const out: string[] = [];
  for (const part of joined.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

function resolveVfsPath(files: Record<string, string>, raw: string): string | null {
  const candidates = [
    raw,
    `${raw}.tsx`,
    `${raw}.ts`,
    `${raw}.jsx`,
    `${raw}.js`,
    `${raw}/index.tsx`,
    `${raw}/index.ts`,
    `${raw}/index.js`,
  ];
  for (const c of candidates) {
    if (Object.prototype.hasOwnProperty.call(files, c)) return c;
  }
  return null;
}

function inferLoader(filePath: string): 'tsx' | 'ts' | 'jsx' | 'js' | 'css' | 'json' {
  if (filePath.endsWith('.tsx')) return 'tsx';
  if (filePath.endsWith('.ts')) return 'ts';
  if (filePath.endsWith('.jsx')) return 'jsx';
  if (filePath.endsWith('.css')) return 'css';
  if (filePath.endsWith('.json')) return 'json';
  return 'js';
}

const VFS_NAMESPACE = 'endlock-vfs';

self.onmessage = async (event: MessageEvent<EsbuildBuildRequest>) => {
  const req = event.data;
  if (!req || !req.requestId || !req.files) return;
  const t0 = performance.now();

  try {
    const esbuild = await ensureEsbuild();
    const files = req.files;
    const entry = req.entryPoint || (files['src/main.tsx'] ? 'src/main.tsx' : 'src/App.tsx');

    const result = await esbuild.build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      jsx: 'transform',
      target: ['es2020'],
      plugins: [
        {
          name: 'endlock-vfs-plugin',
          setup(build) {
            build.onResolve({ filter: /.*/ }, (args) => {
              if (!args.importer) {
                return { path: args.path, namespace: VFS_NAMESPACE };
              }
              if (
                args.path.startsWith('.') ||
                args.path.startsWith('@/') ||
                args.path.startsWith('/')
              ) {
                const candidate = normalizePosix(args.importer, args.path);
                const hit = resolveVfsPath(files, candidate);
                if (hit) return { path: hit, namespace: VFS_NAMESPACE };
                return { path: candidate, namespace: VFS_NAMESPACE };
              }
              if (
                args.path === 'react' ||
                args.path === 'react-dom' ||
                args.path.startsWith('react/') ||
                args.path.startsWith('react-dom/')
              ) {
                return { path: args.path, external: true };
              }
              if (args.path.startsWith('http://') || args.path.startsWith('https://')) {
                return { path: args.path, external: true };
              }
              // Map bare NPM imports to esm.sh with pinned React 18.3.1 deps to prevent duplicate React instances
              return {
                path: `https://esm.sh/${args.path}?${PINNED_REACT_DEPS_QUERY}`,
                external: true,
              };
            });

            build.onLoad({ filter: /.*/, namespace: VFS_NAMESPACE }, (args) => {
              const hit = resolveVfsPath(files, args.path);
              if (hit) {
                return {
                  contents: files[hit] || '',
                  loader: inferLoader(hit),
                };
              }
              // Safe stub so unresolved relative imports never crash worker output
              return {
                contents: 'export default {};',
                loader: 'js',
              };
            });
          },
        },
      ],
    });

    const outCode = result.outputFiles?.[0]?.text || '';
    const response: EsbuildBuildResponse = {
      requestId: req.requestId,
      ok: Boolean(outCode),
      code: outCode,
      warnings: (result.warnings || []).map((w) => w.text),
      compileMs: Number((performance.now() - t0).toFixed(2)),
      engine: 'esbuild-wasm',
    };
    (self as unknown as Worker).postMessage(response);
  } catch (err) {
    const response: EsbuildBuildResponse = {
      requestId: req.requestId,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      compileMs: Number((performance.now() - t0).toFixed(2)),
      engine: 'esbuild-wasm',
    };
    (self as unknown as Worker).postMessage(response);
  }
};
