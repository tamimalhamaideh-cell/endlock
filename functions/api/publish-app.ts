/**
 * Cloudflare Pages Function: GET/POST /api/publish-app
 * Multi-tenant Edge Hosting for Endlock Cloud (`/?live=<slug>`).
 *
 * Reads the Neon PostgreSQL connection string strictly via dynamic server lookup
 * (`ENDLOCK_DB_URL`), with automatic Cloudflare KV and bounded in-memory fallback
 * so local/AI Studio preview works with zero environment prompts.
 */

import {
  checkSlidingWindowRateLimit,
  forbiddenOriginResponse,
  getClientIp,
  isSameOrTrustedOrigin,
  rateLimitErrorResponse,
  stripPrototypePollutionKeys,
} from './_security.ts';

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
const APP_ID_REGEX = /^[a-zA-Z0-9._-]{3,64}$/;
const OWNER_ID_REGEX = /^([1-9]\d{4}|guest)$/;
const MAX_BODY_BYTES = 768 * 1024;
const MAX_HTML_BYTES = 512 * 1024;
const MAX_MEMORY_APPS = 200;
const PUBLISH_RATE_LIMIT_PER_MIN = 30;

function sanitizePublishedHtml(html: string): string {
  return String(html || '')
    .replace(/\bwindow\s*\.\s*parent\s*\.\s*localStorage\b/g, 'undefined')
    .replace(/\bwindow\s*\.\s*top\s*\.\s*localStorage\b/g, 'undefined')
    .replace(/\bdocument\s*\.\s*cookie\b/g, '""')
    .replace(/\bwindow\s*\.\s*top\s*\.\s*location\b/g, '({})')
    .replace(/__proto__/g, '__blocked_proto__');
}

interface KVLike {
  get: (key: string, type?: 'text') => Promise<string | null>;
  put: (key: string, value: string) => Promise<void>;
  delete?: (key: string) => Promise<void>;
}

export interface CloudPublishEnv {
  ENDLOCK_KV?: KVLike;
  ENDLOCK_KV_DATA?: KVLike;
  [key: string]: unknown;
}

interface PagesFunctionContext {
  request: Request;
  env?: CloudPublishEnv;
}

export interface CloudPublishedAppRecord {
  appId: string;
  slug: string;
  title: string;
  description: string;
  lang: string;
  ownerAccountId: string;
  compiledHtml: string;
  requestCount: number;
  createdAt: number;
  updatedAt: number;
}

const memoryAppsBySlug = new Map<string, CloudPublishedAppRecord>();

function resolveDbConnectionString(env?: CloudPublishEnv): string | undefined {
  if (!env || typeof env !== 'object') return undefined;
  const raw = (env as Record<string, unknown>)['ENDLOCK_DB_URL'];
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : undefined;
}

function resolveKvBinding(env?: CloudPublishEnv): KVLike | undefined {
  if (!env || typeof env !== 'object') return undefined;
  return env.ENDLOCK_KV || env.ENDLOCK_KV_DATA;
}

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

function parseNeonSqlEndpoint(connStr: string): string | null {
  try {
    const parsed = new URL(connStr);
    if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || (host !== 'neon.tech' && !host.endsWith('.neon.tech'))) return null;
    return `https://${host}/sql`;
  } catch {
    return null;
  }
}

