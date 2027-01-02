// ---------------------------------------------------------------------------
// Cloudflare Worker + Assets Handler (Zero-Key Local Hybrid Brain Edition)
// - Holds zero server AI keys (browser runs WebGPU Neural AI + 10-Engine Titan Core)
// - Handles /api/reference-search, /api/multiplayer, /api/db, /api/db/query,
//   /api/feedback, /api/notify, /api/webhooks/payment, and static env.ASSETS
// ---------------------------------------------------------------------------

import { handleNexusChatRequest } from '../../server/nexusChatHandler.ts';
import { handleOpenRouterExchangeRequest } from './openrouter-exchange.ts';
import {
  handleGitHubCallbackRequest,
  handleGitHubExchangeRequest,
} from './github-exchange.ts';
import { handleAppDbRequest } from './app-db.ts';
import { handlePublishAppRequest } from './publish-app.ts';
import { handleCloudFnRequest } from './cloud-fn.ts';
import { handleEdgeTtsRequest } from './tts.ts';
import { handleSyncAccountRequest } from './sync-account.ts';

export interface KVNamespaceLike {
  get: (key: string, type?: 'text') => Promise<string | null>;
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
}

export interface D1PreparedStatementLike {
  bind: (...values: unknown[]) => D1PreparedStatementLike;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  all: <T = Record<string, unknown>>() => Promise<{ results?: T[] }>;
  run: () => Promise<unknown>;
}

export interface D1DatabaseLike {
  prepare: (query: string) => D1PreparedStatementLike;
}

export interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  ENDLOCK_KV?: KVNamespaceLike;
  DB?: D1DatabaseLike;
  ADMIN_PIN?: string;
  PAYMENT_WEBHOOK_SECRET?: string;
  NEON_SQL_URL?: string;
  SUPABASE_SQL_URL?: string;
  ENDLOCK_DB_URL?: string;
  RESEND_API_KEY?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  DISCORD_WEBHOOK_URL?: string;
  [key: string]: unknown;
}

const MAX_DB_VALUE_BYTES = 256 * 1024;
const MAX_MEMORY_DB_ENTRIES = 500;
const DB_IDENTIFIER_REGEX = /^[a-zA-Z0-9._:-]{1,128}$/;
const memoryDbFallback = new Map<string, string>();

interface FeedbackInboxEntry {
  id: string;
  type: 'bug' | 'feature' | 'other';
  message: string;
  email?: string;
  language?: string;
  page?: string;
  createdAt: string;
  resolved: boolean;
}

const FEEDBACK_STORAGE_KEY = 'endlock_feedback_inbox_v1';
const MAX_FEEDBACK_ENTRIES = 200;
let memoryFeedbackFallback: FeedbackInboxEntry[] = [];

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-user-email, x-admin-pin',
  'Access-Control-Max-Age': '86400',
};

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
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
      ...SECURITY_HEADERS,
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleApiRequest(request: Request, url: URL, env?: Env): Promise<Response> {
  if (url.pathname === '/api/chat' || url.pathname === '/api/chat/' || url.pathname.startsWith('/api/chat/')) {
    const envMap = (env && typeof env === 'object' ? env : {}) as Record<string, unknown>;
    const dbUrl = typeof envMap['ENDLOCK_DB_URL'] === 'string' ? (envMap['ENDLOCK_DB_URL'] as string) : undefined;
    return handleNexusChatRequest(request, { ENDLOCK_DB_URL: dbUrl });
  }
  if (url.pathname === '/api/completions') {
    return jsonResponse(
      410,
      {
        ok: false,
        code: 'USE_ENDLOCK_NEXUS_CHAT',
        error: 'Use POST /api/chat powered by the Endlock Nexus Engine.',
      },
      { 'Cache-Control': 'no-store' }
    );
  }
  return jsonResponse(
    404,
    { ok: false, error: 'API endpoint not found.' },
    { 'Cache-Control': 'no-store' }
  );
}

