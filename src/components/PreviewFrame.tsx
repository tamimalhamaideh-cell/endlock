import { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import {
  Gamepad2,
  Smartphone,
  Loader2,
  Monitor,
  Rocket,
  Download,
  RotateCcw,
  AlertCircle,
  ChevronDown,
  FileArchive,
  FileCode2,
  Link2,
  Check,
} from 'lucide-react';
import type { CreationType, VirtualFiles } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';
import {
  containsDiffMarkers,
  isCompleteHtmlDocument,
  preFlightSanitizeHtml,
  repairGameError,
} from '@/services/aiService';
import { buildProjectZipBlob } from '@/utils/projectExport';
import { buildLiveAppShareUrl, copyTextToClipboard } from '@/utils/shareLink';
import {
  buildEndlockDbBootstrapScript,
  injectEndlockDbIntoHtml,
  sanitizeEndlockAppId,
} from '@/utils/endlockDbScript';
import { ENGINE_HELPERS_SOURCE } from '@/utils/engineHelpersTemplate';
import {
  bundleVirtualFiles,
  ensureDefaultExportInApp,
  ensureReactHookImports,
  isReactVirtualProject,
  normalizeVirtualPath,
  repairTruncatedTsx,
  sanitizeHtmlPreview,
  sanitizeVirtualFiles,
  stripIncompleteTrailingLine,
  stripStyleTagsFromCss,
} from '@/utils/virtualBundler';

interface PreviewFrameProps {
  code: string;
  files?: VirtualFiles;
  loading: boolean;
  hasGenerated: boolean;
  creationType: CreationType;
  onPublish: () => void;
  onRetry: () => void;
  hasError: boolean;
  prompt?: string;
  projectId?: string | null;
  onFilesRepaired?: (files: VirtualFiles, bundledCode: string) => void;
  onAutoHealLog?: (event: { phase: 'detect' | 'fixed' | 'failed'; message: string; files?: string[] }) => void;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'endlock-project'
  );
}

function hasCodeFiles(files?: VirtualFiles): boolean {
  return isReactVirtualProject(files);
}

// Bootstrap injected into pure HTML srcDoc iframes: reports runtime, console, and empty-#root mount errors
const ERROR_HOOK = `<script>(function(){
  var sent=0;
  var toSafeMsg=function(val,fb){
    if(val&&typeof val==='object'&&'message' in val&&val.message){return String(val.message);}
    return String(val||fb||'Unknown error');
  };
  var report=function(msg){
    var clean=String(msg||'').trim();
    if(!clean||sent>=3)return;
    if(/cdn\\.tailwindcss\\.com should not be used in production/i.test(clean))return;
    if(/Download the React DevTools/i.test(clean))return;
    sent++;
    try{parent.postMessage({__gameError:true,message:clean.slice(0,500)},'*');}catch(e){}
  };
  window.onerror=function(m,s,l){report(String(m||'Script error')+(s?' ('+s+':'+l+')':''));};
  window.addEventListener('unhandledrejection',function(e){report('Unhandled promise rejection: '+toSafeMsg(e&&e.reason,'Unhandled rejection'));});
  var origErr=console.error;
  console.error=function(){
    try{
      var args=Array.prototype.slice.call(arguments);
      var msg=args.map(function(a){return toSafeMsg(a,'');}).filter(Boolean).join(' ');
      if(msg&&!/^Warning:/i.test(msg))report('console.error: '+msg);
    }catch(e){}
    if(origErr)return origErr.apply(console,arguments);
  };
  window.addEventListener('load',function(){
    try{parent.postMessage({__previewReady:true},'*');}catch(e){}
    setTimeout(function(){
      var root=document.getElementById('root');
      if(root && !root.innerHTML.trim() && document.querySelectorAll('script').length>1){
        report('App failed to mount into #root (empty #root container).');
      }
    },2500);
  });
})();</script>`;

function injectErrorHook(code: string, appId: string): string {
  const sanitized = preFlightSanitizeHtml(code);
  const withDb = injectEndlockDbIntoHtml(sanitized, appId);
  if (withDb.includes('__gameError')) return withDb;
  if (/<head[^>]*>/i.test(withDb)) {
    return withDb.replace(/<head[^>]*>/i, (m) => `${m}${ERROR_HOOK}`);
  }
  return ERROR_HOOK + withDb;
}

