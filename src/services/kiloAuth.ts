// ---------------------------------------------------------------------------
// Kilo AI Gateway OAuth 2.1 PKCE + Fallback Personal API Key Auth Manager
// - Discovers Kilo OAuth 2.1 metadata dynamically
//   (https://api.kilo.ai/.well-known/oauth-protected-resource -> uts.kiloapps.io)
// - Performs secret-free PKCE S256 Authorization Code flow via popup
// - Supports secondary manual Kilo API key from https://app.kilo.ai
// - Falls back seamlessly to keyless Authorization: Bearer anonymous when signed out
// ---------------------------------------------------------------------------

export const KILO_OAUTH_STORAGE_KEY = 'endlock_kilo_oauth_session';
export const KILO_MANUAL_KEY_STORAGE_KEY = 'endlock_kilo_manual_key';
export const KILO_GATEWAY_SCOPE = 'kilo-gateway:inference';

const KILO_PROTECTED_RESOURCE_URL = 'https://api.kilo.ai/.well-known/oauth-protected-resource';
const KILO_DEFAULT_AUTH_SERVER = 'https://uts.kiloapps.io';

export interface KiloOAuthMetadata {
  resource: string;
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  revocation_endpoint?: string;
  scopes_supported?: string[];
}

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

function saveKiloOAuthSession(session: KiloOAuthSession): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(KILO_OAUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
  emitKiloAuthUpdate();
}

export function getStoredManualKiloKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (localStorage.getItem(KILO_MANUAL_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredManualKiloKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    throw new Error('Please paste a valid Kilo API key.');
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(KILO_MANUAL_KEY_STORAGE_KEY, trimmed);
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
    if (!isExpired || oauth.refreshToken) {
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

export async function discoverKiloOAuthMetadata(
  signal?: AbortSignal
): Promise<KiloOAuthMetadata> {
  // Prefer same-origin backend proxy first to avoid cross-origin caching/CORS hiccups
  try {
    const proxyRes = await fetch('/api/kilo/oauth-metadata', {
      method: 'GET',
      cache: 'no-store',
      signal,
    });
    if (proxyRes.ok) {
      const data = (await proxyRes.json()) as Partial<KiloOAuthMetadata>;
      if (data.authorization_endpoint && data.token_endpoint) {
        return {
          resource: data.resource || 'https://app.kilo.ai',
          issuer: data.issuer || KILO_DEFAULT_AUTH_SERVER,
          authorization_endpoint: data.authorization_endpoint,
          token_endpoint: data.token_endpoint,
          revocation_endpoint: data.revocation_endpoint,
          scopes_supported: data.scopes_supported,
        };
      }
    }
  } catch {
    // fall through to direct well-known discovery
  }

  let authServer = KILO_DEFAULT_AUTH_SERVER;
  let resource = 'https://app.kilo.ai';
  let scopesSupported = [KILO_GATEWAY_SCOPE];

  try {
    const protectedRes = await fetch(KILO_PROTECTED_RESOURCE_URL, { method: 'GET', signal });
    if (protectedRes.ok) {
      const protectedData = (await protectedRes.json()) as {
        resource?: string;
        authorization_servers?: string[];
        scopes_supported?: string[];
      };
      if (protectedData.resource?.startsWith('https://')) {
        resource = protectedData.resource;
      }
      if (protectedData.authorization_servers?.[0]?.startsWith('https://')) {
        authServer = protectedData.authorization_servers[0].replace(/\/+$/, '');
      }
      if (Array.isArray(protectedData.scopes_supported)) {
        scopesSupported = protectedData.scopes_supported.filter(s => typeof s === 'string');
      }
    }
  } catch {
    // use default authServer
  }

  try {
    const authRes = await fetch(`${authServer}/.well-known/oauth-authorization-server`, {
      method: 'GET',
      signal,
    });
    if (authRes.ok) {
      const meta = (await authRes.json()) as Partial<KiloOAuthMetadata>;
      return {
        resource,
        issuer: meta.issuer || authServer,
        authorization_endpoint: meta.authorization_endpoint || `${authServer}/authorize`,
        token_endpoint: meta.token_endpoint || `${authServer}/token`,
        revocation_endpoint: meta.revocation_endpoint || `${authServer}/revoke`,
        scopes_supported: scopesSupported,
      };
    }
  } catch {
    // fallback defaults
  }

  return {
    resource,
    issuer: authServer,
    authorization_endpoint: `${authServer}/authorize`,
    token_endpoint: `${authServer}/token`,
    revocation_endpoint: `${authServer}/revoke`,
    scopes_supported: scopesSupported,
  };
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

async function exchangeTokenViaProxyOrDirect(
  tokenEndpoint: string,
  payload: Record<string, string>
): Promise<TokenExchangeResponse> {
  // Try same-origin /api/kilo/token proxy first, then direct token_endpoint fallback
  try {
    const proxyRes = await fetch('/api/kilo/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token_endpoint: tokenEndpoint,
        ...payload,
      }),
    });
    const json = (await proxyRes.json().catch(() => ({}))) as TokenExchangeResponse;
    if (proxyRes.ok && json.access_token) {
      return json;
    }
    if (proxyRes.status !== 404 && proxyRes.status !== 405 && json.error) {
      throw new Error(json.error_description || json.error);
    }
  } catch (err) {
    if (err instanceof Error && !/fetch|network|404/i.test(err.message)) {
      throw err;
    }
  }

  const form = new URLSearchParams(payload);
  const directRes = await fetch(tokenEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: form.toString(),
  });
  const directJson = (await directRes.json().catch(() => ({}))) as TokenExchangeResponse;
  if (!directRes.ok || !directJson.access_token) {
    throw new Error(
      directJson.error_description ||
        directJson.error ||
        `Kilo token exchange failed (HTTP ${directRes.status}).`
    );
  }
  return directJson;
}

