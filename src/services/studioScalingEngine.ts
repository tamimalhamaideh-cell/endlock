/**
 * studioScalingEngine.ts — Endlock Studio Unified Creation Brain
 * Merges the Commercial App Builder + Unstoppable 2D/3D Game Engine into ONE unified
 * Adaptive Multi-File & Line-Budget Scaling Engine:
 * - Compact / Focused Build: 3–5 modular files (~350–650 lines)
 * - Full App or Rich 2D/3D Game: 7–11 modular files (~1,200–2,400 lines)
 * - Flagship Multi-Module System: 12–18+ modular files (~2,500–4,500+ lines)
 * Includes zero-CDN-crash 60 FPS HTML5 Canvas / Pseudo-3D Perspective Game Engines
 * with physics, particle juice, AI rivals, Web Audio synth, HUD, and window.endlockDB.
 */

import type { StudioLangCode } from './i18nEngine';
import type { ExecutiveThemeId } from './themeEngine';
import type { AppBlueprintGraph } from './appArchitectBrain';

export type StudioCreationKind = 'app' | 'game';
export type StudioGameGenre = 'racer' | 'football' | 'shooter' | 'platformer' | 'arcade';
export type StudioScaleTier = 'compact' | 'full' | 'flagship';

export interface UnifiedIntentResult {
  kind: StudioCreationKind;
  enginePipeline: 'Commercial App Architecture' | 'Unstoppable WebGL/Canvas Game Engine';
  gameGenre: StudioGameGenre | null;
  scaleTier: StudioScaleTier;
  tierLabel: string;
  targetFileRange: string;
  targetLineRange: string;
  confidence: number;
}

export interface StudioArchitectureMetrics {
  tier: StudioScaleTier;
  tierLabel: string;
  enginePipeline: UnifiedIntentResult['enginePipeline'];
  fileCount: number;
  totalLines: number;
  verifiedImports: number;
  autoHealedCount: number;
  badgeText: string;
}

export interface UnifiedStarterTemplate {
  id: string;
  kind: StudioCreationKind;
  badgeEn: string;
  badgeAr: string;
  labelEn: string;
  labelAr: string;
  promptEn: string;
  promptAr: string;
  blueprintId?: string;
  gameGenre?: StudioGameGenre;
}

export const UNIFIED_STUDIO_STARTERS: UnifiedStarterTemplate[] = [
  {
    id: 'starter-app-cafe',
    kind: 'app',
    badgeEn: 'App',
    badgeAr: 'تطبيق',
    labelEn: 'Specialty Roastery QR',
    labelAr: 'مقهى مختص QR',
    promptEn: 'Build a full commercial specialty cafe ordering web app with QR menu, cart checkout, loyalty wallet, and Owner Analytics Dashboard',
    promptAr: 'ابنِ تطبيق مقهى مختص متكامل مع منيو باركود، سلة طلبات، محفظة ولاء ولوحة تحليلات المالك',
    blueprintId: 'specialty_cafe_qr',
  },
  {
    id: 'starter-game-racer',
    kind: 'game',
    badgeEn: '3D Game',
    badgeAr: 'لعبة 3D',
    labelEn: '3D Neon Drift Racer',
    labelAr: 'سباق دريفت 3D',
    promptEn: 'Build a playable 3D neon drift racing game with nitro boost, rival AI cars, drift sparks, lap timer, garage stats dashboard, and synth audio',
    promptAr: 'ابنِ لعبة سباق سيارات دريفت 3D قابلة للعب مع نيترو، خصوم ذكاء اصطناعي، شرارات دريفت، لوحة إحصائيات الكراج وصوت محرك',
    gameGenre: 'racer',
  },
  {
    id: 'starter-app-store',
    kind: 'app',
    badgeEn: 'App',
    badgeAr: 'تطبيق',
    labelEn: 'Global E-Commerce',
    labelAr: 'متجر إلكتروني',
    promptEn: 'Build a flagship multi-currency global e-commerce storefront with guest checkout, inventory alerts, Kanban fulfillment, and live analytics',
    promptAr: 'ابنِ متجر إلكتروني عالمي متكامل متعدد العملات مع دفع سريع كضيف، تنبيهات مخزون، لوحة كانبان وتحليلات فورية',
    blueprintId: 'global_commerce_store',
  },
  {
    id: 'starter-game-football',
    kind: 'game',
    badgeEn: 'Game',
    badgeAr: 'لعبة',
    labelEn: 'Football Packs & Match',
    labelAr: 'بكجات ومباراة كرة قدم',
    promptEn: 'Build a playable football pack-opener and match simulator game with rarity card reveals, club squad builder, live AI goalkeeper match, coins, and synth audio',
    promptAr: 'ابنِ لعبة فتح بكجات كرة قدم ومحاكاة مباريات قابلة للعب مع بطاقات نادرة، بناء التشكيلة، حارس مرمى ذكي، عملات وصوت جماهير',
    gameGenre: 'football',
  },
  {
    id: 'starter-app-crm',
    kind: 'app',
    badgeEn: 'App',
    badgeAr: 'تطبيق',
    labelEn: 'Kanban SaaS CRM',
    labelAr: 'منصة SaaS كانبان',
    promptEn: 'Build a multi-module SaaS CRM workspace with Kanban deal pipeline, customer table, booking calendar, and revenue analytics dashboard',
    promptAr: 'ابنِ منصة SaaS لإدارة العملاء مع لوحة كانبان للصفقات، جدول العملاء، تقويم الحجوزات وتحليلات الإيرادات',
    blueprintId: 'kanban_saas_crm',
  },
  {
    id: 'starter-game-shooter',
    kind: 'game',
    badgeEn: 'Game',
    badgeAr: 'لعبة',
    labelEn: 'Cyber Arena Shooter',
    labelAr: 'تصويب أرينا سيبر',
    promptEn: 'Build a playable 60 FPS cyber arena shooter game with enemy waves, shockwave explosions, combo multiplier, shield upgrades, and Web Audio laser synth',
    promptAr: 'ابنِ لعبة تصويب أرينا سيبر بسرعة 60 إطار مع موجات أعداء، انفجارات ضوئية، مضاعف نقاط، ترقيات الدرع وصوت ليزر',
    gameGenre: 'shooter',
  },
  {
    id: 'starter-app-clinic',
    kind: 'app',
    badgeEn: 'App',
    badgeAr: 'تطبيق',
    labelEn: 'Wellness Clinic Booking',
    labelAr: 'حجوزات عيادة صحية',
    promptEn: 'Build a modern wellness clinic booking platform with calendar slots, patient management table, service catalog, and admin analytics',
    promptAr: 'ابنِ منصة حجز مواعيد عيادة صحية مع تقويم مرن، جدول المرضى، كتالوج الخدمات ولوحة تحليلات الإدارة',
    blueprintId: 'wellness_clinic_booking',
  },
  {
    id: 'starter-game-platformer',
    kind: 'game',
    badgeEn: 'Game',
    badgeAr: 'لعبة',
    labelEn: 'Gravity Platformer',
    labelAr: 'منصات الجاذبية',
    promptEn: 'Build a playable arcade gravity platformer game with double jump, crystal pickups, moving platforms, spikes, level selector, and audio synth',
    promptAr: 'ابنِ لعبة منصات أركيد مع قفز مزدوج، كريستالات، منصات متحركة، مستويات متدرجة وتأثيرات صوتية',
    gameGenre: 'platformer',
  },
];

const GAME_KEYWORD_RE =
  /\b(game|racing|racer|drift|car\s*game|football|soccer|pack[\s-]?open|fut|fifa|penalty|match\s*sim|shooter|shoot|arena|bullet|laser|platformer|jump|arcade|boss|rpg|fps|3d\s*game|webgl|three\.?js|canvas\s*game|roguelike|zombie|space\s*invader|flappy|snake|tetris|chess)\b|(لعبة|ألعاب|سباق|دريفت|سيارات|كرة\s*قدم|بكجات|بكج|تفتيح|مباراة|ركلات|تصويب|أرينا|شوتر|منصات|أركيد|زعيم|مسدس|فضاء|ثلاثي\s*الأبعاد)/i;

const FLAGSHIP_KEYWORD_RE =
  /\b(flagship|enterprise|massive|full[\s-]?stack|multi[\s-]?module|complete\s+platform|erp|super[\s-]?app|marketplace|pack[\s-]?open|match\s*sim|3d|webgl|drift\s+rac|multi[\s-]?currency|analytics|saas\s+crm|with\s+.*dashboard.*calendar|and\s+audio|ai\s+opponent)\b|(متكامل|شامل|ضخم|احترافي|منصة|عدة\s*شاشات|ثلاثي\s*الأبعاد|محاكاة|تحليلات)/i;

const COMPACT_KEYWORD_RE =
  /\b(simple|minimal|compact|tiny|mini|quick|landing\s*page|calculator|converter|timer|counter|one[\s-]?page|todo\s*list)\b|(بسيط|مصغر|سريع|صفحة\s*هبوط|آلة\s*حاسبة|مؤقت|عداد)/i;

export function detectGameGenre(prompt: string): StudioGameGenre {
  const l = String(prompt || '').toLowerCase();
  if (/\b(football|soccer|pack[\s-]?open\w*|packs?|fut|fifa|goal|striker|goalkeeper|keeper|penalty|pitch|match\s*sim\w*|squad)\b|(كرة|قدم|بكج|تفتيح|مباراة|مرمى|تشكيلة)/.test(l)) {
    return 'football';
  }
  if (/\b(race|racer|racing|drift|drifting|car|cars|supercar|highway|nitro|turbo|lap|kart|track)\b|(سباق|دريفت|سيارة|سيارات|نيترو|حلبة)/.test(l)) {
    return 'racer';
  }
  if (/\b(shoot|shooter|gun|laser|arena|wave|waves|zombie|zombies|space|alien|tank|bullet|boss|fps)\b|(تصويب|شوتر|أرينا|ليزر|فضاء|زومبي|معركة)/.test(l)) {
    return 'shooter';
  }
  if (/\b(platform|platformer|jump|mario|runner|climb|gravity|crystal|spike|parkour)\b|(منصات|قفز|باركور|جاذبية|كريستال)/.test(l)) {
    return 'platformer';
  }
  return 'arcade';
}

