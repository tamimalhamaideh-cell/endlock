export const WELCOME_BUILD_CREDITS = 6.0;
export const REWARDED_AD_CREDITS = 3.0;
export const BUILD_CREDITS_STORAGE_KEY = 'endlock_build_credits';
export const LAST_RESET_DATE_STORAGE_KEY = 'lastResetDate';

const creditListeners = new Set<() => void>();

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface MidnightCountdown {
  hours: number;
  minutes: number;
  diffMs: number;
}

export function getTimeUntilLocalMidnight(now = new Date()): MidnightCountdown {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMinutes = diffMs > 0 ? Math.max(1, Math.ceil(diffMs / 60000)) : 0;
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
    diffMs,
  };
}

export function roundCredits(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value * 10) / 10);
}

export function formatCredits(value: number): string {
  return roundCredits(value).toFixed(1);
}

function notifyBuildCreditListeners(): void {
  creditListeners.forEach(listener => {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  });
}

function syncDailyResetStorage(): { credits: number; didReset: boolean } {
  const today = getLocalDateString();
  try {
    const raw = localStorage.getItem(BUILD_CREDITS_STORAGE_KEY);
    const storedDate = localStorage.getItem(LAST_RESET_DATE_STORAGE_KEY);

    if (raw === null) {
      localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, WELCOME_BUILD_CREDITS.toFixed(1));
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, today);
      return { credits: WELCOME_BUILD_CREDITS, didReset: true };
    }

    if (!storedDate) {
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, today);
    } else if (storedDate !== today) {
      localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, WELCOME_BUILD_CREDITS.toFixed(1));
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, today);
      return { credits: WELCOME_BUILD_CREDITS, didReset: true };
    }

    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, WELCOME_BUILD_CREDITS.toFixed(1));
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, today);
      return { credits: WELCOME_BUILD_CREDITS, didReset: true };
    }

    return { credits: roundCredits(parsed), didReset: false };
  } catch {
    return { credits: WELCOME_BUILD_CREDITS, didReset: false };
  }
}

export function checkAndApplyDailyCreditReset(): boolean {
  const { didReset } = syncDailyResetStorage();
  if (didReset) {
    notifyBuildCreditListeners();
  }
  return didReset;
}

export function getStoredBuildCredits(): number {
  return syncDailyResetStorage().credits;
}

export function setStoredBuildCredits(nextAmount: number): number {
  const safe = roundCredits(nextAmount);
  try {
    localStorage.setItem(BUILD_CREDITS_STORAGE_KEY, safe.toFixed(1));
    if (!localStorage.getItem(LAST_RESET_DATE_STORAGE_KEY)) {
      localStorage.setItem(LAST_RESET_DATE_STORAGE_KEY, getLocalDateString());
    }
  } catch {
    // ignore storage quota errors
  }
  notifyBuildCreditListeners();
  return safe;
}

export function deductBuildCredits(cost: number): number {
  const current = getStoredBuildCredits();
  return setStoredBuildCredits(Math.max(0, current - Math.max(0, cost)));
}

export function addBuildCredits(amount: number): number {
  const current = getStoredBuildCredits();
  return setStoredBuildCredits(current + Math.max(0, amount));
}

export function subscribeBuildCreditUpdates(listener: () => void): () => void {
  creditListeners.add(listener);
  return () => {
    creditListeners.delete(listener);
  };
}

export type PromptCostTier = 'free' | 'standard' | 'medium' | 'heavy';

export interface PromptCostEstimate {
  cost: number;
  tier: PromptCostTier;
  badgeText: string;
  tierHint: string;
  isFree: boolean;
}

export interface PromptCostOptions {
  mode?: 'plan' | 'build';
  hasByokKey?: boolean;
  isFollowUp?: boolean;
  hasAttachments?: boolean;
}

// 6 Credits: Full multi-screen flagship platform or complex game with levels, power-ups, and leaderboards
const FLAGSHIP_PLATFORM_PATTERN =
  /\b(multi-?screen|flagship|marketplace|e-?commerce\s*(?:platform|store|site)|storefront\s*with\s*(?:cart|checkout)|saas\s*platform|erp\b|operating\s*system|web\s*os|desktop\s*os|social\s*(?:network|media\s*platform)|learning\s*management|lms\b|booking\s*platform|multi-?role|full[\s-]*platform|complete[\s-]*platform)\b/i;
