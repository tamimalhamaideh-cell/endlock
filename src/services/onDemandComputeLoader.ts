/**
 * On-Demand Client-Side Compute Offloading ("5TB Trick" + "20TB Virtual Cloud" Upgrade)
 * Zero-bloat browser CDN module streamer backed by Layer 1 Persistent SSD Cache
 * (`CacheStorage` with <= 15% free-space quota safety guard) + in-memory Promise Map,
 * plus Layer 2 On-Demand Local Browser AI (Transformers.js WebGPU / WASM).
 */

import {
  TRANSFORMERS_CDN_FALLBACK,
  TRANSFORMERS_CDN_PRIMARY,
  fetchWithPersistentSsdCache,
  loadLocalBrowserAI,
} from './virtualCloud20TB';

export type ComputeCapabilityId =
  | 'pyodide'
  | 'pglite'
  | 'three'
  | 'phaser'
  | 'chart.js'
  | 'canvas-confetti'
  | 'ffmpeg'
  | 'transformers-ai';

export interface ComputeCapabilityDescriptor {
  id: ComputeCapabilityId;
  label: string;
  category:
    | 'Python WASM'
    | 'SQL WASM'
    | '3D WebGL'
    | '2D Game Engine'
    | 'Charts'
    | 'Effects'
    | 'Media WASM'
    | 'Local AI WebGPU';
  cdnUrl: string;
  fallbackUrl?: string;
  estimatedSavedMb: number;
}

export interface ComputeCacheEntryState {
  status: 'idle' | 'loading' | 'cached' | 'error';
  loadMs?: number;
  cacheSource?: 'ssd-cache' | 'cdn' | 'memory';
  error?: string;
}

export const ON_DEMAND_COMPUTE_CATALOG: ComputeCapabilityDescriptor[] = [
  {
    id: 'pyodide',
    label: 'Pyodide Python 3.12 WASM Worker',
    category: 'Python WASM',
    cdnUrl: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js',
    estimatedSavedMb: 12.4,
  },
  {
    id: 'pglite',
    label: 'PGlite PostgreSQL WASM (IndexedDB)',
    category: 'SQL WASM',
    cdnUrl: 'https://esm.sh/@electric-sql/pglite',
    estimatedSavedMb: 8.6,
  },
  {
    id: 'three',
    label: 'Three.js WebGL Engine',
    category: '3D WebGL',
    cdnUrl: 'https://esm.sh/three@0.170.0',
    estimatedSavedMb: 2.1,
  },
  {
    id: 'phaser',
    label: 'Phaser 3 2D Game Engine',
    category: '2D Game Engine',
    cdnUrl: 'https://esm.sh/phaser@3.87.0',
    estimatedSavedMb: 3.4,
  },
  {
    id: 'chart.js',
    label: 'Chart.js Analytics Engine',
    category: 'Charts',
    cdnUrl: 'https://esm.sh/chart.js@4.4.7',
    estimatedSavedMb: 0.45,
  },
  {
    id: 'canvas-confetti',
    label: 'Canvas Confetti GPU FX',
    category: 'Effects',
    cdnUrl: 'https://esm.sh/canvas-confetti@1.9.3',
    estimatedSavedMb: 0.08,
  },
  {
    id: 'ffmpeg',
    label: 'FFmpeg Video & Audio WASM',
    category: 'Media WASM',
    cdnUrl: 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js',
    fallbackUrl: 'https://unpkg.com/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js',
    estimatedSavedMb: 31.0,
  },
  {
    id: 'transformers-ai',
    label: 'Transformers.js Local WebGPU AI',
    category: 'Local AI WebGPU',
    cdnUrl: TRANSFORMERS_CDN_PRIMARY,
    fallbackUrl: TRANSFORMERS_CDN_FALLBACK,
    estimatedSavedMb: 14.8,
  },
];

const computeModuleCache = new Map<string, Promise<unknown>>();
const computeStatusMap = new Map<ComputeCapabilityId, ComputeCacheEntryState>();
const statusListeners = new Set<() => void>();

function notifyComputeStatus(): void {
  statusListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore subscriber failure
    }
  });
}

export function subscribeComputeStatus(cb: () => void): () => void {
  statusListeners.add(cb);
  return () => statusListeners.delete(cb);
}

export function getComputeStatusSnapshot(): Record<ComputeCapabilityId, ComputeCacheEntryState> {
  const out = {} as Record<ComputeCapabilityId, ComputeCacheEntryState>;
  for (const item of ON_DEMAND_COMPUTE_CATALOG) {
    out[item.id] = computeStatusMap.get(item.id) || { status: 'idle' };
  }
  return out;
}

async function dynamicCdnImport(url: string): Promise<unknown> {
  return import(/* @vite-ignore */ url);
}

