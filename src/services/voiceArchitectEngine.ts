/**
 * voiceArchitectEngine.ts — Endlock Studio
 * Zero-server ($0) 11-language browser Neural/Natural Speech Synthesis (Male / Female / Mute)
 * + Hands-free Web Speech Recognition (Microphone Input) + Live Stage Narration Engine.
 */

import type { StudioLangCode } from './i18nEngine';
import { getStudioPreferences } from './studioPreferences';

export type VoiceGenderMode = 'male' | 'female' | 'mute';

export interface VoiceStateSnapshot {
  isSpeaking: boolean;
  activeVoiceName: string | null;
  mode: VoiceGenderMode;
  supported: boolean;
  recognitionSupported: boolean;
}

export type BuildTimelineStageId = 'prompt' | 'arch' | 'ui' | 'qa' | 'ready';

export interface PromptRationaleItem {
  id: string;
  title: string;
  why: string;
}

export interface VoiceLocalePack {
  bcp47: string;
  langPrefix: string;
  maleLabel: string;
  femaleLabel: string;
  muteLabel: string;
  speakingLabel: string;
  voiceReadyLabel: string;
  micSpeakLabel: string;
  micListeningLabel: string;
  micUnsupported: string;
  micDenied: string;
  replayLabel: string;
  stopLabel: string;
  promptWriterTitle: string;
  promptWriterWriting: string;
  promptWriterComplete: string;
  whyAddedTitle: string;
  timelineTitle: string;
  greetingSpoken: string;
  switchConfirmMale: string;
  switchConfirmFemale: string;
  timelineLabels: Record<BuildTimelineStageId, string>;
  narrationStages: {
    promptCrafted: string;
    arch: string;
    ui: string;
    qa: string;
    ready: string;
    gameArch: string;
    gameUi: string;
    gameReady: string;
  };
  rationaleItems: PromptRationaleItem[];
  gameRationaleItems: PromptRationaleItem[];
}

const VOICE_MODE_STORAGE_KEY = 'endlock_architect_voice_mode';

export const STUDIO_BCP47: Record<StudioLangCode, string> = {
  en: 'en-US',
  ar: 'ar-SA',
  fr: 'fr-FR',
  es: 'es-ES',
  de: 'de-DE',
  tr: 'tr-TR',
  ur: 'ur-PK',
  ru: 'ru-RU',
  zh: 'zh-CN',
  ja: 'ja-JP',
  hi: 'hi-IN',
  ko: 'ko-KR',
  fi: 'fi-FI',
  pl: 'pl-PL',
  id: 'id-ID',
  bn: 'bn-BD',
  nl: 'nl-NL',
  ka: 'ka-GE',
  cs: 'cs-CZ',
  hr: 'hr-HR',
};