const COMPLEX_GAME_MULTI_SYSTEM_PATTERN =
  /\b(3d\s*(?:game|world|rpg|shooter|racing|platformer)|three\.?js\s*(?:game|world)|webgl\s*(?:game|world)|full[\s-]*game|complete[\s-]*game|open[\s-]*world|roguelike|metroidvania|tower\s*defense|rpg\b|multiplayer|co-?op|pvp\b)\b/i;
const GAME_DEPTH_LEVELS_PATTERN = /\b(levels?|stages?|waves?|campaigns?|worlds?|dungeons?)\b/i;
const GAME_DEPTH_SYSTEMS_PATTERN =
  /\b(power-?ups?|upgrades?|boss(?:es|\s*fight|\s*battle)?|leaderboard|high[\s-]*score\s*(?:table|board)|achievements?|inventory|skill\s*tree|shop)\b/i;

// 5 Credits: Complex app with AI/BYOK, cloud database (EndlockDB / Supabase), or heavy multi-file edits
const AI_OR_BYOK_PATTERN =
  /\b(ai[\s-]*powered|byok|gemini|openai|openrouter|groq|kilo\s*ai|llm\b|chatbot|ai\s*assistant|ai\s*tutor|ai\s*writer|ai\s*coach|ai\s*generator|smart\s*summariz)\b/i;
const CLOUD_DB_OR_AUTH_PATTERN =
  /\b(endlockdb|supabase|firebase|firestore|postgres(?:ql)?|mysql|sqlite|sql\s*database|cloud\s*database|cloud\s*sync|real-?time\s*sync|user\s*auth(?:entication)?|login\s*(?:and|&)\s*(?:signup|register)|multi-?user|shared\s*database|oauth|webhook)\b/i;
const HEAVY_MULTI_FILE_EDIT_PATTERN =
  /\b(multi-?file|multiple\s*files|refactor\s*(?:the\s*)?(?:whole|entire|all)|rewrite\s*(?:everything|the\s*entire|all)|redesign\s*(?:the\s*)?(?:entire|whole|app)|rebuild\s*(?:from\s*scratch|the\s*entire|the\s*app)|overhaul|convert\s*(?:to|into)\s*(?:react|multi-?page|typescript))\b/i;

// 4 Credits: Full 2D arcade game with controls/audio OR multi-section app with search/storage
const ARCADE_2D_GAME_PATTERN =
  /\b(arcade|game|shooter|platformer|snake|tetris|pong|breakout|arkanoid|flappy|pac-?man|space\s*invaders|asteroids|chess|checkers|2048|minesweeper|sudoku|solitaire|memory\s*(?:game|match)|racing|runner|dodger|galaga|canvas\s*game|2d\s*game|side-?scroller|web\s*audio|sound\s*effects|sfx|controls|boss|sprite)\b/i;
const APP_STORAGE_OR_CRUD_PATTERN =
  /\b(localstorage|persist(?:ence|ent)?|crud\b|database|save\s*(?:data|tasks|items|notes|records|entries)|inventory|expense|budget|invoice|kanban|task\s*manager|crm\b|notes?\s*app|habit\s*tracker|fitness\s*tracker|recipe\s*book|project\s*manager|time\s*tracker|bookmark\s*manager|flashcards?)\b/i;
const APP_SEARCH_OR_SECTIONS_PATTERN =
  /\b(search|filter|sort|tags?|categor(?:y|ies)|multi-?section|sidebar|export\s*(?:csv|json|pdf))\b/i;

// 3 Credits: Interactive app with tabs, charts, or follow-up feature additions
const INTERACTIVE_TABS_OR_CHARTS_PATTERN =
  /\b(tabs?|dashboard|charts?|graphs?|analytics|recharts|histogram|pie\s*chart|bar\s*chart|line\s*chart|calendar|timeline|kanban|spreadsheet|markdown\s*editor|code\s*editor|music\s*player|video\s*player|whiteboard|drawing|paint|modal|settings\s*panel|dark\s*mode|theme\s*switcher|interactive|converter\s*with\s*history|calculator\s*with\s*history)\b/i;
