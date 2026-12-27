/**
 * AuteurWorldWeaver.ts
 *
 * Procedural interiors, hidden Easter eggs & multi-branching side-quest generator.
 * Wires:
 *   - CognitiveWarRoom (narrative logic & branching outcomes)
 *   - CC0PhotogrammetryVault (real CC0 3D/PBR props & room surfaces)
 *   - SeamlessWalkInInteriorAndPortalEngine (zero-load-time portal-culled walk-in rooms)
 *   - BrandSafeLookalikeForge (trademark-safe clubs, sponsors & supercars inside interiors)
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import { CognitiveWarRoom } from './titanMindSystem2';
import { CC0PhotogrammetryVault } from './CC0PhotogrammetryVault';
import {
  SeamlessWalkInInteriorAndPortalEngine,
  type InteriorArchetype,
  type InteriorBlueprint,
} from './livingWorldAndGisEngines';
import { BrandSafeLookalikeForge } from './BrandSafeLookalikeForge';
import { HYBRID_11_LOCALES, detectHybridLanguage, type HybridLangCode } from './hybridNeuralBrain';

export interface QuestBranch {
  choiceId: string;
  label: string;
  outcome: string;
  rewardCredits: number;
}

export interface ProceduralSideQuest {
  questId: string;
  title: string;
  districtId: string;
  interiorId: string;
  synopsis: string;
  branches: QuestBranch[];
}

export interface DistrictWeaveResult {
  districtId: string;
  locale: HybridLangCode;
  dir: 'ltr' | 'rtl';
  warRoomTopic: string;
  interiors: InteriorBlueprint[];
  easterEggs: Array<{ id: string; locationId: string; hint: string }>;
  sideQuests: ProceduralSideQuest[];
  cc0PropAssets: string[];
  trademarkSafeBrandsUsed: string[];
  serverCostUsd: 0;
}

const ARCHETYPES: InteriorArchetype[] = [
  'skyscraper',
  'cafe',
  'showroom',
  'police_station',
  'stadium_tunnel',
  'house',
];

let weaverOps = 0;
let weaverLastAt = Date.now();

export const AuteurWorldWeaver = {
  id: 'auteur_world_weaver',

  weaveDistrict(params: {
    districtId: string;
    prompt: string;
    locale?: HybridLangCode;
    interiorCount?: number;
  }): DistrictWeaveResult {
    weaverOps += 1;
    weaverLastAt = Date.now();
    const detected = params.locale || detectHybridLanguage(params.prompt).code;
    const locale: HybridLangCode = HYBRID_11_LOCALES[detected] ? detected : 'en';
    const dir = HYBRID_11_LOCALES[locale].dir;
    const isAr = locale === 'ar';

    const safePrompt = BrandSafeLookalikeForge.sanitizeBrandMentions(params.prompt).sanitized;
    const warRoom = CognitiveWarRoom.convene(`${params.districtId}: ${safePrompt}`);
    const cc0Assets = CC0PhotogrammetryVault.searchCatalog(safePrompt);
    const club = BrandSafeLookalikeForge.listClubs()[0];
    const car = BrandSafeLookalikeForge.listSupercars()[0];

    const count = Math.max(2, Math.min(6, params.interiorCount ?? 4));
    const interiors: InteriorBlueprint[] = [];
    for (let i = 0; i < count; i++) {
      const archetype = ARCHETYPES[i % ARCHETYPES.length];
      interiors.push(
        SeamlessWalkInInteriorAndPortalEngine.synthesizeInterior(
          `${params.districtId}_${archetype}_${i + 1}`,
          archetype,
          archetype === 'skyscraper' ? 8 : 2
        )
      );
    }

    const easterEggs = [
      {
        id: `${params.districtId}_egg_trophy`,
        locationId: interiors[0].buildingId,
        hint: isAr
          ? `كأس ذهبي مخفي لنادي ${club.arabicName} في الطابق العلوي.`
          : `Hidden golden trophy for ${club.originalName} behind the upper lounge door.`,
      },
      {
        id: `${params.districtId}_egg_blueprint`,
        locationId: interiors[interiors.length - 1].buildingId,
        hint: isAr
          ? `مخطط سري لسيارة ${car.originalName} داخل الخزنة الجانبية.`
          : `Secret tuning blueprint for the ${car.originalName} tucked inside the vault.`,
      },
    ];

    const sideQuests: ProceduralSideQuest[] = [
      {
        questId: `${params.districtId}_quest_01`,
        title: isAr ? 'مفاتيح الكورنيش' : 'Keys to the District',
        districtId: params.districtId,
        interiorId: interiors[0].buildingId,
        synopsis: isAr
          ? `تتبع أثر الحزمة المفقودة المرتبطة بـ ${club.arabicName} عبر غرف المنطقة المفتوحة.`
          : `Track the missing courier dossier linked to ${club.originalName} across walk-in rooms.`,
        branches: isAr
          ? [
              { choiceId: 'return', label: 'تسليمها للمالك', outcome: 'تحصل على سمعة عالية ودخول VIP.', rewardCredits: 1200 },
              { choiceId: 'decode', label: 'فك التشفير سراً', outcome: 'تفتح سباقاً مخفياً بسيارة خارقة.', rewardCredits: 1800 },
              { choiceId: 'share', label: 'مشاركتها مع الحلفاء', outcome: 'تفتح مخبأً مشتركاً في الحي.', rewardCredits: 1500 },
            ]
          : [
              { choiceId: 'return', label: 'Return it to the director', outcome: 'Unlocks VIP lounge access and high rep.', rewardCredits: 1200 },
              { choiceId: 'decode', label: 'Decrypt it privately', outcome: 'Unlocks a secret midnight supercar trial.', rewardCredits: 1800 },
              { choiceId: 'share', label: 'Share with district allies', outcome: 'Opens a hidden co-op safehouse shortcut.', rewardCredits: 1500 },
            ],
      },
    ];

    return {
      districtId: params.districtId,
      locale,
      dir,
      warRoomTopic: warRoom.topic,
      interiors,
      easterEggs,
      sideQuests,
      cc0PropAssets: cc0Assets.map((a) => a.id),
      trademarkSafeBrandsUsed: [club.originalName, car.originalName],
      serverCostUsd: 0,
    };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'auteur_world_weaver',
      name: 'AuteurWorldWeaver',
      status: 'online',
      lastActivityAt: weaverLastAt,
      opsCount: weaverOps,
      detail: 'CognitiveWarRoom + CC0PhotogrammetryVault + walk-in portal interiors + Easter eggs + branching quests',
    };
  },
};