function buildImportMapPreviewHtml(
  rawFiles: VirtualFiles,
  creationType: CreationType,
  appId: string
): string {
  const dbScriptTag = buildEndlockDbBootstrapScript(appId);
  const cleanFiles = sanitizeVirtualFiles(rawFiles, creationType);
  const preparedFiles: VirtualFiles = {};
  const cssChunks: string[] = [];

  for (const [rawPath, content] of Object.entries(cleanFiles)) {
    const cleanPath = normalizeVirtualPath(rawPath);
    if (!cleanPath || /^index\.html?$/i.test(cleanPath)) continue;

    if (/\.css$/i.test(cleanPath)) {
      const cleanCss = stripStyleTagsFromCss(content);
      preparedFiles[cleanPath] = cleanCss;
      if (cleanCss) cssChunks.push(cleanCss);
      continue;
    }

    if (/\.(tsx|jsx)$/i.test(cleanPath)) {
      let nextCode = ensureReactHookImports(
        repairTruncatedTsx(stripIncompleteTrailingLine(content))
      );
      if (/^(src\/)?App\.(tsx?|jsx?)$/i.test(cleanPath)) {
        nextCode = ensureDefaultExportInApp(nextCode);
      }
      preparedFiles[cleanPath] = nextCode;
    } else if (/\.(ts|js)$/i.test(cleanPath)) {
      preparedFiles[cleanPath] = stripIncompleteTrailingLine(content);
    } else {
      preparedFiles[cleanPath] = content;
    }
  }

  const allSource = Object.values(preparedFiles).join('\n');
  if (
    (creationType === 'game' || /\bengineHelpers\b/.test(allSource)) &&
    !preparedFiles['engineHelpers.ts'] &&
    !preparedFiles['src/engineHelpers.ts']
  ) {
    preparedFiles['engineHelpers.ts'] = ENGINE_HELPERS_SOURCE;
  }

  const cssContent = cssChunks.join('\n\n').replace(/<\/style/gi, '<\\/style');
  const defaultBg = creationType === 'game' ? '#0f172a' : '#f8fafc';
  const serializedFiles = JSON.stringify(preparedFiles).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Endlock Preview</title>
    ${dbScriptTag}
    <script>
      (function () {
        var reported = 0;
        function toSafeMsg(err, fallback) {
          if (err && typeof err === 'object' && 'message' in err && err.message) {
            return String(err.message);
          }
          return String(err || fallback || 'Unknown preview error');
        }
        function emitError(raw) {
          var clean = String(raw || '').trim();
          if (!clean || reported >= 3) return;
          if (/cdn\\.tailwindcss\\.com should not be used in production/i.test(clean)) return;
          if (/Download the React DevTools/i.test(clean)) return;
          reported++;
          try {
            window.parent.postMessage({ __gameError: true, message: clean.slice(0, 500) }, '*');
          } catch (e) {}
        }
        window.__ENDLOCK_SAFE_MSG__ = toSafeMsg;
        window.__ENDLOCK_REPORT_ERROR__ = emitError;
        window.addEventListener('error', function (e) {
          var msg = (e && e.error ? toSafeMsg(e.error, e.message) : (e && e.message)) || 'Script error';
          emitError(msg + (e && e.filename ? ' (' + e.filename + ':' + e.lineno + ')' : ''));
        });
        window.addEventListener('unhandledrejection', function (e) {
          emitError('Unhandled promise rejection: ' + toSafeMsg(e && e.reason, 'Unknown rejection'));
        });
        var origErr = console.error;
        console.error = function () {
          try {
            var args = Array.prototype.slice.call(arguments);
            var text = args.map(function (a) { return toSafeMsg(a, ''); }).filter(Boolean).join(' ');
            if (text && !/^Warning:/i.test(text)) {
              emitError('console.error: ' + text);
            }
          } catch (e) {}
          if (origErr) return origErr.apply(console, arguments);
        };
      })();
    </script>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <style>
      html, body, #root {
        margin: 0;
        padding: 0;
        width: 100%;
        min-height: 100%;
        background: ${defaultBg};
      }
      #game-container, canvas {
        margin: 0;
        padding: 0;
        display: block;
      }
      ${creationType === 'game' ? 'html, body, #root, #game-container, canvas { overflow: hidden; width: 100%; height: 100%; }' : ''}
      ${cssContent}
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="application/json" id="__endlock_files__">${serializedFiles}</script>
    <script>
      (function () {
        function showErrorCard(msg) {
          if (window.__ENDLOCK_REPORT_ERROR__) {
            window.__ENDLOCK_REPORT_ERROR__(msg);
          }
          try {
            window.parent.postMessage({ __previewReady: true }, '*');
          } catch (e) {}
        }

        function resolveRelativeFile(fromFile, spec) {
          if (!spec || typeof spec !== 'string') return null;
          if (spec.indexOf('@/') === 0) return spec.slice(2);
          if (spec.indexOf('./') !== 0 && spec.indexOf('../') !== 0) return null;
          var baseParts = String(fromFile || '').split('/');
          baseParts.pop();
          var parts = spec.split('/');
          for (var i = 0; i < parts.length; i++) {
            var seg = parts[i];
            if (!seg || seg === '.') continue;
            if (seg === '..') {
              if (baseParts.length > 0) baseParts.pop();
            } else {
              baseParts.push(seg);
            }
          }
          return baseParts.join('/');
        }

        function addImportAlias(importsMap, cleanPath, blobUrl) {
          var withoutExt = cleanPath.replace(/\\.(tsx?|jsx?)$/i, '');
          importsMap['./' + cleanPath] = blobUrl;
          importsMap['./' + withoutExt] = blobUrl;
          importsMap['@virtual/' + cleanPath] = blobUrl;
          importsMap['@virtual/' + withoutExt] = blobUrl;

          if (/^src\\//i.test(cleanPath)) {
            var stripped = cleanPath.replace(/^src\\//i, '');
            var strippedNoExt = stripped.replace(/\\.(tsx?|jsx?)$/i, '');
            importsMap['./' + stripped] = blobUrl;
            importsMap['./' + strippedNoExt] = blobUrl;
            importsMap['@virtual/' + stripped] = blobUrl;
            importsMap['@virtual/' + strippedNoExt] = blobUrl;
          } else {
            importsMap['./src/' + cleanPath] = blobUrl;
            importsMap['./src/' + withoutExt] = blobUrl;
            importsMap['@virtual/src/' + cleanPath] = blobUrl;
            importsMap['@virtual/src/' + withoutExt] = blobUrl;
          }
        }

        function bootImportMapRunner() {
          try {
            if (!window.Babel) {
              throw new Error('Babel standalone compiler failed to load.');
            }
            var dataEl = document.getElementById('__endlock_files__');
            var files = dataEl ? JSON.parse(dataEl.textContent || '{}') : {};
            var fileKeys = Object.keys(files);
            if (fileKeys.length === 0) {
              throw new Error('No source files found to preview.');
            }

            var imports = {
              'react': 'https://esm.sh/react@18',
              'react-dom': 'https://esm.sh/react-dom@18',
              'react-dom/client': 'https://esm.sh/react-dom@18/client',
              'react/jsx-runtime': 'https://esm.sh/react@18/jsx-runtime',
              'react/jsx-dev-runtime': 'https://esm.sh/react@18/jsx-dev-runtime',
              'lucide-react': 'https://esm.sh/lucide-react?deps=react@18',
              'framer-motion': 'https://esm.sh/framer-motion?deps=react@18,react-dom@18',
              'motion': 'https://esm.sh/motion?deps=react@18,react-dom@18',
              'motion/react': 'https://esm.sh/motion/react?deps=react@18,react-dom@18',
              'recharts': 'https://esm.sh/recharts?deps=react@18,react-dom@18',
              'zustand': 'https://esm.sh/zustand?deps=react@18',
              '@tanstack/react-table': 'https://esm.sh/@tanstack/react-table?deps=react@18',
              'date-fns': 'https://esm.sh/date-fns',
              'canvas-confetti': 'https://esm.sh/canvas-confetti',
              'three': 'https://esm.sh/three',
              'three-stdlib': 'https://esm.sh/three-stdlib?deps=three',
              'phaser': 'https://esm.sh/phaser',
              'howler': 'https://esm.sh/howler',
              'peerjs': 'https://esm.sh/peerjs',
              '@dimforge/rapier3d-compat': 'https://esm.sh/@dimforge/rapier3d-compat',
              'chart.js': 'https://esm.sh/chart.js',
              'chart.js/auto': 'https://esm.sh/chart.js/auto'
            };

            // Pre-register CSS modules as empty JS Blob modules so import './styles.css' resolves natively
            var knownSpecifiers = {};
            for (var i = 0; i < fileKeys.length; i++) {
              var k = fileKeys[i];
              var noExt = k.replace(/\\.(tsx?|jsx?)$/i, '');
              knownSpecifiers['@virtual/' + k] = true;
              knownSpecifiers['@virtual/' + noExt] = true;
              if (/^src\\//i.test(k)) {
                knownSpecifiers['@virtual/' + k.replace(/^src\\//i, '')] = true;
                knownSpecifiers['@virtual/' + noExt.replace(/^src\\//i, '')] = true;
              } else {
                knownSpecifiers['@virtual/src/' + k] = true;
                knownSpecifiers['@virtual/src/' + noExt] = true;
              }
            }

            var entryKey = null;
            for (var j = 0; j < fileKeys.length; j++) {
              var fp = fileKeys[j];
              if (/\\.css$/i.test(fp)) {
                var cssBlobUrl = URL.createObjectURL(
                  new Blob(['export default "";'], { type: 'text/javascript' })
                );
                addImportAlias(imports, fp, cssBlobUrl);
                continue;
              }
              if (/\\.(tsx?|jsx?)$/i.test(fp)) {
                if (/^(src\\/)?App\\.(tsx?|jsx?)$/i.test(fp)) {
                  entryKey = fp;
                } else if (!entryKey && /\\.(tsx|jsx)$/i.test(fp)) {
                  entryKey = fp;
                }

                var resolvePlugin = function () {
                  function rewriteNode(path) {
                    if (!path || !path.node || !path.node.source || typeof path.node.source.value !== 'string') return;
                    var resolved = resolveRelativeFile(fp, path.node.source.value);
                    if (resolved && knownSpecifiers['@virtual/' + resolved]) {
                      path.node.source.value = '@virtual/' + resolved;
                    }
                  }
                  return {
                    visitor: {
                      ImportDeclaration: rewriteNode,
                      ExportNamedDeclaration: rewriteNode,
                      ExportAllDeclaration: rewriteNode
                    }
                  };
                };

                var compiledJs = window.Babel.transform(files[fp], {
                  presets: [['react', { runtime: 'automatic' }], 'typescript'],
                  plugins: [resolvePlugin],
                  filename: fp
                }).code;

                var blobUrl = URL.createObjectURL(
                  new Blob([compiledJs], { type: 'text/javascript' })
                );
                addImportAlias(imports, fp, blobUrl);
              }
            }

            if (entryKey && imports['./' + entryKey] && !imports['./App.tsx']) {
              imports['./App.tsx'] = imports['./' + entryKey];
              imports['./App'] = imports['./' + entryKey];
            }

            if (!imports['./App.tsx']) {
              throw new Error('App.tsx entry module was not found.');
            }

            // Inject <script type="importmap"> synchronously before mounting module script
            var importMapScript = document.createElement('script');
            importMapScript.type = 'importmap';
            importMapScript.textContent = JSON.stringify({ imports: imports });
            document.head.appendChild(importMapScript);

            // Transpile mount JSX cleanly and mount inside native <script type="module">
            var mountTsx = [
              "import React from 'react';",
              "import { createRoot } from 'react-dom/client';",
              "import App from './App.tsx';",
              "class PreviewErrorBoundary extends React.Component {",
              "  constructor(props) { super(props); this.state = { errorMessage: null }; }",
              "  static getDerivedStateFromError(error) {",
              "    var msg = (error && typeof error === 'object' && 'message' in error && error.message) ? String(error.message) : String(error || 'Render error');",
              "    return { errorMessage: msg };",
              "  }",
              "  componentDidCatch(error) {",
              "    var msg = (error && typeof error === 'object' && 'message' in error && error.message) ? String(error.message) : String(error || 'Render error');",
              "    if (window.__ENDLOCK_REPORT_ERROR__) window.__ENDLOCK_REPORT_ERROR__(msg);",
              "  }",
              "  render() {",
              "    if (this.state.errorMessage) {",
              "      return null;",
              "    }",
              "    return this.props.children;",
              "  }",
              "}",
              "window.__GAME_WIDTH__ = window.innerWidth > 0 ? window.innerWidth : 800;",
              "window.__GAME_HEIGHT__ = window.innerHeight > 0 ? window.innerHeight : 600;",
              "window.__ENDLOCK_MOUNTED__ = true;",
              "createRoot(document.getElementById('root')).render(<PreviewErrorBoundary><App /></PreviewErrorBoundary>);",
              "try { window.parent.postMessage({ __previewReady: true }, '*'); } catch (e) {}"
            ].join('\\n');

            var compiledMountJs = window.Babel.transform(mountTsx, {
              presets: [['react', { runtime: 'automatic' }]],
              filename: 'mount.tsx'
            }).code;

            var mountScript = document.createElement('script');
            mountScript.type = 'module';
            mountScript.textContent = compiledMountJs;
            mountScript.addEventListener('error', function () {
              showErrorCard('Failed to load or evaluate ES module bundle.');
            });
            document.body.appendChild(mountScript);
          } catch (err) {
            var toSafeMsg = window.__ENDLOCK_SAFE_MSG__ || function (e, fb) {
              return (e && typeof e === 'object' && 'message' in e && e.message) ? String(e.message) : String(e || fb || 'Unknown preview error');
            };
            showErrorCard(toSafeMsg(err, 'Unknown preview error'));
          }
        }

        if (document.readyState === 'loading') {
          window.addEventListener('DOMContentLoaded', bootImportMapRunner);
        } else {
          bootImportMapRunner();
        }
      })();
    </script>
  </body>
</html>`;
}

export function PreviewFrame({
  code,
  files,
  loading,
  hasGenerated,
  creationType,
  onPublish,
  onRetry,
  hasError,
  prompt,
  projectId,
  onFilesRepaired,
  onAutoHealLog,
}: PreviewFrameProps) {
  const { t } = useLanguage();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const isGame = creationType === 'game';
  const resolvedAppId = useMemo(
    () => sanitizeEndlockAppId(projectId, prompt || (isGame ? 'endlock-game' : 'endlock-app')),
    [projectId, prompt, isGame]
  );
  const [autoFixing, setAutoFixing] = useState(false);
  const [fixedCode, setFixedCode] = useState<string | null>(null);
  const [fixedFiles, setFixedFiles] = useState<VirtualFiles | null>(null);
  const [isIframeRendering, setIsIframeRendering] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);
  const [copiedLiveLink, setCopiedLiveLink] = useState(false);
  const fixAttemptsRef = useRef(0);
  const revealTimerRef = useRef<number | null>(null);
  const codeRef = useRef('');
  const filesRef = useRef<VirtualFiles | undefined>(undefined);
  const onFilesRepairedRef = useRef(onFilesRepaired);
  onFilesRepairedRef.current = onFilesRepaired;
  const onAutoHealLogRef = useRef(onAutoHealLog);
  onAutoHealLogRef.current = onAutoHealLog;

  const sanitizedIncomingFiles = useMemo(() => {
    if (files && Object.keys(files).length > 0) {
      const hasAnyDiffMarker = Object.values(files).some(v => containsDiffMarkers(v));
      if (hasAnyDiffMarker) return undefined;
      if (!hasCodeFiles(files) && files['index.html'] && !isCompleteHtmlDocument(files['index.html'])) {
        return undefined;
      }
      const nextSanitized = sanitizeVirtualFiles(files, creationType);
      if (nextSanitized['index.html']) {
        nextSanitized['index.html'] = preFlightSanitizeHtml(nextSanitized['index.html']);
      }
      return nextSanitized;
    }
    if (code && code.trim()) {
      if (!isCompleteHtmlDocument(code)) return undefined;
      return sanitizeVirtualFiles({ 'index.html': preFlightSanitizeHtml(code) }, creationType);
    }
    return undefined;
  }, [files, code, creationType]);

  const activeFiles = fixedFiles ?? sanitizedIncomingFiles;

  const bundledSource = useMemo(() => {
    if (sanitizedIncomingFiles && Object.keys(sanitizedIncomingFiles).length > 0) {
      return hasCodeFiles(sanitizedIncomingFiles)
        ? buildImportMapPreviewHtml(sanitizedIncomingFiles, creationType, resolvedAppId)
        : preFlightSanitizeHtml(bundleVirtualFiles(sanitizedIncomingFiles, creationType));
    }
    if (code && isCompleteHtmlDocument(code)) {
      return preFlightSanitizeHtml(code);
    }
    return '';
  }, [sanitizedIncomingFiles, code, creationType, resolvedAppId]);

  const displayedCode = useMemo(() => {
    if (fixedCode && (!fixedFiles || !hasCodeFiles(fixedFiles))) {
      if (!isCompleteHtmlDocument(fixedCode)) return bundledSource;
      return preFlightSanitizeHtml(fixedCode);
    }
    if (fixedFiles && Object.keys(fixedFiles).length > 0) {
      if (Object.values(fixedFiles).some(v => containsDiffMarkers(v))) {
        return bundledSource;
      }
      return hasCodeFiles(fixedFiles)
        ? buildImportMapPreviewHtml(fixedFiles, creationType, resolvedAppId)
        : preFlightSanitizeHtml(bundleVirtualFiles(fixedFiles, creationType));
    }
    return bundledSource;
  }, [fixedCode, fixedFiles, bundledSource, creationType, resolvedAppId]);

  const srcDocHtml = useMemo(() => {
    if (!displayedCode || containsDiffMarkers(displayedCode)) return '';
    if (hasCodeFiles(activeFiles)) {
      return displayedCode;
    }
    if (!isCompleteHtmlDocument(displayedCode)) return '';
    return injectErrorHook(displayedCode, resolvedAppId);
  }, [displayedCode, activeFiles, resolvedAppId]);

  const clearRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  const scheduleReveal = useCallback(
    (delayMs = 180) => {
      clearRevealTimer();
      revealTimerRef.current = window.setTimeout(() => {
        revealTimerRef.current = null;
        setIsIframeRendering(false);
      }, delayMs);
    },
    [clearRevealTimer]
  );

  useEffect(() => {
    codeRef.current = bundledSource;
    filesRef.current = sanitizedIncomingFiles;
    setFixedCode(null);
    setFixedFiles(null);
    fixAttemptsRef.current = 0;
  }, [bundledSource, sanitizedIncomingFiles]);

  useEffect(() => {
    clearRevealTimer();
    if (!srcDocHtml || loading || hasError) {
      setIsIframeRendering(false);
      return;
    }
    setIsIframeRendering(true);
    const safetyTimer = window.setTimeout(() => {
      setIsIframeRendering(false);
    }, 1800);
    return () => {
      clearRevealTimer();
      window.clearTimeout(safetyTimer);
    };
  }, [srcDocHtml, loading, hasError, clearRevealTimer]);

  const handleIframeLoad = useCallback(() => {
    scheduleReveal(180);
    if (iframeRef.current) {
      iframeRef.current.focus();
    }
  }, [scheduleReveal]);

  const handleRuntimeError = useCallback(
    async (rawMessage: unknown) => {
      const safeMessage = String(rawMessage || 'Unknown runtime error').trim();
      if (!safeMessage || autoFixing || fixAttemptsRef.current >= 2) return;
      const src = codeRef.current;
      const currentFiles = filesRef.current;
      if (!src && (!currentFiles || Object.keys(currentFiles).length === 0)) return;

      clearRevealTimer();
      fixAttemptsRef.current += 1;
      setAutoFixing(true);
      onAutoHealLogRef.current?.({
        phase: 'detect',
        message: `Auto-heal attempt ${fixAttemptsRef.current}/2: ${safeMessage.slice(0, 180)}`,
      });

      const result = await repairGameError(
        src,
        safeMessage,
        undefined,
        currentFiles,
        creationType
      );

      if (result.files) {
        const cleanRepaired = sanitizeVirtualFiles(result.files, creationType);
        if (cleanRepaired['index.html']) {
          cleanRepaired['index.html'] = preFlightSanitizeHtml(cleanRepaired['index.html']);
        }
        const repairedHasDiff = Object.values(cleanRepaired).some(v => containsDiffMarkers(v));
        const nextBundle = hasCodeFiles(cleanRepaired)
          ? buildImportMapPreviewHtml(cleanRepaired, creationType, resolvedAppId)
          : preFlightSanitizeHtml(result.code || bundleVirtualFiles(cleanRepaired, creationType));
        const isHtmlResultValid =
          hasCodeFiles(cleanRepaired) || isCompleteHtmlDocument(nextBundle);
        if (!repairedHasDiff && isHtmlResultValid) {
          const changedFiles = Object.keys(cleanRepaired).filter(
            fp => cleanRepaired[fp] !== currentFiles?.[fp]
          );
          const healedFiles = changedFiles.length > 0 ? changedFiles : Object.keys(cleanRepaired);
          setIsIframeRendering(true);
          setFixedFiles(cleanRepaired);
          setFixedCode(nextBundle);
          filesRef.current = cleanRepaired;
          codeRef.current = nextBundle;
          onFilesRepairedRef.current?.(cleanRepaired, nextBundle);
          onAutoHealLogRef.current?.({
            phase: 'fixed',
            message: `Auto-healed preview error (${healedFiles.length} file${healedFiles.length === 1 ? '' : 's'} patched).`,
            files: healedFiles,
          });
        } else {
          onAutoHealLogRef.current?.({
            phase: 'failed',
            message: 'Auto-heal returned incomplete output; kept existing preview.',
          });
        }
      } else if (result.code && isCompleteHtmlDocument(result.code)) {
        const cleanHtml = preFlightSanitizeHtml(sanitizeHtmlPreview(result.code));
        if (isCompleteHtmlDocument(cleanHtml)) {
          const nextFiles: VirtualFiles = { 'index.html': cleanHtml };
          setIsIframeRendering(true);
          setFixedCode(cleanHtml);
          codeRef.current = cleanHtml;
          onFilesRepairedRef.current?.(nextFiles, cleanHtml);
          onAutoHealLogRef.current?.({
            phase: 'fixed',
            message: 'Auto-healed preview runtime error in index.html.',
            files: ['index.html'],
          });
        } else {
          onAutoHealLogRef.current?.({
            phase: 'failed',
            message: 'Auto-heal returned incomplete HTML; kept existing preview.',
          });
        }
      } else {
        onAutoHealLogRef.current?.({
          phase: 'failed',
          message: result.error || 'Auto-heal could not resolve the preview error automatically.',
        });
      }
      setAutoFixing(false);
    },
    [autoFixing, creationType, clearRevealTimer, resolvedAppId]
  );

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!e.data || typeof e.data !== 'object') return;
      const payload = e.data as { __previewReady?: boolean; __gameError?: boolean; message?: unknown };
      if (payload.__previewReady) {
        scheduleReveal(150);
      }
      if (payload.__gameError) {
        clearRevealTimer();
        handleRuntimeError(payload.message ?? 'Unknown runtime error');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [handleRuntimeError, scheduleReveal, clearRevealTimer]);

  useEffect(() => {
    if (!showExportMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowExportMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showExportMenu]);

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadHtml = () => {
    if (!displayedCode) return;
    setShowExportMenu(false);
    const projectSlug = slugify(prompt || (isGame ? 'endlock-game' : 'endlock-app'));
    const blob = new Blob([displayedCode], { type: 'text/html' });
    triggerBlobDownload(blob, `${projectSlug}.html`);
  };

  const handleDownloadZip = async () => {
    if (exportingZip) return;
    setShowExportMenu(false);
    setExportingZip(true);
    try {
      const projectSlug = slugify(prompt || (isGame ? 'endlock-game' : 'endlock-app'));
      const zipBlob = await buildProjectZipBlob(
        activeFiles,
        displayedCode,
        creationType,
        projectSlug
      );
      triggerBlobDownload(zipBlob, `${projectSlug}.zip`);
    } finally {
      setExportingZip(false);
    }
  };

  const handleCopyLiveLink = async () => {
    if (!displayedCode && (!activeFiles || Object.keys(activeFiles).length === 0)) return;
    try {
      const shareUrl = await buildLiveAppShareUrl({
        appId: resolvedAppId,
        title: prompt || (isGame ? 'Endlock Game' : 'Endlock App'),
        creationType,
        prompt,
        code: displayedCode,
        files: activeFiles,
      });
      const ok = await copyTextToClipboard(shareUrl);
      if (ok) {
        setCopiedLiveLink(true);
        setTimeout(() => setCopiedLiveLink(false), 2500);
      }
    } catch {
      // clipboard unavailable
    }
  };

  const hasRenderableProject = Boolean(srcDocHtml);

  return (
    <div className="relative flex h-full w-full flex-col">
      {/* Browser chrome bar */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] bg-white px-4 py-3">
        <div className="flex gap-1.5">
          <div className="h-3 w-3 rounded-full bg-red-400" />
          <div className="h-3 w-3 rounded-full bg-amber-400" />
          <div className="h-3 w-3 rounded-full bg-emerald-400" />
        </div>
        <div className="ml-3 flex items-center gap-2 text-xs text-slate-500">
          <Monitor size={14} />
          <span>{t.preview.localhostPreview}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
              isGame ? 'bg-cyan-500/10 text-cyan-700' : 'bg-emerald-500/10 text-emerald-600'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${isGame ? 'bg-cyan-500' : 'bg-emerald-500'}`}
            />
            {isGame ? t.preview.liveGamePreview : t.preview.liveAppPreview}
          </span>
        </div>
      </div>

      {/* Preview area */}
      <div className="relative flex-1 overflow-hidden bg-[#f8fafc]">
        {loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-4">
            <div className="relative">
              <div
                className={`absolute inset-0 animate-ping rounded-full ${
                  isGame ? 'bg-cyan-500/20' : 'bg-emerald-500/20'
                }`}
              />
              <div
                className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-indigo-50 to-cyan-50 ring-1 ring-indigo-200"
              >
                <Loader2
                  size={32}
                  className="animate-spin text-indigo-600"
                />
              </div>
            </div>
            <p className="text-sm font-semibold text-slate-700">
              {isGame ? t.preview.generatingGame : t.preview.generatingApp}
            </p>
            <p className="text-xs text-slate-500">{t.preview.mayTakeSeconds}</p>
          </div>
        ) : hasError ? (
          <div className="flex h-full flex-col items-center justify-center gap-6">
            <div className="relative">
              <div className="absolute inset-0 animate-pulse rounded-3xl bg-red-500/10 blur-2xl" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-red-200 bg-red-50">
                <AlertCircle size={36} className="text-red-500" />
              </div>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-slate-800">{t.error.somethingWrong}</p>
              <p className="mt-1 text-sm text-slate-500">{t.preview.mayTakeSeconds}</p>
            </div>
            <button
              onClick={onRetry}
              className="group flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-105"
            >
              <RotateCcw size={16} className="transition-transform group-hover:rotate-180" />
              Retry
            </button>
          </div>
        ) : srcDocHtml ? (
          <div className="relative h-full w-full">
            {(isIframeRendering || autoFixing) && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3.5 bg-slate-50/95 backdrop-blur-xs">
                <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-indigo-50 to-cyan-50 ring-1 ring-indigo-200 shadow-sm">
                  <Loader2 size={28} className="animate-spin text-indigo-600" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  Optimizing Preview...
                </p>
              </div>
            )}
            <iframe
              ref={iframeRef}
              title={isGame ? t.preview.liveGamePreview : t.preview.liveAppPreview}
              className={`h-full min-h-[500px] w-full border-0 outline-none transition-opacity duration-200 ${
                isGame ? 'bg-[#0f172a]' : 'bg-[#f8fafc]'
              } ${isIframeRendering || autoFixing ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
              tabIndex={0}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-pointer-lock"
              srcDoc={srcDocHtml}
              onLoad={handleIframeLoad}
            />
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-5">
            <div className="relative">
              <div className="absolute inset-0 animate-pulse rounded-3xl bg-indigo-500/10 blur-2xl" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-slate-200 bg-white shadow-sm">
                {isGame ? (
                  <Gamepad2 size={34} className="text-indigo-500" />
                ) : (
                  <Smartphone size={34} className="text-indigo-500" />
                )}
              </div>
            </div>
            <div className="text-center">
              <p className="text-base font-bold text-slate-800">
                {hasGenerated
                  ? isGame
                    ? t.preview.gameWillAppear
                    : t.preview.appWillAppear
                  : isGame
                  ? t.preview.liveGamePreview
                  : t.preview.liveAppPreview}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {hasGenerated
                  ? isGame
                    ? t.preview.describeGameToStart
                    : t.preview.describeAppToStart
                  : isGame
                  ? t.preview.describeGameLeft
                  : t.preview.describeAppLeft}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Action bar — only shown after successful generation */}
      {hasGenerated && hasRenderableProject && !loading && !hasError && (
        <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] bg-white px-4 py-3">
          <p className="hidden text-xs text-slate-500 sm:block">
            {isGame ? t.preview.happyWithGame : t.preview.happyWithApp} {t.preview.shareOrSave}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu(s => !s)}
                disabled={exportingZip}
                className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition-all hover:border-slate-300 hover:text-slate-900 disabled:opacity-50"
              >
                {exportingZip ? (
                  <Loader2 size={16} className="animate-spin text-indigo-600" />
                ) : (
                  <Download size={16} />
                )}
                <span className="hidden sm:inline">{t.preview.saveToDevice}</span>
                <span className="sm:hidden">{t.preview.save}</span>
                <ChevronDown
                  size={14}
                  className={`text-slate-400 transition-transform ${showExportMenu ? 'rotate-180' : ''}`}
                />
              </button>

              {showExportMenu && (
                <div className="absolute bottom-full right-0 z-30 mb-2 w-64 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-xl shadow-slate-900/10">
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-indigo-50/80"
                  >
                    <FileArchive size={16} className="mt-0.5 shrink-0 text-indigo-600" />
                    <div>
                      <div className="text-xs font-semibold text-slate-800">
                        Project Source (.zip)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        index.html, styles.css &amp; app.js / project files
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadHtml}
                    disabled={!displayedCode}
                    className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-cyan-50/80 disabled:opacity-40"
                  >
                    <FileCode2 size={16} className="mt-0.5 shrink-0 text-cyan-600" />
                    <div>
                      <div className="text-xs font-semibold text-slate-800">
                        Standalone Playable (.html)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Single self-contained offline HTML file
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleCopyLiveLink}
              className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all ${
                copiedLiveLink
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100/70'
              }`}
            >
              {copiedLiveLink ? <Check size={15} /> : <Link2 size={15} />}
              <span>{copiedLiveLink ? 'Copied!' : 'Copy Live App Link'}</span>
            </button>
            <button
              onClick={onPublish}
              className="group flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:scale-[1.03] hover:shadow-lg hover:shadow-indigo-500/30"
            >
              <Rocket size={16} className="transition-transform group-hover:translate-x-0.5" />
              {isGame ? t.preview.publishToArcade : t.preview.publishToAppStore}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
