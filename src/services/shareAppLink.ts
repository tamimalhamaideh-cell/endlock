/**
 * shareAppLink.ts — Endlock Studio
 * Compresses the active AppBlueprintGraph into a standalone shareable URL (#endlock-app=...)
 * and generates a ready-to-send WhatsApp share link.
 */

import type { AppBlueprintGraph } from './appArchitectBrain';
import { getGoldenBlueprintById } from './goldenBuildsCatalog';
import { generateNeonSupabaseSql } from './appArchitectBrain';

const HASH_PREFIX = '#endlock-app=';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64u.length / 4) * 4, '=');
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deflateBytes(input: Uint8Array): Promise<{ compressed: boolean; data: Uint8Array }> {
  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      const copy = new Uint8Array(input.byteLength);
      copy.set(input);
      await writer.write(copy);
      await writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      return { compressed: true, data: new Uint8Array(buf) };
    } catch {
      // fall back to plain UTF-8 bytes
    }
  }
  return { compressed: false, data: input };
}

async function inflateBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const copy = new Uint8Array(input.byteLength);
    copy.set(input);
    await writer.write(copy);
    await writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }
  throw new Error('DecompressionStream unavailable in this browser.');
}

// Compact payload strips redundant schemaSql so share URLs stay fast and compact
function toCompactPayload(graph: AppBlueprintGraph) {
  return {
    v: 2,
    id: graph.id,
    seed: graph.seed,
    blueprintId: graph.blueprintId,
    prompt: graph.prompt,
    brandEn: graph.brandEn,
    brandAr: graph.brandAr,
    subtitleEn: graph.subtitleEn,
    subtitleAr: graph.subtitleAr,
    currency: graph.currency,
    lang: graph.lang,
    themeId: graph.themeId,
    buttonAccentOverride: graph.buttonAccentOverride || null,
    roles: graph.roles,
    views: graph.views,
    workflows: graph.workflows,
    entities: graph.entities,
    visualOverrides: graph.visualOverrides || {},
    lockedSections: graph.lockedSections || [],
    appliedEdits: graph.appliedEdits.slice(-8),
    goldenMatches: graph.goldenMatches,
  };
}

export async function encodeAppGraphToShareUrl(
  graph: AppBlueprintGraph,
  baseUrl?: string
): Promise<{ shareUrl: string; byteLength: number; whatsappUrl: string }> {
  const json = JSON.stringify(toCompactPayload(graph));
  const rawBytes = new TextEncoder().encode(json);
  const { compressed, data } = await deflateBytes(rawBytes);
  const prefix = compressed ? 'z.' : 'r.';
  const token = `${prefix}${bytesToBase64Url(data)}`;

  const originBase =
    baseUrl ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://endlock.studio/');

  const shareUrl = `${originBase}${HASH_PREFIX}${token}`;
  const isAr = graph.lang === 'ar' || graph.lang === 'ur';
  const appTitle = isAr ? graph.brandAr : graph.brandEn;
  const message = isAr
    ? `جرّب تطبيقي "${appTitle}" (${graph.seed || 'END-000'}) المصمم عبر Endlock Studio:\n${shareUrl}`
    : `Try my live app "${appTitle}" (${graph.seed || 'END-000'}) built with Endlock Studio:\n${shareUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;

  return {
    shareUrl,
    byteLength: token.length,
    whatsappUrl,
  };
}

export async function decodeAppGraphFromHash(hashString: string): Promise<AppBlueprintGraph | null> {
  const hash = String(hashString || '');
  if (!hash.startsWith(HASH_PREFIX)) return null;

  try {
    const token = hash.slice(HASH_PREFIX.length).trim();
    if (!token || token.length > 100000) return null;

    let rawJson = '';
    if (token.startsWith('z.')) {
      const inflated = await inflateBytes(base64UrlToBytes(token.slice(2)));
      rawJson = new TextDecoder().decode(inflated);
    } else if (token.startsWith('r.')) {
      rawJson = new TextDecoder().decode(base64UrlToBytes(token.slice(2)));
    } else {
      return null;
    }

    const parsed = JSON.parse(rawJson) as Partial<AppBlueprintGraph>;
    if (!parsed || typeof parsed.blueprintId !== 'string' || !parsed.entities) return null;

    const validCurrencies = new Set(['USD', 'EUR', 'GBP', 'SAR', 'AED', 'TRY', 'JPY', 'CNY', 'INR']);
    const fallback = getGoldenBlueprintById(parsed.blueprintId);
    const reconstructed: Omit<AppBlueprintGraph, 'schemaSql'> = {
      id: typeof parsed.id === 'string' ? parsed.id : `app_${fallback.id}`,
      seed: typeof parsed.seed === 'string' && parsed.seed.trim() ? parsed.seed.trim().slice(0, 10) : 'END-1A2',
      blueprintId: fallback.id,
      prompt: typeof parsed.prompt === 'string' ? parsed.prompt.slice(0, 300) : fallback.brandEn,
      brandEn: typeof parsed.brandEn === 'string' ? parsed.brandEn.slice(0, 80) : fallback.brandEn,
      brandAr: typeof parsed.brandAr === 'string' ? parsed.brandAr.slice(0, 80) : fallback.brandAr,
      subtitleEn: typeof parsed.subtitleEn === 'string' ? parsed.subtitleEn.slice(0, 140) : fallback.subtitleEn,
      subtitleAr: typeof parsed.subtitleAr === 'string' ? parsed.subtitleAr.slice(0, 140) : fallback.subtitleAr,
      currency:
        typeof parsed.currency === 'string' && validCurrencies.has(parsed.currency)
          ? (parsed.currency as AppBlueprintGraph['currency'])
          : 'USD',
      lang: parsed.lang || 'en',
      themeId: parsed.themeId || fallback.defaultThemeId,
      buttonAccentOverride: parsed.buttonAccentOverride || null,
      roles: parsed.roles || {
        activeRole: 'customer',
        customerLabelEn: 'Customer View',
        customerLabelAr: 'عرض العميل',
        ownerLabelEn: 'Owner Admin',
        ownerLabelAr: 'لوحة المالك',
      },
      views: parsed.views || { enabled: fallback.views, primary: fallback.primaryView },
      workflows: parsed.workflows || fallback.workflows,
      entities: parsed.entities,
      visualOverrides:
        parsed.visualOverrides && typeof parsed.visualOverrides === 'object' ? parsed.visualOverrides : {},
      lockedSections: Array.isArray(parsed.lockedSections) ? parsed.lockedSections : [],
      appliedEdits: Array.isArray(parsed.appliedEdits) ? parsed.appliedEdits.slice(-12) : [],
      goldenMatches: Array.isArray(parsed.goldenMatches) ? parsed.goldenMatches.slice(0, 2) : [fallback.id],
      brainMs: 0.4,
      layersExecuted: 12,
    };

    return {
      ...reconstructed,
      schemaSql: generateNeonSupabaseSql(reconstructed),
    };
  } catch {
    return null;
  }
}
