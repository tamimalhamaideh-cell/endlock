// ============================================================================
// Browser-Native OpenRouter OAuth 2.0 PKCE & Zero-Key Free Model Engine
// Security boundaries:
// - Runs strictly in the parent Studio shell window (never inside about:srcdoc
//   game/app preview iframes).
// - Zero backend secrets required: each user receives their own personal
//   sk-or-v1-... token directly via PKCE (50 free requests/day per account).
// ============================================================================

export const OPENROUTER_AUTH_URL = 'https://openrouter.ai/auth';
export const OPENROUTER_KEY_EXCHANGE_URL = 'https://openrouter.ai/api/v1/auth/keys';
export const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';

export const OPENROUTER_FREE_WATERFALL_MODELS = [
  'openrouter/free',
  'z-ai/glm-5.3:free',
  'deepseek/deepseek-chat',
] as const;

export const STUDIO_OPENROUTER_KEY_STORAGE = 'studio_openrouter_key';
export const OPENROUTER_KEY_UPDATED_EVENT = 'endlock:openrouter-key-updated';

const PKCE_VERIFIER_SESSION_KEY = 'endlock_or_pkce_verifier';
const PKCE_VERIFIER_POPUP_BRIDGE_KEY = 'endlock_or_pkce_verifier_bridge';
const PKCE_VERIFIER_TTL_MS = 10 * 60 * 1000;

export const OPENROUTER_SIGNIN_REQUIRED_MESSAGE =
  'Sign in with Email to Start Building (50 Free Builds/Day)';

export class OpenRouterAuthRequiredError extends Error {
  readonly code = 'OPENROUTER_AUTH_REQUIRED';
  constructor(message = OPENROUTER_SIGNIN_REQUIRED_MESSAGE) {
    super(message);
    this.name = 'OpenRouterAuthRequiredError';
  }
}

export function sanitizeAsciiHeaderValue(raw: string): string {
  return String(raw || '').replace(/[^\x20-\x7E]/g, '').trim();
}

export function buildCleanHeaders(
  rawHeaders: Record<string, string | undefined | null>
): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [rawName, rawVal] of Object.entries(rawHeaders || {})) {
    if (rawVal === undefined || rawVal === null) continue;
    const cleanName = String(rawName || '').replace(/[^\x21-\x7E]/g, '').trim();
    const cleanValue = String(rawVal).replace(/[^\x20-\x7E]/g, '').trim();
    if (cleanName && cleanValue) {
      clean[cleanName] = cleanValue;
    }
  }
  return clean;
}

export function normalizeOpenRouterKey(raw: string): string {
  const withoutBearer = String(raw || '')
    .trim()
    .replace(/^["'\u201C\u201D\u2018\u2019]+|["'\u201C\u201D\u2018\u2019]+$/g, '')
    .trim()
    .replace(/^Bearer\s+/i, '');
  const asciiOnly = withoutBearer
    .replace(/[^\x21-\x7E]/g, '')
    .replace(/^["']+|["']+$/g, '')
    .replace(/^Bearer(?=[a-zA-Z0-9_])/i, '');
  if (!asciiOnly || /^(?:MY_OPENROUTER_KEY|YOUR_OPENROUTER_KEY|PLACEHOLDER)$/i.test(asciiOnly)) {
    return '';
  }
  return asciiOnly;
}

export function sanitizeStoredOpenRouterKeyOnLoad(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(STUDIO_OPENROUTER_KEY_STORAGE);
    if (raw !== null) {
      const cleaned = normalizeOpenRouterKey(raw);
      if (!cleaned) {
        localStorage.removeItem(STUDIO_OPENROUTER_KEY_STORAGE);
      } else if (cleaned !== raw) {
        localStorage.setItem(STUDIO_OPENROUTER_KEY_STORAGE, cleaned);
      }
    }
  } catch {
    // ignore storage errors
  }
}

if (typeof window !== 'undefined') {
  sanitizeStoredOpenRouterKeyOnLoad();
}

export function getStudioOpenRouterKey(): string {
  sanitizeStoredOpenRouterKeyOnLoad();
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = normalizeOpenRouterKey(
        localStorage.getItem(STUDIO_OPENROUTER_KEY_STORAGE) || ''
      );
      if (stored) return stored;
    }
  } catch {
    // ignore storage errors
  }
  return '';
}

export function isOpenRouterConnected(): boolean {
  return Boolean(getStudioOpenRouterKey());
}

export function saveStudioOpenRouterKey(rawKey: string): string {
  const cleaned = normalizeOpenRouterKey(rawKey);
  if (!cleaned) {
    throw new Error('OpenRouter did not return a valid session token.');
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STUDIO_OPENROUTER_KEY_STORAGE, cleaned);
  }
  notifyOpenRouterKeyChanged(true);
  return cleaned;
}

