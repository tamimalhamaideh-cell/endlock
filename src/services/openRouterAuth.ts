/**
 * openRouterAuth.ts — Endlock Studio
 * 1-Click OpenRouter Browser PKCE OAuth (`:free` models) + Zero-Login Local Brain Fallback
 * Zero hardcoded secrets: client-side PKCE code_verifier -> SHA-256 code_challenge -> /api/v1/auth/keys
 */

import { buildCompactGoldenPromptContext } from './goldenBuildsCatalog';
import {
  buildLeanCreativeSystemPrompt,
  buildOpenRouterFreeCascade,
  buildTwoPassPrompts,
  shouldUseTwoPassBuild,
  type AppBlueprintGraph,
  type BuildPassKind,
  type PartialBrainDelta,
} from './appArchitectBrain';
import type { StudioVfsMap } from './inBrowserCompiler';
import {
  SURGICAL_PATCH_SYSTEM_RULES,
  applySurgicalPatches,
  buildSurgicalPromptContext,
  type SurgicalPatchApplyResult,
} from './surgicalPatchEngine';
import {
  XML_ARTIFACT_SYSTEM_RULES,
  XmlArtifactStreamParser,
  buildLockedConfigPromptGuard,
  type ParsedXmlArtifactSummary,
  type XmlArtifactStreamCallbacks,
} from './xmlArtifactStreamer';

export const OPENROUTER_FREE_MODELS = [
  {
    id: 'qwen/qwen3-coder:free',
    label: 'Qwen3 Coder (:free)',
  },
  {
    id: 'deepseek/deepseek-r1:free',
    label: 'DeepSeek R1 (:free)',
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    label: 'Llama 3.3 70B (:free)',
  },
  {
    id: 'mistralai/mistral-small-3.1-24b-instruct:free',
    label: 'Mistral Small 3.1 (:free)',
  },
  {
    id: 'google/gemma-3-27b-it:free',
    label: 'Gemma 3 27B (:free)',
  },
  {
    id: 'openrouter/free',
    label: 'OpenRouter Auto Free',
  },
] as const;

export type OpenRouterFreeModelId = (typeof OPENROUTER_FREE_MODELS)[number]['id'];

function stripReasoningThinkTags(raw: string): string {
  return String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
}

const PKCE_VERIFIER_KEY = 'openrouter_code_verifier';
const LEGACY_PKCE_VERIFIER_KEY = 'endlock_openrouter_pkce_verifier';
const OPENROUTER_API_KEY_STORAGE = 'endlock_openrouter_key';
const USER_ID_STORAGE_KEY = 'endlock_user_id';
const SESSIONS_STORAGE_KEY = 'endlock_sessions';
const MODEL_PREF_KEY = 'endlock_openrouter_free_model';
const OPENROUTER_ORIGIN = 'https://openrouter.ai';

export const OPENROUTER_AUTH_CHANGE_EVENT = 'endlock:openrouter-changed';
export const OPENROUTER_AUTH_ERROR_EVENT = 'endlock:openrouter-error';
export const OPENROUTER_QUOTA_EXHAUSTED_EVENT = 'endlock:openrouter-quota';
const OPENROUTER_EXCHANGE_ENDPOINT = '/api/openrouter-exchange';

export function formatOpenRouterResetCountdown(nowMs: number = Date.now()): string {
  const now = new Date(nowMs);
  const nextUtcMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  const remainingMs = Math.max(60_000, nextUtcMidnight - nowMs);
  const totalMinutes = Math.floor(remainingMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `⏳ Your tokens finished — resets in ${hours}h ${minutes}m`;
}

export function isOpenRouterRateLimitSignal(status: number, bodyText: string = ''): boolean {
  if (status === 429 || status === 402) return true;
  if (!bodyText) return false;
  return /rate[_\s-]?limit|insufficient[_\s-]?credits|too many requests|quota|credit limit|exceeded.*limit/i.test(
    bodyText
  );
}

function notifyOpenRouterQuotaExhausted(): string {
  const message = formatOpenRouterResetCountdown();
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent(OPENROUTER_QUOTA_EXHAUSTED_EVENT, { detail: { message } })
      );
    } catch {
      // ignore
    }
  }
  return message;
}