const VOICE_PACKS: Record<StudioLangCode, VoiceLocalePack> = {
  en: {
    bcp47: 'en-US',
    langPrefix: 'en',
    maleLabel: 'Male',
    femaleLabel: 'Female',
    muteLabel: 'Mute',
    speakingLabel: 'Speaking...',
    voiceReadyLabel: 'Voice ON',
    micSpeakLabel: 'Speak',
    micListeningLabel: 'Listening...',
    micUnsupported: 'Voice input is not supported in this browser.',
    micDenied: 'Microphone permission was blocked. Allow mic access to talk hands-free.',
    replayLabel: 'Speak again',
    stopLabel: 'Stop',
    promptWriterTitle: 'Endlock AI — Writing Your Build Prompt',
    promptWriterWriting: 'Crafting structured prompt live...',
    promptWriterComplete: 'Prompt crafted & dispatched',
    whyAddedTitle: 'Why Endlock AI added these requirements',
    timelineTitle: 'Live Build Progress',
    greetingSpoken: 'Hello, I am Endlock AI, your helper in this journey. What do you want to start with?',
    switchConfirmMale: 'Hello, I am Endlock AI, your helper in this journey. What do you want to start with?',
    switchConfirmFemale: 'Hello, I am Endlock AI, your helper in this journey. What do you want to start with?',
    timelineLabels: {
      prompt: '1. Prompt Crafted',
      arch: '2. Architecture & Files',
      ui: '3. UI & Logic',
      qa: '4. AI QA Verified',
      ready: '5. Live Ready!',
    },
    narrationStages: {
      promptCrafted: 'Prompt crafted! Adding guest-first checkout, owner analytics, and clean multi-file architecture.',
      arch: 'Step 1: Designing your data architecture and schema files.',
      ui: 'Step 2: Writing your customer storefront and owner dashboard.',
      qa: 'Step 3: Running AI quality check and verifying all imports.',
      ready: 'All done! Your live preview is ready to explore.',
      gameArch: 'Step 1: Setting up the 60 FPS game engine, physics, and audio synth.',
      gameUi: 'Step 2: Writing your playable game stage, HUD, and score dashboard.',
      gameReady: 'Game ready! Jump into the live preview and start playing.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Guest-First Flow', why: 'Removes forced login friction before browsing to lift conversion.' },
      { id: 'owner', title: 'Owner Analytics', why: 'Gives real-time revenue, orders, and low-stock visibility out of the box.' },
      { id: 'currency', title: 'Multi-Currency Ready', why: 'Supports global pricing starting cleanly in USD across markets.' },
      { id: 'sync', title: 'Live DB & RTL/LTR', why: 'Wires instant window.endlockDB sync and 11-language responsive layouts.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS Loop', why: 'Dedicated physics and particle modules keep motion crisp and responsive.' },
      { id: 'audio', title: 'Web Audio Synth', why: 'Zero-asset synthesized sound effects react to every score and collision.' },
      { id: 'hud', title: 'Live HUD & Stats', why: 'Tracks scores, combos, and personal bests persisted locally.' },
      { id: 'guard', title: 'Integrity Guard', why: 'Checks cross-file imports before mounting so the game runs error-free.' },
    ],
  },
  ar: {
    bcp47: 'ar-SA',
    langPrefix: 'ar',
    maleLabel: 'ذكر',
    femaleLabel: 'أنثى',
    muteLabel: 'كتم',
    speakingLabel: 'يتحدث الآن...',
    voiceReadyLabel: 'الصوت مفعّل',
    micSpeakLabel: 'تحدث',
    micListeningLabel: 'يستمع...',
    micUnsupported: 'الإدخال الصوتي غير مدعوم في هذا المتصفح.',
    micDenied: 'تم رفض صلاحية الميكروفون. اسمح بالوصول للتحدث بالصوت.',
    replayLabel: 'إعادة القراءة',
    stopLabel: 'إيقاف',
    promptWriterTitle: 'Endlock AI — كتابة أمر البناء مباشرة',
    promptWriterWriting: 'جارٍ صياغة أمر البناء المنظم أمامك...',
    promptWriterComplete: 'تمت كتابة الأمر وبدأ التنفيذ',
    whyAddedTitle: 'لماذا أضاف Endlock AI هذه المتطلبات؟',
    timelineTitle: 'مراحل البناء المباشرة',
    greetingSpoken: 'مرحباً، أنا Endlock AI، مساعدك في هذه الرحلة. بماذا تريد أن نبدأ؟',
    switchConfirmMale: 'مرحباً، أنا Endlock AI، مساعدك في هذه الرحلة. بماذا تريد أن نبدأ؟',
    switchConfirmFemale: 'مرحباً، أنا Endlock AI، مساعدك في هذه الرحلة. بماذا تريد أن نبدأ؟',
    timelineLabels: {
      prompt: '1. صياغة الأمر',
      arch: '2. المعمارية والملفات',
      ui: '3. الواجهات والمنطق',
      qa: '4. فحص الجودة الذكي',
      ready: '5. جاهز للعرض!',
    },
    narrationStages: {
      promptCrafted: 'تمت صياغة أمر البناء مع تجربة الشراء السريع ولوحة تحليلات المالك.',
      arch: 'الخطوة الأولى: تصميم بنية البيانات والملفات المتعددة.',
      ui: 'الخطوة الثانية: بناء واجهة العميل ولوحة تحكم المالك.',
      qa: 'الخطوة الثالثة: تشغيل فحص الجودة والتحقق من سلامة الاستيرادات.',
      ready: 'انتهينا! المعاينة المباشرة جاهزة الآن.',
      gameArch: 'الخطوة الأولى: تجهيز محرك الألعاب والفيزياء والمؤثرات الصوتية.',
      gameUi: 'الخطوة الثانية: بناء ساحة اللعب وشاشة النقاط ولوحة الإحصاءات.',
      gameReady: 'اللعبة جاهزة! يمكنك بدء اللعب الآن.',
    },
    rationaleItems: [
      { id: 'guest', title: 'تصفح وشراء كضيف', why: 'يزيل عائق التسجيل المسبق لرفع معدل التحويل والمبيعات.' },
      { id: 'owner', title: 'لوحة تحليلات المالك', why: 'تعرض الإيرادات والطلبات وتنبيهات نفاد المخزون فوراً.' },
      { id: 'currency', title: 'دعم متعدد العملات', why: 'جاهز للتسعير العالمي بدءاً من USD بمرونة كاملة.' },
      { id: 'sync', title: 'مزامنة حية وRTL/LTR', why: 'يربط window.endlockDB ويدعم 11 لغة متجاوبة.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: 'محرك 60 إطار', why: 'فصل الفيزياء والجسيمات يضمن حركة سلسة واستجابة سريعة.' },
      { id: 'audio', title: 'مؤثرات صوتية مدمجة', why: 'أصوات Web Audio تتفاعل مباشرة مع النقاط والاصطدامات.' },
      { id: 'hud', title: 'لوحة نقاط حية', why: 'تحفظ أعلى نتيجة وإحصاءات اللعب محلياً فوراً.' },
      { id: 'guard', title: 'فحص سلامة الملفات', why: 'يتحقق من جميع الاستيرادات قبل التشغيل لمنع الأخطاء.' },
    ],
  },
  fr: {
    bcp47: 'fr-FR',
    langPrefix: 'fr',
    maleLabel: 'Homme',
    femaleLabel: 'Femme',
    muteLabel: 'Muet',
    speakingLabel: 'Parle...',
    voiceReadyLabel: 'Voix ON',
    micSpeakLabel: 'Parler',
    micListeningLabel: 'Écoute...',
    micUnsupported: 'La dictée vocale n’est pas prise en charge par ce navigateur.',
    micDenied: 'Accès au micro refusé. Autorisez-le pour parler.',
    replayLabel: 'Réécouter',
    stopLabel: 'Arrêter',
    promptWriterTitle: 'Endlock AI — Rédaction du prompt en direct',
    promptWriterWriting: 'Rédaction structurée en cours...',
    promptWriterComplete: 'Prompt rédigé et lancé',
    whyAddedTitle: 'Pourquoi Endlock AI a ajouté ces exigences',
    timelineTitle: 'Progression de la création',
    greetingSpoken: 'Bonjour, je suis Endlock AI, votre assistant dans cette aventure. Par quoi voulez-vous commencer ?',
    switchConfirmMale: 'Bonjour, je suis Endlock AI, votre assistant dans cette aventure. Par quoi voulez-vous commencer ?',
    switchConfirmFemale: 'Bonjour, je suis Endlock AI, votre assistant dans cette aventure. Par quoi voulez-vous commencer ?',
    timelineLabels: {
      prompt: '1. Prompt rédigé',
      arch: '2. Architecture & fichiers',
      ui: '3. UI & logique',
      qa: '4. QA IA vérifié',
      ready: '5. Prêt en direct !',
    },
    narrationStages: {
      promptCrafted: 'Prompt prêt ! Ajout du parcours invité et du tableau de bord propriétaire.',
      arch: 'Étape 1 : Conception de l’architecture de données et des modules.',
      ui: 'Étape 2 : Création de la vitrine client et de l’espace propriétaire.',
      qa: 'Étape 3 : Vérification qualité IA et contrôle des imports.',
      ready: 'Terminé ! Votre aperçu en direct est prêt.',
      gameArch: 'Étape 1 : Initialisation du moteur 60 FPS et de la physique.',
      gameUi: 'Étape 2 : Création de la scène de jeu et du tableau des scores.',
      gameReady: 'Jeu prêt ! Lancez la partie dans l’aperçu.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Accès invité', why: 'Supprime l’inscription obligatoire pour booster la conversion.' },
      { id: 'owner', title: 'Analytique Propriétaire', why: 'Suit les revenus, commandes et alertes de stock en temps réel.' },
      { id: 'currency', title: 'Multi-devises', why: 'Prépare le lancement international avec tarification flexible.' },
      { id: 'sync', title: 'Sync & RTL/LTR', why: 'Connecte window.endlockDB et les 11 langues réactives.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: 'Boucle 60 FPS', why: 'Physique et particules fluides pour une réactivité immédiate.' },
      { id: 'audio', title: 'Audio synthétisé', why: 'Effets Web Audio sans fichier externe.' },
      { id: 'hud', title: 'HUD & scores', why: 'Meilleurs scores sauvegardés localement.' },
      { id: 'guard', title: 'Contrôle d’intégrité', why: 'Vérifie les imports avant le rendu.' },
    ],
  },
  es: {
    bcp47: 'es-ES',
    langPrefix: 'es',
    maleLabel: 'Hombre',
    femaleLabel: 'Mujer',
    muteLabel: 'Silencio',
    speakingLabel: 'Hablando...',
    voiceReadyLabel: 'Voz ON',
    micSpeakLabel: 'Hablar',
    micListeningLabel: 'Escuchando...',
    micUnsupported: 'La entrada por voz no es compatible con este navegador.',
    micDenied: 'Permiso de micrófono denegado.',
    replayLabel: 'Repetir',
    stopLabel: 'Parar',
    promptWriterTitle: 'Endlock AI — Escribiendo tu prompt en vivo',
    promptWriterWriting: 'Redactando prompt estructurado...',
    promptWriterComplete: 'Prompt listo y en marcha',
    whyAddedTitle: 'Por qué Endlock AI añadió estos requisitos',
    timelineTitle: 'Progreso en tiempo real',
    greetingSpoken: 'Hola, soy Endlock AI, tu asistente en este viaje. ¿Por dónde quieres empezar?',
    switchConfirmMale: 'Hola, soy Endlock AI, tu asistente en este viaje. ¿Por dónde quieres empezar?',
    switchConfirmFemale: 'Hola, soy Endlock AI, tu asistente en este viaje. ¿Por dónde quieres empezar?',
    timelineLabels: {
      prompt: '1. Prompt creado',
      arch: '2. Arquitectura y archivos',
      ui: '3. UI y lógica',
      qa: '4. QA IA verificado',
      ready: '5. ¡Listo en vivo!',
    },
    narrationStages: {
      promptCrafted: 'Prompt creado con flujo de invitado y panel del dueño.',
      arch: 'Paso 1: Diseñando la arquitectura de datos y módulos.',
      ui: 'Paso 2: Construyendo la tienda cliente y el panel de administración.',
      qa: 'Paso 3: Ejecutando control de calidad IA e imports.',
      ready: '¡Listo! Tu vista previa en vivo está preparada.',
      gameArch: 'Paso 1: Preparando el motor de juego a 60 FPS y la física.',
      gameUi: 'Paso 2: Creando el escenario, HUD y puntuaciones.',
      gameReady: '¡Juego listo para jugar!',
    },
    rationaleItems: [
      { id: 'guest', title: 'Flujo invitado', why: 'Evita registros forzados y aumenta la conversión.' },
      { id: 'owner', title: 'Panel del dueño', why: 'Muestra ingresos, pedidos y alertas de inventario.' },
      { id: 'currency', title: 'Multidivisa', why: 'Listo para precios globales en USD y otras monedas.' },
      { id: 'sync', title: 'Sync & RTL/LTR', why: 'Conecta window.endlockDB en 11 idiomas.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: 'Motor 60 FPS', why: 'Física y partículas fluidas en tiempo real.' },
      { id: 'audio', title: 'Audio Web', why: 'Efectos sintetizados sin archivos externos.' },
      { id: 'hud', title: 'HUD en vivo', why: 'Guarda récords y estadísticas localmente.' },
      { id: 'guard', title: 'Verificador', why: 'Revisa imports antes de montar la escena.' },
    ],
  },
  de: {
    bcp47: 'de-DE',
    langPrefix: 'de',
    maleLabel: 'Mann',
    femaleLabel: 'Frau',
    muteLabel: 'Stumm',
    speakingLabel: 'Spricht...',
    voiceReadyLabel: 'Stimme AN',
    micSpeakLabel: 'Sprechen',
    micListeningLabel: 'Hört zu...',
    micUnsupported: 'Spracheingabe wird in diesem Browser nicht unterstützt.',
    micDenied: 'Mikrofonzugriff wurde verweigert.',
    replayLabel: 'Nochmal anhören',
    stopLabel: 'Stopp',
    promptWriterTitle: 'Endlock AI — Build-Prompt wird live geschrieben',
    promptWriterWriting: 'Strukturierter Prompt wird erstellt...',
    promptWriterComplete: 'Prompt erstellt & gestartet',
    whyAddedTitle: 'Warum Endlock AI diese Anforderungen ergänzt hat',
    timelineTitle: 'Live-Build-Fortschritt',
    greetingSpoken: 'Hallo, ich bin Endlock AI, dein Begleiter auf dieser Reise. Womit möchtest du starten?',
    switchConfirmMale: 'Hallo, ich bin Endlock AI, dein Begleiter auf dieser Reise. Womit möchtest du starten?',
    switchConfirmFemale: 'Hallo, ich bin Endlock AI, dein Begleiter auf dieser Reise. Womit möchtest du starten?',
    timelineLabels: {
      prompt: '1. Prompt erstellt',
      arch: '2. Architektur & Dateien',
      ui: '3. UI & Logik',
      qa: '4. KI-QA geprüft',
      ready: '5. Live bereit!',
    },
    narrationStages: {
      promptCrafted: 'Prompt erstellt! Gast-Checkout und Owner-Analytics sind enthalten.',
      arch: 'Schritt 1: Datenarchitektur und Module werden entworfen.',
      ui: 'Schritt 2: Kunden-Frontend und Owner-Dashboard werden gebaut.',
      qa: 'Schritt 3: KI-Qualitätsprüfung und Import-Check laufen.',
      ready: 'Fertig! Deine Live-Vorschau ist bereit.',
      gameArch: 'Schritt 1: 60-FPS-Engine und Physik werden initialisiert.',
      gameUi: 'Schritt 2: Spielfeld, HUD und Punktestand werden gebaut.',
      gameReady: 'Spiel bereit! Jetzt live ausprobieren.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Gast-First-Flow', why: 'Entfernt Registrierungszwang für höhere Conversion.' },
      { id: 'owner', title: 'Owner-Analytics', why: 'Umsatz, Bestellungen und Bestandsalarme auf einen Blick.' },
      { id: 'currency', title: 'Multi-Währung', why: 'Global einsetzbar ab USD.' },
      { id: 'sync', title: 'Sync & RTL/LTR', why: 'Live-DB und 11 Sprachen direkt integriert.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60-FPS-Loop', why: 'Flüssige Physik und Partikel.' },
      { id: 'audio', title: 'Audio-Synth', why: 'Soundeffekte direkt per Web Audio.' },
      { id: 'hud', title: 'Live-HUD', why: 'Speichert Highscores lokal.' },
      { id: 'guard', title: 'Integritäts-Check', why: 'Prüft alle Imports vor dem Start.' },
    ],
  },
  tr: {
    bcp47: 'tr-TR',
    langPrefix: 'tr',
    maleLabel: 'Erkek',
    femaleLabel: 'Kadın',
    muteLabel: 'Sessiz',
    speakingLabel: 'Konuşuyor...',
    voiceReadyLabel: 'Ses Açık',
    micSpeakLabel: 'Konuş',
    micListeningLabel: 'Dinliyor...',
    micUnsupported: 'Bu tarayıcıda sesli giriş desteklenmiyor.',
    micDenied: 'Mikrofon izni reddedildi.',
    replayLabel: 'Tekrar dinle',
    stopLabel: 'Durdur',
    promptWriterTitle: 'Endlock AI — İstemin Canlı Yazılıyor',
    promptWriterWriting: 'Yapılandırılmış istem hazırlanıyor...',
    promptWriterComplete: 'İstem hazırlandı ve başlatıldı',
    whyAddedTitle: 'Endlock AI bu gereksinimleri neden ekledi?',
    timelineTitle: 'Canlı Kurulum Adımları',
    greetingSpoken: 'Merhaba, ben Endlock AI, bu yolculuktaki yardımcınım. Neyle başlamak istersin?',
    switchConfirmMale: 'Merhaba, ben Endlock AI, bu yolculuktaki yardımcınım. Neyle başlamak istersin?',
    switchConfirmFemale: 'Merhaba, ben Endlock AI, bu yolculuktaki yardımcınım. Neyle başlamak istersin?',
    timelineLabels: {
      prompt: '1. İstem Hazır',
      arch: '2. Mimari & Dosyalar',
      ui: '3. Arayüz & Mantık',
      qa: '4. AI QA Doğrulandı',
      ready: '5. Canlı Hazır!',
    },
    narrationStages: {
      promptCrafted: 'İstem hazır! Misafir akışı ve yönetici analitiği eklendi.',
      arch: 'Adım 1: Veri mimarisi ve dosyalar tasarlanıyor.',
      ui: 'Adım 2: Müşteri arayüzü ve yönetici paneli yazılıyor.',
      qa: 'Adım 3: AI kalite kontrolü ve içe aktarmalar doğrulanıyor.',
      ready: 'Tamamlandı! Canlı önizlemeniz hazır.',
      gameArch: 'Adım 1: 60 FPS oyun motoru ve fizik kuruluyor.',
      gameUi: 'Adım 2: Oyun sahnesi ve skor paneli oluşturuluyor.',
      gameReady: 'Oyun hazır! Hemen oynayabilirsiniz.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Misafir Akışı', why: 'Üyelik engeli olmadan daha yüksek dönüşüm sağlar.' },
      { id: 'owner', title: 'Yönetici Paneli', why: 'Gelir, sipariş ve stok uyarılarını anlık gösterir.' },
      { id: 'currency', title: 'Çoklu Para Birimi', why: 'Küresel satış için esnek fiyatlama sunar.' },
      { id: 'sync', title: 'Canlı DB & RTL/LTR', why: '11 dil ve anlık senkronizasyon hazır.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS Motor', why: 'Akıcı fizik ve parçacık efektleri.' },
      { id: 'audio', title: 'Web Audio', why: 'Harici dosya gerektirmeyen ses efektleri.' },
      { id: 'hud', title: 'Canlı HUD', why: 'Skorlar yerel olarak saklanır.' },
      { id: 'guard', title: 'Kod Kontrolü', why: 'Çalışmadan önce tüm dosyaları doğrular.' },
    ],
  },
  ur: {
    bcp47: 'ur-PK',
    langPrefix: 'ur',
    maleLabel: 'مرد',
    femaleLabel: 'خاتون',
    muteLabel: 'خاموش',
    speakingLabel: 'بول رہا ہے...',
    voiceReadyLabel: 'آواز آن',
    micSpeakLabel: 'بولیں',
    micListeningLabel: 'سن رہا ہے...',
    micUnsupported: 'اس براؤزر میں وائس ان پٹ سپورٹ نہیں ہے۔',
    micDenied: 'مائیکروفون کی اجازت مسترد کر دی گئی۔',
    replayLabel: 'دوبارہ سنیں',
    stopLabel: 'روکیں',
    promptWriterTitle: 'Endlock AI — آپ کا بلڈ پرامپٹ لکھ رہا ہے',
    promptWriterWriting: 'مکمل پرامپٹ براہِ راست تیار ہو رہا ہے...',
    promptWriterComplete: 'پرامپٹ تیار اور شروع ہو گیا',
    whyAddedTitle: 'Endlock AI نے یہ تقاضے کیوں شامل کیے؟',
    timelineTitle: 'لائیو بلڈ پیشرفت',
    greetingSpoken: 'السلام علیکم، میں Endlock AI ہوں، اس سفر میں آپ کا مددگار۔ آپ کس چیز سے آغاز کرنا چاہتے ہیں؟',
    switchConfirmMale: 'السلام علیکم، میں Endlock AI ہوں، اس سفر میں آپ کا مددگار۔ آپ کس چیز سے آغاز کرنا چاہتے ہیں؟',
    switchConfirmFemale: 'السلام علیکم، میں Endlock AI ہوں، اس سفر میں آپ کا مددگار۔ آپ کس چیز سے آغاز کرنا چاہتے ہیں؟',
    timelineLabels: {
      prompt: '1. پرامپٹ تیار',
      arch: '2. آرکیٹیکچر و فائلیں',
      ui: '3. UI اور لاجک',
      qa: '4. AI QA تصدیق شدہ',
      ready: '5. لائیو تیار!',
    },
    narrationStages: {
      promptCrafted: 'پرامپٹ تیار ہے! گیسٹ فلو اور اونر اینالیٹکس شامل کیے گئے۔',
      arch: 'مرحلہ 1: ڈیٹا آرکیٹیکچر اور فائلیں تیار ہو رہی ہیں۔',
      ui: 'مرحلہ 2: کسٹمر ویو اور اونر ڈیش بورڈ بن رہا ہے۔',
      qa: 'مرحلہ 3: کوالٹی چیک اور امپورٹس کی تصدیق ہو رہی ہے۔',
      ready: 'مکمل! آپ کا لائیو پریویو تیار ہے۔',
      gameArch: 'مرحلہ 1: 60 FPS گیم انجن اور فزکس سیٹ ہو رہی ہے۔',
      gameUi: 'مرحلہ 2: گیم اسٹیج اور اسکور بورڈ بن رہا ہے۔',
      gameReady: 'گیم تیار ہے! کھیلنا شروع کریں۔',
    },
    rationaleItems: [
      { id: 'guest', title: 'گیسٹ فلو', why: 'لاگ ان کے بغیر تیز خریداری سے سیلز بڑھتی ہیں۔' },
      { id: 'owner', title: 'اونر اینالیٹکس', why: 'آمدنی، آرڈرز اور اسٹاک الرٹس فوری دکھاتا ہے۔' },
      { id: 'currency', title: 'ملٹی کرنسی', why: 'عالمی مارکیٹ کے لیے USD سمیت کرنسیاں تیار۔' },
      { id: 'sync', title: 'لائیو سنک', why: '11 زبانیں اور فوری ڈیٹا بیس سنک۔' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS لوپ', why: 'ہموار فزکس اور تیز رسپانس۔' },
      { id: 'audio', title: 'ویب آڈیو', why: 'فوری ساؤنڈ ایفیکٹس۔' },
      { id: 'hud', title: 'اسکور HUD', why: 'بہترین اسکور محفوظ رہتا ہے۔' },
      { id: 'guard', title: 'فائل گارڈ', why: 'غلطی سے پاک رینڈر۔' },
    ],
  },
  ru: {
    bcp47: 'ru-RU',
    langPrefix: 'ru',
    maleLabel: 'Муж.',
    femaleLabel: 'Жен.',
    muteLabel: 'Без звука',
    speakingLabel: 'Говорит...',
    voiceReadyLabel: 'Голос ВКЛ',
    micSpeakLabel: 'Голос',
    micListeningLabel: 'Слушаю...',
    micUnsupported: 'Голосовой ввод не поддерживается в этом браузере.',
    micDenied: 'Доступ к микрофону запрещён.',
    replayLabel: 'Повторить',
    stopLabel: 'Стоп',
    promptWriterTitle: 'Endlock AI — Пишу ваш промпт в прямом эфире',
    promptWriterWriting: 'Формирую структурированный промпт...',
    promptWriterComplete: 'Промпт готов и запущен',
    whyAddedTitle: 'Почему Endlock AI добавил эти требования',
    timelineTitle: 'Этапы сборки',
    greetingSpoken: 'Привет, я Endlock AI, ваш помощник в этом путешествии. С чего вы хотите начать?',
    switchConfirmMale: 'Привет, я Endlock AI, ваш помощник в этом путешествии. С чего вы хотите начать?',
    switchConfirmFemale: 'Привет, я Endlock AI, ваш помощник в этом путешествии. С чего вы хотите начать?',
    timelineLabels: {
      prompt: '1. Промпт готов',
      arch: '2. Архитектура и файлы',
      ui: '3. UI и логика',
      qa: '4. AI QA проверка',
      ready: '5. Готово в live!',
    },
    narrationStages: {
      promptCrafted: 'Промпт готов! Добавлены гостевой заказ и аналитика владельца.',
      arch: 'Шаг 1: Проектирую архитектуру данных и модули.',
      ui: 'Шаг 2: Создаю витрину клиента и панель владельца.',
      qa: 'Шаг 3: Выполняю проверку качества и импортов.',
      ready: 'Готово! Живое превью доступно.',
      gameArch: 'Шаг 1: Запускаю движок 60 FPS и физику.',
      gameUi: 'Шаг 2: Создаю игровую сцену и таблицу рекордов.',
      gameReady: 'Игра готова! Можно начинать.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Гостевой вход', why: 'Убирает барьер регистрации и повышает конверсию.' },
      { id: 'owner', title: 'Аналитика владельца', why: 'Выручка, заказы и уведомления об остатках.' },
      { id: 'currency', title: 'Мультивалютность', why: 'Готовность к глобальным продажам в USD.' },
      { id: 'sync', title: 'Синхронизация', why: 'window.endlockDB и 11 языков из коробки.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS цикл', why: 'Плавная физика и эффекты частиц.' },
      { id: 'audio', title: 'Web Audio', why: 'Синтезированный звук без внешних файлов.' },
      { id: 'hud', title: 'Живой HUD', why: 'Рекорды сохраняются локально.' },
      { id: 'guard', title: 'Проверка кода', why: 'Контроль импортов перед запуском.' },
    ],
  },
  zh: {
    bcp47: 'zh-CN',
    langPrefix: 'zh',
    maleLabel: '男声',
    femaleLabel: '女声',
    muteLabel: '静音',
    speakingLabel: '正在播报...',
    voiceReadyLabel: '语音开启',
    micSpeakLabel: '语音输入',
    micListeningLabel: '正在聆听...',
    micUnsupported: '当前浏览器不支持语音输入。',
    micDenied: '麦克风权限被拒绝。',
    replayLabel: '重新播报',
    stopLabel: '停止',
    promptWriterTitle: 'Endlock AI — 正在实时撰写构建提示词',
    promptWriterWriting: '正在逐字生成结构化提示词...',
    promptWriterComplete: '提示词已完成并启动构建',
    whyAddedTitle: 'Endlock AI 添加这些要求的原因',
    timelineTitle: '实时构建进度',
    greetingSpoken: '你好，我是 Endlock AI，你这段旅程的助手。你想从哪里开始？',
    switchConfirmMale: '你好，我是 Endlock AI，你这段旅程的助手。你想从哪里开始？',
    switchConfirmFemale: '你好，我是 Endlock AI，你这段旅程的助手。你想从哪里开始？',
    timelineLabels: {
      prompt: '1. 提示词已生成',
      arch: '2. 架构与文件',
      ui: '3. 界面与逻辑',
      qa: '4. AI 质检通过',
      ready: '5. 实时就绪！',
    },
    narrationStages: {
      promptCrafted: '提示词已生成！已加入免登录结账与店主分析看板。',
      arch: '第一步：正在设计数据结构与多文件架构。',
      ui: '第二步：正在编写客户页面与店主后台。',
      qa: '第三步：正在执行 AI 质量检测与导入校验。',
      ready: '全部完成！实时预览已就绪。',
      gameArch: '第一步：正在初始化 60 帧游戏引擎与物理模块。',
      gameUi: '第二步：正在构建游戏舞台与计分面板。',
      gameReady: '游戏就绪！快来体验吧。',
    },
    rationaleItems: [
      { id: 'guest', title: '游客免登录', why: '减少强制注册流失，显著提升转化率。' },
      { id: 'owner', title: '店主分析看板', why: '实时查看营收、订单与低库存预警。' },
      { id: 'currency', title: '多币种就绪', why: '默认全球中性 USD，随时扩展多市场。' },
      { id: 'sync', title: '实时同步', why: '内置 window.endlockDB 与 11 种语言支持。' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS 引擎', why: '物理与粒子分离，运行丝滑。' },
      { id: 'audio', title: '实时音效', why: '无需外部资源的 Web Audio 合成音效。' },
      { id: 'hud', title: '动态计分', why: '最高分与战绩本地自动保存。' },
      { id: 'guard', title: '完整性校验', why: '渲染前检查跨文件导入确保零报错。' },
    ],
  },
  ja: {
    bcp47: 'ja-JP',
    langPrefix: 'ja',
    maleLabel: '男性',
    femaleLabel: '女性',
    muteLabel: '消音',
    speakingLabel: '読み上げ中...',
    voiceReadyLabel: '音声ON',
    micSpeakLabel: '話す',
    micListeningLabel: '聞き取り中...',
    micUnsupported: 'このブラウザは音声入力に未対応です。',
    micDenied: 'マイクの権限が拒否されました。',
    replayLabel: 'もう一度聞く',
    stopLabel: '停止',
    promptWriterTitle: 'Endlock AI — ビルドプロンプトを作成中',
    promptWriterWriting: '構造化プロンプトをリアルタイム入力中...',
    promptWriterComplete: 'プロンプト完成＆ビルド開始',
    whyAddedTitle: 'Endlock AI がこれらの要件を追加した理由',
    timelineTitle: 'リアルタイム進捗',
    greetingSpoken: 'こんにちは、Endlock AIです。この旅をサポートするパートナーです。何から始めたいですか？',
    switchConfirmMale: 'こんにちは、Endlock AIです。この旅をサポートするパートナーです。何から始めたいですか？',
    switchConfirmFemale: 'こんにちは、Endlock AIです。この旅をサポートするパートナーです。何から始めたいですか？',
    timelineLabels: {
      prompt: '1. プロンプト完成',
      arch: '2. 設計とファイル',
      ui: '3. UIとロジック',
      qa: '4. AI品質確認',
      ready: '5. ライブ準備完了！',
    },
    narrationStages: {
      promptCrafted: 'プロンプトを作成しました。ゲスト購入とオーナー分析を追加しています。',
      arch: 'ステップ1：データ構造とファイル構成を設計中です。',
      ui: 'ステップ2：顧客向け画面と管理画面を作成中です。',
      qa: 'ステップ3：AI品質チェックとインポート検証を実行中です。',
      ready: '完了しました！ライブプレビューをご確認いただけます。',
      gameArch: 'ステップ1：60 FPSゲームエンジンと物理処理を構築中です。',
      gameUi: 'ステップ2：ゲーム画面とスコアパネルを作成中です。',
      gameReady: 'ゲーム完成！さっそく遊べます。',
    },
    rationaleItems: [
      { id: 'guest', title: 'ゲスト優先フロー', why: '登録強制をなくし成約率を高めます。' },
      { id: 'owner', title: 'オーナー分析', why: '売上・注文・在庫アラートを即座に確認できます。' },
      { id: 'currency', title: '多通貨対応', why: 'USDベースのグローバル展開に対応。' },
      { id: 'sync', title: 'ライブ同期', why: 'window.endlockDBと11言語に対応。' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPSループ', why: '滑らかな物理演算とエフェクト。' },
      { id: 'audio', title: '合成サウンド', why: 'アセット不要のWeb Audio効果音。' },
      { id: 'hud', title: 'スコアHUD', why: 'ハイスコアをローカル保存。' },
      { id: 'guard', title: '整合性チェック', why: 'エラーゼロで安全に起動。' },
    ],
  },
  hi: {
    bcp47: 'hi-IN',
    langPrefix: 'hi',
    maleLabel: 'पुरुष',
    femaleLabel: 'महिला',
    muteLabel: 'म्यूट',
    speakingLabel: 'बोल रहा है...',
    voiceReadyLabel: 'वॉइस चालू',
    micSpeakLabel: 'बोलें',
    micListeningLabel: 'सुन रहा है...',
    micUnsupported: 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है।',
    micDenied: 'माइक्रोफ़ोन की अनुमति नहीं मिली।',
    replayLabel: 'फिर से सुनें',
    stopLabel: 'रोकें',
    promptWriterTitle: 'Endlock AI — आपका बिल्ड प्रॉम्प्ट लिखा जा रहा है',
    promptWriterWriting: 'प्रॉम्प्ट लाइव तैयार हो रहा है...',
    promptWriterComplete: 'प्रॉम्प्ट तैयार और शुरू',
    whyAddedTitle: 'Endlock AI ने ये आवश्यकताएँ क्यों जोड़ीं',
    timelineTitle: 'लाइव बिल्ड प्रगति',
    greetingSpoken: 'नमस्ते, मैं Endlock AI हूँ, इस सफर में आपका सहायक। आप किस चीज़ से शुरुआत करना चाहते हैं?',
    switchConfirmMale: 'नमस्ते, मैं Endlock AI हूँ, इस सफर में आपका सहायक। आप किस चीज़ से शुरुआत करना चाहते हैं?',
    switchConfirmFemale: 'नमस्ते, मैं Endlock AI हूँ, इस सफर में आपका सहायक। आप किस चीज़ से शुरुआत करना चाहते हैं?',
    timelineLabels: {
      prompt: '1. प्रॉम्प्ट तैयार',
      arch: '2. आर्किटेक्चर व फ़ाइलें',
      ui: '3. UI और लॉजिक',
      qa: '4. AI QA सत्यापित',
      ready: '5. लाइव तैयार!',
    },
    narrationStages: {
      promptCrafted: 'प्रॉम्प्ट तैयार! गेस्ट फ़्लो और ओनर एनालिटिक्स जोड़े गए।',
      arch: 'स्टेप 1: डेटा आर्किटेक्चर और फ़ाइलें बनाई जा रही हैं।',
      ui: 'स्टेप 2: कस्टमर स्टोर और ओनर डैशबोर्ड तैयार हो रहा है।',
      qa: 'स्टेप 3: AI क्वालिटी चेक और इम्पोर्ट जांच चल रही है।',
      ready: 'तैयार! आपका लाइव प्रीव्यू चालू है।',
      gameArch: 'स्टेप 1: 60 FPS गेम इंजन और फ़िज़िक्स सेट हो रही है।',
      gameUi: 'स्टेप 2: गेम स्टेज और स्कोरबोर्ड बन रहा है।',
      gameReady: 'गेम तैयार है! अभी खेलें।',
    },
    rationaleItems: [
      { id: 'guest', title: 'गेस्ट चेकआउट', why: 'अनिवार्य लॉगिन हटाकर कन्वर्ज़न बढ़ाता है।' },
      { id: 'owner', title: 'ओनर एनालिटिक्स', why: 'रेवेन्यू, ऑर्डर और स्टॉक अलर्ट तुरंत दिखते हैं।' },
      { id: 'currency', title: 'मल्टी-करेंसी', why: 'USD सहित वैश्विक मूल्य निर्धारण।' },
      { id: 'sync', title: 'लाइव सिंक', why: '11 भाषाओं और window.endlockDB के साथ।' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS लूप', why: 'स्मूद फ़िज़िक्स और पार्टिकल इफ़ेक्ट्स।' },
      { id: 'audio', title: 'वेब ऑडियो', why: 'बिना बाहरी फ़ाइलों के साउंड इफ़ेक्ट्स।' },
      { id: 'hud', title: 'लाइव HUD', why: 'हाई-स्कोर लोकली सेव होते हैं।' },
      { id: 'guard', title: 'इंटीग्रिटी गार्ड', why: 'जीरो एरर लॉन्च सुनिश्चित करता है।' },
    ],
  },
  ko: {
    bcp47: 'ko-KR',
    langPrefix: 'ko',
    maleLabel: '남성',
    femaleLabel: '여성',
    muteLabel: '음소거',
    speakingLabel: '말하는 중...',
    voiceReadyLabel: '음성 켜짐',
    micSpeakLabel: '말하기',
    micListeningLabel: '듣는 중...',
    micUnsupported: '이 브라우저에서는 음성 입력을 지원하지 않습니다.',
    micDenied: '마이크 권한이 차단되었습니다. 허용 후 핸즈프리로 대화하세요.',
    replayLabel: '다시 듣기',
    stopLabel: '중지',
    promptWriterTitle: 'Endlock AI — 빌드 프롬프트 작성 중',
    promptWriterWriting: '구조화된 프롬프트를 실시간 작성 중...',
    promptWriterComplete: '프롬프트 작성 및 전송 완료',
    whyAddedTitle: 'Endlock AI가 추가한 이유',
    timelineTitle: '실시간 빌드 진행률',
    greetingSpoken: '안녕하세요, 이 여정의 도우미 Endlock AI입니다. 무엇부터 시작할까요?',
    switchConfirmMale: '안녕하세요, 이 여정의 도우미 Endlock AI입니다. 무엇부터 시작할까요?',
    switchConfirmFemale: '안녕하세요, 이 여정의 도우미 Endlock AI입니다. 무엇부터 시작할까요?',
    timelineLabels: {
      prompt: '1. 프롬프트 완성',
      arch: '2. 아키텍처 및 파일',
      ui: '3. UI 및 로직',
      qa: '4. AI QA 검증',
      ready: '5. 실행 준비 완료!',
    },
    narrationStages: {
      promptCrafted: '프롬프트가 완성되었습니다! 비회원 결제, 관리자 분석, 멀티파일 구조를 추가합니다.',
      arch: '1단계: 데이터 아키텍처와 스키마 파일을 설계합니다.',
      ui: '2단계: 고객용 화면과 관리자 대시보드를 생성합니다.',
      qa: '3단계: AI 품질 검사 및 모든 임포트를 검증합니다.',
      ready: '모두 완료되었습니다! 라이브 미리보기를 확인해 보세요.',
      gameArch: '1단계: 60 FPS 게임 엔진, 물리 및 오디오 신스를 설정합니다.',
      gameUi: '2단계: 플레이 가능한 게임 무대, HUD 및 점수판을 생성합니다.',
      gameReady: '게임 준비 완료! 라이브 미리보기에서 바로 플레이하세요.',
    },
    rationaleItems: [
      { id: 'guest', title: '비회원 결제', why: '강제 로그인을 없애 전환율을 높입니다.' },
      { id: 'owner', title: '관리자 분석', why: '매출, 주문, 재고 알림을 즉시 표시합니다.' },
      { id: 'currency', title: '다중 통화', why: 'USD 등 글로벌 가격을 지원합니다.' },
      { id: 'sync', title: '실시간 동기화', why: '20개 언어와 window.endlockDB를 연동합니다.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS 루프', why: '부드러운 물리 엔진과 파티클 효과.' },
      { id: 'audio', title: '웹 오디오', why: '외부 파일 없는 사운드 효과.' },
      { id: 'hud', title: '실시간 HUD', why: '최고 점수를 로컬에 저장합니다.' },
      { id: 'guard', title: '무결성 가드', why: '오류 없는 안정적인 실행을 보장합니다.' },
    ],
  },
  fi: {
    bcp47: 'fi-FI',
    langPrefix: 'fi',
    maleLabel: 'Mies',
    femaleLabel: 'Nainen',
    muteLabel: 'Mykistä',
    speakingLabel: 'Puhuu...',
    voiceReadyLabel: 'Ääni PÄÄLLÄ',
    micSpeakLabel: 'Puhu',
    micListeningLabel: 'Kuuntelee...',
    micUnsupported: 'Äänisyöttö ei ole tuettu tässä selaimessa.',
    micDenied: 'Mikrofonin käyttö estettiin. Salli mikrofoni puhuaksesi vapaasti.',
    replayLabel: 'Toista',
    stopLabel: 'Pysäytä',
    promptWriterTitle: 'Endlock AI — Rakennuskehotteen kirjoitus',
    promptWriterWriting: 'Luodaan jäsenneltyä kehotetta livenä...',
    promptWriterComplete: 'Kehote valmis ja lähetetty',
    whyAddedTitle: 'Miksi Endlock AI lisäsi nämä',
    timelineTitle: 'Reaaliaikainen edistyminen',
    greetingSpoken: 'Hei, olen Endlock AI, apurisi tällä matkalla. Mistä haluat aloittaa?',
    switchConfirmMale: 'Hei, olen Endlock AI, apurisi tällä matkalla. Mistä haluat aloittaa?',
    switchConfirmFemale: 'Hei, olen Endlock AI, apurisi tällä matkalla. Mistä haluat aloittaa?',
    timelineLabels: {
      prompt: '1. Kehote valmis',
      arch: '2. Arkkitehtuuri',
      ui: '3. UI ja logiikka',
      qa: '4. AI QA tarkistus',
      ready: '5. Valmis live-käyttöön!',
    },
    narrationStages: {
      promptCrafted: 'Kehote valmis! Lisätään vieraskassa, omistajan analytiikka ja monitasoinen rakenne.',
      arch: 'Vaihe 1: Suunnitellaan tietorakenne ja skeematiedostot.',
      ui: 'Vaihe 2: Rakennetaan asiakasnäkymä ja hallintapaneeli.',
      qa: 'Vaihe 3: Suoritetaan AI-laatutarkistus ja tuontien vahvistus.',
      ready: 'Kaikki valmista! Live-esikatselu on nyt käytettävissä.',
      gameArch: 'Vaihe 1: Määritetään 60 FPS -pelimoottori, fysiikka ja ääni.',
      gameUi: 'Vaihe 2: Luodaan pelikenttä, HUD ja tulosnäyttö.',
      gameReady: 'Peli valmis! Hyppää esikatseluun ja aloita pelaaminen.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Vieraskassa', why: 'Poistaa pakollisen kirjautumisen ja nostaa konversiota.' },
      { id: 'owner', title: 'Analytiikka', why: 'Näyttää myynnin, tilaukset ja varastohälytykset.' },
      { id: 'currency', title: 'Monivaluutta', why: 'Globaali hinnoittelu USD ja muilla valuutoilla.' },
      { id: 'sync', title: 'Live-synkroni', why: '20 kieltä ja window.endlockDB-tuki.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS silmukka', why: 'Sulava fysiikka ja partikkelitehosteet.' },
      { id: 'audio', title: 'Web Audio', why: 'Äänitehosteet ilman ulkoisia tiedostoja.' },
      { id: 'hud', title: 'Live HUD', why: 'Ennätyspisteet tallennetaan paikallisesti.' },
      { id: 'guard', title: 'Eheystarkistus', why: 'Takaa virheettömän käynnistyksen.' },
    ],
  },
  pl: {
    bcp47: 'pl-PL',
    langPrefix: 'pl',
    maleLabel: 'Mężczyzna',
    femaleLabel: 'Kobieta',
    muteLabel: 'Wycisz',
    speakingLabel: 'Mówię...',
    voiceReadyLabel: 'Głos WŁ.',
    micSpeakLabel: 'Mów',
    micListeningLabel: 'Słucham...',
    micUnsupported: 'Rozpoznawanie mowy nie jest obsługiwane w tej przeglądarce.',
    micDenied: 'Dostęp do mikrofonu zablokowany. Zezwól na mikrofon.',
    replayLabel: 'Powtórz',
    stopLabel: 'Stop',
    promptWriterTitle: 'Endlock AI — Tworzenie promptu',
    promptWriterWriting: 'Pisanie ustrukturyzowanego promptu na żywo...',
    promptWriterComplete: 'Prompt gotowy i wysłany',
    whyAddedTitle: 'Dlaczego Endlock AI dodał te elementy',
    timelineTitle: 'Postęp budowy na żywo',
    greetingSpoken: 'Cześć, jestem Endlock AI, Twój pomocnik w tej podróży. Od czego chcesz zacząć?',
    switchConfirmMale: 'Cześć, jestem Endlock AI, Twój pomocnik w tej podróży. Od czego chcesz zacząć?',
    switchConfirmFemale: 'Cześć, jestem Endlock AI, Twój pomocnik w tej podróży. Od czego chcesz zacząć?',
    timelineLabels: {
      prompt: '1. Prompt gotowy',
      arch: '2. Architektura',
      ui: '3. UI i logika',
      qa: '4. Kontrola AI QA',
      ready: '5. Gotowe na żywo!',
    },
    narrationStages: {
      promptCrafted: 'Prompt gotowy! Dodaję zakupy bez logowania, analitykę właściciela i architekturę wieloplikową.',
      arch: 'Krok 1: Projektuję architekturę danych i pliki schematu.',
      ui: 'Krok 2: Tworzę widok klienta oraz panel właściciela.',
      qa: 'Krok 3: Uruchamiam kontrolę jakości AI i sprawdzam importy.',
      ready: 'Gotowe! Podgląd na żywo jest już dostępny.',
      gameArch: 'Krok 1: Konfiguruję silnik gry 60 FPS, fizykę i dźwięk.',
      gameUi: 'Krok 2: Tworzę scenę gry, HUD i tablicę wyników.',
      gameReady: 'Gra gotowa! Przejdź do podglądu i zacznij grać.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Zakupy gościa', why: 'Brak wymuszonego logowania zwiększa konwersję.' },
      { id: 'owner', title: 'Analityka', why: 'Przychody, zamówienia i alerty magazynowe na żywo.' },
      { id: 'currency', title: 'Wielowalutowość', why: 'Globalne ceny z USD i innymi walutami.' },
      { id: 'sync', title: 'Live Sync', why: '20 języków i window.endlockDB.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: 'Pętla 60 FPS', why: 'Płynna fizyka i efekty cząsteczkowe.' },
      { id: 'audio', title: 'Web Audio', why: 'Efekty dźwiękowe bez plików zewnętrznych.' },
      { id: 'hud', title: 'Live HUD', why: 'Najlepsze wyniki zapisywane lokalnie.' },
      { id: 'guard', title: 'Ochrona spójności', why: 'Gwarantuje uruchomienie bez błędów.' },
    ],
  },
  id: {
    bcp47: 'id-ID',
    langPrefix: 'id',
    maleLabel: 'Pria',
    femaleLabel: 'Wanita',
    muteLabel: 'Bisu',
    speakingLabel: 'Berbicara...',
    voiceReadyLabel: 'Suara AKTIF',
    micSpeakLabel: 'Bicara',
    micListeningLabel: 'Mendengarkan...',
    micUnsupported: 'Input suara tidak didukung di browser ini.',
    micDenied: 'Izin mikrofon diblokir. Izinkan akses mikrofon untuk berbicara bebas.',
    replayLabel: 'Ulangi',
    stopLabel: 'Hentikan',
    promptWriterTitle: 'Endlock AI — Menulis Prompt Build',
    promptWriterWriting: 'Menyusun prompt terstruktur secara langsung...',
    promptWriterComplete: 'Prompt selesai & dikirim',
    whyAddedTitle: 'Mengapa Endlock AI menambahkan ini',
    timelineTitle: 'Progres Build Langsung',
    greetingSpoken: 'Halo, saya Endlock AI, asisten Anda dalam perjalanan ini. Ingin mulai dari mana?',
    switchConfirmMale: 'Halo, saya Endlock AI, asisten Anda dalam perjalanan ini. Ingin mulai dari mana?',
    switchConfirmFemale: 'Halo, saya Endlock AI, asisten Anda dalam perjalanan ini. Ingin mulai dari mana?',
    timelineLabels: {
      prompt: '1. Prompt Siap',
      arch: '2. Arsitektur & File',
      ui: '3. UI & Logika',
      qa: '4. Verifikasi AI QA',
      ready: '5. Siap Live!',
    },
    narrationStages: {
      promptCrafted: 'Prompt selesai! Menambahkan checkout tamu, analitik pemilik, dan struktur multi-file.',
      arch: 'Langkah 1: Merancang arsitektur data dan file skema.',
      ui: 'Langkah 2: Membuat tampilan pelanggan dan dasbor pemilik.',
      qa: 'Langkah 3: Menjalankan pemeriksaan kualitas AI dan semua impor.',
      ready: 'Selesai! Pratinjau langsung siap dijelajahi.',
      gameArch: 'Langkah 1: Menyiapkan mesin game 60 FPS, fisika, dan synth audio.',
      gameUi: 'Langkah 2: Menulis arena game, HUD, dan papan skor.',
      gameReady: 'Game siap! Langsung mainkan di pratinjau langsung.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Checkout Tamu', why: 'Meningkatkan konversi tanpa login wajib.' },
      { id: 'owner', title: 'Analitik Pemilik', why: 'Pantau pendapatan, pesanan, dan stok.' },
      { id: 'currency', title: 'Multi-Mata Uang', why: 'Harga global termasuk USD.' },
      { id: 'sync', title: 'Sinkronisasi Langsung', why: '20 bahasa dengan window.endlockDB.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: 'Loop 60 FPS', why: 'Fisika halus dan efek partikel.' },
      { id: 'audio', title: 'Web Audio', why: 'Efek suara tanpa file eksternal.' },
      { id: 'hud', title: 'HUD Langsung', why: 'Skor tertinggi tersimpan lokal.' },
      { id: 'guard', title: 'Penjaga Integritas', why: 'Memastikan peluncuran bebas error.' },
    ],
  },
  bn: {
    bcp47: 'bn-BD',
    langPrefix: 'bn',
    maleLabel: 'পুরুষ',
    femaleLabel: 'মহিলা',
    muteLabel: 'মিউট',
    speakingLabel: 'বলছি...',
    voiceReadyLabel: 'ভয়েস চালু',
    micSpeakLabel: 'বলুন',
    micListeningLabel: 'শুনছি...',
    micUnsupported: 'এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়।',
    micDenied: 'মাইক্রোফোনের অনুমতি ব্লক করা হয়েছে। কথা বলতে অনুমতি দিন।',
    replayLabel: 'আবার শুনুন',
    stopLabel: 'থামান',
    promptWriterTitle: 'Endlock AI — বিল্ড প্রম্পট লিখছি',
    promptWriterWriting: 'লাইভ স্ট্রাকচার্ড প্রম্পট তৈরি হচ্ছে...',
    promptWriterComplete: 'প্রম্পট তৈরি ও পাঠানো হয়েছে',
    whyAddedTitle: 'Endlock AI কেন এগুলো যোগ করেছে',
    timelineTitle: 'লাইভ বিল্ড অগ্রগতি',
    greetingSpoken: 'হ্যালো, আমি Endlock AI, এই যাত্রায় আপনার সহায়ক। কী দিয়ে শুরু করতে চান?',
    switchConfirmMale: 'হ্যালো, আমি Endlock AI, এই যাত্রায় আপনার সহায়ক। কী দিয়ে শুরু করতে চান?',
    switchConfirmFemale: 'হ্যালো, আমি Endlock AI, এই যাত্রায় আপনার সহায়ক। কী দিয়ে শুরু করতে চান?',
    timelineLabels: {
      prompt: '১. প্রম্পট তৈরি',
      arch: '২. আর্কিটেকচার',
      ui: '৩. UI ও লজিক',
      qa: '৪. AI QA যাচাই',
      ready: '৫. লাইভ প্রস্তুত!',
    },
    narrationStages: {
      promptCrafted: 'প্রম্পট তৈরি! গেস্ট চেকআউট, মালিক অ্যানালিটিক্স ও মাল্টি-ফাইল গঠন যোগ করা হচ্ছে।',
      arch: 'ধাপ ১: ডেটা আর্কিটেকচার এবং স্কিমা ফাইল ডিজাইন করছি।',
      ui: 'ধাপ ২: গ্রাহক ভিউ ও ড্যাশবোর্ড তৈরি করছি।',
      qa: 'ধাপ ৩: AI মান যাচাই এবং ইমপোর্ট পরীক্ষা চলছে।',
      ready: 'সব প্রস্তুত! লাইভ প্রিভিউ এখন দেখার জন্য তৈরি।',
      gameArch: 'ধাপ ১: 60 FPS গেম ইঞ্জিন, ফিজিক্স ও অডিও সিন্থ সেটআপ।',
      gameUi: 'ধাপ ২: খেলার স্টেজ, HUD ও স্কোরবোর্ড তৈরি।',
      gameReady: 'গেম প্রস্তুত! লাইভ প্রিভিউতে খেলা শুরু করুন।',
    },
    rationaleItems: [
      { id: 'guest', title: 'গেস্ট চেকআউট', why: 'লগইন বাধ্যতামূলক না রেখে কনভার্সন বাড়ায়।' },
      { id: 'owner', title: 'অ্যানালিটিক্স', why: 'আয়, অর্ডার ও স্টক অ্যালার্ট তাৎক্ষণিক দেখায়।' },
      { id: 'currency', title: 'মাল্টি-কারেন্সি', why: 'USD সহ বৈশ্বিক মূল্য নির্ধারণ।' },
      { id: 'sync', title: 'লাইভ সিঙ্ক', why: '২০টি ভাষা ও window.endlockDB সমর্থন।' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS লুপ', why: 'মসৃণ ফিজিক্স ও পার্টিকেল ইফেক্ট।' },
      { id: 'audio', title: 'ওয়েব অডিও', why: 'বাহ্যিক ফাইল ছাড়াই সাউন্ড ইফেক্ট।' },
      { id: 'hud', title: 'লাইভ HUD', why: 'হাই-স্কোর লোকালি সেভ থাকে।' },
      { id: 'guard', title: 'ইন্টিগ্রিটি গার্ড', why: 'ত্রুটিহীন চালু নিশ্চিত করে।' },
    ],
  },
  nl: {
    bcp47: 'nl-NL',
    langPrefix: 'nl',
    maleLabel: 'Man',
    femaleLabel: 'Vrouw',
    muteLabel: 'Dempen',
    speakingLabel: 'Spreekt...',
    voiceReadyLabel: 'Stem AAN',
    micSpeakLabel: 'Spreek',
    micListeningLabel: 'Luistert...',
    micUnsupported: 'Spraakinvoer wordt niet ondersteund in deze browser.',
    micDenied: 'Microfoontoegang geweigerd. Sta de microfoon toe om handsfree te praten.',
    replayLabel: 'Opnieuw',
    stopLabel: 'Stop',
    promptWriterTitle: 'Endlock AI — Bouwprompt schrijven',
    promptWriterWriting: 'Gestructureerde prompt wordt live geschreven...',
    promptWriterComplete: 'Prompt klaar en verzonden',
    whyAddedTitle: 'Waarom Endlock AI dit heeft toegevoegd',
    timelineTitle: 'Live bouwvoortgang',
    greetingSpoken: 'Hallo, ik ben Endlock AI, jouw helper op deze reis. Waarmee wil je beginnen?',
    switchConfirmMale: 'Hallo, ik ben Endlock AI, jouw helper op deze reis. Waarmee wil je beginnen?',
    switchConfirmFemale: 'Hallo, ik ben Endlock AI, jouw helper op deze reis. Waarmee wil je beginnen?',
    timelineLabels: {
      prompt: '1. Prompt klaar',
      arch: '2. Architectuur',
      ui: '3. UI & Logica',
      qa: '4. AI QA check',
      ready: '5. Live klaar!',
    },
    narrationStages: {
      promptCrafted: 'Prompt klaar! Ik voeg gastafrekening, dashboardanalyse en modulaire bestanden toe.',
      arch: 'Stap 1: Data-architectuur en schemabestanden ontwerpen.',
      ui: 'Stap 2: Klantweergave en beheerdashboard bouwen.',
      qa: 'Stap 3: AI-kwaliteitscontrole en imports verifiëren.',
      ready: 'Helemaal klaar! Bekijk nu je live voorbeeld.',
      gameArch: 'Stap 1: 60 FPS game-engine, physics en audio instellen.',
      gameUi: 'Stap 2: Speelveld, HUD en scorebord bouwen.',
      gameReady: 'Game klaar! Start direct in het live voorbeeld.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Gastafrekening', why: 'Verhoogt conversie zonder verplichte login.' },
      { id: 'owner', title: 'Analyse', why: 'Direct inzicht in omzet, bestellingen en voorraad.' },
      { id: 'currency', title: 'Meerdere valuta', why: 'Wereldwijde prijzen inclusief USD.' },
      { id: 'sync', title: 'Live sync', why: '20 talen met window.endlockDB.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS loop', why: 'Vloeiende physics en deeltjeseffecten.' },
      { id: 'audio', title: 'Web Audio', why: 'Geluidseffecten zonder externe bestanden.' },
      { id: 'hud', title: 'Live HUD', why: 'Topscores lokaal opgeslagen.' },
      { id: 'guard', title: 'Integriteit', why: 'Zorgt voor een foutloze start.' },
    ],
  },
  ka: {
    bcp47: 'ka-GE',
    langPrefix: 'ka',
    maleLabel: 'კაცი',
    femaleLabel: 'ქალი',
    muteLabel: 'დადუმება',
    speakingLabel: 'საუბრობს...',
    voiceReadyLabel: 'ხმა ჩართულია',
    micSpeakLabel: 'თქვით',
    micListeningLabel: 'გისმენთ...',
    micUnsupported: 'ამ ბრაუზერში ხმოვანი შეყვანა არ არის მხარდაჭერილი.',
    micDenied: 'მიკროფონის წვდომა დაბლოკილია. გთხოვთ, დაუშვათ წვდომა.',
    replayLabel: 'თავიდან',
    stopLabel: 'გაჩერება',
    promptWriterTitle: 'Endlock AI — ბილდის პრომპტის წერა',
    promptWriterWriting: 'სტრუქტურირებული პრომპტი იწერება ლაივში...',
    promptWriterComplete: 'პრომპტი მზადაა და გაგზავნილია',
    whyAddedTitle: 'რატომ დაამატა Endlock AI-მ ეს',
    timelineTitle: 'ლაივ პროგრესი',
    greetingSpoken: 'გამარჯობა, მე ვარ Endlock AI, შენი დამხმარე ამ გზაზე. რით გინდა დაიწყო?',
    switchConfirmMale: 'გამარჯობა, მე ვარ Endlock AI, შენი დამხმარე ამ გზაზე. რით გინდა დაიწყო?',
    switchConfirmFemale: 'გამარჯობა, მე ვარ Endlock AI, შენი დამხმარე ამ გზაზე. რით გინდა დაიწყო?',
    timelineLabels: {
      prompt: '1. პრომპტი მზადაა',
      arch: '2. არქიტექტურა',
      ui: '3. UI და ლოგიკა',
      qa: '4. AI QA შემოწმება',
      ready: '5. მზადაა ლაივში!',
    },
    narrationStages: {
      promptCrafted: 'პრომპტი მზადაა! ვამატებ სტუმრის შეკვეთას, ანალიტიკას და მრავალფაილიან სტრუქტურას.',
      arch: 'ნაბიჯი 1: მონაცემთა არქიტექტურისა და სქემის შექმნა.',
      ui: 'ნაბიჯი 2: მომხმარებლის ინტერფეისისა და დაფის აგება.',
      qa: 'ნაბიჯი 3: AI ხარისხისა და იმპორტების შემოწმება.',
      ready: 'მზადაა! შეგიძლიათ ნახოთ ლაივ გადახედვა.',
      gameArch: 'ნაბიჯი 1: 60 FPS თამაშის ძრავა, ფიზიკა და აუდიო სინთეზი.',
      gameUi: 'ნაბიჯი 2: სათამაშო სცენა, HUD და შედეგები.',
      gameReady: 'თამაში მზადაა! დაიწყეთ თამაში ლაივ გადახედვაში.',
    },
    rationaleItems: [
      { id: 'guest', title: 'სტუმრის შეკვეთა', why: 'ავტორიზაციის გარეშე ზრდის კონვერსიას.' },
      { id: 'owner', title: 'ანალიტიკა', why: 'შემოსავალი, შეკვეთები და მარაგები.' },
      { id: 'currency', title: 'მულტივალუტა', why: 'გლობალური ფასები USD-ის ჩათვლით.' },
      { id: 'sync', title: 'ლაივ სინქი', why: '20 ენა და window.endlockDB.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS ციკლი', why: 'გლუვი ფიზიკა და ეფექტები.' },
      { id: 'audio', title: 'ვებ აუდიო', why: 'ხმოვანი ეფექტები ფაილების გარეშე.' },
      { id: 'hud', title: 'ლაივ HUD', why: 'რეკორდები ინახება ლოკალურად.' },
      { id: 'guard', title: 'მთლიანობის დაცვა', why: 'უზრუნველყოფს უშეცდომო გაშვებას.' },
    ],
  },
  cs: {
    bcp47: 'cs-CZ',
    langPrefix: 'cs',
    maleLabel: 'Muž',
    femaleLabel: 'Žena',
    muteLabel: 'Ztlumit',
    speakingLabel: 'Mluvím...',
    voiceReadyLabel: 'Hlas ZAP.',
    micSpeakLabel: 'Mluvit',
    micListeningLabel: 'Poslouchám...',
    micUnsupported: 'Hlasový vstup není v tomto prohlížeči podporován.',
    micDenied: 'Přístup k mikrofonu je zablokován. Povolte mikrofon.',
    replayLabel: 'Znovu',
    stopLabel: 'Stop',
    promptWriterTitle: 'Endlock AI — Tvorba promptu',
    promptWriterWriting: 'Píšu strukturovaný prompt živě...',
    promptWriterComplete: 'Prompt hotov a odeslán',
    whyAddedTitle: 'Proč Endlock AI přidal tyto prvky',
    timelineTitle: 'Živý průběh stavby',
    greetingSpoken: 'Ahoj, jsem Endlock AI, tvůj pomocník na této cestě. Čím chceš začít?',
    switchConfirmMale: 'Ahoj, jsem Endlock AI, tvůj pomocník na této cestě. Čím chceš začít?',
    switchConfirmFemale: 'Ahoj, jsem Endlock AI, tvůj pomocník na této cestě. Čím chceš začít?',
    timelineLabels: {
      prompt: '1. Prompt hotov',
      arch: '2. Architektura',
      ui: '3. UI a logika',
      qa: '4. Kontrola AI QA',
      ready: '5. Připraveno!',
    },
    narrationStages: {
      promptCrafted: 'Prompt hotov! Přidávám nákup bez registrace, analytiku a vícenásobné soubory.',
      arch: 'Krok 1: Návrh datové architektury a schématu.',
      ui: 'Krok 2: Tvorba zákaznického rozhraní a přehledu.',
      qa: 'Krok 3: Kontrola kvality AI a ověření importů.',
      ready: 'Hotovo! Živý náhled je připraven k vyzkoušení.',
      gameArch: 'Krok 1: Nastavení 60 FPS enginu, fyziky a zvuku.',
      gameUi: 'Krok 2: Tvorba herní scény, HUD a žebříčku.',
      gameReady: 'Hra připravena! Hrajte rovnou v náhledu.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Nákup bez loginu', why: 'Zvyšuje konverzi odstraněním bariér.' },
      { id: 'owner', title: 'Analytika', why: 'Tržby, objednávky a stav skladu živě.' },
      { id: 'currency', title: 'Více měn', why: 'Globální ceny včetně USD.' },
      { id: 'sync', title: 'Živá synchronizace', why: '20 jazyků a window.endlockDB.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS smyčka', why: 'Plynulá fyzika a částicové efekty.' },
      { id: 'audio', title: 'Web Audio', why: 'Zvuky bez externích souborů.' },
      { id: 'hud', title: 'Živé HUD', why: 'Nejlepší skóre uloženo lokálně.' },
      { id: 'guard', title: 'Kontrola integrity', why: 'Zajišťuje spuštění bez chyb.' },
    ],
  },
  hr: {
    bcp47: 'hr-HR',
    langPrefix: 'hr',
    maleLabel: 'Muški',
    femaleLabel: 'Ženski',
    muteLabel: 'Utišaj',
    speakingLabel: 'Govori...',
    voiceReadyLabel: 'Glas UKLJ.',
    micSpeakLabel: 'Govori',
    micListeningLabel: 'Slušam...',
    micUnsupported: 'Glasovni unos nije podržan u ovom pregledniku.',
    micDenied: 'Pristup mikrofonu je blokiran. Dopustite mikrofon za razgovor.',
    replayLabel: 'Ponovi',
    stopLabel: 'Zaustavi',
    promptWriterTitle: 'Endlock AI — Pisanje prompta',
    promptWriterWriting: 'Sastavljam strukturirani prompt uživo...',
    promptWriterComplete: 'Prompt spreman i poslan',
    whyAddedTitle: 'Zašto je Endlock AI ovo dodao',
    timelineTitle: 'Napredak izrade uživo',
    greetingSpoken: 'Bok, ja sam Endlock AI, tvoj pomoćnik na ovom putovanju. Čime želiš početi?',
    switchConfirmMale: 'Bok, ja sam Endlock AI, tvoj pomoćnik na ovom putovanju. Čime želiš početi?',
    switchConfirmFemale: 'Bok, ja sam Endlock AI, tvoj pomoćnik na ovom putovanju. Čime želiš početi?',
    timelineLabels: {
      prompt: '1. Prompt spreman',
      arch: '2. Arhitektura',
      ui: '3. UI i logika',
      qa: '4. AI QA provjera',
      ready: '5. Spremno uživo!',
    },
    narrationStages: {
      promptCrafted: 'Prompt spreman! Dodajem kupnju kao gost, analitiku i modularne datoteke.',
      arch: 'Korak 1: Dizajniram podatkovnu arhitekturu i sheme.',
      ui: 'Korak 2: Izrađujem prikaz za kupce i nadzornu ploču.',
      qa: 'Korak 3: Provjeravam kvalitetu AI i sve uvoze.',
      ready: 'Sve je spremno! Pogledaj pregled uživo.',
      gameArch: 'Korak 1: Postavljam 60 FPS engine, fiziku i zvuk.',
      gameUi: 'Korak 2: Izrađujem scenu igre, HUD i rezultate.',
      gameReady: 'Igra je spremna! Pokreni je u pregledu uživo.',
    },
    rationaleItems: [
      { id: 'guest', title: 'Kupnja kao gost', why: 'Povećava konverziju bez obavezne prijave.' },
      { id: 'owner', title: 'Analitika', why: 'Prihod, narudžbe i upozorenja o zalihama.' },
      { id: 'currency', title: 'Više valuta', why: 'Globalne cijene uključujući USD.' },
      { id: 'sync', title: 'Sinkronizacija', why: '20 jezika i window.endlockDB.' },
    ],
    gameRationaleItems: [
      { id: 'fps', title: '60 FPS petlja', why: 'Glatka fizika i efekti čestica.' },
      { id: 'audio', title: 'Web Audio', why: 'Zvučni efekti bez vanjskih datoteka.' },
      { id: 'hud', title: 'HUD uživo', why: 'Najbolji rezultati spremaju se lokalno.' },
      { id: 'guard', title: 'Zaštita integriteta', why: 'Osigurava pokretanje bez grešaka.' },
    ],
  },
};