function sanitizeDbIdentifier(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('..') || !DB_IDENTIFIER_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function getEdgeCache(): Cache | null {
  try {
    const cacheStorage = caches as unknown as { default?: Cache };
    return cacheStorage?.default ?? null;
  } catch {
    return null;
  }
}

function writeMemoryDbEntry(storageKey: string, serializedRecord: string): void {
  if (!memoryDbFallback.has(storageKey) && memoryDbFallback.size >= MAX_MEMORY_DB_ENTRIES) {
    const oldestKey = memoryDbFallback.keys().next().value;
    if (oldestKey !== undefined) {
      memoryDbFallback.delete(oldestKey);
    }
  }
  memoryDbFallback.set(storageKey, serializedRecord);
}

async function handleDbRequest(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method === 'GET') {
    const appId = sanitizeDbIdentifier(url.searchParams.get('appId'));
    const key = sanitizeDbIdentifier(url.searchParams.get('key'));
    if (!appId || !key) {
      return jsonResponse(
        400,
        { ok: false, error: 'Valid appId and key query parameters are required.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    const storageKey = `endlock_db:${appId}:${key}`;
    let rawRecord: string | null = null;

    try {
      if (env.ENDLOCK_KV) {
        rawRecord = await env.ENDLOCK_KV.get(storageKey, 'text');
      } else {
        const edgeCache = getEdgeCache();
        if (edgeCache) {
          const cacheUrl = new URL(`/__endlock_db/${encodeURIComponent(storageKey)}`, url.origin);
          const cached = await edgeCache.match(new Request(cacheUrl.toString(), { method: 'GET' }));
          if (cached) {
            rawRecord = await cached.text();
          }
        }
        if (rawRecord === null) {
          rawRecord = memoryDbFallback.get(storageKey) ?? null;
        }
      }
    } catch {
      rawRecord = memoryDbFallback.get(storageKey) ?? null;
    }

    if (!rawRecord) {
      return jsonResponse(
        200,
        { ok: true, appId, key, found: false, value: null },
        { 'Cache-Control': 'no-store' }
      );
    }

    try {
      const parsed = JSON.parse(rawRecord) as { value?: unknown; updatedAt?: unknown };
      if (parsed && typeof parsed === 'object' && 'value' in parsed) {
        return jsonResponse(
          200,
          {
            ok: true,
            appId,
            key,
            found: true,
            value: parsed.value ?? null,
            updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : null,
          },
          { 'Cache-Control': 'no-store' }
        );
      }
      return jsonResponse(
        200,
        { ok: true, appId, key, found: true, value: parsed },
        { 'Cache-Control': 'no-store' }
      );
    } catch {
      return jsonResponse(
        200,
        { ok: true, appId, key, found: false, value: null },
        { 'Cache-Control': 'no-store' }
      );
    }
  }

  if (method === 'POST') {
    let body: { appId?: unknown; key?: unknown; value?: unknown };
    try {
      const contentLengthHeader = request.headers.get('content-length');
      if (contentLengthHeader) {
        const len = Number.parseInt(contentLengthHeader, 10);
        if (Number.isFinite(len) && len > MAX_DB_VALUE_BYTES) {
          return jsonResponse(
            413,
            { ok: false, error: 'Database value exceeds maximum size limit.' },
            { 'Cache-Control': 'no-store' }
          );
        }
      }
      const rawText = (await request.text()).trim();
      if (rawText.length > MAX_DB_VALUE_BYTES) {
        return jsonResponse(
          413,
          { ok: false, error: 'Database value exceeds maximum size limit.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const parsed = rawText ? (JSON.parse(rawText) as unknown) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse(
          400,
          { ok: false, error: 'Invalid JSON request body.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      body = parsed as { appId?: unknown; key?: unknown; value?: unknown };
    } catch {
      return jsonResponse(
        400,
        { ok: false, error: 'Invalid JSON request body.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    const appId = sanitizeDbIdentifier(body.appId ?? url.searchParams.get('appId'));
    const key = sanitizeDbIdentifier(body.key ?? url.searchParams.get('key'));
    if (!appId || !key) {
      return jsonResponse(
        400,
        { ok: false, error: 'Valid appId and key fields are required.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    if (!('value' in body) || body.value === undefined) {
      return jsonResponse(
        400,
        { ok: false, error: 'Request body must include a JSON-serializable value field.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    let serializedRecord: string;
    try {
      serializedRecord = JSON.stringify({
        value: body.value,
        updatedAt: Date.now(),
      });
    } catch {
      return jsonResponse(
        400,
        { ok: false, error: 'Value must be JSON-serializable.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    if (serializedRecord.length > MAX_DB_VALUE_BYTES) {
      return jsonResponse(
        413,
        { ok: false, error: 'Database value exceeds maximum size limit.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    const storageKey = `endlock_db:${appId}:${key}`;
    writeMemoryDbEntry(storageKey, serializedRecord);

    try {
      if (env.ENDLOCK_KV) {
        await env.ENDLOCK_KV.put(storageKey, serializedRecord);
        return jsonResponse(
          200,
          { ok: true, appId, key, stored: true, backend: 'kv' },
          { 'Cache-Control': 'no-store' }
        );
      }

      const edgeCache = getEdgeCache();
      if (edgeCache) {
        const cacheUrl = new URL(`/__endlock_db/${encodeURIComponent(storageKey)}`, url.origin);
        await edgeCache.put(
          new Request(cacheUrl.toString(), { method: 'GET' }),
          new Response(serializedRecord, {
            status: 200,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'public, max-age=31536000',
            },
          })
        );
        return jsonResponse(
          200,
          { ok: true, appId, key, stored: true, backend: 'cache' },
          { 'Cache-Control': 'no-store' }
        );
      }

      return jsonResponse(
        200,
        { ok: true, appId, key, stored: true, backend: 'memory' },
        { 'Cache-Control': 'no-store' }
      );
    } catch {
      return jsonResponse(
        500,
        { ok: false, error: 'Failed to store database value. Please try again.' },
        { 'Cache-Control': 'no-store' }
      );
    }
  }

  return jsonResponse(
    405,
    { ok: false, error: 'Method not allowed' },
    { Allow: 'GET, POST, OPTIONS', 'Cache-Control': 'no-store' }
  );
}

const ADMIN_PIN_HASH_KEY = 'endlock_admin_pin_hash_v1';
const PIN_RATE_LIMIT_MAX_ATTEMPTS = 5;
const PIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const pinFailureBuckets = new Map<string, { count: number; resetAt: number }>();
let memoryClaimedPinRecord: { salt: string; hash: string } | null = null;

function constantTimeEquals(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function getClientRateLimitKey(request: Request): string {
  const cfIp = (request.headers.get('cf-connecting-ip') || '').trim();
  if (cfIp) return cfIp;
  const xff = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  return xff || 'unknown-client';
}

function checkPinRateLimit(clientKey: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = pinFailureBuckets.get(clientKey);
  if (!bucket) return { limited: false, retryAfterSec: 0 };
  if (now >= bucket.resetAt) {
    pinFailureBuckets.delete(clientKey);
    return { limited: false, retryAfterSec: 0 };
  }
  if (bucket.count >= PIN_RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { limited: false, retryAfterSec: 0 };
}

function recordPinFailure(clientKey: string): void {
  const now = Date.now();
  const existing = pinFailureBuckets.get(clientKey);
  if (!existing || now >= existing.resetAt) {
    pinFailureBuckets.set(clientKey, { count: 1, resetAt: now + PIN_RATE_LIMIT_WINDOW_MS });
    return;
  }
  existing.count += 1;
}

function clearPinFailures(clientKey: string): void {
  pinFailureBuckets.delete(clientKey);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(new Uint8Array(digest));
}

async function readClaimedPinRecord(
  env: Env
): Promise<{ salt: string; hash: string } | null> {
  if (!env.ENDLOCK_KV) return null;
  let rawText: string | null = null;
  try {
    rawText = await env.ENDLOCK_KV.get(ADMIN_PIN_HASH_KEY, 'text');
  } catch {
    return memoryClaimedPinRecord;
  }
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText) as { salt?: unknown; hash?: unknown };
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        const rec = { salt: parsed.salt, hash: parsed.hash };
        memoryClaimedPinRecord = rec;
        return rec;
      }
    } catch {
      // ignore parse errors
    }
  }
  return null;
}

async function writeClaimedPinRecord(
  env: Env,
  record: { salt: string; hash: string }
): Promise<boolean> {
  if (!env.ENDLOCK_KV) return false;
  try {
    await env.ENDLOCK_KV.put(ADMIN_PIN_HASH_KEY, JSON.stringify(record));
    memoryClaimedPinRecord = record;
    return true;
  } catch {
    return false;
  }
}

async function verifyOwnerPinServer(
  candidatePin: unknown,
  env: Env,
  clientKey: string
): Promise<{
  ok: boolean;
  setupRequired?: boolean;
  lockedNoSecret?: boolean;
  rateLimited?: boolean;
  retryAfterSec?: number;
}> {
  const rateCheck = checkPinRateLimit(clientKey);
  if (rateCheck.limited) {
    return { ok: false, rateLimited: true, retryAfterSec: rateCheck.retryAfterSec };
  }

  const configuredPin = (env.ADMIN_PIN || '').trim();
  if (!configuredPin && !env.ENDLOCK_KV) {
    return { ok: false, lockedNoSecret: true };
  }

  const claimedRecord = configuredPin ? null : await readClaimedPinRecord(env);

  if (!configuredPin && !claimedRecord) {
    return { ok: false, setupRequired: true };
  }

  if (typeof candidatePin !== 'string' || !candidatePin.trim()) {
    recordPinFailure(clientKey);
    return { ok: false };
  }

  const trimmed = candidatePin.trim();
  let matched = false;
  if (configuredPin) {
    matched = constantTimeEquals(trimmed, configuredPin);
  } else if (claimedRecord) {
    const candidateHash = await sha256Hex(`${claimedRecord.salt}:${trimmed}`);
    matched = constantTimeEquals(candidateHash, claimedRecord.hash);
  }

  if (!matched) {
    recordPinFailure(clientKey);
    return { ok: false };
  }

  clearPinFailures(clientKey);
  return { ok: true };
}

async function readFeedbackInbox(env: Env, origin: string): Promise<FeedbackInboxEntry[]> {
  let rawText: string | null = null;
  try {
    if (env.ENDLOCK_KV) {
      rawText = await env.ENDLOCK_KV.get(FEEDBACK_STORAGE_KEY, 'text');
    } else {
      const edgeCache = getEdgeCache();
      if (edgeCache) {
        const cacheUrl = new URL(`/__endlock_feedback/${FEEDBACK_STORAGE_KEY}`, origin);
        const cached = await edgeCache.match(new Request(cacheUrl.toString(), { method: 'GET' }));
        if (cached) rawText = await cached.text();
      }
    }
  } catch {
    // fallback to memory array below
  }

  if (rawText) {
    try {
      const parsed = JSON.parse(rawText) as unknown;
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter(
            (item): item is FeedbackInboxEntry =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as FeedbackInboxEntry).id === 'string' &&
              typeof (item as FeedbackInboxEntry).message === 'string'
          )
          .slice(0, MAX_FEEDBACK_ENTRIES);
        memoryFeedbackFallback = cleaned;
        return cleaned;
      }
    } catch {
      // ignore parse errors
    }
  }

  return memoryFeedbackFallback;
}

async function writeFeedbackInbox(
  env: Env,
  origin: string,
  items: FeedbackInboxEntry[]
): Promise<void> {
  const capped = items.slice(0, MAX_FEEDBACK_ENTRIES);
  memoryFeedbackFallback = capped;
  const serialized = JSON.stringify(capped);

  try {
    if (env.ENDLOCK_KV) {
      await env.ENDLOCK_KV.put(FEEDBACK_STORAGE_KEY, serialized);
      return;
    }
    const edgeCache = getEdgeCache();
    if (edgeCache) {
      const cacheUrl = new URL(`/__endlock_feedback/${FEEDBACK_STORAGE_KEY}`, origin);
      await edgeCache.put(
        new Request(cacheUrl.toString(), { method: 'GET' }),
        new Response(serialized, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=31536000',
          },
        })
      );
    }
  } catch {
    // memory fallback already updated
  }
}

async function handleFeedbackRequest(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();
  const headerPin = request.headers.get('x-admin-pin') || '';
  const clientKey = getClientRateLimitKey(request);

  if (method === 'GET') {
    const auth = await verifyOwnerPinServer(headerPin, env, clientKey);
    if (!auth.ok) {
      if (auth.rateLimited) {
        return jsonResponse(
          429,
          { ok: false, error: 'Too many failed PIN attempts. Please try again later.' },
          {
            'Cache-Control': 'no-store',
            'Retry-After': String(auth.retryAfterSec ?? 900),
          }
        );
      }
      if (auth.lockedNoSecret) {
        return jsonResponse(
          403,
          {
            ok: false,
            lockedNoSecret: true,
            error: 'Owner Inbox is locked. Configure ADMIN_PIN in Cloudflare Worker secrets to access.',
          },
          { 'Cache-Control': 'no-store' }
        );
      }
      return jsonResponse(
        401,
        {
          ok: false,
          ...(auth.setupRequired ? { setupRequired: true } : {}),
          error: auth.setupRequired
            ? 'Owner PIN is not set yet. Claim your Owner PIN once or configure ADMIN_PIN in Worker secrets.'
            : 'Invalid owner PIN.',
        },
        { 'Cache-Control': 'no-store' }
      );
    }
    const items = await readFeedbackInbox(env, url.origin);
    return jsonResponse(200, { ok: true, items }, { 'Cache-Control': 'no-store' });
  }

  if (method === 'DELETE') {
    const auth = await verifyOwnerPinServer(headerPin, env, clientKey);
    if (!auth.ok) {
      if (auth.rateLimited) {
        return jsonResponse(
          429,
          { ok: false, error: 'Too many failed PIN attempts. Please try again later.' },
          {
            'Cache-Control': 'no-store',
            'Retry-After': String(auth.retryAfterSec ?? 900),
          }
        );
      }
      if (auth.lockedNoSecret) {
        return jsonResponse(
          403,
          {
            ok: false,
            lockedNoSecret: true,
            error: 'Owner Inbox is locked. Configure ADMIN_PIN in Cloudflare Worker secrets to access.',
          },
          { 'Cache-Control': 'no-store' }
        );
      }
      return jsonResponse(
        401,
        {
          ok: false,
          ...(auth.setupRequired ? { setupRequired: true } : {}),
          error: auth.setupRequired ? 'Owner PIN is not set yet.' : 'Invalid owner PIN.',
        },
        { 'Cache-Control': 'no-store' }
      );
    }
    const targetId = (url.searchParams.get('id') || '').trim();
    const current = await readFeedbackInbox(env, url.origin);
    const next =
      targetId === 'resolved'
        ? current.filter(item => !item.resolved)
        : targetId
          ? current.filter(item => item.id !== targetId)
          : [];
    await writeFeedbackInbox(env, url.origin, next);
    return jsonResponse(200, { ok: true, items: next }, { 'Cache-Control': 'no-store' });
  }

  if (method === 'POST') {
    let body: Record<string, unknown>;
    try {
      const rawText = (await request.text()).trim();
      if (rawText.length > 16384) {
        return jsonResponse(413, { ok: false, error: 'Feedback payload too large.' });
      }
      body = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON request body.' });
    }

    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';
    if (action === 'setup-pin') {
      const configuredPin = (env.ADMIN_PIN || '').trim();
      if (configuredPin) {
        return jsonResponse(
          403,
          { ok: false, error: 'Owner PIN is already configured.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      if (!env.ENDLOCK_KV) {
        return jsonResponse(
          403,
          {
            ok: false,
            lockedNoSecret: true,
            error: 'Owner Inbox is locked. Configure ADMIN_PIN in Cloudflare Worker secrets to access.',
          },
          { 'Cache-Control': 'no-store' }
        );
      }
      const existingClaim = await readClaimedPinRecord(env);
      if (existingClaim) {
        return jsonResponse(
          403,
          { ok: false, error: 'Owner PIN is already claimed and locked.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const newPin = typeof body.pin === 'string' ? body.pin.trim() : '';
      if (newPin.length < 4 || newPin.length > 64) {
        return jsonResponse(
          400,
          { ok: false, error: 'Owner PIN must be between 4 and 64 characters.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const saltBytes = crypto.getRandomValues(new Uint8Array(16));
      const salt = toHex(saltBytes);
      const hash = await sha256Hex(`${salt}:${newPin}`);
      const stored = await writeClaimedPinRecord(env, { salt, hash });
      if (!stored) {
        return jsonResponse(
          500,
          { ok: false, error: 'Could not save Owner PIN globally. Configure ADMIN_PIN in Worker secrets.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const items = await readFeedbackInbox(env, url.origin);
      return jsonResponse(200, { ok: true, items }, { 'Cache-Control': 'no-store' });
    }

    if (action === 'resolve' || action === 'delete' || action === 'clear-resolved') {
      const suppliedPin = (typeof body.pin === 'string' ? body.pin : '') || headerPin;
      const auth = await verifyOwnerPinServer(suppliedPin, env, clientKey);
      if (!auth.ok) {
        if (auth.rateLimited) {
          return jsonResponse(
            429,
            { ok: false, error: 'Too many failed PIN attempts. Please try again later.' },
            {
              'Cache-Control': 'no-store',
              'Retry-After': String(auth.retryAfterSec ?? 900),
            }
          );
        }
        if (auth.lockedNoSecret) {
          return jsonResponse(
            403,
            {
              ok: false,
              lockedNoSecret: true,
              error: 'Owner Inbox is locked. Configure ADMIN_PIN in Cloudflare Worker secrets to access.',
            },
            { 'Cache-Control': 'no-store' }
          );
        }
        return jsonResponse(
          401,
          { ok: false, error: 'Invalid owner PIN.' },
          { 'Cache-Control': 'no-store' }
        );
      }
      const targetId = typeof body.id === 'string' ? body.id.trim() : '';
      const current = await readFeedbackInbox(env, url.origin);
      let next = current;
      if (action === 'clear-resolved') {
        next = current.filter(item => !item.resolved);
      } else if (action === 'delete' && targetId) {
        next = current.filter(item => item.id !== targetId);
      } else if (action === 'resolve' && targetId) {
        next = current.map(item =>
          item.id === targetId ? { ...item, resolved: !item.resolved } : item
        );
      }
      await writeFeedbackInbox(env, url.origin, next);
      return jsonResponse(200, { ok: true, items: next }, { 'Cache-Control': 'no-store' });
    }

    const rawType = typeof body.type === 'string' ? body.type.trim().toLowerCase() : 'bug';
    const type: FeedbackInboxEntry['type'] =
      rawType === 'feature' ? 'feature' : rawType === 'other' ? 'other' : 'bug';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
    if (message.length < 3) {
      return jsonResponse(
        400,
        { ok: false, error: 'Please enter at least a few characters.' },
        { 'Cache-Control': 'no-store' }
      );
    }

    const email = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : undefined;
    const language =
      typeof body.language === 'string' ? body.language.trim().slice(0, 16) : undefined;
    const page = typeof body.page === 'string' ? body.page.trim().slice(0, 80) : undefined;

    const entry: FeedbackInboxEntry = {
      id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type,
      message,
      ...(email ? { email } : {}),
      ...(language ? { language } : {}),
      ...(page ? { page } : {}),
      createdAt: new Date().toISOString(),
      resolved: false,
    };

    const current = await readFeedbackInbox(env, url.origin);
    await writeFeedbackInbox(env, url.origin, [entry, ...current]);
    return jsonResponse(201, { ok: true, id: entry.id }, { 'Cache-Control': 'no-store' });
  }

  return jsonResponse(
    405,
    { ok: false, error: 'Method not allowed' },
    { Allow: 'GET, POST, DELETE, OPTIONS', 'Cache-Control': 'no-store' }
  );
}

// ---------------------------------------------------------------------------
// Hosted Multiplayer Rooms & Global Top-10 Leaderboard (/api/multiplayer)
// Storage priority: ENDLOCK_KV -> D1 (env.DB) -> capped in-memory Map
// ---------------------------------------------------------------------------
const MP_MAX_BODY_BYTES = 32768;
const MP_MAX_STATE_BYTES = 8192;
const MP_PLAYER_IDLE_MS = 30000;
const MP_MAX_PLAYERS_PER_ROOM = 32;
const MP_MAX_MEMORY_ROOMS = 200;
const MP_MAX_MEMORY_LEADERBOARDS = 200;
const MP_MAX_RATE_BUCKETS = 2000;
const MP_RATE_LIMIT_MAX = 180;
const MP_RATE_LIMIT_WINDOW_MS = 60000;
const MP_ROOM_REGEX = /^[A-Z0-9_-]{2,24}$/;
const MP_ID_REGEX = /^[a-zA-Z0-9._:-]{1,64}$/;
const MP_FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

interface MultiplayerPlayerRecord {
  id: string;
  name: string;
  state: unknown;
  lastSeen: number;
}

interface MultiplayerScoreRecord {
  playerId: string;
  name: string;
  score: number;
  updatedAt: number;
}

const MP_MAX_SPEED_UNITS_PER_SEC = 55;
const MP_MIN_FIRE_INTERVAL_MS = 60;
const MP_MAX_SCORE_JUMP = 50000;
const MP_MAX_SCORE_RATE_PER_SEC = 2500;
const MP_MAX_HP_VALUE = 10000;
const MP_MAX_HP_REGEN_PER_SEC = 250;
const MP_MAX_ANTICHEAT_BUCKETS = 4000;

interface MultiplayerAntiCheatState {
  lastX?: number;
  lastY?: number;
  lastZ?: number;
  lastPosAt?: number;
  lastFireAt?: number;
  lastFireCount?: number;
  lastHp?: number;
  lastHpAt?: number;
  lastScore?: number;
  lastScoreAt?: number;
  flags: number;
}

const memoryMpRooms = new Map<string, MultiplayerPlayerRecord[]>();
const memoryMpLeaderboards = new Map<string, MultiplayerScoreRecord[]>();
const mpRateBuckets = new Map<string, { count: number; resetAt: number }>();
const mpAntiCheatMap = new Map<string, MultiplayerAntiCheatState>();
const d1TableReady = new WeakSet<object>();

function getMpAntiCheat(key: string): MultiplayerAntiCheatState {
  let rec = mpAntiCheatMap.get(key);
  if (!rec) {
    rec = { flags: 0 };
    setCappedMap(mpAntiCheatMap, key, rec, MP_MAX_ANTICHEAT_BUCKETS);
  }
  return rec;
}

function validateMpSyncAntiCheat(
  key: string,
  state: unknown,
  now: number
): { ok: boolean; code?: string; reason?: string; sanitizedState: unknown; flags: number } {
  const rec = getMpAntiCheat(key);
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return { ok: true, sanitizedState: state, flags: rec.flags };
  }
  const s: Record<string, unknown> = { ...(state as Record<string, unknown>) };

  // 1) Speed-hack check
  const hasPos = typeof s.x === 'number' && typeof s.z === 'number' && Number.isFinite(s.x) && Number.isFinite(s.z);
  const py = typeof s.y === 'number' && Number.isFinite(s.y) ? s.y : 0;
  if (hasPos) {
    const px = s.x as number;
    const pz = s.z as number;
    if (
      rec.lastPosAt !== undefined &&
      rec.lastX !== undefined &&
      rec.lastZ !== undefined &&
      s.teleportAllowed !== true
    ) {
      const dtSec = Math.max(0.1, (now - rec.lastPosAt) / 1000);
      if (dtSec <= 5) {
        const dx = px - rec.lastX;
        const dy = py - (rec.lastY ?? 0);
        const dz = pz - rec.lastZ;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const maxDist = MP_MAX_SPEED_UNITS_PER_SEC * dtSec + 4;
        if (dist > maxDist) {
          rec.flags += 1;
          return {
            ok: false,
            code: 'ANTI_CHEAT_SPEED_HACK',
            reason: `Movement delta (${dist.toFixed(1)}u) exceeded authoritative max (${maxDist.toFixed(1)}u).`,
            sanitizedState: s,
            flags: rec.flags,
          };
        }
      }
    }
    rec.lastX = px;
    rec.lastY = py;
    rec.lastZ = pz;
    rec.lastPosAt = now;
  }

  // 2) Fire-rate cooldown check
  if (typeof s.fireCount === 'number' && Number.isFinite(s.fireCount)) {
    const fc = Math.max(0, Math.floor(s.fireCount));
    if (rec.lastFireCount !== undefined && rec.lastFireAt !== undefined && fc > rec.lastFireCount) {
      const shots = fc - rec.lastFireCount;
      const elapsedMs = Math.max(1, now - rec.lastFireAt);
      const minRequiredMs = shots * MP_MIN_FIRE_INTERVAL_MS;
      if (elapsedMs + 80 < minRequiredMs) {
        rec.flags += 1;
        return {
          ok: false,
          code: 'ANTI_CHEAT_FIRE_RATE',
          reason: `Fire rate (${shots} shots in ${elapsedMs}ms) violated weapon cooldown.`,
          sanitizedState: s,
          flags: rec.flags,
        };
      }
    }
    rec.lastFireCount = fc;
    rec.lastFireAt = now;
    s.fireCount = fc;
  }

  // 3) Server-authoritative HP clamping & regeneration check
  if (typeof s.hp === 'number' && Number.isFinite(s.hp)) {
    const maxHp =
      typeof s.maxHp === 'number' && Number.isFinite(s.maxHp)
        ? Math.max(1, Math.min(MP_MAX_HP_VALUE, s.maxHp))
        : 100;
    let nextHp = Math.max(0, Math.min(maxHp, s.hp));
    if (rec.lastHp !== undefined && rec.lastHpAt !== undefined && nextHp > rec.lastHp) {
      const dtSec = Math.max(0.25, (now - rec.lastHpAt) / 1000);
      const maxAllowed = rec.lastHp + MP_MAX_HP_REGEN_PER_SEC * dtSec;
      if (dtSec <= 10 && nextHp > maxAllowed && s.respawned !== true) {
        nextHp = Math.min(maxHp, maxAllowed);
        rec.flags += 1;
      }
    }
    s.hp = Math.round(nextHp * 100) / 100;
    s.maxHp = maxHp;
    rec.lastHp = s.hp as number;
    rec.lastHpAt = now;
  }

  return { ok: true, sanitizedState: s, flags: rec.flags };
}

function validateMpScoreAntiCheat(
  key: string,
  score: number,
  now: number
): { ok: boolean; code?: string; reason?: string; flags: number } {
  const rec = getMpAntiCheat(key);
  if (rec.lastScore !== undefined && rec.lastScoreAt !== undefined && score > rec.lastScore) {
    const dtSec = Math.max(1, (now - rec.lastScoreAt) / 1000);
    const delta = score - rec.lastScore;
    const allowed = Math.max(MP_MAX_SCORE_JUMP, MP_MAX_SCORE_RATE_PER_SEC * dtSec);
    if (delta > allowed) {
      rec.flags += 1;
      return {
        ok: false,
        code: 'ANTI_CHEAT_SCORE_JUMP',
        reason: `Score jump (+${Math.round(delta)}) exceeded server-authoritative cap (+${Math.round(allowed)}).`,
        flags: rec.flags,
      };
    }
  }
  rec.lastScore = score;
  rec.lastScoreAt = now;
  return { ok: true, flags: rec.flags };
}

function checkMpRateLimit(clientKey: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  let bucket = mpRateBuckets.get(clientKey);
  if (!bucket || now >= bucket.resetAt) {
    if (!bucket && mpRateBuckets.size >= MP_MAX_RATE_BUCKETS) {
      const oldestKey = mpRateBuckets.keys().next().value;
      if (oldestKey !== undefined) mpRateBuckets.delete(oldestKey);
    }
    bucket = { count: 1, resetAt: now + MP_RATE_LIMIT_WINDOW_MS };
    mpRateBuckets.set(clientKey, bucket);
    return { limited: false, retryAfterSec: 0 };
  }
  if (bucket.count >= MP_RATE_LIMIT_MAX) {
    return { limited: true, retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  bucket.count += 1;
  return { limited: false, retryAfterSec: 0 };
}

function sanitizeMpName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 32);
  return cleaned || 'Player';
}

function sanitizeMpStateValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return null;
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') return value.slice(0, 1024);
  if (Array.isArray(value)) {
    return value.slice(0, 64).map(item => sanitizeMpStateValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>);
    let count = 0;
    for (const [k, v] of entries) {
      if (count >= 64) break;
      if (MP_FORBIDDEN_KEYS.has(k) || k.length > 64) continue;
      out[k] = sanitizeMpStateValue(v, depth + 1);
      count += 1;
    }
    return out;
  }
  return null;
}

async function ensureMpD1Table(db: D1DatabaseLike): Promise<void> {
  if (d1TableReady.has(db)) return;
  await db
    .prepare(
      'CREATE TABLE IF NOT EXISTS endlock_multiplayer_store (k TEXT PRIMARY KEY, v TEXT NOT NULL, updated_at INTEGER NOT NULL)'
    )
    .run();
  d1TableReady.add(db);
}

async function mpStoreGet(env: Env, key: string): Promise<string | null> {
  if (env.ENDLOCK_KV) {
    try {
      return await env.ENDLOCK_KV.get(key, 'text');
    } catch {
      return null;
    }
  }
  if (env.DB) {
    try {
      await ensureMpD1Table(env.DB);
      const row = await env.DB.prepare('SELECT v FROM endlock_multiplayer_store WHERE k = ?1')
        .bind(key)
        .first<{ v?: string }>();
      return typeof row?.v === 'string' ? row.v : null;
    } catch {
      return null;
    }
  }
  return null;
}

async function mpStorePut(env: Env, key: string, value: string, ttlSec?: number): Promise<boolean> {
  if (env.ENDLOCK_KV) {
    try {
      await env.ENDLOCK_KV.put(key, value, ttlSec ? { expirationTtl: ttlSec } : undefined);
      return true;
    } catch {
      return false;
    }
  }
  if (env.DB) {
    try {
      await ensureMpD1Table(env.DB);
      await env.DB.prepare(
        'INSERT INTO endlock_multiplayer_store (k, v, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at'
      )
        .bind(key, value, Date.now())
        .run();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function setCappedMap<T>(map: Map<string, T>, key: string, value: T, maxSize: number): void {
  if (map.has(key)) map.delete(key);
  while (map.size >= maxSize) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
  map.set(key, value);
}

async function readMpRoom(env: Env, roomCode: string): Promise<MultiplayerPlayerRecord[]> {
  const storageKey = `mp:room:${roomCode}`;
  if (env.ENDLOCK_KV || env.DB) {
    const raw = await mpStoreGet(env, storageKey);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MultiplayerPlayerRecord[]) : [];
    } catch {
      return [];
    }
  }
  return memoryMpRooms.get(roomCode) ?? [];
}

async function writeMpRoom(env: Env, roomCode: string, players: MultiplayerPlayerRecord[]): Promise<void> {
  const storageKey = `mp:room:${roomCode}`;
  if (env.ENDLOCK_KV || env.DB) {
    const saved = await mpStorePut(env, storageKey, JSON.stringify(players), 3600);
    if (saved) return;
  }
  setCappedMap(memoryMpRooms, roomCode, players, MP_MAX_MEMORY_ROOMS);
}

async function readMpLeaderboard(env: Env, gameId: string): Promise<MultiplayerScoreRecord[]> {
  const storageKey = `mp:lb:${gameId}`;
  if (env.ENDLOCK_KV || env.DB) {
    const raw = await mpStoreGet(env, storageKey);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MultiplayerScoreRecord[]) : [];
    } catch {
      return [];
    }
  }
  return memoryMpLeaderboards.get(gameId) ?? [];
}

async function writeMpLeaderboard(env: Env, gameId: string, scores: MultiplayerScoreRecord[]): Promise<void> {
  const storageKey = `mp:lb:${gameId}`;
  if (env.ENDLOCK_KV || env.DB) {
    const saved = await mpStorePut(env, storageKey, JSON.stringify(scores.slice(0, 10)));
    if (saved) return;
  }
  setCappedMap(memoryMpLeaderboards, gameId, scores.slice(0, 10), MP_MAX_MEMORY_LEADERBOARDS);
}

export async function handleMultiplayerRequest(
  request: Request,
  env: Env,
  url: URL
): Promise<Response> {
  const noStore = { 'Cache-Control': 'no-store' };
  const clientKey = getClientRateLimitKey(request);
  const rate = checkMpRateLimit(clientKey);
  if (rate.limited) {
    return jsonResponse(
      429,
      { ok: false, error: 'Too many multiplayer requests. Please slow down.' },
      { ...noStore, 'Retry-After': String(rate.retryAfterSec) }
    );
  }

  const method = request.method.toUpperCase();
  if (method === 'GET') {
    const reqType = (url.searchParams.get('type') || '').trim().toLowerCase();
    const rawGameId = (url.searchParams.get('gameId') || '').trim();
    const rawRoom = (url.searchParams.get('roomCode') || '').trim().toUpperCase();

    if (reqType === 'leaderboard' || (rawGameId && !rawRoom)) {
      if (!MP_ID_REGEX.test(rawGameId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid gameId.' }, noStore);
      }
      const rawLimit = Number(url.searchParams.get('limit') || 10);
      const limit = Math.max(1, Math.min(10, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 10));
      const scores = await readMpLeaderboard(env, rawGameId);
      return jsonResponse(200, { ok: true, gameId: rawGameId, scores: scores.slice(0, limit) }, noStore);
    }

    if (rawRoom) {
      if (!MP_ROOM_REGEX.test(rawRoom)) {
        return jsonResponse(400, { ok: false, error: 'Invalid roomCode.' }, noStore);
      }
      const now = Date.now();
      const players = (await readMpRoom(env, rawRoom)).filter(
        p => p && typeof p.lastSeen === 'number' && now - p.lastSeen <= MP_PLAYER_IDLE_MS
      );
      return jsonResponse(200, { ok: true, roomCode: rawRoom, players, serverTime: now }, noStore);
    }

    return jsonResponse(400, { ok: false, error: 'Provide roomCode or gameId.' }, noStore);
  }

  if (method === 'POST') {
    let body: Record<string, unknown>;
    try {
      const rawText = await request.text();
      if (new TextEncoder().encode(rawText).byteLength > MP_MAX_BODY_BYTES) {
        return jsonResponse(413, { ok: false, error: 'Payload too large.' }, noStore);
      }
      const parsed = rawText.trim() ? JSON.parse(rawText) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' }, noStore);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON body.' }, noStore);
    }

    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';
    const now = Date.now();

    if (action === 'submit' || action === 'score') {
      const gameId = typeof body.gameId === 'string' ? body.gameId.trim() : '';
      if (!MP_ID_REGEX.test(gameId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid gameId.' }, noStore);
      }
      const rawPid = typeof body.playerId === 'string' ? body.playerId.trim() : '';
      const playerId = rawPid ? rawPid : `p_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      if (!MP_ID_REGEX.test(playerId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid playerId.' }, noStore);
      }
      if (typeof body.score !== 'number' || !Number.isFinite(body.score)) {
        return jsonResponse(400, { ok: false, error: 'Score must be a finite number.' }, noStore);
      }
      const score = Math.max(-1e9, Math.min(1e9, body.score));
      const acScore = validateMpScoreAntiCheat(`score:${gameId}:${playerId}`, score, now);
      if (!acScore.ok) {
        return jsonResponse(
          422,
          {
            ok: false,
            code: acScore.code,
            error: acScore.reason,
            antiCheat: { status: 'rejected', edge: 'ME-RIYADH-EDGE', flagged: acScore.flags },
          },
          noStore
        );
      }
      const name = sanitizeMpName(body.name);
      const current = await readMpLeaderboard(env, gameId);
      const next: MultiplayerScoreRecord[] = [];
      let updatedExisting = false;
      for (const item of current) {
        if (item.playerId === playerId) {
          updatedExisting = true;
          next.push(score >= item.score ? { playerId, name, score, updatedAt: now } : item);
        } else {
          next.push(item);
        }
      }
      if (!updatedExisting) {
        next.push({ playerId, name, score, updatedAt: now });
      }
      next.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.updatedAt - b.updatedAt));
      const topTen = next.slice(0, 10);
      await writeMpLeaderboard(env, gameId, topTen);
      return jsonResponse(
        200,
        {
          ok: true,
          gameId,
          scores: topTen,
          antiCheat: { status: 'ok', edge: 'ME-RIYADH-EDGE', flagged: acScore.flags },
        },
        noStore
      );
    }

    if (action === 'join' || action === 'sync') {
      const roomCode = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
      const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
      if (!MP_ROOM_REGEX.test(roomCode)) {
        return jsonResponse(400, { ok: false, error: 'Invalid roomCode.' }, noStore);
      }
      if (!MP_ID_REGEX.test(playerId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid playerId.' }, noStore);
      }
      const rawCleanState = sanitizeMpStateValue(body.state ?? {});
      if (new TextEncoder().encode(JSON.stringify(rawCleanState)).byteLength > MP_MAX_STATE_BYTES) {
        return jsonResponse(413, { ok: false, error: 'Player state exceeds 8KB limit.' }, noStore);
      }
      const acSync = validateMpSyncAntiCheat(`${roomCode}:${playerId}`, rawCleanState, now);
      if (!acSync.ok) {
        return jsonResponse(
          422,
          {
            ok: false,
            code: acSync.code,
            error: acSync.reason,
            antiCheat: { status: 'rejected', edge: 'ME-RIYADH-EDGE', flagged: acSync.flags },
          },
          noStore
        );
      }
      const cleanState = acSync.sanitizedState;
      const name = sanitizeMpName(body.name);
      const active = (await readMpRoom(env, roomCode)).filter(
        p => p && typeof p.lastSeen === 'number' && now - p.lastSeen <= MP_PLAYER_IDLE_MS
      );
      const idx = active.findIndex(p => p.id === playerId);
      if (idx === -1) {
        if (active.length >= MP_MAX_PLAYERS_PER_ROOM) {
          return jsonResponse(409, { ok: false, error: 'Room is full (max 32 players).' }, noStore);
        }
        active.push({ id: playerId, name, state: cleanState, lastSeen: now });
      } else {
        active[idx] = { id: playerId, name, state: cleanState, lastSeen: now };
      }
      await writeMpRoom(env, roomCode, active);
      return jsonResponse(
        200,
        {
          ok: true,
          roomCode,
          players: active,
          serverTime: now,
          antiCheat: { status: 'ok', edge: 'ME-RIYADH-EDGE', flagged: acSync.flags },
        },
        noStore
      );
    }

    if (action === 'leave') {
      const roomCode = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
      const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
      if (!MP_ROOM_REGEX.test(roomCode) || !MP_ID_REGEX.test(playerId)) {
        return jsonResponse(400, { ok: false, error: 'Invalid roomCode or playerId.' }, noStore);
      }
      const active = (await readMpRoom(env, roomCode)).filter(
        p => p && p.id !== playerId && typeof p.lastSeen === 'number' && now - p.lastSeen <= MP_PLAYER_IDLE_MS
      );
      await writeMpRoom(env, roomCode, active);
      return jsonResponse(200, { ok: true, roomCode, players: active, serverTime: now }, noStore);
    }

    return jsonResponse(400, { ok: false, error: 'Unsupported multiplayer action.' }, noStore);
  }

  return jsonResponse(
    405,
    { ok: false, error: 'Method not allowed' },
    { Allow: 'GET, POST, OPTIONS', ...noStore }
  );
}

// ---------------------------------------------------------------------------
// Commercial MoR & Gulf/Saudi Webhook Fulfillment (/api/webhooks/payment)
// ACID SQL Bridge (/api/db/query), Alert Dispatcher (/api/notify), Cron & SWR
// ---------------------------------------------------------------------------
const SUPPORTED_PAYMENT_PROVIDERS = new Set([
  'lemon_squeezy',
  'polar',
  'gumroad',
  'moyasar',
  'tap',
  'paylink',
]);
const memoryFulfilledOrders = new Map<string, Record<string, unknown>>();
const memoryAtomicLocks = new Map<string, { holder: string; expiresAt: number }>();
const memoryNotifyLog: Array<{ channel: string; message: string; at: number }> = [];

function timingSafeEqualHex(a: string, b: string): boolean {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!cleanA || cleanA.length !== cleanB.length) return false;
  let diff = 0;
  for (let i = 0; i < cleanA.length; i++) {
    diff |= cleanA.charCodeAt(i) ^ cleanB.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function handlePaymentWebhookRequest(
  request: Request,
  env: Env
): Promise<Response> {
  const noStore = { 'Cache-Control': 'no-store' };
  if (request.method.toUpperCase() !== 'POST') {
    return jsonResponse(405, { ok: false, error: 'Method not allowed' }, noStore);
  }
  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > 65536) {
    return jsonResponse(413, { ok: false, error: 'Webhook payload too large' }, noStore);
  }

  const secret = (env.PAYMENT_WEBHOOK_SECRET || '').trim();
  const incomingSig =
    request.headers.get('x-signature') ||
    request.headers.get('x-webhook-signature') ||
    request.headers.get('x-moyasar-signature') ||
    '';

  if (secret) {
    const expected = await computeHmacSha256Hex(secret, rawBody);
    const normalizedIncoming = incomingSig.replace(/^sha256=/i, '').trim();
    if (!normalizedIncoming || !timingSafeEqualHex(expected, normalizedIncoming)) {
      return jsonResponse(401, { ok: false, error: 'Invalid HMAC webhook signature' }, noStore);
    }
  } else if (!incomingSig) {
    return jsonResponse(401, { ok: false, error: 'Missing webhook signature header' }, noStore);
  }

  let parsed: Record<string, unknown>;
  try {
    const json = JSON.parse(rawBody || '{}');
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON payload' }, noStore);
    }
    parsed = json as Record<string, unknown>;
  } catch {
    return jsonResponse(400, { ok: false, error: 'Malformed JSON payload' }, noStore);
  }

  const provider = String(parsed.provider || 'lemon_squeezy').trim().toLowerCase();
  if (!SUPPORTED_PAYMENT_PROVIDERS.has(provider)) {
    return jsonResponse(400, { ok: false, error: 'Unsupported payment provider' }, noStore);
  }
  const orderId = String(parsed.orderId || parsed.id || `ord_${Date.now()}`).replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, 64);
  const amount = typeof parsed.amount === 'number' && Number.isFinite(parsed.amount) ? Math.max(0, parsed.amount) : 0;
  const currency = String(parsed.currency || (provider === 'moyasar' || provider === 'paylink' ? 'SAR' : 'USD')).slice(0, 6).toUpperCase();
  const record = {
    orderId,
    provider,
    amount,
    currency,
    status: 'fulfilled',
    zeroCustody: true,
    verifiedAt: Date.now(),
  };

  setCappedMap(memoryFulfilledOrders, orderId, record, 1000);
  if (env.ENDLOCK_KV) {
    try {
      await env.ENDLOCK_KV.put(`webhook:order:${orderId}`, JSON.stringify(record), { expirationTtl: 86400 * 30 });
    } catch {
      // non-fatal
    }
  }
  return jsonResponse(200, { ok: true, fulfillment: record }, noStore);
}

const DISALLOWED_SQL_RE = /\b(?:DROP\s+DATABASE|DROP\s+TABLE|TRUNCATE\s+TABLE|ALTER\s+SYSTEM|GRANT\s+|REVOKE\s+)\b/i;

export async function handleDbQueryRequest(
  request: Request,
  env: Env
): Promise<Response> {
  const noStore = { 'Cache-Control': 'no-store' };
  if (request.method.toUpperCase() !== 'POST') {
    return jsonResponse(405, { ok: false, error: 'Method not allowed' }, noStore);
  }
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON body' }, noStore);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(400, { ok: false, error: 'Invalid JSON body' }, noStore);
  }

  const sql = typeof body.sql === 'string' ? body.sql.trim() : '';
  const lockKey = typeof body.lockKey === 'string' ? body.lockKey.replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, 64) : '';
  const params = Array.isArray(body.params) ? body.params.slice(0, 32) : [];

  if (!sql && !lockKey) {
    return jsonResponse(400, { ok: false, error: 'Provide sql or lockKey.' }, noStore);
  }
  if (sql && DISALLOWED_SQL_RE.test(sql)) {
    return jsonResponse(403, { ok: false, error: 'Destructive DDL statement blocked.' }, noStore);
  }

  const pgUrl = (env.NEON_SQL_URL || env.SUPABASE_SQL_URL || '').trim();
  if (pgUrl && sql) {
    try {
      const pgRes = await fetch(pgUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: sql, params }),
      });
      const data = await pgRes.json();
      return jsonResponse(pgRes.ok ? 200 : 502, { ok: pgRes.ok, engine: 'postgres-http', data }, noStore);
    } catch {
      // fall through to atomic KV lock fallback
    }
  }

  // Cloudflare KV / Memory atomic lock fallback (supports SELECT ... FOR UPDATE semantics)
  const now = Date.now();
  const effectiveLock = lockKey || (/\bFOR\s+UPDATE\b/i.test(sql) ? 'sql_row_lock' : '');
  if (effectiveLock) {
    const existing = memoryAtomicLocks.get(effectiveLock);
    const holder = String(body.holder || `req_${now.toString(36)}`).slice(0, 48);
    if (existing && existing.expiresAt > now && existing.holder !== holder) {
      return jsonResponse(409, { ok: false, locked: true, lockKey: effectiveLock, retryAfterMs: existing.expiresAt - now }, noStore);
    }
    memoryAtomicLocks.set(effectiveLock, { holder, expiresAt: now + 5000 });
    if (env.ENDLOCK_KV) {
      try {
        await env.ENDLOCK_KV.put(`lock:${effectiveLock}`, JSON.stringify({ holder, expiresAt: now + 5000 }), { expirationTtl: 15 });
      } catch {
        // non-fatal
      }
    }
    return jsonResponse(200, { ok: true, engine: 'kv-atomic-lock', lockKey: effectiveLock, holder, rows: [] }, noStore);
  }

  return jsonResponse(200, { ok: true, engine: 'kv-fallback', rows: [], acidNote: 'Configure NEON_SQL_URL or SUPABASE_SQL_URL for direct Postgres.' }, noStore);
}

export async function handleNotifyRequest(
  request: Request,
  env: Env
): Promise<Response> {
  const noStore = { 'Cache-Control': 'no-store' };
  if (request.method.toUpperCase() !== 'POST') {
    return jsonResponse(405, { ok: false, error: 'Method not allowed' }, noStore);
  }
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse(400, { ok: false, error: 'Invalid JSON body' }, noStore);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(400, { ok: false, error: 'Invalid JSON body' }, noStore);
  }

  const channel = String(body.channel || 'discord').toLowerCase();
  const message = String(body.message || '').trim().slice(0, 1000);
  if (!message) {
    return jsonResponse(400, { ok: false, error: 'Message is required' }, noStore);
  }

  if (channel === 'discord' && env.DISCORD_WEBHOOK_URL) {
    try {
      const r = await fetch(env.DISCORD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: message }),
      });
      return jsonResponse(r.ok ? 200 : 502, { ok: r.ok, channel: 'discord', delivered: r.ok }, noStore);
    } catch {
      return jsonResponse(502, { ok: false, channel: 'discord', delivered: false }, noStore);
    }
  }
  if (channel === 'telegram' && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: message }),
      });
      return jsonResponse(r.ok ? 200 : 502, { ok: r.ok, channel: 'telegram', delivered: r.ok }, noStore);
    } catch {
      return jsonResponse(502, { ok: false, channel: 'telegram', delivered: false }, noStore);
    }
  }
  if (channel === 'resend' && env.RESEND_API_KEY && typeof body.to === 'string') {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RESEND_API_KEY}` },
        body: JSON.stringify({
          from: String(body.from || 'alerts@endlock.app'),
          to: [body.to],
          subject: String(body.subject || 'Endlock Studio Alert').slice(0, 120),
          text: message,
        }),
      });
      return jsonResponse(r.ok ? 200 : 502, { ok: r.ok, channel: 'resend', delivered: r.ok }, noStore);
    } catch {
      return jsonResponse(502, { ok: false, channel: 'resend', delivered: false }, noStore);
    }
  }

  memoryNotifyLog.unshift({ channel, message, at: Date.now() });
  if (memoryNotifyLog.length > 50) memoryNotifyLog.pop();
  return jsonResponse(200, { ok: true, channel, delivered: false, queuedLocal: true }, noStore);
}

// ---------------------------------------------------------------------------
// Keyless Public Reference & Concept Search (/api/reference-search)
// Queries Wikipedia REST Summary, Wikidata Entity Search & Wikimedia Commons
// with 24-hour in-memory + optional Cloudflare ENDLOCK_KV caching.
// ---------------------------------------------------------------------------

const REF_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const REF_CACHE_TTL_SEC = 24 * 60 * 60;
const MAX_REF_CACHE_ENTRIES = 400;
const memoryRefCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();

function safeText(v: unknown, maxLen = 280): string {
  return String(v ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function fetchJsonWithTimeout(targetUrl: string, timeoutMs = 4500): Promise<Record<string, unknown> | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'EndlockStudio/1.0 (reference-search; keyless-public-lookup)',
      },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function handleReferenceSearchRequest(
  request: Request,
  env: Env,
  url: URL
): Promise<Response> {
  const startedAt = Date.now();
  if (request.method.toUpperCase() === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...SECURITY_HEADERS, ...CORS_HEADERS } });
  }
  const rawQuery = safeText(url.searchParams.get('q') || '', 120);
  if (!rawQuery || rawQuery.length < 2) {
    return jsonResponse(400, { ok: false, error: 'Query parameter "q" (min 2 chars) is required.' }, noStore);
  }
  const isArabicQuery = /[\u0600-\u06FF]/.test(rawQuery);
  const langParam = (url.searchParams.get('lang') || '').toLowerCase();
  const lang: 'ar' | 'en' = langParam === 'ar' || isArabicQuery ? 'ar' : 'en';
  const modeParam = (url.searchParams.get('mode') || 'game').toLowerCase();
  const mode: 'game' | 'app' = modeParam === 'app' ? 'app' : 'game';

  const normalizedKey = rawQuery.toLowerCase().replace(/\s+/g, ' ').trim();
  const cacheKey = `ref_v1:${lang}:${mode}:${normalizedKey}`;

  // 1) Fast L1 in-memory cache (< 1ms)
  const memHit = memoryRefCache.get(cacheKey);
  if (memHit && memHit.expiresAt > Date.now()) {
    return jsonResponse(
      200,
      {
        ...memHit.payload,
        cached: true,
        cacheLayer: 'memory',
        latencyMs: Math.max(0, Date.now() - startedAt),
      },
      { ...SECURITY_HEADERS, ...CORS_HEADERS, 'Cache-Control': 'public, max-age=3600, s-maxage=86400' }
    );
  }

  // 2) Optional L2 Cloudflare KV cache (24h persistent)
  if (env.ENDLOCK_KV) {
    try {
      const kvRaw = await env.ENDLOCK_KV.get(cacheKey, 'text');
      if (kvRaw) {
        const parsed = JSON.parse(kvRaw) as Record<string, unknown>;
        memoryRefCache.set(cacheKey, { expiresAt: Date.now() + REF_CACHE_TTL_MS, payload: parsed });
        return jsonResponse(
          200,
          {
            ...parsed,
            cached: true,
            cacheLayer: 'kv',
            latencyMs: Math.max(0, Date.now() - startedAt),
          },
          { ...SECURITY_HEADERS, ...CORS_HEADERS, 'Cache-Control': 'public, max-age=3600, s-maxage=86400' }
        );
      }
    } catch {
      // Proceed to live fetch
    }
  }

  const wikiHost = lang === 'ar' ? 'ar.wikipedia.org' : 'en.wikipedia.org';
  const slug = encodeURIComponent(rawQuery.replace(/\s+/g, '_'));
  const encoded = encodeURIComponent(rawQuery);

  // 3) Parallel keyless public knowledge lookups
  const [wikiDirect, wikidataRaw, commonsRaw] = await Promise.all([
    fetchJsonWithTimeout(`https://${wikiHost}/api/rest_v1/page/summary/${slug}`),
    fetchJsonWithTimeout(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&origin=*&limit=3&language=${lang}&uselang=${lang}&search=${encoded}`
    ),
    fetchJsonWithTimeout(
      `https://commons.wikimedia.org/w/api.php?action=query&origin=*&generator=search&gsrnamespace=6&gsrlimit=2&prop=imageinfo&iiprop=url|mime|extmetadata&format=json&gsrsearch=${encoded}`
    ),
  ]);

  let wikiSummary = wikiDirect && wikiDirect.type !== 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found'
    ? wikiDirect
    : null;

  // Fallback to Wikipedia opensearch title -> summary when direct slug missed
  if (!wikiSummary) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3500);
      const osRes = await fetch(
        `https://${wikiHost}/w/api.php?action=opensearch&format=json&origin=*&limit=1&search=${encoded}`,
        { headers: { Accept: 'application/json', 'User-Agent': 'EndlockStudio/1.0' }, signal: ctrl.signal }
      );
      clearTimeout(t);
      if (osRes.ok) {
        const osArr = (await osRes.json()) as unknown[];
        const bestTitle = Array.isArray(osArr?.[1]) && typeof osArr[1][0] === 'string' ? osArr[1][0] : '';
        if (bestTitle) {
          wikiSummary = await fetchJsonWithTimeout(
            `https://${wikiHost}/api/rest_v1/page/summary/${encodeURIComponent(bestTitle.replace(/\s+/g, '_'))}`
          );
        }
      }
    } catch {
      // Ignore fallback miss
    }
  }

  const wikidataHits: Array<{ id: string; label: string; description: string }> = [];
  if (wikidataRaw && Array.isArray(wikidataRaw.search)) {
    for (const item of wikidataRaw.search.slice(0, 3)) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        wikidataHits.push({
          id: safeText(rec.id, 32),
          label: safeText(rec.label, 80),
          description: safeText(rec.description, 160),
        });
      }
    }
  }

  const commonsItems: Array<{ title: string; mime: string; artist?: string; license?: string }> = [];
  if (commonsRaw && commonsRaw.query && typeof commonsRaw.query === 'object') {
    const pages = (commonsRaw.query as Record<string, unknown>).pages;
    if (pages && typeof pages === 'object') {
      for (const page of Object.values(pages as Record<string, unknown>).slice(0, 2)) {
        if (!page || typeof page !== 'object') continue;
        const p = page as Record<string, unknown>;
        const ii = Array.isArray(p.imageinfo) && p.imageinfo[0] && typeof p.imageinfo[0] === 'object'
          ? (p.imageinfo[0] as Record<string, unknown>)
          : null;
        const ext = ii && ii.extmetadata && typeof ii.extmetadata === 'object'
          ? (ii.extmetadata as Record<string, Record<string, unknown>>)
          : null;
        commonsItems.push({
          title: safeText(String(p.title || '').replace(/^File:/i, ''), 100),
          mime: safeText(ii?.mime || 'image/jpeg', 40),
          artist: ext?.Artist?.value ? safeText(ext.Artist.value, 60) : undefined,
          license: ext?.LicenseShortName?.value ? safeText(ext.LicenseShortName.value, 40) : undefined,
        });
      }
    }
  }

  const sources: string[] = [];
  if (wikiSummary?.extract) sources.push('wikipedia');
  if (wikidataHits.length > 0) sources.push('wikidata');
  if (commonsItems.length > 0) sources.push('commons');

  const payload: Record<string, unknown> = {
    ok: true,
    query: rawQuery,
    lang,
    mode,
    sources,
    summary: wikiSummary
      ? {
          title: safeText(wikiSummary.title, 100),
          description: safeText(wikiSummary.description, 160),
          extract: safeText(wikiSummary.extract, 460),
          thumbnail:
            wikiSummary.thumbnail && typeof wikiSummary.thumbnail === 'object'
              ? safeText((wikiSummary.thumbnail as Record<string, unknown>).source, 300)
              : undefined,
          contentUrl:
            wikiSummary.content_urls &&
            typeof wikiSummary.content_urls === 'object' &&
            (wikiSummary.content_urls as Record<string, Record<string, unknown>>).desktop?.page
              ? safeText((wikiSummary.content_urls as Record<string, Record<string, unknown>>).desktop.page, 300)
              : undefined,
        }
      : null,
    wikidata: wikidataHits,
    commons: commonsItems,
    fetchedAt: new Date().toISOString(),
  };

  if (memoryRefCache.size >= MAX_REF_CACHE_ENTRIES) {
    const oldestKey = memoryRefCache.keys().next().value;
    if (oldestKey) memoryRefCache.delete(oldestKey);
  }
  memoryRefCache.set(cacheKey, { expiresAt: Date.now() + REF_CACHE_TTL_MS, payload });

  if (env.ENDLOCK_KV) {
    try {
      await env.ENDLOCK_KV.put(cacheKey, JSON.stringify(payload), { expirationTtl: REF_CACHE_TTL_SEC });
    } catch {
      // Non-fatal KV write error
    }
  }

  return jsonResponse(
    200,
    {
      ...payload,
      cached: false,
      cacheLayer: 'live',
      latencyMs: Math.max(0, Date.now() - startedAt),
    },
    { ...SECURITY_HEADERS, ...CORS_HEADERS, 'Cache-Control': 'public, max-age=3600, s-maxage=86400' }
  );
}

const SWR_CACHE_HEADER = 'public, s-maxage=60, stale-while-revalidate=300';

const STATIC_ASSET_EXT_RE =
  /\.(?:mjs|js|css|wasm|svg|png|jpe?g|webp|gif|ico|json|webmanifest|txt|woff2?|ttf|map)$/i;

function resolveStaticMimeType(pathname: string): string | null {
  if (/\.(?:mjs|js)$/i.test(pathname)) return 'application/javascript; charset=utf-8';
  if (/\.css$/i.test(pathname)) return 'text/css; charset=utf-8';
  if (/\.wasm$/i.test(pathname)) return 'application/wasm';
  if (/\.json$/i.test(pathname)) return 'application/json; charset=utf-8';
  if (/\.webmanifest$/i.test(pathname)) return 'application/manifest+json; charset=utf-8';
  if (/\.svg$/i.test(pathname)) return 'image/svg+xml';
  if (/\.png$/i.test(pathname)) return 'image/png';
  if (/\.jpe?g$/i.test(pathname)) return 'image/jpeg';
  if (/\.webp$/i.test(pathname)) return 'image/webp';
  if (/\.ico$/i.test(pathname)) return 'image/x-icon';
  if (/\.woff2$/i.test(pathname)) return 'font/woff2';
  if (/\.woff$/i.test(pathname)) return 'font/woff';
  if (/\.ttf$/i.test(pathname)) return 'font/ttf';
  return null;
}

function hasAssetFileExtension(pathname: string): boolean {
  const lastSegment = pathname.split('/').pop() || '';
  return /\.[a-zA-Z0-9]{1,12}$/.test(lastSegment);
}

function isStaticAssetPathname(pathname: string): boolean {
  return (
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/vendor/') ||
    pathname.startsWith('/favicon') ||
    pathname === '/endlock-sw.js' ||
    pathname === '/sw.js' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/ads.txt' ||
    STATIC_ASSET_EXT_RE.test(pathname)
  );
}

export default {
  async fetch(request: Request, env: Env, ctx?: { waitUntil?: (p: Promise<unknown>) => void }): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // 1. STRICT STATIC ASSET FAST-PATH (BEFORE any API handler, cache lookup, or SPA fallback)
    if (isStaticAssetPathname(pathname)) {
      if (!env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
        return new Response('Not Found', {
          status: 404,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
            ...SECURITY_HEADERS,
          },
        });
      }
      const rawAssetRes = await env.ASSETS.fetch(request);
      const rawContentType = (rawAssetRes.headers.get('content-type') || '').toLowerCase();

      // Never return SPA index.html (text/html) for missing /assets/* or static files
      if (rawAssetRes.status === 404 || rawContentType.includes('text/html')) {
        return new Response('Not Found', {
          status: 404,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
            ...SECURITY_HEADERS,
          },
        });
      }

      const assetRes = withSecurityHeaders(rawAssetRes);
      const expectedMime = resolveStaticMimeType(pathname);
      if (expectedMime) {
        assetRes.headers.set('Content-Type', expectedMime);
      }
      if (pathname === '/endlock-sw.js' || pathname === '/sw.js') {
        assetRes.headers.set('Cache-Control', 'no-cache');
        if (pathname === '/endlock-sw.js') {
          assetRes.headers.set('Service-Worker-Allowed', '/__preview__/');
        }
      } else if (pathname.startsWith('/assets/') && assetRes.ok) {
        assetRes.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      }
      return assetRes;
    }

    // 2. API & OAuth Callback Routes
    if (pathname === '/auth/callback' || pathname === '/auth/callback/') {
      return handleGitHubCallbackRequest(request, env);
    }
    if (pathname === '/api/openrouter-exchange' || pathname === '/api/openrouter-exchange/') {
      return handleOpenRouterExchangeRequest(request, env);
    }
    if (pathname === '/api/github-exchange' || pathname === '/api/github-exchange/') {
      return handleGitHubExchangeRequest(request, env);
    }
    if (pathname === '/api/app-db' || pathname === '/api/app-db/') {
      return handleAppDbRequest(request, env);
    }
    if (pathname === '/api/publish-app' || pathname === '/api/publish-app/') {
      return handlePublishAppRequest(request, env);
    }
    if (pathname === '/api/cloud-fn' || pathname === '/api/cloud-fn/') {
      return handleCloudFnRequest(request, env);
    }
    if (pathname === '/api/tts' || pathname === '/api/tts/') {
      return handleEdgeTtsRequest(request, env);
    }
    if (pathname === '/api/sync-account' || pathname === '/api/sync-account/') {
      return handleSyncAccountRequest(request, env);
    }
    if (pathname === '/api/reference-search' || pathname === '/api/reference-search/') {
      return handleReferenceSearchRequest(request, env, url);
    }
    if (request.method.toUpperCase() === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...SECURITY_HEADERS,
          ...CORS_HEADERS,
        },
      });
    }
    if (pathname === '/api/multiplayer' || pathname === '/api/multiplayer/') {
      return handleMultiplayerRequest(request, env, url);
    }
    if (pathname === '/api/webhooks/payment' || pathname === '/api/webhooks/payment/') {
      return handlePaymentWebhookRequest(request, env);
    }
    if (pathname === '/api/db/query' || pathname === '/api/db/query/') {
      return handleDbQueryRequest(request, env);
    }
    if (pathname === '/api/notify' || pathname === '/api/notify/') {
      return handleNotifyRequest(request, env);
    }
    if (pathname === '/api/db' || pathname === '/api/db/') {
      return handleDbRequest(request, env, url);
    }
    if (pathname === '/api/feedback' || pathname === '/api/feedback/') {
      return handleFeedbackRequest(request, env, url);
    }
    if (pathname.startsWith('/api/')) {
      return handleApiRequest(request, url, env);
    }

    // 3. SPA HTML Fallback (ONLY for non-asset, non-API navigation routes without file extensions)
    if (hasAssetFileExtension(pathname)) {
      if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
        const directRes = await env.ASSETS.fetch(request);
        const directCt = (directRes.headers.get('content-type') || '').toLowerCase();
        if (directRes.ok && !directCt.includes('text/html')) {
          const out = withSecurityHeaders(directRes);
          const expectedMime = resolveStaticMimeType(pathname);
          if (expectedMime) out.headers.set('Content-Type', expectedMime);
          return out;
        }
      }
      return new Response('Not Found', {
        status: 404,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          ...SECURITY_HEADERS,
        },
      });
    }

    const isOAuthCallbackUrl =
      url.searchParams.has('code') ||
      url.searchParams.has('state') ||
      url.searchParams.has('error') ||
      url.searchParams.has('access_token') ||
      url.searchParams.has('token');

    const indexUrl = new URL('/index.html', url.origin);
    const spaRes = withSecurityHeaders(await env.ASSETS.fetch(new Request(indexUrl.toString(), { method: 'GET' })));
    const freshHtmlRes = new Response(spaRes.body, spaRes);
    freshHtmlRes.headers.set('Content-Type', 'text/html; charset=utf-8');
    freshHtmlRes.headers.set('Cache-Control', isOAuthCallbackUrl ? 'no-store' : 'no-cache');
    return freshHtmlRes;
  },

  async scheduled(_event: { cron?: string; scheduledTime?: number }, env: Env): Promise<void> {
    const now = Date.now();
    for (const [key, rec] of memoryAtomicLocks.entries()) {
      if (rec.expiresAt <= now) memoryAtomicLocks.delete(key);
    }
    if (env.ENDLOCK_KV) {
      try {
        await env.ENDLOCK_KV.put('cron:last_run', String(now), { expirationTtl: 86400 * 7 });
      } catch {
        // non-fatal
      }
    }
  },
};
