/**
 * studioBadgesEngine.ts — Endlock Studio & Endlock Cloud Badge Challenges
 *
 * Tracks 6 real creator milestones across Endlock Studio and Endlock Cloud,
 * persisted automatically in localStorage and synced across devices with the
 * 5-digit Sync ID. Zero mock data, zero telemetry.
 */

import { useEffect, useState } from 'react';
import type { StudioLangCode } from './i18nEngine';

export type StudioBadgeId =
  | 'first_spark'
  | 'ai_cofounder'
  | 'voice_architect'
  | 'cloud_pioneer'
  | 'universal_creator'
  | 'master_builder';

export interface StudioBadgeDefinition {
  id: StudioBadgeId;
  emoji: string;
  accentHex: string;
  titleEn: string;
  titleAr: string;
  titleTr: string;
  descEn: string;
  descAr: string;
  descTr: string;
}

export const STUDIO_BADGE_CATALOG: StudioBadgeDefinition[] = [
  {
    id: 'first_spark',
    emoji: '🚀',
    accentHex: '#2563EB',
    titleEn: 'First Spark',
    titleAr: 'الشرارة الأولى',
    titleTr: 'İlk Kıvılcım',
    descEn: 'Build your very first app or game from the Endlock Homepage Lobby.',
    descAr: 'ابنِ أول تطبيق أو لعبة لك انطلاقاً من الصفحة الرئيسية في Endlock.',
    descTr: 'Endlock Ana Sayfa Lobisinden ilk uygulamanı veya oyununu oluştur.',
  },
  {
    id: 'ai_cofounder',
    emoji: '🤖',
    accentHex: '#7C3AED',
    titleEn: 'AI Co-Founder',
    titleAr: 'الشريك المؤسس الذكي',
    titleTr: 'Yapay Zeka Kurucu Ortak',
    descEn: 'Let Endlock AI plan and build a project using Random Idea or Make the AI Build the Idea.',
    descAr: 'دع Endlock AI يخطط ويبني مشروعاً عبر «فكرة عشوائية» أو «دع الذكاء يبنيها».',
    descTr: 'Endlock AI’ın Rastgele Fikir veya AI İnşa Etsin ile bir proje planlayıp kurmasını sağla.',
  },
  {
    id: 'voice_architect',
    emoji: '🎙️',
    accentHex: '#0EA5E9',
    titleEn: 'Voice Architect',
    titleAr: 'المهندس الصوتي',
    titleTr: 'Sesli Mimar',
    descEn: 'Speak to Endlock AI using the microphone and build with neural voice guidance.',
    descAr: 'تحدّث إلى Endlock AI عبر الميكروفون وابنِ بتوجيه صوتي عصبي.',
    descTr: 'Mikrofonla Endlock AI ile konuş ve sesli yönlendirme ile geliştirme yap.',
  },
  {
    id: 'cloud_pioneer',
    emoji: '☁️',
    accentHex: '#7C3AED',
    titleEn: 'Cloud Pioneer',
    titleAr: 'رائد السحابة',
    titleTr: 'Bulut Öncüsü',
    descEn: 'Publish a live /?live=... web link using Endlock Cloud.',
    descAr: 'انشر رابط ويب مباشر ‎/?live=...‎ باستخدام Endlock Cloud.',
    descTr: 'Endlock Cloud ile canlı bir /?live=... web bağlantısı yayınla.',
  },
  {
    id: 'universal_creator',
    emoji: '📂',
    accentHex: '#2563EB',
    titleEn: 'Universal Creator',
    titleAr: 'المبدع الشامل',
    titleTr: 'Evrensel Üretici',
    descEn: 'Import a .zip, .html, image, or media asset using the Zero-Rejection Importer or preview full page.',
    descAr: 'استورد ملف ‎.zip‎ أو ‎.html‎ أو وسائط عبر المستورد الشامل أو عاين بملء الصفحة.',
    descTr: 'Sıfır Ret içe aktarıcısıyla .zip, .html, görsel/medya içe aktar veya tam sayfa önizle.',
  },
  {
    id: 'master_builder',
    emoji: '⚡',
    accentHex: '#059669',
    titleEn: 'Master Builder',
    titleAr: 'البنّاء المحترف',
    titleTr: 'Usta Geliştirici',
    descEn: 'Complete 5+ projects or store live records in window.endlockDB.',
    descAr: 'أكمل 5 مشاريع فأكثر أو احفظ سجلات حية داخل window.endlockDB.',
    descTr: '5+ proje tamamla veya window.endlockDB içinde canlı kayıtlar sakla.',
  },
];

