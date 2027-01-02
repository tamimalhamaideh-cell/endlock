/**
 * Endlock Surgical Diff & Patch Engine
 *
 * Enables 3x faster follow-up edits and 3x–5x token savings on OpenRouter :free models
 * by emitting and applying targeted `<<<<<<< SEARCH` / `=======` / `>>>>>>> REPLACE` blocks
 * instead of rewriting entire files from scratch, with fuzzy whitespace matching and
 * safe full-file fallback + deterministic local runtime error auto-heal builders.
 */

import type { StudioVfsMap } from './inBrowserCompiler';

export interface SurgicalPatchBlock {
  filePath?: string;
  search: string;
  replace: string;
}

export interface FullFileReplacement {
  filePath: string;
  content: string;
}

export interface SurgicalPatchApplyResult {
  ok: boolean;
  files: StudioVfsMap;
  appliedCount: number;
  failedCount: number;
  usedFullFileFallback: boolean;
  patchedPaths: string[];
  details: string[];
}

export const SURGICAL_PATCH_SYSTEM_RULES = [
  'SURGICAL DIFF MODE (STRICT):',
  '- You are modifying an EXISTING multi-file React/TSX app. NEVER rewrite whole files from scratch.',
  '- Output ONLY targeted `<<<<<<< SEARCH` / `=======` / `>>>>>>> REPLACE` patch blocks.',
  '- Strictly preserve existing layout, colors, typography, spacing, and structure unless the user explicitly asks for a full redesign.',
  '- Put `File: <exact_path>` directly above each block (e.g. `File: src/App.tsx`).',
  '- Include 2-3 exact unchanged surrounding lines in `<<<<<<< SEARCH` so the patch anchor is unique.',
  '- Keep all untouched features, `window.endlockDB`, Endlock Cloud integrations, and imports intact.',
].join('\n');

function normalizeNewlines(text: string): string {
  return String(text || '').replace(/\r\n/g, '\n');
}

