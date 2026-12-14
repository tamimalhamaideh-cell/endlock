const CREATOR_SECRETS_STORAGE_KEY = 'endlock_creator_secrets_v1';
const CREATOR_SECRETS_IDB_NAME = 'endlock_creator_keystore_v1';
const CREATOR_SECRETS_IDB_STORE = 'keys';
const CREATOR_SECRETS_IDB_KEY_ID = 'aes-gcm-256-master';

export interface EncryptedCreatorSecretRecord {
  id: string;
  keyName: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

export interface CreatorSecretMetadata {
  id: string;
  keyName: string;
  updatedAt: string;
}

const SECRET_KEY_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

let memoryFallbackKey: CryptoKey | null = null;

export function normalizeSecretKeyName(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, '_')
    .replace(/^_+/, m => m.slice(0, 1))
    .slice(0, 64);
}

export function isValidSecretKeyName(raw: string): boolean {
  const trimmed = raw.trim();
  return Boolean(trimmed && SECRET_KEY_NAME_REGEX.test(trimmed));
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

function openKeyStoreDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(CREATOR_SECRETS_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CREATOR_SECRETS_IDB_STORE)) {
        db.createObjectStore(CREATOR_SECRETS_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open key store'));
  });
}

async function readStoredCryptoKey(db: IDBDatabase): Promise<CryptoKey | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CREATOR_SECRETS_IDB_STORE, 'readonly');
    const store = tx.objectStore(CREATOR_SECRETS_IDB_STORE);
    const req = store.get(CREATOR_SECRETS_IDB_KEY_ID);
    req.onsuccess = () => {
      const result = req.result;
      resolve(result instanceof CryptoKey ? result : null);
    };
    req.onerror = () => reject(req.error ?? new Error('Could not read key'));
  });
}

async function writeStoredCryptoKey(db: IDBDatabase, key: CryptoKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CREATOR_SECRETS_IDB_STORE, 'readwrite');
    const store = tx.objectStore(CREATOR_SECRETS_IDB_STORE);
    const req = store.put(key, CREATOR_SECRETS_IDB_KEY_ID);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Could not persist key'));
  });
}

async function getOrCreateCreatorAesKey(): Promise<CryptoKey> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Browser Web Crypto API is required to encrypt secrets.');
  }

  try {
    const db = await openKeyStoreDb();
    try {
      const existing = await readStoredCryptoKey(db);
      if (existing) {
        return existing;
      }
      const generated = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
      await writeStoredCryptoKey(db, generated);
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

function readEncryptedRecords(): EncryptedCreatorSecretRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CREATOR_SECRETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is EncryptedCreatorSecretRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as EncryptedCreatorSecretRecord).id === 'string' &&
        typeof (item as EncryptedCreatorSecretRecord).keyName === 'string' &&
        typeof (item as EncryptedCreatorSecretRecord).iv === 'string' &&
        typeof (item as EncryptedCreatorSecretRecord).ciphertext === 'string'
    );
  } catch {
    return [];
  }
}

function writeEncryptedRecords(records: EncryptedCreatorSecretRecord[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CREATOR_SECRETS_STORAGE_KEY, JSON.stringify(records));
}

export function listCreatorSecrets(): CreatorSecretMetadata[] {
  return readEncryptedRecords().map(r => ({
    id: r.id,
    keyName: r.keyName,
    updatedAt: r.updatedAt,
  }));
}

export function getCreatorSecretKeyNames(): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const record of readEncryptedRecords()) {
    const clean = record.keyName.trim();
    if (clean && isValidSecretKeyName(clean) && !seen.has(clean)) {
      seen.add(clean);
      names.push(clean);
    }
  }
  return names;
}

export async function saveCreatorSecret(
  rawKeyName: string,
  rawSecretValue: string
): Promise<CreatorSecretMetadata[]> {
  const keyName = rawKeyName.trim();
  if (!isValidSecretKeyName(keyName)) {
    throw new Error('Secret key must start with a letter or _ and use only A-Z, 0-9, or _.');
  }
  if (!rawSecretValue) {
    throw new Error('Secret value cannot be empty.');
  }

  const aesKey = await getOrCreateCreatorAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(rawSecretValue);
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);
  const ciphertext = bytesToBase64(new Uint8Array(cipherBuffer));
  const ivB64 = bytesToBase64(iv);

  const existing = readEncryptedRecords();
  const now = new Date().toISOString();
  const existingIdx = existing.findIndex(r => r.keyName.toUpperCase() === keyName.toUpperCase());

  if (existingIdx >= 0) {
    existing[existingIdx] = {
      ...existing[existingIdx],
      keyName,
      iv: ivB64,
      ciphertext,
      updatedAt: now,
    };
  } else {
    existing.unshift({
      id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      keyName,
      iv: ivB64,
      ciphertext,
      updatedAt: now,
    });
  }

  writeEncryptedRecords(existing);
  return existing.map(r => ({ id: r.id, keyName: r.keyName, updatedAt: r.updatedAt }));
}

export async function revealCreatorSecret(id: string): Promise<string> {
  const record = readEncryptedRecords().find(r => r.id === id);
  if (!record) {
    throw new Error('Secret record was not found.');
  }
  const aesKey = await getOrCreateCreatorAesKey();
  const iv = base64ToBytes(record.iv);
  const cipherBytes = base64ToBytes(record.ciphertext);

  try {
    const plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as Uint8Array<ArrayBuffer> },
      aesKey,
      cipherBytes as Uint8Array<ArrayBuffer>
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new Error('Unable to decrypt this secret in the current browser keystore.');
  }
}

export function deleteCreatorSecret(id: string): CreatorSecretMetadata[] {
  const next = readEncryptedRecords().filter(r => r.id !== id);
  writeEncryptedRecords(next);
  return next.map(r => ({ id: r.id, keyName: r.keyName, updatedAt: r.updatedAt }));
}

export const ALLOWED_RUNTIME_SECRET_KEYS = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'STRIPE_PAYMENT_LINK',
] as const;

export async function readCreatorRuntimeSecrets(
  allowlist: readonly string[] = ALLOWED_RUNTIME_SECRET_KEYS
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  if (typeof window === 'undefined') return result;

  const allowedSet = new Set(allowlist.map(k => k.trim().toUpperCase()).filter(Boolean));
  if (allowedSet.size === 0) return result;

  const matchingRecords = readEncryptedRecords().filter(r =>
    allowedSet.has(r.keyName.trim().toUpperCase())
  );
  if (matchingRecords.length === 0) return result;

  let aesKey: CryptoKey;
  try {
    aesKey = await getOrCreateCreatorAesKey();
  } catch {
    return result;
  }

  for (const record of matchingRecords) {
    try {
      const iv = base64ToBytes(record.iv);
      const cipherBytes = base64ToBytes(record.ciphertext);
      const plainBuffer = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv as Uint8Array<ArrayBuffer> },
        aesKey,
        cipherBytes as Uint8Array<ArrayBuffer>
      );
      const val = new TextDecoder().decode(plainBuffer).trim();
      if (val) {
        result[record.keyName.trim().toUpperCase()] = val;
      }
    } catch {
      // Skip any record created in a different browser keystore
    }
  }

  return result;
}

export function buildSafeEnvExampleContent(keyNames: string[]): string {
  const cleanKeys = keyNames.filter(k => isValidSecretKeyName(k));
  if (cleanKeys.length === 0) return '';
  return [
    '# Safe environment variable placeholders (real secret values are NEVER committed)',
    ...cleanKeys.map(k => `${k}=YOUR_SECRET_HERE`),
    '',
  ].join('\n');
}