export function loadOnDemandComputeModule(id: ComputeCapabilityId): Promise<unknown> {
  const cached = computeModuleCache.get(id);
  if (cached) {
    return cached;
  }

  const descriptor = ON_DEMAND_COMPUTE_CATALOG.find((c) => c.id === id);
  if (!descriptor) {
    return Promise.reject(new Error(`Unknown on-demand compute module: ${id}`));
  }

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  computeStatusMap.set(id, { status: 'loading' });
  notifyComputeStatus();

  const loaderPromise: Promise<unknown> = (async () => {
    if (id === 'transformers-ai') {
      const handle = await loadLocalBrowserAI();
      const elapsed = Math.max(
        1,
        Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0)
      );
      computeStatusMap.set(id, {
        status: 'cached',
        loadMs: elapsed,
        cacheSource: handle.source,
      });
      notifyComputeStatus();
      return handle;
    }

    if (id === 'pyodide') {
      // Persist Pyodide bootstrap script inside CacheStorage SSD cache (within 15% quota cap)
      let workerScriptSrc = descriptor.cdnUrl;
      let cacheSource: 'ssd-cache' | 'cdn' = 'cdn';
      let blobEntryUrl: string | null = null;
      try {
        const fetched = await fetchWithPersistentSsdCache(descriptor.cdnUrl, descriptor.cdnUrl);
        cacheSource = fetched.source;
        const text = await fetched.response.text();
        blobEntryUrl = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
        workerScriptSrc = blobEntryUrl;
      } catch {
        workerScriptSrc = descriptor.cdnUrl;
      }

      const workerScript = `importScripts(${JSON.stringify(workerScriptSrc)}); self.postMessage({ ready: typeof loadPyodide === 'function' });`;
      const blob = new Blob([workerScript], { type: 'text/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      const ok = await new Promise<boolean>((resolve, reject) => {
        const w = new Worker(blobUrl);
        const timer = window.setTimeout(() => {
          w.terminate();
          URL.revokeObjectURL(blobUrl);
          if (blobEntryUrl) URL.revokeObjectURL(blobEntryUrl);
          reject(new Error('Pyodide CDN worker warmup timeout'));
        }, 12000);
        w.onmessage = (ev) => {
          window.clearTimeout(timer);
          w.terminate();
          URL.revokeObjectURL(blobUrl);
          if (blobEntryUrl) URL.revokeObjectURL(blobEntryUrl);
          resolve(Boolean((ev.data as { ready?: boolean })?.ready));
        };
        w.onerror = (ev) => {
          window.clearTimeout(timer);
          w.terminate();
          URL.revokeObjectURL(blobUrl);
          if (blobEntryUrl) URL.revokeObjectURL(blobEntryUrl);
          reject(new Error(ev.message || 'Pyodide CDN worker failed'));
        };
      });
      const elapsed = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
      computeStatusMap.set(id, { status: 'cached', loadMs: elapsed, cacheSource });
      notifyComputeStatus();
      return { loaded: ok, cdnUrl: descriptor.cdnUrl, cacheSource };
    }

    // Layer 1 Persistent SSD pre-warm for ESM modules before dynamic ESM resolution
    let cacheSource: 'ssd-cache' | 'cdn' = 'cdn';
    try {
      const ssdRes = await fetchWithPersistentSsdCache(
        descriptor.cdnUrl,
        descriptor.cdnUrl,
        descriptor.fallbackUrl
      );
      cacheSource = ssdRes.source;
    } catch {
      // ignore pre-warm network failure cleanly before fallback dynamic import
    }

    try {
      const mod = await dynamicCdnImport(descriptor.cdnUrl);
      const elapsed = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
      computeStatusMap.set(id, { status: 'cached', loadMs: elapsed, cacheSource });
      notifyComputeStatus();
      return mod;
    } catch (primaryErr) {
      if (descriptor.fallbackUrl) {
        const mod = await dynamicCdnImport(descriptor.fallbackUrl);
        const elapsed = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
        computeStatusMap.set(id, { status: 'cached', loadMs: elapsed, cacheSource });
        notifyComputeStatus();
        return mod;
      }
      throw primaryErr;
    }
  })().catch((err) => {
    computeModuleCache.delete(id);
    computeStatusMap.set(id, {
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
    });
    notifyComputeStatus();
    throw err;
  });

  computeModuleCache.set(id, loaderPromise);
  return loaderPromise;
}

const pgliteProjectCache = new Map<string, Promise<unknown>>();

export function loadPGliteForProject(projectId: string): Promise<unknown> {
  const safeId =
    String(projectId || 'default')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 48) || 'default';
  const existing = pgliteProjectCache.get(safeId);
  if (existing) return existing;

  const p = (async () => {
    try {
      const mod = (await loadOnDemandComputeModule('pglite')) as {
        PGlite?: new (dataDir: string) => unknown;
        default?: { PGlite?: new (dataDir: string) => unknown } | (new (dataDir: string) => unknown);
      };
      const Ctor =
        mod?.PGlite ||
        (typeof mod?.default === 'function' ? mod.default : mod?.default?.PGlite);
      if (typeof Ctor !== 'function') {
        throw new Error('PGlite constructor unavailable from CDN module');
      }
      return new Ctor(`idb://endlock-pglite-${safeId}`);
    } catch (err) {
      pgliteProjectCache.delete(safeId);
      throw err;
    }
  })();

  pgliteProjectCache.set(safeId, p);
  return p;
}

