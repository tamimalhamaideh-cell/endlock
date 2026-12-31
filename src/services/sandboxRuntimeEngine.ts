import * as Babel from '@babel/standalone';
import type { StudioLangCode } from './i18nEngine';
import type { ExecutiveThemeId } from './themeEngine';
import {
  compileVfsToSrcDoc,
  runCrossFileIntegrityCheckPublic,
  type StudioVfsMap,
} from './inBrowserCompiler';

export type SandboxTab = 'python' | 'node';

export interface TerminalLogLine {
  id: string;
  kind: 'cmd' | 'stdout' | 'stderr' | 'info' | 'success';
  text: string;
  ts: number;
}

export interface TerminalLocaleLabels {
  headerTerminalBtn: string;
  drawerTitle: string;
  pythonTab: string;
  nodeTab: string;
  runPythonBtn: string;
  runningLabel: string;
  clearBtn: string;
  askAiFixBtn: string;
  pyodideStatusIdle: string;
  pyodideStatusLoading: string;
  pyodideStatusReady: string;
  pyodideStatusError: string;
  shellHint: string;
  closeLabel: string;
  expandLabel: string;
  collapseLabel: string;
}

const EN_TERMINAL_LABELS: TerminalLocaleLabels = {
  headerTerminalBtn: 'Terminal',
  drawerTitle: 'Endlock Sandbox Terminal',
  pythonTab: 'Python (Pyodide WASM)',
  nodeTab: 'Node / Shell Console',
  runPythonBtn: 'Run Python',
  runningLabel: 'Running...',
  clearBtn: 'Clear',
  askAiFixBtn: 'Ask Endlock AI to Fix Error',
  pyodideStatusIdle: 'Pyodide WASM lazy-loads when opened ($0 server cost)',
  pyodideStatusLoading: 'Loading Pyodide 0.26.4 WASM inside Web Worker...',
  pyodideStatusReady: 'Pyodide 0.26.4 WASM Ready',
  pyodideStatusError: 'Pyodide failed to initialize',
  shellHint: 'Type ls, cat package.json, npm install canvas-confetti, npm run build, node -e "console.log(2+2)", or clear',
  closeLabel: 'Close',
  expandLabel: 'Expand',
  collapseLabel: 'Compact',
};

