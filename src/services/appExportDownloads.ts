import { exportCleanProjectZip } from './universalFileImporter';
import { loadProjectVfs, loadSessionSnapshot } from './indexedDbVfs';
import { sanitizeCloudSlug } from './endlockCloudEngine';
import { injectSelfDiagnosticMicroKernelIntoHtml } from './threeSelfEvolvingEngines';
import type { StudioVfsMap } from './inBrowserCompiler';

export type AppExportFormat = 'zip' | 'html' | 'json';

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

async function resolveProjectVfsMap(
  projectId: string,
  explicitVfs?: StudioVfsMap | null,
  fallbackHtml?: string
): Promise<StudioVfsMap> {
  if (explicitVfs && Object.keys(explicitVfs).length > 0) {
    return explicitVfs;
  }
  try {
    const stored = await loadProjectVfs(projectId);
    if (stored && Object.keys(stored).length > 0) {
      return stored;
    }
    const session = await loadSessionSnapshot();
    if (session?.files && Object.keys(session.files).length > 0) {
      return session.files;
    }
  } catch {
    // ignore indexedDb errors and fallback to standalone HTML wrapper
  }
  if (fallbackHtml && fallbackHtml.trim()) {
    return { 'index.html': fallbackHtml } as unknown as StudioVfsMap;
  }
  return {
    'index.html':
      '<!doctype html><html><head><meta charset="utf-8"><title>Endlock App</title></head><body><h1>Endlock Studio App</h1></body></html>',
  } as unknown as StudioVfsMap;
}

export async function exportAppInFormat(params: {
  format: AppExportFormat;
  projectId: string;
  projectTitle: string;
  slug?: string;
  vfs?: StudioVfsMap | null;
  compiledHtml: string;
}): Promise<{ filename: string; detail: string }> {
  const cleanSlug = sanitizeCloudSlug(params.slug || params.projectTitle || params.projectId);

  if (params.format === 'html') {
    const rawHtml =
      params.compiledHtml && params.compiledHtml.trim().length > 0
        ? params.compiledHtml
        : `<!doctype html><html><head><meta charset="utf-8"><title>${cleanSlug}</title></head><body><h1>${cleanSlug}</h1></body></html>`;
    const htmlContent = injectSelfDiagnosticMicroKernelIntoHtml(rawHtml, params.projectId);
    const filename = `${cleanSlug}.html`;
    triggerBlobDownload(
      new Blob([htmlContent], { type: 'text/html;charset=utf-8' }),
      filename
    );
    return {
      filename,
      detail: `Standalone HTML (${Math.max(1, Math.round(htmlContent.length / 1024))} KB)`,
    };
  }

  if (params.format === 'json') {
    const resolvedVfs = await resolveProjectVfsMap(
      params.projectId,
      params.vfs,
      params.compiledHtml
    );
    const bundleObj = {
      format: 'endlock-source-bundle-v1',
      projectId: params.projectId,
      title: params.projectTitle || cleanSlug,
      slug: cleanSlug,
      exportedAt: new Date().toISOString(),
      fileCount: Object.keys(resolvedVfs).length,
      files: resolvedVfs,
      compiledHtml: params.compiledHtml
        ? injectSelfDiagnosticMicroKernelIntoHtml(params.compiledHtml, params.projectId)
        : '',
    };
    const serialized = JSON.stringify(bundleObj, null, 2);
    const filename = `${cleanSlug}-source-bundle.json`;
    triggerBlobDownload(
      new Blob([serialized], { type: 'application/json;charset=utf-8' }),
      filename
    );
    return {
      filename,
      detail: `Source Bundle JSON (${Object.keys(resolvedVfs).length} files)`,
    };
  }

  const resolvedVfs = await resolveProjectVfsMap(
    params.projectId,
    params.vfs,
    params.compiledHtml
  );
  const zipRes = await exportCleanProjectZip(
    resolvedVfs,
    params.projectId,
    params.projectTitle || cleanSlug
  );
  triggerBlobDownload(zipRes.blob, zipRes.filename);
  return {
    filename: zipRes.filename,
    detail: `${zipRes.fileCount} files${zipRes.assetCount > 0 ? `, ${zipRes.assetCount} assets` : ''}`,
  };
}
