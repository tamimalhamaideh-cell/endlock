import { useEffect, useRef, useState } from 'react';
import { Clock, Play, Sparkles, Tag, X, Zap } from 'lucide-react';
import {
  MidnightCountdown,
  REWARDED_AD_CREDITS,
  addBuildCredits,
  checkAndApplyDailyCreditReset,
  formatCredits,
  getTimeUntilLocalMidnight,
  redeemPromoCode,
} from '@/utils/buildCredits';
import { shouldStripAdsAndWatermarks, subscribeTitanMode } from '@/services/titanModeGate';
import { useLanguage } from '@/i18n/LanguageContext';

interface AdRewardModalProps {
  open: boolean;
  currentCredits: number;
  requiredCost?: number | null;
  rateLimitReached?: boolean;
  onClose: () => void;
  onRewardGranted?: (added: number, nextBalance: number) => void;
  hasPendingBuild?: boolean;
}

const REWARD_COUNTDOWN_SECONDS = 15;

export interface StudioAdConfig {
  enabled: boolean;
  rewardedSlotId: string;
  bannerSlotId: string;
  network: 'adsense-ready' | 'custom';
  testMode: boolean;
  rewardCredits: number;
}

declare global {
  interface Window {
    STUDIO_AD_CONFIG?: StudioAdConfig;
    AdRevenueManager?: typeof AdRevenueManager;
  }
}

export function initStudioAdConfig(): StudioAdConfig {
  const cfg: StudioAdConfig = {
    enabled: true,
    rewardedSlotId: 'ad-slot-rewarded',
    bannerSlotId: 'ad-slot-banner',
    network: 'adsense-ready',
    testMode: true,
    rewardCredits: REWARDED_AD_CREDITS,
  };
  if (typeof window !== 'undefined') {
    window.STUDIO_AD_CONFIG = Object.assign(cfg, window.STUDIO_AD_CONFIG || {});
    return window.STUDIO_AD_CONFIG;
  }
  return cfg;
}

const adTelemetry = {
  rewardedImpressions: 0,
  bannerImpressions: 0,
  rewardsGranted: 0,
  creditsIssued: 0,
};

export const AdRevenueManager = {
  getConfig(): StudioAdConfig {
    return initStudioAdConfig();
  },
  setConfig(patch: Partial<StudioAdConfig>): StudioAdConfig {
    const next = Object.assign(initStudioAdConfig(), patch || {});
    if (typeof window !== 'undefined') {
      window.STUDIO_AD_CONFIG = next;
    }
    return next;
  },
  getSlotIds(): { rewarded: string; banner: string } {
    const cfg = initStudioAdConfig();
    return { rewarded: cfg.rewardedSlotId, banner: cfg.bannerSlotId };
  },
  recordImpression(slot: 'rewarded' | 'banner'): void {
    if (slot === 'rewarded') adTelemetry.rewardedImpressions++;
    else adTelemetry.bannerImpressions++;
  },
  recordRewardGranted(credits: number): void {
    adTelemetry.rewardsGranted++;
    adTelemetry.creditsIssued += Number(credits) || 0;
  },
  getStats() {
    return {
      ...adTelemetry,
      rewardedMounted:
        typeof document !== 'undefined' && Boolean(document.getElementById(initStudioAdConfig().rewardedSlotId)),
      bannerMounted:
        typeof document !== 'undefined' && Boolean(document.getElementById(initStudioAdConfig().bannerSlotId)),
    };
  },
};

initStudioAdConfig();
if (typeof window !== 'undefined') {
  window.AdRevenueManager = AdRevenueManager;
}

