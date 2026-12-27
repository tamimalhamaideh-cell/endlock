/**
 * CreatorSoulExchange.ts
 *
 * Community Story, NPC & Level Remix Marketplace.
 * Writers, comedians, and level designers publish compact (< 4 KB signed JSON/AST)
 * story arcs, funny NPC dialogue packs, and custom-tuned city blocks onto the
 * P2P TitanInstantPublisher network so any creator can snap human-crafted
 * content into their game in 1 click at $0 server cost.
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import { HYBRID_11_LOCALES, type HybridLangCode } from './hybridNeuralBrain';
import { ModularASTPatcher } from './titanForgeEnsemble';
import { TitanInstantPublisher } from './titanUnifiedBridges';

export type SoulPackKind = 'story_arc' | 'npc_comedy_pack' | 'city_block_remix';

export interface CreatorSoulPack {
  packId: string;
  kind: SoulPackKind;
  title: string;
  authorHandle: string;
  locale: HybridLangCode;
  dir: 'ltr' | 'rtl';
  astPatchSnippet: string;
  payloadBytes: number;
  under4Kb: boolean;
  signatureHex: string;
  publishedAt: number;
  serverCostUsd: 0;
}

const MAX_SOUL_PACK_BYTES = 4096;
const marketplace = new Map<string, CreatorSoulPack>();
let exchangeOps = 0;
let exchangeLastAt = Date.now();

function byteLengthOf(text: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).byteLength;
  return text.length;
}

function signFnv64(input: string): string {
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x9e3779b9 >>> 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + (h1 & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export const CreatorSoulExchange = {
  id: 'creator_soul_exchange',
  maxPackBytes: MAX_SOUL_PACK_BYTES,

  publishSoulPack(params: {
    kind: SoulPackKind;
    title: string;
    authorHandle: string;
    locale?: HybridLangCode;
    contentPayload: Record<string, unknown>;
  }): { ok: boolean; reason?: string; pack?: CreatorSoulPack; publishPackageId?: string } {
    exchangeOps += 1;
    exchangeLastAt = Date.now();

    const locale: HybridLangCode = params.locale && HYBRID_11_LOCALES[params.locale] ? params.locale : 'en';
    const compactJson = JSON.stringify({
      k: params.kind,
      t: params.title.slice(0, 64),
      a: params.authorHandle.slice(0, 32),
      l: locale,
      d: params.contentPayload,
    });
    const payloadBytes = byteLengthOf(compactJson);
    if (payloadBytes >= MAX_SOUL_PACK_BYTES) {
      return {
        ok: false,
        reason: `Soul pack is ${payloadBytes} bytes; must stay under 4096 bytes for instant P2P remixing.`,
      };
    }

    const signatureHex = signFnv64(compactJson);
    const astPatchSnippet = `window.__SOUL_PACKS__ = window.__SOUL_PACKS__ || {}; window.__SOUL_PACKS__[${JSON.stringify(
      signatureHex
    )}] = ${compactJson};`;
    const packId = `soul_${signatureHex.slice(0, 8)}`;

    const pack: CreatorSoulPack = {
      packId,
      kind: params.kind,
      title: params.title.trim(),
      authorHandle: params.authorHandle.trim(),
      locale,
      dir: HYBRID_11_LOCALES[locale].dir,
      astPatchSnippet,
      payloadBytes,
      under4Kb: payloadBytes < MAX_SOUL_PACK_BYTES,
      signatureHex,
      publishedAt: Date.now(),
      serverCostUsd: 0,
    };

    marketplace.set(packId, pack);
    const pub = TitanInstantPublisher.buildPackage({
      projectTitle: `${params.title} (${params.kind})`,
      format: 'live_url',
      priceSar: 0,
    });

    return { ok: true, pack, publishPackageId: pub.packageId };
  },

  listPacks(kind?: SoulPackKind): CreatorSoulPack[] {
    const all = Array.from(marketplace.values());
    return kind ? all.filter((p) => p.kind === kind) : all;
  },

  snapPackIntoWorld(params: { packId: string; existingCode: string }): {
    ok: boolean;
    patchedCode: string;
    pack?: CreatorSoulPack;
  } {
    exchangeOps += 1;
    exchangeLastAt = Date.now();
    const pack = marketplace.get(params.packId);
    if (!pack) return { ok: false, patchedCode: params.existingCode };

    const targetSection =
      pack.kind === 'city_block_remix'
        ? 'SYSTEMS'
        : pack.kind === 'npc_comedy_pack'
          ? 'ENTITIES'
          : 'UI_BINDINGS';

    const existingBody = ModularASTPatcher.parse(params.existingCode)[targetSection];
    const nextBody = `${existingBody}\n${pack.astPatchSnippet}`.trim();
    const patchedCode = ModularASTPatcher.patchSection(params.existingCode, targetSection, nextBody);

    return { ok: true, patchedCode, pack };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'creator_soul_exchange',
      name: 'CreatorSoulExchange',
      status: 'online',
      lastActivityAt: exchangeLastAt,
      opsCount: exchangeOps,
      detail: `P2P <4KB signed JSON/AST remix marketplace · packs=${marketplace.size} · TitanInstantPublisher · $0 server`,
    };
  },
};
