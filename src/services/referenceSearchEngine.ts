// ---------------------------------------------------------------------------
// ReferenceSearchEngine — Live Keyless Reference & Concept Search Engine
// Queries same-origin /api/reference-search (Wikipedia REST + Wikidata +
// Wikimedia Commons, 24h cache) and synthesizes structured referenceSpec.json
// for both Game Builder (StudioKernel) and App Builder (EnterpriseAppKernel).
// ---------------------------------------------------------------------------

export type ReferenceMode = 'game' | 'app';
export type ReferenceCategory = 'character' | 'landmark' | 'vehicle' | 'club' | 'app' | 'concept';

export interface ReferenceCharacterSpec {
  stylizedName: string;
  bodyBuild: 'athletic' | 'agile' | 'compact' | 'powerful' | 'heroic';
  hairstyleOrHeadgear: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bootColor: string;
  jerseyNumber: number;
  signatureEmote: 'arms_crossed' | 'wave' | 'celebrate' | 'flex' | 'salute';
  inspirationNote: string;
}

export interface ReferenceEnvironmentSpec {
  architecturalSilhouette: string;
  lightingMood: 'stadium_night' | 'golden_hour' | 'cyberpunk_neon' | 'desert_dusk';
  pbrTextures: string[];
  signatureProps: string[];
  palette: [string, string, string];
  assetPack: 'sports' | 'vehicles' | 'action' | 'arcade';
}

export interface ReferenceAppSpec {
  brandColors: [string, string, string];
  userRoles: string[];
  mustHavePages: string[];
  dataModels: string[];
  recommendedAtoms: string[];
  domain: string;
}

export interface ReferenceSpec {
  id: string;
  query: string;
  title: string;
  titleAr?: string;
  category: ReferenceCategory;
  mode: ReferenceMode;
  summary: string;
  description: string;
  sources: string[];
  cached: boolean;
  cacheLayer: 'memory' | 'kv' | 'live' | 'local';
  latencyMs: number;
  thumbnail?: string;
  commonsCredit?: string;
  colors: [string, string, string];
  traits: string[];
  suggestedFeatures: string[];
  character?: ReferenceCharacterSpec;
  environment?: ReferenceEnvironmentSpec;
  appBlueprint?: ReferenceAppSpec;
  generatedAt: string;
}

export interface ReferenceSearchApiResponse {
  ok: boolean;
  query: string;
  lang: 'en' | 'ar';
  mode: ReferenceMode;
  sources?: string[];
  cached?: boolean;
  cacheLayer?: 'memory' | 'kv' | 'live';
  latencyMs?: number;
  summary?: {
    title: string;
    description: string;
    extract: string;
    thumbnail?: string;
    contentUrl?: string;
  } | null;
  wikidata?: Array<{ id: string; label: string; description: string }>;
  commons?: Array<{ title: string; mime: string; artist?: string; license?: string }>;
}

interface CuratedReferenceSeed {
  match: RegExp;
  category: ReferenceCategory;
  title: string;
  titleAr: string;
  description: string;
  colors: [string, string, string];
  traits: string[];
  suggestedFeatures: string[];
  character?: ReferenceCharacterSpec;
  environment?: ReferenceEnvironmentSpec;
  appBlueprint?: ReferenceAppSpec;
}