export async function ensureFreshKiloToken(): Promise<string> {
  const oauth = getStoredKiloOAuthSession();
  if (oauth?.accessToken) {
    const nearExpiry =
      typeof oauth.expiresAt === 'number' && oauth.expiresAt > 0 && Date.now() >= oauth.expiresAt - 60000;
    if (!nearExpiry) {
      return oauth.accessToken;
    }
    if (oauth.refreshToken && oauth.tokenEndpoint && oauth.clientId) {
      try {
        const refreshed = await exchangeTokenViaProxyOrDirect(oauth.tokenEndpoint, {
          grant_type: 'refresh_token',
          refresh_token: oauth.refreshToken,
          client_id: oauth.clientId,
        });
        if (refreshed.access_token) {
          saveKiloOAuthSession({
            ...oauth,
            accessToken: refreshed.access_token,
            refreshToken: refreshed.refresh_token || oauth.refreshToken,
            expiresAt:
              typeof refreshed.expires_in === 'number'
                ? Date.now() + refreshed.expires_in * 1000
                : oauth.expiresAt,
            scope: refreshed.scope || oauth.scope,
            accountLabel: decodeJwtDisplayLabel(refreshed.access_token) || oauth.accountLabel,
          });
          return refreshed.access_token;
        }
      } catch {
        // if refresh fails, clear expired session and fall back
        clearStoredKiloOAuthSession();
      }
    }
  }
  return getStoredManualKiloKey();
}

