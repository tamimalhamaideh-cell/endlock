export type LanguageCode = 'en' | 'ar' | 'es' | 'fr' | 'de' | 'ja';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  label: string;
  nativeLabel: string;
  flag: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'ar', name: 'العربية', label: 'Arabic', nativeLabel: 'العربية', flag: 'AR', dir: 'rtl' },
  { code: 'en', name: 'English', label: 'English', nativeLabel: 'English', flag: 'EN', dir: 'ltr' },
  { code: 'es', name: 'Español', label: 'Spanish', nativeLabel: 'Español', flag: 'ES', dir: 'ltr' },
  { code: 'fr', name: 'Français', label: 'French', nativeLabel: 'Français', flag: 'FR', dir: 'ltr' },
  { code: 'de', name: 'Deutsch', label: 'German', nativeLabel: 'Deutsch', flag: 'DE', dir: 'ltr' },
  { code: 'ja', name: '日本語', label: 'Japanese', nativeLabel: '日本語', flag: 'JA', dir: 'ltr' },
];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return LANGUAGES.find(l => l.code === code) ?? LANGUAGES[1];
}

export interface TranslationKeys {
  landing: {
    headlinePre: string;
    headlineHighlight: string;
    subheading: string;
    buildGame: string;
  };
  sidebar: {
    tabPlan: string;
    tabBuild: string;
    tabProjects: string;
    tabChannel: string;
    tabPlay: string;
    tabArcadeFeed: string;
    tabAppStoreFeed: string;
    describeGame: string;
    describeApp: string;
    gamePlaceholder: string;
    appPlaceholder: string;
    promptPlaceholderGame: string;
    generating: string;
    generate: string;
    savingProject: string;
    projectSaved: string;
    saveFailed: string;
    settings: string;
  };
  examples: {
    game1: string;
    game2: string;
    game3: string;
    game4: string;
    game5: string;
    game6: string;
    app1: string;
    app2: string;
    app3: string;
    app4: string;
    app5: string;
    app6: string;
  };
  plan: {
    starterGame1: string;
    starterGame2: string;
    starterGame3: string;
    starterApp1: string;
    starterApp2: string;
    starterApp3: string;
    gameBrainstorm: string;
    appBrainstorm: string;
    gameBrainstormDesc: string;
    appBrainstormDesc: string;
    freeUnlimited: string;
    whatGame: string;
    whatApp: string;
    pickStarter: string;
    brainstorming: string;
    describeGameIdea: string;
    describeAppIdea: string;
  };
  preview: {
    localhostPreview: string;
    liveGamePreview: string;
    liveAppPreview: string;
    generatingGame: string;
    generatingApp: string;
    mayTakeSeconds: string;
    gameWillAppear: string;
    appWillAppear: string;
    describeGameToStart: string;
    describeAppToStart: string;
    describeGameLeft: string;
    describeAppLeft: string;
    happyWithGame: string;
    happyWithApp: string;
    shareOrSave: string;
    saveToDevice: string;
    save: string;
    publishToArcade: string;
    publishToAppStore: string;
  };
  error: {
    somethingWrong: string;
  };
  projects: {
    justNow: string;
    mAgo: string;
    hAgo: string;
    dAgo: string;
    wAgo: string;
    filterAll: string;
    filterGames: string;
    filterApps: string;
    title: string;
    savedGames: string;
    savedApps: string;
    projectCount: string;
    projectCountPlural: string;
    searchPlaceholder: string;
    loadingProjects: string;
    noProjects: string;
    noMatches: string;
    noProjectsDesc: string;
    noMatchesDesc: string;
    createFirstGame: string;
    createFirstApp: string;
    deleteConfirm: string;
    confirm: string;
    cancel: string;
    openInEditor: string;
    rename: string;
    delete: string;
  };
  publish: {
    toArcade: string;
    toAppStore: string;
    shareGame: string;
    shareApp: string;
    projectTitle: string;
    titlePlaceholderGame: string;
    titlePlaceholderApp: string;
    creatorName: string;
    creatorPlaceholder: string;
    publishing: string;
    publishNow: string;
  };
  settings: {
    aiConfig: string;
    language: string;
    changeLanguage: string;
    gotIt: string;
  };
  feed: {
    by: string;
    comments: string;
    noComments: string;
    beFirst: string;
    writeComment: string;
    arcadeFeed: string;
    appStoreFeed: string;
    trendingGames: string;
    popularApps: string;
    trending: string;
    yourPublishedGames: string;
    yourPublishedApps: string;
    new: string;
    communityGames: string;
    communityApps: string;
  };
  welcome: {
    title: string;
    subtitle: string;
    selectLanguage: string;
    continue: string;
  };
}

