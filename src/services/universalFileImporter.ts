/**
 * universalFileImporter.ts — Zero-Rejection File, Folder, Media, 3D & .ZIP Importer/Exporter
 * Accepts literally ANY file type, folder hierarchy, standalone .html, media/3D binary asset,
 * or .zip archive (Lovable, Bolt, Google AI Studio, GitHub) with 0 file rejections and clean
 * round-trip .zip exports.
 */

import JSZip from 'jszip';
import type { StudioVfsMap } from './inBrowserCompiler';
import {
  loadProjectAssets,
  saveProjectAssets,
  saveProjectVfs,
  type StoredBinaryAsset,
} from './indexedDbVfs';
import { unlockStudioBadge } from './studioBadgesEngine';
import { OPFSDiskVault } from './hybridNeuralBrain';
import { getMlWeightsOpfsFilename } from './mediaAndAiLab';

export interface UniversalInputEntry {
  file: File;
  relativePath?: string;
}

export interface ImportedAssetSummary {
  assetPath: string;
  fileName: string;
  mimeType: string;
  size: number;
  publicRef: string;
}

export interface UniversalImportResult {
  ok: true;
  projectId: string;
  projectName: string;
  kind: 'zip-project' | 'standalone-html' | 'code-and-assets' | 'media-assets';
  textFiles: StudioVfsMap;
  binaryAssets: ImportedAssetSummary[];
  importedCount: number;
  skippedSystemCount: number;
  primaryEntryFile: string;
  summaryText: string;
}

const KNOWN_TEXT_EXTENSIONS = new Set([
  'tsx', 'ts', 'jsx', 'js', 'mjs', 'cjs', 'css', 'scss', 'sass', 'less',
  'html', 'htm', 'xhtml', 'json', 'jsonc', 'json5', 'py', 'pyw', 'md', 'mdx',
  'txt', 'csv', 'tsv', 'sql', 'xml', 'yml', 'yaml', 'svg', 'glsl', 'vert',
  'frag', 'wgsl', 'toml', 'ini', 'cfg', 'conf', 'env', 'sh', 'bash', 'zsh',
  'bat', 'cmd', 'ps1', 'gitignore', 'gitattributes', 'npmrc', 'nvmrc',
  'editorconfig', 'dockerfile', 'prisma', 'graphql', 'gql', 'vue', 'svelte',
  'astro', 'php', 'rb', 'go', 'rs', 'java', 'kt', 'kts', 'swift', 'c', 'cpp',
  'cc', 'cxx', 'h', 'hpp', 'cs', 'r', 'lua', 'pl', 'lock', 'log', 'map',
]);

const KNOWN_BINARY_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  avif: 'image/avif',
  tiff: 'image/tiff',
  tif: 'image/tiff',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
  avi: 'video/x-msvideo',
  mkv: 'video/x-matroska',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  flac: 'audio/flac',
  aac: 'audio/aac',
  m4a: 'audio/mp4',
  opus: 'audio/opus',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  obj: 'model/obj',
  fbx: 'application/octet-stream',
  stl: 'model/stl',
  usdz: 'model/vnd.usdz+zip',
  dae: 'model/vnd.collada+xml',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  eot: 'application/vnd.ms-fontobject',
  pdf: 'application/pdf',
  wasm: 'application/wasm',
  bin: 'application/octet-stream',
  dat: 'application/octet-stream',
  exe: 'application/octet-stream',
  dmg: 'application/octet-stream',
};

const COMPRESSED_MEDIA_EXTS = new Set([
  'png', 'jpg', 'jpeg', 'webp', 'gif', 'avif',
  'mp4', 'webm', 'mov', 'm4v', 'mkv',
  'mp3', 'ogg', 'aac', 'm4a', 'opus', 'flac',
  'glb', 'woff', 'woff2', 'pdf', 'zip',
]);

const SKIPPED_PATH_SEGMENTS = new Set([
  'node_modules',
  '.git',
  '__macosx',
  '.next',
  '.turbo',
]);

const SKIPPED_BASENAMES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini']);

function getExt(pathOrName: string): string {
  const clean = String(pathOrName || '').split('?')[0].split('#')[0];
  const base = clean.split('/').pop() || '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return '';
  return base.slice(dot + 1).toLowerCase();
}

