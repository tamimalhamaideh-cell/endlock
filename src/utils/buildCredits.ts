export const WELCOME_BUILD_CREDITS = 6.0;
export const REWARDED_AD_CREDITS = 3.0;
export const BUILD_CREDITS_STORAGE_KEY = 'endlock_build_credits';

const creditListeners = new Set<() => void>();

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

export function getStoredBuildCredits(): number {
  try {
    const raw = localStorage.getItem(BUILD_CREDITS_STORAGE_KEY);
    if (raw === null) {
      localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, WELCOME_BUILD_CREDITS.toFixed(1));
      return WELCOME_BUILD_CREDITS;
    }
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, WELCOME_BUILD_CREDITS.toFixed(1));
      return WELCOME_BUILD_CREDITS;
    }
    return roundCredits(parsed);
  } catch {
    return WELCOME_BUILD_CREDITS;
  }
}

export function setStoredBuildCredits(nextAmount: number): number {
  const safe = roundCredits(nextAmount);
  try {
    localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, safe.toFixed(1));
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

const HEAVY_FULL_GAME_PATTERN =
  /\b(full[\s-]*game|complete[\s-]*game|entire\s+game|3d\s+open\s+world|open[\s-]*world\s+rpg|multi-?level\s+(?:game|campaign|rpg|platformer)|aaa\s+game|mmorpg|roguelike\s+dungeon\s+crawler\s+with\s+bosses)\b/i;

export function calculatePromptCost(
  promptText: string,
  options?: { mode?: 'plan' | 'build'; hasByokKey?: boolean }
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

  if (options?.hasByokKey) {
    return {
      cost: 0,
      tier: 'free',
      badgeText: 'Free • BYOK',
      tierHint: 'Using your optional API key (0 builds deducted)',
      isFree: true,
    };
  }

  const trimmed = promptText.trim();
  const len = trimmed.length;

  if (len > 600 || HEAVY_FULL_GAME_PATTERN.test(trimmed)) {
    return {
      cost: 3.0,
      tier: 'heavy',
      badgeText: 'Cost: 3.0',
      tierHint: 'Heavy full-game or 600+ character complex prompt (3.0 builds)',
      isFree: false,
    };
  }

  if (len >= 250) {
    return {
      cost: 1.5,
      tier: 'medium',
      badgeText: 'Cost: 1.5',
      tierHint: 'Long multi-feature prompt (250–600 characters, 1.5 builds)',
      isFree: false,
    };
  }

  return {
    cost: 1.0,
    tier: 'standard',
    badgeText: 'Cost: 1.0',
    tierHint: 'Standard prompt under 250 characters (1.0 build)',
    isFree: false,
  };
}
