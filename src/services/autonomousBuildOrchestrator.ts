/**
 * autonomousBuildOrchestrator.ts — Endlock Studio
 * Autonomous AI Co-Founder & Full-Control App Builder System
 *
 * Powers:
 *  - `🎲 Random Idea (AI Invents & Builds)` (non-repeating commercial app & game vault)
 *  - `🤖 Make the AI Build the Idea`
 *  - Control Mode choice: `🤝 Plan Together With Me` vs `👑 Full AI Privilege`
 *  - Strict $0 Free-Only Default Policy (paid integrations added ONLY if explicitly requested)
 *  - Smart "📋 Your Turn — 2-Minute Setup Needed" handoff checklist generator
 */

import type { StudioLangCode } from './i18nEngine';

export type AutonomousControlMode = 'plan-together' | 'full-privilege';

export type AutonomousStageId = 'architect' | 'engineer' | 'qa-verify';

export interface AutonomousEngineSelection {
  id: string;
  label: string;
  cost: '$0 Free' | 'Paid (Requested)';
  why: string;
}

export interface UserActionChecklistItem {
  id: string;
  title: string;
  steps: string[];
  estimatedTime: string;
}

export interface AutonomousBuildPlan {
  id: string;
  ideaTitle: string;
  ideaCategory: 'saas' | 'ecommerce' | 'productivity' | 'fintech' | 'health' | 'game' | 'creator';
  prompt: string;
  source: 'random' | 'user';
  lang: StudioLangCode;
  engines: AutonomousEngineSelection[];
  paidIntegrationsRequested: string[];
  estimatedSeconds: number;
  estimatedLabel: string;
  plainEnglishSummary: string;
  spokenAnnouncement: string;
  confirmationQuestion: string;
  userActionChecklist: UserActionChecklistItem[];
}

export interface AutonomousIdeaTemplate {
  id: string;
  category: AutonomousBuildPlan['ideaCategory'];
  titleEn: string;
  titleAr: string;
  titleTr: string;
  promptEn: string;
  promptAr: string;
  promptTr: string;
}

const RECENT_IDEAS_STORAGE_KEY = 'endlock_recent_auto_ideas_v1';
const memoryRecentIdeaIds: string[] = [];

