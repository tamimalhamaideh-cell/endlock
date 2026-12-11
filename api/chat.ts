import type { IncomingMessage, ServerResponse } from 'node:http';

// ---------------------------------------------------------------------------
// Serverless + Express Proxy for Kilo AI Gateway (/api/chat)
// - Validates x-user-email
// - Rotates server-to-server across free Kilo models without browser CORS
// - Forwards upstream HTTP status (including 429) cleanly without a 25/day cap
// ---------------------------------------------------------------------------

const KILO_GATEWAY_URL = 'https://api.kilo.ai/api/gateway/chat/completions';

const KILO_MODELS = [
  'kilo-auto/free',
  'qwen/qwen3-coder:free',
  'google/gemma-4-26b-a4b-it:free',
] as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

interface ReqLike extends IncomingMessage {
  body?: ChatRequestBody;
}

interface ResLike extends ServerResponse {
  status?: (code: number) => ResLike;
  json?: (payload: unknown) => void;
}

function sendJson(res: ResLike, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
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

export default async function handler(req: ReqLike, res: ResLike): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  const rawEmail = extractHeaderValue(req, 'x-user-email').toLowerCase();

  if (!rawEmail || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
    sendJson(res, 400, {
      error: 'Please unlock with a valid email address before using AI builds.',
    });
    return;
  }

  if (method === 'GET') {
    sendJson(res, 200, { email: rawEmail, ok: true });
    return;
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  let body: ChatRequestBody;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON request body';
    sendJson(res, 400, { error: msg });
    return;
  }

  if (!isValidMessagesArray(body.messages)) {
    sendJson(res, 400, { error: 'Request body must include a valid non-empty messages array.' });
    return;
  }

  const messages = body.messages;

  const rawMaxTokens =
    typeof body.max_tokens === 'number' && Number.isFinite(body.max_tokens)
      ? Math.floor(body.max_tokens)
      : 16384;
  const maxTokens = Math.max(128, Math.min(32768, rawMaxTokens));
  const wantStream = body.stream !== false;

  const abortController = new AbortController();
  const onClientClose = () => {
    abortController.abort();
  };
  req.on('close', onClientClose);

  let lastErrorStatus = 502;
  let lastErrorMessage = 'All Kilo AI Gateway models are temporarily unavailable.';

  try {
    for (const model of KILO_MODELS) {
      if (abortController.signal.aborted) break;

      const sendUpstream = (msgPayload: unknown, streamFlag: boolean) =>
        fetch(KILO_GATEWAY_URL, {
          method: 'POST',
          signal: abortController.signal,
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
          detail = (await upstreamRes.text()).slice(0, 180).replace(/\s+/g, ' ').trim();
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

      res.setHeader('X-Kilo-Model', model);
      res.setHeader('Cache-Control', 'no-cache, no-transform');

      if (!wantStream || !upstreamRes.body || contentType.includes('application/json')) {
        const payloadText = await upstreamRes.text();
        if (!payloadText.trim() || /^\s*<!DOCTYPE\s+html/i.test(payloadText)) {
          lastErrorStatus = 502;
          lastErrorMessage = `${model} returned an empty or invalid response.`;
          continue;
        }
        res.statusCode = 200;
        res.setHeader(
          'Content-Type',
          contentType || 'application/json; charset=utf-8'
        );
        res.end(payloadText);
        return;
      }

      // Stream upstream SSE / text bytes cleanly to the browser
      const reader = upstreamRes.body.getReader();
      let firstRead = await reader.read();

      // Skip empty responses before writing headers so rotation can still happen
      while (!firstRead.done && (!firstRead.value || firstRead.value.byteLength === 0)) {
        firstRead = await reader.read();
      }
      if (firstRead.done || !firstRead.value) {
        reader.cancel().catch(() => {});
        lastErrorStatus = 502;
        lastErrorMessage = `${model} closed the stream without data.`;
        continue;
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', contentType || 'text/event-stream; charset=utf-8');
      res.setHeader('Connection', 'keep-alive');
      res.write(Buffer.from(firstRead.value));

      while (true) {
        if (abortController.signal.aborted) {
          reader.cancel().catch(() => {});
          break;
        }
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          res.write(Buffer.from(value));
        }
      }
      res.end();
      return;
    }

    sendJson(res, lastErrorStatus >= 400 && lastErrorStatus < 600 ? lastErrorStatus : 502, {
      error: lastErrorMessage,
    });
  } catch (err) {
    if (abortController.signal.aborted) {
      if (!res.writableEnded) res.end();
      return;
    }
    const message = err instanceof Error ? err.message : 'Upstream Kilo AI Gateway error';
    if (!res.headersSent) {
      sendJson(res, 502, { error: message });
    } else if (!res.writableEnded) {
      res.end();
    }
  } finally {
    req.off('close', onClientClose);
  }
}