export async function signInWithKiloOAuth(): Promise<KiloAuthState> {
  if (typeof window === 'undefined') {
    throw new Error('Kilo sign-in must be started in the browser.');
  }

  const origin = window.location.origin;
  if (!origin.startsWith('https://')) {
    throw new Error(
      'Kilo OAuth 2.1 requires an HTTPS app URL for client metadata discovery. On http://localhost, please use a personal Kilo API key from app.kilo.ai below.'
    );
  }

  // Open popup synchronously inside user click handler to avoid popup blockers
  const width = 520;
  const height = 680;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
  const popup = window.open(
    'about:blank',
    'endlock_kilo_oauth',
    `width=${width},height=${height},left=${left},top=${top},popup=yes,resizable=yes,scrollbars=yes`
  );

  if (!popup) {
    throw new Error('Sign-in popup was blocked by your browser. Please allow popups and retry.');
  }

  try {
    const [metadata, pkce] = await Promise.all([discoverKiloOAuthMetadata(), generatePkcePair()]);
    const state = generateRandomUrlSafeString(24);
    const clientId = `${origin}/api/kilo/client-metadata.json`;
    const redirectUri = `${origin}/auth-callback.html`;

    const authUrl = new URL(metadata.authorization_endpoint);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('scope', KILO_GATEWAY_SCOPE);
    authUrl.searchParams.set('code_challenge', pkce.challenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('state', state);

    popup.location.href = authUrl.toString();

    const { code } = await new Promise<{ code: string }>((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        window.removeEventListener('message', onMessage);
        clearInterval(pollTimer);
        clearTimeout(timeoutTimer);
      };

      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        cleanup();
        fn();
      };

      const onMessage = (event: MessageEvent) => {
        if (event.origin !== origin) return;
        if (event.source !== popup) return;
        const data = event.data as {
          type?: string;
          code?: string;
          state?: string;
          error?: string;
        } | null;
        if (!data || typeof data !== 'object') return;

        if (data.type === 'OAUTH_AUTH_ERROR') {
          finish(() => reject(new Error(data.error || 'Kilo sign-in was cancelled.')));
          return;
        }

        if (data.type === 'OAUTH_PKCE_CODE') {
          if (data.state !== state || !data.code) {
            finish(() => reject(new Error('Invalid OAuth state received. Please try again.')));
            return;
          }
          finish(() => resolve({ code: data.code! }));
        }
      };

      const pollTimer = window.setInterval(() => {
        if (popup.closed) {
          finish(() => reject(new Error('Kilo sign-in popup was closed before completion.')));
        }
      }, 450);

      const timeoutTimer = window.setTimeout(() => {
        try {
          if (!popup.closed) popup.close();
        } catch {
          // ignore
        }
        finish(() => reject(new Error('Kilo sign-in timed out. Please try again.')));
      }, 180000);

      window.addEventListener('message', onMessage);
    });

    const tokenRes = await exchangeTokenViaProxyOrDirect(metadata.token_endpoint, {
      grant_type: 'authorization_code',
      code,
      code_verifier: pkce.verifier,
      redirect_uri: redirectUri,
      client_id: clientId,
    });

    if (!tokenRes.access_token) {
      throw new Error('Kilo did not return an access token.');
    }

    const session: KiloOAuthSession = {
      accessToken: tokenRes.access_token,
      refreshToken: tokenRes.refresh_token,
      expiresAt:
        typeof tokenRes.expires_in === 'number'
          ? Date.now() + tokenRes.expires_in * 1000
          : undefined,
      scope: tokenRes.scope || KILO_GATEWAY_SCOPE,
      accountLabel: decodeJwtDisplayLabel(tokenRes.access_token) || 'Kilo Account',
      connectedAt: Date.now(),
      tokenEndpoint: metadata.token_endpoint,
      revocationEndpoint: metadata.revocation_endpoint,
      clientId,
    };

    saveKiloOAuthSession(session);
    return getKiloAuthState();
  } catch (err) {
    try {
      if (!popup.closed) popup.close();
    } catch {
      // ignore
    }
    throw err;
  }
}

function clearStoredKiloOAuthSession(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(KILO_OAUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  emitKiloAuthUpdate();
}

export async function signOutKiloOAuth(): Promise<void> {
  const existing = getStoredKiloOAuthSession();
  clearStoredKiloOAuthSession();

  if (existing?.revocationEndpoint && existing.accessToken && existing.clientId) {
    try {
      const form = new URLSearchParams({
        token: existing.accessToken,
        client_id: existing.clientId,
      });
      await fetch(existing.revocationEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
    } catch {
      // best-effort revocation only
    }
  }
}
