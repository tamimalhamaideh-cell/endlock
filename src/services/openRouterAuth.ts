/**
 * openRouterAuth.ts — Endlock Studio
 * 1-Click OpenRouter Browser PKCE OAuth (`:free` models) + Zero-Login Local Brain Fallback
 * Zero hardcoded secrets: client-side PKCE code_verifier -> SHA-256 code_challenge -> /api/v1/auth/keys
 */

import { matchTopGoldenBuilds } from './goldenBuildsCatalog';
import type { AppBlueprintGraph, PartialBrainDelta } from './appArchitectBrain';

export const OPENROUTER_FREE_MODELS = [
  {
    id: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    label: 'Nemotron 3 Ultra 550B (:free)',
  },
  {
    id: 'z-ai/glm-5.3:free',
    label: 'GLM 5.3 (:free)',
  },
  {
    id: 'qwen/qwen-2.5-coder-32b-instruct:free',
    label: 'Qwen 2.5 Coder 32B (:free)',
  },
] as const;

export type OpenRouterFreeModelId = (typeof OPENROUTER_FREE_MODELS)[number]['id'];

const PKCE_VERIFIER_STORAGE_KEY = 'endlock_openrouter_pkce_verifier';
const MODEL_PREF_KEY = 'endlock_openrouter_free_model';
const OPENROUTER_ORIGIN = 'https://openrouter.ai';

// Hold user-issued PKCE OAuth session token strictly in memory (never rendered or persisted)
let inMemoryUserOpenRouterKey: string | null = null;

export interface OpenRouterLoginLaunchResult {
  redirected: boolean;
  blocked: boolean;
  authUrl: string;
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
    localStorage.setItem(PKCE_VERIFIER_STORAGE_KEY, verifier);
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function consumePkceVerifier(): string {
  let verifier = '';
  try {
    verifier = localStorage.getItem(PKCE_VERIFIER_STORAGE_KEY) || '';
    localStorage.removeItem(PKCE_VERIFIER_STORAGE_KEY);
  } catch {
    verifier = '';
  }
  if (!verifier) {
    try {
      verifier = sessionStorage.getItem(PKCE_VERIFIER_STORAGE_KEY) || '';
      sessionStorage.removeItem(PKCE_VERIFIER_STORAGE_KEY);
    } catch {
      verifier = '';
    }
  } else {
    try {
      sessionStorage.removeItem(PKCE_VERIFIER_STORAGE_KEY);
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
  return Boolean(inMemoryUserOpenRouterKey);
}

export function disconnectOpenRouter(): void {
  inMemoryUserOpenRouterKey = null;
  try {
    localStorage.removeItem(PKCE_VERIFIER_STORAGE_KEY);
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem(PKCE_VERIFIER_STORAGE_KEY);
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
    return { connected: false, error: 'Missing PKCE code_verifier for OpenRouter sign-in.' };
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
    const payload = (await res.json()) as { key?: string };
    if (payload && typeof payload.key === 'string' && payload.key.length > 8) {
      inMemoryUserOpenRouterKey = payload.key;
      return { connected: true, error: null };
    }
    return { connected: false, error: 'OpenRouter did not return a session token.' };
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
  if (!inMemoryUserOpenRouterKey) {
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
      const timer = window.setTimeout(() => controller.abort(), 9000);
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${inMemoryUserOpenRouterKey}`,
          'X-Title': 'Endlock Studio',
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
      window.clearTimeout(timer);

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
      // Try next :free model in waterfall before falling back to local 12-layer engine
    }
  }

  return {
    delta: null,
    usedModel: 'local-12-layer-brain',
    usedRemoteAi: false,
    fallbackReason: 'Remote :free model unavailable — used <5ms zero-login local brain',
  };
}
