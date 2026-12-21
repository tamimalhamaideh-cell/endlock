import type { IncomingMessage, ServerResponse } from 'node:http';

// ---------------------------------------------------------------------------
// Zero-Server-Bill /api/chat Stub
// All AI generation runs directly from each user's browser session via
// OpenRouter OAuth PKCE (https://openrouter.ai/auth). Zero backend keys held.
// ---------------------------------------------------------------------------

interface ResLike extends ServerResponse {
  status?: (code: number) => ResLike;
  json?: (payload: unknown) => void;
}

function sendJson(res: ResLike, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  if (typeof res.json === 'function' && typeof res.status === 'function') {
    const statusRes = res.status(statusCode);
    if (typeof statusRes?.json === 'function') {
      statusRes.json(payload);
      return;
    }
  }
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ResLike): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  sendJson(res, 410, {
    ok: false,
    code: 'OPENROUTER_OAUTH_REQUIRED',
    connectUrl: 'https://openrouter.ai/auth',
    error:
      'Central /api/chat AI proxy has been removed. Sign in with Email via OpenRouter OAuth PKCE directly in your browser for 50 free requests/day.',
  });
}
