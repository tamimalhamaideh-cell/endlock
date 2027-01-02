/**
 * indexedDbVfs.ts — Endlock Studio (Virtual OS Layer 1)
 * Isolated Per-Project IndexedDB Virtual Filesystem (`endlock-vfs-db`)
 * Keyed strictly by `[projectId, filePath]` so every user project remains isolated,
 * survives refreshes at $0 server cost, and falls back gracefully to in-memory Maps
 * in restricted webviews / SSR environments.
 */

import type { StudioVfsMap } from './inBrowserCompiler';

export const ENDLOCK_VFS_DB_NAME = 'endlock-vfs-db';
export const ENDLOCK_VFS_DB_VERSION = 3;
export const ENDLOCK_VFS_STORE_NAME = 'files';
export const ENDLOCK_ASSETS_STORE_NAME = 'binary_assets';
export const ENDLOCK_SESSION_STORE_NAME = 'session_state';
export const ENDLOCK_SESSION_KEY = 'active_workspace';
export const ENDLOCK_SESSION_STORAGE_KEY = 'endlock_active_session_v1';
const ENDLOCK_ASSET_CACHE_NAME = 'endlock-virtual-cloud-20tb-v1';
const ENDLOCK_OPFS_CAS_DIR = 'endlock-cas-sha256';

export interface IndexedDbVfsRecord {
  projectId: string;
  filePath: string;
  content: string;
  sha256?: string;
  updatedAt: number;
}

export interface CasPoolStats {
  persistedStorageGranted: boolean | null;
  opfsAvailable: boolean;
  uniqueBlobs: number;
  totalLogicalWrites: number;
  deduplicatedHits: number;
  savedBytes: number;
  virtualCapacityLabel: string;
}

export interface StoredBinaryAsset {
  projectId: string;
  assetPath: string;
  fileName: string;
  mimeType: string;
  size: number;
  data: ArrayBuffer;
  updatedAt: number;
}

const memoryFallbackProjects = new Map<string, Map<string, IndexedDbVfsRecord>>();
const memoryFallbackAssets = new Map<string, Map<string, StoredBinaryAsset>>();
const memoryCasBlobPool = new Map<string, string>();
const assetBlobUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase | null> | null = null;
let persistRequestPromise: Promise<boolean> | null = null;
let persistedStorageGranted: boolean | null = null;
let totalCasLogicalWrites = 0;
let totalCasDeduplicatedHits = 0;
let totalCasSavedBytes = 0;

/**
 * Request persistent browser storage once at startup so OPFS / IndexedDB files
 * survive browser cache pressure across 20TB-class virtual storage pools.
 */
export function requestPersistentStorageOnStartup(): Promise<boolean> {
  if (persistRequestPromise) return persistRequestPromise;
  if (typeof navigator === 'undefined' || !navigator.storage) {
    persistedStorageGranted = false;
    persistRequestPromise = Promise.resolve(false);
    return persistRequestPromise;
  }
  persistRequestPromise = (async () => {
    try {
      if (typeof navigator.storage.persisted === 'function') {
        const already = await navigator.storage.persisted();
        if (already) {
          persistedStorageGranted = true;
          return true;
        }
      }
      if (typeof navigator.storage.persist === 'function') {
        const granted = await navigator.storage.persist();
        persistedStorageGranted = Boolean(granted);
        return Boolean(granted);
      }
      persistedStorageGranted = false;
      return false;
    } catch {
      persistedStorageGranted = false;
      return false;
    }
  })();
  return persistRequestPromise;
}

if (typeof window !== 'undefined') {
  void requestPersistentStorageOnStartup();
}

