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

function detectDomainHint(text: string, creationType?: CreationType | null): {
  category: 'game' | 'dashboard' | 'landing' | 'tool' | 'app';
  sections: string;
  interactions: string;
} {
  const lower = text.toLowerCase();

  if (
    creationType === 'game' ||
    /\b(game|shooter|arcade|platformer|rpg|puzzle|snake|tetris|chess|racing|runner)\b/.test(lower)
  ) {
    return {
      category: 'game',
      sections:
        'Full-viewport responsive HTML5 Canvas + clean floating HUD (score, lives/health, level, sound toggle), centered start overlay with 1-click Play, and crisp restart screen.',
      interactions:
        'Smooth 60fps requestAnimationFrame loop, responsive keyboard + touch/mouse controls, juicy particle effects, Web Audio API SFX wrapped in try/catch on user gesture, and localStorage high-score persistence.',
    };
  }

  if (
    /\b(dashboard|analytics|crm|admin|tracker|finance|budget|kanban|metrics|monitor)\b/.test(lower)
  ) {
    return {
      category: 'dashboard',
      sections:
        'Top app header with search & quick actions, KPI summary stat cards, interactive data visualizations or charts, filterable table/board view, and slide-over detail/create modal.',
      interactions:
        'Real create/edit/delete flows, instant search and category filters, clean empty states, toast feedback, and persistent storage (localStorage or window.EndlockDB for shared items).',
    };
  }

  if (
    /\b(landing|portfolio|agency|marketing|showcase|saas site|website|homepage|store|shop)\b/.test(lower)
  ) {
    return {
      category: 'landing',
      sections:
        'Sticky glass navigation bar, high-impact hero section with primary CTA, bento feature grid, interactive live preview/pricing toggle, testimonials/social proof, and clean footer.',
      interactions:
        'Interactive billing/tab switchers, working contact/newsletter form with validation & confirmation state, smooth section scrolling, and responsive mobile drawer navigation.',
    };
  }

  if (
    /\b(calculator|converter|timer|pomodoro|generator|editor|formatter|tool|quiz)\b/.test(lower)
  ) {
    return {
      category: 'tool',
      sections:
        'Focused single-screen workspace card with clear header, structured input controls on one side, live instant output/preview panel with copy/export actions, and saved history drawer.',
      interactions:
        'Instant zero-lag live recalculation, preset examples, keyboard shortcuts, copy-to-clipboard feedback toast, and localStorage saved history.',
    };
  }

  return {
    category: 'app',
    sections:
      'Clean top navigation header with primary CTA, organized summary bar, main interactive workspace grid/list with search and status filters, and slide-over/modal creation form.',
    interactions:
      'Full interactive CRUD (add, edit, complete/toggle, filter, search, delete), clear empty states, instant toast feedback, and automatic localStorage persistence.',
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
      '- Ensure clean mobile (390px), tablet (768px), and desktop responsiveness using modern Tailwind CSS.',
      '',
      'Interactive States & Micro-Interactions:',
      '- Add crisp hover/active transitions, clear loading/empty/success states, and smooth modal/panel feedback.',
    ].join('\n');
  }

  return [
    `Build: ${trimmed}`,
    '',
    'Layout & Sections:',
    `- ${hint.sections}`,
    '',
    'Visual System:',
    '- Modern SaaS aesthetic with crisp Tailwind CSS styling, cohesive indigo/slate/emerald accent palette, generous whitespace, high-contrast typography, and elevated rounded cards.',
    '',
    'Interactive Features & States:',
    `- ${hint.interactions}`,
    '- Smooth micro-interactions (hover lift, subtle transitions, active button feedback) and zero-overflow responsive design across mobile (390px), tablet (768px), and desktop.',
  ].join('\n');
}
