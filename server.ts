import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { config as loadEnv } from 'dotenv';
import { handleMultiplayerRequest, handleReferenceSearchRequest } from './functions/api/chat.ts';
import { handleGitHubCallbackRequest, handleGitHubExchangeRequest } from './functions/api/github-exchange.ts';
import { handleOpenRouterExchangeRequest } from './functions/api/openrouter-exchange.ts';
import { handleSyncAccountRequest } from './functions/api/sync-account.ts';
import { handleEdgeTtsRequest } from './functions/api/tts.ts';
import { handlePublishAppRequest } from './functions/api/publish-app.ts';
import { handleAppDbRequest } from './functions/api/app-db.ts';
import { handleCloudFnRequest } from './functions/api/cloud-fn.ts';
import { handleNexusChatRequest } from './server/nexusChatHandler.ts';

loadEnv();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.all(['/api/openrouter-exchange', '/api/openrouter-exchange/'], async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/openrouter-exchange', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
      const webReq = new Request(targetUrl.toString(), {
        method,
        headers,
        body: hasBody
          ? typeof req.body === 'string'
            ? req.body
            : JSON.stringify(req.body ?? {})
          : undefined,
      });
      const workerRes = await handleOpenRouterExchangeRequest(webReq);
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      const text = await workerRes.text();
      if (!res.writableEnded) res.end(text);
    } catch {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(500).json({ error: 'OpenRouter exchange service error.' });
      }
    }
  });

  app.all(['/api/tts', '/api/tts/'], async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/tts', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
      const webReq = new Request(targetUrl.toString(), {
        method,
        headers,
        body: hasBody
          ? typeof req.body === 'string'
            ? req.body
            : JSON.stringify(req.body ?? {})
          : undefined,
      });
      const workerRes = await handleEdgeTtsRequest(webReq);
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      const outBuf = Buffer.from(await workerRes.arrayBuffer());
      if (!res.writableEnded) res.end(outBuf);
    } catch {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(503).json({ error: 'Edge Neural TTS service unavailable.', fallback: 'browser-tts' });
      }
    }
  });

  app.all(['/api/sync-account', '/api/sync-account/'], async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/sync-account', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
      const bodyStr = hasBody
        ? typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body ?? {})
        : undefined;
      if (bodyStr && bodyStr.length > 256 * 1024) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(400).json({ error: 'Invalid or oversized sync payload.' });
        return;
      }
      const webReq = new Request(targetUrl.toString(), {
        method,
        headers,
        body: bodyStr,
      });
      const workerRes = await handleSyncAccountRequest(webReq, {
        ENDLOCK_DB_URL: process.env['ENDLOCK_DB_URL'],
      });
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      const text = await workerRes.text();
      if (!res.writableEnded) res.end(text);
    } catch {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(500).json({ error: 'Account sync service error.' });
      }
    }
  });

  app.all(['/api/publish-app', '/api/publish-app/'], async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/publish-app', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
      const bodyStr = hasBody
        ? typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body ?? {})
        : undefined;
      if (bodyStr && bodyStr.length > 768 * 1024) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(400).json({ error: 'Invalid or oversized publish payload.' });
        return;
      }
      const webReq = new Request(targetUrl.toString(), {
        method,
        headers,
        body: bodyStr,
      });
      const workerRes = await handlePublishAppRequest(webReq, {
        ENDLOCK_DB_URL: process.env['ENDLOCK_DB_URL'],
      });
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      const text = await workerRes.text();
      if (!res.writableEnded) res.end(text);
    } catch {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(500).json({ error: 'Endlock Cloud publish service error.' });
      }
    }
  });

  app.all(['/api/app-db', '/api/app-db/'], async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/app-db', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
      const bodyStr = hasBody
        ? typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body ?? {})
        : undefined;
      if (bodyStr && bodyStr.length > 64 * 1024) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(400).json({ error: 'Invalid or oversized database request payload.' });
        return;
      }
      const webReq = new Request(targetUrl.toString(), {
        method,
        headers,
        body: bodyStr,
      });
      const workerRes = await handleAppDbRequest(webReq, {
        ENDLOCK_DB_URL: process.env['ENDLOCK_DB_URL'],
      });
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      const text = await workerRes.text();
      if (!res.writableEnded) res.end(text);
    } catch {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(500).json({ error: 'Endlock DB service error.' });
      }
    }
  });

  app.all(['/api/cloud-fn', '/api/cloud-fn/'], async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/cloud-fn', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
      const bodyStr = hasBody
        ? typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body ?? {})
        : undefined;
      if (bodyStr && bodyStr.length > 52 * 1024) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(413).json({ error: 'Edge function payload exceeds 50 KB limit.' });
        return;
      }
      const webReq = new Request(targetUrl.toString(), {
        method,
        headers,
        body: bodyStr,
      });
      const workerRes = await handleCloudFnRequest(webReq, {
        ENDLOCK_DB_URL: process.env['ENDLOCK_DB_URL'],
      });
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      const text = await workerRes.text();
      if (!res.writableEnded) res.end(text);
    } catch {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(500).json({ error: 'Endlock Edge Function service error.' });
      }
    }
  });

  app.all(['/api/github-exchange', '/api/github-exchange/'], async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/github-exchange', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
      const bodyStr = hasBody
        ? typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body ?? {})
        : undefined;
      const webReq = new Request(targetUrl.toString(), { method, headers, body: bodyStr });
      const workerRes = await handleGitHubExchangeRequest(webReq, {
        GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
        GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
        APP_URL: process.env.APP_URL,
      });
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => {
        if (key.toLowerCase() !== 'set-cookie') res.setHeader(key, val);
      });
      const setCookies = workerRes.headers.getSetCookie?.() || [];
      if (setCookies.length > 0) res.setHeader('Set-Cookie', setCookies);
      const text = await workerRes.text();
      if (!res.writableEnded) res.end(text);
    } catch {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(500).json({ error: 'GitHub OAuth service error.' });
      }
    }
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/auth/callback', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const workerRes = await handleGitHubCallbackRequest(
        new Request(targetUrl.toString(), { method: 'GET', headers }),
        {
          GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
          GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
          APP_URL: process.env.APP_URL,
        }
      );
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => {
        if (key.toLowerCase() !== 'set-cookie') res.setHeader(key, val);
      });
      const setCookies = workerRes.headers.getSetCookie?.() || [];
      if (setCookies.length > 0) res.setHeader('Set-Cookie', setCookies);
      const html = await workerRes.text();
      if (!res.writableEnded) res.end(html);
    } catch {
      if (!res.headersSent) {
        res.status(500).type('html').send('<p>GitHub OAuth callback failed. You can close this window.</p>');
      }
    }
  });

  app.all(['/api/chat', '/api/chat/'], async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    try {
      const proto = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${proto}://${req.headers.host || `127.0.0.1:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl || req.url || '/api/chat', origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (k.toLowerCase() === 'content-length') continue;
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }
      const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
      const webReq = new Request(targetUrl.toString(), {
        method,
        headers,
        body: hasBody
          ? typeof req.body === 'string'
            ? req.body
            : JSON.stringify(req.body ?? {})
          : undefined,
      });
      const workerRes = await handleNexusChatRequest(webReq, {
        ENDLOCK_DB_URL: process.env['ENDLOCK_DB_URL'],
      });
      res.status(workerRes.status);
      workerRes.headers.forEach((val, key) => res.setHeader(key, val));
      if (!workerRes.body) {
        const text = await workerRes.text();
        res.end(text);
        return;
      }
      res.flushHeaders?.();
      const reader = workerRes.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && !res.writableEnded) {
          res.write(Buffer.from(value));
        }
      }
      if (!res.writableEnded) res.end();
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ ok: false, error: 'Endlock Nexus /api/chat unavailable.' });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.use(['/api/completions'], (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(410).json({
      ok: false,
      code: 'USE_ENDLOCK_NEXUS_CHAT',
      error: 'Use POST /api/chat powered by the Endlock Nexus Engine.',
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

  // Lightweight in-memory SSE relay for Endlock Studio "Build With a Friend" rooms
  type CollabSubscriber = { clientId: string; res: express.Response };
  const collabRooms = new Map<string, { clients: Set<CollabSubscriber>; seen: Set<string>; recent: string[]; updatedAt: number }>();

  const pruneCollabRooms = () => {
    const cutoff = Date.now() - 1000 * 60 * 60;
    for (const [code, room] of collabRooms.entries()) {
      if (room.clients.size === 0 && room.updatedAt < cutoff) {
        collabRooms.delete(code);
      }
    }
  };
  const getOrCreateCollabRoom = (raw: string) => {
    const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!code) return null;
    let room = collabRooms.get(code);
    if (!room) {
      pruneCollabRooms();
      room = { clients: new Set(), seen: new Set(), recent: [], updatedAt: Date.now() };
      collabRooms.set(code, room);
    }
    room.updatedAt = Date.now();
    return { code, room };
  };

  app.get('/api/collab/stream', (req, res) => {
    const entry = getOrCreateCollabRoom(String(req.query.room || ''));
    if (!entry) {
      res.status(400).json({ ok: false, error: 'Invalid room code.' });
      return;
    }
    const clientId = String(req.query.client || 'guest').slice(0, 32);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sub: CollabSubscriber = { clientId, res };
    entry.room.clients.add(sub);
    res.write(': connected\n\n');

    // Replay last 10 events so joining devices catch up cleanly
    for (const line of entry.room.recent.slice(-10)) {
      if (!res.writableEnded) res.write(`data: ${line}\n\n`);
    }

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) res.write(': ping\n\n');
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      entry.room.clients.delete(sub);
      entry.room.updatedAt = Date.now();
    });
  });

  app.post('/api/collab/event', (req, res) => {
    const env = req.body as { eventId?: string; roomCode?: string; clientId?: string; ts?: number; payload?: unknown };
    if (!env || typeof env !== 'object' || !env.eventId || !env.roomCode || !env.payload) {
      res.status(400).json({ ok: false, error: 'Invalid collab event.' });
      return;
    }
    const entry = getOrCreateCollabRoom(env.roomCode);
    if (!entry) {
      res.status(400).json({ ok: false, error: 'Invalid room code.' });
      return;
    }
    const id = String(env.eventId).slice(0, 80);
    if (entry.room.seen.has(id)) {
      res.status(200).json({ ok: true, deduped: true });
      return;
    }
    entry.room.seen.add(id);
    if (entry.room.seen.size > 500) {
      const oldest = entry.room.seen.values().next().value;
      if (oldest) entry.room.seen.delete(oldest);
    }

    const serialized = JSON.stringify({
      eventId: id,
      roomCode: entry.code,
      clientId: String(env.clientId || 'guest').slice(0, 32),
      ts: Number(env.ts) || Date.now(),
      payload: env.payload,
    });
    if (serialized.length <= 250000) {
      entry.room.recent.push(serialized);
      if (entry.room.recent.length > 20) entry.room.recent.shift();
    }

    for (const sub of entry.room.clients) {
      if (!sub.res.writableEnded) {
        sub.res.write(`data: ${serialized}\n\n`);
      }
    }
    res.status(200).json({ ok: true, clients: entry.room.clients.size });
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