export function clearStudioOpenRouterKey(): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(STUDIO_OPENROUTER_KEY_STORAGE);
      localStorage.removeItem(PKCE_VERIFIER_POPUP_BRIDGE_KEY);
    } catch {
      // ignore
    }
  }
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.removeItem(PKCE_VERIFIER_SESSION_KEY);
    } catch {
      // ignore
    }
  }
  notifyOpenRouterKeyChanged(false);
}

export function maskOpenRouterKey(rawKey: string): string {
  const k = normalizeOpenRouterKey(rawKey);
  if (!k) return '';
  if (k.length <= 12) return 'sk-or-••••';
  return `${k.slice(0, 9)}••••••${k.slice(-4)}`;
}

export function notifyOpenRouterKeyChanged(connected: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(OPENROUTER_KEY_UPDATED_EVENT, { detail: { connected } })
    );
  } catch {
    // ignore
  }
}

export function isOpenRouterAuthError(msg: string): boolean {
  return /OPENROUTER_AUTH_REQUIRED|Sign in with Email|Continue With Email|studio_openrouter_key|OpenRouter HTTP 40[13]|User not found|No auth credentials found|Authorization required|session expired.*sign in/i.test(
    String(msg || '')
  );
}

// ---------------------------------------------------------------------------
// OAuth 2.0 PKCE Cryptography (Web Crypto API)
// ---------------------------------------------------------------------------

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generatePkceCodeVerifier(byteLength = 32): string {
  const bytes = new Uint8Array(Math.max(32, Math.min(64, byteLength)));
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return toBase64Url(bytes);
}

export async function derivePkceCodeChallenge(codeVerifier: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(codeVerifier);
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
  if (!subtle) {
    throw new Error('Web Crypto SHA-256 is unavailable in this browser.');
  }
  const digest = await subtle.digest('SHA-256', data);
  return toBase64Url(new Uint8Array(digest));
}

export function buildOpenRouterAuthorizeUrl(params: {
  callbackUrl: string;
  codeChallenge: string;
}): string {
  const url = new URL(OPENROUTER_AUTH_URL);
  url.searchParams.set('callback_url', params.callbackUrl);
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

function storePkceVerifier(verifier: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(PKCE_VERIFIER_SESSION_KEY, verifier);
    }
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        PKCE_VERIFIER_POPUP_BRIDGE_KEY,
        JSON.stringify({ verifier, expiresAt: Date.now() + PKCE_VERIFIER_TTL_MS })
      );
    }
  } catch {
    // ignore
  }
}

function readStoredPkceVerifier(): string {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const v = sessionStorage.getItem(PKCE_VERIFIER_SESSION_KEY);
      if (v) return v;
    }
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(PKCE_VERIFIER_POPUP_BRIDGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { verifier?: unknown; expiresAt?: unknown };
        if (
          typeof parsed?.verifier === 'string' &&
          parsed.verifier &&
          typeof parsed.expiresAt === 'number' &&
          parsed.expiresAt > Date.now()
        ) {
          return parsed.verifier;
        }
        localStorage.removeItem(PKCE_VERIFIER_POPUP_BRIDGE_KEY);
      }
    }
  } catch {
    // ignore
  }
  return '';
}

function clearStoredPkceVerifier(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(PKCE_VERIFIER_SESSION_KEY);
    }
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(PKCE_VERIFIER_POPUP_BRIDGE_KEY);
    }
  } catch {
    // ignore
  }
}