let inMemoryUserOpenRouterKey: string | null = null;
let lastOpenRouterExchangeError: string | null = null;
// Module-level StrictMode & multi-mount guard: prevents exchanging a single-use ?code= twice
const exchangedCodes = new Set<string>();
const inflightExchanges = new Map<string, Promise<{ connected: boolean; error: string | null }>>();
let activeExchangePromise: Promise<{ connected: boolean; error: string | null }> | null = null;

export interface OpenRouterLoginLaunchResult {
  redirected: boolean;
  blocked: boolean;
  authUrl: string;
}

export function getLastOpenRouterError(): string | null {
  return lastOpenRouterExchangeError;
}

export function clearLastOpenRouterError(): void {
  lastOpenRouterExchangeError = null;
}

function notifyOpenRouterAuthChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event(OPENROUTER_AUTH_CHANGE_EVENT));
  } catch {
    // ignore
  }
}

function notifyOpenRouterAuthError(error: string): void {
  lastOpenRouterExchangeError = error;
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(OPENROUTER_AUTH_ERROR_EVENT, { detail: { error } }));
  } catch {
    // ignore
  }
}

export function getSafeStoredUserId(): string | null {
  try {
    const raw = localStorage.getItem(USER_ID_STORAGE_KEY);
    if (!raw) return null;
    const clean = raw.trim();
    return /^[1-9]\d{4}$/.test(clean) ? clean : null;
  } catch {
    return null;
  }
}

export function getOrCreateSafeUserId(): string {
  const existing = getSafeStoredUserId();
  if (existing) return existing;
  const generated = String(Math.floor(10000 + Math.random() * 90000));
  try {
    localStorage.setItem(USER_ID_STORAGE_KEY, generated);
  } catch {
    // ignore storage errors
  }
  return generated;
}

export function getSafeStoredSessions(): Array<{ id: string; connectedAt: number }> {
  try {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is { id: string; connectedAt: number } =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as { id?: unknown }).id === 'string'
      )
      .slice(-10);
  } catch {
    return [];
  }
}

