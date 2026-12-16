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
  var emitConsole=function(msg,level){
    var clean=String(msg||'').trim();
    if(!clean||sentConsole>=30)return;
    if(/cdn\\.tailwindcss\\.com should not be used in production/i.test(clean))return;
    if(/Download the React DevTools/i.test(clean))return;
    sentConsole++;
    try{parent.postMessage({__consoleError:true,level:level||'error',message:clean.slice(0,500)},'*');}catch(e){}
  };
  var report=function(msg,level){
    var clean=String(msg||'').trim();
    if(!clean)return;
    emitConsole(clean,level||'error');
    if(sent>=3)return;
    if(/cdn\\.tailwindcss\\.com should not be used in production/i.test(clean))return;
    if(/Download the React DevTools/i.test(clean))return;
    sent++;
    try{parent.postMessage({__gameError:true,message:clean.slice(0,500)},'*');}catch(e){}
  };
  window.onerror=function(m,s,l){report(String(m||'Script error')+(s?' ('+s+':'+l+')':''),'error');};
  window.addEventListener('error',function(ev){
    try{
      var t=ev&&ev.target;
      if(t&&t!==window&&t.tagName){
        var tag=String(t.tagName).toUpperCase();
        if(tag==='SCRIPT'||tag==='LINK'||tag==='IMG'||tag==='SOURCE'||tag==='AUDIO'||tag==='VIDEO'){
          var resUrl=t.src||t.href||'';
          if(resUrl){
            report('Failed to load <'+tag.toLowerCase()+'> resource: '+resUrl,'resource');
          }
        }
      }
    }catch(err){}
  },true);
  window.onunhandledrejection=function(e){report('Unhandled promise rejection: '+toSafeMsg(e&&e.reason,'Unhandled rejection'),'error');};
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
        var origRender = T.WebGLRenderer.prototype.render;
        T.WebGLRenderer.prototype.render = function(scene, camera) {
          try {
            if (scene && scene.isScene) {
              if (!scene.background && window.AssetHelper && typeof window.AssetHelper.setSkybox === 'function') {
                window.AssetHelper.setSkybox(scene, 'cyberpunk');
              }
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
                var hemi = new T.HemisphereLight(0xffffff, 0x444444, 1.2);
                hemi.position.set(0, 50, 0);
                scene.add(hemi);
                var dir = new T.DirectionalLight(0xffffff, 1.5);
                dir.position.set(20, 40, 20);
                scene.add(dir);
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
      var checkT = setInterval(function() {
        if (window.THREE) {
          clearInterval(checkT);
          boostThreeScene();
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
  const openMatches = html.match(/<script\b[^>]*>/gi) || [];
  const closeMatches = html.match(/<\/script>/gi) || [];
  if (openMatches.length <= closeMatches.length) {
    return html;
  }
  const missingCount = openMatches.length - closeMatches.length;
  const closingTags = Array(missingCount).fill('</script>').join('\n');
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `${closingTags}\n</body>`);
  }
  if (/<\/html>/i.test(html)) {
    return html.replace(/<\/html>/i, `${closingTags}\n</html>`);
  }
  return `${html}\n${closingTags}`;
}

function balanceTruncatedJavaScript(rawJs: string): string {
  if (!rawJs || !rawJs.trim()) return rawJs;
  let src = rawJs.trimEnd();

  type OpenDelim = '{' | '(' | '[' | '${';
  const scanLexicalState = (code: string) => {
    const stack: Array<{ ch: OpenDelim; idx: number }> = [];
    let quote: '"' | "'" | '`' | null = null;
    let quoteStart = -1;
    let inLineComment = false;
    let inBlockComment = false;
    let blockCommentStart = -1;
    let inRegex = false;
    let inRegexClass = false;
    let regexStart = -1;
    let canStartRegex = true;
    let currentIdent = '';
    const regexKeywords = new Set([
      'return',
      'throw',
      'case',
      'typeof',
      'void',
      'delete',
      'await',
      'yield',
      'else',
      'do',
      'in',
      'of',
      'instanceof',
      'new',
    ]);

    const flushIdent = () => {
      if (!currentIdent) return;
      canStartRegex = regexKeywords.has(currentIdent);
      currentIdent = '';
    };

    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      const next = code[i + 1];

      if (inLineComment) {
        if (ch === '\n') {
          inLineComment = false;
        }
        continue;
      }
      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }
      if (inRegex) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === '[') {
          inRegexClass = true;
          continue;
        }
        if (ch === ']' && inRegexClass) {
          inRegexClass = false;
          continue;
        }
        if (ch === '/' && !inRegexClass) {
          inRegex = false;
          canStartRegex = false;
          continue;
        }
        if (ch === '\n') {
          inRegex = false;
        }
        continue;
      }
      if (quote) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (quote === '`' && ch === '$' && next === '{') {
          quote = null;
          stack.push({ ch: '${', idx: i });
          canStartRegex = true;
          i++;
          continue;
        }
        if (ch === quote) {
          quote = null;
          canStartRegex = false;
          continue;
        }
        if ((quote === "'" || quote === '"') && ch === '\n') {
          quote = null;
          canStartRegex = true;
        }
        continue;
      }

      if (/[A-Za-z0-9_$]/.test(ch)) {
        currentIdent += ch;
        continue;
      }
      flushIdent();

      if (ch === '/' && next === '/') {
        inLineComment = true;
        i++;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        blockCommentStart = i;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch;
        quoteStart = i;
        continue;
      }
      if (ch === '/' && canStartRegex) {
        inRegex = true;
        inRegexClass = false;
        regexStart = i;
        continue;
      }

      if (ch === '{' || ch === '(' || ch === '[') {
        stack.push({ ch, idx: i });
        canStartRegex = true;
        continue;
      }
      if (ch === '}' || ch === ')' || ch === ']') {
        const expected = ch === '}' ? '{' : ch === ')' ? '(' : '[';
        for (let s = stack.length - 1; s >= 0; s--) {
          if (stack[s].ch === expected || (ch === '}' && stack[s].ch === '${')) {
            const popped = stack[s];
            stack.length = s;
            if (popped.ch === '${') {
              quote = '`';
              quoteStart = i;
            }
            break;
          }
        }
        canStartRegex = false;
        continue;
      }

      if (',;:(=!?&|^~+-*%<>'.includes(ch) || ch === '/') {
        canStartRegex = true;
      } else if (ch === '.') {
        canStartRegex = false;
      }
    }
    flushIdent();

    return {
      stack,
      quote,
      quoteStart,
      inBlockComment,
      blockCommentStart,
      inRegex,
      regexStart,
    };
  };

  let state = scanLexicalState(src);

  if (state.inBlockComment && state.blockCommentStart >= 0) {
    src = src.slice(0, state.blockCommentStart).trimEnd();
    state = scanLexicalState(src);
  }
  if (state.inRegex && state.regexStart >= 0) {
    src = src.slice(0, state.regexStart).trimEnd();
    state = scanLexicalState(src);
  }
  if (state.quote) {
    // Strip odd trailing backslash so closing quote isn't escaped
    let trailingBackslashes = 0;
    for (let k = src.length - 1; k >= 0 && src[k] === '\\'; k--) {
      trailingBackslashes++;
    }
    if (trailingBackslashes % 2 === 1) {
      src = src.slice(0, -1);
    }
    src = `${src}${state.quote}`;
    state = scanLexicalState(src);
  }

  // Strip incomplete trailing dangling operators/tokens (up to 4 passes)
  for (let pass = 0; pass < 4; pass++) {
    const trimmed = src.trimEnd();
    if (!trimmed) break;
    if (trimmed.endsWith('=>')) {
      src = `${trimmed} {}`;
      break;
    }
    if (trimmed.endsWith(',')) {
      src = trimmed.slice(0, -1).trimEnd();
      continue;
    }
    if (
      /(?:\.(?:[A-Za-z_$][\w$]*)?|[=+\-*/%&|^?:<>!~])$/.test(trimmed) &&
      !/\+\+$|--$/.test(trimmed)
    ) {
      if (/\.$/i.test(trimmed) || /(?:[=+\-*/%&|^?:<>!~]|&&|\|\||\?\?)\s*$/.test(trimmed)) {
        const lastNewline = trimmed.lastIndexOf('\n');
        if (lastNewline >= 0) {
          src = trimmed.slice(0, lastNewline).trimEnd();
          continue;
        }
        const lastBoundary = Math.max(trimmed.lastIndexOf(';'), trimmed.lastIndexOf('{'));
        if (lastBoundary >= 0) {
          src = trimmed.slice(0, lastBoundary + 1).trimEnd();
          continue;
        }
        src = '';
        break;
      }
    }
    if (
      /(?:^|[\s;{}()[\]])(?:return|const|let|var|function|class|if|else|for|while|switch|case|try|catch|finally|typeof|void|delete|new|await|throw|import|export)\s*$/.test(
        trimmed
      )
    ) {
      const lastNewline = trimmed.lastIndexOf('\n');
      if (lastNewline >= 0) {
        src = trimmed.slice(0, lastNewline).trimEnd();
        continue;
      }
      const lastBoundary = Math.max(trimmed.lastIndexOf(';'), trimmed.lastIndexOf('{'));
      src = lastBoundary >= 0 ? trimmed.slice(0, lastBoundary + 1).trimEnd() : '';
      break;
    }
    break;
  }

  state = scanLexicalState(src);
  if (state.stack.length === 0) {
    return src;
  }

  const closers: string[] = [];
  for (let s = state.stack.length - 1; s >= 0; s--) {
    const open = state.stack[s].ch;
    if (open === '${') {
      closers.push('}`');
    } else if (open === '(') {
      closers.push(')');
    } else if (open === '[') {
      closers.push(']');
    } else {
      closers.push('\n}');
    }
  }
  return `${src}${closers.join('')}`;
}

