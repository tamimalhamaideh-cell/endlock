/**
 * blueprintHelper.ts
 * Smart "What To Write" Blueprint Helper (0 AI Tokens, <2ms)
 * Deterministically analyzes EN, AR, and multi-language prompts + ReferenceSearchEngine specs
 * into a structured CodeBlueprint.json for CodeForgeEngine.
 */

import type { ReferenceSpec } from './referenceSearchEngine';
import { detectPromptLocale } from './universalLocaleEngine';

export type GameArchetypeId =
  | 'open-world-chase'
  | 'football-11v11'
  | 'boss-arena'
  | 'battle-royale'
  | 'runner-parkour';

export type AppArchetypeId =
  | 'ecommerce-ksa-vat'
  | 'marketplace-multi-vendor'
  | 'booking-saas'
  | 'crm-analytics';

export type BlueprintArchetypeId = GameArchetypeId | AppArchetypeId;

export interface CodeBlueprintEntitySpec {
  id: string;
  role: 'player' | 'rival' | 'npc' | 'vehicle' | 'boss' | 'ball' | 'pickup' | 'structure' | 'zone';
  count: number;
  skinPreset: string;
  colorHex: string;
}

export interface CodeBlueprintUiPage {
  path: string;
  label: string;
  labelAr: string;
  roles: string[];
  widgets: string[];
}

export interface CodeBlueprintAutomationRule {
  trigger: string;
  action: string;
  threshold?: number;
}

export interface CodeBlueprint {
  version: '1.0';
  mode: 'game' | 'app';
  archetype: BlueprintArchetypeId;
  archetypeLabel: string;
  title: string;
  tagline: string;
  locale: string;
  rtl: boolean;
  accentColor: string;
  currency: string;
  vatRate: number;
  assetPack: 'sports' | 'vehicles' | 'action' | 'arcade';
  mapArchitecture: {
    biome: string;
    arenaSize: number;
    layout: string;
    weather: 'clear' | 'night-neon' | 'sunset' | 'rain';
  };
  mechanics: string[];
  characterSkins: {
    primary: string;
    accent: string;
    kitStyle: string;
  };
  winConditions: {
    type: 'score-target' | 'match-timer' | 'boss-defeat' | 'survival-zone' | 'distance-coins';
    targetScore: number;
    durationSec: number;
  };
  entities: CodeBlueprintEntitySpec[];
  uiPages: CodeBlueprintUiPage[];
  roles: string[];
  automationRules: CodeBlueprintAutomationRule[];
  referenceSummary?: string;
  sourcePrompt: string;
  latencyMs: number;
}

export interface BlueprintAnalyzeOptions {
  mode?: 'game' | 'app';
  referenceSpec?: ReferenceSpec | null;
}

