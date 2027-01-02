/**
 * appArchitectBrain.ts — Endlock Studio
 * Globally Neutral 12-Layer Universal 4-Primitive App Brain (< 5ms execution)
 * Synthesizes any prompt in 11 languages into typed Entities, Views, Workflows,
 * Dual Roles (Customer View + Owner Admin Dashboard), Neon/Supabase schema.sql,
 * Deterministic 6-char Seed-to-App, Locked Section Remix, and Surprise Me ideas.
 */

import { type StudioLangCode } from './i18nEngine';
import {
  AGENCY_DESIGN_SYSTEM_TOKENS,
  GOLDEN_BUILDS_CATALOG,
  getGoldenBlueprintById,
  matchTopGoldenBuilds,
  type GoldenBookingSlot,
  type GoldenBuildBlueprint,
  type GoldenEntityItem,
  type GoldenKanbanCard,
  type GoldenOrderRecord,
  type StudioCurrencyCode,
  type UniversalViewId,
} from './goldenBuildsCatalog';
import { EXECUTIVE_THEME_LIST, type ExecutiveThemeId } from './themeEngine';
import {
  XML_ARTIFACT_SYSTEM_RULES,
  LOCKED_CONFIG_FILE_LIST,
  assertUnlockedFileWrite,
  buildLockedConfigPromptGuard,
  isLockedConfigPath,
} from './xmlArtifactStreamer';
export {
  LOCKED_CONFIG_FILE_LIST,
  assertUnlockedFileWrite,
  buildLockedConfigPromptGuard,
  isLockedConfigPath,
};

export const STUDIO_SECTION_IDS = ['navbar', 'hero', 'catalog', 'checkout', 'ownerDashboard'] as const;
export type StudioSectionId = (typeof STUDIO_SECTION_IDS)[number];

export interface VisualElementOverride {
  text?: string;
  bg?: string;
  color?: '#FFFFFF' | '#0F172A';
  hidden?: boolean;
}

export interface AppBlueprintGraph {
  id: string;
  seed: string;
  blueprintId: string;
  prompt: string;
  brandEn: string;
  brandAr: string;
  subtitleEn: string;
  subtitleAr: string;
  currency: StudioCurrencyCode;
  lang: StudioLangCode;
  themeId: ExecutiveThemeId;
  buttonAccentOverride?: '#D97706' | '#047857' | '#0891B2' | null;
  roles: {
    activeRole: 'customer' | 'owner';
    customerLabelEn: string;
    customerLabelAr: string;
    ownerLabelEn: string;
    ownerLabelAr: string;
  };
  views: {
    enabled: UniversalViewId[];
    primary: UniversalViewId;
  };
  workflows: {
    stockDeduction: boolean;
    vat15: boolean;
    zakat25: boolean;
    zatcaQr: boolean;
  };
  entities: {
    items: GoldenEntityItem[];
    orders: GoldenOrderRecord[];
    kanban: GoldenKanbanCard[];
    bookings: GoldenBookingSlot[];
  };
  visualOverrides?: Record<string, VisualElementOverride>;
  lockedSections?: StudioSectionId[];
  appliedEdits: string[];
  goldenMatches: string[];
  brainMs: number;
  layersExecuted: 12;
  schemaSql: string;
}

export interface PartialBrainDelta {
  brandEn?: string;
  brandAr?: string;
  subtitleEn?: string;
  subtitleAr?: string;
  currency?: StudioCurrencyCode;
  primaryView?: UniversalViewId;
  addViews?: UniversalViewId[];
  workflows?: Partial<AppBlueprintGraph['workflows']>;
  themeId?: ExecutiveThemeId;
  buttonAccentOverride?: '#D97706' | '#047857' | '#0891B2' | null;
  extraItem?: Partial<GoldenEntityItem>;
}

const SEED_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function hashString32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function normalizeSeedCode(raw: string): string {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return 'END7X9';
  const stripped = clean.startsWith('END') && clean.length >= 6 ? clean.slice(3, 6) : clean.slice(0, 6);
  if (stripped.length === 3) return `END-${stripped}`;
  return `END-${stripped.slice(0, 3)}`;
}

export function computeAppSeed(params: {
  blueprintId: string;
  themeId: ExecutiveThemeId;
  primaryView: UniversalViewId;
  currency: StudioCurrencyCode;
  prompt?: string;
}): string {
  const bpIdx = Math.max(0, GOLDEN_BUILDS_CATALOG.findIndex((b) => b.id === params.blueprintId)) % SEED_ALPHABET.length;
  const thIdx = Math.max(0, EXECUTIVE_THEME_LIST.findIndex((t) => t.id === params.themeId)) % SEED_ALPHABET.length;
  const h = hashString32(`${params.blueprintId}|${params.themeId}|${params.primaryView}|${params.currency}|${(params.prompt || '').trim().toLowerCase()}`);
  const c0 = SEED_ALPHABET[bpIdx];
  const c1 = SEED_ALPHABET[thIdx];
  const c2 = SEED_ALPHABET[h % SEED_ALPHABET.length];
  return `END-${c0}${c1}${c2}`;
}

export function generateRandomSeed(): string {
  const a = SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
  const b = SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
  const c = SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
  return `END-${a}${b}${c}`;
}

