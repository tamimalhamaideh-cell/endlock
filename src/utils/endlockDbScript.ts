export function sanitizeEndlockAppId(
  rawId?: string | null,
  fallbackPrompt?: string
): string {
  const cleanCandidate = (rawId || '')
    .trim()
    .replace(/\.\.+/g, '-')
    .replace(/[^a-zA-Z0-9._:-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  if (cleanCandidate) {
    return cleanCandidate;
  }

  const slug = (fallbackPrompt || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  return slug ? `app-${slug}` : 'endlock-app';
}

export function buildEndlockDbBootstrapScript(appId: string): string {
  const safeAppId = sanitizeEndlockAppId(appId);
  const apiBase =
    typeof window !== 'undefined' &&
    window.location &&
    /^https?:/i.test(window.location.origin)
      ? `${window.location.origin}/api/db`
      : '/api/db';

  const serializedAppId = JSON.stringify(safeAppId).replace(/</g, '\\u003c');
  const serializedApiBase = JSON.stringify(apiBase).replace(/</g, '\\u003c');

  return `<script>(function(){
  /* __ENDLOCK_DB_INIT__ */
  var APP_ID = ${serializedAppId};
  var API_BASE = ${serializedApiBase};
  var normalizeKey = function(rawKey) {
    var k = String(rawKey == null ? '' : rawKey).trim().replace(/\\.\\.+/g, '_').replace(/[^a-zA-Z0-9._:-]+/g, '_').slice(0, 128);
    return k || 'default';
  };
  var localKey = function(k) {
    return '__endlock_db__:' + APP_ID + ':' + k;
  };
  var readLocal = function(k) {
    try {
      var raw = window.localStorage ? window.localStorage.getItem(localKey(k)) : null;
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  };
  var writeLocal = function(k, value) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(localKey(k), JSON.stringify(value));
      }
      return true;
    } catch (e) {
      return false;
    }
  };
  window.EndlockDB = {
    appId: APP_ID,
    async get(key) {
      var k = normalizeKey(key);
      if (typeof fetch === 'function' && /^https?:/i.test(API_BASE)) {
        try {
          var res = await fetch(
            API_BASE + '?appId=' + encodeURIComponent(APP_ID) + '&key=' + encodeURIComponent(k),
            { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' }
          );
          var ct = (res.headers && res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && ct.indexOf('application/json') !== -1) {
            var data = await res.json();
            if (data && data.ok === true) {
              if (data.found && data.value !== undefined) {
                writeLocal(k, data.value);
                return data.value;
              }
              return null;
            }
          }
        } catch (e) {}
      }
      return readLocal(k);
    },
    async set(key, value) {
      var k = normalizeKey(key);
      var localOk = writeLocal(k, value);
      if (typeof fetch === 'function' && /^https?:/i.test(API_BASE)) {
        try {
          var res = await fetch(API_BASE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appId: APP_ID, key: k, value: value })
          });
          var ct = (res.headers && res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && ct.indexOf('application/json') !== -1) {
            var data = await res.json();
            if (data && data.ok === true) {
              return true;
            }
          }
        } catch (e) {}
      }
      return localOk;
    }
  };
})();</script>`;
}

export function injectEndlockDbIntoHtml(html: string, appId: string): string {
  if (!html || typeof html !== 'string') return html;
  if (html.includes('__ENDLOCK_DB_INIT__')) return html;
  const scriptTag = buildEndlockDbBootstrapScript(appId);
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, match => `${match}${scriptTag}`);
  }
  return scriptTag + html;
}
