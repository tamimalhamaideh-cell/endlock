/**
 * indexedDbVfs.ts — Endlock Studio (Virtual OS Layer 1)
 * Isolated Per-Project IndexedDB Virtual Filesystem (`endlock-vfs-db`)
 * Keyed strictly by `[projectId, filePath]` so every user project remains isolated,
 * survives refreshes at $0 server cost, and falls back gracefully to in-memory Maps
 * in restricted webviews / SSR environments.
 */

import type { StudioVfsMap } from './inBrowserCompiler';

export const ENDLOCK_VFS_DB_NAME = 'endlock-vfs-db';
export const ENDLOCK_VFS_DB_VERSION = 1;
export const ENDLOCK_VFS_STORE_NAME = 'files';

export interface IndexedDbVfsRecord {
  projectId: string;
  filePath: string;
  content: string;
  updatedAt: number;
}

const memoryFallbackProjects = new Map<string, Map<string, IndexedDbVfsRecord>>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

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
  const record: IndexedDbVfsRecord = {
    projectId: id,
    filePath: path,
    content: String(content ?? ''),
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

  const mem = new Map<string, IndexedDbVfsRecord>();
  for (const [filePath, content] of entries) {
    if (!filePath) continue;
    mem.set(filePath, {
      projectId: id,
      filePath,
      content: String(content ?? ''),
      updatedAt: now,
    });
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