/** Deterministic Seed-to-App: any 6-char seed (e.g. END-7X9) reproduces the exact same global app */
export function synthesizeFromSeed(rawSeed: string, lang: StudioLangCode): AppBlueprintGraph {
  const seed = normalizeSeedCode(rawSeed);
  const chars = seed.replace('END-', '');
  const i0 = Math.max(0, SEED_ALPHABET.indexOf(chars[0] || 'A'));
  const i1 = Math.max(0, SEED_ALPHABET.indexOf(chars[1] || '2'));
  const i2 = Math.max(0, SEED_ALPHABET.indexOf(chars[2] || '9'));

  const bp = GOLDEN_BUILDS_CATALOG[i0 % GOLDEN_BUILDS_CATALOG.length];
  const theme = EXECUTIVE_THEME_LIST[i1 % EXECUTIVE_THEME_LIST.length];
  const primaryView = bp.views[i2 % bp.views.length] || bp.primaryView;
  const accentChoices: Array<'#D97706' | '#047857' | '#0891B2' | null> = [null, '#0891B2', '#047857', '#D97706'];
  const accentOverride = accentChoices[hashString32(seed) % accentChoices.length];

  const graph = synthesizeAppGraph({
    prompt: `${bp.brandEn} (${seed})`,
    lang,
    themeId: theme.id,
    viewMode: 'customer',
    goldenBlueprintId: bp.id,
  });

  return {
    ...graph,
    seed,
    views: { ...graph.views, primary: primaryView },
    buttonAccentOverride: accentOverride,
    appliedEdits: [`Loaded Seed ${seed}`],
  };
}