export const AUTONOMOUS_COMMERCIAL_IDEAS: AutonomousIdeaTemplate[] = [
  {
    id: 'auto-saas-field-service',
    category: 'saas',
    titleEn: 'VoltDispatch — Solar & EV Field Service CRM',
    titleAr: 'فولت ديسباتش — منصة إدارة فرق الصيانة والطاقة الشمسية',
    titleTr: 'VoltDispatch — Güneş Enerjisi ve EV Saha Servis CRM',
    promptEn:
      'Build VoltDispatch, a full-stack field service CRM for solar & EV technicians with live job dispatch Kanban, customer booking calendar, SLA countdowns, parts inventory tracker, printable tax invoices, and Owner Analytics Dashboard saved via window.endlockDB.',
    promptAr:
      'ابنِ تطبيق VoltDispatch لإدارة فرق صيانة الطاقة الشمسية وشواحن السيارات مع لوحة مهام Kanban وجدول حجوزات العملاء ومتابعة المخزون وفواتير قابلة للطباعة ولوحة تحكم للمالك محفوظة عبر window.endlockDB.',
    promptTr:
      'VoltDispatch adlı güneş enerjisi ve EV teknik servis CRM uygulamasını oluştur: Kanban iş takibi, müşteri randevu takvimi, parça envanteri, yazdırılabilir fatura ve window.endlockDB ile kayıtlı yönetici paneli.',
  },
  {
    id: 'auto-ecom-specialty-drops',
    category: 'ecommerce',
    titleEn: 'Kanso Roasters — Small-Batch Coffee Subscription Hub',
    titleAr: 'كانسو روسترز — متجر اشتراكات القهوة المختصة',
    titleTr: 'Kanso Roasters — Nitelikli Kahve Abonelik Mağazası',
    promptEn:
      'Build Kanso Roasters, an editorial specialty coffee storefront with grind selector, recurring subscription builder, live shopping cart drawer, promo codes, guest checkout, order status tracker, and Owner Inventory & Revenue Dashboard powered by window.endlockDB.',
    promptAr:
      'ابنِ متجر Kanso Roasters للقهوة المختصة مع اختيار درجة الطحن وباني الاشتراكات وسلة تسوق فورية وأكواد خصم وتتبع الطلبات ولوحة إدارة المخزون والإيرادات عبر window.endlockDB.',
    promptTr:
      'Kanso Roasters özel kahve mağazasını oluştur: öğütme seçici, abonelik oluşturucu, canlı sepet, indirim kodları, sipariş takibi ve window.endlockDB tabanlı yönetici paneli.',
  },
  {
    id: 'auto-health-physio-studio',
    category: 'health',
    titleEn: 'PulseForm — Rehab & Mobility Coaching App',
    titleAr: 'بالس فورم — منصة العلاج الطبيعي وتمارين المرونة',
    titleTr: 'PulseForm — Fizyoterapi ve Mobilite Koçluk Uygulaması',
    promptEn:
      'Build PulseForm, a calm clinical mobility & rehab tracker with guided exercise routines, rest interval timer, daily pain/range-of-motion log, interactive progress charts, patient appointment bookings, and coach dashboard persisted with window.endlockDB.',
    promptAr:
      'ابنِ تطبيق PulseForm للعلاج الطبيعي والمرونة مع برامج تمارين موجهة ومؤقت راحة وسجل يومي للألم ومدى الحركة ورسوم بيانية تفاعلية وحجوزات المرضى عبر window.endlockDB.',
    promptTr:
      'PulseForm rehabilitasyon ve mobilite uygulamasını oluştur: egzersiz programları, dinlenme sayacı, günlük ağrı/hareket takibi, ilerleme grafikleri ve window.endlockDB destekli koç paneli.',
  },
  {
    id: 'auto-fintech-freelance-os',
    category: 'fintech',
    titleEn: 'LedgerFlow — Freelancer Cashflow & Invoice OS',
    titleAr: 'ليدجر فلو — نظام التدفق النقدي وفواتير المستقلين',
    titleTr: 'LedgerFlow — Serbest Çalışan Nakit Akışı ve Fatura OS',
    promptEn:
      'Build LedgerFlow, a crisp multi-currency freelancer finance OS with automated tax-set-aside calculator, client retainer tracker, invoice builder with QR verification & print view, expense receipt categorizer, and 12-month cashflow projection chart saved via window.endlockDB.',
    promptAr:
      'ابنِ تطبيق LedgerFlow المالي للمستقلين متعدد العملات مع حاسبة ادخار الضرائب ومتابعة عقود العملاء ومنشئ فواتير مع رمز QR ومصنف مصروفات وتوقعات التدفق النقدي عبر window.endlockDB.',
    promptTr:
      'LedgerFlow çoklu para birimli serbest çalışan finans OS uygulamasını oluştur: vergi ayırma hesaplayıcısı, müşteri takibi, QR kodlu fatura oluşturucu, gider kategorileri ve 12 aylık nakit akışı grafiği.',
  },
  {
    id: 'auto-creator-podcast-hq',
    category: 'creator',
    titleEn: 'WaveDeck — Podcast Production & Sponsor Studio',
    titleAr: 'ويف ديك — استوديو إنتاج البودكاست والرعاة',
    titleTr: 'WaveDeck — Podcast Prodüksiyon ve Sponsorluk Stüdyosu',
    promptEn:
      'Build WaveDeck, a creator production cockpit for podcasters with episode pipeline board, show-notes markdown editor, sponsor slot revenue tracker, guest scheduling calendar, clip timestamp markers, and audience growth charts stored in window.endlockDB.',
    promptAr:
      'ابنِ منصة WaveDeck لصناع البودكاست مع لوحة مراحل الحلقات ومحرر ملاحظات وإدارة عقود الرعاة وجدول الضيوف وعلامات المقاطع القصيرة ورسوم النمو عبر window.endlockDB.',
    promptTr:
      'WaveDeck podcast prodüksiyon panelini oluştur: bölüm akış panosu, gösteri notları editörü, sponsorluk gelir takibi, konuk takvimi ve dinleyici büyüme grafikleri.',
  },
  {
    id: 'auto-productivity-focus-room',
    category: 'productivity',
    titleEn: 'DeepGrid — Sprint Planner & Habit Matrix',
    titleAr: 'ديب جريد — مخطط السبرنت ومصفوفة العادات اليومية',
    titleTr: 'DeepGrid — Sprint Planlayıcı ve Alışkanlık Matrisi',
    promptEn:
      'Build DeepGrid, a minimal high-contrast productivity workspace combining a 90-minute focus timer, weekly sprint board, daily habit streak heatmap, quick capture scratchpad, keyboard shortcuts, and completion analytics persisted with window.endlockDB.',
    promptAr:
      'ابنِ مساحة DeepGrid للإنتاجية مع مؤقت تركيز 90 دقيقة ولوحة سبرنت أسبوعية وخريطة التزام بالعادات اليومية وملاحظات سريعة وتحليلات إنجاز عبر window.endlockDB.',
    promptTr:
      'DeepGrid verimlilik uygulamasını oluştur: 90 dakikalık odak sayacı, haftalık sprint panosu, günlük alışkanlık ısı haritası, hızlı not alanı ve tamamlanma analizleri.',
  },
  {
    id: 'auto-game-neon-courier',
    category: 'game',
    titleEn: 'SkyDrift Courier — 60 FPS Rooftop Arcade Runner',
    titleAr: 'سكاي دريفت كوريير — لعبة توصيل سريعة على أسطح المدن',
    titleTr: 'SkyDrift Courier — 60 FPS Çatı Arcade Koşu Oyunu',
    promptEn:
      'Build SkyDrift Courier, a playable 60 FPS 2D rooftop delivery arcade game with smooth jump/dash physics, combo multipliers, rival drone obstacles, particle trails, Web Audio synth SFX, pause/restart overlay, mobile touch controls, and persistent high-score leaderboard via window.endlockDB.',
    promptAr:
      'ابنِ لعبة SkyDrift Courier القابلة للعب بسرعة 60 إطار مع فيزياء قفز واندفاع ومضاعفات كومبو وعقبات درون وتأثيرات جسيمات ومؤثرات صوتية وتحكم لمسي ولوحة متصدرين عبر window.endlockDB.',
    promptTr:
      'SkyDrift Courier 60 FPS 2D çatı arcade oyununu oluştur: akıcı zıplama/atılma fiziği, kombo çarpanları, drone engelleri, parçacık efektleri, dokunmatik kontrol ve yüksek skor tablosu.',
  },
  {
    id: 'auto-game-orbit-tycoon',
    category: 'game',
    titleEn: 'StarDock Alpha — Orbital Station Strategy Sim',
    titleAr: 'ستار دوك ألفا — محاكاة إدارة محطة فضائية',
    titleTr: 'StarDock Alpha — Yörünge İstasyonu Strateji Oyunu',
    promptEn:
      'Build StarDock Alpha, a sleek 60 FPS orbital resource management game where players expand solar arrays, dock cargo shuttles, balance oxygen & power telemetry, unlock upgrades, trigger random space events, and auto-save progress to window.endlockDB.',
    promptAr:
      'ابنِ لعبة StarDock Alpha الاستراتيجية لإدارة محطة فضائية مع توسعة الألواح الشمسية واستقبال المكوكات وموازنة الأكسجين والطاقة والترقيات والأحداث العشوائية وحفظ التقدم عبر window.endlockDB.',
    promptTr:
      'StarDock Alpha yörünge istasyonu yönetim oyununu oluştur: güneş panelleri, kargo mekiği kenetlenmesi, oksijen ve enerji dengesi, yükseltmeler ve otomatik kayıt.',
  },
  {
    id: 'auto-saas-restaurant-os',
    category: 'saas',
    titleEn: 'TablePulse — Live Kitchen & Table Turnover OS',
    titleAr: 'تيبل بالس — نظام إدارة المطاعم والمطبخ الحي',
    titleTr: 'TablePulse — Canlı Mutfak ve Masa Yönetim OS',
    promptEn:
      'Build TablePulse, a modern restaurant operations OS with interactive table floorplan, kitchen ticket display queue, digital QR menu preview, waiter split-bill calculator, low-ingredient stock alerts, and daily sales analytics saved via window.endlockDB.',
    promptAr:
      'ابنِ نظام TablePulse لإدارة المطاعم مع مخطط طاولات تفاعلي وشاشة طلبات المطبخ وقائمة QR رقمية وحاسبة تقسيم الفاتورة وتنبيهات المخزون وتحليلات المبيعات عبر window.endlockDB.',
    promptTr:
      'TablePulse restoran yönetim sistemini oluştur: etkileşimli masa planı, mutfak sipariş ekranı, QR menü önizlemesi, hesap bölme ve günlük satış analizleri.',
  },
  {
    id: 'auto-ecom-architecture-market',
    category: 'ecommerce',
    titleEn: 'FormaGoods — Curated Home & Lighting Store',
    titleAr: 'فورما غودز — متجر الديكور والإضاءة العصرية',
    titleTr: 'FormaGoods — Modern Ev ve Aydınlatma Mağazası',
    promptEn:
      'Build FormaGoods, a minimalist architectural lighting & furniture storefront with room filter chips, finish/color swatch toggles, instant shopping bag, trade quote builder, saved wishlist, and Owner Catalog Dashboard persisted via window.endlockDB.',
    promptAr:
      'ابنِ متجر FormaGoods للإضاءة والأثاث العصري مع فلاتر الغرف وتبديل الألوان والخامات وسلة تسوق فورية ومنشئ عروض الأسعار وقائمة المفضلة ولوحة إدارة الكتالوج عبر window.endlockDB.',
    promptTr:
      'FormaGoods minimalist ev ve aydınlatma mağazasını oluştur: oda filtreleri, renk/malzeme seçici, anlık sepet, teklif oluşturucu, favoriler ve katalog yönetim paneli.',
  },
  {
    id: 'auto-saas-language-tutor',
    category: 'creator',
    titleEn: 'LexiSprint — Spaced-Repetition Flashcard Studio',
    titleAr: 'ليكسي سبرنت — استوديو البطاقات الذكية لتعلم اللغات',
    titleTr: 'LexiSprint — Akıllı Dil Öğrenme Kart Stüdyosu',
    promptEn:
      'Build LexiSprint, an interactive spaced-repetition language learning app with customizable flashcard decks, flip animations, SM-2 review rating buttons, daily XP streak ring, quiz challenge mode, and mastery analytics persisted via window.endlockDB.',
    promptAr:
      'ابنِ تطبيق LexiSprint لتعلم اللغات بنظام التكرار المتباعد مع بطاقات تعليمية قابلة للتخصيص وتقليب سلس وتقييم صعوبة ووضع اختبار وسلسلة يومية عبر window.endlockDB.',
    promptTr:
      'LexiSprint aralıklı tekrar dil öğrenme uygulamasını oluştur: özel kart desteleri, çevirme animasyonları, SM-2 değerlendirme, günlük seri ve quiz modu.',
  },
  {
    id: 'auto-productivity-event-hub',
    category: 'productivity',
    titleEn: 'StagePass — Summit Agenda & Ticket Check-In App',
    titleAr: 'ستيج باس — تطبيق المؤتمرات والتذاكر الرقمية',
    titleTr: 'StagePass — Etkinlik Programı ve Bilet Check-In',
    promptEn:
      'Build StagePass, an executive event & conference platform with multi-track agenda builder, speaker profiles, interactive attendee seat/ticket RSVP pass, live Q&A upvote board, QR check-in scanner simulator, and organizer dashboard synced via window.endlockDB.',
    promptAr:
      'ابنِ منصة StagePass لإدارة المؤتمرات مع جدول فعاليات متعدد المسارات وملفات المتحدثين وتذكرة حضور رقمية ولوحة أسئلة تفاعلية ومحاكاة فحص QR ولوحة منظم عبر window.endlockDB.',
    promptTr:
      'StagePass etkinlik ve konferans platformunu oluştur: çok kanallı program, konuşmacı profilleri, dijital bilet, canlı soru-cevap oylama ve organizatör paneli.',
  },
];

