/**
 * virtualCloud20TB.ts — Endlock Studio
 * Unified "20TB Distributed Zero-Server Virtual Cloud" Engine ($0 server cost)
 *
 * Preserves 100% of our "5TB Trick" On-Demand Architecture:
 * - Compact (< 45 KB) Golden Reference Blueprints & Modular UI Blocks (goldenBuildsCatalog.ts)
 * - Client-Side CDN Compute Offloading (< 10ms Cloudflare Worker CPU)
 *
 * Expands into 4 Distributed Virtual Cloud Layers:
 * - Layer 1: Persistent Browser SSD Cache (CacheStorage + <= 15% free-space quota safety guard)
 * - Layer 2: On-Demand Local Browser AI (Transformers.js @xenova/transformers WebGPU/WASM)
 * - Layer 3: Federated Open Dataset & Asset Connectors (Zero-Storage Live Data from public CDNs)
 * - Layer 4: P2P WebRTC Swarm Telemetry & Snapshot Bandwidth Offload (paired with collabRoom.ts)
 */

export {
  GOLDEN_BUILDS_CATALOG,
  buildCompactGoldenPromptContext,
  getCatalogByteSize,
  getGoldenBlueprintById,
  matchTopGoldenBuilds,
  type GoldenBookingSlot,
  type GoldenBuildBlueprint,
  type GoldenEntityItem,
  type GoldenKanbanCard,
  type GoldenOrderRecord,
  type StudioCurrencyCode,
  type UniversalViewId,
} from './goldenBuildsCatalog';

export const VIRTUAL_CLOUD_CACHE_NAME = 'endlock-virtual-cloud-20tb-v1';
export const VIRTUAL_CLOUD_MAX_FREE_QUOTA_RATIO = 0.15;
export const TRANSFORMERS_CDN_PRIMARY =
  'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js';
export const TRANSFORMERS_CDN_FALLBACK = 'https://esm.sh/@xenova/transformers@2.17.2';

export interface ModularUiBlockDescriptor {
  id: string;
  label: string;
  summary: string;
  capabilities: string[];
}

export const MODULAR_UI_BLOCKS: ModularUiBlockDescriptor[] = [
  {
    id: 'tax-qr-invoice',
    label: 'ZATCA & Global Tax QR Invoice',
    summary: 'TLV QR invoice generator with configurable VAT 15% or multi-region tax rules.',
    capabilities: ['ZATCA QR', 'VAT 15%', 'Receipt Print'],
  },
  {
    id: 'multi-currency-checkout',
    label: 'Multi-Currency Express Checkout',
    summary: 'USD, EUR, GBP, SAR, AED, TRY cart checkout with promo validation.',
    capabilities: ['Multi-Currency', 'Cart Snapshot', 'Server Pricing Check'],
  },
  {
    id: 'interactive-charts',
    label: 'Interactive Revenue & Velocity Charts',
    summary: 'On-demand Chart.js visualizations streamed from esm.sh without bundle bloat.',
    capabilities: ['Chart.js CDN', 'Tabular KPIs', 'Zero Bundle Weight'],
  },
  {
    id: 'kanban-board',
    label: 'Pipeline Kanban Board',
    summary: 'Multi-column interactive workflow board synced live across tabs and friends.',
    capabilities: ['Drag/Move Status', 'Endlock DB Sync', 'P2P Swarm'],
  },
  {
    id: 'booking-calendar',
    label: 'Appointment & Retreat Booking Calendar',
    summary: 'Live time-slot reservations with automated expired booking cleanup.',
    capabilities: ['Slot Validation', 'Hourly Cron Cleanup', 'Confirmed Status'],
  },
  {
    id: 'endlock-ai-widget',
    label: 'window.endlockAI & Local WebGPU Widget',
    summary: 'Embedded contextual storefront assistant with optional Transformers.js local AI.',
    capabilities: ['window.endlockAI', 'Transformers.js WebGPU', 'Speech Voice'],
  },
];

/* ---------- Layer 1: Persistent Browser SSD Cache (CacheStorage + 15% Quota Guard) ---------- */

export interface VirtualCloudStorageEstimate {
  cacheSupported: boolean;
  quotaBytes: number;
  usageBytes: number;
  freeBytes: number;
  safeBudgetBytes: number;
  cachedEntries: number;
  cachedKeys: string[];
  estimatedSsdUsedBytes: number;
  withinSafetyCap: boolean;
}

