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
  buildZeroTrustShieldScript,
  prependLine1ZeroTrustCsp,
  sanitizeUntrustedHtmlForZeroTrust,
  ZERO_TRUST_IFRAME_SANDBOX,
} from '@/utils/gameRuntimeHelpers';

import { ViralLZShareVault } from '@/services/elasticMeshAndShardRouter';
import {
  ShardedHubAndVault,
  type CompactBlueprintDNA,
} from '@/services/studioHyperScaleCore';
import { shouldStripAdsAndWatermarks } from '@/services/titanModeGate';

export { ZERO_TRUST_IFRAME_SANDBOX };

export interface SharedAppData {
  appId: string;
  title: string;
  creationType: CreationType;
  prompt: string;
  code: string;
  files?: VirtualFiles;
  room?: string;
  region?: string;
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

  const jsonText = JSON.stringify(compact);
  const jsonBytes = new TextEncoder().encode(jsonText);
  const compressed = await deflateBytes(jsonBytes);
  if (compressed && compressed.length < jsonBytes.length) {
    return `z.${bytesToBase64Url(compressed)}`;
  }
  const lzEncoded = ViralLZShareVault.compress(jsonText);
  if (lzEncoded.length < jsonBytes.length * 1.15) {
    return lzEncoded;
  }
  return `u.${bytesToBase64Url(jsonBytes)}`;
}

export interface CloudPublishResult {
  url: string;
  shortId: string;
  cloudSaved: boolean;
  captions: {
    whatsapp: string;
    x: string;
    tiktok: string;
  };
}

export function buildShareSocialCaptions(
  title: string,
  url: string,
  creationType: CreationType
): { whatsapp: string; x: string; tiktok: string } {
  const cleanTitle = (title || (creationType === 'game' ? '3D Game' : 'Interactive App')).trim().slice(0, 65);
  const noun = creationType === 'game' ? '3D game' : 'web app';
  return {
    whatsapp: `Check out "${cleanTitle}" — play/open my live ${noun} right in your browser: ${url}`,
    x: `Just built "${cleanTitle}" — play/try this live ${noun} in browser (60 FPS, 0 install): ${url} #GameDev #3D #WebApp`,
    tiktok: `Built "${cleanTitle}" in seconds — tap to play my live ${noun} in your browser! Link: ${url}`,
  };
}

function makeShortShareId(appId?: string): string {
  const baseSlug = sanitizeEndlockAppId(appId, 'build').slice(0, 14);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${baseSlug}-${rand}`;
}

export async function publishCloudSnapshotToPuter(input: {
  appId?: string;
  title?: string;
  creationType: CreationType;
  prompt?: string;
  code: string;
  files?: VirtualFiles;
  room?: string;
  region?: string;
}): Promise<CloudPublishResult> {
  const shortId = makeShortShareId(input.appId);
  const cleanFiles =
    input.files && Object.keys(input.files).length > 0
      ? sanitizeVirtualFiles(input.files, input.creationType)
      : undefined;

  const compact: CompactSharePayload = {
    v: 1,
    a: sanitizeEndlockAppId(input.appId, input.title || input.prompt || 'Endlock Live App'),
    t: (input.title || input.prompt || 'Endlock Live App').trim().slice(0, 80),
    c: input.creationType,
    p: (input.prompt || '').trim().slice(0, 260),
    ...(cleanFiles && Object.keys(cleanFiles).length > 0
      ? { f: cleanFiles }
      : { h: input.code }),
  };

  const payloadJson = JSON.stringify(compact);
  let cloudSaved = false;

  // Save in local browser cache for instant single-device fallback
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`endlock_share_cache_${shortId}`, payloadJson);
    }
  } catch {
    // ignore storage quota errors
  }

  // Save in Puter.js KV & FS when Puter SDK is loaded
  try {
    const w = window as unknown as {
      puter?: {
        kv?: { set?: (k: string, v: string) => Promise<unknown> };
        fs?: { write?: (path: string, data: string, opts?: Record<string, unknown>) => Promise<unknown> };
      };
    };
    if (w.puter?.kv && typeof w.puter.kv.set === 'function') {
      await w.puter.kv.set(`endlock_share_${shortId}`, payloadJson);
      cloudSaved = true;
    }
    if (w.puter?.fs && typeof w.puter.fs.write === 'function') {
      await w.puter.fs.write(`endlock_shares/${shortId}.json`, payloadJson, { createMissingParents: true }).catch(() => {});
      cloudSaved = true;
    }
  } catch {
    // graceful fallback below
  }

  // Save in OPFSDiskVault / IndexedDB viral blueprint cache for $0 edge launches
  void ViralLZShareVault.putCachedBlueprint(shortId, payloadJson).catch(() => {});

  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const queryKey = input.creationType === 'game' ? 'play' : 'app';
  const roomQuery = input.room ? `&room=${encodeURIComponent(input.room.toUpperCase().slice(0, 8))}` : '';
  const regionQuery = input.region ? `&region=${encodeURIComponent(input.region.toUpperCase().slice(0, 10))}` : '';
  let url = `${baseUrl}?${queryKey}=${encodeURIComponent(shortId)}${roomQuery}${regionQuery}`;

  // Layer 2: Serverless LZ-String URL DNA (?play=lz.<dna> / ?app=lz.<dna>) when Puter cloud is inactive or compact DNA fits
  if (!cloudSaved) {
    const encoded = await encodeShareParam(input);
    if (encoded.startsWith('lz.') && encoded.length <= 4500) {
      url = `${baseUrl}?${queryKey}=${encodeURIComponent(encoded)}${roomQuery}${regionQuery}`;
    } else if (encoded.length <= 28000) {
      url = `${baseUrl}?${queryKey}=${encodeURIComponent(shortId)}${roomQuery}${regionQuery}#code=${encoded}`;
    }
  }

  return {
    url,
    shortId,
    cloudSaved,
    captions: buildShareSocialCaptions(compact.t || 'Endlock Live App', url, input.creationType),
  };
}

