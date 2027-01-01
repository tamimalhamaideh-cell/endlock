/**
 * Cloudflare Pages Function: GET/POST /api/github-exchange + GET /auth/callback
 * Real Official GitHub OAuth 2.0 code exchange (zero client secrets in browser code)
 * & same-origin GitHub multi-file repository push proxy for iframe popup sessions.
 *
 * Reads GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, and APP_URL strictly from server env
 * (`context.env` on Cloudflare Pages, `process.env` in Express/Vite).
 */

import {
  checkSlidingWindowRateLimit,
  forbiddenOriginResponse,
  getClientIp,
  isValidCsrfStateToken,
  rateLimitErrorResponse,
} from './_security.ts';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_SCOPE = 'repo';
const GH_RATE_LIMIT_PER_MIN = 30;

const STATE_COOKIE_NAME = 'github_oauth_state_nonce';
const SESSION_COOKIE_NAME = 'github_oauth_session';
const STATE_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PENDING_STATES = 500;
const MAX_SESSIONS = 1000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_CODE_LENGTH = 512;

export interface CloudflareGitHubEnv {
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  APP_URL?: string;
}

interface PagesFunctionContext {
  request: Request;
  env?: CloudflareGitHubEnv;
}

export interface GitHubAuthUser {
  login: string;
  name: string | null;
  avatarUrl: string;
}

interface PendingStateEntry {
  nonceHash: string;
  redirectUri: string;
  expiresAt: number;
}

interface SessionEntry {
  accessToken: string;
  user: GitHubAuthUser;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __endlockGhPendingStates?: Map<string, PendingStateEntry>;
  __endlockGhSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__endlockGhPendingStates ??= new Map());
const sessions = (globalStore.__endlockGhSessions ??= new Map());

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

function getExpectedOrigin(request: Request, env?: CloudflareGitHubEnv): string {
  const rawAppUrl = (env?.APP_URL || '').trim().replace(/\/+$/, '');
  if (rawAppUrl) {
    try {
      return new URL(rawAppUrl).origin;
    } catch {
      // ignore invalid APP_URL
    }
  }
  return new URL(request.url).origin;
}

function getRedirectUri(request: Request, env?: CloudflareGitHubEnv): string {
  const rawAppUrl = (env?.APP_URL || '').trim().replace(/\/+$/, '');
  if (rawAppUrl) {
    return `${rawAppUrl}/auth/callback`;
  }
  return `${new URL(request.url).origin}/auth/callback`;
}

function isAllowedSameOrigin(request: Request, env?: CloudflareGitHubEnv): boolean {
  const originHeader = request.headers.get('origin');
  if (!originHeader) return false;
  const reqOrigin = new URL(request.url).origin;
  const appOrigin = getExpectedOrigin(request, env);
  return originHeader === reqOrigin || originHeader === appOrigin;
}

function getSameOriginCorsHeaders(request: Request, env?: CloudflareGitHubEnv): Record<string, string> {
  const originHeader = request.headers.get('origin');
  if (!originHeader) return {};
  if (isAllowedSameOrigin(request, env)) {
    return {
      'Access-Control-Allow-Origin': originHeader,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Credentials': 'true',
      Vary: 'Origin',
    };
  }
  return {};
}

function parseCookies(headerValue: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headerValue) return out;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function randomHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEquals(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] || 0) ^ (bBytes[i] || 0);
  }
  return diff === 0;
}

function pruneMap<T extends { expiresAt: number }>(map: Map<string, T>, maxEntries: number): void {
  const now = Date.now();
  for (const [k, v] of map.entries()) {
    if (v.expiresAt <= now) map.delete(k);
  }
  while (map.size >= maxEntries) {
    const oldest = map.keys().next().value;
    if (!oldest) break;
    map.delete(oldest);
  }
}

function buildCookieHeader(name: string, value: string, path: string, maxAgeSec: number): string {
  // Unpartitioned HttpOnly; Secure; SameSite=None so cookies persist across popup & preview iframe
  return `${name}=${encodeURIComponent(value)}; Path=${path}; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None`;
}

