// ---------------------------------------------------------------------------
// Cloudflare Worker + Assets Handler for Kilo AI Gateway (/api/*)
// - Handles OPTIONS CORS preflight with 204
// - Matches any /api/* route (including /api/chat)
// - Tries "kilo-auto/free" FIRST with stream: false
// - Dynamically fetches live free models from Kilo Gateway /models if needed
// - Returns JSON { content, model, choices: [{ message: { content } }] }
// - Falls back to env.ASSETS.fetch(request) for all non-/api/ routes
// ---------------------------------------------------------------------------

const KILO_GATEWAY_URL = 'https://api.kilo.ai/api/gateway/chat/completions';
const KILO_MODELS_URL = 'https://api.kilo.ai/api/gateway/models';
const PRIMARY_KILO_MODEL = 'kilo-auto/free';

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

function jsonResponse(
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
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

function extractAssistantContentFromPayload(
  rawText: string,
  contentType: string
): { content: string; id?: string; finishReason?: string } {
  const trimmed = rawText.trim();
  if (!trimmed) return { content: '' };

  if (contentType.includes('text/event-stream') || trimmed.startsWith('data:')) {
    let accumulated = '';
    let id: string | undefined;
    let finishReason: string | undefined;
    const frames = trimmed.split(/\r?\n|(?=data:\s*\{)/);
    for (const line of frames) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const dataStr = t.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;
      try {
        const chunk = JSON.parse(dataStr) as {
          id?: string;
          choices?: Array<{
            finish_reason?: string | null;
            delta?: { content?: string; text?: string };
            message?: { content?: unknown };
            text?: string;
          }>;
        };
        if (chunk.id) id = chunk.id;
        const c0 = chunk.choices?.[0];
        if (c0?.finish_reason) finishReason = c0.finish_reason;
        const deltaText =
          c0?.delta?.content ??
          c0?.delta?.text ??
          (typeof c0?.message?.content === 'string' ? c0.message.content : '') ??
          c0?.text ??
          '';
        if (deltaText) accumulated += deltaText;
      } catch {
        // ignore partial SSE frame
      }
    }
    return { content: accumulated.trim(), id, finishReason };
  }

  try {
    const parsed = JSON.parse(trimmed) as {
      id?: string;
      choices?: Array<{
        finish_reason?: string | null;
        message?: { content?: unknown };
        text?: unknown;
      }>;
      content?: unknown;
      text?: unknown;
      response?: unknown;
      output?: unknown;
    };
    const choice0 = parsed.choices?.[0];
    let rawContent = choice0?.message?.content;
    if (Array.isArray(rawContent)) {
      rawContent = rawContent
        .map(part => {
          if (typeof part === 'string') return part;
          if (part && typeof part === 'object' && 'text' in part) {
            const txt = (part as { text?: unknown }).text;
            return typeof txt === 'string' ? txt : '';
          }
          return '';
        })
        .join('');
    }
    const content =
      (typeof rawContent === 'string' && rawContent.trim()) ||
      (typeof choice0?.text === 'string' && choice0.text.trim()) ||
      (typeof parsed.content === 'string' && parsed.content.trim()) ||
      (typeof parsed.text === 'string' && parsed.text.trim()) ||
      (typeof parsed.response === 'string' && parsed.response.trim()) ||
      (typeof parsed.output === 'string' && parsed.output.trim()) ||
      '';
    return {
      content,
      id: typeof parsed.id === 'string' ? parsed.id : undefined,
      finishReason:
        typeof choice0?.finish_reason === 'string' ? choice0.finish_reason : undefined,
    };
  } catch {
    return { content: '' };
  }
}

async function fetchLiveFreeKiloModels(signal: AbortSignal): Promise<string[]> {
  try {
    const res = await fetch(KILO_MODELS_URL, {
      method: 'GET',
      signal,
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as { data?: KiloModelEntry[] };
    const entries = Array.isArray(payload?.data) ? payload.data : [];

    const candidates: Array<{ id: string; isExplicitFree: boolean }> = [];
    for (const entry of entries) {
      if (!entry || typeof entry.id !== 'string') continue;
      const id = entry.id.trim();
      if (!id || id === PRIMARY_KILO_MODEL) continue;

      const outputMods = entry.architecture?.output_modalities;
      if (Array.isArray(outputMods) && !outputMods.includes('text')) {
        continue;
      }

      const isExplicitFree = id.endsWith(':free');
      const promptPrice = entry.pricing?.prompt;
      const completionPrice = entry.pricing?.completion;
      const isZeroPriced =
        entry.pricing !== null &&
        typeof entry.pricing === 'object' &&
        promptPrice !== undefined &&
        completionPrice !== undefined &&
        promptPrice !== '' &&
        completionPrice !== '' &&
        Number(promptPrice) === 0 &&
        Number(completionPrice) === 0;

      if (isExplicitFree || isZeroPriced) {
        candidates.push({ id, isExplicitFree });
      }
    }

    candidates.sort((a, b) => Number(b.isExplicitFree) - Number(a.isExplicitFree));
    const uniqueIds: string[] = [];
    for (const item of candidates) {
      if (!uniqueIds.includes(item.id)) {
        uniqueIds.push(item.id);
      }
      if (uniqueIds.length >= 3) break;
    }
    return uniqueIds;
  } catch {
    return [];
  }
}

async function tryKiloModel(
  model: string,
  messages: IncomingChatMessage[],
  maxTokens: number,
  signal: AbortSignal
): Promise<
  | { ok: true; content: string; id?: string; finishReason?: string }
  | { ok: false; status: number; rawError: string }
> {
  const sendUpstream = (msgPayload: unknown, includeReasoningHint: boolean) =>
    fetch(KILO_GATEWAY_URL, {
      method: 'POST',
      signal,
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
        stream: false,
        ...(includeReasoningHint ? { reasoning: { effort: 'low' } } : {}),
      }),
    });

  let upstreamRes = await sendUpstream(messages, model === PRIMARY_KILO_MODEL);

  if (upstreamRes.status === 400 || upstreamRes.status === 422) {
    upstreamRes = await sendUpstream(
      hasImageContent(messages) ? flattenMultimodalMessages(messages) : messages,
      false
    );
  }

  const rawBody = await upstreamRes.text();

  if (!upstreamRes.ok) {
    return {
      ok: false,
      status: upstreamRes.status || 502,
      rawError: rawBody.trim() || `HTTP ${upstreamRes.status}`,
    };
  }

  const contentType = (upstreamRes.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html') || /^\s*(?:<!DOCTYPE\s+html|<html)/i.test(rawBody)) {
    return {
      ok: false,
      status: 502,
      rawError: `${model} returned unexpected HTML instead of API completion.`,
    };
  }

  const extracted = extractAssistantContentFromPayload(rawBody, contentType);
  if (!extracted.content) {
    return {
      ok: false,
      status: 502,
      rawError: rawBody.trim() || `${model} returned empty assistant content.`,
    };
  }

  return {
    ok: true,
    content: extracted.content,
    id: extracted.id,
    finishReason: extracted.finishReason,
  };
}

async function handleApiRequest(request: Request): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method === 'GET') {
    return jsonResponse(200, { ok: true, provider: 'kilo' });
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
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON request body';
    return jsonResponse(400, { error: msg });
  }

  if (!isValidMessagesArray(body.messages)) {
    return jsonResponse(400, {
      error: 'Request body must include a valid non-empty messages array.',
    });
  }

  const messages = body.messages;
  const mode = typeof body.mode === 'string' ? body.mode.toLowerCase() : '';
  const defaultMaxTokens = mode === 'plan' ? 4096 : 8192;
  const rawMaxTokens =
    typeof body.max_tokens === 'number' && Number.isFinite(body.max_tokens)
      ? Math.floor(body.max_tokens)
      : defaultMaxTokens;
  const maxTokens = Math.max(128, Math.min(32768, rawMaxTokens));

  let lastErrorStatus = 502;
  let lastErrorText = 'All Kilo AI Gateway models are temporarily unavailable.';

  try {
    // 1) Try "kilo-auto/free" FIRST
    const primaryAttempt = await tryKiloModel(
      PRIMARY_KILO_MODEL,
      messages,
      maxTokens,
      request.signal
    );
    if (primaryAttempt.ok) {
      return jsonResponse(
        200,
        {
          id: primaryAttempt.id || `chatcmpl-${Date.now()}`,
          object: 'chat.completion',
          content: primaryAttempt.content,
          model: PRIMARY_KILO_MODEL,
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: primaryAttempt.content,
              },
              finish_reason: primaryAttempt.finishReason || 'stop',
            },
          ],
        },
        {
          'X-Kilo-Model': PRIMARY_KILO_MODEL,
          'Cache-Control': 'no-cache, no-transform',
        }
      );
    }

    lastErrorStatus = primaryAttempt.status;
    lastErrorText = primaryAttempt.rawError;

    // 2) Dynamically fetch up to 3 live free models from Kilo Gateway /models
    const liveFreeModels = await fetchLiveFreeKiloModels(request.signal);

    for (const model of liveFreeModels) {
      if (request.signal.aborted) break;

      const attempt = await tryKiloModel(model, messages, maxTokens, request.signal);
      if (attempt.ok) {
        return jsonResponse(
          200,
          {
            id: attempt.id || `chatcmpl-${Date.now()}`,
            object: 'chat.completion',
            content: attempt.content,
            model,
            choices: [
              {
                index: 0,
                message: {
                  role: 'assistant',
                  content: attempt.content,
                },
                finish_reason: attempt.finishReason || 'stop',
              },
            ],
          },
          {
            'X-Kilo-Model': model,
            'Cache-Control': 'no-cache, no-transform',
          }
        );
      }

      lastErrorStatus = attempt.status;
      lastErrorText = attempt.rawError;
    }

    // 3) All live free models failed: return HTTP 502 with exact upstream response
    return jsonResponse(502, {
      error: `Kilo Gateway (${lastErrorStatus}): ${lastErrorText}`,
    });
  } catch (err) {
    if (request.signal.aborted) {
      return new Response(null, { status: 499, headers: CORS_HEADERS });
    }
    const message = err instanceof Error ? err.message : 'Upstream Kilo AI Gateway error';
    return jsonResponse(502, { error: `Kilo Gateway (502): ${message}` });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method.toUpperCase() === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request);
    }

    return env.ASSETS.fetch(request);
  },
};