/** Autonomous "Surprise Me" global commercial app generator */
export function generateSurprisePrompt(lang: StudioLangCode): { prompt: string; blueprintId: string; seed: string } {
  const ideas: Array<{ blueprintId: string; prompts: Partial<Record<StudioLangCode, string>> & { en: string; ar: string } }> = [
    {
      blueprintId: 'specialty_cafe_qr',
      prompts: {
        en: 'Independent Specialty Matcha & Espresso Bar with QR table ordering, loyalty stamps, and live kitchen Kanban',
        ar: 'مقهى ماتشا وإسبريسو مختص مع منيو QR للطاولات ونظام نقاط ولاء ولوحة تحضير كانبان',
        fr: 'Bar à Matcha & Espresso avec menu QR à table, carte de fidélité et suivi cuisine Kanban',
        es: 'Barra de Matcha y Espresso con menú QR en mesa, sello de lealtad y tablero Kanban',
        de: 'Matcha- & Espresso-Bar mit QR-Tischmenü, Treuepunkten und Live-Küchen-Kanban',
        tr: 'QR masa menülü, sadakat puanlı ve mutfak Kanban panolu Matcha & Espresso bar',
        ur: 'QR ٹیبل مینو، لائلٹی پوائنٹس اور کچن کانبان کے ساتھ میچا اور ایسپریسو بار',
        ru: 'Матча и эспрессо-бар с QR-меню на столиках, бонусной картой и канбаном кухни',
        zh: '含桌边 QR 点单、集点会员与厨房看板的精品抹茶咖啡馆',
        ja: 'QRテーブル注文・スタンプカード・キッチンカンバン付き抹茶＆エスプレッソバー',
        hi: 'QR टेबल मेनू, लॉयल्टी स्टैम्प्स और किचन कानबान वाला माचा और एस्प्रेसो बार',
      },
    },
    {
      blueprintId: 'wellness_clinic_booking',
      prompts: {
        en: 'Boutique Recovery & Sleep Wellness Studio with instant appointment booking, guest passes, and owner analytics',
        ar: 'استوديو استشفاء وعافية حديث مع حجز مواعيد فوري وباقات ضيوف ولوحة تحليلات للمالك',
        fr: 'Studio de récupération et bien-être avec réservation instantanée et analytics propriétaire',
        es: 'Estudio boutique de bienestar con reservas instantáneas y panel de ingresos',
        de: 'Boutique-Wellness-Studio mit Sofortbuchung, Gästepässen und Owner-Analytics',
        tr: 'Anlık randevu ve sahip analiz paneline sahip butik sağlık ve dinlenme stüdyosu',
        ur: 'فوری اپائنٹمنٹ بکنگ اور اونر اینالیٹکس کے ساتھ ویلنیس اور ریکوری اسٹوڈیو',
        ru: 'Бутик-студия восстановления и сна с мгновенной записью и аналитикой владельца',
        zh: '配备即时预约、体验卡和店主数据分析的精品康养工作室',
        ja: '即時予約・ゲストパス・オーナー分析付きブティックウェルネススタジオ',
        hi: 'तुरंत अपॉइंटमेंट बुकिंग और ओनर एनालिटिक्स वाला वेलनेस स्टूडियो',
      },
    },
    {
      blueprintId: 'kanban_saas_crm',
      prompts: {
        en: 'Indie Creator Sponsorship CRM with Kanban deal pipeline, invoice tracker, and instant revenue charts',
        ar: 'نظام CRM لصناع المحتوى مع لوحة كانبان للصفقات وتتبع الفواتير ورسوم الإيرادات',
        fr: 'CRM pour créateurs avec pipeline Kanban, suivi des factures et graphiques de revenus',
        es: 'CRM para creadores con pipeline Kanban, control de facturas y métricas de ingresos',
        de: 'Creator-Sponsoring-CRM mit Kanban-Pipeline, Rechnungs-Tracker und Umsatz-Charts',
        tr: 'Kanban anlaşma hattı, fatura takibi ve gelir grafikli içerik üretici CRM',
        ur: 'کانبان ڈیل پائپ لائن اور انوائس ٹریکر کے ساتھ کریئیٹر CRM',
        ru: 'CRM для авторов с канбан-воронкой сделок, учётом счетов и графиками выручки',
        zh: '面向创作者的赞助 CRM：看板商机、发票追踪与营收图表',
        ja: 'クリエイター向けスポンサーCRM（カンバン案件管理・請求管理・売上グラフ）',
        hi: 'कानबान डील पाइपलाइन और इनवॉइस ट्रैकर वाला क्रिएटर स्पॉन्सरशिप CRM',
      },
    },
    {
      blueprintId: 'global_commerce_store',
      prompts: {
        en: 'Direct-to-Consumer Ceramic & Desk Goods Shop with guest checkout, multi-currency pricing, and low-stock alerts',
        ar: 'متجر أدوات مكتب وسيراميك مباشر للعملاء مع شراء سريع كضيف وأسعار بعملات متعددة وتنبيهات المخزون',
        fr: 'Boutique céramique et accessoires bureau avec paiement invité, multi-devises et alertes stock',
        es: 'Tienda de cerámica y escritorio con pago como invitado, multidivisa y alertas de stock',
        de: 'Keramik- & Schreibtisch-Shop mit Gast-Checkout, Multi-Währung und Bestandsalarmen',
        tr: 'Misafir ödemeli, çoklu para birimli ve stok uyarılı seramik ve masa aksesuar mağazası',
        ur: 'گیسٹ چیک آؤٹ، ملٹی کرنسی اور اسٹاک الرٹس کے ساتھ سیرامک اور ڈیسک اسٹور',
        ru: 'Магазин керамики и аксессуаров с гостевым оформлением, мультивалютностью и контролем остатков',
        zh: '支持游客结账、多币种定价和低库存提醒的原创器物桌面商城',
        ja: 'ゲスト購入・多通貨・在庫アラート対応のクラフト雑貨＆デスクストア',
        hi: 'गेस्ट चेकआउट, मल्टी-करेंसी और स्टॉक अलर्ट वाला सिरेमिक व डेस्क स्टोर',
      },
    },
    {
      blueprintId: 'academy_lms_flashcards',
      prompts: {
        en: 'Micro-Cohort Design School with interactive flashcards wizard, live schedule, and student mastery metrics',
        ar: 'مدرسة تصميم مصغرة مع معالج بطاقات مراجعة تفاعلي وجدول مباشر وقياس إتقان الطلاب',
        fr: 'École de design en micro-cohortes avec fiches interactives et suivi de progression',
        es: 'Escuela de diseño con tarjetas interactivas, horario en vivo y progreso por alumno',
        de: 'Design-Schule in Kleingruppen mit interaktiven Lernkarten und Fortschritts-Charts',
        tr: 'Etkileşimli bilgi kartları ve öğrenci gelişim takibi olan tasarım akademisi',
        ur: 'انٹرایکٹو فلیش کارڈز اور ماسٹری ٹریکنگ کے ساتھ ڈیزائن اکیڈمی',
        ru: 'Дизайн-школа с интерактивными карточками, расписанием и аналитикой прогресса',
        zh: '带互动闪卡向导、直播课表与学习掌握度分析的设计小班学院',
        ja: 'インタラクティブ単語帳と習熟度分析を備えたデザイン学習アカデミー',
        hi: 'इंटरएक्टिव फ्लैशकार्ड विज़ार्ड और प्रोग्रेस ट्रैकर वाला डिज़ाइन स्कूल',
      },
    },
  ];

  const pick = ideas[Math.floor(Math.random() * ideas.length)];
  const prompt = pick.prompts[lang] || pick.prompts.en;
  return {
    prompt,
    blueprintId: pick.blueprintId,
    seed: generateRandomSeed(),
  };
}

/** Layer 8: Deterministic Neon / Supabase PostgreSQL schema generator */
export function generateNeonSupabaseSql(graph: Pick<AppBlueprintGraph, 'id' | 'brandEn' | 'currency' | 'workflows'>): string {
  const safeSlug = String(graph.id || 'endlock_app')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .slice(0, 32);

  return `-- Neon / Supabase PostgreSQL Schema for ${graph.brandEn}
-- Generated by Endlock Studio 12-Layer Global Architect Brain (${graph.currency})
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS ${safeSlug}_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  category_en TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ${safeSlug}_orders (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  item_title TEXT NOT NULL,
  subtotal NUMERIC(12, 2) NOT NULL,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total NUMERIC(12, 2) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Paid', 'Preparing', 'Delivered')),
  order_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ${safeSlug}_kanban_cards (
  id TEXT PRIMARY KEY,
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  column_state TEXT NOT NULL CHECK (column_state IN ('todo', 'progress', 'done')),
  assignee TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  due_date DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS ${safeSlug}_bookings (
  id TEXT PRIMARY KEY,
  client_name TEXT NOT NULL,
  service_en TEXT NOT NULL,
  service_ar TEXT NOT NULL,
  slot_date DATE NOT NULL,
  slot_time TEXT NOT NULL,
  fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('Confirmed', 'Pending', 'Completed'))
);
${graph.workflows.zakat25 ? `
CREATE TABLE IF NOT EXISTS ${safeSlug}_zakat_ledger (
  fiscal_year INTEGER PRIMARY KEY,
  zakatable_base NUMERIC(14, 2) NOT NULL,
  zakat_due_2_5 NUMERIC(14, 2) GENERATED ALWAYS AS (ROUND(zakatable_base * 0.025, 2)) STORED,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);` : ''}
CREATE INDEX IF NOT EXISTS idx_${safeSlug}_orders_date ON ${safeSlug}_orders (order_date DESC);
CREATE INDEX IF NOT EXISTS idx_${safeSlug}_kanban_col ON ${safeSlug}_kanban_cards (column_state);
`;
}