export function getVoiceLocalePack(lang: StudioLangCode): VoiceLocalePack {
  return VOICE_PACKS[lang] || VOICE_PACKS.en;
}

const MALE_NAME_HINTS = [
  'male', 'guy', 'daniel', 'david', 'mark', 'george', 'alex', 'fred', 'thomas', 'oliver',
  'arthur', 'matthew', 'christopher', 'andrew', 'brian', 'eric', 'roger', 'ryan', 'stefan',
  'maged', 'tarik', 'hamed', 'shakir', 'fahed', 'naayf', 'majed', 'omar', 'ali', 'youssef',
  'diego', 'jorge', 'pablo', 'henri', 'nicolas', 'antoine', 'paul', 'hans', 'conrad',
  'ahmet', 'tolga', 'yuri', 'dmitry', 'maxim', 'yunxi', 'yunjian', 'kangkang', 'keita',
  'otoya', 'ichiro', 'madhur', 'hemant', 'prabhat', 'asad', 'salman', 'injoon', 'harri',
  'marek', 'ardi', 'pradeep', 'arnaud', 'giorgi', 'antonin', 'srecko', 'google uk english male',
];

const FEMALE_NAME_HINTS = [
  'female', 'aria', 'ava', 'emma', 'jenny', 'sonia', 'samantha', 'karen', 'moira', 'tessa',
  'victoria', 'allison', 'susan', 'zira', 'hazel', 'libby', 'michelle', 'katja', 'amélie',
  'amelie', 'denise', 'celine', 'monica', 'elvira', 'helena', 'paulina', 'laila', 'salma',
  'zariyah', 'mariam', 'hoda', 'fatima', 'amel', 'emel', 'yelda', 'svetlana', 'irina',
  'xiaoxiao', 'xiaoyi', 'ting-ting', 'huihui', 'nanami', 'kyoko', 'haruka', 'ayumi',
  'swara', 'kalpana', 'neerja', 'uzma', 'sunhi', 'noora', 'zofia', 'gadis', 'nabanita',
  'dena', 'eka', 'vlasta', 'gabrijela', 'google uk english female', 'google us english',
];

