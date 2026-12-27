export type TitanLicenseTier = 'free' | 'pro' | 'agency';

export interface TitanModeState {
  tier: TitanLicenseTier;
  key: string;
  label: string;
  unlimited: boolean;
  hideAdsAndWatermarks: boolean;
  dailyBuildLimit: number | null;
  priceLabel: string;
  verifiedAt: number | null;
}

export interface TitanVerificationResult {
  valid: boolean;
  tier: TitanLicenseTier;
  message: string;
  state: TitanModeState;
}

export const TITAN_MODE_STORAGE_KEY = 'endlock_titan_mode_key_v1';
export const FREE_DAILY_BUILD_LIMIT = 10;

const titanModeListeners = new Set<() => void>();

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function buildTitanStateForTier(
  tier: TitanLicenseTier,
  key = '',
  verifiedAt: number | null = null
): TitanModeState {
  if (tier === 'agency') {
    return {
      tier: 'agency',
      key,
      label: 'Agency Unlimited',
      unlimited: true,
      hideAdsAndWatermarks: true,
      dailyBuildLimit: null,
      priceLabel: '$199 / 750 SAR/mo',
      verifiedAt,
    };
  }
  if (tier === 'pro') {
    return {
      tier: 'pro',
      key,
      label: 'Pro Unlimited',
      unlimited: true,
      hideAdsAndWatermarks: true,
      dailyBuildLimit: null,
      priceLabel: '$79 / 295 SAR/mo',
      verifiedAt,
    };
  }
  return {
    tier: 'free',
    key: key || 'sk-titan-free-default',
    label: 'Zero-Key Free',
    unlimited: false,
    hideAdsAndWatermarks: false,
    dailyBuildLimit: FREE_DAILY_BUILD_LIMIT,
    priceLabel: '$0 / Free',
    verifiedAt,
  };
}

/**
 * Generates an edge-verifiable deterministic TitanEngine key for a tier.
 */
export function issueTitanLicenseKey(tier: TitanLicenseTier, seed = 'studio'): string {
  const prefix =
    tier === 'agency'
      ? 'sk-titan-agency-'
      : tier === 'pro'
      ? 'sk-titan-pro-'
      : 'sk-titan-free-';
  const cleanSeed = String(seed || 'studio')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8) || 'studio';
  const sig = fnv1aHex(`titan-v1:${tier}:${cleanSeed}`);
  return `${prefix}${cleanSeed}-${sig}`;
}

/**
 * Edge & prefix format verifier for sk-titan-free-..., sk-titan-pro-..., sk-titan-agency-...
 */
export function verifyTitanLicenseKey(rawInput: string): TitanVerificationResult {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed || /^sk-titan-free-[a-z0-9_-]{3,}$/i.test(trimmed)) {
    const state = buildTitanStateForTier('free', trimmed || 'sk-titan-free-default', Date.now());
    return {
      valid: true,
      tier: 'free',
      message: 'Zero-Key / Free Mode active: 10 daily builds + rewarded ad refills.',
      state,
    };
  }

  if (/^sk-titan-agency-[a-z0-9_-]{6,}$/i.test(trimmed)) {
    const state = buildTitanStateForTier('agency', trimmed, Date.now());
    return {
      valid: true,
      tier: 'agency',
      message: 'Agency Unlimited Key verified ($199 / 750 SAR/mo): Unlimited builds, ads & watermarks removed.',
      state,
    };
  }

  if (/^sk-titan-pro-[a-z0-9_-]{6,}$/i.test(trimmed)) {
    const state = buildTitanStateForTier('pro', trimmed, Date.now());
    return {
      valid: true,
      tier: 'pro',
      message: 'Pro Unlimited Key verified ($79 / 295 SAR/mo): Unlimited builds, ads & watermarks removed.',
      state,
    };
  }

  const current = getTitanModeState();
  return {
    valid: false,
    tier: current.tier,
    message: 'Key must start with sk-titan-free-, sk-titan-pro-, or sk-titan-agency- followed by at least 6 characters.',
    state: current,
  };
}

let cachedState: TitanModeState | null = null;

function readStoredTitanState(): TitanModeState {
  if (typeof window === 'undefined') {
    return buildTitanStateForTier('free');
  }
  try {
    const raw = localStorage.getItem(TITAN_MODE_STORAGE_KEY);
    if (!raw) return buildTitanStateForTier('free');
    const parsed = JSON.parse(raw) as Partial<TitanModeState>;
    const tier: TitanLicenseTier =
      parsed.tier === 'agency' ? 'agency' : parsed.tier === 'pro' ? 'pro' : 'free';
    return buildTitanStateForTier(
      tier,
      typeof parsed.key === 'string' ? parsed.key : '',
      typeof parsed.verifiedAt === 'number' ? parsed.verifiedAt : null
    );
  } catch {
    return buildTitanStateForTier('free');
  }
}

function notifyTitanListeners(): void {
  titanModeListeners.forEach(fn => {
    try {
      fn();
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getTitanModeState(): TitanModeState {
  if (!cachedState) {
    cachedState = readStoredTitanState();
  }
  return cachedState;
}

export function activateTitanLicenseKey(rawKey: string): TitanVerificationResult {
  const result = verifyTitanLicenseKey(rawKey);
  if (!result.valid) return result;
  cachedState = result.state;
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(TITAN_MODE_STORAGE_KEY, JSON.stringify(result.state));
    }
  } catch {
    // ignore quota errors
  }
  notifyTitanListeners();
  return result;
}

export function resetTitanModeToFree(): TitanModeState {
  const freeState = buildTitanStateForTier('free', 'sk-titan-free-default', Date.now());
  cachedState = freeState;
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TITAN_MODE_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  notifyTitanListeners();
  return freeState;
}

export function isTitanUnlimitedActive(): boolean {
  return getTitanModeState().unlimited;
}

export function shouldStripAdsAndWatermarks(): boolean {
  return getTitanModeState().hideAdsAndWatermarks;
}

export function subscribeTitanMode(listener: () => void): () => void {
  titanModeListeners.add(listener);
  return () => {
    titanModeListeners.delete(listener);
  };
}

export const TitanModeGate = {
  getState: getTitanModeState,
  verifyKey: verifyTitanLicenseKey,
  activateKey: activateTitanLicenseKey,
  resetToFree: resetTitanModeToFree,
  issueKey: issueTitanLicenseKey,
  isUnlimited: isTitanUnlimitedActive,
  shouldStripAdsAndWatermarks,
  subscribe: subscribeTitanMode,
};

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).TitanModeGate = TitanModeGate;
}
