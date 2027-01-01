/**
 * goldenBuildsCatalog.ts — Endlock Studio
 * Globally Neutral Compact (< 45 KB) "5TB Trick" Catalog of 10 Golden Reference App Blueprints
 * Defaults to international USD multi-currency storefronts & global tax/invoicing while seamlessly
 * activating regional currencies/compliance (e.g. SAR, EUR, GBP, ZATCA, Zakat) when requested.
 */

export type UniversalViewId = 'storefront' | 'table' | 'kanban' | 'charts' | 'calendar' | 'wizard';
export type StudioCurrencyCode = 'USD' | 'EUR' | 'GBP' | 'SAR' | 'AED' | 'TRY' | 'JPY' | 'CNY' | 'INR';

export const AGENCY_DESIGN_SYSTEM_TOKENS = {
  fontDisplay: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif",
  fontBody: "'Inter', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
  borderLight: 'border border-slate-200/80',
  borderDark: 'border border-white/10',
  cardLight:
    'rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.04)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-300/90 hover:shadow-[0_4px_12px_rgba(15,23,42,0.06),0_16px_36px_rgba(15,23,42,0.07)]',
  cardDark:
    'rounded-2xl border border-white/10 bg-slate-900/80 shadow-[0_2px_8px_rgba(2,6,23,0.35),0_14px_32px_rgba(2,6,23,0.45)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-white/20',
  surfaceLight: 'bg-[#F8FAFC] text-[#0F172A]',
  surfaceDark: 'bg-[#0B1120] text-slate-100',
  transitionMicro: 'transition-all duration-200 ease-out',
  sectionSpacing: 'px-5 py-8 sm:px-8 sm:py-12',
  promptSummary:
    'Typography: Plus Jakarta Sans (headings, tight tracking) & Inter (body, tabular numbers). Surfaces: clean light (#F8FAFC / #FFFFFF) or deep dark (#0B1120 / #0F172A) contrast with crisp 1px subtle borders (border-slate-200/80 or border-white/10), refined layered shadows, balanced whitespace, and smooth 200ms micro-hover transitions.',
} as const;

export function buildAgencyStarterCssVars(): string {
  return [
    `--endlock-font-display: ${AGENCY_DESIGN_SYSTEM_TOKENS.fontDisplay};`,
    `--endlock-font-body: ${AGENCY_DESIGN_SYSTEM_TOKENS.fontBody};`,
    '--endlock-border-subtle: rgba(226, 232, 240, 0.8);',
    '--endlock-border-dark: rgba(255, 255, 255, 0.1);',
    '--endlock-shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 18px rgba(15, 23, 42, 0.04);',
    '--endlock-shadow-md: 0 4px 12px rgba(15, 23, 42, 0.06), 0 16px 36px rgba(15, 23, 42, 0.07);',
    '--endlock-ease-micro: cubic-bezier(0.22, 1, 0.36, 1);',
  ].join('\n      ');
}

export interface GoldenEntityItem {
  id: string;
  sku: string;
  titleEn: string;
  titleAr: string;
  categoryEn: string;
  categoryAr: string;
  price: number;
  stock: number;
  status: 'Active' | 'Low Stock' | 'Featured';
  date: string;
}

export interface GoldenOrderRecord {
  id: string;
  customer: string;
  itemTitle: string;
  subtotal: number;
  vat15: number;
  total: number;
  status: 'Paid' | 'Preparing' | 'Delivered';
  date: string;
}

export interface GoldenKanbanCard {
  id: string;
  titleEn: string;
  titleAr: string;
  column: 'todo' | 'progress' | 'done';
  assignee: string;
  amount: number;
  dueDate: string;
}

export interface GoldenBookingSlot {
  id: string;
  client: string;
  serviceEn: string;
  serviceAr: string;
  date: string;
  time: string;
  fee: number;
  status: 'Confirmed' | 'Pending' | 'Completed';
}

export interface GoldenBuildBlueprint {
  id: string;
  brandEn: string;
  brandAr: string;
  subtitleEn: string;
  subtitleAr: string;
  domain: string;
  keywords: string[];
  currency: StudioCurrencyCode;
  defaultThemeId: 'royal_emerald_gold' | 'obsidian_electric_cyan' | 'warm_alabaster_terracotta' | 'clinical_slate_cobalt';
  views: UniversalViewId[];
  primaryView: UniversalViewId;
  workflows: {
    stockDeduction: boolean;
    vat15: boolean;
    zakat25: boolean;
    zatcaQr: boolean;
  };
  items: GoldenEntityItem[];
  orders: GoldenOrderRecord[];
  kanban: GoldenKanbanCard[];
  bookings: GoldenBookingSlot[];
}