const GAME_ARCHETYPE_PATTERNS: Array<{
  archetype: GameArchetypeId;
  label: string;
  assetPack: CodeBlueprint['assetPack'];
  biome: string;
  layout: string;
  weather: CodeBlueprint['mapArchitecture']['weather'];
  accent: string;
  re: RegExp;
}> = [
  {
    archetype: 'football-11v11',
    label: '11v11 Football & Goalkeeper AI',
    assetPack: 'sports',
    biome: 'stadium',
    layout: 'Floodlit regulation pitch with dual netted goals, spectator bowl & corner pylons',
    weather: 'night-neon',
    accent: '#10b981',
    re: /football|soccer|futsal|fifa|pitch|stadium|striker|goalkeeper|penalty|cup|match|goal|كرة\s*القدم|كرة|ملعب|مباراة|حارس|هدف|تسلل|ركلة|بطولة/i,
  },
  {
    archetype: 'open-world-chase',
    label: 'Open-World Driving & Police Chase',
    assetPack: 'vehicles',
    biome: 'neon_city',
    layout: 'Grid avenue city blocks with skyscrapers, turbo ramps, traffic checkpoints & patrol lanes',
    weather: 'night-neon',
    accent: '#38bdf8',
    re: /car|drive|driving|drift|race|racing|chase|police|gta|city|street|highway|taxi|patrol|truck|motor|سيارة|سيارات|قيادة|تفحيط|سباق|مطاردة|شرطة|مدينة|شارع|عالم\s*مفتوح/i,
  },
  {
    archetype: 'boss-arena',
    label: 'Boss Arena Combat & Dodge-Roll',
    assetPack: 'action',
    biome: 'alpine',
    layout: 'Ancient monolith citadel ring with obsidian cover pillars, shockwave altar & rune crystals',
    weather: 'sunset',
    accent: '#f59e0b',
    re: /boss|souls|elden|sword|knight|rpg|dungeon|combat|melee|dodge|dragon|monster|arena\s*fight|زعيم|قتال|سيف|فارس|مغامرة|ساحة\s*معركة|تنين|وحش|تفادي|دحرجة/i,
  },
  {
    archetype: 'battle-royale',
    label: 'Battle Royale Shrinking Zone',
    assetPack: 'action',
    biome: 'desert',
    layout: 'Island tactical compound with closing plasma storm ring, loot crates & watchtowers',
    weather: 'sunset',
    accent: '#f43f5e',
    re: /battle\s*royale|royale|fortnite|pubg|zone|storm|shooter|fps|tps|sniper|rifle|squad|island|loot|باتل\s*رويال|تصويب|قناص|سلاح|زون|عاصفة|جزيرة|ناجي|حرب/i,
  },
  {
    archetype: 'runner-parkour',
    label: 'Endless Runner / Parkour',
    assetPack: 'arcade',
    biome: 'neon_city',
    layout: 'Elevated skyway Rooftop lanes with hurdles, boost pads, sliding laser gates & floating orbs',
    weather: 'clear',
    accent: '#8b5cf6',
    re: /runner|endless|parkour|subway|temple|jump|hurdle|obstacle|platformer|obby|dash|sprint|جري|باركور|قفز|عقبات|منصات|عداء|تخطي/i,
  },
];

const APP_ARCHETYPE_PATTERNS: Array<{
  archetype: AppArchetypeId;
  label: string;
  accent: string;
  re: RegExp;
}> = [
  {
    archetype: 'marketplace-multi-vendor',
    label: 'Multi-Vendor Marketplace',
    accent: '#8b5cf6',
    re: /multi[-\s]*vendor|marketplace|vendor|seller|escrow|commission|split\s*payout|storefront\s*network|سوق\s*متعدد|متعدد\s*البائعين|بائعين|عمولة|تجار|منصة\s*تجار/i,
  },
  {
    archetype: 'booking-saas',
    label: 'Clinic / Padel Booking SaaS',
    accent: '#0ea5e9',
    re: /book|booking|appointment|clinic|patient|doctor|dental|padel|court|tennis|salon|spa|slot|reservation|schedule|حجز|مواعيد|عيادة|طبيب|مريض|بادل|ملعب|صالون|حجوزات|جدول/i,
  },
  {
    archetype: 'crm-analytics',
    label: 'CRM & Analytics Dashboard',
    accent: '#6366f1',
    re: /crm|pipeline|deal|lead|analytics|dashboard|kpi|revenue|finance|ledger|report|hr|inventory|kanban|مبيعات|تحليلات|لوحة\s*تحكم|عملاء|صفقات|إيرادات|مالية|تقارير|إدارة/i,
  },
  {
    archetype: 'ecommerce-ksa-vat',
    label: 'E-Commerce & 15% KSA VAT Checkout',
    accent: '#10b981',
    re: /shop|store|e-?commerce|cart|checkout|vat|zatca|mada|apple\s*pay|catalog|product|order|retail|fashion|coffee|perfume|متجر|تسوق|سلة|دفع|ضريبة|فاتورة|منتجات|طلبات|عطور|قهوة|ملابس/i,
  },
];

const SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/;