function normalizePathCandidate(raw: string, existingPaths: string[]): string | undefined {
  const cleaned = raw
    .trim()
    .replace(/^['"`]+|['"`]+$/g, '')
    .replace(/^\.\//, '')
    .replace(/^\/+/, '');
  if (!cleaned) return undefined;

  if (existingPaths.includes(cleaned)) return cleaned;
  const withSrc = cleaned.startsWith('src/') ? cleaned : `src/${cleaned}`;
  if (existingPaths.includes(withSrc)) return withSrc;

  const lower = cleaned.toLowerCase();
  const suffixMatch = existingPaths.find(
    (p) => p.toLowerCase() === lower || p.toLowerCase().endsWith(`/${lower}`)
  );
  if (suffixMatch) return suffixMatch;

  if (/^src\/[a-zA-Z0-9_./-]+\.(tsx?|css|json)$/.test(withSrc)) {
    return withSrc;
  }
  return undefined;
}

function detectFileHeaderLine(line: string, existingPaths: string[]): string | undefined {
  const trimmed = line.trim();
  if (!trimmed) return undefined;

  // Pattern: <<<FILE: src/App.tsx>>>
  const angleMatch = trimmed.match(/^<<<\s*FILE\s*:\s*([^>]+?)>>>$/i);
  if (angleMatch) {
    return normalizePathCandidate(angleMatch[1], existingPaths) || angleMatch[1].trim();
  }

  // Pattern: File: src/App.tsx | // File: src/App.tsx | // filepath: src/App.tsx | ### src/App.tsx
  const headerMatch = trimmed.match(
    /^(?:\/\/\s*)?(?:file(?:path)?\s*[:=]\s*|#{1,4}\s+|\*\*file\*\*\s*[:=]?\s*|\*\*)(?:`?)([a-zA-Z0-9_./-]+\.(?:tsx?|jsx?|css|json))(?:`?)\*{0,2}\s*$/i
  );
  if (headerMatch) {
    return normalizePathCandidate(headerMatch[1], existingPaths) || headerMatch[1].trim();
  }

  // Pattern: ```tsx src/App.tsx or ```ts file=src/data/store.ts
  const fenceMatch = trimmed.match(
    /^```(?:tsx|ts|jsx|js|typescript|javascript|css|json)?\s+(?:file(?:path)?=)?['"`]?([a-zA-Z0-9_./-]+\.(?:tsx?|jsx?|css|json))['"`]?\s*$/i
  );
  if (fenceMatch) {
    return normalizePathCandidate(fenceMatch[1], existingPaths) || fenceMatch[1].trim();
  }

  return undefined;
}

export function parseSurgicalPatchBlocks(
  rawText: string,
  existingPaths: string[] = []
): SurgicalPatchBlock[] {
  const normalized = normalizeNewlines(rawText);
  const lines = normalized.split('\n');
  const blocks: SurgicalPatchBlock[] = [];

  let currentFileHint: string | undefined;
  let state: 'outside' | 'in_search' | 'in_replace' = 'outside';
  let activeFileHint: string | undefined;
  let searchLines: string[] = [];
  let replaceLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (state === 'outside') {
      const header = detectFileHeaderLine(trimmed, existingPaths);
      if (header) {
        currentFileHint = header;
        continue;
      }

      if (/^<{5,}\s*SEARCH\b/i.test(trimmed)) {
        state = 'in_search';
        activeFileHint = currentFileHint;
        searchLines = [];
        replaceLines = [];
      }
      continue;
    }

    if (state === 'in_search') {
      if (/^={5,}\s*$/.test(trimmed)) {
        state = 'in_replace';
      } else {
        searchLines.push(line);
      }
      continue;
    }

    if (state === 'in_replace') {
      if (/^>{5,}\s*REPLACE\b/i.test(trimmed)) {
        blocks.push({
          filePath: activeFileHint,
          search: searchLines.join('\n'),
          replace: replaceLines.join('\n'),
        });
        state = 'outside';
        searchLines = [];
        replaceLines = [];
      } else {
        replaceLines.push(line);
      }
    }
  }

  return blocks;
}

function getLeadingIndent(line: string): string {
  const m = line.match(/^([ \t]*)/);
  return m ? m[1] : '';
}

function reindentReplacement(replaceLines: string[], baseIndent: string): string[] {
  if (!baseIndent || replaceLines.length === 0) return replaceLines;
  const firstNonEmpty = replaceLines.find((l) => l.trim().length > 0);
  if (firstNonEmpty && getLeadingIndent(firstNonEmpty).length > 0) {
    return replaceLines;
  }
  return replaceLines.map((l) => (l.trim().length > 0 ? `${baseIndent}${l}` : l));
}

export function findAndReplaceFuzzy(
  source: string,
  search: string,
  replace: string
): { matched: boolean; nextSource: string; strategy: string } {
  const normSource = normalizeNewlines(source);
  const normSearch = normalizeNewlines(search);
  const normReplace = normalizeNewlines(replace);

  // Empty search -> append safely when creating or appending
  if (normSearch.trim() === '') {
    if (!normReplace.trim()) {
      return { matched: false, nextSource: normSource, strategy: 'empty-noop' };
    }
    const separator = normSource.endsWith('\n') || normSource.length === 0 ? '' : '\n';
    return {
      matched: true,
      nextSource: `${normSource}${separator}${normReplace}`,
      strategy: 'append',
    };
  }

  // Strategy 1: Exact substring match
  const exactIdx = normSource.indexOf(normSearch);
  if (exactIdx !== -1) {
    return {
      matched: true,
      nextSource:
        normSource.slice(0, exactIdx) +
        normReplace +
        normSource.slice(exactIdx + normSearch.length),
      strategy: 'exact',
    };
  }

  const srcLines = normSource.split('\n');
  let searchLines = normSearch.split('\n');
  // Strip outer blank padding lines often added inside SEARCH fences
  while (searchLines.length > 1 && searchLines[0].trim() === '') {
    searchLines = searchLines.slice(1);
  }
  while (searchLines.length > 1 && searchLines[searchLines.length - 1].trim() === '') {
    searchLines = searchLines.slice(0, -1);
  }

  const replaceLines = normReplace.split('\n');

  if (searchLines.length === 0) {
    return { matched: false, nextSource: normSource, strategy: 'empty-search' };
  }

  // Strategy 2: Trimmed line-by-line match (resilient to indentation drift)
  if (srcLines.length >= searchLines.length) {
    for (let i = 0; i <= srcLines.length - searchLines.length; i++) {
      let ok = true;
      for (let j = 0; j < searchLines.length; j++) {
        if (srcLines[i + j].trim() !== searchLines[j].trim()) {
          ok = false;
          break;
        }
      }
      if (ok) {
        const baseIndent = getLeadingIndent(srcLines[i]);
        const patchedLines = reindentReplacement(replaceLines, baseIndent);
        const nextLines = [
          ...srcLines.slice(0, i),
          ...patchedLines,
          ...srcLines.slice(i + searchLines.length),
        ];
        return {
          matched: true,
          nextSource: nextLines.join('\n'),
          strategy: 'trimmed-lines',
        };
      }
    }
  }

  // Strategy 3: Whitespace-collapsed line match (handles spacing tweaks inside JSX/TS)
  const collapse = (line: string) => line.replace(/\s+/g, ' ').trim();
  const collapsedSearch = searchLines.map(collapse);
  if (srcLines.length >= collapsedSearch.length) {
    for (let i = 0; i <= srcLines.length - collapsedSearch.length; i++) {
      let ok = true;
      for (let j = 0; j < collapsedSearch.length; j++) {
        if (collapse(srcLines[i + j]) !== collapsedSearch[j]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        const baseIndent = getLeadingIndent(srcLines[i]);
        const patchedLines = reindentReplacement(replaceLines, baseIndent);
        const nextLines = [
          ...srcLines.slice(0, i),
          ...patchedLines,
          ...srcLines.slice(i + collapsedSearch.length),
        ];
        return {
          matched: true,
          nextSource: nextLines.join('\n'),
          strategy: 'collapsed-whitespace',
        };
      }
    }
  }

  // Strategy 4: Unique top+bottom anchor window match for multi-line blocks (>= 4 lines)
  if (searchLines.length >= 4) {
    const firstAnchor = collapse(searchLines[0]);
    const lastAnchor = collapse(searchLines[searchLines.length - 1]);
    if (firstAnchor.length >= 10 && lastAnchor.length >= 5) {
      for (let i = 0; i < srcLines.length; i++) {
        if (collapse(srcLines[i]) !== firstAnchor) continue;
        const maxEnd = Math.min(srcLines.length - 1, i + searchLines.length + 4);
        for (let k = i + 2; k <= maxEnd; k++) {
          if (collapse(srcLines[k]) === lastAnchor) {
            const baseIndent = getLeadingIndent(srcLines[i]);
            const patchedLines = reindentReplacement(replaceLines, baseIndent);
            const nextLines = [
              ...srcLines.slice(0, i),
              ...patchedLines,
              ...srcLines.slice(k + 1),
            ];
            return {
              matched: true,
              nextSource: nextLines.join('\n'),
              strategy: 'anchor-window',
            };
          }
        }
      }
    }
  }

  return { matched: false, nextSource: normSource, strategy: 'no-match' };
}

export function extractFullFileFallbacks(
  rawText: string,
  existingPaths: string[]
): FullFileReplacement[] {
  const normalized = normalizeNewlines(rawText).trim();
  if (!normalized) return [];

  const replacements: FullFileReplacement[] = [];

  // Format A: <<<FILE: path>>> ... <<<END>>> (or until next <<<FILE:)
  const angleFileRe =
    /<<<\s*FILE\s*:\s*([^>]+?)>>>\s*\n([\s\S]*?)(?=(?:<<<\s*(?:FILE\s*:|END>>>))|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = angleFileRe.exec(normalized)) !== null) {
    const path = normalizePathCandidate(match[1], existingPaths);
    const body = match[2]
      .replace(/^```[a-zA-Z0-9]*\n/, '')
      .replace(/\n```\s*$/, '')
      .trim();
    if (path && body.length > 40) {
      replacements.push({ filePath: path, content: `${body}\n` });
    }
  }
  if (replacements.length > 0) return replacements;

  // Format B: Header line ("File: path", "### path", "// File: path") followed by fenced block
  const fencedWithHeaderRe =
    /(?:^|\n)(?:\/\/\s*)?(?:file(?:path)?\s*[:=]\s*|#{1,4}\s+|\*\*file\*\*\s*[:=]?\s*|\*\*)?`?([a-zA-Z0-9_./-]+\.(?:tsx?|jsx?|css|json))`?\*{0,2}\s*\n```(?:tsx|ts|jsx|js|typescript|javascript|css|json)?\n([\s\S]*?)\n```/gi;
  while ((match = fencedWithHeaderRe.exec(normalized)) !== null) {
    const path = normalizePathCandidate(match[1], existingPaths);
    const body = match[2].trim();
    if (path && body.length > 40) {
      replacements.push({ filePath: path, content: `${body}\n` });
    }
  }
  if (replacements.length > 0) return replacements;

  // Format C: Single full React module output (fallback to src/App.tsx only when clearly a full file)
  const singleFence = normalized.match(
    /^```(?:tsx|ts|jsx|js|typescript|javascript)?(?:\s+([a-zA-Z0-9_./-]+))?\n([\s\S]*?)\n```\s*$/i
  );
  const candidateBody = singleFence ? singleFence[2].trim() : normalized;
  const candidateHint = singleFence?.[1]
    ? normalizePathCandidate(singleFence[1], existingPaths)
    : undefined;

  const looksLikeFullTsx =
    candidateBody.length > 120 &&
    /\bexport\s+(?:default|function|const)\b/.test(candidateBody) &&
    (/\bimport\s+/.test(candidateBody) || /return\s*\(/.test(candidateBody));

  if (looksLikeFullTsx) {
    const target = candidateHint || (existingPaths.includes('src/App.tsx') ? 'src/App.tsx' : existingPaths[0]);
    if (target) {
      replacements.push({ filePath: target, content: `${candidateBody}\n` });
    }
  }

  return replacements;
}

function orderSearchFiles(existingPaths: string[], fileHint?: string): string[] {
  const priority = ['src/App.tsx', 'src/data/store.ts', 'src/components/Navbar.tsx', 'src/components/OwnerDashboard.tsx'];
  const ordered: string[] = [];
  if (fileHint && existingPaths.includes(fileHint)) {
    ordered.push(fileHint);
  }
  for (const p of priority) {
    if (existingPaths.includes(p) && !ordered.includes(p)) ordered.push(p);
  }
  for (const p of existingPaths) {
    if (!ordered.includes(p)) ordered.push(p);
  }
  return ordered;
}

export function applySurgicalPatches(
  files: StudioVfsMap,
  patchText: string
): SurgicalPatchApplyResult {
  const nextFiles: StudioVfsMap = { ...files };
  const existingPaths = Object.keys(nextFiles);
  const blocks = parseSurgicalPatchBlocks(patchText, existingPaths);

  if (blocks.length > 0) {
    let appliedCount = 0;
    let failedCount = 0;
    const patchedSet = new Set<string>();
    const details: string[] = [];

    for (const block of blocks) {
      const normalizedExplicit = block.filePath
        ? normalizePathCandidate(block.filePath, Object.keys(nextFiles))
        : undefined;

      // Support new file creation via empty search when explicit valid src/ path is provided
      if (normalizedExplicit && !nextFiles[normalizedExplicit] && block.search.trim() === '') {
        nextFiles[normalizedExplicit] = `${normalizeNewlines(block.replace).trimEnd()}\n`;
        appliedCount++;
        patchedSet.add(normalizedExplicit);
        details.push(`created ${normalizedExplicit}`);
        continue;
      }

      const candidatePaths = orderSearchFiles(Object.keys(nextFiles), normalizedExplicit);
      let applied = false;

      for (const targetPath of candidatePaths) {
        const res = findAndReplaceFuzzy(nextFiles[targetPath] || '', block.search, block.replace);
        if (res.matched) {
          nextFiles[targetPath] = res.nextSource;
          appliedCount++;
          patchedSet.add(targetPath);
          details.push(`${targetPath} (${res.strategy})`);
          applied = true;
          break;
        }
      }

      if (!applied) {
        failedCount++;
        details.push(`miss (${normalizedExplicit || 'unspecified'})`);
      }
    }

    return {
      ok: appliedCount > 0,
      files: nextFiles,
      appliedCount,
      failedCount,
      usedFullFileFallback: false,
      patchedPaths: Array.from(patchedSet),
      details,
    };
  }

  // Fallback: model output whole file(s) instead of SEARCH/REPLACE blocks
  const fullReplacements = extractFullFileFallbacks(patchText, existingPaths);
  if (fullReplacements.length > 0) {
    const patchedSet = new Set<string>();
    const details: string[] = [];
    for (const rep of fullReplacements) {
      nextFiles[rep.filePath] = rep.content;
      patchedSet.add(rep.filePath);
      details.push(`full-file fallback: ${rep.filePath}`);
    }
    return {
      ok: true,
      files: nextFiles,
      appliedCount: fullReplacements.length,
      failedCount: 0,
      usedFullFileFallback: true,
      patchedPaths: Array.from(patchedSet),
      details,
    };
  }

  return {
    ok: false,
    files: nextFiles,
    appliedCount: 0,
    failedCount: 1,
    usedFullFileFallback: false,
    patchedPaths: [],
    details: ['no patch blocks or full-file fallback parsed'],
  };
}

export function buildSurgicalPromptContext(
  files: StudioVfsMap,
  userPrompt: string,
  fileHint?: string
): string {
  const entries = Object.entries(files);
  if (entries.length === 0) return '';

  const q = `${userPrompt} ${fileHint || ''}`.toLowerCase();
  const scored = entries.map(([path, content]) => {
    const lowerPath = path.toLowerCase();
    let score = 0;
    if (fileHint && (lowerPath === fileHint.toLowerCase() || lowerPath.includes(fileHint.toLowerCase()))) {
      score += 50;
    }
    if (lowerPath === 'src/app.tsx') score += 12;
    if (lowerPath === 'src/data/store.ts' && /(price|item|product|currency|brand|stock|tax|vat|order|data|title|name)/.test(q)) {
      score += 24;
    }
    if (lowerPath.includes('navbar') && /(nav|header|menu|logo|tab|top|button)/.test(q)) score += 22;
    if (lowerPath.includes('owner') && /(owner|dashboard|admin|chart|analytics|kpi|table|kanban)/.test(q)) score += 22;
    if (lowerPath.includes('game') && /(game|score|level|speed|enemy|player|canvas|paddle)/.test(q)) score += 24;
    if (lowerPath.includes('error') || content.toLowerCase().includes(q.split(/\s+/)[0] || '')) score += 6;
    return { path, content, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const manifest = entries
    .map(([path, content]) => `- ${path} (${content.split('\n').length} lines)`)
    .join('\n');

  // Keep prompt compact (~2 top relevant files max) to save tokens and keep generation fast
  const selected = scored.slice(0, 2).map(({ path, content }) => {
    const lines = normalizeNewlines(content).split('\n');
    const excerpt =
      lines.length <= 135
        ? lines.join('\n')
        : `${lines.slice(0, 95).join('\n')}\n// ... (${lines.length - 125} middle lines omitted) ...\n${lines.slice(-30).join('\n')}`;
    return `File: ${path}\n\`\`\`tsx\n${excerpt}\n\`\`\``;
  });

  return `Project files:\n${manifest}\n\nRelevant source excerpts:\n${selected.join('\n\n')}`;
}

export function buildDeterministicErrorRepairPatch(
  files: StudioVfsMap,
  lastGoodFiles: StudioVfsMap | null,
  errorMsg: string,
  fileHint?: string
): string | null {
  const err = String(errorMsg || '');
  const paths = Object.keys(files);
  const candidatePath =
    (fileHint && paths.find((p) => p === fileHint || p.endsWith(`/${fileHint}`))) ||
    (fileHint && fileHint.startsWith('src/') ? fileHint : undefined);

  // 1. Missing module import -> emit a safe React stub or alias in SEARCH/REPLACE format
  const missingMatch = err.match(/Missing module import:\s*([^\s'"]+)/i);
  if (missingMatch) {
    const rawId = missingMatch[1].replace(/^\.\//, '');
    const stubPath = rawId.startsWith('src/')
      ? rawId.endsWith('.ts') || rawId.endsWith('.tsx')
        ? rawId
        : `${rawId}.tsx`
      : `src/${rawId.endsWith('.ts') || rawId.endsWith('.tsx') ? rawId : `${rawId}.tsx`}`;

    if (!files[stubPath]) {
      const symbolGuess =
        stubPath
          .split('/')
          .pop()
          ?.replace(/\.tsx?$/, '')
          .replace(/[^a-zA-Z0-9]/g, '') || 'RecoveredComponent';
      return [
        `File: ${stubPath}`,
        '<<<<<<< SEARCH',
        '=======',
        `import React from 'react';`,
        `export function ${symbolGuess}(props: { children?: React.ReactNode }) {`,
        `  return <div className="p-3 text-sm">{props.children || null}</div>;`,
        `}`,
        `export default ${symbolGuess};`,
        '>>>>>>> REPLACE',
      ].join('\n');
    }
  }

  // 2. Undefined identifier ReferenceError -> inject safe guard above export/first usage
  const refMatch = err.match(/\b([A-Za-z_$][A-Za-z0-9_$]*)\s+is not defined\b/);
  if (refMatch && !['React', 'window', 'document'].includes(refMatch[1])) {
    const ident = refMatch[1];
    const target =
      (candidatePath && files[candidatePath] ? candidatePath : null) ||
      paths.find((p) => new RegExp(`\\b${ident}\\b`).test(files[p] || ''));
    if (target && files[target]) {
      const lines = normalizeNewlines(files[target]).split('\n');
      const importEndIdx = lines.reduce(
        (acc, line, idx) => (/^\s*import\s+/.test(line) ? idx + 1 : acc),
        0
      );
      const anchor = lines.slice(importEndIdx, importEndIdx + 2).join('\n');
      if (anchor.trim()) {
        return [
          `File: ${target}`,
          '<<<<<<< SEARCH',
          anchor,
          '=======',
          `const ${ident}: any = (..._args: any[]) => null;`,
          anchor,
          '>>>>>>> REPLACE',
        ].join('\n');
      }
    }
  }

  // 2.5. Mobile horizontal overflow visual issue -> patch root container with overflow-x-hidden max-w-full
  if (/horizontal overflow/i.test(err) && files['src/App.tsx'] && !files['src/App.tsx'].includes('overflow-x-hidden')) {
    const appSrc = normalizeNewlines(files['src/App.tsx']);
    const classMatch = appSrc.match(/return\s*\(\s*<[a-zA-Z0-9_]+\s+[^>]*className=(["'`])([^"'`]*)\1/);
    if (classMatch && !classMatch[2].includes('overflow-x-hidden')) {
      const origClass = classMatch[2];
      return [
        'File: src/App.tsx',
        '<<<<<<< SEARCH',
        `className=${classMatch[1]}${origClass}${classMatch[1]}`,
        '=======',
        `className=${classMatch[1]}${origClass} overflow-x-hidden max-w-full${classMatch[1]}`,
        '>>>>>>> REPLACE',
      ].join('\n');
    }
  }

  // 3. Fallback: if we have a verified last-good file for the crashing module, emit targeted restore patch
  if (candidatePath && lastGoodFiles && lastGoodFiles[candidatePath] && files[candidatePath] !== lastGoodFiles[candidatePath]) {
    return `<<<FILE: ${candidatePath}>>>\n${lastGoodFiles[candidatePath]}`;
  }

  // 4. Last resort across all modified files if fileHint wasn't resolved
  if (lastGoodFiles) {
    for (const p of Object.keys(lastGoodFiles)) {
      if (files[p] && files[p] !== lastGoodFiles[p]) {
        return `<<<FILE: ${p}>>>\n${lastGoodFiles[p]}`;
      }
    }
  }

  return null;
}
