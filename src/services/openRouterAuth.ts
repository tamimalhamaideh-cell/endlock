/**
 * openRouterAuth.ts — Endlock Studio
 * 1-Click OpenRouter Browser PKCE OAuth (`:free` models) + Zero-Login Local Brain Fallback
 * Zero hardcoded secrets: client-side PKCE code_verifier -> SHA-256 code_challenge -> /api/v1/auth/keys
 */

import { matchTopGoldenBuilds } from './goldenBuildsCatalog';
import type { AppBlueprintGraph, PartialBrainDelta } from './appArchitectBrain';

export const OPENROUTER_FREE_MODELS = [
  {
    id: 'openrouter/free',
    label: 'OpenRouter Auto Free',
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    label: 'Llama 3.3 70B (:free)',
  },
  {
    id: 'google/gemini-2.0-flash-exp:free',
    label: 'Gemini 2.0 Flash (:free)',
  },
] as const;

export type OpenRouterFreeModelId = (typeof OPENROUTER_FREE_MODELS)[number]['id'];

const PKCE_VERIFIER_KEY = 'openrouter_code_verifier';
const LEGACY_PKCE_VERIFIER_KEY = 'endlock_openrouter_pkce_verifier';
const OPENROUTER_API_KEY_STORAGE = 'endlock_openrouter_key';
const MODEL_PREF_KEY = 'endlock_openrouter_free_model';
const OPENROUTER_ORIGIN = 'https://openrouter.ai';

let inMemoryUserOpenRouterKey: string | null = null;

export interface OpenRouterLoginLaunchResult {
  redirected: boolean;
  blocked: boolean;
  authUrl: string;
}

function getStoredOpenRouterKey(): string | null {
  if (inMemoryUserOpenRouterKey) return inMemoryUserOpenRouterKey;
  try {
    const saved = localStorage.getItem(OPENROUTER_API_KEY_STORAGE);
    if (saved && saved.trim().length > 8) {
      inMemoryUserOpenRouterKey = saved.trim();
      return inMemoryUserOpenRouterKey;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveOpenRouterKey(key: string): void {
  inMemoryUserOpenRouterKey = key;
  try {
    localStorage.setItem(OPENROUTER_API_KEY_STORAGE, key);
  } catch {
    // ignore storage errors
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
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
  return `${window.location.origin}${window.location.pathname}`;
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
    const targetWindow = window.top || window;
    targetWindow.location.href = authUrl;
    return { redirected: true, blocked: false, authUrl };
  } catch {
    // Sandboxed preview iframe blocked top-level navigation — UI offers window.open fallback
    return { redirected: false, blocked: true, authUrl };
  }
}

export async function exchangeOpenRouterCodeFromUrl(): Promise<{ connected: boolean; error: string | null }> {
  if (typeof window === 'undefined') return { connected: false, error: null };
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  if (!code) {
    return { connected: isOpenRouterConnected(), error: null };
  }

  const verifier = consumePkceVerifier();

  // Strip ?code= from the address bar immediately so refresh doesn't replay a spent code
  try {
    const cleaned = new URL(window.location.href);
    cleaned.searchParams.delete('code');
    window.history.replaceState({}, document.title, cleaned.toString());
  } catch {
    // ignore URL cleanup error
  }

  if (!verifier) {
    return { connected: false, error: 'Missing openrouter_code_verifier for sign-in.' };
  }

  try {
    const res = await fetch(`${OPENROUTER_ORIGIN}/api/v1/auth/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        code_verifier: verifier,
        code_challenge_method: 'S256',
      }),
    });
    if (!res.ok) {
      return { connected: false, error: `OpenRouter sign-in failed (${res.status}).` };
    }
    const data = (await res.json()) as { key?: string };
    if (data && typeof data.key === 'string' && data.key.length > 8) {
      saveOpenRouterKey(data.key);
      return { connected: true, error: null };
    }
    return { connected: false, error: 'OpenRouter did not return a session key.' };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : 'Network failure during OpenRouter sign-in.',
    };
  }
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

  const topTwo = matchTopGoldenBuilds(params.prompt, 2).map((bp) => ({
    id: bp.id,
    brandEn: bp.brandEn,
    brandAr: bp.brandAr,
    currency: bp.currency,
    views: bp.views,
    workflows: bp.workflows,
  }));

  const preferred = params.preferredModel || getSelectedFreeModel();
  const orderedModels: OpenRouterFreeModelId[] = [
    preferred,
    ...OPENROUTER_FREE_MODELS.map((m) => m.id).filter((id) => id !== preferred),
  ];

  const systemPrompt = [
    'You are Endlock Studio Architect Brain.',
    'Given the user prompt and the top 2 matching Golden Reference Builds, return ONLY valid JSON matching PartialBrainDelta:',
    '{ "brandEn"?: string, "brandAr"?: string, "subtitleEn"?: string, "subtitleAr"?: string, "currency"?: "SAR"|"USD", "primaryView"?: "storefront"|"table"|"kanban"|"charts"|"calendar"|"wizard", "addViews"?: string[], "workflows"?: { "vat15"?: boolean, "zakat25"?: boolean, "zatcaQr"?: boolean, "stockDeduction"?: boolean }, "buttonAccentOverride"?: "#D97706"|"#047857"|"#0891B2"|null, "extraItem"?: { "titleEn": string, "titleAr": string, "price": number, "stock": number, "categoryEn": string } }',
    `Top 2 Golden Reference Builds: ${JSON.stringify(topTwo)}`,
  ].join('\n');

  for (const modelId of orderedModels) {
    try {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 9000);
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
          max_tokens: 450,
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

      if (!response.ok) continue;
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = String(data.choices?.[0]?.message?.content || '').trim();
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
      // Try next free model in waterfall before falling back to local 12-layer engine
    }
  }

  return {
    delta: null,
    usedModel: 'local-12-layer-brain',
    usedRemoteAi: false,
    fallbackReason: 'Remote :free model unavailable — used <5ms zero-login local brain',
  };
}
