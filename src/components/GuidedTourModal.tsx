import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cloud,
  Compass,
  GraduationCap,
  KeyRound,
  Mic,
  Play,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { type StudioLangCode } from '@/services/i18nEngine';

export interface GuidedTourModalProps {
  open: boolean;
  lang: StudioLangCode;
  onClose: () => void;
}

type TourLangKey = 'en' | 'ar' | 'es' | 'fr' | 'de' | 'ru' | 'nl' | 'zh' | 'ja' | 'pt' | 'it';

interface TourStepCopy {
  title: string;
  body: string;
}

interface TourLocaleBundle {
  dir: 'ltr' | 'rtl';
  headerTitle: string;
  stepLabel: (current: number, total: number) => string;
  back: string;
  next: string;
  skip: string;
  finish: string;
  steps: [
    TourStepCopy,
    TourStepCopy,
    TourStepCopy,
    TourStepCopy,
    TourStepCopy,
    TourStepCopy,
    TourStepCopy,
  ];
}

const TOUR_COPY: Record<TourLangKey, TourLocaleBundle> = {
  en: {
    dir: 'ltr',
    headerTitle: 'Quick Guided Tour',
    stepLabel: (c, t) => `Step ${c} of ${t}`,
    back: 'Back',
    next: 'Next',
    skip: 'Skip Tour',
    finish: 'Start Building',
    steps: [
      {
        title: 'Prompt & Idea Box',
        body: 'Type what you want to create—like an online store, booking app, or 3D game—or tap Random Build for a surprise idea.',
      },
      {
        title: 'Instant Browser OS',
        body: 'No logins or API keys needed—our full parallel Endlock Browser OS runs right in your browser for free.',
      },
      {
        title: 'Live App Preview & Safe Edits',
        body: 'Watch your app come alive here. Ask for small edits anytime—we only change what you ask for, and you can tap Undo Edit in one click.',
      },
      {
        title: 'Talk With AI',
        body: 'Tap Talk with AI to brainstorm out loud in your language with a natural Male or Female voice.',
      },
      {
        title: 'Endlock Cloud',
        body: 'Open Endlock Cloud to publish your app to a real shareable link, manage custom domains, and push updates in under 1 second.',
      },
      {
        title: 'Founder Lab',
        body: 'Open Founder Lab to stress-test your launch, get feedback from AI shoppers, or pitch your app to the community.',
      },
      {
        title: 'Store Boosters',
        body: 'Add Co-Founder Twin, Haggle Bot, Secret Squad, or Price Roulette to any store in one click to boost sales.',
      },
    ],
  },
  ar: {
    dir: 'rtl',
    headerTitle: 'جولة إرشادية سريعة',
    stepLabel: (c, t) => `الخطوة ${c} من ${t}`,
    back: 'السابق',
    next: 'التالي',
    skip: 'تخطي الجولة',
    finish: 'ابدأ البناء',
    steps: [
      {
        title: 'صندوق الفكرة والأمر',
        body: 'اكتب ما تريد إنشاءه—مثل متجر إلكتروني أو تطبيق حجوزات أو لعبة ثلاثية الأبعاد—أو اضغط بناء عشوائي للحصول على فكرة جاهزة.',
      },
      {
        title: 'نظام متصفح فوري',
        body: 'بدون تسجيل دخول أو مفاتيح API — يعمل محرك Endlock Browser OS الكامل والمتوازي مجاناً مباشرة داخل متصفحك.',
      },
      {
        title: 'المعاينة الحية والتعديلات الآمنة',
        body: 'شاهد تطبيقك يعمل مباشرة هنا. اطلب تعديلات صغيرة في أي وقت—نعدّل فقط ما تطلبه ويمكنك الضغط على تراجع بنقرة واحدة.',
      },
      {
        title: 'تحدث مع الذكاء الاصطناعي',
        body: 'اضغط تحدث مع الذكاء الاصطناعي للعصف الذهني بصوتك بلغتك مع صوت رجالي أو نسائي طبيعي.',
      },
      {
        title: 'سحابة Endlock',
        body: 'افتح Endlock Cloud لنشر تطبيقك على رابط حقيقي قابل للمشاركة وإدارة النطاقات المخصصة ودفع التحديثات خلال أقل من ثانية.',
      },
      {
        title: 'مختبر المؤسسين',
        body: 'افتح Founder Lab لاختبار إطلاق مشروعك والحصول على ملاحظات من متسوقين بالذكاء الاصطناعي أو عرض مشروعك للمجتمع.',
      },
      {
        title: 'معززات المتجر',
        body: 'أضف المساعد الشريك أو روبوت التفاوض أو الفريق السري أو روليت السعر لأي متجر بنقرة واحدة لزيادة المبيعات.',
      },
    ],
  },
  es: {
    dir: 'ltr',
    headerTitle: 'Guía Rápida Interactiva',
    stepLabel: (c, t) => `Paso ${c} de ${t}`,
    back: 'Atrás',
    next: 'Siguiente',
    skip: 'Saltar guía',
    finish: 'Empezar a crear',
    steps: [
      {
        title: 'Cuadro de ideas y prompts',
        body: 'Escribe lo que quieres crear—como una tienda online, app de reservas o juego 3D—o pulsa Construcción aleatoria para una idea sorpresa.',
      },
      {
        title: 'OS Instantáneo en Navegador',
        body: 'Sin inicios de sesión ni claves API: todo el motor paralelo Endlock Browser OS funciona gratis en tu navegador.',
      },
      {
        title: 'Vista previa en vivo y cambios seguros',
        body: 'Mira tu app cobrar vida aquí. Pide pequeños cambios cuando quieras—solo tocamos lo que pides y puedes deshacer en un clic.',
      },
      {
        title: 'Hablar con la IA',
        body: 'Pulsa Hablar con IA para intercambiar ideas en voz alta en tu idioma con una voz natural masculina o femenina.',
      },
      {
        title: 'Endlock Cloud',
        body: 'Abre Endlock Cloud para publicar tu app en un enlace real, gestionar dominios propios y actualizar en menos de 1 segundo.',
      },
      {
        title: 'Founder Lab',
        body: 'Abre Founder Lab para poner a prueba tu lanzamiento, recibir opinión de compradores IA o presentar tu app a la comunidad.',
      },
      {
        title: 'Potenciadores de tienda',
        body: 'Añade Co-Founder Twin, Haggle Bot, Secret Squad o Price Roulette a cualquier tienda en un clic para impulsar las ventas.',
      },
    ],
  },
  fr: {
    dir: 'ltr',
    headerTitle: 'Visite Guidée Rapide',
    stepLabel: (c, t) => `Étape ${c} sur ${t}`,
    back: 'Retour',
    next: 'Suivant',
    skip: 'Passer',
    finish: 'Commencer',
    steps: [
      {
        title: 'Boîte d’idées et prompts',
        body: 'Décrivez ce que vous voulez créer—boutique en ligne, app de réservation ou jeu 3D—ou appuyez sur Création aléatoire pour une idée surprise.',
      },
      {
        title: 'OS Navigateur Instantané',
        body: 'Sans connexion ni clé API : tout le moteur parallèle Endlock Browser OS fonctionne gratuitement dans votre navigateur.',
      },
      {
        title: 'Aperçu en direct et retouches sûres',
        body: 'Regardez votre app prendre vie ici. Demandez de petites retouches—nous ne modifions que ce qui est demandé avec Annuler en un clic.',
      },
      {
        title: 'Parler avec l’IA',
        body: 'Appuyez sur Parler avec l’IA pour réfléchir à voix haute dans votre langue avec une voix naturelle masculine ou féminine.',
      },
      {
        title: 'Endlock Cloud',
        body: 'Ouvrez Endlock Cloud pour publier votre app sur un vrai lien partageable, gérer vos domaines et mettre à jour en moins d’une seconde.',
      },
      {
        title: 'Founder Lab',
        body: 'Ouvrez Founder Lab pour tester votre lancement, obtenir l’avis d’acheteurs IA ou présenter votre projet à la communauté.',
      },
      {
        title: 'Boosters de boutique',
        body: 'Ajoutez Co-Founder Twin, Haggle Bot, Secret Squad ou Price Roulette à n’importe quelle boutique en un clic pour doper les ventes.',
      },
    ],
  },
  de: {
    dir: 'ltr',
    headerTitle: 'Kurze Einführung',
    stepLabel: (c, t) => `Schritt ${c} von ${t}`,
    back: 'Zurück',
    next: 'Weiter',
    skip: 'Überspringen',
    finish: 'Loslegen',
    steps: [
      {
        title: 'Ideen- und Prompt-Feld',
        body: 'Beschreibe einfach, was du bauen möchtest—einen Online-Shop, eine Buchungs-App oder ein 3D-Spiel—oder tippe auf Zufälliger Build.',
      },
      {
        title: 'Sofortiges Browser-OS',
        body: 'Kein Login und keine API-Keys nötig: Die komplette parallele Endlock Browser OS Engine läuft kostenlos im Browser.',
      },
      {
        title: 'Live-Vorschau & sichere Änderungen',
        body: 'Sieh hier sofort, wie deine App entsteht. Frag jederzeit nach kleinen Anpassungen—Rückgängig geht mit einem einzigen Klick.',
      },
      {
        title: 'Mit der KI sprechen',
        body: 'Tippe auf Mit KI sprechen, um laut in deiner Sprache mit einer natürlichen männlichen oder weiblichen Stimme zu planen.',
      },
      {
        title: 'Endlock Cloud',
        body: 'Öffne Endlock Cloud, um deine App live zu veröffentlichen, eigene Domains zu verwalten und Updates in unter 1 Sekunde zu pushen.',
      },
      {
        title: 'Founder Lab',
        body: 'Öffne Founder Lab, um deinen Launch zu testen, Feedback von KI-Käufern zu erhalten oder deine App der Community vorzustellen.',
      },
      {
        title: 'Shop-Booster',
        body: 'Füge Co-Founder Twin, Haggle Bot, Secret Squad oder Price Roulette mit einem Klick zu jedem Shop hinzu, um den Umsatz zu steigern.',
      },
    ],
  },
  ru: {
    dir: 'ltr',
    headerTitle: 'Быстрый гид по студии',
    stepLabel: (c, t) => `Шаг ${c} из ${t}`,
    back: 'Назад',
    next: 'Далее',
    skip: 'Пропустить',
    finish: 'Начать',
    steps: [
      {
        title: 'Поле идей и запросов',
        body: 'Напишите, что хотите создать — интернет-магазин, приложение для записи или 3D-игру — или нажмите Случайная сборка.',
      },
      {
        title: 'Мгновенная ОС в браузере',
        body: 'Без входов и API-ключей — весь параллельный движок Endlock Browser OS работает бесплатно прямо в браузере.',
      },
      {
        title: 'Живой предпросмотр и безопасные правки',
        body: 'Смотрите, как приложение оживает здесь. Просите небольшие правки — мы меняем только нужное, а Отменить работает в один клик.',
      },
      {
        title: 'Разговор с ИИ',
        body: 'Нажмите Говорить с ИИ, чтобы обсуждать идеи голосом на вашем языке с естественным мужским или женским голосом.',
      },
      {
        title: 'Endlock Cloud',
        body: 'Откройте Endlock Cloud, чтобы опубликовать приложение по живой ссылке, подключить домен и обновлять сайт быстрее 1 секунды.',
      },
      {
        title: 'Founder Lab',
        body: 'Откройте Founder Lab, чтобы протестировать запуск, получить отзывы ИИ-покупателей или показать проект сообществу.',
      },
      {
        title: 'Бустеры магазина',
        body: 'Добавляйте Co-Founder Twin, Haggle Bot, Secret Squad или Price Roulette в любой магазин одним кликом для роста продаж.',
      },
    ],
  },
  nl: {
    dir: 'ltr',
    headerTitle: 'Snelle Rondleiding',
    stepLabel: (c, t) => `Stap ${c} van ${t}`,
    back: 'Terug',
    next: 'Volgende',
    skip: 'Overslaan',
    finish: 'Start met bouwen',
    steps: [
      {
        title: 'Prompt- en ideeënvak',
        body: 'Typ wat je wilt bouwen—zoals een webshop, boekingsapp of 3D-game—of tik op Willekeurige build voor een verrassingsidee.',
      },
      {
        title: 'Directe Browser-OS',
        body: 'Geen login of API-sleutels nodig: onze volledige parallelle Endlock Browser OS draait gratis direct in je browser.',
      },
      {
        title: 'Live voorbeeld & veilige wijzigingen',
        body: 'Zie je app hier direct tot leven komen. Vraag altijd om kleine aanpassingen—met één klik op Ongedaan maken ga je terug.',
      },
      {
        title: 'Praat met AI',
        body: 'Tik op Praat met AI om hardop te brainstormen in jouw taal met een natuurlijke mannelijke of vrouwelijke stem.',
      },
      {
        title: 'Endlock Cloud',
        body: 'Open Endlock Cloud om je app live te zetten met een deelbare link, eigen domeinen te beheren en binnen 1 seconde te updaten.',
      },
      {
        title: 'Founder Lab',
        body: 'Open Founder Lab om je lancering te testen, feedback van AI-kopers te krijgen of je app te pitchen aan de community.',
      },
      {
        title: 'Winkelboosters',
        body: 'Voeg Co-Founder Twin, Haggle Bot, Secret Squad of Price Roulette met één klik toe om meer verkopen te stimuleren.',
      },
    ],
  },
  zh: {
    dir: 'ltr',
    headerTitle: '快速上手引导',
    stepLabel: (c, t) => `第 ${c} 步，共 ${t} 步`,
    back: '上一步',
    next: '下一步',
    skip: '跳过引导',
    finish: '开始创建',
    steps: [
      {
        title: '提示词与创意框',
        body: '输入你想创建的内容——如在线商店、预约应用或 3D 游戏——或点击随机生成获取惊喜创意。',
      },
      {
        title: '即时浏览器操作系统',
        body: '无需登录或 API 密钥，完整的并行 Endlock Browser OS 直接在浏览器中免费运行。',
      },
      {
        title: '实时预览与安全修改',
        body: '在这里实时查看你的应用。随时提出小幅修改——我们只改你要求的部分，并支持一键撤销。',
      },
      {
        title: '语音对话 AI',
        body: '点击与 AI 对话，用你的母语和自然的男声或女声随时头脑风暴。',
      },
      {
        title: 'Endlock Cloud',
        body: '打开 Endlock Cloud，将应用发布为可分享的真实链接、管理自定义域名并在 1 秒内推送更新。',
      },
      {
        title: 'Founder Lab',
        body: '打开 Founder Lab，压力测试你的上线流程、获取 AI 买家反馈或向社区路演你的应用。',
      },
      {
        title: '商店增长插件',
        body: '一键为任意商店添加 Co-Founder Twin、Haggle Bot、Secret Squad 或 Price Roulette 以提升转化率。',
      },
    ],
  },
  ja: {
    dir: 'ltr',
    headerTitle: 'クイックガイド',
    stepLabel: (c, t) => `ステップ ${c} / ${t}`,
    back: '戻る',
    next: '次へ',
    skip: 'スキップ',
    finish: '作成を始める',
    steps: [
      {
        title: 'プロンプトとアイデア欄',
        body: 'ネットショップ、予約アプリ、3Dゲームなど作りたいものを入力するか、ランダム作成でサプライズアイデアを試せます。',
      },
      {
        title: '高速ブラウザ OS',
        body: 'ログインも API キーも不要。完全な並列 Endlock Browser OS がブラウザ内で無料で動作します。',
      },
      {
        title: 'ライブプレビューと安全な編集',
        body: 'アプリがリアルタイムで動く様子を確認できます。必要な部分だけ修正し、ワンクリックで元に戻せます。',
      },
      {
        title: 'AI と音声で話す',
        body: 'AI と話すをタップすると、自然な男性または女性の声で母国語のままアイデアを相談できます。',
      },
      {
        title: 'Endlock Cloud',
        body: 'Endlock Cloud を開いて共有可能なライブURLへ公開し、独自ドメイン管理や1秒未満の更新が行えます。',
      },
      {
        title: 'Founder Lab',
        body: 'Founder Lab で公開前のテスト、AIショッパーからのフィードバック、コミュニティへのピッチが可能です。',
      },
      {
        title: 'ストアブースター',
        body: 'Co-Founder Twin、Haggle Bot、Secret Squad、Price Roulette をワンクリックで追加して売上を伸ばせます。',
      },
    ],
  },
  pt: {
    dir: 'ltr',
    headerTitle: 'Guia Rápido Interativo',
    stepLabel: (c, t) => `Passo ${c} de ${t}`,
    back: 'Voltar',
    next: 'Próximo',
    skip: 'Pular guia',
    finish: 'Começar a criar',
    steps: [
      {
        title: 'Caixa de ideias e prompts',
        body: 'Digite o que deseja criar—como uma loja virtual, app de agendamento ou jogo 3D—ou toque em Criação aleatória.',
      },
      {
        title: 'SO Instantâneo no Navegador',
        body: 'Sem login nem chaves de API: todo o motor paralelo Endlock Browser OS roda de graça no seu navegador.',
      },
      {
        title: 'Prévia ao vivo e edições seguras',
        body: 'Veja seu app ganhar vida aqui. Peça pequenos ajustes quando quiser—só mudamos o que você pedir e dá para desfazer em um clique.',
      },
      {
        title: 'Falar com a IA',
        body: 'Toque em Falar com a IA para trocar ideias em voz alta no seu idioma com voz natural masculina ou feminina.',
      },
      {
        title: 'Endlock Cloud',
        body: 'Abra o Endlock Cloud para publicar seu app em um link real, gerenciar domínios próprios e atualizar em menos de 1 segundo.',
      },
      {
        title: 'Founder Lab',
        body: 'Abra o Founder Lab para testar seu lançamento, receber feedback de compradores IA ou apresentar seu app à comunidade.',
      },
      {
        title: 'Boosters da loja',
        body: 'Adicione Co-Founder Twin, Haggle Bot, Secret Squad ou Price Roulette a qualquer loja em um clique para aumentar as vendas.',
      },
    ],
  },
  it: {
    dir: 'ltr',
    headerTitle: 'Tour Guidato Veloce',
    stepLabel: (c, t) => `Passo ${c} di ${t}`,
    back: 'Indietro',
    next: 'Avanti',
    skip: 'Salta tour',
    finish: 'Inizia a creare',
    steps: [
      {
        title: 'Casella idee e prompt',
        body: 'Scrivi ciò che vuoi creare—come un negozio online, un’app di prenotazione o un gioco 3D—oppure tocca Creazione casuale.',
      },
      {
        title: 'OS Istantaneo nel Browser',
        body: 'Nessun login o chiave API: l’intero motore parallelo Endlock Browser OS gira gratis direttamente nel browser.',
      },
      {
        title: 'Anteprima live e modifiche sicure',
        body: 'Guarda la tua app prendere vita qui. Chiedi piccole modifiche—cambiamo solo ciò che richiedi con Annulla in un clic.',
      },
      {
        title: 'Parla con l’IA',
        body: 'Tocca Parla con l’IA per fare brainstorming ad alta voce nella tua lingua con una voce naturale maschile o femminile.',
      },
      {
        title: 'Endlock Cloud',
        body: 'Apri Endlock Cloud per pubblicare la tua app su un link reale, gestire domini personalizzati e aggiornare in meno di 1 secondo.',
      },
      {
        title: 'Founder Lab',
        body: 'Apri Founder Lab per testare il lancio, ricevere feedback da acquirenti IA o presentare la tua app alla community.',
      },
      {
        title: 'Booster del negozio',
        body: 'Aggiungi Co-Founder Twin, Haggle Bot, Secret Squad o Price Roulette a qualsiasi negozio in un clic per aumentare le vendite.',
      },
    ],
  },
};