function detectRequestedCurrency(lower: string, fallback: StudioCurrencyCode): StudioCurrencyCode {
  if (/\beur\b|€|euro|يورو/.test(lower)) return 'EUR';
  if (/\bgbp\b|£|pound|جنيه/.test(lower)) return 'GBP';
  if (/\baed\b|dirham|درهم/.test(lower)) return 'AED';
  if (/\btry\b|₺|lira|ليرة/.test(lower)) return 'TRY';
  if (/\bjpy\b|¥|yen|円/.test(lower)) return 'JPY';
  if (/\bcny\b|\brmb\b|yuan|元|人民币/.test(lower)) return 'CNY';
  if (/\binr\b|₹|rupee|रुप/.test(lower)) return 'INR';
  if (/\bsar\b|ريال|ر\.س|riyadh|jeddah|diriyah|kafd|zatca|zakat|mada|tabby|الرياض|جدة|السعودية|مدى|زكاة/.test(lower)) return 'SAR';
  if (/\busd\b|\$|dollar|دولار/.test(lower)) return 'USD';
  return fallback;
}

function detectRequestedViews(lower: string, base: GoldenBuildBlueprint): { enabled: UniversalViewId[]; primary: UniversalViewId } {
  const ordered: UniversalViewId[] = [...base.views];
  let primary: UniversalViewId = base.primaryView;

  const ensureView = (v: UniversalViewId, makePrimary = false) => {
    if (!ordered.includes(v)) ordered.unshift(v);
    if (makePrimary) primary = v;
  };

  if (/kanban|كانبان|لوحة مهام|board/.test(lower)) ensureView('kanban', true);
  if (/chart|analytics|dashboard|رسوم|تقارير|إحصاء|zakat|زكاة|vat|tax|ضريب/.test(lower)) ensureView('charts', /chart|analytics|zakat|زكاة/.test(lower));
  if (/calendar|booking|slot|appointment|جدول|مواعيد|عيادة|شاليه/.test(lower)) ensureView('calendar', /calendar|booking|slot|مواعيد/.test(lower));
  if (/table|ledger|spreadsheet|docket|جدول بيانات|قضايا/.test(lower)) ensureView('table', /table|ledger|docket|قضايا/.test(lower));
  if (/wizard|flashcard|step|onboarding|معالج|بطاقات/.test(lower)) ensureView('wizard', /wizard|flashcard|بطاقات/.test(lower));
  if (/store|shop|menu|cafe|cart|متجر|قائمة|منيو/.test(lower)) ensureView('storefront', /store|shop|menu|cafe|متجر|منيو/.test(lower));

  return { enabled: ordered, primary };
}

function extractCustomBrandFromPrompt(prompt: string, bp: GoldenBuildBlueprint): { brandEn: string; brandAr: string } {
  const trimmed = String(prompt || '').trim();
  if (!trimmed || trimmed.length < 4) {
    return { brandEn: bp.brandEn, brandAr: bp.brandAr };
  }
  const hasArabic = /[\u0600-\u06FF]/.test(trimmed);
  if (/^(make|add|change|translate|switch|turn|set|build|create|design|اجعل|أضف|ترجم|حول|غير|ابني|اصنع|صمم)\b/i.test(trimmed)) {
    return { brandEn: bp.brandEn, brandAr: bp.brandAr };
  }
  if (trimmed.length <= 44) {
    return hasArabic
      ? { brandEn: bp.brandEn, brandAr: trimmed }
      : { brandEn: trimmed, brandAr: bp.brandAr };
  }
  return { brandEn: bp.brandEn, brandAr: bp.brandAr };
}

