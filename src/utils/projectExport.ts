import JSZip from 'jszip';
import type { CreationType, VirtualFiles } from '@/types';
import { ENGINE_HELPERS_SOURCE } from '@/utils/engineHelpersTemplate';
import {
  buildPreviewRuntimeHelpersScript,
  buildThreeJsScriptTags,
} from '@/utils/gameRuntimeHelpers';
import { injectEndlockDbIntoHtml, sanitizeEndlockAppId } from '@/utils/endlockDbScript';
import {
  bundleVirtualFiles,
  isReactVirtualProject,
  normalizeVirtualPath,
  sanitizeHtmlPreview,
  sanitizeVirtualFiles,
  stripStyleTagsFromCss,
} from '@/utils/virtualBundler';

function detectZipDependencies(allSource: string): {
  dependencies: Record<string, string>;
  hasThree: boolean;
} {
  const deps: Record<string, string> = {
    react: '^18.3.1',
    'react-dom': '^18.3.1',
    'lucide-react': '^0.546.0',
  };

  if (/from\s+['"]framer-motion['"]/.test(allSource)) deps['framer-motion'] = '^11.15.0';
  if (/from\s+['"]recharts['"]/.test(allSource)) deps.recharts = '^2.15.0';
  if (/from\s+['"]zustand['"]/.test(allSource)) deps.zustand = '^5.0.0';
  if (/from\s+['"]@tanstack\/react-table['"]/.test(allSource)) {
    deps['@tanstack/react-table'] = '^8.20.5';
  }
  if (/from\s+['"]date-fns['"]/.test(allSource)) deps['date-fns'] = '^4.1.0';
  if (/from\s+['"]canvas-confetti['"]/.test(allSource)) deps['canvas-confetti'] = '^1.9.3';
  const hasThree = /from\s+['"]three(?:\/|['"])/.test(allSource) || /\bTHREE\./.test(allSource);
  if (hasThree) deps.three = '^0.160.0';
  if (/from\s+['"]three-stdlib['"]/.test(allSource)) deps['three-stdlib'] = '^2.35.0';
  if (/from\s+['"]@dimforge\/rapier3d-compat['"]/.test(allSource)) {
    deps['@dimforge/rapier3d-compat'] = '^0.14.0';
  }
  if (/from\s+['"]howler['"]/.test(allSource)) deps.howler = '^2.2.4';
  if (/from\s+['"]phaser['"]/.test(allSource)) deps.phaser = '^3.80.1';
  if (/from\s+['"]peerjs['"]/.test(allSource)) deps.peerjs = '^1.5.4';
  if (/from\s+['"]chart\.js(?:\/|['"])/.test(allSource)) deps['chart.js'] = '^4.4.7';

  return { dependencies: deps, hasThree };
}

function injectExportRuntimeIntoHtml(html: string, sourceHint = '', appId?: string): string {
  if (!html) return html;
  let nextHtml = appId ? injectEndlockDbIntoHtml(html, appId) : html;
  const combinedHint = `${nextHtml}\n${sourceHint}`;

  let replacedExistingThree = false;
  nextHtml = nextHtml.replace(
    /<script\b[^>]*\bsrc\s*=\s*["'][^"']*three(?:\.min|\.module)?(?:\.cjs)?\.js[^"']*["'][^>]*>\s*<\/script>/gi,
    () => {
      if (replacedExistingThree) return '';
      replacedExistingThree = true;
      return buildThreeJsScriptTags().trim();
    }
  );

  const needsThreeScript =
    !replacedExistingThree &&
    !nextHtml.includes('three@0.128.0') &&
    /\b(?:THREE|AssetHelper\.(?:createTree|createCar|createLowPolyTerrain|createCharacter|setSkybox)|ControlHelper\.(?:attachThirdPerson|attachFirstPerson)|WebGLRenderer|PerspectiveCamera)\b/.test(
      combinedHint
    );
  const threeTag = needsThreeScript ? buildThreeJsScriptTags() : '';
  const helpersTag = nextHtml.includes('__ENDLOCK_RUNTIME_HELPERS_INSTALLED__')
    ? ''
    : buildPreviewRuntimeHelpersScript({});

  const headPayload = `${threeTag}${helpersTag}`;
  if (!headPayload) return nextHtml;
  if (/<head[^>]*>/i.test(nextHtml)) {
    return nextHtml.replace(/<head[^>]*>/i, m => `${m}${headPayload}`);
  }
  return headPayload + nextHtml;
}

export function buildStandaloneExportHtml(
  files: VirtualFiles | undefined,
  bundledHtml: string,
  creationType: CreationType,
  appId?: string
): string {
  const safeId = sanitizeEndlockAppId(appId, 'endlock-export');
  const sourceHint = files ? Object.values(files).join('\n') : '';
  const baseHtml =
    bundledHtml && bundledHtml.trim()
      ? sanitizeHtmlPreview(bundledHtml)
      : files && Object.keys(files).length > 0
        ? bundleVirtualFiles(sanitizeVirtualFiles(files, creationType), creationType)
        : '<!DOCTYPE html><html><head></head><body></body></html>';
  return injectExportRuntimeIntoHtml(baseHtml, sourceHint, safeId);
}

export async function buildProjectZipBlob(
  files: VirtualFiles | undefined,
  bundledHtml: string,
  creationType: CreationType,
  projectName: string
): Promise<Blob> {
  const zip = new JSZip();
  const cleanFiles =
    files && Object.keys(files).length > 0
      ? sanitizeVirtualFiles(files, creationType)
      : bundledHtml
      ? { 'index.html': sanitizeHtmlPreview(bundledHtml) }
      : {};

  const entries = Object.entries(cleanFiles)
    .map(([rawPath, content]) => [normalizeVirtualPath(rawPath), content] as const)
    .filter(([p]) => Boolean(p));

  const isReactProj = isReactVirtualProject(cleanFiles);

  // Vanilla HTML or Multi-file (index.html + styles.css + app.js)
  if (!isReactProj) {
    const rawIndexHtml = entries.find(([p]) => /^index\.html?$/i.test(p))?.[1];
    const cssEntries = entries.filter(([p]) => /\.css$/i.test(p));
    const jsEntries = entries.filter(([p]) => /\.js$/i.test(p));
    const hasModularAssets = cssEntries.length > 0 || jsEntries.length > 0;

    if (hasModularAssets) {
      let htmlOut =
        rawIndexHtml ||
        sanitizeHtmlPreview(bundledHtml) ||
        '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /></head><body></body></html>';

      for (const [path, content] of cssEntries) {
        const outPath = path.replace(/^src\//i, '');
        zip.file(outPath, stripStyleTagsFromCss(content));
        if (!new RegExp(`href\\s*=\\s*["'](?:\\./)?${outPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`, 'i').test(htmlOut)) {
          const linkTag = `<link rel="stylesheet" href="./${outPath}" />`;
          htmlOut = /<\/head>/i.test(htmlOut)
            ? htmlOut.replace(/<\/head>/i, `  ${linkTag}\n  </head>`)
            : `${linkTag}\n${htmlOut}`;
        }
      }

      for (const [path, content] of jsEntries) {
        const outPath = path.replace(/^src\//i, '');
        zip.file(outPath, content);
        if (!new RegExp(`src\\s*=\\s*["'](?:\\./)?${outPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`, 'i').test(htmlOut)) {
          const scriptTag = `<script src="./${outPath}" defer></script>`;
          htmlOut = /<\/body>/i.test(htmlOut)
            ? htmlOut.replace(/<\/body>/i, `  ${scriptTag}\n  </body>`)
            : `${htmlOut}\n${scriptTag}`;
        }
      }

      const combinedModularSource = entries.map(([, c]) => c).join('\n');
      zip.file(
        'index.html',
        injectExportRuntimeIntoHtml(htmlOut, combinedModularSource, sanitizeEndlockAppId(projectName))
      );
    } else {
      const standalone =
        bundledHtml && bundledHtml.trim()
          ? sanitizeHtmlPreview(bundledHtml)
          : rawIndexHtml || '<!DOCTYPE html><html><body></body></html>';
      zip.file(
        'index.html',
        injectExportRuntimeIntoHtml(standalone, '', sanitizeEndlockAppId(projectName))
      );
    }

    zip.file(
      'package.json',
      JSON.stringify(
        {
          name: projectName,
          private: true,
          version: '1.0.0',
          type: 'module',
          scripts: {
            dev: 'vite',
            build: 'vite build',
            preview: 'vite preview',
          },
          devDependencies: {
            vite: '^6.0.0',
          },
        },
        null,
        2
      )
    );
    return await zip.generateAsync({ type: 'blob' });
  }

  // Multi-file React + TypeScript + Vite project
  const srcFolder = zip.folder('src')!;
  const cssImports: string[] = [];
  let combinedSource = '';
  let hasMainEntry = false;

  for (const [cleanPath, content] of entries) {
    if (/^index\.html?$/i.test(cleanPath)) continue;
    const relSrcPath = cleanPath.replace(/^src\//i, '');
    if (/^(main|index)\.(tsx?|jsx?)$/i.test(relSrcPath)) {
      hasMainEntry = true;
    }

    if (/\.css$/i.test(relSrcPath)) {
      const cleanCss = stripStyleTagsFromCss(content);
      srcFolder.file(relSrcPath, cleanCss);
      cssImports.push(`import './${relSrcPath}';`);
    } else {
      const rewritten = /\.(tsx?|jsx?)$/i.test(relSrcPath)
        ? content.replace(/(['"])@\//g, () => {
            const depth = Math.max(0, relSrcPath.split('/').length - 1);
            return depth === 0 ? '$1./' : `$1${'../'.repeat(depth)}`;
          })
        : content;
      srcFolder.file(relSrcPath, rewritten);
      combinedSource += '\n' + rewritten;
    }
  }

  const hasEngineHelpersFile = entries.some(([p]) =>
    /^(?:src\/)?engineHelpers\.(tsx?|jsx?)$/i.test(p)
  );
  if (
    !hasEngineHelpersFile &&
    (creationType === 'game' || /engineHelpers/i.test(combinedSource))
  ) {
    srcFolder.file('engineHelpers.ts', ENGINE_HELPERS_SOURCE);
  }

  if (cssImports.length === 0) {
    const defaultCss =
      creationType === 'game'
        ? 'html, body, #root, #game-container, canvas { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; display: block; background: #0f172a; }\n'
        : 'html, body, #root { margin: 0; padding: 0; width: 100%; min-height: 100%; background: #f8fafc; }\n';
    srcFolder.file('styles.css', defaultCss);
    cssImports.push("import './styles.css';");
  }

  if (!hasMainEntry) {
    srcFolder.file(
      'main.tsx',
      `import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
${cssImports.join('\n')}
import * as AppModule from './App';

const ResolvedAppModule = AppModule as Record<string, unknown>;
const RootApp = (ResolvedAppModule.default || ResolvedAppModule.App) as React.ComponentType;

const rootElement = document.getElementById('root');
if (rootElement && RootApp) {
  createRoot(rootElement).render(
    <StrictMode>
      <RootApp />
    </StrictMode>
  );
}
`
    );
  }

  const { dependencies, hasThree } = detectZipDependencies(combinedSource);

  zip.file(
    'package.json',
    JSON.stringify(
      {
        name: projectName,
        private: true,
        version: '1.0.0',
        type: 'module',
        scripts: {
          dev: 'vite',
          build: 'tsc --noEmit && vite build',
          preview: 'vite preview',
        },
        dependencies,
        devDependencies: {
          '@types/react': '^18.3.12',
          '@types/react-dom': '^18.3.1',
          ...(hasThree ? { '@types/three': '^0.160.0' } : {}),
          '@vitejs/plugin-react': '^4.3.4',
          typescript: '^5.6.3',
          vite: '^6.0.0',
        },
      },
      null,
      2
    )
  );

  const reactHelpersBlock = buildPreviewRuntimeHelpersScript({});
  const reactThreeBlock = hasThree ? `${buildThreeJsScriptTags().trim()}\n    ` : '';

  zip.file(
    'index.html',
    `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${projectName}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    ${reactThreeBlock}${reactHelpersBlock}
  </head>
  <body style="margin:0;padding:0;background:${creationType === 'game' ? '#0f172a' : '#f8fafc'};">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`
  );

  zip.file(
    'vite.config.ts',
    `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});
`
  );

  zip.file(
    'tsconfig.json',
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2020',
          useDefineForClassFields: true,
          lib: ['ES2020', 'DOM', 'DOM.Iterable'],
          module: 'ESNext',
          skipLibCheck: true,
          moduleResolution: 'bundler',
          allowImportingTsExtensions: true,
          resolveJsonModule: true,
          isolatedModules: true,
          noEmit: true,
          jsx: 'react-jsx',
          strict: false,
        },
        include: ['src'],
      },
      null,
      2
    )
  );

  // Also include standalone playable bundle if needed
  void bundleVirtualFiles;

  return await zip.generateAsync({ type: 'blob' });
}

// ---------------------------------------------------------------------------
// NativePWAAndUnlimitedStorage — 1-Click Offline .JSON Backup/Restore
// ---------------------------------------------------------------------------

export interface ExportedProjectBundle {
  format: 'endlock-project-bundle';
  version: 2;
  exportedAt: string;
  projects: Array<{
    id: string;
    title: string;
    prompt: string;
    code: string;
    files?: VirtualFiles;
    creation_type: CreationType;
    created_at: string;
    updated_at: string;
  }>;
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportProjectJson(input: {
  id?: string;
  title: string;
  prompt: string;
  code: string;
  files?: VirtualFiles;
  creationType: CreationType;
}): string {
  const now = new Date().toISOString();
  const safeSlug = (input.title || 'endlock-project')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'endlock-project';
  const bundle: ExportedProjectBundle = {
    format: 'endlock-project-bundle',
    version: 2,
    exportedAt: now,
    projects: [
      {
        id: input.id || `proj_${Date.now().toString(36)}`,
        title: input.title || 'Untitled Project',
        prompt: input.prompt || '',
        code: input.code || '',
        files: input.files,
        creation_type: input.creationType,
        created_at: now,
        updated_at: now,
      },
    ],
  };
  const json = JSON.stringify(bundle, null, 2);
  triggerFileDownload(json, `${safeSlug}.json`, 'application/json;charset=utf-8');
  return json;
}

export function exportProjectsBundleJson(
  projects: ExportedProjectBundle['projects'],
  filename = 'endlock-projects-backup.json'
): string {
  const bundle: ExportedProjectBundle = {
    format: 'endlock-project-bundle',
    version: 2,
    exportedAt: new Date().toISOString(),
    projects: Array.isArray(projects) ? projects : [],
  };
  const json = JSON.stringify(bundle, null, 2);
  triggerFileDownload(json, filename, 'application/json;charset=utf-8');
  return json;
}

export function parseImportedProjectsJson(rawJson: string): {
  ok: boolean;
  projects: ExportedProjectBundle['projects'];
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    const rawList = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as ExportedProjectBundle).projects)
      ? (parsed as ExportedProjectBundle).projects
      : parsed && typeof parsed === 'object' && typeof (parsed as { code?: unknown }).code === 'string'
      ? [parsed]
      : null;

    if (!rawList || rawList.length === 0) {
      return { ok: false, projects: [], error: 'No valid projects found in JSON file.' };
    }

    const now = new Date().toISOString();
    const normalized: ExportedProjectBundle['projects'] = [];
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const code = typeof r.code === 'string' ? r.code : '';
      const files =
        r.files && typeof r.files === 'object' && !Array.isArray(r.files)
          ? (r.files as VirtualFiles)
          : undefined;
      if (!code && (!files || Object.keys(files).length === 0)) continue;
      const creationType: CreationType = r.creation_type === 'game' ? 'game' : 'app';
      normalized.push({
        id:
          typeof r.id === 'string' && r.id.trim()
            ? r.id.trim()
            : `imp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        title: typeof r.title === 'string' && r.title.trim() ? r.title.trim().slice(0, 120) : 'Imported Project',
        prompt: typeof r.prompt === 'string' ? r.prompt.slice(0, 4000) : '',
        code,
        files,
        creation_type: creationType,
        created_at: typeof r.created_at === 'string' ? r.created_at : now,
        updated_at: now,
      });
    }

    if (normalized.length === 0) {
      return { ok: false, projects: [], error: 'JSON file did not contain runnable code or files.' };
    }
    return { ok: true, projects: normalized };
  } catch {
    return { ok: false, projects: [], error: 'Invalid JSON format.' };
  }
}

export const NativePWAAndUnlimitedStorage = {
  exportProjectJson,
  exportProjectsBundleJson,
  parseImportedProjectsJson,
  async requestPersistentStorage(): Promise<boolean> {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
        return await navigator.storage.persist();
      }
    } catch {
      // ignore
    }
    return false;
  },
};

function encodeXmlCell(val: unknown): string {
  return String(val === undefined || val === null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildInlinePwaTags(title: string, accentColor = '#6366f1'): string {
  const safeTitle = (title || 'Enterprise App').replace(/[<>"]/g, '').slice(0, 60);
  const shortName = safeTitle.slice(0, 12) || 'EndlockApp';
  const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#0f172a"/><circle cx="256" cy="256" r="156" fill="${accentColor}" opacity="0.22"/><path d="M168 320l88-168 88 168h-52l-36-74-36 74z" fill="#f8fafc"/></svg>`;
  const iconUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgIcon)}`;
  const manifestObj = {
    id: '/',
    name: safeTitle,
    short_name: shortName,
    description: `${safeTitle} — Offline-first standalone PWA`,
    start_url: '.',
    scope: '.',
    display: 'standalone',
    theme_color: '#020617',
    background_color: '#020617',
    icons: [
      { src: iconUri, sizes: '192x192', type: 'image/svg+xml', purpose: 'any' },
      { src: iconUri, sizes: '512x512', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
  const manifestUri = `data:application/manifest+json;charset=utf-8,${encodeURIComponent(JSON.stringify(manifestObj))}`;
  const offlineSwBoot = `<script>/* __ENDLOCK_PWA_OFFLINE_BOOT__ */
(function(){
  if (typeof window === 'undefined') return;
  var showOfflinePill = function() {
    var existing = document.getElementById('endlock-pwa-offline-bar');
    if (navigator.onLine) { if (existing && existing.parentNode) existing.parentNode.removeChild(existing); return; }
    if (existing || !document.body) return;
    var bar = document.createElement('div');
    bar.id = 'endlock-pwa-offline-bar';
    bar.style.cssText = 'position:fixed;bottom:14px;left:14px;z-index:99990;background:#b45309;color:#fff;padding:6px 12px;border-radius:10px;font:700 11px system-ui,sans-serif;box-shadow:0 8px 20px rgba(0,0,0,0.3);';
    bar.textContent = 'Offline Mode — Cached OPFS/Local Vault active';
    document.body.appendChild(bar);
  };
  window.addEventListener('online', showOfflinePill);
  window.addEventListener('offline', showOfflinePill);
  if (document.readyState !== 'loading') showOfflinePill();
  else window.addEventListener('DOMContentLoaded', showOfflinePill);
})();
</script>`;
  return [
    `<meta name="theme-color" content="#020617" />`,
    `<meta name="mobile-web-app-capable" content="yes" />`,
    `<meta name="apple-mobile-web-app-capable" content="yes" />`,
    `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`,
    `<meta name="apple-mobile-web-app-title" content="${shortName}" />`,
    `<link rel="manifest" href="${manifestUri}" />`,
    `<link rel="icon" type="image/svg+xml" href="${iconUri}" />`,
    offlineSwBoot,
  ].join('\n  ');
}

export const AppOfflinePackager = {
  buildStandalonePwaHtml(input: {
    files?: VirtualFiles;
    bundledHtml: string;
    creationType: CreationType;
    appId?: string;
    title?: string;
    accentColor?: string;
  }): string {
    const base = buildStandaloneExportHtml(
      input.files,
      input.bundledHtml,
      input.creationType,
      input.appId
    );
    const title = (input.title || 'Enterprise App').replace(/[<>]/g, '');
    let nextHtml = base;
    if (/<title[^>]*>[\s\S]*?<\/title>/i.test(nextHtml)) {
      nextHtml = nextHtml.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
    }
    if (!nextHtml.includes('__ENDLOCK_PWA_OFFLINE_BOOT__')) {
      const tags = buildInlinePwaTags(title, input.accentColor);
      nextHtml = /<\/head>/i.test(nextHtml)
        ? nextHtml.replace(/<\/head>/i, `  ${tags}\n</head>`)
        : `${tags}\n${nextHtml}`;
    }
    return nextHtml;
  },

  downloadStandalonePwaHtml(input: {
    files?: VirtualFiles;
    bundledHtml: string;
    creationType: CreationType;
    appId?: string;
    title?: string;
    filename?: string;
  }): string {
    const html = AppOfflinePackager.buildStandalonePwaHtml(input);
    const slug = (input.title || 'endlock-app')
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'endlock-app';
    triggerFileDownload(html, input.filename || `${slug}-pwa.html`, 'text/html;charset=utf-8');
    return html;
  },

  async exportFullModularSourceZip(input: {
    files?: VirtualFiles;
    bundledHtml: string;
    creationType: CreationType;
    projectName: string;
  }): Promise<Blob> {
    const blob = await buildProjectZipBlob(
      input.files,
      input.bundledHtml,
      input.creationType,
      input.projectName
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${input.projectName || 'endlock-source'}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return blob;
  },

  exportDatabaseBackupJson(
    rows: Array<Record<string, unknown>>,
    appTitle = 'enterprise-app'
  ): string {
    const list = Array.isArray(rows) ? rows : [];
    const payload = {
      format: 'endlock-database-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      appTitle,
      count: list.length,
      records: list,
    };
    const json = JSON.stringify(payload, null, 2);
    const slug = appTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'db';
    triggerFileDownload(json, `${slug}-db-backup.json`, 'application/json;charset=utf-8');
    return json;
  },

  exportDatabaseBackupXlsx(
    rows: Array<Record<string, unknown>>,
    appTitle = 'enterprise-app'
  ): string {
    const list = Array.isArray(rows) ? rows : [];
    const cols = list.length > 0 ? Object.keys(list[0]) : ['id', 'title', 'category', 'status', 'price', 'stock'];
    const headerXml = `<Row>${cols
      .map(c => `<Cell><Data ss:Type="String">${encodeXmlCell(c)}</Data></Cell>`)
      .join('')}</Row>`;
    const rowsXml = list
      .map(row => {
        const cells = cols
          .map(c => {
            const v = row[c];
            const isNum = typeof v === 'number' && Number.isFinite(v);
            return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${encodeXmlCell(v)}</Data></Cell>`;
          })
          .join('');
        return `<Row>${cells}</Row>`;
      })
      .join('');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Records">
    <Table>
      ${headerXml}
      ${rowsXml}
    </Table>
  </Worksheet>
</Workbook>`;
    const slug = appTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'db';
    triggerFileDownload(xml, `${slug}-db-backup.xlsx`, 'application/vnd.ms-excel;charset=utf-8');
    return xml;
  },

  parseDatabaseBackupFile(rawText: string): {
    ok: boolean;
    records: Array<Record<string, unknown>>;
    error?: string;
  } {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return { ok: false, records: [], error: 'Empty backup file.' };
    if (trimmed.startsWith('<')) {
      // SpreadsheetML XML (.xlsx exported cleanly)
      try {
        const rowMatches = trimmed.match(/<Row>[\s\S]*?<\/Row>/gi) || [];
        if (rowMatches.length < 2) return { ok: false, records: [], error: 'No data rows found in XLSX backup.' };
        const extractCells = (rowXml: string): string[] => {
          const cells = rowXml.match(/<Data[^>]*>([\s\S]*?)<\/Data>/gi) || [];
          return cells.map(c =>
            c
              .replace(/<\/?Data[^>]*>/gi, '')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&amp;/g, '&')
          );
        };
        const headers = extractCells(rowMatches[0] || '');
        const records = rowMatches.slice(1).map((rXml, idx) => {
          const vals = extractCells(rXml);
          const obj: Record<string, unknown> = { id: idx + 1 };
          headers.forEach((h, i) => {
            const rawV = vals[i] ?? '';
            const num = Number(rawV);
            obj[h || `col_${i}`] = rawV !== '' && !Number.isNaN(num) && /price|stock|id|total|qty/i.test(h) ? num : rawV;
          });
          return obj;
        });
        return { ok: records.length > 0, records };
      } catch {
        return { ok: false, records: [], error: 'Could not parse XML/XLSX backup.' };
      }
    }
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { records?: unknown[] }).records)
        ? (parsed as { records: Array<Record<string, unknown>> }).records
        : null;
      if (!list || list.length === 0) {
        return { ok: false, records: [], error: 'No records array found in JSON backup.' };
      }
      return { ok: true, records: list };
    } catch {
      return { ok: false, records: [], error: 'Invalid database backup format.' };
    }
  },
};

if (typeof window !== 'undefined') {
  const w = window as unknown as {
    NativePWAAndUnlimitedStorage?: typeof NativePWAAndUnlimitedStorage;
    AppOfflinePackager?: typeof AppOfflinePackager;
  };
  w.NativePWAAndUnlimitedStorage = NativePWAAndUnlimitedStorage;
  w.AppOfflinePackager = AppOfflinePackager;
}


