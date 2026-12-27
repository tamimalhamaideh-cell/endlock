import type { CreationType } from '@/types';

export interface QuickPolishChip {
  id: 'upgrade-ui' | 'theme-toggle' | 'fix-mobile' | 'add-animations';
  label: string;
  prompt: string;
}

export const QUICK_POLISH_CHIPS: QuickPolishChip[] = [
  {
    id: 'upgrade-ui',
    label: '✨ Upgrade UI',
    prompt:
      'Upgrade the UI polish significantly: refine spacing, visual hierarchy, card elevation, modern SaaS typography, crisp border contrast, balanced header/actions, and clean hover states while preserving all existing functionality.',
  },
  {
    id: 'theme-toggle',
    label: '🌓 Dark/Light Toggle',
    prompt:
      'Add a working Dark / Light theme toggle button in the top header that switches the entire app cleanly between a crisp light theme and a sleek dark slate theme, persisting the selected theme in localStorage.',
  },
  {
    id: 'fix-mobile',
    label: '📱 Fix Mobile Layout',
    prompt:
      'Optimize the entire layout for mobile viewports (390px) and tablets (768px): eliminate horizontal overflow, stack grids gracefully on small screens, make buttons touch-friendly (44px+ tap targets), and ensure modals/menus fit cleanly.',
  },
  {
    id: 'add-animations',
    label: '⚡ Add Animations',
    prompt:
      'Add smooth, tasteful micro-interactions and animations: subtle entrance transitions, interactive button press feedback, smooth modal/tab fades, and polished hover elevations using performant CSS transitions without cluttering the UX.',
  },
];

export const GAME_GENRES = [
  'open_world_racing',
  'football_sports_11v11',
  'boss_arena_action_rpg',
  'battle_royale_shooter',
  'parkour_obby_runner',
  'interactive_story_quest',
  'multiplayer_webrtc_32p',
] as const;

export const APP_ARCHETYPES = [
  'saudi_ecommerce_vat_mada',
  'booking_saas_clinic_court',
  'crm_kanban_analytics',
  'ai_study_community',
  'offline_html_share_link',
] as const;

export type GameGenreId = (typeof GAME_GENRES)[number];
export type AppArchetypeId = (typeof APP_ARCHETYPES)[number];

