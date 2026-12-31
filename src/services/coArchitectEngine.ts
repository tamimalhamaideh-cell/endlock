/**
 * coArchitectEngine.ts — Endlock Studio
 * 11-Language Deep Interactive AI Co-Architect ("Discuss, Suggest, Debate & Auto-Build Prompt")
 * Acts like an elite, opinionated global startup CTO & product designer in ANY of the 11 languages.
 * Powered by OpenRouter :free when connected, with a rich multilingual local engine offline.
 */

import { STUDIO_LOCALE_META, type StudioLangCode } from './i18nEngine';
import { chatWithOpenRouterFree, isOpenRouterConnected, type OpenRouterFreeModelId } from './openRouterAuth';

export interface ArchitectTurn {
  role: 'user' | 'assistant';
  text: string;
  usedModel?: string;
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

export async function generateCoArchitectReply(params: {
  userText: string;
  lang: StudioLangCode;
  history: ArchitectTurn[];
  preferredModel?: OpenRouterFreeModelId;
}): Promise<{ reply: string; usedModel: string; usedRemoteAi: boolean }> {
  const pack = getArchitectLocalePack(params.lang);
  const meta = STUDIO_LOCALE_META[params.lang] || STUDIO_LOCALE_META.en;

  if (isOpenRouterConnected()) {
    const sysPrompt = [
      `You are Endlock Studio's elite, opinionated global startup CTO & product designer.`,
      `CRITICAL: Reply 100% fluently in ${meta.englishName} (${meta.nativeName}, code: ${meta.code}).`,
      `Be globally neutral by default (USD multi-currency) unless the user mentions a specific region or currency.`,
      `Structure every response tightly with:`,
      `1) 2 sharp clarifying questions (audience, monetization, workflow).`,
      `2) 2–3 high-impact features the user missed (loyalty rewards, instant notifications, role-based Owner analytics, multi-currency checkout).`,
      `3) 1 respectful UX debate / pushback where you challenge a conversion killer (e.g., guest browsing before forced login).`,
      `4) End with EXACTLY this closing line: "${pack.confirmQuestion}"`,
    ].join('\n');

    const remote = await chatWithOpenRouterFree({
      preferredModel: params.preferredModel,
      maxTokens: 600,
      temperature: 0.65,
      messages: [
        { role: 'system', content: sysPrompt },
        ...params.history.slice(-6).map((t) => ({ role: t.role, content: t.text })),
        { role: 'user', content: params.userText },
      ],
    });

    if (remote.usedRemoteAi && remote.text) {
      const hasQuestion = remote.text.includes(pack.confirmQuestion);
      return {
        reply: hasQuestion ? remote.text : `${remote.text}\n\n${pack.confirmQuestion}`,
        usedModel: remote.usedModel,
        usedRemoteAi: true,
      };
    }
  }

  // Rich 11-language local CTO Co-Architect fallback (< 5ms)
  const bucket = detectDomainBucket(params.userText);
  const qs = pack.questions[bucket];
  const debate = pack.debates[params.history.length % pack.debates.length];

  const reply = [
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
