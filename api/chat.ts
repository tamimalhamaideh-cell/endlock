import type { IncomingMessage, ServerResponse } from 'node:http';

// ---------------------------------------------------------------------------
// Serverless + Express Proxy for Kilo AI Gateway (/api/chat)
// - Dynamically selects fast, non-reasoning free/zero-cost models from Kilo /models
// - Falls back to "kilo-auto/free" with reasoning: { effort: "none" }
// - Pipes live SSE (stream: true -> text/event-stream) directly to the browser
// - Returns HTTP 502 { error } with exact upstream response if all models fail
// ---------------------------------------------------------------------------

const KILO_GATEWAY_URL = 'https://api.kilo.ai/api/gateway/chat/completions';
const KILO_MODELS_URL = 'https://api.kilo.ai/api/gateway/models';
const FALLBACK_AUTO_MODEL = 'kilo-auto/free';
const DEFAULT_BUILD_MAX_TOKENS = 16000;
const MODELS_CACHE_TTL_MS = 5 * 60 * 1000;

const SLOW_REASONING_OR_UNSUITABLE_REGEX =
  /(?:thinking|reason|qwq|toolcall|lyria|(?:^|[/:_-])(?:r1|o1|o3)(?:$|[/:_-]))/i;

const PLAN_MODE_GUARDRAIL =
  'STRICT TONE & LENGTH RULE: Keep every response warm, respectful, and polite in ALL languages—NEVER use profanity, swearing, vulgar slang, or rude words. During Plan Mode brainstorming, reply concisely in under 150 words (1 warm sentence + 2-3 crisp ideas + 1 short question).';

const RESPECTFUL_TONE_GUARDRAIL =
  'STRICT RESPECTFUL TONE RULE: Keep all text, labels, and copy completely clean, respectful, and polite in every language—never include profanity, swearing, or rude words.';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

interface ReqLike extends IncomingMessage {
  body?: ChatRequestBody;
}

interface ResLike extends ServerResponse {
  status?: (code: number) => ResLike;
  json?: (payload: unknown) => void;
}

let cachedModelsList: string[] = [];
let cachedModelsAt = 0;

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

function sendJson(res: ResLike, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (typeof res.json === 'function' && typeof res.status === 'function') {
    const statusRes = res.status(statusCode);
    if (typeof statusRes?.json === 'function') {
      statusRes.json(payload);
      return;
    }
  }
  res.end(JSON.stringify(payload));
}

function extractHeaderValue(req: ReqLike, name: string): string {
  const raw = req.headers?.[name.toLowerCase()];
  if (Array.isArray(raw)) return (raw[0] || '').trim();
  return typeof raw === 'string' ? raw.trim() : '';
}

async function readJsonBody(req: ReqLike): Promise<ChatRequestBody> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 10 * 1024 * 1024;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new Error('Request payload too large');
    }
    chunks.push(buf);
  }
  const rawText = Buffer.concat(chunks).toString('utf8').trim();
  if (!rawText) return {};
  return JSON.parse(rawText) as ChatRequestBody;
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
  FALLBACK_AUTO_MODEL,
  'qwen/qwen3-coder:free',
  'mistralai/devstral-small:free',
  'google/gemma-4-26b-a4b-it:free',
];

