/**
 * studioAccountEngine.ts — Endlock Studio
 * 5-Digit Cross-Device Account ID (10000–99999), Cloud/Local Sync & Rewarded Ad-Token Economy
 *
 * Zero frontend env vars (`process.env` / `import.meta.env` never referenced).
 * Zero secrets stored in synced snapshots (only boolean `openRouterConnected`, never API keys).
 * Uses `/api/sync-account` (Neon PostgreSQL / Cloudflare KV / bounded preview store)
 * with instant `localStorage` fallback so Laptop ↔ Phone and offline preview both stay snappy.
 */

import type { AppBlueprintGraph } from './appArchitectBrain';
import type { ArchitectTurn } from './coArchitectEngine';
import type { StudioLangCode } from './i18nEngine';
import type { StudioViewMode } from './inBrowserCompiler';
import { getUnlockedBadgeIds, mergeSyncedBadges, type StudioBadgeId } from './studioBadgesEngine';

export const INITIAL_FREE_TOKENS = 10;
export const REWARDED_AD_TOKEN_BONUS = 3;
export const PHONE_BUILD_TOKEN_COST = 1;
export const LOW_TOKEN_PROMPT_THRESHOLD = 2;

export type PromptTokenCost = 1 | 2 | 3 | 4 | 5;

export function calculatePromptTokenCost(prompt: string): {
  cost: PromptTokenCost;
  reason: string;
} {
  const clean = String(prompt || '').trim().toLowerCase();
  if (!clean) return { cost: 1, reason: 'Quick edit' };

  const hasComplex3dOrMp =
    /\b(multiplayer|real[- ]?time|webrtc|swarm|coop|co-op|3d\s+physics|cannon|babylon|three\.?js|phaser|voxel|shader|open[- ]?world|full[- ]?stack\s+saas)\b/i.test(
      clean
    );
  const hasDbOrMultiPage =
    /\b(database|endlockdb|endlocksql|sql|postgres|pglite|crud|multi[- ]?page|auth|login|dashboard|admin\s+panel|inventory|crm|erp|invoice|zatca|stripe|checkout|analytics)\b/i.test(
      clean
    );
  const hasFullBuild =
    /\b(build|create|generate|make|design)\b.{0,24}\b(app|game|store|shop|website|site|platform|marketplace|portal|calculator|tracker|planner|booking|portfolio)\b/i.test(
      clean
    ) || /\b(landing\s+page|web\s+app|mobile\s+app|2d\s+game|3d\s+game|saas)\b/i.test(clean);
  const hasSectionOrFeature =
    /\b(add|section|component|chart|graph|table|modal|kanban|calendar|carousel|sidebar|navbar|footer|form|map|filter|search|dark\s+mode|rtl|animation|responsive|tabs|export|pdf|qr)\b/i.test(
      clean
    );
  const isTinyTweak =
    clean.length <= 42 &&
    /\b(color|colour|text|title|font|size|padding|margin|rename|typo|spacing|border|radius|background|button|label|copy|icon|change|fix)\b/i.test(
      clean
    );

  if (hasComplex3dOrMp) {
    return { cost: 5, reason: 'Complex full-stack / 3D / multiplayer' };
  }
  if (hasDbOrMultiPage && (clean.length > 48 || hasFullBuild)) {
    return { cost: 4, reason: 'Multi-page app with database / SQL' };
  }
  if (hasFullBuild) {
    return { cost: 3, reason: 'Full single-page app or game' };
  }
  if (isTinyTweak) {
    return { cost: 1, reason: 'Small UI / text / color tweak' };
  }
  if (hasSectionOrFeature || clean.length > 65) {
    return { cost: 2, reason: 'Section / feature addition' };
  }
  return { cost: 1, reason: 'Small UI / text / color tweak' };
}

const ACCOUNT_STORAGE_KEY = 'endlock_studio_account_v1';
const LOCAL_ACCOUNTS_MAP_KEY = 'endlock_studio_accounts_local_map_v1';
const GUEST_MODE_STORAGE_KEY = 'endlock_studio_guest_mode_v1';
const ACCOUNT_ID_REGEX = /^[1-9]\d{4}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type AccountSyncStorage = 'neon' | 'kv' | 'memory' | 'local';

export interface SavedStudioAppRecord {
  id: string;
  name: string;
  prompt: string;
  updatedAt: number;
  graph: AppBlueprintGraph;
}

export interface SyncedStudioSnapshot {
  lang: StudioLangCode;
  themeId: string;
  viewMode: StudioViewMode;
  activePrompt: string;
  hasBuiltPreview: boolean;
  graph: AppBlueprintGraph | null;
  feed: Array<Record<string, unknown>>;
  architectHistory: ArchitectTurn[];
  savedApps: SavedStudioAppRecord[];
  voiceMode?: string;
  composerMode?: 'instant' | 'architect';
  activeFilePath?: string;
  files?: Record<string, string>;
  tokensRemaining?: number;
  autonomousStage?: string | null;
  autonomousRunTitle?: string | null;
  autonomousQaSummary?: string | null;
  controlMode?: 'plan-together' | 'full-privilege' | null;
  activePlan?: Record<string, unknown> | null;
  handoffChecklist?: Array<Record<string, unknown>>;
  unlockedBadges?: StudioBadgeId[];
}

export interface StudioAccountProfile {
  accountId: string;
  email?: string;
  createdAt: number;
  updatedAt: number;
  lang: StudioLangCode;
  tokens: number;
  openRouterConnected: boolean;
  appCount: number;
  latestBuildName: string;
  lastSyncStorage: AccountSyncStorage;
}

interface LocalAccountMapEntry {
  profile: StudioAccountProfile;
  snapshot: SyncedStudioSnapshot;
}

export function isValidFiveDigitId(raw: string): boolean {
  return ACCOUNT_ID_REGEX.test(String(raw || '').trim());
}

export function normalizeFiveDigitInput(raw: string): string {
  return String(raw || '').replace(/\D/g, '').slice(0, 5);
}

export function generateFiveDigitId(): string {
  try {
    const stored = localStorage.getItem('endlock_user_id');
    if (stored && ACCOUNT_ID_REGEX.test(stored.trim())) {
      return stored.trim();
    }
  } catch {
    // ignore storage errors
  }
  return String(Math.floor(10000 + Math.random() * 90000));
}

export function loadLocalAccount(): StudioAccountProfile | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudioAccountProfile> | null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (!parsed.accountId || !isValidFiveDigitId(parsed.accountId)) return null;
    const rawLang = typeof parsed.lang === 'string' ? (parsed.lang as StudioLangCode) : 'en';
    const safeLang: StudioLangCode = LOCALE_LABELS[rawLang] ? rawLang : 'en';
    return {
      accountId: String(parsed.accountId).trim(),
      email: typeof parsed.email === 'string' && parsed.email.trim() ? parsed.email.trim().toLowerCase() : undefined,
      createdAt: Number(parsed.createdAt) || Date.now(),
      updatedAt: Number(parsed.updatedAt) || Date.now(),
      lang: safeLang,
      tokens: Math.max(0, Math.min(9999, Math.round(Number(parsed.tokens ?? INITIAL_FREE_TOKENS)))),
      openRouterConnected: Boolean(parsed.openRouterConnected),
      appCount: Math.max(0, Math.round(Number(parsed.appCount ?? 0))),
      latestBuildName: String(parsed.latestBuildName || ''),
      lastSyncStorage: (parsed.lastSyncStorage as AccountSyncStorage) || 'local',
    };
  } catch {
    return null;
  }
}

export function saveLocalAccount(profile: StudioAccountProfile): void {
  try {
    localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
  try {
    if (profile.accountId && isValidFiveDigitId(profile.accountId)) {
      localStorage.setItem('endlock_user_id', profile.accountId);
    }
  } catch {
    // ignore storage quota errors
  }
}

function readLocalAccountsMap(): Record<string, LocalAccountMapEntry> {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, LocalAccountMapEntry>)
      : {};
  } catch {
    return {};
  }
}