export interface PersistentFetchResult {
  response: Response;
  source: 'ssd-cache' | 'cdn';
  cachedToSsd: boolean;
  loadMs: number;
  byteLength: number;
}

export async function inspectVirtualCloudStorageQuota(): Promise<VirtualCloudStorageEstimate> {
  const hasCaches = typeof caches !== 'undefined';
  let quotaBytes = 0;
  let usageBytes = 0;

  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      quotaBytes = Number(est.quota || 0);
      usageBytes = Number(est.usage || 0);
    } catch {
      // ignore storage estimate error
    }
  }

  const freeBytes = Math.max(0, quotaBytes - usageBytes);
  const safeBudgetBytes = Math.floor(freeBytes * VIRTUAL_CLOUD_MAX_FREE_QUOTA_RATIO);

  let cachedKeys: string[] = [];
  let estimatedSsdUsedBytes = 0;

  if (hasCaches) {
    try {
      const cache = await caches.open(VIRTUAL_CLOUD_CACHE_NAME);
      const reqs = await cache.keys();
      cachedKeys = reqs.map((r) => r.url);
      for (const req of reqs.slice(0, 40)) {
        const match = await cache.match(req);
        const lenHeader = Number(match?.headers.get('content-length') || 0);
        const customLen = Number(match?.headers.get('x-endlock-bytes') || 0);
        estimatedSsdUsedBytes += Math.max(lenHeader, customLen);
      }
    } catch {
      // ignore CacheStorage permission errors in opaque frames
    }
  }

  const withinSafetyCap =
    safeBudgetBytes === 0 ? estimatedSsdUsedBytes === 0 : estimatedSsdUsedBytes <= safeBudgetBytes;

  return {
    cacheSupported: hasCaches,
    quotaBytes,
    usageBytes,
    freeBytes,
    safeBudgetBytes,
    cachedEntries: cachedKeys.length,
    cachedKeys,
    estimatedSsdUsedBytes,
    withinSafetyCap,
  };
}

async function canSafelyWriteToSsdCache(additionalBytes: number): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    // Allow modest writes (< 8 MB) if StorageManager.estimate is unavailable in older webviews
    return additionalBytes <= 8 * 1024 * 1024;
  }
  try {
    const est = await navigator.storage.estimate();
    const quota = Number(est.quota || 0);
    const usage = Number(est.usage || 0);
    const free = Math.max(0, quota - usage);
    if (free <= 0) return false;
    const maxSafe = free * VIRTUAL_CLOUD_MAX_FREE_QUOTA_RATIO;
    return additionalBytes <= maxSafe;
  } catch {
    return false;
  }
}

export async function fetchWithPersistentSsdCache(
  url: string,
  cacheKey?: string,
  fallbackUrl?: string
): Promise<PersistentFetchResult> {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const resolvedKey = cacheKey || url;

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(VIRTUAL_CLOUD_CACHE_NAME);
      const hit = await cache.match(resolvedKey);
      if (hit && hit.ok) {
        const len =
          Number(hit.headers.get('x-endlock-bytes') || hit.headers.get('content-length') || 0) || 0;
        const loadMs = Math.max(
          1,
          Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0)
        );
        return {
          response: hit,
          source: 'ssd-cache',
          cachedToSsd: true,
          loadMs,
          byteLength: len,
        };
      }
    } catch {
      // ignore CacheStorage read issues and fall back to network fetch
    }
  }

  let res: Response;
  try {
    res = await fetch(url, { mode: 'cors' });
    if (!res.ok && fallbackUrl) {
      res = await fetch(fallbackUrl, { mode: 'cors' });
    }
  } catch (primaryErr) {
    if (!fallbackUrl) throw primaryErr;
    res = await fetch(fallbackUrl, { mode: 'cors' });
  }

  if (!res.ok) {
    throw new Error(`CDN fetch failed (${res.status}) for ${url}`);
  }

  const buf = await res.arrayBuffer();
  const byteLength = buf.byteLength;
  const contentType = res.headers.get('content-type') || 'application/octet-stream';
  let cachedToSsd = false;

  if (await canSafelyWriteToSsdCache(byteLength)) {
    try {
      const cache = await caches.open(VIRTUAL_CLOUD_CACHE_NAME);
      const cachedRes = new Response(buf.slice(0), {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(byteLength),
          'X-Endlock-Bytes': String(byteLength),
          'X-Endlock-Cached-At': String(Date.now()),
        },
      });
      await cache.put(resolvedKey, cachedRes);
      cachedToSsd = true;
    } catch {
      cachedToSsd = false;
    }
  }

  const loadMs = Math.max(
    1,
    Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0)
  );
  recordSsdCacheHit(cachedToSsd);

  return {
    response: new Response(buf, { status: 200, headers: { 'Content-Type': contentType } }),
    source: 'cdn',
    cachedToSsd,
    loadMs,
    byteLength,
  };
}

