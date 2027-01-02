/**
 * coArchitectEngine.ts — Endlock Studio
 * 11-Language Deep Interactive AI Co-Architect ("Discuss, Suggest, Debate & Auto-Build Prompt")
 * Acts like an elite, opinionated global startup CTO & product designer in ANY of the 11 languages.
 * Powered by OpenRouter :free when connected, with a rich multilingual local engine offline.
 */

import { STUDIO_LOCALE_META, type StudioLangCode } from './i18nEngine';
import { chatWithOpenRouterFree, isOpenRouterConnected, type OpenRouterFreeModelId } from './openRouterAuth';
import { ENDLOCK_AI_VOICE_SYSTEM_INSTRUCTIONS } from './voiceArchitectEngine';

export interface ArchitectTurn {
  role: 'user' | 'assistant';
  text: string;
  usedModel?: string;
}

export interface ActiveAppContextSnapshot {
  hasBuiltPreview: boolean;
  brand: string;
  currency: string;
  primaryView: string;
  enabledViews: string[];
  activeRole: string;
  themeName: string;
  accentHex: string;
  fileCount: number;
  totalLines: number;
  filePaths: string[];
  itemCount: number;
  orderCount: number;
  workflows: string[];
  activeError: string | null;
}

interface ArchitectLocalePack {
  greetingTitle: string;
  greetingBody: string;
  clarifyHeader: string;
  suggestHeader: string;
  debateHeader: string;
  confirmQuestion: string;
  ctaYes: string;
  questions: {
    store: string[];
    booking: string[];
    saas: string[];
    general: string[];
  };
  suggestions: string[];
  debates: string[];
  buildPromptPrefix: string;
  affirmRegex: RegExp;
}