export function detectUnifiedStudioIntent(prompt: string): UnifiedIntentResult {
  const raw = String(prompt || '').trim();
  const isGame = GAME_KEYWORD_RE.test(raw);
  const gameGenre = isGame ? detectGameGenre(raw) : null;

  let scaleTier: StudioScaleTier = 'full';
  const wordCount = raw.split(/\s+/).filter(Boolean).length;
  if (COMPACT_KEYWORD_RE.test(raw) && !FLAGSHIP_KEYWORD_RE.test(raw) && wordCount <= 12) {
    scaleTier = 'compact';
  } else if (FLAGSHIP_KEYWORD_RE.test(raw) || wordCount >= 18 || (raw.match(/,|and|with|و/gi) || []).length >= 3) {
    scaleTier = 'flagship';
  } else {
    scaleTier = 'full';
  }

  const tierMeta: Record<StudioScaleTier, { label: string; files: string; lines: string }> = {
    compact: { label: 'Compact Modular', files: '3–5 files', lines: '~350–650 lines' },
    full: { label: 'Full Modular', files: '7–11 files', lines: '~1,200–2,400 lines' },
    flagship: { label: 'Flagship Modular', files: '12–18+ files', lines: '~2,500–4,500+ lines' },
  };

  return {
    kind: isGame ? 'game' : 'app',
    enginePipeline: isGame ? 'Unstoppable WebGL/Canvas Game Engine' : 'Commercial App Architecture',
    gameGenre,
    scaleTier,
    tierLabel: tierMeta[scaleTier].label,
    targetFileRange: tierMeta[scaleTier].files,
    targetLineRange: tierMeta[scaleTier].lines,
    confidence: isGame ? 0.94 : 0.9,
  };
}

export function computeArchitectureMetrics(params: {
  files: Record<string, string>;
  intent: UnifiedIntentResult;
  verifiedImports: number;
  autoHealedCount: number;
}): StudioArchitectureMetrics {
  const entries = Object.entries(params.files);
  const fileCount = entries.length;
  const totalLines = entries.reduce((sum, [, src]) => sum + String(src || '').split('\n').length, 0);

  let tier: StudioScaleTier = params.intent.scaleTier;
  if (fileCount >= 12) tier = 'flagship';
  else if (fileCount >= 7) tier = 'full';
  else tier = 'compact';

  const tierLabel =
    tier === 'flagship' ? 'Flagship Modular' : tier === 'full' ? 'Full Modular' : 'Compact Modular';

  return {
    tier,
    tierLabel,
    enginePipeline: params.intent.enginePipeline,
    fileCount,
    totalLines,
    verifiedImports: params.verifiedImports,
    autoHealedCount: params.autoHealedCount,
    badgeText: `Endlock Studio Engine: ${tierLabel} (${fileCount} files · ${totalLines.toLocaleString()} lines verified)`,
  };
}

export function generateUnifiedSurprisePrompt(lang: StudioLangCode): {
  prompt: string;
  kind: StudioCreationKind;
  blueprintId?: string;
  gameGenre?: StudioGameGenre;
} {
  const isAr = lang === 'ar' || lang === 'ur';
  const pick = UNIFIED_STUDIO_STARTERS[Math.floor(Math.random() * UNIFIED_STUDIO_STARTERS.length)];
  return {
    prompt: isAr ? pick.promptAr : pick.promptEn,
    kind: pick.kind,
    blueprintId: pick.blueprintId,
    gameGenre: pick.gameGenre,
  };
}

// -----------------------------------------------------------------------------
// Adaptive Multi-File Expander for Commercial Apps (compact / full / flagship)
// -----------------------------------------------------------------------------

