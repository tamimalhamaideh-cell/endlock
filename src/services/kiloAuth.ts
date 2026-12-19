// ---------------------------------------------------------------------------
// Kilo AI Gateway Device Authorization & Personal API Key Auth Manager
// - Uses same-origin /api/kilo/device-auth relay (no custom client_id redirect)
// - Stores user-provided Kilo tokens locally in localStorage
// - Syncs endlock_kilo_manual_key, endlock_kilo_token, and kilo_api_key aliases
// ---------------------------------------------------------------------------

export const KILO_OAUTH_STORAGE_KEY = 'endlock_kilo_oauth_session';
export const KILO_MANUAL_KEY_STORAGE_KEY = 'endlock_kilo_manual_key';
export const KILO_TOKEN_STORAGE_KEY = 'endlock_kilo_token';
export const KILO_API_KEY_ALIAS_STORAGE_KEY = 'kilo_api_key';
export const KILO_GATEWAY_SCOPE = 'kilo-gateway:inference';
export const KILO_DEVICE_AUTH_RELAY_URL = '/api/kilo/device-auth';

export interface KiloOAuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  scope?: string;
  accountLabel?: string;
  connectedAt: number;
  tokenEndpoint?: string;
  revocationEndpoint?: string;
  clientId?: string;
}

export interface KiloAuthState {
  mode: 'oauth' | 'apikey' | 'anonymous';
  token: string;
  accountLabel?: string;
  scope?: string;
  maskedKey?: string;
  expiresAt?: number;
}

const kiloAuthListeners = new Set<() => void>();

export function subscribeKiloAuthUpdates(listener: () => void): () => void {
  kiloAuthListeners.add(listener);
  return () => {
    kiloAuthListeners.delete(listener);
  };
}

function emitKiloAuthUpdate(): void {
  for (const listener of kiloAuthListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

function maskTokenTail(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••••••';
  return `••••••••${trimmed.slice(-4)}`;
}

function maskKiloEmailLabel(email: string): string {
  const atIdx = email.indexOf('@');
  if (atIdx <= 0) return email;
  const local = email.slice(0, atIdx).trim();
  const domain = email.slice(atIdx + 1).trim();
  if (!local || !domain) return email;
  const dots = local.includes('*')
    ? '.........'
    : '.'.repeat(Math.min(Math.max(local.length, 3), 9));
  return `${dots}@${domain}`;
}

function decodeJwtDisplayLabel(token: string): string | undefined {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return undefined;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(padLen);
    const json = JSON.parse(atob(padded)) as {
      email?: unknown;
      preferred_username?: unknown;
      name?: unknown;
      sub?: unknown;
    };
    const candidate =
      (typeof json.email === 'string' && json.email.trim()) ||
      (typeof json.preferred_username === 'string' && json.preferred_username.trim()) ||
      (typeof json.name === 'string' && json.name.trim()) ||
      (typeof json.sub === 'string' && json.sub.trim()) ||
      '';
    if (!candidate) return undefined;
    if (candidate.includes('@')) {
      return maskKiloEmailLabel(candidate);
    }
    return candidate.length > 24 ? `${candidate.slice(0, 12)}…` : candidate;
  } catch {
    return undefined;
  }
}

export function getStoredKiloOAuthSession(): KiloOAuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(KILO_OAUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<KiloOAuthSession>;
    if (!parsed || typeof parsed.accessToken !== 'string' || !parsed.accessToken.trim()) {
      return null;
    }
    return parsed as KiloOAuthSession;
  } catch {
    return null;
  }
}

export function getStoredManualKiloKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (
      localStorage.getItem(KILO_MANUAL_KEY_STORAGE_KEY) ||
      localStorage.getItem(KILO_TOKEN_STORAGE_KEY) ||
      localStorage.getItem(KILO_API_KEY_ALIAS_STORAGE_KEY) ||
      ''
    ).trim();
  } catch {
    return '';
  }
}

export function setStoredManualKiloKey(rawKey: string): string {
  const trimmed = rawKey.trim().replace(/^Bearer\s+/i, '').trim();
  if (!trimmed) {
    throw new Error('Please paste a valid Kilo API key.');
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(KILO_MANUAL_KEY_STORAGE_KEY, trimmed);
      localStorage.setItem(KILO_TOKEN_STORAGE_KEY, trimmed);
      localStorage.setItem(KILO_API_KEY_ALIAS_STORAGE_KEY, trimmed);
    } catch {
      // ignore storage errors
    }
  }
  emitKiloAuthUpdate();
  return trimmed;
}

