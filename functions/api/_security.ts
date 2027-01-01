/**
 * Shared Cloudflare Edge API security helpers:
 * - Bounded in-memory sliding-window rate limiting (per-IP & per-ID)
 * - Strict same-origin validation for state-changing browser requests
 * - Recursive stripping of prototype-pollution keys from untrusted JSON
 * - Safe response header helpers
 */

interface RateBucket {
  timestamps: number[];
}

const MAX_RATE_BUCKETS = 4000;
const rateBuckets = new Map<string, RateBucket>();

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim().slice(0, 64);
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim()) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return 'unknown-ip';
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function checkSlidingWindowRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const safeKey = String(bucketKey || 'default').slice(0, 160);

  if (!rateBuckets.has(safeKey) && rateBuckets.size >= MAX_RATE_BUCKETS) {
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey) rateBuckets.delete(oldestKey);
  }

  let bucket = rateBuckets.get(safeKey);
  if (!bucket) {
    bucket = { timestamps: [] };
    rateBuckets.set(safeKey, bucket);
  }

  // Prune timestamps outside the active sliding window
  let firstValid = 0;
  while (firstValid < bucket.timestamps.length && bucket.timestamps[firstValid] <= cutoff) {
    firstValid++;
  }
  if (firstValid > 0) {
    bucket.timestamps = bucket.timestamps.slice(firstValid);
  }

  if (bucket.timestamps.length >= maxRequests) {
    const oldestActive = bucket.timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldestActive + windowMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  bucket.timestamps.push(now);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    retryAfterSec: 0,
  };
}

export function isSameOrTrustedOrigin(request: Request): boolean {
  const originHeader = request.headers.get('origin');
  if (!originHeader) {
    // Non-browser clients / same-origin navigation without Origin header
    return true;
  }
  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(originHeader);
    return originUrl.origin === reqUrl.origin;
  } catch {
    return false;
  }
}

export function isValidCsrfStateToken(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return /^[A-Za-z0-9._~-]{16,128}$/.test(trimmed);
}

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function stripPrototypePollutionKeys<T>(input: T, depth = 0): T {
  if (depth > 16 || input === null || typeof input !== 'object') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => stripPrototypePollutionKeys(item, depth + 1)) as unknown as T;
  }
  const src = input as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(src)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    out[key] = stripPrototypePollutionKeys(src[key], depth + 1);
  }
  return out as T;
}

export function applyApiSecurityHeaders(headers: Headers): void {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cache-Control', 'no-store');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
}

export function rateLimitErrorResponse(retryAfterSec: number, corsHeaders?: HeadersInit): Response {
  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Retry-After', String(retryAfterSec));
  applyApiSecurityHeaders(headers);
  return new Response(
    JSON.stringify({ ok: false, error: 'Too many requests. Please wait a moment and try again.' }),
    { status: 429, headers }
  );
}

export function forbiddenOriginResponse(): Response {
  const headers = new Headers();
  headers.set('Content-Type', 'application/json; charset=utf-8');
  applyApiSecurityHeaders(headers);
  return new Response(
    JSON.stringify({ ok: false, error: 'Cross-origin request rejected.' }),
    { status: 403, headers }
  );
}