export async function clearVirtualCloudSsdCache(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const deleted = await caches.delete(VIRTUAL_CLOUD_CACHE_NAME);
    notifyTelemetry();
    return deleted;
  } catch {
    return false;
  }
}

/* ---------- Layer 2: On-Demand Local Browser AI (Transformers.js WebGPU / WASM) ---------- */

export interface LocalBrowserAiHandle {
  status: 'ready' | 'error';
  backend: 'webgpu' | 'wasm';
  loadMs: number;
  cachedToSsd: boolean;
  source: 'ssd-cache' | 'cdn' | 'memory';
  transformers: Record<string, unknown>;
}

let cachedLocalAiPromise: Promise<LocalBrowserAiHandle> | null = null;
let localAiState: {
  status: 'idle' | 'loading' | 'ready' | 'error';
  backend: 'webgpu' | 'wasm' | 'unprobed';
  loadMs?: number;
  error?: string;
} = {
  status: 'idle',
  backend: 'unprobed',
};

export function hasWebGpuSupport(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

export function loadLocalBrowserAI(): Promise<LocalBrowserAiHandle> {
  if (cachedLocalAiPromise) return cachedLocalAiPromise;

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const preferredBackend: 'webgpu' | 'wasm' = hasWebGpuSupport() ? 'webgpu' : 'wasm';
  localAiState = { status: 'loading', backend: preferredBackend };
  notifyTelemetry();

  cachedLocalAiPromise = (async () => {
    try {
      // Pre-warm/persist the CDN payload in Layer 1 CacheStorage (within 15% free quota cap)
      const fetched = await fetchWithPersistentSsdCache(
        TRANSFORMERS_CDN_PRIMARY,
        TRANSFORMERS_CDN_PRIMARY,
        TRANSFORMERS_CDN_FALLBACK
      );
      const scriptText = await fetched.response.text();
      const blobUrl = URL.createObjectURL(
        new Blob([scriptText], { type: 'application/javascript' })
      );
      let mod: Record<string, unknown>;
      try {
        mod = (await import(/* @vite-ignore */ blobUrl)) as Record<string, unknown>;
      } catch {
        mod = (await import(/* @vite-ignore */ TRANSFORMERS_CDN_FALLBACK)) as Record<string, unknown>;
      } finally {
        URL.revokeObjectURL(blobUrl);
      }

      const envCfg = mod.env as { allowLocalModels?: boolean; useBrowserCache?: boolean } | undefined;
      if (envCfg && typeof envCfg === 'object') {
        envCfg.allowLocalModels = false;
        envCfg.useBrowserCache = true;
      }

      const loadMs = Math.max(
        1,
        Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0)
      );
      localAiState = { status: 'ready', backend: preferredBackend, loadMs };
      notifyTelemetry();

      return {
        status: 'ready',
        backend: preferredBackend,
        loadMs,
        cachedToSsd: fetched.cachedToSsd,
        source: fetched.source,
        transformers: mod,
      };
    } catch (err) {
      cachedLocalAiPromise = null;
      localAiState = {
        status: 'error',
        backend: preferredBackend,
        error: err instanceof Error ? err.message : String(err),
      };
      notifyTelemetry();
      throw err;
    }
  })();

  return cachedLocalAiPromise;
}

/* ---------- Layer 3: Federated Open Dataset & Asset Connectors (Zero-Storage Live Data) ---------- */

export type FederatedConnectorId =
  | 'open-maps-geocoding'
  | 'open-products-nutrition'
  | 'currency-fx-rates'
  | 'open-wikimedia-library';

export interface FederatedConnectorDescriptor {
  id: FederatedConnectorId;
  label: string;
  provider: string;
  sampleQuery: string;
  buildUrl: (query: string) => string;
}

