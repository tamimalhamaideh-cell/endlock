/**
 * xmlArtifactStreamer.ts — Endlock Studio
 * Token-by-token XML Artifact Stream Parser (<endlockArtifact> / <endlockAction>)
 * + Strict Config File Locking (Hidden Prompt Guard & Runtime Write Firewall)
 * + Live `npm install` -> `esm.sh` importmap hook + automatic Markdown fallback.
 */

import type { StudioVfsMap } from './inBrowserCompiler';
import {
  applySurgicalPatches,
  type SurgicalPatchApplyResult,
} from './surgicalPatchEngine';

export interface XmlArtifactMeta {
  id: string;
  title: string;
}

export interface XmlFileOpenEvent {
  filePath: string;
  isLocked: boolean;
}

export interface XmlFileChunkEvent {
  filePath: string;
  delta: string;
  fullContent: string;
  isPatch: boolean;
}

export interface XmlFileCloseEvent {
  filePath: string;
  content: string;
  isPatch: boolean;
}

export interface XmlShellCommandEvent {
  command: string;
  packages: string[];
}

export interface XmlArtifactStreamCallbacks {
  onArtifactStart?: (meta: XmlArtifactMeta) => void;
  onPlanOpen?: () => void;
  onPlanChunk?: (ev: { delta: string; fullContent: string }) => void;
  onPlanClose?: (ev: { content: string }) => void;
  onFileOpen?: (ev: XmlFileOpenEvent) => void;
  onFileChunk?: (ev: XmlFileChunkEvent) => void;
  onFileClose?: (ev: XmlFileCloseEvent) => void;
  onShellCommand?: (ev: XmlShellCommandEvent) => void;
  onLockedFileBlocked?: (filePath: string) => void;
  onFallbackMarkdownUsed?: (fileCount: number) => void;
}

export interface ParsedXmlArtifactSummary {
  artifact: XmlArtifactMeta | null;
  planText: string;
  usedXmlProtocol: boolean;
  usedMarkdownFallback: boolean;
  filesOpened: string[];
  filesCompleted: string[];
  blockedFiles: string[];
  shellCommands: XmlShellCommandEvent[];
  installedPackages: string[];
  rawText: string;
}

/* ---------- Strict Config File Locking (Hidden Prompt Guard) ---------- */

export const LOCKED_CONFIG_FILE_LIST = [
  'vite.config.ts',
  'tsconfig.json',
  'wrangler.toml',
  'functions/api/*',
] as const;

const LOCKED_EXACT_PATHS = new Set([
  'vite.config.ts',
  'vite.config.js',
  'vite.config.mjs',
  'vite.config.mts',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  'wrangler.toml',
  'wrangler.json',
  'wrangler.jsonc',
  'server.ts',
]);

export function normalizeArtifactFilePath(rawPath: string): string {
  const cleaned = String(rawPath || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/^\.\/+/, '')
    .replace(/^\/+/, '')
    .replace(/\/{2,}/g, '/');
  return cleaned;
}

export function isLockedConfigPath(rawPath: string): boolean {
  const normalized = normalizeArtifactFilePath(rawPath);
  if (!normalized) return true;
  // Block any path traversal attempts defensively
  const segments = normalized.split('/');
  if (segments.some((seg) => seg === '..')) return true;

  const lower = normalized.toLowerCase();
  if (LOCKED_EXACT_PATHS.has(lower)) return true;
  if (/^tsconfig\.[a-z0-9._-]+\.json$/i.test(lower)) return true;
  if (lower === 'functions/api' || lower.startsWith('functions/api/')) return true;
  return false;
}

export function assertUnlockedFileWrite(rawPath: string): { allowed: boolean; normalizedPath: string; reason?: string } {
  const normalizedPath = normalizeArtifactFilePath(rawPath);
  if (isLockedConfigPath(normalizedPath)) {
    return {
      allowed: false,
      normalizedPath,
      reason: `Blocked overwrite of protected config file: ${normalizedPath || rawPath}`,
    };
  }
  return { allowed: true, normalizedPath };
}

