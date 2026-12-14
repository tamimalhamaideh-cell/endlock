// ---------------------------------------------------------------------------
// Cloudflare Worker + Assets Handler for Kilo AI Gateway (/api/*)
// - Handles OPTIONS CORS preflight with 204
// - Dynamically selects fast, non-reasoning free/zero-cost models from Kilo /models
// - Falls back to "kilo-auto/free" with reasoning: { effort: "none" }
// - Streams live SSE (stream: true -> Content-Type: text/event-stream) to browser
// - Falls back to env.ASSETS.fetch(request) for all non-/api/ routes
// ---------------------------------------------------------------------------

const KILO_GATEWAY_URL = 'https://api.kilo.ai/api/gateway/chat/completions';
const KILO_MODELS_URL = 'https://api.kilo.ai/api/gateway/models';
const FALLBACK_AUTO_MODEL = 'kilo-auto/free';
const DEFAULT_BUILD_MAX_TOKENS = 16000;
const MODELS_CACHE_TTL_MS = 5 * 60 * 1000;

const SLOW_REASONING_OR_UNSUITABLE_REGEX =
  /(?:thinking|reason|qwq|toolcall|lyria|(?:^|[/:_-])(?:r1|o1|o3)(?:$|[/:_-]))/i;

const PLAN_MODE_GUARDRAIL =
  'STRICT TONE & CO-FOUNDER RULE: Keep every response warm, honest, respectful, and polite in ALL languages—NEVER use profanity, swearing, vulgar slang, or rude words. During Plan Mode brainstorming, talk naturally like a real human co-founder chatting with a friend (never a stiff formula), share genuine opinionated advice, and ONLY output [PROMPT_BOX]...[/PROMPT_BOX] once the user agrees on the direction.';

const RESPECTFUL_TONE_GUARDRAIL =
  'STRICT RESPECTFUL TONE RULE: Keep all text, labels, and copy completely clean, respectful, and polite in every language—never include profanity, swearing, or rude words.';

const MAX_BODY_BYTES = 10 * 1024 * 1024;
const KILO_PROTECTED_RESOURCE_URL = 'https://api.kilo.ai/.well-known/oauth-protected-resource';
const KILO_DEFAULT_AUTH_SERVER = 'https://uts.kiloapps.io';

interface IncomingChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: unknown;
}

interface ChatRequestBody {
  messages?: unknown;
  mode?: unknown;
  max_tokens?: unknown;
  stream?: unknown;
  purpose?: unknown;
}

interface KiloModelEntry {
  id?: unknown;
  pricing?: {
    prompt?: unknown;
    completion?: unknown;
  } | null;
  architecture?: {
    output_modalities?: unknown;
  } | null;
}

export interface KVNamespaceLike {
  get: (key: string, type?: 'text') => Promise<string | null>;
  put: (key: string, value: string) => Promise<void>;
}

export interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  ENDLOCK_KV?: KVNamespaceLike;
  ADMIN_PIN?: string;
}

const MAX_DB_VALUE_BYTES = 256 * 1024;
const MAX_MEMORY_DB_ENTRIES = 500;
const DB_IDENTIFIER_REGEX = /^[a-zA-Z0-9._:-]{1,128}$/;
const memoryDbFallback = new Map<string, string>();

interface FeedbackInboxEntry {
  id: string;
  type: 'bug' | 'feature' | 'other';
  message: string;
  email?: string;
  language?: string;
  page?: string;
  createdAt: string;
  resolved: boolean;
}

const FEEDBACK_STORAGE_KEY = 'endlock_feedback_inbox_v1';
const MAX_FEEDBACK_ENTRIES = 200;
let memoryFeedbackFallback: FeedbackInboxEntry[] = [];

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-user-email, x-admin-pin',
  'Access-Control-Max-Age': '86400',
};

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

let cachedModelsList: string[] = [];
let cachedModelsAt = 0;

function jsonResponse(
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function sanitizeUpstreamError(status: number, rawBody = ''): string {
  const detail = rawBody.toLowerCase();
  if (
    status === 402 ||
    /insufficient|credit|balance|quota|allowance|billing|payment/.test(detail)
  ) {
    return 'Free AI gateway daily limit or quota reached. Please add your own free API key or try again later.';
  }
  if (status === 429 || /rate\s*limit|too\s*many\s*requests/.test(detail)) {
    return 'AI gateway rate limit reached (429). Please wait a moment and try again.';
  }
  if (status === 401 || status === 403) {
    return 'AI gateway authorization could not be completed. Please retry shortly.';
  }
  if (status === 408 || status === 504 || /timeout|timed\s*out/.test(detail)) {
    return 'AI gateway request timed out. Please try again.';
  }
  if (status === 400 || status === 422) {
    return 'The AI service could not process that request format. Please try again.';
  }
  if (status === 404) {
    return 'Requested AI model is temporarily unavailable. Please try again.';
  }
  return 'AI service is temporarily unavailable. Please try again in a moment.';
}

function isValidMessagesArray(raw: unknown): raw is IncomingChatMessage[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 50) return false;
  return raw.every(item => {
    if (!item || typeof item !== 'object') return false;
    const msg = item as { role?: unknown; content?: unknown };
    if (msg.role !== 'system' && msg.role !== 'user' && msg.role !== 'assistant') {
      return false;
    }
    return typeof msg.content === 'string' || Array.isArray(msg.content);
  });
}

function flattenMessageContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map(part => {
        if (part && typeof part === 'object' && 'type' in part) {
          const p = part as { type?: unknown; text?: unknown };
          if (p.type === 'text' && typeof p.text === 'string') return p.text;
        }
        return '[Attached reference image]';
      })
      .join('\n');
  }
  return '';
}

function flattenMultimodalMessages(messages: IncomingChatMessage[]): Array<{
  role: 'system' | 'user' | 'assistant';
  content: string;
}> {
  return messages.map(m => ({
    role: m.role,
    content: flattenMessageContent(m.content),
  }));
}

function hasImageContent(messages: IncomingChatMessage[]): boolean {
  return messages.some(
    m =>
      Array.isArray(m.content) &&
      m.content.some(
        part =>
          part &&
          typeof part === 'object' &&
          (part as { type?: unknown }).type === 'image_url'
      )
  );
}

function withGuardrailSystemMessage(
  messages: IncomingChatMessage[],
  isPlanMode: boolean
): IncomingChatMessage[] {
  const guardrail = isPlanMode ? PLAN_MODE_GUARDRAIL : RESPECTFUL_TONE_GUARDRAIL;
  const next = [...messages];
  const sysIdx = next.findIndex(m => m.role === 'system');
  if (sysIdx !== -1 && typeof next[sysIdx].content === 'string') {
    next[sysIdx] = {
      ...next[sysIdx],
      content: `${next[sysIdx].content}\n\n${guardrail}`,
    };
    return next;
  }
  return [{ role: 'system', content: guardrail }, ...next];
}

