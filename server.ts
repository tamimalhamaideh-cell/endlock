import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { config as loadEnv } from 'dotenv';
import { handleKadoChatRequest, handleMultiplayerRequest, handleReferenceSearchRequest } from './functions/api/chat.ts';

loadEnv();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.all(['/api/kado/chat', '/api/kado/chat/'], async (req, res) => {
    const method = (req.method || 'POST').toUpperCase();
    const abortController = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) abortController.abort();
    };
    res.on('close', onClose);
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/kado/chat', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        const lower = k.toLowerCase();
        if (lower === 'content-length' || lower === 'authorization' || lower === 'cookie') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      if (req.ip && !headers.has('x-forwarded-for')) {
        headers.set('x-forwarded-for', req.ip);
      }
      const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
      const bodyStr = hasBody
        ? typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body ?? {})
        : undefined;
      const webReq = new Request(targetUrl.toString(), {
        method,
        headers,
        body: bodyStr,
        signal: abortController.signal,
      });
      const workerRes = await handleKadoChatRequest(webReq, {
        ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
        KADO_API_KEY: process.env.KADO_API_KEY,
      });
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      if (!workerRes.body) {
        res.end();
        return;
      }
      const ct = (workerRes.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/event-stream')) {
        res.flushHeaders?.();
        const reader = workerRes.body.getReader();
        try {
          while (true) {
            if (abortController.signal.aborted || res.writableEnded) break;
            const { done, value } = await reader.read();
            if (done) break;
            if (value && value.length > 0 && !res.writableEnded) {
              res.write(Buffer.from(value));
            }
          }
        } finally {
          reader.releaseLock();
          if (!res.writableEnded) res.end();
        }
        return;
      }
      const text = await workerRes.text();
      if (!res.writableEnded) res.send(text);
    } catch {
      if (!abortController.signal.aborted && !res.headersSent) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(502).json({ ok: false, error: 'Unable to reach Kado right now. Please try again.' });
      } else if (!res.writableEnded) {
        res.end();
      }
    } finally {
      res.off('close', onClose);
    }
  });

  app.use(['/api/chat', '/api/completions'], (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(410).json({
      ok: false,
      code: 'USE_KADO_PROXY',
      error: 'Legacy /api/chat endpoint has been retired. Use /api/kado/chat instead.',
    });
  });

  app.get(['/api/reference-search', '/api/reference-search/'], async (req, res) => {
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/reference-search', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const webReq = new Request(targetUrl.toString(), { method: 'GET', headers });
      const workerRes = await handleReferenceSearchRequest(
        webReq,
        { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } },
        targetUrl
      );
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      const text = await workerRes.text();
      if (!res.writableEnded) res.send(text);
    } catch {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(502).json({ ok: false, error: 'Reference lookup unavailable.' });
      }
    }
  });

  app.all(['/api/multiplayer', '/api/multiplayer/'], async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.status(204).end();
      return;
    }
    try {
      const origin = `http://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/multiplayer', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      if (req.ip && !headers.has('x-forwarded-for')) {
        headers.set('x-forwarded-for', req.ip);
      }
      const hasBody = method !== 'GET' && method !== 'HEAD';
      const bodyStr = hasBody
        ? (typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}))
        : undefined;
      const webReq = new Request(targetUrl.toString(), {
        method,
        headers,
        body: bodyStr,
      });
      const workerRes = await handleMultiplayerRequest(
        webReq,
        { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } },
        targetUrl
      );
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      const text = await workerRes.text();
      res.status(workerRes.status).send(text);
    } catch {
      res.status(500).json({ ok: false, error: 'Multiplayer service error.' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req, res) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