const FOLLOW_UP_FEATURE_VERB_PATTERN =
  /\b(add|build|create|implement|include|integrate|support|upgrade|improve|enhance|new\s+(?:tab|section|chart|mode|feature|panel|modal|view|page|screen|level|power-?up|enemy|sound|animation))\b/i;

// 1 Credit: Tiny UI tweak, color/text edit, or simple single-widget tool
const TINY_TWEAK_PATTERN =
  /\b(tweak|typo|spelling|rename|reword|copy|heading|subheading|subtitle|label|caption|placeholder|font|typography|colou?r|palette|background\s*colou?r|gradient|spacing|padding|margin|gap|border|radius|shadow|opacity|align(?:ment)?|center|hide|swap\s*icon|change\s*(?:the\s*)?(?:title|name|text|icon|colou?r|font|size|button|theme)|make\s*(?:it|the\s*text|buttons?|header|card)\s*(?:bigger|smaller|bolder|brighter|darker|wider|taller|cleaner))\b/i;
const SINGLE_WIDGET_TOOL_PATTERN =
  /\b(stopwatch|timer|countdown|pomodoro|clock|world\s*clock|counter|tally|clicker|dice\s*roller|coin\s*flip|random\s*(?:number|picker|wheel)|colou?r\s*picker|unit\s*converter|currency\s*converter|bmi\s*calculator|tip\s*calculator|age\s*calculator|loan\s*calculator|password\s*generator|qr\s*code|word\s*counter|character\s*counter|single[\s-]*widget|simple\s*(?:calculator|converter|counter|timer|quiz))\b/i;

