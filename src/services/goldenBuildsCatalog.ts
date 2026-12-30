/**
 * goldenBuildsCatalog.ts — Endlock Studio
 * Compact (< 45 KB) "5TB Trick" Catalog of 10 Golden Reference App Blueprints
 * Streamed on demand in < 50ms and used both for local 12-layer synthesis and OpenRouter :free model guidance.
 */

export type UniversalViewId = 'storefront' | 'table' | 'kanban' | 'charts' | 'calendar' | 'wizard';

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
  currency: 'SAR' | 'USD';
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
    id: 'riyadh_cafe_qr',
    brandEn: 'AlUla & Riyadh Roastery',
    brandAr: 'محمصة العلا والرياض المختصة',
    subtitleEn: 'QR Table Menu · Single-Origin Espresso & Dates',
    subtitleAr: 'منيو باركود للطاولات · قهوة مختصة وتمور فاخرة',
    domain: 'Hospitality & Café',
    keywords: ['coffee', 'cafe', 'roastery', 'qr', 'menu', 'riyadh', 'espresso', 'قهوة', 'مقهى', 'كافيه', 'محمصة', 'الرياض'],
    currency: 'SAR',
    defaultThemeId: 'royal_emerald_gold',
    views: ['storefront', 'table', 'charts', 'kanban', 'calendar', 'wizard'],
    primaryView: 'storefront',
    workflows: { stockDeduction: true, vat15: true, zakat25: false, zatcaQr: true },
    items: [
      { id: 'caf-1', sku: 'RYD-V60', titleEn: 'Geisha V60 Reserve (250g)', titleAr: 'بن جيشا V60 فاخر (250 جم)', categoryEn: 'Single Origin', categoryAr: 'محاصيل مختصة', price: 88, stock: 34, status: 'Featured', date: '2026-12-29' },
      { id: 'caf-2', sku: 'RYD-SPN', titleEn: 'Saffron Cardamom Spanish Latte', titleAr: 'سبانش لاتيه بالزعفران والهيل', categoryEn: 'QR Drink Menu', categoryAr: 'مشروبات باردة', price: 26, stock: 72, status: 'Active', date: '2026-12-29' },
      { id: 'caf-3', sku: 'RYD-DTE', titleEn: 'AlUla Medjool Stuffed Dates Box', titleAr: 'بوكس تمر مجدول العلا محشي', categoryEn: 'Pairing', categoryAr: 'حلى ومخبوزات', price: 64, stock: 12, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'INV-881', customer: 'Table 04 · Faisal', itemTitle: 'Saffron Cardamom Spanish Latte', subtotal: 52, vat15: 7.8, total: 59.8, status: 'Preparing', date: '2026-12-29' },
      { id: 'INV-880', customer: 'Sara Al-Qahtani', itemTitle: 'Geisha V60 Reserve (250g)', subtotal: 88, vat15: 13.2, total: 101.2, status: 'Delivered', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-c1', titleEn: 'Table 04 Espresso Pull', titleAr: 'تحضير طلب طاولة 04', column: 'progress', assignee: 'Barista #1', amount: 59.8, dueDate: '2026-12-29' },
      { id: 'kb-c2', titleEn: 'Roast Batch #19 Cooling', titleAr: 'تبريد حمصة رقم 19', column: 'todo', assignee: 'Roaster', amount: 880, dueDate: '2026-12-30' },
      { id: 'kb-c3', titleEn: 'Morning Pastry Display', titleAr: 'تجهيز ركن المخبوزات', column: 'done', assignee: 'Barista #2', amount: 340, dueDate: '2026-12-29' },
    ],
    bookings: [
      { id: 'bk-c1', client: 'VIP Tasting Table', serviceEn: 'Barista Cupping Session', serviceAr: 'جلسة تذوق القهوة المختصة', date: '2026-12-30', time: '19:30', fee: 180, status: 'Confirmed' },
    ],
  },
  {
    id: 'saudi_ecom_mada',
    brandEn: 'Najd Direct Storefront',
    brandAr: 'متجر نجد الإلكتروني',
    subtitleEn: 'Mada · Apple Pay · Tabby 4x Split Checkout',
    subtitleAr: 'دفع فوري عبر مدى · أبل باي · تقسيط تابي',
    domain: 'Saudi E-Commerce',
    keywords: ['ecommerce', 'store', 'shop', 'mada', 'tabby', 'apple pay', 'checkout', 'cart', 'متجر', 'مدى', 'تابي', 'تسوق'],
    currency: 'SAR',
    defaultThemeId: 'obsidian_electric_cyan',
    views: ['storefront', 'table', 'charts', 'wizard', 'kanban'],
    primaryView: 'storefront',
    workflows: { stockDeduction: true, vat15: true, zakat25: false, zatcaQr: true },
    items: [
      { id: 'ec-1', sku: 'MADA-101', titleEn: 'Desert Titanium Smart Watch', titleAr: 'ساعة ذكية تيتانيوم إصدار الصحراء', categoryEn: 'Wearables', categoryAr: 'أجهزة ذكية', price: 1290, stock: 19, status: 'Featured', date: '2026-12-29' },
      { id: 'ec-2', sku: 'MADA-204', titleEn: 'Oud & Amber Travel Atomizer', titleAr: 'عطر عود وعنبر للسفر', categoryEn: 'Fragrance', categoryAr: 'عطور فاخرة', price: 340, stock: 45, status: 'Active', date: '2026-12-29' },
      { id: 'ec-3', sku: 'MADA-309', titleEn: 'Carbon MagSafe Charger Pro', titleAr: 'شاحن ماغ سيف كربون سريع', categoryEn: 'Accessories', categoryAr: 'إكسسوارات', price: 195, stock: 11, status: 'Low Stock', date: '2026-12-27' },
    ],
    orders: [
      { id: 'PAY-402', customer: 'Abdulrahman M. (Mada)', itemTitle: 'Desert Titanium Smart Watch', subtotal: 1290, vat15: 193.5, total: 1483.5, status: 'Paid', date: '2026-12-29' },
      { id: 'PAY-401', customer: 'Reem Al-Harbi (Tabby 4x)', itemTitle: 'Oud & Amber Travel Atomizer', subtotal: 340, vat15: 51, total: 391, status: 'Delivered', date: '2026-12-28' },
    ],
    kanban: [
      { id: 'kb-e1', titleEn: 'Aramex Waybill #SA892', titleAr: 'تجهيز شحنة أرامكس #SA892', column: 'todo', assignee: 'Fulfillment', amount: 1483.5, dueDate: '2026-12-29' },
      { id: 'kb-e2', titleEn: 'Tabby Settlement Sync', titleAr: 'مطابقة دفعات تابي', column: 'progress', assignee: 'Finance', amount: 4820, dueDate: '2026-12-30' },
      { id: 'kb-e3', titleEn: 'Express Riyadh Dispatch', titleAr: 'تم تسليم شحنة الرياض السريعة', column: 'done', assignee: 'Courier', amount: 391, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-e1', client: 'Vip Concierge', serviceEn: 'Same-Day Riyadh Courier Window', serviceAr: 'موعد توصيل فوري داخل الرياض', date: '2026-12-29', time: '16:00', fee: 35, status: 'Confirmed' },
    ],
  },
  {
    id: 'zatca_vat_zakat',
    brandEn: 'ZATCA & Zakat Treasury Desk',
    brandAr: 'منصة الزكاة والضريبة وفوترة ZATCA',
    subtitleEn: '15% VAT Invoicing · 2.5% Zakat Calculator · Phase-2 TLV QR',
    subtitleAr: 'حساب ضريبة 15% · زكاة 2.5% · رمز QR المتوافق مع هيئة الزكاة',
    domain: 'FinTech & Compliance',
    keywords: ['zatca', 'vat', 'zakat', 'tax', 'invoice', 'finance', 'kafd', 'treasury', 'accounting', 'زكاة', 'ضريبة', 'فاتورة', 'مالي', 'كافد'],
    currency: 'SAR',
    defaultThemeId: 'royal_emerald_gold',
    views: ['charts', 'table', 'storefront', 'wizard', 'kanban'],
    primaryView: 'charts',
    workflows: { stockDeduction: true, vat15: true, zakat25: true, zatcaQr: true },
    items: [
      { id: 'fin-1', sku: 'ZTC-PRO', titleEn: 'Q4 Corporate Tax Retainer', titleAr: 'باقة التدقيق الضريبي للربع الرابع', categoryEn: 'Advisory', categoryAr: 'استشارات ضريبية', price: 4500, stock: 25, status: 'Featured', date: '2026-12-29' },
      { id: 'fin-2', sku: 'ZTC-API', titleEn: 'ZATCA Phase-2 E-Invoicing Pack', titleAr: 'ربط الفوترة الإلكترونية المرحلة الثانية', categoryEn: 'Compliance', categoryAr: 'الامتثال الرقمي', price: 1850, stock: 40, status: 'Active', date: '2026-12-29' },
      { id: 'fin-3', sku: 'ZKT-AUD', titleEn: 'Annual 2.5% Zakat Pool Audit', titleAr: 'مراجعة الوعاء الزكوي السنوي 2.5%', categoryEn: 'Zakat', categoryAr: 'زكاة الشركات', price: 2900, stock: 10, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'ZAT-912', customer: 'Al-Yamamah Contracting', itemTitle: 'Q4 Corporate Tax Retainer', subtotal: 4500, vat15: 675, total: 5175, status: 'Paid', date: '2026-12-29' },
      { id: 'ZAT-911', customer: 'Diriyah Hospitality LLC', itemTitle: 'ZATCA Phase-2 E-Invoicing Pack', subtotal: 1850, vat15: 277.5, total: 2127.5, status: 'Delivered', date: '2026-12-28' },
    ],
    kanban: [
      { id: 'kb-f1', titleEn: 'Verify Cryptographic Stamp CSID', titleAr: 'توثيق الختم التشفيري CSID', column: 'progress', assignee: 'Tax Lead', amount: 2127.5, dueDate: '2026-12-30' },
      { id: 'kb-f2', titleEn: 'Compute Annual 2.5% Zakat Base', titleAr: 'حساب وعاء الزكاة 2.5%', column: 'todo', assignee: 'CPA', amount: 5175, dueDate: '2026-12-31' },
      { id: 'kb-f3', titleEn: 'Submit Monthly 15% VAT Return', titleAr: 'رفع إقرار ضريبة 15%', column: 'done', assignee: 'Controller', amount: 952.5, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-f1', client: 'KAFD Tower B', serviceEn: 'CFO Zakat & VAT Review', serviceAr: 'جلسة مراجعة الزكاة والضريبة', date: '2026-12-30', time: '11:00', fee: 950, status: 'Confirmed' },
    ],
  },
  {
    id: 'clinic_chalet_booking',
    brandEn: 'Jeddah Coastal Wellness & Chalets',
    brandAr: 'بوابة جدة للعيادات والشاليهات',
    subtitleEn: 'Instant Appointment Slots · VIP Medical & Resort Check-In',
    subtitleAr: 'حجز مواعيد فوري · عيادات تخصصية وشاليهات بحرية',
    domain: 'Booking & Healthcare',
    keywords: ['clinic', 'chalet', 'booking', 'appointment', 'health', 'doctor', 'resort', 'jeddah', 'calendar', 'عيادة', 'حجز', 'شاليه', 'موعد', 'جدة', 'طبي'],
    currency: 'SAR',
    defaultThemeId: 'clinical_slate_cobalt',
    views: ['calendar', 'storefront', 'table', 'wizard', 'charts'],
    primaryView: 'calendar',
    workflows: { stockDeduction: true, vat15: true, zakat25: false, zatcaQr: true },
    items: [
      { id: 'cl-1', sku: 'JED-CHK', titleEn: 'Executive Comprehensive Checkup', titleAr: 'فحص طبي شامل تنفيذي', categoryEn: 'Diagnostics', categoryAr: 'عيادة الباطنة', price: 750, stock: 18, status: 'Featured', date: '2026-12-29' },
      { id: 'cl-2', sku: 'JED-VIL', titleEn: 'Red Sea Private Heated Chalet', titleAr: 'شاليه خاص بمسبح دافئ على البحر', categoryEn: 'Resorts', categoryAr: 'شاليهات', price: 1650, stock: 6, status: 'Low Stock', date: '2026-12-30' },
      { id: 'cl-3', sku: 'JED-PHY', titleEn: 'Sports Physiotherapy & Cryo Session', titleAr: 'جلسة علاج طبيعي واستشفاء', categoryEn: 'Recovery', categoryAr: 'علاج طبيعي', price: 380, stock: 22, status: 'Active', date: '2026-12-29' },
    ],
    orders: [
      { id: 'APT-310', customer: 'Noura Al-Otaibi', itemTitle: 'Executive Comprehensive Checkup', subtotal: 750, vat15: 112.5, total: 862.5, status: 'Paid', date: '2026-12-29' },
      { id: 'APT-309', customer: 'Tariq Al-Zahrani', itemTitle: 'Red Sea Private Heated Chalet', subtotal: 1650, vat15: 247.5, total: 1897.5, status: 'Preparing', date: '2026-12-30' },
    ],
    kanban: [
      { id: 'kb-cl1', titleEn: 'Confirm Dr. Layla Lab Panel', titleAr: 'تأكيد تحاليل د. ليلى', column: 'progress', assignee: 'Nurse Hub', amount: 862.5, dueDate: '2026-12-29' },
      { id: 'kb-cl2', titleEn: 'Chalet #04 Keyless Check-In Prep', titleAr: 'تجهيز الدخول الذكي لشاليه 04', column: 'todo', assignee: 'Concierge', amount: 1897.5, dueDate: '2026-12-30' },
      { id: 'kb-cl3', titleEn: 'Patient Follow-up Telehealth', titleAr: 'متابعة استشارة عن بعد', column: 'done', assignee: 'Dr. Ahmed', amount: 380, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-cl1', client: 'Maha Al-Ghamdi', serviceEn: 'Dental & Laser Consultation', serviceAr: 'استشارة تجميل وأسنان', date: '2026-12-30', time: '14:00', fee: 450, status: 'Confirmed' },
      { id: 'bk-cl2', client: 'Sultan Family', serviceEn: 'Obhur Waterfront Villa Night', serviceAr: 'حجز فيلا أبحر البحرية', date: '2026-12-31', time: '15:00', fee: 1650, status: 'Pending' },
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
      { id: 'SAAS-700', customer: 'Dammam Logistics Co.', itemTitle: 'Dedicated SLA Onboarding', subtotal: 890, vat15: 0, total: 890, status: 'Delivered', date: '2026-12-28' },
    ],
    kanban: [
      { id: 'kb-s1', titleEn: 'Close Aramco Digital Pilot', titleAr: 'إغلاق عقد التجربة الرقمية', column: 'progress', assignee: 'AE Lead', amount: 14500, dueDate: '2026-12-30' },
      { id: 'kb-s2', titleEn: 'Security Questionnaire Review', titleAr: 'مراجعة استبيان الأمان', column: 'todo', assignee: 'SecOps', amount: 6200, dueDate: '2026-12-31' },
      { id: 'kb-s3', titleEn: 'Q4 Renewal · RedSea Cloud', titleAr: 'تجديد اشتراك سحابة البحر الأحمر', column: 'done', assignee: 'CS Team', amount: 9800, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-s1', client: 'VP Engineering Call', serviceEn: 'Live Architecture Demo', serviceAr: 'عرض معماري مباشر', date: '2026-12-30', time: '10:30', fee: 0, status: 'Confirmed' },
    ],
  },
  {
    id: 'student_lms_flashcards',
    brandEn: 'Iqra Interactive Academy & LMS',
    brandAr: 'أكاديمية اقرأ وبطاقات المراجعة',
    subtitleEn: 'Spaced-Repetition Flashcards · Cohorts · Mastery Tracking',
    subtitleAr: 'بطاقات استذكار ذكية · مسارات تعلم · متابعة الإتقان',
    domain: 'EdTech & LMS',
    keywords: ['lms', 'student', 'study', 'flashcards', 'course', 'academy', 'quiz', 'learn', 'تعليم', 'طالب', 'دورة', 'بطاقات', 'مراجعة'],
    currency: 'SAR',
    defaultThemeId: 'clinical_slate_cobalt',
    views: ['wizard', 'table', 'kanban', 'storefront', 'charts'],
    primaryView: 'wizard',
    workflows: { stockDeduction: true, vat15: true, zakat25: false, zatcaQr: false },
    items: [
      { id: 'ed-1', sku: 'LMS-AI', titleEn: 'Applied AI & Python Cohort', titleAr: 'معسكر الذكاء الاصطناعي وبايثون', categoryEn: 'Bootcamp', categoryAr: 'معسكرات تقنية', price: 690, stock: 30, status: 'Featured', date: '2026-12-29' },
      { id: 'ed-2', sku: 'LMS-FC', titleEn: 'Medical Anatomy Flashcard Deck', titleAr: 'بطاقات التشريح الطبي (600 بطاقة)', categoryEn: 'Flashcards', categoryAr: 'بطاقات ذكية', price: 95, stock: 90, status: 'Active', date: '2026-12-29' },
      { id: 'ed-3', sku: 'LMS-IEL', titleEn: 'IELTS Band 8.0 Intensive', titleAr: 'مسار الآيلتس المكثف', categoryEn: 'Languages', categoryAr: 'لغات', price: 420, stock: 14, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'EDU-512', customer: 'Ziad Al-Subaie', itemTitle: 'Applied AI & Python Cohort', subtotal: 690, vat15: 103.5, total: 793.5, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-ed1', titleEn: 'Module 3 Neural Networks Quiz', titleAr: 'اختبار الوحدة الثالثة: الشبكات العصبية', column: 'todo', assignee: 'Cohort A', amount: 100, dueDate: '2026-12-30' },
      { id: 'kb-ed2', titleEn: 'Flashcard Streak: 14 Days', titleAr: 'سلسلة المراجعة اليومية: 14 يوم', column: 'progress', assignee: 'Student', amount: 95, dueDate: '2026-12-29' },
      { id: 'kb-ed3', titleEn: 'Capstone Rubric Graded', titleAr: 'تم تقييم مشروع التخرج', column: 'done', assignee: 'Mentor', amount: 98, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-ed1', client: 'Live Office Hours', serviceEn: '1-on-1 Thesis Mentor Review', serviceAr: 'جلسة توجيه أكاديمية فردية', date: '2026-12-30', time: '18:00', fee: 120, status: 'Confirmed' },
    ],
  },
  {
    id: 'real_estate_portal',
    brandEn: 'Diriyah Horizon Realty',
    brandAr: 'بوابة أفق الدرعية العقارية',
    subtitleEn: 'Smart Villas · Off-Plan Payment Calculator · Viewing Slots',
    subtitleAr: 'فلل ذكية · حاسبة الدفعات العقارية · حجز معاينات',
    domain: 'PropTech & Real Estate',
    keywords: ['real estate', 'property', 'villa', 'apartment', 'rent', 'diriyah', 'housing', 'عقار', 'فيلا', 'شقة', 'الدرعية', 'معاينة'],
    currency: 'SAR',
    defaultThemeId: 'warm_alabaster_terracotta',
    views: ['storefront', 'table', 'calendar', 'charts', 'wizard'],
    primaryView: 'storefront',
    workflows: { stockDeduction: true, vat15: false, zakat25: true, zatcaQr: true },
    items: [
      { id: 're-1', sku: 'DIR-V09', titleEn: 'Salmani Courtyard Villa (480m²)', titleAr: 'فيلا بطراز سلماني مع فناء داخلي (480م²)', categoryEn: 'Diriyah North', categoryAr: 'شمال الدرعية', price: 3850000, stock: 3, status: 'Featured', date: '2026-12-29' },
      { id: 're-2', sku: 'KFD-P14', titleEn: 'KAFD Sky Penthouse Loft', titleAr: 'بنتهاوس مطل في كافد', categoryEn: 'Olaya / KAFD', categoryAr: 'العليا وكافد', price: 2450000, stock: 5, status: 'Low Stock', date: '2026-12-28' },
      { id: 're-3', sku: 'RE-BOOK', titleEn: 'Private Architectural Tour Pass', titleAr: 'حجز معاينة عقارية خاصة', categoryEn: 'Viewings', categoryAr: 'معاينات', price: 500, stock: 25, status: 'Active', date: '2026-12-29' },
    ],
    orders: [
      { id: 'PROP-19', customer: 'Al-Rajhi Private Office', itemTitle: 'Private Architectural Tour Pass', subtotal: 500, vat15: 0, total: 500, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-re1', titleEn: 'Escrow Wafi Milestone #2', titleAr: 'اعتماد دفعة وافي العقارية', column: 'progress', assignee: 'Broker', amount: 385000, dueDate: '2026-12-30' },
      { id: 'kb-re2', titleEn: 'Floorplan 3D Walkthrough', titleAr: 'مراجعة المخطط الثلاثي الأبعاد', column: 'todo', assignee: 'Architect', amount: 245000, dueDate: '2026-12-31' },
      { id: 'kb-re3', titleEn: 'Deed Verification Completed', titleAr: 'تم توثيق الصك الإلكتروني', column: 'done', assignee: 'Legal', amount: 500, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-re1', client: 'Salman Al-Anazi', serviceEn: 'On-Site Villa Twilight Viewing', serviceAr: 'معاينة ميدانية وقت الغروب', date: '2026-12-30', time: '17:00', fee: 0, status: 'Confirmed' },
    ],
  },
  {
    id: 'fitness_diet_coach',
    brandEn: 'Apex Hypertrophy & Nutrition Coach',
    brandAr: 'مدرب القوة والتغذية الذكي',
    subtitleEn: 'Macro Splits · Progressive Overload Tracker · Coach Plans',
    subtitleAr: 'توزيع الماكروز · تتبع الأوزان التدريبية · خطط تغذية',
    domain: 'Fitness & Health',
    keywords: ['fitness', 'diet', 'gym', 'workout', 'macro', 'calories', 'coach', 'nutrition', 'لياقة', 'تمرين', 'دايت', 'تغذية', 'نادي'],
    currency: 'SAR',
    defaultThemeId: 'obsidian_electric_cyan',
    views: ['charts', 'wizard', 'kanban', 'storefront', 'table'],
    primaryView: 'charts',
    workflows: { stockDeduction: true, vat15: true, zakat25: false, zatcaQr: false },
    items: [
      { id: 'fit-1', sku: 'FIT-12W', titleEn: '12-Week Lean Recomp Protocol', titleAr: 'برنامج التنشيف وبناء العضل 12 أسبوع', categoryEn: 'Coaching', categoryAr: 'تدريب شخصي', price: 490, stock: 25, status: 'Featured', date: '2026-12-29' },
      { id: 'fit-2', sku: 'FIT-MEAL', titleEn: 'High-Protein Macro Meal Box (5d)', titleAr: 'بوكس وجبات عالية البروتين (5 أيام)', categoryEn: 'Meal Prep', categoryAr: 'وجبات صحية', price: 310, stock: 18, status: 'Active', date: '2026-12-29' },
      { id: 'fit-3', sku: 'FIT-CRE', titleEn: 'Creapure Micronized Pack', titleAr: 'كرياتين نقي للرياضيين', categoryEn: 'Supplements', categoryAr: 'مكملات', price: 145, stock: 9, status: 'Low Stock', date: '2026-12-27' },
    ],
    orders: [
      { id: 'GYM-604', customer: 'Bader Al-Mutairi', itemTitle: '12-Week Lean Recomp Protocol', subtotal: 490, vat15: 73.5, total: 563.5, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-ft1', titleEn: 'Push Day · Incline DB 4x10', titleAr: 'تمرين صدر وكتف 4 جولات', column: 'done', assignee: 'Athlete', amount: 2450, dueDate: '2026-12-29' },
      { id: 'kb-ft2', titleEn: 'Evening Macros: 185g Protein', titleAr: 'هدف البروتين اليومي: 185 جم', column: 'progress', assignee: 'Nutrition', amount: 185, dueDate: '2026-12-29' },
      { id: 'kb-ft3', titleEn: 'Sunday Body Scan Check-In', titleAr: 'فحص InBody الأسبوعي', column: 'todo', assignee: 'Coach', amount: 0, dueDate: '2026-12-31' },
    ],
    bookings: [
      { id: 'bk-ft1', client: 'Yousef K.', serviceEn: 'Form Check & VO2 Assessment', serviceAr: 'تقييم الأداء واللياقة', date: '2026-12-30', time: '20:00', fee: 190, status: 'Confirmed' },
    ],
  },
  {
    id: 'law_firm_cases',
    brandEn: 'Al-Mizan Legal & Case Vault',
    brandAr: 'مكتب الميزان للمحاماة وإدارة القضايا',
    subtitleEn: 'Court Docket Sync · Retainer Billing · Najiz Hearing Alerts',
    subtitleAr: 'متابعة الجلسات القضائية · فواتير الأتعاب · تنبيهات ناجز',
    domain: 'LegalTech',
    keywords: ['law', 'legal', 'lawyer', 'case', 'court', 'contract', 'najiz', 'docket', 'محاماة', 'قضية', 'قانون', 'محكمة', 'ناجز', 'عقد'],
    currency: 'SAR',
    defaultThemeId: 'warm_alabaster_terracotta',
    views: ['table', 'kanban', 'calendar', 'charts', 'storefront'],
    primaryView: 'table',
    workflows: { stockDeduction: false, vat15: true, zakat25: true, zatcaQr: true },
    items: [
      { id: 'law-1', sku: 'LEG-COM', titleEn: 'Commercial Arbitration Defense', titleAr: 'ترافع وتحكيم تجاري للشركات', categoryEn: 'Litigation', categoryAr: 'قضايا تجارية', price: 6500, stock: 12, status: 'Featured', date: '2026-12-29' },
      { id: 'law-2', sku: 'LEG-NDA', titleEn: 'Bilingual SPA & SHA Contract Draft', titleAr: 'صياغة عقود استحواذ ثنائية اللغة', categoryEn: 'Corporate', categoryAr: 'شركات', price: 2800, stock: 20, status: 'Active', date: '2026-12-29' },
      { id: 'law-3', sku: 'LEG-CON', titleEn: '60-Min Senior Counsel Advisory', titleAr: 'استشارة قانونية مستعجلة (60 دقيقة)', categoryEn: 'Advisory', categoryAr: 'استشارات', price: 850, stock: 9, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'CAS-204', customer: 'Gulf Energy Holdings', itemTitle: 'Commercial Arbitration Defense', subtotal: 6500, vat15: 975, total: 7475, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-l1', titleEn: 'Commercial Court Hearing #412', titleAr: 'جلسة المحكمة التجارية #412', column: 'progress', assignee: 'Partner', amount: 7475, dueDate: '2026-12-30' },
      { id: 'kb-l2', titleEn: 'File Evidence Memo via Najiz', titleAr: 'إيداع مذكرة الدفاع عبر ناجز', column: 'todo', assignee: 'Associate', amount: 2800, dueDate: '2026-12-31' },
      { id: 'kb-l3', titleEn: 'Trademark Registration Cert Issued', titleAr: 'صدور شهادة العلامة التجارية', column: 'done', assignee: 'IP Counsel', amount: 1950, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-l1', client: 'Board Legal Briefing', serviceEn: 'M&A Regulatory Walkthrough', serviceAr: 'اجتماع الحوكمة القانونية', date: '2026-12-30', time: '13:00', fee: 850, status: 'Confirmed' },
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
      { id: 'sup-2', sku: 'HUB-BOT', titleEn: 'Arabic/English Triage Copilot', titleAr: 'مساعد فرز التذاكر عربي/إنجليزي', categoryEn: 'Automation', categoryAr: 'أتمتة ذكية', price: 149, stock: 60, status: 'Active', date: '2026-12-29' },
      { id: 'sup-3', sku: 'HUB-SLA', titleEn: '24/7 VIP Priority SLA Tier', titleAr: 'باقة الاستجابة الفائقة 24/7', categoryEn: 'Enterprise', categoryAr: 'مؤسسات', price: 399, stock: 14, status: 'Low Stock', date: '2026-12-28' },
    ],
    orders: [
      { id: 'TKT-908', customer: 'Careem Merchant Desk', itemTitle: 'Arabic/English Triage Copilot', subtotal: 149, vat15: 0, total: 149, status: 'Paid', date: '2026-12-29' },
    ],
    kanban: [
      { id: 'kb-su1', titleEn: 'VIP Ticket #992: Refund Webhook', titleAr: 'تذكرة #992: تفعيل استرداد فوري', column: 'progress', assignee: 'Tier-2 Ops', amount: 149, dueDate: '2026-12-29' },
      { id: 'kb-su2', titleEn: 'Verify WhatsApp Business Template', titleAr: 'اعتماد قالب واتساب للأعمال', column: 'todo', assignee: 'Support AI', amount: 79, dueDate: '2026-12-30' },
      { id: 'kb-su3', titleEn: 'Zero-Wait KB Article Published', titleAr: 'تم نشر دليل المساعدة الذاتي', column: 'done', assignee: 'Docs Bot', amount: 0, dueDate: '2026-12-28' },
    ],
    bookings: [
      { id: 'bk-su1', client: 'Enterprise Ops Team', serviceEn: 'SLA Escalation Drill', serviceAr: 'تدريب خطة التصعيد السريع', date: '2026-12-30', time: '15:30', fee: 0, status: 'Confirmed' },
    ],
  },
];

export function matchTopGoldenBuilds(prompt: string, limit = 2): GoldenBuildBlueprint[] {
  const clean = String(prompt || '').toLowerCase().trim();
  if (!clean) return GOLDEN_BUILDS_CATALOG.slice(0, limit);

  const scored = GOLDEN_BUILDS_CATALOG.map((bp, index) => {
    let score = 0;
    for (const kw of bp.keywords) {
      if (clean.includes(kw)) {
        score += kw.length > 4 ? 12 : 7;
      }
    }
    if (clean.includes(bp.brandEn.toLowerCase()) || clean.includes(bp.brandAr)) {
      score += 20;
    }
    if (clean.includes(bp.domain.toLowerCase())) {
      score += 8;
    }
    return { bp, score, index };
  });

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index));
  return scored.slice(0, Math.max(1, limit)).map((s) => s.bp);
}

export function getGoldenBlueprintById(id: string): GoldenBuildBlueprint {
  return GOLDEN_BUILDS_CATALOG.find((b) => b.id === id) || GOLDEN_BUILDS_CATALOG[0];
}

export function getCatalogByteSize(): number {
  return new TextEncoder().encode(JSON.stringify(GOLDEN_BUILDS_CATALOG)).length;
}