function writeLocalAccountsMapEntry(profile: StudioAccountProfile, snapshot: SyncedStudioSnapshot): void {
  try {
    const map = readLocalAccountsMap();
    map[profile.accountId] = { profile, snapshot };
    const keys = Object.keys(map);
    if (keys.length > 20) {
      keys
        .sort((a, b) => (map[a].profile.updatedAt || 0) - (map[b].profile.updatedAt || 0))
        .slice(0, keys.length - 20)
        .forEach((k) => {
          delete map[k];
        });
    }
    localStorage.setItem(LOCAL_ACCOUNTS_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function isValidEmail(raw: string): boolean {
  return EMAIL_REGEX.test(String(raw || '').trim().toLowerCase());
}

export function isGuestModeActive(): boolean {
  try {
    return localStorage.getItem(GUEST_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGuestModeActive(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(GUEST_MODE_STORAGE_KEY, '1');
    } else {
      localStorage.removeItem(GUEST_MODE_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getOrCreateAccountForEmail(email: string, lang: StudioLangCode): StudioAccountProfile {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const existing = loadLocalAccount();
  setGuestModeActive(false);
  if (existing && isValidFiveDigitId(existing.accountId)) {
    const updated: StudioAccountProfile = {
      ...existing,
      email: cleanEmail,
      lang,
      updatedAt: Date.now(),
    };
    saveLocalAccount(updated);
    return updated;
  }
  const now = Date.now();
  const created: StudioAccountProfile = {
    accountId: generateFiveDigitId(),
    email: cleanEmail,
    createdAt: now,
    updatedAt: now,
    lang,
    tokens: INITIAL_FREE_TOKENS,
    openRouterConnected: false,
    appCount: 0,
    latestBuildName: '',
    lastSyncStorage: 'local',
  };
  saveLocalAccount(created);
  return created;
}

export function getOrCreateAccountForOpenRouter(lang: StudioLangCode): StudioAccountProfile {
  const safeLang: StudioLangCode = LOCALE_LABELS[lang] ? lang : 'en';
  const existing = loadLocalAccount();
  setGuestModeActive(false);
  if (existing && isValidFiveDigitId(existing.accountId)) {
    const updated: StudioAccountProfile = {
      ...existing,
      lang: safeLang,
      openRouterConnected: true,
      updatedAt: Date.now(),
    };
    saveLocalAccount(updated);
    return updated;
  }
  const now = Date.now();
  const created: StudioAccountProfile = {
    accountId: generateFiveDigitId(),
    createdAt: now,
    updatedAt: now,
    lang: safeLang,
    tokens: INITIAL_FREE_TOKENS,
    openRouterConnected: true,
    appCount: 0,
    latestBuildName: '',
    lastSyncStorage: 'local',
  };
  saveLocalAccount(created);
  return created;
}

function trimSnapshotForSync(snapshot: SyncedStudioSnapshot): SyncedStudioSnapshot {
  return {
    lang: snapshot.lang,
    themeId: snapshot.themeId,
    viewMode: snapshot.viewMode,
    activePrompt: String(snapshot.activePrompt || '').slice(0, 1200),
    hasBuiltPreview: Boolean(snapshot.hasBuiltPreview),
    graph: snapshot.graph,
    feed: Array.isArray(snapshot.feed) ? snapshot.feed.slice(-24) : [],
    architectHistory: Array.isArray(snapshot.architectHistory)
      ? snapshot.architectHistory.slice(-20)
      : [],
    savedApps: Array.isArray(snapshot.savedApps) ? snapshot.savedApps.slice(0, 12) : [],
    unlockedBadges: getUnlockedBadgeIds(),
  };
}

export async function syncAccountToCloud(
  account: StudioAccountProfile,
  snapshot: SyncedStudioSnapshot
): Promise<{ ok: boolean; storage: AccountSyncStorage; updatedAt: number }> {
  const compactSnapshot = trimSnapshotForSync(snapshot);
  const now = Date.now();
  const localProfile: StudioAccountProfile = {
    ...account,
    updatedAt: now,
    appCount: compactSnapshot.savedApps.length,
    latestBuildName:
      compactSnapshot.savedApps[0]?.name ||
      compactSnapshot.graph?.brandEn ||
      account.latestBuildName ||
      '',
  };
  saveLocalAccount(localProfile);
  writeLocalAccountsMapEntry(localProfile, compactSnapshot);

  try {
    const res = await fetch('/api/sync-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'upsert',
        accountId: localProfile.accountId,
        lang: localProfile.lang,
        tokens: localProfile.tokens,
        openRouterConnected: localProfile.openRouterConnected,
        appCount: localProfile.appCount,
        latestBuildName: localProfile.latestBuildName,
        snapshot: compactSnapshot,
      }),
    });
    if (!res.ok) {
      return { ok: false, storage: 'local', updatedAt: now };
    }
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      storage?: AccountSyncStorage;
      updatedAt?: number;
    };
    const storage: AccountSyncStorage =
      data.storage === 'neon' || data.storage === 'kv' || data.storage === 'memory'
        ? data.storage
        : 'local';
    const nextProfile: StudioAccountProfile = {
      ...localProfile,
      updatedAt: Number(data.updatedAt) || now,
      lastSyncStorage: storage,
    };
    saveLocalAccount(nextProfile);
    writeLocalAccountsMapEntry(nextProfile, compactSnapshot);
    return { ok: Boolean(data.ok), storage, updatedAt: nextProfile.updatedAt };
  } catch {
    return { ok: false, storage: 'local', updatedAt: now };
  }
}

export async function restoreAccountFromCloud(accountId: string): Promise<{
  found: boolean;
  account: StudioAccountProfile | null;
  snapshot: SyncedStudioSnapshot | null;
  storage: AccountSyncStorage;
  error: string | null;
}> {
  const cleanId = normalizeFiveDigitInput(accountId);
  if (!isValidFiveDigitId(cleanId)) {
    return {
      found: false,
      account: null,
      snapshot: null,
      storage: 'local',
      error: 'Please enter a valid 5-digit ID (10000–99999).',
    };
  }

  try {
    const res = await fetch('/api/sync-account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'restore', accountId: cleanId }),
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as {
        found?: boolean;
        storage?: AccountSyncStorage;
        record?: {
          accountId: string;
          updatedAt: number;
          lang: string;
          tokens: number;
          openRouterConnected: boolean;
          appCount: number;
          latestBuildName: string;
          snapshot: Partial<SyncedStudioSnapshot>;
        };
      };
      if (data.found && data.record) {
        const storage: AccountSyncStorage =
          data.storage === 'neon' || data.storage === 'kv' || data.storage === 'memory'
            ? data.storage
            : 'local';
        const snap = data.record.snapshot || {};
        const savedApps = Array.isArray(snap.savedApps) ? snap.savedApps : [];
        const profile: StudioAccountProfile = {
          accountId: cleanId,
          createdAt: data.record.updatedAt || Date.now(),
          updatedAt: data.record.updatedAt || Date.now(),
          lang: (data.record.lang as StudioLangCode) || (snap.lang as StudioLangCode) || 'en',
          tokens: Math.max(0, Math.round(Number(data.record.tokens ?? INITIAL_FREE_TOKENS))),
          openRouterConnected: Boolean(data.record.openRouterConnected),
          appCount: Math.max(savedApps.length, Number(data.record.appCount ?? 0)),
          latestBuildName: String(data.record.latestBuildName || savedApps[0]?.name || ''),
          lastSyncStorage: storage,
        };
        const fullSnapshot: SyncedStudioSnapshot = {
          lang: profile.lang,
          themeId: typeof snap.themeId === 'string' ? snap.themeId : 'endlock-light',
          viewMode: snap.viewMode === 'owner' ? 'owner' : 'customer',
          activePrompt: typeof snap.activePrompt === 'string' ? snap.activePrompt : '',
          hasBuiltPreview: Boolean(snap.hasBuiltPreview),
          graph: (snap.graph as AppBlueprintGraph | null) || null,
          feed: Array.isArray(snap.feed) ? (snap.feed as Array<Record<string, unknown>>) : [],
          architectHistory: Array.isArray(snap.architectHistory)
            ? (snap.architectHistory as ArchitectTurn[])
            : [],
          savedApps: savedApps as SavedStudioAppRecord[],
          unlockedBadges: Object.keys(mergeSyncedBadges(snap.unlockedBadges)) as StudioBadgeId[],
        };
        saveLocalAccount(profile);
        writeLocalAccountsMapEntry(profile, fullSnapshot);
        return { found: true, account: profile, snapshot: fullSnapshot, storage, error: null };
      }
    }
  } catch {
    // fallback to local map below
  }

  const localMap = readLocalAccountsMap();
  const localEntry = localMap[cleanId];
  if (localEntry) {
    const profile: StudioAccountProfile = {
      ...localEntry.profile,
      lastSyncStorage: 'local',
    };
    saveLocalAccount(profile);
    return {
      found: true,
      account: profile,
      snapshot: localEntry.snapshot,
      storage: 'local',
      error: null,
    };
  }

  return {
    found: false,
    account: null,
    snapshot: null,
    storage: 'local',
    error: `ID #${cleanId} was not found yet. Connect OpenRouter on your first device to create and sync your ID.`,
  };
}

export interface AccountLocaleLabels {
  welcomeStep1Title: string;
  welcomeStep1Subtitle: string;
  continueBtn: string;
  backBtn: string;
  welcomeStep2Title: string;
  welcomeStep2Subtitle: string;
  connectTabLabel: string;
  restoreTabLabel: string;
  continueWithOpenRouter: string;
  openSignInTab: string;
  requiredNote: string;
  enterIdPrompt: string;
  restoreAccountBtn: string;
  restoringLabel: string;
  yourIdLabel: string;
  copyIdBtn: string;
  copiedLabel: string;
  crossDeviceNote: string;
  tokensLabel: string;
  watchAdTitle: string;
  watchAdBtn: string;
  watchAdCountdownNote: string;
  claimTokensBtn: string;
  collabAdTitle: string;
  collabAdBtn: string;
  completeAdCheckBtn: string;
  allPlayersReady: string;
  waitingPlayersAds: string;
  switchIdBtn: string;
  savedAppsLabel: string;
  latestBuildLabel: string;
  syncedFromPrefix: string;
  lowTokensToast: string;
}

const LOCALE_LABELS: Record<StudioLangCode, AccountLocaleLabels> = {
  en: {
    welcomeStep1Title: 'Welcome to Endlock Studio',
    welcomeStep1Subtitle: 'Choose your language to begin. Layout direction and Endlock AI voice sync instantly.',
    continueBtn: 'Continue',
    backBtn: 'Back',
    welcomeStep2Title: 'Connect Your Account',
    welcomeStep2Subtitle: 'Sign in with OpenRouter to unlock free cloud AI builds, or restore your existing 5-digit ID.',
    connectTabLabel: 'New Account',
    restoreTabLabel: 'I Have an ID',
    continueWithOpenRouter: 'Continue with OpenRouter (Free)',
    openSignInTab: 'Open Sign-In Tab',
    requiredNote: 'Required for new accounts. You will receive a unique 5-digit ID automatically for Laptop ↔ Phone sync.',
    enterIdPrompt: 'Enter your 5-digit Account ID (10000–99999)',
    restoreAccountBtn: 'Restore Workspace',
    restoringLabel: 'Syncing...',
    yourIdLabel: 'Your ID',
    copyIdBtn: 'Copy ID',
    copiedLabel: 'Copied',
    crossDeviceNote: 'Enter this 5-digit ID on your phone or any device to load all your projects, history, and tokens.',
    tokensLabel: 'Tokens',
    watchAdTitle: 'Watch Short Ad (+5 Free Build Tokens)',
    watchAdBtn: 'Watch Short Ad (+5 Tokens)',
    watchAdCountdownNote: 'Sponsored preview completing in',
    claimTokensBtn: 'Claim +5 Free Build Tokens',
    collabAdTitle: 'Multiplayer Ad Check (1 per Player)',
    collabAdBtn: 'Complete My Ad Check',
    completeAdCheckBtn: 'Finish Ad Check & Unlock Room',
    allPlayersReady: 'All players verified — collaborative building is unlocked!',
    waitingPlayersAds: 'Each friend in the room must complete 1 quick ad check before building starts.',
    switchIdBtn: 'Load another 5-digit ID',
    savedAppsLabel: 'Saved apps',
    latestBuildLabel: 'Latest build',
    syncedFromPrefix: 'Synced from ID',
    lowTokensToast: 'Running low on Phone build tokens. Watch a short ad for +5 free tokens.',
  },
  ar: {
    welcomeStep1Title: 'مرحباً بك في Endlock Studio',
    welcomeStep1Subtitle: 'اختر لغتك للبدء. سيتم ضبط الاتجاه وصوت Endlock AI فوراً.',
    continueBtn: 'متابعة',
    backBtn: 'رجوع',
    welcomeStep2Title: 'اربط حسابك للمتابعة',
    welcomeStep2Subtitle: 'سجّل عبر OpenRouter مجاناً لبدء البناء بالذكاء الاصطناعي، أو استعد حسابك برقمك المكون من 5 أرقام.',
    connectTabLabel: 'حساب جديد',
    restoreTabLabel: 'لديّ رقم حساب',
    continueWithOpenRouter: 'المتابعة عبر OpenRouter (مجاني)',
    openSignInTab: 'فتح صفحة الدخول في تبويب جديد',
    requiredNote: 'مطلوب للحسابات الجديدة. ستحصل تلقائياً على رقم حساب من 5 أرقام لمزامنة اللابتوب والجوال.',
    enterIdPrompt: 'أدخل رقم حسابك المكون من 5 أرقام (10000–99999)',
    restoreAccountBtn: 'استعادة المشاريع والحساب',
    restoringLabel: 'جارٍ المزامنة...',
    yourIdLabel: 'رقمك',
    copyIdBtn: 'نسخ الرقم',
    copiedLabel: 'تم النسخ',
    crossDeviceNote: 'أدخل هذا الرقم المكون من 5 أرقام على جوالك أو أي جهاز لتحميل جميع مشاريعك وسجلك ورصيدك.',
    tokensLabel: 'رصيد',
    watchAdTitle: 'شاهد إعلاناً قصيراً (+5 توكنز بناء مجانية)',
    watchAdBtn: 'شاهد إعلاناً قصيراً (+5 توكنز)',
    watchAdCountdownNote: 'ينتهي العرض الإعلاني خلال',
    claimTokensBtn: 'استلام +5 توكنز بناء مجانية',
    collabAdTitle: 'تحقق إعلان الغرفة (إعلان واحد لكل لاعب)',
    collabAdBtn: 'إكمال التحقق الإعلاني',
    completeAdCheckBtn: 'إنهاء التحقق وفتح الغرفة',
    allPlayersReady: 'جميع اللاعبين جاهزون — البناء التعاوني مفتوح الآن!',
    waitingPlayersAds: 'يجب على كل صديق في الغرفة إكمال إعلان واحد قصير قبل بدء البناء.',
    switchIdBtn: 'تحميل رقم حساب آخر',
    savedAppsLabel: 'التطبيقات المحفوظة',
    latestBuildLabel: 'آخر بناء',
    syncedFromPrefix: 'تمت المزامنة من الحساب',
    lowTokensToast: 'رصيد بناء الجوال منخفض. شاهد إعلاناً قصيراً للحصول على +5 توكنز مجانية.',
  },
  fr: {
    welcomeStep1Title: 'Bienvenue dans Endlock Studio',
    welcomeStep1Subtitle: 'Choisissez votre langue pour commencer. La direction et la voix Endlock AI se synchronisent immédiatement.',
    continueBtn: 'Continuer',
    backBtn: 'Retour',
    welcomeStep2Title: 'Connectez votre compte',
    welcomeStep2Subtitle: 'Connectez-vous avec OpenRouter ou restaurez votre ID à 5 chiffres.',
    connectTabLabel: 'Nouveau compte',
    restoreTabLabel: 'J’ai un ID',
    continueWithOpenRouter: 'Continuer avec OpenRouter (Gratuit)',
    openSignInTab: 'Ouvrir dans un onglet',
    requiredNote: 'Requis pour les nouveaux comptes. Un ID à 5 chiffres est créé automatiquement pour la synchro Ordinateur ↔ Téléphone.',
    enterIdPrompt: 'Entrez votre ID à 5 chiffres (10000–99999)',
    restoreAccountBtn: 'Restaurer l’espace',
    restoringLabel: 'Synchronisation...',
    yourIdLabel: 'Votre ID',
    copyIdBtn: 'Copier l’ID',
    copiedLabel: 'Copié',
    crossDeviceNote: 'Entrez cet ID à 5 chiffres sur votre téléphone ou tout appareil pour charger vos projets, historique et jetons.',
    tokensLabel: 'Jetons',
    watchAdTitle: 'Regarder une courte pub (+5 jetons gratuits)',
    watchAdBtn: 'Courte pub (+5 jetons)',
    watchAdCountdownNote: 'Fin de l’aperçu dans',
    claimTokensBtn: 'Réclamer +5 jetons gratuits',
    collabAdTitle: 'Vérification pub multijoueur (1 par joueur)',
    collabAdBtn: 'Valider ma pub',
    completeAdCheckBtn: 'Valider et débloquer la salle',
    allPlayersReady: 'Tous les joueurs sont vérifiés — le build collaboratif est débloqué !',
    waitingPlayersAds: 'Chaque ami doit compléter 1 courte vérification pub avant de construire.',
    switchIdBtn: 'Charger un autre ID',
    savedAppsLabel: 'Apps sauvegardées',
    latestBuildLabel: 'Dernier build',
    syncedFromPrefix: 'Synchronisé depuis l’ID',
    lowTokensToast: 'Jetons mobiles faibles. Regardez une courte pub pour +5 jetons.',
  },
  es: {
    welcomeStep1Title: 'Bienvenido a Endlock Studio',
    welcomeStep1Subtitle: 'Elige tu idioma para empezar. La dirección y la voz de Endlock AI se sincronizan al instante.',
    continueBtn: 'Continuar',
    backBtn: 'Atrás',
    welcomeStep2Title: 'Conecta tu cuenta',
    welcomeStep2Subtitle: 'Inicia sesión con OpenRouter o restaura tu ID de 5 dígitos.',
    connectTabLabel: 'Cuenta nueva',
    restoreTabLabel: 'Tengo un ID',
    continueWithOpenRouter: 'Continuar con OpenRouter (Gratis)',
    openSignInTab: 'Abrir en nueva pestaña',
    requiredNote: 'Obligatorio para cuentas nuevas. Recibirás un ID de 5 dígitos automático para sincronizar PC y móvil.',
    enterIdPrompt: 'Ingresa tu ID de 5 dígitos (10000–99999)',
    restoreAccountBtn: 'Restaurar espacio',
    restoringLabel: 'Sincronizando...',
    yourIdLabel: 'Tu ID',
    copyIdBtn: 'Copiar ID',
    copiedLabel: 'Copiado',
    crossDeviceNote: 'Ingresa este ID de 5 dígitos en tu móvil o cualquier dispositivo para cargar todos tus proyectos, historial y tokens.',
    tokensLabel: 'Tokens',
    watchAdTitle: 'Ver anuncio corto (+5 tokens gratis)',
    watchAdBtn: 'Ver anuncio (+5 tokens)',
    watchAdCountdownNote: 'Finaliza en',
    claimTokensBtn: 'Reclamar +5 tokens gratis',
    collabAdTitle: 'Verificación de anuncio en sala (1 por jugador)',
    collabAdBtn: 'Completar mi anuncio',
    completeAdCheckBtn: 'Completar y desbloquear sala',
    allPlayersReady: 'Todos verificados — ¡la sala colaborativa está lista!',
    waitingPlayersAds: 'Cada amigo en la sala debe completar 1 anuncio antes de construir.',
    switchIdBtn: 'Cargar otro ID',
    savedAppsLabel: 'Apps guardadas',
    latestBuildLabel: 'Última app',
    syncedFromPrefix: 'Sincronizado desde ID',
    lowTokensToast: 'Pocos tokens móviles. Mira un anuncio corto para +5 tokens gratis.',
  },
  de: {
    welcomeStep1Title: 'Willkommen in Endlock Studio',
    welcomeStep1Subtitle: 'Wähle deine Sprache. Layout und Endlock AI-Stimme werden sofort synchronisiert.',
    continueBtn: 'Weiter',
    backBtn: 'Zurück',
    welcomeStep2Title: 'Konto verbinden',
    welcomeStep2Subtitle: 'Mit OpenRouter verbinden oder bestehende 5-stellige ID wiederherstellen.',
    connectTabLabel: 'Neues Konto',
    restoreTabLabel: 'Ich habe eine ID',
    continueWithOpenRouter: 'Mit OpenRouter fortfahren (Gratis)',
    openSignInTab: 'In neuem Tab öffnen',
    requiredNote: 'Erforderlich für neue Konten. Du erhältst automatisch eine 5-stellige ID für Laptop ↔ Handy Sync.',
    enterIdPrompt: '5-stellige Konto-ID eingeben (10000–99999)',
    restoreAccountBtn: 'Workspace laden',
    restoringLabel: 'Synchronisiere...',
    yourIdLabel: 'Deine ID',
    copyIdBtn: 'ID kopieren',
    copiedLabel: 'Kopiert',
    crossDeviceNote: 'Gib diese 5-stellige ID auf deinem Handy oder einem anderen Gerät ein, um alle Projekte, den Verlauf und Tokens zu laden.',
    tokensLabel: 'Tokens',
    watchAdTitle: 'Kurze Werbung ansehen (+5 Gratis-Tokens)',
    watchAdBtn: 'Werbung ansehen (+5 Tokens)',
    watchAdCountdownNote: 'Vorschau endet in',
    claimTokensBtn: '+5 Build-Tokens abholen',
    collabAdTitle: 'Multiplayer-Werbecheck (1 pro Spieler)',
    collabAdBtn: 'Meinen Check starten',
    completeAdCheckBtn: 'Check abschließen & Raum öffnen',
    allPlayersReady: 'Alle Spieler bereit — gemeinsames Bauen freigeschaltet!',
    waitingPlayersAds: 'Jeder Spieler im Raum muss 1 kurzen Werbecheck abschließen.',
    switchIdBtn: 'Andere ID laden',
    savedAppsLabel: 'Gespeicherte Apps',
    latestBuildLabel: 'Letzter Build',
    syncedFromPrefix: 'Synchronisiert von ID',
    lowTokensToast: 'Wenige Handy-Tokens übrig. Kurze Werbung bringt +5 Tokens.',
  },
  tr: {
    welcomeStep1Title: 'Endlock Studio’ya Hoş Geldiniz',
    welcomeStep1Subtitle: 'Başlamak için dilinizi seçin. Yön ve Endlock AI sesi anında güncellenir.',
    continueBtn: 'Devam Et',
    backBtn: 'Geri',
    welcomeStep2Title: 'Hesabınızı Bağlayın',
    welcomeStep2Subtitle: 'OpenRouter ile ücretsiz bağlanın veya mevcut 5 haneli ID’nizi yükleyin.',
    connectTabLabel: 'Yeni Hesap',
    restoreTabLabel: 'ID’m Var',
    continueWithOpenRouter: 'OpenRouter ile Devam Et (Ücretsiz)',
    openSignInTab: 'Yeni Sekmede Aç',
    requiredNote: 'Yeni hesaplar için gereklidir. Bilgisayar ↔ Telefon senkronizasyonu için otomatik 5 haneli ID atanır.',
    enterIdPrompt: '5 haneli hesap ID’nizi girin (10000–99999)',
    restoreAccountBtn: 'Çalışma Alanını Yükle',
    restoringLabel: 'Eşitleniyor...',
    yourIdLabel: 'ID’niz',
    copyIdBtn: 'ID Kopyala',
    copiedLabel: 'Kopyalandı',
    crossDeviceNote: 'Tüm projelerinizi, geçmişinizi ve jetonlarınızı yüklemek için bu 5 haneli ID’yi telefonunuzda veya başka bir cihazda girin.',
    tokensLabel: 'Jeton',
    watchAdTitle: 'Kısa Reklam İzle (+5 Ücretsiz Jeton)',
    watchAdBtn: 'Reklam İzle (+5 Jeton)',
    watchAdCountdownNote: 'Kalan süre:',
    claimTokensBtn: '+5 Ücretsiz Jetonu Al',
    collabAdTitle: 'Oda Reklam Kontrolü (Oyuncu başına 1)',
    collabAdBtn: 'Reklam Kontrolümü Yap',
    completeAdCheckBtn: 'Kontrolü Tamamla ve Kilidi Aç',
    allPlayersReady: 'Tüm oyuncular hazır — ortak inşa açıldı!',
    waitingPlayersAds: 'İnşa başlamadan önce odadaki her arkadaş 1 reklam kontrolünü tamamlamalıdır.',
    switchIdBtn: 'Başka ID yükle',
    savedAppsLabel: 'Kayıtlı uygulamalar',
    latestBuildLabel: 'Son derleme',
    syncedFromPrefix: 'Eşitlenen ID',
    lowTokensToast: 'Telefon jetonları azaldı. +5 jeton için kısa reklam izleyin.',
  },
  ur: {
    welcomeStep1Title: 'Endlock Studio میں خوش آمدید',
    welcomeStep1Subtitle: 'شروع کرنے کے لیے اپنی زبان منتخب کریں۔ سمت اور Endlock AI آواز فوراً مطابقت پذیر ہو جائیں گی۔',
    continueBtn: 'جاری رکھیں',
    backBtn: 'واپس',
    welcomeStep2Title: 'اپنا اکاؤنٹ منسلک کریں',
    welcomeStep2Subtitle: 'OpenRouter کے ساتھ مفت سائن ان کریں یا اپنی 5 ہندسوں والی ID بحال کریں۔',
    connectTabLabel: 'نیا اکاؤنٹ',
    restoreTabLabel: 'میرے پاس ID ہے',
    continueWithOpenRouter: 'OpenRouter کے ساتھ جاری رکھیں (مفت)',
    openSignInTab: 'نئے ٹیب میں کھولیں',
    requiredNote: 'نئے اکاؤنٹس کے لیے ضروری ہے۔ لیپ ٹاپ ↔ فون سنک کے لیے خودکار 5 ہندسوں والی ID ملے گی۔',
    enterIdPrompt: 'اپنی 5 ہندسوں والی ID درج کریں (10000–99999)',
    restoreAccountBtn: 'ورک اسپیس بحال کریں',
    restoringLabel: 'مطابقت پذیر ہو رہا ہے...',
    yourIdLabel: 'آپ کی ID',
    copyIdBtn: 'ID کاپی کریں',
    copiedLabel: 'کاپی ہوگیا',
    crossDeviceNote: 'اپنے تمام پروجیکٹس، ہسٹری اور ٹوکنز لوڈ کرنے کے لیے یہ 5 ہندسوں والی ID اپنے فون یا کسی بھی ڈیوائس پر درج کریں۔',
    tokensLabel: 'ٹوکنز',
    watchAdTitle: 'مختصر اشتہار دیکھیں (+5 مفت ٹوکنز)',
    watchAdBtn: 'اشتہار دیکھیں (+5 ٹوکنز)',
    watchAdCountdownNote: 'باقی وقت:',
    claimTokensBtn: '+5 مفت ٹوکنز حاصل کریں',
    collabAdTitle: 'ملٹی پلیئر اشتہار چیک (فی کھلاڑی 1)',
    collabAdBtn: 'میرا اشتہار چیک مکمل کریں',
    completeAdCheckBtn: 'چیک مکمل کریں اور کمرہ کھولیں',
    allPlayersReady: 'تمام کھلاڑی تصدیق شدہ ہیں — مشترکہ تعمیر کھل گئی ہے!',
    waitingPlayersAds: 'تعمیر شروع کرنے سے پہلے کمرے میں موجود ہر دوست کو 1 اشتہار چیک مکمل کرنا ہوگا۔',
    switchIdBtn: 'دوسری ID لوڈ کریں',
    savedAppsLabel: 'محفوظ ایپس',
    latestBuildLabel: 'تازہ ترین بلڈ',
    syncedFromPrefix: 'ID سے سنک کیا گیا',
    lowTokensToast: 'فون بلڈ ٹوکنز کم ہیں۔ +5 مفت ٹوکنز کے لیے مختصر اشتہار دیکھیں۔',
  },
  ru: {
    welcomeStep1Title: 'Добро пожаловать в Endlock Studio',
    welcomeStep1Subtitle: 'Выберите язык. Направление интерфейса и голос Endlock AI применятся сразу.',
    continueBtn: 'Продолжить',
    backBtn: 'Назад',
    welcomeStep2Title: 'Подключите аккаунт',
    welcomeStep2Subtitle: 'Войдите через OpenRouter бесплатно или восстановите свой 5-значный ID.',
    connectTabLabel: 'Новый аккаунт',
    restoreTabLabel: 'У меня есть ID',
    continueWithOpenRouter: 'Продолжить с OpenRouter (Бесплатно)',
    openSignInTab: 'Открыть в новой вкладке',
    requiredNote: 'Нужно для новых аккаунтов. Вы автоматически получите 5-значный ID для синхронизации ПК ↔ Телефон.',
    enterIdPrompt: 'Введите 5-значный ID (10000–99999)',
    restoreAccountBtn: 'Восстановить проекты',
    restoringLabel: 'Синхронизация...',
    yourIdLabel: 'Ваш ID',
    copyIdBtn: 'Копировать ID',
    copiedLabel: 'Скопировано',
    crossDeviceNote: 'Введите этот 5-значный ID на телефоне или другом устройстве, чтобы загрузить проекты, историю и токены.',
    tokensLabel: 'Токены',
    watchAdTitle: 'Короткая реклама (+5 бесплатных токенов)',
    watchAdBtn: 'Смотреть рекламу (+5)',
    watchAdCountdownNote: 'Завершится через',
    claimTokensBtn: 'Забрать +5 токенов',
    collabAdTitle: 'Рекламная проверка комнаты (1 на игрока)',
    collabAdBtn: 'Пройти мою проверку',
    completeAdCheckBtn: 'Завершить и открыть комнату',
    allPlayersReady: 'Все игроки готовы — совместная сборка разблокирована!',
    waitingPlayersAds: 'Каждый участник должен пройти 1 короткую проверку перед началом сборки.',
    switchIdBtn: 'Загрузить другой ID',
    savedAppsLabel: 'Сохранённые приложения',
    latestBuildLabel: 'Последняя сборка',
    syncedFromPrefix: 'Синхронизировано с ID',
    lowTokensToast: 'Мало токенов для телефона. Посмотрите рекламу и получите +5.',
  },
  zh: {
    welcomeStep1Title: '欢迎使用 Endlock Studio',
    welcomeStep1Subtitle: '选择您的语言开始使用。界面方向与 Endlock AI 语音会立即同步。',
    continueBtn: '继续',
    backBtn: '返回',
    welcomeStep2Title: '连接您的账户',
    welcomeStep2Subtitle: '通过 OpenRouter 免费登录，或输入已有的 5 位数字 ID 恢复工作区。',
    connectTabLabel: '新账户',
    restoreTabLabel: '我已有 ID',
    continueWithOpenRouter: '使用 OpenRouter 继续（免费）',
    openSignInTab: '在新标签页打开登录',
    requiredNote: '新账户必需步骤。系统会自动分配一个 5 位数字 ID 用于电脑 ↔ 手机同步。',
    enterIdPrompt: '输入您的 5 位数字 ID (10000–99999)',
    restoreAccountBtn: '恢复工作区',
    restoringLabel: '正在同步...',
    yourIdLabel: '您的 ID',
    copyIdBtn: '复制 ID',
    copiedLabel: '已复制',
    crossDeviceNote: '在手机或任何设备上输入此 5 位数字 ID，即可加载您的所有项目、历史记录和令牌。',
    tokensLabel: '令牌',
    watchAdTitle: '观看短广告（+5 免费构建令牌）',
    watchAdBtn: '观看广告（+5 令牌）',
    watchAdCountdownNote: '广告将在以下时间结束：',
    claimTokensBtn: '领取 +5 免费构建令牌',
    collabAdTitle: '多人房间广告验证（每位玩家 1 次）',
    collabAdBtn: '完成我的广告验证',
    completeAdCheckBtn: '完成验证并解锁房间',
    allPlayersReady: '所有玩家已验证 — 协作构建已解锁！',
    waitingPlayersAds: '房间内每位好友都需先完成 1 次广告验证才能开始构建。',
    switchIdBtn: '加载其他 ID',
    savedAppsLabel: '已保存应用',
    latestBuildLabel: '最新构建',
    syncedFromPrefix: '已从 ID 同步',
    lowTokensToast: '手机构建令牌不足，观看短广告可免费获得 +5 令牌。',
  },
  ja: {
    welcomeStep1Title: 'Endlock Studio へようこそ',
    welcomeStep1Subtitle: '言語を選択してください。表示方向と Endlock AI の音声がすぐに同期されます。',
    continueBtn: '次へ',
    backBtn: '戻る',
    welcomeStep2Title: 'アカウントを接続',
    welcomeStep2Subtitle: 'OpenRouter で無料接続するか、既存の5桁 ID を入力して復元してください。',
    connectTabLabel: '新規アカウント',
    restoreTabLabel: 'ID をお持ちの方',
    continueWithOpenRouter: 'OpenRouter で続行（無料）',
    openSignInTab: '新しいタブで開く',
    requiredNote: '新規アカウントに必要です。PC ↔ スマホ同期用の5桁 ID が自動で発行されます。',
    enterIdPrompt: '5桁のアカウント ID を入力 (10000–99999)',
    restoreAccountBtn: 'ワークスペースを復元',
    restoringLabel: '同期中...',
    yourIdLabel: 'あなたの ID',
    copyIdBtn: 'ID をコピー',
    copiedLabel: 'コピー完了',
    crossDeviceNote: 'スマホや他の端末でこの5桁 ID を入力すると、すべてのプロジェクト・履歴・トークンを読み込めます。',
    tokensLabel: 'トークン',
    watchAdTitle: '短い広告を見る（+5 無料ビルドトークン）',
    watchAdBtn: '広告を見る（+5）',
    watchAdCountdownNote: '残り時間:',
    claimTokensBtn: '+5 トークンを受け取る',
    collabAdTitle: 'マルチプレイ広告確認（1人1回）',
    collabAdBtn: '広告確認を完了する',
    completeAdCheckBtn: '確認完了してルーム解放',
    allPlayersReady: '全員の確認が完了しました — 共同ビルドを開始できます！',
    waitingPlayersAds: 'ビルド開始前に参加メンバー全員が1回の広告確認を完了する必要があります。',
    switchIdBtn: '別の ID を読み込む',
    savedAppsLabel: '保存済みアプリ',
    latestBuildLabel: '最新ビルド',
    syncedFromPrefix: 'ID から同期完了',
    lowTokensToast: 'スマホ用トークンが残りわずかです。短い広告で +5 トークン獲得できます。',
  },
  hi: {
    welcomeStep1Title: 'Endlock Studio में आपका स्वागत है',
    welcomeStep1Subtitle: 'शुरू करने के लिए अपनी भाषा चुनें। दिशा और Endlock AI की आवाज़ तुरंत सिंक हो जाएगी।',
    continueBtn: 'आगे बढ़ें',
    backBtn: 'पीछे',
    welcomeStep2Title: 'अपना खाता जोड़ें',
    welcomeStep2Subtitle: 'OpenRouter से मुफ्त लॉग इन करें या अपनी मौजूदा 5-अंकों की ID से प्रोजेक्ट्स लोड करें।',
    connectTabLabel: 'नया खाता',
    restoreTabLabel: 'मेरे पास ID है',
    continueWithOpenRouter: 'OpenRouter के साथ जारी रखें (मुफ्त)',
    openSignInTab: 'नए टैब में खोलें',
    requiredNote: 'नए खातों के लिए आवश्यक। लैपटॉप ↔ फ़ोन सिंक के लिए आपको तुरंत 5-अंकों की ID मिलेगी।',
    enterIdPrompt: 'अपनी 5-अंकों की ID दर्ज करें (10000–99999)',
    restoreAccountBtn: 'वर्कस्पेस लोड करें',
    restoringLabel: 'सिंक हो रहा है...',
    yourIdLabel: 'आपकी ID',
    copyIdBtn: 'ID कॉपी करें',
    copiedLabel: 'कॉपी हो गया',
    crossDeviceNote: 'अपने सभी प्रोजेक्ट्स, हिस्ट्री और टोकन लोड करने के लिए अपने फ़ोन या किसी भी डिवाइस पर यह 5-अंकों की ID दर्ज करें।',
    tokensLabel: 'टोकन',
    watchAdTitle: 'छोटा विज्ञापन देखें (+5 मुफ्त बिल्ड टोकन)',
    watchAdBtn: 'विज्ञापन देखें (+5 टोकन)',
    watchAdCountdownNote: 'शेष समय:',
    claimTokensBtn: '+5 मुफ्त टोकन लें',
    collabAdTitle: 'मल्टीप्लेयर विज्ञापन जांच (प्रति खिलाड़ी 1)',
    collabAdBtn: 'मेरी विज्ञापन जांच पूरी करें',
    completeAdCheckBtn: 'जांच पूरी करें और रूम खोलें',
    allPlayersReady: 'सभी खिलाड़ी तैयार हैं — साझा बिल्डिंग शुरू हो गई है!',
    waitingPlayersAds: 'बिल्डिंग शुरू होने से पहले रूम के हर दोस्त को 1 विज्ञापन जांच पूरी करनी होगी।',
    switchIdBtn: 'दूसरी ID लोड करें',
    savedAppsLabel: 'सहेजे गए ऐप्स',
    latestBuildLabel: 'नवीनतम बिल्ड',
    syncedFromPrefix: 'ID से सिंक हुआ',
    lowTokensToast: 'फ़ोन बिल्ड टोकन कम हैं। +5 मुफ्त टोकन के लिए छोटा विज्ञापन देखें।',
  },
  ko: {
    welcomeStep1Title: 'Endlock Studio에 오신 것을 환영합니다',
    welcomeStep1Subtitle: '시작할 언어를 선택하세요. 레이아웃 방향과 Endlock AI 음성이 즉시 동기화됩니다.',
    continueBtn: '계속',
    backBtn: '뒤로',
    welcomeStep2Title: '계정 연결 (선택 사항)',
    welcomeStep2Subtitle: '이메일 또는 OpenRouter를 연결해 5자리 동기화 ID를 받거나, 게스트 모드로 바로 시작하세요.',
    connectTabLabel: '새 계정',
    restoreTabLabel: 'ID가 있습니다',
    continueWithOpenRouter: 'OpenRouter로 계속 (무료)',
    openSignInTab: '새 탭에서 로그인 열기',
    requiredNote: '연결 시 노트북 ↔ 휴대폰 동기화용 고유 5자리 ID가 자동 발급됩니다.',
    enterIdPrompt: '5자리 계정 ID 입력 (10000–99999)',
    restoreAccountBtn: '워크스페이스 복원',
    restoringLabel: '동기화 중...',
    yourIdLabel: '내 ID',
    copyIdBtn: 'ID 복사',
    copiedLabel: '복사됨',
    crossDeviceNote: '이 5자리 ID를 휴대폰이나 다른 기기에 입력하면 프로젝트, 기록, 토큰이 모두 동기화됩니다.',
    tokensLabel: '토큰',
    watchAdTitle: '짧은 광고 보기 (+5 무료 빌드 토큰)',
    watchAdBtn: '광고 보기 (+5 토큰)',
    watchAdCountdownNote: '남은 시간:',
    claimTokensBtn: '+5 무료 토큰 받기',
    collabAdTitle: '멀티플레이어 광고 확인 (1인 1회)',
    collabAdBtn: '내 광고 확인 완료',
    completeAdCheckBtn: '확인 완료 및 방 잠금 해제',
    allPlayersReady: '모든 플레이어 확인 완료 — 공동 빌드가 열렸습니다!',
    waitingPlayersAds: '빌드 시작 전 방의 모든 참가자가 광고 확인을 1회 완료해야 합니다.',
    switchIdBtn: '다른 5자리 ID 불러오기',
    savedAppsLabel: '저장된 앱',
    latestBuildLabel: '최근 빌드',
    syncedFromPrefix: 'ID에서 동기화됨',
    lowTokensToast: '모바일 빌드 토큰이 부족합니다. 짧은 광고로 +5 무료 토큰을 받으세요.',
  },
  fi: {
    welcomeStep1Title: 'Tervetuloa Endlock Studioon',
    welcomeStep1Subtitle: 'Valitse kieli aloittaaksesi. Suunta ja Endlock AI -ääni päivittyvät heti.',
    continueBtn: 'Jatka',
    backBtn: 'Takaisin',
    welcomeStep2Title: 'Yhdistä tili (valinnainen)',
    welcomeStep2Subtitle: 'Yhdistä sähköposti tai OpenRouter saadaksesi 5-numeroisen synkronointi-ID:n tai jatka vieraana.',
    connectTabLabel: 'Uusi tili',
    restoreTabLabel: 'Minulla on ID',
    continueWithOpenRouter: 'Jatka OpenRouterilla (Ilmainen)',
    openSignInTab: 'Avaa kirjautuminen välilehdessä',
    requiredNote: 'Yhdistäminen luo automaattisesti 5-numeroisen ID:n laitteiden väliseen synkronointiin.',
    enterIdPrompt: 'Anna 5-numeroinen tilin ID (10000–99999)',
    restoreAccountBtn: 'Palauta työtila',
    restoringLabel: 'Synkronoidaan...',
    yourIdLabel: 'Oma ID',
    copyIdBtn: 'Kopioi ID',
    copiedLabel: 'Kopioitu',
    crossDeviceNote: 'Syötä tämä 5-numeroinen ID puhelimessa tai muulla laitteella ladataksesi kaikki projektit ja tokenit.',
    tokensLabel: 'Tokenit',
    watchAdTitle: 'Katso lyhyt mainos (+5 ilmaista tokenia)',
    watchAdBtn: 'Katso mainos (+5)',
    watchAdCountdownNote: 'Esikatselu päättyy:',
    claimTokensBtn: 'Lunasta +5 ilmaista tokenia',
    collabAdTitle: 'Moninpelin mainostarkistus (1 per pelaaja)',
    collabAdBtn: 'Suorita oma tarkistus',
    completeAdCheckBtn: 'Viimeistele ja avaa huone',
    allPlayersReady: 'Kaikki pelaajat valmiina — yhteisrakentaminen on avattu!',
    waitingPlayersAds: 'Jokaisen huoneen osallistujan on suoritettava 1 lyhyt tarkistus.',
    switchIdBtn: 'Lataa toinen 5-numeroinen ID',
    savedAppsLabel: 'Tallennetut sovellukset',
    latestBuildLabel: 'Viimeisin build',
    syncedFromPrefix: 'Synkronoitu ID:stä',
    lowTokensToast: 'Mobiilitokenit ovat vähissä. Katso lyhyt mainos saadaksesi +5 tokenia.',
  },
  pl: {
    welcomeStep1Title: 'Witaj w Endlock Studio',
    welcomeStep1Subtitle: 'Wybierz język. Kierunek układu i głos Endlock AI zsynchronizują się od razu.',
    continueBtn: 'Dalej',
    backBtn: 'Wstecz',
    welcomeStep2Title: 'Połącz konto (opcjonalnie)',
    welcomeStep2Subtitle: 'Połącz e-mail lub OpenRouter, aby otrzymać 5-cyfrowe ID synchronizacji, lub wejdź jako gość.',
    connectTabLabel: 'Nowe konto',
    restoreTabLabel: 'Mam ID',
    continueWithOpenRouter: 'Kontynuuj z OpenRouter (Darmowe)',
    openSignInTab: 'Otwórz logowanie w karcie',
    requiredNote: 'Połączenie automatycznie tworzy 5-cyfrowe ID do synchronizacji Laptop ↔ Telefon.',
    enterIdPrompt: 'Wpisz 5-cyfrowe ID konta (10000–99999)',
    restoreAccountBtn: 'Przywróć obszar roboczy',
    restoringLabel: 'Synchronizacja...',
    yourIdLabel: 'Twoje ID',
    copyIdBtn: 'Kopiuj ID',
    copiedLabel: 'Skopiowano',
    crossDeviceNote: 'Wpisz to 5-cyfrowe ID na telefonie lub innym urządzeniu, aby wczytać projekty, historię i tokeny.',
    tokensLabel: 'Tokeny',
    watchAdTitle: 'Obejrzyj krótką reklamę (+5 darmowych tokenów)',
    watchAdBtn: 'Obejrzyj reklamę (+5)',
    watchAdCountdownNote: 'Koniec za:',
    claimTokensBtn: 'Odbierz +5 darmowych tokenów',
    collabAdTitle: 'Weryfikacja reklamowa pokoju (1 na gracza)',
    collabAdBtn: 'Ukończ moją weryfikację',
    completeAdCheckBtn: 'Zakończ i odblokuj pokój',
    allPlayersReady: 'Wszyscy gotowi — wspólne budowanie odblokowane!',
    waitingPlayersAds: 'Każdy uczestnik musi ukończyć 1 krótką weryfikację przed startem.',
    switchIdBtn: 'Wczytaj inne 5-cyfrowe ID',
    savedAppsLabel: 'Zapisane aplikacje',
    latestBuildLabel: 'Ostatni build',
    syncedFromPrefix: 'Zsynchronizowano z ID',
    lowTokensToast: 'Mało tokenów mobilnych. Obejrzyj reklamę, aby zyskać +5.',
  },
  id: {
    welcomeStep1Title: 'Selamat datang di Endlock Studio',
    welcomeStep1Subtitle: 'Pilih bahasa untuk memulai. Arah tata letak dan suara Endlock AI langsung sinkron.',
    continueBtn: 'Lanjutkan',
    backBtn: 'Kembali',
    welcomeStep2Title: 'Hubungkan Akun (Opsional)',
    welcomeStep2Subtitle: 'Hubungkan email atau OpenRouter untuk ID Sinkronisasi 5 digit, atau lanjut sebagai Tamu.',
    connectTabLabel: 'Akun Baru',
    restoreTabLabel: 'Saya Punya ID',
    continueWithOpenRouter: 'Lanjutkan dengan OpenRouter (Gratis)',
    openSignInTab: 'Buka Login di Tab Baru',
    requiredNote: 'Menghubungkan akun otomatis memberi ID 5 digit unik untuk sinkronisasi Laptop ↔ Ponsel.',
    enterIdPrompt: 'Masukkan ID 5 digit Anda (10000–99999)',
    restoreAccountBtn: 'Pulihkan Ruang Kerja',
    restoringLabel: 'Menyinkronkan...',
    yourIdLabel: 'ID Anda',
    copyIdBtn: 'Salin ID',
    copiedLabel: 'Tersalin',
    crossDeviceNote: 'Masukkan ID 5 digit ini di ponsel atau perangkat lain untuk memuat semua proyek, riwayat, dan token.',
    tokensLabel: 'Token',
    watchAdTitle: 'Tonton Iklan Singkat (+5 Token Gratis)',
    watchAdBtn: 'Tonton Iklan (+5 Token)',
    watchAdCountdownNote: 'Selesai dalam:',
    claimTokensBtn: 'Klaim +5 Token Gratis',
    collabAdTitle: 'Cek Iklan Multipemain (1 per Pemain)',
    collabAdBtn: 'Selesaikan Cek Saya',
    completeAdCheckBtn: 'Selesai & Buka Ruang',
    allPlayersReady: 'Semua pemain terverifikasi — bangun kolaboratif terbuka!',
    waitingPlayersAds: 'Setiap teman di ruang harus menyelesaikan 1 cek iklan sebelum mulai.',
    switchIdBtn: 'Muat ID 5 digit lain',
    savedAppsLabel: 'Aplikasi tersimpan',
    latestBuildLabel: 'Build terbaru',
    syncedFromPrefix: 'Sinkron dari ID',
    lowTokensToast: 'Token ponsel menipis. Tonton iklan singkat untuk +5 token gratis.',
  },
  bn: {
    welcomeStep1Title: 'Endlock Studio-তে স্বাগতম',
    welcomeStep1Subtitle: 'শুরু করতে আপনার ভাষা বেছে নিন। লেআউট ও Endlock AI কণ্ঠ সাথে সাথে সিঙ্ক হবে।',
    continueBtn: 'এগিয়ে যান',
    backBtn: 'পিছনে',
    welcomeStep2Title: 'অ্যাকাউন্ট যুক্ত করুন (ঐচ্ছিক)',
    welcomeStep2Subtitle: '৫-সংখ্যার সিঙ্ক ID পেতে ইমেইল বা OpenRouter যুক্ত করুন, অথবা গেস্ট মোডে শুরু করুন।',
    connectTabLabel: 'নতুন অ্যাকাউন্ট',
    restoreTabLabel: 'আমার ID আছে',
    continueWithOpenRouter: 'OpenRouter দিয়ে চালিয়ে যান (ফ্রি)',
    openSignInTab: 'নতুন ট্যাবে লগইন খুলুন',
    requiredNote: 'যুক্ত করলে ল্যাপটপ ↔ ফোন সিঙ্কের জন্য স্বয়ংক্রিয় ৫-সংখ্যার ID পাবেন।',
    enterIdPrompt: 'আপনার ৫-সংখ্যার ID দিন (10000–99999)',
    restoreAccountBtn: 'ওয়ার্কস্পেস পুনরুদ্ধার করুন',
    restoringLabel: 'সিঙ্ক হচ্ছে...',
    yourIdLabel: 'আপনার ID',
    copyIdBtn: 'ID কপি',
    copiedLabel: 'কপি হয়েছে',
    crossDeviceNote: 'সব প্রজেক্ট, হিস্ট্রি ও টোকেন লোড করতে ফোন বা অন্য ডিভাইসে এই ৫-সংখ্যার ID দিন।',
    tokensLabel: 'টোকেন',
    watchAdTitle: 'ছোট বিজ্ঞাপন দেখুন (+5 ফ্রি টোকেন)',
    watchAdBtn: 'বিজ্ঞাপন দেখুন (+5)',
    watchAdCountdownNote: 'শেষ হতে বাকি:',
    claimTokensBtn: '+5 ফ্রি টোকেন নিন',
    collabAdTitle: 'মাল্টিপ্লেয়ার বিজ্ঞাপন যাচাই (প্রতি খেলোয়াড়ে ১টি)',
    collabAdBtn: 'আমার যাচাই সম্পন্ন করুন',
    completeAdCheckBtn: 'শেষ করুন ও রুম খুলুন',
    allPlayersReady: 'সবাই যাচাইকৃত — যৌথ বিল্ডিং আনলক হয়েছে!',
    waitingPlayersAds: 'শুরু করার আগে রুমের প্রতিটি বন্ধুকে ১টি বিজ্ঞাপন যাচাই করতে হবে।',
    switchIdBtn: 'অন্য ৫-সংখ্যার ID লোড করুন',
    savedAppsLabel: 'সংরক্ষিত অ্যাপ',
    latestBuildLabel: 'সর্বশেষ বিল্ড',
    syncedFromPrefix: 'ID থেকে সিঙ্ক হয়েছে',
    lowTokensToast: 'ফোন বিল্ড টোকেন কম। +5 ফ্রি টোকেনের জন্য ছোট বিজ্ঞাপন দেখুন।',
  },
  nl: {
    welcomeStep1Title: 'Welkom bij Endlock Studio',
    welcomeStep1Subtitle: 'Kies je taal om te beginnen. Richting en Endlock AI-stem worden direct gesynchroniseerd.',
    continueBtn: 'Doorgaan',
    backBtn: 'Terug',
    welcomeStep2Title: 'Account koppelen (optioneel)',
    welcomeStep2Subtitle: 'Koppel e-mail of OpenRouter voor een 5-cijferig sync-ID of ga direct verder als gast.',
    connectTabLabel: 'Nieuw account',
    restoreTabLabel: 'Ik heb een ID',
    continueWithOpenRouter: 'Doorgaan met OpenRouter (Gratis)',
    openSignInTab: 'Open inlogscherm in tab',
    requiredNote: 'Koppelen maakt automatisch een 5-cijferig ID aan voor Laptop ↔ Telefoon sync.',
    enterIdPrompt: 'Voer je 5-cijferige ID in (10000–99999)',
    restoreAccountBtn: 'Werkruimte herstellen',
    restoringLabel: 'Synchroniseren...',
    yourIdLabel: 'Jouw ID',
    copyIdBtn: 'ID kopiëren',
    copiedLabel: 'Gekopieerd',
    crossDeviceNote: 'Voer dit 5-cijferige ID in op je telefoon of ander apparaat om alle projecten en tokens te laden.',
    tokensLabel: 'Tokens',
    watchAdTitle: 'Korte advertentie bekijken (+5 gratis tokens)',
    watchAdBtn: 'Bekijk advertentie (+5)',
    watchAdCountdownNote: 'Klaar over:',
    claimTokensBtn: 'Claim +5 gratis tokens',
    collabAdTitle: 'Multiplayer advertentiecheck (1 per speler)',
    collabAdBtn: 'Mijn check voltooien',
    completeAdCheckBtn: 'Voltooien & kamer openen',
    allPlayersReady: 'Alle spelers geverifieerd — samen bouwen is ontgrendeld!',
    waitingPlayersAds: 'Elke speler in de kamer moet 1 korte check voltooien.',
    switchIdBtn: 'Ander 5-cijferig ID laden',
    savedAppsLabel: 'Opgeslagen apps',
    latestBuildLabel: 'Laatste build',
    syncedFromPrefix: 'Gesynchroniseerd van ID',
    lowTokensToast: 'Weinig mobiele tokens over. Bekijk een korte advertentie voor +5 tokens.',
  },
  ka: {
    welcomeStep1Title: 'კეთილი იყოს შენი მობრძანება Endlock Studio-ში',
    welcomeStep1Subtitle: 'აირჩიე ენა დასაწყებად. მიმართულება და Endlock AI ხმა მაშინვე სინქრონდება.',
    continueBtn: 'გაგრძელება',
    backBtn: 'უკან',
    welcomeStep2Title: 'ანგარიშის დაკავშირება (არასავალდებულო)',
    welcomeStep2Subtitle: 'დააკავშირე ელფოსტა ან OpenRouter 5-ნიშნა სინქის ID-სთვის ან გააგრძელე სტუმრად.',
    connectTabLabel: 'ახალი ანგარიში',
    restoreTabLabel: 'მაქვს ID',
    continueWithOpenRouter: 'OpenRouter-ით გაგრძელება (უფასო)',
    openSignInTab: 'შესვლის გახსნა ახალ ჩანართში',
    requiredNote: 'დაკავშირებით ავტომატურად მიიღებ 5-ნიშნა ID-ს კომპიუტერი ↔ ტელეფონი სინქისთვის.',
    enterIdPrompt: 'შეიყვანე 5-ნიშნა ID (10000–99999)',
    restoreAccountBtn: 'სამუშაო სივრცის აღდგენა',
    restoringLabel: 'სინქრონიზაცია...',
    yourIdLabel: 'შენი ID',
    copyIdBtn: 'ID-ის კოპირება',
    copiedLabel: 'დაკოპირდა',
    crossDeviceNote: 'შეიყვანე ეს 5-ნიშნა ID ტელეფონში ან სხვა მოწყობილობაზე ყველა პროექტისა და ტოკენის ჩასატვირთად.',
    tokensLabel: 'ტოკენი',
    watchAdTitle: 'მოკლე რეკლამის ნახვა (+5 უფასო ტოკენი)',
    watchAdBtn: 'რეკლამის ნახვა (+5)',
    watchAdCountdownNote: 'დასრულებამდე:',
    claimTokensBtn: '+5 უფასო ტოკენის მიღება',
    collabAdTitle: 'მულტიპლეერის რეკლამის შემოწმება (1 თითო მოთამაშეზე)',
    collabAdBtn: 'ჩემი შემოწმების დასრულება',
    completeAdCheckBtn: 'დასრულება და ოთახის გახსნა',
    allPlayersReady: 'ყველა მოთამაშე მზადაა — ერთობლივი ბილდი გაიხსნა!',
    waitingPlayersAds: 'დაწყებამდე თითოეულმა მონაწილემ უნდა გაიაროს 1 მოკლე შემოწმება.',
    switchIdBtn: 'სხვა 5-ნიშნა ID-ის ჩატვირთვა',
    savedAppsLabel: 'შენახული აპები',
    latestBuildLabel: 'ბოლო ბილდი',
    syncedFromPrefix: 'სინქრონიზებულია ID-დან',
    lowTokensToast: 'მობილური ტოკენები იწურება. ნახე მოკლე რეკლამა +5 უფასო ტოკენისთვის.',
  },
  cs: {
    welcomeStep1Title: 'Vítej v Endlock Studio',
    welcomeStep1Subtitle: 'Vyber svůj jazyk. Směr rozvržení a hlas Endlock AI se hned synchronizují.',
    continueBtn: 'Pokračovat',
    backBtn: 'Zpět',
    welcomeStep2Title: 'Připojit účet (volitelné)',
    welcomeStep2Subtitle: 'Připoj e-mail nebo OpenRouter pro 5místné sync ID, nebo pokračuj jako host.',
    connectTabLabel: 'Nový účet',
    restoreTabLabel: 'Mám ID',
    continueWithOpenRouter: 'Pokračovat přes OpenRouter (Zdarma)',
    openSignInTab: 'Otevřít přihlášení v kartě',
    requiredNote: 'Připojením získáš automaticky 5místné ID pro synchronizaci Notebook ↔ Telefon.',
    enterIdPrompt: 'Zadej své 5místné ID (10000–99999)',
    restoreAccountBtn: 'Obnovit pracovní prostor',
    restoringLabel: 'Synchronizace...',
    yourIdLabel: 'Tvé ID',
    copyIdBtn: 'Kopírovat ID',
    copiedLabel: 'Zkopírováno',
    crossDeviceNote: 'Zadej toto 5místné ID na telefonu nebo jiném zařízení pro načtení všech projektů a tokenů.',
    tokensLabel: 'Tokeny',
    watchAdTitle: 'Krátká reklama (+5 bezplatných tokenů)',
    watchAdBtn: 'Přehrát reklamu (+5)',
    watchAdCountdownNote: 'Zbývá:',
    claimTokensBtn: 'Získat +5 bezplatných tokenů',
    collabAdTitle: 'Kontrola reklamy v místnosti (1 na hráče)',
    collabAdBtn: 'Dokončit mou kontrolu',
    completeAdCheckBtn: 'Dokončit a odemknout místnost',
    allPlayersReady: 'Všichni připraveni — společné stavění je odemčeno!',
    waitingPlayersAds: 'Každý účastník musí před startem dokončit 1 krátkou kontrolu.',
    switchIdBtn: 'Načíst jiné 5místné ID',
    savedAppsLabel: 'Uložené aplikace',
    latestBuildLabel: 'Poslední build',
    syncedFromPrefix: 'Synchronizováno z ID',
    lowTokensToast: 'Docházejí mobilní tokeny. Krátká reklama ti dá +5 zdarma.',
  },
  hr: {
    welcomeStep1Title: 'Dobrodošao u Endlock Studio',
    welcomeStep1Subtitle: 'Odaberi jezik za početak. Smjer sučelja i glas Endlock AI odmah se usklađuju.',
    continueBtn: 'Nastavi',
    backBtn: 'Natrag',
    welcomeStep2Title: 'Poveži račun (opcionalno)',
    welcomeStep2Subtitle: 'Poveži e-poštu ili OpenRouter za 5-znamenkasti Sync ID ili nastavi kao gost.',
    connectTabLabel: 'Novi račun',
    restoreTabLabel: 'Imam ID',
    continueWithOpenRouter: 'Nastavi uz OpenRouter (Besplatno)',
    openSignInTab: 'Otvori prijavu u novoj kartici',
    requiredNote: 'Povezivanjem automatski dobivaš 5-znamenkasti ID za sinkronizaciju Laptop ↔ Mobitel.',
    enterIdPrompt: 'Unesi svoj 5-znamenkasti ID (10000–99999)',
    restoreAccountBtn: 'Vrati radni prostor',
    restoringLabel: 'Sinkronizacija...',
    yourIdLabel: 'Tvoj ID',
    copyIdBtn: 'Kopiraj ID',
    copiedLabel: 'Kopirano',
    crossDeviceNote: 'Unesi ovaj 5-znamenkasti ID na mobitelu ili drugom uređaju za učitavanje svih projekata i tokena.',
    tokensLabel: 'Tokeni',
    watchAdTitle: 'Pogledaj kratak oglas (+5 besplatnih tokena)',
    watchAdBtn: 'Pogledaj oglas (+5)',
    watchAdCountdownNote: 'Završava za:',
    claimTokensBtn: 'Preuzmi +5 besplatnih tokena',
    collabAdTitle: 'Provjera oglasa u sobi (1 po igraču)',
    collabAdBtn: 'Dovrši moju provjeru',
    completeAdCheckBtn: 'Dovrši i otključaj sobu',
    allPlayersReady: 'Svi igrači spremni — zajednička izrada je otključana!',
    waitingPlayersAds: 'Svaki prijatelj u sobi mora dovršiti 1 kratku provjeru prije početka.',
    switchIdBtn: 'Učitaj drugi 5-znamenkasti ID',
    savedAppsLabel: 'Spremljene aplikacije',
    latestBuildLabel: 'Zadnja izrada',
    syncedFromPrefix: 'Sinkronizirano iz ID-a',
    lowTokensToast: 'Ponestaje mobilnih tokena. Pogledaj kratak oglas za +5 besplatnih.',
  },
};

export function getAccountLocaleLabels(lang: StudioLangCode): AccountLocaleLabels {
  return LOCALE_LABELS[lang] || LOCALE_LABELS.en;
}