const TERMINAL_TRANSLATIONS: Record<StudioLangCode, TerminalLocaleLabels> = {
  en: EN_TERMINAL_LABELS,
  ar: {
    headerTerminalBtn: 'الطرفية',
    drawerTitle: 'طرفية Endlock المعزولة',
    pythonTab: 'بايثون (Pyodide WASM)',
    nodeTab: 'وحدة Node / الأوامر',
    runPythonBtn: 'تشغيل بايثون',
    runningLabel: 'جارٍ التشغيل...',
    clearBtn: 'مسح',
    askAiFixBtn: 'اطلب من Endlock AI إصلاح الخطأ',
    pyodideStatusIdle: 'يُحمّل Pyodide عند فتح التبويب فقط ($0 تكلفة)',
    pyodideStatusLoading: 'جارٍ تحميل Pyodide 0.26.4 WASM في الخلفية...',
    pyodideStatusReady: 'Pyodide 0.26.4 WASM جاهز',
    pyodideStatusError: 'تعذّر تحميل Pyodide',
    shellHint: 'جرّب: ls أو cat package.json أو npm install canvas-confetti أو npm run build أو clear',
    closeLabel: 'إغلاق',
    expandLabel: 'توسيع',
    collapseLabel: 'تصغير',
  },
  tr: {
    headerTerminalBtn: 'Terminal',
    drawerTitle: 'Endlock Sandbox Terminali',
    pythonTab: 'Python (Pyodide WASM)',
    nodeTab: 'Node / Kabuk Konsolu',
    runPythonBtn: 'Python Çalıştır',
    runningLabel: 'Çalışıyor...',
    clearBtn: 'Temizle',
    askAiFixBtn: 'Hatayı Endlock AI ile Düzelt',
    pyodideStatusIdle: 'Pyodide açıldığında tembel yüklenir ($0 maliyet)',
    pyodideStatusLoading: 'Pyodide 0.26.4 WASM Web Worker içinde yükleniyor...',
    pyodideStatusReady: 'Pyodide 0.26.4 WASM Hazır',
    pyodideStatusError: 'Pyodide başlatılamadı',
    shellHint: 'Örnek: ls, cat package.json, npm install canvas-confetti, npm run build, clear',
    closeLabel: 'Kapat',
    expandLabel: 'Genişlet',
    collapseLabel: 'Küçült',
  },
  fr: {
    ...EN_TERMINAL_LABELS,
    headerTerminalBtn: 'Terminal',
    runPythonBtn: 'Exécuter Python',
    clearBtn: 'Effacer',
    askAiFixBtn: 'Demander à Endlock AI de corriger',
    closeLabel: 'Fermer',
  },
  es: {
    ...EN_TERMINAL_LABELS,
    headerTerminalBtn: 'Terminal',
    runPythonBtn: 'Ejecutar Python',
    clearBtn: 'Limpiar',
    askAiFixBtn: 'Pedir a Endlock AI que lo corrija',
    closeLabel: 'Cerrar',
  },
  de: {
    ...EN_TERMINAL_LABELS,
    headerTerminalBtn: 'Terminal',
    runPythonBtn: 'Python ausführen',
    clearBtn: 'Leeren',
    askAiFixBtn: 'Endlock AI zum Beheben fragen',
    closeLabel: 'Schließen',
  },
  ur: {
    ...EN_TERMINAL_LABELS,
    headerTerminalBtn: 'ٹرمینل',
    runPythonBtn: 'پائتھن چلائیں',
    clearBtn: 'صاف کریں',
    askAiFixBtn: 'خرابی ٹھیک کرنے کے لیے Endlock AI سے کہیں',
    closeLabel: 'بند کریں',
  },
  ru: {
    ...EN_TERMINAL_LABELS,
    headerTerminalBtn: 'Терминал',
    runPythonBtn: 'Запустить Python',
    clearBtn: 'Очистить',
    askAiFixBtn: 'Попросить Endlock AI исправить ошибку',
    closeLabel: 'Закрыть',
  },
  zh: {
    ...EN_TERMINAL_LABELS,
    headerTerminalBtn: '终端',
    runPythonBtn: '运行 Python',
    clearBtn: '清空',
    askAiFixBtn: '让 Endlock AI 修复错误',
    closeLabel: '关闭',
  },
  ja: {
    ...EN_TERMINAL_LABELS,
    headerTerminalBtn: 'ターミナル',
    runPythonBtn: 'Pythonを実行',
    clearBtn: 'クリア',
    askAiFixBtn: 'Endlock AIでエラーを修正',
    closeLabel: '閉じる',
  },
  hi: {
    ...EN_TERMINAL_LABELS,
    headerTerminalBtn: 'टर्मिनल',
    runPythonBtn: 'Python चलाएँ',
    clearBtn: 'साफ़ करें',
    askAiFixBtn: 'Endlock AI से त्रुटि ठीक कराएँ',
    closeLabel: 'बंद करें',
  },
  ko: {
    ...EN_TERMINAL_LABELS,
    headerTerminalBtn: '터미널',
    runPythonBtn: 'Python 실행',
    clearBtn: '지우기',
    askAiFixBtn: 'Endlock AI로 오류 수정하기',
    closeLabel: '닫기',
  },
  fi: { ...EN_TERMINAL_LABELS, closeLabel: 'Sulje' },
  pl: { ...EN_TERMINAL_LABELS, clearBtn: 'Wyczyść', closeLabel: 'Zamknij' },
  id: { ...EN_TERMINAL_LABELS, clearBtn: 'Bersihkan', closeLabel: 'Tutup' },
  bn: { ...EN_TERMINAL_LABELS, clearBtn: 'পরিষ্কার করুন', closeLabel: 'বন্ধ করুন' },
  nl: { ...EN_TERMINAL_LABELS, clearBtn: 'Wissen', closeLabel: 'Sluiten' },
  ka: { ...EN_TERMINAL_LABELS, clearBtn: 'გასუფთავება', closeLabel: 'დახურვა' },
  cs: { ...EN_TERMINAL_LABELS, clearBtn: 'Vymazat', closeLabel: 'Zavřít' },
  hr: { ...EN_TERMINAL_LABELS, clearBtn: 'Očisti', closeLabel: 'Zatvori' },
};

