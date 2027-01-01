/**
 * Cloudflare Pages Function: GET/POST /api/sync-account
 * Syncs Endlock Studio 5-digit User Accounts (ID 10000-99999) across Laptop & Phone:
 * saved apps, chat history, Endlock AI progress, active graph, language, and build tokens.
 *
 * Uses Neon PostgreSQL HTTP SQL via dynamic bracket lookup (`ENDLOCK_DB_URL`) when configured
 * (strictly server-side, parameterized queries), KV when bound, or bounded in-memory
 * storage in local preview so offline/sandbox sync still works cleanly.
 */

import {
  checkSlidingWindowRateLimit,
  forbiddenOriginResponse,
  getClientIp,
  isSameOrTrustedOrigin,
  rateLimitErrorResponse,
  stripPrototypePollutionKeys,
} from './_security.ts';

const ACCOUNT_ID_REGEX = /^[1-9]\d{4}$/;
const MAX_BODY_BYTES = 256 * 1024;
const MAX_MEMORY_ACCOUNTS = 500;
const SYNC_LOOKUP_LIMIT_PER_MIN = 20;
const SYNC_WRITE_LIMIT_PER_MIN = 40;

interface KVLike {
  get: (key: string, type?: 'text') => Promise<string | null>;
  put: (key: string, value: string) => Promise<void>;
}

export interface CloudflareSyncEnv {
  ENDLOCK_DB_URL?: string;
  ENDLOCK_KV?: KVLike;
  [key: string]: unknown;
}

function getEndlockDbUrl(env?: CloudflareSyncEnv): string {
  if (!env || typeof env !== 'object') return '';
  const raw = (env as Record<string, unknown>)['ENDLOCK_DB_URL'];
  return typeof raw === 'string' ? raw.trim() : '';
}

interface PagesFunctionContext {
  request: Request;
  env?: CloudflareSyncEnv;
}

export interface SyncedAccountRecord {
  accountId: string;
  updatedAt: number;
  lang: string;
  tokens: number;
  openRouterConnected: boolean;
  appCount: number;
  latestBuildName: string;
  snapshot: Record<string, unknown>;
}

const memoryAccounts = new Map<string, SyncedAccountRecord>();

function getSameOriginCorsHeaders(request: Request): Record<string, string> {
  const originHeader = request.headers.get('origin');
  if (!originHeader) return {};
  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(originHeader);
    if (originUrl.origin === reqUrl.origin) {
      return {
        'Access-Control-Allow-Origin': originUrl.origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        Vary: 'Origin',
      };
    }
  } catch {
    // ignore malformed Origin
  }
  return {};
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  extraHeaders?: HeadersInit
): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(body), { status, headers });
}

function parseNeonSqlEndpoint(databaseUrl: string): string | null {
  try {
    const parsed = new URL(databaseUrl);
    if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || (host !== 'neon.tech' && !host.endsWith('.neon.tech'))) return null;
    return `https://${host}/sql`;
  } catch {
    return null;
  }
}

async function neonQuery(
  databaseUrl: string,
  query: string,
  params: unknown[]
): Promise<{ rows?: Array<Record<string, unknown>> } | null> {
  const endpoint = parseNeonSqlEndpoint(databaseUrl);
  if (!endpoint) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'Neon-Connection-String': databaseUrl,
      },
      body: JSON.stringify({ query, params }),
    });
    if (!res.ok) return null;
    return (await res.json().catch(() => null)) as { rows?: Array<Record<string, unknown>> } | null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function ensureNeonTable(databaseUrl: string): Promise<void> {
  await neonQuery(
    databaseUrl,
    `CREATE TABLE IF NOT EXISTS endlock_studio_accounts (
      account_id VARCHAR(5) PRIMARY KEY,
      updated_at BIGINT NOT NULL,
      lang VARCHAR(8) NOT NULL DEFAULT 'en',
      tokens INTEGER NOT NULL DEFAULT 10,
      openrouter_connected BOOLEAN NOT NULL DEFAULT FALSE,
      app_count INTEGER NOT NULL DEFAULT 0,
      latest_build_name TEXT NOT NULL DEFAULT '',
      snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb
    )`,
    []
  );
}