export function saveSafeSessionRecord(userId: string): void {
  try {
    const prev = getSafeStoredSessions().filter((s) => s.id !== userId);
    const next = [...prev, { id: userId, connectedAt: Date.now() }].slice(-10);
    localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function getStoredOpenRouterKey(): string | null {
  if (inMemoryUserOpenRouterKey) return inMemoryUserOpenRouterKey;
  try {
    const saved = localStorage.getItem(OPENROUTER_API_KEY_STORAGE);
    if (typeof saved === 'string' && saved.trim().length > 8) {
      inMemoryUserOpenRouterKey = saved.trim();
      return inMemoryUserOpenRouterKey;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveOpenRouterKey(key: string): void {
  const clean = typeof key === 'string' ? key.trim() : '';
  if (clean.length <= 8) return;
  lastOpenRouterExchangeError = null;
  inMemoryUserOpenRouterKey = clean;
  try {
    localStorage.setItem(OPENROUTER_API_KEY_STORAGE, clean);
  } catch {
    // ignore storage errors
  }
  const uid = getOrCreateSafeUserId();
  saveSafeSessionRecord(uid);
  notifyOpenRouterAuthChanged();
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function generatePkcePair(): Promise<{ verifier: string; challenge: string }> {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const verifier = toBase64Url(randomBytes);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = toBase64Url(new Uint8Array(digest));
  return { verifier, challenge };
}

function savePkceVerifier(verifier: string): void {
  try {
    localStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  } catch {
    // ignore storage quota / privacy mode errors
  }
  try {
    sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function consumePkceVerifier(): string {
  let verifier = '';
  const keys = [PKCE_VERIFIER_KEY, LEGACY_PKCE_VERIFIER_KEY];
  for (const k of keys) {
    if (!verifier) {
      try {
        verifier = localStorage.getItem(k) || '';
      } catch {
        // ignore
      }
    }
    if (!verifier) {
      try {
        verifier = sessionStorage.getItem(k) || '';
      } catch {
        // ignore
      }
    }
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
    try {
      sessionStorage.removeItem(k);
    } catch {
      // ignore
    }
  }
  return verifier;
}

export function getOpenRouterCallbackUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}/`;
}

export function getSelectedFreeModel(): OpenRouterFreeModelId {
  try {
    const saved = localStorage.getItem(MODEL_PREF_KEY);
    if (OPENROUTER_FREE_MODELS.some((m) => m.id === saved)) {
      return saved as OpenRouterFreeModelId;
    }
  } catch {
    // ignore storage errors
  }
  return OPENROUTER_FREE_MODELS[0].id;
}

export function setSelectedFreeModel(modelId: OpenRouterFreeModelId): void {
  try {
    localStorage.setItem(MODEL_PREF_KEY, modelId);
  } catch {
    // ignore storage errors
  }
}

export function isOpenRouterConnected(): boolean {
  return Boolean(getStoredOpenRouterKey());
}

export function getOpenRouterSessionKey(): string | null {
  return getStoredOpenRouterKey();
}

export function disconnectOpenRouter(): void {
  inMemoryUserOpenRouterKey = null;
  try {
    localStorage.removeItem(OPENROUTER_API_KEY_STORAGE);
    localStorage.removeItem(PKCE_VERIFIER_KEY);
    localStorage.removeItem(LEGACY_PKCE_VERIFIER_KEY);
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem(PKCE_VERIFIER_KEY);
    sessionStorage.removeItem(LEGACY_PKCE_VERIFIER_KEY);
  } catch {
    // ignore
  }
  notifyOpenRouterAuthChanged();
}

export async function buildOpenRouterPkceUrl(callbackUrl: string): Promise<string> {
  const { verifier, challenge } = await generatePkcePair();
  savePkceVerifier(verifier);
  return `${OPENROUTER_ORIGIN}/auth?callback_url=${encodeURIComponent(callbackUrl)}&code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=S256`;
}

export function openOpenRouterAuthInNewTab(authUrl: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const parsed = new URL(authUrl);
    if (parsed.origin !== OPENROUTER_ORIGIN || parsed.pathname !== '/auth') {
      return false;
    }
    const win = window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
    return Boolean(win);
  } catch {
    return false;
  }
}

export async function startOpenRouterPkceLogin(): Promise<OpenRouterLoginLaunchResult> {
  const callbackUrl = getOpenRouterCallbackUrl();
  const authUrl = await buildOpenRouterPkceUrl(callbackUrl);

  try {
    window.location.href = authUrl;
    return { redirected: true, blocked: false, authUrl };
  } catch {
    // Sandboxed preview iframe blocked navigation — UI offers window.open fallback
    return { redirected: false, blocked: true, authUrl };
  }
}

function stripOAuthParamsFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    const hadOAuthParam =
      url.searchParams.has('code') ||
      url.searchParams.has('error') ||
      url.searchParams.has('error_description');
    if (!hadOAuthParam) return;
    url.searchParams.delete('code');
    url.searchParams.delete('error');
    url.searchParams.delete('error_description');
    const cleanTarget = url.search
      ? `${window.location.pathname}${url.search}${window.location.hash}`
      : `${window.location.pathname}${window.location.hash || ''}`;
    window.history.replaceState({}, '', cleanTarget || window.location.pathname);
  } catch {
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // ignore URL cleanup error
    }
  }
}

export async function exchangeOpenRouterCodeFromUrl(): Promise<{ connected: boolean; error: string | null }> {
  if (typeof window === 'undefined') return { connected: false, error: null };

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(window.location.search);
  } catch {
    return { connected: isOpenRouterConnected(), error: lastOpenRouterExchangeError };
  }

  // Leave GitHub OAuth redirect callbacks untouched for githubSync.ts
  if (
    params.get('provider') === 'github' ||
    params.get('github_oauth') === '1' ||
    params.get('state')?.length === 48
  ) {
    return { connected: isOpenRouterConnected(), error: lastOpenRouterExchangeError };
  }

  const urlError = params.get('error_description') || params.get('error');
  const code = params.get('code');

  if (!code && urlError) {
    stripOAuthParamsFromUrl();
    consumePkceVerifier();
    const msg = `OpenRouter sign-in error: ${urlError}`;
    notifyOpenRouterAuthError(msg);
    return { connected: isOpenRouterConnected(), error: msg };
  }

  if (!code) {
    if (activeExchangePromise) {
      return activeExchangePromise;
    }
    return { connected: isOpenRouterConnected(), error: lastOpenRouterExchangeError };
  }

  // Strip ?code=... immediately BEFORE starting any async fetch so StrictMode/re-renders never re-read it
  stripOAuthParamsFromUrl();

  // StrictMode & multi-mount guard: share in-flight exchange and never replay a single-use ?code=
  const existingPromise = inflightExchanges.get(code);
  if (existingPromise) {
    return existingPromise;
  }
  if (exchangedCodes.has(code)) {
    if (activeExchangePromise) {
      return activeExchangePromise;
    }
    return { connected: isOpenRouterConnected(), error: lastOpenRouterExchangeError };
  }

  exchangedCodes.add(code);

  let exchangePromise: Promise<{ connected: boolean; error: string | null }> | undefined;
  exchangePromise = (async (): Promise<{ connected: boolean; error: string | null }> => {
    const verifier = consumePkceVerifier();

    if (!verifier) {
      // Never wipe an existing valid key if verifier was missing/already consumed
      if (isOpenRouterConnected()) {
        return { connected: true, error: null };
      }
      const msg = 'Missing PKCE verifier for OpenRouter sign-in. Please try again.';
      notifyOpenRouterAuthError(msg);
      return { connected: false, error: msg };
    }

    try {
      const res = await fetch(OPENROUTER_EXCHANGE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          code_verifier: verifier,
          redirect_uri: getOpenRouterCallbackUrl(),
        }),
      });
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (res.status === 404 || !contentType.includes('application/json')) {
        if (isOpenRouterConnected()) {
          return { connected: true, error: null };
        }
        const msg =
          'Cloudflare Pages `/api/openrouter-exchange` is active after deployment — continuing with the <5ms local engine for now.';
        notifyOpenRouterAuthError(msg);
        return { connected: false, error: msg };
      }

      const data = (await res.json().catch(() => ({}))) as { key?: string; error?: string };

      if (!res.ok || data.error) {
        if (isOpenRouterConnected()) {
          return { connected: true, error: null };
        }
        const rawErr = typeof data.error === 'string' ? data.error.trim() : '';
        const msg = isOpenRouterRateLimitSignal(res.status, rawErr)
          ? notifyOpenRouterQuotaExhausted()
          : rawErr || `OpenRouter sign-in failed (${res.status}).`;
        notifyOpenRouterAuthError(msg);
        return { connected: false, error: msg };
      }

      if (data && typeof data.key === 'string' && data.key.trim().length > 8) {
        saveOpenRouterKey(data.key);
        return { connected: true, error: null };
      }

      if (isOpenRouterConnected()) {
        return { connected: true, error: null };
      }
      const msg = 'OpenRouter did not return a session key.';
      notifyOpenRouterAuthError(msg);
      return { connected: false, error: msg };
    } catch (err) {
      if (isOpenRouterConnected()) {
        return { connected: true, error: null };
      }
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message.trim()
          : 'Network failure during OpenRouter sign-in.';
      notifyOpenRouterAuthError(msg);
      return { connected: false, error: msg };
    } finally {
      inflightExchanges.delete(code);
      if (exchangePromise && activeExchangePromise === exchangePromise) {
        activeExchangePromise = null;
      }
    }
  })();

  inflightExchanges.set(code, exchangePromise);
  activeExchangePromise = exchangePromise;
  return exchangePromise;
}

export async function enhanceDeltaWithOpenRouterFree(params: {
  prompt: string;
  currentGraph: AppBlueprintGraph;
  preferredModel?: OpenRouterFreeModelId;
}): Promise<{
  delta: PartialBrainDelta | null;
  usedModel: string;
  usedRemoteAi: boolean;
  fallbackReason: string | null;
}> {
  const apiKey = getStoredOpenRouterKey();
  if (!apiKey) {
    return {
      delta: null,
      usedModel: 'local-12-layer-brain',
      usedRemoteAi: false,
      fallbackReason: null,
    };
  }

  const compactGoldenContext = buildCompactGoldenPromptContext(params.prompt, 2);

  const preferred = params.preferredModel || getSelectedFreeModel();
  const orderedModels: OpenRouterFreeModelId[] = buildOpenRouterFreeCascade(preferred);

  const systemPrompt = [
    'You are Endlock Studio Architect Brain (4 Universal Primitives: Entities, Views, Workflows, Roles).',
    'Output architecture targets globally neutral multi-file TSX (Customer View + Owner Dashboard + window.endlockDB) with a custom color palette tailored to the user prompt.',
    'Default currency is USD unless the user requests another currency.',
    'Given the user prompt and the top 2 on-demand Golden Reference Builds below, return ONLY valid JSON matching PartialBrainDelta:',
    '{ "brandEn"?: string, "brandAr"?: string, "subtitleEn"?: string, "subtitleAr"?: string, "currency"?: "USD"|"EUR"|"GBP"|"SAR"|"AED"|"TRY"|"JPY"|"CNY"|"INR", "primaryView"?: "storefront"|"table"|"kanban"|"charts"|"calendar"|"wizard", "addViews"?: string[], "workflows"?: { "vat15"?: boolean, "zakat25"?: boolean, "zatcaQr"?: boolean, "stockDeduction"?: boolean }, "buttonAccentOverride"?: "#D97706"|"#047857"|"#0891B2"|null, "extraItem"?: { "titleEn": string, "titleAr": string, "price": number, "stock": number, "categoryEn": string } }',
    `Top 2 Golden Reference Builds (compact): ${compactGoldenContext}`,
  ].join('\n');

  let quotaNotice: string | null = null;
  for (const modelId of orderedModels) {
    try {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 12000);
      const response = await fetch(`${OPENROUTER_ORIGIN}/api/v1/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelId,
          temperature: 0.2,
          max_tokens: 500,
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `Prompt: ${params.prompt}\nCurrent Brand: ${params.currentGraph.brandEn} (${params.currentGraph.currency})`,
            },
          ],
        }),
      });
      globalThis.clearTimeout(timer);

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        if (isOpenRouterRateLimitSignal(response.status, errBody)) {
          quotaNotice = notifyOpenRouterQuotaExhausted();
        }
        continue;
      }
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = stripReasoningThinkTags(String(data.choices?.[0]?.message?.content || ''));
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) continue;

      const parsed = JSON.parse(jsonMatch[0]) as PartialBrainDelta;
      return {
        delta: parsed,
        usedModel: modelId,
        usedRemoteAi: true,
        fallbackReason: null,
      };
    } catch {
      // Try next free model in waterfall (ending with openrouter/free) before falling back to local 12-layer engine
    }
  }

  return {
    delta: null,
    usedModel: 'local-12-layer-brain',
    usedRemoteAi: false,
    fallbackReason: quotaNotice || 'Using instant local engine while cloud free quota resets',
  };
}

