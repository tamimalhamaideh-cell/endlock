// ============================================================================
// Universal Multi-Language & Script-Direction Engine (window.UniversalLocaleEngine)
// - English (en-US, LTR) is the default primary language.
// - Auto-detects prompt script OR explicit language requests across major world
//   languages (Arabic, Spanish, French, German, Italian, Portuguese, Russian,
//   Japanese, Chinese, Korean, Turkish, Hindi, Dutch, Hebrew, Urdu).
// - Handles natural-language edit switch commands ("change language to Arabic",
//   "translate to Spanish", "make it Japanese") instantaneously.
// ============================================================================

export type UniversalLocaleCode =
  | 'en'
  | 'ar'
  | 'es'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'ru'
  | 'ja'
  | 'zh'
  | 'ko'
  | 'tr'
  | 'hi'
  | 'nl'
  | 'he'
  | 'ur';

export interface UniversalLocaleMeta {
  code: UniversalLocaleCode;
  bcp47: string;
  name: string;
  nativeLabel: string;
  flag: string;
  dir: 'ltr' | 'rtl';
}

export const UNIVERSAL_LOCALES: UniversalLocaleMeta[] = [
  { code: 'en', bcp47: 'en-US', name: 'English', nativeLabel: 'English', flag: '🇺🇸', dir: 'ltr' },
  { code: 'ar', bcp47: 'ar-SA', name: 'Arabic', nativeLabel: 'العربية', flag: '🇸🇦', dir: 'rtl' },
  { code: 'es', bcp47: 'es-ES', name: 'Spanish', nativeLabel: 'Español', flag: '🇪🇸', dir: 'ltr' },
  { code: 'fr', bcp47: 'fr-FR', name: 'French', nativeLabel: 'Français', flag: '🇫🇷', dir: 'ltr' },
  { code: 'de', bcp47: 'de-DE', name: 'German', nativeLabel: 'Deutsch', flag: '🇩🇪', dir: 'ltr' },
  { code: 'it', bcp47: 'it-IT', name: 'Italian', nativeLabel: 'Italiano', flag: '🇮🇹', dir: 'ltr' },
  { code: 'pt', bcp47: 'pt-BR', name: 'Portuguese', nativeLabel: 'Português', flag: '🇧🇷', dir: 'ltr' },
  { code: 'ru', bcp47: 'ru-RU', name: 'Russian', nativeLabel: 'Русский', flag: '🇷🇺', dir: 'ltr' },
  { code: 'ja', bcp47: 'ja-JP', name: 'Japanese', nativeLabel: '日本語', flag: '🇯🇵', dir: 'ltr' },
  { code: 'zh', bcp47: 'zh-CN', name: 'Chinese', nativeLabel: '中文', flag: '🇨🇳', dir: 'ltr' },
  { code: 'ko', bcp47: 'ko-KR', name: 'Korean', nativeLabel: '한국어', flag: '🇰🇷', dir: 'ltr' },
  { code: 'tr', bcp47: 'tr-TR', name: 'Turkish', nativeLabel: 'Türkçe', flag: '🇹🇷', dir: 'ltr' },
  { code: 'hi', bcp47: 'hi-IN', name: 'Hindi', nativeLabel: 'हिन्दी', flag: '🇮🇳', dir: 'ltr' },
  { code: 'nl', bcp47: 'nl-NL', name: 'Dutch', nativeLabel: 'Nederlands', flag: '🇳🇱', dir: 'ltr' },
  { code: 'he', bcp47: 'he-IL', name: 'Hebrew', nativeLabel: 'עברית', flag: '🇮🇱', dir: 'rtl' },
  { code: 'ur', bcp47: 'ur-PK', name: 'Urdu', nativeLabel: 'اردو', flag: '🇵🇰', dir: 'rtl' },
];

export const DEFAULT_UNIVERSAL_LOCALE: UniversalLocaleCode = 'en';

export function getUniversalLocaleMeta(code?: string | null): UniversalLocaleMeta {
  const norm = String(code || 'en').toLowerCase().split('-')[0];
  return UNIVERSAL_LOCALES.find(l => l.code === norm) || UNIVERSAL_LOCALES[0];
}

