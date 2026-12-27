/**
 * CC0PhotogrammetryVault.ts
 *
 * Zero-key public-domain / CC0 3D & PBR photogrammetry asset bridge connected to AnyBridge.
 * Endpoints:
 *   - Poly Haven API (CC0 8K PBR materials, HDRIs, scanned props)
 *   - Smithsonian 3D Open Access (CC0 cultural monuments & artifacts)
 *   - Quaternius CC0 asset packs (vehicles, architecture, stadium kits)
 *   - Open 3D Gaussian Splatting datasets (.splat / .ply)
 *
 * Caches manifests locally in OPFSDiskVault and streams 20–50 MB KTX2 + Meshopt
 * spatial sectors through StreamingCompressorPipe ($0 server cost, 0 API keys).
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import { OPFSDiskVault, HYBRID_11_LOCALES, type HybridLangCode } from './hybridNeuralBrain';
import { StreamingCompressorPipe, type SectorCompressionDescriptor } from './StreamingCompressorPipe';
import { SmartGPUArbiter } from './titanSystem1Multimodal';

export type PhotogrammetrySource =
  | 'poly_haven'
  | 'smithsonian_3d'
  | 'quaternius_cc0'
  | 'open_3dgs';

export type PhotogrammetryCategory =
  | 'building'
  | 'hero_vehicle'
  | 'stadium_turf'
  | 'pbr_8k_material'
  | 'monument'
  | 'gaussian_splat_block';

export interface CC0AssetRecord {
  id: string;
  title: string;
  source: PhotogrammetrySource;
  license: 'CC0-1.0' | 'Public-Domain';
  category: PhotogrammetryCategory;
  endpointUrl: string;
  format: 'ktx2_meshopt' | 'glb_cc0' | 'splat_3dgs';
  textureResolution: '2K' | '4K' | '8K';
  sectorSizeMb: number;
  apiKeyRequired: false;
  tags: string[];
}

export interface PhotogrammetryStreamPlan {
  sectorId: string;
  locale: HybridLangCode;
  dir: 'ltr' | 'rtl';
  assets: CC0AssetRecord[];
  descriptor: SectorCompressionDescriptor;
  totalSectorMb: number;
  cachedInOpfs: boolean;
  replacesPrimitiveShapes: true;
  serverCostUsd: 0;
}

export const CC0_ZERO_KEY_ENDPOINTS: Record<PhotogrammetrySource, { name: string; baseUrl: string; license: 'CC0-1.0' | 'Public-Domain' }> = {
  poly_haven: {
    name: 'Poly Haven API',
    baseUrl: 'https://api.polyhaven.com/assets',
    license: 'CC0-1.0',
  },
  smithsonian_3d: {
    name: 'Smithsonian 3D Open Access',
    baseUrl: 'https://api.si.edu/openaccess/api/v1.0/search',
    license: 'Public-Domain',
  },
  quaternius_cc0: {
    name: 'Quaternius CC0 Packs',
    baseUrl: 'https://quaternius.com/packs',
    license: 'CC0-1.0',
  },
  open_3dgs: {
    name: 'Open 3D Gaussian Splatting Archive',
    baseUrl: 'https://huggingface.co/datasets/splat-cc0',
    license: 'CC0-1.0',
  },
};

const CURATED_CC0_CATALOG: CC0AssetRecord[] = [
  {
    id: 'ph_wet_asphalt_8k',
    title: 'Wet City Asphalt 8K PBR',
    source: 'poly_haven',
    license: 'CC0-1.0',
    category: 'pbr_8k_material',
    endpointUrl: 'https://api.polyhaven.com/files/asphalt_02',
    format: 'ktx2_meshopt',
    textureResolution: '8K',
    sectorSizeMb: 28,
    apiKeyRequired: false,
    tags: ['road', 'city', 'gta', 'pbr', '8k', 'wet'],
  },
  {
    id: 'ph_stadium_turf_8k',
    title: 'Stadium Pitch Turf 8K PBR',
    source: 'poly_haven',
    license: 'CC0-1.0',
    category: 'stadium_turf',
    endpointUrl: 'https://api.polyhaven.com/files/grass_medium_01',
    format: 'ktx2_meshopt',
    textureResolution: '8K',
    sectorSizeMb: 24,
    apiKeyRequired: false,
    tags: ['stadium', 'football', 'soccer', 'turf', 'grass', 'pitch'],
  },
  {
    id: 'ph_modern_facade_8k',
    title: 'Glass & Concrete Tower Facade 8K',
    source: 'poly_haven',
    license: 'CC0-1.0',
    category: 'building',
    endpointUrl: 'https://api.polyhaven.com/files/concrete_wall_006',
    format: 'ktx2_meshopt',
    textureResolution: '8K',
    sectorSizeMb: 32,
    apiKeyRequired: false,
    tags: ['building', 'skyscraper', 'city', 'facade', 'riyadh'],
  },
  {
    id: 'si_arch_monument_scan',
    title: 'Smithsonian Stone Archway Scan',
    source: 'smithsonian_3d',
    license: 'Public-Domain',
    category: 'monument',
    endpointUrl: 'https://api.si.edu/openaccess/api/v1.0/search?q=archway+3d+CC0',
    format: 'glb_cc0',
    textureResolution: '4K',
    sectorSizeMb: 22,
    apiKeyRequired: false,
    tags: ['monument', 'museum', 'landmark', 'historic', 'architecture'],
  },
  {
    id: 'qt_hero_supercar_cc0',
    title: 'Quaternius Modular Hero Coupe',
    source: 'quaternius_cc0',
    license: 'CC0-1.0',
    category: 'hero_vehicle',
    endpointUrl: 'https://quaternius.com/packs/ultimatecars.html',
    format: 'glb_cc0',
    textureResolution: '4K',
    sectorSizeMb: 20,
    apiKeyRequired: false,
    tags: ['car', 'vehicle', 'supercar', 'gta', 'racing', 'chase'],
  },
  {
    id: 'gs_downtown_plaza_block',
    title: 'Open 3DGS Downtown Plaza Scan',
    source: 'open_3dgs',
    license: 'CC0-1.0',
    category: 'gaussian_splat_block',
    endpointUrl: 'https://huggingface.co/datasets/splat-cc0/resolve/main/plaza.splat',
    format: 'splat_3dgs',
    textureResolution: '8K',
    sectorSizeMb: 46,
    apiKeyRequired: false,
    tags: ['3dgs', 'city', 'plaza', 'downtown', 'photogrammetry', 'open_world'],
  },
];

let vaultOps = 0;
let vaultLastAt = Date.now();
let cachedAssetsCount = CURATED_CC0_CATALOG.length;

export const CC0PhotogrammetryVault = {
  id: 'cc0_photogrammetry_vault',
  endpoints: CC0_ZERO_KEY_ENDPOINTS,
  sectorSizeRangeMb: [20, 50] as const,
  apiKeysRequired: 0 as const,

  searchCatalog(query: string, category?: PhotogrammetryCategory): CC0AssetRecord[] {
    vaultOps += 1;
    vaultLastAt = Date.now();
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = CURATED_CC0_CATALOG.filter((asset) => {
      if (category && asset.category !== category) return false;
      if (terms.length === 0) return true;
      const hay = `${asset.title} ${asset.category} ${asset.source} ${asset.tags.join(' ')}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    });
    return filtered.length > 0 ? filtered : CURATED_CC0_CATALOG.slice(0, 3);
  },

  async buildSectorStreamPlan(params: {
    sectorId: string;
    prompt: string;
    locale?: HybridLangCode;
    sizeMb?: number;
  }): Promise<PhotogrammetryStreamPlan> {
    vaultOps += 1;
    vaultLastAt = Date.now();
    const locale: HybridLangCode = params.locale && HYBRID_11_LOCALES[params.locale] ? params.locale : 'en';
    const dir = HYBRID_11_LOCALES[locale].dir;
    const assets = this.searchCatalog(params.prompt);
    const clampedMb = Math.max(20, Math.min(50, params.sizeMb ?? 34));

    const descriptor: SectorCompressionDescriptor = {
      ...StreamingCompressorPipe.createSectorDescriptor({
        sectorId: params.sectorId,
        label: `CC0 Photogrammetry ${params.sectorId}`,
        kind: /stadium|football|soccer|pitch/i.test(params.prompt) ? 'stadium' : 'city_block',
        sizeMb: 25,
      }),
      rawSizeBytes: Math.round(clampedMb * 1024 * 1024),
      ktx2TextureBytes: Math.round(clampedMb * 1024 * 1024 * 0.68),
      meshoptGeometryBytes: Math.round(clampedMb * 1024 * 1024 * 0.32),
      targetDecodeMs: 30,
      compressionRatio: 5.2,
    };

    const cachedInOpfs = await OPFSDiskVault.writeJson(`cc0_sector_${params.sectorId}.json`, {
      sectorId: params.sectorId,
      assets: assets.map((a) => ({ id: a.id, source: a.source, license: a.license, format: a.format })),
      totalSectorMb: clampedMb,
      cachedAt: Date.now(),
    });
    cachedAssetsCount = Math.max(cachedAssetsCount, assets.length);

    return {
      sectorId: params.sectorId,
      locale,
      dir,
      assets,
      descriptor,
      totalSectorMb: clampedMb,
      cachedInOpfs,
      replacesPrimitiveShapes: true,
      serverCostUsd: 0,
    };
  },

  async streamSectorToGpu(params: {
    sectorId: string;
    prompt: string;
    locale?: HybridLangCode;
  }) {
    const plan = await this.buildSectorStreamPlan(params);
    const decoded = await StreamingCompressorPipe.decompressSector(plan.descriptor);
    const vramState = SmartGPUArbiter.getVramState();
    return {
      plan,
      decoded,
      gpuClean: vramState.cleanForPlay,
    };
  },

  /**
   * Optional live metadata fetch against Poly Haven public zero-key API.
   * Gracefully falls back to the local CC0 catalog if offline or CORS-blocked.
   */
  async fetchPolyHavenLiveMetadata(type: 'textures' | 'hdris' | 'models' = 'textures'): Promise<CC0AssetRecord[]> {
    vaultOps += 1;
    vaultLastAt = Date.now();
    try {
      if (typeof fetch !== 'function') return CURATED_CC0_CATALOG;
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 2500) : null;
      const res = await fetch(`${CC0_ZERO_KEY_ENDPOINTS.poly_haven.baseUrl}?t=${type}`, {
        signal: ctrl?.signal,
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) return CURATED_CC0_CATALOG;
      const data = (await res.json()) as Record<string, { name?: string; tags?: string[] }>;
      const entries = Object.entries(data).slice(0, 6);
      if (entries.length === 0) return CURATED_CC0_CATALOG;
      return entries.map(([slug, meta]) => ({
        id: `ph_live_${slug}`,
        title: String(meta?.name || slug),
        source: 'poly_haven',
        license: 'CC0-1.0',
        category: type === 'models' ? 'building' : 'pbr_8k_material',
        endpointUrl: `https://api.polyhaven.com/files/${encodeURIComponent(slug)}`,
        format: 'ktx2_meshopt',
        textureResolution: '8K',
        sectorSizeMb: 26,
        apiKeyRequired: false,
        tags: Array.isArray(meta?.tags) ? meta.tags.slice(0, 6) : [type, 'cc0'],
      }));
    } catch {
      return CURATED_CC0_CATALOG;
    }
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'cc0_photogrammetry_vault',
      name: 'CC0PhotogrammetryVault',
      status: 'online',
      lastActivityAt: vaultLastAt,
      opsCount: vaultOps,
      detail: `PolyHaven + Smithsonian 3D + Quaternius CC0 + 3DGS · KTX2+Meshopt 20–50MB sectors · 0 API keys · cached=${cachedAssetsCount}`,
    };
  },
};