function extractCleanTitle(prompt: string, fallback: string, isAr: boolean): string {
  const raw = String(prompt || '').trim();
  if (!raw) return fallback;
  const cleaned = raw
    .replace(/^(?:build|create|make|design|generate|develop|abuild|صمم|اصنع|ابني|أنشئ|اعمل)\s+(?:a|an|the|me|us|لي|لنا)?\s*/i, '')
    .split(/[.!?\n]/)[0]
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length >= 3 && cleaned.length <= 44) {
    return isAr ? cleaned : cleaned.replace(/\b\w/g, c => c.toUpperCase());
  }
  if (cleaned.length > 44) {
    return cleaned.slice(0, 42).trim();
  }
  return fallback;
}

function detectCurrency(prompt: string): string {
  const q = String(prompt || '').toLowerCase();
  if (/sar|riyal|saudi|ksa|zatca|mada|stc\s*pay|ريال|السعودية|سعودي|مدى|ضريبة/.test(q)) return 'SAR';
  if (/aed|dirham|dubai|uae|درهم|الإمارات|دبي/.test(q)) return 'AED';
  if (/egp|جنيه|مصر/.test(q)) return 'EGP';
  if (/eur|euro|يورو/.test(q)) return 'EUR';
  if (/gbp|pound|جنيه\s*إسترليني/.test(q)) return 'GBP';
  return 'SAR';
}

function detectGameArchetype(prompt: string, refSpec?: ReferenceSpec | null) {
  const haystack = `${prompt} ${refSpec?.title || ''} ${refSpec?.summary || ''} ${(refSpec?.traits || []).join(' ')}`.toLowerCase();
  for (const entry of GAME_ARCHETYPE_PATTERNS) {
    if (entry.re.test(haystack)) {
      return entry;
    }
  }
  return GAME_ARCHETYPE_PATTERNS[0];
}

function detectAppArchetype(prompt: string, refSpec?: ReferenceSpec | null) {
  const haystack = `${prompt} ${refSpec?.title || ''} ${refSpec?.summary || ''} ${(refSpec?.traits || []).join(' ')}`.toLowerCase();
  for (const entry of APP_ARCHETYPE_PATTERNS) {
    if (entry.re.test(haystack)) {
      return entry;
    }
  }
  return APP_ARCHETYPE_PATTERNS[3]; // ecommerce-ksa-vat default
}

function buildGameEntities(archetype: GameArchetypeId, accent: string): CodeBlueprintEntitySpec[] {
  switch (archetype) {
    case 'football-11v11':
      return [
        { id: 'player_striker', role: 'player', count: 1, skinPreset: 'captain_jersey', colorHex: accent },
        { id: 'home_squad', role: 'npc', count: 10, skinPreset: 'home_jersey', colorHex: accent },
        { id: 'away_squad', role: 'rival', count: 10, skinPreset: 'away_jersey', colorHex: '#ef4444' },
        { id: 'away_goalkeeper', role: 'boss', count: 1, skinPreset: 'keeper_kit', colorHex: '#f59e0b' },
        { id: 'match_ball', role: 'ball', count: 1, skinPreset: 'pentagon_pro', colorHex: '#f8fafc' },
        { id: 'goal_nets', role: 'structure', count: 2, skinPreset: 'steel_post_net', colorHex: '#e2e8f0' },
        { id: 'floodlights', role: 'structure', count: 4, skinPreset: 'stadium_tower', colorHex: '#94a3b8' },
      ];
    case 'open-world-chase':
      return [
        { id: 'player_hypercar', role: 'vehicle', count: 1, skinPreset: 'carbon_coupe', colorHex: accent },
        { id: 'police_interceptors', role: 'rival', count: 5, skinPreset: 'patrol_cruiser', colorHex: '#2563eb' },
        { id: 'city_skyscrapers', role: 'structure', count: 12, skinPreset: 'glass_facade', colorHex: '#334155' },
        { id: 'nitro_beacons', role: 'pickup', count: 8, skinPreset: 'plasma_orb', colorHex: '#22d3ee' },
        { id: 'turbo_ramps', role: 'structure', count: 4, skinPreset: 'neon_ramp', colorHex: '#f59e0b' },
      ];
    case 'boss-arena':
      return [
        { id: 'player_knight', role: 'player', count: 1, skinPreset: 'vanguard_plate', colorHex: accent },
        { id: 'colossus_boss', role: 'boss', count: 1, skinPreset: 'obsidian_titan', colorHex: '#dc2626' },
        { id: 'arena_minions', role: 'rival', count: 4, skinPreset: 'shadow_stalker', colorHex: '#7c3aed' },
        { id: 'cover_pillars', role: 'structure', count: 8, skinPreset: 'carved_monolith', colorHex: '#475569' },
        { id: 'mana_relics', role: 'pickup', count: 6, skinPreset: 'golden_rune', colorHex: '#fbbf24' },
      ];
    case 'battle-royale':
      return [
        { id: 'player_operative', role: 'player', count: 1, skinPreset: 'tactical_recon', colorHex: accent },
        { id: 'rival_survivors', role: 'rival', count: 8, skinPreset: 'spec_ops', colorHex: '#ef4444' },
        { id: 'loot_supply_crates', role: 'pickup', count: 10, skinPreset: 'supply_drop', colorHex: '#f59e0b' },
        { id: 'tactical_structures', role: 'structure', count: 8, skinPreset: 'cover_bunker', colorHex: '#334155' },
        { id: 'shrinking_storm_ring', role: 'zone', count: 1, skinPreset: 'plasma_barrier', colorHex: '#a855f7' },
      ];
    case 'runner-parkour':
      return [
        { id: 'player_runner', role: 'player', count: 1, skinPreset: 'cyber_sprinter', colorHex: accent },
        { id: 'rival_pacers', role: 'rival', count: 3, skinPreset: 'neon_ghost', colorHex: '#ec4899' },
        { id: 'skyway_hurdles', role: 'structure', count: 10, skinPreset: 'laser_barrier', colorHex: '#ef4444' },
        { id: 'energy_coins', role: 'pickup', count: 12, skinPreset: 'photon_coin', colorHex: '#fbbf24' },
        { id: 'launch_pads', role: 'structure', count: 4, skinPreset: 'grav_pad', colorHex: '#22d3ee' },
      ];
  }
}

