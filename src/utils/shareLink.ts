import type { CreationType, PublishedProject, SavedProject, VirtualFiles } from '@/types';
import { preFlightSanitizeHtml } from '@/services/aiService';
import {
  bundleVirtualFiles,
  isReactVirtualProject,
  sanitizeHtmlPreview,
  sanitizeVirtualFiles,
} from '@/utils/virtualBundler';

import { injectEndlockDbIntoHtml, sanitizeEndlockAppId } from '@/utils/endlockDbScript';
import {
  buildPreviewRuntimeHelpersScript,
  buildThreeJsScriptTags,
  buildZeroTrustCspMetaTag,
  buildZeroTrustShieldScript,
  sanitizeUntrustedHtmlForZeroTrust,
  ZERO_TRUST_IFRAME_SANDBOX,
} from '@/utils/gameRuntimeHelpers';

export { ZERO_TRUST_IFRAME_SANDBOX };

export interface SharedAppData {
  appId: string;
  title: string;
  creationType: CreationType;
  prompt: string;
  code: string;
  files?: VirtualFiles;
}

interface CompactSharePayload {
  v: 1;
  a?: string;
  t?: string;
  c?: CreationType;
  p?: string;
  f?: VirtualFiles;
  h?: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([input as unknown as BlobPart])
      .stream()
      .pipeThrough(new CompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function inflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([input as unknown as BlobPart])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

export async function encodeShareParam(input: {
  appId?: string;
  title?: string;
  creationType: CreationType;
  prompt?: string;
  code: string;
  files?: VirtualFiles;
}): Promise<string> {
  const cleanFiles =
    input.files && Object.keys(input.files).length > 0
      ? sanitizeVirtualFiles(input.files, input.creationType)
      : undefined;

  const resolvedAppId = sanitizeEndlockAppId(
    input.appId,
    input.title || input.prompt || 'Endlock Live App'
  );

  const compact: CompactSharePayload = {
    v: 1,
    a: resolvedAppId,
    t: (input.title || input.prompt || 'Endlock Live App').trim().slice(0, 80),
    c: input.creationType,
    p: (input.prompt || '').trim().slice(0, 260),
    ...(cleanFiles && Object.keys(cleanFiles).length > 0
      ? { f: cleanFiles }
      : { h: input.code }),
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(compact));
  const compressed = await deflateBytes(jsonBytes);
  if (compressed && compressed.length < jsonBytes.length) {
    return `z.${bytesToBase64Url(compressed)}`;
  }
  return `u.${bytesToBase64Url(jsonBytes)}`;
}

export async function buildLiveAppShareUrl(input: {
  appId?: string;
  title?: string;
  creationType: CreationType;
  prompt?: string;
  code: string;
  files?: VirtualFiles;
}): Promise<string> {
  const encoded = await encodeShareParam(input);
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}#code=${encoded}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function injectSharedRuntimeHelpers(html: string, title?: string): string {
  if (!html) return html;

  let nextHtml = sanitizeUntrustedHtmlForZeroTrust(html).html;
  let replacedExistingThree = false;
  nextHtml = nextHtml.replace(
    /<script\b[^>]*\bsrc\s*=\s*["'][^"']*GLTFLoader(?:\.min)?\.js[^"']*["'][^>]*>\s*<\/script>/gi,
    ''
  );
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
    /\b(?:THREE|GLTFLoader|TextureHelper|RealismHelper|SmoothEngine|SportsHelper|CombatHelper|VehicleHelper|VoxelHelper|WorldHelper|SpriteGenHelper\.generateTexture|AssetHelper\.(?:createTree|createCar|createLowPolyTerrain|createCharacter|createArena|animateCharacter|loadGLB|setSkybox)|ControlHelper\.(?:attachThirdPerson|attachFirstPerson)|WebGLRenderer|PerspectiveCamera)\b/.test(
      nextHtml
    );
  const threeScriptTag = needsThreeScript ? buildThreeJsScriptTags() : '';

  const cspMetaTag = /http-equiv\s*=\s*["']Content-Security-Policy["']/i.test(nextHtml)
    ? ''
    : buildZeroTrustCspMetaTag();
  const zeroTrustScript = nextHtml.includes('__ENDLOCK_ZERO_TRUST_SHIELD__')
    ? ''
    : buildZeroTrustShieldScript({ showBadge: true, appTitle: title });

  // Never pass private creator secrets into public shared bundles
  const helpersScript = nextHtml.includes('__ENDLOCK_RUNTIME_HELPERS_INSTALLED__')
    ? ''
    : buildPreviewRuntimeHelpersScript({});

  const headPayload = `${cspMetaTag}${zeroTrustScript}${threeScriptTag}${helpersScript}`;
  if (!headPayload) return nextHtml;
  if (/<head[^>]*>/i.test(nextHtml)) {
    return nextHtml.replace(/<head[^>]*>/i, m => `${m}${headPayload}`);
  }
  return headPayload + nextHtml;
}

export function prepareStandalonePlayHtml(input: {
  appId?: string | null;
  title?: string;
  code: string;
}): string {
  const appId = sanitizeEndlockAppId(input.appId, input.title);
  const sanitized = preFlightSanitizeHtml(sanitizeHtmlPreview(input.code || ''));
  return injectSharedRuntimeHelpers(injectEndlockDbIntoHtml(sanitized, appId), input.title);
}

function finalizeSharedOutput(payload: CompactSharePayload): SharedAppData | null {
  const creationType: CreationType = payload.c === 'game' ? 'game' : 'app';
  const title = (payload.t || payload.p || 'Endlock Live App').trim() || 'Endlock Live App';
  const prompt = (payload.p || title).trim();
  const appId = sanitizeEndlockAppId(payload.a, title || prompt);

  if (payload.f && Object.keys(payload.f).length > 0) {
    const cleanFiles = sanitizeVirtualFiles(payload.f, creationType);
    const rawBundled = bundleVirtualFiles(cleanFiles, creationType);
    const withDb = !isReactVirtualProject(cleanFiles)
      ? injectEndlockDbIntoHtml(preFlightSanitizeHtml(rawBundled), appId)
      : injectEndlockDbIntoHtml(rawBundled, appId);
    const code = injectSharedRuntimeHelpers(withDb, title);
    if (code.trim()) {
      return { appId, title, creationType, prompt, code, files: cleanFiles };
    }
  }

  if (payload.h && payload.h.trim()) {
    const cleanHtml = injectSharedRuntimeHelpers(
      injectEndlockDbIntoHtml(
        preFlightSanitizeHtml(sanitizeHtmlPreview(payload.h)),
        appId
      ),
      title
    );
    return {
      appId,
      title,
      creationType,
      prompt,
      code: cleanHtml,
      files: { 'index.html': cleanHtml },
    };
  }

  return null;
}

function findLocalProjectById(id: string): SharedAppData | null {
  try {
    const rawSaved = localStorage.getItem('endlock_saved_projects');
    if (rawSaved) {
      const parsed = JSON.parse(rawSaved) as SavedProject[];
      const match = Array.isArray(parsed) ? parsed.find(p => p.id === id) : undefined;
      if (match) {
        return finalizeSharedOutput({
          v: 1,
          a: match.id,
          t: match.title,
          c: match.creation_type,
          p: match.prompt,
          f: match.files,
          h: match.code,
        });
      }
    }
  } catch {
    // ignore storage errors
  }
  try {
    const rawPublished = localStorage.getItem('endlock_published_projects');
    if (rawPublished) {
      const parsed = JSON.parse(rawPublished) as PublishedProject[];
      const match = Array.isArray(parsed) ? parsed.find(p => p.id === id) : undefined;
      if (match) {
        return finalizeSharedOutput({
          v: 1,
          a: match.id,
          t: match.title,
          c: match.creationType,
          p: match.desc || match.title,
          h: match.code,
        });
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function extractHashCodeToken(hash: string): string | null {
  if (!hash) return null;
  const trimmed = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!trimmed) return null;
  if (trimmed.startsWith('code=')) {
    const val = trimmed.slice(5);
    try {
      return decodeURIComponent(val);
    } catch {
      return val;
    }
  }
  const hashParams = new URLSearchParams(trimmed);
  const codeParam = hashParams.get('code');
  return codeParam ? codeParam.trim() : null;
}

export async function parseSharedProjectFromLocation(): Promise<SharedAppData | null> {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const hashToken = extractHashCodeToken(window.location.hash);
  const rawToken = hashToken || params.get('share') || params.get('app');
  if (!rawToken || !rawToken.trim()) return null;
  const token = rawToken.trim();

  if (token.startsWith('z.') || token.startsWith('u.')) {
    try {
      const mode = token.slice(0, 2);
      const dataPart = token.slice(2);
      const rawBytes = base64UrlToBytes(dataPart);
      const decodedBytes = mode === 'z.' ? await inflateBytes(rawBytes) : rawBytes;
      if (!decodedBytes) return null;
      const jsonText = new TextDecoder().decode(decodedBytes);
      const parsed = JSON.parse(jsonText) as CompactSharePayload;
      if (parsed && typeof parsed === 'object') {
        return finalizeSharedOutput(parsed);
      }
    } catch {
      return null;
    }
  }

  return findLocalProjectById(token);
}

export function clearShareParamsFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const hasSearchShare = url.searchParams.has('share') || url.searchParams.has('app');
  const hasHashCode = Boolean(extractHashCodeToken(url.hash));
  if (!hasSearchShare && !hasHashCode) return;
  url.searchParams.delete('share');
  url.searchParams.delete('app');
  const nextSearch = url.searchParams.toString();
  const nextHash = hasHashCode ? '' : url.hash;
  const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${nextHash}`;
  window.history.replaceState({}, '', nextUrl);
}