export function AdRewardModal({
  open,
  currentCredits,
  requiredCost,
  rateLimitReached = false,
  onClose,
  onRewardGranted,
  hasPendingBuild = false,
}: AdRewardModalProps) {
  const { t } = useLanguage();
  const [countdown, setCountdown] = useState<number | null>(null);
  const [midnightCountdown, setMidnightCountdown] = useState<MidnightCountdown>(() =>
    getTimeUntilLocalMidnight()
  );
  const onRewardGrantedRef = useRef(onRewardGranted);
  const onCloseRef = useRef(onClose);
  const requiredCostRef = useRef(requiredCost);
  onRewardGrantedRef.current = onRewardGranted;
  onCloseRef.current = onClose;
  requiredCostRef.current = requiredCost;

  const [lastRefillNotice, setLastRefillNotice] = useState<string | null>(null);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [adsSuppressed, setAdsSuppressed] = useState(() => shouldStripAdsAndWatermarks());

  useEffect(() => {
    setAdsSuppressed(shouldStripAdsAndWatermarks());
    return subscribeTitanMode(() => setAdsSuppressed(shouldStripAdsAndWatermarks()));
  }, []);

  useEffect(() => {
    if (!open) {
      setCountdown(null);
      setLastRefillNotice(null);
      setPromoCodeInput('');
      setPromoFeedback(null);
      return;
    }
    setCountdown(null);
    setMidnightCountdown(getTimeUntilLocalMidnight());
    AdRevenueManager.recordImpression('rewarded');

    const midnightTimer = window.setInterval(() => {
      checkAndApplyDailyCreditReset();
      setMidnightCountdown(getTimeUntilLocalMidnight());
    }, 1000);
    return () => {
      window.clearInterval(midnightTimer);
    };
  }, [open]);

  useEffect(() => {
    if (!open || countdown === null) return;
    if (countdown <= 0) {
      const nextBalance = addBuildCredits(REWARDED_AD_CREDITS);
      AdRevenueManager.recordRewardGranted(REWARDED_AD_CREDITS);
      setCountdown(null);
      const needed = requiredCostRef.current;
      onRewardGrantedRef.current?.(REWARDED_AD_CREDITS, nextBalance);
      if (typeof needed === 'number' && nextBalance < needed) {
        const remainingNeeded = Math.max(0, needed - nextBalance);
        const refillsLeft = Math.ceil(remainingNeeded / REWARDED_AD_CREDITS);
        setLastRefillNotice(
          `+${formatCredits(REWARDED_AD_CREDITS)} added! Balance is now ${formatCredits(nextBalance)} / ${formatCredits(needed)} — complete ${refillsLeft} more refill (+${formatCredits(REWARDED_AD_CREDITS)}) to unlock this build (leftover stays saved!).`
        );
      } else {
        onCloseRef.current();
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [open, countdown]);

  if (!open || adsSuppressed) return null;

  const rewardStr = formatCredits(REWARDED_AD_CREDITS);
  const isWatching = countdown !== null && countdown > 0;
  const elapsedSeconds =
    countdown !== null ? Math.max(0, REWARD_COUNTDOWN_SECONDS - countdown) : 0;
  const progressPct = Math.min(
    100,
    Math.round((elapsedSeconds / REWARD_COUNTDOWN_SECONDS) * 100)
  );
  const shortfall =
    typeof requiredCost === 'number' && requiredCost > currentCredits
      ? Math.max(0, requiredCost - currentCredits)
      : null;
  const refillsRequired =
    shortfall !== null && shortfall > 0 ? Math.ceil(shortfall / REWARDED_AD_CREDITS) : 0;
  const projectedBalanceAfterRefills =
    currentCredits + refillsRequired * REWARDED_AD_CREDITS;
  const projectedLeftover =
    typeof requiredCost === 'number' && refillsRequired > 0
      ? Math.max(0, projectedBalanceAfterRefills - requiredCost)
      : 0;
  const showOutOfTokensNotice = Boolean(
    rateLimitReached || currentCredits <= 0 || shortfall !== null
  );

  const handleStartReward = () => {
    if (isWatching) return;
    setLastRefillNotice(null);
    setCountdown(REWARD_COUNTDOWN_SECONDS);
  };

  const handleRedeemPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (isWatching) return;
    const res = redeemPromoCode(promoCodeInput);
    setPromoFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setPromoCodeInput('');
      onRewardGrantedRef.current?.(res.added, res.nextBalance);
      const needed = requiredCostRef.current;
      if (typeof needed !== 'number' || res.nextBalance >= needed) {
        onCloseRef.current();
      }
    }
  };

  const midnightCountdownLabel = t.credits.midnightResetCountdown
    .replace('{hours}', String(midnightCountdown.hours))
    .replace('{minutes}', String(midnightCountdown.minutes));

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
              {rateLimitReached
                ? t.credits.dailyTokensFinishedTitle
                : currentCredits <= 0 || shortfall !== null
                ? 'Out of Credits — Watch Short Ad for +3.0 More Credits'
                : t.credits.getMoreTitle.replace('{amount}', rewardStr)}
            </h2>
            <p className="text-xs text-slate-500">
              {t.credits.balanceLabel}{' '}
              <span className="font-bold tabular-nums text-indigo-700">
                ⚡ {formatCredits(currentCredits)} {t.credits.buildsUnit}
              </span>
              {shortfall !== null && (
                <span>
                  {' '}
                  • {t.credits.needsPrefix} ⚡ {formatCredits(requiredCost ?? 0)} {t.credits.needsSuffix}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Multi-Refill Rollover Notice when another refill is needed */}
        {lastRefillNotice && (
          <div className="mb-3 rounded-xl border border-emerald-300 bg-emerald-50/90 px-3.5 py-2.5 text-[11.5px] font-semibold leading-relaxed text-emerald-900">
            {lastRefillNotice}
          </div>
        )}

        {/* Out-of-tokens / Rate-limit Friendly Notice + Live Midnight Countdown + Direct Keys CTA */}
        {showOutOfTokensNotice ? (
          <div className="mb-4 rounded-xl border border-amber-200/90 bg-gradient-to-br from-amber-50/90 to-indigo-50/70 p-3.5">
            <p className="text-xs font-bold text-slate-900">
              {rateLimitReached
                ? t.credits.dailyTokensFinishedTitle
                : 'Out of Credits — Watch Short Ad for +3.0 More Credits'}
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-600">
              {rateLimitReached
                ? t.credits.dailyTokensFinishedBody
                : shortfall !== null && refillsRequired > 1
                ? `Watch a short ad or apply a promo code — complete ${refillsRequired} refills (+${rewardStr} each = ${formatCredits(projectedBalanceAfterRefills)} total) to run this ⚡ ${formatCredits(requiredCost ?? 0)} build.${projectedLeftover > 0 ? ` Leftover ${formatCredits(projectedLeftover)} credit(s) stay saved.` : ''}`
                : `Your build credits reached 0. Watch a short 15s ad for +${rewardStr} instant credits or enter a promo code below.`}
            </p>
            <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-amber-200/70 bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold tabular-nums text-amber-800">
              <Clock size={13} className="shrink-0 text-amber-600" />
              <span>{midnightCountdownLabel}</span>
            </div>
          </div>
        ) : (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-2 text-[11.5px] font-semibold tabular-nums text-slate-700">
            <span className="flex items-center gap-1.5">
              <Clock size={13} className="shrink-0 text-indigo-600" />
              <span>{midnightCountdownLabel}</span>
            </span>
          </div>
        )}

        {/* 15-second Promo Countdown Reward Card (#ad-slot-rewarded) */}
        <div
          id="ad-slot-rewarded"
          data-ad-slot="rewarded"
          className="mb-3 rounded-xl border border-dashed border-sky-200 bg-sky-50/50 p-3"
        >
          <div className="rounded-lg border border-indigo-100/90 bg-gradient-to-br from-white via-sky-50/60 to-indigo-50/70 p-3.5 text-center shadow-2xs">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/20">
              <Sparkles size={16} />
            </div>
            <p className="text-xs font-bold text-slate-800">
              {isWatching
                ? t.credits.sponsorWaitPrefix.replace('{seconds}', String(countdown ?? 0))
                : t.credits.getMoreTitle.replace('{amount}', rewardStr)}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              {isWatching
                ? hasPendingBuild
                  ? t.credits.continueBuilding
                  : t.credits.rewardReadyNote
                : t.credits.rewardPreNote.replace('{amount}', rewardStr)}
            </p>

            {isWatching && (
              <div className="mt-3">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-500 transition-all duration-700 ease-linear"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10.5px] font-semibold tabular-nums text-indigo-700">
                  <span>{progressPct}%</span>
                  <span>{countdown}s</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={handleStartReward}
          disabled={isWatching}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-5 py-3 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 disabled:cursor-wait disabled:opacity-85"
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

        {/* Promo Code Refill */}
        <form onSubmit={handleRedeemPromo} className="mt-3.5 border-t border-slate-100 pt-3">
          <label
            htmlFor="endlock-promo-code-input"
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-600"
          >
            <Tag size={12} className="text-indigo-600" />
            <span>Promo Code Refill</span>
            <span className="font-medium text-slate-400">(e.g. ENDLOCK3)</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              id="endlock-promo-code-input"
              type="text"
              value={promoCodeInput}
              onChange={e => setPromoCodeInput(e.target.value)}
              disabled={isWatching}
              placeholder="Enter promo code..."
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-800 placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isWatching || !promoCodeInput.trim()}
              className="shrink-0 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 disabled:opacity-45"
            >
              Redeem
            </button>
          </div>
          {promoFeedback && (
            <p
              className={`mt-1.5 text-[11px] font-semibold ${
                promoFeedback.ok ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {promoFeedback.text}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

interface BannerAdSlotProps {
  className?: string;
}

export function BannerAdSlot({ className = '' }: BannerAdSlotProps) {
  const { t } = useLanguage();
  const [dismissed, setDismissed] = useState(false);
  const [adsSuppressed, setAdsSuppressed] = useState(() => shouldStripAdsAndWatermarks());

  useEffect(() => {
    setAdsSuppressed(shouldStripAdsAndWatermarks());
    return subscribeTitanMode(() => setAdsSuppressed(shouldStripAdsAndWatermarks()));
  }, []);

  if (dismissed || adsSuppressed) return null;

  return (
    <div
      className={`flex shrink-0 items-center justify-between gap-3 border-t border-[#E2E8F0] bg-white/90 px-4 py-1.5 backdrop-blur-sm ${className}`}
    >
      <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:inline">
        {t.credits.sponsored}
      </span>

      <div
        id="ad-slot-banner"
        data-ad-slot="banner"
        className="flex min-h-[28px] flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200/90 bg-slate-50/70 px-2"
      >
        <span className="text-[10.5px] font-medium text-slate-400">
          Endlock AI Studio — Build &amp; share web apps free
        </span>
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