const FALLBACK_FAST_MODELS = [
  'meta/muse-ember-1.1:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'mistralai/devstral-small:free',
  'qwen/qwen3-coder:free',
  'google/gemma-4-26b-a4b-it:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  FALLBACK_AUTO_MODEL,
];

const FIRST_TOKEN_TIMEOUT_MS = 18000;
const MODELS_FETCH_TIMEOUT_MS = 4000;

function createLinkedTimeoutSignal(
  parentSignal: AbortSignal | undefined,
  timeoutMs: number
): { signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

  const onParentAbort = () => controller.abort();
  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort();
    } else {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      parentSignal?.removeEventListener('abort', onParentAbort);
    },
  };
}

function scoreFastModel(id: string): number {
  const lower = id.toLowerCase();
  let score = 0;
  if (lower.endsWith(':free')) score += 50;
  if (lower === 'meta/muse-ember-1.1:free') score += 150;
  if (lower === 'nvidia/nemotron-3.5-super-vl:free') score += 140;
  if (lower === 'mistralai/devstral-small:free') score += 70;
  if (lower === 'qwen/qwen3-coder:free') score += 65;
  if (lower === 'google/gemma-4-26b-a4b-it:free') score += 60;
  if (lower === 'meta-llama/llama-3.3-70b-instruct:free') score += 55;
  if (lower === 'google/gemma-3-27b-it:free') score += 50;
  if (/coder|devstral|qwen/.test(lower)) score += 45;
  if (/lightning|flash/.test(lower)) score += 35;
  if (/gemma|llama/.test(lower)) score += 30;
  if (/nemotron|ember/.test(lower)) score += 20;
  if (lower === 'openrouter/free') score -= 40;
  return score;
}

async function getPrioritizedFastModels(signal: AbortSignal): Promise<string[]> {
  const now = Date.now();
  if (cachedModelsList.length > 0 && now - cachedModelsAt < MODELS_CACHE_TTL_MS) {
    return cachedModelsList;
  }

  const timeoutHandle = createLinkedTimeoutSignal(signal, MODELS_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(KILO_MODELS_URL, {
      method: 'GET',
      signal: timeoutHandle.signal,
    });
    if (!res.ok) {
      return FALLBACK_FAST_MODELS;
    }

    const payload = (await res.json()) as { data?: KiloModelEntry[] };
    const entries = Array.isArray(payload?.data) ? payload.data : [];

    const ranked: Array<{ id: string; score: number }> = [];
    for (const entry of entries) {
      if (!entry || typeof entry.id !== 'string') continue;
      const id = entry.id.trim();
      if (!id || id === FALLBACK_AUTO_MODEL) continue;

      if (SLOW_REASONING_OR_UNSUITABLE_REGEX.test(id)) continue;

      const outputMods = entry.architecture?.output_modalities;
      if (Array.isArray(outputMods) && (!outputMods.includes('text') || outputMods.includes('audio'))) {
        continue;
      }

      const isExplicitFree = id.endsWith(':free');
      const promptPrice = entry.pricing?.prompt;
      const isZeroPrompt =
        entry.pricing !== null &&
        typeof entry.pricing === 'object' &&
        promptPrice !== undefined &&
        promptPrice !== '' &&
        Number(promptPrice) === 0;

      if (isExplicitFree || isZeroPrompt) {
        ranked.push({ id, score: scoreFastModel(id) });
      }
    }

    ranked.sort((a, b) => b.score - a.score);
    // Prioritize meta/muse-ember-1.1:free and nvidia/nemotron-3.5-super-vl:free FIRST
    const selected: string[] = [
      'meta/muse-ember-1.1:free',
      'nvidia/nemotron-3.5-super-vl:free',
    ];
    for (const item of ranked) {
      if (!selected.includes(item.id)) {
        selected.push(item.id);
      }
      if (selected.length >= 6) break;
    }
    for (const fallbackId of FALLBACK_FAST_MODELS) {
      if (!selected.includes(fallbackId)) {
        selected.push(fallbackId);
      }
      if (selected.length >= 7) break;
    }
    // Only fall back to kilo-auto/free if fast models fail
    if (!selected.includes(FALLBACK_AUTO_MODEL)) {
      selected.push(FALLBACK_AUTO_MODEL);
    }

    cachedModelsList = selected;
    cachedModelsAt = now;
    return selected;
  } catch {
    return FALLBACK_FAST_MODELS;
  } finally {
    timeoutHandle.cleanup();
  }
}

interface ParsedSseFrameResult {
  content: string;
  done: boolean;
  errorMessage?: string;
}

function parseKiloChunkPayload(rawPayload: string): ParsedSseFrameResult {
  const payload = rawPayload.trim();
  if (!payload) return { content: '', done: false };
  if (payload === '[DONE]') return { content: '', done: true };

  try {
    const parsed = JSON.parse(payload) as {
      error?: unknown;
      choices?: Array<{
        delta?: { content?: unknown; text?: unknown };
        message?: { content?: unknown };
        text?: unknown;
      }>;
      content?: unknown;
      text?: unknown;
      response?: unknown;
      output?: unknown;
    };

    if (parsed && typeof parsed === 'object' && parsed.error) {
      const errObj = parsed.error as { message?: unknown } | string;
      const errMsg =
        typeof errObj === 'string'
          ? errObj
          : errObj && typeof errObj === 'object' && typeof errObj.message === 'string'
            ? errObj.message
            : 'AI gateway returned a stream error.';
      return { content: '', done: false, errorMessage: errMsg };
    }

    const c0 = parsed?.choices?.[0];
    const pieces = [
      c0?.delta?.content,
      c0?.delta?.text,
      c0?.message?.content,
      c0?.text,
      parsed?.content,
      parsed?.text,
      parsed?.response,
      parsed?.output,
    ];
    for (const piece of pieces) {
      if (typeof piece === 'string' && piece.length > 0) {
        return { content: piece, done: false };
      }
    }
  } catch {
    // ignore partial or keepalive JSON
  }
  return { content: '', done: false };
}