export const FEDERATED_OPEN_CONNECTORS: FederatedConnectorDescriptor[] = [
  {
    id: 'currency-fx-rates',
    label: 'Global Currency FX Rates',
    provider: 'api.frankfurter.app',
    sampleQuery: 'USD',
    buildUrl: (q) =>
      `https://api.frankfurter.app/latest?from=${encodeURIComponent((q || 'USD').trim().toUpperCase().slice(0, 3) || 'USD')}`,
  },
  {
    id: 'open-maps-geocoding',
    label: 'Open Maps & Geocoding',
    provider: 'geocoding-api.open-meteo.com',
    sampleQuery: 'London',
    buildUrl: (q) =>
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q || 'London')}&count=5&language=en&format=json`,
  },
  {
    id: 'open-products-nutrition',
    label: 'Open Product & Nutrition Catalog',
    provider: 'world.openfoodfacts.org',
    sampleQuery: 'espresso',
    buildUrl: (q) =>
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q || 'espresso')}&search_simple=1&action=process&json=1&page_size=5`,
  },
  {
    id: 'open-wikimedia-library',
    label: 'Open Media & Commons Search',
    provider: 'en.wikipedia.org',
    sampleQuery: 'Architecture',
    buildUrl: (q) =>
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q || 'Architecture')}&srlimit=5&utf8=&format=json&origin=*`,
  },
];

let federatedRequestsCount = 0;

export async function queryFederatedOpenData(
  connectorId: FederatedConnectorId,
  query?: string
): Promise<{
  ok: boolean;
  connectorId: FederatedConnectorId;
  provider: string;
  source: 'ssd-cache' | 'cdn';
  loadMs: number;
  data?: unknown;
  error?: string;
}> {
  const conn = FEDERATED_OPEN_CONNECTORS.find((c) => c.id === connectorId);
  if (!conn) {
    return {
      ok: false,
      connectorId,
      provider: 'unknown',
      source: 'cdn',
      loadMs: 0,
      error: 'Unknown federated connector ID.',
    };
  }
  const targetUrl = conn.buildUrl(query || conn.sampleQuery);
  try {
    const res = await fetchWithPersistentSsdCache(targetUrl, `federated:${conn.id}:${query || conn.sampleQuery}`);
    const data = (await res.response.json().catch(() => null)) as unknown;
    federatedRequestsCount += 1;
    notifyTelemetry();
    return {
      ok: Boolean(data),
      connectorId: conn.id,
      provider: conn.provider,
      source: res.source,
      loadMs: res.loadMs,
      data,
    };
  } catch (err) {
    return {
      ok: false,
      connectorId: conn.id,
      provider: conn.provider,
      source: 'cdn',
      loadMs: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/* ---------- Layer 4 & Unified Telemetry Aggregator ---------- */

export interface VirtualCloud20TBTelemetry {
  ssdHits: number;
  localAi: {
    status: 'idle' | 'loading' | 'ready' | 'error';
    backend: 'webgpu' | 'wasm' | 'unprobed';
    webGpuHardware: boolean;
    loadMs?: number;
    error?: string;
  };
  federatedRequests: number;
  federatedConnectorsCount: number;
  p2pSwarm: {
    connectedPeers: number;
    bytesOffloaded: number;
    messagesRelayed: number;
  };
}

let ssdHitsCount = 0;
let p2pConnectedPeers = 0;
let p2pBytesOffloaded = 0;
let p2pMessagesRelayed = 0;

const telemetryListeners = new Set<() => void>();

function notifyTelemetry(): void {
  telemetryListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore subscriber failure
    }
  });
}

export function recordSsdCacheHit(didCache: boolean): void {
  if (didCache) ssdHitsCount += 1;
  notifyTelemetry();
}

export function updateP2PSwarmPeers(count: number): void {
  p2pConnectedPeers = Math.max(0, Math.round(count));
  notifyTelemetry();
}

export function recordP2PSwarmOffload(byteLength: number): void {
  p2pBytesOffloaded += Math.max(0, Math.round(byteLength));
  p2pMessagesRelayed += 1;
  notifyTelemetry();
}

export function getVirtualCloud20TBTelemetry(): VirtualCloud20TBTelemetry {
  return {
    ssdHits: ssdHitsCount,
    localAi: {
      ...localAiState,
      webGpuHardware: hasWebGpuSupport(),
    },
    federatedRequests: federatedRequestsCount,
    federatedConnectorsCount: FEDERATED_OPEN_CONNECTORS.length,
    p2pSwarm: {
      connectedPeers: p2pConnectedPeers,
      bytesOffloaded: p2pBytesOffloaded,
      messagesRelayed: p2pMessagesRelayed,
    },
  };
}

export function subscribeVirtualCloud20TB(cb: () => void): () => void {
  telemetryListeners.add(cb);
  return () => telemetryListeners.delete(cb);
}