export function clearStoredManualKiloKey(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(KILO_MANUAL_KEY_STORAGE_KEY);
      localStorage.removeItem(KILO_TOKEN_STORAGE_KEY);
      localStorage.removeItem(KILO_API_KEY_ALIAS_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  emitKiloAuthUpdate();
}

export function getKiloAuthState(): KiloAuthState {
  const oauth = getStoredKiloOAuthSession();
  if (oauth?.accessToken) {
    const isExpired =
      typeof oauth.expiresAt === 'number' && oauth.expiresAt > 0 && Date.now() >= oauth.expiresAt;
    if (!isExpired) {
      const safeAccountLabel = oauth.accountLabel
        ? oauth.accountLabel.includes('@')
          ? maskKiloEmailLabel(oauth.accountLabel)
          : oauth.accountLabel
        : 'Kilo Account';
      return {
        mode: 'oauth',
        token: oauth.accessToken,
        accountLabel: safeAccountLabel,
        scope: oauth.scope || KILO_GATEWAY_SCOPE,
        maskedKey: maskTokenTail(oauth.accessToken),
        expiresAt: oauth.expiresAt,
      };
    }
  }

  const manualKey = getStoredManualKiloKey();
  if (manualKey) {
    return {
      mode: 'apikey',
      token: manualKey,
      accountLabel: 'Personal Kilo API Key',
      maskedKey: maskTokenTail(manualKey),
    };
  }

  return {
    mode: 'anonymous',
    token: '',
  };
}

export function getActiveKiloToken(): string {
  const state = getKiloAuthState();
  return state.token;
}

export function saveKiloDeviceTokenSession(
  rawToken: string,
  accountLabel?: string,
  expiresAt?: number
): KiloAuthState {
  const trimmed = rawToken.trim().replace(/^Bearer\s+/i, '').trim();
  if (!trimmed) {
    throw new Error('Kilo did not return a valid access token.');
  }

  const normalizedLabel = accountLabel?.trim() || '';
  const safeLabel = normalizedLabel
    ? normalizedLabel.includes('@')
      ? maskKiloEmailLabel(normalizedLabel)
      : normalizedLabel
    : decodeJwtDisplayLabel(trimmed) || 'Kilo Account';

  const session: KiloOAuthSession = {
    accessToken: trimmed,
    expiresAt: typeof expiresAt === 'number' && expiresAt > 0 ? expiresAt : undefined,
    scope: KILO_GATEWAY_SCOPE,
    accountLabel: safeLabel,
    connectedAt: Date.now(),
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(KILO_OAUTH_STORAGE_KEY, JSON.stringify(session));
      localStorage.setItem(KILO_TOKEN_STORAGE_KEY, trimmed);
      localStorage.setItem(KILO_API_KEY_ALIAS_STORAGE_KEY, trimmed);
    } catch {
      // ignore storage errors
    }
  }

  emitKiloAuthUpdate();
  return getKiloAuthState();
}

export async function ensureFreshKiloToken(): Promise<string> {
  const oauth = getStoredKiloOAuthSession();
  if (oauth?.accessToken) {
    const isExpired =
      typeof oauth.expiresAt === 'number' && oauth.expiresAt > 0 && Date.now() >= oauth.expiresAt;
    if (!isExpired) {
      return oauth.accessToken;
    }
    clearStoredKiloOAuthSession();
  }
  return getStoredManualKiloKey();
}

export async function signInWithKiloOAuth(): Promise<KiloAuthState> {
  throw new Error(
    'Legacy Kilo OAuth 2.1 redirect has been replaced. Use Connect Kilo AI (device code) or paste your free Kilo token from app.kilo.ai/profile.'
  );
}

export function clearStoredKiloOAuthSession(): void {
  const existing = getStoredKiloOAuthSession();
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(KILO_OAUTH_STORAGE_KEY);
      if (existing?.accessToken) {
        if (localStorage.getItem(KILO_TOKEN_STORAGE_KEY)?.trim() === existing.accessToken) {
          localStorage.removeItem(KILO_TOKEN_STORAGE_KEY);
        }
        if (localStorage.getItem(KILO_API_KEY_ALIAS_STORAGE_KEY)?.trim() === existing.accessToken) {
          localStorage.removeItem(KILO_API_KEY_ALIAS_STORAGE_KEY);
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  emitKiloAuthUpdate();
}

export async function signOutKiloOAuth(): Promise<void> {
  clearStoredKiloOAuthSession();
}