export const BADGE_STORAGE_KEY = 'endlock_badge_challenges_v1';
export const BADGE_CHANGE_EVENT = 'endlock-badge-unlocked';

export type UnlockedBadgeTimestamps = Partial<Record<StudioBadgeId, number>>;

const VALID_IDS = new Set<StudioBadgeId>(STUDIO_BADGE_CATALOG.map((b) => b.id));

export function loadUnlockedBadges(): UnlockedBadgeTimestamps {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(BADGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: UnlockedBadgeTimestamps = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (VALID_IDS.has(k as StudioBadgeId) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        clean[k as StudioBadgeId] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function getUnlockedBadgeIds(): StudioBadgeId[] {
  return Object.keys(loadUnlockedBadges()) as StudioBadgeId[];
}

function saveUnlockedBadges(map: UnlockedBadgeTimestamps): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(BADGE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function unlockStudioBadge(badgeId: StudioBadgeId): { unlockedNow: boolean; all: UnlockedBadgeTimestamps } {
  const current = loadUnlockedBadges();
  if (current[badgeId]) {
    return { unlockedNow: false, all: current };
  }
  const next: UnlockedBadgeTimestamps = {
    ...current,
    [badgeId]: Date.now(),
  };
  saveUnlockedBadges(next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(BADGE_CHANGE_EVENT, {
        detail: { badgeId, unlocked: next },
      })
    );
  }
  return { unlockedNow: true, all: next };
}

export function mergeSyncedBadges(remoteBadgeIds: unknown): UnlockedBadgeTimestamps {
  const current = loadUnlockedBadges();
  if (!Array.isArray(remoteBadgeIds) || remoteBadgeIds.length === 0) return current;
  let changed = false;
  const merged: UnlockedBadgeTimestamps = { ...current };
  const now = Date.now();
  for (const rawId of remoteBadgeIds) {
    if (typeof rawId === 'string' && VALID_IDS.has(rawId as StudioBadgeId)) {
      const id = rawId as StudioBadgeId;
      if (!merged[id]) {
        merged[id] = now;
        changed = true;
      }
    }
  }
  if (changed) {
    saveUnlockedBadges(merged);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(BADGE_CHANGE_EVENT, {
          detail: { badgeId: null, unlocked: merged },
        })
      );
    }
  }
  return merged;
}

export function getBadgeCopy(badge: StudioBadgeDefinition, lang: StudioLangCode | string): {
  title: string;
  description: string;
} {
  if (lang === 'ar' || lang === 'ur') {
    return { title: badge.titleAr, description: badge.descAr };
  }
  if (lang === 'tr') {
    return { title: badge.titleTr, description: badge.descTr };
  }
  return { title: badge.titleEn, description: badge.descEn };
}

export function useStudioBadges(): {
  unlocked: UnlockedBadgeTimestamps;
  unlockedCount: number;
  totalCount: number;
  recentUnlock: StudioBadgeDefinition | null;
} {
  const [unlocked, setUnlocked] = useState<UnlockedBadgeTimestamps>(() => loadUnlockedBadges());
  const [recentUnlock, setRecentUnlock] = useState<StudioBadgeDefinition | null>(null);

  useEffect(() => {
    let clearTimer: number | null = null;
    const sync = (ev?: Event) => {
      const next = loadUnlockedBadges();
      setUnlocked(next);
      const detail = (ev as CustomEvent<{ badgeId?: StudioBadgeId | null }> | undefined)?.detail;
      if (detail?.badgeId) {
        const def = STUDIO_BADGE_CATALOG.find((b) => b.id === detail.badgeId) || null;
        if (def) {
          setRecentUnlock(def);
          if (clearTimer !== null) window.clearTimeout(clearTimer);
          clearTimer = window.setTimeout(() => setRecentUnlock(null), 4200);
        }
      }
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === BADGE_STORAGE_KEY) sync();
    };
    window.addEventListener(BADGE_CHANGE_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(BADGE_CHANGE_EVENT, sync);
      window.removeEventListener('storage', onStorage);
      if (clearTimer !== null) window.clearTimeout(clearTimer);
    };
  }, []);

  return {
    unlocked,
    unlockedCount: Object.keys(unlocked).length,
    totalCount: STUDIO_BADGE_CATALOG.length,
    recentUnlock,
  };
}
