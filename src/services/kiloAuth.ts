// ---------------------------------------------------------------------------
// Kado (https://kado.so) PKCE OAuth 2.0 Same-Tab Auth Manager
// - 1,000 free requests/day per end-user (Google / GitHub sign-in via Kado)
// - Secret-free public-client PKCE (S256), zero server AI keys or proxies
// - Redirects in the same tab to https://kado.so/oauth/authorize and returns
//   to window.location.origin + '/'
// - Exchanges & refreshes tokens directly at https://api.kado.so/oauth/token
//   (CORS-enabled) and stores user tokens locally in localStorage
// ---------------------------------------------------------------------------

export const KADO_AUTHORIZE_URL = 'https://kado.so/oauth/authorize';
export const KADO_TOKEN_URL = 'https://api.kado.so/oauth/token';
export const KADO_REVOKE_URL = 'https://api.kado.so/oauth/revoke';
export const KADO_API_URL = 'https://api.kado.so/v1/chat/completions';
export const KADO_DASHBOARD_URL = 'https://kado.so';
export const KADO_MODEL_ID = 'kado';
export const KADO_SCOPE = 'llm:inference';

export const KADO_OAUTH_STORAGE_KEY = 'endlock_kado_oauth_session_v1';
export const KADO_APP_ID_STORAGE_KEY = 'endlock_kado_app_id_v1';
export const KADO_PKCE_PENDING_STORAGE_KEY = 'endlock_kado_pkce_pending_v1';
export const KADO_SYNC_STORAGE_KEY = 'endlock_kado_sync_v1';

const PKCE_PENDING_TTL_MS = 10 * 60 * 1000;
const TOKEN_REQUEST_TIMEOUT_MS = 10_000;
const KADO_APP_ID_RE = /^[A-Za-z0-9_-]{4,128}$/;

const LEGACY_KILO_STORAGE_KEYS = [
  'endlock_kilo_oauth_session',
  'endlock_kilo_manual_key',
  'endlock_kilo_token',
  'kilo_api_key',
  'endlock_kilo_pkce_pending_v1',
  'endlock_kilo_status_v1',
  'endlock_kilo_sync_v1',
];

export interface KadoOAuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  scope?: string;
  appId?: string;
  accountLabel?: string;
  connectedAt: number;
}

export interface KadoAuthState {
  connected: boolean;
  token: string;
  appId: string;
  accountLabel?: string;
  scope?: string;
  maskedToken?: string;
  expiresAt?: number;
}

interface PendingPkceState {
  state: string;
  codeVerifier: string;
  clientId: string;
  redirectUri: string;
  createdAt: number;
}

interface TokenExchangeResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

export type KadoOAuthCallbackResult =
  | { status: 'none' }
  | { status: 'success'; state: KadoAuthState }
  | { status: 'error'; error: string };

const kadoAuthListeners = new Set<() => void>();
let callbackInFlight: Promise<KadoOAuthCallbackResult> | null = null;
let refreshInFlight: Promise<string | null> | null = null;

