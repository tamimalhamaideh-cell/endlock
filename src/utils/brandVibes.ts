export type BrandVibeId =
  | 'cyberpunk-neon'
  | 'apple-minimalist'
  | 'retro-arcade'
  | 'brutalist-dark'
  | 'cozy-pastel';

export interface BrandVibePreset {
  id: BrandVibeId;
  label: string;
  shortLabel: string;
  swatchPrimary: string;
  swatchSecondary: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  secondary: string;
  border: string;
  radius: string;
  fontFamily: string;
  threeBg: number;
  threeFog: number;
  threeFogDensity: number;
  threeLight: number;
  promptInstruction: string;
}

export const BRAND_VIBES: BrandVibePreset[] = [
  {
    id: 'cyberpunk-neon',
    label: 'Cyberpunk Neon',
    shortLabel: 'Cyberpunk',
    swatchPrimary: '#00f5d4',
    swatchSecondary: '#ff2e93',
    bg: '#070815',
    surface: '#101228',
    text: '#f1f5ff',
    muted: '#94a3c8',
    accent: '#00f5d4',
    secondary: '#ff2e93',
    border: 'rgba(0, 245, 212, 0.28)',
    radius: '10px',
    fontFamily: "'Inter', system-ui, sans-serif",
    threeBg: 0x070815,
    threeFog: 0x120b2e,
    threeFogDensity: 0.022,
    threeLight: 0x00f5d4,
    promptInstruction:
      'Active Brand Vibe: Cyberpunk Neon — deep midnight void (#070815), crisp dark glass panels (#101228), glowing cyan (#00f5d4) and electric magenta (#ff2e93) accents, crisp 1px neon-tinted hairline borders, high contrast HUD/typography.',
  },
  {
    id: 'apple-minimalist',
    label: 'Apple Minimalist',
    shortLabel: 'Minimalist',
    swatchPrimary: '#0071e3',
    swatchSecondary: '#e5e7eb',
    bg: '#fbfbfd',
    surface: '#ffffff',
    text: '#1d1d1f',
    muted: '#6e6e73',
    accent: '#0071e3',
    secondary: '#5e5ce6',
    border: 'rgba(0, 0, 0, 0.08)',
    radius: '16px',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
    threeBg: 0xf3f5f8,
    threeFog: 0xe6ebf2,
    threeFogDensity: 0.01,
    threeLight: 0xffffff,
    promptInstruction:
      'Active Brand Vibe: Apple Minimalist — airy alabaster canvas (#fbfbfd), crisp white elevated surfaces (#ffffff), ink black typography (#1d1d1f), precision system blue accents (#0071e3), generous whitespace, ultra-clean 1px borders.',
  },
  {
    id: 'retro-arcade',
    label: 'Retro Arcade',
    shortLabel: 'Retro',
    swatchPrimary: '#ff5e00',
    swatchSecondary: '#fde047',
    bg: '#0d0521',
    surface: '#1b0b3b',
    text: '#fef08a',
    muted: '#c4b5fd',
    accent: '#ff5e00',
    secondary: '#38bdf8',
    border: 'rgba(254, 240, 138, 0.32)',
    radius: '4px',
    fontFamily: "'JetBrains Mono', 'Inter', monospace",
    threeBg: 0x0d0521,
    threeFog: 0x1b0b3b,
    threeFogDensity: 0.018,
    threeLight: 0xffd166,
    promptInstruction:
      'Active Brand Vibe: Retro Arcade — deep violet-black cabinet canvas (#0d0521), high-contrast arcade gold (#fef08a), tangerine orange (#ff5e00) & electric sky (#38bdf8) accents, crisp geometric edges (4px radius), snappy pixel/arcade energy.',
  },
  {
    id: 'brutalist-dark',
    label: 'Brutalist Dark',
    shortLabel: 'Brutalist',
    swatchPrimary: '#facc15',
    swatchSecondary: '#27272a',
    bg: '#09090b',
    surface: '#141417',
    text: '#fafafa',
    muted: '#a1a1aa',
    accent: '#facc15',
    secondary: '#f97316',
    border: 'rgba(250, 250, 250, 0.28)',
    radius: '0px',
    fontFamily: "'Inter', system-ui, sans-serif",
    threeBg: 0x09090b,
    threeFog: 0x141417,
    threeFogDensity: 0.016,
    threeLight: 0xfacc15,
    promptInstruction:
      'Active Brand Vibe: Brutalist Dark — stark obsidian canvas (#09090b), razor-sharp 0px corners, structural 1px–2px high-contrast borders, bold monochrome contrast (#fafafa) with signal yellow (#facc15) action highlights.',
  },
  {
    id: 'cozy-pastel',
    label: 'Cozy Pastel',
    shortLabel: 'Cozy',
    swatchPrimary: '#e07a5f',
    swatchSecondary: '#81b29a',
    bg: '#fdf8f4',
    surface: '#ffffff',
    text: '#3f312c',
    muted: '#8d7b74',
    accent: '#e07a5f',
    secondary: '#81b29a',
    border: 'rgba(140, 108, 92, 0.16)',
    radius: '18px',
    fontFamily: "'Inter', system-ui, sans-serif",
    threeBg: 0xf7efe8,
    threeFog: 0xf2e6dc,
    threeFogDensity: 0.012,
    threeLight: 0xffe8d6,
    promptInstruction:
      'Active Brand Vibe: Cozy Pastel — warm parchment cream canvas (#fdf8f4), soft tactile white cards (#ffffff), espresso text (#3f312c), terracotta coral (#e07a5f) and sage mint (#81b29a) accents, inviting rounded 18px corners.',
  },
];

export function getBrandVibeById(id?: BrandVibeId | null): BrandVibePreset | null {
  if (!id) return null;
  return BRAND_VIBES.find(v => v.id === id) || null;
}
