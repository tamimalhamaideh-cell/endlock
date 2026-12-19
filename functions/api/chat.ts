// ---------------------------------------------------------------------------
// Cloudflare Worker + Assets Handler for Kilo AI Gateway (/api/*)
// - Handles OPTIONS CORS preflight with 204
// - Dynamically selects fast, non-reasoning free/zero-cost models from Kilo /models
// - Falls back to "kilo-auto/free" with reasoning: { effort: "none" }
// - Streams live SSE (stream: true -> Content-Type: text/event-stream) to browser
// - Falls back to env.ASSETS.fetch(request) for all non-/api/ routes
// ---------------------------------------------------------------------------

const KILO_GATEWAY_URL = 'https://api.kilo.ai/api/gateway/chat/completions';
const FALLBACK_AUTO_MODEL = 'kilo-auto/free';
const DEFAULT_BUILD_MAX_TOKENS = 16000;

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

const ALLOWED_FRONTIER_MODELS = new Set([
  FALLBACK_AUTO_MODEL,
  'google/gemini-4-hydrogen',
  'deepseek/deepseek-v4.1-flash',
  'anthropic/claude-opus-5.5',
]);

interface ChatRequestBody {
  messages?: unknown;
  mode?: unknown;
  max_tokens?: unknown;
  stream?: unknown;
  purpose?: unknown;
  model?: unknown;
}

export interface KVNamespaceLike {
  get: (key: string, type?: 'text') => Promise<string | null>;
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
}

export interface D1PreparedStatementLike {
  bind: (...values: unknown[]) => D1PreparedStatementLike;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  all: <T = Record<string, unknown>>() => Promise<{ results?: T[] }>;
  run: () => Promise<unknown>;
}

export interface D1DatabaseLike {
  prepare: (query: string) => D1PreparedStatementLike;
}

export interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  ENDLOCK_KV?: KVNamespaceLike;
  DB?: D1DatabaseLike;
  ADMIN_PIN?: string;
  PAYMENT_WEBHOOK_SECRET?: string;
  NEON_SQL_URL?: string;
  SUPABASE_SQL_URL?: string;
  RESEND_API_KEY?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  DISCORD_WEBHOOK_URL?: string;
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
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
};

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
  FALLBACK_AUTO_MODEL,
];

const FIRST_TOKEN_TIMEOUT_MS = 18000;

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

