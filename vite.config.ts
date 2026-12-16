import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import type {IncomingMessage, ServerResponse} from 'http';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

const KILO_GATEWAY_URL = 'https://api.kilo.ai/api/gateway/chat/completions';
const KILO_MODELS_URL = 'https://api.kilo.ai/api/gateway/models';
const FALLBACK_AUTO_MODEL = 'kilo-auto/free';
const SLOW_REASONING_REGEX =
  /(?:thinking|reason|qwq|toolcall|lyria|(?:^|[/:_-])(?:r1|o1|o3)(?:$|[/:_-]))/i;
const FALLBACK_FAST_MODELS = [
  FALLBACK_AUTO_MODEL,
  'qwen/qwen3-coder:free',
  'mistralai/devstral-small:free',
  'google/gemma-4-26b-a4b-it:free',
];
import crypto from 'crypto';
import os from 'os';

const PLAN_MODE_GUARDRAIL =
  'STRICT TONE & CO-FOUNDER RULE: Keep every response warm, honest, respectful, and polite in ALL languages—NEVER use profanity, swearing, vulgar slang, or rude words. During Plan Mode brainstorming, talk naturally like a real human co-founder chatting with a friend (never a stiff formula), share genuine opinionated advice, and ONLY output [PROMPT_BOX]...[/PROMPT_BOX] once the user agrees on the direction.';
const RESPECTFUL_TONE_GUARDRAIL =
  'STRICT RESPECTFUL TONE RULE: Keep all text, labels, and copy completely clean, respectful, and polite in every language—never include profanity, swearing, or rude words.';
const KILO_PROTECTED_RESOURCE_URL = 'https://api.kilo.ai/.well-known/oauth-protected-resource';
const KILO_DEFAULT_AUTH_SERVER = 'https://uts.kiloapps.io';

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

function resolveDevOrigin(req: IncomingMessage): string {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').trim();
  const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  return `${isLocal ? 'http' : 'https'}://${host}`;
}

async function fetchDevKiloOAuthMeta(signal?: AbortSignal) {
  let authServer = KILO_DEFAULT_AUTH_SERVER;
  let resource = 'https://app.kilo.ai';
  let scopesSupported = ['kilo-gateway:inference'];
  try {
    const res = await fetch(KILO_PROTECTED_RESOURCE_URL, {method: 'GET', signal});
    if (res.ok) {
      const data = (await res.json()) as {
        resource?: string;
        authorization_servers?: string[];
        scopes_supported?: string[];
      };
      if (data.resource?.startsWith('https://')) resource = data.resource;
      if (data.authorization_servers?.[0]?.startsWith('https://')) {
        authServer = data.authorization_servers[0].replace(/\/+$/, '');
      }
      if (Array.isArray(data.scopes_supported) && data.scopes_supported.length > 0) {
        scopesSupported = data.scopes_supported.filter(s => typeof s === 'string');
      }
    }
  } catch {
    // fallback
  }
  try {
    const authRes = await fetch(`${authServer}/.well-known/oauth-authorization-server`, {
      method: 'GET',
      signal,
    });
    if (authRes.ok) {
      const meta = (await authRes.json()) as {
        issuer?: string;
        authorization_endpoint?: string;
        token_endpoint?: string;
        revocation_endpoint?: string;
      };
      return {
        resource,
        issuer: meta.issuer || authServer,
        authorization_endpoint: meta.authorization_endpoint || `${authServer}/authorize`,
        token_endpoint: meta.token_endpoint || `${authServer}/token`,
        revocation_endpoint: meta.revocation_endpoint || `${authServer}/revoke`,
        scopes_supported: scopesSupported,
      };
    }
  } catch {
    // fallback
  }
  return {
    resource,
    issuer: authServer,
    authorization_endpoint: `${authServer}/authorize`,
    token_endpoint: `${authServer}/token`,
    revocation_endpoint: `${authServer}/revoke`,
    scopes_supported: scopesSupported,
  };
}

function withDevGuardrail(
  messages: Array<{role?: string; content?: unknown}>,
  isPlan: boolean
): Array<{role?: string; content?: unknown}> {
  const guardrail = isPlan ? PLAN_MODE_GUARDRAIL : RESPECTFUL_TONE_GUARDRAIL;
  const next = [...messages];
  const sysIdx = next.findIndex(m => m && m.role === 'system');
  if (sysIdx !== -1 && typeof next[sysIdx].content === 'string') {
    next[sysIdx] = {...next[sysIdx], content: `${next[sysIdx].content}\n\n${guardrail}`};
    return next;
  }
  return [{role: 'system', content: guardrail}, ...next];
}

let devCachedModels: string[] = [];
let devCachedModelsAt = 0;

