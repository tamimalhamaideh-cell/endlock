/**
 * Cloudflare Pages Function: GET/POST /api/cloud-fn
 * Sandboxed Server-Side Edge Functions, SSRF-Safe Webhooks & Scheduled Cron Automations
 * scoped strictly to caller `app_id`, with 5-second execution cap, 50 KB payload cap,
 * and dynamic bracket lookup (`ENDLOCK_DB_URL`) with KV/memory fallback.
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
const MAX_PAYLOAD_BYTES = 50 * 1024;
const EXECUTION_TIMEOUT_MS = 5000;
const CLOUD_FN_RATE_LIMIT_PER_MIN = 60;
const ALLOWED_ACTIONS = [
  'validateOrderPricing',
  'computeStoreAnalytics',
  'triggerWebhook',
  'batchDbQuery',
  'scheduledCleanup',
  'getCronConfig',
  'updateCronSchedule',
] as const;

export type CloudFnAction = (typeof ALLOWED_ACTIONS)[number];

const CRON_JOBS = [
  'hourly-expired-bookings',
  'daily-revenue-summary',
  'low-stock-alert',
] as const;

export type CloudCronJobId = (typeof CRON_JOBS)[number];

interface KVLike {
  get: (key: string, type?: 'text') => Promise<string | null>;
  put: (key: string, value: string) => Promise<void>;
}

export interface CloudFnEnv {
  ENDLOCK_KV?: KVLike;
  ENDLOCK_KV_DATA?: KVLike;
  [key: string]: unknown;
}

interface PagesFunctionContext {
  request: Request;
  env?: CloudFnEnv;
}

interface CronJobState {
  enabled: boolean;
  lastRunAt: number | null;
  lastSummary: string;
}

type CronScheduleMap = Record<CloudCronJobId, CronJobState>;

const memoryCronSchedules = new Map<string, CronScheduleMap>();

function defaultCronMap(): CronScheduleMap {
  return {
    'hourly-expired-bookings': { enabled: false, lastRunAt: null, lastSummary: 'Never run' },
    'daily-revenue-summary': { enabled: true, lastRunAt: null, lastSummary: 'Never run' },
    'low-stock-alert': { enabled: true, lastRunAt: null, lastSummary: 'Never run' },
  };
}

function resolveDbConnectionString(env?: CloudFnEnv): string | undefined {
  if (!env || typeof env !== 'object') return undefined;
  const raw = (env as Record<string, unknown>)['ENDLOCK_DB_URL'];
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : undefined;
}

function resolveKvBinding(env?: CloudFnEnv): KVLike | undefined {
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
  params: unknown[],
  signal: AbortSignal
): Promise<{ rows?: Array<Record<string, unknown>> } | null> {
  const endpoint = parseNeonSqlEndpoint(connStr);
  if (!endpoint) return null;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal,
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
  }
}

function isSafeWebhookUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]'
    ) {
      return null;
    }
    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const a = Number(ipv4[1]);
      const b = Number(ipv4[2]);
      if (
        a === 10 ||
        a === 127 ||
        a === 0 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
      ) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

interface TenantRecord {
  id: string;
  collection: string;
  data: Record<string, unknown>;
  createdAt: number;
}

async function fetchTenantRows(
  appId: string,
  env: CloudFnEnv | undefined,
  signal: AbortSignal,
  collections?: string[]
): Promise<{ rows: TenantRecord[]; storage: 'neon' | 'kv' | 'memory' }> {
  const dbConn = resolveDbConnectionString(env);
  if (dbConn) {
    const allowedCols = ['orders', 'bookings', 'users', 'items'];
    const filterCols = (collections || []).filter((c) => allowedCols.includes(c));
    const sql =
      filterCols.length > 0
        ? `SELECT record_id, collection, payload_json, created_at
           FROM endlock_cloud_records
           WHERE app_id = $1 AND collection = ANY($2::text[])
           ORDER BY created_at DESC
           LIMIT 500`
        : `SELECT record_id, collection, payload_json, created_at
           FROM endlock_cloud_records
           WHERE app_id = $1
           ORDER BY created_at DESC
           LIMIT 500`;
    const params = filterCols.length > 0 ? [appId, filterCols] : [appId];
    const out = await neonQuery(dbConn, sql, params, signal);
    if (out?.rows) {
      return {
        storage: 'neon',
        rows: out.rows.map((r) => ({
          id: String(r.record_id || ''),
          collection: String(r.collection || 'items'),
          data:
            r.payload_json && typeof r.payload_json === 'object' && !Array.isArray(r.payload_json)
              ? (r.payload_json as Record<string, unknown>)
              : {},
          createdAt: Number(r.created_at || Date.now()),
        })),
      };
    }
  }

  const kv = resolveKvBinding(env);
  if (kv) {
    const raw = await kv.get(`endlock_db_rows:${appId}`, 'text');
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as TenantRecord[];
        const list = Array.isArray(parsed) ? parsed : [];
        return {
          storage: 'kv',
          rows:
            collections && collections.length > 0
              ? list.filter((r) => collections.includes(r.collection))
              : list,
        };
      } catch {
        return { storage: 'kv', rows: [] };
      }
    }
    return { storage: 'kv', rows: [] };
  }

  return { storage: 'memory', rows: [] };
}

async function loadCronSchedule(
  appId: string,
  env: CloudFnEnv | undefined,
  signal: AbortSignal
): Promise<{ schedules: CronScheduleMap; storage: 'neon' | 'kv' | 'memory' }> {
  const dbConn = resolveDbConnectionString(env);
  if (dbConn) {
    await neonQuery(
      dbConn,
      `CREATE TABLE IF NOT EXISTS endlock_cloud_crons (
        app_id VARCHAR(64) PRIMARY KEY,
        schedules_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at BIGINT NOT NULL
      )`,
      [],
      signal
    );
    const out = await neonQuery(
      dbConn,
      `SELECT schedules_json FROM endlock_cloud_crons WHERE app_id = $1 LIMIT 1`,
      [appId],
      signal
    );
    const raw = out?.rows?.[0]?.schedules_json;
    if (raw && typeof raw === 'object') {
      return {
        storage: 'neon',
        schedules: { ...defaultCronMap(), ...(raw as Partial<CronScheduleMap>) },
      };
    }
    return { storage: 'neon', schedules: defaultCronMap() };
  }

  const kv = resolveKvBinding(env);
  if (kv) {
    const raw = await kv.get(`endlock_cron:${appId}`, 'text');
    if (raw) {
      try {
        return {
          storage: 'kv',
          schedules: { ...defaultCronMap(), ...(JSON.parse(raw) as Partial<CronScheduleMap>) },
        };
      } catch {
        // ignore parse failure
      }
    }
    return { storage: 'kv', schedules: defaultCronMap() };
  }

  return {
    storage: 'memory',
    schedules: memoryCronSchedules.get(appId) || defaultCronMap(),
  };
}

async function saveCronSchedule(
  appId: string,
  schedules: CronScheduleMap,
  env: CloudFnEnv | undefined,
  signal: AbortSignal
): Promise<void> {
  const dbConn = resolveDbConnectionString(env);
  if (dbConn) {
    await neonQuery(
      dbConn,
      `INSERT INTO endlock_cloud_crons (app_id, schedules_json, updated_at)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (app_id) DO UPDATE SET
         schedules_json = EXCLUDED.schedules_json,
         updated_at = EXCLUDED.updated_at`,
      [appId, JSON.stringify(schedules), Date.now()],
      signal
    );
    return;
  }

  const kv = resolveKvBinding(env);
  if (kv) {
    await kv.put(`endlock_cron:${appId}`, JSON.stringify(schedules));
    return;
  }

  memoryCronSchedules.set(appId, schedules);
}

async function executeActionWithSignal(
  action: CloudFnAction,
  appId: string,
  payload: Record<string, unknown>,
  env: CloudFnEnv | undefined,
  signal: AbortSignal
): Promise<Record<string, unknown>> {
  if (action === 'getCronConfig') {
    const loaded = await loadCronSchedule(appId, env, signal);
    return { ok: true, appId, storage: loaded.storage, schedules: loaded.schedules };
  }

  if (action === 'updateCronSchedule') {
    const jobId = String(payload.jobId || '').trim() as CloudCronJobId;
    if (!(CRON_JOBS as readonly string[]).includes(jobId)) {
      return { ok: false, status: 400, error: 'Unsupported cron job ID.' };
    }
    const loaded = await loadCronSchedule(appId, env, signal);
    const nextMap: CronScheduleMap = {
      ...loaded.schedules,
      [jobId]: {
        ...loaded.schedules[jobId],
        enabled: Boolean(payload.enabled),
      },
    };
    await saveCronSchedule(appId, nextMap, env, signal);
    return { ok: true, appId, storage: loaded.storage, schedules: nextMap };
  }

  if (action === 'validateOrderPricing') {
    const rawItems = Array.isArray(payload.items) ? payload.items.slice(0, 100) : [];
    let subtotal = 0;
    const normalizedItems = rawItems.map((it) => {
      const obj = it && typeof it === 'object' ? (it as Record<string, unknown>) : {};
      const qty = Math.max(1, Math.min(1000, Math.round(Number(obj.qty ?? 1) || 1)));
      const unitPrice = Math.max(0, Math.min(100000, Number(obj.price ?? 0) || 0));
      const lineTotal = Math.round(qty * unitPrice * 100) / 100;
      subtotal += lineTotal;
      return {
        sku: String(obj.sku || obj.id || 'item').slice(0, 64),
        qty,
        unitPrice,
        lineTotal,
      };
    });
    const promo = String(payload.promoCode || '').trim().toUpperCase();
    const discountRate = promo === 'VIP20' ? 0.2 : promo === 'ENDLOCK10' ? 0.1 : 0;
    const taxRateRaw = Number(payload.taxRate ?? 0.15);
    const taxRate = Number.isFinite(taxRateRaw) ? Math.max(0, Math.min(0.3, taxRateRaw)) : 0.15;
    const discountAmount = Math.round(subtotal * discountRate * 100) / 100;
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round(taxable * taxRate * 100) / 100;
    const verifiedTotal = Math.round((taxable + taxAmount) * 100) / 100;

    return {
      ok: true,
      appId,
      verifiedAt: Date.now(),
      currency: String(payload.currency || 'USD').slice(0, 8),
      promoApplied: discountRate > 0 ? promo : null,
      subtotal: Math.round(subtotal * 100) / 100,
      discountAmount,
      taxRate,
      taxAmount,
      verifiedTotal,
      lineItems: normalizedItems,
    };
  }

  if (action === 'computeStoreAnalytics') {
    const { rows, storage } = await fetchTenantRows(appId, env, signal);
    const orders = rows.filter((r) => r.collection === 'orders');
    const bookings = rows.filter((r) => r.collection === 'bookings');
    const items = rows.filter((r) => r.collection === 'items');
    const users = rows.filter((r) => r.collection === 'users');
    const grossRevenue = orders.reduce(
      (sum, o) => sum + Math.max(0, Number(o.data.total ?? o.data.amount ?? 0) || 0),
      0
    );
    const lowStockItems = items
      .filter((i) => Number(i.data.stock ?? 99) <= 15)
      .map((i) => ({ id: i.id, title: i.data.title || i.id, stock: Number(i.data.stock ?? 0) }));

    return {
      ok: true,
      appId,
      storage,
      computedAt: Date.now(),
      totals: {
        orders: orders.length,
        bookings: bookings.length,
        items: items.length,
        users: users.length,
      },
      grossRevenue: Math.round(grossRevenue * 100) / 100,
      averageOrderValue: orders.length
        ? Math.round((grossRevenue / orders.length) * 100) / 100
        : 0,
      lowStockAlerts: lowStockItems,
    };
  }

  if (action === 'batchDbQuery') {
    const cols = Array.isArray(payload.collections)
      ? payload.collections.map((c) => String(c))
      : undefined;
    const limit = Math.max(1, Math.min(100, Math.round(Number(payload.limit ?? 25) || 25)));
    const { rows, storage } = await fetchTenantRows(appId, env, signal, cols);
    return {
      ok: true,
      appId,
      storage,
      count: Math.min(rows.length, limit),
      totalAvailable: rows.length,
      rows: rows.slice(0, limit),
    };
  }

  if (action === 'triggerWebhook') {
    const rawUrl = String(payload.url || '');
    const parsedUrl = isSafeWebhookUrl(rawUrl);
    if (!parsedUrl) {
      return {
        ok: false,
        status: 400,
        error: 'Webhook URL must be a public https:// endpoint (private/local hosts blocked).',
      };
    }

    const bodyData =
      payload.event && typeof payload.event === 'object' ? payload.event : { ping: true };

    const res = await fetch(parsedUrl.toString(), {
      method: 'POST',
      signal,
      redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        'X-Endlock-App-Id': appId,
      },
      body: JSON.stringify({
        source: 'endlock-cloud-fn',
        appId,
        dispatchedAt: Date.now(),
        event: bodyData,
      }),
    });

    return {
      ok: res.ok,
      appId,
      statusCode: res.status,
      targetHost: parsedUrl.hostname,
      dispatchedAt: Date.now(),
    };
  }

  if (action === 'scheduledCleanup') {
    const jobId = String(payload.jobId || 'hourly-expired-bookings').trim() as CloudCronJobId;
    if (!(CRON_JOBS as readonly string[]).includes(jobId)) {
      return { ok: false, status: 400, error: 'Unsupported cron job ID.' };
    }
    const { rows, storage } = await fetchTenantRows(appId, env, signal);
    const loadedCron = await loadCronSchedule(appId, env, signal);
    const now = Date.now();
    let summary = '';
    let details: Record<string, unknown> = {};

    if (jobId === 'hourly-expired-bookings') {
      const todayIso = new Date().toISOString().slice(0, 10);
      const expired = rows.filter(
        (r) =>
          r.collection === 'bookings' &&
          typeof r.data.date === 'string' &&
          r.data.date < todayIso
      );
      summary = `Scanned bookings: ${expired.length} expired record(s) flagged`;
      details = { scannedBookings: rows.filter((r) => r.collection === 'bookings').length, expiredCount: expired.length };
    } else if (jobId === 'daily-revenue-summary') {
      const orders = rows.filter((r) => r.collection === 'orders');
      const rev = orders.reduce(
        (s, o) => s + Math.max(0, Number(o.data.total ?? o.data.amount ?? 0) || 0),
        0
      );
      summary = `Daily revenue digest: ${orders.length} order(s), $${(Math.round(rev * 100) / 100).toFixed(2)}`;
      details = { orderCount: orders.length, totalRevenue: Math.round(rev * 100) / 100 };
    } else {
      const lowStock = rows.filter(
        (r) => r.collection === 'items' && Number(r.data.stock ?? 99) <= 15
      );
      summary = `Stock check: ${lowStock.length} item(s) at or below 15 units`;
      details = { lowStockCount: lowStock.length };
    }

    const updatedSchedules: CronScheduleMap = {
      ...loadedCron.schedules,
      [jobId]: {
        ...loadedCron.schedules[jobId],
        lastRunAt: now,
        lastSummary: summary,
      },
    };
    await saveCronSchedule(appId, updatedSchedules, env, signal);

    return {
      ok: true,
      appId,
      storage,
      jobId,
      executedAt: now,
      summary,
      details,
      schedules: updatedSchedules,
    };
  }

  return { ok: false, status: 400, error: 'Unsupported edge action.' };
}

export async function handleCloudFnRequest(
  request: Request,
  env?: CloudFnEnv
): Promise<Response> {
  const method = request.method.toUpperCase();
  const corsHeaders = getSameOriginCorsHeaders(request);

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), EXECUTION_TIMEOUT_MS);
  const t0 = Date.now();

  try {
    if (method === 'GET') {
      const url = new URL(request.url);
      const appId = String(url.searchParams.get('appId') || '').trim();
      if (!APP_ID_REGEX.test(appId)) {
        return jsonResponse({ error: 'Valid appId is required.' }, 400, corsHeaders);
      }
      const res = await executeActionWithSignal('getCronConfig', appId, {}, env, controller.signal);
      return jsonResponse({ ...res, durationMs: Date.now() - t0 }, 200, corsHeaders);
    }

    if (method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed. Use GET or POST.' }, 405, corsHeaders);
    }

    if (!isSameOrTrustedOrigin(request)) {
      return forbiddenOriginResponse();
    }

    const ipRl = checkSlidingWindowRateLimit(
      `cloudfn:ip:${getClientIp(request)}`,
      CLOUD_FN_RATE_LIMIT_PER_MIN,
      60_000
    );
    if (!ipRl.allowed) {
      return rateLimitErrorResponse(ipRl.retryAfterSec, corsHeaders);
    }

    const rawBody = await request.text();
    if (!rawBody || rawBody.length > MAX_PAYLOAD_BYTES) {
      return jsonResponse(
        { error: 'Invalid or oversized edge function payload (max 50 KB).' },
        rawBody && rawBody.length > MAX_PAYLOAD_BYTES ? 413 : 400,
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
      return jsonResponse({ error: 'Invalid JSON payload.' }, 400, corsHeaders);
    }

    const appId = String(parsed.appId || '').trim();
    if (!APP_ID_REGEX.test(appId)) {
      return jsonResponse({ error: 'Valid appId is required.' }, 400, corsHeaders);
    }

    const appRl = checkSlidingWindowRateLimit(
      `cloudfn:app:${appId}`,
      CLOUD_FN_RATE_LIMIT_PER_MIN,
      60_000
    );
    if (!appRl.allowed) {
      return rateLimitErrorResponse(appRl.retryAfterSec, corsHeaders);
    }

    const action = String(parsed.action || '').trim() as CloudFnAction;
    if (!(ALLOWED_ACTIONS as readonly string[]).includes(action)) {
      return jsonResponse({ error: 'Unsupported edge function action.' }, 400, corsHeaders);
    }

    const payload =
      parsed.payload && typeof parsed.payload === 'object' && !Array.isArray(parsed.payload)
        ? (parsed.payload as Record<string, unknown>)
        : {};

    const result = await Promise.race([
      executeActionWithSignal(action, appId, payload, env, controller.signal),
      new Promise<Record<string, unknown>>((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error('5s execution timeout exceeded')));
      }),
    ]);

    const status = typeof result.status === 'number' ? result.status : 200;
    const cleanOut = { ...result, durationMs: Date.now() - t0 };
    delete cleanOut.status;
    return jsonResponse(cleanOut, status, corsHeaders);
  } catch (err) {
    const isTimeout = err instanceof Error && /abort|timeout/i.test(err.message);
    return jsonResponse(
      {
        ok: false,
        error: isTimeout ? 'Edge function exceeded 5-second execution limit.' : 'Edge function execution failed.',
      },
      isTimeout ? 504 : 500,
      corsHeaders
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  return handleCloudFnRequest(context.request, context.env);
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  return handleCloudFnRequest(context.request, context.env);
}

export async function onRequestOptions(context: PagesFunctionContext): Promise<Response> {
  return handleCloudFnRequest(context.request, context.env);
}
