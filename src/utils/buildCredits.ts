import { isTitanUnlimitedActive } from '@/services/titanModeGate';

export const WELCOME_BUILD_CREDITS = 10.0;
export const REWARDED_AD_CREDITS = 3.0;
export const BUILD_CREDITS_STORAGE_KEY = 'endlock_build_credits';
export const LAST_RESET_DATE_STORAGE_KEY = 'lastResetDate';

const creditListeners = new Set<() => void>();

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface MidnightCountdown {
  hours: number;
  minutes: number;
  diffMs: number;
}

export function getTimeUntilLocalMidnight(now = new Date()): MidnightCountdown {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMinutes = diffMs > 0 ? Math.max(1, Math.ceil(diffMs / 60000)) : 0;
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
    diffMs,
  };
}

export function roundCredits(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value * 10) / 10);
}

export function formatCredits(value: number): string {
  return roundCredits(value).toFixed(1);
}

function notifyBuildCreditListeners(): void {
  creditListeners.forEach(listener => {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  });
}

function syncDailyResetStorage(): { credits: number; didReset: boolean } {
  const today = getLocalDateString();
  try {
    const raw = localStorage.getItem(BUILD_CREDITS_STORAGE_KEY);
    const storedDate = localStorage.getItem(LAST_RESET_DATE_STORAGE_KEY);

    if (raw === null) {
      localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, WELCOME_BUILD_CREDITS.toFixed(1));
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, today);
      return { credits: WELCOME_BUILD_CREDITS, didReset: true };
    }

    if (!storedDate) {
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, today);
    } else if (storedDate !== today) {
      localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, WELCOME_BUILD_CREDITS.toFixed(1));
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, today);
      return { credits: WELCOME_BUILD_CREDITS, didReset: true };
    }

    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, WELCOME_BUILD_CREDITS.toFixed(1));
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, today);
      return { credits: WELCOME_BUILD_CREDITS, didReset: true };
    }

    return { credits: roundCredits(parsed), didReset: false };
  } catch {
    return { credits: WELCOME_BUILD_CREDITS, didReset: false };
  }
}

export function checkAndApplyDailyCreditReset(): boolean {
  const { didReset } = syncDailyResetStorage();
  if (didReset) {
    notifyBuildCreditListeners();
  }
  return didReset;
}

export function getStoredBuildCredits(): number {
  return syncDailyResetStorage().credits;
}

export function setStoredBuildCredits(nextAmount: number): number {
  const safe = roundCredits(nextAmount);
  try {
    localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, safe.toFixed(1));
    if (!localStorage.getItem(LAST_RESET_DATE_STORAGE_KEY)) {
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, getLocalDateString());
    }
  } catch {
    // ignore storage quota errors
  }
  notifyBuildCreditListeners();
  return safe;
}

export function deductBuildCredits(cost: number): number {
  const current = getStoredBuildCredits();
  return setStoredBuildCredits(Math.max(0, current - Math.max(0, cost)));
}

export function addBuildCredits(amount: number): number {
  const current = getStoredBuildCredits();
  return setStoredBuildCredits(current + Math.max(0, amount));
}

export const PROMO_CODES_STORAGE_KEY = 'endlock_redeemed_promo_codes';

const PROMO_CODE_BONUSES: Record<string, number> = {
  ENDLOCK3: 3.0,
  FREE3: 3.0,
  HYBRID3: 3.0,
  BOOST3: 3.0,
  CREATOR6: 6.0,
};

export interface PromoRedeemResult {
  ok: boolean;
  added: number;
  nextBalance: number;
  message: string;
}

export function redeemPromoCode(rawCode: string): PromoRedeemResult {
  const code = String(rawCode || '').trim().toUpperCase();
  const current = getStoredBuildCredits();
  if (!code) {
    return {
      ok: false,
      added: 0,
      nextBalance: current,
      message: 'Enter a promo code (e.g. ENDLOCK3) to refill credits.',
    };
  }
  const bonus = PROMO_CODE_BONUSES[code];
  if (!bonus) {
    return {
      ok: false,
      added: 0,
      nextBalance: current,
      message: 'Invalid promo code. Try ENDLOCK3 or BOOST3 for +3.0 credits.',
    };
  }
  try {
    const raw = localStorage.getItem(PROMO_CODES_STORAGE_KEY);
    const redeemed: string[] = raw ? JSON.parse(raw) : [];
    if (Array.isArray(redeemed) && redeemed.includes(code)) {
      return {
        ok: false,
        added: 0,
        nextBalance: current,
        message: `Promo code ${code} has already been redeemed on this browser.`,
      };
    }
    const nextRedeemed = Array.isArray(redeemed) ? [...redeemed, code] : [code];
    localStorage.setItem(PROMO_CODES_STORAGE_KEY, JSON.stringify(nextRedeemed));
  } catch {
    // ignore storage errors and still grant once
  }
  const nextBalance = addBuildCredits(bonus);
  return {
    ok: true,
    added: bonus,
    nextBalance,
    message: `Promo code ${code} applied! +${formatCredits(bonus)} credits added.`,
  };
}