const LANGUAGE_NAME_PATTERNS: Array<{ code: UniversalLocaleCode; re: RegExp }> = [
  { code: 'ar', re: /\b(arabic|arab|عربي|عربية|العربية)\b/i },
  { code: 'es', re: /\b(spanish|espanol|español|castellano)\b/i },
  { code: 'fr', re: /\b(french|francais|français)\b/i },
  { code: 'de', re: /\b(german|deutsch)\b/i },
  { code: 'it', re: /\b(italian|italiano)\b/i },
  { code: 'pt', re: /\b(portuguese|portugues|português|brazilian)\b/i },
  { code: 'ru', re: /\b(russian|русский)\b/i },
  { code: 'ja', re: /\b(japanese|日本語|nihongo)\b/i },
  { code: 'zh', re: /\b(chinese|mandarin|中文|汉语|漢語)\b/i },
  { code: 'ko', re: /\b(korean|한국어|hangul)\b/i },
  { code: 'tr', re: /\b(turkish|türkçe|turkce)\b/i },
  { code: 'hi', re: /\b(hindi|हिन्दी)\b/i },
  { code: 'nl', re: /\b(dutch|nederlands)\b/i },
  { code: 'he', re: /\b(hebrew|עברית)\b/i },
  { code: 'ur', re: /\b(urdu|اردو)\b/i },
  { code: 'en', re: /\b(english|انجليزي|إنجليزي|الإنجليزية)\b/i },
];

const SWITCH_COMMAND_RE =
  /(?:change|switch|set|translate|convert)\s+(?:the\s+|this\s+|app\s+|game\s+|ui\s+|it\s+)?(?:language\s+)?(?:to|into|in)\s+|make\s+(?:it|this|the\s+app|the\s+game|the\s+ui)\s+(?:in\s+|into\s+|to\s+)?|(?:حول|غير|بدل|اجعل|ترجم)\s*(?:اللغة\s*)?(?:إلى|الى|لـ|ل)/i;

const BUILD_IN_LANG_RE =
  /\b(?:build|create|generate|make|write|design)\b[\s\S]{0,80}\bin\s+|\bin\s+(?:arabic|arab|spanish|espanol|español|french|francais|français|german|deutsch|italian|italiano|portuguese|portugues|português|russian|japanese|chinese|mandarin|korean|turkish|hindi|dutch|hebrew|urdu)\b/i;

export interface PromptLocaleDetection {
  code: UniversalLocaleCode;
  meta: UniversalLocaleMeta;
  source: 'default' | 'explicit_switch' | 'explicit_build' | 'script_detected';
  isSwitchCommand: boolean;
  confidence: number;
}

export function detectPromptLocale(rawPrompt: string): PromptLocaleDetection {
  const text = String(rawPrompt || '').trim();
  if (!text) {
    const meta = getUniversalLocaleMeta('en');
    return { code: 'en', meta, source: 'default', isSwitchCommand: false, confidence: 1 };
  }

  // 1. Explicit language switch command (e.g. "change language to Arabic", "translate to Spanish")
  if (SWITCH_COMMAND_RE.test(text)) {
    for (const entry of LANGUAGE_NAME_PATTERNS) {
      if (entry.re.test(text)) {
        const meta = getUniversalLocaleMeta(entry.code);
        return {
          code: entry.code,
          meta,
          source: 'explicit_switch',
          isSwitchCommand: true,
          confidence: 0.99,
        };
      }
    }
  }

  // 2. Explicit build-in-language request (e.g. "build a food app in Japanese")
  if (BUILD_IN_LANG_RE.test(text)) {
    for (const entry of LANGUAGE_NAME_PATTERNS) {
      if (entry.code !== 'en' && entry.re.test(text)) {
        const meta = getUniversalLocaleMeta(entry.code);
        return {
          code: entry.code,
          meta,
          source: 'explicit_build',
          isSwitchCommand: false,
          confidence: 0.95,
        };
      }
    }
  }

  // 3. Direct Unicode script detection
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text)) {
    const isUrdu = /[\u0679\u067E\u0686\u0688\u0691\u0698\u06AF\u06BA\u06BE\u06C1\u06CC\u06D2]/.test(text);
    const code: UniversalLocaleCode = isUrdu ? 'ur' : 'ar';
    return { code, meta: getUniversalLocaleMeta(code), source: 'script_detected', isSwitchCommand: false, confidence: 0.92 };
  }
  if (/[\u0590-\u05FF]/.test(text)) {
    return { code: 'he', meta: getUniversalLocaleMeta('he'), source: 'script_detected', isSwitchCommand: false, confidence: 0.92 };
  }
  if (/[\u3040-\u30FF]/.test(text)) {
    return { code: 'ja', meta: getUniversalLocaleMeta('ja'), source: 'script_detected', isSwitchCommand: false, confidence: 0.95 };
  }
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(text)) {
    return { code: 'ko', meta: getUniversalLocaleMeta('ko'), source: 'script_detected', isSwitchCommand: false, confidence: 0.95 };
  }
  if (/[\u4E00-\u9FFF]/.test(text)) {
    return { code: 'zh', meta: getUniversalLocaleMeta('zh'), source: 'script_detected', isSwitchCommand: false, confidence: 0.9 };
  }
  if (/[\u0400-\u04FF]/.test(text)) {
    return { code: 'ru', meta: getUniversalLocaleMeta('ru'), source: 'script_detected', isSwitchCommand: false, confidence: 0.9 };
  }
  if (/[\u0900-\u097F]/.test(text)) {
    return { code: 'hi', meta: getUniversalLocaleMeta('hi'), source: 'script_detected', isSwitchCommand: false, confidence: 0.95 };
  }

  // 4. Strong Latin-script word cues (only if clearly written in that language)
  if (/\b(crear|haz|juego|tienda|aplicación|aplicacion|menú|hola|quiero|carrito|facturas)\b/i.test(text)) {
    return { code: 'es', meta: getUniversalLocaleMeta('es'), source: 'script_detected', isSwitchCommand: false, confidence: 0.8 };
  }
  if (/\b(créer|application|boutique|jeu|bonjour|panier|facture)\b/i.test(text)) {
    return { code: 'fr', meta: getUniversalLocaleMeta('fr'), source: 'script_detected', isSwitchCommand: false, confidence: 0.8 };
  }
  if (/\b(erstelle|spiel|anwendung|rechnung|warenkorb|für|über)\b/i.test(text)) {
    return { code: 'de', meta: getUniversalLocaleMeta('de'), source: 'script_detected', isSwitchCommand: false, confidence: 0.8 };
  }
  if (/\b(oyun|uygulama|oluştur|sipariş|sepet|fatura|merhaba)\b/i.test(text)) {
    return { code: 'tr', meta: getUniversalLocaleMeta('tr'), source: 'script_detected', isSwitchCommand: false, confidence: 0.8 };
  }
  if (/\b(aplicativo|loja|criar|pedido|carrinho|fatura|você|não)\b/i.test(text)) {
    return { code: 'pt', meta: getUniversalLocaleMeta('pt'), source: 'script_detected', isSwitchCommand: false, confidence: 0.8 };
  }

  // 5. Default: English (en-US, LTR)
  const meta = getUniversalLocaleMeta('en');
  return { code: 'en', meta, source: 'default', isSwitchCommand: false, confidence: 1 };
}