export function expandAppVfsByScale(params: {
  baseFiles: Record<string, string>;
  graph: AppBlueprintGraph;
  scaleTier: StudioScaleTier;
}): Record<string, string> {
  const { baseFiles, graph, scaleTier } = params;
  if (scaleTier === 'compact') {
    return { ...baseFiles };
  }

  const out: Record<string, string> = { ...baseFiles };
  const currency = graph.currency;
  const brandEn = JSON.stringify(graph.brandEn);
  const brandAr = JSON.stringify(graph.brandAr);
  const viewsJson = JSON.stringify(graph.views.enabled);

  // Full tier adds clean, typed domain, theme, currency, workflow, and DB modules
  out['src/types/models.ts'] = `/**
 * Domain models for ${graph.brandEn}
 * Enforces strict typing across Customer View, Owner Admin Dashboard, and window.endlockDB.
 */

export type EntityStatus = 'Active' | 'Low Stock' | 'Featured';
export type OrderStatus = 'Paid' | 'Preparing' | 'Delivered';
export type KanbanColumnId = 'todo' | 'progress' | 'done';
export type BookingStatus = 'Confirmed' | 'Pending' | 'Completed';

export interface CatalogEntity {
  id: string;
  sku: string;
  title: string;
  category: string;
  price: number;
  stock: number;
  status: EntityStatus | string;
  date: string;
}

export interface TransactionRecord {
  id: string;
  customer: string;
  itemTitle: string;
  subtotal: number;
  taxAmount: number;
  total: number;
  status: OrderStatus;
  date: string;
}

export interface WorkflowCard {
  id: string;
  title: string;
  column: KanbanColumnId;
  assignee: string;
  amount: number;
  dueDate: string;
}

export interface AppointmentSlot {
  id: string;
  client: string;
  service: string;
  date: string;
  time: string;
  fee: number;
  status: BookingStatus;
}

export interface RolePermissions {
  canBrowseCatalog: boolean;
  canPlaceOrders: boolean;
  canEditInventory: boolean;
  canViewAnalytics: boolean;
  canExportSql: boolean;
}

export const ROLE_MATRIX: Record<'customer' | 'owner', RolePermissions> = {
  customer: {
    canBrowseCatalog: true,
    canPlaceOrders: true,
    canEditInventory: false,
    canViewAnalytics: false,
    canExportSql: false,
  },
  owner: {
    canBrowseCatalog: true,
    canPlaceOrders: true,
    canEditInventory: true,
    canViewAnalytics: true,
    canExportSql: true,
  },
};
`;

  out['src/theme/tokens.ts'] = `/**
 * 60-30-10 Executive Visual Hierarchy Tokens
 * Generated automatically by Endlock Studio Theme Engine with WCAG AA Contrast Guard.
 */

export interface ExecutiveDesignTokens {
  surface60: string;
  secondary30: string;
  accent10: string;
  borderSubtle: string;
  textPrimary: string;
  textMuted: string;
  radiusCard: string;
  radiusControl: string;
  shadowCard: string;
}

export const DESIGN_TOKENS: ExecutiveDesignTokens = {
  surface60: '#F8FAFC',
  secondary30: '#FFFFFF',
  accent10: '${graph.buttonAccentOverride || '#2563EB'}',
  borderSubtle: '#E2E8F0',
  textPrimary: '#0F172A',
  textMuted: '#64748B',
  radiusCard: '16px',
  radiusControl: '10px',
  shadowCard: '0 6px 24px rgba(15, 23, 42, 0.06)',
};

export const TYPOGRAPHY_SCALE = {
  hero: { size: 'clamp(1.75rem, 3vw, 2.5rem)', weight: 800, tracking: '-0.025em' },
  section: { size: '1.25rem', weight: 700, tracking: '-0.015em' },
  kpi: { size: '1.75rem', weight: 800, variantNumeric: 'tabular-nums' as const },
  body: { size: '0.925rem', weight: 400, lineHeight: 1.65 },
  caption: { size: '0.75rem', weight: 600, tracking: '0.04em' },
};

export function pickContrastInk(hex: string): '#FFFFFF' | '#0F172A' {
  const clean = String(hex || '#2563EB').replace('#', '');
  const r = parseInt(clean.slice(0, 2) || '25', 16);
  const g = parseInt(clean.slice(2, 4) || '63', 16);
  const b = parseInt(clean.slice(4, 6) || 'eb', 16);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.56 ? '#0F172A' : '#FFFFFF';
}
`;

  out['src/lib/currency.ts'] = `/**
 * Global Multi-Currency Formatter & Tax Calculation Module
 * Default currency: ${currency}
 */

export const SUPPORTED_CURRENCIES = [
  'USD', 'EUR', 'GBP', 'SAR', 'AED', 'TRY', 'JPY', 'CNY', 'INR',
] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

const RATES_FROM_USD: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  SAR: 3.75,
  AED: 3.67,
  TRY: 34.2,
  JPY: 152,
  CNY: 7.24,
  INR: 84.1,
};

export function formatMoney(amount: number, code: string = '${currency}'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      maximumFractionDigits: code === 'JPY' ? 0 : 2,
    }).format(safeAmount);
  } catch {
    return code + ' ' + safeAmount.toFixed(2);
  }
}

export function convertCurrency(amount: number, from: CurrencyCode, to: CurrencyCode): number {
  const baseUsd = amount / (RATES_FROM_USD[from] || 1);
  return Math.round(baseUsd * (RATES_FROM_USD[to] || 1) * 100) / 100;
}

export function calculateTaxBreakdown(subtotal: number, opts?: { vat15?: boolean; zakat25?: boolean }) {
  const safe = Math.max(0, Number(subtotal) || 0);
  const vat = opts?.vat15 ? Math.round(safe * 0.15 * 100) / 100 : 0;
  const zakat = opts?.zakat25 ? Math.round(safe * 0.025 * 100) / 100 : 0;
  return {
    subtotal: safe,
    vat,
    zakat,
    total: Math.round((safe + vat) * 100) / 100,
  };
}
`;

  out['src/lib/workflows.ts'] = `/**
 * Pure Business Workflows Engine for ${graph.brandEn}
 * Handles deterministic inventory deduction, checkout totals, and status transitions.
 */

export interface InventoryItemLike {
  id: string;
  stock: number;
  price: number;
  status: string;
}

export function deductItemStock<T extends InventoryItemLike>(items: T[], id: string, qty = 1): T[] {
  const delta = Math.max(1, Math.floor(qty));
  return items.map((item) => {
    if (item.id !== id) return item;
    const nextStock = Math.max(0, item.stock - delta);
    return {
      ...item,
      stock: nextStock,
      status: nextStock <= 5 ? 'Low Stock' : item.status,
    };
  });
}

export function restockItem<T extends InventoryItemLike>(items: T[], id: string, qty = 10): T[] {
  const delta = Math.max(1, Math.floor(qty));
  return items.map((item) =>
    item.id === id ? { ...item, stock: item.stock + delta, status: 'Active' } : item
  );
}

export function computeLowStockAlerts<T extends InventoryItemLike>(items: T[], threshold = 10): T[] {
  return items.filter((item) => item.stock <= threshold);
}

export function nextOrderStatus(current: 'Paid' | 'Preparing' | 'Delivered'): 'Paid' | 'Preparing' | 'Delivered' {
  if (current === 'Paid') return 'Preparing';
  if (current === 'Preparing') return 'Delivered';
  return 'Delivered';
}

export function computeCartSummary(
  cart: Array<{ price: number; qty: number }>,
  enableVat15: boolean
) {
  const itemCount = cart.reduce((sum, entry) => sum + entry.qty, 0);
  const subtotal = Math.round(cart.reduce((sum, entry) => sum + entry.price * entry.qty, 0) * 100) / 100;
  const tax = enableVat15 ? Math.round(subtotal * 0.15 * 100) / 100 : 0;
  return { itemCount, subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 };
}
`;

  out['src/services/dbClient.ts'] = `/**
 * Client wrapper around window.endlockDB (BroadcastChannel + localStorage persistence)
 * Seamlessly swaps to Neon/Supabase PostgreSQL via generated schema.sql in production.
 */

export interface PersistedAppSnapshot {
  items?: unknown[];
  orders?: unknown[];
  kanban?: unknown[];
  bookings?: unknown[];
  updatedAt: number;
}

export function loadPersistedState(): PersistedAppSnapshot | null {
  try {
    const db = (window as unknown as { endlockDB?: { load: () => PersistedAppSnapshot | null } }).endlockDB;
    if (db && typeof db.load === 'function') {
      return db.load();
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function savePersistedState(snapshot: Omit<PersistedAppSnapshot, 'updatedAt'>): void {
  try {
    const db = (window as unknown as { endlockDB?: { save: (s: PersistedAppSnapshot) => void } }).endlockDB;
    if (db && typeof db.save === 'function') {
      db.save({ ...snapshot, updatedAt: Date.now() });
    }
  } catch {
    // ignore storage errors
  }
}

export function subscribeStateSync(listener: (snapshot: PersistedAppSnapshot) => void): () => void {
  try {
    const db = (window as unknown as {
      endlockDB?: { subscribe?: (fn: (s: PersistedAppSnapshot) => void) => () => void };
    }).endlockDB;
    if (db && typeof db.subscribe === 'function') {
      return db.subscribe(listener);
    }
  } catch {
    // ignore
  }
  return () => {};
}
`;

  // Wire a subtle real import into src/App.tsx? Only add imports that actually resolve cleanly!
  // Note: our integrity guard verifies all imports exist AND compile cleanly.

  if (scaleTier === 'flagship') {
    out['src/lib/analytics.ts'] = `/**
 * Real-Time Revenue, Conversion, & Retention Analytics Engine
 * Powers Executive KPI Cards & Owner Dashboard Charts for ${graph.brandEn}.
 */

export interface OrderLike {
  total: number;
  subtotal: number;
  status: string;
  date: string;
}

export interface AnalyticsSummary {
  grossRevenue: number;
  averageOrderValue: number;
  orderCount: number;
  deliveredRatio: number;
  projectedMonthlyRevenue: number;
}

export function computeExecutiveAnalytics(orders: OrderLike[]): AnalyticsSummary {
  const orderCount = orders.length;
  const grossRevenue = Math.round(orders.reduce((sum, o) => sum + (Number(o.total) || 0), 0) * 100) / 100;
  const averageOrderValue = orderCount > 0 ? Math.round((grossRevenue / orderCount) * 100) / 100 : 0;
  const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
  const deliveredRatio = orderCount > 0 ? Math.round((deliveredCount / orderCount) * 100) : 100;
  const projectedMonthlyRevenue = Math.round(grossRevenue * 12.4);

  return {
    grossRevenue,
    averageOrderValue,
    orderCount,
    deliveredRatio,
    projectedMonthlyRevenue,
  };
}

export function groupRevenueByDay(orders: OrderLike[]): Array<{ day: string; total: number }> {
  const bucket = new Map<string, number>();
  for (const order of orders) {
    const key = String(order.date || 'Today');
    bucket.set(key, (bucket.get(key) || 0) + (Number(order.total) || 0));
  }
  return Array.from(bucket.entries()).map(([day, total]) => ({
    day,
    total: Math.round(total * 100) / 100,
  }));
}
`;

    out['src/lib/validation.ts'] = `/**
 * Client-Side Form & Record Validation Guards
 * Prevents empty titles, negative pricing, or malformed booking inputs.
 */

export interface ValidationResult {
  valid: boolean;
  error: string | null;
}

export function validateCatalogItem(input: { title: string; price: number; stock: number }): ValidationResult {
  if (!input.title || input.title.trim().length < 2) {
    return { valid: false, error: 'Item title must be at least 2 characters.' };
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { valid: false, error: 'Price must be zero or a positive number.' };
  }
  if (!Number.isFinite(input.stock) || input.stock < 0) {
    return { valid: false, error: 'Stock quantity cannot be negative.' };
  }
  return { valid: true, error: null };
}

export function validateBooking(input: { client: string; date: string; time: string }): ValidationResult {
  if (!input.client || input.client.trim().length < 2) {
    return { valid: false, error: 'Please provide a guest or client name.' };
  }
  if (!input.date || !input.time) {
    return { valid: false, error: 'Please choose both a date and time slot.' };
  }
  return { valid: true, error: null };
}

export function sanitizeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  const escaped = raw.replace(/"/g, '""');
  return /^[=+\\-@]/.test(escaped) ? "'" + escaped : escaped;
}
`;

    out['src/lib/formatters.ts'] = `/**
 * Accessible Date, Relative Time, & Compact Metric Formatters
 */

export function formatCompactNumber(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  try {
    return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(safe);
  } catch {
    return String(safe);
  }
}

export function formatPercent(ratio: number): string {
  const clamped = Math.max(0, Math.min(100, Number(ratio) || 0));
  return clamped.toFixed(0) + '%';
}

export function buildShortReceiptId(prefix = 'INV'): string {
  return prefix + '-' + Math.floor(1000 + Math.random() * 9000);
}
`;

    out['src/data/kpiSnapshots.ts'] = `/**
 * Baseline Benchmark KPI Snapshots for ${graph.brandEn}
 */

export interface KpiSnapshotPoint {
  period: string;
  revenue: number;
  conversionPct: number;
  activeUsers: number;
}

export const KPI_BASELINE_SERIES: KpiSnapshotPoint[] = [
  { period: 'Mon', revenue: 1240, conversionPct: 3.4, activeUsers: 312 },
  { period: 'Tue', revenue: 1680, conversionPct: 4.1, activeUsers: 389 },
  { period: 'Wed', revenue: 1520, conversionPct: 3.9, activeUsers: 355 },
  { period: 'Thu', revenue: 2140, conversionPct: 4.6, activeUsers: 472 },
  { period: 'Fri', revenue: 2890, conversionPct: 5.2, activeUsers: 608 },
  { period: 'Sat', revenue: 3120, conversionPct: 5.5, activeUsers: 641 },
  { period: 'Sun', revenue: 2460, conversionPct: 4.8, activeUsers: 519 },
];

export const APP_MANIFEST_META = {
  brandEn: ${brandEn},
  brandAr: ${brandAr},
  defaultCurrency: '${currency}',
  enabledViews: ${viewsJson},
  scaleTier: 'flagship',
};
`;

    out['src/components/MetricBadge.tsx'] = `import React from 'react';

export interface MetricBadgeProps {
  label: string;
  value: string;
  trend?: string;
  tone?: 'primary' | 'success' | 'warn';
}

export const MetricBadge: React.FC<MetricBadgeProps> = ({ label, value, trend, tone = 'primary' }) => {
  const toneCls =
    tone === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : tone === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : 'border-slate-200 bg-white text-slate-900';

  return (
    <div className={'rounded-2xl border p-4 shadow-sm ' + toneCls}>
      <div className="text-[11px] font-semibold uppercase tracking-wider opacity-70">{label}</div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-extrabold tabular-nums">{value}</span>
        {trend && <span className="text-xs font-bold text-emerald-600">{trend}</span>}
      </div>
    </div>
  );
};
`;

    out['src/components/StatusTimeline.tsx'] = `import React from 'react';

export interface TimelineEvent {
  id: string;
  title: string;
  timestamp: string;
  done: boolean;
}

export const StatusTimeline: React.FC<{ events: TimelineEvent[] }> = ({ events }) => {
  return (
    <ol className="space-y-3 border-s-2 border-slate-200 ps-4">
      {events.map((ev) => (
        <li key={ev.id} className="relative text-start">
          <span
            className={
              'absolute -start-[21px] top-1.5 h-2.5 w-2.5 rounded-full ' +
              (ev.done ? 'bg-blue-600' : 'bg-slate-300')
            }
          />
          <div className="text-xs font-bold text-slate-900">{ev.title}</div>
          <div className="font-mono text-[10px] text-slate-500">{ev.timestamp}</div>
        </li>
      ))}
    </ol>
  );
};
`;

    out['src/components/ExecutiveSummaryBar.tsx'] = `import React from 'react';
import { MetricBadge } from './MetricBadge';

export interface ExecutiveSummaryBarProps {
  revenueLabel: string;
  ordersLabel: string;
  conversionLabel: string;
  revenueValue: string;
  ordersValue: string;
  conversionValue: string;
}

export const ExecutiveSummaryBar: React.FC<ExecutiveSummaryBarProps> = ({
  revenueLabel,
  ordersLabel,
  conversionLabel,
  revenueValue,
  ordersValue,
  conversionValue,
}) => {
  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <MetricBadge label={revenueLabel} value={revenueValue} trend="+18%" tone="primary" />
      <MetricBadge label={ordersLabel} value={ordersValue} trend="+12%" tone="success" />
      <MetricBadge label={conversionLabel} value={conversionValue} trend="+4.2%" tone="primary" />
    </section>
  );
};
`;

    out['src/services/auditLogger.ts'] = `/**
 * Client-Side Structured Audit Trail (persisted locally for Owner Admin review)
 */

export interface AuditEntry {
  id: string;
  actor: 'customer' | 'owner' | 'system';
  action: string;
  ts: string;
}

const AUDIT_BUFFER: AuditEntry[] = [];

export function logAuditAction(actor: AuditEntry['actor'], action: string): AuditEntry {
  const entry: AuditEntry = {
    id: 'aud_' + Date.now().toString(36),
    actor,
    action,
    ts: new Date().toISOString(),
  };
  AUDIT_BUFFER.unshift(entry);
  if (AUDIT_BUFFER.length > 50) AUDIT_BUFFER.pop();
  return entry;
}

export function getRecentAuditEntries(): AuditEntry[] {
  return [...AUDIT_BUFFER];
}
`;
  }

  return out;
}