function sanitizeGeneratedJS(code: string, isModule = false): string {
  if (!code || !code.trim()) return code;
  let cleaned = String(code);

  // 1. Fix any single or chained optional-chaining left-hand assignments (e.g. a?.b = 1 or a?.b?.c = 1)
  // Replace expressions containing ?. before single = with safe guards or strip ?. to .
  cleaned = cleaned.replace(
    /([a-zA-Z0-9_\.\?\(\)]+\?\.?[a-zA-Z0-9_\.\?\(\)]+)\s*=(?!=)/g,
    function(match, lhs) {
      if (lhs.indexOf('?.') === -1) return match;
      var safeObj = lhs.split('?.')[0];
      var cleanLhs = lhs.replace(/\?\./g, '.');
      return 'if (' + safeObj + ') ' + cleanLhs + ' =';
    }
  );

  // 2. Before auto-closing unclosed {, (, or [ brackets, strip any incomplete trailing line ending in operators (=, +, -, *, /, ., ,, (, [, ?, :, &, |)
  var lines = cleaned.split(/\r?\n/);
  while (lines.length > 0) {
    var lastLine = lines[lines.length - 1].trim();
    if (/[\+\-\*\/\.\,\(\[\?\:\&\|]$|=$/.test(lastLine)) {
      lines.pop();
    } else {
      break;
    }
  }
  cleaned = lines.join('\n');

  // Balance truncated brackets
  cleaned = balanceTruncatedJavaScript(cleaned);

  if (isModule || /^\s*(?:import|export)\s+/m.test(cleaned)) return cleaned;

  // 3. Test new Function(cleaned) in try/catch; progressively pop trailing lines until it succeeds
  try {
    new Function(cleaned);
    return cleaned;
  } catch (err) {
    if (!(err instanceof SyntaxError)) {
      return cleaned;
    }
    var attemptLines = cleaned.split(/\r?\n/);
    for (var i = 0; i < 10; i++) {
      if (attemptLines.length <= 1) break;
      attemptLines.pop();
      var attempt = balanceTruncatedJavaScript(attemptLines.join('\n').trimEnd());
      if (!attempt.trim()) break;
      try {
        new Function(attempt);
        return attempt;
      } catch (innerErr) {
        if (!(innerErr instanceof SyntaxError)) {
          return attempt;
        }
      }
    }
  }
  return cleaned;
}

function verifyAndRepairJavaScriptSyntax(rawJs: string, isModule = false): string {
  return sanitizeGeneratedJS(rawJs, isModule);
}

function injectErrorHook(
  code: string,
  appId: string,
  appSecrets?: Record<string, string>,
  creatorFiles?: PromptAttachment[]
): string {
  let sanitized = ensureBalancedScriptTags(preFlightSanitizeHtml(code));
  // Sanitize, verify syntax cleanly, and balance inline <script> blocks (strip accidental TypeScript + repair truncated brackets)
  sanitized = sanitized.replace(
    /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi,
    (m, openTag, body, closeTag) => {
      if (
        /\bsrc\s*=/i.test(openTag) ||
        /\btype\s*=\s*["'](?:application\/json|importmap|ld\+json)["']/i.test(openTag) ||
        openTag.includes('peerjs') ||
        body.includes('__gameError') ||
        body.includes('__ENDLOCK_')
      ) {
        return m;
      }
      const isModule = /\btype\s*=\s*["']module["']/i.test(openTag);
      const cleanBody = verifyAndRepairJavaScriptSyntax(sanitizeScriptTypeScript(body), isModule);
      return `${openTag}${cleanBody}${closeTag}`;
    }
  );
  let withDb = injectEndlockDbIntoHtml(sanitized, appId);
  // Replace any Three.js CDN <script> (including broken post-r160 three@0.169.0 / 0.170.0) with three@0.128.0 + unpkg dual-CDN fallback
  let replacedExistingThree = false;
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
    /\b(?:THREE|AssetHelper\.(?:createTree|createCar|createLowPolyTerrain|createArena|createCharacter|animateCharacter|setSkybox)|ControlHelper\.(?:attachThirdPerson|attachFirstPerson)|CombatHelper\.(?:shoot|attachHealthBar|createShrinkingZone)|VehicleHelper\.(?:createCarPhysics|createFlightPhysics|createDestructibleArena)|VoxelHelper\.createWorld|WorldHelper\.createOpenWorld|SportsHelper\.createStadium|WebGLRenderer|PerspectiveCamera)\b/.test(
      withDb
    );
  const threeScriptTag = needsThreeScript ? buildThreeJsScriptTags() : '';
  const helpersScript = withDb.includes('__ENDLOCK_RUNTIME_HELPERS_INSTALLED__')
    ? ''
    : buildPreviewRuntimeHelpersScript(appSecrets, creatorFiles);
  const errorHook = withDb.includes('__gameError') ? '' : ERROR_HOOK;
  const headPayload = `${errorHook}${threeScriptTag}${helpersScript}`;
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
  creatorFiles?: PromptAttachment[]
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
      preparedFiles[cleanPath] = /\.js$/i.test(cleanPath)
        ? balanceTruncatedJavaScript(sanitizeScriptTypeScript(content))
        : balanceTruncatedJavaScript(content);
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
  const usesThree = /\b(?:THREE|AssetHelper|ControlHelper|VoxelHelper|WorldHelper|SportsHelper|CombatHelper|VehicleHelper)\b|['"]three['"]/.test(allSource);
  const runtimeHelpersScript = buildPreviewRuntimeHelpersScript(appSecrets, creatorFiles);
  const threeHeadScript = usesThree ? buildThreeJsScriptTags().trim() : '';

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Endlock Preview</title>
    ${dbScriptTag}
    ${threeHeadScript}
    ${runtimeHelpersScript}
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
              usesThree ? "import * as __ENDLOCK_THREE__ from 'three'; window.THREE = __ENDLOCK_THREE__;" : "",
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
          nextSanitized[fp] = balanceTruncatedJavaScript(sanitizeScriptTypeScript(content));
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
      return hasCodeFiles(sanitizedIncomingFiles)
        ? buildImportMapPreviewHtml(sanitizedIncomingFiles, creationType, resolvedAppId, runtimeSecrets, creatorFiles)
        : preFlightSanitizeHtml(bundleVirtualFiles(sanitizedIncomingFiles, creationType));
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
    return injectErrorHook(displayedCode, resolvedAppId, runtimeSecrets, creatorFiles);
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

  useEffect(() => {
    setLagWarning(null);
    setConsoleErrors([]);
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
  }, [displayedCode, sanitizedIncomingFiles]);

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
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [scheduleReveal, clearRevealTimer, inspect3D, activeVibe]);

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