export async function exchangeOpenRouterAuthCode(
  code: string,
  explicitVerifier?: string
): Promise<string> {
  const cleanCode = String(code || '').trim();
  const codeVerifier = (explicitVerifier || readStoredPkceVerifier()).trim();
  if (!cleanCode) {
    throw new Error('Missing OpenRouter authorization code.');
  }
  if (!codeVerifier) {
    throw new Error('Sign-in session expired. Please click Continue With Email again.');
  }

  let res: Response;
  try {
    res = await fetch(OPENROUTER_KEY_EXCHANGE_URL, {
      method: 'POST',
      headers: buildCleanHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        code: cleanCode,
        code_verifier: codeVerifier,
        code_challenge_method: 'S256',
      }),
    });
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `Network error completing Email sign-in: ${err.message}`
        : 'Network error completing Email sign-in.'
    );
  } finally {
    clearStoredPkceVerifier();
  }

  const rawText = await res.text().catch(() => '');
  let parsed: { key?: unknown; error?: unknown; message?: unknown } | null = null;
  try {
    parsed = rawText ? (JSON.parse(rawText) as { key?: unknown; error?: unknown; message?: unknown }) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const errMsg =
      (typeof parsed?.error === 'string' && parsed.error) ||
      (typeof parsed?.message === 'string' && parsed.message) ||
      rawText.slice(0, 180) ||
      `HTTP ${res.status}`;
    throw new Error(`OpenRouter Email sign-in failed (${res.status}): ${errMsg}`);
  }

  const key = typeof parsed?.key === 'string' ? parsed.key : '';
  return saveStudioOpenRouterKey(key);
}

let pendingCallbackConsume: Promise<{ connected: boolean; error?: string }> | null = null;

/**
 * Checks window.location.search for ?code=... after an OpenRouter OAuth PKCE
 * redirect, immediately cleans the URL, and exchanges code + code_verifier.
 */
export async function consumeOpenRouterCallbackFromUrl(): Promise<{
  connected: boolean;
  error?: string;
}> {
  if (typeof window === 'undefined') return { connected: isOpenRouterConnected() };
  if (pendingCallbackConsume) return pendingCallbackConsume;

  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const oauthError = params.get('error');
  const oauthErrorDesc = params.get('error_description');

  if (!code && !oauthError) {
    return { connected: isOpenRouterConnected() };
  }

  // Strip OAuth params immediately so refreshes don't re-submit spent codes
  try {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('code');
    cleanUrl.searchParams.delete('state');
    cleanUrl.searchParams.delete('error');
    cleanUrl.searchParams.delete('error_description');
    window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
  } catch {
    // ignore history edge cases
  }

  if (oauthError) {
    clearStoredPkceVerifier();
    return {
      connected: isOpenRouterConnected(),
      error: oauthErrorDesc || oauthError || 'Email sign-in was cancelled.',
    };
  }

  if (!code) {
    return { connected: isOpenRouterConnected() };
  }

  pendingCallbackConsume = (async () => {
    try {
      await exchangeOpenRouterAuthCode(code);
      return { connected: true };
    } catch (err) {
      return {
        connected: false,
        error: err instanceof Error ? err.message : 'Unable to complete OpenRouter sign-in.',
      };
    } finally {
      pendingCallbackConsume = null;
    }
  })();

  return pendingCallbackConsume;
}

function isRunningInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export interface StartOpenRouterSignInOptions {
  onSuccess?: () => void;
  onError?: (message: string) => void;
}

/**
 * Initiates OpenRouter OAuth 2.0 PKCE sign-in:
 * - In top-level windows: redirects directly with callback_url = origin + pathname.
 * - Inside preview iframes (where OpenRouter blocks framing): opens a centered
 *   popup targeting /auth-callback.html and listens for OPENROUTER_PKCE_CODE.
 * Returns a cleanup function for active popup listeners.
 */