function buildGameMechanics(archetype: GameArchetypeId): string[] {
  switch (archetype) {
    case 'football-11v11':
      return [
        '11v11 full squad formations with tactical passing lanes',
        'Goalkeeper predictive dive & shot-blocking AI',
        'Magnus-curve power shot, through-pass & sprint stamina',
        'Slow-motion goal replay + 3D stadium crowd roar',
      ];
    case 'open-world-chase':
      return [
        'Spring-damper drift physics, handbrake slip & nitro boost',
        'Multi-unit police interceptor pursuit with flanking RVO',
        'Dynamic sirens, chase heat level & checkpoint time bonuses',
        'Destructible props & rooftop jump ramps',
      ];
    case 'boss-arena':
      return [
        'I-frame dodge roll (120ms input buffer + coyote grace)',
        'Multi-phase boss attack telegraphs & shockwave rings',
        'Combo light/heavy strikes with 40ms hit-stop & spark burst',
        'Relic heal shrines & stagger break finisher',
      ];
    case 'battle-royale':
      return [
        'Shrinking storm plasma zone dealing out-of-bounds pressure',
        'Tactical supply crate shields & rapid-fire energy blasts',
        'Smart bot flanking, cover seeking & last-survivor win state',
        'Minimap radar pings & elimination feed popups',
      ];
    case 'runner-parkour':
      return [
        'High-speed forward parkour momentum across multi-lane skyways',
        'Coyote-time jump, double jump & slide dash over laser barriers',
        'Velocity-scaled FOV & combo coin multiplier streaks',
        'Jump pad boosts & rival pace ghosts',
      ];
  }
}

