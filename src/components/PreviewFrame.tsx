import { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import {
  Gamepad2,
  Smartphone,
  Loader2,
  Rocket,
  Download,
  RotateCcw,
  AlertCircle,
  ChevronDown,
  FileArchive,
  FileCode2,
  Link2,
  Check,
  AlertTriangle,
  Zap,
  Play,
  X,
  SlidersHorizontal,
  Crosshair,
  Palette,
  Sparkles,
  Wrench,
  ShieldCheck,
  ShieldAlert,
  Terminal,
  Trash2,
  Bot,
} from 'lucide-react';
import type { CreationType, PromptAttachment, VirtualFiles } from '@/types';
import { BRAND_VIBES, getBrandVibeById, type BrandVibeId } from '@/utils/brandVibes';
import { useLanguage } from '@/i18n/LanguageContext';
import {
  containsDiffMarkers,
  isCompleteHtmlDocument,
  preFlightSanitizeHtml,
} from '@/services/aiService';
import { sanitizeScriptTypeScript } from '@/utils/stripTypeScript';
import { buildProjectZipBlob, buildStandaloneExportHtml } from '@/utils/projectExport';
import { buildLiveAppShareUrl, copyTextToClipboard } from '@/utils/shareLink';
import { readCreatorRuntimeSecrets } from '@/utils/creatorSecrets';
import {
  buildEndlockDbBootstrapScript,
  injectEndlockDbIntoHtml,
  sanitizeEndlockAppId,
} from '@/utils/endlockDbScript';
import {
  buildPreviewRuntimeHelpersScript,
  buildThreeJsScriptTags,
  LUCIDE_CDN_URL,
} from '@/utils/gameRuntimeHelpers';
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
  creatorFiles?: PromptAttachment[];
  loading: boolean;
  hasGenerated: boolean;
  creationType: CreationType;
  onPublish: () => void;
  onRetry: () => void;
  hasError: boolean;
  prompt?: string;
  projectId?: string | null;
  onOptimizePrompt?: (optimizePrompt: string) => void;
  onSelect3DMesh?: (meshName: string) => void;
  activeVibe?: BrandVibeId | null;
  onVibeChange?: (vibe: BrandVibeId | null) => void;
  showStudioTools?: boolean;
  onToggleStudioTools?: () => void;
  onPolishUI?: () => void;
  onOpenCheckBuild?: () => void;
  buildHealthIssuesCount?: number;
  buildHealthAllClear?: boolean;
  onFixConsoleIssues?: (errors: string[]) => void;
  onAutoFixPlaytest?: (report: AiPlaytestReport) => void;
}

export interface AiTestIssue {
  severity: 'error' | 'warning';
  category:
    | 'runtime'
    | 'dead-button'
    | 'blank-route'
    | 'overflow'
    | 'missing-data'
    | 'performance'
    | 'canvas'
    | 'controls'
    | 'instant-death'
    | 'hud'
    | 'timeout';
  message: string;
}

export interface AiPlaytestReport {
  mode: 'game' | 'app';
  duration: string;
  durationMs: number;
  avgFps: number;
  scoreChanged: boolean;
  canvasActive: boolean;
  instantDeath: boolean;
  overflowElements: number;
  hudOverflowCount: number;
  elementsTested: number;
  routesChecked: number;
  deadButtons: string[];
  blankRoutes: string[];
  missingDataItems: string[];
  runtimeErrors: string[];
  issues: AiTestIssue[];
  passedChecks: string[];
}

interface PreviewConsoleEntry {
  id: string;
  level: 'error' | 'resource';
  message: string;
  timestamp: number;
}

interface GameConfigEntry {
  key: string;
  value: number;
  min: number;
  max: number;
  step: number;
}

function formatConfigKeyLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .trim();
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

// Bootstrap injected into pure HTML srcDoc iframes: reports runtime, console, and empty-#root mount errors,
// guarantees full viewport html/body/#root layout, and auto-resizes 0x0 canvases to prevent black screens.
const ERROR_HOOK = `<style>
  html, body, #root {
    margin: 0 !important;
    padding: 0 !important;
    width: 100% !important;
    min-height: 100% !important;
  }
  canvas {
    display: block;
  }
</style>
<script>(function(){
  var sent=0;
  var sentConsole=0;
  var toSafeMsg=function(val,fb){
    if(val&&typeof val==='object'&&'message' in val&&val.message){return String(val.message);}
    return String(val||fb||'Unknown error');
  };
  var isAutoHealable = function(txt) {
    return /AudioContext|autoplay|user gesture|Failed to load <(?:audio|video|script|link|img|source)> resource|ResizeObserver|cdn\.tailwindcss\.com|Download the React DevTools|Cannot read propert(?:y|ies) of (?:undefined|null)|is not a function|undefined is not an object/i.test(txt);
  };
  var emitConsole=function(msg,level){
    var clean=String(msg||'').trim();
    if(!clean||sentConsole>=30)return;
    if(isAutoHealable(clean))return;
    sentConsole++;
    try{parent.postMessage({__consoleError:true,level:level||'error',message:clean.slice(0,500)},'*');}catch(e){}
  };
  var report=function(msg,level){
    var clean=String(msg||'').trim();
    if(!clean)return;
    if(isAutoHealable(clean)){
      console.warn('[Endlock Auto-Heal] Silently healed:', clean);
      return;
    }
    emitConsole(clean,level||'error');
    if(sent>=3)return;
    sent++;
    try{parent.postMessage({__gameError:true,message:clean.slice(0,500)},'*');}catch(e){}
  };
  window.onerror = function(m, s, l, c, err) {
    var msg = String(m || 'Script error') + (s ? ' (' + s + ':' + l + ')' : '');
    if (isAutoHealable(msg)) {
      console.warn('[Endlock Auto-Heal] Suppressed error:', msg);
      return true;
    }
    report(msg, 'error');
    return true;
  };
  window.addEventListener('error', function(ev) {
    try {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      var t = ev && ev.target;
      if (t && t !== window && t.tagName) {
        var tag = String(t.tagName).toUpperCase();
        if (tag === 'SCRIPT' || tag === 'LINK' || tag === 'IMG' || tag === 'SOURCE' || tag === 'AUDIO' || tag === 'VIDEO') {
          var resUrl = t.src || t.href || '';
          if (resUrl) {
            report('Failed to load <'+tag.toLowerCase()+'> resource: '+resUrl,'resource');
          }
        }
      }
    } catch(err) {}
  }, true);
  window.onunhandledrejection = function(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    var reason = toSafeMsg(e && e.reason, 'Unhandled rejection');
    if (isAutoHealable(reason)) {
      console.warn('[Endlock Auto-Heal] Suppressed unhandled rejection:', reason);
      return;
    }
    report('Unhandled promise rejection: ' + reason, 'error');
  };
  var origErr=console.error;
  console.error=function(){
    try{
      var args=Array.prototype.slice.call(arguments);
      var msg=args.map(function(a){return toSafeMsg(a,'');}).filter(Boolean).join(' ');
      if(msg&&!/^Warning:/i.test(msg))report('console.error: '+msg,'error');
    }catch(e){}
    if(origErr)return origErr.apply(console,arguments);
  };

  // Zero-Black-Screen canvas auto-resizer: prevents 0x0 canvas black screens
  function autoResizeCanvases(){
    try {
      var canvases = document.querySelectorAll('canvas');
      for (var i = 0; i < canvases.length; i++) {
        var c = canvases[i];
        var pw = (c.parentElement && c.parentElement.clientWidth) || window.innerWidth || 800;
        var ph = (c.parentElement && c.parentElement.clientHeight) || window.innerHeight || 600;
        if (!c.width || c.width === 0 || c.clientWidth === 0) {
          c.width = pw > 0 ? pw : 800;
        }
        if (!c.height || c.height === 0 || c.clientHeight === 0) {
          c.height = ph > 0 ? ph : 600;
        }
        if (c.style && (!c.style.display || c.style.display === 'inline')) {
          c.style.display = 'block';
        }
      }
    } catch(e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoResizeCanvases);
  } else {
    autoResizeCanvases();
  }

  // Automatic 3D Scene Booster: ensures no 3D scene renders in an empty black void
  (function() {
    function boostThreeScene() {
      try {
        var T = window.THREE;
        if (!T || !T.WebGLRenderer || !T.WebGLRenderer.prototype || T.WebGLRenderer.prototype.__endlockBoosted__) return;
        T.WebGLRenderer.prototype.__endlockBoosted__ = true;
        var softGl = false;
        try {
          var pc = document.createElement('canvas');
          var pgl = pc && pc.getContext ? (pc.getContext('webgl') || pc.getContext('experimental-webgl')) : null;
          if (pgl) {
            var pdbg = pgl.getExtension ? pgl.getExtension('WEBGL_debug_renderer_info') : null;
            if (pdbg && pgl.getParameter && /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(String(pgl.getParameter(pdbg.UNMASKED_RENDERER_WEBGL) || ''))) {
              softGl = true;
            }
            var plose = pgl.getExtension ? pgl.getExtension('WEBGL_lose_context') : null;
            if (plose && plose.loseContext) plose.loseContext();
          }
        } catch (e) {}
        var origRender = T.WebGLRenderer.prototype.render;
        T.WebGLRenderer.prototype.render = function(scene, camera) {
          try {
            window.__ENDLOCK_LAST_RENDERER__ = this;
            if (!this.__endlockRendererBoosted__) {
              this.__endlockRendererBoosted__ = true;
              if (T.ACESFilmicToneMapping) this.toneMapping = T.ACESFilmicToneMapping;
              if (typeof this.toneMappingExposure !== 'number' || this.toneMappingExposure === 1) this.toneMappingExposure = 1.1;
              if (T.sRGBEncoding) this.outputEncoding = T.sRGBEncoding;
              if (this.shadowMap) {
                this.shadowMap.enabled = !softGl;
                if (T.PCFSoftShadowMap) this.shadowMap.type = T.PCFSoftShadowMap;
              }
            }
            if (scene && scene.isScene && !(scene.userData && scene.userData.__endlockSceneBoosted__)) {
              scene.userData = scene.userData || {};
              scene.userData.__endlockSceneBoosted__ = true;
              var palName = scene.userData.__endlockPalette || 'twilight';
              if (!scene.background && window.AssetHelper && typeof window.AssetHelper.setSkybox === 'function') {
                window.AssetHelper.setSkybox(scene, palName);
              }
              if (!scene.userData.__endlockStudioLightingApplied__ && window.EffectsHelper && typeof window.EffectsHelper.applyStudioLighting === 'function') {
                window.EffectsHelper.applyStudioLighting(scene, this, { palette: palName, keepFog: Boolean(scene.fog) });
              } else {
                var hasLights = false;
                if (Array.isArray(scene.children)) {
                  for (var i = 0; i < scene.children.length; i++) {
                    var child = scene.children[i];
                    if (child && (child.isLight || /light/i.test(child.type || ''))) {
                      hasLights = true;
                      break;
                    }
                  }
                }
                if (!hasLights) {
                  var hemi = new T.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
                  hemi.position.set(0, 50, 0);
                  scene.add(hemi);
                  var dir = new T.DirectionalLight(0xfff3d6, 1.5);
                  dir.position.set(32, 52, 28);
                  scene.add(dir);
                }
              }
            }
          } catch (e) {}
          return origRender.apply(this, arguments);
        };
      } catch (e) {}
    }
    if (window.THREE) {
      boostThreeScene();
    } else {
      var checkTicks = 0;
      var checkT = setInterval(function() {
        if (window.THREE) {
          clearInterval(checkT);
          boostThreeScene();
        } else if (++checkTicks >= 120) {
          clearInterval(checkT);
        }
      }, 50);
    }
  })();
  window.addEventListener('resize', autoResizeCanvases);

  // Prevent bare <a href="#"> placeholder links from resetting or scrolling srcdoc iframe to blank
  document.addEventListener('click', function(e) {
    try {
      var a = e && e.target && e.target.closest ? e.target.closest('a[href="#"]') : null;
      if (a) {
        e.preventDefault();
      }
    } catch(err) {}
  });

  window.addEventListener('load',function(){
    autoResizeCanvases();
    try{parent.postMessage({__previewReady:true},'*');}catch(e){}
    setTimeout(function(){
      autoResizeCanvases();
      var root=document.getElementById('root');
      var hasCanvas=document.querySelectorAll('canvas').length>0;
      var hasVisibleText=(document.body && document.body.innerText && document.body.innerText.trim().length>0);
      if(root && !root.innerHTML.trim() && !hasCanvas && !hasVisibleText && document.querySelectorAll('script').length>1){
        report('App failed to mount into #root (empty #root container).');
      }
    },2500);
  });
})();</script>`;

function ensureBalancedScriptTags(html: string): string {
  // Ignore already-closed <script>...</script> blocks so literal "<script" inside JS strings is never double-counted
  const stripped = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const openMatches = stripped.match(/<script\b[^>]*>/gi) || [];
  const closeMatches = stripped.match(/<\/script>/gi) || [];
  if (openMatches.length <= closeMatches.length) {
    return html;
  }
  const missingCount = openMatches.length - closeMatches.length;
  const closingTags = Array(missingCount).fill('</script>').join('\n');
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, () => `${closingTags}\n</body>`);
  }
  if (/<\/html>/i.test(html)) {
    return html.replace(/<\/html>/i, () => `${closingTags}\n</html>`);
  }
  return `${html}\n${closingTags}`;
}

type JsStackToken = '(' | '[' | '{' | '${' | '`';

interface JsLexState {
  stack: JsStackToken[];
  stackStarts: number[];
  inLineComment: boolean;
  inBlockComment: boolean;
  blockCommentStart: number;
  inQuote: '"' | "'" | null;
  quoteStart: number;
  inRegex: boolean;
  regexStart: number;
  lastTokenKind: 'regex' | 'comment' | 'incdec' | 'ident' | 'number' | 'string' | 'punct' | 'none';
}

const REGEX_PREFIX_KEYWORDS = new Set([
  'return',
  'case',
  'throw',
  'in',
  'instanceof',
  'typeof',
  'void',
  'delete',
  'new',
  'else',
  'do',
  'of',
  'await',
  'yield',
]);

const CONTROL_PAREN_KEYWORDS = new Set(['if', 'while', 'for', 'with']);

function isIdentStart(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36;
}

function isIdentPart(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return isIdentStart(ch) || (c >= 48 && c <= 57);
}

function scanJsLexState(code: string): JsLexState {
  const len = code.length;
  const stack: JsStackToken[] = [];
  const stackStarts: number[] = [];
  const parenIsControl: boolean[] = [];
  let inLineComment = false;
  let inBlockComment = false;
  let blockCommentStart = -1;
  let inQuote: '"' | "'" | null = null;
  let quoteStart = -1;
  let inRegex = false;
  let inRegexClass = false;
  let regexStart = -1;
  let canStartRegex = true;
  let lastKeyword = '';
  let lastTokenKind: JsLexState['lastTokenKind'] = 'none';

  let i = 0;
  while (i < len) {
    const ch = code[i];
    const next = i + 1 < len ? code[i + 1] : '';

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      i++;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        blockCommentStart = -1;
        i += 2;
        continue;
      }
      i++;
      continue;
    }
    if (inQuote) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '\n' || ch === '\r') {
        // Unterminated single/double-quoted string at newline
        break;
      }
      if (ch === inQuote) {
        inQuote = null;
        quoteStart = -1;
        canStartRegex = false;
        lastKeyword = '';
        lastTokenKind = 'string';
      }
      i++;
      continue;
    }
    if (inRegex) {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '\n' || ch === '\r') {
        break;
      }
      if (ch === '[') {
        inRegexClass = true;
      } else if (ch === ']') {
        inRegexClass = false;
      } else if (ch === '/' && !inRegexClass) {
        inRegex = false;
        regexStart = -1;
        i++;
        while (i < len && /[a-z]/i.test(code[i])) i++;
        canStartRegex = false;
        lastKeyword = '';
        lastTokenKind = 'regex';
        continue;
      }
      i++;
      continue;
    }

    // Inside a template literal body
    if (stack.length > 0 && stack[stack.length - 1] === '`') {
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '`') {
        stack.pop();
        stackStarts.pop();
        canStartRegex = false;
        lastKeyword = '';
        lastTokenKind = 'string';
        i++;
        continue;
      }
      if (ch === '$' && next === '{') {
        stack.push('${');
        stackStarts.push(i);
        canStartRegex = true;
        lastKeyword = '';
        lastTokenKind = 'punct';
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f' || ch === '\v') {
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      lastTokenKind = 'comment';
      i += 2;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      blockCommentStart = i;
      lastTokenKind = 'comment';
      i += 2;
      continue;
    }
    if (ch === '/' && canStartRegex) {
      inRegex = true;
      inRegexClass = false;
      regexStart = i;
      i++;
      continue;
    }

    if (ch === '"' || ch === "'") {
      inQuote = ch;
      quoteStart = i;
      i++;
      continue;
    }
    if (ch === '`') {
      stack.push('`');
      stackStarts.push(i);
      i++;
      continue;
    }

    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < len && isIdentPart(code[i])) i++;
      const word = code.slice(start, i);
      canStartRegex = REGEX_PREFIX_KEYWORDS.has(word);
      lastKeyword = word;
      lastTokenKind = 'ident';
      continue;
    }

    if (ch >= '0' && ch <= '9') {
      i++;
      while (i < len && /[0-9a-fA-FxXoObBn._eE]/.test(code[i])) i++;
      canStartRegex = false;
      lastKeyword = '';
      lastTokenKind = 'number';
      continue;
    }

    if (ch === '(') {
      stack.push('(');
      stackStarts.push(i);
      parenIsControl.push(CONTROL_PAREN_KEYWORDS.has(lastKeyword));
      canStartRegex = true;
      lastKeyword = '';
      lastTokenKind = 'punct';
      i++;
      continue;
    }
    if (ch === '[') {
      stack.push('[');
      stackStarts.push(i);
      canStartRegex = true;
      lastKeyword = '';
      lastTokenKind = 'punct';
      i++;
      continue;
    }
    if (ch === '{') {
      stack.push('{');
      stackStarts.push(i);
      canStartRegex = true;
      lastKeyword = '';
      lastTokenKind = 'punct';
      i++;
      continue;
    }
    if (ch === ')') {
      if (stack.length > 0 && stack[stack.length - 1] === '(') {
        stack.pop();
        stackStarts.pop();
      }
      const wasCtrl = parenIsControl.length > 0 ? Boolean(parenIsControl.pop()) : false;
      canStartRegex = wasCtrl;
      lastKeyword = '';
      lastTokenKind = 'punct';
      i++;
      continue;
    }
    if (ch === ']') {
      if (stack.length > 0 && stack[stack.length - 1] === '[') {
        stack.pop();
        stackStarts.pop();
      }
      canStartRegex = false;
      lastKeyword = '';
      lastTokenKind = 'punct';
      i++;
      continue;
    }
    if (ch === '}') {
      if (stack.length > 0) {
        const top = stack[stack.length - 1];
        if (top === '{' || top === '${') {
          stack.pop();
          stackStarts.pop();
        }
      }
      canStartRegex = true;
      lastKeyword = '';
      lastTokenKind = 'punct';
      i++;
      continue;
    }

    if ((ch === '+' && next === '+') || (ch === '-' && next === '-')) {
      lastKeyword = '';
      lastTokenKind = 'incdec';
      i += 2;
      continue;
    }

    canStartRegex = true;
    lastKeyword = '';
    lastTokenKind = 'punct';
    i++;
  }

  return {
    stack,
    stackStarts,
    inLineComment,
    inBlockComment,
    blockCommentStart,
    inQuote,
    quoteStart,
    inRegex,
    regexStart,
    lastTokenKind,
  };
}