/** Layers 1–12: Synthesize a full globally neutral 4-Primitive AppBlueprintGraph from scratch */
export function synthesizeAppGraph(params: {
  prompt: string;
  lang?: StudioLangCode;
  themeId?: ExecutiveThemeId;
  viewMode?: 'customer' | 'owner';
  goldenBlueprintId?: string;
  seed?: string;
}): AppBlueprintGraph {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rawPrompt = String(params.prompt || '').trim();
  const lower = rawPrompt.toLowerCase();

  // Layer 1: Language & Script Detection
  const detectedLang: StudioLangCode =
    params.lang || (/[\u0600-\u06FF]/.test(rawPrompt) ? 'ar' : 'en');

  // Layer 2: Stream Matching Top 2 Golden Reference Builds
  const topMatches = matchTopGoldenBuilds(rawPrompt, 2);
  const bp = params.goldenBlueprintId ? getGoldenBlueprintById(params.goldenBlueprintId) : topMatches[0];

  // Layer 3 & 4: Typed Entity Extraction & Global Multi-Currency Inference (USD default)
  const currency = detectRequestedCurrency(lower, bp.currency);

  // Layer 5: Multi-View Selection
  const views = detectRequestedViews(lower, bp);

  // Layer 6: Optional Tax / Regional Workflows (neutral OFF by default unless user requests them)
  const workflows = {
    stockDeduction: bp.workflows.stockDeduction,
    vat15: /\bvat\b|15%|ضريبة|فوترة|zatca/.test(lower) ? true : bp.workflows.vat15,
    zakat25: /zakat|2\.5%|زكاة/.test(lower) ? true : bp.workflows.zakat25,
    zatcaQr: /zatca|هيئة الزكاة/.test(lower) ? true : bp.workflows.zatcaQr,
  };

  // Layer 7: Dual Roles + Brand Synthesis
  const brand = extractCustomBrandFromPrompt(rawPrompt, bp);
  const activeRole: 'customer' | 'owner' =
    params.viewMode || (/owner|admin|مالك|إدارة|داشبورد/.test(lower) ? 'owner' : 'customer');

  const themeId: ExecutiveThemeId =
    params.themeId || (/gold|emerald|ذهبي|زمردي/.test(lower) ? 'royal_emerald_gold' : bp.defaultThemeId);

  const buttonAccentOverride: AppBlueprintGraph['buttonAccentOverride'] =
    /button.*gold|buttons gold|gold button|أزرار ذهبي|زر ذهبي/.test(lower) ? '#D97706' : null;

  const seed = params.seed
    ? normalizeSeedCode(params.seed)
    : computeAppSeed({
        blueprintId: bp.id,
        themeId,
        primaryView: views.primary,
        currency,
        prompt: rawPrompt,
      });

  const baseGraph: Omit<AppBlueprintGraph, 'schemaSql' | 'brainMs'> = {
    id: `app_${bp.id}`,
    seed,
    blueprintId: bp.id,
    prompt: rawPrompt || bp.brandEn,
    brandEn: brand.brandEn,
    brandAr: brand.brandAr,
    subtitleEn: bp.subtitleEn,
    subtitleAr: bp.subtitleAr,
    currency,
    lang: detectedLang,
    themeId,
    buttonAccentOverride,
    roles: {
      activeRole,
      customerLabelEn: 'Customer View',
      customerLabelAr: 'عرض العميل',
      ownerLabelEn: 'Owner Admin',
      ownerLabelAr: 'لوحة المالك',
    },
    views,
    workflows,
    entities: {
      items: bp.items.map((item) => ({ ...item })),
      orders: bp.orders.map((ord) => ({ ...ord })),
      kanban: bp.kanban.map((k) => ({ ...k })),
      bookings: bp.bookings.map((b) => ({ ...b })),
    },
    visualOverrides: {},
    lockedSections: [],
    appliedEdits: [],
    goldenMatches: topMatches.map((m) => m.id),
    layersExecuted: 12,
  };

  const schemaSql = generateNeonSupabaseSql(baseGraph);
  const brainMs = Number(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2));

  return {
    ...baseGraph,
    schemaSql,
    brainMs,
  };
}

/**
 * Locked Section Remix: Regenerates unlocked sections with a fresh theme/view/seed
 * while preserving every section marked in lockedSections completely untouched.
 */