export async function startOpenRouterEmailSignIn(
  opts: StartOpenRouterSignInOptions = {}
): Promise<() => void> {
  const codeVerifier = generatePkceCodeVerifier();
  const codeChallenge = await derivePkceCodeChallenge(codeVerifier);
  storePkceVerifier(codeVerifier);

  const inIframe = isRunningInsideIframe();

  if (!inIframe) {
    const callbackUrl = `${window.location.origin}${window.location.pathname}`;
    const authUrl = buildOpenRouterAuthorizeUrl({ callbackUrl, codeChallenge });
    window.location.assign(authUrl);
    return () => {};
  }

  const popupCallbackUrl = `${window.location.origin}/auth-callback.html`;
  const popupAuthUrl = buildOpenRouterAuthorizeUrl({
    callbackUrl: popupCallbackUrl,
    codeChallenge,
  });

  const width = 480;
  const height = 660;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
  const popup = window.open(
    popupAuthUrl,
    'endlock_openrouter_oauth',
    `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  );

  if (!popup) {
    const blockedMsg =
      'Popup blocked by browser. Allow popups for this site or open Endlock AI in a full tab to sign in.';
    opts.onError?.(blockedMsg);
    return () => {};
  }

  let settled = false;
  let closedPollTimer: number | null = null;

  const cleanup = () => {
    window.removeEventListener('message', handleMessage);
    if (closedPollTimer !== null) {
      window.clearInterval(closedPollTimer);
      closedPollTimer = null;
    }
  };

  const handleMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    const payload = event.data as {
      type?: unknown;
      code?: unknown;
      error?: unknown;
    } | null;
    if (!payload || typeof payload !== 'object') return;

    if (payload.type === 'OPENROUTER_PKCE_CODE' && typeof payload.code === 'string') {
      if (settled) return;
      settled = true;
      cleanup();
      void exchangeOpenRouterAuthCode(payload.code, codeVerifier)
        .then(() => {
          opts.onSuccess?.();
        })
        .catch(err => {
          opts.onError?.(
            err instanceof Error ? err.message : 'Unable to complete OpenRouter sign-in.'
          );
        });
    } else if (payload.type === 'OPENROUTER_AUTH_ERROR' || payload.type === 'OAUTH_AUTH_ERROR') {
      if (settled) return;
      settled = true;
      cleanup();
      clearStoredPkceVerifier();
      opts.onError?.(
        typeof payload.error === 'string' && payload.error
          ? payload.error
          : 'OpenRouter sign-in was cancelled.'
      );
    }
  };

  window.addEventListener('message', handleMessage);
  closedPollTimer = window.setInterval(() => {
    try {
      if (popup.closed && !settled) {
        settled = true;
        cleanup();
        if (isOpenRouterConnected()) {
          opts.onSuccess?.();
        }
      }
    } catch {
      // Cross-origin popup window properties might throw briefly before returning to callback
    }
  }, 450);

  return cleanup;
}

// ---------------------------------------------------------------------------
// Direct Browser OpenRouter Chat Completions Waterfall
// ---------------------------------------------------------------------------

export interface OpenRouterWaterfallRequest {
  messages: Array<{ role: string; content: unknown }>;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  preferredModel?: string;
  onModelAttempt?: (modelId: string, attemptIndex: number, totalModels: number) => void;
}

export interface OpenRouterWaterfallResponse {
  text: string;
  modelUsed: string;
  rawJson?: unknown;
}

function buildOrderedWaterfallModels(preferredModel?: string): string[] {
  const base: string[] = [...OPENROUTER_FREE_WATERFALL_MODELS];
  const cleanPref = String(preferredModel || '').trim();
  if (
    cleanPref &&
    cleanPref !== 'default' &&
    !base.includes(cleanPref)
  ) {
    return [cleanPref, ...base];
  }
  if (cleanPref && base.includes(cleanPref)) {
    return [cleanPref, ...base.filter(m => m !== cleanPref)];
  }
  return base;
}

function extractChatCompletionText(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const obj = data as {
    choices?: Array<{
      message?: { content?: unknown; reasoning?: unknown };
      text?: unknown;
    }>;
  };
  const first = obj.choices?.[0];
  if (!first) return '';
  const content = first.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map(part =>
        part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string'
          ? (part as { text: string }).text
          : ''
      )
      .join('');
  }
  if (typeof first.text === 'string') return first.text;
  return '';
}

function extractOpenRouterErrorText(status: number, bodyText: string): string {
  try {
    const parsed = JSON.parse(bodyText) as {
      error?: { message?: unknown; code?: unknown } | string;
      message?: unknown;
    };
    const msg =
      (typeof parsed?.error === 'object' && parsed.error && typeof parsed.error.message === 'string'
        ? parsed.error.message
        : typeof parsed?.error === 'string'
        ? parsed.error
        : typeof parsed?.message === 'string'
        ? parsed.message
        : '') || '';
    if (msg) return `OpenRouter HTTP ${status}: ${msg}`;
  } catch {
    // ignore parse failures
  }
  return `OpenRouter HTTP ${status}${bodyText ? `: ${bodyText.slice(0, 180)}` : ''}`;
}

export async function postOpenRouterChatWithWaterfall(
  req: OpenRouterWaterfallRequest
): Promise<OpenRouterWaterfallResponse> {
  const key = getStudioOpenRouterKey();
  if (!key) {
    throw new OpenRouterAuthRequiredError();
  }

  const referer =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://endlock.ai';

  const headers = buildCleanHeaders({
    'Content-Type': 'application/json',
    Authorization: sanitizeAsciiHeaderValue(`Bearer ${key}`),
    'HTTP-Referer': sanitizeAsciiHeaderValue(referer),
    'X-Title': 'Endlock AI',
  });

  const models = buildOrderedWaterfallModels(req.preferredModel);
  const attemptErrors: string[] = [];

  for (let i = 0; i < models.length; i++) {
    if (req.signal?.aborted) {
      throw new DOMException('Request aborted', 'AbortError');
    }
    const modelId = models[i];
    req.onModelAttempt?.(modelId, i, models.length);

    const attemptTimeoutMs = Math.max(1000, Math.min(req.timeoutMs ?? 4000, 12000));
    const attemptCtrl = new AbortController();
    const attemptTimer = globalThis.setTimeout(() => attemptCtrl.abort(), attemptTimeoutMs);
    const forwardAbort = () => attemptCtrl.abort();
    req.signal?.addEventListener('abort', forwardAbort, { once: true });

    let res: Response;
    try {
      res = await fetch(OPENROUTER_CHAT_URL, {
        method: 'POST',
        signal: attemptCtrl.signal,
        headers,
        body: JSON.stringify({
          model: modelId,
          messages: req.messages,
          stream: false,
          ...(typeof req.maxTokens === 'number' && Number.isFinite(req.maxTokens)
            ? { max_tokens: req.maxTokens }
            : {}),
          ...(typeof req.temperature === 'number' && Number.isFinite(req.temperature)
            ? { temperature: req.temperature }
            : {}),
        }),
      });
    } catch (err) {
      if (req.signal?.aborted) {
        throw err;
      }
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? `Timed out after ${Math.round(attemptTimeoutMs / 1000)}s`
          : err instanceof Error
          ? err.message
          : String(err);
      attemptErrors.push(`${modelId}: ${msg}`);
      continue;
    } finally {
      globalThis.clearTimeout(attemptTimer);
      req.signal?.removeEventListener('abort', forwardAbort);
    }

    if (res.status === 401 || res.status === 403) {
      clearStudioOpenRouterKey();
      throw new OpenRouterAuthRequiredError(
        'Your OpenRouter session expired or was revoked. Sign in with Email to Start Building (50 Free Builds/Day).'
      );
    }

    const bodyText = await res.text().catch(() => '');
    if (!res.ok) {
      const errMsg = extractOpenRouterErrorText(res.status, bodyText);
      attemptErrors.push(`${modelId}: ${errMsg}`);
      // Try next waterfall model on rate limit, not found, or server overload
      if (res.status === 404 || res.status === 429 || res.status >= 500 || res.status === 408) {
        continue;
      }
      throw new Error(errMsg);
    }

    let parsed: unknown = null;
    try {
      parsed = bodyText ? JSON.parse(bodyText) : null;
    } catch {
      attemptErrors.push(`${modelId}: Invalid JSON response from OpenRouter.`);
      continue;
    }

    const text = extractChatCompletionText(parsed);
    if (!text.trim()) {
      attemptErrors.push(`${modelId}: Empty response returned.`);
      continue;
    }

    return { text, modelUsed: modelId, rawJson: parsed };
  }

  throw new Error(
    attemptErrors.length > 0
      ? `All free OpenRouter models were unavailable (${attemptErrors.join(' | ')})`
      : 'Unable to reach OpenRouter right now. Please try again.'
  );
}