async function getDevFastModels(signal: AbortSignal): Promise<string[]> {
  const now = Date.now();
  if (devCachedModels.length > 0 && now - devCachedModelsAt < 5 * 60 * 1000) {
    return devCachedModels;
  }
  try {
    const res = await fetch(KILO_MODELS_URL, {method: 'GET', signal});
    if (!res.ok) return FALLBACK_FAST_MODELS;
    const payload = (await res.json()) as {
      data?: Array<{
        id?: unknown;
        pricing?: {prompt?: unknown} | null;
        architecture?: {output_modalities?: unknown} | null;
      }>;
    };
    const entries = Array.isArray(payload?.data) ? payload.data : [];
    const selected: string[] = [FALLBACK_AUTO_MODEL];
    for (const entry of entries) {
      if (!entry || typeof entry.id !== 'string') continue;
      const id = entry.id.trim();
      if (!id || id === FALLBACK_AUTO_MODEL || SLOW_REASONING_REGEX.test(id)) continue;
      const outMods = entry.architecture?.output_modalities;
      if (Array.isArray(outMods) && (!outMods.includes('text') || outMods.includes('audio'))) {
        continue;
      }
      const isFree =
        id.endsWith(':free') ||
        (entry.pricing &&
          entry.pricing.prompt !== undefined &&
          entry.pricing.prompt !== '' &&
          Number(entry.pricing.prompt) === 0);
      if (isFree && !selected.includes(id)) {
        selected.push(id);
      }
      if (selected.length >= 4) break;
    }
    devCachedModels = selected;
    devCachedModelsAt = now;
    return selected;
  } catch {
    return FALLBACK_FAST_MODELS;
  }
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

function kiloDevProxyPlugin(): Plugin {
  return {
    name: 'kilo-dev-chat-proxy',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const reqUrl = new URL(req.url || '/', 'http://localhost');
        const pathname = reqUrl.pathname;
        const method = (req.method || 'GET').toUpperCase();

        if (pathname === '/api/kilo/client-metadata.json') {
          const origin = resolveDevOrigin(req);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(
            JSON.stringify({
              client_id: `${origin}/api/kilo/client-metadata.json`,
              client_name: 'Endlock AI Studio',
              client_uri: origin,
              redirect_uris: [`${origin}/auth-callback.html`],
              grant_types: ['authorization_code', 'refresh_token'],
              response_types: ['code'],
              token_endpoint_auth_method: 'none',
              scope: 'kilo-gateway:inference',
            })
          );
          return;
        }

        if (pathname === '/api/kilo/oauth-metadata') {
          const meta = await fetchDevKiloOAuthMeta();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(meta));
          return;
        }

        if (pathname === '/api/kilo/token') {
          if (method === 'OPTIONS') {
            res.statusCode = 204;
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
            res.end();
            return;
          }
          if (method !== 'POST') {
            res.statusCode = 405;
            res.end(JSON.stringify({error: 'Method not allowed'}));
            return;
          }
          try {
            const body = await readDevJsonBody(req);
            const grantType =
              typeof body.grant_type === 'string' ? body.grant_type.trim() : 'authorization_code';
            const clientId = typeof body.client_id === 'string' ? body.client_id.trim() : '';
            if (!clientId) {
              res.statusCode = 400;
              res.end(JSON.stringify({error: 'Missing client_id.'}));
              return;
            }
            const meta = await fetchDevKiloOAuthMeta();
            const allowedOrigin = new URL(meta.issuer).origin;
            const targetEndpoint =
              typeof body.token_endpoint === 'string' &&
              body.token_endpoint.startsWith(`${allowedOrigin}/`)
                ? body.token_endpoint
                : meta.token_endpoint;

            const form = new URLSearchParams();
            form.set('grant_type', grantType);
            form.set('client_id', clientId);
            if (grantType === 'refresh_token') {
              const refreshToken =
                typeof body.refresh_token === 'string' ? body.refresh_token.trim() : '';
              if (!refreshToken) {
                res.statusCode = 400;
                res.end(JSON.stringify({error: 'Missing refresh_token.'}));
                return;
              }
              form.set('refresh_token', refreshToken);
            } else {
              const code = typeof body.code === 'string' ? body.code.trim() : '';
              const codeVerifier =
                typeof body.code_verifier === 'string' ? body.code_verifier.trim() : '';
              const redirectUri =
                typeof body.redirect_uri === 'string' ? body.redirect_uri.trim() : '';
              if (!code || !codeVerifier || !redirectUri) {
                res.statusCode = 400;
                res.end(JSON.stringify({error: 'Missing code, code_verifier, or redirect_uri.'}));
                return;
              }
              form.set('code', code);
              form.set('code_verifier', codeVerifier);
              form.set('redirect_uri', redirectUri);
            }
            const upstream = await fetch(targetEndpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                Accept: 'application/json',
              },
              body: form.toString(),
            });
            const rawText = await upstream.text();
            res.statusCode = upstream.status;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(rawText);
          } catch {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({error: 'Failed to reach Kilo OAuth token endpoint.'}));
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

        if (pathname !== '/api/chat' && pathname !== '/api/completions') {
          next();
          return;
        }

        if (method === 'OPTIONS') {
          res.statusCode = 204;
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-user-email, x-admin-pin');
          res.end();
          return;
        }

        if (method === 'GET') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ok: true, provider: 'kilo', streaming: true}));
          return;
        }

        if (method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({error: 'Method not allowed'}));
          return;
        }

        let body: Record<string, unknown>;
        try {
          body = await readDevJsonBody(req);
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({error: 'Invalid JSON request body.'}));
          return;
        }

        if (!Array.isArray(body.messages) || body.messages.length === 0) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({error: 'Request body must include a valid messages array.'}));
          return;
        }

        const incomingAuthHeader = String(req.headers.authorization || '').trim();
        const bearerMatch = incomingAuthHeader.match(/^Bearer\s+(.+)$/i);
        const candidateToken = bearerMatch ? bearerMatch[1].trim() : '';
        const hasUserKiloToken = Boolean(
          candidateToken &&
            candidateToken.toLowerCase() !== 'anonymous' &&
            candidateToken.toLowerCase() !== 'null' &&
            candidateToken.toLowerCase() !== 'undefined'
        );
        const upstreamBearerToken = hasUserKiloToken ? candidateToken : 'anonymous';
        const authModeHeader = hasUserKiloToken ? 'user' : 'anonymous';

        const mode = typeof body.mode === 'string' ? body.mode.toLowerCase() : '';
        const purpose = typeof body.purpose === 'string' ? body.purpose.toLowerCase() : '';
        const isPlan = mode === 'plan' || purpose === 'plan' || purpose === 'brainstorm';
        const rawMax =
          typeof body.max_tokens === 'number' && Number.isFinite(body.max_tokens)
            ? Math.floor(body.max_tokens)
            : isPlan
              ? 650
              : 16000;
        const maxTokens = isPlan
          ? Math.min(650, Math.max(128, rawMax))
          : Math.min(16000, Math.max(128, rawMax));

        const finalMessages = withDevGuardrail(
          body.messages as Array<{role?: string; content?: unknown}>,
          isPlan
        );

        const abortController = new AbortController();
        const onClose = () => abortController.abort();
        req.on('close', onClose);

        try {
          const models = await getDevFastModels(abortController.signal);
          let lastStatus = 502;

          for (const model of models) {
            if (abortController.signal.aborted) break;

            const callGateway = (includeReasoningNone: boolean) =>
              fetch(KILO_GATEWAY_URL, {
                method: 'POST',
                signal: abortController.signal,
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${upstreamBearerToken}`,
                  'HTTP-Referer': 'https://workers.dev',
                  'X-Title': 'Endlock AI',
                },
                body: JSON.stringify({
                  model,
                  messages: finalMessages,
                  max_tokens: maxTokens,
                  stream: true,
                  ...(includeReasoningNone ? {reasoning: {effort: 'none'}} : {}),
                }),
              });

            let upstreamRes = await callGateway(true);
            if (upstreamRes.status === 400 || upstreamRes.status === 422) {
              const errBody = await upstreamRes.text().catch(() => '');
              if (/reasoning is mandatory|requires a non-empty 'tools' array/i.test(errBody)) {
                lastStatus = upstreamRes.status;
                continue;
              }
              upstreamRes = await callGateway(false);
            }

            if (!upstreamRes.ok) {
              lastStatus = upstreamRes.status || 502;
              if (hasUserKiloToken && (lastStatus === 401 || lastStatus === 403)) {
                break;
              }
              continue;
            }

            const ct = (upstreamRes.headers.get('content-type') || '').toLowerCase();
            if (ct.includes('text/html')) {
              lastStatus = 502;
              continue;
            }

            if (upstreamRes.body && !ct.includes('application/json')) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
              res.setHeader('Cache-Control', 'no-cache, no-transform');
              res.setHeader('X-Kilo-Model', model);
              res.setHeader('X-Kilo-Auth-Mode', authModeHeader);
              const reader = upstreamRes.body.getReader();
              try {
                while (true) {
                  if (abortController.signal.aborted) break;
                  const {done, value} = await reader.read();
                  if (done) break;
                  if (value && value.length > 0 && !res.writableEnded) {
                    res.write(value);
                  }
                }
              } finally {
                reader.releaseLock();
                if (!res.writableEnded) res.end();
              }
              return;
            }

            const rawJson = await upstreamRes.text();
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('X-Kilo-Model', model);
            res.setHeader('X-Kilo-Auth-Mode', authModeHeader);
            res.end(rawJson);
            return;
          }

          if (!res.headersSent) {
            res.statusCode = lastStatus >= 400 && lastStatus < 600 ? lastStatus : 502;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: 'AI gateway is temporarily unavailable. Please try again in a moment.',
              })
            );
          }
        } catch {
          if (!abortController.signal.aborted && !res.headersSent) {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: 'Unable to reach the AI gateway right now. Please try again.',
              })
            );
          } else if (!res.writableEnded) {
            res.end();
          }
        } finally {
          req.off('close', onClose);
        }
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      kiloDevProxyPlugin(),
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
