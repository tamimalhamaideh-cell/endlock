import type { LanguageCode } from '@/i18n/translations';

export type TourStepId =
  | 'starter-templates'
  | 'plan-build-credits'
  | 'tweak-physics'
  | 'visual-edit-vibe'
  | 'version-history'
  | 'code-xray'
  | 'check-build'
  | 'share-menu';

export interface TourStepMeta {
  id: TourStepId;
  target: string;
}

export const TOUR_STEP_ORDER: TourStepMeta[] = [
  { id: 'starter-templates', target: 'starter-templates' },
  { id: 'plan-build-credits', target: 'plan-build-credits' },
  { id: 'tweak-physics', target: 'tweak-physics' },
  { id: 'visual-edit-vibe', target: 'visual-edit-vibe' },
  { id: 'version-history', target: 'version-history' },
  { id: 'code-xray', target: 'code-xray' },
  { id: 'check-build', target: 'check-build' },
  { id: 'share-menu', target: 'share-github' },
];

export interface LocalizedTourStep {
  title: string;
  description: string;
  missingHint: string;
}

export interface TourTranslationSet {
  ariaLabel: string;
  stepBadge: string;
  skipTour: string;
  back: string;
  next: string;
  done: string;
  replayButtonTitle: string;
  steps: Record<TourStepId, LocalizedTourStep>;
}