async function loadAccountRecord(
  accountId: string,
  env?: CloudflareSyncEnv
): Promise<{ record: SyncedAccountRecord | null; storage: 'neon' | 'kv' | 'memory' }> {
  const dbUrl = getEndlockDbUrl(env);
  if (dbUrl) {
    await ensureNeonTable(dbUrl);
    const out = await neonQuery(
      dbUrl,
      `SELECT account_id, updated_at, lang, tokens, openrouter_connected, app_count, latest_build_name, snapshot_json
       FROM endlock_studio_accounts
       WHERE account_id = $1
       LIMIT 1`,
      [accountId]
    );
    const row = out?.rows?.[0];
    if (row) {
      return {
        storage: 'neon',
        record: {
          accountId: String(row.account_id),
          updatedAt: Number(row.updated_at || Date.now()),
          lang: String(row.lang || 'en'),
          tokens: Number(row.tokens ?? 10),
          openRouterConnected: Boolean(row.openrouter_connected),
          appCount: Number(row.app_count ?? 0),
          latestBuildName: String(row.latest_build_name || ''),
          snapshot:
            row.snapshot_json && typeof row.snapshot_json === 'object'
              ? (row.snapshot_json as Record<string, unknown>)
              : {},
        },
      };
    }
    return { storage: 'neon', record: null };
  }

  if (env?.ENDLOCK_KV) {
    const raw = await env.ENDLOCK_KV.get(`endlock_acc_${accountId}`, 'text');
    if (raw) {
      try {
        return { storage: 'kv', record: JSON.parse(raw) as SyncedAccountRecord };
      } catch {
        return { storage: 'kv', record: null };
      }
    }
    return { storage: 'kv', record: null };
  }

  return { storage: 'memory', record: memoryAccounts.get(accountId) || null };
}

async function saveAccountRecord(
  record: SyncedAccountRecord,
  env?: CloudflareSyncEnv
): Promise<'neon' | 'kv' | 'memory'> {
  const dbUrl = getEndlockDbUrl(env);
  if (dbUrl) {
    await ensureNeonTable(dbUrl);
    const res = await neonQuery(
      dbUrl,
      `INSERT INTO endlock_studio_accounts
        (account_id, updated_at, lang, tokens, openrouter_connected, app_count, latest_build_name, snapshot_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       ON CONFLICT (account_id) DO UPDATE SET
         updated_at = EXCLUDED.updated_at,
         lang = EXCLUDED.lang,
         tokens = EXCLUDED.tokens,
         openrouter_connected = EXCLUDED.openrouter_connected,
         app_count = EXCLUDED.app_count,
         latest_build_name = EXCLUDED.latest_build_name,
         snapshot_json = EXCLUDED.snapshot_json`,
      [
        record.accountId,
        record.updatedAt,
        record.lang,
        record.tokens,
        record.openRouterConnected,
        record.appCount,
        record.latestBuildName,
        JSON.stringify(record.snapshot),
      ]
    );
    if (res) return 'neon';
  }

  if (env?.ENDLOCK_KV) {
    await env.ENDLOCK_KV.put(`endlock_acc_${record.accountId}`, JSON.stringify(record));
    return 'kv';
  }

  if (memoryAccounts.size >= MAX_MEMORY_ACCOUNTS && !memoryAccounts.has(record.accountId)) {
    const oldestKey = memoryAccounts.keys().next().value;
    if (oldestKey) memoryAccounts.delete(oldestKey);
  }
  memoryAccounts.set(record.accountId, record);
  return 'memory';
}

