/**
 * themeEngine.ts — Endlock Studio
 * 60-30-10 Executive Color Harmony & WCAG AA Contrast Lock
 * Automatically enforces legible #FFFFFF or #0F172A text on every button & badge.
 */

export type ExecutiveThemeId =
  | 'royal_emerald_gold'
  | 'obsidian_electric_cyan'
  | 'warm_alabaster_terracotta'
  | 'clinical_slate_cobalt';

export interface ExecutiveThemePalette {
  id: ExecutiveThemeId;
  name: string;
  isDarkSurface: boolean;
  /** 60% Primary Canvas */
  primary60: string;
  /** 30% Elevated Card / Navigation Surface */
  surface30: string;
  /** Border harmonizing with 30% surface */
  border30: string;
  /** Muted secondary copy with guaranteed >= 4.5:1 against surface30 */
  mutedText: string;
  /** High-contrast primary copy against primary60/surface30 */
  bodyText: string;
  /** 10% Dominant Accent */
  accent10: string;
  /** Complementary Secondary Highlight */
  accentSecondary: string;
  /** WCAG AA locked text color on accent10 buttons/badges */
  onAccentText: '#FFFFFF' | '#0F172A';
  /** WCAG AA locked text color on accentSecondary badges */
  onSecondaryText: '#FFFFFF' | '#0F172A';
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = String(hex || '#0F172A').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return [r, g, b];
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

export function pickAccessibleTextColor(bgHex: string): '#FFFFFF' | '#0F172A' {
  const whiteContrast = getContrastRatio('#FFFFFF', bgHex);
  const slateContrast = getContrastRatio('#0F172A', bgHex);
  return whiteContrast >= slateContrast ? '#FFFFFF' : '#0F172A';
}

const RAW_THEMES: Array<Omit<ExecutiveThemePalette, 'onAccentText' | 'onSecondaryText'>> = [
  {
    id: 'royal_emerald_gold',
    name: 'Royal Emerald & Gold',
    isDarkSurface: true,
    primary60: '#071411',
    surface30: '#0E241E',
    border30: '#1C3F35',
    bodyText: '#F8FAFC',
    mutedText: '#CBD5E1',
    accent10: '#047857',
    accentSecondary: '#D97706',
  },
  {
    id: 'obsidian_electric_cyan',
    name: 'Obsidian & Electric Cyan',
    isDarkSurface: true,
    primary60: '#090D16',
    surface30: '#111827',
    border30: '#1F2937',
    bodyText: '#F8FAFC',
    mutedText: '#CBD5E1',
    accent10: '#0891B2',
    accentSecondary: '#38BDF8',
  },
  {
    id: 'warm_alabaster_terracotta',
    name: 'Warm Alabaster & Terracotta',
    isDarkSurface: false,
    primary60: '#FAF7F2',
    surface30: '#FFFFFF',
    border30: '#E7E0D6',
    bodyText: '#0F172A',
    mutedText: '#475569',
    accent10: '#C2410C',
    accentSecondary: '#0F766E',
  },
  {
    id: 'clinical_slate_cobalt',
    name: 'Clinical Slate & Cobalt',
    isDarkSurface: false,
    primary60: '#F8FAFC',
    surface30: '#FFFFFF',
    border30: '#CBD5E1',
    bodyText: '#0F172A',
    mutedText: '#475569',
    accent10: '#1D4ED8',
    accentSecondary: '#0369A1',
  },
];

export const EXECUTIVE_THEMES: Record<ExecutiveThemeId, ExecutiveThemePalette> = Object.fromEntries(
  RAW_THEMES.map((t) => [
    t.id,
    {
      ...t,
      onAccentText: pickAccessibleTextColor(t.accent10),
      onSecondaryText: pickAccessibleTextColor(t.accentSecondary),
    },
  ])
) as Record<ExecutiveThemeId, ExecutiveThemePalette>;

export const EXECUTIVE_THEME_LIST: ExecutiveThemePalette[] = Object.values(EXECUTIVE_THEMES);

export function getExecutiveTheme(id: ExecutiveThemeId): ExecutiveThemePalette {
  return EXECUTIVE_THEMES[id] || EXECUTIVE_THEMES.royal_emerald_gold;
}
