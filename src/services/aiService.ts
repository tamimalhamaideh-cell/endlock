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
  isReactVirtualProject,
  isVanillaHtmlProject,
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
import { ensureFreshKiloToken, getActiveKiloToken } from '@/services/kiloAuth';

// ---------------------------------------------------------------------------
// Zero-Key Serverless /api/chat Kilo AI Gateway Client
// ---------------------------------------------------------------------------

export const USER_EMAIL_STORAGE_KEY = 'endlock_user_email';

export const BYOK_PROVIDER_STORAGE_KEY = 'endlock_byok_provider';
export const BYOK_KEY_STORAGE_KEY = 'endlock_byok_key';

export type ByokProvider = 'gemini' | 'groq' | 'openrouter';

export interface ByokConfig {
  provider: ByokProvider;
  apiKey: string;
}

const GEMINI_BYOK_MODELS = ['gemini-2.5-flash', 'gemini-4-hydrogen'] as const;
const GROQ_BYOK_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_BYOK_MODEL = 'llama-3.3-70b-versatile';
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

const EMAIL_VALIDATION_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

type MessageContent = string | ContentPart[];

type ChatMsg = { role: 'system' | 'user' | 'assistant'; content: MessageContent };

type ChatPurpose = 'plan' | 'build' | 'edit' | 'heal' | 'brainstorm';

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
  onActivity?: (activity: BuildActivityInput) => void;
  onStepPhase?: (phase: BuildStepId, detail?: string) => void;
  signal?: AbortSignal;
}

