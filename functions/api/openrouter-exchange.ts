/**
 * Cloudflare Pages Function: POST /api/openrouter-exchange
 * Performs the OpenRouter PKCE OAuth code exchange server-side so browser CORS
 * never blocks POST https://openrouter.ai/api/v1/auth/keys.
 *
 * Also exports `handleOpenRouterExchangeRequest` for reuse by Express (`server.ts`)
 * and Vite dev server middleware (`vite.config.ts`).
 */

import {
  checkSlidingWindowRateLimit,
  forbiddenOriginResponse,
  getClientIp,
  isSameOrTrustedOrigin,
  isValidCsrfStateToken,
  rateLimitErrorResponse,
} from './_security.ts';

const OPENROUTER_KEYS_ENDPOINT = 'https://openrouter.ai/api/v1/auth/keys';
const MAX_BODY_BYTES = 16 * 1024;
const MAX_CODE_LENGTH = 2048;
const PKCE_VERIFIER_REGEX = /^[A-Za-z0-9._~-]{43,128}$/;
const UPSTREAM_TIMEOUT_MS = 12_000;
const RATE_LIMIT_MAX_PER_MIN = 20;

export interface CloudflareExchangeEnv {
  OPENROUTER_API_KEY?: string;
  [key: string]: unknown;
}

interface PagesFunctionContext {
  request: Request;
  env?: CloudflareExchangeEnv;
}

interface ExchangeRequestBody {
  code?: unknown;
  code_verifier?: unknown;
  redirect_uri?: unknown;
  state?: unknown;
}

interface OpenRouterKeyPayload {
  key?: unknown;
  error?: unknown;
  message?: unknown;
}

function buildJsonResponse(body: Record<string, unknown>, status: number, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(body), { status, headers });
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
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        Vary: 'Origin',
      };
    }
  } catch {
    // ignore malformed Origin header
  }
  return {};
}

function extractErrorMessage(payload: OpenRouterKeyPayload | null, fallback: string): string {
  if (!payload) return fallback;
  if (typeof payload.error === 'string' && payload.error.trim()) {
    return payload.error.trim().slice(0, 300);
  }
  if (payload.error && typeof payload.error === 'object') {
    const nested = (payload.error as { message?: unknown }).message;
    if (typeof nested === 'string' && nested.trim()) {
      return nested.trim().slice(0, 300);
    }
  }
  if (typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message.trim().slice(0, 300);
  }
  return fallback;
}

function mapClientStatus(upstreamStatus: number): number {
  if (upstreamStatus === 400 || upstreamStatus === 401 || upstreamStatus === 403 || upstreamStatus === 429) {
    return upstreamStatus;
  }
  // Avoid 502/503/504 so reverse proxies do not replace JSON error payloads with HTML pages
  return 500;
}

export async function handleOpenRouterExchangeRequest(
  request: Request,
  _env?: CloudflareExchangeEnv
): Promise<Response> {
  const method = request.method.toUpperCase();
  const corsHeaders = getSameOriginCorsHeaders(request);

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } });
  }

  if (method !== 'POST') {
    return buildJsonResponse({ error: 'Method not allowed. Use POST.' }, 405, corsHeaders);
  }

  if (!isSameOrTrustedOrigin(request)) {
    return forbiddenOriginResponse();
  }

  const rl = checkSlidingWindowRateLimit(
    `openrouter:${getClientIp(request)}`,
    RATE_LIMIT_MAX_PER_MIN,
    60_000
  );
  if (!rl.allowed) {
    return rateLimitErrorResponse(rl.retryAfterSec, corsHeaders);
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return buildJsonResponse({ error: 'Unable to read request body.' }, 400, corsHeaders);
  }

  if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
    return buildJsonResponse({ error: 'Invalid or oversized request payload.' }, 400, corsHeaders);
  }

  let parsed: ExchangeRequestBody;
  try {
    const json = JSON.parse(rawBody) as unknown;
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return buildJsonResponse({ error: 'Request body must be a JSON object.' }, 400, corsHeaders);
    }
    parsed = json as ExchangeRequestBody;
  } catch {
    return buildJsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
  }

  const code = typeof parsed.code === 'string' ? parsed.code.trim() : '';
  const codeVerifier = typeof parsed.code_verifier === 'string' ? parsed.code_verifier.trim() : '';
  let redirectUri: string | undefined;
  if (typeof parsed.redirect_uri === 'string' && parsed.redirect_uri.trim()) {
    try {
      const candidate = new URL(parsed.redirect_uri.trim());
      const isLocalHttp =
        candidate.protocol === 'http:' &&
        (candidate.hostname === 'localhost' || candidate.hostname === '127.0.0.1');
      if (candidate.protocol === 'https:' || isLocalHttp) {
        redirectUri = candidate.toString();
      }
    } catch {
      // ignore invalid redirect_uri
    }
  }

  if (!code || code.length > MAX_CODE_LENGTH) {
    return buildJsonResponse({ error: 'Missing or invalid authorization code.' }, 400, corsHeaders);
  }

  if (!codeVerifier || !PKCE_VERIFIER_REGEX.test(codeVerifier)) {
    return buildJsonResponse({ error: 'Missing or invalid PKCE code_verifier.' }, 400, corsHeaders);
  }

  if (parsed.state !== undefined && !isValidCsrfStateToken(parsed.state)) {
    return buildJsonResponse({ error: 'Invalid OAuth state parameter.' }, 400, corsHeaders);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstreamBody: Record<string, string> = {
      code,
      code_verifier: codeVerifier,
      code_challenge_method: 'S256',
    };
    if (redirectUri) {
      upstreamBody.redirect_uri = redirectUri;
    }

    const upstream = await fetch(OPENROUTER_KEYS_ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(upstreamBody),
    });

    const data = (await upstream.json().catch(() => null)) as OpenRouterKeyPayload | null;

    if (!upstream.ok) {
      const errorMsg = extractErrorMessage(data, `OpenRouter token exchange failed (${upstream.status}).`);
      return buildJsonResponse({ error: errorMsg }, mapClientStatus(upstream.status), corsHeaders);
    }

    const key = typeof data?.key === 'string' ? data.key.trim() : '';
    if (!key || key.length <= 8) {
      return buildJsonResponse(
        { error: extractErrorMessage(data, 'OpenRouter did not return a valid session key.') },
        500,
        corsHeaders
      );
    }

    return buildJsonResponse({ key }, 200, corsHeaders);
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return buildJsonResponse(
      {
        error: isAbort
          ? 'OpenRouter token exchange timed out. Please try signing in again.'
          : 'Unable to reach OpenRouter to complete sign-in. Please try again.',
      },
      500,
      corsHeaders
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  return handleOpenRouterExchangeRequest(context.request, context.env);
}

export async function onRequestOptions(context: PagesFunctionContext): Promise<Response> {
  return handleOpenRouterExchangeRequest(context.request, context.env);
}