function detectDomainHint(text: string, creationType?: CreationType | null): {
  category: 'game' | 'dashboard' | 'landing' | 'tool' | 'app';
  archetype: GameGenreId | AppArchetypeId | 'general';
  sections: string;
  interactions: string;
} {
  const lower = text.toLowerCase();

  // 7 Game Genres
  if (/\b(football|soccer|11v11|stadium|penalty|fifa|fc\s?\d+|sports|basketball|كورة|كرة\s*قدم|ملعب)\b/i.test(text)) {
    return {
      category: 'game',
      archetype: 'football_sports_11v11',
      sections:
        'Full-viewport 3D stadium pitch with 11v11 AI teammates & opponents, broadcast TV camera, scoreboard HUD (clock, home/away score, stamina), and instant Play/Replay overlay.',
      interactions:
        'Responsive pass/shoot/sprint/tackle controls (keyboard + touch), SpatialHashGrid O(1) ball/player collision, FlavorSeasoningEngine goal freeze & celebration bursts, and animated CutsceneDirector replay.',
    };
  }
  if (/\b(multiplayer|pvp|co-?op|room|lobby|webrtc|32\s*p|online|versus|party|أونلاين|جماعي|متعدد)\b/i.test(text)) {
    return {
      category: 'game',
      archetype: 'multiplayer_webrtc_32p',
      sections:
        '3D lobby with 6-character room code join/host, live player roster (2–32P WebRTC mesh), synchronized scoreboard HUD, and spectator/reconnect overlay.',
      interactions:
        'PeerSyncEngine delta-compressed state sync, client-side prediction & interpolation, ghost replays, and graceful offline bot fallback when solo.',
    };
  }
  if (/\b(battle\s*royale|shooter|fps|tps|sniper|gun|zombies?|arena\s*shooter|warzone|fortnite|شوتر|تصويب|باتل\s*رويال)\b/i.test(text)) {
    return {
      category: 'game',
      archetype: 'battle_royale_shooter',
      sections:
        'Shrinking storm-zone arena, tactical minimap, ammo/shield/kills HUD, crisp reticle, loot drops, and victory/elimination summary screen.',
      interactions:
        'Smooth aiming + shoot/reload/dash controls, hit-stop micro-freezes, floating damage popups, SpatialHashGrid O(1) projectile/loot checks, and directional audio feedback.',
    };
  }
  if (/\b(boss|souls|rpg|dungeon|sword|dragon|knight|arena|hack\s*and\s*slash|بوس|أرينا|سيوف|تنين|أكشن)\b/i.test(text)) {
    return {
      category: 'game',
      archetype: 'boss_arena_action_rpg',
      sections:
        'Atmospheric boss arena with telegraphed ground AoE rings, player HP/stamina/mana bars, multi-phase boss health bar, combo counter, and victory loot modal.',
      interactions:
        'Dodge roll i-frames, light/heavy combo chains, parry timing, 40ms hit-stop freezes, floating damage numbers, and dramatic boss-phase CutsceneDirector cameras.',
    };
  }
  if (/\b(parkour|obby|runner|platformer|climb|jump|tower|endless|باركور|أوبي|قفز|جري)\b/i.test(text)) {
    return {
      category: 'game',
      archetype: 'parkour_obby_runner',
      sections:
        'Skyline obstacle course with checkpoints, moving/crumbling platforms, height/timer/best-time HUD, and 1-tap respawn/restart.',
      interactions:
        'Coyote time + jump buffering, wall-run/dash feel, speed lines, SpatialHashGrid O(1) checkpoint/hazard checks, and ghost best-run racing.',
    };
  }
  if (/\b(story|quest|campaign|adventure|mystery|dialogue|npc|detective|visual\s*novel|قصة|مغامرة|مهمة|حوار)\b/i.test(text)) {
    return {
      category: 'game',
      archetype: 'interactive_story_quest',
      sections:
        'Explorable 3D/2.5D scene with 3D quest waypoints, StoryAndQuestDirector branching NPC dialogue modal with portraits & AR/EN subtitles, chapter tracker, and animated CutsceneDirector intros.',
      interactions:
        'Branching choices that alter quests/reputation, multi-chapter objectives, CulturalWorldDirector radio & reactive narration, and persistent checkpoint saves.',
    };
  }
  if (
    creationType === 'game' ||
    /\b(game|open\s*world|city|racing|drift|car|highway|riyadh|dubai|gta|arcade|puzzle|snake|tetris|chess|لعبة|سباق|هجولة|دريفت|مدينة|عالم\s*مفتوح)\b/i.test(text)
  ) {
    return {
      category: 'game',
      archetype: 'open_world_racing',
      sections:
        'Full-viewport 3D city/track with CinematicBootLoader & auto-generated metallic emblem, speedometer/drift/nitro/minimap HUD, traffic & AI rivals, and crisp lobby/garage screen.',
      interactions:
        'Locked 60–120 FPS vehicle physics with drift tire smoke trails, speed lines, combo multipliers, multi-cylinder engine audio, SpatialHashGrid O(1) collisions, and localStorage high-score/tune persistence.',
    };
  }

  // 5 Enterprise App Archetypes
  if (/\b(ecommerce|e-commerce|store|shop|vat|mada|cart|checkout|catalog|invoice|متجر|تسوق|سلة|ضريبة|مدى|فاتورة)\b/i.test(text)) {
    return {
      category: 'app',
      archetype: 'saudi_ecommerce_vat_mada',
      sections:
        'Modern storefront header with AR/EN RTL toggle, AppRBACEngine role switcher (Admin/Staff/Customer), product catalog grid, slide-over cart, Mada/Apple Pay checkout flow, and SAR + 15% KSA VAT QR tax invoice view.',
      interactions:
        'AppLedgerMath exact integer VAT math, AppCheckoutEngine payment state machine, AppIntegrityVault PII masking & audit log, and persistent cart/order ledger.',
    };
  }
  if (/\b(clinic|court|padel|salon|hotel|booking|appointment|reservation|calendar|schedule|عيادة|حجز|ملعب\s*بادل|مواعيد|تقويم)\b/i.test(text)) {
    return {
      category: 'app',
      archetype: 'booking_saas_clinic_court',
      sections:
        'Multi-role booking portal with live Calendar widget, service/practitioner/court selector, slot availability grid, booking confirmation with VAT QR receipt, and Staff schedule view.',
      interactions:
        'AppWorkflowFSM booking lifecycle (Pending → Confirmed → Checked-In → Completed), conflict prevention, Mada/Apple Pay checkout stub, and CSV/JSON export.',
    };
  }
  if (/\b(dashboard|analytics|crm|admin|tracker|finance|budget|kanban|metrics|monitor|erp|ledger|لوحة\s*تحكم|تحليلات|كانبان|مبيعات|محاسبة)\b/i.test(text)) {
    return {
      category: 'dashboard',
      archetype: 'crm_kanban_analytics',
      sections:
        'Executive header with search, AppRBACEngine role switcher, KPI summary cards, live Charts, interactive Kanban pipeline board, and 5,000-row virtualized data ledger.',
      interactions:
        'AppWorkflowFSM status transitions, instant search & filters, AppCloudBridge persistence + CSV/JSON export, and AppIntegrityVault audit logging.',
    };
  }
  if (/\b(study|flashcard|course|lms|community|forum|tutor|quiz|notes|education|تعليم|دراسة|مجتمع|مذاكرة|اختبار)\b/i.test(text)) {
    return {
      category: 'app',
      archetype: 'ai_study_community',
      sections:
        'Course/community hub with module progress tracker, interactive flashcards/quiz workspace, discussion feed, saved notes, and EmbeddedAppAI domain helper panel.',
      interactions:
        'Zero-key client-side EmbeddedAppAI study assistant, spaced-repetition tracking, streak counters, Arabic RTL/English LTR toggle, and persistent progress storage.',
    };
  }
  if (/\b(offline|html|share|export|portable|calculator|converter|timer|pomodoro|generator|editor|formatter|tool|أداة|تصدير|مشاركة)\b/i.test(text)) {
    return {
      category: 'tool',
      archetype: 'offline_html_share_link',
      sections:
        'Self-contained focused workspace card with structured inputs, instant live preview/output panel, 1-click offline .HTML export, and Live Share Link (?app=<id>) actions.',
      interactions:
        'Zero-lag reactive updates, SafeSandboxStorage persistence, copy/export/import .JSON snapshot support, and crisp responsive layout.',
    };
  }

  return {
    category: lower.includes('landing') || lower.includes('portfolio') ? 'landing' : 'app',
    archetype: 'general',
    sections:
      'Clean top navigation header with primary CTA, organized summary bar, main interactive workspace grid/list with search and status filters, and slide-over/modal creation form.',
    interactions:
      'Full interactive CRUD (add, edit, complete/toggle, filter, search, delete), clear empty states, instant toast feedback, and SafeSandboxStorage persistence.',
  };
}