export async function chatWithOpenRouterFree(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  preferredModel?: OpenRouterFreeModelId;
  maxTokens?: number;
  temperature?: number;
}): Promise<{ text: string | null; usedModel: string; usedRemoteAi: boolean; rateLimitNotice?: string | null }> {
  const apiKey = getStoredOpenRouterKey();
  if (!apiKey) {
    return { text: null, usedModel: 'local-co-architect', usedRemoteAi: false, rateLimitNotice: null };
  }

  const preferred = params.preferredModel || getSelectedFreeModel();
  const orderedModels: OpenRouterFreeModelId[] = buildOpenRouterFreeCascade(preferred);

  let quotaNotice: string | null = null;
  for (const modelId of orderedModels) {
    try {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 14000);
      const response = await fetch(`${OPENROUTER_ORIGIN}/api/v1/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelId,
          temperature: params.temperature ?? 0.65,
          max_tokens: params.maxTokens ?? 650,
          messages: params.messages,
        }),
      });
      globalThis.clearTimeout(timer);
      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        if (isOpenRouterRateLimitSignal(response.status, errBody)) {
          quotaNotice = notifyOpenRouterQuotaExhausted();
        }
        continue;
      }
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = stripReasoningThinkTags(String(data.choices?.[0]?.message?.content || ''));
      if (text.length > 0) {
        return { text, usedModel: modelId, usedRemoteAi: true, rateLimitNotice: null };
      }
    } catch {
      // fall through to next free model (ending with openrouter/free)
    }
  }

  return {
    text: null,
    usedModel: 'local-co-architect',
    usedRemoteAi: false,
    rateLimitNotice: quotaNotice,
  };
}

export async function generateSurgicalPatchWithOpenRouterFree(params: {
  prompt: string;
  existingFiles: StudioVfsMap;
  currentGraph: AppBlueprintGraph;
  preferredModel?: OpenRouterFreeModelId;
  errorTrace?: string;
  fileHint?: string;
}): Promise<{
  patchResult: SurgicalPatchApplyResult | null;
  usedModel: string;
  usedRemoteAi: boolean;
}> {
  const apiKey = getStoredOpenRouterKey();
  const fileCount = Object.keys(params.existingFiles).length;
  if (!apiKey || fileCount === 0) {
    return {
      patchResult: null,
      usedModel: 'local-surgical-patcher',
      usedRemoteAi: false,
    };
  }

  const preferred = params.preferredModel || getSelectedFreeModel();
  const orderedModels: OpenRouterFreeModelId[] = buildOpenRouterFreeCascade(preferred);

  const compactContext = buildSurgicalPromptContext(
    params.existingFiles,
    params.errorTrace ? `${params.prompt} ${params.errorTrace}` : params.prompt,
    params.fileHint
  );

  const systemPrompt = [
    SURGICAL_PATCH_SYSTEM_RULES,
    buildLockedConfigPromptGuard(),
    `App: ${params.currentGraph.brandEn} (${params.currentGraph.currency}) | View: ${params.currentGraph.views.primary}`,
    params.errorTrace
      ? 'TASK: Fix ONLY the runtime/syntax error below with the smallest valid SEARCH/REPLACE block.'
      : 'TASK: Apply ONLY the user requested change with minimal SEARCH/REPLACE blocks. Do not rewrite untouched files.',
  ].join('\n');

  const userContent = params.errorTrace
    ? [
        `Runtime Error: ${params.errorTrace}`,
        params.fileHint ? `File Hint: ${params.fileHint}` : '',
        '',
        compactContext,
      ]
        .filter(Boolean)
        .join('\n')
    : [`Requested Edit: ${params.prompt}`, '', compactContext].join('\n');

  for (const modelId of orderedModels) {
    try {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 9500);
      const response = await fetch(`${OPENROUTER_ORIGIN}/api/v1/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelId,
          temperature: 0.15,
          max_tokens: 550,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent },
          ],
        }),
      });
      globalThis.clearTimeout(timer);

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        if (isOpenRouterRateLimitSignal(response.status, errBody)) {
          notifyOpenRouterQuotaExhausted();
        }
        continue;
      }
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = stripReasoningThinkTags(String(data.choices?.[0]?.message?.content || ''));
      if (!raw) continue;

      const applied = applySurgicalPatches(params.existingFiles, raw);
      if (applied.ok && applied.appliedCount > 0) {
        return {
          patchResult: applied,
          usedModel: modelId,
          usedRemoteAi: true,
        };
      }
    } catch {
      // Waterfall to next free model or local fallback
    }
  }

  return {
    patchResult: null,
    usedModel: 'local-surgical-patcher',
    usedRemoteAi: false,
  };
}