function buildAppPages(archetype: AppArchetypeId): CodeBlueprintUiPage[] {
  switch (archetype) {
    case 'ecommerce-ksa-vat':
      return [
        { path: '/overview', label: 'Storefront & KPIs', labelAr: 'المتجر والمؤشرات', roles: ['customer', 'staff', 'admin', 'owner'], widgets: ['RevenueSummary', 'TopCatalog', 'PromoBanner'] },
        { path: '/records', label: 'Catalog & Cart', labelAr: 'المنتجات والسلة', roles: ['customer', 'staff', 'admin', 'owner'], widgets: ['SearchFilter', 'VirtualProductGrid', 'CartDrawer'] },
        { path: '/payments', label: '15% VAT & ZATCA Checkout', labelAr: 'الدفع وضريبة 15%', roles: ['customer', 'staff', 'admin', 'owner'], widgets: ['MadaApplePayCheckout', 'Vat15Ledger', 'ZatcaQrInvoice'] },
        { path: '/workflows', label: 'Fulfillment FSM', labelAr: 'تتبع الطلبات والأتمتة', roles: ['staff', 'admin', 'owner'], widgets: ['OrderStatusFSM', 'LoyaltyAutomation'] },
        { path: '/security', label: 'RBAC & Audit Trail', labelAr: 'الصلاحيات وسجل التدقيق', roles: ['admin', 'owner'], widgets: ['RoleGuard', 'TamperVaultAudit'] },
      ];
    case 'marketplace-multi-vendor':
      return [
        { path: '/overview', label: 'Marketplace Pulse', labelAr: 'نبض السوق', roles: ['customer', 'staff', 'admin', 'owner'], widgets: ['GmvTicker', 'VendorSpotlight', 'EscrowVolume'] },
        { path: '/records', label: 'Vendor Stores & SKUs', labelAr: 'المتاجر والمنتجات', roles: ['customer', 'staff', 'admin', 'owner'], widgets: ['VendorDirectory', 'SkuCatalog'] },
        { path: '/payments', label: 'Escrow & Split Payouts', labelAr: 'الضمان المالي والعمولات', roles: ['customer', 'staff', 'admin', 'owner'], widgets: ['EscrowRelease', 'CommissionCalculator', 'Vat15Invoice'] },
        { path: '/workflows', label: 'Dispute & Fulfillment', labelAr: 'الشحن والنزاعات', roles: ['staff', 'admin', 'owner'], widgets: ['SellerApprovalQueue', 'AutomationLog'] },
        { path: '/security', label: 'Merchant Verification', labelAr: 'التحقق والأمان', roles: ['admin', 'owner'], widgets: ['MerchantRBAC', 'HashChainAudit'] },
      ];
    case 'booking-saas':
      return [
        { path: '/overview', label: 'Schedule & Utilization', labelAr: 'الجدول والإشغال', roles: ['customer', 'staff', 'admin', 'owner'], widgets: ['DailySlotOccupancy', 'UpcomingBookings'] },
        { path: '/records', label: 'Courts / Specialists', labelAr: 'الملاعب والعيادات', roles: ['customer', 'staff', 'admin', 'owner'], widgets: ['ConflictFreeSlotPicker', 'ResourceDirectory'] },
        { path: '/payments', label: 'Deposits & Invoices', labelAr: 'العربون والفواتير', roles: ['customer', 'staff', 'admin', 'owner'], widgets: ['DepositCheckout', 'CancellationRefund'] },
        { path: '/workflows', label: 'Reminders & Check-In', labelAr: 'التنبيهات وتسجيل الحضور', roles: ['staff', 'admin', 'owner'], widgets: ['BookingConfirmationLink', 'StatusTransition'] },
        { path: '/security', label: 'Privacy & Role Access', labelAr: 'الخصوصية والصلاحيات', roles: ['admin', 'owner'], widgets: ['PiiMaskingGuard', 'AuditTrail'] },
      ];
    case 'crm-analytics':
      return [
        { path: '/overview', label: 'Executive Pipeline', labelAr: 'الملخص التنفيذي', roles: ['staff', 'admin', 'owner'], widgets: ['ForecastLinearKPI', 'StageConversionChart'] },
        { path: '/records', label: 'Accounts & Deals', labelAr: 'العملاء والصفقات', roles: ['staff', 'admin', 'owner'], widgets: ['VirtualizedDealTable', 'OwnerFilter'] },
        { path: '/payments', label: 'Quotes & Invoices', labelAr: 'العروض والفوترة', roles: ['staff', 'admin', 'owner'], widgets: ['LedgerMathSummary', 'CsvBomExport'] },
        { path: '/workflows', label: 'Playbooks & SLA', labelAr: 'قواعد المتابعة الآلية', roles: ['staff', 'admin', 'owner'], widgets: ['DealStageFSM', 'FollowUpAutomation'] },
        { path: '/security', label: 'Governance & Audit', labelAr: 'الحوكمة والتدقيق', roles: ['admin', 'owner'], widgets: ['RBACMatrix', 'SignedLedgerCheck'] },
      ];
  }
}

