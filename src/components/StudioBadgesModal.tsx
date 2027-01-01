import React from 'react';
import { Award, CheckCircle2, Lock, X } from 'lucide-react';
import {
  STUDIO_BADGE_CATALOG,
  getBadgeCopy,
  useStudioBadges,
} from '@/services/studioBadgesEngine';
import { getScriptLayoutStyle, type StudioLangCode } from '@/services/i18nEngine';

interface StudioBadgesGridProps {
  lang: StudioLangCode | string;
}

export const StudioBadgesGrid: React.FC<StudioBadgesGridProps> = ({ lang }) => {
  const { unlocked, unlockedCount, totalCount } = useStudioBadges();
  const isRtl = lang === 'ar' || lang === 'ur';
  const isTr = lang === 'tr';

  const heading = isRtl
    ? 'تحديات شارات Endlock Studio و Endlock Cloud'
    : isTr
      ? 'Endlock Studio & Endlock Cloud Rozet Meydan Okumaları'
      : 'Endlock Studio & Endlock Cloud Badge Challenges';

  const unlockedText = isRtl
    ? `${unlockedCount} من ${totalCount} مفتوحة`
    : isTr
      ? `${unlockedCount} / ${totalCount} Açıldı`
      : `${unlockedCount} / ${totalCount} Unlocked`;

  const statusDone = isRtl ? 'مفتوحة' : isTr ? 'Açıldı' : 'Unlocked';
  const statusLocked = isRtl ? 'قيد التقدم' : isTr ? 'Kilitli' : 'Challenge';

  return (
    <div className="rounded-2xl border border-slate-900/15 bg-white p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/10 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#7C3AED]/25 bg-[#7C3AED]/10 text-[#7C3AED]">
            <Award size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">{heading}</h2>
            <p className="text-xs text-slate-500">
              {isRtl
                ? 'تُفتح الشارات تلقائياً أثناء البناء والتحدث والنشر على Endlock Cloud.'
                : isTr
                  ? 'Endlock Studio ve Endlock Cloud kullandıkça rozetler otomatik olarak açılır.'
                  : 'Complete milestones inside Endlock Studio and Endlock Cloud to unlock all 6 badges automatically.'}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#2563EB]/25 bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#1D4ED8] tabular-nums">
          <span>🏅 {unlockedText}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {STUDIO_BADGE_CATALOG.map((badge) => {
          const isUnlocked = Boolean(unlocked[badge.id]);
          const copy = getBadgeCopy(badge, lang);
          return (
            <div
              key={badge.id}
              className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                isUnlocked
                  ? 'border-[#7C3AED]/40 bg-[#FAF5FF]/70'
                  : 'border-slate-900/15 bg-[#F8FAFC]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base ${
                        isUnlocked
                          ? 'border-[#7C3AED]/30 bg-white shadow-2xs'
                          : 'border-slate-900/10 bg-white opacity-70 grayscale'
                      }`}
                    >
                      {badge.emoji}
                    </span>
                    <h3 className="text-xs font-bold text-slate-900 sm:text-sm">
                      {copy.title}
                    </h3>
                  </div>

                  {isUnlocked ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 size={13} />
                      <span>{statusDone}</span>
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-slate-400">
                      <Lock size={11} />
                      <span>{statusLocked}</span>
                    </span>
                  )}
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                  {copy.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface StudioBadgesModalProps {
  open: boolean;
  onClose: () => void;
  lang: StudioLangCode | string;
}

export const StudioBadgesModal: React.FC<StudioBadgesModalProps> = ({ open, onClose, lang }) => {
  const layout = getScriptLayoutStyle((lang || 'en') as StudioLangCode);
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Endlock Studio Badge Challenges"
      dir={layout.dir}
      style={{ fontFamily: layout.fontFamily }}
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-900/15 bg-[#F8FAFC] p-4 shadow-2xl sm:p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Badge Challenges"
          className="absolute end-4 top-4 rounded-lg border border-slate-900/15 bg-white p-1.5 text-slate-600 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED]"
        >
          <X size={16} />
        </button>
        <StudioBadgesGrid lang={lang} />
      </div>
    </div>
  );
};