const NEURAL_QUALITY_HINTS = ['natural', 'neural', 'online', 'premium', 'enhanced', 'siri', 'google'];

export const EDGE_NEURAL_VOICE_MAP: Record<StudioLangCode, { male: string; female: string }> = {
  en: { male: 'en-US-AndrewMultilingualNeural', female: 'en-US-AriaNeural' },
  ar: { male: 'ar-SA-HamedNeural', female: 'ar-SA-ZariyahNeural' },
  fr: { male: 'fr-FR-HenriNeural', female: 'fr-FR-DeniseNeural' },
  es: { male: 'es-ES-AlvaroNeural', female: 'es-ES-ElviraNeural' },
  de: { male: 'de-DE-ConradNeural', female: 'de-DE-KatjaNeural' },
  tr: { male: 'tr-TR-AhmetNeural', female: 'tr-TR-EmelNeural' },
  ur: { male: 'ur-PK-AsadNeural', female: 'ur-PK-UzmaNeural' },
  ru: { male: 'ru-RU-DmitryNeural', female: 'ru-RU-SvetlanaNeural' },
  zh: { male: 'zh-CN-YunxiNeural', female: 'zh-CN-XiaoxiaoNeural' },
  ja: { male: 'ja-JP-KeitaNeural', female: 'ja-JP-NanamiNeural' },
  hi: { male: 'hi-IN-MadhurNeural', female: 'hi-IN-SwaraNeural' },
  ko: { male: 'ko-KR-InJoonNeural', female: 'ko-KR-SunHiNeural' },
  fi: { male: 'fi-FI-HarriNeural', female: 'fi-FI-NooraNeural' },
  pl: { male: 'pl-PL-MarekNeural', female: 'pl-PL-ZofiaNeural' },
  id: { male: 'id-ID-ArdiNeural', female: 'id-ID-GadisNeural' },
  bn: { male: 'bn-BD-PradeepNeural', female: 'bn-BD-NabanitaNeural' },
  nl: { male: 'nl-NL-MaartenNeural', female: 'nl-NL-ColetteNeural' },
  ka: { male: 'ka-GE-GiorgiNeural', female: 'ka-GE-EkaNeural' },
  cs: { male: 'cs-CZ-AntoninNeural', female: 'cs-CZ-VlastaNeural' },
  hr: { male: 'hr-HR-SreckoNeural', female: 'hr-HR-GabrijelaNeural' },
};