const CURATED_SEEDS: CuratedReferenceSeed[] = [
  {
    match: /(?:^|[\s"'.,;:!?()«»])(mbapp[eé]|kylian|مبابي)(?:$|[\s"'.,;:!?()«»])/i,
    category: 'character',
    title: 'Kylian Mbappé',
    titleAr: 'كيليان مبابي',
    description: 'High-pace striker archetype — stylized speed-forward inspiration',
    colors: ['#FFFFFF', '#1E3A8A', '#F59E0B'],
    traits: ['Explosive Sprint', 'Arms-Crossed Celebration', 'Number 9', 'Night Stadium'],
    suggestedFeatures: ['Sprint Burst Meter', 'Magnus Curve Shot', 'Arms-Crossed Lobby Emote', 'Floodlit Turf'],
    character: {
      stylizedName: 'Paris Flash #9',
      bodyBuild: 'athletic',
      hairstyleOrHeadgear: 'Short tapered crop fade',
      primaryColor: '#FFFFFF',
      secondaryColor: '#1E3A8A',
      accentColor: '#F59E0B',
      bootColor: '#EC4899',
      jerseyNumber: 9,
      signatureEmote: 'arms_crossed',
      inspirationNote: 'Original stylized 3D forward inspired by explosive wing speed and trademark arms-crossed pose.',
    },
    environment: {
      architecturalSilhouette: 'Tiered European football bowl with arched roof trusses',
      lightingMood: 'stadium_night',
      pbrTextures: ['turf_stripes', 'jersey_weave', 'brushed_metal'],
      signatureProps: ['LED pitch boards', 'Corner flags', 'Goal net rigging', 'Camera crane'],
      palette: ['#FFFFFF', '#1E3A8A', '#F59E0B'],
      assetPack: 'sports',
    },
  },
  {
    match: /\b(ronaldo|cr7|رونالدو)\b/i,
    category: 'character',
    title: 'Cristiano Ronaldo',
    titleAr: 'كريستيانو رونالدو',
    description: 'Aerial power striker archetype — stylized captain inspiration',
    colors: ['#FACC15', '#1E3A8A', '#FFFFFF'],
    traits: ['Power Header', 'Number 7', 'Jump-Spin Celebration', 'Captain Band'],
    suggestedFeatures: ['Power Shot Charge', 'High Jump Timing', 'Crowd Roar Audio', 'Penalty Mode'],
    character: {
      stylizedName: 'Apex Striker #7',
      bodyBuild: 'heroic',
      hairstyleOrHeadgear: 'Sculpted spiked fade',
      primaryColor: '#FACC15',
      secondaryColor: '#1E3A8A',
      accentColor: '#FFFFFF',
      bootColor: '#22D3EE',
      jerseyNumber: 7,
      signatureEmote: 'celebrate',
      inspirationNote: 'Original stylized 3D striker inspired by athletic leap and iconic #7 kit aesthetic.',
    },
    environment: {
      architecturalSilhouette: 'Grand championship bowl with illuminated skybox ring',
      lightingMood: 'stadium_night',
      pbrTextures: ['turf_stripes', 'jersey_weave', 'stone_brick'],
      signatureProps: ['Floodlight towers', 'Trophy plinth', 'Perimeter LEDs'],
      palette: ['#FACC15', '#1E3A8A', '#FFFFFF'],
      assetPack: 'sports',
    },
  },
  {
    match: /\b(messi|leo messi|ميسي)\b/i,
    category: 'character',
    title: 'Lionel Messi',
    titleAr: 'ليونيل ميسي',
    description: 'Close-control playmaker archetype — stylized #10 inspiration',
    colors: ['#EC4899', '#0F172A', '#38BDF8'],
    traits: ['Tight Dribble', 'Number 10', 'Left-Foot Curve', 'Quick Turn'],
    suggestedFeatures: ['Agile Micro-Dribble', 'Free-Kick Spin', 'Low Center Gravity', 'Assist Combos'],
    character: {
      stylizedName: 'Maestro #10',
      bodyBuild: 'compact',
      hairstyleOrHeadgear: 'Classic textured crop & neat beard',
      primaryColor: '#EC4899',
      secondaryColor: '#0F172A',
      accentColor: '#38BDF8',
      bootColor: '#FACC15',
      jerseyNumber: 10,
      signatureEmote: 'wave',
      inspirationNote: 'Original stylized 3D playmaker inspired by fluid dribbling and #10 flair.',
    },
    environment: {
      architecturalSilhouette: 'Warm waterfront open-air stadium with palm promenade',
      lightingMood: 'golden_hour',
      pbrTextures: ['turf_stripes', 'jersey_weave', 'asphalt_road'],
      signatureProps: ['Palm silhouettes', 'Warm spotlights', 'Curved corner arcs'],
      palette: ['#EC4899', '#0F172A', '#38BDF8'],
      assetPack: 'sports',
    },
  },
  {
    match: /\b(al[\s-]?hilal|الهلال)\b/i,
    category: 'club',
    title: 'Al-Hilal SFC',
    titleAr: 'نادي الهلال',
    description: 'Riyadh championship football club aesthetic',
    colors: ['#0052A5', '#FFFFFF', '#38BDF8'],
    traits: ['Royal Blue Wave', 'Stadium Tifo', 'Night Derby', 'Crescent Motifs'],
    suggestedFeatures: ['Ultra Crowd Chant', 'Blue Tifo Banners', 'Rivalry Derby AI', 'League Cup'],
    environment: {
      architecturalSilhouette: 'Modern enclosed Riyadh dome arena with pulsing blue facade',
      lightingMood: 'stadium_night',
      pbrTextures: ['turf_stripes', 'jersey_weave', 'brushed_metal'],
      signatureProps: ['Blue LED ring', 'Waving supporter flags', 'Digital scoreboard'],
      palette: ['#0052A5', '#FFFFFF', '#38BDF8'],
      assetPack: 'sports',
    },
  },
  {
    match: /\b(kingdom centre|kingdom tower|riyadh|برج المملكة|الرياض)\b/i,
    category: 'landmark',
    title: 'Riyadh Kingdom Centre',
    titleAr: 'برج المملكة بالرياض',
    description: 'Iconic parabolic skybridge skyscraper overlooking Riyadh skyline',
    colors: ['#0EA5E9', '#1E293B', '#F59E0B'],
    traits: ['Parabolic Arch', 'Skybridge Deck', 'Desert Skyline', 'Glass Facade'],
    suggestedFeatures: ['Neon Highway Drift', 'Skybridge Flyby', 'Desert Dusk Lighting', 'Glass Reflections'],
    environment: {
      architecturalSilhouette: 'Tall tapered skyscraper crowned with a glowing inverted parabolic skybridge arch',
      lightingMood: 'desert_dusk',
      pbrTextures: ['brushed_metal', 'asphalt_road', 'neon_grid'],
      signatureProps: ['Skybridge observation deck', 'Boulevard palm lamps', 'Elevated highway ramps', 'Sandstone plaza'],
      palette: ['#0EA5E9', '#1E293B', '#F59E0B'],
      assetPack: 'vehicles',
    },
  },
  {
    match: /\b(burj khalifa|dubai|برج خليفة|دبي)\b/i,
    category: 'landmark',
    title: 'Burj Khalifa',
    titleAr: 'برج خليفة',
    description: 'Stepped Y-shaped supertall spire with illuminated fountain plaza',
    colors: ['#38BDF8', '#0F172A', '#E2E8F0'],
    traits: ['Stepped Spire', 'LED Facade', 'Fountain Lake', 'City Circuit'],
    suggestedFeatures: ['Skyscraper Drift Loop', 'Dynamic LED Reflections', 'Night Bloom', 'Speed Camera'],
    environment: {
      architecturalSilhouette: 'Stepped helical supertall glass tower rising from a reflective fountain basin',
      lightingMood: 'cyberpunk_neon',
      pbrTextures: ['brushed_metal', 'asphalt_road', 'neon_grid'],
      signatureProps: ['Water fountain arcs', 'Downtown bridge', 'Glowing spire beacons'],
      palette: ['#38BDF8', '#0F172A', '#E2E8F0'],
      assetPack: 'vehicles',
    },
  },
  {
    match: /\b(supercar|hypercar|ferrari|lamborghini|porsche|bugatti|سيارة خارقة|سباق)\b/i,
    category: 'vehicle',
    title: 'Apex Supercar',
    titleAr: 'سيارة خارقة رياضية',
    description: 'Low-slung aerodynamic mid-engine coupe with carbon aero package',
    colors: ['#EF4444', '#0F172A', '#FACC15'],
    traits: ['Carbon Aero Wing', 'Drift Suspension', 'Turbo Boost', 'Headlight Trail'],
    suggestedFeatures: ['Lateral Drift Physics', 'Nitro FOV Boost', 'Skid Particle Trails', 'Engine Audio Synth'],
    environment: {
      architecturalSilhouette: 'Coastal twilight hairpin circuit with steel guardrails and grandstands',
      lightingMood: 'golden_hour',
      pbrTextures: ['carbon_fiber', 'asphalt_road', 'brushed_metal'],
      signatureProps: ['Rumble curbs', 'Start/Finish gantry', 'Tire barriers', 'Speed traps'],
      palette: ['#EF4444', '#0F172A', '#FACC15'],
      assetPack: 'vehicles',
    },
  },
  {
    match: /\b(food delivery|delivery app|hungerstation|uber eats|doordash|توصيل طعام|طلبات)\b/i,
    category: 'app',
    title: 'Food Delivery Platform',
    titleAr: 'منصة توصيل الطعام',
    description: 'On-demand restaurant marketplace with live cart, courier tracking & approvals',
    colors: ['#F97316', '#0F172A', '#10B981'],
    traits: ['Multi-Role RBAC', 'Live Cart & Checkout', 'Order Pipeline', 'Courier Map'],
    suggestedFeatures: ['Restaurant Menu & Cart', 'Live Order Status Kanban', 'Promo Code Engine', 'Sales KPI PDF/Excel'],
    appBlueprint: {
      brandColors: ['#F97316', '#0F172A', '#10B981'],
      userRoles: ['Customer', 'Restaurant Owner', 'Courier', 'Admin'],
      mustHavePages: ['Discover & Restaurants', 'Menu & Cart Checkout', 'Live Order Tracking', 'Merchant Dashboard', 'Analytics & Payouts'],
      dataModels: ['Restaurant', 'MenuItem', 'Order', 'CourierDispatch', 'Review'],
      recommendedAtoms: ['authVaultAtom', 'dataStoreAtom', 'commerceAtom', 'analyticsAtom', 'socialLiveAtom', 'mediaDocAtom'],
      domain: 'marketplace',
    },
  },
  {
    match: /\b(clinic|booking app|salon|appointment|عيادة|حجز مواعيد)\b/i,
    category: 'app',
    title: 'Smart Booking & Clinic Suite',
    titleAr: 'نظام حجز العيادات والمواعيد',
    description: 'Multi-specialist appointment scheduling with reminders, billing & patient CRM',
    colors: ['#06B6D4', '#0F172A', '#10B981'],
    traits: ['Time-Slot Calendar', 'Conflict Prevention', 'Patient Records', 'Invoice PDF'],
    suggestedFeatures: ['Interactive Slot Picker', 'Automated Reminders', 'Reception Check-in Board', 'Payment Receipts'],
    appBlueprint: {
      brandColors: ['#06B6D4', '#0F172A', '#10B981'],
      userRoles: ['Patient', 'Specialist', 'Receptionist', 'Admin'],
      mustHavePages: ['Book Appointment', 'Calendar Schedule', 'Client Directory', 'Billing & Invoices', 'KPI Overview'],
      dataModels: ['Appointment', 'Specialist', 'PatientProfile', 'Service', 'Invoice'],
      recommendedAtoms: ['authVaultAtom', 'dataStoreAtom', 'bookingAtom', 'commerceAtom', 'analyticsAtom', 'aiWorkflowAtom'],
      domain: 'booking',
    },
  },
];

const CLIENT_REF_CACHE = new Map<string, { expiresAt: number; spec: ReferenceSpec }>();
const CLIENT_TTL_MS = 24 * 60 * 60 * 1000;

function pickPaletteFromText(text: string, mode: ReferenceMode): [string, string, string] {
  const lower = text.toLowerCase();
  if (/gold|desert|riyadh|arab|royal|amber|sand/.test(lower)) return ['#F59E0B', '#0F172A', '#0EA5E9'];
  if (/red|ferrari|fire|dragon|combat|action|mars/.test(lower)) return ['#EF4444', '#1E293B', '#FACC15'];
  if (/green|pitch|turf|football|soccer|eco|health/.test(lower)) return ['#10B981', '#0F172A', '#38BDF8'];
  if (/pink|neon|cyber|tokyo|synth|retro/.test(lower)) return ['#EC4899', '#0F172A', '#22D3EE'];
  if (/blue|hilal|ocean|sky|ice|paris|france|madrid/.test(lower)) return ['#3B82F6', '#FFFFFF', '#06B6D4'];
  return mode === 'app' ? ['#6366F1', '#0F172A', '#10B981'] : ['#06B6D4', '#0F172A', '#F59E0B'];
}

function inferCategory(text: string, mode: ReferenceMode): ReferenceCategory {
  if (mode === 'app') return 'app';
  const l = text.toLowerCase();
  if (/player|footballer|athlete|striker|singer|hero|warrior|driver|mbapp|messi|ronaldo|لاعب|شخصية/.test(l)) return 'character';
  if (/tower|centre|center|stadium|arena|city|bridge|temple|pyramid|castle|landmark|برج|مدينة|ملعب/.test(l)) return 'landmark';
  if (/car|supercar|truck|bike|jet|plane|ship|tank|mech|vehicle|سيارة|طائرة|سباق/.test(l)) return 'vehicle';
  if (/club|team|fc|united|hilal|nassr|madrid|barcelona|نادي|فريق/.test(l)) return 'club';
  return 'concept';
}

function inferAssetPack(text: string, cat: ReferenceCategory): 'sports' | 'vehicles' | 'action' | 'arcade' {
  const l = text.toLowerCase();
  if (cat === 'club' || /football|soccer|basketball|tennis|stadium|striker|goal|ball|كرة|ملعب|قدم/.test(l)) return 'sports';
  if (cat === 'vehicle' || /car|race|drift|highway|jet|flight|supercar|سباق|سيارة/.test(l)) return 'vehicles';
  if (/shoot|combat|battle|ninja|sword|zombie|arena|boss|قتال|أكشن|حرب/.test(l)) return 'action';
  return 'arcade';
}

export function detectEntityCandidate(prompt: string): string | null {
  const raw = String(prompt || '').trim();
  if (!raw || raw.length < 3) return null;

  // 1) Immediate curated entity match
  for (const seed of CURATED_SEEDS) {
    const m = raw.match(seed.match);
    if (m) return seed.title;
  }

  // 2) Quoted name/concept: e.g. Build a game about "Eiffel Tower"
  const quoted = raw.match(/["'«»]([^"'«»]{2,48})["'«»]/);
  if (quoted?.[1]) return quoted[1].trim();

  // 3) "featuring X", "inspired by X", "about X", "in X", "for X"
  const trigger = raw.match(
    /(?:featuring|inspired by|starring|set in|based on|like|about|في|مستوحى من|عن|مثل)\s+([A-Z\u0600-\u06FF][\w\u0600-\u06FF\s'-]{2,36})/i
  );
  if (trigger?.[1]) {
    return trigger[1].split(/[,.!?;\n(]/)[0].trim().slice(0, 48);
  }

  // 4) Proper capitalized phrase (e.g. "Riyadh Kingdom Centre" or "Tokyo Drift")
  const proper = raw.match(/\b([A-Z][a-zA-Z0-9'-]+(?:\s+[A-Z][a-zA-Z0-9'-]+){0,2})\b/);
  if (proper?.[1] && !/^(Build|Create|Make|Design|Generate|Game|App|AAA|The|With|And|For|New)$/i.test(proper[1])) {
    return proper[1].trim();
  }

  // 5) Short standalone search query (<= 4 words)
  if (raw.split(/\s+/).length <= 4) {
    return raw.slice(0, 48);
  }
  return null;
}

function buildSpecFromData(
  query: string,
  mode: ReferenceMode,
  apiData: ReferenceSearchApiResponse | null
): ReferenceSpec {
  const combined = `${query} ${apiData?.summary?.title || ''} ${apiData?.summary?.description || ''} ${apiData?.summary?.extract || ''}`;
  const seed = CURATED_SEEDS.find(s => s.match.test(combined));
  const category = seed?.category || inferCategory(combined, mode);
  const colors = seed?.colors || pickPaletteFromText(combined, mode);
  const title = apiData?.summary?.title || seed?.title || query;
  const description =
    apiData?.summary?.description ||
    apiData?.wikidata?.[0]?.description ||
    seed?.description ||
    (mode === 'app' ? 'Structured web application concept blueprint' : 'Interactive 3D game reference blueprint');
  const summary =
    apiData?.summary?.extract ||
    seed?.description ||
    `Stylized ${category} blueprint inspired by "${title}" wired to ${mode === 'app' ? 'EnterpriseAppKernel' : 'StudioKernel'}.`;

  const assetPack = seed?.environment?.assetPack || inferAssetPack(combined, category);

  const character: ReferenceCharacterSpec | undefined =
    seed?.character ||
    (mode === 'game' && (category === 'character' || category === 'club')
      ? {
          stylizedName: `${title.split(/\s+/)[0]} Hero`,
          bodyBuild: 'athletic',
          hairstyleOrHeadgear: 'Stylized sport silhouette',
          primaryColor: colors[0],
          secondaryColor: colors[1],
          accentColor: colors[2],
          bootColor: colors[2],
          jerseyNumber: 10,
          signatureEmote: 'celebrate',
          inspirationNote: `Original stylized 3D character inspired by ${title}.`,
        }
      : undefined);

  const environment: ReferenceEnvironmentSpec | undefined =
    seed?.environment ||
    (mode === 'game'
      ? {
          architecturalSilhouette:
            category === 'landmark'
              ? `Stylized skyline centerpiece inspired by ${title}`
              : category === 'vehicle'
              ? `High-speed circuit crafted for ${title}`
              : `Themed 3D arena inspired by ${title}`,
          lightingMood: /night|neon|cyber|stadium|ليل/.test(combined.toLowerCase()) ? 'stadium_night' : 'golden_hour',
          pbrTextures:
            assetPack === 'sports'
              ? ['turf_stripes', 'jersey_weave', 'brushed_metal']
              : assetPack === 'vehicles'
              ? ['asphalt_road', 'carbon_fiber', 'brushed_metal']
              : ['stone_brick', 'brushed_metal', 'neon_grid'],
          signatureProps: ['Lighting rigs', 'Animated banners', 'Boundary landmarks'],
          palette: colors,
          assetPack,
        }
      : undefined);

  const appBlueprint: ReferenceAppSpec | undefined =
    seed?.appBlueprint ||
    (mode === 'app'
      ? {
          brandColors: colors,
          userRoles: ['Admin', 'Staff', 'Customer'],
          mustHavePages: ['Overview Dashboard', 'Core Catalog / Records', 'Orders / Bookings', 'Live Team Chat', 'Analytics & Exports'],
          dataModels: ['Workspace', 'RecordItem', 'Transaction', 'UserRole', 'ActivityLog'],
          recommendedAtoms: ['authVaultAtom', 'dataStoreAtom', 'commerceAtom', 'analyticsAtom', 'aiWorkflowAtom', 'socialLiveAtom'],
          domain: /food|shop|store|market|ecommerce|توصيل|متجر/.test(combined.toLowerCase())
            ? 'marketplace'
            : /book|clinic|salon|hotel|حجز|عيادة/.test(combined.toLowerCase())
            ? 'booking'
            : 'saas',
        }
      : undefined);

  const commonsCredit = apiData?.commons?.[0]
    ? `${apiData.commons[0].title}${apiData.commons[0].license ? ` (${apiData.commons[0].license})` : ''}`
    : undefined;

  return {
    id: `ref_${title.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '_').replace(/^_|_$/g, '').slice(0, 40)}`,
    query,
    title,
    titleAr: seed?.titleAr,
    category,
    mode,
    summary,
    description,
    sources: apiData?.sources && apiData.sources.length ? apiData.sources : ['curated-blueprint'],
    cached: Boolean(apiData?.cached),
    cacheLayer: apiData?.cacheLayer || 'local',
    latencyMs: Number(apiData?.latencyMs ?? 0),
    thumbnail: apiData?.summary?.thumbnail,
    commonsCredit,
    colors,
    traits:
      seed?.traits ||
      (mode === 'app'
        ? (appBlueprint?.userRoles || []).slice(0, 4)
        : [category.toUpperCase(), `${assetPack.toUpperCase()} PACK`, environment?.lightingMood || 'stadium_night']),
    suggestedFeatures:
      seed?.suggestedFeatures ||
      (mode === 'app'
        ? (appBlueprint?.mustHavePages || []).slice(0, 4)
        : ['Stylized PBR Materials', 'Dynamic Action Camera', 'Adaptive Crowd Audio', 'Mobile Ready HUD']),
    character,
    environment,
    appBlueprint,
    generatedAt: new Date().toISOString(),
  };
}

export async function searchReference(
  query: string,
  opts?: { mode?: ReferenceMode; lang?: 'en' | 'ar' }
): Promise<ReferenceSpec> {
  const clean = String(query || '').trim().slice(0, 120);
  const mode: ReferenceMode = opts?.mode === 'app' ? 'app' : 'game';
  const lang: 'en' | 'ar' = opts?.lang === 'ar' || /[\u0600-\u06FF]/.test(clean) ? 'ar' : 'en';
  const cacheKey = `${lang}:${mode}:${clean.toLowerCase()}`;

  const mem = CLIENT_REF_CACHE.get(cacheKey);
  if (mem && mem.expiresAt > Date.now()) {
    return { ...mem.spec, cached: true, cacheLayer: 'memory', latencyMs: 1 };
  }

  let apiData: ReferenceSearchApiResponse | null = null;
  if (typeof fetch === 'function' && typeof window !== 'undefined' && /^https?:/i.test(window.location?.origin || '')) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const qs = new URLSearchParams({ q: clean, mode, lang });
      const res = await fetch(`/api/reference-search?${qs.toString()}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: ctrl.signal,
      });
      if (res.ok) {
        apiData = (await res.json()) as ReferenceSearchApiResponse;
      }
    } catch {
      apiData = null;
    } finally {
      clearTimeout(timer);
    }
  }

  const spec = buildSpecFromData(clean, mode, apiData);
  CLIENT_REF_CACHE.set(cacheKey, { expiresAt: Date.now() + CLIENT_TTL_MS, spec });
  return spec;
}

export async function analyzePrompt(
  prompt: string,
  opts?: { mode?: ReferenceMode; lang?: 'en' | 'ar' }
): Promise<ReferenceSpec | null> {
  const candidate = detectEntityCandidate(prompt);
  if (!candidate) return null;
  try {
    return await searchReference(candidate, opts);
  } catch {
    return buildSpecFromData(candidate, opts?.mode || 'game', null);
  }
}

export function buildSkinFromReference(spec: ReferenceSpec | null | undefined) {
  if (!spec?.character) return null;
  const c = spec.character;
  return {
    name: c.stylizedName,
    primaryColor: c.primaryColor,
    secondaryColor: c.secondaryColor,
    accentColor: c.accentColor,
    bootColor: c.bootColor,
    jerseyNumber: c.jerseyNumber,
    number: c.jerseyNumber,
    hairStyle: c.hairstyleOrHeadgear,
    bodyBuild: c.bodyBuild,
    signatureEmote: c.signatureEmote,
    sourceReference: spec.title,
  };
}

export function formatPromptInjection(spec: ReferenceSpec | null | undefined, mode: ReferenceMode): string {
  if (!spec) return '';
  if (mode === 'app' && spec.appBlueprint) {
    return [
      `REFERENCE_SPEC (${spec.title}):`,
      `- Summary: ${spec.description}`,
      `- Brand Palette: ${spec.appBlueprint.brandColors.join(', ')}`,
      `- Roles: ${spec.appBlueprint.userRoles.join(', ')}`,
      `- Must-Have Pages: ${spec.appBlueprint.mustHavePages.join(', ')}`,
      `- Data Models: ${spec.appBlueprint.dataModels.join(', ')}`,
      `- Recommended App Atoms: ${spec.appBlueprint.recommendedAtoms.join(', ')}`,
    ].join('\n');
  }
  const lines = [
    `REFERENCE_SPEC (${spec.title} — ${spec.category}):`,
    `- Summary: ${spec.description}`,
    `- Color Palette: ${spec.colors.join(', ')}`,
  ];
  if (spec.character) {
    lines.push(
      `- Original Stylized Character (inspired by ref): ${spec.character.stylizedName}, build=${spec.character.bodyBuild}, kit=${spec.character.primaryColor}/${spec.character.secondaryColor}/${spec.character.accentColor}, boots=${spec.character.bootColor}, #${spec.character.jerseyNumber}, hair="${spec.character.hairstyleOrHeadgear}", emote=${spec.character.signatureEmote}.`
    );
  }
  if (spec.environment) {
    lines.push(
      `- Environment: ${spec.environment.architecturalSilhouette}, lighting=${spec.environment.lightingMood}, pbr=${spec.environment.pbrTextures.join(',')}, props=${spec.environment.signatureProps.join(', ')}, assetPack="${spec.environment.assetPack}".`
    );
  }
  return lines.join('\n');
}

export function buildPromptFromReference(
  spec: ReferenceSpec,
  mode: ReferenceMode,
  lang: 'en' | 'ar' = 'en'
): string {
  if (mode === 'app') {
    if (lang === 'ar') {
      return `ابنِ تطبيق ويب متكامل مستوحى من "${spec.titleAr || spec.title}" (${spec.description}) مع ألوان ${spec.colors.join(' / ')}، وأدوار المستخدمين (${(spec.appBlueprint?.userRoles || []).join('، ')})، وصفحات (${(spec.appBlueprint?.mustHavePages || []).join('، ')}).`;
    }
    return `Build a complete web app inspired by "${spec.title}" (${spec.description}) with brand palette ${spec.colors.join(' / ')}, user roles (${(spec.appBlueprint?.userRoles || []).join(', ')}), and pages (${(spec.appBlueprint?.mustHavePages || []).join(', ')}).`;
  }
  if (lang === 'ar') {
    const extra = spec.character
      ? ` مع شخصية ثلاثية الأبعاد مبتكرة ومستوحاة بأسلوب أصلي (#${spec.character.jerseyNumber} واحتفال ${spec.character.signatureEmote})`
      : '';
    return `ابنِ لعبة 3D مذهلة مستوحاة من "${spec.titleAr || spec.title}" (${spec.description})${extra} مع ألوان ${spec.colors.join(' / ')} وإضاءة سينمائية وتأثيرات PBR.`;
  }
  const extra = spec.character
    ? ` featuring an original stylized 3D character (#${spec.character.jerseyNumber}, ${spec.character.bodyBuild} build, ${spec.character.signatureEmote} celebration emote)`
    : spec.environment
    ? ` set around ${spec.environment.architecturalSilhouette}`
    : '';
  return `Build a rich 3D game inspired by "${spec.title}" (${spec.description})${extra} with palette ${spec.colors.join(' / ')}, PBR textures, and dramatic lighting.`;
}

export const ReferenceSearchEngine = {
  search: searchReference,
  analyzePrompt,
  detectEntityCandidate,
  buildSkinFromReference,
  formatPromptInjection,
  buildPromptFromReference,
  clearCache: () => CLIENT_REF_CACHE.clear(),
};

if (typeof window !== 'undefined') {
  (window as unknown as { ReferenceSearchEngine?: typeof ReferenceSearchEngine }).ReferenceSearchEngine =
    ReferenceSearchEngine;
}
