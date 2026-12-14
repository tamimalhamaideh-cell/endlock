import type { CreationType, VirtualFiles } from '@/types';
import {
  bundleVirtualFiles,
  ensureScriptOrderInHtml,
  normalizeVirtualPath,
  orderScriptDependencies,
} from '@/utils/virtualBundler';

export type BuildHealthCheckId =
  | 'viewport'
  | 'placeholder-img'
  | 'todo-stub'
  | 'secret-leak'
  | 'script-order';

export type BuildHealthSeverity = 'critical' | 'warning';

export interface BuildHealthIssue {
  id: BuildHealthCheckId;
  title: string;
  description: string;
  severity: BuildHealthSeverity;
  count: number;
  files: string[];
  samples: string[];
  autoFixable: boolean;
}

export interface BuildHealthCheckSummary {
  id: BuildHealthCheckId;
  title: string;
  passed: boolean;
  severity: BuildHealthSeverity;
  count: number;
  detail: string;
}

export interface BuildHealthReport {
  score: number;
  allClear: boolean;
  totalIssues: number;
  criticalCount: number;
  warningCount: number;
  checks: BuildHealthCheckSummary[];
  issues: BuildHealthIssue[];
  scannedAt: number;
}

const PLACEHOLDER_URL_REGEX =
  /https?:\/\/(?:(?:via\.)?placeholder\.com|placehold\.co|dummyimage\.com)(?:\/[^\s"'`<>)]*)?|(?:https?:\/\/(?:www\.)?example\.com\/[^\s"'`<>)]*\.(?:png|jpe?g|webp|gif|svg|avif))/gi;

const EMPTY_IMG_SRC_REGEX = /<img\b[^>]*\bsrc\s*=\s*(["'])\s*\1/gi;

const TODO_FIXME_REGEX = /\b(?:TODO|FIXME)\b(?:\s*[:\-–—][^\r\n<*]*)?/g;
const LOREM_IPSUM_REGEX = /\blorem\s+ipsum(?:\s+dolor\s+sit\s+amet)?[^"'<\r\n]*/gi;

const HARDCODED_SECRET_REGEX =
  /\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}|gsk_[A-Za-z0-9_-]{20,}|xai-[A-Za-z0-9_-]{20,}|re_[A-Za-z0-9_]{20,})\b/g;

function buildCleanSvgDataUri(label = 'Preview Asset'): string {
  const safeLabel = label.replace(/[<>&"']/g, '').slice(0, 32) || 'Preview Asset';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312e81"/><stop offset="55%" stop-color="#4338ca"/><stop offset="100%" stop-color="#0f766e"/></linearGradient></defs><rect width="800" height="500" rx="24" fill="url(#g)"/><circle cx="640" cy="120" r="95" fill="rgba(255,255,255,0.08)"/><circle cx="150" cy="400" r="120" fill="rgba(255,255,255,0.06)"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#e2e8f0" font-family="system-ui,sans-serif" font-size="24" font-weight="600">${safeLabel}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function collectScanTargets(
  code: string,
  files?: VirtualFiles
): Array<{ path: string; content: string }> {
  if (files && Object.keys(files).length > 0) {
    return Object.entries(files)
      .filter(([, content]) => typeof content === 'string' && content.trim().length > 0)
      .map(([path, content]) => ({ path, content }));
  }
  if (code && code.trim()) {
    return [{ path: 'index.html', content: code }];
  }
  return [];
}

function maskSecretSample(secret: string): string {
  if (secret.length <= 10) return `${secret.slice(0, 4)}…`;
  return `${secret.slice(0, 6)}…${secret.slice(-4)}`;
}

function checkScriptOrderMismatch(
  htmlContent: string,
  jsPaths: string[]
): { mismatch: boolean; actualOrder: string[]; expectedOrder: string[] } {
  const expectedOrder = orderScriptDependencies(
    Array.from(new Set(jsPaths.map(normalizeVirtualPath).filter(p => /\.js$/i.test(p))))
  );
  if (!htmlContent || expectedOrder.length <= 1) {
    return { mismatch: false, actualOrder: [], expectedOrder };
  }

  const scriptRegex =
    /<script\b[^>]*\bsrc\s*=\s*["']((?!https?:\/\/|\/\/|data:|blob:)[^"']+\.js)["'][^>]*>/gi;
  const actualOrder: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(htmlContent)) !== null) {
    actualOrder.push(normalizeVirtualPath(match[1]));
  }

  const expectedSet = new Set(expectedOrder);
  const presentExpected = actualOrder.filter(p => expectedSet.has(p));
  if (presentExpected.length !== expectedOrder.length) {
    return { mismatch: true, actualOrder, expectedOrder };
  }

  for (let i = 0; i < expectedOrder.length; i++) {
    if (presentExpected[i] !== expectedOrder[i]) {
      return { mismatch: true, actualOrder, expectedOrder };
    }
  }
  return { mismatch: false, actualOrder, expectedOrder };
}

export function scanBuildHealth(code: string, files?: VirtualFiles): BuildHealthReport {
  const targets = collectScanTargets(code, files);
  const issues: BuildHealthIssue[] = [];

  // 1. Missing <meta name="viewport">
  const htmlEntry =
    targets.find(t => /^index\.html?$/i.test(t.path)) ||
    targets.find(t => /\.html?$/i.test(t.path));
  const hasExplicitHtmlDoc = Boolean(htmlEntry);
  const htmlToCheckViewport = htmlEntry?.content || (!targets.some(t => /\.tsx?$/i.test(t.path)) ? code : '');
  const missingViewport =
    Boolean(htmlToCheckViewport && (/<html\b|<head\b|<!doctype/i.test(htmlToCheckViewport) || hasExplicitHtmlDoc)) &&
    !/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(htmlToCheckViewport);

  if (missingViewport) {
    issues.push({
      id: 'viewport',
      title: 'Missing mobile viewport meta tag',
      description:
        'Without <meta name="viewport">, mobile browsers render the page zoomed out as a tiny desktop layout.',
      severity: 'warning',
      count: 1,
      files: [htmlEntry?.path || 'index.html'],
      samples: ['<meta name="viewport" content="width=device-width, initial-scale=1.0" />'],
      autoFixable: true,
    });
  }

  // 2. Broken / placeholder image URLs & empty img src
  const placeholderFiles = new Set<string>();
  const placeholderSamples: string[] = [];
  let placeholderCount = 0;

  for (const target of targets) {
    const urlMatches = target.content.match(PLACEHOLDER_URL_REGEX) || [];
    const emptyMatches = target.content.match(EMPTY_IMG_SRC_REGEX) || [];
    const totalHere = urlMatches.length + emptyMatches.length;
    if (totalHere > 0) {
      placeholderCount += totalHere;
      placeholderFiles.add(target.path);
      for (const s of [...urlMatches, ...emptyMatches]) {
        if (placeholderSamples.length < 3) placeholderSamples.push(s.slice(0, 64));
      }
    }
  }

  if (placeholderCount > 0) {
    issues.push({
      id: 'placeholder-img',
      title: 'Placeholder or empty image sources',
      description:
        'Found external placeholder URLs or empty <img src=""> attributes that can break or render 404 boxes in production.',
      severity: 'warning',
      count: placeholderCount,
      files: Array.from(placeholderFiles),
      samples: placeholderSamples,
      autoFixable: true,
    });
  }

  // 3. Leftover TODO / FIXME / Lorem ipsum
  const todoFiles = new Set<string>();
  const todoSamples: string[] = [];
  let todoCount = 0;

  for (const target of targets) {
    const todoMatches = target.content.match(TODO_FIXME_REGEX) || [];
    const loremMatches = target.content.match(LOREM_IPSUM_REGEX) || [];
    const totalHere = todoMatches.length + loremMatches.length;
    if (totalHere > 0) {
      todoCount += totalHere;
      todoFiles.add(target.path);
      for (const s of [...todoMatches, ...loremMatches]) {
        if (todoSamples.length < 3) todoSamples.push(s.trim().slice(0, 64));
      }
    }
  }

  if (todoCount > 0) {
    issues.push({
      id: 'todo-stub',
      title: 'Unfinished TODO comments or Lorem Ipsum copy',
      description:
        'Detected leftover placeholder text or developer TODO/FIXME markers that should be cleaned up before publishing.',
      severity: 'warning',
      count: todoCount,
      files: Array.from(todoFiles),
      samples: todoSamples,
      autoFixable: true,
    });
  }

  // 4. Hardcoded API keys / secrets
  const secretFiles = new Set<string>();
  const secretSamples: string[] = [];
  let secretCount = 0;

  for (const target of targets) {
    const matches = target.content.match(HARDCODED_SECRET_REGEX) || [];
    if (matches.length > 0) {
      secretCount += matches.length;
      secretFiles.add(target.path);
      for (const s of matches) {
        if (secretSamples.length < 3) secretSamples.push(maskSecretSample(s));
      }
    }
  }

  if (secretCount > 0) {
    issues.push({
      id: 'secret-leak',
      title: 'Potential hardcoded API key detected',
      description:
        'Live API tokens embedded in client files are publicly visible. Store secrets in Share → Secrets (window.APP_SECRETS).',
      severity: 'critical',
      count: secretCount,
      files: Array.from(secretFiles),
      samples: secretSamples,
      autoFixable: true,
    });
  }

  // 5. Multi-file <script> dependency order in index.html
  const jsFiles = targets.filter(t => /\.js$/i.test(t.path)).map(t => t.path);
  let scriptOrderMismatch = false;
  if (htmlEntry && jsFiles.length > 1) {
    const orderCheck = checkScriptOrderMismatch(htmlEntry.content, jsFiles);
    if (orderCheck.mismatch) {
      scriptOrderMismatch = true;
      issues.push({
        id: 'script-order',
        title: 'Multi-file script load order needs alignment',
        description: `Local scripts in ${htmlEntry.path} should load in dependency order (${orderCheck.expectedOrder.join(' → ')}) to prevent ReferenceError.`,
        severity: 'critical',
        count: 1,
        files: [htmlEntry.path],
        samples: [orderCheck.expectedOrder.join(' → ')],
        autoFixable: true,
      });
    }
  }

  const issueById = new Map(issues.map(i => [i.id, i]));
  const checks: BuildHealthCheckSummary[] = [
    {
      id: 'viewport',
      title: 'Mobile Viewport Meta',
      passed: !issueById.has('viewport'),
      severity: 'warning',
      count: issueById.get('viewport')?.count || 0,
      detail: issueById.has('viewport')
        ? 'Missing <meta name="viewport"> tag'
        : 'Responsive viewport tag present',
    },
    {
      id: 'placeholder-img',
      title: 'Image & Media Assets',
      passed: !issueById.has('placeholder-img'),
      severity: 'warning',
      count: issueById.get('placeholder-img')?.count || 0,
      detail: issueById.has('placeholder-img')
        ? `${issueById.get('placeholder-img')?.count} placeholder or empty image source(s)`
        : 'No broken placeholder URLs found',
    },
    {
      id: 'todo-stub',
      title: 'Clean Copy (No TODO / Lorem)',
      passed: !issueById.has('todo-stub'),
      severity: 'warning',
      count: issueById.get('todo-stub')?.count || 0,
      detail: issueById.has('todo-stub')
        ? `${issueById.get('todo-stub')?.count} leftover marker(s)`
        : 'No TODO, FIXME, or Lorem Ipsum text',
    },
    {
      id: 'secret-leak',
      title: 'Zero Hardcoded Secrets',
      passed: !issueById.has('secret-leak'),
      severity: 'critical',
      count: issueById.get('secret-leak')?.count || 0,
      detail: issueById.has('secret-leak')
        ? `${issueById.get('secret-leak')?.count} hardcoded key pattern(s) exposed`
        : 'No exposed API keys in client code',
    },
    {
      id: 'script-order',
      title: 'Script Dependency Order',
      passed: !scriptOrderMismatch,
      severity: 'critical',
      count: scriptOrderMismatch ? 1 : 0,
      detail: scriptOrderMismatch
        ? 'Scripts out of foundation → UI → app order'
        : jsFiles.length > 1
        ? `Verified (${orderScriptDependencies(jsFiles).join(' → ')})`
        : 'Single-bundle or properly ordered scripts',
    },
  ];

  const criticalCount = issues
    .filter(i => i.severity === 'critical')
    .reduce((acc, i) => acc + i.count, 0);
  const warningCount = issues
    .filter(i => i.severity === 'warning')
    .reduce((acc, i) => acc + i.count, 0);
  const totalIssues = criticalCount + warningCount;
  const penalty = criticalCount * 24 + warningCount * 10;
  const score = Math.max(25, 100 - penalty);

  return {
    score,
    allClear: issues.length === 0,
    totalIssues,
    criticalCount,
    warningCount,
    checks,
    issues,
    scannedAt: Date.now(),
  };
}

function fixSingleFileContent(
  path: string,
  content: string,
  summarySet: Set<string>
): string {
  let next = content;
  const isHtml = /\.html?$/i.test(path);
  const fallbackDataUri = buildCleanSvgDataUri('Ready Asset');

  // 1. Viewport tag (HTML files)
  if (
    isHtml &&
    (/<html\b|<head\b|<!doctype/i.test(next) || /^index\.html?$/i.test(path)) &&
    !/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(next)
  ) {
    const viewportMeta =
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />';
    if (/<head\b[^>]*>/i.test(next)) {
      next = next.replace(/<head\b[^>]*>/i, m => `${m}\n${viewportMeta}`);
    } else if (/<html\b[^>]*>/i.test(next)) {
      next = next.replace(/<html\b[^>]*>/i, m => `${m}\n<head>\n${viewportMeta}\n</head>`);
    } else {
      next = `<head>\n${viewportMeta}\n</head>\n${next}`;
    }
    summarySet.add('Added responsive <meta name="viewport"> tag');
  }

  // 2. Placeholder / broken image URLs & empty img src
  if (PLACEHOLDER_URL_REGEX.test(next)) {
    PLACEHOLDER_URL_REGEX.lastIndex = 0;
    next = next.replace(PLACEHOLDER_URL_REGEX, () => fallbackDataUri);
    summarySet.add('Replaced placeholder image URLs with crisp offline SVG assets');
  }
  if (EMPTY_IMG_SRC_REGEX.test(next)) {
    EMPTY_IMG_SRC_REGEX.lastIndex = 0;
    next = next.replace(
      EMPTY_IMG_SRC_REGEX,
      (full, quote: string) => full.replace(`${quote}${quote}`, `${quote}${fallbackDataUri}${quote}`)
    );
    summarySet.add('Filled empty <img> src attributes with safe SVG fallbacks');
  }

  // 3. TODO / FIXME / Lorem ipsum
  if (LOREM_IPSUM_REGEX.test(next)) {
    LOREM_IPSUM_REGEX.lastIndex = 0;
    next = next.replace(LOREM_IPSUM_REGEX, 'Crafted interactive content ready to customize.');
    summarySet.add('Replaced Lorem Ipsum placeholder copy');
  }
  if (TODO_FIXME_REGEX.test(next)) {
    TODO_FIXME_REGEX.lastIndex = 0;
    // Strip comment lines containing only TODO/FIXME markers cleanly
    next = next.replace(/^[ \t]*(?:\/\/|#|<!--)[ \t]*(?:TODO|FIXME)\b[^\r\n]*(?:-->)?[ \t]*\r?\n?/gm, '');
    next = next.replace(/\/\*[\s\S]*?\b(?:TODO|FIXME)\b[\s\S]*?\*\//g, '');
    next = next.replace(/\b(?:TODO|FIXME)\b[:\s-]*/g, '');
    summarySet.add('Cleaned leftover TODO / FIXME markers');
  }

  // 4. Hardcoded secrets -> safely scrub to APP_SECRETS reference or empty string
  if (HARDCODED_SECRET_REGEX.test(next)) {
    HARDCODED_SECRET_REGEX.lastIndex = 0;
    const isScriptFile = /\.(js|ts|jsx|tsx)$/i.test(path);
    if (isScriptFile) {
      // Standalone JS variable assignments: const k = "sk-..." -> const k = (window.APP_SECRETS?.API_KEY || "")
      next = next.replace(
        /(=\s*)(["'`])((?:sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}|gsk_[A-Za-z0-9_-]{20,}|xai-[A-Za-z0-9_-]{20,}|re_[A-Za-z0-9_]{20,}))\2/g,
        (_m, eq: string) => `${eq}(window.APP_SECRETS?.API_KEY || "")`
      );
    }
    // Scrub any remaining occurrences inside URLs, HTML, or inline strings
    next = next.replace(HARDCODED_SECRET_REGEX, '');
    summarySet.add('Removed hardcoded API keys (use Share → Secrets instead)');
  }

  return next;
}

export function autoFixBuildHealthIssues(
  code: string,
  files: VirtualFiles,
  creationType: CreationType = 'app'
): {
  code: string;
  files: VirtualFiles;
  summary: string[];
  report: BuildHealthReport;
} {
  const summarySet = new Set<string>();
  const hasFiles = Object.keys(files).length > 0;
  const workingFiles: VirtualFiles = hasFiles
    ? { ...files }
    : code.trim()
    ? { 'index.html': code }
    : {};

  for (const [path, content] of Object.entries(workingFiles)) {
    if (typeof content !== 'string') continue;
    workingFiles[path] = fixSingleFileContent(path, content, summarySet);
  }

  // 5. Enforce multi-file <script> load order in index.html
  const htmlKey = Object.keys(workingFiles).find(k => /^index\.html?$/i.test(k));
  const jsFiles = Object.keys(workingFiles).filter(k => /\.js$/i.test(k));
  if (htmlKey && jsFiles.length > 1) {
    const mismatchBefore = checkScriptOrderMismatch(workingFiles[htmlKey], jsFiles).mismatch;
    const reorderedHtml = ensureScriptOrderInHtml(workingFiles[htmlKey], jsFiles);
    if (mismatchBefore || reorderedHtml !== workingFiles[htmlKey]) {
      workingFiles[htmlKey] = reorderedHtml;
      summarySet.add(
        `Ordered script tags cleanly (${orderScriptDependencies(jsFiles).join(' → ')})`
      );
    }
  }

  const nextCode =
    Object.keys(workingFiles).length > 0
      ? bundleVirtualFiles(workingFiles, creationType) ||
        fixSingleFileContent('index.html', code, summarySet)
      : fixSingleFileContent('index.html', code, summarySet);

  const report = scanBuildHealth(nextCode, hasFiles ? workingFiles : undefined);

  return {
    code: nextCode,
    files: hasFiles ? workingFiles : {},
    summary: Array.from(summarySet),
    report,
  };
}