function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider: 'github' }
    : { type: 'OAUTH_AUTH_ERROR', provider: 'github', error: errorMessage || 'GitHub authentication failed.' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'GitHub connected successfully. This window will close automatically.'
    : 'GitHub sign-in could not be completed. You can close this window and try again.';

  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>GitHub OAuth Callback</title></head>
  <body style="font-family:system-ui,sans-serif;padding:2rem;text-align:center;color:#0f172a;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

function sanitizeRepoName(raw: string): string {
  const cleaned = String(raw || 'endlock-studio-app')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/\.{2,}/g, '-')
    .slice(0, 64);
  return cleaned || 'endlock-studio-app';
}

function isSafeRepoFilePath(filePath: string): boolean {
  if (!filePath || typeof filePath !== 'string') return false;
  if (filePath.startsWith('/') || filePath.includes('\\') || filePath.includes('\0')) return false;
  const parts = filePath.split('/');
  return parts.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
}

function isValidGitHubRepoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'github.com';
  } catch {
    return false;
  }
}

async function githubApiFetch(path: string, token: string, init?: RequestInit): Promise<Response> {
  return fetch(`${GITHUB_API_BASE}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'Endlock-Studio-OAuth',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });
}

async function fetchGitHubProfile(accessToken: string): Promise<GitHubAuthUser | null> {
  const res = await githubApiFetch('/user', accessToken);
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as {
    login?: unknown;
    name?: unknown;
    avatar_url?: unknown;
  } | null;
  if (!data || typeof data.login !== 'string' || !data.login.trim()) return null;
  return {
    login: data.login.trim(),
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : null,
    avatarUrl: typeof data.avatar_url === 'string' ? data.avatar_url : '',
  };
}

async function exchangeCodeWithGitHub(params: {
  code: string;
  redirectUri?: string;
  clientId: string;
  clientSecret: string;
}): Promise<{ accessToken?: string; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const body = new URLSearchParams({
      client_id: params.clientId,
      client_secret: params.clientSecret,
      code: params.code,
    });
    if (params.redirectUri) {
      body.set('redirect_uri', params.redirectUri);
    }
    const res = await fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    const data = (await res.json().catch(() => null)) as {
      access_token?: unknown;
      error?: unknown;
      error_description?: unknown;
    } | null;
    if (!res.ok) {
      return {
        error:
          (typeof data?.error_description === 'string' && data.error_description) ||
          (typeof data?.error === 'string' && data.error) ||
          `GitHub token exchange failed (${res.status}).`,
      };
    }
    const token = typeof data?.access_token === 'string' ? data.access_token.trim() : '';
    if (!token) {
      return {
        error:
          (typeof data?.error_description === 'string' && data.error_description) ||
          (typeof data?.error === 'string' && data.error) ||
          'GitHub did not return an access token.',
      };
    }
    return { accessToken: token };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      error: isAbort
        ? 'GitHub token exchange timed out. Please try again.'
        : 'Unable to reach GitHub to complete sign-in.',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function pushFilesWithSingleCommit(params: {
  token: string;
  owner: string;
  repoName: string;
  description: string;
  isPrivate: boolean;
  commitMessage?: string;
  files: Record<string, { content: string; isBase64?: boolean }>;
}): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  owner?: string;
  repoName?: string;
  htmlUrl?: string;
  branch?: string;
  commitSha?: string;
  pushedFiles?: number;
  createdNewRepo?: boolean;
}> {
  const safeRepo = sanitizeRepoName(params.repoName);
  const validEntries = Object.entries(params.files).filter(
    ([path, payload]) => isSafeRepoFilePath(path) && payload && typeof payload.content === 'string'
  );
  if (validEntries.length === 0) {
    return { ok: false, status: 400, error: 'No valid project files provided.' };
  }

  let createdNewRepo = false;
  let branch = 'main';
  let htmlUrl = `https://github.com/${params.owner}/${safeRepo}`;

  const createRes = await githubApiFetch('/user/repos', params.token, {
    method: 'POST',
    body: JSON.stringify({
      name: safeRepo,
      description: String(params.description || 'Built with Endlock Studio').slice(0, 180),
      private: Boolean(params.isPrivate),
      auto_init: true,
    }),
  });

  if (createRes.ok) {
    const json = (await createRes.json().catch(() => ({}))) as { html_url?: string; default_branch?: string };
    createdNewRepo = true;
    if (json.html_url && isValidGitHubRepoUrl(json.html_url)) htmlUrl = json.html_url;
    if (json.default_branch) branch = json.default_branch;
  } else if (createRes.status === 422) {
    const existingRes = await githubApiFetch(
      `/repos/${encodeURIComponent(params.owner)}/${encodeURIComponent(safeRepo)}`,
      params.token
    );
    if (!existingRes.ok) {
      return { ok: false, status: existingRes.status, error: `Repository "${safeRepo}" could not be accessed.` };
    }
    const existingJson = (await existingRes.json().catch(() => ({}))) as { html_url?: string; default_branch?: string };
    if (existingJson.html_url && isValidGitHubRepoUrl(existingJson.html_url)) htmlUrl = existingJson.html_url;
    if (existingJson.default_branch) branch = existingJson.default_branch;
  } else {
    return { ok: false, status: createRes.status, error: `Failed to create repository (${createRes.status}).` };
  }

  const repoBase = `/repos/${encodeURIComponent(params.owner)}/${encodeURIComponent(safeRepo)}`;

  // Try single atomic commit via Git Data API (blobs -> tree -> commit -> update ref)
  try {
    const refRes = await githubApiFetch(`${repoBase}/git/ref/heads/${encodeURIComponent(branch)}`, params.token);
    if (refRes.ok) {
      const refJson = (await refRes.json()) as { object?: { sha?: string } };
      const baseCommitSha = refJson.object?.sha;
      if (baseCommitSha) {
        const commitRes = await githubApiFetch(`${repoBase}/git/commits/${baseCommitSha}`, params.token);
        const commitJson = commitRes.ok
          ? ((await commitRes.json()) as { tree?: { sha?: string } })
          : null;
        const baseTreeSha = commitJson?.tree?.sha;

        if (baseTreeSha) {
          const treeItems: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];
          for (const [filePath, item] of validEntries) {
            const blobRes = await githubApiFetch(`${repoBase}/git/blobs`, params.token, {
              method: 'POST',
              body: JSON.stringify({
                content: item.content,
                encoding: item.isBase64 ? 'base64' : 'utf-8',
              }),
            });
            if (!blobRes.ok) throw new Error(`Blob upload failed for ${filePath}`);
            const blobJson = (await blobRes.json()) as { sha?: string };
            if (!blobJson.sha) throw new Error(`Missing blob sha for ${filePath}`);
            treeItems.push({ path: filePath, mode: '100644', type: 'blob', sha: blobJson.sha });
          }

          const newTreeRes = await githubApiFetch(`${repoBase}/git/trees`, params.token, {
            method: 'POST',
            body: JSON.stringify({ base_tree: baseTreeSha, tree: treeItems }),
          });
          if (!newTreeRes.ok) throw new Error('Tree creation failed');
          const newTreeJson = (await newTreeRes.json()) as { sha?: string };
          if (!newTreeJson.sha) throw new Error('Missing tree sha');

          const resolvedCommitMessage =
            String(params.commitMessage || '').trim().slice(0, 140) ||
            (createdNewRepo
              ? `Initial commit via Endlock Studio (${treeItems.length} files)`
              : 'Update app via Endlock Studio');

          const newCommitRes = await githubApiFetch(`${repoBase}/git/commits`, params.token, {
            method: 'POST',
            body: JSON.stringify({
              message: resolvedCommitMessage,
              tree: newTreeJson.sha,
              parents: [baseCommitSha],
            }),
          });
          if (!newCommitRes.ok) throw new Error('Commit creation failed');
          const newCommitJson = (await newCommitRes.json()) as { sha?: string };
          if (!newCommitJson.sha) throw new Error('Missing commit sha');

          const patchRefRes = await githubApiFetch(
            `${repoBase}/git/refs/heads/${encodeURIComponent(branch)}`,
            params.token,
            { method: 'PATCH', body: JSON.stringify({ sha: newCommitJson.sha }) }
          );
          if (patchRefRes.ok) {
            return {
              ok: true,
              status: 200,
              owner: params.owner,
              repoName: safeRepo,
              htmlUrl,
              branch,
              commitSha: newCommitJson.sha,
              pushedFiles: treeItems.length,
              createdNewRepo,
            };
          }
        }
      }
    }
  } catch {
    // Fallback to Contents API below for empty/newly initialized repositories
  }

  // Fallback: PUT /contents/{path}
  let pushedFiles = 0;
  let lastCommitSha: string | undefined;
  for (const [filePath, item] of validEntries) {
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const apiPath = `${repoBase}/contents/${encodedPath}`;
    let existingSha: string | undefined;
    try {
      const checkRes = await githubApiFetch(`${apiPath}?ref=${encodeURIComponent(branch)}`, params.token);
      if (checkRes.ok) {
        const meta = (await checkRes.json()) as { sha?: string };
        if (typeof meta.sha === 'string') existingSha = meta.sha;
      }
    } catch {
      // new file
    }

    const base64Content = item.isBase64
      ? item.content
      : btoa(
          Array.from(new TextEncoder().encode(item.content), (b) => String.fromCharCode(b)).join('')
        );

    const fallbackMsg =
      String(params.commitMessage || '').trim().slice(0, 140) ||
      (createdNewRepo ? `Initial commit via Endlock Studio: ${filePath}` : `Update app via Endlock Studio: ${filePath}`);
    const putRes = await githubApiFetch(apiPath, params.token, {
      method: 'PUT',
      body: JSON.stringify({
        message: fallbackMsg,
        content: base64Content,
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });
    if (!putRes.ok) {
      return { ok: false, status: putRes.status, error: `Failed to push ${filePath} (${putRes.status}).` };
    }
    const putJson = (await putRes.json().catch(() => ({}))) as { commit?: { sha?: string } };
    if (putJson.commit?.sha) lastCommitSha = putJson.commit.sha;
    pushedFiles += 1;
  }

  return {
    ok: true,
    status: 200,
    owner: params.owner,
    repoName: safeRepo,
    htmlUrl,
    branch,
    commitSha: lastCommitSha,
    pushedFiles,
    createdNewRepo,
  };
}

export async function handleGitHubCallbackRequest(
  request: Request,
  env?: CloudflareGitHubEnv
): Promise<Response> {
  const url = new URL(request.url);
  const errorParam = url.searchParams.get('error');
  const code = (url.searchParams.get('code') || '').trim();
  const state = (url.searchParams.get('state') || '').trim();
  const cookies = parseCookies(request.headers.get('cookie'));
  const stateNonce = cookies[STATE_COOKIE_NAME] || '';

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  headers.append('Set-Cookie', buildCookieHeader(STATE_COOKIE_NAME, '', '/auth/callback', 0));

  if (errorParam) {
    return new Response(renderOAuthCallbackHtml(false, errorParam), { status: 400, headers });
  }

  const pending = pendingStates.get(state);
  pendingStates.delete(state);
  if (!code || !state || !stateNonce || !pending || pending.expiresAt <= Date.now()) {
    return new Response(renderOAuthCallbackHtml(false, 'Invalid or expired OAuth state.'), {
      status: 400,
      headers,
    });
  }

  const expectedHash = await sha256Hex(stateNonce);
  if (!constantTimeEquals(pending.nonceHash, expectedHash)) {
    return new Response(renderOAuthCallbackHtml(false, 'OAuth state verification failed.'), {
      status: 400,
      headers,
    });
  }

  const clientId = (env?.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (env?.GITHUB_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    return new Response(
      renderOAuthCallbackHtml(false, 'GITHUB_CLIENT_ID or GITHUB_CLIENT_SECRET is not configured.'),
      { status: 500, headers }
    );
  }

  const exchanged = await exchangeCodeWithGitHub({
    code,
    redirectUri: pending.redirectUri,
    clientId,
    clientSecret,
  });
  if (!exchanged.accessToken) {
    return new Response(
      renderOAuthCallbackHtml(false, exchanged.error || 'GitHub token exchange failed.'),
      { status: 500, headers }
    );
  }

  const user = await fetchGitHubProfile(exchanged.accessToken);
  if (!user) {
    return new Response(renderOAuthCallbackHtml(false, 'Could not fetch GitHub profile.'), {
      status: 500,
      headers,
    });
  }

  pruneMap(sessions, MAX_SESSIONS);
  const sessionId = randomHex(32);
  sessions.set(sessionId, {
    accessToken: exchanged.accessToken,
    user,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  headers.append('Set-Cookie', buildCookieHeader(SESSION_COOKIE_NAME, sessionId, '/', 7 * 24 * 60 * 60));
  return new Response(renderOAuthCallbackHtml(true), { status: 200, headers });
}

export async function handleGitHubExchangeRequest(
  request: Request,
  env?: CloudflareGitHubEnv
): Promise<Response> {
  const method = request.method.toUpperCase();
  const corsHeaders = getSameOriginCorsHeaders(request, env);

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } });
  }

  const clientId = (env?.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (env?.GITHUB_CLIENT_SECRET || '').trim();
  const configured = Boolean(clientId && clientSecret);

  if (method === 'GET') {
    const url = new URL(request.url);
    const action = (url.searchParams.get('action') || 'config').toLowerCase();

    if (action === 'session') {
      const cookies = parseCookies(request.headers.get('cookie'));
      const sid = cookies[SESSION_COOKIE_NAME] || '';
      const entry = sid ? sessions.get(sid) : undefined;
      if (entry && entry.expiresAt > Date.now()) {
        return jsonResponse({ connected: true, user: entry.user, mode: 'oauth-session' }, 200, corsHeaders);
      }
      if (sid && entry) sessions.delete(sid);
      return jsonResponse({ connected: false, configured }, 200, corsHeaders);
    }

    if (action === 'authorize') {
      if (!configured) {
        return jsonResponse(
          {
            configured: false,
            error: 'GitHub OAuth app keys (GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET) are not configured yet. You can connect immediately using a GitHub Personal Access Token below.',
          },
          400,
          corsHeaders
        );
      }
      pruneMap(pendingStates, MAX_PENDING_STATES);
      const state = randomHex(24);
      const nonce = randomHex(24);
      const redirectUri = getRedirectUri(request, env);
      pendingStates.set(state, {
        nonceHash: await sha256Hex(nonce),
        redirectUri,
        expiresAt: Date.now() + STATE_TTL_MS,
      });

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: GITHUB_SCOPE,
        state,
        allow_signup: 'true',
      });
      const headers = new Headers(corsHeaders);
      headers.append('Set-Cookie', buildCookieHeader(STATE_COOKIE_NAME, nonce, '/auth/callback', 600));
      return jsonResponse(
        {
          configured: true,
          url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}`,
          redirectUri,
          state,
        },
        200,
        headers
      );
    }

    return jsonResponse(
      {
        configured,
        callbackUrl: getRedirectUri(request, env),
      },
      200,
      corsHeaders
    );
  }

  if (method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use GET or POST.' }, 405, corsHeaders);
  }

  if (request.headers.get('origin') && !isAllowedSameOrigin(request, env)) {
    return forbiddenOriginResponse();
  }

  const rl = checkSlidingWindowRateLimit(
    `github:${getClientIp(request)}`,
    GH_RATE_LIMIT_PER_MIN,
    60_000
  );
  if (!rl.allowed) {
    return rateLimitErrorResponse(rl.retryAfterSec, corsHeaders);
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ error: 'Unable to read request body.' }, 400, corsHeaders);
  }
  if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Invalid or oversized request payload.' }, 400, corsHeaders);
  }

  let parsed: Record<string, unknown>;
  try {
    const json = JSON.parse(rawBody) as unknown;
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return jsonResponse({ error: 'Request body must be a JSON object.' }, 400, corsHeaders);
    }
    parsed = json as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
  }

  const action = String(parsed.action || 'exchange').toLowerCase();

  // Logout (same-origin protected cookie mutation)
  if (action === 'logout') {
    if (request.headers.get('origin') && !isAllowedSameOrigin(request, env)) {
      return jsonResponse({ error: 'Forbidden origin.' }, 403, corsHeaders);
    }
    const cookies = parseCookies(request.headers.get('cookie'));
    const sid = cookies[SESSION_COOKIE_NAME] || '';
    if (sid) sessions.delete(sid);
    const headers = new Headers(corsHeaders);
    headers.append('Set-Cookie', buildCookieHeader(SESSION_COOKIE_NAME, '', '/', 0));
    return jsonResponse({ ok: true }, 200, headers);
  }

  // Server-side multi-file commit push using HttpOnly OAuth session cookie
  if (action === 'push') {
    if (!isAllowedSameOrigin(request, env)) {
      return jsonResponse({ error: 'Forbidden origin.' }, 403, corsHeaders);
    }
    const cookies = parseCookies(request.headers.get('cookie'));
    const sid = cookies[SESSION_COOKIE_NAME] || '';
    const session = sid ? sessions.get(sid) : undefined;
    if (!session || session.expiresAt <= Date.now()) {
      return jsonResponse({ error: 'GitHub OAuth session expired. Please reconnect.' }, 401, corsHeaders);
    }
    const filesObj =
      parsed.files && typeof parsed.files === 'object' && !Array.isArray(parsed.files)
        ? (parsed.files as Record<string, { content: string; isBase64?: boolean }>)
        : null;
    if (!filesObj) {
      return jsonResponse({ error: 'Missing files map.' }, 400, corsHeaders);
    }

    const pushRes = await pushFilesWithSingleCommit({
      token: session.accessToken,
      owner: session.user.login,
      repoName: String(parsed.repoName || 'my-endlock-app'),
      description: String(parsed.description || 'Built with Endlock Studio'),
      isPrivate: Boolean(parsed.isPrivate),
      commitMessage: typeof parsed.commitMessage === 'string' ? parsed.commitMessage : undefined,
      files: filesObj,
    });
    if (!pushRes.ok) {
      return jsonResponse({ error: pushRes.error || 'GitHub push failed.' }, pushRes.status === 401 ? 401 : 400, corsHeaders);
    }
    return jsonResponse(pushRes, 200, corsHeaders);
  }

  // Direct Cloudflare Pages redirect exchange: POST { code, redirect_uri? }
  const code = typeof parsed.code === 'string' ? parsed.code.trim() : '';
  if (!code || code.length > MAX_CODE_LENGTH) {
    return jsonResponse({ error: 'Missing or invalid GitHub authorization code.' }, 400, corsHeaders);
  }
  if (parsed.state !== undefined && !isValidCsrfStateToken(parsed.state)) {
    return jsonResponse({ error: 'Invalid GitHub OAuth state parameter.' }, 400, corsHeaders);
  }
  if (!configured) {
    return jsonResponse(
      {
        configured: false,
        error: 'GitHub OAuth credentials (GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET) are not configured on the server.',
      },
      400,
      corsHeaders
    );
  }

  const redirectUri =
    typeof parsed.redirect_uri === 'string' && parsed.redirect_uri.startsWith('http')
      ? parsed.redirect_uri
      : undefined;

  const exchanged = await exchangeCodeWithGitHub({ code, redirectUri, clientId, clientSecret });
  if (!exchanged.accessToken) {
    return jsonResponse({ error: exchanged.error || 'GitHub token exchange failed.' }, 400, corsHeaders);
  }

  const user = await fetchGitHubProfile(exchanged.accessToken);
  return jsonResponse(
    {
      access_token: exchanged.accessToken,
      ...(user ? { user } : {}),
    },
    200,
    corsHeaders
  );
}

export async function onRequestGet(context: PagesFunctionContext): Promise<Response> {
  return handleGitHubExchangeRequest(context.request, context.env);
}

export async function onRequestPost(context: PagesFunctionContext): Promise<Response> {
  return handleGitHubExchangeRequest(context.request, context.env);
}

export async function onRequestOptions(context: PagesFunctionContext): Promise<Response> {
  return handleGitHubExchangeRequest(context.request, context.env);
}