async function getPrioritizedFastModels(): Promise<string[]> {
  return FALLBACK_FAST_MODELS;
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
    ? Math.min(650, Math.max(1, rawMaxTokens))
    : Math.max(1, Math.min(DEFAULT_BUILD_MAX_TOKENS, rawMaxTokens));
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

  const rawRequestedModel = typeof body.model === 'string' ? body.model.trim() : '';
  if (rawRequestedModel && !ALLOWED_FRONTIER_MODELS.has(rawRequestedModel)) {
    return jsonResponse(400, { error: 'Unsupported model selection requested.' });
  }
  const isExplicitFrontierModel = Boolean(
    rawRequestedModel && rawRequestedModel !== FALLBACK_AUTO_MODEL
  );
  if (isExplicitFrontierModel && !hasUserKiloToken) {
    return jsonResponse(401, {
      error: 'Connect your Kilo account or personal Kilo API key to use frontier models.',
    });
  }

  let lastErrorStatus = 502;
  let lastSafeErrorMessage = sanitizeUpstreamError(502);

  try {
    const candidateModels = isExplicitFrontierModel
      ? [rawRequestedModel]
      : await getPrioritizedFastModels();
    const pipelineHeader = isPlanMode
      ? 'plan-fast'
      : isExplicitFrontierModel
        ? 'frontier-user'
        : 'single-pass-fast';

    for (const model of candidateModels) {
      if (request.signal.aborted) break;

      const sendUpstream = (msgPayload: unknown, includeReasoningNone: boolean) =>
        fetch(KILO_GATEWAY_URL, {
          method: 'POST',
          signal: request.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${upstreamBearerToken}`,
            'HTTP-Referer': 'https://kilo.ai',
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

      let upstreamRes = await sendUpstream(finalMessages, !isExplicitFrontierModel);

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
        if (hasUserKiloToken && (lastErrorStatus === 401 || lastErrorStatus === 403)) {
          break;
        }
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

// ---------------------------------------------------------------------------
// Hosted Multiplayer Rooms & Global Top-10 Leaderboard (/api/multiplayer)
// Storage priority: ENDLOCK_KV -> D1 (env.DB) -> capped in-memory Map
// ---------------------------------------------------------------------------
const MP_MAX_BODY_BYTES = 32768;
const MP_MAX_STATE_BYTES = 8192;
const MP_PLAYER_IDLE_MS = 30000;
const MP_MAX_PLAYERS_PER_ROOM = 32;
const MP_MAX_MEMORY_ROOMS = 200;
const MP_MAX_MEMORY_LEADERBOARDS = 200;
const MP_MAX_RATE_BUCKETS = 2000;
const MP_RATE_LIMIT_MAX = 180;
const MP_RATE_LIMIT_WINDOW_MS = 60000;
const MP_ROOM_REGEX = /^[A-Z0-9_-]{2,24}$/;
const MP_ID_REGEX = /^[a-zA-Z0-9._:-]{1,64}$/;
const MP_FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

interface MultiplayerPlayerRecord {
  id: string;
  name: string;
  state: unknown;
  lastSeen: number;
}

interface MultiplayerScoreRecord {
  playerId: string;
  name: string;
  score: number;
  updatedAt: number;
}

const MP_MAX_SPEED_UNITS_PER_SEC = 55;
const MP_MIN_FIRE_INTERVAL_MS = 60;
const MP_MAX_SCORE_JUMP = 50000;
const MP_MAX_SCORE_RATE_PER_SEC = 2500;
const MP_MAX_HP_VALUE = 10000;
const MP_MAX_HP_REGEN_PER_SEC = 250;
const MP_MAX_ANTICHEAT_BUCKETS = 4000;

interface MultiplayerAntiCheatState {
  lastX?: number;
  lastY?: number;
  lastZ?: number;
  lastPosAt?: number;
  lastFireAt?: number;
  lastFireCount?: number;
  lastHp?: number;
  lastHpAt?: number;
  lastScore?: number;
  lastScoreAt?: number;
  flags: number;
}

const memoryMpRooms = new Map<string, MultiplayerPlayerRecord[]>();
const memoryMpLeaderboards = new Map<string, MultiplayerScoreRecord[]>();
const mpRateBuckets = new Map<string, { count: number; resetAt: number }>();
const mpAntiCheatMap = new Map<string, MultiplayerAntiCheatState>();
const d1TableReady = new WeakSet<object>();

function getMpAntiCheat(key: string): MultiplayerAntiCheatState {
  let rec = mpAntiCheatMap.get(key);
  if (!rec) {
    rec = { flags: 0 };
    setCappedMap(mpAntiCheatMap, key, rec, MP_MAX_ANTICHEAT_BUCKETS);
  }
  return rec;
}

function validateMpSyncAntiCheat(
  key: string,
  state: unknown,
  now: number
): { ok: boolean; code?: string; reason?: string; sanitizedState: unknown; flags: number } {
  const rec = getMpAntiCheat(key);
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return { ok: true, sanitizedState: state, flags: rec.flags };
  }
  const s: Record<string, unknown> = { ...(state as Record<string, unknown>) };

  // 1) Speed-hack check
  const hasPos = typeof s.x === 'number' && typeof s.z === 'number' && Number.isFinite(s.x) && Number.isFinite(s.z);
  const py = typeof s.y === 'number' && Number.isFinite(s.y) ? s.y : 0;
  if (hasPos) {
    const px = s.x as number;
    const pz = s.z as number;
    if (
      rec.lastPosAt !== undefined &&
      rec.lastX !== undefined &&
      rec.lastZ !== undefined &&
      s.teleportAllowed !== true
    ) {
      const dtSec = Math.max(0.1, (now - rec.lastPosAt) / 1000);
      if (dtSec <= 5) {
        const dx = px - rec.lastX;
        const dy = py - (rec.lastY ?? 0);
        const dz = pz - rec.lastZ;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const maxDist = MP_MAX_SPEED_UNITS_PER_SEC * dtSec + 4;
        if (dist > maxDist) {
          rec.flags += 1;
          return {
            ok: false,
            code: 'ANTI_CHEAT_SPEED_HACK',
            reason: `Movement delta (${dist.toFixed(1)}u) exceeded authoritative max (${maxDist.toFixed(1)}u).`,
            sanitizedState: s,
            flags: rec.flags,
          };
        }
      }
    }
    rec.lastX = px;
    rec.lastY = py;
    rec.lastZ = pz;
    rec.lastPosAt = now;
  }

  // 2) Fire-rate cooldown check
  if (typeof s.fireCount === 'number' && Number.isFinite(s.fireCount)) {
    const fc = Math.max(0, Math.floor(s.fireCount));
    if (rec.lastFireCount !== undefined && rec.lastFireAt !== undefined && fc > rec.lastFireCount) {
      const shots = fc - rec.lastFireCount;
      const elapsedMs = Math.max(1, now - rec.lastFireAt);
      const minRequiredMs = shots * MP_MIN_FIRE_INTERVAL_MS;
      if (elapsedMs + 80 < minRequiredMs) {
        rec.flags += 1;
        return {
          ok: false,
          code: 'ANTI_CHEAT_FIRE_RATE',
          reason: `Fire rate (${shots} shots in ${elapsedMs}ms) violated weapon cooldown.`,
          sanitizedState: s,
          flags: rec.flags,
        };
      }
    }
    rec.lastFireCount = fc;
    rec.lastFireAt = now;
    s.fireCount = fc;
  }

  // 3) Server-authoritative HP clamping & regeneration check
  if (typeof s.hp === 'number' && Number.isFinite(s.hp)) {
    const maxHp =
      typeof s.maxHp === 'number' && Number.isFinite(s.maxHp)
        ? Math.max(1, Math.min(MP_MAX_HP_VALUE, s.maxHp))
        : 100;
    let nextHp = Math.max(0, Math.min(maxHp, s.hp));
    if (rec.lastHp !== undefined && rec.lastHpAt !== undefined && nextHp > rec.lastHp) {
      const dtSec = Math.max(0.25, (now - rec.lastHpAt) / 1000);
      const maxAllowed = rec.lastHp + MP_MAX_HP_REGEN_PER_SEC * dtSec;
      if (dtSec <= 10 && nextHp > maxAllowed && s.respawned !== true) {
        nextHp = Math.min(maxHp, maxAllowed);
        rec.flags += 1;
      }
    }
    s.hp = Math.round(nextHp * 100) / 100;
    s.maxHp = maxHp;
    rec.lastHp = s.hp as number;
    rec.lastHpAt = now;
  }

  return { ok: true, sanitizedState: s, flags: rec.flags };
}

function validateMpScoreAntiCheat(
  key: string,
  score: number,
  now: number
): { ok: boolean; code?: string; reason?: string; flags: number } {
  const rec = getMpAntiCheat(key);
  if (rec.lastScore !== undefined && rec.lastScoreAt !== undefined && score > rec.lastScore) {
    const dtSec = Math.max(1, (now - rec.lastScoreAt) / 1000);
    const delta = score - rec.lastScore;
    const allowed = Math.max(MP_MAX_SCORE_JUMP, MP_MAX_SCORE_RATE_PER_SEC * dtSec);
    if (delta > allowed) {
      rec.flags += 1;
      return {
        ok: false,
        code: 'ANTI_CHEAT_SCORE_JUMP',
        reason: `Score jump (+${Math.round(delta)}) exceeded server-authoritative cap (+${Math.round(allowed)}).`,
        flags: rec.flags,
      };
    }
  }
  rec.lastScore = score;
  rec.lastScoreAt = now;
  return { ok: true, flags: rec.flags };
}

function checkMpRateLimit(clientKey: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  let bucket = mpRateBuckets.get(clientKey);
  if (!bucket || now >= bucket.resetAt) {
    if (!bucket && mpRateBuckets.size >= MP_MAX_RATE_BUCKETS) {
      const oldestKey = mpRateBuckets.keys().next().value;
      if (oldestKey !== undefined) mpRateBuckets.delete(oldestKey);
    }
    bucket = { count: 1, resetAt: now + MP_RATE_LIMIT_WINDOW_MS };
    mpRateBuckets.set(clientKey, bucket);
    return { limited: false, retryAfterSec: 0 };
  }
  if (bucket.count >= MP_RATE_LIMIT_MAX) {
    return { limited: true, retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  bucket.count += 1;
  return { limited: false, retryAfterSec: 0 };
}

function sanitizeMpName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 32);
  return cleaned || 'Player';
}

function sanitizeMpStateValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return null;
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') return value.slice(0, 1024);
  if (Array.isArray(value)) {
    return value.slice(0, 64).map(item => sanitizeMpStateValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>);
    let count = 0;
    for (const [k, v] of entries) {
      if (count >= 64) break;
      if (MP_FORBIDDEN_KEYS.has(k) || k.length > 64) continue;
      out[k] = sanitizeMpStateValue(v, depth + 1);
      count += 1;
    }
    return out;
  }
  return null;
}

async function ensureMpD1Table(db: D1DatabaseLike): Promise<void> {
  if (d1TableReady.has(db)) return;
  await db
    .prepare(
      'CREATE TABLE IF NOT EXISTS endlock_multiplayer_store (k TEXT PRIMARY KEY, v TEXT NOT NULL, updated_at INTEGER NOT NULL)'
    )
    .run();
  d1TableReady.add(db);
}

async function mpStoreGet(env: Env, key: string): Promise<string | null> {
  if (env.ENDLOCK_KV) {
    try {
      return await env.ENDLOCK_KV.get(key, 'text');
    } catch {
      return null;
    }
  }
  if (env.DB) {
    try {
      await ensureMpD1Table(env.DB);
      const row = await env.DB.prepare('SELECT v FROM endlock_multiplayer_store WHERE k = ?1')
        .bind(key)
        .first<{ v?: string }>();
      return typeof row?.v === 'string' ? row.v : null;
    } catch {
      return null;
    }
  }
  return null;
}

async function mpStorePut(env: Env, key: string, value: string, ttlSec?: number): Promise<boolean> {
  if (env.ENDLOCK_KV) {
    try {
      await env.ENDLOCK_KV.put(key, value, ttlSec ? { expirationTtl: ttlSec } : undefined);
      return true;
    } catch {
      return false;
    }
  }
  if (env.DB) {
    try {
      await ensureMpD1Table(env.DB);
      await env.DB.prepare(
        'INSERT INTO endlock_multiplayer_store (k, v, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at'
      )
        .bind(key, value, Date.now())
        .run();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function setCappedMap<T>(map: Map<string, T>, key: string, value: T, maxSize: number): void {
  if (map.has(key)) map.delete(key);
  while (map.size >= maxSize) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
  map.set(key, value);
}

async function readMpRoom(env: Env, roomCode: string): Promise<MultiplayerPlayerRecord[]> {
  const storageKey = `mp:room:${roomCode}`;
  if (env.ENDLOCK_KV || env.DB) {
    const raw = await mpStoreGet(env, storageKey);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MultiplayerPlayerRecord[]) : [];
    } catch {
      return [];
    }
  }
  return memoryMpRooms.get(roomCode) ?? [];
}

async function writeMpRoom(env: Env, roomCode: string, players: MultiplayerPlayerRecord[]): Promise<void> {
  const storageKey = `mp:room:${roomCode}`;
  if (env.ENDLOCK_KV || env.DB) {
    const saved = await mpStorePut(env, storageKey, JSON.stringify(players), 3600);
    if (saved) return;
  }
  setCappedMap(memoryMpRooms, roomCode, players, MP_MAX_MEMORY_ROOMS);
}

async function readMpLeaderboard(env: Env, gameId: string): Promise<MultiplayerScoreRecord[]> {
  const storageKey = `mp:lb:${gameId}`;
  if (env.ENDLOCK_KV || env.DB) {
    const raw = await mpStoreGet(env, storageKey);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MultiplayerScoreRecord[]) : [];
    } catch {
      return [];
    }
  }
  return memoryMpLeaderboards.get(gameId) ?? [];
}

async function writeMpLeaderboard(env: Env, gameId: string, scores: MultiplayerScoreRecord[]): Promise<void> {
  const storageKey = `mp:lb:${gameId}`;
  if (env.ENDLOCK_KV || env.DB) {
    const saved = await mpStorePut(env, storageKey, JSON.stringify(scores.slice(0, 10)));
    if (saved) return;
  }
  setCappedMap(memoryMpLeaderboards, gameId, scores.slice(0, 10), MP_MAX_MEMORY_LEADERBOARDS);
}

export async function handleMultiplayerRequest(
  request: Request,
  env: Env,
  url: URL
): Promise<Response> {
  const noStore = { 'Cache-Control': 'no-store' };
  const clientKey = getClientRateLimitKey(request);
  const rate = checkMpRateLimit(clientKey);
  if (rate.limited) {
    return jsonResponse(
      429,
      { ok: false, error: 'Too many multiplayer requests. Please slow down.' },
      { ...noStore, 'Retry-After': String(rate.retryAfterSec) }
    );
  }

  const method = request.method.toUpperCase();
  if (method === 'GET') {
    const reqType = (url.searchParams.get('type') || '').trim().toLowerCase();
    const rawGameId = (url.searchParams.get('gameId') || '').trim();
    const rawRoom = (url.searchParams.get('roomCode') || '').trim().toUpperCase();

    if (reqType === 'leaderboard' || (rawGameId && !rawRoom)) {
      if (!MP_ID_REGEX.test(rawGameId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid gameId.' }, noStore);
      }
      const rawLimit = Number(url.searchParams.get('limit') || 10);
      const limit = Math.max(1, Math.min(10, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 10));
      const scores = await readMpLeaderboard(env, rawGameId);
      return jsonResponse(200, { ok: true, gameId: rawGameId, scores: scores.slice(0, limit) }, noStore);
    }

    if (rawRoom) {
      if (!MP_ROOM_REGEX.test(rawRoom)) {
        return jsonResponse(400, { ok: false, error: 'Invalid roomCode.' }, noStore);
      }
      const now = Date.now();
      const players = (await readMpRoom(env, rawRoom)).filter(
        p => p && typeof p.lastSeen === 'number' && now - p.lastSeen <= MP_PLAYER_IDLE_MS
      );
      return jsonResponse(200, { ok: true, roomCode: rawRoom, players, serverTime: now }, noStore);
    }

    return jsonResponse(400, { ok: false, error: 'Provide roomCode or gameId.' }, noStore);
  }

  if (method === 'POST') {
    let body: Record<string, unknown>;
    try {
      const rawText = await request.text();
      if (new TextEncoder().encode(rawText).byteLength > MP_MAX_BODY_BYTES) {
        return jsonResponse(413, { ok: false, error: 'Payload too large.' }, noStore);
      }
      const parsed = rawText.trim() ? JSON.parse(rawText) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' }, noStore);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' }, noStore);
    }

    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';
    const now = Date.now();

    if (action === 'submit' || action === 'score') {
      const gameId = typeof body.gameId === 'string' ? body.gameId.trim() : '';
      if (!MP_ID_REGEX.test(gameId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid gameId.' }, noStore);
      }
      const rawPid = typeof body.playerId === 'string' ? body.playerId.trim() : '';
      const playerId = rawPid ? rawPid : `p_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      if (!MP_ID_REGEX.test(playerId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid playerId.' }, noStore);
      }
      if (typeof body.score !== 'number' || !Number.isFinite(body.score)) {
        return jsonResponse(400, { ok: false, error: 'Score must be a finite number.' }, noStore);
      }
      const score = Math.max(-1e9, Math.min(1e9, body.score));
      const acScore = validateMpScoreAntiCheat(`score:${gameId}:${playerId}`, score, now);
      if (!acScore.ok) {
        return jsonResponse(
          422,
          {
            ok: false,
            code: acScore.code,
            error: acScore.reason,
            antiCheat: { status: 'rejected', edge: 'ME-RIYADH-EDGE', flagged: acScore.flags },
          },
          noStore
        );
      }
      const name = sanitizeMpName(body.name);
      const current = await readMpLeaderboard(env, gameId);
      const next: MultiplayerScoreRecord[] = [];
      let updatedExisting = false;
      for (const item of current) {
        if (item.playerId === playerId) {
          updatedExisting = true;
          next.push(score >= item.score ? { playerId, name, score, updatedAt: now } : item);
        } else {
          next.push(item);
        }
      }
      if (!updatedExisting) {
        next.push({ playerId, name, score, updatedAt: now });
      }
      next.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.updatedAt - b.updatedAt));
      const topTen = next.slice(0, 10);
      await writeMpLeaderboard(env, gameId, topTen);
      return jsonResponse(
        200,
        {
          ok: true,
          gameId,
          scores: topTen,
          antiCheat: { status: 'ok', edge: 'ME-RIYADH-EDGE', flagged: acScore.flags },
        },
        noStore
      );
    }

    if (action === 'join' || action === 'sync') {
      const roomCode = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
      const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
      if (!MP_ROOM_REGEX.test(roomCode)) {
        return jsonResponse(400, { ok: false, error: 'Invalid roomCode.' }, noStore);
      }
      if (!MP_ID_REGEX.test(playerId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid playerId.' }, noStore);
      }
      const rawCleanState = sanitizeMpStateValue(body.state ?? {});
      if (new TextEncoder().encode(JSON.stringify(rawCleanState)).byteLength > MP_MAX_STATE_BYTES) {
        return jsonResponse(413, { ok: false, error: 'Player state exceeds 8KB limit.' }, noStore);
      }
      const acSync = validateMpSyncAntiCheat(`${roomCode}:${playerId}`, rawCleanState, now);
      if (!acSync.ok) {
        return jsonResponse(
          422,
          {
            ok: false,
            code: acSync.code,
            error: acSync.reason,
            antiCheat: { status: 'rejected', edge: 'ME-RIYADH-EDGE', flagged: acSync.flags },
          },
          noStore
        );
      }
      const cleanState = acSync.sanitizedState;
      const name = sanitizeMpName(body.name);
      const active = (await readMpRoom(env, roomCode)).filter(
        p => p && typeof p.lastSeen === 'number' && now - p.lastSeen <= MP_PLAYER_IDLE_MS
      );
      const idx = active.findIndex(p => p.id === playerId);
      if (idx === -1) {
        if (active.length >= MP_MAX_PLAYERS_PER_ROOM) {
          return jsonResponse(409, { ok: false, error: 'Room is full (max 32 players).' }, noStore);
        }
        active.push({ id: playerId, name, state: cleanState, lastSeen: now });
      } else {
        active[idx] = { id: playerId, name, state: cleanState, lastSeen: now };
      }
      await writeMpRoom(env, roomCode, active);
      return jsonResponse(
        200,
        {
          ok: true,
          roomCode,
          players: active,
          serverTime: now,
          antiCheat: { status: 'ok', edge: 'ME-RIYADH-EDGE', flagged: acSync.flags },
        },
        noStore
      );
    }

    if (action === 'leave') {
      const roomCode = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
      const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
      if (!MP_ROOM_REGEX.test(roomCode) || !MP_ID_REGEX.test(playerId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid roomCode or playerId.' }, noStore);
      }
      const active = (await readMpRoom(env, roomCode)).filter(
        p => p && p.id !== playerId && typeof p.lastSeen === 'number' && now - p.lastSeen <= MP_PLAYER_IDLE_MS
      );
      await writeMpRoom(env, roomCode, active);
      return jsonResponse(200, { ok: true, roomCode, players: active, serverTime: now }, noStore);
    }

    return jsonResponse(400, { ok: false, error: 'Unsupported multiplayer action.' }, noStore);
  }

  return jsonResponse(
    405,
    { ok: false, error: 'Method not allowed' },
    { Allow: 'GET, POST, OPTIONS', ...noStore }
  );
}

// ---------------------------------------------------------------------------
// Commercial MoR & Gulf/Saudi Webhook Fulfillment (/api/webhooks/payment)
// ACID SQL Bridge (/api/db/query), Alert Dispatcher (/api/notify), Cron & SWR
// ---------------------------------------------------------------------------
const SUPPORTED_PAYMENT_PROVIDERS = new Set([
  'lemon_squeezy',
  'polar',
  'gumroad',
  'moyasar',
  'tap',
  'paylink',
]);
const memoryFulfilledOrders = new Map<string, Record<string, unknown>>();
const memoryAtomicLocks = new Map<string, { holder: string; expiresAt: number }>();
const memoryNotifyLog: Array<{ channel: string; message: string; at: number }> = [];

function timingSafeEqualHex(a: string, b: string): boolean {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!cleanA || cleanA.length !== cleanB.length) return false;
  let diff = 0;
  for (let i = 0; i < cleanA.length; i++) {
    diff |= cleanA.charCodeAt(i) ^ cleanB.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function handlePaymentWebhookRequest(
  request: Request,
  env: Env
): Promise<Response> {
  const noStore = { 'Cache-Control': 'no-store' };
  if (request.method.toUpperCase() !== 'POST') {
    return jsonResponse(405, { ok: false, error: 'Method not allowed' }, noStore);
  }
  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > 65536) {
    return jsonResponse(413, { ok: false, error: 'Webhook payload too large' }, noStore);
  }

  const secret = (env.PAYMENT_WEBHOOK_SECRET || '').trim();
  const incomingSig =
    request.headers.get('x-signature') ||
    request.headers.get('x-webhook-signature') ||
    request.headers.get('x-moyasar-signature') ||
    '';

  if (secret) {
    const expected = await computeHmacSha256Hex(secret, rawBody);
    const normalizedIncoming = incomingSig.replace(/^sha256=/i, '').trim();
    if (!normalizedIncoming || !timingSafeEqualHex(expected, normalizedIncoming)) {
      return jsonResponse(401, { ok: false, error: 'Invalid HMAC webhook signature' }, noStore);
    }
  } else if (!incomingSig) {
    return jsonResponse(401, { ok: false, error: 'Missing webhook signature header' }, noStore);
  }

  let parsed: Record<string, unknown>;
  try {
    const json = JSON.parse(rawBody || '{}');
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON payload' }, noStore);
    }
    parsed = json as Record<string, unknown>;
  } catch {
    return jsonResponse(400, { ok: false, error: 'Malformed JSON payload' }, noStore);
  }

  const provider = String(parsed.provider || 'lemon_squeezy').trim().toLowerCase();
  if (!SUPPORTED_PAYMENT_PROVIDERS.has(provider)) {
    return jsonResponse(400, { ok: false, error: 'Unsupported payment provider' }, noStore);
  }
  const orderId = String(parsed.orderId || parsed.id || `ord_${Date.now()}`).replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, 64);
  const amount = typeof parsed.amount === 'number' && Number.isFinite(parsed.amount) ? Math.max(0, parsed.amount) : 0;
  const currency = String(parsed.currency || (provider === 'moyasar' || provider === 'paylink' ? 'SAR' : 'USD')).slice(0, 6).toUpperCase();
  const record = {
    orderId,
    provider,
    amount,
    currency,
    status: 'fulfilled',
    zeroCustody: true,
    verifiedAt: Date.now(),
  };

  setCappedMap(memoryFulfilledOrders, orderId, record, 1000);
  if (env.ENDLOCK_KV) {
    try {
      await env.ENDLOCK_KV.put(`webhook:order:${orderId}`, JSON.stringify(record), { expirationTtl: 86400 * 30 });
    } catch {
      // non-fatal
    }
  }
  return jsonResponse(200, { ok: true, fulfillment: record }, noStore);
}

const DISALLOWED_SQL_RE = /\b(?:DROP\s+DATABASE|DROP\s+TABLE|TRUNCATE\s+TABLE|ALTER\s+SYSTEM|GRANT\s+|REVOKE\s+)\b/i;

export async function handleDbQueryRequest(
  request: Request,
  env: Env
): Promise<Response> {
  const noStore = { 'Cache-Control': 'no-store' };
  if (request.method.toUpperCase() !== 'POST') {
    return jsonResponse(405, { ok: false, error: 'Method not allowed' }, noStore);
  }
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON body' }, noStore);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(400, { ok: false, error: 'Invalid JSON body' }, noStore);
  }

  const sql = typeof body.sql === 'string' ? body.sql.trim() : '';
  const lockKey = typeof body.lockKey === 'string' ? body.lockKey.replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, 64) : '';
  const params = Array.isArray(body.params) ? body.params.slice(0, 32) : [];

  if (!sql && !lockKey) {
    return jsonResponse(400, { ok: false, error: 'Provide sql or lockKey.' }, noStore);
  }
  if (sql && DISALLOWED_SQL_RE.test(sql)) {
    return jsonResponse(403, { ok: false, error: 'Destructive DDL statement blocked.' }, noStore);
  }

  const pgUrl = (env.NEON_SQL_URL || env.SUPABASE_SQL_URL || '').trim();
  if (pgUrl && sql) {
    try {
      const pgRes = await fetch(pgUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: sql, params }),
      });
      const data = await pgRes.json();
      return jsonResponse(pgRes.ok ? 200 : 502, { ok: pgRes.ok, engine: 'postgres-http', data }, noStore);
    } catch {
      // fall through to atomic KV lock fallback
    }
  }

  // Cloudflare KV / Memory atomic lock fallback (supports SELECT ... FOR UPDATE semantics)
  const now = Date.now();
  const effectiveLock = lockKey || (/\bFOR\s+UPDATE\b/i.test(sql) ? 'sql_row_lock' : '');
  if (effectiveLock) {
    const existing = memoryAtomicLocks.get(effectiveLock);
    const holder = String(body.holder || `req_${now.toString(36)}`).slice(0, 48);
    if (existing && existing.expiresAt > now && existing.holder !== holder) {
      return jsonResponse(409, { ok: false, locked: true, lockKey: effectiveLock, retryAfterMs: existing.expiresAt - now }, noStore);
    }
    memoryAtomicLocks.set(effectiveLock, { holder, expiresAt: now + 5000 });
    if (env.ENDLOCK_KV) {
      try {
        await env.ENDLOCK_KV.put(`lock:${effectiveLock}`, JSON.stringify({ holder, expiresAt: now + 5000 }), { expirationTtl: 15 });
      } catch {
        // non-fatal
      }
    }
    return jsonResponse(200, { ok: true, engine: 'kv-atomic-lock', lockKey: effectiveLock, holder, rows: [] }, noStore);
  }

  return jsonResponse(200, { ok: true, engine: 'kv-fallback', rows: [], acidNote: 'Configure NEON_SQL_URL or SUPABASE_SQL_URL for direct Postgres.' }, noStore);
}