export function normalizeArchivePath(rawPath: string): string {
  const forward = String(rawPath || '').replace(/\\/g, '/').trim();
  const segments = forward
    .split('/')
    .map((s) => s.trim())
    .filter((s) => s && s !== '.' && s !== '..');
  return segments.join('/');
}

export function shouldSkipSystemEntry(relPath: string): boolean {
  const norm = normalizeArchivePath(relPath);
  if (!norm) return true;
  const parts = norm.split('/');
  const base = (parts[parts.length - 1] || '').toLowerCase();
  if (SKIPPED_BASENAMES.has(base)) return true;
  for (let i = 0; i < parts.length - 1; i++) {
    if (SKIPPED_PATH_SEGMENTS.has(parts[i].toLowerCase())) {
      return true;
    }
  }
  return false;
}

/**
 * Strips single redundant outer wrapper folders from imported ZIP archives
 * or uploaded directories (e.g., `project-main/src/App.tsx` -> `src/App.tsx`).
 */
export function stripCommonWrapperFolders(paths: string[]): Map<string, string> {
  const normalized = paths.map((p) => normalizeArchivePath(p)).filter(Boolean);
  const splitList = normalized.map((p) => p.split('/'));
  let stripDepth = 0;

  while (splitList.length > 0 && splitList.every((parts) => parts.length > stripDepth + 1)) {
    const candidateRoot = splitList[0][stripDepth];
    if (!candidateRoot) break;
    const allMatch = splitList.every((parts) => parts[stripDepth] === candidateRoot);
    if (!allMatch) break;
    // Preserve standard top-level project folders if they already are `src`, `public`, or `assets`
    const lower = candidateRoot.toLowerCase();
    if (lower === 'src' || lower === 'public' || lower === 'assets' || lower === 'functions') {
      break;
    }
    stripDepth += 1;
  }

  const mapped = new Map<string, string>();
  for (let i = 0; i < normalized.length; i++) {
    const stripped = splitList[i].slice(stripDepth).join('/');
    if (stripped) {
      mapped.set(normalized[i], stripped);
    }
  }
  return mapped;
}

export function isZipMagicOrExt(fileName: string, bytes: Uint8Array): boolean {
  if (getExt(fileName) === 'zip') return true;
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06)
  );
}

export function isLikelyUtf8Text(fileName: string, bytes: Uint8Array): boolean {
  const ext = getExt(fileName);
  const baseLower = (fileName.split('/').pop() || '').toLowerCase();

  if (KNOWN_BINARY_MIME[ext]) {
    // SVG is handled explicitly as text; other known binary/media/3D formats stay binary
    return false;
  }
  if (
    KNOWN_TEXT_EXTENSIONS.has(ext) ||
    baseLower.startsWith('.env') ||
    baseLower === 'dockerfile' ||
    baseLower === 'makefile' ||
    baseLower === 'license' ||
    baseLower === 'readme'
  ) {
    return true;
  }

  if (bytes.byteLength === 0) return true;
  const sampleLen = Math.min(bytes.byteLength, 8192);
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0) return false;
  }

  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    decoder.decode(bytes.subarray(0, sampleLen));
    return true;
  } catch {
    return false;
  }
}

function guessMimeType(fileName: string, fallbackType?: string): string {
  const ext = getExt(fileName);
  if (KNOWN_BINARY_MIME[ext]) return KNOWN_BINARY_MIME[ext];
  if (ext === 'svg') return 'image/svg+xml';
  if (fallbackType && fallbackType.trim()) return fallbackType.trim();
  return 'application/octet-stream';
}

function toStoredAssetPath(cleanRelPath: string): string {
  const norm = normalizeArchivePath(cleanRelPath);
  if (!norm) return `public/assets/file-${Date.now().toString(36)}.bin`;
  if (norm.startsWith('public/assets/')) return norm;
  if (norm.startsWith('public/')) return `public/assets/${norm.slice('public/'.length)}`;
  if (norm.startsWith('assets/')) return `public/${norm}`;
  return `public/assets/${norm}`;
}