export function buildBlueprintDnaShareUrl(input: {
  appId?: string;
  title?: string;
  creationType: CreationType;
  prompt?: string;
  lang?: string;
  tdd?: Record<string, unknown>;
  schema?: Record<string, unknown>;
  room?: string;
  region?: string;
}): string {
  const dna: CompactBlueprintDNA = {
    v: 2,
    k: 'blueprint_dna',
    a: sanitizeEndlockAppId(input.appId, input.title || input.prompt || 'Endlock DNA'),
    t: (input.title || input.prompt || 'Endlock Live Build').trim().slice(0, 80),
    c: input.creationType,
    p: (input.prompt || '').trim().slice(0, 260),
    ...(input.lang ? { l: input.lang } : {}),
    ...(input.tdd ? { tdd: input.tdd } : {}),
    ...(input.schema ? { schema: input.schema } : {}),
  };
  const lzDna = ShardedHubAndVault.compressBlueprintDNA(dna);
  const queryKey = input.creationType === 'game' ? 'play' : 'app';
  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '/';
  const roomQuery = input.room ? `&room=${encodeURIComponent(input.room.toUpperCase().slice(0, 8))}` : '';
  const regionQuery = input.region ? `&region=${encodeURIComponent(input.region.toUpperCase().slice(0, 10))}` : '';
  return `${baseUrl}?${queryKey}=${encodeURIComponent(lzDna)}${roomQuery}${regionQuery}`;
}

