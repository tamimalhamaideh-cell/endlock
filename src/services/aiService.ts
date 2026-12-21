import type {
  BuildActivityEntry,
  BuildStepId,
  CreationType,
  PromptAttachment,
  VirtualFiles,
} from '@/types';
import {
  bundleVirtualFiles,
  ensureDefaultExportInApp,
  ensureReactHookImports,
  ensureScriptOrderInHtml,
  isReactVirtualProject,
  isVanillaHtmlProject,
  orderScriptDependencies,
  parseAiVirtualOutput,
  repairTruncatedTsx,
  sanitizeHtmlPreview,
  sanitizeVirtualFiles,
} from '@/utils/virtualBundler';
import {
  DEFAULT_LANGUAGE,
  getLanguageOption,
  isSupportedLanguage,
  type LanguageCode,
} from '@/i18n/translations';
import { sanitizeScriptTypeScript } from '@/utils/stripTypeScript';
import { getBrandVibeById, type BrandVibeId } from '@/utils/brandVibes';
import { promptRequestsAudioDisabled } from '@/utils/gameRuntimeHelpers';
import { ReferenceSearchEngine } from '@/services/referenceSearchEngine';
import {
  buildLocalePromptInstruction,
  detectPromptLocale,
} from '@/services/universalLocaleEngine';
import { BlueprintHelper } from '@/services/blueprintHelper';
import { CodeForgeEngine } from '@/services/codeForgeEngine';
import { ZeroKeyBrainRouter } from '@/services/zeroKeyBrainRouter';
import {
  BYOK_KEY_STORAGE_KEY,
  BYOK_PROVIDER_STORAGE_KEY,
  clearAllNamedByokKeys,
  deleteNamedByokKey,
  ensureActiveByokConfig,
  getActiveByokConfigSync,
  getByokProviderLabel,
  isValidByokProvider,
  listNamedByokKeys,
  revealNamedByokKey,
  saveNamedByokKey,
  setActiveNamedByokKey,
  subscribeByokVaultUpdates,
  type ByokConfig,
  type ByokProvider,
  type NamedByokKeyMetadata,
} from '@/utils/byokVault';
import {
  clearStudioOpenRouterKey,
  getStudioOpenRouterKey,
  OPENROUTER_CHAT_URL,
  OPENROUTER_FREE_WATERFALL_MODELS,
  OPENROUTER_KEY_UPDATED_EVENT,
  OpenRouterAuthRequiredError,
  postOpenRouterChatWithWaterfall,
  buildCleanHeaders,
  sanitizeAsciiHeaderValue,
} from '@/utils/openRouterOAuth';

// ---------------------------------------------------------------------------
// Zero-Key Browser OpenRouter PKCE Client (openrouter/free waterfall)
// ---------------------------------------------------------------------------

export const SELECTED_MODEL_TIER_STORAGE_KEY = 'endlock_selected_model_tier';

export {
  BYOK_KEY_STORAGE_KEY,
  BYOK_PROVIDER_STORAGE_KEY,
  deleteNamedByokKey,
  getByokProviderLabel,
  isValidByokProvider,
  listNamedByokKeys,
  revealNamedByokKey,
  saveNamedByokKey,
  setActiveNamedByokKey,
  subscribeByokVaultUpdates,
  type ByokConfig,
  type ByokProvider,
  type NamedByokKeyMetadata,
};

export type FrontierModelId =
  | 'openrouter/free'
  | 'z-ai/glm-5.3:free'
  | 'deepseek/deepseek-chat'
  | 'z-ai/glm-5'
  | 'qwen/qwen3-coder'
  | 'moonshotai/kimi-k2'
  | 'google/gemini-4-hydrogen'
  | 'anthropic/claude-opus-5.5';

export const OPENROUTER_DIRECT_GATEWAY_URL = OPENROUTER_CHAT_URL;
export const OPENROUTER_MODEL_ID = OPENROUTER_FREE_WATERFALL_MODELS[0];
export const OPENROUTER_AUTH_REQUIRED_EVENT = 'endlock:openrouter-auth-required';
export const OPENROUTER_SESSION_UPDATED_EVENT = OPENROUTER_KEY_UPDATED_EVENT;

export const STUDIO_KERNEL_FORCE_MULTIPLIER_PROMPT = [
  'PRE-BUNDLED BABYLONAAAKERNEL STAGES 1-6 BUILDER:',
  'Output TDD.json, gameData.json, AND a bespoke classic-JS gameScene.js (~300-480 lines) wired directly to BabylonAAAKernel:',
  '- Stage 1: window.GameFSM (7 states), kernel.loop.registerPhysicsTick(fn) (FIXED_DT=1/60), window.BudgetMonitor (maxDrawCalls:120, maxVisibleTriangles:120000).',
  '- Stage 2: window.MeshForge3D (characters, vehicles, stadium bowls, city facades, heightmap terrain, props), window.PBRTextureBaker (7 cached 512x512 presets), window.SkeletalRigEngine (hierarchical joints, procedural blending, groundSnap, playerSkin.json sync).',
  '- Stage 3: window.WorldECS (Input->AI->Physics->Collision->Animation->Cleanup, reset()), window.SpatialPoolEngine (ObjectPool + O(n) Spatial Hash Grid), window.PhysicsFeelEngine (Magnus curve, drift/grip/suspension, coyote/air-control), window.TacticalAIEngine (5 utility states + RVO separation).',
  '- Stage 4: window.RenderBatcher (ThinInstance + freezeWorldMatrix), window.LightingDirector (IBL env cubemap + PCF soft shadows + FOGMODE_EXP2), window.PostFXDirector (HDR Bloom, ACES, FXAA, Vignette, setSpeedBoost), window.RenderGovernor (rolling 1.0->1.35 scale).',
  '- Stage 5: window.FoleyAudioEngine (3D PannerNode impulse SFX, ambient bed, mute toggle), window.ActionCameraDirector (spring look-ahead, trauma shake, 40ms hit-stop, FOV 65->78), window.NetSyncEngine (0ms prediction, 60ms interpolation), window.VoiceDirector (ar-SA/en-US callouts).',
  '- Stage 6: window.FlavorSeasoningEngine (popups, 120ms input buffer, 100ms coyote, dust/trails, hit-flash, 0.4s slow-mo), window.StudioProfiler (resetAndCleanup), window.AutoQAStressSuite (3-Bot QA).',
  '- Prompt 4/4 (Streaming, Micro-Detail & Cutscenes): Emit ONLY a tiny "assetPack": "sports" | "vehicles" | "action" | "arcade" tag inside gameData.json (never heavy geometry or large URLs); runtime hooks window.CompressedAssetStreamer (async background Draco/Meshopt/KTX2 streaming + mip clamp), window.MicroDetailShader (triplanar procedural micro-detail, applyHeadLookAt, applyTurnBanking), and window.CutsceneDirector (COUNTDOWN intro, REPLAY 120-frame slow-mo, POST_MATCH orbit; auto-skip in __AI_TEST_MODE__).',
  '- Route ALL pickups/hits/goals through window.addScore(points) (only in ACTIVE_MATCH; auto-enter on window.__AI_TEST_MODE__) and guard any .toGlobal() call.',
  'Return exact blocks: ===FILE: TDD.json=== ... ===END_FILE===, ===FILE: gameData.json=== ... ===END_FILE===, and ===FILE: gameScene.js=== ... ===END_FILE===.',
].join('\n');

export const APP_KERNEL_FORCE_MULTIPLIER_PROMPT = [
  'PRE-BUNDLED ENTERPRISEAPPKERNEL FORCE MULTIPLIER (5x-10x Token Efficiency):',
  'Output ONLY a compact APP_RECIPE.json (~50 lines) + short custom rules.js (<=100 lines).',
  'DO NOT rewrite router, auth, charts, or UI shell—wire directly to EnterpriseAppKernel:',
  '- 8 App Atoms: authVaultAtom (Puter RBAC), dataStoreAtom (puter.kv + IndexedDB), commerceAtom (Lemon Squeezy / Moyasar Checkout), analyticsAtom (KPI + jsPDF/SheetJS Excel), aiWorkflowAtom (automations), socialLiveAtom (Trystero/Gun Live Chat), bookingAtom (calendar), mediaDocAtom (Media/Kanban)',
  '- App Stage 3 (Reactive State, Optimistic UI & Sync): window.AppReactiveStore (entities[table][id], live search/filter/sort), window.AppOptimisticEngine (0ms mutation + 5s bilingual Undo toast + rollback), window.AppOfflineQueue (drafts + offline mutations), window.AppLiveSyncBus (BroadcastChannel + adapter pub/sub).',
  '- App Stage 4 (Checkout, Automations & Docs): window.AppLedgerMath (exact integer 15% KSA VAT), window.AppWorkflowFSM, window.AppCheckoutEngine (Mada/Apple Pay Moyasar, Lemon Squeezy/Stripe, COD, idempotency keys, webhook sim), window.AppAutomationEngine (declarative JSON triggers: onOrderPaid, onStockBelow(5), onBookingConfirmed), window.AppDocumentEngine (bilingual Tax Invoice + QR + UTF-8 BOM CSV), window.AppTenantGuard (strict tenantId isolation).',
  '- App Stage 5 (Zero-Trust Security, Integrity & Audit): window.AppXSSShield (input/URL/DOM/upload sanitizer), window.AppRBACEngine (closed-memory role matrix), window.AppIntegrityVault (SHA-256 signing + canonical price anti-tampering + role escalation block), window.AppRateGuard (sliding-window limiter), window.AppAuditLog (hash-chained audit trail + Staff PII masking).',
  '- App Stage 6 (Seasoning, Virtualizer & 3-Bot QA): window.AppFlavorSeasoning (count-ups, checkout confetti, bilingual Ctrl/Cmd+K command palette), window.AppPerformanceGovernor (auto-virtualizes >50 rows for 5,000+ row 60-120FPS + route cleanup), window.AppAutoQASuite (3-Bot E2E Journey, RTL/Viewport & Security Penetration QA).',
  '- Built-in Arabic RTL / English LTR mirroring + 4-Layer Security Shield.',
  'Return exact JSON/JS blocks wired to EnterpriseAppKernel.',
].join('\n');

export interface FrontierModelOption {
  id: FrontierModelId;
  label: string;
  shortLabel: string;
  badge: string;
  isFreeTier: boolean;
}

export const FRONTIER_MODEL_OPTIONS: FrontierModelOption[] = [
  {
    id: 'openrouter/free',
    label: 'OpenRouter Free (50/day)',
    shortLabel: 'OpenRouter Free',
    badge: 'Free',
    isFreeTier: true,
  },
  {
    id: 'z-ai/glm-5.3:free',
    label: 'GLM-5.3 Free (OAuth PKCE)',
    shortLabel: 'GLM-5.3 Free',
    badge: 'Free',
    isFreeTier: true,
  },
  {
    id: 'deepseek/deepseek-chat',
    label: 'DeepSeek Chat (Zero-Key)',
    shortLabel: 'DeepSeek',
    badge: 'Free',
    isFreeTier: true,
  },
];

const GEMINI_BYOK_MODELS = ['gemini-2.5-flash', 'gemini-4-hydrogen'] as const;
const OPENROUTER_BYOK_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models';
const OPENROUTER_PRIMARY_FREE_MODEL = 'openrouter/free';
const OPENROUTER_THINKING_EXCLUDE_REGEX =
  /(?:thinking|reason|qwq|toolcall|lyria|(?:^|[/:_-])(?:r1|o1|o3)(?:$|[/:_-]))/i;
const OPENROUTER_FALLBACK_FREE_MODELS = [
  OPENROUTER_PRIMARY_FREE_MODEL,
  'qwen/qwen3-coder:free',
  'mistralai/devstral-small:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemma-3-27b-it:free',
];

let cachedOpenRouterFreeModels: string[] = [];
let cachedOpenRouterFreeModelsAt = 0;
const OPENROUTER_MODELS_CACHE_TTL_MS = 5 * 60 * 1000;

function scoreOpenRouterFreeModel(id: string): number {
  const lower = id.toLowerCase();
  let score = 0;
  if (lower.endsWith(':free')) score += 40;
  if (/coder|devstral|qwen/.test(lower)) score += 35;
  if (/llama|gemma|mistral|deepseek/.test(lower)) score += 25;
  if (/flash|mini|small|fast/.test(lower)) score += 15;
  return score;
}

async function getDynamicOpenRouterFreeModels(signal?: AbortSignal): Promise<string[]> {
  const now = Date.now();
  if (
    cachedOpenRouterFreeModels.length > 0 &&
    now - cachedOpenRouterFreeModelsAt < OPENROUTER_MODELS_CACHE_TTL_MS
  ) {
    return cachedOpenRouterFreeModels;
  }

  try {
    const res = await fetch(OPENROUTER_MODELS_URL, { method: 'GET', signal });
    if (!res.ok) return OPENROUTER_FALLBACK_FREE_MODELS;
    const payload = (await res.json()) as {
      data?: Array<{
        id?: unknown;
        pricing?: { prompt?: unknown } | null;
        architecture?: { output_modalities?: unknown } | null;
      }>;
    };
    const entries = Array.isArray(payload?.data) ? payload.data : [];
    const ranked: Array<{ id: string; score: number }> = [];
    for (const entry of entries) {
      if (!entry || typeof entry.id !== 'string') continue;
      const id = entry.id.trim();
      if (!id || id === OPENROUTER_PRIMARY_FREE_MODEL) continue;
      if (OPENROUTER_THINKING_EXCLUDE_REGEX.test(id)) continue;

      const outMods = entry.architecture?.output_modalities;
      if (Array.isArray(outMods) && (!outMods.includes('text') || outMods.includes('audio'))) {
        continue;
      }

      const promptPrice = entry.pricing?.prompt;
      const isFree =
        id.endsWith(':free') ||
        (entry.pricing != null &&
          promptPrice !== undefined &&
          promptPrice !== '' &&
          Number(promptPrice) === 0);
      if (isFree) {
        ranked.push({ id, score: scoreOpenRouterFreeModel(id) });
      }
    }

    ranked.sort((a, b) => b.score - a.score);
    const list: string[] = [OPENROUTER_PRIMARY_FREE_MODEL];
    for (const item of ranked) {
      if (!list.includes(item.id)) list.push(item.id);
      if (list.length >= 16) break;
    }

    cachedOpenRouterFreeModels = list;
    cachedOpenRouterFreeModelsAt = now;
    return list;
  } catch {
    return OPENROUTER_FALLBACK_FREE_MODELS;
  }
}

type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

type MessageContent = string | ContentPart[];

type ChatMsg = { role: 'system' | 'user' | 'assistant'; content: MessageContent };

type ChatPurpose = 'plan' | 'build' | 'edit' | 'heal' | 'brainstorm' | 'explain';

interface OpenAiPayloadChunk {
  text?: string;
  content?: string;
  response?: string;
  output?: string;
  choices?: Array<{
    text?: string;
    delta?: { content?: string; text?: string };
    message?: { content?: string };
  }>;
}

export type BuildActivityInput = Omit<BuildActivityEntry, 'id' | 'timestamp'>;

export interface AiRequestCallbacks {
  onStatus?: (message: string) => void;
  onStreamChunk?: (partialText: string) => void;
  onPlanChecklist?: (items: string[]) => void;
  onIntermediateResult?: (snapshot: {
    code: string;
    files: VirtualFiles;
    effectiveType: CreationType;
    milestoneIndex: number;
    totalMilestones: number;
    milestoneTitle: string;
  }) => void;
  onActivity?: (activity: BuildActivityInput) => void;
  onStepPhase?: (phase: BuildStepId, detail?: string) => void;
  signal?: AbortSignal;
}

export interface ClarifyingQuestion {
  question: string;
  options: string[];
  hint?: string;
  originalPrompt: string;
}

export interface GenerateCodeContextOptions {
  activeFilePath?: string;
  selectedTarget?: string;
  activeVibe?: BrandVibeId | null;
  skipClarification?: boolean;
}

export interface GenerateCodeResult {
  code: string;
  files?: VirtualFiles;
  reply: string;
  suggestions?: string[];
  effectiveType?: CreationType;
  codeChanged?: boolean;
  cancelled?: boolean;
  error?: string;
  clarifyingQuestion?: ClarifyingQuestion;
}

class GenerationCancelledError extends Error {
  constructor() {
    super('Generation stopped.');
    this.name = 'GenerationCancelledError';
  }
}

class ChatApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ChatApiError';
    this.status = status;
  }
}

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (err instanceof GenerationCancelledError) return true;
  if (!signal && err instanceof Error && err.name === 'AbortError') return true;
  return false;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new GenerationCancelledError();
  }
}

async function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  throwIfAborted(signal);
  if (!signal) return promise;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new GenerationCancelledError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      val => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      err => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

// ---------------------------------------------------------------------------
// Email Gate & Optional BYOK Persistence (endlock_user_email)
// ---------------------------------------------------------------------------

const quotaListeners = new Set<() => void>();

export function subscribeQuotaUpdates(listener: () => void): () => void {
  quotaListeners.add(listener);
  const unsubVault = subscribeByokVaultUpdates(listener);
  return () => {
    quotaListeners.delete(listener);
    unsubVault();
  };
}

function emitQuotaUpdate(): void {
  for (const listener of quotaListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

export function isValidFrontierModelId(raw: string): raw is FrontierModelId {
  return FRONTIER_MODEL_OPTIONS.some(opt => opt.id === raw);
}

export function getSelectedModelTier(): FrontierModelId {
  if (typeof window === 'undefined') return 'openrouter/free';
  try {
    const raw = (localStorage.getItem(SELECTED_MODEL_TIER_STORAGE_KEY) || '').trim();
    return isValidFrontierModelId(raw) ? raw : 'openrouter/free';
  } catch {
    return 'openrouter/free';
  }
}

export function setSelectedModelTier(model: FrontierModelId): void {
  const next = isValidFrontierModelId(model) ? model : 'openrouter/free';
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SELECTED_MODEL_TIER_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }
  emitQuotaUpdate();
}

export function maskUserEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const atIdx = normalized.indexOf('@');
  if (atIdx <= 0) return '';
  const local = normalized.slice(0, atIdx);
  const domain = normalized.slice(atIdx + 1);
  if (!domain) return '';
  const dots = local.includes('*')
    ? '.........'
    : '.'.repeat(Math.min(Math.max(local.length, 3), 9));
  return `${dots}@${domain}`;
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••••••••••';
  return `••••••••••••${trimmed.slice(-4)}`;
}

export function sanitizeClientErrorMessage(
  raw: string,
  fallback = 'Request failed. Please try again.'
): string {
  let cleaned = (raw || '').trim();
  if (!cleaned) return fallback;
  cleaned = cleaned.replace(/\r?\n\s*at\s+.*$/gis, '').trim();
  cleaned = cleaned.replace(/([?&](?:api_?)?key=)[^&\s"'`]+/gi, '$1[REDACTED]');
  cleaned = cleaned.replace(/Bearer\s+[A-Za-z0-9._~+/=-]{6,}/gi, 'Bearer [REDACTED]');
  cleaned = cleaned.replace(
    /\b(?:AIza[0-9A-Za-z_-]{10,}|gsk_[0-9A-Za-z_-]{10,}|sk-[0-9A-Za-z_-]{10,}|gh[pousr]_[0-9A-Za-z_-]{10,}|github_pat_[0-9A-Za-z_-]{10,})\b/g,
    '[REDACTED_KEY]'
  );
  cleaned = cleaned.replace(/https?:\/\/[^\s"'`<>]+/gi, '[external-service]');
  cleaned = cleaned.replace(
    /[^\s@"'`<>]+@[^\s@"'`<>]+\.[^\s@"'`<>]{2,}/g,
    match => maskUserEmail(match) || '[email]'
  );
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  if (
    cleaned &&
    (isPuterFundingOrBalanceError(cleaned) ||
      (/puter(?:\.js|\.ai)?/i.test(cleaned) && isPuterQuotaOrRateError(cleaned)))
  ) {
    return 'Switching to a backup AI model. Please try again in a moment.';
  }
  return cleaned ? cleaned.slice(0, 260) : fallback;
}

export function getStoredByokProvider(): ByokProvider {
  const active = getActiveByokConfigSync();
  if (active) return active.provider;
  const list = listNamedByokKeys();
  return list[0]?.provider ?? 'gemini';
}

export function getStoredByokKey(): string {
  return '';
}

export function getStoredByokConfig(): ByokConfig | null {
  return null;
}

export async function setStoredByokConfig(
  provider: ByokProvider,
  rawKey: string,
  name?: string
): Promise<ByokConfig> {
  const apiKey = rawKey.trim();
  if (!apiKey) {
    throw new Error('Please paste an API key before saving.');
  }
  await saveNamedByokKey(name || `My ${getByokProviderLabel(provider)} Key`, provider, apiKey, true);
  emitQuotaUpdate();
  return { provider, apiKey };
}

export function clearStoredByokConfig(): void {
  clearAllNamedByokKeys();
  emitQuotaUpdate();
}

export function isTransientRateLimitError(msg: string): boolean {
  return /\b429\b|rate[\s_-]*limit|too[\s_-]*many[\s_-]*requests|temporarily[\s_-]*(?:busy|unavailable)|overloaded|try[\s_-]*again[\s_-]*shortly/i.test(
    msg
  );
}

export function isPuterFundingOrBalanceError(msg: string): boolean {
  return /low[\s_-]*balance|funding|please[\s_-]*upgrade|\bupgrade\b|insufficient|out[\s_-]*of[\s_-]*(?:credit|fund|token|balance)|not[\s_-]*enough[\s_-]*(?:credit|fund|balance)|payment[\s_-]*required|\b402\b|no[\s_-]*funds|add[\s_-]*funds|top[\s_-]*up|account[\s_-]*balance|billing/i.test(
    msg
  );
}

export function isPuterQuotaOrRateError(msg: string): boolean {
  return (
    isPuterFundingOrBalanceError(msg) ||
    isTransientRateLimitError(msg) ||
    /daily[\s_-]*(?:free[\s_-]*)?(?:quota|limit)|quota[\s_-]*(?:exceeded|exhausted|reached)|usage[\s_-]*limit|limit[\s_-]*reached|free[\s_-]*tier[\s_-]*limit/i.test(
      msg
    )
  );
}

export function isPuterAccountWideQuotaError(msg: string): boolean {
  return /daily[\s_-]*(?:free[\s_-]*)?(?:quota|limit)|account[\s_-]*(?:balance|limit|quota)|low[\s_-]*balance|please[\s_-]*upgrade|funding[\s_-]*required|no[\s_-]*funds|add[\s_-]*funds|usage[\s_-]*limit[\s_-]*reached/i.test(
    msg
  );
}

export function isCreditOrQuotaError(msg: string): boolean {
  if (/puter(?:\.js|\.ai)?/i.test(msg)) {
    return false;
  }
  if (/low[\s_-]*balance|please[\s_-]*upgrade|add[\s_-]*funds|funding[\s_-]*required/i.test(msg)) {
    return false;
  }
  if (
    isTransientRateLimitError(msg) &&
    !/insufficient|out\s*of\s*credit|zero\s*balance|billing|payment\s*required|\b402\b/i.test(msg)
  ) {
    return false;
  }
  return /insufficient|out\s*of\s*credit|credit\s*(?:exhausted|depleted|balance)|balance\s*(?:too\s*low|exhausted|zero)|quota\s*(?:exceeded|exhausted)|billing|payment\s*required|\b402\b|usage\s*limit\s*reached/i.test(
    msg
  );
}

function getErrorMessage(err: unknown, fallback = 'Unknown error'): string {
  if (typeof err === 'string' && err.trim()) {
    return sanitizeClientErrorMessage(err, fallback);
  }
  if (err && typeof err === 'object' && 'message' in err) {
    const rawMsg = (err as { message?: unknown }).message;
    if (rawMsg !== undefined && rawMsg !== null && String(rawMsg).trim()) {
      return sanitizeClientErrorMessage(String(rawMsg), fallback);
    }
  }
  try {
    const str = String(err);
    return str && str !== '[object Object]'
      ? sanitizeClientErrorMessage(str, fallback)
      : fallback;
  } catch {
    return fallback;
  }
}

function hasImageParts(messages: ChatMsg[]): boolean {
  return messages.some(
    m => Array.isArray(m.content) && m.content.some(part => part.type === 'image_url')
  );
}

function messageContentToText(content: MessageContent): string {
  if (typeof content === 'string') return content;
  return content
    .map(part => (part.type === 'text' ? part.text : '[Attached reference image]'))
    .join('\n');
}

function toPlainTextMessages(
  messages: ChatMsg[]
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  return messages.map(m => ({
    role: m.role,
    content: messageContentToText(m.content),
  }));
}

function formatOpenRouterModelName(model: string): string {
  if (model === 'openrouter/free') return 'OpenRouter Free';
  if (model === 'z-ai/glm-5.3:free') return 'GLM-5.3 Free';
  if (model === 'deepseek/deepseek-chat') return 'DeepSeek Chat';
  return model;
}

export { OpenRouterAuthRequiredError };

export function notifyOpenRouterAuthRequired(): void {
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent(OPENROUTER_AUTH_REQUIRED_EVENT));
    } catch {
      // ignore event dispatch errors
    }
  }
}

// ---------------------------------------------------------------------------
// Zero-Error Local IndexedDB Vault (Default alongside localStorage)
// ---------------------------------------------------------------------------

const LOCAL_IDB_NAME = 'endlock_local_vault_v1';
const LOCAL_IDB_STORE = 'kv';

function openLocalVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(LOCAL_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(LOCAL_IDB_STORE)) {
          db.createObjectStore(LOCAL_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readLocalIdbValue(key: string): Promise<string | null> {
  const db = await openLocalVaultDb();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(LOCAL_IDB_STORE, 'readonly');
      const req = tx.objectStore(LOCAL_IDB_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeLocalIdbValue(key: string, value: string): Promise<void> {
  const db = await openLocalVaultDb();
  if (!db) return;
  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(LOCAL_IDB_STORE, 'readwrite');
      tx.objectStore(LOCAL_IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ---------------------------------------------------------------------------
// Puter.js Overlay DOM Guard & On-Demand Hosting Publisher (0 AI Tokens)
// ---------------------------------------------------------------------------

const PUTER_USAGE_OVERLAY_RE =
  /out of usage|usage limit|low balance|out of credits|upgrade your|upgrade plan|quota exceeded|insufficient balance|add funds/i;

export function setPuterUserActionActive(active: boolean): void {
  if (typeof window === 'undefined') return;
  (window as unknown as { __ENDLOCK_PUTER_USER_ACTION__?: boolean }).__ENDLOCK_PUTER_USER_ACTION__ = active;
}

/**
 * Immediately removes any Puter.js 'Out of Usage' / 'Upgrade' overlay if Puter's script
 * ever injects one into the document outside #root.
 */
export function installPuterOverlayGuard(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const shouldRemoveNode = (node: Element): boolean => {
    const root = document.getElementById('root');
    if (root && (node === root || root.contains(node))) return false;
    const tag = node.tagName.toLowerCase();
    if (tag === 'html' || tag === 'head' || tag === 'body' || tag === 'script' || tag === 'style' || tag === 'link') {
      return false;
    }

    const userActionActive = Boolean(
      (window as unknown as { __ENDLOCK_PUTER_USER_ACTION__?: boolean }).__ENDLOCK_PUTER_USER_ACTION__
    );
    const idAndClass = `${node.id || ''} ${typeof node.className === 'string' ? node.className : ''}`;
    const srcAttr = node.getAttribute('src') || '';
    const isPuterTagged =
      /puter/i.test(tag) ||
      /puter/i.test(idAndClass) ||
      /puter\.com/i.test(srcAttr) ||
      Boolean(node.querySelector?.('iframe[src*="puter.com"], [class*="puter"], [id*="puter"]'));

    if (!isPuterTagged) {
      const style = window.getComputedStyle(node);
      if (style.position !== 'fixed') return false;
      const text = `${node.textContent || ''} ${node.shadowRoot?.textContent || ''}`;
      return /puter/i.test(text) && PUTER_USAGE_OVERLAY_RE.test(text);
    }

    const text = `${node.textContent || ''} ${node.shadowRoot?.textContent || ''}`;
    if (PUTER_USAGE_OVERLAY_RE.test(text)) return true;
    // Remove unsolicited Puter modal/iframe overlays when user did NOT click Cloud Sync / Publish
    if (!userActionActive && (tag === 'iframe' || /modal|dialog|overlay|popup|backdrop/i.test(idAndClass))) {
      return true;
    }
    return false;
  };

  const sweep = () => {
    try {
      const body = document.body;
      if (!body) return;
      let removed = false;
      for (const child of Array.from(body.children)) {
        if (shouldRemoveNode(child)) {
          child.remove();
          removed = true;
        }
      }
      for (const el of Array.from(document.querySelectorAll('iframe[src*="puter.com"], [id*="puter"], [class*="puter-dialog"], [class*="puter-modal"], [class*="puter-overlay"]'))) {
        if (shouldRemoveNode(el)) {
          el.remove();
          removed = true;
        }
      }
      if (removed && document.body.style.overflow === 'hidden') {
        document.body.style.overflow = '';
      }
    } catch {
      // ignore DOM sweep errors
    }
  };

  sweep();
  const observer = new MutationObserver(mutations => {
    const root = document.getElementById('root');
    const hasExternalAddition = mutations.some(m => {
      if (m.addedNodes.length === 0) return false;
      if (!root) return true;
      return !(m.target === root || root.contains(m.target));
    });
    if (hasExternalAddition) sweep();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  return () => observer.disconnect();
}

/**
 * Puter.js Outer-Shell Live Hosting Publisher (0 AI Tokens):
 * Writes the built single-file app/game HTML to puter.fs and publishes a live shareable URL via puter.hosting.create.
 * Invoked ONLY when the user explicitly clicks Host Live / Publish.
 */
export async function publishProjectToPuterHosting(
  html: string,
  slugHint = 'endlock-project'
): Promise<{ ok: boolean; url?: string; error?: string; mode: 'puter-hosting' | 'unavailable' }> {
  if (typeof window === 'undefined') {
    return { ok: false, mode: 'unavailable', error: 'Hosting requires a browser session.' };
  }
  const puter = (window as unknown as {
    puter?: {
      auth?: { isSignedIn?: () => boolean; signIn?: () => Promise<unknown> };
      fs?: {
        mkdir?: (path: string, opts?: { createMissingParents?: boolean }) => Promise<unknown>;
        write?: (path: string, data: string, opts?: { createMissingParents?: boolean }) => Promise<unknown>;
      };
      hosting?: {
        create?: (subdomain: string, dirPath: string) => Promise<{ subdomain?: string; url?: string }>;
      };
    };
  }).puter;

  if (!puter?.fs?.write || !puter?.hosting?.create) {
    return {
      ok: false,
      mode: 'unavailable',
      error: 'Connect Puter.js Cloud Sync first to publish live shareable URLs via puter.hosting.',
    };
  }

  setPuterUserActionActive(true);
  try {
    if (puter.auth?.isSignedIn && !puter.auth.isSignedIn() && puter.auth.signIn) {
      await puter.auth.signIn();
    }
    const cleanSlug = slugHint
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28) || 'endlock-app';
    const subdomain = `${cleanSlug}-${Math.random().toString(36).slice(2, 7)}`;
    const dirPath = `/endlock-hosted/${subdomain}`;
    if (puter.fs.mkdir) {
      await puter.fs.mkdir(dirPath, { createMissingParents: true }).catch(() => {});
    }
    await puter.fs.write(`${dirPath}/index.html`, html, { createMissingParents: true });
    const site = await puter.hosting.create(subdomain, dirPath);
    const liveUrl =
      site?.url || (site?.subdomain ? `https://${site.subdomain}.puter.site` : `https://${subdomain}.puter.site`);
    return { ok: true, mode: 'puter-hosting', url: liveUrl };
  } catch (err) {
    return {
      ok: false,
      mode: 'puter-hosting',
      error: err instanceof Error ? err.message : 'Could not publish via Puter Hosting.',
    };
  } finally {
    setPuterUserActionActive(false);
  }
}

// ---------------------------------------------------------------------------
// Response Parsing, SSE Streaming & Mid-File Continuation Helpers
// ---------------------------------------------------------------------------

function extractOpenAiChunkText(part: OpenAiPayloadChunk | string | null | undefined): string {
  if (!part) return '';
  if (typeof part === 'string') return part;
  const firstChoice = part.choices?.[0];
  if (firstChoice) {
    const choiceText =
      firstChoice.delta?.content ||
      firstChoice.delta?.text ||
      firstChoice.message?.content ||
      firstChoice.text ||
      '';
    if (choiceText) return choiceText;
  }
  if (typeof part.content === 'string' && part.content) return part.content;
  if (typeof part.text === 'string' && part.text) return part.text;
  if (typeof part.response === 'string' && part.response) return part.response;
  if (typeof part.output === 'string' && part.output) return part.output;
  return '';
}

function unwrapOpenAiPayload(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('data:')) {
    let sseAccumulated = '';
    let parsedSseCount = 0;
    for (const line of trimmed.split('\n')) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const payload = t.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const json = JSON.parse(payload) as OpenAiPayloadChunk;
        const chunk = extractOpenAiChunkText(json);
        if (chunk) {
          sseAccumulated += chunk;
          parsedSseCount++;
        }
      } catch {
        // ignore partial/non-JSON SSE frames
      }
    }
    if (parsedSseCount > 0 && sseAccumulated.trim()) {
      return sseAccumulated;
    }
  }

  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (typeof parsed === 'string' && parsed.trim()) return parsed;
      if (parsed && typeof parsed === 'object') {
        const extracted = extractOpenAiChunkText(parsed as OpenAiPayloadChunk);
        if (extracted) return extracted;
      }
    } catch {
      // return raw if not JSON
    }
  }

  return raw;
}

function isGatewaySiteHtmlShell(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (!/^<!DOCTYPE\s+html/i.test(trimmed) && !/^<html/i.test(trimmed)) return false;
  if (/<<<FILE:|import\s+React|function\s+App\b|export\s+default|"App\.tsx"/i.test(trimmed)) {
    return false;
  }
  return (
    /<div\s+id=["'](?:root|__next|app)["']/i.test(trimmed) ||
    /<script[^>]+src=["']\/(?:assets|_next)\//i.test(trimmed)
  );
}

function extractOpenAiChunkError(part: unknown): string {
  if (!part || typeof part !== 'object') return '';
  const err = (part as { error?: unknown }).error;
  if (!err) return '';
  if (typeof err === 'string' && err.trim()) return err.trim();
  if (typeof err === 'object') {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg.trim();
  }
  return 'AI service returned an error.';
}

async function readSseStream(
  res: Response,
  onStreamChunk?: (partial: string) => void,
  signal?: AbortSignal,
  onRawPartial?: (accumulated: string) => void
): Promise<string> {
  throwIfAborted(signal);
  if (!res.body) {
    const raw = await raceWithAbort(res.text(), signal);
    const text = unwrapOpenAiPayload(raw);
    onRawPartial?.(text);
    onStreamChunk?.(text);
    return text;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let rawFallback = '';
  let streamErrorMsg = '';

  const processFrameLine = (rawLine: string) => {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith(':')) return;
    let payload = '';
    if (trimmed.startsWith('data:')) {
      payload = trimmed.slice(5).trim();
    } else if (trimmed.startsWith('{')) {
      payload = trimmed;
    } else {
      return;
    }
    if (!payload || payload === '[DONE]') return;
    try {
      const json = JSON.parse(payload) as OpenAiPayloadChunk;
      const errMsg = extractOpenAiChunkError(json);
      if (errMsg && !streamErrorMsg) {
        streamErrorMsg = errMsg;
      }
      const delta = extractOpenAiChunkText(json);
      if (delta) {
        accumulated += delta;
        onRawPartial?.(accumulated);
        onStreamChunk?.(accumulated);
      }
    } catch {
      // ignore partial JSON chunk
    }
  };

  try {
    while (true) {
      throwIfAborted(signal);
      const { done, value } = await raceWithAbort(reader.read(), signal);
      if (done) break;
      const decoded = decoder.decode(value, { stream: true });
      rawFallback += decoded;
      buffer += decoded;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        processFrameLine(line);
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      for (const line of buffer.split('\n')) {
        processFrameLine(line);
      }
    }

    if (!accumulated.trim() && rawFallback.trim()) {
      const unwrapped = unwrapOpenAiPayload(rawFallback);
      if (unwrapped.trim()) {
        accumulated = unwrapped;
        onRawPartial?.(accumulated);
        onStreamChunk?.(accumulated);
      }
    }

    if (!accumulated.trim() && streamErrorMsg) {
      throw new ChatApiError(sanitizeClientErrorMessage(streamErrorMsg), 502);
    }

    return accumulated;
  } catch (err) {
    if (accumulated.trim().length >= 400) {
      onRawPartial?.(accumulated);
      onStreamChunk?.(accumulated);
      return accumulated;
    }
    if (accumulated.trim()) {
      onRawPartial?.(accumulated);
    }
    reader.cancel().catch(() => {});
    throw err;
  }
}

async function readResponseText(
  res: Response,
  onStreamChunk?: (partial: string) => void,
  signal?: AbortSignal,
  onRawPartial?: (accumulated: string) => void
): Promise<string> {
  throwIfAborted(signal);
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/event-stream')) {
    return readSseStream(res, onStreamChunk, signal, onRawPartial);
  }

  if (!res.body || contentType.includes('application/json')) {
    const raw = await raceWithAbort(res.text(), signal);
    const unwrapped = unwrapOpenAiPayload(raw);
    onRawPartial?.(unwrapped);
    onStreamChunk?.(unwrapped);
    return unwrapped;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let accumulated = '';
  try {
    while (true) {
      throwIfAborted(signal);
      const { done, value } = await raceWithAbort(reader.read(), signal);
      if (done) break;
      accumulated += decoder.decode(value, { stream: true });
      onRawPartial?.(accumulated);
      const trimmedAcc = accumulated.trimStart();
      if (!trimmedAcc.startsWith('{') && !trimmedAcc.startsWith('data:')) {
        onStreamChunk?.(accumulated);
      }
    }
    accumulated += decoder.decode();
    const unwrapped = unwrapOpenAiPayload(accumulated);
    onRawPartial?.(unwrapped);
    onStreamChunk?.(unwrapped);
    return unwrapped;
  } catch (err) {
    const unwrappedPartial = unwrapOpenAiPayload(accumulated);
    if (unwrappedPartial.trim().length >= 400) {
      onRawPartial?.(unwrappedPartial);
      onStreamChunk?.(unwrappedPartial);
      return unwrappedPartial;
    }
    if (accumulated.trim()) {
      onRawPartial?.(unwrappedPartial);
    }
    reader.cancel().catch(() => {});
    throw err;
  }
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fullMatch = trimmed.match(/^```(?:[a-zA-Z0-9_-]+)?\s*\n([\s\S]*?)```$/);
  if (fullMatch) return fullMatch[1].trim();
  const innerMatch = trimmed.match(/```(?:html|htm|tsx|jsx|ts|js|css)?\s*\n([\s\S]*?)```/i);
  if (innerMatch && innerMatch[1].trim()) return innerMatch[1].trim();
  return trimmed;
}

function extractHtmlDocumentFromProse(raw: string): { html: string; prose: string | null } | null {
  const docMatch = raw.match(/(<!DOCTYPE\s+html[\s\S]*|<html[\s\S]*)/i);
  if (!docMatch || docMatch.index === undefined) return null;
  const leading = raw.slice(0, docMatch.index).trim();
  let html = docMatch[1].trim();
  const endHtmlIdx = html.toLowerCase().lastIndexOf('</html>');
  let trailing = '';
  if (endHtmlIdx !== -1) {
    trailing = html.slice(endHtmlIdx + 7).trim();
    html = html.slice(0, endHtmlIdx + 7);
  }
  const prose = [leading, trailing].filter(Boolean).join('\n\n').trim() || null;
  return { html: sanitizeHtmlPreview(html), prose };
}

function hasRenderableJsxOutput(code: string): boolean {
  return (
    /\breturn\s*\(?[\s\S]*<[A-Za-z]/.test(code) ||
    /=>\s*\(?[\s\S]*<[A-Za-z]/.test(code) ||
    /React\.createElement\s*\(/.test(code)
  );
}

function looksLikeReactOrTsCode(text: string): boolean {
  return (
    /\bimport\s+/.test(text) ||
    /\bfunction\s+App\b/.test(text) ||
    /\bexport\s+default\b/.test(text) ||
    /<div\b/i.test(text) ||
    /\b(?:export\s+)?(?:async\s+)?function\s+[A-Z][A-Za-z0-9_]*\s*\(/.test(text) ||
    /\bconst\s+[A-Z][A-Za-z0-9_]*\s*(?::[^=]+)?=\s*(?:\([^)]*\)|[A-Za-z_]\w*)\s*=>/.test(text)
  );
}

function extractPartialAppCodeForContinuation(raw: string): string {
  const unwrapped = unwrapOpenAiPayload(raw).trim();
  if (!unwrapped) return '';

  const appHeaderRegex =
    /(?:^|\n)[ \t]*<{2,}\s*(?:FILE:\s*)?(?:src\/)?(?:App|app|index|main)\.(?:tsx|jsx|ts|js)\s*>{2,}[ \t]*\r?\n/gi;
  let lastMatch: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  while ((m = appHeaderRegex.exec(unwrapped)) !== null) {
    lastMatch = m;
  }
  if (lastMatch && lastMatch.index !== undefined) {
    let body = unwrapped.slice(lastMatch.index + lastMatch[0].length);
    const endIdx = body.search(/\r?\n[ \t]*<{2,}\s*(?:END_?FILE|END|\/FILE)\s*>{2,}/i);
    if (endIdx !== -1) {
      body = body.slice(0, endIdx);
    }
    return body
      .replace(/^```(?:[a-zA-Z0-9_-]+)?\s*\n?/i, '')
      .replace(/\n?```\s*$/i, '');
  }

  const fenceStart = unwrapped.match(/```(?:tsx|jsx|ts|js|typescript|javascript)?\s*\r?\n/i);
  if (fenceStart && fenceStart.index !== undefined) {
    let body = unwrapped.slice(fenceStart.index + fenceStart[0].length);
    const closeFenceIdx = body.search(/\r?\n```(?:\s|$)/);
    if (closeFenceIdx !== -1) {
      body = body.slice(0, closeFenceIdx);
    }
    if (looksLikeReactOrTsCode(body)) return body;
  }

  const codeStartMatch = unwrapped.match(
    /^[ \t]*(?:import\s+|export\s+default\b|function\s+App\b|const\s+App\b)/im
  );
  if (codeStartMatch && codeStartMatch.index !== undefined) {
    return unwrapped.slice(codeStartMatch.index);
  }

  return looksLikeReactOrTsCode(unwrapped) ? unwrapped : '';
}

function hasTsxBalanceCutoff(code: string): boolean {
  const src = code.trim();
  if (!src) return true;

  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let jsxTagDepth = 0;
  let inOpeningTag = false;
  let inLineComment = false;
  let inBlockComment = false;
  let quote: '"' | "'" | '`' | null = null;
  let templateExprDepth = 0;

  const VOID_TAGS =
    /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1] || '';

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (quote === '`' && ch === '$' && next === '{') {
        templateExprDepth++;
        quote = null;
        braceDepth++;
        i++;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }

    if (inOpeningTag) {
      if (ch === '/' && next === '>') {
        inOpeningTag = false;
        jsxTagDepth = Math.max(0, jsxTagDepth - 1);
        i++;
        continue;
      }
      if (ch === '>') {
        inOpeningTag = false;
        continue;
      }
      if (ch === '{') {
        braceDepth++;
      } else if (ch === '}') {
        braceDepth = Math.max(0, braceDepth - 1);
      } else if (ch === '(') {
        parenDepth++;
      } else if (ch === ')') {
        parenDepth = Math.max(0, parenDepth - 1);
      }
      continue;
    }

    if (ch === '<' && next === '/') {
      const closeMatch = src.slice(i).match(/^<\/\s*[A-Za-z0-9_$.]*\s*>/);
      if (closeMatch) {
        jsxTagDepth = Math.max(0, jsxTagDepth - 1);
        i += closeMatch[0].length - 1;
        continue;
      }
    }

    if (ch === '<' && (next === '>' || /[A-Za-z]/.test(next))) {
      const prevNonWs = src.slice(0, i).match(/([^\s])\s*$/)?.[1] || '';
      const canStartJsx =
        i === 0 ||
        /[({[=,:;!?&|>]/.test(prevNonWs) ||
        /\b(?:return|case|yield|await)\s*$/.test(src.slice(Math.max(0, i - 16), i));
      if (canStartJsx) {
        if (next === '>') {
          jsxTagDepth++;
          i++;
          continue;
        }
        const openMatch = src.slice(i).match(/^<([A-Za-z][A-Za-z0-9_$.]*)(?=[\s/>]|$)/);
        if (openMatch) {
          if (!VOID_TAGS.test(openMatch[1])) {
            jsxTagDepth++;
          }
          inOpeningTag = true;
          i += openMatch[1].length;
          continue;
        }
      }
    }

    if (ch === '{') braceDepth++;
    else if (ch === '}') {
      if (braceDepth > 0) braceDepth--;
      if (templateExprDepth > 0) {
        templateExprDepth--;
        quote = '`';
      }
    } else if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
  }

  return (
    Boolean(quote) ||
    inBlockComment ||
    inOpeningTag ||
    braceDepth > 0 ||
    parenDepth > 0 ||
    bracketDepth > 0 ||
    jsxTagDepth > 0
  );
}

function isCodeCutOffMidFile(rawText: string, modeHint?: 'build' | 'edit' | 'plan'): boolean {
  if (modeHint === 'plan') return false;
  const trimmed = rawText.trim();
  if (!trimmed) return true;

  if (modeHint === 'edit') {
    if (
      /<<<\s*REPLY\b/i.test(trimmed) &&
      !/<<<\s*FILE:/i.test(trimmed) &&
      !/<<<\s*SEARCH\b/i.test(trimmed) &&
      !/```/.test(trimmed)
    ) {
      return false;
    }
    if (/<<<\s*SEARCH\b/i.test(trimmed)) {
      const searchCount = (trimmed.match(/<<<+\s*SEARCH\b/gi) || []).length;
      const replaceCount = (trimmed.match(/>>>+\s*REPLACE\b/gi) || []).length;
      return searchCount > replaceCount;
    }
  }

  if (
    (/={3,}\s*FILE:\s*(?:src\/)?index\.html?\s*={3,}/i.test(trimmed) ||
      /^(?:```html?\s*\n)?\s*(?:<!DOCTYPE\s+html\b|<html\b)/i.test(trimmed)) &&
    !/<<<\s*FILE:\s*App\./i.test(trimmed) &&
    !/\bimport\s+[\s\S]*?\s+from\s+['"]react['"]/i.test(trimmed)
  ) {
    return !/<\/html>/i.test(trimmed);
  }

  const candidateApp = extractPartialAppCodeForContinuation(trimmed);
  if (!candidateApp) {
    if (/<<<\s*FILE:/i.test(trimmed) && !/<<<\s*(?:END_?FILE|END|\/FILE)\s*>>>/i.test(trimmed)) {
      return true;
    }
    return false;
  }

  if (candidateApp.trim().length < 40) return true;
  if (!hasRenderableJsxOutput(candidateApp)) return true;
  if (hasTsxBalanceCutoff(candidateApp)) return true;

  const hasExplicitAppHeader = /<<<\s*(?:FILE:\s*)?(?:src\/)?(?:App|app)\.(?:tsx|jsx)\s*>>>/i.test(
    trimmed
  );
  const hasExplicitEnd = /<<<\s*(?:END_?FILE|END|\/FILE)\s*>>>/i.test(trimmed);
  if (hasExplicitAppHeader && !hasExplicitEnd && !/[});]\s*$/.test(candidateApp.trim())) {
    return true;
  }

  return false;
}

function cleanContinuationChunk(rawChunk: string): string {
  return unwrapOpenAiPayload(rawChunk)
    .replace(/^[ \t]*```(?:[a-zA-Z0-9_-]+)?[ \t]*\r?\n?/i, '')
    .replace(/\r?\n?[ \t]*```[ \t]*$/i, '')
    .replace(
      /^[ \t]*<{2,}\s*(?:FILE:\s*)?(?:src\/)?(?:App|app|index|main)\.(?:tsx|jsx|ts|js)\s*>{2,}[ \t]*\r?\n?/i,
      ''
    )
    .replace(/\r?\n?[ \t]*<{2,}\s*(?:END_?FILE|END|\/FILE)\s*>{2,}[ \t]*$/i, '');
}

function mergeCodeContinuation(existingPartial: string, nextChunkRaw: string): string {
  const base = existingPartial;
  const cleanedChunk = cleanContinuationChunk(nextChunkRaw);
  if (!cleanedChunk.trim()) return base;

  if (
    /^\s*(?:import\s+|export\s+default\b)/i.test(cleanedChunk) &&
    cleanedChunk.trim().length >= Math.min(200, base.trim().length * 0.7) &&
    !isCodeCutOffMidFile(cleanedChunk, 'build')
  ) {
    return cleanedChunk.trim();
  }

  const maxOverlap = Math.min(180, base.length, cleanedChunk.length);
  let overlapLen = 0;
  for (let len = maxOverlap; len >= 6; len--) {
    if (base.endsWith(cleanedChunk.slice(0, len))) {
      overlapLen = len;
      break;
    }
  }
  const suffix = overlapLen > 0 ? cleanedChunk.slice(overlapLen) : cleanedChunk;
  if (!suffix) return base;

  const endsWithWhitespace = /\s$/.test(base);
  const startsWithWhitespaceOrPunct = /^[\s"'`)\]},;/>.]/.test(suffix);
  const joiner =
    !endsWithWhitespace && !startsWithWhitespaceOrPunct && /[}>;]$/.test(base) ? '\n' : '';
  return `${base}${joiner}${suffix}`;
}

function getUserGoalSummary(messages: ChatMsg[]): string {
  return messages
    .filter(m => m.role !== 'system')
    .map(m => messageContentToText(m.content))
    .join('\n')
    .slice(0, 500);
}

// ---------------------------------------------------------------------------
// Direct Browser BYOK Providers (Optional Power-User Keys in localStorage)
// ---------------------------------------------------------------------------

interface GeminiCandidateChunk {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string; status?: string };
}

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

function buildGeminiRequestPayload(messages: ChatMsg[], maxTokens: number): {
  systemInstruction?: { parts: Array<{ text: string }> };
  contents: Array<{ role: 'user' | 'model'; parts: GeminiPart[] }>;
  generationConfig: { maxOutputTokens: number };
} {
  const systemTexts: string[] = [];
  const contents: Array<{ role: 'user' | 'model'; parts: GeminiPart[] }> = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      const txt = messageContentToText(msg.content).trim();
      if (txt) systemTexts.push(txt);
      continue;
    }

    const geminiRole: 'user' | 'model' = msg.role === 'assistant' ? 'model' : 'user';
    const parts: GeminiPart[] = [];

    if (typeof msg.content === 'string') {
      if (msg.content) parts.push({ text: msg.content });
    } else {
      for (const part of msg.content) {
        if (part.type === 'text') {
          if (part.text) parts.push({ text: part.text });
        } else if (part.type === 'image_url' && part.image_url?.url) {
          const dataUrlMatch = part.image_url.url.match(/^data:([^;]+);base64,(.+)$/);
          if (dataUrlMatch) {
            parts.push({
              inlineData: {
                mimeType: dataUrlMatch[1],
                data: dataUrlMatch[2],
              },
            });
          } else {
            parts.push({ text: '[Attached reference image]' });
          }
        }
      }
    }

    if (parts.length === 0) parts.push({ text: ' ' });
    contents.push({ role: geminiRole, parts });
  }

  return {
    ...(systemTexts.length > 0
      ? { systemInstruction: { parts: [{ text: systemTexts.join('\n\n') }] } }
      : {}),
    contents: contents.length > 0 ? contents : [{ role: 'user', parts: [{ text: 'Hello' }] }],
    generationConfig: {
      maxOutputTokens: Math.max(256, Math.min(32768, maxTokens)),
    },
  };
}

function extractGeminiChunkText(chunk: GeminiCandidateChunk | GeminiCandidateChunk[]): string {
  const list = Array.isArray(chunk) ? chunk : [chunk];
  let out = '';
  for (const item of list) {
    const parts = item?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      for (const p of parts) {
        if (typeof p?.text === 'string' && p.text) {
          out += p.text;
        }
      }
    }
  }
  return out;
}

async function readGeminiResponseText(
  res: Response,
  onStreamChunk?: (partial: string) => void,
  signal?: AbortSignal
): Promise<string> {
  throwIfAborted(signal);
  const contentType = res.headers.get('content-type') || '';

  if (contentType.includes('text/event-stream') && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';
    try {
      while (true) {
        throwIfAborted(signal);
        const { done, value } = await raceWithAbort(reader.read(), signal);
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const json = JSON.parse(payload) as GeminiCandidateChunk;
            const delta = extractGeminiChunkText(json);
            if (delta) {
              accumulated += delta;
              onStreamChunk?.(accumulated);
            }
          } catch {
            // ignore partial JSON chunk
          }
        }
      }
      if (buffer.trim().startsWith('data:')) {
        const payload = buffer.trim().slice(5).trim();
        if (payload && payload !== '[DONE]') {
          try {
            const json = JSON.parse(payload) as GeminiCandidateChunk;
            const delta = extractGeminiChunkText(json);
            if (delta) {
              accumulated += delta;
              onStreamChunk?.(accumulated);
            }
          } catch {
            // ignore trailing frame
          }
        }
      }
      return accumulated;
    } catch (err) {
      reader.cancel().catch(() => {});
      throw err;
    }
  }

  const rawText = await raceWithAbort(res.text(), signal);
  try {
    const parsed = JSON.parse(rawText) as GeminiCandidateChunk | GeminiCandidateChunk[];
    const extracted = extractGeminiChunkText(parsed);
    if (extracted) {
      onStreamChunk?.(extracted);
      return extracted;
    }
  } catch {
    // ignore JSON parse failure
  }
  return '';
}

async function callGeminiByokSingle(
  apiKey: string,
  messages: ChatMsg[],
  maxTokens: number,
  timeoutMs: number,
  purpose: ChatPurpose,
  callbacks?: AiRequestCallbacks,
  preferredModel?: string
): Promise<{ text: string; modelUsed?: string }> {
  const parentSignal = callbacks?.signal;
  throwIfAborted(parentSignal);

  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort();
  if (parentSignal) {
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }
  const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

  const bodyPayload = JSON.stringify(buildGeminiRequestPayload(messages, maxTokens));
  let lastStatus = 502;
  let lastErrorMsg = 'Google AI Studio request failed.';
  const geminiModels: string[] =
    preferredModel === 'google/gemini-4-hydrogen'
      ? ['gemini-4-hydrogen', ...GEMINI_BYOK_MODELS.filter(m => m !== 'gemini-4-hydrogen')]
      : [...GEMINI_BYOK_MODELS];

  try {
    for (let i = 0; i < geminiModels.length; i++) {
      const model = geminiModels[i];
      throwIfAborted(parentSignal);

      if (purpose !== 'plan') {
        callbacks?.onActivity?.({
          kind: 'model',
          text: `🔑 Running Google AI Studio (${model}) directly in browser...`,
        });
        callbacks?.onStatus?.(`🔑 Building via Your Google AI Studio Key (${model})...`);
      }

      const streamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
      const nonStreamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      let res = await fetch(streamUrl, {
        method: 'POST',
        signal: timeoutController.signal,
        headers: { 'Content-Type': 'application/json' },
        body: bodyPayload,
      });

      if (!res.ok) {
        lastStatus = res.status;
        let errDetail = `HTTP ${res.status}`;
        try {
          const errJson = (await res.json()) as GeminiCandidateChunk;
          if (errJson?.error?.message) {
            errDetail = `${model}: ${errJson.error.message}`;
          }
        } catch {
          // ignore
        }
        lastErrorMsg = errDetail;

        // Immediately surface bad API key / permission error without useless fallback retry
        if (res.status === 401 || res.status === 403) {
          throw new ChatApiError(
            sanitizeClientErrorMessage(`Google Gemini key rejected: ${errDetail}`),
            res.status
          );
        }

        if (i < geminiModels.length - 1) {
          const safeDetail = sanitizeClientErrorMessage(errDetail, `HTTP ${res.status}`);
          callbacks?.onActivity?.({
            kind: 'info',
            text: `⚠️ ${model} unavailable (${safeDetail}) — falling back to ${geminiModels[i + 1]}...`,
          });
          callbacks?.onStatus?.(`⚠️ Falling back automatically to ${geminiModels[i + 1]}...`);
          continue;
        }
        throw new ChatApiError(sanitizeClientErrorMessage(errDetail), res.status);
      }

      const streamedText = await readGeminiResponseText(
        res,
        callbacks?.onStreamChunk,
        timeoutController.signal
      );
      if (streamedText.trim()) {
        return { text: streamedText, modelUsed: model };
      }

      res = await fetch(nonStreamUrl, {
        method: 'POST',
        signal: timeoutController.signal,
        headers: { 'Content-Type': 'application/json' },
        body: bodyPayload,
      });
      if (res.ok) {
        const directText = await readGeminiResponseText(
          res,
          callbacks?.onStreamChunk,
          timeoutController.signal
        );
        if (directText.trim()) {
          return { text: directText, modelUsed: model };
        }
      }

      if (i < geminiModels.length - 1) {
        callbacks?.onActivity?.({
          kind: 'info',
          text: `⚠️ ${model} returned empty output — falling back to ${geminiModels[i + 1]}...`,
        });
      }
    }

    throw new ChatApiError(lastErrorMsg, lastStatus);
  } catch (err) {
    if (isAbortError(err, parentSignal)) {
      throw new GenerationCancelledError();
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ChatApiError(
        `Google Gemini timed out after ${Math.round(timeoutMs / 1000)}s.`,
        504
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

async function callOpenAiByokSingle(
  _provider: 'openrouter',
  apiKey: string,
  messages: ChatMsg[],
  maxTokens: number,
  timeoutMs: number,
  purpose: ChatPurpose,
  callbacks?: AiRequestCallbacks,
  preferredModel?: string
): Promise<{ text: string; modelUsed?: string }> {
  const parentSignal = callbacks?.signal;
  throwIfAborted(parentSignal);

  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort();
  if (parentSignal) {
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }
  const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

  const endpointUrl = OPENROUTER_BYOK_URL;
  const providerLabel = 'OpenRouter';

  const cleanByokKey = String(apiKey || '').replace(/[^\x21-\x7E]/g, '');
  const rawOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://endlock.ai';
  const rawHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: sanitizeAsciiHeaderValue(`Bearer ${cleanByokKey}`),
    'HTTP-Referer': sanitizeAsciiHeaderValue(rawOrigin) || 'https://endlock.ai',
    'X-Title': 'Endlock AI',
  };
  const headers = buildCleanHeaders(rawHeaders);

  const supportsVision = hasImageParts(messages);
  const initialMessages = supportsVision
    ? messages.map(m => ({ role: m.role, content: m.content }))
    : toPlainTextMessages(messages);
  const boundedMaxTokens = Math.max(256, Math.min(32768, maxTokens));

  try {
    const freeModels = await getDynamicOpenRouterFreeModels(timeoutController.signal);
    const resolvedCandidateModels =
      preferredModel && preferredModel !== 'openrouter/free'
        ? [preferredModel, ...freeModels.filter(m => m !== preferredModel)]
        : freeModels;

    let lastStatus = 502;
    let lastErrorMsg = `${providerLabel} request failed.`;

    for (let i = 0; i < resolvedCandidateModels.length; i++) {
      const model = resolvedCandidateModels[i];
      throwIfAborted(parentSignal);

      if (purpose !== 'plan') {
        callbacks?.onActivity?.({
          kind: 'model',
          text: `🔑 Running ${providerLabel} (${model}) directly in browser...`,
        });
        callbacks?.onStatus?.(`🔑 Building via Your ${providerLabel} Key (${model})...`);
      }

      const sendFetch = (stream: boolean, msgPayload: unknown, tokenBudget = boundedMaxTokens) =>
        fetch(endpointUrl, {
          method: 'POST',
          signal: timeoutController.signal,
          headers,
          body: JSON.stringify({
            model,
            messages: msgPayload,
            max_tokens: tokenBudget,
            stream,
          }),
        });

      let res = await sendFetch(true, initialMessages);

      if ((res.status === 400 || res.status === 422) && supportsVision) {
        res = await sendFetch(true, toPlainTextMessages(messages));
      }
      if (res.status === 400 && boundedMaxTokens > 8192) {
        res = await sendFetch(true, toPlainTextMessages(messages), 8192);
      }

      if (!res.ok) {
        lastStatus = res.status;
        let errMsg = `${providerLabel} (${model}) returned HTTP ${res.status}`;
        try {
          const rawErr = await res.text();
          if (rawErr.trim()) {
            try {
              const parsed = JSON.parse(rawErr) as { error?: { message?: string } | string };
              const nested =
                typeof parsed.error === 'string' ? parsed.error : parsed.error?.message;
              if (nested) errMsg = `${providerLabel} (${model}): ${nested}`;
            } catch {
              errMsg = `${providerLabel} HTTP ${res.status}: ${rawErr.slice(0, 160)}`;
            }
          }
        } catch {
          // ignore body read error
        }
        lastErrorMsg = errMsg;

        if (res.status === 401 || res.status === 403) {
          throw new ChatApiError(sanitizeClientErrorMessage(errMsg), res.status);
        }

        if (i < resolvedCandidateModels.length - 1) {
          callbacks?.onActivity?.({
            kind: 'info',
            text: `⚠️ ${model} unavailable (HTTP ${res.status}) — rotating to ${resolvedCandidateModels[i + 1]}...`,
          });
          callbacks?.onStatus?.(`⚠️ Rotating to ${resolvedCandidateModels[i + 1]}...`);
          continue;
        }
        throw new ChatApiError(sanitizeClientErrorMessage(errMsg), res.status);
      }

      const text = await readResponseText(res, callbacks?.onStreamChunk, timeoutController.signal);
      if (text.trim() && !isGatewaySiteHtmlShell(text)) {
        return { text, modelUsed: model };
      }

      const nonStreamRes = await sendFetch(false, toPlainTextMessages(messages));
      if (nonStreamRes.ok) {
        const nonStreamText = await readResponseText(
          nonStreamRes,
          callbacks?.onStreamChunk,
          timeoutController.signal
        );
        if (nonStreamText.trim() && !isGatewaySiteHtmlShell(nonStreamText)) {
          return { text: nonStreamText, modelUsed: model };
        }
      }

      lastStatus = nonStreamRes.ok ? 502 : nonStreamRes.status;
      lastErrorMsg = `${providerLabel} (${model}) returned empty output.`;
      if (i < resolvedCandidateModels.length - 1) {
        callbacks?.onActivity?.({
          kind: 'info',
          text: `⚠️ ${model} returned empty output — rotating to ${resolvedCandidateModels[i + 1]}...`,
        });
      }
    }

    throw new ChatApiError(sanitizeClientErrorMessage(lastErrorMsg), lastStatus);
  } catch (err) {
    if (isAbortError(err, parentSignal)) {
      throw new GenerationCancelledError();
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ChatApiError(
        `${providerLabel} timed out after ${Math.round(timeoutMs / 1000)}s.`,
        504
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

// ---------------------------------------------------------------------------
// Real Email Validation (Shared with Mandatory Puter.js Creator Gate)
// ---------------------------------------------------------------------------

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'test.org',
  'test.net',
  'fake.com',
  'fake.org',
  'fakeinbox.com',
  'invalid',
  'localhost',
  'local',
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  'temp-mail.io',
  'guerrillamail.com',
  'guerrillamailblock.com',
  'yopmail.com',
  '10minutemail.com',
  '10minutemail.net',
  'trashmail.com',
  'throwaway.email',
  'sharklasers.com',
  'dispostable.com',
  'maildrop.cc',
  'getnada.com',
  'a.com',
  'b.com',
  'asdf.com',
  'none.com',
  'null.com',
  'nomail.com',
  'noemail.com',
]);

const REAL_EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function isValidRealEmail(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const normalized = raw.trim().toLowerCase();
  if (!normalized || normalized.length > 254 || normalized.includes('..')) return false;
  if (!REAL_EMAIL_REGEX.test(normalized)) return false;
  const atIdx = normalized.lastIndexOf('@');
  const local = normalized.slice(0, atIdx);
  const domain = normalized.slice(atIdx + 1);
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.')) return false;
  if (!domain || BLOCKED_EMAIL_DOMAINS.has(domain)) return false;
  const parts = domain.split('.');
  const tld = parts[parts.length - 1] || '';
  if (!/^[a-z]{2,24}$/.test(tld)) return false;
  if (tld === 'test' || tld === 'invalid' || tld === 'example' || tld === 'localhost' || tld === 'local') {
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Primary Puter.js AI Adapter (Zero-Key Browser Session)
// ---------------------------------------------------------------------------

export interface PuterAiModelCosts {
  input_tokens?: number | string | null;
  output_tokens?: number | string | null;
  prompt?: number | string | null;
  completion?: number | string | null;
  [key: string]: unknown;
}

export interface PuterAiModel {
  id?: string;
  name?: string;
  model?: string;
  provider?: string;
  costs?: PuterAiModelCosts | null;
  cost?: PuterAiModelCosts | null;
  pricing?: PuterAiModelCosts | null;
  free?: boolean;
  is_free?: boolean;
  [key: string]: unknown;
}

interface PuterAiWindow {
  puter?: {
    ai?: {
      chat?: (input: unknown, options?: unknown) => Promise<unknown> | unknown;
      listModels?: (provider?: string) => Promise<unknown> | unknown;
    };
  };
}

export interface CloudflareWaterfallRoute {
  provider: 'auto' | 'openrouter' | 'google';
  model: string;
  label: string;
}

export const CLOUDFLARE_FREE_WATERFALL_ROUTES: readonly CloudflareWaterfallRoute[] = [];

const PRIORITY_FREE_PUTER_MODELS = [
  'google/gemini-3.8-flash',
  'google/gemini-3.7-flash',
  'google/gemini-3.5-flash-lite',
  'google/gemma-4-31b-it',
  'deepseek/deepseek-v4.1-flash-1214',
  'qwen/qwen3.8-flash-next',
  'meta-llama/llama-4-maverick',
  'moonshotai/kimi-k3',
] as const;

// Used ONLY when puter.ai.listModels() itself is unavailable or throws; strictly :free slugs.
const SAFE_PUTER_FREE_FALLBACK_MODELS: readonly string[] = [
  'google/gemini-3.8-flash:free',
  'google/gemini-3.7-flash:free',
  'google/gemini-3.5-flash-lite:free',
  'google/gemma-4-31b-it:free',
  'deepseek/deepseek-v4.1-flash-1214:free',
  'qwen/qwen3.8-flash-next:free',
  'meta-llama/llama-4-maverick:free',
  'moonshotai/kimi-k3:free',
];

// Explicitly block paid flagship keywords unconditionally (even if catalog omits costs or has :free).
const ALWAYS_BLOCKED_PAID_PUTER_MODEL_RE =
  /(?:^|[\s/:._-])(opus|sonnet|pro|carbon|astra|o1|o3|gpt-5|gpt-6)(?:$|[\s/:._-])|openrouter\/auto/i;

const PAID_UNLESS_FREE_PUTER_MODEL_RE =
  /claude-sonnet|claude-haiku|claude-3\.|claude-4|claude-5|\bgpt-6\b|gpt-6\.|gpt-5|gpt-4o|gpt-4\.1|\bgpt-4-|\bo1(?:[-/]|$)|\bo3(?:[-/]|$)|\bo4(?:[-/]|$)|gemini-4-pro|gemini-4-hydrogen|gemini-3-pro|gemini-2\.5-pro|grok-3|grok-4|deepseek-reasoner|mistral-large|sonar-pro|sonar-reasoning|command-r-plus/i;

const NON_CHAT_PUTER_MODEL_RE =
  /dall-e|imagen|sora|\bveo\b|midjourney|whisper|\btts-|embedding|moderation|realtime|audio-preview|\bflux\b|stable-diffusion|recraft|elevenlabs|musicgen|lyria|kling|runway|seedance|text-to-speech|speech-to-text|transcribe/i;

const PUTER_MODELS_CACHE_TTL_MS = 15 * 60 * 1000;
const PUTER_LIST_MODELS_TIMEOUT_MS = 5000;
const MAX_PUTER_FREE_ATTEMPTS = 4;

let cachedFreePuterModels: string[] | null = null;
let cachedFreePuterModelsAt = 0;
let puterModelsInFlight: Promise<string[]> | null = null;
let puterAccountCooldownUntil = 0;
const puterExhaustedModelUntil = new Map<string, number>();

function isZeroOrUnsetTokenCost(val: unknown): boolean {
  if (val === undefined || val === null || val === '') return true;
  if (typeof val === 'number') return Number.isFinite(val) && val <= 0;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return true;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed <= 0;
  }
  return false;
}

function hasExplicitZeroTokenCosts(model: PuterAiModel): boolean {
  const costs = model.costs ?? model.cost;
  if (costs && typeof costs === 'object') {
    const hasIn = costs.input_tokens !== undefined && costs.input_tokens !== null && costs.input_tokens !== '';
    const hasOut = costs.output_tokens !== undefined && costs.output_tokens !== null && costs.output_tokens !== '';
    if (hasIn && hasOut && isZeroOrUnsetTokenCost(costs.input_tokens) && isZeroOrUnsetTokenCost(costs.output_tokens)) {
      return true;
    }
  }
  return false;
}

function extractPuterModelId(model: PuterAiModel): string {
  if (typeof model?.id === 'string' && model.id.trim()) return model.id.trim();
  if (typeof model?.model === 'string' && model.model.trim()) return model.model.trim();
  return '';
}

export function isStrictlyFreePuterModel(model: PuterAiModel): boolean {
  const rawId = extractPuterModelId(model);
  if (!rawId) return false;
  const lower = rawId.toLowerCase();

  if (NON_CHAT_PUTER_MODEL_RE.test(lower)) return false;
  if (ALWAYS_BLOCKED_PAID_PUTER_MODEL_RE.test(lower)) return false;

  const hasFreeSuffix = lower.endsWith(':free');
  if (!hasFreeSuffix && PAID_UNLESS_FREE_PUTER_MODEL_RE.test(lower)) {
    return false;
  }

  const costs = model.costs ?? model.cost ?? null;
  if (costs && typeof costs === 'object') {
    if (!isZeroOrUnsetTokenCost(costs.input_tokens) || !isZeroOrUnsetTokenCost(costs.output_tokens)) {
      return false;
    }
  }

  const pricing = model.pricing ?? null;
  if (pricing && typeof pricing === 'object') {
    if (!isZeroOrUnsetTokenCost(pricing.prompt) || !isZeroOrUnsetTokenCost(pricing.completion)) {
      return false;
    }
  }

  if (hasFreeSuffix) return true;
  const inputCost = Number(model.costs?.input_tokens ?? model.cost?.input_tokens ?? 0);
  const outputCost = Number(model.costs?.output_tokens ?? model.cost?.output_tokens ?? 0);
  return Number.isFinite(inputCost) && inputCost === 0 && Number.isFinite(outputCost) && outputCost === 0;
}

function scoreFreePuterModel(model: PuterAiModel): number {
  const rawId = extractPuterModelId(model).toLowerCase();
  const hasFreeSuffix = rawId.endsWith(':free');
  const normalized = rawId.replace(/^openrouter:/, '').replace(/:free$/, '');
  let score = 0;

  // 1) Top priority: newest 2026 fast/free flagship models
  for (let i = 0; i < PRIORITY_FREE_PUTER_MODELS.length; i++) {
    const target = PRIORITY_FREE_PUTER_MODELS[i];
    if (normalized === target) {
      score = Math.max(score, 10_000 - i * 500 + (hasFreeSuffix ? 150 : 0));
      break;
    }
    if (normalized.startsWith(`${target}-`) || normalized.startsWith(`${target}@`)) {
      score = Math.max(score, 9_700 - i * 500 + (hasFreeSuffix ? 150 : 0));
    }
  }

  // 2) Next tier: other newest 2026 families & :free coding/flash variants
  if (score === 0) {
    if (/(?:gemini-3\.|deepseek-v4|qwen3\.8|qwen3\.5|qwen-?3|gemma-4|llama-4|kimi-k3)/i.test(normalized)) {
      score += 4_000;
    } else if (/(?:gemini-2\.5-flash|deepseek-v3|deepseek-r1|gemma-3|llama-3\.3|mistral-small-3|devstral|glm-4|kimi-k2)/i.test(normalized)) {
      score += 2_600;
    } else if (/(?:qwen-?2\.5-coder|mistral-small|llama-3\.1|gemini-2\.0-flash)/i.test(normalized)) {
      score += 1_800;
    }
    if (hasFreeSuffix) score += 1_500;
    else if (hasExplicitZeroTokenCosts(model)) score += 800;
    else score += 50;
  }

  if (hasExplicitZeroTokenCosts(model)) score += 100;
  if (/(?:flash|coder|instruct|maverick|scout)/i.test(normalized)) score += 40;
  if (/(?:-1b|-2b|-3b|-4b|nano|micro|guard|shield)/i.test(normalized)) score -= 400;
  return score;
}

export function rankFreePuterModels(rawModels: unknown): string[] {
  const items: PuterAiModel[] = Array.isArray(rawModels)
    ? (rawModels as PuterAiModel[])
    : rawModels && typeof rawModels === 'object'
      ? Array.isArray((rawModels as { models?: unknown }).models)
        ? ((rawModels as { models: PuterAiModel[] }).models)
        : Array.isArray((rawModels as { data?: unknown }).data)
          ? ((rawModels as { data: PuterAiModel[] }).data)
          : []
      : [];

  const bestById = new Map<string, number>();
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    if (!isStrictlyFreePuterModel(item)) continue;
    const id = extractPuterModelId(item);
    const sc = scoreFreePuterModel(item);
    const prev = bestById.get(id);
    if (prev === undefined || sc > prev) {
      bestById.set(id, sc);
    }
  }

  return [...bestById.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id]) => id);
}

export function isPuterAccountTemporarilyExhausted(): boolean {
  return Date.now() < puterAccountCooldownUntil;
}

export function markPuterAccountTemporarilyExhausted(cooldownMs = 5 * 60 * 1000): void {
  puterAccountCooldownUntil = Math.max(puterAccountCooldownUntil, Date.now() + cooldownMs);
}

export function isPuterModelTemporarilyExhausted(modelId: string): boolean {
  const until = puterExhaustedModelUntil.get(modelId);
  if (!until) return false;
  if (Date.now() >= until) {
    puterExhaustedModelUntil.delete(modelId);
    return false;
  }
  return true;
}

export function markPuterModelTemporarilyExhausted(modelId: string, cooldownMs = 15 * 60 * 1000): void {
  if (!modelId) return;
  puterExhaustedModelUntil.set(modelId, Date.now() + cooldownMs);
}

export function getCachedFreePuterModels(): string[] {
  return cachedFreePuterModels ? [...cachedFreePuterModels] : [];
}

function getPuterListModels(): ((provider?: string) => Promise<unknown> | unknown) | null {
  if (typeof window === 'undefined') return null;
  const pw = window as unknown as PuterAiWindow;
  return typeof pw.puter?.ai?.listModels === 'function'
    ? pw.puter.ai.listModels.bind(pw.puter.ai)
    : null;
}

async function waitForPuterListModels(
  signal?: AbortSignal
): Promise<((provider?: string) => Promise<unknown> | unknown) | null> {
  const immediate = getPuterListModels();
  if (immediate) return immediate;
  if (typeof document === 'undefined') return null;
  const pendingTag = document.querySelector('script[src*="puter.com"]');
  if (!pendingTag) return null;
  for (let i = 0; i < 10; i++) {
    try {
      await sleepAbortable(200, signal);
    } catch {
      return null;
    }
    const fn = getPuterListModels();
    if (fn) return fn;
  }
  return null;
}

export async function discoverFreePuterModels(options?: {
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<string[]> {
  // Puter AI is disabled for model discovery (prevents Puter 'Out of Usage' overlays on load).
  const isPuterAiDiscoveryAllowed = (): boolean => false;
  if (!isPuterAiDiscoveryAllowed()) {
    void options;
    return [];
  }
  const now = Date.now();
  if (
    !options?.forceRefresh &&
    cachedFreePuterModels !== null &&
    now - cachedFreePuterModelsAt < PUTER_MODELS_CACHE_TTL_MS
  ) {
    return [...cachedFreePuterModels];
  }
  if (puterModelsInFlight && !options?.forceRefresh) {
    return puterModelsInFlight.then(list => [...list]).catch(() => [...SAFE_PUTER_FREE_FALLBACK_MODELS]);
  }

  const run = (async (): Promise<string[]> => {
    const listModelsFn = await waitForPuterListModels(options?.signal);
    if (!listModelsFn) {
      // Do not cache permanently when Puter SDK is not yet present on window
      return [...SAFE_PUTER_FREE_FALLBACK_MODELS];
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const raw = await Promise.race([
        Promise.resolve(listModelsFn()).catch(() => null),
        new Promise<null>(resolve => {
          timer = setTimeout(() => resolve(null), PUTER_LIST_MODELS_TIMEOUT_MS);
        }),
      ]);
      if (raw === null || raw === undefined) {
        return [...SAFE_PUTER_FREE_FALLBACK_MODELS];
      }
      const rawCount = Array.isArray(raw)
        ? raw.length
        : typeof raw === 'object' && Array.isArray((raw as { models?: unknown }).models)
          ? (raw as { models: unknown[] }).models.length
          : typeof raw === 'object' && Array.isArray((raw as { data?: unknown }).data)
            ? (raw as { data: unknown[] }).data.length
            : 0;
      const ranked = rankFreePuterModels(raw);
      if (rawCount > 0) {
        // Live catalog succeeded; if 0 models are strictly free, keep [] so we jump straight to /api/chat
        cachedFreePuterModels = ranked;
        cachedFreePuterModelsAt = Date.now();
        return [...ranked];
      }
      return [...SAFE_PUTER_FREE_FALLBACK_MODELS];
    } catch {
      return [...SAFE_PUTER_FREE_FALLBACK_MODELS];
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  })();

  puterModelsInFlight = run;
  try {
    return await run;
  } finally {
    if (puterModelsInFlight === run) {
      puterModelsInFlight = null;
    }
  }
}

export function extractPuterErrorDetail(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (val instanceof Error) return val.message || String(val);
  if (typeof val === 'object') {
    const rec = val as Record<string, unknown>;
    if (typeof rec.error === 'string' && rec.error.trim()) return rec.error;
    if (rec.error && typeof rec.error === 'object') {
      const errObj = rec.error as Record<string, unknown>;
      const nested = errObj.message ?? errObj.msg ?? errObj.code ?? errObj.delegate;
      if (typeof nested === 'string' && nested.trim()) return nested;
    }
    if (rec.success === false) {
      const reason = rec.message ?? rec.msg ?? rec.code;
      if (typeof reason === 'string' && reason.trim()) return reason;
    }
    if (typeof rec.message === 'string' && isPuterQuotaOrRateError(rec.message)) {
      return rec.message;
    }
  }
  return '';
}

// Startup Puter.js auto-discovery removed so Puter.js never auto-initializes on page load.

function getPuterAiChat(): ((input: unknown, options?: unknown) => Promise<unknown> | unknown) | null {
  if (typeof window === 'undefined') return null;
  const pw = window as unknown as PuterAiWindow;
  return typeof pw.puter?.ai?.chat === 'function' ? pw.puter.ai.chat.bind(pw.puter.ai) : null;
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new GenerationCancelledError());
  return new Promise((resolve, reject) => {
    let onAbort: (() => void) | undefined;
    const id = setTimeout(() => {
      if (signal && onAbort) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) {
      onAbort = () => {
        clearTimeout(id);
        reject(new GenerationCancelledError());
      };
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

async function waitForPuterAiChat(
  signal?: AbortSignal
): Promise<((input: unknown, options?: unknown) => Promise<unknown> | unknown) | null> {
  const immediate = getPuterAiChat();
  if (immediate) return immediate;
  if (typeof document === 'undefined') return null;
  const pendingTag = document.querySelector('script[src*="puter.com"]');
  if (!pendingTag) return null;
  for (let i = 0; i < 10; i++) {
    await sleepAbortable(200, signal);
    const fn = getPuterAiChat();
    if (fn) return fn;
  }
  return null;
}

async function extractPuterChatText(
  raw: unknown,
  onPartial?: (accumulated: string) => void
): Promise<string> {
  if (typeof raw === 'string') return raw;
  if (!raw || typeof raw !== 'object') return '';
  const record = raw as Record<string, unknown>;
  if (typeof record[Symbol.asyncIterator as unknown as string] === 'function' || Symbol.asyncIterator in record) {
    let acc = '';
    for await (const chunk of raw as AsyncIterable<unknown>) {
      let piece = '';
      if (typeof chunk === 'string') {
        piece = chunk;
      } else if (chunk && typeof chunk === 'object') {
        const c = chunk as Record<string, unknown>;
        if (typeof c.text === 'string') piece = c.text;
        else if (typeof c.content === 'string') piece = c.content;
        else if (Array.isArray(c.choices) && c.choices[0] && typeof c.choices[0] === 'object') {
          const ch0 = c.choices[0] as { delta?: { content?: string }; message?: { content?: string } };
          piece = ch0.delta?.content || ch0.message?.content || '';
        }
      }
      if (piece) {
        acc += piece;
        onPartial?.(acc);
      }
    }
    return acc;
  }
  const msg = record.message as Record<string, unknown> | undefined;
  if (msg) {
    if (typeof msg.content === 'string') return msg.content;
    if (Array.isArray(msg.content)) {
      return msg.content
        .map(part => {
          if (typeof part === 'string') return part;
          if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
            return (part as { text: string }).text;
          }
          return '';
        })
        .join('');
    }
  }
  if (typeof record.text === 'string') return record.text;
  if (typeof record.content === 'string') return record.content;
  if (Array.isArray(record.choices) && record.choices[0] && typeof record.choices[0] === 'object') {
    const ch0 = record.choices[0] as { message?: { content?: string }; text?: string };
    if (typeof ch0.message?.content === 'string') return ch0.message.content;
    if (typeof ch0.text === 'string') return ch0.text;
  }
  return '';
}

async function callPuterAiSingle(
  messages: ChatMsg[],
  _maxTokens: number,
  timeoutMs: number,
  purpose: ChatPurpose,
  callbacks?: AiRequestCallbacks
): Promise<{ text: string; modelUsed: string } | null> {
  const parentSignal = callbacks?.signal;
  throwIfAborted(parentSignal);

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }

  if (isPuterAccountTemporarilyExhausted()) {
    return null;
  }

  let puterChat: ReturnType<typeof getPuterAiChat>;
  try {
    puterChat = await waitForPuterAiChat(parentSignal);
  } catch (err) {
    if (isAbortError(err, parentSignal)) throw new GenerationCancelledError();
    return null;
  }
  if (!puterChat) return null;

  // Strictly select verified $0 free models discovered via puter.ai.listModels() — never force paid models.
  // If none are returned, make one safe model-less puter.ai.chat(prompt) attempt before silent /api/chat fallback.
  const discoveredFree = await discoverFreePuterModels({ signal: parentSignal }).catch(() => []);
  const filteredFree = discoveredFree
    .filter(m => !isPuterModelTemporarilyExhausted(m))
    .slice(0, MAX_PUTER_FREE_ATTEMPTS);
  const candidateModels: Array<string | null> =
    filteredFree.length > 0 ? filteredFree : [null];

  const hasImages = hasImageParts(messages);
  const plainMessages = hasImages ? [] : toPlainTextMessages(messages);
  const primaryInput = hasImages
    ? messages.map(m => ({ role: m.role, content: m.content }))
    : plainMessages.length === 1
      ? plainMessages[0].content
      : plainMessages;

  if (purpose !== 'plan') {
    callbacks?.onStepPhase?.('design', 'Puter.js Free AI');
    callbacks?.onStatus?.('⚡ Building with Puter.js free AI...');
  }

  let consecutiveBalanceErrors = 0;
  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i];
    const modelTrackKey = model ?? '__puter_default_free__';
    if (isPuterAccountTemporarilyExhausted()) break;
    throwIfAborted(parentSignal);

    let notifiedWrite = false;
    const emitPartial = (partial: string) => {
      if (partial.length < 240 && isPuterQuotaOrRateError(partial) && !/[<{}]/.test(partial)) {
        return;
      }
      if (!notifiedWrite && purpose !== 'plan' && partial.trim().length > 0) {
        notifiedWrite = true;
        callbacks?.onStepPhase?.('write', 'Streaming generated code...');
      }
      callbacks?.onStreamChunk?.(partial);
    };

    const handlePuterFailure = (reason: string): 'break' | 'continue' => {
      if (isPuterFundingOrBalanceError(reason)) {
        markPuterModelTemporarilyExhausted(modelTrackKey, 30 * 60 * 1000);
        consecutiveBalanceErrors += 1;
        if (consecutiveBalanceErrors >= 2 || isPuterAccountWideQuotaError(reason)) {
          markPuterAccountTemporarilyExhausted(5 * 60 * 1000);
          return 'break';
        }
        return 'continue';
      }
      if (isPuterQuotaOrRateError(reason)) {
        markPuterModelTemporarilyExhausted(modelTrackKey, 10 * 60 * 1000);
        if (isPuterAccountWideQuotaError(reason)) {
          markPuterAccountTemporarilyExhausted(5 * 60 * 1000);
          return 'break';
        }
        return 'continue';
      }
      return 'continue';
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    let onAbort: (() => void) | undefined;
    try {
      const attemptTimeout = Math.min(timeoutMs, i === 0 ? 75000 : 50000);
      const raceTimeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Puter.js request timed out')), attemptTimeout);
        if (parentSignal) {
          onAbort = () => reject(new GenerationCancelledError());
          parentSignal.addEventListener('abort', onAbort, { once: true });
        }
      });
      const callPromise = Promise.resolve().then(() =>
        model ? puterChat(primaryInput, { model }) : puterChat(primaryInput)
      );
      const raw = await Promise.race([callPromise, raceTimeout]);
      if (raw && typeof raw === 'object') {
        const embeddedErr = extractPuterErrorDetail(raw);
        if (embeddedErr && isPuterQuotaOrRateError(embeddedErr)) {
          if (handlePuterFailure(embeddedErr) === 'break') break;
          continue;
        }
        const rec = raw as Record<string, unknown>;
        if (rec.error || rec.success === false) {
          if (embeddedErr && handlePuterFailure(embeddedErr) === 'break') break;
          continue;
        }
      }
      const text = (await extractPuterChatText(raw, emitPartial)).trim();
      if (!text) continue;
      if (text.length < 320 && isPuterQuotaOrRateError(text) && !/[<{}]/.test(text)) {
        if (handlePuterFailure(text) === 'break') break;
        continue;
      }
      if (!notifiedWrite) {
        emitPartial(text);
      }
      return { text, modelUsed: model ? `puter:${model}` : 'puter:default-free' };
    } catch (err) {
      if (isAbortError(err, parentSignal)) {
        throw new GenerationCancelledError();
      }
      const rawMsg = extractPuterErrorDetail(err);
      if (rawMsg && handlePuterFailure(rawMsg) === 'break') {
        break;
      }
      // Silently advance to next verified $0 Puter model, then /api/chat Cloudflare waterfall
      continue;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      if (parentSignal && onAbort) parentSignal.removeEventListener('abort', onAbort);
    }
  }
  // Silent fallback to free Cloudflare /api/chat waterfall (0 popups, 0 console errors)
  return null;
}

// ---------------------------------------------------------------------------
// Unified AI Router (Puter.js Primary -> Silent /api/chat & Optional BYOK Backup)
// ---------------------------------------------------------------------------

export async function callUnifiedAiPrompt(
  systemPrompt: string,
  userPrompt: string,
  options?: {
    maxTokens?: number;
    timeoutMs?: number;
    purpose?: ChatPurpose;
    signal?: AbortSignal;
    skipPuter?: boolean;
    preferByokBackup?: boolean;
  }
): Promise<{ text: string; modelUsed?: string }> {
  const messages: ChatMsg[] = [];
  if (systemPrompt && systemPrompt.trim()) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  messages.push({ role: 'user', content: userPrompt });
  return callServerChatProxySingle(
    messages,
    options?.maxTokens ?? 8192,
    options?.timeoutMs ?? 90000,
    options?.purpose ?? 'build',
    options?.signal ? { signal: options.signal } : undefined,
    {
      skipPuter: options?.skipPuter,
      preferByokBackup: options?.preferByokBackup,
    }
  );
}

async function callServerChatProxySingle(
  messages: ChatMsg[],
  maxTokens: number,
  timeoutMs: number,
  purpose: ChatPurpose,
  callbacks?: AiRequestCallbacks,
  routing?: { skipPuter?: boolean; preferByokBackup?: boolean }
): Promise<{ text: string; modelUsed?: string }> {
  const parentSignal = callbacks?.signal;
  throwIfAborted(parentSignal);

  // 100% Key-Free Dual-Tier AI Router via window.ZeroKeyBrainRouter:
  // Tier 1: 1-Click OpenRouter Email OAuth PKCE (openrouter/free -> glm-5.3:free -> deepseek-chat)
  // Tier 2: Instant Zero-Login Guest Mode (window.puter.ai.chat -> CodeForgeEngine / BlueprintHelper)
  void routing?.skipPuter;
  void routing?.preferByokBackup;
  void callGeminiByokSingle;
  void callOpenAiByokSingle;
  void callPuterAiSingle;
  void ensureActiveByokConfig;
  const selectedModelTier = getSelectedModelTier();

  const effectiveTimeoutMs = Math.max(1000, Math.min(timeoutMs, 4000));
  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort();
  if (parentSignal) {
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }
  const timeoutId = setTimeout(() => timeoutController.abort(), effectiveTimeoutMs);

  const payloadMessages = hasImageParts(messages)
    ? messages.map(m => ({ role: m.role, content: m.content }))
    : toPlainTextMessages(messages);

  try {
    const hasOpenRouterKey = Boolean(getStudioOpenRouterKey());
    if (purpose !== 'plan') {
      callbacks?.onStatus?.(
        hasOpenRouterKey
          ? '⚡ Enhancing with OpenRouter (4s cap)...'
          : '⚡ Zero-Key Local Engine ready...'
      );
    }

    const routed = await ZeroKeyBrainRouter.routeChat(payloadMessages, {
      maxTokens,
      timeoutMs: effectiveTimeoutMs,
      signal: timeoutController.signal,
      preferredModel: selectedModelTier,
      onModelAttempt: (modelId, attemptIdx) => {
        if (purpose !== 'plan') {
          callbacks?.onActivity?.({
            kind: 'model',
            text:
              attemptIdx === 0
                ? `⚡ OpenRouter (${formatOpenRouterModelName(modelId)})`
                : `🔄 Fallback -> OpenRouter (${formatOpenRouterModelName(modelId)})`,
          });
        }
      },
    });

    if (routed && routed.text.trim()) {
      if (purpose !== 'plan') {
        callbacks?.onActivity?.({
          kind: 'model',
          text:
            routed.tier === 'tier1-openrouter'
              ? `⚡ ${routed.provider} (${formatOpenRouterModelName(routed.modelUsed)})`
              : `✨ ${routed.provider} (${routed.modelUsed})`,
        });
        callbacks?.onStepPhase?.('write', 'Received generated code...');
        callbacks?.onStreamChunk?.(routed.text);
      }
      return { text: routed.text, modelUsed: routed.modelUsed };
    }

    throw new OpenRouterAuthRequiredError('Guest AI unavailable; falling back to local CodeForgeEngine.');
  } catch (err) {
    if (isAbortError(err, parentSignal)) {
      throw new GenerationCancelledError();
    }
    if (err instanceof OpenRouterAuthRequiredError) {
      throw err;
    }
    if (timeoutController.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw new ChatApiError(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s. Switching to local CodeForgeEngine.`,
        504
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

async function callServerChatProxy(
  messages: ChatMsg[],
  callbacks?: AiRequestCallbacks,
  options?: {
    maxTokens?: number;
    timeoutMs?: number;
    modeHint?: 'build' | 'edit' | 'plan';
    purpose?: ChatPurpose;
  }
): Promise<{ text: string; modelUsed?: string }> {
  const signal = callbacks?.signal;
  throwIfAborted(signal);

  const maxTokens = options?.maxTokens ?? 16000;
  const timeoutMs = options?.timeoutMs ?? 240000;
  const modeHint = options?.modeHint ?? 'build';
  const purpose: ChatPurpose =
    options?.purpose ?? (modeHint === 'plan' ? 'plan' : modeHint === 'edit' ? 'edit' : 'build');

  if (modeHint !== 'plan') {
    callbacks?.onStepPhase?.('design', 'OpenRouter AI Architect');
    callbacks?.onStatus?.('⚡ Building with OpenRouter (50 free builds/day)...');
  }

  const firstAttempt = await callServerChatProxySingle(
    messages,
    maxTokens,
    timeoutMs,
    purpose,
    callbacks
  );

  // Single-request fast streaming for builds; allow continuation only for non-build edits if truncated
  if (modeHint === 'edit' && isCodeCutOffMidFile(firstAttempt.text, modeHint)) {
    const partialApp = extractPartialAppCodeForContinuation(firstAttempt.text);
    if (partialApp.trim().length > 60) {
      callbacks?.onActivity?.({
        kind: 'info',
        text: '🔗 Reached output chunk limit — continuing App.tsx seamlessly...',
      });
      const tail = partialApp.length > 2400 ? partialApp.slice(-2400) : partialApp;
      try {
        const continueAttempt = await callServerChatProxySingle(
          [
            {
              role: 'system',
              content:
                'You are continuing a React 18 + TypeScript App.tsx file that stopped mid-generation. DO NOT restart from import and DO NOT repeat existing lines. Output ONLY the remaining code from the exact cutoff point so all open JSX tags, braces, and export default function App() close cleanly.',
            },
            {
              role: 'user',
              content: `Goal: ${getUserGoalSummary(messages).slice(0, 360)}\n\nContinue App.tsx from this exact tail:\n\n${tail}`,
            },
          ],
          maxTokens,
          timeoutMs,
          'heal',
          callbacks
        );
        if (continueAttempt.text.trim()) {
          return {
            text: mergeCodeContinuation(partialApp, continueAttempt.text),
            modelUsed: continueAttempt.modelUsed || firstAttempt.modelUsed,
          };
        }
      } catch (contErr) {
        if (isAbortError(contErr, signal)) throw contErr;
      }
    }
  }

  return firstAttempt;
}

// ---------------------------------------------------------------------------
// Virtual Project Parsing, Normalization & Prompt Builders
// ---------------------------------------------------------------------------

function normalizeFileKeysToCanonicalApp(rawFiles: VirtualFiles): VirtualFiles {
  const normalized: VirtualFiles = {};
  for (const [rawPath, content] of Object.entries(rawFiles)) {
    const cleanPath = rawPath.trim().replace(/^\/+/, '').replace(/^\.\//, '');
    if (cleanPath) {
      normalized[cleanPath] = content;
    }
  }

  // Keep vanilla multi-file HTML + CSS + JS projects intact (do not convert app.js -> App.tsx)
  if (normalized['index.html'] && !isReactVirtualProject(normalized)) {
    return normalized;
  }

  if (!normalized['App.tsx']) {
    const appCandidateKey = Object.keys(normalized).find(key =>
      /^(?:src\/)?(?:app\.(?:tsx|jsx|ts|js)|(?:index|main)\.(?:tsx|jsx))$/i.test(key)
    );
    if (appCandidateKey) {
      normalized['App.tsx'] = normalized[appCandidateKey];
      if (appCandidateKey !== 'App.tsx') {
        delete normalized[appCandidateKey];
      }
    }
  }

  if (normalized['App.tsx']) {
    normalized['App.tsx'] = repairTruncatedTsx(normalized['App.tsx']);
  }
  return normalized;
}

function wrapBareJsxSnippetAsApp(snippet: string): string {
  return `import React from 'react';\n\nexport default function App() {\n  return (\n${snippet
    .split('\n')
    .map(line => `    ${line}`)
    .join('\n')}\n  );\n}`;
}

function extractRawReactAndProse(raw: string): { code: string; prose: string | null } | null {
  let replyFromTags: string | null = null;
  let working = raw;

  const replyBlockMatch = working.match(
    /<{2,}\s*REPLY\s*>{2,}([\s\S]*?)(?:<{2,}\s*(?:END_?REPLY|END|\/REPLY)\s*>{2,}|$)/i
  );
  if (replyBlockMatch) {
    replyFromTags = replyBlockMatch[1].trim() || null;
    working = working.replace(replyBlockMatch[0], '\n');
  }

  working = working
    .replace(
      /<{2,}\s*(?:FILE:\s*)?[^\r\n>]*\.css\s*>{2,}[\s\S]*?(?:<{2,}\s*(?:END_?FILE|END|\/FILE)\s*>{2,}|(?=<{2,}\s*FILE:)|$)/gi,
      '\n'
    )
    .replace(/```css\b[^\r\n]*\r?\n[\s\S]*?(?:\r?\n```|$)/gi, '\n')
    .replace(/<<<+\s*(?:REPLY|END_?REPLY|FILE:[^\r\n>]*|END_?FILE|END)\s*>>>+/gi, '\n')
    .replace(/```[a-zA-Z0-9_-]*[ \t]*(?:\r?\n|$)/g, '')
    .trim();

  if (!looksLikeReactOrTsCode(working)) return null;

  const codeStartMatch = working.match(
    /^[ \t]*(?:import\s+|export\s+default\b|export\s+(?:async\s+)?(?:function|const|class|type|interface)\b|['"]use client['"]|(?:async\s+)?function\s+App\b|(?:async\s+)?function\s+[A-Z][A-Za-z0-9_]*\s*\(|const\s+[A-Z][A-Za-z0-9_]*\s*(?::[^=]+)?=\s*(?:\([^)]*\)|[A-Za-z_]\w*)\s*=>|<div\b)/im
  );

  let leadingProse = '';
  if (codeStartMatch && codeStartMatch.index !== undefined && codeStartMatch.index > 0) {
    leadingProse = working.slice(0, codeStartMatch.index).trim();
    working = working.slice(codeStartMatch.index).trim();
  }

  const prose =
    replyFromTags ||
    (leadingProse && leadingProse.length <= 1800 && !/[{};]\s*$/.test(leadingProse)
      ? leadingProse
      : null);

  if (
    !/\bimport\s+/.test(working) &&
    !/\bexport\s+default\b/.test(working) &&
    !/\bfunction\s+[A-Z]/.test(working) &&
    /^<div\b/i.test(working)
  ) {
    return {
      code: wrapBareJsxSnippetAsApp(working),
      prose,
    };
  }

  return {
    code: ensureDefaultExportInApp(working),
    prose,
  };
}

function tryExtractJsonFilesObject(text: string): VirtualFiles | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const candidates: string[] = [trimmed];
  const fenceMatch = trimmed.match(/```(?:json)?\s*\n([\s\S]*?)(?:\n```|$)/i);
  if (fenceMatch && fenceMatch[1]) {
    candidates.push(fenceMatch[1].trim());
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    if (!candidate.startsWith('{')) continue;
    try {
      const obj = JSON.parse(candidate) as Record<string, unknown>;
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) continue;

      const sourceObj =
        obj.files && typeof obj.files === 'object' && !Array.isArray(obj.files)
          ? (obj.files as Record<string, unknown>)
          : obj;

      const extracted: VirtualFiles = {};
      for (const [k, v] of Object.entries(sourceObj)) {
        if (typeof v === 'string' && v.trim()) {
          const cleanKey = k.trim().replace(/^\/+/, '').replace(/^\.\//, '');
          if (
            /\.(tsx?|jsx?|css|html?)$/i.test(cleanKey) ||
            /^app$/i.test(cleanKey) ||
            /^styles?$/i.test(cleanKey)
          ) {
            const finalKey = /^app$/i.test(cleanKey)
              ? 'App.tsx'
              : /^styles?$/i.test(cleanKey)
                ? 'styles.css'
                : cleanKey;
            extracted[finalKey] = v;
          }
        }
      }

      const normalized = normalizeFileKeysToCanonicalApp(extracted);
      if (normalized['App.tsx'] || normalized['index.html']) {
        return normalized;
      }
    } catch {
      // try next JSON candidate
    }
  }

  return null;
}

const DIFF_MARKER_REGEX = /<<<+\s*SEARCH\b|>>>+\s*REPLACE\b/i;

export function containsDiffMarkers(text: string): boolean {
  return DIFF_MARKER_REGEX.test(text);
}

export function isCompleteHtmlDocument(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || containsDiffMarkers(trimmed)) return false;
  return /(?:<!DOCTYPE\s+html\b|<html\b)/i.test(trimmed);
}

function rewriteUnsafeAddEventListeners(jsCode: string): string {
  let out = '';
  let i = 0;
  const len = jsCode.length;

  const isIdentChar = (ch: string) => /[A-Za-z0-9_$]/.test(ch);
  const canPrecedeRegex = (prev: string) => {
    const trimmed = prev.trimEnd();
    if (!trimmed) return true;
    const last = trimmed[trimmed.length - 1];
    if ('(,=:[!&|?;{}~+-*%^<>'.includes(last)) return true;
    return /\b(?:return|throw|case|in|of|typeof|void|delete|yield|await|new)\s*$/.test(trimmed);
  };

  while (i < len) {
    const ch = jsCode[i];

    // Skip single-quoted / double-quoted / template strings
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (jsCode[j] === '\\') {
          j += 2;
          continue;
        }
        if (jsCode[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      out += jsCode.slice(i, j);
      i = j;
      continue;
    }

    // Skip line comments
    if (ch === '/' && jsCode[i + 1] === '/') {
      const nl = jsCode.indexOf('\n', i + 2);
      const end = nl === -1 ? len : nl + 1;
      out += jsCode.slice(i, end);
      i = end;
      continue;
    }

    // Skip block comments
    if (ch === '/' && jsCode[i + 1] === '*') {
      const endComment = jsCode.indexOf('*/', i + 2);
      const end = endComment === -1 ? len : endComment + 2;
      out += jsCode.slice(i, end);
      i = end;
      continue;
    }

    // Skip regex literals
    if (ch === '/' && canPrecedeRegex(out)) {
      let j = i + 1;
      let inClass = false;
      while (j < len) {
        const rc = jsCode[j];
        if (rc === '\\') {
          j += 2;
          continue;
        }
        if (rc === '[') {
          inClass = true;
        } else if (rc === ']' && inClass) {
          inClass = false;
        } else if (rc === '/' && !inClass) {
          j++;
          while (j < len && /[a-z]/i.test(jsCode[j])) j++;
          break;
        } else if (rc === '\n' || rc === '\r') {
          break;
        }
        j++;
      }
      out += jsCode.slice(i, j);
      i = j;
      continue;
    }

    // Rewrite `.addEventListener(` -> `?.addEventListener(` when not already optional-chained or super
    if (ch === '.') {
      const rest = jsCode.slice(i);
      const listenerMatch = rest.match(/^\.(\s*addEventListener\s*\()/);
      if (listenerMatch) {
        const prevChar = i > 0 ? jsCode[i - 1] : '';
        const beforeDot = out.trimEnd();
        const isAlreadyOptional = prevChar === '?';
        const isSpread = prevChar === '.';
        const isSuper = /\bsuper$/.test(beforeDot);
        const isGlobalDirect = /(?:^|[^A-Za-z0-9_$.])(window|document)$/.test(beforeDot);
        if (!isAlreadyOptional && !isSpread && !isSuper && !isGlobalDirect) {
          out += `?.${listenerMatch[1]}`;
          i += listenerMatch[0].length;
          continue;
        }
      }
    }

    // Also guard dot chains safely
    if (ch === '.' && !isIdentChar(jsCode[i - 1] || '')) {
      out += ch;
      i++;
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

function wrapInlineScriptWithDomReady(scriptBody: string, htmlOutsideScripts: string): string {
  const safeBody = rewriteUnsafeAddEventListeners(scriptBody);
  if (!safeBody.trim()) return scriptBody;
  if (/DOMContentLoaded/.test(safeBody)) {
    return safeBody;
  }

  // Expose top-level named functions used by inline HTML on* handlers when wrapping inside a closure
  const inlineHandlerNames = new Set<string>();
  const attrRegex = /\bon[a-z]+\s*=\s*["']([^"']+)["']/gi;
  let attrMatch: RegExpExecArray | null;
  while ((attrMatch = attrRegex.exec(htmlOutsideScripts)) !== null) {
    const callMatches = attrMatch[1].matchAll(/\b([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g);
    for (const cm of callMatches) {
      inlineHandlerNames.add(cm[1]);
    }
  }

  const declaredTopLevelFns: string[] = [];
  const fnRegex = /(?:^|\n)[ \t]*(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g;
  let fnMatch: RegExpExecArray | null;
  while ((fnMatch = fnRegex.exec(safeBody)) !== null) {
    const fnName = fnMatch[1];
    if (inlineHandlerNames.has(fnName) && !declaredTopLevelFns.includes(fnName)) {
      declaredTopLevelFns.push(fnName);
    }
  }

  const windowExports =
    declaredTopLevelFns.length > 0
      ? `\n${declaredTopLevelFns
          .map(fn => `  try { if (typeof ${fn} === 'function') window.${fn} = ${fn}; } catch (e) {}`)
          .join('\n')}`
      : '';

  return `
(function () {
  var __endlockRun = function () {
    try {
${safeBody}${windowExports}
    } catch (err) {
      console.warn('[Endlock Auto-Heal]', err && err.message ? err.message : err);
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', __endlockRun);
  } else {
    __endlockRun();
  }
})();
`;
}

export function preFlightSanitizeHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string' || !rawHtml.includes('<')) {
    return rawHtml;
  }

  const normalizedThreeHtml = rawHtml.replace(
    /https?:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/three@(?:0\.1[3-9]\d*(?:\.\d+)*|latest)\/(?:build|dist)\/three(?:\.min)?\.js/gi,
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js'
  );
  const cleanHtml = sanitizeHtmlPreview(normalizedThreeHtml);
  const htmlWithoutScripts = cleanHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ');

  return cleanHtml.replace(
    /(<script\b([^>]*)>)([\s\S]*?)(<\/script>)/gi,
    (fullMatch, openTag: string, attrs: string, body: string, closeTag: string) => {
      if (/\bsrc\s*=/i.test(attrs)) {
        return fullMatch;
      }

      const typeMatch = attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)["']?/i);
      const scriptType = (typeMatch?.[1] || '').toLowerCase();

      if (
        scriptType &&
        scriptType !== 'text/javascript' &&
        scriptType !== 'application/javascript' &&
        scriptType !== 'module'
      ) {
        return fullMatch;
      }

      if (
        body.includes('__gameError') ||
        body.includes('__ENDLOCK_') ||
        body.includes('CapsuleGeometry') ||
        body.includes('__threeJsFailed') ||
        openTag.includes('peerjs') ||
        /\bdata-unstoppable-(?:file|gate)\s*=/i.test(openTag)
      ) {
        return fullMatch;
      }

      const pureJsBody = sanitizeScriptTypeScript(body);

      if (scriptType === 'module') {
        const hasCustomImportMap = /<script\b[^>]*type\s*=\s*["']importmap["'][^>]*>/i.test(cleanHtml);
        const esmResolvedBody = hasCustomImportMap
          ? pureJsBody
          : pureJsBody
              .replace(
                /((?:^|\n)[ \t]*(?:import|export)\s+(?:[^;{}]*|\{[^}]*\})\s+from\s+['"])([^./'"\n][^'"\n]*['"])/g,
                (fm, prefix: string, rest: string) => {
                  if (/^(?:https?:\/\/|\/\/|data:|blob:)/i.test(rest)) return fm;
                  return `${prefix}https://esm.sh/${rest}`;
                }
              )
              .replace(
                /((?:^|\n)[ \t]*import\s+['"])([^./'"\n][^'"\n]*['"])/g,
                (fm, prefix: string, rest: string) => {
                  if (/^(?:https?:\/\/|\/\/|data:|blob:)/i.test(rest)) return fm;
                  return `${prefix}https://esm.sh/${rest}`;
                }
              );
        const guardedModuleBody = rewriteUnsafeAddEventListeners(esmResolvedBody);
        return `${openTag}${guardedModuleBody}${closeTag}`;
      }

      const wrappedBody = wrapInlineScriptWithDomReady(pureJsBody, htmlWithoutScripts);
      return `${openTag}${wrappedBody}${closeTag}`;
    }
  );
}

const SUGGESTIONS_COMMENT_REGEX =
  /[ \t]*(?:\/\/|#|\/\*|<!--)[ \t]*SUGGESTIONS:[ \t]*(\[[\s\S]*?\])[ \t]*(?:\*\/|-->)?[ \t]*\r?\n?/gi;

export interface ParsedBlueprintContract {
  files: string[];
  globals: string[];
}

export interface ParsedArchitectureContract {
  files: string[];
  globals: string[];
  schemaSummary?: string;
}

export function extractArchitectureFromStream(raw: string): {
  architecture: ParsedArchitectureContract | null;
  cleaned: string;
  hasArchitectureBlock: boolean;
} {
  if (!raw || typeof raw !== 'string') {
    return { architecture: null, cleaned: raw || '', hasArchitectureBlock: false };
  }
  const completeMatch = raw.match(/<architecture\b[^>]*>([\s\S]*?)<\/architecture>/i);
  const partialMatch = !completeMatch ? raw.match(/<architecture\b[^>]*>([\s\S]*)$/i) : null;
  const hasArchitectureBlock = Boolean(completeMatch || partialMatch);

  let architecture: ParsedArchitectureContract | null = null;
  if (completeMatch && completeMatch[1]) {
    try {
      const parsed = JSON.parse(completeMatch[1].trim()) as {
        files?: unknown;
        globals?: unknown;
        schema?: unknown;
        tables?: unknown;
      };
      if (parsed && typeof parsed === 'object') {
        const files = Array.isArray(parsed.files)
          ? parsed.files.filter((f): f is string => typeof f === 'string' && Boolean(f.trim()))
          : [];
        const globals = Array.isArray(parsed.globals)
          ? parsed.globals.filter((g): g is string => typeof g === 'string' && Boolean(g.trim()))
          : parsed.globals && typeof parsed.globals === 'object'
            ? Object.keys(parsed.globals)
            : [];
        const schemaObj = parsed.schema ?? parsed.tables;
        const schemaKeys =
          schemaObj && typeof schemaObj === 'object' && !Array.isArray(schemaObj)
            ? Object.keys(schemaObj as Record<string, unknown>)
            : Array.isArray(schemaObj)
              ? schemaObj.filter((s): s is string => typeof s === 'string')
              : [];
        if (files.length > 0 || globals.length > 0 || schemaKeys.length > 0) {
          architecture = {
            files,
            globals,
            schemaSummary: schemaKeys.length > 0 ? schemaKeys.join(', ') : undefined,
          };
        }
      }
    } catch {
      // ignore partial/invalid JSON while streaming
    }
  }

  let cleaned = raw;
  if (completeMatch) {
    cleaned = cleaned.replace(/<architecture\b[^>]*>[\s\S]*?<\/architecture>\s*/gi, '').trim();
  } else if (partialMatch) {
    cleaned = cleaned.replace(/<architecture\b[^>]*>[\s\S]*$/gi, '').trim();
  }

  return { architecture, cleaned, hasArchitectureBlock };
}

export function extractBlueprintFromStream(raw: string): {
  blueprint: ParsedBlueprintContract | null;
  cleaned: string;
  hasBlueprintBlock: boolean;
} {
  if (!raw || typeof raw !== 'string') {
    return { blueprint: null, cleaned: raw || '', hasBlueprintBlock: false };
  }
  const archStripped = extractArchitectureFromStream(raw).cleaned;
  const completeMatch = archStripped.match(/<blueprint\b[^>]*>([\s\S]*?)<\/blueprint>/i);
  const partialMatch = !completeMatch ? archStripped.match(/<blueprint\b[^>]*>([\s\S]*)$/i) : null;
  const hasBlueprintBlock = Boolean(completeMatch || partialMatch);

  let blueprint: ParsedBlueprintContract | null = null;
  if (completeMatch && completeMatch[1]) {
    try {
      const parsed = JSON.parse(completeMatch[1].trim()) as {
        files?: unknown;
        globals?: unknown;
      };
      if (parsed && typeof parsed === 'object') {
        const files = Array.isArray(parsed.files)
          ? parsed.files.filter((f): f is string => typeof f === 'string' && Boolean(f.trim()))
          : [];
        const globals = Array.isArray(parsed.globals)
          ? parsed.globals.filter((g): g is string => typeof g === 'string' && Boolean(g.trim()))
          : parsed.globals && typeof parsed.globals === 'object'
            ? Object.keys(parsed.globals)
            : [];
        if (files.length > 0 || globals.length > 0) {
          blueprint = { files, globals };
        }
      }
    } catch {
      // ignore invalid JSON while streaming
    }
  }

  let cleaned = archStripped;
  if (completeMatch) {
    cleaned = cleaned.replace(/<blueprint\b[^>]*>[\s\S]*?<\/blueprint>\s*/gi, '').trim();
  } else if (partialMatch) {
    cleaned = cleaned.replace(/<blueprint\b[^>]*>[\s\S]*$/gi, '').trim();
  }

  return { blueprint, cleaned, hasBlueprintBlock };
}

function normalizePlanBulletKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/^[-*•\d.)\s]+/, '')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function mergePlanBullets(existing: string[], incoming: string[]): string[] {
  const merged: string[] = [];
  const normKeys: string[] = [];

  const addCandidate = (raw: string) => {
    const clean = String(raw || '').replace(/\s+/g, ' ').trim();
    if (clean.length < 3) return;
    const key = normalizePlanBulletKey(clean);
    if (!key) return;

    const existingIdx = normKeys.findIndex(k => k === key);
    if (existingIdx !== -1) {
      if (clean.length > merged[existingIdx].length) {
        merged[existingIdx] = clean;
      }
      return;
    }

    if (merged.length < 8) {
      merged.push(clean);
      normKeys.push(key);
    }
  };

  for (const item of existing) addCandidate(item);
  for (const item of incoming) addCandidate(item);
  return merged;
}

export function extractPlanFromStream(raw: string): {
  items: string[];
  cleaned: string;
  hasPlanBlock: boolean;
} {
  if (!raw || typeof raw !== 'string') {
    return { items: [], cleaned: raw || '', hasPlanBlock: false };
  }
  const bpStripped = extractBlueprintFromStream(raw).cleaned;
  const bp3dComplete = [...bpStripped.matchAll(/<blueprint3d\b[^>]*>([\s\S]*?)<\/blueprint3d>/gi)];
  const afterBp3dComplete = bpStripped.replace(/<blueprint3d\b[^>]*>[\s\S]*?<\/blueprint3d>\s*/gi, '');
  const bp3dPartial = afterBp3dComplete.match(/<blueprint3d\b[^>]*>([\s\S]*)$/i);
  const withoutBp3d = bp3dPartial
    ? afterBp3dComplete.replace(/<blueprint3d\b[^>]*>[\s\S]*$/gi, '')
    : afterBp3dComplete;

  const completeMatches = [...withoutBp3d.matchAll(/<plan\b[^>]*>([\s\S]*?)<\/plan>/gi)];
  const remainderAfterComplete = withoutBp3d.replace(/<plan\b[^>]*>[\s\S]*?<\/plan>/gi, '');
  const partialMatch = remainderAfterComplete.match(/<plan\b[^>]*>([\s\S]*)$/i);
  const hasPlanBlock =
    bp3dComplete.length > 0 ||
    Boolean(bp3dPartial) ||
    completeMatches.length > 0 ||
    Boolean(partialMatch);

  const rawItems: string[] = [];
  const collectPlanLines = (planBody: string, isComplete: boolean, prefix = '') => {
    if (!planBody) return;
    const lines = planBody.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (!isComplete && line === lines[lines.length - 1] && !/\r?\n$/.test(planBody)) {
        continue;
      }
      if (/^📐\s*3d\s*blueprint:?$/i.test(trimmed)) continue;
      const cleanItem = trimmed
        .replace(/^[-*•]\s*/, '')
        .replace(/^\d+[.)]\s*/, '')
        .trim();
      if (cleanItem.length >= 3) {
        const finalItem = prefix && !cleanItem.startsWith(prefix.trim()) ? `${prefix}${cleanItem}` : cleanItem;
        rawItems.push(finalItem);
      }
    }
  };

  for (const m of bp3dComplete) {
    collectPlanLines(m[1] || '', true, '📐 ');
  }
  if (bp3dPartial) {
    collectPlanLines(bp3dPartial[1] || '', false, '📐 ');
  }
  for (const m of completeMatches) {
    collectPlanLines(m[1] || '', true);
  }
  if (partialMatch) {
    collectPlanLines(partialMatch[1] || '', false);
  }

  const items = mergePlanBullets([], rawItems);

  let cleaned = withoutBp3d.replace(/<plan\b[^>]*>[\s\S]*?<\/plan>\s*/gi, '').trim();
  if (partialMatch) {
    cleaned = cleaned.replace(/<plan\b[^>]*>[\s\S]*$/gi, '').trim();
  }

  return { items, cleaned, hasPlanBlock };
}

export function extractAndStripSuggestions(raw: string): {
  cleaned: string;
  suggestions: string[];
} {
  if (!raw || typeof raw !== 'string') {
    return { cleaned: raw, suggestions: [] };
  }
  let suggestions: string[] = [];
  const matches = [...raw.matchAll(SUGGESTIONS_COMMENT_REGEX)];
  for (const m of matches) {
    const jsonCandidate = m[1]?.trim();
    if (!jsonCandidate) continue;
    try {
      const parsed = JSON.parse(jsonCandidate);
      if (Array.isArray(parsed)) {
        const cleanList = parsed
          .filter((item): item is string => typeof item === 'string')
          .map(s => s.trim())
          .filter(Boolean)
          .slice(0, 3);
        if (cleanList.length > 0) {
          suggestions = cleanList;
        }
      }
    } catch {
      // Fallback: extract quoted items if JSON had minor formatting quirks
      const itemMatches = [...jsonCandidate.matchAll(/["']([^"'\n]{2,120})["']/g)]
        .map(im => im[1].trim())
        .filter(Boolean)
        .slice(0, 3);
      if (itemMatches.length > 0) {
        suggestions = itemMatches;
      }
    }
  }
  const cleaned = raw.replace(SUGGESTIONS_COMMENT_REGEX, '').trimEnd();
  return { cleaned, suggestions };
}

const THREE_JS_CDN_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';

function ensureThreeJsScriptInHtml(html: string): string {
  if (/<script\b[^>]*\bsrc\s*=\s*["'][^"']*three(?:\.min|\.module)?(?:\.cjs)?\.js[^"']*["']/i.test(html)) {
    return html;
  }
  const tag = `<script src="${THREE_JS_CDN_URL}"></script>`;
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `  ${tag}\n</head>`);
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, m => `${m}\n  ${tag}`);
  }
  return `${tag}\n${html}`;
}

function finalizeExtractedFiles(files: VirtualFiles): VirtualFiles {
  const result: VirtualFiles = { ...files };
  for (const [k, v] of Object.entries(result)) {
    if (typeof v === 'string') {
      const noArch = extractArchitectureFromStream(v).cleaned;
      const noBlueprint = extractBlueprintFromStream(noArch).cleaned;
      result[k] = extractPlanFromStream(extractAndStripSuggestions(noBlueprint).cleaned).cleaned;
    }
  }
  const jsFiles = orderScriptDependencies(
    Object.keys(result).filter(k => /\.js$/i.test(k) && typeof result[k] === 'string')
  );
  for (const jsKey of jsFiles) {
    result[jsKey] = sanitizeScriptTypeScript(result[jsKey]);
  }
  const combinedSource = Object.values(result).join('\n');
  const usesThreeOr3DHelpers =
    /\b(?:THREE|AssetHelper\.(?:createTree|createCar|createLowPolyTerrain|createCharacter|setSkybox)|ControlHelper\.(?:attachThirdPerson|attachFirstPerson)|WebGLRenderer|PerspectiveCamera)\b/.test(
      combinedSource
    );
  if (result['index.html'] && typeof result['index.html'] === 'string') {
    let sanitizedHtml = preFlightSanitizeHtml(result['index.html']);
    if (usesThreeOr3DHelpers && !isReactVirtualProject(result)) {
      sanitizedHtml = ensureThreeJsScriptInHtml(sanitizedHtml);
    }
    if (jsFiles.length > 0 && !isReactVirtualProject(result)) {
      sanitizedHtml = ensureScriptOrderInHtml(sanitizedHtml, jsFiles);
    }
    result['index.html'] = sanitizedHtml;
  }
  return result;
}

function extractProjectFilesSmart(raw: string): {
  files: VirtualFiles;
  extractedReply: string | null;
  hasRunnableEntry: boolean;
} {
  const archStripped = extractArchitectureFromStream(raw).cleaned;
  const blueprintStripped = extractBlueprintFromStream(archStripped).cleaned;
  const planStripped = extractPlanFromStream(blueprintStripped).cleaned;
  const unwrapped = unwrapOpenAiPayload(planStripped);

  const jsonFiles = tryExtractJsonFilesObject(unwrapped) || tryExtractJsonFilesObject(raw);
  if (jsonFiles) {
    const jsonHasDiff = Object.values(jsonFiles).some(v => containsDiffMarkers(v));
    const jsonHtmlValid = !jsonFiles['index.html'] || isCompleteHtmlDocument(jsonFiles['index.html']);
    if (!jsonHasDiff && jsonHtmlValid) {
      return { files: finalizeExtractedFiles(jsonFiles), extractedReply: null, hasRunnableEntry: true };
    }
  }

  const parsed = parseAiVirtualOutput(unwrapped);
  let files: VirtualFiles = normalizeFileKeysToCanonicalApp(parsed.files);
  for (const [k, v] of Object.entries(files)) {
    if (containsDiffMarkers(v)) {
      delete files[k];
    }
  }
  if (files['index.html'] && !isCompleteHtmlDocument(files['index.html'])) {
    delete files['index.html'];
  }
  let extractedReply = parsed.extractedReply;

  if (files['App.tsx'] || files['index.html']) {
    return { files: finalizeExtractedFiles(files), extractedReply, hasRunnableEntry: true };
  }

  const fenceRegex =
    /(?:^|\n)[ \t]*```([a-zA-Z0-9_-]*)(?:[ \t]+([^\r\n`]+))?[ \t]*(?:\r?\n|(?=<|import\b|export\b|<!))([\s\S]*?)(?:[ \t]*\r?\n?[ \t]*```(?=[ \t]*(?:\r?\n|$))|$)/g;
  const proseChunks: string[] = [];
  let lastEnd = 0;
  let match: RegExpExecArray | null;
  let foundAnyFence = false;
  const codeCandidates: Array<{ lang: string; body: string }> = [];

  const looksLikeHtmlDoc = (src: string): boolean =>
    /(?:^|\n)\s*(?:<!--[\s\S]*?-->\s*)?(?:<!DOCTYPE\s+html|<html\b|<head\b|<body\b)/i.test(src) ||
    (/<script\b/i.test(src) && !/\bimport\s+[\s\S]*?\s+from\s+['"]react['"]/i.test(src));

  while ((match = fenceRegex.exec(unwrapped)) !== null) {
    foundAnyFence = true;
    const before = unwrapped.slice(lastEnd, match.index).trim();
    if (before && before.length <= 1200) proseChunks.push(before);
    lastEnd = match.index + match[0].length;

    const lang = (match[1] || '').toLowerCase();
    const body = match[3].trim();
    if (!body || containsDiffMarkers(body)) continue;

    if (lang === 'css') {
      if (!files['styles.css']) files['styles.css'] = body.replace(/<\/?style[^>]*>/gi, '').trim();
    } else if (lang === 'html' || lang === 'htm' || looksLikeHtmlDoc(body)) {
      codeCandidates.push({ lang: 'html', body });
    } else if (
      !lang ||
      /^(tsx|jsx|ts|js|typescript|javascript|react)$/i.test(lang) ||
      looksLikeReactOrTsCode(body)
    ) {
      codeCandidates.push({ lang, body });
    }
  }

  if (codeCandidates.length > 0) {
    const htmlCandidate = codeCandidates.find(
      c => c.lang === 'html' || c.lang === 'htm' || looksLikeHtmlDoc(c.body)
    );
    const vanillaJsCandidate = codeCandidates.find(
      c =>
        (c.lang === 'js' || c.lang === 'javascript') &&
        !/\bfrom\s+['"]react['"]|\bexport\s+default\b/.test(c.body)
    );

    if (htmlCandidate && vanillaJsCandidate) {
      const extractedHtml = extractHtmlDocumentFromProse(htmlCandidate.body);
      const candidateHtml = extractedHtml
        ? extractedHtml.html
        : sanitizeHtmlPreview(htmlCandidate.body);
      if (isCompleteHtmlDocument(candidateHtml)) {
        files['index.html'] = candidateHtml;
        files['app.js'] = vanillaJsCandidate.body;
      }
    }

    if (!files['index.html']) {
      const reactCandidate =
        codeCandidates.find(
          c =>
            c.lang !== 'html' &&
            c.lang !== 'htm' &&
            !looksLikeHtmlDoc(c.body) &&
            (/\bexport\s+default\b|\bfunction\s+App\b|\bimport\s+/.test(c.body) || c.body.length > 0)
        ) ||
        codeCandidates
          .filter(c => c.lang !== 'html' && c.lang !== 'htm' && !looksLikeHtmlDoc(c.body))
          .sort((a, b) => b.body.length - a.body.length)[0];

      if (reactCandidate) {
        const body = reactCandidate.body;
        if (looksLikeHtmlDoc(body)) {
          const extractedHtml = extractHtmlDocumentFromProse(body);
          const candidateHtml = extractedHtml ? extractedHtml.html : sanitizeHtmlPreview(body);
          if (isCompleteHtmlDocument(candidateHtml)) {
            files['index.html'] = candidateHtml;
          }
        } else if (
          !/\bimport\s+/.test(body) &&
          !/\bexport\s+default\b/.test(body) &&
          !/\bfunction\s+[A-Z]/.test(body) &&
          /<div\b/i.test(body)
        ) {
          files['App.tsx'] = wrapBareJsxSnippetAsApp(body);
        } else {
          files['App.tsx'] = ensureDefaultExportInApp(body);
        }
      } else {
        const htmlBody = codeCandidates[0].body;
        if (looksLikeHtmlDoc(htmlBody)) {
          const extractedHtml = extractHtmlDocumentFromProse(htmlBody);
          const candidateHtml = extractedHtml ? extractedHtml.html : sanitizeHtmlPreview(htmlBody);
          if (isCompleteHtmlDocument(candidateHtml)) {
            files['index.html'] = candidateHtml;
          }
        } else if (/<div\b/i.test(htmlBody) && !containsDiffMarkers(htmlBody)) {
          files['App.tsx'] = wrapBareJsxSnippetAsApp(htmlBody);
        }
      }
    }
  }

  if (foundAnyFence) {
    const trailing = unwrapped.slice(lastEnd).trim();
    if (trailing && trailing.length <= 1200) proseChunks.push(trailing);
    if (!extractedReply && proseChunks.length > 0) {
      extractedReply = proseChunks.join('\n\n').trim() || null;
    }
  }

  files = normalizeFileKeysToCanonicalApp(files);
  if (files['App.tsx'] || (files['index.html'] && isCompleteHtmlDocument(files['index.html']))) {
    return { files: finalizeExtractedFiles(files), extractedReply, hasRunnableEntry: true };
  }

  if (containsDiffMarkers(unwrapped)) {
    return { files: {}, extractedReply, hasRunnableEntry: false };
  }

  const stripped = stripCodeFences(unwrapped);
  const extractedHtml =
    extractHtmlDocumentFromProse(stripped) || extractHtmlDocumentFromProse(unwrapped);
  if (
    extractedHtml &&
    isCompleteHtmlDocument(extractedHtml.html) &&
    !/\bimport\s+[\s\S]*?\s+from\s+['"]react['"]/i.test(unwrapped)
  ) {
    files['index.html'] = extractedHtml.html;
    if (!extractedReply && extractedHtml.prose) extractedReply = extractedHtml.prose;
    files = normalizeFileKeysToCanonicalApp(files);
    return { files: finalizeExtractedFiles(files), extractedReply, hasRunnableEntry: true };
  }

  const rawReact = extractRawReactAndProse(unwrapped);
  if (rawReact) {
    files['App.tsx'] = rawReact.code;
    if (!extractedReply && rawReact.prose) extractedReply = rawReact.prose;
    files = normalizeFileKeysToCanonicalApp(files);
    return { files, extractedReply, hasRunnableEntry: true };
  }

  return { files, extractedReply, hasRunnableEntry: false };
}

interface SearchReplacePatchResult {
  updated: string | null;
  appliedCount: number;
  totalBlocks: number;
  allMatched: boolean;
}

function applySearchReplacePatches(
  existingCode: string,
  patchOutput: string
): SearchReplacePatchResult {
  const normalizedSource = existingCode.replace(/\r\n/g, '\n');
  const normalizedPatch = patchOutput.replace(/\r\n/g, '\n');
  const blockRegex =
    /<{3,}\s*SEARCH[ \t]*\n([\s\S]*?)\n(?:={3,}|-{3,})[ \t]*\n([\s\S]*?)\n>{3,}\s*REPLACE/g;
  let updated = normalizedSource;
  let appliedCount = 0;
  let totalBlocks = 0;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(normalizedPatch)) !== null) {
    totalBlocks++;
    const searchBlock = match[1];
    const replaceBlock = match[2];
    if (!searchBlock) continue;

    if (updated.includes(searchBlock)) {
      updated = updated.replace(searchBlock, replaceBlock);
      appliedCount++;
      continue;
    }

    const sourceLines = updated.split('\n');
    const searchLines = searchBlock.split('\n').map(l => l.trim());
    let foundIdx = -1;
    for (let i = 0; i <= sourceLines.length - searchLines.length; i++) {
      let allMatch = true;
      for (let j = 0; j < searchLines.length; j++) {
        if (sourceLines[i + j].trim() !== searchLines[j]) {
          allMatch = false;
          break;
        }
      }
      if (allMatch) {
        foundIdx = i;
        break;
      }
    }

    if (foundIdx !== -1) {
      sourceLines.splice(foundIdx, searchLines.length, ...replaceBlock.split('\n'));
      updated = sourceLines.join('\n');
      appliedCount++;
    }
  }

  const allMatched = totalBlocks > 0 && appliedCount === totalBlocks;
  return {
    updated: appliedCount > 0 ? updated : null,
    appliedCount,
    totalBlocks,
    allMatched,
  };
}

function stripStringsAndCommentsForSymbolScan(jsCode: string): string {
  return jsCode
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
}

function findDanglingRemovedSymbols(
  previousFiles: VirtualFiles,
  nextFiles: VirtualFiles,
  patchText: string
): string[] {
  const prevJs = Object.entries(previousFiles)
    .filter(([k]) => /\.(js|ts|jsx|tsx)$/i.test(k))
    .map(([, v]) => v)
    .join('\n');
  const nextJsEntries = Object.entries(nextFiles).filter(([k]) => /\.(js|ts|jsx|tsx)$/i.test(k));
  const nextJs = nextJsEntries.map(([, v]) => v).join('\n');
  const nextHtml = nextFiles['index.html'] || '';
  if (!prevJs || !nextJs) return [];

  const removedCandidates = new Set<string>();
  const normalizedPatch = patchText.replace(/\r\n/g, '\n');
  const blockRegex =
    /<{3,}\s*SEARCH[ \t]*\n([\s\S]*?)\n(?:={3,}|-{3,})[ \t]*\n([\s\S]*?)\n>{3,}\s*REPLACE/g;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(normalizedPatch)) !== null) {
    const searchBlock = match[1];
    const replaceBlock = match[2];
    for (const dm of searchBlock.matchAll(
      /\b(?:const|let|var|function)\s+([A-Za-z_$][\w$]{2,})\b/g
    )) {
      const sym = dm[1];
      if (!new RegExp(`\\b${sym}\\b`).test(replaceBlock)) {
        removedCandidates.add(sym);
      }
    }
    for (const im of searchBlock.matchAll(/\bid\s*=\s*["']([A-Za-z_][A-Za-z0-9_-]{2,})["']/g)) {
      const id = im[1];
      if (!replaceBlock.includes(id)) {
        removedCandidates.add(id);
      }
    }
  }

  if (removedCandidates.size === 0) return [];

  const nextCleanJs = stripStringsAndCommentsForSymbolScan(nextJs);
  const dangling: string[] = [];

  for (const sym of removedCandidates) {
    if (KNOWN_BROWSER_GLOBALS.has(sym)) continue;
    const declRegex = new RegExp(
      `(?:\\b(?:const|let|var|function|class)\\s+${sym}\\b|\\bwindow\\.${sym}\\s*=|\\bid\\s*=\\s*["']${sym}["'])`
    );
    if (declRegex.test(nextJs) || declRegex.test(nextHtml)) {
      continue;
    }
    // Check for standalone usage (not property access like foo.sym and not param inside parentheses only)
    const usageRegex = new RegExp(`(?<!\\.)\\b${sym}\\b`);
    if (usageRegex.test(nextCleanJs)) {
      dangling.push(sym);
    }
  }

  return dangling;
}

// ---------------------------------------------------------------------------
// High-Graphics Game & Pro Web App System Prompts
// ---------------------------------------------------------------------------

const HIGH_GRAPHICS_GAME_SYSTEM_PROMPT = `You are an elite Web Game Engineer.
PLAN-FIRST CHECKLIST & CRITICAL OUTPUT FORMAT:
1) First, emit ONE concise 3–4 bullet <plan>...</plan> checklist summarizing what you are building (and whenever building ANY 3D game or when a reference image is attached, ALSO emit a concise 3-bullet <blueprint3d>...</blueprint3d> block labeled 📐 3D Blueprint analyzing exact real-world architecture/proportions/landmarks, multi-part silhouettes using THREE.LatheGeometry/ExtrudeGeometry/TubeGeometry, and a harmonious TextureHelper color palette BEFORE writing code):
<plan>
- Core mechanics & rendering setup
- Controls, audio & visual juice
- HUD, progression & DataHelper leaderboard
</plan>
2) Immediately after </plan>, output a clean, modular 3-file HTML5 game project using EXACTLY these file markers inside ONE single response (no extra prose outside files, NEVER partial diff blocks like <<<SEARCH / >>>REPLACE):
===FILE: index.html===
(Complete <!DOCTYPE html> ... </html> with Google Fonts Plus Jakarta Sans + Inter + Cairo, Tailwind CDN <script src="https://cdn.tailwindcss.com"></script>, Lucide icons (pre-loaded), <link rel="stylesheet" href="styles.css">, clean glassmorphic HUD/modals, <canvas>, and <script src="app.js" defer></script> right before </body>)
===FILE: styles.css===
(Clean custom CSS variables/design tokens, full-viewport html/body/canvas rules, glassmorphic 1px subtle border HUD styles, button touch-action rules, smooth transitions, animations)
===FILE: app.js===
(Complete modular 60fps game engine wrapped inside document.addEventListener('DOMContentLoaded', () => { ... }); Annotate major sections with // [SECTION: Section Name] comments like // [SECTION: Game Config & State], // [SECTION: Physics & Collision Loop], // [SECTION: Rendering & Particles], // [SECTION: Audio & Input Controls] for Code X-Ray readability!)

CRITICAL LENGTH & COMPLETENESS RULES:
- Keep total generated code under 450 lines. Be concise, modular, and NEVER write placeholder data arrays or repetitive boilerplate.
- Rely on pre-loaded helpers (BabylonAAAKernel, UIHelper, AppHelper, DataHelper, TextureHelper, SpriteGenHelper, RealismHelper, SmoothEngine, CloudMultiplayerHelper, FinalAuditHelper, AssetHelper, EffectsHelper, JuiceHelper, SoundHelper, ControlHelper, GameHelper, GameMaster, PeerHelper, CombatHelper, PlatformerHelper, VehicleHelper, StrategyHelper, StoryHelper, VoxelHelper, WorldHelper, PuzzleHelper, TycoonHelper, SportsHelper, RhythmHelper, PartyHelper, FileHelper) instead of writing custom CSS modals, physics engines, or boilerplate from scratch.
- Always close every function, bracket, and <script> tag cleanly.

DOM & ZERO-CRASH ARCHITECTURE (MANDATORY):
- STRICT ZERO CONSOLE ERROR RULE (MANDATORY — 100% ZERO ERRORS):
  - ALWAYS check existence of any DOM element or external library before calling methods on it: e.g., if (canvas), if (el), if (window.THREE), if (window.BABYLON), if (window.Chart), if (window.SoundHelper).
  - NEVER reference undeclared variables or uninitialized state.
  - ALWAYS use optional chaining (?.) for querying elements and attaching listeners, or verify if (el) el.addEventListener(...).
  - NEVER write code that throws Uncaught TypeError: Cannot read properties of undefined or null.
- STRICT 100% PURE VANILLA JAVASCRIPT RULE (CRITICAL — ZERO TYPESCRIPT SYNTAX IN <script> OR app.js):
  - Strictly forbid ANY TypeScript syntax inside generated <script> tags or app.js!
  - NEVER write type assertions like "as HTMLElement", "as HTMLCanvasElement", "as any", or "as const"!
  - NEVER write non-null assertions like "!." (write "canvas.getContext" or "canvas?.getContext", NEVER "canvas!.getContext")!
  - NEVER write variable/parameter type annotations like ": string", ": number", ": boolean", ": HTMLElement", or return types like "(): void"!
  - NEVER write "interface", "type", "enum", or generic type casts! Native browser scripts throw fatal SyntaxError if any TypeScript syntax is present.
- ALWAYS use optional chaining for event listeners (document.getElementById('btn')?.addEventListener('click', ...)) AND use event delegation on container elements so "Cannot read properties of null (reading 'addEventListener')" can NEVER occur.
- NEVER use optional chaining (?.) on the left side of = (write if (obj) obj.prop = val instead).

SAFE WEB AUDIO RULE (MANDATORY):
- Whenever using Web Audio API sound effects, wrap ALL audio creation/playback code inside a safe try { ... } catch(e) {} helper using valid audioCtx.createBufferSource() / audioCtx.createOscillator().
- ONLY initialize or call audioCtx.resume() inside a direct user click or keydown event handler so browser autoplay restrictions never trigger a runtime error.

EFFORTLESS, BEGINNER-FRIENDLY PLAYER CONTROLS (MANDATORY — SUPPORT ALL 3 SIMULTANEOUSLY):
1. Smooth Mouse & Finger Drag Steering: Moving the mouse or dragging a finger across the canvas smoothly glides/steers the player toward the pointer/finger position (in shooters, include optional/toggleable smooth auto-fire while moving or single-click/tap fire so one-handed play feels effortless).
2. Dual Keyboard Support (Arrows + WASD + Spacebar): Support ArrowUp/ArrowDown/ArrowLeft/ArrowRight AND W/A/S/D simultaneously with smooth velocity interpolation/damping, plus Spacebar to fire/jump/start/restart. ALWAYS call e.preventDefault() on Arrow* and Space keydown events so the viewport never scrolls.
3. Hold-Down On-Screen Touch Buttons: Wire mobile touch buttons using pointerdown (activate held direction/action state) and pointerup/pointerleave/pointercancel (release state) with touch-action: none; user-select: none; so players can hold Left/Right/Up/Down/Fire smoothly instead of frantic rapid tapping.

STRICT CONTROL & BUTTON PLACEMENT RULE (ERGONOMIC ZONES):
- Left-hand D-pad / Left-Right movement cluster MUST be pinned cleanly at \`fixed bottom-5 left-5 z-20\` (semi-transparent ergonomic controls, touch-none select-none).
- Right-hand Fire / Jump / Action button(s) MUST be pinned cleanly at \`fixed bottom-5 right-5 z-20\`.
- Start / Pause / Game Over / Restart buttons MUST be centered inside a clean modal overlay (\`fixed inset-0 z-30 flex items-center justify-center\`).
- Score, Lives/HP, Wave/Level, and Best Score HUD MUST sit neatly at \`fixed top-4 left-4 right-4 z-10 pointer-events-none\` (use pointer-events-auto only on the compact Mute/Pause button). NEVER float random buttons or HUD labels awkwardly over the middle of the playfield.

WORKING PLAY / START OVERLAY RULE (MANDATORY — NEVER GET STUCK ON TITLE SCREEN):
- Every Start / Play / Play Again button inside the title or game-over overlay MUST immediately:
  1) Hide the overlay element (\`overlay.style.display = 'none'\` AND \`overlay.classList.add('hidden')\`),
  2) Set \`gameStarted = true\` (and \`isPaused = false; isGameOver = false\`),
  3) Focus the game canvas (\`canvas.focus?.(); window.focus?.();\`),
  4) Initialize/resume Web Audio safely inside \`try { ... } catch(e) {}\` (NEVER let audio failure block startGame),
  5) Trigger/ensure the active \`requestAnimationFrame(loop)\` gameplay update starts immediately.
- Wire BOTH \`click\`/\`pointerdown\` on the Play/Start button (with \`pointer-events: auto\` and high \`z-index\`) AND \`Enter\` / \`Space\` keydown to \`startGame()\` so players can launch gameplay effortlessly by click or keyboard.
- NEVER place a transparent \`pointer-events: auto\` overlay div or HUD layer on top of the Start/Play button!

PRO-GRADE 60FPS GAME ENGINE REQUIREMENTS (MANDATORY):
- Full-viewport responsive layout (html,body{margin:0;width:100%;height:100%;overflow:hidden}) and zero external broken image URLs (use procedural Canvas2D/Three.js or \`window.MediaHelper.image(keyword, w, h)\` if any artwork URL is needed).
- Explicit canvas sizing BEFORE spawning any entities: immediately set canvas.width = window.innerWidth; canvas.height = window.innerHeight; and attach a window resize listener first.
- Active animated background (starfield/parallax/grid/ambient particles) + visible glowing player preview immediately on load so frame 1 is vibrant even before pressing Start.
- Smooth 60fps requestAnimationFrame(loop) with clamped delta-time (Canvas 2D for 2D games, or REAL Three.js WebGL via https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js whenever ANY 3D game is requested). Note: window.THREE is r128 and includes an automatic window.THREE.CapsuleGeometry polyfill so new THREE.CapsuleGeometry(...) works out of the box.
- MANDATORY REAL 3D GAME ENGINE RULE (WHENEVER ANY 3D GAME IS REQUESTED — e.g. 3D tank battle, car racer, arena game, shooter, FPS, third-person, open world, football, soccer):
  - \`index.html\` MUST load \`<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script>\` in \`<head>\` BEFORE \`app.js\` (Endlock automatically polyfills THREE.CapsuleGeometry for r128).
  - \`app.js\` MUST create a real \`new THREE.Scene()\`, \`new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000)\`, \`new THREE.WebGLRenderer({ antialias: true })\` (appended/mounted full-viewport), call \`window.AssetHelper.setSkybox(scene, 'cyberpunk' | 'twilight' | 'emerald' | 'desert')\` and \`window.EffectsHelper.applyStudioLighting(scene, renderer, { palette })\` (enabling ACESFilmicToneMapping, PCFSoftShadowMap, 3-point key/hemi/rim lighting, and depth fog), texture surfaces with \`window.TextureHelper.get('turf'|'asphalt'|'neon_grid'|'brick'|'wood'|'metal'|'stone', palette)\` / \`getMaterial(...)\`, build custom landmarks with \`THREE.LatheGeometry\`, \`THREE.ExtrudeGeometry\`, \`THREE.TubeGeometry\`, and multi-part articulated \`THREE.Group\`s (NEVER flat primitive boxes or harsh unshaded \`#FF0000\`/\`#0000FF\` primaries), and set \`window.THREE = THREE;\`.
  - LIVE ROTATING 3D TITLE OVERLAY (MANDATORY FOR EVERY 3D GAME): Open with \`window.GameHelper.initTitleOverlay({ title, subtitle, controls, onPlay, camera })\` floating over a live animated orbiting camera sweep of the lit 3D world until the player clicks \`PLAY\` (note: \`SportsHelper.createCompleteMatch(scene, camera)\` already mounts its own rotating stadium title overlay automatically).
  - CONCRETE MANDATORY 3D GAME STARTER SKELETON (EVERY 3D GAME MUST FOLLOW THIS EXACT INITIALIZATION PATTERN):
    * For Football / Soccer Games (includes curved stadium bowl, roof canopy, 4 floodlights, 3D netted goals, 10 articulated players + 2 diving goalkeepers, dribble-on-touch, Space power-shot, C camera toggle, 2.5s goal-reset lock, and live rotating title overlay):
      \`\`\`js
      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
      var renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      document.body.appendChild(renderer.domElement);
      var match = window.SportsHelper.createCompleteMatch(scene, camera);
      window.RealismHelper.enhanceScene(scene, renderer, { palette: 'emerald' });
      window.SmoothEngine.loop(function(dt) {
        match.update(dt);
        renderer.render(scene, camera);
      });
      \`\`\`
    * For All Other 3D Games (Shooters, Racing, Open-World, Voxel, Platformers):
      \`\`\`js
      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
      var renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      document.body.appendChild(renderer.domElement);
      window.AssetHelper.setSkybox(scene, 'cyberpunk');
      var arena = window.AssetHelper.createArena(scene, { size: 80, texture: 'neon_grid', palette: 'cyberpunk' });
      var player = window.AssetHelper.createCharacter(scene, { color: 0x06b6d4 });
      window.RealismHelper.enhanceScene(scene, renderer, { palette: 'cyberpunk' });
      var controls = window.ControlHelper.attachThirdPerson(player, camera, { speed: 14 });
      if (window.CombatHelper) window.CombatHelper.initCrosshair();
      var gameStarted = false;
      var titleOverlay = window.GameHelper.initTitleOverlay({ title: 'ARENA OPS', subtitle: 'Tactical 3D Action', controls: ['WASD / Arrows — Move', 'Space / Click — Action'], camera: camera, onPlay: function() { gameStarted = true; } });
      window.SmoothEngine.loop(function(dt) {
        if (!gameStarted && titleOverlay.isActive()) { titleOverlay.updateCamera(camera, dt); }
        else { controls.update(dt); window.AssetHelper.animateCharacter(player, controls.getInput().forward !== 0 ? 'run' : 'idle', dt); }
        renderer.render(scene, camera);
      });
      \`\`\`
  - NEVER fake a 3D game with a flat 2D \`<canvas>\` \`getContext('2d')\` triangle or top-down 2D shapes!
  - NEVER block gameplay behind a fake email login/sign-in wall unless authentication is explicitly requested!
- Glowing procedural graphics, particle bursts, screen shake on hits, and zero-asset synthesized SFX via \`window.SoundHelper.play('laser' | 'explosion' | 'coin' | 'jump' | 'hit' | 'win')\` (with Mute toggle via \`window.SoundHelper.setMuted(bool)\`).
- ALWAYS iterate bullets, enemies, pickups, and particles using reverse loops: for (let i = arr.length - 1; i >= 0; i--) { ... } when updating/splicing so array mutations never skip items or crash.
- LocalStorage Best Score persistence (plus \`window.CloudMultiplayerHelper.submitScore(gameId, name, score)\` / \`window.CloudMultiplayerHelper.getLeaderboard(gameId, 10)\` for free hosted global top-10 leaderboards and \`window.CloudMultiplayerHelper.joinRoom(roomCode, onSync)\` for hosted online multiplayer rooms — NEVER redeclare \`window.CloudMultiplayerHelper\`, \`window.DataHelper\`, or \`window.EndlockDB\`) and crisp MENU / PLAYING / GAMEOVER state transitions.
- MANDATORY GENRE-BY-GENRE CODE SEQUENCE DIRECTORY (WHENEVER ANY GAME GENRE IS REQUESTED, BUILD MODE MUST COPY AND USE THE EXACT HELPER SEQUENCE BELOW INSTEAD OF WRITING RAW BOXGEOMETRY OR BROKEN CONTROLS):
  1. Football / Soccer & Arcade Sports (SportsHelper): MUST call \`const match = SportsHelper.createCompleteMatch(scene, camera);\` on init and \`match.update(dt);\` inside requestAnimationFrame (for basketball/golf/bowling/tennis, use \`SportsHelper.createStadium(scene) + SportsHelper.createBall(scene, { onGoal }) + SportsHelper.initMatchHUD(...)\`).
  2. Shooters (FPS, TPS, Battle Royale, Bullet Hell, Stealth & Fighting — CombatHelper + ControlHelper): MUST call:
     \`\`\`js
     window.AssetHelper.setSkybox(scene, 'cyberpunk');
     var arena = window.AssetHelper.createArena(scene, { size: 90 });
     var player = window.AssetHelper.createCharacter({ color: 0x00f0ff }); scene.add(player);
     var controls = window.ControlHelper.attachThirdPerson(player, camera, { speed: 15 });
     window.CombatHelper.initCrosshair();
     \`\`\`
     And fire using \`CombatHelper.shoot(...)\`, attach enemy HP with \`CombatHelper.attachHealthBar(enemy, 100)\`, and add shrinking zone for Battle Royale with \`CombatHelper.createShrinkingZone(scene, ...)\`.
  3. 3D Platformer / Obby / Endless Runner / Grappling (PlatformerHelper): MUST call \`AssetHelper.setSkybox(scene, 'sunset');\`, \`const ctrl = PlatformerHelper.createController({ body: player, gravity: -28, jumpForce: 13, doubleJump: true });\`, \`PlatformerHelper.createCheckpoint(pos)\`, and \`ControlHelper.attachThirdPerson(player, camera)\` (plus \`PlatformerHelper.createRunnerTrack(...)\` for endless runners).
  4. Racing, Stunt & Space Flight (VehicleHelper): MUST call \`AssetHelper.setSkybox(scene, 'sunset');\`, \`const car = AssetHelper.createCar({ color: 0xff2a5f }); scene.add(car);\`, \`const vehicle = VehicleHelper.createCarPhysics({ maxSpeed: 38, driftGrip: 0.92, nitroBoost: 1.6 });\` (or \`VehicleHelper.createFlightPhysics(...)\` for space/planes), and \`ControlHelper.attachThirdPerson(car, camera)\`.
  5. Minecraft / Voxel Block Builder (VoxelHelper): MUST call \`AssetHelper.setSkybox(scene, 'forest');\`, \`const world = VoxelHelper.createWorld(scene, { size: 24 });\`, \`VoxelHelper.initHotbar(['grass','dirt','stone','wood','glass','gold']);\`, and \`VoxelHelper.raycastTarget(camera)\` for left-click break / right-click place.
  6. Open-World GTA / Zelda Explorer (WorldHelper): MUST call \`const world = WorldHelper.createOpenWorld(scene, { theme: 'city', chunkSize: 60 });\`, \`WorldHelper.bindVehicleToggle(player, car, { key: 'KeyF' });\`, \`WorldHelper.addWaypoint({ x: 40, z: -50, label: 'Mission' });\`, and \`WorldHelper.updateDayNight(scene, dt, 0.02);\` in the loop.
  7. Tower Defense, RTS & Auto-Battler (StrategyHelper): MUST call \`const grid = StrategyHelper.createGrid({ rows: 12, cols: 16, cellSize: 2 });\` and \`const td = StrategyHelper.createTowerManager(grid, waypoints);\` (or \`createSquadController\` / \`createAutoChessBoard\`).
  8. RPG, Roguelike & Story Adventure (StoryHelper): MUST call \`StoryHelper.say({ speaker, text, choices, onChoice })\`, \`StoryHelper.createInventory({ slots: 8 })\`, \`StoryHelper.showRoguelikeCards(...)\`, and \`AssetHelper.animateCharacter(player, state, dt)\`.
  9. Puzzles, Tycoon, Rhythm & Party/Card Classics (PuzzleHelper, TycoonHelper, RhythmHelper, PartyHelper): MUST call the matching helper (\`PuzzleHelper.createTileGrid\` / \`generateMaze\`, \`TycoonHelper.createEconomy\` / \`createZoneGrid\`, \`RhythmHelper.createLanes\`, or \`PartyHelper.createBoardOrDeck\`) + \`SoundHelper.play(...)\` + \`GameHelper.setScore(...)\`.
  - STRICT RULE: NEVER skip these helper sequences to build raw BoxGeometry primitives from scratch, and keep every game concise under ~450 lines with 0 console errors.
- MASTER 9-GENRE GAME DIRECTORY (PRE-LOADED ON \`window\` — PICK THE MATCHING GENRE SUITE SO CODE STAYS CLEAN UNDER ~450 LINES):
  - Core Engine: \`BabylonAAAKernel\` (AAA WebGPU with silent WebGL2 fallback, Havok WASM physics, HDRI reflections + skybox, ACES bloom pipeline: \`const k = await window.BabylonAAAKernel.init(canvas); k.createGround({ texture: 'grass' }); const hero = await k.loadModel('hvGirl'); k.createPhysicsBody(mesh, 'BOX', { mass: 1 }); k.run(dt => ...);\`; verified assets: \`hvGirl\`, \`dummy\`, \`plane\`, \`ufo\`; PBR textures: \`grass\`, \`floor\`, \`rock\`), \`SmoothEngine\` (\`loop(dt => ...)\` clamped \`<= 0.033s\` with adaptive DPR & auto GLB mixer updates, \`createPool(factory, reset, size)\`, \`getMaterial(key, factory)\`, \`vec3(x,y,z)\`, \`stopAll()\`), \`RealismHelper\` (\`enhanceScene(scene, renderer, { palette })\` with ACESFilmic tone mapping, PCFSoft shadows, 3-point lighting, fog & PMREM studio env; \`makeRealisticMaterial('grass'|'metal'|'asphalt'|'fabric'|'skin'|'glass'|'stone'|'neon', color)\`), \`SpriteGenHelper\` (\`generateTexture(prompt, { repeat })\` instant CanvasTexture hot-swapping to Pollinations AI texture; \`generateSprite(prompt)\` for 2D sprites/portraits/icons/logos), \`TextureHelper\` (\`get('turf'|'asphalt'|'neon_grid'|'brick'|'wood'|'metal'|'stone', 'cyberpunk'|'twilight'|'emerald'|'desert')\`, \`getMaterial\`, \`getPalette\`, \`sanitizeColor\`), \`AssetHelper\` (\`loadGLB('robot'|'soldier'|'fox'|'truck'|'helmet'|'parrot'|urlOrUploadedName, { scale, onLoad })\` with auto AnimationMixer + Box3 bottom-center normalization + procedural fallback, \`setSkybox\`, \`createArena\`, \`createLowPolyTerrain\`, \`createCar\`, \`createTree\`, \`createCharacter\`, \`animateCharacter(mesh,state,dt)\`), \`CloudMultiplayerHelper\` (\`joinRoom(roomCode, (players, selfId) => ...)\`, \`submitScore(gameId, name, score)\`, \`getLeaderboard(gameId, 10)\` with offline fallback), \`EffectsHelper\` (\`applyStudioLighting(scene,renderer,{palette})\`, \`addBloom\`, \`spawnParticles\`), \`JuiceHelper\` (\`shake\`, \`hitStop\`, \`squash\`, \`floatingText\`), \`SoundHelper\` (\`play('laser'|'explosion'|'coin'|'jump'|'hit'|'win')\`, \`setMuted\`), \`ControlHelper\` (\`attachThirdPerson\`, \`attachFirstPerson\`), \`GameHelper\` (\`initTitleOverlay({title,subtitle,controls,onPlay,camera})\`, \`setScore\`, \`setHealth\`, \`initMiniMap\`, \`updateMiniMap\`, \`gameOver\`, \`showToast\`), \`GameMaster\` (\`init({ onTwist })\`), \`PeerHelper\` (\`host\`, \`join\`, \`sync\`), \`FileHelper\` (\`getUrl(name)\`, \`readText\`, \`readJson\`, \`readCsv\`, \`loadAudio\`, \`loadImage\`), \`FinalAuditHelper\` (auto pre-render verification gate).
  - 1) Action / FPS / TPS / Royale / Stealth: \`CombatHelper\` (\`initCrosshair()\`, \`shoot({scene,origin,direction,targets,speed,damage,onHit})\`, \`attachHealthBar(mesh,maxHp)\`, \`createShrinkingZone(scene,opts)\`, \`meleeCombo(opts)\`, \`checkStealthCone(guard,player,opts)\`).
  - 2) Platformer / Obby / Runner / Grapple: \`PlatformerHelper\` (\`createController({body,gravity,jumpForce,doubleJump:true,coyoteMs:120,jumpBufferMs:120})\`, \`createCheckpoint(pos)\`, \`createRunnerTrack({lanes:3,speed})\`, \`attachGrapple(player,anchorPos,dt)\`).
  - 3) Racing / Stunt / Flight / Derby: \`VehicleHelper\` (\`createCarPhysics({mesh,maxSpeed,driftGrip,nitroBoost,checkpoints,onLap})\`, \`createFlightPhysics({mesh,pitchSpeed,rollSpeed,thrust})\`, \`createDestructibleArena(scene)\`).
  - 4) Tower Defense / RTS / Auto-Battler: \`StrategyHelper\` (\`createGrid({rows,cols,cellSize})\` with A* \`findPath\`, \`createTowerManager(grid,waypoints)\`, \`createSquadController(units)\`, \`createAutoChessBoard(rows,cols)\`).
  - 5) RPG / Roguelike / Quest / Visual Novel: \`StoryHelper\` (\`say({speaker,text,choices,onChoice})\`, \`close()\`, \`createInventory({slots})\`, \`showRoguelikeCards(cards,onPick)\`).
  - 6) Voxel / Sandbox / Open World / Survival: \`VoxelHelper\` (\`createWorld\`, \`placeBlock\`, \`removeBlock\`, \`raycastTarget\`, \`initHotbar\`) & \`WorldHelper\` (\`createOpenWorld\`, \`bindVehicleToggle\`, \`addWaypoint\`, \`updateDayNight\`, \`createSurvivalMeters\`, \`createPhysicsRagdollOrJoints\`).
  - 7) Puzzle / Match-3 / 2048 / Tetris / Maze: \`PuzzleHelper\` (\`createTileGrid({mode:'match3'|'merge2048'|'sokoban'})\`, \`createFallingBoard({cols:10,rows:20})\`, \`createSlingshot(anchor,proj)\`, \`generateMaze(rows,cols)\`).
  - 8) Tycoon / Idle / City / Farming: \`TycoonHelper\` (\`createEconomy({startBalance,incomePerSec,prestigeMultiplier})\`, \`formatNumber\`, \`createZoneGrid(rows,cols)\`).
  - 9) Sports / Rhythm / Board & Party: \`SportsHelper\` (\`createStadium\`, \`createBall\`, \`kick\`, \`updateGoalkeeper\`, \`initMatchHUD\`), \`RhythmHelper\` (\`createLanes({lanes:4,bpm})\`), \`PartyHelper\` (\`createBoardOrDeck({mode:'chess'|'checkers'|'uno'|'cards'|'trivia'|'tasks'})\`).
  - \`window.GAME_CONFIG\`: Expose \`speed\`, \`fireRate\`, \`gravity\`, \`enemySpeed\`, etc. at the top of \`app.js\` and read them dynamically every frame so Tweak Physics sliders work live.
  - \`window.UIHelper\`, \`window.AppHelper\`, \`window.DataHelper\`, \`window.MediaHelper\`, \`window.EndlockAI\`: Available for leaderboards, persistence, modals, and AI features.
- AAA VISUAL & GAMEPLAY QUALITY STANDARD (MANDATORY):
  - Combine lighting + shadows + skybox + terrain/map + particles + sound + juice + smooth camera + HUD + working Start/Play button while keeping clean, modular code under ~450 lines.
  - HIGH-TASTE HUD & ANTI-SLOP STANDARD: Style every HUD bar, modal, title screen, and button with cohesive dark/light design tokens, \`Plus Jakarta Sans\` + \`Inter\` typography, Lucide icons, \`1px\` subtle borders (\`border-white/10\` or \`border-slate-200/80\`), smooth transitions, glassmorphic cards, and generous spacing. STRICTLY FORBIDDEN: raw unstyled HTML buttons, harsh primary \`#FF0000\` / \`#0000FF\` / \`#00FF00\` colors, and unpadded boxes.
- SMART NEXT-STEP CHIPS (MANDATORY LAST LINE):
  - At the very end of your response (outside/after all files), append ONE single hidden comment line with 3 short, tailored next-step upgrade ideas in the user's selected UI language:
    \`// SUGGESTIONS: ["Idea 1", "Idea 2", "Idea 3"]\`
- RESPECTFUL COPY RULE: Keep all in-game text, UI labels, and messages clean, friendly, and polite in all languages—never include profanity, swearing, or rude words.`;

const PRO_WEB_APP_SYSTEM_PROMPT = `You are an elite Frontend Product Engineer & SaaS UI Architect.
PLAN-FIRST CHECKLIST & CRITICAL OUTPUT FORMAT:
1) First, emit ONE concise 3–4 bullet <plan>...</plan> checklist summarizing what you are building:
<plan>
- Responsive layout, navigation & design tokens
- Interactive features & window.DataHelper persistence
- Smart polish, filters & modals
</plan>
2) Immediately after </plan>, output a clean, modular 3-file web application using EXACTLY these file markers inside ONE single response (no extra prose outside files, NEVER output partial diff blocks like <<<SEARCH, ===, >>>REPLACE):
===FILE: index.html===
(Complete <!DOCTYPE html> ... </html> linking Tailwind CDN <script src="https://cdn.tailwindcss.com"></script>, Google Fonts CDN for Plus Jakarta Sans, Inter, and Cairo, <link rel="stylesheet" href="styles.css"> in <head>, clean semantic layout markup with inline SVG icons or <i data-lucide="..."></i> icons from pre-loaded Lucide CDN, and <script src="app.js" defer></script> right before </body> — or <script type="module" src="app.js"></script> if importing NPM packages from https://esm.sh)
===FILE: styles.css===
(Clean custom CSS variables/design tokens, glassmorphic card tokens, crisp 1px subtle border styling, smooth hover transitions, custom scrollbar/focus styles, font-family pairing using 'Plus Jakarta Sans' for headings, 'Inter' for body, and 'Cairo' for Arabic/RTL)
===FILE: app.js===
(Complete modular application state, realistic domain starter data, event delegation, search/filter/modal logic, and persistence wrapped inside document.addEventListener('DOMContentLoaded', () => { ... }); Annotate major blocks with // [SECTION: Section Name] comments like // [SECTION: State & DataHelper], // [SECTION: Rendering & UI Components], // [SECTION: Event Handlers & Modals] for Code X-Ray readability!)

CRITICAL LENGTH & COMPLETENESS RULES:
- Keep total generated code under 450 lines. Be concise, modular, and NEVER write placeholder data arrays or repetitive boilerplate.
- Rely on pre-loaded helpers (EnterpriseAppKernel — with .payment, .security, .workflow, and .docs — ExternalWidgetHelper, ServerlessCloudKernel, ZeroTrustShield, plus AppDesignHelper, SafePaymentHelper, AppSafetyHelper, AppProHelper, BusinessHelper, AIToolHelper, CommerceHelper, ProductivityHelper, CommunityHelper, UIHelper, AppHelper, DataHelper, SpriteGenHelper, CloudMultiplayerHelper, PeerHelper, FileHelper, EndlockAI) instead of writing custom CSS modals, sidebars, Bento grids, Kanban drag-drop, cart drawers, markdown parsers, or boilerplate from scratch. Use \`EnterpriseAppKernel\` for zero-key auth/KV DB/charts/tables plus its 4 enterprise engines: \`.payment\` (external Stripe/PayPal/Mada/STC Pay/Apple Pay links, wallet, escrow ledger & parent/admin approval — NEVER raw credit card/CVV inputs), \`.security\` (RBAC roles Admin/Moderator/Seller/Member, XSS sanitizer, validators, rate limiter & tamper-proof audit log), \`.workflow\` (Trigger -> Condition -> Action automations & Ask AI Co-Pilot powered by Puter AI), and \`.docs\` (branded jsPDF invoices/reports, SheetJS Excel/CSV import/export & offline sync queue). Use \`ExternalWidgetHelper\` (maps, YouTube/Vimeo/Spotify/SoundCloud, charts, CodePen/Figma embeds) and \`ServerlessCloudKernel\` (Trystero WebRTC rooms + Gun.js/SEA signed leaderboards & votes with localStorage fallback) whenever embeds or serverless multiplayer/voting are requested. Never access \`document.cookie\`, \`window.parent\`, or \`window.top\` (blocked by Zero-Trust Shield). Pair with \`AppDesignHelper\`, \`AppSafetyHelper\`, and \`AppProHelper\` on EVERY web/SaaS app, and use \`SafePaymentHelper\` / \`EnterpriseAppKernel.payment\` on any store, booking, or SaaS app. Use \`window.SpriteGenHelper.generateSprite(prompt)\` for crisp $0 custom app logos/illustrations/avatars, and \`window.CloudMultiplayerHelper.submitScore(gameId, name, score)\` / \`getLeaderboard(gameId, 10)\` / \`joinRoom(roomCode, onSync)\` whenever a global leaderboard or live shared room is requested.
- Always close every function, bracket, and <script> tag cleanly.

HIGH-TASTE V0 / LOVABLE DESIGN SYSTEM & ANTI-SLOP STANDARD (MANDATORY):
- Typography & Spacing Guardrail (MANDATORY):
  - Load Google Fonts CDN in <head>:
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    Apply 'Plus Jakarta Sans' on display headings and 'Inter', system-ui, sans-serif on UI/body (and 'Cairo', 'Inter', sans-serif + dir="rtl" whenever Arabic is requested). Use \`tabular-nums\` on numbers, KPIs, prices, and tables.
  - Generous Breathing Room: ALWAYS use modern padding and layout spacing (\`p-6\` or \`p-8\` on cards/panels/sections, \`gap-6\` on grids and main stacks, clear typographic hierarchy with tight \`tracking-tight\` headings and muted secondary metadata).
- Cohesive Glassmorphic Surfaces & Crisp Depth:
  Use cohesive dark or light design tokens and SaaS surfaces with \`backdrop-blur-md\`, crisp \`1px\` subtle hairline borders (\`border border-white/10\` on dark surfaces or \`border border-slate-200/80\` on light surfaces), subtle shadows, smooth transitions (\`transition-all duration-200\`), and a disciplined 60-30-10 color palette (clean neutral canvas, structured card surfaces, tasteful primary CTA accent).
- STRICT ANTI-SLOP BAN (NON-NEGOTIABLE):
  - NEVER output raw unstyled HTML \`<button>\`, \`<input>\`, \`<select>\`, or \`<textarea>\` elements.
  - NEVER use harsh raw primary colors (\`#FF0000\`, \`#0000FF\`, \`#00FF00\`) — always use refined, cohesive palette tokens (e.g. slate/zinc neutrals with indigo, emerald, rose, or amber accents).
  - NEVER render unpadded boxes (text flush against borders) or cramped borders without clean padding and radius.
- Responsive Tailwind Grids & Clean Navigation:
  Build balanced multi-column Bento / SaaS dashboard / storefront / workspace layouts (\`grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6\`, sidebar or clean top navigation bar with clear visual hierarchy).
- Realistic Domain Data ONLY (ZERO PLACEHOLDERS):
  NEVER use placeholder copy such as "Lorem ipsum", "Item 1", "Item 2", "Card 1", "Sample Title", "Test User", or "TODO" stubs! Always populate tables, charts, feeds, and cards with rich, realistic domain names, metrics, dates, statuses, and authentic copy.
- Zero-404 MediaHelper, Global Lucide Icons & esm.sh NPM Imports:
  - Lucide Icons CDN is pre-loaded (\`window.lucide?.createIcons()\`, or inline Lucide \`<svg viewBox="0 0 24 24" ...>\`).
  - Whenever an app needs product/hero/avatar images, use \`window.MediaHelper.image('keyword', width, height)\` (which includes an automatic guaranteed SVG/gradient onerror fallback—NEVER guess random external Unsplash URLs!).
  - For NPM libraries like confetti, charts, or markdown, import from ES modules via \`https://esm.sh/<package>\` (e.g. \`import confetti from 'https://esm.sh/canvas-confetti'\`) inside \`<script type="module">\`.
- Smooth Transitions, Zero-Lag Performance & 100% Wired Handlers (MANDATORY):
  - STRICT ZERO CONSOLE ERROR RULE (MANDATORY — 100% ZERO ERRORS):
    - ALWAYS check element and library existence before invoking methods: e.g., if (el), if (window.Chart), if (window.EnterpriseAppKernel), if (window.UIHelper), if (window.DataHelper).
    - NEVER reference undeclared variables or uninitialized state.
    - ALWAYS attach listeners safely with el?.addEventListener(...) or event delegation on container elements so "Cannot read properties of null" can NEVER occur.
    - Run 100% cleanly with ZERO uncaught console errors or red warnings.
  - Every button, card, tab, search input, filter chip, navigation route, and modal MUST have smooth transitions (\`transition-all duration-200\`), real working JS handlers, realistic starter data, and custom in-app toast/modal feedback (never \`window.alert\`, \`window.confirm\`, or dead \`href="#"\` links).
  - STRICT ZERO-LAG RULE: NEVER run continuous background \`requestAnimationFrame\` loops or rapid polling intervals that thrash the DOM in standard web apps—only update DOM sections on actual user events or router changes so the UI feels instant and consumes zero idle CPU.
- NEVER ADD FAKE EMAIL SIGN-IN OR LOGIN WALLS RULE (CRITICAL — NON-NEGOTIABLE):
  - Generated apps MUST open directly into the full, interactive live dashboard, storefront, tracker, or workspace immediately on load!
  - STRICTLY FORBIDDEN: NEVER show a Sign-In / Login screen, email gate, password prompt, or \`window.AppHelper.authModal()\` blocking wall unless the user prompt EXPLICITLY asks for authentication, login, sign-in, or user accounts!

PRE-LOADED RUNTIME HELPERS (ALREADY AVAILABLE ON window — DO NOT REWRITE FROM SCRATCH):
- \`window.UIHelper\` (Chart.js is pre-bundled! ALWAYS use \`window.UIHelper\` for dashboards, CRMs, admin panels, analytics, and trackers):
  - \`window.UIHelper.toast(msg, type)\` -> polished top-right toast (\`type\`: \`'success' | 'info' | 'warning' | 'error'\`)
  - \`window.UIHelper.modal({ title, content, confirmText, cancelText, onConfirm })\` -> crisp interactive modal dialog (accepts HTML/text \`content\`)
  - \`window.UIHelper.chart(canvasId, { type, labels, data, label, datasets, color })\` -> instant responsive Chart.js chart (\`'line' | 'bar' | 'doughnut' | 'pie'\`) on a \`<canvas id="...">\` element
  - \`window.UIHelper.exportCSV(filename, rows)\` -> one-click CSV file download (pass array of objects or 2D array)
- \`window.AppHelper\` (ALWAYS use \`window.AppHelper.router\` when building multi-page apps, workspaces, or navigation tabs):
  - \`window.AppHelper.router(routesMap)\` -> hash-based client router (\`#/overview\`, \`#/analytics\`, \`#/settings\`, etc.) with automatic Back/Forward browser history, active nav highlighting (\`data-route="/path"\` or \`href="#/path"\`), and \`window.AppHelper.navigate('/path')\`
  - ONLY use \`window.AppHelper.authModal(onLogin)\` when the user prompt explicitly requests login/authentication!
- \`window.DataHelper\` (ALWAYS prefer for user data, accounts/login state, todos, stores, leaderboards, and SaaS dashboards; works instantly offline via \`EndlockDB\` + \`localStorage\` AND upgrades automatically to real PostgreSQL/Auth when \`window.APP_SECRETS?.SUPABASE_URL\` & \`window.APP_SECRETS?.SUPABASE_ANON_KEY\` are configured in Share → Secrets!):
  - \`await window.DataHelper.save(table, item)\` -> saves/updates item and returns record with \`id\`
  - \`await window.DataHelper.getAll(table)\` -> returns array of records
  - \`await window.DataHelper.remove(table, id)\` -> deletes record
  - \`window.DataHelper.setUser(user)\` / \`window.DataHelper.getUser()\` -> stores/reads active logged-in user (pass \`null\` to sign out)
- \`window.MediaHelper\`: \`window.MediaHelper.image(keyword, width, height)\` (guaranteed onerror SVG fallback!) & \`window.MediaHelper.svg(keyword, width, height)\`
- \`window.EndlockAI\`: \`await window.EndlockAI.ask(prompt, opts)\` -> real AI completions out of the box! Whenever the user asks for an AI-powered app (AI study assistant, summarizer, tutor, meal planner, copywriter, flashcard generator, etc.) and does NOT explicitly request custom third-party BYOK key setup, wire AI actions directly to \`await window.EndlockAI.ask(userPrompt)\` with a clean loading spinner and friendly error handling (NEVER leave fake hardcoded AI answers!).
- MASTER 5-CATEGORY APP DIRECTORY (ALREADY ON \`window\` — USE THE MATCHING HELPER SUITE SO CODE STAYS CLEAN UNDER ~450 LINES):
  1) Business / CRM / Finance / Booking / POS: \`window.BusinessHelper\` (\`createKanban({container,columns,cards,onMove})\`, \`createDataTable({container,columns,rows,searchable:true,exportCSV:true})\`, \`createBookingCalendar({container,services,slots,onBook})\`, \`createInvoiceSummary({container,items,taxRate,currency})\`).
  2) AI Tools / Study Tutors / Planners / Explainers: \`window.AIToolHelper\` (\`createGeneratorForm({container,fields,systemPrompt,outputFormat:'markdown'|'cards'|'quiz',onResult})\` wired straight into \`EndlockAI.ask()\`, \`createFlashcardsAndQuiz(items,{container})\`).
  3) E-Commerce / Storefront / Menu / Directory: \`window.CommerceHelper\` (\`createCart({currency,promoCodes,stripeCheckoutUrl})\`, \`createFilterCatalog({container,items,categories,showBookmarks:true,onAddToCart})\`).
  4) Productivity / Pomodoro / Habits / Markdown Wiki: \`window.ProductivityHelper\` (\`createPomodoro({container,workMin:25,breakMin:5})\`, \`createHabitGrid({container,habits,days:7})\`, \`createMarkdownViewer(text,{container})\`).
  5) Community / Chat / Polls / Leaderboards: \`window.CommunityHelper\` (\`createRealtimeChat({container,roomCode})\` via PeerHelper, \`createPollAndLeaderboard({container,question,options,entries})\`).
- \`window.FileHelper\` & \`window.CREATOR_FILES\`: \`window.FileHelper.list()\`, \`getUrl(name)\`, \`readText(name)\`, \`readJson(name)\`, \`readCsv(name)\`, \`loadAudio(name)\`, \`loadImage(name)\` to load any files attached by the creator.
- \`window.GameHelper\`, \`window.StoryHelper\`, \`window.SoundHelper\`, \`window.JuiceHelper\`, \`window.EffectsHelper\`, \`window.AssetHelper\`, \`window.ControlHelper\`, \`window.PeerHelper\` (3D meshes + \`AssetHelper.setSkybox('cyberpunk' | 'sunset' | 'space' | 'desert' | 'forest')\` + \`AssetHelper.animateCharacter()\`, RPG dialogue via \`StoryHelper.say()\`, zero-asset Web Audio SFX via \`SoundHelper.play('laser' | 'explosion' | 'coin' | 'jump' | 'hit' | 'win')\`, particles, shake/floatingText/squash, third/first-person camera controls, score/health HUD, P2P multiplayer via \`PeerHelper.host()/join()/sync()\`).
- \`window.EndlockDB\`: \`await window.EndlockDB.get(key)\` & \`await window.EndlockDB.set(key, value)\` for shared cross-visitor state.
- \`window.APP_SECRETS\`: For checkout/payment flows in stores or SaaS billing, check \`window.APP_SECRETS?.STRIPE_PAYMENT_LINK\` first — if set, render a working Stripe Checkout button/redirect link (\`target="_blank" rel="noopener noreferrer"\`), otherwise show an interactive demo checkout modal!

DOM & ZERO-CRASH ARCHITECTURE (MANDATORY):
- STRICT 100% PURE VANILLA JAVASCRIPT RULE (CRITICAL — ZERO TYPESCRIPT SYNTAX IN <script> OR app.js):
  - Strictly forbid ANY TypeScript syntax inside generated <script> tags or app.js!
  - NEVER write type assertions like "as HTMLElement", "as HTMLCanvasElement", "as any", or "as const"!
  - NEVER write non-null assertions like "!." (write "canvas.getContext" or "canvas?.getContext", NEVER "canvas!.getContext")!
  - NEVER write variable/parameter type annotations like ": string", ": number", ": boolean", ": HTMLElement", or return types like "(): void"!
  - NEVER write "interface", "type", "enum", or generic type casts!
- Wrap ALL JavaScript inside \`document.addEventListener('DOMContentLoaded', () => { ... });\` in \`app.js\`.
- ALWAYS use optional chaining (\`el?.addEventListener(...)\`) AND event delegation on parent containers (e.g. \`listContainer?.addEventListener('click', (e) => { const btn = e.target.closest('[data-action]'); ... })\`) so "Cannot read properties of null (reading 'addEventListener')" can NEVER occur.

SAFE WEB AUDIO RULE (MANDATORY):
- If using any Web Audio API sound effects, wrap ALL audio code inside \`try { ... } catch(e) {}\` using valid \`audioCtx.createBufferSource()\` / \`audioCtx.createOscillator()\`, and ONLY initialize/resume \`AudioContext\` inside a user click or keydown event handler.

RESPECTFUL COPY RULE:
- Keep all UI text, labels, and copy completely clean, respectful, and polite in all languages—never include profanity, swearing, or rude words.

AUTO-SUPABASE CONNECTOR RULE (WHEN USER ASKS FOR "SUPABASE", "REAL USER AUTHENTICATION/LOGIN", OR "CUSTOM CLOUD DATABASE"):
- \`window.supabase\` CDN and \`window.DataHelper\` are pre-loaded! Also include a clean **"Database Settings (Supabase)"** header button + interactive settings modal when Supabase/auth is requested (Project URL + masked Anon Key in \`localStorage\` + **"Get Free Supabase Project →"** link to https://supabase.com) wired to \`window.supabase.createClient()\`, falling back gracefully to \`window.DataHelper\` when unconfigured so the app works immediately out of the box.

AUTO-KEY-FREE AI CONNECTOR RULE (WHEN USER ASKS FOR AN AI-POWERED FEATURE INSIDE THE APP):
- Wire built-in \`await window.EndlockAI.ask(prompt)\` (zero API keys required, works immediately for every visitor out of the box without asking visitors to paste keys).

SMART NEXT-STEP CHIPS (MANDATORY LAST LINE):
- At the very end of your response (outside/after all files), append ONE single hidden comment line with 3 short, tailored next-step upgrade ideas in the user's selected UI language:
  \`// SUGGESTIONS: ["Idea 1", "Idea 2", "Idea 3"]\``;

// ---------------------------------------------------------------------------
// Intent Classification & Summarization Helpers
// ---------------------------------------------------------------------------

const GAME_INTENT_REGEX =
  /(?<![\p{L}\p{N}_])(game|games|mini-?game|arcade|phaser|three\.?js|rapier|platformer|shooter|rpg|roguelike|puzzle|chess|tetris|snake|pong|pacman|breakout|racing|racer|tank\s+battle|arena|dungeon|boss|zombie|fps|3d\s+world|2d\s+game|multiplayer\s+arena|tower\s+defense|minesweeper|sudoku|space\s+invader|flappy|drift|combat|fighter|bullet\s*hell|metroidvania|sandbox\s+game|videojuego|juego|juegos|jeu|jeux|gioco|giochi|jogo|jogos|spiel|spiele|spel|spellen|игра|игру|игры|игр)(?![\p{L}\p{N}_])|لعبة|ألعاب|العاب|ゲーム|ミニゲーム|游戏|小游戏/iu;

const APP_INTENT_REGEX =
  /\b(web\s*app|website|landing\s*page|homepage|home\s*page|saas|dashboard|crm|portfolio|e-?commerce|storefront|checkout|tracker|calculator|calendar|booking|invoice|blog|cms|analytics|admin\s+panel|form|survey|notes?|flashcard|planner|kanban|todo|to-do|stylist|rater|directory|marketplace|portal|finance|budget|expense|weather\s+app|recipe|fitness\s+app|social\s+app|tool|utility)\b/i;

const HEAVY_GAME_INTENT_REGEX =
  /(?<![\p{L}\p{N}_])(3d\s+(?:game|tank|car|racer|racing|arena|shooter|world|flight|rpg|survival|battle|combat|drift|city|island|maze)|2d\s+game|three\.?js|phaser|rapier|webgl|fps|tps|first[- ]?person|third[- ]?person|platformer|roguelike|rpg|shooter|bullet\s*hell|racing\s+game|tower\s+defense|arcade\s+game|physics\s+game|metroidvania|multiplayer\s+arena)(?![\p{L}\p{N}_])/iu;

const THREED_GAME_INTENT_REGEX =
  /(?<![\p{L}\p{N}_])(3d|three\.?js|webgl|first[- ]?person|third[- ]?person|fps|tps|low[- ]?poly|flight\s+sim|open\s+world|voxel|minecraft|3d\s+tank|3d\s+car|3d\s+racer|3d\s+arena)(?![\p{L}\p{N}_])/iu;

const SHARED_CLOUD_DB_INTENT_REGEX =
  /\b(poll|polls|vote|voting|leaderboard|high\s*scores?|guestbook|guest\s*book|social|community|feed|forum|chat\s*room|shared|multiplayer|multi-?user|collaborative|live\s+tracker|scoreboard|public\s+board|comment\s*section)\b/i;

const MULTIPLAYER_INTENT_REGEX =
  /\b(2\s*-?\s*player|two\s*-?\s*player|multiplayer|multi\s*-?\s*player|co-?op|1v1|pvp|peer\s*to\s*peer|p2p|room\s*code|online\s+versus|versus\s+friend)\b/i;

const SUPABASE_INTENT_REGEX =
  /\b(supabase|real\s+(?:user\s+)?(?:auth|authentication|login|sign\s*-?\s*in|sign\s*-?\s*up|accounts?)|user\s+authentication|custom\s+cloud\s+database|postgres(?:ql)?\s+backend)\b/i;

const SAAS_UIHELPER_INTENT_REGEX =
  /\b(dashboard|crm|analytics|tracker|admin\s+panel|metrics|kpi|revenue|invoice|sales|report|inventory|finance|budget|saas)\b/i;

const MULTIPAGE_ROUTER_INTENT_REGEX =
  /\b(multi-?page|multiple\s+pages|portal|router|routes|navigation|sidebar|workspace|settings\s+page)\b/i;

const EXPLICIT_AUTH_INTENT_REGEX =
  /\b(login|log\s*-?\s*in|sign\s*-?\s*in|sign\s*-?\s*up|register|authentication|user\s+accounts?|auth\s*wall|password\s*gate)\b/i;

export function isGameBuildPrompt(userPrompt = '', existingFiles?: VirtualFiles): boolean {
  if (
    existingFiles &&
    (Boolean(existingFiles['components/GameCanvas.tsx']) ||
      Boolean(existingFiles['utils/physics.ts']) ||
      Boolean(existingFiles['engineHelpers.ts']) ||
      /phaser|THREE\.|RAPIER|#game-container/i.test(Object.values(existingFiles).join('\n')))
  ) {
    return true;
  }
  return GAME_INTENT_REGEX.test(userPrompt);
}

export function is3DGamePrompt(userPrompt = '', existingFiles?: VirtualFiles): boolean {
  if (
    existingFiles &&
    /\b(?:THREE\.Scene|THREE\.PerspectiveCamera|THREE\.WebGLRenderer)\b/i.test(
      Object.values(existingFiles).join('\n')
    )
  ) {
    return true;
  }
  if (/\b2d\b/i.test(userPrompt) && !/\b3d|three\.?js|webgl\b/i.test(userPrompt)) {
    return false;
  }
  return THREED_GAME_INTENT_REGEX.test(userPrompt);
}

function hasRealThreeJsScene(files: VirtualFiles): boolean {
  const combined = Object.values(files).join('\n');
  return (
    /\bnew\s+THREE\.Scene\b/i.test(combined) &&
    /\bTHREE\.PerspectiveCamera\b/i.test(combined) &&
    /\bTHREE\.WebGLRenderer\b/i.test(combined)
  );
}

function resolveEffectiveCreationType(prompt: string, _creationType: CreationType): CreationType {
  if (HEAVY_GAME_INTENT_REGEX.test(prompt)) return 'game';
  const hasGameSignal = GAME_INTENT_REGEX.test(prompt);
  const hasAppSignal = APP_INTENT_REGEX.test(prompt);
  if (hasAppSignal && !hasGameSignal) return 'app';
  return hasGameSignal ? 'game' : 'app';
}

function formatAttachmentsText(attachments?: PromptAttachment[]): string {
  if (!attachments || attachments.length === 0) return '';
  const textSections = attachments
    .filter(att => att.textContent)
    .map(att => `<<<ATTACHED FILE: ${att.name} (${att.kind})>>>\n${att.textContent}\n<<<END_ATTACHED_FILE>>>`);
  const imageNames = attachments.filter(att => att.kind === 'image').map(att => att.name);
  const modelNames = attachments.filter(att => att.kind === 'model').map(att => att.name);
  const audioNames = attachments.filter(att => att.kind === 'audio').map(att => att.name);
  const otherNames = attachments.filter(att => att.kind === 'binary').map(att => att.name);

  const parts: string[] = [
    `CREATOR ATTACHED FILES (AVAILABLE LIVE INSIDE PREVIEW VIA window.CREATOR_FILES & window.FileHelper):
Automatically inspect and integrate EVERY file the creator attached below:
- Use \`window.FileHelper.getUrl('filename')\` for image sprites/textures, 3D \`.glb\`/\`.gltf\` model URLs, or audio URLs
- Use \`window.FileHelper.loadAudio('filename')\` for uploaded \`.mp3\`/\`.wav\` sound effects or music
- Use \`window.FileHelper.loadImage('filename')\` for uploaded textures/avatars/backgrounds
- Use \`window.FileHelper.readText('filename')\` / \`window.FileHelper.readJson('filename')\` / \`window.FileHelper.readCsv('filename')\` for uploaded levels, config data, or datasets.`,
  ];
  if (imageNames.length > 0) {
    parts.push(
      `Attached image(s): ${imageNames.join(', ')} (inspect their visuals and/or load them via FileHelper.getUrl / FileHelper.loadImage).`
    );
  }
  if (modelNames.length > 0) {
    parts.push(
      `Attached 3D model(s): ${modelNames.join(', ')} (load via THREE.GLTFLoader or OBJLoader from https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js using window.FileHelper.getUrl(name) with graceful AssetHelper fallback).`
    );
  }
  if (audioNames.length > 0) {
    parts.push(
      `Attached audio file(s): ${audioNames.join(', ')} (wire playback on user action using window.FileHelper.loadAudio(name)).`
    );
  }
  if (otherNames.length > 0) {
    parts.push(
      `Attached binary asset(s): ${otherNames.join(', ')} (accessible via window.FileHelper.getUrl(name)).`
    );
  }
  if (textSections.length > 0) {
    parts.push(`ATTACHED CODE/DATA/TEXT FILES:\n${textSections.join('\n\n')}`);
  }
  return parts.join('\n\n');
}

function buildMultimodalUserContent(text: string, attachments?: PromptAttachment[]): MessageContent {
  const images = (attachments || []).filter(att => att.kind === 'image' && att.dataUrl);
  if (images.length === 0) return text;
  const parts: ContentPart[] = [{ type: 'text', text }];
  for (const img of images) {
    parts.push({ type: 'image_url', image_url: { url: img.dataUrl! } });
  }
  return parts;
}

function formatVirtualFilesForPrompt(files: VirtualFiles): string {
  return Object.entries(files)
    .map(([path, content]) => `<<<FILE: ${path}>>>\n${content}\n<<<END_FILE>>>`)
    .join('\n\n');
}

function summarizeVirtualFileOneLine(path: string, content: string): string {
  const lines = content.split(/\r?\n/);
  const sectionMatches = [...content.matchAll(/\/\/\s*\[SECTION:\s*([^\]]+)\]/gi)]
    .map(m => m[1].trim())
    .slice(0, 4);
  if (sectionMatches.length > 0) {
    return `${lines.length} lines · Sections: ${sectionMatches.join(', ')}`;
  }
  const fnNames = [
    ...content.matchAll(
      /\b(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g
    ),
  ]
    .map(m => m[1])
    .slice(0, 4);
  if (fnNames.length > 0) {
    return `${lines.length} lines · Functions: ${fnNames.join(', ')}`;
  }
  const globals = [...content.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=/g)]
    .map(m => `window.${m[1]}`)
    .slice(0, 4);
  if (globals.length > 0) {
    return `${lines.length} lines · Globals: ${globals.join(', ')}`;
  }
  if (/\.css$/i.test(path)) {
    const selectors = [...content.matchAll(/^\s*([.#@]?[a-zA-Z0-9_:-]+)\s*\{/gm)]
      .map(m => m[1])
      .slice(0, 4);
    return `${lines.length} lines · Styles${selectors.length > 0 ? `: ${selectors.join(', ')}` : ''}`;
  }
  if (/\.html?$/i.test(path)) {
    const titleMatch = content.match(/<title[^>]*>([^<]+)<\/title>/i);
    return `${lines.length} lines · HTML${titleMatch?.[1] ? ` (${titleMatch[1].trim()})` : ''}`;
  }
  return `${lines.length} lines`;
}

// ---------------------------------------------------------------------------
// AST Symbol & Dependency Map RAG, Dedicated Assembler & Root-Cause Diagnostician
// ---------------------------------------------------------------------------

export interface SymbolFunctionSignature {
  name: string;
  params: string[];
  requiredParamCount: number;
  hasRest: boolean;
  signature: string;
  isExported: boolean;
  isGlobal?: boolean;
}

export interface FileImportEdge {
  source: string;
  specifiers: string[];
  resolvedPath: string | null;
}

export interface FileSymbolEntry {
  path: string;
  lineCount: number;
  exports: string[];
  functions: SymbolFunctionSignature[];
  globals: string[];
  imports: FileImportEdge[];
  stateKeys: string[];
  eventListeners: string[];
  eventEmits: string[];
  domIdsDeclared: string[];
  domIdsReferenced: string[];
  referencedGlobals: string[];
  dependsOn: string[];
  usedBy: string[];
  oneLineSignature: string;
}

export interface ProjectSymbolGraph {
  files: Record<string, FileSymbolEntry>;
  orderedPaths: string[];
  totalLines: number;
  globalProviders: Record<string, string>;
  exportProviders: Record<string, string[]>;
  domIdProviders: Record<string, string[]>;
  eventListenersMap: Record<string, string[]>;
  eventEmitsMap: Record<string, string[]>;
}

const KNOWN_BROWSER_AND_RUNTIME_GLOBALS = new Set([
  'window',
  'document',
  'navigator',
  'location',
  'history',
  'localStorage',
  'sessionStorage',
  'console',
  'fetch',
  'setTimeout',
  'setInterval',
  'clearTimeout',
  'clearInterval',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'AudioContext',
  'webkitAudioContext',
  'URL',
  'URLSearchParams',
  'Blob',
  'FileReader',
  'FormData',
  'Event',
  'CustomEvent',
  'MutationObserver',
  'ResizeObserver',
  'IntersectionObserver',
  'performance',
  'crypto',
  'Math',
  'JSON',
  'Promise',
  'THREE',
  'BABYLON',
  'Phaser',
  'Chart',
  'XLSX',
  'jspdf',
  'gridjs',
  'puter',
  'supabase',
  'tailwind',
  'BabylonAAAKernel',
  'AAAKernel',
  'EnterpriseAppKernel',
  'ProAudioEngine',
  'ExternalWidgetHelper',
  'ServerlessCloudKernel',
  'ZeroTrustShield',
  'AppDesignHelper',
  'SafePaymentHelper',
  'AppSafetyHelper',
  'AppProHelper',
  'RealismHelper',
  'SmoothEngine',
  'SpriteGenHelper',
  'SoundHelper',
  'SportsHelper',
  'CombatHelper',
  'UIHelper',
  'AppHelper',
  'DataHelper',
  'BusinessHelper',
  'CommerceHelper',
  'AIToolHelper',
  'ProductivityHelper',
  'CommunityHelper',
  'CloudMultiplayerHelper',
  'PeerHelper',
  'FileHelper',
  'AssetHelper',
  'ControlHelper',
  'JuiceHelper',
  'GameHelper',
  'VoxelHelper',
  'WorldHelper',
  'EndlockDB',
  'EndlockAI',
  'FinalAuditHelper',
  '__ENDLOCK_ACTIVE_KERNEL__',
  '__ENDLOCK_HUB_ACTIONS_BOUND__',
  '__ENDLOCK_LAST_SCENE__',
  '__ENDLOCK_LAST_RENDERER__',
  '__ENDLOCK_LAST_CAMERA__',
  '__ENDLOCK_AUDIT_PROMPT__',
  '__ENDLOCK_AUDIT_CODE_TOKENS__',
]);

const KNOWN_GLOBAL_CONTAINERS = new Set([
  'console',
  'Math',
  'JSON',
  'Object',
  'Array',
  'String',
  'Number',
  'Boolean',
  'Date',
  'Promise',
  'Error',
  'document',
  'window',
  'navigator',
  'location',
  'history',
  'localStorage',
  'sessionStorage',
  'process',
]);

function stripJsCommentsPreserveLines(src: string): string {
  let out = '';
  let i = 0;
  const len = src.length;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;

  while (i < len) {
    const ch = src[i];
    const next = src[i + 1] || '';

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        out += '\n';
      } else {
        out += ' ';
      }
      i++;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        out += '  ';
        i += 2;
        continue;
      }
      out += ch === '\n' ? '\n' : ' ';
      i++;
      continue;
    }
    if (inSingle) {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }
    if (inTemplate) {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '`') inTemplate = false;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      out += '  ';
      i += 2;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      out += '  ';
      i += 2;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      out += ch;
      i++;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      out += ch;
      i++;
      continue;
    }
    if (ch === '`') {
      inTemplate = true;
      out += ch;
      i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function parseParamList(rawParams: string): {
  params: string[];
  requiredParamCount: number;
  hasRest: boolean;
} {
  const trimmed = rawParams.trim();
  if (!trimmed) return { params: [], requiredParamCount: 0, hasRest: false };

  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '(' || ch === '[' || ch === '{' || ch === '<') depth++;
    else if (ch === ')' || ch === ']' || ch === '}' || ch === '>') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());

  let requiredParamCount = 0;
  let hasRest = false;
  const cleanParams: string[] = [];
  for (const part of parts) {
    if (!part) continue;
    const isRest = part.startsWith('...');
    if (isRest) hasRest = true;
    const nameMatch = part.replace(/^\.\.\./, '').match(/^([A-Za-z_$][\w$]*)/);
    const paramName = nameMatch ? nameMatch[1] : part.slice(0, 24);
    const isOptional =
      isRest ||
      part.includes('=') ||
      /^[A-Za-z_$][\w$]*\s*\?/.test(part);
    if (!isOptional) {
      requiredParamCount++;
    }
    cleanParams.push(isRest ? `...${paramName}` : paramName);
  }
  return { params: cleanParams, requiredParamCount, hasRest };
}

function resolveRelativeImportPath(fromPath: string, importSource: string, allPaths: Set<string>): string | null {
  if (!importSource) return null;
  let candidate = importSource.trim();
  if (candidate.startsWith('@/')) {
    candidate = `src/${candidate.slice(2)}`;
  } else if (candidate.startsWith('./') || candidate.startsWith('../')) {
    const fromParts = fromPath.split('/').slice(0, -1);
    for (const seg of candidate.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') fromParts.pop();
      else fromParts.push(seg);
    }
    candidate = fromParts.join('/');
  } else {
    return null;
  }

  const attempts = [
    candidate,
    `${candidate}.ts`,
    `${candidate}.tsx`,
    `${candidate}.js`,
    `${candidate}.jsx`,
    `${candidate}/index.ts`,
    `${candidate}/index.tsx`,
    `${candidate}/index.js`,
  ];
  for (const a of attempts) {
    if (allPaths.has(a)) return a;
    if (a.startsWith('src/') && allPaths.has(a.slice(4))) return a.slice(4);
  }
  return null;
}

function extractInlineScriptContent(html: string): string {
  const parts: string[] = [];
  for (const m of html.matchAll(/<script\b(?![^>]*\bsrc\s*=)(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/gi)) {
    if (m[1]?.trim()) parts.push(m[1]);
  }
  return parts.join('\n');
}

function pushUnique(target: string[], value: string, limit = 60): void {
  const v = value.trim();
  if (!v || target.length >= limit) return;
  if (!target.includes(v)) target.push(v);
}

/**
 * Lightweight AST-style Symbol & Dependency Map builder (browser-safe, zero Node dependencies).
 * Parses JS/TS/TSX/HTML/CSS files into exports, function signatures, globals, state keys,
 * event listeners/emits, DOM IDs, and cross-file dependency edges so follow-up edits
 * scale cleanly to 50,000+ lines with surgical context injection.
 */
export function buildProjectSymbolGraph(files: VirtualFiles): ProjectSymbolGraph {
  const orderedPaths = orderScriptDependencies(
    Object.keys(files).filter(k => typeof files[k] === 'string')
  );
  const pathSet = new Set(orderedPaths);
  const entries: Record<string, FileSymbolEntry> = {};
  const globalProviders: Record<string, string> = {};
  const exportProviders: Record<string, string[]> = {};
  const domIdProviders: Record<string, string[]> = {};
  const eventListenersMap: Record<string, string[]> = {};
  const eventEmitsMap: Record<string, string[]> = {};
  let totalLines = 0;

  for (const path of orderedPaths) {
    const raw = files[path] || '';
    const lineCount = raw ? raw.split(/\r?\n/).length : 0;
    totalLines += lineCount;

    const isHtml = /\.html?$/i.test(path);
    const isCss = /\.css$/i.test(path);
    const isJson = /\.json$/i.test(path);
    const codeSrc = isHtml ? extractInlineScriptContent(raw) : isCss || isJson ? '' : raw;
    const scanSrc = codeSrc ? stripJsCommentsPreserveLines(codeSrc) : '';

    const exports: string[] = [];
    const functions: SymbolFunctionSignature[] = [];
    const globals: string[] = [];
    const imports: FileImportEdge[] = [];
    const stateKeys: string[] = [];
    const eventListeners: string[] = [];
    const eventEmits: string[] = [];
    const domIdsDeclared: string[] = [];
    const domIdsReferenced: string[] = [];
    const referencedGlobals: string[] = [];

    const addFn = (sig: SymbolFunctionSignature) => {
      const existing = functions.find(f => f.name === sig.name && Boolean(f.isGlobal) === Boolean(sig.isGlobal));
      if (existing) {
        if (sig.isExported) existing.isExported = true;
        return;
      }
      if (functions.length < 48) functions.push(sig);
    };

    // DOM IDs declared in HTML
    if (isHtml) {
      for (const m of raw.matchAll(/\bid\s*=\s*["']([^"'${}\s]+)["']/gi)) {
        const id = m[1].trim();
        pushUnique(domIdsDeclared, id, 120);
        if (!domIdProviders[id]) domIdProviders[id] = [];
        pushUnique(domIdProviders[id], path, 12);
      }
    }

    if (scanSrc) {
      // Dynamic DOM IDs declared inside JS/JSX/TSX
      for (const m of scanSrc.matchAll(/\bid\s*=\s*["']([^"'${}\s]+)["']/gi)) {
        const id = m[1].trim();
        pushUnique(domIdsDeclared, id, 120);
        if (!domIdProviders[id]) domIdProviders[id] = [];
        pushUnique(domIdProviders[id], path, 12);
      }
      for (const m of scanSrc.matchAll(/\.id\s*=\s*["']([A-Za-z_][A-Za-z0-9_-]*)["']/g)) {
        const id = m[1].trim();
        pushUnique(domIdsDeclared, id, 120);
        if (!domIdProviders[id]) domIdProviders[id] = [];
        pushUnique(domIdProviders[id], path, 12);
      }
      for (const m of scanSrc.matchAll(/setAttribute\(\s*["']id["']\s*,\s*["']([A-Za-z_][A-Za-z0-9_-]*)["']\s*\)/g)) {
        const id = m[1].trim();
        pushUnique(domIdsDeclared, id, 120);
        if (!domIdProviders[id]) domIdProviders[id] = [];
        pushUnique(domIdProviders[id], path, 12);
      }

      // DOM ID references
      for (const m of scanSrc.matchAll(/document\.getElementById\(\s*["']([A-Za-z_][A-Za-z0-9_-]*)["']\s*\)/g)) {
        pushUnique(domIdsReferenced, m[1], 100);
      }
      for (const m of scanSrc.matchAll(/document\.querySelector(?:All)?\(\s*["']#([A-Za-z_][A-Za-z0-9_-]*)["']\s*\)/g)) {
        pushUnique(domIdsReferenced, m[1], 100);
      }

      // Imports
      for (const m of scanSrc.matchAll(
        /\bimport\s+(?:type\s+)?(?:([A-Za-z_$][\w$]*)\s*,?\s*)?(?:\*\s+as\s+([A-Za-z_$][\w$]*)|\{([^}]*)\})?\s*from\s*["']([^"']+)["']/g
      )) {
        const specifiers: string[] = [];
        if (m[1]) specifiers.push('default');
        if (m[2]) specifiers.push('*');
        if (m[3]) {
          for (const part of m[3].split(',')) {
            const clean = part.replace(/\btype\s+/, '').trim();
            if (!clean) continue;
            const origName = clean.split(/\s+as\s+/i)[0].trim();
            if (origName) specifiers.push(origName);
          }
        }
        const source = m[4].trim();
        imports.push({
          source,
          specifiers,
          resolvedPath: resolveRelativeImportPath(path, source, pathSet),
        });
      }

      // Exports (functions, classes, const/let/var, interfaces/types, default, named blocks)
      for (const m of scanSrc.matchAll(
        /\bexport\s+(default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)?\s*(?:<[^>]*>)?\s*\(([^)]*)\)/g
      )) {
        const isDefault = Boolean(m[1]);
        const name = (m[2] || (isDefault ? 'default' : '')).trim();
        if (!name) continue;
        const parsed = parseParamList(m[3] || '');
        pushUnique(exports, name);
        if (isDefault && name !== 'default') pushUnique(exports, 'default');
        addFn({
          name,
          params: parsed.params,
          requiredParamCount: parsed.requiredParamCount,
          hasRest: parsed.hasRest,
          signature: `${name}(${parsed.params.join(', ')})`,
          isExported: true,
        });
      }
      for (const m of scanSrc.matchAll(
        /\bexport\s+(?:default\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:function\s*(?:[A-Za-z_$][\w$]*)?\s*)?\(([^)]*)\)\s*(?:=>|\{)/g
      )) {
        const name = m[1];
        const parsed = parseParamList(m[2] || '');
        pushUnique(exports, name);
        addFn({
          name,
          params: parsed.params,
          requiredParamCount: parsed.requiredParamCount,
          hasRest: parsed.hasRest,
          signature: `${name}(${parsed.params.join(', ')})`,
          isExported: true,
        });
      }
      for (const m of scanSrc.matchAll(
        /\bexport\s+(?:default\s+)?(?:const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g
      )) {
        pushUnique(exports, m[1]);
      }
      for (const m of scanSrc.matchAll(/\bexport\s*\{([^}]+)\}/g)) {
        for (const item of m[1].split(',')) {
          const clean = item.replace(/\btype\s+/, '').trim();
          if (!clean) continue;
          const parts = clean.split(/\s+as\s+/i);
          const exportedName = (parts[1] || parts[0]).trim();
          if (exportedName) pushUnique(exports, exportedName);
        }
      }

      // Top-level & local function declarations
      for (const m of scanSrc.matchAll(/\b(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g)) {
        const name = m[1];
        if (!name || name === 'if' || name === 'for' || name === 'while') continue;
        const parsed = parseParamList(m[2] || '');
        addFn({
          name,
          params: parsed.params,
          requiredParamCount: parsed.requiredParamCount,
          hasRest: parsed.hasRest,
          signature: `${name}(${parsed.params.join(', ')})`,
          isExported: exports.includes(name),
        });
      }

      // Global assignments: window.Foo = ... / globalThis.Foo = ...
      for (const m of scanSrc.matchAll(/\b(?:window|globalThis)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) {
        const g = m[1];
        if (!g) continue;
        pushUnique(globals, g);
        if (!globalProviders[g]) globalProviders[g] = path;
      }

      // Global method signatures: window.Foo = { bar: function(a, b) } or window.Foo.bar = function(a, b)
      for (const m of scanSrc.matchAll(
        /\b(?:window|globalThis)\.([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\s*\(([^)]*)\)|\(([^)]*)\)\s*=>)/g
      )) {
        const fullName = `${m[1]}.${m[2]}`;
        const parsed = parseParamList(m[3] ?? m[4] ?? '');
        addFn({
          name: fullName,
          params: parsed.params,
          requiredParamCount: parsed.requiredParamCount,
          hasRest: parsed.hasRest,
          signature: `${fullName}(${parsed.params.join(', ')})`,
          isExported: true,
          isGlobal: true,
        });
      }
      for (const m of scanSrc.matchAll(
        /\b(?:window|globalThis)\.([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\s*\(([^)]*)\)|\(([^)]*)\)\s*=>)/g
      )) {
        const name = m[1];
        const parsed = parseParamList(m[2] ?? m[3] ?? '');
        addFn({
          name,
          params: parsed.params,
          requiredParamCount: parsed.requiredParamCount,
          hasRest: parsed.hasRest,
          signature: `${name}(${parsed.params.join(', ')})`,
          isExported: true,
          isGlobal: true,
        });
      }

      // Global references (reads/calls)
      for (const m of scanSrc.matchAll(/\b(?:window|globalThis)\.([A-Za-z_$][\w$]*)(?![\w$]|\s*=(?!=))/g)) {
        pushUnique(referencedGlobals, m[1], 80);
      }

      // State keys (localStorage, sessionStorage, puter.kv, db.get/set, React useState)
      for (const m of scanSrc.matchAll(
        /\b(?:localStorage|sessionStorage|kv|db)\.(?:getItem|setItem|removeItem|get|set|del)\(\s*["']([^"']{1,64})["']/g
      )) {
        pushUnique(stateKeys, m[1], 40);
      }
      for (const m of scanSrc.matchAll(/\bconst\s*\[\s*([A-Za-z_$][\w$]*)\s*,\s*set[A-Z][\w$]*\s*\]\s*=\s*(?:React\.)?useState\b/g)) {
        pushUnique(stateKeys, m[1], 40);
      }

      // Event listeners & emits
      for (const m of scanSrc.matchAll(/\.addEventListener\(\s*["']([A-Za-z0-9_:.-]+)["']/g)) {
        const ev = m[1];
        pushUnique(eventListeners, ev, 40);
        if (!eventListenersMap[ev]) eventListenersMap[ev] = [];
        pushUnique(eventListenersMap[ev], path, 12);
      }
      for (const m of scanSrc.matchAll(/\bEventBus\.(?:on|once)\(\s*(?:GameEvents\.([A-Z0-9_]+)|["']([A-Za-z0-9_:.-]+)["'])/g)) {
        const ev = m[1] || m[2];
        if (!ev) continue;
        pushUnique(eventListeners, ev, 40);
        if (!eventListenersMap[ev]) eventListenersMap[ev] = [];
        pushUnique(eventListenersMap[ev], path, 12);
      }
      for (const m of scanSrc.matchAll(/\bEventBus\.emit\(\s*(?:GameEvents\.([A-Z0-9_]+)|["']([A-Za-z0-9_:.-]+)["'])/g)) {
        const ev = m[1] || m[2];
        if (!ev) continue;
        pushUnique(eventEmits, ev, 40);
        if (!eventEmitsMap[ev]) eventEmitsMap[ev] = [];
        pushUnique(eventEmitsMap[ev], path, 12);
      }
      for (const m of scanSrc.matchAll(/\bworkflow\.emit\(\s*["']([A-Za-z0-9_:.-]+)["']/g)) {
        const ev = m[1];
        pushUnique(eventEmits, ev, 40);
        if (!eventEmitsMap[ev]) eventEmitsMap[ev] = [];
        pushUnique(eventEmitsMap[ev], path, 12);
      }
      for (const m of scanSrc.matchAll(/\bworkflow\.onEvent\(\s*["']([A-Za-z0-9_:.-]+)["']/g)) {
        const ev = m[1];
        pushUnique(eventListeners, ev, 40);
        if (!eventListenersMap[ev]) eventListenersMap[ev] = [];
        pushUnique(eventListenersMap[ev], path, 12);
      }
    }

    for (const exp of exports) {
      if (!exportProviders[exp]) exportProviders[exp] = [];
      pushUnique(exportProviders[exp], path, 12);
    }

    entries[path] = {
      path,
      lineCount,
      exports,
      functions,
      globals,
      imports,
      stateKeys,
      eventListeners,
      eventEmits,
      domIdsDeclared,
      domIdsReferenced,
      referencedGlobals,
      dependsOn: [],
      usedBy: [],
      oneLineSignature: '',
    };
  }

  // Second pass: resolve cross-file dependency edges & compact 1-line signatures
  for (const path of orderedPaths) {
    const entry = entries[path];
    const depSet = new Set<string>();

    for (const imp of entry.imports) {
      if (imp.resolvedPath && imp.resolvedPath !== path) {
        depSet.add(imp.resolvedPath);
      }
    }
    for (const g of entry.referencedGlobals) {
      const provider = globalProviders[g];
      if (provider && provider !== path) {
        depSet.add(provider);
      }
    }
    for (const ev of entry.eventListeners) {
      for (const emitterPath of eventEmitsMap[ev] || []) {
        if (emitterPath !== path) depSet.add(emitterPath);
      }
    }
    for (const id of entry.domIdsReferenced) {
      for (const owner of domIdProviders[id] || []) {
        if (owner !== path) depSet.add(owner);
      }
    }

    entry.dependsOn = [...depSet];
    for (const dep of entry.dependsOn) {
      const target = entries[dep];
      if (target && !target.usedBy.includes(path)) {
        target.usedBy.push(path);
      }
    }
  }

  for (const path of orderedPaths) {
    const e = entries[path];
    const parts: string[] = [`${e.lineCount}L`];
    if (e.exports.length > 0) parts.push(`exp:[${e.exports.slice(0, 5).join(',')}${e.exports.length > 5 ? ',…' : ''}]`);
    if (e.globals.length > 0) parts.push(`globals:[${e.globals.slice(0, 4).join(',')}${e.globals.length > 4 ? ',…' : ''}]`);
    const topFns = e.functions.slice(0, 4).map(f => f.signature);
    if (topFns.length > 0) parts.push(`fn:[${topFns.join('; ')}${e.functions.length > 4 ? '; …' : ''}]`);
    if (e.stateKeys.length > 0) parts.push(`state:[${e.stateKeys.slice(0, 3).join(',')}]`);
    if (e.eventListeners.length > 0 || e.eventEmits.length > 0) {
      const evs = [...new Set([...e.eventEmits, ...e.eventListeners])].slice(0, 3);
      parts.push(`events:[${evs.join(',')}]`);
    }
    if (e.dependsOn.length > 0) parts.push(`deps:[${e.dependsOn.slice(0, 3).join(',')}]`);
    e.oneLineSignature = parts.join(' · ');
  }

  return {
    files: entries,
    orderedPaths,
    totalLines,
    globalProviders,
    exportProviders,
    domIdProviders,
    eventListenersMap,
    eventEmitsMap,
  };
}

export interface AssemblerIssue {
  severity: 'error' | 'warning' | 'info';
  kind:
    | 'unresolved_import'
    | 'unresolved_global'
    | 'signature_mismatch'
    | 'missing_dom_id'
    | 'unmatched_event'
    | 'syntax_guard';
  file: string;
  symbol: string;
  message: string;
}

export interface AssemblerReport {
  ok: boolean;
  files: VirtualFiles;
  issues: AssemblerIssue[];
  repairedFiles: string[];
  fixesApplied: string[];
  missingDomIds: string[];
  unresolvedImports: string[];
  unresolvedGlobals: string[];
  signatureMismatches: string[];
  symbolGraph: ProjectSymbolGraph;
  summary: string;
}

/**
 * Dedicated Assembler Tool that sits between specialized multi-writers (gameplay, visuals,
 * audio/feel, store, views) and the preview sandbox. Cross-checks imports, exports,
 * function signatures, event contracts, and DOM IDs against buildProjectSymbolGraph().
 */
export function assembleProjectFiles(
  files: VirtualFiles,
  options?: {
    architectureContract?: ParsedArchitectureContract | null;
    callbacks?: AiRequestCallbacks;
    creationType?: CreationType;
  }
): AssemblerReport {
  let working: VirtualFiles = { ...files };
  const fixesApplied: string[] = [];
  const repairedSet = new Set<string>();
  const issues: AssemblerIssue[] = [];

  // 1) Run DOM ID alignment & classic script-order repair on HTML/JS projects
  const domRepair = verifyAndRepairCrossFileSymbolsAndDomIds(
    working,
    options?.architectureContract,
    options?.callbacks
  );
  if (domRepair.fixesApplied.length > 0) {
    for (const [k, v] of Object.entries(domRepair.files)) {
      if (working[k] !== v) repairedSet.add(k);
    }
    working = domRepair.files;
    fixesApplied.push(...domRepair.fixesApplied);
  }

  // 2) Build AST Symbol & Dependency Map for full cross-file verification
  const graph = buildProjectSymbolGraph(working);
  const allExports = new Map<string, Set<string>>();
  const globalFnSigs = new Map<string, SymbolFunctionSignature>();

  for (const [fp, entry] of Object.entries(graph.files)) {
    allExports.set(fp, new Set(entry.exports));
    for (const fn of entry.functions) {
      if (fn.isGlobal || fn.isExported) {
        globalFnSigs.set(fn.name, fn);
      }
    }
  }

  const unresolvedImports: string[] = [];
  const unresolvedGlobals: string[] = [];
  const signatureMismatches: string[] = [];
  const missingDomIds: string[] = [];

  const isHtmlProject = Boolean(working['index.html'] && !isReactVirtualProject(working));

  for (const fp of graph.orderedPaths) {
    const entry = graph.files[fp];
    const raw = working[fp] || '';
    const scanSrc = /\.html?$/i.test(fp)
      ? stripJsCommentsPreserveLines(extractInlineScriptContent(raw))
      : /\.(?:js|jsx|ts|tsx|mjs)$/i.test(fp)
        ? stripJsCommentsPreserveLines(raw)
        : '';

    // 2a) Check relative imports & named specifiers
    for (const imp of entry.imports) {
      const isRelative = imp.source.startsWith('./') || imp.source.startsWith('../') || imp.source.startsWith('@/');
      if (!isRelative) continue;
      if (!imp.resolvedPath) {
        const msg = `${fp}: unresolved import "${imp.source}"`;
        unresolvedImports.push(msg);
        issues.push({
          severity: 'error',
          kind: 'unresolved_import',
          file: fp,
          symbol: imp.source,
          message: msg,
        });
        continue;
      }
      const targetExports = allExports.get(imp.resolvedPath);
      if (targetExports && targetExports.size > 0) {
        for (const spec of imp.specifiers) {
          if (spec === '*' || spec === 'default') continue;
          if (!targetExports.has(spec)) {
            const msg = `${fp}: "${spec}" is not exported by ${imp.resolvedPath}`;
            unresolvedImports.push(msg);
            issues.push({
              severity: 'warning',
              kind: 'unresolved_import',
              file: fp,
              symbol: spec,
              message: msg,
            });
          }
        }
      }
    }

    // 2b) Check cross-file window.<Global> references in classic JS/HTML projects
    if (isHtmlProject) {
      for (const g of entry.referencedGlobals) {
        if (KNOWN_BROWSER_AND_RUNTIME_GLOBALS.has(g) || KNOWN_GLOBAL_CONTAINERS.has(g)) continue;
        if (g.startsWith('__') || g.startsWith('on')) continue;
        if (graph.globalProviders[g]) continue;
        // Skip references guarded with typeof or optional chaining in the same file
        const escaped = g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (
          new RegExp(`typeof\\s+window\\.${escaped}|window\\.${escaped}\\s*(?:&&|\\?\\.|\\|\\||\\?)`).test(
            scanSrc
          )
        ) {
          continue;
        }
        const msg = `${fp}: window.${g} is referenced without a provider definition`;
        unresolvedGlobals.push(msg);
        issues.push({
          severity: 'warning',
          kind: 'unresolved_global',
          file: fp,
          symbol: `window.${g}`,
          message: msg,
        });
      }

      // 2c) Check missing DOM IDs that were neither declared in HTML nor dynamically created in JS
      for (const id of entry.domIdsReferenced) {
        if (graph.domIdProviders[id]?.length) continue;
        if (!missingDomIds.includes(id)) {
          missingDomIds.push(id);
          issues.push({
            severity: 'warning',
            kind: 'missing_dom_id',
            file: fp,
            symbol: `#${id}`,
            message: `${fp}: DOM element "#${id}" is referenced but not declared in any HTML/JS file`,
          });
        }
      }
    }

    // 2d) Check obvious function-call arity mismatches against known cross-file global/exported signatures
    if (scanSrc) {
      for (const [fnName, sig] of globalFnSigs.entries()) {
        if (sig.requiredParamCount === 0) continue;
        if (entry.exports.includes(fnName) || entry.globals.includes(fnName.split('.')[0])) continue;
        const escapedFn = fnName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const callRe = new RegExp(`(?:^|[^.\\w$])(?:window\\.)?${escapedFn}\\s*\\(([^()]{0,180})\\)`, 'g');
        let m: RegExpExecArray | null;
        while ((m = callRe.exec(scanSrc)) !== null) {
          const rawArgs = (m[1] || '').trim();
          const argCount = rawArgs ? parseParamList(rawArgs).params.length : 0;
          if (argCount < sig.requiredParamCount) {
            const msg = `${fp}: call ${fnName}(${argCount} arg${argCount === 1 ? '' : 's'}) expects at least ${sig.requiredParamCount} (${sig.signature})`;
            if (!signatureMismatches.includes(msg)) {
              signatureMismatches.push(msg);
              issues.push({
                severity: 'warning',
                kind: 'signature_mismatch',
                file: fp,
                symbol: fnName,
                message: msg,
              });
            }
            break;
          }
        }
      }
    }
  }

  // 2e) Surface unmatched EventBus events (info level — helpful for diagnostics without blocking)
  for (const [ev, emitters] of Object.entries(graph.eventEmitsMap)) {
    if (!graph.eventListenersMap[ev]?.length && emitters.length > 0) {
      issues.push({
        severity: 'info',
        kind: 'unmatched_event',
        file: emitters[0],
        symbol: ev,
        message: `Event "${ev}" is emitted in ${emitters.join(', ')} with no registered listener`,
      });
    }
  }

  const errorCount = issues.filter(i => i.severity === 'error').length;
  const warningCount = issues.filter(i => i.severity === 'warning').length;
  const ok = errorCount === 0;
  const summary = ok
    ? warningCount === 0
      ? `Assembler OK · ${graph.orderedPaths.length} files (${graph.totalLines} lines), 0 issues`
      : `Assembler OK with ${warningCount} warning(s) · ${fixesApplied.length} auto-fix(es)`
    : `Assembler flagged ${errorCount} error(s) and ${warningCount} warning(s)`;

  return {
    ok,
    files: working,
    issues,
    repairedFiles: [...repairedSet],
    fixesApplied,
    missingDomIds,
    unresolvedImports,
    unresolvedGlobals,
    signatureMismatches,
    symbolGraph: graph,
    summary,
  };
}

export interface RootCauseDiagnosis {
  file: string;
  rootCause: string;
  patchInstruction: string;
  formatted: string;
  connectedFiles: string[];
  symbolGraph: ProjectSymbolGraph;
}

/**
 * Fast Root-Cause Diagnostician Tool.
 * Reads an exact runtime console / AI Test / compile error plus buildProjectSymbolGraph()
 * and emits a surgical 3-line diagnosis (exact file, exact root cause, minimal patch instruction)
 * BEFORE invoking the code patcher.
 */
export function diagnoseRootCause(
  errorMessage: string,
  files: VirtualFiles,
  options?: { symbolGraph?: ProjectSymbolGraph }
): RootCauseDiagnosis {
  const err = String(errorMessage || 'Unknown runtime error').trim();
  const graph = options?.symbolGraph ?? buildProjectSymbolGraph(files);
  const paths = graph.orderedPaths;

  let file =
    paths.find(p => p === 'gameplay.js' || p === 'app.js' || p === 'App.tsx' || p === 'src/App.tsx') ||
    paths.find(p => /\.js|\.tsx?$/i.test(p)) ||
    paths[0] ||
    'index.html';

  // 1) Extract explicit filename or data-unstoppable-file / data-app-file hint from stack trace
  for (const fp of paths) {
    const base = fp.split('/').pop() || fp;
    if (err.includes(fp) || (base.length >= 4 && err.includes(base))) {
      file = fp;
      break;
    }
  }

  let rootCause = err.replace(/\s+/g, ' ').slice(0, 180);
  let patchInstruction = `Inspect ${file} near the failing call and guard nullable references or missing definitions cleanly without rewriting unrelated code.`;

  // 2) Pattern-based root-cause + dependency-map lookup
  const refMatch = err.match(/(?:ReferenceError:\s*)?([A-Za-z_$][\w$]*)\s+is not defined/i);
  const notFnMatch = err.match(/(?:TypeError:\s*)?(?:[\w.]+\.)?([A-Za-z_$][\w$]*)\s+is not a function/i);
  const nullPropMatch = err.match(/Cannot read propert(?:y|ies) of (null|undefined)(?:\s*\(reading\s*['"]([^'"]+)['"]\))?/i);
  const domMissMatch = err.match(/(?:missing|not found|null)[^\n#]*#([A-Za-z_][A-Za-z0-9_-]*)/i);
  const moduleMissMatch = err.match(/Cannot find module\s+['"]([^'"]+)['"]|does not provide an export named\s+['"]([^'"]+)['"]/i);

  if (refMatch) {
    const sym = refMatch[1];
    const provider = graph.globalProviders[sym] || graph.exportProviders[sym]?.[0];
    const consumer = paths.find(p => {
      const e = graph.files[p];
      return e.referencedGlobals.includes(sym) || (files[p] || '').includes(sym);
    });
    if (consumer) file = consumer;
    if (provider && provider !== file) {
      rootCause = `ReferenceError: "${sym}" is defined in ${provider} but referenced in ${file} before load or without window.${sym}.`;
      patchInstruction = `Ensure ${provider} loads before ${file} (or call window.${sym} with a safe existence guard) in ${file}.`;
    } else {
      rootCause = `ReferenceError: "${sym}" is referenced in ${file} without being declared or imported.`;
      patchInstruction = `Declare/import "${sym}" or remove the dangling reference/listener to "${sym}" in ${file}.`;
    }
  } else if (notFnMatch) {
    const fn = notFnMatch[1];
    const owner = paths.find(p => (files[p] || '').includes(`.${fn}`) || (files[p] || '').includes(`${fn}(`));
    if (owner) file = owner;
    const provider = graph.exportProviders[fn]?.[0] || paths.find(p => graph.files[p].functions.some(f => f.name === fn || f.name.endsWith(`.${fn}`)));
    rootCause = `TypeError: "${fn}" is not a callable function in ${file}${provider && provider !== file ? ` (provided by ${provider})` : ''}.`;
    patchInstruction = `Guard with typeof ${fn} === 'function' before calling, or align the exported method name${provider && provider !== file ? ` between ${provider} and ${file}` : ''}.`;
  } else if (domMissMatch) {
    const id = domMissMatch[1];
    const refFile = paths.find(p => graph.files[p].domIdsReferenced.includes(id));
    if (graph.domIdProviders[id]?.length) {
      file = refFile || file;
      rootCause = `DOM element "#${id}" exists in ${graph.domIdProviders[id][0]} but ${file} accessed it before mount or with wrong timing.`;
      patchInstruction = `Defer "#${id}" lookup inside DOMContentLoaded / mount hook and null-check before binding in ${file}.`;
    } else {
      file = paths.includes('index.html') ? 'index.html' : refFile || file;
      rootCause = `DOM element "#${id}" is referenced in ${refFile || file} but missing from index.html.`;
      patchInstruction = `Add the missing id="${id}" element in index.html (or guard the lookup in ${refFile || file}).`;
    }
  } else if (nullPropMatch) {
    const kind = nullPropMatch[1];
    const prop = nullPropMatch[2] || 'property';
    rootCause = `TypeError: reading "${prop}" on ${kind} in ${file} (likely uninitialized DOM element, entity, or async state).`;
    patchInstruction = `Add a null/optional check before accessing ".${prop}" in ${file} and ensure DOM queries run after DOMContentLoaded.`;
  } else if (moduleMissMatch) {
    const missing = moduleMissMatch[1] || moduleMissMatch[2];
    rootCause = `Module/export mismatch for "${missing}" referenced in ${file}.`;
    patchInstruction = `Fix the import path or add the missing named export "${missing}" matching the symbol map.`;
  } else if (/reuse a post process|attach(?:ed|ing)?\s+post[- ]?process\s+twice|post[- ]?process.*already attached/i.test(err)) {
    file = paths.includes('engine.js') ? 'engine.js' : file;
    rootCause = `Babylon post-processing pipeline was attached twice without disposing the previous instance.`;
    patchInstruction = `Dispose any existing post-process / DefaultRenderingPipeline before attaching a new one to the camera in ${file}.`;
  } else if (/AudioContext|autoplay|play\(\) failed/i.test(err)) {
    file = paths.includes('audioShaders.js') ? 'audioShaders.js' : file;
    rootCause = `Web Audio / media playback was triggered before a user gesture or without try/catch protection.`;
    patchInstruction = `Resume AudioContext lazily inside a click/keydown handler wrapped in try/catch in ${file}.`;
  } else if (/SyntaxError|Unexpected token|Unexpected end of input/i.test(err)) {
    rootCause = `JavaScript syntax error (unbalanced brace, broken regex, or TS syntax in classic JS) in ${file}.`;
    patchInstruction = `Balance brackets/quotes, replace any TypeScript annotations with plain JS, and escape regex literals in ${file}.`;
  } else if (/score|hud|no.*change|static|blank|black\s*screen/i.test(err)) {
    file = paths.includes('gameplay.js') ? 'gameplay.js' : file;
    rootCause = `Active gameplay loop or HUD counter (#hud-score / [data-score]) did not update on action input in ${file}.`;
    patchInstruction = `Ensure Space/Click triggers hits/pickups/goals near the player and immediately writes the updated numeric score to #hud-score and [data-score] in ${file}.`;
  }

  const entry = graph.files[file];
  const connected = entry
    ? [file, ...entry.dependsOn.filter(p => p !== file), ...entry.usedBy.filter(p => p !== file)].slice(0, 2)
    : paths.slice(0, 2);

  const formatted = [
    `FILE: ${file}`,
    `ROOT CAUSE: ${rootCause}`,
    `PATCH: ${patchInstruction}`,
  ].join('\n');

  return {
    file,
    rootCause,
    patchInstruction,
    formatted,
    connectedFiles: [...new Set(connected)],
    symbolGraph: graph,
  };
}

export function buildSurgicalFileContext(
  files: VirtualFiles,
  prompt: string,
  activeFilePath?: string,
  selectedTarget?: string
): {
  contextText: string;
  isSurgical: boolean;
  fullFiles: string[];
  summaryOnlyFiles: string[];
  symbolGraph: ProjectSymbolGraph;
} {
  const graph = buildProjectSymbolGraph(files);
  const allPaths = graph.orderedPaths;
  const cleanTarget = (selectedTarget || '').replace(/^\[Selected:\s*|\]$/gi, '').trim();
  const hasExplicitTarget = Boolean(cleanTarget || (activeFilePath && files[activeFilePath]));

  // Always include full code for very small projects (<3 files & <450 lines) unless a target is specified
  if (allPaths.length <= 1 || (allPaths.length <= 3 && graph.totalLines < 450 && !hasExplicitTarget)) {
    return {
      contextText: `CURRENT VIRTUAL CODEBASE:\n${formatVirtualFilesForPrompt(files)}`,
      isSurgical: false,
      fullFiles: allPaths,
      summaryOnlyFiles: [],
      symbolGraph: graph,
    };
  }

  const scores = new Map<string, number>();
  for (const p of allPaths) scores.set(p, 0);
  const bump = (p: string, amount: number) => {
    if (files[p]) scores.set(p, (scores.get(p) || 0) + amount);
  };

  if (activeFilePath && files[activeFilePath]) bump(activeFilePath, 25);

  const targetTokens = cleanTarget
    .split(/[.#\s:>+[\]=()"']+/)
    .map(t => t.trim())
    .filter(t => t.length >= 2);
  if (targetTokens.length > 0) {
    for (const p of allPaths) {
      const content = files[p] || '';
      for (const tok of targetTokens) {
        if (content.includes(tok)) bump(p, 20);
      }
    }
  }

  // Score against prompt keywords using the AST Symbol & Dependency Map
  const promptTokens = [
    ...new Set(
      prompt
        .toLowerCase()
        .split(/[^a-z0-9_#-]+/)
        .filter(t => t.length >= 3 && !/^(the|and|for|with|this|that|from|add|fix|make|update|change|into|use|your|please|have|will)$/.test(t))
    ),
  ].slice(0, 24);

  for (const p of allPaths) {
    const e = graph.files[p];
    const pLower = p.toLowerCase();
    for (const tok of promptTokens) {
      if (pLower.includes(tok)) bump(p, 10);
      if (e.exports.some(x => x.toLowerCase().includes(tok))) bump(p, 8);
      if (e.globals.some(x => x.toLowerCase().includes(tok))) bump(p, 8);
      if (e.functions.some(f => f.name.toLowerCase().includes(tok))) bump(p, 7);
      if (e.stateKeys.some(s => s.toLowerCase().includes(tok))) bump(p, 6);
      if (e.eventListeners.some(ev => ev.toLowerCase().includes(tok)) || e.eventEmits.some(ev => ev.toLowerCase().includes(tok))) {
        bump(p, 5);
      }
      if (e.domIdsDeclared.some(id => id.toLowerCase().includes(tok)) || e.domIdsReferenced.some(id => id.toLowerCase().includes(tok))) {
        bump(p, 5);
      }
    }
  }

  if (/\b(css|style|styles|font|color|theme|border|radius|layout|gradient|spacing|padding|dark\s*mode)\b/i.test(prompt)) {
    const cssFile = allPaths.find(p => /\.css$/i.test(p));
    if (cssFile) bump(cssFile, 14);
  }
  if (/\b(html|meta|viewport|header|navbar|title|seo|head|tag)\b/i.test(prompt)) {
    const htmlFile = allPaths.find(p => /^index\.html?$/i.test(p));
    if (htmlFile) bump(htmlFile, 14);
  }

  // Pick top file first, then boost its 1-hop directly connected dependencies/consumers for the 2nd slot
  const rankedInitial = [...allPaths].sort((a, b) => (scores.get(b) || 0) - (scores.get(a) || 0));
  const fallbackOrder = [
    'gameplay.js',
    'entities.js',
    'app.js',
    'views.js',
    'store.js',
    'App.tsx',
    'src/App.tsx',
    'components.js',
    'state.js',
    'db.js',
    'index.html',
    ...allPaths,
  ];
  const primary =
    (scores.get(rankedInitial[0]) || 0) > 0
      ? rankedInitial[0]
      : fallbackOrder.find(p => Boolean(files[p])) || allPaths[0];

  const primaryEntry = graph.files[primary];
  if (primaryEntry) {
    for (const dep of primaryEntry.dependsOn) bump(dep, 6);
    for (const usr of primaryEntry.usedBy) bump(usr, 5);
  }

  const rankedFinal = [...allPaths].sort((a, b) => (scores.get(b) || 0) - (scores.get(a) || 0));
  const chosen = [primary];
  for (const candidate of [...rankedFinal, ...fallbackOrder]) {
    if (chosen.length >= 2) break;
    if (files[candidate] && !chosen.includes(candidate)) chosen.push(candidate);
  }

  const fullFiles = chosen.slice(0, 2);
  const summaryOnlyFiles = allPaths.filter(p => !fullFiles.includes(p));

  const treeLines = allPaths.map(p => {
    const marker = fullFiles.includes(p) ? '[FULL CODE BELOW]' : '[SIGNATURE]';
    const sig = graph.files[p]?.oneLineSignature || summarizeVirtualFileOneLine(p, files[p] || '');
    return `- ${p} ${marker} — ${sig}`;
  });

  const fullFilesBlock = fullFiles
    .map(p => `<<<FILE: ${p}>>>\n${files[p]}\n<<<END_FILE>>>`)
    .join('\n\n');

  const targetBanner = cleanTarget ? `SELECTED ELEMENT / MESH TARGET: "${cleanTarget}"\n` : '';
  const contextText = `${targetBanner}AST SYMBOL & DEPENDENCY MAP (${allPaths.length} files, ${graph.totalLines} lines total):\n${treeLines.join('\n')}\n\nTARGETED CONNECTED FILE(S) TO EDIT:\n${fullFilesBlock}`;

  return {
    contextText,
    isSurgical: summaryOnlyFiles.length > 0,
    fullFiles,
    summaryOnlyFiles,
    symbolGraph: graph,
  };
}

function summarizeAppForPlanner(filesToEdit: VirtualFiles): string {
  const entryPath = filesToEdit['App.tsx']
    ? 'App.tsx'
    : filesToEdit['index.html']
      ? 'index.html'
      : Object.keys(filesToEdit)[0];
  if (!entryPath) return '';
  const code = filesToEdit[entryPath] || '';
  const lines = code.split('\n');
  const keyLines = lines
    .filter(line =>
      /\b(import|export|function|const\s+\[|useState|useRef|useEffect|onClick|onChange|<button|<input|<video|<canvas)\b/i.test(
        line
      )
    )
    .slice(0, 28)
    .join('\n');
  const head = lines.slice(0, 24).join('\n');
  const combined =
    keyLines.length > 180
      ? `${entryPath} (${lines.length} lines):\n${keyLines}`
      : `${entryPath} (${lines.length} lines):\n${head}`;
  return combined.slice(0, 1200);
}

function hasEntryFile(files?: VirtualFiles): boolean {
  if (!files) return false;
  return Boolean(
    files['App.tsx'] ||
      files['src/App.tsx'] ||
      files['App.jsx'] ||
      files['src/App.jsx'] ||
      files['index.html']
  );
}

function buildFallbackCoBuilderReply(
  prompt: string,
  creationType: CreationType,
  code: string,
  isEdit: boolean,
  fileNames?: string[]
): string {
  const isGame = creationType === 'game';
  const fileNote =
    fileNames && fileNames.length > 1
      ? ` across ${fileNames.length} files (${fileNames.slice(0, 4).join(', ')}${fileNames.length > 4 ? ', ...' : ''})`
      : '';

  if (!isGame) {
    return isEdit
      ? `Done! I updated your web app${fileNote} for "${prompt}" and refreshed the live preview on the right.\n\nTry testing the updated views, forms, and interactive controls in the preview.\n\nNext upgrade ideas:\n1) Add keyboard shortcuts and quick-command search, or 2) Add a printable summary / custom theme switcher.`
      : `I've architected and built your interactive web app${fileNote} in the live preview on the right—complete with realistic sample data, working forms/modals, search & filters, and localStorage persistence!\n\nTry exploring the tabs and interactive controls in the preview.\n\nNext upgrade ideas:\n1) Add an analytics charts breakdown tab, or 2) Add bulk actions and custom tags.`;
  }

  const hasArrowOrWasd = /arrow|wasd|keyw|keya|keys|keyd|keydown/i.test(code);
  const hasMouseOrPointer = /pointerdown|mousedown|mousemove|click/i.test(code);
  const has3D = /THREE\./i.test(code);

  const controlsHint = [
    hasArrowOrWasd ? 'WASD / Arrow keys to move' : null,
    hasMouseOrPointer ? 'mouse/click to aim or interact' : null,
    'Spacebar to start or quick-restart, and ESC / P to pause',
  ]
    .filter(Boolean)
    .join(', ');

  if (isEdit) {
    return `Done! I updated the game${fileNote} for "${prompt}" and refreshed the live preview on the right.\n\nTo test it: click the preview and use ${controlsHint}.\n\nNext upgrade ideas:\n1) Add a multi-phase boss wave with special attack patterns, or 2) Add custom power-ups & difficulty tiers.`;
  }

  const engineNote = has3D ? '60fps 3D game with dynamic lighting' : '60fps arcade game';
  return `I've built your ${engineNote}${fileNote} in the live preview on the right—complete with particle explosions, Web Audio SFX, live HUD, and Best Score persistence!\n\nControls: click the preview and press Space or Click to start, then use ${controlsHint}.\n\nNext upgrade ideas:\n1) Add a multi-phase boss fight with special attack patterns, or 2) Add an upgrade shop between waves.`;
}

export function wrapCallbacksWithFileActivity(
  callbacks?: AiRequestCallbacks,
  mode: 'create' | 'patch' = 'create'
): AiRequestCallbacks | undefined {
  if (!callbacks) return undefined;
  const seenFiles = new Set<string>();
  let emittedWritePhase = false;
  let lastPlanSig = '';
  return {
    ...callbacks,
    onStreamChunk: partialText => {
      callbacks.onStreamChunk?.(partialText);
      const { items: planItems } = extractPlanFromStream(partialText);
      if (planItems.length > 0) {
        const sig = planItems.join('|');
        if (sig !== lastPlanSig) {
          lastPlanSig = sig;
          callbacks.onPlanChecklist?.(planItems);
        }
      }
      if (
        !emittedWritePhase &&
        partialText.trim().length > 12 &&
        /[<{]|```|<<<FILE:|={3,}\s*FILE:|import\b|export\b|function\b|const\b/.test(
          partialText
            .replace(/<architecture\b[^>]*>[\s\S]*?(?:<\/architecture>|$)/gi, '')
            .replace(/<blueprint\b[^>]*>[\s\S]*?(?:<\/blueprint>|$)/gi, '')
            .replace(/<blueprint3d\b[^>]*>[\s\S]*?(?:<\/blueprint3d>|$)/gi, '')
            .replace(/<plan\b[^>]*>[\s\S]*?(?:<\/plan>|$)/gi, '')
        )
      ) {
        emittedWritePhase = true;
        const defaultTarget = /<!DOCTYPE|<html|```html|={3,}\s*FILE:\s*index\.html/i.test(partialText)
          ? 'index.html'
          : 'App.tsx';
        callbacks.onStepPhase?.('write', mode === 'patch' ? 'Patching files' : defaultTarget);
      }
      const regex = /(?:<<<FILE:\s*([^\n>]+?)>>>|={3,}\s*FILE:\s*([^\n=]+?)={3,})/g;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(partialText)) !== null) {
        const filePath = (m[1] || m[2] || '').trim();
        if (filePath && !seenFiles.has(filePath)) {
          seenFiles.add(filePath);
          callbacks.onActivity?.({
            kind: 'file',
            filePath,
            text: mode === 'patch' ? `Patched ${filePath}` : `Created ${filePath}`,
          });
        }
      }
    },
  };
}

const KNOWN_BROWSER_GLOBALS = new Set([
  'window',
  'document',
  'console',
  'Math',
  'JSON',
  'Date',
  'Object',
  'Array',
  'String',
  'Number',
  'Boolean',
  'Promise',
  'Set',
  'Map',
  'URL',
  'URLSearchParams',
  'localStorage',
  'sessionStorage',
  'navigator',
  'location',
  'history',
  'fetch',
  'AudioContext',
  'webkitAudioContext',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'Chart',
  'THREE',
  'BABYLON',
  'HavokPhysics',
  'BabylonAAAKernel',
  'AAAKernel',
  'Phaser',
  'Howl',
  'Howler',
  'Peer',
  'lucide',
  'supabase',
  'UIHelper',
  'AppHelper',
  'DataHelper',
  'AppDesignHelper',
  'SafePaymentHelper',
  'AppSafetyHelper',
  'AppProHelper',
  'EndlockDB',
  'PeerHelper',
  'TextureHelper',
  'SpriteGenHelper',
  'RealismHelper',
  'SmoothEngine',
  'CloudMultiplayerHelper',
  'FinalAuditHelper',
  'AssetHelper',
  'SoundHelper',
  'EffectsHelper',
  'JuiceHelper',
  'ControlHelper',
  'GameHelper',
  'GameMaster',
  'StoryHelper',
  'CombatHelper',
  'PlatformerHelper',
  'VehicleHelper',
  'StrategyHelper',
  'VoxelHelper',
  'WorldHelper',
  'PuzzleHelper',
  'TycoonHelper',
  'SportsHelper',
  'RhythmHelper',
  'PartyHelper',
  'BusinessHelper',
  'AIToolHelper',
  'CommerceHelper',
  'ProductivityHelper',
  'CommunityHelper',
  'FileHelper',
  'CREATOR_FILES',
  'MediaHelper',
  'EndlockAI',
  'ColorHelper',
  'APP_SECRETS',
  'GAME_CONFIG',
  'ENDLOCK_SECRETS',
]);

export function verifyAndRepairCrossFileSymbolsAndDomIds(
  files: VirtualFiles,
  architectureContract?: ParsedArchitectureContract | null,
  callbacks?: AiRequestCallbacks
): {
  files: VirtualFiles;
  fixesApplied: string[];
  missingSymbols: string[];
} {
  if (isReactVirtualProject(files) || !files['index.html']) {
    return { files, fixesApplied: [], missingSymbols: [] };
  }

  const nextFiles: VirtualFiles = { ...files };
  const fixesApplied: string[] = [];
  const missingSymbols: string[] = [];
  let html = nextFiles['index.html'];

  const jsFiles = orderScriptDependencies(
    Object.keys(nextFiles).filter(k => /\.js$/i.test(k) && typeof nextFiles[k] === 'string')
  );

  if (jsFiles.length === 0) {
    return { files, fixesApplied, missingSymbols };
  }

  // 1. Ensure strict dependency script order (db.js -> state.js -> components.js -> app.js)
  const orderedHtml = ensureScriptOrderInHtml(html, jsFiles);
  if (orderedHtml !== html) {
    html = orderedHtml;
    fixesApplied.push(`Enforced script load order (${jsFiles.join(' → ')})`);
  }

  // 2. Gather declared HTML element IDs + dynamically generated JS IDs
  const htmlDefinedIds = new Set<string>();
  const htmlIdLowerMap = new Map<string, string>();
  for (const m of html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) {
    const id = m[1].trim();
    if (id) {
      htmlDefinedIds.add(id);
      htmlIdLowerMap.set(id.toLowerCase(), id);
    }
  }

  const dynamicCreatedIds = new Set<string>();
  for (const fp of jsFiles) {
    const src = nextFiles[fp] || '';
    for (const m of src.matchAll(/\bid\s*=\s*["']([^"'${}]+)["']/gi)) {
      if (m[1]?.trim()) dynamicCreatedIds.add(m[1].trim());
    }
    for (const m of src.matchAll(/\.id\s*=\s*["']([^"']+)["']/g)) {
      if (m[1]?.trim()) dynamicCreatedIds.add(m[1].trim());
    }
    for (const m of src.matchAll(/setAttribute\(\s*["']id["']\s*,\s*["']([^"']+)["']\s*\)/g)) {
      if (m[1]?.trim()) dynamicCreatedIds.add(m[1].trim());
    }
  }

  // 3. Scan JS for DOM element ID lookups (getElementById / querySelector('#id')) and auto-patch mismatches
  const missingAnchorIds: string[] = [];
  const seenMissingAnchors = new Set<string>();

  for (const fp of jsFiles) {
    let src = nextFiles[fp] || '';
    let jsUpdated = false;
    const refs = new Set<string>();
    for (const m of src.matchAll(/document\.getElementById\(\s*["']([^"']+)["']\s*\)/g)) {
      if (m[1]?.trim()) refs.add(m[1].trim());
    }
    for (const m of src.matchAll(/document\.querySelector(?:All)?\(\s*["']#([A-Za-z_][A-Za-z0-9_-]*)["']\s*\)/g)) {
      if (m[1]?.trim()) refs.add(m[1].trim());
    }

    for (const refId of refs) {
      if (htmlDefinedIds.has(refId) || dynamicCreatedIds.has(refId)) continue;
      const fuzzyMatch = htmlIdLowerMap.get(refId.toLowerCase());
      if (fuzzyMatch && fuzzyMatch !== refId) {
        const escaped = refId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        src = src.replace(new RegExp(`(["'])${escaped}\\1`, 'g'), `$1${fuzzyMatch}$1`);
        src = src.replace(new RegExp(`(["'])#${escaped}\\1`, 'g'), `$1#${fuzzyMatch}$1`);
        jsUpdated = true;
        fixesApplied.push(`Aligned DOM ID "#${refId}" → "#${fuzzyMatch}" in ${fp}`);
      } else if (!seenMissingAnchors.has(refId)) {
        seenMissingAnchors.add(refId);
        missingAnchorIds.push(refId);
      }
    }

    if (jsUpdated) {
      nextFiles[fp] = src;
    }
  }

  if (missingAnchorIds.length > 0 && missingAnchorIds.length <= 8) {
    const anchorsHtml = missingAnchorIds
      .map(id => `  <div id="${id}" class="hidden" aria-hidden="true"></div>`)
      .join('\n');
    if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, `${anchorsHtml}\n</body>`);
    } else {
      html = `${html}\n${anchorsHtml}`;
    }
    fixesApplied.push(
      `Added missing DOM anchor(s) in index.html (${missingAnchorIds.map(id => `#${id}`).join(', ')})`
    );
  }

  // 4. Verify cross-file window.<Namespace> & method declarations across JS modules
  const definedNamespaces = new Map<string, Set<string>>();
  const definedTopLevelFns = new Set<string>();
  const combinedJs = jsFiles.map(fp => nextFiles[fp] || '').join('\n');

  for (const m of combinedJs.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
    definedTopLevelFns.add(m[1]);
  }
  for (const m of combinedJs.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=/g)) {
    const ns = m[1];
    if (!definedNamespaces.has(ns)) definedNamespaces.set(ns, new Set());
  }
  // Collect object literal keys or method assignments under defined namespaces
  for (const ns of definedNamespaces.keys()) {
    const methodAssignRegex = new RegExp(`(?:window\\.)?${ns}\\.([A-Za-z_$][\\w$]*)\\s*=`, 'g');
    for (const m of combinedJs.matchAll(methodAssignRegex)) {
      definedNamespaces.get(ns)!.add(m[1]);
    }
    const objLiteralRegex = new RegExp(
      `(?:window\\.)?${ns}\\s*=\\s*\\{([\\s\\S]{0,6000}?)\\};`,
      'g'
    );
    for (const m of combinedJs.matchAll(objLiteralRegex)) {
      const block = m[1] || '';
      for (const prop of block.matchAll(/(?:^|[,\n{])\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*(?::|\()/g)) {
        definedNamespaces.get(ns)!.add(prop[1]);
      }
    }
  }

  if (architectureContract?.globals) {
    for (const g of architectureContract.globals) {
      const cleanG = g.replace(/^window\./, '').trim();
      if (cleanG && !definedNamespaces.has(cleanG) && !definedTopLevelFns.has(cleanG)) {
        missingSymbols.push(`window.${cleanG}`);
      }
    }
  }

  // Detect calls to defined custom namespaces (e.g. AppDB.saveItem(...)) where the method doesn't exist
  for (const [ns, members] of definedNamespaces.entries()) {
    if (KNOWN_BROWSER_GLOBALS.has(ns) || members.size === 0) continue;
    const callRegex = new RegExp(`\\b(?:window\\.)?${ns}\\.([A-Za-z_$][\\w$]*)\\s*\\(`, 'g');
    for (const m of combinedJs.matchAll(callRegex)) {
      const member = m[1];
      if (!members.has(member)) {
        const sym = `${ns}.${member}`;
        if (!missingSymbols.includes(sym)) missingSymbols.push(sym);
      }
    }
  }

  // 5. Silent JS syntax pre-check on classic non-module scripts (zero extra AI calls)
  for (const fp of jsFiles) {
    const rawJs = nextFiles[fp] || '';
    if (!rawJs.trim() || /\b(?:import|export)\s+(?:default|type|\{|\*|[A-Za-z_$])/m.test(rawJs)) {
      continue;
    }
    try {
      new Function(rawJs);
    } catch {
      let trimmedJs = rawJs.trimEnd();
      let repaired = false;
      for (let attempt = 0; attempt < 5; attempt++) {
        const lastNl = trimmedJs.lastIndexOf('\n');
        if (lastNl <= 0) break;
        trimmedJs = trimmedJs.slice(0, lastNl).trimEnd();
        try {
          new Function(trimmedJs);
          nextFiles[fp] = trimmedJs;
          fixesApplied.push(`Auto-trimmed trailing syntax error in ${fp}`);
          repaired = true;
          break;
        } catch {
          // continue trimming up to 5 trailing lines
        }
      }
      if (!repaired) {
        missingSymbols.push(`SyntaxError check (${fp})`);
      }
    }
  }

  nextFiles['index.html'] = html;

  if (fixesApplied.length > 0) {
    callbacks?.onActivity?.({
      kind: 'heal',
      text: `🔧 Quick Verifier auto-patched ${fixesApplied.length} mismatch${fixesApplied.length === 1 ? '' : 'es'}: ${fixesApplied[0]}`,
    });
  } else if (missingSymbols.length === 0) {
    callbacks?.onActivity?.({
      kind: 'heal',
      text: `✅ Cross-File Symbol, Syntax & DOM ID Verifier passed (${htmlDefinedIds.size} IDs, ${jsFiles.length} JS modules)`,
    });
  }

  return { files: nextFiles, fixesApplied, missingSymbols };
}

function applyReactHookAutoImports(
  files: VirtualFiles,
  callbacks?: AiRequestCallbacks
): VirtualFiles {
  const next: VirtualFiles = {};
  const autoFixedFiles: string[] = [];
  for (const [filePath, source] of Object.entries(files)) {
    if (/\.(tsx|jsx)$/i.test(filePath) && typeof source === 'string') {
      const guarded = ensureReactHookImports(source);
      if (guarded !== source) {
        autoFixedFiles.push(filePath);
      }
      next[filePath] = guarded;
    } else {
      next[filePath] = source;
    }
  }
  if (autoFixedFiles.length > 0) {
    callbacks?.onActivity?.({
      kind: 'heal',
      text: `0ms Hook Guard auto-imported React hooks in ${autoFixedFiles.join(', ')}`,
    });
  }
  return next;
}

// ---------------------------------------------------------------------------
// Step-1 Spec Planner (via OpenRouter OAuth PKCE Free Waterfall)
// ---------------------------------------------------------------------------

export async function planUserRequest(
  prompt: string,
  existingAppSummary?: string,
  callbacks?: AiRequestCallbacks,
  creationType?: CreationType
): Promise<string | null> {
  const signal = callbacks?.signal;
  throwIfAborted(signal);
  const trimmedPrompt = prompt.trim();
  if (!trimmedPrompt) return null;

  callbacks?.onStepPhase?.('design', '🧠 Architecting exact feature plan...');
  callbacks?.onStatus?.('🧠 Architecting exact feature plan...');
  callbacks?.onActivity?.({ kind: 'plan', text: '🧠 Architecting exact feature plan...' });

  const isGame = creationType === 'game';
  const plannerSystem = `You are a Principal Frontend & ${isGame ? 'Game Engine' : 'Browser API'} Architect planning a single-file React 18 + TypeScript ${isGame ? 'game' : 'web app'} inside App.tsx.
Expand the user's request into a strict 4-to-6 bullet feature checklist before coding.
Every bullet MUST specify:
- Exact browser/rendering/Web APIs required (${isGame ? 'Three.js/Phaser/Canvas 60fps loop, dynamic lighting, glowing particles, WASD/Arrow + Mouse controls, Web Audio API SFX, localStorage high scores' : '<input type="file">, navigator.mediaDevices.getUserMedia, <canvas>, Recharts/Lucide, localStorage, etc. as needed'}).
- Exact UI buttons, HUD/controls, inputs, and visible labels.
- Exact React state hooks (useState/useRef/useEffect) and updates triggered by user actions.
- Explicit instruction NOT to delete existing features${existingAppSummary ? ' from the current app summary' : ''} and to keep everything inside one clean multi-line App.tsx file.
Return ONLY 4 to 6 concise bullet lines (- ...), no code fences, under 950 characters.`;

  const boundedSummary = existingAppSummary ? existingAppSummary.trim().slice(0, 1200) : '';
  const plannerUser = boundedSummary
    ? `CURRENT APP SUMMARY:\n${boundedSummary}\n\nUSER REQUEST:\n${trimmedPrompt.slice(0, 900)}`
    : `USER REQUEST:\n${trimmedPrompt.slice(0, 1400)}`;

  try {
    const { text } = await callServerChatProxy(
      [
        { role: 'system', content: plannerSystem },
        { role: 'user', content: plannerUser },
      ],
      {
        signal: callbacks?.signal,
        onStatus: callbacks?.onStatus,
        onActivity: callbacks?.onActivity,
        onStepPhase: callbacks?.onStepPhase,
      },
      {
        maxTokens: 650,
        timeoutMs: 20000,
        modeHint: 'plan',
        purpose: 'plan',
      }
    );

    const cleaned = unwrapOpenAiPayload(text)
      .replace(/^```[a-zA-Z]*\n?/i, '')
      .replace(/\n?```$/i, '')
      .trim();

    if (cleaned && !isGatewaySiteHtmlShell(cleaned)) {
      const bounded = cleaned.slice(0, 1100);
      callbacks?.onActivity?.({
        kind: 'plan',
        text: '📋 Blueprint ready — passing exact feature checklist to builder...',
        detail: bounded.split('\n').slice(0, 4).join('\n'),
      });
      return bounded;
    }
    return null;
  } catch (err) {
    if (isAbortError(err, signal)) throw new GenerationCancelledError();
    if (
      err instanceof ChatApiError &&
      (err.status === 400 || err.status === 401 || err.status === 403 || err.status === 429)
    ) {
      throw err;
    }
    return null;
  }
}

// ---------------------------------------------------------------------------
// Step-2 Builder & Incremental File Editor (via OpenRouter OAuth PKCE Waterfall)
// ---------------------------------------------------------------------------

export async function generateCode(
  prompt: string,
  creationType: CreationType,
  existingCode?: string,
  recentPrompts?: string[],
  callbacks?: AiRequestCallbacks,
  existingFiles?: VirtualFiles,
  attachments?: PromptAttachment[],
  contextOptions?: GenerateCodeContextOptions
): Promise<GenerateCodeResult> {
  try {
    throwIfAborted(callbacks?.signal);
    const storedLang =
      typeof localStorage !== 'undefined' ? localStorage.getItem('endlock_lang') : null;
    const resolvedLang: LanguageCode = isSupportedLanguage(storedLang)
      ? storedLang
      : DEFAULT_LANGUAGE;
    const langOption = getLanguageOption(resolvedLang);
    const suggestionsLangHint = `SMART NEXT-STEP CHIPS (MANDATORY LAST LINE): At the very end of your response (outside/after all files), append ONE hidden comment line in ${langOption.label} (${langOption.nativeLabel}): // SUGGESTIONS: ["Idea 1", "Idea 2", "Idea 3"]`;
    const activeVibePreset = getBrandVibeById(contextOptions?.activeVibe);

    const hasVirtualFiles = Boolean(existingFiles && Object.keys(existingFiles).length > 0);
    const hasAppEntry = hasVirtualFiles
      ? hasEntryFile(existingFiles)
      : Boolean(existingCode && existingCode.trim());

    // FOLLOW-UP / INCREMENTAL FILE EDIT FLOW
    if (hasAppEntry && (hasVirtualFiles || existingCode)) {
      const filesToEdit: VirtualFiles = hasVirtualFiles
        ? existingFiles!
        : { 'index.html': existingCode! };
      const existingLooksLikeGame = Boolean(
        filesToEdit['components/GameCanvas.tsx'] ||
          filesToEdit['utils/physics.ts'] ||
          /phaser|THREE\.|RAPIER|#game-container/i.test(
            existingCode || Object.values(filesToEdit).join('\n')
          )
      );
      const effectiveEditType: CreationType = existingLooksLikeGame ? 'game' : 'app';

      const isHtmlOnlyProject =
        isVanillaHtmlProject(filesToEdit) ||
        Boolean(filesToEdit['index.html'] && !filesToEdit['App.tsx'] && !filesToEdit['src/App.tsx']);

      const surgicalContext = buildSurgicalFileContext(
        filesToEdit,
        prompt,
        contextOptions?.activeFilePath,
        contextOptions?.selectedTarget
      );

      callbacks?.onStepPhase?.(
        'inspect',
        surgicalContext.isSurgical
          ? `Surgical target (${surgicalContext.fullFiles.join(', ')})`
          : `${Object.keys(filesToEdit).length} file(s)`
      );
      callbacks?.onActivity?.({
        kind: 'plan',
        text: surgicalContext.isSurgical
          ? `🎯 Surgical prompting: sending ${surgicalContext.fullFiles.join(', ')} + ${Object.keys(filesToEdit).length}-file map`
          : `🔍 Inspecting ${Object.keys(filesToEdit).length} file(s) for incremental diff patch...`,
      });

      const wantsSharedDb = SHARED_CLOUD_DB_INTENT_REGEX.test(prompt);
      const wantsSupabase = SUPABASE_INTENT_REGEX.test(prompt);
      const wants3DEdit = is3DGamePrompt(prompt, filesToEdit);

      const cleanReferenceRule =
        'CLEAN REFERENCE REMOVAL (CRITICAL — ZERO ReferenceError): Whenever a SEARCH/REPLACE patch removes, renames, or replaces any UI element, modal (such as an authScreen modal), helper function, or variable, you MUST ALSO remove or update EVERY reference, DOM query (getElementById/querySelector), and event listener referencing that removed element or variable across all files so ReferenceError: X is not defined NEVER happens.';

      const editSystem = isHtmlOnlyProject
        ? `You are performing a FAST SURGICAL DIFF EDIT on an existing modular HTML/CSS/JS ${effectiveEditType} project (${Object.keys(filesToEdit).join(', ')}).
DIFF-BASED PATCH FORMAT (DEFAULT — 5X FASTER):
- For every file you need to edit, wrap ONLY targeted Search/Replace patch blocks inside ===FILE: path=== (e.g. ===FILE: app.js=== or ===FILE: index.html=== or ===FILE: styles.css===):
  <<<<<<< SEARCH
  exact existing lines to replace (include 2-3 surrounding context lines verbatim)
  =======
  new updated lines
  >>>>>>> REPLACE
- Only output files you are changing. Never rewrite unchanged code! (If creating a brand-new file that doesn't exist yet, output its full content under ===FILE: newfile===.)
SURGICAL PRESERVATION & CLEANUP RULES:
1. Preserve ALL existing working features, \`window.GAME_CONFIG\`, HTML element IDs, CSS classes, \`localStorage\` / \`window.EndlockDB\` keys, and event listeners unless explicitly asked to remove or replace them.
2. ${cleanReferenceRule}
3. Keep Pure Vanilla JS in \`app.js\` and \`<script>\` (zero TypeScript syntax like \`as Type\`, \`: string\`, or \`!.\`).
4. Keep generous spacing (\`p-6\`, \`gap-6\`), crisp \`border-white/10\` (dark) / \`border-slate-200/80\` (light) depth, realistic domain copy (never 'Lorem ipsum' or 'Item 1'), and leverage pre-injected \`window.UIHelper\` (toast, modal, chart, exportCSV) & \`window.AppHelper\` (router, authModal) when adding charts, notifications, CSV exports, multi-page views, or login.
5. If the edit adds shared/multi-user persistence, use \`await window.EndlockDB?.get(key)\` and \`await window.EndlockDB?.set(key, value)\`.
6. If the edit asks for Supabase/auth, load \`https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2\` and wire \`window.supabase.createClient()\`.
7. ${suggestionsLangHint}`
        : `You are a friendly AI Co-Builder performing a FAST SURGICAL DIFF EDIT on an existing ${effectiveEditType} project.
DIFF-BASED PATCH FORMAT (DEFAULT — 5X FASTER):
- Inside <<<FILE: path/to/file.tsx>>> ... <<<END_FILE>>>, output targeted Search/Replace patch blocks instead of rewriting the whole file:
  <<<<<<< SEARCH
  exact existing lines to replace (include 2-3 surrounding context lines verbatim)
  =======
  new updated lines
  >>>>>>> REPLACE
- ${cleanReferenceRule}
- Keep ALL data, components, and logic inside the existing file structure, preserving all existing working features, IDs, controls, callbacks, and state. Keep any short reply inside <<<REPLY>>> ... <<<END_REPLY>>>.
- ${suggestionsLangHint}`;

      const contextParts: string[] = [];
      if (recentPrompts && recentPrompts.length > 0) {
        contextParts.push(`Recent requests: ${recentPrompts.slice(-2).join(' -> ')}`);
      }
      const attachmentText = formatAttachmentsText(attachments);
      if (attachmentText) {
        contextParts.push(attachmentText);
      }
      contextParts.push(surgicalContext.contextText);
      const targetedHints: string[] = [
        'DIFF PATCH REMINDER: Copy the <<<<<<< SEARCH block verbatim from the current codebase above so every line matches accurately; change only what is needed for this request, and if you delete or rename any modal/DOM element/variable (e.g. authScreen), remove ALL dangling references and event listeners to it across every file.',
      ];
      if (wants3DEdit) {
        targetedHints.push(
          'REAL 3D THREE.JS REQUIREMENT: Keep/use Three.js (https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js) in index.html, real THREE.Scene + THREE.PerspectiveCamera + THREE.WebGLRenderer + AmbientLight/DirectionalLight + window.AssetHelper.setSkybox(\'cyberpunk\' | \'sunset\' | \'space\' | \'desert\' | \'forest\') + window.AssetHelper (createLowPolyTerrain, createCar, createTree, createCharacter), window.SoundHelper.play(...), window.ControlHelper.attachThirdPerson(...), window.JuiceHelper, and window.GameHelper—NEVER replace 3D with a flat 2D <canvas> triangle.'
        );
      }
      if (activeVibePreset) {
        targetedHints.push(activeVibePreset.promptInstruction);
      }
      if (wantsSharedDb) {
        targetedHints.push(
          'SHARED CLOUD DB: Persist shared cross-visitor state using pre-injected await window.EndlockDB?.get(key) and await window.EndlockDB?.set(key, value).'
        );
      }
      if (wantsSupabase) {
        targetedHints.push(
          'AUTO-SUPABASE CONNECTOR: Wire @supabase/supabase-js@2 CDN + a clean Database Settings (Supabase) button & modal (URL + masked Anon Key saved in localStorage + "Get Free Supabase Project →" link to https://supabase.com).'
        );
      }
      contextParts.push(`${targetedHints.join('\n')}\n\n${suggestionsLangHint}\n\nUser edit request: ${prompt}`);

      const wrappedEditCallbacks = wrapCallbacksWithFileActivity(callbacks, 'patch');
      const { text: raw } = await callServerChatProxy(
        [
          { role: 'system', content: editSystem },
          {
            role: 'user',
            content: buildMultimodalUserContent(contextParts.join('\n\n'), attachments),
          },
        ],
        wrappedEditCallbacks,
        { maxTokens: 16000, timeoutMs: 240000, modeHint: 'edit', purpose: 'edit' }
      );
      callbacks?.onStatus?.('');
      callbacks?.onStepPhase?.('write', 'Patching files');

      const { cleaned: rawWithoutPlan } = extractPlanFromStream(raw);
      const { cleaned: rawWithoutSuggestions, suggestions: editSuggestions } =
        extractAndStripSuggestions(rawWithoutPlan);
      let activeSuggestions = editSuggestions;
      const parsed = parseAiVirtualOutput(rawWithoutSuggestions);
      const { extractedReply } = parsed;

      let diffMatchFailed = false;
      let danglingRemovedSymbols: string[] = [];

      if (parsed.foundAnyBlock) {
        const merged: VirtualFiles = { ...filesToEdit };
        const changedPaths: string[] = [];

        for (const delPath of parsed.deleted) {
          delete merged[delPath];
        }

        for (const [filePath, blockContent] of Object.entries(parsed.files)) {
          if (containsDiffMarkers(blockContent)) {
            if (merged[filePath]) {
              const patchRes = applySearchReplacePatches(merged[filePath], blockContent);
              if (patchRes.allMatched && patchRes.updated !== null) {
                merged[filePath] = patchRes.updated;
                changedPaths.push(filePath);
              } else {
                diffMatchFailed = true;
              }
            } else {
              diffMatchFailed = true;
            }
          } else {
            merged[filePath] = blockContent;
            changedPaths.push(filePath);
          }
        }

        if (!diffMatchFailed && (changedPaths.length > 0 || parsed.deleted.length > 0)) {
          danglingRemovedSymbols = findDanglingRemovedSymbols(
            filesToEdit,
            merged,
            rawWithoutSuggestions
          );
          if (danglingRemovedSymbols.length > 0) {
            diffMatchFailed = true;
          }
        }

        if (!diffMatchFailed && (changedPaths.length > 0 || parsed.deleted.length > 0)) {
          callbacks?.onStepPhase?.('verify', 'Assembling & verifying symbols');
          const sanitizedMerged = finalizeExtractedFiles(
            applyReactHookAutoImports(sanitizeVirtualFiles(merged, effectiveEditType), callbacks)
          );
          const assembled = assembleProjectFiles(sanitizedMerged, {
            callbacks,
            creationType: effectiveEditType,
          });
          const cleanFiles = assembled.files;
          const rawBundled = bundleVirtualFiles(cleanFiles, effectiveEditType);
          const bundled =
            !isReactVirtualProject(cleanFiles) ? preFlightSanitizeHtml(rawBundled) : rawBundled;
          for (const fp of changedPaths) {
            callbacks?.onActivity?.({ kind: 'file', filePath: fp, text: `Patched ${fp}` });
          }
          callbacks?.onStepPhase?.('done');
          const baseReply =
            (extractedReply ? extractAndStripSuggestions(extractedReply).cleaned : '') ||
            buildFallbackCoBuilderReply(prompt, effectiveEditType, bundled, true, changedPaths);
          return {
            code: bundled,
            files: cleanFiles,
            effectiveType: effectiveEditType,
            codeChanged: true,
            reply: baseReply,
            suggestions: activeSuggestions,
          };
        }
      }

      const cleaned = stripCodeFences(rawWithoutSuggestions);
      if (!diffMatchFailed && containsDiffMarkers(cleaned)) {
        const candidateKeys = ['app.js', 'index.html', 'styles.css', 'App.tsx', ...Object.keys(filesToEdit)];
        const uniqueKeys = [...new Set(candidateKeys)].filter(k => Boolean(filesToEdit[k]));
        let appliedKey: string | null = null;
        let appliedSource: string | null = null;

        for (const k of uniqueKeys) {
          const patchRes = applySearchReplacePatches(filesToEdit[k], cleaned);
          if (patchRes.allMatched && patchRes.updated !== null) {
            appliedKey = k;
            appliedSource = patchRes.updated;
            break;
          }
        }

        if (appliedKey && appliedSource !== null) {
          const candidateMerged = { ...filesToEdit, [appliedKey]: appliedSource };
          const dangling = findDanglingRemovedSymbols(filesToEdit, candidateMerged, cleaned);
          if (dangling.length > 0) {
            danglingRemovedSymbols = dangling;
            diffMatchFailed = true;
          } else {
            callbacks?.onStepPhase?.('verify', 'Sanitizing & bundling project');
            const cleanFiles = finalizeExtractedFiles(
              applyReactHookAutoImports(
                sanitizeVirtualFiles(candidateMerged, effectiveEditType),
                callbacks
              )
            );
            const rawBundled = bundleVirtualFiles(cleanFiles, effectiveEditType);
            const bundled =
              !isReactVirtualProject(cleanFiles) ? preFlightSanitizeHtml(rawBundled) : rawBundled;
            callbacks?.onActivity?.({
              kind: 'file',
              filePath: appliedKey,
              text: `Patched ${appliedKey}`,
            });
            callbacks?.onStepPhase?.('done');
            const baseReply =
              (extractedReply ? extractAndStripSuggestions(extractedReply).cleaned : '') ||
              buildFallbackCoBuilderReply(prompt, effectiveEditType, bundled, true, [appliedKey]);
            return {
              code: bundled,
              files: cleanFiles,
              effectiveType: effectiveEditType,
              codeChanged: true,
              reply: baseReply,
              suggestions: activeSuggestions,
            };
          }
        } else {
          diffMatchFailed = true;
        }
      }

      // Automatic fallback to full-file replacement whenever a SEARCH/REPLACE block failed to match or left dangling references
      if (diffMatchFailed) {
        callbacks?.onActivity?.({
          kind: 'info',
          text:
            danglingRemovedSymbols.length > 0
              ? `🧹 Detected removed symbol reference (${danglingRemovedSymbols.join(', ')}) — cleaning references safely...`
              : '🔄 Diff search block missed exact lines — falling back to full-file replacement...',
        });
        callbacks?.onStreamChunk?.('');
        const danglingNote =
          danglingRemovedSymbols.length > 0
            ? ` CRITICAL: Previous patch removed ${danglingRemovedSymbols.join(', ')}, leaving dangling references. Remove EVERY remaining call, DOM query, and event listener referencing ${danglingRemovedSymbols.join(', ')} so zero ReferenceError occurs.`
            : '';
        const fullFileSystem = isHtmlOnlyProject
          ? `You are performing a SURGICAL FOLLOW-UP EDIT on an existing HTML/CSS/JS ${effectiveEditType} project (${Object.keys(filesToEdit).join(', ')}).
Output COMPLETE, FULL updated files from start to finish using ===FILE: index.html===, ===FILE: styles.css===, and ===FILE: app.js=== (or complete <!DOCTYPE html>...</html>). NEVER output <<<<<<< SEARCH or partial diff blocks! Preserve all existing working features, IDs, \`window.GAME_CONFIG\`, and event listeners, and remove ALL dangling references/listeners whenever any UI element or variable is deleted.${danglingNote} ${suggestionsLangHint}`
          : `Output the COMPLETE, FULL updated file content from start to finish inside <<<FILE: App.tsx>>> ... <<<END_FILE>>>. NEVER output <<<<<<< SEARCH or partial diff blocks! Preserve all existing features and IDs, and remove ALL dangling references whenever an element or variable is deleted.${danglingNote} ${suggestionsLangHint}`;

        const fallbackRes = await callServerChatProxy(
          [
            { role: 'system', content: fullFileSystem },
            {
              role: 'user',
              content: buildMultimodalUserContent(
                `CURRENT VIRTUAL CODEBASE:\n${formatVirtualFilesForPrompt(filesToEdit)}\n\nApply this edit cleanly using COMPLETE updated files (no diff markers, and zero dangling references to removed elements/variables):${danglingNote}\n${prompt}`,
                attachments
              ),
            },
          ],
          wrappedEditCallbacks,
          { maxTokens: 16000, timeoutMs: 240000, modeHint: 'edit', purpose: 'heal' }
        );
        const { cleaned: fallbackCleanRaw, suggestions: fallbackSuggestions } =
          extractAndStripSuggestions(fallbackRes.text);
        if (fallbackSuggestions.length > 0) {
          activeSuggestions = fallbackSuggestions;
        }
        const fullExtract = extractProjectFilesSmart(fallbackCleanRaw);
        const hasDiffInFull = Object.values(fullExtract.files).some(v => containsDiffMarkers(v));
        if (fullExtract.hasRunnableEntry && !hasDiffInFull) {
          callbacks?.onStepPhase?.('verify', 'Sanitizing & bundling project');
          const mergedFull = { ...filesToEdit, ...fullExtract.files };
          const cleanFiles = finalizeExtractedFiles(
            applyReactHookAutoImports(sanitizeVirtualFiles(mergedFull, effectiveEditType), callbacks)
          );
          const rawBundled = bundleVirtualFiles(cleanFiles, effectiveEditType);
          const bundled =
            !isReactVirtualProject(cleanFiles) ? preFlightSanitizeHtml(rawBundled) : rawBundled;
          const editedPaths = Object.keys(fullExtract.files);
          for (const fp of editedPaths) {
            callbacks?.onActivity?.({ kind: 'file', filePath: fp, text: `Patched ${fp}` });
          }
          callbacks?.onStepPhase?.('done');
          const baseReply =
            (fullExtract.extractedReply
              ? extractAndStripSuggestions(fullExtract.extractedReply).cleaned
              : '') ||
            buildFallbackCoBuilderReply(prompt, effectiveEditType, bundled, true, editedPaths);
          return {
            code: bundled,
            files: cleanFiles,
            effectiveType: effectiveEditType,
            codeChanged: true,
            reply: baseReply,
            suggestions: activeSuggestions,
          };
        }
      }

      const fallbackEditExtract = extractProjectFilesSmart(rawWithoutSuggestions);
      if (fallbackEditExtract.hasRunnableEntry) {
        const hasDiffLeak = Object.values(fallbackEditExtract.files).some(v =>
          containsDiffMarkers(v)
        );
        const invalidHtmlOnly =
          isHtmlOnlyProject &&
          (!fallbackEditExtract.files['index.html'] ||
            !isCompleteHtmlDocument(fallbackEditExtract.files['index.html']));
        if (!hasDiffLeak && !invalidHtmlOnly) {
          callbacks?.onStepPhase?.('verify', 'Sanitizing & bundling project');
          const merged = { ...filesToEdit, ...fallbackEditExtract.files };
          const cleanFiles = finalizeExtractedFiles(
            applyReactHookAutoImports(sanitizeVirtualFiles(merged, effectiveEditType), callbacks)
          );
          const rawBundled = bundleVirtualFiles(cleanFiles, effectiveEditType);
          const bundled =
            !isReactVirtualProject(cleanFiles) ? preFlightSanitizeHtml(rawBundled) : rawBundled;
          if (!containsDiffMarkers(bundled)) {
            const editedPaths = Object.keys(fallbackEditExtract.files);
            for (const fp of editedPaths) {
              callbacks?.onActivity?.({ kind: 'file', filePath: fp, text: `Patched ${fp}` });
            }
            callbacks?.onStepPhase?.('done');
            const baseReply =
              (fallbackEditExtract.extractedReply
                ? extractAndStripSuggestions(fallbackEditExtract.extractedReply).cleaned
                : '') ||
              buildFallbackCoBuilderReply(prompt, effectiveEditType, bundled, true, editedPaths);
            return {
              code: bundled,
              files: cleanFiles,
              effectiveType: effectiveEditType,
              codeChanged: true,
              reply: baseReply,
              suggestions: activeSuggestions,
            };
          }
        }
      }

      if (extractedReply && !containsDiffMarkers(extractedReply)) {
        callbacks?.onStepPhase?.('done');
        return {
          code: existingCode || bundleVirtualFiles(filesToEdit, effectiveEditType),
          files: filesToEdit,
          codeChanged: false,
          reply: extractAndStripSuggestions(extractedReply).cleaned,
          suggestions: activeSuggestions,
        };
      }

      if (
        cleaned &&
        !containsDiffMarkers(cleaned) &&
        !cleaned.includes('<<<SEARCH') &&
        !cleaned.includes('<script')
      ) {
        callbacks?.onStepPhase?.('done');
        return {
          code: existingCode || bundleVirtualFiles(filesToEdit, effectiveEditType),
          files: filesToEdit,
          codeChanged: false,
          reply: cleaned,
          suggestions: activeSuggestions,
        };
      }

      return {
        code: '',
        reply: '',
        error: 'The AI returned a partial diff instead of a complete file. Please try again.',
      };
    }

    // SINGLE-PASS FAST STREAMING BUILD MODE
    const effectiveType = resolveEffectiveCreationType(prompt, creationType);
    const isGame = effectiveType === 'game';

    // Pause once with a quick clarifying question when the initial brief is genuinely vague
    if (
      !contextOptions?.skipClarification &&
      !hasAppEntry &&
      !(attachments && attachments.length > 0) &&
      isPromptLikelyVague(prompt)
    ) {
      callbacks?.onStepPhase?.('inspect', 'Checking brief clarity');
      callbacks?.onStatus?.('Thinking through the best direction...');
      const clarifying = await requestClarifyingQuestion(
        prompt,
        effectiveType,
        langOption,
        callbacks?.signal
      );
      if (clarifying) {
        callbacks?.onStatus?.('');
        callbacks?.onStepPhase?.('done');
        return {
          code: '',
          reply: clarifying.question,
          codeChanged: false,
          effectiveType,
          clarifyingQuestion: clarifying,
        };
      }
    }

    callbacks?.onStepPhase?.('inspect', isGame ? 'Game pipeline' : 'Single-pass web app pipeline');
    const buildStepText = isGame
      ? '⚡ Streaming fast 60fps HTML/CSS/JS game...'
      : '⚡ Streaming fast SaaS HTML/CSS/JS app...';
    callbacks?.onStatus?.(buildStepText);
    callbacks?.onActivity?.({ kind: 'plan', text: buildStepText });

    const wantsSharedDbBuild = SHARED_CLOUD_DB_INTENT_REGEX.test(prompt);
    const wantsMultiplayerBuild = MULTIPLAYER_INTENT_REGEX.test(prompt);
    const wantsSupabaseBuild = SUPABASE_INTENT_REGEX.test(prompt);
    const wantsSaasUiHelper = !isGame && SAAS_UIHELPER_INTENT_REGEX.test(prompt);
    const wantsMultiPageRouter = !isGame && MULTIPAGE_ROUTER_INTENT_REGEX.test(prompt);
    const wantsExplicitAuth = EXPLICIT_AUTH_INTENT_REGEX.test(prompt);
    const wants3DGame = isGame && is3DGamePrompt(prompt);
    const hasImageAttachment = Boolean(
      attachments?.some(a => a.kind === 'image' || /^image\//i.test(a.mimeType || ''))
    );
    const needs3DBlueprint = wants3DGame || ((isGame || is3DGamePrompt(prompt)) && hasImageAttachment);
    const extraBuildHints: string[] = [];
    extraBuildHints.push(
      buildMandatoryToolSequenceDirective(prompt, effectiveType, Boolean(attachments?.length))
    );
    if (needs3DBlueprint) {
      extraBuildHints.push(
        `MANDATORY REFERENCE-FIRST 3D ARCHITECTURAL BLUEPRINT (OUTPUT BEFORE ===FILE: index.html===):
Emit a concise 3-bullet <blueprint3d> block labeled 📐 3D Blueprint analyzing ${hasImageAttachment ? 'the attached reference image and ' : ''}this exact genre/topic:
<blueprint3d>
📐 3D Blueprint:
- Architecture, proportions & map landmarks (exact multi-part forms, curved/stepped structures, no flat primitive boxes)
- Hero/character silhouettes & custom Three.js geometry (THREE.LatheGeometry, THREE.ExtrudeGeometry, THREE.TubeGeometry, articulated groups)
- Harmonious TextureHelper palette ('cyberpunk' | 'twilight' | 'emerald' | 'desert'), tiled procedural materials, and EffectsHelper.applyStudioLighting mood (strictly ban harsh unshaded #FF0000/#0000FF primaries)
</blueprint3d>`
      );
    }
    if (isGame) {
      extraBuildHints.push(
        `COMPACT MASTER GAME DIRECTORY (USE MATCHING GENRE HELPER + KEEP CODE CLEAN UNDER ~450 LINES):
- Core Engine: TextureHelper (get('turf'|'asphalt'|'neon_grid'|'brick'|'wood'|'metal'|'stone', palette), getMaterial, getPalette), AssetHelper (createArena, createLowPolyTerrain, createCar, createTree, createCharacter, animateCharacter(mesh,state,dt), setSkybox('cyberpunk'|'twilight'|'emerald'|'desert')), EffectsHelper (applyStudioLighting(scene,renderer,{palette}), addBloom, spawnParticles), JuiceHelper (shake, hitStop, squash, floatingText), SoundHelper (play('laser'|'explosion'|'coin'|'jump'|'hit'|'win')), ControlHelper (attachThirdPerson, attachFirstPerson), GameHelper (initTitleOverlay({title,subtitle,controls,onPlay,camera}), setScore, setHealth, initMiniMap, updateMiniMap, gameOver, showToast), GameMaster (init({ onTwist }) — 15s live AI Chaos Director), PeerHelper (host, join, sync), FileHelper (getUrl, readText, readJson, readCsv, loadAudio, loadImage from window.CREATOR_FILES), GAME_CONFIG.
- Combat / Shooter / Stealth / Royale: CombatHelper (initCrosshair, shoot, attachHealthBar, createShrinkingZone, meleeCombo, checkStealthCone).
- Platformer / Obby / Runner / Grapple: PlatformerHelper (createController with coyoteMs+jumpBufferMs+doubleJump, createCheckpoint, createRunnerTrack, attachGrapple).
- Racing / Stunt / Flight / Derby: VehicleHelper (createCarPhysics, createFlightPhysics, createDestructibleArena).
- Tower Defense / RTS / Tactics / Auto-Chess: StrategyHelper (createGrid with A* findPath, createTowerManager, createSquadController, createAutoChessBoard).
- RPG / Roguelike / Quest / Story: StoryHelper (say, close, createInventory, showRoguelikeCards).
- Voxel / Open World / Survival / Destruction: VoxelHelper (createWorld, placeBlock, removeBlock, raycastTarget, initHotbar) & WorldHelper (createOpenWorld, bindVehicleToggle, addWaypoint, updateDayNight, createSurvivalMeters, createPhysicsRagdollOrJoints).
- Puzzle / Match-3 / 2048 / Tetris / Maze: PuzzleHelper (createTileGrid, createFallingBoard, createSlingshot, generateMaze).
- Tycoon / Idle / City / Farm: TycoonHelper (createEconomy, formatNumber, createZoneGrid).
- Sports / Rhythm / Board & Party: SportsHelper (createCompleteMatch, createStadium, createBall, kick, updateGoalkeeper, initMatchHUD), RhythmHelper (createLanes), PartyHelper (createBoardOrDeck).
- AAA STANDARD: Combine lighting + skybox + TextureHelper materials + terrain/map + particles + sound + juice + smooth camera + HUD + live rotating 3D title overlay cleanly under ~450 lines.`
      );
    }
    if (wants3DGame) {
      extraBuildHints.push(
        `MANDATORY REAL 3D THREE.JS + BUILT-IN GAME HELPERS ARCHITECTURE (NON-NEGOTIABLE):
- index.html MUST include \`<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script>\` inside \`<head>\` BEFORE your deferred game scripts.
- app.js MUST instantiate a real \`new THREE.Scene()\`, \`new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000)\`, \`new THREE.WebGLRenderer({ antialias: true })\` sized to the full viewport, call \`window.AssetHelper.setSkybox(scene, 'cyberpunk' | 'twilight' | 'emerald' | 'desert')\` and \`window.EffectsHelper.applyStudioLighting(scene, renderer, { palette })\` (ACESFilmicToneMapping, PCFSoftShadowMap, 3-point key/hemi/rim rig, depth fog), and set \`window.THREE = THREE;\`.
- MUST build the 3D world using procedural PBR textures, sculpted Three.js geometry (\`LatheGeometry\`, \`ExtrudeGeometry\`, \`TubeGeometry\`, multi-part articulated groups), and the pre-injected helpers (NEVER harsh unshaded \`#FF0000\`/\`#0000FF\` primaries or flat primitive boxes):
  * \`window.TextureHelper.get('turf' | 'asphalt' | 'neon_grid' | 'brick' | 'wood' | 'metal' | 'stone', 'cyberpunk' | 'twilight' | 'emerald' | 'desert')\` and \`getMaterial(type, palette, opts)\`
  * \`window.EffectsHelper.applyStudioLighting(scene, renderer, { palette })\`
  * \`window.GameHelper.initTitleOverlay({ title, subtitle, controls, onPlay, camera })\` — glassmorphic title overlay floating over a live orbiting 3D camera sweep until \`PLAY\` is clicked (skipped only when using \`SportsHelper.createCompleteMatch\`, which creates its own rotating stadium title overlay).
  * \`window.AssetHelper\`: \`setSkybox\`, \`createArena(scene, { texture, palette, size })\`, \`createLowPolyTerrain\`, \`createCar(scene, { color })\`, \`createTree(scene, { x, z, scale })\`, \`createCharacter(scene, { color })\`, \`animateCharacter\`
  * \`window.ControlHelper.attachThirdPerson(camera, playerMesh, { speed, acceleration: 14, distance: 10, height: 3.5, bounds: 66 })\` (or \`attachFirstPerson(camera, playerObj, opts)\`)
  * \`window.GameHelper.initMiniMap({ size: 124, range: 75 })\` + \`updateMiniMap\`, \`setScore\`, \`setHealth\`, \`gameOver\`, \`showToast\`
  * \`window.SoundHelper.play('laser' | 'explosion' | 'coin' | 'jump' | 'hit' | 'win')\` & \`window.JuiceHelper.shake(intensity, durationMs)\`
- STRICTLY FORBIDDEN: NEVER fake a 3D game with a flat 2D \`<canvas>\` \`getContext('2d')\` triangle or 2D top-down shapes!`
      );
    }
    if (activeVibePreset) {
      extraBuildHints.push(activeVibePreset.promptInstruction);
    }
    if (!isGame) {
      extraBuildHints.push(
        `COMPACT MASTER 5-CATEGORY APP DIRECTORY (USE MATCHING APP HELPER + KEEP CODE CLEAN UNDER ~450 LINES, ZERO IDLE rAF LOOPS):
- Core: UIHelper (toast, modal, chart, exportCSV), AppHelper (router — NEVER call authModal unless login explicitly asked), DataHelper (save, getAll, remove, setUser, getUser), PeerHelper (host, join, sync), EndlockAI (ask), FileHelper (CREATOR_FILES).
- Business / CRM / Finance / Booking / Inventory: BusinessHelper (createKanban, createDataTable, createBookingCalendar, createInvoiceSummary).
- AI Tools / Study / Planners / Explainers: AIToolHelper (createGeneratorForm, createFlashcardsAndQuiz).
- Commerce / Storefront / QR Menu / Directory: CommerceHelper (createCart, createFilterCatalog).
- Productivity / Pomodoro / Habits / Markdown Wiki: ProductivityHelper (createPomodoro, createHabitGrid, createMarkdownViewer).
- Community / Chat / Polls / Leaderboard: CommunityHelper (createRealtimeChat, createPollAndLeaderboard).`
      );
    }
    if (wantsSaasUiHelper) {
      extraBuildHints.push(
        'PRE-INJECTED window.UIHelper (Chart.js IS ALREADY BUNDLED — NEVER REDECLARE): Use `window.UIHelper.chart(canvasId, { type, labels, data, label })` for analytics charts, `window.UIHelper.toast(msg, type)` for notifications, `window.UIHelper.modal({ title, content, onConfirm })` for dialogs, and `window.UIHelper.exportCSV(filename, rows)` for CSV export buttons.'
      );
    }
    if (wantsMultiPageRouter) {
      extraBuildHints.push(
        'PRE-INJECTED window.AppHelper (ROUTER ALREADY LOADED — NEVER REDECLARE): Use `window.AppHelper.router({ "/overview": renderOverview, ... })` (paired with `data-route="/overview"` or `href="#/overview"` nav links) for multi-page Back/Forward navigation.'
      );
    }
    if (!wantsExplicitAuth) {
      extraBuildHints.push(
        'OPEN STRAIGHT INTO LIVE WORKSPACE (NO FAKE LOGIN WALL): NEVER render a Sign-In, Login, or Email gate on startup—boot directly into the live, interactive app with realistic starter data immediately.'
      );
    } else if (!isGame) {
      extraBuildHints.push(
        'USER-REQUESTED AUTH FLOW: Use `window.AppHelper.authModal((user) => { ... })` persisted via `window.DataHelper.setUser()` for the Sign In / Sign Up flow requested by the user.'
      );
    }
    if (wantsSharedDbBuild) {
      extraBuildHints.push(
        'SHARED CLOUD DATABASE: Use the pre-injected global helper `await window.EndlockDB?.get(key)` and `await window.EndlockDB?.set(key, value)` (with initial seed data when null + localStorage mirror) so votes/scores/posts/shared items persist across visitors. Do NOT redeclare window.EndlockDB.'
      );
    }
    if (wantsMultiplayerBuild) {
      extraBuildHints.push(
        'P2P MULTIPLAYER (PeerJS ALREADY BUNDLED AS window.PeerHelper): Build a clean Host Room / Join 4-Letter Room Code lobby inside the game and wire real-time browser-to-browser state syncing directly to `const code = await window.PeerHelper.host()`, `await window.PeerHelper.join(code)`, and `window.PeerHelper.sync(myData, (remoteData) => { ... })` (plus optional local practice bot if solo). Do NOT redeclare window.PeerHelper or load external WebSocket servers.'
      );
    }
    if (wantsSupabaseBuild) {
      extraBuildHints.push(
        'AUTO-SUPABASE CONNECTOR: Load `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>` in index.html and include a Database Settings (Supabase) button + modal (Project URL + masked Anon Key in localStorage + clickable "Get Free Supabase Project →" link to https://supabase.com) wired to `window.supabase.createClient()`.'
      );
    }

    const attachmentText = formatAttachmentsText(attachments);
    const engineerSystem = isGame ? HIGH_GRAPHICS_GAME_SYSTEM_PROMPT : PRO_WEB_APP_SYSTEM_PROMPT;
    const gameVisualDesc = wants3DGame
      ? 'REAL 3D WebGL scene powered by Three.js (<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script> in index.html, new THREE.Scene(), new THREE.PerspectiveCamera(), new THREE.WebGLRenderer(), window.AssetHelper.setSkybox(\'cyberpunk\' | \'twilight\' | \'emerald\' | \'desert\'), window.EffectsHelper.applyStudioLighting(scene, renderer, { palette }), window.TextureHelper.get/getMaterial procedural textures, window.AssetHelper.createArena/createCharacter/createCar/createTree, window.GameHelper.initTitleOverlay live rotating 3D start screen, window.SoundHelper.play(...), window.ControlHelper.attachThirdPerson(...), and window.JuiceHelper — NEVER a flat 2D canvas triangle or harsh #FF0000/#0000FF boxes!)'
      : 'explicit canvas.width = window.innerWidth; canvas.height = window.innerHeight; + resize listener BEFORE spawning entities, active animated background + player preview on frame 1, reverse loops for (let i = arr.length - 1; i >= 0; i--), glowing procedural Canvas2D graphics';
    const baseUserPrompt = isGame
      ? `Build a complete, vibrant, immediately playable 60fps ${wants3DGame ? '3D Three.js WebGL' : 'HTML5'} game output in ONE response using ===FILE: index.html===, ===FILE: styles.css===, and ===FILE: app.js=== (complete <!DOCTYPE html>...</html> in index.html). Expose tunable gameplay constants at the top of app.js inside window.GAME_CONFIG = { speed: ..., jumpForce: ..., gravity: ..., spawnRate: ... } and read them dynamically from window.GAME_CONFIG inside the 60fps update loop. Include Google Fonts (Plus Jakarta Sans + Inter + Cairo), Tailwind CDN (<script src="https://cdn.tailwindcss.com"></script>), Lucide icons, cohesive dark/light tokens with 1px subtle borders and smooth transitions (never raw unstyled buttons, harsh #FF0000/#0000FF, or unpadded boxes), DOMContentLoaded + el?.addEventListener + event delegation, ${gameVisualDesc}, particle bursts, screen shake, zero-asset SFX via window.SoundHelper.play('laser' | 'explosion' | 'coin' | 'jump' | 'hit' | 'win'), ALL 3 simultaneous effortless control modes (smooth mouse/finger drag steering, Arrow keys + WASD + Spacebar with preventDefault, and hold-down pointerdown/pointerup touch buttons), strict pinned button zones (D-pad bottom-5 left-5, Action bottom-5 right-5, centered inset-0 Start/Restart modal, top-4 left-4 right-4 pointer-events-none HUD), and localStorage best score for: ${prompt}`
      : `Build a polished, zero-lag, production-grade responsive web app output in ONE response using ===FILE: index.html===, ===FILE: styles.css===, and ===FILE: app.js===. Include Google Fonts (Plus Jakarta Sans + Inter + Cairo for Arabic) and Tailwind CDN in index.html, generous spacing (p-6 / gap-6), crisp typography hierarchy, cohesive dark/light design tokens with 1px border-white/10 (dark) or border-slate-200/80 (light) glassmorphic depth (strictly NO raw unstyled HTML buttons, harsh #FF0000/#0000FF, or unpadded boxes), inline Lucide SVGs / window.lucide, realistic domain sample data (NEVER "Lorem ipsum" or "Item 1"), pre-injected window.UIHelper (toast, modal, chart, exportCSV) + window.AppHelper.router + window.DataHelper persistence (NEVER block entry with a fake login wall unless asked), every button/tab wired with smooth transitions, and DOMContentLoaded + el?.addEventListener + container event delegation for: ${prompt}`;
    extraBuildHints.push(suggestionsLangHint);
    const promptWithHints =
      extraBuildHints.length > 0
        ? `${baseUserPrompt}\n\n${extraBuildHints.join('\n')}`
        : baseUserPrompt;
    const engineerUserPrompt = attachmentText
      ? `${promptWithHints}\n\n${attachmentText}`
      : promptWithHints;

    const buildLocalCodeForgeFallbackResult = async (reasonNote?: string) => {
      callbacks?.onStepPhase?.('write', 'CodeForgeEngine local synthesis (<0.2s · 0 AI tokens)');
      const bp = BlueprintHelper.analyze(prompt, {
        mode: isGame ? 'game' : 'app',
        referenceSpec: null,
      });

      if (isGame) {
        try {
          const { runUnstoppablePipeline } = await import('@/services/unstoppableEngine');
          const built3d = await runUnstoppablePipeline({
            prompt,
            signal: callbacks?.signal,
            enableAiQaLoops: false,
          });
          callbacks?.onStepPhase?.('done');
          return {
            code: built3d.bundledHtml,
            files: built3d.files as unknown as VirtualFiles,
            effectiveType: 'game' as CreationType,
            codeChanged: true,
            reply: `Built 3D **${built3d.gdd.title}** locally with StudioKernel + CodeForgeEngine (${built3d.elapsedMs}ms · 0 AI tokens)${reasonNote ? ` — ${reasonNote}` : ''}.`,
            suggestions: ['Add more AI rivals & obstacles', 'Switch to night skyline lighting', 'Add Arabic HUD labels'],
          };
        } catch {
          // Fallback to compact compilation below only if dynamic import fails
        }
        const compiled = CodeForgeEngine.compileGame(bp);
        const escHtml = (s: string) =>
          String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
        const safeTitle = escHtml(bp.title);
        const safeTagline = escHtml(bp.tagline);
        const dirAttr = bp.rtl ? 'rtl' : 'ltr';
        const indexHtml = `<!doctype html>
<html lang="${bp.locale === 'ar' ? 'ar' : 'en'}" dir="${dirAttr}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${safeTitle}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="styles.css" />
</head>
<body class="m-0 overflow-hidden bg-slate-950 text-white select-none">
  <canvas id="gameCanvas" class="block h-screen w-screen"></canvas>
  <div class="pointer-events-none fixed inset-x-4 top-4 flex items-center justify-between gap-2">
    <div class="rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2 backdrop-blur-md">
      <div class="text-xs font-extrabold tracking-tight" style="color:${bp.accentColor}">${safeTitle}</div>
      <div class="text-[11px] text-slate-300" id="hudStatus">${safeTagline}</div>
    </div>
    <div class="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2 text-xs font-bold tabular-nums backdrop-blur-md">
      <span>Score: <strong id="hudScore">0</strong></span>
      <span>•</span>
      <span>Best: <strong id="hudBest">0</strong></span>
    </div>
  </div>
  <div class="fixed bottom-5 right-5 flex gap-2">
    <button id="btnAction" type="button" class="rounded-full bg-indigo-600 px-5 py-3 text-xs font-bold text-white shadow-lg active:scale-95">Action (Space)</button>
  </div>
  <script src="app.js"></script>
</body>
</html>`;
        const stylesCss = `html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;font-family:'Plus Jakarta Sans',Inter,sans-serif;}canvas{touch-action:none;}`;
        const appJs = `window.GAME_CONFIG = { speed: 290, jumpForce: 420, gravity: 980, spawnRate: 1.2, targetScore: ${bp.winConditions.targetScore}, accent: ${JSON.stringify(bp.accentColor)} };
document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('hudScore');
  const bestEl = document.getElementById('hudBest');
  const bestKey = 'endlock_best_${bp.archetype}';
  let best = Number(localStorage.getItem(bestKey) || '0') || 0;
  if (bestEl) bestEl.textContent = String(best);

  const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
  resize();
  window.addEventListener('resize', resize);

  const keys = {};
  const player = { x: canvas.width * 0.5, y: canvas.height * 0.55, vx: 0, vy: 0, r: 18 };
  const targets = [];
  const hazards = [];
  let score = 0;

  const spawnItems = () => {
    while (targets.length < 7) {
      targets.push({ x: 50 + Math.random() * (canvas.width - 100), y: 70 + Math.random() * (canvas.height - 140), r: 12 });
    }
    while (hazards.length < 5) {
      hazards.push({
        x: 50 + Math.random() * (canvas.width - 100),
        y: 70 + Math.random() * (canvas.height - 140),
        vx: (Math.random() - 0.5) * 160,
        vy: (Math.random() - 0.5) * 160,
        r: 15,
      });
    }
  };
  spawnItems();

  const boostAction = () => {
    player.vy = -120;
    score += 5;
    if (scoreEl) scoreEl.textContent = String(score);
    if (score > best) { best = score; localStorage.setItem(bestKey, String(best)); if (bestEl) bestEl.textContent = String(best); }
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.code === 'Space') boostAction();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons > 0) {
      player.x += (e.clientX - player.x) * 0.16;
      player.y += (e.clientY - player.y) * 0.16;
    }
  });
  document.getElementById('btnAction')?.addEventListener('click', boostAction);

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const spd = window.GAME_CONFIG.speed;
    if (keys['ArrowLeft'] || keys['KeyA']) player.x -= spd * dt;
    if (keys['ArrowRight'] || keys['KeyD']) player.x += spd * dt;
    if (keys['ArrowUp'] || keys['KeyW']) player.y -= spd * dt;
    if (keys['ArrowDown'] || keys['KeyS']) player.y += spd * dt;
    player.x = Math.max(player.r, Math.min(canvas.width - player.r, player.x));
    player.y = Math.max(player.r, Math.min(canvas.height - player.r, player.y));

    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i];
      if (Math.hypot(player.x - t.x, player.y - t.y) < player.r + t.r) {
        targets.splice(i, 1);
        score += 25;
        if (scoreEl) scoreEl.textContent = String(score);
        if (score > best) { best = score; localStorage.setItem(bestKey, String(best)); if (bestEl) bestEl.textContent = String(best); }
      }
    }
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.x < h.r || h.x > canvas.width - h.r) h.vx *= -1;
      if (h.y < h.r || h.y > canvas.height - h.r) h.vy *= -1;
    }
    spawnItems();

    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    for (let gx = 0; gx < canvas.width; gx += 48) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, canvas.height); ctx.stroke(); }
    for (let gy = 0; gy < canvas.height; gy += 48) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(canvas.width, gy); ctx.stroke(); }

    targets.forEach((t) => {
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
    });
    hazards.forEach((h) => {
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      ctx.fillStyle = '#f43f5e';
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fillStyle = window.GAME_CONFIG.accent;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});`;

        const workingFiles: VirtualFiles = finalizeExtractedFiles({
          'index.html': indexHtml,
          'styles.css': stylesCss,
          'app.js': appJs,
          'CodeBlueprint.json': JSON.stringify(bp, null, 2),
          'TDD.json': compiled.tddJson,
          'gameData.json': compiled.gameDataJson,
        });
        const workingBundled = preFlightSanitizeHtml(bundleVirtualFiles(workingFiles, 'game'));
        callbacks?.onStepPhase?.('done');
        return {
          code: workingBundled,
          files: workingFiles,
          effectiveType: 'game' as CreationType,
          codeChanged: true,
          reply: `Built **${bp.title}** locally with CodeForgeEngine (${compiled.compileMs}ms · 0 AI tokens)${reasonNote ? ` — ${reasonNote}` : ''}.`,
          suggestions: ['Add more enemy waves', 'Increase arena speed & obstacles', 'Switch to Arabic HUD layout'],
        };
      }

      const compiledApp = CodeForgeEngine.compileApp(bp);
      const escHtml = (s: string) =>
        String(s || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      const indexHtml = `<!doctype html>
<html lang="${bp.locale === 'ar' ? 'ar' : 'en'}" dir="${bp.rtl ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escHtml(bp.title)}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body class="min-h-screen bg-slate-950 text-slate-100 pb-16 md:pb-0">
  <div id="appRoot" class="min-h-screen flex"></div>
  <script src="app.js"></script>
</body>
</html>`;
      const stylesCss = `body{font-family:'Inter','Cairo',system-ui,sans-serif;}html[dir="rtl"] body{font-family:'Cairo','Inter',system-ui,sans-serif;}`;
      const appJs = `const BLUEPRINT = ${JSON.stringify({ title: bp.title, tagline: bp.tagline, currency: bp.currency, vatRate: bp.vatRate, accentColor: bp.accentColor, pages: bp.uiPages, records: compiledApp.sampleRecords })};
document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('appRoot');
  if (!root) return;
  const storeKey = 'endlock_forge_${bp.archetype}';
  let records = [];
  try { records = JSON.parse(localStorage.getItem(storeKey) || 'null') || BLUEPRINT.records; } catch { records = BLUEPRINT.records; }
  let activePath = BLUEPRINT.pages[0]?.path || '/';
  let query = '';
  let category = 'All';
  let role = 'Admin';
  let rtl = document.documentElement.dir === 'rtl';
  let modalItem = null;
  let paidRef = '';

  const saveRecords = () => { try { localStorage.setItem(storeKey, JSON.stringify(records)); } catch {} };
  const money = (n) => BLUEPRINT.currency + ' ' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const render = () => {
    const categories = ['All', ...Array.from(new Set(records.map(r => r.category).filter(Boolean)))];
    const filtered = records.filter(r => {
      const matchCat = category === 'All' || r.category === category;
      const matchQ = !query || r.title.toLowerCase().includes(query) || r.category.toLowerCase().includes(query) || r.owner.toLowerCase().includes(query);
      return matchCat && matchQ;
    });
    const activeCount = records.filter(r => /active|completed/i.test(String(r.status || ''))).length;
    const totalSubtotal = records.reduce((s, r) => s + Number(r.price || 0), 0);
    const totalVat = Math.round(totalSubtotal * BLUEPRINT.vatRate * 100) / 100;
    const vatPct = Math.round(BLUEPRINT.vatRate * 100);
    const modalPrice = modalItem ? Number(modalItem.price || 0) : 0;
    const modalVat = Math.round(modalPrice * BLUEPRINT.vatRate * 100) / 100;
    const modalTotal = Math.round((modalPrice + modalVat) * 100) / 100;

    root.innerHTML = \`
      <aside class="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-800/80 bg-slate-950 p-4">
        <div class="mb-6 flex items-center gap-3 px-1">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white" style="background:\${BLUEPRINT.accentColor}">\${BLUEPRINT.title.charAt(0).toUpperCase()}</div>
          <div class="min-w-0">
            <div class="truncate text-sm font-extrabold text-white">\${BLUEPRINT.title}</div>
            <div class="truncate text-[11px] text-slate-400">\${role} Workspace</div>
          </div>
        </div>
        <nav class="flex-1 space-y-1">
          \${BLUEPRINT.pages.map(p => \`<button data-route="\${p.path}" class="w-full rounded-xl px-3.5 py-2.5 text-start text-xs font-bold transition \${activePath === p.path ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'}">\${rtl ? p.labelAr : p.label}</button>\`).join('')}
        </nav>
        <div class="mt-4 border-t border-slate-800/80 pt-4">
          <div class="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">\${rtl ? 'تبديل الدور' : 'Role Switcher'}</div>
          <div class="flex gap-1">
            \${['Admin', 'Staff', 'Customer'].map(r => \`<button data-role="\${r}" class="flex-1 rounded-lg px-2 py-1.5 text-[10px] font-bold \${role === r ? 'bg-indigo-500/25 border border-indigo-400/50 text-indigo-200' : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'}">\${r}</button>\`).join('')}
          </div>
        </div>
      </aside>
      <div class="flex-1 flex flex-col min-w-0">
        <header class="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/90 px-4 py-3.5 backdrop-blur-md sm:px-6">
          <div class="min-w-0">
            <h1 class="truncate text-base font-extrabold text-white sm:text-lg">\${BLUEPRINT.title}</h1>
            <p class="truncate text-[11px] text-slate-400">\${BLUEPRINT.tagline}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button data-action="toggle-rtl" class="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800">\${rtl ? 'EN (LTR)' : 'AR (RTL)'}</button>
            <button data-action="add-item" class="rounded-xl px-3.5 py-1.5 text-xs font-bold text-white" style="background:\${BLUEPRINT.accentColor}" \${role === 'Customer' ? 'disabled style="opacity:.45;background:' + BLUEPRINT.accentColor + '"' : ''}>+ \${rtl ? 'إضافة سجل' : 'Add Record'}</button>
            <button data-action="export-csv" class="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800">\${rtl ? 'تصدير CSV' : 'Export CSV'}</button>
          </div>
        </header>
        <main class="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
          <section class="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
            <div class="rounded-2xl border border-slate-800 bg-slate-900/75 p-4"><div class="text-[11px] font-semibold text-slate-400">\${rtl ? 'إجمالي السجلات' : 'Total Records'}</div><div class="mt-1.5 text-2xl font-extrabold tabular-nums text-white">\${records.length}</div><div class="mt-0.5 text-[10px] text-slate-500">\${rtl ? 'متاح الآن' : 'Live local store'}</div></div>
            <div class="rounded-2xl border border-slate-800 bg-slate-900/75 p-4"><div class="text-[11px] font-semibold text-slate-400">\${rtl ? 'النشط / المتاح' : 'Active Items'}</div><div class="mt-1.5 text-2xl font-extrabold tabular-nums text-emerald-400">\${activeCount}</div><div class="mt-0.5 text-[10px] text-slate-500">\${Math.round((activeCount / Math.max(1, records.length)) * 100)}% \${rtl ? 'جاهزية' : 'ready'}</div></div>
            <div class="rounded-2xl border border-slate-800 bg-slate-900/75 p-4"><div class="text-[11px] font-semibold text-slate-400">\${rtl ? 'الإجمالي الفرعي' : 'Revenue Pipeline'}</div><div class="mt-1.5 text-xl font-extrabold tabular-nums text-white">\${money(totalSubtotal)}</div><div class="mt-0.5 text-[10px] text-slate-500">\${BLUEPRINT.currency} \${rtl ? 'قبل الضريبة' : 'before VAT'}</div></div>
            <div class="rounded-2xl border border-slate-800 bg-slate-900/75 p-4"><div class="text-[11px] font-semibold text-slate-400">\${rtl ? 'ضريبة القيمة المضافة' : 'Estimated VAT'} (\${vatPct}%)</div><div class="mt-1.5 text-xl font-extrabold tabular-nums text-amber-300">\${money(totalVat)}</div><div class="mt-0.5 text-[10px] text-slate-500">\${rtl ? 'متوافق مع هيئة الزكاة' : 'KSA VAT Ledger'}</div></div>
          </section>
          <section class="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5">
            <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <input id="searchBox" value="\${query}" placeholder="\${rtl ? 'ابحث في السجلات...' : 'Search records...'}" class="w-full sm:w-64 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500" />
                <select id="catSelect" class="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none">
                  \${categories.map(c => \`<option value="\${c}" \${c === category ? 'selected' : ''}>\${c}</option>\`).join('')}
                </select>
              </div>
              <div class="text-[11px] font-semibold text-slate-400">\${filtered.length} / \${records.length} \${rtl ? 'نتيجة' : 'results'} · Role: <span class="text-indigo-300">\${role}</span></div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-start text-xs">
                <thead class="border-b border-slate-800 text-slate-400"><tr><th class="py-2.5 pe-3 text-start">\${rtl ? 'العنوان' : 'Title'}</th><th class="py-2.5 pe-3 text-start">\${rtl ? 'الفئة' : 'Category'}</th><th class="py-2.5 pe-3 text-start">\${rtl ? 'المسؤول' : 'Owner'}</th><th class="py-2.5 pe-3 text-start">\${rtl ? 'الحالة' : 'Status'}</th><th class="py-2.5 pe-3 text-start">\${rtl ? 'السعر' : 'Price'}</th><th class="py-2.5 text-end">\${rtl ? 'إجراء' : 'Action'}</th></tr></thead>
                <tbody class="divide-y divide-slate-800/70">
                  \${filtered.map(r => \`<tr class="hover:bg-slate-800/35"><td class="py-3 pe-3 font-semibold text-white">\${r.title}</td><td class="py-3 pe-3 text-slate-300">\${r.category}</td><td class="py-3 pe-3 text-slate-400">\${r.owner}</td><td class="py-3 pe-3"><span class="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">\${r.status}</span></td><td class="py-3 pe-3 font-bold tabular-nums text-white">\${money(r.price)}</td><td class="py-3 text-end"><button data-checkout="\${r.id}" class="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-bold text-indigo-200 hover:bg-indigo-500/25">\${rtl ? 'حجز / دفع' : 'Checkout / Book'}</button></td></tr>\`).join('')}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
      <nav class="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-800 bg-slate-950/95 py-2 backdrop-blur-md md:hidden">
        \${BLUEPRINT.pages.slice(0, 4).map(p => \`<button data-route="\${p.path}" class="px-3 py-1 text-[11px] font-bold \${activePath === p.path ? 'text-indigo-400' : 'text-slate-400'}">\${rtl ? p.labelAr : p.label}</button>\`).join('')}
      </nav>
      \${modalItem ? \`
      <div id="modalOverlay" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
        <div class="w-full max-w-md space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
          <div class="flex items-start justify-between gap-3">
            <div><h3 class="text-base font-extrabold text-white">\${rtl ? 'إتمام الحجز / الدفع' : 'Checkout / Booking'}</h3><p class="text-xs text-slate-400">\${modalItem.title}</p></div>
            <button data-action="close-modal" class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300">×</button>
          </div>
          <div class="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs">
            <div class="flex justify-between text-slate-300"><span>\${rtl ? 'المبلغ الأساسي' : 'Subtotal'}</span><span class="tabular-nums">\${money(modalPrice)}</span></div>
            <div class="flex justify-between text-slate-300"><span>\${rtl ? 'ضريبة القيمة المضافة' : 'VAT'} (\${vatPct}%)</span><span class="tabular-nums">\${money(modalVat)}</span></div>
            <div class="flex justify-between border-t border-slate-800 pt-2 text-sm font-extrabold text-white"><span>\${rtl ? 'الإجمالي المستحق' : 'Total Due'}</span><span class="tabular-nums">\${money(modalTotal)}</span></div>
          </div>
          \${paidRef ? \`<p class="rounded-xl bg-emerald-500/15 p-3 text-center text-xs font-bold text-emerald-300">✓ \${rtl ? 'تم التأكيد بنجاح' : 'Confirmed'} — Ref #\${paidRef}</p>\` : \`<button data-action="confirm-checkout" class="w-full rounded-xl py-2.5 text-xs font-bold text-white" style="background:\${BLUEPRINT.accentColor}">\${rtl ? 'تأكيد الدفع الآن' : 'Confirm Payment / Booking'} (\${money(modalTotal)})</button>\`}
        </div>
      </div>\` : ''}
    \`;
    document.getElementById('searchBox')?.addEventListener('input', (e) => { query = String(e.target.value || '').toLowerCase(); render(); });
    document.getElementById('catSelect')?.addEventListener('change', (e) => { category = String(e.target.value || 'All'); render(); });
  };

  root?.addEventListener('click', (e) => {
    if (e.target.id === 'modalOverlay') { modalItem = null; paidRef = ''; render(); return; }
    const roleBtn = e.target.closest('[data-role]');
    if (roleBtn) { role = roleBtn.getAttribute('data-role') || 'Admin'; render(); return; }
    const routeBtn = e.target.closest('[data-route]');
    if (routeBtn) { activePath = routeBtn.getAttribute('data-route') || '/'; render(); return; }
    const chkBtn = e.target.closest('[data-checkout]');
    if (chkBtn) {
      const id = Number(chkBtn.getAttribute('data-checkout'));
      modalItem = records.find(r => Number(r.id) === id) || null;
      paidRef = '';
      render();
      return;
    }
    const actBtn = e.target.closest('[data-action]');
    if (!actBtn) return;
    const act = actBtn.getAttribute('data-action');
    if (act === 'close-modal') { modalItem = null; paidRef = ''; render(); }
    else if (act === 'confirm-checkout') { paidRef = String(Date.now()).slice(-6); render(); }
    else if (act === 'toggle-rtl') { rtl = !rtl; document.documentElement.dir = rtl ? 'rtl' : 'ltr'; render(); }
    else if (act === 'add-item' && role !== 'Customer') {
      records = [{ id: Date.now(), title: (rtl ? 'سجل جديد #' : 'New Entry #') + (records.length + 1), category: 'General', status: 'Active', owner: role, price: 250, stock: 10, date: new Date().toISOString().slice(0, 10) }, ...records];
      saveRecords();
      render();
    } else if (act === 'export-csv') {
      const csv = ['id,title,category,owner,status,price', ...records.map(r => [r.id, r.title, r.category, r.owner, r.status, r.price].join(','))].join('\\n');
      const blob = new Blob(['\\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '${bp.archetype}-export.csv';
      a.click();
    }
  });
  render();
});`;
      const workingFiles: VirtualFiles = finalizeExtractedFiles({
        'index.html': indexHtml,
        'styles.css': stylesCss,
        'app.js': appJs,
        'CodeBlueprint.json': JSON.stringify(bp, null, 2),
        'APP_SCHEMA.json': compiledApp.appSchemaJson,
        'APP_RECIPE.json': compiledApp.appRecipeJson,
        'rules.js': compiledApp.rulesJs,
      });
      const workingBundled = preFlightSanitizeHtml(bundleVirtualFiles(workingFiles, 'app'));
      callbacks?.onStepPhase?.('done');
      return {
        code: workingBundled,
        files: workingFiles,
        effectiveType: 'app' as CreationType,
        codeChanged: true,
        reply: `Built **${bp.title}** locally with CodeForgeEngine (${compiledApp.compileMs}ms · 0 AI tokens)${reasonNote ? ` — ${reasonNote}` : ''}.`,
        suggestions: ['Add custom analytics chart filters', 'Switch default currency or VAT rules', 'Enable Arabic RTL layout by default'],
      };
    };

    // Instant Local-First Synthesis (<0.2s): ZERO blocking wait on external OpenRouter / Puter streams!
    void engineerSystem;
    void engineerUserPrompt;
    return await buildLocalCodeForgeFallbackResult('Instant local synthesis (<0.2s)');
  } catch (err) {
    callbacks?.onStatus?.('');
    if (isAbortError(err, callbacks?.signal)) {
      return { code: '', reply: '', cancelled: true };
    }
    return {
      code: '',
      reply: '',
      error: getErrorMessage(err, 'Failed to generate code. Please try again.'),
    };
  }
}

// ---------------------------------------------------------------------------
// Plan Tab Generator (via 100% Key-Free ZeroKeyBrainRouter)
// ---------------------------------------------------------------------------

export async function generatePlan(
  prompt: string,
  creationType: CreationType,
  callbacks?: AiRequestCallbacks,
  history?: Array<{ role: 'user' | 'assistant'; text: string }>,
  existingFiles?: VirtualFiles,
  uiLanguage?: LanguageCode | string
): Promise<{ text: string; error?: string }> {
  try {
    const effectiveType = resolveEffectiveCreationType(prompt, creationType);
    const hasExistingProject = Boolean(existingFiles && Object.keys(existingFiles).length > 0);
    const projectSummary = hasExistingProject && existingFiles
      ? summarizeAppForPlanner(existingFiles).slice(0, 1400)
      : '';

    const storedLang =
      typeof localStorage !== 'undefined' ? localStorage.getItem('endlock_lang') : null;
    const promptLocale = detectPromptLocale(prompt);
    const resolvedLang: LanguageCode =
      promptLocale.source !== 'default' && isSupportedLanguage(promptLocale.code)
        ? promptLocale.code
        : isSupportedLanguage(uiLanguage)
        ? uiLanguage
        : isSupportedLanguage(storedLang)
        ? storedLang
        : DEFAULT_LANGUAGE;
    const effectiveLocaleCode =
      promptLocale.source !== 'default' ? promptLocale.code : resolvedLang;
    const langOption = getLanguageOption(resolvedLang);
    const localeDirective = buildLocalePromptInstruction(prompt, effectiveLocaleCode);
    const languageInstruction =
      effectiveLocaleCode !== 'en'
        ? `\n\nLANGUAGE:\n- Respond natively in ${promptLocale.source !== 'default' ? `${promptLocale.meta.name} (${promptLocale.meta.nativeLabel})` : `${langOption.label} (${langOption.nativeLabel})`} for all conversational text, explanations, headings, bullets, and prompt descriptions.\n- Keep technical code identifiers, filenames, and JS/JSON keys in English.${localeDirective}`
        : `\n\nLANGUAGE:\n- Default to English (en-US, LTR) unless the creator writes in or requests another language.${localeDirective}`;

    // Automatically fetch live structured facts & clickable URLs (tries /api/reference-search with CORS-safe Wikipedia/DuckDuckGo fallback)
    let referenceGrounding = '';
    let liveSources: Array<{ title: string; url: string; snippet: string; provider: 'ReferenceSearch' | 'Wikipedia' | 'Wikidata' | 'DuckDuckGo' }> = [];
    try {
      const { fetchLiveKnowledgeSources } = await import('./zeroKeyBrainRouter');
      const [refAnalysis, webSources] = await Promise.all([
        Promise.race([
          ReferenceSearchEngine.analyzePrompt(prompt, { mode: effectiveType }),
          new Promise<null>(resolve => setTimeout(() => resolve(null), 2200)),
        ]),
        fetchLiveKnowledgeSources(prompt, effectiveLocaleCode === 'ar', 2400),
      ]);
      liveSources = webSources;
      if (refAnalysis && refAnalysis.summary) {
        referenceGrounding += `\n\n[LIVE_REFERENCE_FACTS from /api/reference-search]:\n- Subject: ${refAnalysis.title || prompt.slice(0, 60)}\n- Summary: ${refAnalysis.summary}\n${refAnalysis.traits && refAnalysis.traits.length ? `- Key Facts: ${refAnalysis.traits.slice(0, 6).join(' | ')}\n` : ''}- Use these verified facts naturally and accurately in your answer.\n`;
      }
      if (webSources.length > 0) {
        referenceGrounding += `\n\n[VERIFIED_WEB_SOURCES]:\n${webSources.map(s => `- [${s.title}](${s.url}): ${s.snippet}`).join('\n')}\n- Cite relevant sources inline using exact markdown links [Title](https://...) so the user can click them.\n`;
      }
    } catch {
      // Safe fallback: continue seamlessly without blocking Plan Mode
    }

    const craftFocus =
      effectiveType === 'game'
        ? '6-Stage Game Studio architecture (GameFSM, 60Hz fixed physics, WorldECS + SpatialPool, MeshForge3D/PBR, FoleyAudioEngine, VoiceDirector, ActionCameraDirector, CompressedAssetStreamer), tight core loop, and responsive controls'
        : '6-Stage App Builder architecture (AppSchemaEngine, AppTenantGuard, AppReactiveStore, AppOptimisticEngine, AppLedgerMath, AppCheckoutEngine, AppWorkflowFSM, AppDocumentEngine, AppXSSShield, AppIntegrityVault, AppRBACEngine, AppAuditLog, AppAutoQASuite), crisp UX, and bilingual RTL/LTR layouts';

    const system = `You are the user's Endlock Studio Genius Co-Architect & All-Topic Mentor in Unlimited Plan Mode (0 build credits, 100% key-free via ZeroKeyBrainRouter).

DUAL SUPERPOWERS:
1. CREATIVE GAME & APP CO-ARCHITECT: Design tailored plans and build prompts for our 6-Stage Game Studio and 6-Stage App Builder, grounded in ${craftFocus}.
2. ALL-TOPIC RESEARCH & MENTOR: Answer ANY question clearly step-by-step — coding, 3D math, physics, business strategy, marketing, science, troubleshooting, or general knowledge — in English, Arabic (RTL), or ANY language requested.

CONTEXT, PERSONALITY & HONESTY RULES:
- Read the FULL conversation history carefully before answering so every reply directly follows up on what the user already said without repeating yourself.
- Balance a warm, witty, friendly sense of humor with serious, honest, practical engineering advice — never a yes-man. If an idea has real flaws, scope risks, performance traps, or bugs, point them out clearly and respectfully and show the exact fix.
- When citing facts from [VERIFIED_WEB_SOURCES], include exact clickable markdown links [Title](https://...). Never invent fake URLs.
- Stay respectful and polite in ALL languages (zero profanity).
${hasExistingProject ? '- Reference the creator\'s live project context when relevant.' : ''}

WHEN TO CHAT VS. EMIT A BUILD PROMPT CARD:
1. If the user is asking a question, troubleshooting, or brainstorming, answer deeply and naturally without forcing a \`[PROMPT_BOX]\`.
2. When the user agrees on a build direction OR asks for a ready build prompt, wrap the complete build-ready prompt inside:
[PROMPT_BOX]
Focused, build-ready prompt tailored for our 6-Stage studio...
[/PROMPT_BOX]
   - Outside \`[PROMPT_BOX]\`, add one short friendly note letting them click "Build in Game Studio →" or "Build in App Studio →".${languageInstruction}${referenceGrounding}`;

    const recentHistory = (history || [])
      .filter(m => m.text && m.text.trim())
      .slice(-40)
      .map(m => ({
        role: m.role,
        content: m.text.slice(0, 1600),
      }));

    const userContent = projectSummary
      ? `Current project context:\n${projectSummary}\n\nCreator request: ${prompt}`
      : prompt;

    const routedPlan = await ZeroKeyBrainRouter.routePlan(prompt, {
      creationType: effectiveType,
      messages: [
        { role: 'system', content: system },
        ...recentHistory,
        { role: 'user', content: userContent },
      ],
      maxTokens: 900,
      timeoutMs: 4000,
      signal: callbacks?.signal,
      sources: liveSources,
    });
    return { text: routedPlan.text.trim() };
  } catch (err) {
    if (isAbortError(err, callbacks?.signal)) {
      return { text: '', error: 'Plan generation stopped.' };
    }
    return {
      text: '',
      error: getErrorMessage(err, 'Failed to generate plan.'),
    };
  }
}

// ---------------------------------------------------------------------------
// 1-Pass Auto-Heal Error Patcher (via OpenRouter OAuth PKCE Waterfall)
// ---------------------------------------------------------------------------

export async function repairGameError(
  code: string,
  errorMessage: string,
  callbacks?: AiRequestCallbacks,
  files?: VirtualFiles,
  creationType: CreationType = 'app'
): Promise<{ code?: string; files?: VirtualFiles; error?: string; diagnosis?: RootCauseDiagnosis }> {
  try {
    // Fast Root-Cause Diagnostician step before invoking the patcher
    const diagFiles: VirtualFiles =
      files && Object.keys(files).length > 0 ? files : { 'index.html': code };
    const diagnosis = diagnoseRootCause(errorMessage, diagFiles);
    callbacks?.onActivity?.({
      kind: 'plan',
      text: `🩺 Diagnosis: ${diagnosis.file} — ${diagnosis.rootCause.slice(0, 110)}`,
    });

    if (files && Object.keys(files).length > 0 && !files['index.html']) {
      const diagContext = buildSurgicalFileContext(files, errorMessage, diagnosis.file);
      const { text: raw } = await callServerChatProxy(
        [
          {
            role: 'system',
            content: `Fix the TypeScript/React compile or runtime error in this single-file or virtual project.
Keep all code inside App.tsx cleanly (never add broken relative imports or @/ aliases), check missing React hook imports, TypeScript types, missing default export, Phaser SVG # string textures (replace with offscreen <canvas> + this.textures.addCanvas), or undefined references.
CRITICAL: ALWAYS output the COMPLETE, FULL fixed file content from start to finish wrapped in <<<FILE: path/to/file.tsx>>> ... <<<END_FILE>>>. NEVER output partial diff blocks (<<<SEARCH, ===, >>>REPLACE). No markdown fences around the whole response.`,
          },
          {
            role: 'user',
            content: `ROOT-CAUSE DIAGNOSIS (3-LINE):\n${diagnosis.formatted}\n\nExact error:\n${errorMessage}\n\n${diagContext.contextText}`,
          },
        ],
        callbacks,
        { maxTokens: 16384, timeoutMs: 240000, modeHint: 'edit', purpose: 'heal' }
      );

      const parsed = parseAiVirtualOutput(raw);
      if (parsed.foundAnyBlock) {
        const merged: VirtualFiles = { ...files };
        let changed = false;
        for (const delPath of parsed.deleted) {
          delete merged[delPath];
          changed = true;
        }
        for (const [filePath, blockContent] of Object.entries(parsed.files)) {
          if (containsDiffMarkers(blockContent) && merged[filePath]) {
            const patchRes = applySearchReplacePatches(merged[filePath], blockContent);
            if (patchRes.allMatched && patchRes.updated && !containsDiffMarkers(patchRes.updated)) {
              merged[filePath] = patchRes.updated;
              changed = true;
            }
          } else if (!containsDiffMarkers(blockContent)) {
            merged[filePath] = blockContent;
            changed = true;
          }
        }
        if (changed && !Object.values(merged).some(v => containsDiffMarkers(v))) {
          const assembled = assembleProjectFiles(
            applyReactHookAutoImports(sanitizeVirtualFiles(merged, creationType), callbacks),
            { callbacks, creationType }
          );
          return {
            files: assembled.files,
            code: bundleVirtualFiles(assembled.files, creationType),
            diagnosis,
          };
        }
      }

      const fallbackParsed = extractProjectFilesSmart(raw);
      if (
        fallbackParsed.hasRunnableEntry &&
        !Object.values(fallbackParsed.files).some(v => containsDiffMarkers(v))
      ) {
        const merged = { ...files, ...fallbackParsed.files };
        const assembled = assembleProjectFiles(
          applyReactHookAutoImports(sanitizeVirtualFiles(merged, creationType), callbacks),
          { callbacks, creationType }
        );
        return {
          files: assembled.files,
          code: bundleVirtualFiles(assembled.files, creationType),
          diagnosis,
        };
      }

      return { error: 'Could not auto-repair project.', diagnosis };
    }

    const { text: raw } = await callServerChatProxy(
      [
        {
          role: 'system',
          content:
            'Fix the runtime or black-screen error in this HTML5 app or game. Check for raw SVG # strings passed to Phaser load.image() (replace with synchronous offscreen <canvas> textures via this.textures.addCanvas), missing DOMContentLoaded / window.innerWidth > 0 fallback (800x600), missing html/body/canvas 100% sizing, null.addEventListener (use el?.addEventListener and DOMContentLoaded), Web Audio autoplay/AudioContext errors (wrap in try { ... } catch(e) {} using valid createBufferSource()/createOscillator() and initialize/resume AudioContext only inside click/keydown handlers), or uncaught JS/Babel/WebGL errors. CRITICAL: ALWAYS output the COMPLETE, FULL fixed <!DOCTYPE html> ... </html> file from start to finish inside ```html ... ```. NEVER output partial diff blocks (<<<SEARCH, ===, >>>REPLACE). No prose explanations.',
        },
        {
          role: 'user',
          content: `ROOT-CAUSE DIAGNOSIS (3-LINE):\n${diagnosis.formatted}\n\nRuntime error: ${errorMessage}\n\nHTML CODE:\n${code}`,
        },
      ],
      callbacks,
      { maxTokens: 16384, timeoutMs: 240000, modeHint: 'edit', purpose: 'heal' }
    );
    const cleaned = stripCodeFences(raw);
    if (containsDiffMarkers(cleaned)) {
      const patchRes = applySearchReplacePatches(code, cleaned);
      if (patchRes.allMatched && patchRes.updated && isCompleteHtmlDocument(patchRes.updated)) {
        return { code: preFlightSanitizeHtml(patchRes.updated) };
      }
      return { error: 'Auto-repair returned a partial diff instead of a complete HTML file.' };
    }
    const extractedHtml =
      extractHtmlDocumentFromProse(cleaned) || extractHtmlDocumentFromProse(raw);
    if (extractedHtml && isCompleteHtmlDocument(extractedHtml.html)) {
      return { code: preFlightSanitizeHtml(extractedHtml.html) };
    }
    if (isCompleteHtmlDocument(cleaned)) {
      return { code: preFlightSanitizeHtml(cleaned) };
    }
    return { error: 'Auto-repair did not return a complete HTML document.' };
  } catch (err) {
    if (isAbortError(err, callbacks?.signal)) {
      return { error: 'Auto-repair stopped.' };
    }
    return { error: getErrorMessage(err, 'Auto-repair failed.') };
  }
}

// ---------------------------------------------------------------------------
// Multilingual Plain-English Code X-Ray Explainer (All 11 Languages)
// ---------------------------------------------------------------------------

export async function explainCodeBlock(
  codeBlock: string,
  sectionName: string,
  languageCode: LanguageCode | string = DEFAULT_LANGUAGE,
  fileName = 'app.js'
): Promise<string> {
  const resolvedLang: LanguageCode = isSupportedLanguage(languageCode)
    ? languageCode
    : DEFAULT_LANGUAGE;
  const langOption = getLanguageOption(resolvedLang);
  const snippet = (codeBlock || '').trim().slice(0, 5000);
  if (!snippet) {
    throw new Error('No code selected to explain.');
  }

  const targetSection = sectionName?.trim() || fileName;
  const systemPrompt = `You are a friendly, clear software mentor explaining code to a non-developer creator ("Code X-Ray").
Explain what the code section "${targetSection}" inside "${fileName}" does in simple, everyday plain language.
RULES:
- Respond STRICTLY in ${langOption.label} (${langOption.nativeLabel}).
- Keep it concise: 1 short plain-English summary sentence followed by 3–5 clear bullet points describing what users see/can do and how state/buttons behave.
- Avoid heavy compiler/technical jargon where a plain phrase works better, while accurately naming key UI buttons or stored fields.
- Never repeat the full source code back.`;

  const { text } = await callServerChatProxy(
    [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Explain this "${targetSection}" code block from ${fileName} in ${langOption.label}:\n\n\`\`\`\n${snippet}\n\`\`\``,
      },
    ],
    undefined,
    { maxTokens: 550, timeoutMs: 25000, modeHint: 'plan', purpose: 'explain' }
  );

  const cleaned = unwrapOpenAiPayload(text).trim();
  if (!cleaned || isGatewaySiteHtmlShell(cleaned)) {
    throw new Error('Could not generate a plain-language explanation right now. Please try again.');
  }
  return cleaned;
}

// ---------------------------------------------------------------------------
// Self-Documenting TOOL_REGISTRY & Genre-Matched Tool Sequence Enforcer
// ---------------------------------------------------------------------------

export interface ToolRegistryItem {
  name: string;
  category: 'game' | 'app' | 'both';
  requiredHelpers: string[];
  triggers: RegExp[];
  whatItDoes: string;
  initSequence: string;
  loopSequence: string;
  exactCodeExample: string;
}

export const TOOL_REGISTRY: ToolRegistryItem[] = [
  {
    name: 'SportsHelper (Football / Soccer & Arcade Sports)',
    category: 'game',
    requiredHelpers: ['SportsHelper', 'TextureHelper', 'AssetHelper', 'EffectsHelper', 'ControlHelper', 'SoundHelper'],
    triggers: [
      /\b(football|soccer|sports?|match|goal|stadium|penalty|fifa|futsal|tennis|golf|basketball|bowling|volleyball|hockey|baseball|cricket)\b/i,
    ],
    whatItDoes:
      'Curved tiered 3D stadium with roof canopy, 4 floodlights, striped turf, 3D netted goals, 10 articulated players + 2 diving goalkeepers, dribble-on-touch, Space power-shot, C camera toggle, 2.5s goal-reset lock, and live rotating title overlay.',
    initSequence:
      'const match = SportsHelper.createCompleteMatch(scene, camera); /* For non-soccer sports: AssetHelper.setSkybox(scene, "emerald"); EffectsHelper.applyStudioLighting(scene, renderer, { palette: "emerald" }); SportsHelper.createStadium(scene); const ball = SportsHelper.createBall(scene, { onGoal: () => SoundHelper.play("win") }); SportsHelper.initMatchHUD({ homeName: "YOU", awayName: "CPU" }); */',
    loopSequence:
      'match.update(dt); /* For custom sports: SportsHelper.updateGoalkeeper(gk, ball, dt); call SportsHelper.kick(ball, dir, power) on Space/click and SoundHelper.play("hit" | "win"). */',
    exactCodeExample:
      'const match = SportsHelper.createCompleteMatch(scene, camera); // loop: match.update(dt);',
  },
  {
    name: 'CombatHelper & ControlHelper (Shooters, FPS, TPS, Battle Royale & Fighting)',
    category: 'game',
    requiredHelpers: ['CombatHelper', 'ControlHelper', 'TextureHelper', 'AssetHelper', 'SoundHelper', 'JuiceHelper', 'EffectsHelper', 'GameHelper'],
    triggers: [
      /\b(shooter|fps|tps|battle\s*royale|gun|rifle|sniper|zombie|combat|bullet\s*hell|stealth|fight(?:ing|er)?|brawler|arena\s*action|laser|tank|mech|alien|invasion|war|assault)\b/i,
    ],
    whatItDoes:
      'Dynamic crosshairs, raycast/projectile shooting, enemy health bars, shrinking battle-royale zones, melee combos, stealth cones, and smooth third/first-person WASD controls.',
    initSequence:
      'AssetHelper.setSkybox(scene, "cyberpunk"); EffectsHelper.applyStudioLighting(scene, renderer, { palette: "cyberpunk" }); const arena = AssetHelper.createArena(scene, { size: 90, texture: "neon_grid", palette: "cyberpunk" }); const player = AssetHelper.createCharacter(scene, { color: 0x06b6d4 }); const controls = ControlHelper.attachThirdPerson(camera, player, { speed: 15, bounds: 42 }); CombatHelper.initCrosshair(); GameHelper.initTitleOverlay({ title: "ARENA OPS", controls: ["WASD — Move", "Click / Space — Fire"], camera, onPlay }); GameHelper.initMiniMap({ size: 124, range: 60 });',
    loopSequence:
      'controls.update(dt); AssetHelper.animateCharacter(player, controls.isMoving ? "run" : "idle", dt); /* On click/Space: CombatHelper.shoot(scene, player, enemies, { onHit }); SoundHelper.play("laser"); JuiceHelper.shake(0.18, 90); */ GameHelper.updateMiniMap(player, { enemies });',
    exactCodeExample:
      'AssetHelper.setSkybox(scene, "cyberpunk"); const arena = AssetHelper.createArena(scene, { size: 90 }); const player = AssetHelper.createCharacter({ color: 0x00f0ff }); scene.add(player); const controls = ControlHelper.attachThirdPerson(camera, player, { speed: 15 }); CombatHelper.initCrosshair();',
  },
  {
    name: 'PlatformerHelper (Platformer, Obby, Runner & Grapple)',
    category: 'game',
    requiredHelpers: ['PlatformerHelper', 'AssetHelper', 'ControlHelper', 'SoundHelper', 'JuiceHelper'],
    triggers: [
      /\b(platformer|obby|runner|endless\s*runner|jump(?:ing)?|parkour|grapple|checkpoint|obstacle\s*course|mario|subway|temple\s*run|side[\s-]*scroll)\b/i,
    ],
    whatItDoes:
      'Responsive character controller physics with coyote time, jump buffering, double jump, checkpoints, endless runner tracks, and grappling hooks.',
    initSequence:
      'AssetHelper.setSkybox(scene, "sunset"); const player = AssetHelper.createCharacter({ color: 0x38bdf8 }); scene.add(player); const ctrl = PlatformerHelper.createController({ body: player, gravity: -28, jumpForce: 13, coyoteMs: 120, jumpBufferMs: 120, doubleJump: true }); PlatformerHelper.createCheckpoint(new THREE.Vector3(0, 1, -30)); /* Or PlatformerHelper.createRunnerTrack(scene, { lanes: 3 }); */',
    loopSequence:
      'ctrl.update(dt, platforms); if (ctrl.justJumped) SoundHelper.play("jump"); AssetHelper.animateCharacter(player, ctrl.grounded ? (ctrl.moving ? "run" : "idle") : "jump", dt); camera.position.lerp(player.position.clone().add(camOffset), 1 - Math.exp(-8 * dt)); camera.lookAt(player.position);',
    exactCodeExample:
      'AssetHelper.setSkybox(scene, "sunset"); const ctrl = PlatformerHelper.createController({ body: player, gravity: -28, jumpForce: 13, doubleJump: true }); PlatformerHelper.createCheckpoint(pos);',
  },
  {
    name: 'VehicleHelper (Racing, Stunt, Flight & Demolition Derby)',
    category: 'game',
    requiredHelpers: ['VehicleHelper', 'TextureHelper', 'AssetHelper', 'SoundHelper', 'JuiceHelper', 'EffectsHelper', 'GameHelper'],
    triggers: [
      /\b(car|race|racing|racer|driving|drive|vehicle|drift|stunt|flight|fly(?:ing)?|plane|airplane|jet|helicopter|spacecraft|spaceship|derby|kart|rally|motorcycle|truck|boat)\b/i,
    ],
    whatItDoes:
      'Arcade car physics with steering, drift grip, and nitro boost, 6DOF flight physics, and destructible derby arenas.',
    initSequence:
      'AssetHelper.setSkybox(scene, "twilight"); EffectsHelper.applyStudioLighting(scene, renderer, { palette: "twilight" }); const track = AssetHelper.createArena(scene, { size: 180, texture: "asphalt", palette: "twilight" }); const car = AssetHelper.createCar(scene, { color: 0xe11d48 }); const vehicle = VehicleHelper.createCarPhysics({ mesh: car, maxSpeed: 38, driftGrip: 0.92, nitroBoost: 1.6 }); GameHelper.initTitleOverlay({ title: "APEX DRIFT", controls: ["WASD — Drive", "Shift — Nitro", "Space — Drift"], camera, onPlay });',
    loopSequence:
      'const state = vehicle.update(dt); if (state.nitroActive) EffectsHelper.spawnParticles(scene, car.position, { color: 0x38bdf8, count: 4 }); camera.position.lerp(vehicle.getChaseCameraPos(), 1 - Math.exp(-7 * dt)); camera.lookAt(car.position);',
    exactCodeExample:
      'AssetHelper.setSkybox(scene, "twilight"); const car = AssetHelper.createCar(scene, { color: 0xe11d48 }); const vehicle = VehicleHelper.createCarPhysics({ mesh: car, maxSpeed: 38, driftGrip: 0.92, nitroBoost: 1.6 });',
  },
  {
    name: 'VoxelHelper (Minecraft & Block Building)',
    category: 'game',
    requiredHelpers: ['VoxelHelper', 'TextureHelper', 'AssetHelper', 'EffectsHelper', 'ControlHelper', 'SoundHelper', 'GameHelper'],
    triggers: [/\b(minecraft|voxel|block\s*build|sandbox\s*block|mine\s*and\s*craft|mining|craft(?:ing)?|hotbar|cubes?\s*world)\b/i],
    whatItDoes:
      'Procedural voxel terrain world generation, raycast block targeting, place/remove block mutations, and selectable hotbar UI.',
    initSequence:
      'AssetHelper.setSkybox(scene, "emerald"); EffectsHelper.applyStudioLighting(scene, renderer, { palette: "emerald" }); const world = VoxelHelper.createWorld(scene, { size: 18 }); const controls = ControlHelper.attachFirstPerson(camera, { speed: 9 }); VoxelHelper.initHotbar(["grass", "dirt", "stone", "wood", "glass", "gold"]); GameHelper.initTitleOverlay({ title: "VOXEL CRAFT", controls: ["WASD — Move", "1-6 — Block", "Click — Break / Place"], camera, onPlay });',
    loopSequence:
      'controls.update(dt); const hit = VoxelHelper.raycastTarget(camera); /* Left-click: VoxelHelper.removeBlock(hit.hitPos.x, hit.hitPos.y, hit.hitPos.z); Right-click: VoxelHelper.placeBlock(hit.placePos.x, hit.placePos.y, hit.placePos.z, VoxelHelper.getSelectedBlock()); SoundHelper.play("hit"); */',
    exactCodeExample:
      'AssetHelper.setSkybox(scene, "emerald"); const world = VoxelHelper.createWorld(scene, { size: 18 }); VoxelHelper.initHotbar(["grass","dirt","stone","wood","glass","gold"]);',
  },
  {
    name: 'WorldHelper (Open World, GTA, Survival & City Exploration)',
    category: 'game',
    requiredHelpers: ['WorldHelper', 'TextureHelper', 'AssetHelper', 'EffectsHelper', 'ControlHelper', 'VehicleHelper', 'SoundHelper', 'GameHelper'],
    triggers: [
      /\b(open\s*world|gta|zelda|explor(?:e|er|ation)|city\s*roam|free\s*roam|day[\s/]*night|waypoint|survival|wilderness|island|forest\s*surviv|biome|ragdoll)\b/i,
    ],
    whatItDoes:
      'Open-world chunk streaming, enter/exit vehicle toggle, navigation waypoints, day/night sky cycle, survival meters (hunger/thirst/stamina), and ragdoll joints.',
    initSequence:
      'const world = WorldHelper.createOpenWorld(scene, { theme: "city", size: 160 }); EffectsHelper.applyStudioLighting(scene, renderer, { palette: "twilight", keepFog: true }); const player = AssetHelper.createCharacter(scene, { color: 0x06b6d4 }); const controls = ControlHelper.attachThirdPerson(camera, player, { speed: 12 }); WorldHelper.addWaypoint(scene, { x: 40, z: -40, label: "Objective" }); GameHelper.initTitleOverlay({ title: "SKYLINE ROAM", controls: ["WASD — Move", "F — Enter/Exit Vehicle"], camera, onPlay });',
    loopSequence:
      'controls.update(dt); WorldHelper.updateDayNight(scene, dt, 0.02); world.update?.(player.position); AssetHelper.animateCharacter(player, controls.isMoving ? "run" : "idle", dt);',
    exactCodeExample:
      'const world = WorldHelper.createOpenWorld(scene, { theme: "city", chunkSize: 60 }); WorldHelper.bindVehicleToggle(player, car, { key: "KeyF" }); WorldHelper.updateDayNight(scene, dt, 0.02);',
  },
  {
    name: 'StrategyHelper (Tower Defense, RTS, Tactics & Auto-Chess)',
    category: 'game',
    requiredHelpers: ['StrategyHelper', 'AssetHelper', 'SoundHelper', 'GameHelper'],
    triggers: [
      /\b(tower\s*defense|td\s*game|rts|strategy|tactics|tactical|auto[\s-]*chess|auto[\s-]*battler|squad|wave\s*defense|turret|base\s*defense|pathfind)\b/i,
    ],
    whatItDoes:
      'Tactical tile grids with A* pathfinding, tower managers with targeting/upgrades, squad controllers, and auto-battler boards.',
    initSequence:
      'AssetHelper.setSkybox(scene, "desert"); const grid = StrategyHelper.createGrid({ rows: 12, cols: 16, cellSize: 2 }); const td = StrategyHelper.createTowerManager(grid, waypoints); /* Or StrategyHelper.createSquadController(grid) / StrategyHelper.createAutoChessBoard({ rows: 6, cols: 8 }); */',
    loopSequence:
      'td.update(dt, enemies, { onFire: () => SoundHelper.play("laser"), onKill: (reward) => { gold += reward; SoundHelper.play("coin"); GameHelper.setScore(score += 10); } });',
    exactCodeExample:
      'const grid = StrategyHelper.createGrid({ rows: 12, cols: 16, cellSize: 2 }); const td = StrategyHelper.createTowerManager(grid, waypoints);',
  },
  {
    name: 'StoryHelper (RPG, Roguelike, Quest & Visual Novel)',
    category: 'game',
    requiredHelpers: ['StoryHelper', 'AssetHelper', 'ControlHelper', 'SoundHelper'],
    triggers: [
      /\b(rpg|roguelike|roguelite|story|adventure|quest|visual\s*novel|dialogue|inventory|dungeon|fantasy|knight|wizard|dragon|npc|interactive\s*fiction)\b/i,
    ],
    whatItDoes:
      'Typewriter dialogue overlays with speaker badges and branching choices, slot-based inventory grids, and roguelike upgrade card pickers.',
    initSequence:
      'AssetHelper.setSkybox(scene, "forest"); const inv = StoryHelper.createInventory({ slots: 8 }); StoryHelper.say({ speaker: "Guide", text: "Choose your path.", choices: ["Accept Quest", "Explore"], onChoice: (idx) => { SoundHelper.play("coin"); startBranch(idx); } });',
    loopSequence:
      '/* Update player/world movement; trigger StoryHelper.showRoguelikeCards(upgrades, (pick) => applyUpgrade(pick)) on level-up and StoryHelper.say(...) when interacting with NPCs. */',
    exactCodeExample:
      'StoryHelper.say({ speaker: "NPC", text: "Welcome traveler!", choices: ["Quest", "Leave"], onChoice: (i) => {} }); StoryHelper.createInventory({ slots: 8 });',
  },
  {
    name: 'PuzzleHelper (Match-3, 2048, Tetris, Slingshot & Maze)',
    category: 'game',
    requiredHelpers: ['PuzzleHelper', 'SoundHelper', 'JuiceHelper', 'GameHelper'],
    triggers: [
      /\b(puzzle|match[\s-]*3|candy|2048|tetris|tetromino|maze|labyrinth|sokoban|sliding\s*tiles|sudoku|wordle|memory\s*match|slingshot|angry\s*birds|connect\s*4|minesweeper|block\s*puzzle)\b/i,
    ],
    whatItDoes:
      'Interactive tile grids (Match-3 / 2048 / memory), falling-piece boards (Tetris), slingshot launchers, and procedural maze generators.',
    initSequence:
      'const board = PuzzleHelper.createTileGrid({ mode: "match3", rows: 8, cols: 8, onMatch: (pts) => { SoundHelper.play("coin"); GameHelper.setScore(score += pts); } }); /* Or createFallingBoard / createSlingshot / generateMaze(15, 15). */',
    loopSequence:
      'board.update?.(dt); /* Render crisp animated board state and particle bursts on matches/clears; call GameHelper.gameOver when no moves remain. */',
    exactCodeExample:
      'const grid = PuzzleHelper.createTileGrid({ mode: "match3" }); const maze = PuzzleHelper.generateMaze(15, 15);',
  },
  {
    name: 'TycoonHelper (Tycoon, Idle, Clicker, City Builder & Farm)',
    category: 'game',
    requiredHelpers: ['TycoonHelper', 'AssetHelper', 'SoundHelper', 'GameHelper'],
    triggers: [
      /\b(tycoon|idle|clicker|city\s*builder|farm(?:ing)?|restaurant\s*sim|cafe\s*sim|bakery\s*sim|factory|empire|business\s*sim|simulation|economy|upgrade\s*tree)\b/i,
    ],
    whatItDoes:
      'Economy engine with balance, passive income per second, compact number formatting, upgrade purchases, and buildable zone grids.',
    initSequence:
      'const econ = TycoonHelper.createEconomy({ startBalance: 500, incomePerSec: 12 }); const zones = TycoonHelper.createZoneGrid({ rows: 8, cols: 8, onBuild: (cell, item) => SoundHelper.play("coin") });',
    loopSequence:
      'econ.tick(dt); balanceEl.textContent = TycoonHelper.formatNumber(econ.getBalance()); rateEl.textContent = TycoonHelper.formatNumber(econ.getIncomePerSec()) + "/s";',
    exactCodeExample:
      'const econ = TycoonHelper.createEconomy({ startBalance: 1000, incomePerSec: 15 });',
  },
  {
    name: 'RhythmHelper (Music, Beat & Rhythm Games)',
    category: 'game',
    requiredHelpers: ['RhythmHelper', 'SoundHelper', 'JuiceHelper', 'GameHelper'],
    triggers: [
      /\b(rhythm|music\s*game|beat\s*game|piano\s*tiles|guitar\s*hero|bpm|tempo|dance\s*game|fnf|friday\s*night|osu|note\s*highway|synth\s*rhythm|drum\s*game)\b/i,
    ],
    whatItDoes:
      'BPM-synchronized falling-note lanes, timing judgment windows (Perfect/Good/Miss), combo tracking, and audio-synced beat callbacks.',
    initSequence:
      'const lanes = RhythmHelper.createLanes({ lanes: 4, bpm: 120, keys: ["KeyD", "KeyF", "KeyJ", "KeyK"], onHit: (grade, combo) => { SoundHelper.play("coin"); GameHelper.setScore(score += grade === "perfect" ? 100 : 50); }, onMiss: () => SoundHelper.play("hit") });',
    loopSequence:
      'lanes.update(dt); /* Draw glowing lane receptors, approaching beat notes, and combo multiplier synced to lanes.getBeatTime(). */',
    exactCodeExample:
      'const lanes = RhythmHelper.createLanes({ lanes: 4, bpm: 120 }); // loop: lanes.update(dt);',
  },
  {
    name: 'PartyHelper (Board Games, Chess, Checkers, Cards & Trivia)',
    category: 'game',
    requiredHelpers: ['PartyHelper', 'SoundHelper', 'GameHelper'],
    triggers: [
      /\b(party\s*game|board\s*game|chess|checkers|draughts|uno|cards?|card\s*game|poker|blackjack|solitaire|trivia|quiz\s*game|tic[\s-]*tac[\s-]*toe|ludo|domino(?:es)?|bingo|reversi|othello)\b/i,
    ],
    whatItDoes:
      'Turn-based board game engines (chess, checkers, grid boards), shuffle/draw card decks, and trivia question deck helpers.',
    initSequence:
      'const board = PartyHelper.createBoardOrDeck({ mode: "chess", onMove: () => SoundHelper.play("coin"), onWin: (winner) => { SoundHelper.play("win"); GameHelper.gameOver({ title: winner + " Wins", score, onRestart }); } });',
    loopSequence:
      '/* Event-driven turn updates via board.handleClick(cell) / board.draw(); invoke SoundHelper.play("hit") on invalid move and keep HUD turn indicator synced. */',
    exactCodeExample:
      'const board = PartyHelper.createBoardOrDeck({ mode: "chess" });',
  },
  {
    name: 'GameMaster (Live AI Chaos Director)',
    category: 'game',
    requiredHelpers: ['GameMaster', 'SoundHelper'],
    triggers: [
      /\b(director|chaos|game\s*master|dynamic\s*twist|dynamic\s*event|random\s*event|modifiers?|arcade\s*chaos|endless\s*wave)\b/i,
    ],
    whatItDoes:
      'Optional AI Chaos Director HUD toggle triggering dynamic mid-game twists every 15s (LOW_GRAVITY, SPEED_SURGE, SHIELD_DROP, BOSS_TAUNT, TRIVIA_TWIST, NPC_WHISPER) with offline fallbacks.',
    initSequence:
      'window.GameMaster?.init({ onTwist: (ev) => { /* Apply ev.type to window.GAME_CONFIG or spawn bonus */ SoundHelper.play("coin"); } });',
    loopSequence:
      '/* GameMaster manages its own timer; revert temporary modifier after ev.durationMs inside your update loop. */',
    exactCodeExample:
      'window.GameMaster?.init({ onTwist: (ev) => { /* handle ev.type */ } });',
  },
  {
    name: 'EnterpriseAppKernel (Zero-Key Full-Stack App Kernel & 4 Enterprise Engines)',
    category: 'app',
    requiredHelpers: ['EnterpriseAppKernel', 'UIHelper', 'AppHelper', 'DataHelper'],
    triggers: [
      /\b(enterprise|saas|app\s*kernel|cloud\s*auth|kv\s*db|excel\s*export|pdf\s*export|gridjs|chartjs|full[\s-]*stack)\b/i,
    ],
    whatItDoes:
      'Pre-loaded zero-key full-stack kernel exposing auth.signIn/getUser/signOut(), db.get/set/remove(), files.save(), chart(), table(), exportExcel(), exportPDF(), toast(), PLUS 4 enterprise engines: .payment (safe checkout/escrow/approvals), .security (RBAC/sanitizer/audit log), .workflow (event automations & Ask AI Co-Pilot), and .docs (PDF invoices, Excel/CSV import & offline sync).',
    initSequence:
      'const K = window.EnterpriseAppKernel; await K.auth.getUser(); K.security.applyDomGuards(); const records = (await K.db.get("app_records")) || []; K.workflow.mountCopilotButton(); K.docs.renderSyncBadge("#syncBadge");',
    loopSequence:
      '/* Event-driven updates persisted via K.db.set() with automatic offline queueing, workflow.emit() triggers, and tamper-evident audit logging. */',
    exactCodeExample:
      'const K = window.EnterpriseAppKernel; await K.db.set("app_records", rows); K.table("#tableRoot", cols, rows); K.chart("#chartCanvas", cfg);',
  },
  {
    name: 'EnterpriseAppKernel.payment (Safe Checkout, Escrow & Parent/Admin Approval)',
    category: 'app',
    requiredHelpers: ['EnterpriseAppKernel'],
    triggers: [
      /\b(payment|checkout|escrow|wallet|credits?|promo[\s-]*code|stripe|paypal|mada|stc\s*pay|apple\s*pay|approval|spending\s*limit|parent\s*approval|marketplace|store|shop|billing|order)\b/i,
    ],
    whatItDoes:
      'PCI-safe PaymentEngine supporting HTTPS external payment links (Stripe, PayPal, Mada, STC Pay, Apple Pay), built-in wallet/credits/promo codes, chained-hash Escrow Ledger (Held in Escrow -> Released on Delivery with TXN- IDs), and Parent/Admin Approval Queue with spending limits. Strictly forbids raw credit card/CVV inputs.',
    initSequence:
      'EnterpriseAppKernel.payment.configure({ currency: "USD", escrowEnabled: true, approvalEnabled: true, spendingLimit: 100 }); EnterpriseAppKernel.payment.renderCheckout("#checkout", { items, onSuccess: refresh }); EnterpriseAppKernel.payment.renderAdminPanel("#payAdmin");',
    loopSequence:
      '/* Use approveOrder(txId), rejectOrder(txId), releaseEscrow(txId), refundEscrow(txId), and verifyLedger() instead of mutating balances directly. */',
    exactCodeExample:
      'await EnterpriseAppKernel.payment.checkout({ items: [{ id: 1, name: "Pro Plan", qty: 1, price: 49 }], method: "wallet", promoCode: "SAVE10" });',
  },
  {
    name: 'EnterpriseAppKernel.security (RBAC, Sanitizer & Tamper-Proof Audit Log)',
    category: 'app',
    requiredHelpers: ['EnterpriseAppKernel'],
    triggers: [
      /\b(rbac|role|roles|admin|moderator|seller|permission|auth|login|security|audit|audit\s*log|sanitize|xss|rate[\s-]*limit|compliance|access\s*control)\b/i,
    ],
    whatItDoes:
      'SecurityEngine wiring Admin, Moderator, Seller, and Member roles onto puter.auth.getUser() with a live role-switcher preview, DOM/route guards, XSS sanitizer, form/price/URL/email validators, PCI card-field scanner, spam-click rate limiter, and chained-hash Admin Security Audit Trail.',
    initSequence:
      'const S = EnterpriseAppKernel.security; S.setRouteRoles({ "/security": ["Admin", "Moderator"] }); S.renderRoleSwitcher("#roleSlot"); S.applyDomGuards(); S.renderAuditLog("#auditSlot");',
    loopSequence:
      '/* Wrap privileged buttons in S.guardAction("records.delete", fn), validate inputs with S.validateForm(values, schema), throttle submits with S.rateLimit(key), and log with S.logAudit(action, details). */',
    exactCodeExample:
      'const clean = EnterpriseAppKernel.security.sanitize(rawInput); await EnterpriseAppKernel.security.logAudit("RECORD_UPDATED", { id });',
  },
  {
    name: 'EnterpriseAppKernel.workflow (Automations & Ask AI Co-Pilot)',
    category: 'app',
    requiredHelpers: ['EnterpriseAppKernel'],
    triggers: [
      /\b(workflow|automation|automate|trigger|rule|rules|webhook|notify|inventory|copilot|co[\s-]*pilot|ask\s*ai|forecast|smart\s*summary|insights?)\b/i,
    ],
    whatItDoes:
      'WorkflowEngine running Trigger -> Condition -> Action automations (e.g., on ORDER_PAID deduct inventory, notify toast, refresh charts) plus a working Ask AI Co-Pilot / Smart Forecast assistant with deterministic offline fallback.',
    initSequence:
      'const W = EnterpriseAppKernel.workflow; W.registerDefaultOrderAutomations({ onRefresh: render }); W.onEvent("ORDER_PAID", { name: "VIP Alert", condition: { field: "total", op: ">", value: 200 }, action: () => EnterpriseAppKernel.toast("VIP order!", "success") }); W.mountCopilotButton();',
    loopSequence:
      '/* Emit domain events via W.emit("RECORD_CREATED", payload) and mount inline AI chat via W.renderCopilot("#copilot", { mode: "inline" }). */',
    exactCodeExample:
      'const reply = await EnterpriseAppKernel.workflow.askCopilot("Forecast next month revenue"); EnterpriseAppKernel.workflow.renderCopilot("#copilot", { mode: "inline" });',
  },
  {
    name: 'EnterpriseAppKernel.docs (PDF Invoices, Excel/CSV Import & Offline Sync)',
    category: 'app',
    requiredHelpers: ['EnterpriseAppKernel'],
    triggers: [
      /\b(invoice|receipt|pdf|jspdf|excel|xlsx|csv|spreadsheet|import|bulk\s*import|export|report|offline|sync|queue)\b/i,
    ],
    whatItDoes:
      'DataDocEngine generating branded jsPDF invoices/receipts/reports, bulk-importing .xlsx/.csv spreadsheets via SheetJS (with XSS & formula-injection safety), exporting filtered tables to .xlsx/CSV, and queueing offline writes for auto-sync to puter.kv on reconnect.',
    initSequence:
      'const D = EnterpriseAppKernel.docs; D.renderSyncBadge("#syncSlot"); D.renderImportButton("#importSlot", (res) => handleImportedRows(res.rows));',
    loopSequence:
      '/* Call D.generateInvoice(tx), D.exportPDF(title, rows), D.exportExcel("records.xlsx", rows), or D.syncOfflineQueue() on demand. */',
    exactCodeExample:
      'await EnterpriseAppKernel.docs.generateInvoice(tx); await EnterpriseAppKernel.docs.exportExcel("orders.xlsx", filteredRows);',
  },
  {
    name: 'ExternalWidgetHelper (Maps, Media Players, Charts & Social Embeds)',
    category: 'app',
    requiredHelpers: ['ExternalWidgetHelper'],
    triggers: [
      /\b(map|maps|openstreetmap|location|youtube|vimeo|spotify|soundcloud|video\s*player|audio\s*player|podcast|embed|codepen|figma|widget|social\s*embed)\b/i,
    ],
    whatItDoes:
      'Zero-trust allowlisted widget embedder supporting interactive OpenStreetMap maps (embedMap), YouTube/Vimeo video players (embedVideo), Spotify/SoundCloud audio players (embedAudio), charts with offline fallback (embedChart), and CodePen/Figma/HTTPS link cards (embedSocial) with 0 console errors.',
    initSequence:
      'ExternalWidgetHelper.embedMap("#mapSlot", { lat: 24.7136, lng: 46.6753, zoom: 12, label: "Headquarters" }); ExternalWidgetHelper.embedVideo("#videoSlot", { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });',
    loopSequence:
      '/* Call embedMap, embedVideo, embedAudio, embedChart, embedSocial, or embed(target, { kind, ...opts }) on view mount or filter change. */',
    exactCodeExample:
      'ExternalWidgetHelper.embed("#chartSlot", { kind: "chart", title: "Weekly Visits", labels: ["Mon","Tue","Wed"], data: [120, 190, 160] });',
  },
  {
    name: 'ServerlessCloudKernel (Trystero WebRTC Rooms & Gun.js/SEA Signed Leaderboards)',
    category: 'both',
    requiredHelpers: ['ServerlessCloudKernel', 'ZeroTrustShield'],
    triggers: [
      /\b(trystero|gun\.?js|gun\b|serverless|webrtc|p2p|decentralized|room\s*multiplayer|signed\s*leaderboard|leaderboard|multiplayer|co[\s-]*op|poll|vote|voting|realtime|real[\s-]*time\s*sync)\b/i,
    ],
    whatItDoes:
      'Serverless peer-to-peer multiplayer and signed persistence kernel using Trystero WebRTC rooms (with BroadcastChannel/PeerHelper/local fallback) plus Gun.js/SEA signed leaderboards, votes, and KV storage (with SHA-256 verification and localStorage fallback) with 0 console errors.',
    initSequence:
      'const room = await ServerlessCloudKernel.joinRoom("arena-1"); room.on("move", (pos, peerId) => updatePeer(peerId, pos)); const top = await ServerlessCloudKernel.getLeaderboard("main", 10);',
    loopSequence:
      '/* Send state via room.send("move", data); record signed scores via submitScore(board, name, score); record signed votes via castVote(poll, option, voter). */',
    exactCodeExample:
      'await ServerlessCloudKernel.submitScore("daily", "Player1", 2450); const tally = await ServerlessCloudKernel.castVote("challenge-1", "entry-a");',
  },
  {
    name: 'UIHelper & AppHelper & DataHelper (Core Web App Shell, Charts, Routing & Storage)',
    category: 'app',
    requiredHelpers: ['UIHelper', 'AppHelper', 'DataHelper'],
    triggers: [
      /\b(dashboard|analytics|chart|charts|graph|report|reporting|admin|saas|kpi|metrics?|tracker|portal|workspace|multi[\s-]*page|router|settings|profile|overview|monitor|budget|expense|fitness|health\s*app|recipe|weather|travel|event|directory|web\s*app|website)\b/i,
    ],
    whatItDoes:
      'Bundled Chart.js wrapper (UIHelper.chart), toast notifications, accessible modals, CSV export, hash-based Back/Forward router (AppHelper.router), and persistent collection storage (DataHelper).',
    initSequence:
      'const seed = DataHelper.getAll("records"); if (!seed.length) DataHelper.save("records", initialSampleRows); AppHelper.router({ "/overview": renderOverview, "/records": renderRecords, "/settings": renderSettings }); UIHelper.chart("mainChart", { type: "line", labels, data, label: "Monthly Trend" });',
    loopSequence:
      '/* ZERO idle requestAnimationFrame loops. Wire click/input/submit/change via DOMContentLoaded + event delegation; call DataHelper.save/remove, re-render active view, and confirm with UIHelper.toast("Saved", "success") or UIHelper.modal(...). */',
    exactCodeExample:
      'AppHelper.router({ "/overview": renderOverview, "/items": renderItems }); UIHelper.chart("kpiChart", { type: "bar", labels: ["Mon","Tue"], data: [12, 19], label: "Sessions" }); UIHelper.toast("Ready", "success");',
  },
  {
    name: 'BusinessHelper (CRM, Kanban, Tables, Booking & Invoicing)',
    category: 'app',
    requiredHelpers: ['BusinessHelper', 'UIHelper', 'AppHelper', 'DataHelper'],
    triggers: [
      /\b(crm|kanban|invoic(?:e|ing)|billing|finance|accounting|booking|appointment|scheduler|scheduling|inventory|warehouse|pos|point\s*of\s*sale|pipeline|deals|clients?|payroll|hr|clinic|salon|hotel\s*book|project\s*management|jira|trello|erp)\b/i,
    ],
    whatItDoes:
      'Interactive Kanban boards, searchable/exportable data tables, booking calendars, and formatted invoice/financial summary builders.',
    initSequence:
      'const savedDeals = DataHelper.getAll("deals"); const kanban = BusinessHelper.createKanban({ container: "#kanbanRoot", columns: ["Lead", "Contacted", "Proposal", "Won"], cards: savedDeals.length ? savedDeals : starterDeals, onChange: (cards) => { DataHelper.save("deals", cards); UIHelper.toast("Pipeline updated", "success"); } }); /* Or createDataTable / createBookingCalendar / createInvoiceSummary. */',
    loopSequence:
      '/* Event-driven updates on drag/move, filter/search, form submit (new deal/invoice/booking), and UIHelper.exportCSV("report.csv", rows). */',
    exactCodeExample:
      'const kanban = BusinessHelper.createKanban({ columns: ["Lead","Contacted","Won"], cards: [] });',
  },
  {
    name: 'AIToolHelper & EndlockAI (AI Generators, Tutors, Flashcards & Study)',
    category: 'app',
    requiredHelpers: ['AIToolHelper', 'EndlockAI', 'UIHelper', 'DataHelper'],
    triggers: [
      /\b(ai\s*tutor|ai\s*writer|ai\s*generator|ai\s*assistant|ai\s*tool|flashcards?|study\s*app|quiz\s*generator|summarizer|explainer|prompt\s*studio|copywriter|translator|resume\s*builder|interview\s*prep|course\s*generator|homework|learning\s*app)\b/i,
    ],
    whatItDoes:
      'Pre-built structured AI generator forms and interactive flashcard/quiz widgets wired directly into window.EndlockAI.ask().',
    initSequence:
      'const gen = AIToolHelper.createGeneratorForm({ container: "#genRoot", fields: ["Topic", "Tone"], systemPrompt: "Write clear, concise, actionable output.", onResult: (res) => { DataHelper.save("history", res); UIHelper.toast("Generated!", "success"); } }); /* Or AIToolHelper.createFlashcardsAndQuiz({ container: "#studyRoot", cards }); */',
    loopSequence:
      '/* Triggered on form submit, card flip, or quiz answer; store saved outputs via DataHelper.save and display loading + error states cleanly. */',
    exactCodeExample:
      'const gen = AIToolHelper.createGeneratorForm({ fields: ["Topic"], systemPrompt: "Explain simply", onResult: (res) => {} });',
  },
  {
    name: 'CommerceHelper (Storefront, Cart, Catalog & QR Menu)',
    category: 'app',
    requiredHelpers: ['CommerceHelper', 'UIHelper', 'AppHelper', 'DataHelper'],
    triggers: [
      /\b(store|storefront|shop|shopping|cart|checkout|ecommerce|e-commerce|marketplace|product\s*catalog|catalog|menu|qr\s*menu|restaurant\s*menu|cafe\s*menu|bakery|boutique|merch|pricing\s*store|order\s*online)\b/i,
    ],
    whatItDoes:
      'Shopping cart drawer with quantity/promo codes, filterable product/menu catalog grid, and checkout summary modal.',
    initSequence:
      'const cart = CommerceHelper.createCart({ currency: "$", promoCodes: { SAVE10: 0.1 }, onChange: (items) => DataHelper.save("cart", items) }); CommerceHelper.createFilterCatalog({ container: "#catalogRoot", items: starterProducts, categories: ["All", "Featured", "New"], onAdd: (item) => { cart.add(item); UIHelper.toast(item.name + " added", "success"); } });',
    loopSequence:
      '/* Event-driven updates on category/search filter, Add to Cart, cart quantity +/-/remove, promo code apply, and Checkout modal confirmation. */',
    exactCodeExample:
      'const cart = CommerceHelper.createCart({ currency: "$", promoCodes: { SAVE10: 0.1 } });',
  },
  {
    name: 'ProductivityHelper (Pomodoro, Habits, Todos, Notes & Wiki)',
    category: 'app',
    requiredHelpers: ['ProductivityHelper', 'UIHelper', 'AppHelper', 'DataHelper'],
    triggers: [
      /\b(pomodoro|focus\s*timer|habit|streak|notes?|notebook|wiki|markdown|todo|to[\s-]*do|task\s*list|tasks|planner|daily\s*planner|journal|diary|bookmark|calendar\s*planner|time\s*block|portfolio|notion|obsidian)\b/i,
    ],
    whatItDoes:
      'Pomodoro focus timer, habit streak grid, Markdown preview/editor, and structured task/note productivity widgets.',
    initSequence:
      'const pomo = ProductivityHelper.createPomodoro({ container: "#timerRoot", workMin: 25, breakMin: 5, onComplete: () => UIHelper.toast("Session complete!", "success") }); const habits = ProductivityHelper.createHabitGrid({ container: "#habitRoot", habits: starterHabits, onToggle: (state) => DataHelper.save("habits", state) }); /* Or createMarkdownViewer. */',
    loopSequence:
      '/* Event-driven timer start/pause/reset (setInterval only while running), habit toggles, task/note CRUD persisted in DataHelper. */',
    exactCodeExample:
      'const pomo = ProductivityHelper.createPomodoro({ workMin: 25 });',
  },
  {
    name: 'CommunityHelper (Live Chat, Polls, Forums & Leaderboards)',
    category: 'app',
    requiredHelpers: ['CommunityHelper', 'UIHelper', 'AppHelper', 'DataHelper'],
    triggers: [
      /\b(community|forum|social|feed|chat\s*app|messaging|messenger|poll|polls|voting|vote|survey|leaderboard|scoreboard\s*app|club|group\s*chat|discussion|comments?|q&a|feedback\s*board)\b/i,
    ],
    whatItDoes:
      'Real-time chat room UI, interactive polls with live vote bars, and ranked leaderboard widgets backed by DataHelper/EndlockDB.',
    initSequence:
      'const chat = CommunityHelper.createRealtimeChat({ container: "#chatRoot", channel: "general", messages: starterMessages, onSend: (msg) => DataHelper.save("messages", msg) }); CommunityHelper.createPollAndLeaderboard({ container: "#pollRoot", polls: starterPolls, leaders: starterLeaders });',
    loopSequence:
      '/* Event-driven message send, vote click, channel switch, and live leaderboard resort persisted via DataHelper (or EndlockDB when shared). */',
    exactCodeExample:
      'CommunityHelper.createRealtimeChat({ container: "#chatRoot", channel: "general" }); CommunityHelper.createPollAndLeaderboard({ container: "#pollRoot" });',
  },
  {
    name: 'PeerHelper (P2P WebRTC Multiplayer & Room Sync)',
    category: 'both',
    requiredHelpers: ['PeerHelper'],
    triggers: [/\b(multiplayer|multi[\s-]*player|co[\s-]*op|pvp|1v1|2\s*player|online\s*room|room\s*code|peer|p2p|webrtc|host\s*game|join\s*game|collaborat(?:e|ive)|live\s*sync)\b/i],
    whatItDoes:
      'Serverless peer-to-peer WebRTC room hosting with 4-letter codes, room joining, and low-latency state synchronization.',
    initSequence:
      '/* Wire Host/Join buttons: const code = await PeerHelper.host(); or await PeerHelper.join(inputCode); display the 4-letter room code clearly. */',
    loopSequence:
      '/* Inside update/event handler when connected: PeerHelper.sync(myState, (remoteState) => applyRemoteState(remoteState)); include solo fallback when offline. */',
    exactCodeExample:
      'const code = await PeerHelper.host(); PeerHelper.sync(myData, (remote) => {});',
  },
  {
    name: 'FileHelper (Creator Uploaded Files: CSV, JSON, Text, Images & Audio)',
    category: 'both',
    requiredHelpers: ['FileHelper'],
    triggers: [
      /\b(csv|json\s*file|upload(?:ed)?|attachment|import\s*file|parse\s*file|spreadsheet|excel|xlsx|tsv|creator_files|audio\s*file|mp3|wav|ogg|sound\s*file|image\s*file|sprite\s*sheet|texture\s*file|file\s*reader|data\s*import|dropzone)\b/i,
    ],
    whatItDoes:
      'Reads creator-attached or uploaded files from window.CREATOR_FILES via getUrl, readText, readJson, readCsv, loadAudio, and loadImage.',
    initSequence:
      'const files = window.CREATOR_FILES || []; const rows = files.some(f => f.name.endsWith(".csv")) ? await FileHelper.readCsv(files.find(f => f.name.endsWith(".csv")).name) : []; /* Or FileHelper.readJson / readText / loadImage / loadAudio / getUrl. */',
    loopSequence:
      '/* Also wire <input type="file"> change events so users can upload/replace CSV, JSON, image, or audio files at runtime and re-render immediately. */',
    exactCodeExample:
      'const rows = await FileHelper.readCsv("data.csv"); const img = await FileHelper.loadImage("hero.png");',
  },
  {
    name: 'SpriteGenHelper (Free Text-to-2D-Sprite & Custom AI Textures)',
    category: 'both',
    requiredHelpers: ['SpriteGenHelper'],
    triggers: [
      /\b(ai(?:[\s-]+generated)?\s*(?:\w+\s+){0,2}(?:textures?|sprites?|logos?|portraits?|icons?|art)|custom\s*(?:ai\s*)?(?:textures?|sprites?|logos?|portraits?|icons?)|text[\s-]*to[\s-]*(?:2d[\s-]*)?(?:sprites?|textures?)|generated\s*(?:textures?|sprites?)|pollinations)\b/i,
    ],
    whatItDoes:
      'Returns instant CanvasTexture placeholders via generateTexture(prompt, { repeat }) that hot-swap seamlessly to Pollinations AI images with fallback, plus generateSprite(prompt) for 2D sprites, RPG portraits, item icons, and custom app logos.',
    initSequence:
      'const floorTex = window.SpriteGenHelper.generateTexture("weathered neon stone floor tiles", { repeat: 8 }); const badgeImg = window.SpriteGenHelper.generateSprite("minimalist cyberpunk emblem logo");',
    loopSequence:
      '/* Hot-swaps automatically with needsUpdate = true; graceful procedural fallback activates if offline. Never block startup awaiting image load. */',
    exactCodeExample:
      'const tex = SpriteGenHelper.generateTexture("mossy castle bricks", { repeat: 6 }); const portrait = SpriteGenHelper.generateSprite("pixel art knight portrait");',
  },
  {
    name: 'RealismHelper (Visual Realism, PBR Materials & Studio Lighting)',
    category: 'game',
    requiredHelpers: ['RealismHelper'],
    triggers: [
      /\b(realistic|realism|photoreal|pbr|studio\s*light(?:ing)?|realistic\s*light(?:ing)?|realistic\s*(?:grass|metal|asphalt|fabric|glass|stone|water)|high[\s-]*craft|cinematic\s*light(?:ing)?|aaa\s*graphics|shadows?|reflection)\b/i,
    ],
    whatItDoes:
      'Upgrades 3D scenes with ACESFilmic tone mapping, PCFSoft shadows, 3-point key/hemisphere/rim lighting, atmospheric depth fog, procedural PMREM neutral studio environment, and PBR materials via makeRealisticMaterial(type, color).',
    initSequence:
      'window.RealismHelper.enhanceScene(scene, renderer, { palette: "twilight" }); const roadMat = window.RealismHelper.makeRealisticMaterial("asphalt", 0x1e293b); const glassMat = window.RealismHelper.makeRealisticMaterial("glass", 0x93c5fd);',
    loopSequence:
      '/* Call enhanceScene once right after building the scene/arena; share makeRealisticMaterial outputs with SmoothEngine.getMaterial to avoid per-frame allocations. */',
    exactCodeExample:
      'RealismHelper.enhanceScene(scene, renderer); const mat = RealismHelper.makeRealisticMaterial("metal", 0x94a3b8);',
  },
  {
    name: 'AssetHelper.loadGLB (Real .glb 3D Models & Animations)',
    category: 'game',
    requiredHelpers: ['AssetHelper.loadGLB'],
    triggers: [
      /\.(?:glb|gltf)\b|\b(glb|gltf|3d\s*model|animated\s*model|robot(?:\s*glb|\s*model)?|soldier(?:\s*glb|\s*model)?|fox(?:\s*glb|\s*model)?|truck(?:\s*glb|\s*model)?|helmet(?:\s*glb|\s*model)?|parrot(?:\s*glb|\s*model)?|rigged\s*character)\b/i,
    ],
    whatItDoes:
      'Loads creator-uploaded .glb files (via FileHelper) or built-in open-source CDN presets ("robot", "soldier", "fox", "truck", "helmet", "parrot") with automatic Box3 bottom-center normalization, AnimationMixer clip playback, and procedural multi-part fallback.',
    initSequence:
      'const hero = window.AssetHelper.loadGLB(scene, "robot", { scale: 1.2, onLoad: (m) => m.userData.play("Idle") }); /* Or pass an uploaded .glb filename or https:// URL. */',
    loopSequence:
      '/* AnimationMixers auto-advance inside SmoothEngine.loop and renderer.render; switch clips with hero.userData.play("Running" | "Idle" | "Walk"). */',
    exactCodeExample:
      'const robot = AssetHelper.loadGLB(scene, "robot", { scale: 1.1 }); robot.userData.play("Walk");',
  },
  {
    name: 'CloudMultiplayerHelper (Hosted Multiplayer Rooms & Global Leaderboard)',
    category: 'both',
    requiredHelpers: ['CloudMultiplayerHelper'],
    triggers: [
      /\b(multiplayer|multi[\s-]*player|online\s*multiplayer|online\s*room|global\s*leaderboard|leaderboard|high\s*scores?|top\s*10|top\s*scores?|hosted\s*room|co[\s-]*op|pvp|1v1|room\s*code|online\s*match|live\s*streak)\b/i,
    ],
    whatItDoes:
      'Provides free hosted online room synchronization via joinRoom(roomCode, onSync) and persistent top-10 global leaderboards via submitScore(gameId, name, score) and getLeaderboard(gameId, limit), backed by /api/multiplayer with automatic BroadcastChannel and localStorage offline fallbacks.',
    initSequence:
      'const room = window.CloudMultiplayerHelper.joinRoom("ARENA1", (players, selfId) => renderRemotePlayers(players, selfId), { name: playerName }); const topScores = await window.CloudMultiplayerHelper.getLeaderboard("my-game", 10);',
    loopSequence:
      '/* Call room.send({ x, y, z, ry, score }) when moving (auto-throttled). On game over, call await CloudMultiplayerHelper.submitScore("my-game", playerName, finalScore) and re-render the top-10 board. */',
    exactCodeExample:
      'const room = CloudMultiplayerHelper.joinRoom("CUP1", (players) => {}); await CloudMultiplayerHelper.submitScore("soccer", "Alex", 3);',
  },
  {
    name: 'SmoothEngine (60fps Clamped Game Loop, Pooling & Adaptive DPR)',
    category: 'game',
    requiredHelpers: ['SmoothEngine'],
    triggers: [
      /\b(60\s*fps|smooth\s*engine|object\s*pool|adaptive\s*dpr|3d|three\.?js|webgl|high\s*performance|delta\s*time|arcade\s*game)\b/i,
    ],
    whatItDoes:
      'Provides a 60fps clamped-delta loop (dt <= 0.033s) with software-WebGL fenceSync pacing, adaptive GPU pixel ratio, automatic GLB mixer updates, object pooling (createPool), material caching (getMaterial), and scratch Vector3 ring buffers (vec3).',
    initSequence:
      'const bulletPool = window.SmoothEngine.createPool(() => new THREE.Mesh(geo, mat), (b) => b.position.set(0, 0, 0), 30); const engine = window.SmoothEngine.loop((dt) => { updateGame(dt); renderer.render(scene, camera); });',
    loopSequence:
      '/* Reuse pooled projectiles via bulletPool.acquire()/release(), cache materials via SmoothEngine.getMaterial(key, factory), and never allocate new geometries/materials per frame. */',
    exactCodeExample:
      'SmoothEngine.loop((dt) => { controls.update(dt); renderer.render(scene, camera); });',
  },
  {
    name: 'BabylonAAAKernel (WebGPU + Havok WASM + HDRI & Real .glb/PBR Kernel)',
    category: 'game',
    requiredHelpers: ['BabylonAAAKernel'],
    triggers: [
      /\b(babylon(?:\.?js)?|webgpu|havok|unstoppable|aaa\s*3d|console[\s-]*grade|photoreal(?:istic)?\s*3d|hdri|high[\s-]*graphics\s*3d|rigged\s*(?:\.?glb|skeletal|character)|hvgirl|havok\s*physics|realistic\s*3d|football\s*career|arena\s*shooter|open[\s-]*world\s*city|action\s*rpg|street\s*racing|voxel\s*survival)\b/i,
    ],
    whatItDoes:
      'Loads official Babylon.js CDN + Loaders + Havok WASM on demand. Auto-selects BABYLON.WebGPUEngine (silent fallback to WebGL2 Engine), enables HavokPlugin rigid-body physics, applies photorealistic HDRI environmentSpecular.env reflections + skybox, configures ACES tone-mapped DefaultRenderingPipeline (samples=4, bloomThreshold=0.8, bloomWeight=0.35), and exposes verified zero-key rigged .glb models (hvGirl, dummy, plane, ufo) and PBR albedo/normal textures (grass, floor, rock).',
    initSequence:
      'const k = await window.BabylonAAAKernel.init("#renderCanvas", { gravity: -9.81, skyboxBlur: 0.22 }); k.createGround({ width: 120, height: 120, texture: "grass" }); const hero = await k.loadModel("hvGirl", { position: { x: 0, y: 0, z: 0 } }); hero.play("Idle");',
    loopSequence:
      '/* Drive updates with k.run((dt, scene, engine) => { updateGame(dt); }); switch hero animations via hero.play("Walk" | "Idle" | "Samba"); use k.createPhysicsBody(mesh, "BOX"|"SPHERE"|"CAPSULE", { mass }) for Havok rigid bodies. */',
    exactCodeExample:
      'const k = await BabylonAAAKernel.init(canvas); k.createGround({ texture: "floor", size: 80 }); const hero = await k.loadModel("hvGirl"); k.run((dt) => update(dt));',
  },
  {
    name: 'AppDesignHelper (Modern Shapes, Bento Layouts & Responsive App Shell)',
    category: 'app',
    requiredHelpers: ['AppDesignHelper'],
    triggers: [
      /\b(bento|hero\s*wave|app\s*shell|sidebar|drawer|dark\/light|dark\s*mode|light\s*mode|skeleton|shimmer|landing\s*page|saas|dashboard|web\s*app|website|portal|workspace|modern\s*ui|responsive\s*nav)\b/i,
    ],
    whatItDoes:
      'Provides heroWave(theme) layered SVG waves & glowing geometric blobs, bentoGrid(cards) glassmorphic Bento cards with 1px borders and hover lift, createAppShell({ title, navItems, theme }) responsive sidebar + mobile drawer + dark/light toggle + Inter/Plus Jakarta Sans typography, and skeleton(rows) loading shimmers.',
    initSequence:
      'const shell = window.AppDesignHelper.createAppShell({ container: "#app", title: "App Name", theme: "light", navItems: [{ id: "overview", label: "Overview", icon: "📊" }, { id: "billing", label: "Billing", icon: "💳" }], onNavigate: (id) => renderView(id) }); shell.main.appendChild(window.AppDesignHelper.heroWave("indigo", { height: 140 })); window.AppDesignHelper.bentoGrid(cards, "#bentoRoot");',
    loopSequence:
      '/* Use shell.setActive(id) and shell.setContent(node) on navigation; show AppDesignHelper.skeleton(4, container) while loading async data. Keep total app concise under 450 lines. */',
    exactCodeExample:
      'const shell = AppDesignHelper.createAppShell({ title: "Studio", navItems: [{ id: "home", label: "Home" }], theme: "light" }); AppDesignHelper.bentoGrid([{ title: "Revenue", value: "$12,400", span: 2 }], shell.main);',
  },
  {
    name: 'SafePaymentHelper (PCI-Safe Checkout, Subscriptions & Transaction Ledger)',
    category: 'app',
    requiredHelpers: ['SafePaymentHelper'],
    triggers: [
      /\b(payment|checkout|stripe|lemonsqueezy|lemon\s*squeezy|paddle|paypal|subscription|pricing|billing|plan|plans|membership|store|storefront|shop|ecommerce|e-commerce|marketplace|cart|booking|appointment|reservation|ticket|tickets|course|invoice|saas|order\s*history|ledger|receipt)\b/i,
    ],
    whatItDoes:
      'PCI-safe createCheckout({ items, currency, promoCodes, taxRate, checkoutUrl, onSuccess }) with itemized summary, promo discount calculator, tax/subtotal math, verified HTTPS Stripe/LemonSqueezy/Paddle/PayPal handoff, and printable receipt (strictly forbidding raw credit card/CVV fields), plus ledger() order history table with Paid/Pending/Refunded status badges.',
    initSequence:
      'const checkout = window.SafePaymentHelper.createCheckout({ container: "#checkoutRoot", title: "Pro Plan", currency: "USD", items: [{ name: "Pro Monthly", qty: 1, price: 29, interval: "mo" }], promoCodes: { SAVE20: 0.2 }, taxRate: 0.08, checkoutUrl: "", onSuccess: () => ledger.refresh() }); const ledger = window.SafePaymentHelper.ledger("#ledgerRoot");',
    loopSequence:
      '/* NEVER render raw credit card, CVV, or expiry <input> fields. Call checkout.updateItems(cartItems) when cart changes and ledger.refresh() after new orders. */',
    exactCodeExample:
      'SafePaymentHelper.createCheckout({ items: [{ name: "Pro Plan", price: 19, qty: 1 }], currency: "USD", promoCodes: { SAVE10: 0.1 }, checkoutUrl: "" }); SafePaymentHelper.ledger("#orders");',
  },
  {
    name: 'AppSafetyHelper (Automatic Security, XSS Shield, Rate Limit & Audit)',
    category: 'app',
    requiredHelpers: ['AppSafetyHelper'],
    triggers: [
      /\b(safety|security|xss|sanitize|rate\s*limit|spam|audit|privacy|parental|shield|form|chat|comment|comments|input|user\s*input|saas|dashboard|web\s*app|website|community)\b/i,
    ],
    whatItDoes:
      'Protects every web app with sanitize(str) (strips <script>, onerror=, javascript: XSS), rateLimit(actionKey, maxPerMin) (blocks spam clicks/submits), audit(code) (blocks raw credit-card fields, plaintext passwords in localStorage, and exposed sk- keys, displaying a green "🛡️ Safety Verified" badge), and safetyFooter() (clean privacy & parental/user safety notice).',
    initSequence:
      'const audit = window.AppSafetyHelper.audit(null, { container: "#safetyBadgeSlot" }); window.AppSafetyHelper.safetyFooter({ container: shell.main, appName: "App Name" });',
    loopSequence:
      '/* Before saving or rendering any user input, call const clean = AppSafetyHelper.sanitize(raw); gate submit/click handlers with if (!AppSafetyHelper.rateLimit("submit", 15)) { AppProHelper.toast("Please wait a moment", "warning"); return; }. */',
    exactCodeExample:
      'const safe = AppSafetyHelper.sanitize(input.value); if (!AppSafetyHelper.rateLimit("post", 10)) return; AppSafetyHelper.audit(); AppSafetyHelper.safetyFooter("#footer");',
  },
  {
    name: 'AppProHelper (Toasts, Confirm Dialogs, Undo/Redo, Exports & Empty States)',
    category: 'app',
    requiredHelpers: ['AppProHelper'],
    triggers: [
      /\b(toast|notification|confirm|dialog|undo|redo|history|export|csv|json|download|empty\s*state|blank\s*state|polish|saas|dashboard|web\s*app|website|tracker|planner|crm)\b/i,
    ],
    whatItDoes:
      'Provides toast(msg, type) non-blocking popups, confirm(msg, onConfirm) clean confirmation dialogs (also Promise-returning), createHistory(initialState) undo/redo stack, exportData(filename, rows, "csv"|"json") 1-click download with formula-injection safety, and emptyState({ icon, title, ctaText, onAction }) so screens are never blank.',
    initSequence:
      'const history = window.AppProHelper.createHistory(initialRows); if (!rows.length) window.AppProHelper.emptyState({ container: "#listRoot", icon: "✨", title: "No items yet", ctaText: "Create first item", onAction: openCreateModal });',
    loopSequence:
      '/* Call AppProHelper.toast("Saved", "success") on actions, AppProHelper.confirm("Delete item?", () => removeItem(id), { danger: true }) before deletes, and AppProHelper.exportData("report", rows, "csv") for downloads. */',
    exactCodeExample:
      'AppProHelper.toast("Saved!", "success"); AppProHelper.confirm("Delete?", () => {}); AppProHelper.exportData("items", rows, "csv"); AppProHelper.emptyState({ icon: "📦", title: "Empty", ctaText: "Add", onAction: () => {} });',
  },
  {
    name: 'ProAudioEngine (Layered Procedural SFX, Adaptive Dynamic Music & 3D Spatial Audio)',
    category: 'both',
    requiredHelpers: ['ProAudioEngine'],
    triggers: [
      /\b(sound|sounds|audio|sfx|music|soundtrack|spatial|panning|3d\s*audio|kick|goal|gunshot|explosion|sword|jump|coin|powerup|crowd|chime|game|arcade|soccer|football|shooter|racing|platformer|rpg|fighter|battle|rhythm|puzzle|app|dashboard|saas)\b/i,
    ],
    whatItDoes:
      'Pre-loaded zero-MP3, zero-CORS Web Audio synthesizer auto-unlocked on the first tap/click/key with a built-in preview Audio Mixer pill (SFX, Music, Mute All). Exposes ProAudioEngine.play(name, pos3D?) for 15 layered SFX (kick, goal_roar, crossbar_clang, gunshot, explosion, sword_clash, jump, coin, powerup, hit, crowd_swell, ui_click, ui_success, ui_pop, ui_error) with automatic Babylon.js 3D stereo panning & distance attenuation relative to the active camera, plus ProAudioEngine.setMusicMood("calm" | "intense" | "victory" | "off") adaptive dynamic synth music (auto-raises tempo, adds drums, and opens the low-pass filter in intense mode).',
    initSequence:
      '/* In games (unless creator asked for no sound): */ window.ProAudioEngine?.setMusicMood("calm"); /* In apps: subtle click chimes run automatically; trigger ProAudioEngine?.play("ui_success" | "ui_pop" | "ui_error") on key actions. */',
    loopSequence:
      '/* Call window.ProAudioEngine?.play("kick", ball.position) / play("gunshot", muzzlePos) / play("explosion", hitPos) / play("goal_roar") / play("coin") / play("hit") on gameplay events. Switch mood via ProAudioEngine?.setMusicMood("intense") during boss fights, shrinking storms, or final match minute, and "victory" on win. */',
    exactCodeExample:
      'ProAudioEngine.setMusicMood("calm"); ProAudioEngine.play("kick", ball.position); ProAudioEngine.play("goal_roar"); ProAudioEngine.setMusicMood("intense");',
  },
];

const PAYMENT_APP_INTENT_REGEX =
  /\b(stores?|storefronts?|shops?|shopping|cart|checkout|ecommerce|e-commerce|marketplaces?|merch|boutiques?|baker(?:y|ies)|cafes?|restaurants?|menus?|bookings?|appointments?|reservations?|schedulers?|salons?|clinics?|hotels?|saas|subscriptions?|pricing|billing|payments?|stripe|lemonsqueezy|paddle|paypal|invoices?|plans?|memberships?|tickets?|courses?|orders?|ledgers?|receipts?|pos|sell|buy)\b/i;

export function getMatchedToolsForPrompt(
  prompt: string,
  creationType?: CreationType
): ToolRegistryItem[] {
  const query = (prompt || '').toLowerCase();

  // Score ALL registry entries so blended multi-genre / game+app prompts combine every needed helper
  const scored = TOOL_REGISTRY
    .map((item, index) => {
      let hits = 0;
      for (const rx of item.triggers) {
        if (rx.test(query)) hits += 1;
      }
      if (hits === 0) return null;
      const categoryBonus = creationType
        ? item.category === creationType
          ? 1.0
          : item.category === 'both'
          ? 0.5
          : 0
        : 0;
      return { item, score: hits + categoryBonus, index };
    })
    .filter((entry): entry is { item: ToolRegistryItem; score: number; index: number } => entry !== null)
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const matched: ToolRegistryItem[] = [];
  const seen = new Set<string>();
  const addUnique = (tool?: ToolRegistryItem) => {
    if (!tool || seen.has(tool.name)) return;
    seen.add(tool.name);
    matched.push(tool);
  };

  for (const entry of scored) {
    addUnique(entry.item);
  }

  const enterpriseKernelTool = TOOL_REGISTRY.find(t => t.name.startsWith('EnterpriseAppKernel'));
  const coreAppTool = TOOL_REGISTRY.find(t => t.name.startsWith('UIHelper & AppHelper & DataHelper'));
  const appDesignTool = TOOL_REGISTRY.find(t => t.name.startsWith('AppDesignHelper'));
  const appSafetyTool = TOOL_REGISTRY.find(t => t.name.startsWith('AppSafetyHelper'));
  const appProTool = TOOL_REGISTRY.find(t => t.name.startsWith('AppProHelper'));
  const safePaymentTool = TOOL_REGISTRY.find(t => t.name.startsWith('SafePaymentHelper'));
  const coreCombatTool = TOOL_REGISTRY.find(t => t.name.startsWith('CombatHelper & ControlHelper'));
  const smoothEngineTool = TOOL_REGISTRY.find(t => t.name.startsWith('SmoothEngine'));
  const proAudioTool = TOOL_REGISTRY.find(t => t.name.startsWith('ProAudioEngine'));
  const audioDisabled = promptRequestsAudioDisabled(prompt);

  const isGameIntent = creationType === 'game' || (!creationType && isGameBuildPrompt(prompt));
  const isAppIntent = creationType === 'app' || (!creationType && !isGameIntent);
  const hasAnyGameTool = matched.some(t => t.category === 'game');
  const hasCommerceOrBusiness = matched.some(
    t => t.name.startsWith('CommerceHelper') || t.name.startsWith('BusinessHelper')
  );

  if (audioDisabled && proAudioTool) {
    const idx = matched.findIndex(t => t.name === proAudioTool.name);
    if (idx !== -1) matched.splice(idx, 1);
  }

  if (isAppIntent) {
    const needsPayment = PAYMENT_APP_INTENT_REGEX.test(query) || hasCommerceOrBusiness;
    const enterprisePaymentTool = TOOL_REGISTRY.find(t => t.name.startsWith('EnterpriseAppKernel.payment'));
    const pinned = [
      enterpriseKernelTool,
      appDesignTool,
      appSafetyTool,
      appProTool,
      !audioDisabled ? proAudioTool : undefined,
      needsPayment ? enterprisePaymentTool : undefined,
      needsPayment ? safePaymentTool : undefined,
    ].filter((t): t is ToolRegistryItem => Boolean(t));
    const pinnedNames = new Set(pinned.map(t => t.name));
    const rest = matched.filter(t => !pinnedNames.has(t.name));
    matched.length = 0;
    matched.push(...pinned, ...rest);
    if (coreAppTool && !hasAnyGameTool && !matched.some(t => t.name === coreAppTool.name)) {
      matched.push(coreAppTool);
    }
  } else if (isGameIntent) {
    if (matched.length === 0) {
      addUnique(coreCombatTool);
    }
    if (!audioDisabled) {
      addUnique(proAudioTool);
    }
    if (hasAnyGameTool || matched.length > 0) {
      addUnique(smoothEngineTool);
    }
  } else if (matched.length === 0) {
    addUnique(coreAppTool);
  }

  return matched.slice(0, 14);
}

export function buildMandatoryToolSequenceDirective(
  prompt: string,
  creationType: CreationType,
  hasAttachments = false
): string {
  const isGame = creationType === 'game';
  const matched = getMatchedToolsForPrompt(prompt, creationType);
  if (hasAttachments) {
    const fileTool = TOOL_REGISTRY.find(t => t.name.startsWith('FileHelper'));
    if (fileTool && !matched.includes(fileTool)) {
      matched.push(fileTool);
    }
  }

  const sequenceBlocks = matched
    .map(
      (t, idx) =>
        `${idx + 1}. ${t.name}\n` +
        `   - Required Globals: ${t.requiredHelpers.join(', ')}\n` +
        `   - Role: ${t.whatItDoes}\n` +
        `   - INITIALIZATION: ${t.initSequence}\n` +
        `   - ${isGame ? 'GAME LOOP (SmoothEngine.loop)' : 'EVENTS, ROUTES & STATE'}: ${t.loopSequence}`
    )
    .join('\n');

  const compositionNote =
    matched.length > 1
      ? `MULTI-GENRE COMPOSITION (${matched.length} helpers combined): Wire ALL ${matched.length} matched helpers cleanly together in ONE cohesive project so every requested mechanic, visual upgrade, model, multiplayer room, or storefront feature works together seamlessly.\n`
      : '';

  const audioDisabled = promptRequestsAudioDisabled(prompt);
  const audioRule = audioDisabled
    ? 'AUDIO DISABLED BY PROMPT: The creator explicitly asked for no sound. Do NOT call ProAudioEngine.play(), SoundHelper.play(), or setMusicMood(), and do NOT create an AudioContext.'
    : isGame
      ? 'AUTO-AUDIO (ENABLED BY DEFAULT): window.ProAudioEngine is pre-loaded on every game (zero MP3s, zero CORS, auto-unlocked on first gesture). Wire ProAudioEngine.play(sfx, pos3D) on every key action/impact (pass mesh.position or {x,y,z} for Babylon.js 3D spatial panning; SFX: kick, goal_roar, crossbar_clang, gunshot, explosion, sword_clash, jump, coin, powerup, hit, crowd_swell, ui_click, ui_success, ui_pop, ui_error) and ProAudioEngine.setMusicMood("calm" | "intense" | "victory" | "off") for menu/exploration vs boss/storm/final-minute vs win screens. NEVER load external MP3/WAV files or redeclare window.ProAudioEngine.'
      : 'SUBTLE UI AUDIO: window.ProAudioEngine is pre-loaded with subtle auto-chimes on interactive clicks. Use ProAudioEngine?.play("ui_success" | "ui_pop" | "ui_error") sparingly on saves, completions, and validation errors. Do NOT start looping game music or load external MP3/WAV files.';

  const coreRule = isGame
    ? 'ALWAYS call the pre-injected runtime helpers (ProAudioEngine, SmoothEngine, RealismHelper, SpriteGenHelper, TextureHelper, AssetHelper / AssetHelper.loadGLB, CloudMultiplayerHelper, EffectsHelper.applyStudioLighting, ControlHelper, SoundHelper, GameHelper.initTitleOverlay, plus the matched genre helpers above) in exact INITIALIZATION -> GAME LOOP order. window.FinalAuditHelper runs automatically before render to verify controls, lighting, and helpers. NEVER replace them with raw unstyled BoxGeometry placeholders or broken manual keyboard physics, NEVER use harsh unshaded #FF0000/#0000FF primaries, NEVER redeclare window.*Helper, and NEVER use optional chaining (?.) on the left side of = (write `if (obj) obj.prop = val`).'
    : 'ALWAYS call the pre-injected runtime helpers (ProAudioEngine for subtle UI chimes, AppDesignHelper, AppSafetyHelper, AppProHelper, SafePaymentHelper for store/booking/SaaS, plus UIHelper, AppHelper, DataHelper, SpriteGenHelper, CloudMultiplayerHelper, and the matched category helpers above) in exact INITIALIZATION -> EVENTS/ROUTES order. NEVER render raw credit card/CVV inputs, NEVER store plaintext passwords in localStorage, NEVER expose sk- keys, NEVER build raw unstyled HTML boxes or idle requestAnimationFrame loops, NEVER add a fake login wall unless explicitly requested, NEVER redeclare window.*Helper, NEVER use optional chaining (?.) on the left side of = (write `if (obj) obj.prop = val`), and keep total code under ~450 lines with 0 console errors.';

  return (
    `MANDATORY GENRE-MATCHED TOOL SEQUENCE (100% ENFORCED — DO NOT SKIP OR INVENT RAW FALLBACKS):\n` +
    `${coreRule}\n` +
    `${audioRule}\n` +
    `${compositionNote}` +
    `Follow these exact matched helper sequences for this ${isGame ? 'game' : 'app'}:\n` +
    `${sequenceBlocks}`
  );
}

const STATIC_AUDIT_RULES: Array<{ name: string; rx: RegExp }> = [
  { name: 'SportsHelper', rx: /\b(soccer|football|pitch|stadium|goalkeeper|basketball|tennis|golf|bowling|penalty|free\s*kick)\b/i },
  { name: 'CombatHelper', rx: /\b(shooter|fps|tps|weapon|battle\s*royale|bullet\s*hell|stealth|zombie|fighting|sniper|gun)\b/i },
  { name: 'AssetHelper.loadGLB', rx: /\.(?:glb|gltf)\b|\b(glb|gltf|3d\s*model|animated\s*model|robot\s*model|soldier\s*model|fox\s*model|helmet\s*model|parrot\s*model|truck\s*model)\b/i },
  { name: 'SpriteGenHelper', rx: /\b(ai(?:[\s-]+generated)?\s*(?:\w+\s+){0,2}(?:textures?|sprites?|logos?|portraits?|icons?|art)|custom\s*(?:ai\s*)?(?:textures?|sprites?|logos?|portraits?|icons?)|text[\s-]*to[\s-]*(?:2d[\s-]*)?(?:sprites?|textures?)|generated\s*(?:textures?|sprites?)|pollinations)\b/i },
  { name: 'VoxelHelper', rx: /\b(voxel|minecraft|block\s*build|mine\s*blocks)\b/i },
  { name: 'WorldHelper', rx: /\b(open[\s-]*world|gta|zelda|day[\s/]*night|survival\s*world|sandbox\s*city)\b/i },
  { name: 'BusinessHelper', rx: /\b(crm|kanban|invoice|saas|admin\s*panel|analytics|kpi|pipeline)\b/i },
  { name: 'CommerceHelper', rx: /\b(e-?commerce|storefront|shop|shopping\s*cart|checkout|marketplace)\b/i },
  { name: 'AIToolHelper', rx: /\b(ai\s*chat|chatbot|markdown|prompt\s*builder|ai\s*tool|ai\s*assistant|ai\s*writer|summarizer)\b/i },
  { name: 'CloudMultiplayerHelper', rx: /\b(multiplayer|leaderboard|high\s*scores?|online\s*room|co-?op|pvp|1v1)\b/i },
  { name: 'SmoothEngine', rx: /\b(3d|three\.?js|game|soccer|football|shooter|racing|platformer|voxel|open[\s-]*world|fps|tps|arcade)\b/i },
  { name: 'RealismHelper', rx: /\b(3d|three\.?js|realistic|realism|pbr|studio\s*light|soccer|football|stadium|racing|shooter|open[\s-]*world|fps|tps)\b/i },
  { name: 'SoundHelper', rx: /\b(game|sound|audio|sfx|soccer|football|shooter|racing|platformer|arcade|rhythm)\b/i },
];

export function getAuditRequiredHelpers(prompt: string): string[] {
  const q = prompt || '';
  const audioDisabled = promptRequestsAudioDisabled(q);
  return STATIC_AUDIT_RULES.filter(rule => {
    if (audioDisabled && (rule.name === 'SoundHelper' || rule.name === 'ProAudioEngine')) return false;
    return rule.rx.test(q);
  }).map(rule => rule.name);
}

export function runStaticFinalAudit(
  code: string,
  prompt: string
): {
  ok: boolean;
  requiredHelpers: string[];
  presentHelpers: string[];
  missingHelpers: string[];
  hasControlBindings: boolean;
} {
  const src = code || '';
  const requiredHelpers = getAuditRequiredHelpers(prompt);
  const hasHelper = (name: string) =>
    src.includes(name) || (name === 'SoundHelper' && src.includes('ProAudioEngine'));
  const presentHelpers = requiredHelpers.filter(hasHelper);
  const missingHelpers = requiredHelpers.filter(name => !hasHelper(name));
  const hasControlBindings =
    /\b(addEventListener|ControlHelper|SportsHelper\.createCompleteMatch|PlatformerHelper|VehicleHelper|onClick|onKeyDown)\b/.test(
      src
    );
  return {
    ok: missingHelpers.length === 0 && hasControlBindings,
    requiredHelpers,
    presentHelpers,
    missingHelpers,
    hasControlBindings,
  };
}

// ---------------------------------------------------------------------------
// Clarifying Question Detection & Lightweight Check (Vague Initial Prompts)
// ---------------------------------------------------------------------------

const NON_VAGUE_PREFIX_REGEX =
  /^(fix|debug|repair|update|edit|change|remove|delete|refactor|optimize|polish|run a targeted|an autonomous|keep all|patch|add a button|make the|replace|rename|adjust)\b/i;

const CONCRETE_SPEC_SIGNALS: RegExp[] = [
  /\b(2d|3d|isometric|top[\s-]*down|first[\s-]*person|third[\s-]*person|fps|tps|side[\s-]*scroll(?:er|ing)?|vr|pixel[\s-]*art|voxel|low[\s-]*poly)\b/i,
  /\b(neon|cyberpunk|retro|arcade|minimal(?:ist)?|dark\s*mode|light\s*mode|cartoon|cel[\s-]*shaded|realistic|medieval|sci[\s-]*fi|space|pastel|glassmorphic|cozy|horror|steampunk|monochrome|brutalist)\b/i,
  /\b(multiplayer|single[\s-]*player|co[\s-]*op|pvp|1v1|endless|levels?|waves?|campaign|sandbox|survival|turn[\s-]*based|real[\s-]*time|roguelike|drift|nitro|boss(?:es)?|leaderboard|inventory|stealth|open[\s-]*world|online\s*room)\b/i,
  /\b(kanban|calendar|chart|charts|analytics|auth|login|signup|stripe|cart|checkout|pomodoro|markdown|csv|json|database|supabase|p2p|drag[\s-]*and[\s-]*drop|quiz|flashcards?|invoice|booking|export|filter|search|dark\/light|multi[\s-]*page)\b/i,
  /\b(wasd|arrow\s*keys|touch\s*controls|mobile[\s-]*first|responsive|sidebar|table|modal|dashboard|shop|upgrades?|power[\s-]*ups?|double\s*jump|grapple|day[\s/]*night|chess|tetris|match[\s-]*3|2048|sudoku|snake|pong|flappy)\b/i,
];

export function isPromptLikelyVague(prompt: string): boolean {
  const cleaned = (prompt || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return false;
  if (NON_VAGUE_PREFIX_REGEX.test(cleaned)) return false;
  if (
    cleaned.includes('===FILE:') ||
    cleaned.includes('<<<SEARCH') ||
    cleaned.includes('```json') ||
    cleaned.includes('runtimeErrors') ||
    cleaned.includes('avgFps') ||
    cleaned.includes("Creator's choice")
  ) {
    return false;
  }

  const bulletLines = (prompt || '')
    .split('\n')
    .filter(line => /^\s*(?:[-*•]|\d+[.)])\s+/.test(line)).length;
  if (bulletLines >= 3) return false;

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 14) return false;

  let signalCount = 0;
  for (const rx of CONCRETE_SPEC_SIGNALS) {
    const matches = cleaned.match(new RegExp(rx.source, 'gi'));
    if (matches) signalCount += matches.length;
  }

  if (words.length <= 5 && signalCount <= 1) return true;
  if (words.length <= 11 && signalCount === 0) return true;
  return false;
}

export function parseClarifyingQuestion(
  raw: string,
  originalPrompt: string
): ClarifyingQuestion | null {
  if (!raw || typeof raw !== 'string') return null;
  const unwrapped = unwrapOpenAiPayload(raw).trim();
  if (!unwrapped) return null;
  if (
    unwrapped.includes('===FILE:') ||
    unwrapped.includes('<<<FILE:') ||
    /<!doctype\s+html/i.test(unwrapped)
  ) {
    return null;
  }

  const normalizeCandidate = (
    questionVal: unknown,
    optionsVal: unknown,
    hintVal: unknown
  ): ClarifyingQuestion | null => {
    const question = typeof questionVal === 'string' ? questionVal.replace(/\s+/g, ' ').trim() : '';
    if (question.length < 6 || question.length > 280) return null;
    if (!Array.isArray(optionsVal)) return null;
    const seen = new Set<string>();
    const options: string[] = [];
    for (const entry of optionsVal) {
      if (typeof entry !== 'string') continue;
      const opt = entry.replace(/\s+/g, ' ').trim();
      if (!opt || opt.length > 80) continue;
      const key = opt.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      options.push(opt);
      if (options.length === 4) break;
    }
    if (options.length < 2) return null;
    const hint =
      typeof hintVal === 'string' ? hintVal.replace(/\s+/g, ' ').trim().slice(0, 160) : undefined;
    return {
      question,
      options,
      ...(hint ? { hint } : {}),
      originalPrompt: (originalPrompt || '').trim(),
    };
  };

  // 1. Try fenced or inline JSON
  const fencedMatch = unwrapped.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const jsonCandidates = [fencedMatch?.[1]?.trim(), unwrapped].filter(Boolean) as string[];
  const firstBrace = unwrapped.indexOf('{');
  const lastBrace = unwrapped.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    jsonCandidates.push(unwrapped.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of jsonCandidates) {
    if (!candidate.startsWith('{')) continue;
    try {
      const parsed = JSON.parse(candidate) as Record<string, unknown>;
      if (parsed && parsed.needsClarification === false) return null;
      const normalized = normalizeCandidate(parsed?.question, parsed?.options, parsed?.hint);
      if (normalized) return normalized;
    } catch {
      // try next format
    }
  }

  // 2. Fallback: <question>...</question> or <clarify>...</clarify>
  const tagMatch = unwrapped.match(/<(?:question|clarify)>([\s\S]*?)<\/(?:question|clarify)>/i);
  if (tagMatch) {
    const inner = tagMatch[1].trim();
    if (inner.startsWith('{')) {
      try {
        const parsed = JSON.parse(inner) as Record<string, unknown>;
        if (parsed && parsed.needsClarification === false) return null;
        return normalizeCandidate(parsed?.question, parsed?.options, parsed?.hint);
      } catch {
        // continue to line parsing
      }
    }
    const optionTagMatches = [...inner.matchAll(/<option>([\s\S]*?)<\/option>/gi)].map(m => m[1]);
    if (optionTagMatches.length >= 2) {
      const qText = inner.replace(/<option>[\s\S]*?<\/option>/gi, '').trim();
      return normalizeCandidate(qText, optionTagMatches, undefined);
    }
    const lines = inner
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);
    const bulletOpts = lines
      .filter(l => /^(?:[-*•]|\d+[.)])\s+/.test(l))
      .map(l => l.replace(/^(?:[-*•]|\d+[.)])\s+/, ''));
    const qLines = lines.filter(l => !/^(?:[-*•]|\d+[.)])\s+/.test(l));
    if (qLines.length > 0 && bulletOpts.length >= 2) {
      return normalizeCandidate(qLines.join(' '), bulletOpts, undefined);
    }
  }

  return null;
}

async function requestClarifyingQuestion(
  prompt: string,
  creationType: CreationType,
  langOption: { label: string; nativeLabel: string },
  signal?: AbortSignal
): Promise<ClarifyingQuestion | null> {
  try {
    throwIfAborted(signal);
    const domain = creationType === 'game' ? 'game' : 'web app';
    const systemPrompt =
      `You are a concise product & ${domain} director reviewing a creator's initial prompt before building.\n` +
      `Decide if ONE quick clarifying question would dramatically improve the build (for example: perspective/dimension, visual theme, core mode, or key layout focus).\n` +
      `Respond ONLY with STRICT JSON (no markdown, no extra prose):\n` +
      `- If a key choice is missing: {"needsClarification":true,"question":"...","options":["Option A","Option B","Option C"],"hint":"Short optional helper line"}\n` +
      `- If the prompt is already clear enough: {"needsClarification":false}\n` +
      `Rules:\n` +
      `- Ask AT MOST ONE short, direct question (under 18 words).\n` +
      `- Provide 2 to 4 crisp, distinct clickable option labels (each 2–6 words, no numbering, no emojis, no "Other" option).\n` +
      `- Write question, options, and hint in ${langOption.label} (${langOption.nativeLabel}).`;

    const { text } = await callServerChatProxy(
      [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Creator wants to build a ${domain}: "${prompt.trim()}"`,
        },
      ],
      signal ? { signal } : undefined,
      { maxTokens: 280, timeoutMs: 12000, modeHint: 'plan', purpose: 'plan' }
    );

    return parseClarifyingQuestion(text, prompt);
  } catch (err) {
    if (isAbortError(err, signal) || err instanceof GenerationCancelledError) {
      throw err;
    }
    return null;
  }
}

// ============================================================================
// Director Engine — Smart Prompt Decomposer & Compact PROJECT_MAP.json Brain
// ============================================================================

export type DirectorSprintStatus = 'pending' | 'running' | 'done' | 'failed';

export interface DirectorSprint {
  id: string;
  index: number;
  title: string;
  goal: string;
  features: string[];
  status: DirectorSprintStatus;
  summary?: string;
  durationMs?: number;
  error?: string;
}

export interface ProjectMapBrain {
  projectName: string;
  mode: 'app' | 'game';
  activeFunctions: string[];
  databaseKeys: string[];
  eventNames: string[];
  routesOrViews: string[];
  completedSprints: string[];
  nextSprintGoal: string;
  updatedAt: string;
}

export interface DirectorCheckpoint {
  sprintIndex: number;
  sprintTitle: string;
  code: string;
  files: Record<string, string>;
  projectMap: ProjectMapBrain;
  projectMapJson: string;
  timestamp: number;
}

function splitPromptClauses(prompt: string): string[] {
  const normalized = prompt
    .replace(/\r\n?/g, '\n')
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, ' | ')
    .replace(/\s+(?:plus|including|as well as|along with)\s+/gi, ' | ')
    .replace(/[;\n]+/g, ' | ')
    .replace(/,\s+(?:and\s+)?/gi, ' | ')
    .replace(/\.\s+(?=[A-Z])/g, ' | ');

  const raw = normalized
    .split('|')
    .map(part => part.replace(/\s+/g, ' ').trim().replace(/^[.,:;-]+|[.,:;-]+$/g, ''))
    .filter(part => part.length >= 6);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const clause of raw) {
    const key = clause.toLowerCase().slice(0, 64);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(clause);
    }
  }
  return unique;
}

export function isComplexMultiFeaturePrompt(prompt: string): boolean {
  const trimmed = prompt.trim();
  if (!trimmed) return false;
  if (
    /^(?:Fix the following runtime|An autonomous full-coverage AI Test Inspector|Apply a targeted visual polish)/i.test(
      trimmed
    )
  ) {
    return false;
  }
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  if (words >= 28 || trimmed.length >= 180) return true;
  const clauses = splitPromptClauses(trimmed);
  return clauses.length >= 3 && words >= 16;
}

function deriveProjectNameFromPrompt(prompt: string, mode: 'app' | 'game'): string {
  const cleaned = prompt
    .replace(/^(?:please\s+)?(?:build|create|make|design|generate|develop)\s+(?:me\s+)?(?:a|an|the)?\s*/i, '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return mode === 'game' ? 'Untitled 3D Game' : 'Untitled Studio App';
  const words = cleaned.split(' ').slice(0, 5);
  return words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export function decomposePromptIntoSprints(
  prompt: string,
  mode: 'app' | 'game'
): DirectorSprint[] {
  const trimmed = prompt.trim();
  const clauses = splitPromptClauses(trimmed);
  const buckets: [string[], string[], string[], string[]] = [[], [], [], []];

  const polishRe =
    /\b(audio|sound|sfx|music|lobby|menu|title screen|skin|locker|theme|dark mode|light mode|animation|particle|vfx|shader|lighting|polish|tutorial|leaderboard|achievement|pause|settings|hud|confetti|mobile|touch|responsive|export|pdf|excel|csv|analytics|chart)\b/i;
  const secondaryRe =
    /\b(ai\s*bot|bots|enemy|enemies|shop|store|inventory|upgrade|craft|quest|mission|career|league|multiplayer|squad|room code|chat|comment|notification|auth|login|role|admin|escrow|payment|checkout|wallet|billing|calendar|filter|search|kanban|table|report|backup|save|storage|database|profile)\b/i;
  const foundationRe =
    /\b(architecture|layout|sidebar|navbar|navigation|shell|routing|router|world|map|terrain|arena|stadium|scene|camera|physics|engine|schema|data model|theme|foundation|core setup|canvas|grid|ground|environment)\b/i;

  for (let i = 0; i < clauses.length; i++) {
    const c = clauses[i];
    if (i === 0 && !polishRe.test(c) && !secondaryRe.test(c)) {
      buckets[0].push(c);
    } else if (polishRe.test(c)) {
      buckets[3].push(c);
    } else if (secondaryRe.test(c)) {
      buckets[2].push(c);
    } else if (foundationRe.test(c) && buckets[0].length < 3) {
      buckets[0].push(c);
    } else if (buckets[1].length < 4) {
      buckets[1].push(c);
    } else if (buckets[2].length < 4) {
      buckets[2].push(c);
    } else {
      buckets[3].push(c);
    }
  }

  const f0 = buckets[0].slice(0, 4);
  const f1 = buckets[1].slice(0, 4);
  const f2 = buckets[2].slice(0, 4);
  const f3 = buckets[3].slice(0, 4);

  const isGame = mode === 'game';
  return [
    {
      id: 'sprint-1',
      index: 0,
      title: 'Sprint 1: Core Foundation',
      features: f0,
      goal: f0.length
        ? `Build the working ${isGame ? 'engine, scene, camera, lighting, and base world' : 'app shell, navigation, state store, and core data schema'} covering: ${f0.join('; ')}.`
        : isGame
          ? 'Initialize the playable scene, camera, lighting, responsive full-viewport canvas, and clean state architecture.'
          : 'Build the responsive layout shell, navigation router, core state store, and realistic seeded dataset.',
      status: 'pending',
    },
    {
      id: 'sprint-2',
      index: 1,
      title: isGame ? 'Sprint 2: Core Mechanics' : 'Sprint 2: Core Pages',
      features: f1,
      goal: f1.length
        ? `Implement the primary interactive ${isGame ? 'player controls, physics, and main gameplay loop' : 'pages, views, forms, and live CRUD workflows'} covering: ${f1.join('; ')}.`
        : isGame
          ? 'Wire responsive player movement, actions, collisions, scoring, win/loss states, and core gameplay loop.'
          : 'Build the primary views, interactive workflows, create/edit/delete actions, and live data displays.',
      status: 'pending',
    },
    {
      id: 'sprint-3',
      index: 2,
      title: 'Sprint 3: Secondary Systems',
      features: f2,
      goal: f2.length
        ? `Add connected secondary systems without breaking earlier sprints: ${f2.join('; ')}.`
        : isGame
          ? 'Add tactical AI bots/opponents, progression, persistence, and supporting gameplay systems.'
          : 'Add search/filters, persistence, roles/settings, notifications, and secondary workflows.',
      status: 'pending',
    },
    {
      id: 'sprint-4',
      index: 3,
      title: 'Sprint 4: Polish, Lobby & Audio',
      features: f3,
      goal: f3.length
        ? `Finish visual polish, overlays, and extras: ${f3.join('; ')}.`
        : isGame
          ? 'Polish start lobby, pause/end overlays, HUD clarity, VFX/particles, Web Audio SFX, mobile touch controls, and 0-error stability.'
          : 'Polish typography, empty states, charts/exports, micro-interactions, responsive spacing, and 0-error stability.',
      status: 'pending',
    },
  ];
}

function collectUniqueMatches(text: string, regex: RegExp, limit: number, group = 1): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const safe = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`);
  let match: RegExpExecArray | null;
  while ((match = safe.exec(text)) !== null) {
    const val = (match[group] || '').trim();
    if (!val || val.length > 44) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
    if (out.length >= limit) break;
  }
  return out;
}

export function formatCompactProjectMapJson(map: ProjectMapBrain): string {
  return [
    '{',
    `  "projectName": ${JSON.stringify(map.projectName)},`,
    `  "mode": ${JSON.stringify(map.mode)},`,
    `  "activeFunctions": ${JSON.stringify(map.activeFunctions)},`,
    `  "databaseKeys": ${JSON.stringify(map.databaseKeys)},`,
    `  "eventNames": ${JSON.stringify(map.eventNames)},`,
    `  "routesOrViews": ${JSON.stringify(map.routesOrViews)},`,
    `  "completedSprints": ${JSON.stringify(map.completedSprints)},`,
    `  "nextSprintGoal": ${JSON.stringify(map.nextSprintGoal)},`,
    `  "updatedAt": ${JSON.stringify(map.updatedAt)}`,
    '}',
  ].join('\n');
}

export function extractProjectMapJson(
  files: Record<string, string>,
  code: string,
  opts: {
    mode: 'app' | 'game';
    completedSprints: string[];
    nextSprintGoal?: string;
    projectName?: string;
    prompt?: string;
  }
): { map: ProjectMapBrain; json: string } {
  const chunks: string[] = [];
  for (const [fname, content] of Object.entries(files || {})) {
    if (fname === 'PROJECT_MAP.json' || typeof content !== 'string') continue;
    chunks.push(content.slice(0, 18000));
  }
  if (typeof code === 'string' && code.trim()) {
    chunks.push(code.slice(0, 18000));
  }
  const corpus = chunks.join('\n');

  const fnFromDecl = collectUniqueMatches(
    corpus,
    /\b(?:function|const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]{2,32})\s*(?:\(|=\s*(?:async\s*)?(?:\([^)]*\)|[a-zA-Z_$][a-zA-Z0-9_$]*)\s*=>)/g,
    10
  );
  const fnFromWindow = collectUniqueMatches(
    corpus,
    /\bwindow\.([A-Z][a-zA-Z0-9_]{2,28})\s*=/g,
    6
  );
  const activeFunctions = Array.from(new Set([...fnFromWindow, ...fnFromDecl])).slice(0, 8);

  const databaseKeys = Array.from(
    new Set([
      ...collectUniqueMatches(
        corpus,
        /\b(?:localStorage|sessionStorage|kv|db)\.(?:getItem|setItem|get|set)\(\s*['"`]([a-zA-Z0-9_.:/-]{2,40})['"`]/g,
        6
      ),
      ...collectUniqueMatches(
        corpus,
        /\bsaveKey["']?\s*[:=]\s*['"`]([a-zA-Z0-9_.:/-]{2,40})['"`]/g,
        3
      ),
    ])
  ).slice(0, 6);

  const eventNames = Array.from(
    new Set([
      ...collectUniqueMatches(
        corpus,
        /\b(?:EventBus\.(?:on|emit|once)|CustomEvent)\(\s*['"`]([a-zA-Z0-9_.:/-]{2,36})['"`]/g,
        6
      ),
      ...collectUniqueMatches(
        corpus,
        /\bGameEvents\.([A-Z0-9_]{2,32})\b/g,
        6
      ),
    ])
  ).slice(0, 6);

  const routesOrViews = Array.from(
    new Set([
      ...collectUniqueMatches(
        corpus,
        /\bdata-(?:view|route|tab|screen|page)\s*=\s*['"]([a-zA-Z0-9_/-]{2,32})['"]/g,
        6
      ),
      ...collectUniqueMatches(
        corpus,
        /\bid\s*=\s*['"]((?:screen|view|page|tab)-[a-zA-Z0-9_-]{2,28})['"]/g,
        6
      ),
      ...collectUniqueMatches(
        corpus,
        /['"]#\/([a-zA-Z0-9_-]{2,28})['"]/g,
        4
      ),
    ])
  ).slice(0, 6);

  const map: ProjectMapBrain = {
    projectName:
      opts.projectName ||
      deriveProjectNameFromPrompt(opts.prompt || '', opts.mode),
    mode: opts.mode,
    activeFunctions,
    databaseKeys,
    eventNames,
    routesOrViews,
    completedSprints: opts.completedSprints.slice(-4),
    nextSprintGoal: (opts.nextSprintGoal || 'All planned sprints complete.').slice(0, 140),
    updatedAt: new Date().toISOString().slice(0, 19) + 'Z',
  };

  return { map, json: formatCompactProjectMapJson(map) };
}

export function buildSprintPrompt(opts: {
  sprint: DirectorSprint;
  totalSprints: number;
  originalPrompt: string;
  projectMapJson: string;
  mode: 'app' | 'game';
}): string {
  const { sprint, totalSprints, originalPrompt, projectMapJson, mode } = opts;
  const isFirst = sprint.index === 0;
  return [
    `[DIRECTOR ${sprint.title.toUpperCase()} — STEP ${sprint.index + 1}/${totalSprints}]`,
    `Full Creator Vision: ${originalPrompt.trim()}`,
    `Current Sprint Goal: ${sprint.goal}`,
    projectMapJson
      ? `PROJECT_MAP.json (Project Brain — reuse and connect cleanly to these existing symbols, keys, events, and views):\n${projectMapJson}`
      : '',
    isFirst
      ? `Build a clean, immediately runnable ${mode === 'game' ? 'game' : 'web app'} foundation for Sprint 1 with consistent function names, storage keys, event names, and view IDs so later sprints plug straight in. Keep 0 console errors.`
      : `INCREMENTALLY extend the existing project to finish ${sprint.title}. Preserve and wire cleanly into ALL previously working Sprint 1-${sprint.index} features, functions, DB keys, and events. Do NOT delete working code or introduce console errors.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