export function buildLockedConfigPromptGuard(): string {
  return [
    'STRICT PROTECTED INFRASTRUCTURE (HIDDEN LOCK — NEVER OVERWRITE OR MODIFY):',
    '- NEVER output `<endlockAction type="file">` or code blocks targeting:',
    '  vite.config.ts, tsconfig.json, tsconfig.*.json, wrangler.toml, wrangler.json*, server.ts, or ANY file under functions/api/*.',
    '- Only create or update user app files under `src/`, `index.html`, or `package.json` dependencies.',
    '- Any attempted write to a locked config path will be discarded by the runtime firewall.',
  ].join('\n');
}

export const XML_ARTIFACT_SYSTEM_RULES = [
  'Build expressive, production-quality React + TypeScript + Tailwind apps with complete real-world interactivity and rich, realistic seed data (never lorem ipsum).',
  'Output format:',
  '- Wrap your response in `<endlockArtifact id="kebab-id" title="App Title"> ... </endlockArtifact>`.',
  '- Emit a concise `<endlockPlan>...</endlockPlan>` first listing data models, core flows, and target files.',
  '- Emit each file via `<endlockAction type="file" filePath="src/...">...</endlockAction>` (use full file contents on creation; compact `<<<<<<< SEARCH` / `=======` / `>>>>>>> REPLACE` blocks on follow-up edits).',
  '- If adding an npm package, emit `<endlockAction type="shell">npm install <pkg></endlockAction>` first.',
  buildLockedConfigPromptGuard(),
].join('\n');

/* ---------- npm install Package Parser ---------- */

const VALID_NPM_SPEC_RE = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*(?:@[a-z0-9._-]+)?$/i;
const SHELL_IGNORED_PACKAGES = new Set([
  'react',
  'react-dom',
  'typescript',
  'vite',
  'wrangler',
  'esbuild',
  'tailwindcss',
  '@types/react',
  '@types/react-dom',
  '@types/node',
]);

export function extractNpmInstallPackages(command: string): string[] {
  const clean = String(command || '').trim();
  if (!clean) return [];
  const results: string[] = [];
  const segments = clean.split(/&&|;|\n/);
  for (const seg of segments) {
    const trimmed = seg.trim();
    const match = trimmed.match(/^(?:npm|pnpm|yarn|bun)\s+(?:install|i|add)\s+(.+)$/i);
    if (!match) continue;
    const tokens = match[1].split(/\s+/);
    for (const rawTok of tokens) {
      const tok = rawTok.trim().replace(/^["']|["']$/g, '');
      if (!tok || tok.startsWith('-')) continue;
      if (!VALID_NPM_SPEC_RE.test(tok)) continue;
      // Normalize package name (strip trailing @version for importmap lookup check)
      const pkgName = tok.startsWith('@')
        ? tok.replace(/^(@[^/]+\/[^@]+)@.+$/, '$1')
        : tok.replace(/@.+$/, '');
      if (SHELL_IGNORED_PACKAGES.has(pkgName.toLowerCase())) continue;
      if (!results.includes(pkgName)) {
        results.push(pkgName);
      }
    }
  }
  return results;
}

/* ---------- Utility Helpers ---------- */

const CLOSE_TAG = '</endlockAction>';
const OPEN_PLAN_PREFIX = '<endlockPlan';
const CLOSE_PLAN_TAG = '</endlockPlan>';
const OPEN_ACTION_PREFIX = '<endlockAction';
const OPEN_ARTIFACT_PREFIX = '<endlockArtifact';

function parseXmlAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrString)) !== null) {
    const key = m[1].toLowerCase();
    attrs[key] = (m[2] ?? m[3] ?? m[4] ?? '').trim();
  }
  return attrs;
}

function getSafeSuffixHoldbackLength(text: string, marker: string): number {
  const lower = text.toLowerCase();
  const markerLower = marker.toLowerCase();
  const maxCheck = Math.min(lower.length, markerLower.length - 1);
  for (let len = maxCheck; len >= 1; len--) {
    if (markerLower.startsWith(lower.slice(lower.length - len))) {
      return len;
    }
  }
  return 0;
}

function stripOptionalInnerFences(raw: string): string {
  let out = raw.replace(/^\r?\n/, '').replace(/\r?\n$/, '');
  const fenceMatch = out.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (fenceMatch) {
    out = fenceMatch[1];
  }
  return out;
}