export function getTerminalLocaleLabels(lang: StudioLangCode): TerminalLocaleLabels {
  return TERMINAL_TRANSLATIONS[lang] || TERMINAL_TRANSLATIONS.en;
}

/* ---------- Lazy Pyodide Web Worker Runtime ---------- */
const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const PYODIDE_SCRIPT_URL = `${PYODIDE_INDEX_URL}pyodide.js`;

const PYODIDE_WORKER_SOURCE = `
let pyodide = null;
let loadPromise = null;
let micropipLoaded = false;

async function ensurePyodide() {
  if (pyodide) return pyodide;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    self.postMessage({ type: 'status', status: 'loading' });
    importScripts(${JSON.stringify(PYODIDE_SCRIPT_URL)});
    const instance = await self.loadPyodide({ indexURL: ${JSON.stringify(PYODIDE_INDEX_URL)} });
    instance.setStdout({
      batched: (text) => self.postMessage({ type: 'stdout', text: String(text) }),
    });
    instance.setStderr({
      batched: (text) => self.postMessage({ type: 'stderr', text: String(text) }),
    });
    pyodide = instance;
    self.postMessage({ type: 'status', status: 'ready' });
    return pyodide;
  })();
  return loadPromise;
}

function syncVfsToPyodide(instance, vfs) {
  if (!vfs || typeof vfs !== 'object') return;
  for (const [rawPath, content] of Object.entries(vfs)) {
    const cleanPath = String(rawPath).replace(/^\\/+/, '');
    if (!cleanPath || cleanPath.includes('..')) continue;
    const parts = cleanPath.split('/');
    let cur = '';
    for (let i = 0; i < parts.length - 1; i++) {
      cur = cur ? cur + '/' + parts[i] : parts[i];
      try {
        instance.FS.mkdirTree('/home/pyodide/' + cur);
      } catch (_e) {}
    }
    try {
      instance.FS.writeFile('/home/pyodide/' + cleanPath, String(content || ''), { encoding: 'utf8' });
    } catch (_e) {}
  }
}

self.onmessage = async (ev) => {
  const d = ev.data || {};
  if (d.type === 'init') {
    try {
      await ensurePyodide();
    } catch (err) {
      loadPromise = null;
      self.postMessage({
        type: 'status',
        status: 'error',
        error: String((err && err.message) || err || 'Failed to load Pyodide'),
      });
    }
    return;
  }

  if (d.type === 'run') {
    const reqId = d.reqId;
    const code = String(d.code || '');
    const t0 = performance.now();
    try {
      const instance = await ensurePyodide();
      syncVfsToPyodide(instance, d.vfs);
      if (/\\bmicropip\\b/.test(code) && !micropipLoaded) {
        self.postMessage({ type: 'stdout', text: '[endlock] Loading micropip wheel installer...' });
        await instance.loadPackage('micropip');
        micropipLoaded = true;
      }
      await instance.loadPackagesFromImports(code).catch(() => {});
      const result = await instance.runPythonAsync(code);
      if (result !== undefined && result !== null) {
        const str = String(result);
        if (str && str !== 'None') {
          self.postMessage({ type: 'stdout', text: str });
        }
      }
      self.postMessage({
        type: 'done',
        reqId,
        ok: true,
        durationMs: Math.round(performance.now() - t0),
      });
    } catch (err) {
      const msg = String((err && err.message) || err || 'Python execution failed');
      self.postMessage({ type: 'stderr', text: msg });
      self.postMessage({
        type: 'done',
        reqId,
        ok: false,
        error: msg,
        durationMs: Math.round(performance.now() - t0),
      });
    }
  }
};
`;

