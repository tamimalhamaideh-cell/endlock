import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import type {IncomingMessage, ServerResponse} from 'http';
import os from 'os';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {handleGitHubCallbackRequest, handleGitHubExchangeRequest} from './functions/api/github-exchange.ts';
import {handleOpenRouterExchangeRequest} from './functions/api/openrouter-exchange.ts';
import {handleSyncAccountRequest} from './functions/api/sync-account.ts';
import {handleEdgeTtsRequest} from './functions/api/tts.ts';
import {handlePublishAppRequest} from './functions/api/publish-app.ts';
import {handleAppDbRequest} from './functions/api/app-db.ts';
import {handleCloudFnRequest} from './functions/api/cloud-fn.ts';

interface DevFeedbackEntry {
  id: string;
  type: 'bug' | 'feature' | 'other';
  message: string;
  email?: string;
  language?: string;
  page?: string;
  createdAt: string;
  resolved: boolean;
}

const DEV_FEEDBACK_FILE = path.join(os.tmpdir(), 'endlock-dev-feedback.json');
const DEV_PIN_FILE = path.join(os.tmpdir(), 'endlock-dev-admin-pin.json');
const DEV_PIN_MAX_FAILURES = 5;
const DEV_PIN_WINDOW_MS = 15 * 60 * 1000;
const devPinFailures = new Map<string, {count: number; resetAt: number}>();

function readDevFeedback(): DevFeedbackEntry[] {
  try {
    if (fs.existsSync(DEV_FEEDBACK_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DEV_FEEDBACK_FILE, 'utf8')) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.slice(0, 200) as DevFeedbackEntry[];
      }
    }
  } catch {
    // ignore dev feedback file read errors
  }
  return [];
}

function writeDevFeedback(items: DevFeedbackEntry[]): void {
  try {
    fs.writeFileSync(DEV_FEEDBACK_FILE, JSON.stringify(items.slice(0, 200)), 'utf8');
  } catch {
    // ignore dev feedback file write errors
  }
}