export function deriveCleanProjectSlug(rawName: string): string {
  const slug = String(rawName || 'imported-project')
    .toLowerCase()
    .replace(/\.zip$/i, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return slug || 'imported-project';
}

interface RawExtractedFile {
  relPath: string;
  bytes: Uint8Array;
  mimeHint: string;
}

/**
 * Recursively collects dropped files and nested directories from a DragEvent DataTransfer
 * using FileSystemEntry / webkitGetAsEntry when available, with clean FileList fallback.
 */
export async function extractDroppedEntries(
  dataTransfer: DataTransfer
): Promise<UniversalInputEntry[]> {
  const items = Array.from(dataTransfer.items || []);
  const entries = items
    .map((item) => {
      const withEntry = item as DataTransferItem & {
        webkitGetAsEntry?: () => FileSystemEntry | null;
      };
      return typeof withEntry.webkitGetAsEntry === 'function'
        ? withEntry.webkitGetAsEntry()
        : null;
    })
    .filter((e): e is FileSystemEntry => e !== null);

  if (entries.length === 0) {
    return Array.from(dataTransfer.files || []).map((file) => ({
      file,
      relativePath:
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    }));
  }

  const collected: UniversalInputEntry[] = [];

  async function walkEntry(entry: FileSystemEntry, prefix: string): Promise<void> {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      await new Promise<void>((resolve) => {
        fileEntry.file(
          (file) => {
            const rel = prefix ? `${prefix}/${file.name}` : file.name;
            collected.push({ file, relativePath: rel });
            resolve();
          },
          () => resolve()
        );
      });
      return;
    }

    if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const reader = dirEntry.createReader();
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      const readAllBatches = async (): Promise<FileSystemEntry[]> => {
        const all: FileSystemEntry[] = [];
        while (true) {
          const batch = await new Promise<FileSystemEntry[]>((resolve) => {
            reader.readEntries(
              (res) => resolve(res || []),
              () => resolve([])
            );
          });
          if (!batch || batch.length === 0) break;
          all.push(...batch);
        }
        return all;
      };

      const children = await readAllBatches();
      for (const child of children) {
        await walkEntry(child, nextPrefix);
      }
    }
  }

  for (const entry of entries) {
    await walkEntry(entry, '');
  }

  if (collected.length === 0 && dataTransfer.files?.length) {
    return Array.from(dataTransfer.files).map((file) => ({
      file,
      relativePath:
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    }));
  }

  return collected;
}

/**
 * Unpacks .zip archives cleanly, classifies all entries via UTF-8 vs binary inspection
 * with ZERO rejections, and persists everything into IndexedDB (`files` + `binary_assets`).
 */