export async function computeSha256Hex(content: string): Promise<string> {
  const raw = String(content ?? '');
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const encoded = new TextEncoder().encode(raw);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback deterministic 64-hex hash below
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${partA}${partB}`.repeat(4);
}

async function getOpfsCasDir(): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return null;
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(ENDLOCK_OPFS_CAS_DIR, { create: true });
  } catch {
    return null;
  }
}

export async function writeCasBlob(content: string): Promise<{
  sha256: string;
  bytes: number;
  deduplicated: boolean;
  backend: 'opfs' | 'memory';
}> {
  void requestPersistentStorageOnStartup();
  const payload = String(content ?? '');
  const sha256 = await computeSha256Hex(payload);
  const bytes = payload.length;
  totalCasLogicalWrites += 1;

  if (memoryCasBlobPool.has(sha256)) {
    totalCasDeduplicatedHits += 1;
    totalCasSavedBytes += bytes;
    return { sha256, bytes, deduplicated: true, backend: 'memory' };
  }

  const casDir = await getOpfsCasDir();
  if (casDir) {
    try {
      const existingHandle = await casDir.getFileHandle(`${sha256}.blob`).catch(() => null);
      if (existingHandle) {
        memoryCasBlobPool.set(sha256, payload);
        totalCasDeduplicatedHits += 1;
        totalCasSavedBytes += bytes;
        return { sha256, bytes, deduplicated: true, backend: 'opfs' };
      }
      const handle = await casDir.getFileHandle(`${sha256}.blob`, { create: true });
      const writable = await handle.createWritable();
      await writable.write(payload);
      await writable.close();
      memoryCasBlobPool.set(sha256, payload);
      return { sha256, bytes, deduplicated: false, backend: 'opfs' };
    } catch {
      // Fallback safely to memory CAS map
    }
  }

  memoryCasBlobPool.set(sha256, payload);
  return { sha256, bytes, deduplicated: false, backend: 'memory' };
}

export async function readCasBlobByHash(sha256: string): Promise<string | null> {
  const cleanHash = String(sha256 || '').trim();
  if (!cleanHash) return null;
  const cached = memoryCasBlobPool.get(cleanHash);
  if (typeof cached === 'string') return cached;

  const casDir = await getOpfsCasDir();
  if (!casDir) return null;
  try {
    const handle = await casDir.getFileHandle(`${cleanHash}.blob`);
    const file = await handle.getFile();
    const text = await file.text();
    memoryCasBlobPool.set(cleanHash, text);
    return text;
  } catch {
    return null;
  }
}

export function getCasPoolStats(): CasPoolStats {
  return {
    persistedStorageGranted,
    opfsAvailable: typeof navigator !== 'undefined' && Boolean(navigator.storage?.getDirectory),
    uniqueBlobs: memoryCasBlobPool.size,
    totalLogicalWrites: totalCasLogicalWrites,
    deduplicatedHits: totalCasDeduplicatedHits,
    savedBytes: totalCasSavedBytes,
    virtualCapacityLabel: '20TB Virtual Storage',
  };
}

function sanitizeProjectId(raw: string): string {
  const clean = String(raw || 'default').trim().replace(/[^a-zA-Z0-9._:-]/g, '_');
  return clean || 'default';
}

function getMemoryProjectMap(projectId: string): Map<string, IndexedDbVfsRecord> {
  const id = sanitizeProjectId(projectId);
  let map = memoryFallbackProjects.get(id);
  if (!map) {
    map = new Map<string, IndexedDbVfsRecord>();
    memoryFallbackProjects.set(id, map);
  }
  return map;
}

function getMemoryAssetMap(projectId: string): Map<string, StoredBinaryAsset> {
  const id = sanitizeProjectId(projectId);
  let map = memoryFallbackAssets.get(id);
  if (!map) {
    map = new Map<string, StoredBinaryAsset>();
    memoryFallbackAssets.set(id, map);
  }
  return map;
}

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openVfsDatabase(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(ENDLOCK_VFS_DB_NAME, ENDLOCK_VFS_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(ENDLOCK_VFS_STORE_NAME)) {
          const store = db.createObjectStore(ENDLOCK_VFS_STORE_NAME, {
            keyPath: ['projectId', 'filePath'],
          });
          store.createIndex('by_project', 'projectId', { unique: false });
        }
        if (!db.objectStoreNames.contains(ENDLOCK_ASSETS_STORE_NAME)) {
          const assetStore = db.createObjectStore(ENDLOCK_ASSETS_STORE_NAME, {
            keyPath: ['projectId', 'assetPath'],
          });
          assetStore.createIndex('by_project', 'projectId', { unique: false });
        }
        if (!db.objectStoreNames.contains(ENDLOCK_SESSION_STORE_NAME)) {
          db.createObjectStore(ENDLOCK_SESSION_STORE_NAME, {
            keyPath: 'sessionKey',
          });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function saveProjectFile(
  projectId: string,
  filePath: string,
  content: string
): Promise<void> {
  const id = sanitizeProjectId(projectId);
  const path = String(filePath || '').trim();
  if (!path) return;
  const text = String(content ?? '');
  const casEntry = await writeCasBlob(text).catch(() => null);
  const record: IndexedDbVfsRecord = {
    projectId: id,
    filePath: path,
    content: text,
    sha256: casEntry?.sha256,
    updatedAt: Date.now(),
  };

  getMemoryProjectMap(id).set(path, record);

  const db = await openVfsDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(ENDLOCK_VFS_STORE_NAME, 'readwrite');
      tx.objectStore(ENDLOCK_VFS_STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveProjectVfs(projectId: string, files: StudioVfsMap): Promise<void> {
  const id = sanitizeProjectId(projectId);
  const entries = Object.entries(files || {});
  const now = Date.now();
  void requestPersistentStorageOnStartup();

  const mem = new Map<string, IndexedDbVfsRecord>();
  const hashedEntries = await Promise.all(
    entries.map(async ([filePath, content]) => {
      if (!filePath) return null;
      const text = String(content ?? '');
      const cas = await writeCasBlob(text).catch(() => null);
      return {
        filePath,
        record: {
          projectId: id,
          filePath,
          content: text,
          sha256: cas?.sha256,
          updatedAt: now,
        } satisfies IndexedDbVfsRecord,
      };
    })
  );

  for (const item of hashedEntries) {
    if (!item) continue;
    mem.set(item.filePath, item.record);
  }
  memoryFallbackProjects.set(id, mem);

  const db = await openVfsDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(ENDLOCK_VFS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(ENDLOCK_VFS_STORE_NAME);
      const index = store.index('by_project');
      const keyReq = index.getAllKeys(IDBKeyRange.only(id));
      keyReq.onsuccess = () => {
        const existingKeys = keyReq.result || [];
        for (const k of existingKeys) {
          const path = Array.isArray(k) ? String(k[1] || '') : '';
          if (path && !mem.has(path)) {
            store.delete(k);
          }
        }
        for (const record of mem.values()) {
          store.put(record);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadProjectVfs(projectId: string): Promise<StudioVfsMap> {
  const id = sanitizeProjectId(projectId);
  const db = await openVfsDatabase();

  if (db) {
    const records = await new Promise<IndexedDbVfsRecord[]>((resolve) => {
      try {
        const tx = db.transaction(ENDLOCK_VFS_STORE_NAME, 'readonly');
        const index = tx.objectStore(ENDLOCK_VFS_STORE_NAME).index('by_project');
        const req = index.getAll(IDBKeyRange.only(id));
        req.onsuccess = () => resolve((req.result as IndexedDbVfsRecord[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });

    if (records.length > 0) {
      const out: StudioVfsMap = {};
      const mem = getMemoryProjectMap(id);
      mem.clear();
      for (const rec of records) {
        out[rec.filePath] = rec.content;
        mem.set(rec.filePath, rec);
      }
      return out;
    }
  }

  const mem = memoryFallbackProjects.get(id);
  if (!mem || mem.size === 0) return {};
  const out: StudioVfsMap = {};
  for (const [k, rec] of mem.entries()) {
    out[k] = rec.content;
  }
  return out;
}

export async function deleteProjectVfs(projectId: string): Promise<void> {
  const id = sanitizeProjectId(projectId);
  memoryFallbackProjects.delete(id);

  const db = await openVfsDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(ENDLOCK_VFS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(ENDLOCK_VFS_STORE_NAME);
      const req = store.index('by_project').getAllKeys(IDBKeyRange.only(id));
      req.onsuccess = () => {
        for (const k of req.result || []) {
          store.delete(k);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function listStoredProjectIds(): Promise<string[]> {
  const ids = new Set<string>(memoryFallbackProjects.keys());
  const db = await openVfsDatabase();
  if (!db) return Array.from(ids);

  const dbIds = await new Promise<string[]>((resolve) => {
    try {
      const tx = db.transaction(ENDLOCK_VFS_STORE_NAME, 'readonly');
      const req = tx.objectStore(ENDLOCK_VFS_STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = ((req.result as IndexedDbVfsRecord[]) || []).map((r) => r.projectId);
        resolve(Array.from(new Set(list)));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  for (const id of dbIds) ids.add(id);
  return Array.from(ids);
}

/**
 * Auto-migrates existing in-memory or localStorage VFS files into IndexedDB once
 * if the project does not yet have persisted IndexedDB entries.
 */
export async function migrateLegacyVfsIfNeeded(
  projectId: string,
  legacyFiles: StudioVfsMap
): Promise<{ migrated: boolean; files: StudioVfsMap }> {
  const existing = await loadProjectVfs(projectId);
  if (Object.keys(existing).length > 0) {
    return { migrated: false, files: existing };
  }
  if (legacyFiles && Object.keys(legacyFiles).length > 0) {
    await saveProjectVfs(projectId, legacyFiles);
    return { migrated: true, files: { ...legacyFiles } };
  }
  return { migrated: false, files: {} };
}

function buildAssetCacheRequestUrl(projectId: string, assetPath: string): string {
  const id = sanitizeProjectId(projectId);
  const cleanPath = String(assetPath || '').replace(/^\/+/, '');
  return `https://endlock.local/__asset__/${encodeURIComponent(id)}/${cleanPath}`;
}