const STEP_ICONS = [Sparkles, KeyRound, Play, Mic, Cloud, GraduationCap, Zap] as const;

export const GuidedTourModal: React.FC<GuidedTourModalProps> = ({ open, lang, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const localeKey: TourLangKey = (lang in TOUR_COPY ? lang : 'en') as TourLangKey;
  const bundle = TOUR_COPY[localeKey];
  const total = bundle.steps.length;
  const current = bundle.steps[stepIndex] || bundle.steps[0];
  const StepIcon = STEP_ICONS[stepIndex] || Sparkles;
  const progressPct = Math.round(((stepIndex + 1) / total) * 100);

  useEffect(() => {
    if (open) setStepIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
      else if (ev.key === 'ArrowRight') setStepIndex((i) => Math.min(total - 1, i + 1));
      else if (ev.key === 'ArrowLeft') setStepIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, total]);

  if (!open) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === total - 1;
  const isRtl = bundle.dir === 'rtl';

  return (
    <div
      dir={bundle.dir}
      className="fixed inset-0 z-[195] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={bundle.headerTitle}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-900/15 bg-white shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-900/15 bg-[#F8FAFC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7C3AED] text-white">
              <Compass size={16} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">{bundle.headerTitle}</h2>
              <p className="font-mono text-[11px] font-semibold text-[#2563EB] tabular-nums">
                {bundle.stepLabel(stepIndex + 1, total)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bundle.skip}
            className="rounded-lg border border-slate-900/15 bg-white p-1.5 text-slate-500 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 w-full bg-slate-100">
          <div
            className="h-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#7C3AED]/20 bg-[#7C3AED]/10 text-[#7C3AED]">
              <StepIcon size={22} />
            </div>
            <div className="min-w-0 space-y-2">
              <h3 className="text-base font-extrabold text-slate-900">{current.title}</h3>
              <p className="text-sm leading-relaxed text-slate-600">{current.body}</p>
            </div>
          </div>

          {/* Step dots */}
          <div className="flex items-center justify-center gap-2 pt-1">
            {bundle.steps.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={bundle.stepLabel(idx + 1, total)}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-6 bg-[#7C3AED]'
                    : idx < stepIndex
                      ? 'w-2 bg-[#2563EB]/60'
                      : 'w-2 bg-slate-200 hover:bg-slate-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/15 bg-[#F8FAFC] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-slate-500 transition hover:text-slate-900"
          >
            {bundle.skip}
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
              >
                {isRtl ? <ArrowRight size={13} /> : <ArrowLeft size={13} />}
                <span>{bundle.back}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) onClose();
                else setStepIndex((i) => Math.min(total - 1, i + 1));
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#6D28D9]"
            >
              <span>{isLast ? bundle.finish : bundle.next}</span>
              {!isLast && (isRtl ? <ArrowLeft size={13} /> : <ArrowRight size={13} />)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
