// ---------------------------------------------------------------------------
// Cloudflare Worker + Assets Handler for Kilo AI Gateway (/api/chat)
// - Intercepts /api/chat with identical Kilo AI Gateway routing as api/chat.ts
// - Validates x-user-email
// - Rotates across free Kilo models without browser CORS
// - Falls back to env.ASSETS.fetch(request) for all static site & SPA routes
// ---------------------------------------------------------------------------

const KILO_GATEWAY_URL = 'https://api.kilo.ai/api/gateway/chat/completions';

const KILO_MODELS = [
  'kilo-auto/free',
  'qwen/qwen3-coder:free',
  'google/gemma-4-26b-a4b-it:free',
] as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_BODY_BYTES = 10 * 1024 * 1024;

interface IncomingChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: unknown;
}

interface ChatRequestBody {
  messages?: unknown;
  max_tokens?: unknown;
  stream?: unknown;
  purpose?: unknown;
}

export interface Env {
  ASSETS?: {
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

function parseUpstreamErrorDetail(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';
  try {
    const parsed = JSON.parse(trimmed) as {
      error?: string | { message?: string };
      message?: string;
    };
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.error.trim();
    }
    if (
      parsed.error &&
      typeof parsed.error === 'object' &&
      typeof parsed.error.message === 'string' &&
      parsed.error.message.trim()
    ) {
      return parsed.error.message.trim();
    }
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      return parsed.message.trim();
    }
  } catch {
    if (!/^\s*(?:<!DOCTYPE|<html)/i.test(trimmed) && !/<body[\s>]/i.test(trimmed)) {
      return trimmed.slice(0, 180).replace(/\s+/g, ' ').trim();
    }
  }
  return '';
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

async function handleApiChat(request: Request): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: CORS_HEADERS,
    });
  }

  const rawEmail = (request.headers.get('x-user-email') || '').trim().toLowerCase();

  if (!rawEmail || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
    return jsonResponse(400, {
      error: 'Please unlock with a valid email address before using AI builds.',
    });
  }

  if (method === 'GET') {
    return jsonResponse(200, { email: rawEmail, ok: true });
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
  const rawMaxTokens =
    typeof body.max_tokens === 'number' && Number.isFinite(body.max_tokens)
      ? Math.floor(body.max_tokens)
      : 16384;
  const maxTokens = Math.max(128, Math.min(32768, rawMaxTokens));
  const wantStream = body.stream !== false;

  let lastErrorStatus = 502;
  let lastErrorMessage = 'All Kilo AI Gateway models are temporarily unavailable.';

  try {
    for (const model of KILO_MODELS) {
      if (request.signal.aborted) break;

      const sendUpstream = (msgPayload: unknown, streamFlag: boolean) =>
        fetch(KILO_GATEWAY_URL, {
          method: 'POST',
          signal: request.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer anonymous',
          },
          body: JSON.stringify({
            model,
            messages: msgPayload,
            max_tokens: maxTokens,
            stream: streamFlag,
          }),
        });

      let upstreamRes = await sendUpstream(messages, wantStream);

      if ((upstreamRes.status === 400 || upstreamRes.status === 422) && hasImageContent(messages)) {
        upstreamRes = await sendUpstream(flattenMultimodalMessages(messages), wantStream);
      }

      if (!upstreamRes.ok) {
        lastErrorStatus = upstreamRes.status || 502;
        let detail = '';
        try {
          detail = parseUpstreamErrorDetail(await upstreamRes.text());
        } catch {
          // ignore body read error
        }
        lastErrorMessage = detail
          ? `${model} returned HTTP ${upstreamRes.status}: ${detail}`
          : `${model} returned HTTP ${upstreamRes.status}`;
        continue;
      }

      const contentType = upstreamRes.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        lastErrorStatus = 502;
        lastErrorMessage = `${model} returned unexpected HTML instead of API completion.`;
        continue;
      }

      if (!wantStream || !upstreamRes.body || contentType.includes('application/json')) {
        const payloadText = await upstreamRes.text();
        if (!payloadText.trim() || /^\s*(?:<!DOCTYPE\s+html|<html)/i.test(payloadText)) {
          lastErrorStatus = 502;
          lastErrorMessage = `${model} returned an empty or invalid response.`;
          continue;
        }
        return new Response(payloadText, {
          status: 200,
          headers: {
            'Content-Type': contentType || 'application/json; charset=utf-8',
            'X-Kilo-Model': model,
            'Cache-Control': 'no-cache, no-transform',
            ...CORS_HEADERS,
          },
        });
      }

      const reader = upstreamRes.body.getReader();
      let firstRead = await reader.read();

      while (!firstRead.done && (!firstRead.value || firstRead.value.byteLength === 0)) {
        firstRead = await reader.read();
      }
      if (firstRead.done || !firstRead.value) {
        reader.cancel().catch(() => {});
        lastErrorStatus = 502;
        lastErrorMessage = `${model} closed the stream without data.`;
        continue;
      }

      const firstChunk = firstRead.value;
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(firstChunk);
        },
        async pull(controller) {
          try {
            const { done, value } = await reader.read();
            if (done) {
              controller.close();
              return;
            }
            if (value && value.byteLength > 0) {
              controller.enqueue(value);
            }
          } catch (err) {
            controller.error(err);
          }
        },
        cancel() {
          return reader.cancel().catch(() => {});
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          'Content-Type': contentType || 'text/event-stream; charset=utf-8',
          'X-Kilo-Model': model,
          'Cache-Control': 'no-cache, no-transform',
          ...CORS_HEADERS,
        },
      });
    }

    return jsonResponse(
      lastErrorStatus >= 400 && lastErrorStatus < 600 ? lastErrorStatus : 502,
      { error: lastErrorMessage }
    );
  } catch (err) {
    if (request.signal.aborted) {
      return new Response(null, { status: 499, headers: CORS_HEADERS });
    }
    const message = err instanceof Error ? err.message : 'Upstream Kilo AI Gateway error';
    return jsonResponse(502, { error: message });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/chat' || url.pathname === '/api/chat/') {
      return handleApiChat(request);
    }

    if (url.pathname.startsWith('/api/')) {
      if (request.method.toUpperCase() === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }
      return jsonResponse(404, { error: `API route not found: ${url.pathname}` });
    }

    if (env?.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