function extractJsonAssistantContent(rawText: string): { content: string; errorMessage?: string } {
  const trimmed = rawText.trim();
  if (!trimmed) return { content: '' };

  if (trimmed.startsWith('data:')) {
    let combined = '';
    for (const line of trimmed.split('\n')) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const parsed = parseKiloChunkPayload(t.slice(5));
      if (parsed.errorMessage && !combined) {
        return { content: '', errorMessage: parsed.errorMessage };
      }
      if (parsed.content) combined += parsed.content;
    }
    return { content: combined };
  }

  const parsed = parseKiloChunkPayload(trimmed);
  return {
    content: parsed.content.trim(),
    errorMessage: parsed.errorMessage,
  };
}

function formatOpenAiSseChunk(content: string): Uint8Array {
  return new TextEncoder().encode(
    `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`
  );
}

async function openVerifiedSseStream(
  upstreamRes: Response,
  parentSignal: AbortSignal
): Promise<
  | { ok: true; stream: ReadableStream<Uint8Array> }
  | { ok: false; status: number; errorMessage: string }
> {
  if (!upstreamRes.body) {
    return { ok: false, status: 502, errorMessage: 'Upstream returned no stream body.' };
  }

  const reader = upstreamRes.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let rawAll = '';
  const queuedTokens: string[] = [];
  let seenErrorMessage = '';
  let upstreamDone = false;

  const firstTokenTimeout = createLinkedTimeoutSignal(parentSignal, FIRST_TOKEN_TIMEOUT_MS);

  const raceReadWithFirstTokenTimeout = () =>
    new Promise<ReadableStreamReadResult<Uint8Array>>((resolve, reject) => {
      if (firstTokenTimeout.signal.aborted) {
        reject(new Error('first-token-timeout'));
        return;
      }
      const onAbort = () => reject(new Error('first-token-timeout'));
      firstTokenTimeout.signal.addEventListener('abort', onAbort, { once: true });
      reader.read().then(
        result => {
          firstTokenTimeout.signal.removeEventListener('abort', onAbort);
          resolve(result);
        },
        err => {
          firstTokenTimeout.signal.removeEventListener('abort', onAbort);
          reject(err);
        }
      );
    });

  const consumeLines = (lines: string[]) => {
    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith(':')) continue;
      if (trimmed.startsWith('data:')) {
        const parsed = parseKiloChunkPayload(trimmed.slice(5));
        if (parsed.errorMessage) seenErrorMessage = parsed.errorMessage;
        if (parsed.content) queuedTokens.push(parsed.content);
        if (parsed.done) upstreamDone = true;
      } else if (trimmed.startsWith('{')) {
        const parsed = parseKiloChunkPayload(trimmed);
        if (parsed.errorMessage) seenErrorMessage = parsed.errorMessage;
        if (parsed.content) queuedTokens.push(parsed.content);
      }
    }
  };

  try {
    while (queuedTokens.length === 0 && !upstreamDone) {
      const { done, value } = await raceReadWithFirstTokenTimeout();
      if (done) {
        buffer += decoder.decode();
        if (buffer.trim()) {
          consumeLines(buffer.split('\n'));
          buffer = '';
        }
        if (queuedTokens.length === 0 && rawAll.trim()) {
          const fallback = extractJsonAssistantContent(rawAll);
          if (fallback.errorMessage) seenErrorMessage = fallback.errorMessage;
          if (fallback.content) queuedTokens.push(fallback.content);
        }
        upstreamDone = true;
        break;
      }

      const decoded = decoder.decode(value, { stream: true });
      rawAll += decoded;
      buffer += decoded;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      consumeLines(lines);

      if (seenErrorMessage && queuedTokens.length === 0) {
        await reader.cancel().catch(() => {});
        return {
          ok: false,
          status: 502,
          errorMessage: sanitizeUpstreamError(502, seenErrorMessage),
        };
      }
    }
  } catch (err) {
    await reader.cancel().catch(() => {});
    if (parentSignal.aborted) {
      throw err;
    }
    if (seenErrorMessage) {
      return { ok: false, status: 502, errorMessage: sanitizeUpstreamError(502, seenErrorMessage) };
    }
    return {
      ok: false,
      status: firstTokenTimeout.didTimeout() ? 504 : 502,
      errorMessage: 'The AI model stalled before returning code. Retrying another fast model.',
    };
  } finally {
    firstTokenTimeout.cleanup();
  }

  if (queuedTokens.length === 0) {
    await reader.cancel().catch(() => {});
    return {
      ok: false,
      status: 502,
      errorMessage: seenErrorMessage
        ? sanitizeUpstreamError(502, seenErrorMessage)
        : 'The AI model returned an empty response. Please try again.',
    };
  }

  const encoder = new TextEncoder();
  let keepaliveInterval: any = null;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      keepaliveInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': keepalive\n\n'));
        } catch {
          // stream closed
        }
      }, 4000);

      try {
        for (const token of queuedTokens) {
          controller.enqueue(formatOpenAiSseChunk(token));
        }
        if (upstreamDone) {
          if (keepaliveInterval) clearInterval(keepaliveInterval);
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
          return;
        }

        while (true) {
          if (parentSignal.aborted) {
            if (keepaliveInterval) clearInterval(keepaliveInterval);
            await reader.cancel().catch(() => {});
            controller.close();
            return;
          }
          const { done, value } = await reader.read();
          if (done) {
            if (keepaliveInterval) clearInterval(keepaliveInterval);
            buffer += decoder.decode();
            if (buffer.trim()) {
              for (const line of buffer.split('\n')) {
                const t = line.trim();
                if (!t || t.startsWith(':')) continue;
                const parsed = t.startsWith('data:')
                  ? parseKiloChunkPayload(t.slice(5))
                  : t.startsWith('{')
                    ? parseKiloChunkPayload(t)
                    : { content: '', done: false };
                if (parsed.content) {
                  controller.enqueue(formatOpenAiSseChunk(parsed.content));
                }
              }
            }
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            controller.close();
            return;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            const t = line.trim();
            if (!t || t.startsWith(':')) continue;
            if (t.startsWith('data:')) {
              const parsed = parseKiloChunkPayload(t.slice(5));
              if (parsed.content) {
                controller.enqueue(formatOpenAiSseChunk(parsed.content));
              }
              if (parsed.done) {
                if (keepaliveInterval) clearInterval(keepaliveInterval);
                controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                controller.close();
                await reader.cancel().catch(() => {});
                return;
              }
            } else if (t.startsWith('{')) {
              const parsed = parseKiloChunkPayload(t);
              if (parsed.content) {
                controller.enqueue(formatOpenAiSseChunk(parsed.content));
              }
            }
          }
        }
      } catch {
        if (keepaliveInterval) clearInterval(keepaliveInterval);
        await reader.cancel().catch(() => {});
        try {
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch {
          // already closed
        }
      }
    },
    cancel() {
      if (keepaliveInterval) clearInterval(keepaliveInterval);
      reader.cancel().catch(() => {});
    },
  });

  return { ok: true, stream };
}