function readDevClaimedPin(): {salt: string; hash: string} | null {
  try {
    if (fs.existsSync(DEV_PIN_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DEV_PIN_FILE, 'utf8')) as {
        salt?: unknown;
        hash?: unknown;
      };
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        return {salt: parsed.salt, hash: parsed.hash};
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function writeDevClaimedPin(pin: string): void {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.createHash('sha256').update(`${salt}:${pin}`).digest('hex');
  try {
    fs.writeFileSync(DEV_PIN_FILE, JSON.stringify({salt, hash}), 'utf8');
  } catch {
    // ignore
  }
}

function constantTimeStrEquals(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function getDevClientKey(req: IncomingMessage): string {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xff || String(req.socket?.remoteAddress || 'dev-client');
}

function verifyDevPin(
  pin: string,
  clientKey: string
): {ok: boolean; setupRequired?: boolean; rateLimited?: boolean; retryAfterSec?: number} {
  const now = Date.now();
  const bucket = devPinFailures.get(clientKey);
  if (bucket) {
    if (now >= bucket.resetAt) {
      devPinFailures.delete(clientKey);
    } else if (bucket.count >= DEV_PIN_MAX_FAILURES) {
      return {
        ok: false,
        rateLimited: true,
        retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      };
    }
  }

  const configured = (process.env.ADMIN_PIN || '').trim();
  const claimed = configured ? null : readDevClaimedPin();
  if (!configured && !claimed) {
    return {ok: false, setupRequired: true};
  }

  const trimmed = pin.trim();
  let matched = false;
  if (trimmed) {
    if (configured) {
      matched = constantTimeStrEquals(trimmed, configured);
    } else if (claimed) {
      const candidateHash = crypto
        .createHash('sha256')
        .update(`${claimed.salt}:${trimmed}`)
        .digest('hex');
      matched = constantTimeStrEquals(candidateHash, claimed.hash);
    }
  }

  if (!matched) {
    const existing = devPinFailures.get(clientKey);
    if (!existing || now >= existing.resetAt) {
      devPinFailures.set(clientKey, {count: 1, resetAt: now + DEV_PIN_WINDOW_MS});
    } else {
      existing.count += 1;
    }
    return {ok: false};
  }

  devPinFailures.delete(clientKey);
  return {ok: true};
}

async function readDevJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 10 * 1024 * 1024) {
      throw new Error('Payload too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function devFeedbackPlugin(): Plugin {
  return {
    name: 'endlock-dev-feedback',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const reqUrl = new URL(req.url || '/', 'http://localhost');
        const pathname = reqUrl.pathname;
        const method = (req.method || 'GET').toUpperCase();

        if (pathname === '/api/openrouter-exchange' || pathname === '/api/openrouter-exchange/') {
          try {
            const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
            const host = String(req.headers.host || 'localhost:3000');
            const targetUrl = new URL(req.url || pathname, `${proto}://${host}`);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) {
              if (k.toLowerCase() === 'content-length') continue;
              if (typeof v === 'string') headers.set(k, v);
              else if (Array.isArray(v)) headers.set(k, v.join(', '));
            }
            const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
            let bodyText: string | undefined;
            if (hasBody) {
              const chunks: Buffer[] = [];
              let total = 0;
              for await (const chunk of req) {
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                total += buf.length;
                if (total > 16 * 1024) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                  res.setHeader('Cache-Control', 'no-store');
                  res.end(JSON.stringify({error: 'Invalid or oversized request payload.'}));
                  return;
                }
                chunks.push(buf);
              }
              bodyText = Buffer.concat(chunks).toString('utf8');
            }
            const workerRes = await handleOpenRouterExchangeRequest(
              new Request(targetUrl.toString(), {method, headers, body: bodyText})
            );
            res.statusCode = workerRes.status;
            workerRes.headers.forEach((val, key) => res.setHeader(key, val));
            const outText = await workerRes.text();
            res.end(outText);
          } catch {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify({error: 'OpenRouter exchange proxy error.'}));
          }
          return;
        }

        if (pathname === '/api/tts' || pathname === '/api/tts/') {
          try {
            const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
            const host = String(req.headers.host || 'localhost:3000');
            const targetUrl = new URL(req.url || pathname, `${proto}://${host}`);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) {
              if (k.toLowerCase() === 'content-length') continue;
              if (typeof v === 'string') headers.set(k, v);
              else if (Array.isArray(v)) headers.set(k, v.join(', '));
            }
            const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
            let bodyText: string | undefined;
            if (hasBody) {
              const chunks: Buffer[] = [];
              let total = 0;
              for await (const chunk of req) {
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                total += buf.length;
                if (total > 16 * 1024) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                  res.setHeader('Cache-Control', 'no-store');
                  res.end(JSON.stringify({error: 'Invalid or oversized request payload.'}));
                  return;
                }
                chunks.push(buf);
              }
              bodyText = Buffer.concat(chunks).toString('utf8');
            }
            const workerRes = await handleEdgeTtsRequest(
              new Request(targetUrl.toString(), {method, headers, body: bodyText})
            );
            res.statusCode = workerRes.status;
            workerRes.headers.forEach((val, key) => res.setHeader(key, val));
            const outBuf = Buffer.from(await workerRes.arrayBuffer());
            res.end(outBuf);
          } catch {
            res.statusCode = 503;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify({error: 'Edge Neural TTS proxy error.', fallback: 'browser-tts'}));
          }
          return;
        }

        if (pathname === '/api/sync-account' || pathname === '/api/sync-account/') {
          try {
            const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
            const host = String(req.headers.host || 'localhost:3000');
            const targetUrl = new URL(req.url || pathname, `${proto}://${host}`);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) {
              if (k.toLowerCase() === 'content-length') continue;
              if (typeof v === 'string') headers.set(k, v);
              else if (Array.isArray(v)) headers.set(k, v.join(', '));
            }
            const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
            let bodyText: string | undefined;
            if (hasBody) {
              const chunks: Buffer[] = [];
              let total = 0;
              for await (const chunk of req) {
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                total += buf.length;
                if (total > 256 * 1024) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                  res.setHeader('Cache-Control', 'no-store');
                  res.end(JSON.stringify({error: 'Invalid or oversized sync payload.'}));
                  return;
                }
                chunks.push(buf);
              }
              bodyText = Buffer.concat(chunks).toString('utf8');
            }
            const workerRes = await handleSyncAccountRequest(
              new Request(targetUrl.toString(), {method, headers, body: bodyText}),
              {ENDLOCK_DB_URL: process.env['ENDLOCK_DB_URL']}
            );
            res.statusCode = workerRes.status;
            workerRes.headers.forEach((val, key) => res.setHeader(key, val));
            const outText = await workerRes.text();
            res.end(outText);
          } catch {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify({error: 'Account sync proxy error.'}));
          }
          return;
        }

        if (pathname === '/api/publish-app' || pathname === '/api/publish-app/') {
          try {
            const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
            const host = String(req.headers.host || 'localhost:3000');
            const targetUrl = new URL(req.url || pathname, `${proto}://${host}`);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) {
              if (k.toLowerCase() === 'content-length') continue;
              if (typeof v === 'string') headers.set(k, v);
              else if (Array.isArray(v)) headers.set(k, v.join(', '));
            }
            const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
            let bodyText: string | undefined;
            if (hasBody) {
              const chunks: Buffer[] = [];
              let total = 0;
              for await (const chunk of req) {
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                total += buf.length;
                if (total > 768 * 1024) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                  res.setHeader('Cache-Control', 'no-store');
                  res.end(JSON.stringify({error: 'Invalid or oversized publish payload.'}));
                  return;
                }
                chunks.push(buf);
              }
              bodyText = Buffer.concat(chunks).toString('utf8');
            }
            const workerRes = await handlePublishAppRequest(
              new Request(targetUrl.toString(), {method, headers, body: bodyText}),
              {ENDLOCK_DB_URL: process.env['ENDLOCK_DB_URL']}
            );
            res.statusCode = workerRes.status;
            workerRes.headers.forEach((val, key) => res.setHeader(key, val));
            const outText = await workerRes.text();
            res.end(outText);
          } catch {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify({error: 'Endlock Cloud publish proxy error.'}));
          }
          return;
        }

        if (pathname === '/api/app-db' || pathname === '/api/app-db/') {
          try {
            const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
            const host = String(req.headers.host || 'localhost:3000');
            const targetUrl = new URL(req.url || pathname, `${proto}://${host}`);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) {
              if (k.toLowerCase() === 'content-length') continue;
              if (typeof v === 'string') headers.set(k, v);
              else if (Array.isArray(v)) headers.set(k, v.join(', '));
            }
            const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
            let bodyText: string | undefined;
            if (hasBody) {
              const chunks: Buffer[] = [];
              let total = 0;
              for await (const chunk of req) {
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                total += buf.length;
                if (total > 64 * 1024) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                  res.setHeader('Cache-Control', 'no-store');
                  res.end(JSON.stringify({error: 'Invalid or oversized database payload.'}));
                  return;
                }
                chunks.push(buf);
              }
              bodyText = Buffer.concat(chunks).toString('utf8');
            }
            const workerRes = await handleAppDbRequest(
              new Request(targetUrl.toString(), {method, headers, body: bodyText}),
              {ENDLOCK_DB_URL: process.env['ENDLOCK_DB_URL']}
            );
            res.statusCode = workerRes.status;
            workerRes.headers.forEach((val, key) => res.setHeader(key, val));
            const outText = await workerRes.text();
            res.end(outText);
          } catch {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify({error: 'Endlock DB proxy error.'}));
          }
          return;
        }

        if (pathname === '/api/cloud-fn' || pathname === '/api/cloud-fn/') {
          try {
            const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
            const host = String(req.headers.host || 'localhost:3000');
            const targetUrl = new URL(req.url || pathname, `${proto}://${host}`);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) {
              if (k.toLowerCase() === 'content-length') continue;
              if (typeof v === 'string') headers.set(k, v);
              else if (Array.isArray(v)) headers.set(k, v.join(', '));
            }
            const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
            let bodyText: string | undefined;
            if (hasBody) {
              const chunks: Buffer[] = [];
              let total = 0;
              for await (const chunk of req) {
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                total += buf.length;
                if (total > 52 * 1024) {
                  res.statusCode = 413;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                  res.setHeader('Cache-Control', 'no-store');
                  res.end(JSON.stringify({error: 'Edge function payload exceeds 50 KB limit.'}));
                  return;
                }
                chunks.push(buf);
              }
              bodyText = Buffer.concat(chunks).toString('utf8');
            }
            const workerRes = await handleCloudFnRequest(
              new Request(targetUrl.toString(), {method, headers, body: bodyText}),
              {ENDLOCK_DB_URL: process.env['ENDLOCK_DB_URL']}
            );
            res.statusCode = workerRes.status;
            workerRes.headers.forEach((val, key) => res.setHeader(key, val));
            const outText = await workerRes.text();
            res.end(outText);
          } catch {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify({error: 'Endlock Edge Function proxy error.'}));
          }
          return;
        }

        if (pathname === '/api/github-exchange' || pathname === '/api/github-exchange/') {
          try {
            const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
            const host = String(req.headers.host || 'localhost:3000');
            const targetUrl = new URL(req.url || pathname, `${proto}://${host}`);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) {
              if (k.toLowerCase() === 'content-length') continue;
              if (typeof v === 'string') headers.set(k, v);
              else if (Array.isArray(v)) headers.set(k, v.join(', '));
            }
            const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
            let bodyText: string | undefined;
            if (hasBody) {
              const chunks: Buffer[] = [];
              let total = 0;
              for await (const chunk of req) {
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                total += buf.length;
                if (total > 2 * 1024 * 1024) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json; charset=utf-8');
                  res.setHeader('Cache-Control', 'no-store');
                  res.end(JSON.stringify({error: 'Invalid or oversized request payload.'}));
                  return;
                }
                chunks.push(buf);
              }
              bodyText = Buffer.concat(chunks).toString('utf8');
            }
            const workerRes = await handleGitHubExchangeRequest(
              new Request(targetUrl.toString(), {method, headers, body: bodyText}),
              {
                GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
                GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
                APP_URL: process.env.APP_URL,
              }
            );
            res.statusCode = workerRes.status;
            workerRes.headers.forEach((val, key) => {
              if (key.toLowerCase() !== 'set-cookie') res.setHeader(key, val);
            });
            const setCookies = workerRes.headers.getSetCookie?.() || [];
            if (setCookies.length > 0) res.setHeader('Set-Cookie', setCookies);
            const outText = await workerRes.text();
            res.end(outText);
          } catch {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify({error: 'GitHub OAuth proxy error.'}));
          }
          return;
        }

        if (pathname === '/auth/callback' || pathname === '/auth/callback/') {
          try {
            const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
            const host = String(req.headers.host || 'localhost:3000');
            const targetUrl = new URL(req.url || pathname, `${proto}://${host}`);
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) {
              if (typeof v === 'string') headers.set(k, v);
              else if (Array.isArray(v)) headers.set(k, v.join(', '));
            }
            const workerRes = await handleGitHubCallbackRequest(
              new Request(targetUrl.toString(), {method: 'GET', headers}),
              {
                GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
                GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
                APP_URL: process.env.APP_URL,
              }
            );
            res.statusCode = workerRes.status;
            workerRes.headers.forEach((val, key) => {
              if (key.toLowerCase() !== 'set-cookie') res.setHeader(key, val);
            });
            const setCookies = workerRes.headers.getSetCookie?.() || [];
            if (setCookies.length > 0) res.setHeader('Set-Cookie', setCookies);
            const outHtml = await workerRes.text();
            res.end(outHtml);
          } catch {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end('<p>GitHub OAuth callback error. You can close this window.</p>');
          }
          return;
        }

        if (pathname === '/api/feedback' || pathname === '/api/feedback/') {
          const headerPin = String(req.headers['x-admin-pin'] || '');
          const clientKey = getDevClientKey(req);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          if (method === 'OPTIONS') {
            res.statusCode = 204;
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-pin');
            res.end();
            return;
          }
          if (method === 'GET') {
            const auth = verifyDevPin(headerPin, clientKey);
            if (!auth.ok) {
              if (auth.rateLimited) {
                res.statusCode = 429;
                res.setHeader('Retry-After', String(auth.retryAfterSec ?? 900));
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'Too many failed PIN attempts. Please try again later.',
                  })
                );
                return;
              }
              res.statusCode = 401;
              res.end(
                JSON.stringify({
                  ok: false,
                  ...(auth.setupRequired ? {setupRequired: true} : {}),
                  error: auth.setupRequired
                    ? 'Owner PIN is not set yet. Create an Owner PIN to claim this inbox or set ADMIN_PIN in environment secrets.'
                    : 'Invalid owner PIN.',
                })
              );
              return;
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ok: true, items: readDevFeedback()}));
            return;
          }
          if (method === 'DELETE') {
            const auth = verifyDevPin(headerPin, clientKey);
            if (!auth.ok) {
              if (auth.rateLimited) {
                res.statusCode = 429;
                res.setHeader('Retry-After', String(auth.retryAfterSec ?? 900));
                res.end(
                  JSON.stringify({
                    ok: false,
                    error: 'Too many failed PIN attempts. Please try again later.',
                  })
                );
                return;
              }
              res.statusCode = 401;
              res.end(JSON.stringify({ok: false, error: 'Invalid owner PIN.'}));
              return;
            }
            const targetId = (reqUrl.searchParams.get('id') || '').trim();
            const current = readDevFeedback();
            const next =
              targetId === 'resolved'
                ? current.filter(item => !item.resolved)
                : targetId
                  ? current.filter(item => item.id !== targetId)
                  : [];
            writeDevFeedback(next);
            res.statusCode = 200;
            res.end(JSON.stringify({ok: true, items: next}));
            return;
          }
          if (method === 'POST') {
            try {
              const body = await readDevJsonBody(req);
              const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';
              if (action === 'setup-pin') {
                const configured = (process.env.ADMIN_PIN || '').trim();
                if (configured || readDevClaimedPin()) {
                  res.statusCode = 403;
                  res.end(JSON.stringify({ok: false, error: 'Owner PIN is already configured.'}));
                  return;
                }
                const newPin = typeof body.pin === 'string' ? body.pin.trim() : '';
                if (newPin.length < 4 || newPin.length > 64) {
                  res.statusCode = 400;
                  res.end(
                    JSON.stringify({
                      ok: false,
                      error: 'Owner PIN must be between 4 and 64 characters.',
                    })
                  );
                  return;
                }
                writeDevClaimedPin(newPin);
                res.statusCode = 200;
                res.end(JSON.stringify({ok: true, items: readDevFeedback()}));
                return;
              }
              if (action === 'resolve' || action === 'delete' || action === 'clear-resolved') {
                const supplied = (typeof body.pin === 'string' ? body.pin : '') || headerPin;
                const auth = verifyDevPin(supplied, clientKey);
                if (!auth.ok) {
                  if (auth.rateLimited) {
                    res.statusCode = 429;
                    res.setHeader('Retry-After', String(auth.retryAfterSec ?? 900));
                    res.end(
                      JSON.stringify({
                        ok: false,
                        error: 'Too many failed PIN attempts. Please try again later.',
                      })
                    );
                    return;
                  }
                  res.statusCode = 401;
                  res.end(JSON.stringify({ok: false, error: 'Invalid owner PIN.'}));
                  return;
                }
                const targetId = typeof body.id === 'string' ? body.id.trim() : '';
                const current = readDevFeedback();
                let next = current;
                if (action === 'clear-resolved') {
                  next = current.filter(item => !item.resolved);
                } else if (action === 'delete' && targetId) {
                  next = current.filter(item => item.id !== targetId);
                } else if (action === 'resolve' && targetId) {
                  next = current.map(item =>
                    item.id === targetId ? {...item, resolved: !item.resolved} : item
                  );
                }
                writeDevFeedback(next);
                res.statusCode = 200;
                res.end(JSON.stringify({ok: true, items: next}));
                return;
              }
              const rawType = typeof body.type === 'string' ? body.type.trim().toLowerCase() : 'bug';
              const type: DevFeedbackEntry['type'] =
                rawType === 'feature' ? 'feature' : rawType === 'other' ? 'other' : 'bug';
              const message =
                typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
              if (message.length < 3) {
                res.statusCode = 400;
                res.end(JSON.stringify({ok: false, error: 'Please enter at least a few characters.'}));
                return;
              }
              const email =
                typeof body.email === 'string' ? body.email.trim().slice(0, 120) : undefined;
              const language =
                typeof body.language === 'string' ? body.language.trim().slice(0, 16) : undefined;
              const page =
                typeof body.page === 'string' ? body.page.trim().slice(0, 80) : undefined;
              const entry: DevFeedbackEntry = {
                id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                type,
                message,
                ...(email ? {email} : {}),
                ...(language ? {language} : {}),
                ...(page ? {page} : {}),
                createdAt: new Date().toISOString(),
                resolved: false,
              };
              const current = readDevFeedback();
              writeDevFeedback([entry, ...current]);
              res.statusCode = 201;
              res.end(JSON.stringify({ok: true, id: entry.id}));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ok: false, error: 'Invalid JSON request body.'}));
            }
            return;
          }
          res.statusCode = 405;
          res.end(JSON.stringify({ok: false, error: 'Method not allowed'}));
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    base: '/',
    plugins: [
      react(),
      tailwindcss(),
      devFeedbackPlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    build: {
      minify: 'esbuild',
      sourcemap: false,
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