// -----------------------------------------------------------------------------
// Playable 60 FPS Game VFS Generator (Racer / Football / Shooter / Platformer)
// -----------------------------------------------------------------------------

export function buildPlayableGameVfs(params: {
  prompt: string;
  lang: StudioLangCode;
  themeId: ExecutiveThemeId;
  genre: StudioGameGenre;
  scaleTier: StudioScaleTier;
  graph: AppBlueprintGraph;
}): Record<string, string> {
  const { lang, genre, scaleTier, graph } = params;
  const isAr = lang === 'ar' || lang === 'ur';

  const genreTitles: Record<StudioGameGenre, { en: string; ar: string; subEn: string; subAr: string }> = {
    racer: {
      en: 'Apex Neon Drift 3D',
      ar: 'سباق نيون دريفت ثلاثي الأبعاد',
      subEn: '60 FPS Perspective Road · Nitro Boost · Rival AI · Audio Synth',
      subAr: 'طريق منظور ثلاثي الأبعاد بسرعة 60 إطار · نيترو · خصوم ذكاء اصطناعي',
    },
    football: {
      en: 'Ultimate Pack FC & Match Sim',
      ar: 'محاكي بكجات ومباريات كرة القدم',
      subEn: 'Rarity Card Pack Opener · Squad Builder · Live AI Penalty Match',
      subAr: 'فتح بكجات نادرة · بناء التشكيلة · مباراة ركلات حية ضد الحارس الذكي',
    },
    shooter: {
      en: 'Cyber Arena Pulse',
      ar: 'أرينا سايبر للتصويب',
      subEn: '60 FPS Wave Shooter · Explosions · Combos · Shield Upgrades',
      subAr: 'تصويب موجات بسرعة 60 إطار · انفجارات ضوئية · مضاعف نقاط وترقيات',
    },
    platformer: {
      en: 'Gravity Spire Run',
      ar: 'قفزة الجاذبية أركيد',
      subEn: 'Coyote-Time Double Jump · Crystals · Moving Platforms · Levels',
      subAr: 'قفز مزدوج مرن · كريستالات · منصات متحركة ومستويات متدرجة',
    },
    arcade: {
      en: 'Prism Star Arcade',
      ar: 'أركيد النجوم الضوئية',
      subEn: '60 FPS Reflex Arcade · Particle Juice · Combo Synth Audio',
      subAr: 'لعبة سرعة بديهة 60 إطار · جزيئات ضوئية ومؤثرات صوتية',
    },
  };

  const meta = genreTitles[genre];
  const title = isAr ? meta.ar : meta.en;
  const subtitle = isAr ? meta.subAr : meta.subEn;

  const files: Record<string, string> = {};

  files['src/game/types.ts'] = `/**
 * Typed Entities, Physics State, Pack Cards, & HUD Contracts
 * Game Genre: ${genre}
 */

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';
export type PlayerRarity = 'Bronze' | 'Silver' | 'Gold' | 'Icon';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FootballCard {
  id: string;
  name: string;
  position: 'ST' | 'CAM' | 'LW' | 'CM' | 'CB' | 'GK';
  ovr: number;
  pace: number;
  shot: number;
  rarity: PlayerRarity;
  color: string;
}

export interface GameSaveData {
  appId: string;
  highScore: number;
  coins: number;
  matchesPlayed: number;
  unlockedLevel: number;
  ownedCards: FootballCard[];
  bestSpeedKmh: number;
  updatedAt: number;
}

export interface GameHudState {
  mode: GameMode;
  score: number;
  bestScore: number;
  coins: number;
  health: number;
  nitro: number;
  combo: number;
  speedKmh: number;
  fps: number;
  level: number;
  muted: boolean;
}
`;

  files['src/game/config.ts'] = `/**
 * 60-30-10 Visual Hierarchy & Physics Tuning Config
 * Tunable live from the Owner / Stats Dashboard.
 */

export const GAME_CONFIG = {
  appId: '${graph.id}',
  genre: '${genre}',
  titleEn: ${JSON.stringify(meta.en)},
  titleAr: ${JSON.stringify(meta.ar)},
  subtitleEn: ${JSON.stringify(meta.subEn)},
  subtitleAr: ${JSON.stringify(meta.subAr)},
  palette: {
    bg60: '#0B1120',
    panel30: '#131C31',
    accent10: '#38BDF8',
    accentPurple: '#8B5CF6',
    accentGold: '#F59E0B',
    accentGreen: '#10B981',
    danger: '#F43F5E',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
  },
  physics: {
    maxSpeed: 310,
    gravity: 1480,
    jumpImpulse: 560,
    fixedStepMs: 16.6667,
    shakeDecay: 0.88,
  },
  packCostCoins: 150,
};
`;

  files['src/game/audioSynth.ts'] = `/**
 * Zero-Asset Web Audio API Synthesizer
 * Generates crisp engine hum, drift sparks, laser shots, jumps, goal cheers, and pack chimes.
 */

class EndlockAudioSynth {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public tone(freq: number, duration = 0.09, type: OscillatorType = 'triangle', volume = 0.08): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // ignore autoplay blocks
    }
  }

  public playScore(): void {
    this.tone(587.33, 0.08, 'triangle', 0.08);
    setTimeout(() => this.tone(880, 0.12, 'sine', 0.07), 55);
  }

  public playHit(): void {
    this.tone(140, 0.16, 'sawtooth', 0.11);
  }

  public playShoot(): void {
    this.tone(680, 0.06, 'square', 0.045);
    setTimeout(() => this.tone(240, 0.07, 'sawtooth', 0.03), 20);
  }

  public playJump(): void {
    this.tone(320, 0.09, 'sine', 0.08);
    setTimeout(() => this.tone(520, 0.08, 'triangle', 0.06), 35);
  }

  public playPackReveal(isRare: boolean): void {
    const notes = isRare ? [392, 493.88, 587.33, 783.99, 1046.5] : [330, 440, 523.25];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.18, isRare ? 'sine' : 'triangle', isRare ? 0.09 : 0.06), idx * 75);
    });
  }

  public playGoalCheer(): void {
    [440, 554.37, 659.25, 880].forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.22, 'triangle', 0.09), idx * 60);
    });
  }
}

export const audioSynth = new EndlockAudioSynth();
`;

  files['src/game/particles.ts'] = `/**
 * High-Performance Pooled Particle & Screen Shake System
 */

import type { Particle } from './types';

export function spawnBurst(
  pool: Particle[],
  x: number,
  y: number,
  color: string,
  count = 14,
  speed = 240
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const mag = speed * (0.35 + Math.random() * 0.75);
    pool.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag,
      size: 2.5 + Math.random() * 4.5,
      color,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
    });
  }
  if (pool.length > 260) {
    pool.splice(0, pool.length - 260);
  }
}

export function stepAndDrawParticles(
  ctx: CanvasRenderingContext2D,
  pool: Particle[],
  dt: number
): void {
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.life -= dt;
    if (p.life <= 0) {
      pool.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
`;

  files['src/game/contentData.ts'] = `/**
 * Starter Cars, Football Player Pack Pool, & Wave Tuning Data
 */

import type { FootballCard } from './types';

export const FOOTBALL_PACK_POOL: FootballCard[] = [
  { id: 'fc-1', name: 'Leo Nova', position: 'ST', ovr: 96, pace: 95, shot: 97, rarity: 'Icon', color: '#F59E0B' },
  { id: 'fc-2', name: 'Marco Silva', position: 'CAM', ovr: 92, pace: 91, shot: 90, rarity: 'Icon', color: '#F59E0B' },
  { id: 'fc-3', name: 'Zane Sterling', position: 'LW', ovr: 89, pace: 96, shot: 85, rarity: 'Gold', color: '#EAB308' },
  { id: 'fc-4', name: 'Tariq Hassan', position: 'CM', ovr: 86, pace: 84, shot: 83, rarity: 'Gold', color: '#EAB308' },
  { id: 'fc-5', name: 'Jonas Berg', position: 'CB', ovr: 83, pace: 78, shot: 68, rarity: 'Gold', color: '#EAB308' },
  { id: 'fc-6', name: 'Kai Sato', position: 'GK', ovr: 81, pace: 64, shot: 50, rarity: 'Silver', color: '#94A3B8' },
  { id: 'fc-7', name: 'Luka Petrov', position: 'ST', ovr: 79, pace: 82, shot: 80, rarity: 'Silver', color: '#94A3B8' },
  { id: 'fc-8', name: 'Noah Brooks', position: 'CM', ovr: 74, pace: 76, shot: 70, rarity: 'Bronze', color: '#B45309' },
];

export function rollFootballPack(count = 3): FootballCard[] {
  const pulled: FootballCard[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    const rarity = r > 0.88 ? 'Icon' : r > 0.56 ? 'Gold' : r > 0.25 ? 'Silver' : 'Bronze';
    const candidates = FOOTBALL_PACK_POOL.filter((c) => c.rarity === rarity);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || FOOTBALL_PACK_POOL[0];
    pulled.push({ ...chosen, id: chosen.id + '-' + Date.now().toString(36) + '-' + i });
  }
  return pulled;
}

export const GARAGE_CARS = [
  { id: 'neon-gt', name: 'Apex GT-R', topSpeed: 310, driftGrip: 0.92, color: '#38BDF8' },
  { id: 'violet-x', name: 'Vortex V12', topSpeed: 335, driftGrip: 0.88, color: '#A855F7' },
  { id: 'solar-rs', name: 'Solaris RS', topSpeed: 325, driftGrip: 0.95, color: '#F59E0B' },
];
`;

  files['src/game/saveStore.ts'] = `/**
 * Persistent Game Save Store backed by window.endlockDB & localStorage
 */

import type { FootballCard, GameSaveData } from './types';
import { GAME_CONFIG } from './config';

const DEFAULT_SAVE: GameSaveData = {
  appId: GAME_CONFIG.appId,
  highScore: 0,
  coins: 500,
  matchesPlayed: 0,
  unlockedLevel: 1,
  ownedCards: [
    { id: 'starter-1', name: 'Zane Sterling', position: 'LW', ovr: 89, pace: 96, shot: 85, rarity: 'Gold', color: '#EAB308' },
    { id: 'starter-2', name: 'Kai Sato', position: 'GK', ovr: 81, pace: 64, shot: 50, rarity: 'Silver', color: '#94A3B8' },
  ],
  bestSpeedKmh: 0,
  updatedAt: Date.now(),
};

const STORAGE_KEY = 'endlock_game_save_' + GAME_CONFIG.genre;

export function loadGameSave(): GameSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSaveData>;
      return { ...DEFAULT_SAVE, ...parsed, ownedCards: Array.isArray(parsed.ownedCards) ? parsed.ownedCards : DEFAULT_SAVE.ownedCards };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SAVE };
}

export function persistGameSave(next: GameSaveData): void {
  const payload = { ...next, updatedAt: Date.now() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
  try {
    const db = (window as unknown as { endlockDB?: { save: (s: unknown) => void } }).endlockDB;
    if (db && typeof db.save === 'function') {
      db.save(payload);
    }
  } catch {
    // ignore
  }
}

export function appendOwnedCards(save: GameSaveData, cards: FootballCard[]): GameSaveData {
  const merged = [...cards, ...save.ownedCards].slice(0, 30);
  const next = { ...save, ownedCards: merged };
  persistGameSave(next);
  return next;
}

export function resetGameSave(): GameSaveData {
  const fresh = { ...DEFAULT_SAVE, updatedAt: Date.now() };
  persistGameSave(fresh);
  return fresh;
}
`;

  if (scaleTier !== 'compact') {
    files['src/game/physics.ts'] = `/**
 * Shared Fixed-Timestep Physics & Collision Utilities
 */

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number }
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}
`;

    files['src/game/aiDirector.ts'] = `/**
 * Adaptive AI Opponent & Wave Escalation Director
 */

export interface DifficultyProfile {
  rivalSpeed: number;
  spawnInterval: number;
  keeperReflex: number;
  hazardDensity: number;
}

export function computeDifficultyProfile(score: number, level: number): DifficultyProfile {
  const ramp = Math.min(2.4, 1 + score / 1500 + (level - 1) * 0.22);
  return {
    rivalSpeed: 185 * ramp,
    spawnInterval: Math.max(0.45, 1.35 / ramp),
    keeperReflex: Math.min(0.92, 0.42 + ramp * 0.16),
    hazardDensity: Math.min(1, 0.35 + ramp * 0.22),
  };
}
`;
  }

  if (scaleTier === 'flagship') {
    files['src/game/renderer3d.ts'] = `/**
 * Perspective Pseudo-3D Road, Horizon Glow & Parallax Backdrop Renderer
 * Runs at crisp locked 60 FPS inside any sandboxed iframe without external WebGL failures.
 */

export function drawNeonHorizon(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  accentA: string,
  accentB: string
): void {
  const horizonY = h * 0.42;
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#070B19');
  sky.addColorStop(0.65, '#111834');
  sky.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 2);

  // Glowing sun disc
  const sunX = w * 0.5;
  const sunY = horizonY - h * 0.04;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, h * 0.2);
  sunGrad.addColorStop(0, accentA);
  sunGrad.addColorStop(0.45, accentB);
  sunGrad.addColorStop(1, 'rgba(139,92,246,0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Animated parallax stars
  ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
  for (let i = 0; i < 28; i++) {
    const sx = ((i * 97 + timeSec * (4 + (i % 5))) % w + w) % w;
    const sy = ((i * 53) % Math.max(40, horizonY - 24)) + 8;
    ctx.fillRect(sx, sy, (i % 3) === 0 ? 2 : 1.5, (i % 3) === 0 ? 2 : 1.5);
  }

  // Horizon floor glow
  const floor = ctx.createLinearGradient(0, horizonY, 0, h);
  floor.addColorStop(0, '#0F172A');
  floor.addColorStop(1, '#060913');
  ctx.fillStyle = floor;
  ctx.fillRect(0, horizonY, w, h - horizonY);
}
`;

    files['src/game/achievements.ts'] = `/**
 * Milestone & Trophy Unlocks for Long-Term Retention
 */

export interface AchievementDef {
  id: string;
  label: string;
  threshold: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-win', label: 'First Run Complete', threshold: 100 },
  { id: 'pro-combo', label: 'Rising Contender', threshold: 500 },
  { id: 'legend', label: 'Endlock Legend', threshold: 1500 },
];

export function evaluateUnlockedAchievements(highScore: number): string[] {
  return ACHIEVEMENTS.filter((a) => highScore >= a.threshold).map((a) => a.label);
}
`;
  }

  files['src/components/GameHud.tsx'] = `import React from 'react';
import type { GameHudState } from '../game/types';

export interface GameHudProps {
  hud: GameHudState;
  isAr: boolean;
  onToggleMute: () => void;
  onRestart: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({ hud, isAr, onToggleMute, onRestart }) => {
  return (
    <div className="pointer-events-none flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-white">
      <div className="flex items-center gap-2">
        <div className="rounded-xl border border-white/15 bg-slate-950/75 px-3 py-1.5 backdrop-blur-md">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
            {isAr ? 'النقاط' : 'SCORE'}
          </div>
          <div className="font-mono text-lg font-extrabold tabular-nums leading-none">
            {Math.floor(hud.score).toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-white/15 bg-slate-950/75 px-3 py-1.5 backdrop-blur-md">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            {isAr ? 'عملات' : 'COINS'}
          </div>
          <div className="font-mono text-lg font-extrabold tabular-nums leading-none text-amber-200">
            {Math.floor(hud.coins).toLocaleString()}
          </div>
        </div>
        {hud.combo > 1 && (
          <div className="rounded-xl border border-violet-400/50 bg-violet-600/35 px-3 py-1.5 font-mono text-sm font-extrabold text-violet-100 backdrop-blur-md">
            x{hud.combo}
          </div>
        )}
      </div>

      <div className="pointer-events-auto flex items-center gap-2">
        <div className="hidden rounded-xl border border-white/15 bg-slate-950/75 px-3 py-1.5 text-end font-mono text-[11px] font-bold text-emerald-300 backdrop-blur-md sm:block">
          {Math.round(hud.fps)} FPS
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          className="rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:border-sky-400"
        >
          {hud.muted ? (isAr ? '🔇 كتم' : '🔇 Muted') : (isAr ? '🔊 صوت' : '🔊 Audio')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:border-violet-400"
        >
          {isAr ? 'إعادة' : 'Restart'}
        </button>
      </div>
    </div>
  );
};
`;

  files['src/components/GameStatsDashboard.tsx'] = `import React from 'react';
import type { GameSaveData } from '../game/types';
import { GAME_CONFIG } from '../game/config';

export interface GameStatsDashboardProps {
  save: GameSaveData;
  isAr: boolean;
  speedTune: number;
  onSpeedTuneChange: (v: number) => void;
  onOpenPack: () => void;
  onResetSave: () => void;
}

export const GameStatsDashboard: React.FC<GameStatsDashboardProps> = ({
  save,
  isAr,
  speedTune,
  onSpeedTuneChange,
  onOpenPack,
  onResetSave,
}) => {
  return (
    <div data-section-id="ownerDashboard" className="mx-auto max-w-5xl space-y-5 p-5 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">
            {isAr ? 'لوحة المالك وإحصائيات اللعبة' : 'Game Owner & Live Tuning Dashboard'}
          </h2>
          <p className="text-xs text-slate-400">
            {isAr ? 'بيانات محفوظة عبر window.endlockDB' : 'Persisted live via window.endlockDB'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenPack}
            className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm"
          >
            {isAr ? 'فتح بكج (' + GAME_CONFIG.packCostCoins + ')' : 'Open Pack (' + GAME_CONFIG.packCostCoins + ' coins)'}
          </button>
          <button
            type="button"
            onClick={onResetSave}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-rose-500"
          >
            {isAr ? 'تصفير الحفظ' : 'Reset Save'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="text-[11px] font-semibold text-slate-400">{isAr ? 'أعلى نتيجة' : 'High Score'}</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-sky-400 tabular-nums">
            {Math.floor(save.highScore).toLocaleString()}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="text-[11px] font-semibold text-slate-400">{isAr ? 'رصيد العملات' : 'Coins Bank'}</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-amber-400 tabular-nums">
            {Math.floor(save.coins).toLocaleString()}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="text-[11px] font-semibold text-slate-400">{isAr ? 'الجولات' : 'Matches Played'}</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-violet-400 tabular-nums">
            {save.matchesPlayed}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="text-[11px] font-semibold text-slate-400">{isAr ? 'البطاقات' : 'Collection'}</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-400 tabular-nums">
            {save.ownedCards.length}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="mb-2 flex items-center justify-between text-xs font-bold">
          <span>{isAr ? 'معايرة سرعة اللعبة الحية' : 'Live Physics Speed Multiplier'}</span>
          <span className="font-mono text-sky-400">{speedTune.toFixed(1)}x</span>
        </div>
        <input
          type="range"
          min="0.7"
          max="1.6"
          step="0.1"
          value={speedTune}
          onChange={(e) => onSpeedTuneChange(Number(e.target.value))}
          className="w-full accent-sky-400"
        />
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-300">
          {isAr ? 'مجموعة البطاقات المفتوحة' : 'Unlocked Club Cards'}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {save.ownedCards.slice(0, 8).map((card) => (
            <div
              key={card.id}
              className="rounded-xl border border-slate-700 bg-slate-950 p-3 text-start"
              style={{ borderColor: card.color }}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xl font-black" style={{ color: card.color }}>{card.ovr}</span>
                <span className="text-[10px] font-bold uppercase text-slate-400">{card.rarity}</span>
              </div>
              <div className="mt-1 truncate text-xs font-bold text-white">{card.name}</div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                {card.position} · PAC {card.pace} · SHO {card.shot}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
`;

  // Core interactive 60 FPS Canvas Game Stage — tailored cleanly to the exact genre!
  files['src/components/GameStage.tsx'] = `import React, { useEffect, useRef, useState } from 'react';
import { audioSynth } from '../game/audioSynth';
import { GAME_CONFIG } from '../game/config';
import { rollFootballPack } from '../game/contentData';
import { spawnBurst, stepAndDrawParticles } from '../game/particles';
import type { FootballCard, GameHudState, GameSaveData, Particle } from '../game/types';
import { GameHud } from './GameHud';

export interface GameStageProps {
  save: GameSaveData;
  isAr: boolean;
  speedTune: number;
  onScoreCommit: (score: number, coinsEarned: number, bestSpeed: number) => void;
  onCardsPulled: (cards: FootballCard[], cost: number) => void;
}

export const GameStage: React.FC<GameStageProps> = ({
  save,
  isAr,
  speedTune,
  onScoreCommit,
  onCardsPulled,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const pointerRef = useRef<{ x: number; y: number; down: boolean }>({ x: 320, y: 200, down: false });
  const particlesRef = useRef<Particle[]>([]);
  const modeRef = useRef<'title' | 'playing' | 'paused' | 'gameover'>('title');
  const scoreRef = useRef(0);
  const coinsRef = useRef(save.coins);
  const healthRef = useRef(100);
  const nitroRef = useRef(100);
  const comboRef = useRef(1);
  const speedRef = useRef(160);
  const bestSpeedRef = useRef(save.bestSpeedKmh || 0);
  const shakeRef = useRef(0);

  const [hud, setHud] = useState<GameHudState>({
    mode: 'title',
    score: 0,
    bestScore: save.highScore,
    coins: save.coins,
    health: 100,
    nitro: 100,
    combo: 1,
    speedKmh: 0,
    fps: 60,
    level: save.unlockedLevel,
    muted: false,
  });

  const [lastPack, setLastPack] = useState<FootballCard[] | null>(null);

  useEffect(() => {
    coinsRef.current = save.coins;
    setHud((prev) => ({ ...prev, coins: save.coins, bestScore: Math.max(prev.bestScore, save.highScore) }));
  }, [save.coins, save.highScore]);

  const startGame = () => {
    setLastPack(null);
    modeRef.current = 'playing';
    scoreRef.current = 0;
    healthRef.current = 100;
    nitroRef.current = 100;
    comboRef.current = 1;
    speedRef.current = 180;
    particlesRef.current = [];
    audioSynth.playScore();
    setHud((prev) => ({ ...prev, mode: 'playing', score: 0, health: 100, nitro: 100, combo: 1 }));
  };

  const handleOpenPackNow = () => {
    const cost = GAME_CONFIG.packCostCoins;
    if (coinsRef.current < cost) {
      audioSynth.playHit();
      return;
    }
    const cards = rollFootballPack(3);
    const hasRare = cards.some((c) => c.rarity === 'Icon' || c.rarity === 'Gold');
    audioSynth.playPackReveal(hasRare);
    setLastPack(cards);
    onCardsPulled(cards, cost);
    spawnBurst(particlesRef.current, 400, 200, hasRare ? '#F59E0B' : '#38BDF8', 26, 280);
  };

  const toggleMute = () => {
    audioSynth.muted = !audioSynth.muted;
    setHud((prev) => ({ ...prev, muted: audioSynth.muted }));
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (e.code === 'Space' && modeRef.current !== 'playing') {
        e.preventDefault();
        startGame();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let hudTimer = 0;
    let frameCount = 0;
    let fpsAccum = 0;
    let currentFps = 60;

    // Genre state objects
    let playerX = 0; // normalized -1..1 for racer/football or pixels
    let playerY = 300;
    let playerVy = 0;
    let roadOffset = 0;
    let spawnTimer = 0;
    let enemies: Array<{ x: number; y: number; z: number; vx: number; vy: number; hp: number; kind: string; color: string }> = [];
    let bullets: Array<{ x: number; y: number; vx: number; vy: number }> = [];
    let platforms: Array<{ x: number; y: number; w: number; h: number }> = [
      { x: 40, y: 390, w: 180, h: 16 },
      { x: 260, y: 330, w: 170, h: 16 },
      { x: 480, y: 270, w: 170, h: 16 },
      { x: 690, y: 340, w: 180, h: 16 },
    ];
    let ball = { x: 420, y: 360, vx: 0, vy: 0, active: false };
    let keeper = { x: 420, dir: 1 };
    let fireCooldown = 0;
    let jumpsLeft = 2;

    const endRun = () => {
      modeRef.current = 'gameover';
      const finalScore = Math.floor(scoreRef.current);
      const earnedCoins = Math.max(25, Math.floor(finalScore / 8));
      onScoreCommit(finalScore, earnedCoins, Math.round(bestSpeedRef.current));
      setHud((prev) => ({
        ...prev,
        mode: 'gameover',
        score: finalScore,
        bestScore: Math.max(prev.bestScore, finalScore),
        coins: prev.coins + earnedCoins,
      }));
      enemies = [];
      bullets = [];
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;
      hudTimer += dt;
      frameCount += 1;
      fpsAccum += dt;
      if (fpsAccum >= 0.4) {
        currentFps = frameCount / fpsAccum;
        frameCount = 0;
        fpsAccum = 0;
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(320, canvas.clientWidth || 720);
      const h = Math.max(280, canvas.clientHeight || 460);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const shakeX = shakeRef.current > 0.2 ? (Math.random() - 0.5) * shakeRef.current : 0;
      const shakeY = shakeRef.current > 0.2 ? (Math.random() - 0.5) * shakeRef.current : 0;
      shakeRef.current *= 0.86;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      const genre = GAME_CONFIG.genre;
      const keys = keysRef.current;
      const isPlaying = modeRef.current === 'playing';
      const tune = speedTune || 1;

      if (genre === 'racer') {
        const horizon = h * 0.4;
        const sky = ctx.createLinearGradient(0, 0, 0, horizon);
        sky.addColorStop(0, '#070B19');
        sky.addColorStop(1, '#1E1B4B');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, horizon + 2);

        const sunG = ctx.createRadialGradient(w * 0.5, horizon - 12, 10, w * 0.5, horizon - 12, 120);
        sunG.addColorStop(0, '#38BDF8');
        sunG.addColorStop(0.5, '#7C3AED');
        sunG.addColorStop(1, 'rgba(124,58,237,0)');
        ctx.fillStyle = sunG;
        ctx.beginPath();
        ctx.arc(w * 0.5, horizon - 12, 120, 0, Math.PI * 2);
        ctx.fill();

        const ground = ctx.createLinearGradient(0, horizon, 0, h);
        ground.addColorStop(0, '#0F172A');
        ground.addColorStop(1, '#020617');
        ctx.fillStyle = ground;
        ctx.fillRect(0, horizon, w, h - horizon);

        if (isPlaying) {
          const left = keys.ArrowLeft || keys.KeyA;
          const right = keys.ArrowRight || keys.KeyD;
          const boost = (keys.ShiftLeft || keys.ShiftRight || keys.ArrowUp || keys.KeyW) && nitroRef.current > 5;
          if (left) playerX = Math.max(-0.82, playerX - dt * 2.15);
          if (right) playerX = Math.min(0.82, playerX + dt * 2.15);
          if (boost) {
            speedRef.current = Math.min(340 * tune, speedRef.current + dt * 160);
            nitroRef.current = Math.max(0, nitroRef.current - dt * 32);
          } else {
            speedRef.current = Math.min(245 * tune, speedRef.current + dt * 45);
            nitroRef.current = Math.min(100, nitroRef.current + dt * 12);
          }
          if (speedRef.current > bestSpeedRef.current) bestSpeedRef.current = speedRef.current;
          scoreRef.current += dt * speedRef.current * 0.14;
          roadOffset += dt * (speedRef.current / 35);

          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            spawnTimer = Math.max(0.45, 1.05 / tune);
            enemies.push({
              x: (Math.random() - 0.5) * 1.4,
              y: 0,
              z: 1,
              vx: 0,
              vy: 0,
              hp: 1,
              kind: 'car',
              color: Math.random() > 0.45 ? '#F43F5E' : '#F59E0B',
            });
          }
        } else {
          roadOffset += dt * 2.4;
        }

        // Perspective road trapezoid
        const topW = w * 0.16;
        const botW = w * 0.92;
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.moveTo(w * 0.5 - topW * 0.5, horizon);
        ctx.lineTo(w * 0.5 + topW * 0.5, horizon);
        ctx.lineTo(w * 0.5 + botW * 0.5, h);
        ctx.lineTo(w * 0.5 - botW * 0.5, h);
        ctx.closePath();
        ctx.fill();

        // Neon road edges & stripes
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 - topW * 0.5, horizon);
        ctx.lineTo(w * 0.5 - botW * 0.5, h);
        ctx.moveTo(w * 0.5 + topW * 0.5, horizon);
        ctx.lineTo(w * 0.5 + botW * 0.5, h);
        ctx.stroke();

        for (let i = 0; i < 12; i++) {
          const z = ((i / 12 + roadOffset * 0.08) % 1);
          const pz = z * z;
          const y = horizon + pz * (h - horizon);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(248,250,252,0.55)' : 'rgba(56,189,248,0.3)';
          ctx.fillRect(w * 0.5 - 3 - pz * 4, y, 6 + pz * 8, 4 + pz * 14);
        }

        // Rivals
        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          en.z -= dt * (0.48 * tune + speedRef.current / 950);
          if (en.z <= 0.02) {
            enemies.splice(i, 1);
            continue;
          }
          const depth = 1 - en.z;
          const p = depth * depth;
          const sy = horizon + p * (h - horizon);
          const sx = w * 0.5 + en.x * (topW + p * (botW - topW)) * 0.45;
          const cw = 18 + p * 74;
          const ch = 10 + p * 44;
          ctx.fillStyle = en.color;
          ctx.fillRect(sx - cw * 0.5, sy - ch, cw, ch);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(sx - cw * 0.35, sy - ch * 0.8, cw * 0.7, ch * 0.35);

          if (isPlaying && en.z < 0.14 && Math.abs(en.x - playerX) < 0.28) {
            audioSynth.playHit();
            shakeRef.current = 18;
            spawnBurst(particlesRef.current, sx, sy - ch * 0.5, '#F43F5E', 24, 300);
            enemies.splice(i, 1);
            healthRef.current = Math.max(0, healthRef.current - 35);
            if (healthRef.current <= 0) endRun();
          }
        }

        // Player car
        const carX = w * 0.5 + playerX * (w * 0.34);
        const carY = h - 42;
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(carX - 36, carY - 22, 72, 26);
        ctx.fillStyle = '#7C3AED';
        ctx.fillRect(carX - 24, carY - 38, 48, 18);
        ctx.fillStyle = '#F43F5E';
        ctx.fillRect(carX - 30, carY - 12, 16, 6);
        ctx.fillRect(carX + 14, carY - 12, 16, 6);
        if (isPlaying && (keys.ArrowLeft || keys.ArrowRight || keys.KeyA || keys.KeyD)) {
          spawnBurst(particlesRef.current, carX + (playerX > 0 ? -24 : 24), carY + 2, '#F59E0B', 1, 90);
        }
      } else if (genre === 'football') {
        // Crisp stadium pitch & animated AI goalkeeper match simulator
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#064E3B');
        g.addColorStop(0.5, '#047857');
        g.addColorStop(1, '#065F46');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Pitch markings
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(w * 0.14, h * 0.16, w * 0.72, h * 0.28);
        ctx.strokeRect(w * 0.3, h * 0.16, w * 0.4, h * 0.12);

        // Goal net
        const goalLeft = w * 0.28;
        const goalW = w * 0.44;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 5;
        ctx.strokeRect(goalLeft, h * 0.08, goalW, h * 0.1);

        // AI Goalkeeper
        keeper.x += keeper.dir * dt * (165 * tune);
        if (keeper.x < goalLeft + 26) keeper.dir = 1;
        if (keeper.x > goalLeft + goalW - 26) keeper.dir = -1;
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(keeper.x - 22, h * 0.14, 44, 24);
        ctx.fillStyle = '#0F172A';
        ctx.fillText('GK', keeper.x - 8, h * 0.14 + 16);

        if (!ball.active) {
          ball.x = w * 0.5;
          ball.y = h * 0.82;
          if (isPlaying && pointerRef.current.down) {
            pointerRef.current.down = false;
            const dx = pointerRef.current.x - ball.x;
            const dy = pointerRef.current.y - ball.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            ball.vx = (dx / len) * 560 * tune;
            ball.vy = (dy / len) * 560 * tune;
            ball.active = true;
            audioSynth.playJump();
          }
        } else {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          // Save check
          if (ball.y <= h * 0.18 && ball.y >= h * 0.1 && Math.abs(ball.x - keeper.x) < 34) {
            audioSynth.playHit();
            shakeRef.current = 12;
            spawnBurst(particlesRef.current, ball.x, ball.y, '#F43F5E', 18, 240);
            ball.active = false;
            comboRef.current = 1;
            healthRef.current = Math.max(0, healthRef.current - 25);
            if (healthRef.current <= 0) endRun();
          } else if (ball.y <= h * 0.14) {
            if (ball.x > goalLeft && ball.x < goalLeft + goalW) {
              audioSynth.playGoalCheer();
              const pts = 150 * comboRef.current;
              scoreRef.current += pts;
              coinsRef.current += 40;
              comboRef.current += 1;
              shakeRef.current = 10;
              spawnBurst(particlesRef.current, ball.x, ball.y, '#F59E0B', 28, 300);
            } else {
              comboRef.current = 1;
            }
            ball.active = false;
          } else if (ball.x < 10 || ball.x > w - 10 || ball.y > h + 10) {
            ball.active = false;
          }
        }

        // Aim guide line
        if (isPlaying && !ball.active) {
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(ball.x, ball.y);
          ctx.lineTo(pointerRef.current.x, pointerRef.current.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Ball
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (genre === 'platformer') {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, w, h);

        const px = (w * 0.5) + playerX * (w * 0.4);
        if (isPlaying) {
          if (keys.ArrowLeft || keys.KeyA) playerX = Math.max(-0.95, playerX - dt * 1.45 * tune);
          if (keys.ArrowRight || keys.KeyD) playerX = Math.min(0.95, playerX + dt * 1.45 * tune);
          if ((keys.Space || keys.ArrowUp || keys.KeyW) && jumpsLeft > 0 && playerVy >= -40) {
            playerVy = -520;
            jumpsLeft -= 1;
            audioSynth.playJump();
            spawnBurst(particlesRef.current, px, playerY + 18, '#38BDF8', 10, 140);
          }
          playerVy += 1320 * dt;
          playerY += playerVy * dt;

          let grounded = false;
          for (const pl of platforms) {
            pl.x -= dt * 75 * tune;
            if (pl.x + pl.w < 0) pl.x = w + 40;
            if (playerVy >= 0 && px > pl.x - 14 && px < pl.x + pl.w + 14 && playerY + 18 >= pl.y && playerY + 18 <= pl.y + 22) {
              playerY = pl.y - 18;
              playerVy = 0;
              jumpsLeft = 2;
              grounded = true;
            }
          }
          if (playerY > h + 30) {
            audioSynth.playHit();
            endRun();
          } else if (grounded) {
            scoreRef.current += dt * 45;
          }
        }

        for (const pl of platforms) {
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(pl.x, pl.y, pl.w, 4);
        }
        ctx.fillStyle = '#8B5CF6';
        ctx.fillRect(px - 16, playerY - 18, 32, 36);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(px - 8, playerY - 10, 6, 6);
        ctx.fillRect(px + 2, playerY - 10, 6, 6);
      } else {
        // Cyber Arena Shooter & Reflex Arcade (60 FPS wave combat)
        ctx.fillStyle = '#090D1A';
        ctx.fillRect(0, 0, w, h);

        // Tactical grid
        ctx.strokeStyle = 'rgba(56,189,248,0.09)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx < w; gx += 48) {
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
        }
        for (let gy = 0; gy < h; gy += 48) {
          ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
        }

        const shipX = w * 0.5 + playerX * (w * 0.42);
        const shipY = h - 56;
        if (isPlaying) {
          if (keys.ArrowLeft || keys.KeyA) playerX = Math.max(-0.92, playerX - dt * 1.9 * tune);
          if (keys.ArrowRight || keys.KeyD) playerX = Math.min(0.92, playerX + dt * 1.9 * tune);
          fireCooldown -= dt;
          if ((keys.Space || pointerRef.current.down || elapsed > 0) && fireCooldown <= 0) {
            fireCooldown = 0.22 / tune;
            bullets.push({ x: shipX, y: shipY - 16, vx: 0, vy: -520 });
            audioSynth.playShoot();
          }
          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            spawnTimer = Math.max(0.35, 0.95 / tune);
            enemies.push({
              x: 36 + Math.random() * (w - 72),
              y: -20,
              z: 1,
              vx: (Math.random() - 0.5) * 60,
              vy: 95 + Math.random() * 90 * tune,
              hp: 1,
              kind: 'drone',
              color: Math.random() > 0.5 ? '#F43F5E' : '#A855F7',
            });
          }
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.y += b.vy * dt;
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(b.x - 3, b.y - 10, 6, 16);
          if (b.y < -20) bullets.splice(i, 1);
        }

        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          en.x += en.vx * dt;
          en.y += en.vy * dt;
          ctx.fillStyle = en.color;
          ctx.beginPath();
          ctx.arc(en.x, en.y, 16, 0, Math.PI * 2);
          ctx.fill();

          let hit = false;
          for (let j = bullets.length - 1; j >= 0; j--) {
            const b = bullets[j];
            if (Math.hypot(b.x - en.x, b.y - en.y) < 22) {
              bullets.splice(j, 1);
              hit = true;
              break;
            }
          }
          if (hit) {
            audioSynth.playScore();
            scoreRef.current += 50 * comboRef.current;
            comboRef.current = Math.min(8, comboRef.current + 1);
            spawnBurst(particlesRef.current, en.x, en.y, en.color, 16, 220);
            enemies.splice(i, 1);
            continue;
          }
          if (en.y > h - 20) {
            enemies.splice(i, 1);
            audioSynth.playHit();
            shakeRef.current = 12;
            comboRef.current = 1;
            healthRef.current = Math.max(0, healthRef.current - 25);
            if (healthRef.current <= 0) endRun();
          }
        }

        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(shipX, shipY - 20);
        ctx.lineTo(shipX - 18, shipY + 14);
        ctx.lineTo(shipX + 18, shipY + 14);
        ctx.closePath();
        ctx.fill();
      }

      stepAndDrawParticles(ctx, particlesRef.current, dt);
      ctx.restore();

      if (hudTimer >= 0.1) {
        hudTimer = 0;
        setHud({
          mode: modeRef.current,
          score: scoreRef.current,
          bestScore: Math.max(save.highScore, scoreRef.current),
          coins: coinsRef.current,
          health: healthRef.current,
          nitro: nitroRef.current,
          combo: comboRef.current,
          speedKmh: speedRef.current,
          fps: currentFps,
          level: save.unlockedLevel,
          muted: audioSynth.muted,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [save.highScore, save.unlockedLevel, speedTune]);

  return (
    <section
      data-section-id="hero"
      className="relative mx-auto flex w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 shadow-2xl"
    >
      <div className="relative h-[460px] w-full select-none overflow-hidden sm:h-[520px]">
        <canvas
          ref={canvasRef}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            pointerRef.current.x = e.clientX - rect.left;
            pointerRef.current.y = e.clientY - rect.top;
          }}
          onPointerDown={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            pointerRef.current.x = e.clientX - rect.left;
            pointerRef.current.y = e.clientY - rect.top;
            pointerRef.current.down = true;
          }}
          onPointerUp={() => {
            pointerRef.current.down = false;
          }}
          className="h-full w-full block cursor-crosshair"
        />

        <div className="absolute inset-x-0 top-0">
          <GameHud hud={hud} isAr={isAr} onToggleMute={toggleMute} onRestart={startGame} />
        </div>

        {/* Health & Nitro Bars */}
        {hud.mode === 'playing' && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 flex items-center justify-between gap-4">
            <div className="w-36 rounded-xl border border-white/15 bg-slate-950/70 p-2 backdrop-blur-md">
              <div className="mb-1 text-[10px] font-bold text-rose-300">{isAr ? 'الصحة' : 'SHIELD / HP'}</div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-gradient-to-r from-rose-500 to-emerald-400" style={{ width: hud.health + '%' }} />
              </div>
            </div>
            <div className="rounded-xl border border-white/15 bg-slate-950/70 px-3 py-1.5 text-[11px] font-semibold text-slate-200 backdrop-blur-md">
              {GAME_CONFIG.genre === 'football'
                ? isAr ? 'انقر في المرمى للتسديد!' : 'Click inside the goal to shoot!'
                : isAr ? 'الأسهم / WASD للحركة · Space' : 'Arrows / WASD to move · Space'}
            </div>
          </div>
        )}

        {/* Title & Game Over Overlay */}
        {hud.mode !== 'playing' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/65 p-6 text-center backdrop-blur-sm">
            <div className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-sky-300">
              Endlock Studio · 60 FPS Engine
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
              {isAr ? GAME_CONFIG.titleAr : GAME_CONFIG.titleEn}
            </h1>
            <p className="max-w-md text-xs text-slate-300 sm:text-sm">
              {hud.mode === 'gameover'
                ? (isAr ? 'نتيجتك النهائية: ' : 'Final Score: ') + Math.floor(hud.score).toLocaleString()
                : isAr ? GAME_CONFIG.subtitleAr : GAME_CONFIG.subtitleEn}
            </p>

            {lastPack && (
              <div className="flex flex-wrap justify-center gap-2">
                {lastPack.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border-2 bg-slate-900 px-3 py-2 text-start text-white"
                    style={{ borderColor: c.color }}
                  >
                    <div className="font-mono text-lg font-black" style={{ color: c.color }}>{c.ovr}</div>
                    <div className="text-xs font-bold">{c.name}</div>
                    <div className="text-[10px] text-slate-400">{c.rarity} · {c.position}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={startGame}
                className="rounded-2xl bg-gradient-to-r from-sky-500 to-violet-600 px-7 py-3 text-sm font-extrabold text-white shadow-[0_8px_28px_rgba(56,189,248,0.35)] transition hover:brightness-110"
              >
                {hud.mode === 'gameover' ? (isAr ? 'العب مجدداً' : 'Play Again') : (isAr ? 'ابدأ اللعب الآن' : 'Play Now')}
              </button>
              <button
                type="button"
                onClick={handleOpenPackNow}
                className="rounded-2xl border border-amber-400/50 bg-amber-500/15 px-5 py-3 text-sm font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                {isAr ? 'فتح بكج (' + GAME_CONFIG.packCostCoins + ')' : 'Open Pack (' + GAME_CONFIG.packCostCoins + ')'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Touch Controls Strip for Mobile */}
      <div data-section-id="catalog" className="flex items-center justify-between gap-2 border-t border-slate-800 bg-slate-900 px-4 py-2.5 sm:hidden">
        <button
          type="button"
          onPointerDown={() => { keysRef.current.ArrowLeft = true; }}
          onPointerUp={() => { keysRef.current.ArrowLeft = false; }}
          className="flex-1 rounded-xl bg-slate-800 py-3 text-xs font-bold text-white"
        >
          ◀
        </button>
        <button
          type="button"
          onPointerDown={() => { keysRef.current.Space = true; }}
          onPointerUp={() => { keysRef.current.Space = false; }}
          className="flex-1 rounded-xl bg-sky-600 py-3 text-xs font-bold text-white"
        >
          ACTION
        </button>
        <button
          type="button"
          onPointerDown={() => { keysRef.current.ArrowRight = true; }}
          onPointerUp={() => { keysRef.current.ArrowRight = false; }}
          className="flex-1 rounded-xl bg-slate-800 py-3 text-xs font-bold text-white"
        >
          ▶
        </button>
      </div>
    </section>
  );
};
`;

  files['src/App.tsx'] = `import React, { useState } from 'react';
import { GAME_CONFIG } from './game/config';
import { rollFootballPack } from './game/contentData';
import { appendOwnedCards, loadGameSave, persistGameSave, resetGameSave } from './game/saveStore';
import type { FootballCard, GameSaveData } from './game/types';
import { GameStage } from './components/GameStage';
import { GameStatsDashboard } from './components/GameStatsDashboard';

export default function App() {
  const isAr = ${isAr ? 'true' : 'false'};
  const [role, setRole] = useState<'customer' | 'owner'>('${graph.roles.activeRole}');
  const [save, setSave] = useState<GameSaveData>(() => loadGameSave());
  const [speedTune, setSpeedTune] = useState<number>(1.0);

  const handleScoreCommit = (score: number, coinsEarned: number, bestSpeed: number) => {
    setSave((prev) => {
      const next: GameSaveData = {
        ...prev,
        highScore: Math.max(prev.highScore, score),
        coins: prev.coins + coinsEarned,
        matchesPlayed: prev.matchesPlayed + 1,
        bestSpeedKmh: Math.max(prev.bestSpeedKmh, bestSpeed),
        updatedAt: Date.now(),
      };
      persistGameSave(next);
      return next;
    });
  };

  const handleCardsPulled = (cards: FootballCard[], cost: number) => {
    setSave((prev) => appendOwnedCards({ ...prev, coins: Math.max(0, prev.coins - cost) }, cards));
  };

  const handleOpenPackFromStats = () => {
    if (save.coins < GAME_CONFIG.packCostCoins) return;
    handleCardsPulled(rollFootballPack(3), GAME_CONFIG.packCostCoins);
  };

  const handleReset = () => {
    setSave(resetGameSave());
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="min-h-screen bg-[#070B19] text-white">
      <nav
        data-section-id="navbar"
        className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur-md"
      >
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-sky-500 to-violet-600" />
          <div>
            <div className="text-sm font-extrabold">{isAr ? GAME_CONFIG.titleAr : GAME_CONFIG.titleEn}</div>
            <div className="text-[10px] text-slate-400">Endlock Studio · Unified Game Engine</div>
          </div>
        </div>
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setRole('customer')}
            className={'rounded-lg px-3 py-1.5 ' + (role === 'customer' ? 'bg-sky-500 text-slate-950' : 'text-slate-300')}
          >
            {isAr ? 'اللعب' : 'Play Game'}
          </button>
          <button
            type="button"
            onClick={() => setRole('owner')}
            className={'rounded-lg px-3 py-1.5 ' + (role === 'owner' ? 'bg-violet-500 text-white' : 'text-slate-300')}
          >
            {isAr ? 'الإحصائيات والبطاقات' : 'Stats & Packs'}
          </button>
        </div>
      </nav>

      <main data-section-id="checkout" className="p-4 sm:p-6">
        {role === 'customer' ? (
          <GameStage
            save={save}
            isAr={isAr}
            speedTune={speedTune}
            onScoreCommit={handleScoreCommit}
            onCardsPulled={handleCardsPulled}
          />
        ) : (
          <GameStatsDashboard
            save={save}
            isAr={isAr}
            speedTune={speedTune}
            onSpeedTuneChange={setSpeedTune}
            onOpenPack={handleOpenPackFromStats}
            onResetSave={handleReset}
          />
        )}
      </main>
    </div>
  );
}
`;

  files['manifest.json'] = JSON.stringify(
    {
      name: title,
      short_name: title.slice(0, 18),
      description: subtitle,
      start_url: '/',
      display: 'standalone',
      background_color: '#070B19',
      theme_color: '#38BDF8',
      dir: isAr ? 'rtl' : 'ltr',
      lang,
    },
    null,
    2
  );

  files['schema.sql'] = `-- Game Leaderboard & Pack Collection Schema (Neon / Supabase PostgreSQL)
CREATE TABLE IF NOT EXISTS ${graph.id}_scores (
  id BIGSERIAL PRIMARY KEY,
  player_name TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ${graph.id}_cards (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  card_name TEXT NOT NULL,
  rarity TEXT NOT NULL,
  ovr INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

  return files;
}
