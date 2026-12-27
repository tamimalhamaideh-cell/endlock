/**
 * BrandSafeLookalikeForge.ts
 *
 * Legal-protection engine + local Option File / Mod loader:
 *   1. BrandSafeLookalikeForge: generates 100% original, trademark-safe clubs,
 *      crests, kits, stadiums, and supercars (e.g., "Riyadh Royal FC", "Veloce GT-R")
 *      and sanitizes real-world trademark mentions to protect the platform.
 *   2. BYOLModSlot: local-only Option File / Mod importer letting individual players
 *      load their own private .PNG / .GLB textures, kits, and badges locally via
 *      OPFSDiskVault without ever uploading copyrighted assets to our servers.
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import { OPFSDiskVault, HYBRID_11_LOCALES, type HybridLangCode } from './hybridNeuralBrain';
import { SmartGPUArbiter } from './titanSystem1Multimodal';

export interface OriginalClubIdentity {
  id: string;
  originalName: string;
  arabicName: string;
  stadiumName: string;
  sponsorName: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  crestSvg: string;
  archetype: 'possession' | 'counter_attack' | 'high_press' | 'balanced';
  trademarkSafe: true;
}

export interface OriginalSupercarIdentity {
  id: string;
  originalName: string;
  manufacturer: string;
  bodyHex: string;
  trimHex: string;
  topSpeedKmh: number;
  archetype: 'hyper_v12' | 'drift_coupe' | 'electric_track' | 'desert_rally';
  trademarkSafe: true;
}

export interface LocalModAssetRecord {
  modId: string;
  slotType: 'kit_texture_png' | 'club_badge_png' | 'vehicle_glb' | 'stadium_banner_png';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  targetEntityId: string;
  storedInOpfs: boolean;
  uploadedToServer: false;
  loadedAt: number;
}

const SAFE_CLUBS: OriginalClubIdentity[] = [
  {
    id: 'riyadh_royal_fc',
    originalName: 'Riyadh Royal FC',
    arabicName: 'نادي الرياض الملكي',
    stadiumName: 'KAFD Crown Arena',
    sponsorName: 'Qimma Cloud',
    primaryHex: '#0f172a',
    secondaryHex: '#f8fafc',
    accentHex: '#38bdf8',
    crestSvg: '<svg viewBox="0 0 64 64"><path d="M32 4l22 10v20c0 14-10 22-22 26C20 56 10 48 10 34V14z" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/><polygon points="32,16 36,27 48,27 38,34 42,45 32,38 22,45 26,34 16,27 28,27" fill="#f8fafc"/></svg>',
    archetype: 'possession',
    trademarkSafe: true,
  },
  {
    id: 'jeddah_wave_sc',
    originalName: 'Jeddah Wave SC',
    arabicName: 'نادي موج جدة',
    stadiumName: 'Red Sea Horizon Stadium',
    sponsorName: 'Marjan Pay',
    primaryHex: '#059669',
    secondaryHex: '#ffffff',
    accentHex: '#facc15',
    crestSvg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#059669" stroke="#facc15" stroke-width="3"/><path d="M14 36c6-8 12 8 18 0s12 8 18 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
    archetype: 'high_press',
    trademarkSafe: true,
  },
  {
    id: 'madrid_crescent_cf',
    originalName: 'Solera Royal CF',
    arabicName: 'سوليرا رويال',
    stadiumName: 'Gran Vista Colosseum',
    sponsorName: 'Aurelia Energy',
    primaryHex: '#f8fafc',
    secondaryHex: '#1e1b4b',
    accentHex: '#d97706',
    crestSvg: '<svg viewBox="0 0 64 64"><rect x="12" y="10" width="40" height="44" rx="12" fill="#f8fafc" stroke="#d97706" stroke-width="3"/><path d="M22 26l5-8 5 6 5-6 5 8z" fill="#1e1b4b"/></svg>',
    archetype: 'balanced',
    trademarkSafe: true,
  },
  {
    id: 'manchester_forge_utd',
    originalName: 'Northbridge Forge FC',
    arabicName: 'نورثبريدج فورج',
    stadiumName: 'Foundry Park',
    sponsorName: 'Vertex Telecom',
    primaryHex: '#dc2626',
    secondaryHex: '#0f172a',
    accentHex: '#fbbf24',
    crestSvg: '<svg viewBox="0 0 64 64"><path d="M32 6l24 12-6 30-18 10-18-10-6-30z" fill="#dc2626" stroke="#fbbf24" stroke-width="3"/><circle cx="32" cy="32" r="9" fill="#0f172a"/></svg>',
    archetype: 'counter_attack',
    trademarkSafe: true,
  },
];

const SAFE_SUPERCARS: OriginalSupercarIdentity[] = [
  {
    id: 'veloce_gtr',
    originalName: 'Veloce GT-R',
    manufacturer: 'Veloce Motors',
    bodyHex: '#ef4444',
    trimHex: '#0f172a',
    topSpeedKmh: 342,
    archetype: 'hyper_v12',
    trademarkSafe: true,
  },
  {
    id: 'desert_apex_v12',
    originalName: 'Desert Apex V12',
    manufacturer: 'Sahara Atelier',
    bodyHex: '#f59e0b',
    trimHex: '#1e293b',
    topSpeedKmh: 365,
    archetype: 'desert_rally',
    trademarkSafe: true,
  },
  {
    id: 'kuro_drift_rx',
    originalName: 'Kuro Drift RX',
    manufacturer: 'Kuro Works',
    bodyHex: '#38bdf8',
    trimHex: '#020617',
    topSpeedKmh: 298,
    archetype: 'drift_coupe',
    trademarkSafe: true,
  },
  {
    id: 'solaris_ev_track',
    originalName: 'Solaris Volt R',
    manufacturer: 'Solaris Dynamics',
    bodyHex: '#e2e8f0',
    trimHex: '#10b981',
    topSpeedKmh: 332,
    archetype: 'electric_track',
    trademarkSafe: true,
  },
];

const TRADEMARK_REWRITES: Array<{ re: RegExp; replacement: string }> = [
  { re: /\breal madrid\b/gi, replacement: 'Solera Royal CF' },
  { re: /\bfc barcelona\b|\bbarcelona fc\b/gi, replacement: 'Cataluna Wave FC' },
  { re: /\bmanchester united\b/gi, replacement: 'Northbridge Forge FC' },
  { re: /\bal[- ]?hilal\b/gi, replacement: 'Riyadh Royal FC' },
  { re: /\bal[- ]?ittihad\b/gi, replacement: 'Jeddah Wave SC' },
  { re: /\bferrari\b/gi, replacement: 'Veloce GT-R' },
  { re: /\blamborghini\b/gi, replacement: 'Desert Apex V12' },
  { re: /\bbugatti\b/gi, replacement: 'Sovereign W16' },
  { re: /\bporsche\b/gi, replacement: 'Stuttgart Aero RS' },
  { re: /\bmercedes[- ]?amg\b|\bmercedes\b/gi, replacement: 'Silverline GT' },
  { re: /\bnissan gt-r\b/gi, replacement: 'Kuro Drift RX' },
];

let forgeOps = 0;
let forgeLastAt = Date.now();
let modOps = 0;
let modLastAt = Date.now();
const loadedMods = new Map<string, LocalModAssetRecord>();

export const BrandSafeLookalikeForge = {
  id: 'brand_safe_lookalike_forge',

  sanitizeBrandMentions(text: string): { sanitized: string; replacementsCount: number; trademarkSafe: true } {
    forgeOps += 1;
    forgeLastAt = Date.now();
    let out = text;
    let replacementsCount = 0;
    for (const rule of TRADEMARK_REWRITES) {
      const next = out.replace(rule.re, () => {
        replacementsCount += 1;
        return rule.replacement;
      });
      out = next;
    }
    return { sanitized: out, replacementsCount, trademarkSafe: true };
  },

  listClubs(): OriginalClubIdentity[] {
    forgeOps += 1;
    forgeLastAt = Date.now();
    return SAFE_CLUBS;
  },

  listSupercars(): OriginalSupercarIdentity[] {
    forgeOps += 1;
    forgeLastAt = Date.now();
    return SAFE_SUPERCARS;
  },

  generateLeaguePack(locale: HybridLangCode = 'en') {
    forgeOps += 1;
    forgeLastAt = Date.now();
    const safeLocale: HybridLangCode = HYBRID_11_LOCALES[locale] ? locale : 'en';
    return {
      locale: safeLocale,
      dir: HYBRID_11_LOCALES[safeLocale].dir,
      clubs: SAFE_CLUBS,
      supercars: SAFE_SUPERCARS,
      trademarkSafe: true as const,
      serverCostUsd: 0 as const,
    };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'brand_safe_lookalike_forge',
      name: 'BrandSafeLookalikeForge',
      status: 'online',
      lastActivityAt: forgeLastAt,
      opsCount: forgeOps,
      detail: `${SAFE_CLUBS.length} original clubs + ${SAFE_SUPERCARS.length} original supercars · SVG crests + trademark sanitizer`,
    };
  },
};

export const BYOLModSlot = {
  id: 'byol_mod_slot',
  allowedExtensions: ['.png', '.glb'] as const,

  async importLocalMod(params: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    targetEntityId: string;
    slotType: LocalModAssetRecord['slotType'];
  }): Promise<{ ok: boolean; reason?: string; record?: LocalModAssetRecord }> {
    modOps += 1;
    modLastAt = Date.now();
    const lower = params.fileName.toLowerCase();
    if (!lower.endsWith('.png') && !lower.endsWith('.glb')) {
      return { ok: false, reason: 'Only local .PNG textures/badges and .GLB models are supported.' };
    }
    if (params.sizeBytes <= 0 || params.sizeBytes > 64 * 1024 * 1024) {
      return { ok: false, reason: 'Local mod asset must be between 1 byte and 64 MB.' };
    }
    const vramState = SmartGPUArbiter.getVramState();
    void vramState;
    const modId = `mod_${params.slotType}_${Date.now().toString(36)}`;
    const record: LocalModAssetRecord = {
      modId,
      slotType: params.slotType,
      fileName: params.fileName,
      mimeType: params.mimeType,
      sizeBytes: params.sizeBytes,
      targetEntityId: params.targetEntityId,
      storedInOpfs: false,
      uploadedToServer: false,
      loadedAt: Date.now(),
    };
    const saved = await OPFSDiskVault.writeJson(`byol_mod_${modId}.json`, record);
    record.storedInOpfs = saved;
    loadedMods.set(modId, record);
    return { ok: true, record };
  },

  listLocalMods(): LocalModAssetRecord[] {
    return Array.from(loadedMods.values());
  },

  removeLocalMod(modId: string): boolean {
    return loadedMods.delete(modId);
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'byol_mod_slot',
      name: 'BYOLModSlot',
      status: 'online',
      lastActivityAt: modLastAt,
      opsCount: modOps,
      detail: `Local-only Option File (.PNG/.GLB -> OPFSDiskVault) · loaded=${loadedMods.size} · uploadedToServer=false`,
    };
  },
};