async function executeSingleXmlStreamPass(params: {
  apiKey: string;
  orderedModels: OpenRouterFreeModelId[];
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxTokens: number;
  callbacks: XmlArtifactStreamCallbacks;
}): Promise<{
  summary: ParsedXmlArtifactSummary | null;
  usedModel: string;
  usedRemoteAi: boolean;
}> {
  for (const modelId of params.orderedModels) {
    const parser = new XmlArtifactStreamParser(params.callbacks);
    let receivedAnyToken = false;
    try {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 16000);
      const response = await fetch(`${OPENROUTER_ORIGIN}/api/v1/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: 'Bearer ' + params.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelId,
          stream: true,
          temperature: params.temperature,
          max_tokens: params.maxTokens,
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPrompt },
          ],
        }),
      });
      globalThis.clearTimeout(timer);

      if (!response.ok || !response.body) {
        const errBody = await response.text().catch(() => '');
        if (isOpenRouterRateLimitSignal(response.status, errBody)) {
          notifyOpenRouterQuotaExhausted();
        }
        continue;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const lines = sseBuffer.split(/\r?\n/);
        sseBuffer = lines.pop() || '';
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || !line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
            };
            const token = parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? '';
            if (typeof token === 'string' && token.length > 0) {
              receivedAnyToken = true;
              parser.push(token);
            }
          } catch {
            // ignore partial SSE JSON frames
          }
        }
      }

      if (sseBuffer.trim().startsWith('data:')) {
        const tailPayload = sseBuffer.trim().slice(5).trim();
        if (tailPayload && tailPayload !== '[DONE]') {
          try {
            const parsed = JSON.parse(tailPayload) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            const token = parsed.choices?.[0]?.delta?.content ?? '';
            if (typeof token === 'string' && token.length > 0) {
              receivedAnyToken = true;
              parser.push(token);
            }
          } catch {
            // ignore trailing non-JSON
          }
        }
      }

      if (!receivedAnyToken) continue;
      const summary = parser.flush();
      if (summary.filesCompleted.length > 0 || summary.installedPackages.length > 0) {
        return { summary, usedModel: modelId, usedRemoteAi: true };
      }
    } catch {
      // Fallback to next free model or local engine
    }
  }

  return { summary: null, usedModel: 'local-xml-fallback', usedRemoteAi: false };
}

export async function streamXmlArtifactWithOpenRouterFree(params: {
  prompt: string;
  mode: 'full' | 'followup';
  existingFiles: StudioVfsMap;
  currentGraph: AppBlueprintGraph;
  preferredModel?: OpenRouterFreeModelId;
  targetFileCountEstimate?: number;
  callbacks: XmlArtifactStreamCallbacks;
}): Promise<{
  summary: ParsedXmlArtifactSummary | null;
  usedModel: string;
  usedRemoteAi: boolean;
  usedTwoPass?: boolean;
}> {
  const apiKey = getStoredOpenRouterKey();
  if (!apiKey) {
    return {
      summary: null,
      usedModel: 'local-xml-fallback',
      usedRemoteAi: false,
      usedTwoPass: false,
    };
  }

  const preferred = params.preferredModel || getSelectedFreeModel();
  const orderedModels: OpenRouterFreeModelId[] = buildOpenRouterFreeCascade(preferred);

  const isFollowUp = params.mode === 'followup' && Object.keys(params.existingFiles).length > 0;

  // Smart 2-Pass Build Pipeline (Types & State -> Full UI) for multi-file initial builds
  if (
    !isFollowUp &&
    shouldUseTwoPassBuild(params.prompt, 'full', params.targetFileCountEstimate ?? 3)
  ) {
    let pass1TypesCode = '';
    let pass1StateCode = '';
    const { pass1UserPrompt } = buildTwoPassPrompts({
      prompt: params.prompt,
      graph: params.currentGraph,
    });

    const pass1Callbacks: XmlArtifactStreamCallbacks = {
      ...params.callbacks,
      onFileClose: (ev) => {
        if (ev.filePath === 'src/types.ts') pass1TypesCode = ev.content;
        if (ev.filePath === 'src/data/state.ts' || ev.filePath === 'src/data/store.ts') {
          pass1StateCode = ev.content;
        }
        params.callbacks.onFileClose?.(ev);
      },
    };

    const pass1Res = await executeSingleXmlStreamPass({
      apiKey,
      orderedModels,
      systemPrompt: buildLeanCreativeSystemPrompt({
        graph: params.currentGraph,
        pass: 'pass1-types-state',
      }),
      userPrompt: pass1UserPrompt,
      temperature: 0.3,
      maxTokens: 1100,
      callbacks: pass1Callbacks,
    });

    const { pass2UserPrompt } = buildTwoPassPrompts({
      prompt: params.prompt,
      graph: params.currentGraph,
      pass1TypesCode: pass1TypesCode || undefined,
      pass1StateCode: pass1StateCode || undefined,
    });

    const pass2Res = await executeSingleXmlStreamPass({
      apiKey,
      orderedModels: pass1Res.usedRemoteAi
        ? [pass1Res.usedModel as OpenRouterFreeModelId, ...orderedModels.filter((m) => m !== pass1Res.usedModel)]
        : orderedModels,
      systemPrompt: buildLeanCreativeSystemPrompt({
        graph: params.currentGraph,
        pass: 'pass2-ui',
      }),
      userPrompt: pass2UserPrompt,
      temperature: 0.45,
      maxTokens: 2000,
      callbacks: params.callbacks,
    });

    if (pass2Res.usedRemoteAi && pass2Res.summary) {
      return {
        summary: {
          ...pass2Res.summary,
          planText: pass1Res.summary?.planText || pass2Res.summary.planText,
          filesCompleted: [
            ...(pass1Res.summary?.filesCompleted || []),
            ...pass2Res.summary.filesCompleted,
          ],
          installedPackages: Array.from(
            new Set([
              ...(pass1Res.summary?.installedPackages || []),
              ...pass2Res.summary.installedPackages,
            ])
          ),
        },
        usedModel: pass2Res.usedModel,
        usedRemoteAi: true,
        usedTwoPass: Boolean(pass1Res.usedRemoteAi),
      };
    }
    if (pass1Res.usedRemoteAi && pass1Res.summary) {
      return { ...pass1Res, usedTwoPass: false };
    }
    return { summary: null, usedModel: 'local-xml-fallback', usedRemoteAi: false, usedTwoPass: false };
  }

  // Single-pass lean streaming path for targeted follow-up edits
  const passKind: BuildPassKind = isFollowUp ? 'followup' : 'pass2-ui';
  const contextText = isFollowUp
    ? buildSurgicalPromptContext(params.existingFiles, params.prompt)
    : `Brand: ${params.currentGraph.brandEn} | Currency: ${params.currentGraph.currency} | Primary View: ${params.currentGraph.views.primary}`;

  const singleRes = await executeSingleXmlStreamPass({
    apiKey,
    orderedModels,
    systemPrompt: buildLeanCreativeSystemPrompt({
      graph: params.currentGraph,
      pass: passKind,
    }),
    userPrompt: [`Request: ${params.prompt}`, '', contextText].join('\n'),
    temperature: isFollowUp ? 0.2 : 0.45,
    maxTokens: isFollowUp ? 950 : 1850,
    callbacks: params.callbacks,
  });

  return { ...singleRes, usedTwoPass: false };
}