export const ELEVEN_LANG_NEURAL_VOICES = {
  en: { bcp47: 'en-US', male: 'en-US-AndrewMultilingualNeural', female: 'en-US-AriaNeural' },
  ar: { bcp47: 'ar-SA', male: 'ar-SA-HamedNeural', female: 'ar-SA-ZariyahNeural' },
  es: { bcp47: 'es-ES', male: 'es-ES-AlvaroNeural', female: 'es-ES-ElviraNeural' },
  fr: { bcp47: 'fr-FR', male: 'fr-FR-HenriNeural', female: 'fr-FR-DeniseNeural' },
  de: { bcp47: 'de-DE', male: 'de-DE-ConradNeural', female: 'de-DE-KatjaNeural' },
  ru: { bcp47: 'ru-RU', male: 'ru-RU-DmitryNeural', female: 'ru-RU-SvetlanaNeural' },
  nl: { bcp47: 'nl-NL', male: 'nl-NL-MaartenNeural', female: 'nl-NL-ColetteNeural' },
  zh: { bcp47: 'zh-CN', male: 'zh-CN-YunxiNeural', female: 'zh-CN-XiaoxiaoNeural' },
  ja: { bcp47: 'ja-JP', male: 'ja-JP-KeitaNeural', female: 'ja-JP-NanamiNeural' },
  pt: { bcp47: 'pt-BR', male: 'pt-BR-AntonioNeural', female: 'pt-BR-FranciscaNeural' },
  it: { bcp47: 'it-IT', male: 'it-IT-DiegoNeural', female: 'it-IT-ElsaNeural' },
} as const;