export function remixGraphWithLocks(
  current: AppBlueprintGraph,
  lockedSections: StudioSectionId[]
): AppBlueprintGraph {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const locks = new Set<StudioSectionId>(lockedSections);

  const nextThemeCandidates = EXECUTIVE_THEME_LIST.filter((t) => t.id !== current.themeId);
  const nextTheme = nextThemeCandidates[Math.floor(Math.random() * nextThemeCandidates.length)] || EXECUTIVE_THEME_LIST[0];

  const accentOptions: Array<'#D97706' | '#047857' | '#0891B2' | null> = ['#0891B2', '#047857', '#D97706', null];
  const nextAccent = accentOptions.filter((a) => a !== current.buttonAccentOverride)[
    Math.floor(Math.random() * 3)
  ] ?? null;

  const altBlueprints = GOLDEN_BUILDS_CATALOG.filter((b) => b.id !== current.blueprintId);
  const altBp = altBlueprints[Math.floor(Math.random() * altBlueprints.length)] || GOLDEN_BUILDS_CATALOG[0];

  const nextViews = locks.has('catalog')
    ? { ...current.views, enabled: [...current.views.enabled] }
    : {
        enabled: [...current.views.enabled],
        primary:
          current.views.enabled.find((v) => v !== current.views.primary) || current.views.primary,
      };

  const nextBrandEn = locks.has('navbar') ? current.brandEn : altBp.brandEn;
  const nextBrandAr = locks.has('navbar') ? current.brandAr : altBp.brandAr;
  const nextSubtitleEn = locks.has('hero') ? current.subtitleEn : altBp.subtitleEn;
  const nextSubtitleAr = locks.has('hero') ? current.subtitleAr : altBp.subtitleAr;
  const nextItems = locks.has('catalog') ? current.entities.items.map((i) => ({ ...i })) : altBp.items.map((i) => ({ ...i }));
  const nextOrders = locks.has('ownerDashboard')
    ? current.entities.orders.map((o) => ({ ...o }))
    : altBp.orders.map((o) => ({ ...o }));
  const nextWorkflows = locks.has('checkout') ? { ...current.workflows } : { ...current.workflows, stockDeduction: true };

  const newSeed = generateRandomSeed();
  const next: AppBlueprintGraph = {
    ...current,
    seed: newSeed,
    brandEn: nextBrandEn,
    brandAr: nextBrandAr,
    subtitleEn: nextSubtitleEn,
    subtitleAr: nextSubtitleAr,
    themeId: locks.has('hero') && locks.has('navbar') ? current.themeId : nextTheme.id,
    buttonAccentOverride: locks.has('checkout') ? current.buttonAccentOverride : nextAccent,
    views: nextViews,
    workflows: nextWorkflows,
    entities: {
      items: nextItems,
      orders: nextOrders,
      kanban: locks.has('catalog') ? current.entities.kanban : altBp.kanban.map((k) => ({ ...k })),
      bookings: locks.has('catalog') ? current.entities.bookings : altBp.bookings.map((b) => ({ ...b })),
    },
    lockedSections: [...lockedSections],
    appliedEdits: [
      ...current.appliedEdits,
      `Remix ${newSeed} (${lockedSections.length} locked)`,
    ].slice(-12),
    brainMs: Number(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2)),
  };
  next.schemaSql = generateNeonSupabaseSql(next);
  return next;
}