export const GOLDEN_BUILDS_CATALOG: GoldenBuildBlueprint[] = [
  {
    id: 'specialty_cafe_qr',
    brandEn: 'Aurora Specialty Roastery',
    brandAr: 'محمصة أورورا للقهوة المختصة',
    subtitleEn: 'QR Table Menu · Single-Origin Espresso & Artisan Bakery',
    subtitleAr: 'منيو باركود للطاولات · قهوة مختصة ومخبوزات طازجة',
    domain: 'Hospitality & Café',
    keywords: ['coffee', 'cafe', 'roastery', 'qr', 'menu', 'espresso', 'bakery', 'riyadh', 'café', 'kaffee', 'kahve', 'قهوة', 'مقهى', 'كافيه', 'محمصة', 'الرياض'],
    currency: 'USD',
    defaultThemeId: 'royal_emerald_gold',
    views: ['storefront', 'table', 'charts', 'kanban', 'calendar', 'wizard'],
    primaryView: 'storefront',
    workflows: { stockDeduction: true, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 'caf-1', sku: 'RST-V60', titleEn: 'Single-Origin Geisha V60 (250g)', titleAr: 'بن جيشا V60 فاخر (250 جم)', categoryEn: 'Single Origin', categoryAr: 'محاصيل مختصة', price: 24, stock: 34, status: 'Featured', date: '2026-12-29' },
      { id: 'caf-2', sku: 'RST-LAT', titleEn: 'Cardamom Honey Cold Latte', titleAr: 'لاتيه بارد بالعسل والهيل', categoryEn: 'QR Drink Menu', categoryAr: 'مشروبات باردة', price: 7, stock: 72, status: 'Active', date: '2026-12-29' },
      { id: 'caf-3', sku: 'RST-PST', titleEn: 'Artisan Croissant Pairing Box', titleAr: 'صندوق كرواسون ومخبوزات فاخرة', categoryEn: 'Bakery', categoryAr: 'مخبوزات', price: 18, stock: 12, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'INV-881', customer: 'Table 04 · Alex', itemTitle: 'Cardamom Honey Cold Latte', subtotal: 14, vat15: 0, total: 14, status: 'Preparing', date: '2026-12-29' },
      { id: 'INV-880', customer: 'Maya Patel', itemTitle: 'Single-Origin Geisha V60 (250g)', subtotal: 24, vat15: 0, total: 24, status: 'Delivered', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-c1', titleEn: 'Table 04 Espresso Pull', titleAr: 'تحضير طلب طاولة 04', column: 'progress', assignee: 'Barista #1', amount: 14, dueDate: '2026-12-29' },
      { id: 'kb-c2', titleEn: 'Roast Batch #19 Cooling', titleAr: 'تبريد حمصة رقم 19', column: 'todo', assignee: 'Roaster', amount: 240, dueDate: '2026-12-30' },
      { id: 'kb-c3', titleEn: 'Morning Pastry Display', titleAr: 'تجهيز ركن المخبوزات', column: 'done', assignee: 'Barista #2', amount: 95, dueDate: '2026-12-29' },
    ],
    bookings: [
      { id: 'bk-c1', client: 'VIP Tasting Table', serviceEn: 'Barista Cupping Session', serviceAr: 'جلسة تذوق القهوة المختصة', date: '2026-12-30', time: '19:30', fee: 45, status: 'Confirmed' },
    ],
  },
  {
    id: 'global_commerce_store',
    brandEn: 'Northstar Direct Storefront',
    brandAr: 'متجر نورث ستار الإلكتروني',
    subtitleEn: 'Guest Checkout · Multi-Currency · Express Cards & BNPL',
    subtitleAr: 'دفع سريع كضيف · عملات متعددة · بطاقات وتقسيط مرن',
    domain: 'Global E-Commerce',
    keywords: ['ecommerce', 'store', 'shop', 'checkout', 'cart', 'apple pay', 'stripe', 'mada', 'tabby', 'boutique', 'fashion', 'apparel', 'متجر', 'تسوق', 'مدى', 'تابي'],
    currency: 'USD',
    defaultThemeId: 'obsidian_electric_cyan',
    views: ['storefront', 'table', 'charts', 'wizard', 'kanban'],
    primaryView: 'storefront',
    workflows: { stockDeduction: true, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 'ec-1', sku: 'STR-101', titleEn: 'Titanium Minimalist Smart Watch', titleAr: 'ساعة ذكية تيتانيوم بتصميم عصري', categoryEn: 'Wearables', categoryAr: 'أجهزة ذكية', price: 329, stock: 19, status: 'Featured', date: '2026-12-29' },
      { id: 'ec-2', sku: 'STR-204', titleEn: 'Amber & Cedar Travel Atomizer', titleAr: 'عطر عنبر وأرز للسفر', categoryEn: 'Fragrance', categoryAr: 'عطور فاخرة', price: 89, stock: 45, status: 'Active', date: '2026-12-29' },
      { id: 'ec-3', sku: 'STR-309', titleEn: 'Carbon Magnetic Fast Charger', titleAr: 'شاحن مغناطيسي سريع من الكربون', categoryEn: 'Accessories', categoryAr: 'إكسسوارات', price: 54, stock: 11, status: 'Low Stock', date: '2026-12-27' },
    ],
    orders: [
      { id: 'PAY-402', customer: 'Lucas M. (Card)', itemTitle: 'Titanium Minimalist Smart Watch', subtotal: 329, vat15: 0, total: 329, status: 'Paid', date: '2026-12-29' },
      { id: 'PAY-401', customer: 'Nadia Chen (4x Split)', itemTitle: 'Amber & Cedar Travel Atomizer', subtotal: 89, vat15: 0, total: 89, status: 'Delivered', date: '2026-12-28' },
    ],
    kanban: [
      { id: 'kb-e1', titleEn: 'Express Parcel #GL892', titleAr: 'تجهيز شحنة سريعة #GL892', column: 'todo', assignee: 'Fulfillment', amount: 329, dueDate: '2026-12-29' },
      { id: 'kb-e2', titleEn: 'Multi-Currency Settlement', titleAr: 'مطابقة تسويات العملات', column: 'progress', assignee: 'Finance', amount: 1280, dueDate: '2026-12-30' },
      { id: 'kb-e3', titleEn: 'Same-Day Metro Dispatch', titleAr: 'تم تسليم الشحنة اليومية', column: 'done', assignee: 'Courier', amount: 89, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-e1', client: 'VIP Concierge', serviceEn: 'Priority Courier Window', serviceAr: 'موعد توصيل فوري خاص', date: '2026-12-29', time: '16:00', fee: 12, status: 'Confirmed' },
    ],
  },
  {
    id: 'global_tax_treasury',
    brandEn: 'Meridian Treasury & Invoicing',
    brandAr: 'منصة ميريديان للمالية والفوترة',
    subtitleEn: 'Multi-Currency Invoices · Tax Rules · Real-Time Cashflow',
    subtitleAr: 'فواتير متعددة العملات · قواعد ضريبية · تدفق نقدي مباشر',
    domain: 'FinTech & Operations',
    keywords: ['finance', 'invoice', 'tax', 'vat', 'treasury', 'accounting', 'billing', 'expense', 'wealth', 'zatca', 'zakat', 'kafd', 'مالي', 'فوترة', 'ضريبة', 'زكاة', 'محاسبة', 'كافد'],
    currency: 'USD',
    defaultThemeId: 'royal_emerald_gold',
    views: ['charts', 'table', 'storefront', 'wizard', 'kanban'],
    primaryView: 'charts',
    workflows: { stockDeduction: false, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 'fin-1', sku: 'FIN-PRO', titleEn: 'Quarterly Tax & CFO Retainer', titleAr: 'باقة التدقيق المالي الربع سنوية', categoryEn: 'Advisory', categoryAr: 'استشارات مالية', price: 1200, stock: 25, status: 'Featured', date: '2026-12-29' },
      { id: 'fin-2', sku: 'FIN-API', titleEn: 'Automated E-Invoicing Suite', titleAr: 'حزمة الفوترة الإلكترونية الآلية', categoryEn: 'Compliance', categoryAr: 'الامتثال الرقمي', price: 490, stock: 40, status: 'Active', date: '2026-12-29' },
      { id: 'fin-3', sku: 'FIN-AUD', titleEn: 'Annual Treasury Audit Pack', titleAr: 'حزمة المراجعة المالية السنوية', categoryEn: 'Audit', categoryAr: 'تدقيق سنوي', price: 780, stock: 10, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'INV-912', customer: 'Harborview Studio Ltd.', itemTitle: 'Quarterly Tax & CFO Retainer', subtotal: 1200, vat15: 0, total: 1200, status: 'Paid', date: '2026-12-29' },
      { id: 'INV-911', customer: 'Cobalt Logistics Inc.', itemTitle: 'Automated E-Invoicing Suite', subtotal: 490, vat15: 0, total: 490, status: 'Delivered', date: '2026-12-28' },
    ],
    kanban: [
      { id: 'kb-f1', titleEn: 'Verify E-Invoice Signing Key', titleAr: 'توثيق مفتاح توقيع الفواتير', column: 'progress', assignee: 'Finance Lead', amount: 490, dueDate: '2026-12-30' },
      { id: 'kb-f2', titleEn: 'Reconcile Annual Tax Reserve', titleAr: 'مطابقة مخصص الضرائب السنوي', column: 'todo', assignee: 'CPA', amount: 1200, dueDate: '2026-12-31' },
      { id: 'kb-f3', titleEn: 'Publish Monthly Cashflow Report', titleAr: 'إصدار تقرير التدفق النقدي', column: 'done', assignee: 'Controller', amount: 780, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-f1', client: 'Executive Board', serviceEn: 'CFO Cashflow & Tax Review', serviceAr: 'جلسة مراجعة مالية تنفيذية', date: '2026-12-30', time: '11:00', fee: 250, status: 'Confirmed' },
    ],
  },
  {
    id: 'wellness_clinic_booking',
    brandEn: 'Solstice Wellness & Suites',
    brandAr: 'بوابة سولستس للعافية والحجوزات',
    subtitleEn: 'Instant Appointment Slots · Clinic & Private Retreat Check-In',
    subtitleAr: 'حجز مواعيد فوري · عيادات تخصصية ومنتجعات خاصة',
    domain: 'Booking & Healthcare',
    keywords: ['clinic', 'booking', 'appointment', 'health', 'doctor', 'wellness', 'resort', 'chalet', 'spa', 'calendar', 'jeddah', 'عيادة', 'حجز', 'موعد', 'طبي', 'شاليه', 'جدة'],
    currency: 'USD',
    defaultThemeId: 'clinical_slate_cobalt',
    views: ['calendar', 'storefront', 'table', 'wizard', 'charts'],
    primaryView: 'calendar',
    workflows: { stockDeduction: true, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 'cl-1', sku: 'WLC-CHK', titleEn: 'Executive Comprehensive Checkup', titleAr: 'فحص صحي شامل تنفيذي', categoryEn: 'Diagnostics', categoryAr: 'تشخيص شامل', price: 220, stock: 18, status: 'Featured', date: '2026-12-29' },
      { id: 'cl-2', sku: 'WLC-STE', titleEn: 'Private Heated Garden Suite', titleAr: 'جناح خاص بحديقة ومسبح دافئ', categoryEn: 'Retreats', categoryAr: 'إقامة خاصة', price: 440, stock: 6, status: 'Low Stock', date: '2026-12-30' },
      { id: 'cl-3', sku: 'WLC-PHY', titleEn: 'Physiotherapy & Recovery Session', titleAr: 'جلسة علاج طبيعي واستشفاء', categoryEn: 'Recovery', categoryAr: 'علاج طبيعي', price: 110, stock: 22, status: 'Active', date: '2026-12-29' },
    ],
    orders: [
      { id: 'APT-310', customer: 'Hannah Park', itemTitle: 'Executive Comprehensive Checkup', subtotal: 220, vat15: 0, total: 220, status: 'Paid', date: '2026-12-29' },
      { id: 'APT-309', customer: 'David Romero', itemTitle: 'Private Heated Garden Suite', subtotal: 440, vat15: 0, total: 440, status: 'Preparing', date: '2026-12-30' },
    ],
    kanban: [
      { id: 'kb-cl1', titleEn: 'Confirm Morning Lab Panel', titleAr: 'تأكيد تحاليل الفترة الصباحية', column: 'progress', assignee: 'Nurse Hub', amount: 220, dueDate: '2026-12-29' },
      { id: 'kb-cl2', titleEn: 'Suite #04 Keyless Check-In Prep', titleAr: 'تجهيز الدخول الذكي للجناح 04', column: 'todo', assignee: 'Concierge', amount: 440, dueDate: '2026-12-30' },
      { id: 'kb-cl3', titleEn: 'Telehealth Follow-Up Call', titleAr: 'متابعة استشارة عن بعد', column: 'done', assignee: 'Dr. Ellis', amount: 110, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-cl1', client: 'Sofia Alvarez', serviceEn: 'Dermatology Consultation', serviceAr: 'استشارة عناية وبشرة', date: '2026-12-30', time: '14:00', fee: 120, status: 'Confirmed' },
      { id: 'bk-cl2', client: 'Martin Family', serviceEn: 'Waterfront Retreat Night', serviceAr: 'حجز ليلة منتجع مطل', date: '2026-12-31', time: '15:00', fee: 440, status: 'Pending' },
    ],
  },
  {
    id: 'kanban_saas_crm',
    brandEn: 'Endlock Pulse CRM & Sprint',
    brandAr: 'نظام نبض لإدارة العملاء والمهام',
    subtitleEn: 'Pipeline Kanban · Deal Velocity · Team Quota Analytics',
    subtitleAr: 'لوحة كانبان للمبيعات · تتبع الصفقات · تقارير الفريق',
    domain: 'SaaS & CRM',
    keywords: ['kanban', 'crm', 'saas', 'pipeline', 'deals', 'board', 'tasks', 'project', 'sprint', 'كانبان', 'مهام', 'عملاء', 'صفقات'],
    currency: 'USD',
    defaultThemeId: 'obsidian_electric_cyan',
    views: ['kanban', 'charts', 'table', 'storefront', 'wizard'],
    primaryView: 'kanban',
    workflows: { stockDeduction: true, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 'crm-1', sku: 'CRM-ENT', titleEn: 'Enterprise Annual Workspace Seat', titleAr: 'مقعد شركة سنوي غير محدود', categoryEn: 'SaaS Plans', categoryAr: 'اشتراكات', price: 499, stock: 80, status: 'Featured', date: '2026-12-29' },
      { id: 'crm-2', sku: 'CRM-AI', titleEn: 'Automated Lead Enrichment Pack', titleAr: 'حزمة تحليل العملاء التلقائي', categoryEn: 'Add-ons', categoryAr: 'إضافات ذكية', price: 149, stock: 50, status: 'Active', date: '2026-12-29' },
      { id: 'crm-3', sku: 'CRM-SLA', titleEn: 'Dedicated SLA Onboarding', titleAr: 'تأهيل وتخصيص للفرق', categoryEn: 'Services', categoryAr: 'خدمات', price: 890, stock: 8, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'SAAS-701', customer: 'Vertex Robotics', itemTitle: 'Enterprise Annual Workspace Seat', subtotal: 499, vat15: 0, total: 499, status: 'Paid', date: '2026-12-29' },
      { id: 'SAAS-700', customer: 'Harbor Logistics Co.', itemTitle: 'Dedicated SLA Onboarding', subtotal: 890, vat15: 0, total: 890, status: 'Delivered', date: '2026-12-28' },
    ],
    kanban: [
      { id: 'kb-s1', titleEn: 'Close Global Enterprise Pilot', titleAr: 'إغلاق عقد التجربة المؤسسية', column: 'progress', assignee: 'AE Lead', amount: 14500, dueDate: '2026-12-30' },
      { id: 'kb-s2', titleEn: 'Security Questionnaire Review', titleAr: 'مراجعة استبيان الأمان', column: 'todo', assignee: 'SecOps', amount: 6200, dueDate: '2026-12-31' },
      { id: 'kb-s3', titleEn: 'Q4 Renewal · CloudOne Labs', titleAr: 'تجديد اشتراك كلاود ون', column: 'done', assignee: 'CS Team', amount: 9800, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-s1', client: 'VP Engineering Call', serviceEn: 'Live Architecture Demo', serviceAr: 'عرض معماري مباشر', date: '2026-12-30', time: '10:30', fee: 0, status: 'Confirmed' },
    ],
  },
  {
    id: 'academy_lms_flashcards',
    brandEn: 'Lumina Academy & Flashcards',
    brandAr: 'أكاديمية لومينا وبطاقات المراجعة',
    subtitleEn: 'Spaced-Repetition Flashcards · Cohorts · Mastery Tracking',
    subtitleAr: 'بطاقات استذكار ذكية · مسارات تعلم · متابعة الإتقان',
    domain: 'EdTech & LMS',
    keywords: ['lms', 'student', 'study', 'flashcards', 'course', 'academy', 'quiz', 'learn', 'تعليم', 'طالب', 'دورة', 'بطاقات', 'مراجعة'],
    currency: 'USD',
    defaultThemeId: 'clinical_slate_cobalt',
    views: ['wizard', 'table', 'kanban', 'storefront', 'charts'],
    primaryView: 'wizard',
    workflows: { stockDeduction: true, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 'ed-1', sku: 'LMS-AI', titleEn: 'Applied AI & Python Cohort', titleAr: 'معسكر الذكاء الاصطناعي وبايثون', categoryEn: 'Bootcamp', categoryAr: 'معسكرات تقنية', price: 189, stock: 30, status: 'Featured', date: '2026-12-29' },
      { id: 'ed-2', sku: 'LMS-FC', titleEn: 'Medical Anatomy Flashcard Deck', titleAr: 'بطاقات التشريح الطبي (600 بطاقة)', categoryEn: 'Flashcards', categoryAr: 'بطاقات ذكية', price: 29, stock: 90, status: 'Active', date: '2026-12-29' },
      { id: 'ed-3', sku: 'LMS-LNG', titleEn: 'Language Fluency Intensive', titleAr: 'مسار إتقان اللغات المكثف', categoryEn: 'Languages', categoryAr: 'لغات', price: 119, stock: 14, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'EDU-512', customer: 'Claire Dubois', itemTitle: 'Applied AI & Python Cohort', subtotal: 189, vat15: 0, total: 189, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-ed1', titleEn: 'Module 3 Neural Networks Quiz', titleAr: 'اختبار الوحدة الثالثة: الشبكات العصبية', column: 'todo', assignee: 'Cohort A', amount: 100, dueDate: '2026-12-30' },
      { id: 'kb-ed2', titleEn: 'Flashcard Streak: 14 Days', titleAr: 'سلسلة المراجعة اليومية: 14 يوم', column: 'progress', assignee: 'Student', amount: 29, dueDate: '2026-12-29' },
      { id: 'kb-ed3', titleEn: 'Capstone Rubric Graded', titleAr: 'تم تقييم مشروع التخرج', column: 'done', assignee: 'Mentor', amount: 98, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-ed1', client: 'Live Office Hours', serviceEn: '1-on-1 Thesis Mentor Review', serviceAr: 'جلسة توجيه أكاديمية فردية', date: '2026-12-30', time: '18:00', fee: 35, status: 'Confirmed' },
    ],
  },
  {
    id: 'real_estate_portal',
    brandEn: 'Horizon Global Realty',
    brandAr: 'بوابة هورايزن العقارية العالمية',
    subtitleEn: 'Modern Homes · Payment Calculator · Private Viewing Slots',
    subtitleAr: 'منازل حديثة · حاسبة الدفعات العقارية · حجز معاينات',
    domain: 'PropTech & Real Estate',
    keywords: ['real estate', 'property', 'villa', 'apartment', 'rent', 'housing', 'diriyah', 'عقار', 'فيلا', 'شقة', 'معاينة'],
    currency: 'USD',
    defaultThemeId: 'warm_alabaster_terracotta',
    views: ['storefront', 'table', 'calendar', 'charts', 'wizard'],
    primaryView: 'storefront',
    workflows: { stockDeduction: true, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 're-1', sku: 'HZN-V09', titleEn: 'Courtyard Residence (480m²)', titleAr: 'فيلا حديثة مع فناء داخلي (480م²)', categoryEn: 'Homes', categoryAr: 'فلل ومنازل', price: 980000, stock: 3, status: 'Featured', date: '2026-12-29' },
      { id: 're-2', sku: 'HZN-P14', titleEn: 'Downtown Skyline Penthouse Loft', titleAr: 'بنتهاوس مطل على وسط المدينة', categoryEn: 'Penthouses', categoryAr: 'بنتهاوس', price: 640000, stock: 5, status: 'Low Stock', date: '2026-12-28' },
      { id: 're-3', sku: 'RE-BOOK', titleEn: 'Private Architectural Tour Pass', titleAr: 'حجز معاينة عقارية خاصة', categoryEn: 'Viewings', categoryAr: 'معاينات', price: 120, stock: 25, status: 'Active', date: '2026-12-29' },
    ],
    orders: [
      { id: 'PROP-19', customer: 'Summit Family Office', itemTitle: 'Private Architectural Tour Pass', subtotal: 120, vat15: 0, total: 120, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-re1', titleEn: 'Escrow Milestone #2 Review', titleAr: 'اعتماد دفعة الضمان العقاري', column: 'progress', assignee: 'Broker', amount: 98000, dueDate: '2026-12-30' },
      { id: 'kb-re2', titleEn: 'Floorplan 3D Walkthrough', titleAr: 'مراجعة المخطط الثلاثي الأبعاد', column: 'todo', assignee: 'Architect', amount: 64000, dueDate: '2026-12-31' },
      { id: 'kb-re3', titleEn: 'Title Deed Verification Done', titleAr: 'تم توثيق سند الملكية', column: 'done', assignee: 'Legal', amount: 120, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-re1', client: 'Daniel Brooks', serviceEn: 'On-Site Residence Twilight Tour', serviceAr: 'معاينة ميدانية وقت الغروب', date: '2026-12-30', time: '17:00', fee: 0, status: 'Confirmed' },
    ],
  },
  {
    id: 'fitness_diet_coach',
    brandEn: 'Apex Performance & Nutrition',
    brandAr: 'أبكس للياقة والتغذية الذكية',
    subtitleEn: 'Macro Splits · Progressive Overload Tracker · Coach Plans',
    subtitleAr: 'توزيع الماكروز · تتبع الأوزان التدريبية · خطط تغذية',
    domain: 'Fitness & Health',
    keywords: ['fitness', 'diet', 'gym', 'workout', 'macro', 'calories', 'coach', 'nutrition', 'لياقة', 'تمرين', 'دايت', 'تغذية', 'نادي'],
    currency: 'USD',
    defaultThemeId: 'obsidian_electric_cyan',
    views: ['charts', 'wizard', 'kanban', 'storefront', 'table'],
    primaryView: 'charts',
    workflows: { stockDeduction: true, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 'fit-1', sku: 'FIT-12W', titleEn: '12-Week Lean Recomp Protocol', titleAr: 'برنامج التنشيف وبناء العضل 12 أسبوع', categoryEn: 'Coaching', categoryAr: 'تدريب شخصي', price: 129, stock: 25, status: 'Featured', date: '2026-12-29' },
      { id: 'fit-2', sku: 'FIT-MEAL', titleEn: 'High-Protein Macro Meal Box (5d)', titleAr: 'بوكس وجبات عالية البروتين (5 أيام)', categoryEn: 'Meal Prep', categoryAr: 'وجبات صحية', price: 85, stock: 18, status: 'Active', date: '2026-12-29' },
      { id: 'fit-3', sku: 'FIT-CRE', titleEn: 'Micronized Creatine Pack', titleAr: 'كرياتين نقي للرياضيين', categoryEn: 'Supplements', categoryAr: 'مكملات', price: 39, stock: 9, status: 'Low Stock', date: '2026-12-27' },
    ],
    orders: [
      { id: 'GYM-604', customer: 'Jonas Weber', itemTitle: '12-Week Lean Recomp Protocol', subtotal: 129, vat15: 0, total: 129, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-ft1', titleEn: 'Push Day · Incline DB 4x10', titleAr: 'تمرين صدر وكتف 4 جولات', column: 'done', assignee: 'Athlete', amount: 129, dueDate: '2026-12-29' },
      { id: 'kb-ft2', titleEn: 'Evening Macros: 185g Protein', titleAr: 'هدف البروتين اليومي: 185 جم', column: 'progress', assignee: 'Nutrition', amount: 185, dueDate: '2026-12-29' },
      { id: 'kb-ft3', titleEn: 'Sunday Body Scan Check-In', titleAr: 'فحص التكوين الأسبوعي', column: 'todo', assignee: 'Coach', amount: 0, dueDate: '2026-12-31' },
    ],
    bookings: [
      { id: 'bk-ft1', client: 'Kenji Sato', serviceEn: 'Form Check & VO2 Assessment', serviceAr: 'تقييم الأداء واللياقة', date: '2026-12-30', time: '20:00', fee: 55, status: 'Confirmed' },
    ],
  },
  {
    id: 'legal_case_vault',
    brandEn: 'Equinox Legal & Case Vault',
    brandAr: 'مكتب إكوينوكس للمحاماة وإدارة القضايا',
    subtitleEn: 'Hearing Docket Sync · Retainer Billing · Contract Vault',
    subtitleAr: 'متابعة الجلسات القضائية · فواتير الأتعاب · خزينة العقود',
    domain: 'LegalTech',
    keywords: ['law', 'legal', 'lawyer', 'case', 'court', 'contract', 'docket', 'najiz', 'محاماة', 'قضية', 'قانون', 'محكمة', 'ناجز', 'عقد'],
    currency: 'USD',
    defaultThemeId: 'warm_alabaster_terracotta',
    views: ['table', 'kanban', 'calendar', 'charts', 'storefront'],
    primaryView: 'table',
    workflows: { stockDeduction: false, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 'law-1', sku: 'LEG-COM', titleEn: 'Commercial Arbitration Defense', titleAr: 'ترافع وتحكيم تجاري للشركات', categoryEn: 'Litigation', categoryAr: 'قضايا تجارية', price: 1800, stock: 12, status: 'Featured', date: '2026-12-29' },
      { id: 'law-2', sku: 'LEG-NDA', titleEn: 'Bilingual SPA & SHA Contract Draft', titleAr: 'صياغة عقود استحواذ ثنائية اللغة', categoryEn: 'Corporate', categoryAr: 'شركات', price: 750, stock: 20, status: 'Active', date: '2026-12-29' },
      { id: 'law-3', sku: 'LEG-CON', titleEn: '60-Min Senior Counsel Advisory', titleAr: 'استشارة قانونية مستعجلة (60 دقيقة)', categoryEn: 'Advisory', categoryAr: 'استشارات', price: 240, stock: 9, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'CAS-204', customer: 'Atlantic Energy Group', itemTitle: 'Commercial Arbitration Defense', subtotal: 1800, vat15: 0, total: 1800, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-l1', titleEn: 'Commercial Hearing #412', titleAr: 'جلسة المحكمة التجارية #412', column: 'progress', assignee: 'Partner', amount: 1800, dueDate: '2026-12-30' },
      { id: 'kb-l2', titleEn: 'File Evidence Brief Online', titleAr: 'إيداع مذكرة الأدلة إلكترونياً', column: 'todo', assignee: 'Associate', amount: 750, dueDate: '2026-12-31' },
      { id: 'kb-l3', titleEn: 'Trademark Certificate Issued', titleAr: 'صدور شهادة العلامة التجارية', column: 'done', assignee: 'IP Counsel', amount: 520, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-l1', client: 'Board Legal Briefing', serviceEn: 'M&A Regulatory Walkthrough', serviceAr: 'اجتماع الحوكمة القانونية', date: '2026-12-30', time: '13:00', fee: 240, status: 'Confirmed' },
    ],
  },
  {
    id: 'ai_support_hub',
    brandEn: 'Endlock Omni Support Hub',
    brandAr: 'مركز الدعم الذكي متعدد القنوات',
    subtitleEn: 'WhatsApp & Web Ticket Triage · SLA Timer · Auto Replies',
    subtitleAr: 'تذاكر واتساب والويب · مؤقت الاستجابة · ردود ذكية فورية',
    domain: 'Customer Support & Ops',
    keywords: ['support', 'helpdesk', 'ticket', 'chat', 'ai', 'customer service', 'sla', 'whatsapp', 'دعم', 'تذكرة', 'خدمة عملاء', 'واتساب'],
    currency: 'USD',
    defaultThemeId: 'clinical_slate_cobalt',
    views: ['kanban', 'table', 'charts', 'wizard', 'storefront'],
    primaryView: 'kanban',
    workflows: { stockDeduction: false, vat15: false, zakat25: false, zatcaQr: false },
    items: [
      { id: 'sup-1', sku: 'HUB-PRO', titleEn: 'Omnichannel Agent Desk Seat', titleAr: 'مقعد موظف دعم متعدد القنوات', categoryEn: 'Helpdesk', categoryAr: 'مركز المساعدة', price: 79, stock: 120, status: 'Featured', date: '2026-12-29' },
      { id: 'sup-2', sku: 'HUB-BOT', titleEn: 'Multilingual Triage Copilot', titleAr: 'مساعد فرز التذاكر متعدد اللغات', categoryEn: 'Automation', categoryAr: 'أتمتة ذكية', price: 149, stock: 60, status: 'Active', date: '2026-12-29' },
      { id: 'sup-3', sku: 'HUB-SLA', titleEn: '24/7 VIP Priority SLA Tier', titleAr: 'باقة الاستجابة الفائقة 24/7', categoryEn: 'Enterprise', categoryAr: 'مؤسسات', price: 399, stock: 14, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'TKT-908', customer: 'Metro Merchant Desk', itemTitle: 'Multilingual Triage Copilot', subtotal: 149, vat15: 0, total: 149, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-su1', titleEn: 'VIP Ticket #992: Refund Webhook', titleAr: 'تذكرة #992: تفعيل استرداد فوري', column: 'progress', assignee: 'Tier-2 Ops', amount: 149, dueDate: '2026-12-29' },
      { id: 'kb-su2', titleEn: 'Verify Support Chat Template', titleAr: 'اعتماد قالب الردود السريعة', column: 'todo', assignee: 'Support AI', amount: 79, dueDate: '2026-12-30' },
      { id: 'kb-su3', titleEn: 'Zero-Wait KB Article Published', titleAr: 'تم نشر دليل المساعدة الذاتي', column: 'done', assignee: 'Docs Bot', amount: 0, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-su1', client: 'Enterprise Ops Team', serviceEn: 'SLA Escalation Drill', serviceAr: 'تدريب خطة التصعيد السريع', date: '2026-12-30', time: '15:30', fee: 0, status: 'Confirmed' },
    ],
  },
];

// Backward-compatible legacy alias mapping in case old shared URLs/seeds reference prior IDs
const LEGACY_BLUEPRINT_ALIASES: Record<string, string> = {
  riyadh_cafe_qr: 'specialty_cafe_qr',
  saudi_ecom_mada: 'global_commerce_store',
  zatca_vat_zakat: 'global_tax_treasury',
  clinic_chalet_booking: 'wellness_clinic_booking',
  student_lms_flashcards: 'academy_lms_flashcards',
  law_firm_cases: 'legal_case_vault',
};

function normalizeBilingualMatchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

export function matchTopGoldenBuilds(prompt: string, limit = 2): GoldenBuildBlueprint[] {
  const clean = normalizeBilingualMatchText(prompt);
  if (!clean) return GOLDEN_BUILDS_CATALOG.slice(0, limit);

  const scored = GOLDEN_BUILDS_CATALOG.map((bp, index) => {
    let score = 0;
    for (const kw of bp.keywords) {
      const nkw = normalizeBilingualMatchText(kw);
      if (nkw && clean.includes(nkw)) {
        score += nkw.length > 4 ? 12 : 7;
      }
    }
    const brandEnNorm = normalizeBilingualMatchText(bp.brandEn);
    const brandArNorm = normalizeBilingualMatchText(bp.brandAr);
    if ((brandEnNorm && clean.includes(brandEnNorm)) || (brandArNorm && clean.includes(brandArNorm))) {
      score += 20;
    }
    if (clean.includes(normalizeBilingualMatchText(bp.domain))) {
      score += 8;
    }
    return { bp, score, index };
  });

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index));
  return scored.slice(0, Math.max(1, limit)).map((s) => s.bp);
}

/**
 * Compact "5TB Trick" on-demand context injector for OpenRouter (`openrouter/free`).
 * Keeps prompt size minimal while supplying proven multi-file schema/UI patterns.
 */
export function buildCompactGoldenPromptContext(prompt: string, limit = 2): string {
  const top = matchTopGoldenBuilds(prompt, limit).map((bp) => ({
    id: bp.id,
    domain: bp.domain,
    brandEn: bp.brandEn,
    brandAr: bp.brandAr,
    currency: bp.currency,
    primaryView: bp.primaryView,
    views: bp.views,
    workflows: bp.workflows,
    entities: {
      items: bp.items.slice(0, 2).map((i) => ({ sku: i.sku, titleEn: i.titleEn, price: i.price, status: i.status })),
      ordersCount: bp.orders.length,
      kanbanCols: ['todo', 'progress', 'done'],
      bookingsCount: bp.bookings.length,
    },
    architecture: 'Customer View + Owner Dashboard + window.endlockDB',
  }));
  return JSON.stringify(top);
}

export function getGoldenBlueprintById(id: string): GoldenBuildBlueprint {
  const resolved = LEGACY_BLUEPRINT_ALIASES[id] || id;
  return GOLDEN_BUILDS_CATALOG.find((b) => b.id === resolved) || GOLDEN_BUILDS_CATALOG[0];
}

export function getCatalogByteSize(): number {
  return new TextEncoder().encode(JSON.stringify(GOLDEN_BUILDS_CATALOG)).length;
}