const EDGE_TTS_ENDPOINT = '/api/tts';
const clientMp3Cache = new Map<string, string>();
const MAX_CLIENT_MP3_CACHE = 40;

type StateListener = (state: VoiceStateSnapshot) => void;
const listeners = new Set<StateListener>();

interface QueuedSpeechTask {
  text: string;
  lang: StudioLangCode;
  mode: 'male' | 'female';
  sessionId: number;
}

let currentMode: VoiceGenderMode = loadSavedVoiceMode();
let currentSpeaking = false;
let currentVoiceName: string | null = null;
let speakSessionId = 0;
let activeAudioEl: HTMLAudioElement | null = null;
let activeAbortController: AbortController | null = null;
let isDrainingQueue = false;
const speechQueue: QueuedSpeechTask[] = [];

function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as Record<string, unknown>;
  return typeof win.SpeechRecognition === 'function' || typeof win.webkitSpeechRecognition === 'function';
}

/**
 * Shared system instructions for Endlock AI voice & chat replies.
 * Ensures crisp, warm, natural 1–2 sentence responses on greetings/quick turns
 * with zero robotic rambling or excuses about missing web links.
 */
export const ENDLOCK_AI_VOICE_SYSTEM_INSTRUCTIONS = [
  'You are Endlock AI, a warm, sharp, natural voice Co-Architect inside Endlock Studio.',
  'Reply warmly and directly in 1–2 short, natural sentences on casual greetings (like "Hello", "Ok", "Thanks", "مرحبا") or quick questions.',
  'Never overthink, never write long monologues or bullet walls for simple turns, and never mention missing, broken, or unavailable web links.',
  'Speak like a real helpful partner ready to build right away.',
].join('\n');

export interface MicAudioLevelMonitorHandle {
  stop: () => void;
}

/**
 * Opens an audio input stream via navigator.mediaDevices.getUserMedia({ audio: true })
 * and emits normalized RMS input levels (0..1) for live waveform meters.
 * Fails gracefully to null if audio APIs are blocked or unavailable.
 */
export function startMicAudioLevelMonitor(
  onLevel: (level: number) => void
): MicAudioLevelMonitorHandle | null {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return null;
  if (!navigator.mediaDevices?.getUserMedia) return null;

  let stopped = false;
  let rafId: number | null = null;
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;

  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const AudioCtxCtor = win.AudioContext || win.webkitAudioContext;
  if (!AudioCtxCtor) return null;

  void navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((mediaStream) => {
      if (stopped) {
        mediaStream.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = mediaStream;
      try {
        const ctx = new AudioCtxCtor();
        audioCtx = ctx;
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        const source = ctx.createMediaStreamSource(mediaStream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.7;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (stopped) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            sum += data[i];
          }
          const avg = data.length > 0 ? sum / data.length : 0;
          const normalized = Math.min(1, Math.max(0, avg / 95));
          onLevel(normalized);
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      } catch {
        // Analyser unavailable — keep mic stream cleanup safe
        mediaStream.getTracks().forEach((track) => track.stop());
        stream = null;
        onLevel(0);
      }
    })
    .catch(() => {
      onLevel(0);
    });

  return {
    stop: () => {
      stopped = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (stream) {
        try {
          stream.getTracks().forEach((track) => track.stop());
        } catch {
          // ignore track cleanup error
        }
        stream = null;
      }
      if (audioCtx) {
        try {
          void audioCtx.close().catch(() => {});
        } catch {
          // ignore close error
        }
        audioCtx = null;
      }
      onLevel(0);
    },
  };
}

export async function requestMicrophonePermission(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return isSpeechRecognitionSupported();
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    try {
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      // ignore track cleanup error
    }
    return true;
  } catch {
    return false;
  }
}

export function loadSavedVoiceMode(): VoiceGenderMode {
  if (typeof window === 'undefined') return 'female';
  try {
    const saved = localStorage.getItem(VOICE_MODE_STORAGE_KEY);
    if (saved === 'male' || saved === 'female' || saved === 'mute') {
      return saved;
    }
  } catch {
    // ignore storage restrictions
  }
  return 'female';
}

export function getVoiceMode(): VoiceGenderMode {
  return currentMode;
}

export function getVoiceStateSnapshot(): VoiceStateSnapshot {
  return {
    isSpeaking: currentSpeaking,
    activeVoiceName: currentVoiceName,
    mode: currentMode,
    supported: isSpeechSynthesisSupported(),
    recognitionSupported: isSpeechRecognitionSupported(),
  };
}