function detectIsPatchBlock(content: string): boolean {
  return content.includes('<<<<<<< SEARCH') || (content.includes('=======') && content.includes('>>>>>>> REPLACE'));
}

/* ---------- Markdown Code-Block Fallback Extractor ---------- */

export interface MarkdownFallbackEntry {
  filePath: string;
  content: string;
  isPatch: boolean;
}

export function extractMarkdownFallbackFiles(rawText: string): {
  files: MarkdownFallbackEntry[];
  shellCommands: XmlShellCommandEvent[];
} {
  const files: MarkdownFallbackEntry[] = [];
  const shellCommands: XmlShellCommandEvent[] = [];
  const seenFiles = new Set<string>();

  const blockRe = /```([a-zA-Z0-9_+-]*)(?:[ \t]+([^\r\n`]+))?\r?\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(rawText)) !== null) {
    const lang = (m[1] || '').trim().toLowerCase();
    const headerPath = (m[2] || '').trim();
    const body = m[3] || '';

    if (lang === 'sh' || lang === 'bash' || lang === 'shell' || lang === 'zsh') {
      const pkgs = extractNpmInstallPackages(body);
      if (pkgs.length > 0) {
        shellCommands.push({ command: body.trim(), packages: pkgs });
      }
      continue;
    }

    let candidatePath = '';
    if (headerPath) {
      const pathToken = headerPath.replace(/^(?:file|path)\s*[:=]\s*/i, '').trim().split(/\s+/)[0];
      if (/[/.]/.test(pathToken)) {
        candidatePath = pathToken;
      }
    }
    if (!candidatePath) {
      const firstLine = body.split(/\r?\n/, 1)[0] || '';
      const commentMatch = firstLine.match(/^\s*(?:\/\/|\/\*|#|<!--)\s*(?:FILE|filePath)?\s*[:=]?\s*([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,8})/);
      if (commentMatch) {
        candidatePath = commentMatch[1];
      }
    }
    if (!candidatePath) continue;

    const normalized = normalizeArtifactFilePath(candidatePath);
    if (!normalized || seenFiles.has(normalized)) continue;
    seenFiles.add(normalized);
    files.push({
      filePath: normalized,
      content: body.replace(/\r?\n$/, ''),
      isPatch: detectIsPatchBlock(body),
    });
  }

  return { files, shellCommands };
}

/* ---------- Stateful Real-Time XML Artifact Stream Parser ---------- */

type ParserMode = 'idle' | 'in_plan' | 'in_file' | 'in_shell' | 'skipping';

export class XmlArtifactStreamParser {
  private callbacks: XmlArtifactStreamCallbacks;
  private mode: ParserMode = 'idle';
  private buffer = '';
  private rawText = '';
  private activePlanContent = '';
  private finalizedPlanText = '';
  private sawPlanTag = false;
  private activeFilePath = '';
  private activeFileContent = '';
  private activeShellContent = '';
  private artifact: XmlArtifactMeta | null = null;
  private sawXmlAction = false;
  private usedMarkdownFallback = false;
  private filesOpened: string[] = [];
  private filesCompleted: string[] = [];
  private blockedFiles: string[] = [];
  private shellCommands: XmlShellCommandEvent[] = [];
  private installedPackages: string[] = [];

  constructor(callbacks: XmlArtifactStreamCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public push(chunk: string): void {
    if (!chunk) return;
    this.rawText += chunk;
    this.buffer += chunk;
    this.drainBuffer(false);
  }

  public flush(): ParsedXmlArtifactSummary {
    this.drainBuffer(true);

    if (this.mode === 'in_plan') {
      if (this.buffer) {
        this.emitPlanDelta(this.buffer);
        this.buffer = '';
      }
      this.finalizeActivePlan();
    } else if (this.mode === 'in_file' && this.activeFilePath) {
      if (this.buffer) {
        this.emitFileDelta(this.buffer);
        this.buffer = '';
      }
      this.finalizeActiveFile();
    } else if (this.mode === 'in_shell') {
      if (this.buffer) {
        this.activeShellContent += this.buffer;
        this.buffer = '';
      }
      this.finalizeActiveShell();
    }

    // Automatic Markdown code-block fallback if model omitted XML tags
    if (!this.sawXmlAction && this.rawText.trim()) {
      const fallback = extractMarkdownFallbackFiles(this.rawText);
      if (fallback.files.length > 0 || fallback.shellCommands.length > 0) {
        this.usedMarkdownFallback = true;
        for (const cmd of fallback.shellCommands) {
          this.registerShellEvent(cmd);
        }
        for (const entry of fallback.files) {
          if (isLockedConfigPath(entry.filePath)) {
            this.blockedFiles.push(entry.filePath);
            this.callbacks.onLockedFileBlocked?.(entry.filePath);
            continue;
          }
          this.filesOpened.push(entry.filePath);
          this.callbacks.onFileOpen?.({ filePath: entry.filePath, isLocked: false });
          this.callbacks.onFileChunk?.({
            filePath: entry.filePath,
            delta: entry.content,
            fullContent: entry.content,
            isPatch: entry.isPatch,
          });
          this.filesCompleted.push(entry.filePath);
          this.callbacks.onFileClose?.({
            filePath: entry.filePath,
            content: entry.content,
            isPatch: entry.isPatch,
          });
        }
        this.callbacks.onFallbackMarkdownUsed?.(fallback.files.length);
      }
    }

    return this.getSummary();
  }

  public getSummary(): ParsedXmlArtifactSummary {
    return {
      artifact: this.artifact,
      planText: this.finalizedPlanText || this.activePlanContent.trim(),
      usedXmlProtocol: this.sawXmlAction,
      usedMarkdownFallback: this.usedMarkdownFallback,
      filesOpened: [...this.filesOpened],
      filesCompleted: [...this.filesCompleted],
      blockedFiles: [...this.blockedFiles],
      shellCommands: [...this.shellCommands],
      installedPackages: [...this.installedPackages],
      rawText: this.rawText,
    };
  }

  private emitPlanDelta(delta: string): void {
    if (!delta) return;
    this.activePlanContent += delta;
    this.callbacks.onPlanChunk?.({
      delta,
      fullContent: this.activePlanContent,
    });
  }

  private finalizeActivePlan(): void {
    const content = this.activePlanContent.trim();
    this.finalizedPlanText = content;
    this.activePlanContent = '';
    this.mode = 'idle';
    if (content) {
      this.callbacks.onPlanClose?.({ content });
    }
  }

  private emitFileDelta(delta: string): void {
    if (!delta) return;
    this.activeFileContent += delta;
    this.callbacks.onFileChunk?.({
      filePath: this.activeFilePath,
      delta,
      fullContent: this.activeFileContent,
      isPatch: detectIsPatchBlock(this.activeFileContent),
    });
  }

  private finalizeActiveFile(): void {
    const filePath = this.activeFilePath;
    const content = stripOptionalInnerFences(this.activeFileContent);
    const isPatch = detectIsPatchBlock(content);
    this.activeFilePath = '';
    this.activeFileContent = '';
    this.mode = 'idle';
    this.filesCompleted.push(filePath);
    this.callbacks.onFileClose?.({ filePath, content, isPatch });
  }

  private registerShellEvent(ev: XmlShellCommandEvent): void {
    this.shellCommands.push(ev);
    for (const pkg of ev.packages) {
      if (!this.installedPackages.includes(pkg)) {
        this.installedPackages.push(pkg);
      }
    }
    this.callbacks.onShellCommand?.(ev);
  }

  private finalizeActiveShell(): void {
    const command = this.activeShellContent.trim();
    this.activeShellContent = '';
    this.mode = 'idle';
    if (!command) return;
    const packages = extractNpmInstallPackages(command);
    this.registerShellEvent({ command, packages });
  }

  private drainBuffer(isEof: boolean): void {
    let safety = 0;
    while (safety++ < 10_000) {
      if (this.mode === 'idle') {
        const lower = this.buffer.toLowerCase();
        const artIdx = !this.artifact ? lower.indexOf(OPEN_ARTIFACT_PREFIX.toLowerCase()) : -1;
        const planIdx = !this.sawPlanTag ? lower.indexOf(OPEN_PLAN_PREFIX.toLowerCase()) : -1;
        const actIdx = lower.indexOf(OPEN_ACTION_PREFIX.toLowerCase());

        // Handle <endlockArtifact ...> first if earliest
        if (
          artIdx !== -1 &&
          (planIdx === -1 || artIdx < planIdx) &&
          (actIdx === -1 || artIdx < actIdx)
        ) {
          const closeBracket = this.buffer.indexOf('>', artIdx);
          if (closeBracket === -1) {
            if (!isEof) return;
            this.buffer = '';
            return;
          }
          const tagContent = this.buffer.slice(artIdx + OPEN_ARTIFACT_PREFIX.length, closeBracket);
          const attrs = parseXmlAttributes(tagContent);
          this.artifact = {
            id: attrs.id || 'endlock-artifact',
            title: attrs.title || 'Endlock Studio Build',
          };
          this.buffer = this.buffer.slice(closeBracket + 1);
          this.callbacks.onArtifactStart?.(this.artifact);
          continue;
        }

        // Handle <endlockPlan> before <endlockAction>
        if (planIdx !== -1 && (actIdx === -1 || planIdx < actIdx)) {
          const closeBracket = this.buffer.indexOf('>', planIdx);
          if (closeBracket === -1) {
            if (!isEof) {
              this.buffer = this.buffer.slice(planIdx);
              return;
            }
            this.buffer = '';
            return;
          }
          this.sawPlanTag = true;
          this.buffer = this.buffer.slice(closeBracket + 1);
          if (this.buffer.startsWith('\r\n')) this.buffer = this.buffer.slice(2);
          else if (this.buffer.startsWith('\n')) this.buffer = this.buffer.slice(1);
          this.mode = 'in_plan';
          this.activePlanContent = '';
          this.callbacks.onPlanOpen?.();
          continue;
        }

        if (actIdx === -1) {
          if (isEof) {
            this.buffer = '';
            return;
          }
          // Retain only potential partial opening tag prefix across chunk boundaries
          const holdA = getSafeSuffixHoldbackLength(this.buffer, OPEN_ACTION_PREFIX);
          const holdB = !this.artifact
            ? getSafeSuffixHoldbackLength(this.buffer, OPEN_ARTIFACT_PREFIX)
            : 0;
          const holdC = !this.sawPlanTag
            ? getSafeSuffixHoldbackLength(this.buffer, OPEN_PLAN_PREFIX)
            : 0;
          const hold = Math.max(holdA, holdB, holdC);
          this.buffer = hold > 0 ? this.buffer.slice(this.buffer.length - hold) : '';
          return;
        }

        const closeBracket = this.buffer.indexOf('>', actIdx);
        if (closeBracket === -1) {
          if (!isEof) {
            this.buffer = this.buffer.slice(actIdx);
            return;
          }
          this.buffer = '';
          return;
        }

        const tagAttrs = parseXmlAttributes(
          this.buffer.slice(actIdx + OPEN_ACTION_PREFIX.length, closeBracket)
        );
        const actionType = (tagAttrs.type || 'file').toLowerCase();
        this.buffer = this.buffer.slice(closeBracket + 1);
        this.sawXmlAction = true;

        if (actionType === 'shell') {
          this.mode = 'in_shell';
          this.activeShellContent = '';
          continue;
        }

        const rawPath = tagAttrs.filepath || tagAttrs.path || '';
        const normalizedPath = normalizeArtifactFilePath(rawPath);
        if (!normalizedPath || isLockedConfigPath(normalizedPath)) {
          const blockedTarget = normalizedPath || rawPath || '(invalid path)';
          this.blockedFiles.push(blockedTarget);
          this.callbacks.onLockedFileBlocked?.(blockedTarget);
          this.mode = 'skipping';
          continue;
        }

        // Trim single leading newline immediately after opening <endlockAction> tag
        if (this.buffer.startsWith('\r\n')) {
          this.buffer = this.buffer.slice(2);
        } else if (this.buffer.startsWith('\n')) {
          this.buffer = this.buffer.slice(1);
        }

        this.mode = 'in_file';
        this.activeFilePath = normalizedPath;
        this.activeFileContent = '';
        this.filesOpened.push(normalizedPath);
        this.callbacks.onFileOpen?.({ filePath: normalizedPath, isLocked: false });
        continue;
      }

      if (this.mode === 'in_plan') {
        const planCloseIdx = this.buffer.toLowerCase().indexOf(CLOSE_PLAN_TAG.toLowerCase());
        if (planCloseIdx !== -1) {
          const finalPart = this.buffer.slice(0, planCloseIdx);
          if (finalPart) this.emitPlanDelta(finalPart);
          this.buffer = this.buffer.slice(planCloseIdx + CLOSE_PLAN_TAG.length);
          this.finalizeActivePlan();
          continue;
        }
        if (isEof) return;
        const hold = getSafeSuffixHoldbackLength(this.buffer, CLOSE_PLAN_TAG);
        const safeLen = this.buffer.length - hold;
        if (safeLen > 0) {
          this.emitPlanDelta(this.buffer.slice(0, safeLen));
          this.buffer = this.buffer.slice(safeLen);
        }
        return;
      }

      const closeIdx = this.buffer.toLowerCase().indexOf(CLOSE_TAG.toLowerCase());

      if (this.mode === 'in_file') {
        if (closeIdx !== -1) {
          const finalPart = this.buffer.slice(0, closeIdx);
          if (finalPart) this.emitFileDelta(finalPart);
          this.buffer = this.buffer.slice(closeIdx + CLOSE_TAG.length);
          this.finalizeActiveFile();
          continue;
        }
        if (isEof) return;
        const hold = getSafeSuffixHoldbackLength(this.buffer, CLOSE_TAG);
        const safeLen = this.buffer.length - hold;
        if (safeLen > 0) {
          this.emitFileDelta(this.buffer.slice(0, safeLen));
          this.buffer = this.buffer.slice(safeLen);
        }
        return;
      }

      if (this.mode === 'in_shell') {
        if (closeIdx !== -1) {
          this.activeShellContent += this.buffer.slice(0, closeIdx);
          this.buffer = this.buffer.slice(closeIdx + CLOSE_TAG.length);
          this.finalizeActiveShell();
          continue;
        }
        if (isEof) return;
        const hold = getSafeSuffixHoldbackLength(this.buffer, CLOSE_TAG);
        const safeLen = this.buffer.length - hold;
        if (safeLen > 0) {
          this.activeShellContent += this.buffer.slice(0, safeLen);
          this.buffer = this.buffer.slice(safeLen);
        }
        return;
      }

      if (this.mode === 'skipping') {
        if (closeIdx !== -1) {
          this.buffer = this.buffer.slice(closeIdx + CLOSE_TAG.length);
          this.mode = 'idle';
          continue;
        }
        if (isEof) {
          this.buffer = '';
          this.mode = 'idle';
          return;
        }
        const hold = getSafeSuffixHoldbackLength(this.buffer, CLOSE_TAG);
        this.buffer = hold > 0 ? this.buffer.slice(this.buffer.length - hold) : '';
        return;
      }
    }
  }
}

/* ---------- Helper to Apply Streamed File Content Safely ---------- */

export function applyStreamedFileToVfs(
  currentVfs: StudioVfsMap,
  filePath: string,
  content: string,
  isPatch: boolean
): {
  ok: boolean;
  blocked: boolean;
  files: StudioVfsMap;
  patchResult?: SurgicalPatchApplyResult;
} {
  const check = assertUnlockedFileWrite(filePath);
  if (!check.allowed) {
    return { ok: false, blocked: true, files: currentVfs };
  }

  if (isPatch) {
    const patchInput = content.includes('FILE:')
      ? content
      : `FILE: ${check.normalizedPath}\n${content}`;
    const patchRes = applySurgicalPatches(currentVfs, patchInput);
    if (patchRes.ok && patchRes.appliedCount > 0) {
      // Double-check no locked config file was touched inside patch headers
      const safeOut: StudioVfsMap = { ...currentVfs };
      for (const [k, v] of Object.entries(patchRes.files)) {
        if (!isLockedConfigPath(k)) {
          safeOut[k] = v;
        }
      }
      return { ok: true, blocked: false, files: safeOut, patchResult: patchRes };
    }
    return { ok: false, blocked: false, files: currentVfs, patchResult: patchRes };
  }

  return {
    ok: true,
    blocked: false,
    files: {
      ...currentVfs,
      [check.normalizedPath]: content,
    },
  };
}