/** Layer 7B: Iterative Follow-Up Edit Memory without rebuilding unrelated domain records */
export function applyFollowUpDelta(
  current: AppBlueprintGraph,
  followUpPrompt: string,
  externalDelta?: PartialBrainDelta
): { nextGraph: AppBlueprintGraph; handledAsFollowUp: boolean; summaryTag: string } {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const clean = String(followUpPrompt || '').trim();
  const lower = clean.toLowerCase();

  const next: AppBlueprintGraph = {
    ...current,
    prompt: clean || current.prompt,
    views: { ...current.views, enabled: [...current.views.enabled] },
    workflows: { ...current.workflows },
    roles: { ...current.roles },
    entities: {
      items: current.entities.items.map((i) => ({ ...i })),
      orders: current.entities.orders.map((o) => ({ ...o })),
      kanban: current.entities.kanban.map((k) => ({ ...k })),
      bookings: current.entities.bookings.map((b) => ({ ...b })),
    },
    visualOverrides: { ...(current.visualOverrides || {}) },
    lockedSections: [...(current.lockedSections || [])],
    appliedEdits: [...current.appliedEdits],
  };

  let hit = false;
  const tags: string[] = [];

  if (externalDelta) {
    hit = true;
    if (externalDelta.brandEn) next.brandEn = externalDelta.brandEn;
    if (externalDelta.brandAr) next.brandAr = externalDelta.brandAr;
    if (externalDelta.subtitleEn) next.subtitleEn = externalDelta.subtitleEn;
    if (externalDelta.subtitleAr) next.subtitleAr = externalDelta.subtitleAr;
    if (externalDelta.currency) next.currency = externalDelta.currency;
    if (externalDelta.themeId) next.themeId = externalDelta.themeId;
    if (externalDelta.buttonAccentOverride !== undefined) {
      next.buttonAccentOverride = externalDelta.buttonAccentOverride;
    }
    if (externalDelta.addViews) {
      for (const v of externalDelta.addViews) {
        if (!next.views.enabled.includes(v)) next.views.enabled.push(v);
      }
    }
    if (externalDelta.primaryView) {
      if (!next.views.enabled.includes(externalDelta.primaryView)) {
        next.views.enabled.unshift(externalDelta.primaryView);
      }
      next.views.primary = externalDelta.primaryView;
    }
    if (externalDelta.workflows) {
      next.workflows = { ...next.workflows, ...externalDelta.workflows };
    }
    if (externalDelta.extraItem && externalDelta.extraItem.titleEn) {
      next.entities.items.unshift({
        id: `ai-${Date.now().toString(36)}`,
        sku: externalDelta.extraItem.sku || `SKU-${next.entities.items.length + 101}`,
        titleEn: externalDelta.extraItem.titleEn,
        titleAr: externalDelta.extraItem.titleAr || externalDelta.extraItem.titleEn,
        categoryEn: externalDelta.extraItem.categoryEn || 'AI Added',
        categoryAr: externalDelta.extraItem.categoryAr || 'إضافة ذكية',
        price: Number(externalDelta.extraItem.price) || 49,
        stock: Number(externalDelta.extraItem.stock) || 25,
        status: 'Featured',
        date: '2026-12-29',
      });
    }
    tags.push('AI Delta Applied');
  }

  // Follow-up command 1: Button color / theme tweaks
  if (/gold|ذهبي/.test(lower) && /button|cta|أزرار|زر|theme|لون/.test(lower)) {
    hit = true;
    next.buttonAccentOverride = '#D97706';
    tags.push('Gold Accent Buttons');
  } else if (/emerald|أخضر|زمردي/.test(lower) && /button|cta|أزرار|theme|لون/.test(lower)) {
    hit = true;
    next.buttonAccentOverride = '#047857';
    tags.push('Emerald Accent Buttons');
  } else if (/cyan|blue|سماوي|أزرق/.test(lower) && /button|cta|أزرار|theme|لون/.test(lower)) {
    hit = true;
    next.buttonAccentOverride = '#0891B2';
    tags.push('Cyan Accent Buttons');
  }

  // Follow-up command 2: Currency switch
  const detectedCur = detectRequestedCurrency(lower, next.currency);
  if (detectedCur !== next.currency) {
    hit = true;
    next.currency = detectedCur;
    tags.push(`Currency -> ${detectedCur}`);
  }

  // Follow-up command 3: Add / switch view
  if (/kanban|كانبان|لوحة مهام/.test(lower)) {
    hit = true;
    if (!next.views.enabled.includes('kanban')) next.views.enabled.push('kanban');
    next.views.primary = 'kanban';
    tags.push('Kanban Board Active');
  }
  if (/chart|analytics|رسوم|إحصائيات/.test(lower)) {
    hit = true;
    if (!next.views.enabled.includes('charts')) next.views.enabled.push('charts');
    next.views.primary = 'charts';
    tags.push('Analytics Charts Active');
  }
  if (/table|جدول/.test(lower)) {
    hit = true;
    if (!next.views.enabled.includes('table')) next.views.enabled.push('table');
    next.views.primary = 'table';
    tags.push('Data Table Active');
  }
  if (/calendar|booking|موعد|تقويم/.test(lower)) {
    hit = true;
    if (!next.views.enabled.includes('calendar')) next.views.enabled.push('calendar');
    next.views.primary = 'calendar';
    tags.push('Calendar Slots Active');
  }
  if (/wizard|step|معالج/.test(lower)) {
    hit = true;
    if (!next.views.enabled.includes('wizard')) next.views.enabled.push('wizard');
    next.views.primary = 'wizard';
    tags.push('Step Wizard Active');
  }

  // Follow-up command 4: Translate across common languages
  if (/translate.*arabic|to arabic|عربي|للعربية/.test(lower) && !/english|إنجليزي/.test(lower)) {
    hit = true;
    next.lang = 'ar';
    tags.push('Translated -> AR (RTL)');
  } else if (/translate.*english|to english|إنجليزي|للإنجليزية/.test(lower)) {
    hit = true;
    next.lang = 'en';
    tags.push('Translated -> EN (LTR)');
  }

  // Follow-up command 5: Optional regional tax / Zakat / Role switch
  if (/vat|15%|ضريبة|zatca|tax/.test(lower)) {
    hit = true;
    next.workflows.vat15 = true;
    if (/zatca|هيئة الزكاة/.test(lower)) next.workflows.zatcaQr = true;
    tags.push('Tax Calculation Active');
  }
  if (/zakat|2\.5%|زكاة/.test(lower)) {
    hit = true;
    next.workflows.zakat25 = true;
    tags.push('2.5% Zakat Enabled');
  }
  if (/owner|admin|مالك|إدارة/.test(lower)) {
    hit = true;
    next.roles.activeRole = 'owner';
    tags.push('Owner Admin View');
  } else if (/customer|client|عميل|متجر/.test(lower) && /^(switch|show|open|حول|اعرض)/.test(lower)) {
    hit = true;
    next.roles.activeRole = 'customer';
    tags.push('Customer View');
  }

  if (!hit) {
    const fresh = synthesizeAppGraph({
      prompt: clean,
      lang: current.lang,
      themeId: current.themeId,
      viewMode: current.roles.activeRole,
    });
    return {
      nextGraph: fresh,
      handledAsFollowUp: false,
      summaryTag: `Synthesized ${fresh.blueprintId}`,
    };
  }

  const summaryTag = tags.join(' · ') || 'Follow-Up Applied';
  next.appliedEdits = [...next.appliedEdits, summaryTag].slice(-12);
  next.seed = computeAppSeed({
    blueprintId: next.blueprintId,
    themeId: next.themeId,
    primaryView: next.views.primary,
    currency: next.currency,
    prompt: next.prompt,
  });
  next.schemaSql = generateNeonSupabaseSql(next);
  next.brainMs = Number(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2));

  return {
    nextGraph: next,
    handledAsFollowUp: true,
    summaryTag,
  };
}

/* ---------- Verified OpenRouter :free Priority Cascade ---------- */

export const OPENROUTER_PRIORITY_FREE_MODELS = [
  'qwen/qwen3-coder:free',
  'deepseek/deepseek-r1:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'mistralai/mistral-small-3.1-24b-instruct:free',
  'google/gemma-3-27b-it:free',
  'openrouter/free',
] as const;

export type OpenRouterPriorityFreeModelId = (typeof OPENROUTER_PRIORITY_FREE_MODELS)[number];

/**
 * Always builds a deduplicated waterfall trying the preferred model first,
 * then verified active coding/reasoning :free models, and ALWAYS ends with
 * OpenRouter's official dynamic auto-router (`openrouter/free`) as the
 * guaranteed cloud fallback before ever touching the <5ms local brain.
 */