/**
 * Transforms a brief prompt (e.g. "make a task app") into a structured, high-craft
 * UI/UX specification without making an extra LLM round-trip.
 */
export function enhanceUserPrompt(
  rawPrompt: string,
  options?: { isExistingProject?: boolean; creationType?: CreationType | null }
): string {
  const trimmed = rawPrompt.trim();
  if (!trimmed) return '';

  // Avoid double-wrapping if already structured by the enhancer
  if (trimmed.includes('Layout & Sections:') && trimmed.includes('Visual System:')) {
    return trimmed;
  }

  const hint = detectDomainHint(trimmed, options?.creationType);

  if (options?.isExistingProject) {
    return [
      `Upgrade Request: ${trimmed}`,
      '',
      'Visual & Layout Polish:',
      '- Preserve existing working features while elevating visual hierarchy, card spacing, contrast, and typography.',
      '- Ensure clean mobile (375px), tablet (1024px), and desktop responsiveness using modern Tailwind CSS.',
      '',
      'Interactive States & Micro-Interactions:',
      '- Add crisp hover/active transitions, clear loading/empty/success states, and smooth modal/panel feedback.',
    ].join('\n');
  }

  return [
    `Build: ${trimmed}`,
    `Archetype: ${hint.archetype}`,
    '',
    'Layout & Sections:',
    `- ${hint.sections}`,
    '',
    'Visual System:',
    '- Modern high-craft aesthetic with crisp Tailwind CSS styling, cohesive palette, generous whitespace, high-contrast typography, and elevated rounded cards.',
    '',
    'Interactive Features & States:',
    `- ${hint.interactions}`,
    '- Smooth micro-interactions (hover lift, subtle transitions, active button feedback) and zero-overflow responsive design across mobile (375px), tablet (1024px), and desktop.',
  ].join('\n');
}

/**
 * SmartPromptExpander — expands ultra-short 1–3 word prompts (English or Arabic)
 * across all 7 Game Genres and 5 Enterprise App Archetypes in < 5ms with zero API calls.
 */
export const SmartPromptExpander = {
  GAME_GENRES,
  APP_ARCHETYPES,
  detectArchetype(rawPrompt: string, creationType?: CreationType | null) {
    return detectDomainHint(rawPrompt, creationType).archetype;
  },
  expandShortPrompt(
    rawPrompt: string,
    options?: { creationType?: CreationType | null; language?: 'en' | 'ar'; force?: boolean }
  ): {
    expanded: string;
    wasExpanded: boolean;
    elapsedMs: number;
    wordCount: number;
    archetype: GameGenreId | AppArchetypeId | 'general';
  } {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const trimmed = rawPrompt.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
    const hint = detectDomainHint(trimmed, options?.creationType);
    const shouldExpand = Boolean(options?.force) || (words.length >= 1 && words.length <= 3);
    if (!shouldExpand || !trimmed) {
      const elapsedMs = Math.max(0, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
      return { expanded: trimmed, wasExpanded: false, elapsedMs, wordCount: words.length, archetype: hint.archetype };
    }

    const isAr = options?.language === 'ar' || /[\u0600-\u06FF]/.test(trimmed);
    const base = enhanceUserPrompt(trimmed, { creationType: options?.creationType });
    const localeSuffix = isAr
      ? '\n\nRTL & Arabic Support:\n- Use dir="rtl", Arabic typography, SAR currency with 15% VAT formatting where applicable, and clean Arabic/English toggle.'
      : '';
    const expanded = base + localeSuffix;
    const elapsedMs = Math.max(0, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
    return { expanded, wasExpanded: true, elapsedMs, wordCount: words.length, archetype: hint.archetype };
  },
};

if (typeof window !== 'undefined') {
  (window as unknown as { SmartPromptExpander?: typeof SmartPromptExpander }).SmartPromptExpander =
    SmartPromptExpander;
}