export async function importUniversalFiles(params: {
  inputFiles: Array<File | UniversalInputEntry>;
  targetProjectId?: string;
  existingVfs?: StudioVfsMap;
  projectNameHint?: string;
}): Promise<UniversalImportResult> {
  const entries: UniversalInputEntry[] = params.inputFiles.map((item) =>
    item instanceof File
      ? {
          file: item,
          relativePath:
            (item as File & { webkitRelativePath?: string }).webkitRelativePath || item.name,
        }
      : item
  );

  const rawFiles: RawExtractedFile[] = [];
  let skippedSystemCount = 0;
  let detectedProjectName = params.projectNameHint || '';
  let sawZipArchive = false;

  for (const entry of entries) {
    const file = entry.file;
    const rawRel = normalizeArchivePath(entry.relativePath || file.name);
    if (!rawRel) continue;
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);

    if (isZipMagicOrExt(file.name, bytes)) {
      sawZipArchive = true;
      if (!detectedProjectName) {
        detectedProjectName = file.name.replace(/\.zip$/i, '');
      }
      const zip = await JSZip.loadAsync(bytes);
      const zipPaths: string[] = [];
      zip.forEach((relPath, zipObj) => {
        if (!zipObj.dir && !shouldSkipSystemEntry(relPath)) {
          zipPaths.push(relPath);
        } else if (!zipObj.dir && shouldSkipSystemEntry(relPath)) {
          skippedSystemCount += 1;
        }
      });

      const strippedMap = stripCommonWrapperFolders(zipPaths);
      for (const origPath of zipPaths) {
        const zipObj = zip.file(origPath);
        if (!zipObj) continue;
        const cleanPath = strippedMap.get(normalizeArchivePath(origPath)) || normalizeArchivePath(origPath);
        if (!cleanPath || shouldSkipSystemEntry(cleanPath)) continue;
        const innerBytes = await zipObj.async('uint8array');
        rawFiles.push({
          relPath: cleanPath,
          bytes: innerBytes,
          mimeHint: '',
        });
      }
      continue;
    }

    if (shouldSkipSystemEntry(rawRel)) {
      skippedSystemCount += 1;
      continue;
    }

    rawFiles.push({
      relPath: rawRel,
      bytes,
      mimeHint: file.type || '',
    });
  }

  // Strip common outer directory if a folder (multiple entries sharing root dir) was uploaded
  if (!sawZipArchive && rawFiles.length > 1) {
    const strippedFolderMap = stripCommonWrapperFolders(rawFiles.map((r) => r.relPath));
    for (const rf of rawFiles) {
      rf.relPath = strippedFolderMap.get(normalizeArchivePath(rf.relPath)) || rf.relPath;
    }
  }

  const textFiles: StudioVfsMap = { ...(params.existingVfs || {}) };
  const newlyImportedTextPaths: string[] = [];
  const binaryToPersist: Array<Omit<StoredBinaryAsset, 'projectId' | 'updatedAt'>> = [];
  const assetSummaries: ImportedAssetSummary[] = [];

  const decoder = new TextDecoder('utf-8', { fatal: false });

  for (const item of rawFiles) {
    const cleanPath = normalizeArchivePath(item.relPath);
    if (!cleanPath) continue;
    const fileName = cleanPath.split('/').pop() || 'file';

    if (isLikelyUtf8Text(cleanPath, item.bytes)) {
      const textContent = decoder.decode(item.bytes);
      textFiles[cleanPath] = textContent;
      newlyImportedTextPaths.push(cleanPath);
    } else {
      const assetPath = toStoredAssetPath(cleanPath);
      const mimeType = guessMimeType(fileName, item.mimeHint);
      const slicedBuffer = item.bytes.buffer.slice(
        item.bytes.byteOffset,
        item.bytes.byteOffset + item.bytes.byteLength
      ) as ArrayBuffer;
      const strippedAssets = assetPath.replace(/^public\//, '');
      const publicRef = strippedAssets.startsWith('assets/')
        ? `/${strippedAssets}`
        : `/assets/${fileName}`;

      binaryToPersist.push({
        assetPath,
        fileName,
        mimeType,
        size: slicedBuffer.byteLength,
        data: slicedBuffer,
      });
      assetSummaries.push({
        assetPath,
        fileName,
        mimeType,
        size: slicedBuffer.byteLength,
        publicRef,
      });
    }
  }

  // Standalone .html convenience: if a single HTML file (e.g., landing.html) was imported without index.html,
  // expose it cleanly as `index.html` as well (while keeping the original filename editable too)
  const importedHtmlFiles = newlyImportedTextPaths.filter((p) => /\.html?$/i.test(p));
  const hasReactApp = Boolean(textFiles['src/App.tsx'] || textFiles['src/App.jsx']);
  if (importedHtmlFiles.length === 1 && !textFiles['index.html'] && !hasReactApp) {
    const onlyHtml = importedHtmlFiles[0];
    textFiles['index.html'] = textFiles[onlyHtml];
    if (!newlyImportedTextPaths.includes('index.html')) {
      newlyImportedTextPaths.unshift('index.html');
    }
  }

  // Try to read package.json name if not set yet
  if (!detectedProjectName && textFiles['package.json']) {
    try {
      const pkg = JSON.parse(textFiles['package.json']) as { name?: string };
      if (pkg?.name) detectedProjectName = String(pkg.name);
    } catch {
      // ignore invalid package.json
    }
  }
  if (!detectedProjectName) {
    detectedProjectName =
      importedHtmlFiles[0]?.replace(/\.html?$/i, '') ||
      newlyImportedTextPaths[0]?.split('/').pop()?.replace(/\.[^.]+$/, '') ||
      assetSummaries[0]?.fileName?.replace(/\.[^.]+$/, '') ||
      'Imported Project';
  }

  const cleanDisplayName =
    detectedProjectName
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim() || 'Imported Project';

  const projectId =
    params.targetProjectId ||
    `imp_${deriveCleanProjectSlug(detectedProjectName)}_${Date.now().toString(36)}`;

  // Persist into IndexedDB + 20TB CacheStorage mirror
  if (Object.keys(textFiles).length > 0) {
    await saveProjectVfs(projectId, textFiles);
  }
  if (binaryToPersist.length > 0) {
    await saveProjectAssets(projectId, binaryToPersist, {
      replaceExisting: sawZipArchive,
    });
  }

  let kind: UniversalImportResult['kind'] = 'code-and-assets';
  if (sawZipArchive) {
    kind = 'zip-project';
  } else if (importedHtmlFiles.length > 0 && !hasReactApp) {
    kind = 'standalone-html';
  } else if (newlyImportedTextPaths.length === 0 && assetSummaries.length > 0) {
    kind = 'media-assets';
  }

  const primaryEntryFile =
    (kind === 'standalone-html' && (textFiles['index.html'] ? 'index.html' : importedHtmlFiles[0])) ||
    (textFiles['src/App.tsx'] ? 'src/App.tsx' : '') ||
    (textFiles['src/App.jsx'] ? 'src/App.jsx' : '') ||
    (textFiles['index.html'] ? 'index.html' : '') ||
    newlyImportedTextPaths[0] ||
    '';

  const parts: string[] = [];
  if (newlyImportedTextPaths.length > 0) {
    parts.push(`${newlyImportedTextPaths.length} file${newlyImportedTextPaths.length === 1 ? '' : 's'}`);
  }
  if (assetSummaries.length > 0) {
    parts.push(`${assetSummaries.length} media/3D asset${assetSummaries.length === 1 ? '' : 's'}`);
  }
  const summaryText = `Imported ${parts.join(' & ') || '0 items'} into "${cleanDisplayName}"${
    skippedSystemCount > 0 ? ` (skipped ${skippedSystemCount} system/node_modules entries)` : ''
  }.`;

  if (newlyImportedTextPaths.length + assetSummaries.length > 0) {
    unlockStudioBadge('universal_creator');
  }

  return {
    ok: true,
    projectId,
    projectName: cleanDisplayName,
    kind,
    textFiles,
    binaryAssets: assetSummaries,
    importedCount: newlyImportedTextPaths.length + assetSummaries.length,
    skippedSystemCount,
    primaryEntryFile,
    summaryText,
  };
}