export function calculatePromptCost(
  promptText: string,
  options?: PromptCostOptions
): PromptCostEstimate {
  if (options?.mode === 'plan') {
    return {
      cost: 0,
      tier: 'free',
      badgeText: 'Free (0.0)',
      tierHint: 'Plan Mode brainstorming is always 100% free',
      isFree: true,
    };
  }

  if (options?.hasByokKey) {
    return {
      cost: 0,
      tier: 'free',
      badgeText: 'Free • BYOK',
      tierHint: 'Using your own account or API key (0.0 builds deducted)',
      isFree: true,
    };
  }

  const trimmed = promptText.trim();
  const isFollowUp = Boolean(options?.isFollowUp);
  const hasAttachments = Boolean(options?.hasAttachments);

  if (!trimmed) {
    const defaultCost = isFollowUp ? (hasAttachments ? 3 : 1) : hasAttachments ? 3 : 2;
    return {
      cost: defaultCost,
      tier: defaultCost >= 3 ? 'medium' : 'standard',
      badgeText: `⚡ ${defaultCost}`,
      tierHint: isFollowUp
        ? defaultCost === 1
          ? 'Tiny UI tweak or quick edit (1 credit)'
          : 'Follow-up addition with attachment (3 credits)'
        : 'Standard landing page or single-page app (2 credits)',
      isFree: false,
    };
  }

  // 6 Credits: Multi-screen flagship platform or complex game with levels, power-ups & leaderboards
  const isComplexDepthGame =
    ARCADE_2D_GAME_PATTERN.test(trimmed) &&
    GAME_DEPTH_LEVELS_PATTERN.test(trimmed) &&
    GAME_DEPTH_SYSTEMS_PATTERN.test(trimmed);
  if (
    FLAGSHIP_PLATFORM_PATTERN.test(trimmed) ||
    COMPLEX_GAME_MULTI_SYSTEM_PATTERN.test(trimmed) ||
    isComplexDepthGame
  ) {
    return {
      cost: 6,
      tier: 'heavy',
      badgeText: '⚡ 6',
      tierHint:
        'Flagship multi-screen platform or complex game with levels, power-ups & leaderboards (6 credits)',
      isFree: false,
    };
  }

  // 5 Credits: Complex app with AI/BYOK, cloud database (EndlockDB / Supabase), or heavy multi-file edits
  if (
    AI_OR_BYOK_PATTERN.test(trimmed) ||
    CLOUD_DB_OR_AUTH_PATTERN.test(trimmed) ||
    HEAVY_MULTI_FILE_EDIT_PATTERN.test(trimmed)
  ) {
    return {
      cost: 5,
      tier: 'heavy',
      badgeText: '⚡ 5',
      tierHint:
        'Complex app with AI/BYOK, cloud database (EndlockDB/Supabase), or heavy multi-file edits (5 credits)',
      isFree: false,
    };
  }

  // 4 Credits: Full 2D arcade game OR multi-section app with search + storage
  const isMultiSectionSearchStorage =
    (APP_STORAGE_OR_CRUD_PATTERN.test(trimmed) && APP_SEARCH_OR_SECTIONS_PATTERN.test(trimmed)) ||
    (/\bmulti-?section\b/i.test(trimmed) &&
      (APP_SEARCH_OR_SECTIONS_PATTERN.test(trimmed) || APP_STORAGE_OR_CRUD_PATTERN.test(trimmed)));

  const isSimpleSingleWidgetGame =
    /\b(dice\s*roller|coin\s*flip|tic-?tac-?toe|rock\s*paper\s*scissors)\b/i.test(trimmed) &&
    !GAME_DEPTH_SYSTEMS_PATTERN.test(trimmed) &&
    !/\b(audio|sound|sfx|levels?|arcade)\b/i.test(trimmed);

  if (
    (ARCADE_2D_GAME_PATTERN.test(trimmed) && !isSimpleSingleWidgetGame) ||
    isMultiSectionSearchStorage
  ) {
    return {
      cost: 4,
      tier: 'medium',
      badgeText: '⚡ 4',
      tierHint:
        'Full 2D arcade game with controls/audio or multi-section app with search & storage (4 credits)',
      isFree: false,
    };
  }

  // 1 Credit: Tiny UI tweak (when not requesting new features/tabs/charts) or simple single-widget tool
  const hasFeatureOrInteractiveScope =
    INTERACTIVE_TABS_OR_CHARTS_PATTERN.test(trimmed) ||
    APP_STORAGE_OR_CRUD_PATTERN.test(trimmed) ||
    /\b(landing\s*page|website|portfolio|agency|store|homepage)\b/i.test(trimmed);

  if (
    (TINY_TWEAK_PATTERN.test(trimmed) && !hasFeatureOrInteractiveScope && !hasAttachments) ||
    (SINGLE_WIDGET_TOOL_PATTERN.test(trimmed) && !hasFeatureOrInteractiveScope)
  ) {
    return {
      cost: 1,
      tier: 'standard',
      badgeText: '⚡ 1',
      tierHint: 'Tiny UI tweak, color/text edit, or simple single-widget tool (1 credit)',
      isFree: false,
    };
  }

  // 3 Credits: Interactive app with tabs, charts, or follow-up feature additions
  if (
    INTERACTIVE_TABS_OR_CHARTS_PATTERN.test(trimmed) ||
    APP_STORAGE_OR_CRUD_PATTERN.test(trimmed) ||
    (isFollowUp && (FOLLOW_UP_FEATURE_VERB_PATTERN.test(trimmed) || hasAttachments))
  ) {
    return {
      cost: 3,
      tier: 'medium',
      badgeText: '⚡ 3',
      tierHint: 'Interactive app with tabs/charts or follow-up feature addition (3 credits)',
      isFree: false,
    };
  }

  // Follow-up short edit without big feature keywords -> 1 Credit
  if (isFollowUp && !/\b(new\s+app|new\s+page|build\s+a\s+)/i.test(trimmed)) {
    return {
      cost: 1,
      tier: 'standard',
      badgeText: '⚡ 1',
      tierHint: 'Tiny UI tweak or quick follow-up adjustment (1 credit)',
      isFree: false,
    };
  }

  // 2 Credits: Standard landing page or basic single-page app
  return {
    cost: 2,
    tier: 'standard',
    badgeText: '⚡ 2',
    tierHint: 'Standard landing page or basic single-page app (2 credits)',
    isFree: false,
  };
}