const en: TranslationKeys = {
  landing: {
    headlinePre: 'Build Anything',
    headlineHighlight: 'with AI',
    subheading: 'Describe any web app, SaaS tool, dashboard, website, calculator, or 2D/3D game — built live in seconds.',
    buildGame: 'Create App or Game',
  },
  sidebar: {
    tabPlan: 'Plan',
    tabBuild: 'Build',
    tabProjects: 'Projects',
    tabChannel: 'Your Channel',
    tabPlay: '🎮 Play',
    tabArcadeFeed: 'Showcase',
    tabAppStoreFeed: 'Showcase',
    describeGame: 'Describe what to build',
    describeApp: 'Describe what to build',
    gamePlaceholder: 'Describe any app, website, dashboard, tool, or game you want to build...',
    appPlaceholder: 'Describe any app, website, dashboard, tool, or game you want to build...',
    promptPlaceholderGame: 'Describe any app, website, tool, or game you want to build...',
    generating: 'Building...',
    generate: 'Build',
    savingProject: 'Saving project...',
    projectSaved: 'Project saved',
    saveFailed: 'Failed to save project',
    settings: 'Settings',
  },
  examples: {
    game1: 'Neon cyber snake with boost pads and combo multipliers',
    game2: 'Retro space invader shooter with boss waves and shield pickups',
    game3: 'Physics gravity-flip runner with procedural obstacles',
    game4: 'Top-down drift racer with lap timer and tire smoke trails',
    game5: 'Match-3 crystal puzzle with cascading combos',
    game6: 'Endless arcade brick breaker with multi-ball power-ups',
    app1: 'Habit tracker with daily streaks and weekly summary',
    app2: 'Pomodoro focus timer with ambient chimes and session log',
    app3: 'Tip & bill splitter calculator for groups',
    app4: 'Color palette generator with HEX, RGB, and copy buttons',
    app5: 'Markdown quick notes app with local autosave',
    app6: 'Universal unit converter with live search',
  },
  plan: {
    starterGame1: 'Architect a SaaS analytics dashboard with interactive charts and CSV export',
    starterGame2: 'Plan a multi-page client portal with bookings, invoices, and status filters',
    starterGame3: 'Design a 3D Three.js or 2D Phaser game with physics, upgrades, and spatial audio',
    starterApp1: 'Plan a minimalist daily habit & mood journal app',
    starterApp2: 'Design a clean personal budget and expense tracker UI',
    starterApp3: 'Outline features for a study flashcard web app',
    gameBrainstorm: 'Project Architect',
    appBrainstorm: 'Project Architect',
    gameBrainstormDesc: 'Plan architecture, state, UI flows, or physics before building',
    appBrainstormDesc: 'Plan architecture, state, UI flows, and features before building',
    freeUnlimited: 'Free & Unlimited',
    whatGame: 'What would you like to architect?',
    whatApp: 'What would you like to architect?',
    pickStarter: 'Pick a starter prompt or describe your own app, website, tool, or game below.',
    brainstorming: 'Planning architecture...',
    describeGameIdea: 'Describe your app, website, tool, or game idea...',
    describeAppIdea: 'Describe your app, website, tool, or game idea...',
  },
  preview: {
    localhostPreview: 'localhost:3000/preview',
    liveGamePreview: 'Live Preview',
    liveAppPreview: 'Live Preview',
    generatingGame: 'Building your project...',
    generatingApp: 'Building your project...',
    mayTakeSeconds: 'Architecting modular files and rendering live preview',
    gameWillAppear: 'Your live build will appear here',
    appWillAppear: 'Your live build will appear here',
    describeGameToStart: 'Describe any app, website, tool, or game on the left to build it live',
    describeAppToStart: 'Describe any app, website, tool, or game on the left to build it live',
    describeGameLeft: 'Describe what you want to build on the left and click Build',
    describeAppLeft: 'Describe what you want to build on the left and click Build',
    happyWithGame: 'Ready to ship your project?',
    happyWithApp: 'Ready to ship your project?',
    shareOrSave: 'Export .zip / .html or publish to Showcase.',
    saveToDevice: 'Export',
    save: 'Export',
    publishToArcade: 'Publish Project',
    publishToAppStore: 'Publish Project',
  },
  error: {
    somethingWrong: 'Something went wrong',
  },
  projects: {
    justNow: 'just now',
    mAgo: 'm ago',
    hAgo: 'h ago',
    dAgo: 'd ago',
    wAgo: 'w ago',
    filterAll: 'All',
    filterGames: 'Games',
    filterApps: 'Apps',
    title: 'Saved Projects',
    savedGames: 'Your saved apps, websites, tools, and games',
    savedApps: 'Your saved apps, websites, tools, and games',
    projectCount: 'project',
    projectCountPlural: 'projects',
    searchPlaceholder: 'Search saved projects...',
    loadingProjects: 'Loading projects...',
    noProjects: 'No saved projects yet',
    noMatches: 'No matching projects',
    noProjectsDesc: 'Build any web app, website, tool, or game and it will automatically appear here.',
    noMatchesDesc: 'Try a different search term or filter.',
    createFirstGame: 'Create First Project',
    createFirstApp: 'Create First Project',
    deleteConfirm: 'Delete this project?',
    confirm: 'Delete',
    cancel: 'Cancel',
    openInEditor: 'Open',
    rename: 'Rename',
    delete: 'Delete',
  },
  publish: {
    toArcade: 'Publish to Showcase',
    toAppStore: 'Publish to Showcase',
    shareGame: 'Share your AI-built app or game with the community feed',
    shareApp: 'Share your AI-built app or game with the community feed',
    projectTitle: 'Project Title',
    titlePlaceholderGame: 'e.g. TaskFlow Studio or Neon Drift',
    titlePlaceholderApp: 'e.g. HabitFlow Studio',
    creatorName: 'Creator Name',
    creatorPlaceholder: 'Your handle or name',
    publishing: 'Publishing...',
    publishNow: 'Publish Now',
  },
  settings: {
    aiConfig: 'AI Engine & Preferences',
    language: 'Language',
    changeLanguage: 'Choose your preferred interface language',
    gotIt: 'Done',
  },
  feed: {
    by: 'by',
    comments: 'Comments',
    noComments: 'No comments yet.',
    beFirst: 'Be the first to share feedback!',
    writeComment: 'Write a comment...',
    arcadeFeed: 'Community Showcase',
    appStoreFeed: 'Community Showcase',
    trendingGames: 'Explore AI-built web apps, tools, and 2D/3D games',
    popularApps: 'Explore AI-built web apps, tools, and 2D/3D games',
    trending: 'Trending',
    yourPublishedGames: 'Your Published Projects',
    yourPublishedApps: 'Your Published Projects',
    new: 'New',
    communityGames: 'Featured Apps & Games',
    communityApps: 'Featured Apps & Games',
  },
  welcome: {
    title: 'Welcome to Endlock AI',
    subtitle: 'Build full web apps, SaaS tools, dashboards, websites, calculators, and 2D/3D games in seconds.',
    selectLanguage: 'Select your language',
    continue: 'Continue',
  },
};

