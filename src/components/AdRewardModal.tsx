import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, KeyRound, Play, Sparkles, X, Zap } from 'lucide-react';
import {
  REWARDED_AD_CREDITS,
  addBuildCredits,
  formatCredits,
} from '@/utils/buildCredits';
import { useLanguage } from '@/i18n/LanguageContext';

interface AdRewardModalProps {
  open: boolean;
  currentCredits: number;
  requiredCost?: number | null;
  rateLimitReached?: boolean;
  onClose: () => void;
  onOpenApiKeys?: () => void;
  onRewardGranted?: (added: number, nextBalance: number) => void;
  hasPendingBuild?: boolean;
}

const REWARD_COUNTDOWN_SECONDS = 5;

export function AdRewardModal({
  open,
  currentCredits,
  requiredCost,
  rateLimitReached = false,
  onClose,
  onOpenApiKeys,
  onRewardGranted,
  hasPendingBuild = false,
}: AdRewardModalProps) {
  const { t } = useLanguage();
  const [countdown, setCountdown] = useState<number | null>(null);
  const [claimed, setClaimed] = useState(false);
  const [latestBalance, setLatestBalance] = useState(currentCredits);

  useEffect(() => {
    if (!open) {
      setCountdown(null);
      setClaimed(false);
      return;
    }
    setCountdown(null);
    setClaimed(false);
    setLatestBalance(currentCredits);
  }, [open, currentCredits]);

  useEffect(() => {
    if (!open || countdown === null) return;
    if (countdown <= 0) {
      const nextBalance = addBuildCredits(REWARDED_AD_CREDITS);
      setLatestBalance(nextBalance);
      setCountdown(null);
      setClaimed(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [open, countdown]);

  if (!open) return null;

  const rewardStr = formatCredits(REWARDED_AD_CREDITS);
  const isWatching = countdown !== null && countdown > 0;
  const shortfall =
    typeof requiredCost === 'number' && requiredCost > currentCredits
      ? Math.max(0, requiredCost - currentCredits)
      : null;
  const showOutOfTokensNotice = Boolean(
    rateLimitReached || currentCredits <= 0 || shortfall !== null
  );

  const handleStartReward = () => {
    if (isWatching) return;
    setClaimed(false);
    setCountdown(REWARD_COUNTDOWN_SECONDS);
  };

  const handleContinue = () => {
    onRewardGranted?.(REWARDED_AD_CREDITS, latestBalance);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="endlock-reward-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl shadow-indigo-500/15 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          disabled={isWatching}
          aria-label="Close"
          className="absolute end-4 top-4 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 shadow-md shadow-indigo-500/20">
            <Zap size={20} className="text-white" fill="currentColor" />
          </div>
          <div>
            <h2 id="endlock-reward-modal-title" className="text-base font-bold text-slate-900">
              {claimed
                ? t.credits.getMoreUnlocked.replace('{amount}', rewardStr)
                : rateLimitReached
                ? t.credits.dailyTokensFinishedTitle
                : t.credits.getMoreTitle.replace('{amount}', rewardStr)}
            </h2>
            <p className="text-xs text-slate-500">
              {t.credits.balanceLabel}{' '}
              <span className="font-bold tabular-nums text-indigo-700">
                {formatCredits(claimed ? latestBalance : currentCredits)} {t.credits.buildsUnit}
              </span>
              {shortfall !== null && !claimed && (
                <span>
                  {' '}
                  • {t.credits.needsPrefix} {formatCredits(requiredCost ?? 0)} {t.credits.needsSuffix}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Out-of-tokens / Rate-limit Friendly Notice + Direct Keys CTA */}
        {showOutOfTokensNotice && !claimed && (
          <div className="mb-4 rounded-xl border border-amber-200/90 bg-gradient-to-br from-amber-50/90 to-indigo-50/70 p-3.5">
            <p className="text-xs font-bold text-slate-900">
              {t.credits.dailyTokensFinishedTitle}
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-600">
              {t.credits.dailyTokensFinishedBody}
            </p>
            {onOpenApiKeys && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenApiKeys();
                }}
                disabled={isWatching}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:brightness-110 disabled:opacity-50"
              >
                <KeyRound size={14} />
                <span>{t.credits.openKeysBtn}</span>
              </button>
            )}
          </div>
        )}

        {/* Modular Google Ads Rewarded Placeholder Slot (empty container — plug ad unit here later) */}
        <div className="mb-4 rounded-xl border border-dashed border-sky-200 bg-sky-50/50 p-3">
          <div
            id="endlock-rewarded-ad-slot"
            className="min-h-[120px] w-full rounded-lg bg-white/80"
          >
            {/* PLUG GOOGLE ADS REWARDED UNIT HERE LATER */}
          </div>
          <p className="mt-2 text-center text-[11px] font-medium text-slate-500">
            {isWatching
              ? t.credits.sponsorWaitPrefix.replace('{seconds}', String(countdown ?? 0))
              : claimed
              ? t.credits.rewardReadyNote
              : t.credits.rewardPreNote.replace('{amount}', rewardStr)}
          </p>
        </div>

        {/* Action Button */}
        {claimed ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleContinue}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 px-5 py-3 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 transition-all hover:brightness-105"
            >
              <CheckCircle2 size={15} />
              <span>
                {hasPendingBuild ? t.credits.continueBuilding : t.credits.backToStudio}
              </span>
            </button>
            <button
              type="button"
              onClick={handleStartReward}
              className="flex w-full items-center justify-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/80 px-4 py-2 text-[11px] font-semibold text-sky-700 transition-colors hover:border-sky-300 hover:bg-sky-100"
            >
              <Sparkles size={12} />
              <span>{t.credits.addMoreBtn.replace('{amount}', rewardStr)}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleStartReward}
            disabled={isWatching}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-5 py-3 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 disabled:cursor-wait disabled:opacity-80"
          >
            {isWatching ? (
              <>
                <Clock size={14} className="animate-pulse" />
                <span className="tabular-nums">
                  {t.credits.claimingPrefix
                    .replace('{amount}', rewardStr)
                    .replace('{seconds}', String(countdown ?? 0))}
                </span>
              </>
            ) : (
              <>
                <Play size={14} className="fill-current" />
                <span>{t.credits.watchAdBtn.replace('{amount}', rewardStr)}</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

const BANNER_REFRESH_INTERVAL_MS = 15 * 60 * 1000;

interface BannerAdSlotProps {
  className?: string;
}

export function BannerAdSlot({ className = '' }: BannerAdSlotProps) {
  const { t } = useLanguage();
  const [dismissed, setDismissed] = useState(false);
  const [refreshCycle, setRefreshCycle] = useState(0);

  useEffect(() => {
    if (dismissed) return;
    const timer = window.setInterval(() => {
      setRefreshCycle(c => c + 1);
    }, BANNER_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [dismissed]);

  if (dismissed) return null;

  return (
    <div
      className={`flex shrink-0 items-center justify-between gap-3 border-t border-[#E2E8F0] bg-white/90 px-4 py-1.5 backdrop-blur-sm ${className}`}
    >
      <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:inline">
        {t.credits.sponsored}
      </span>

      <div
        id="endlock-banner-ad-slot"
        data-refresh-cycle={refreshCycle}
        className="min-h-[28px] flex-1 rounded-lg border border-dashed border-slate-200/90 bg-slate-50/70"
      >
        {/* PLUG GOOGLE ADS BANNER UNIT HERE LATER */}
      </div>

      <button
        type="button"
        onClick={() => setDismissed(true)}
        title={t.credits.hideBanner}
        aria-label={t.credits.hideBanner}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
      >
        <X size={13} />
      </button>
    </div>
  );
}
