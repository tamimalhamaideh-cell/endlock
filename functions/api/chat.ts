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

const MAX_BODY_BYTES = 10 * 1024 * 1024;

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

export interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-user-email',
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

function flattenMultimodalMessages(messages: IncomingChatMessage[]): Array<{
  role: 'system' | 'user' | 'assistant';
  content: string;
}> {
  return messages.map(m => {
    if (typeof m.content === 'string') {
      return { role: m.role, content: m.content };
    }
    if (Array.isArray(m.content)) {
      const text = m.content
        .map(part => {
          if (part && typeof part === 'object' && 'type' in part) {
            const p = part as { type?: unknown; text?: unknown };
            if (p.type === 'text' && typeof p.text === 'string') return p.text;
          }
          return '[Attached reference image]';
        })
        .join('\n');
      return { role: m.role, content: text };
    }
    return { role: m.role, content: '' };
  });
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

const FALLBACK_FAST_MODELS = [
  'qwen/qwen3-coder:free',
  'mistralai/devstral-small:free',
  'google/gemma-4-26b-a4b-it:free',
  FALLBACK_AUTO_MODEL,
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
    const selected: string[] = [];
    for (const item of ranked) {
      if (!selected.includes(item.id)) {
        selected.push(item.id);
      }
      if (selected.length >= 4) break;
    }

    if (!selected.includes(FALLBACK_AUTO_MODEL)) {
      selected.push(FALLBACK_AUTO_MODEL);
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

  const messages = body.messages;
  const mode = typeof body.mode === 'string' ? body.mode.toLowerCase() : '';
  const defaultMaxTokens = mode === 'plan' ? 4096 : DEFAULT_BUILD_MAX_TOKENS;
  const rawMaxTokens =
    typeof body.max_tokens === 'number' && Number.isFinite(body.max_tokens)
      ? Math.floor(body.max_tokens)
      : defaultMaxTokens;
  const maxTokens = Math.max(128, Math.min(32768, rawMaxTokens));

  let lastErrorStatus = 502;
  let lastSafeErrorMessage = sanitizeUpstreamError(502);

  try {
    const candidateModels = await getPrioritizedFastModels(request.signal);

    for (const model of candidateModels) {
      if (request.signal.aborted) break;

      const sendUpstream = (msgPayload: unknown, includeReasoningNone: boolean) =>
        fetch(KILO_GATEWAY_URL, {
          method: 'POST',
          signal: request.signal,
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

      let upstreamRes = await sendUpstream(messages, true);

      if (upstreamRes.status === 400 || upstreamRes.status === 422) {
        const errBody = await upstreamRes.text().catch(() => '');
        // Skip models that force mandatory reasoning or require tool arrays
        if (/reasoning is mandatory|requires a non-empty 'tools' array/i.test(errBody)) {
          lastErrorStatus = upstreamRes.status;
          lastSafeErrorMessage = sanitizeUpstreamError(upstreamRes.status, errBody);
          continue;
        }
        upstreamRes = await sendUpstream(
          hasImageContent(messages) ? flattenMultimodalMessages(messages) : messages,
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

      // Stream live SSE directly from gateway -> Cloudflare -> Browser
      if (upstreamRes.body && !contentType.includes('application/json')) {
        return new Response(upstreamRes.body, {
          status: 200,
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'X-Kilo-Model': model,
            ...SECURITY_HEADERS,
            ...CORS_HEADERS,
          },
        });
      }

      // Non-streaming JSON fallback if upstream returned application/json
      const rawJson = await upstreamRes.text();
      const content = extractJsonAssistantContent(rawJson);
      if (!content) {
        lastErrorStatus = 502;
        lastSafeErrorMessage = 'The AI model returned an empty response. Please try again.';
        continue;
      }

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
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request);
    }

    const assetRes = await env.ASSETS.fetch(request);
    return withSecurityHeaders(assetRes);
  },
};