const ar: TranslationKeys = {
  ...en,
  landing: {
    headlinePre: 'ابنِ أي شيء',
    headlineHighlight: 'بالذكاء الاصطناعي',
    subheading: 'صف أي تطبيق ويب أو موقع أو لوحة تحكم أو حاسبة أو لعبة 2D/3D وشغله فوراً في متصفحك.',
    buildGame: 'إنشاء تطبيق أو لعبة',
  },
  sidebar: {
    ...en.sidebar,
    tabPlan: 'تخطيط',
    tabBuild: 'بناء',
    tabProjects: 'المشاريع',
    tabChannel: 'قناتك',
    tabPlay: '🎮 العب',
    tabArcadeFeed: 'المعرض',
    tabAppStoreFeed: 'المعرض',
    describeGame: 'صف مشروعك',
    describeApp: 'صف مشروعك',
    generating: 'جارٍ البناء...',
    generate: 'بناء',
    savingProject: 'جارٍ الحفظ...',
    projectSaved: 'تم حفظ المشروع',
    saveFailed: 'فشل الحفظ',
    settings: 'الإعدادات',
  },
  settings: {
    aiConfig: 'محرك الذكاء الاصطناعي والتفضيلات',
    language: 'اللغة',
    changeLanguage: 'اختر لغة الواجهة المفضلة لديك',
    gotIt: 'تم',
  },
  welcome: {
    title: 'مرحباً بك في Endlock AI',
    subtitle: 'ابنِ تطبيقات ويب كاملة ومواقع وأدوات وألعاباً تفاعلية في ثوانٍ.',
    selectLanguage: 'اختر لغتك',
    continue: 'متابعة',
  },
};