export function subscribeBuildCreditUpdates(listener: () => void): () => void {
  creditListeners.add(listener);
  return () => {
    creditListeners.delete(listener);
  };
}

export type PromptCostTier = 'free' | 'standard' | 'medium' | 'heavy';

export interface PromptCostEstimate {
  cost: number;
  tier: PromptCostTier;
  badgeText: string;
  tierHint: string;
  isFree: boolean;
}

export interface PromptCostOptions {
  mode?: 'plan' | 'build';
  hasByokKey?: boolean;
  isFollowUp?: boolean;
  hasAttachments?: boolean;
}

// ⚡ 6.0: Full-stack or multiplayer builds
const FULLSTACK_OR_MULTIPLAYER_PATTERN =
  /\b(full[\s-]*stack|multiplayer|multi[\s-]*player|co-?op|pvp\b|1v1|2\s*-?\s*player|two\s*-?\s*player|peerjs|room\s*code|online\s*versus|endlockdb|supabase|firebase|firestore|postgres(?:ql)?|mysql|sqlite|sql\s*database|cloud\s*database|real-?time\s*sync|user\s*auth(?:entication)?|login\s*(?:and|&)\s*(?:signup|register)|multi-?user|multi-?role|full[\s-]*platform|e-?commerce\s*(?:platform|store|site)|marketplace|oauth|webhook)\b/i;

// ⚡ 5.0: Multi-file apps or 3D games
const THREED_OR_MULTIFILE_PATTERN =
  /\b(3d\s*(?:game|world|rpg|shooter|racing|racer|tank|car|arena|platformer|flight|survival|battle|drift|city|island|maze)|three\.?js|webgl|first[- ]?person|third[- ]?person|fps\b|tps\b|open[\s-]*world|voxel|low[- ]?poly|multi-?file|multiple\s*files|multi-?page|multiple\s*pages|refactor\s*(?:the\s*)?(?:whole|entire|all)|rewrite\s*(?:everything|the\s*entire|all)|rebuild\s*(?:from\s*scratch|the\s*entire|the\s*app)|overhaul|convert\s*(?:to|into)\s*(?:react|multi-?page|typescript))\b/i;

// ⚡ 4.0: Standard single-page apps or 2D games
const GAME_2D_OR_APP_PATTERN =
  /\b(arcade|game|mini-?game|shooter|platformer|snake|tetris|pong|breakout|arkanoid|flappy|pac-?man|space\s*invaders|asteroids|chess|checkers|2048|minesweeper|sudoku|solitaire|memory\s*(?:game|match)|racing|racer|runner|dodger|galaga|canvas\s*game|2d\s*game|side-?scroller|roguelike|tower\s*defense|web\s*app|website|landing\s*page|homepage|home\s*page|saas|dashboard|crm\b|portfolio|storefront|tracker|calculator|calendar|booking|invoice|blog|cms|analytics|admin\s+panel|notes?\s*app|flashcards?|planner|kanban|todo|to-?do|directory|budget|expense|inventory|fitness\s*app|recipe\s*app|store)\b/i;

// ⚡ 3.0: Adding features/logic
const FEATURE_LOGIC_PATTERN =
  /\b(add|build|create|implement|include|integrate|support|upgrade|improve|enhance|logic|feature|features|functionality|workflow|algorithm|search|filter|sort|export\s*(?:csv|json|pdf)|localstorage|persist(?:ence|ent)?|chart|graph|modal|sound|audio|sfx|level|levels|enemy|enemies|power-?up|score|leaderboard|timer|animation|new\s+(?:tab|section|chart|mode|feature|panel|modal|view|page|screen|level|power-?up|enemy|sound))\b/i;

// ⚡ 2.0: UI/layout edits
const UI_LAYOUT_EDIT_PATTERN =
  /\b(ui\b|ux\b|layout|grid|flex|responsive|mobile\s*view|sidebar|header|navbar|nav\s*bar|footer|hero|card|cards|section|spacing|padding|margin|gap|align(?:ment)?|redesign|restyle|style|styling|theme|dark\s*mode|light\s*mode|glassmorphic|modernize|polish|position|rearrange|reorder|columns?)\b/i;