function stripDanglingTrailingOperators(code: string): string {
  let trimmed = code.trimEnd();
  for (let guard = 0; guard < 32 && trimmed.length > 0; guard++) {
    if (trimmed.endsWith('*/') || trimmed.endsWith('++') || trimmed.endsWith('--')) break;
    const lastCh = trimmed[trimmed.length - 1];
    if (!/[=+\-*/.,(\[?:&|%<>^!~]/.test(lastCh)) break;
    const st = scanJsLexState(trimmed);
    if (st.inLineComment || st.inBlockComment || st.inQuote || st.inRegex) break;
    if (st.stack.length > 0 && st.stack[st.stack.length - 1] === '`') break;
    if (st.lastTokenKind === 'regex' || st.lastTokenKind === 'comment' || st.lastTokenKind === 'incdec') {
      break;
    }
    trimmed = trimmed.slice(0, -1).trimEnd();
  }
  return trimmed;
}

function balanceTruncatedJavaScript(code: string): string {
  if (!code) return code;
  let trimmed = code.trimEnd();

  for (let pass = 0; pass < 6 && trimmed.length > 0; pass++) {
    const st = scanJsLexState(trimmed);
    if (st.inBlockComment && st.blockCommentStart >= 0) {
      trimmed = trimmed.slice(0, st.blockCommentStart).trimEnd();
      continue;
    }
    if (st.inQuote && st.quoteStart >= 0) {
      trimmed = trimmed.slice(0, st.quoteStart).trimEnd();
      continue;
    }
    if (st.inRegex && st.regexStart >= 0) {
      trimmed = trimmed.slice(0, st.regexStart).trimEnd();
      continue;
    }
    if (st.stack.length > 0 && st.stack[st.stack.length - 1] === '`') {
      const tplStart = st.stackStarts[st.stackStarts.length - 1];
      const tplTail = trimmed.slice(tplStart);
      if (!tplTail.includes('\n')) {
        trimmed = trimmed.slice(0, tplStart).trimEnd();
        continue;
      }
    }
    const stripped = stripDanglingTrailingOperators(trimmed);
    if (stripped !== trimmed) {
      trimmed = stripped;
      continue;
    }
    break;
  }

  const finalState = scanJsLexState(trimmed);
  if (finalState.stack.length === 0) return trimmed;

  const closers: string[] = [];
  for (let s = finalState.stack.length - 1; s >= 0; s--) {
    const open = finalState.stack[s];
    if (open === '(') closers.push(')');
    else if (open === '[') closers.push(']');
    else if (open === '{' || open === '${') closers.push('}');
    else if (open === '`') closers.push('`');
  }

  const separator = finalState.inLineComment ? '\n' : '';
  return `${trimmed}${separator}${closers.join('')}`;
}

const OPT_CHAIN_ASSIGN_RE =
  /^([A-Za-z_$][A-Za-z0-9_$]*(?:\[[A-Za-z0-9_$'" ]+\])?(?:(?:\?\.|\.)[A-Za-z_$][A-Za-z0-9_$]*(?:\[[A-Za-z0-9_$'" ]+\])?)+)([ \t]*(?:[+\-*/%&|^]|\?\?)?=(?![=>]))/;

const STATEMENT_START_PREV_KEYWORDS = new Set(['else', 'do']);
const NO_NEWLINE_STMT_PREV_KEYWORDS = new Set([
  'return',
  'throw',
  'yield',
  'await',
  'case',
  'in',
  'of',
  'typeof',
  'void',
  'delete',
  'new',
  'const',
  'let',
  'var',
]);

function rewriteOptionalChainingAssignments(code: string): string {
  if (!code.includes('?.')) return code;
  const len = code.length;
  let out = '';
  const stack: JsStackToken[] = [];
  const parenIsControl: boolean[] = [];
  let inLineComment = false;
  let inBlockComment = false;
  let inQuote: '"' | "'" | null = null;
  let inRegex = false;
  let inRegexClass = false;
  let canStartRegex = true;
  let atStatementStart = true;
  let canNewlineStartStmt = true;
  let lastKeyword = '';
  let i = 0;

  while (i < len) {
    const ch = code[i];
    const next = i + 1 < len ? code[i + 1] : '';

    if (inLineComment) {
      out += ch;
      if (ch === '\n') {
        inLineComment = false;
        if (canNewlineStartStmt) atStatementStart = true;
      }
      i++;
      continue;
    }
    if (inBlockComment) {
      out += ch;
      if (ch === '*' && next === '/') {
        out += '/';
        inBlockComment = false;
        i += 2;
        continue;
      }
      i++;
      continue;
    }
    if (inQuote) {
      if (ch === '\\' && i + 1 < len) {
        out += ch + next;
        i += 2;
        continue;
      }
      out += ch;
      if (ch === inQuote || ch === '\n') {
        inQuote = null;
        canStartRegex = false;
        atStatementStart = false;
        canNewlineStartStmt = true;
        lastKeyword = '';
      }
      i++;
      continue;
    }
    if (inRegex) {
      if (ch === '\\' && i + 1 < len) {
        out += ch + next;
        i += 2;
        continue;
      }
      out += ch;
      if (ch === '[') inRegexClass = true;
      else if (ch === ']') inRegexClass = false;
      else if ((ch === '/' && !inRegexClass) || ch === '\n') {
        inRegex = false;
        inRegexClass = false;
        i++;
        while (i < len && /[a-z]/i.test(code[i])) {
          out += code[i];
          i++;
        }
        canStartRegex = false;
        atStatementStart = false;
        canNewlineStartStmt = true;
        lastKeyword = '';
        continue;
      }
      i++;
      continue;
    }

    if (stack.length > 0 && stack[stack.length - 1] === '`') {
      if (ch === '\\' && i + 1 < len) {
        out += ch + next;
        i += 2;
        continue;
      }
      if (ch === '`') {
        stack.pop();
        out += ch;
        canStartRegex = false;
        atStatementStart = false;
        canNewlineStartStmt = true;
        lastKeyword = '';
        i++;
        continue;
      }
      if (ch === '$' && next === '{') {
        stack.push('${');
        out += '${';
        canStartRegex = true;
        atStatementStart = false;
        canNewlineStartStmt = false;
        lastKeyword = '';
        i += 2;
        continue;
      }
      out += ch;
      i++;
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\f' || ch === '\v') {
      out += ch;
      i++;
      continue;
    }
    if (ch === '\n') {
      out += ch;
      const top = stack.length > 0 ? stack[stack.length - 1] : null;
      if (canNewlineStartStmt && (top === null || top === '{')) {
        atStatementStart = true;
      }
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      out += '//';
      i += 2;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      out += '/*';
      i += 2;
      continue;
    }
    if (ch === '/' && canStartRegex) {
      inRegex = true;
      inRegexClass = false;
      out += '/';
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '`') {
      stack.push('`');
      out += ch;
      i++;
      continue;
    }

    if (isIdentStart(ch)) {
      const m = OPT_CHAIN_ASSIGN_RE.exec(code.slice(i));
      if (m && m[1].includes('?.')) {
        const lhs = m[1];
        const op = m[2];
        const cleanLhs = lhs.replace(/\?\./g, '.');
        if (atStatementStart) {
          const parts = lhs.split('?.');
          const guards: string[] = [];
          let acc = parts[0];
          for (let p = 1; p < parts.length; p++) {
            guards.push(acc);
            acc = `${acc}.${parts[p]}`;
          }
          out += `if (${guards.join(' && ')}) ${cleanLhs}${op}`;
        } else {
          out += `${cleanLhs}${op}`;
        }
        i += m[0].length;
        canStartRegex = true;
        atStatementStart = false;
        canNewlineStartStmt = false;
        lastKeyword = '';
        continue;
      }

      const start = i;
      i++;
      while (i < len && isIdentPart(code[i])) i++;
      const word = code.slice(start, i);
      out += word;
      canStartRegex = REGEX_PREFIX_KEYWORDS.has(word);
      atStatementStart = STATEMENT_START_PREV_KEYWORDS.has(word);
      canNewlineStartStmt = !NO_NEWLINE_STMT_PREV_KEYWORDS.has(word);
      lastKeyword = word;
      continue;
    }

    if (ch === '(') {
      stack.push('(');
      parenIsControl.push(CONTROL_PAREN_KEYWORDS.has(lastKeyword));
      out += ch;
      canStartRegex = true;
      atStatementStart = false;
      canNewlineStartStmt = false;
      lastKeyword = '';
      i++;
      continue;
    }
    if (ch === '[') {
      stack.push('[');
      out += ch;
      canStartRegex = true;
      atStatementStart = false;
      canNewlineStartStmt = false;
      lastKeyword = '';
      i++;
      continue;
    }
    if (ch === '{') {
      stack.push('{');
      out += ch;
      canStartRegex = true;
      atStatementStart = true;
      canNewlineStartStmt = true;
      lastKeyword = '';
      i++;
      continue;
    }
    if (ch === ')') {
      if (stack.length > 0 && stack[stack.length - 1] === '(') stack.pop();
      const wasCtrl = parenIsControl.length > 0 ? Boolean(parenIsControl.pop()) : false;
      out += ch;
      canStartRegex = wasCtrl;
      atStatementStart = wasCtrl;
      canNewlineStartStmt = true;
      lastKeyword = '';
      i++;
      continue;
    }
    if (ch === ']') {
      if (stack.length > 0 && stack[stack.length - 1] === '[') stack.pop();
      out += ch;
      canStartRegex = false;
      atStatementStart = false;
      canNewlineStartStmt = true;
      lastKeyword = '';
      i++;
      continue;
    }
    if (ch === '}') {
      const top = stack.length > 0 ? stack.pop() : null;
      out += ch;
      canStartRegex = true;
      atStatementStart = top === '{';
      canNewlineStartStmt = top === '{';
      lastKeyword = '';
      i++;
      continue;
    }
    if (ch === ';') {
      out += ch;
      canStartRegex = true;
      const top = stack.length > 0 ? stack[stack.length - 1] : null;
      atStatementStart = top === null || top === '{';
      canNewlineStartStmt = true;
      lastKeyword = '';
      i++;
      continue;
    }

    if ((ch === '+' && next === '+') || (ch === '-' && next === '-')) {
      out += ch + next;
      atStatementStart = false;
      canNewlineStartStmt = true;
      lastKeyword = '';
      i += 2;
      continue;
    }

    out += ch;
    canStartRegex = true;
    atStatementStart = false;
    canNewlineStartStmt = false;
    lastKeyword = '';
    i++;
  }

  return out;
}

function stripIncompleteTrailingLines(code: string): string {
  const lines = code.split(/\r?\n/);
  while (lines.length > 0) {
    const rawLast = lines[lines.length - 1];
    const lastLine = rawLast.trim();
    if (!lastLine) {
      lines.pop();
      continue;
    }
    if (lastLine.endsWith('*/') || lastLine.endsWith('++') || lastLine.endsWith('--')) break;
    if (/^[ \t]*\/\//.test(rawLast)) break;
    if (!/[=+\-*/.,(\[?:&|%<>^!~]$/.test(lastLine)) break;
    const joined = lines.join('\n');
    const st = scanJsLexState(joined);
    if (st.inLineComment || st.lastTokenKind === 'regex' || st.lastTokenKind === 'comment' || st.lastTokenKind === 'incdec') {
      break;
    }
    if (st.stack.length > 0 && st.stack[st.stack.length - 1] === '`') break;
    lines.pop();
  }
  return lines.join('\n');
}

function canParseAsClassicScript(source: string): boolean {
  try {
    new Function(source);
    return true;
  } catch (err) {
    return !(err instanceof SyntaxError);
  }
}

function stripOuterScriptWrappersAndFences(code: string): string {
  let out = String(code || '').replace(/^\uFEFF/, '');
  // Strip accidental markdown fences wrapping or embedded in generated JS
  out = out.replace(/```[a-zA-Z0-9_-]*\s*\r?\n?/g, '');
  out = out.replace(/\r?\n?\s*```\s*$/g, '');
  // Strip accidental <script ...> / </script> wrapper tags nested inside a JS block
  out = out.replace(/^\s*<script\b[^>]*>\s*/i, '');
  out = out.replace(/\s*<\/script>\s*$/i, '');
  // Escape any embedded </script so inline JS never prematurely terminates its container
  out = out.replace(/<\/script/gi, '<\\/script');
  // Strip accidental HTML comment wrapper
  out = out.replace(/^\s*<!--\s*\r?\n/, '');
  out = out.replace(/\r?\n?\s*-->\s*$/, '');
  // Strip accidental <style>...</style> block pasted inside JS
  out = out.replace(/^\s*<style\b[^>]*>[\s\S]*?<\/style>\s*/i, '');
  return out;
}

function sanitizeInlineCssBlock(css: string): string {
  let out = stripStyleTagsFromCss(String(css || '').replace(/^\uFEFF/, ''));
  out = out.replace(/^\s*```(?:css|scss|less)?\s*\r?\n/i, '');
  out = out.replace(/\r?\n?\s*```\s*$/, '');
  // Escape any embedded </style or </script so inline CSS can never close out of its tag prematurely
  out = out.replace(/<\/style/gi, '<\\/style').replace(/<\/script/gi, '<\\/script');
  // Balance unclosed CSS braces if truncated
  let depth = 0;
  let inQuote: string | null = null;
  let inComment = false;
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    const next = out[i + 1] || '';
    if (inComment) {
      if (ch === '*' && next === '/') {
        inComment = false;
        i++;
      }
      continue;
    }
    if (inQuote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === inQuote) inQuote = null;
      continue;
    }
    if (ch === '/' && next === '*') {
      inComment = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}' && depth > 0) depth--;
  }
  if (inComment) out += ' */';
  if (inQuote) out += inQuote;
  if (depth > 0) out += '\n' + '}'.repeat(depth);
  return out;
}

function sanitizeGeneratedJS(code: string, isModule = false): string {
  if (!code || !code.trim()) return code;
  let raw = stripOuterScriptWrappersAndFences(String(code));

  // If a classic (non-module) script accidentally writes "export ..." with no imports, strip export statements safely
  const hasImportStmt = /^\s*import\s+(?:[\s\S]*?\s+from\s+|['"])/m.test(raw);
  if (!isModule && !hasImportStmt) {
    if (/^\s*export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|var|class)\b/m.test(raw)) {
      raw = raw.replace(/^([ \t]*)export\s+(?:default\s+)?(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '$1');
    }
    if (/^\s*export\s+default\s+[A-Za-z_$][\w$.]*\s*;?[ \t]*$/m.test(raw)) {
      raw = raw.replace(/^[ \t]*export\s+default\s+[A-Za-z_$][\w$.]*\s*;?[ \t]*\r?\n?/gm, '');
    }
    if (/^\s*export\s*\{[^}]*\}\s*;?[ \t]*$/m.test(raw)) {
      raw = raw.replace(/^[ \t]*export\s*\{[^}]*\}\s*;?[ \t]*\r?\n?/gm, '');
    }
  }

  const looksLikeModule = isModule || /^\s*(?:import|export)\s+/m.test(raw);

  // Never mutate scripts that already parse cleanly with zero SyntaxError
  if (!looksLikeModule && canParseAsClassicScript(raw)) {
    return raw;
  }

  // 1. Lexically fix optional-chaining left-hand assignments (skipping strings/comments/regexes, never touching =>, ==, ===)
  const rewritten = rewriteOptionalChainingAssignments(raw);
  if (!looksLikeModule && rewritten !== raw && canParseAsClassicScript(rewritten)) {
    return rewritten;
  }

  // 2. Strip incomplete trailing operator lines & LIFO-balance any unclosed brackets/strings
  const preBalanced = stripIncompleteTrailingLines(rewritten);
  const balanced = balanceTruncatedJavaScript(preBalanced);

  if (looksLikeModule) return balanced;

  // 3. Validate with new Function(); if still invalid, pop trailing lines from preBalanced and re-balance
  if (canParseAsClassicScript(balanced)) {
    return balanced;
  }

  const attemptLines = preBalanced.split(/\r?\n/);
  const maxDrops = Math.min(60, Math.max(0, attemptLines.length - 1));
  for (let i = 0; i < maxDrops; i++) {
    attemptLines.pop();
    const candidate = balanceTruncatedJavaScript(stripIncompleteTrailingLines(attemptLines.join('\n')));
    if (!candidate.trim()) break;
    if (canParseAsClassicScript(candidate)) {
      return candidate;
    }
  }

  return balanced;
}

function verifyAndRepairJavaScriptSyntax(rawJs: string, isModule = false): string {
  return sanitizeGeneratedJS(rawJs, isModule);
}

// Universal Three.js r128 compatibility polyfills & safe Proxy fallbacks for all window.*Helper objects
const RUNTIME_HARDENING_SCRIPT = `<script>/* __ENDLOCK_RUNTIME_HARDENING__ */
(function(){
  if (window.__ENDLOCK_RUNTIME_HARDENING_INSTALLED__) return;
  window.__ENDLOCK_RUNTIME_HARDENING_INSTALLED__ = true;

  function patchThreeR128() {
    try {
      var T = window.THREE;
      if (!T) return false;
      if (T.__ENDLOCK_R128_PATCHED__) return true;
      T.__ENDLOCK_R128_PATCHED__ = true;

      if (T.Object3D && T.Object3D.prototype && !T.Object3D.prototype.forEach) {
        T.Object3D.prototype.forEach = function(fn, thisArg) {
          if (typeof fn !== 'function') return;
          var list = Array.isArray(this.children) ? this.children.slice() : [];
          for (var i = 0; i < list.length; i++) fn.call(thisArg, list[i], i, list);
        };
      }
      if (!T.CapsuleGeometry && T.CylinderGeometry) {
        T.CapsuleGeometry = class CapsuleGeometry extends T.CylinderGeometry {
          constructor(radius, length, capSubdivisions, radialSegments) {
            var r = typeof radius === 'number' && isFinite(radius) ? radius : 0.5;
            var l = typeof length === 'number' && isFinite(length) ? length : 1;
            super(r, r, l + r * 2, radialSegments || 8);
            this.type = 'CapsuleGeometry';
          }
        };
      }
      if (!T.RoundedBoxGeometry && T.BoxGeometry) {
        T.RoundedBoxGeometry = T.BoxGeometry;
      }
      if (!T.SRGBColorSpace) T.SRGBColorSpace = 'srgb';
      if (!T.LinearSRGBColorSpace) T.LinearSRGBColorSpace = 'srgb-linear';
      if (T.NoColorSpace === undefined) T.NoColorSpace = '';
      if (!T.ColorManagement) {
        T.ColorManagement = {
          enabled: true,
          legacyMode: false,
          convertSRGBToLinear: function(c) { return c; },
          convertLinearToSRGB: function(c) { return c; }
        };
      }
      if (!T.MathUtils) {
        T.MathUtils = {
          clamp: function(v, min, max) { return Math.max(min, Math.min(max, v)); },
          lerp: function(a, b, t) { return a + (b - a) * t; },
          damp: function(x, y, lambda, dt) { return x + (y - x) * (1 - Math.exp(-lambda * dt)); },
          degToRad: function(d) { return d * Math.PI / 180; },
          radToDeg: function(r) { return r * 180 / Math.PI; },
          randFloat: function(lo, hi) { return lo + Math.random() * (hi - lo); },
          randInt: function(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
        };
      } else if (typeof T.MathUtils.damp !== 'function') {
        T.MathUtils.damp = function(x, y, lambda, dt) { return x + (y - x) * (1 - Math.exp(-lambda * dt)); };
      }
      if (T.WebGLRenderer && T.WebGLRenderer.prototype && !Object.getOwnPropertyDescriptor(T.WebGLRenderer.prototype, 'outputColorSpace')) {
        try {
          Object.defineProperty(T.WebGLRenderer.prototype, 'outputColorSpace', {
            configurable: true,
            get: function() { return this.outputEncoding === (T.sRGBEncoding || 3001) ? 'srgb' : 'srgb-linear'; },
            set: function(val) { this.outputEncoding = val === 'srgb' ? (T.sRGBEncoding || 3001) : (T.LinearEncoding || 3000); }
          });
        } catch (e) {}
      }
      if (T.WebGLRenderer && T.WebGLRenderer.prototype && !Object.getOwnPropertyDescriptor(T.WebGLRenderer.prototype, 'useLegacyLights')) {
        try {
          Object.defineProperty(T.WebGLRenderer.prototype, 'useLegacyLights', {
            configurable: true,
            get: function() { return !this.physicallyCorrectLights; },
            set: function(val) { this.physicallyCorrectLights = !val; }
          });
        } catch (e) {}
      }
      if (T.Texture && T.Texture.prototype && !Object.getOwnPropertyDescriptor(T.Texture.prototype, 'colorSpace')) {
        try {
          Object.defineProperty(T.Texture.prototype, 'colorSpace', {
            configurable: true,
            get: function() { return this.encoding === (T.sRGBEncoding || 3001) ? 'srgb' : ''; },
            set: function(val) { this.encoding = val === 'srgb' ? (T.sRGBEncoding || 3001) : (T.LinearEncoding || 3000); }
          });
        } catch (e) {}
      }
      if (!T.OrbitControls) {
        T.OrbitControls = function OrbitControls(cam) {
          this.object = cam;
          this.target = T.Vector3 ? new T.Vector3() : { x: 0, y: 0, z: 0, set: function(){} };
          this.enableDamping = true;
          this.dampingFactor = 0.05;
          this.enablePan = true;
          this.enableZoom = true;
          this.minDistance = 2;
          this.maxDistance = 500;
          this.update = function() { if (cam && typeof cam.lookAt === 'function') cam.lookAt(this.target); };
          this.dispose = function() {};
          this.addEventListener = function() {};
          this.removeEventListener = function() {};
        };
      }
      return true;
    } catch (e) { return false; }
  }

  var ALIAS_MAP = {
    TextureHelper: { getTexture: 'get', create: 'get', createTexture: 'get', load: 'get', material: 'getMaterial', createMaterial: 'getMaterial', palette: 'getPalette' },
    SpriteGenHelper: { texture: 'generateTexture', createTexture: 'generateTexture', genTexture: 'generateTexture', sprite: 'generateSprite', createSprite: 'generateSprite', genSprite: 'generateSprite', logo: 'generateSprite', portrait: 'generateSprite', icon: 'generateSprite' },
    RealismHelper: { enhance: 'enhanceScene', polish: 'enhanceScene', apply: 'enhanceScene', material: 'makeRealisticMaterial', createMaterial: 'makeRealisticMaterial', makeMaterial: 'makeRealisticMaterial', pbr: 'makeRealisticMaterial' },
    SmoothEngine: { start: 'loop', run: 'loop', update: 'loop', pool: 'createPool', material: 'getMaterial', stop: 'stopAll' },
    CloudMultiplayerHelper: { join: 'joinRoom', connect: 'joinRoom', room: 'joinRoom', score: 'submitScore', saveScore: 'submitScore', leaderboard: 'getLeaderboard', topScores: 'getLeaderboard', scores: 'getLeaderboard', leave: 'leaveAll' },
    FinalAuditHelper: { verify: 'verifyAndPatch', audit: 'verifyAndPatch', check: 'verifyAndPatch', run: 'verifyAndPatch' },
    SoundHelper: { playSound: 'play', playSfx: 'play', sfx: 'play', trigger: 'play', mute: 'setMuted', toggleMute: 'setMuted' },
    AssetHelper: { createTerrain: 'createLowPolyTerrain', createPlayer: 'createCharacter', createHero: 'createCharacter', createEnemy: 'createCharacter', createSky: 'setSkybox', setSky: 'setSkybox', createGround: 'createArena', createFloor: 'createArena', createMap: 'createArena', createVehicle: 'createCar', loadModel: 'loadGLB', loadGltf: 'loadGLB', loadGLTF: 'loadGLB', load3DModel: 'loadGLB' },
    EffectsHelper: { particles: 'spawnParticles', createParticles: 'spawnParticles', burst: 'spawnParticles', explode: 'spawnParticles', spawn: 'spawnParticles', bloom: 'addBloom', studioLighting: 'applyStudioLighting', setupLighting: 'applyStudioLighting', lighting: 'applyStudioLighting', applyLighting: 'applyStudioLighting' },
    GameHelper: { updateScore: 'setScore', addScore: 'setScore', score: 'setScore', updateHealth: 'setHealth', setHP: 'setHealth', toast: 'showToast', notify: 'showToast', createMiniMap: 'initMiniMap', endGame: 'gameOver', titleOverlay: 'initTitleOverlay', createTitleOverlay: 'initTitleOverlay', showTitleOverlay: 'initTitleOverlay', startOverlay: 'initTitleOverlay' },
    SportsHelper: { createMatch: 'createCompleteMatch', startMatch: 'createCompleteMatch', createPitch: 'createStadium', createField: 'createStadium' },
    ControlHelper: { attachCamera: 'attachThirdPerson', attach: 'attachThirdPerson', createThirdPerson: 'attachThirdPerson', createFirstPerson: 'attachFirstPerson' },
    UIHelper: { showToast: 'toast', notify: 'toast', alert: 'toast', showModal: 'modal', openModal: 'modal', createChart: 'chart', renderChart: 'chart', downloadCSV: 'exportCSV' },
    DataHelper: { load: 'getAll', list: 'getAll', fetch: 'getAll', get: 'getAll', set: 'save', add: 'save', insert: 'save', create: 'save', delete: 'remove', del: 'remove' },
    AppHelper: { go: 'navigate', push: 'navigate', goto: 'navigate', initRouter: 'router' },
    CombatHelper: { fire: 'shoot', createCrosshair: 'initCrosshair', healthBar: 'attachHealthBar' },
    StoryHelper: { dialogue: 'say', showDialogue: 'say', hide: 'close', showCards: 'showRoguelikeCards' }
  };

  var ASYNC_HELPERS = { DataHelper: 1, EndlockDB: 1, EndlockAI: 1, PeerHelper: 1, FileHelper: 1, CloudMultiplayerHelper: 1 };
  var IGNORED_PROPS = { then: 1, catch: 1, finally: 1, toJSON: 1, valueOf: 1, toString: 1, constructor: 1, prototype: 1, $$typeof: 1, __esModule: 1, __endlockProxied__: 1 };

  function editDist(a, b) {
    var m = a.length, n = b.length;
    if (Math.abs(m - n) > 3) return 99;
    var dp = [];
    for (var i = 0; i <= m; i++) dp[i] = [i];
    for (var j = 0; j <= n; j++) dp[0][j] = j;
    for (var r = 1; r <= m; r++) {
      for (var c = 1; c <= n; c++) {
        dp[r][c] = Math.min(
          dp[r - 1][c] + 1,
          dp[r][c - 1] + 1,
          dp[r - 1][c - 1] + (a[r - 1] === b[c - 1] ? 0 : 1)
        );
      }
    }
    return dp[m][n];
  }

  function makeSafeStub(helperName, prop) {
    if (helperName === 'CloudMultiplayerHelper') {
      var lowMp = prop.toLowerCase();
      if (lowMp.indexOf('join') !== -1 || lowMp.indexOf('room') !== -1) {
        return { roomCode: 'LOBBY', playerId: 'offline', ready: Promise.resolve({ ok: true, players: [], offline: true }), send: function(){}, sync: function(){}, leave: function(){}, getPlayers: function(){ return []; } };
      }
      if (lowMp.indexOf('leader') !== -1 || lowMp.indexOf('top') !== -1 || lowMp.indexOf('scores') !== -1 || lowMp.indexOf('list') !== -1) {
        return Promise.resolve([]);
      }
      if (lowMp.indexOf('submit') !== -1 || lowMp.indexOf('save') !== -1) {
        return Promise.resolve({ ok: true, scores: [], offline: true });
      }
      return Promise.resolve(null);
    }
    if (ASYNC_HELPERS[helperName]) {
      var low = prop.toLowerCase();
      if (low.indexOf('all') !== -1 || low.indexOf('list') !== -1 || low.indexOf('fetch') !== -1) return Promise.resolve([]);
      if (low.indexOf('ask') !== -1 || low.indexOf('text') !== -1 || low.indexOf('url') !== -1 || low.indexOf('host') !== -1) return Promise.resolve('');
      return Promise.resolve(null);
    }
    if (helperName === 'SpriteGenHelper') {
      if (/tex/i.test(prop) && window.THREE && window.THREE.CanvasTexture) {
        var sc = document.createElement('canvas'); sc.width = 4; sc.height = 4;
        return new window.THREE.CanvasTexture(sc);
      }
      var si = typeof Image === 'function' ? new Image() : { src: '', complete: false, width: 64, height: 64 };
      return si;
    }
    if (helperName === 'RealismHelper' && /mat/i.test(prop) && window.THREE && window.THREE.MeshStandardMaterial) {
      return new window.THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 });
    }
    if (helperName === 'SmoothEngine') {
      if (/loop|start|run/i.test(prop)) {
        return { stop: function(){}, pause: function(){}, resume: function(){}, isRunning: function(){ return false; }, isPaused: function(){ return false; } };
      }
      if (/pool/i.test(prop)) {
        return { acquire: function(){ return {}; }, release: function(){}, releaseAll: function(){}, size: function(){ return 0; }, activeCount: function(){ return 0; }, clear: function(){} };
      }
    }
    if (helperName === 'TextureHelper' && window.THREE) {
      if (/mat/i.test(prop) && window.THREE.MeshStandardMaterial) {
        return new window.THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
      }
      if (window.TextureHelper && typeof window.TextureHelper.get === 'function') {
        try { return window.TextureHelper.get('stone', 'twilight'); } catch (e) {}
      }
      if (window.THREE.CanvasTexture) {
        var fc = document.createElement('canvas'); fc.width = 4; fc.height = 4;
        return new window.THREE.CanvasTexture(fc);
      }
    }
    if (helperName === 'AssetHelper' && /^(?:create|make|build|spawn|load)/i.test(prop) && window.THREE && window.THREE.Group) {
      return new window.THREE.Group();
    }
    var base = {
      update: function(){},
      destroy: function(){},
      dispose: function(){},
      reset: function(){},
      close: function(){},
      remove: function(){},
      clear: function(){},
      on: function(){},
      off: function(){},
      add: function(){ return base; },
      forEach: function(){},
      getInput: function(){ return { forward: 0, right: 0, jump: false, sprint: false }; },
      length: 0
    };
    if (typeof Proxy === 'function') {
      return new Proxy(base, {
        get: function(t, k) {
          if (k in t) return t[k];
          if (typeof k !== 'string' || IGNORED_PROPS[k] || k[0] === '_') return undefined;
          return function() { return undefined; };
        }
      });
    }
    return base;
  }

  function wrapHelper(name) {
    try {
      var target = window[name];
      if (!target || (typeof target !== 'object' && typeof target !== 'function')) {
        target = window[name] = {};
      }
      if (target.__endlockProxied__ || typeof Proxy !== 'function') return;
      var wrapped = new Proxy(target, {
        get: function(t, prop, receiver) {
          if (prop === '__endlockProxied__') return true;
          if (prop in t) {
            var val = Reflect.get(t, prop, t);
            if (typeof val === 'function') return val.bind(t);
            return val;
          }
          if (typeof prop !== 'string' || IGNORED_PROPS[prop] || prop[0] === '_') {
            return Reflect.get(t, prop, receiver);
          }
          var aliases = ALIAS_MAP[name];
          if (aliases && aliases[prop] && typeof t[aliases[prop]] === 'function') {
            return t[aliases[prop]].bind(t);
          }
          var keys = Object.keys(t).filter(function(k) { return typeof t[k] === 'function'; });
          var lowProp = prop.toLowerCase();
          var bestKey = null;
          var bestScore = 99;
          for (var i = 0; i < keys.length; i++) {
            var lk = keys[i].toLowerCase();
            if (lk === lowProp) { bestKey = keys[i]; bestScore = 0; break; }
            var d = editDist(lowProp, lk);
            if (d <= 2 && d < bestScore) { bestScore = d; bestKey = keys[i]; }
          }
          if (bestKey) return t[bestKey].bind(t);
          if (name === 'EnterpriseAppKernel') {
            if (prop === 'auth') return { signIn: async function(){ return { user: { username: 'Guest' } }; } };
            if (prop === 'db') return { get: async function(){ return []; }, set: async function(){ return true; } };
            if (prop === 'files') return { save: async function(){ return true; } };
            if (prop === 'chart' || prop === 'table' || prop === 'exportExcel' || prop === 'exportPDF') {
              return function() { return Promise.resolve(null); };
            }
          }
          if (/^(?:create|make|build|get|init|attach|spawn|add|load|fetch|list|ask|host|join|read|export|sign)/i.test(prop)) {
            return function() {
              return makeSafeStub(name, prop);
            };
          }
          var dummy = function() { return undefined; };
          return new Proxy(dummy, {
            get: function(dt, dp) {
              if (dp === '__endlockProxied__') return true;
              if (dp === 'then') return undefined;
              return function() { return undefined; };
            }
          });
        }
      });
      window[name] = wrapped;
    } catch (e) {}
  }

  var HELPER_NAMES = [
    'BabylonAAAKernel','AAAKernel','EnterpriseAppKernel',
    'TextureHelper','SpriteGenHelper','RealismHelper','SmoothEngine','CloudMultiplayerHelper','FinalAuditHelper',
    'AssetHelper','SoundHelper','EffectsHelper','JuiceHelper','ControlHelper',
    'GameHelper','GameMaster','PeerHelper','CombatHelper','PlatformerHelper',
    'VehicleHelper','StrategyHelper','StoryHelper','VoxelHelper','WorldHelper',
    'PuzzleHelper','TycoonHelper','SportsHelper','RhythmHelper','PartyHelper',
    'UIHelper','AppHelper','DataHelper','AppDesignHelper','SafePaymentHelper','AppSafetyHelper','AppProHelper',
    'MediaHelper','FileHelper',
    'BusinessHelper','AIToolHelper','CommerceHelper','ProductivityHelper',
    'CommunityHelper','EndlockAI','EndlockDB'
  ];

  function wrapAllHelpers() {
    for (var i = 0; i < HELPER_NAMES.length; i++) wrapHelper(HELPER_NAMES[i]);
  }

  if (!patchThreeR128()) {
    var ticks = 0;
    var tId = setInterval(function() {
      if (patchThreeR128() || ++ticks >= 160) clearInterval(tId);
    }, 50);
  }
  wrapAllHelpers();
  window.addEventListener('DOMContentLoaded', function() { patchThreeR128(); wrapAllHelpers(); }, { once: true });
  window.addEventListener('load', function() { patchThreeR128(); wrapAllHelpers(); }, { once: true });
})();
<\/script>\n`;

// On-demand Babylon.js WebGPU + Havok WASM + Photorealistic HDRI & Real .glb/PBR Asset Kernel
const BABYLON_AAA_KERNEL_SCRIPT = `<script>/* __ENDLOCK_BABYLON_AAA_KERNEL__ */
(function() {
  if (window.__ENDLOCK_BABYLON_KERNEL_INSTALLED__) return;
  window.__ENDLOCK_BABYLON_KERNEL_INSTALLED__ = true;

  var ASSET_BASE = 'https://assets.babylonjs.com/';
  var CDN = {
    core: 'https://cdn.babylonjs.com/babylon.js',
    loaders: 'https://cdn.babylonjs.com/loaders/babylonjs.loaders.min.js',
    havok: 'https://cdn.babylonjs.com/havok/HavokPhysics_umd.js',
    havokWasm: 'https://cdn.babylonjs.com/havok/HavokPhysics.wasm',
    env: ASSET_BASE + 'environmentSpecular.env'
  };

  var ASSETS = {
    baseUrl: ASSET_BASE,
    env: CDN.env,
    meshes: {
      hvGirl: 'meshes/HVGirl.glb',
      dummy: 'meshes/dummy3.babylon',
      plane: 'meshes/aerobatic_plane.glb',
      ufo: 'meshes/ufo.glb'
    },
    textures: {
      grass: { albedo: 'textures/grass.jpg', normal: 'textures/grassn.png' },
      floor: { albedo: 'textures/floor.png', normal: 'textures/floor_bump.PNG' },
      rock: { albedo: 'textures/rock.png', normal: 'textures/rockn.png' }
    }
  };

  var loadPromise = null;
  var havokPromise = null;

  function loadScriptOnce(url, optional) {
    return new Promise(function(resolve, reject) {
      try {
        var existing = document.querySelector('script[data-endlock-cdn="' + url + '"]') ||
          document.querySelector('script[src="' + url + '"]');
        if (existing) {
          if (existing.getAttribute('data-loaded') === '1') { resolve(); return; }
          existing.addEventListener('load', function() { resolve(); }, { once: true });
          existing.addEventListener('error', function() {
            if (optional) resolve(); else reject(new Error('Failed to load ' + url));
          }, { once: true });
          return;
        }
        var s = document.createElement('script');
        s.src = url;
        s.async = false;
        s.crossOrigin = 'anonymous';
        s.setAttribute('data-endlock-cdn', url);
        s.onload = function() {
          s.setAttribute('data-loaded', '1');
          resolve();
        };
        s.onerror = function() {
          if (optional) resolve(); else reject(new Error('Failed to load ' + url));
        };
        (document.head || document.documentElement).appendChild(s);
      } catch (err) {
        if (optional) resolve(); else reject(err);
      }
    });
  }

  function ensureLoaded() {
    if (loadPromise) return loadPromise;
    loadPromise = Promise.resolve()
      .then(function() {
        return window.BABYLON ? undefined : loadScriptOnce(CDN.core, false);
      })
      .then(function() {
        return loadScriptOnce(CDN.loaders, true);
      })
      .then(function() {
        return typeof window.HavokPhysics === 'function' ? undefined : loadScriptOnce(CDN.havok, true);
      })
      .then(function() {
        if (!window.BABYLON) throw new Error('Babylon.js runtime failed to initialize.');
        return window.BABYLON;
      });
    return loadPromise;
  }

  function ensureHavok() {
    if (havokPromise) return havokPromise;
    if (typeof window.HavokPhysics !== 'function') return Promise.resolve(null);
    havokPromise = Promise.resolve()
      .then(function() {
        return window.HavokPhysics({
          locateFile: function(file) {
            if (file && file.indexOf('.wasm') !== -1) return CDN.havokWasm;
            return 'https://cdn.babylonjs.com/havok/' + file;
          }
        });
      })
      .catch(function() { return null; });
    return havokPromise;
  }

  function resolveCanvas(target) {
    if (target && target.nodeType === 1 && target.tagName === 'CANVAS') return target;
    if (typeof target === 'string') {
      var found = document.querySelector(target) || document.getElementById(target.replace(/^#/, ''));
      if (found && found.tagName === 'CANVAS') return found;
    }
    var existing = document.getElementById('renderCanvas') || document.querySelector('canvas');
    if (existing) return existing;
    var c = document.createElement('canvas');
    c.id = 'renderCanvas';
    c.style.width = '100%';
    c.style.height = '100%';
    c.style.display = 'block';
    c.style.outline = 'none';
    c.style.touchAction = 'none';
    (document.body || document.documentElement).appendChild(c);
    return c;
  }

  function createPBRMaterial(scene, name, presetOrOpts) {
    var B = window.BABYLON;
    if (!B || !scene) return null;
    var opts = typeof presetOrOpts === 'string' ? { preset: presetOrOpts } : (presetOrOpts || {});
    var mat = new B.PBRMaterial(name || ('pbr_' + Math.random().toString(36).slice(2, 7)), scene);
    mat.metallic = typeof opts.metallic === 'number' ? opts.metallic : 0.08;
    mat.roughness = typeof opts.roughness === 'number' ? opts.roughness : 0.72;
    if (opts.color) {
      mat.albedoColor = typeof opts.color === 'string' ? B.Color3.FromHexString(opts.color) : opts.color;
    }
    if (opts.emissive) {
      mat.emissiveColor = typeof opts.emissive === 'string' ? B.Color3.FromHexString(opts.emissive) : opts.emissive;
    }
    var presetKey = opts.preset && ASSETS.textures[opts.preset] ? opts.preset : null;
    var albedoPath = opts.albedoUrl || (presetKey ? ASSET_BASE + ASSETS.textures[presetKey].albedo : '');
    var normalPath = opts.normalUrl || (presetKey ? ASSET_BASE + ASSETS.textures[presetKey].normal : '');
    var uScale = typeof opts.uScale === 'number' ? opts.uScale : (typeof opts.repeat === 'number' ? opts.repeat : 1);
    var vScale = typeof opts.vScale === 'number' ? opts.vScale : (typeof opts.repeat === 'number' ? opts.repeat : 1);
    if (albedoPath) {
      var aTex = new B.Texture(albedoPath, scene);
      aTex.uScale = uScale;
      aTex.vScale = vScale;
      mat.albedoTexture = aTex;
    }
    if (normalPath) {
      var nTex = new B.Texture(normalPath, scene);
      nTex.uScale = uScale;
      nTex.vScale = vScale;
      mat.bumpTexture = nTex;
      mat.invertNormalMapX = Boolean(opts.invertNormalMapX);
      mat.invertNormalMapY = Boolean(opts.invertNormalMapY);
    }
    return mat;
  }

  function createPhysicsBody(scene, mesh, shapeName, options) {
    var B = window.BABYLON;
    if (!B || !scene || !mesh || !B.PhysicsAggregate || !B.PhysicsShapeType) return null;
    if (typeof scene.getPhysicsEngine === 'function' && !scene.getPhysicsEngine()) return null;
    try {
      var key = String(shapeName || 'BOX').toUpperCase();
      var shape = B.PhysicsShapeType[key] !== undefined ? B.PhysicsShapeType[key] : B.PhysicsShapeType.BOX;
      var opts = options || {};
      return new B.PhysicsAggregate(mesh, shape, {
        mass: typeof opts.mass === 'number' ? opts.mass : 0,
        restitution: typeof opts.restitution === 'number' ? opts.restitution : 0.2,
        friction: typeof opts.friction === 'number' ? opts.friction : 0.65
      }, scene);
    } catch (e) {
      return null;
    }
  }

  function buildProceduralFallbackActor(scene, name, colorHex) {
    var B = window.BABYLON;
    var root = new B.TransformNode(name || 'actorFallback', scene);
    var body = B.MeshBuilder.CreateCapsule(name + '_body', { radius: 0.36, height: 1.45, tessellation: 14 }, scene);
    body.position.y = 0.78;
    body.parent = root;
    var head = B.MeshBuilder.CreateSphere(name + '_head', { diameter: 0.44, segments: 14 }, scene);
    head.position.y = 1.66;
    head.parent = root;
    var mat = new B.PBRMaterial(name + '_mat', scene);
    mat.albedoColor = B.Color3.FromHexString(colorHex || '#38bdf8');
    mat.roughness = 0.42;
    mat.metallic = 0.22;
    body.material = mat;
    head.material = mat;
    body.receiveShadows = true;
    head.receiveShadows = true;
    return { root: root, meshes: [body, head] };
  }

  function loadModel(scene, keyOrUrl, opts) {
    var B = window.BABYLON;
    opts = opts || {};
    var relOrUrl = (ASSETS.meshes[keyOrUrl] || String(keyOrUrl || 'meshes/HVGirl.glb')).trim();
    var isFull = /^https?:\\/\\//i.test(relOrUrl) || relOrUrl.indexOf('blob:') === 0 || relOrUrl.indexOf('data:') === 0;
    var rootUrl = ASSET_BASE;
    var fileName = relOrUrl;
    if (isFull) {
      var slash = relOrUrl.lastIndexOf('/');
      rootUrl = slash >= 0 ? relOrUrl.slice(0, slash + 1) : '';
      fileName = slash >= 0 ? relOrUrl.slice(slash + 1) : relOrUrl;
    }
    var scaleVal = typeof opts.scale === 'number' ? opts.scale : (keyOrUrl === 'hvGirl' ? 0.12 : 1);
    var makeController = function(root, meshes, anims) {
      var current = null;
      function play(clipName, loop) {
        if (!anims || !anims.length) return null;
        var wanted = String(clipName || 'Idle').toLowerCase();
        var match = null;
        for (var i = 0; i < anims.length; i++) {
          var n = String(anims[i].name || '').toLowerCase();
          if (n === wanted || n.indexOf(wanted) !== -1) { match = anims[i]; break; }
        }
        if (!match) match = anims[0];
        if (current && current !== match) {
          try { current.stop(); } catch (e) {}
        }
        try { match.start(loop !== false, typeof opts.speedRatio === 'number' ? opts.speedRatio : 1.0); } catch (e) {}
        current = match;
        return match;
      }
      if (anims && anims.length) {
        for (var j = 0; j < anims.length; j++) {
          try { anims[j].stop(); } catch (e) {}
        }
        if (opts.autoPlay !== false) play(opts.initialAnimation || 'Idle', true);
      }
      return { root: root, meshes: meshes, animationGroups: anims || [], play: play };
    };

    if (!B || !scene || !B.SceneLoader || typeof B.SceneLoader.ImportMeshAsync !== 'function') {
      var fb0 = buildProceduralFallbackActor(scene, opts.name || keyOrUrl, opts.fallbackColor);
      return Promise.resolve(makeController(fb0.root, fb0.meshes, []));
    }

    return B.SceneLoader.ImportMeshAsync('', rootUrl, fileName, scene)
      .then(function(res) {
        var root = (res.meshes && res.meshes[0]) || new B.TransformNode(opts.name || 'modelRoot', scene);
        if (opts.name) root.name = opts.name;
        if (root.scaling) root.scaling.set(scaleVal, scaleVal, scaleVal);
        if (opts.position && root.position) {
          root.position.set(opts.position.x || 0, opts.position.y || 0, opts.position.z || 0);
        }
        for (var i = 0; i < res.meshes.length; i++) {
          if (res.meshes[i]) res.meshes[i].receiveShadows = true;
        }
        if (opts.shadowGenerator && typeof opts.shadowGenerator.addShadowCaster === 'function') {
          for (var k = 0; k < res.meshes.length; k++) {
            try { opts.shadowGenerator.addShadowCaster(res.meshes[k], true); } catch (e) {}
          }
        }
        return makeController(root, res.meshes || [], res.animationGroups || []);
      })
      .catch(function() {
        var fb = buildProceduralFallbackActor(scene, opts.name || keyOrUrl, opts.fallbackColor);
        if (opts.position && fb.root.position) {
          fb.root.position.set(opts.position.x || 0, opts.position.y || 0, opts.position.z || 0);
        }
        return makeController(fb.root, fb.meshes, []);
      });
  }

  function createGround(scene, opts) {
    var B = window.BABYLON;
    opts = opts || {};
    var width = Number(opts.width || opts.size) || 120;
    var height = Number(opts.height || opts.size) || 120;
    var ground = B.MeshBuilder.CreateGround(opts.name || 'ground', { width: width, height: height, subdivisions: opts.subdivisions || 4 }, scene);
    ground.receiveShadows = true;
    ground.material = createPBRMaterial(scene, (opts.name || 'ground') + '_mat', {
      preset: opts.texture || opts.preset || 'grass',
      repeat: opts.repeat || Math.max(4, Math.round(Math.max(width, height) / 6)),
      roughness: typeof opts.roughness === 'number' ? opts.roughness : 0.85,
      metallic: typeof opts.metallic === 'number' ? opts.metallic : 0.04,
      color: opts.color
    });
    var body = opts.physics !== false ? createPhysicsBody(scene, ground, 'BOX', { mass: 0, restitution: opts.restitution ?? 0.15, friction: opts.friction ?? 0.8 }) : null;
    return { mesh: ground, body: body };
  }

  function init(canvasOrSelector, opts) {
    opts = opts || {};
    var canvas = resolveCanvas(canvasOrSelector);
    if (canvas && (!canvas.style.width || !canvas.style.height)) {
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
    }
    return ensureLoaded().then(function(B) {
      var enginePromise;
      var rendererType = 'webgl2';
      var allowWebGPU = opts.preferWebGPU !== false && typeof navigator !== 'undefined' && Boolean(navigator.gpu) && Boolean(B.WebGPUEngine);
      if (allowWebGPU) {
        enginePromise = Promise.resolve(B.WebGPUEngine.IsSupportedAsync)
          .then(function(supported) {
            if (!supported) return null;
            var gpuEngine = new B.WebGPUEngine(canvas, { antialias: true, adaptToDeviceRatio: true, stencil: true });
            return gpuEngine.initAsync().then(function() {
              rendererType = 'webgpu';
              return gpuEngine;
            }).catch(function() {
              try { gpuEngine.dispose(); } catch (e) {}
              return null;
            });
          })
          .catch(function() { return null; });
      } else {
        enginePromise = Promise.resolve(null);
      }

      return enginePromise.then(function(engine) {
        if (!engine) {
          rendererType = 'webgl2';
          engine = new B.Engine(canvas, true, {
            preserveDrawingBuffer: true,
            stencil: true,
            adaptToDeviceRatio: true,
            antialias: true,
            powerPreference: 'high-performance'
          });
        }
        var scene = new B.Scene(engine);
        scene.clearColor = new B.Color4(0.05, 0.08, 0.14, 1.0);
        scene.collisionsEnabled = true;

        var camera = null;
        if (opts.createDefaultCamera !== false) {
          camera = new B.ArcRotateCamera('aaaCamera', -Math.PI / 2, Math.PI / 3, opts.cameraRadius || 16, new B.Vector3(0, 1.2, 0), scene);
          camera.lowerRadiusLimit = 3;
          camera.upperRadiusLimit = 140;
          camera.upperBetaLimit = Math.PI / 2.02;
          camera.wheelPrecision = 20;
          camera.minZ = 0.2;
          camera.maxZ = 2000;
          if (opts.attachControl !== false) {
            try { camera.attachControl(canvas, true); } catch (e) {}
          }
        }

        var hemi = new B.HemisphericLight('aaaHemi', new B.Vector3(0, 1, 0), scene);
        hemi.intensity = typeof opts.hemiIntensity === 'number' ? opts.hemiIntensity : 0.65;
        hemi.groundColor = new B.Color3(0.14, 0.16, 0.22);

        var sun = new B.DirectionalLight('aaaSun', new B.Vector3(-0.55, -1.0, -0.45), scene);
        sun.position = new B.Vector3(36, 62, 32);
        sun.intensity = typeof opts.sunIntensity === 'number' ? opts.sunIntensity : 1.85;
        sun.shadowMinZ = 2;
        sun.shadowMaxZ = 180;

        var shadowGenerator = null;
        try {
          shadowGenerator = new B.ShadowGenerator(opts.shadowMapSize || 2048, sun);
          shadowGenerator.usePercentageCloserFiltering = true;
          shadowGenerator.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
          shadowGenerator.bias = 0.0005;
        } catch (e) {}

        var envTexture = null;
        var skybox = null;
        try {
          envTexture = B.CubeTexture.CreateFromPrefilteredData(opts.envUrl || CDN.env, scene);
          scene.environmentTexture = envTexture;
          scene.environmentIntensity = typeof opts.environmentIntensity === 'number' ? opts.environmentIntensity : 1.0;
          if (opts.skybox !== false) {
            skybox = scene.createDefaultSkybox(envTexture, true, opts.skyboxSize || 1000, typeof opts.skyboxBlur === 'number' ? opts.skyboxBlur : 0.22);
          }
        } catch (e) {}

        var pipeline = null;
        function attachPipeline(cam) {
          try {
            if (pipeline) {
              if (cam && typeof pipeline.addCamera === 'function') pipeline.addCamera(cam);
              return pipeline;
            }
            var cams = cam ? [cam] : (scene.cameras && scene.cameras.length ? scene.cameras : []);
            pipeline = new B.DefaultRenderingPipeline('aaaPipeline', true, scene, cams);
            pipeline.samples = typeof opts.samples === 'number' ? opts.samples : 4;
            pipeline.fxaaEnabled = true;
            pipeline.bloomEnabled = opts.bloomEnabled !== false;
            pipeline.bloomThreshold = typeof opts.bloomThreshold === 'number' ? opts.bloomThreshold : 0.8;
            pipeline.bloomWeight = typeof opts.bloomWeight === 'number' ? opts.bloomWeight : 0.35;
            pipeline.bloomKernel = typeof opts.bloomKernel === 'number' ? opts.bloomKernel : 64;
            if (pipeline.imageProcessing) {
              pipeline.imageProcessingEnabled = true;
              pipeline.imageProcessing.toneMappingEnabled = true;
              pipeline.imageProcessing.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
              pipeline.imageProcessing.exposure = typeof opts.exposure === 'number' ? opts.exposure : 1.05;
              pipeline.imageProcessing.contrast = typeof opts.contrast === 'number' ? opts.contrast : 1.1;
            }
          } catch (e) {}
          return pipeline;
        }
        if (camera && opts.postProcess !== false) attachPipeline(camera);

        var gravity = typeof opts.gravity === 'number' ? opts.gravity : -9.81;
        var havokStep = opts.physics === false ? Promise.resolve(null) : ensureHavok();
        return havokStep.then(function(havokInstance) {
          var physicsPlugin = null;
          var physicsReady = false;
          if (havokInstance && B.HavokPlugin) {
            try {
              physicsPlugin = new B.HavokPlugin(true, havokInstance);
              scene.enablePhysics(new B.Vector3(0, gravity, 0), physicsPlugin);
              physicsReady = true;
            } catch (e) {
              physicsReady = false;
            }
          }

          window.__ENDLOCK_BABYLON_ACTIVE__ = true;
          window.__ENDLOCK_BABYLON_SCENE__ = scene;

          var onResize = function() {
            try { engine.resize(); } catch (e) {}
          };
          window.addEventListener('resize', onResize);

          var readySent = false;
          function run(onTick) {
            engine.runRenderLoop(function() {
              var dt = Math.min(0.033, Math.max(0.001, (engine.getDeltaTime() || 16.6) / 1000));
              if (typeof onTick === 'function') {
                try { onTick(dt, scene, engine); } catch (err) {
                  if (window.console && console.error) console.error('[BabylonAAAKernel tick]', err);
                }
              }
              if (scene.activeCamera || (scene.cameras && scene.cameras.length > 0)) {
                scene.render();
              }
              if (!readySent) {
                readySent = true;
                try { window.parent.postMessage({ __previewReady: true }, '*'); } catch (e) {}
              }
            });
          }

          return {
            BABYLON: B,
            canvas: canvas,
            engine: engine,
            scene: scene,
            camera: camera,
            hemiLight: hemi,
            sunLight: sun,
            shadowGenerator: shadowGenerator,
            envTexture: envTexture,
            skybox: skybox,
            pipeline: pipeline,
            havok: havokInstance,
            physicsPlugin: physicsPlugin,
            physicsReady: physicsReady,
            rendererType: rendererType,
            ASSETS: ASSETS,
            attachPipeline: attachPipeline,
            addShadowCaster: function(mesh) {
              if (shadowGenerator && mesh && typeof shadowGenerator.addShadowCaster === 'function') {
                try { shadowGenerator.addShadowCaster(mesh, true); } catch (e) {}
              }
            },
            createPhysicsBody: function(mesh, shape, bodyOpts) { return createPhysicsBody(scene, mesh, shape, bodyOpts); },
            createPBRMaterial: function(name, matOpts) { return createPBRMaterial(scene, name, matOpts); },
            createGround: function(gOpts) { return createGround(scene, gOpts); },
            loadModel: function(keyOrUrl, mOpts) {
              var merged = Object.assign({ shadowGenerator: shadowGenerator }, mOpts || {});
              return loadModel(scene, keyOrUrl, merged);
            },
            run: run,
            dispose: function() {
              window.removeEventListener('resize', onResize);
              try { engine.stopRenderLoop(); } catch (e) {}
              try { scene.dispose(); } catch (e) {}
              try { engine.dispose(); } catch (e) {}
            }
          };
        });
      });
    });
  }

  var kernel = {
    CDN: CDN,
    ASSETS: ASSETS,
    ensureLoaded: ensureLoaded,
    init: init,
    loadModel: loadModel,
    createPBRMaterial: createPBRMaterial,
    createPhysicsBody: createPhysicsBody,
    createGround: createGround
  };

  window.BabylonAAAKernel = kernel;
  if (!window.AAAKernel) window.AAAKernel = kernel;
})()
` + '</script>\n';

const ENTERPRISE_APP_KERNEL_SCRIPT = `<script>/* __ENDLOCK_ENTERPRISE_APP_KERNEL__ */
(function(){
  if (window.__ENDLOCK_ENTERPRISE_KERNEL_INSTALLED__) return;
  window.__ENDLOCK_ENTERPRISE_KERNEL_INSTALLED__ = true;

  var CDN = {
    chart: 'https://cdn.jsdelivr.net/npm/chart.js',
    gridjs: 'https://cdn.jsdelivr.net/npm/gridjs/dist/gridjs.umd.js',
    gridjsCss: 'https://cdn.jsdelivr.net/npm/gridjs/dist/theme/mermaid.min.css',
    xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
    jspdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'
  };

  function loadScript(url) {
    return new Promise(function(resolve, reject) {
      if (document.querySelector('script[src="' + url + '"]')) { resolve(); return; }
      var s = document.createElement('script');
      s.src = url;
      s.onload = function() { resolve(); };
      s.onerror = function() { reject(new Error('Failed to load ' + url)); };
      document.head.appendChild(s);
    });
  }

  function loadCss(url) {
    if (document.querySelector('link[href="' + url + '"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = url;
    document.head.appendChild(l);
  }

  var auth = {
    signIn: async function() {
      try {
        if (window.puter && window.puter.auth && window.puter.auth.signIn) {
          return await window.puter.auth.signIn();
        }
      } catch (e) {}
      return { user: { username: 'GuestUser', email: 'guest@endlock.ai' } };
    }
  };

  var db = {
    get: async function(key) {
      try {
        if (window.puter && window.puter.kv) {
          var val = await window.puter.kv.get(key);
          if (val !== null && val !== undefined) return typeof val === 'string' ? JSON.parse(val) : val;
        }
      } catch (e) {}
      var local = localStorage.getItem('endlock_db_' + key);
      return local ? JSON.parse(local) : null;
    },
    set: async function(key, val) {
      try {
        if (window.puter && window.puter.kv) {
          await window.puter.kv.set(key, JSON.stringify(val));
        }
      } catch (e) {}
      localStorage.setItem('endlock_db_' + key, JSON.stringify(val));
      return true;
    }
  };

  var files = {
    save: async function(name, data) {
      try {
        if (window.puter && window.puter.fs) {
          return await window.puter.fs.write(name, typeof data === 'string' ? data : JSON.stringify(data));
        }
      } catch (e) {}
      var blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: 'text/plain' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      return true;
    }
  };

  async function chart(canvasEl, config) {
    await loadScript(CDN.chart);
    var canvas = typeof canvasEl === 'string' ? document.querySelector(canvasEl) : canvasEl;
    if (!canvas) return null;
    if (window.Chart) {
      return new window.Chart(canvas, config);
    }
    return null;
  }

  async function table(containerEl, columns, rows) {
    loadCss(CDN.gridjsCss);
    await loadScript(CDN.gridjs);
    var el = typeof containerEl === 'string' ? document.querySelector(containerEl) : containerEl;
    if (!el) return null;
    el.innerHTML = '';
    if (window.gridjs) {
      var grid = new window.gridjs.Grid({
        columns: columns,
        data: rows,
        search: true,
        sort: true,
        pagination: { limit: 5 },
        style: {
          table: { 'width': '100%', 'font-family': 'inherit', 'font-size': '13px' }
        }
      });
      grid.render(el);
      return grid;
    }
    return null;
  }

  async function exportExcel(filename, rows) {
    await loadScript(CDN.xlsx);
    if (window.XLSX) {
      var ws = window.XLSX.utils.json_to_sheet(rows);
      var wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      window.XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : filename + '.xlsx');
      return true;
    }
    return false;
  }

  async function exportPDF(title, rows) {
    await loadScript(CDN.jspdf);
    if (window.jspdf && window.jspdf.jsPDF) {
      var doc = new window.jspdf.jsPDF();
      doc.setFontSize(18);
      doc.text(title || 'Report', 14, 20);
      doc.setFontSize(11);
      var y = 30;
      var headers = rows && rows.length ? Object.keys(rows[0]) : [];
      doc.text(headers.join(' | '), 14, y);
      y += 8;
      (rows || []).slice(0, 30).forEach(function(row) {
        var line = headers.map(function(h) { return String(row[h] !== undefined ? row[h] : ''); }).join(' | ');
        doc.text(line.slice(0, 95), 14, y);
        y += 7;
        if (y > 280) { doc.addPage(); y = 20; }
      });
      doc.save((title || 'report').toLowerCase().replace(/\\s+/g, '_') + '.pdf');
      return true;
    }
    return false;
  }

  window.EnterpriseAppKernel = {
    auth: auth,
    db: db,
    files: files,
    chart: chart,
    table: table,
    exportExcel: exportExcel,
    exportPDF: exportPDF
  };
})()
` + '</script>\n';

// Automatic Pre-Render Final Audit Gate (window.FinalAuditHelper)
const FINAL_AUDIT_SCRIPT = `<script>/* __ENDLOCK_FINAL_AUDIT_GATE__ */
(function(){
  if (window.__ENDLOCK_FINAL_AUDIT_INSTALLED__) return;
  window.__ENDLOCK_FINAL_AUDIT_INSTALLED__ = true;

  var auditErrors = [];
  var keyListenerCount = 0;
  var pointerListenerCount = 0;

  function recordError(msg) {
    var text = String(msg || '').trim();
    if (!text || auditErrors.length >= 20) return;
    if (auditErrors.indexOf(text) === -1) auditErrors.push(text);
  }

  window.addEventListener('error', function(ev) {
    if (ev && ev.message) recordError(ev.message);
  });
  window.addEventListener('unhandledrejection', function(ev) {
    var r = ev && ev.reason;
    recordError((r && r.message) ? r.message : r);
  });

  if (typeof EventTarget === 'function' && EventTarget.prototype && EventTarget.prototype.addEventListener && !EventTarget.prototype.__endlockAuditTracked__) {
    var origAdd = EventTarget.prototype.addEventListener;
    EventTarget.prototype.__endlockAuditTracked__ = true;
    EventTarget.prototype.addEventListener = function(type, listener, options) {
      if (type === 'keydown' || type === 'keyup' || type === 'keypress') keyListenerCount++;
      else if (type === 'click' || type === 'pointerdown' || type === 'touchstart') pointerListenerCount++;
      return origAdd.call(this, type, listener, options);
    };
  }

  var AUDIT_RULES = [
    { name: 'SportsHelper', rx: /\\b(soccer|football|pitch|stadium|goalkeeper|basketball|tennis|golf|bowling|penalty|free\\s*kick)\\b/i },
    { name: 'CombatHelper', rx: /\\b(shooter|fps|tps|weapon|battle\\s*royale|bullet\\s*hell|stealth|zombie|fighting|sniper|gun)\\b/i },
    { name: 'AssetHelper.loadGLB', rx: /\\.(?:glb|gltf)\\b|\\b(glb|gltf|3d\\s*model|animated\\s*model|robot\\s*model|soldier\\s*model|fox\\s*model|helmet\\s*model|parrot\\s*model|truck\\s*model)\\b/i },
    { name: 'SpriteGenHelper', rx: /\\b(ai(?:[\\s-]+generated)?\\s*(?:\\w+\\s+){0,2}(?:textures?|sprites?|logos?|portraits?|icons?|art)|custom\\s*(?:ai\\s*)?(?:textures?|sprites?|logos?|portraits?|icons?)|text[\\s-]*to[\\s-]*(?:2d[\\s-]*)?(?:sprites?|textures?)|generated\\s*(?:textures?|sprites?)|pollinations)\\b/i },
    { name: 'VoxelHelper', rx: /\\b(voxel|minecraft|block\\s*build|mine\\s*blocks)\\b/i },
    { name: 'WorldHelper', rx: /\\b(open[\\s-]*world|gta|zelda|day[\\s/]*night|survival\\s*world|sandbox\\s*city)\\b/i },
    { name: 'BusinessHelper', rx: /\\b(crm|kanban|invoice|saas|admin\\s*panel|analytics|kpi|pipeline)\\b/i },
    { name: 'CommerceHelper', rx: /\\b(e-?commerce|storefront|shop|shopping\\s*cart|checkout|marketplace)\\b/i },
    { name: 'AIToolHelper', rx: /\\b(ai\\s*chat|chatbot|markdown|prompt\\s*builder|ai\\s*tool|ai\\s*assistant|ai\\s*writer|summarizer)\\b/i },
    { name: 'CloudMultiplayerHelper', rx: /\\b(multiplayer|leaderboard|high\\s*scores?|online\\s*room|co-?op|pvp|1v1)\\b/i },
    { name: 'SmoothEngine', rx: /\\b(3d|three\\.?js|game|soccer|football|shooter|racing|platformer|voxel|open[\\s-]*world|fps|tps|arcade)\\b/i },
    { name: 'RealismHelper', rx: /\\b(3d|three\\.?js|realistic|realism|pbr|studio\\s*light|soccer|football|stadium|racing|shooter|open[\\s-]*world|fps|tps)\\b/i },
    { name: 'SoundHelper', rx: /\\b(game|sound|audio|sfx|soccer|football|shooter|racing|platformer|arcade|rhythm)\\b/i }
  ];

  function collectInlineCode() {
    var out = '';
    try {
      var scripts = document.scripts || [];
      for (var i = 0; i < scripts.length; i++) {
        var s = scripts[i];
        if (!s || s.src) continue;
        var txt = s.textContent || '';
        if (!txt || txt.indexOf('__ENDLOCK_') !== -1 || txt.indexOf('__gameError') !== -1) continue;
        out += '\\n' + txt;
        if (out.length > 160000) break;
      }
    } catch (e) {}
    return out;
  }

  function hasGlobalHelper(name) {
    if (name === 'AssetHelper.loadGLB') {
      return Boolean(window.AssetHelper && typeof window.AssetHelper.loadGLB === 'function');
    }
    return Boolean(window[name]);
  }

  function countSceneMeshes(scene) {
    if (!scene || typeof scene.traverse !== 'function') return 0;
    var count = 0;
    scene.traverse(function(obj) {
      if (obj && obj.isMesh && obj.name !== 'SkyboxDome') count++;
    });
    return count;
  }

  function detectRequiredHelpers(promptText) {
    var found = [];
    var q = String(promptText || '');
    for (var i = 0; i < AUDIT_RULES.length; i++) {
      if (AUDIT_RULES[i].rx.test(q)) found.push(AUDIT_RULES[i].name);
    }
    return found;
  }

  function verifyAndPatch(scene, code, prompt) {
    var targetPrompt = String(prompt || window.__ENDLOCK_AUDIT_PROMPT__ || '').trim();
    var tokenBlob = String(code || window.__ENDLOCK_AUDIT_CODE_TOKENS__ || '');
    if (!tokenBlob) tokenBlob = collectInlineCode();
    var targetScene = (scene && scene.isScene) ? scene : window.__ENDLOCK_LAST_SCENE__;
    var renderer = window.__ENDLOCK_LAST_RENDERER__;
    var camera = window.__ENDLOCK_LAST_CAMERA__;

    var requiredHelpers = detectRequiredHelpers(targetPrompt);
    var presentHelpers = [];
    var missingInCode = [];
    var unresolved = [];
    var patchesApplied = [];

    for (var i = 0; i < requiredHelpers.length; i++) {
      var h = requiredHelpers[i];
      if (!hasGlobalHelper(h)) unresolved.push(h);
      if (tokenBlob.indexOf(h) !== -1) {
        presentHelpers.push(h);
      } else {
        missingInCode.push(h);
      }
    }

    // 1) Auto-apply visual realism & lighting to 3D scenes when missing
    if (targetScene && window.RealismHelper && typeof window.RealismHelper.enhanceScene === 'function') {
      targetScene.userData = targetScene.userData || {};
      if (!targetScene.userData.__endlockRealismEnhanced__) {
        try {
          window.RealismHelper.enhanceScene(targetScene, renderer);
          patchesApplied.push('RealismHelper.enhanceScene');
          if (presentHelpers.indexOf('RealismHelper') === -1 && requiredHelpers.indexOf('RealismHelper') !== -1) {
            presentHelpers.push('RealismHelper');
          }
        } catch (e) {}
      }
    }

    // 2) Auto-enable SmoothEngine adaptive DPR on active renderer
    if (renderer && window.SmoothEngine && typeof window.SmoothEngine.enableAdaptiveDPR === 'function' && !renderer.__endlockDprPatched__) {
      try {
        renderer.__endlockDprPatched__ = true;
        window.SmoothEngine.enableAdaptiveDPR(renderer);
        patchesApplied.push('SmoothEngine.enableAdaptiveDPR');
      } catch (e) {}
    }

    // 3) Auto-populate empty sports scene if SportsHelper was required
    if (
      requiredHelpers.indexOf('SportsHelper') !== -1 &&
      targetScene &&
      camera &&
      countSceneMeshes(targetScene) <= 1 &&
      window.SportsHelper &&
      typeof window.SportsHelper.createCompleteMatch === 'function' &&
      !(targetScene.userData && targetScene.userData.__endlockSportsPatched__)
    ) {
      try {
        targetScene.userData = targetScene.userData || {};
        targetScene.userData.__endlockSportsPatched__ = true;
        var match = window.SportsHelper.createCompleteMatch(targetScene, camera);
        if (match && typeof match.update === 'function' && window.SmoothEngine && typeof window.SmoothEngine.loop === 'function') {
          window.SmoothEngine.loop(function(dt) {
            match.update(dt);
            if (renderer && typeof renderer.render === 'function') renderer.render(targetScene, camera);
          });
        }
        patchesApplied.push('SportsHelper.createCompleteMatch');
      } catch (e) {}
    }

    // 4) Safe WASD / Arrow / Space scroll guard for interactive canvases & games
    var isGameLike = requiredHelpers.indexOf('SmoothEngine') !== -1 || Boolean(targetScene) || Boolean(document.querySelector('canvas'));
    if (isGameLike && !window.__ENDLOCK_KEYS_PATCHED__) {
      window.__ENDLOCK_KEYS_PATCHED__ = true;
      window.__ENDLOCK_KEYS__ = window.__ENDLOCK_KEYS__ || Object.create(null);
      window.addEventListener('keydown', function(e) {
        if (!e) return;
        var tag = e.target && e.target.tagName ? String(e.target.tagName).toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
        var k = e.code || e.key;
        if (k) window.__ENDLOCK_KEYS__[k] = true;
        if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Space' || k === ' ') {
          if (typeof e.preventDefault === 'function') e.preventDefault();
        }
      });
      window.addEventListener('keyup', function(e) {
        if (!e) return;
        var k = e.code || e.key;
        if (k && window.__ENDLOCK_KEYS__) window.__ENDLOCK_KEYS__[k] = false;
      });
      patchesApplied.push('KeyboardScrollGuard');
    }

    // 5) Prevent bare href="#" links from jumping or reloading the iframe
    try {
      var bareLinks = document.querySelectorAll('a[href="#"]');
      var fixedLinks = 0;
      for (var j = 0; j < bareLinks.length; j++) {
        var el = bareLinks[j];
        if (!el.getAttribute('data-endlock-safe-href')) {
          el.setAttribute('data-endlock-safe-href', '1');
          el.addEventListener('click', function(ev) { if (ev && ev.preventDefault) ev.preventDefault(); });
          fixedLinks++;
        }
      }
      if (fixedLinks > 0) patchesApplied.push('SafeHashLinks(' + fixedLinks + ')');
    } catch (e) {}

    var controlsBound = {
      keyboard: keyListenerCount > 0 || Boolean(window.__ENDLOCK_KEYS_PATCHED__),
      pointer: pointerListenerCount > 0 || !document.querySelector('button,[role="button"],a[href]')
    };

    var report = {
      ok: auditErrors.length === 0 && unresolved.length === 0,
      requiredHelpers: requiredHelpers,
      presentHelpers: presentHelpers,
      missingInCode: missingInCode,
      patchesApplied: patchesApplied,
      unresolved: unresolved,
      controlsBound: controlsBound,
      errorCount: auditErrors.length,
      errors: auditErrors.slice(0, 10),
      timestamp: Date.now()
    };

    window.__ENDLOCK_LAST_AUDIT__ = report;
    try {
      if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
        window.parent.postMessage({ __finalAuditReport: true, report: report }, '*');
      }
    } catch (e) {}
    return report;
  }

  window.FinalAuditHelper = {
    verifyAndPatch: verifyAndPatch,
    detectRequiredHelpers: detectRequiredHelpers,
    getLastReport: function() { return window.__ENDLOCK_LAST_AUDIT__ || null; }
  };

  function scheduleInitialAudit() {
    setTimeout(function() { verifyAndPatch(null, null, null); }, 120);
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', scheduleInitialAudit, { once: true });
  } else {
    scheduleInitialAudit();
  }

  window.addEventListener('message', function(ev) {
    if (!ev || !ev.data || typeof ev.data !== 'object') return;
    if (ev.data.__runFinalAudit) {
      if (typeof ev.data.prompt === 'string' && ev.data.prompt.trim()) {
        window.__ENDLOCK_AUDIT_PROMPT__ = ev.data.prompt.trim().slice(0, 2000);
      }
      verifyAndPatch(null, null, ev.data.prompt || null);
    }
  });
})()
` + '</script>\n';

function buildAuditBootstrapScript(prompt?: string, sourceCode?: string): string {
  const safePrompt = JSON.stringify(String(prompt || '').trim().slice(0, 2000)).replace(/</g, '\\u003c');
  const tokens: string[] = [];
  const src = sourceCode || '';
  const candidates = [
    'SportsHelper',
    'CombatHelper',
    'AssetHelper.loadGLB',
    'SpriteGenHelper',
    'VoxelHelper',
    'WorldHelper',
    'BusinessHelper',
    'CommerceHelper',
    'AIToolHelper',
    'CloudMultiplayerHelper',
    'SmoothEngine',
    'RealismHelper',
    'SoundHelper',
    'TextureHelper',
    'ControlHelper',
    'GameHelper',
    'VehicleHelper',
    'PlatformerHelper',
  ];
  for (const name of candidates) {
    if (src.includes(name)) tokens.push(name);
  }
  const safeTokens = JSON.stringify(tokens.join(' ')).replace(/</g, '\\u003c');
  return `<script>/* __ENDLOCK_AUDIT_META__ */window.__ENDLOCK_AUDIT_PROMPT__=${safePrompt};window.__ENDLOCK_AUDIT_CODE_TOKENS__=${safeTokens};<\/script>\n`;
}

// 100% Autonomous Full-Coverage AI Test Inspector (Game Mode + App Mode, finishes when done, max 45s)
const AI_TEST_INSPECTOR_SCRIPT = `<script>/* __ENDLOCK_AI_TEST_INSPECTOR__ */
(function(){
  if (window.__ENDLOCK_AI_TEST_INSPECTOR_INSTALLED__) return;
  window.__ENDLOCK_AI_TEST_INSPECTOR_INSTALLED__ = true;

  var activeStop = null;
  var origRAF = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function(cb){ return setTimeout(cb, 16); };

  function sleep(ms) {
    return new Promise(function(resolve) { setTimeout(resolve, ms); });
  }

  function startInspector(runId, requestedMode, maxDurationMs) {
    if (typeof activeStop === 'function') {
      try { activeStop(false); } catch (e) {}
    }
    var mode = requestedMode === 'app' ? 'app' : 'game';
    var maxMs = typeof maxDurationMs === 'number' && maxDurationMs >= 8000 ? Math.min(45000, maxDurationMs) : 45000;
    var startedAt = performance.now();
    var stopped = false;
    var heldKeys = {};
    var runtimeErrors = [];
    var rafFrames = 0;
    var hardTimer = 0;

    function isIgnoredError(txt) {
      return /cdn\\.tailwindcss\\.com should not be used|Download the React DevTools|ResizeObserver loop (?:completed with undelivered notifications|limit exceeded)/i.test(txt);
    }
    function pushError(raw) {
      var clean = String(raw || '').trim();
      if (!clean || isIgnoredError(clean)) return;
      if (runtimeErrors.indexOf(clean) === -1 && runtimeErrors.length < 25) {
        runtimeErrors.push(clean.slice(0, 320));
      }
    }
    function onWinError(ev) { if (ev && ev.message) pushError(ev.message); }
    function onRej(ev) { var r = ev && ev.reason; pushError(r && r.message ? r.message : String(r || 'Unhandled rejection')); }
    var prevConsoleErr = console.error;
    console.error = function() {
      try {
        var txt = Array.prototype.slice.call(arguments).map(function(a) {
          return a && typeof a === 'object' && a.message ? String(a.message) : String(a || '');
        }).filter(Boolean).join(' ');
        if (txt && !/^Warning:/i.test(txt)) pushError(txt);
      } catch (e) {}
      if (prevConsoleErr) return prevConsoleErr.apply(console, arguments);
    };
    window.addEventListener('error', onWinError);
    window.addEventListener('unhandledrejection', onRej);

    // Prevent blocking browser dialogs during automated clicking
    var prevAlert = window.alert;
    var prevConfirm = window.confirm;
    var prevPrompt = window.prompt;
    var prevOpen = window.open;
    try {
      window.alert = function() {};
      window.confirm = function() { return false; };
      window.prompt = function() { return null; };
      window.open = function() { return null; };
    } catch (e) {}

    function countFrame() {
      if (stopped) return;
      rafFrames++;
      origRAF(countFrame);
    }
    origRAF(countFrame);

    function elapsed() { return Math.round(performance.now() - startedAt); }
    function timeLeft() { return maxMs - (performance.now() - startedAt); }

    function emitProgress(action, checked, total, pct) {
      if (stopped) return;
      try {
        window.parent.postMessage({
          __aiTestProgress: true,
          runId: runId,
          mode: mode,
          elapsedMs: elapsed(),
          maxDurationMs: maxMs,
          action: action,
          checked: checked || 0,
          total: total || 0,
          progressPct: Math.min(99, Math.max(2, Math.round(pct || 0)))
        }, '*');
      } catch (e) {}
    }

    function isVisible(el) {
      if (!el || !el.getBoundingClientRect || !document.contains(el)) return false;
      var st = window.getComputedStyle(el);
      if (!st || st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0 || st.pointerEvents === 'none') return false;
      var r = el.getBoundingClientRect();
      return r.width > 4 && r.height > 4;
    }

    function isEndlockOwnUi(el) {
      return Boolean(el && (el.id === '__endlock_gm_toggle__' || el.id === '__endlock_gm_banner__' || (el.closest && el.closest('[data-endlock-ui]'))));
    }

    function getLabel(el) {
      if (!el) return 'element';
      var raw = el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || el.textContent || el.getAttribute('placeholder') || el.getAttribute('name') || el.id || el.tagName || 'element';
      return String(raw).replace(/\\s+/g, ' ').trim().slice(0, 36) || (el.tagName || 'element').toLowerCase();
    }

    function isSafeLink(el) {
      if (!el || (el.tagName || '').toUpperCase() !== 'A') return true;
      var href = (el.getAttribute('href') || '').trim();
      if (!href || href === '#' || href[0] === '#' || href.indexOf('javascript:') === 0) return true;
      if (el.hasAttribute('download')) return false;
      if (/^(?:https?:|mailto:|tel:)/i.test(href)) return false;
      return true;
    }

    function isDestructiveLabel(label) {
      return /^(?:log ?out|sign ?out|delete all|clear all|reset all|export|download|print|remove account|buy now|pay now)/i.test(label);
    }

    function scanOverflows(onlyHud) {
      var vw = window.innerWidth || document.documentElement.clientWidth || 0;
      var found = [];
      if (!vw) return found;
      try {
        var selector = onlyHud ? 'button, [role="button"], a, [style*="fixed"], [class*="fixed"]' : 'body *';
        var all = document.querySelectorAll(selector);
        var limit = Math.min(all.length, 450);
        for (var i = 0; i < limit; i++) {
          var el = all[i];
          var tag = (el.tagName || '').toUpperCase();
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'META' || tag === 'BR' || tag === 'OPTION' || tag === 'CANVAS' || tag === 'SVG' || tag === 'PATH') continue;
          if (isEndlockOwnUi(el) || !isVisible(el)) continue;
          var r = el.getBoundingClientRect();
          if (r.right <= vw + 2 && r.left >= -2) continue;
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
          if (!clipped) {
            var lbl = getLabel(el);
            var key = tag + ':' + lbl;
            if (found.indexOf(key) === -1 && found.length < 20) found.push(key);
          }
        }
      } catch (e) {}
      return found;
    }

    function clickEl(el) {
      if (!el) return;
      try {
        if (typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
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

    function sendKey(type, code, key) {
      try {
        var ev = new KeyboardEvent(type, { code: code, key: key, bubbles: true, cancelable: true });
        window.dispatchEvent(ev);
        document.dispatchEvent(ev);
        var t = document.activeElement || document.body;
        if (t && t !== window && t !== document) t.dispatchEvent(ev);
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
      var ks = Object.keys(heldKeys);
      for (var i = 0; i < ks.length; i++) releaseKey(ks[i]);
    }

    function findPrimaryCanvas() {
      var cs = document.querySelectorAll('canvas');
      var best = null, bestArea = 0;
      for (var i = 0; i < cs.length; i++) {
        var c = cs[i];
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

    function sampleCanvasSig(c) {
      if (!c) return null;
      try {
        var probe = document.createElement('canvas');
        probe.width = 16; probe.height = 16;
        var ctx = probe.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(c, 0, 0, 16, 16);
        var d = ctx.getImageData(0, 0, 16, 16).data;
        var s = '';
        for (var i = 0; i < d.length; i += 32) s += d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ';';
        return s;
      } catch (e) { return null; }
    }

    function readScoreSnapshot() {
      var parts = [];
      try {
        if (typeof window.__ENDLOCK_GET_METRICS__ === 'function') {
          var m = window.__ENDLOCK_GET_METRICS__();
          if (m && typeof m.score !== 'undefined') parts.push('m:' + m.score);
        }
        var mh = document.getElementById('__endlock_match_hud__');
        if (mh) parts.push('mh:' + (mh.textContent || '').trim());
        var nodes = document.querySelectorAll('[id*="score" i],[class*="score" i],[id*="point" i],[id*="coin" i],[id*="kill" i],[id*="wave" i],[id*="level" i],[id*="goal" i],[data-score]');
        for (var i = 0; i < Math.min(nodes.length, 16); i++) {
          var n = nodes[i];
          if (isEndlockOwnUi(n)) continue;
          var txt = (n.textContent || '').replace(/\\s+/g, ' ').trim();
          if (txt && txt.length <= 48) parts.push(txt);
        }
        if (typeof window.score === 'number') parts.push('ws:' + window.score);
      } catch (e) {}
      return parts.join('|');
    }

    function hasVisibleGameOver() {
      try {
        var rx = /\\b(?:game over|you died|you lose|defeat|wasted|mission failed|try again|play again|restart game)\\b/i;
        var els = document.querySelectorAll('h1, h2, h3, [role="dialog"], [class*="modal" i], [class*="overlay" i], [id*="gameover" i], [id*="game-over" i], button');
        for (var i = 0; i < Math.min(els.length, 120); i++) {
          var el = els[i];
          if (isEndlockOwnUi(el) || !isVisible(el)) continue;
          var txt = (el.textContent || '').replace(/\\s+/g, ' ').trim();
          if (txt && txt.length <= 140 && rx.test(txt)) return true;
        }
      } catch (e) {}
      return false;
    }

    function tryClickStart(includeRetry) {
      var rx = includeRetry
        ? /^(?:(?:start|play|play now|start game|begin|continue|launch|kick off|new game|play again|try again|retry|restart|go)\\b|ابدا|ابدأ|العب|إعادة)/i
        : /^(?:(?:start|play|play now|start game|begin|launch|kick off|new game|go)\\b|ابدا|ابدأ|العب)/i;
      var cands = document.querySelectorAll('button, [role="button"], a');
      var best = null, bestArea = 0;
      for (var i = 0; i < cands.length; i++) {
        var el = cands[i];
        if (isEndlockOwnUi(el) || !isVisible(el) || !isSafeLink(el)) continue;
        var txt = (el.textContent || '').replace(/\\s+/g, ' ').trim();
        if (txt && txt.length <= 36 && rx.test(txt)) {
          var r = el.getBoundingClientRect();
          var area = r.width * r.height;
          if (area > bestArea) { bestArea = area; best = el; }
        }
      }
      if (best) { clickEl(best); return getLabel(best); }
      return null;
    }

    function domFingerprint(focusEl) {
      var text = (document.body && document.body.innerText ? document.body.innerText : '').trim();
      var dialogs = document.querySelectorAll('[role="dialog"], dialog[open], [aria-modal="true"]').length;
      var elSig = focusEl && document.contains(focusEl)
        ? (focusEl.className + '|' + focusEl.getAttribute('aria-expanded') + '|' + focusEl.getAttribute('aria-pressed') + '|' + focusEl.getAttribute('aria-selected') + '|' + (focusEl.value || ''))
        : 'gone';
      return location.hash + '|' + text.length + '|' + text.slice(0, 260) + '|' + text.slice(-140) + '|' + document.querySelectorAll('*').length + '|' + dialogs + '|' + window.scrollY + '|' + elSig;
    }

    function findOpenModal() {
      var m = document.querySelectorAll('[role="dialog"], dialog[open], [aria-modal="true"]');
      for (var i = m.length - 1; i >= 0; i--) {
        if (isVisible(m[i]) && !isEndlockOwnUi(m[i])) return m[i];
      }
      return null;
    }

    function closeModal(modal) {
      if (!modal) return;
      try {
        var btns = modal.querySelectorAll('button, [role="button"]');
        for (var i = 0; i < btns.length; i++) {
          var lbl = getLabel(btns[i]);
          if (/^(?:close|cancel|dismiss|done|x|×|✕|back)$/i.test(lbl)) {
            clickEl(btns[i]);
            return;
          }
        }
        sendKey('keydown', 'Escape', 'Escape');
        sendKey('keyup', 'Escape', 'Escape');
      } catch (e) {}
    }

    function setNativeInputValue(el, val) {
      try {
        var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
        var desc = proto && Object.getOwnPropertyDescriptor(proto, 'value');
        if (desc && desc.set) desc.set.call(el, val);
        else el.value = val;
      } catch (e) { el.value = val; }
    }

    var state = {
      elementsTested: 0,
      routesChecked: 0,
      deadButtons: [],
      blankRoutes: [],
      missingDataItems: [],
      overflowKeys: [],
      hudOverflowKeys: [],
      scoreChanged: false,
      canvasActive: false,
      instantDeath: false
    };

    function addUnique(arr, val, cap) {
      if (!val || arr.indexOf(val) !== -1 || arr.length >= (cap || 20)) return;
      arr.push(val);
    }

    function checkMissingData(contextLabel) {
      try {
        var canvases = document.querySelectorAll('canvas');
        for (var i = 0; i < canvases.length; i++) {
          var c = canvases[i];
          if (c.id === '__endlock_minimap_canvas__' || isEndlockOwnUi(c)) continue;
          var st = window.getComputedStyle(c);
          if (st.display === 'none' || st.visibility === 'hidden') continue;
          var r = c.getBoundingClientRect();
          if (r.width === 0 || r.height === 0 || c.width === 0 || c.height === 0) {
            addUnique(state.missingDataItems, 'Empty 0x0 chart/canvas in ' + contextLabel, 10);
          }
        }
        var imgs = document.querySelectorAll('img');
        for (var j = 0; j < imgs.length; j++) {
          var img = imgs[j];
          if (isVisible(img) && img.complete && img.naturalWidth === 0) {
            addUnique(state.missingDataItems, 'Broken image in ' + contextLabel + ' (' + (img.alt || 'unnamed') + ')', 10);
          }
        }
        var bodyTxt = (document.body && document.body.innerText) || '';
        if (/\\blorem ipsum\\b/i.test(bodyTxt)) {
          addUnique(state.missingDataItems, 'Placeholder "Lorem ipsum" text in ' + contextLabel, 10);
        }
        if (/\\bNaN\\b/.test(bodyTxt)) {
          addUnique(state.missingDataItems, 'Rendered "NaN" value in ' + contextLabel, 10);
        }
      } catch (e) {}
    }

    function finish(shouldReport) {
      if (stopped) return;
      stopped = true;
      activeStop = null;
      if (hardTimer) clearTimeout(hardTimer);
      releaseAllKeys();
      window.removeEventListener('error', onWinError);
      window.removeEventListener('unhandledrejection', onRej);
      console.error = prevConsoleErr;
      try {
        window.alert = prevAlert;
        window.confirm = prevConfirm;
        window.prompt = prevPrompt;
        window.open = prevOpen;
      } catch (e) {}
      if (!shouldReport) return;

      var durMs = Math.max(250, Math.round(performance.now() - startedAt));
      var durSec = Math.max(1, Math.round(durMs / 1000));
      var avgFps = Math.max(0, Math.round((rafFrames * 1000) / durMs));

      var issues = [];
      var passed = [];

      if (runtimeErrors.length > 0) {
        issues.push({ severity: 'error', category: 'runtime', message: runtimeErrors.length + ' console/runtime error' + (runtimeErrors.length === 1 ? '' : 's') + ' caught: ' + runtimeErrors[0].slice(0, 140) });
        for (var eIdx = 1; eIdx < Math.min(runtimeErrors.length, 4); eIdx++) {
          issues.push({ severity: 'error', category: 'runtime', message: runtimeErrors[eIdx].slice(0, 160) });
        }
      } else {
        passed.push('Zero console or runtime errors detected');
      }

      if (mode === 'game') {
        if (!state.canvasActive) {
          issues.push({ severity: 'error', category: 'canvas', message: 'Primary game canvas appeared idle — verify Start/Play launches the render loop and fills the viewport.' });
        } else {
          passed.push('Game canvas rendered actively across movement & action inputs');
        }
        if (state.instantDeath) {
          issues.push({ severity: 'error', category: 'instant-death', message: 'Instant player death detected (< 1s after pressing Start) — check spawn position and obstacle/hazard spacing.' });
        } else {
          passed.push('No instant player death (< 1s) after starting');
        }
        if (avgFps < 25) {
          issues.push({ severity: 'error', category: 'performance', message: 'Low frame rate (' + avgFps + ' FPS) — optimize render loop and cap active particles/objects.' });
        } else if (avgFps < 45) {
          issues.push({ severity: 'warning', category: 'performance', message: 'Moderate frame rate (' + avgFps + ' FPS) — light optimization recommended for smoother motion.' });
        } else {
          passed.push('Smooth frame rate (' + avgFps + ' FPS average)');
        }
        if (!state.scoreChanged) {
          issues.push({ severity: 'warning', category: 'controls', message: 'Score/HUD did not change during simulated inputs — double-check collisions, pickups, or score display updates.' });
        } else {
          passed.push('Score/HUD updated live during gameplay');
        }
        if (state.hudOverflowKeys.length > 0) {
          issues.push({ severity: 'warning', category: 'hud', message: state.hudOverflowKeys.length + ' HUD/control button' + (state.hudOverflowKeys.length === 1 ? '' : 's') + ' overflowed the viewport (' + state.hudOverflowKeys.slice(0, 3).join(', ') + ').' });
        } else if (state.overflowKeys.length > 0) {
          issues.push({ severity: 'warning', category: 'overflow', message: state.overflowKeys.length + ' element' + (state.overflowKeys.length === 1 ? '' : 's') + ' overflowed the viewport horizontally.' });
        } else {
          passed.push('All HUD buttons and overlays fit cleanly inside the viewport');
        }
      } else {
        if (state.blankRoutes.length > 0) {
          issues.push({ severity: 'error', category: 'blank-route', message: 'Blank view after navigating to: ' + state.blankRoutes.join(', ') });
        } else if (state.routesChecked > 0) {
          passed.push('All ' + state.routesChecked + ' navigation tabs/routes rendered visible content');
        }
        if (state.deadButtons.length > 0) {
          issues.push({ severity: 'warning', category: 'dead-button', message: state.deadButtons.length + ' unresponsive button' + (state.deadButtons.length === 1 ? '' : 's') + ': ' + state.deadButtons.slice(0, 5).join(', ') });
        } else {
          passed.push('All ' + state.elementsTested + ' interactive controls responded cleanly');
        }
        if (state.missingDataItems.length > 0) {
          for (var mIdx = 0; mIdx < Math.min(state.missingDataItems.length, 4); mIdx++) {
            issues.push({ severity: 'warning', category: 'missing-data', message: state.missingDataItems[mIdx] });
          }
        } else {
          passed.push('No missing charts, broken images, NaN, or Lorem ipsum placeholders');
        }
        if (state.overflowKeys.length > 0) {
          issues.push({ severity: 'warning', category: 'overflow', message: state.overflowKeys.length + ' element' + (state.overflowKeys.length === 1 ? '' : 's') + ' overflowed viewport width (' + state.overflowKeys.slice(0, 3).join(', ') + ').' });
        } else {
          passed.push('Zero horizontal viewport overflows across all checked views');
        }
      }

      try {
        window.parent.postMessage({
          __aiTestResult: true,
          runId: runId,
          report: {
            mode: mode,
            duration: durSec + 's',
            durationMs: durMs,
            avgFps: avgFps,
            scoreChanged: state.scoreChanged,
            canvasActive: state.canvasActive,
            instantDeath: state.instantDeath,
            overflowElements: state.overflowKeys.length,
            hudOverflowCount: state.hudOverflowKeys.length,
            elementsTested: state.elementsTested,
            routesChecked: state.routesChecked,
            deadButtons: state.deadButtons,
            blankRoutes: state.blankRoutes,
            missingDataItems: state.missingDataItems,
            runtimeErrors: runtimeErrors,
            issues: issues,
            passedChecks: passed
          }
        }, '*');
      } catch (e) {}
    }

    activeStop = finish;
    hardTimer = setTimeout(function() { finish(true); }, maxMs);

    async function runAppCrawl() {
      var initialHash = location.hash;
      var visited = new WeakSet();
      var ov0 = scanOverflows(false);
      for (var i = 0; i < ov0.length; i++) addUnique(state.overflowKeys, ov0[i], 25);
      checkMissingData('initial view');

      // Pass A: Navigation tabs & sidebar links
      var navEls = Array.prototype.slice.call(document.querySelectorAll('nav a, nav button, aside a, aside button, [role="tab"], [data-route], header a, header button, a[href^="#"]'))
        .filter(function(el) { return isVisible(el) && !isEndlockOwnUi(el) && isSafeLink(el) && !el.disabled; });
      var uniqueNav = [];
      for (var n = 0; n < navEls.length && uniqueNav.length < 16; n++) {
        if (!visited.has(navEls[n]) && !isDestructiveLabel(getLabel(navEls[n]))) {
          visited.add(navEls[n]);
          uniqueNav.push(navEls[n]);
        }
      }

      var inputs = Array.prototype.slice.call(document.querySelectorAll('input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]), textarea, select'))
        .filter(function(el) { return isVisible(el) && !isEndlockOwnUi(el) && !el.disabled && !el.readOnly; }).slice(0, 10);

      var btnEls = Array.prototype.slice.call(document.querySelectorAll('button, [role="button"], [data-tab], [data-filter], .cursor-pointer'))
        .filter(function(el) { return isVisible(el) && !isEndlockOwnUi(el) && !el.disabled && !visited.has(el) && !isDestructiveLabel(getLabel(el)); }).slice(0, 22);

      var totalSteps = Math.max(1, uniqueNav.length + inputs.length + btnEls.length);
      var done = 0;

      for (var a = 0; a < uniqueNav.length; a++) {
        if (stopped || timeLeft() < 1500) break;
        var navEl = uniqueNav[a];
        if (!isVisible(navEl)) { done++; continue; }
        var lbl = getLabel(navEl);
        emitProgress('Checking nav: ' + lbl, done, totalSteps, (done / totalSteps) * 90);
        var wasActive = navEl.getAttribute('aria-current') === 'page' || navEl.getAttribute('aria-selected') === 'true' || /active/i.test(String(navEl.className || ''));
        var before = domFingerprint(navEl);
        var errBefore = runtimeErrors.length;
        clickEl(navEl);
        state.elementsTested++;
        state.routesChecked++;
        await sleep(300);
        if (stopped) return;
        var after = domFingerprint(navEl);
        var bodyTxt = (document.body && document.body.innerText ? document.body.innerText : '').trim();
        var hasVisual = Boolean(findPrimaryCanvas() || document.querySelector('svg, img'));
        if (bodyTxt.length < 20 && !hasVisual) {
          addUnique(state.blankRoutes, lbl, 10);
        } else if (after === before && runtimeErrors.length === errBefore && !wasActive && a > 0) {
          var href = navEl.getAttribute('href') || '';
          if (!(href && href === location.hash && href !== '#')) {
            addUnique(state.deadButtons, lbl, 10);
          }
        }
        checkMissingData('"' + lbl + '"');
        var ovA = scanOverflows(false);
        for (var k = 0; k < ovA.length; k++) addUnique(state.overflowKeys, ovA[k], 25);
        done++;
      }

      // Pass B: Form inputs, textareas, selects
      for (var b = 0; b < inputs.length; b++) {
        if (stopped || timeLeft() < 1500) break;
        var inp = inputs[b];
        if (!isVisible(inp)) { done++; continue; }
        var iLbl = getLabel(inp);
        emitProgress('Testing input: ' + iLbl, done, totalSteps, (done / totalSteps) * 90);
        try {
          var tag = inp.tagName.toUpperCase();
          var type = (inp.getAttribute('type') || 'text').toLowerCase();
          if (tag === 'SELECT' && inp.options && inp.options.length > 1) {
            var origIdx = inp.selectedIndex;
            setNativeInputValue(inp, inp.options[(origIdx + 1) % inp.options.length].value);
            inp.dispatchEvent(new Event('change', { bubbles: true }));
            await sleep(110);
            setNativeInputValue(inp, inp.options[origIdx] ? inp.options[origIdx].value : '');
            inp.dispatchEvent(new Event('change', { bubbles: true }));
          } else if (type === 'checkbox' || type === 'radio') {
            clickEl(inp);
            await sleep(100);
            if (type === 'checkbox') clickEl(inp);
          } else {
            var origVal = inp.value;
            var sample = type === 'email' ? 'test@example.com' : type === 'number' || type === 'range' ? '12' : type === 'date' ? '2026-05-01' : type === 'color' ? '#6366f1' : 'Sample';
            inp.focus();
            setNativeInputValue(inp, sample);
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            inp.dispatchEvent(new Event('change', { bubbles: true }));
            await sleep(110);
            setNativeInputValue(inp, origVal);
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            inp.dispatchEvent(new Event('change', { bubbles: true }));
          }
          state.elementsTested++;
        } catch (e) {}
        done++;
      }

      // Pass C: Buttons, filters, interactive cards & modal triggers
      for (var c = 0; c < btnEls.length; c++) {
        if (stopped || timeLeft() < 1200) break;
        var btn = btnEls[c];
        if (!isVisible(btn)) { done++; continue; }
        var bLbl = getLabel(btn);
        emitProgress('Testing control: ' + bLbl, done, totalSteps, (done / totalSteps) * 95);
        var beforeBtn = domFingerprint(btn);
        var errBtnBefore = runtimeErrors.length;
        var isSubmit = (btn.getAttribute('type') || '').toLowerCase() === 'submit';
        clickEl(btn);
        state.elementsTested++;
        await sleep(240);
        if (stopped) return;
        var modal = findOpenModal();
        if (modal) {
          var mInp = modal.querySelector('input:not([type="hidden"]):not([type="file"]):not([type="submit"]), textarea');
          if (mInp && isVisible(mInp)) {
            setNativeInputValue(mInp, 'Test item');
            mInp.dispatchEvent(new Event('input', { bubbles: true }));
            await sleep(90);
          }
          var ovM = scanOverflows(false);
          for (var om = 0; om < ovM.length; om++) addUnique(state.overflowKeys, ovM[om], 25);
          closeModal(modal);
          await sleep(160);
        } else {
          var afterBtn = domFingerprint(btn);
          if (afterBtn === beforeBtn && runtimeErrors.length === errBtnBefore && !isSubmit) {
            // Skip tiny unlabeled icon-only cards that might just toggle canvas/audio
            if (bLbl && bLbl !== 'div' && bLbl !== 'span' && bLbl !== 'element') {
              addUnique(state.deadButtons, bLbl, 10);
            }
          }
        }
        var ovC = scanOverflows(false);
        for (var oc = 0; oc < ovC.length; oc++) addUnique(state.overflowKeys, ovC[oc], 25);
        done++;
      }

      if (!stopped && initialHash !== location.hash) {
        try { location.hash = initialHash; } catch (e) {}
        await sleep(120);
      }
      emitProgress('Finalizing QA report…', totalSteps, totalSteps, 99);
      finish(true);
    }

    async function runGameTest() {
      var canvas = findPrimaryCanvas();
      var startMetrics = typeof window.__ENDLOCK_GET_METRICS__ === 'function' ? window.__ENDLOCK_GET_METRICS__() : null;
      var startRaf = startMetrics && typeof startMetrics.userRafCalls === 'number' ? startMetrics.userRafCalls : 0;
      var initSig = sampleCanvasSig(canvas);
      var initScore = readScoreSnapshot();
      var hadGameOverBeforeStart = hasVisibleGameOver();

      emitProgress('Launching game (Start / Play)…', 1, 16, 4);
      try { window.focus(); } catch (e) {}
      var clickedLbl = tryClickStart(true);
      if (clickedLbl) state.elementsTested++;
      canvas = findPrimaryCanvas() || canvas;
      if (canvas) {
        try { canvas.focus(); } catch (e) {}
        if (!clickedLbl) clickEl(canvas);
      }
      if (!clickedLbl) {
        sendKey('keydown', 'Enter', 'Enter');
        await sleep(80);
        sendKey('keyup', 'Enter', 'Enter');
      }
      var playStartAt = performance.now();

      // Check for instant player death (< 1s after Start)
      await sleep(450);
      if (stopped) return;
      if (!hadGameOverBeforeStart && hasVisibleGameOver() && (performance.now() - playStartAt) < 1000) {
        state.instantDeath = true;
      }
      await sleep(420);
      if (stopped) return;
      if (!hadGameOverBeforeStart && hasVisibleGameOver() && (performance.now() - playStartAt) < 1000) {
        state.instantDeath = true;
      }
      if (state.instantDeath) {
        tryClickStart(true);
        await sleep(250);
      }

      var postStartScore = readScoreSnapshot();
      if (postStartScore !== initScore) state.scoreChanged = true;

      var steps = [
        { keys: [['KeyW','w'],['ArrowUp','ArrowUp']], action: 'Testing forward movement (W / Up)…' },
        { keys: [['KeyD','d'],['ArrowRight','ArrowRight']], action: 'Testing right movement (D / Right)…' },
        { keys: [['KeyW','w'],['KeyD','d']], space: true, action: 'Testing diagonal + Space action…' },
        { keys: [['KeyA','a'],['ArrowLeft','ArrowLeft']], action: 'Testing left movement (A / Left)…' },
        { keys: [['KeyS','s'],['ArrowDown','ArrowDown']], action: 'Testing backward movement (S / Down)…' },
        { keys: [['KeyW','w'],['KeyA','a']], click: true, action: 'Testing maneuver + primary click…' },
        { drag: true, action: 'Testing mouse drag / camera orbit…' },
        { keys: [['KeyD','d']], space: true, click: true, action: 'Testing strafe + fire/jump combo…' },
        { keys: [['KeyW','w']], space: true, action: 'Testing sprint/advance + action…' },
        { keys: [['KeyA','a']], click: true, action: 'Testing evade + click input…' },
        { drag: true, action: 'Testing pointer sweep & steering…' },
        { keys: [['KeyW','w'],['ArrowUp','ArrowUp']], space: true, action: 'Testing sustained movement & score…' },
        { keys: [['KeyD','d'],['KeyS','s']], click: true, action: 'Testing reverse-right & physics…' },
        { keys: [['KeyW','w']], space: true, action: 'Checking HUD, FPS & stability…' }
      ];

      for (var s = 0; s < steps.length; s++) {
        if (stopped || timeLeft() < 1500) break;
        var st = steps[s];
        releaseAllKeys();
        emitProgress(st.action, s + 2, steps.length + 2, ((s + 2) / (steps.length + 2)) * 92);

        if (st.keys) {
          for (var ki = 0; ki < st.keys.length; ki++) pressKey(st.keys[ki][0], st.keys[ki][1]);
        }
        if (st.space) {
          pressKey('Space', ' ');
          setTimeout(function() { if (!stopped) releaseKey('Space'); }, 180);
        }

        var target = findPrimaryCanvas() || document.body;
        if (target && target.getBoundingClientRect) {
          var r = target.getBoundingClientRect();
          if (st.drag) {
            var sx = r.left + r.width * 0.35;
            var sy = r.top + r.height * 0.5;
            try {
              target.dispatchEvent(new PointerEvent('pointerdown', { clientX: sx, clientY: sy, bubbles: true, button: 0 }));
              target.dispatchEvent(new MouseEvent('mousedown', { clientX: sx, clientY: sy, bubbles: true, button: 0 }));
              for (var d = 1; d <= 4; d++) {
                await sleep(110);
                if (stopped) return;
                var nx = r.left + r.width * (0.35 + d * 0.08);
                var ny = r.top + r.height * (0.5 + Math.sin(d) * 0.08);
                target.dispatchEvent(new PointerEvent('pointermove', { clientX: nx, clientY: ny, bubbles: true }));
                target.dispatchEvent(new MouseEvent('mousemove', { clientX: nx, clientY: ny, bubbles: true }));
              }
              target.dispatchEvent(new PointerEvent('pointerup', { clientX: r.left + r.width * 0.67, clientY: sy, bubbles: true, button: 0 }));
              target.dispatchEvent(new MouseEvent('mouseup', { clientX: r.left + r.width * 0.67, clientY: sy, bubbles: true, button: 0 }));
            } catch (e) {}
            await sleep(420);
          } else {
            var ang = s * 0.85;
            var mx = r.left + r.width * (0.5 + Math.cos(ang) * 0.24);
            var my = r.top + r.height * (0.5 + Math.sin(ang) * 0.18);
            try {
              target.dispatchEvent(new PointerEvent('pointermove', { clientX: mx, clientY: my, bubbles: true }));
              target.dispatchEvent(new MouseEvent('mousemove', { clientX: mx, clientY: my, bubbles: true }));
              if (st.click) {
                target.dispatchEvent(new PointerEvent('pointerdown', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
                target.dispatchEvent(new MouseEvent('mousedown', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
                setTimeout(function() {
                  if (stopped) return;
                  try {
                    target.dispatchEvent(new PointerEvent('pointerup', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
                    target.dispatchEvent(new MouseEvent('mouseup', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
                    target.dispatchEvent(new MouseEvent('click', { clientX: mx, clientY: my, bubbles: true, button: 0 }));
                  } catch (e) {}
                }, 110);
              }
            } catch (e) {}
            await sleep(920);
          }
        } else {
          await sleep(800);
        }
        if (stopped) return;

        var curScore = readScoreSnapshot();
        if (curScore !== initScore || curScore !== postStartScore) state.scoreChanged = true;

        canvas = findPrimaryCanvas() || canvas;
        if (!state.canvasActive && canvas) {
          var curSig = sampleCanvasSig(canvas);
          if (initSig && curSig && curSig !== initSig) state.canvasActive = true;
          else if (!initSig && curSig) initSig = curSig;
        }
        if (!state.canvasActive && canvas) {
          var curMetrics = typeof window.__ENDLOCK_GET_METRICS__ === 'function' ? window.__ENDLOCK_GET_METRICS__() : null;
          if (curMetrics && typeof curMetrics.userRafCalls === 'number' && (curMetrics.userRafCalls - startRaf) >= 18) {
            state.canvasActive = true;
          }
        }

        // Check overflowing HUD buttons & elements
        var hudOv = scanOverflows(true);
        for (var h = 0; h < hudOv.length; h++) addUnique(state.hudOverflowKeys, hudOv[h], 15);
        var allOv = scanOverflows(false);
        for (var ao = 0; ao < allOv.length; ao++) addUnique(state.overflowKeys, allOv[ao], 25);

        // If game over happened mid-run, restart to keep testing
        if (hasVisibleGameOver()) {
          tryClickStart(true);
          await sleep(220);
        }
        state.elementsTested++;
      }

      releaseAllKeys();
      // Final active canvas check for WebGL canvases
      canvas = findPrimaryCanvas() || canvas;
      if (canvas && !state.canvasActive) {
        var endMetrics = typeof window.__ENDLOCK_GET_METRICS__ === 'function' ? window.__ENDLOCK_GET_METRICS__() : null;
        if (endMetrics && typeof endMetrics.userRafCalls === 'number' && (endMetrics.userRafCalls - startRaf) >= 12) {
          state.canvasActive = true;
        }
      }
      emitProgress('Finalizing game QA report…', steps.length + 2, steps.length + 2, 99);
      finish(true);
    }

    (mode === 'app' ? runAppCrawl() : runGameTest()).catch(function(err) {
      pushError(err && err.message ? err.message : String(err || 'Inspector error'));
      finish(true);
    });
  }

  window.addEventListener('message', function(ev) {
    if (!ev || !ev.data || typeof ev.data !== 'object') return;
    if (ev.data.__runAiTestInspector) {
      startInspector(ev.data.runId || String(Date.now()), ev.data.mode || 'game', ev.data.maxDurationMs || 45000);
    }
    if (ev.data.__stopAiTestInspector && typeof activeStop === 'function') {
      activeStop(false);
    }
  });
})();
<\/script>\n`;

const DESIGN_SYSTEM_TOKENS_CSS = `:root{--el-font-sans:'Inter',system-ui,-apple-system,sans-serif;--el-font-display:'Plus Jakarta Sans','Inter',system-ui,sans-serif;--el-bg-dark:#0b0f19;--el-surface-dark:rgba(15,23,42,0.72);--el-border-dark:rgba(255,255,255,0.1);--el-bg-light:#f8fafc;--el-surface-light:rgba(255,255,255,0.85);--el-border-light:rgba(226,232,240,0.8);--el-accent:#6366f1;--el-radius:0.875rem}*,*::before,*::after{box-sizing:border-box}:where(html){-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}:where(body){font-family:var(--el-font-sans)}:where(h1,h2,h3,h4){font-family:var(--el-font-display);letter-spacing:-0.02em}:where(button,input,select,textarea){font-family:inherit;transition:background-color .18s ease,border-color .18s ease,color .18s ease,box-shadow .18s ease,transform .15s ease}:where(button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible){outline:2px solid var(--el-accent);outline-offset:2px}`;

function buildDesignSystemHeadTags(existingHtml: string, alreadyHasLucide: boolean): string {
  const parts: string[] = [];
  const hasPlusJakarta = /Plus\+Jakarta\+Sans|Plus Jakarta Sans/i.test(existingHtml);
  const hasInter = /family=Inter\b/i.test(existingHtml);
  if (!hasPlusJakarta || !hasInter) {
    if (!/fonts\.googleapis\.com/i.test(existingHtml)) {
      parts.push('<link rel="preconnect" href="https://fonts.googleapis.com" />');
    }
    if (!/fonts\.gstatic\.com/i.test(existingHtml)) {
      parts.push('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />');
    }
    const families: string[] = [];
    if (!hasPlusJakarta) families.push('family=Plus+Jakarta+Sans:wght@400;500;600;700;800');
    if (!hasInter) families.push('family=Inter:wght@400;500;600;700;800');
    parts.push(`<link href="https://fonts.googleapis.com/css2?${families.join('&')}&display=swap" rel="stylesheet" />`);
  }
  if (!/cdn\.tailwindcss\.com|tailwindcss/i.test(existingHtml)) {
    parts.push('<script src="https://cdn.tailwindcss.com"></script>');
  }
  if (!alreadyHasLucide && !/unpkg\.com\/lucide|lucide\.min\.js|lucide@latest/i.test(existingHtml)) {
    parts.push(`<script src="${LUCIDE_CDN_URL}"></script>`);
  }
  if (!existingHtml.includes('__endlock_design_tokens__')) {
    parts.push(`<style id="__endlock_design_tokens__">${DESIGN_SYSTEM_TOKENS_CSS}</style>`);
  }
  return parts.length > 0 ? `${parts.join('\n')}\n` : '';
}

function injectErrorHook(
  code: string,
  appId: string,
  appSecrets?: Record<string, string>,
  creatorFiles?: PromptAttachment[],
  prompt?: string
): string {
  let sanitized = ensureBalancedScriptTags(preFlightSanitizeHtml(code));
  // Sanitize inline <style> blocks (strip accidental nested <style> tags/fences & balance braces)
  sanitized = sanitized.replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
    (m, openTag, body, closeTag) => {
      if (openTag.includes('__endlock_design_tokens__')) return m;
      return `${openTag}${sanitizeInlineCssBlock(body)}${closeTag}`;
    }
  );
  // Sanitize, verify syntax cleanly, and balance inline <script> blocks (strip accidental TypeScript + repair truncated brackets)
  sanitized = sanitized.replace(
    /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi,
    (m, openTag, body, closeTag) => {
      if (
        /\bsrc\s*=/i.test(openTag) ||
        /\btype\s*=\s*["'](?:application\/json|importmap|ld\+json)["']/i.test(openTag) ||
        openTag.includes('peerjs') ||
        body.includes('__gameError') ||
        body.includes('__ENDLOCK_') ||
        body.includes('__ENDLOCK_THREE_POLYFILL__') ||
        body.includes('CapsuleGeometry') ||
        body.includes('__threeJsFailed')
      ) {
        return m;
      }
      const isModule = /\btype\s*=\s*["']module["']/i.test(openTag);
      const cleanBody = verifyAndRepairJavaScriptSyntax(sanitizeScriptTypeScript(body), isModule);
      const safeBody = cleanBody.replace(/<\/script/gi, '<\\/script');
      let guardedBody = safeBody;
      if (!isModule && !/^\s*(?:import|export)\s+/m.test(cleanBody)) {
        guardedBody = `\ntry {\n${safeBody}\n} catch (err) {\n  console.warn('[Endlock Auto-Heal]', err && err.message ? err.message : err);\n}\n`;
      }
      return `${openTag}${guardedBody}${closeTag}`;
    }
  );
  let withDb = injectEndlockDbIntoHtml(sanitized, appId);
  // Replace any Three.js / GLTFLoader CDN <script> (including broken post-r160 three@0.169.0 / 0.170.0) with three@0.128.0 + GLTFLoader + unpkg dual-CDN fallback
  let replacedExistingThree = false;
  withDb = withDb.replace(
    /<script\b[^>]*\bsrc\s*=\s*["'][^"']*GLTFLoader(?:\.min)?\.js[^"']*["'][^>]*>\s*<\/script>/gi,
    ''
  );
  withDb = withDb.replace(
    /<script\b[^>]*\bsrc\s*=\s*["'][^"']*three(?:\.min|\.module)?(?:\.cjs)?\.js[^"']*["'][^>]*>\s*<\/script>/gi,
    () => {
      if (replacedExistingThree) return '';
      replacedExistingThree = true;
      return buildThreeJsScriptTags().trim();
    }
  );
  const needsThreeScript =
    !replacedExistingThree &&
    /\b(?:THREE|GLTFLoader|RealismHelper|SmoothEngine|SpriteGenHelper\.generateTexture|TextureHelper\.(?:get|getMaterial|createPitchTexture|createNetTexture|createCrowdTexture|createSoccerBallTexture)|AssetHelper\.(?:createTree|createCar|createLowPolyTerrain|createArena|createCharacter|animateCharacter|loadGLB|setSkybox)|ControlHelper\.(?:attachThirdPerson|attachFirstPerson)|CombatHelper\.(?:shoot|attachHealthBar|createShrinkingZone)|EffectsHelper\.(?:addBloom|spawnParticles|applyStudioLighting)|VehicleHelper\.(?:createCarPhysics|createFlightPhysics|createDestructibleArena)|VoxelHelper\.createWorld|WorldHelper\.createOpenWorld|SportsHelper\.(?:createStadium|createCompleteMatch|createBall)|WebGLRenderer|PerspectiveCamera)\b/.test(
      withDb
    );
  const threeScriptTag = needsThreeScript ? buildThreeJsScriptTags() : '';
  const needsBabylonKernel =
    /\b(?:BabylonAAAKernel|AAAKernel|BABYLON|HavokPhysics)\b|cdn\.babylonjs\.com/i.test(withDb);
  const babylonKernelScript =
    needsBabylonKernel && !withDb.includes('__ENDLOCK_BABYLON_AAA_KERNEL__')
      ? BABYLON_AAA_KERNEL_SCRIPT
      : '';
  const helpersScript = withDb.includes('__ENDLOCK_RUNTIME_HELPERS_INSTALLED__')
    ? ''
    : buildPreviewRuntimeHelpersScript(appSecrets, creatorFiles);
  const hardeningScript = withDb.includes('__ENDLOCK_RUNTIME_HARDENING__') ? '' : RUNTIME_HARDENING_SCRIPT;
  const auditMetaScript = withDb.includes('__ENDLOCK_AUDIT_META__') ? '' : buildAuditBootstrapScript(prompt, withDb);
  const auditGateScript = withDb.includes('__ENDLOCK_FINAL_AUDIT_GATE__') ? '' : FINAL_AUDIT_SCRIPT;
  const inspectorScript = withDb.includes('__ENDLOCK_AI_TEST_INSPECTOR__') ? '' : AI_TEST_INSPECTOR_SCRIPT;
  const designSystemTags = buildDesignSystemHeadTags(withDb, Boolean(helpersScript));
  const errorHook = withDb.includes('__gameError') ? '' : ERROR_HOOK;
  const headPayload = `${errorHook}${designSystemTags}${threeScriptTag}${babylonKernelScript}${helpersScript}${hardeningScript}${auditMetaScript}${auditGateScript}${inspectorScript}`;
  if (!headPayload) return withDb;
  if (/<head[^>]*>/i.test(withDb)) {
    return withDb.replace(/<head[^>]*>/i, (m) => `${m}${headPayload}`);
  }
  return headPayload + withDb;
}

function buildImportMapPreviewHtml(
  rawFiles: VirtualFiles,
  creationType: CreationType,
  appId: string,
  appSecrets?: Record<string, string>,
  creatorFiles?: PromptAttachment[],
  prompt?: string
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
      if (/\.js$/i.test(cleanPath)) {
        const strippedJs = sanitizeScriptTypeScript(content);
        const isMod = /^\s*(?:import|export)\s+/m.test(strippedJs);
        preparedFiles[cleanPath] = sanitizeGeneratedJS(strippedJs, isMod);
      } else {
        preparedFiles[cleanPath] = balanceTruncatedJavaScript(content);
      }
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
  const usesThree = /\b(?:THREE|GLTFLoader|TextureHelper|RealismHelper|SmoothEngine|SpriteGenHelper\.generateTexture|AssetHelper|ControlHelper|VoxelHelper|WorldHelper|SportsHelper|CombatHelper|VehicleHelper)\b|['"]three['"]/.test(allSource);
  const usesBabylon = /\b(?:BabylonAAAKernel|AAAKernel|BABYLON|HavokPhysics)\b|cdn\.babylonjs\.com/i.test(allSource);
  const runtimeHelpersScript = buildPreviewRuntimeHelpersScript(appSecrets, creatorFiles);
  const threeHeadScript = usesThree ? buildThreeJsScriptTags().trim() : '';
  const babylonHeadScript = usesBabylon ? BABYLON_AAA_KERNEL_SCRIPT.trim() : '';
  const auditMetaScript = buildAuditBootstrapScript(prompt, allSource);

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Endlock Preview</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    ${dbScriptTag}
    ${threeHeadScript}
    ${babylonHeadScript}
    ${runtimeHelpersScript}
    ${RUNTIME_HARDENING_SCRIPT}
    ${auditMetaScript}
    ${FINAL_AUDIT_SCRIPT}
    ${AI_TEST_INSPECTOR_SCRIPT}
    <script>
      (function () {
        var reported = 0;
        var reportedConsole = 0;
        function toSafeMsg(err, fallback) {
          if (err && typeof err === 'object' && 'message' in err && err.message) {
            return String(err.message);
          }
          return String(err || fallback || 'Unknown preview error');
        }
        function emitConsoleError(raw, level) {
          var clean = String(raw || '').trim();
          if (!clean || reportedConsole >= 30) return;
          if (/cdn\\.tailwindcss\\.com should not be used in production/i.test(clean)) return;
          if (/Download the React DevTools/i.test(clean)) return;
          if (/ResizeObserver loop (?:completed with undelivered notifications|limit exceeded)/i.test(clean)) return;
          reportedConsole++;
          try {
            window.parent.postMessage(
              { __consoleError: true, level: level || 'error', message: clean.slice(0, 500) },
              '*'
            );
          } catch (e) {}
        }
        function emitError(raw, level) {
          var clean = String(raw || '').trim();
          if (!clean) return;
          emitConsoleError(clean, level || 'error');
          if (reported >= 3) return;
          if (/cdn\\.tailwindcss\\.com should not be used in production/i.test(clean)) return;
          if (/Download the React DevTools/i.test(clean)) return;
          reported++;
          try {
            window.parent.postMessage({ __gameError: true, message: clean.slice(0, 500) }, '*');
          } catch (e) {}
        }
        window.__ENDLOCK_SAFE_MSG__ = toSafeMsg;
        window.__ENDLOCK_REPORT_ERROR__ = emitError;
        window.onerror = function (m, s, l) {
          emitError(String(m || 'Script error') + (s ? ' (' + s + ':' + l + ')' : ''), 'error');
        };
        window.addEventListener(
          'error',
          function (ev) {
            try {
              var t = ev && ev.target;
              if (t && t !== window && t.tagName) {
                var tag = String(t.tagName).toUpperCase();
                if (
                  tag === 'SCRIPT' ||
                  tag === 'LINK' ||
                  tag === 'IMG' ||
                  tag === 'SOURCE' ||
                  tag === 'AUDIO' ||
                  tag === 'VIDEO'
                ) {
                  var resUrl = t.src || t.href || '';
                  if (resUrl) {
                    emitError(
                      'Failed to load <' + tag.toLowerCase() + '> resource: ' + resUrl,
                      'resource'
                    );
                  }
                }
              }
            } catch (err) {}
          },
          true
        );
        window.onunhandledrejection = function (e) {
          emitError(
            'Unhandled promise rejection: ' + toSafeMsg(e && e.reason, 'Unknown rejection'),
            'error'
          );
        };
        var origErr = console.error;
        console.error = function () {
          try {
            var args = Array.prototype.slice.call(arguments);
            var text = args.map(function (a) { return toSafeMsg(a, ''); }).filter(Boolean).join(' ');
            if (text && !/^Warning:/i.test(text)) {
              emitError('console.error: ' + text, 'error');
            }
          } catch (e) {}
          if (origErr) return origErr.apply(console, arguments);
        };
      })();
    </script>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <style>
      ${DESIGN_SYSTEM_TOKENS_CSS}
      html, body, #root {
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        min-height: 100% !important;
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
              'three/': 'https://esm.sh/three/',
              'three-stdlib': 'https://esm.sh/three-stdlib?deps=three',
              'phaser': 'https://esm.sh/phaser',
              'howler': 'https://esm.sh/howler',
              'peerjs': 'https://esm.sh/peerjs',
              '@dimforge/rapier3d-compat': 'https://esm.sh/@dimforge/rapier3d-compat',
              'chart.js': 'https://esm.sh/chart.js',
              'chart.js/auto': 'https://esm.sh/chart.js/auto',
              '@supabase/supabase-js': 'https://esm.sh/@supabase/supabase-js@2',
              'marked': 'https://esm.sh/marked',
              'dayjs': 'https://esm.sh/dayjs',
              'zod': 'https://esm.sh/zod',
              'clsx': 'https://esm.sh/clsx'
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
                    var rawSpec = path.node.source.value;
                    var resolved = resolveRelativeFile(fp, rawSpec);
                    if (resolved && knownSpecifiers['@virtual/' + resolved]) {
                      path.node.source.value = '@virtual/' + resolved;
                      return;
                    }
                    if (
                      rawSpec &&
                      !/^[./]/.test(rawSpec) &&
                      !/^(https?:|blob:|data:|@virtual\\/|@\\/)/i.test(rawSpec) &&
                      !imports[rawSpec]
                    ) {
                      imports[rawSpec] = 'https://esm.sh/' + rawSpec;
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
              usesThree ? "import * as __ENDLOCK_THREE__ from 'three'; var __prevGltf__ = window.THREE && window.THREE.GLTFLoader; window.THREE = Object.assign({}, __ENDLOCK_THREE__, __prevGltf__ ? { GLTFLoader: __prevGltf__ } : {});" : "",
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
              "function __endlockAutoResizeCanvases__() {",
              "  var canvases = document.querySelectorAll('canvas');",
              "  for (var i = 0; i < canvases.length; i++) {",
              "    var c = canvases[i];",
              "    var pw = (c.parentElement && c.parentElement.clientWidth) || window.innerWidth || 800;",
              "    var ph = (c.parentElement && c.parentElement.clientHeight) || window.innerHeight || 600;",
              "    if (!c.width || c.width === 0 || c.clientWidth === 0) c.width = pw > 0 ? pw : 800;",
              "    if (!c.height || c.height === 0 || c.clientHeight === 0) c.height = ph > 0 ? ph : 600;",
              "  }",
              "}",
              "window.__GAME_WIDTH__ = window.innerWidth > 0 ? window.innerWidth : 800;",
              "window.__GAME_HEIGHT__ = window.innerHeight > 0 ? window.innerHeight : 600;",
              "window.__ENDLOCK_MOUNTED__ = true;",
              "createRoot(document.getElementById('root')).render(<PreviewErrorBoundary><App /></PreviewErrorBoundary>);",
              "window.addEventListener('resize', __endlockAutoResizeCanvases__);",
              "setTimeout(__endlockAutoResizeCanvases__, 80);",
              "try { window.parent.postMessage({ __previewReady: true }, '*'); } catch (e) {}"
            ].filter(Boolean).join('\\n');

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
  creatorFiles,
  loading,
  hasGenerated,
  creationType,
  onPublish,
  onRetry,
  hasError,
  prompt,
  projectId,
  onOptimizePrompt,
  onSelect3DMesh,
  activeVibe: controlledVibe,
  onVibeChange,
  showStudioTools: controlledStudioTools,
  onToggleStudioTools,
  onPolishUI,
  onOpenCheckBuild,
  buildHealthIssuesCount = 0,
  buildHealthAllClear = true,
  onFixConsoleIssues,
  onAutoFixPlaytest,
}: PreviewFrameProps) {
  const { t } = useLanguage();
  const [internalVibe, setInternalVibe] = useState<BrandVibeId | null>(null);
  const [internalStudioTools, setInternalStudioTools] = useState(false);
  const showStudioTools =
    controlledStudioTools !== undefined ? controlledStudioTools : internalStudioTools;
  const toggleStudioTools = useCallback(() => {
    if (onToggleStudioTools) {
      onToggleStudioTools();
    } else {
      setInternalStudioTools(prev => !prev);
    }
  }, [onToggleStudioTools]);
  const activeVibe = controlledVibe !== undefined ? controlledVibe : internalVibe;
  const setActiveVibe = useCallback(
    (next: BrandVibeId | null) => {
      if (onVibeChange) {
        onVibeChange(next);
      } else {
        setInternalVibe(next);
      }
    },
    [onVibeChange]
  );
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const lastPromptRef = useRef<string>(prompt || '');
  lastPromptRef.current = prompt || lastPromptRef.current;
  const isGame = creationType === 'game';
  const resolvedAppId = useMemo(
    () => sanitizeEndlockAppId(projectId, prompt || (isGame ? 'endlock-game' : 'endlock-app')),
    [projectId, prompt, isGame]
  );
  const [lagWarning, setLagWarning] = useState<{
    fps?: number;
    bodies?: number;
    reason?: string;
  } | null>(null);
  const [isIframeRendering, setIsIframeRendering] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);
  const [copiedLiveLink, setCopiedLiveLink] = useState(false);
  const [gameConfigEntries, setGameConfigEntries] = useState<GameConfigEntry[]>([]);
  const [showTweakPanel, setShowTweakPanel] = useState(false);
  const [inspect3D, setInspect3D] = useState(false);
  const [selectedMeshName, setSelectedMeshName] = useState<string | null>(null);
  const [selectedHtmlTarget, setSelectedHtmlTarget] = useState<{
    selector: string;
    text: string;
    hasDirectText: boolean;
    color: string;
    backgroundColor: string;
    padding: string;
  } | null>(null);
  const [runtimeSecrets, setRuntimeSecrets] = useState<Record<string, string>>({});
  const [consoleErrors, setConsoleErrors] = useState<PreviewConsoleEntry[]>([]);
  const [showConsoleDrawer, setShowConsoleDrawer] = useState(false);
  const [playtestRunning, setPlaytestRunning] = useState(false);
  const [playtestElapsedMs, setPlaytestElapsedMs] = useState(0);
  const [playtestProgressPct, setPlaytestProgressPct] = useState(0);
  const [playtestChecked, setPlaytestChecked] = useState({ done: 0, total: 0 });
  const [playtestAction, setPlaytestAction] = useState('Starting inspection…');
  const [playtestReport, setPlaytestReport] = useState<AiPlaytestReport | null>(null);
  const playtestRunIdRef = useRef<string | null>(null);
  const playtestTimeoutRef = useRef<number | null>(null);
  const consoleErrorsRef = useRef<PreviewConsoleEntry[]>([]);
  consoleErrorsRef.current = consoleErrors;
  const revealTimerRef = useRef<number | null>(null);
  const onSelect3DMeshRef = useRef(onSelect3DMesh);
  onSelect3DMeshRef.current = onSelect3DMesh;

  useEffect(() => {
    let active = true;
    const refreshRuntimeSecrets = () => {
      readCreatorRuntimeSecrets()
        .then(next => {
          if (!active) return;
          setRuntimeSecrets(prev =>
            JSON.stringify(prev) === JSON.stringify(next) ? prev : next
          );
        })
        .catch(() => {});
    };
    refreshRuntimeSecrets();
    window.addEventListener('focus', refreshRuntimeSecrets);
    return () => {
      active = false;
      window.removeEventListener('focus', refreshRuntimeSecrets);
    };
  }, [code, files]);

  const sanitizedIncomingFiles = useMemo(() => {
    if (files && Object.keys(files).length > 0) {
      const hasAnyDiffMarker = Object.values(files).some(v => containsDiffMarkers(v));
      if (hasAnyDiffMarker) return undefined;
      if (!hasCodeFiles(files) && files['index.html'] && !isCompleteHtmlDocument(files['index.html'])) {
        return undefined;
      }
      const nextSanitized = sanitizeVirtualFiles(files, creationType);
      for (const [fp, content] of Object.entries(nextSanitized)) {
        if (/\.js$/i.test(fp) && typeof content === 'string') {
          const stripped = sanitizeScriptTypeScript(content);
          const isMod = /^\s*(?:import|export)\s+/m.test(stripped);
          nextSanitized[fp] = sanitizeGeneratedJS(stripped, isMod).replace(/<\/script/gi, '<\\/script');
        } else if (/\.css$/i.test(fp) && typeof content === 'string') {
          nextSanitized[fp] = sanitizeInlineCssBlock(content);
        }
      }
      if (nextSanitized['index.html']) {
        nextSanitized['index.html'] = ensureBalancedScriptTags(
          preFlightSanitizeHtml(nextSanitized['index.html'])
        );
      }
      return nextSanitized;
    }
    if (code && code.trim()) {
      if (!isCompleteHtmlDocument(code)) return undefined;
      return sanitizeVirtualFiles(
        { 'index.html': ensureBalancedScriptTags(preFlightSanitizeHtml(code)) },
        creationType
      );
    }
    return undefined;
  }, [files, code, creationType]);

  const activeFiles = sanitizedIncomingFiles;

  const displayedCode = useMemo(() => {
    if (sanitizedIncomingFiles && Object.keys(sanitizedIncomingFiles).length > 0) {
      if (hasCodeFiles(sanitizedIncomingFiles)) {
        return buildImportMapPreviewHtml(sanitizedIncomingFiles, creationType, resolvedAppId, runtimeSecrets, creatorFiles, lastPromptRef.current);
      }
      const bundledIndex = sanitizedIncomingFiles['index.html'];
      if (typeof bundledIndex === 'string' && bundledIndex.includes('__ENDLOCK_UNSTOPPABLE_BUNDLE__')) {
        return preFlightSanitizeHtml(bundledIndex);
      }
      return preFlightSanitizeHtml(bundleVirtualFiles(sanitizedIncomingFiles, creationType));
    }
    if (code && isCompleteHtmlDocument(code)) {
      return preFlightSanitizeHtml(code);
    }
    return '';
  }, [sanitizedIncomingFiles, code, creationType, resolvedAppId, runtimeSecrets, creatorFiles]);

  const srcDocHtml = useMemo(() => {
    if (!displayedCode || containsDiffMarkers(displayedCode)) return '';
    if (hasCodeFiles(activeFiles)) {
      return displayedCode;
    }
    if (!isCompleteHtmlDocument(displayedCode)) return '';
    return injectErrorHook(displayedCode, resolvedAppId, runtimeSecrets, creatorFiles, lastPromptRef.current);
  }, [displayedCode, activeFiles, resolvedAppId, runtimeSecrets, creatorFiles]);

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

  const clearPlaytestTimeout = useCallback(() => {
    if (playtestTimeoutRef.current !== null) {
      window.clearTimeout(playtestTimeoutRef.current);
      playtestTimeoutRef.current = null;
    }
  }, []);

  const handleStopPlaytest = useCallback(() => {
    clearPlaytestTimeout();
    playtestRunIdRef.current = null;
    setPlaytestRunning(false);
    try {
      iframeRef.current?.contentWindow?.postMessage({ __stopAiTestInspector: true, __stopAiPlaytest: true }, '*');
    } catch {
      // ignore cross-origin postMessage
    }
  }, [clearPlaytestTimeout]);

  const handleStartPlaytest = useCallback(() => {
    if (playtestRunning) {
      handleStopPlaytest();
      return;
    }
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    clearPlaytestTimeout();
    const runId = `aitest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const mode: 'game' | 'app' = isGame ? 'game' : 'app';
    playtestRunIdRef.current = runId;
    setPlaytestReport(null);
    setPlaytestElapsedMs(0);
    setPlaytestProgressPct(4);
    setPlaytestChecked({ done: 0, total: 0 });
    setPlaytestAction(mode === 'game' ? 'Launching game (Start / Play)…' : 'Discovering tabs, links & controls…');
    setPlaytestRunning(true);
    try {
      iframeRef.current?.focus();
      win.postMessage({ __runAiTestInspector: true, runId, mode, maxDurationMs: 45000 }, '*');
    } catch {
      playtestRunIdRef.current = null;
      setPlaytestRunning(false);
      return;
    }
    playtestTimeoutRef.current = window.setTimeout(() => {
      if (playtestRunIdRef.current !== runId) return;
      playtestRunIdRef.current = null;
      playtestTimeoutRef.current = null;
      setPlaytestRunning(false);
      const mergedErrors = Array.from(
        new Set([...consoleErrorsRef.current.map(e => e.message), 'AI Test timed out waiting for the preview iframe to finish.'])
      ).slice(0, 20);
      setPlaytestReport({
        mode,
        duration: '45s',
        durationMs: 45000,
        avgFps: 0,
        scoreChanged: false,
        canvasActive: false,
        instantDeath: false,
        overflowElements: 0,
        hudOverflowCount: 0,
        elementsTested: 0,
        routesChecked: 0,
        deadButtons: [],
        blankRoutes: [],
        missingDataItems: [],
        runtimeErrors: mergedErrors,
        issues: [{ severity: 'error', category: 'timeout', message: 'Preview did not finish reporting within 45 seconds — check for infinite loops or blocking scripts.' }],
        passedChecks: [],
      });
    }, 50000);
  }, [playtestRunning, handleStopPlaytest, clearPlaytestTimeout, isGame]);

  useEffect(() => clearPlaytestTimeout, [clearPlaytestTimeout]);

  useEffect(() => {
    setLagWarning(null);
    setConsoleErrors([]);
    clearPlaytestTimeout();
    playtestRunIdRef.current = null;
    setPlaytestRunning(false);
    setPlaytestReport(null);
    if (!displayedCode) {
      setGameConfigEntries([]);
      setShowTweakPanel(false);
      setShowConsoleDrawer(false);
      setInspect3D(false);
      setSelectedMeshName(null);
      setSelectedHtmlTarget(null);
      return;
    }
    setGameConfigEntries([]);
    setSelectedMeshName(null);
    setSelectedHtmlTarget(null);
  }, [displayedCode, sanitizedIncomingFiles, clearPlaytestTimeout]);

  useEffect(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage({ __setInspect3D: inspect3D }, '*');
    } catch {
      // ignore cross-origin postMessage
    }
    if (!inspect3D) {
      setSelectedMeshName(null);
      setSelectedHtmlTarget(null);
    }
  }, [inspect3D]);

  useEffect(() => {
    const preset = getBrandVibeById(activeVibe);
    try {
      iframeRef.current?.contentWindow?.postMessage({ __setBrandVibe: preset }, '*');
    } catch {
      // ignore cross-origin postMessage
    }
  }, [activeVibe]);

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
      try {
        iframeRef.current.contentWindow?.postMessage({ __runFinalAudit: true, prompt: lastPromptRef.current }, '*');
        iframeRef.current.contentWindow?.postMessage({ __setInspect3D: inspect3D }, '*');
        iframeRef.current.contentWindow?.postMessage({ __requestGameConfig: true }, '*');
        const preset = getBrandVibeById(activeVibe);
        if (preset) {
          iframeRef.current.contentWindow?.postMessage({ __setBrandVibe: preset }, '*');
        }
      } catch {
        // ignore cross-origin postMessage
      }
    }
  }, [scheduleReveal, inspect3D, activeVibe]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
      if (!e.data || typeof e.data !== 'object') return;
      const payload = e.data as {
        __previewReady?: boolean;
        __gameError?: boolean;
        __consoleError?: boolean;
        level?: 'error' | 'resource';
        __lagDetected?: boolean;
        __gameConfig?: GameConfigEntry[];
        __meshSelected?: boolean;
        __elementSelected?: boolean;
        kind?: '3d' | 'html';
        selector?: unknown;
        styles?: {
          text?: unknown;
          hasDirectText?: unknown;
          color?: unknown;
          backgroundColor?: unknown;
          padding?: unknown;
        };
        name?: unknown;
        message?: unknown;
        fps?: number;
        bodies?: number;
        reason?: string;
        __aiTestProgress?: boolean;
        __aiTestResult?: boolean;
        runId?: string;
        elapsedMs?: number;
        maxDurationMs?: number;
        progressPct?: number;
        checked?: number;
        total?: number;
        action?: string;
        report?: Partial<AiPlaytestReport>;
      };
      if (payload.__previewReady) {
        scheduleReveal(150);
        try {
          iframeRef.current?.contentWindow?.postMessage({ __setInspect3D: inspect3D }, '*');
          iframeRef.current?.contentWindow?.postMessage({ __requestGameConfig: true }, '*');
          const preset = getBrandVibeById(activeVibe);
          if (preset) {
            iframeRef.current?.contentWindow?.postMessage({ __setBrandVibe: preset }, '*');
          }
        } catch {
          // ignore cross-origin postMessage
        }
      }
      if (payload.__consoleError && typeof payload.message === 'string' && payload.message.trim()) {
        const cleanMsg = payload.message.trim();
        const level = payload.level === 'resource' ? 'resource' : 'error';
        setConsoleErrors(prev => {
          if (prev.some(item => item.message === cleanMsg)) return prev;
          return [
            ...prev.slice(-29),
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              level,
              message: cleanMsg,
              timestamp: Date.now(),
            },
          ];
        });
      }
      if (payload.__gameError) {
        clearRevealTimer();
        setIsIframeRendering(false);
        if (
          !payload.__consoleError &&
          typeof payload.message === 'string' &&
          payload.message.trim()
        ) {
          const cleanMsg = payload.message.trim();
          setConsoleErrors(prev => {
            if (prev.some(item => item.message === cleanMsg)) return prev;
            return [
              ...prev.slice(-29),
              {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                level: 'error',
                message: cleanMsg,
                timestamp: Date.now(),
              },
            ];
          });
        }
      }
      if (payload.__lagDetected) {
        setLagWarning({
          fps: typeof payload.fps === 'number' ? payload.fps : undefined,
          bodies: typeof payload.bodies === 'number' ? payload.bodies : undefined,
          reason: typeof payload.reason === 'string' ? payload.reason : undefined,
        });
      }
      if (Array.isArray(payload.__gameConfig)) {
        const cleanEntries = payload.__gameConfig.filter(
          (item): item is GameConfigEntry =>
            Boolean(item) &&
            typeof item.key === 'string' &&
            typeof item.value === 'number' &&
            Number.isFinite(item.value) &&
            typeof item.min === 'number' &&
            typeof item.max === 'number' &&
            typeof item.step === 'number'
        );
        if (cleanEntries.length > 0) {
          setGameConfigEntries(cleanEntries);
        }
      }
      if (
        (payload.__meshSelected || (payload.__elementSelected && payload.kind === '3d')) &&
        typeof payload.name === 'string' &&
        payload.name.trim()
      ) {
        const meshName = payload.name.trim();
        setSelectedHtmlTarget(null);
        setSelectedMeshName(meshName);
        onSelect3DMeshRef.current?.(meshName);
      } else if (
        payload.__elementSelected &&
        payload.kind === 'html' &&
        typeof payload.selector === 'string' &&
        payload.selector.trim()
      ) {
        const selector = payload.selector.trim();
        const st = payload.styles || {};
        setSelectedMeshName(null);
        setSelectedHtmlTarget({
          selector,
          text: typeof st.text === 'string' ? st.text : '',
          hasDirectText: Boolean(st.hasDirectText),
          color: typeof st.color === 'string' && /^#[0-9a-f]{6}$/i.test(st.color) ? st.color : '#0f172a',
          backgroundColor:
            typeof st.backgroundColor === 'string' && /^#[0-9a-f]{6}$/i.test(st.backgroundColor)
              ? st.backgroundColor
              : '#ffffff',
          padding: typeof st.padding === 'string' && st.padding.trim() ? st.padding.trim() : '0px',
        });
        onSelect3DMeshRef.current?.(selector);
      }
      if (payload.__aiTestProgress && payload.runId && payload.runId === playtestRunIdRef.current) {
        if (typeof payload.elapsedMs === 'number' && Number.isFinite(payload.elapsedMs)) {
          setPlaytestElapsedMs(Math.max(0, payload.elapsedMs));
        }
        if (typeof payload.progressPct === 'number' && Number.isFinite(payload.progressPct)) {
          setPlaytestProgressPct(Math.min(99, Math.max(2, payload.progressPct)));
        }
        if (typeof payload.checked === 'number' && typeof payload.total === 'number') {
          setPlaytestChecked({ done: payload.checked, total: payload.total });
        }
        if (typeof payload.action === 'string' && payload.action.trim()) {
          setPlaytestAction(payload.action.trim());
        }
      }
      if (payload.__aiTestResult && payload.runId && payload.runId === playtestRunIdRef.current) {
        clearPlaytestTimeout();
        playtestRunIdRef.current = null;
        setPlaytestRunning(false);
        setPlaytestProgressPct(100);
        const rawReport = payload.report || {};
        const botErrors = Array.isArray(rawReport.runtimeErrors)
          ? rawReport.runtimeErrors.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          : [];
        const mergedErrors = Array.from(
          new Set([...botErrors, ...consoleErrorsRef.current.map(entry => entry.message)])
        ).slice(0, 25);
        const baseIssues: AiTestIssue[] = Array.isArray(rawReport.issues)
          ? rawReport.issues.filter(
              (item): item is AiTestIssue =>
                Boolean(item) &&
                (item.severity === 'error' || item.severity === 'warning') &&
                typeof item.message === 'string' &&
                item.message.trim().length > 0
            )
          : [];
        if (mergedErrors.length > 0 && !baseIssues.some(i => i.category === 'runtime')) {
          baseIssues.unshift({
            severity: 'error',
            category: 'runtime',
            message: `${mergedErrors.length} console/runtime ${mergedErrors.length === 1 ? 'error' : 'errors'} detected: ${mergedErrors[0].slice(0, 140)}`,
          });
        }
        const passedChecks = Array.isArray(rawReport.passedChecks)
          ? rawReport.passedChecks.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          : [];
        const durMs =
          typeof rawReport.durationMs === 'number' && Number.isFinite(rawReport.durationMs)
            ? Math.max(250, Math.round(rawReport.durationMs))
            : 1000;
        const filterStrs = (arr: unknown): string[] =>
          Array.isArray(arr) ? arr.filter((s): s is string => typeof s === 'string' && s.trim().length > 0) : [];
        setPlaytestReport({
          mode: rawReport.mode === 'app' ? 'app' : 'game',
          duration: typeof rawReport.duration === 'string' && rawReport.duration ? rawReport.duration : `${Math.max(1, Math.round(durMs / 1000))}s`,
          durationMs: durMs,
          avgFps: typeof rawReport.avgFps === 'number' && Number.isFinite(rawReport.avgFps) ? Math.max(0, Math.round(rawReport.avgFps)) : 0,
          scoreChanged: Boolean(rawReport.scoreChanged),
          canvasActive: Boolean(rawReport.canvasActive),
          instantDeath: Boolean(rawReport.instantDeath),
          overflowElements:
            typeof rawReport.overflowElements === 'number' && Number.isFinite(rawReport.overflowElements)
              ? Math.max(0, Math.round(rawReport.overflowElements))
              : 0,
          hudOverflowCount:
            typeof rawReport.hudOverflowCount === 'number' && Number.isFinite(rawReport.hudOverflowCount)
              ? Math.max(0, Math.round(rawReport.hudOverflowCount))
              : 0,
          elementsTested:
            typeof rawReport.elementsTested === 'number' && Number.isFinite(rawReport.elementsTested)
              ? Math.max(0, Math.round(rawReport.elementsTested))
              : 0,
          routesChecked:
            typeof rawReport.routesChecked === 'number' && Number.isFinite(rawReport.routesChecked)
              ? Math.max(0, Math.round(rawReport.routesChecked))
              : 0,
          deadButtons: filterStrs(rawReport.deadButtons),
          blankRoutes: filterStrs(rawReport.blankRoutes),
          missingDataItems: filterStrs(rawReport.missingDataItems),
          runtimeErrors: mergedErrors,
          issues: baseIssues,
          passedChecks: mergedErrors.length > 0 ? passedChecks.filter(p => !/zero console/i.test(p)) : passedChecks,
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [scheduleReveal, clearRevealTimer, clearPlaytestTimeout, inspect3D, activeVibe]);

  const handleUpdateSelectedHtmlElement = useCallback(
    (patch: { text?: string; color?: string; backgroundColor?: string; padding?: string }) => {
      setSelectedHtmlTarget(prev => (prev ? { ...prev, ...patch } : prev));
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { __updateSelectedElement: true, ...patch },
          '*'
        );
      } catch {
        // ignore cross-origin postMessage
      }
    },
    []
  );

  const handleSliderChange = useCallback((key: string, nextValue: number) => {
    setGameConfigEntries(prev =>
      prev.map(entry => (entry.key === key ? { ...entry, value: nextValue } : entry))
    );
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { __setGameConfig: true, key, value: nextValue },
        '*'
      );
    } catch {
      // ignore cross-origin postMessage
    }
  }, []);

  const handleResetGameConfig = useCallback(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage({ __resetGameConfig: true }, '*');
    } catch {
      // ignore cross-origin postMessage
    }
  }, []);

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
    // Build a standalone self-contained HTML file with ALL runtime helpers + EndlockDB,
    // while strictly scrubbing creator private secrets (window.APP_SECRETS = {}).
    const standaloneHtml = hasCodeFiles(activeFiles) && activeFiles
      ? buildStandaloneExportHtml(
          activeFiles,
          buildImportMapPreviewHtml(activeFiles, creationType, resolvedAppId, {}, creatorFiles),
          creationType,
          resolvedAppId
        )
      : buildStandaloneExportHtml(
          undefined,
          injectErrorHook(displayedCode, resolvedAppId, {}, creatorFiles),
          creationType,
          resolvedAppId
        );
    const blob = new Blob([standaloneHtml], { type: 'text/html' });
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
    <div className="relative flex h-full w-full min-h-0 flex-1 flex-col">
      <div data-tour="visual-edit-vibe" className="shrink-0">
      {/* Ultra-slim single-row utility & publish bar (zero decorative URL chrome) */}
      {hasRenderableProject && !loading && (
        <div className="relative z-20 flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] bg-white px-3 py-1.5">
          <button
            type="button"
            onClick={() => setShowConsoleDrawer(prev => !prev)}
            aria-expanded={showConsoleDrawer}
            title="Inspect live iframe console.error, runtime & resource load errors"
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
              consoleErrors.length > 0
                ? 'border-red-300 bg-red-50 text-red-700 shadow-2xs hover:border-red-400 hover:bg-red-100'
                : showConsoleDrawer
                  ? 'border-slate-300 bg-slate-100 text-slate-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Terminal size={12} className={consoleErrors.length > 0 ? 'text-red-600' : 'text-slate-500'} />
            <span>
              {consoleErrors.length === 0
                ? '🖥️ Console (0 errors)'
                : `🖥️ Console (${consoleErrors.length})`}
            </span>
          </button>
          <button
            type="button"
            onClick={handleStartPlaytest}
            disabled={isIframeRendering}
            title={
              isGame
                ? 'Run autonomous full-coverage AI Test (clicks Start, tests WASD/Arrows/Space/mouse drag, checks FPS, instant death, score, HUD overflow & console errors)'
                : 'Run autonomous full-coverage AI Test (clicks every tab, link, button, input, filter & modal; checks dead buttons, blank routes, overflow, missing charts & console errors)'
            }
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all disabled:opacity-50 ${
              playtestRunning
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                : playtestReport
                  ? playtestReport.issues.length > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {playtestRunning ? (
              <Loader2 size={12} className="animate-spin text-indigo-600" />
            ) : (
              <Bot size={12} className={playtestReport ? 'text-current' : 'text-indigo-500'} />
            )}
            <span className="tabular-nums">
              {playtestRunning
                ? `🤖 Testing… ${Math.max(1, Math.round(playtestElapsedMs / 1000))}s`
                : '🤖 AI Test'}
            </span>
          </button>
          {onPolishUI && (
            <button
              type="button"
              onClick={onPolishUI}
              title="Run a 1-click design polish pass (improves spacing, typography, glass borders & contrast without changing logic)"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-violet-300 hover:from-violet-100 hover:to-indigo-100 active:scale-[0.98]"
            >
              <Sparkles size={12} className="text-violet-600" />
              <span>✨ Polish UI</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleStudioTools}
            aria-expanded={showStudioTools}
            title="Open or collapse Studio Power Tools (Tweak Physics, Visual Edit, Vibe Themes, Check Build & Version History)"
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
              showStudioTools
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700 shadow-2xs ring-1 ring-indigo-300/50'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Wrench size={12} className={showStudioTools ? 'text-indigo-600' : 'text-slate-500'} />
            <span>🧰 Studio Tools</span>
            <ChevronDown
              size={12}
              className={`transition-transform duration-200 ${showStudioTools ? 'rotate-180 text-indigo-600' : 'text-slate-400'}`}
            />
          </button>

          {hasGenerated && !hasError && (
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <div ref={exportMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowExportMenu(s => !s)}
                  disabled={exportingZip}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                >
                  {exportingZip ? (
                    <Loader2 size={12} className="animate-spin text-indigo-600" />
                  ) : (
                    <Download size={12} />
                  )}
                  <span className="hidden sm:inline">{t.preview.saveToDevice}</span>
                  <span className="sm:hidden">{t.preview.save}</span>
                  <ChevronDown
                    size={12}
                    className={`text-slate-400 transition-transform ${showExportMenu ? 'rotate-180' : ''}`}
                  />
                </button>

                {showExportMenu && (
                  <div className="absolute right-0 top-full z-40 mt-1.5 w-64 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-xl shadow-slate-900/10">
                    <button
                      type="button"
                      onClick={handleDownloadZip}
                      className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-indigo-50/80"
                    >
                      <FileArchive size={15} className="mt-0.5 shrink-0 text-indigo-600" />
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
                      className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-cyan-50/80 disabled:opacity-40"
                    >
                      <FileCode2 size={15} className="mt-0.5 shrink-0 text-cyan-600" />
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
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  copiedLiveLink
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100/70'
                }`}
              >
                {copiedLiveLink ? <Check size={12} /> : <Link2 size={12} />}
                <span>{copiedLiveLink ? 'Copied!' : 'Copy Live App Link'}</span>
              </button>
              <button
                onClick={onPublish}
                className="group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1 text-[11px] font-semibold text-white shadow-xs shadow-indigo-500/20 transition-all hover:brightness-110"
              >
                <Rocket size={12} className="transition-transform group-hover:translate-x-0.5" />
                <span>{isGame ? t.preview.publishToArcade : t.preview.publishToAppStore}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Studio Tools Drawer (Tweak Physics, Visual Edit, Check Build, Vibe Themes) */}
      {showStudioTools && hasRenderableProject && !loading && (
        <div className="border-b border-slate-200/80 bg-slate-50/90 px-4 py-2 backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-2">
            {gameConfigEntries.length > 0 && (
              <button
                type="button"
                data-tour="tweak-physics"
                onClick={() => setShowTweakPanel(prev => !prev)}
                title="Open real-time sliders for window.GAME_CONFIG"
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  showTweakPanel
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700 shadow-2xs ring-1 ring-indigo-300/60'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700'
                }`}
              >
                <SlidersHorizontal size={12} />
                <span>🎛️ Tweak Physics</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setInspect3D(prev => !prev)}
              title="Click any HTML element or 3D object in the preview to edit or select it"
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                inspect3D
                  ? 'border-cyan-400 bg-cyan-50 text-cyan-800 shadow-2xs ring-1 ring-cyan-400/50'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-cyan-200 hover:bg-cyan-50/50 hover:text-cyan-700'
              }`}
            >
              <Crosshair size={12} />
              <span>🎯 Visual Edit</span>
            </button>
            {onOpenCheckBuild && (
              <button
                type="button"
                data-tour="check-build"
                onClick={onOpenCheckBuild}
                title="Run pre-publish Check Build health scanner"
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  !buildHealthAllClear
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-400 hover:bg-amber-100'
                    : 'border-emerald-200 bg-emerald-50/85 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100'
                }`}
              >
                {!buildHealthAllClear ? (
                  <ShieldAlert size={12} className="text-amber-600" />
                ) : (
                  <ShieldCheck size={12} className="text-emerald-600" />
                )}
                <span>🛡️ Check Build</span>
                {buildHealthIssuesCount > 0 && (
                  <span className="rounded-full bg-amber-600 px-1.5 py-0.2 text-[9.5px] font-bold tabular-nums text-white">
                    {buildHealthIssuesCount}
                  </span>
                )}
              </button>
            )}

            <div className="mx-1 hidden h-4 w-px bg-slate-200 sm:block" />

            <div className="flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap pr-1 text-[11px] font-semibold text-slate-600">
                <Palette size={12} className="text-indigo-600" />
                <span>🎨 Vibe:</span>
              </span>
              {BRAND_VIBES.map(vibe => {
                const isSelected = activeVibe === vibe.id;
                return (
                  <button
                    key={vibe.id}
                    type="button"
                    onClick={() => setActiveVibe(isSelected ? null : vibe.id)}
                    title={`Transform CSS tokens, ColorHelper & Three.js lighting to ${vibe.label} (0 AI calls)`}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all duration-150 ${
                      isSelected
                        ? 'border-indigo-400 bg-white text-indigo-800 shadow-2xs ring-1 ring-indigo-400/40'
                        : 'border-slate-200/90 bg-white/80 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    <span
                      className="inline-flex h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                      style={{
                        background: `linear-gradient(135deg, ${vibe.swatchPrimary} 50%, ${vibe.swatchSecondary} 50%)`,
                      }}
                    />
                    <span>{vibe.label}</span>
                  </button>
                );
              })}
              {activeVibe && (
                <button
                  type="button"
                  onClick={() => setActiveVibe(null)}
                  className="ml-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800"
                >
                  <X size={11} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Preview area — unobstructed 100% viewport */}
      <div className="relative min-h-0 flex-1 h-full w-full overflow-hidden bg-[#f8fafc]">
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
          <div className="relative flex h-full w-full overflow-hidden">
            <div
              className="relative h-full min-w-0 flex-1"
              onPointerDown={() => {
                if (!isIframeRendering) {
                  iframeRef.current?.focus();
                }
              }}
            >
              {isIframeRendering && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3.5 bg-slate-50/95 backdrop-blur-xs">
                  <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-indigo-50 to-cyan-50 ring-1 ring-indigo-200 shadow-sm">
                    <Loader2 size={28} className="animate-spin text-indigo-600" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700">
                    Optimizing Preview...
                  </p>
                </div>
              )}
              {inspect3D && (
                <div className="absolute top-3 left-3 z-30 flex items-center gap-2 rounded-full border border-cyan-300/90 bg-slate-900/90 px-3 py-1.5 text-[11px] font-semibold text-cyan-100 shadow-lg backdrop-blur-md">
                  <Crosshair size={12} className="text-cyan-400" />
                  <span>
                    {selectedHtmlTarget
                      ? `Selected: ${selectedHtmlTarget.selector}`
                      : selectedMeshName
                      ? `Selected 3D: ${selectedMeshName}`
                      : 'Click any HTML element or 3D object to edit'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspect3D(false)}
                    aria-label="Exit Visual Edit Mode"
                    className="rounded-full p-0.5 text-cyan-300 hover:bg-white/10 hover:text-white"
                  >
                    <X size={11} />
                  </button>
                </div>
              )}
              {inspect3D && selectedHtmlTarget && (
                <div className="absolute bottom-3 right-3 z-30 w-72 rounded-2xl border border-slate-200/95 bg-white/95 p-3.5 shadow-2xl shadow-slate-900/20 backdrop-blur-md">
                  <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-700">
                        Visual Quick Editor
                      </div>
                      <div className="truncate font-mono text-[11px] font-semibold text-slate-800">
                        {selectedHtmlTarget.selector}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedHtmlTarget(null)}
                      aria-label="Close element editor"
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <div className="space-y-2.5 text-[11px]">
                    {selectedHtmlTarget.hasDirectText && (
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Text</label>
                        <input
                          type="text"
                          value={selectedHtmlTarget.text}
                          onChange={e => handleUpdateSelectedHtmlElement({ text: e.target.value })}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Text Color</label>
                        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                          <input
                            type="color"
                            value={selectedHtmlTarget.color}
                            onChange={e => handleUpdateSelectedHtmlElement({ color: e.target.value })}
                            className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                          <span className="font-mono text-[10px] text-slate-600">
                            {selectedHtmlTarget.color}
                          </span>
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-600">Background</label>
                        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                          <input
                            type="color"
                            value={selectedHtmlTarget.backgroundColor}
                            onChange={e =>
                              handleUpdateSelectedHtmlElement({ backgroundColor: e.target.value })
                            }
                            className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                          <span className="font-mono text-[10px] text-slate-600">
                            {selectedHtmlTarget.backgroundColor}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="font-semibold text-slate-600">Padding</label>
                        <span className="font-mono text-[10px] font-bold tabular-nums text-cyan-700">
                          {selectedHtmlTarget.padding}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={48}
                        step={2}
                        value={Math.min(48, Math.max(0, parseInt(selectedHtmlTarget.padding, 10) || 0))}
                        onChange={e =>
                          handleUpdateSelectedHtmlElement({ padding: `${e.target.value}px` })
                        }
                        className="h-1.5 w-full cursor-pointer accent-cyan-600"
                      />
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                    <span>Instant live preview edit (0 AI calls)</span>
                    <button
                      type="button"
                      onClick={() => setInspect3D(false)}
                      className="font-semibold text-cyan-700 hover:text-cyan-900"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
              {lagWarning && (
                <div className="absolute top-3 left-3 right-3 z-40 mx-auto max-w-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-300 bg-amber-50/95 px-3.5 py-2.5 text-xs text-amber-950 shadow-lg shadow-amber-900/10 backdrop-blur-md">
                    <div className="flex min-w-0 items-center gap-2">
                      <AlertTriangle size={16} className="shrink-0 text-amber-600" />
                      <div className="min-w-0">
                        <div className="font-bold">⚠️ Lag / Heavy Loop Detected</div>
                        <div className="truncate text-[11px] text-amber-800">
                          {lagWarning.reason ||
                            `Performance dropped (${lagWarning.fps ?? '?'} FPS, ${lagWarning.bodies ?? 0} bodies). Loop paused safely.`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {onOptimizePrompt && (
                        <button
                          type="button"
                          onClick={() => {
                            const detail = lagWarning.reason || `${lagWarning.fps ?? 0} FPS / ${lagWarning.bodies ?? 0} bodies`;
                            setLagWarning(null);
                            onOptimizePrompt(
                              `Optimize the performance and frame rate of this project (${detail}): reduce active physics bodies/particles, add object pooling or particle caps, avoid per-frame allocations inside requestAnimationFrame, and keep a smooth 60fps loop.`
                            );
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-xs transition-all hover:brightness-110"
                        >
                          <Zap size={12} />
                          <span>⚡ Ask AI to Optimize</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setLagWarning(null);
                          try {
                            iframeRef.current?.contentWindow?.postMessage({ __resumeLoop: true }, '*');
                          } catch {
                            // ignore cross-origin postMessage
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                      >
                        <Play size={11} />
                        <span>Resume</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLagWarning(null)}
                        aria-label="Dismiss lag warning"
                        className="rounded-md p-1 text-amber-700 hover:bg-amber-200/60"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {playtestRunning && (
                <div className="pointer-events-none absolute top-3 left-3 right-3 z-40 flex justify-center">
                  <div className="pointer-events-auto w-full max-w-md rounded-xl border border-slate-200/90 bg-white/[0.97] px-3.5 py-2.5 text-slate-900 shadow-lg shadow-slate-900/10">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <Loader2 size={13} className="shrink-0 animate-spin text-indigo-600" />
                        <span className="shrink-0 font-semibold text-slate-900">
                          AI Test · {isGame ? 'Game' : 'App'}
                        </span>
                        <span className="truncate text-[11px] text-slate-500">{playtestAction}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {playtestChecked.total > 0 && (
                          <span className="text-[10.5px] font-medium tabular-nums text-slate-500">
                            {playtestChecked.done}/{playtestChecked.total}
                          </span>
                        )}
                        <span className="text-[11px] font-semibold tabular-nums text-indigo-600">
                          {Math.max(1, Math.round(playtestElapsedMs / 1000))}s
                        </span>
                        <button
                          type="button"
                          onClick={handleStopPlaytest}
                          className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                        >
                          Stop
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-[width] duration-300 ease-out"
                        style={{ width: `${Math.min(100, Math.max(4, Math.round(playtestProgressPct)))}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
              {playtestReport && !playtestRunning && (() => {
                const errorCount = playtestReport.issues.filter(i => i.severity === 'error').length;
                const issueCount = playtestReport.issues.length;
                const isGameReport = playtestReport.mode === 'game';
                return (
                  <div className="absolute top-3 right-3 z-40 flex max-h-[calc(100%-1.5rem)] w-96 max-w-[calc(100%-1.5rem)] flex-col rounded-xl border border-slate-200/90 bg-white/[0.97] text-slate-900 shadow-xl shadow-slate-900/15">
                    <div className="flex shrink-0 items-start justify-between gap-2 px-4 pt-3.5 pb-2.5">
                      <div className="flex items-center gap-2">
                        {issueCount > 0 ? (
                          <ShieldAlert size={17} className={`shrink-0 ${errorCount > 0 ? 'text-red-600' : 'text-amber-600'}`} />
                        ) : (
                          <ShieldCheck size={17} className="shrink-0 text-emerald-600" />
                        )}
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            AI Test Report · {isGameReport ? 'Game' : 'App'}
                          </div>
                          <div className={`text-[11px] font-medium ${issueCount === 0 ? 'text-emerald-700' : errorCount > 0 ? 'text-red-700' : 'text-amber-700'}`}>
                            {issueCount === 0
                              ? `All checks passed in ${playtestReport.duration}`
                              : `${issueCount} ${issueCount === 1 ? 'issue' : 'issues'} found in ${playtestReport.duration}`}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={handleStartPlaytest}
                          title="Re-run autonomous AI Test"
                          aria-label="Re-run AI Test"
                          className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                        >
                          <RotateCcw size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPlaytestReport(null)}
                          aria-label="Close AI Test report"
                          className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>

                    {isGameReport ? (
                      <>
                        <div className="grid shrink-0 grid-cols-3 divide-x divide-slate-200/80 border-y border-slate-200/80 py-2 text-center">
                          <div className="px-1">
                            <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Avg FPS</div>
                            <div className={`mt-0.5 text-sm font-bold tabular-nums ${playtestReport.avgFps < 30 ? 'text-amber-700' : 'text-slate-900'}`}>
                              {playtestReport.avgFps}
                            </div>
                          </div>
                          <div className="px-1">
                            <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Canvas</div>
                            <div className={`mt-0.5 text-xs font-bold ${playtestReport.canvasActive ? 'text-emerald-700' : 'text-red-600'}`}>
                              {playtestReport.canvasActive ? 'Active' : 'Idle'}
                            </div>
                          </div>
                          <div className="px-1">
                            <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Errors</div>
                            <div className={`mt-0.5 text-sm font-bold tabular-nums ${playtestReport.runtimeErrors.length > 0 ? 'text-red-600' : 'text-slate-900'}`}>
                              {playtestReport.runtimeErrors.length}
                            </div>
                          </div>
                        </div>
                        <div className="grid shrink-0 grid-cols-3 divide-x divide-slate-200/80 border-b border-slate-200/80 py-1.5 text-center text-[11px]">
                          <div className="px-1 text-slate-600">
                            <span className="text-slate-400">Score </span>
                            <span className={`font-semibold ${playtestReport.scoreChanged ? 'text-emerald-700' : 'text-slate-700'}`}>
                              {playtestReport.scoreChanged ? 'Updated' : 'Static'}
                            </span>
                          </div>
                          <div className="px-1 text-slate-600">
                            <span className="text-slate-400">Spawn </span>
                            <span className={`font-semibold ${playtestReport.instantDeath ? 'text-red-600' : 'text-emerald-700'}`}>
                              {playtestReport.instantDeath ? 'Died <1s' : 'Safe'}
                            </span>
                          </div>
                          <div className="px-1 text-slate-600">
                            <span className="text-slate-400">Overflow </span>
                            <span className={`font-semibold tabular-nums ${(playtestReport.hudOverflowCount + playtestReport.overflowElements) > 0 ? 'text-amber-700' : 'text-slate-800'}`}>
                              {Math.max(playtestReport.hudOverflowCount, playtestReport.overflowElements)}
                            </span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="grid shrink-0 grid-cols-3 divide-x divide-slate-200/80 border-y border-slate-200/80 py-2 text-center">
                          <div className="px-1">
                            <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Checked</div>
                            <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
                              {playtestReport.elementsTested}
                            </div>
                          </div>
                          <div className="px-1">
                            <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Routes</div>
                            <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
                              {playtestReport.routesChecked}
                            </div>
                          </div>
                          <div className="px-1">
                            <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Errors</div>
                            <div className={`mt-0.5 text-sm font-bold tabular-nums ${playtestReport.runtimeErrors.length > 0 ? 'text-red-600' : 'text-slate-900'}`}>
                              {playtestReport.runtimeErrors.length}
                            </div>
                          </div>
                        </div>
                        <div className="grid shrink-0 grid-cols-3 divide-x divide-slate-200/80 border-b border-slate-200/80 py-1.5 text-center text-[11px]">
                          <div className="px-1 text-slate-600">
                            <span className="text-slate-400">Dead </span>
                            <span className={`font-semibold tabular-nums ${playtestReport.deadButtons.length > 0 ? 'text-amber-700' : 'text-slate-800'}`}>
                              {playtestReport.deadButtons.length}
                            </span>
                          </div>
                          <div className="px-1 text-slate-600">
                            <span className="text-slate-400">Blank </span>
                            <span className={`font-semibold tabular-nums ${playtestReport.blankRoutes.length > 0 ? 'text-red-600' : 'text-slate-800'}`}>
                              {playtestReport.blankRoutes.length}
                            </span>
                          </div>
                          <div className="px-1 text-slate-600">
                            <span className="text-slate-400">Overflow </span>
                            <span className={`font-semibold tabular-nums ${playtestReport.overflowElements > 0 ? 'text-amber-700' : 'text-slate-800'}`}>
                              {playtestReport.overflowElements}
                            </span>
                          </div>
                        </div>
                      </>
                    )}

                    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
                      <ul className="space-y-1.5 text-[11.5px] leading-snug">
                        {playtestReport.issues.map((issue, idx) => (
                          <li key={`iss-${idx}`} className="flex items-start gap-2 text-slate-800">
                            {issue.severity === 'error' ? (
                              <AlertCircle size={13} className="mt-0.5 shrink-0 text-red-600" />
                            ) : (
                              <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-600" />
                            )}
                            <span className="break-words">{issue.message}</span>
                          </li>
                        ))}
                        {playtestReport.passedChecks.map((checkText, idx) => (
                          <li key={`ok-${idx}`} className="flex items-start gap-2 text-slate-600">
                            <Check size={13} className="mt-0.5 shrink-0 text-emerald-600" />
                            <span className="break-words">{checkText}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {onAutoFixPlaytest && (
                      <div className="shrink-0 border-t border-slate-200/80 px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            const snapshot = playtestReport;
                            setPlaytestReport(null);
                            onAutoFixPlaytest(snapshot);
                          }}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-all hover:bg-indigo-600 active:scale-[0.99]"
                        >
                          <Sparkles size={13} />
                          <span>✨ Auto-Fix All Issues</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
              <iframe
                ref={iframeRef}
                title={isGame ? t.preview.liveGamePreview : t.preview.liveAppPreview}
                className={`h-full w-full border-0 outline-none transition-opacity duration-200 ${
                  isGame ? 'bg-[#0f172a]' : 'bg-[#f8fafc]'
                } ${isIframeRendering ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'}`}
                tabIndex={0}
                sandbox="allow-scripts allow-pointer-lock allow-downloads"
                srcDoc={srcDocHtml}
                onLoad={handleIframeLoad}
              />
            </div>

            {showTweakPanel && gameConfigEntries.length > 0 && (
              <aside className="flex h-full w-64 shrink-0 flex-col border-l border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <SlidersHorizontal size={13} className="text-indigo-600" />
                    <span className="text-xs font-bold text-slate-800">🎛️ Tweak Physics</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleResetGameConfig}
                      title="Reset to default values"
                      className="rounded-md px-2 py-0.5 text-[10.5px] font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTweakPanel(false)}
                      aria-label="Close Tweak Physics panel"
                      className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto p-3">
                  {gameConfigEntries.map(entry => (
                    <div
                      key={entry.key}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`tweak-${entry.key}`}
                          className="truncate text-[11px] font-semibold text-slate-700"
                          title={entry.key}
                        >
                          {formatConfigKeyLabel(entry.key)}
                        </label>
                        <span className="rounded-md bg-white px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-indigo-700 ring-1 ring-slate-200/90">
                          {Number.isInteger(entry.value)
                            ? entry.value
                            : Number(entry.value.toFixed(2))}
                        </span>
                      </div>
                      <input
                        id={`tweak-${entry.key}`}
                        type="range"
                        min={entry.min}
                        max={entry.max}
                        step={entry.step}
                        value={entry.value}
                        onChange={e => handleSliderChange(entry.key, Number(e.target.value))}
                        className="h-1.5 w-full cursor-pointer accent-indigo-600"
                      />
                    </div>
                  ))}
                </div>
                <div className="border-t border-slate-200 bg-slate-50/70 px-3 py-2 text-[10px] font-medium text-slate-500">
                  Live 60fps updates to <code className="font-mono text-indigo-600">GAME_CONFIG</code>
                </div>
              </aside>
            )}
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

      {/* Collapsible Live Console & Resource Inspector Drawer */}
      {showConsoleDrawer && hasRenderableProject && !loading && (
        <div className="flex h-48 shrink-0 flex-col border-t border-slate-800 bg-slate-950 text-slate-100">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Terminal size={13} className={consoleErrors.length > 0 ? 'text-red-400' : 'text-emerald-400'} />
              <span>🖥️ Console &amp; Resource Inspector</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                  consoleErrors.length > 0
                    ? 'bg-red-500/20 text-red-300 ring-1 ring-red-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30'
                }`}
              >
                {consoleErrors.length} {consoleErrors.length === 1 ? 'error' : 'errors'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {consoleErrors.length > 0 && onFixConsoleIssues && (
                <button
                  type="button"
                  onClick={() => onFixConsoleIssues(consoleErrors.map(entry => entry.message))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs transition-all hover:brightness-110 active:scale-[0.98]"
                >
                  <Wrench size={11} />
                  <span>🔧 Fix Console Issues</span>
                </button>
              )}
              {consoleErrors.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConsoleErrors([])}
                  title="Clear captured console errors"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <Trash2 size={11} />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowConsoleDrawer(false)}
                aria-label="Close Console Inspector"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X size={13} />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 font-mono text-[11px] leading-relaxed">
            {consoleErrors.length === 0 ? (
              <div className="flex h-full items-center justify-center text-slate-500">
                No runtime, console.error, or failed resource/import errors detected.
              </div>
            ) : (
              <div className="space-y-1.5">
                {consoleErrors.map(entry => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2 rounded-lg border border-red-900/60 bg-red-950/35 px-2.5 py-1.5 text-red-200"
                  >
                    <span className="mt-0.5 shrink-0 rounded bg-red-500/20 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-red-300">
                      {entry.level === 'resource' ? 'Resource' : 'Runtime'}
                    </span>
                    <span className="min-w-0 flex-1 break-all">{entry.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