const es: TranslationKeys = {
  ...en,
  landing: {
    headlinePre: 'Crea lo que quieras',
    headlineHighlight: 'con IA',
    subheading: 'Describe cualquier app web, herramienta SaaS, sitio web, calculadora o juego 2D/3D al instante.',
    buildGame: 'Crear App o Juego',
  },
  welcome: {
    title: 'Bienvenido a Endlock AI',
    subtitle: 'Crea aplicaciones web completas, herramientas, sitios y juegos 2D/3D en segundos.',
    selectLanguage: 'Selecciona tu idioma',
    continue: 'Continuar',
  },
};

const fr: TranslationKeys = {
  ...en,
  landing: {
    headlinePre: 'Créez tout ce que vous voulez',
    headlineHighlight: "avec l'IA",
    subheading: 'Décrivez une application web, un outil SaaS, un site, une calculatrice ou un jeu 2D/3D et lancez-le instantanément.',
    buildGame: 'Créer App ou Jeu',
  },
  welcome: {
    title: 'Bienvenue sur Endlock AI',
    subtitle: 'Créez des applications web, outils SaaS, sites et jeux 2D/3D en quelques secondes.',
    selectLanguage: 'Choisissez votre langue',
    continue: 'Continuer',
  },
};

const de: TranslationKeys = {
  ...en,
  landing: {
    headlinePre: 'Baue alles',
    headlineHighlight: 'mit KI',
    subheading: 'Beschreibe jede Web-App, jedes SaaS-Tool, jede Website, jeden Rechner oder jedes 2D/3D-Spiel live im Browser.',
    buildGame: 'App oder Spiel erstellen',
  },
  welcome: {
    title: 'Willkommen bei Endlock AI',
    subtitle: 'Erstelle Web-Apps, SaaS-Tools, Dashboards und 2D/3D-Spiele in Sekunden.',
    selectLanguage: 'Sprache auswählen',
    continue: 'Weiter',
  },
};

const ja: TranslationKeys = {
  ...en,
  landing: {
    headlinePre: 'AIで何でも',
    headlineHighlight: '構築しよう',
    subheading: 'Webアプリ、SaaSツール、サイト、計算機、2D/3Dゲームまでプロンプト1つで即座に構築。',
    buildGame: 'アプリ・ゲームを作成',
  },
  welcome: {
    title: 'Endlock AI へようこそ',
    subtitle: '数秒で本格的なWebアプリ、ダッシュボード、2D/3Dゲームを作成できます。',
    selectLanguage: '言語を選択',
    continue: '続ける',
  },
};

export const translations: Record<LanguageCode, TranslationKeys> = {
  en,
  ar,
  es,
  fr,
  de,
  ja,
};
