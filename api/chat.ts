import type { IncomingMessage, ServerResponse } from 'node:http';

// ---------------------------------------------------------------------------
// Zero-Server-Bill /api/chat Stub
// All AI generation runs directly from each user's browser session via Kado
// (https://kado.so). This endpoint holds zero AI keys and zero AI load.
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
    code: 'KADO_CLIENT_REQUIRED',
    connectUrl: 'https://kado.so',
    error:
      'Central /api/chat AI proxy has been removed. Sign in with Kado (https://kado.so) directly in your browser for 1,000 free requests/day.',
  });
}