function scoreFastModel(id: string): number {
  const lower = id.toLowerCase();
  let score = 0;
  if (lower.endsWith(':free')) score += 50;
  if (lower === 'qwen/qwen3-coder:free') score += 70;
  if (lower === 'mistralai/devstral-small:free') score += 65;
  if (lower === 'google/gemma-4-26b-a4b-it:free') score += 60;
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

  try {
    const res = await fetch(KILO_MODELS_URL, {
      method: 'GET',
      signal,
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
    const selected: string[] = [FALLBACK_AUTO_MODEL];
    for (const item of ranked) {
      if (!selected.includes(item.id)) {
        selected.push(item.id);
      }
      if (selected.length >= 4) break;
    }

    cachedModelsList = selected;
    cachedModelsAt = now;
    return selected;
  } catch {
    return FALLBACK_FAST_MODELS;
  }
}

function extractJsonAssistantContent(rawText: string): string {
  try {
    const parsed = JSON.parse(rawText.trim()) as {
      choices?: Array<{
        message?: { content?: unknown };
        text?: unknown;
      }>;
      content?: unknown;
      text?: unknown;
    };
    const c0 = parsed.choices?.[0];
    const msgContent = c0?.message?.content;
    if (typeof msgContent === 'string' && msgContent.trim()) return msgContent.trim();
    if (typeof c0?.text === 'string' && c0.text.trim()) return c0.text.trim();
    if (typeof parsed.content === 'string' && parsed.content.trim()) return parsed.content.trim();
    if (typeof parsed.text === 'string' && parsed.text.trim()) return parsed.text.trim();
  } catch {
    // ignore JSON error
  }
  return '';
}

export default async function handler(req: ReqLike, res: ResLike): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-user-email');
    res.end();
    return;
  }

  const rawEmail = extractHeaderValue(req, 'x-user-email').toLowerCase();
  if (method === 'GET') {
    sendJson(res, 200, { ok: true, provider: 'kilo', streaming: true });
    return;
  }

  if (rawEmail && (rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail))) {
    sendJson(res, 400, {
      error: 'Please unlock with a valid email address before using AI builds.',
    });
    return;
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  let body: ChatRequestBody;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  if (!isValidMessagesArray(body.messages)) {
    sendJson(res, 400, { error: 'Request body must include a valid non-empty messages array.' });
    return;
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

  const abortController = new AbortController();
  const onClientClose = () => {
    abortController.abort();
  };
  req.on('close', onClientClose);

  let lastErrorStatus = 502;
  let lastSafeErrorMessage = sanitizeUpstreamError(502);

  try {
    const candidateModels = await getPrioritizedFastModels(abortController.signal);
    const pipelineHeader = isPlanMode ? 'plan-fast' : 'single-pass-fast';

    for (const model of candidateModels) {
      if (abortController.signal.aborted) break;

      const sendUpstream = (msgPayload: unknown, includeReasoningNone: boolean) =>
        fetch(KILO_GATEWAY_URL, {
          method: 'POST',
          signal: abortController.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer anonymous',
            'HTTP-Referer': 'https://workers.dev',
            'X-Title': 'Endlock AI',
          },
          body: JSON.stringify({
            model,
            messages: msgPayload,
            max_tokens: maxTokens,
            stream: true,
            ...(includeReasoningNone ? { reasoning: { effort: 'none' } } : {}),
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

      // Stream live SSE directly from gateway -> Express -> Browser
      if (upstreamRes.body && !contentType.includes('application/json')) {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('X-Accel-Buffering', 'no');
        res.setHeader('X-Kilo-Model', model);
        res.setHeader('X-Endlock-Pipeline', pipelineHeader);

        const reader = upstreamRes.body.getReader();
        try {
          while (true) {
            if (abortController.signal.aborted) break;
            const { done, value } = await reader.read();
            if (done) break;
            if (value && value.length > 0 && !res.writableEnded) {
              res.write(value);
            }
          }
        } finally {
          reader.releaseLock();
          if (!res.writableEnded) res.end();
        }
        return;
      }

      // Non-streaming JSON fallback if upstream returned application/json
      const rawJson = await upstreamRes.text();
      const content = extractJsonAssistantContent(rawJson);
      if (!content) {
        lastErrorStatus = 502;
        lastSafeErrorMessage = 'The AI model returned an empty response. Please try again.';
        continue;
      }

      res.setHeader('X-Kilo-Model', model);
      res.setHeader('X-Endlock-Pipeline', pipelineHeader);
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      sendJson(res, 200, {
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
      });
      return;
    }

    sendJson(res, lastErrorStatus >= 400 && lastErrorStatus < 600 ? lastErrorStatus : 502, {
      error: lastSafeErrorMessage,
    });
  } catch {
    if (abortController.signal.aborted) {
      if (!res.writableEnded) res.end();
      return;
    }
    if (!res.headersSent) {
      sendJson(res, 502, {
        error: 'Unable to reach the AI gateway right now. Please try again.',
      });
    } else if (!res.writableEnded) {
      res.end();
    }
  } finally {
    req.off('close', onClientClose);
  }
}