// ⚡ 1.0: Tiny color/text tweaks
const TINY_COLOR_TEXT_PATTERN =
  /\b(tweak|typo|spelling|rename|reword|copy|heading|subheading|subtitle|label|caption|placeholder|font|typography|colou?r|palette|background\s*colou?r|gradient|border|radius|shadow|opacity|text|title|name|button\s*text|swap\s*icon|hide|show|change\s*(?:the\s*)?(?:title|name|text|icon|colou?r|font|size|label)|make\s*(?:it|the\s*text|buttons?|header|card)\s*(?:bigger|smaller|bolder|brighter|darker|wider|taller|cleaner))\b/i;

export function calculatePromptCost(
  promptText: string,
  options?: PromptCostOptions
): PromptCostEstimate {
  if (options?.mode === 'plan') {
    return {
      cost: 0,
      tier: 'free',
      badgeText: 'Free (0.0)',
      tierHint: 'Plan Mode brainstorming is always 100% free',
      isFree: true,
    };
  }

  if (options?.hasByokKey || isTitanUnlimitedActive()) {
    return {
      cost: 0,
      tier: 'free',
      badgeText: 'Unlimited · ∞',
      tierHint: isTitanUnlimitedActive()
        ? 'TitanEngine Pro/Agency Unlimited Mode Active (0.0 credits deducted)'
        : '100% Key-Free Hybrid Creation Engine (0.0 credits deducted)',
      isFree: true,
    };
  }

  const trimmed = promptText.trim();
  const isFollowUp = Boolean(options?.isFollowUp);
  const hasAttachments = Boolean(options?.hasAttachments);

  if (!trimmed) {
    const defaultCost = isFollowUp ? (hasAttachments ? 3 : 2) : hasAttachments ? 4 : 4;
    return {
      cost: defaultCost,
      tier: defaultCost >= 4 ? 'medium' : 'standard',
      badgeText: `⚡ ${defaultCost}`,
      tierHint: isFollowUp
        ? defaultCost === 3
          ? 'Add feature or logic with attachment (⚡ 3.0)'
          : 'UI/layout refinement (⚡ 2.0)'
        : 'Standard single-page app or 2D game (⚡ 4.0)',
      isFree: false,
    };
  }

  // ⚡ 6.0: Full-stack or multiplayer builds
  if (FULLSTACK_OR_MULTIPLAYER_PATTERN.test(trimmed)) {
    return {
      cost: 6,
      tier: 'heavy',
      badgeText: '⚡ 6',
      tierHint: 'Full-stack database, auth, or real-time multiplayer build (⚡ 6.0)',
      isFree: false,
    };
  }

  // ⚡ 5.0: Multi-file apps or 3D games
  if (THREED_OR_MULTIFILE_PATTERN.test(trimmed)) {
    return {
      cost: 5,
      tier: 'heavy',
      badgeText: '⚡ 5',
      tierHint: 'Multi-file web app or 3D WebGL game build (⚡ 5.0)',
      isFree: false,
    };
  }

  // On initial build (not a follow-up edit), any app or 2D game starts at ⚡ 4.0
  if (!isFollowUp) {
    return {
      cost: 4,
      tier: 'medium',
      badgeText: '⚡ 4',
      tierHint: 'Standard single-page app or 2D game build (⚡ 4.0)',
      isFree: false,
    };
  }

  // Follow-up hierarchy:
  // ⚡ 3.0: Adding features/logic
  if (FEATURE_LOGIC_PATTERN.test(trimmed) || hasAttachments) {
    return {
      cost: 3,
      tier: 'medium',
      badgeText: '⚡ 3',
      tierHint: 'Adding new features, interactions, or logic (⚡ 3.0)',
      isFree: false,
    };
  }

  // ⚡ 2.0: UI/layout edits
  if (UI_LAYOUT_EDIT_PATTERN.test(trimmed)) {
    return {
      cost: 2,
      tier: 'standard',
      badgeText: '⚡ 2',
      tierHint: 'UI structure, responsiveness, or layout edit (⚡ 2.0)',
      isFree: false,
    };
  }

  // ⚡ 1.0: Tiny color/text tweaks
  if (TINY_COLOR_TEXT_PATTERN.test(trimmed) || trimmed.length <= 45) {
    return {
      cost: 1,
      tier: 'standard',
      badgeText: '⚡ 1',
      tierHint: 'Tiny color, copy, or text tweak (⚡ 1.0)',
      isFree: false,
    };
  }

  // Explicit request for full 2D game / new app inside an existing workspace -> ⚡ 4.0, else ⚡ 2.0
  if (GAME_2D_OR_APP_PATTERN.test(trimmed)) {
    return {
      cost: 4,
      tier: 'medium',
      badgeText: '⚡ 4',
      tierHint: 'Standard single-page app or 2D game build (⚡ 4.0)',
      isFree: false,
    };
  }

  return {
    cost: 2,
    tier: 'standard',
    badgeText: '⚡ 2',
    tierHint: 'UI or layout edit (⚡ 2.0)',
    isFree: false,
  };
}

