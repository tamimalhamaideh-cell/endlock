/**
 * Cloudflare Pages Function: GET/POST /api/app-db
 * Strict Multi-Tenant Live Database (`Endlock DB`) with per-`app_id` isolation,
 * parameterized SQL queries, 50 KB per-record JSON cap, and 500-record per-app limit.
 */

import {
  checkSlidingWindowRateLimit,
  forbiddenOriginResponse,
  getClientIp,
  isSameOrTrustedOrigin,
  rateLimitErrorResponse,
  stripPrototypePollutionKeys,
} from './_security.ts';

const APP_ID_REGEX = /^[a-zA-Z0-9._-]{3,64}$/;
const RECORD_ID_REGEX = /^[a-zA-Z0-9._-]{2,80}$/;
const ALLOWED_COLLECTIONS = ['orders', 'bookings', 'users', 'items'] as const;
export type CloudDbCollection = (typeof ALLOWED_COLLECTIONS)[number];

const MAX_RECORD_JSON_BYTES = 50 * 1024; // 50 KB max payload per record
const MAX_REQUEST_BYTES = 50 * 1024; // 50 KB max mutation payload
const MAX_RECORDS_PER_APP = 500;
const MAX_MEMORY_TENANTS = 300;
const DB_RATE_LIMIT_PER_MIN = 120;

interface KVLike {
  get: (key: string, type?: 'text') => Promise<string | null>;
  put: (key: string, value: string) => Promise<void>;
}

export interface CloudAppDbEnv {
  ENDLOCK_KV?: KVLike;
  ENDLOCK_KV_DATA?: KVLike;
  [key: string]: unknown;
}

interface PagesFunctionContext {
  request: Request;
  env?: CloudAppDbEnv;
}