/**
 * Rewrites `/assets/<file>`, `./assets/<file>`, `/public/assets/<file>`, and imported
 * asset filename references inside preview HTML/JS/CSS to resolved `data:` / `blob:` URIs.
 */
export function resolvePreviewAssetUrls(
  htmlOrSource: string,
  assetUrlMap: Record<string, string>
): string {
  const keys = Object.keys(assetUrlMap || {});
  if (!htmlOrSource || keys.length === 0) return htmlOrSource;

  // Replace longest keys first so `/public/assets/a.png` resolves cleanly before `a.png`
  const sortedKeys = keys.slice().sort((a, b) => b.length - a.length);
  const keyLookup = new Map<string, string>();
  for (const k of sortedKeys) {
    keyLookup.set(k, assetUrlMap[k]);
  }

  // Match asset references inside quotes, CSS url(...), or backticks safely
  return htmlOrSource.replace(
    /((?:["'`])|\burl\(\s*)(?:\.\.?\/)*(?:\/?public\/assets\/|\/?assets\/)?([^"'`)\s<>?]+(?:\?[^"'`)\s<>]*)?)((?:["'`])|\s*\))/g,
    (full, prefix, rawPath, suffix) => {
      const cleanRaw = String(rawPath || '').split('?')[0].split('#')[0];
      if (!cleanRaw || /^(?:https?:|data:|blob:|mailto:|tel:|#)/i.test(cleanRaw)) {
        return full;
      }
      // Reconstruct the full candidate string between prefix & suffix to preserve path context
      const inner = full.slice(prefix.length, full.length - suffix.length).split('?')[0];
      const candidates = [
        inner,
        `/${inner.replace(/^\/+/, '')}`,
        `/assets/${cleanRaw}`,
        `assets/${cleanRaw}`,
        `./assets/${cleanRaw}`,
        `/public/assets/${cleanRaw}`,
        cleanRaw,
      ];
      for (const cand of candidates) {
        const hit = keyLookup.get(cand);
        if (hit) {
          return `${prefix}${hit}${suffix}`;
        }
      }
      return full;
    }
  );
}