export async function handleSyncAccountRequest(
  request: Request,
  env?: CloudflareSyncEnv
): Promise<Response> {
  const method = request.method.toUpperCase();
  const corsHeaders = getSameOriginCorsHeaders(request);

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } });
  }

  if (method === 'GET') {
    const ipRl = checkSlidingWindowRateLimit(
      `sync:get:ip:${getClientIp(request)}`,
      SYNC_LOOKUP_LIMIT_PER_MIN,
      60_000
    );
    if (!ipRl.allowed) {
      return rateLimitErrorResponse(ipRl.retryAfterSec, corsHeaders);
    }
    const url = new URL(request.url);
    const id = String(url.searchParams.get('id') || '').trim();
    if (!ACCOUNT_ID_REGEX.test(id)) {
      return jsonResponse({ error: 'Account ID must be a 5-digit number (10000-99999).' }, 400, corsHeaders);
    }
    const idRl = checkSlidingWindowRateLimit(
      `sync:get:id:${id}`,
      SYNC_LOOKUP_LIMIT_PER_MIN,
      60_000
    );
    if (!idRl.allowed) {
      return rateLimitErrorResponse(idRl.retryAfterSec, corsHeaders);
    }
    const { record, storage } = await loadAccountRecord(id, env);
    if (!record) {
      return jsonResponse({ found: false, storage, error: `Account ID #${id} was not found.` }, 404, corsHeaders);
    }
    return jsonResponse({ found: true, storage, record }, 200, corsHeaders);
  }

  if (method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use GET or POST.' }, 405, corsHeaders);
  }

  if (!isSameOrTrustedOrigin(request)) {
    return forbiddenOriginResponse();
  }

  const postIpRl = checkSlidingWindowRateLimit(
    `sync:post:ip:${getClientIp(request)}`,
    SYNC_WRITE_LIMIT_PER_MIN,
    60_000
  );
  if (!postIpRl.allowed) {
    return rateLimitErrorResponse(postIpRl.retryAfterSec, corsHeaders);
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ error: 'Unable to read request body.' }, 400, corsHeaders);
  }

  if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Invalid or oversized sync payload.' }, 400, corsHeaders);
  }

  let parsed: Record<string, unknown>;
  try {
    const json = JSON.parse(rawBody) as unknown;
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return jsonResponse({ error: 'Request body must be a JSON object.' }, 400, corsHeaders);
    }
    parsed = stripPrototypePollutionKeys(json as Record<string, unknown>);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
  }

  const accountId = String(parsed.accountId || '').trim();
  if (!ACCOUNT_ID_REGEX.test(accountId)) {
    return jsonResponse({ error: 'Account ID must be a 5-digit number (10000-99999).' }, 400, corsHeaders);
  }

  const idRl = checkSlidingWindowRateLimit(
    `sync:post:id:${accountId}`,
    SYNC_WRITE_LIMIT_PER_MIN,
    60_000
  );
  if (!idRl.allowed) {
    return rateLimitErrorResponse(idRl.retryAfterSec, corsHeaders);
  }

  const action = String(parsed.action || 'upsert').toLowerCase();
  if (action === 'restore') {
    const { record, storage } = await loadAccountRecord(accountId, env);
    if (!record) {
      return jsonResponse({ found: false, storage, error: `Account ID #${accountId} was not found.` }, 404, corsHeaders);
    }
    return jsonResponse({ found: true, storage, record }, 200, corsHeaders);
  }

  const snapshotObj =
    parsed.snapshot && typeof parsed.snapshot === 'object' && !Array.isArray(parsed.snapshot)
      ? (parsed.snapshot as Record<string, unknown>)
      : {};

  const record: SyncedAccountRecord = {
    accountId,
    updatedAt: Date.now(),
    lang: String(parsed.lang || 'en').slice(0, 8),
    tokens: Math.max(0, Math.min(9999, Math.round(Number(parsed.tokens ?? 10)))),
    openRouterConnected: Boolean(parsed.openRouterConnected),
    appCount: Math.max(0, Math.min(500, Math.round(Number(parsed.appCount ?? 0)))),
    latestBuildName: String(parsed.latestBuildName || '').slice(0, 140),
    snapshot: snapshotObj,
  };

  const storage = await saveAccountRecord(record, env);
  return jsonResponse({ ok: true, storage, accountId, updatedAt: record.updatedAt }, 200, corsHeaders);
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  return handleSyncAccountRequest(context.request, context.env);
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  return handleSyncAccountRequest(context.request, context.env);
}

export async function onRequestOptions(context: PagesFunctionContext): Promise<Response> {
  return handleSyncAccountRequest(context.request, context.env);
}
