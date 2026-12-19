import type { IncomingMessage, ServerResponse } from 'node:http';

// ---------------------------------------------------------------------------
// Zero-Server-Bill /api/chat Stub (Express dev/server route)
// All AI generation runs directly from each user's browser session to Kilo AI
// (https://kilo.ai). This server holds zero AI keys and zero AI load.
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
  if (method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      zeroServerAi: true,
      provider: 'kilo-client-direct',
      streaming: false,
      connectUrl: 'https://kilo.ai',
    });
    return;
  }
  sendJson(res, 410, {
    ok: false,
    code: 'KILO_CLIENT_REQUIRED',
    connectUrl: 'https://kilo.ai',
    error:
      'Central /api/chat AI proxy has been removed for zero-server-bill scaling. Connect your free Kilo AI account directly in the browser.',
  });
}