export async function handleNotifyRequest(
  request: Request,
  env: Env
): Promise<Response> {
  const noStore = { 'Cache-Control': 'no-store' };
  if (request.method.toUpperCase() !== 'POST') {
    return jsonResponse(405, { ok: false, error: 'Method not allowed' }, noStore);
  }
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON body' }, noStore);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(400, { ok: false, error: 'Invalid JSON body' }, noStore);
  }

  const channel = String(body.channel || 'discord').toLowerCase();
  const message = String(body.message || '').trim().slice(0, 1000);
  if (!message) {
    return jsonResponse(400, { ok: false, error: 'Message is required' }, noStore);
  }

  if (channel === 'discord' && env.DISCORD_WEBHOOK_URL) {
    try {
      const r = await fetch(env.DISCORD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: message }),
      });
      return jsonResponse(r.ok ? 200 : 502, { ok: r.ok, channel: 'discord', delivered: r.ok }, noStore);
    } catch {
      return jsonResponse(502, { ok: false, channel: 'discord', delivered: false }, noStore);
    }
  }
  if (channel === 'telegram' && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: message }),
      });
      return jsonResponse(r.ok ? 200 : 502, { ok: r.ok, channel: 'telegram', delivered: r.ok }, noStore);
    } catch {
      return jsonResponse(502, { ok: false, channel: 'telegram', delivered: false }, noStore);
    }
  }
  if (channel === 'resend' && env.RESEND_API_KEY && typeof body.to === 'string') {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RESEND_API_KEY}` },
        body: JSON.stringify({
          from: String(body.from || 'alerts@endlock.app'),
          to: [body.to],
          subject: String(body.subject || 'Endlock Studio Alert').slice(0, 120),
          text: message,
        }),
      });
      return jsonResponse(r.ok ? 200 : 502, { ok: r.ok, channel: 'resend', delivered: r.ok }, noStore);
    } catch {
      return jsonResponse(502, { ok: false, channel: 'resend', delivered: false }, noStore);
    }
  }

  memoryNotifyLog.unshift({ channel, message, at: Date.now() });
  if (memoryNotifyLog.length > 50) memoryNotifyLog.pop();
  return jsonResponse(200, { ok: true, channel, delivered: false, queuedLocal: true }, noStore);
}

const SWR_CACHE_HEADER = 'public, s-maxage=60, stale-while-revalidate=300';

export default {
  async fetch(request: Request, env: Env, ctx?: { waitUntil?: (p: Promise<unknown>) => void }): Promise<Response> {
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
    if (url.pathname === '/api/multiplayer' || url.pathname === '/api/multiplayer/') {
      return handleMultiplayerRequest(request, env, url);
    }
    if (url.pathname === '/api/webhooks/payment' || url.pathname === '/api/webhooks/payment/') {
      return handlePaymentWebhookRequest(request, env);
    }
    if (url.pathname === '/api/db/query' || url.pathname === '/api/db/query/') {
      return handleDbQueryRequest(request, env);
    }
    if (url.pathname === '/api/notify' || url.pathname === '/api/notify/') {
      return handleNotifyRequest(request, env);
    }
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

    const edgeCache =
      typeof caches !== 'undefined' && (caches as unknown as { default?: Cache }).default
        ? (caches as unknown as { default: Cache }).default
        : null;
    if (edgeCache && request.method.toUpperCase() === 'GET') {
      try {
        const hit = await edgeCache.match(request);
        if (hit) return hit;
      } catch {
        // ignore cache read errors
      }
    }

    const assetRes = withSecurityHeaders(await env.ASSETS.fetch(request));
    if (edgeCache && request.method.toUpperCase() === 'GET' && assetRes.ok) {
      try {
        const cachedCopy = new Response(assetRes.clone().body, assetRes);
        cachedCopy.headers.set('Cache-Control', SWR_CACHE_HEADER);
        const putP = edgeCache.put(request, cachedCopy.clone());
        if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(putP);
        return cachedCopy;
      } catch {
        return assetRes;
      }
    }
    return assetRes;
  },

  async scheduled(_event: { cron?: string; scheduledTime?: number }, env: Env): Promise<void> {
    const now = Date.now();
    for (const [key, rec] of memoryAtomicLocks.entries()) {
      if (rec.expiresAt <= now) memoryAtomicLocks.delete(key);
    }
    if (env.ENDLOCK_KV) {
      try {
        await env.ENDLOCK_KV.put('cron:last_run', String(now), { expirationTtl: 86400 * 7 });
      } catch {
        // non-fatal
      }
    }
  },
};