export function buildLocalePromptInstruction(
  prompt: string,
  targetOverride?: UniversalLocaleCode | string
): string {
  const detected = targetOverride
    ? { code: getUniversalLocaleMeta(targetOverride).code, meta: getUniversalLocaleMeta(targetOverride), source: 'explicit_build' as const }
    : detectPromptLocale(prompt);
  const { meta } = detected;
  if (meta.code === 'en') {
    return `\n[UNIVERSAL_LOCALE_ENGINE]\nTarget language: English (en-US, dir="ltr"). Generate all menus, HUD labels, voice callouts, notifications, invoices, and seed data cleanly in English. Include data-i18n attributes where practical so the 1-click Language Switcher pill can translate dynamically.\n`;
  }
  return `\n[UNIVERSAL_LOCALE_ENGINE]\nTarget language: ${meta.name} (${meta.nativeLabel}, BCP-47: ${meta.bcp47}, dir="${meta.dir}").\n- Generate ALL game/app menus, HUD labels, voice callouts, toast notifications, buttons, invoices, status badges, and seed/sample data NATIVELY in ${meta.name} (${meta.nativeLabel}).\n- Set <html lang="${meta.code}" dir="${meta.dir}"> and align layout, padding, drawers, and navigation naturally for ${meta.dir.toUpperCase()} script direction.\n- Keep technical JS identifiers, JSON keys, and CSS properties in English.\n- Preserve compatibility with window.UniversalLocaleEngine so users can switch between English and ${meta.name} in 1 click without losing state.\n`;
}

export function isShortLanguageSwitchCommand(rawPrompt: string): PromptLocaleDetection | null {
  const text = String(rawPrompt || '').trim();
  if (!text || text.length > 90) return null;
  const det = detectPromptLocale(text);
  if (det.isSwitchCommand) return det;
  return null;
}

if (typeof window !== 'undefined') {
  try {
    (window as unknown as Record<string, unknown>).UniversalLocaleEngine = {
      DEFAULT_LOCALE: DEFAULT_UNIVERSAL_LOCALE,
      LOCALES: UNIVERSAL_LOCALES,
      getMeta: getUniversalLocaleMeta,
      detectPromptLocale,
      buildLocalePromptInstruction,
      isShortLanguageSwitchCommand,
    };
  } catch {
    // ignore read-only window edge cases
  }
}