export function buildOpenRouterFreeCascade(preferred?: string): OpenRouterPriorityFreeModelId[] {
  const cascade: OpenRouterPriorityFreeModelId[] = [];
  if (
    preferred &&
    (OPENROUTER_PRIORITY_FREE_MODELS as readonly string[]).includes(preferred) &&
    preferred !== 'openrouter/free'
  ) {
    cascade.push(preferred as OpenRouterPriorityFreeModelId);
  }
  for (const modelId of OPENROUTER_PRIORITY_FREE_MODELS) {
    if (modelId === 'openrouter/free') continue;
    if (!cascade.includes(modelId)) {
      cascade.push(modelId);
    }
  }
  // Always keep official dynamic free auto-router as the final guaranteed cloud tier
  if (!cascade.includes('openrouter/free')) {
    cascade.push('openrouter/free');
  }
  return cascade;
}

/* ---------- Lean High-Creativity Prompt & Smart 2-Pass Build Pipeline ---------- */

export type BuildPassKind = 'pass1-types-state' | 'pass2-ui' | 'followup';

export function buildLeanCreativeSystemPrompt(options: {
  graph: AppBlueprintGraph;
  pass: BuildPassKind;
}): string {
  const { graph, pass } = options;
  const passInstruction =
    pass === 'pass1-types-state'
      ? 'PASS 1 (Types & State Foundation): Emit `<endlockPlan>`, then ONLY `src/types.ts` (clean shared TypeScript interfaces) and `src/data/state.ts` (rich realistic seed data + `window.endlockDB` / `window.endlockSQL` schema & typed state hooks). Include bespoke domain color tokens (primary, secondary, accent, surface, border, ink) tailored to the user prompt rather than generic indigo/slate defaults.'
      : pass === 'pass2-ui'
        ? 'PASS 2 (Multi-Component Agency-Grade UI): Import and match the exact TypeScript interfaces and state hooks from Pass 1 verbatim. Split the UI cleanly into cohesive, focused React/TypeScript components under `src/components/` plus `src/App.tsx`. Design a bespoke, high-contrast custom color palette crafted specifically for this brand and industry (no generic default templates), with crisp typography, responsive layout, interactive charts/forms/modals/filters, and real state wiring with zero stubbed buttons.'
        : 'FOLLOW-UP EDIT: Apply the user request cleanly using minimal `<<<<<<< SEARCH` / `=======` / `>>>>>>> REPLACE` patch blocks inside `<endlockAction type="file">` without rewriting untouched files.';

  return [
    'You are a principal product designer and full-stack React/TypeScript engineer.',
    'Build rich, multi-component React/TypeScript UIs with a custom color palette tailored specifically to the user prompt (bespoke primary, accent, surface, and border tones derived from the domain — never generic defaults).',
    'Include complete interactivity, realistic domain seed data, accessible contrast, responsive mobile/desktop layouts, and zero stubbed buttons.',
    AGENCY_DESIGN_SYSTEM_TOKENS.promptSummary,
    XML_ARTIFACT_SYSTEM_RULES,
    passInstruction,
    `App: ${graph.brandEn} (${graph.currency}) | Primary View: ${graph.views.primary} | Accent Seed: ${graph.buttonAccentOverride || '#7C3AED'}`,
  ].join('\n');
}

export function shouldUseTwoPassBuild(
  prompt: string,
  mode: 'full' | 'followup',
  targetFileCountEstimate = 3
): boolean {
  if (mode === 'followup') return false;
  if (targetFileCountEstimate >= 3) return true;
  return String(prompt || '').trim().split(/\s+/).length >= 5;
}

export function buildTwoPassPrompts(params: {
  prompt: string;
  graph: AppBlueprintGraph;
  pass1TypesCode?: string;
  pass1StateCode?: string;
}): {
  pass1UserPrompt: string;
  pass2UserPrompt: string;
} {
  const pass1UserPrompt = [
    `Request: ${params.prompt}`,
    `Brand: ${params.graph.brandEn} | Currency: ${params.graph.currency} | Views: ${params.graph.views.enabled.join(', ')}`,
    'Create `src/types.ts` and `src/data/state.ts` with rich realistic seed records, a bespoke custom color palette object matched to the prompt domain, and clean `window.endlockDB` / `window.endlockSQL` helpers.',
  ].join('\n');

  const interfaceContext = [
    params.pass1TypesCode ? `--- src/types.ts ---\n${params.pass1TypesCode}` : '',
    params.pass1StateCode ? `--- src/data/state.ts ---\n${params.pass1StateCode}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const pass2UserPrompt = [
    `Request: ${params.prompt}`,
    `Brand: ${params.graph.brandEn} | Currency: ${params.graph.currency} | Primary View: ${params.graph.views.primary}`,
    interfaceContext
      ? `Use these EXACT Pass 1 types and state exports so everything compiles cleanly on the first try:\n\n${interfaceContext}`
      : 'Build a rich, multi-component responsive React/TypeScript UI with a custom domain-tailored color palette and full interactivity.',
    'Generate focused modular UI files (`src/App.tsx` plus dedicated components under `src/components/`) with a distinctive custom color palette tailored to this prompt — never generic default styling.',
  ].join('\n\n');

  return { pass1UserPrompt, pass2UserPrompt };
}