export interface PyodideSession {
  init: () => void;
  run: (
    code: string,
    vfs: StudioVfsMap
  ) => Promise<{ ok: boolean; durationMs: number; error?: string }>;
  terminate: () => void;
}

export function createPyodideWorkerSession(callbacks: {
  onStatus: (status: 'idle' | 'loading' | 'ready' | 'error', error?: string) => void;
  onStdout: (line: string) => void;
  onStderr: (line: string) => void;
}): PyodideSession {
  const blob = new Blob([PYODIDE_WORKER_SOURCE], { type: 'text/javascript' });
  const blobUrl = URL.createObjectURL(blob);
  const worker = new Worker(blobUrl);
  const pending = new Map<
    string,
    (res: { ok: boolean; durationMs: number; error?: string }) => void
  >();

  worker.onmessage = (ev: MessageEvent) => {
    const d = ev.data as {
      type?: string;
      status?: 'loading' | 'ready' | 'error';
      text?: string;
      reqId?: string;
      ok?: boolean;
      error?: string;
      durationMs?: number;
    };
    if (!d) return;
    if (d.type === 'status' && d.status) {
      callbacks.onStatus(d.status, d.error);
    } else if (d.type === 'stdout' && typeof d.text === 'string') {
      callbacks.onStdout(d.text);
    } else if (d.type === 'stderr' && typeof d.text === 'string') {
      callbacks.onStderr(d.text);
    } else if (d.type === 'done' && d.reqId) {
      const resolve = pending.get(d.reqId);
      if (resolve) {
        pending.delete(d.reqId);
        resolve({
          ok: Boolean(d.ok),
          durationMs: Number(d.durationMs || 0),
          error: d.error,
        });
      }
    }
  };

  worker.onerror = (ev) => {
    callbacks.onStatus('error', ev.message || 'Pyodide worker error');
  };

  return {
    init: () => {
      worker.postMessage({ type: 'init' });
    },
    run: (code: string, vfs: StudioVfsMap) => {
      const reqId = `py_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      return new Promise((resolve) => {
        pending.set(reqId, resolve);
        worker.postMessage({ type: 'run', reqId, code, vfs });
      });
    },
    terminate: () => {
      pending.clear();
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
    },
  };
}

/* ---------- Isolated Node / Shell Execution Runtime ---------- */
const VALID_NPM_SPEC_RE =
  /^((?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*)(?:@([a-zA-Z0-9._^~-]+))?$/;

function tokenizeShellArgs(input: string): string[] {
  const tokens: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else if (ch === '\\' && i + 1 < input.length) {
        cur += input[++i];
      } else {
        cur += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur.length > 0) {
        tokens.push(cur);
        cur = '';
      }
    } else {
      cur += ch;
    }
  }
  if (cur.length > 0) tokens.push(cur);
  return tokens;
}

function compileVfsToCjsMap(vfs: StudioVfsMap): Record<string, string> {
  const modules: Record<string, string> = {};
  for (const [filePath, source] of Object.entries(vfs)) {
    if (!/\.(tsx?|jsx?|mjs|cjs)$/.test(filePath)) continue;
    const out = Babel.transform(source, {
      filename: filePath,
      presets: [['react', { runtime: 'classic' }], 'typescript'],
      plugins: ['transform-modules-commonjs'],
    });
    const key = filePath.replace(/\.(tsx?|jsx?|mjs|cjs)$/, '');
    modules[key] = String(out.code || '');
  }
  return modules;
}

async function runNodeCodeInWorker(params: {
  entryCode: string;
  entryPath: string;
  vfs: StudioVfsMap;
  modules: Record<string, string>;
}): Promise<{ ok: boolean; logs: Array<{ kind: 'stdout' | 'stderr'; text: string }>; error?: string }> {
  const logs: Array<{ kind: 'stdout' | 'stderr'; text: string }> = [];
  const workerSource = `
    const __VFS__ = ${JSON.stringify(params.vfs)};
    const __MODS__ = ${JSON.stringify(params.modules)};
    const __CACHE__ = {};
    const console = {
      log: (...a) => self.postMessage({ type: 'log', kind: 'stdout', text: a.map(fmt).join(' ') }),
      info: (...a) => self.postMessage({ type: 'log', kind: 'stdout', text: a.map(fmt).join(' ') }),
      warn: (...a) => self.postMessage({ type: 'log', kind: 'stderr', text: a.map(fmt).join(' ') }),
      error: (...a) => self.postMessage({ type: 'log', kind: 'stderr', text: a.map(fmt).join(' ') }),
    };
    function fmt(v) {
      if (typeof v === 'string') return v;
      try { return JSON.stringify(v, null, 2); } catch (_e) { return String(v); }
    }
    const process = {
      version: 'v20.18.0-endlock-sandbox',
      platform: 'browser-wasm',
      cwd: () => '/home/endlock/project',
      env: { NODE_ENV: 'development' },
    };
    const fsShim = {
      readFileSync: (p) => {
        const clean = String(p || '').replace(/^\\.\\//, '').replace(/^\\//, '');
        if (!(clean in __VFS__)) throw new Error("ENOENT: no such file '" + clean + "'");
        return __VFS__[clean];
      },
      existsSync: (p) => {
        const clean = String(p || '').replace(/^\\.\\//, '').replace(/^\\//, '');
        return clean in __VFS__;
      },
      readdirSync: () => Object.keys(__VFS__),
    };
    const reactStub = {
      createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
      Fragment: 'Fragment',
      useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
      useEffect: () => {},
      useMemo: (fn) => fn(),
      useCallback: (fn) => fn,
      useRef: (v) => ({ current: v }),
    };
    function resolveSpec(spec, fromFile) {
      if (spec === 'fs' || spec === 'node:fs' || spec === 'path' || spec === 'node:path' || spec === 'react' || spec === 'react-dom') return spec;
      if (!spec.startsWith('.')) return spec.replace(/\\.(tsx?|jsx?|js)$/, '');
      const baseParts = String(fromFile || 'src/index.ts').split('/').slice(0, -1);
      for (const seg of spec.split('/')) {
        if (!seg || seg === '.') continue;
        if (seg === '..') baseParts.pop();
        else baseParts.push(seg);
      }
      return baseParts.join('/').replace(/\\.(tsx?|jsx?|js)$/, '');
    }
    function makeRequire(fromFile) {
      return function req(spec) {
        const id = resolveSpec(spec, fromFile);
        if (id === 'fs' || id === 'node:fs') return fsShim;
        if (id === 'path' || id === 'node:path') return { join: (...a) => a.join('/'), resolve: (...a) => a.join('/') };
        if (id === 'react') return reactStub;
        if (__CACHE__[id]) return __CACHE__[id];
        const src = __MODS__[id] || __MODS__['src/' + id];
        if (!src) {
          throw new Error("Cannot find module '" + spec + "' in project VFS");
        }
        const mod = { exports: {} };
        __CACHE__[id] = mod.exports;
        const fn = new Function('require', 'module', 'exports', 'console', 'process', src);
        fn(makeRequire(id + '.ts'), mod, mod.exports, console, process);
        __CACHE__[id] = mod.exports;
        return mod.exports;
      };
    }
    try {
      const entryFn = new Function('require', 'module', 'exports', 'console', 'process', ${JSON.stringify(params.entryCode)});
      const entryMod = { exports: {} };
      entryFn(makeRequire(${JSON.stringify(params.entryPath)}), entryMod, entryMod.exports, console, process);
      if (entryMod.exports && Object.keys(entryMod.exports).length > 0 && ${JSON.stringify(params.entryPath)} !== '__inline__.ts') {
        console.log('[exports]', Object.keys(entryMod.exports));
      }
      self.postMessage({ type: 'done', ok: true });
    } catch (err) {
      const msg = String((err && err.stack) || (err && err.message) || err);
      self.postMessage({ type: 'log', kind: 'stderr', text: msg });
      self.postMessage({ type: 'done', ok: false, error: msg });
    }
  `;

  const blob = new Blob([workerSource], { type: 'text/javascript' });
  const blobUrl = URL.createObjectURL(blob);
  const worker = new Worker(blobUrl);

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      const timeoutMsg = 'Execution timed out after 8000ms.';
      logs.push({ kind: 'stderr', text: timeoutMsg });
      resolve({ ok: false, logs, error: timeoutMsg });
    }, 8000);

    worker.onmessage = (ev: MessageEvent) => {
      const d = ev.data as { type?: string; kind?: 'stdout' | 'stderr'; text?: string; ok?: boolean; error?: string };
      if (d?.type === 'log' && d.text) {
        logs.push({ kind: d.kind || 'stdout', text: d.text });
      } else if (d?.type === 'done') {
        window.clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve({ ok: Boolean(d.ok), logs, error: d.error });
      }
    };
    worker.onerror = (ev) => {
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      const msg = ev.message || 'Node sandbox worker error';
      logs.push({ kind: 'stderr', text: msg });
      resolve({ ok: false, logs, error: msg });
    };
  });
}

export interface ShellCommandResult {
  cleared?: boolean;
  lines: Array<{ kind: TerminalLogLine['kind']; text: string }>;
  hasError: boolean;
  errorSummary?: string;
  updatedVfs?: StudioVfsMap;
}

export async function executeNodeShellCommand(params: {
  rawCommand: string;
  vfs: StudioVfsMap;
  lang: StudioLangCode;
  themeId: ExecutiveThemeId;
}): Promise<ShellCommandResult> {
  const trimmed = params.rawCommand.trim();
  if (!trimmed) {
    return { lines: [], hasError: false };
  }

  const tokens = tokenizeShellArgs(trimmed);
  const cmd = tokens[0];

  if (cmd === 'clear') {
    return { cleared: true, lines: [], hasError: false };
  }

  if (cmd === 'help') {
    return {
      hasError: false,
      lines: [
        {
          kind: 'info',
          text: [
            'Endlock Sandbox Node/Shell Commands ($0 server cost):',
            '  ls [dir]                  List files in project virtual filesystem',
            '  cat <file>                Display contents of a project file',
            '  node <file> | -e "<code>" Run JS/TS inside isolated Web Worker against project VFS',
            '  npm install <pkg>         Update package.json & register esm.sh preview importmap',
            '  npm run build             Run cross-file TypeScript/JSX integrity & Babel compile check',
            '  pwd / echo / clear        Workspace path, print text, clear console',
          ].join('\n'),
        },
      ],
    };
  }

  if (cmd === 'pwd') {
    return { hasError: false, lines: [{ kind: 'stdout', text: '/home/endlock/project' }] };
  }

  if (cmd === 'echo') {
    return { hasError: false, lines: [{ kind: 'stdout', text: tokens.slice(1).join(' ') }] };
  }

  if (cmd === 'ls') {
    const prefix = (tokens[1] || '').replace(/^\.?\//, '');
    const entries = Object.keys(params.vfs)
      .filter((p) => !prefix || p.startsWith(prefix))
      .sort((a, b) => a.localeCompare(b));
    if (entries.length === 0) {
      return {
        hasError: true,
        errorSummary: `ls: cannot access '${tokens[1]}': No such file or directory`,
        lines: [{ kind: 'stderr', text: `ls: cannot access '${tokens[1]}': No such file or directory` }],
      };
    }
    const formatted = entries
      .map((p) => `${p.padEnd(34, ' ')} ${(params.vfs[p] || '').split('\n').length}L  ${(params.vfs[p] || '').length}B`)
      .join('\n');
    return { hasError: false, lines: [{ kind: 'stdout', text: formatted }] };
  }

  if (cmd === 'cat') {
    const target = (tokens[1] || '').replace(/^\.?\//, '');
    if (!target) {
      const msg = 'usage: cat <file>';
      return { hasError: true, errorSummary: msg, lines: [{ kind: 'stderr', text: msg }] };
    }
    if (!(target in params.vfs)) {
      const msg = `cat: ${target}: No such file in virtual project`;
      return { hasError: true, errorSummary: msg, lines: [{ kind: 'stderr', text: msg }] };
    }
    return { hasError: false, lines: [{ kind: 'stdout', text: params.vfs[target] || '' }] };
  }

  if (cmd === 'npm') {
    const sub = tokens[1];
    if (sub === 'install' || sub === 'i') {
      const rawSpecs = tokens.slice(2).filter((t) => !t.startsWith('-'));
      if (rawSpecs.length === 0) {
        const msg = 'usage: npm install <package> [more-packages...]';
        return { hasError: true, errorSummary: msg, lines: [{ kind: 'stderr', text: msg }] };
      }

      let pkgJson: {
        name: string;
        private: boolean;
        scripts: Record<string, string>;
        dependencies: Record<string, string>;
      } = {
        name: 'endlock-studio-app',
        private: true,
        scripts: { dev: 'vite', build: 'vite build' },
        dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' },
      };

      if (params.vfs['package.json']) {
        try {
          const parsed = JSON.parse(params.vfs['package.json']) as Record<string, unknown>;
          pkgJson = {
            name: typeof parsed.name === 'string' ? parsed.name : 'endlock-studio-app',
            private: true,
            scripts:
              parsed.scripts && typeof parsed.scripts === 'object'
                ? (parsed.scripts as Record<string, string>)
                : { dev: 'vite', build: 'vite build' },
            dependencies:
              parsed.dependencies && typeof parsed.dependencies === 'object'
                ? { ...(parsed.dependencies as Record<string, string>) }
                : { react: '^19.0.0', 'react-dom': '^19.0.0' },
          };
        } catch {
          // reset corrupted package.json cleanly
        }
      }

      const installedLines: string[] = [];
      for (const spec of rawSpecs) {
        const match = spec.match(VALID_NPM_SPEC_RE);
        if (!match) {
          const msg = `npm ERR! Invalid package name: "${spec}"`;
          return { hasError: true, errorSummary: msg, lines: [{ kind: 'stderr', text: msg }] };
        }
        const pkgName = match[1];
        const pkgVer = match[2] || 'latest';
        pkgJson.dependencies[pkgName] = pkgVer;
        installedLines.push(
          `+ ${pkgName}@${pkgVer}  ->  https://esm.sh/${pkgName}?external=react,react-dom`
        );
      }

      const nextVfs: StudioVfsMap = {
        ...params.vfs,
        'package.json': JSON.stringify(pkgJson, null, 2),
      };

      return {
        hasError: false,
        updatedVfs: nextVfs,
        lines: [
          {
            kind: 'success',
            text: `added ${rawSpecs.length} package(s) & updated live preview importmap:\n${installedLines.join('\n')}`,
          },
        ],
      };
    }

    if (sub === 'run' && tokens[2] === 'build') {
      const integrity = runCrossFileIntegrityCheckPublic(params.vfs);
      const compiled = compileVfsToSrcDoc(params.vfs, params.lang, params.themeId);
      const lines: Array<{ kind: TerminalLogLine['kind']; text: string }> = [];

      if (compiled.errorMessage) {
        const errTxt = `Build failed (${compiled.compileMs}ms):\n${compiled.errorMessage}`;
        lines.push({ kind: 'stderr', text: errTxt });
        return { hasError: true, errorSummary: errTxt, lines };
      }

      const summary = [
        `✓ Cross-file TSX/TypeScript build passed in ${compiled.compileMs}ms`,
        `  Modules compiled: ${compiled.metrics.fileCount} (${compiled.metrics.totalLines} lines)`,
        `  Verified imports: ${integrity.verifiedImports} · Auto-healed: ${integrity.autoHealedCount}`,
        integrity.missingImports.length > 0
          ? `  Missing imports: ${integrity.missingImports.join(', ')}`
          : `  0 missing imports · Ready for Endlock Cloud preview`,
      ].join('\n');

      lines.push({ kind: integrity.missingImports.length > 0 ? 'stderr' : 'success', text: summary });
      return {
        hasError: integrity.missingImports.length > 0,
        errorSummary:
          integrity.missingImports.length > 0
            ? `Missing imports: ${integrity.missingImports.join(', ')}`
            : undefined,
        lines,
      };
    }

    const msg = `npm: unsupported command '${tokens.slice(1).join(' ')}'. Try 'npm install <pkg>' or 'npm run build'.`;
    return { hasError: true, errorSummary: msg, lines: [{ kind: 'stderr', text: msg }] };
  }

  if (cmd === 'node') {
    const flag = tokens[1];
    if (!flag) {
      const msg = 'usage: node <file> OR node -e "console.log(1 + 2)"';
      return { hasError: true, errorSummary: msg, lines: [{ kind: 'stderr', text: msg }] };
    }

    try {
      const modules = compileVfsToCjsMap(params.vfs);
      let entryCode = '';
      let entryPath = '__inline__.ts';

      if (flag === '-e' || flag === '--eval') {
        const rawInline = trimmed.replace(/^node\s+(?:-e|--eval)\s+/, '');
        const unwrapped =
          (rawInline.startsWith('"') && rawInline.endsWith('"')) ||
          (rawInline.startsWith("'") && rawInline.endsWith("'"))
            ? rawInline.slice(1, -1)
            : rawInline;
        const out = Babel.transform(unwrapped, {
          filename: '__inline__.ts',
          presets: [['react', { runtime: 'classic' }], 'typescript'],
          plugins: ['transform-modules-commonjs'],
        });
        entryCode = String(out.code || '');
      } else {
        const cleanFile = flag.replace(/^\.?\//, '');
        if (!(cleanFile in params.vfs)) {
          const msg = `Error: Cannot find module '${cleanFile}' in project VFS`;
          return { hasError: true, errorSummary: msg, lines: [{ kind: 'stderr', text: msg }] };
        }
        entryPath = cleanFile;
        const modKey = cleanFile.replace(/\.(tsx?|jsx?|mjs|cjs)$/, '');
        entryCode = modules[modKey] || '';
      }

      const runRes = await runNodeCodeInWorker({
        entryCode,
        entryPath,
        vfs: params.vfs,
        modules,
      });
      return {
        hasError: !runRes.ok,
        errorSummary: runRes.error,
        lines:
          runRes.logs.length > 0
            ? runRes.logs
            : [{ kind: 'info', text: '(completed with no console output)' }],
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { hasError: true, errorSummary: msg, lines: [{ kind: 'stderr', text: msg }] };
    }
  }

  const unknownMsg = `bash: ${cmd}: command not found. Type 'help' to see available commands.`;
  return {
    hasError: true,
    errorSummary: unknownMsg,
    lines: [{ kind: 'stderr', text: unknownMsg }],
  };
}
