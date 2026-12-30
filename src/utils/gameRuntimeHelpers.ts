// ---------------------------------------------------------------------------
// Pre-Injected Preview Runtime Helpers & Watchdog
// - Live FPS & Physics Body Watchdog (pauses heavy loops <15 FPS for >2s or >500 bodies)
// - window.AssetHelper (createTree, createCar, createLowPolyTerrain, createCharacter, createTexture, setSkybox)
// - window.SoundHelper (play: 'laser' | 'explosion' | 'coin' | 'jump' | 'hit' | 'win')
// - window.EffectsHelper (addBloom, spawnParticles)
// - window.JuiceHelper (shake, hitStop, squash, floatingText)
// - window.ControlHelper (attachThirdPerson, attachFirstPerson with WASD, mouse look, mobile touch joystick)
// - window.GameHelper (setScore, setHealth, gameOver, showToast)
// - window.PeerHelper (PeerJS P2P WebRTC: host, join, sync at 60fps)
// - window.UIHelper (toast, modal, chart via Chart.js, exportCSV)
// - window.AppHelper (router with Back/Forward hash navigation, authModal via DataHelper)
// ---------------------------------------------------------------------------

import type { PromptAttachment } from '@/types';
import { GENRE_AND_FILE_HELPERS_SCRIPT } from './genreHelpersTemplate';
import { APP_ENGINE_HELPERS_SCRIPT } from './appHelpersTemplate';
import { THREE_CAPSULE_GEOMETRY_POLYFILL_SCRIPT } from './threeCapsulePolyfill';

export const THREEJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';
export const THREEJS_FALLBACK_CDN_URL = 'https://unpkg.com/three@0.128.0/build/three.min.js';
export const GLTF_LOADER_CDN_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js';
export const GLTF_LOADER_FALLBACK_CDN_URL = 'https://unpkg.com/three@0.128.0/examples/js/loaders/GLTFLoader.js';
export const PEERJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
export const LUCIDE_CDN_URL = 'https://unpkg.com/lucide@latest';
export const SUPABASE_CDN_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
export const CHARTJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js';

// Four-Layer Zero-Trust Security Shield (strictly WITHOUT allow-same-origin for untrusted external embeds)
export const ZERO_TRUST_IFRAME_SANDBOX =
  'allow-scripts allow-forms allow-modals allow-popups allow-downloads';

// Hardware-accelerated 3D Game/App Preview Sandbox (permits WebGL2/WebGPU + pointer lock)
export const PREVIEW_3D_IFRAME_SANDBOX =
  'allow-scripts allow-same-origin allow-pointer-lock allow-modals allow-forms allow-popups allow-downloads';

const ZERO_TRUST_SCRIPT_HOSTS = [
  'https://cdn.babylonjs.com',
  'https://preview.babylonjs.com',
  'https://assets.babylonjs.com',
  'https://cdn.jsdelivr.net',
  'https://unpkg.com',
  'https://cdnjs.cloudflare.com',
  'https://cdn.tailwindcss.com',
  'https://esm.sh',
].join(' ');

const ZERO_TRUST_CONNECT_HOSTS = [
  'https://overpass-api.de',
  'https://en.wikipedia.org',
  'https://www.wikidata.org',
  'https://api.duckduckgo.com',
  'https://cdn.babylonjs.com',
  'https://assets.babylonjs.com',
  'https://preview.babylonjs.com',
  'https://cdn.jsdelivr.net',
  'https://unpkg.com',
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
  'wss://0.peerjs.com',
  'wss://relay.peer.ooo',
].join(' ');

export function buildZeroTrustCspMetaTag(apiOrigin?: string): string {
  let resolvedOrigin = '';
  const candidate =
    apiOrigin ||
    (typeof window !== 'undefined' && window.location && window.location.origin
      ? window.location.origin
      : '');
  if (candidate && candidate !== 'null') {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        resolvedOrigin = parsed.origin;
      }
    } catch {
      resolvedOrigin = '';
    }
  }
  const mpConnect = resolvedOrigin ? ` ${resolvedOrigin}/api/multiplayer` : '';
  const policy = [
    `default-src 'none'`,
    `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: ${ZERO_TRUST_SCRIPT_HOSTS}`,
    `connect-src blob: data: ${ZERO_TRUST_CONNECT_HOSTS}${mpConnect}`,
    `img-src 'self' data: blob: https:`,
    `style-src 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://unpkg.com`,
    `font-src 'self' data: blob: https://fonts.gstatic.com https://cdn.jsdelivr.net https://unpkg.com`,
    `media-src 'self' data: blob: https:`,
    `worker-src blob:`,
    `frame-src https://www.openstreetmap.org https://www.youtube-nocookie.com https://codepen.io`,
    `object-src 'none'`,
    `base-uri 'none'`,
  ].join('; ');
  return `<meta http-equiv="Content-Security-Policy" content="${policy.replace(/"/g, '&quot;')}" />\n`;
}

export function prependLine1ZeroTrustCsp(html: string, apiOrigin?: string): string {
  const withoutOldCsp = String(html || '').replace(
    /<meta\b[^>]*http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>\s*/gi,
    ''
  );
  const cspTag = buildZeroTrustCspMetaTag(apiOrigin);
  return `${cspTag}${withoutOldCsp}`;
}

export interface ValidatedPostMessageEnvelope {
  valid: boolean;
  reason?: string;
  sanitized?: Record<string, unknown>;
}

const DISALLOWED_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizePostMessageValue(
  value: unknown,
  depth = 0,
  maxDepth = 8
): { ok: boolean; value: unknown } {
  if (depth > maxDepth) {
    return { ok: false, value: null };
  }
  if (value === null || value === undefined) return { ok: true, value };
  const t = typeof value;
  if (t === 'string') {
    const str = value as string;
    return { ok: true, value: str.length > 250_000 ? str.slice(0, 250_000) : str };
  }
  if (t === 'number') {
    return { ok: true, value: Number.isFinite(value as number) ? value : 0 };
  }
  if (t === 'boolean') return { ok: true, value };
  if (Array.isArray(value)) {
    const arrOut: unknown[] = [];
    const cap = Math.min(value.length, 500);
    for (let i = 0; i < cap; i++) {
      const sub = sanitizePostMessageValue(value[i], depth + 1, maxDepth);
      if (!sub.ok) return { ok: false, value: null };
      arrOut.push(sub.value);
    }
    return { ok: true, value: arrOut };
  }
  if (t === 'object') {
    const objOut: Record<string, unknown> = Object.create(null);
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > 200) return { ok: false, value: null };
    for (let i = 0; i < entries.length; i++) {
      const [k, v] = entries[i];
      if (DISALLOWED_PROTO_KEYS.has(k)) return { ok: false, value: null };
      const sub = sanitizePostMessageValue(v, depth + 1, maxDepth);
      if (!sub.ok) return { ok: false, value: null };
      objOut[k] = sub.value;
    }
    return { ok: true, value: objOut };
  }
  return { ok: false, value: null };
}

export function validatePostMessageEnvelope(
  raw: unknown,
  opts?: { expectedNonce?: string; maxDepth?: number }
): ValidatedPostMessageEnvelope {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, reason: 'Envelope must be a plain object' };
  }
  const obj = raw as Record<string, unknown>;
  const hasChannelMarker =
    typeof obj.type === 'string' ||
    Object.keys(obj).some(k => k.startsWith('__'));
  if (!hasChannelMarker) {
    return { valid: false, reason: 'Missing message type or internal channel flag' };
  }
  if (
    opts?.expectedNonce &&
    typeof obj.__ztNonce === 'string' &&
    obj.__ztNonce !== opts.expectedNonce
  ) {
    return { valid: false, reason: 'Sandbox nonce mismatch' };
  }
  const sanitized = sanitizePostMessageValue(obj, 0, opts?.maxDepth ?? 8);
  if (!sanitized.ok || !sanitized.value || typeof sanitized.value !== 'object') {
    return { valid: false, reason: 'Envelope depth or payload schema violation' };
  }
  return { valid: true, sanitized: sanitized.value as Record<string, unknown> };
}

const FORBIDDEN_CARD_INPUT_TAG_RE =
  /<input\b[^>]*\b(?:name|id|autocomplete|placeholder|aria-label)\s*=\s*["'][^"']*(?:cc-number|cc-csc|cc-exp|card[\s_-]?number|cardnumber|cvv|cvc|security[\s_-]?code|credit[\s_-]?card)[^"']*["'][^>]*\/?>/gi;

const UNSAFE_IFRAME_SRC_RE =
  /<iframe\b[^>]*\bsrc\s*=\s*["']\s*(?:javascript|vbscript|data):[^"']*["'][^>]*>(?:[\s\S]*?<\/iframe>)?/gi;

export function sanitizeUntrustedCodeForZeroTrust(jsCode: string): {
  code: string;
  stripped: string[];
} {
  if (!jsCode) return { code: jsCode || '', stripped: [] };
  const stripped: string[] = [];
  let out = jsCode;

  // Block document.cookie / document['cookie'] reads & writes
  const cookieWriteRe = /\bdocument\s*(?:\.\s*cookie|\[\s*['"`]cookie['"`]\s*\])\s*=\s*[^;\n}]+/g;
  if (cookieWriteRe.test(out)) {
    stripped.push('document.cookie');
    out = out.replace(cookieWriteRe, 'void 0 /* ZeroTrust: document.cookie blocked */');
  }
  const cookieReadRe = /\bdocument\s*(?:\.\s*cookie|\[\s*['"`]cookie['"`]\s*\])/g;
  if (cookieReadRe.test(out)) {
    if (!stripped.includes('document.cookie')) stripped.push('document.cookie');
    out = out.replace(cookieReadRe, '"" /* ZeroTrust: document.cookie blocked */');
  }

  // Block window.parent / globalThis.parent / self.parent (including bracket notation)
  const parentRe = /\b(?:window|globalThis|self)\s*(?:\.\s*parent|\[\s*['"`]parent['"`]\s*\])/g;
  if (parentRe.test(out)) {
    stripped.push('window.parent');
    out = out.replace(parentRe, 'undefined /* ZeroTrust: window.parent blocked */');
  }

  // Block window.top / globalThis.top / self.top (including bracket notation)
  const topRe = /\b(?:window|globalThis|self)\s*(?:\.\s*top|\[\s*['"`]top['"`]\s*\])/g;
  if (topRe.test(out)) {
    stripped.push('window.top');
    out = out.replace(topRe, 'undefined /* ZeroTrust: window.top blocked */');
  }

  return { code: out, stripped };
}

export function sanitizeUntrustedHtmlForZeroTrust(html: string): {
  html: string;
  stripped: string[];
} {
  if (!html) return { html: html || '', stripped: [] };
  const stripped = new Set<string>();
  let out = html;

  if (FORBIDDEN_CARD_INPUT_TAG_RE.test(out)) {
    stripped.add('raw-card-input');
    out = out.replace(
      FORBIDDEN_CARD_INPUT_TAG_RE,
      '<!-- ZeroTrust: raw credit-card input removed -->'
    );
  }
  if (UNSAFE_IFRAME_SRC_RE.test(out)) {
    stripped.add('unsafe-iframe');
    out = out.replace(UNSAFE_IFRAME_SRC_RE, '<!-- ZeroTrust: unsafe iframe removed -->');
  }

  // Strip cookie / parent / top inside inline event handler attributes
  out = out.replace(
    /(\bon[a-z]+\s*=\s*)(["'])([\s\S]*?)\2/gi,
    (m, prefix: string, quote: string, handler: string) => {
      const res = sanitizeUntrustedCodeForZeroTrust(handler);
      if (!res.stripped.length) return m;
      res.stripped.forEach(s => stripped.add(s));
      return `${prefix}${quote}${res.code.replace(/\/\*[\s\S]*?\*\//g, '').trim()}${quote}`;
    }
  );

  // Strip cookie / parent / top inside untrusted inline <script> blocks only
  out = out.replace(
    /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi,
    (m, openTag: string, body: string, closeTag: string) => {
      if (
        /\bsrc\s*=/i.test(openTag) ||
        /\btype\s*=\s*["'](?:application\/json|importmap|ld\+json)["']/i.test(openTag) ||
        /\bdata-unstoppable-gate\s*=/i.test(openTag) ||
        body.includes('__ENDLOCK_') ||
        body.includes('__gameError')
      ) {
        return m;
      }
      const res = sanitizeUntrustedCodeForZeroTrust(body);
      if (!res.stripped.length) return m;
      res.stripped.forEach(s => stripped.add(s));
      return `${openTag}${res.code}${closeTag}`;
    }
  );

  return { html: out, stripped: Array.from(stripped) };
}

const ZERO_TRUST_SHIELD_RUNTIME_BODY = String.raw`
(function(cfg) {
  if (window.__ENDLOCK_ZERO_TRUST_SHIELD__) return;
  window.__ENDLOCK_ZERO_TRUST_SHIELD__ = true;
  cfg = cfg || {};

  // Capture parent postMessage safely before any untrusted script runs
  var rawHostPost = null;
  try {
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
      rawHostPost = window.parent.postMessage.bind(window.parent);
    }
  } catch (e) { rawHostPost = null; }

  var sandboxNonce = cfg.sandboxNonce ? String(cfg.sandboxNonce) : '';
  function sanitizeEnvelopeValue(val, depth) {
    if (depth > 8) return undefined;
    if (val === null || val === undefined) return val;
    var t = typeof val;
    if (t === 'string' || t === 'number' || t === 'boolean') return val;
    if (Array.isArray(val)) {
      var arr = [];
      for (var i = 0; i < Math.min(val.length, 400); i++) {
        var sub = sanitizeEnvelopeValue(val[i], depth + 1);
        if (sub !== undefined) arr.push(sub);
      }
      return arr;
    }
    if (t === 'object') {
      var out = {};
      var keys = Object.keys(val);
      for (var k = 0; k < Math.min(keys.length, 150); k++) {
        var key = keys[k];
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        var next = sanitizeEnvelopeValue(val[key], depth + 1);
        if (next !== undefined) out[key] = next;
      }
      return out;
    }
    return undefined;
  }

  var hostPost = function(payload, targetOrigin) {
    if (!rawHostPost || !payload || typeof payload !== 'object') return;
    var clean = sanitizeEnvelopeValue(payload, 0);
    if (!clean || typeof clean !== 'object') return;
    if (sandboxNonce && !clean.__ztNonce) clean.__ztNonce = sandboxNonce;
    try { rawHostPost(clean, targetOrigin || '*'); } catch (e) {}
  };

  // Defense-grade Fetch & XMLHttpRequest Domain Allowlist + 20 req/min Rate Limiter
  var ALLOW_HOSTS = [
    'overpass-api.de',
    'en.wikipedia.org',
    'wikidata.org',
    'api.duckduckgo.com',
    'babylonjs.com',
    'jsdelivr.net',
    'unpkg.com',
    'cdnjs.cloudflare.com',
    'tailwindcss.com',
    'esm.sh',
    'fonts.googleapis.com',
    'fonts.gstatic.com'
  ];
  var netTimestamps = [];
  function checkSandboxNetworkAllowance(rawUrl) {
    var uStr = String(rawUrl || '').trim();
    if (!uStr) return { ok: false, reason: 'Empty URL blocked by ZeroTrustSandboxGuard' };
    if (/^(?:blob:|data:)/i.test(uStr)) return { ok: true };
    var host = '';
    try {
      var parsed = new URL(uStr, (typeof location !== 'undefined' && location.href && location.origin !== 'null') ? location.href : 'https://invalid.local');
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, reason: 'Protocol blocked by ZeroTrustSandboxGuard' };
      }
      host = parsed.hostname.toLowerCase();
      if (host === 'invalid.local') return { ok: false, reason: 'Relative host unavailable inside opaque sandbox' };
    } catch (e) {
      return { ok: false, reason: 'Malformed URL blocked by ZeroTrustSandboxGuard' };
    }
    var allowed = false;
    for (var i = 0; i < ALLOW_HOSTS.length; i++) {
      var h = ALLOW_HOSTS[i];
      if (host === h || host.slice(-(h.length + 1)) === '.' + h) { allowed = true; break; }
    }
    if (!allowed) {
      return { ok: false, reason: 'Domain not in ZeroTrustSandboxGuard allowlist: ' + host };
    }
    var now = Date.now();
    netTimestamps = netTimestamps.filter(function(ts) { return now - ts < 60000; });
    if (netTimestamps.length >= 20) {
      return { ok: false, reason: 'Sandbox network rate limit exceeded (max 20 req/min)' };
    }
    netTimestamps.push(now);
    return { ok: true };
  }

  if (typeof window.fetch === 'function' && !window.__ENDLOCK_ZT_FETCH__) {
    window.__ENDLOCK_ZT_FETCH__ = true;
    var origFetch = window.fetch.bind(window);
    window.fetch = function(input, init) {
      var url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      var verdict = checkSandboxNetworkAllowance(url);
      if (!verdict.ok) {
        violations++;
        return Promise.reject(new TypeError('[ZeroTrustSandboxGuard] ' + verdict.reason));
      }
      return origFetch(input, init);
    };
  }

  if (typeof window.XMLHttpRequest === 'function' && !window.__ENDLOCK_ZT_XHR__) {
    window.__ENDLOCK_ZT_XHR__ = true;
    var OrigXHR = window.XMLHttpRequest;
    var origOpen = OrigXHR.prototype.open;
    OrigXHR.prototype.open = function(method, url) {
      var verdict = checkSandboxNetworkAllowance(url);
      if (!verdict.ok) {
        violations++;
        throw new TypeError('[ZeroTrustSandboxGuard] ' + verdict.reason);
      }
      return origOpen.apply(this, arguments);
    };
  }

  // Sandbox-Side LifecycleLeakWatchdog: tracks Workers, AudioContexts, ObjectURLs, Timers, Babylon Engines
  var _sbWorkers = [];
  var _sbAudio = [];
  var _sbUrls = [];
  var _sbIntervals = [];
  if (typeof window.Worker === 'function' && !window.__ENDLOCK_ZT_WORKER_WRAP__) {
    window.__ENDLOCK_ZT_WORKER_WRAP__ = true;
    var OrigWorker = window.Worker;
    window.Worker = function(scriptURL, options) {
      var w = new OrigWorker(scriptURL, options);
      _sbWorkers.push(w);
      return w;
    };
    window.Worker.prototype = OrigWorker.prototype;
  }
  var OrigAudioCtx = window.AudioContext || window.webkitAudioContext;
  if (typeof OrigAudioCtx === 'function' && !window.__ENDLOCK_ZT_AUDIO_WRAP__) {
    window.__ENDLOCK_ZT_AUDIO_WRAP__ = true;
    var WrappedAudio = function() {
      var ctx = new OrigAudioCtx();
      _sbAudio.push(ctx);
      return ctx;
    };
    WrappedAudio.prototype = OrigAudioCtx.prototype;
    try { window.AudioContext = WrappedAudio; } catch (e) {}
    try { if (window.webkitAudioContext) window.webkitAudioContext = WrappedAudio; } catch (e) {}
  }
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && !window.__ENDLOCK_ZT_URL_WRAP__) {
    window.__ENDLOCK_ZT_URL_WRAP__ = true;
    var origCreateObjUrl = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function(obj) {
      var u = origCreateObjUrl(obj);
      if (typeof u === 'string' && u.indexOf('blob:') === 0) _sbUrls.push(u);
      return u;
    };
  }
  if (typeof window.setInterval === 'function' && !window.__ENDLOCK_ZT_INTERVAL_WRAP__) {
    window.__ENDLOCK_ZT_INTERVAL_WRAP__ = true;
    var origSetInterval = window.setInterval.bind(window);
    window.setInterval = function() {
      var id = origSetInterval.apply(window, arguments);
      _sbIntervals.push(id);
      return id;
    };
  }

  var _sbRafs = [];
  if (typeof window.requestAnimationFrame === 'function' && !window.__ENDLOCK_ZT_RAF_WRAP__) {
    window.__ENDLOCK_ZT_RAF_WRAP__ = true;
    var origRaf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = function(cb) {
      var id = origRaf(cb);
      _sbRafs.push(id);
      if (_sbRafs.length > 256) _sbRafs.shift();
      return id;
    };
  }

  function disposeSandboxResources() {
    for (var ri = 0; ri < _sbRafs.length; ri++) {
      try { if (typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(_sbRafs[ri]); } catch (e) {}
    }
    _sbRafs.length = 0;
    for (var i = 0; i < _sbWorkers.length; i++) {
      try { _sbWorkers[i].terminate(); } catch (e) {}
    }
    _sbWorkers.length = 0;
    for (var j = 0; j < _sbAudio.length; j++) {
      try { if (_sbAudio[j].state !== 'closed') _sbAudio[j].close(); } catch (e) {}
    }
    _sbAudio.length = 0;
    for (var k = 0; k < _sbUrls.length; k++) {
      try { URL.revokeObjectURL(_sbUrls[k]); } catch (e) {}
    }
    _sbUrls.length = 0;
    for (var m = 0; m < _sbIntervals.length; m++) {
      try { window.clearInterval(_sbIntervals[m]); } catch (e) {}
    }
    _sbIntervals.length = 0;
    try {
      if (window.EnterpriseAppKernel && window.EnterpriseAppKernel.performance && typeof window.EnterpriseAppKernel.performance.onRouteChange === 'function') {
        window.EnterpriseAppKernel.performance.onRouteChange();
      }
    } catch (eAppPerf) {}
    try {
      if (window.BABYLON && window.BABYLON.Engine && Array.isArray(window.BABYLON.Engine.Instances)) {
        var insts = window.BABYLON.Engine.Instances.slice();
        for (var e = 0; e < insts.length; e++) {
          try { if (insts[e] && typeof insts[e].dispose === 'function') insts[e].dispose(); } catch (err) {}
        }
      }
    } catch (e2) {}
    try {
      var canvases = document ? document.querySelectorAll('canvas') : [];
      for (var ci = 0; ci < canvases.length; ci++) {
        try {
          var cv = canvases[ci];
          var glAttrs = { failIfMajorPerformanceCaveat: false, powerPreference: 'default' };
          var glCtx = (cv.getContext && (cv.getContext('webgl2', glAttrs) || cv.getContext('webgl', glAttrs))) || null;
          var loseExt = glCtx && glCtx.getExtension && glCtx.getExtension('WEBGL_lose_context');
          if (loseExt && typeof loseExt.loseContext === 'function') loseExt.loseContext();
        } catch (ce) {}
      }
    } catch (e3) {}
    if (window.SafeSandboxStorage && typeof window.SafeSandboxStorage.reset === 'function') {
      try { window.SafeSandboxStorage.reset(); } catch (e4) {}
    }
  }

  window.addEventListener('pagehide', disposeSandboxResources);
  window.addEventListener('message', function(ev) {
    var d = ev && ev.data;
    if (d && typeof d === 'object' && (d.__disposeSandboxResources || d.__resetSandboxMap)) {
      disposeSandboxResources();
    }
  });

  // Strict inbound window.postMessage envelope check (depth <= 8)
  window.__ENDLOCK_VALIDATE_ENVELOPE__ = function(data) {
    return sanitizeEnvelopeValue(data, 0) !== undefined;
  };

  // Layer 1 companion: Safe Sandbox Storage & Cache Shim (Map()-backed, strictly without allow-same-origin)
  if (!window.__ENDLOCK_SAFE_STORAGE_SHIM__) {
    window.__ENDLOCK_SAFE_STORAGE_SHIM__ = true;
    var _sbMapStores = [];
    window.SafeSandboxStorage = {
      reset: function() {
        for (var mi = 0; mi < _sbMapStores.length; mi++) {
          try {
            if (_sbMapStores[mi] && typeof _sbMapStores[mi].clear === 'function') {
              _sbMapStores[mi].clear();
            }
          } catch (e) {}
        }
      },
      countStores: function() { return _sbMapStores.length; }
    };
    var isOpaqueOrigin = false;
    try {
      isOpaqueOrigin = (window.origin === 'null') ||
        (typeof location !== 'undefined' && (location.protocol === 'about:' || location.origin === 'null'));
    } catch (e) { isOpaqueOrigin = true; }

    function createMemoryStorage() {
      var store = new Map();
      _sbMapStores.push(store);
      return {
        get length() { return store.size; },
        key: function(i) {
          var idx = Number(i);
          if (!Number.isInteger(idx) || idx < 0 || idx >= store.size) return null;
          var cur = 0;
          var found = null;
          store.forEach(function(_v, k) { if (cur++ === idx) found = k; });
          return found;
        },
        getItem: function(k) { var s = String(k); return store.has(s) ? store.get(s) : null; },
        setItem: function(k, v) { store.set(String(k), String(v)); },
        removeItem: function(k) { store.delete(String(k)); },
        clear: function() { store.clear(); }
      };
    }

    ['localStorage', 'sessionStorage'].forEach(function(prop) {
      var ok = false;
      try {
        var st = window[prop];
        if (st && typeof st.setItem === 'function' && typeof st.getItem === 'function') {
          st.setItem('__zt_probe__', '1');
          st.removeItem('__zt_probe__');
          ok = true;
        }
      } catch (e) { ok = false; }
      if (!ok) {
        var mem = createMemoryStorage();
        try {
          Object.defineProperty(window, prop, { value: mem, configurable: true, enumerable: true, writable: true });
        } catch (e2) {}
      }
    });

    function createMemoryCacheStorage() {
      var buckets = new Map();
      _sbMapStores.push(buckets);
      function normKey(req) {
        if (typeof req === 'string') return req;
        if (req && typeof req.url === 'string') return req.url;
        return String(req || '');
      }
      function cloneRes(res) {
        if (!res) return undefined;
        try { return typeof res.clone === 'function' ? res.clone() : res; } catch (e) { return res; }
      }
      function makeCache(bucket) {
        return {
          match: function(req) {
            return Promise.resolve(cloneRes(bucket.get(normKey(req))));
          },
          matchAll: function(req) {
            if (req !== undefined) {
              var hit = cloneRes(bucket.get(normKey(req)));
              return Promise.resolve(hit ? [hit] : []);
            }
            var out = [];
            bucket.forEach(function(v) { out.push(cloneRes(v)); });
            return Promise.resolve(out);
          },
          put: function(req, res) {
            bucket.set(normKey(req), cloneRes(res));
            return Promise.resolve();
          },
          add: function(req) {
            return fetch(req).then(function(res) {
              if (!res || !res.ok) throw new TypeError('Request failed');
              bucket.set(normKey(req), cloneRes(res));
            });
          },
          addAll: function(reqs) {
            var list = Array.isArray(reqs) ? reqs : [];
            return Promise.all(list.map(function(r) {
              return fetch(r).then(function(res) {
                if (res && res.ok) bucket.set(normKey(r), cloneRes(res));
              }).catch(function() {});
            })).then(function() {});
          },
          delete: function(req) { return Promise.resolve(bucket.delete(normKey(req))); },
          keys: function() {
            var out = [];
            bucket.forEach(function(_v, k) {
              try { out.push(typeof Request === 'function' ? new Request(k) : { url: k }); } catch (e) { out.push({ url: k }); }
            });
            return Promise.resolve(out);
          }
        };
      }
      var cs = {
        __isMemoryFallback: true,
        open: function(name) {
          var key = String(name || 'default');
          if (!buckets.has(key)) buckets.set(key, new Map());
          return Promise.resolve(makeCache(buckets.get(key)));
        },
        has: function(name) { return Promise.resolve(buckets.has(String(name || 'default'))); },
        delete: function(name) { return Promise.resolve(buckets.delete(String(name || 'default'))); },
        keys: function() { return Promise.resolve(Array.from(buckets.keys())); },
        match: function(req) {
          var k = normKey(req);
          var hit;
          buckets.forEach(function(b) { if (!hit && b.has(k)) hit = cloneRes(b.get(k)); });
          return Promise.resolve(hit);
        }
      };
      return cs;
    }

    var cachesOk = false;
    if (!isOpaqueOrigin) {
      try {
        var c = window.caches;
        if (c && typeof c.open === 'function') cachesOk = true;
      } catch (e) { cachesOk = false; }
    }
    if (!cachesOk) {
      var memCaches = createMemoryCacheStorage();
      try {
        Object.defineProperty(window, 'caches', { value: memCaches, configurable: true, enumerable: true, writable: true });
      } catch (e) {}
    }

    function createMemoryIndexedDB() {
      var dbs = new Map();
      function makeReq(executor) {
        var req = { result: undefined, error: null, readyState: 'pending', onsuccess: null, onerror: null, onupgradeneeded: null };
        setTimeout(function() {
          try {
            req.result = executor(req);
            req.readyState = 'done';
            if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
          } catch (err) {
            req.error = err;
            req.readyState = 'done';
            if (typeof req.onerror === 'function') req.onerror({ target: req });
          }
        }, 0);
        return req;
      }
      function makeDb(record) {
        return {
          name: record.name,
          version: record.version,
          objectStoreNames: {
            contains: function(n) { return record.stores.has(String(n)); }
          },
          createObjectStore: function(n, opts) {
            var key = String(n);
            if (!record.stores.has(key)) record.stores.set(key, { keyPath: opts && opts.keyPath ? String(opts.keyPath) : null, data: new Map() });
            return { name: key };
          },
          transaction: function(names) {
            var tx = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              objectStore: function(n) {
                var key = String(n);
                if (!record.stores.has(key)) record.stores.set(key, { keyPath: null, data: new Map() });
                var st = record.stores.get(key);
                return {
                  get: function(k) { return makeReq(function() { return st.data.get(String(k)); }); },
                  getAll: function() { return makeReq(function() { return Array.from(st.data.values()); }); },
                  put: function(val, k) {
                    return makeReq(function() {
                      var id = k !== undefined ? k : (st.keyPath && val && typeof val === 'object' ? val[st.keyPath] : ('k_' + st.data.size));
                      st.data.set(String(id), val);
                      return id;
                    });
                  },
                  add: function(val, k) {
                    return makeReq(function() {
                      var id = k !== undefined ? k : (st.keyPath && val && typeof val === 'object' ? val[st.keyPath] : ('k_' + st.data.size));
                      st.data.set(String(id), val);
                      return id;
                    });
                  },
                  delete: function(k) { return makeReq(function() { st.data.delete(String(k)); return undefined; }); },
                  clear: function() { return makeReq(function() { st.data.clear(); return undefined; }); }
                };
              }
            };
            void names;
            setTimeout(function() { if (typeof tx.oncomplete === 'function') tx.oncomplete({ target: tx }); }, 2);
            return tx;
          },
          close: function() {}
        };
      }
      return {
        __isMemoryFallback: true,
        open: function(name, version) {
          var key = String(name || 'default');
          var ver = Number(version) || 1;
          var existed = dbs.has(key);
          var rec = existed ? dbs.get(key) : { name: key, version: ver, stores: new Map() };
          var needsUpgrade = !existed || rec.version < ver;
          rec.version = Math.max(rec.version, ver);
          dbs.set(key, rec);
          var db = makeDb(rec);
          return makeReq(function(req) {
            req.result = db;
            if (needsUpgrade && typeof req.onupgradeneeded === 'function') {
              req.onupgradeneeded({ target: req });
            }
            return db;
          });
        },
        deleteDatabase: function(name) {
          return makeReq(function() { dbs.delete(String(name || 'default')); return undefined; });
        }
      };
    }

    var idbOk = false;
    if (!isOpaqueOrigin) {
      try {
        var idb = window.indexedDB;
        if (idb && typeof idb.open === 'function') idbOk = true;
      } catch (e) { idbOk = false; }
    }
    if (!idbOk) {
      try {
        Object.defineProperty(window, 'indexedDB', { value: createMemoryIndexedDB(), configurable: true, enumerable: true, writable: true });
      } catch (e) {}
    }

    // Unified SafeSandboxStorage facade over real or Map()-backed shims
    if (typeof window.SafeSandboxStorage === 'undefined') {
      var __ssMemoryFallback = new Map();
      window.SafeSandboxStorage = {
        version: '2.0.0',
        isOpaqueOrigin: isOpaqueOrigin,
        getShimmedApis: function() {
          var out = [];
          try { if (!window.localStorage || window.localStorage.__isMemoryFallback || isOpaqueOrigin) out.push('localStorage'); } catch (e) { out.push('localStorage'); }
          try { if (!window.sessionStorage || window.sessionStorage.__isMemoryFallback || isOpaqueOrigin) out.push('sessionStorage'); } catch (e) { out.push('sessionStorage'); }
          try { if (!window.indexedDB || window.indexedDB.__isMemoryFallback || isOpaqueOrigin) out.push('indexedDB'); } catch (e) { out.push('indexedDB'); }
          try { if (!window.caches || window.caches.__isMemoryFallback || isOpaqueOrigin) out.push('caches'); } catch (e) { out.push('caches'); }
          return out;
        },
        get: function(key, area) {
          var k = String(key);
          var store = area === 'session' ? window.sessionStorage : window.localStorage;
          try {
            if (store && typeof store.getItem === 'function') return store.getItem(k);
          } catch (e) {}
          return __ssMemoryFallback.has(k) ? __ssMemoryFallback.get(k) : null;
        },
        set: function(key, value, area) {
          var k = String(key);
          var v = String(value);
          var store = area === 'session' ? window.sessionStorage : window.localStorage;
          try {
            if (store && typeof store.setItem === 'function') { store.setItem(k, v); return true; }
          } catch (e) {}
          __ssMemoryFallback.set(k, v);
          return true;
        },
        remove: function(key, area) {
          var k = String(key);
          var store = area === 'session' ? window.sessionStorage : window.localStorage;
          try {
            if (store && typeof store.removeItem === 'function') { store.removeItem(k); return true; }
          } catch (e) {}
          __ssMemoryFallback.delete(k);
          return true;
        },
        has: function(key, area) {
          return this.get(key, area) !== null;
        }
      };
    }
  }

  // Safe world-position conversion guard across Babylon.js 3D, Three.js 3D, and GUI controls
  if (typeof window.__endlockSafeWorldPos !== 'function') {
    window.__endlockSafeWorldPos = function(target, position, point, skipUpdate) {
      var fallback = (point && typeof point === 'object') ? point : { x: 0, y: 0 };
      if (typeof fallback.x !== 'number' || !Number.isFinite(fallback.x)) fallback.x = 0;
      if (typeof fallback.y !== 'number' || !Number.isFinite(fallback.y)) fallback.y = 0;
      try {
        var pos = (position && typeof position === 'object') ? position : { x: 0, y: 0, z: 0 };
        var px = typeof pos.x === 'number' && Number.isFinite(pos.x) ? pos.x : 0;
        var py = typeof pos.y === 'number' && Number.isFinite(pos.y) ? pos.y : 0;
        var pz = typeof pos.z === 'number' && Number.isFinite(pos.z) ? pos.z : 0;
        if (!target || target.destroyed || target._destroyed || target.isDisposed === true) {
          return { x: 0, y: 0 };
        }
        // 3D Babylon.js mesh / TransformNode conversion
        if (typeof target.getAbsolutePosition === 'function' && px === 0 && py === 0 && pz === 0) {
          var absPos = target.getAbsolutePosition();
          if (absPos && Number.isFinite(absPos.x) && Number.isFinite(absPos.y)) return absPos;
        }
        if (typeof target.getWorldMatrix === 'function' && window.BABYLON && window.BABYLON.Vector3 && typeof window.BABYLON.Vector3.TransformCoordinates === 'function') {
          var bVec = new window.BABYLON.Vector3(px, py, pz);
          var bMat = target.getWorldMatrix();
          if (bMat) {
            var bOut = window.BABYLON.Vector3.TransformCoordinates(bVec, bMat);
            if (bOut && Number.isFinite(bOut.x) && Number.isFinite(bOut.y)) return bOut;
          }
        }
        // 3D Three.js Object3D conversion
        if (typeof target.localToWorld === 'function' && window.THREE && window.THREE.Vector3) {
          var tVec = new window.THREE.Vector3(px, py, pz);
          var tOut = target.localToWorld(tVec);
          if (tOut && Number.isFinite(tOut.x) && Number.isFinite(tOut.y)) return tOut;
        }
        // World position fallback if object exposes .position while mounted
        if ((target.parent || target.scene) && target.position && typeof target.position.x === 'number' && typeof target.position.y === 'number') {
          fallback.x = target.position.x + px;
          fallback.y = target.position.y + py;
          if (typeof target.position.z === 'number') fallback.z = target.position.z + pz;
          return fallback;
        }
      } catch (e) {}
      return { x: 0, y: 0 };
    };
  }
  if (typeof window.__endlockSafeToLocal !== 'function') {
    window.__endlockSafeToLocal = function(target, position, from, point, skipUpdate) {
      var fallback = (point && typeof point === 'object') ? point : { x: 0, y: 0 };
      try {
        if (!target || target.destroyed || target._destroyed || target.isDisposed === true) {
          return { x: 0, y: 0 };
        }
        var pos = (position && typeof position === 'object') ? position : { x: 0, y: 0, z: 0 };
        var px = typeof pos.x === 'number' && Number.isFinite(pos.x) ? pos.x : 0;
        var py = typeof pos.y === 'number' && Number.isFinite(pos.y) ? pos.y : 0;
        var pz = typeof pos.z === 'number' && Number.isFinite(pos.z) ? pos.z : 0;
        if (typeof target.worldToLocal === 'function' && window.THREE && window.THREE.Vector3) {
          var tv = target.worldToLocal(new window.THREE.Vector3(px, py, pz));
          if (tv && Number.isFinite(tv.x) && Number.isFinite(tv.y)) return tv;
        }
        if (typeof target.getAbsolutePosition === 'function') {
          var abs = target.getAbsolutePosition();
          if (abs && Number.isFinite(abs.x)) {
            return { x: px - abs.x, y: py - (abs.y || 0), z: pz - (abs.z || 0) };
          }
        }
        if (target.parent && typeof target.toLocal === 'function') {
          var lOut = target.toLocal({ x: px, y: py }, from, point, skipUpdate);
          if (lOut && typeof lOut === 'object' && typeof lOut.x === 'number' && typeof lOut.y === 'number') return lOut;
        }
        if ((target.parent || target.scene) && target.position && typeof target.position.x === 'number') {
          return { x: px - target.position.x, y: py - (target.position.y || 0) };
        }
      } catch (e) {}
      return { x: 0, y: 0 };
    };
  }
  if (typeof window.safeWorldPos !== 'function') {
    window.safeWorldPos = function(obj, pt, point, skipUpdate) { return window.__endlockSafeWorldPos(obj, pt, point, skipUpdate); };
  }
  if (typeof window.safeToLocal !== 'function') {
    window.safeToLocal = function(obj, pt, from, point, skipUpdate) { return window.__endlockSafeToLocal(obj, pt, from, point, skipUpdate); };
  }
  if (typeof window.runSafeStep !== 'function') {
    window.runSafeStep = function(stepName, fn, fallback) {
      try {
        return typeof fn === 'function' ? fn() : fallback;
      } catch (err) {
        if (window.console && console.warn) console.warn('[ZeroCrashRuntimeShield]', stepName || 'step', err && err.message ? err.message : err);
        return fallback;
      }
    };
  }
  if (!window.BootSyncBarrier) {
    var _queuedBarrier = [];
    window.BootSyncBarrier = {
      isReady: function() { return Boolean(window.__GAME_READY__ === true || window.GAME_READY === true); },
      queueInput: function(kind, payload) {
        if (this.isReady()) return false;
        if (_queuedBarrier.length < 128) _queuedBarrier.push({ kind: kind, payload: payload || {}, ts: Date.now() });
        return true;
      },
      flushInputs: function(handler) {
        if (!this.isReady() || !_queuedBarrier.length) return [];
        var list = _queuedBarrier.splice(0, _queuedBarrier.length);
        if (typeof handler === 'function') {
          for (var i = 0; i < list.length; i++) {
            try { handler(list[i]); } catch (e) {}
          }
        }
        return list;
      },
      getQueueLength: function() { return _queuedBarrier.length; }
    };
  }
  if (!window.LifecycleSyncManager) {
    window.LifecycleSyncManager = {
      pruneDeadEntities: function(list) {
        if (!Array.isArray(list)) return [];
        var alive = [];
        for (var i = 0; i < list.length; i++) {
          var e = list[i];
          if (!e || e.destroyed || e._destroyed || e.isDisposed === true || (typeof e.isDisposed === 'function' && e.isDisposed())) continue;
          var node = e.root || e.mesh || null;
          if (node) {
            if (node.destroyed || node._destroyed || node.isDisposed === true || (typeof node.isDisposed === 'function' && node.isDisposed())) continue;
            if (!node.parent && !node.scene) continue;
          } else if (!e.parent && !e.scene) {
            continue;
          }
          alive.push(e);
        }
        if (alive.length !== list.length) {
          list.length = 0;
          for (var j = 0; j < alive.length; j++) list.push(alive[j]);
        }
        return list;
      },
      BootSyncBarrier: window.BootSyncBarrier
    };
  }

  // Unified score helper: updates internal state + visible HUD (#hud-score / [data-hud="score"] / [data-score])
  if (typeof window.addScore !== 'function') {
    window.__endlockScore = Number(window.score) || 0;
    function syncScoreDom(nextScore) {
      var txt = String(nextScore);
      try {
        var primary = document.getElementById('hud-score');
        if (primary) {
          primary.textContent = txt;
          primary.setAttribute('data-score-ts', String(Date.now()));
        }
        var nodes = document.querySelectorAll ? document.querySelectorAll('[data-hud="score"], [data-score]') : [];
        for (var i = 0; i < nodes.length; i++) {
          if (nodes[i] && nodes[i] !== primary) nodes[i].textContent = txt;
        }
      } catch (e) {}
    }
    window.getScore = function() {
      return Number(window.__endlockScore) || 0;
    };
    window.setScore = function(value, opts) {
      var n = Number(value);
      var next = Number.isFinite(n) ? Math.max(0, Math.round(n * 100) / 100) : 0;
      var prev = Number(window.__endlockScore) || 0;
      window.__endlockScore = next;
      try { window.score = next; } catch (e) {}
      syncScoreDom(next);
      if (!(opts && opts.silent)) {
        try {
          if (typeof window.__endlockOnScoreSync === 'function') window.__endlockOnScoreSync(next, next - prev);
        } catch (e) {}
        try {
          if (window.GameHelper && typeof window.GameHelper._syncInternalScore === 'function') {
            window.GameHelper._syncInternalScore(next);
          }
        } catch (e) {}
        try {
          if (typeof CustomEvent === 'function') {
            window.dispatchEvent(new CustomEvent('endlock:score', { detail: { score: next, delta: next - prev } }));
          }
        } catch (e) {}
      }
      return next;
    };
    window.addScore = function(points) {
      var delta = Number(points);
      if (!Number.isFinite(delta)) return Number(window.__endlockScore) || 0;
      return window.setScore((Number(window.__endlockScore) || 0) + delta);
    };
  }

  // Compact pure-JS SHA-256 fallback (used only when crypto.subtle is unavailable in opaque contexts)
  var K256 = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  function sha256Fallback(str) {
    var bytes = typeof TextEncoder !== 'undefined' ? Array.prototype.slice.call(new TextEncoder().encode(str)) : [];
    if (!bytes.length && str.length) {
      for (var c = 0; c < str.length; c++) bytes.push(str.charCodeAt(c) & 0xff);
    }
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 0x100000000);
    var lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255,(hi >>> 16) & 255,(hi >>> 8) & 255,hi & 255,(lo >>> 24) & 255,(lo >>> 16) & 255,(lo >>> 8) & 255,lo & 255);
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var w = new Array(64);
    for (var i = 0; i < bytes.length; i += 64) {
      for (var t = 0; t < 16; t++) {
        w[t] = (bytes[i + t*4] << 24) | (bytes[i + t*4 + 1] << 16) | (bytes[i + t*4 + 2] << 8) | bytes[i + t*4 + 3];
      }
      for (var t2 = 16; t2 < 64; t2++) {
        var s0 = ((w[t2-15] >>> 7) | (w[t2-15] << 25)) ^ ((w[t2-15] >>> 18) | (w[t2-15] << 14)) ^ (w[t2-15] >>> 3);
        var s1 = ((w[t2-2] >>> 17) | (w[t2-2] << 15)) ^ ((w[t2-2] >>> 19) | (w[t2-2] << 13)) ^ (w[t2-2] >>> 10);
        w[t2] = (w[t2-16] + s0 + w[t2-7] + s1) | 0;
      }
      var a = H[0], b = H[1], cc = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (var j = 0; j < 64; j++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ ((~e) & g);
        var temp1 = (h + S1 + ch + K256[j] + w[j]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & b) ^ (a & cc) ^ (b & cc);
        var temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = cc; cc = b; b = a; a = (temp1 + temp2) | 0;
      }
      H[0] = (H[0]+a)|0; H[1] = (H[1]+b)|0; H[2] = (H[2]+cc)|0; H[3] = (H[3]+d)|0;
      H[4] = (H[4]+e)|0; H[5] = (H[5]+f)|0; H[6] = (H[6]+g)|0; H[7] = (H[7]+h)|0;
    }
    return H.map(function(v) { return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
  }

  async function sha256Hex(input) {
    var text = typeof input === 'string' ? input : JSON.stringify(input == null ? null : input);
    try {
      if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function' && typeof TextEncoder !== 'undefined') {
        var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        var arr = Array.prototype.slice.call(new Uint8Array(buf));
        return arr.map(function(b) { return ('00' + b.toString(16)).slice(-2); }).join('');
      }
    } catch (e) {}
    return sha256Fallback(text);
  }

  // Layer 3: Private closure SHA-256 integrity vault (unexposed to window)
  var sessionPepper = (function() {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        var r = new Uint8Array(16);
        crypto.getRandomValues(r);
        return Array.prototype.slice.call(r).map(function(b) { return ('00' + b.toString(16)).slice(-2); }).join('');
      }
    } catch (e) {}
    return String(Date.now()) + '-' + String(Math.random()).slice(2);
  })();

  var vault = Object.create(null);
  var violations = 0;
  var abuseReports = [];

  function canonical(val) {
    try { return JSON.stringify(val === undefined ? null : val); } catch (e) { return String(val); }
  }
  function cloneVal(val) {
    try { return JSON.parse(canonical(val)); } catch (e) { return val; }
  }

  async function seal(key, value) {
    var k = String(key || '').trim();
    if (!k) return { ok: false, error: 'Key required' };
    var snap = cloneVal(value);
    var payload = sessionPepper + '|' + k + '|' + canonical(snap);
    var sig = await sha256Hex(payload);
    vault[k] = { raw: canonical(snap), sig: sig, updatedAt: Date.now() };
    return { ok: true, key: k, signature: sig, algorithm: 'SHA-256' };
  }

  async function verify(key, candidateValue) {
    var k = String(key || '').trim();
    var entry = vault[k];
    if (!entry) return { valid: false, key: k, tampered: false, signature: '' };
    var raw = arguments.length >= 2 ? canonical(candidateValue) : entry.raw;
    var expected = await sha256Hex(sessionPepper + '|' + k + '|' + raw);
    var valid = expected === entry.sig;
    if (!valid) violations++;
    return { valid: valid, key: k, tampered: !valid, signature: entry.sig };
  }

  async function getSealed(key) {
    var k = String(key || '').trim();
    var check = await verify(k);
    if (!check.valid || !vault[k]) return null;
    try { return JSON.parse(vault[k].raw); } catch (e) { return null; }
  }

  var CARD_ATTR_RE = /(?:cc-number|cc-csc|cc-exp|card[\s_-]?number|cardnumber|cvv|cvc|security[\s_-]?code|credit[\s_-]?card)/i;
  function scanDom(root) {
    var removed = 0;
    try {
      var scope = root && root.querySelectorAll ? root : document;
      if (!scope || !scope.querySelectorAll) return { safe: true, removed: 0 };
      var inputs = scope.querySelectorAll('input');
      for (var i = 0; i < inputs.length; i++) {
        var inp = inputs[i];
        var sig = [
          inp.getAttribute('name') || '',
          inp.getAttribute('id') || '',
          inp.getAttribute('autocomplete') || '',
          inp.getAttribute('placeholder') || '',
          inp.getAttribute('aria-label') || ''
        ].join(' ');
        if (CARD_ATTR_RE.test(sig)) {
          violations++;
          removed++;
          if (inp.parentNode) inp.parentNode.removeChild(inp);
        }
      }
    } catch (e) {}
    return { safe: removed === 0, removed: removed };
  }

  function reportAbuse(reason, details) {
    var cleanReason = String(reason || 'Unsafe or abusive content').slice(0, 120);
    var cleanDetails = String(details || '').slice(0, 400);
    var entry = {
      id: 'RPT-' + Date.now().toString(36).toUpperCase(),
      reason: cleanReason,
      details: cleanDetails,
      title: String(cfg.appTitle || (document && document.title) || 'Shared App').slice(0, 80),
      timestamp: new Date().toISOString()
    };
    abuseReports.push(entry);
    try {
      var prev = JSON.parse(window.localStorage.getItem('endlock_abuse_reports') || '[]');
      if (Array.isArray(prev)) {
        prev.unshift(entry);
        window.localStorage.setItem('endlock_abuse_reports', JSON.stringify(prev.slice(0, 50)));
      }
    } catch (e) {}
    try {
      if (hostPost) hostPost({ __zeroTrustReportAbuse: true, report: entry }, '*');
    } catch (e) {}
    return { ok: true, report: entry };
  }

  // Layer 4: Zero-Trust Protected + Report Abuse badge (100% safe DOM)
  function mountBadge(container) {
    try {
      if (!document || !document.body) return null;
      var existing = document.getElementById('__endlock_zt_badge__');
      if (existing) return existing;
      var wrap = document.createElement('div');
      wrap.id = '__endlock_zt_badge__';
      wrap.style.cssText = 'position:fixed;bottom:10px;left:10px;z-index:2147483000;display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:9999px;background:rgba(2,6,23,0.86);border:1px solid rgba(16,185,129,0.38);color:#d1fae5;font:600 11px/1.2 system-ui,-apple-system,sans-serif;backdrop-filter:blur(8px);box-shadow:0 6px 20px rgba(0,0,0,0.35);';
      var label = document.createElement('span');
      label.textContent = '🛡️ Zero-Trust Protected';
      var sep = document.createElement('span');
      sep.textContent = '·';
      sep.style.opacity = '0.45';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Report Abuse';
      btn.style.cssText = 'background:transparent;border:none;color:#fda4af;font:inherit;cursor:pointer;padding:0;text-decoration:underline;';
      btn.addEventListener('click', function() {
        var pop = document.getElementById('__endlock_zt_report_pop__');
        if (pop) { pop.remove(); return; }
        pop = document.createElement('div');
        pop.id = '__endlock_zt_report_pop__';
        pop.style.cssText = 'position:fixed;bottom:42px;left:10px;z-index:2147483001;width:240px;padding:12px;border-radius:12px;background:#0f172a;border:1px solid rgba(148,163,184,0.3);color:#f8fafc;font:500 12px/1.4 system-ui,-apple-system,sans-serif;box-shadow:0 16px 40px rgba(0,0,0,0.5);display:flex;flex-direction:column;gap:8px;';
        var hdr = document.createElement('div');
        hdr.textContent = 'Report Abuse';
        hdr.style.fontWeight = '700';
        var sel = document.createElement('select');
        sel.style.cssText = 'background:#020617;color:#f8fafc;border:1px solid rgba(148,163,184,0.3);border-radius:8px;padding:6px;font:inherit;';
        ['Phishing / Scam', 'Malicious behavior', 'Inappropriate content', 'Other'].forEach(function(opt) {
          var o = document.createElement('option');
          o.value = opt; o.textContent = opt; sel.appendChild(o);
        });
        var row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:6px;justify-content:flex-end;';
        var cancel = document.createElement('button');
        cancel.type = 'button'; cancel.textContent = 'Cancel';
        cancel.style.cssText = 'background:#1e293b;color:#cbd5e1;border:none;border-radius:7px;padding:5px 9px;cursor:pointer;font:600 11px system-ui;';
        cancel.addEventListener('click', function() { pop.remove(); });
        var send = document.createElement('button');
        send.type = 'button'; send.textContent = 'Submit';
        send.style.cssText = 'background:#e11d48;color:#fff;border:none;border-radius:7px;padding:5px 9px;cursor:pointer;font:600 11px system-ui;';
        send.addEventListener('click', function() {
          reportAbuse(sel.value);
          pop.textContent = 'Thank you. Your report has been logged.';
          pop.style.color = '#6ee7b7';
          setTimeout(function() { if (pop.parentNode) pop.remove(); }, 2200);
        });
        row.appendChild(cancel); row.appendChild(send);
        pop.appendChild(hdr); pop.appendChild(sel); pop.appendChild(row);
        document.body.appendChild(pop);
      });
      wrap.appendChild(label); wrap.appendChild(sep); wrap.appendChild(btn);
      (container && container.appendChild ? container : document.body).appendChild(wrap);
      return wrap;
    } catch (e) { return null; }
  }

  var api = Object.freeze({
    version: '2.0.0',
    guardVersion: 'v2',
    hash: sha256Hex,
    hashSync: sha256Fallback,
    seal: seal,
    verify: verify,
    get: getSealed,
    signWallet: function(balance, currency) { return seal('wallet', { balance: Number(balance) || 0, currency: String(currency || 'USD') }); },
    verifyWallet: function(balance, currency) { return verify('wallet', { balance: Number(balance) || 0, currency: String(currency || 'USD') }); },
    signScore: function(score, meta) { return seal('score', { score: Number(score) || 0, meta: meta || null }); },
    verifyScore: function(score, meta) { return verify('score', { score: Number(score) || 0, meta: meta || null }); },
    signRole: function(role, userId) { return seal('admin_role', { role: String(role || 'Member'), userId: String(userId || 'anon') }); },
    verifyRole: function(role, userId) { return verify('admin_role', { role: String(role || 'Member'), userId: String(userId || 'anon') }); },
    disposeResources: disposeSandboxResources,
    scanDom: scanDom,
    reportAbuse: reportAbuse,
    mountBadge: mountBadge,
    getStatus: function() {
      return {
        active: true,
        guardVersion: 'v2',
        sandboxLocked: true,
        cspEnforced: true,
        algorithm: 'SHA-256',
        sealedKeys: Object.keys(vault).length,
        violations: violations,
        reports: abuseReports.length
      };
    }
  });

  try {
    Object.defineProperty(window, 'ZeroTrustShield', { value: api, writable: false, configurable: false });
    Object.defineProperty(window, 'ZeroTrustSandboxGuard', { value: api, writable: false, configurable: false });
  } catch (e) {
    window.ZeroTrustShield = api;
    window.ZeroTrustSandboxGuard = api;
  }

  if (cfg.showBadge) {
    var ready = function() { scanDom(document); mountBadge(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
    else ready();
  }
})
`;

export function buildZeroTrustShieldScript(opts?: {
  showBadge?: boolean;
  appTitle?: string;
  sandboxNonce?: string;
}): string {
  const cfg = JSON.stringify({
    showBadge: Boolean(opts?.showBadge),
    appTitle: String(opts?.appTitle || '').slice(0, 80),
    sandboxNonce: String(opts?.sandboxNonce || ''),
  }).replace(/</g, '\\u003c');
  return `<script>/* __ENDLOCK_ZERO_TRUST_SHIELD__ */${ZERO_TRUST_SHIELD_RUNTIME_BODY}(${cfg});<` + `/script>\n`;
}

const EXTERNAL_WIDGET_AND_CLOUD_SCRIPT = String.raw`
(function() {
  /* __ENDLOCK_EXTERNAL_WIDGET_HELPER__ */
  if (!window.ExternalWidgetHelper) {
    function resolveHost(target) {
      if (!target) return null;
      return typeof target === 'string' ? document.querySelector(target) : target;
    }
    function clearNode(el) {
      while (el && el.firstChild) el.removeChild(el.firstChild);
    }
    function safeHttps(raw) {
      try {
        var u = new URL(String(raw || '').trim());
        return u.protocol === 'https:' ? u : null;
      } catch (e) { return null; }
    }
    function renderNotice(host, text) {
      clearNode(host);
      var box = document.createElement('div');
      box.style.cssText = 'padding:14px;border-radius:12px;border:1px solid rgba(148,163,184,0.25);background:rgba(15,23,42,0.75);color:#cbd5e1;font:500 12px/1.4 system-ui,sans-serif;';
      box.textContent = String(text || 'Widget unavailable');
      host.appendChild(box);
      return box;
    }
    function mountIframe(host, src, title, height) {
      clearNode(host);
      var h = Math.max(140, Math.min(900, Number(height) || 320));
      var frame = document.createElement('iframe');
      frame.src = src;
      frame.title = String(title || 'Embedded Widget').slice(0, 80);
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer';
      frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-presentation');
      frame.setAttribute('allow', 'fullscreen; encrypted-media');
      frame.style.cssText = 'width:100%;height:' + h + 'px;border:1px solid rgba(148,163,184,0.22);border-radius:12px;background:#0f172a;display:block;';
      host.appendChild(frame);
      return frame;
    }
    function embedMap(target, opts) {
      var host = resolveHost(target);
      if (!host) return null;
      opts = opts || {};
      var lat = Number(opts.lat); if (!isFinite(lat)) lat = 40.7128;
      var lng = Number(opts.lng); if (!isFinite(lng)) lng = -74.006;
      lat = Math.max(-85, Math.min(85, lat));
      lng = Math.max(-180, Math.min(180, lng));
      var delta = Math.max(0.002, Math.min(20, 0.08 / Math.pow(2, (Number(opts.zoom) || 12) - 10)));
      var bbox = [lng - delta, lat - delta, lng + delta, lat + delta].map(function(n) { return n.toFixed(5); }).join('%2C');
      var src = 'https://www.openstreetmap.org/export/embed.html?bbox=' + bbox + '&layer=mapnik&marker=' + lat.toFixed(5) + '%2C' + lng.toFixed(5);
      return mountIframe(host, src, opts.label || 'Interactive Map', opts.height || 320);
    }
    function embedVideo(target, opts) {
      var host = resolveHost(target);
      if (!host) return null;
      opts = opts || {};
      var u = safeHttps(opts.url);
      if (!u) return renderNotice(host, 'Provide a valid HTTPS YouTube or Vimeo link.');
      var h = u.hostname.replace(/^www\./, '').toLowerCase();
      var embedUrl = '';
      if (h === 'youtube.com' || h === 'm.youtube.com' || h === 'youtube-nocookie.com') {
        var vid = u.searchParams.get('v') || (u.pathname.match(/\/(?:embed|shorts)\/([a-zA-Z0-9_-]{6,15})/) || [])[1];
        if (vid && /^[a-zA-Z0-9_-]{6,15}$/.test(vid)) embedUrl = 'https://www.youtube-nocookie.com/embed/' + vid;
      } else if (h === 'youtu.be') {
        var shortId = u.pathname.replace(/^\//, '').split('/')[0];
        if (shortId && /^[a-zA-Z0-9_-]{6,15}$/.test(shortId)) embedUrl = 'https://www.youtube-nocookie.com/embed/' + shortId;
      } else if (h === 'vimeo.com' || h === 'player.vimeo.com') {
        var vmId = (u.pathname.match(/\/(?:video\/)?(\d{4,14})/) || [])[1];
        if (vmId) embedUrl = 'https://player.vimeo.com/video/' + vmId;
      }
      if (!embedUrl) return renderNotice(host, 'Only YouTube and Vimeo HTTPS embeds are allowed.');
      return mountIframe(host, embedUrl, opts.title || 'Video Player', opts.height || 340);
    }
    function embedAudio(target, opts) {
      var host = resolveHost(target);
      if (!host) return null;
      opts = opts || {};
      var u = safeHttps(opts.url);
      if (!u) return renderNotice(host, 'Provide a valid HTTPS Spotify or SoundCloud link.');
      var h = u.hostname.replace(/^www\./, '').toLowerCase();
      if (h === 'open.spotify.com') {
        var m = u.pathname.match(/^\/(?:embed\/)?(track|album|playlist|episode)\/([a-zA-Z0-9]{10,30})/);
        if (m) return mountIframe(host, 'https://open.spotify.com/embed/' + m[1] + '/' + m[2], opts.title || 'Spotify Player', opts.height || 160);
      } else if (h === 'soundcloud.com' || h === 'w.soundcloud.com') {
        return mountIframe(host, 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(u.toString()), opts.title || 'SoundCloud Player', opts.height || 170);
      }
      return renderNotice(host, 'Only Spotify and SoundCloud HTTPS embeds are allowed.');
    }
    function embedChart(target, opts) {
      var host = resolveHost(target);
      if (!host) return null;
      opts = opts || {};
      clearNode(host);
      var labels = Array.isArray(opts.labels) ? opts.labels : [];
      var datasets = Array.isArray(opts.datasets) ? opts.datasets : [{ label: opts.title || 'Series', data: Array.isArray(opts.data) ? opts.data : [] }];
      if (window.EnterpriseAppKernel && typeof window.EnterpriseAppKernel.chart === 'function' && window.Chart) {
        var canvas = document.createElement('canvas');
        canvas.style.maxHeight = String(Math.max(160, Number(opts.height) || 260)) + 'px';
        host.appendChild(canvas);
        return window.EnterpriseAppKernel.chart(canvas, { type: opts.type || 'bar', data: { labels: labels, datasets: datasets }, options: { responsive: true } });
      }
      // Safe offline DOM bar chart fallback
      var box = document.createElement('div');
      box.style.cssText = 'padding:14px;border-radius:12px;border:1px solid rgba(148,163,184,0.22);background:rgba(15,23,42,0.75);color:#f8fafc;font:500 12px/1.3 system-ui,sans-serif;';
      if (opts.title) {
        var ttl = document.createElement('div');
        ttl.textContent = String(opts.title);
        ttl.style.cssText = 'font-weight:700;margin-bottom:10px;';
        box.appendChild(ttl);
      }
      var vals = (datasets[0] && Array.isArray(datasets[0].data)) ? datasets[0].data.map(function(v) { return Math.max(0, Number(v) || 0); }) : [];
      var maxV = Math.max.apply(null, vals.concat([1]));
      var bars = document.createElement('div');
      bars.style.cssText = 'display:flex;align-items:flex-end;gap:8px;height:140px;';
      labels.forEach(function(lbl, idx) {
        var col = document.createElement('div');
        col.style.cssText = 'flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0;';
        var bar = document.createElement('div');
        var pct = Math.max(4, Math.round(((vals[idx] || 0) / maxV) * 110));
        bar.style.cssText = 'width:100%;max-width:36px;height:' + pct + 'px;border-radius:6px 6px 2px 2px;background:linear-gradient(180deg,#22d3ee,#6366f1);';
        var cap = document.createElement('span');
        cap.textContent = String(lbl).slice(0, 10);
        cap.style.cssText = 'font-size:10px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;';
        col.appendChild(bar); col.appendChild(cap); bars.appendChild(col);
      });
      box.appendChild(bars);
      host.appendChild(box);
      return box;
    }
    function embedSocial(target, opts) {
      var host = resolveHost(target);
      if (!host) return null;
      opts = opts || {};
      var u = safeHttps(opts.url);
      if (!u) return renderNotice(host, 'Provide a valid HTTPS link.');
      var h = u.hostname.replace(/^www\./, '').toLowerCase();
      if (h === 'codepen.io') {
        var cp = u.pathname.replace('/pen/', '/embed/');
        return mountIframe(host, 'https://codepen.io' + cp, opts.title || 'CodePen Embed', opts.height || 360);
      }
      if (h === 'figma.com') {
        return mountIframe(host, 'https://www.figma.com/embed?embed_host=share&url=' + encodeURIComponent(u.toString()), opts.title || 'Figma Embed', opts.height || 360);
      }
      clearNode(host);
      var card = document.createElement('a');
      card.href = u.toString();
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
      card.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:12px;border:1px solid rgba(148,163,184,0.25);background:rgba(15,23,42,0.75);color:#e2e8f0;text-decoration:none;font:600 12px/1.3 system-ui,sans-serif;';
      card.textContent = (opts.title ? String(opts.title) + ' — ' : '') + u.hostname;
      host.appendChild(card);
      return card;
    }
    window.ExternalWidgetHelper = {
      embedMap: embedMap,
      embedVideo: embedVideo,
      embedAudio: embedAudio,
      embedChart: embedChart,
      embedSocial: embedSocial,
      embed: function(target, opts) {
        var kind = String((opts && opts.kind) || 'social').toLowerCase();
        if (kind === 'map') return embedMap(target, opts);
        if (kind === 'video') return embedVideo(target, opts);
        if (kind === 'audio' || kind === 'music') return embedAudio(target, opts);
        if (kind === 'chart') return embedChart(target, opts);
        return embedSocial(target, opts);
      }
    };
  }

  /* __ENDLOCK_SERVERLESS_CLOUD_KERNEL__ */
  if (!window.ServerlessCloudKernel) {
    var TRYSTERO_URL = 'https://esm.sh/trystero@0.20.0/torrent';
    var GUN_URL = 'https://cdn.jsdelivr.net/npm/gun@0.2020.1240/gun.js';
    var SEA_URL = 'https://cdn.jsdelivr.net/npm/gun@0.2020.1240/sea.js';
    var state = { trystero: false, gun: false, sea: false, transport: 'local', rooms: {} };
    var gunInstance = null;
    var gunLoading = null;
    var trysteroMod = null;
    var trysteroTried = false;
    var selfPeerId = 'peer_' + Math.random().toString(36).slice(2, 10);

    function readLS(key, fallback) {
      try {
        var raw = window.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    }
    function writeLS(key, val) {
      try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
    }
    function loadExtScript(url, timeoutMs) {
      return new Promise(function(resolve) {
        try {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) return resolve(false);
          if (!document || !document.head) return resolve(false);
          var done = false;
          var s = document.createElement('script');
          var t = setTimeout(function() { if (!done) { done = true; resolve(false); } }, timeoutMs || 3500);
          s.src = url;
          s.async = true;
          s.onload = function() { if (!done) { done = true; clearTimeout(t); resolve(true); } };
          s.onerror = function() { if (!done) { done = true; clearTimeout(t); resolve(false); } };
          document.head.appendChild(s);
        } catch (e) { resolve(false); }
      });
    }
    async function signPayload(obj) {
      var raw = JSON.stringify(obj);
      try {
        if (window.ZeroTrustShield && typeof window.ZeroTrustShield.hash === 'function') {
          return await window.ZeroTrustShield.hash(raw);
        }
      } catch (e) {}
      var h = 2166136261;
      for (var i = 0; i < raw.length; i++) { h ^= raw.charCodeAt(i); h = Math.imul(h, 16777619); }
      return ('00000000' + (h >>> 0).toString(16)).slice(-8);
    }
    async function ensureGun() {
      if (gunInstance) return gunInstance;
      if (gunLoading) return gunLoading;
      gunLoading = (async function() {
        try {
          if (!window.Gun) await loadExtScript(GUN_URL, 3500);
          if (window.Gun && !window.SEA) await loadExtScript(SEA_URL, 2500);
          if (typeof window.Gun === 'function') {
            gunInstance = window.Gun({ peers: ['https://relay.peer.ooo/gun'], localStorage: true, radisk: false });
            state.gun = true;
            state.sea = Boolean(window.SEA);
          }
        } catch (e) {}
        return gunInstance;
      })();
      return gunLoading;
    }
    async function tryLoadTrystero() {
      if (trysteroTried) return trysteroMod;
      trysteroTried = true;
      try {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
        var mod = await Promise.race([
          import(TRYSTERO_URL),
          new Promise(function(res) { setTimeout(function() { res(null); }, 3000); })
        ]);
        if (mod && typeof mod.joinRoom === 'function') {
          trysteroMod = mod;
          state.trystero = true;
        }
      } catch (e) { trysteroMod = null; }
      return trysteroMod;
    }

    async function joinRoom(roomId, opts) {
      opts = opts || {};
      var cleanRoom = String(roomId || 'lobby').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'lobby';
      var appId = String(opts.appId || 'endlock-serverless').slice(0, 48);
      var listeners = Object.create(null);
      var peers = new Set();
      var transport = 'local';
      var bc = null;
      var tRoom = null;
      var tActions = Object.create(null);

      function emitLocal(type, payload, from) {
        var list = listeners[type] || [];
        for (var i = 0; i < list.length; i++) {
          try { list[i](payload, from); } catch (e) {}
        }
      }

      var mod = await tryLoadTrystero();
      if (mod) {
        try {
          tRoom = mod.joinRoom({ appId: appId }, cleanRoom);
          transport = 'trystero';
          if (tRoom.onPeerJoin) tRoom.onPeerJoin(function(id) { peers.add(id); emitLocal('peerJoin', { peerId: id }, id); });
          if (tRoom.onPeerLeave) tRoom.onPeerLeave(function(id) { peers.delete(id); emitLocal('peerLeave', { peerId: id }, id); });
        } catch (e) { tRoom = null; }
      }
      if (!tRoom && typeof BroadcastChannel !== 'undefined') {
        try {
          bc = new BroadcastChannel('endlock_room_' + appId + '_' + cleanRoom);
          transport = 'broadcast';
          bc.onmessage = function(ev) {
            var msg = ev && ev.data;
            if (!msg || msg.from === selfPeerId) return;
            if (msg.type === '__hello__') {
              peers.add(msg.from);
              emitLocal('peerJoin', { peerId: msg.from }, msg.from);
              return;
            }
            if (msg.type === '__bye__') {
              peers.delete(msg.from);
              emitLocal('peerLeave', { peerId: msg.from }, msg.from);
              return;
            }
            emitLocal(msg.type, msg.payload, msg.from);
          };
          bc.postMessage({ type: '__hello__', from: selfPeerId });
        } catch (e) { bc = null; }
      }
      if (!tRoom && !bc && window.PeerHelper && typeof window.PeerHelper.sync === 'function') {
        transport = 'peer';
      }
      state.transport = transport;

      function getTrysteroAction(type) {
        if (!tRoom || typeof tRoom.makeAction !== 'function') return null;
        if (!tActions[type]) {
          var pair = tRoom.makeAction(String(type).slice(0, 12));
          tActions[type] = pair;
          pair[1](function(data, peerId) { emitLocal(type, data, peerId); });
        }
        return tActions[type];
      }

      var handle = {
        roomId: cleanRoom,
        peerId: selfPeerId,
        transport: transport,
        send: function(type, payload) {
          var k = String(type || 'msg');
          if (tRoom) {
            var pair = getTrysteroAction(k);
            if (pair && typeof pair[0] === 'function') pair[0](payload);
            return true;
          }
          if (bc) {
            try { bc.postMessage({ type: k, payload: payload, from: selfPeerId }); } catch (e) {}
            return true;
          }
          if (transport === 'peer' && window.PeerHelper && typeof window.PeerHelper.sync === 'function') {
            try { window.PeerHelper.sync({ type: k, payload: payload, from: selfPeerId }); } catch (e) {}
            return true;
          }
          return true;
        },
        on: function(type, fn) {
          var k = String(type || 'msg');
          if (typeof fn !== 'function') return function() {};
          if (!listeners[k]) listeners[k] = [];
          listeners[k].push(fn);
          if (tRoom) getTrysteroAction(k);
          return function() { listeners[k] = (listeners[k] || []).filter(function(x) { return x !== fn; }); };
        },
        getPeers: function() { return Array.from(peers); },
        leave: function() {
          try { if (tRoom && tRoom.leave) tRoom.leave(); } catch (e) {}
          try { if (bc) { bc.postMessage({ type: '__bye__', from: selfPeerId }); bc.close(); } } catch (e) {}
          delete state.rooms[cleanRoom];
        }
      };
      state.rooms[cleanRoom] = handle;
      return handle;
    }

    async function submitScore(boardId, player, score, meta) {
      var b = String(boardId || 'default').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'default';
      var cleanPlayer = String(player || 'Player').replace(/[<>]/g, '').trim().slice(0, 32) || 'Player';
      var num = Number(score);
      if (!isFinite(num)) num = 0;
      num = Math.round(num * 100) / 100;
      var core = { board: b, player: cleanPlayer, score: num, at: Date.now(), meta: meta || null };
      var sig = await signPayload(core);
      var entry = Object.assign({ id: selfPeerId + '_' + core.at, signature: sig, verified: true }, core);
      var key = 'endlock_sck_lb_' + b;
      var list = readLS(key, []);
      if (!Array.isArray(list)) list = [];
      list.push(entry);
      list.sort(function(a, c) { return (Number(c.score) || 0) - (Number(a.score) || 0); });
      list = list.slice(0, 100);
      writeLS(key, list);
      ensureGun().then(function(g) {
        try { if (g) g.get('endlock_lb').get(b).get(entry.id).put(entry); } catch (e) {}
      }).catch(function() {});
      return list;
    }

    async function getLeaderboard(boardId, limit) {
      var b = String(boardId || 'default').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'default';
      var max = Math.max(1, Math.min(100, Number(limit) || 20));
      var list = readLS('endlock_sck_lb_' + b, []);
      if (!Array.isArray(list)) list = [];
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (!e || typeof e !== 'object') continue;
        var expected = await signPayload({ board: e.board, player: e.player, score: e.score, at: e.at, meta: e.meta || null });
        out.push(Object.assign({}, e, { verified: expected === e.signature }));
      }
      out.sort(function(a, c) { return (Number(c.score) || 0) - (Number(a.score) || 0); });
      return out.slice(0, max);
    }

    async function castVote(pollId, optionId, voterId) {
      var p = String(pollId || 'daily').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'daily';
      var opt = String(optionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      var voter = String(voterId || selfPeerId).replace(/[^a-zA-Z0-9_@.-]/g, '').slice(0, 64);
      if (!opt) return getVotes(p);
      var key = 'endlock_sck_votes_' + p;
      var book = readLS(key, {});
      if (!book || typeof book !== 'object') book = {};
      var core = { poll: p, option: opt, voter: voter };
      book[voter] = { option: opt, sig: await signPayload(core), at: Date.now() };
      writeLS(key, book);
      ensureGun().then(function(g) {
        try { if (g) g.get('endlock_votes').get(p).get(voter).put(book[voter]); } catch (e) {}
      }).catch(function() {});
      var tally = await getVotes(p);
      return Object.assign({ userVote: opt }, tally);
    }

    async function getVotes(pollId) {
      var p = String(pollId || 'daily').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'daily';
      var book = readLS('endlock_sck_votes_' + p, {});
      var counts = Object.create(null);
      var total = 0;
      if (book && typeof book === 'object') {
        Object.keys(book).forEach(function(voter) {
          var rec = book[voter];
          if (rec && rec.option) {
            counts[rec.option] = (counts[rec.option] || 0) + 1;
            total++;
          }
        });
      }
      return { counts: Object.assign({}, counts), total: total };
    }

    window.ServerlessCloudKernel = {
      joinRoom: joinRoom,
      leaveRoom: function(id) { if (state.rooms[id]) state.rooms[id].leave(); },
      submitScore: submitScore,
      getLeaderboard: getLeaderboard,
      castVote: castVote,
      getVotes: getVotes,
      put: async function(key, val) {
        var k = String(key || '').slice(0, 80);
        writeLS('endlock_sck_kv_' + k, val);
        ensureGun().then(function(g) { try { if (g) g.get('endlock_kv').get(k).put(JSON.stringify(val)); } catch (e) {} }).catch(function() {});
        return true;
      },
      get: async function(key) {
        return readLS('endlock_sck_kv_' + String(key || '').slice(0, 80), null);
      },
      getStatus: function() {
        return {
          trystero: state.trystero,
          gun: state.gun,
          sea: state.sea,
          transport: state.transport,
          activeRooms: Object.keys(state.rooms).length
        };
      }
    };
  }
})();
`;

export type ProAudioMood = 'calm' | 'intense' | 'victory' | 'off';

export const PRO_AUDIO_SFX_NAMES = [
  'kick',
  'goal_roar',
  'crossbar_clang',
  'gunshot',
  'explosion',
  'sword_clash',
  'jump',
  'coin',
  'powerup',
  'hit',
  'crowd_swell',
  'ui_click',
  'ui_success',
  'ui_pop',
  'ui_error',
] as const;

const AUDIO_FIX_FALSE_POSITIVE_RE =
  /\b(?:fix|solve|debug|repair)\s+(?:the\s+)?(?:no|missing|broken)\s+(?:sound|audio|sfx)\b|\bno\s+(?:sound|audio)\s+(?:bug|bugs|issue|issues|error|errors|problem|glitch)\b/i;

const AUDIO_DISABLE_RE =
  /(?:\bno\s+(?:sound|sounds|audio|sfx|sound\s*effects)(?:\s+(?:please|at\s+all|needed|thanks|whatsoever|or\s+music))?(?=\s|$|[.,!?;])|\bwithout\s+(?:any\s+)?(?:sound|sounds|audio|sfx|sound\s*effects)\b|\b(?:remove|disable|turn\s*off|mute|delete|strip|drop)\s+(?:all\s+)?(?:the\s+)?(?:sound|sounds|audio|sfx|sound\s*effects|game\s*audio|proaudioengine)\b|\b(?:completely\s+silent|silent\s+mode|keep\s+it\s+silent|muted\s+by\s+default|soundless|audioless|zero\s+audio|zero\s+sound)\b)/i;

const MUSIC_DISABLE_RE =
  /(?:\bno\s+(?:background\s+|bg\s+|dynamic\s+|looping\s+)?music(?:\s+(?:please|at\s+all|needed))?(?=\s|$|[.,!?;])|\bwithout\s+(?:any\s+)?(?:background\s+|bg\s+)?music\b|\b(?:remove|disable|turn\s*off|mute|stop|delete)\s+(?:all\s+)?(?:the\s+)?(?:background\s+|bg\s+|dynamic\s+)?music\b)/i;

export function promptRequestsAudioDisabled(prompt?: string): boolean {
  const q = String(prompt || '').trim();
  if (!q) return false;
  if (AUDIO_FIX_FALSE_POSITIVE_RE.test(q)) return false;
  return AUDIO_DISABLE_RE.test(q);
}

export function promptRequestsMusicDisabled(prompt?: string): boolean {
  const q = String(prompt || '').trim();
  if (!q) return false;
  if (promptRequestsAudioDisabled(q)) return true;
  return MUSIC_DISABLE_RE.test(q);
}

export function buildProAudioConfigScript(opts?: {
  prompt?: string;
  mode?: 'game' | 'app' | 'auto';
  showInlineMixer?: boolean;
  sfxVolume?: number;
  musicVolume?: number;
  muted?: boolean;
  initialMood?: ProAudioMood;
  enabled?: boolean;
  musicEnabled?: boolean;
}): string {
  const enabled =
    typeof opts?.enabled === 'boolean' ? opts.enabled : !promptRequestsAudioDisabled(opts?.prompt);
  const musicEnabled =
    enabled &&
    (typeof opts?.musicEnabled === 'boolean'
      ? opts.musicEnabled
      : !promptRequestsMusicDisabled(opts?.prompt));
  const mode = opts?.mode || 'auto';
  const cfg = {
    enabled,
    musicEnabled,
    mode,
    showInlineMixer: opts?.showInlineMixer === true,
    sfxVolume: typeof opts?.sfxVolume === 'number' ? Math.max(0, Math.min(1, opts.sfxVolume)) : 0.78,
    musicVolume:
      typeof opts?.musicVolume === 'number' ? Math.max(0, Math.min(1, opts.musicVolume)) : 0.36,
    muted: Boolean(opts?.muted || !enabled),
    initialMood: opts?.initialMood || (mode === 'game' && musicEnabled ? 'calm' : 'off'),
  };
  return (
    `<script>/* __ENDLOCK_AUDIO_CONFIG__ */window.__ENDLOCK_AUDIO_CONFIG__=${JSON.stringify(cfg).replace(/</g, '\\u003c')};<` +
    `/script>\n`
  );
}

export const PRO_AUDIO_ENGINE_SCRIPT = String.raw`
(function() {
  'use strict';
  if (window.__ENDLOCK_PRO_AUDIO_INSTALLED__ && window.ProAudioEngine) return;
  window.__ENDLOCK_PRO_AUDIO_INSTALLED__ = true;

  var SFX_LIST = Object.freeze([
    'kick', 'goal_roar', 'crossbar_clang', 'gunshot', 'explosion',
    'sword_clash', 'jump', 'coin', 'powerup', 'hit',
    'crowd_swell', 'ui_click', 'ui_success', 'ui_pop', 'ui_error'
  ]);

  var ALIASES = {
    punt: 'kick', strike: 'kick', pass: 'kick', ball_kick: 'kick', shoot_ball: 'kick',
    goal: 'goal_roar', cheer: 'goal_roar', touchdown: 'goal_roar', score: 'goal_roar', fanfare: 'goal_roar',
    post: 'crossbar_clang', clang: 'crossbar_clang', metal: 'crossbar_clang', ping: 'crossbar_clang', goalpost: 'crossbar_clang',
    shoot: 'gunshot', fire: 'gunshot', shot: 'gunshot', rifle: 'gunshot', pistol: 'gunshot', gun: 'gunshot', laser: 'gunshot', blaster: 'gunshot',
    boom: 'explosion', blast: 'explosion', explode: 'explosion', grenade: 'explosion', bomb: 'explosion',
    slash: 'sword_clash', clash: 'sword_clash', parry: 'sword_clash', blade: 'sword_clash', swing: 'sword_clash', sword: 'sword_clash',
    hop: 'jump', leap: 'jump', bounce: 'jump', boost: 'jump', dash: 'jump',
    pickup: 'coin', collect: 'coin', gem: 'coin', star: 'coin', ring: 'coin',
    upgrade: 'powerup', buff: 'powerup', levelup: 'powerup', level_up: 'powerup', shield: 'powerup', heal: 'powerup',
    damage: 'hit', hurt: 'hit', punch: 'hit', impact: 'hit', tackle: 'hit', crash: 'hit', thud: 'hit', block: 'hit',
    crowd: 'crowd_swell', stadium: 'crowd_swell', ooh: 'crowd_swell', chant: 'crowd_swell', applause: 'crowd_swell',
    click: 'ui_click', tap: 'ui_click', select: 'ui_click', button: 'ui_click', tick: 'ui_click',
    success: 'ui_success', win: 'ui_success', victory: 'ui_success', complete: 'ui_success', save: 'ui_success', confirm: 'ui_success',
    pop: 'ui_pop', open: 'ui_pop', toggle: 'ui_pop', bubble: 'ui_pop', notify: 'ui_pop',
    error: 'ui_error', fail: 'ui_error', deny: 'ui_error', invalid: 'ui_error', miss: 'ui_error', gameover: 'ui_error', lose: 'ui_error'
  };

  var rawCfg = (window.__ENDLOCK_AUDIO_CONFIG__ && typeof window.__ENDLOCK_AUDIO_CONFIG__ === 'object')
    ? window.__ENDLOCK_AUDIO_CONFIG__
    : {};

  function clamp(v, lo, hi) {
    if (typeof v !== 'number' || !isFinite(v)) return lo;
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function detectMode() {
    if (rawCfg.mode === 'game' || rawCfg.mode === 'app') return rawCfg.mode;
    try {
      if (window.BabylonAAAKernel || window.BABYLON || window.THREE || window.__ENDLOCK_UNSTOPPABLE_BUNDLE__) return 'game';
      var c = document.getElementById('renderCanvas') || document.querySelector('canvas');
      if (c && ((c.width || c.clientWidth || 0) >= 160 || (c.height || c.clientHeight || 0) >= 160)) return 'game';
    } catch (e) {}
    return 'app';
  }

  var state = {
    enabled: rawCfg.enabled !== false,
    musicEnabled: rawCfg.musicEnabled !== false && rawCfg.enabled !== false,
    mode: detectMode(),
    sfxVolume: clamp(typeof rawCfg.sfxVolume === 'number' ? rawCfg.sfxVolume : 0.78, 0, 1),
    musicVolume: clamp(typeof rawCfg.musicVolume === 'number' ? rawCfg.musicVolume : 0.36, 0, 1),
    muted: Boolean(rawCfg.muted || rawCfg.enabled === false),
    mood: (rawCfg.initialMood === 'calm' || rawCfg.initialMood === 'intense' || rawCfg.initialMood === 'victory' || rawCfg.initialMood === 'off')
      ? rawCfg.initialMood
      : 'off',
    unlocked: false,
    initialized: false
  };

  if (state.enabled && state.musicEnabled && state.mode === 'game' && state.mood === 'off' && rawCfg.initialMood !== 'off') {
    state.mood = 'calm';
  }

  var ctx = null;
  var masterGain = null;
  var compressor = null;
  var sfxGain = null;
  var musicGain = null;
  var musicGateGain = null;
  var musicFilter = null;
  var whiteNoiseBuf = null;
  var pinkNoiseBuf = null;
  var customScene = null;
  var customCamera = null;
  var lastPlayByKey = Object.create(null);
  var lastAnyPlayMs = 0;
  var musicTimer = null;
  var musicStopTimer = null;
  var nextStepTime = 0;
  var stepIndex = 0;
  var unlockBound = false;
  var appChimeBound = false;
  var eventBusBound = false;
  var inlineMixerEl = null;

  var hostPost = null;
  try {
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
      hostPost = window.parent.postMessage.bind(window.parent);
    }
  } catch (e) {}

  function emitState() {
    if (!hostPost) return;
    try {
      hostPost({
        __proAudioState: {
          enabled: state.enabled,
          musicEnabled: state.musicEnabled,
          mode: state.mode,
          sfxVolume: state.sfxVolume,
          musicVolume: state.musicVolume,
          muted: state.muted,
          mood: state.mood,
          unlocked: state.unlocked
        }
      }, '*');
    } catch (e) {}
  }

  function createNoiseBuffers(audioCtx) {
    try {
      var sr = audioCtx.sampleRate || 44100;
      var wLen = Math.max(1024, Math.floor(sr * 1.8));
      var wBuf = audioCtx.createBuffer(1, wLen, sr);
      var wData = wBuf.getChannelData(0);
      for (var i = 0; i < wLen; i++) {
        wData[i] = Math.random() * 2 - 1;
      }
      whiteNoiseBuf = wBuf;

      var pLen = Math.max(1024, Math.floor(sr * 2.4));
      var pBuf = audioCtx.createBuffer(1, pLen, sr);
      var pData = pBuf.getChannelData(0);
      var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (var j = 0; j < pLen; j++) {
        var white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        pData[j] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11, -1, 1);
        b6 = white * 0.115926;
      }
      pinkNoiseBuf = pBuf;
    } catch (e) {}
  }

  function applyBusGains(immediate) {
    if (!ctx || !masterGain || !sfxGain || !musicGain) return;
    try {
      var now = ctx.currentTime;
      var targetMaster = (!state.enabled || state.muted) ? 0.0001 : 0.95;
      var targetSfx = clamp(state.sfxVolume, 0, 1);
      var targetMusic = clamp(state.musicVolume, 0, 1) * (state.musicEnabled ? 0.62 : 0);
      if (immediate) {
        masterGain.gain.setValueAtTime(targetMaster, now);
        sfxGain.gain.setValueAtTime(targetSfx, now);
        musicGain.gain.setValueAtTime(targetMusic, now);
      } else {
        masterGain.gain.setTargetAtTime(targetMaster, now, 0.025);
        sfxGain.gain.setTargetAtTime(targetSfx, now, 0.025);
        musicGain.gain.setTargetAtTime(targetMusic, now, 0.04);
      }
    } catch (e) {}
  }

  function ensureContext(fromGesture) {
    if (!state.enabled) return null;
    try {
      if (!ctx) {
        if (!fromGesture && !state.unlocked) return null;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        masterGain = ctx.createGain();
        sfxGain = ctx.createGain();
        musicGain = ctx.createGain();
        musicGateGain = ctx.createGain();
        musicFilter = ctx.createBiquadFilter();
        musicFilter.type = 'lowpass';
        musicFilter.frequency.setValueAtTime(1150, ctx.currentTime);
        musicFilter.Q.setValueAtTime(0.9, ctx.currentTime);
        musicGateGain.gain.setValueAtTime(0.0001, ctx.currentTime);

        if (typeof ctx.createDynamicsCompressor === 'function') {
          compressor = ctx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-14, ctx.currentTime);
          compressor.knee.setValueAtTime(18, ctx.currentTime);
          compressor.ratio.setValueAtTime(4, ctx.currentTime);
          compressor.attack.setValueAtTime(0.004, ctx.currentTime);
          compressor.release.setValueAtTime(0.16, ctx.currentTime);
          masterGain.connect(compressor);
          compressor.connect(ctx.destination);
        } else {
          masterGain.connect(ctx.destination);
        }

        sfxGain.connect(masterGain);
        musicFilter.connect(musicGateGain);
        musicGateGain.connect(musicGain);
        musicGain.connect(masterGain);

        createNoiseBuffers(ctx);
        state.initialized = true;
        applyBusGains(true);
      }
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        var res = ctx.resume();
        if (res && typeof res.then === 'function') {
          res.then(function() {
            if (ctx && ctx.state === 'running') {
              state.unlocked = true;
              removeUnlockListeners();
              if (state.mood !== 'off' && state.musicEnabled && !musicTimer) startMusicScheduler();
              emitState();
            }
          }).catch(function() {});
        }
      } else if (ctx.state === 'running') {
        state.unlocked = true;
        removeUnlockListeners();
      }
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function removeUnlockListeners() {
    if (!unlockBound) return;
    unlockBound = false;
    var evs = ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'];
    for (var i = 0; i < evs.length; i++) {
      try { window.removeEventListener(evs[i], onFirstGesture, true); } catch (e) {}
    }
  }

  function onFirstGesture() {
    if (!state.enabled) return;
    var c = ensureContext(true);
    if (c) {
      state.unlocked = c.state === 'running';
      if (state.mood !== 'off' && state.musicEnabled && !musicTimer) {
        startMusicScheduler();
      }
      emitState();
    }
  }

  function bindUnlockListeners() {
    if (unlockBound || !state.enabled) return;
    unlockBound = true;
    var evs = ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'];
    for (var i = 0; i < evs.length; i++) {
      try { window.addEventListener(evs[i], onFirstGesture, { capture: true, passive: true }); } catch (e) {}
    }
  }

  function unlock() {
    return new Promise(function(resolve) {
      if (!state.enabled) { resolve(false); return; }
      try {
        var c = ensureContext(true);
        if (!c) { resolve(false); return; }
        if (c.state === 'running') {
          state.unlocked = true;
          if (state.mood !== 'off' && state.musicEnabled && !musicTimer) startMusicScheduler();
          emitState();
          resolve(true);
          return;
        }
        if (typeof c.resume === 'function') {
          c.resume().then(function() {
            state.unlocked = Boolean(ctx && ctx.state === 'running');
            if (state.unlocked && state.mood !== 'off' && state.musicEnabled && !musicTimer) startMusicScheduler();
            emitState();
            resolve(state.unlocked);
          }).catch(function() { resolve(false); });
        } else {
          resolve(false);
        }
      } catch (e) {
        resolve(false);
      }
    });
  }

  // ---- 3D Spatial Panning & Distance Attenuation (Babylon.js + Three.js fallback) ----
  function extractVec3(v) {
    if (!v) return null;
    if (Array.isArray(v) && v.length >= 3 && typeof v[0] === 'number') {
      return { x: v[0], y: v[1] || 0, z: v[2] || 0 };
    }
    if (typeof v === 'object') {
      if (typeof v.x === 'number' && typeof v.z === 'number') {
        return { x: v.x, y: typeof v.y === 'number' ? v.y : 0, z: v.z };
      }
      if (typeof v.getAbsolutePosition === 'function') {
        try {
          var ap = v.getAbsolutePosition();
          if (ap && typeof ap.x === 'number') return { x: ap.x, y: ap.y || 0, z: ap.z || 0 };
        } catch (e) {}
      }
      if (v.position && typeof v.position.x === 'number') {
        return { x: v.position.x, y: v.position.y || 0, z: v.position.z || 0 };
      }
      if (v.pos3D) return extractVec3(v.pos3D);
    }
    return null;
  }

  function resolveActiveCamera(opts) {
    var scene = (opts && opts.scene) || customScene || null;
    var cam = (opts && opts.camera) || (scene && scene.activeCamera) || customCamera || null;
    var hasExplicitCam = Boolean(opts && opts.camera);
    try {
      if (!scene && !hasExplicitCam && window.BabylonAAAKernel) {
        if (typeof window.BabylonAAAKernel.getScene === 'function') scene = window.BabylonAAAKernel.getScene();
        else if (window.BabylonAAAKernel.scene) scene = window.BabylonAAAKernel.scene;
      }
      if (!cam && window.BabylonAAAKernel && typeof window.BabylonAAAKernel.getCamera === 'function') {
        cam = window.BabylonAAAKernel.getCamera();
      }
      if (!scene && !hasExplicitCam && window.BABYLON && window.BABYLON.Engine && window.BABYLON.Engine.LastCreatedScene) {
        scene = window.BABYLON.Engine.LastCreatedScene;
      }
      if (!cam && scene) {
        cam = scene.activeCamera || (scene.cameras && scene.cameras[0]) || null;
      }
      if (!cam && window.GameEngine && window.GameEngine.state && window.GameEngine.state.camera) {
        cam = window.GameEngine.state.camera;
      }
      if (!cam && window.__ENDLOCK_LAST_CAMERA__) {
        cam = window.__ENDLOCK_LAST_CAMERA__;
      }
    } catch (e) {}
    return { scene: scene, camera: cam };
  }

  function computeSpatial(pos3D, opts) {
    var src = extractVec3(pos3D);
    if (!src) return { pan: 0, gain: 1, distance: 0 };
    var ref = resolveActiveCamera(opts);
    var cam = ref.camera;
    var scene = ref.scene;
    if (!cam) return { pan: 0, gain: 1, distance: 0 };

    var camPos = extractVec3(cam.globalPosition || cam.position) || { x: 0, y: 0, z: 0 };
    var isRH = false;
    try {
      if (scene && typeof scene.useRightHandedSystem === 'boolean') {
        isRH = scene.useRightHandedSystem;
      } else if (typeof cam.getWorldDirection === 'function' && typeof cam.getDirection !== 'function') {
        isRH = true;
      }
    } catch (e) {}

    var fwd = null;
    try {
      if (typeof cam.getDirection === 'function') {
        var B = window.BABYLON;
        var axisZ = (B && B.Axis && B.Axis.Z) || (B && B.Vector3 ? new B.Vector3(0, 0, 1) : { x: 0, y: 0, z: 1 });
        fwd = extractVec3(cam.getDirection(axisZ));
      } else if (typeof cam.getForwardRay === 'function') {
        var ray = cam.getForwardRay(1);
        if (ray && ray.direction) fwd = extractVec3(ray.direction);
      } else if (typeof cam.getWorldDirection === 'function') {
        var out = { x: 0, y: 0, z: -1, set: function(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } };
        var res = cam.getWorldDirection(out);
        fwd = extractVec3(res || out);
      }
    } catch (e) {}

    if (!fwd && cam.target) {
      var tgt = extractVec3(cam.target);
      if (tgt) fwd = { x: tgt.x - camPos.x, y: tgt.y - camPos.y, z: tgt.z - camPos.z };
    }
    if (!fwd) fwd = { x: 0, y: 0, z: isRH ? -1 : 1 };

    var fx = fwd.x, fy = fwd.y, fz = fwd.z;
    var fLen = Math.hypot(fx, fy, fz) || 1;
    fx /= fLen; fy /= fLen; fz /= fLen;

    // Right vector: Babylon LH = up x fwd = (fz, 0, -fx); RH (Three.js) = fwd x up = (-fz, 0, fx)
    var rx = isRH ? -fz : fz;
    var rz = isRH ? fx : -fx;
    var rLen = Math.hypot(rx, rz);
    if (rLen < 0.0001) { rx = 1; rz = 0; } else { rx /= rLen; rz /= rLen; }

    var dx = src.x - camPos.x;
    var dy = src.y - camPos.y;
    var dz = src.z - camPos.z;
    var dist = Math.hypot(dx, dy, dz);
    if (dist < 0.0001) return { pan: 0, gain: 1, distance: 0 };

    var refDist = clamp(opts && typeof opts.refDistance === 'number' ? opts.refDistance : 6, 0.5, 50);
    var maxDist = clamp(opts && typeof opts.maxDistance === 'number' ? opts.maxDistance : 72, refDist + 2, 400);
    var rolloff = clamp(opts && typeof opts.rolloff === 'number' ? opts.rolloff : 0.9, 0.1, 4);

    if (dist >= maxDist) return { pan: 0, gain: 0, distance: dist };

    var invGain = dist <= refDist ? 1 : (refDist / (refDist + rolloff * (dist - refDist)));
    var edgeFade = dist > maxDist * 0.78 ? clamp((maxDist - dist) / (maxDist * 0.22), 0, 1) : 1;
    var gain = clamp(invGain * edgeFade, 0, 1);

    var dotRight = (dx * rx + dz * rz) / dist;
    var nearCenter = clamp(dist / 2.0, 0, 1);
    var pan = clamp(dotRight * nearCenter, -1, 1);
    return { pan: pan, gain: gain, distance: dist };
  }

  function makeSfxBus(audioCtx, volume, pan) {
    var bus = audioCtx.createGain();
    bus.gain.setValueAtTime(clamp(volume, 0.0001, 2.0), audioCtx.currentTime);
    if (Math.abs(pan) > 0.01 && typeof audioCtx.createStereoPanner === 'function') {
      try {
        var panner = audioCtx.createStereoPanner();
        panner.pan.setValueAtTime(clamp(pan, -1, 1), audioCtx.currentTime);
        bus.connect(panner);
        panner.connect(sfxGain);
        return bus;
      } catch (e) {}
    }
    bus.connect(sfxGain);
    return bus;
  }

  // ---- Synthesis Primitives ----
  function envTone(audioCtx, dest, type, f0, f1, dur, vol, delay, detune, filterCfg) {
    var t0 = audioCtx.currentTime + (delay || 0);
    var d = Math.max(0.012, dur || 0.12);
    var osc = audioCtx.createOscillator();
    var g = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(18, f0), t0);
    if (typeof f1 === 'number' && f1 > 0 && f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t0 + d);
    }
    if (detune) osc.detune.setValueAtTime(detune, t0);
    var atk = Math.min(0.012, d * 0.18);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    if (filterCfg) {
      var flt = audioCtx.createBiquadFilter();
      flt.type = filterCfg.type || 'lowpass';
      flt.frequency.setValueAtTime(Math.max(30, filterCfg.f0 || 1200), t0);
      if (filterCfg.f1) flt.frequency.exponentialRampToValueAtTime(Math.max(30, filterCfg.f1), t0 + d);
      if (filterCfg.q) flt.Q.setValueAtTime(filterCfg.q, t0);
      osc.connect(flt);
      flt.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + d + 0.03);
  }

  function envNoise(audioCtx, dest, kind, dur, vol, delay, filterCfg, atkSec) {
    var buf = kind === 'pink' ? pinkNoiseBuf : whiteNoiseBuf;
    if (!buf) return;
    var t0 = audioCtx.currentTime + (delay || 0);
    var d = Math.max(0.012, dur || 0.15);
    var src = audioCtx.createBufferSource();
    src.buffer = buf;
    if (d > buf.duration * 0.85) src.loop = true;
    var g = audioCtx.createGain();
    var atk = typeof atkSec === 'number' ? Math.max(0.002, atkSec) : Math.min(0.008, d * 0.15);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    if (filterCfg) {
      var flt = audioCtx.createBiquadFilter();
      flt.type = filterCfg.type || 'bandpass';
      flt.frequency.setValueAtTime(Math.max(30, filterCfg.f0 || 1000), t0);
      if (filterCfg.fMid) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(30, filterCfg.fMid), t0 + d * 0.45);
      }
      if (filterCfg.f1) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(30, filterCfg.f1), t0 + d);
      }
      if (filterCfg.q) flt.Q.setValueAtTime(filterCfg.q, t0);
      src.connect(flt);
      flt.connect(g);
    } else {
      src.connect(g);
    }
    g.connect(dest);
    var offset = Math.random() * Math.max(0.01, buf.duration - Math.min(d, buf.duration * 0.8));
    src.start(t0, offset);
    src.stop(t0 + d + 0.04);
  }

  // ---- 15 Layered Procedural SFX Generators ----
  function synthSfx(audioCtx, dest, name, rawKey, pitch) {
    var p = clamp(pitch || 1, 0.5, 2.0);
    switch (name) {
      case 'kick':
        // Sub-bass thud + leather punch + bandpass air snap
        envTone(audioCtx, dest, 'sine', 150 * p, 40 * p, 0.19, 0.72, 0);
        envTone(audioCtx, dest, 'triangle', 310 * p, 96 * p, 0.065, 0.36, 0);
        envNoise(audioCtx, dest, 'white', 0.048, 0.32, 0, { type: 'bandpass', f0: 980 * p, f1: 360, q: 1.8 });
        break;
      case 'goal_roar':
        // Stadium pink-noise roar + sub boom + brassy triad fanfare
        envNoise(audioCtx, dest, 'pink', 1.55, 0.62, 0, { type: 'bandpass', f0: 360, fMid: 1480, f1: 680, q: 0.7 }, 0.18);
        envNoise(audioCtx, dest, 'pink', 1.35, 0.40, 0.08, { type: 'lowpass', f0: 1900, f1: 820 }, 0.25);
        envTone(audioCtx, dest, 'sine', 96, 38, 0.38, 0.55, 0);
        var horn = [523.25, 659.25, 783.99, 1046.5];
        for (var i = 0; i < horn.length; i++) {
          envTone(audioCtx, dest, 'sawtooth', horn[i] * p, horn[i] * p, 0.32, 0.14, 0.04 + i * 0.09, -6, { type: 'lowpass', f0: 2400, f1: 1100 });
          envTone(audioCtx, dest, 'triangle', horn[i] * p, horn[i] * p, 0.34, 0.15, 0.04 + i * 0.09, 6);
        }
        break;
      case 'crossbar_clang':
        // Inharmonic metallic partials + sharp white-noise transient
        var partials = [
          [512, 0.24, 0.56], [814, 0.20, 0.48], [1340, 0.15, 0.38], [2110, 0.10, 0.26]
        ];
        for (var m = 0; m < partials.length; m++) {
          envTone(audioCtx, dest, m % 2 === 0 ? 'triangle' : 'sine', partials[m][0] * p, partials[m][0] * p * 0.992, partials[m][2], partials[m][1], 0);
        }
        envNoise(audioCtx, dest, 'white', 0.032, 0.34, 0, { type: 'highpass', f0: 2600 });
        break;
      case 'gunshot':
        // Sharp crack + pink body blast + sub chest thud (optional sci-fi zip for 'laser')
        envNoise(audioCtx, dest, 'white', 0.045, 0.55, 0, { type: 'highpass', f0: 1450 * p });
        envNoise(audioCtx, dest, 'pink', 0.21, 0.58, 0.004, { type: 'bandpass', f0: 760 * p, f1: 170, q: 0.9 });
        envTone(audioCtx, dest, 'sine', 195 * p, 42 * p, 0.14, 0.62, 0);
        if (rawKey === 'laser' || rawKey === 'blaster') {
          envTone(audioCtx, dest, 'sawtooth', 1120 * p, 210 * p, 0.12, 0.24, 0, 0, { type: 'lowpass', f0: 3200, f1: 600 });
        }
        break;
      case 'explosion':
        // Deep sub-bass drop + thick pink rumble + debris crackle
        envTone(audioCtx, dest, 'sine', 118 * p, 24, 0.68, 0.78, 0);
        envNoise(audioCtx, dest, 'pink', 0.85, 0.72, 0, { type: 'lowpass', f0: 1050, f1: 85 }, 0.01);
        envNoise(audioCtx, dest, 'white', 0.32, 0.38, 0.03, { type: 'bandpass', f0: 2400, f1: 520, q: 1.1 }, 0.015);
        break;
      case 'sword_clash':
        // Shimmering metallic ring + bright blade scrape + hilt clack
        var blade = [[1480, 0.16, 0.30], [2320, 0.14, 0.26], [3690, 0.10, 0.20], [4850, 0.07, 0.14]];
        for (var s = 0; s < blade.length; s++) {
          envTone(audioCtx, dest, 'sine', blade[s][0] * p, blade[s][0] * p * 1.015, blade[s][2], blade[s][1], s * 0.006);
        }
        envNoise(audioCtx, dest, 'white', 0.095, 0.34, 0, { type: 'highpass', f0: 3100, f1: 5200 });
        envTone(audioCtx, dest, 'triangle', 260 * p, 92 * p, 0.055, 0.26, 0);
        break;
      case 'jump':
        // Buoyant upward glide + light air whoosh
        envTone(audioCtx, dest, 'triangle', 195 * p, 580 * p, 0.16, 0.34, 0);
        envTone(audioCtx, dest, 'sine', 290 * p, 720 * p, 0.12, 0.16, 0.01);
        envNoise(audioCtx, dest, 'white', 0.085, 0.14, 0, { type: 'bandpass', f0: 1100, f1: 2400, q: 1.4 });
        break;
      case 'coin':
        // Sparkling dual-note harmonic chime
        envTone(audioCtx, dest, 'sine', 987.77 * p, 987.77 * p, 0.085, 0.32, 0);
        envTone(audioCtx, dest, 'sine', 1318.51 * p, 1318.51 * p, 0.24, 0.34, 0.07);
        envTone(audioCtx, dest, 'triangle', 2637.02 * p, 2637.02 * p, 0.14, 0.09, 0.075);
        break;
      case 'powerup':
        // Ascending lush arpeggio with shimmer sweep
        var arp = [523.25, 659.25, 783.99, 1046.5];
        for (var a = 0; a < arp.length; a++) {
          envTone(audioCtx, dest, 'triangle', arp[a] * p, arp[a] * p, 0.20, 0.24, a * 0.07, 0, { type: 'lowpass', f0: 1200 + a * 700, f1: 4200 });
          envTone(audioCtx, dest, 'sine', arp[a] * p * 2, arp[a] * p * 2, 0.16, 0.08, a * 0.07 + 0.01, 5);
        }
        break;
      case 'hit':
        // Tight sub-bass punch + mid crunch + filtered pink smack
        envTone(audioCtx, dest, 'sine', 165 * p, 44 * p, 0.14, 0.56, 0);
        envTone(audioCtx, dest, 'square', 210 * p, 70 * p, 0.075, 0.16, 0, 0, { type: 'lowpass', f0: 950, f1: 220 });
        envNoise(audioCtx, dest, 'pink', 0.11, 0.42, 0, { type: 'bandpass', f0: 1050, f1: 240, q: 1.0 });
        break;
      case 'crowd_swell':
        // Warm rising pink-noise swell + subtle low stadium rumble
        envNoise(audioCtx, dest, 'pink', 1.45, 0.52, 0, { type: 'bandpass', f0: 420, fMid: 1020, f1: 460, q: 0.75 }, 0.36);
        envNoise(audioCtx, dest, 'pink', 1.35, 0.28, 0.05, { type: 'lowpass', f0: 1250, f1: 600 }, 0.40);
        envTone(audioCtx, dest, 'sine', 68, 62, 1.1, 0.10, 0.1);
        break;
      case 'ui_click':
        envTone(audioCtx, dest, 'sine', 880 * p, 420 * p, 0.028, 0.22, 0);
        envNoise(audioCtx, dest, 'white', 0.012, 0.09, 0, { type: 'highpass', f0: 2600 });
        break;
      case 'ui_success':
        envTone(audioCtx, dest, 'sine', 783.99 * p, 783.99 * p, 0.12, 0.22, 0);
        envTone(audioCtx, dest, 'sine', 987.77 * p, 987.77 * p, 0.14, 0.24, 0.075);
        envTone(audioCtx, dest, 'triangle', 1174.66 * p, 1174.66 * p, 0.26, 0.26, 0.15);
        break;
      case 'ui_pop':
        envTone(audioCtx, dest, 'sine', 520 * p, 780 * p, 0.032, 0.24, 0);
        envTone(audioCtx, dest, 'sine', 760 * p, 460 * p, 0.045, 0.18, 0.025);
        break;
      case 'ui_error':
        envTone(audioCtx, dest, 'triangle', 310 * p, 230 * p, 0.11, 0.28, 0, 0, { type: 'lowpass', f0: 950 });
        envTone(audioCtx, dest, 'triangle', 220 * p, 165 * p, 0.16, 0.28, 0.10, 0, { type: 'lowpass', f0: 900 });
        break;
      default:
        envTone(audioCtx, dest, 'sine', 620 * p, 740 * p, 0.08, 0.20, 0);
        break;
    }
  }

  function resolveSfxName(raw) {
    var k = String(raw || 'ui_click').toLowerCase().trim().replace(/[\s-]+/g, '_');
    if (SFX_LIST.indexOf(k) !== -1) return k;
    return ALIASES[k] || 'ui_click';
  }

  function play(name, pos3DOrOpts, maybeOpts) {
    if (!state.enabled || state.muted) return false;
    try {
      var rawKey = String(name || 'ui_click').toLowerCase().trim().replace(/[\s-]+/g, '_');
      var canonical = resolveSfxName(rawKey);
      var nowMs = Date.now();
      var minGap = canonical.indexOf('ui_') === 0 ? 35 : 22;
      if (lastPlayByKey[canonical] && nowMs - lastPlayByKey[canonical] < minGap) return false;

      var audioCtx = ensureContext(false);
      if (!audioCtx || audioCtx.state !== 'running') return false;

      var opts = {};
      var pos3D = null;
      if (pos3DOrOpts && typeof pos3DOrOpts === 'object') {
        var isVecLike = Array.isArray(pos3DOrOpts) || typeof pos3DOrOpts.x === 'number' || typeof pos3DOrOpts.getAbsolutePosition === 'function' || Boolean(pos3DOrOpts.pos3D) || Boolean(pos3DOrOpts.position);
        if (isVecLike && !maybeOpts && typeof pos3DOrOpts.volume !== 'number') {
          pos3D = pos3DOrOpts;
        } else if (isVecLike) {
          pos3D = pos3DOrOpts;
          opts = maybeOpts && typeof maybeOpts === 'object' ? maybeOpts : {};
        } else {
          opts = pos3DOrOpts;
          if (pos3DOrOpts.pos3D || pos3DOrOpts.position) pos3D = pos3DOrOpts.pos3D || pos3DOrOpts.position;
        }
      }
      if (maybeOpts && typeof maybeOpts === 'object') {
        opts = Object.assign({}, opts, maybeOpts);
      }

      var spatial = pos3D ? computeSpatial(pos3D, opts) : { pan: clamp(opts.pan || 0, -1, 1), gain: 1, distance: 0 };
      if (spatial.gain <= 0.005) return false;

      var baseVol = typeof opts.volume === 'number' ? clamp(opts.volume, 0.01, 1.5) : 0.85;
      var jitter = (opts.randomizePitch === false) ? 1 : (0.965 + Math.random() * 0.07);
      var pitch = (typeof opts.pitch === 'number' ? opts.pitch : 1) * jitter;

      var bus = makeSfxBus(audioCtx, baseVol * spatial.gain, spatial.pan);
      synthSfx(audioCtx, bus, canonical, rawKey, pitch);
      lastPlayByKey[canonical] = nowMs;
      lastAnyPlayMs = nowMs;
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---- Adaptive Dynamic Music Generator ----
  var MOODS = {
    calm: {
      bpm: 84, cutoff: 1150, q: 0.9,
      chords: [
        [220.00, 261.63, 329.63, 493.88],
        [174.61, 220.00, 261.63, 329.63],
        [261.63, 329.63, 392.00, 493.88],
        [196.00, 246.94, 293.66, 329.63]
      ],
      bass: [110.00, 87.31, 130.81, 98.00],
      padGain: 0.09, bassGain: 0.14, arpGain: 0.06, drums: false
    },
    intense: {
      bpm: 132, cutoff: 3900, q: 2.2,
      chords: [
        [220.00, 261.63, 329.63],
        [174.61, 220.00, 261.63],
        [146.83, 174.61, 220.00],
        [164.81, 207.65, 246.94]
      ],
      bass: [110.00, 87.31, 73.42, 82.41],
      padGain: 0.085, bassGain: 0.22, arpGain: 0.11, drums: true
    },
    victory: {
      bpm: 116, cutoff: 4600, q: 1.1,
      chords: [
        [261.63, 329.63, 392.00, 523.25],
        [196.00, 246.94, 293.66, 392.00],
        [220.00, 261.63, 329.63, 440.00],
        [174.61, 220.00, 261.63, 349.23]
      ],
      bass: [130.81, 98.00, 110.00, 87.31],
      padGain: 0.11, bassGain: 0.17, arpGain: 0.12, drums: 'light'
    }
  };

  function scheduleMusicNote(audioCtx, type, freq, startTime, dur, vol, detune) {
    var osc = audioCtx.createOscillator();
    var g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freq), startTime);
    if (detune) osc.detune.setValueAtTime(detune, startTime);
    var atk = Math.min(0.08, dur * 0.25);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), startTime + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(g);
    g.connect(musicFilter);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.03);
  }

  function scheduleMusicDrum(audioCtx, kind, startTime, vol) {
    if (kind === 'kick') {
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132, startTime);
      osc.frequency.exponentialRampToValueAtTime(38, startTime + 0.12);
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(vol, startTime + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.16);
      osc.connect(g);
      g.connect(musicGateGain);
      osc.start(startTime);
      osc.stop(startTime + 0.18);
    } else if (kind === 'snare' && pinkNoiseBuf) {
      var src = audioCtx.createBufferSource();
      src.buffer = pinkNoiseBuf;
      var flt = audioCtx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1450, startTime);
      flt.Q.setValueAtTime(1.1, startTime);
      var sg = audioCtx.createGain();
      sg.gain.setValueAtTime(0.0001, startTime);
      sg.gain.linearRampToValueAtTime(vol * 0.65, startTime + 0.004);
      sg.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.12);
      src.connect(flt);
      flt.connect(sg);
      sg.connect(musicGateGain);
      src.start(startTime, Math.random() * 1.2);
      src.stop(startTime + 0.14);
    } else if (kind === 'hat' && whiteNoiseBuf) {
      var hsrc = audioCtx.createBufferSource();
      hsrc.buffer = whiteNoiseBuf;
      var hflt = audioCtx.createBiquadFilter();
      hflt.type = 'highpass';
      hflt.frequency.setValueAtTime(6200, startTime);
      var hg = audioCtx.createGain();
      hg.gain.setValueAtTime(0.0001, startTime);
      hg.gain.linearRampToValueAtTime(vol * 0.28, startTime + 0.002);
      hg.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);
      hsrc.connect(hflt);
      hflt.connect(hg);
      hg.connect(musicGateGain);
      hsrc.start(startTime, Math.random() * 1.0);
      hsrc.stop(startTime + 0.06);
    }
  }

  function scheduleStep(audioCtx, step, t) {
    var m = MOODS[state.mood];
    if (!m || !musicFilter || !musicGateGain) return;
    var stepDur = 60 / m.bpm / 4; // 16th note
    var bar = Math.floor(step / 16) % m.chords.length;
    var s = step % 16;
    var chord = m.chords[bar];
    var bassFreq = m.bass[bar];

    // Warm synth pad chord on downbeat of each bar
    if (s === 0) {
      var padDur = stepDur * 15.5;
      for (var i = 0; i < chord.length; i++) {
        scheduleMusicNote(audioCtx, 'triangle', chord[i], t, padDur, m.padGain / chord.length * 1.9, (i % 2 === 0 ? -5 : 5));
      }
    }

    // Bassline
    if (state.mood === 'calm') {
      if (s === 0 || s === 8) {
        scheduleMusicNote(audioCtx, 'sine', bassFreq, t, stepDur * 6.5, m.bassGain, 0);
      }
    } else if (state.mood === 'intense') {
      if (s % 2 === 0) {
        var oct = (s % 4 === 2) ? 2 : 1;
        scheduleMusicNote(audioCtx, 'sawtooth', bassFreq * oct, t, stepDur * 1.65, m.bassGain * 0.55, 0);
        scheduleMusicNote(audioCtx, 'sine', bassFreq, t, stepDur * 1.65, m.bassGain * 0.65, 0);
      }
    } else if (state.mood === 'victory') {
      if (s === 0 || s === 6 || s === 8 || s === 12) {
        scheduleMusicNote(audioCtx, 'triangle', bassFreq, t, stepDur * 3.0, m.bassGain, 0);
      }
    }

    // Melodic arpeggio / pluck
    if (state.mood === 'calm') {
      if (s === 2 || s === 10 || s === 14) {
        var cn = chord[(bar + Math.floor(s / 4)) % chord.length] * 2;
        scheduleMusicNote(audioCtx, 'sine', cn, t, stepDur * 3.2, m.arpGain, 0);
      }
    } else if (state.mood === 'intense') {
      var inote = chord[s % chord.length] * (s >= 8 ? 2 : 1);
      scheduleMusicNote(audioCtx, 'triangle', inote, t, stepDur * 0.85, m.arpGain, 3);
    } else if (state.mood === 'victory') {
      if (s % 2 === 0) {
        var vnote = chord[(s / 2) % chord.length] * 2;
        scheduleMusicNote(audioCtx, 'triangle', vnote, t, stepDur * 1.4, m.arpGain, 0);
      }
    }

    // Percussion
    if (m.drums === true) {
      if (s === 0 || s === 4 || s === 8 || s === 12) scheduleMusicDrum(audioCtx, 'kick', t, 0.36);
      if (s === 4 || s === 12) scheduleMusicDrum(audioCtx, 'snare', t, 0.28);
      if (s % 2 === 0 || s === 15) scheduleMusicDrum(audioCtx, 'hat', t, s % 4 === 2 ? 0.24 : 0.14);
    } else if (m.drums === 'light') {
      if (s === 0 || s === 8) scheduleMusicDrum(audioCtx, 'kick', t, 0.22);
      if (s === 4 || s === 12) scheduleMusicDrum(audioCtx, 'hat', t, 0.16);
    }
  }

  function applyMoodFilter(mood) {
    if (!ctx || !musicFilter) return;
    var m = MOODS[mood];
    if (!m) return;
    try {
      var now = ctx.currentTime;
      musicFilter.frequency.setTargetAtTime(m.cutoff, now, mood === 'intense' ? 0.32 : 0.55);
      musicFilter.Q.setTargetAtTime(m.q, now, 0.35);
    } catch (e) {}
  }

  function stopMusicScheduler() {
    if (musicTimer !== null) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function startMusicScheduler() {
    if (!state.enabled || !state.musicEnabled || state.mood === 'off') return;
    var audioCtx = ensureContext(false);
    if (!audioCtx || audioCtx.state !== 'running') return;
    if (musicStopTimer !== null) {
      clearTimeout(musicStopTimer);
      musicStopTimer = null;
    }
    try {
      musicGateGain.gain.setTargetAtTime(1.0, audioCtx.currentTime, 0.18);
    } catch (e) {}
    applyMoodFilter(state.mood);
    if (musicTimer !== null) return;
    nextStepTime = audioCtx.currentTime + 0.04;
    musicTimer = setInterval(function() {
      if (!ctx || ctx.state !== 'running' || state.mood === 'off' || !state.enabled || !state.musicEnabled) {
        return;
      }
      var m = MOODS[state.mood];
      if (!m) return;
      var stepDur = 60 / m.bpm / 4;
      var lookAhead = 0.24;
      var guard = 0;
      while (nextStepTime < ctx.currentTime + lookAhead && guard++ < 8) {
        scheduleStep(ctx, stepIndex, nextStepTime);
        nextStepTime += stepDur;
        stepIndex = (stepIndex + 1) % 64;
      }
    }, 90);
  }

  function setMusicMood(mood) {
    var norm = String(mood || 'off').toLowerCase().trim();
    if (norm === 'menu' || norm === 'ambient' || norm === 'chill' || norm === 'explore') norm = 'calm';
    if (norm === 'action' || norm === 'boss' || norm === 'combat' || norm === 'battle' || norm === 'urgent') norm = 'intense';
    if (norm === 'win' || norm === 'fanfare' || norm === 'celebrate') norm = 'victory';
    if (norm === 'stop' || norm === 'none' || norm === 'silent') norm = 'off';
    if (norm !== 'calm' && norm !== 'intense' && norm !== 'victory' && norm !== 'off') norm = 'calm';

    state.mood = norm;
    if (norm === 'off' || !state.enabled || !state.musicEnabled) {
      if (ctx && musicGateGain) {
        try { musicGateGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.09); } catch (e) {}
      }
      if (musicStopTimer !== null) clearTimeout(musicStopTimer);
      musicStopTimer = setTimeout(stopMusicScheduler, 280);
    } else if (ctx && ctx.state === 'running') {
      applyMoodFilter(norm);
      startMusicScheduler();
    }
    emitState();
    return state.mood;
  }

  function setSfxVolume(v) {
    state.sfxVolume = clamp(Number(v), 0, 1);
    applyBusGains(false);
    emitState();
    return state.sfxVolume;
  }

  function setMusicVolume(v) {
    state.musicVolume = clamp(Number(v), 0, 1);
    applyBusGains(false);
    emitState();
    return state.musicVolume;
  }

  function setMuted(m) {
    state.muted = Boolean(m);
    applyBusGains(false);
    syncInlineMixerUi();
    emitState();
    return state.muted;
  }

  function toggleMute() {
    return setMuted(!state.muted);
  }

  function setEnabled(en) {
    state.enabled = Boolean(en);
    if (state.enabled) {
      state.musicEnabled = rawCfg.musicEnabled !== false || rawCfg.enabled === false;
      bindUnlockListeners();
      bindAutoHooks();
    } else {
      setMusicMood('off');
    }
    applyBusGains(false);
    syncInlineMixerUi();
    emitState();
    return state.enabled;
  }

  function setScene(sceneOrCamera) {
    if (!sceneOrCamera) return;
    if (sceneOrCamera.activeCamera || sceneOrCamera.cameras) {
      customScene = sceneOrCamera;
    } else {
      customCamera = sceneOrCamera;
    }
  }

  function getState() {
    return {
      enabled: state.enabled,
      musicEnabled: state.musicEnabled,
      mode: state.mode,
      sfxVolume: state.sfxVolume,
      musicVolume: state.musicVolume,
      muted: state.muted,
      mood: state.mood,
      unlocked: state.unlocked
    };
  }

  // ---- Subtle Auto-Chimes for Apps + Play-Button Hook + Adaptive Events ----
  function onDocClick(ev) {
    if (!state.enabled || state.muted) return;
    try {
      var t = ev && ev.target;
      if (!t || !t.closest) return;
      var btn = t.closest('button, [role="button"], [role="tab"], a[href]');
      if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true' || btn.hasAttribute('data-silent')) return;
      if (btn.closest('#endlock-inline-audio-mixer')) return;
      if (btn.id === 'btn-play' || btn.hasAttribute('data-play-btn')) {
        setTimeout(function() { play('ui_success', { volume: 0.42 }); }, 15);
        return;
      }
      if (state.mode === 'app') {
        var nowMs = Date.now();
        if (nowMs - lastAnyPlayMs < 65) return;
        setTimeout(function() {
          if (Date.now() - lastAnyPlayMs >= 50) {
            play('ui_click', { volume: 0.14 });
          }
        }, 12);
      }
    } catch (e) {}
  }

  function bindAutoHooks() {
    if (!state.enabled) return;
    if (!appChimeBound) {
      appChimeBound = true;
      try { document.addEventListener('click', onDocClick, { passive: true }); } catch (e) {}
    }
    if (!eventBusBound && state.mode === 'game') {
      eventBusBound = true;
      var attachBus = function() {
        try {
          var bus = window.EventBus;
          if (!bus || typeof bus.on !== 'function' || bus.__endlockAudioBound__) return;
          bus.__endlockAudioBound__ = true;
          var map = {
            BOSS_SPAWN: 'intense', FINAL_MINUTE: 'intense', STORM_SHRINK: 'intense',
            OVERTIME: 'intense', INTENSE: 'intense', COMBAT_START: 'intense',
            VICTORY: 'victory', MATCH_WIN: 'victory', LEVEL_COMPLETE: 'victory',
            MENU: 'calm', MATCH_START: 'calm', GAME_START: 'calm', PAUSE: 'calm'
          };
          Object.keys(map).forEach(function(evName) {
            try { bus.on(evName, function() { if (state.musicEnabled) setMusicMood(map[evName]); }); } catch (e) {}
          });
        } catch (e) {}
      };
      attachBus();
      setTimeout(attachBus, 600);
      setTimeout(attachBus, 1800);
    }
  }

  // ---- Optional Standalone Inline Mixer (used ONLY outside PreviewFrame when exported standalone) ----
  function syncInlineMixerUi() {
    if (!inlineMixerEl) return;
    var toggleBtn = inlineMixerEl.querySelector('[data-audio-toggle]');
    var sfxInput = inlineMixerEl.querySelector('[data-audio-sfx]');
    var musInput = inlineMixerEl.querySelector('[data-audio-music]');
    if (toggleBtn) toggleBtn.textContent = (state.muted || !state.enabled) ? 'Muted' : 'Audio';
    if (sfxInput) sfxInput.value = String(Math.round(state.sfxVolume * 100));
    if (musInput) musInput.value = String(Math.round(state.musicVolume * 100));
  }

  function mountMixer(container) {
    try {
      if (inlineMixerEl && inlineMixerEl.parentNode) return inlineMixerEl;
      var host = container || document.body;
      if (!host) return null;
      var wrap = document.createElement('div');
      wrap.id = 'endlock-inline-audio-mixer';
      wrap.style.cssText = 'position:fixed;top:12px;right:12px;z-index:2147483000;font-family:system-ui,-apple-system,sans-serif;font-size:12px;';
      var pill = document.createElement('button');
      pill.type = 'button';
      pill.setAttribute('data-audio-toggle', '1');
      pill.textContent = (state.muted || !state.enabled) ? 'Muted' : 'Audio';
      pill.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.88);color:#f8fafc;font-weight:600;cursor:pointer;backdrop-filter:blur(8px);';
      var panel = document.createElement('div');
      panel.style.cssText = 'display:none;margin-top:6px;padding:12px;width:210px;border-radius:14px;border:1px solid rgba(148,163,184,0.3);background:rgba(15,23,42,0.95);color:#f8fafc;box-shadow:0 12px 30px rgba(0,0,0,0.45);';

      function makeRow(label, attr, val, onChange) {
        var row = document.createElement('label');
        row.style.cssText = 'display:block;margin-bottom:8px;font-size:11px;color:#cbd5e1;';
        row.textContent = label;
        var input = document.createElement('input');
        input.type = 'range';
        input.min = '0';
        input.max = '100';
        input.value = String(Math.round(val * 100));
        input.setAttribute(attr, '1');
        input.style.cssText = 'display:block;width:100%;margin-top:4px;accent-color:#38bdf8;';
        input.addEventListener('input', function() { onChange(Number(input.value) / 100); });
        row.appendChild(input);
        return row;
      }

      panel.appendChild(makeRow('SFX Volume', 'data-audio-sfx', state.sfxVolume, function(v) { setSfxVolume(v); }));
      panel.appendChild(makeRow('Music Volume', 'data-audio-music', state.musicVolume, function(v) { setMusicVolume(v); }));
      var muteBtn = document.createElement('button');
      muteBtn.type = 'button';
      muteBtn.textContent = 'Mute All';
      muteBtn.style.cssText = 'width:100%;padding:6px 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:rgba(30,41,59,0.9);color:#f8fafc;font-weight:600;cursor:pointer;';
      muteBtn.addEventListener('click', function() {
        var next = toggleMute();
        muteBtn.textContent = next ? 'Unmute All' : 'Mute All';
      });
      panel.appendChild(muteBtn);

      pill.addEventListener('click', function() {
        panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
      });
      wrap.appendChild(pill);
      wrap.appendChild(panel);
      host.appendChild(wrap);
      inlineMixerEl = wrap;
      return wrap;
    } catch (e) {
      return null;
    }
  }

  // ---- Host postMessage Bridge (PreviewFrame Audio Mixer sync) ----
  window.addEventListener('message', function(ev) {
    if (!ev || !ev.data || typeof ev.data !== 'object') return;
    if (ev.data.__proAudioRequestState) {
      emitState();
      return;
    }
    var msg = ev.data.__proAudioMixer;
    if (!msg || typeof msg !== 'object') return;
    try {
      if (typeof msg.enabled === 'boolean') setEnabled(msg.enabled);
      if (typeof msg.sfxVolume === 'number') setSfxVolume(msg.sfxVolume);
      if (typeof msg.musicVolume === 'number') setMusicVolume(msg.musicVolume);
      if (typeof msg.muted === 'boolean') setMuted(msg.muted);
      if (typeof msg.mood === 'string') {
        if (msg.mood !== 'off' && state.enabled) state.musicEnabled = true;
        setMusicMood(msg.mood);
      }
      if (typeof msg.testSfx === 'string' && state.enabled && !state.muted) {
        if (!ctx || ctx.state !== 'running') {
          ensureContext(true);
        }
        play(msg.testSfx, { volume: 0.55 });
      }
      syncInlineMixerUi();
      emitState();
    } catch (e) {}
  });

  function playMaterialFoley(material, velocity, pos3D) {
    if (!state.enabled || state.muted) return { ok: false, material: material || 'grass' };
    var mat = String(material || 'grass').toLowerCase();
    var speed = Math.max(0.1, Math.min(40, Number(velocity) || 8));
    var vol = Math.max(0.12, Math.min(0.95, speed / 22));
    var ac = ensureContext(false);
    if (!ac) {
      var fallbackName = mat === 'metal' ? 'crossbar_clang' : mat === 'concrete' ? 'hit' : mat === 'net' ? 'ui_pop' : 'kick';
      play(fallbackName, { volume: vol, pos3D: pos3D });
      return { ok: true, material: mat, volume: vol, mode: 'synth-fallback' };
    }
    try {
      var now = ac.currentTime;
      var gain = ac.createGain();
      var osc = ac.createOscillator();
      var filter = ac.createBiquadFilter();
      if (mat === 'metal') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620 + speed * 14, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.24);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, now);
        filter.Q.setValueAtTime(5, now);
        gain.gain.setValueAtTime(vol * 0.42, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      } else if (mat === 'concrete') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150 + speed * 2, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        gain.gain.setValueAtTime(vol * 0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      } else if (mat === 'net') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(680, now);
        filter.Q.setValueAtTime(1.8, now);
        gain.gain.setValueAtTime(vol * 0.36, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115 + speed * 1.4, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);
        gain.gain.setValueAtTime(vol * 0.44, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      }
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.3);
      return { ok: true, material: mat, volume: vol, mode: 'webaudio' };
    } catch (e) {
      return { ok: false, material: mat };
    }
  }

  function triggerCrowdSwell(intensity) {
    var vol = Math.max(0.15, Math.min(0.9, Number(intensity) || 0.65));
    try { play('crowd_swell', { volume: vol }); } catch (e) {}
    return { ok: true, volume: vol };
  }

  window.ProAudioEngine = {
    SFX_LIST: SFX_LIST,
    play: play,
    playMaterialFoley: playMaterialFoley,
    triggerCrowdSwell: triggerCrowdSwell,
    setMusicMood: setMusicMood,
    getMusicMood: function() { return state.mood; },
    stopMusic: function() { return setMusicMood('off'); },
    setSfxVolume: setSfxVolume,
    setMusicVolume: setMusicVolume,
    setMuted: setMuted,
    isMuted: function() { return state.muted; },
    toggleMute: toggleMute,
    setEnabled: setEnabled,
    isEnabled: function() { return state.enabled; },
    setScene: setScene,
    computeSpatial: computeSpatial,
    unlock: unlock,
    getState: getState,
    mountMixer: mountMixer
  };

  // Re-check mode once DOM finishes loading if config was 'auto'
  function onReady() {
    if (!rawCfg.mode || rawCfg.mode === 'auto') {
      state.mode = detectMode();
      if (state.enabled && state.musicEnabled && state.mode === 'game' && state.mood === 'off' && rawCfg.initialMood !== 'off') {
        state.mood = 'calm';
      }
    }
    bindUnlockListeners();
    bindAutoHooks();
    if (rawCfg.showInlineMixer === true || (rawCfg.showInlineMixer !== false && !hostPost && state.mode === 'game' && state.enabled)) {
      mountMixer();
    }
    emitState();
  }

  if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReady, { once: true });
  } else {
    onReady();
  }
})();
`;

export function buildThreeJsScriptTags(): string {
  return `<script src="${THREEJS_CDN_URL}" onerror="window.__threeJsFailed=true"></script>\n<script>/* __ENDLOCK_THREE_POLYFILL__ */if(!window.THREE){document.write('<scr'+'ipt src="${THREEJS_FALLBACK_CDN_URL}"><\\/scr'+'ipt>');}</script>\n<script src="${GLTF_LOADER_CDN_URL}" onerror="window.__gltfLoaderFailed=true"></script>\n<script>/* __ENDLOCK_THREE_POLYFILL__ */if(window.THREE&&!window.THREE.GLTFLoader){document.write('<scr'+'ipt src="${GLTF_LOADER_FALLBACK_CDN_URL}"><\\/scr'+'ipt>');}</script>\n<script>/* __ENDLOCK_THREE_POLYFILL__ */${THREE_CAPSULE_GEOMETRY_POLYFILL_SCRIPT}</script>\n`;
}

const SAFE_RUNTIME_SECRET_KEYS = new Set([
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'STRIPE_PAYMENT_LINK',
]);

export function buildPreviewRuntimeHelpersScript(
  appSecrets?: Record<string, string>,
  creatorFiles?: PromptAttachment[]
): string {
  const sanitizedSecrets: Record<string, string> = {};
  if (appSecrets && typeof appSecrets === 'object') {
    for (const [k, v] of Object.entries(appSecrets)) {
      const upper = k.trim().toUpperCase();
      if (SAFE_RUNTIME_SECRET_KEYS.has(upper) && typeof v === 'string' && v.trim()) {
        sanitizedSecrets[upper] = v.trim();
      }
    }
  }
  const serializedSecrets = JSON.stringify(sanitizedSecrets).replace(/</g, '\\u003c');
  const creatorFilesMap: Record<string, { name: string; kind: string; mimeType: string; sizeBytes?: number; dataUrl?: string; textContent?: string }> = {};
  if (Array.isArray(creatorFiles)) {
    for (const f of creatorFiles) {
      if (!f || !f.name) continue;
      creatorFilesMap[f.name] = {
        name: f.name,
        kind: f.kind,
        mimeType: f.mimeType,
        ...(typeof f.sizeBytes === 'number' ? { sizeBytes: f.sizeBytes } : {}),
        ...(f.dataUrl ? { dataUrl: f.dataUrl } : {}),
        ...(typeof f.textContent === 'string' ? { textContent: f.textContent } : {}),
      };
    }
  }
  const serializedCreatorFiles = JSON.stringify(creatorFilesMap).replace(/</g, '\\u003c');
  const apiBaseOrigin =
    typeof window !== 'undefined' &&
    window.location &&
    /^https?:/i.test(window.location.origin || '')
      ? window.location.origin
      : '';
  const serializedChatEndpoint = JSON.stringify(
    apiBaseOrigin ? `${apiBaseOrigin}/api/chat` : '/api/chat'
  ).replace(/</g, '\\u003c');
  const serializedMultiplayerEndpoint = JSON.stringify(
    apiBaseOrigin ? `${apiBaseOrigin}/api/multiplayer` : '/api/multiplayer'
  ).replace(/</g, '\\u003c');

  return `<script src="${PEERJS_CDN_URL}"></script>
<script src="${LUCIDE_CDN_URL}"></script>
<script src="${SUPABASE_CDN_URL}"></script>
<script src="${CHARTJS_CDN_URL}"></script>
<script>(function(){
  if (!window.APP_SECRETS) {
    window.APP_SECRETS = ${serializedSecrets};
  }
  if (!window.CREATOR_FILES) {
    window.CREATOR_FILES = ${serializedCreatorFiles};
  }
  if (!window.__ENDLOCK_CHAT_ENDPOINT__) {
    window.__ENDLOCK_CHAT_ENDPOINT__ = ${serializedChatEndpoint};
  }
  if (!window.__ENDLOCK_MULTIPLAYER_ENDPOINT__) {
    window.__ENDLOCK_MULTIPLAYER_ENDPOINT__ = ${serializedMultiplayerEndpoint};
  }
  if (window.__ENDLOCK_RUNTIME_HELPERS_INSTALLED__) return;
  window.__ENDLOCK_RUNTIME_HELPERS_INSTALLED__ = true;

  // Safe isolated in-memory localStorage fallback for strict opaque-origin sandboxed iframes
  try {
    void window.localStorage;
  } catch (e) {
    try {
      var _memStore = Object.create(null);
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        value: {
          getItem: function(k) {
            var key = String(k);
            return Object.prototype.hasOwnProperty.call(_memStore, key) ? _memStore[key] : null;
          },
          setItem: function(k, v) { _memStore[String(k)] = String(v); },
          removeItem: function(k) { delete _memStore[String(k)]; },
          clear: function() { _memStore = Object.create(null); },
          key: function(i) {
            var keys = Object.keys(_memStore);
            return typeof keys[i] === 'string' ? keys[i] : null;
          },
          get length() { return Object.keys(_memStore).length; }
        }
      });
    } catch (defineErr) {}
  }

  // -------------------------------------------------------------------------
  // 1) Live FPS & Performance Watchdog
  // -------------------------------------------------------------------------
  var origRAF = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function(cb){ return setTimeout(function(){ cb(performance.now()); }, 16); };
  var origCAF = window.cancelAnimationFrame ? window.cancelAnimationFrame.bind(window) : clearTimeout;
  var watchdogPaused = false;
  var lagNotified = false;
  var queuedRafs = [];
  var lastUserRafAt = 0;
  var frameCounter = 0;
  var fpsSampleStart = performance.now();
  var lowFpsStartAt = 0;
  var currentFps = 60;

  function countActivePhysicsBodies() {
    try {
      if (typeof window.__ENDLOCK_ACTIVE_BODIES__ === 'number') {
        return window.__ENDLOCK_ACTIVE_BODIES__;
      }
      if (window.world && Array.isArray(window.world.bodies)) {
        return window.world.bodies.length;
      }
      if (window.Matter && window.Matter.Composite && window.engine && window.engine.world) {
        return window.Matter.Composite.allBodies(window.engine.world).length;
      }
      if (window.Phaser && Array.isArray(window.Phaser.GAMES) && window.Phaser.GAMES.length > 0) {
        var total = 0;
        for (var i = 0; i < window.Phaser.GAMES.length; i++) {
          var g = window.Phaser.GAMES[i];
          var scenes = g && g.scene && g.scene.scenes ? g.scene.scenes : [];
          for (var j = 0; j < scenes.length; j++) {
            var sc = scenes[j];
            if (sc && sc.physics && sc.physics.world && sc.physics.world.bodies) {
              total += sc.physics.world.bodies.size || sc.physics.world.bodies.entries ? sc.physics.world.bodies.size || 0 : 0;
            }
            if (sc && sc.matter && sc.matter.world && sc.matter.world.localWorld && Array.isArray(sc.matter.world.localWorld.bodies)) {
              total += sc.matter.world.localWorld.bodies.length;
            }
          }
        }
        return total;
      }
    } catch (e) {}
    return 0;
  }

  function triggerWatchdogPause(reason, fpsVal, bodyCount) {
    if (watchdogPaused) return;
    watchdogPaused = true;
    try {
      if (window.Phaser && Array.isArray(window.Phaser.GAMES)) {
        for (var i = 0; i < window.Phaser.GAMES.length; i++) {
          var g = window.Phaser.GAMES[i];
          if (g && g.loop && typeof g.loop.sleep === 'function') g.loop.sleep();
        }
      }
    } catch (e) {}
    if (!lagNotified) {
      lagNotified = true;
      try {
        window.parent.postMessage({
          __lagDetected: true,
          fps: Math.round(fpsVal),
          bodies: bodyCount,
          reason: reason
        }, '*');
      } catch (e) {}
    }
  }

  window.__ENDLOCK_RESUME_LOOP__ = function() {
    watchdogPaused = false;
    lagNotified = false;
    lowFpsStartAt = 0;
    fpsSampleStart = performance.now();
    frameCounter = 0;
    try {
      if (window.Phaser && Array.isArray(window.Phaser.GAMES)) {
        for (var i = 0; i < window.Phaser.GAMES.length; i++) {
          var g = window.Phaser.GAMES[i];
          if (g && g.loop && typeof g.loop.wake === 'function') g.loop.wake();
        }
      }
    } catch (e) {}
    var pending = queuedRafs.splice(0, queuedRafs.length);
    for (var j = 0; j < pending.length; j++) {
      if (typeof pending[j] === 'function') origRAF(pending[j]);
    }
  };

  window.addEventListener('message', function(ev) {
    if (ev && ev.data && ev.data.__resumeLoop) {
      window.__ENDLOCK_RESUME_LOOP__();
    }
  });

  var nextFakeRafId = 900000;
  var userRafCalls = 0;
  window.requestAnimationFrame = function(cb) {
    lastUserRafAt = performance.now();
    userRafCalls++;
    if (watchdogPaused) {
      queuedRafs.push(cb);
      return ++nextFakeRafId;
    }
    return origRAF(function(ts) {
      if (watchdogPaused) {
        queuedRafs.push(cb);
        return;
      }
      if (window.__ENDLOCK_HITSTOP_UNTIL__ && performance.now() < window.__ENDLOCK_HITSTOP_UNTIL__) {
        window.requestAnimationFrame(cb);
        return;
      }
      cb(ts);
    });
  };
  window.cancelAnimationFrame = function(id) {
    return origCAF(id);
  };

  var watchdogBootAt = performance.now();
  var lowSpecApplied = false;

  function applyAdaptiveLowSpecFallback() {
    if (lowSpecApplied) return;
    lowSpecApplied = true;
    try {
      var k = window.BabylonAAAKernel || window.__endlockKernel || null;
      var eng = (k && k.engine) || (window.BABYLON && window.BABYLON.Engine && window.BABYLON.Engine.LastCreatedEngine) || null;
      if (eng && typeof eng.setHardwareScalingLevel === 'function') {
        eng.setHardwareScalingLevel(1.5);
      }
      if (k && k.pipeline) {
        k.pipeline.samples = 1;
        k.pipeline.bloomEnabled = false;
        k.pipeline.sharpenEnabled = false;
      }
      if (window.PostFXDirector && typeof window.PostFXDirector.setBloomEnabled === 'function') {
        window.PostFXDirector.setBloomEnabled(false);
      }
    } catch (e) {}
  }

  function watchdogTick(now) {
    if (!watchdogPaused) {
      if (document.hidden) {
        frameCounter = 0;
        fpsSampleStart = now;
        lowFpsStartAt = 0;
        origRAF(watchdogTick);
        return;
      }
      // Boot grace period (3.0s min, or while async micro-chunk boot / first 3 shader frames run up to 12.0s) so shader compilation never falsely pauses the canvas
      var bootElapsedMs = now - watchdogBootAt;
      var staggeredBootActive = (Boolean(window.__ENDLOCK_BOOT_INITIALIZING__) || (window.__ENDLOCK_RENDER_LOOP_STARTED__ && !window.__ENDLOCK_DEFERRED_PP_DONE__)) && bootElapsedMs < 12000;
      if (bootElapsedMs < 3500 || staggeredBootActive) {
        frameCounter = 0;
        fpsSampleStart = now;
        lowFpsStartAt = 0;
        window.__ENDLOCK_CANVAS_STATUS__ = 'Active';
        origRAF(watchdogTick);
        return;
      }

      frameCounter++;
      var elapsed = now - fpsSampleStart;
      if (elapsed >= 450) {
        currentFps = (frameCounter * 1000) / elapsed;
        frameCounter = 0;
        fpsSampleStart = now;

        var isLoopActive = (now - lastUserRafAt) < 1200 && !document.hidden;
        var bodyCount = countActivePhysicsBodies();

        if (isLoopActive && currentFps < 30 && !lowSpecApplied) {
          applyAdaptiveLowSpecFallback();
          lowFpsStartAt = 0;
        } else if (bodyCount > 500) {
          triggerWatchdogPause('Active physics bodies exceeded 500 (' + bodyCount + ').', currentFps, bodyCount);
        } else if (isLoopActive && currentFps < 15 && !isSoftwareWebGL()) {
          if (!lowFpsStartAt) {
            lowFpsStartAt = now;
          } else if (now - lowFpsStartAt > 2500) {
            triggerWatchdogPause('FPS stayed below 15 (' + Math.round(currentFps) + ' FPS) for over 2.5s.', currentFps, bodyCount);
          }
        } else {
          lowFpsStartAt = 0;
        }
      }
    }
    origRAF(watchdogTick);
  }
  origRAF(watchdogTick);

  // -------------------------------------------------------------------------
  // 2a) Shared 3D Helpers & window.TextureHelper (Procedural PBR Textures)
  // -------------------------------------------------------------------------
  function getT() { return window.THREE || null; }

  function unpackSceneOpts(a, b) {
    if (a && typeof a === 'object' && (a.isScene || a.isObject3D || typeof a.add === 'function')) {
      return { scene: a, opts: (b && typeof b === 'object') ? b : {} };
    }
    return { scene: null, opts: (a && typeof a === 'object') ? a : {} };
  }

  var _softGlCached = null;
  function isSoftwareWebGL() {
    if (_softGlCached !== null) return _softGlCached;
    _softGlCached = false;
    try {
      var probe = document.createElement('canvas');
      var glAttrs = { failIfMajorPerformanceCaveat: false, powerPreference: 'default' };
      var gl = probe && probe.getContext ? (probe.getContext('webgl2', glAttrs) || probe.getContext('webgl', glAttrs) || probe.getContext('experimental-webgl', glAttrs)) : null;
      if (gl) {
        var dbg = gl.getExtension ? gl.getExtension('WEBGL_debug_renderer_info') : null;
        if (dbg && gl.getParameter) {
          var ren = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(ren)) _softGlCached = true;
        }
        var lose = gl.getExtension ? gl.getExtension('WEBGL_lose_context') : null;
        if (lose && lose.loseContext) lose.loseContext();
      }
    } catch (e) {}
    return _softGlCached;
  }

  function applySRGB(tex, T) {
    if (!tex || !T) return;
    if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
    if (T.SRGBColorSpace) {
      try { tex.colorSpace = T.SRGBColorSpace; } catch (e) {}
    }
  }

  function safeAnisotropy(tex) {
    if (!tex) return;
    tex.anisotropy = isSoftwareWebGL() ? 1 : 4;
  }

  function installGlobalRenderHook() {
    var ThreeRef = getT();
    if (!ThreeRef || !ThreeRef.WebGLRenderer || !ThreeRef.WebGLRenderer.prototype) return;
    if (ThreeRef.WebGLRenderer.prototype.__endlockSkyboxHooked) return;
    ThreeRef.WebGLRenderer.prototype.__endlockSkyboxHooked = true;
    var origRender = ThreeRef.WebGLRenderer.prototype.render;
    ThreeRef.WebGLRenderer.prototype.render = function(scn, cam) {
      try {
        window.__ENDLOCK_LAST_RENDERER__ = this;
        if (!this.__endlockRendererGraded__ && ThreeRef) {
          this.__endlockRendererGraded__ = true;
          if (ThreeRef.ACESFilmicToneMapping) this.toneMapping = ThreeRef.ACESFilmicToneMapping;
          if (typeof this.toneMappingExposure !== 'number' || this.toneMappingExposure === 1) {
            this.toneMappingExposure = 1.1;
          }
          if (ThreeRef.sRGBEncoding) this.outputEncoding = ThreeRef.sRGBEncoding;
          if (this.shadowMap) {
            this.shadowMap.enabled = !isSoftwareWebGL();
            if (ThreeRef.PCFSoftShadowMap) this.shadowMap.type = ThreeRef.PCFSoftShadowMap;
          }
        }
        if (scn && scn.isScene) {
          scn.userData = scn.userData || {};
          window.__ENDLOCK_LAST_SCENE__ = scn;
          if (window.__ENDLOCK_PENDING_SKYBOX__) {
            var pending = window.__ENDLOCK_PENDING_SKYBOX__;
            window.__ENDLOCK_PENDING_SKYBOX__ = null;
            if (window.AssetHelper && window.AssetHelper.setSkybox) {
              window.AssetHelper.setSkybox(scn, pending.preset, pending.opts);
            }
          }
          if (!scn.userData.__endlockStudioLightingApplied__ && window.EffectsHelper && window.EffectsHelper.applyStudioLighting) {
            window.EffectsHelper.applyStudioLighting(scn, this, { palette: scn.userData.__endlockPalette || 'twilight', keepFog: Boolean(scn.fog) });
          }
          if (cam && cam.isCamera) {
            window.__ENDLOCK_LAST_CAMERA__ = cam;
          }
          if (cam && cam.position && scn.userData.__endlockSkyboxMesh && scn.userData.__endlockSkyboxMesh.position) {
            scn.userData.__endlockSkyboxMesh.position.copy(cam.position);
          }
        }
        if (window.AssetHelper && typeof window.AssetHelper.updateMixers === 'function') {
          var nowT = performance.now();
          if (!this.__endlockLastMixerTick__ || (nowT - this.__endlockLastMixerTick__) >= 12) {
            var mDt = this.__endlockLastMixerTick__ ? Math.min(0.033, Math.max(0.001, (nowT - this.__endlockLastMixerTick__) / 1000)) : 0.016;
            this.__endlockLastMixerTick__ = nowT;
            window.AssetHelper.updateMixers(mDt, nowT);
          }
        }
      } catch (e) {}
      return origRender.apply(this, arguments);
    };
  }
  installGlobalRenderHook();
  window.addEventListener('DOMContentLoaded', installGlobalRenderHook, { once: true });

  window.TextureHelper = (function() {
    var PALETTES = {
      cyberpunk: {
        name: 'cyberpunk',
        skyTop: '#07041a', skyMid: '#240b4c', skyLow: '#831843', skyHorizon: '#0e7490',
        fog: 0x160e33, fogDensity: 0.0052, stars: true,
        keyLight: 0xffe4ef, keyIntensity: 1.45,
        hemiSky: 0x38bdf8, hemiGround: 0x2e1065, hemiIntensity: 0.8,
        rimLight: 0x22d3ee, rimIntensity: 0.9,
        primary: '#06b6d4', secondary: '#ec4899', accent: '#38bdf8',
        surface: '#111827', surfaceAlt: '#1e293b', trim: '#f472b6', ground: '#0b1120'
      },
      twilight: {
        name: 'twilight',
        skyTop: '#0f172a', skyMid: '#312e81', skyLow: '#b45309', skyHorizon: '#fbbf24',
        fog: 0x2d244d, fogDensity: 0.004, stars: true,
        keyLight: 0xfde68a, keyIntensity: 1.65,
        hemiSky: 0x818cf8, hemiGround: 0x292524, hemiIntensity: 0.78,
        rimLight: 0xf59e0b, rimIntensity: 0.85,
        primary: '#f59e0b', secondary: '#6366f1', accent: '#fbbf24',
        surface: '#1e1b4b', surfaceAlt: '#334155', trim: '#fcd34d', ground: '#18182f'
      },
      emerald: {
        name: 'emerald',
        skyTop: '#040b18', skyMid: '#0b2239', skyLow: '#114b5f', skyHorizon: '#1a6b73',
        fog: 0x0a1e2e, fogDensity: 0.0034, stars: true,
        keyLight: 0xfff3d6, keyIntensity: 1.75,
        hemiSky: 0x7dd3fc, hemiGround: 0x0f3d2e, hemiIntensity: 0.85,
        rimLight: 0x38bdf8, rimIntensity: 0.85,
        primary: '#10b981', secondary: '#0ea5e9', accent: '#34d399',
        surface: '#166534', surfaceAlt: '#15803d', trim: '#e2e8f0', ground: '#091622'
      },
      desert: {
        name: 'desert',
        skyTop: '#0369a1', skyMid: '#38bdf8', skyLow: '#fed7aa', skyHorizon: '#fde68a',
        fog: 0xe9c496, fogDensity: 0.0032, stars: false,
        keyLight: 0xfff1c9, keyIntensity: 1.8,
        hemiSky: 0xe0f2fe, hemiGround: 0x78350f, hemiIntensity: 0.82,
        rimLight: 0x7dd3fc, rimIntensity: 0.6,
        primary: '#d97706', secondary: '#0284c7', accent: '#f59e0b',
        surface: '#c2956e', surfaceAlt: '#a67b5b', trim: '#fef3c7', ground: '#b68962'
      }
    };

    var ALIASES = {
      sunset: 'twilight', dusk: 'twilight', city: 'twilight',
      stadium: 'emerald', sports: 'emerald', forest: 'emerald', pitch: 'emerald',
      space: 'cyberpunk', neon: 'cyberpunk', night: 'cyberpunk',
      sand: 'desert', canyon: 'desert'
    };

    var cache = Object.create(null);

    function hash(n) {
      var x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
      return x - Math.floor(x);
    }

    function getPalette(name) {
      if (name && typeof name === 'object' && name.name && PALETTES[name.name]) return PALETTES[name.name];
      var key = String(name || 'cyberpunk').toLowerCase().trim();
      var mapped = ALIASES[key] || key;
      return PALETTES[mapped] || PALETTES.cyberpunk;
    }

    function sanitizeColor(col, fallback) {
      var fb = fallback !== undefined ? fallback : 0x38bdf8;
      var isStr = typeof col === 'string';
      var num = null;
      if (typeof col === 'number' && isFinite(col)) {
        num = col & 0xffffff;
      } else if (isStr) {
        var m = col.trim().match(/^#([0-9a-f]{6})$/i);
        if (m) num = parseInt(m[1], 16);
      }
      if (num === null) return col !== undefined && col !== null ? col : fb;
      var r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
      var out = num;
      if (r > 242 && g < 18 && b < 18) out = 0xe11d48;
      else if (r < 18 && g < 18 && b > 242) out = 0x2563eb;
      else if (r < 18 && g > 242 && b < 18) out = 0x10b981;
      else if (r > 242 && g < 18 && b > 242) out = 0xd946ef;
      else if (r > 242 && g > 242 && b < 18) out = 0xf59e0b;
      else if (r < 18 && g > 242 && b > 242) out = 0x06b6d4;
      if (isStr) return '#' + ('000000' + out.toString(16)).slice(-6);
      return out;
    }

    function makeCanvas(w, h) {
      var c = document.createElement('canvas');
      c.width = w;
      c.height = h || w;
      return c;
    }

    function wrapTex(c, repeatX, repeatY, isColor) {
      var T = getT();
      if (!T || !T.CanvasTexture) return c;
      var tex = new T.CanvasTexture(c);
      if (T.RepeatWrapping) {
        tex.wrapS = T.RepeatWrapping;
        tex.wrapT = T.RepeatWrapping;
      }
      if (tex.repeat && typeof tex.repeat.set === 'function') {
        tex.repeat.set(repeatX || 1, repeatY || repeatX || 1);
      }
      if (isColor !== false) applySRGB(tex, T);
      safeAnisotropy(tex);
      tex.needsUpdate = true;
      return tex;
    }

    function drawGrain(ctx, s, count, lightRgba, darkRgba) {
      for (var i = 0; i < count; i++) {
        var x = hash(i * 1.37) * s;
        var y = hash(i * 2.91) * s;
        var w = 1 + hash(i * 4.13) * 2.5;
        ctx.fillStyle = (i & 1) ? lightRgba : darkRgba;
        ctx.fillRect(x, y, w, w);
      }
    }

    function drawBaseType(norm, ctx, s, pal, opts) {
      var c1 = opts.color1 ? sanitizeColor(opts.color1) : null;
      var c2 = opts.color2 ? sanitizeColor(opts.color2) : null;
      if (norm === 'turf') {
        var base = c1 || (pal.name === 'desert' ? '#9c7c48' : '#1b7a43');
        var band = c2 || (pal.name === 'desert' ? '#8c6e3e' : '#166534');
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = band;
        var stripes = 4, sh = s / stripes;
        for (var i = 0; i < stripes; i += 2) ctx.fillRect(0, i * sh, s, sh);
        for (var b = 0; b < 480; b++) {
          var bx = hash(b * 3.1) * s, by = hash(b * 7.3) * s;
          ctx.fillStyle = b % 3 === 0 ? 'rgba(134,239,172,0.16)' : 'rgba(6,40,22,0.18)';
          ctx.fillRect(bx, by, 1.5, 4 + hash(b * 9.2) * 4);
        }
      } else if (norm === 'asphalt') {
        ctx.fillStyle = c1 || '#1c2430';
        ctx.fillRect(0, 0, s, s);
        drawGrain(ctx, s, 900, 'rgba(203,213,225,0.09)', 'rgba(2,6,23,0.22)');
        if (opts.lanes !== false) {
          ctx.fillStyle = c2 || 'rgba(250,204,21,0.82)';
          ctx.fillRect(s * 0.475, s * 0.08, s * 0.05, s * 0.32);
          ctx.fillRect(s * 0.475, s * 0.58, s * 0.05, s * 0.32);
          ctx.fillStyle = 'rgba(226,232,240,0.45)';
          ctx.fillRect(s * 0.02, 0, s * 0.025, s);
          ctx.fillRect(s * 0.955, 0, s * 0.025, s);
        }
      } else if (norm === 'neon_grid') {
        ctx.fillStyle = c1 || pal.surface;
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = 'rgba(255,255,255,0.025)';
        ctx.fillRect(4, 4, s - 8, s - 8);
        var sub = s / 4;
        ctx.strokeStyle = 'rgba(148,163,184,0.16)';
        ctx.lineWidth = 1;
        for (var k = 1; k < 4; k++) {
          ctx.beginPath(); ctx.moveTo(k * sub, 0); ctx.lineTo(k * sub, s); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, k * sub); ctx.lineTo(s, k * sub); ctx.stroke();
        }
        ctx.strokeStyle = c2 || pal.primary;
        ctx.lineWidth = 3;
        ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
        ctx.fillStyle = pal.accent;
        ctx.fillRect(0, 0, 7, 7); ctx.fillRect(s - 7, 0, 7, 7);
        ctx.fillRect(0, s - 7, 7, 7); ctx.fillRect(s - 7, s - 7, 7, 7);
      } else if (norm === 'brick') {
        ctx.fillStyle = c2 || '#334155';
        ctx.fillRect(0, 0, s, s);
        var rows = 8, cols = 4, rh = s / rows, cw = s / cols, pad = 2.5;
        var tones = pal.name === 'desert' ? ['#b45309', '#9a3412', '#c26b36'] : pal.name === 'cyberpunk' ? ['#334155', '#3f3f46', '#475569'] : ['#7c2d12', '#9a3412', '#6b2c1a'];
        for (var r = 0; r < rows; r++) {
          var off = (r & 1) ? cw * 0.5 : 0;
          for (var c = -1; c <= cols; c++) {
            ctx.fillStyle = c1 || tones[Math.floor(hash(r * 19 + c * 7) * tones.length)];
            ctx.fillRect(c * cw + off + pad, r * rh + pad, cw - pad * 2, rh - pad * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.fillRect(c * cw + off + pad, r * rh + pad, cw - pad * 2, 3);
          }
        }
        drawGrain(ctx, s, 260, 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.12)');
      } else if (norm === 'wood') {
        ctx.fillStyle = c1 || '#7c4a21';
        ctx.fillRect(0, 0, s, s);
        var planks = 4, ph = s / planks;
        for (var p = 0; p < planks; p++) {
          ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
          ctx.fillRect(0, p * ph, s, ph);
          ctx.fillStyle = 'rgba(24,12,4,0.5)';
          ctx.fillRect(0, p * ph, s, 2);
        }
        ctx.strokeStyle = c2 || 'rgba(54,28,10,0.45)';
        ctx.lineWidth = 2;
        for (var w = 0; w < 22; w++) {
          var wy = (w + 0.5) * (s / 22);
          var amp = 3 + hash(w * 5.3) * 5;
          ctx.beginPath();
          ctx.moveTo(0, wy);
          ctx.bezierCurveTo(s * 0.33, wy + amp, s * 0.66, wy - amp, s, wy);
          ctx.stroke();
        }
      } else if (norm === 'metal') {
        ctx.fillStyle = c1 || '#475569';
        ctx.fillRect(0, 0, s, s);
        for (var m = 0; m < 180; m++) {
          var my = hash(m * 6.1) * s;
          ctx.fillStyle = (m & 1) ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.14)';
          ctx.fillRect(0, my, s, 1 + (m % 2));
        }
        ctx.strokeStyle = 'rgba(15,23,42,0.55)';
        ctx.lineWidth = 3;
        ctx.strokeRect(2, 2, s - 4, s - 4);
        ctx.beginPath(); ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5); ctx.stroke();
        ctx.fillStyle = 'rgba(226,232,240,0.45)';
        var rivets = [[10, 10], [s - 10, 10], [10, s - 10], [s - 10, s - 10], [10, s * 0.5 + 10], [s - 10, s * 0.5 + 10]];
        for (var rv = 0; rv < rivets.length; rv++) ctx.fillRect(rivets[rv][0] - 2, rivets[rv][1] - 2, 4, 4);
      } else if (norm === 'checker') {
        var ca = c1 || '#e2e8f0', cb = c2 || '#334155', cells = 8, st = s / cells;
        for (var cy = 0; cy < cells; cy++) {
          for (var cx = 0; cx < cells; cx++) {
            ctx.fillStyle = ((cx + cy) & 1) === 0 ? ca : cb;
            ctx.fillRect(cx * st, cy * st, st, st);
          }
        }
      } else if (norm === 'sand') {
        ctx.fillStyle = c1 || '#d6a972';
        ctx.fillRect(0, 0, s, s);
        for (var dr = 0; dr < 10; dr++) {
          ctx.fillStyle = (dr & 1) ? 'rgba(255,245,220,0.14)' : 'rgba(120,72,28,0.1)';
          ctx.fillRect(0, dr * (s / 10), s, s / 20);
        }
        drawGrain(ctx, s, 420, 'rgba(255,250,235,0.14)', 'rgba(120,72,28,0.14)');
      } else if (norm === 'dirt') {
        ctx.fillStyle = c1 || '#6b4226';
        ctx.fillRect(0, 0, s, s);
        drawGrain(ctx, s, 560, 'rgba(161,98,55,0.22)', 'rgba(30,15,5,0.28)');
      } else {
        // stone / concrete
        ctx.fillStyle = c1 || '#64748b';
        ctx.fillRect(0, 0, s, s);
        drawGrain(ctx, s, 680, 'rgba(241,245,249,0.09)', 'rgba(15,23,42,0.18)');
        ctx.strokeStyle = 'rgba(15,23,42,0.38)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, s - 2, s - 2);
        ctx.beginPath(); ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5); ctx.stroke();
      }
    }

    function createPitchTexture() {
      if (cache.__pitch__) return cache.__pitch__;
      var c = makeCanvas(512, 1024);
      var ctx = c.getContext('2d');
      if (ctx) {
        var stripes = 14, sh = c.height / stripes;
        for (var i = 0; i < stripes; i++) {
          ctx.fillStyle = (i & 1) === 0 ? '#1b7f46' : '#166b3a';
          ctx.fillRect(0, i * sh, c.width, sh + 1);
        }
        drawGrain(ctx, 512, 900, 'rgba(134,239,172,0.08)', 'rgba(5,46,22,0.1)');
        for (var g = 0; g < 900; g++) {
          ctx.fillStyle = (g & 1) ? 'rgba(134,239,172,0.08)' : 'rgba(5,46,22,0.1)';
          ctx.fillRect(hash(g * 2.3) * 512, 512 + hash(g * 5.7) * 512, 2, 2);
        }
        var mx = 22, my = 24, pw = c.width - mx * 2, ph = c.height - my * 2;
        var cx = c.width * 0.5, cy = c.height * 0.5;
        ctx.strokeStyle = 'rgba(248,250,252,0.92)';
        ctx.fillStyle = 'rgba(248,250,252,0.95)';
        ctx.lineWidth = 4;
        ctx.strokeRect(mx, my, pw, ph);
        ctx.beginPath(); ctx.moveTo(mx, cy); ctx.lineTo(mx + pw, cy); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 62, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
        var boxW = pw * 0.62, boxH = 142, sixW = pw * 0.28, sixH = 50;
        // Top & bottom penalty areas + 6-yard boxes + spots + arcs
        ctx.strokeRect(cx - boxW * 0.5, my, boxW, boxH);
        ctx.strokeRect(cx - sixW * 0.5, my, sixW, sixH);
        ctx.beginPath(); ctx.arc(cx, my + 98, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, my + 98, 56, 0.22 * Math.PI, 0.78 * Math.PI); ctx.stroke();
        ctx.strokeRect(cx - boxW * 0.5, my + ph - boxH, boxW, boxH);
        ctx.strokeRect(cx - sixW * 0.5, my + ph - sixH, sixW, sixH);
        ctx.beginPath(); ctx.arc(cx, my + ph - 98, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, my + ph - 98, 56, 1.22 * Math.PI, 1.78 * Math.PI); ctx.stroke();
        // Corner arcs
        var cr = 18;
        ctx.beginPath(); ctx.arc(mx, my, cr, 0, Math.PI * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(mx + pw, my, cr, Math.PI * 0.5, Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.arc(mx, my + ph, cr, -Math.PI * 0.5, 0); ctx.stroke();
        ctx.beginPath(); ctx.arc(mx + pw, my + ph, cr, Math.PI, Math.PI * 1.5); ctx.stroke();
      }
      var tex = wrapTex(c, 1, 1, true);
      var T = getT();
      if (tex && T && T.ClampToEdgeWrapping) {
        tex.wrapS = T.ClampToEdgeWrapping;
        tex.wrapT = T.ClampToEdgeWrapping;
      }
      cache.__pitch__ = tex;
      return tex;
    }

    function createNetTexture() {
      if (cache.__net__) return cache.__net__;
      var c = makeCanvas(128, 128);
      var ctx = c.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 128, 128);
        ctx.strokeStyle = 'rgba(241,245,249,0.78)';
        ctx.lineWidth = 2;
        var step = 16;
        for (var i = 0; i <= 128; i += step) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
        }
      }
      cache.__net__ = wrapTex(c, 4, 2, true);
      return cache.__net__;
    }

    function createCrowdTexture(palette) {
      var pal = getPalette(palette || 'emerald');
      var key = '__crowd__|' + pal.name;
      if (cache[key]) return cache[key];
      var c = makeCanvas(512, 128);
      var ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0c1624';
        ctx.fillRect(0, 0, 512, 128);
        var rows = 12, rh = 128 / rows;
        var shirts = ['#0284c7', '#e11d48', '#e2e8f0', '#38bdf8', '#f59e0b', '#334155', '#10b981', '#94a3b8'];
        for (var r = 0; r < rows; r++) {
          ctx.fillStyle = (r & 1) ? '#132238' : '#0f1c2e';
          ctx.fillRect(0, r * rh, 512, rh);
          for (var x = 2; x < 512; x += 6) {
            var h = hash(r * 97 + x * 13);
            if (h < 0.14) continue;
            ctx.fillStyle = h > 0.985 ? '#fffbeb' : shirts[Math.floor(hash(r * 31 + x * 47) * shirts.length)];
            ctx.fillRect(x, r * rh + 3, 4, rh - 5);
          }
        }
      }
      cache[key] = wrapTex(c, 16, 3, true);
      return cache[key];
    }

    function createSoccerBallTexture() {
      if (cache.__ball__) return cache.__ball__;
      var c = makeCanvas(256, 128);
      var ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = '#0f172a';
        var pts = [[32, 32], [96, 32], [160, 32], [224, 32], [64, 64], [128, 64], [192, 64], [0, 64], [256, 64], [32, 96], [96, 96], [160, 96], [224, 96]];
        for (var i = 0; i < pts.length; i++) {
          var px = pts[i][0], py = pts[i][1], rad = 11;
          ctx.beginPath();
          for (var k = 0; k < 5; k++) {
            var a = (Math.PI * 2 * k) / 5 - Math.PI * 0.5;
            var vx = px + Math.cos(a) * rad, vy = py + Math.sin(a) * rad;
            if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
      cache.__ball__ = wrapTex(c, 1, 1, true);
      return cache.__ball__;
    }

    function get(type, palette, opts) {
      opts = opts || {};
      var raw = String(type || 'neon_grid').toLowerCase().trim();
      if (raw === 'pitch') return createPitchTexture();
      if (raw === 'net') return createNetTexture();
      if (raw === 'crowd') return createCrowdTexture(palette);
      if (raw === 'soccer_ball') return createSoccerBallTexture();
      var typeMap = { grass: 'turf', terrain: 'turf', road: 'asphalt', grid: 'neon_grid', concrete: 'stone', chess: 'checker' };
      var norm = typeMap[raw] || raw;
      var pal = getPalette(palette || opts.palette);
      var size = opts.size || 256;
      var key = norm + '|' + pal.name + '|' + size + '|' + (opts.color1 || '') + '|' + (opts.color2 || '') + '|' + (opts.lanes === false ? '0' : '1');
      if (!cache[key]) {
        var c = makeCanvas(size, size);
        var ctx = c.getContext('2d');
        if (ctx) drawBaseType(norm, ctx, size, pal, opts);
        cache[key] = wrapTex(c, 1, 1, true);
      }
      var baseTex = cache[key];
      if (opts.repeat && baseTex && typeof baseTex.clone === 'function') {
        var rx = Array.isArray(opts.repeat) ? opts.repeat[0] : opts.repeat;
        var ry = Array.isArray(opts.repeat) ? (opts.repeat[1] || rx) : rx;
        var cloned = baseTex.clone();
        cloned.repeat.set(rx, ry);
        cloned.needsUpdate = true;
        return cloned;
      }
      return baseTex;
    }

    function getMaterial(type, palette, opts) {
      opts = opts || {};
      var T = getT();
      if (!T) return {};
      var raw = String(type || 'neon_grid').toLowerCase().trim();
      var pal = getPalette(palette || opts.palette);
      var tex = get(raw, pal, opts);
      var pbr = {
        turf: { r: 0.9, m: 0.02 }, grass: { r: 0.9, m: 0.02 },
        asphalt: { r: 0.86, m: 0.08 }, road: { r: 0.86, m: 0.08 },
        neon_grid: { r: 0.45, m: 0.32, emissive: pal.primary, ei: 0.22 },
        grid: { r: 0.45, m: 0.32, emissive: pal.primary, ei: 0.22 },
        brick: { r: 0.88, m: 0.04 },
        wood: { r: 0.78, m: 0.05 },
        metal: { r: 0.34, m: 0.78 },
        stone: { r: 0.85, m: 0.06 }, concrete: { r: 0.85, m: 0.06 },
        sand: { r: 0.94, m: 0.02 }, dirt: { r: 0.95, m: 0.02 }
      }[raw] || { r: 0.72, m: 0.12 };
      var matCfg = {
        map: tex && tex.isTexture ? tex : null,
        color: opts.color !== undefined ? sanitizeColor(opts.color) : 0xffffff,
        roughness: typeof opts.roughness === 'number' ? opts.roughness : pbr.r,
        metalness: typeof opts.metalness === 'number' ? opts.metalness : pbr.m
      };
      if (opts.emissive !== undefined) {
        matCfg.emissive = sanitizeColor(opts.emissive);
        matCfg.emissiveIntensity = typeof opts.emissiveIntensity === 'number' ? opts.emissiveIntensity : 0.35;
      } else if (pbr.emissive) {
        matCfg.emissive = pbr.emissive;
        matCfg.emissiveIntensity = typeof opts.emissiveIntensity === 'number' ? opts.emissiveIntensity : pbr.ei;
      }
      if (opts.transparent) {
        matCfg.transparent = true;
        matCfg.opacity = typeof opts.opacity === 'number' ? opts.opacity : 0.7;
      }
      if (opts.side !== undefined) matCfg.side = opts.side;
      return new T.MeshStandardMaterial(matCfg);
    }

    return {
      PALETTES: PALETTES,
      getPalette: getPalette,
      sanitizeColor: sanitizeColor,
      get: get,
      getMaterial: getMaterial,
      createPitchTexture: createPitchTexture,
      createNetTexture: createNetTexture,
      createCrowdTexture: createCrowdTexture,
      createSoccerBallTexture: createSoccerBallTexture
    };
  })();

  // -------------------------------------------------------------------------
  // 2b) window.AssetHelper (Multi-Part 3D Builders & Skyboxes)
  // -------------------------------------------------------------------------
  window.AssetHelper = {
    createTexture: function(typeOrOpts, colorA, colorB) {
      var opts = typeof typeOrOpts === 'string'
        ? { type: typeOrOpts, color1: colorA, color2: colorB }
        : (typeOrOpts || {});
      return window.TextureHelper.get(opts.type || 'neon_grid', opts.palette || 'cyberpunk', opts);
    },

    createTree: function(sceneOrOpts, maybeOpts) {
      var u = unpackSceneOpts(sceneOrOpts, maybeOpts);
      var scene = u.scene, opts = u.opts;
      var T = getT();
      if (!T) return { position: { set: function(){} }, scale: { setScalar: function(){} } };
      var group = new T.Group();
      var trunkMat = window.TextureHelper.getMaterial('wood', opts.palette || 'emerald', {
        color: opts.trunkColor || 0x854d27, roughness: 0.9, metalness: 0.02
      });
      var trunkGeo = (T.LatheGeometry && T.Vector2)
        ? new T.LatheGeometry([
            new T.Vector2(0.42, 0), new T.Vector2(0.3, 0.45),
            new T.Vector2(0.24, 1.35), new T.Vector2(0.14, 2.2)
          ], 10)
        : new T.CylinderGeometry(0.16, 0.36, 2.2, 9);
      var trunk = new T.Mesh(trunkGeo, trunkMat);
      if (!(T.LatheGeometry && T.Vector2)) trunk.position.y = 1.1;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      var baseLeaf = window.TextureHelper.sanitizeColor(opts.leafColor || 0x15803d);
      var leafTones = [baseLeaf, 0x16a34a, 0x1f8a4c, 0x22c55e];
      var tiers = [
        { r: 1.48, h: 1.85, y: 2.35, ox: 0, oz: 0, rot: 0.1 },
        { r: 1.18, h: 1.55, y: 3.3, ox: 0.12, oz: -0.08, rot: 0.55 },
        { r: 0.88, h: 1.35, y: 4.15, ox: -0.09, oz: 0.09, rot: 1.05 },
        { r: 0.52, h: 0.95, y: 4.85, ox: 0.03, oz: -0.02, rot: 1.5 }
      ];
      for (var i = 0; i < tiers.length; i++) {
        var tr = tiers[i];
        var lm = new T.MeshStandardMaterial({
          color: leafTones[i % leafTones.length], roughness: 0.82, metalness: 0.02, flatShading: true
        });
        var cone = new T.Mesh(new T.ConeGeometry(tr.r, tr.h, 8), lm);
        cone.position.set(tr.ox, tr.y, tr.oz);
        cone.rotation.y = tr.rot;
        cone.castShadow = true;
        cone.receiveShadow = true;
        group.add(cone);
      }
      var s = typeof opts.scale === 'number' ? opts.scale : 1;
      group.scale.setScalar(s);
      if (typeof opts.x === 'number' || typeof opts.y === 'number' || typeof opts.z === 'number') {
        group.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
      }
      if (scene) scene.add(group);
      return group;
    },

    createCar: function(sceneOrOpts, maybeOpts) {
      var u = unpackSceneOpts(sceneOrOpts, maybeOpts);
      var scene = u.scene, opts = u.opts;
      var T = getT();
      if (!T) return { position: { set: function(){} }, scale: { setScalar: function(){} } };
      var group = new T.Group();
      var modelPivot = new T.Group();
      group.add(modelPivot);
      group.userData.__endlockCarPivot = modelPivot;
      var bodyColor = window.TextureHelper.sanitizeColor(opts.color || 0x0ea5e9);
      var bodyMat = new T.MeshStandardMaterial({ color: bodyColor, metalness: 0.55, roughness: 0.28 });
      var trimMat = window.TextureHelper.getMaterial('metal', 'cyberpunk', { color: 0x1e293b, roughness: 0.42, metalness: 0.78 });
      var glassMat = new T.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.88, roughness: 0.12 });
      var tireMat = new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 });
      var rimMat = new T.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 });
      var hlMat = new T.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 1.1 });
      var tlMat = new T.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.1 });

      if (T.Shape && T.ExtrudeGeometry) {
        var shape = new T.Shape();
        shape.moveTo(-2.1, 0.28);
        shape.lineTo(2.15, 0.28);
        shape.lineTo(2.22, 0.54);
        shape.lineTo(1.55, 0.78);
        shape.lineTo(0.82, 0.86);
        shape.lineTo(0.18, 1.28);
        shape.lineTo(-1.05, 1.28);
        shape.lineTo(-1.72, 0.9);
        shape.lineTo(-2.16, 0.84);
        shape.lineTo(-2.18, 0.44);
        shape.closePath();
        var bodyGeo = new T.ExtrudeGeometry(shape, { depth: 1.66, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 });
        if (bodyGeo.translate) bodyGeo.translate(0, 0, -0.83);
        bodyGeo.rotateY(-Math.PI * 0.5);
        var body = new T.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        modelPivot.add(body);
      } else {
        var chassis = new T.Mesh(new T.BoxGeometry(1.92, 0.55, 4.2), bodyMat);
        chassis.position.y = 0.52;
        chassis.castShadow = true;
        modelPivot.add(chassis);
      }

      var cabin = new T.Mesh(new T.BoxGeometry(1.48, 0.42, 1.82), glassMat);
      cabin.position.set(0, 1.06, -0.25);
      cabin.castShadow = true;
      modelPivot.add(cabin);

      var splitter = new T.Mesh(new T.BoxGeometry(1.98, 0.12, 4.46), trimMat);
      splitter.position.y = 0.24;
      splitter.castShadow = true;
      modelPivot.add(splitter);

      var wing = new T.Mesh(new T.BoxGeometry(1.88, 0.09, 0.34), trimMat);
      wing.position.set(0, 1.18, -1.96);
      wing.castShadow = true;
      var strutL = new T.Mesh(new T.BoxGeometry(0.1, 0.34, 0.16), trimMat);
      strutL.position.set(-0.62, 1.0, -1.92);
      var strutR = strutL.clone();
      strutR.position.x = 0.62;
      modelPivot.add(wing, strutL, strutR);

      var tireGeo = new T.CylinderGeometry(0.36, 0.36, 0.28, 16);
      tireGeo.rotateZ(Math.PI * 0.5);
      var rimGeo = new T.CylinderGeometry(0.22, 0.22, 0.3, 12);
      rimGeo.rotateZ(Math.PI * 0.5);
      var wheelPositions = [[-0.96, 0.36, 1.28], [0.96, 0.36, 1.28], [-0.96, 0.36, -1.28], [0.96, 0.36, -1.28]];
      var wheels = [];
      for (var i = 0; i < wheelPositions.length; i++) {
        var wp = wheelPositions[i];
        var wg = new T.Group();
        var tire = new T.Mesh(tireGeo, tireMat); tire.castShadow = true;
        var rim = new T.Mesh(rimGeo, rimMat);
        wg.add(tire, rim);
        wg.position.set(wp[0], wp[1], wp[2]);
        modelPivot.add(wg);
        wheels.push(wg);
      }
      group.userData.wheels = wheels;

      var hl = new T.Mesh(new T.BoxGeometry(1.56, 0.11, 0.08), hlMat);
      hl.position.set(0, 0.56, 2.26);
      var tl = new T.Mesh(new T.BoxGeometry(1.62, 0.12, 0.08), tlMat);
      tl.position.set(0, 0.68, -2.22);
      modelPivot.add(hl, tl);

      var s = typeof opts.scale === 'number' ? opts.scale : 1;
      group.scale.setScalar(s);
      if (typeof opts.x === 'number' || typeof opts.y === 'number' || typeof opts.z === 'number') {
        group.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
      }
      if (scene) scene.add(group);
      return group;
    },

    createLowPolyTerrain: function(sceneOrOpts, maybeOpts) {
      var u = unpackSceneOpts(sceneOrOpts, maybeOpts);
      var scene = u.scene, opts = u.opts;
      var T = getT();
      if (!T) return { position: { set: function(){} } };
      var width = opts.width || 140;
      var depth = opts.depth || 140;
      var segs = opts.segments || 40;
      var hScale = typeof opts.heightScale === 'number' ? opts.heightScale : 2.8;
      var geo = new T.PlaneGeometry(width, depth, segs, segs);
      geo.rotateX(-Math.PI / 2);
      var pos = geo.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var vx = pos.getX(i), vz = pos.getZ(i);
        var dist = Math.sqrt(vx * vx + vz * vz);
        var flatMask = Math.min(1, Math.max(0, (dist - 10) / 16));
        var h = (Math.sin(vx * 0.07) * Math.cos(vz * 0.07) + 0.45 * Math.sin((vx + vz) * 0.13)) * hScale * flatMask;
        pos.setY(i, h);
      }
      geo.computeVertexNormals();
      var mat = window.TextureHelper.getMaterial(opts.texture || 'turf', opts.palette || 'emerald', {
        color: opts.color !== undefined ? opts.color : 0xffffff,
        repeat: [Math.max(4, Math.round(width / 12)), Math.max(4, Math.round(depth / 12))],
        roughness: 0.92
      });
      var mesh = new T.Mesh(geo, mat);
      mesh.receiveShadow = true;
      if (scene) scene.add(mesh);
      return mesh;
    },

    createArena: function(sceneOrOpts, maybeOpts) {
      var u = unpackSceneOpts(sceneOrOpts, maybeOpts);
      var scene = u.scene, opts = u.opts;
      var T = getT();
      if (!T) return { position: { set: function(){} } };
      var group = new T.Group();
      group.name = opts.name || 'ArenaWorld';
      var size = typeof opts.size === 'number' ? opts.size : 140;
      var half = size * 0.5;
      var palName = opts.palette || (scene && scene.userData && scene.userData.__endlockPalette) || 'cyberpunk';
      var pal = window.TextureHelper.getPalette(palName);
      var repeats = typeof opts.repeats === 'number' ? opts.repeats : Math.max(10, Math.round(size / 6));

      // Extended horizon apron so arena never floats as a stark cutout
      var apronGeo = new T.PlaneGeometry(size * 4.2, size * 4.2);
      apronGeo.rotateX(-Math.PI / 2);
      var apron = new T.Mesh(apronGeo, new T.MeshStandardMaterial({ color: pal.ground, roughness: 0.96, metalness: 0.04 }));
      apron.position.y = -0.12;
      apron.receiveShadow = true;
      group.add(apron);

      var floorGeo = new T.PlaneGeometry(size, size, 1, 1);
      floorGeo.rotateX(-Math.PI / 2);
      var floorMat = window.TextureHelper.getMaterial(opts.texture || 'neon_grid', pal, {
        repeat: [repeats, repeats],
        color1: opts.color1,
        color2: opts.color2,
        lanes: opts.texture === 'road'
      });
      var floor = new T.Mesh(floorGeo, floorMat);
      floor.name = 'ArenaFloor';
      floor.receiveShadow = true;
      group.add(floor);

      var stoneMat = window.TextureHelper.getMaterial('stone', pal, { color: opts.wallColor || 0x475569, repeat: [12, 1] });
      var metalMat = window.TextureHelper.getMaterial('metal', pal, { color: opts.pillarColor || 0x334155, repeat: [1, 3] });
      var accentCol = window.TextureHelper.sanitizeColor(opts.accentColor || pal.primary);
      var glowMat = new T.MeshStandardMaterial({ color: accentCol, emissive: accentCol, emissiveIntensity: 0.95, roughness: 0.25 });

      var nsBase = new T.BoxGeometry(size + 2, 1.35, 2.0);
      var ewBase = new T.BoxGeometry(2.0, 1.35, size + 2);
      var nsRail = new T.BoxGeometry(size + 1.6, 0.32, 0.45);
      var ewRail = new T.BoxGeometry(0.45, 0.32, size + 1.6);
      var sides = [
        [nsBase, nsRail, 0, -half], [nsBase, nsRail, 0, half],
        [ewBase, ewRail, half, 0], [ewBase, ewRail, -half, 0]
      ];
      for (var si = 0; si < sides.length; si++) {
        var sd = sides[si];
        var wb = new T.Mesh(sd[0], stoneMat); wb.position.set(sd[2], 0.675, sd[3]); wb.castShadow = true; wb.receiveShadow = true;
        var wr = new T.Mesh(sd[1], glowMat); wr.position.set(sd[2], 1.5, sd[3]);
        group.add(wb, wr);
      }

      var colGeo = (T.LatheGeometry && T.Vector2)
        ? new T.LatheGeometry([
            new T.Vector2(1.45, 0), new T.Vector2(1.2, 2.2),
            new T.Vector2(0.85, 8.5), new T.Vector2(1.05, 10.6), new T.Vector2(0.4, 12.2)
          ], 10)
        : new T.CylinderGeometry(0.75, 1.35, 12, 10);
      var ringGeo = T.TorusGeometry ? new T.TorusGeometry(1.18, 0.16, 8, 20) : new T.CylinderGeometry(1.25, 1.25, 0.35, 16);
      var off = half - 2.2;
      var corners = [[-off, -off], [off, -off], [-off, off], [off, off], [0, -off], [0, off], [-off, 0], [off, 0]];
      for (var c = 0; c < corners.length; c++) {
        var pg = new T.Group();
        pg.name = 'ArenaPylon_' + c;
        var plinth = new T.Mesh(new T.BoxGeometry(3.4, 1.1, 3.4), stoneMat); plinth.position.y = 0.55; plinth.castShadow = true; plinth.receiveShadow = true;
        var col = new T.Mesh(colGeo, metalMat); if (!(T.LatheGeometry && T.Vector2)) col.position.y = 6; col.castShadow = true;
        var ring = new T.Mesh(ringGeo, glowMat); ring.position.y = 9.4; if (T.TorusGeometry) ring.rotation.x = Math.PI * 0.5;
        pg.add(plinth, col, ring);
        pg.position.set(corners[c][0], 0, corners[c][1]);
        group.add(pg);
      }

      if (opts.cover !== false && size >= 60) {
        var cd = Math.min(26, size * 0.24);
        var covPts = [[-cd, -cd], [cd, -cd], [-cd, cd], [cd, cd]];
        for (var k = 0; k < covPts.length; k++) {
          var cg = new T.Group();
          var cb = new T.Mesh(new T.BoxGeometry(5.6, 2.2, 2.0), stoneMat); cb.position.y = 1.1; cb.castShadow = true; cb.receiveShadow = true;
          var cap = new T.Mesh(new T.BoxGeometry(5.8, 0.24, 2.15), glowMat); cap.position.y = 2.32;
          cg.add(cb, cap);
          cg.position.set(covPts[k][0], 0, covPts[k][1]);
          cg.rotation.y = (k % 2 === 0 ? 1 : -1) * 0.45;
          group.add(cg);
        }
      }

      if (scene) scene.add(group);
      return group;
    },

    createCharacter: function(sceneOrOpts, maybeOpts) {
      var u = unpackSceneOpts(sceneOrOpts, maybeOpts);
      var scene = u.scene, opts = u.opts;
      var T = getT();
      if (!T) return { position: { set: function(){} }, userData: { limbs: {} } };
      var group = new T.Group();
      var jerseyCol = window.TextureHelper.sanitizeColor(opts.color || opts.jerseyColor || 0x0284c7);
      var shortsCol = window.TextureHelper.sanitizeColor(opts.shortsColor || 0x0f172a);
      var socksCol = window.TextureHelper.sanitizeColor(opts.socksColor || jerseyCol);
      var skinCol = opts.headColor || opts.skinColor || 0xf3cfb6;
      var hairCol = opts.hairColor || 0x1e293b;
      var accentCol = window.TextureHelper.sanitizeColor(opts.accentColor || 0x38bdf8);

      var jerseyMat = new T.MeshStandardMaterial({ color: jerseyCol, roughness: 0.62, metalness: 0.08 });
      var shortsMat = new T.MeshStandardMaterial({ color: shortsCol, roughness: 0.72, metalness: 0.04 });
      var socksMat = new T.MeshStandardMaterial({ color: socksCol, roughness: 0.76 });
      var skinMat = new T.MeshStandardMaterial({ color: skinCol, roughness: 0.68 });
      var hairMat = new T.MeshStandardMaterial({ color: hairCol, roughness: 0.78 });
      var bootMat = new T.MeshStandardMaterial({ color: opts.bootColor || 0x090d16, roughness: 0.52, metalness: 0.25 });
      var accentMat = new T.MeshStandardMaterial({ color: accentCol, emissive: accentCol, emissiveIntensity: 0.45, roughness: 0.3 });

      var torsoGroup = new T.Group();
      torsoGroup.position.y = 1.16;
      var chest = new T.Mesh(new T.CylinderGeometry(0.31, 0.24, 0.56, 12), jerseyMat); chest.position.y = 0.08; chest.castShadow = true;
      var shoulders = new T.Mesh(new T.CylinderGeometry(0.35, 0.31, 0.14, 12), jerseyMat); shoulders.position.y = 0.32; shoulders.castShadow = true;
      var stripe = new T.Mesh(new T.CylinderGeometry(0.29, 0.27, 0.11, 12), accentMat); stripe.position.y = 0.14;
      var waist = new T.Mesh(new T.CylinderGeometry(0.25, 0.24, 0.22, 12), shortsMat); waist.position.y = -0.26; waist.castShadow = true;
      torsoGroup.add(chest, shoulders, stripe, waist);
      group.add(torsoGroup);

      var headGroup = new T.Group();
      headGroup.position.y = 1.72;
      var neck = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 0.14, 10), skinMat); neck.position.y = -0.1;
      var skull = new T.Mesh(new T.SphereGeometry(0.21, 14, 12), skinMat); skull.position.y = 0.1; skull.castShadow = true;
      var cap = new T.Mesh(new T.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat); cap.position.y = 0.13; cap.castShadow = true;
      var visor = new T.Mesh(new T.BoxGeometry(0.3, 0.07, 0.08), accentMat); visor.position.set(0, 0.11, 0.19);
      headGroup.add(neck, skull, cap, visor);
      group.add(headGroup);

      function makeArm(side) {
        var pivot = new T.Group();
        pivot.position.set(side * 0.38, 1.42, 0);
        var sleeve = new T.Mesh(new T.CylinderGeometry(0.095, 0.08, 0.24, 10), jerseyMat); sleeve.position.y = -0.11; sleeve.castShadow = true;
        var forearm = new T.Mesh(new T.CylinderGeometry(0.075, 0.062, 0.28, 10), skinMat); forearm.position.y = -0.36; forearm.castShadow = true;
        var hand = new T.Mesh(new T.SphereGeometry(0.065, 8, 8), skinMat); hand.position.y = -0.52;
        pivot.add(sleeve, forearm, hand);
        return pivot;
      }
      var leftArm = makeArm(-1);
      var rightArm = makeArm(1);
      group.add(leftArm, rightArm);

      function makeLeg(side) {
        var pivot = new T.Group();
        pivot.position.set(side * 0.14, 0.78, 0);
        var thigh = new T.Mesh(new T.CylinderGeometry(0.11, 0.092, 0.3, 10), shortsMat); thigh.position.y = -0.15; thigh.castShadow = true;
        var sock = new T.Mesh(new T.CylinderGeometry(0.082, 0.068, 0.34, 10), socksMat); sock.position.y = -0.46; sock.castShadow = true;
        var boot = new T.Mesh(new T.BoxGeometry(0.14, 0.12, 0.28), bootMat); boot.position.set(0, -0.7, 0.06); boot.castShadow = true;
        pivot.add(thigh, sock, boot);
        return pivot;
      }
      var leftLeg = makeLeg(-1);
      var rightLeg = makeLeg(1);
      group.add(leftLeg, rightLeg);

      if (T.CircleGeometry) {
        var sh = new T.Mesh(
          new T.CircleGeometry(0.46, 16),
          new T.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.28, depthWrite: false })
        );
        sh.rotation.x = -Math.PI * 0.5;
        sh.position.y = 0.025;
        group.add(sh);
      }

      group.userData.torsoBaseY = 1.16;
      group.userData.headBaseY = 1.72;
      group.userData.limbs = { head: headGroup, torso: torsoGroup, leftArm: leftArm, rightArm: rightArm, leftLeg: leftLeg, rightLeg: rightLeg };

      var s = typeof opts.scale === 'number' ? opts.scale : 1;
      group.scale.setScalar(s);
      if (typeof opts.x === 'number' || typeof opts.y === 'number' || typeof opts.z === 'number') {
        group.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
      }
      if (scene) scene.add(group);
      return group;
    },

    animateCharacter: function(characterGroup, state, dt) {
      if (!characterGroup || !characterGroup.userData) return;
      var limbs = characterGroup.userData.limbs;
      if (!limbs) return;
      var stepDt = Math.min(0.05, Math.max(0.001, typeof dt === 'number' ? dt : 0.016));
      var t = (characterGroup.userData.__animTime || 0) + stepDt;
      characterGroup.userData.__animTime = t;
      var mode = String(state || 'idle').toLowerCase().trim();
      var lerpRate = 1 - Math.exp(-14 * stepDt);
      var baseTY = typeof characterGroup.userData.torsoBaseY === 'number' ? characterGroup.userData.torsoBaseY : 1.15;
      var baseHY = typeof characterGroup.userData.headBaseY === 'number' ? characterGroup.userData.headBaseY : 1.92;

      var laX = 0, raX = 0, llX = 0, rlX = 0, torsoX = 0, torsoY = baseTY, headY = baseHY;
      if (mode === 'walk' || mode === 'run') {
        var freq = mode === 'run' ? 12 : 7;
        var amp = mode === 'run' ? 0.85 : 0.48;
        var swing = Math.sin(t * freq) * amp;
        var bob = Math.abs(Math.cos(t * freq)) * (mode === 'run' ? 0.07 : 0.035);
        laX = swing; raX = -swing;
        llX = -swing * 1.05; rlX = swing * 1.05;
        torsoX = mode === 'run' ? 0.14 : 0.05;
        torsoY = baseTY + bob; headY = baseHY + bob;
      } else if (mode === 'kick') {
        laX = -0.65; raX = 0.75;
        llX = 0.25; rlX = -1.25;
        torsoX = -0.1;
      } else if (mode === 'attack' || mode === 'hit' || mode === 'punch') {
        laX = 0.45; raX = -1.45 + Math.sin(t * 16) * 0.35;
        llX = -0.35; rlX = 0.35; torsoX = 0.25;
      } else if (mode === 'jump' || mode === 'air') {
        laX = -2.1; raX = -2.1; llX = 0.42; rlX = -0.5; torsoX = -0.08;
      } else {
        var breath = Math.sin(t * 2.4) * 0.025;
        laX = Math.sin(t * 1.6) * 0.05; raX = -Math.sin(t * 1.6) * 0.05;
        torsoY = baseTY + breath; headY = baseHY + breath * 1.1;
      }

      if (limbs.leftArm && limbs.leftArm.rotation) limbs.leftArm.rotation.x += (laX - limbs.leftArm.rotation.x) * lerpRate;
      if (limbs.rightArm && limbs.rightArm.rotation) limbs.rightArm.rotation.x += (raX - limbs.rightArm.rotation.x) * lerpRate;
      if (limbs.leftLeg && limbs.leftLeg.rotation) limbs.leftLeg.rotation.x += (llX - limbs.leftLeg.rotation.x) * lerpRate;
      if (limbs.rightLeg && limbs.rightLeg.rotation) limbs.rightLeg.rotation.x += (rlX - limbs.rightLeg.rotation.x) * lerpRate;
      if (limbs.torso) {
        if (limbs.torso.rotation) limbs.torso.rotation.x += (torsoX - limbs.torso.rotation.x) * lerpRate;
        if (limbs.torso.position) limbs.torso.position.y += (torsoY - limbs.torso.position.y) * lerpRate;
      }
      if (limbs.head && limbs.head.position) limbs.head.position.y += (headY - limbs.head.position.y) * lerpRate;
    },

    setSkybox: function(presetOrScene, maybePreset, maybeOpts) {
      var T = getT();
      var scene = null, preset = 'cyberpunk', opts = {};
      if (presetOrScene && typeof presetOrScene === 'object' && presetOrScene.isScene) {
        scene = presetOrScene;
        if (typeof maybePreset === 'string') preset = maybePreset;
        else if (maybePreset && typeof maybePreset === 'object') opts = maybePreset;
        if (maybeOpts && typeof maybeOpts === 'object') opts = maybeOpts;
      } else if (typeof presetOrScene === 'string') {
        preset = presetOrScene;
        if (maybePreset && typeof maybePreset === 'object' && maybePreset.isScene) {
          scene = maybePreset;
          if (maybeOpts && typeof maybeOpts === 'object') opts = maybeOpts;
        } else if (maybePreset && typeof maybePreset === 'object') opts = maybePreset;
      } else if (presetOrScene && typeof presetOrScene === 'object') {
        opts = presetOrScene;
        if (typeof opts.preset === 'string') preset = opts.preset;
      }

      if (!scene && opts.scene && opts.scene.isScene) scene = opts.scene;
      if (!scene && window.scene && window.scene.isScene) scene = window.scene;
      if (!scene && window.__ENDLOCK_LAST_SCENE__ && window.__ENDLOCK_LAST_SCENE__.isScene) scene = window.__ENDLOCK_LAST_SCENE__;

      var pal = window.TextureHelper.getPalette(preset);
      var key = pal.name;
      try {
        if (document.body) {
          document.body.style.background = 'linear-gradient(180deg,' + pal.skyTop + ' 0%,' + pal.skyMid + ' 55%,' + pal.skyHorizon + ' 100%)';
        }
      } catch (e) {}

      installGlobalRenderHook();
      if (!T || !scene) {
        window.__ENDLOCK_PENDING_SKYBOX__ = { preset: key, opts: opts };
        return null;
      }

      try {
        var c = document.createElement('canvas');
        c.width = 512; c.height = 256;
        var ctx = c.getContext('2d');
        if (ctx) {
          var grad = ctx.createLinearGradient(0, 0, 0, c.height);
          grad.addColorStop(0, pal.skyTop);
          grad.addColorStop(0.42, pal.skyMid);
          grad.addColorStop(0.72, pal.skyLow);
          grad.addColorStop(1, pal.skyHorizon);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, c.width, c.height);
          if (pal.stars) {
            for (var sIdx = 0; sIdx < 200; sIdx++) {
              var sx = Math.abs((Math.sin(sIdx * 12.9898) * 43758.5453) % 1) * c.width;
              var sy = Math.abs((Math.sin(sIdx * 78.233) * 43758.5453) % 1) * (c.height * 0.58);
              var sr = (sIdx % 5 === 0) ? 1.8 : 1.0;
              ctx.fillStyle = sIdx % 7 === 0 ? 'rgba(186,230,253,0.9)' : 'rgba(255,255,255,0.82)';
              ctx.fillRect(sx, sy, sr, sr);
            }
          }
        }
        var skyTex = new T.CanvasTexture(c);
        applySRGB(skyTex, T);
        skyTex.needsUpdate = true;
        scene.userData = scene.userData || {};
        if (scene.userData.__endlockSkyboxMesh) {
          try { scene.remove(scene.userData.__endlockSkyboxMesh); } catch (e) {}
        }
        var radius = typeof opts.radius === 'number' ? opts.radius : 480;
        var skyMesh = new T.Mesh(
          new T.SphereGeometry(radius, 32, 20),
          new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, depthWrite: false, fog: false })
        );
        skyMesh.name = 'SkyboxDome';
        skyMesh.renderOrder = -10;
        scene.add(skyMesh);
        scene.userData.__endlockSkyboxMesh = skyMesh;
        scene.userData.__endlockPalette = key;
        scene.background = new T.Color(pal.fog);
        var density = typeof opts.fogDensity === 'number' ? opts.fogDensity : pal.fogDensity;
        scene.fog = new T.FogExp2(pal.fog, density);

        if (window.EffectsHelper && typeof window.EffectsHelper.applyStudioLighting === 'function') {
          window.EffectsHelper.applyStudioLighting(scene, window.__ENDLOCK_LAST_RENDERER__, { palette: key, keepFog: true });
        }
        return skyMesh;
      } catch (e) {
        return null;
      }
    }
  };

  // -------------------------------------------------------------------------
  // 2b) window.SoundHelper (Zero-Asset Web Audio Synthesizer)
  // -------------------------------------------------------------------------
  window.SoundHelper = (function() {
    var _ctx = null;
    var _muted = false;

    function getCtx() {
      try {
        if (window.ProAudioEngine) return null;
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        if (!_ctx) _ctx = new Ctx();
        if (_ctx.state === 'suspended' && typeof _ctx.resume === 'function') {
          _ctx.resume().catch(function() {});
        }
        return _ctx;
      } catch (e) {
        return null;
      }
    }

    function unlockAudio() {
      if (window.ProAudioEngine) return;
      getCtx();
    }
    try {
      window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
      window.addEventListener('keydown', unlockAudio, { once: true, passive: true });
    } catch (e) {}

    function playTone(ctx, type, startFreq, endFreq, duration, vol, delay) {
      var now = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
      if (endFreq && endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol || 0.16, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function playNoise(ctx, duration, filterFreq, vol) {
      var now = ctx.currentTime;
      var sampleRate = ctx.sampleRate || 44100;
      var length = Math.max(256, Math.floor(sampleRate * duration));
      var buffer = ctx.createBuffer(1, length, sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 1.4);
      }
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq || 900, now);
      filter.frequency.exponentialRampToValueAtTime(110, now + duration);
      var gain = ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    return {
      setMuted: function(muted) {
        _muted = Boolean(muted);
        if (window.ProAudioEngine && typeof window.ProAudioEngine.setMuted === 'function') {
          return window.ProAudioEngine.setMuted(_muted);
        }
        return _muted;
      },
      isMuted: function() {
        if (window.ProAudioEngine && typeof window.ProAudioEngine.isMuted === 'function') {
          return window.ProAudioEngine.isMuted();
        }
        return _muted;
      },
      play: function(name, opts) {
        if (window.ProAudioEngine && typeof window.ProAudioEngine.play === 'function') {
          return window.ProAudioEngine.play(name, opts);
        }
        if (_muted) return false;
        try {
          var ctx = getCtx();
          if (!ctx) return false;
          var key = String(name || 'coin').toLowerCase().trim();
          var vol = opts && typeof opts.volume === 'number' ? Math.max(0.01, Math.min(0.6, opts.volume)) : 0.18;

          if (key === 'laser' || key === 'shoot' || key === 'fire') {
            playTone(ctx, 'sawtooth', 920, 210, 0.13, vol * 0.8, 0);
            playTone(ctx, 'triangle', 680, 160, 0.11, vol * 0.6, 0.01);
          } else if (key === 'explosion' || key === 'boom' || key === 'blast') {
            playNoise(ctx, 0.42, 1100, vol * 1.35);
            playTone(ctx, 'sine', 120, 32, 0.36, vol * 1.1, 0);
          } else if (key === 'coin' || key === 'pickup' || key === 'collect') {
            playTone(ctx, 'sine', 987.77, 987.77, 0.08, vol * 0.85, 0);
            playTone(ctx, 'sine', 1318.51, 1318.51, 0.18, vol * 0.9, 0.075);
          } else if (key === 'jump' || key === 'hop' || key === 'boost') {
            playTone(ctx, 'triangle', 220, 620, 0.16, vol * 0.9, 0);
          } else if (key === 'hit' || key === 'damage' || key === 'hurt') {
            playTone(ctx, 'square', 175, 55, 0.12, vol * 0.85, 0);
            playNoise(ctx, 0.1, 700, vol * 0.7);
          } else if (key === 'win' || key === 'victory' || key === 'levelup') {
            playTone(ctx, 'triangle', 523.25, 523.25, 0.13, vol * 0.8, 0);
            playTone(ctx, 'triangle', 659.25, 659.25, 0.13, vol * 0.85, 0.1);
            playTone(ctx, 'triangle', 783.99, 783.99, 0.14, vol * 0.9, 0.2);
            playTone(ctx, 'sine', 1046.5, 1046.5, 0.3, vol, 0.3);
          } else {
            playTone(ctx, 'sine', 520, 680, 0.1, vol * 0.75, 0);
          }
          return true;
        } catch (e) {
          return false;
        }
      }
    };
  })();

  // -------------------------------------------------------------------------
  // 3) window.EffectsHelper (addBloom, spawnParticles)
  // -------------------------------------------------------------------------
  window.EffectsHelper = {
    applyStudioLighting: function(sceneOrRenderer, rendererOrOpts, maybeOpts) {
      var T = getT();
      var scene = null, renderer = null, cfg = {};
      if (sceneOrRenderer && sceneOrRenderer.isScene) {
        scene = sceneOrRenderer;
        if (rendererOrOpts && rendererOrOpts.domElement) {
          renderer = rendererOrOpts;
          cfg = (maybeOpts && typeof maybeOpts === 'object') ? maybeOpts : {};
        } else if (typeof rendererOrOpts === 'string') {
          cfg = { palette: rendererOrOpts };
        } else if (rendererOrOpts && typeof rendererOrOpts === 'object') {
          cfg = rendererOrOpts;
        }
      } else if (sceneOrRenderer && sceneOrRenderer.domElement) {
        renderer = sceneOrRenderer;
        if (rendererOrOpts && rendererOrOpts.isScene) scene = rendererOrOpts;
        cfg = (maybeOpts && typeof maybeOpts === 'object') ? maybeOpts : {};
      } else if (sceneOrRenderer && typeof sceneOrRenderer === 'object') {
        cfg = sceneOrRenderer;
      }
      if (!scene && cfg.scene && cfg.scene.isScene) scene = cfg.scene;
      if (!scene && window.__ENDLOCK_LAST_SCENE__ && window.__ENDLOCK_LAST_SCENE__.isScene) scene = window.__ENDLOCK_LAST_SCENE__;
      if (!renderer && cfg.renderer && cfg.renderer.domElement) renderer = cfg.renderer;
      if (!renderer && window.__ENDLOCK_LAST_RENDERER__) renderer = window.__ENDLOCK_LAST_RENDERER__;

      var pal = window.TextureHelper.getPalette(cfg.palette || (scene && scene.userData && scene.userData.__endlockPalette) || 'twilight');
      var softGl = isSoftwareWebGL();
      installGlobalRenderHook();

      try {
        if (renderer && T) {
          window.__ENDLOCK_LAST_RENDERER__ = renderer;
          if (T.ACESFilmicToneMapping) renderer.toneMapping = T.ACESFilmicToneMapping;
          renderer.toneMappingExposure = typeof cfg.exposure === 'number' ? cfg.exposure : 1.1;
          if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;
          if (renderer.shadowMap) {
            renderer.shadowMap.enabled = !softGl;
            if (T.PCFSoftShadowMap) renderer.shadowMap.type = T.PCFSoftShadowMap;
          }
          if (typeof renderer.setPixelRatio === 'function') {
            renderer.setPixelRatio(softGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
          }
          renderer.__endlockRendererGraded__ = true;
        }

        if (!scene || !T) return { palette: pal };
        scene.userData = scene.userData || {};

        if (Array.isArray(scene.children)) {
          for (var i = scene.children.length - 1; i >= 0; i--) {
            var ch = scene.children[i];
            if (ch && ((ch.userData && ch.userData.__endlockStudioLight) || ch.name === 'SkyboxHemiLight' || ch.name === 'SkyboxSunLight')) {
              scene.remove(ch);
            }
          }
        }

        var hemiLight = new T.HemisphereLight(pal.hemiSky, pal.hemiGround, typeof cfg.hemiIntensity === 'number' ? cfg.hemiIntensity : pal.hemiIntensity);
        hemiLight.name = 'StudioHemiFill';
        hemiLight.userData = { __endlockStudioLight: true };
        scene.add(hemiLight);

        var keyLight = new T.DirectionalLight(pal.keyLight, typeof cfg.keyIntensity === 'number' ? cfg.keyIntensity : pal.keyIntensity);
        keyLight.name = 'StudioKeyLight';
        keyLight.userData = { __endlockStudioLight: true };
        var kp = cfg.keyPos || [36, 58, 32];
        keyLight.position.set(kp[0], kp[1], kp[2]);
        keyLight.castShadow = !softGl;
        if (keyLight.shadow) {
          var mapSz = softGl ? 512 : (cfg.highResShadows ? 2048 : 1024);
          if (keyLight.shadow.mapSize && keyLight.shadow.mapSize.set) keyLight.shadow.mapSize.set(mapSz, mapSz);
          keyLight.shadow.bias = -0.0005;
          if ('normalBias' in keyLight.shadow) keyLight.shadow.normalBias = 0.02;
          var sb = typeof cfg.shadowBounds === 'number' ? cfg.shadowBounds : 58;
          if (keyLight.shadow.camera) {
            keyLight.shadow.camera.left = -sb;
            keyLight.shadow.camera.right = sb;
            keyLight.shadow.camera.top = sb;
            keyLight.shadow.camera.bottom = -sb;
            keyLight.shadow.camera.near = 2;
            keyLight.shadow.camera.far = 220;
            if (typeof keyLight.shadow.camera.updateProjectionMatrix === 'function') keyLight.shadow.camera.updateProjectionMatrix();
          }
        }
        scene.add(keyLight);

        var rimLight = new T.DirectionalLight(pal.rimLight, typeof cfg.rimIntensity === 'number' ? cfg.rimIntensity : pal.rimIntensity);
        rimLight.name = 'StudioRimLight';
        rimLight.userData = { __endlockStudioLight: true };
        rimLight.position.set(-38, 28, -36);
        rimLight.castShadow = false;
        scene.add(rimLight);

        if (!(cfg.keepFog && scene.fog) && T.FogExp2) {
          var density = typeof cfg.fogDensity === 'number' ? cfg.fogDensity : pal.fogDensity;
          scene.fog = new T.FogExp2(pal.fog, density);
        }
        scene.userData.__endlockStudioLightingApplied__ = true;
        scene.userData.__endlockPalette = pal.name;
        return { palette: pal, keyLight: keyLight, hemiLight: hemiLight, rimLight: rimLight };
      } catch (e) {
        return { palette: pal };
      }
    },

    addBloom: function(rendererOrScene, sceneOrOpts, camera, opts) {
      var renderer = rendererOrScene && rendererOrScene.domElement ? rendererOrScene : null;
      var scene = renderer ? sceneOrOpts : rendererOrScene;
      var cfg = opts || (!renderer ? sceneOrOpts : {}) || {};
      try {
        if (scene && (!scene.userData || !scene.userData.__endlockStudioLightingApplied__)) {
          this.applyStudioLighting(scene, renderer, { exposure: typeof cfg.exposure === 'number' ? cfg.exposure : 1.16, keepFog: true });
        } else if (renderer && typeof cfg.exposure === 'number') {
          renderer.toneMappingExposure = cfg.exposure;
        }
      } catch (e) {}
      return {
        render: function() {
          if (renderer && scene && camera && typeof renderer.render === 'function') {
            renderer.render(scene, camera);
          }
        },
        setStrength: function() {},
        dispose: function() {}
      };
    },

    spawnParticles: function(sceneOrPos, posOrOpts, maybeOpts) {
      var T = getT();
      var isThreeScene = sceneOrPos && typeof sceneOrPos.add === 'function' && T;
      if (isThreeScene) {
        var scene = sceneOrPos;
        var pos = posOrOpts || { x: 0, y: 0, z: 0 };
        var opts = maybeOpts || {};
        var count = Math.min(40, opts.count || 16);
        var color = opts.color || 0x38bdf8;
        var speed = typeof opts.speed === 'number' ? opts.speed : 6;
        var size = typeof opts.size === 'number' ? opts.size : 0.16;
        var lifeMs = typeof opts.life === 'number' ? opts.life : 550;
        var gravity = typeof opts.gravity === 'number' ? opts.gravity : -12;

        var geo = new T.BoxGeometry(size, size, size);
        var mat = new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 1 });
        var particles = [];
        for (var i = 0; i < count; i++) {
          var m = new T.Mesh(geo, mat.clone());
          m.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
          var theta = Math.random() * Math.PI * 2;
          var phi = Math.random() * Math.PI;
          var spd = (0.35 + Math.random() * 0.85) * speed;
          particles.push({
            mesh: m,
            vx: Math.sin(phi) * Math.cos(theta) * spd,
            vy: Math.abs(Math.cos(phi)) * spd + 1.5,
            vz: Math.sin(phi) * Math.sin(theta) * spd
          });
          scene.add(m);
        }
        var start = performance.now();
        var lastT = start;
        function step(now) {
          var dt = Math.min(0.05, (now - lastT) / 1000);
          lastT = now;
          var age = now - start;
          var ratio = Math.min(1, age / lifeMs);
          for (var j = 0; j < particles.length; j++) {
            var p = particles[j];
            p.vy += gravity * dt;
            p.mesh.position.x += p.vx * dt;
            p.mesh.position.y += p.vy * dt;
            p.mesh.position.z += p.vz * dt;
            p.mesh.scale.setScalar(Math.max(0.01, 1 - ratio));
            if (p.mesh.material) p.mesh.material.opacity = 1 - ratio;
          }
          if (ratio < 1) {
            window.requestAnimationFrame(step);
          } else {
            for (var k = 0; k < particles.length; k++) {
              scene.remove(particles[k].mesh);
              if (particles[k].mesh.material) particles[k].mesh.material.dispose();
            }
            geo.dispose();
          }
        }
        window.requestAnimationFrame(step);
        return;
      }

      // 2D DOM / screen particle burst fallback
      var screenPos = (sceneOrPos && typeof sceneOrPos.x === 'number') ? sceneOrPos : (posOrOpts || { x: window.innerWidth / 2, y: window.innerHeight / 2 });
      var domOpts = (sceneOrPos && typeof sceneOrPos.x === 'number') ? (posOrOpts || {}) : (maybeOpts || {});
      var pCount = Math.min(28, domOpts.count || 12);
      var pColor = typeof domOpts.color === 'number' ? '#' + domOpts.color.toString(16).padStart(6, '0') : (domOpts.color || '#38bdf8');
      for (var d = 0; d < pCount; d++) {
        var dot = document.createElement('div');
        var ang = (Math.PI * 2 * d) / pCount + Math.random() * 0.4;
        var dist = 28 + Math.random() * 54;
        dot.style.cssText = 'position:fixed;left:' + (screenPos.x || 0) + 'px;top:' + (screenPos.y || 0) + 'px;width:6px;height:6px;border-radius:9999px;background:' + pColor + ';pointer-events:none;z-index:9999;transition:transform 420ms cubic-bezier(0.16,1,0.3,1),opacity 420ms ease;transform:translate(-50%,-50%) scale(1);opacity:1;';
        document.body.appendChild(dot);
        (function(el, dx, dy){
          origRAF(function(){
            el.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(0.2)';
            el.style.opacity = '0';
          });
          setTimeout(function(){ if (el.parentNode) el.parentNode.removeChild(el); }, 450);
        })(dot, Math.cos(ang) * dist, Math.sin(ang) * dist);
      }
    }
  };

  // -------------------------------------------------------------------------
  // 4) window.JuiceHelper (shake, hitStop, squash, floatingText)
  // -------------------------------------------------------------------------
  var activeShakeTimer = 0;
  window.JuiceHelper = {
    shake: function(intensity, durationMs, target) {
      var amt = typeof intensity === 'number' ? intensity : 8;
      var dur = typeof durationMs === 'number' ? durationMs : 220;
      if (target && target.position && typeof target.position.x === 'number') {
        var baseX = target.position.x;
        var baseY = target.position.y;
        var start = performance.now();
        function shakeObj(now) {
          var p = (now - start) / dur;
          if (p >= 1) {
            target.position.x = baseX;
            target.position.y = baseY;
            return;
          }
          var mag = amt * 0.03 * (1 - p);
          target.position.x = baseX + (Math.random() - 0.5) * 2 * mag;
          target.position.y = baseY + (Math.random() - 0.5) * 2 * mag;
          origRAF(shakeObj);
        }
        origRAF(shakeObj);
        return;
      }

      var el = document.querySelector('canvas') || document.getElementById('game-container') || document.body;
      if (!el) return;
      if (activeShakeTimer) clearTimeout(activeShakeTimer);
      var t0 = performance.now();
      function tickShake(now) {
        var progress = (now - t0) / dur;
        if (progress >= 1) {
          el.style.transform = '';
          return;
        }
        var fade = 1 - progress;
        var dx = (Math.random() - 0.5) * 2 * amt * fade;
        var dy = (Math.random() - 0.5) * 2 * amt * fade;
        el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
        origRAF(tickShake);
      }
      origRAF(tickShake);
    },

    hitStop: function(ms, onResume) {
      var dur = Math.max(16, Math.min(500, typeof ms === 'number' ? ms : 65));
      window.__ENDLOCK_HITSTOP_UNTIL__ = performance.now() + dur;
      if (typeof onResume === 'function') {
        setTimeout(onResume, dur);
      }
    },

    isFrozen: function() {
      return Boolean(window.__ENDLOCK_HITSTOP_UNTIL__ && performance.now() < window.__ENDLOCK_HITSTOP_UNTIL__);
    },

    squash: function(meshOrEl, opts) {
      if (!meshOrEl) return;
      opts = opts || {};
      var dur = opts.duration || 220;
      if (meshOrEl.scale && typeof meshOrEl.scale.set === 'function') {
        var origX = meshOrEl.scale.x || 1;
        var origY = meshOrEl.scale.y || 1;
        var origZ = meshOrEl.scale.z || 1;
        var t0 = performance.now();
        function anim3d(now) {
          var p = Math.min(1, (now - t0) / dur);
          var ease = Math.sin(p * Math.PI);
          meshOrEl.scale.set(
            origX * (1 + 0.28 * ease),
            origY * (1 - 0.28 * ease),
            origZ * (1 + 0.28 * ease)
          );
          if (p < 1) {
            origRAF(anim3d);
          } else {
            meshOrEl.scale.set(origX, origY, origZ);
          }
        }
        origRAF(anim3d);
      } else if (meshOrEl.style) {
        meshOrEl.style.transition = 'transform ' + dur + 'ms cubic-bezier(0.16, 1, 0.3, 1)';
        meshOrEl.style.transform = 'scale(1.22, 0.8)';
        setTimeout(function() {
          meshOrEl.style.transform = 'scale(1, 1)';
        }, Math.round(dur * 0.45));
      }
    },

    floatingText: function(text, pos, opts) {
      opts = opts || {};
      var sx = window.innerWidth * 0.5;
      var sy = window.innerHeight * 0.4;
      if (pos) {
        if (typeof pos.z === 'number' && opts.camera && typeof pos.clone === 'function') {
          var projected = pos.clone().project(opts.camera);
          sx = (projected.x * 0.5 + 0.5) * window.innerWidth;
          sy = (-projected.y * 0.5 + 0.5) * window.innerHeight;
        } else if (typeof pos.x === 'number' && typeof pos.y === 'number') {
          sx = pos.x;
          sy = pos.y;
        }
      }
      var el = document.createElement('div');
      el.textContent = String(text);
      el.style.cssText = [
        'position:fixed',
        'left:' + Math.round(sx) + 'px',
        'top:' + Math.round(sy) + 'px',
        'transform:translate(-50%,-50%) scale(0.9)',
        'pointer-events:none',
        'z-index:9998',
        'font-family:Inter,system-ui,sans-serif',
        'font-weight:800',
        'font-size:' + (opts.fontSize || '18px'),
        'color:' + (opts.color || '#fef08a'),
        'text-shadow:0 2px 10px rgba(0,0,0,0.65)',
        'transition:transform 680ms cubic-bezier(0.16,1,0.3,1),opacity 680ms ease',
        'opacity:1',
        'white-space:nowrap'
      ].join(';');
      document.body.appendChild(el);
      origRAF(function() {
        el.style.transform = 'translate(-50%, calc(-50% - 46px)) scale(1.08)';
        el.style.opacity = '0';
      });
      setTimeout(function() {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 720);
    }
  };

  // -------------------------------------------------------------------------
  // 5) window.ControlHelper (Smooth dt Velocity WASD + Orbit/Zoom + Chase Lerp + Touch)
  // -------------------------------------------------------------------------
  function createControllerBase(camera, target, mode, opts) {
    opts = opts || {};
    var keys = {};
    var yaw = typeof opts.yaw === 'number' ? opts.yaw : 0;
    var pitch = typeof opts.pitch === 'number' ? opts.pitch : (mode === 'third' ? 0.38 : 0);
    var speed = typeof opts.speed === 'number' ? opts.speed : 12;
    var accel = typeof opts.acceleration === 'number' ? opts.acceleration : 14;
    var distance = typeof opts.distance === 'number' ? opts.distance : 9.5;
    var targetDistance = distance;
    var minDistance = typeof opts.minDistance === 'number' ? opts.minDistance : 4;
    var maxDistance = typeof opts.maxDistance === 'number' ? opts.maxDistance : 26;
    var heightOffset = typeof opts.height === 'number' ? opts.height : (mode === 'third' ? 3.5 : 1.7);
    var lookAtHeight = typeof opts.lookAtHeight === 'number' ? opts.lookAtHeight : 1.1;
    var camSmooth = typeof opts.cameraSmooth === 'number' ? opts.cameraSmooth : 10;
    var sensitivity = typeof opts.sensitivity === 'number' ? opts.sensitivity : 0.0045;
    var orbitSpeed = typeof opts.orbitSpeed === 'number' ? opts.orbitSpeed : 2.1;
    var velX = 0, velZ = 0;
    var joyVec = { x: 0, y: 0 };
    var isDragging = false;
    var lastMouseX = 0, lastMouseY = 0;
    var destroyed = false;
    var manualUpdateUsed = false;

    function normalizeAngleDelta(a) {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    }

    function onKeyDown(e) {
      var activeTag = document.activeElement && document.activeElement.tagName ? String(document.activeElement.tagName).toUpperCase() : '';
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      var code = e.code || e.key;
      keys[code] = true;
      keys[String(e.key || '').toLowerCase()] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(code) !== -1) {
        e.preventDefault();
      }
    }
    function onKeyUp(e) {
      var code = e.code || e.key;
      keys[code] = false;
      keys[String(e.key || '').toLowerCase()] = false;
    }
    function onPointerDown(e) {
      if (window.__ENDLOCK_INSPECT_3D__) return;
      if (e.target && e.target.closest && e.target.closest('[data-endlock-joystick], button, input, select, a, [role="button"]')) return;
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    }
    function onPointerMove(e) {
      if (window.__ENDLOCK_INSPECT_3D__) return;
      if (document.pointerLockElement) {
        yaw -= (e.movementX || 0) * sensitivity;
        pitch = Math.max(-0.95, Math.min(1.25, pitch + (e.movementY || 0) * sensitivity * (mode === 'third' ? 1 : -1)));
        return;
      }
      if (!isDragging) return;
      var dx = e.clientX - lastMouseX;
      var dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      yaw -= dx * sensitivity;
      pitch = Math.max(-0.95, Math.min(1.25, pitch + dy * sensitivity * (mode === 'third' ? 1 : -1)));
    }
    function onPointerUp() {
      isDragging = false;
    }
    function onWheel(e) {
      if (window.__ENDLOCK_INSPECT_3D__ || mode !== 'third') return;
      targetDistance = Math.max(minDistance, Math.min(maxDistance, targetDistance + e.deltaY * 0.01));
    }
    function onContextMenu(e) {
      if (e.target && e.target.tagName === 'CANVAS') {
        e.preventDefault();
      }
    }

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('contextmenu', onContextMenu);

    // Mobile Touch Joystick (shown on touch devices or when opts.showJoystick !== false on touch)
    var joyRoot = null;
    var isTouchCapable = ('ontouchstart' in window) || (navigator && navigator.maxTouchPoints > 0);
    if (opts.showJoystick === true || (opts.showJoystick !== false && isTouchCapable)) {
      joyRoot = document.createElement('div');
      joyRoot.setAttribute('data-endlock-joystick', 'true');
      joyRoot.style.cssText = 'position:fixed;bottom:22px;left:22px;width:108px;height:108px;border-radius:9999px;background:rgba(15,23,42,0.45);border:1px solid rgba(255,255,255,0.25);backdrop-filter:blur(8px);z-index:50;touch-action:none;user-select:none;display:flex;align-items:center;justify-content:center;';
      var knob = document.createElement('div');
      knob.style.cssText = 'width:44px;height:44px;border-radius:9999px;background:rgba(99,102,241,0.85);border:2px solid rgba(255,255,255,0.6);box-shadow:0 4px 12px rgba(0,0,0,0.35);pointer-events:none;transform:translate(0px,0px);';
      joyRoot.appendChild(knob);

      var joyActive = false;
      function updateJoy(clientX, clientY) {
        var rect = joyRoot.getBoundingClientRect();
        var cx = rect.left + rect.width / 2;
        var cy = rect.top + rect.height / 2;
        var maxR = rect.width * 0.36;
        var dx = clientX - cx;
        var dy = clientY - cy;
        var len = Math.sqrt(dx * dx + dy * dy);
        if (len > maxR) {
          dx = (dx / len) * maxR;
          dy = (dy / len) * maxR;
        }
        knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
        joyVec.x = dx / maxR;
        joyVec.y = dy / maxR;
      }
      joyRoot.addEventListener('pointerdown', function(e) {
        e.stopPropagation();
        e.preventDefault();
        joyActive = true;
        updateJoy(e.clientX, e.clientY);
      });
      window.addEventListener('pointermove', function(e) {
        if (!joyActive) return;
        updateJoy(e.clientX, e.clientY);
      });
      function resetJoy() {
        joyActive = false;
        joyVec.x = 0;
        joyVec.y = 0;
        knob.style.transform = 'translate(0px,0px)';
      }
      window.addEventListener('pointerup', resetJoy);
      window.addEventListener('pointercancel', resetJoy);
      document.body.appendChild(joyRoot);
    }

    function getInput() {
      var forward = (keys['KeyW'] || keys['ArrowUp'] || keys['w'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] || keys['s'] ? 1 : 0) - joyVec.y;
      var right = (keys['KeyD'] || keys['ArrowRight'] || keys['d'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] || keys['a'] ? 1 : 0) + joyVec.x;
      var orbit = (keys['KeyQ'] || keys['q'] ? 1 : 0) - (keys['KeyE'] || keys['e'] ? 1 : 0);
      var jump = Boolean(keys['Space'] || keys[' ']);
      return {
        forward: Math.max(-1, Math.min(1, forward)),
        right: Math.max(-1, Math.min(1, right)),
        orbit: orbit,
        jump: jump,
        yaw: yaw,
        pitch: pitch
      };
    }

    function applyStep(dt) {
      if (destroyed) return;
      var clampedDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
      var inp = getInput();

      // Smooth Q / E keyboard camera orbit + mouse-wheel zoom damping
      if (inp.orbit !== 0) {
        yaw += inp.orbit * orbitSpeed * clampedDt;
      }
      distance += (targetDistance - distance) * (1 - Math.exp(-12 * clampedDt));

      var sinY = Math.sin(yaw);
      var cosY = Math.cos(yaw);
      var dirX = (-sinY * inp.forward + cosY * inp.right);
      var dirZ = (-cosY * inp.forward - sinY * inp.right);
      var mag = Math.sqrt(dirX * dirX + dirZ * dirZ);
      if (mag > 1) { dirX /= mag; dirZ /= mag; }

      // Smooth delta-time velocity + exponential acceleration/damping
      var targetVx = dirX * speed;
      var targetVz = dirZ * speed;
      var moveFactor = 1 - Math.exp(-accel * clampedDt);
      velX += (targetVx - velX) * moveFactor;
      velZ += (targetVz - velZ) * moveFactor;

      var anchor = target || camera;
      if (anchor && anchor.position) {
        anchor.position.x += velX * clampedDt;
        anchor.position.z += velZ * clampedDt;
        if (typeof opts.bounds === 'number' && opts.bounds > 0) {
          anchor.position.x = Math.max(-opts.bounds, Math.min(opts.bounds, anchor.position.x));
          anchor.position.z = Math.max(-opts.bounds, Math.min(opts.bounds, anchor.position.z));
        }
      }

      if (mode === 'third' && target && target.position && camera && camera.position) {
        var speedSq = velX * velX + velZ * velZ;
        if (speedSq > 0.15 && target.rotation) {
          var targetHeading = Math.atan2(velX, velZ);
          var diff = normalizeAngleDelta(targetHeading - target.rotation.y);
          target.rotation.y += diff * (1 - Math.exp(-12 * clampedDt));
        }
        var camX = target.position.x + Math.sin(yaw) * Math.cos(pitch) * distance;
        var camY = target.position.y + heightOffset + Math.sin(pitch) * distance * 0.65;
        var camZ = target.position.z + Math.cos(yaw) * Math.cos(pitch) * distance;
        var camLerp = 1 - Math.exp(-camSmooth * clampedDt);
        camera.position.x += (camX - camera.position.x) * camLerp;
        camera.position.y += (camY - camera.position.y) * camLerp;
        camera.position.z += (camZ - camera.position.z) * camLerp;
        if (typeof camera.lookAt === 'function') {
          camera.lookAt(target.position.x, target.position.y + lookAtHeight, target.position.z);
        }
      } else if (mode === 'first' && camera && camera.position) {
        if (target && target.position) {
          camera.position.set(target.position.x, target.position.y + heightOffset, target.position.z);
        }
        if (camera.rotation) {
          camera.rotation.order = 'YXZ';
          camera.rotation.y = yaw;
          camera.rotation.x = pitch;
        }
      }
    }

    var lastAutoT = performance.now();
    function autoTick(now) {
      if (destroyed) return;
      var dt = (now - lastAutoT) / 1000;
      lastAutoT = now;
      if (!manualUpdateUsed && !watchdogPaused) {
        applyStep(dt);
      }
      origRAF(autoTick);
    }
    if (opts.autoUpdate !== false) {
      origRAF(autoTick);
    }

    return {
      update: function(dt) {
        manualUpdateUsed = true;
        applyStep(dt);
      },
      getInput: getInput,
      getYaw: function() { return yaw; },
      getPitch: function() { return pitch; },
      getDistance: function() { return distance; },
      setZoom: function(nextDist) {
        if (typeof nextDist === 'number') {
          targetDistance = Math.max(minDistance, Math.min(maxDistance, nextDist));
        }
      },
      getVelocity: function() { return { x: velX, z: velZ }; },
      get isMoving() { return (velX * velX + velZ * velZ) > 0.25; },
      setPosition: function(x, y, z) {
        var anchor = target || camera;
        if (anchor && anchor.position) anchor.position.set(x, y, z);
      },
      destroy: function() {
        destroyed = true;
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('wheel', onWheel);
        window.removeEventListener('contextmenu', onContextMenu);
        if (joyRoot && joyRoot.parentNode) joyRoot.parentNode.removeChild(joyRoot);
      }
    };
  }

  window.ControlHelper = {
    attachThirdPerson: function(camera, targetMesh, opts) {
      if (camera && !camera.isCamera && targetMesh && targetMesh.isCamera) {
        var tmp = camera;
        camera = targetMesh;
        targetMesh = tmp;
      }
      return createControllerBase(camera, targetMesh, 'third', opts);
    },
    attachFirstPerson: function(camera, playerObj, opts) {
      if (camera && !camera.isCamera && playerObj && playerObj.isCamera) {
        var tmp = camera;
        camera = playerObj;
        playerObj = tmp;
      }
      return createControllerBase(camera, playerObj, 'first', opts);
    }
  };

  // -------------------------------------------------------------------------
  // 6) window.GameHelper (setScore, setHealth, gameOver, showToast)
  // -------------------------------------------------------------------------
  var hudRoot = null;
  var scoreValEl = null;
  var healthWrapEl = null;
  var healthBarEl = null;
  var healthTextEl = null;
  var currentScore = 0;

  window.__ENDLOCK_GET_METRICS__ = function() {
    var unifiedScore = typeof window.__endlockScore === 'number' && Number.isFinite(window.__endlockScore)
      ? window.__endlockScore
      : currentScore;
    return {
      fps: Math.round(currentFps),
      userRafCalls: userRafCalls,
      score: Math.max(currentScore, unifiedScore),
      watchdogPaused: watchdogPaused
    };
  };

  function ensureHud() {
    if (hudRoot) return;
    hudRoot = document.createElement('div');
    hudRoot.id = '__endlock_gamehelper_hud__';
    hudRoot.style.cssText = 'position:fixed;top:14px;left:14px;z-index:60;display:flex;flex-wrap:wrap;align-items:center;gap:10px;pointer-events:none;font-family:Inter,system-ui,sans-serif;';
    document.body.appendChild(hudRoot);
  }

  window.GameHelper = {
    _syncInternalScore: function(val) {
      currentScore = Number(val) || 0;
      if (scoreValEl) scoreValEl.textContent = String(currentScore);
    },
    setScore: function(val) {
      currentScore = Number(val) || 0;
      ensureHud();
      if (!scoreValEl) {
        var card = document.createElement('div');
        card.style.cssText = 'display:flex;align-items:center;gap:6px;padding:6px 12px;border-radius:9999px;background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.16);color:#f8fafc;font-size:13px;font-weight:700;backdrop-filter:blur(8px);box-shadow:0 4px 16px rgba(0,0,0,0.25);';
        var lbl = document.createElement('span');
        lbl.textContent = 'Score';
        lbl.style.color = '#94a3b8';
        scoreValEl = document.createElement('span');
        scoreValEl.setAttribute('data-hud', 'score');
        scoreValEl.style.fontVariantNumeric = 'tabular-nums';
        card.appendChild(lbl);
        card.appendChild(scoreValEl);
        hudRoot.appendChild(card);
      }
      scoreValEl.textContent = String(currentScore);
      if (typeof window.setScore === 'function' && window.__endlockScore !== currentScore) {
        try { window.setScore(currentScore); } catch (e) {}
      }
    },
    addScore: function(points) {
      var delta = Number(points);
      if (!Number.isFinite(delta)) return currentScore;
      var next = typeof window.addScore === 'function' ? window.addScore(delta) : (currentScore + delta);
      currentScore = next;
      if (scoreValEl) scoreValEl.textContent = String(currentScore);
      return next;
    },

    setHealth: function(hp, maxHp) {
      var maxVal = Math.max(1, Number(maxHp) || 100);
      var cur = Math.max(0, Math.min(maxVal, Number(hp) || 0));
      var pct = Math.round((cur / maxVal) * 100);
      ensureHud();
      if (!healthWrapEl) {
        healthWrapEl = document.createElement('div');
        healthWrapEl.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:9999px;background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.16);color:#f8fafc;font-size:12px;font-weight:700;backdrop-filter:blur(8px);box-shadow:0 4px 16px rgba(0,0,0,0.25);';
        var barOuter = document.createElement('div');
        barOuter.style.cssText = 'width:88px;height:8px;border-radius:9999px;background:rgba(255,255,255,0.15);overflow:hidden;';
        healthBarEl = document.createElement('div');
        healthBarEl.style.cssText = 'height:100%;width:100%;border-radius:9999px;transition:width 180ms ease,background-color 180ms ease;background:#10b981;';
        barOuter.appendChild(healthBarEl);
        healthTextEl = document.createElement('span');
        healthTextEl.style.fontVariantNumeric = 'tabular-nums';
        healthWrapEl.appendChild(barOuter);
        healthWrapEl.appendChild(healthTextEl);
        hudRoot.appendChild(healthWrapEl);
      }
      healthBarEl.style.width = pct + '%';
      healthBarEl.style.background = pct > 55 ? '#10b981' : pct > 25 ? '#f59e0b' : '#ef4444';
      healthTextEl.textContent = Math.round(cur) + ' / ' + Math.round(maxVal);
    },

    showToast: function(message, type, durationMs) {
      var dur = typeof durationMs === 'number' ? durationMs : 2600;
      var bg = type === 'error' ? 'rgba(220,38,38,0.92)' : type === 'success' ? 'rgba(5,150,105,0.92)' : 'rgba(15,23,42,0.88)';
      var toast = document.createElement('div');
      toast.textContent = String(message || '');
      toast.style.cssText = 'position:fixed;top:18px;left:50%;transform:translate(-50%,-10px);opacity:0;z-index:10000;padding:8px 16px;border-radius:9999px;background:' + bg + ';border:1px solid rgba(255,255,255,0.18);color:#fff;font-family:Inter,system-ui,sans-serif;font-size:12.5px;font-weight:600;backdrop-filter:blur(8px);box-shadow:0 10px 25px rgba(0,0,0,0.28);pointer-events:none;transition:transform 200ms ease,opacity 200ms ease;';
      document.body.appendChild(toast);
      origRAF(function() {
        toast.style.transform = 'translate(-50%,0)';
        toast.style.opacity = '1';
      });
      setTimeout(function() {
        toast.style.transform = 'translate(-50%,-8px)';
        toast.style.opacity = '0';
        setTimeout(function() {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 220);
      }, dur);
    },

    gameOver: function(opts) {
      opts = opts || {};
      var existing = document.getElementById('__endlock_gameover_modal__');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      var overlay = document.createElement('div');
      overlay.id = '__endlock_gameover_modal__';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:9995;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,0.72);backdrop-filter:blur(6px);padding:20px;font-family:Inter,system-ui,sans-serif;';
      var card = document.createElement('div');
      card.style.cssText = 'width:100%;max-width:340px;border-radius:20px;background:#0f172a;border:1px solid rgba(255,255,255,0.16);padding:26px;text-align:center;color:#f8fafc;box-shadow:0 24px 60px rgba(0,0,0,0.5);';
      var title = document.createElement('h2');
      title.textContent = opts.title || 'Game Over';
      title.style.cssText = 'margin:0 0 8px;font-size:24px;font-weight:800;';
      var sub = document.createElement('p');
      var displayScore = typeof opts.score === 'number' ? opts.score : currentScore;
      sub.textContent = opts.subtitle || ('Final Score: ' + displayScore);
      sub.style.cssText = 'margin:0 0 20px;font-size:14px;color:#cbd5e1;font-variant-numeric:tabular-nums;';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = opts.buttonText || 'Play Again';
      btn.style.cssText = 'width:100%;padding:12px 18px;border:0;border-radius:12px;background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#fff;font-size:14px;font-weight:700;cursor:pointer;';
      btn.onclick = function() {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (typeof opts.onRestart === 'function') {
          opts.onRestart();
        } else {
          window.location.reload();
        }
      };
      card.appendChild(title);
      card.appendChild(sub);
      card.appendChild(btn);
      overlay.appendChild(card);
      document.body.appendChild(overlay);
    },

    initTitleOverlay: function(opts) {
      opts = opts || {};
      var prev = window.__ENDLOCK_ACTIVE_TITLE_OVERLAY__;
      var prevOnPlay = (prev && prev.isActive && prev.isActive() && typeof prev.__onPlay === 'function') ? prev.__onPlay : null;
      var existing = document.getElementById('__endlock_title_overlay__');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      if (prev && typeof prev.__detach === 'function') prev.__detach();

      var active = true;
      var angle = typeof opts.startAngle === 'number' ? opts.startAngle : 0.45;
      var radius = typeof opts.radius === 'number' ? opts.radius : 36;
      var height = typeof opts.height === 'number' ? opts.height : 14;
      var speed = typeof opts.speed === 'number' ? opts.speed : 0.18;
      var tgt = opts.target || { x: 0, y: 1.5, z: 0 };
      var softGl = isSoftwareWebGL();
      var accent = opts.accent || '#0ea5e9';

      var overlay = document.createElement('div');
      overlay.id = '__endlock_title_overlay__';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:9980;display:flex;align-items:center;justify-content:center;padding:24px;background:radial-gradient(circle at center, rgba(4,9,20,0.22) 0%, rgba(2,6,23,0.62) 100%);pointer-events:auto;transition:opacity 180ms ease;font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;';

      var card = document.createElement('div');
      card.style.cssText = 'width:100%;max-width:410px;border-radius:18px;padding:30px 28px;text-align:center;color:#f8fafc;background:rgba(9,14,28,0.8);border:1px solid rgba(255,255,255,0.16);box-shadow:0 28px 72px rgba(0,0,0,0.52);' + (softGl ? '' : 'backdrop-filter:blur(12px);');

      var h1 = document.createElement('h1');
      h1.textContent = String(opts.title || '3D ARENA');
      h1.style.cssText = 'margin:0 0 8px;font-size:32px;line-height:1.08;font-weight:800;letter-spacing:-0.02em;color:#f8fafc;';
      card.appendChild(h1);

      if (opts.subtitle) {
        var sub = document.createElement('p');
        sub.textContent = String(opts.subtitle);
        sub.style.cssText = 'margin:0 0 20px;font-size:14px;line-height:1.45;color:#cbd5e1;font-weight:500;';
        card.appendChild(sub);
      }

      var ctrlList = Array.isArray(opts.controls) ? opts.controls : [];
      if (ctrlList.length > 0) {
        var grid = document.createElement('div');
        grid.style.cssText = 'margin:0 0 24px;padding:12px 14px;border-radius:12px;background:rgba(15,23,42,0.66);border:1px solid rgba(255,255,255,0.08);display:flex;flex-direction:column;gap:6px;text-align:left;';
        for (var i = 0; i < ctrlList.length; i++) {
          var row = document.createElement('div');
          row.textContent = String(ctrlList[i]);
          row.style.cssText = 'font-size:12.5px;color:#e2e8f0;font-weight:500;line-height:1.35;';
          grid.appendChild(row);
        }
        card.appendChild(grid);
      }

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = String(opts.buttonText || 'PLAY');
      btn.style.cssText = 'width:100%;padding:13px 20px;border:0;border-radius:12px;background:linear-gradient(135deg,' + accent + ',#10b981);color:#fff;font-size:15px;font-weight:800;letter-spacing:0.06em;cursor:pointer;pointer-events:auto;box-shadow:0 12px 28px rgba(14,165,233,0.34);transition:transform 120ms ease,filter 120ms ease;';
      btn.onmouseenter = function() { btn.style.filter = 'brightness(1.08)'; };
      btn.onmouseleave = function() { btn.style.filter = 'none'; btn.style.transform = 'scale(1)'; };
      btn.onmousedown = function() { btn.style.transform = 'scale(0.985)'; };
      btn.onmouseup = function() { btn.style.transform = 'scale(1)'; };
      card.appendChild(btn);
      overlay.appendChild(card);
      (document.body || document.documentElement).appendChild(overlay);

      function onKey(e) {
        if (!active) return;
        if (e.code === 'Enter' || e.code === 'Space') {
          if (e.preventDefault) e.preventDefault();
          dismiss();
        }
      }
      window.addEventListener('keydown', onKey);

      function detach() {
        window.removeEventListener('keydown', onKey);
      }

      function dismiss() {
        if (!active) return;
        active = false;
        detach();
        overlay.style.opacity = '0';
        overlay.style.pointerEvents = 'none';
        overlay.style.display = 'none';
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        try {
          var cvs = document.querySelector('canvas');
          if (cvs && cvs.focus) cvs.focus();
          if (window.focus) window.focus();
          if (window.SoundHelper && window.SoundHelper.play) window.SoundHelper.play('coin');
        } catch (e) {}
        if (prevOnPlay) { try { prevOnPlay(); } catch (e) {} }
        if (typeof opts.onPlay === 'function') { try { opts.onPlay(); } catch (e) {} }
      }

      btn.addEventListener('click', dismiss);

      function updateCamera(cam, dt) {
        var c = cam || opts.camera;
        if (!active || !c || !c.position) return false;
        var step = Math.min(0.05, Math.max(0.001, typeof dt === 'number' ? dt : 0.016));
        angle += speed * step;
        c.position.set(
          (tgt.x || 0) + Math.sin(angle) * radius,
          (tgt.y || 0) + height + Math.sin(angle * 0.65) * 1.4,
          (tgt.z || 0) + Math.cos(angle) * radius
        );
        if (typeof c.lookAt === 'function') c.lookAt(tgt.x || 0, tgt.y || 0, tgt.z || 0);
        return true;
      }

      if (opts.camera) updateCamera(opts.camera, 0.001);

      var api = {
        element: overlay,
        __onPlay: opts.onPlay,
        __detach: detach,
        isActive: function() { return active; },
        dismiss: dismiss,
        show: function() {
          if (active) return;
          active = true;
          overlay.style.display = 'flex';
          overlay.style.opacity = '1';
          overlay.style.pointerEvents = 'auto';
          if (!overlay.parentNode) (document.body || document.documentElement).appendChild(overlay);
          window.addEventListener('keydown', onKey);
        },
        updateCamera: updateCamera,
        destroy: function() { active = false; detach(); if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }
      };
      window.__ENDLOCK_ACTIVE_TITLE_OVERLAY__ = api;
      return api;
    },

    initMiniMap: function(opts) {
      opts = opts || {};
      var size = typeof opts.size === 'number' ? opts.size : 124;
      var existing = document.getElementById('__endlock_minimap_canvas__');
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
      var wrap = document.createElement('div');
      wrap.id = '__endlock_minimap_wrap__';
      wrap.style.cssText = 'position:fixed;top:16px;right:16px;z-index:55;width:' + size + 'px;height:' + size + 'px;border-radius:9999px;background:rgba(15,23,42,0.78);border:1.5px solid rgba(56,189,248,0.45);box-shadow:0 8px 24px rgba(2,6,23,0.45);backdrop-filter:blur(8px);pointer-events:none;overflow:hidden;';
      var canvas = document.createElement('canvas');
      canvas.id = '__endlock_minimap_canvas__';
      canvas.width = size;
      canvas.height = size;
      canvas.style.cssText = 'display:block;width:100%;height:100%;';
      wrap.appendChild(canvas);
      document.body.appendChild(wrap);
      return canvas;
    },

    updateMiniMap: function(playerObjOrPos, stateOpts) {
      stateOpts = stateOpts || {};
      var canvas = document.getElementById('__endlock_minimap_canvas__');
      if (!canvas) {
        canvas = this.initMiniMap(stateOpts);
      }
      var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
      if (!ctx) return;

      var w = canvas.width;
      var h = canvas.height;
      var cx = w * 0.5;
      var cy = h * 0.5;
      var radiusPx = w * 0.44;
      var radarRange = typeof stateOpts.range === 'number' ? stateOpts.range : 75;

      var pPos = playerObjOrPos && playerObjOrPos.position ? playerObjOrPos.position : (playerObjOrPos || { x: 0, z: 0 });
      var px = Number(pPos.x) || 0;
      var pz = Number(pPos.z) || 0;
      var playerYaw = typeof stateOpts.yaw === 'number'
        ? stateOpts.yaw
        : (playerObjOrPos && playerObjOrPos.rotation ? Number(playerObjOrPos.rotation.y) || 0 : 0);

      ctx.clearRect(0, 0, w, h);

      // Subtle radar rings & crosshair
      ctx.strokeStyle = 'rgba(56,189,248,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, radiusPx * 0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - radiusPx, cy); ctx.lineTo(cx + radiusPx, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - radiusPx); ctx.lineTo(cx, cy + radiusPx); ctx.stroke();

      function drawDots(list, color, dotSize) {
        if (!Array.isArray(list)) return;
        ctx.fillStyle = color;
        for (var i = 0; i < list.length; i++) {
          var item = list[i];
          if (!item) continue;
          var pos = item.position ? item.position : item;
          var dx = (Number(pos.x) || 0) - px;
          var dz = (Number(pos.z) || 0) - pz;
          var nx = (dx / radarRange) * radiusPx;
          var nz = (dz / radarRange) * radiusPx;
          var dist = Math.sqrt(nx * nx + nz * nz);
          if (dist > radiusPx - 3) {
            nx = (nx / dist) * (radiusPx - 3);
            nz = (nz / dist) * (radiusPx - 3);
          }
          ctx.beginPath();
          ctx.arc(cx + nx, cy + nz, dotSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawDots(stateOpts.landmarks, 'rgba(148,163,184,0.85)', 2.5);
      drawDots(stateOpts.pickups || stateOpts.coins || stateOpts.objectives, '#facc15', 3);
      drawDots(stateOpts.enemies || stateOpts.obstacles, '#fb7185', 3.5);

      // Player heading cone & center blip
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-playerYaw);
      ctx.fillStyle = 'rgba(56,189,248,0.25)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 18, -Math.PI * 0.72, -Math.PI * 0.28);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.5, 4.5);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4.5, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };

  // -------------------------------------------------------------------------
  // 7) window.PeerHelper (P2P WebRTC Multiplayer via PeerJS)
  // -------------------------------------------------------------------------
  var peerInstance = null;
  var peerConnections = [];
  var receiveCallbacks = [];
  var connectCallbacks = [];
  var disconnectCallbacks = [];
  var roomPillEl = null;
  var roomStatusEl = null;
  var lastSyncSentAt = 0;

  function ensurePeerJsLoaded() {
    if (window.Peer) return Promise.resolve(window.Peer);
    return new Promise(function(resolve, reject) {
      var existing = document.querySelector('script[src*="peerjs"]');
      if (existing) {
        var tries = 0;
        var poll = setInterval(function() {
          tries++;
          if (window.Peer) { clearInterval(poll); resolve(window.Peer); }
          else if (tries > 50) { clearInterval(poll); reject(new Error('PeerJS failed to initialize.')); }
        }, 100);
        return;
      }
      var s = document.createElement('script');
      s.src = '${PEERJS_CDN_URL}';
      s.onload = function() {
        if (window.Peer) resolve(window.Peer);
        else reject(new Error('PeerJS loaded without global Peer.'));
      };
      s.onerror = function() { reject(new Error('Could not load PeerJS library.')); };
      document.head.appendChild(s);
    });
  }

  function randomRoomCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    var out = '';
    for (var i = 0; i < 4; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  }

  function renderRoomPill(code, statusText) {
    if (!roomPillEl) {
      roomPillEl = document.createElement('div');
      roomPillEl.id = '__endlock_peer_room_pill__';
      roomPillEl.style.cssText = 'position:fixed;top:14px;right:14px;z-index:70;display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:9999px;background:rgba(15,23,42,0.86);border:1px solid rgba(99,102,241,0.55);color:#f8fafc;font-family:Inter,system-ui,sans-serif;font-size:12px;font-weight:700;backdrop-filter:blur(10px);box-shadow:0 8px 24px rgba(0,0,0,0.3);';
      var badge = document.createElement('span');
      badge.id = '__endlock_peer_code_text__';
      badge.style.cssText = 'letter-spacing:0.08em;color:#a5b4fc;font-variant-numeric:tabular-nums;';
      roomStatusEl = document.createElement('span');
      roomStatusEl.style.cssText = 'font-size:11px;font-weight:600;color:#cbd5e1;';
      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = 'Copy';
      copyBtn.style.cssText = 'padding:2px 8px;border-radius:9999px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#fff;font-size:10.5px;font-weight:700;cursor:pointer;';
      copyBtn.onclick = function() {
        var c = window.PeerHelper.roomCode || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(c).catch(function(){});
        }
        copyBtn.textContent = 'Copied!';
        setTimeout(function() { copyBtn.textContent = 'Copy'; }, 1500);
      };
      roomPillEl.appendChild(badge);
      roomPillEl.appendChild(roomStatusEl);
      roomPillEl.appendChild(copyBtn);
      document.body.appendChild(roomPillEl);
    }
    var codeSpan = document.getElementById('__endlock_peer_code_text__');
    if (codeSpan) codeSpan.textContent = 'ROOM: ' + code;
    if (roomStatusEl) roomStatusEl.textContent = statusText || '';
  }

  function wireDataConnection(conn) {
    if (!conn) return;
    if (peerConnections.indexOf(conn) === -1) {
      peerConnections.push(conn);
    }
    conn.on('open', function() {
      window.PeerHelper.isConnected = true;
      if (roomStatusEl) roomStatusEl.textContent = '• 2P Live';
      for (var i = 0; i < connectCallbacks.length; i++) {
        try { connectCallbacks[i](conn); } catch (e) {}
      }
    });
    conn.on('data', function(data) {
      for (var i = 0; i < receiveCallbacks.length; i++) {
        try { receiveCallbacks[i](data, conn); } catch (e) {}
      }
    });
    conn.on('close', function() {
      peerConnections = peerConnections.filter(function(c) { return c !== conn && c.open; });
      window.PeerHelper.isConnected = peerConnections.length > 0;
      if (!window.PeerHelper.isConnected && roomStatusEl) {
        roomStatusEl.textContent = '• Waiting...';
      }
      for (var i = 0; i < disconnectCallbacks.length; i++) {
        try { disconnectCallbacks[i](conn); } catch (e) {}
      }
    });
  }

  window.PeerHelper = {
    roomCode: '',
    role: 'none',
    isConnected: false,

    host: function() {
      return ensurePeerJsLoaded().then(function(PeerCtor) {
        if (peerInstance) {
          try { peerInstance.destroy(); } catch (e) {}
        }
        peerConnections = [];
        window.PeerHelper.isConnected = false;
        window.PeerHelper.role = 'host';

        return new Promise(function(resolve, reject) {
          var attempts = 0;
          function tryHost() {
            attempts++;
            var code = randomRoomCode();
            var peerId = 'endlock-p2p-' + code;
            var peer = new PeerCtor(peerId);
            peer.on('open', function() {
              peerInstance = peer;
              window.PeerHelper.roomCode = code;
              renderRoomPill(code, '• Waiting for P2...');
              peer.on('connection', function(conn) {
                wireDataConnection(conn);
              });
              resolve(code);
            });
            peer.on('error', function(err) {
              if (err && err.type === 'unavailable-id' && attempts < 5) {
                try { peer.destroy(); } catch (e) {}
                tryHost();
              } else {
                reject(err || new Error('Could not host multiplayer room.'));
              }
            });
          }
          tryHost();
        });
      });
    },

    join: function(code) {
      var cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (!cleanCode) return Promise.reject(new Error('Please enter a 4-letter room code.'));
      return ensurePeerJsLoaded().then(function(PeerCtor) {
        if (peerInstance) {
          try { peerInstance.destroy(); } catch (e) {}
        }
        peerConnections = [];
        window.PeerHelper.isConnected = false;
        window.PeerHelper.role = 'guest';
        window.PeerHelper.roomCode = cleanCode;

        return new Promise(function(resolve, reject) {
          var peer = new PeerCtor();
          peerInstance = peer;
          peer.on('open', function() {
            renderRoomPill(cleanCode, '• Connecting...');
            var conn = peer.connect('endlock-p2p-' + cleanCode, { reliable: false });
            wireDataConnection(conn);
            conn.on('open', function() {
              resolve(conn);
            });
            conn.on('error', function(err) {
              reject(err || new Error('Failed to join room ' + cleanCode));
            });
          });
          peer.on('error', function(err) {
            reject(err || new Error('Could not connect to room ' + cleanCode));
          });
        });
      });
    },

    onReceive: function(cb) {
      if (typeof cb === 'function' && receiveCallbacks.indexOf(cb) === -1) {
        receiveCallbacks.push(cb);
      }
    },

    onConnect: function(cb) {
      if (typeof cb === 'function' && connectCallbacks.indexOf(cb) === -1) {
        connectCallbacks.push(cb);
      }
    },

    onDisconnect: function(cb) {
      if (typeof cb === 'function' && disconnectCallbacks.indexOf(cb) === -1) {
        disconnectCallbacks.push(cb);
      }
    },

    sync: function(myData, onReceive) {
      if (typeof onReceive === 'function') {
        receiveCallbacks = [onReceive];
      }
      var now = performance.now();
      if (now - lastSyncSentAt < 16) return;
      lastSyncSentAt = now;
      if (myData === undefined) return;
      for (var i = 0; i < peerConnections.length; i++) {
        var conn = peerConnections[i];
        if (conn && conn.open) {
          try { conn.send(myData); } catch (e) {}
        }
      }
    },

    send: function(data) {
      for (var i = 0; i < peerConnections.length; i++) {
        var conn = peerConnections[i];
        if (conn && conn.open) {
          try { conn.send(data); } catch (e) {}
        }
      }
    },

    disconnect: function() {
      try { if (peerInstance) peerInstance.destroy(); } catch (e) {}
      peerInstance = null;
      peerConnections = [];
      window.PeerHelper.isConnected = false;
      window.PeerHelper.roomCode = '';
      if (roomPillEl && roomPillEl.parentNode) {
        roomPillEl.parentNode.removeChild(roomPillEl);
        roomPillEl = null;
        roomStatusEl = null;
      }
    }
  };

  // -------------------------------------------------------------------------
  // 8) Live window.GAME_CONFIG Sync (60fps Physics / Gameplay Sliders)
  // -------------------------------------------------------------------------
  var initialConfigBounds = {};
  var lastSentConfigSig = '';

  function computeConfigEntryMeta(key, val) {
    if (initialConfigBounds[key]) {
      return {
        key: key,
        value: val,
        min: initialConfigBounds[key].min,
        max: initialConfigBounds[key].max,
        step: initialConfigBounds[key].step
      };
    }
    var minVal = 0;
    var maxVal = 10;
    var stepVal = 0.1;
    if (val === 0) {
      minVal = -50;
      maxVal = 50;
      stepVal = 0.5;
    } else if (val > 0) {
      minVal = 0;
      if (val <= 1) {
        maxVal = Math.max(2, Number((val * 4).toFixed(2)));
        stepVal = 0.02;
      } else if (val <= 10) {
        maxVal = Math.max(10, Math.ceil(val * 3));
        stepVal = 0.1;
      } else {
        maxVal = Math.ceil(val * 3);
        stepVal = val >= 100 ? 5 : 1;
      }
    } else {
      var absV = Math.abs(val);
      minVal = -Math.ceil(absV * 3);
      maxVal = Math.ceil(absV * 3);
      stepVal = absV <= 1 ? 0.02 : absV <= 10 ? 0.1 : 1;
    }
    initialConfigBounds[key] = { min: minVal, max: maxVal, step: stepVal, defaultValue: val };
    return { key: key, value: val, min: minVal, max: maxVal, step: stepVal };
  }

  function collectGameConfigEntries() {
    var cfg = window.GAME_CONFIG;
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return [];
    var pairs = Object.entries(cfg);
    var out = [];
    for (var i = 0; i < pairs.length; i++) {
      var k = pairs[i][0];
      var v = pairs[i][1];
      if (typeof v === 'number' && isFinite(v)) {
        out.push(computeConfigEntryMeta(k, v));
      }
    }
    return out;
  }

  function broadcastGameConfig(force) {
    var entries = collectGameConfigEntries();
    if (entries.length === 0) return;
    var sig = entries.map(function(e) { return e.key + ':' + e.value; }).join('|');
    if (!force && sig === lastSentConfigSig) return;
    lastSentConfigSig = sig;
    try {
      window.parent.postMessage({ __gameConfig: entries }, '*');
    } catch (e) {}
  }

  var configPollTicks = 0;
  var configPollTimer = setInterval(function() {
    configPollTicks++;
    broadcastGameConfig(false);
    if (configPollTicks > 40) {
      clearInterval(configPollTimer);
    }
  }, 250);
  window.addEventListener('load', function() {
    setTimeout(function() { broadcastGameConfig(true); }, 120);
    setTimeout(function() { broadcastGameConfig(false); }, 600);
  });

  // -------------------------------------------------------------------------
  // 9) Visual Click-to-Edit (HTML Elements + 3D Meshes + 0-AI-Call Live Mutator)
  // -------------------------------------------------------------------------
  window.__ENDLOCK_INSPECT_3D__ = false;
  var lastThreeScene = null;
  var lastThreeCamera = null;
  var lastThreeRenderer = null;
  var threeHooked = false;
  var activeOutlineObj = null;
  var activeOutlineParent = null;
  var activeSelectedEl = null;
  var hoverOverlayEl = null;
  var selectedOverlayEl = null;
  var hoverLabelEl = null;

  function ensureVisualOverlayElements() {
    if (!document.body) return;
    if (!hoverOverlayEl) {
      hoverOverlayEl = document.createElement('div');
      hoverOverlayEl.setAttribute('data-endlock-inspector', 'true');
      hoverOverlayEl.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483644;border:2px dashed #06b6d4;background:rgba(6,182,212,0.08);border-radius:4px;display:none;transition:all 60ms ease-out;';
      hoverLabelEl = document.createElement('span');
      hoverLabelEl.setAttribute('data-endlock-inspector', 'true');
      hoverLabelEl.style.cssText = 'position:absolute;top:-20px;left:0;background:#0f172a;color:#67e8f9;font:600 10px/1.2 ui-sans-serif,system-ui,sans-serif;padding:2px 6px;border-radius:4px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);';
      hoverOverlayEl.appendChild(hoverLabelEl);
      document.body.appendChild(hoverOverlayEl);
    }
    if (!selectedOverlayEl) {
      selectedOverlayEl = document.createElement('div');
      selectedOverlayEl.setAttribute('data-endlock-inspector', 'true');
      selectedOverlayEl.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483643;border:2px solid #4f46e5;background:rgba(79,70,229,0.08);border-radius:4px;display:none;box-shadow:0 0 0 2px rgba(255,255,255,0.65);';
      document.body.appendChild(selectedOverlayEl);
    }
  }

  function positionOverlayBox(boxEl, targetEl, labelText) {
    if (!boxEl || !targetEl || !targetEl.getBoundingClientRect) return;
    var rect = targetEl.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      boxEl.style.display = 'none';
      return;
    }
    boxEl.style.display = 'block';
    boxEl.style.left = Math.max(0, rect.left) + 'px';
    boxEl.style.top = Math.max(0, rect.top) + 'px';
    boxEl.style.width = rect.width + 'px';
    boxEl.style.height = rect.height + 'px';
    if (boxEl === hoverOverlayEl && hoverLabelEl && labelText) {
      hoverLabelEl.textContent = labelText;
      hoverLabelEl.style.top = rect.top < 24 ? '2px' : '-20px';
    }
  }

  function hideVisualOverlays(clearSelectedRef) {
    if (hoverOverlayEl) hoverOverlayEl.style.display = 'none';
    if (selectedOverlayEl && clearSelectedRef) selectedOverlayEl.style.display = 'none';
    if (clearSelectedRef) activeSelectedEl = null;
  }

  function isInspectorNode(el) {
    if (!el || !el.getAttribute) return false;
    return el.getAttribute('data-endlock-inspector') === 'true' || Boolean(el.closest && el.closest('[data-endlock-inspector="true"]'));
  }

  function buildElementDescriptor(el) {
    if (!el || !el.tagName) return 'element';
    var tag = el.tagName.toLowerCase();
    var id = el.id ? '#' + String(el.id).trim() : '';
    var cls = '';
    if (!id && el.className && typeof el.className === 'string') {
      var parts = el.className.trim().split(' ').filter(function(c) {
        return c && c.indexOf('hover:') !== 0 && c.indexOf('focus:') !== 0 && c.indexOf('active:') !== 0 && c.indexOf('sm:') !== 0 && c.indexOf('md:') !== 0 && c.indexOf('lg:') !== 0 && c.indexOf('xl:') !== 0;
      }).slice(0, 2);
      if (parts.length > 0) cls = '.' + parts.join('.');
    }
    return tag + id + cls;
  }

  function rgbToHexColor(rawColor, fallbackHex) {
    if (!rawColor || typeof rawColor !== 'string') return fallbackHex;
    var trimmed = rawColor.trim();
    if (trimmed === 'transparent' || trimmed === 'rgba(0, 0, 0, 0)') return fallbackHex;
    if (trimmed.charAt(0) === '#' && (trimmed.length === 7 || trimmed.length === 4)) {
      if (trimmed.length === 4) {
        return ('#' + trimmed.charAt(1) + trimmed.charAt(1) + trimmed.charAt(2) + trimmed.charAt(2) + trimmed.charAt(3) + trimmed.charAt(3)).toLowerCase();
      }
      return trimmed.toLowerCase();
    }
    if (trimmed.toLowerCase().indexOf('rgb') !== 0) return fallbackHex;
    var parts = trimmed.replace(/[^0-9,]/g, '').split(',');
    if (parts.length < 3) return fallbackHex;
    var toHex = function(n) {
      var v = parseInt(n, 10);
      if (isNaN(v)) v = 0;
      var h = Math.max(0, Math.min(255, v)).toString(16);
      return h.length === 1 ? '0' + h : h;
    };
    return '#' + toHex(parts[0]) + toHex(parts[1]) + toHex(parts[2]);
  }

  function extractElementStyles(el) {
    var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    var rootCs = (window.getComputedStyle && document.documentElement) ? window.getComputedStyle(document.documentElement) : null;
    var hasChildElements = el.children && el.children.length > 0;
    var rawText = typeof el.innerText === 'string' ? el.innerText.trim() : '';
    var canEditText = !hasChildElements || (rawText.length > 0 && rawText.length <= 160 && el.children.length <= 2);
    var accentRaw = rootCs ? String(rootCs.getPropertyValue('--app-accent') || '').trim() : '';
    return {
      text: canEditText ? rawText : '',
      hasDirectText: canEditText && rawText.length > 0,
      color: rgbToHexColor(cs ? cs.color : '', '#0f172a'),
      backgroundColor: rgbToHexColor(cs ? cs.backgroundColor : '', '#ffffff'),
      isTransparentBg: !cs || cs.backgroundColor === 'transparent' || cs.backgroundColor === 'rgba(0, 0, 0, 0)',
      padding: cs ? (cs.paddingTop || '0px') : '0px',
      fontSize: cs ? (cs.fontSize || '14px') : '14px',
      borderRadius: cs ? (cs.borderRadius || '12px') : '12px',
      width: (el.style && el.style.width) ? el.style.width : 'auto',
      themeAccent: /^#[0-9a-f]{6}$/i.test(accentRaw) ? accentRaw : '#6366f1',
      bindField: el.getAttribute ? (el.getAttribute('data-bind-field') || '') : '',
      validationRule: el.getAttribute ? (el.getAttribute('data-validation') || '') : '',
      canReorder: Boolean(el.parentElement && el.parentElement.children && el.parentElement.children.length > 1)
    };
  }

  function ensureThreeRenderHook() {
    var T = getT();
    if (!T || threeHooked || !T.WebGLRenderer || !T.WebGLRenderer.prototype) return;
    var origRender = T.WebGLRenderer.prototype.render;
    if (typeof origRender !== 'function') return;
    threeHooked = true;
    T.WebGLRenderer.prototype.render = function(scene, camera) {
      if (scene && scene.isScene) lastThreeScene = scene;
      if (camera && camera.isCamera) lastThreeCamera = camera;
      lastThreeRenderer = this;
      return origRender.apply(this, arguments);
    };
  }

  var threeHookTimer = setInterval(function() {
    ensureThreeRenderHook();
    if (threeHooked) clearInterval(threeHookTimer);
  }, 200);
  setTimeout(function() { clearInterval(threeHookTimer); }, 15000);

  var activeOutlineObj = null;
  var activeOutlineParent = null;
  var selectedBabylonMesh = null;
  function clearInspectorOutline() {
    if (selectedBabylonMesh) {
      try { selectedBabylonMesh.showBoundingBox = false; } catch (e) {}
      selectedBabylonMesh = null;
    }
    if (activeOutlineObj && activeOutlineParent) {
      try { activeOutlineParent.remove(activeOutlineObj); } catch (e) {}
    }
    if (activeOutlineObj) {
      try {
        if (activeOutlineObj.geometry && activeOutlineObj.geometry.dispose) activeOutlineObj.geometry.dispose();
        if (activeOutlineObj.material && activeOutlineObj.material.dispose) activeOutlineObj.material.dispose();
      } catch (e) {}
    }
    activeOutlineObj = null;
    activeOutlineParent = null;
  }

  function resolveMeshDisplayName(mesh) {
    if (!mesh) return 'Mesh';
    var cur = mesh;
    while (cur) {
      if (cur.name && String(cur.name).trim()) {
        return String(cur.name).trim();
      }
      if (cur.userData && (cur.userData.name || cur.userData.label || cur.userData.type)) {
        return String(cur.userData.name || cur.userData.label || cur.userData.type).trim();
      }
      if (cur.isScene) break;
      cur = cur.parent;
    }
    var geoName = mesh.geometry && mesh.geometry.type
      ? String(mesh.geometry.type).replace(/BufferGeometry$|Geometry$/i, '')
      : '';
    return (geoName ? geoName + 'Mesh' : 'Mesh') + (typeof mesh.id === 'number' ? '_' + mesh.id : '');
  }

  function highlightPickedMesh(mesh) {
    var T = getT();
    if (!T || !mesh) return;
    clearInspectorOutline();
    try {
      if (mesh.geometry && T.WireframeGeometry && T.LineSegments && T.LineBasicMaterial) {
        var wireGeo = new T.WireframeGeometry(mesh.geometry);
        var wireMat = new T.LineBasicMaterial({
          color: 0x22d3ee,
          depthTest: false,
          transparent: true,
          opacity: 0.95
        });
        var wire = new T.LineSegments(wireGeo, wireMat);
        wire.renderOrder = 9999;
        wire.scale.setScalar(1.015);
        wire.userData.__endlockInspectorOverlay = true;
        mesh.add(wire);
        activeOutlineObj = wire;
        activeOutlineParent = mesh;
        return;
      }
      if (T.BoxHelper && lastThreeScene) {
        var helper = new T.BoxHelper(mesh, 0x22d3ee);
        helper.userData.__endlockInspectorOverlay = true;
        lastThreeScene.add(helper);
        activeOutlineObj = helper;
        activeOutlineParent = lastThreeScene;
      }
    } catch (e) {}
  }

  function handleInspectPointerBlock(e) {
    if (!window.__ENDLOCK_INSPECT_3D__) return;
    e.preventDefault();
    e.stopPropagation();
  }

  function handleInspectMouseMove(e) {
    if (!window.__ENDLOCK_INSPECT_3D__) return;
    ensureVisualOverlayElements();
    var target = document.elementFromPoint(e.clientX, e.clientY);
    if (!target || isInspectorNode(target) || target === document.documentElement || target === document.body) {
      if (hoverOverlayEl) hoverOverlayEl.style.display = 'none';
      return;
    }
    positionOverlayBox(hoverOverlayEl, target, buildElementDescriptor(target));
  }

  function handleInspectClick(e) {
    if (!window.__ENDLOCK_INSPECT_3D__) return;
    e.preventDefault();
    e.stopPropagation();
    ensureVisualOverlayElements();

    var clickedEl = document.elementFromPoint(e.clientX, e.clientY) || e.target;
    var isCanvasClick = Boolean(clickedEl && clickedEl.tagName && clickedEl.tagName.toUpperCase() === 'CANVAS');

    // Try 3D Mesh picking first when clicking a WebGL / WebGPU canvas (Babylon.js + Three.js)
    if (isCanvasClick) {
      try {
        var bKernel = window.BabylonAAAKernel;
        var bScene = (bKernel && typeof bKernel.getScene === 'function' && bKernel.getScene()) ||
          (window.BABYLON && window.BABYLON.Engine && window.BABYLON.Engine.LastCreatedScene);
        if (bScene && typeof bScene.pick === 'function') {
          var bRect = clickedEl.getBoundingClientRect();
          var pickX = Math.max(0, e.clientX - bRect.left);
          var pickY = Math.max(0, e.clientY - bRect.top);
          var bPick = bScene.pick(pickX, pickY, function(m) {
            if (!m || m.isVisible === false || m.isPickable === false) return false;
            var nm = String(m.name || '');
            return nm !== 'skyBox' && nm.indexOf('__endlock') !== 0;
          });
          if (bPick && bPick.hit && bPick.pickedMesh) {
            clearInspectorOutline();
            hideVisualOverlays(true);
            var bMesh = bPick.pickedMesh;
            selectedBabylonMesh = bMesh;
            try {
              if (bScene.getBoundingBoxRenderer && window.BABYLON && window.BABYLON.Color3) {
                var bbr = bScene.getBoundingBoxRenderer();
                if (bbr) bbr.frontColor = new window.BABYLON.Color3(0.13, 0.83, 0.93);
              }
              bMesh.showBoundingBox = true;
            } catch (err) {}
            var meshHex = '#38bdf8';
            try {
              var mat = bMesh.material;
              var colObj = mat && (mat.albedoColor || mat.diffuseColor || mat.emissiveColor);
              if (colObj && typeof colObj.toHexString === 'function') {
                meshHex = colObj.toHexString().slice(0, 7);
              }
            } catch (err) {}
            var meshScale = bMesh.scaling && typeof bMesh.scaling.x === 'number' ? Number(bMesh.scaling.x.toFixed(2)) : 1;
            var bName = String(bMesh.name || bMesh.id || '3D Object').trim() || '3D Object';
            try {
              window.parent.postMessage({
                __meshSelected: true,
                __elementSelected: true,
                kind: '3d',
                engine: 'babylon',
                name: bName,
                label: bName,
                meshMeta: { color: meshHex, scale: meshScale }
              }, '*');
            } catch (err) {}
            return;
          }
        }
      } catch (err) {}

      ensureThreeRenderHook();
      var T = getT();
      var scene = lastThreeScene || window.scene;
      var camera = lastThreeCamera || window.camera;
      if (T && T.Raycaster && T.Vector2 && scene && camera) {
        var canvasEl = clickedEl || (lastThreeRenderer && lastThreeRenderer.domElement);
        var rect = canvasEl ? canvasEl.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth || 1, height: window.innerHeight || 1 };
        if (rect.width && rect.height) {
          var ndc = new T.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
          );
          var raycaster = new T.Raycaster();
          raycaster.setFromCamera(ndc, camera);
          var hits = raycaster.intersectObjects(scene.children || [], true);
          var pickedMesh = null;
          for (var i = 0; i < hits.length; i++) {
            var obj = hits[i] && hits[i].object;
            if (!obj || !obj.isMesh || obj.visible === false) continue;
            if (obj.userData && obj.userData.__endlockInspectorOverlay) continue;
            pickedMesh = obj;
            break;
          }
          if (pickedMesh) {
            clearInspectorOutline();
            hideVisualOverlays(true);
            highlightPickedMesh(pickedMesh);
            var meshName = resolveMeshDisplayName(pickedMesh);
            try {
              window.parent.postMessage({
                __meshSelected: true,
                __elementSelected: true,
                kind: '3d',
                engine: 'three',
                name: meshName,
                label: meshName
              }, '*');
            } catch (err) {}
            return;
          }
        }
      }
    }

    // Fallback/default: pick HTML element cleanly
    if (clickedEl && !isInspectorNode(clickedEl) && clickedEl !== document.documentElement) {
      clearInspectorOutline();
      activeSelectedEl = clickedEl;
      positionOverlayBox(selectedOverlayEl, clickedEl);
      var descriptor = buildElementDescriptor(clickedEl);
      var styles = extractElementStyles(clickedEl);
      try {
        window.parent.postMessage({
          __elementSelected: true,
          kind: 'html',
          selector: descriptor,
          label: descriptor,
          styles: styles
        }, '*');
      } catch (err) {}
    }
  }

  document.addEventListener('pointerdown', handleInspectPointerBlock, true);
  document.addEventListener('mousedown', handleInspectPointerBlock, true);
  document.addEventListener('mousemove', handleInspectMouseMove, true);
  document.addEventListener('click', handleInspectClick, true);
  window.addEventListener('scroll', function() {
    if (window.__ENDLOCK_INSPECT_3D__ && activeSelectedEl && selectedOverlayEl) {
      positionOverlayBox(selectedOverlayEl, activeSelectedEl);
    }
  }, true);

  // -------------------------------------------------------------------------
  // 10) Zero-Setup DataHelper (LocalDB + optional Supabase & Stripe Secrets)
  // -------------------------------------------------------------------------
  var dhSupaClient = null;
  var dhSupaUrl = '';
  var dhSupaKey = '';

  function resolveSupabaseCredentials() {
    var secrets = window.APP_SECRETS || {};
    var url = secrets.SUPABASE_URL || '';
    var key = secrets.SUPABASE_ANON_KEY || '';
    try {
      if (!url) url = localStorage.getItem('supabase_url') || localStorage.getItem('SUPABASE_URL') || '';
      if (!key) key = localStorage.getItem('supabase_anon_key') || localStorage.getItem('SUPABASE_ANON_KEY') || '';
    } catch (e) {}
    return { url: String(url || '').trim(), key: String(key || '').trim() };
  }

  function getDataHelperSupabase() {
    var creds = resolveSupabaseCredentials();
    if (!creds.url || !creds.key || !window.supabase || typeof window.supabase.createClient !== 'function') {
      return null;
    }
    if (!dhSupaClient || dhSupaUrl !== creds.url || dhSupaKey !== creds.key) {
      try {
        dhSupaClient = window.supabase.createClient(creds.url, creds.key);
        dhSupaUrl = creds.url;
        dhSupaKey = creds.key;
      } catch (e) {
        return null;
      }
    }
    return dhSupaClient;
  }

  function readLocalTable(table) {
    var storageKey = '__endlock_dh_' + String(table || 'items');
    try {
      var raw = localStorage.getItem(storageKey);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }

  function writeLocalTable(table, rows) {
    var storageKey = '__endlock_dh_' + String(table || 'items');
    try {
      localStorage.setItem(storageKey, JSON.stringify(rows));
    } catch (e) {}
    if (window.EndlockDB && typeof window.EndlockDB.set === 'function') {
      try {
        Promise.resolve(window.EndlockDB.set('dh_' + String(table || 'items'), rows)).catch(function(){});
      } catch (e) {}
    }
  }

  window.DataHelper = {
    getSupabaseClient: getDataHelperSupabase,
    isSupabaseConnected: function() {
      return Boolean(getDataHelperSupabase());
    },
    save: async function(table, item) {
      var tbl = String(table || 'items').trim() || 'items';
      var record = Object.assign({}, item || {});
      if (!record.id) {
        record.id = 'id_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      }
      if (!record.createdAt) {
        record.createdAt = new Date().toISOString();
      }
      var list = readLocalTable(tbl);
      var idx = list.findIndex(function(r) { return r && r.id === record.id; });
      if (idx >= 0) {
        list[idx] = Object.assign({}, list[idx], record);
      } else {
        list.unshift(record);
      }
      writeLocalTable(tbl, list);

      var client = getDataHelperSupabase();
      if (client) {
        try {
          var res = await client.from(tbl).upsert(record).select().single();
          if (res && !res.error && res.data) {
            return res.data;
          }
        } catch (e) {}
      }
      return record;
    },
    getAll: async function(table) {
      var tbl = String(table || 'items').trim() || 'items';
      var client = getDataHelperSupabase();
      if (client) {
        try {
          var res = await client.from(tbl).select('*');
          if (res && !res.error && Array.isArray(res.data)) {
            writeLocalTable(tbl, res.data);
            return res.data;
          }
        } catch (e) {}
      }
      var localRows = readLocalTable(tbl);
      if (window.EndlockDB && typeof window.EndlockDB.get === 'function') {
        try {
          var shared = await window.EndlockDB.get('dh_' + tbl);
          if (Array.isArray(shared) && shared.length > 0) {
            try { localStorage.setItem('__endlock_dh_' + tbl, JSON.stringify(shared)); } catch (e) {}
            return shared;
          }
        } catch (e) {}
      }
      return localRows;
    },
    remove: async function(table, id) {
      var tbl = String(table || 'items').trim() || 'items';
      var targetId = String(id || '');
      var next = readLocalTable(tbl).filter(function(r) { return !r || String(r.id) !== targetId; });
      writeLocalTable(tbl, next);

      var client = getDataHelperSupabase();
      if (client) {
        try {
          await client.from(tbl).delete().eq('id', targetId);
        } catch (e) {}
      }
      return true;
    },
    setUser: function(user) {
      try {
        if (!user) {
          localStorage.removeItem('__endlock_dh_user__');
          return null;
        }
        var cleanUser = typeof user === 'object' ? Object.assign({}, user) : { name: String(user) };
        if (!cleanUser.id) cleanUser.id = 'usr_' + Date.now();
        localStorage.setItem('__endlock_dh_user__', JSON.stringify(cleanUser));
        return cleanUser;
      } catch (e) {
        return user || null;
      }
    },
    getUser: function() {
      try {
        var raw = localStorage.getItem('__endlock_dh_user__');
        if (!raw) return null;
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    }
  };

  // -------------------------------------------------------------------------
  // 11) Zero-404 MediaHelper & Global Lucide Icon Auto-Hydration
  // -------------------------------------------------------------------------
  var MEDIA_GRADIENTS = [
    ['#4f46e5', '#06b6d4'],
    ['#7c3aed', '#ec4899'],
    ['#0f172a', '#2563eb'],
    ['#059669', '#0ea5e9'],
    ['#ea580c', '#db2777'],
    ['#312e81', '#0d9488']
  ];

  function hashKeyword(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h);
  }

  function escapeSvgText(str) {
    return String(str || '').replace(/[<>&"']/g, function(ch) {
      return ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch === '"' ? '&quot;' : '&#39;';
    });
  }

  function buildMediaFallbackSvgDataUri(keyword, width, height) {
    var w = Math.max(120, Number(width) || 800);
    var h = Math.max(80, Number(height) || 500);
    var cleanLabel = String(keyword || 'Visual Preview').trim().slice(0, 32) || 'Visual Preview';
    var pair = MEDIA_GRADIENTS[hashKeyword(cleanLabel) % MEDIA_GRADIENTS.length];
    var safeText = escapeSvgText(cleanLabel);
    var fontSize = Math.max(18, Math.min(36, Math.round(w * 0.042)));
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<defs>' +
      '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="' + pair[0] + '"/>' +
      '<stop offset="100%" stop-color="' + pair[1] + '"/>' +
      '</linearGradient>' +
      '</defs>' +
      '<rect width="' + w + '" height="' + h + '" fill="url(#g)"/>' +
      '<circle cx="' + Math.round(w * 0.82) + '" cy="' + Math.round(h * 0.22) + '" r="' + Math.round(Math.min(w, h) * 0.28) + '" fill="rgba(255,255,255,0.12)"/>' +
      '<circle cx="' + Math.round(w * 0.18) + '" cy="' + Math.round(h * 0.78) + '" r="' + Math.round(Math.min(w, h) * 0.22) + '" fill="rgba(255,255,255,0.09)"/>' +
      '<rect x="' + Math.round(w * 0.08) + '" y="' + Math.round(h * 0.72) + '" width="' + Math.round(w * 0.35) + '" height="4" rx="2" fill="rgba(255,255,255,0.35)"/>' +
      '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Inter,system-ui,sans-serif" font-weight="700" font-size="' + fontSize + '">' + safeText + '</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  window.MediaHelper = {
    svg: function(keyword, width, height) {
      return buildMediaFallbackSvgDataUri(keyword, width, height);
    },
    image: function(keyword, width, height) {
      var w = Math.max(120, Math.min(1600, Number(width) || 800));
      var h = Math.max(80, Math.min(1200, Number(height) || 500));
      var kw = String(keyword || 'modern design').trim() || 'modern design';
      return 'https://image.pollinations.ai/prompt/' + encodeURIComponent(kw + ', clean modern photography, high quality') + '?width=' + w + '&height=' + h + '&nologo=true';
    }
  };

  window.addEventListener('error', function(ev) {
    var target = ev && ev.target;
    if (!target || !target.tagName || target.tagName.toUpperCase() !== 'IMG') return;
    if (target.dataset && target.dataset.endlockFallbackApplied === '1') return;
    try {
      if (target.dataset) target.dataset.endlockFallbackApplied = '1';
      var kw = target.getAttribute('alt') || target.getAttribute('data-keyword') || 'Preview Image';
      var w = target.getAttribute('width') || target.clientWidth || 640;
      var h = target.getAttribute('height') || target.clientHeight || 400;
      target.src = buildMediaFallbackSvgDataUri(kw, w, h);
    } catch (e) {}
  }, true);

  function hydrateLucideIcons() {
    try {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hydrateLucideIcons);
  } else {
    hydrateLucideIcons();
  }
  setTimeout(hydrateLucideIcons, 350);

  // -------------------------------------------------------------------------
  // 12) Built-In window.EndlockAI.ask(prompt) Helper (via /api/chat)
  // -------------------------------------------------------------------------
  window.EndlockAI = {
    ask: async function(promptText, opts) {
      var cleanPrompt = String(promptText || '').trim();
      if (!cleanPrompt) throw new Error('Prompt cannot be empty.');
      var o = opts && typeof opts === 'object' ? opts : {};
      var msgs = [];
      if (o.system && typeof o.system === 'string') {
        msgs.push({ role: 'system', content: o.system });
      }
      msgs.push({ role: 'user', content: cleanPrompt });

      var chatUrl = ${serializedChatEndpoint};
      if (typeof window.location === 'object' && window.location.protocol === 'file:') {
        throw new Error('Built-in EndlockAI requires running over http/https.');
      }

      var res = await fetch(chatUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: msgs,
          max_tokens: typeof o.maxTokens === 'number' ? o.maxTokens : 1200,
          stream: false,
          purpose: 'app-helper'
        })
      });

      if (!res.ok) {
        var errTxt = '';
        try {
          var errJson = await res.json();
          errTxt = (errJson && (errJson.error || errJson.message)) || '';
        } catch (e) {}
        throw new Error(errTxt || ('EndlockAI request failed (HTTP ' + res.status + ').'));
      }

      var ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.indexOf('text/event-stream') !== -1 && res.body && res.body.getReader) {
        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var buffer = '';
        var assembled = '';
        while (true) {
          var step = await reader.read();
          if (step.done) break;
          buffer += decoder.decode(step.value, { stream: true });
          var lines = buffer.replace(/\\r/g, '').split('\\n');
          buffer = lines.pop() || '';
          for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (!line || line.indexOf(':') === 0) continue;
            if (line.indexOf('data:') === 0) {
              var payload = line.slice(5).trim();
              if (!payload || payload === '[DONE]') continue;
              try {
                var parsed = JSON.parse(payload);
                var delta = parsed && parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content;
                var msgC = parsed && parsed.choices && parsed.choices[0] && parsed.choices[0].message && parsed.choices[0].message.content;
                var piece = typeof delta === 'string' ? delta : typeof msgC === 'string' ? msgC : typeof parsed.text === 'string' ? parsed.text : typeof parsed.content === 'string' ? parsed.content : '';
                if (piece) assembled += piece;
              } catch (e) {}
            }
          }
        }
        return assembled.trim();
      }

      var data = await res.json();
      if (data && typeof data.content === 'string') return data.content.trim();
      if (data && data.choices && data.choices[0] && data.choices[0].message && typeof data.choices[0].message.content === 'string') {
        return data.choices[0].message.content.trim();
      }
      return '';
    }
  };

  // -------------------------------------------------------------------------
  // 13) Live Brand / Vibe Transformer (window.ColorHelper + CSS Tokens + Three.js Scene)
  // -------------------------------------------------------------------------
  var defaultPalette = {
    id: 'default',
    bg: '#0f172a',
    surface: '#1e293b',
    text: '#f8fafc',
    muted: '#94a3b8',
    accent: '#4f46e5',
    secondary: '#06b6d4',
    border: 'rgba(148, 163, 184, 0.22)',
    radius: '12px'
  };

  function isLightHex(hex) {
    if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return false;
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return ((r * 299) + (g * 587) + (b * 114)) / 1000 > 148;
  }

  function applyBrandVibeLive(vibe) {
    var styleId = '__endlock_vibe_style__';
    var existingStyle = document.getElementById(styleId);
    var scene = lastThreeScene || window.scene;
    var T = getT();

    if (!vibe) {
      if (existingStyle && existingStyle.parentNode) {
        existingStyle.parentNode.removeChild(existingStyle);
      }
      window.ColorHelper.palette = Object.assign({}, defaultPalette);
      window.ColorHelper.bg = defaultPalette.bg;
      window.ColorHelper.surface = defaultPalette.surface;
      window.ColorHelper.text = defaultPalette.text;
      window.ColorHelper.muted = defaultPalette.muted;
      window.ColorHelper.accent = defaultPalette.accent;
      window.ColorHelper.secondary = defaultPalette.secondary;
      window.ColorHelper.border = defaultPalette.border;

      if (scene && scene.userData && scene.userData.__endlockOrigVibe) {
        try {
          var orig = scene.userData.__endlockOrigVibe;
          scene.background = orig.background || null;
          scene.fog = orig.fog || null;
          if (orig.lights && Array.isArray(orig.lights)) {
            for (var li = 0; li < orig.lights.length; li++) {
              var rec = orig.lights[li];
              if (rec.light && rec.light.color && rec.colorHex !== undefined) {
                rec.light.color.setHex(rec.colorHex);
              }
            }
          }
        } catch (e) {}
      }
      try {
        window.dispatchEvent(new CustomEvent('endlock:vibechange', { detail: null }));
      } catch (e) {}
      return;
    }

    window.ColorHelper.palette = {
      id: vibe.id || 'custom',
      bg: vibe.bg,
      surface: vibe.surface,
      text: vibe.text,
      muted: vibe.muted,
      accent: vibe.accent,
      secondary: vibe.secondary,
      border: vibe.border,
      radius: vibe.radius || '12px'
    };
    window.ColorHelper.bg = vibe.bg;
    window.ColorHelper.surface = vibe.surface;
    window.ColorHelper.text = vibe.text;
    window.ColorHelper.muted = vibe.muted;
    window.ColorHelper.accent = vibe.accent;
    window.ColorHelper.secondary = vibe.secondary;
    window.ColorHelper.border = vibe.border;

    var hasCanvas = Boolean(document.querySelector('canvas'));
    var lightTheme = isLightHex(vibe.bg);
    var accentInk = isLightHex(vibe.accent) ? '#0f172a' : '#ffffff';

    var cssLines = [
      ':root {',
      '  --vibe-bg: ' + vibe.bg + ';',
      '  --vibe-surface: ' + vibe.surface + ';',
      '  --vibe-text: ' + vibe.text + ';',
      '  --vibe-muted: ' + vibe.muted + ';',
      '  --vibe-accent: ' + vibe.accent + ';',
      '  --vibe-secondary: ' + vibe.secondary + ';',
      '  --vibe-border: ' + vibe.border + ';',
      '  --vibe-radius: ' + (vibe.radius || '12px') + ';',
      '  --bg: ' + vibe.bg + ';',
      '  --bg-color: ' + vibe.bg + ';',
      '  --surface: ' + vibe.surface + ';',
      '  --card-bg: ' + vibe.surface + ';',
      '  --text: ' + vibe.text + ';',
      '  --text-color: ' + vibe.text + ';',
      '  --muted: ' + vibe.muted + ';',
      '  --accent: ' + vibe.accent + ';',
      '  --primary: ' + vibe.accent + ';',
      '  --secondary: ' + vibe.secondary + ';',
      '  --border: ' + vibe.border + ';',
      '  --radius: ' + (vibe.radius || '12px') + ';',
      '}',
      'html, body {',
      '  background-color: ' + vibe.bg + ' !important;',
      '  color: ' + vibe.text + ' !important;',
      '  transition: background-color 180ms ease, color 180ms ease;',
      '}',
      'a, [data-vibe-accent] { color: ' + vibe.accent + '; }',
      'input, select, textarea {',
      '  background-color: ' + vibe.surface + ' !important;',
      '  color: ' + vibe.text + ' !important;',
      '  border-color: ' + vibe.border + ' !important;',
      '  border-radius: ' + (vibe.radius || '12px') + ' !important;',
      '}'
    ];

    if (!hasCanvas) {
      cssLines.push(
        'header, nav, aside, footer, section, article, main, .card, [class*="bg-white"], [class*="bg-slate-"], [class*="bg-gray-"], [class*="bg-zinc-"], [class*="bg-neutral-"] {',
        '  background-color: ' + vibe.surface + ' !important;',
        '  color: ' + vibe.text + ' !important;',
        '  border-color: ' + vibe.border + ' !important;',
        '}',
        '[class*="rounded-"] {',
        '  border-radius: ' + (vibe.radius || '12px') + ' !important;',
        '}',
        '[class*="text-slate-"], [class*="text-gray-"], [class*="text-zinc-"] {',
        '  color: ' + (lightTheme ? vibe.text : vibe.text) + ' !important;',
        '}',
        'button[class*="bg-indigo-"], button[class*="bg-blue-"], button[class*="bg-violet-"], button[class*="bg-emerald-"], button[class*="bg-slate-9"], .btn-primary {',
        '  background: ' + vibe.accent + ' !important;',
        '  color: ' + accentInk + ' !important;',
        '  border-color: ' + vibe.accent + ' !important;',
        '}'
      );
    } else {
      cssLines.push(
        '.hud, .modal, .panel, [class*="backdrop-blur"] {',
        '  background-color: ' + vibe.surface + ' !important;',
        '  color: ' + vibe.text + ' !important;',
        '  border-color: ' + vibe.border + ' !important;',
        '  border-radius: ' + (vibe.radius || '12px') + ' !important;',
        '}'
      );
    }

    if (!existingStyle) {
      existingStyle = document.createElement('style');
      existingStyle.id = styleId;
      (document.head || document.documentElement).appendChild(existingStyle);
    }
    existingStyle.textContent = cssLines.join('\\n');

    if (scene && T) {
      try {
        if (!scene.userData.__endlockOrigVibe) {
          var capturedLights = [];
          if (typeof scene.traverse === 'function') {
            scene.traverse(function(obj) {
              if (obj && obj.isLight && obj.color && typeof obj.color.getHex === 'function') {
                capturedLights.push({ light: obj, colorHex: obj.color.getHex() });
              }
            });
          }
          scene.userData.__endlockOrigVibe = {
            background: scene.background ? scene.background.clone() : null,
            fog: scene.fog || null,
            lights: capturedLights
          };
        }
        if (typeof vibe.threeBg === 'number' && T.Color) {
          scene.background = new T.Color(vibe.threeBg);
        }
        if (typeof vibe.threeFog === 'number' && T.FogExp2) {
          scene.fog = new T.FogExp2(vibe.threeFog, typeof vibe.threeFogDensity === 'number' ? vibe.threeFogDensity : 0.015);
        }
        if (typeof vibe.threeLight === 'number' && typeof scene.traverse === 'function') {
          scene.traverse(function(obj) {
            if (obj && (obj.isDirectionalLight || obj.isPointLight || obj.isHemisphereLight || obj.isAmbientLight) && obj.color) {
              if (obj.isAmbientLight && typeof vibe.threeFog === 'number') {
                obj.color.setHex(vibe.threeFog).lerp(new T.Color(0xffffff), 0.45);
              } else {
                obj.color.setHex(vibe.threeLight);
              }
            }
          });
        }
      } catch (e) {}
    }

    try {
      window.dispatchEvent(new CustomEvent('endlock:vibechange', { detail: window.ColorHelper.palette }));
    } catch (e) {}
  }

  window.ColorHelper = {
    palette: Object.assign({}, defaultPalette),
    bg: defaultPalette.bg,
    surface: defaultPalette.surface,
    text: defaultPalette.text,
    muted: defaultPalette.muted,
    accent: defaultPalette.accent,
    secondary: defaultPalette.secondary,
    border: defaultPalette.border,
    get: function(role) {
      return window.ColorHelper.palette[role] || window.ColorHelper.palette.accent;
    },
    getTheme: function() {
      return Object.assign({}, window.ColorHelper.palette);
    },
    applyVibe: applyBrandVibeLive
  };

  // -------------------------------------------------------------------------
  // 14) window.UIHelper (toast, modal, chart via Chart.js, exportCSV)
  // -------------------------------------------------------------------------
  var uiToastWrap = null;
  var chartRegistry = {};
  var chartIdSeq = 0;

  function ensureToastContainer() {
    if (uiToastWrap && uiToastWrap.parentNode) return uiToastWrap;
    uiToastWrap = document.createElement('div');
    uiToastWrap.id = '__endlock_uihelper_toasts__';
    uiToastWrap.style.cssText = 'position:fixed;top:18px;right:18px;z-index:2147483640;display:flex;flex-direction:column;gap:8px;max-width:340px;pointer-events:none;font-family:Inter,system-ui,sans-serif;';
    (document.body || document.documentElement).appendChild(uiToastWrap);
    return uiToastWrap;
  }

  function ensureChartJsLoaded() {
    if (window.Chart) return Promise.resolve(window.Chart);
    return new Promise(function(resolve, reject) {
      var existing = document.querySelector('script[src*="chart.js"]');
      if (existing) {
        var tries = 0;
        var poll = setInterval(function() {
          tries++;
          if (window.Chart) { clearInterval(poll); resolve(window.Chart); }
          else if (tries > 60) { clearInterval(poll); reject(new Error('Chart.js failed to initialize.')); }
        }, 100);
        return;
      }
      var s = document.createElement('script');
      s.src = '${CHARTJS_CDN_URL}';
      s.onload = function() {
        if (window.Chart) resolve(window.Chart);
        else reject(new Error('Chart.js loaded without global Chart.'));
      };
      s.onerror = function() { reject(new Error('Could not load Chart.js.')); };
      document.head.appendChild(s);
    });
  }

  function escapeCsvCell(val) {
    var str = val === null || val === undefined ? '' : String(val);
    if (str.indexOf(',') !== -1 || str.indexOf('"') !== -1 || str.indexOf('\\n') !== -1 || str.indexOf('\\r') !== -1) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  window.UIHelper = {
    toast: function(msg, type, durationMs) {
      var wrap = ensureToastContainer();
      var kind = String(type || 'info').toLowerCase();
      var palette = kind === 'success'
        ? { bg: 'rgba(6, 78, 59, 0.94)', border: 'rgba(52, 211, 153, 0.45)', dot: '#34d399' }
        : kind === 'error'
        ? { bg: 'rgba(127, 29, 29, 0.94)', border: 'rgba(248, 113, 113, 0.45)', dot: '#f87171' }
        : kind === 'warning'
        ? { bg: 'rgba(120, 53, 15, 0.94)', border: 'rgba(251, 191, 36, 0.45)', dot: '#fbbf24' }
        : { bg: 'rgba(15, 23, 42, 0.94)', border: 'rgba(129, 140, 248, 0.42)', dot: '#818cf8' };

      var el = document.createElement('div');
      el.style.cssText = 'pointer-events:auto;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:' + palette.bg + ';border:1px solid ' + palette.border + ';color:#f8fafc;font-size:12.5px;font-weight:600;line-height:1.35;box-shadow:0 14px 32px rgba(2,6,23,0.35);backdrop-filter:blur(10px);transform:translateY(-8px);opacity:0;transition:transform 180ms ease,opacity 180ms ease;';
      var dot = document.createElement('span');
      dot.style.cssText = 'width:8px;height:8px;border-radius:9999px;flex-shrink:0;background:' + palette.dot + ';';
      var text = document.createElement('span');
      text.textContent = String(msg || '');
      el.appendChild(dot);
      el.appendChild(text);
      wrap.appendChild(el);
      origRAF(function() {
        el.style.transform = 'translateY(0)';
        el.style.opacity = '1';
      });
      var dur = typeof durationMs === 'number' ? durationMs : 3000;
      setTimeout(function() {
        el.style.transform = 'translateY(-6px)';
        el.style.opacity = '0';
        setTimeout(function() {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, 200);
      }, dur);
      return el;
    },

    modal: function(opts) {
      opts = opts || {};
      var existing = document.getElementById('__endlock_uihelper_modal__');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

      var overlay = document.createElement('div');
      overlay.id = '__endlock_uihelper_modal__';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483635;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(2,6,23,0.68);backdrop-filter:blur(6px);font-family:Inter,system-ui,sans-serif;';

      var card = document.createElement('div');
      card.style.cssText = 'width:100%;max-width:440px;border-radius:20px;background:#0f172a;border:1px solid rgba(255,255,255,0.12);color:#f8fafc;padding:24px;box-shadow:0 24px 64px rgba(0,0,0,0.55);';

      var header = document.createElement('div');
      header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;';
      var titleEl = document.createElement('h3');
      titleEl.textContent = String(opts.title || 'Dialog');
      titleEl.style.cssText = 'margin:0;font-size:17px;font-weight:700;letter-spacing:-0.01em;color:#f8fafc;';
      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = '×';
      closeBtn.setAttribute('aria-label', 'Close');
      closeBtn.style.cssText = 'width:28px;height:28px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.05);color:#cbd5e1;font-size:18px;line-height:1;cursor:pointer;';
      header.appendChild(titleEl);
      header.appendChild(closeBtn);
      card.appendChild(header);

      var body = document.createElement('div');
      body.style.cssText = 'font-size:13.5px;line-height:1.55;color:#cbd5e1;margin-bottom:20px;';
      if (opts.content instanceof Node) {
        body.appendChild(opts.content);
      } else if (typeof opts.content === 'string') {
        if (/<[a-z][\\s\\S]*>/i.test(opts.content)) {
          body.innerHTML = opts.content;
        } else {
          body.textContent = opts.content;
        }
      }
      card.appendChild(body);

      var footer = document.createElement('div');
      footer.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:10px;';

      function closeModal() {
        document.removeEventListener('keydown', onEsc);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }
      function onEsc(e) {
        if (e.key === 'Escape') closeModal();
      }

      if (opts.showCancel !== false) {
        var cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = opts.cancelText || 'Cancel';
        cancelBtn.style.cssText = 'padding:9px 16px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.06);color:#e2e8f0;font-size:12.5px;font-weight:600;cursor:pointer;';
        cancelBtn.onclick = function() {
          if (typeof opts.onCancel === 'function') opts.onCancel();
          closeModal();
        };
        footer.appendChild(cancelBtn);
      }

      var confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.textContent = opts.confirmText || (typeof opts.onConfirm === 'function' ? 'Confirm' : 'Done');
      confirmBtn.style.cssText = 'padding:9px 18px;border-radius:10px;border:0;background:linear-gradient(135deg,#6366f1,#4f46e5);color:#ffffff;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 6px 18px rgba(79,70,229,0.35);';
      confirmBtn.onclick = function() {
        if (typeof opts.onConfirm === 'function') {
          try {
            var res = opts.onConfirm(body, closeModal);
            if (res && typeof res.then === 'function') {
              confirmBtn.disabled = true;
              res.then(function(keepOpen) {
                confirmBtn.disabled = false;
                if (keepOpen !== false) closeModal();
              }).catch(function() {
                confirmBtn.disabled = false;
              });
              return;
            }
            if (res === false) return;
          } catch (e) {
            return;
          }
        }
        closeModal();
      };
      footer.appendChild(confirmBtn);
      card.appendChild(footer);

      overlay.appendChild(card);
      closeBtn.onclick = closeModal;
      overlay.addEventListener('click', function(e) {
        if (e.target === overlay) closeModal();
      });
      document.addEventListener('keydown', onEsc);
      (document.body || document.documentElement).appendChild(overlay);
      return { close: closeModal, el: overlay, body: body };
    },

    chart: function(canvasIdOrEl, cfg) {
      cfg = cfg || {};
      var canvas = typeof canvasIdOrEl === 'string' ? document.getElementById(canvasIdOrEl) : canvasIdOrEl;
      if (!canvas || typeof canvas.getContext !== 'function') return null;

      var regKey = canvas.id || canvas.getAttribute('data-endlock-chart-id');
      if (!regKey) {
        regKey = 'chart_' + (++chartIdSeq);
        canvas.setAttribute('data-endlock-chart-id', regKey);
      }
      if (chartRegistry[regKey] && typeof chartRegistry[regKey].destroy === 'function') {
        try { chartRegistry[regKey].destroy(); } catch (e) {}
        delete chartRegistry[regKey];
      }

      var palette = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
      var chartType = cfg.type || 'line';
      var chartLabels = cfg.labels || (cfg.data && cfg.data.labels) || [];
      var chartDatasets = [];

      if (cfg.data && Array.isArray(cfg.data.datasets)) {
        chartDatasets = cfg.data.datasets;
      } else if (Array.isArray(cfg.datasets)) {
        chartDatasets = cfg.datasets;
      } else {
        var seriesData = Array.isArray(cfg.data) ? cfg.data : [];
        var accent = cfg.color || palette[0];
        var isMultiColor = chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea';
        chartDatasets = [{
          label: cfg.label || 'Value',
          data: seriesData,
          backgroundColor: isMultiColor
            ? seriesData.map(function(_, idx) { return palette[idx % palette.length]; })
            : chartType === 'bar'
            ? accent
            : 'rgba(99, 102, 241, 0.16)',
          borderColor: isMultiColor ? 'rgba(15, 23, 42, 0.6)' : accent,
          borderWidth: 2,
          tension: 0.35,
          fill: chartType === 'line'
        }];
      }

      var isDark = document.documentElement.classList.contains('dark') ||
        (window.getComputedStyle && isLightHex(rgbToHexColor(window.getComputedStyle(document.body || document.documentElement).backgroundColor, '#0f172a')) === false);
      var tickColor = isDark ? '#94a3b8' : '#64748b';
      var gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
      var isPieLike = chartType === 'doughnut' || chartType === 'pie' || chartType === 'polarArea';

      var mergedOptions = Object.assign({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: tickColor, font: { family: 'Inter, system-ui, sans-serif', size: 11 } }
          }
        },
        scales: isPieLike ? undefined : {
          x: {
            ticks: { color: tickColor },
            grid: { color: gridColor }
          },
          y: {
            ticks: { color: tickColor },
            grid: { color: gridColor }
          }
        }
      }, cfg.options || {});

      var chartConfig = {
        type: chartType,
        data: { labels: chartLabels, datasets: chartDatasets },
        options: mergedOptions
      };

      if (window.Chart) {
        try {
          var inst = new window.Chart(canvas.getContext('2d'), chartConfig);
          chartRegistry[regKey] = inst;
          return inst;
        } catch (e) {
          return null;
        }
      }

      ensureChartJsLoaded().then(function(ChartCtor) {
        try {
          if (chartRegistry[regKey] && typeof chartRegistry[regKey].destroy === 'function') {
            chartRegistry[regKey].destroy();
          }
          chartRegistry[regKey] = new ChartCtor(canvas.getContext('2d'), chartConfig);
        } catch (e) {}
      }).catch(function() {});
      return null;
    },

    exportCSV: function(filename, rows) {
      var list = Array.isArray(rows) ? rows : [];
      var safeName = String(filename || 'export.csv').trim() || 'export.csv';
      if (!/\\.csv$/i.test(safeName)) safeName += '.csv';
      var lines = [];

      if (list.length > 0 && Array.isArray(list[0])) {
        for (var i = 0; i < list.length; i++) {
          lines.push(list[i].map(escapeCsvCell).join(','));
        }
      } else if (list.length > 0 && typeof list[0] === 'object' && list[0] !== null) {
        var headers = [];
        var seen = {};
        for (var r = 0; r < list.length; r++) {
          var rowObj = list[r];
          if (rowObj && typeof rowObj === 'object') {
            var keys = Object.keys(rowObj);
            for (var k = 0; k < keys.length; k++) {
              if (!seen[keys[k]]) {
                seen[keys[k]] = true;
                headers.push(keys[k]);
              }
            }
          }
        }
        lines.push(headers.map(escapeCsvCell).join(','));
        for (var j = 0; j < list.length; j++) {
          var item = list[j] || {};
          lines.push(headers.map(function(h) { return escapeCsvCell(item[h]); }).join(','));
        }
      } else {
        lines.push('No data');
      }

      var csvContent = '\\uFEFF' + lines.join('\\n');
      var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = safeName;
      a.style.display = 'none';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      setTimeout(function() {
        if (a.parentNode) a.parentNode.removeChild(a);
        try { URL.revokeObjectURL(url); } catch (e) {}
      }, 250);
      return true;
    }
  };

  // -------------------------------------------------------------------------
  // 15) window.AppHelper (Hash Client Router & Auth Modal persisted via DataHelper)
  // -------------------------------------------------------------------------
  var activeRouterCleanup = null;

  function normalizeRoutePath(rawHashOrPath) {
    var clean = String(rawHashOrPath || '').replace(/^#/, '').trim();
    var qIdx = clean.indexOf('?');
    var pathPart = qIdx >= 0 ? clean.slice(0, qIdx) : clean;
    if (!pathPart) return '/';
    if (pathPart.charAt(0) !== '/') pathPart = '/' + pathPart;
    if (pathPart.length > 1 && pathPart.charAt(pathPart.length - 1) === '/') {
      pathPart = pathPart.slice(0, -1);
    }
    return pathPart;
  }

  function parseRouteQuery(rawHashOrPath) {
    var str = String(rawHashOrPath || '');
    var qIdx = str.indexOf('?');
    var out = {};
    if (qIdx < 0) return out;
    var pairs = str.slice(qIdx + 1).split('&');
    for (var i = 0; i < pairs.length; i++) {
      var eq = pairs[i].indexOf('=');
      if (eq > 0) {
        out[decodeURIComponent(pairs[i].slice(0, eq))] = decodeURIComponent(pairs[i].slice(eq + 1));
      }
    }
    return out;
  }

  window.AppHelper = {
    getRoute: function() {
      return normalizeRoutePath(window.location.hash || '/');
    },

    navigate: function(path) {
      var target = normalizeRoutePath(path);
      var raw = String(path || '');
      var qIdx = raw.indexOf('?');
      var nextHash = '#' + target + (qIdx >= 0 ? raw.slice(qIdx) : '');
      if (window.location.hash === nextHash) {
        try { window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) {}
      } else {
        window.location.hash = nextHash;
      }
      return target;
    },

    router: function(routesMap, opts) {
      if (typeof activeRouterCleanup === 'function') {
        activeRouterCleanup();
      }
      routesMap = routesMap || {};
      opts = opts || {};

      function updateNavLinkStates(currentPath) {
        var links = document.querySelectorAll('[data-route], a[href^="#/"]');
        for (var i = 0; i < links.length; i++) {
          var link = links[i];
          var rawTarget = link.getAttribute('data-route') || link.getAttribute('href') || '';
          var normalized = normalizeRoutePath(rawTarget);
          var isMatch = normalized === currentPath;
          link.setAttribute('data-active', isMatch ? 'true' : 'false');
          if (isMatch) {
            link.setAttribute('aria-current', 'page');
          } else {
            link.removeAttribute('aria-current');
          }
        }
      }

      function renderRoute() {
        var rawHash = window.location.hash || '#/';
        var path = normalizeRoutePath(rawHash);
        var query = parseRouteQuery(rawHash);
        var handler = routesMap[path] || routesMap[path.slice(1)] || routesMap['*'] || routesMap['/'];
        updateNavLinkStates(path);
        if (typeof handler === 'function') {
          var result = handler({ path: path, query: query, navigate: window.AppHelper.navigate });
          var mountEl = opts.container
            ? (typeof opts.container === 'string' ? document.querySelector(opts.container) : opts.container)
            : document.querySelector('[data-router-outlet], #app-view, #router-view');
          if (mountEl) {
            if (typeof result === 'string') {
              mountEl.innerHTML = result;
              hydrateLucideIcons();
            } else if (result instanceof Node) {
              mountEl.innerHTML = '';
              mountEl.appendChild(result);
              hydrateLucideIcons();
            }
          }
        }
      }

      function onDocClick(e) {
        var el = e.target && e.target.closest ? e.target.closest('[data-route]') : null;
        if (!el) return;
        e.preventDefault();
        window.AppHelper.navigate(el.getAttribute('data-route') || '/');
      }

      window.addEventListener('hashchange', renderRoute);
      document.addEventListener('click', onDocClick);

      if (!window.location.hash) {
        try {
          window.history.replaceState(null, '', '#/');
        } catch (e) {
          window.location.hash = '#/';
        }
      }
      renderRoute();

      var cleanup = function() {
        window.removeEventListener('hashchange', renderRoute);
        document.removeEventListener('click', onDocClick);
      };
      activeRouterCleanup = cleanup;

      return {
        navigate: window.AppHelper.navigate,
        back: function() { window.history.back(); },
        forward: function() { window.history.forward(); },
        getRoute: window.AppHelper.getRoute,
        refresh: renderRoute,
        destroy: cleanup
      };
    },

    getUser: function() {
      return window.DataHelper && typeof window.DataHelper.getUser === 'function'
        ? window.DataHelper.getUser()
        : null;
    },

    logout: function(onLogout) {
      if (window.DataHelper && typeof window.DataHelper.setUser === 'function') {
        window.DataHelper.setUser(null);
      }
      window.UIHelper.toast('Signed out successfully', 'info');
      if (typeof onLogout === 'function') onLogout();
    },

    authModal: function(onLoginOrOpts, maybeOpts) {
      var opts = typeof onLoginOrOpts === 'object' && onLoginOrOpts !== null
        ? onLoginOrOpts
        : Object.assign({}, maybeOpts || {}, { onLogin: typeof onLoginOrOpts === 'function' ? onLoginOrOpts : (maybeOpts && maybeOpts.onLogin) });

      var existing = document.getElementById('__endlock_apphelper_auth__');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

      var mode = opts.mode === 'signup' ? 'signup' : 'signin';

      var overlay = document.createElement('div');
      overlay.id = '__endlock_apphelper_auth__';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483636;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(2,6,23,0.72);backdrop-filter:blur(8px);font-family:Inter,system-ui,sans-serif;';

      var card = document.createElement('div');
      card.style.cssText = 'width:100%;max-width:400px;border-radius:22px;background:#0f172a;border:1px solid rgba(255,255,255,0.12);color:#f8fafc;padding:26px;box-shadow:0 25px 70px rgba(0,0,0,0.55);';

      var topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px;';
      var headText = document.createElement('div');
      var titleEl = document.createElement('h3');
      titleEl.textContent = opts.title || 'Welcome Back';
      titleEl.style.cssText = 'margin:0;font-size:19px;font-weight:800;letter-spacing:-0.02em;color:#f8fafc;';
      var subEl = document.createElement('p');
      subEl.textContent = opts.subtitle || 'Sign in or create an account to save your workspace.';
      subEl.style.cssText = 'margin:4px 0 0;font-size:12.5px;color:#94a3b8;';
      headText.appendChild(titleEl);
      headText.appendChild(subEl);

      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = '×';
      closeBtn.style.cssText = 'width:28px;height:28px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.05);color:#cbd5e1;font-size:18px;cursor:pointer;flex-shrink:0;';
      topRow.appendChild(headText);
      topRow.appendChild(closeBtn);
      card.appendChild(topRow);

      var tabsWrap = document.createElement('div');
      tabsWrap.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border-radius:12px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);margin-bottom:16px;';
      var signInTab = document.createElement('button');
      signInTab.type = 'button';
      signInTab.textContent = 'Sign In';
      var signUpTab = document.createElement('button');
      signUpTab.type = 'button';
      signUpTab.textContent = 'Sign Up';
      tabsWrap.appendChild(signInTab);
      tabsWrap.appendChild(signUpTab);
      card.appendChild(tabsWrap);

      var form = document.createElement('form');
      form.style.cssText = 'display:flex;flex-direction:column;gap:12px;';

      var nameWrap = document.createElement('div');
      var nameLbl = document.createElement('label');
      nameLbl.textContent = 'Full Name';
      nameLbl.style.cssText = 'display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#cbd5e1;';
      var nameInp = document.createElement('input');
      nameInp.type = 'text';
      nameInp.placeholder = 'Alex Morgan';
      nameInp.style.cssText = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:13px;outline:none;';
      nameWrap.appendChild(nameLbl);
      nameWrap.appendChild(nameInp);

      var emailWrap = document.createElement('div');
      var emailLbl = document.createElement('label');
      emailLbl.textContent = 'Email Address';
      emailLbl.style.cssText = 'display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#cbd5e1;';
      var emailInp = document.createElement('input');
      emailInp.type = 'email';
      emailInp.required = true;
      emailInp.placeholder = 'alex@company.com';
      emailInp.style.cssText = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:13px;outline:none;';
      emailWrap.appendChild(emailLbl);
      emailWrap.appendChild(emailInp);

      var passWrap = document.createElement('div');
      var passLbl = document.createElement('label');
      passLbl.textContent = 'Password';
      passLbl.style.cssText = 'display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#cbd5e1;';
      var passInp = document.createElement('input');
      passInp.type = 'password';
      passInp.required = true;
      passInp.placeholder = '••••••••';
      passInp.style.cssText = 'width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(15,23,42,0.85);color:#f8fafc;font-size:13px;outline:none;';
      passWrap.appendChild(passLbl);
      passWrap.appendChild(passInp);

      var errEl = document.createElement('div');
      errEl.style.cssText = 'display:none;font-size:12px;font-weight:600;color:#fca5a5;background:rgba(127,29,29,0.4);border:1px solid rgba(248,113,113,0.35);padding:8px 10px;border-radius:8px;';

      var submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.style.cssText = 'margin-top:4px;width:100%;padding:11px 16px;border-radius:12px;border:0;background:linear-gradient(135deg,#6366f1,#4f46e5);color:#ffffff;font-size:13.5px;font-weight:700;cursor:pointer;box-shadow:0 8px 22px rgba(79,70,229,0.35);';

      form.appendChild(nameWrap);
      form.appendChild(emailWrap);
      form.appendChild(passWrap);
      form.appendChild(errEl);
      form.appendChild(submitBtn);
      card.appendChild(form);

      function syncModeUI() {
        var isUp = mode === 'signup';
        signInTab.style.cssText = 'padding:8px;border-radius:9px;border:0;font-size:12.5px;font-weight:700;cursor:pointer;' + (!isUp ? 'background:#4f46e5;color:#ffffff;' : 'background:transparent;color:#94a3b8;');
        signUpTab.style.cssText = 'padding:8px;border-radius:9px;border:0;font-size:12.5px;font-weight:700;cursor:pointer;' + (isUp ? 'background:#4f46e5;color:#ffffff;' : 'background:transparent;color:#94a3b8;');
        nameWrap.style.display = isUp ? 'block' : 'none';
        titleEl.textContent = opts.title || (isUp ? 'Create Account' : 'Welcome Back');
        submitBtn.textContent = isUp ? 'Create Account' : 'Sign In';
        errEl.style.display = 'none';
      }

      signInTab.onclick = function() { mode = 'signin'; syncModeUI(); };
      signUpTab.onclick = function() { mode = 'signup'; syncModeUI(); };
      syncModeUI();

      function closeAuthModal() {
        document.removeEventListener('keydown', onEscAuth);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }
      function onEscAuth(e) {
        if (e.key === 'Escape') closeAuthModal();
      }

      form.onsubmit = function(e) {
        e.preventDefault();
        var emailVal = String(emailInp.value || '').trim().toLowerCase();
        var passVal = String(passInp.value || '').trim();
        var nameVal = String(nameInp.value || '').trim();
        if (!emailVal || emailVal.indexOf('@') === -1) {
          errEl.textContent = 'Please enter a valid email address.';
          errEl.style.display = 'block';
          return;
        }
        if (passVal.length < 4) {
          errEl.textContent = 'Password must be at least 4 characters.';
          errEl.style.display = 'block';
          return;
        }
        var fallbackName = emailVal.split('@')[0].replace(/[._-]+/g, ' ').replace(/\\b\\w/g, function(c) { return c.toUpperCase(); });
        var userObj = {
          id: 'usr_' + Date.now(),
          name: (mode === 'signup' && nameVal) ? nameVal : fallbackName,
          email: emailVal,
          role: 'Member',
          signedInAt: new Date().toISOString()
        };
        if (window.DataHelper && typeof window.DataHelper.setUser === 'function') {
          userObj = window.DataHelper.setUser(userObj) || userObj;
        }
        window.UIHelper.toast('Welcome, ' + userObj.name + '!', 'success');
        closeAuthModal();
        if (typeof opts.onLogin === 'function') {
          opts.onLogin(userObj);
        }
      };

      closeBtn.onclick = closeAuthModal;
      overlay.addEventListener('click', function(e) {
        if (e.target === overlay) closeAuthModal();
      });
      document.addEventListener('keydown', onEscAuth);
      overlay.appendChild(card);
      (document.body || document.documentElement).appendChild(overlay);
      setTimeout(function() {
        if (mode === 'signup') nameInp.focus();
        else emailInp.focus();
      }, 20);
      return { close: closeAuthModal };
    }
  };

  // -------------------------------------------------------------------------
  // 12) window.StoryHelper (Bottom RPG / Visual Novel Dialogue + Branching Choices)
  // -------------------------------------------------------------------------
  var storyTypingTimer = 0;
  var storyBoxEl = null;

  function closeStoryDialogue() {
    if (storyTypingTimer) {
      clearInterval(storyTypingTimer);
      storyTypingTimer = 0;
    }
    if (storyBoxEl && storyBoxEl.parentNode) {
      storyBoxEl.parentNode.removeChild(storyBoxEl);
    }
    storyBoxEl = null;
  }

  window.StoryHelper = {
    close: closeStoryDialogue,
    hide: closeStoryDialogue,
    say: function(optsOrSpeaker, maybeText, maybeChoices, maybeOnChoice) {
      var opts = (optsOrSpeaker && typeof optsOrSpeaker === 'object')
        ? optsOrSpeaker
        : {
            speaker: optsOrSpeaker,
            text: maybeText,
            choices: maybeChoices,
            onChoice: maybeOnChoice
          };
      closeStoryDialogue();

      var speakerText = String(opts.speaker || 'Narrator');
      var fullText = String(opts.text || '');
      var choices = Array.isArray(opts.choices) ? opts.choices : [];
      var speedMs = typeof opts.speed === 'number' ? Math.max(8, opts.speed) : 22;

      var wrap = document.createElement('div');
      wrap.id = '__endlock_story_dialogue__';
      wrap.setAttribute('role', 'dialog');
      wrap.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);width:min(700px,calc(100vw - 28px));z-index:9990;background:rgba(15,23,42,0.92);border:1px solid rgba(56,189,248,0.42);border-radius:18px;padding:16px 20px;color:#f8fafc;font-family:Inter,Cairo,system-ui,sans-serif;box-shadow:0 20px 50px rgba(2,6,23,0.68);backdrop-filter:blur(12px);user-select:none;';

      var topRow = document.createElement('div');
      topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;';

      var speakerBadge = document.createElement('span');
      speakerBadge.textContent = speakerText;
      speakerBadge.style.cssText = 'display:inline-flex;align-items:center;padding:4px 12px;border-radius:9999px;background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#ffffff;font-size:11.5px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;box-shadow:0 4px 12px rgba(79,70,229,0.35);';

      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.innerHTML = '&times;';
      closeBtn.setAttribute('aria-label', 'Close dialogue');
      closeBtn.style.cssText = 'border:0;background:rgba(255,255,255,0.08);color:#cbd5e1;width:26px;height:26px;border-radius:9999px;font-size:16px;line-height:1;cursor:pointer;';
      closeBtn.onclick = function(ev) {
        ev.stopPropagation();
        closeStoryDialogue();
      };

      topRow.appendChild(speakerBadge);
      topRow.appendChild(closeBtn);
      wrap.appendChild(topRow);

      var textEl = document.createElement('p');
      textEl.style.cssText = 'margin:0;font-size:15px;line-height:1.58;color:#e2e8f0;min-height:46px;white-space:pre-wrap;cursor:pointer;';
      wrap.appendChild(textEl);

      var choicesRow = document.createElement('div');
      choicesRow.style.cssText = 'display:none;flex-wrap:wrap;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.12);';
      wrap.appendChild(choicesRow);

      var revealed = false;
      function finishReveal() {
        if (revealed) return;
        revealed = true;
        if (storyTypingTimer) {
          clearInterval(storyTypingTimer);
          storyTypingTimer = 0;
        }
        textEl.textContent = fullText;
        choicesRow.style.display = 'flex';
      }

      if (choices.length > 0) {
        for (var i = 0; i < choices.length; i++) {
          (function(rawChoice, idx) {
            var label = (rawChoice && typeof rawChoice === 'object')
              ? String(rawChoice.label || rawChoice.text || rawChoice.value || ('Choice ' + (idx + 1)))
              : String(rawChoice);
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = label;
            btn.style.cssText = 'padding:8px 14px;border-radius:10px;border:1px solid rgba(56,189,248,0.45);background:rgba(30,41,59,0.9);color:#f8fafc;font-size:12.5px;font-weight:700;cursor:pointer;transition:transform 120ms ease,background-color 120ms ease;';
            btn.onmouseenter = function() { btn.style.background = 'rgba(79,70,229,0.75)'; };
            btn.onmouseleave = function() { btn.style.background = 'rgba(30,41,59,0.9)'; };
            btn.onclick = function(ev) {
              ev.stopPropagation();
              var val = (rawChoice && typeof rawChoice === 'object' && 'value' in rawChoice) ? rawChoice.value : rawChoice;
              closeStoryDialogue();
              if (typeof opts.onChoice === 'function') {
                opts.onChoice(val, idx, rawChoice);
              }
            };
            choicesRow.appendChild(btn);
          })(choices[i], i);
        }
      } else {
        var contBtn = document.createElement('button');
        contBtn.type = 'button';
        contBtn.textContent = opts.continueText || 'Continue →';
        contBtn.style.cssText = 'margin-left:auto;padding:7px 15px;border-radius:10px;border:0;background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#ffffff;font-size:12.5px;font-weight:700;cursor:pointer;';
        contBtn.onclick = function(ev) {
          ev.stopPropagation();
          closeStoryDialogue();
          if (typeof opts.onChoice === 'function') {
            opts.onChoice(null, 0);
          } else if (typeof opts.onComplete === 'function') {
            opts.onComplete();
          }
        };
        choicesRow.appendChild(contBtn);
      }

      wrap.onclick = function() {
        if (!revealed) {
          finishReveal();
        }
      };

      (document.body || document.documentElement).appendChild(wrap);
      storyBoxEl = wrap;

      var charIndex = 0;
      if (!fullText) {
        finishReveal();
      } else {
        storyTypingTimer = setInterval(function() {
          charIndex++;
          textEl.textContent = fullText.slice(0, charIndex);
          if (charIndex % 4 === 1 && fullText.charAt(charIndex - 1).trim()) {
            try {
              if (window.SoundHelper && typeof window.SoundHelper.play === 'function') {
                window.SoundHelper.play('coin', { volume: 0.03 });
              }
            } catch (e) {}
          }
          if (charIndex >= fullText.length) {
            finishReveal();
          }
        }, speedMs);
      }

      return {
        close: closeStoryDialogue,
        skip: finishReveal
      };
    }
  };

  // -------------------------------------------------------------------------
  // 12b) window.GameMaster (Live AI Game Master / Chaos Director)
  // -------------------------------------------------------------------------
  window.GameMaster = (function() {
    var gmTimer = 0;
    var gmBannerTimer = 0;
    var gmToggleEl = null;
    var gmBannerEl = null;
    var gmEnabled = false;
    var gmInFlight = false;
    var gmEventCount = 0;
    var gmLastFallbackIdx = -1;
    var gmOpts = {};
    var gmManualStats = {};
    var gmRestoreTimers = [];
    var gmSavedConfig = {};

    var FALLBACK_TWISTS = [
      { type: 'LOW_GRAVITY', title: 'Low Gravity Anomaly', message: 'Gravity weakens — soar higher on every leap!', durationSec: 8 },
      { type: 'SPEED_SURGE', title: 'Hyper Speed Surge', message: 'Adrenaline overdrive! Movement speed boosted.', durationSec: 7 },
      { type: 'SHIELD_DROP', title: 'Aegis Shield Drop', message: 'Emergency energy barrier online — press the advantage!', durationSec: 8 },
      { type: 'BOSS_TAUNT', title: 'Rival Broadcast', message: '"Impressive reflex. Let us see how you handle the next wave."', durationSec: 6 },
      { type: 'TRIVIA_TWIST', title: 'Director Challenge', message: 'Bonus pulse: keep moving without stopping for 5 seconds!', durationSec: 7 },
      { type: 'NPC_WHISPER', title: 'Scout Transmission', message: '"Stay sharp near the edges — momentum wins close rounds."', durationSec: 6 }
    ];

    var ACCENT_BY_TYPE = {
      LOW_GRAVITY: '#38bdf8',
      SPEED_SURGE: '#f59e0b',
      SHIELD_DROP: '#10b981',
      BOSS_TAUNT: '#f43f5e',
      TRIVIA_TWIST: '#a855f7',
      NPC_WHISPER: '#6366f1'
    };

    function clearConfigRestores() {
      for (var i = 0; i < gmRestoreTimers.length; i++) {
        clearTimeout(gmRestoreTimers[i]);
      }
      gmRestoreTimers = [];
      if (window.GAME_CONFIG && typeof window.GAME_CONFIG === 'object') {
        var keys = Object.keys(gmSavedConfig);
        for (var j = 0; j < keys.length; j++) {
          window.GAME_CONFIG[keys[j]] = gmSavedConfig[keys[j]];
        }
      }
      gmSavedConfig = {};
    }

    function applyConfigMod(key, multiplier, durationSec) {
      if (gmOpts.autoApplyConfig === false) return;
      var cfg = window.GAME_CONFIG;
      if (!cfg || typeof cfg !== 'object' || typeof cfg[key] !== 'number' || !isFinite(cfg[key])) return;
      if (!(key in gmSavedConfig)) {
        gmSavedConfig[key] = cfg[key];
      }
      var base = gmSavedConfig[key];
      cfg[key] = Number((base * multiplier).toFixed(3));
      var tid = setTimeout(function() {
        if (window.GAME_CONFIG && key in gmSavedConfig) {
          window.GAME_CONFIG[key] = gmSavedConfig[key];
          delete gmSavedConfig[key];
        }
      }, Math.max(3, Math.min(14, durationSec || 8)) * 1000);
      gmRestoreTimers.push(tid);
    }

    function updateToggleAppearance() {
      if (!gmToggleEl) return;
      var hasMiniMap = Boolean(document.getElementById('__endlock_minimap_wrap__'));
      gmToggleEl.style.right = hasMiniMap ? '152px' : '14px';
      gmToggleEl.textContent = gmEnabled ? '🎭 AI Director: ON' : '🎭 AI Director: OFF';
      gmToggleEl.setAttribute('aria-pressed', gmEnabled ? 'true' : 'false');
      gmToggleEl.style.background = gmEnabled ? 'rgba(30,27,75,0.92)' : 'rgba(15,23,42,0.82)';
      gmToggleEl.style.borderColor = gmEnabled ? 'rgba(129,140,248,0.65)' : 'rgba(148,163,184,0.28)';
      gmToggleEl.style.color = gmEnabled ? '#e0e7ff' : '#cbd5e1';
    }

    function ensureTogglePill() {
      if (gmOpts.showToggle === false) return;
      if (gmToggleEl && gmToggleEl.parentNode) {
        updateToggleAppearance();
        return;
      }
      var old = document.getElementById('__endlock_gm_toggle__');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var btn = document.createElement('button');
      btn.id = '__endlock_gm_toggle__';
      btn.type = 'button';
      btn.setAttribute('data-endlock-ui', 'gamemaster');
      btn.style.cssText = 'position:fixed;top:14px;right:14px;z-index:9945;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:9999px;border:1px solid rgba(129,140,248,0.65);font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;font-size:11.5px;font-weight:700;letter-spacing:0.01em;cursor:pointer;box-shadow:0 8px 24px rgba(2,6,23,0.42);transition:background-color 160ms ease,border-color 160ms ease,transform 120ms ease;pointer-events:auto;user-select:none;';
      btn.addEventListener('click', function(ev) {
        ev.stopPropagation();
        setEnabled(!gmEnabled);
      });
      (document.body || document.documentElement).appendChild(btn);
      gmToggleEl = btn;
      updateToggleAppearance();
    }

    function showBanner(twist) {
      if (!twist) return;
      if (gmBannerTimer) {
        clearTimeout(gmBannerTimer);
        gmBannerTimer = 0;
      }
      if (gmBannerEl && gmBannerEl.parentNode) {
        gmBannerEl.parentNode.removeChild(gmBannerEl);
      }
      var accent = ACCENT_BY_TYPE[twist.type] || '#6366f1';
      var banner = document.createElement('div');
      banner.id = '__endlock_gm_banner__';
      banner.setAttribute('data-endlock-ui', 'gamemaster');
      banner.setAttribute('role', 'status');
      banner.style.cssText = 'position:fixed;top:62px;left:50%;transform:translate(-50%,-10px);opacity:0;z-index:9946;width:min(420px,calc(100vw - 28px));border-radius:14px;background:rgba(9,13,26,0.95);border:1px solid ' + accent + ';box-shadow:0 18px 42px rgba(2,6,23,0.65);overflow:hidden;pointer-events:none;font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;transition:opacity 240ms ease,transform 240ms ease;';

      var inner = document.createElement('div');
      inner.style.cssText = 'padding:11px 16px 10px;';

      var kicker = document.createElement('div');
      kicker.textContent = '🎭 AI DIRECTOR · ' + String(twist.type || 'EVENT').replace(/_/g, ' ');
      kicker.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:0.08em;color:' + accent + ';margin-bottom:2px;';

      var titleEl = document.createElement('div');
      titleEl.textContent = String(twist.title || 'Dynamic Twist');
      titleEl.style.cssText = 'font-size:15px;font-weight:800;color:#f8fafc;line-height:1.25;';

      var msgEl = document.createElement('div');
      msgEl.textContent = String(twist.message || '');
      msgEl.style.cssText = 'margin-top:3px;font-size:12.5px;font-weight:500;color:#cbd5e1;line-height:1.4;';

      var barTrack = document.createElement('div');
      barTrack.style.cssText = 'height:3px;width:100%;background:rgba(255,255,255,0.08);';
      var barFill = document.createElement('div');
      barFill.style.cssText = 'height:100%;width:100%;background:' + accent + ';transition:width 4400ms linear;';
      barTrack.appendChild(barFill);

      inner.appendChild(kicker);
      inner.appendChild(titleEl);
      if (msgEl.textContent) inner.appendChild(msgEl);
      banner.appendChild(inner);
      banner.appendChild(barTrack);
      (document.body || document.documentElement).appendChild(banner);
      gmBannerEl = banner;

      origRAF(function() {
        if (!gmBannerEl) return;
        gmBannerEl.style.opacity = '1';
        gmBannerEl.style.transform = 'translate(-50%,0)';
        origRAF(function() {
          barFill.style.width = '0%';
        });
      });

      gmBannerTimer = setTimeout(function() {
        if (!gmBannerEl) return;
        gmBannerEl.style.opacity = '0';
        gmBannerEl.style.transform = 'translate(-50%,-8px)';
        var targetEl = gmBannerEl;
        setTimeout(function() {
          if (targetEl && targetEl.parentNode) targetEl.parentNode.removeChild(targetEl);
          if (gmBannerEl === targetEl) gmBannerEl = null;
        }, 260);
      }, 4500);
    }

    function pickFallbackTwist() {
      var idx = Math.floor(Math.random() * FALLBACK_TWISTS.length);
      if (idx === gmLastFallbackIdx) {
        idx = (idx + 1) % FALLBACK_TWISTS.length;
      }
      gmLastFallbackIdx = idx;
      var base = FALLBACK_TWISTS[idx];
      return {
        type: base.type,
        title: base.title,
        message: base.message,
        durationSec: base.durationSec,
        source: 'fallback'
      };
    }

    function collectStats() {
      var stats = {
        score: currentScore,
        wave: (window.GAME_CONFIG && typeof window.GAME_CONFIG.wave === 'number') ? window.GAME_CONFIG.wave : 1,
        eventCount: gmEventCount
      };
      try {
        var keys = Object.keys(gmManualStats);
        for (var i = 0; i < keys.length; i++) stats[keys[i]] = gmManualStats[keys[i]];
        if (typeof gmOpts.getStats === 'function') {
          var custom = gmOpts.getStats();
          if (custom && typeof custom === 'object') {
            var ck = Object.keys(custom);
            for (var j = 0; j < ck.length; j++) stats[ck[j]] = custom[ck[j]];
          }
        }
      } catch (e) {}
      return stats;
    }

    function parseAiTwist(rawText) {
      if (!rawText || typeof rawText !== 'string') return null;
      var start = rawText.indexOf('{');
      var end = rawText.lastIndexOf('}');
      if (start === -1 || end <= start) return null;
      try {
        var obj = JSON.parse(rawText.slice(start, end + 1));
        var allowed = ['LOW_GRAVITY', 'SPEED_SURGE', 'SHIELD_DROP', 'BOSS_TAUNT', 'TRIVIA_TWIST', 'NPC_WHISPER'];
        var type = String(obj.type || '').toUpperCase().trim();
        if (allowed.indexOf(type) === -1) type = allowed[Math.floor(Math.random() * allowed.length)];
        var title = String(obj.title || '').trim().slice(0, 44);
        var message = String(obj.message || '').trim().slice(0, 120);
        if (!title || !message) return null;
        var dur = Number(obj.durationSec);
        return {
          type: type,
          title: title,
          message: message,
          durationSec: isFinite(dur) ? Math.max(4, Math.min(12, Math.round(dur))) : 8,
          source: 'ai'
        };
      } catch (e) {
        return null;
      }
    }

    function dispatchTwist(twist) {
      if (!twist) return;
      gmEventCount++;
      if (twist.type === 'LOW_GRAVITY') applyConfigMod('gravity', 0.55, twist.durationSec);
      else if (twist.type === 'SPEED_SURGE') applyConfigMod('speed', 1.35, twist.durationSec);
      showBanner(twist);
      try {
        if (window.SoundHelper && typeof window.SoundHelper.play === 'function') {
          window.SoundHelper.play('win');
        }
      } catch (e) {}
      try {
        if (typeof gmOpts.onTwist === 'function') {
          gmOpts.onTwist(twist);
        }
      } catch (e) {}
    }

    function triggerNow() {
      if (gmInFlight) return Promise.resolve(null);
      gmInFlight = true;
      updateToggleAppearance();
      var stats = collectStats();
      var promptText = 'Current game stats: ' + JSON.stringify(stats) +
        (gmOpts.genre ? ' | Genre: ' + String(gmOpts.genre).slice(0, 40) : '') +
        (gmOpts.gameTitle ? ' | Title: ' + String(gmOpts.gameTitle).slice(0, 50) : '') +
        '. Generate ONE exciting, family-friendly mid-game twist as strict JSON ONLY: {"type":"LOW_GRAVITY|SPEED_SURGE|SHIELD_DROP|BOSS_TAUNT|TRIVIA_TWIST|NPC_WHISPER","title":"2-4 words","message":"one punchy sentence under 100 chars","durationSec":8}.';

      var useAi = window.EndlockAI && typeof window.EndlockAI.ask === 'function' &&
        !(typeof window.location === 'object' && window.location.protocol === 'file:');

      var fetchPromise = useAi
        ? Promise.race([
            window.EndlockAI.ask(promptText, {
              system: 'You are a witty live arcade Game Master. Return valid minified JSON only, zero markdown fences, zero prose.',
              maxTokens: 140
            }),
            new Promise(function(_, reject) { setTimeout(function() { reject(new Error('timeout')); }, 5500); })
          ])
        : Promise.reject(new Error('offline'));

      return fetchPromise.then(function(raw) {
        gmInFlight = false;
        var twist = parseAiTwist(raw) || pickFallbackTwist();
        if (gmEnabled || gmOpts._manualTrigger) {
          dispatchTwist(twist);
        }
        return twist;
      }).catch(function() {
        gmInFlight = false;
        var fallback = pickFallbackTwist();
        if (gmEnabled || gmOpts._manualTrigger) {
          dispatchTwist(fallback);
        }
        return fallback;
      });
    }

    function scheduleLoop() {
      if (gmTimer) {
        clearInterval(gmTimer);
        gmTimer = 0;
      }
      if (!gmEnabled) return;
      var intervalMs = typeof gmOpts.intervalMs === 'number' ? Math.max(5000, gmOpts.intervalMs) : 15000;
      gmTimer = setInterval(function() {
        if (!gmEnabled || watchdogPaused || document.hidden || gmInFlight) return;
        triggerNow();
      }, intervalMs);
    }

    function setEnabled(next) {
      gmEnabled = Boolean(next);
      updateToggleAppearance();
      if (gmEnabled) {
        scheduleLoop();
      } else {
        if (gmTimer) {
          clearInterval(gmTimer);
          gmTimer = 0;
        }
        clearConfigRestores();
      }
    }

    function destroy() {
      gmEnabled = false;
      gmInFlight = false;
      if (gmTimer) { clearInterval(gmTimer); gmTimer = 0; }
      if (gmBannerTimer) { clearTimeout(gmBannerTimer); gmBannerTimer = 0; }
      clearConfigRestores();
      if (gmToggleEl && gmToggleEl.parentNode) gmToggleEl.parentNode.removeChild(gmToggleEl);
      if (gmBannerEl && gmBannerEl.parentNode) gmBannerEl.parentNode.removeChild(gmBannerEl);
      gmToggleEl = null;
      gmBannerEl = null;
    }

    return {
      init: function(optsOrFn) {
        destroy();
        gmOpts = typeof optsOrFn === 'function' ? { onTwist: optsOrFn } : (optsOrFn && typeof optsOrFn === 'object' ? Object.assign({}, optsOrFn) : {});
        gmEventCount = 0;
        gmEnabled = gmOpts.enabled !== false;
        if (document.body) {
          ensureTogglePill();
        } else {
          window.addEventListener('DOMContentLoaded', ensureTogglePill, { once: true });
        }
        if (gmEnabled) scheduleLoop();
        return {
          setEnabled: setEnabled,
          isEnabled: function() { return gmEnabled; },
          triggerNow: function() {
            gmOpts._manualTrigger = true;
            return triggerNow().finally(function() { gmOpts._manualTrigger = false; });
          },
          destroy: destroy
        };
      },
      setEnabled: setEnabled,
      isEnabled: function() { return gmEnabled; },
      setStats: function(patch) {
        if (patch && typeof patch === 'object') {
          Object.assign(gmManualStats, patch);
        }
      },
      triggerNow: function() {
        gmOpts._manualTrigger = true;
        return triggerNow().finally(function() { gmOpts._manualTrigger = false; });
      },
      showBanner: showBanner,
      destroy: destroy
    };
  })();

  // -------------------------------------------------------------------------
  // 12c) Autonomous 8-Second AI Playtest Bot (triggered by PreviewFrame)
  // -------------------------------------------------------------------------
  var activePlaytestStop = null;

  function startAutonomousPlaytest(runId, durationMs) {
    if (typeof activePlaytestStop === 'function') {
      try { activePlaytestStop(false); } catch (e) {}
    }
    var totalMs = typeof durationMs === 'number' && durationMs >= 2000 ? Math.min(15000, durationMs) : 8000;
    var startedAt = performance.now();
    var startRafCalls = userRafCalls;
    var rafFrames = 0;
    var stopped = false;
    var heldKeys = {};
    var capturedErrors = [];
    var stepTimer = 0;
    var endTimer = 0;
    var recheckStartTimer = 0;
    var postStartScoreTimer = 0;

    function pushErr(msg) {
      var clean = String(msg || '').trim();
      if (!clean) return;
      if (clean.indexOf('cdn.tailwindcss.com should not be used') !== -1) return;
      if (capturedErrors.indexOf(clean) === -1 && capturedErrors.length < 20) {
        capturedErrors.push(clean.slice(0, 300));
      }
    }

    function onBotError(ev) {
      if (ev && ev.message) pushErr(ev.message);
    }
    function onBotRejection(ev) {
      var r = ev && ev.reason;
      pushErr(r && r.message ? r.message : String(r || 'Unhandled rejection'));
    }
    window.addEventListener('error', onBotError);
    window.addEventListener('unhandledrejection', onBotRejection);

    function emitProgress(action) {
      try {
        window.parent.postMessage({
          __aiPlaytestProgress: true,
          runId: runId,
          elapsedMs: Math.round(performance.now() - startedAt),
          totalMs: totalMs,
          action: action
        }, '*');
      } catch (e) {}
    }

    function isVisibleEl(el) {
      if (!el || !el.getBoundingClientRect) return false;
      var style = window.getComputedStyle(el);
      if (!style || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
      var r = el.getBoundingClientRect();
      return r.width > 4 && r.height > 4;
    }

    function findPrimaryCanvas() {
      var canvases = document.querySelectorAll('canvas');
      var best = null;
      var bestArea = 0;
      for (var i = 0; i < canvases.length; i++) {
        var c = canvases[i];
        if (c.id === '__endlock_minimap_canvas__') continue;
        var r = c.getBoundingClientRect();
        var area = Math.max(c.width * c.height, r.width * r.height);
        if (area > bestArea && (r.width >= 32 || c.width >= 32) && (r.height >= 32 || c.height >= 32)) {
          bestArea = area;
          best = c;
        }
      }
      return best;
    }

    function sampleCanvasSignature() {
      var c = findPrimaryCanvas();
      if (!c) return null;
      try {
        var probe = document.createElement('canvas');
        probe.width = 16;
        probe.height = 16;
        var pctx = probe.getContext('2d');
        if (!pctx) return null;
        pctx.drawImage(c, 0, 0, 16, 16);
        var data = pctx.getImageData(0, 0, 16, 16).data;
        var sig = '';
        for (var i = 0; i < data.length; i += 32) {
          sig += data[i] + ',' + data[i + 1] + ',' + data[i + 2] + ';';
        }
        return sig;
      } catch (e) {
        return null;
      }
    }

    function readScoreSnapshot() {
      var parts = ['gh:' + currentScore];
      try {
        var matchHud = document.getElementById('__endlock_match_hud__');
        if (matchHud) parts.push('mh:' + (matchHud.textContent || '').trim());
        var nodes = document.querySelectorAll('[id*="score" i],[class*="score" i],[id*="point" i],[id*="coin" i],[id*="kill" i],[id*="wave" i],[id*="level" i],[data-score]');
        for (var i = 0; i < Math.min(nodes.length, 16); i++) {
          var n = nodes[i];
          if (n.closest && n.closest('[data-endlock-ui="gamemaster"]')) continue;
          var txt = (n.textContent || '').replace(/\\s+/g, ' ').trim();
          if (txt && txt.length <= 48) parts.push(txt);
        }
        if (typeof window.score === 'number') parts.push('ws:' + window.score);
      } catch (e) {}
      return parts.join('|');
    }

    function sendKey(type, code, key) {
      try {
        var ev = new KeyboardEvent(type, { code: code, key: key, bubbles: true, cancelable: true });
        window.dispatchEvent(ev);
        document.dispatchEvent(ev);
        var target = document.activeElement || findPrimaryCanvas() || document.body;
        if (target && target !== window && target !== document) target.dispatchEvent(ev);
      } catch (e) {}
    }

    function pressKey(code, key) {
      if (heldKeys[code]) return;
      heldKeys[code] = key;
      sendKey('keydown', code, key);
    }

    function releaseKey(code) {
      if (!heldKeys[code]) return;
      var k = heldKeys[code];
      delete heldKeys[code];
      sendKey('keyup', code, k);
    }

    function releaseAllKeys() {
      var codes = Object.keys(heldKeys);
      for (var i = 0; i < codes.length; i++) releaseKey(codes[i]);
    }

    function clickElement(el) {
      if (!el) return;
      try {
        var r = el.getBoundingClientRect();
        var cx = r.left + r.width * 0.5;
        var cy = r.top + r.height * 0.5;
        el.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx, clientY: cy, bubbles: true, cancelable: true, button: 0 }));
        el.dispatchEvent(new MouseEvent('mousedown', { clientX: cx, clientY: cy, bubbles: true, cancelable: true, button: 0 }));
        el.dispatchEvent(new PointerEvent('pointerup', { clientX: cx, clientY: cy, bubbles: true, cancelable: true, button: 0 }));
        el.dispatchEvent(new MouseEvent('mouseup', { clientX: cx, clientY: cy, bubbles: true, cancelable: true, button: 0 }));
        if (typeof el.click === 'function') el.click();
      } catch (e) {}
    }

    function tryClickStartButton() {
      var startRegex = /^(?:(?:start|play|play now|start game|begin|continue|launch|kick off|new game|play again|retry|go|enter)\\b|ابدا|ابدأ|العب)/i;
      var candidates = document.querySelectorAll('button, [role="button"], a');
      var best = null;
      var bestArea = 0;
      for (var i = 0; i < candidates.length; i++) {
        var el = candidates[i];
        if (el.id === '__endlock_gm_toggle__' || (el.closest && el.closest('[data-endlock-ui="gamemaster"]'))) continue;
        if (!isVisibleEl(el)) continue;
        var txt = (el.textContent || '').replace(/\\s+/g, ' ').trim();
        if (txt && txt.length <= 36 && startRegex.test(txt)) {
          var r = el.getBoundingClientRect();
          var area = r.width * r.height;
          if (area > bestArea) {
            bestArea = area;
            best = el;
          }
        }
      }
      if (best) {
        clickElement(best);
        return true;
      }
      return false;
    }

    function countOverflowElements() {
      var vw = window.innerWidth || document.documentElement.clientWidth || 0;
      if (!vw) return 0;
      var count = 0;
      try {
        var all = document.querySelectorAll('body *');
        var limit = Math.min(all.length, 400);
        for (var i = 0; i < limit; i++) {
          var el = all[i];
          var tag = (el.tagName || '').toUpperCase();
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'META' || tag === 'BR' || tag === 'OPTION' || tag === 'CANVAS' || tag === 'SVG' || tag === 'PATH') continue;
          if (el.closest && el.closest('[data-endlock-ui="gamemaster"]')) continue;
          if (!isVisibleEl(el)) continue;
          var r = el.getBoundingClientRect();
          if (r.right <= vw + 2 && r.left >= -2) continue;
          // Ignore elements properly clipped by a scrollable/hidden ancestor
          var clipped = false;
          var p = el.parentElement;
          while (p && p !== document.body && p !== document.documentElement) {
            var ps = window.getComputedStyle(p);
            if (ps && (ps.overflowX === 'hidden' || ps.overflowX === 'auto' || ps.overflowX === 'scroll' || ps.overflowX === 'clip')) {
              clipped = true;
              break;
            }
            p = p.parentElement;
          }
          if (!clipped) count++;
        }
      } catch (e) {}
      return count;
    }

    var initialScoreSnap = readScoreSnapshot();
    var postStartScoreSnap = initialScoreSnap;
    var initialCanvasSig = sampleCanvasSignature();
    var canvasPixelsChanged = false;
    var scoreChanged = false;

    function countFrame() {
      if (stopped) return;
      rafFrames++;
      origRAF(countFrame);
    }
    origRAF(countFrame);

    emitProgress('Clicking Start / Play…');
    try { window.focus(); } catch (e) {}
    var clickedStart = tryClickStartButton();
    var primaryCanvas = findPrimaryCanvas();
    if (primaryCanvas) {
      try { primaryCanvas.focus(); } catch (e) {}
      if (!clickedStart) clickElement(primaryCanvas);
    }
    if (!clickedStart) {
      sendKey('keydown', 'Enter', 'Enter');
      setTimeout(function() { if (!stopped) sendKey('keyup', 'Enter', 'Enter'); }, 80);
    }

    recheckStartTimer = setTimeout(function() {
      if (!stopped) {
        tryClickStartButton();
        postStartScoreSnap = readScoreSnapshot();
      }
    }, 1100);

    postStartScoreTimer = setTimeout(function() {
      if (!stopped) {
        var nowSnap = readScoreSnapshot();
        if (nowSnap !== initialScoreSnap) scoreChanged = true;
        var sig = sampleCanvasSignature();
        if (initialCanvasSig && sig && sig !== initialCanvasSig) canvasPixelsChanged = true;
      }
    }, 600);

    var patterns = [
      { keys: [['KeyW', 'w'], ['ArrowUp', 'ArrowUp']], label: 'Testing forward movement…' },
      { keys: [['KeyD', 'd'], ['ArrowRight', 'ArrowRight']], label: 'Testing strafe / steer right…' },
      { keys: [['KeyW', 'w'], ['KeyD', 'd']], label: 'Testing diagonal movement…' },
      { keys: [['KeyA', 'a'], ['ArrowLeft', 'ArrowLeft']], label: 'Testing strafe / steer left…' },
      { keys: [['KeyS', 's'], ['ArrowDown', 'ArrowDown']], label: 'Testing reverse movement…' },
      { keys: [['KeyW', 'w'], ['KeyA', 'a']], label: 'Testing maneuver & action…' }
    ];
    var stepIdx = 0;

    function runStep() {
      if (stopped) return;
      releaseAllKeys();
      var pat = patterns[stepIdx % patterns.length];
      for (var i = 0; i < pat.keys.length; i++) {
        pressKey(pat.keys[i][0], pat.keys[i][1]);
      }
      if (stepIdx % 2 === 1) {
        pressKey('Space', ' ');
        setTimeout(function() { if (!stopped) releaseKey('Space'); }, 140);
      }

      var c = findPrimaryCanvas() || document.body;
      if (c && c.getBoundingClientRect) {
        var r = c.getBoundingClientRect();
        var angle = stepIdx * 0.9;
        var mx = r.left + r.width * (0.5 + Math.cos(angle) * 0.24);
        var my = r.top + r.height * (0.5 + Math.sin(angle) * 0.18);
        try {
          c.dispatchEvent(new PointerEvent('pointermove', { clientX: mx, clientY: my, bubbles: true }));
          c.dispatchEvent(new MouseEvent('mousemove', { clientX: mx, clientY: my, bubbles: true }));
          if (stepIdx % 3 === 0) {
            c.dispatchEvent(new PointerEvent('pointerdown', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
            c.dispatchEvent(new MouseEvent('mousedown', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
            setTimeout(function() {
              if (stopped) return;
              try {
                c.dispatchEvent(new PointerEvent('pointerup', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
                c.dispatchEvent(new MouseEvent('mouseup', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
                c.dispatchEvent(new MouseEvent('click', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
              } catch (e) {}
            }, 90);
          }
        } catch (e) {}
      }

      var curSnap = readScoreSnapshot();
      if (curSnap !== initialScoreSnap || curSnap !== postStartScoreSnap) {
        scoreChanged = true;
      }
      if (!canvasPixelsChanged) {
        var curSig = sampleCanvasSignature();
        if (initialCanvasSig && curSig && curSig !== initialCanvasSig) {
          canvasPixelsChanged = true;
        }
      }

      emitProgress(pat.label);
      stepIdx++;
      stepTimer = setTimeout(runStep, 420);
    }

    stepTimer = setTimeout(runStep, 350);

    function finish(shouldReport) {
      if (stopped) return;
      stopped = true;
      activePlaytestStop = null;
      if (stepTimer) clearTimeout(stepTimer);
      if (endTimer) clearTimeout(endTimer);
      if (recheckStartTimer) clearTimeout(recheckStartTimer);
      if (postStartScoreTimer) clearTimeout(postStartScoreTimer);
      releaseAllKeys();
      window.removeEventListener('error', onBotError);
      window.removeEventListener('unhandledrejection', onBotRejection);
      if (!shouldReport) return;

      var elapsedMs = Math.max(250, performance.now() - startedAt);
      var avgFps = Math.max(0, Math.round((rafFrames * 1000) / elapsedMs));
      var rafDelta = userRafCalls - startRafCalls;
      var hasCanvas = Boolean(findPrimaryCanvas());
      var canvasActive = hasCanvas && (canvasPixelsChanged || rafDelta >= 12);
      var finalSnap = readScoreSnapshot();
      if (finalSnap !== initialScoreSnap || finalSnap !== postStartScoreSnap) scoreChanged = true;
      var overflowElements = countOverflowElements();

      try {
        window.parent.postMessage({
          __aiPlaytestResult: true,
          runId: runId,
          report: {
            duration: '8s',
            avgFps: avgFps,
            scoreChanged: scoreChanged,
            canvasActive: canvasActive,
            overflowElements: overflowElements,
            runtimeErrors: capturedErrors
          }
        }, '*');
      } catch (e) {}
    }

    activePlaytestStop = finish;
    endTimer = setTimeout(function() { finish(true); }, totalMs);
  }

${GENRE_AND_FILE_HELPERS_SCRIPT}
${APP_ENGINE_HELPERS_SCRIPT}

  // -------------------------------------------------------------------------
  // 23) High-Craft SportsHelper Override (Curved Stadium & Complete Match)
  // -------------------------------------------------------------------------
  if (window.SportsHelper) {
    window.SportsHelper.createStadium = function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var w = opts.width || 54, len = opts.length || 84;
      var goalHalfW = opts.goalHalfW || 4.4, goalH = opts.goalH || 3.0, goalDepth = opts.goalDepth || 2.6;
      var goalZ = len * 0.5 - 2.0;
      var group = T ? new T.Group() : null;
      var crowdPoints = null;
      if (scene && T && group) {
        group.name = 'StadiumWorld';
        if (window.AssetHelper) window.AssetHelper.setSkybox(scene, opts.skybox || 'emerald');
        if (window.EffectsHelper) {
          window.EffectsHelper.applyStudioLighting(scene, window.__ENDLOCK_LAST_RENDERER__, {
            palette: 'emerald', shadowBounds: 68, exposure: 1.12, keepFog: true
          });
        }
        var pal = window.TextureHelper.getPalette('emerald');

        // Extended outer ground apron
        var apronGeo = new T.PlaneGeometry(420, 420);
        apronGeo.rotateX(-Math.PI * 0.5);
        var apron = new T.Mesh(apronGeo, new T.MeshStandardMaterial({ color: 0x07121d, roughness: 0.96, metalness: 0.04 }));
        apron.position.y = -0.18;
        apron.receiveShadow = true;
        group.add(apron);

        // Surround asphalt track
        var trackGeo = new T.PlaneGeometry(w + 20, len + 20);
        trackGeo.rotateX(-Math.PI * 0.5);
        var trackMat = window.TextureHelper.getMaterial('asphalt', pal, { color: 0x162436, lanes: false, repeat: [12, 16] });
        var track = new T.Mesh(trackGeo, trackMat);
        track.position.y = -0.04;
        track.receiveShadow = true;
        group.add(track);

        // Crisp striped turf pitch with full markings
        var pitchGeo = new T.PlaneGeometry(w, len, 1, 1);
        pitchGeo.rotateX(-Math.PI * 0.5);
        var pitchMat = new T.MeshStandardMaterial({
          map: window.TextureHelper.createPitchTexture(),
          color: 0xffffff, roughness: 0.88, metalness: 0.02
        });
        var pitch = new T.Mesh(pitchGeo, pitchMat);
        pitch.name = 'StadiumPitch';
        pitch.receiveShadow = true;
        group.add(pitch);

        // Perimeter LED advertising boards
        var boardMat = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.4 });
        var ledMat = new T.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.85, roughness: 0.25 });
        var boardSpecs = [
          [w + 8, 1.1, 0.5, 0, -(len * 0.5 + 4.5)],
          [w + 8, 1.1, 0.5, 0, (len * 0.5 + 4.5)],
          [0.5, 1.1, len + 8, -(w * 0.5 + 4.5), 0],
          [0.5, 1.1, len + 8, (w * 0.5 + 4.5), 0]
        ];
        for (var bi = 0; bi < boardSpecs.length; bi++) {
          var bs = boardSpecs[bi];
          var bMesh = new T.Mesh(new T.BoxGeometry(bs[0], bs[1], bs[2]), boardMat);
          bMesh.position.set(bs[3], 0.55, bs[4]);
          var lMesh = new T.Mesh(new T.BoxGeometry(bs[0] + (bs[0] < 1 ? 0.08 : -0.4), 0.22, bs[2] + (bs[2] < 1 ? 0.08 : -0.4)), ledMat);
          lMesh.position.set(bs[3], 0.85, bs[4]);
          group.add(bMesh, lMesh);
        }

        // Curved 3-tier oval stadium bowl & overhanging roof canopy (LatheGeometry)
        var rx = w * 0.5 + 8.5, rz = len * 0.5 + 9.5;
        var shellMat = window.TextureHelper.getMaterial('metal', pal, { color: 0x1e293b, roughness: 0.42, metalness: 0.65, side: T.DoubleSide });
        if (T.LatheGeometry && T.Vector2) {
          var bowlPts = [
            new T.Vector2(1.0, 0.0), new T.Vector2(1.02, 1.4),
            new T.Vector2(1.18, 4.6), new T.Vector2(1.22, 4.9),
            new T.Vector2(1.38, 9.2), new T.Vector2(1.42, 9.6),
            new T.Vector2(1.56, 14.4), new T.Vector2(1.6, 14.4),
            new T.Vector2(1.6, 0.0)
          ];
          var bowlGeo = new T.LatheGeometry(bowlPts, 56);
          var bowlMat = new T.MeshStandardMaterial({
            map: window.TextureHelper.createCrowdTexture(pal),
            color: 0xffffff, roughness: 0.84, metalness: 0.06, side: T.DoubleSide
          });
          var bowl = new T.Mesh(bowlGeo, bowlMat);
          bowl.name = 'StadiumBowl';
          bowl.scale.set(rx, 1, rz);
          bowl.receiveShadow = true;
          group.add(bowl);

          var facadeGeo = new T.LatheGeometry([
            new T.Vector2(1.61, 0), new T.Vector2(1.65, 8.0), new T.Vector2(1.62, 15.2)
          ], 48);
          var facade = new T.Mesh(facadeGeo, shellMat);
          facade.scale.set(rx, 1, rz);
          group.add(facade);

          // Overhanging cantilevered roof canopy + glowing inner fascia
          var roofGeo = new T.LatheGeometry([
            new T.Vector2(1.66, 17.6), new T.Vector2(1.42, 17.9),
            new T.Vector2(1.12, 16.4), new T.Vector2(1.12, 15.9),
            new T.Vector2(1.42, 17.2), new T.Vector2(1.66, 16.9)
          ], 56);
          var roofMat = new T.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.55, side: T.DoubleSide });
          var roof = new T.Mesh(roofGeo, roofMat);
          roof.name = 'StadiumRoof';
          roof.scale.set(rx, 1, rz);
          group.add(roof);

          var fasciaGeo = new T.LatheGeometry([new T.Vector2(1.11, 15.85), new T.Vector2(1.11, 16.35)], 56);
          var fascia = new T.Mesh(fasciaGeo, new T.MeshStandardMaterial({
            color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 1.0, side: T.DoubleSide
          }));
          fascia.scale.set(rx, 1, rz);
          group.add(fascia);
        }

        // Outer structural canopy columns
        var colGeo = new T.CylinderGeometry(0.45, 0.55, 17.4, 8);
        for (var ci = 0; ci < 16; ci++) {
          var ca = (Math.PI * 2 * ci) / 16;
          var col = new T.Mesh(colGeo, shellMat);
          col.position.set(Math.cos(ca) * rx * 1.62, 8.7, Math.sin(ca) * rz * 1.62);
          group.add(col);
        }

        // Sparkling crowd lights
        if (T.BufferGeometry && T.Float32BufferAttribute && T.Points && T.PointsMaterial) {
          var pCount = 160;
          var pArr = new Float32Array(pCount * 3);
          for (var pi = 0; pi < pCount; pi++) {
            var pa = (pi / pCount) * Math.PI * 2 + (pi % 5) * 0.13;
            var tier = 1.08 + ((pi * 37) % 100) / 100 * 0.44;
            pArr[pi * 3] = Math.cos(pa) * rx * tier;
            pArr[pi * 3 + 1] = 2.0 + (tier - 1.04) * 24.0;
            pArr[pi * 3 + 2] = Math.sin(pa) * rz * tier;
          }
          var pGeo = new T.BufferGeometry();
          pGeo.setAttribute('position', new T.Float32BufferAttribute(pArr, 3));
          crowdPoints = new T.Points(pGeo, new T.PointsMaterial({ color: 0xfef3c7, size: 0.65, transparent: true, opacity: 0.72 }));
          group.add(crowdPoints);
        }

        // 4 angled floodlight towers at the corners
        var mastGeo = (T.LatheGeometry && T.Vector2)
          ? new T.LatheGeometry([new T.Vector2(1.1, 0), new T.Vector2(0.8, 10), new T.Vector2(0.42, 28)], 8)
          : new T.CylinderGeometry(0.42, 1.05, 28, 8);
        var lampMat = new T.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef3c7, emissiveIntensity: 1.8, roughness: 0.15 });
        var fx = rx * 1.48, fz = rz * 1.46;
        var towerCoords = [[-fx, -fz], [fx, -fz], [-fx, fz], [fx, fz]];
        for (var ti = 0; ti < 4; ti++) {
          var tg = new T.Group();
          tg.name = 'FloodlightTower_' + ti;
          var plinth = new T.Mesh(new T.BoxGeometry(2.8, 1.2, 2.8), shellMat); plinth.position.y = 0.6;
          var mast = new T.Mesh(mastGeo, shellMat); if (!(T.LatheGeometry && T.Vector2)) mast.position.y = 14;
          var head = new T.Group();
          head.position.set(0, 28.2, 0);
          var frame = new T.Mesh(new T.BoxGeometry(7.2, 3.6, 0.9), boardMat);
          var panel = new T.Mesh(new T.PlaneGeometry(6.4, 2.9), lampMat);
          panel.position.z = 0.48;
          head.add(frame, panel);
          tg.add(plinth, mast, head);
          tg.position.set(towerCoords[ti][0], 0, towerCoords[ti][1]);
          if (typeof head.lookAt === 'function') head.lookAt(0, 2, 0);
          group.add(tg);
        }

        // 2 3D netted goals (posts, crossbar, curved stanchions, translucent net)
        var postMat = new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.45 });
        var netMat = new T.MeshBasicMaterial({
          map: window.TextureHelper.createNetTexture(),
          color: 0xffffff, transparent: true, opacity: 0.72, side: T.DoubleSide, depthWrite: false
        });
        function makeGoal(zPos, dirSign) {
          var g = new T.Group();
          g.name = dirSign < 0 ? 'GoalAway' : 'GoalHome';
          var postGeo = new T.CylinderGeometry(0.13, 0.13, goalH, 12);
          var pL = new T.Mesh(postGeo, postMat); pL.position.set(-goalHalfW, goalH * 0.5, 0); pL.castShadow = true;
          var pR = new T.Mesh(postGeo, postMat); pR.position.set(goalHalfW, goalH * 0.5, 0); pR.castShadow = true;
          var bar = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, goalHalfW * 2 + 0.26, 12), postMat);
          bar.rotation.z = Math.PI * 0.5; bar.position.set(0, goalH, 0); bar.castShadow = true;
          var backZ = dirSign * goalDepth;
          var groundBar = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, goalHalfW * 2, 8), postMat);
          groundBar.rotation.z = Math.PI * 0.5; groundBar.position.set(0, 0.08, backZ);
          g.add(pL, pR, bar, groundBar);

          if (T.TubeGeometry && T.CatmullRomCurve3 && T.Vector3) {
            for (var s = -1; s <= 1; s += 2) {
              var curve = new T.CatmullRomCurve3([
                new T.Vector3(s * goalHalfW, goalH, 0),
                new T.Vector3(s * goalHalfW, goalH * 0.92, backZ * 0.55),
                new T.Vector3(s * goalHalfW, goalH * 0.48, backZ),
                new T.Vector3(s * goalHalfW, 0.08, backZ)
              ]);
              g.add(new T.Mesh(new T.TubeGeometry(curve, 12, 0.075, 6, false), postMat));
            }
          }
          var backNet = new T.Mesh(new T.PlaneGeometry(goalHalfW * 2, goalH), netMat);
          backNet.position.set(0, goalH * 0.5, backZ);
          var topNet = new T.Mesh(new T.PlaneGeometry(goalHalfW * 2, goalDepth), netMat);
          topNet.rotation.x = Math.PI * 0.5; topNet.position.set(0, goalH, backZ * 0.5);
          var sideL = new T.Mesh(new T.PlaneGeometry(goalDepth, goalH), netMat);
          sideL.rotation.y = Math.PI * 0.5; sideL.position.set(-goalHalfW, goalH * 0.5, backZ * 0.5);
          var sideR = sideL.clone(); sideR.position.x = goalHalfW;
          g.add(backNet, topNet, sideL, sideR);
          g.position.set(0, 0, zPos);
          group.add(g);
          return g;
        }
        makeGoal(-goalZ, -1);
        makeGoal(goalZ, 1);

        scene.add(group);
      }
      return { group: group, width: w, length: len, goalZ: goalZ, goalHalfW: goalHalfW, goalH: goalH, goalDepth: goalDepth, crowdPoints: crowdPoints };
    };

    window.SportsHelper.createBall = function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var radius = opts.radius || 0.52;
      var halfW = (opts.pitchWidth || 54) * 0.5 - 1.8;
      var goalZ = opts.goalZ || 40;
      var goalHalfW = opts.goalHalfW || 4.4;
      var goalH = opts.goalH || 3.0;
      var goalLockSec = typeof opts.goalLockSec === 'number' ? opts.goalLockSec : 2.5;
      var goalLockTimer = 0;
      var mesh = null, shadow = null;
      if (scene && T) {
        mesh = new T.Mesh(
          new T.SphereGeometry(radius, 24, 18),
          new T.MeshStandardMaterial({
            map: window.TextureHelper.createSoccerBallTexture(),
            color: opts.color || 0xffffff, roughness: 0.42, metalness: 0.08
          })
        );
        mesh.name = 'MatchBall';
        mesh.position.set(0, radius, 0);
        mesh.castShadow = true;
        scene.add(mesh);
        if (T.CircleGeometry) {
          shadow = new T.Mesh(
            new T.CircleGeometry(radius * 1.15, 16),
            new T.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.36, depthWrite: false })
          );
          shadow.rotation.x = -Math.PI * 0.5;
          shadow.position.set(0, 0.03, 0);
          scene.add(shadow);
        }
      }
      var pos = mesh ? mesh.position : { x: 0, y: radius, z: 0 };
      var vel = { x: 0, y: 0, z: 0 };

      function syncShadow() {
        if (!shadow) return;
        shadow.position.x = pos.x;
        shadow.position.z = pos.z;
        var h = Math.max(0, pos.y - radius);
        var sc = Math.max(0.45, 1 - h * 0.08);
        if (shadow.scale && shadow.scale.setScalar) shadow.scale.setScalar(sc);
        if (shadow.material) shadow.material.opacity = Math.max(0.08, 0.36 - h * 0.04);
      }

      function reset(lockSeconds) {
        pos.x = 0; pos.y = radius; pos.z = 0;
        vel.x = 0; vel.y = 0; vel.z = 0;
        if (typeof lockSeconds === 'number' && lockSeconds > 0) goalLockTimer = lockSeconds;
        syncShadow();
      }

      var ball = {
        mesh: mesh, shadow: shadow, pos: pos, vel: vel, radius: radius,
        reset: reset,
        isGoalLocked: function() { return goalLockTimer > 0; },
        getGoalLockTimer: function() { return goalLockTimer; },
        update: function(dt) {
          var stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          if (goalLockTimer > 0) {
            goalLockTimer = Math.max(0, goalLockTimer - stepDt);
            pos.x = 0; pos.y = radius; pos.z = 0;
            vel.x = 0; vel.y = 0; vel.z = 0;
            syncShadow();
            return;
          }
          vel.y -= (opts.gravity || 26) * stepDt;
          pos.x += vel.x * stepDt;
          pos.y += vel.y * stepDt;
          pos.z += vel.z * stepDt;
          if (pos.y < radius) {
            pos.y = radius;
            vel.y = Math.abs(vel.y) > 1.3 ? -vel.y * 0.56 : 0;
          }
          var drag = pos.y <= radius + 0.05 ? 0.968 : 0.992;
          var dPow = Math.pow(drag, stepDt * 60);
          vel.x *= dPow;
          vel.z *= dPow;
          if (mesh && mesh.rotation) {
            mesh.rotation.x += (vel.z * stepDt) / radius;
            mesh.rotation.z -= (vel.x * stepDt) / radius;
          }
          // Check goal mouth BEFORE endline bounce (strictly once per goal via reset lock)
          if (Math.abs(pos.z) > goalZ && Math.abs(pos.x) < goalHalfW - radius * 0.3 && pos.y < goalH - radius * 0.1) {
            var side = pos.z < 0 ? 'home' : 'away';
            reset(goalLockSec);
            if (typeof opts.onGoal === 'function') opts.onGoal(side, ball);
            return;
          }
          if (pos.x > halfW) { pos.x = halfW; vel.x = -Math.abs(vel.x) * 0.72; }
          if (pos.x < -halfW) { pos.x = -halfW; vel.x = Math.abs(vel.x) * 0.72; }
          if (pos.z > goalZ) { pos.z = goalZ; vel.z = -Math.abs(vel.z) * 0.72; }
          if (pos.z < -goalZ) { pos.z = -goalZ; vel.z = Math.abs(vel.z) * 0.72; }
          syncShadow();
        }
      };
      return ball;
    };

    window.SportsHelper.createCompleteMatch = function(scene, camera, opts) {
      opts = opts || {};
      var T = getT();
      if (!scene || !T) return { update: function(){} };
      var stadium = window.SportsHelper.createStadium(scene, { width: 54, length: 84, skybox: opts.skybox || 'emerald' });
      var goalZ = stadium.goalZ, goalHalfW = stadium.goalHalfW, halfW = stadium.width * 0.5 - 2.2;
      var homeName = opts.homeName || 'BLUE', awayName = opts.awayName || 'CORAL';
      var homeScore = 0, awayScore = 0;
      var started = false, destroyed = false;
      var kickCooldown = 0, spaceHeld = false, charge = 0, isDribbling = false;
      var facingX = 0, facingZ = -1, activeIdx = 0;
      var camModes = ['Chase', 'Broadcast', 'Top-Down'];
      var camModeIdx = 0;
      var camX = 0, camY = 18, camZ = 44, lookX = 0, lookY = 2, lookZ = 0;
      var bannerTimer = 0;

      // Active-player cyan ring
      var ringGeo = T.TorusGeometry ? new T.TorusGeometry(0.76, 0.065, 8, 28) : new T.CylinderGeometry(0.76, 0.76, 0.05, 20);
      var activeRing = new T.Mesh(ringGeo, new T.MeshStandardMaterial({
        color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.4, roughness: 0.2
      }));
      if (T.TorusGeometry) activeRing.rotation.x = Math.PI * 0.5;
      activeRing.position.y = 0.07;
      scene.add(activeRing);

      // 10 outfielders (5v5) + 2 diving goalkeepers
      var homeSlots = [[0, 6], [-11, 14], [11, 14], [-8, 25], [8, 25]];
      var awaySlots = [[0, -6], [-11, -14], [11, -14], [-8, -25], [8, -25]];
      var homePlayers = [], awayPlayers = [], players = [];
      for (var i = 0; i < 5; i++) {
        var hp = window.AssetHelper.createCharacter(scene, {
          color: 0x0284c7, shortsColor: 0xf8fafc, socksColor: 0x0284c7, accentColor: 0x38bdf8,
          hairColor: i % 2 === 0 ? 0x0f172a : 0x451a03
        });
        hp.userData.team = 'home'; hp.userData.slot = homeSlots[i]; hp.userData.kickAnim = 0;
        homePlayers.push(hp); players.push(hp);

        var ap = window.AssetHelper.createCharacter(scene, {
          color: 0xe11d48, shortsColor: 0x0f172a, socksColor: 0xe11d48, accentColor: 0xfb7185,
          hairColor: i % 2 === 0 ? 0x1e293b : 0x78350f
        });
        ap.userData.team = 'away'; ap.userData.slot = awaySlots[i]; ap.userData.kickAnim = 0;
        awayPlayers.push(ap); players.push(ap);
      }
      var homeGK = window.AssetHelper.createCharacter(scene, { color: 0xf59e0b, shortsColor: 0x0f172a, socksColor: 0xf59e0b, accentColor: 0xfde68a });
      var awayGK = window.AssetHelper.createCharacter(scene, { color: 0x10b981, shortsColor: 0x0f172a, socksColor: 0x10b981, accentColor: 0x6ee7b7 });
      var goalkeepers = [homeGK, awayGK];

      function resetPositions() {
        for (var k = 0; k < 5; k++) {
          homePlayers[k].position.set(homeSlots[k][0], 0, homeSlots[k][1]);
          homePlayers[k].rotation.set(0, Math.PI, 0);
          awayPlayers[k].position.set(awaySlots[k][0], 0, awaySlots[k][1]);
          awayPlayers[k].rotation.set(0, 0, 0);
        }
        homeGK.position.set(0, 0, goalZ - 1.6); homeGK.rotation.set(0, Math.PI, 0); homeGK.userData.dive = 0;
        awayGK.position.set(0, 0, -(goalZ - 1.6)); awayGK.rotation.set(0, 0, 0); awayGK.userData.dive = 0;
        activeIdx = 0; facingX = 0; facingZ = -1;
        isDribbling = false; charge = 0; spaceHeld = false;
        activeRing.position.set(homePlayers[0].position.x, 0.07, homePlayers[0].position.z);
      }
      resetPositions();

      // HUD + minimal power bar + camera mode tag + GOAL banner
      var hud = window.SportsHelper.initMatchHUD({
        homeName: homeName, awayName: awayName, durationSec: opts.durationSec || 120,
        onTimeUp: function(h, a) {
          started = false;
          if (window.GameHelper && window.GameHelper.gameOver) {
            window.GameHelper.gameOver({
              title: h > a ? (homeName + ' WIN') : a > h ? (awayName + ' WIN') : 'FULL-TIME DRAW',
              subtitle: homeName + ' ' + h + ' - ' + a + ' ' + awayName,
              onRestart: function() { homeScore = 0; awayScore = 0; hud.setScore(0, 0); ball.reset(0.5); resetPositions(); started = true; }
            });
          }
        }
      });
      var hudEl = document.getElementById('__endlock_match_hud__');
      if (hudEl) hudEl.style.fontVariantNumeric = 'tabular-nums';

      var oldPower = document.getElementById('__endlock_shot_power__');
      if (oldPower && oldPower.parentNode) oldPower.parentNode.removeChild(oldPower);
      var powerWrap = document.createElement('div');
      powerWrap.id = '__endlock_shot_power__';
      powerWrap.style.cssText = 'position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:9940;width:168px;height:10px;border-radius:6px;background:rgba(15,23,42,0.82);border:1px solid rgba(255,255,255,0.18);overflow:hidden;pointer-events:none;opacity:0;transition:opacity 140ms ease;';
      var powerFill = document.createElement('div');
      powerFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#22d3ee,#f59e0b,#f43f5e);';
      powerWrap.appendChild(powerFill);
      (document.body || document.documentElement).appendChild(powerWrap);

      var oldCam = document.getElementById('__endlock_cam_mode__');
      if (oldCam && oldCam.parentNode) oldCam.parentNode.removeChild(oldCam);
      var camTag = document.createElement('div');
      camTag.id = '__endlock_cam_mode__';
      camTag.style.cssText = 'position:fixed;bottom:18px;right:18px;z-index:9940;padding:5px 10px;border-radius:8px;background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.14);color:#e2e8f0;font-family:Inter,system-ui,sans-serif;font-size:11.5px;font-weight:600;pointer-events:none;';
      camTag.textContent = 'Chase · C';
      (document.body || document.documentElement).appendChild(camTag);

      var oldBan = document.getElementById('__endlock_goal_banner__');
      if (oldBan && oldBan.parentNode) oldBan.parentNode.removeChild(oldBan);
      var goalBanner = document.createElement('div');
      goalBanner.id = '__endlock_goal_banner__';
      goalBanner.style.cssText = 'position:fixed;top:34%;left:50%;transform:translate(-50%,-50%) scale(0.92);z-index:9960;padding:12px 28px;border-radius:14px;background:rgba(9,14,28,0.88);border:1px solid rgba(56,189,248,0.5);color:#f8fafc;font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;font-size:28px;font-weight:800;letter-spacing:0.06em;pointer-events:none;opacity:0;transition:opacity 180ms ease,transform 180ms ease;';
      (document.body || document.documentElement).appendChild(goalBanner);

      var ball = window.SportsHelper.createBall(scene, {
        radius: 0.52, pitchWidth: stadium.width, goalZ: goalZ, goalHalfW: goalHalfW, goalH: stadium.goalH, goalLockSec: 2.5,
        onGoal: function(side) {
          if (side === 'home') homeScore++; else awayScore++;
          if (hud) hud.setScore(homeScore, awayScore);
          if (window.GameHelper && window.GameHelper.setScore) window.GameHelper.setScore(homeScore);
          if (window.SoundHelper) window.SoundHelper.play('win');
          if (window.JuiceHelper) window.JuiceHelper.shake(0.28, 220);
          if (window.EffectsHelper) {
            window.EffectsHelper.spawnParticles(scene, { x: 0, y: 1.8, z: side === 'home' ? -goalZ + 1 : goalZ - 1 }, { count: 24, color: side === 'home' ? 0x38bdf8 : 0xf43f5e, speed: 9 });
          }
          resetPositions();
          goalBanner.textContent = 'GOAL! ' + (side === 'home' ? homeName : awayName);
          goalBanner.style.opacity = '1';
          goalBanner.style.transform = 'translate(-50%,-50%) scale(1)';
          bannerTimer = 2.2;
        }
      });

      function fireShot(pwrRatio) {
        if (!started || ball.isGoalLocked() || kickCooldown > 0) return;
        var p = homePlayers[activeIdx];
        var dx = ball.pos.x - p.position.x, dz = ball.pos.z - p.position.z;
        if (isDribbling || dx * dx + dz * dz <= 2.65 * 2.65) {
          var ratio = Math.max(0.15, Math.min(1, pwrRatio));
          window.SportsHelper.kick(ball, { x: facingX, z: facingZ }, 20 + ratio * 22, 2.2 + ratio * 7.2);
          p.userData.kickAnim = 0.22;
          isDribbling = false;
          kickCooldown = 0.28;
          if (window.JuiceHelper) window.JuiceHelper.shake(0.14 + ratio * 0.14, 110);
          if (window.EffectsHelper) window.EffectsHelper.spawnParticles(scene, ball.pos, { count: 8, color: 0x34d399, speed: 5, life: 280 });
        }
      }

      var keys = Object.create(null);
      function onKeyDown(e) {
        if (!e) return;
        if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space') {
          if (e.preventDefault) e.preventDefault();
        }
        keys[e.code] = true;
        if (!started) return;
        if (e.code === 'KeyC' && !e.repeat) {
          camModeIdx = (camModeIdx + 1) % camModes.length;
          camTag.textContent = camModes[camModeIdx] + ' · C';
        }
        if (e.code === 'KeyQ' && !e.repeat) {
          var best = activeIdx, bestD = 1e9;
          for (var i = 0; i < homePlayers.length; i++) {
            var d = Math.hypot(homePlayers[i].position.x - ball.pos.x, homePlayers[i].position.z - ball.pos.z);
            if (d < bestD) { bestD = d; best = i; }
          }
          activeIdx = best;
        }
        if (e.code === 'Space' && !e.repeat) {
          spaceHeld = true; charge = 0;
        }
      }
      function onKeyUp(e) {
        if (!e) return;
        keys[e.code] = false;
        if (e.code === 'Space' && spaceHeld) {
          spaceHeld = false;
          fireShot(charge);
          charge = 0;
        }
      }
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      var titleOverlay = window.GameHelper && window.GameHelper.initTitleOverlay
        ? window.GameHelper.initTitleOverlay({
            title: opts.title || 'STRIKER ARENA',
            subtitle: opts.subtitle || '5v5 Floodlit Championship',
            controls: ['WASD / Arrows — Move & Dribble', 'Space — Hold for Aimed Power-Shot', 'C — Camera (Chase / Broadcast / Top-Down)', 'Q — Switch Active Player'],
            buttonText: 'PLAY',
            accent: '#0284c7',
            camera: camera,
            target: { x: 0, y: 2, z: 0 },
            radius: 46, height: 18, speed: 0.16,
            onPlay: function() {
              started = true;
              if (camera && camera.position) { camX = camera.position.x; camY = camera.position.y; camZ = camera.position.z; }
            }
          })
        : null;

      function movePlayerToward(p, tx, tz, spd, step) {
        var dx = tx - p.position.x, dz = tz - p.position.z;
        var dist = Math.hypot(dx, dz);
        if (dist < 0.25) return false;
        var mx = (dx / dist) * Math.min(dist, spd * step);
        var mz = (dz / dist) * Math.min(dist, spd * step);
        p.position.x = Math.max(-halfW, Math.min(halfW, p.position.x + mx));
        p.position.z = Math.max(-(goalZ - 1), Math.min(goalZ - 1, p.position.z + mz));
        p.rotation.y = Math.atan2(dx, dz);
        return true;
      }

      function updateKeeper(gk, zLine, attackDir, step) {
        var distZ = Math.abs(ball.pos.z - zLine);
        var incoming = (attackDir < 0 ? ball.vel.z > 7 : ball.vel.z < -7) && distZ < 17;
        var lim = goalHalfW - 0.65;
        var targetX = Math.max(-lim, Math.min(lim, ball.pos.x));
        var diffX = targetX - gk.position.x;
        var spd = incoming ? 12.5 : 5.8;
        gk.position.x += Math.max(-spd * step, Math.min(spd * step, diffX));
        gk.position.z = zLine;
        var targetDive = incoming && Math.abs(diffX) > 0.7 ? (diffX > 0 ? -1.05 : 1.05) : 0;
        gk.userData.dive = (gk.userData.dive || 0) + (targetDive - (gk.userData.dive || 0)) * (1 - Math.exp(-10 * step));
        gk.rotation.z = gk.userData.dive;
        window.AssetHelper.animateCharacter(gk, Math.abs(diffX) > 0.35 ? 'run' : 'idle', step);
        if (!ball.isGoalLocked() && Math.hypot(gk.position.x - ball.pos.x, gk.position.z - ball.pos.z) < 1.45 && ball.pos.y < 2.6) {
          ball.vel.z = attackDir * Math.max(14, Math.abs(ball.vel.z) * 0.85);
          ball.vel.x += (ball.pos.x >= gk.position.x ? 1 : -1) * 6;
          ball.vel.y = 3.5;
          isDribbling = false; kickCooldown = 0.25;
          if (window.SoundHelper) window.SoundHelper.play('hit');
        }
      }

      function update(dt) {
        if (destroyed) return;
        var step = Math.min(0.05, Math.max(0.001, dt || 0.016));
        if (bannerTimer > 0) {
          bannerTimer -= step;
          if (bannerTimer <= 0) goalBanner.style.opacity = '0';
        }
        if (stadium.crowdPoints && stadium.crowdPoints.material) {
          stadium.crowdPoints.material.opacity = 0.58 + Math.sin(performance.now() * 0.004) * 0.16;
        }
        if (!started && titleOverlay && titleOverlay.isActive()) {
          titleOverlay.updateCamera(camera, step);
          for (var ip = 0; ip < players.length; ip++) window.AssetHelper.animateCharacter(players[ip], 'idle', step);
          return;
        }
        if (kickCooldown > 0) kickCooldown = Math.max(0, kickCooldown - step);

        var ctrlP = homePlayers[activeIdx];
        var inX = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
        var inZ = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
        var moving = false, pVx = 0, pVz = 0;
        if (inX !== 0 || inZ !== 0) {
          var il = Math.hypot(inX, inZ) || 1;
          facingX = inX / il; facingZ = inZ / il;
          var pSpd = (window.GAME_CONFIG && window.GAME_CONFIG.speed) || 14.5;
          pVx = facingX * pSpd; pVz = facingZ * pSpd;
          ctrlP.position.x = Math.max(-halfW, Math.min(halfW, ctrlP.position.x + pVx * step));
          ctrlP.position.z = Math.max(-(goalZ - 1), Math.min(goalZ - 1, ctrlP.position.z + pVz * step));
          ctrlP.rotation.y = Math.atan2(facingX, facingZ);
          moving = true;
        }
        activeRing.position.set(ctrlP.position.x, 0.07, ctrlP.position.z);

        if (spaceHeld) charge = Math.min(1, charge + step / 0.85);
        powerWrap.style.opacity = spaceHeld ? '1' : '0';
        powerFill.style.width = Math.round(charge * 100) + '%';

        // True dribble-on-touch
        var bdx = ball.pos.x - ctrlP.position.x, bdz = ball.pos.z - ctrlP.position.z;
        if (!ball.isGoalLocked() && kickCooldown <= 0 && ball.pos.y < 1.35 && bdx * bdx + bdz * bdz < 1.55 * 1.55) {
          isDribbling = true;
        }
        if (isDribbling) {
          var tx = ctrlP.position.x + facingX * 1.15, tz = ctrlP.position.z + facingZ * 1.15;
          var pull = 1 - Math.exp(-18 * step);
          ball.pos.x += (tx - ball.pos.x) * pull;
          ball.pos.z += (tz - ball.pos.z) * pull;
          ball.pos.y = ball.radius;
          ball.vel.x = pVx; ball.vel.z = pVz; ball.vel.y = 0;
          if (Math.hypot(ball.pos.x - ctrlP.position.x, ball.pos.z - ctrlP.position.z) > 2.2) isDribbling = false;
        }

        // Nearest away chaser
        var chaserIdx = 0, chaserD = 1e9;
        for (var ai = 0; ai < awayPlayers.length; ai++) {
          var ad = Math.hypot(awayPlayers[ai].position.x - ball.pos.x, awayPlayers[ai].position.z - ball.pos.z);
          if (ad < chaserD) { chaserD = ad; chaserIdx = ai; }
        }
        for (var j = 0; j < 5; j++) {
          var hp = homePlayers[j];
          if (hp.userData.kickAnim > 0) hp.userData.kickAnim -= step;
          if (j === activeIdx) {
            window.AssetHelper.animateCharacter(hp, hp.userData.kickAnim > 0 ? 'kick' : moving ? 'run' : 'idle', step);
          } else {
            var hMoved = movePlayerToward(hp, hp.userData.slot[0] + ball.pos.x * 0.2, hp.userData.slot[1] + ball.pos.z * 0.35, 9.2, step);
            window.AssetHelper.animateCharacter(hp, hMoved ? 'run' : 'idle', step);
          }
          var ap = awayPlayers[j];
          var aMoved = false;
          if (j === chaserIdx && !ball.isGoalLocked()) {
            aMoved = movePlayerToward(ap, ball.pos.x, ball.pos.z, 10.6, step);
            if (kickCooldown <= 0 && Math.hypot(ap.position.x - ball.pos.x, ap.position.z - ball.pos.z) < 1.55) {
              isDribbling = false; kickCooldown = 0.42;
              var gx = (Math.sin(performance.now() * 0.002) * 2.5) - ball.pos.x;
              var gz = goalZ - ball.pos.z;
              window.SportsHelper.kick(ball, { x: gx, z: gz }, ap.position.z > 8 ? 28 : 19, 3.2);
              ap.userData.kickAnim = 0.22;
            }
          } else {
            aMoved = movePlayerToward(ap, ap.userData.slot[0] + ball.pos.x * 0.22, ap.userData.slot[1] + ball.pos.z * 0.38, 8.8, step);
          }
          if (ap.userData.kickAnim > 0) ap.userData.kickAnim -= step;
          window.AssetHelper.animateCharacter(ap, ap.userData.kickAnim > 0 ? 'kick' : aMoved ? 'run' : 'idle', step);
        }

        updateKeeper(homeGK, goalZ - 1.6, -1, step);
        updateKeeper(awayGK, -(goalZ - 1.6), 1, step);
        ball.update(step);
        if (hud && started && !ball.isGoalLocked()) hud.tick(step);

        // Smooth camera with C toggle (Chase / Broadcast / Top-Down)
        if (camera && camera.position) {
          var desX = 0, desY = 8, desZ = 18, dlX = 0, dlY = 1.2, dlZ = 0;
          var mode = camModes[camModeIdx];
          if (mode === 'Chase') {
            desX = ctrlP.position.x * 0.72 + ball.pos.x * 0.28;
            desY = 7.4;
            desZ = ctrlP.position.z + 13.5;
            dlX = ctrlP.position.x * 0.45 + ball.pos.x * 0.55;
            dlY = 1.1;
            dlZ = Math.min(ctrlP.position.z, ball.pos.z) - 4.0;
          } else if (mode === 'Broadcast') {
            desX = Math.max(-22, Math.min(24, ball.pos.x * 0.55 + 14));
            desY = 21;
            desZ = Math.max(-10, Math.min(48, ball.pos.z * 0.65 + 26));
            dlX = ball.pos.x * 0.7; dlY = 0.8; dlZ = ball.pos.z * 0.8;
          } else {
            desX = ball.pos.x * 0.45;
            desY = 46;
            desZ = ball.pos.z * 0.55 + 9;
            dlX = ball.pos.x * 0.6; dlY = 0; dlZ = ball.pos.z * 0.7;
          }
          var damp = 1 - Math.exp(-7.5 * step);
          camX += (desX - camX) * damp; camY += (desY - camY) * damp; camZ += (desZ - camZ) * damp;
          lookX += (dlX - lookX) * damp; lookY += (dlY - lookY) * damp; lookZ += (dlZ - lookZ) * damp;
          camera.position.set(camX, camY, camZ);
          if (typeof camera.lookAt === 'function') camera.lookAt(lookX, lookY, lookZ);
        }
      }

      return {
        update: update, ball: ball, players: players, goalkeepers: goalkeepers, stadium: stadium, hud: hud,
        titleOverlay: titleOverlay, resetPositions: resetPositions,
        getScore: function() { return { home: homeScore, away: awayScore }; },
        getCameraMode: function() { return camModes[camModeIdx]; },
        setCameraMode: function(m) {
          var idx = typeof m === 'number' ? m : camModes.map(function(x){ return x.toLowerCase(); }).indexOf(String(m || '').toLowerCase());
          if (idx >= 0 && idx < camModes.length) { camModeIdx = idx; camTag.textContent = camModes[camModeIdx] + ' · C'; }
        },
        start: function() { if (titleOverlay) titleOverlay.dismiss(); else started = true; },
        destroy: function() {
          destroyed = true;
          window.removeEventListener('keydown', onKeyDown);
          window.removeEventListener('keyup', onKeyUp);
          if (titleOverlay) titleOverlay.destroy();
          if (powerWrap.parentNode) powerWrap.parentNode.removeChild(powerWrap);
          if (camTag.parentNode) camTag.parentNode.removeChild(camTag);
          if (goalBanner.parentNode) goalBanner.parentNode.removeChild(goalBanner);
        }
      };
    };
  }

  // -------------------------------------------------------------------------
  // 24) High-Craft VehicleHelper, VoxelHelper & WorldHelper Overrides
  // -------------------------------------------------------------------------
  if (window.VehicleHelper) {
    var _origCreateCarPhysics = window.VehicleHelper.createCarPhysics;
    if (typeof _origCreateCarPhysics === 'function') {
      window.VehicleHelper.createCarPhysics = function(opts) {
        opts = opts || {};
        var ctrl = _origCreateCarPhysics.call(this, opts);
        var mesh = opts.mesh || { position: { x: 0, y: 0, z: 0 }, rotation: { y: 0 } };
        if (mesh && mesh.userData && mesh.userData.__endlockCarPivot && mesh.userData.__endlockCarPivot.rotation) {
          mesh.userData.__endlockCarPivot.rotation.y = Math.PI;
        }
        var T = getT();
        var chaseVec = (T && T.Vector3) ? new T.Vector3() : { x: 0, y: 5, z: 12 };
        ctrl.nitroActive = false;
        var origUpd = ctrl.update;
        ctrl.update = function(dt, ext) {
          var st = origUpd ? origUpd(dt, ext) : { speed: 0, nitro: 100, drifting: false, boosting: false, lap: 1, checkpoint: 0 };
          var active = Boolean(st && st.boosting);
          ctrl.nitroActive = active;
          if (st && typeof st === 'object') st.nitroActive = active;
          return st;
        };
        ctrl.getChaseCameraPos = function(dist, height) {
          var d = typeof dist === 'number' ? dist : 10.5;
          var h = typeof height === 'number' ? height : 4.6;
          var yaw = (mesh.rotation && mesh.rotation.y) || 0;
          var px = (mesh.position && mesh.position.x) || 0;
          var py = (mesh.position && mesh.position.y) || 0;
          var pz = (mesh.position && mesh.position.z) || 0;
          var cx = px + Math.sin(yaw) * d;
          var cy = py + h;
          var cz = pz + Math.cos(yaw) * d;
          if (typeof chaseVec.set === 'function') chaseVec.set(cx, cy, cz);
          else { chaseVec.x = cx; chaseVec.y = cy; chaseVec.z = cz; }
          return chaseVec;
        };
        return ctrl;
      };
    }

    window.VehicleHelper.createDestructibleArena = function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var size = opts.size || 96;
      var pal = window.TextureHelper.getPalette(opts.palette || 'twilight');
      var props = [];
      if (scene && T) {
        if (window.AssetHelper) {
          window.AssetHelper.setSkybox(scene, opts.skybox || pal.name);
          window.AssetHelper.createArena(scene, { size: size, texture: opts.texture || 'asphalt', palette: pal.name, cover: false });
        }
        var stoneMat = window.TextureHelper.getMaterial('stone', pal, { color: 0x475569 });
        var metalMat = window.TextureHelper.getMaterial('metal', pal, { color: 0x334155 });
        var brickMat = window.TextureHelper.getMaterial('brick', pal, { color: 0xb45309 });
        var accentMat = new T.MeshStandardMaterial({ color: pal.accent, emissive: pal.accent, emissiveIntensity: 0.75, roughness: 0.3 });

        // 4 beveled stunt wedge ramps
        var rampDist = size * 0.18;
        for (var r = 0; r < 4; r++) {
          var ra = (Math.PI * 0.5) * r + Math.PI * 0.25;
          var rampGeo = null;
          if (T.Shape && T.ExtrudeGeometry) {
            var rs = new T.Shape();
            rs.moveTo(-3.6, 0); rs.lineTo(3.6, 0); rs.lineTo(3.6, 1.9); rs.lineTo(-3.6, 0.08); rs.closePath();
            rampGeo = new T.ExtrudeGeometry(rs, { depth: 4.8, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1 });
            if (rampGeo.translate) rampGeo.translate(0, 0, -2.4);
          } else {
            rampGeo = new T.BoxGeometry(7.2, 1.2, 4.8);
          }
          var ramp = new T.Mesh(rampGeo, metalMat);
          ramp.position.set(Math.cos(ra) * rampDist, 0, Math.sin(ra) * rampDist);
          ramp.rotation.y = ra;
          ramp.castShadow = true; ramp.receiveShadow = true;
          scene.add(ramp);
        }

        // Multi-part destructible barrier pillars
        var count = opts.pillarCount || 12;
        for (var i = 0; i < count; i++) {
          var ang = (Math.PI * 2 * i) / count;
          var dist = size * 0.31 + (i % 2) * 7;
          var g = new T.Group();
          var plinth = new T.Mesh(new T.BoxGeometry(2.8, 0.5, 2.8), stoneMat); plinth.position.y = 0.25; plinth.castShadow = true; plinth.receiveShadow = true;
          var core = new T.Mesh(new T.BoxGeometry(2.2, 1.9, 2.2), i % 2 === 0 ? brickMat : metalMat); core.position.y = 1.45; core.castShadow = true;
          var cap = new T.Mesh(new T.BoxGeometry(2.4, 0.28, 2.4), accentMat); cap.position.y = 2.54;
          g.add(plinth, core, cap);
          g.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
          g.userData = { hp: 50, maxHp: 50 };
          scene.add(g);
          props.push(g);
        }
      }
      return {
        props: props,
        collideAndRam: function(a, b, spdA, spdB) {
          if (!a || !b || !a.position || !b.position) return false;
          var dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
          var dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
          if (dist < (opts.hitDist || 3.4)) {
            var impulse = Math.max(1.5, (Math.abs(spdA || 10) + Math.abs(spdB || 10)) * 0.14);
            b.position.x += (dx / dist) * impulse; b.position.z += (dz / dist) * impulse;
            a.position.x -= (dx / dist) * impulse * 0.5; a.position.z -= (dz / dist) * impulse * 0.5;
            if (window.JuiceHelper) window.JuiceHelper.shake(8, 180);
            if (window.SoundHelper) window.SoundHelper.play('hit');
            if (scene && window.EffectsHelper) window.EffectsHelper.spawnParticles(scene, b.position, { count: 14, color: 0xf59e0b });
            return true;
          }
          return false;
        }
      };
    };
  }

  if (window.VoxelHelper) {
    window.VoxelHelper._selectedBlock = 'grass';
    window.VoxelHelper.getSelectedBlock = function() { return window.VoxelHelper._selectedBlock || 'grass'; };
    var _origInitHotbar = window.VoxelHelper.initHotbar;
    if (typeof _origInitHotbar === 'function') {
      window.VoxelHelper.initHotbar = function(types, onSelect) {
        return _origInitHotbar.call(this, types, function(val, idx) {
          window.VoxelHelper._selectedBlock = val;
          if (typeof onSelect === 'function') onSelect(val, idx);
        });
      };
    }

    window.VoxelHelper.createWorld = function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var blocks = Object.create(null);
      var matCache = Object.create(null);
      var sharedGeo = T ? new T.BoxGeometry(1, 1, 1) : null;
      var pal = window.TextureHelper.getPalette(opts.palette || 'emerald');
      if (scene && T) {
        if (window.EffectsHelper) {
          window.EffectsHelper.applyStudioLighting(scene, window.__ENDLOCK_LAST_RENDERER__, {
            palette: pal.name, shadowBounds: 28, keepFog: Boolean(scene.fog)
          });
        }
      }
      function getMat(type) {
        if (!T) return null;
        var key = String(type || 'grass').toLowerCase();
        if (!matCache[key]) {
          if (key === 'grass' || key === 'turf') matCache[key] = window.TextureHelper.getMaterial('turf', pal, { color: 0xffffff });
          else if (key === 'dirt') matCache[key] = window.TextureHelper.getMaterial('dirt', pal, { color: 0xffffff });
          else if (key === 'stone') matCache[key] = window.TextureHelper.getMaterial('stone', pal, { color: 0x94a3b8 });
          else if (key === 'wood') matCache[key] = window.TextureHelper.getMaterial('wood', pal, { color: 0xffffff });
          else if (key === 'brick') matCache[key] = window.TextureHelper.getMaterial('brick', pal, { color: 0xffffff });
          else if (key === 'metal') matCache[key] = window.TextureHelper.getMaterial('metal', pal, { color: 0xcbd5e1 });
          else if (key === 'sand') matCache[key] = window.TextureHelper.getMaterial('sand', pal, { color: 0xffffff });
          else if (key === 'glass') matCache[key] = new T.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.56 });
          else if (key === 'neon') matCache[key] = window.TextureHelper.getMaterial('neon_grid', 'cyberpunk', { emissive: 0x22d3ee, emissiveIntensity: 0.75 });
          else if (key === 'gold') matCache[key] = window.TextureHelper.getMaterial('metal', pal, { color: 0xf59e0b, roughness: 0.26, metalness: 0.88 });
          else matCache[key] = window.TextureHelper.getMaterial('stone', pal);
        }
        return matCache[key];
      }
      function placeBlock(x, y, z, type) {
        var bx = Math.round(x), by = Math.round(y), bz = Math.round(z);
        var key = bx + ',' + by + ',' + bz;
        if (blocks[key]) return blocks[key];
        var mesh = null;
        if (scene && T && sharedGeo) {
          mesh = new T.Mesh(sharedGeo, getMat(type));
          mesh.position.set(bx, by, bz);
          mesh.castShadow = by > 0;
          mesh.receiveShadow = true;
          mesh.userData = { voxelKey: key, blockType: type || 'grass' };
          scene.add(mesh);
        }
        blocks[key] = { x: bx, y: by, z: bz, type: type || 'grass', mesh: mesh };
        return blocks[key];
      }
      function removeBlock(x, y, z) {
        var key = Math.round(x) + ',' + Math.round(y) + ',' + Math.round(z);
        var existing = blocks[key];
        if (!existing) return false;
        if (existing.mesh && scene) scene.remove(existing.mesh);
        delete blocks[key];
        return true;
      }
      var size = Math.min(20, opts.size || 14);
      var half = Math.floor(size * 0.5);
      if (opts.generateFloor !== false) {
        for (var vx = -half; vx <= half; vx++) {
          for (var vz = -half; vz <= half; vz++) {
            var edge = Math.max(Math.abs(vx), Math.abs(vz));
            var h = edge >= half - 1 ? 1 : (edge >= 4 && Math.sin(vx * 0.7) * Math.cos(vz * 0.7) > 0.55 ? 1 : 0);
            for (var vy = 0; vy <= h; vy++) {
              var bType = vy < h ? 'dirt' : (edge >= half && (vx + vz) % 3 === 0 ? 'stone' : 'grass');
              placeBlock(vx, vy, vz, bType);
            }
          }
        }
        // 3 starter voxel trees for silhouette depth
        var trees = [[-half + 3, -half + 3], [half - 3, -half + 4], [-half + 4, half - 3]];
        for (var ti = 0; ti < trees.length; ti++) {
          var tx = trees[ti][0], tz = trees[ti][1];
          placeBlock(tx, 1, tz, 'wood'); placeBlock(tx, 2, tz, 'wood'); placeBlock(tx, 3, tz, 'wood');
          for (var lx = -1; lx <= 1; lx++) {
            for (var lz = -1; lz <= 1; lz++) {
              if (Math.abs(lx) + Math.abs(lz) <= 2) placeBlock(tx + lx, 4, tz + lz, 'grass');
            }
          }
          placeBlock(tx, 5, tz, 'grass');
        }
      }
      var api = {
        blocks: blocks, placeBlock: placeBlock, removeBlock: removeBlock,
        getBlock: function(x, y, z) { return blocks[Math.round(x) + ',' + Math.round(y) + ',' + Math.round(z)] || null; },
        raycastTarget: function(camera, maxDist) {
          if (!T || !camera || !scene) return null;
          var rc = new T.Raycaster();
          rc.setFromCamera({ x: 0, y: 0 }, camera);
          rc.far = typeof maxDist === 'number' ? maxDist : 12;
          var meshes = [];
          var keys = Object.keys(blocks);
          for (var i = 0; i < keys.length; i++) {
            if (blocks[keys[i]].mesh) meshes.push(blocks[keys[i]].mesh);
          }
          var hits = rc.intersectObjects(meshes, false);
          if (!hits.length) return null;
          var h = hits[0], p = h.object.position, n = h.face ? h.face.normal : { x: 0, y: 1, z: 0 };
          return {
            hitPos: { x: p.x, y: p.y, z: p.z },
            placePos: { x: Math.round(p.x + n.x), y: Math.round(p.y + n.y), z: Math.round(p.z + n.z) },
            mesh: h.object
          };
        }
      };
      window.VoxelHelper._activeWorld = api;
      return api;
    };
  }

  if (window.WorldHelper) {
    window.WorldHelper.createOpenWorld = function(scene, opts) {
      opts = opts || {};
      var T = getT();
      var theme = String(opts.theme || 'cyberpunk').toLowerCase();
      var pal = window.TextureHelper.getPalette(theme);
      var size = opts.size || 160;
      var buildings = [], trees = [];
      if (scene && T && window.AssetHelper) {
        window.AssetHelper.setSkybox(scene, theme);
        if (window.EffectsHelper) {
          window.EffectsHelper.applyStudioLighting(scene, window.__ENDLOCK_LAST_RENDERER__, {
            palette: pal.name, shadowBounds: 78, keepFog: true
          });
        }
        var floorTex = theme === 'forest' ? 'turf' : theme === 'desert' ? 'sand' : 'asphalt';
        window.AssetHelper.createArena(scene, { size: size, texture: floorTex, palette: pal.name, cover: false });

        var count = opts.landmarkCount || 16;
        var plinthMat = window.TextureHelper.getMaterial('stone', pal, { color: 0x334155 });
        var facadeMats = [
          window.TextureHelper.getMaterial('metal', pal, { color: 0x1e293b, repeat: [2, 4] }),
          window.TextureHelper.getMaterial('brick', pal, { repeat: [2, 4] }),
          window.TextureHelper.getMaterial('stone', pal, { color: 0x475569, repeat: [2, 4] })
        ];
        var winMat = new T.MeshStandardMaterial({ color: pal.accent, emissive: pal.accent, emissiveIntensity: 0.78, roughness: 0.2, metalness: 0.6 });
        var lampMat = new T.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.4 });
        var poleMat = window.TextureHelper.getMaterial('metal', pal, { color: 0x1e293b });

        for (var i = 0; i < count; i++) {
          var ang = (Math.PI * 2 * i) / count;
          var r = 24 + (i % 3) * 18;
          var lx = Math.cos(ang) * r, lz = Math.sin(ang) * r;
          if (theme === 'forest') {
            trees.push(window.AssetHelper.createTree(scene, { x: lx, z: lz, scale: 1.0 + (i % 3) * 0.35, palette: pal.name }));
          } else {
            var bw = 6.2 + (i % 2) * 2.4;
            var bd = 6.2 + ((i + 1) % 2) * 2.0;
            var bh = 10 + (i % 4) * 7;
            var bg = new T.Group();
            bg.name = 'LandmarkBuilding_' + i;
            var plinth = new T.Mesh(new T.BoxGeometry(bw + 1.2, 2.2, bd + 1.2), plinthMat); plinth.position.y = 1.1; plinth.castShadow = true; plinth.receiveShadow = true;
            var shaft = new T.Mesh(new T.BoxGeometry(bw, bh, bd), facadeMats[i % facadeMats.length]); shaft.position.y = 2.2 + bh * 0.5; shaft.castShadow = true; shaft.receiveShadow = true;
            bg.add(plinth, shaft);
            var bands = Math.min(4, Math.floor(bh / 5));
            for (var b = 0; b < bands; b++) {
              var band = new T.Mesh(new T.BoxGeometry(bw + 0.14, 0.55, bd + 0.14), winMat);
              band.position.y = 4.6 + b * 4.8;
              bg.add(band);
            }
            var crown = new T.Mesh(new T.BoxGeometry(bw * 0.68, 2.4, bd * 0.68), plinthMat); crown.position.y = 2.2 + bh + 1.2; crown.castShadow = true;
            var spire = new T.Mesh(new T.CylinderGeometry(0.08, 0.22, 4.2, 6), poleMat); spire.position.y = 2.2 + bh + 4.5;
            bg.add(crown, spire);
            bg.position.set(lx, 0, lz);
            bg.rotation.y = (i % 4) * 0.18;
            scene.add(bg);
            buildings.push(bg);
            if (i % 3 === 0) {
              trees.push(window.AssetHelper.createTree(scene, { x: lx + (i % 2 === 0 ? 5.8 : -5.8), z: lz + 4.2, scale: 0.9, palette: pal.name }));
            }
          }
          // Street lamps along inner ring
          if (i % 2 === 0 && theme !== 'forest') {
            var lg = new T.Group();
            var sr = 16;
            var pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.14, 5.2, 8), poleMat); pole.position.y = 2.6;
            var globe = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), lampMat); globe.position.y = 5.35;
            lg.add(pole, globe);
            lg.position.set(Math.cos(ang + 0.2) * sr, 0, Math.sin(ang + 0.2) * sr);
            scene.add(lg);
          }
        }
      }
      return { theme: theme, palette: pal.name, buildings: buildings, trees: trees, update: function() {} };
    };
  }

  // -------------------------------------------------------------------------
  // 25) window.SpriteGenHelper (Free Text-to-2D-Sprite & Seamless Texture Gen)
  // -------------------------------------------------------------------------
  window.SpriteGenHelper = (function() {
    var texCache = Object.create(null);
    var spriteCache = Object.create(null);

    function hashPrompt(str) {
      var h = 2166136261;
      for (var i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    }

    function guessTextureKind(prompt) {
      var p = String(prompt || '').toLowerCase();
      if (/grass|turf|lawn|moss|meadow|field/.test(p)) return 'turf';
      if (/asphalt|road|street|tarmac|pavement|highway/.test(p)) return 'asphalt';
      if (/neon|cyber|grid|circuit|tron|hologram|sci.?fi/.test(p)) return 'neon_grid';
      if (/brick|cobble|tile|wall|masonry|terracotta/.test(p)) return 'brick';
      if (/wood|plank|oak|pine|timber|bark|log|crate/.test(p)) return 'wood';
      if (/metal|steel|iron|chrome|armor|hull|panel|alumin|titanium/.test(p)) return 'metal';
      if (/sand|desert|dune|beach|dust/.test(p)) return 'sand';
      if (/dirt|mud|soil|earth|ground/.test(p)) return 'dirt';
      if (/check|chess|racing|finish/.test(p)) return 'checker';
      return 'stone';
    }

    function buildPollinationsUrls(textPrompt, suffix, w, h) {
      var clean = String(textPrompt || 'game texture').trim().slice(0, 240);
      var encoded = encodeURIComponent(suffix ? (clean + ', ' + suffix) : clean);
      return [
        'https://image.pollinations.ai/prompt/' + encoded + '?width=' + w + '&height=' + h + '&nologo=true',
        'https://pollinations.ai/p/' + encoded + '?width=' + w + '&height=' + h + '&nologo=true'
      ];
    }

    function drawProceduralSpritePlaceholder(canvas, textPrompt) {
      var w = canvas.width, h = canvas.height;
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      var seed = hashPrompt(String(textPrompt || 'sprite'));
      var hueA = seed % 360;
      var hueB = (hueA + 48 + (seed % 70)) % 360;
      var grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, 'hsl(' + hueA + ', 48%, 22%)');
      grad.addColorStop(1, 'hsl(' + hueB + ', 56%, 12%)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      var cx = w * 0.5, cy = h * 0.5, r = Math.min(w, h) * 0.34;
      var glow = ctx.createRadialGradient(cx, cy - r * 0.15, r * 0.1, cx, cy, r * 1.25);
      glow.addColorStop(0, 'hsla(' + hueA + ', 82%, 68%, 0.42)');
      glow.addColorStop(1, 'hsla(' + hueB + ', 60%, 20%, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2);
      ctx.fill();

      // Layered geometric emblem silhouette
      var sides = 5 + (seed % 4);
      ctx.save();
      ctx.translate(cx, cy - h * 0.04);
      ctx.rotate(((seed >> 3) % 360) * Math.PI / 180);
      ctx.beginPath();
      for (var i = 0; i <= sides; i++) {
        var ang = (i * Math.PI * 2) / sides - Math.PI * 0.5;
        var rad = i % 2 === 0 ? r * 0.84 : r * 0.62;
        var px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'hsla(' + hueA + ', 78%, 62%, 0.85)';
      ctx.fill();
      ctx.lineWidth = Math.max(2, w * 0.015);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.stroke();
      ctx.restore();

      // Crisp monogram initial
      var label = String(textPrompt || 'S').trim().replace(/[^a-zA-Z0-9 ]/g, ' ').trim();
      var initials = (label.split(/\\s+/).slice(0, 2).map(function(s) { return s.charAt(0).toUpperCase(); }).join('')) || 'AI';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 ' + Math.round(r * 0.56) + 'px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials, cx, cy - h * 0.04);

      var caption = label.slice(0, 18);
      if (caption) {
        ctx.fillStyle = 'rgba(226,232,240,0.78)';
        ctx.font = '600 ' + Math.max(11, Math.round(w * 0.048)) + 'px system-ui, sans-serif';
        ctx.fillText(caption, cx, h * 0.86);
      }
    }

    function loadWithFallback(urls, onOk, onFail) {
      var idx = 0;
      function next() {
        if (idx >= urls.length) {
          if (typeof onFail === 'function') onFail();
          return;
        }
        var url = urls[idx++];
        if (typeof Image === 'undefined') {
          if (typeof onFail === 'function') onFail();
          return;
        }
        var img = new Image();
        img.crossOrigin = 'anonymous';
        try { img.referrerPolicy = 'no-referrer'; } catch (e) {}
        var settled = false;
        var timer = setTimeout(function() {
          if (settled) return;
          settled = true;
          next();
        }, 12000);
        img.onload = function() {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if ((img.naturalWidth || img.width || 0) > 0) {
            onOk(img, url);
          } else {
            next();
          }
        };
        img.onerror = function() {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          next();
        };
        img.src = url;
      }
      next();
    }

    function applyRepeat(tex, repeat, T) {
      if (!tex || !T) return tex;
      tex.wrapS = T.RepeatWrapping || 1000;
      tex.wrapT = T.RepeatWrapping || 1000;
      if (typeof repeat === 'number' && isFinite(repeat) && repeat > 0) {
        tex.repeat.set(repeat, repeat);
      } else if (Array.isArray(repeat) && repeat.length >= 2) {
        tex.repeat.set(Number(repeat[0]) || 1, Number(repeat[1]) || 1);
      } else if (repeat && typeof repeat === 'object' && typeof repeat.x === 'number') {
        tex.repeat.set(repeat.x || 1, repeat.y || 1);
      }
      return tex;
    }

    return {
      getUrl: function(textPrompt, opts) {
        opts = opts || {};
        var w = Math.max(64, Math.min(1024, Number(opts.width) || 512));
        var h = Math.max(64, Math.min(1024, Number(opts.height) || 512));
        var suffix = typeof opts.suffix === 'string' ? opts.suffix : 'seamless game texture, high detail';
        return buildPollinationsUrls(textPrompt, suffix, w, h)[0];
      },
      generateTexture: function(textPrompt, opts) {
        opts = opts || {};
        var T = getT();
        var cleanPrompt = String(textPrompt || 'stone surface').trim().slice(0, 240);
        var w = Math.max(64, Math.min(1024, Number(opts.width) || 512));
        var h = Math.max(64, Math.min(1024, Number(opts.height) || 512));
        var cacheKey = cleanPrompt.toLowerCase() + '|' + w + 'x' + h;
        var entry = texCache[cacheKey];

        if (!entry) {
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          var kind = opts.fallbackType || guessTextureKind(cleanPrompt);
          try {
            if (window.TextureHelper && typeof window.TextureHelper.get === 'function') {
              var baseTex = window.TextureHelper.get(kind, opts.palette || 'twilight');
              if (ctx && baseTex && baseTex.image) {
                ctx.drawImage(baseTex.image, 0, 0, w, h);
              }
            }
          } catch (e) {}
          if (ctx) {
            var seed = hashPrompt(cleanPrompt);
            ctx.fillStyle = 'hsla(' + (seed % 360) + ', 36%, 48%, 0.08)';
            ctx.fillRect(0, 0, w, h);
          }

          var baseCanvasTex = (T && T.CanvasTexture) ? new T.CanvasTexture(canvas) : { image: canvas, needsUpdate: false, repeat: { set: function(){} } };
          if (T && T.CanvasTexture) {
            baseCanvasTex.wrapS = T.RepeatWrapping || 1000;
            baseCanvasTex.wrapT = T.RepeatWrapping || 1000;
            applySRGB(baseCanvasTex);
            safeAnisotropy(baseCanvasTex);
            baseCanvasTex.needsUpdate = true;
          }
          var watchers = [baseCanvasTex];
          var resolveReady;
          var readyPromise = new Promise(function(res) { resolveReady = res; });
          entry = { canvas: canvas, baseTex: baseCanvasTex, watchers: watchers, loaded: false, ready: readyPromise };
          texCache[cacheKey] = entry;

          var urls = buildPollinationsUrls(cleanPrompt, 'seamless game texture, high detail', w, h);
          loadWithFallback(urls, function(img, usedUrl) {
            try {
              var c2 = canvas.getContext('2d');
              if (c2) c2.drawImage(img, 0, 0, w, h);
              entry.loaded = true;
              for (var i = 0; i < watchers.length; i++) {
                var wt = watchers[i];
                if (!wt) continue;
                wt.needsUpdate = true;
                wt.userData = wt.userData || {};
                wt.userData.aiLoaded = true;
                wt.userData.sourceUrl = usedUrl;
              }
            } catch (e) {}
            resolveReady(baseCanvasTex);
          }, function() {
            for (var i = 0; i < watchers.length; i++) {
              if (watchers[i]) {
                watchers[i].userData = watchers[i].userData || {};
                watchers[i].userData.fallback = true;
              }
            }
            resolveReady(baseCanvasTex);
          });
        }

        var outTex = entry.baseTex;
        if (opts.repeat !== undefined && outTex && typeof outTex.clone === 'function') {
          outTex = entry.baseTex.clone();
          outTex.image = entry.canvas;
          applySRGB(outTex);
          safeAnisotropy(outTex);
          applyRepeat(outTex, opts.repeat, T);
          outTex.needsUpdate = true;
          entry.watchers.push(outTex);
        } else if (opts.repeat !== undefined) {
          applyRepeat(outTex, opts.repeat, T);
        }

        outTex.userData = outTex.userData || {};
        outTex.userData.prompt = cleanPrompt;
        outTex.userData.aiLoaded = entry.loaded;
        outTex.userData.ready = entry.ready;

        if (typeof opts.onLoad === 'function' || typeof opts.onError === 'function') {
          entry.ready.then(function() {
            if (entry.loaded && typeof opts.onLoad === 'function') {
              try { opts.onLoad(outTex); } catch (e) {}
            } else if (!entry.loaded && typeof opts.onError === 'function') {
              try { opts.onError(outTex); } catch (e) {}
            }
          });
        }
        return outTex;
      },
      generateSprite: function(textPrompt, opts) {
        opts = opts || {};
        var cleanPrompt = String(textPrompt || 'game icon').trim().slice(0, 240);
        var w = Math.max(64, Math.min(1024, Number(opts.width) || 512));
        var h = Math.max(64, Math.min(1024, Number(opts.height) || 512));
        var style = typeof opts.style === 'string' && opts.style.trim()
          ? opts.style.trim()
          : '2d game sprite, crisp silhouette, clean centered subject, studio art';
        var cacheKey = cleanPrompt.toLowerCase() + '|' + style.toLowerCase() + '|' + w + 'x' + h;
        var entry = spriteCache[cacheKey];

        if (!entry) {
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          drawProceduralSpritePlaceholder(canvas, cleanPrompt);
          var placeholderUrl = '';
          try {
            if (typeof canvas.toDataURL === 'function') placeholderUrl = canvas.toDataURL('image/png');
          } catch (e) {}
          var targets = [];
          var resolveReady;
          var readyPromise = new Promise(function(res) { resolveReady = res; });
          entry = { placeholderUrl: placeholderUrl, finalUrl: placeholderUrl, canvas: canvas, loaded: false, targets: targets, ready: readyPromise };
          spriteCache[cacheKey] = entry;

          var urls = buildPollinationsUrls(cleanPrompt, style, w, h);
          loadWithFallback(urls, function(img, usedUrl) {
            entry.loaded = true;
            entry.finalUrl = usedUrl;
            try {
              var c2 = canvas.getContext('2d');
              if (c2) c2.drawImage(img, 0, 0, w, h);
            } catch (e) {}
            for (var i = 0; i < targets.length; i++) {
              var tImg = targets[i];
              if (!tImg) continue;
              tImg.src = usedUrl;
              tImg.url = usedUrl;
              if (tImg.dataset) tImg.dataset.aiLoaded = 'true';
            }
            resolveReady(usedUrl);
          }, function() {
            for (var i = 0; i < targets.length; i++) {
              if (targets[i] && targets[i].dataset) targets[i].dataset.fallback = 'true';
            }
            resolveReady(placeholderUrl);
          });
        }

        var imgEl = document.createElement('img');
        imgEl.crossOrigin = 'anonymous';
        try { imgEl.referrerPolicy = 'no-referrer'; } catch (e) {}
        imgEl.alt = cleanPrompt;
        imgEl.width = w;
        imgEl.height = h;
        imgEl.src = entry.finalUrl || entry.placeholderUrl;
        imgEl.url = imgEl.src;
        imgEl.canvas = entry.canvas;
        imgEl.ready = entry.ready.then(function() { return imgEl; });
        imgEl.onerror = function() {
          if (entry.placeholderUrl && imgEl.src !== entry.placeholderUrl) {
            imgEl.src = entry.placeholderUrl;
            imgEl.url = entry.placeholderUrl;
          }
        };
        if (!entry.loaded) entry.targets.push(imgEl);
        if (typeof opts.onLoad === 'function' || typeof opts.onError === 'function') {
          entry.ready.then(function() {
            if (entry.loaded && typeof opts.onLoad === 'function') {
              try { opts.onLoad(imgEl); } catch (e) {}
            } else if (!entry.loaded && typeof opts.onError === 'function') {
              try { opts.onError(imgEl); } catch (e) {}
            }
          });
        }
        return imgEl;
      }
    };
  })();

  // -------------------------------------------------------------------------
  // 26) window.RealismHelper (PBR Bump/Roughness Materials & Scene Enhancer)
  // -------------------------------------------------------------------------
  window.RealismHelper = (function() {
    var dataMapCache = Object.create(null);

    function normalizeMatType(type) {
      var t = String(type || 'stone').toLowerCase().trim();
      if (t === 'turf' || t === 'lawn' || t === 'foliage') return 'grass';
      if (t === 'steel' || t === 'iron' || t === 'chrome' || t === 'aluminum' || t === 'brass' || t === 'gold') return 'metal';
      if (t === 'road' || t === 'tarmac' || t === 'pavement') return 'asphalt';
      if (t === 'cloth' || t === 'wool' || t === 'leather' || t === 'denim' || t === 'jersey') return 'fabric';
      if (t === 'crystal' || t === 'window' || t === 'ice' || t === 'water') return 'glass';
      if (t === 'rock' || t === 'concrete' || t === 'marble' || t === 'brick') return 'stone';
      if (t === 'emissive' || t === 'glow' || t === 'laser' || t === 'led') return 'neon';
      if (t === 'grass' || t === 'metal' || t === 'asphalt' || t === 'fabric' || t === 'skin' || t === 'glass' || t === 'stone' || t === 'neon') return t;
      return 'stone';
    }

    function getProceduralDataMaps(kind) {
      var key = normalizeMatType(kind);
      if (dataMapCache[key]) return dataMapCache[key];
      var T = getT();
      var size = 256;
      var bumpCanvas = document.createElement('canvas'); bumpCanvas.width = size; bumpCanvas.height = size;
      var roughCanvas = document.createElement('canvas'); roughCanvas.width = size; roughCanvas.height = size;
      var bCtx = bumpCanvas.getContext('2d');
      var rCtx = roughCanvas.getContext('2d');
      var s = 1337;
      for (var k = 0; k < key.length; k++) s = (s * 31 + key.charCodeAt(k)) & 0x7fffffff;
      function rand() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }

      if (bCtx && rCtx) {
        bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
        rCtx.fillStyle = '#c8c8c8'; rCtx.fillRect(0, 0, size, size);
        if (key === 'metal') {
          rCtx.fillStyle = '#525252'; rCtx.fillRect(0, 0, size, size);
          for (var i = 0; i < 420; i++) {
            var y = Math.floor(rand() * size);
            var v = Math.floor(110 + rand() * 55);
            bCtx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
            bCtx.fillRect(0, y, size, 1);
            var rv = Math.floor(62 + rand() * 48);
            rCtx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
            rCtx.fillRect(0, y, size, 1);
          }
        } else if (key === 'grass') {
          rCtx.fillStyle = '#d8d8d8'; rCtx.fillRect(0, 0, size, size);
          for (var g = 0; g < 900; g++) {
            var gx = rand() * size, gy = rand() * size, gh = 6 + rand() * 14;
            var gv = Math.floor(95 + rand() * 110);
            bCtx.fillStyle = 'rgb(' + gv + ',' + gv + ',' + gv + ')';
            bCtx.fillRect(gx, gy, 2, gh);
            var gr = Math.floor(175 + rand() * 65);
            rCtx.fillStyle = 'rgb(' + gr + ',' + gr + ',' + gr + ')';
            rCtx.fillRect(gx, gy, 2, gh);
          }
        } else if (key === 'asphalt') {
          rCtx.fillStyle = '#d2d2d2'; rCtx.fillRect(0, 0, size, size);
          for (var a = 0; a < 1400; a++) {
            var ax = rand() * size, ay = rand() * size, ar = 1 + rand() * 2.4;
            var av = Math.floor(65 + rand() * 135);
            bCtx.fillStyle = 'rgb(' + av + ',' + av + ',' + av + ')';
            bCtx.fillRect(ax, ay, ar, ar);
            var arv = Math.floor(170 + rand() * 70);
            rCtx.fillStyle = 'rgb(' + arv + ',' + arv + ',' + arv + ')';
            rCtx.fillRect(ax, ay, ar, ar);
          }
        } else if (key === 'fabric') {
          rCtx.fillStyle = '#e0e0e0'; rCtx.fillRect(0, 0, size, size);
          for (var fy = 0; fy < size; fy += 4) {
            for (var fx = 0; fx < size; fx += 4) {
              var even = ((fx + fy) / 4) % 2 === 0;
              var fv = even ? 168 : 96;
              bCtx.fillStyle = 'rgb(' + fv + ',' + fv + ',' + fv + ')';
              bCtx.fillRect(fx, fy, 4, 2);
              rCtx.fillStyle = even ? '#d8d8d8' : '#efefef';
              rCtx.fillRect(fx, fy, 4, 4);
            }
          }
        } else if (key === 'skin') {
          rCtx.fillStyle = '#9c9c9c'; rCtx.fillRect(0, 0, size, size);
          for (var p = 0; p < 550; p++) {
            var px = rand() * size, py = rand() * size;
            var pv = Math.floor(118 + rand() * 24);
            bCtx.fillStyle = 'rgb(' + pv + ',' + pv + ',' + pv + ')';
            bCtx.fillRect(px, py, 2, 2);
            var pr = Math.floor(138 + rand() * 34);
            rCtx.fillStyle = 'rgb(' + pr + ',' + pr + ',' + pr + ')';
            rCtx.fillRect(px, py, 3, 3);
          }
        } else if (key === 'glass') {
          bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
          rCtx.fillStyle = '#1c1c1c'; rCtx.fillRect(0, 0, size, size);
          for (var gl = 0; gl < 90; gl++) {
            bCtx.fillStyle = 'rgba(255,255,255,0.03)';
            bCtx.fillRect(0, rand() * size, size, 3);
          }
        } else if (key === 'neon') {
          rCtx.fillStyle = '#383838'; rCtx.fillRect(0, 0, size, size);
          bCtx.strokeStyle = '#c8c8c8'; bCtx.lineWidth = 2;
          for (var n = 0; n <= size; n += 32) {
            bCtx.beginPath(); bCtx.moveTo(n, 0); bCtx.lineTo(n, size); bCtx.stroke();
            bCtx.beginPath(); bCtx.moveTo(0, n); bCtx.lineTo(size, n); bCtx.stroke();
          }
        } else {
          rCtx.fillStyle = '#c4c4c4'; rCtx.fillRect(0, 0, size, size);
          for (var st = 0; st < 850; st++) {
            var sx = rand() * size, sy = rand() * size, sw = 2 + rand() * 8, sh = 2 + rand() * 6;
            var sv = Math.floor(72 + rand() * 120);
            bCtx.fillStyle = 'rgb(' + sv + ',' + sv + ',' + sv + ')';
            bCtx.fillRect(sx, sy, sw, sh);
            var sr = Math.floor(155 + rand() * 80);
            rCtx.fillStyle = 'rgb(' + sr + ',' + sr + ',' + sr + ')';
            rCtx.fillRect(sx, sy, sw, sh);
          }
        }
      }

      // Data maps (bumpMap / roughnessMap) MUST remain in linear space
      var bumpMap = (T && T.CanvasTexture) ? new T.CanvasTexture(bumpCanvas) : null;
      var roughnessMap = (T && T.CanvasTexture) ? new T.CanvasTexture(roughCanvas) : null;
      if (bumpMap && T) {
        bumpMap.wrapS = T.RepeatWrapping || 1000;
        bumpMap.wrapT = T.RepeatWrapping || 1000;
        if (T.LinearEncoding !== undefined) bumpMap.encoding = T.LinearEncoding;
        bumpMap.needsUpdate = true;
      }
      if (roughnessMap && T) {
        roughnessMap.wrapS = T.RepeatWrapping || 1000;
        roughnessMap.wrapT = T.RepeatWrapping || 1000;
        if (T.LinearEncoding !== undefined) roughnessMap.encoding = T.LinearEncoding;
        roughnessMap.needsUpdate = true;
      }
      var pair = { bumpMap: bumpMap, roughnessMap: roughnessMap };
      dataMapCache[key] = pair;
      return pair;
    }

    function buildNeutralStudioEnv(renderer) {
      var T = getT();
      if (!T || !renderer || !T.PMREMGenerator || typeof renderer.getContext !== 'function') return null;
      var pmrem = null;
      var envScene = null;
      try {
        pmrem = new T.PMREMGenerator(renderer);
        envScene = new T.Scene();
        envScene.background = new T.Color(0x1e293b);
        var panelGeo = new T.PlaneGeometry(14, 14);
        var panels = [
          { pos: [0, 10, 0], rot: [Math.PI * 0.5, 0, 0], col: 0xfff4e0 },
          { pos: [12, 4, 8], rot: [0, -Math.PI * 0.65, 0], col: 0xfde68a },
          { pos: [-12, 5, -8], rot: [0, Math.PI * 0.35, 0], col: 0x7dd3fc },
          { pos: [0, -9, 0], rot: [-Math.PI * 0.5, 0, 0], col: 0x0f172a }
        ];
        var mats = [];
        for (var i = 0; i < panels.length; i++) {
          var p = panels[i];
          var m = new T.MeshBasicMaterial({ color: p.col, side: T.DoubleSide || 2 });
          mats.push(m);
          var mesh = new T.Mesh(panelGeo, m);
          mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
          mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
          envScene.add(mesh);
        }
        var rt = pmrem.fromScene(envScene, 0.04);
        panelGeo.dispose();
        for (var j = 0; j < mats.length; j++) mats[j].dispose();
        pmrem.dispose();
        return rt && rt.texture ? rt.texture : null;
      } catch (e) {
        if (pmrem && typeof pmrem.dispose === 'function') try { pmrem.dispose(); } catch (err) {}
        return null;
      }
    }

    var PRESETS = {
      grass:   { color: 0x2f7d46, roughness: 0.88, metalness: 0.02, bumpScale: 0.08, albedo: 'turf', env: 0.45 },
      metal:   { color: 0x94a3b8, roughness: 0.28, metalness: 0.88, bumpScale: 0.03, albedo: 'metal', env: 1.15 },
      asphalt: { color: 0x272d38, roughness: 0.9,  metalness: 0.04, bumpScale: 0.06, albedo: 'asphalt', env: 0.35 },
      fabric:  { color: 0x3b5b8c, roughness: 0.92, metalness: 0.0,  bumpScale: 0.05, albedo: null, env: 0.3 },
      skin:    { color: 0xd9a07e, roughness: 0.62, metalness: 0.0,  bumpScale: 0.015, albedo: null, env: 0.45 },
      glass:   { color: 0xe0f2fe, roughness: 0.08, metalness: 0.12, bumpScale: 0.008, albedo: null, env: 1.35, transparent: true, opacity: 0.34, clearcoat: 1.0, clearcoatRoughness: 0.08 },
      stone:   { color: 0x64748b, roughness: 0.84, metalness: 0.05, bumpScale: 0.09, albedo: 'stone', env: 0.4 },
      neon:    { color: 0x22d3ee, roughness: 0.22, metalness: 0.35, bumpScale: 0.02, albedo: null, env: 0.85, emissiveIntensity: 1.45 }
    };

    return {
      TYPES: Object.keys(PRESETS),
      makeRealisticMaterial: function(type, color, opts) {
        opts = opts || {};
        var T = getT();
        var key = normalizeMatType(type);
        var spec = PRESETS[key];
        if (!T || !T.MeshStandardMaterial) return { color: color || spec.color, roughness: spec.roughness, metalness: spec.metalness };
        var maps = getProceduralDataMaps(key);
        var resolvedColor = color !== undefined && color !== null
          ? (key === 'neon' ? color : (window.TextureHelper ? window.TextureHelper.sanitizeColor(color) : color))
          : spec.color;
        var mapTex = opts.map || null;
        if (!mapTex && spec.albedo && window.TextureHelper && typeof window.TextureHelper.get === 'function') {
          try {
            mapTex = window.TextureHelper.get(spec.albedo, opts.palette || 'twilight', opts.repeat ? { repeat: opts.repeat } : undefined);
          } catch (e) {}
        }
        var bumpMap = opts.bumpMap !== undefined ? opts.bumpMap : maps.bumpMap;
        var roughMap = opts.roughnessMap !== undefined ? opts.roughnessMap : maps.roughnessMap;
        if (opts.repeat && bumpMap && typeof bumpMap.clone === 'function') {
          bumpMap = bumpMap.clone();
          var rx = Array.isArray(opts.repeat) ? opts.repeat[0] : (typeof opts.repeat === 'number' ? opts.repeat : 1);
          var ry = Array.isArray(opts.repeat) ? opts.repeat[1] : rx;
          bumpMap.repeat.set(rx || 1, ry || 1);
          bumpMap.needsUpdate = true;
        }
        if (opts.repeat && roughMap && typeof roughMap.clone === 'function') {
          roughMap = roughMap.clone();
          var rrx = Array.isArray(opts.repeat) ? opts.repeat[0] : (typeof opts.repeat === 'number' ? opts.repeat : 1);
          var rry = Array.isArray(opts.repeat) ? opts.repeat[1] : rrx;
          roughMap.repeat.set(rrx || 1, rry || 1);
          roughMap.needsUpdate = true;
        }
        var params = {
          color: resolvedColor,
          roughness: typeof opts.roughness === 'number' ? opts.roughness : spec.roughness,
          metalness: typeof opts.metalness === 'number' ? opts.metalness : spec.metalness,
          bumpMap: bumpMap || undefined,
          bumpScale: typeof opts.bumpScale === 'number' ? opts.bumpScale : spec.bumpScale,
          roughnessMap: roughMap || undefined,
          envMapIntensity: typeof opts.envMapIntensity === 'number' ? opts.envMapIntensity : spec.env
        };
        if (mapTex) params.map = mapTex;
        if (spec.transparent || opts.transparent) {
          params.transparent = true;
          params.opacity = typeof opts.opacity === 'number' ? opts.opacity : (spec.opacity || 0.35);
          params.depthWrite = false;
        }
        if (key === 'neon') {
          params.emissive = opts.emissive !== undefined ? opts.emissive : resolvedColor;
          params.emissiveIntensity = typeof opts.emissiveIntensity === 'number' ? opts.emissiveIntensity : spec.emissiveIntensity;
        }
        if (opts.side !== undefined) params.side = opts.side;
        var mat;
        if (key === 'glass' && T.MeshPhysicalMaterial) {
          params.clearcoat = typeof opts.clearcoat === 'number' ? opts.clearcoat : 1.0;
          params.clearcoatRoughness = typeof opts.clearcoatRoughness === 'number' ? opts.clearcoatRoughness : 0.08;
          params.reflectivity = 0.9;
          mat = new T.MeshPhysicalMaterial(params);
        } else {
          mat = new T.MeshStandardMaterial(params);
        }
        mat.userData = mat.userData || {};
        mat.userData.realismType = key;
        return mat;
      },
      enhanceScene: function(scene, renderer, opts) {
        opts = opts || {};
        var T = getT();
        var sc = (scene && scene.isScene) ? scene : window.__ENDLOCK_LAST_SCENE__;
        var rd = (renderer && renderer.domElement) ? renderer : window.__ENDLOCK_LAST_RENDERER__;
        if (window.EffectsHelper && typeof window.EffectsHelper.applyStudioLighting === 'function') {
          window.EffectsHelper.applyStudioLighting(sc, rd, opts);
        }
        if (!sc || !T) return { enhanced: false };
        sc.userData = sc.userData || {};
        var softGl = isSoftwareWebGL();
        if (!sc.environment && rd && opts.environment !== false) {
          var envTex = buildNeutralStudioEnv(rd);
          if (envTex) sc.environment = envTex;
        }
        if (typeof sc.traverse === 'function') {
          sc.traverse(function(obj) {
            if (!obj || !obj.isMesh || obj.name === 'SkyboxDome') return;
            if (obj.userData && obj.userData.__skipRealism) return;
            if (!softGl) {
              var geo = obj.geometry;
              var isFloor = geo && geo.parameters && ((geo.parameters.width || 0) >= 24 && (geo.parameters.height || 0) >= 24);
              obj.receiveShadow = true;
              if (!isFloor && obj.material && !obj.material.transparent) obj.castShadow = true;
            }
            var m = obj.material;
            if (m && m.type === 'MeshLambertMaterial' && T.MeshStandardMaterial && opts.upgradeMaterials !== false) {
              obj.material = new T.MeshStandardMaterial({
                color: m.color ? m.color.clone() : 0x94a3b8,
                map: m.map || null,
                emissive: m.emissive ? m.emissive.clone() : 0x000000,
                roughness: 0.72,
                metalness: 0.08,
                transparent: Boolean(m.transparent),
                opacity: typeof m.opacity === 'number' ? m.opacity : 1,
                side: m.side || 0
              });
            }
          });
        }
        sc.userData.__endlockRealismEnhanced__ = true;
        return { enhanced: true, hasEnvironment: Boolean(sc.environment) };
      }
    };
  })();

  // -------------------------------------------------------------------------
  // 27) AssetHelper.loadGLB (Creator .glb + Open-Source CDN Presets + Mixers)
  // -------------------------------------------------------------------------
  if (window.AssetHelper) {
    var GLB_PRESETS = {
      robot: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
      soldier: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/models/gltf/Soldier.glb',
      fox: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Models@master/2.0/Fox/glTF-Binary/Fox.glb',
      truck: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Models@master/2.0/CesiumMilkTruck/glTF-Binary/CesiumMilkTruck.glb',
      helmet: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Models@master/2.0/DamagedHelmet/glTF-Binary/DamagedHelmet.glb',
      parrot: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/models/gltf/Parrot.glb'
    };
    var activeGlbMixers = [];
    var lastMixerFrameMs = -1;

    function isSafeGlbUrl(url) {
      if (!url || typeof url !== 'string') return false;
      var trimmed = url.trim();
      if (/^https?:\\/\\//i.test(trimmed)) return true;
      if (/^blob:/i.test(trimmed)) return true;
      if (/^data:(?:model\\/gltf-binary|model\\/gltf\\+json|application\\/octet-stream)[;,]/i.test(trimmed)) return true;
      return false;
    }

    function buildProceduralGlbFallback(presetKey, T) {
      var k = String(presetKey || '').toLowerCase();
      if (k === 'truck' && window.AssetHelper.createCar) {
        return window.AssetHelper.createCar({ color: 0xe2e8f0, scale: 0.95 });
      }
      if ((k === 'robot' || k === 'soldier') && window.AssetHelper.createCharacter) {
        return window.AssetHelper.createCharacter({
          color: k === 'robot' ? 0xf59e0b : 0x3f6212,
          shortsColor: 0x1e293b,
          accentColor: k === 'robot' ? 0x38bdf8 : 0xa3e635
        });
      }
      var g = new T.Group();
      var bodyMat = new T.MeshStandardMaterial({
        color: k === 'fox' ? 0xd97706 : k === 'parrot' ? 0x0ea5e9 : k === 'helmet' ? 0x475569 : 0x64748b,
        roughness: k === 'helmet' ? 0.25 : 0.62,
        metalness: k === 'helmet' ? 0.85 : 0.1
      });
      var accentMat = new T.MeshStandardMaterial({
        color: k === 'fox' ? 0xf8fafc : k === 'parrot' ? 0xfacc15 : 0x38bdf8,
        emissive: k === 'helmet' ? 0x0284c7 : 0x000000,
        emissiveIntensity: k === 'helmet' ? 0.65 : 0,
        roughness: 0.35
      });
      if (k === 'helmet') {
        var dome = new T.Mesh(new T.SphereGeometry(0.62, 18, 14), bodyMat); dome.position.y = 0.72;
        var visor = new T.Mesh(new T.SphereGeometry(0.56, 16, 12), accentMat); visor.position.set(0, 0.72, 0.16); visor.scale.set(0.95, 0.62, 0.78);
        var collar = new T.Mesh(new T.CylinderGeometry(0.42, 0.5, 0.24, 16), bodyMat); collar.position.y = 0.22;
        g.add(dome, visor, collar);
      } else if (k === 'parrot') {
        var torso = new T.Mesh(new T.SphereGeometry(0.42, 14, 12), bodyMat); torso.scale.set(0.8, 1.35, 0.9); torso.position.y = 0.95;
        var wingL = new T.Mesh(new T.BoxGeometry(0.85, 0.08, 0.38), accentMat); wingL.position.set(-0.58, 1.02, 0); wingL.rotation.z = 0.28;
        var wingR = wingL.clone(); wingR.position.x = 0.58; wingR.rotation.z = -0.28;
        var beak = new T.Mesh(new T.ConeGeometry(0.11, 0.28, 8), accentMat); beak.rotation.x = Math.PI * 0.5; beak.position.set(0, 1.36, 0.42);
        g.add(torso, wingL, wingR, beak);
      } else {
        var back = new T.Mesh(new T.BoxGeometry(0.58, 0.48, 1.15), bodyMat); back.position.y = 0.58;
        var head = new T.Mesh(new T.ConeGeometry(0.28, 0.55, 8), bodyMat); head.rotation.x = Math.PI * 0.5; head.position.set(0, 0.86, 0.72);
        var tail = new T.Mesh(new T.ConeGeometry(0.18, 0.72, 8), accentMat); tail.rotation.x = -Math.PI * 0.35; tail.position.set(0, 0.62, -0.82);
        g.add(back, head, tail);
        var legPos = [[-0.2, 0.2, 0.38], [0.2, 0.2, 0.38], [-0.2, 0.2, -0.38], [0.2, 0.2, -0.38]];
        for (var i = 0; i < legPos.length; i++) {
          var leg = new T.Mesh(new T.CylinderGeometry(0.07, 0.06, 0.42, 8), accentMat);
          leg.position.set(legPos[i][0], legPos[i][1], legPos[i][2]);
          g.add(leg);
        }
      }
      g.traverse(function(c) { if (c.isMesh) { c.castShadow = !isSoftwareWebGL(); c.receiveShadow = true; } });
      return g;
    }

    window.AssetHelper.GLB_PRESETS = GLB_PRESETS;
    window.AssetHelper.updateMixers = function(dt, frameStamp) {
      if (typeof frameStamp === 'number' && frameStamp === lastMixerFrameMs) return;
      if (typeof frameStamp === 'number') lastMixerFrameMs = frameStamp;
      var step = Math.min(0.033, Math.max(0.0001, dt || 0.016));
      for (var i = activeGlbMixers.length - 1; i >= 0; i--) {
        var entry = activeGlbMixers[i];
        if (!entry || !entry.mixer || entry.disposed) {
          activeGlbMixers.splice(i, 1);
          continue;
        }
        try { entry.mixer.update(step); } catch (e) {}
      }
    };

    window.AssetHelper.loadGLB = function(sceneOrPreset, presetOrOpts, maybeOpts) {
      var T = getT();
      var scene = null, rawTarget = '', opts = {};
      if (sceneOrPreset && sceneOrPreset.isScene) {
        scene = sceneOrPreset;
        rawTarget = String(presetOrOpts || '');
        opts = (maybeOpts && typeof maybeOpts === 'object') ? maybeOpts : {};
      } else {
        rawTarget = String(sceneOrPreset || '');
        opts = (presetOrOpts && typeof presetOrOpts === 'object') ? presetOrOpts : {};
      }
      if (!T || !T.Group) return { position: { set: function(){} }, rotation: { set: function(){} }, scale: { setScalar: function(){} }, userData: {} };
      installGlobalRenderHook();

      var key = rawTarget.trim().toLowerCase();
      var isPreset = Object.prototype.hasOwnProperty.call(GLB_PRESETS, key);
      var resolvedUrl = isPreset ? GLB_PRESETS[key] : rawTarget.trim();
      if (!isPreset && resolvedUrl && !isSafeGlbUrl(resolvedUrl) && window.FileHelper && typeof window.FileHelper.getUrl === 'function') {
        var uploadedUrl = window.FileHelper.getUrl(resolvedUrl);
        if (uploadedUrl) resolvedUrl = uploadedUrl;
      }

      var container = new T.Group();
      container.name = opts.name || ('GLB_' + (isPreset ? key : 'Model'));
      var fallbackModel = buildProceduralGlbFallback(isPreset ? key : 'robot', T);
      var targetScale = typeof opts.scale === 'number' && isFinite(opts.scale) && opts.scale > 0 ? opts.scale : 1;
      fallbackModel.scale.setScalar(targetScale);
      container.add(fallbackModel);
      if (typeof opts.x === 'number' || typeof opts.y === 'number' || typeof opts.z === 'number') {
        container.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
      }
      if (scene) scene.add(container);

      var actions = Object.create(null);
      var currentAction = null;
      var mixerEntry = null;
      container.userData.loaded = false;
      container.userData.preset = isPreset ? key : null;
      container.userData.mixer = null;
      container.userData.actions = actions;
      container.userData.clips = [];
      container.userData.play = function(clipName, fadeSec) {
        var act = clipName ? (actions[clipName] || actions[String(clipName).toLowerCase()]) : null;
        if (!act) {
          var firstKey = Object.keys(actions)[0];
          act = firstKey ? actions[firstKey] : null;
        }
        if (!act || act === currentAction) return act;
        if (currentAction && typeof currentAction.fadeOut === 'function') {
          currentAction.fadeOut(typeof fadeSec === 'number' ? fadeSec : 0.25);
        }
        if (typeof act.reset === 'function') act.reset();
        if (typeof act.fadeIn === 'function') act.fadeIn(typeof fadeSec === 'number' ? fadeSec : 0.25);
        if (typeof act.play === 'function') act.play();
        currentAction = act;
        return act;
      };
      container.userData.update = function(dt) {
        if (container.userData.mixer && typeof container.userData.mixer.update === 'function') {
          container.userData.mixer.update(Math.min(0.033, Math.max(0.0001, dt || 0.016)));
        }
      };

      var resolveReady;
      container.userData.ready = new Promise(function(res) { resolveReady = res; });

      function useFallback() {
        container.userData.fallback = true;
        if (typeof opts.onError === 'function') {
          try { opts.onError(container); } catch (e) {}
        }
        resolveReady({ scene: container, fallback: true });
      }

      if (!isSafeGlbUrl(resolvedUrl) || !T.GLTFLoader) {
        setTimeout(useFallback, 0);
        return container;
      }

      try {
        var loader = new T.GLTFLoader();
        if (typeof loader.setCrossOrigin === 'function') loader.setCrossOrigin('anonymous');
        loader.load(
          resolvedUrl,
          function(gltf) {
            try {
              var model = (gltf && (gltf.scene || (gltf.scenes && gltf.scenes[0]))) || null;
              if (!model) { useFallback(); return; }
              var softGl = isSoftwareWebGL();
              if (typeof model.traverse === 'function') {
                model.traverse(function(c) {
                  if (c && c.isMesh) {
                    c.castShadow = !softGl;
                    c.receiveShadow = true;
                  }
                });
              }
              // Normalize to bottom-center pivot and apply targetScale
              if (T.Box3 && T.Vector3) {
                var box = new T.Box3().setFromObject(model);
                var size = box.getSize(new T.Vector3());
                var center = box.getCenter(new T.Vector3());
                var maxDim = Math.max(size.x || 0, size.y || 0, size.z || 0, 0.001);
                var desiredSize = (typeof opts.normalizeSize === 'number' ? opts.normalizeSize : 2.1) * targetScale;
                var fit = opts.normalize === false ? targetScale : (desiredSize / maxDim);
                model.scale.setScalar(fit);
                model.position.set(-center.x * fit, -box.min.y * fit, -center.z * fit);
              } else {
                model.scale.setScalar(targetScale);
              }
              container.remove(fallbackModel);
              container.add(model);
              container.userData.model = model;
              container.userData.loaded = true;
              container.userData.fallback = false;

              var clips = (gltf && Array.isArray(gltf.animations)) ? gltf.animations : [];
              container.userData.clips = clips;
              if (clips.length > 0 && T.AnimationMixer) {
                var mixer = new T.AnimationMixer(model);
                container.userData.mixer = mixer;
                for (var i = 0; i < clips.length; i++) {
                  var clip = clips[i];
                  var action = mixer.clipAction(clip);
                  var cName = clip.name || ('clip_' + i);
                  actions[cName] = action;
                  actions[cName.toLowerCase()] = action;
                }
                if (opts.autoPlay !== false) {
                  var preferred = opts.clip || 'idle';
                  var picked = actions[preferred] || actions[String(preferred).toLowerCase()] || actions.survey || actions.walk || actions.walking || actions.run || actions[clips[0].name || 'clip_0'];
                  if (picked) { picked.play(); currentAction = picked; }
                }
                mixerEntry = { mixer: mixer, disposed: false };
                activeGlbMixers.push(mixerEntry);
              }
              if (typeof opts.onLoad === 'function') {
                try { opts.onLoad(container, gltf); } catch (e) {}
              }
              resolveReady({ scene: container, model: model, gltf: gltf, fallback: false });
            } catch (err) {
              useFallback();
            }
          },
          undefined,
          function() { useFallback(); }
        );
      } catch (err) {
        setTimeout(useFallback, 0);
      }
      return container;
    };
  }

  // -------------------------------------------------------------------------
  // 28) window.SmoothEngine (60fps Clamped Loop, Pooling, Adaptive DPR)
  // -------------------------------------------------------------------------
  (function() {
    if (window.SmoothEngine) return;
    var activeLoops = [];
    var materialCache = Object.create(null);
    var vec3Ring = [];
    var vec3Cursor = 0;
    var adaptiveRenderers = [];
    var currentFps = 60;
    var currentDpr = isSoftwareWebGL() ? 1 : Math.min((window.devicePixelRatio || 1), 2);
    var fpsAccumFrames = 0;
    var fpsAccumMs = 0;

    function getActiveGl() {
      var rd = window.__ENDLOCK_LAST_RENDERER__;
      if (rd && typeof rd.getContext === 'function') {
        try { return rd.getContext(); } catch (e) {}
      }
      return null;
    }

    function afterDrawPace(cb) {
      var gl = getActiveGl();
      if (!gl || typeof gl.fenceSync !== 'function' || typeof gl.SYNC_GPU_COMMANDS_COMPLETE === 'undefined') {
        setTimeout(cb, 0);
        return;
      }
      var sync = null;
      try {
        sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (typeof gl.flush === 'function') gl.flush();
      } catch (e) {
        setTimeout(cb, 0);
        return;
      }
      if (!sync) {
        setTimeout(cb, 0);
        return;
      }
      var started = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      var poll = function() {
        var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        var done = (now - started) >= 50;
        if (!done) {
          try {
            var status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (status === gl.SIGNALED || status === gl.WAIT_FAILED) done = true;
          } catch (e) {
            done = true;
          }
        }
        if (done) {
          try { if (typeof gl.deleteSync === 'function') gl.deleteSync(sync); } catch (e) {}
          cb();
        } else {
          setTimeout(poll, 4);
        }
      };
      setTimeout(poll, 0);
    }

    function applyAdaptiveDpr(targetDpr) {
      currentDpr = targetDpr;
      var list = adaptiveRenderers.slice();
      var lastRd = window.__ENDLOCK_LAST_RENDERER__;
      if (lastRd && list.indexOf(lastRd) === -1) list.push(lastRd);
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (r && typeof r.setPixelRatio === 'function') {
          try { r.setPixelRatio(targetDpr); } catch (e) {}
        }
      }
    }

    function sampleFps(rawDeltaMs) {
      if (!(rawDeltaMs > 0 && rawDeltaMs < 2000)) return;
      fpsAccumFrames++;
      fpsAccumMs += rawDeltaMs;
      if (fpsAccumMs >= 900 || fpsAccumFrames >= 45) {
        currentFps = Math.max(1, Math.min(240, Math.round((fpsAccumFrames * 1000) / fpsAccumMs)));
        fpsAccumFrames = 0;
        fpsAccumMs = 0;
        if (!isSoftwareWebGL()) {
          var maxDpr = Math.min((window.devicePixelRatio || 1), 2);
          if (currentFps < 48 && currentDpr > 0.75) {
            applyAdaptiveDpr(Math.max(0.75, Math.round((currentDpr - 0.15) * 100) / 100));
          } else if (currentFps >= 57 && currentDpr < maxDpr) {
            applyAdaptiveDpr(Math.min(maxDpr, Math.round((currentDpr + 0.1) * 100) / 100));
          }
        }
      }
    }

    window.SmoothEngine = {
      loop: function(fn, opts) {
        opts = opts || {};
        if (typeof fn !== 'function') {
          return { stop: function(){}, pause: function(){}, resume: function(){}, isRunning: function(){ return false; }, isPaused: function(){ return false; } };
        }
        var maxDt = (typeof opts.maxDt === 'number' && isFinite(opts.maxDt) && opts.maxDt > 0) ? Math.min(0.033, opts.maxDt) : 0.033;
        var state = {
          running: true,
          paused: false,
          rafId: 0,
          lastTs: -1,
          elapsed: 0,
          frame: 0
        };
        if (isSoftwareWebGL()) {
          applyAdaptiveDpr(1);
        }
        var raf = window.requestAnimationFrame || function(cb) { return setTimeout(function() { cb(Date.now()); }, 16); };
        var caf = window.cancelAnimationFrame || clearTimeout;

        function scheduleNext() {
          if (!state.running) return;
          state.rafId = raf(tick);
        }

        function tick(ts) {
          if (!state.running) return;
          var now = (typeof ts === 'number' && isFinite(ts)) ? ts : ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now());
          if (state.lastTs < 0) state.lastTs = now - 16.6667;
          var rawMs = now - state.lastTs;
          state.lastTs = now;
          sampleFps(rawMs);

          if (!state.paused) {
            var dt = Math.min(maxDt, Math.max(0.0001, rawMs / 1000));
            state.elapsed += dt;
            state.frame++;
            if (window.AssetHelper && typeof window.AssetHelper.updateMixers === 'function') {
              try { window.AssetHelper.updateMixers(dt, now); } catch (e) {}
            }
            try {
              fn(dt, state.elapsed, state.frame);
            } catch (err) {
              if (window.console && console.error) console.error('[SmoothEngine]', err);
            }
          }

          if (!state.running) return;
          if (isSoftwareWebGL() && opts.paceSoftwareWebGL !== false) {
            afterDrawPace(scheduleNext);
          } else {
            scheduleNext();
          }
        }

        var handle = {
          stop: function() {
            state.running = false;
            try { caf(state.rafId); } catch (e) {}
            var idx = activeLoops.indexOf(handle);
            if (idx !== -1) activeLoops.splice(idx, 1);
          },
          pause: function() { state.paused = true; },
          resume: function() { state.paused = false; state.lastTs = -1; },
          isRunning: function() { return state.running; },
          isPaused: function() { return state.paused; }
        };
        activeLoops.push(handle);
        scheduleNext();
        return handle;
      },
      createPool: function(factory, reset, initialSize) {
        var free = [];
        var active = [];
        var initCount = (typeof initialSize === 'number' && initialSize > 0) ? Math.min(1000, Math.floor(initialSize)) : 0;
        for (var i = 0; i < initCount; i++) {
          if (typeof factory === 'function') free.push(factory());
        }
        return {
          acquire: function() {
            var item = free.length > 0 ? free.pop() : (typeof factory === 'function' ? factory() : {});
            if (typeof reset === 'function') {
              try { reset(item); } catch (e) {}
            }
            if (item && typeof item.visible === 'boolean') item.visible = true;
            active.push(item);
            return item;
          },
          release: function(item) {
            var idx = active.indexOf(item);
            if (idx !== -1) active.splice(idx, 1);
            if (item && typeof item.visible === 'boolean') item.visible = false;
            if (free.indexOf(item) === -1) free.push(item);
          },
          releaseAll: function() {
            while (active.length > 0) {
              var it = active.pop();
              if (it && typeof it.visible === 'boolean') it.visible = false;
              free.push(it);
            }
          },
          size: function() { return free.length + active.length; },
          activeCount: function() { return active.length; },
          clear: function() { free.length = 0; active.length = 0; }
        };
      },
      getMaterial: function(key, factory) {
        var k = String(key || 'default');
        if (materialCache[k]) return materialCache[k];
        if (typeof factory === 'function') {
          var mat = factory();
          if (mat) materialCache[k] = mat;
          return mat;
        }
        return null;
      },
      disposeMaterials: function() {
        var keys = Object.keys(materialCache);
        for (var i = 0; i < keys.length; i++) {
          var m = materialCache[keys[i]];
          if (m && typeof m.dispose === 'function') {
            try { m.dispose(); } catch (e) {}
          }
          delete materialCache[keys[i]];
        }
      },
      vec3: function(x, y, z) {
        var T = window.THREE;
        if (!T || !T.Vector3) return { x: x || 0, y: y || 0, z: z || 0 };
        if (vec3Ring.length < 32) {
          for (var i = vec3Ring.length; i < 32; i++) vec3Ring.push(new T.Vector3());
        }
        var v = vec3Ring[vec3Cursor];
        vec3Cursor = (vec3Cursor + 1) & 31;
        v.set(x || 0, y || 0, z || 0);
        return v;
      },
      enableAdaptiveDPR: function(renderer) {
        if (!renderer) return;
        if (adaptiveRenderers.indexOf(renderer) === -1) adaptiveRenderers.push(renderer);
        if (typeof renderer.setPixelRatio === 'function') {
          try { renderer.setPixelRatio(isSoftwareWebGL() ? 1 : currentDpr); } catch (e) {}
        }
      },
      getFps: function() { return currentFps; },
      getDpr: function() { return currentDpr; },
      stopAll: function() {
        var copy = activeLoops.slice();
        for (var i = 0; i < copy.length; i++) copy[i].stop();
      }
    };
  })();

  // -------------------------------------------------------------------------
  // 29) window.CloudMultiplayerHelper (Free Hosted Rooms + Global Leaderboard)
  // -------------------------------------------------------------------------
  (function() {
    if (window.CloudMultiplayerHelper) return;
    var activeRooms = [];
    var cachedPlayerId = '';
    var LB_PREFIX = 'endlock_mp_lb_v1_';

    function getEndpoint() {
      var ep = window.__ENDLOCK_MULTIPLAYER_ENDPOINT__;
      if (typeof ep === 'string' && ep.trim()) return ep.trim();
      return '/api/multiplayer';
    }

    function getPlayerId() {
      if (cachedPlayerId) return cachedPlayerId;
      try {
        var stored = window.sessionStorage && window.sessionStorage.getItem('endlock_mp_pid');
        if (stored && /^[a-zA-Z0-9._:-]{4,64}$/.test(stored)) {
          cachedPlayerId = stored;
          return cachedPlayerId;
        }
      } catch (e) {}
      cachedPlayerId = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
      try {
        if (window.sessionStorage) window.sessionStorage.setItem('endlock_mp_pid', cachedPlayerId);
      } catch (e) {}
      return cachedPlayerId;
    }

    function cleanRoomCode(raw) {
      var s = String(raw || 'LOBBY').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
      return s.length >= 2 ? s : 'LOBBY';
    }

    function cleanGameId(raw) {
      var s = String(raw || 'endlock-game').replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, 64);
      return s || 'endlock-game';
    }

    function cleanName(raw) {
      var s = String(raw || 'Player').replace(/[\\u0000-\\u001F\\u007F]/g, '').trim().slice(0, 32);
      return s || 'Player';
    }

    function readLocalLeaderboard(gameId) {
      try {
        var raw = window.localStorage && window.localStorage.getItem(LB_PREFIX + gameId);
        if (!raw) return [];
        var parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    }

    function writeLocalLeaderboard(gameId, scores) {
      try {
        if (window.localStorage) {
          window.localStorage.setItem(LB_PREFIX + gameId, JSON.stringify(scores.slice(0, 10)));
        }
      } catch (e) {}
    }

    function mergeLeaderboard(list, entry) {
      var next = [];
      var matched = false;
      for (var i = 0; i < list.length; i++) {
        var item = list[i];
        if (!item || typeof item !== 'object') continue;
        if (entry.playerId && item.playerId === entry.playerId) {
          matched = true;
          if (entry.score >= Number(item.score || 0)) {
            next.push(entry);
          } else {
            next.push(item);
          }
        } else {
          next.push(item);
        }
      }
      if (!matched) next.push(entry);
      next.sort(function(a, b) {
        var diff = Number(b.score || 0) - Number(a.score || 0);
        if (diff !== 0) return diff;
        return Number(a.updatedAt || 0) - Number(b.updatedAt || 0);
      });
      return next.slice(0, 10);
    }

    function safeFetchJson(url, init) {
      if (typeof window.fetch !== 'function') return Promise.resolve(null);
      try {
        return window.fetch(url, init).then(function(res) {
          if (!res || !res.ok) return null;
          return res.json().catch(function() { return null; });
        }).catch(function() { return null; });
      } catch (e) {
        return Promise.resolve(null);
      }
    }

    window.CloudMultiplayerHelper = {
      getEndpoint: getEndpoint,
      getPlayerId: getPlayerId,
      joinRoom: function(roomCode, onSync, opts) {
        if (typeof onSync === 'object' && onSync !== null && !opts) {
          opts = onSync;
          onSync = opts.onSync;
        }
        opts = opts || {};
        var code = cleanRoomCode(roomCode);
        var pid = cleanGameId(opts.playerId || getPlayerId());
        var playerName = cleanName(opts.name || 'Player');
        var pollMs = Math.max(150, Math.min(2000, Number(opts.pollIntervalMs) || 350));
        var sendMs = Math.max(50, Math.min(1000, Number(opts.sendIntervalMs) || 120));
        var closed = false;
        var inFlight = false;
        var pollTimer = null;
        var lastSendAt = 0;
        var queuedState = null;
        var flushTimer = null;
        var localPeers = Object.create(null);
        localPeers[pid] = { id: pid, name: playerName, state: opts.state || {}, lastSeen: Date.now() };
        var latestPlayers = [localPeers[pid]];
        var bc = null;

        function emit(players, offline) {
          latestPlayers = Array.isArray(players) ? players : [];
          if (typeof onSync === 'function') {
            try {
              onSync(latestPlayers.slice(), pid, { roomCode: code, offline: Boolean(offline) });
            } catch (e) {}
          }
        }

        function pruneLocalPeers() {
          var cutoff = Date.now() - 30000;
          var arr = [];
          var keys = Object.keys(localPeers);
          for (var i = 0; i < keys.length; i++) {
            var p = localPeers[keys[i]];
            if (p && p.lastSeen >= cutoff) arr.push(p);
            else delete localPeers[keys[i]];
          }
          return arr;
        }

        if (typeof window.BroadcastChannel === 'function') {
          try {
            bc = new window.BroadcastChannel('endlock_mp_' + code);
            bc.onmessage = function(ev) {
              if (closed || !ev || !ev.data) return;
              var msg = ev.data;
              if (msg.type === 'state' && msg.id && msg.id !== pid) {
                localPeers[msg.id] = { id: msg.id, name: cleanName(msg.name), state: msg.state || {}, lastSeen: Date.now() };
                emit(pruneLocalPeers(), true);
              } else if (msg.type === 'leave' && msg.id && msg.id !== pid) {
                delete localPeers[msg.id];
                emit(pruneLocalPeers(), true);
              }
            };
          } catch (e) { bc = null; }
        }

        function postBroadcast(payload) {
          if (!bc) return;
          try { bc.postMessage(payload); } catch (e) {}
        }

        function postAction(body, keepalive) {
          return safeFetchJson(getEndpoint(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            keepalive: Boolean(keepalive)
          });
        }

        function doSend(stateObj) {
          if (closed) return;
          lastSendAt = Date.now();
          localPeers[pid] = { id: pid, name: playerName, state: stateObj || {}, lastSeen: lastSendAt };
          postBroadcast({ type: 'state', id: pid, name: playerName, state: stateObj || {} });
          postAction({ action: 'sync', roomCode: code, playerId: pid, name: playerName, state: stateObj || {} }, false).then(function(data) {
            if (closed) return;
            if (data && data.ok && Array.isArray(data.players)) {
              for (var i = 0; i < data.players.length; i++) {
                var rp = data.players[i];
                if (rp && rp.id) localPeers[rp.id] = rp;
              }
              emit(data.players, false);
            }
          });
        }

        function pollOnce() {
          if (closed || inFlight) return;
          inFlight = true;
          var qUrl = getEndpoint() + '?roomCode=' + encodeURIComponent(code);
          safeFetchJson(qUrl, { method: 'GET', cache: 'no-store' }).then(function(data) {
            inFlight = false;
            if (closed) return;
            if (data && data.ok && Array.isArray(data.players)) {
              emit(data.players, false);
            }
            pollTimer = setTimeout(pollOnce, pollMs);
          });
        }

        var ready = postAction({
          action: 'join',
          roomCode: code,
          playerId: pid,
          name: playerName,
          state: opts.state || {}
        }, false).then(function(data) {
          postBroadcast({ type: 'state', id: pid, name: playerName, state: opts.state || {} });
          if (data && data.ok && Array.isArray(data.players)) {
            emit(data.players, false);
            if (!closed) pollTimer = setTimeout(pollOnce, pollMs);
            return { ok: true, roomCode: code, playerId: pid, players: data.players, offline: false };
          }
          var fallbackList = pruneLocalPeers();
          emit(fallbackList, true);
          if (!closed) pollTimer = setTimeout(pollOnce, pollMs * 2);
          return { ok: true, roomCode: code, playerId: pid, players: fallbackList, offline: true };
        });

        function send(stateObj) {
          if (closed) return;
          var now = Date.now();
          if (now - lastSendAt >= sendMs) {
            if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
            queuedState = null;
            doSend(stateObj);
          } else {
            queuedState = stateObj;
            if (!flushTimer) {
              flushTimer = setTimeout(function() {
                flushTimer = null;
                if (queuedState !== null) {
                  var next = queuedState;
                  queuedState = null;
                  doSend(next);
                }
              }, sendMs - (now - lastSendAt));
            }
          }
        }

        var roomHandle = {
          roomCode: code,
          playerId: pid,
          ready: ready,
          send: send,
          sync: send,
          getPlayers: function() { return latestPlayers.slice(); },
          leave: function() {
            if (closed) return;
            closed = true;
            if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
            if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
            postBroadcast({ type: 'leave', id: pid });
            if (bc) { try { bc.close(); } catch (e) {} bc = null; }
            postAction({ action: 'leave', roomCode: code, playerId: pid }, true);
            var idx = activeRooms.indexOf(roomHandle);
            if (idx !== -1) activeRooms.splice(idx, 1);
          }
        };
        activeRooms.push(roomHandle);
        return roomHandle;
      },
      submitScore: function(gameId, name, score) {
        var gid = cleanGameId(gameId);
        var playerName = cleanName(name);
        var num = Number(score);
        if (!isFinite(num)) num = 0;
        num = Math.max(-1e12, Math.min(1e12, num));
        var pid = getPlayerId();
        var entry = { playerId: pid, name: playerName, score: num, updatedAt: Date.now() };
        var localMerged = mergeLeaderboard(readLocalLeaderboard(gid), entry);
        writeLocalLeaderboard(gid, localMerged);
        return safeFetchJson(getEndpoint(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'submit', gameId: gid, playerId: pid, name: playerName, score: num })
        }).then(function(data) {
          if (data && data.ok && Array.isArray(data.scores)) {
            writeLocalLeaderboard(gid, data.scores);
            return { ok: true, scores: data.scores, offline: false };
          }
          return { ok: true, scores: localMerged, offline: true };
        });
      },
      getLeaderboard: function(gameId, limit) {
        var gid = cleanGameId(gameId);
        var lim = Math.max(1, Math.min(10, Number(limit) || 10));
        var url = getEndpoint() + '?type=leaderboard&gameId=' + encodeURIComponent(gid) + '&limit=' + lim;
        return safeFetchJson(url, { method: 'GET', cache: 'no-store' }).then(function(data) {
          if (data && data.ok && Array.isArray(data.scores)) {
            writeLocalLeaderboard(gid, data.scores);
            return data.scores.slice(0, lim);
          }
          return readLocalLeaderboard(gid).slice(0, lim);
        });
      },
      leaveAll: function() {
        var copy = activeRooms.slice();
        for (var i = 0; i < copy.length; i++) copy[i].leave();
      }
    };

    window.addEventListener('beforeunload', function() {
      if (window.CloudMultiplayerHelper && typeof window.CloudMultiplayerHelper.leaveAll === 'function') {
        window.CloudMultiplayerHelper.leaveAll();
      }
    });
  })();

  // -------------------------------------------------------------------------
  // Shared Styles & DOM Utilities for App Building Engines (Sections 30-33)
  // -------------------------------------------------------------------------
  function ensureAppEngineStyles() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('__endlock_app_engines_css__')) return;
    var st = document.createElement('style');
    st.id = '__endlock_app_engines_css__';
    st.textContent = [
      '.el-app-root,.el-app-surface{font-family:"Inter",system-ui,-apple-system,sans-serif;color:#0f172a;box-sizing:border-box;}',
      '.el-app-root *,.el-app-surface *{box-sizing:border-box;}',
      '.el-heading{font-family:"Plus Jakarta Sans","Inter",system-ui,sans-serif;letter-spacing:-0.02em;}',
      '.el-num{font-variant-numeric:tabular-nums;}',
      '.el-hero-wave{position:relative;width:100%;overflow:hidden;pointer-events:none;line-height:0;user-select:none;}',
      '.el-hero-wave svg{display:block;width:100%;height:100%;}',
      '.el-bento-grid{display:grid;grid-template-columns:1fr;gap:16px;width:100%;}',
      '@media(min-width:640px){.el-bento-grid{grid-template-columns:repeat(2,minmax(0,1fr));}}',
      '@media(min-width:1024px){.el-bento-grid{grid-template-columns:repeat(var(--el-bento-cols,3),minmax(0,1fr));}.el-bento-span-2{grid-column:span 2;}.el-bento-span-3{grid-column:span 3;}.el-bento-row-2{grid-row:span 2;}}',
      '.el-bento-card{position:relative;display:flex;flex-direction:column;gap:8px;padding:20px;border-radius:16px;background:rgba(255,255,255,0.82);backdrop-filter:blur(12px);border:1px solid rgba(15,23,42,0.08);box-shadow:0 1px 2px rgba(15,23,42,0.04);transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease;}',
      '.el-bento-card:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(15,23,42,0.07);border-color:rgba(15,23,42,0.14);}',
      '.el-bento-card.is-clickable{cursor:pointer;}',
      '.el-dark .el-bento-card,.el-bento-card.el-dark{background:rgba(15,23,42,0.72);border-color:rgba(255,255,255,0.1);color:#f8fafc;}',
      '.el-dark .el-bento-card:hover,.el-bento-card.el-dark:hover{border-color:rgba(255,255,255,0.2);box-shadow:0 12px 28px rgba(0,0,0,0.35);}',
      '.el-shell{display:flex;min-height:100vh;width:100%;background:#f8fafc;color:#0f172a;transition:background .2s ease,color .2s ease;}',
      '.el-shell[data-el-theme="dark"]{background:#090d16;color:#f1f5f9;}',
      '.el-shell-sidebar{width:248px;flex-shrink:0;display:flex;flex-direction:column;gap:12px;padding:18px 14px;background:#ffffff;border-right:1px solid rgba(15,23,42,0.08);z-index:40;transition:transform .22s ease,background .2s ease;}',
      '.el-shell[data-el-theme="dark"] .el-shell-sidebar{background:#0f172a;border-right-color:rgba(255,255,255,0.09);}',
      '.el-shell-backdrop{display:none;position:fixed;inset:0;background:rgba(2,6,23,0.45);z-index:35;}',
      '.el-shell-nav{display:flex;flex-direction:column;gap:4px;flex:1;overflow-y:auto;}',
      '.el-shell-nav-btn{display:flex;align-items:center;gap:10px;width:100%;padding:9px 12px;border-radius:10px;border:0;background:transparent;color:#475569;font-size:13px;font-weight:500;cursor:pointer;text-align:left;white-space:nowrap;transition:background .15s ease,color .15s ease;}',
      '.el-shell-nav-btn:hover{background:#f1f5f9;color:#0f172a;}',
      '.el-shell-nav-btn[aria-current="page"]{background:#0f172a;color:#ffffff;font-weight:600;}',
      '.el-shell[data-el-theme="dark"] .el-shell-nav-btn{color:#94a3b8;}',
      '.el-shell[data-el-theme="dark"] .el-shell-nav-btn:hover{background:rgba(255,255,255,0.06);color:#f8fafc;}',
      '.el-shell[data-el-theme="dark"] .el-shell-nav-btn[aria-current="page"]{background:#f8fafc;color:#0f172a;}',
      '.el-shell-body{flex:1;min-width:0;display:flex;flex-direction:column;}',
      '.el-shell-header{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:12px;height:60px;padding:0 20px;background:rgba(255,255,255,0.85);backdrop-filter:blur(10px);border-bottom:1px solid rgba(15,23,42,0.08);}',
      '.el-shell[data-el-theme="dark"] .el-shell-header{background:rgba(15,23,42,0.82);border-bottom-color:rgba(255,255,255,0.09);}',
      '.el-shell-menu-btn{display:none;align-items:center;justify-content:center;width:36px;height:36px;border-radius:8px;border:1px solid rgba(15,23,42,0.12);background:transparent;color:inherit;cursor:pointer;flex-shrink:0;}',
      '.el-shell[data-el-theme="dark"] .el-shell-menu-btn{border-color:rgba(255,255,255,0.14);}',
      '.el-shell-main{flex:1;min-width:0;padding:24px;}',
      '@media(max-width:767px){.el-shell-sidebar{position:fixed;top:0;bottom:0;left:0;transform:translateX(-100%);}.el-shell.is-drawer-open .el-shell-sidebar{transform:translateX(0);}.el-shell.is-drawer-open .el-shell-backdrop{display:block;}.el-shell-menu-btn{display:inline-flex;}.el-shell-main{padding:16px;}}',
      '@keyframes elShimmer{0%{background-position:200% 0;}100%{background-position:-200% 0;}}',
      '.el-skeleton-line{height:14px;border-radius:8px;background:linear-gradient(90deg,#e2e8f0 25%,#f1f5f9 50%,#e2e8f0 75%);background-size:200% 100%;animation:elShimmer 1.4s ease-in-out infinite;}',
      '.el-dark .el-skeleton-line{background:linear-gradient(90deg,#1e293b 25%,#334155 50%,#1e293b 75%);background-size:200% 100%;}',
      '.el-toast-stack{position:fixed;top:16px;right:16px;z-index:99999;display:flex;flex-direction:column;gap:8px;max-width:min(360px,calc(100vw - 32px));pointer-events:none;}',
      '.el-toast{pointer-events:auto;display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:12px;background:#0f172a;color:#f8fafc;border:1px solid rgba(255,255,255,0.12);box-shadow:0 12px 30px rgba(2,6,23,0.28);font-size:13px;line-height:1.4;}',
      '.el-toast[data-type="success"]{border-left:3px solid #10b981;}',
      '.el-toast[data-type="error"]{border-left:3px solid #ef4444;}',
      '.el-toast[data-type="warning"]{border-left:3px solid #f59e0b;}',
      '.el-toast[data-type="info"]{border-left:3px solid #38bdf8;}',
      '.el-modal-backdrop{position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,0.55);backdrop-filter:blur(4px);}',
      '.el-modal-card{width:100%;max-width:440px;border-radius:16px;background:#ffffff;color:#0f172a;border:1px solid rgba(15,23,42,0.1);padding:22px;box-shadow:0 24px 48px rgba(2,6,23,0.22);}',
      '.el-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 15px;border-radius:10px;font-size:13px;font-weight:600;border:1px solid transparent;cursor:pointer;text-decoration:none;white-space:nowrap;transition:background .15s ease,border-color .15s ease,opacity .15s ease;}',
      '.el-btn-primary{background:#0f172a;color:#ffffff;}',
      '.el-btn-primary:hover{background:#1e293b;}',
      '.el-btn-danger{background:#dc2626;color:#ffffff;}',
      '.el-btn-danger:hover{background:#b91c1c;}',
      '.el-btn-ghost{background:#ffffff;color:#334155;border-color:#cbd5e1;}',
      '.el-btn-ghost:hover{background:#f8fafc;}',
      '.el-input{width:100%;padding:9px 12px;border-radius:10px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:13px;outline:none;}',
      '.el-input:focus{border-color:#0f172a;}',
      '.el-card{border-radius:16px;background:#ffffff;border:1px solid rgba(15,23,42,0.09);padding:22px;box-shadow:0 1px 3px rgba(15,23,42,0.04);}',
      '.el-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:600;white-space:nowrap;}',
      '.el-badge-paid{background:#dcfce7;color:#166534;}',
      '.el-badge-pending{background:#fef3c7;color:#92400e;}',
      '.el-badge-refunded{background:#f1f5f9;color:#475569;}',
      '.el-safety-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;white-space:nowrap;}',
      '.el-safety-badge.is-warn{background:#fef2f2;color:#991b1b;border-color:#fecaca;}',
      '.el-safety-footer{width:100%;margin-top:32px;padding:18px 20px;border-top:1px solid rgba(15,23,42,0.08);font-size:12px;color:#64748b;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;}',
      '.el-empty-state{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:40px 24px;border-radius:16px;border:1px dashed #cbd5e1;background:rgba(248,250,252,0.7);gap:10px;}',
      '.el-table-wrap{width:100%;overflow-x:auto;}',
      '.el-table{width:100%;border-collapse:collapse;font-size:13px;text-align:left;}',
      '.el-table th{padding:10px 12px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;border-bottom:1px solid #e2e8f0;white-space:nowrap;}',
      '.el-table td{padding:12px;border-bottom:1px solid #f1f5f9;vertical-align:middle;}',
      '@media(prefers-reduced-motion:reduce){.el-skeleton-line{animation:none;}.el-bento-card:hover{transform:none;}}',
      '@media print{body.el-printing-receipt *{visibility:hidden !important;}body.el-printing-receipt .el-receipt-printable,body.el-printing-receipt .el-receipt-printable *{visibility:visible !important;}body.el-printing-receipt .el-receipt-printable{position:fixed;inset:0;width:100%;max-width:none;box-shadow:none;border:0;background:#ffffff;}body.el-printing-receipt .el-no-print{display:none !important;}}'
    ].join('');
    document.head.appendChild(st);
  }

  function resolveEl(target) {
    if (!target) return null;
    if (typeof target === 'string') {
      try { return document.querySelector(target); } catch (e) { return null; }
    }
    return (target && target.nodeType === 1) ? target : null;
  }

  function clearEl(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function mkEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  // -------------------------------------------------------------------------
  // 30) window.AppDesignHelper (Hero Waves, Bento Grid, App Shell, Skeletons)
  // -------------------------------------------------------------------------
  (function() {
    if (window.AppDesignHelper) return;
    var THEMES = {
      indigo: { from: '#4f46e5', via: '#6366f1', to: '#0ea5e9', blobA: '#818cf8', blobB: '#38bdf8' },
      ocean: { from: '#0284c7', via: '#0ea5e9', to: '#14b8a6', blobA: '#38bdf8', blobB: '#2dd4bf' },
      emerald: { from: '#059669', via: '#10b981', to: '#06b6d4', blobA: '#34d399', blobB: '#22d3ee' },
      sunset: { from: '#ea580c', via: '#f97316', to: '#ec4899', blobA: '#fb923c', blobB: '#f472b6' },
      midnight: { from: '#0f172a', via: '#1e293b', to: '#312e81', blobA: '#6366f1', blobB: '#0ea5e9' },
      rose: { from: '#e11d48', via: '#f43f5e', to: '#a855f7', blobA: '#fb7185', blobB: '#c084fc' },
      slate: { from: '#334155', via: '#475569', to: '#0f172a', blobA: '#64748b', blobB: '#94a3b8' }
    };
    var waveSeq = 0;

    function svgEl(tag, attrs) {
      var ns = 'http://www.w3.org/2000/svg';
      var node = typeof document.createElementNS === 'function' ? document.createElementNS(ns, tag) : document.createElement(tag);
      if (attrs && typeof node.setAttribute === 'function') {
        var keys = Object.keys(attrs);
        for (var i = 0; i < keys.length; i++) node.setAttribute(keys[i], String(attrs[keys[i]]));
      }
      return node;
    }

    window.AppDesignHelper = {
      heroWave: function(themeOrOpts, containerOpt) {
        ensureAppEngineStyles();
        var opts = (themeOrOpts && typeof themeOrOpts === 'object') ? themeOrOpts : { theme: themeOrOpts, container: containerOpt };
        var key = String(opts.theme || 'indigo').toLowerCase();
        var pal = THEMES[key] || THEMES.indigo;
        var height = Math.max(80, Math.min(520, Number(opts.height) || 200));
        var uid = 'elw_' + (++waveSeq);

        var wrap = mkEl('div', 'el-hero-wave');
        wrap.setAttribute('aria-hidden', 'true');
        wrap.style.height = height + 'px';
        if (opts.flip) wrap.style.transform = 'scaleY(-1)';

        var svg = svgEl('svg', { viewBox: '0 0 1440 320', preserveAspectRatio: 'none' });
        var defs = svgEl('defs');
        var grad = svgEl('linearGradient', { id: uid + '_g', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
        grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': pal.from, 'stop-opacity': '0.92' }));
        grad.appendChild(svgEl('stop', { offset: '55%', 'stop-color': pal.via, 'stop-opacity': '0.78' }));
        grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': pal.to, 'stop-opacity': '0.88' }));
        defs.appendChild(grad);

        var blur = svgEl('filter', { id: uid + '_b', x: '-30%', y: '-30%', width: '160%', height: '160%' });
        blur.appendChild(svgEl('feGaussianBlur', { stdDeviation: '48' }));
        defs.appendChild(blur);
        svg.appendChild(defs);

        // Glowing geometric blobs
        svg.appendChild(svgEl('circle', { cx: '260', cy: '110', r: '150', fill: pal.blobA, opacity: '0.28', filter: 'url(#' + uid + '_b)' }));
        svg.appendChild(svgEl('ellipse', { cx: '1160', cy: '130', rx: '200', ry: '130', fill: pal.blobB, opacity: '0.26', filter: 'url(#' + uid + '_b)' }));

        // Three layered smooth waves
        svg.appendChild(svgEl('path', {
          d: 'M0,192L80,176C160,160,320,128,480,144C640,160,800,224,960,229.3C1120,235,1280,181,1360,154.7L1440,128L1440,320L0,320Z',
          fill: pal.blobA,
          opacity: '0.24'
        }));
        svg.appendChild(svgEl('path', {
          d: 'M0,224L96,213.3C192,203,384,181,576,192C768,203,960,245,1152,240C1344,235,1440,181,1440,181L1440,320L0,320Z',
          fill: pal.blobB,
          opacity: '0.32'
        }));
        svg.appendChild(svgEl('path', {
          d: 'M0,256L120,245.3C240,235,480,213,720,224C960,235,1200,277,1320,288L1440,298.7L1440,320L0,320Z',
          fill: 'url(#' + uid + '_g)'
        }));
        wrap.appendChild(svg);

        var target = resolveEl(opts.container || containerOpt);
        if (target) target.appendChild(wrap);
        wrap.toString = function() { return wrap.outerHTML || ''; };
        return wrap;
      },
      bentoGrid: function(cardsOrOpts, containerOpt) {
        ensureAppEngineStyles();
        var isArr = Array.isArray(cardsOrOpts);
        var opts = isArr ? { cards: cardsOrOpts, container: containerOpt } : (cardsOrOpts || {});
        var cards = Array.isArray(opts.cards) ? opts.cards : [];
        var cols = Math.max(1, Math.min(4, Number(opts.columns) || 3));

        var grid = mkEl('div', 'el-app-surface el-bento-grid' + (opts.dark ? ' el-dark' : ''));
        grid.style.setProperty('--el-bento-cols', String(cols));

        for (var i = 0; i < cards.length; i++) {
          (function(c) {
            if (!c || typeof c !== 'object') return;
            var spanCls = c.span === 3 ? ' el-bento-span-3' : (c.span === 2 ? ' el-bento-span-2' : '');
            var rowCls = c.rowSpan === 2 ? ' el-bento-row-2' : '';
            var clickCls = typeof c.onClick === 'function' ? ' is-clickable' : '';
            var card = mkEl('div', 'el-bento-card' + spanCls + rowCls + clickCls + (opts.dark ? ' el-dark' : ''));

            if (c.icon || c.eyebrow || c.badge) {
              var top = mkEl('div');
              top.style.display = 'flex';
              top.style.alignItems = 'center';
              top.style.justifyContent = 'space-between';
              top.style.gap = '8px';
              var left = mkEl('div');
              left.style.display = 'flex';
              left.style.alignItems = 'center';
              left.style.gap = '8px';
              if (c.icon) {
                var ic = mkEl('span', '', c.icon);
                ic.style.fontSize = '18px';
                left.appendChild(ic);
              }
              if (c.eyebrow) {
                var eb = mkEl('span', '', c.eyebrow);
                eb.style.fontSize = '11px';
                eb.style.fontWeight = '600';
                eb.style.textTransform = 'uppercase';
                eb.style.letterSpacing = '0.08em';
                eb.style.opacity = '0.62';
                left.appendChild(eb);
              }
              top.appendChild(left);
              if (c.badge) {
                var bg = mkEl('span', 'el-badge el-badge-refunded', c.badge);
                if (opts.dark) { bg.style.background = 'rgba(255,255,255,0.1)'; bg.style.color = '#e2e8f0'; }
                top.appendChild(bg);
              }
              card.appendChild(top);
            }

            if (c.title) {
              var h = mkEl('h3', 'el-heading', c.title);
              h.style.margin = '0';
              h.style.fontSize = '16px';
              h.style.fontWeight = '700';
              card.appendChild(h);
            }
            if (c.value !== undefined && c.value !== null) {
              var val = mkEl('div', 'el-heading el-num', c.value);
              val.style.fontSize = '28px';
              val.style.fontWeight = '800';
              val.style.lineHeight = '1.15';
              card.appendChild(val);
            }
            if (c.subtitle || c.description) {
              var p = mkEl('p', '', c.description || c.subtitle);
              p.style.margin = '0';
              p.style.fontSize = '13px';
              p.style.lineHeight = '1.5';
              p.style.opacity = '0.72';
              card.appendChild(p);
            }
            if (c.content && c.content.nodeType === 1) {
              card.appendChild(c.content);
            }
            if (c.footer) {
              var ft = mkEl('div', '', c.footer);
              ft.style.marginTop = 'auto';
              ft.style.paddingTop = '8px';
              ft.style.fontSize = '12px';
              ft.style.fontWeight = '500';
              ft.style.opacity = '0.68';
              card.appendChild(ft);
            }
            if (typeof c.onClick === 'function') {
              card.setAttribute('role', 'button');
              card.setAttribute('tabindex', '0');
              card.addEventListener('click', function() { c.onClick(c); });
              card.addEventListener('keydown', function(ev) {
                if (ev && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); c.onClick(c); }
              });
            }
            grid.appendChild(card);
          })(cards[i]);
        }

        var target = resolveEl(opts.container || containerOpt);
        if (target) {
          clearEl(target);
          target.appendChild(grid);
        }
        return grid;
      },
      createAppShell: function(opts) {
        ensureAppEngineStyles();
        opts = opts || {};
        var savedTheme = '';
        try { savedTheme = window.localStorage ? (window.localStorage.getItem('endlock_shell_theme') || '') : ''; } catch (e) {}
        var currentTheme = (opts.theme === 'dark' || opts.theme === 'light') ? opts.theme : (savedTheme === 'dark' ? 'dark' : 'light');
        var navItems = Array.isArray(opts.navItems) ? opts.navItems : [];
        var activeId = opts.activeId || (navItems[0] && (navItems[0].id || navItems[0].label)) || '';

        var root = mkEl('div', 'el-app-root el-shell' + (currentTheme === 'dark' ? ' el-dark' : ''));
        root.setAttribute('data-el-theme', currentTheme);

        var backdrop = mkEl('div', 'el-shell-backdrop');
        var sidebar = mkEl('aside', 'el-shell-sidebar');
        sidebar.setAttribute('aria-label', 'Sidebar');

        var brand = mkEl('div');
        brand.style.display = 'flex';
        brand.style.alignItems = 'center';
        brand.style.gap = '10px';
        brand.style.padding = '4px 6px 10px';
        if (opts.logo && opts.logo.nodeType === 1) {
          opts.logo.style.width = '30px';
          opts.logo.style.height = '30px';
          opts.logo.style.borderRadius = '8px';
          opts.logo.style.objectFit = 'cover';
          brand.appendChild(opts.logo);
        } else if (opts.logo) {
          var logoBox = mkEl('span', '', opts.logo);
          logoBox.style.fontSize = '20px';
          brand.appendChild(logoBox);
        }
        var brandText = mkEl('div');
        var titleEl = mkEl('div', 'el-heading', opts.title || 'Workspace');
        titleEl.style.fontSize = '15px';
        titleEl.style.fontWeight = '700';
        brandText.appendChild(titleEl);
        if (opts.subtitle) {
          var subEl = mkEl('div', '', opts.subtitle);
          subEl.style.fontSize = '11px';
          subEl.style.opacity = '0.62';
          brandText.appendChild(subEl);
        }
        brand.appendChild(brandText);
        sidebar.appendChild(brand);

        var nav = mkEl('nav', 'el-shell-nav');
        nav.setAttribute('aria-label', 'Main navigation');
        var navButtons = Object.create(null);

        function closeDrawer() {
          root.classList.remove('is-drawer-open');
          menuBtn.setAttribute('aria-expanded', 'false');
        }
        function toggleDrawer(force) {
          var open = typeof force === 'boolean' ? force : !root.classList.contains('is-drawer-open');
          if (open) root.classList.add('is-drawer-open');
          else root.classList.remove('is-drawer-open');
          menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        }

        function setActive(id) {
          activeId = String(id || '');
          var keys = Object.keys(navButtons);
          for (var k = 0; k < keys.length; k++) {
            var btn = navButtons[keys[k]];
            if (keys[k] === activeId) {
              btn.setAttribute('aria-current', 'page');
              if (btn.dataset && btn.dataset.label) pageTitleEl.textContent = btn.dataset.label;
            } else {
              btn.removeAttribute('aria-current');
            }
          }
        }

        for (var i = 0; i < navItems.length; i++) {
          (function(item) {
            if (!item) return;
            var id = String(item.id || item.label || ('item_' + i));
            var label = String(item.label || item.id || 'Page');
            var btn = mkEl('button', 'el-shell-nav-btn');
            btn.type = 'button';
            if (btn.dataset) btn.dataset.label = label;
            if (item.icon) {
              var ic = mkEl('span', '', item.icon);
              ic.setAttribute('aria-hidden', 'true');
              btn.appendChild(ic);
            }
            var lbl = mkEl('span', '', label);
            lbl.style.flex = '1';
            lbl.style.overflow = 'hidden';
            lbl.style.textOverflow = 'ellipsis';
            btn.appendChild(lbl);
            if (item.badge !== undefined && item.badge !== null) {
              var b = mkEl('span', 'el-num', item.badge);
              b.style.fontSize = '11px';
              b.style.opacity = '0.72';
              btn.appendChild(b);
            }
            btn.addEventListener('click', function() {
              setActive(id);
              closeDrawer();
              if (typeof item.onClick === 'function') item.onClick(item);
              if (typeof opts.onNavigate === 'function') opts.onNavigate(id, item);
            });
            navButtons[id] = btn;
            nav.appendChild(btn);
          })(navItems[i]);
        }
        sidebar.appendChild(nav);

        // Dark / light theme toggle in sidebar footer
        var sideFoot = mkEl('div');
        sideFoot.style.paddingTop = '10px';
        sideFoot.style.borderTop = '1px solid rgba(148,163,184,0.22)';
        var themeBtn = mkEl('button', 'el-shell-nav-btn');
        themeBtn.type = 'button';
        function syncThemeBtn() {
          clearEl(themeBtn);
          themeBtn.appendChild(mkEl('span', '', currentTheme === 'dark' ? '☀️' : '🌙'));
          themeBtn.appendChild(mkEl('span', '', currentTheme === 'dark' ? 'Light mode' : 'Dark mode'));
          themeBtn.setAttribute('aria-pressed', currentTheme === 'dark' ? 'true' : 'false');
        }
        function setTheme(mode) {
          currentTheme = mode === 'dark' ? 'dark' : 'light';
          root.setAttribute('data-el-theme', currentTheme);
          if (currentTheme === 'dark') root.classList.add('el-dark');
          else root.classList.remove('el-dark');
          try { if (window.localStorage) window.localStorage.setItem('endlock_shell_theme', currentTheme); } catch (e) {}
          syncThemeBtn();
          if (typeof opts.onThemeChange === 'function') opts.onThemeChange(currentTheme);
        }
        themeBtn.addEventListener('click', function() { setTheme(currentTheme === 'dark' ? 'light' : 'dark'); });
        syncThemeBtn();
        sideFoot.appendChild(themeBtn);
        sidebar.appendChild(sideFoot);

        var bodyWrap = mkEl('div', 'el-shell-body');
        var header = mkEl('header', 'el-shell-header');
        var headerLeft = mkEl('div');
        headerLeft.style.display = 'flex';
        headerLeft.style.alignItems = 'center';
        headerLeft.style.gap = '10px';
        var menuBtn = mkEl('button', 'el-shell-menu-btn', '☰');
        menuBtn.type = 'button';
        menuBtn.setAttribute('aria-label', 'Toggle navigation menu');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.addEventListener('click', function() { toggleDrawer(); });
        var initialItem = navItems.find ? navItems.find(function(x) { return x && String(x.id || x.label) === String(activeId); }) : navItems[0];
        var pageTitleEl = mkEl('h1', 'el-heading', (initialItem && initialItem.label) || opts.title || 'Overview');
        pageTitleEl.style.margin = '0';
        pageTitleEl.style.fontSize = '16px';
        pageTitleEl.style.fontWeight = '700';
        headerLeft.appendChild(menuBtn);
        headerLeft.appendChild(pageTitleEl);
        header.appendChild(headerLeft);

        var headerActions = mkEl('div');
        headerActions.style.display = 'flex';
        headerActions.style.alignItems = 'center';
        headerActions.style.gap = '8px';
        if (opts.headerActions && opts.headerActions.nodeType === 1) headerActions.appendChild(opts.headerActions);
        header.appendChild(headerActions);

        var main = mkEl('main', 'el-shell-main');
        bodyWrap.appendChild(header);
        bodyWrap.appendChild(main);

        backdrop.addEventListener('click', closeDrawer);
        var onKey = function(ev) { if (ev && ev.key === 'Escape') closeDrawer(); };
        window.addEventListener('keydown', onKey);

        root.appendChild(backdrop);
        root.appendChild(sidebar);
        root.appendChild(bodyWrap);

        if (activeId) setActive(activeId);

        var target = resolveEl(opts.container);
        if (target) {
          clearEl(target);
          target.appendChild(root);
        } else if (opts.mount !== false && document.body) {
          clearEl(document.body);
          document.body.style.margin = '0';
          document.body.appendChild(root);
        }

        return {
          root: root,
          sidebar: sidebar,
          header: header,
          headerActions: headerActions,
          main: main,
          setActive: setActive,
          setTitle: function(t) { pageTitleEl.textContent = String(t || ''); },
          setTheme: setTheme,
          getTheme: function() { return currentTheme; },
          toggleDrawer: toggleDrawer,
          closeDrawer: closeDrawer,
          setContent: function(nodeOrText) {
            clearEl(main);
            if (nodeOrText && nodeOrText.nodeType === 1) main.appendChild(nodeOrText);
            else if (nodeOrText !== undefined && nodeOrText !== null) main.appendChild(mkEl('p', '', nodeOrText));
          },
          destroy: function() {
            window.removeEventListener('keydown', onKey);
            if (root.parentNode) root.parentNode.removeChild(root);
          }
        };
      },
      skeleton: function(rowsOrOpts, containerOpt) {
        ensureAppEngineStyles();
        var opts = (rowsOrOpts && typeof rowsOrOpts === 'object') ? rowsOrOpts : { rows: rowsOrOpts, container: containerOpt };
        var count = Math.max(1, Math.min(12, Number(opts.rows) || 3));
        var wrap = mkEl('div', 'el-app-surface' + (opts.dark ? ' el-dark' : ''));
        wrap.setAttribute('aria-busy', 'true');
        wrap.setAttribute('aria-label', 'Loading');
        wrap.style.display = 'flex';
        wrap.style.flexDirection = 'column';
        wrap.style.gap = '12px';
        wrap.style.width = '100%';
        var widths = ['92%', '74%', '86%', '62%', '96%', '70%'];
        for (var i = 0; i < count; i++) {
          var line = mkEl('div', 'el-skeleton-line');
          line.style.width = widths[i % widths.length];
          line.style.height = opts.variant === 'card' ? '72px' : '14px';
          if (opts.variant === 'card') line.style.borderRadius = '14px';
          wrap.appendChild(line);
        }
        var target = resolveEl(opts.container || containerOpt);
        if (target) {
          clearEl(target);
          target.appendChild(wrap);
        }
        return wrap;
      }
    };
  })();

  // -------------------------------------------------------------------------
  // 31) window.SafePaymentHelper (PCI-Safe Checkout, Subscriptions & Ledger)
  // -------------------------------------------------------------------------
  (function() {
    if (window.SafePaymentHelper) return;
    var LEDGER_KEY = 'endlock_safe_ledger_v1';
    var ALLOWED_HOSTS = ['stripe.com', 'lemonsqueezy.com', 'paddle.com', 'paypal.com'];
    var SYMBOL_TO_CODE = { '$': 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY' };

    function isSafeCheckoutUrl(raw) {
      if (!raw || typeof raw !== 'string') return false;
      var trimmed = raw.trim();
      if (!trimmed) return false;
      try {
        var u = new URL(trimmed);
        if (u.protocol !== 'https:') return false;
        var host = u.hostname.toLowerCase();
        for (var i = 0; i < ALLOWED_HOSTS.length; i++) {
          var h = ALLOWED_HOSTS[i];
          if (host === h || host.slice(-(h.length + 1)) === '.' + h) return true;
        }
        return false;
      } catch (e) {
        return false;
      }
    }

    function roundCents(n) {
      return Math.round((Number(n) || 0) * 100) / 100;
    }

    function formatMoney(amount, currency) {
      var val = roundCents(amount);
      var rawCur = String(currency || 'USD').trim();
      var code = SYMBOL_TO_CODE[rawCur] || rawCur.toUpperCase();
      try {
        return new Intl.NumberFormat(undefined, { style: 'currency', currency: code }).format(val);
      } catch (e) {
        return (rawCur.length <= 2 ? rawCur : '$') + val.toFixed(2);
      }
    }

    function readLedger() {
      try {
        var raw = window.localStorage && window.localStorage.getItem(LEDGER_KEY);
        if (!raw) return [];
        var parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    }

    function writeLedger(orders) {
      try {
        if (window.localStorage) {
          window.localStorage.setItem(LEDGER_KEY, JSON.stringify(orders.slice(0, 200)));
        }
      } catch (e) {}
    }

    function computeTotals(items, promoCodes, activeCode, taxRate) {
      var list = Array.isArray(items) ? items : [];
      var subtotal = 0;
      for (var i = 0; i < list.length; i++) {
        var it = list[i] || {};
        var qty = Math.max(0, Number(it.qty !== undefined ? it.qty : (it.quantity !== undefined ? it.quantity : 1)) || 0);
        var price = Math.max(0, Number(it.price) || 0);
        subtotal += qty * price;
      }
      subtotal = roundCents(subtotal);
      var discount = 0;
      var codeKey = String(activeCode || '').trim().toUpperCase();
      if (codeKey && promoCodes && typeof promoCodes === 'object') {
        var rule = promoCodes[codeKey];
        if (rule === undefined) {
          var pKeys = Object.keys(promoCodes);
          for (var k = 0; k < pKeys.length; k++) {
            if (pKeys[k].toUpperCase() === codeKey) { rule = promoCodes[pKeys[k]]; break; }
          }
        }
        if (typeof rule === 'number' && isFinite(rule) && rule > 0) {
          discount = rule <= 1 ? subtotal * rule : rule;
        } else if (rule && typeof rule === 'object') {
          var rv = Number(rule.value) || 0;
          if (rv > 0) discount = rule.type === 'percent' ? subtotal * (rv > 1 ? rv / 100 : rv) : rv;
        }
      }
      discount = roundCents(Math.min(subtotal, Math.max(0, discount)));
      var rate = Math.max(0, Math.min(0.5, Number(taxRate) || 0));
      var taxable = Math.max(0, subtotal - discount);
      var tax = roundCents(taxable * rate);
      var total = roundCents(taxable + tax);
      return { subtotal: subtotal, discount: discount, tax: tax, total: total, promoCode: discount > 0 ? codeKey : '' };
    }

    function statusBadge(status) {
      var s = String(status || 'Paid').trim();
      var low = s.toLowerCase();
      var cls = low === 'pending' ? 'el-badge-pending' : (low === 'refunded' ? 'el-badge-refunded' : 'el-badge-paid');
      var label = low === 'pending' ? 'Pending' : (low === 'refunded' ? 'Refunded' : 'Paid');
      return mkEl('span', 'el-badge ' + cls, label);
    }

    function showReceipt(order) {
      ensureAppEngineStyles();
      if (!order) return null;
      var backdrop = mkEl('div', 'el-modal-backdrop');
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      var card = mkEl('div', 'el-app-surface el-modal-card el-receipt-printable');

      var top = mkEl('div');
      top.style.display = 'flex';
      top.style.justifyContent = 'space-between';
      top.style.alignItems = 'center';
      top.style.marginBottom = '12px';
      var title = mkEl('h3', 'el-heading', 'Payment Receipt');
      title.style.margin = '0';
      title.style.fontSize = '18px';
      top.appendChild(title);
      top.appendChild(statusBadge(order.status));
      card.appendChild(top);

      var meta = mkEl('div', '', 'Order ' + order.id + ' · ' + new Date(order.date || Date.now()).toLocaleString());
      meta.style.fontSize = '12px';
      meta.style.color = '#64748b';
      meta.style.marginBottom = '14px';
      card.appendChild(meta);

      var cur = order.currency || 'USD';
      var list = Array.isArray(order.items) ? order.items : [];
      var listBox = mkEl('div');
      listBox.style.borderTop = '1px solid #e2e8f0';
      listBox.style.borderBottom = '1px solid #e2e8f0';
      listBox.style.padding = '10px 0';
      listBox.style.marginBottom = '12px';
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        var qty = Number(it.qty !== undefined ? it.qty : 1) || 1;
        var row = mkEl('div');
        row.style.display = 'flex';
        row.style.justifyContent = 'space-between';
        row.style.fontSize = '13px';
        row.style.padding = '4px 0';
        row.appendChild(mkEl('span', '', (it.name || 'Item') + (qty > 1 ? ' × ' + qty : '')));
        row.appendChild(mkEl('span', 'el-num', formatMoney((Number(it.price) || 0) * qty, cur)));
        listBox.appendChild(row);
      }
      card.appendChild(listBox);

      function summaryRow(lbl, val, bold) {
        var r = mkEl('div');
        r.style.display = 'flex';
        r.style.justifyContent = 'space-between';
        r.style.fontSize = bold ? '15px' : '13px';
        r.style.fontWeight = bold ? '700' : '400';
        r.style.padding = '3px 0';
        r.appendChild(mkEl('span', '', lbl));
        r.appendChild(mkEl('span', 'el-num', val));
        card.appendChild(r);
      }
      summaryRow('Subtotal', formatMoney(order.subtotal, cur), false);
      if (order.discount > 0) summaryRow('Discount' + (order.promoCode ? ' (' + order.promoCode + ')' : ''), '-' + formatMoney(order.discount, cur), false);
      if (order.tax > 0) summaryRow('Tax', formatMoney(order.tax, cur), false);
      summaryRow('Total', formatMoney(order.total, cur), true);

      if (order.mode === 'demo') {
        var note = mkEl('p', '', 'Preview receipt — no real payment card was charged.');
        note.style.fontSize = '11px';
        note.style.color = '#64748b';
        note.style.margin = '12px 0 0';
        card.appendChild(note);
      }

      var actions = mkEl('div', 'el-no-print');
      actions.style.display = 'flex';
      actions.style.justifyContent = 'flex-end';
      actions.style.gap = '8px';
      actions.style.marginTop = '18px';
      var printBtn = mkEl('button', 'el-btn el-btn-ghost', 'Print Receipt');
      printBtn.type = 'button';
      printBtn.addEventListener('click', function() {
        if (document.body) document.body.classList.add('el-printing-receipt');
        var cleanup = function() { if (document.body) document.body.classList.remove('el-printing-receipt'); };
        window.addEventListener('afterprint', cleanup, { once: true });
        try { if (typeof window.print === 'function') window.print(); } catch (e) {}
        setTimeout(cleanup, 1200);
      });
      var closeBtn = mkEl('button', 'el-btn el-btn-primary', 'Done');
      closeBtn.type = 'button';
      function close() { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); }
      closeBtn.addEventListener('click', close);
      backdrop.addEventListener('click', function(ev) { if (ev.target === backdrop) close(); });
      actions.appendChild(printBtn);
      actions.appendChild(closeBtn);
      card.appendChild(actions);

      backdrop.appendChild(card);
      if (document.body) document.body.appendChild(backdrop);
      return { el: backdrop, close: close };
    }

    function addOrder(order) {
      var list = readLedger();
      list.unshift(order);
      writeLedger(list);
      return order;
    }

    window.SafePaymentHelper = {
      isSafeCheckoutUrl: isSafeCheckoutUrl,
      formatMoney: formatMoney,
      calculateTotals: computeTotals,
      getOrders: readLedger,
      addOrder: addOrder,
      showReceipt: showReceipt,
      updateOrderStatus: function(id, status) {
        var list = readLedger();
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].id === id) { list[i].status = status; break; }
        }
        writeLedger(list);
        return list;
      },
      createCheckout: function(opts) {
        ensureAppEngineStyles();
        opts = opts || {};
        var items = Array.isArray(opts.items) ? opts.items.slice() : [];
        var currency = opts.currency || 'USD';
        var promoCodes = opts.promoCodes || {};
        var taxRate = Number(opts.taxRate) || 0;
        var rawUrl = opts.checkoutUrl || (window.APP_SECRETS && window.APP_SECRETS.STRIPE_PAYMENT_LINK) || '';
        var hasValidUrl = isSafeCheckoutUrl(rawUrl);
        var activePromo = '';

        var card = mkEl('div', 'el-app-surface el-card');
        card.style.maxWidth = '460px';
        card.style.width = '100%';

        var head = mkEl('div');
        head.style.display = 'flex';
        head.style.justifyContent = 'space-between';
        head.style.alignItems = 'center';
        head.style.gap = '10px';
        head.style.marginBottom = '16px';
        var h = mkEl('h3', 'el-heading', opts.title || 'Order Summary');
        h.style.margin = '0';
        h.style.fontSize = '18px';
        head.appendChild(h);
        head.appendChild(mkEl('span', 'el-badge el-badge-paid', '🔒 PCI-Safe'));
        card.appendChild(head);

        var itemsBox = mkEl('div');
        itemsBox.style.display = 'flex';
        itemsBox.style.flexDirection = 'column';
        itemsBox.style.gap = '10px';
        itemsBox.style.paddingBottom = '14px';
        itemsBox.style.borderBottom = '1px solid #e2e8f0';
        card.appendChild(itemsBox);

        var promoRow = mkEl('div');
        promoRow.style.display = 'flex';
        promoRow.style.gap = '8px';
        promoRow.style.marginTop = '14px';
        var promoInput = mkEl('input', 'el-input');
        promoInput.type = 'text';
        promoInput.placeholder = 'Promo code';
        promoInput.setAttribute('aria-label', 'Promo code');
        var promoBtn = mkEl('button', 'el-btn el-btn-ghost', 'Apply');
        promoBtn.type = 'button';
        promoRow.appendChild(promoInput);
        promoRow.appendChild(promoBtn);
        card.appendChild(promoRow);

        var promoMsg = mkEl('div');
        promoMsg.style.fontSize = '12px';
        promoMsg.style.marginTop = '6px';
        promoMsg.style.minHeight = '16px';
        card.appendChild(promoMsg);

        var totalsBox = mkEl('div');
        totalsBox.style.marginTop = '10px';
        totalsBox.style.paddingTop = '12px';
        totalsBox.style.borderTop = '1px solid #e2e8f0';
        totalsBox.style.display = 'flex';
        totalsBox.style.flexDirection = 'column';
        totalsBox.style.gap = '6px';
        card.appendChild(totalsBox);

        function render() {
          clearEl(itemsBox);
          if (items.length === 0) {
            var empty = mkEl('div', '', 'Your order is empty.');
            empty.style.fontSize = '13px';
            empty.style.color = '#64748b';
            itemsBox.appendChild(empty);
          } else {
            for (var i = 0; i < items.length; i++) {
              var it = items[i] || {};
              var qty = Math.max(0, Number(it.qty !== undefined ? it.qty : 1) || 0);
              var price = Math.max(0, Number(it.price) || 0);
              var row = mkEl('div');
              row.style.display = 'flex';
              row.style.justifyContent = 'space-between';
              row.style.alignItems = 'baseline';
              row.style.gap = '12px';
              var left = mkEl('div');
              var nm = mkEl('div', '', (it.name || 'Item') + (it.interval ? ' / ' + it.interval : ''));
              nm.style.fontSize = '14px';
              nm.style.fontWeight = '600';
              left.appendChild(nm);
              if (qty !== 1) {
                var sub = mkEl('div', 'el-num', qty + ' × ' + formatMoney(price, currency));
                sub.style.fontSize = '12px';
                sub.style.color = '#64748b';
                left.appendChild(sub);
              }
              row.appendChild(left);
              row.appendChild(mkEl('span', 'el-num', formatMoney(qty * price, currency)));
              itemsBox.appendChild(row);
            }
          }
          var t = computeTotals(items, promoCodes, activePromo, taxRate);
          clearEl(totalsBox);
          function addRow(label, value, strong) {
            var r = mkEl('div');
            r.style.display = 'flex';
            r.style.justifyContent = 'space-between';
            r.style.fontSize = strong ? '16px' : '13px';
            r.style.fontWeight = strong ? '700' : '500';
            r.style.color = strong ? '#0f172a' : '#475569';
            r.appendChild(mkEl('span', '', label));
            r.appendChild(mkEl('span', 'el-num', value));
            totalsBox.appendChild(r);
          }
          addRow('Subtotal', formatMoney(t.subtotal, currency), false);
          if (t.discount > 0) addRow('Discount (' + t.promoCode + ')', '-' + formatMoney(t.discount, currency), false);
          if (taxRate > 0) addRow('Tax (' + Math.round(taxRate * 1000) / 10 + '%)', formatMoney(t.tax, currency), false);
          addRow('Total', formatMoney(t.total, currency), true);
        }

        function applyPromo(code) {
          var clean = String(code || '').trim().toUpperCase();
          if (!clean) { activePromo = ''; promoMsg.textContent = ''; render(); return false; }
          var test = computeTotals(items, promoCodes, clean, taxRate);
          if (test.discount > 0) {
            activePromo = clean;
            promoMsg.style.color = '#059669';
            promoMsg.textContent = 'Applied ' + clean + ' (-' + formatMoney(test.discount, currency) + ')';
            render();
            if (typeof opts.onPromoApply === 'function') opts.onPromoApply(clean, test.discount);
            return true;
          }
          promoMsg.style.color = '#dc2626';
          promoMsg.textContent = 'Promo code not recognized.';
          return false;
        }

        promoBtn.addEventListener('click', function() { applyPromo(promoInput.value); });

        function completeOrder(status) {
          var t = computeTotals(items, promoCodes, activePromo, taxRate);
          var order = {
            id: 'ORD-' + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(10 + Math.random() * 89),
            date: new Date().toISOString(),
            items: items.map(function(x) { return { name: String((x && x.name) || 'Item'), qty: Number((x && x.qty !== undefined) ? x.qty : 1) || 1, price: Number((x && x.price) || 0) || 0 }; }),
            subtotal: t.subtotal,
            discount: t.discount,
            tax: t.tax,
            total: t.total,
            currency: currency,
            promoCode: t.promoCode,
            customerEmail: String(opts.customerEmail || ''),
            status: status || (hasValidUrl ? 'Pending' : 'Paid'),
            mode: hasValidUrl ? 'hosted' : 'demo'
          };
          addOrder(order);
          showReceipt(order);
          if (window.AppProHelper && typeof window.AppProHelper.toast === 'function') {
            window.AppProHelper.toast('Order ' + order.id + ' recorded', 'success');
          }
          if (typeof opts.onSuccess === 'function') {
            try { opts.onSuccess(order); } catch (e) {}
          }
          return order;
        }

        var actions = mkEl('div');
        actions.style.display = 'flex';
        actions.style.flexDirection = 'column';
        actions.style.gap = '8px';
        actions.style.marginTop = '16px';

        if (hasValidUrl) {
          var link = mkEl('a', 'el-btn el-btn-primary', 'Continue to Secure Checkout →');
          link.href = rawUrl.trim();
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          actions.appendChild(link);
          var recBtn = mkEl('button', 'el-btn el-btn-ghost', 'Save Order & View Receipt');
          recBtn.type = 'button';
          recBtn.addEventListener('click', function() { completeOrder('Pending'); });
          actions.appendChild(recBtn);
        } else {
          var demoBtn = mkEl('button', 'el-btn el-btn-primary', 'Complete Preview Order & Receipt');
          demoBtn.type = 'button';
          demoBtn.addEventListener('click', function() { completeOrder('Paid'); });
          actions.appendChild(demoBtn);
          var info = mkEl('div', '', rawUrl ? 'Only verified HTTPS Stripe, LemonSqueezy, Paddle, or PayPal checkout links are allowed.' : 'No raw card fields here. Add a Stripe or LemonSqueezy checkoutUrl for live hosted billing.');
          info.style.fontSize = '11px';
          info.style.color = '#64748b';
          info.style.textAlign = 'center';
          actions.appendChild(info);
        }
        card.appendChild(actions);

        render();
        var target = resolveEl(opts.container);
        if (target) {
          clearEl(target);
          target.appendChild(card);
        }

        return {
          el: card,
          getTotals: function() { return computeTotals(items, promoCodes, activePromo, taxRate); },
          applyPromo: applyPromo,
          completeOrder: completeOrder,
          showReceipt: showReceipt,
          updateItems: function(next) { items = Array.isArray(next) ? next.slice() : []; render(); }
        };
      },
      ledger: function(optsOrContainer) {
        ensureAppEngineStyles();
        var isOpts = optsOrContainer && typeof optsOrContainer === 'object' && !optsOrContainer.nodeType;
        var opts = isOpts ? optsOrContainer : { container: optsOrContainer };
        var card = mkEl('div', 'el-app-surface el-card');
        card.style.width = '100%';

        var h = mkEl('h3', 'el-heading', opts.title || 'Transaction Ledger');
        h.style.margin = '0 0 14px';
        h.style.fontSize = '17px';
        card.appendChild(h);

        var body = mkEl('div');
        card.appendChild(body);

        function render(overrideOrders) {
          clearEl(body);
          var rows = Array.isArray(overrideOrders) ? overrideOrders : (Array.isArray(opts.orders) ? opts.orders : readLedger());
          if (!rows.length) {
            if (window.AppProHelper && typeof window.AppProHelper.emptyState === 'function') {
              body.appendChild(window.AppProHelper.emptyState({ icon: '🧾', title: opts.emptyText || 'No transactions yet', description: 'Completed orders and subscription receipts will appear here.' }));
            } else {
              body.appendChild(mkEl('p', '', opts.emptyText || 'No transactions yet.'));
            }
            return;
          }
          var wrap = mkEl('div', 'el-table-wrap');
          var table = mkEl('table', 'el-table');
          var thead = mkEl('thead');
          var hr = mkEl('tr');
          var cols = ['Order', 'Date', 'Items', 'Total', 'Status', ''];
          for (var c = 0; c < cols.length; c++) hr.appendChild(mkEl('th', '', cols[c]));
          thead.appendChild(hr);
          table.appendChild(thead);

          var tbody = mkEl('tbody');
          for (var i = 0; i < rows.length; i++) {
            (function(ord) {
              var tr = mkEl('tr');
              tr.appendChild(mkEl('td', 'el-num', ord.id || ('ORD-' + (i + 1))));
              tr.appendChild(mkEl('td', 'el-num', ord.date ? new Date(ord.date).toLocaleDateString() : '—'));
              var count = Array.isArray(ord.items) ? ord.items.length : 1;
              var summary = Array.isArray(ord.items) && ord.items[0] ? (ord.items[0].name + (count > 1 ? ' +' + (count - 1) : '')) : (ord.plan || 'Order');
              tr.appendChild(mkEl('td', '', summary));
              tr.appendChild(mkEl('td', 'el-num', formatMoney(ord.total, ord.currency || opts.currency || 'USD')));
              var stCell = mkEl('td');
              stCell.appendChild(statusBadge(ord.status));
              tr.appendChild(stCell);
              var actCell = mkEl('td');
              var viewBtn = mkEl('button', 'el-btn el-btn-ghost', 'Receipt');
              viewBtn.type = 'button';
              viewBtn.style.padding = '5px 10px';
              viewBtn.style.fontSize = '12px';
              viewBtn.addEventListener('click', function() {
                showReceipt(ord);
                if (typeof opts.onSelect === 'function') opts.onSelect(ord);
              });
              actCell.appendChild(viewBtn);
              tr.appendChild(actCell);
              tbody.appendChild(tr);
            })(rows[i]);
          }
          table.appendChild(tbody);
          wrap.appendChild(table);
          body.appendChild(wrap);
        }

        render();
        var target = resolveEl(opts.container);
        if (target) {
          clearEl(target);
          target.appendChild(card);
        }
        return { el: card, refresh: render, getOrders: readLedger, addOrder: addOrder };
      }
    };
  })();

  // -------------------------------------------------------------------------
  // 32) window.AppSafetyHelper (XSS Sanitizer, Rate Limit, Audit & Footer)
  // -------------------------------------------------------------------------
  (function() {
    if (window.AppSafetyHelper) return;
    var rateBuckets = Object.create(null);
    var rateKeys = [];
    var MAX_RATE_KEYS = 500;

    function sanitize(str) {
      if (str === null || str === undefined) return '';
      var out = String(str).replace(/\\u0000/g, '');
      var prev = '';
      var guard = 0;
      while (out !== prev && guard < 10) {
        prev = out;
        guard++;
        // Strip dangerous paired tag blocks (script, style, iframe, object, svg)
        out = out.replace(/<\\s*(script|style|iframe|object|embed|applet|form|base|meta|link|svg)\\b[^>]*>[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>/gi, '');
        out = out.replace(/<\\s*\\/?\\s*(script|style|iframe|object|embed|applet|base|meta|link|svg)\\b[^>]*>/gi, '');
        // Strip inline event handlers (onerror=, onclick=, onload=, etc.)
        out = out.replace(/\\bon[a-z]+\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)/gi, '');
        // Strip dangerous URI schemes
        out = out.replace(/(?:j\\s*a\\s*v\\s*a\\s*s\\s*c\\s*r\\s*i\\s*p\\s*t|v\\s*b\\s*s\\s*c\\s*r\\s*i\\s*p\\s*t)\\s*:/gi, '');
        out = out.replace(/data\\s*:\\s*text\\s*\\/\\s*html/gi, '');
        // Strip remaining HTML tags
        out = out.replace(/<\\/?[a-z][^>]*>/gi, '');
      }
      // Escape any stray angle brackets so no partial tag can ever execute
      return out.replace(/</g, '&lt;').replace(/>/g, '&gt;').trim();
    }

    function escapeHtml(str) {
      return String(str === null || str === undefined ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function safeUrl(raw) {
      if (!raw || typeof raw !== 'string') return '#';
      var t = raw.trim();
      if (!t) return '#';
      if (t.charAt(0) === '/' && t.charAt(1) !== '/') return t;
      if (t.charAt(0) === '#') return t;
      try {
        var u = new URL(t);
        if (u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:') return u.href;
      } catch (e) {}
      return '#';
    }

    function getBucket(key) {
      var k = String(key || 'default').slice(0, 120);
      if (!rateBuckets[k]) {
        if (rateKeys.length >= MAX_RATE_KEYS) {
          var oldest = rateKeys.shift();
          if (oldest) delete rateBuckets[oldest];
        }
        rateBuckets[k] = [];
        rateKeys.push(k);
      }
      return { key: k, list: rateBuckets[k] };
    }

    function rateLimit(actionKey, maxPerMin) {
      var limit = Math.max(1, Math.min(1000, Number(maxPerMin) || 20));
      var now = Date.now();
      var cutoff = now - 60000;
      var b = getBucket(actionKey);
      var fresh = [];
      for (var i = 0; i < b.list.length; i++) {
        if (b.list[i] > cutoff) fresh.push(b.list[i]);
      }
      rateBuckets[b.key] = fresh;
      if (fresh.length >= limit) return false;
      fresh.push(now);
      return true;
    }

    function audit(code, opts) {
      ensureAppEngineStyles();
      opts = opts || {};
      var source = typeof code === 'string' ? code : '';
      if (!source && typeof document !== 'undefined') {
        try {
          var scripts = document.scripts || [];
          for (var i = 0; i < scripts.length; i++) {
            var sc = scripts[i];
            if (!sc || sc.src) continue;
            var txt = sc.textContent || '';
            if (!txt || txt.indexOf('__ENDLOCK_') !== -1 || txt.indexOf('__gameError') !== -1) continue;
            source += '\\n' + txt;
          }
          if (document.body && document.body.innerHTML) {
            source += '\\n' + document.body.innerHTML.slice(0, 120000);
          }
        } catch (e) {}
      }

      var issues = [];
      if (/<input\\b[^>]*(?:card[-_\\s]?number|cc-number|credit[-_\\s]?card|cvv|cvc|card[-_\\s]?expir|routing[-_\\s]?number|autocomplete\\s*=\\s*["']cc-)/i.test(source)) {
        issues.push({ severity: 'block', code: 'PCI_RAW_CARD_FIELD', message: 'Raw credit card or CVV input field detected. Use SafePaymentHelper hosted checkout links instead.' });
      }
      if (/(?:localStorage|sessionStorage)\\.setItem\\s*\\([^)]*['"][^'"]*(?:pass(?:word|wd|code)?|pwd|user_pin|secret)[^'"]*['"]/i.test(source) || /(?:localStorage|sessionStorage)\\s*\\[\\s*['"][^'"]*(?:password|passwd|pwd)['"]\\s*\\]\\s*=/i.test(source)) {
        issues.push({ severity: 'block', code: 'PLAINTEXT_PASSWORD_STORAGE', message: 'Plaintext password saved in browser storage detected.' });
      }
      if (/\\b(?:sk-(?:live|test|proj|or-v1|ant-api03)[a-zA-Z0-9_-]{8,}|sk-[a-zA-Z0-9]{20,}|sk_live_[a-zA-Z0-9]{16,})\\b/.test(source)) {
        issues.push({ severity: 'block', code: 'EXPOSED_SECRET_KEY', message: 'Exposed sk- API secret key detected in client code.' });
      }

      // Inspect and optionally disable live DOM raw card inputs
      if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
        try {
          var inputs = document.querySelectorAll('input');
          var blockedDom = 0;
          for (var j = 0; j < inputs.length; j++) {
            var inp = inputs[j];
            var sig = [inp.name, inp.id, inp.placeholder, inp.getAttribute('autocomplete')].filter(Boolean).join(' ');
            if (/(?:card[-_\\s]?number|cc-number|cc-csc|cc-exp|credit[-_\\s]?card|\\bcvv\\b|\\bcvc\\b)/i.test(sig)) {
              blockedDom++;
              if (opts.blockDom !== false) {
                inp.disabled = true;
                inp.value = '';
                inp.setAttribute('data-el-blocked-pci', '1');
              }
            }
          }
          if (blockedDom > 0 && !issues.some(function(x) { return x.code === 'PCI_RAW_CARD_FIELD'; })) {
            issues.push({ severity: 'block', code: 'PCI_RAW_CARD_FIELD', message: 'Blocked ' + blockedDom + ' raw card input field(s) in the page.' });
          }
        } catch (e) {}
      }

      var passed = issues.length === 0;
      var badge = mkEl('span', 'el-safety-badge' + (passed ? '' : ' is-warn'), passed ? '🛡️ Safety Verified' : ('⚠️ ' + issues.length + ' Safety Issue' + (issues.length === 1 ? '' : 's')));
      var target = resolveEl(opts.container);
      if (target) target.appendChild(badge);
      return { ok: passed, passed: passed, issues: issues, badge: badge, checkedAt: Date.now() };
    }

    function safetyFooter(optsOrContainer) {
      ensureAppEngineStyles();
      var isOpts = optsOrContainer && typeof optsOrContainer === 'object' && !optsOrContainer.nodeType;
      var opts = isOpts ? optsOrContainer : { container: optsOrContainer };
      var footer = mkEl('footer', 'el-app-surface el-safety-footer');
      var left = mkEl('div');
      var appName = opts.appName ? (opts.appName + ' · ') : '';
      left.appendChild(mkEl('div', '', opts.privacyText || (appName + 'Privacy-first: your data stays protected in your browser unless you choose to share it.')));
      var parental = mkEl('div', '', opts.parentalNotice || 'Safety notice: never share passwords, private keys, or payment card numbers. Younger users should browse with a parent or guardian.');
      parental.style.marginTop = '3px';
      parental.style.fontSize = '11px';
      parental.style.opacity = '0.82';
      left.appendChild(parental);
      footer.appendChild(left);

      var right = mkEl('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '10px';
      if (opts.contactEmail && typeof opts.contactEmail === 'string') {
        var mail = mkEl('a', '', opts.contactEmail);
        mail.href = safeUrl('mailto:' + opts.contactEmail.trim());
        mail.style.color = 'inherit';
        mail.style.textDecoration = 'underline';
        right.appendChild(mail);
      }
      if (opts.showVerifiedBadge !== false) {
        right.appendChild(mkEl('span', 'el-safety-badge', '🛡️ Safety Verified'));
      }
      footer.appendChild(right);

      var target = resolveEl(opts.container);
      if (target) target.appendChild(footer);
      return footer;
    }

    window.AppSafetyHelper = {
      sanitize: sanitize,
      escapeHtml: escapeHtml,
      safeUrl: safeUrl,
      rateLimit: rateLimit,
      resetRateLimit: function(actionKey) {
        if (actionKey) delete rateBuckets[String(actionKey).slice(0, 120)];
        else { rateBuckets = Object.create(null); rateKeys = []; }
      },
      audit: audit,
      safetyFooter: safetyFooter
    };
  })();

  // -------------------------------------------------------------------------
  // 33) window.AppProHelper (Toasts, Confirm, Undo/Redo, Export, Empty State)
  // -------------------------------------------------------------------------
  (function() {
    if (window.AppProHelper) return;
    var toastStack = null;

    function getToastStack() {
      if (toastStack && toastStack.parentNode) return toastStack;
      toastStack = document.getElementById('__endlock_toast_stack__');
      if (!toastStack) {
        toastStack = mkEl('div', 'el-app-surface el-toast-stack');
        toastStack.id = '__endlock_toast_stack__';
        toastStack.setAttribute('aria-live', 'polite');
        if (document.body) document.body.appendChild(toastStack);
      }
      return toastStack;
    }

    function csvCell(val) {
      var s = (val === null || val === undefined) ? '' : String(val);
      if (/^[=+\\-@\\t\\r]/.test(s)) s = "'" + s;
      if (/[",\\n\\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
      return s;
    }

    function cloneState(val) {
      try { return JSON.parse(JSON.stringify(val)); } catch (e) { return val; }
    }

    window.AppProHelper = {
      toast: function(msg, type, opts) {
        ensureAppEngineStyles();
        opts = opts || {};
        var kind = String(type || 'info').toLowerCase();
        if (kind !== 'success' && kind !== 'error' && kind !== 'warning') kind = 'info';
        var icons = { success: '✓', error: '✕', warning: '!', info: 'i' };
        var stack = getToastStack();
        while (stack.children && stack.children.length >= 5) {
          stack.removeChild(stack.firstChild);
        }
        var el = mkEl('div', 'el-toast');
        el.setAttribute('data-type', kind);
        el.setAttribute('role', 'status');
        var ic = mkEl('span', '', icons[kind]);
        ic.style.fontWeight = '700';
        el.appendChild(ic);
        var txt = mkEl('span', '', msg || '');
        txt.style.flex = '1';
        el.appendChild(txt);
        var closed = false;
        function close() {
          if (closed) return;
          closed = true;
          if (el.parentNode) el.parentNode.removeChild(el);
        }
        var xBtn = mkEl('button', '', '×');
        xBtn.type = 'button';
        xBtn.setAttribute('aria-label', 'Dismiss notification');
        xBtn.style.background = 'transparent';
        xBtn.style.border = '0';
        xBtn.style.color = '#94a3b8';
        xBtn.style.cursor = 'pointer';
        xBtn.style.fontSize = '16px';
        xBtn.style.lineHeight = '1';
        xBtn.addEventListener('click', close);
        el.appendChild(xBtn);
        stack.appendChild(el);
        var dur = typeof opts.duration === 'number' ? opts.duration : 3200;
        if (dur > 0) setTimeout(close, dur);
        return { el: el, close: close };
      },
      confirm: function(msgOrOpts, onConfirm, opts) {
        ensureAppEngineStyles();
        var cfg = (msgOrOpts && typeof msgOrOpts === 'object')
          ? msgOrOpts
          : Object.assign({ message: msgOrOpts, onConfirm: onConfirm }, opts || {});
        return new Promise(function(resolve) {
          var backdrop = mkEl('div', 'el-modal-backdrop');
          backdrop.setAttribute('role', 'dialog');
          backdrop.setAttribute('aria-modal', 'true');
          var card = mkEl('div', 'el-app-surface el-modal-card');
          var title = mkEl('h3', 'el-heading', cfg.title || 'Please confirm');
          title.style.margin = '0 0 8px';
          title.style.fontSize = '17px';
          card.appendChild(title);
          var p = mkEl('p', '', cfg.message || 'Are you sure you want to continue?');
          p.style.margin = '0 0 18px';
          p.style.fontSize = '14px';
          p.style.color = '#475569';
          p.style.lineHeight = '1.5';
          card.appendChild(p);

          var row = mkEl('div');
          row.style.display = 'flex';
          row.style.justifyContent = 'flex-end';
          row.style.gap = '8px';
          var cancelBtn = mkEl('button', 'el-btn el-btn-ghost', cfg.cancelText || 'Cancel');
          cancelBtn.type = 'button';
          var okBtn = mkEl('button', 'el-btn ' + (cfg.danger ? 'el-btn-danger' : 'el-btn-primary'), cfg.confirmText || 'Confirm');
          okBtn.type = 'button';

          var settled = false;
          function finish(accepted) {
            if (settled) return;
            settled = true;
            window.removeEventListener('keydown', onKey);
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
            if (accepted && typeof cfg.onConfirm === 'function') {
              try { cfg.onConfirm(); } catch (e) {}
            } else if (!accepted && typeof cfg.onCancel === 'function') {
              try { cfg.onCancel(); } catch (e) {}
            }
            resolve(accepted);
          }
          function onKey(ev) { if (ev && ev.key === 'Escape') finish(false); }
          cancelBtn.addEventListener('click', function() { finish(false); });
          okBtn.addEventListener('click', function() { finish(true); });
          backdrop.addEventListener('click', function(ev) { if (ev.target === backdrop) finish(false); });
          window.addEventListener('keydown', onKey);

          row.appendChild(cancelBtn);
          row.appendChild(okBtn);
          card.appendChild(row);
          backdrop.appendChild(card);
          if (document.body) document.body.appendChild(backdrop);
          try { okBtn.focus(); } catch (e) {}
        });
      },
      createHistory: function(initialState, maxSteps) {
        var cap = Math.max(2, Math.min(200, Number(maxSteps) || 50));
        var stack = initialState !== undefined ? [cloneState(initialState)] : [];
        var idx = stack.length - 1;
        var listeners = [];
        function emit() {
          var cur = idx >= 0 ? cloneState(stack[idx]) : undefined;
          for (var i = 0; i < listeners.length; i++) {
            try { listeners[i](cur); } catch (e) {}
          }
        }
        return {
          push: function(state) {
            if (idx < stack.length - 1) stack = stack.slice(0, idx + 1);
            stack.push(cloneState(state));
            if (stack.length > cap) stack.shift();
            idx = stack.length - 1;
            emit();
          },
          undo: function() {
            if (idx <= 0) return idx === 0 ? cloneState(stack[0]) : undefined;
            idx--;
            emit();
            return cloneState(stack[idx]);
          },
          redo: function() {
            if (idx >= stack.length - 1) return idx >= 0 ? cloneState(stack[idx]) : undefined;
            idx++;
            emit();
            return cloneState(stack[idx]);
          },
          canUndo: function() { return idx > 0; },
          canRedo: function() { return idx >= 0 && idx < stack.length - 1; },
          current: function() { return idx >= 0 ? cloneState(stack[idx]) : undefined; },
          size: function() { return stack.length; },
          clear: function() { stack = []; idx = -1; emit(); },
          onChange: function(fn) { if (typeof fn === 'function') listeners.push(fn); }
        };
      },
      exportData: function(filename, rows, format) {
        var rawName = String(filename || 'export').replace(/[^a-zA-Z0-9._-]/g, '_');
        var fmt = String(format || (rawName.toLowerCase().slice(-5) === '.json' ? 'json' : 'csv')).toLowerCase();
        if (fmt !== 'json') fmt = 'csv';
        var finalName = rawName.toLowerCase().slice(-(fmt.length + 1)) === '.' + fmt ? rawName : (rawName + '.' + fmt);
        var list = Array.isArray(rows) ? rows : [];
        var content = '';
        var mime = 'text/csv;charset=utf-8;';

        if (fmt === 'json') {
          content = JSON.stringify(list, null, 2);
          mime = 'application/json;charset=utf-8;';
        } else {
          var cols = [];
          var seen = Object.create(null);
          for (var i = 0; i < list.length; i++) {
            var r = list[i];
            if (r && typeof r === 'object' && !Array.isArray(r)) {
              var ks = Object.keys(r);
              for (var k = 0; k < ks.length; k++) {
                if (!seen[ks[k]]) { seen[ks[k]] = true; cols.push(ks[k]); }
              }
            }
          }
          if (cols.length === 0 && list.length > 0 && Array.isArray(list[0])) {
            var arrLines = [];
            for (var a = 0; a < list.length; a++) {
              arrLines.push((Array.isArray(list[a]) ? list[a] : [list[a]]).map(csvCell).join(','));
            }
            content = arrLines.join('\\r\\n');
          } else {
            var lines = [cols.map(csvCell).join(',')];
            for (var j = 0; j < list.length; j++) {
              var rowObj = list[j] || {};
              var vals = [];
              for (var c = 0; c < cols.length; c++) vals.push(csvCell(rowObj[cols[c]]));
              lines.push(vals.join(','));
            }
            content = lines.join('\\r\\n');
          }
        }

        try {
          if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && document.body) {
            var blob = new Blob([content], { type: mime });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = finalName;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
          }
        } catch (e) {}

        return { ok: true, filename: finalName, format: fmt, rowCount: list.length, content: content };
      },
      emptyState: function(opts, containerOpt) {
        ensureAppEngineStyles();
        opts = opts || {};
        var box = mkEl('div', 'el-app-surface el-empty-state');
        if (opts.icon) {
          var ic = mkEl('div', '', opts.icon);
          ic.style.fontSize = '28px';
          ic.style.width = '52px';
          ic.style.height = '52px';
          ic.style.borderRadius = '14px';
          ic.style.background = '#ffffff';
          ic.style.border = '1px solid #e2e8f0';
          ic.style.display = 'flex';
          ic.style.alignItems = 'center';
          ic.style.justifyContent = 'center';
          box.appendChild(ic);
        }
        var h = mkEl('h3', 'el-heading', opts.title || 'Nothing here yet');
        h.style.margin = '0';
        h.style.fontSize = '16px';
        h.style.fontWeight = '700';
        box.appendChild(h);
        if (opts.description) {
          var p = mkEl('p', '', opts.description);
          p.style.margin = '0';
          p.style.maxWidth = '360px';
          p.style.fontSize = '13px';
          p.style.color = '#64748b';
          p.style.lineHeight = '1.5';
          box.appendChild(p);
        }
        if (opts.ctaText) {
          var btn = mkEl('button', 'el-btn el-btn-primary', opts.ctaText);
          btn.type = 'button';
          btn.style.marginTop = '4px';
          btn.addEventListener('click', function() {
            if (typeof opts.onAction === 'function') opts.onAction();
          });
          box.appendChild(btn);
        }
        var target = resolveEl(opts.container || containerOpt);
        if (target) {
          clearEl(target);
          target.appendChild(box);
        }
        return box;
      }
    };
  })();

  window.addEventListener('message', function(ev) {
    if (!ev || !ev.data || typeof ev.data !== 'object') return;
    if (ev.data.__runAiPlaytest) {
      startAutonomousPlaytest(ev.data.runId || String(Date.now()), ev.data.durationMs || 8000);
    }
    if (ev.data.__stopAiPlaytest && typeof activePlaytestStop === 'function') {
      activePlaytestStop(false);
    }
    if (typeof ev.data.__toggleGameMaster === 'boolean' && window.GameMaster) {
      window.GameMaster.setEnabled(ev.data.__toggleGameMaster);
    }
    if ('__setBrandVibe' in ev.data) {
      applyBrandVibeLive(ev.data.__setBrandVibe || null);
    }
    if (ev.data.__setGameConfig) {
      var cfg = window.GAME_CONFIG;
      var k = ev.data.key;
      var num = Number(ev.data.value);
      if (cfg && typeof cfg === 'object' && k && isFinite(num)) {
        cfg[k] = num;
      }
    }
    if (ev.data.__resetGameConfig) {
      var cfgObj = window.GAME_CONFIG;
      if (cfgObj && typeof cfgObj === 'object') {
        var keys = Object.keys(initialConfigBounds);
        for (var i = 0; i < keys.length; i++) {
          var key = keys[i];
          if (typeof initialConfigBounds[key].defaultValue === 'number') {
            cfgObj[key] = initialConfigBounds[key].defaultValue;
          }
        }
        broadcastGameConfig(true);
      }
    }
    if (ev.data.__requestGameConfig) {
      broadcastGameConfig(true);
    }
    if (typeof ev.data.__setInspect3D === 'boolean') {
      window.__ENDLOCK_INSPECT_3D__ = ev.data.__setInspect3D;
      document.documentElement.style.cursor = ev.data.__setInspect3D ? 'crosshair' : '';
      if (document.body) document.body.style.cursor = ev.data.__setInspect3D ? 'crosshair' : '';
      if (!ev.data.__setInspect3D) {
        clearInspectorOutline();
        hideVisualOverlays(true);
      }
    }
    if (ev.data.__updateSelectedElement && activeSelectedEl) {
      try {
        if (typeof ev.data.text === 'string') {
          if (activeSelectedEl.children.length === 0) {
            activeSelectedEl.textContent = ev.data.text;
          } else {
            activeSelectedEl.innerText = ev.data.text;
          }
        }
        if (typeof ev.data.color === 'string' && ev.data.color.trim()) {
          activeSelectedEl.style.color = ev.data.color.trim();
        }
        if (typeof ev.data.backgroundColor === 'string' && ev.data.backgroundColor.trim()) {
          activeSelectedEl.style.backgroundColor = ev.data.backgroundColor.trim();
        }
        if (typeof ev.data.padding === 'string' && ev.data.padding.trim()) {
          activeSelectedEl.style.padding = ev.data.padding.trim();
        }
        if (typeof ev.data.fontSize === 'string' && ev.data.fontSize.trim()) {
          activeSelectedEl.style.fontSize = ev.data.fontSize.trim();
        }
        if (typeof ev.data.borderRadius === 'string' && ev.data.borderRadius.trim()) {
          activeSelectedEl.style.borderRadius = ev.data.borderRadius.trim();
        }
        if (typeof ev.data.width === 'string' && ev.data.width.trim()) {
          activeSelectedEl.style.width = ev.data.width.trim();
        }
        if (typeof ev.data.themeAccent === 'string' && /^#[0-9a-f]{6}$/i.test(ev.data.themeAccent.trim())) {
          var nextAcc = ev.data.themeAccent.trim();
          document.documentElement.style.setProperty('--app-accent', nextAcc);
          if (activeSelectedEl.tagName === 'BUTTON') {
            activeSelectedEl.style.backgroundColor = nextAcc;
          }
        }
        if (ev.data.reorder === 'up' || ev.data.reorder === 'down') {
          var parent = activeSelectedEl.parentElement;
          if (parent) {
            if (ev.data.reorder === 'up' && activeSelectedEl.previousElementSibling) {
              parent.insertBefore(activeSelectedEl, activeSelectedEl.previousElementSibling);
            } else if (ev.data.reorder === 'down' && activeSelectedEl.nextElementSibling) {
              parent.insertBefore(activeSelectedEl.nextElementSibling, activeSelectedEl);
            }
          }
        }
        if (typeof ev.data.bindField === 'string') {
          var field = ev.data.bindField.trim();
          if (field) {
            activeSelectedEl.setAttribute('data-bind-field', field);
            var stRows = (window.AppStore && typeof window.AppStore.getState === 'function')
              ? (window.AppStore.getState().records || [])
              : ((window.AppReactiveStore && typeof window.AppReactiveStore.get === 'function') ? (window.AppReactiveStore.get('records') || []) : []);
            var sampleVal = stRows[0] && stRows[0][field] !== undefined ? String(stRows[0][field]) : ('[' + field + ']');
            if (activeSelectedEl.tagName === 'INPUT' || activeSelectedEl.tagName === 'TEXTAREA') {
              activeSelectedEl.placeholder = 'Field: ' + field;
              activeSelectedEl.value = sampleVal;
            } else if (activeSelectedEl.children.length === 0) {
              activeSelectedEl.textContent = sampleVal;
            }
          } else {
            activeSelectedEl.removeAttribute('data-bind-field');
          }
        }
        if (typeof ev.data.validationRule === 'string') {
          var rule = ev.data.validationRule.trim();
          if (rule) {
            activeSelectedEl.setAttribute('data-validation', rule);
            if (rule === 'required' && (activeSelectedEl.tagName === 'INPUT' || activeSelectedEl.tagName === 'SELECT' || activeSelectedEl.tagName === 'TEXTAREA')) {
              activeSelectedEl.setAttribute('required', 'required');
            }
            if (!activeSelectedEl.__endlockValidationWired) {
              activeSelectedEl.__endlockValidationWired = true;
              var runCheck = function() {
                var rName = activeSelectedEl.getAttribute('data-validation') || '';
                if (!rName) return;
                var val = String(('value' in activeSelectedEl ? activeSelectedEl.value : activeSelectedEl.textContent) || '').trim();
                var ok = true;
                if (rName === 'required') ok = val.length > 0;
                else if (rName === 'email') ok = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(val);
                else if (rName === 'phone') ok = /^\\+?[0-9\\s\\-]{7,16}$/.test(val);
                else if (rName === 'positive_number') ok = !isNaN(Number(val)) && Number(val) > 0;
                else if (rName === 'min_length_3') ok = val.length >= 3;
                activeSelectedEl.style.outline = ok ? '' : '2px solid #f43f5e';
                activeSelectedEl.title = ok ? ('Validated (' + rName + ')') : ('Validation failed: ' + rName);
              };
              activeSelectedEl.addEventListener('blur', runCheck);
              activeSelectedEl.addEventListener('input', runCheck);
            }
          } else {
            activeSelectedEl.removeAttribute('data-validation');
            activeSelectedEl.removeAttribute('required');
            activeSelectedEl.style.outline = '';
          }
        }
        if (typeof ev.data.action === 'string' && ev.data.action.trim()) {
          var act = ev.data.action.trim();
          activeSelectedEl.setAttribute('data-endlock-action', act);
          if (!activeSelectedEl.__endlockActionWired) {
            activeSelectedEl.__endlockActionWired = true;
            activeSelectedEl.addEventListener('click', function() {
              if (window.__ENDLOCK_INSPECT_3D__) return;
              var boundAct = activeSelectedEl.getAttribute('data-endlock-action');
              if (boundAct === 'toast' && window.EnterpriseAppKernel && typeof window.EnterpriseAppKernel.toast === 'function') {
                window.EnterpriseAppKernel.toast('Triggered action on ' + (activeSelectedEl.innerText || 'element').slice(0, 30));
              } else if (boundAct === 'highlight') {
                activeSelectedEl.style.boxShadow = '0 0 0 3px rgba(99,102,241,0.45)';
              } else if (boundAct === 'navigate' && window.AppRouter && typeof window.AppRouter.navigate === 'function') {
                window.AppRouter.navigate('/records');
              }
            });
          }
        }
        if (selectedOverlayEl && window.__ENDLOCK_INSPECT_3D__) {
          positionOverlayBox(selectedOverlayEl, activeSelectedEl);
        }
      } catch (e) {}
    }
  });
})();` + '</script>\n<script>/* __ENDLOCK_PRO_AUDIO_ENGINE__ */' + PRO_AUDIO_ENGINE_SCRIPT + '<' + '/script>\n<script>' + EXTERNAL_WIDGET_AND_CLOUD_SCRIPT + '<' + '/script>\n';
}