function buildAppAutomations(archetype: AppArchetypeId): CodeBlueprintAutomationRule[] {
  switch (archetype) {
    case 'ecommerce-ksa-vat':
      return [
        { trigger: 'onOrderPaid', action: 'transition_fsm_paid_and_award_loyalty' },
        { trigger: 'onStockBelow', threshold: 5, action: 'notify_admin_restock' },
        { trigger: 'onInvoiceGenerated', action: 'attach_zatca_tlv_qr' },
      ];
    case 'marketplace-multi-vendor':
      return [
        { trigger: 'onOrderPaid', action: 'hold_escrow_and_split_commission_85_15' },
        { trigger: 'onShipmentDelivered', action: 'release_vendor_payout' },
        { trigger: 'onStockBelow', threshold: 4, action: 'pause_listing_and_alert_vendor' },
      ];
    case 'booking-saas':
      return [
        { trigger: 'onBookingConfirmed', action: 'generate_confirmation_link_and_calendar_lock' },
        { trigger: 'onOrderPaid', action: 'mark_slot_confirmed_and_issue_receipt' },
        { trigger: 'onSlotConflict', action: 'block_double_booking' },
      ];
    case 'crm-analytics':
      return [
        { trigger: 'onDealWon', action: 'create_invoice_ledger_and_log_audit' },
        { trigger: 'onStageStalled', threshold: 7, action: 'flag_executive_follow_up' },
        { trigger: 'onRoleChange', action: 'append_tamper_evident_hash' },
      ];
  }
}