export const TOUR_TRANSLATIONS: Record<LanguageCode, TourTranslationSet> = {
  en: {
    ariaLabel: 'Interactive Studio Tour',
    stepBadge: 'Step {current} of {total}',
    skipTour: 'Skip Tour',
    back: 'Back',
    next: 'Next',
    done: 'Done',
    replayButtonTitle: 'Replay Interactive Studio Tour',
    steps: {
      'starter-templates': {
        title: 'Starter Templates & Prompt Box',
        description:
          'Describe any app or 2D/3D game in the prompt box—with voice, image attachments, or Enhance—or click one of the 6 starter templates below to prefill a full build.',
        missingHint: 'Located on the Home page in the main creator prompt card and starter templates grid.',
      },
      'plan-build-credits': {
        title: 'Plan vs. Build Mode & Live Credits',
        description:
          'Switch between Plan Mode to brainstorm architecture for free and Build Mode to stream code, while tracking your live build status and Kilo unlimited access right above.',
        missingHint: 'Open any project or Blank Studio to toggle Plan vs. Build Mode and view your live credits bar.',
      },
      'tweak-physics': {
        title: 'Live Physics Tweak Sliders (🎛️ Tweak Physics)',
        description:
          'Adjust game speed, jump force, gravity, or spawn rates in real time at 60fps via window.GAME_CONFIG sliders with zero extra AI calls.',
        missingHint: 'Appears in the Live Preview toolbar whenever a generated game exposes window.GAME_CONFIG parameters.',
      },
      'visual-edit-vibe': {
        title: 'Visual Click-to-Edit (🎯) & 1-Click Vibes (🎨)',
        description:
          'Turn on Visual Edit to click any HTML element or 3D mesh on the canvas for instant edits, or switch the entire look and lighting in one click with 🎨 Vibe themes.',
        missingHint: 'Visible in the Live Preview toolbar and Vibe strip inside the Builder workspace.',
      },
      'version-history': {
        title: 'Time-Travel Version History (v1 → v2 → v3)',
        description:
          'Every build and follow-up edit saves a snapshot below the preview. Click v1, v2, or v3 anytime to jump back or compare earlier versions instantly.',
        missingHint: 'Appears directly beneath the Live Preview as soon as you generate or edit a project.',
      },
      'code-xray': {
        title: 'Code Tab & Multilingual Code X-Ray (🔍)',
        description:
          'Switch to the Code tab to inspect every generated file and click 🔍 Explain This to get a plain-language Code X-Ray breakdown in your chosen language.',
        missingHint: 'Click the Code tab in the top toolbar to browse files and run 🔍 Explain This.',
      },
      'check-build': {
        title: 'Pre-Publish Check Build Scanner (🛡️)',
        description:
          'Run 🛡️ Check Build before shipping to scan for broken links, syntax glitches, missing controls, or missing meta tags—and fix issues in one click.',
        missingHint: 'Located in the Builder top header bar right next to Connect Kilo and Share.',
      },
      'share-menu': {
        title: 'Share Menu, GitHub, Secrets & Showcase',
        description:
          'Open Share to push full projects to GitHub, save encrypted Supabase or Stripe secrets, export standalone .html / .zip bundles, or publish to Community Showcase.',
        missingHint: 'Located in the top header bar across both Home and the Builder workspace.',
      },
    },
  },
  ar: {
    ariaLabel: 'جولة الاستوديو التفاعلية',
    stepBadge: 'الخطوة {current} من {total}',
    skipTour: 'تخطي الجولة',
    back: 'السابق',
    next: 'التالي',
    done: 'إنهاء',
    replayButtonTitle: 'إعادة عرض جولة الاستوديو التفاعلية',
    steps: {
      'starter-templates': {
        title: 'قوالب البداية وصندوق الوصف',
        description:
          'صِف أي تطبيق أو لعبة 2D/3D في صندوق الوصف بالكتابة أو الصوت أو إرفاق الصور، أو اختر أحد القوالب الستة الجاهزة لتعبئة مشروع كامل بنقرة واحدة.',
        missingHint: 'توجد في الصفحة الرئيسية داخل بطاقة الإنشاء وقوالب البداية.',
      },
      'plan-build-credits': {
        title: 'وضع التخطيط مقابل البناء وشريط الرصيد',
        description:
          'بدّل بين وضع التخطيط لمناقشة الفكرة مجاناً ووضع البناء لتوليد الشيفرة فوراً، مع متابعة حالة الرصيد واتصال Kilo في الأعلى.',
        missingHint: 'افتح أي مشروع أو الاستوديو الفارغ للتبديل بين التخطيط والبناء ومتابعة الرصيد.',
      },
      'tweak-physics': {
        title: 'منزلقات تعديل الفيزياء المباشرة (🎛️ Tweak Physics)',
        description:
          'عدّل السرعة وقوة القفز والجاذبية ومعدل الظهور مباشرة بسرعة 60 إطاراً في الثانية عبر window.GAME_CONFIG دون استهلاك طلبات ذكاء اصطناعي.',
        missingHint: 'يظهر في شريط المعاينة المباشرة عند وجود إعدادات window.GAME_CONFIG في اللعبة.',
      },
      'visual-edit-vibe': {
        title: 'التعديل البصري بالنقر (🎯) وثيمات Vibe الفورية (🎨)',
        description:
          'فعّل 🎯 Visual Edit للنقر على أي عنصر HTML أو مجسم ثلاثي الأبعاد وتعديله فوراً، أو غيّر الألوان والإضاءة بنقرة عبر شريط 🎨 Vibe.',
        missingHint: 'يظهر في شريط المعاينة وشريط الثيمات داخل مساحة البناء.',
      },
      'version-history': {
        title: 'سجل الإصدارات والسفر عبر الزمن (v1 → v2 → v3)',
        description:
          'كل عملية بناء أو تعديل تحفظ لقطة تلقائياً أسفل المعاينة. انقر على v1 أو v2 أو v3 للرجوع فوراً إلى أي نسخة سابقة.',
        missingHint: 'يظهر أسفل المعاينة المباشرة فور بناء أو تعديل مشروعك الأول.',
      },
      'code-xray': {
        title: 'تبويب الشيفرة وأشعة X-Ray متعددة اللغات (🔍)',
        description:
          'انتقل إلى تبويب Code لاستعراض جميع الملفات، واضغط 🔍 Explain This للحصول على شرح مبسط للكود بلغتك المختارة.',
        missingHint: 'افتح تبويب Code في الشريط العلوي لتصفح الملفات وتشغيل 🔍 Explain This.',
      },
      'check-build': {
        title: 'فاحص ما قبل النشر Check Build (🛡️)',
        description:
          'شغّل 🛡️ Check Build قبل النشر لفحص الروابط المعطلة والأخطاء البرمجية وعناصر التحكم الناقصة وإصلاحها بنقرة واحدة.',
        missingHint: 'يوجد في الشريط العلوي لمحرر البناء بجانب زر Connect Kilo وقائمة المشاركة.',
      },
      'share-menu': {
        title: 'قائمة المشاركة وGitHub والأسرار والمعرض',
        description:
          'استخدم Share لرفع المشروع إلى GitHub، وحفظ مفاتيح Supabase أو Stripe المشفرة، وتصدير .html أو .zip، والنشر في معرض المجتمع.',
        missingHint: 'يوجد في الشريط العلوي في الصفحة الرئيسية وداخل مساحة البناء.',
      },
    },
  },
  es: {
    ariaLabel: 'Recorrido interactivo del estudio',
    stepBadge: 'Paso {current} de {total}',
    skipTour: 'Omitir recorrido',
    back: 'Atrás',
    next: 'Siguiente',
    done: 'Listo',
    replayButtonTitle: 'Repetir recorrido interactivo del estudio',
    steps: {
      'starter-templates': {
        title: 'Plantillas iniciales y caja de prompt',
        description:
          'Describe cualquier app o juego 2D/3D con texto, voz, imágenes o Mejorar, o elige una de las 6 plantillas iniciales para rellenar un prompt completo en un clic.',
        missingHint: 'Disponible en la página de inicio, en la tarjeta principal y las plantillas iniciales.',
      },
      'plan-build-credits': {
        title: 'Modo Plan vs. Build y barra de créditos',
        description:
          'Alterna entre Plan Mode para diseñar la arquitectura gratis y Build Mode para generar código en vivo, controlando tu estado y créditos arriba.',
        missingHint: 'Abre un proyecto o Estudio en blanco para alternar Plan y Build y ver la barra de créditos.',
      },
      'tweak-physics': {
        title: 'Controles de física en vivo (🎛️ Tweak Physics)',
        description:
          'Ajusta velocidad, salto, gravedad o frecuencia en tiempo real a 60fps mediante deslizadores de window.GAME_CONFIG sin gastar llamadas de IA.',
        missingHint: 'Aparece en la barra de Vista Previa cuando el juego generado expone window.GAME_CONFIG.',
      },
      'visual-edit-vibe': {
        title: 'Edición visual (🎯) y temas Vibe en 1 clic (🎨)',
        description:
          'Activa Visual Edit para hacer clic en elementos HTML o mallas 3D y editarlos al instante, o cambia estilo e iluminación en un clic con 🎨 Vibe.',
        missingHint: 'Visible en la barra de Vista Previa y en la franja de temas Vibe del editor.',
      },
      'version-history': {
        title: 'Historial de versiones (v1 → v2 → v3)',
        description:
          'Cada generación y edición guarda una instantánea debajo de la vista previa. Haz clic en v1, v2 o v3 para volver al instante a cualquier versión.',
        missingHint: 'Aparece debajo de la vista previa en vivo en cuanto generas o editas un proyecto.',
      },
      'code-xray': {
        title: 'Pestaña Código y Code X-Ray multilingüe (🔍)',
        description:
          'Abre la pestaña Code para explorar cada archivo generado y pulsa 🔍 Explain This para ver una explicación clara en tu idioma.',
        missingHint: 'Pulsa la pestaña Code en la barra superior para ver archivos y usar 🔍 Explain This.',
      },
      'check-build': {
        title: 'Escáner previo Check Build (🛡️)',
        description:
          'Ejecuta 🛡️ Check Build antes de publicar para detectar errores de sintaxis, enlaces rotos o controles faltantes y corregirlos en un clic.',
        missingHint: 'Ubicado en la barra superior del editor junto a Connect Kilo y Compartir.',
      },
      'share-menu': {
        title: 'Compartir, GitHub, Secretos y Showcase',
        description:
          'Abre Share para sincronizar con GitHub, guardar claves cifradas de Supabase o Stripe, exportar .html / .zip o publicar en Community Showcase.',
        missingHint: 'Ubicado en la barra superior tanto en Inicio como en el editor.',
      },
    },
  },
  fr: {
    ariaLabel: 'Visite guidée interactive du studio',
    stepBadge: 'Étape {current} sur {total}',
    skipTour: 'Passer la visite',
    back: 'Retour',
    next: 'Suivant',
    done: 'Terminer',
    replayButtonTitle: 'Rejouer la visite interactive du studio',
    steps: {
      'starter-templates': {
        title: 'Modèles de départ & zone de prompt',
        description:
          'Décrivez une app ou un jeu 2D/3D par texte, voix ou pièce jointe, ou cliquez sur l’un des 6 modèles de départ pour préremplir un prompt complet.',
        missingHint: 'Disponible sur la page d’accueil avec la carte de création et les 6 modèles.',
      },
      'plan-build-credits': {
        title: 'Mode Plan vs Build & barre de crédits',
        description:
          'Passez de Plan Mode pour concevoir gratuitement l’architecture à Build Mode pour générer le code en direct tout en suivant vos crédits.',
        missingHint: 'Ouvrez un projet ou Studio vierge pour basculer entre Plan et Build.',
      },
      'tweak-physics': {
        title: 'Curseurs physiques en direct (🎛️ Tweak Physics)',
        description:
          'Ajustez vitesse, saut, gravité ou rythme d’apparition en temps réel à 60fps via window.GAME_CONFIG sans aucun appel IA.',
        missingHint: 'Apparaît dans l’aperçu en direct lorsqu’un jeu expose window.GAME_CONFIG.',
      },
      'visual-edit-vibe': {
        title: 'Édition visuelle (🎯) & thèmes Vibe 1-clic (🎨)',
        description:
          'Activez Visual Edit pour modifier un élément HTML ou un objet 3D directement au clic, ou changez tout le style instantanément avec 🎨 Vibe.',
        missingHint: 'Visible dans la barre d’aperçu en direct et le bandeau Vibe du studio.',
      },
      'version-history': {
        title: 'Historique temporel des versions (v1 → v2 → v3)',
        description:
          'Chaque création et modification enregistre un instantané sous l’aperçu. Cliquez sur v1, v2 ou v3 pour restaurer une version à tout moment.',
        missingHint: 'Apparaît sous l’aperçu en direct dès votre première génération.',
      },
      'code-xray': {
        title: 'Onglet Code & Code X-Ray multilingue (🔍)',
        description:
          'Ouvrez l’onglet Code pour explorer tous les fichiers et cliquez sur 🔍 Explain This pour obtenir une explication claire dans votre langue.',
        missingHint: 'Cliquez sur Code dans la barre supérieure pour explorer les fichiers et 🔍 Explain This.',
      },
      'check-build': {
        title: 'Analyse pré-publication Check Build (🛡️)',
        description:
          'Lancez 🛡️ Check Build avant de publier pour détecter liens cassés, erreurs de syntaxe ou contrôles manquants et tout corriger en 1 clic.',
        missingHint: 'Situé dans la barre d’en-tête du studio à côté de Connect Kilo et Partager.',
      },
      'share-menu': {
        title: 'Menu Partager, GitHub, Secrets & Vitrine',
        description:
          'Ouvrez Partager pour pousser vers GitHub, chiffrer vos clés Supabase ou Stripe, exporter en .html / .zip ou publier dans la vitrine.',
        missingHint: 'Situé dans la barre supérieure sur l’accueil et dans l’éditeur.',
      },
    },
  },
  it: {
    ariaLabel: 'Tour interattivo dello studio',
    stepBadge: 'Passaggio {current} di {total}',
    skipTour: 'Salta tour',
    back: 'Indietro',
    next: 'Avanti',
    done: 'Fine',
    replayButtonTitle: 'Ripeti il tour interattivo dello studio',
    steps: {
      'starter-templates': {
        title: 'Modelli iniziali e casella prompt',
        description:
          'Descrivi qualsiasi app o gioco 2D/3D con testo, voce o allegati, oppure scegli uno dei 6 modelli iniziali per compilare subito un prompt completo.',
        missingHint: 'Disponibile nella pagina Home nella scheda prompt e nella griglia modelli.',
      },
      'plan-build-credits': {
        title: 'Modalità Plan vs Build e barra crediti',
        description:
          'Passa da Plan Mode per progettare gratuitamente a Build Mode per generare codice in diretta, monitorando crediti e stato Kilo.',
        missingHint: 'Apri un progetto o Studio vuoto per alternare Plan e Build e vedere i crediti.',
      },
      'tweak-physics': {
        title: 'Slider fisica dal vivo (🎛️ Tweak Physics)',
        description:
          'Regola velocità, salto, gravità e frequenza a 60fps in tempo reale tramite window.GAME_CONFIG senza ulteriori chiamate AI.',
        missingHint: 'Appare nella barra dell’anteprima quando il gioco espone window.GAME_CONFIG.',
      },
      'visual-edit-vibe': {
        title: 'Modifica visiva (🎯) e temi Vibe 1-clic (🎨)',
        description:
          'Attiva Visual Edit per cliccare e modificare elementi HTML o oggetti 3D sul canvas, oppure cambia stile e luci in un clic con 🎨 Vibe.',
        missingHint: 'Visibile nella barra dell’anteprima e nella striscia temi Vibe dell’editor.',
      },
      'version-history': {
        title: 'Cronologia versioni (v1 → v2 → v3)',
        description:
          'Ogni build e modifica salva un’istantanea sotto l’anteprima. Clicca su v1, v2 o v3 per tornare subito a una versione precedente.',
        missingHint: 'Appare sotto l’anteprima dal vivo subito dopo la prima generazione.',
      },
      'code-xray': {
        title: 'Scheda Codice e Code X-Ray multilingua (🔍)',
        description:
          'Passa alla scheda Code per ispezionare tutti i file e premi 🔍 Explain This per ottenere una spiegazione chiara nella tua lingua.',
        missingHint: 'Premi Code nella barra superiore per esplorare i file e usare 🔍 Explain This.',
      },
      'check-build': {
        title: 'Scanner pre-pubblicazione Check Build (🛡️)',
        description:
          'Esegui 🛡️ Check Build prima di pubblicare per individuare errori, link rotti o controlli mancanti e correggerli con un clic.',
        missingHint: 'Presente nella barra superiore dell’editor accanto a Connect Kilo e Condividi.',
      },
      'share-menu': {
        title: 'Condividi, GitHub, Segreti e Showcase',
        description:
          'Apri Condividi per inviare il progetto su GitHub, salvare chiavi cifrate Supabase o Stripe, esportare .html / .zip o pubblicare nello Showcase.',
        missingHint: 'Disponibile nella barra superiore sia nella Home che nell’editor.',
      },
    },
  },
  ru: {
    ariaLabel: 'Интерактивный тур по студии',
    stepBadge: 'Шаг {current} из {total}',
    skipTour: 'Пропустить тур',
    back: 'Назад',
    next: 'Далее',
    done: 'Готово',
    replayButtonTitle: 'Повторить интерактивный тур по студии',
    steps: {
      'starter-templates': {
        title: 'Стартовые шаблоны и окно запроса',
        description:
          'Опишите любое приложение или 2D/3D-игру текстом, голосом или с вложениями — или нажмите на один из 6 шаблонов ниже для быстрого старта.',
        missingHint: 'Находится на главной странице в карточке создания и блоке стартовых шаблонов.',
      },
      'plan-build-credits': {
        title: 'Режимы Plan / Build и панель кредитов',
        description:
          'Переключайтесь между Plan Mode для бесплатного планирования и Build Mode для генерации кода, отслеживая статус и кредиты.',
        missingHint: 'Откройте любой проект или пустую студию, чтобы переключать Plan и Build.',
      },
      'tweak-physics': {
        title: 'Ползунки физики в реальном времени (🎛️)',
        description:
          'Меняйте скорость, силу прыжка, гравитацию и спавн при 60fps через ползунки window.GAME_CONFIG без лишних запросов к ИИ.',
        missingHint: 'Появляется на панели предпросмотра, когда в игре есть параметры window.GAME_CONFIG.',
      },
      'visual-edit-vibe': {
        title: 'Визуальная правка (🎯) и темы Vibe в 1 клик (🎨)',
        description:
          'Включите Visual Edit для редактирования HTML-элементов и 3D-объектов кликом на сцене или мгновенно смените палитру и свет через 🎨 Vibe.',
        missingHint: 'Доступно на панели предпросмотра и в полосе тем Vibe в рабочей области.',
      },
      'version-history': {
        title: 'История версий во времени (v1 → v2 → v3)',
        description:
          'Каждая сборка и правка сохраняет снимок под окном предпросмотра. Нажмите на v1, v2 или v3 для мгновенного отката к любой версии.',
        missingHint: 'Появляется под окном предпросмотра сразу после первой сборки проекта.',
      },
      'code-xray': {
        title: 'Вкладка Код и Code X-Ray на 11 языках (🔍)',
        description:
          'Откройте вкладку Code для просмотра всех файлов проекта и нажмите 🔍 Explain This, чтобы получить понятный разбор на вашем языке.',
        missingHint: 'Нажмите Code на верхней панели, чтобы открыть файлы и запустить 🔍 Explain This.',
      },
      'check-build': {
        title: 'Проверка перед публикацией Check Build (🛡️)',
        description:
          'Запустите 🛡️ Check Build перед выпуском, чтобы найти синтаксические сбои, битые ссылки или отсутствующее управление и исправить их в 1 клик.',
        missingHint: 'Находится в верхней панели редактора рядом с Connect Kilo и Поделиться.',
      },
      'share-menu': {
        title: 'Меню Поделиться, GitHub, Секреты и Витрина',
        description:
          'Откройте Share для отправки кода на GitHub, шифрованного хранения ключей Supabase/Stripe, экспорта .html / .zip и публикации на витрине.',
        missingHint: 'Находится в верхней панели как на главной странице, так и в редакторе.',
      },
    },
  },
  'pt-BR': {
    ariaLabel: 'Tour interativo do estúdio',
    stepBadge: 'Etapa {current} de {total}',
    skipTour: 'Pular tour',
    back: 'Voltar',
    next: 'Próximo',
    done: 'Concluir',
    replayButtonTitle: 'Repetir tour interativo do estúdio',
    steps: {
      'starter-templates': {
        title: 'Modelos iniciais e caixa de prompt',
        description:
          'Descreva qualquer app ou jogo 2D/3D com texto, voz, anexos ou Melhorar, ou clique em um dos 6 modelos iniciais para preencher tudo em 1 clique.',
        missingHint: 'Disponível na página inicial no cartão principal de criação e grade de modelos.',
      },
      'plan-build-credits': {
        title: 'Modo Plan vs. Build e barra de créditos',
        description:
          'Alterne entre Plan Mode para planejar grátis e Build Mode para gerar código ao vivo, acompanhando créditos e status acima.',
        missingHint: 'Abra um projeto ou Estúdio em branco para alternar Plan e Build e ver os créditos.',
      },
      'tweak-physics': {
        title: 'Controles de física ao vivo (🎛️ Tweak Physics)',
        description:
          'Ajuste velocidade, pulo, gravidade e taxas de geração em tempo real a 60fps via window.GAME_CONFIG sem novas chamadas de IA.',
        missingHint: 'Aparece na barra do Preview quando um jogo gerado expõe window.GAME_CONFIG.',
      },
      'visual-edit-vibe': {
        title: 'Edição visual (🎯) e temas Vibe em 1 clique (🎨)',
        description:
          'Ative Visual Edit para clicar em qualquer elemento HTML ou objeto 3D no canvas e editar na hora, ou troque cores e luzes com 🎨 Vibe.',
        missingHint: 'Visível na barra do Preview ao vivo e na faixa de temas Vibe do estúdio.',
      },
      'version-history': {
        title: 'Histórico de versões (v1 → v2 → v3)',
        description:
          'Cada geração e ajuste salva uma versão abaixo do preview. Clique em v1, v2 ou v3 para restaurar qualquer etapa instantaneamente.',
        missingHint: 'Aparece logo abaixo do Preview ao vivo após a primeira geração.',
      },
      'code-xray': {
        title: 'Aba Código e Code X-Ray multilíngue (🔍)',
        description:
          'Acesse a aba Code para ver todos os arquivos e clique em 🔍 Explain This para receber uma explicação simples no seu idioma.',
        missingHint: 'Clique na aba Code na barra superior para ver os arquivos e usar 🔍 Explain This.',
      },
      'check-build': {
        title: 'Scanner pré-publicação Check Build (🛡️)',
        description:
          'Rode o 🛡️ Check Build antes de publicar para detectar erros de sintaxe, links quebrados ou controles ausentes e corrigir em 1 clique.',
        missingHint: 'Fica na barra superior do estúdio ao lado de Connect Kilo e Compartilhar.',
      },
      'share-menu': {
        title: 'Compartilhar, GitHub, Segredos e Showcase',
        description:
          'Abra Share para enviar projetos ao GitHub, salvar chaves criptografadas do Supabase/Stripe, exportar .html / .zip ou publicar no Showcase.',
        missingHint: 'Localizado na barra superior tanto na Home quanto no estúdio.',
      },
    },
  },
  ja: {
    ariaLabel: 'インタラクティブ・スタジオツアー',
    stepBadge: 'ステップ {current} / {total}',
    skipTour: 'ツアーをスキップ',
    back: '戻る',
    next: '次へ',
    done: '完了',
    replayButtonTitle: 'インタラクティブ・スタジオツアーを再生',
    steps: {
      'starter-templates': {
        title: 'スターターテンプレート＆プロンプト入力欄',
        description:
          'アプリや2D/3Dゲームをテキスト・音声・添付ファイルで指示するか、下の6つのスターターテンプレートから1クリックで構築を始められます。',
        missingHint: 'ホーム画面の作成カードとスターターテンプレート一覧にあります。',
      },
      'plan-build-credits': {
        title: 'Plan / Build モード切替＆クレジットバー',
        description:
          '設計を無料で相談するPlanモードとコードを生成するBuildモードを切り替えながら、クレジットや接続状況を確認できます。',
        missingHint: 'プロジェクトまたはブランクスタジオを開くとPlan/Build切替とクレジット表示が使えます。',
      },
      'tweak-physics': {
        title: 'リアルタイム物理スライダー (🎛️ Tweak Physics)',
        description:
          'AIを呼び出さずに60fpsのスライダーで速度・ジャンプ力・重力・出現率などのwindow.GAME_CONFIGを即座に調整できます。',
        missingHint: '生成したゲームにwindow.GAME_CONFIGが含まれるとプレビューツールバーに表示されます。',
      },
      'visual-edit-vibe': {
        title: 'ビジュアル編集 (🎯)＆ワンクリックVibeテーマ (🎨)',
        description:
          'Visual EditをオンにしてHTML要素や3Dメッシュをクリック編集したり、🎨 Vibeで配色とライティングをワンクリックで切り替えられます。',
        missingHint: 'ビルダーのライブプレビュー上部のツールバーとVibeバーに表示されます。',
      },
      'version-history': {
        title: 'タイムトラベル・バージョン履歴 (v1 → v2 → v3)',
        description:
          '生成や編集のたびにプレビュー下部にスナップショットが保存されます。v1・v2・v3をクリックしていつでも前の状態へ戻せます。',
        missingHint: '最初のビルドまたは編集が完了するとプレビューのすぐ下に表示されます。',
      },
      'code-xray': {
        title: 'Codeタブ＆多言語Code X-Ray (🔍 Explain This)',
        description:
          'Codeタブで全ファイルを確認し、🔍 Explain Thisをクリックすると選択中の言語でコードを分かりやすく解説します。',
        missingHint: '上部ツールバーのCodeタブを開いてファイル閲覧や🔍 Explain Thisを利用できます。',
      },
      'check-build': {
        title: '公開前Check Buildスキャナー (🛡️ Check Build)',
        description:
          '公開前に🛡️ Check Buildを実行してリンク切れ・構文ミス・操作設定漏れを検出し、ワンクリックで自動修復できます。',
        missingHint: 'ビルダー上部ヘッダーのConnect Kiloや共有ボタンの隣にあります。',
      },
      'share-menu': {
        title: '共有メニュー（GitHub・Secrets・書き出し・公開）',
        description:
          '共有メニューからGitHub連携、Supabase/Stripeシークレットの暗号化保存、.html / .zip書き出し、ショーケース公開が行えます。',
        missingHint: 'ホーム画面とビルダー両方のトップヘッダーバーにあります。',
      },
    },
  },
  zh: {
    ariaLabel: '交互式工作室导览',
    stepBadge: '第 {current} 步，共 {total} 步',
    skipTour: '跳过导览',
    back: '上一步',
    next: '下一步',
    done: '完成',
    replayButtonTitle: '重播交互式工作室导览',
    steps: {
      'starter-templates': {
        title: '起步模板与提示词输入框',
        description:
          '在提示框中用文字、语音、附件或优化功能描述任何应用或 2D/3D 游戏，或点击下方 6 个起步模板一键填充完整方案。',
        missingHint: '位于首页的主创作卡片与起步模板网格中。',
      },
      'plan-build-credits': {
        title: 'Plan / Build 模式切换与实时额度栏',
        description:
          '在 Plan 模式免费规划架构与 Build 模式流式生成代码之间随时切换，并在上方实时查看额度与 Kilo 连接状态。',
        missingHint: '打开任意项目或空白工作室即可切换 Plan 与 Build 模式并查看额度栏。',
      },
      'tweak-physics': {
        title: '实时物理调参滑块 (🎛️ Tweak Physics)',
        description:
          '无需额外 AI 请求，直接以 60fps 实时拖动滑块调整游戏速度、跳跃力、重力或生成速率等 window.GAME_CONFIG 参数。',
        missingHint: '当生成的游戏包含 window.GAME_CONFIG 参数时，会出现在实时预览工具栏中。',
      },
      'visual-edit-vibe': {
        title: '可视化点击编辑 (🎯) 与一键氛围主题 (🎨)',
        description:
          '开启 Visual Edit 直接点击画布上的 HTML 元素或 3D 物体即时修改，或通过 🎨 Vibe 一键切换整套配色与光照风格。',
        missingHint: '位于构建器工作区的实时预览工具栏及 Vibe 主题条中。',
      },
      'version-history': {
        title: '时间旅行版本历史 (v1 → v2 → v3)',
        description:
          '每次构建与后续修改都会在预览下方保存快照，随时点击 v1、v2 或 v3 即可瞬间回退到对应版本。',
        missingHint: '在首次生成或修改项目后，会直接显示在实时预览下方。',
      },
      'code-xray': {
        title: '代码标签页与多语言 Code X-Ray (🔍)',
        description:
          '切换到 Code 标签页查看完整项目文件，点击 🔍 Explain This 即可用你选择的语言获得通俗的代码解析。',
        missingHint: '点击顶部工具栏的 Code 标签页即可浏览文件并使用 🔍 Explain This。',
      },
      'check-build': {
        title: '发布前构建体检扫描器 (🛡️ Check Build)',
        description:
          '发布前运行 🛡️ Check Build 检查失效链接、语法隐患或缺失控制项，并支持一键修复问题。',
        missingHint: '位于构建器顶部栏，紧邻 Connect Kilo 与分享菜单。',
      },
      'share-menu': {
        title: '分享菜单、GitHub、加密密钥与社区展示',
        description:
          '打开 Share 即可将完整项目推送到 GitHub、加密保存 Supabase/Stripe 密钥、导出 .html / .zip 或发布到社区展厅。',
        missingHint: '位于首页和构建器顶部导航栏中。',
      },
    },
  },
  de: {
    ariaLabel: 'Interaktive Studio-Tour',
    stepBadge: 'Schritt {current} von {total}',
    skipTour: 'Tour überspringen',
    back: 'Zurück',
    next: 'Weiter',
    done: 'Fertig',
    replayButtonTitle: 'Interaktive Studio-Tour erneut abspielen',
    steps: {
      'starter-templates': {
        title: 'Starter-Vorlagen & Prompt-Eingabe',
        description:
          'Beschreibe jede App oder jedes 2D/3D-Spiel per Text, Sprache oder Anhang – oder wähle eine der 6 Starter-Vorlagen für einen kompletten Prompt per Klick.',
        missingHint: 'Auf der Startseite in der Haupt-Eingabekarte und den Starter-Vorlagen.',
      },
      'plan-build-credits': {
        title: 'Plan vs. Build Modus & Live-Credits',
        description:
          'Wechsle zwischen dem kostenlosen Plan-Modus für Architektur-Ideen und dem Build-Modus für Live-Code, während du oben deinen Status siehst.',
        missingHint: 'Öffne ein Projekt oder Blank Studio, um Plan/Build und die Credits-Leiste zu nutzen.',
      },
      'tweak-physics': {
        title: 'Live-Physik-Regler (🎛️ Tweak Physics)',
        description:
          'Passe Tempo, Sprungkraft, Schwerkraft oder Spawn-Raten bei 60fps in Echtzeit über window.GAME_CONFIG ohne weitere KI-Aufrufe an.',
        missingHint: 'Erscheint in der Vorschau-Leiste, sobald ein Spiel window.GAME_CONFIG bereitstellt.',
      },
      'visual-edit-vibe': {
        title: 'Visuelles Klicken (🎯) & 1-Klick-Vibe-Themes (🎨)',
        description:
          'Aktiviere Visual Edit, um HTML-Elemente oder 3D-Meshes direkt auf der Fläche zu bearbeiten, oder wechsle Design & Licht per Klick mit 🎨 Vibe.',
        missingHint: 'Sichtbar in der Live-Vorschau-Leiste und der Vibe-Zeile im Arbeitsbereich.',
      },
      'version-history': {
        title: 'Zeitreise-Versionsverlauf (v1 → v2 → v3)',
        description:
          'Jeder Build und jede Änderung speichert einen Snapshot unter der Vorschau. Klicke auf v1, v2 oder v3, um sofort zurückzuspringen.',
        missingHint: 'Erscheint direkt unter der Live-Vorschau nach dem ersten Build.',
      },
      'code-xray': {
        title: 'Code-Tab & mehrsprachiger Code X-Ray (🔍)',
        description:
          'Wechsle zum Code-Tab, um alle Dateien einzusehen, und klicke 🔍 Explain This für eine verständliche Erklärung in deiner Sprache.',
        missingHint: 'Klicke oben auf den Code-Tab, um Dateien zu prüfen und 🔍 Explain This zu starten.',
      },
      'check-build': {
        title: 'Pre-Publish Check-Build-Scanner (🛡️)',
        description:
          'Starte 🛡️ Check Build vor der Veröffentlichung, um defekte Links, Syntaxfehler oder fehlende Steuerung zu finden und per Klick zu beheben.',
        missingHint: 'Oben in der Studio-Kopfzeile neben Connect Kilo und Teilen.',
      },
      'share-menu': {
        title: 'Teilen-Menü, GitHub, Secrets & Showcase',
        description:
          'Öffne Share, um Projekte zu GitHub zu pushen, Supabase-/Stripe-Keys verschlüsselt zu speichern, .html / .zip zu exportieren oder zu veröffentlichen.',
        missingHint: 'In der oberen Kopfzeile sowohl auf der Startseite als auch im Studio.',
      },
    },
  },
  nl: {
    ariaLabel: 'Interactieve studio-rondleiding',
    stepBadge: 'Stap {current} van {total}',
    skipTour: 'Rondleiding overslaan',
    back: 'Terug',
    next: 'Volgende',
    done: 'Klaar',
    replayButtonTitle: 'Interactieve studio-rondleiding opnieuw afspelen',
    steps: {
      'starter-templates': {
        title: 'Startersjablonen & Promptvak',
        description:
          'Beschrijf elke app of 2D/3D-game met tekst, spraak of bijlagen, of klik op een van de 6 startersjablonen hieronder om direct een prompt in te vullen.',
        missingHint: 'Beschikbaar op de startpagina bij het promptvenster en de sjablonen.',
      },
      'plan-build-credits': {
        title: 'Plan vs. Build-modus & Live-creditsbalk',
        description:
          'Schakel tussen gratis brainstormen in Plan Mode en live code genereren in Build Mode, terwijl je bovenaan je credits en Kilo-status volgt.',
        missingHint: 'Open een project of Blanco Studio om tussen Plan en Build te schakelen.',
      },
      'tweak-physics': {
        title: 'Live physics-schuifregelaars (🎛️ Tweak Physics)',
        description:
          'Pas snelheid, sprongkracht, zwaartekracht of spawn-tempo realtime op 60fps aan via window.GAME_CONFIG zonder extra AI-aanroepen.',
        missingHint: 'Verschijnt in de previewbalk zodra een game window.GAME_CONFIG bevat.',
      },
      'visual-edit-vibe': {
        title: 'Visueel bewerken (🎯) & 1-klik Vibe-thema’s (🎨)',
        description:
          'Zet Visual Edit aan om HTML-elementen of 3D-objecten direct op het canvas aan te klikken en te wijzigen, of wissel stijl en licht via 🎨 Vibe.',
        missingHint: 'Zichtbaar in de live preview-werkbalk en de Vibe-balk in de editor.',
      },
      'version-history': {
        title: 'Tijdreis-versiegeschiedenis (v1 → v2 → v3)',
        description:
          'Elke build en aanpassing slaat een momentopname op onder de preview. Klik op v1, v2 of v3 om direct terug te gaan naar een eerdere versie.',
        missingHint: 'Verschijnt onder de live preview zodra je eerste build klaar is.',
      },
      'code-xray': {
        title: 'Code-tab & meertalige Code X-Ray (🔍)',
        description:
          'Open het tabblad Code om alle gegenereerde bestanden te bekijken en klik op 🔍 Explain This voor uitleg in jouw gekozen taal.',
        missingHint: 'Klik bovenaan op Code om bestanden te bekijken en 🔍 Explain This te starten.',
      },
      'check-build': {
        title: 'Pre-publish Check Build-scanner (🛡️)',
        description:
          'Voer 🛡️ Check Build uit vóór publicatie om kapotte links, syntaxfouten of ontbrekende besturing op te sporen en met 1 klik te herstellen.',
        missingHint: 'Staat in de bovenste balk van de studio naast Connect Kilo en Delen.',
      },
      'share-menu': {
        title: 'Deelmenu, GitHub, Secrets & Showcase',
        description:
          'Open Delen om naar GitHub te pushen, Supabase- of Stripe-sleutels versleuteld op te slaan, .html / .zip te exporteren of te publiceren.',
        missingHint: 'Staat in de bovenste headerbalk op zowel Home als in de studio.',
      },
    },
  },
};