function emitVoiceState(): void {
  const snap = getVoiceStateSnapshot();
  listeners.forEach((cb) => {
    try {
      cb(snap);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeVoiceState(cb: StateListener): () => void {
  listeners.add(cb);
  cb(getVoiceStateSnapshot());
  return () => {
    listeners.delete(cb);
  };
}

export function setVoiceMode(mode: VoiceGenderMode): void {
  currentMode = mode;
  try {
    localStorage.setItem(VOICE_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore
  }
  if (mode === 'mute') {
    stopSpeaking();
  } else {
    emitVoiceState();
  }
}

function scoreVoice(voice: SpeechSynthesisVoice, lang: StudioLangCode, gender: 'male' | 'female'): number {
  const pack = getVoiceLocalePack(lang);
  const vLang = (voice.lang || '').toLowerCase();
  const vName = (voice.name || '').toLowerCase();
  let score = 0;

  if (vLang === pack.bcp47.toLowerCase()) score += 45;
  else if (vLang.startsWith(pack.langPrefix)) score += 32;
  else if (lang === 'ur' && vLang.startsWith('hi')) score += 12;
  else if (vLang.startsWith('en')) score -= 18;
  else score -= 40;

  for (const hint of NEURAL_QUALITY_HINTS) {
    if (vName.includes(hint)) score += 12;
  }

  const wantedHints = gender === 'male' ? MALE_NAME_HINTS : FEMALE_NAME_HINTS;
  const otherHints = gender === 'male' ? FEMALE_NAME_HINTS : MALE_NAME_HINTS;

  let matchedWanted = false;
  for (const h of wantedHints) {
    if (vName.includes(h)) {
      score += 36;
      matchedWanted = true;
      break;
    }
  }
  if (!matchedWanted) {
    for (const h of otherHints) {
      if (vName.includes(h)) {
        score -= 22;
        break;
      }
    }
  }

  if (voice.localService) score += 2;
  return score;
}

export function pickBestVoiceForLanguage(
  lang: StudioLangCode,
  gender: 'male' | 'female'
): { voice: SpeechSynthesisVoice | null; exactGenderMatch: boolean } {
  if (!isSpeechSynthesisSupported()) return { voice: null, exactGenderMatch: false };
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return { voice: null, exactGenderMatch: false };

  const pack = getVoiceLocalePack(lang);
  const langMatches = voices.filter((v) => (v.lang || '').toLowerCase().startsWith(pack.langPrefix));
  const pool = langMatches.length > 0 ? langMatches : voices;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -9999;

  for (const v of pool) {
    const s = scoreVoice(v, lang, gender);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }

  if (!best) return { voice: null, exactGenderMatch: false };
  const lower = (best.name || '').toLowerCase();
  const hints = gender === 'male' ? MALE_NAME_HINTS : FEMALE_NAME_HINTS;
  const exactGenderMatch = hints.some((h) => lower.includes(h));
  return { voice: best, exactGenderMatch };
}

export function stripMarkdownForSpeech(raw: string): string {
  return String(raw || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/[•▪▸◆✨🧠⚡🎙️👨👩🔇🚀🎉🔧🧪]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSpeechChunks(text: string, maxLen = 190): string[] {
  const clean = stripMarkdownForSpeech(text);
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.match(/[^.!?؟。！？\n]+[.!?؟。！？]?/g) || [clean];
  const chunks: string[] = [];
  let buffer = '';

  for (const s of sentences) {
    const part = s.trim();
    if (!part) continue;
    if ((buffer + ' ' + part).trim().length <= maxLen) {
      buffer = (buffer + ' ' + part).trim();
    } else {
      if (buffer) chunks.push(buffer);
      if (part.length <= maxLen) {
        buffer = part;
      } else {
        const words = part.split(/\s+/);
        let wordBuf = '';
        for (const w of words) {
          if ((wordBuf + ' ' + w).trim().length <= maxLen) {
            wordBuf = (wordBuf + ' ' + w).trim();
          } else {
            if (wordBuf) chunks.push(wordBuf);
            wordBuf = w;
          }
        }
        buffer = wordBuf;
      }
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

export function stopSpeaking(): void {
  speakSessionId += 1;
  speechQueue.length = 0;
  isDrainingQueue = false;
  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // ignore
    }
    activeAbortController = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
      activeAudioEl.src = '';
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  currentSpeaking = false;
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  emitVoiceState();
}

function storeClientMp3Cache(key: string, objectUrl: string): void {
  if (clientMp3Cache.size >= MAX_CLIENT_MP3_CACHE) {
    const oldestKey = clientMp3Cache.keys().next().value;
    if (oldestKey) {
      const oldUrl = clientMp3Cache.get(oldestKey);
      clientMp3Cache.delete(oldestKey);
      if (oldUrl) {
        try {
          URL.revokeObjectURL(oldUrl);
        } catch {
          // ignore
        }
      }
    }
  }
  clientMp3Cache.set(key, objectUrl);
}

async function fetchEdgeNeuralAudioUrl(
  text: string,
  lang: StudioLangCode,
  gender: 'male' | 'female',
  sessionId: number
): Promise<{ url: string; voiceName: string } | null> {
  const voiceName = EDGE_NEURAL_VOICE_MAP[lang]?.[gender] || EDGE_NEURAL_VOICE_MAP.en[gender];
  const cacheKey = `${voiceName}|${text}`;
  const cached = clientMp3Cache.get(cacheKey);
  if (cached) {
    return { url: cached, voiceName };
  }

  const controller = new AbortController();
  activeAbortController = controller;
  const timeoutId = window.setTimeout(() => controller.abort(), 9500);

  const speechSpeed = getStudioPreferences().speechSpeed || 1.0;

  try {
    const res = await fetch(EDGE_TTS_ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, gender, lang, rate: speechSpeed }),
    });
    if (sessionId !== speakSessionId) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok || !ct.includes('audio/')) {
      return null;
    }
    const blob = await res.blob();
    if (sessionId !== speakSessionId || blob.size < 128) return null;
    const objectUrl = URL.createObjectURL(blob);
    storeClientMp3Cache(cacheKey, objectUrl);
    const serverVoice = res.headers.get('x-endlock-voice') || voiceName;
    return { url: objectUrl, voiceName: serverVoice };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeoutId);
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
  }
}

function playAudioUrl(url: string, sessionId: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (sessionId !== speakSessionId || typeof Audio === 'undefined') {
      resolve(false);
      return;
    }
    try {
      const audio = new Audio(url);
      audio.playbackRate = getStudioPreferences().speechSpeed || 1.0;
      activeAudioEl = audio;
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        if (activeAudioEl === audio) activeAudioEl = null;
        resolve(ok);
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => finish(false));
      }
    } catch {
      resolve(false);
    }
  });
}

function playBrowserFallbackAsync(
  text: string,
  lang: StudioLangCode,
  mode: 'male' | 'female',
  sessionId: number
): Promise<void> {
  return new Promise<void>((resolve) => {
    try {
      if (sessionId !== speakSessionId || !isSpeechSynthesisSupported()) {
        resolve();
        return;
      }
      const chunks = splitSpeechChunks(text);
      if (chunks.length === 0) {
        resolve();
        return;
      }
      const pack = getVoiceLocalePack(lang);
      const { voice, exactGenderMatch } = pickBestVoiceForLanguage(lang, mode);
      const calibratedRate = getStudioPreferences().speechSpeed || 1.0;
      const calibratedPitch =
        mode === 'male'
          ? exactGenderMatch ? 0.94 : 0.78
          : exactGenderMatch ? 1.04 : 1.15;

      currentVoiceName = voice
        ? `${voice.name} (local)`
        : `${mode === 'male' ? 'Male' : 'Female'} (${pack.bcp47})`;
      emitVoiceState();

      let idx = 0;
      const speakNext = () => {
        if (sessionId !== speakSessionId) {
          resolve();
          return;
        }
        if (idx >= chunks.length) {
          resolve();
          return;
        }
        try {
          const utterance = new SpeechSynthesisUtterance(chunks[idx]);
          utterance.lang = voice?.lang || pack.bcp47;
          if (voice) utterance.voice = voice;
          utterance.rate = calibratedRate;
          utterance.pitch = calibratedPitch;
          utterance.volume = 1;
          utterance.onend = () => {
            idx += 1;
            if (idx < chunks.length) {
              window.setTimeout(speakNext, 40);
            } else {
              resolve();
            }
          };
          utterance.onerror = () => resolve();
          window.speechSynthesis.speak(utterance);
        } catch {
          resolve();
        }
      };

      const existingVoices = window.speechSynthesis.getVoices();
      if (existingVoices.length === 0) {
        const onReady = () => {
          window.speechSynthesis.removeEventListener?.('voiceschanged', onReady);
          speakNext();
        };
        window.speechSynthesis.addEventListener?.('voiceschanged', onReady);
        window.setTimeout(() => {
          window.speechSynthesis.removeEventListener?.('voiceschanged', onReady);
          if (sessionId === speakSessionId && idx === 0) speakNext();
        }, 160);
        return;
      }

      speakNext();
    } catch {
      resolve();
    }
  });
}

async function drainSpeechQueue(): Promise<void> {
  if (isDrainingQueue) return;
  isDrainingQueue = true;

  try {
    while (speechQueue.length > 0) {
      const task = speechQueue.shift();
      if (!task || task.sessionId !== speakSessionId) continue;

      const cleanText = stripMarkdownForSpeech(task.text).slice(0, 1200);
      if (!cleanText) continue;

      const expectedVoice = EDGE_NEURAL_VOICE_MAP[task.lang]?.[task.mode] || EDGE_NEURAL_VOICE_MAP.en[task.mode];
      currentVoiceName = expectedVoice;
      currentSpeaking = true;
      emitVoiceState();

      // 1) Primary: Ultra-realistic Microsoft Edge Neural TTS via Cloudflare /api/tts
      const edgeAudio = await fetchEdgeNeuralAudioUrl(cleanText, task.lang, task.mode, task.sessionId);
      if (task.sessionId !== speakSessionId) continue;

      if (edgeAudio) {
        currentVoiceName = edgeAudio.voiceName;
        emitVoiceState();
        const played = await playAudioUrl(edgeAudio.url, task.sessionId);
        if (played || task.sessionId !== speakSessionId) continue;
      }

      // 2) Graceful automatic fallback: gender-filtered browser speechSynthesis (zero console errors)
      await playBrowserFallbackAsync(cleanText, task.lang, task.mode, task.sessionId);
    }
  } catch {
    // autoplay or audio decode rejection must never crash UI
  } finally {
    isDrainingQueue = false;
    if (speechQueue.length === 0) {
      currentSpeaking = false;
      emitVoiceState();
    }
  }
}

export function speakWithArchitectVoice(params: {
  text: string;
  lang: StudioLangCode;
  modeOverride?: VoiceGenderMode;
  interrupt?: boolean;
}): void {
  try {
    const mode = params.modeOverride ?? currentMode;
    if (mode === 'mute') return;
    const clean = stripMarkdownForSpeech(params.text);
    if (!clean) return;

    const shouldInterrupt = params.interrupt !== false;
    if (shouldInterrupt) {
      stopSpeaking();
    }

    const activeSession = speakSessionId;
    speechQueue.push({
      text: clean,
      lang: params.lang,
      mode,
      sessionId: activeSession,
    });
    void drainSpeechQueue().catch(() => {
      // ignore autoplay block errors
    });
  } catch {
    // ignore speech errors
  }
}

export interface SpeechRecognitionHandle {
  stop: () => void;
}

interface MinimalSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface MinimalSpeechRecognitionError {
  error?: string;
}