export async function buildLiveAppShareUrl(input: {
  appId?: string;
  title?: string;
  creationType: CreationType;
  prompt?: string;
  code: string;
  files?: VirtualFiles;
  room?: string;
  region?: string;
}): Promise<string> {
  const res = await publishCloudSnapshotToPuter(input);
  return res.url;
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

  const zeroTrustScript = nextHtml.includes('__ENDLOCK_ZERO_TRUST_SHIELD__')
    ? ''
    : buildZeroTrustShieldScript({ showBadge: !shouldStripAdsAndWatermarks(), appTitle: title });

  // Never pass private creator secrets into public shared bundles
  const helpersScript = nextHtml.includes('__ENDLOCK_RUNTIME_HELPERS_INSTALLED__')
    ? ''
    : buildPreviewRuntimeHelpersScript({});

  const headPayload = `${zeroTrustScript}${threeScriptTag}${helpersScript}`;
  const assembled = !headPayload
    ? nextHtml
    : /<head[^>]*>/i.test(nextHtml)
      ? nextHtml.replace(/<head[^>]*>/i, m => `${m}${headPayload}`)
      : headPayload + nextHtml;
  return prependLine1ZeroTrustCsp(assembled);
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
  const rawToken = hashToken || params.get('play') || params.get('share') || params.get('app');
  if (!rawToken || !rawToken.trim()) return null;
  const token = rawToken.trim();

  const roomParam = params.get('room') ? params.get('room')!.trim().toUpperCase().slice(0, 12) : undefined;
  const regionParam = params.get('region') ? params.get('region')!.trim().toUpperCase().slice(0, 12) : undefined;
  const attachRoom = (res: SharedAppData | null): SharedAppData | null => {
    if (!res) return null;
    if (roomParam) res.room = roomParam;
    if (regionParam) res.region = regionParam;
    return res;
  };

  if (token.startsWith('lz.')) {
    try {
      const dna = ShardedHubAndVault.decompressBlueprintDNA(token);
      if (dna) {
        return attachRoom(
          finalizeSharedOutput({
            v: 1,
            a: dna.a,
            t: dna.t,
            c: dna.c,
            p: dna.p,
            h: ShardedHubAndVault.hydrateBlueprintDnaToHtml(dna),
          })
        );
      }
      const jsonText = ViralLZShareVault.decompress(token);
      if (jsonText) {
        const parsed = JSON.parse(jsonText) as CompactSharePayload;
        if (parsed && typeof parsed === 'object') {
          return attachRoom(finalizeSharedOutput(parsed));
        }
      }
    } catch {
      return null;
    }
  }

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
        return attachRoom(finalizeSharedOutput(parsed));
      }
    } catch {
      return null;
    }
  }

  // Try OPFSDiskVault / IndexedDB local SSD cache first for instant $0 edge launches
  try {
    const cachedBp = await ViralLZShareVault.getCachedBlueprint(token);
    if (cachedBp) {
      const parsed = JSON.parse(cachedBp) as CompactSharePayload;
      if (parsed && typeof parsed === 'object') {
        return attachRoom(finalizeSharedOutput(parsed));
      }
    }
  } catch {
    // fall through to puter.kv / fs
  }

  // Try Puter.js KV / FS cloud share first for ?play=<id> or ?app=<id>
  try {
    const w = window as unknown as {
      puter?: {
        kv?: { get?: (k: string) => Promise<string | null> };
        fs?: { read?: (path: string) => Promise<Blob | string> };
      };
    };
    let cloudJson: string | null = null;
    if (w.puter?.kv && typeof w.puter.kv.get === 'function') {
      const val = await w.puter.kv.get(`endlock_share_${token}`).catch(() => null);
      if (typeof val === 'string' && val.trim()) cloudJson = val;
    }
    if (!cloudJson && w.puter?.fs && typeof w.puter.fs.read === 'function') {
      const fileData = await w.puter.fs.read(`endlock_shares/${token}.json`).catch(() => null);
      if (typeof fileData === 'string') cloudJson = fileData;
      else if (fileData && typeof (fileData as Blob).text === 'function') {
        cloudJson = await (fileData as Blob).text().catch(() => null);
      }
    }
    if (!cloudJson && typeof localStorage !== 'undefined') {
      cloudJson = localStorage.getItem(`endlock_share_cache_${token}`);
    }
    if (cloudJson) {
      void ViralLZShareVault.putCachedBlueprint(token, cloudJson).catch(() => {});
      const parsed = JSON.parse(cloudJson) as CompactSharePayload;
      if (parsed && typeof parsed === 'object') {
        return attachRoom(finalizeSharedOutput(parsed));
      }
    }
  } catch {
    // fallback to local project match
  }

  return attachRoom(findLocalProjectById(token));
}

export function clearShareParamsFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const hasSearchShare =
    url.searchParams.has('share') || url.searchParams.has('app') || url.searchParams.has('play');
  const hasHashCode = Boolean(extractHashCodeToken(url.hash));
  if (!hasSearchShare && !hasHashCode) return;
  url.searchParams.delete('share');
  url.searchParams.delete('app');
  url.searchParams.delete('play');
  const nextSearch = url.searchParams.toString();
  const nextHash = hasHashCode ? '' : url.hash;
  const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${nextHash}`;
  window.history.replaceState({}, '', nextUrl);
}

