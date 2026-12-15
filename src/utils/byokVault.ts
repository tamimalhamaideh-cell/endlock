export type ByokProvider = 'kilo' | 'gemini' | 'groq' | 'openrouter';

export interface ByokConfig {
  id?: string;
  name?: string;
  provider: ByokProvider;
  apiKey: string;
}

export interface EncryptedNamedByokRecord {
  id: string;
  name: string;
  provider: ByokProvider;
  iv: string;
  ciphertext: string;
  maskedKey: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NamedByokKeyMetadata {
  id: string;
  name: string;
  provider: ByokProvider;
  maskedKey: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const BYOK_PROVIDER_STORAGE_KEY = 'endlock_byok_provider';
export const BYOK_KEY_STORAGE_KEY = 'endlock_byok_key';
const BYOK_VAULT_STORAGE_KEY = 'endlock_byok_keys_enc_v1';
const BYOK_IDB_NAME = 'endlock_byok_keystore_v1';
const BYOK_IDB_STORE = 'keys';
const BYOK_IDB_KEY_ID = 'aes-gcm-256-master';

let memoryFallbackKey: CryptoKey | null = null;
let activeDecryptedCache: ByokConfig | null = null;
let hydrationPromise: Promise<void> | null = null;
let hasHydrated = false;

const vaultListeners = new Set<() => void>();

export function subscribeByokVaultUpdates(listener: () => void): () => void {
  vaultListeners.add(listener);
  return () => {
    vaultListeners.delete(listener);
  };
}

function emitVaultUpdate(): void {
  for (const listener of vaultListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

export function isValidByokProvider(raw: string): raw is ByokProvider {
  return raw === 'kilo' || raw === 'gemini' || raw === 'groq' || raw === 'openrouter';
}

export function getByokProviderLabel(provider: ByokProvider): string {
  if (provider === 'kilo') return 'Kilo AI';
  if (provider === 'gemini') return 'Google AI Studio';
  if (provider === 'groq') return 'Groq';
  return 'OpenRouter';
}

export function maskByokApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••••••••••';
  return `••••••••••••${trimmed.slice(-4)}`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(BYOK_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BYOK_IDB_STORE)) {
        db.createObjectStore(BYOK_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open BYOK key store'));
  });
}

async function readVaultCryptoKey(db: IDBDatabase): Promise<CryptoKey | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BYOK_IDB_STORE, 'readonly');
    const store = tx.objectStore(BYOK_IDB_STORE);
    const req = store.get(BYOK_IDB_KEY_ID);
    req.onsuccess = () => {
      const result = req.result;
      resolve(result instanceof CryptoKey ? result : null);
    };
    req.onerror = () => reject(req.error ?? new Error('Could not read BYOK crypto key'));
  });
}

async function writeVaultCryptoKey(db: IDBDatabase, key: CryptoKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BYOK_IDB_STORE, 'readwrite');
    const store = tx.objectStore(BYOK_IDB_STORE);
    const req = store.put(key, BYOK_IDB_KEY_ID);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Could not save BYOK crypto key'));
  });
}

async function getOrCreateByokAesKey(): Promise<CryptoKey> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Browser Web Crypto API is required to encrypt API keys.');
  }

  try {
    const db = await openVaultDb();
    try {
      const existing = await readVaultCryptoKey(db);
      if (existing) return existing;
      const generated = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
      await writeVaultCryptoKey(db, generated);
      return generated;
    } finally {
      db.close();
    }
  } catch {
    if (!memoryFallbackKey) {
      memoryFallbackKey = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    }
    return memoryFallbackKey;
  }
}

async function encryptPlaintext(aesKey: CryptoKey, plaintext: string): Promise<{ iv: string; ciphertext: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

async function decryptRecord(aesKey: CryptoKey, record: EncryptedNamedByokRecord): Promise<string> {
  const iv = base64ToBytes(record.iv);
  const cipherBytes = base64ToBytes(record.ciphertext);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as Uint8Array<ArrayBuffer> },
    aesKey,
    cipherBytes as Uint8Array<ArrayBuffer>
  );
  return new TextDecoder().decode(plainBuffer);
}