function loadRecentIdeaIds(): string[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(RECENT_IDEAS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return [...memoryRecentIdeaIds];
}

function saveRecentIdeaId(id: string): void {
  const prev = loadRecentIdeaIds().filter((x) => x !== id);
  const next = [...prev, id].slice(-Math.max(4, AUTONOMOUS_COMMERCIAL_IDEAS.length - 2));
  memoryRecentIdeaIds.length = 0;
  memoryRecentIdeaIds.push(...next);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RECENT_IDEAS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
}

export function inventRandomCommercialIdea(lang: StudioLangCode): AutonomousIdeaTemplate {
  const recent = new Set(loadRecentIdeaIds());
  let candidates = AUTONOMOUS_COMMERCIAL_IDEAS.filter((idea) => !recent.has(idea.id));
  if (candidates.length === 0) {
    candidates = [...AUTONOMOUS_COMMERCIAL_IDEAS];
  }
  const idx = Math.floor(Math.random() * candidates.length);
  const chosen = candidates[idx] || AUTONOMOUS_COMMERCIAL_IDEAS[0];
  saveRecentIdeaId(chosen.id);
  return chosen;
}

export function localizeIdea(
  idea: AutonomousIdeaTemplate,
  lang: StudioLangCode
): { title: string; prompt: string } {
  if (lang === 'ar' || lang === 'ur') {
    return { title: idea.titleAr, prompt: idea.promptAr };
  }
  if (lang === 'tr') {
    return { title: idea.titleTr, prompt: idea.promptTr };
  }
  return { title: idea.titleEn, prompt: idea.promptEn };
}

export function detectExplicitPaidIntegrations(prompt: string): string[] {
  const p = String(prompt || '').toLowerCase();
  const hits: string[] = [];
  if (/\bstripe\b|\bpaid\s+checkout\b|\bcredit\s+card\s+gateway\b/.test(p)) hits.push('Stripe Payments');
  if (/\bpaid\s+claude\b|\banthropic\s+api\b/.test(p)) hits.push('Anthropic Claude API');
  if (/\bopenai\s+api\b|\bgpt-?4\b|\bpaid\s+openai\b/.test(p)) hits.push('OpenAI Paid API');
  if (/\btwilio\b|\bpaid\s+sms\b/.test(p)) hits.push('Twilio SMS');
  if (/\bsendgrid\b|\bresend\s+api\b/.test(p)) hits.push('Transactional Email API');
  return hits;
}

export function selectZeroCostEnginesAndEstimate(prompt: string): {
  engines: AutonomousEngineSelection[];
  paidIntegrationsRequested: string[];
  estimatedSeconds: number;
  estimatedLabel: string;
} {
  const p = String(prompt || '').toLowerCase();
  const paidIntegrationsRequested = detectExplicitPaidIntegrations(prompt);

  const engines: AutonomousEngineSelection[] = [
    {
      id: 'esbuild-wasm',
      label: 'esbuild-wasm Virtual Bundler',
      cost: '$0 Free',
      why: 'Compiles TypeScript & React inside your browser with zero server bills.',
    },
    {
      id: 'endlock-db',
      label: 'window.endlockDB + Endlock Cloud',
      cost: '$0 Free',
      why: 'Multi-tenant live saving, cross-tab sync, and automatic IndexedDB persistence.',
    },
    {
      id: 'openrouter-free',
      label: 'OpenRouter (:free) AI Brain',
      cost: '$0 Free',
      why: 'Zero-cost PKCE AI model routing when connected (with <5ms local fallback).',
    },
  ];

  const isGame = /\b(game|arcade|runner|platformer|shooter|racing|puzzle|tycoon|60\s*fps|phaser|three\.?js|3d|2d)\b/.test(p);
  const needsSql = /\b(sql|postgres|pglite|relational|invoice|ledger|inventory|crm|erp|report|analytics|booking|orders?)\b/.test(p);
  const needsPython = /\b(python|pyodide|pandas|numpy|data\s+science|notebook)\b/.test(p);

  if (needsSql) {
    engines.push({
      id: 'pglite-sql',
      label: 'window.endlockSQL (PGlite WASM)',
      cost: '$0 Free',
      why: 'Real PostgreSQL relational tables stored locally in IndexedDB.',
    });
  }
  if (isGame) {
    engines.push({
      id: 'game-runtime',
      label: /\b(3d|three|webgl|voxel)\b/.test(p) ? 'Three.js WebGL 60 FPS Runtime' : 'Phaser 3 / Canvas 60 FPS Runtime',
      cost: '$0 Free',
      why: 'Hardware-accelerated 60 FPS game loop, particles, and touch controls.',
    });
  }
  if (needsPython) {
    engines.push({
      id: 'pyodide',
      label: 'Pyodide Python 3.12 WASM Worker',
      cost: '$0 Free',
      why: 'Runs Python directly on the user CPU with zero server cost.',
    });
  }

  for (const paid of paidIntegrationsRequested) {
    engines.push({
      id: `paid-${paid.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      label: paid,
      cost: 'Paid (Requested)',
      why: 'Included only because you explicitly requested it. Requires your own API key.',
    });
  }

  const isComplex = isGame || (needsSql && paidIntegrationsRequested.length > 0) || p.length > 180;
  const isMedium = needsSql || p.length > 75;
  const estimatedSeconds = isComplex ? 90 : isMedium ? 45 : 25;
  const estimatedLabel = isComplex ? '~90–120s' : isMedium ? '~45–60s' : '~25s';

  return {
    engines,
    paidIntegrationsRequested,
    estimatedSeconds,
    estimatedLabel,
  };
}

export function detectUserActionChecklist(
  prompt: string,
  opts: { isOpenRouterConnected?: boolean; lang?: StudioLangCode } = {}
): UserActionChecklistItem[] {
  const p = String(prompt || '').toLowerCase();
  const isAr = opts.lang === 'ar' || opts.lang === 'ur';
  const items: UserActionChecklistItem[] = [];

  if (/\bstripe\b|\bcheckout\b|\bpayment\b|\bsubscription\b|\binvoice\b/.test(p)) {
    items.push({
      id: 'stripe-keys',
      title: isAr ? 'إضافة مفاتيح Stripe للتفعيل الحقيقي' : 'Add Stripe merchant keys (to accept live cards)',
      steps: isAr
        ? [
            'افتح حساب Stripe الخاص بك وانتقل إلى Developers → API keys.',
            'انسخ Publishable Key و Secret Key وأضفهما في إعدادات الاستضافة/المتغيرات الخاصة بك.',
            'المعاينة الحالية تعمل بالكامل بوضع تجريبي آمن ($0) حتى تُضيف مفاتيحك.',
          ]
        : [
            'Open your Stripe Dashboard → Developers → API keys.',
            'Copy your Publishable & Secret keys into your own hosting environment or checkout settings.',
            'Until then, checkout runs safely in interactive demo mode ($0 cost).',
          ],
      estimatedTime: '2 min',
    });
  }

  if (/\bcustom\s+domain\b|\bdns\b|\bmy\s+domain\b|\.com\b/.test(p)) {
    items.push({
      id: 'custom-domain',
      title: isAr ? 'ربط نطاقك الخاص (DNS)' : 'Connect your custom domain DNS record',
      steps: isAr
        ? [
            'انشر التطبيق عبر Endlock Cloud أو GitHub → Cloudflare Pages.',
            'أضف سجل CNAME في لوحة إدارة النطاق يشير إلى رابط النشر.',
          ]
        : [
            'Publish your app via Endlock Cloud or push to GitHub → Cloudflare Pages.',
            'Add a CNAME record at your domain registrar pointing to your deployed URL.',
          ],
      estimatedTime: '2 min',
    });
  }

  if (!opts.isOpenRouterConnected) {
    items.push({
      id: 'openrouter-signin',
      title: isAr ? 'ربط حساب OpenRouter المجاني (اختياري)' : 'Connect your free OpenRouter account (optional)',
      steps: isAr
        ? [
            'اضغط زر OpenRouter في الشريط العلوي لتسجيل الدخول بنقرة واحدة بدون بطاقة بنكية.',
            'يتيح لك ذلك نماذج الذكاء الاصطناعي المجانية (:free) مباشرة في التوليد.',
          ]
        : [
            'Click Connect OpenRouter in the header for 1-click free PKCE sign-in (no card needed).',
            'Unlocks free live LLM streaming (:free models) alongside the built-in local engine.',
          ],
      estimatedTime: '30 sec',
    });
  }

  if (/\bgithub\b|\brepo\b|\bdeploy\b|\bpublish\b/.test(p)) {
    items.push({
      id: 'github-push',
      title: isAr ? 'رفع الكود إلى مستودع GitHub الخاص بك' : 'Sign in to GitHub to push your repository',
      steps: isAr
        ? [
            'اضغط زر GitHub في الشريط العلوي لمنح التطبيق صلاحية إنشاء مستودع في حسابك.',
            'يمكنك بعدها النشر المباشر على Cloudflare Pages أو Vercel بنقرة واحدة.',
          ]
        : [
            'Click the GitHub button in the top bar to connect your account securely.',
            'Push the generated multi-file project to your own repository for 1-click hosting.',
          ],
      estimatedTime: '1 min',
    });
  }

  if (/\blogo\b|\bbrand\s+asset\b|\bproduct\s+photo\b|\bhero\s+image\b/.test(p)) {
    items.push({
      id: 'brand-assets',
      title: isAr ? 'رفع الشعار وصور المنتجات الأصلية' : 'Swap in your real logo & product photos',
      steps: isAr
        ? [
            'يأتي التطبيق بصور وبيانات واقعية جاهزة للمعاينة.',
            'استبدل الشعار وصور المنتجات بملفات علامتك التجارية النهائية قبل الإطلاق.',
          ]
        : [
            'Your app ships with polished realistic placeholder data and imagery.',
            'Replace the sample logo and product photos with your proprietary brand assets before launch.',
          ],
      estimatedTime: '2 min',
    });
  }

  return items;
}

export function buildCoFounderPlan(params: {
  ideaTitle: string;
  prompt: string;
  source: 'random' | 'user';
  lang: StudioLangCode;
  ideaCategory?: AutonomousBuildPlan['ideaCategory'];
  isOpenRouterConnected?: boolean;
}): AutonomousBuildPlan {
  const selection = selectZeroCostEnginesAndEstimate(params.prompt);
  const freeEnginesList = selection.engines
    .filter((e) => e.cost === '$0 Free')
    .map((e) => e.label)
    .join(', ');

  const isAr = params.lang === 'ar' || params.lang === 'ur';
  const isTr = params.lang === 'tr';

  const plainEnglishSummary = isAr
    ? `سأستخدم محركات مجانية 100% ($0) فقط: ${freeEnginesList}.${
        selection.paidIntegrationsRequested.length
          ? ` وبناءً على طلبك الصريح سأجهّز واجهة ربط: ${selection.paidIntegrationsRequested.join('، ')}.`
          : ' بدون أي خدمات مدفوعة.'
      } الوقت التقديري للبناء والاختبار: ${selection.estimatedLabel}.`
    : isTr
      ? `Yalnızca %100 ücretsiz ($0) motorlar kullanacağım: ${freeEnginesList}.${
          selection.paidIntegrationsRequested.length
            ? ` Açık talebin üzerine şunları da hazırlıyorum: ${selection.paidIntegrationsRequested.join(', ')}.`
            : ' Ücretli servis eklenmeyecek.'
        } Tahmini süre: ${selection.estimatedLabel}.`
      : `I'll build this using 100% free ($0) built-in engines: ${freeEnginesList}.${
          selection.paidIntegrationsRequested.length
            ? ` Because you explicitly asked, I'll also wire clean integration hooks for: ${selection.paidIntegrationsRequested.join(', ')}.`
            : ' Zero paid APIs or surprise services added.'
        } Estimated build & automated QA time: ${selection.estimatedLabel}.`;

  const confirmationQuestion = isAr
    ? 'هل توافق على هذه الخطة، أم تفضل تعديل شيء قبل أن أبدأ البناء؟'
    : isTr
      ? 'Bu plan senin için uygun mu, yoksa başlamadan önce bir şeyi değiştirelim mi?'
      : "Are you okay with this $0 stack and plan, or should I change anything before I build it?";

  const spokenAnnouncement =
    params.source === 'random'
      ? isAr
        ? `فكرتي لك هي: ${params.ideaTitle}. ${plainEnglishSummary}`
        : isTr
          ? `Senin için fikrim: ${params.ideaTitle}. ${plainEnglishSummary}`
          : `My random idea for you is ${params.ideaTitle}. ${plainEnglishSummary}`
      : isAr
        ? `خطة البناء جاهزة لـ ${params.ideaTitle}. ${plainEnglishSummary}`
        : isTr
          ? `${params.ideaTitle} için plan hazır. ${plainEnglishSummary}`
          : `Plan ready for ${params.ideaTitle}. ${plainEnglishSummary}`;

  return {
    id: `plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ideaTitle: params.ideaTitle,
    ideaCategory: params.ideaCategory || 'saas',
    prompt: params.prompt,
    source: params.source,
    lang: params.lang,
    engines: selection.engines,
    paidIntegrationsRequested: selection.paidIntegrationsRequested,
    estimatedSeconds: selection.estimatedSeconds,
    estimatedLabel: selection.estimatedLabel,
    plainEnglishSummary,
    spokenAnnouncement,
    confirmationQuestion,
    userActionChecklist: detectUserActionChecklist(params.prompt, {
      isOpenRouterConnected: params.isOpenRouterConnected,
      lang: params.lang,
    }),
  };
}

export function buildAutonomousExecutionPrompt(plan: AutonomousBuildPlan): string {
  const engineNames = plan.engines.map((e) => `${e.label} (${e.cost})`).join(', ');
  const paidRule =
    plan.paidIntegrationsRequested.length > 0
      ? `Explicitly requested external integrations (wire clean UI + safe env hooks): ${plan.paidIntegrationsRequested.join(', ')}.`
      : 'STRICT $0 POLICY: Do NOT introduce any paid third-party APIs, paid SaaS SDKs, or billing keys.';
  return [
    plan.prompt,
    '',
    `[AUTONOMOUS CO-FOUNDER ARCHITECTURE]`,
    `- Selected Engines: ${engineNames}`,
    `- ${paidRule}`,
    `- Ship complete, interactive, responsive UI with realistic seed data and ZERO TODO placeholders.`,
  ].join('\n');
}

export interface AutonomousUiLabels {
  randomIdeaBtn: string;
  buildMyIdeaBtn: string;
  modalTitleRandom: string;
  modalTitleUser: string;
  modalSubtitle: string;
  freePolicyBadge: string;
  planTogetherTitle: string;
  planTogetherDesc: string;
  fullPrivilegeTitle: string;
  fullPrivilegeDesc: string;
  approveBuildBtn: string;
  changeSomethingBtn: string;
  stageArchitect: string;
  stageEngineer: string;
  stageQa: string;
  builtAndTestedBadge: string;
  handoffTitle: string;
  handoffSubtitle: string;
  emptyIdeaHint: string;
  newProjectBtn: string;
  sessionResumedNotice: string;
  freshProjectNotice: string;
}

export function getAutonomousLabels(lang: StudioLangCode): AutonomousUiLabels {
  if (lang === 'ar' || lang === 'ur') {
    return {
      randomIdeaBtn: 'فكرة عشوائية',
      buildMyIdeaBtn: 'دع الذكاء يبنيها',
      modalTitleRandom: '🎲 فكرة مبتكرة من Endlock AI',
      modalTitleUser: '🤖 تحكم كامل للذكاء الاصطناعي',
      modalSubtitle: 'اختر كيف تريد أن يعمل معك Endlock AI على هذا المشروع:',
      freePolicyBadge: 'مجاني 100% افتراضياً ($0)',
      planTogetherTitle: '🤝 خطط معي أولاً',
      planTogetherDesc: 'يعرض الخطة والمحركات بلغة بسيطة وينتظر موافقتك قبل البرمجة.',
      fullPrivilegeTitle: '👑 صلاحية كاملة للذكاء',
      fullPrivilegeDesc: 'يقرر كل شيء ويبني ويختبر التطبيق بالكامل تلقائياً حتى التسليم.',
      approveBuildBtn: '✅ نعم، ابنِها الآن',
      changeSomethingBtn: '✏️ تعديل الخطة',
      stageArchitect: 'المرحلة 1 — هندسة المحركات والمخطط',
      stageEngineer: 'المرحلة 2 — برمجة الملفات المتعددة',
      stageQa: 'المرحلة 3 — اختبار النقر الآلي والإصلاح الذاتي',
      builtAndTestedBadge: '✅ تم البناء والاختبار',
      handoffTitle: '📋 دورك الآن — إعداد سريع بدقيقتين',
      handoffSubtitle: 'بنينا كل ما يمكن بناؤه آلياً. هذه الخطوات تحتاج لمسة منك فقط:',
      emptyIdeaHint: 'اكتب فكرتك في المربع بالأسفل أولاً أو جرّب "فكرة عشوائية".',
      newProjectBtn: 'مشروع جديد',
      sessionResumedNotice: 'تمت استعادة محادثتك وملفات مشروعك تلقائياً من حيث توقفت.',
      freshProjectNotice: 'بدأنا مشروعاً جديداً نظيفاً — رصيدك ولغتك محفوظان.',
    };
  }
  if (lang === 'tr') {
    return {
      randomIdeaBtn: 'Rastgele Fikir',
      buildMyIdeaBtn: 'AI İnşa Etsin',
      modalTitleRandom: '🎲 Endlock AI Yeni Bir Fikir Üretti',
      modalTitleUser: '🤖 Otonom AI İnşa Kontrolü',
      modalSubtitle: 'Endlock AI bu projede seninle nasıl çalışsın?',
      freePolicyBadge: 'Varsayılan %100 Ücretsiz ($0)',
      planTogetherTitle: '🤝 Benimle Birlikte Planla',
      planTogetherDesc: 'Kod yazmadan önce sade dille planı ve motorları sunar, onayını bekler.',
      fullPrivilegeTitle: '👑 Tam AI Yetkisi',
      fullPrivilegeDesc: 'Tüm kararları alır, kodlar ve otomatik tıklama testiyle teslim eder.',
      approveBuildBtn: '✅ Evet, İnşa Et',
      changeSomethingBtn: '✏️ Bir Şey Değiştir',
      stageArchitect: 'Aşama 1 — Motor ve Şema Mimarisi',
      stageEngineer: 'Aşama 2 — Çok Dosyalı Kodlama',
      stageQa: 'Aşama 3 — Otomatik Tıklama Testi & Onarım',
      builtAndTestedBadge: '✅ İnşa Edildi & Test Edildi',
      handoffTitle: '📋 Sıra Sende — 2 Dakikalık Kurulum',
      handoffSubtitle: 'AI yapılabilecek her şeyi tamamladı. Kalan adımlar sende:',
      emptyIdeaHint: 'Önce aşağıya fikrini yaz veya "Rastgele Fikir" butonunu dene.',
      newProjectBtn: 'Yeni Proje',
      sessionResumedNotice: 'Sohbetin ve proje dosyaların kaldığın yerden otomatik geri yüklendi.',
      freshProjectNotice: 'Tertemiz yeni bir proje başlatıldı — tokenlerin ve dilin korundu.',
    };
  }
  return {
    randomIdeaBtn: 'Random Idea',
    buildMyIdeaBtn: 'Make AI Build It',
    modalTitleRandom: '🎲 AI Invented an Original Idea',
    modalTitleUser: '🤖 Hand Control to Endlock AI',
    modalSubtitle: 'Choose how you want Endlock AI to run this build:',
    freePolicyBadge: '$0 Free-Only Default Stack',
    planTogetherTitle: '🤝 Plan Together With Me',
    planTogetherDesc: 'Shares the plain-English architecture & engines first and waits for your OK.',
    fullPrivilegeTitle: '👑 Full AI Privilege',
    fullPrivilegeDesc: 'Decides everything autonomously, builds all files, click-tests, and delivers.',
    approveBuildBtn: '✅ Yes, Build It',
    changeSomethingBtn: '✏️ Change Something',
    stageArchitect: 'Stage 1 — Engine & Schema Architect',
    stageEngineer: 'Stage 2 — Full-Stack Multi-File Engineering',
    stageQa: 'Stage 3 — Virtual User Click-Test & Self-Heal',
    builtAndTestedBadge: '✅ Built & Tested',
    handoffTitle: '📋 Your Turn — 2-Minute Setup Needed',
    handoffSubtitle: 'Everything Endlock AI could build is done. Here is what needs your touch:',
    emptyIdeaHint: 'Type your idea below first, or tap "Random Idea" to invent one.',
    newProjectBtn: 'New Project',
    sessionResumedNotice: 'Welcome back — restored your chat, voice memory, and project right where you left off.',
    freshProjectNotice: 'Fresh project started — your tokens, language, and voice settings are intact.',
  };
}