async function neonQuery(
  connStr: string,
  query: string,
  params: unknown[]
): Promise<{ rows?: Array<Record<string, unknown>> } | null> {
  const endpoint = parseNeonSqlEndpoint(connStr);
  if (!endpoint) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'Neon-Connection-String': connStr,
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

async function ensureNeonAppsTable(connStr: string): Promise<void> {
  await neonQuery(
    connStr,
    `CREATE TABLE IF NOT EXISTS endlock_cloud_apps (
      app_id VARCHAR(64) PRIMARY KEY,
      slug VARCHAR(64) UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      lang VARCHAR(12) NOT NULL DEFAULT 'en',
      owner_account_id VARCHAR(16) NOT NULL DEFAULT 'guest',
      compiled_html TEXT NOT NULL,
      request_count INTEGER NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL
    )`,
    []
  );
  await neonQuery(
    connStr,
    `CREATE INDEX IF NOT EXISTS idx_endlock_cloud_apps_owner
     ON endlock_cloud_apps (owner_account_id, updated_at DESC)`,
    []
  );
}

function normalizeSlug(raw: unknown): string {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function normalizeAppId(raw: unknown, fallbackSlug: string): string {
  const candidate = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (APP_ID_REGEX.test(candidate)) return candidate;
  return `app_${fallbackSlug}`.slice(0, 64);
}

function normalizeOwnerId(raw: unknown): string {
  const clean = String(raw || '').trim();
  return OWNER_ID_REGEX.test(clean) ? clean : 'guest';
}

function mapNeonRow(row: Record<string, unknown>): CloudPublishedAppRecord {
  return {
    appId: String(row.app_id || ''),
    slug: String(row.slug || ''),
    title: String(row.title || 'Endlock Live App'),
    description: String(row.description || ''),
    lang: String(row.lang || 'en'),
    ownerAccountId: String(row.owner_account_id || 'guest'),
    compiledHtml: String(row.compiled_html || ''),
    requestCount: Number(row.request_count ?? 0),
    createdAt: Number(row.created_at || Date.now()),
    updatedAt: Number(row.updated_at || Date.now()),
  };
}

async function getPublishedAppBySlug(
  slug: string,
  incrementHit: boolean,
  env?: CloudPublishEnv
): Promise<{ app: CloudPublishedAppRecord | null; storage: 'neon' | 'kv' | 'memory' }> {
  const dbConn = resolveDbConnectionString(env);
  if (dbConn) {
    await ensureNeonAppsTable(dbConn);
    const sql = incrementHit
      ? `UPDATE endlock_cloud_apps
         SET request_count = request_count + 1
         WHERE slug = $1
         RETURNING app_id, slug, title, description, lang, owner_account_id, compiled_html, request_count, created_at, updated_at`
      : `SELECT app_id, slug, title, description, lang, owner_account_id, compiled_html, request_count, created_at, updated_at
         FROM endlock_cloud_apps
         WHERE slug = $1
         LIMIT 1`;
    const out = await neonQuery(dbConn, sql, [slug]);
    const row = out?.rows?.[0];
    return { storage: 'neon', app: row ? mapNeonRow(row) : null };
  }

  const kv = resolveKvBinding(env);
  if (kv) {
    const raw = await kv.get(`endlock_cloud_slug:${slug}`, 'text');
    if (!raw) return { storage: 'kv', app: null };
    try {
      const parsed = JSON.parse(raw) as CloudPublishedAppRecord;
      if (incrementHit) {
        parsed.requestCount = Number(parsed.requestCount || 0) + 1;
        await kv.put(`endlock_cloud_slug:${slug}`, JSON.stringify(parsed));
      }
      return { storage: 'kv', app: parsed };
    } catch {
      return { storage: 'kv', app: null };
    }
  }

  const existing = memoryAppsBySlug.get(slug) || null;
  if (existing && incrementHit) {
    existing.requestCount = Number(existing.requestCount || 0) + 1;
  }
  return { storage: 'memory', app: existing };
}

async function listPublishedAppsByOwner(
  ownerAccountId: string,
  env?: CloudPublishEnv
): Promise<{ apps: CloudPublishedAppRecord[]; storage: 'neon' | 'kv' | 'memory' }> {
  const dbConn = resolveDbConnectionString(env);
  if (dbConn) {
    await ensureNeonAppsTable(dbConn);
    const out = await neonQuery(
      dbConn,
      `SELECT app_id, slug, title, description, lang, owner_account_id, '' AS compiled_html, request_count, created_at, updated_at
       FROM endlock_cloud_apps
       WHERE owner_account_id = $1
       ORDER BY updated_at DESC
       LIMIT 50`,
      [ownerAccountId]
    );
    const rows = out?.rows || [];
    return { storage: 'neon', apps: rows.map(mapNeonRow) };
  }

  const kv = resolveKvBinding(env);
  if (kv) {
    const indexRaw = await kv.get(`endlock_cloud_owner:${ownerAccountId}`, 'text');
    if (!indexRaw) return { storage: 'kv', apps: [] };
    try {
      const slugs = JSON.parse(indexRaw) as string[];
      const loaded: CloudPublishedAppRecord[] = [];
      for (const s of slugs.slice(0, 50)) {
        const rawApp = await kv.get(`endlock_cloud_slug:${s}`, 'text');
        if (rawApp) {
          const parsed = JSON.parse(rawApp) as CloudPublishedAppRecord;
          loaded.push({ ...parsed, compiledHtml: '' });
        }
      }
      return { storage: 'kv', apps: loaded.sort((a, b) => b.updatedAt - a.updatedAt) };
    } catch {
      return { storage: 'kv', apps: [] };
    }
  }

  const owned = Array.from(memoryAppsBySlug.values())
    .filter((a) => a.ownerAccountId === ownerAccountId)
    .map((a) => ({ ...a, compiledHtml: '' }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return { storage: 'memory', apps: owned };
}

async function upsertPublishedApp(
  nextApp: CloudPublishedAppRecord,
  env?: CloudPublishEnv
): Promise<{ ok: boolean; error?: string; app?: CloudPublishedAppRecord; storage: 'neon' | 'kv' | 'memory' }> {
  const existing = await getPublishedAppBySlug(nextApp.slug, false, env);
  if (
    existing.app &&
    existing.app.ownerAccountId !== 'guest' &&
    existing.app.ownerAccountId !== nextApp.ownerAccountId
  ) {
    return {
      ok: false,
      storage: existing.storage,
      error: `Slug "${nextApp.slug}" is already claimed by another Endlock ID.`,
    };
  }

  const dbConn = resolveDbConnectionString(env);
  if (dbConn) {
    await ensureNeonAppsTable(dbConn);
    const out = await neonQuery(
      dbConn,
      `INSERT INTO endlock_cloud_apps
        (app_id, slug, title, description, lang, owner_account_id, compiled_html, request_count, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (slug) DO UPDATE SET
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         lang = EXCLUDED.lang,
         owner_account_id = EXCLUDED.owner_account_id,
         compiled_html = EXCLUDED.compiled_html,
         updated_at = EXCLUDED.updated_at
       RETURNING app_id, slug, title, description, lang, owner_account_id, '' AS compiled_html, request_count, created_at, updated_at`,
      [
        existing.app ? existing.app.appId : nextApp.appId,
        nextApp.slug,
        nextApp.title,
        nextApp.description,
        nextApp.lang,
        nextApp.ownerAccountId,
        nextApp.compiledHtml,
        existing.app ? existing.app.requestCount : 0,
        existing.app ? existing.app.createdAt : nextApp.createdAt,
        nextApp.updatedAt,
      ]
    );
    const row = out?.rows?.[0];
    if (row) {
      return { ok: true, storage: 'neon', app: mapNeonRow(row) };
    }
  }

  const kv = resolveKvBinding(env);
  if (kv) {
    const merged: CloudPublishedAppRecord = {
      ...nextApp,
      appId: existing.app ? existing.app.appId : nextApp.appId,
      requestCount: existing.app ? existing.app.requestCount : 0,
      createdAt: existing.app ? existing.app.createdAt : nextApp.createdAt,
    };
    await kv.put(`endlock_cloud_slug:${merged.slug}`, JSON.stringify(merged));
    const idxRaw = await kv.get(`endlock_cloud_owner:${merged.ownerAccountId}`, 'text');
    let list: string[] = [];
    if (idxRaw) {
      try {
        const parsed = JSON.parse(idxRaw);
        if (Array.isArray(parsed)) list = parsed.map(String);
      } catch {
        list = [];
      }
    }
    const nextList = [merged.slug, ...list.filter((s) => s !== merged.slug)].slice(0, 50);
    await kv.put(`endlock_cloud_owner:${merged.ownerAccountId}`, JSON.stringify(nextList));
    return { ok: true, storage: 'kv', app: { ...merged, compiledHtml: '' } };
  }

  if (memoryAppsBySlug.size >= MAX_MEMORY_APPS && !memoryAppsBySlug.has(nextApp.slug)) {
    const oldestSlug = memoryAppsBySlug.keys().next().value;
    if (oldestSlug) memoryAppsBySlug.delete(oldestSlug);
  }
  const merged: CloudPublishedAppRecord = {
    ...nextApp,
    appId: existing.app ? existing.app.appId : nextApp.appId,
    requestCount: existing.app ? existing.app.requestCount : 0,
    createdAt: existing.app ? existing.app.createdAt : nextApp.createdAt,
  };
  memoryAppsBySlug.set(merged.slug, merged);
  return { ok: true, storage: 'memory', app: { ...merged, compiledHtml: '' } };
}

async function deletePublishedApp(
  slug: string,
  ownerAccountId: string,
  env?: CloudPublishEnv
): Promise<{ ok: boolean; error?: string; storage: 'neon' | 'kv' | 'memory' }> {
  const existing = await getPublishedAppBySlug(slug, false, env);
  if (!existing.app) {
    return { ok: true, storage: existing.storage };
  }
  if (
    existing.app.ownerAccountId !== 'guest' &&
    existing.app.ownerAccountId !== ownerAccountId
  ) {
    return {
      ok: false,
      storage: existing.storage,
      error: 'Only the owner Endlock ID can unpublish this live app.',
    };
  }

  const dbConn = resolveDbConnectionString(env);
  if (dbConn) {
    await ensureNeonAppsTable(dbConn);
    await neonQuery(
      dbConn,
      `DELETE FROM endlock_cloud_apps WHERE slug = $1 AND owner_account_id = $2`,
      [slug, existing.app.ownerAccountId]
    );
    return { ok: true, storage: 'neon' };
  }

  const kv = resolveKvBinding(env);
  if (kv) {
    await kv.delete?.(`endlock_cloud_slug:${slug}`);
    const idxRaw = await kv.get(`endlock_cloud_owner:${existing.app.ownerAccountId}`, 'text');
    if (idxRaw) {
      try {
        const list = (JSON.parse(idxRaw) as string[]).filter((s) => s !== slug);
        await kv.put(`endlock_cloud_owner:${existing.app.ownerAccountId}`, JSON.stringify(list));
      } catch {
        // ignore malformed index
      }
    }
    return { ok: true, storage: 'kv' };
  }

  memoryAppsBySlug.delete(slug);
  return { ok: true, storage: 'memory' };
}

export async function handlePublishAppRequest(
  request: Request,
  env?: CloudPublishEnv
): Promise<Response> {
  const method = request.method.toUpperCase();
  const corsHeaders = getSameOriginCorsHeaders(request);

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } });
  }

  if (method === 'GET') {
    const url = new URL(request.url);
    const rawSlug = url.searchParams.get('slug');
    const rawOwner = url.searchParams.get('ownerAccountId');

    if (rawSlug) {
      const slug = normalizeSlug(rawSlug);
      if (!SLUG_REGEX.test(slug)) {
        return jsonResponse({ error: 'Invalid app slug format.' }, 400, corsHeaders);
      }
      const noHit = url.searchParams.get('preview') === '1';
      const { app, storage } = await getPublishedAppBySlug(slug, !noHit, env);
      if (!app) {
        return jsonResponse({ found: false, storage, error: `Live app "${slug}" was not found.` }, 404, corsHeaders);
      }
      return jsonResponse({ found: true, storage, app }, 200, corsHeaders);
    }

    if (rawOwner) {
      const ownerId = normalizeOwnerId(rawOwner);
      const { apps, storage } = await listPublishedAppsByOwner(ownerId, env);
      return jsonResponse({ ok: true, storage, apps }, 200, corsHeaders);
    }

    return jsonResponse({ error: 'Provide ?slug=<slug> or ?ownerAccountId=<id>.' }, 400, corsHeaders);
  }

  if (method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use GET or POST.' }, 405, corsHeaders);
  }

  if (!isSameOrTrustedOrigin(request)) {
    return forbiddenOriginResponse();
  }

  const ipRl = checkSlidingWindowRateLimit(
    `publish:ip:${getClientIp(request)}`,
    PUBLISH_RATE_LIMIT_PER_MIN,
    60_000
  );
  if (!ipRl.allowed) {
    return rateLimitErrorResponse(ipRl.retryAfterSec, corsHeaders);
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ error: 'Unable to read request body.' }, 400, corsHeaders);
  }

  if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Invalid or oversized publish payload (max 768 KB).' }, 400, corsHeaders);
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

  const action = String(parsed.action || 'publish').toLowerCase();
  const slug = normalizeSlug(parsed.slug);
  if (!SLUG_REGEX.test(slug)) {
    return jsonResponse(
      { error: 'Slug must be 3-64 lowercase letters, digits, or hyphens.' },
      400,
      corsHeaders
    );
  }
  const ownerAccountId = normalizeOwnerId(parsed.ownerAccountId);

  const ownerRl = checkSlidingWindowRateLimit(
    `publish:owner:${ownerAccountId}`,
    PUBLISH_RATE_LIMIT_PER_MIN,
    60_000
  );
  if (!ownerRl.allowed) {
    return rateLimitErrorResponse(ownerRl.retryAfterSec, corsHeaders);
  }

  if (action === 'unpublish' || action === 'delete') {
    const res = await deletePublishedApp(slug, ownerAccountId, env);
    if (!res.ok) {
      return jsonResponse({ ok: false, error: res.error || 'Unpublish failed.' }, 403, corsHeaders);
    }
    return jsonResponse({ ok: true, deleted: true, slug, storage: res.storage }, 200, corsHeaders);
  }

  const rawCompiledHtml = typeof parsed.compiledHtml === 'string' ? parsed.compiledHtml : '';
  if (!rawCompiledHtml || rawCompiledHtml.length > MAX_HTML_BYTES) {
    return jsonResponse(
      { error: 'Compiled HTML is required and must be under 512 KB.' },
      400,
      corsHeaders
    );
  }
  const compiledHtml = sanitizePublishedHtml(rawCompiledHtml);

  const now = Date.now();
  const appId = normalizeAppId(parsed.appId, slug);
  const title = String(parsed.title || slug).trim().slice(0, 140) || slug;
  const description = String(parsed.description || '').trim().slice(0, 320);
  const lang = String(parsed.lang || 'en').trim().toLowerCase().slice(0, 12) || 'en';

  const res = await upsertPublishedApp(
    {
      appId,
      slug,
      title,
      description,
      lang,
      ownerAccountId,
      compiledHtml,
      requestCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    env
  );

  if (!res.ok || !res.app) {
    return jsonResponse(
      { ok: false, error: res.error || 'Failed to publish app.' },
      res.error?.includes('claimed') ? 409 : 500,
      corsHeaders
    );
  }

  return jsonResponse({ ok: true, storage: res.storage, app: res.app }, 200, corsHeaders);
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  return handlePublishAppRequest(context.request, context.env);
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  return handlePublishAppRequest(context.request, context.env);
}

export async function onRequestOptions(context: PagesFunctionContext): Promise<Response> {
  return handlePublishAppRequest(context.request, context.env);
}