function purgeLegacyKiloStorage(): void {
  if (typeof window === 'undefined') return;
  for (const key of LEGACY_KILO_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
    try {
      sessionStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}

export function subscribeKadoAuthUpdates(listener: () => void): () => void {
  kadoAuthListeners.add(listener);
  return () => {
    kadoAuthListeners.delete(listener);
  };
}

function emitKadoAuthUpdate(): void {
  for (const listener of kadoAuthListeners) {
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

function maskEmailLabel(email: string): string {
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
    if (candidate.includes('@')) return maskEmailLabel(candidate);
    return candidate.length > 24 ? `${candidate.slice(0, 12)}…` : candidate;
  } catch {
    return undefined;
  }
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateRandomUrlSafeString(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function generatePkcePair(): Promise<{ verifier: string; challenge: string }> {
  const verifier = generateRandomUrlSafeString(48);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64UrlEncode(new Uint8Array(digest));
  return { verifier, challenge };
}

function constantTimeEquals(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export function getEnvKadoAppId(): string {
  try {
    const raw = (import.meta.env?.VITE_KADO_APP_ID as string | undefined) || '';
    const trimmed = raw.trim();
    return KADO_APP_ID_RE.test(trimmed) ? trimmed : '';
  } catch {
    return '';
  }
}

export function getConfiguredKadoAppId(): string {
  const fromEnv = getEnvKadoAppId();
  if (fromEnv) return fromEnv;
  if (typeof window === 'undefined') return '';
  try {
    const stored = (localStorage.getItem(KADO_APP_ID_STORAGE_KEY) || '').trim();
    return KADO_APP_ID_RE.test(stored) ? stored : '';
  } catch {
    return '';
  }
}

export function isKadoAppIdValid(raw: string): boolean {
  return KADO_APP_ID_RE.test(raw.trim());
}

export function setConfiguredKadoAppId(rawAppId: string): string {
  const trimmed = rawAppId.trim();
  if (!trimmed) {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(KADO_APP_ID_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    }
    emitKadoAuthUpdate();
    return '';
  }
  if (!KADO_APP_ID_RE.test(trimmed)) {
    throw new Error('Enter a valid public Kado App ID (for example: app_...).');
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(KADO_APP_ID_STORAGE_KEY, trimmed);
    } catch {
      // ignore storage errors
    }
  }
  emitKadoAuthUpdate();
  return trimmed;
}

function clearPendingPkceState(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(KADO_PKCE_PENDING_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function consumePendingPkceState(): PendingPkceState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(KADO_PKCE_PENDING_STORAGE_KEY);
    sessionStorage.removeItem(KADO_PKCE_PENDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingPkceState>;
    if (
      !parsed ||
      typeof parsed.state !== 'string' ||
      typeof parsed.codeVerifier !== 'string' ||
      typeof parsed.clientId !== 'string' ||
      typeof parsed.redirectUri !== 'string' ||
      typeof parsed.createdAt !== 'number'
    ) {
      return null;
    }
    return parsed as PendingPkceState;
  } catch {
    clearPendingPkceState();
    return null;
  }
}

export function getStoredKadoSession(): KadoOAuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(KADO_OAUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<KadoOAuthSession>;
    if (!parsed || typeof parsed.accessToken !== 'string' || !parsed.accessToken.trim()) {
      return null;
    }
    return parsed as KadoOAuthSession;
  } catch {
    return null;
  }
}

export function getKadoAuthState(): KadoAuthState {
  const configuredAppId = getConfiguredKadoAppId();
  const session = getStoredKadoSession();
  if (session?.accessToken) {
    const isExpired =
      typeof session.expiresAt === 'number' &&
      session.expiresAt > 0 &&
      Date.now() >= session.expiresAt;
    if (!isExpired || Boolean(session.refreshToken)) {
      const safeLabel = session.accountLabel
        ? session.accountLabel.includes('@')
          ? maskEmailLabel(session.accountLabel)
          : session.accountLabel
        : 'Kado Account';
      return {
        connected: true,
        token: session.accessToken,
        appId: session.appId || configuredAppId,
        accountLabel: safeLabel,
        scope: session.scope || KADO_SCOPE,
        maskedToken: maskTokenTail(session.accessToken),
        expiresAt: session.expiresAt,
      };
    }
  }
  return {
    connected: false,
    token: '',
    appId: configuredAppId,
  };
}

export function getActiveKadoToken(): string {
  return getKadoAuthState().token;
}

function saveKadoSession(session: KadoOAuthSession): KadoAuthState {
  purgeLegacyKiloStorage();
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(KADO_OAUTH_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // ignore storage errors
    }
  }
  emitKadoAuthUpdate();
  return getKadoAuthState();
}

async function exchangeKadoToken(payload: Record<string, string>): Promise<TokenExchangeResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), TOKEN_REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(KADO_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams(payload).toString(),
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => ({}))) as TokenExchangeResponse;
    if (res.ok && json.access_token) {
      return json;
    }
    throw new Error(
      json.error_description ||
        json.error ||
        `Kado token exchange failed (HTTP ${res.status}).`
    );
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Kado sign-in timed out. Please try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function startKadoOAuthRedirect(overrideAppId?: string): Promise<void> {
  if (typeof window === 'undefined') {
    throw new Error('Kado sign-in must be started in the browser.');
  }

  const candidateAppId = (overrideAppId ?? getConfiguredKadoAppId()).trim();
  if (!candidateAppId) {
    throw new Error(
      'Kado App ID is not configured yet. Set VITE_KADO_APP_ID or enter your public Kado App ID (app_...) from kado.so.'
    );
  }
  if (!KADO_APP_ID_RE.test(candidateAppId)) {
    throw new Error('Enter a valid public Kado App ID (for example: app_...).');
  }
  if (overrideAppId && !getEnvKadoAppId()) {
    setConfiguredKadoAppId(candidateAppId);
  }

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Your browser does not support Web Crypto PKCE (SHA-256) in this context.');
  }

  const { verifier, challenge } = await generatePkcePair();
  const state = generateRandomUrlSafeString(32);
  const redirectUri = `${window.location.origin}/`;

  const pending: PendingPkceState = {
    state,
    codeVerifier: verifier,
    clientId: candidateAppId,
    redirectUri,
    createdAt: Date.now(),
  };

  try {
    sessionStorage.setItem(KADO_PKCE_PENDING_STORAGE_KEY, JSON.stringify(pending));
  } catch {
    throw new Error(
      'Unable to save sign-in session state in sessionStorage. Please enable site storage and try again.'
    );
  }

  const authUrl = new URL(KADO_AUTHORIZE_URL);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', candidateAppId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('scope', KADO_SCOPE);
  authUrl.searchParams.set('state', state);

  window.location.assign(authUrl.toString());
}

export function hasPendingKadoOAuthCallbackParams(): boolean {
  if (typeof window === 'undefined') return false;
  if (callbackInFlight) return true;
  try {
    const params = new URLSearchParams(window.location.search);
    const hasCode = params.has('code');
    const hasError = params.has('error');
    if (!hasCode && !hasError) return false;
    if (params.has('state')) return true;
    return Boolean(sessionStorage.getItem(KADO_PKCE_PENDING_STORAGE_KEY));
  } catch {
    return false;
  }
}

export async function handleKadoOAuthCallback(): Promise<KadoOAuthCallbackResult> {
  if (typeof window === 'undefined') return { status: 'none' };
  if (callbackInFlight) return callbackInFlight;

  callbackInFlight = (async (): Promise<KadoOAuthCallbackResult> => {
    purgeLegacyKiloStorage();

    const currentUrl = new URL(window.location.href);
    const params = currentUrl.searchParams;
    const code = params.get('code')?.trim() || '';
    const incomingState = params.get('state')?.trim() || '';
    const error = params.get('error')?.trim() || '';
    const errorDescription = params.get('error_description')?.trim() || '';

    let hasStoredPending = false;
    try {
      hasStoredPending = Boolean(sessionStorage.getItem(KADO_PKCE_PENDING_STORAGE_KEY));
    } catch {
      hasStoredPending = false;
    }

    if ((!code && !error) || (!incomingState && !hasStoredPending)) {
      return { status: 'none' };
    }

    const cleanUrl = new URL(currentUrl.toString());
    for (const key of ['code', 'state', 'error', 'error_description', 'iss', 'session_state']) {
      cleanUrl.searchParams.delete(key);
    }
    const cleanTarget = `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}` || '/';
    try {
      window.history.replaceState(window.history.state, document.title, cleanTarget);
    } catch {
      // ignore history errors
    }

    const pending = consumePendingPkceState();

    if (error) {
      const msg =
        error === 'access_denied'
          ? 'Kado sign-in was cancelled.'
          : (errorDescription || `Kado sign-in error: ${error}`).slice(0, 240);
      return { status: 'error', error: msg };
    }

    if (
      !pending ||
      !incomingState ||
      Date.now() - pending.createdAt > PKCE_PENDING_TTL_MS ||
      pending.redirectUri !== `${window.location.origin}/` ||
      !constantTimeEquals(pending.state, incomingState)
    ) {
      return {
        status: 'error',
        error: 'Your Kado sign-in session could not be verified. Please click Continue with Kado again.',
      };
    }

    try {
      const tokenRes = await exchangeKadoToken({
        grant_type: 'authorization_code',
        client_id: pending.clientId,
        redirect_uri: pending.redirectUri,
        code,
        code_verifier: pending.codeVerifier,
      });

      if (!tokenRes.access_token) {
        return {
          status: 'error',
          error: 'Kado did not return an access token. Please try again.',
        };
      }

      const accessToken = tokenRes.access_token.trim();
      const refreshToken =
        typeof tokenRes.refresh_token === 'string' && tokenRes.refresh_token.trim()
          ? tokenRes.refresh_token.trim()
          : undefined;
      const expiresAt =
        typeof tokenRes.expires_in === 'number' && tokenRes.expires_in > 0
          ? Date.now() + tokenRes.expires_in * 1000
          : undefined;

      const nextState = saveKadoSession({
        accessToken,
        refreshToken,
        expiresAt,
        scope:
          typeof tokenRes.scope === 'string' && tokenRes.scope.trim()
            ? tokenRes.scope.trim()
            : KADO_SCOPE,
        appId: pending.clientId,
        accountLabel: decodeJwtDisplayLabel(accessToken) || 'Kado Account',
        connectedAt: Date.now(),
      });

      return { status: 'success', state: nextState };
    } catch (err) {
      return {
        status: 'error',
        error:
          err instanceof Error && err.message.trim()
            ? err.message.trim().slice(0, 240)
            : 'Could not complete Kado sign-in. Please try again.',
      };
    }
  })();

  try {
    return await callbackInFlight;
  } finally {
    callbackInFlight = null;
  }
}

async function performKadoTokenRefresh(session: KadoOAuthSession): Promise<string | null> {
  if (!session.refreshToken || typeof window === 'undefined') return null;
  const clientId = session.appId || getConfiguredKadoAppId();
  if (!clientId) {
    clearStoredKadoSession();
    return null;
  }
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async (): Promise<string | null> => {
    try {
      const refreshed = await exchangeKadoToken({
        grant_type: 'refresh_token',
        client_id: clientId,
        refresh_token: session.refreshToken!,
      });
      if (!refreshed.access_token) {
        clearStoredKadoSession();
        return null;
      }
      const nextAccess = refreshed.access_token.trim();
      const nextRefresh =
        typeof refreshed.refresh_token === 'string' && refreshed.refresh_token.trim()
          ? refreshed.refresh_token.trim()
          : session.refreshToken;
      saveKadoSession({
        ...session,
        accessToken: nextAccess,
        refreshToken: nextRefresh,
        expiresAt:
          typeof refreshed.expires_in === 'number' && refreshed.expires_in > 0
            ? Date.now() + refreshed.expires_in * 1000
            : session.expiresAt,
        scope:
          typeof refreshed.scope === 'string' && refreshed.scope.trim()
            ? refreshed.scope.trim()
            : session.scope,
        appId: clientId,
        accountLabel: decodeJwtDisplayLabel(nextAccess) || session.accountLabel || 'Kado Account',
        connectedAt: Date.now(),
      });
      return nextAccess;
    } catch {
      clearStoredKadoSession();
      return null;
    }
  })();

  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

export async function ensureFreshKadoToken(forceRefresh = false): Promise<string> {
  const session = getStoredKadoSession();
  if (session?.accessToken) {
    const nearExpiry =
      typeof session.expiresAt === 'number' &&
      session.expiresAt > 0 &&
      Date.now() >= session.expiresAt - 60_000;
    if (!forceRefresh && !nearExpiry) {
      return session.accessToken;
    }
    if (session.refreshToken) {
      const refreshed = await performKadoTokenRefresh(session);
      if (refreshed) return refreshed;
    } else if (nearExpiry || forceRefresh) {
      clearStoredKadoSession();
    }
  }
  return '';
}

export function clearStoredKadoSession(): void {
  clearPendingPkceState();
  purgeLegacyKiloStorage();
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(KADO_OAUTH_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  emitKadoAuthUpdate();
}

export async function signOutKado(): Promise<void> {
  const existing = getStoredKadoSession();
  clearStoredKadoSession();

  const clientId = existing?.appId || getConfiguredKadoAppId();
  if (typeof window !== 'undefined' && existing?.refreshToken && clientId) {
    try {
      await fetch(KADO_REVOKE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          token: existing.refreshToken,
          client_id: clientId,
        }).toString(),
        keepalive: true,
      });
    } catch {
      // best-effort revocation only
    }
  }
}

// Compatibility stub kept strictly so untouched external callers continue to compile
// without ever forwarding a user's Kado token to a removed third-party endpoint.
export function getActiveKiloToken(): string {
  return '';
}