export const BlueprintHelper = {
  analyze(prompt: string, options?: BlueprintAnalyzeOptions): CodeBlueprint {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rawPrompt = String(prompt || '').trim();
    const mode: 'game' | 'app' = options?.mode === 'app' ? 'app' : 'game';
    const refSpec = options?.referenceSpec ?? null;

    const detected = detectPromptLocale(rawPrompt);
    const rtl = detected.meta?.dir === 'rtl' || /[\u0600-\u06FF]/.test(rawPrompt);
    const locale = detected.code || (rtl ? 'ar' : 'en');
    const isAr = locale === 'ar' || rtl;
    const currency = detectCurrency(rawPrompt);

    if (mode === 'game') {
      const match = detectGameArchetype(rawPrompt, refSpec);
      const refHex = refSpec?.colors?.[0] && SAFE_HEX_RE.test(refSpec.colors[0]) ? refSpec.colors[0] : '';
      const accentColor = refHex || match.accent;
      const defaultTitle = isAr
        ? match.archetype === 'football-11v11'
          ? 'بطولة كرة القدم ثلاثية الأبعاد'
          : match.archetype === 'open-world-chase'
          ? 'مطاردة المدينة المفتوحة'
          : match.archetype === 'boss-arena'
          ? 'ساحة مواجهة الزعيم'
          : match.archetype === 'battle-royale'
          ? 'جزيرة الباتل رويال'
          : 'تحدي الباركور السريع'
        : match.label;

      const winType: CodeBlueprint['winConditions']['type'] =
        match.archetype === 'football-11v11'
          ? 'match-timer'
          : match.archetype === 'boss-arena'
          ? 'boss-defeat'
          : match.archetype === 'battle-royale'
          ? 'survival-zone'
          : match.archetype === 'runner-parkour'
          ? 'distance-coins'
          : 'score-target';

      const elapsed = Math.max(0.1, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
      return {
        version: '1.0',
        mode: 'game',
        archetype: match.archetype,
        archetypeLabel: match.label,
        title: extractCleanTitle(rawPrompt, defaultTitle, isAr),
        tagline:
          refSpec?.summary?.slice(0, 110) ||
          (isAr
            ? `تجربة 3D متكاملة تعمل بمحرك الكود المحلي (${match.label})`
            : `Powered by CodeForgeEngine · ${match.label}`),
        locale,
        rtl,
        accentColor,
        currency,
        vatRate: 0.15,
        assetPack: match.assetPack,
        mapArchitecture: {
          biome: match.biome,
          arenaSize: match.archetype === 'open-world-chase' || match.archetype === 'battle-royale' ? 180 : 120,
          layout: match.layout,
          weather: match.weather,
        },
        mechanics: buildGameMechanics(match.archetype),
        characterSkins: {
          primary: accentColor,
          accent: '#f8fafc',
          kitStyle: match.archetype,
        },
        winConditions: {
          type: winType,
          targetScore: match.archetype === 'football-11v11' ? 5 : 1500,
          durationSec: match.archetype === 'football-11v11' ? 180 : 240,
        },
        entities: buildGameEntities(match.archetype, accentColor),
        uiPages: [],
        roles: ['player', 'spectator'],
        automationRules: [],
        referenceSummary: refSpec?.summary,
        sourcePrompt: rawPrompt,
        latencyMs: Math.round(elapsed * 100) / 100,
      };
    }

    const appMatch = detectAppArchetype(rawPrompt, refSpec);
    const refAppColor =
      (refSpec?.appBlueprint?.brandColors?.[0] && SAFE_HEX_RE.test(refSpec.appBlueprint.brandColors[0])
        ? refSpec.appBlueprint.brandColors[0]
        : refSpec?.colors?.[0] && SAFE_HEX_RE.test(refSpec.colors[0])
        ? refSpec.colors[0]
        : '') || appMatch.accent;

    const defaultAppTitle = isAr
      ? appMatch.archetype === 'marketplace-multi-vendor'
        ? 'منصة السوق متعدد البائعين'
        : appMatch.archetype === 'booking-saas'
        ? 'نظام حجوزات العيادات والبادل'
        : appMatch.archetype === 'crm-analytics'
        ? 'لوحة إدارة العملاء والتحليلات'
        : 'متجر إلكتروني مع ضريبة 15%'
      : appMatch.label;

    const elapsed = Math.max(0.1, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
    return {
      version: '1.0',
      mode: 'app',
      archetype: appMatch.archetype,
      archetypeLabel: appMatch.label,
      title: extractCleanTitle(rawPrompt, defaultAppTitle, isAr),
      tagline:
        refSpec?.summary?.slice(0, 110) ||
        (isAr
          ? `نظام متكامل بـ 6 مراحل ومصادقة أدوار وصفر مفاتيح API (${appMatch.label})`
          : `6-Stage EnterpriseAppKernel · ${appMatch.label}`),
      locale,
      rtl,
      accentColor: refAppColor,
      currency,
      vatRate: 0.15,
      assetPack: 'arcade',
      mapArchitecture: {
        biome: 'enterprise_ui',
        arenaSize: 100,
        layout: appMatch.label,
        weather: 'clear',
      },
      mechanics: [
        'Atomic 15% KSA VAT integer-minor ledger math',
        'Role-Based Access Control (customer, staff, admin, owner)',
        '6-Stage Workflow State Machine & Tamper-Evident Audit Log',
        'Instant Arabic RTL / English LTR mirroring + Cmd+K palette',
      ],
      characterSkins: {
        primary: refAppColor,
        accent: '#0f172a',
        kitStyle: appMatch.archetype,
      },
      winConditions: {
        type: 'score-target',
        targetScore: 100,
        durationSec: 0,
      },
      entities: [],
      uiPages: buildAppPages(appMatch.archetype),
      roles: ['customer', 'staff', 'admin', 'owner'],
      automationRules: buildAppAutomations(appMatch.archetype),
      referenceSummary: refSpec?.summary,
      sourcePrompt: rawPrompt,
      latencyMs: Math.round(elapsed * 100) / 100,
    };
  },

  toJson(blueprint: CodeBlueprint): string {
    return JSON.stringify(blueprint, null, 2);
  },
};

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).BlueprintHelper = BlueprintHelper;
}