/**
 * Generates a clean, valid, cross-platform .zip archive from the current VFS source files
 * PLUS all binary/media/3D assets stored in IndexedDB for this project.
 */
export async function exportCleanProjectZip(
  vfs: StudioVfsMap,
  projectId: string,
  projectTitle = 'endlock-project'
): Promise<{ blob: Blob; filename: string; fileCount: number; assetCount: number }> {
  const zip = new JSZip();
  const safeSlug = deriveCleanProjectSlug(projectTitle);
  let fileCount = 0;
  let assetCount = 0;

  const addedPaths = new Set<string>();
  const entries = Object.entries(vfs || {}).sort(([a], [b]) => a.localeCompare(b));

  for (const [rawPath, content] of entries) {
    const cleanPath = normalizeArchivePath(rawPath);
    if (!cleanPath || shouldSkipSystemEntry(cleanPath)) continue;
    zip.file(cleanPath, String(content ?? ''), {
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
    addedPaths.add(cleanPath);
    fileCount += 1;
  }

  // Ensure React projects without package.json have a valid Vite package.json,
  // while keeping standalone HTML / non-Node drops clean if they already have index.html only
  const hasReactSource = Array.from(addedPaths).some((p) => /\.(tsx|jsx)$/i.test(p));
  if (hasReactSource && !addedPaths.has('package.json')) {
    const pkgJson = JSON.stringify(
      {
        name: safeSlug,
        private: true,
        version: '1.0.0',
        type: 'module',
        scripts: {
          dev: 'vite',
          build: 'vite build',
          preview: 'vite preview',
        },
        dependencies: {
          react: '^18.3.1',
          'react-dom': '^18.3.1',
          'lucide-react': '^0.469.0',
        },
        devDependencies: {
          vite: '^6.0.0',
          '@vitejs/plugin-react': '^4.3.4',
          typescript: '^5.6.3',
        },
      },
      null,
      2
    );
    zip.file('package.json', pkgJson, {
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
    fileCount += 1;
  }

  // Include all persisted media, audio, video, 3D models, fonts, and binary files cleanly
  const assets = await loadProjectAssets(projectId);
  for (const asset of assets) {
    const cleanAssetPath = normalizeArchivePath(asset.assetPath);
    if (!cleanAssetPath || addedPaths.has(cleanAssetPath)) continue;
    const ext = getExt(cleanAssetPath);
    const bytes = new Uint8Array(asset.data);
    zip.file(cleanAssetPath, bytes, {
      binary: true,
      compression: COMPRESSED_MEDIA_EXTS.has(ext) ? 'STORE' : 'DEFLATE',
      compressionOptions: COMPRESSED_MEDIA_EXTS.has(ext) ? undefined : { level: 6 },
    });
    addedPaths.add(cleanAssetPath);
    assetCount += 1;
  }

  // Include trained Micro-Neural Net weights stored in OPFS if not already in VFS
  const weightsPath = 'assets/trained-model-weights.json';
  if (!addedPaths.has(weightsPath)) {
    try {
      const weightsData = await OPFSDiskVault.readJson<Record<string, unknown>>(
        getMlWeightsOpfsFilename(projectId)
      );
      if (weightsData) {
        zip.file(weightsPath, JSON.stringify(weightsData, null, 2), {
          compression: 'DEFLATE',
          compressionOptions: { level: 6 },
        });
        addedPaths.add(weightsPath);
        assetCount += 1;
      }
    } catch {
      // ignore if no weights trained for this project
    }
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    platform: 'UNIX',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    blob,
    filename: `${safeSlug}.zip`,
    fileCount,
    assetCount,
  };
}