async function handleApiRequest(request: Request): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method === 'GET') {
    return jsonResponse(200, { ok: true, provider: 'kilo', streaming: true });
  }

  if (method !== 'POST') {
    return jsonResponse(
      405,
      { error: 'Method not allowed' },
      { Allow: 'GET, POST, OPTIONS' }
    );
  }

  let body: ChatRequestBody;
  try {
    const contentLengthHeader = request.headers.get('content-length');
    if (contentLengthHeader) {
      const len = Number.parseInt(contentLengthHeader, 10);
      if (Number.isFinite(len) && len > MAX_BODY_BYTES) {
        return jsonResponse(400, { error: 'Request payload too large' });
      }
    }
    const rawText = (await request.text()).trim();
    if (rawText.length > MAX_BODY_BYTES) {
      return jsonResponse(400, { error: 'Request payload too large' });
    }
    body = rawText ? (JSON.parse(rawText) as ChatRequestBody) : {};
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  if (!isValidMessagesArray(body.messages)) {
    return jsonResponse(400, {
      error: 'Request body must include a valid non-empty messages array.',
    });
  }

  const rawMessages = body.messages;
  const mode = typeof body.mode === 'string' ? body.mode.toLowerCase() : '';
  const purpose = typeof body.purpose === 'string' ? body.purpose.toLowerCase() : '';
  const isPlanMode = mode === 'plan' || purpose === 'plan' || purpose === 'brainstorm';
  const defaultMaxTokens = isPlanMode ? 650 : DEFAULT_BUILD_MAX_TOKENS;
  const rawMaxTokens =
    typeof body.max_tokens === 'number' && Number.isFinite(body.max_tokens)
      ? Math.floor(body.max_tokens)
      : defaultMaxTokens;
  const maxTokens = isPlanMode
    ? Math.min(650, Math.max(128, rawMaxTokens))
    : Math.max(128, Math.min(DEFAULT_BUILD_MAX_TOKENS, rawMaxTokens));
  const finalMessages = withGuardrailSystemMessage(rawMessages, isPlanMode);

  const incomingAuthHeader = (request.headers.get('authorization') || '').trim();
  const bearerMatch = incomingAuthHeader.match(/^Bearer\s+(.+)$/i);
  const candidateToken = bearerMatch ? bearerMatch[1].trim() : '';
  const hasUserKiloToken = Boolean(
    candidateToken &&
      candidateToken.toLowerCase() !== 'anonymous' &&
      candidateToken.toLowerCase() !== 'null' &&
      candidateToken.toLowerCase() !== 'undefined'
  );
  const upstreamBearerToken = hasUserKiloToken ? candidateToken : 'anonymous';
  const authModeHeader = hasUserKiloToken ? 'user' : 'anonymous';

  let lastErrorStatus = 502;
  let lastSafeErrorMessage = sanitizeUpstreamError(502);

  try {
    const candidateModels = await getPrioritizedFastModels(request.signal);
    const pipelineHeader = isPlanMode ? 'plan-fast' : 'single-pass-fast';

    for (const model of candidateModels) {
      if (request.signal.aborted) break;

      const sendUpstream = (msgPayload: unknown, includeReasoningNone: boolean) =>
        fetch(KILO_GATEWAY_URL, {
          method: 'POST',
          signal: request.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${upstreamBearerToken}`,
            'HTTP-Referer': 'https://workers.dev',
            'X-Title': 'Endlock AI',
          },
          body: JSON.stringify({
            model,
            messages: msgPayload,
            max_tokens: maxTokens,
            stream: true,
            ...(includeReasoningNone ? { reasoning: { enabled: false, effort: 'none' } } : {}),
          }),
        });

      let upstreamRes = await sendUpstream(finalMessages, true);

      if (upstreamRes.status === 400 || upstreamRes.status === 422) {
        const errBody = await upstreamRes.text().catch(() => '');
        if (/reasoning is mandatory|requires a non-empty 'tools' array/i.test(errBody)) {
          lastErrorStatus = upstreamRes.status;
          lastSafeErrorMessage = sanitizeUpstreamError(upstreamRes.status, errBody);
          continue;
        }
        upstreamRes = await sendUpstream(
          hasImageContent(finalMessages) ? flattenMultimodalMessages(finalMessages) : finalMessages,
          false
        );
      }

      if (!upstreamRes.ok) {
        lastErrorStatus = upstreamRes.status || 502;
        const errBody = await upstreamRes.text().catch(() => '');
        lastSafeErrorMessage = sanitizeUpstreamError(lastErrorStatus, errBody);
        continue;
      }

      const contentType = (upstreamRes.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        lastErrorStatus = 502;
        lastSafeErrorMessage = 'AI service returned an unexpected response format. Please try again.';
        continue;
      }

      // Verify at least one real non-empty assistant content token before committing HTTP 200 SSE
      if (upstreamRes.body && !contentType.includes('application/json')) {
        const verified = await openVerifiedSseStream(upstreamRes, request.signal);
        if (!verified.ok) {
          lastErrorStatus = verified.status;
          lastSafeErrorMessage = verified.errorMessage;
          continue;
        }
        return new Response(verified.stream, {
          status: 200,
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'X-Kilo-Model': model,
            'X-Kilo-Auth-Mode': authModeHeader,
            'X-Endlock-Pipeline': pipelineHeader,
            ...SECURITY_HEADERS,
            ...CORS_HEADERS,
          },
        });
      }

      // Non-streaming JSON fallback if upstream returned application/json
      const rawJson = await upstreamRes.text();
      const extracted = extractJsonAssistantContent(rawJson);
      if (!extracted.content) {
        lastErrorStatus = 502;
        lastSafeErrorMessage = extracted.errorMessage
          ? sanitizeUpstreamError(502, extracted.errorMessage)
          : 'The AI model returned an empty response. Please try again.';
        continue;
      }
      const content = extracted.content;

      return jsonResponse(
        200,
        {
          id: `chatcmpl-${Date.now()}`,
          object: 'chat.completion',
          content,
          model,
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content,
              },
              finish_reason: 'stop',
            },
          ],
        },
        {
          'X-Kilo-Model': model,
          'X-Kilo-Auth-Mode': authModeHeader,
          'X-Endlock-Pipeline': pipelineHeader,
          'Cache-Control': 'no-cache, no-transform',
        }
      );
    }

    return jsonResponse(lastErrorStatus >= 400 && lastErrorStatus < 600 ? lastErrorStatus : 502, {
      error: lastSafeErrorMessage,
    });
  } catch {
    if (request.signal.aborted) {
      return new Response(null, {
        status: 499,
        headers: {
          ...SECURITY_HEADERS,
          ...CORS_HEADERS,
        },
      });
    }
    return jsonResponse(502, {
      error: 'Unable to reach the AI gateway right now. Please try again.',
    });
  }
}

function sanitizeDbIdentifier(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('..') || !DB_IDENTIFIER_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function getEdgeCache(): Cache | null {
  try {
    const cacheStorage = caches as unknown as { default?: Cache };
    return cacheStorage?.default ?? null;
  } catch {
    return null;
  }
}

function writeMemoryDbEntry(storageKey: string, serializedRecord: string): void {
  if (!memoryDbFallback.has(storageKey) && memoryDbFallback.size >= MAX_MEMORY_DB_ENTRIES) {
    const oldestKey = memoryDbFallback.keys().next().value;
    if (oldestKey !== undefined) {
      memoryDbFallback.delete(oldestKey);
    }
  }
  memoryDbFallback.set(storageKey, serializedRecord);
}

async function handleDbRequest(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method === 'GET') {
    const appId = sanitizeDbIdentifier(url.searchParams.get('appId'));
    const key = sanitizeDbIdentifier(url.searchParams.get('key'));
    if (!appId || !key) {
      return jsonResponse(
        400,
        { ok: false, error: 'Valid appId and key query parameters are required.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    const storageKey = `endlock_db:${appId}:${key}`;
    let rawRecord: string | null = null;

    try {
      if (env.ENDLOCK_KV) {
        rawRecord = await env.ENDLOCK_KV.get(storageKey, 'text');
      } else {
        const edgeCache = getEdgeCache();
        if (edgeCache) {
          const cacheUrl = new URL(`/__endlock_db/${encodeURIComponent(storageKey)}`, url.origin);
          const cached = await edgeCache.match(new Request(cacheUrl.toString(), { method: 'GET' }));
          if (cached) {
            rawRecord = await cached.text();
          }
        }
        if (rawRecord === null) {
          rawRecord = memoryDbFallback.get(storageKey) ?? null;
        }
      }
    } catch {
      rawRecord = memoryDbFallback.get(storageKey) ?? null;
    }

    if (!rawRecord) {
      return jsonResponse(
        200,
        { ok: true, appId, key, found: false, value: null },
        { 'Cache-Control': 'no-store' }
      );
    }

    try {
      const parsed = JSON.parse(rawRecord) as { value?: unknown; updatedAt?: unknown };
      if (parsed && typeof parsed === 'object' && 'value' in parsed) {
        return jsonResponse(
          200,
          {
            ok: true,
            appId,
            key,
            found: true,
            value: parsed.value ?? null,
            updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : null,
          },
          { 'Cache-Control': 'no-store' }
        );
      }
      return jsonResponse(
        200,
        { ok: true, appId, key, found: true, value: parsed },
        { 'Cache-Control': 'no-store' }
      );
    } catch {
      return jsonResponse(
        200,
        { ok: true, appId, key, found: false, value: null },
        { 'Cache-Control': 'no-store' }
      );
    }
  }

  if (method === 'POST') {
    let body: { appId?: unknown; key?: unknown; value?: unknown };
    try {
      const contentLengthHeader = request.headers.get('content-length');
      if (contentLengthHeader) {
        const len = Number.parseInt(contentLengthHeader, 10);
        if (Number.isFinite(len) && len > MAX_DB_VALUE_BYTES) {
          return jsonResponse(
            413,
            { ok: false, error: 'Database value exceeds maximum size limit.' },
            { 'Cache-Control': 'no-store' }
          );
        }
      }
      const rawText = (await request.text()).trim();
      if (rawText.length > MAX_DB_VALUE_BYTES) {
        return jsonResponse(
          413,
          { ok: false, error: 'Database value exceeds maximum size limit.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const parsed = rawText ? (JSON.parse(rawText) as unknown) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse(
          400,
          { ok: false, error: 'Invalid JSON request body.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      body = parsed as { appId?: unknown; key?: unknown; value?: unknown };
    } catch {
      return jsonResponse(
        400,
        { ok: false, error: 'Invalid JSON request body.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    const appId = sanitizeDbIdentifier(body.appId ?? url.searchParams.get('appId'));
    const key = sanitizeDbIdentifier(body.key ?? url.searchParams.get('key'));
    if (!appId || !key) {
      return jsonResponse(
        400,
        { ok: false, error: 'Valid appId and key fields are required.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    if (!('value' in body) || body.value === undefined) {
      return jsonResponse(
        400,
        { ok: false, error: 'Request body must include a JSON-serializable value field.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    let serializedRecord: string;
    try {
      serializedRecord = JSON.stringify({
        value: body.value,
        updatedAt: Date.now(),
      });
    } catch {
      return jsonResponse(
        400,
        { ok: false, error: 'Value must be JSON-serializable.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    if (serializedRecord.length > MAX_DB_VALUE_BYTES) {
      return jsonResponse(
        413,
        { ok: false, error: 'Database value exceeds maximum size limit.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    const storageKey = `endlock_db:${appId}:${key}`;
    writeMemoryDbEntry(storageKey, serializedRecord);

    try {
      if (env.ENDLOCK_KV) {
        await env.ENDLOCK_KV.put(storageKey, serializedRecord);
        return jsonResponse(
          200,
          { ok: true, appId, key, stored: true, backend: 'kv' },
          { 'Cache-Control': 'no-store' }
        );
      }

      const edgeCache = getEdgeCache();
      if (edgeCache) {
        const cacheUrl = new URL(`/__endlock_db/${encodeURIComponent(storageKey)}`, url.origin);
        await edgeCache.put(
          new Request(cacheUrl.toString(), { method: 'GET' }),
          new Response(serializedRecord, {
            status: 200,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'public, max-age=31536000',
            },
          })
        );
        return jsonResponse(
          200,
          { ok: true, appId, key, stored: true, backend: 'cache' },
          { 'Cache-Control': 'no-store' }
        );
      }

      return jsonResponse(
        200,
        { ok: true, appId, key, stored: true, backend: 'memory' },
        { 'Cache-Control': 'no-store' }
      );
    } catch {
      return jsonResponse(
        500,
        { ok: false, error: 'Failed to store database value. Please try again.' },
        { 'Cache-Control': 'no-store' }
      );
    }
  }

  return jsonResponse(
    405,
    { ok: false, error: 'Method not allowed' },
    { Allow: 'GET, POST, OPTIONS', 'Cache-Control': 'no-store' }
  );
}

function resolvePublicOrigin(request: Request, url: URL): string {
  const host = (request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host).trim();
  const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  const proto = isLocal
    ? url.protocol.replace(':', '') || 'http'
    : 'https';
  return `${proto}://${host}`;
}

function handleKiloClientMetadata(request: Request, url: URL): Response {
  const origin = resolvePublicOrigin(request, url);
  const clientId = `${origin}/api/kilo/client-metadata.json`;
  return jsonResponse(
    200,
    {
      client_id: clientId,
      client_name: 'Endlock AI Studio',
      client_uri: origin,
      redirect_uris: [`${origin}/auth-callback.html`],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: 'kilo-gateway:inference',
    },
    { 'Cache-Control': 'public, max-age=300' }
  );
}

async function fetchDiscoveredKiloOAuthMetadata(signal?: AbortSignal): Promise<{
  resource: string;
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  revocation_endpoint: string;
  scopes_supported: string[];
}> {
  let authServer = KILO_DEFAULT_AUTH_SERVER;
  let resource = 'https://app.kilo.ai';
  let scopesSupported = ['kilo-gateway:inference'];

  try {
    const res = await fetch(KILO_PROTECTED_RESOURCE_URL, { method: 'GET', signal });
    if (res.ok) {
      const data = (await res.json()) as {
        resource?: string;
        authorization_servers?: string[];
        scopes_supported?: string[];
      };
      if (typeof data.resource === 'string' && data.resource.startsWith('https://')) {
        resource = data.resource;
      }
      if (Array.isArray(data.authorization_servers) && data.authorization_servers[0]?.startsWith('https://')) {
        authServer = data.authorization_servers[0].replace(/\/+$/, '');
      }
      if (Array.isArray(data.scopes_supported) && data.scopes_supported.length > 0) {
        scopesSupported = data.scopes_supported.filter(s => typeof s === 'string');
      }
    }
  } catch {
    // fallback to default Kilo authorization server
  }

  try {
    const authRes = await fetch(`${authServer}/.well-known/oauth-authorization-server`, {
      method: 'GET',
      signal,
    });
    if (authRes.ok) {
      const meta = (await authRes.json()) as {
        issuer?: string;
        authorization_endpoint?: string;
        token_endpoint?: string;
        revocation_endpoint?: string;
      };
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
    // fallback to defaults below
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

async function handleKiloOAuthMetadata(request: Request): Promise<Response> {
  const meta = await fetchDiscoveredKiloOAuthMetadata(request.signal);
  return jsonResponse(200, meta, { 'Cache-Control': 'no-store' });
}

async function handleKiloTokenProxy(request: Request): Promise<Response> {
  if (request.method.toUpperCase() !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' }, { Allow: 'POST, OPTIONS' });
  }

  let body: Record<string, unknown>;
  try {
    const raw = (await request.text()).trim();
    body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  const grantType =
    typeof body.grant_type === 'string' ? body.grant_type.trim() : 'authorization_code';
  const clientId = typeof body.client_id === 'string' ? body.client_id.trim() : '';
  if (!clientId) {
    return jsonResponse(400, { error: 'Missing client_id.' });
  }

  const meta = await fetchDiscoveredKiloOAuthMetadata(request.signal);
  const allowedOrigin = new URL(meta.issuer).origin;
  const targetEndpoint =
    typeof body.token_endpoint === 'string' && body.token_endpoint.startsWith(`${allowedOrigin}/`)
      ? body.token_endpoint
      : meta.token_endpoint;

  const form = new URLSearchParams();
  form.set('grant_type', grantType);
  form.set('client_id', clientId);

  if (grantType === 'refresh_token') {
    const refreshToken = typeof body.refresh_token === 'string' ? body.refresh_token.trim() : '';
    if (!refreshToken) {
      return jsonResponse(400, { error: 'Missing refresh_token.' });
    }
    form.set('refresh_token', refreshToken);
  } else {
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const codeVerifier = typeof body.code_verifier === 'string' ? body.code_verifier.trim() : '';
    const redirectUri = typeof body.redirect_uri === 'string' ? body.redirect_uri.trim() : '';
    if (!code || !codeVerifier || !redirectUri) {
      return jsonResponse(400, { error: 'Missing code, code_verifier, or redirect_uri.' });
    }
    form.set('code', code);
    form.set('code_verifier', codeVerifier);
    form.set('redirect_uri', redirectUri);
  }

  try {
    const upstreamRes = await fetch(targetEndpoint, {
      method: 'POST',
      signal: request.signal,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: form.toString(),
    });
    const rawText = await upstreamRes.text();
    let parsed: unknown = {};
    try {
      parsed = rawText ? JSON.parse(rawText) : {};
    } catch {
      parsed = { error: 'invalid_response', error_description: rawText.slice(0, 200) };
    }
    return jsonResponse(upstreamRes.status, parsed, { 'Cache-Control': 'no-store' });
  } catch {
    return jsonResponse(502, { error: 'Failed to reach Kilo OAuth token endpoint.' });
  }
}

const ADMIN_PIN_HASH_KEY = 'endlock_admin_pin_hash_v1';
const PIN_RATE_LIMIT_MAX_ATTEMPTS = 5;
const PIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const pinFailureBuckets = new Map<string, { count: number; resetAt: number }>();
let memoryClaimedPinRecord: { salt: string; hash: string } | null = null;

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

function getClientRateLimitKey(request: Request): string {
  const cfIp = (request.headers.get('cf-connecting-ip') || '').trim();
  if (cfIp) return cfIp;
  const xff = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  return xff || 'unknown-client';
}

function checkPinRateLimit(clientKey: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = pinFailureBuckets.get(clientKey);
  if (!bucket) return { limited: false, retryAfterSec: 0 };
  if (now >= bucket.resetAt) {
    pinFailureBuckets.delete(clientKey);
    return { limited: false, retryAfterSec: 0 };
  }
  if (bucket.count >= PIN_RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { limited: false, retryAfterSec: 0 };
}

function recordPinFailure(clientKey: string): void {
  const now = Date.now();
  const existing = pinFailureBuckets.get(clientKey);
  if (!existing || now >= existing.resetAt) {
    pinFailureBuckets.set(clientKey, { count: 1, resetAt: now + PIN_RATE_LIMIT_WINDOW_MS });
    return;
  }
  existing.count += 1;
}

function clearPinFailures(clientKey: string): void {
  pinFailureBuckets.delete(clientKey);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(new Uint8Array(digest));
}

async function readClaimedPinRecord(
  env: Env
): Promise<{ salt: string; hash: string } | null> {
  if (!env.ENDLOCK_KV) return null;
  let rawText: string | null = null;
  try {
    rawText = await env.ENDLOCK_KV.get(ADMIN_PIN_HASH_KEY, 'text');
  } catch {
    return memoryClaimedPinRecord;
  }
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText) as { salt?: unknown; hash?: unknown };
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        const rec = { salt: parsed.salt, hash: parsed.hash };
        memoryClaimedPinRecord = rec;
        return rec;
      }
    } catch {
      // ignore parse errors
    }
  }
  return null;
}

async function writeClaimedPinRecord(
  env: Env,
  record: { salt: string; hash: string }
): Promise<boolean> {
  if (!env.ENDLOCK_KV) return false;
  try {
    await env.ENDLOCK_KV.put(ADMIN_PIN_HASH_KEY, JSON.stringify(record));
    memoryClaimedPinRecord = record;
    return true;
  } catch {
    return false;
  }
}

async function verifyOwnerPinServer(
  candidatePin: unknown,
  env: Env,
  clientKey: string
): Promise<{
  ok: boolean;
  setupRequired?: boolean;
  lockedNoSecret?: boolean;
  rateLimited?: boolean;
  retryAfterSec?: number;
}> {
  const rateCheck = checkPinRateLimit(clientKey);
  if (rateCheck.limited) {
    return { ok: false, rateLimited: true, retryAfterSec: rateCheck.retryAfterSec };
  }

  const configuredPin = (env.ADMIN_PIN || '').trim();
  if (!configuredPin && !env.ENDLOCK_KV) {
    return { ok: false, lockedNoSecret: true };
  }

  const claimedRecord = configuredPin ? null : await readClaimedPinRecord(env);

  if (!configuredPin && !claimedRecord) {
    return { ok: false, setupRequired: true };
  }

  if (typeof candidatePin !== 'string' || !candidatePin.trim()) {
    recordPinFailure(clientKey);
    return { ok: false };
  }

  const trimmed = candidatePin.trim();
  let matched = false;
  if (configuredPin) {
    matched = constantTimeEquals(trimmed, configuredPin);
  } else if (claimedRecord) {
    const candidateHash = await sha256Hex(`${claimedRecord.salt}:${trimmed}`);
    matched = constantTimeEquals(candidateHash, claimedRecord.hash);
  }

  if (!matched) {
    recordPinFailure(clientKey);
    return { ok: false };
  }

  clearPinFailures(clientKey);
  return { ok: true };
}

async function readFeedbackInbox(env: Env, origin: string): Promise<FeedbackInboxEntry[]> {
  let rawText: string | null = null;
  try {
    if (env.ENDLOCK_KV) {
      rawText = await env.ENDLOCK_KV.get(FEEDBACK_STORAGE_KEY, 'text');
    } else {
      const edgeCache = getEdgeCache();
      if (edgeCache) {
        const cacheUrl = new URL(`/__endlock_feedback/${FEEDBACK_STORAGE_KEY}`, origin);
        const cached = await edgeCache.match(new Request(cacheUrl.toString(), { method: 'GET' }));
        if (cached) rawText = await cached.text();
      }
    }
  } catch {
    // fallback to memory array below
  }

  if (rawText) {
    try {
      const parsed = JSON.parse(rawText) as unknown;
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter(
            (item): item is FeedbackInboxEntry =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as FeedbackInboxEntry).id === 'string' &&
              typeof (item as FeedbackInboxEntry).message === 'string'
          )
          .slice(0, MAX_FEEDBACK_ENTRIES);
        memoryFeedbackFallback = cleaned;
        return cleaned;
      }
    } catch {
      // ignore parse errors
    }
  }

  return memoryFeedbackFallback;
}

async function writeFeedbackInbox(
  env: Env,
  origin: string,
  items: FeedbackInboxEntry[]
): Promise<void> {
  const capped = items.slice(0, MAX_FEEDBACK_ENTRIES);
  memoryFeedbackFallback = capped;
  const serialized = JSON.stringify(capped);

  try {
    if (env.ENDLOCK_KV) {
      await env.ENDLOCK_KV.put(FEEDBACK_STORAGE_KEY, serialized);
      return;
    }
    const edgeCache = getEdgeCache();
    if (edgeCache) {
      const cacheUrl = new URL(`/__endlock_feedback/${FEEDBACK_STORAGE_KEY}`, origin);
      await edgeCache.put(
        new Request(cacheUrl.toString(), { method: 'GET' }),
        new Response(serialized, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=31536000',
          },
        })
      );
    }
  } catch {
    // memory fallback already updated
  }
}

async function handleFeedbackRequest(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();
  const headerPin = request.headers.get('x-admin-pin') || '';
  const clientKey = getClientRateLimitKey(request);

  if (method === 'GET') {
    const auth = await verifyOwnerPinServer(headerPin, env, clientKey);
    if (!auth.ok) {
      if (auth.rateLimited) {
        return jsonResponse(
          429,
          { ok: false, error: 'Too many failed PIN attempts. Please try again later.' },
          {
            'Cache-Control': 'no-store',
            'Retry-After': String(auth.retryAfterSec ?? 900),
          }
        );
      }
      if (auth.lockedNoSecret) {
        return jsonResponse(
          403,
          {
            ok: false,
            lockedNoSecret: true,
            error: 'Owner Inbox is locked. Configure ADMIN_PIN in Cloudflare Worker secrets to access.',
          },
          { 'Cache-Control': 'no-store' }
        );
      }
      return jsonResponse(
        401,
        {
          ok: false,
          ...(auth.setupRequired ? { setupRequired: true } : {}),
          error: auth.setupRequired
            ? 'Owner PIN is not set yet. Claim your Owner PIN once or configure ADMIN_PIN in Worker secrets.'
            : 'Invalid owner PIN.',
        },
        { 'Cache-Control': 'no-store' }
      );
    }
    const items = await readFeedbackInbox(env, url.origin);
    return jsonResponse(200, { ok: true, items }, { 'Cache-Control': 'no-store' });
  }

  if (method === 'DELETE') {
    const auth = await verifyOwnerPinServer(headerPin, env, clientKey);
    if (!auth.ok) {
      if (auth.rateLimited) {
        return jsonResponse(
          429,
          { ok: false, error: 'Too many failed PIN attempts. Please try again later.' },
          {
            'Cache-Control': 'no-store',
            'Retry-After': String(auth.retryAfterSec ?? 900),
          }
        );
      }
      if (auth.lockedNoSecret) {
        return jsonResponse(
          403,
          {
            ok: false,
            lockedNoSecret: true,
            error: 'Owner Inbox is locked. Configure ADMIN_PIN in Cloudflare Worker secrets to access.',
          },
          { 'Cache-Control': 'no-store' }
        );
      }
      return jsonResponse(
        401,
        {
          ok: false,
          ...(auth.setupRequired ? { setupRequired: true } : {}),
          error: auth.setupRequired ? 'Owner PIN is not set yet.' : 'Invalid owner PIN.',
        },
        { 'Cache-Control': 'no-store' }
      );
    }
    const targetId = (url.searchParams.get('id') || '').trim();
    const current = await readFeedbackInbox(env, url.origin);
    const next =
      targetId === 'resolved'
        ? current.filter(item => !item.resolved)
        : targetId
          ? current.filter(item => item.id !== targetId)
          : [];
    await writeFeedbackInbox(env, url.origin, next);
    return jsonResponse(200, { ok: true, items: next }, { 'Cache-Control': 'no-store' });
  }

  if (method === 'POST') {
    let body: Record<string, unknown>;
    try {
      const rawText = (await request.text()).trim();
      if (rawText.length > 16384) {
        return jsonResponse(413, { ok: false, error: 'Feedback payload too large.' });
      }
      body = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON request body.' });
    }

    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';
    if (action === 'setup-pin') {
      const configuredPin = (env.ADMIN_PIN || '').trim();
      if (configuredPin) {
        return jsonResponse(
          403,
          { ok: false, error: 'Owner PIN is already configured.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      if (!env.ENDLOCK_KV) {
        return jsonResponse(
          403,
          {
            ok: false,
            lockedNoSecret: true,
            error: 'Owner Inbox is locked. Configure ADMIN_PIN in Cloudflare Worker secrets to access.',
          },
          { 'Cache-Control': 'no-store' }
        );
      }
      const existingClaim = await readClaimedPinRecord(env);
      if (existingClaim) {
        return jsonResponse(
          403,
          { ok: false, error: 'Owner PIN is already claimed and locked.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const newPin = typeof body.pin === 'string' ? body.pin.trim() : '';
      if (newPin.length < 4 || newPin.length > 64) {
        return jsonResponse(
          400,
          { ok: false, error: 'Owner PIN must be between 4 and 64 characters.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const saltBytes = crypto.getRandomValues(new Uint8Array(16));
      const salt = toHex(saltBytes);
      const hash = await sha256Hex(`${salt}:${newPin}`);
      const stored = await writeClaimedPinRecord(env, { salt, hash });
      if (!stored) {
        return jsonResponse(
          500,
          { ok: false, error: 'Could not save Owner PIN globally. Configure ADMIN_PIN in Worker secrets.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const items = await readFeedbackInbox(env, url.origin);
      return jsonResponse(200, { ok: true, items }, { 'Cache-Control': 'no-store' });
    }

    if (action === 'resolve' || action === 'delete' || action === 'clear-resolved') {
      const suppliedPin = (typeof body.pin === 'string' ? body.pin : '') || headerPin;
      const auth = await verifyOwnerPinServer(suppliedPin, env, clientKey);
      if (!auth.ok) {
        if (auth.rateLimited) {
          return jsonResponse(
            429,
            { ok: false, error: 'Too many failed PIN attempts. Please try again later.' },
            {
              'Cache-Control': 'no-store',
              'Retry-After': String(auth.retryAfterSec ?? 900),
            }
          );
        }
        if (auth.lockedNoSecret) {
          return jsonResponse(
            403,
            {
              ok: false,
              lockedNoSecret: true,
              error: 'Owner Inbox is locked. Configure ADMIN_PIN in Cloudflare Worker secrets to access.',
            },
            { 'Cache-Control': 'no-store' }
          );
        }
        return jsonResponse(
          401,
          { ok: false, error: 'Invalid owner PIN.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const targetId = typeof body.id === 'string' ? body.id.trim() : '';
      const current = await readFeedbackInbox(env, url.origin);
      let next = current;
      if (action === 'clear-resolved') {
        next = current.filter(item => !item.resolved);
      } else if (action === 'delete' && targetId) {
        next = current.filter(item => item.id !== targetId);
      } else if (action === 'resolve' && targetId) {
        next = current.map(item =>
          item.id === targetId ? { ...item, resolved: !item.resolved } : item
        );
      }
      await writeFeedbackInbox(env, url.origin, next);
      return jsonResponse(200, { ok: true, items: next }, { 'Cache-Control': 'no-store' });
    }

    const rawType = typeof body.type === 'string' ? body.type.trim().toLowerCase() : 'bug';
    const type: FeedbackInboxEntry['type'] =
      rawType === 'feature' ? 'feature' : rawType === 'other' ? 'other' : 'bug';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
    if (message.length < 3) {
      return jsonResponse(
        400,
        { ok: false, error: 'Please enter at least a few characters.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    const email = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : undefined;
    const language =
      typeof body.language === 'string' ? body.language.trim().slice(0, 16) : undefined;
    const page = typeof body.page === 'string' ? body.page.trim().slice(0, 80) : undefined;

    const entry: FeedbackInboxEntry = {
      id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type,
      message,
      ...(email ? { email } : {}),
      ...(language ? { language } : {}),
      ...(page ? { page } : {}),
      createdAt: new Date().toISOString(),
      resolved: false,
    };

    const current = await readFeedbackInbox(env, url.origin);
    await writeFeedbackInbox(env, url.origin, [entry, ...current]);
    return jsonResponse(201, { ok: true, id: entry.id }, { 'Cache-Control': 'no-store' });
  }

  return jsonResponse(
    405,
    { ok: false, error: 'Method not allowed' },
    { Allow: 'GET, POST, DELETE, OPTIONS', 'Cache-Control': 'no-store' }
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method.toUpperCase() === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...SECURITY_HEADERS,
          ...CORS_HEADERS,
        },
      });
    }

    const url = new URL(request.url);
    if (url.pathname === '/api/db' || url.pathname === '/api/db/') {
      return handleDbRequest(request, env, url);
    }
    if (url.pathname === '/api/feedback' || url.pathname === '/api/feedback/') {
      return handleFeedbackRequest(request, env, url);
    }
    if (url.pathname === '/api/kilo/client-metadata.json') {
      return handleKiloClientMetadata(request, url);
    }
    if (url.pathname === '/api/kilo/oauth-metadata') {
      return handleKiloOAuthMetadata(request);
    }
    if (url.pathname === '/api/kilo/token') {
      return handleKiloTokenProxy(request);
    }
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request);
    }

    const assetRes = await env.ASSETS.fetch(request);
    return withSecurityHeaders(assetRes);
  },
};
