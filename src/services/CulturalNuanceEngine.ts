/**
 * CulturalNuanceEngine.ts
 *
 * Authentic regional humor, proverbs, street idioms & localized conversational
 * flavor vault across all 11 languages (including Saudi/Gulf Arabic).
 * Enriches HolographicMemoryVault and AuteurShowrunner so NPCs and stories
 * sound genuinely local instead of flat textbook translations.
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import { HYBRID_11_LOCALES, detectHybridLanguage, type HybridLangCode } from './hybridNeuralBrain';
import { HolographicMemoryVault } from './titanMindSystem2';
import { AuteurShowrunner, type InteractiveScreenplay } from './AuteurShowrunner';

export interface CulturalNuanceBundle {
  locale: HybridLangCode;
  dir: 'ltr' | 'rtl';
  regionLabel: string;
  proverbs: string[];
  streetHumor: string[];
  warmGreetings: string[];
  idioms: string[];
}

const NUANCE_VAULT: Record<HybridLangCode, CulturalNuanceBundle> = {
  ar: {
    locale: 'ar',
    dir: 'rtl',
    regionLabel: 'Saudi / Gulf Colloquial',
    proverbs: [
      'اللي ما يعرف الصقر يشويه',
      'من جد وجد ومن زرع حصد',
      'الوقت من ذهب، بس القهوة قبل كل شي',
    ],
    streetHumor: [
      'يا رجال، السيارة تمشي بالبركة والدعاء!',
      'هدّي اللعب شوي، الكورنيش مو حلبة سباق!',
      'ترى الزحمة اليوم تحتاج صبر أيوب وقهوة مختصة.',
    ],
    warmGreetings: ['يا هلا وغلا!', 'حي الله من جانا', 'أرحب يا بعد حيّي'],
    idioms: ['على عيني وراسي', 'ما يقصر', 'كفو والله', 'خلّها على ربك'],
  },
  en: {
    locale: 'en',
    dir: 'ltr',
    regionLabel: 'Conversational English',
    proverbs: [
      'Measure twice, cut once.',
      'Smooth seas never made a skilled driver.',
      'Actions beat loud promises every time.',
    ],
    streetHumor: [
      'If this coffee wears off, the whole block pauses.',
      'Traffic is moving slower than a Monday morning.',
      'Trust the shortcut—mostly.',
    ],
    warmGreetings: ['Good to see you!', 'Step right in, friend.', 'Hey, welcome back!'],
    idioms: ['on the house', 'keep your head on a swivel', 'spot on'],
  },
  es: {
    locale: 'es',
    dir: 'ltr',
    regionLabel: 'Español Coloquial',
    proverbs: ['A mal tiempo, buena cara.', 'Quien tiene boca se equivoca.'],
    streetHumor: ['Con este tráfico llegamos el próximo año.'],
    warmGreetings: ['¡Qué tal, amigo!', '¡Pasa sin miedo!'],
    idioms: ['pan comido', 'dar en el clavo'],
  },
  fr: {
    locale: 'fr',
    dir: 'ltr',
    regionLabel: 'Français Urbain',
    proverbs: ['Petit à petit, l’oiseau fait son nid.', 'Qui ne tente rien n’a rien.'],
    streetHumor: ['Mon café est plus fort que le moteur de ta caisse.'],
    warmGreetings: ['Bienvenue, l’ami !', 'Entre, c’est ouvert !'],
    idioms: ['c’est carré', 'avoir le compas dans l’œil'],
  },
  de: {
    locale: 'de',
    dir: 'ltr',
    regionLabel: 'Alltagsdeutsch',
    proverbs: ['Morgenstund hat Gold im Mund.', 'Übung macht den Meister.'],
    streetHumor: ['Erst ein Kaffee, dann reden wir über Weltrettung.'],
    warmGreetings: ['Servus!', 'Schön, dass du da bist!'],
    idioms: ['alles im grünen Bereich', 'auf den Punkt'],
  },
  ru: {
    locale: 'ru',
    dir: 'ltr',
    regionLabel: 'Разговорный русский',
    proverbs: ['Тише едешь — дальше будешь.', 'Семь раз отмерь, один отрежь.'],
    streetHumor: ['Пробка такая, что успеем выучить второй язык.'],
    warmGreetings: ['Добро пожаловать, друг!', 'Заходи, не стесняйся!'],
    idioms: ['дело в шляпе', 'на все сто'],
  },
  nl: {
    locale: 'nl',
    dir: 'ltr',
    regionLabel: 'Spreektaal Nederlands',
    proverbs: ['De aanhouder wint.', 'Beter laat dan nooit.'],
    streetHumor: ['Zelfs de wind heeft vandaag haast.'],
    warmGreetings: ['Welkom!', 'Kom gezellig binnen!'],
    idioms: ['op rolletjes lopen', 'de spijker op de kop slaan'],
  },
  zh: {
    locale: 'zh',
    dir: 'ltr',
    regionLabel: '地道中文',
    proverbs: ['千里之行，始于足下。', '熟能生巧。'],
    streetHumor: ['这堵车比我煮面还慢。'],
    warmGreetings: ['欢迎回来，朋友！', '里面请！'],
    idioms: ['一针见血', '稳稳当当'],
  },
  ja: {
    locale: 'ja',
    dir: 'ltr',
    regionLabel: '自然な日本語',
    proverbs: ['急がば回れ。', '石の上にも三年。'],
    streetHumor: ['この渋滞、歩いて行った方が早いよ。'],
    warmGreetings: ['いらっしゃい！', 'よく来たね！'],
    idioms: ['頼りになる', 'バッチリだ'],
  },
  pt: {
    locale: 'pt',
    dir: 'ltr',
    regionLabel: 'Português do Dia a Dia',
    proverbs: ['Água mole em pedra dura tanto bate até que fura.', 'Devagar se vai ao longe.'],
    streetHumor: ['Com esse café, até o carro ganha turbo.'],
    warmGreetings: ['E aí, parceiro!', 'Fica à vontade!'],
    idioms: ['mão na roda', 'mandou bem'],
  },
  it: {
    locale: 'it',
    dir: 'ltr',
    regionLabel: 'Italiano Quotidiano',
    proverbs: ['Chi va piano va sano e va lontano.', 'Tra il dire e il fare c’è di mezzo il mare.'],
    streetHumor: ['Senza espresso, qui non si accende nemmeno il semaforo.'],
    warmGreetings: ['Ciao, benvenuto!', 'Accomodati pure!'],
    idioms: ['spaccare il capello', 'a regola d’arte'],
  },
};

let nuanceOps = 0;
let nuanceLastAt = Date.now();

export const CulturalNuanceEngine = {
  id: 'cultural_nuance_engine',
  supportedLocales: Object.keys(HYBRID_11_LOCALES) as HybridLangCode[],

  getLocaleNuance(locale: HybridLangCode = 'en'): CulturalNuanceBundle {
    nuanceOps += 1;
    nuanceLastAt = Date.now();
    return NUANCE_VAULT[locale] || NUANCE_VAULT.en;
  },

  localizeNpcLine(params: { baseLine: string; locale?: HybridLangCode; addHumor?: boolean; addProverb?: boolean }) {
    nuanceOps += 1;
    nuanceLastAt = Date.now();
    const detected = params.locale || detectHybridLanguage(params.baseLine).code;
    const bundle = this.getLocaleNuance(detected);
    const parts = [bundle.warmGreetings[0], params.baseLine.trim()];
    if (params.addHumor && bundle.streetHumor[0]) parts.push(bundle.streetHumor[0]);
    if (params.addProverb && bundle.proverbs[0]) parts.push(`(${bundle.proverbs[0]})`);
    const enrichedLine = parts.join(' ');
    HolographicMemoryVault.addWorkingTurn('assistant', enrichedLine);
    return {
      locale: bundle.locale,
      dir: bundle.dir,
      regionLabel: bundle.regionLabel,
      enrichedLine,
      idiomUsed: bundle.idioms[0] || '',
    };
  },

  async directLocalizedScreenplay(params: {
    title: string;
    premise: string;
    locale?: HybridLangCode;
  }): Promise<{ screenplay: InteractiveScreenplay; nuance: CulturalNuanceBundle; memoryCommitted: boolean }> {
    const detected = params.locale || detectHybridLanguage(`${params.title} ${params.premise}`).code;
    const nuance = this.getLocaleNuance(detected);
    const screenplay = AuteurShowrunner.directScreenplay({
      title: params.title,
      premise: params.premise,
      locale: nuance.locale,
    });
    // Enrich shot dialogue lines with authentic regional flavor
    screenplay.shots = screenplay.shots.map((shot, idx) => {
      const flavor = idx === 0 ? nuance.warmGreetings[0] : idx === 1 ? nuance.idioms[0] : nuance.proverbs[0];
      return {
        ...shot,
        dialogueLine: {
          ...shot.dialogueLine,
          text: flavor ? `${flavor} ${shot.dialogueLine.text}` : shot.dialogueLine.text,
        },
      };
    });
    await HolographicMemoryVault.commitEpisode(
      `cultural_nuance:${params.title}`,
      `${nuance.regionLabel} flavor applied (${nuance.proverbs[0]})`
    );
    return { screenplay, nuance, memoryCommitted: true };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'cultural_nuance_engine',
      name: 'CulturalNuanceEngine',
      status: 'online',
      lastActivityAt: nuanceLastAt,
      opsCount: nuanceOps,
      detail: '11-language regional idioms, street humor & Saudi/Gulf proverbs -> HolographicMemoryVault + AuteurShowrunner',
    };
  },
};