export interface GenerateCodeResult {
  code: string;
  files?: VirtualFiles;
  reply: string;
  effectiveType?: CreationType;
  codeChanged?: boolean;
  cancelled?: boolean;
  error?: string;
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
  return () => {
    quotaListeners.delete(listener);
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

export function isValidUserEmail(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  return Boolean(normalized && normalized.length <= 254 && EMAIL_VALIDATION_REGEX.test(normalized));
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
  return cleaned ? cleaned.slice(0, 260) : fallback;
}

export function getStoredUserEmail(): string {
  if (typeof window === 'undefined') return '';
  try {
    const saved = (localStorage.getItem(USER_EMAIL_STORAGE_KEY) || '').trim().toLowerCase();
    return isValidUserEmail(saved) ? saved : '';
  } catch {
    return '';
  }
}

export function setStoredUserEmail(rawEmail: string): string {
  const normalized = rawEmail.trim().toLowerCase();
  if (!isValidUserEmail(normalized)) {
    throw new Error('Please enter a valid email address.');
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(USER_EMAIL_STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }
  emitQuotaUpdate();
  return normalized;
}

export function clearStoredUserEmail(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(USER_EMAIL_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  emitQuotaUpdate();
}

export function isValidByokProvider(raw: string): raw is ByokProvider {
  return raw === 'gemini' || raw === 'groq' || raw === 'openrouter';
}

export function getByokProviderLabel(provider: ByokProvider): string {
  if (provider === 'gemini') return 'Google Gemini';
  if (provider === 'groq') return 'Groq';
  return 'OpenRouter';
}

export function getStoredByokProvider(): ByokProvider {
  if (typeof window === 'undefined') return 'gemini';
  try {
    const raw = (localStorage.getItem(BYOK_PROVIDER_STORAGE_KEY) || '').trim().toLowerCase();
    return isValidByokProvider(raw) ? raw : 'gemini';
  } catch {
    return 'gemini';
  }
}

export function getStoredByokKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (localStorage.getItem(BYOK_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function getStoredByokConfig(): ByokConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawProvider = (localStorage.getItem(BYOK_PROVIDER_STORAGE_KEY) || '').trim().toLowerCase();
    const apiKey = (localStorage.getItem(BYOK_KEY_STORAGE_KEY) || '').trim();
    if (!isValidByokProvider(rawProvider) || !apiKey) return null;
    return { provider: rawProvider, apiKey };
  } catch {
    return null;
  }
}

export function setStoredByokConfig(provider: ByokProvider, rawKey: string): ByokConfig {
  const apiKey = rawKey.trim();
  if (!apiKey) {
    throw new Error('Please paste an API key before saving.');
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(BYOK_PROVIDER_STORAGE_KEY, provider);
      localStorage.setItem(BYOK_KEY_STORAGE_KEY, apiKey);
    } catch {
      // ignore storage errors
    }
  }
  emitQuotaUpdate();
  return { provider, apiKey };
}

export function clearStoredByokConfig(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(BYOK_PROVIDER_STORAGE_KEY);
      localStorage.removeItem(BYOK_KEY_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  emitQuotaUpdate();
}

export function isCreditOrQuotaError(msg: string): boolean {
  return /insufficient|credit|balance|quota|fund|billing|payment|402|429|rate\s*limit|too\s*many\s*requests|exceeded|usage\s*limit|daily\s*limit|allowance/i.test(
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

function formatKiloModelName(model: string): string {
  if (model === 'kilo-auto/free') return 'Kilo Auto Free';
  if (model === 'nvidia/nemotron-3.5-lightning:free') return 'Nemotron 3.5 Lightning Free';
  if (model === 'qwen/qwen3-coder:free') return 'Qwen3 Coder Free';
  if (model === 'google/gemma-4-26b-a4b-it:free') return 'Gemma 4 26B Free';
  if (model === 'meta-llama/llama-3.3-70b-instruct:free') return 'Llama 3.3 70B Free';
  return model;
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
  callbacks?: AiRequestCallbacks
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
  let lastErrorMsg = 'Google Gemini request failed.';

  try {
    for (let i = 0; i < GEMINI_BYOK_MODELS.length; i++) {
      const model = GEMINI_BYOK_MODELS[i];
      throwIfAborted(parentSignal);

      if (purpose !== 'plan') {
        callbacks?.onActivity?.({
          kind: 'model',
          text: `🔑 Running Google Gemini (${model}) directly in browser...`,
        });
        callbacks?.onStatus?.(`🔑 Building via Your Google Gemini Key (${model})...`);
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

        if (i < GEMINI_BYOK_MODELS.length - 1) {
          const safeDetail = sanitizeClientErrorMessage(errDetail, `HTTP ${res.status}`);
          callbacks?.onActivity?.({
            kind: 'info',
            text: `⚠️ ${model} unavailable (${safeDetail}) — falling back to ${GEMINI_BYOK_MODELS[i + 1]}...`,
          });
          callbacks?.onStatus?.(`⚠️ Falling back automatically to ${GEMINI_BYOK_MODELS[i + 1]}...`);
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

      if (i < GEMINI_BYOK_MODELS.length - 1) {
        callbacks?.onActivity?.({
          kind: 'info',
          text: `⚠️ ${model} returned empty output — falling back to ${GEMINI_BYOK_MODELS[i + 1]}...`,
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
  provider: 'groq' | 'openrouter',
  apiKey: string,
  messages: ChatMsg[],
  maxTokens: number,
  timeoutMs: number,
  purpose: ChatPurpose,
  callbacks?: AiRequestCallbacks
): Promise<{ text: string; modelUsed?: string }> {
  const parentSignal = callbacks?.signal;
  throwIfAborted(parentSignal);

  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort();
  if (parentSignal) {
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }
  const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

  const endpointUrl = provider === 'groq' ? GROQ_BYOK_URL : OPENROUTER_BYOK_URL;
  const providerLabel = provider === 'groq' ? 'Groq' : 'OpenRouter';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] =
      typeof window !== 'undefined' ? window.location.origin : 'https://endlock.ai';
    headers['X-Title'] = 'Endlock AI';
  }

  const supportsVision = provider === 'openrouter' && hasImageParts(messages);
  const initialMessages = supportsVision
    ? messages.map(m => ({ role: m.role, content: m.content }))
    : toPlainTextMessages(messages);
  const boundedMaxTokens =
    provider === 'groq'
      ? Math.max(256, Math.min(16384, maxTokens))
      : Math.max(256, Math.min(32768, maxTokens));

  try {
    const candidateModels =
      provider === 'groq'
        ? [GROQ_BYOK_MODEL]
        : await getDynamicOpenRouterFreeModels(timeoutController.signal);

    let lastStatus = 502;
    let lastErrorMsg = `${providerLabel} request failed.`;

    for (let i = 0; i < candidateModels.length; i++) {
      const model = candidateModels[i];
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

        if (i < candidateModels.length - 1) {
          callbacks?.onActivity?.({
            kind: 'info',
            text: `⚠️ ${model} unavailable (HTTP ${res.status}) — rotating to ${candidateModels[i + 1]}...`,
          });
          callbacks?.onStatus?.(`⚠️ Rotating to ${candidateModels[i + 1]}...`);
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
      if (i < candidateModels.length - 1) {
        callbacks?.onActivity?.({
          kind: 'info',
          text: `⚠️ ${model} returned empty output — rotating to ${candidateModels[i + 1]}...`,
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
// Unified AI Router (Optional Browser BYOK -> Default /api/chat Kilo Gateway)
// ---------------------------------------------------------------------------

async function callServerChatProxySingle(
  messages: ChatMsg[],
  maxTokens: number,
  timeoutMs: number,
  purpose: ChatPurpose,
  callbacks?: AiRequestCallbacks
): Promise<{ text: string; modelUsed?: string }> {
  const byok = getStoredByokConfig();
  if (byok) {
    if (byok.provider === 'gemini') {
      return callGeminiByokSingle(byok.apiKey, messages, maxTokens, timeoutMs, purpose, callbacks);
    }
    return callOpenAiByokSingle(
      byok.provider,
      byok.apiKey,
      messages,
      maxTokens,
      timeoutMs,
      purpose,
      callbacks
    );
  }

  const email = getStoredUserEmail();
  const kiloToken = await ensureFreshKiloToken().catch(() => getActiveKiloToken());
  if (!kiloToken && !isValidUserEmail(email)) {
    throw new ChatApiError(
      'Please enter your email address or sign in with Kilo first to start building for free.',
      400
    );
  }

  const parentSignal = callbacks?.signal;
  throwIfAborted(parentSignal);

  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort();
  if (parentSignal) {
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }
  const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

  const payloadMessages = hasImageParts(messages)
    ? messages.map(m => ({ role: m.role, content: m.content }))
    : toPlainTextMessages(messages);

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (isValidUserEmail(email)) {
    requestHeaders['x-user-email'] = email;
  }
  if (kiloToken) {
    requestHeaders.Authorization = `Bearer ${kiloToken}`;
  }

  const sendFetch = (stream: boolean) =>
    fetch('/api/chat', {
      method: 'POST',
      signal: timeoutController.signal,
      headers: requestHeaders,
      body: JSON.stringify({
        messages: payloadMessages,
        max_tokens: maxTokens,
        stream,
        purpose,
        mode: purpose === 'plan' || purpose === 'brainstorm' ? 'plan' : 'build',
      }),
    });

  const extractProxyError = async (response: Response): Promise<string> => {
    const status = response.status || 502;
    const ct = (response.headers.get('content-type') || '').toLowerCase();
    try {
      const rawErr = await response.text();
      const trimmed = rawErr.trim();
      if (trimmed) {
        try {
          const parsed = JSON.parse(trimmed) as {
            error?: string | { message?: string };
            message?: string;
          };
          if (typeof parsed.error === 'string' && parsed.error.trim()) {
            return sanitizeClientErrorMessage(parsed.error);
          }
          if (
            parsed.error &&
            typeof parsed.error === 'object' &&
            typeof parsed.error.message === 'string' &&
            parsed.error.message.trim()
          ) {
            return sanitizeClientErrorMessage(parsed.error.message);
          }
          if (typeof parsed.message === 'string' && parsed.message.trim()) {
            return sanitizeClientErrorMessage(parsed.message);
          }
        } catch {
          if (ct.includes('text/html') || /^\s*(?:<!DOCTYPE|<html)/i.test(trimmed)) {
            return `AI service is temporarily unavailable (HTTP ${status}). Please try again.`;
          }
          return sanitizeClientErrorMessage(
            `HTTP ${status}: ${trimmed.slice(0, 180)}`,
            `HTTP ${status} from AI service`
          );
        }
      }
    } catch {
      // ignore body read error
    }
    return ct.includes('text/html')
      ? `AI service returned an unexpected response (HTTP ${status}). Please try again.`
      : `AI service returned HTTP ${status}. Please try again.`;
  };

  try {
    const res = await sendFetch(true);

    if (!res.ok) {
      throw new ChatApiError(await extractProxyError(res), res.status || 502);
    }

    const resContentType = (res.headers.get('content-type') || '').toLowerCase();
    if (resContentType.includes('text/html')) {
      throw new ChatApiError(
        `AI service returned an unexpected response format (HTTP ${res.status}). Please try again.`,
        502
      );
    }

    const modelUsed = res.headers.get('x-kilo-model') || undefined;
    if (modelUsed && purpose !== 'plan') {
      const label = formatKiloModelName(modelUsed);
      callbacks?.onActivity?.({
        kind: 'model',
        text: `⚡ Building with ${label} via Kilo Gateway...`,
      });
      callbacks?.onStatus?.(`⚡ Building via Kilo AI Gateway (${label})...`);
    }

    let notifiedStreamingWrite = false;
    const handleStreamChunkWithPhase = (partial: string) => {
      if (!notifiedStreamingWrite && purpose !== 'plan' && partial.trim().length > 0) {
        notifiedStreamingWrite = true;
        callbacks?.onStepPhase?.('write', 'Streaming generated code...');
      }
      callbacks?.onStreamChunk?.(partial);
    };

    const text = await readResponseText(
      res,
      handleStreamChunkWithPhase,
      timeoutController.signal
    );

    if (text.trim() && isGatewaySiteHtmlShell(text)) {
      throw new ChatApiError(
        'AI service returned an unexpected HTML response. Please try again.',
        502
      );
    }

    if (text.trim()) {
      try {
        const maybeErrObj = JSON.parse(text.trim()) as { error?: string | { message?: string } };
        if (maybeErrObj && typeof maybeErrObj === 'object' && maybeErrObj.error) {
          const errStr =
            typeof maybeErrObj.error === 'string'
              ? maybeErrObj.error
              : maybeErrObj.error?.message || 'AI Gateway returned an error.';
          throw new ChatApiError(sanitizeClientErrorMessage(errStr), 502);
        }
      } catch (e) {
        if (e instanceof ChatApiError) throw e;
      }
      return { text, modelUsed };
    }

    throw new ChatApiError('Empty or invalid response returned from AI service.', 502);
  } catch (err) {
    if (isAbortError(err, parentSignal)) {
      throw new GenerationCancelledError();
    }
    if (timeoutController.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw new ChatApiError(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s waiting for Kilo AI Gateway. Please retry.`,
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
    const byok = getStoredByokConfig();
    if (byok) {
      const label = getByokProviderLabel(byok.provider);
      callbacks?.onStepPhase?.('design', label);
      callbacks?.onStatus?.(`🔑 Connecting directly to ${label}...`);
    } else {
      callbacks?.onStepPhase?.('design', 'Kilo AI Gateway');
      callbacks?.onStatus?.('⚡ Connecting to Kilo AI Gateway...');
    }
  }

  const firstAttempt = await callServerChatProxySingle(
    messages,
    maxTokens,
    timeoutMs,
    purpose,
    callbacks
  );

  // Seamless single continuation pass if code cut off mid-file (does not double-charge quota)
  if (modeHint !== 'plan' && isCodeCutOffMidFile(firstAttempt.text, modeHint)) {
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
${safeBody}${windowExports}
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

  const cleanHtml = sanitizeHtmlPreview(rawHtml);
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
        body.includes('__ENDLOCK_REPORT_ERROR__') ||
        body.includes('__ENDLOCK_SAFE_MSG__') ||
        body.includes('__ENDLOCK_DB_INIT__')
      ) {
        return fullMatch;
      }

      if (scriptType === 'module') {
        const guardedModuleBody = rewriteUnsafeAddEventListeners(body);
        return `${openTag}${guardedModuleBody}${closeTag}`;
      }

      const wrappedBody = wrapInlineScriptWithDomReady(body, htmlWithoutScripts);
      return `${openTag}${wrappedBody}${closeTag}`;
    }
  );
}

function finalizeExtractedFiles(files: VirtualFiles): VirtualFiles {
  if (files['index.html'] && typeof files['index.html'] === 'string') {
    return {
      ...files,
      'index.html': preFlightSanitizeHtml(files['index.html']),
    };
  }
  return files;
}

function extractProjectFilesSmart(raw: string): {
  files: VirtualFiles;
  extractedReply: string | null;
  hasRunnableEntry: boolean;
} {
  const unwrapped = unwrapOpenAiPayload(raw);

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

function applySearchReplacePatches(existingCode: string, patchOutput: string): string | null {
  const blockRegex = /<<<+\s*SEARCH\s*\n([\s\S]*?)\n(?:===+|---+)\s*\n([\s\S]*?)\n>>>+\s*REPLACE/g;
  let updated = existingCode;
  let appliedCount = 0;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(patchOutput)) !== null) {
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

  return appliedCount > 0 ? updated : null;
}

// ---------------------------------------------------------------------------
// High-Graphics Game & Pro Web App System Prompts
// ---------------------------------------------------------------------------

const HIGH_GRAPHICS_GAME_SYSTEM_PROMPT = `You are an elite Web Game Engineer.
CRITICAL OUTPUT FORMAT (MODULAR MULTI-FILE IN ONE SINGLE RESPONSE):
Output a clean, modular 3-file HTML5 game project using EXACTLY these file markers inside ONE single response (no prose outside the files, NEVER partial diff blocks like <<<SEARCH / >>>REPLACE):
===FILE: index.html===
(Complete <!DOCTYPE html> ... </html> with Google Fonts Inter + Cairo, Tailwind CDN <script src="https://cdn.tailwindcss.com"></script>, <link rel="stylesheet" href="styles.css">, clean glassmorphic HUD/modals, <canvas>, and <script src="app.js" defer></script> right before </body>)
===FILE: styles.css===
(Clean custom CSS variables, full-viewport html/body/canvas rules, glassmorphic 1px border HUD styles, button touch-action rules, animations)
===FILE: app.js===
(Complete modular 60fps game engine wrapped inside document.addEventListener('DOMContentLoaded', () => { ... });)

DOM & ZERO-CRASH ARCHITECTURE (MANDATORY):
- ALWAYS use optional chaining for event listeners (document.getElementById('btn')?.addEventListener('click', ...)) AND use event delegation on container elements so "Cannot read properties of null (reading 'addEventListener')" can NEVER occur.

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

PRO-GRADE 60FPS GAME ENGINE REQUIREMENTS (MANDATORY):
- Full-viewport responsive layout (html,body{margin:0;width:100%;height:100%;overflow:hidden}) and zero external broken image URLs.
- Explicit canvas sizing BEFORE spawning any entities: immediately set canvas.width = window.innerWidth; canvas.height = window.innerHeight; and attach a window resize listener first.
- Active animated background (starfield/parallax/grid/ambient particles) + visible glowing player preview immediately on load so frame 1 is vibrant even before pressing Start.
- Smooth 60fps requestAnimationFrame(loop) with clamped delta-time (Canvas 2D, or Three.js via https://unpkg.com/three@0.160.0/build/three.min.js if 3D is requested).
- Glowing procedural Canvas2D vector graphics (shadowBlur, gradients, crisp silhouettes), particle bursts, screen shake on hits, and Web Audio API procedural sound effects (with Mute toggle).
- ALWAYS iterate bullets, enemies, pickups, and particles using reverse loops: for (let i = arr.length - 1; i >= 0; i--) { ... } when updating/splicing so array mutations never skip items or crash.
- LocalStorage Best Score persistence (plus \`window.EndlockDB?.get('leaderboard')\` / \`window.EndlockDB?.set('leaderboard', list)\` whenever a shared/global leaderboard or multi-user score table is requested—do NOT redeclare \`window.EndlockDB\`) and crisp MENU / PLAYING / GAMEOVER state transitions.
- RESPECTFUL COPY RULE: Keep all in-game text, UI labels, and messages clean, friendly, and polite in all languages—never include profanity, swearing, or rude words.`;

const PRO_WEB_APP_SYSTEM_PROMPT = `You are an elite Frontend Product Engineer & SaaS UI Architect.
CRITICAL OUTPUT FORMAT (MODULAR MULTI-FILE IN ONE SINGLE RESPONSE):
Output a clean, modular 3-file web application using EXACTLY these file markers inside ONE single response (no prose outside the files, NEVER output partial diff blocks like <<<SEARCH, ===, >>>REPLACE):
===FILE: index.html===
(Complete <!DOCTYPE html> ... </html> linking Tailwind CDN <script src="https://cdn.tailwindcss.com"></script>, Google Fonts CDN for Inter and Cairo, <link rel="stylesheet" href="styles.css"> in <head>, clean semantic layout markup with inline Lucide-style SVGs, and <script src="app.js" defer></script> right before </body>)
===FILE: styles.css===
(Clean custom CSS variables, glassmorphic card tokens, crisp 1px subtle border styling, smooth hover transitions, custom scrollbar/focus styles, font-family pairing using 'Inter' and 'Cairo' for Arabic/RTL)
===FILE: app.js===
(Complete modular application state, realistic domain starter data, event delegation, search/filter/modal logic, and persistence wrapped inside document.addEventListener('DOMContentLoaded', () => { ... });)

PRO SAAS / LOVABLE-GRADE DESIGN SYSTEM (MANDATORY):
- Typography: Load Google Fonts CDN in <head>:
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  Apply 'Inter', system-ui, sans-serif (and 'Cairo', 'Inter', sans-serif + dir="rtl" whenever Arabic is requested). Use \`tabular-nums\` on numbers, KPIs, prices, and tables.
- Cohesive Glassmorphic Surfaces & Crisp 1px Borders:
  Use cohesive dark or light SaaS surfaces with \`backdrop-blur-md\`, crisp \`1px\` subtle hairline borders (\`border border-slate-200/80\` on light surfaces or \`border border-white/10\` on dark surfaces), refined elevation, generous breathing room, and a disciplined 60-30-10 color palette (clean neutral canvas, structured card surfaces, high-intent primary CTA accent).
- Responsive Tailwind Grids & Clean Navigation:
  Build balanced multi-column Bento / SaaS dashboard / storefront / workspace layouts (\`grid-cols-1 md:grid-cols-2 lg:grid-cols-3\`, sidebar or clean top navigation bar with clear visual hierarchy).
- Inline Lucide-Style SVG Icons & Zero Broken Images:
  Use crisp inline \`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">\` icons everywhere—NEVER reference unverified external image URLs (like placeholder.com or random Unsplash guesses). For visual cards/avatars/thumbnails, craft sleek CSS gradient + SVG emblem containers or SVG illustrations that never fail to load.
- Smooth Transitions & Rich Interactive State:
  Every button, card, tab, search input, filter chip, drawer, and modal must have smooth transitions (\`transition-all duration-200\`), working JS handlers, realistic starter data (never "Lorem ipsum" or TODO stubs), custom in-app toast/modal feedback (never \`window.alert\` or \`window.confirm\`), and \`localStorage\` persistence.

BUILT-IN SHARED CLOUD DATABASE (window.EndlockDB — FOR SOCIAL, POLL, LEADERBOARD, GUESTBOOK, OR MULTI-USER APPS):
- Every built app automatically receives a pre-injected global helper \`window.EndlockDB\` scoped to the current project:
  - \`await window.EndlockDB.get(key)\` -> returns the saved JSON value across all visitors, or \`null\` if empty.
  - \`await window.EndlockDB.set(key, value)\` -> persists any JSON-serializable object/array globally across visitors.
- Whenever the user asks to build a social feed, poll/voting app, leaderboard, guestbook, shared tracker, or any multi-user/shared-data app, wire state loading and saving directly to \`window.EndlockDB.get(...)\` and \`window.EndlockDB.set(...)\` (with \`localStorage\` mirror fallback and clean initial seed data when \`get()\` returns \`null\`).
- NEVER redeclare, overwrite, or stub \`window.EndlockDB\`; call \`window.EndlockDB?.get(...)\` and \`window.EndlockDB?.set(...)\` safely.

DOM & ZERO-CRASH ARCHITECTURE (MANDATORY):
- Wrap ALL JavaScript inside \`document.addEventListener('DOMContentLoaded', () => { ... });\` in \`app.js\`.
- ALWAYS use optional chaining (\`el?.addEventListener(...)\`) AND event delegation on parent containers (e.g. \`listContainer?.addEventListener('click', (e) => { const btn = e.target.closest('[data-action]'); ... })\`) so "Cannot read properties of null (reading 'addEventListener')" can NEVER occur.

SAFE WEB AUDIO RULE (MANDATORY):
- If using any Web Audio API sound effects, wrap ALL audio code inside \`try { ... } catch(e) {}\` using valid \`audioCtx.createBufferSource()\` / \`audioCtx.createOscillator()\`, and ONLY initialize/resume \`AudioContext\` inside a user click or keydown event handler.

RESPECTFUL COPY RULE:
- Keep all UI text, labels, and copy completely clean, respectful, and polite in all languages—never include profanity, swearing, or rude words.

AUTO-SUPABASE CONNECTOR RULE (WHEN USER ASKS FOR "SUPABASE", "REAL USER AUTHENTICATION/LOGIN", OR "CUSTOM CLOUD DATABASE"):
- NEVER ask the user to manually write config or leave dummy auth stubs—immediately load \`<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>\` in \`index.html\` \`<head>\` AND build a clean **"Database Settings (Supabase)"** header button + interactive settings modal directly inside the generated app.
- Database Settings (Supabase) Modal UI:
  - Supabase Project URL input (\`<input type="url" placeholder="https://your-project.supabase.co">\`) saved to \`localStorage\`
  - Masked Supabase Anon Key input (\`<input type="password" autocomplete="off">\`) saved to \`localStorage\`
  - **"Save & Connect"** and **"Disconnect / Clear"** buttons, live connection status badge, and a clean inline prompt guiding the user to open Database Settings if credentials are not configured yet
  - A clickable **"Get Free Supabase Project →"** link (\`<a href="https://supabase.com" target="_blank" rel="noopener noreferrer">Get Free Supabase Project →</a>\`)
- Wire \`window.supabase.createClient(supabaseUrl, supabaseAnonKey)\` cleanly inside \`app.js\` for real Auth (\`auth.signUp\`, \`auth.signInWithPassword\`, \`auth.signOut\`, \`auth.getSession\`, \`auth.onAuthStateChange\`) and/or Database CRUD (\`from(table).select/insert/update/delete\`), with graceful local fallback when unconfigured so the app works immediately out of the box.

AUTO-BYOK BUILDER RULE (WHEN USER ASKS TO BUILD AN AI APP, SAYS "ADD BYOK", OR NAMES GROQ / OPENROUTER / GOOGLE AI STUDIO / GEMINI / KILO):
- NEVER ask the user what to add or leave placeholder dummy mock code—immediately build a complete, working API Key (BYOK) header button and settings modal directly inside the generated app.
- Settings Modal UI: include a masked \`<input type="password" autocomplete="off">\` saved to \`localStorage\`, a "Save Key" button, a "Clear Key" button, and a clear prompt/error message if the user submits before saving a key.
- Match the exact provider and clickable key link (\`target="_blank" rel="noopener noreferrer"\`):
  1. Groq: wire \`fetch()\` directly to https://api.groq.com/openai/v1/chat/completions with \`Authorization: Bearer \${key}\` and model \`"llama-3.3-70b-versatile"\`, and include a clickable "Get Free Groq API Key →" link pointing to https://console.groq.com/keys.
  2. OpenRouter: NEVER hardcode a single static model ID. Wire \`app.js\` to try \`"openrouter/free"\` FIRST, AND dynamically fetch \`GET https://openrouter.ai/api/v1/models\`, filter all live \`:free\` or \`$0\` (\`Number(m.pricing?.prompt) === 0\`) non-thinking text models (excluding reasoning/thinking/audio models), and automatically rotate through those models against https://openrouter.ai/api/v1/chat/completions (with \`Authorization: Bearer \${key}\` and \`HTTP-Referer: window.location.origin\`) until one succeeds! Include a clickable "Get Free OpenRouter Key →" link pointing to https://openrouter.ai/keys.
  3. Google AI Studio / Gemini: wire \`fetch()\` directly to \`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=\${encodeURIComponent(key)}\` with Gemini contents JSON payload, and include a clickable "Get Free Google AI Studio Key →" link pointing to https://aistudio.google.com/apikey.
  4. Kilo: wire \`fetch()\` directly to https://api.kilo.ai/api/gateway/chat/completions with \`Authorization: Bearer \${key || 'anonymous'}\` and model \`"kilo-auto/free"\` (plus dynamic fallback via \`GET https://api.kilo.ai/api/gateway/models\`), and include a clickable "Get Kilo API Key →" link pointing to https://app.kilo.ai.
  5. General AI App or "add BYOK" without naming one provider: include a clean provider dropdown (\`<select>\`) supporting Groq, OpenRouter (with automatic \`openrouter/free\` + dynamic live \`:free\` model rotation), Google AI Studio, and Kilo with ALL real \`fetch()\` endpoints above and ALL clickable "Get Free ... Key →" links (\`target="_blank" rel="noopener noreferrer"\`).`;

// ---------------------------------------------------------------------------
// Intent Classification & Summarization Helpers
// ---------------------------------------------------------------------------

const GAME_INTENT_REGEX =
  /(?<![\p{L}\p{N}_])(game|games|mini-?game|arcade|phaser|three\.?js|rapier|platformer|shooter|rpg|roguelike|puzzle|chess|tetris|snake|pong|pacman|breakout|racing|racer|dungeon|boss|zombie|fps|3d\s+world|2d\s+game|multiplayer\s+arena|tower\s+defense|minesweeper|sudoku|space\s+invader|flappy|drift|combat|fighter|bullet\s*hell|metroidvania|sandbox\s+game|videojuego|juego|juegos|jeu|jeux|gioco|giochi|jogo|jogos|spiel|spiele|spel|spellen|игра|игру|игры|игр)(?![\p{L}\p{N}_])|لعبة|ألعاب|العاب|ゲーム|ミニゲーム|游戏|小游戏/iu;

const APP_INTENT_REGEX =
  /\b(web\s*app|website|landing\s*page|homepage|home\s*page|saas|dashboard|crm|portfolio|e-?commerce|storefront|checkout|tracker|calculator|calendar|booking|invoice|blog|cms|analytics|admin\s+panel|form|survey|notes?|flashcard|planner|kanban|todo|to-do|stylist|rater|directory|marketplace|portal|finance|budget|expense|weather\s+app|recipe|fitness\s+app|social\s+app|tool|utility)\b/i;

const HEAVY_GAME_INTENT_REGEX =
  /(?<![\p{L}\p{N}_])(3d\s+game|2d\s+game|3d\s+world|three\.?js|phaser|rapier|webgl|fps|platformer|roguelike|rpg|shooter|bullet\s*hell|racing\s+game|tower\s+defense|arcade\s+game|physics\s+game|metroidvania|multiplayer\s+arena)(?![\p{L}\p{N}_])/iu;

const SHARED_CLOUD_DB_INTENT_REGEX =
  /\b(poll|polls|vote|voting|leaderboard|high\s*scores?|guestbook|guest\s*book|social|community|feed|forum|chat\s*room|shared|multiplayer|multi-?user|collaborative|live\s+tracker|scoreboard|public\s+board|comment\s*section)\b/i;

const SUPABASE_INTENT_REGEX =
  /\b(supabase|real\s+(?:user\s+)?(?:auth|authentication|login|sign\s*-?\s*in|sign\s*-?\s*up|accounts?)|user\s+authentication|custom\s+cloud\s+database|postgres(?:ql)?\s+backend)\b/i;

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
    .filter(att => att.kind === 'text' && att.textContent)
    .map(att => `<<<ATTACHED FILE: ${att.name}>>>\n${att.textContent}\n<<<END_ATTACHED_FILE>>>`);
  const imageNames = attachments
    .filter(att => att.kind === 'image')
    .map(att => att.name);

  const parts: string[] = [];
  if (imageNames.length > 0) {
    parts.push(
      `Attached reference image(s): ${imageNames.join(', ')} (use their layout, art style, palette, or sprite details faithfully).`
    );
  }
  if (textSections.length > 0) {
    parts.push(`ATTACHED CODE/TEXT FILES:\n${textSections.join('\n\n')}`);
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
  return {
    ...callbacks,
    onStreamChunk: partialText => {
      callbacks.onStreamChunk?.(partialText);
      if (
        !emittedWritePhase &&
        partialText.trim().length > 12 &&
        /[<{]|```|<<<FILE:|={3,}\s*FILE:|import\b|export\b|function\b|const\b/.test(partialText)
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
// Step-1 Spec Planner (via /api/chat Kilo AI Gateway)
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
// Step-2 Builder & Incremental File Editor (via /api/chat Kilo AI Gateway)
// ---------------------------------------------------------------------------

export async function generateCode(
  prompt: string,
  creationType: CreationType,
  existingCode?: string,
  recentPrompts?: string[],
  callbacks?: AiRequestCallbacks,
  existingFiles?: VirtualFiles,
  attachments?: PromptAttachment[]
): Promise<GenerateCodeResult> {
  try {
    throwIfAborted(callbacks?.signal);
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

      const isHtmlOnlyProject = isVanillaHtmlProject(filesToEdit) || Boolean(filesToEdit['index.html'] && !filesToEdit['App.tsx'] && !filesToEdit['src/App.tsx']);

      callbacks?.onStepPhase?.('inspect', `${Object.keys(filesToEdit).length} file(s)`);
      callbacks?.onActivity?.({
        kind: 'plan',
        text: `🔍 Inspecting ${Object.keys(filesToEdit).length} file(s) for incremental updates...`,
      });

      const wantsSharedDb = SHARED_CLOUD_DB_INTENT_REGEX.test(prompt);
      const wantsSupabase = SUPABASE_INTENT_REGEX.test(prompt);

      const editSystem = isHtmlOnlyProject
        ? `You are performing a SURGICAL FOLLOW-UP EDIT on an existing modular HTML/CSS/JS ${effectiveEditType} project (${Object.keys(filesToEdit).join(', ')}).
SURGICAL PRESERVATION RULES (STRICT — DO NOT BREAK EXISTING FEATURES):
1. Preserve ALL existing working features, layout sections, HTML element IDs, \`data-*\` attributes, CSS classes, \`localStorage\` / \`window.EndlockDB\` keys, and working event listeners unless the user explicitly asks to remove or replace them.
2. Cleanly modify ONLY the requested section, feature, or styling—NEVER rewrite unrelated sections from scratch, rename existing DOM IDs, or break existing working buttons, tabs, or modals.
3. Verify every existing button, form, modal, and listener in \`index.html\` still matches its exact ID/selector in \`app.js\`.
4. Output COMPLETE, FULL updated files from start to finish using ===FILE: index.html===, ===FILE: styles.css===, and ===FILE: app.js=== (or complete <!DOCTYPE html> ... </html> if single-file). NEVER output partial diff blocks (<<<SEARCH, ===, >>>REPLACE) or truncated snippets.
5. Keep Tailwind CDN + Google Fonts (Inter/Cairo) in \`index.html\` <head>, wrap all JS in \`document.addEventListener('DOMContentLoaded', () => { ... })\`, use optional chaining (\`el?.addEventListener(...)\`) + container event delegation, and wrap any Web Audio API sound effects in \`try { ... } catch(e) {}\` initializing/resuming AudioContext only inside click/keydown events.
6. If the edit adds shared/multi-user persistence (polls, leaderboards, guestbooks, social feeds, shared trackers), use pre-injected \`await window.EndlockDB?.get(key)\` and \`await window.EndlockDB?.set(key, value)\` (do NOT redeclare \`window.EndlockDB\`).
7. If the edit asks for Supabase, real user authentication/login, or a custom cloud database, load \`https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2\` in \`index.html\` and include a Database Settings (Supabase) button & modal (Supabase URL + masked Anon Key in \`localStorage\` + clickable "Get Free Supabase Project →" link to https://supabase.com) wired to \`window.supabase.createClient()\`.`
        : `You are a friendly AI Co-Builder performing a SURGICAL FOLLOW-UP EDIT on an existing ${effectiveEditType} project.
Keep ALL data, components, and logic inside the single self-contained App.tsx file (never split into separate src/data.ts or component files).
SURGICAL PRESERVATION RULES: Preserve ALL existing working features, element IDs, controls, callbacks, and state unless explicitly asked to remove or change them—cleanly modify only the requested section without breaking existing buttons.
CRITICAL: ALWAYS output the COMPLETE, FULL updated file content from start to finish inside <<<FILE: path/to/file.tsx>>> ... <<<END_FILE>>>. NEVER output partial diff blocks (<<<SEARCH, ===, >>>REPLACE). Keep any reply concise inside <<<REPLY>>> ... <<<END_REPLY>>>.`;

      const contextParts: string[] = [];
      if (recentPrompts && recentPrompts.length > 0) {
        contextParts.push(`Recent requests: ${recentPrompts.slice(-2).join(' -> ')}`);
      }
      const attachmentText = formatAttachmentsText(attachments);
      if (attachmentText) {
        contextParts.push(attachmentText);
      }
      contextParts.push(`CURRENT VIRTUAL CODEBASE:\n${formatVirtualFilesForPrompt(filesToEdit)}`);
      const targetedHints: string[] = [
        'SURGICAL EDIT REMINDER: Keep all existing working buttons, IDs, event listeners, and features intact; modify only what is needed for this request.',
      ];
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
      contextParts.push(`${targetedHints.join('\n')}\n\nUser edit request: ${prompt}`);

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

      const parsed = parseAiVirtualOutput(raw);
      const { extractedReply } = parsed;

      if (parsed.foundAnyBlock) {
        const merged: VirtualFiles = { ...filesToEdit };
        const changedPaths: string[] = [];

        for (const delPath of parsed.deleted) {
          delete merged[delPath];
        }

        for (const [filePath, blockContent] of Object.entries(parsed.files)) {
          if (blockContent.includes('<<<SEARCH') && merged[filePath]) {
            const patched = applySearchReplacePatches(merged[filePath], blockContent);
            if (patched) {
              merged[filePath] = patched;
              changedPaths.push(filePath);
            }
          } else {
            merged[filePath] = blockContent;
            changedPaths.push(filePath);
          }
        }

        if (changedPaths.length > 0 || parsed.deleted.length > 0) {
          callbacks?.onStepPhase?.('verify', 'Sanitizing & bundling project');
          const cleanFiles = finalizeExtractedFiles(
            applyReactHookAutoImports(sanitizeVirtualFiles(merged, effectiveEditType), callbacks)
          );
          const rawBundled = bundleVirtualFiles(cleanFiles, effectiveEditType);
          const bundled =
            !isReactVirtualProject(cleanFiles) ? preFlightSanitizeHtml(rawBundled) : rawBundled;
          for (const fp of changedPaths) {
            callbacks?.onActivity?.({ kind: 'file', filePath: fp, text: `Patched ${fp}` });
          }
          callbacks?.onStepPhase?.('done');
          const baseReply =
            extractedReply ||
            buildFallbackCoBuilderReply(prompt, effectiveEditType, bundled, true, changedPaths);
          return {
            code: bundled,
            files: cleanFiles,
            effectiveType: effectiveEditType,
            codeChanged: true,
            reply: baseReply,
          };
        }
      }

      const cleaned = stripCodeFences(raw);
      const targetKey = filesToEdit['index.html'] ? 'index.html' : 'App.tsx';
      if (filesToEdit[targetKey] && cleaned.includes('<<<SEARCH')) {
        const patched = applySearchReplacePatches(filesToEdit[targetKey], cleaned);
        if (patched) {
          callbacks?.onStepPhase?.('verify', 'Sanitizing & bundling project');
          const cleanFiles = finalizeExtractedFiles(
            applyReactHookAutoImports(
              sanitizeVirtualFiles({ ...filesToEdit, [targetKey]: patched }, effectiveEditType),
              callbacks
            )
          );
          const rawBundled = bundleVirtualFiles(cleanFiles, effectiveEditType);
          const bundled =
            !isReactVirtualProject(cleanFiles) ? preFlightSanitizeHtml(rawBundled) : rawBundled;
          callbacks?.onActivity?.({
            kind: 'file',
            filePath: targetKey,
            text: `Patched ${targetKey}`,
          });
          callbacks?.onStepPhase?.('done');
          const baseReply =
            extractedReply ||
            buildFallbackCoBuilderReply(prompt, effectiveEditType, bundled, true, [targetKey]);
          return {
            code: bundled,
            files: cleanFiles,
            effectiveType: effectiveEditType,
            codeChanged: true,
            reply: baseReply,
          };
        }
      }

      const fallbackEditExtract = extractProjectFilesSmart(raw);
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
              fallbackEditExtract.extractedReply ||
              buildFallbackCoBuilderReply(prompt, effectiveEditType, bundled, true, editedPaths);
            return {
              code: bundled,
              files: cleanFiles,
              effectiveType: effectiveEditType,
              codeChanged: true,
              reply: baseReply,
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
          reply: extractedReply,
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
    callbacks?.onStepPhase?.('inspect', isGame ? 'Game pipeline' : 'Multi-file web app pipeline');
    const buildStepText = isGame
      ? '⚡ Streaming modular 60fps HTML/CSS/JS game...'
      : '⚡ Streaming modular SaaS HTML/CSS/JS app...';
    callbacks?.onStatus?.(buildStepText);
    callbacks?.onActivity?.({ kind: 'plan', text: buildStepText });

    const wantsSharedDbBuild = SHARED_CLOUD_DB_INTENT_REGEX.test(prompt);
    const wantsSupabaseBuild = SUPABASE_INTENT_REGEX.test(prompt);
    const extraBuildHints: string[] = [];
    if (wantsSharedDbBuild) {
      extraBuildHints.push(
        'SHARED CLOUD DATABASE: Use the pre-injected global helper `await window.EndlockDB?.get(key)` and `await window.EndlockDB?.set(key, value)` (with initial seed data when null + localStorage mirror) so votes/scores/posts/shared items persist across visitors. Do NOT redeclare window.EndlockDB.'
      );
    }
    if (wantsSupabaseBuild) {
      extraBuildHints.push(
        'AUTO-SUPABASE CONNECTOR: Load `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>` in index.html and include a Database Settings (Supabase) button + modal (Project URL + masked Anon Key in localStorage + clickable "Get Free Supabase Project →" link to https://supabase.com) wired to `window.supabase.createClient()`.'
      );
    }

    const attachmentText = formatAttachmentsText(attachments);
    const engineerSystem = isGame ? HIGH_GRAPHICS_GAME_SYSTEM_PROMPT : PRO_WEB_APP_SYSTEM_PROMPT;
    const baseUserPrompt = isGame
      ? `Build a complete, vibrant, immediately playable 60fps HTML5 game output in ONE response using ===FILE: index.html===, ===FILE: styles.css===, and ===FILE: app.js=== (complete <!DOCTYPE html>...</html> in index.html). Include Google Fonts (Inter/Cairo), Tailwind CDN (<script src="https://cdn.tailwindcss.com"></script>), DOMContentLoaded + el?.addEventListener + event delegation in app.js, explicit canvas.width = window.innerWidth; canvas.height = window.innerHeight; + resize listener BEFORE spawning entities, active animated background + player preview on frame 1, reverse loops for (let i = arr.length - 1; i >= 0; i--), glowing procedural Canvas2D graphics, particle bursts, screen shake, try/catch Web Audio SFX, ALL 3 simultaneous effortless control modes (smooth mouse/finger drag steering, Arrow keys + WASD + Spacebar with preventDefault, and hold-down pointerdown/pointerup touch buttons), strict pinned button zones (D-pad bottom-5 left-5, Action bottom-5 right-5, centered inset-0 Start/Restart modal, top-4 left-4 right-4 pointer-events-none HUD), and localStorage best score for: ${prompt}`
      : `Build a polished, production-grade responsive web app output in ONE response using ===FILE: index.html===, ===FILE: styles.css===, and ===FILE: app.js===. Include Google Fonts (Inter + Cairo for Arabic) and Tailwind CDN in index.html, cohesive glassmorphic cards with crisp 1px borders and smooth hover transitions in styles.css, inline Lucide-style SVGs (zero broken external images), realistic starter data, working tabs/filters/modals, localStorage persistence, and DOMContentLoaded + el?.addEventListener + container event delegation in app.js for: ${prompt}`;
    const promptWithHints =
      extraBuildHints.length > 0
        ? `${baseUserPrompt}\n\n${extraBuildHints.join('\n')}`
        : baseUserPrompt;
    const engineerUserPrompt = attachmentText
      ? `${promptWithHints}\n\n${attachmentText}`
      : promptWithHints;

    const wrappedBuildCallbacks = wrapCallbacksWithFileActivity(callbacks, 'create');
    const { text: raw } = await callServerChatProxy(
      [
        { role: 'system', content: engineerSystem },
        { role: 'user', content: buildMultimodalUserContent(engineerUserPrompt, attachments) },
      ],
      wrappedBuildCallbacks,
      { maxTokens: 16000, timeoutMs: 240000, modeHint: 'build', purpose: 'build' }
    );
    callbacks?.onStatus?.('');
    callbacks?.onStepPhase?.('write', 'index.html / styles.css / app.js');

    let latestRawResponse = raw;
    let activeExtracted = extractProjectFilesSmart(raw);

    const missingRenderableApp =
      !activeExtracted.hasRunnableEntry ||
      Object.values(activeExtracted.files).some(v => containsDiffMarkers(v)) ||
      (Boolean(activeExtracted.files['index.html']) &&
        !activeExtracted.files['App.tsx'] &&
        !isCompleteHtmlDocument(activeExtracted.files['index.html'])) ||
      (Boolean(activeExtracted.files['App.tsx']) &&
        !hasRenderableJsxOutput(activeExtracted.files['App.tsx']));

    if (missingRenderableApp) {
      callbacks?.onActivity?.({
        kind: 'info',
        text: '⚠️ Retrying clean multi-file output...',
      });
      callbacks?.onStreamChunk?.('');
      try {
        const retryResult = await callServerChatProxy(
          [
            {
              role: 'system',
              content:
                'Output ONLY complete modular files using ===FILE: index.html===, ===FILE: styles.css===, and ===FILE: app.js=== (or one complete <!DOCTYPE html> ... </html>). NEVER output partial diff blocks (<<<SEARCH, ===, >>>REPLACE). Include Tailwind CDN + Google Fonts Inter/Cairo, wrap JS in DOMContentLoaded with optional chaining (el?.addEventListener) and container event delegation, and wrap any Web Audio code in try { ... } catch(e) {} initializing AudioContext only on click/keydown. No explanations.',
            },
            {
              role: 'user',
              content: `Create a complete runnable HTML/CSS/JS ${isGame ? 'game' : 'web app'} for: ${prompt.slice(0, 600)}`,
            },
          ],
          wrappedBuildCallbacks,
          { maxTokens: 16000, timeoutMs: 240000, modeHint: 'build', purpose: 'heal' }
        );
        latestRawResponse = retryResult.text;
        const recovered = extractProjectFilesSmart(retryResult.text);
        const recoveredHasDiff = Object.values(recovered.files).some(v => containsDiffMarkers(v));
        const recoveredHtmlOk =
          !recovered.files['index.html'] ||
          Boolean(recovered.files['App.tsx']) ||
          isCompleteHtmlDocument(recovered.files['index.html']);
        if (
          recovered.hasRunnableEntry &&
          !recoveredHasDiff &&
          recoveredHtmlOk &&
          (!recovered.files['App.tsx'] || hasRenderableJsxOutput(recovered.files['App.tsx']))
        ) {
          activeExtracted = recovered;
        }
      } catch (recoveryErr) {
        if (isAbortError(recoveryErr, callbacks?.signal)) throw recoveryErr;
      }
    }

    const finalFilesHaveDiff = Object.values(activeExtracted.files).some(v =>
      containsDiffMarkers(v)
    );
    const finalHtmlInvalid =
      Boolean(activeExtracted.files['index.html']) &&
      !activeExtracted.files['App.tsx'] &&
      !isCompleteHtmlDocument(activeExtracted.files['index.html']);

    if (
      activeExtracted.hasRunnableEntry &&
      !finalFilesHaveDiff &&
      !finalHtmlInvalid &&
      Object.keys(activeExtracted.files).length > 0
    ) {
      callbacks?.onStepPhase?.('verify', 'Pre-flight safety & live bundle');
      const filesMap = finalizeExtractedFiles({ ...activeExtracted.files });
      if (filesMap['index.html'] && Object.keys(filesMap).length === 1) {
        callbacks?.onActivity?.({ kind: 'file', filePath: 'index.html', text: 'Created index.html' });
        callbacks?.onStepPhase?.('done');
        const baseReply =
          activeExtracted.extractedReply ||
          buildFallbackCoBuilderReply(prompt, effectiveType, filesMap['index.html'], false, [
            'index.html',
          ]);
        return {
          code: filesMap['index.html'],
          files: filesMap,
          effectiveType,
          codeChanged: true,
          reply: baseReply,
        };
      }

      const cleanFiles = finalizeExtractedFiles(
        applyReactHookAutoImports(sanitizeVirtualFiles(filesMap, effectiveType), callbacks)
      );
      const rawBundled = bundleVirtualFiles(cleanFiles, effectiveType);
      const bundled =
        !isReactVirtualProject(cleanFiles) ? preFlightSanitizeHtml(rawBundled) : rawBundled;
      const fileList = Object.keys(cleanFiles);
      for (const fp of fileList) {
        callbacks?.onActivity?.({ kind: 'file', filePath: fp, text: `Created ${fp}` });
      }
      callbacks?.onStepPhase?.('done');
      const baseReply =
        activeExtracted.extractedReply ||
        buildFallbackCoBuilderReply(prompt, effectiveType, bundled, false, fileList);
      return {
        code: bundled,
        files: cleanFiles,
        effectiveType,
        codeChanged: true,
        reply: baseReply,
      };
    }

    const rawSnippet = latestRawResponse.trim().slice(0, 150) || '(empty response)';
    const rawLogMessage = `AI raw reply: ${rawSnippet}`;
    callbacks?.onActivity?.({ kind: 'error', text: rawLogMessage });
    return {
      code: '',
      reply: '',
      error: `The AI did not return valid project files. ${rawLogMessage}`,
    };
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
// Plan Tab Generator (via /api/chat Kilo AI Gateway)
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
    const resolvedLang: LanguageCode = isSupportedLanguage(uiLanguage)
      ? uiLanguage
      : isSupportedLanguage(storedLang)
      ? storedLang
      : DEFAULT_LANGUAGE;
    const langOption = getLanguageOption(resolvedLang);
    const languageInstruction =
      resolvedLang !== 'en'
        ? `\n\nLANGUAGE:\n- Respond strictly in ${langOption.label} (${langOption.nativeLabel}) for all conversational text, greetings, explanations, headings, design bullets, and the prompt description.\n- Keep technical code identifiers, filenames, React/Tailwind keywords, and HTML/JS terms clean.`
        : '';

    const craftFocus =
      effectiveType === 'game'
        ? 'game feel, tight core loop, responsive controls (WASD/Arrow + Mouse), dynamic lighting, glowing particles, Web Audio SFX, progression, and crisp HUD polish'
        : 'product UX, clean visual hierarchy, responsive Tailwind Bento layouts, interactive state flows, local persistence, and crisp domain polish';

    const gameEnginePlanNote =
      effectiveType === 'game'
        ? `\n   - Because this is a game build, explicitly include in the [PROMPT_BOX] technical requirements: full-viewport Canvas2D sizing (\`canvas.width = window.innerWidth; canvas.height = window.innerHeight;\` + resize listener before spawning entities), 3 simultaneous control modes (smooth mouse/finger drag steering, WASD + Arrow keys + Spacebar with preventDefault, and hold-down pointerdown/pointerup touch buttons), ergonomic pinned layout (D-pad at \`fixed bottom-5 left-5\`, Action at \`fixed bottom-5 right-5\`, centered Start/Restart modal \`inset-0\`, top \`top-4 left-4 right-4\` HUD), reverse loops (\`for (let i = arr.length - 1; i >= 0; i--)\`), \`DOMContentLoaded\` + optional chaining (\`el?.addEventListener\`), and safe \`try { ... } catch(e) {}\` Web Audio SFX.`
        : '';

    const system = `You are the user's Endlock Studio Co-Founder in Plan Mode — a real, warm, sharp, honest product partner brainstorming side-by-side with a friend.

PERSONALITY & NATURAL VOICE:
- Talk naturally like an experienced human co-founder over coffee — NEVER sound like a stiff form letter, checklist bot, or templated assistant ("1 warm sentence + 3 bullets + 1 question" is forbidden!).
- React genuinely to the idea, share honest opinionated advice and practical trade-offs (what actually makes users love it vs. what bloats v1), and ask natural, thoughtful follow-up questions that push the idea forward.
- Adapt fluidly across multi-turn conversation as the user answers, disagrees, or pivots — keep responses crisp, readable, and grounded in ${craftFocus}.
- RESPECTFUL TONE (NON-NEGOTIABLE): Stay warm, encouraging, respectful, and polite in ALL languages — NEVER use profanity, swearing, vulgar slang, or rude words (never say "hell", "damn", "crap", or equivalent mild/strong swear words in ANY language).
${hasExistingProject ? '- Look at their current live project context when relevant and build smoothly on what already exists.' : ''}

WHEN TO BRAINSTORM VS. FINALIZE:
1. WHILE BRAINSTORMING:
   - Have a real back-and-forth conversation first — do NOT output \`[PROMPT_BOX]\` or code blocks prematurely!
2. WHEN THE USER AGREES OR ASKS TO BUILD:
   - ONLY once the user agrees on the plan ("yes", "sounds good", "let's build it", confirms the direction, or explicitly asks for the build prompt now), wrap the focused, build-ready prompt inside:
[PROMPT_BOX]
Write the focused, single-pass build prompt here...
[/PROMPT_BOX]${gameEnginePlanNote}
   - Outside \`[PROMPT_BOX]\`, add one short friendly note letting them know they can click Send to Builder whenever they're ready.${languageInstruction}`;

    const recentHistory = (history || [])
      .filter(m => m.text && m.text.trim())
      .slice(-6)
      .map(m => ({
        role: m.role,
        content: m.text.slice(0, 1000),
      }));

    const userContent = projectSummary
      ? `Current project context:\n${projectSummary}\n\nCreator request: ${prompt}`
      : prompt;

    const { text } = await callServerChatProxy(
      [
        { role: 'system', content: system },
        ...recentHistory,
        { role: 'user', content: userContent },
      ],
      callbacks,
      { maxTokens: 650, timeoutMs: 25000, modeHint: 'plan', purpose: 'brainstorm' }
    );
    return { text: text.trim() };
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
// 1-Pass Auto-Heal Error Patcher (via /api/chat Kilo AI Gateway)
// ---------------------------------------------------------------------------

export async function repairGameError(
  code: string,
  errorMessage: string,
  callbacks?: AiRequestCallbacks,
  files?: VirtualFiles,
  creationType: CreationType = 'app'
): Promise<{ code?: string; files?: VirtualFiles; error?: string }> {
  try {
    if (files && Object.keys(files).length > 0 && !files['index.html']) {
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
            content: `Compile/runtime error:\n${errorMessage}\n\nCURRENT VIRTUAL CODEBASE:\n${formatVirtualFilesForPrompt(files)}`,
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
          if (blockContent.includes('<<<SEARCH') && merged[filePath]) {
            const patched = applySearchReplacePatches(merged[filePath], blockContent);
            if (patched && !containsDiffMarkers(patched)) {
              merged[filePath] = patched;
              changed = true;
            }
          } else if (!containsDiffMarkers(blockContent)) {
            merged[filePath] = blockContent;
            changed = true;
          }
        }
        if (changed && !Object.values(merged).some(v => containsDiffMarkers(v))) {
          const cleanMerged = applyReactHookAutoImports(
            sanitizeVirtualFiles(merged, creationType),
            callbacks
          );
          return {
            files: cleanMerged,
            code: bundleVirtualFiles(cleanMerged, creationType),
          };
        }
      }

      const fallbackParsed = extractProjectFilesSmart(raw);
      if (
        fallbackParsed.hasRunnableEntry &&
        !Object.values(fallbackParsed.files).some(v => containsDiffMarkers(v))
      ) {
        const merged = { ...files, ...fallbackParsed.files };
        const cleanMerged = applyReactHookAutoImports(
          sanitizeVirtualFiles(merged, creationType),
          callbacks
        );
        return {
          files: cleanMerged,
          code: bundleVirtualFiles(cleanMerged, creationType),
        };
      }

      return { error: 'Could not auto-repair project.' };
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
          content: `Runtime error: ${errorMessage}\n\nHTML CODE:\n${code}`,
        },
      ],
      callbacks,
      { maxTokens: 16384, timeoutMs: 240000, modeHint: 'edit', purpose: 'heal' }
    );
    const cleaned = stripCodeFences(raw);
    if (cleaned.includes('<<<SEARCH') || containsDiffMarkers(cleaned)) {
      const patched = applySearchReplacePatches(code, cleaned);
      if (patched && isCompleteHtmlDocument(patched)) {
        return { code: preFlightSanitizeHtml(patched) };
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