interface MinimalSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives?: number;
  onresult: ((ev: MinimalSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: MinimalSpeechRecognitionError) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function startSpeechRecognitionSession(params: {
  lang: StudioLangCode;
  onTranscript: (text: string, isFinal: boolean) => void;
  onEnd: () => void;
  onError: (message: string) => void;
  onAudioLevel?: (level: number) => void;
}): SpeechRecognitionHandle | null {
  const pack = getVoiceLocalePack(params.lang);
  if (!isSpeechRecognitionSupported()) {
    params.onError(pack.micUnsupported);
    return null;
  }

  const win = window as unknown as {
    SpeechRecognition?: new () => MinimalSpeechRecognition;
    webkitSpeechRecognition?: new () => MinimalSpeechRecognition;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) {
    params.onError(pack.micUnsupported);
    return null;
  }

  let pulseTimer: number | null = null;
  const stopPulse = () => {
    if (pulseTimer !== null) {
      window.clearInterval(pulseTimer);
      pulseTimer = null;
    }
    params.onAudioLevel?.(0);
  };
  try {
    // Pause TTS while user speaks so microphone doesn't capture the AI voice
    stopSpeaking();
    const recognition = new Ctor();
    recognition.lang = params.lang === 'ar' ? 'ar-SA' : pack.bcp47;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    // Do NOT hold a separate getUserMedia stream open alongside SpeechRecognition
    // (that locks the hardware microphone on Chrome/Edge/Safari/Android).
    if (params.onAudioLevel) {
      params.onAudioLevel(0.28);
      pulseTimer = window.setInterval(() => {
        params.onAudioLevel?.(0.22 + Math.random() * 0.25);
      }, 280);
    }

    recognition.onresult = (event) => {
      let combined = '';
      let isFinal = false;
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res && res[0]?.transcript) {
          combined += res[0].transcript;
        }
        if (res?.isFinal) isFinal = true;
      }
      if (combined.trim()) {
        params.onAudioLevel?.(0.85);
        params.onTranscript(combined.trim(), isFinal);
      }
    };

    recognition.onerror = (ev) => {
      const code = ev?.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
        stopPulse();
        params.onError(code === 'audio-capture' ? pack.micUnsupported : pack.micDenied);
      } else if (code !== 'aborted' && code !== 'no-speech') {
        stopPulse();
        params.onError(pack.micUnsupported);
      }
    };

    recognition.onend = () => {
      stopPulse();
      params.onEnd();
    };

    recognition.start();
    return {
      stop: () => {
        stopPulse();
        try {
          recognition.stop();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    stopPulse();
    params.onError(pack.micUnsupported);
    return null;
  }
}

export interface MicHearingLabels {
  hearingYou: string;
  micMuted: string;
  pausedSpeaking: string;
  livePlaceholder: string;
}

const MIC_LABELS: Record<StudioLangCode, MicHearingLabels> = {
  en: {
    hearingYou: 'Hearing',
    micMuted: 'Mic Muted',
    pausedSpeaking: 'Paused while AI speaks',
    livePlaceholder: 'Speak naturally — your words appear live and auto-send...',
  },
  ar: {
    hearingYou: 'أسمعك الآن',
    micMuted: 'الميكروفون مكتوم',
    pausedSpeaking: 'متوقف مؤقتاً أثناء حديث الذكاء',
    livePlaceholder: 'تحدث بحرية — ستظهر كلماتك مباشرة وتُرسل تلقائياً...',
  },
  fr: {
    hearingYou: 'À l’écoute',
    micMuted: 'Micro coupé',
    pausedSpeaking: 'En pause pendant la réponse',
    livePlaceholder: 'Parlez naturellement — vos mots s’affichent en direct...',
  },
  es: {
    hearingYou: 'Escuchándote',
    micMuted: 'Micrófono silenciado',
    pausedSpeaking: 'En pausa mientras habla la IA',
    livePlaceholder: 'Habla con naturalidad — tus palabras aparecen en vivo...',
  },
  de: {
    hearingYou: 'Hört dir zu',
    micMuted: 'Mikro stumm',
    pausedSpeaking: 'Pausiert während KI spricht',
    livePlaceholder: 'Sprich einfach — deine Worte erscheinen live...',
  },
  tr: {
    hearingYou: 'Seni Dinliyorum',
    micMuted: 'Mikrofon Kapalı',
    pausedSpeaking: 'Yapay zeka konuşurken duraklatıldı',
    livePlaceholder: 'Doğal konuşun — sözleriniz anlık görünür ve gönderilir...',
  },
  ur: {
    hearingYou: 'آپ کی سن رہا ہوں',
    micMuted: 'مائیک خاموش',
    pausedSpeaking: 'AI بولتے وقت رکا ہوا ہے',
    livePlaceholder: 'قدرتی طور پر بولیں — آپ کے الفاظ فوراً ظاہر ہوں گے...',
  },
  ru: {
    hearingYou: 'Слушаю вас',
    micMuted: 'Микрофон выкл.',
    pausedSpeaking: 'Пауза во время речи ИИ',
    livePlaceholder: 'Говорите свободно — текст появляется в реальном времени...',
  },
  zh: {
    hearingYou: '正在听你说',
    micMuted: '麦克风已静音',
    pausedSpeaking: 'AI 播报时暂停收音',
    livePlaceholder: '自然说话 —— 文字将实时显示并自动发送...',
  },
  ja: {
    hearingYou: '聞き取り中',
    micMuted: 'マイク消音',
    pausedSpeaking: 'AI発話中は一時停止中',
    livePlaceholder: '自然に話してください — リアルタイムで表示・送信されます...',
  },
  hi: {
    hearingYou: 'आपको सुन रहा हूँ',
    micMuted: 'माइक म्यूट',
    pausedSpeaking: 'AI के बोलते समय रुका हुआ',
    livePlaceholder: 'स्वाभाविक रूप से बोलें — आपके शब्द लाइव दिखेंगे...',
  },
  ko: {
    hearingYou: '듣고 있습니다',
    micMuted: '마이크 음소거',
    pausedSpeaking: 'AI가 말하는 동안 일시중지됨',
    livePlaceholder: '편하게 말씀하세요 — 텍스트가 실시간으로 표시되고 전송됩니다...',
  },
  fi: {
    hearingYou: 'Kuuntelen sinua',
    micMuted: 'Mikrofoni mykistetty',
    pausedSpeaking: 'Keskeytetty AI:n puhuessa',
    livePlaceholder: 'Puhu luonnollisesti — sanasi näkyvät livenä ja lähetetään...',
  },
  pl: {
    hearingYou: 'Słucham Cię',
    micMuted: 'Mikrofon wyciszony',
    pausedSpeaking: 'Wstrzymano, gdy AI mówi',
    livePlaceholder: 'Mów naturalnie — Twoje słowa pojawiają się na żywo...',
  },
  id: {
    hearingYou: 'Mendengarkan Anda',
    micMuted: 'Mikrofon bisu',
    pausedSpeaking: 'Dijeda saat AI berbicara',
    livePlaceholder: 'Bicara santai — kata Anda tampil langsung dan terkirim...',
  },
  bn: {
    hearingYou: 'আপনাকে শুনছি',
    micMuted: 'মাইক মিউট',
    pausedSpeaking: 'AI বলার সময় বিরতি',
    livePlaceholder: 'স্বাভাবিকভাবে বলুন — আপনার কথা লাইভ দেখা যাবে...',
  },
  nl: {
    hearingYou: 'Ik luister naar je',
    micMuted: 'Microfoon gedempt',
    pausedSpeaking: 'Gepauzeerd terwijl AI spreekt',
    livePlaceholder: 'Spreek vrijuit — je woorden verschijnen live en worden verzonden...',
  },
  ka: {
    hearingYou: 'გისმენთ',
    micMuted: 'მიკროფონი გამორთულია',
    pausedSpeaking: 'შეჩერებულია AI-ს საუბრისას',
    livePlaceholder: 'ისაუბრეთ თავისუფლად — სიტყვები ლაივში გამოჩნდება...',
  },
  cs: {
    hearingYou: 'Poslouchám tě',
    micMuted: 'Mikrofon ztlumen',
    pausedSpeaking: 'Pozastaveno během řeči AI',
    livePlaceholder: 'Mluvte přirozeně — vaše slova se objeví živě...',
  },
  hr: {
    hearingYou: 'Slušam te',
    micMuted: 'Mikrofon utišan',
    pausedSpeaking: 'Pauzirano dok AI govori',
    livePlaceholder: 'Govori prirodno — tvoje riječi prikazuju se uživo...',
  },
};

export function getMicStatusLabels(lang: StudioLangCode): MicHearingLabels {
  return MIC_LABELS[lang] || MIC_LABELS.en;
}

export interface ContinuousMicHandle {
  stop: () => void;
  setPaused: (paused: boolean) => void;
}

export function startContinuousMicHearing(params: {
  lang: StudioLangCode;
  onInterim: (text: string) => void;
  onFinalSentence: (sentence: string) => void;
  onError: (message: string) => void;
  onActiveChange?: (active: boolean) => void;
  onAudioLevel?: (level: number) => void;
}): ContinuousMicHandle | null {
  const pack = getVoiceLocalePack(params.lang);
  if (!isSpeechRecognitionSupported()) {
    params.onError(pack.micUnsupported);
    return null;
  }

  const win = window as unknown as {
    SpeechRecognition?: new () => MinimalSpeechRecognition;
    webkitSpeechRecognition?: new () => MinimalSpeechRecognition;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) {
    params.onError(pack.micUnsupported);
    return null;
  }

  let stopped = false;
  let paused = false;
  let recognition: MinimalSpeechRecognition | null = null;
  let levelMonitor: MicAudioLevelMonitorHandle | null = null;
  let restartTimer: number | null = null;
  let finalizeTimer: number | null = null;
  let pendingFinalBuffer = '';
  let consecutiveStartErrors = 0;

  let pulseTimer: number | null = null;

  const stopLevelMonitor = () => {
    if (pulseTimer !== null) {
      window.clearInterval(pulseTimer);
      pulseTimer = null;
    }
    params.onAudioLevel?.(0);
  };

  const ensureLevelMonitor = () => {
    if (!params.onAudioLevel || stopped || paused || pulseTimer !== null) return;
    params.onAudioLevel(0.25);
    pulseTimer = window.setInterval(() => {
      if (stopped || paused) return;
      params.onAudioLevel?.(0.2 + Math.random() * 0.25);
    }, 320);
  };

  const clearTimers = () => {
    if (restartTimer !== null) {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
    if (finalizeTimer !== null) {
      window.clearTimeout(finalizeTimer);
      finalizeTimer = null;
    }
  };

  const flushFinal = () => {
    if (finalizeTimer !== null) {
      window.clearTimeout(finalizeTimer);
      finalizeTimer = null;
    }
    const text = pendingFinalBuffer.trim();
    pendingFinalBuffer = '';
    if (text && !stopped && !paused) {
      params.onInterim('');
      params.onFinalSentence(text);
    }
  };

  const destroyInstance = () => {
    if (recognition) {
      const inst = recognition;
      recognition = null;
      inst.onresult = null;
      inst.onerror = null;
      inst.onend = null;
      try {
        inst.stop();
      } catch {
        // ignore
      }
    }
  };

  const startInstance = () => {
    if (stopped || paused || recognition) return;
    try {
      const inst = new Ctor();
      inst.lang = params.lang === 'ar' ? 'ar-SA' : pack.bcp47;
      inst.continuous = true;
      inst.interimResults = true;
      inst.maxAlternatives = 1;

      inst.onresult = (event) => {
        if (stopped || paused) return;
        consecutiveStartErrors = 0;
        let interim = '';
        let newlyFinal = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const chunk = res?.[0]?.transcript || '';
          if (!chunk) continue;
          if (res.isFinal) newlyFinal += chunk;
          else interim += chunk;
        }
        if (newlyFinal) {
          pendingFinalBuffer = `${pendingFinalBuffer} ${newlyFinal}`.trim();
        }
        const liveDisplay = `${pendingFinalBuffer} ${interim}`.trim();
        if (liveDisplay) {
          params.onInterim(liveDisplay);
        }
        if (pendingFinalBuffer) {
          if (finalizeTimer !== null) window.clearTimeout(finalizeTimer);
          finalizeTimer = window.setTimeout(flushFinal, 850);
        }
      };

      inst.onerror = (ev) => {
        const code = ev?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
          stopped = true;
          clearTimers();
          destroyInstance();
          stopLevelMonitor();
          params.onActiveChange?.(false);
          params.onError(code === 'audio-capture' ? pack.micUnsupported : pack.micDenied);
        } else if (code !== 'no-speech' && code !== 'aborted') {
          consecutiveStartErrors += 1;
        }
      };

      inst.onend = () => {
        recognition = null;
        if (!stopped && !paused) {
          if (consecutiveStartErrors >= 5) {
            stopped = true;
            clearTimers();
            stopLevelMonitor();
            params.onActiveChange?.(false);
            params.onError(pack.micUnsupported);
            return;
          }
          params.onActiveChange?.(true);
          const delay = consecutiveStartErrors > 0 ? 450 : 160;
          restartTimer = window.setTimeout(() => startInstance(), delay);
        } else {
          stopLevelMonitor();
          params.onActiveChange?.(false);
        }
      };

      recognition = inst;
      inst.start();
      ensureLevelMonitor();
      params.onActiveChange?.(true);
    } catch {
      recognition = null;
      consecutiveStartErrors += 1;
      if (consecutiveStartErrors >= 4) {
        stopped = true;
        stopLevelMonitor();
        params.onActiveChange?.(false);
        params.onError(pack.micUnsupported);
      } else if (!stopped && !paused) {
        restartTimer = window.setTimeout(() => startInstance(), 320);
      } else {
        params.onActiveChange?.(false);
      }
    }
  };

  startInstance();

  return {
    stop: () => {
      stopped = true;
      pendingFinalBuffer = '';
      clearTimers();
      destroyInstance();
      stopLevelMonitor();
      params.onInterim('');
      params.onActiveChange?.(false);
    },
    setPaused: (nextPaused: boolean) => {
      if (stopped || paused === nextPaused) return;
      paused = nextPaused;
      if (paused) {
        pendingFinalBuffer = '';
        clearTimers();
        destroyInstance();
        stopLevelMonitor();
        params.onInterim('');
        params.onActiveChange?.(false);
      } else {
        // Short acoustic guard delay so tail speaker echo dissipates before listening resumes
        restartTimer = window.setTimeout(() => startInstance(), 280);
      }
    },
  };
}

const STOP_PHRASES_EXACT = new Set([
  'stop',
  'stop talking',
  'stop speaking',
  'quiet',
  'be quiet',
  'hush',
  'silence',
  'mute',
  'pause',
  'توقف',
  'توقف عن الكلام',
  'اسكت',
  'اصمت',
  'هدوء',
  'كفى',
  'وقف',
  'dur',
  'sus',
  'sessiz',
  'sessiz ol',
  'konusma',
  'konuşma',
  'رک جاؤ',
  'چپ',
  'خاموش',
]);

/**
 * Detects if a spoken or typed voice command is asking Endlock AI to stop talking immediately.
 * Strict matching prevents false triggers inside normal build prompts like "add a stopwatch".
 */
export function isVoiceStopCommand(rawText: string): boolean {
  const cleaned = String(rawText || '')
    .toLowerCase()
    .replace(/[.,!?؟،؛:"'()[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;
  if (STOP_PHRASES_EXACT.has(cleaned)) return true;
  if (cleaned.length <= 24) {
    if (/\b(stop talking|stop speaking|be quiet|quiet please|shut up)\b/.test(cleaned)) {
      return true;
    }
    if (/(?:^|\s)(توقف|اسكت|اصمت|dur|sus)(?:\s|$)/.test(cleaned) && cleaned.split(' ').length <= 3) {
      return true;
    }
  }
  return false;
}

export function getStopTalkingLabel(lang: StudioLangCode): string {
  if (lang === 'ar') return 'إيقاف الكلام';
  if (lang === 'ur') return 'بولنا بند کریں';
  if (lang === 'tr') return 'Konuşmayı Durdur';
  if (lang === 'fr') return 'Arrêter de parler';
  if (lang === 'es') return 'Dejar de hablar';
  if (lang === 'de') return 'Sprechen stoppen';
  if (lang === 'ru') return 'Остановить речь';
  if (lang === 'zh') return '停止播报';
  if (lang === 'ja') return '発話を停止';
  if (lang === 'hi') return 'बोलना बंद करें';
  if (lang === 'ko') return '말하기 중지';
  if (lang === 'fi') return 'Lopeta puhuminen';
  if (lang === 'pl') return 'Zatrzymaj mowę';
  if (lang === 'id') return 'Berhenti bicara';
  if (lang === 'bn') return 'কথা থামান';
  if (lang === 'nl') return 'Stop met praten';
  if (lang === 'ka') return 'საუბრის შეწყვეტა';
  if (lang === 'cs') return 'Zastavit řeč';
  if (lang === 'hr') return 'Zaustavi govor';
  return 'Stop Talking';
}