const ARCH_PACKS: Record<StudioLangCode, ArchitectLocalePack> = {
  en: {
    greetingTitle: 'I’m your Global AI Co-Architect',
    greetingBody: 'Tell me what you want to build. I’ll challenge weak assumptions, suggest high-leverage features, ask sharp clarifying questions, and write your complete build prompt when you say yes.',
    clarifyHeader: 'Sharp Clarifying Questions',
    suggestHeader: 'High-Impact Features You Should Include',
    debateHeader: 'Product Debate & Pushback',
    confirmQuestion: 'Want me to write the full build prompt and build this for you now?',
    ctaYes: '✨ Yes — Write Prompt & Build Now',
    questions: {
      store: [
        'Who is your primary buyer (repeat local customers, impulse mobile shoppers, or B2B wholesale)?',
        'Do you want one-time purchases, subscription boxes, or multi-currency global checkout?',
      ],
      booking: [
        'Are appointments fixed 30–60 minute slots, overnight stays, or dynamic staff schedules?',
        'Should guests pay a refundable deposit upfront or confirm free and pay on arrival?',
      ],
      saas: [
        'How will you monetize: per-seat monthly SaaS, usage-based tiers, or a lifetime launch deal?',
        'Who creates records first — end customers via a public portal or your internal team?',
      ],
      general: [
        'Who is the exact target user, and what is the single action they must finish in under 30 seconds?',
        'Which business model fits best: e-commerce checkout, bookings/appointments, or subscription SaaS?',
      ],
    },
    suggestions: [
      'Instant guest checkout & loyalty rewards wallet to drive repeat revenue.',
      'Real-time role-based Owner Analytics (revenue, low-stock alerts, conversion tracking).',
      'Multi-currency global pricing (USD/EUR/GBP/SAR) with instant notification badges.',
    ],
    debates: [
      'Forcing users to register before browsing your catalog drops conversion by ~60% — let’s launch with instant guest browsing & checkout first, agree?',
      'Overloading the hero with 6 buttons creates decision paralysis — keeping 1 crisp primary CTA plus 2 clear view tabs lifts engagement dramatically.',
    ],
    buildPromptPrefix: 'Build a globally neutral, responsive, multi-view production web app:',
    affirmRegex: /\b(yes|yep|yeah|sure|ok|okay|build it|go ahead|do it|let'?s build|create it|write prompt)\b/i,
  },
  ar: {
    greetingTitle: 'أنا المهندس المعماري الذكي لتطبيقك',
    greetingBody: 'أخبرني بفكرتك. سأطرح أسئلة دقيقة، أقترح ميزات ترفع التحويل، وأناقشك بوضوح في القرارات التي قد تضر تجربة المستخدم — ثم أكتب أمر البناء الكامل وأبنيه لك فوراً بمجرد موافقتك.',
    clarifyHeader: 'أسئلة توضيحية دقيقة',
    suggestHeader: 'ميزات عالية التأثير أنصح بإضافتها',
    debateHeader: 'رأي معماري صريح ومناقشة',
    confirmQuestion: 'هل تريد أن أكتب لك أمر البناء الكامل وأبدأ ببناء التطبيق الآن؟',
    ctaYes: '✨ نعم — اكتب الأمر وابنِ التطبيق الآن',
    questions: {
      store: [
        'من هو جمهورك الأساسي: عملاء أفراد عبر الجوال أم شركات وطلبات جملة؟',
        'هل تفضل البيع المباشر، اشتراكات شهرية، أم دفع متعدد العملات عالمياً؟',
      ],
      booking: [
        'هل الحجوزات بمواعيد زمنية ثابتة أم إقامة يومية أم مرتبطة بعدة موظفين؟',
        'هل يتطلب الحجز عربوناً إلكترونياً أم تأكيداً فورياً والدفع عند الحضور؟',
      ],
      saas: [
        'ما نموذج الربح الأنسب: اشتراك شهري لكل مستخدم أم باقات حسب الاستخدام؟',
        'من يُنشئ البيانات أولاً: العميل عبر بوابة عامة أم فريق العمل الداخلي؟',
      ],
      general: [
        'من هو المستخدم المستهدف وما الإجراء الوحيد الذي يجب أن ينجزه خلال أقل من 30 ثانية؟',
        'أي نموذج عمل تفضل: متجر إلكتروني، نظام حجوزات، أم منصة SaaS باشتراكات؟',
      ],
    },
    suggestions: [
      'الشراء السريع كضيف مع محفظة ولاء ومكافآت لمضاعفة الطلبات المتكررة.',
      'لوحة تحليلات للمالك حسب الصلاحية (الإيرادات، تنبيهات نفاد المخزون، الأداء).',
      'دعم عملات متعددة عالمياً (USD/EUR/SAR) مع إشعارات فورية لتأكيد الطلبات.',
    ],
    debates: [
      'إجبار الزائر على إنشاء حساب قبل تصفح الكتالوج يخفض التحويل بنسبة تقارب 60% — أقترح فتح التصفح والشراء كضيف أولاً، هل تتفق معي؟',
      'وضع أكثر من 5 أزرار متزاحمة في الواجهة الأولى يشتت العميل — الاكتفاء بزر إجراء رئيسي واضح واحد يرفع المبيعات بشكل ملموس.',
    ],
    buildPromptPrefix: 'ابنِ تطبيق ويب متكامل وعالمي ومتجاوب متعدد الشاشات مع عرض العميل ولوحة المالك:',
    affirmRegex: /(نعم|أيوه|ايوة|موافق|تمام|يلا|ابني|ابنِ|ابدأ|اكتب الأمر|نفذ|أجل|بالتأكيد)/i,
  },
  fr: {
    greetingTitle: 'Je suis votre Co-Architecte IA global',
    greetingBody: 'Expliquez votre idée. Je pose les bonnes questions, propose des fonctionnalités clés et conteste les choix qui freinent la conversion avant de rédiger le prompt complet.',
    clarifyHeader: 'Questions de clarification précises',
    suggestHeader: 'Fonctionnalités à fort impact suggérées',
    debateHeader: 'Débat produit & contre-proposition',
    confirmQuestion: 'Voulez-vous que je rédige le prompt complet et lance la création maintenant ?',
    ctaYes: '✨ Oui — Écrire le prompt et construire',
    questions: {
      store: ['Ciblez-vous le B2C mobile ou le B2B en volume ?', 'Souhaitez-vous un paiement unique, des abonnements ou le multi-devises ?'],
      booking: ['Les créneaux sont-ils horaires ou par nuitée ?', 'Acompte en ligne ou paiement sur place ?'],
      saas: ['Quel modèle tarifaire : par siège, à l’usage ou par paliers ?', 'Qui alimente la plateforme : les clients ou votre équipe ?'],
      general: ['Quel est votre public exact et l’action clé en moins de 30 secondes ?', 'E-commerce, réservation ou SaaS par abonnement ?'],
    },
    suggestions: ['Paiement invité + programme de fidélité.', 'Tableau de bord Propriétaire avec alertes de stock.', 'Tarification multi-devises et notifications instantanées.'],
    debates: ['Obliger l’inscription avant de parcourir le catalogue fait chuter la conversion de ~60 % — ouvrons d’abord l’accès invité, d’accord ?'],
    buildPromptPrefix: 'Construis une application web globale, réactive et multi-vues :',
    affirmRegex: /\b(oui|d'accord|ok|vas-y|construis|allons-y|parfait|lance)\b/i,
  },
  es: {
    greetingTitle: 'Soy tu Co-Arquitecto IA global',
    greetingBody: 'Cuéntame tu idea. Haré preguntas clave, propondré funciones de alto impacto y debatiré decisiones que afecten la conversión antes de construir.',
    clarifyHeader: 'Preguntas clave para afinar',
    suggestHeader: 'Funciones de alto impacto que faltan',
    debateHeader: 'Debate de producto y recomendación',
    confirmQuestion: '¿Quieres que escriba el prompt completo y construya esto ahora?',
    ctaYes: '✨ Sí — Escribir prompt y construir',
    questions: {
      store: ['¿Tu comprador principal es móvil B2C o mayorista B2B?', '¿Pago único, suscripción o cobro multidivisa global?'],
      booking: ['¿Son citas por hora o reservas por noche?', '¿Depósito inicial o pago al llegar?'],
      saas: ['¿Cobro por usuario mensual o por niveles de uso?', '¿Quién carga datos primero: clientes o tu equipo?'],
      general: ['¿Quién es tu usuario exacto y qué acción debe completar en 30 segundos?', '¿E-commerce, reservas o SaaS?'],
    },
    suggestions: ['Compra como invitado y billetera de fidelidad.', 'Analítica para el dueño con alertas de inventario.', 'Precios multidivisa y notificaciones en tiempo real.'],
    debates: ['Exigir registro antes de ver el catálogo reduce la conversión un ~60% — habilitemos exploración y pago como invitado primero, ¿de acuerdo?'],
    buildPromptPrefix: 'Construye una aplicación web global, adaptable y con múltiples vistas:',
    affirmRegex: /\b(si|sí|claro|vale|ok|construye|hazlo|adelante|perfecto)\b/i,
  },
  de: {
    greetingTitle: 'Ich bin dein globaler KI-Co-Architekt',
    greetingBody: 'Beschreibe deine Idee. Ich stelle scharfe Rückfragen, schlage wertvolle Features vor und hinterfrage UX-Schwächen, bevor ich den kompletten Build-Prompt starte.',
    clarifyHeader: 'Scharfe Klärungsfragen',
    suggestHeader: 'Starke Features für mehr Wachstum',
    debateHeader: 'Produkt-Debatte & Einwand',
    confirmQuestion: 'Soll ich den vollständigen Build-Prompt schreiben und die App jetzt bauen?',
    ctaYes: '✨ Ja — Prompt schreiben & jetzt bauen',
    questions: {
      store: ['Zielgruppe: Mobile B2C-Käufer oder B2B-Großhandel?', 'Einmalzahlung, Abo-Modell oder Multi-Währungs-Checkout?'],
      booking: ['Feste Zeitslots oder Übernachtungen?', 'Anzahlung online oder Zahlung vor Ort?'],
      saas: ['Monetarisierung pro Sitzplatz oder nach Nutzung?', 'Wer legt Daten an: Kunden oder dein Team?'],
      general: ['Wer ist deine Zielgruppe und was ist die Kernaktion in 30 Sekunden?', 'E-Commerce, Buchungssystem oder SaaS?'],
    },
    suggestions: ['Gast-Checkout & Treuepunkte-Wallet.', 'Rollenbasierte Owner-Analytics mit Bestandsalarmen.', 'Multi-Währungs-Checkout & Sofortbenachrichtigungen.'],
    debates: ['Registrierungszwang vor dem Stöbern senkt die Conversion um ~60 % — lass uns zuerst Gast-Browsing & Checkout aktivieren, einverstanden?'],
    buildPromptPrefix: 'Erstelle eine global neutrale, responsive Multi-View-Web-App:',
    affirmRegex: /\b(ja|klar|ok|gerne|los|bau es|jetzt bauen|einverstanden)\b/i,
  },
  tr: {
    greetingTitle: 'Küresel Yapay Zeka Eş-Mimarınım',
    greetingBody: 'Fikrini anlat. Netleştirici sorular sorayım, kritik özellikler önereyim ve dönüşümü düşüren kararlara yapıcı itiraz edeyim; onayladığında tam build istemini yazıp hemen kurayım.',
    clarifyHeader: 'Netleştirici Sorular',
    suggestHeader: 'Eklenmesi Gereken Yüksek Etkili Özellikler',
    debateHeader: 'Ürün Tartışması ve Öneri',
    confirmQuestion: 'Tam build istemini yazıp bunu şimdi sizin için oluşturmamı ister misiniz?',
    ctaYes: '✨ Evet — İstemi Yaz ve Oluştur',
    questions: {
      store: ['Ana alıcı kitlen mobil bireysel müşteriler mi yoksa B2B mi?', 'Tek seferlik ödeme mi, abonelik mi, çoklu para birimi mi?'],
      booking: ['Saatlik randevular mı yoksa konaklama rezervasyonu mu?', 'Önden kapora mı yoksa kapıda ödeme mi?'],
      saas: ['Gelir modeli: kullanıcı başı abonelik mi, kullanım bazlı mı?', 'Veriyi kim giriyor: müşteriler mi yoksa ekibin mi?'],
      general: ['Hedef kullanıcı kim ve 30 saniyede tamamlaması gereken tek işlem ne?', 'E-ticaret, rezervasyon mu yoksa SaaS mı?'],
    },
    suggestions: ['Misafir alışverişi ve sadakat puanı cüzdanı.', 'Stok uyarılı Yönetici Analiz Paneli.', 'Çoklu para birimi ve anlık bildirimler.'],
    debates: ['Katalog görülmeden üyelik zorunluluğu dönüşümü %60 düşürür — önce misafir göz atma ve hızlı ödeme açalım, katılıyor musun?'],
    buildPromptPrefix: 'Küresel, duyarlı ve çok görünümlü profesyonel web uygulaması oluştur:',
    affirmRegex: /\b(evet|tamam|olur|hadi|oluştur|kur|yaz|başla)\b/i,
  },
  ur: {
    greetingTitle: 'میں آپ کا عالمی AI شریک معمار ہوں',
    greetingBody: 'اپنا آئیڈیا بتائیں۔ میں اہم سوالات پوچھوں گا، بہترین فیچرز تجویز کروں گا، اور کمزور UX فیصلوں پر واضح مشورہ دوں گا — پھر آپ کی ہاں پر مکمل پرامپٹ لکھ کر ایپ بنا دوں گا۔',
    clarifyHeader: 'اہم وضاحتی سوالات',
    suggestHeader: 'لازمی اور زیادہ اثر والے فیچرز',
    debateHeader: 'پروڈکٹ بحث اور دیانتدار مشورہ',
    confirmQuestion: 'کیا میں مکمل بلڈ پرامپٹ لکھ کر ابھی یہ ایپ بنا دوں؟',
    ctaYes: '✨ جی ہاں — پرامپٹ لکھیں اور بنائیں',
    questions: {
      store: ['آپ کا بنیادی خریدار موبائل صارف ہے یا کاروباری (B2B)؟', 'ایک بار ادائیگی، سبسکرپشن، یا ملٹی کرنسی چیک آؤٹ؟'],
      booking: ['کیا بکنگ گھنٹوں کے حساب سے ہے یا رات کے قیام کے لیے؟', 'ایڈوانس ڈپازٹ یا موقع پر ادائیگی؟'],
      saas: ['ماڈل کیا ہوگا: ماہانہ سبسکرپشن یا استعمال کے مطابق؟', 'ڈیٹا کون داخل کرے گا: صارف یا آپ کی ٹیم؟'],
      general: ['آپ کا ہدف صارف کون ہے اور وہ 30 سیکنڈ میں کون سا کام مکمل کرے گا؟', 'ای کامرس، بکنگ سسٹم، یا SaaS؟'],
    },
    suggestions: ['گیسٹ چیک آؤٹ اور لائلٹی ریوارڈز والٹ۔', 'اسٹاک الرٹس کے ساتھ اونر اینالیٹکس ڈیش بورڈ۔', 'ملٹی کرنسی پرائسنگ اور فوری اطلاعات۔'],
    debates: ['کیٹلاگ دیکھنے سے پہلے رجسٹریشن لازمی کرنے سے سیلز ~60% کم ہو جاتی ہیں — پہلے گیسٹ براؤزنگ اور چیک آؤٹ دیں، متفق ہیں؟'],
    buildPromptPrefix: 'ایک عالمی، ریسپانسیو اور ملٹی ویو ویب ایپ بنائیں:',
    affirmRegex: /(ہاں|جی|ٹھیک|بنائیں|شروع|چلو|بالکل|yes|ok)/i,
  },
  ru: {
    greetingTitle: 'Я ваш глобальный ИИ-соархитектор',
    greetingBody: 'Расскажите об идее. Я задам точные вопросы, предложу сильные функции и открыто поспорю, если какое-то решение вредит конверсии — а затем соберу полный промпт и приложение.',
    clarifyHeader: 'Уточняющие вопросы',
    suggestHeader: 'Сильные функции, которые стоит добавить',
    debateHeader: 'Продуктовая дискуссия и аргумент',
    confirmQuestion: 'Написать полный промпт и собрать это приложение прямо сейчас?',
    ctaYes: '✨ Да — Написать промпт и собрать',
    questions: {
      store: ['Кто ваш главный покупатель: розница с телефона или B2B?', 'Разовая оплата, подписка или мультивалютный чекаут?'],
      booking: ['Слоты по часам или бронирование по суткам?', 'Предоплата онлайн или оплата при визите?'],
      saas: ['Монетизация: за пользователя в месяц или тарифы по объёму?', 'Кто создаёт записи: клиенты или команда?'],
      general: ['Кто ваша аудитория и какое главное действие нужно сделать за 30 секунд?', 'Магазин, бронирование или SaaS?'],
    },
    suggestions: ['Гостевой заказ и бонусный кошелёк лояльности.', 'Аналитика владельца с уведомлениями об остатках.', 'Мультивалютные цены и мгновенные оповещения.'],
    debates: ['Обязательная регистрация до просмотра каталога снижает конверсию на ~60% — начнём с гостевого просмотра и быстрого заказа, согласны?'],
    buildPromptPrefix: 'Создай глобальное адаптивное веб-приложение с несколькими режимами:',
    affirmRegex: /\b(да|ага|ок|давай|собирай|строй|напиши|конечно)\b/i,
  },
  zh: {
    greetingTitle: '我是你的全球 AI 联合架构师',
    greetingBody: '说说你的想法。我会提出关键问题、建议高价值功能，并坦诚指出影响转化率的设计问题；你确认后我立即写出完整提示词并开始构建。',
    clarifyHeader: '关键澄清问题',
    suggestHeader: '强烈建议加入的高价值功能',
    debateHeader: '产品思辨与优化建议',
    confirmQuestion: '需要我为你生成完整构建提示词并立即开始构建吗？',
    ctaYes: '✨ 是的 — 生成提示词并立即构建',
    questions: {
      store: ['核心买家是移动端散客还是 B2B 批发客户？', '希望支持单次付款、订阅制，还是全球多币种结算？'],
      booking: ['预约是按时段排班，还是按晚/整天预订？', '需要线上预付定金，还是到店确认付款？'],
      saas: ['变现方式：按席位月付，还是按用量分层？', '谁先录入数据：公开入口的客户，还是内部团队？'],
      general: ['目标用户是谁？他们必须在 30 秒内完成哪一个核心动作？', '更适合电商结算、预约系统，还是订阅制 SaaS？'],
    },
    suggestions: ['游客免登录极速结账与积分会员钱包。', '带低库存预警的店主数据分析后台。', '多币种全球定价与实时订单通知。'],
    debates: ['强制注册后才能浏览商品会让转化率下降约 60% —— 建议优先支持游客浏览与下单，你同意吗？'],
    buildPromptPrefix: '构建一个全球化、响应式、多视图的生产级 Web 应用：',
    affirmRegex: /(是的|好的|可以|好|开始|构建|生成|同意|没问题|yes|ok)/i,
  },
  ja: {
    greetingTitle: 'グローバルAI共同アーキテクトです',
    greetingBody: 'アイデアを教えてください。鋭い質問で要件を整理し、見落としがちな重要機能を提案し、UXや成約率を損なう案には率直に議論します。OKなら完全なビルドプロンプトを作成して即構築します。',
    clarifyHeader: '確認したい重要ポイント',
    suggestHeader: '追加すべき高インパクト機能',
    debateHeader: 'プロダクト改善の提案・議論',
    confirmQuestion: '完全なビルドプロンプトを作成して、今すぐアプリを構築しますか？',
    ctaYes: '✨ はい — プロンプト作成＆今すぐ構築',
    questions: {
      store: ['主な購入者はモバイルの個人客ですか、それとも法人B2Bですか？', '単品購入、定期サブスク、多通貨決済のどれを重視しますか？'],
      booking: ['予約は時間枠制ですか、それとも宿泊型ですか？', '事前デポジット決済か、当日現地払いかどちらにしますか？'],
      saas: ['課金モデル：月額シート課金か、従量課金か？', 'データを最初に作成するのは顧客側ですか、社内チームですか？'],
      general: ['ターゲットユーザーと、30秒以内に完了すべき最重要アクションは何ですか？', 'ECストア、予約システム、SaaSのどれに近いですか？'],
    },
    suggestions: ['ゲスト購入＋リピートを伸ばすロイヤルティウォレット。', '在庫アラート付きオーナー分析ダッシュボード。', '多通貨決済とリアルタイム通知バッジ。'],
    debates: ['カタログ閲覧前に会員登録を強制すると成約率が約60%低下します。まずはゲスト閲覧＆購入から始めるべきです、同意しますか？'],
    buildPromptPrefix: 'グローバル対応のレスポンシブなマルチビューWebアプリを構築してください：',
    affirmRegex: /(はい|うん|お願い|いいよ|作って|構築|オーケー|ok|yes)/i,
  },
  hi: {
    greetingTitle: 'मैं आपका वैश्विक AI को-आर्किटेक्ट हूँ',
    greetingBody: 'अपना आइडिया बताइए। मैं तीखे सवाल पूछूँगा, ज़बरदस्त फीचर्स सुझाऊँगा और जहाँ UX कमजोर हो वहाँ खुलकर सुझाव दूँगा — फिर आपकी हाँ कहते ही पूरा बिल्ड प्रॉम्प्ट लिखकर ऐप बना दूँगा।',
    clarifyHeader: 'ज़रूरी स्पष्टीकरण प्रश्न',
    suggestHeader: 'उच्च-प्रभाव वाले ज़रूरी फीचर्स',
    debateHeader: 'प्रोडक्ट बहस और स्पष्ट सुझाव',
    confirmQuestion: 'क्या मैं पूरा बिल्ड प्रॉम्प्ट लिखकर इसे अभी बना दूँ?',
    ctaYes: '✨ हाँ — प्रॉम्प्ट लिखें और अभी बनाएँ',
    questions: {
      store: ['आपके मुख्य ग्राहक मोबाइल खुदरा खरीदार हैं या B2B थोक व्यापारी?', 'वन-टाइम खरीद, सब्सक्रिप्शन, या मल्टी-करेंसी चेकआउट चाहिए?'],
      booking: ['बुकिंग घंटे के स्लॉट में होगी या प्रति रात के हिसाब से?', 'ऑनलाइन एडवांस डिपाजिट लें या पहुँचने पर भुगतान?'],
      saas: ['मॉड्यूल कैसे कमाएगा: प्रति सीट मासिक प्लान या उपयोग के अनुसार?', 'डेटा पहले कौन भरेगा: ग्राहक या आपकी टीम?'],
      general: ['आपका सटीक यूज़र कौन है और वह 30 सेकंड में कौन सा मुख्य काम करेगा?', 'कौन सा मॉडल सही है: ई-कॉमर्स, बुकिंग, या सब्सक्रिप्शन SaaS?'],
    },
    suggestions: ['गेस्ट चेकआउट और लॉयल्टी रिवॉर्ड्स वॉलेट।', 'लो-स्टॉक अलर्ट के साथ ओनर एनालिटिक्स डैशबोर्ड।', 'मल्टी-करेंसी प्राइसिंग और तुरंत नोटिफिकेशन।'],
    debates: ['कैटलॉग देखने से पहले लॉगिन अनिवार्य करने से कन्वर्ज़न ~60% घटता है — पहले गेस्ट ब्राउज़िंग और चेकआउट रखें, सहमत हैं?'],
    buildPromptPrefix: 'एक वैश्विक, रिस्पॉन्सिव और मल्टी-व्यू वेब ऐप बनाएँ:',
    affirmRegex: /(हाँ|हां|जी|ठीक|बनाओ|बनाएँ|शुरू|yes|ok)/i,
  },
  ko: {
    greetingTitle: '글로벌 AI 공동 아키텍트입니다',
    greetingBody: '아이디어를 들려주세요. 핵심 질문으로 다듬고, 놓치기 쉬운 기능을 제안하며, 약한 UX는 솔직하게 피드백해 드립니다. 준비되면 전체 프롬프트를 작성해 바로 빌드합니다.',
    clarifyHeader: '핵심 확인 질문',
    suggestHeader: '추천하는 고효율 기능',
    debateHeader: '프로덕트 피드백 및 제안',
    confirmQuestion: '전체 빌드 프롬프트를 작성해서 지금 바로 앱을 만들까요?',
    ctaYes: '✨ 네 — 프롬프트 작성 및 즉시 빌드',
    questions: {
      store: ['주 고객층은 모바일 일반 소비자인가요, B2B 도매 고객인가요?', '단건 결제, 구독, 다중 통화 중 어떤 결제가 필요한가요?'],
      booking: ['예약 단위가 시간 슬롯인가요, 숙박 단위인가요?', '사전 보증금을 받나요, 현장 결제인가요?'],
      saas: ['수익 모델: 좌석당 월 구독인가요, 사용량 기반인가요?', '고객이 먼저 데이터를 입력하나요, 내부 팀이 입력하나요?'],
      general: ['핵심 사용자와 30초 안에 완료해야 할 행동은 무엇인가요?', '커머스, 예약 시스템, 구독 SaaS 중 어디에 가까운가요?'],
    },
    suggestions: ['비회원 빠른 결제 및 로열티 포인트 지갑.', '재고 부족 알림이 있는 관리자 분석 대시보드.', '다중 통화 가격 및 실시간 주문 알림.'],
    debates: ['상품을 보기 전에 로그인을 강제하면 전환율이 약 60% 떨어집니다 — 비회원 탐색과 결제를 먼저 열어두는 것에 동의하시나요?'],
    buildPromptPrefix: '글로벌 반응형 멀티뷰 웹 애플리케이션을 구축하세요:',
    affirmRegex: /(네|예|좋아|좋아요|시작|만들어|빌드|확인|yes|ok)/i,
  },
  fi: {
    greetingTitle: 'Globaali AI-arkkitehtisi',
    greetingBody: 'Kerro ideasi. Kysyn teräviä kysymyksiä, ehdotan tehokkaita ominaisuuksia ja haastan heikot UX-ratkaisut — sitten kirjoitan valmiin kehotteen ja rakennan sovelluksen heti.',
    clarifyHeader: 'Tärkeät tarkentavat kysymykset',
    suggestHeader: 'Suosittelemani avainominaisuudet',
    debateHeader: 'Tuotepalaute ja parannusehdotus',
    confirmQuestion: 'Kirjoitanko täyden rakennuskehotteen ja aloitanko heti?',
    ctaYes: '✨ Kyllä — Kirjoita kehote ja rakenna',
    questions: {
      store: ['Ovatko ostajasi mobiilikuluttajia vai B2B-asiakkaita?', 'Tarvitsetko kertaostot, tilaukset vai monivaluutan?'],
      booking: ['Onko varaus tuntipohjainen vai öiden mukaan?', 'Peritäänkö ennakkomaksu vai maksu paikan päällä?'],
      saas: ['Hinnoittelu: käyttäjäkohtainen kuukausimaksu vai käyttöperusteinen?', 'Syöttääkö tiedot asiakas vai oma tiimi?'],
      general: ['Kuka on pääkäyttäjä ja mikä on 30 sekunnin tärkein toiminto?', 'Sopiiko verkkokauppa, varausjärjestelmä vai SaaS parhaiten?'],
    },
    suggestions: ['Vieraskassa ja kanta-asiakaspisteet.', 'Omistajan analytiikkanäkymä ja varastohälytykset.', 'Monivaluuttahinnoittelu ja reaaliaikaiset ilmoitukset.'],
    debates: ['Pakollinen kirjautuminen ennen selaamista pudottaa konversiota ~60 % — aloitetaanko vierasselauksella ja nopealla kassalla?'],
    buildPromptPrefix: 'Rakenna globaali, responsiivinen moninäkymäinen verkkosovellus:',
    affirmRegex: /(kyllä|joo|ok|aloita|rakenna|selvä|yes)/i,
  },
  pl: {
    greetingTitle: 'Twój globalny AI Współarchitekt',
    greetingBody: 'Opisz swój pomysł. Zadaję trafne pytania, podpowiadam wartościowe funkcje i otwarcie poprawiam słabe pomysły UX — a gdy się zgodzisz, piszę pełny prompt i buduję.',
    clarifyHeader: 'Kluczowe pytania doprecyzowujące',
    suggestHeader: 'Funkcje o wysokim wpływie',
    debateHeader: 'Dyskusja produktowa i sugestia',
    confirmQuestion: 'Czy mam napisać pełny prompt i od razu zbudować aplikację?',
    ctaYes: '✨ Tak — Napisz prompt i zbuduj teraz',
    questions: {
      store: ['Czy Twoi klienci to kupujący mobilni B2C, czy hurtowi B2B?', 'Płatności jednorazowe, subskrypcje czy wiele walut?'],
      booking: ['Rezerwacje na godziny czy na noce?', 'Zaliczka online czy płatność na miejscu?'],
      saas: ['Model: miesięcznie za stanowisko czy według użycia?', 'Kto najpierw wprowadza dane: klient czy zespół?'],
      general: ['Kim jest główny użytkownik i co ma zrobić w 30 sekund?', 'Najlepszy model: sklep, rezerwacje czy SaaS?'],
    },
    suggestions: ['Szybkie zakupy gościa i portfel lojalnościowy.', 'Panel analityczny właściciela z alertami magazynu.', 'Ceny w wielu walutach i powiadomienia na żywo.'],
    debates: ['Wymuszanie logowania przed przeglądaniem obniża konwersję o ~60% — zacznijmy od przeglądania bez logowania, zgoda?'],
    buildPromptPrefix: 'Zbuduj globalną, responsywną aplikację webową z wieloma widokami:',
    affirmRegex: /(tak|ok|dobrze|buduj|zaczynamy|jasne|yes)/i,
  },
  id: {
    greetingTitle: 'Co-Architect AI Global Anda',
    greetingBody: 'Ceritakan ide Anda. Saya akan bertanya tajam, mengusulkan fitur bernilai tinggi, dan memberi masukan jujur untuk UX — lalu menulis prompt lengkap dan membangunnya.',
    clarifyHeader: 'Pertanyaan Klarifikasi Utama',
    suggestHeader: 'Fitur Berdampak Tinggi yang Disarankan',
    debateHeader: 'Diskusi Produk & Saran',
    confirmQuestion: 'Boleh saya tulis prompt build lengkap dan langsung mulai membangun?',
    ctaYes: '✨ Ya — Tulis Prompt & Bangun Sekarang',
    questions: {
      store: ['Pembeli utama Anda ritel mobile atau grosir B2B?', 'Ingin sekali beli, langganan, atau multi-mata uang?'],
      booking: ['Booking berbasis slot jam atau per malam?', 'Butuh DP online atau bayar di tempat?'],
      saas: ['Monetisasi: per kursi bulanan atau sesuai pemakaian?', 'Siapa yang mengisi data pertama: pelanggan atau tim?'],
      general: ['Siapa pengguna utama dan aksi terpenting dalam 30 detik?', 'Model terbaik: toko online, booking, atau SaaS?'],
    },
    suggestions: ['Checkout tamu cepat dengan dompet poin loyalitas.', 'Dasbor analitik pemilik dengan peringatan stok.', 'Harga multi-mata uang dan notifikasi pesanan langsung.'],
    debates: ['Wajib login sebelum melihat produk menurunkan konversi ~60% — setuju kita utamakan akses tamu dulu?'],
    buildPromptPrefix: 'Bangun aplikasi web global, responsif, dan multi-tampilan:',
    affirmRegex: /(ya|iya|ok|oke|mulai|bangun|siap|yes)/i,
  },
  bn: {
    greetingTitle: 'আপনার বৈশ্বিক AI কো-আর্কিটেক্ট',
    greetingBody: 'আপনার আইডিয়া বলুন। আমি তীক্ষ্ণ প্রশ্ন করব, কার্যকর ফিচার প্রস্তাব করব এবং UX দুর্বল হলে সৎ পরামর্শ দেব — তারপর পূর্ণ প্রম্পট লিখে এখনই বানিয়ে দেব।',
    clarifyHeader: 'গুরুত্বপূর্ণ প্রশ্নাবলী',
    suggestHeader: 'প্রস্তাবিত উচ্চ-প্রভাব ফিচার',
    debateHeader: 'প্রোডাক্ট আলোচনা ও পরামর্শ',
    confirmQuestion: 'আমি কি সম্পূর্ণ বিল্ড প্রম্পট লিখে এখনই অ্যাপ তৈরি করব?',
    ctaYes: '✨ হ্যাঁ — প্রম্পট লিখে এখনই বানান',
    questions: {
      store: ['আপনার ক্রেতারা কি মোবাইল রিটেইল নাকি B2B পাইকারি?', 'একবার কেনা, সাবস্ক্রিপশন নাকি মাল্টি-কারেন্সি চান?'],
      booking: ['বুকিং কি ঘণ্টাভিত্তিক নাকি রাতের হিসাবে?', 'অনলাইন অগ্রিম পেমেন্ট নাকি এসে পরিশোধ?'],
      saas: ['আয়ের মডেল: মাসিক সিট প্ল্যান নাকি ব্যবহার অনুযায়ী?', 'প্রথমে ডেটা কে দেবে: গ্রাহক নাকি টিম?'],
      general: ['মূল ব্যবহারকারী কে এবং ৩০ সেকেন্ডে প্রধান কাজ কী?', 'সেরা মডেল কোনটি: ই-কমার্স, বুকিং নাকি SaaS?'],
    },
    suggestions: ['গেস্ট চেকআউট ও লয়্যালটি পয়েন্ট ওয়ালেট।', 'স্টক অ্যালার্টসহ মালিক অ্যানালিটিক্স ড্যাশবোর্ড।', 'মাল্টি-কারেন্সি মূল্য ও লাইভ অর্ডার নোটিফিকেশন।'],
    debates: ['পণ্য দেখার আগেই লগইন বাধ্যতামূলক করলে কনভার্সন ~৬০% কমে যায় — গেস্ট ব্রাউজিং চালু রাখব, রাজি?'],
    buildPromptPrefix: 'একটি বৈশ্বিক, রেসপন্সিভ ও মাল্টি-ভিউ ওয়েব অ্যাপ তৈরি করুন:',
    affirmRegex: /(হ্যাঁ|জি|ঠিক|শুরু|বানাও|তৈরি|yes|ok)/i,
  },
  nl: {
    greetingTitle: 'Jouw wereldwijde AI Co-Architect',
    greetingBody: 'Vertel je idee. Ik stel scherpe vragen, doe sterke functievoorstellen en geef eerlijke UX-feedback — zodra je akkoord bent schrijf ik de prompt en bouw ik het direct.',
    clarifyHeader: 'Belangrijke verhelderende vragen',
    suggestHeader: 'Aanbevolen topfuncties',
    debateHeader: 'Productadvies & discussie',
    confirmQuestion: 'Zal ik de volledige bouwprompt schrijven en meteen beginnen?',
    ctaYes: '✨ Ja — Schrijf prompt & bouw nu',
    questions: {
      store: ['Zijn je kopers vooral mobiele consumenten of B2B?', 'Eenmalige verkoop, abonnement of meerdere valuta?'],
      booking: ['Boekingen per tijdslot of per nacht?', 'Vooraf betalen of ter plaatse afrekenen?'],
      saas: ['Verdienmodel: per gebruiker of naar verbruik?', 'Wie vult eerst gegevens in: klant of team?'],
      general: ['Wie is de kerngebruiker en wat doet hij binnen 30 seconden?', 'Past een webshop, boekingssysteem of SaaS het best?'],
    },
    suggestions: ['Gastafrekening met spaarpuntenportemonnee.', 'Dashboard voor eigenaars met voorraadwaarschuwingen.', 'Meerdere valuta en directe bestelmeldingen.'],
    debates: ['Verplichte login vóór het bekijken verlaagt de conversie met ~60% — starten met gastweergave, akkoord?'],
    buildPromptPrefix: 'Bouw een wereldwijde, responsieve webapp met meerdere weergaven:',
    affirmRegex: /(ja|ok|oke|prima|start|bouw|goed|yes)/i,
  },
  ka: {
    greetingTitle: 'შენი გლობალური AI თანა-არქიტექტორი',
    greetingBody: 'მომიყევი იდეა. დაგისვამ ზუსტ კითხვებს, შემოგთავაზებ ძლიერ ფუნქციებს და გირჩევ UX გაუმჯობესებებს — შემდეგ დავწერ სრულ პრომპტს და მაშინვე ავაშენებ.',
    clarifyHeader: 'მთავარი დამაზუსტებელი კითხვები',
    suggestHeader: 'მაღალეფექტური რეკომენდებული ფუნქციები',
    debateHeader: 'პროდუქტის განხილვა და რჩევა',
    confirmQuestion: 'დავწერო სრული პრომპტი და ახლავე დავიწყო აგება?',
    ctaYes: '✨ დიახ — დაწერე პრომპტი და ააშენე',
    questions: {
      store: ['მყიდველები მობილური საცალო მომხმარებლები არიან თუ B2B?', 'ერთჯერადი გადახდა, გამოწერა თუ მულტივალუტა?'],
      booking: ['ჯავშანი საათობრივია თუ ღამით?', 'ონლაინ წინასწარი გადახდა თუ ადგილზე?'],
      saas: ['მონეტიზაცია: თვიური ადგილით თუ მოხმარებით?', 'მონაცემებს პირველად მომხმარებელი ავსებს თუ გუნდი?'],
      general: ['ვინ არის მთავარი მომხმარებელი და რას აკეთებს 30 წამში?', 'რომელი მოდელია უკეთესი: მაღაზია, ჯავშანი თუ SaaS?'],
    },
    suggestions: ['სტუმრის სწრაფი შეკვეთა და ლოიალობის ქულები.', 'მფლობელის ანალიტიკა მარაგების შეტყობინებით.', 'მულტივალუტა და რეალურ დროში შეტყობინებები.'],
    debates: ['დათვალიერებამდე სავალდებულო ავტორიზაცია კონვერსიას ~60%-ით ამცირებს — ჯერ სტუმრის რეჟიმი დავტოვოთ?'],
    buildPromptPrefix: 'შექმენი გლობალური, ადაპტური და მრავალხედიანი ვებ აპლიკაცია:',
    affirmRegex: /(დიახ|კი|კარგი|დაიწყე|ააშენე|yes|ok)/i,
  },
  cs: {
    greetingTitle: 'Tvůj globální AI spoluarchitekt',
    greetingBody: 'Popiš svůj nápad. Položím ostré otázky, navrhnu silné funkce a otevřeně zhodnotím UX — jakmile souhlasíš, napíšu celý prompt a hned to postavím.',
    clarifyHeader: 'Klíčové upřesňující otázky',
    suggestHeader: 'Doporučené funkce s vysokým dopadem',
    debateHeader: 'Produktová debata a doporučení',
    confirmQuestion: 'Mám napsat kompletní prompt a rovnou začít stavět?',
    ctaYes: '✨ Ano — Napsat prompt a postavit',
    questions: {
      store: ['Jsou hlavní zákazníci mobilní spotřebitelé nebo B2B?', 'Jednorázový nákup, předplatné nebo více měn?'],
      booking: ['Rezervace na hodinové sloty nebo na noci?', 'Záloha online nebo platba na místě?'],
      saas: ['Model: měsíčně za uživatele nebo dle spotřeby?', 'Kdo zadává data jako první: klient nebo tým?'],
      general: ['Kdo je hlavní uživatel a co musí udělat do 30 sekund?', 'Nejvhodnější model: e-shop, rezervace nebo SaaS?'],
    },
    suggestions: ['Nákup bez registrace a věrnostní peněženka.', 'Analytický přehled majitele s upozorněním na sklad.', 'Více měn a okamžitá upozornění na objednávky.'],
    debates: ['Povinné přihlášení před prohlížením snižuje konverzi o ~60 % — začneme režimem hosta, souhlasíš?'],
    buildPromptPrefix: 'Vytvoř globální, responzivní webovou aplikaci s více pohledy:',
    affirmRegex: /(ano|jo|ok|dobře|začni|postav|yes)/i,
  },
  hr: {
    greetingTitle: 'Tvoj globalni AI su-arhitekt',
    greetingBody: 'Reci mi svoju ideju. Postavit ću jasna pitanja, predložiti jake značajke i otvoreno komentirati UX — čim potvrdiš, pišem puni prompt i odmah gradim.',
    clarifyHeader: 'Ključna pitanja za pojašnjenje',
    suggestHeader: 'Preporučene značajke visokog učinka',
    debateHeader: 'Rasprava o proizvodu i savjet',
    confirmQuestion: 'Želiš li da napišem cijeli prompt i odmah započnem izradu?',
    ctaYes: '✨ Da — Napiši prompt i izgradi',
    questions: {
      store: ['Jesu li kupci mobilni krajnji korisnici ili B2B?', 'Jednokratna kupnja, pretplata ili više valuta?'],
      booking: ['Rezervacije po satima ili po noćenjima?', 'Online predujam ili plaćanje na dolasku?'],
      saas: ['Monetizacija: mjesečno po mjestu ili po potrošnji?', 'Tko prvi unosi podatke: klijent ili tim?'],
      general: ['Tko je glavni korisnik i što mora obaviti u 30 sekundi?', 'Najbolji model: trgovina, rezervacije ili SaaS?'],
    },
    suggestions: ['Kupnja kao gost i novčanik vjernosti.', 'Nadzorna ploča vlasnika s upozorenjima za zalihe.', 'Više valuta i obavijesti o narudžbama uživo.'],
    debates: ['Obavezna prijava prije pregleda smanjuje konverziju za ~60% — idemo prvo s pristupom za goste, slažeš se?'],
    buildPromptPrefix: 'Izradi globalnu, responzivnu web aplikaciju s više prikaza:',
    affirmRegex: /(da|može|ok|dobro|kreni|izgradi|yes)/i,
  },
};

export function getArchitectLocalePack(lang: StudioLangCode): ArchitectLocalePack {
  return ARCH_PACKS[lang] || ARCH_PACKS.en;
}

export function isAffirmativeBuildReply(text: string, lang: StudioLangCode): boolean {
  const clean = String(text || '').trim();
  if (!clean || clean.length > 48) return false;
  if (getArchitectLocalePack(lang).affirmRegex.test(clean)) return true;
  if (ARCH_PACKS.en.affirmRegex.test(clean)) return true;
  return false;
}

function detectDomainBucket(text: string): 'store' | 'booking' | 'saas' | 'general' {
  const l = text.toLowerCase();
  if (/shop|store|cafe|coffee|menu|cart|checkout|product|متجر|قهوة|مقهى|بيع|boutique|tienda|laden|магазин|咖啡|ショップ|स्टोर/.test(l)) {
    return 'store';
  }
  if (/book|clinic|appointment|calendar|hotel|salon|chalet|resort|حجز|عيادة|موعد|réservation|cita|buchung|randevu|бронь|预约|予約|बुकिंग/.test(l)) {
    return 'booking';
  }
  if (/saas|crm|kanban|dashboard|analytics|task|pipeline|erp|ticket|support|لوحة|مهام|عملاء|كانبان|дашборд|看板|ダッシュボード|डैशबोर्ड/.test(l)) {
    return 'saas';
  }
  return 'general';
}

function detectDirectLiveEditIntent(text: string): boolean {
  const l = String(text || '').toLowerCase();
  return /\b(change|make|switch|set|turn|add|update|fix|translate|paint|color|colour|hero|button|emerald|gold|blue|purple|cyan|dark|light|kanban|calendar|booking|chart|table|currency|eur|usd|gbp|sar|aed|rtl|ltr|error|bug)\b/.test(l)
    || /(غير|غيّر|اجعل|حول|حوّل|أضف|اضف|عدّل|عدل|أصلح|لون|الزر|الأزرار|الهيرو|تقويم|حجز|كانبان|عملة|خطأ)/.test(l);
}

function buildContextSummaryLine(ctx: ActiveAppContextSnapshot, isAr: boolean): string {
  if (!ctx.hasBuiltPreview) {
    return isAr
      ? 'لا توجد معاينة مبنية حالياً — بمجرد الموافقة سأبني التطبيق من الصفر.'
      : 'No live preview is built yet — ready to architect and generate from scratch.';
  }
  const errNote = ctx.activeError
    ? isAr
      ? ` · تنبيه/خطأ نشط: ${ctx.activeError}`
      : ` · Active error: ${ctx.activeError}`
    : isAr
      ? ' · 0 أخطاء'
      : ' · 0 errors';
  return isAr
    ? `أرى الآن معاينتك الحية لـ "${ctx.brand}" (${ctx.currency}) بنمط "${ctx.themeName}" (${ctx.accentHex})، الشاشة الرئيسية: ${ctx.primaryView}، الشاشات المفعلة: ${ctx.enabledViews.join('، ')}، ${ctx.fileCount} ملفات (${ctx.totalLines} سطر)، ${ctx.itemCount} عناصر${errNote}.`
    : `I can see your live preview of "${ctx.brand}" (${ctx.currency}) using the "${ctx.themeName}" theme (${ctx.accentHex}) — primary view: ${ctx.primaryView}, enabled views: ${ctx.enabledViews.join(', ')}, ${ctx.fileCount} files (${ctx.totalLines.toLocaleString()}L), ${ctx.itemCount} catalog items${errNote}.`;
}

export async function generateCoArchitectReply(params: {
  userText: string;
  lang: StudioLangCode;
  history: ArchitectTurn[];
  preferredModel?: OpenRouterFreeModelId;
  appContext?: ActiveAppContextSnapshot;
}): Promise<{
  reply: string;
  usedModel: string;
  usedRemoteAi: boolean;
  suggestedEditPrompt?: string;
}> {
  const pack = getArchitectLocalePack(params.lang);
  const meta = STUDIO_LOCALE_META[params.lang] || STUDIO_LOCALE_META.en;
  const ctx = params.appContext;
  const isAr = params.lang === 'ar' || params.lang === 'ur';
  const wantsLiveEdit = Boolean(ctx?.hasBuiltPreview && detectDirectLiveEditIntent(params.userText));

  const contextBlock = ctx
    ? [
        `LIVE APP CONTEXT (you can SEE this on the user's screen right now):`,
        `- Built Preview Open: ${ctx.hasBuiltPreview ? 'YES' : 'NO'}`,
        `- Brand: ${ctx.brand} | Currency: ${ctx.currency} | Active Role: ${ctx.activeRole}`,
        `- Theme: ${ctx.themeName} (Accent: ${ctx.accentHex})`,
        `- Primary View: ${ctx.primaryView} | Enabled Views: ${ctx.enabledViews.join(', ')}`,
        `- Architecture: ${ctx.fileCount} files (${ctx.totalLines} lines) -> ${ctx.filePaths.slice(0, 8).join(', ')}`,
        `- Data: ${ctx.itemCount} catalog items, ${ctx.orderCount} orders | Workflows: ${ctx.workflows.join(', ') || 'standard'}`,
        `- Active Runtime Error: ${ctx.activeError || 'None (0 errors)'}`,
      ].join('\n')
    : 'No live app context provided.';

  const normalizedTurn = params.userText
    .trim()
    .toLowerCase()
    .replace(/[!.,?؟،¡¿]+/g, '')
    .trim();
  const isPureGreeting =
    normalizedTurn.length > 0 &&
    normalizedTurn.length <= 36 &&
    /^(hi|hello|hey|yo|good\s+(morning|afternoon|evening)|how are you|whats up|what's up|مرحبا|مرحباً|أهلا|أهلاً|هلا|سلام|السلام عليكم|كيف حالك|merhaba|selam|nasılsın|bonjour|salut|hola|buenas|hallo|guten tag|privet|привет|здравствуйте|你好|您好|こんにちは|おはよう|नमस्ते|안녕|안녕하세요|hei|moi|cześć|hej|halo|hai|হ্যালো|გამარჯობა|ahoj|pozdrav|bok)$/i.test(
      normalizedTurn
    );
  const isQuickAck =
    normalizedTurn.length > 0 &&
    normalizedTurn.length <= 28 &&
    /^(ok|okay|k|cool|nice|great|awesome|got it|sounds good|alright|perfect|fine|تمام|حسناً|حسنا|ماشي|ممتاز|حلو|جميل|tamam|olur|harika|d'accord|vale|gut|alles klar)$/i.test(
      normalizedTurn
    );
  const isThanks =
    normalizedTurn.length > 0 &&
    normalizedTurn.length <= 36 &&
    /^(thanks|thank you|thx|ty|thanks a lot|appreciate it|شكرا|شكراً|شكرا لك|مشكور|teşekkürler|teşekkür ederim|sağol|merci|gracias|danke|спасибо|谢谢|ありがとう|धन्यवाद|감사합니다)$/i.test(
      normalizedTurn
    );
  const isQuickCasualTurn =
    isPureGreeting ||
    isQuickAck ||
    isThanks ||
    (normalizedTurn.split(/\s+/).length <= 6 &&
      /^(who are you|what can you do|can you hear me|do you hear me|are you there|help|من أنت|تسمعني|هل تسمعني|beni duyuyor musun)\b/i.test(
        normalizedTurn
      ));

  if (isOpenRouterConnected()) {
    const sysPrompt = isQuickCasualTurn
      ? [
          ENDLOCK_AI_VOICE_SYSTEM_INSTRUCTIONS,
          `CRITICAL: Reply 100% fluently in ${meta.englishName} (${meta.nativeName}, code: ${meta.code}).`,
          `Respond in 1–2 short, warm, natural sentences ONLY. Zero bullet points, zero long explanations, zero sales/CTA closing question, and never mention missing web links.`,
        ].join('\n')
      : [
          ENDLOCK_AI_VOICE_SYSTEM_INSTRUCTIONS,
          `CRITICAL: Reply 100% fluently in ${meta.englishName} (${meta.nativeName}, code: ${meta.code}).`,
          `Be globally neutral by default (USD multi-currency) unless the user mentions a specific region or currency.`,
          contextBlock,
          wantsLiveEdit
            ? `The user asked for a live change to their open app. Acknowledge briefly what you see, explain in 1–2 concise sentences how you'll apply the update, and end with EXACTLY: "${pack.confirmQuestion}"`
            : [
                `For real product/build ideas, stay natural, crisp, and actionable:`,
                `1) Briefly acknowledge their idea (or active preview if open).`,
                `2) Ask 1–2 sharp clarifying questions.`,
                `3) Suggest 2 high-impact features.`,
                `4) End with EXACTLY this closing line: "${pack.confirmQuestion}"`,
              ].join('\n'),
        ].join('\n');

    const remote = await chatWithOpenRouterFree({
      preferredModel: params.preferredModel,
      maxTokens: isQuickCasualTurn ? 120 : 520,
      temperature: isQuickCasualTurn ? 0.6 : 0.65,
      messages: [
        { role: 'system', content: sysPrompt },
        ...params.history.slice(-6).map((t) => ({ role: t.role, content: t.text })),
        { role: 'user', content: params.userText },
      ],
    });

    if (remote.usedRemoteAi && remote.text) {
      if (isQuickCasualTurn) {
        return {
          reply: remote.text.trim(),
          usedModel: remote.usedModel,
          usedRemoteAi: true,
        };
      }
      const hasQuestion = remote.text.includes(pack.confirmQuestion);
      return {
        reply: hasQuestion ? remote.text : `${remote.text}\n\n${pack.confirmQuestion}`,
        usedModel: remote.usedModel,
        usedRemoteAi: true,
        suggestedEditPrompt: wantsLiveEdit ? params.userText.trim() : undefined,
      };
    }
  }

  // Instant <5ms warm, crisp replies for greetings, acks, thanks, and quick mic checks
  if (isThanks) {
    const thanksMap: Partial<Record<StudioLangCode, string>> = {
      en: `You're very welcome! Tell me anytime if you want to build or tweak something else.`,
      ar: `على الرحب والسعة! أخبرني في أي وقت إذا أردت بناء أو تعديل أي شيء.`,
      tr: `Rica ederim! Başka bir şey inşa etmek veya değiştirmek istersen hemen söyle.`,
      fr: `Avec plaisir ! Dis-moi quand tu veux créer ou modifier autre chose.`,
      es: `¡De nada! Avísame cuando quieras construir o ajustar algo más.`,
      de: `Sehr gern! Sag einfach Bescheid, wenn wir noch etwas bauen oder ändern sollen.`,
    };
    return {
      reply: thanksMap[params.lang] || thanksMap.en!,
      usedModel: 'local-co-architect',
      usedRemoteAi: false,
    };
  }

  if (isQuickAck) {
    const ackMap: Partial<Record<StudioLangCode, string>> = {
      en: `Got it! Just say what you'd like to build or change next and I'm on it.`,
      ar: `تمام! أخبرني بالخطوة القادمة أو التعديل الذي تريده وسأنفذه فوراً.`,
      tr: `Harika! Sıradaki adımı veya değişikliği söyle, hemen halledeyim.`,
      fr: `Compris ! Dis-moi la prochaine étape et je m'en occupe.`,
      es: `¡Listo! Dime qué quieres construir o cambiar ahora y lo hago.`,
      de: `Verstanden! Sag mir einfach, was wir als Nächstes bauen oder ändern.`,
    };
    return {
      reply: ackMap[params.lang] || ackMap.en!,
      usedModel: 'local-co-architect',
      usedRemoteAi: false,
    };
  }

  if (isPureGreeting || isQuickCasualTurn) {
    const greetingMap: Partial<Record<StudioLangCode, string>> = {
      en: `Hey! I'm Endlock AI and I hear you loud and clear. What would you like to build or tweak today?`,
      ar: `أهلاً بك! أنا Endlock AI وأسمعك بوضوح تام. ماذا تريد أن نبني أو نعدّل اليوم؟`,
      tr: `Merhaba! Ben Endlock AI, seni net duyuyorum. Bugün ne inşa edelim?`,
      fr: `Salut ! Je suis Endlock AI et je t'entends parfaitement. On construit quoi aujourd'hui ?`,
      es: `¡Hola! Soy Endlock AI y te escucho claro. ¿Qué te gustaría construir hoy?`,
      de: `Hallo! Ich bin Endlock AI und höre dich klar. Was sollen wir heute bauen?`,
      ur: `خوش آمدید! میں Endlock AI ہوں اور آپ کی آواز صاف سن رہا ہوں۔ آج کیا بنائیں؟`,
      ru: `Привет! Я Endlock AI, отлично тебя слышу. Что создадим сегодня?`,
      zh: `你好！我是 Endlock AI，听得很清楚。今天想做点什么？`,
      ja: `こんにちは！Endlock AI です。しっかり聞こえています。今日は何を作りますか？`,
      hi: `नमस्ते! मैं Endlock AI हूँ और आपको साफ़ सुन रहा हूँ। आज क्या बनाएं?`,
      ko: `안녕하세요! Endlock AI입니다. 잘 들립니다. 오늘 무엇을 만들어 볼까요?`,
    };
    return {
      reply: greetingMap[params.lang] || greetingMap.en!,
      usedModel: 'local-co-architect',
      usedRemoteAi: false,
    };
  }

  // Rich 20-language local CTO Co-Architect fallback (< 5ms) with full live-screen awareness
  if (wantsLiveEdit && ctx) {
    const sightLine = buildContextSummaryLine(ctx, isAr);
    const editAdvice = isAr
      ? `سأطبّق طلبك مباشرة على المعاينة الحية الحالية: "${params.userText.trim()}". تبقى كل بياناتك ومحتواك محفوظة، وسأفحص تباين الألوان وسلامة الاستيرادات تلقائياً.`
      : `I can apply "${params.userText.trim()}" directly onto your live preview of "${ctx.brand}" while preserving all existing data, files, and layout harmony — plus running an automatic import and contrast check.`;
    const reply = [
      sightLine,
      ``,
      `**${isAr ? 'خطة التعديل المباشر' : 'Live Preview Update Plan'}**`,
      editAdvice,
      ``,
      pack.confirmQuestion,
    ].join('\n');
    return {
      reply,
      usedModel: 'local-co-architect',
      usedRemoteAi: false,
      suggestedEditPrompt: params.userText.trim(),
    };
  }

  const bucket = detectDomainBucket(params.userText);
  const qs = pack.questions[bucket];
  const debate = pack.debates[params.history.length % pack.debates.length];
  const sightIntro = ctx?.hasBuiltPreview ? [buildContextSummaryLine(ctx, isAr), ``] : [];

  const reply = [
    ...sightIntro,
    `**${pack.clarifyHeader}**`,
    `• ${qs[0]}`,
    `• ${qs[1]}`,
    ``,
    `**${pack.suggestHeader}**`,
    `• ${pack.suggestions[0]}`,
    `• ${pack.suggestions[1]}`,
    `• ${pack.suggestions[2]}`,
    ``,
    `**${pack.debateHeader}**`,
    debate,
    ``,
    pack.confirmQuestion,
  ].join('\n');

  return {
    reply,
    usedModel: 'local-co-architect',
    usedRemoteAi: false,
  };
}

export function synthesizeFullBuildPrompt(params: {
  history: ArchitectTurn[];
  latestIdea?: string;
  lang: StudioLangCode;
}): string {
  const pack = getArchitectLocalePack(params.lang);
  const userIdeas = params.history
    .filter((t) => t.role === 'user')
    .map((t) => t.text.trim())
    .filter((t) => t.length > 0 && !isAffirmativeBuildReply(t, params.lang));

  if (params.latestIdea && !isAffirmativeBuildReply(params.latestIdea, params.lang)) {
    userIdeas.push(params.latestIdea.trim());
  }

  const coreIdea = userIdeas.join(' · ') || 'Global Commerce & Operations Web App';
  return `${pack.buildPromptPrefix} ${coreIdea}. Include guest-first browsing & checkout, loyalty/status tracking, multi-currency readiness, instant notifications, Owner Analytics Dashboard with low-stock alerts, and live window.endlockDB sync.`;
}