export interface CloudDbRow {
  id: string;
  appId: string;
  collection: CloudDbCollection;
  data: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

const memoryTenantStores = new Map<string, CloudDbRow[]>();

function resolveDbConnectionString(env?: CloudAppDbEnv): string | undefined {
  if (!env || typeof env !== 'object') return undefined;
  const raw = (env as Record<string, unknown>)['ENDLOCK_DB_URL'];
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : undefined;
}

function resolveKvBinding(env?: CloudAppDbEnv): KVLike | undefined {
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

async function ensureNeonRecordsTable(connStr: string): Promise<void> {
  await neonQuery(
    connStr,
    `CREATE TABLE IF NOT EXISTS endlock_cloud_records (
      app_id VARCHAR(64) NOT NULL,
      record_id VARCHAR(80) NOT NULL,
      collection VARCHAR(24) NOT NULL,
      payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      PRIMARY KEY (app_id, record_id)
    )`,
    []
  );
  await neonQuery(
    connStr,
    `CREATE INDEX IF NOT EXISTS idx_endlock_cloud_records_app_col
     ON endlock_cloud_records (app_id, collection, created_at DESC)`,
    []
  );
}

function isAllowedCollection(raw: unknown): raw is CloudDbCollection {
  return (ALLOWED_COLLECTIONS as readonly string[]).includes(String(raw || '').trim());
}

function generateRecordId(collection: CloudDbCollection): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${collection.slice(0, 3)}_${Date.now().toString(36)}_${rand}`;
}

function sanitizeJsonObject(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as Record<string, unknown>;
}

function mapNeonRecord(row: Record<string, unknown>): CloudDbRow {
  const col = isAllowedCollection(row.collection) ? row.collection : 'items';
  return {
    id: String(row.record_id || ''),
    appId: String(row.app_id || ''),
    collection: col,
    data:
      row.payload_json && typeof row.payload_json === 'object' && !Array.isArray(row.payload_json)
        ? (row.payload_json as Record<string, unknown>)
        : {},
    createdAt: Number(row.created_at || Date.now()),
    updatedAt: Number(row.updated_at || Date.now()),
  };
}

async function readAllTenantRows(
  appId: string,
  env?: CloudAppDbEnv
): Promise<{ rows: CloudDbRow[]; storage: 'neon' | 'kv' | 'memory' }> {
  const dbConn = resolveDbConnectionString(env);
  if (dbConn) {
    await ensureNeonRecordsTable(dbConn);
    const out = await neonQuery(
      dbConn,
      `SELECT app_id, record_id, collection, payload_json, created_at, updated_at
       FROM endlock_cloud_records
       WHERE app_id = $1
       ORDER BY created_at DESC
       LIMIT 500`,
      [appId]
    );
    return {
      storage: 'neon',
      rows: (out?.rows || []).map(mapNeonRecord),
    };
  }

  const kv = resolveKvBinding(env);
  if (kv) {
    const raw = await kv.get(`endlock_db_rows:${appId}`, 'text');
    if (!raw) return { storage: 'kv', rows: [] };
    try {
      const parsed = JSON.parse(raw);
      return {
        storage: 'kv',
        rows: Array.isArray(parsed) ? (parsed as CloudDbRow[]) : [],
      };
    } catch {
      return { storage: 'kv', rows: [] };
    }
  }

  return {
    storage: 'memory',
    rows: [...(memoryTenantStores.get(appId) || [])],
  };
}

async function writeNonNeonRows(
  appId: string,
  rows: CloudDbRow[],
  env?: CloudAppDbEnv
): Promise<'kv' | 'memory'> {
  const trimmed = rows.slice(0, MAX_RECORDS_PER_APP);
  const kv = resolveKvBinding(env);
  if (kv) {
    await kv.put(`endlock_db_rows:${appId}`, JSON.stringify(trimmed));
    return 'kv';
  }
  if (memoryTenantStores.size >= MAX_MEMORY_TENANTS && !memoryTenantStores.has(appId)) {
    const oldest = memoryTenantStores.keys().next().value;
    if (oldest) memoryTenantStores.delete(oldest);
  }
  memoryTenantStores.set(appId, trimmed);
  return 'memory';
}

function summarizeRows(rows: CloudDbRow[]) {
  const activeSet = new Set<CloudDbCollection>();
  for (const r of rows) {
    activeSet.add(r.collection);
  }
  return {
    totalCount: rows.length,
    maxRecords: MAX_RECORDS_PER_APP,
    activeCollections: Array.from(activeSet),
  };
}

export async function handleAppDbRequest(
  request: Request,
  env?: CloudAppDbEnv
): Promise<Response> {
  const method = request.method.toUpperCase();
  const corsHeaders = getSameOriginCorsHeaders(request);

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } });
  }

  if (method === 'GET') {
    const url = new URL(request.url);
    const appId = String(url.searchParams.get('appId') || '').trim();
    if (!APP_ID_REGEX.test(appId)) {
      return jsonResponse({ error: 'Valid appId is required.' }, 400, corsHeaders);
    }

    const rawCol = url.searchParams.get('collection');
    if (rawCol && rawCol !== 'all' && !isAllowedCollection(rawCol)) {
      return jsonResponse(
        { error: 'Collection must be orders, bookings, users, or items.' },
        400,
        corsHeaders
      );
    }

    const { rows, storage } = await readAllTenantRows(appId, env);
    const stats = summarizeRows(rows);
    const filtered =
      rawCol && rawCol !== 'all' ? rows.filter((r) => r.collection === rawCol) : rows;

    if (url.searchParams.get('stats') === '1') {
      return jsonResponse({ ok: true, storage, appId, ...stats }, 200, corsHeaders);
    }

    return jsonResponse(
      { ok: true, storage, appId, ...stats, rows: filtered },
      200,
      corsHeaders
    );
  }

  if (method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use GET or POST.' }, 405, corsHeaders);
  }

  if (!isSameOrTrustedOrigin(request)) {
    return forbiddenOriginResponse();
  }

  const ipRl = checkSlidingWindowRateLimit(`appdb:ip:${getClientIp(request)}`, DB_RATE_LIMIT_PER_MIN, 60_000);
  if (!ipRl.allowed) {
    return rateLimitErrorResponse(ipRl.retryAfterSec, corsHeaders);
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ error: 'Unable to read request body.' }, 400, corsHeaders);
  }

  if (!rawBody || rawBody.length > MAX_REQUEST_BYTES) {
    return jsonResponse(
      { error: 'Invalid or oversized database request payload (max 50 KB).' },
      rawBody && rawBody.length > MAX_REQUEST_BYTES ? 413 : 400,
      corsHeaders
    );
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

  const appId = String(parsed.appId || '').trim();
  if (!APP_ID_REGEX.test(appId)) {
    return jsonResponse({ error: 'Valid appId is required.' }, 400, corsHeaders);
  }

  const appRl = checkSlidingWindowRateLimit(`appdb:app:${appId}`, DB_RATE_LIMIT_PER_MIN, 60_000);
  if (!appRl.allowed) {
    return rateLimitErrorResponse(appRl.retryAfterSec, corsHeaders);
  }

  const action = String(parsed.action || 'insert').trim();
  const dbConn = resolveDbConnectionString(env);

  if (action === 'getAll') {
    const rawCol = parsed.collection ? String(parsed.collection).trim() : '';
    if (rawCol && rawCol !== 'all' && !isAllowedCollection(rawCol)) {
      return jsonResponse(
        { error: 'Collection must be orders, bookings, users, or items.' },
        400,
        corsHeaders
      );
    }
    const { rows, storage } = await readAllTenantRows(appId, env);
    const stats = summarizeRows(rows);
    const filtered =
      rawCol && rawCol !== 'all' ? rows.filter((r) => r.collection === rawCol) : rows;
    return jsonResponse({ ok: true, storage, appId, ...stats, rows: filtered }, 200, corsHeaders);
  }

  if (action === 'insert') {
    if (!isAllowedCollection(parsed.collection)) {
      return jsonResponse(
        { error: 'Collection must be orders, bookings, users, or items.' },
        400,
        corsHeaders
      );
    }
    const dataObj = sanitizeJsonObject(parsed.data);
    if (!dataObj) {
      return jsonResponse({ error: 'Record data must be a JSON object.' }, 400, corsHeaders);
    }
    const dataSerialized = JSON.stringify(dataObj);
    if (dataSerialized.length > MAX_RECORD_JSON_BYTES) {
      return jsonResponse(
        { error: 'Record JSON payload exceeds 50 KB limit.' },
        413,
        corsHeaders
      );
    }

    const now = Date.now();
    const rawId = String(parsed.id || '').trim();
    const recordId = RECORD_ID_REGEX.test(rawId)
      ? rawId
      : generateRecordId(parsed.collection);

    if (dbConn) {
      await ensureNeonRecordsTable(dbConn);
      const countRes = await neonQuery(
        dbConn,
        `SELECT COUNT(*)::int AS cnt FROM endlock_cloud_records WHERE app_id = $1`,
        [appId]
      );
      const currentCount = Number(countRes?.rows?.[0]?.cnt ?? 0);
      if (currentCount >= MAX_RECORDS_PER_APP) {
        return jsonResponse(
          { error: `Free tier limit reached (${MAX_RECORDS_PER_APP} records per app).` },
          403,
          corsHeaders
        );
      }
      const inserted = await neonQuery(
        dbConn,
        `INSERT INTO endlock_cloud_records
          (app_id, record_id, collection, payload_json, created_at, updated_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6)
         RETURNING app_id, record_id, collection, payload_json, created_at, updated_at`,
        [appId, recordId, parsed.collection, dataSerialized, now, now]
      );
      const row = inserted?.rows?.[0];
      if (row) {
        const mapped = mapNeonRecord(row);
        return jsonResponse(
          {
            ok: true,
            storage: 'neon',
            record: mapped,
            totalCount: currentCount + 1,
            maxRecords: MAX_RECORDS_PER_APP,
          },
          200,
          corsHeaders
        );
      }
    }

    const { rows } = await readAllTenantRows(appId, env);
    if (rows.length >= MAX_RECORDS_PER_APP) {
      return jsonResponse(
        { error: `Free tier limit reached (${MAX_RECORDS_PER_APP} records per app).` },
        403,
        corsHeaders
      );
    }
    const newRow: CloudDbRow = {
      id: recordId,
      appId,
      collection: parsed.collection,
      data: dataObj,
      createdAt: now,
      updatedAt: now,
    };
    const nextRows = [newRow, ...rows.filter((r) => r.id !== recordId)];
    const storage = await writeNonNeonRows(appId, nextRows, env);
    return jsonResponse(
      {
        ok: true,
        storage,
        record: newRow,
        ...summarizeRows(nextRows),
      },
      200,
      corsHeaders
    );
  }

  if (action === 'update') {
    const recordId = String(parsed.id || '').trim();
    if (!RECORD_ID_REGEX.test(recordId)) {
      return jsonResponse({ error: 'Valid record id is required.' }, 400, corsHeaders);
    }
    const patchObj = sanitizeJsonObject(parsed.patch || parsed.data);
    if (!patchObj) {
      return jsonResponse({ error: 'Patch payload must be a JSON object.' }, 400, corsHeaders);
    }
    if (JSON.stringify(patchObj).length > MAX_RECORD_JSON_BYTES) {
      return jsonResponse(
        { error: 'Patch JSON payload exceeds 50 KB limit.' },
        413,
        corsHeaders
      );
    }

    const now = Date.now();
    if (dbConn) {
      await ensureNeonRecordsTable(dbConn);
      const existingRes = await neonQuery(
        dbConn,
        `SELECT app_id, record_id, collection, payload_json, created_at, updated_at
         FROM endlock_cloud_records
         WHERE app_id = $1 AND record_id = $2
         LIMIT 1`,
        [appId, recordId]
      );
      const existingRow = existingRes?.rows?.[0];
      if (!existingRow) {
        return jsonResponse({ ok: false, error: 'Record not found.' }, 404, corsHeaders);
      }
      const mappedExisting = mapNeonRecord(existingRow);
      const mergedData = { ...mappedExisting.data, ...patchObj };
      const mergedSerialized = JSON.stringify(mergedData);
      if (mergedSerialized.length > MAX_RECORD_JSON_BYTES) {
        return jsonResponse(
          { error: 'Merged record payload exceeds 50 KB limit.' },
          413,
          corsHeaders
        );
      }
      const updated = await neonQuery(
        dbConn,
        `UPDATE endlock_cloud_records
         SET payload_json = $3::jsonb, updated_at = $4
         WHERE app_id = $1 AND record_id = $2
         RETURNING app_id, record_id, collection, payload_json, created_at, updated_at`,
        [appId, recordId, mergedSerialized, now]
      );
      const row = updated?.rows?.[0];
      if (row) {
        return jsonResponse(
          { ok: true, storage: 'neon', record: mapNeonRecord(row) },
          200,
          corsHeaders
        );
      }
    }

    const { rows } = await readAllTenantRows(appId, env);
    const target = rows.find((r) => r.id === recordId);
    if (!target) {
      return jsonResponse({ ok: false, error: 'Record not found.' }, 404, corsHeaders);
    }
    const mergedData = { ...target.data, ...patchObj };
    if (JSON.stringify(mergedData).length > MAX_RECORD_JSON_BYTES) {
      return jsonResponse(
        { error: 'Merged record payload exceeds 50 KB limit.' },
        413,
        corsHeaders
      );
    }
    const updatedRow: CloudDbRow = { ...target, data: mergedData, updatedAt: now };
    const nextRows = rows.map((r) => (r.id === recordId ? updatedRow : r));
    const storage = await writeNonNeonRows(appId, nextRows, env);
    return jsonResponse(
      { ok: true, storage, record: updatedRow, ...summarizeRows(nextRows) },
      200,
      corsHeaders
    );
  }

  if (action === 'remove' || action === 'delete') {
    const recordId = String(parsed.id || '').trim();
    if (!RECORD_ID_REGEX.test(recordId)) {
      return jsonResponse({ error: 'Valid record id is required.' }, 400, corsHeaders);
    }

    if (dbConn) {
      await ensureNeonRecordsTable(dbConn);
      await neonQuery(
        dbConn,
        `DELETE FROM endlock_cloud_records WHERE app_id = $1 AND record_id = $2`,
        [appId, recordId]
      );
      const countRes = await neonQuery(
        dbConn,
        `SELECT COUNT(*)::int AS cnt FROM endlock_cloud_records WHERE app_id = $1`,
        [appId]
      );
      return jsonResponse(
        {
          ok: true,
          storage: 'neon',
          deleted: true,
          totalCount: Number(countRes?.rows?.[0]?.cnt ?? 0),
          maxRecords: MAX_RECORDS_PER_APP,
        },
        200,
        corsHeaders
      );
    }

    const { rows } = await readAllTenantRows(appId, env);
    const nextRows = rows.filter((r) => r.id !== recordId);
    const storage = await writeNonNeonRows(appId, nextRows, env);
    return jsonResponse(
      { ok: true, storage, deleted: true, ...summarizeRows(nextRows) },
      200,
      corsHeaders
    );
  }

  if (action === 'clearCollection') {
    const rawCol = parsed.collection ? String(parsed.collection).trim() : 'all';
    if (rawCol !== 'all' && !isAllowedCollection(rawCol)) {
      return jsonResponse(
        { error: 'Collection must be orders, bookings, users, items, or all.' },
        400,
        corsHeaders
      );
    }

    if (dbConn) {
      await ensureNeonRecordsTable(dbConn);
      if (rawCol === 'all') {
        await neonQuery(dbConn, `DELETE FROM endlock_cloud_records WHERE app_id = $1`, [appId]);
      } else {
        await neonQuery(
          dbConn,
          `DELETE FROM endlock_cloud_records WHERE app_id = $1 AND collection = $2`,
          [appId, rawCol]
        );
      }
      const { rows } = await readAllTenantRows(appId, env);
      return jsonResponse(
        { ok: true, storage: 'neon', cleared: rawCol, ...summarizeRows(rows) },
        200,
        corsHeaders
      );
    }

    const { rows } = await readAllTenantRows(appId, env);
    const nextRows = rawCol === 'all' ? [] : rows.filter((r) => r.collection !== rawCol);
    const storage = await writeNonNeonRows(appId, nextRows, env);
    return jsonResponse(
      { ok: true, storage, cleared: rawCol, ...summarizeRows(nextRows) },
      200,
      corsHeaders
    );
  }

  return jsonResponse({ error: 'Unsupported database action.' }, 400, corsHeaders);
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  return handleAppDbRequest(context.request, context.env);
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  return handleAppDbRequest(context.request, context.env);
}

export async function onRequestOptions(context: PagesFunctionContext): Promise<Response> {
  return handleAppDbRequest(context.request, context.env);
}
