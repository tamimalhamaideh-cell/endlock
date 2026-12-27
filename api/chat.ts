import type { IncomingMessage, ServerResponse } from 'node:http';

// ---------------------------------------------------------------------------
// Zero-Server-Bill /api/chat Stub
// All AI generation runs directly inside the user's browser via our 2-Layer
// Hybrid Brain (WebGPU Neural AI cached in OPFSDiskVault + 10-Engine Titan Core).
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
    code: 'LOCAL_HYBRID_BRAIN_ONLY',
    error:
      'Central /api/chat AI proxy has been removed. All generation runs locally in your browser via the 2-Layer Hybrid Brain (0 API keys, $0 server cost).',
  });
}