function readEncryptedRecords(): EncryptedNamedByokRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(BYOK_VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is EncryptedNamedByokRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as EncryptedNamedByokRecord).id === 'string' &&
        typeof (item as EncryptedNamedByokRecord).name === 'string' &&
        isValidByokProvider(String((item as EncryptedNamedByokRecord).provider || '')) &&
        typeof (item as EncryptedNamedByokRecord).iv === 'string' &&
        typeof (item as EncryptedNamedByokRecord).ciphertext === 'string'
    );
  } catch {
    return [];
  }
}

function writeEncryptedRecords(records: EncryptedNamedByokRecord[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(BYOK_VAULT_STORAGE_KEY, JSON.stringify(records));
}

function toMetadataList(records: EncryptedNamedByokRecord[]): NamedByokKeyMetadata[] {
  return records.map(r => ({
    id: r.id,
    name: r.name,
    provider: r.provider,
    maskedKey: r.maskedKey,
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

function readLegacyPlaintextByok(): ByokConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawProvider = (localStorage.getItem(BYOK_PROVIDER_STORAGE_KEY) || '').trim().toLowerCase();
    const apiKey = (localStorage.getItem(BYOK_KEY_STORAGE_KEY) || '').trim();
    if (!isValidByokProvider(rawProvider) || !apiKey) return null;
    return { name: 'Personal Key', provider: rawProvider, apiKey };
  } catch {
    return null;
  }
}

export async function hydrateEncryptedByokKeys(): Promise<void> {
  if (typeof window === 'undefined') {
    hasHydrated = true;
    return;
  }

  let records = readEncryptedRecords();
  const legacy = readLegacyPlaintextByok();

  try {
    const aesKey = await getOrCreateByokAesKey();

    if (legacy) {
      const { iv, ciphertext } = await encryptPlaintext(aesKey, legacy.apiKey);
      const now = new Date().toISOString();
      const migratedId = `byok_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      records = [
        {
          id: migratedId,
          name: `My ${getByokProviderLabel(legacy.provider)} Key`,
          provider: legacy.provider,
          iv,
          ciphertext,
          maskedKey: maskByokApiKey(legacy.apiKey),
          isActive: records.every(r => !r.isActive),
          createdAt: now,
          updatedAt: now,
        },
        ...records,
      ];
      writeEncryptedRecords(records);
      try {
        localStorage.removeItem(BYOK_KEY_STORAGE_KEY);
        localStorage.removeItem(BYOK_PROVIDER_STORAGE_KEY);
      } catch {
        // ignore storage cleanup errors
      }
    }

    const activeRecord = records.find(r => r.isActive) || null;
    if (activeRecord) {
      try {
        const plainKey = (await decryptRecord(aesKey, activeRecord)).trim();
        if (plainKey) {
          activeDecryptedCache = {
            id: activeRecord.id,
            name: activeRecord.name,
            provider: activeRecord.provider,
            apiKey: plainKey,
          };
        } else {
          activeDecryptedCache = null;
        }
      } catch {
        activeDecryptedCache = null;
      }
    } else {
      activeDecryptedCache = null;
    }
  } catch {
    // Fallback if Web Crypto is unavailable in an exotic environment
    if (legacy) {
      activeDecryptedCache = legacy;
    }
  } finally {
    hasHydrated = true;
    emitVaultUpdate();
  }
}

function ensureHydrationStarted(): void {
  if (typeof window === 'undefined') return;
  if (!hydrationPromise) {
    hydrationPromise = hydrateEncryptedByokKeys();
  }
}

ensureHydrationStarted();

export function listNamedByokKeys(): NamedByokKeyMetadata[] {
  return toMetadataList(readEncryptedRecords());
}

export function getActiveByokConfigSync(): ByokConfig | null {
  if (activeDecryptedCache) return activeDecryptedCache;
  if (!hasHydrated) {
    return readLegacyPlaintextByok();
  }
  return null;
}

export async function ensureActiveByokConfig(): Promise<ByokConfig | null> {
  ensureHydrationStarted();
  if (hydrationPromise) {
    await hydrationPromise;
  }
  return getActiveByokConfigSync();
}

export async function saveNamedByokKey(
  rawName: string,
  provider: ByokProvider,
  rawApiKey: string,
  activate = true
): Promise<NamedByokKeyMetadata[]> {
  const apiKey = rawApiKey.trim();
  if (!apiKey) {
    throw new Error('Please paste an API key before saving.');
  }
  const cleanName =
    rawName.trim().slice(0, 48) || `My ${getByokProviderLabel(provider)} Key`;

  const aesKey = await getOrCreateByokAesKey();
  const { iv, ciphertext } = await encryptPlaintext(aesKey, apiKey);
  const now = new Date().toISOString();

  const existing = readEncryptedRecords();
  const nextId = `byok_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const updatedRecords = existing.map(r => (activate ? { ...r, isActive: false } : r));
  const created: EncryptedNamedByokRecord = {
    id: nextId,
    name: cleanName,
    provider,
    iv,
    ciphertext,
    maskedKey: maskByokApiKey(apiKey),
    isActive: activate,
    createdAt: now,
    updatedAt: now,
  };
  updatedRecords.unshift(created);
  writeEncryptedRecords(updatedRecords);

  try {
    localStorage.removeItem(BYOK_KEY_STORAGE_KEY);
    localStorage.removeItem(BYOK_PROVIDER_STORAGE_KEY);
  } catch {
    // ignore cleanup error
  }

  if (activate) {
    activeDecryptedCache = {
      id: created.id,
      name: created.name,
      provider: created.provider,
      apiKey,
    };
  }
  hasHydrated = true;
  emitVaultUpdate();
  return toMetadataList(updatedRecords);
}

export async function setActiveNamedByokKey(id: string): Promise<NamedByokKeyMetadata[]> {
  const records = readEncryptedRecords();
  const target = records.find(r => r.id === id);
  if (!target) {
    throw new Error('Saved API key was not found.');
  }

  const aesKey = await getOrCreateByokAesKey();
  const plainKey = (await decryptRecord(aesKey, target)).trim();
  if (!plainKey) {
    throw new Error('Saved API key could not be decrypted in this browser.');
  }

  const now = new Date().toISOString();
  const next = records.map(r => ({
    ...r,
    isActive: r.id === id,
    updatedAt: r.id === id ? now : r.updatedAt,
  }));
  writeEncryptedRecords(next);
  activeDecryptedCache = {
    id: target.id,
    name: target.name,
    provider: target.provider,
    apiKey: plainKey,
  };
  hasHydrated = true;
  emitVaultUpdate();
  return toMetadataList(next);
}

export async function revealNamedByokKey(id: string): Promise<string> {
  const record = readEncryptedRecords().find(r => r.id === id);
  if (!record) {
    throw new Error('Saved API key was not found.');
  }
  const aesKey = await getOrCreateByokAesKey();
  try {
    return await decryptRecord(aesKey, record);
  } catch {
    throw new Error('Unable to decrypt this key in the current browser keystore.');
  }
}

export function deleteNamedByokKey(id: string): NamedByokKeyMetadata[] {
  const existing = readEncryptedRecords();
  const deleted = existing.find(r => r.id === id);
  const next = existing.filter(r => r.id !== id);
  writeEncryptedRecords(next);

  if (deleted?.isActive || activeDecryptedCache?.id === id) {
    activeDecryptedCache = null;
  }
  emitVaultUpdate();
  return toMetadataList(next);
}

export function clearAllNamedByokKeys(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(BYOK_VAULT_STORAGE_KEY);
      localStorage.removeItem(BYOK_KEY_STORAGE_KEY);
      localStorage.removeItem(BYOK_PROVIDER_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  activeDecryptedCache = null;
  emitVaultUpdate();
}
