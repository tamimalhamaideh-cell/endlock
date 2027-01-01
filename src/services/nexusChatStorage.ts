/**
 * nexusChatStorage.ts — Layer 4 Persistent Memory & Guest localStorage + Optional BYOK Vault
 * Instant zero-login persistence in browser localStorage.
 * Mirrors schema.sql structure for seamless Neon / Supabase PostgreSQL sync when ENDLOCK_DB_URL is configured.
 */

import type { NexusChatMode, NexusMathFact, NexusWebSource } from './endlockNexusCore';
import type { StudioLangCode } from './i18nEngine';

export type NexusFolderTag = 'General' | 'Work' | 'Study' | 'Saudi / ZATCA' | 'Code' | 'Creative';

export const NEXUS_FOLDER_TAGS: NexusFolderTag[] = [
  'General',
  'Work',
  'Study',
  'Saudi / ZATCA',
  'Code',
  'Creative',
];

export interface StoredFileMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  charCount: number;
  strategy: 'direct' | 'bm25-rag';
  createdAt: number;
}

export interface NexusUiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  modelUsed?: string;
  usedRemoteAi?: boolean;
  sources?: NexusWebSource[];
  mathFacts?: NexusMathFact[];
  searchQueries?: string[];
  ragStatsLabel?: string;
  imagePreviewDataUrl?: string;
  attachedFilesMeta?: StoredFileMeta[];
}

export interface NexusThread {
  id: string;
  title: string;
  folderTag: NexusFolderTag;
  mode: NexusChatMode;
  isPinned: boolean;
  rollingSummary: string;
  compressedCount: number;
  messages: NexusUiMessage[];
  filesMeta: StoredFileMeta[];
  createdAt: number;
  updatedAt: number;
}

export interface NexusUserPrefs {
  language: StudioLangCode;
  theme: 'light' | 'dark';
  defaultMode: NexusChatMode;
}

export interface OptionalByokVault {
  provider: 'none' | 'groq' | 'google';
  groqKey: string;
  googleKey: string;
}

const THREADS_STORAGE_KEY = 'endlock_nexus_threads_v1';
const PREFS_STORAGE_KEY = 'endlock_nexus_prefs_v1';
const BYOK_STORAGE_KEY = 'endlock_nexus_byok_vault_v1';

export function createNexusThread(
  title = 'New Chat',
  mode: NexusChatMode = 'general',
  folderTag: NexusFolderTag = 'General'
): NexusThread {
  const now = Date.now();
  return {
    id: `nth_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title,
    folderTag,
    mode,
    isPinned: false,
    rollingSummary: '',
    compressedCount: 0,
    messages: [],
    filesMeta: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function loadNexusThreads(): NexusThread[] {
  try {
    const raw = localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [createNexusThread('New Chat')];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter(
        (t): t is NexusThread =>
          Boolean(t) && typeof t.id === 'string' && Array.isArray(t.messages)
      );
    }
  } catch {
    // ignore storage errors
  }
  return [createNexusThread('New Chat')];
}

export function saveNexusThreads(threads: NexusThread[]): void {
  try {
    // Strip heavy base64 image data from persisted history so localStorage never overflows
    const compact = threads.slice(0, 60).map((t) => ({
      ...t,
      messages: t.messages.slice(-80).map((m) => ({
        ...m,
        imagePreviewDataUrl:
          m.imagePreviewDataUrl && m.imagePreviewDataUrl.length < 180_000
            ? m.imagePreviewDataUrl
            : undefined,
      })),
    }));
    localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage quota errors
  }
}

export function loadNexusPrefs(): NexusUserPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<NexusUserPrefs>;
      return {
        language: (p.language || 'en') as StudioLangCode,
        theme: p.theme === 'dark' ? 'dark' : 'light',
        defaultMode: (p.defaultMode || 'general') as NexusChatMode,
      };
    }
  } catch {
    // ignore
  }
  return { language: 'en', theme: 'light', defaultMode: 'general' };
}

export function saveNexusPrefs(prefs: NexusUserPrefs): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadOptionalByokVault(): OptionalByokVault {
  try {
    const raw = localStorage.getItem(BYOK_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<OptionalByokVault>;
      return {
        provider: p.provider === 'groq' || p.provider === 'google' ? p.provider : 'none',
        groqKey: typeof p.groqKey === 'string' ? p.groqKey : '',
        googleKey: typeof p.googleKey === 'string' ? p.googleKey : '',
      };
    }
  } catch {
    // ignore
  }
  return { provider: 'none', groqKey: '', googleKey: '' };
}

export function saveOptionalByokVault(vault: OptionalByokVault): void {
  try {
    localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(vault));
  } catch {
    // ignore
  }
}

export function clearOptionalByokVault(): void {
  try {
    localStorage.removeItem(BYOK_STORAGE_KEY);
  } catch {
    // ignore
  }
}