export const PUTER_ECONOMY_KV_KEY = 'endlock_economy_v1';

export interface PuterEconomySnapshot {
  credits: number;
  lastResetDate: string;
  buildsCount: number;
  totalPlays: number;
  remixesCount: number;
  isTopFeatured: boolean;
  hasPublishedOrAdvanced: boolean;
  claimedRankRewards: string[];
  updatedAt: number;
  signature?: string;
}

interface PuterKvGlobal {
  auth?: { isSignedIn?: () => boolean };
  kv?: {
    get?: (key: string) => Promise<unknown>;
    set?: (key: string, value: string) => Promise<unknown>;
  };
}

function getSignedInPuterKv(): NonNullable<PuterKvGlobal['kv']> | null {
  try {
    if (typeof window === 'undefined') return null;
    const puter = (window as unknown as { puter?: PuterKvGlobal }).puter;
    if (!puter?.auth?.isSignedIn || puter.auth.isSignedIn() !== true) return null;
    if (!puter.kv || typeof puter.kv.get !== 'function' || typeof puter.kv.set !== 'function') {
      return null;
    }
    return puter.kv;
  } catch {
    return null;
  }
}

function clampNonNegInt(value: unknown, max = 1_000_000): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(max, Math.floor(n));
}

function sanitizeEconomySnapshot(raw: unknown): PuterEconomySnapshot | null {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    if (!raw || raw.length > 8192) return null;
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const rec = obj as Record<string, unknown>;
  const rawCredits = Number(rec.credits);
  if (!Number.isFinite(rawCredits)) return null;
  const credits = roundCredits(Math.max(0, Math.min(999, rawCredits)));
  const lastResetDate =
    typeof rec.lastResetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rec.lastResetDate)
      ? rec.lastResetDate
      : getLocalDateString();
  const claimed = Array.isArray(rec.claimedRankRewards)
    ? Array.from(
        new Set(
          rec.claimedRankRewards
            .filter((item): item is string => typeof item === 'string' && /^[a-z0-9_-]{1,32}$/i.test(item))
            .slice(0, 20)
        )
      )
    : ['rookie'];
  const signature =
    typeof rec.signature === 'string' && /^[a-f0-9]{16,128}$/i.test(rec.signature)
      ? rec.signature
      : undefined;
  return {
    credits,
    lastResetDate,
    buildsCount: clampNonNegInt(rec.buildsCount),
    totalPlays: clampNonNegInt(rec.totalPlays, 100_000_000),
    remixesCount: clampNonNegInt(rec.remixesCount),
    isTopFeatured: Boolean(rec.isTopFeatured),
    hasPublishedOrAdvanced: Boolean(rec.hasPublishedOrAdvanced),
    claimedRankRewards: claimed.length > 0 ? claimed : ['rookie'],
    updatedAt: clampNonNegInt(rec.updatedAt, Number.MAX_SAFE_INTEGER),
    ...(signature ? { signature } : {}),
  };
}

/**
 * Reads credits & 7-tier creator progression from Puter.js KV strictly when the user is
 * already signed in. Never triggers a sign-in popup or consumes AI tokens.
 */
export async function syncPuterEconomyRead(): Promise<PuterEconomySnapshot | null> {
  const kv = getSignedInPuterKv();
  if (!kv?.get) return null;
  try {
    const value = await kv.get(PUTER_ECONOMY_KV_KEY);
    if (value == null) return null;
    return sanitizeEconomySnapshot(value);
  } catch {
    return null;
  }
}

/**
 * Writes validated credits & 7-tier creator progression to Puter.js KV strictly when the
 * user is already signed in. Never triggers a sign-in popup or consumes AI tokens.
 */
export async function syncPuterEconomyWrite(snapshot: PuterEconomySnapshot): Promise<boolean> {
  const kv = getSignedInPuterKv();
  if (!kv?.set) return false;
  const clean = sanitizeEconomySnapshot(snapshot);
  if (!clean) return false;
  try {
    await kv.set(PUTER_ECONOMY_KV_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}