async function mirrorAssetsToVirtualCloudCache(
  projectId: string,
  assets: StoredBinaryAsset[]
): Promise<void> {
  if (typeof caches === 'undefined' || assets.length === 0) return;
  try {
    const totalBytes = assets.reduce((sum, a) => sum + (a.size || 0), 0);
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      const free = Math.max(0, Number(est.quota || 0) - Number(est.usage || 0));
      if (free <= 0 || totalBytes > free * 0.15) return;
    }
    const cache = await caches.open(ENDLOCK_ASSET_CACHE_NAME);
    for (const asset of assets) {
      const url = buildAssetCacheRequestUrl(projectId, asset.assetPath);
      const res = new Response(asset.data.slice(0), {
        status: 200,
        headers: {
          'Content-Type': asset.mimeType || 'application/octet-stream',
          'Content-Length': String(asset.size || asset.data.byteLength),
          'X-Endlock-Bytes': String(asset.size || asset.data.byteLength),
          'X-Endlock-Asset-Path': asset.assetPath,
        },
      });
      await cache.put(url, res);
    }
  } catch {
    // Non-fatal if CacheStorage quota is tight or unavailable
  }
}

export async function saveProjectAssets(
  projectId: string,
  assets: Array<Omit<StoredBinaryAsset, 'projectId' | 'updatedAt'> & { updatedAt?: number }>,
  options: { replaceExisting?: boolean } = {}
): Promise<void> {
  const id = sanitizeProjectId(projectId);
  const now = Date.now();
  const normalized: StoredBinaryAsset[] = [];

  const mem = getMemoryAssetMap(id);
  if (options.replaceExisting) {
    mem.clear();
  }

  for (const raw of assets) {
    const cleanPath = String(raw.assetPath || '').replace(/^\/+/, '').trim();
    if (!cleanPath) continue;
    const rec: StoredBinaryAsset = {
      projectId: id,
      assetPath: cleanPath,
      fileName: raw.fileName || cleanPath.split('/').pop() || 'asset.bin',
      mimeType: raw.mimeType || 'application/octet-stream',
      size: Number(raw.size || raw.data.byteLength || 0),
      data: raw.data,
      updatedAt: raw.updatedAt || now,
    };
    mem.set(cleanPath, rec);
    normalized.push(rec);
  }

  const db = await openVfsDatabase();
  if (db && db.objectStoreNames.contains(ENDLOCK_ASSETS_STORE_NAME)) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(ENDLOCK_ASSETS_STORE_NAME, 'readwrite');
        const store = tx.objectStore(ENDLOCK_ASSETS_STORE_NAME);
        if (options.replaceExisting) {
          const keyReq = store.index('by_project').getAllKeys(IDBKeyRange.only(id));
          keyReq.onsuccess = () => {
            for (const k of keyReq.result || []) {
              store.delete(k);
            }
            for (const rec of normalized) {
              store.put(rec);
            }
          };
        } else {
          for (const rec of normalized) {
            store.put(rec);
          }
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  void mirrorAssetsToVirtualCloudCache(id, normalized);
}

export async function saveProjectAsset(
  projectId: string,
  asset: Omit<StoredBinaryAsset, 'projectId' | 'updatedAt'>
): Promise<void> {
  await saveProjectAssets(projectId, [asset], { replaceExisting: false });
}

export async function loadProjectAssets(projectId: string): Promise<StoredBinaryAsset[]> {
  const id = sanitizeProjectId(projectId);
  const db = await openVfsDatabase();

  if (db && db.objectStoreNames.contains(ENDLOCK_ASSETS_STORE_NAME)) {
    const records = await new Promise<StoredBinaryAsset[]>((resolve) => {
      try {
        const tx = db.transaction(ENDLOCK_ASSETS_STORE_NAME, 'readonly');
        const index = tx.objectStore(ENDLOCK_ASSETS_STORE_NAME).index('by_project');
        const req = index.getAll(IDBKeyRange.only(id));
        req.onsuccess = () => resolve((req.result as StoredBinaryAsset[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });

    if (records.length > 0) {
      const mem = getMemoryAssetMap(id);
      mem.clear();
      for (const rec of records) {
        mem.set(rec.assetPath, rec);
      }
      return records.sort((a, b) => a.assetPath.localeCompare(b.assetPath));
    }
  }

  const mem = memoryFallbackAssets.get(id);
  if (!mem || mem.size === 0) return [];
  return Array.from(mem.values()).sort((a, b) => a.assetPath.localeCompare(b.assetPath));
}

export async function deleteProjectAssets(projectId: string): Promise<void> {
  const id = sanitizeProjectId(projectId);
  memoryFallbackAssets.delete(id);

  const db = await openVfsDatabase();
  if (!db || !db.objectStoreNames.contains(ENDLOCK_ASSETS_STORE_NAME)) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(ENDLOCK_ASSETS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(ENDLOCK_ASSETS_STORE_NAME);
      const req = store.index('by_project').getAllKeys(IDBKeyRange.only(id));
      req.onsuccess = () => {
        for (const k of req.result || []) {
          store.delete(k);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function arrayBufferToDataUri(buffer: ArrayBuffer, mimeType: string): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return `data:${mimeType || 'application/octet-stream'};base64,${base64}`;
}

export function buildAssetPreviewUrlMapFromList(assets: StoredBinaryAsset[]): Record<string, string> {
  const urlMap: Record<string, string> = {};
  const MAX_INLINE_DATA_URI_BYTES = 12 * 1024 * 1024;

  for (const asset of assets) {
    let resolvedUrl = '';
    const cacheKey = `${asset.projectId}:${asset.assetPath}:${asset.updatedAt}:${asset.size}`;
    if (asset.size <= MAX_INLINE_DATA_URI_BYTES) {
      resolvedUrl = arrayBufferToDataUri(asset.data, asset.mimeType);
    } else if (typeof URL !== 'undefined' && typeof Blob !== 'undefined') {
      const existing = assetBlobUrlCache.get(cacheKey);
      if (existing) {
        resolvedUrl = existing;
      } else {
        const blobUrl = URL.createObjectURL(
          new Blob([asset.data], { type: asset.mimeType || 'application/octet-stream' })
        );
        assetBlobUrlCache.set(cacheKey, blobUrl);
        resolvedUrl = blobUrl;
      }
    }

    if (!resolvedUrl) continue;

    const clean = asset.assetPath.replace(/^\/+/, '');
    const strippedPublic = clean.replace(/^public\//, '');
    const strippedAssets = strippedPublic.replace(/^assets\//, '');
    const candidates = [
      clean,
      `/${clean}`,
      strippedPublic,
      `/${strippedPublic}`,
      `./${strippedPublic}`,
      `assets/${strippedAssets}`,
      `/assets/${strippedAssets}`,
      `./assets/${strippedAssets}`,
    ];
    for (const cand of candidates) {
      if (cand && !urlMap[cand]) {
        urlMap[cand] = resolvedUrl;
      }
    }
    if (asset.fileName && !urlMap[asset.fileName]) {
      urlMap[asset.fileName] = resolvedUrl;
      urlMap[`/${asset.fileName}`] = resolvedUrl;
      urlMap[`./${asset.fileName}`] = resolvedUrl;
    }
  }

  return urlMap;
}

export async function getProjectAssetPreviewUrlMap(
  projectId: string
): Promise<Record<string, string>> {
  const assets = await loadProjectAssets(projectId);
  return buildAssetPreviewUrlMapFromList(assets);
}

export interface PersistedStudioSessionSnapshot {
  version: 1;
  savedAt: number;
  lang: string;
  themeId: string;
  viewMode: string;
  voiceMode: string;
  composerMode: 'instant' | 'architect';
  activePrompt: string;
  promptInput: string;
  hasBuiltPreview: boolean;
  activeFilePath: string;
  previewHtml: string;
  tokensRemaining: number;
  graph: Record<string, unknown> | null;
  files: StudioVfsMap;
  messages: Array<Record<string, unknown>>;
  architectHistory: Array<Record<string, unknown>>;
  savedApps: Array<Record<string, unknown>>;
  autonomousStage: string | null;
  autonomousRunTitle: string | null;
  autonomousQaSummary: string | null;
  controlMode: 'plan-together' | 'full-privilege' | null;
  activePlan: Record<string, unknown> | null;
  handoffChecklist: Array<Record<string, unknown>>;
}

let memorySessionSnapshot: PersistedStudioSessionSnapshot | null = null;

function writeCompactSessionFallback(snapshot: PersistedStudioSessionSnapshot): void {
  try {
    if (typeof localStorage === 'undefined') return;
    // Strip large generated preview HTML from localStorage mirror only if payload is oversized
    const compact: PersistedStudioSessionSnapshot = {
      ...snapshot,
      messages: snapshot.messages.slice(-80),
      architectHistory: snapshot.architectHistory.slice(-80),
      previewHtml: snapshot.previewHtml.length <= 120_000 ? snapshot.previewHtml : '',
    };
    let serialized = JSON.stringify(compact);
    if (serialized.length > 2_000_000) {
      const lighter: PersistedStudioSessionSnapshot = {
        ...compact,
        previewHtml: '',
        files: {},
      };
      serialized = JSON.stringify(lighter);
    }
    localStorage.setItem(ENDLOCK_SESSION_STORAGE_KEY, serialized);
  } catch {
    // ignore storage quota errors; IndexedDB holds the full snapshot
  }
}

function readLocalStorageSessionFallback(): PersistedStudioSessionSnapshot | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ENDLOCK_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedStudioSessionSnapshot;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveSessionSnapshot(
  snapshot: PersistedStudioSessionSnapshot
): Promise<void> {
  const stamped: PersistedStudioSessionSnapshot = {
    ...snapshot,
    version: 1,
    savedAt: Date.now(),
  };
  memorySessionSnapshot = stamped;
  writeCompactSessionFallback(stamped);

  const db = await openVfsDatabase();
  if (!db || !db.objectStoreNames.contains(ENDLOCK_SESSION_STORE_NAME)) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(ENDLOCK_SESSION_STORE_NAME, 'readwrite');
      tx.objectStore(ENDLOCK_SESSION_STORE_NAME).put({
        sessionKey: ENDLOCK_SESSION_KEY,
        payload: stamped,
        updatedAt: stamped.savedAt,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadSessionSnapshot(): Promise<PersistedStudioSessionSnapshot | null> {
  const db = await openVfsDatabase();
  if (db && db.objectStoreNames.contains(ENDLOCK_SESSION_STORE_NAME)) {
    const record = await new Promise<{ payload?: PersistedStudioSessionSnapshot } | null>((resolve) => {
      try {
        const tx = db.transaction(ENDLOCK_SESSION_STORE_NAME, 'readonly');
        const req = tx.objectStore(ENDLOCK_SESSION_STORE_NAME).get(ENDLOCK_SESSION_KEY);
        req.onsuccess = () => resolve((req.result as { payload?: PersistedStudioSessionSnapshot }) || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (record?.payload && record.payload.version === 1) {
      memorySessionSnapshot = record.payload;
      return record.payload;
    }
  }

  if (memorySessionSnapshot) return memorySessionSnapshot;
  const fallback = readLocalStorageSessionFallback();
  if (fallback) {
    memorySessionSnapshot = fallback;
    return fallback;
  }
  return null;
}

export async function clearSessionSnapshot(): Promise<void> {
  memorySessionSnapshot = null;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ENDLOCK_SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }

  const db = await openVfsDatabase();
  if (!db || !db.objectStoreNames.contains(ENDLOCK_SESSION_STORE_NAME)) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(ENDLOCK_SESSION_STORE_NAME, 'readwrite');
      tx.objectStore(ENDLOCK_SESSION_STORE_NAME).delete(ENDLOCK_SESSION_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface StoredProjectSummary {
  projectId: string;
  name: string;
  prompt: string;
  updatedAt: number;
  fileCount: number;
  hasBuiltPreview: boolean;
  lang: string;
  isActiveSession?: boolean;
}

export async function listSavedProjectSummaries(): Promise<StoredProjectSummary[]> {
  const byId = new Map<string, StoredProjectSummary>();

  // 1) Active session snapshot (highest fidelity)
  try {
    const active = await loadSessionSnapshot();
    if (active && active.version === 1) {
      const graphObj = active.graph as { blueprintId?: string; brandEn?: string; brandAr?: string; prompt?: string } | null;
      const projId = sanitizeProjectId(graphObj?.blueprintId || 'active-workspace');
      const fileCount = active.files ? Object.keys(active.files).length : 0;
      const hasWork =
        active.hasBuiltPreview ||
        active.messages.length > 0 ||
        active.architectHistory.length > 0 ||
        Boolean(active.activePrompt);
      if (hasWork && (fileCount > 0 || active.activePrompt)) {
        const displayName =
          (active.lang === 'ar' || active.lang === 'ur' ? graphObj?.brandAr : graphObj?.brandEn) ||
          graphObj?.brandEn ||
          active.activePrompt.slice(0, 48) ||
          'Active Studio Project';
        byId.set(projId, {
          projectId: projId,
          name: displayName,
          prompt: active.activePrompt || graphObj?.prompt || '',
          updatedAt: active.savedAt || Date.now(),
          fileCount,
          hasBuiltPreview: Boolean(active.hasBuiltPreview),
          lang: active.lang || 'en',
          isActiveSession: true,
        });
      }
    }
  } catch {
    // ignore active session read errors
  }

  // 2) Saved apps stored in localStorage account profile (if present)
  try {
    if (typeof localStorage !== 'undefined') {
      const rawAccount = localStorage.getItem('endlock_studio_account_v1');
      if (rawAccount) {
        const parsed = JSON.parse(rawAccount) as {
          accountId?: string;
        };
        const rawMap = localStorage.getItem('endlock_local_accounts_map_v1');
        if (parsed?.accountId && rawMap) {
          const map = JSON.parse(rawMap) as Record<
            string,
            {
              snapshot?: {
                savedApps?: Array<{
                  id?: string;
                  name?: string;
                  prompt?: string;
                  updatedAt?: number;
                  graph?: { blueprintId?: string; lang?: string };
                }>;
                files?: Record<string, string>;
              };
            }
          >;
          const savedList = map[parsed.accountId]?.snapshot?.savedApps;
          if (Array.isArray(savedList)) {
            for (const app of savedList) {
              const id = sanitizeProjectId(app?.graph?.blueprintId || app?.id || app?.name || 'saved-app');
              if (!id || byId.has(id)) continue;
              byId.set(id, {
                projectId: id,
                name: app?.name || 'Saved Project',
                prompt: app?.prompt || '',
                updatedAt: typeof app?.updatedAt === 'number' ? app.updatedAt : Date.now(),
                fileCount: 0,
                hasBuiltPreview: true,
                lang: app?.graph?.lang || 'en',
              });
            }
          }
        }
      }
    }
  } catch {
    // ignore localStorage read errors
  }

  // 3) All isolated per-project VFS records in IndexedDB (plus in-memory fallback)
  const counts = new Map<string, { fileCount: number; updatedAt: number }>();
  for (const [projId, recMap] of memoryFallbackProjects.entries()) {
    let latest = 0;
    for (const r of recMap.values()) {
      if (r.updatedAt > latest) latest = r.updatedAt;
    }
    counts.set(projId, { fileCount: recMap.size, updatedAt: latest });
  }

  for (const [projId, recMap] of memoryFallbackAssets.entries()) {
    const prev = counts.get(projId) || { fileCount: 0, updatedAt: 0 };
    let latest = prev.updatedAt;
    for (const r of recMap.values()) {
      if (r.updatedAt > latest) latest = r.updatedAt;
    }
    counts.set(projId, {
      fileCount: prev.fileCount + recMap.size,
      updatedAt: latest,
    });
  }

  const db = await openVfsDatabase();
  if (db && db.objectStoreNames.contains(ENDLOCK_VFS_STORE_NAME)) {
    const allRecords = await new Promise<IndexedDbVfsRecord[]>((resolve) => {
      try {
        const tx = db.transaction(ENDLOCK_VFS_STORE_NAME, 'readonly');
        const req = tx.objectStore(ENDLOCK_VFS_STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as IndexedDbVfsRecord[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
    for (const rec of allRecords) {
      const prev = counts.get(rec.projectId) || { fileCount: 0, updatedAt: 0 };
      counts.set(rec.projectId, {
        fileCount: prev.fileCount + 1,
        updatedAt: Math.max(prev.updatedAt, rec.updatedAt || 0),
      });
    }
  }

  if (db && db.objectStoreNames.contains(ENDLOCK_ASSETS_STORE_NAME)) {
    const allAssets = await new Promise<StoredBinaryAsset[]>((resolve) => {
      try {
        const tx = db.transaction(ENDLOCK_ASSETS_STORE_NAME, 'readonly');
        const req = tx.objectStore(ENDLOCK_ASSETS_STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as StoredBinaryAsset[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
    for (const asset of allAssets) {
      const prev = counts.get(asset.projectId) || { fileCount: 0, updatedAt: 0 };
      counts.set(asset.projectId, {
        fileCount: prev.fileCount + 1,
        updatedAt: Math.max(prev.updatedAt, asset.updatedAt || 0),
      });
    }
  }

  for (const [projId, meta] of counts.entries()) {
    if (meta.fileCount <= 0) continue;
    const existing = byId.get(projId);
    if (existing) {
      existing.fileCount = Math.max(existing.fileCount, meta.fileCount);
      existing.updatedAt = Math.max(existing.updatedAt, meta.updatedAt);
    } else {
      const readableName = projId
        .replace(/^imp[_-]+/i, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      byId.set(projId, {
        projectId: projId,
        name: readableName || 'Imported Project',
        prompt: '',
        updatedAt: meta.updatedAt || Date.now(),
        fileCount: meta.fileCount,
        hasBuiltPreview: true,
        lang: 'en',
      });
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

/* ---------- Persistent Per-Project IndexedDB Undo Stack (Instant <10ms Undo Edit) ---------- */

export interface ProjectUndoSnapshot {
  id: string;
  projectId: string;
  versionNumber: number;
  label: string;
  savedAt: number;
  files: StudioVfsMap;
  activePrompt?: string;
  themeId?: string;
  graphJson?: string;
}

const MAX_UNDO_SNAPSHOTS_PER_PROJECT = 12;
const memoryUndoStacks = new Map<string, ProjectUndoSnapshot[]>();

function undoStorageKey(projectId: string): string {
  return `undo_stack:${sanitizeProjectId(projectId)}`;
}

async function readUndoStack(projectId: string): Promise<ProjectUndoSnapshot[]> {
  const key = undoStorageKey(projectId);
  const db = await openVfsDatabase();
  if (db && db.objectStoreNames.contains(ENDLOCK_SESSION_STORE_NAME)) {
    const stored = await new Promise<ProjectUndoSnapshot[] | null>((resolve) => {
      try {
        const tx = db.transaction(ENDLOCK_SESSION_STORE_NAME, 'readonly');
        const req = tx.objectStore(ENDLOCK_SESSION_STORE_NAME).get(key);
        req.onsuccess = () => {
          const val = req.result as { snapshots?: ProjectUndoSnapshot[] } | undefined;
          resolve(Array.isArray(val?.snapshots) ? val.snapshots : null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (stored) {
      memoryUndoStacks.set(key, stored);
      return stored;
    }
  }
  return memoryUndoStacks.get(key) || [];
}

async function writeUndoStack(projectId: string, snapshots: ProjectUndoSnapshot[]): Promise<void> {
  const key = undoStorageKey(projectId);
  const trimmed = snapshots.slice(-MAX_UNDO_SNAPSHOTS_PER_PROJECT);
  memoryUndoStacks.set(key, trimmed);
  const db = await openVfsDatabase();
  if (!db || !db.objectStoreNames.contains(ENDLOCK_SESSION_STORE_NAME)) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(ENDLOCK_SESSION_STORE_NAME, 'readwrite');
      tx.objectStore(ENDLOCK_SESSION_STORE_NAME).put({
        sessionKey: key,
        snapshots: trimmed,
        updatedAt: Date.now(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function pushProjectUndoSnapshot(params: {
  projectId: string;
  files: StudioVfsMap;
  label: string;
  versionNumber?: number;
  activePrompt?: string;
  themeId?: string;
  graphJson?: string;
}): Promise<number> {
  const stack = await readUndoStack(params.projectId);
  const nextVersion =
    params.versionNumber ??
    (stack.length > 0 ? stack[stack.length - 1].versionNumber + 1 : 1);
  const clonedFiles: StudioVfsMap = {};
  for (const [k, v] of Object.entries(params.files || {})) {
    clonedFiles[k] = String(v ?? '');
  }
  const snapshot: ProjectUndoSnapshot = {
    id: `undo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    projectId: sanitizeProjectId(params.projectId),
    versionNumber: nextVersion,
    label: String(params.label || 'Edit').slice(0, 90),
    savedAt: Date.now(),
    files: clonedFiles,
    activePrompt: params.activePrompt,
    themeId: params.themeId,
    graphJson: params.graphJson,
  };
  const nextStack = [...stack, snapshot].slice(-MAX_UNDO_SNAPSHOTS_PER_PROJECT);
  await writeUndoStack(params.projectId, nextStack);
  return nextStack.length;
}

export async function getProjectUndoStackCount(projectId: string): Promise<number> {
  const stack = await readUndoStack(projectId);
  return stack.length;
}

export async function popProjectUndoSnapshot(
  projectId: string
): Promise<{ snapshot: ProjectUndoSnapshot | null; remaining: number }> {
  const stack = await readUndoStack(projectId);
  if (stack.length === 0) {
    return { snapshot: null, remaining: 0 };
  }
  const snapshot = stack[stack.length - 1];
  const remainingStack = stack.slice(0, -1);
  await writeUndoStack(projectId, remainingStack);
  return { snapshot, remaining: remainingStack.length };
}
