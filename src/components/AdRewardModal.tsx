import { useEffect, useRef, useState } from 'react';
import { Clock, KeyRound, Play, Sparkles, X, Zap } from 'lucide-react';
import {
  MidnightCountdown,
  REWARDED_AD_CREDITS,
  addBuildCredits,
  checkAndApplyDailyCreditReset,
  formatCredits,
  getTimeUntilLocalMidnight,
} from '@/utils/buildCredits';
import { useLanguage } from '@/i18n/LanguageContext';

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

const ADSENSE_CLIENT_ID = (import.meta.env.VITE_ADSENSE_CLIENT_ID || '').trim();
const ADSENSE_REWARD_SLOT = (import.meta.env.VITE_ADSENSE_REWARD_SLOT || '').trim();
const ADSENSE_BANNER_SLOT = (import.meta.env.VITE_ADSENSE_BANNER_SLOT || '').trim();

function isValidAdSenseClientId(clientId: string): boolean {
  return /^(?:ca-)?pub-\d{10,}$/i.test(clientId);
}

function isValidAdSenseSlotId(slotId: string): boolean {
  return /^\d{6,}$/.test(slotId);
}

const HAS_VALID_ADSENSE_CLIENT = isValidAdSenseClientId(ADSENSE_CLIENT_ID);
const HAS_VALID_REWARD_SLOT = isValidAdSenseSlotId(ADSENSE_REWARD_SLOT);
const HAS_VALID_BANNER_SLOT = isValidAdSenseSlotId(ADSENSE_BANNER_SLOT);

let adsenseScriptInjected = false;

function ensureAdSenseScriptLoaded(clientId: string) {
  if (!isValidAdSenseClientId(clientId) || typeof document === 'undefined') return;
  const scriptSrc = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  if (
    !adsenseScriptInjected &&
    !document.querySelector('script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')
  ) {
    adsenseScriptInjected = true;
    const script = document.createElement('script');
    script.async = true;
    script.src = scriptSrc;
    script.crossOrigin = 'anonymous';
    document.head.appendChild(script);
  }
}

function scheduleAdSensePush(insEl: HTMLElement | null): () => void {
  if (typeof window === 'undefined' || !insEl) return () => {};
  const rafId = window.requestAnimationFrame(() => {
    if (!insEl.isConnected) return;
    if (
      insEl.hasAttribute('data-adsbygoogle-status') ||
      insEl.hasAttribute('data-ad-status') ||
      insEl.dataset.endlockAdPushed === '1'
    ) {
      return;
    }
    insEl.dataset.endlockAdPushed = '1';
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ignore duplicate or blocked AdSense push attempts safely
    }
  });
  return () => window.cancelAnimationFrame(rafId);
}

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

const REWARD_COUNTDOWN_SECONDS = 15;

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
  const [midnightCountdown, setMidnightCountdown] = useState<MidnightCountdown>(() =>
    getTimeUntilLocalMidnight()
  );
  const [hasLiveAdSense, setHasLiveAdSense] = useState(false);
  const adSlotRef = useRef<HTMLDivElement>(null);
  const rewardInsRef = useRef<HTMLModElement>(null);
  const onRewardGrantedRef = useRef(onRewardGranted);
  const onCloseRef = useRef(onClose);
  onRewardGrantedRef.current = onRewardGranted;
  onCloseRef.current = onClose;

  const isRewardAdConfigured = HAS_VALID_ADSENSE_CLIENT && HAS_VALID_REWARD_SLOT;

  useEffect(() => {
    if (!open) {
      setCountdown(null);
      setHasLiveAdSense(false);
      return;
    }
    setCountdown(null);
    setMidnightCountdown(getTimeUntilLocalMidnight());

    let cancelAdPush = () => {};
    if (isRewardAdConfigured) {
      ensureAdSenseScriptLoaded(ADSENSE_CLIENT_ID);
      cancelAdPush = scheduleAdSensePush(rewardInsRef.current);
      setHasLiveAdSense(true);
    } else {
      const slotEl = adSlotRef.current;
      const liveUnit = Boolean(
        slotEl &&
          (slotEl.querySelector('ins.adsbygoogle[data-ad-status="filled"], iframe') ||
            slotEl.children.length > 0)
      );
      setHasLiveAdSense(liveUnit);
    }

    const midnightTimer = window.setInterval(() => {
      checkAndApplyDailyCreditReset();
      setMidnightCountdown(getTimeUntilLocalMidnight());
    }, 1000);
    return () => {
      cancelAdPush();
      window.clearInterval(midnightTimer);
    };
  }, [open, isRewardAdConfigured]);

  useEffect(() => {
    if (!open || countdown === null) return;
    if (countdown <= 0) {
      const nextBalance = addBuildCredits(REWARDED_AD_CREDITS);
      setCountdown(null);
      onRewardGrantedRef.current?.(REWARDED_AD_CREDITS, nextBalance);
      onCloseRef.current();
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
  const showOutOfTokensNotice = Boolean(
    rateLimitReached || currentCredits <= 0 || shortfall !== null
  );

  const handleStartReward = () => {
    if (isWatching) return;
    setCountdown(REWARD_COUNTDOWN_SECONDS);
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
                : t.credits.getMoreTitle.replace('{amount}', rewardStr)}
            </h2>
            <p className="text-xs text-slate-500">
              {t.credits.balanceLabel}{' '}
              <span className="font-bold tabular-nums text-indigo-700">
                {formatCredits(currentCredits)} {t.credits.buildsUnit}
              </span>
              {shortfall !== null && (
                <span>
                  {' '}
                  • {t.credits.needsPrefix} {formatCredits(requiredCost ?? 0)} {t.credits.needsSuffix}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Out-of-tokens / Rate-limit Friendly Notice + Live Midnight Countdown + Direct Keys CTA */}
        {showOutOfTokensNotice ? (
          <div className="mb-4 rounded-xl border border-amber-200/90 bg-gradient-to-br from-amber-50/90 to-indigo-50/70 p-3.5">
            <p className="text-xs font-bold text-slate-900">
              {t.credits.dailyTokensFinishedTitle}
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-600">
              {t.credits.dailyTokensFinishedBody}
            </p>
            <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-amber-200/70 bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold tabular-nums text-amber-800">
              <Clock size={13} className="shrink-0 text-amber-600" />
              <span>{midnightCountdownLabel}</span>
            </div>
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
        ) : (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-2 text-[11.5px] font-semibold tabular-nums text-slate-700">
            <span className="flex items-center gap-1.5">
              <Clock size={13} className="shrink-0 text-indigo-600" />
              <span>{midnightCountdownLabel}</span>
            </span>
          </div>
        )}

        {/* Modular Google AdSense Rewarded Slot (renders live AdSense unit when VITE_ADSENSE_CLIENT_ID + VITE_ADSENSE_REWARD_SLOT are set; otherwise falls back cleanly to promo countdown) */}
        <div className="mb-4 rounded-xl border border-dashed border-sky-200 bg-sky-50/50 p-3">
          <div
            ref={adSlotRef}
            id="endlock-rewarded-ad-slot"
            className="min-h-[12px] w-full empty:hidden"
          >
            {isRewardAdConfigured && (
              <ins
                ref={rewardInsRef}
                className="adsbygoogle block min-h-[120px] w-full overflow-hidden rounded-lg"
                data-ad-client={ADSENSE_CLIENT_ID}
                data-ad-slot={ADSENSE_REWARD_SLOT}
                data-ad-format="auto"
                data-full-width-responsive="true"
              />
            )}
          </div>

          {!hasLiveAdSense && (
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
          )}

          {hasLiveAdSense && (
            <p className="mt-2 text-center text-[11px] font-medium text-slate-500">
              {isWatching
                ? t.credits.sponsorWaitPrefix.replace('{seconds}', String(countdown ?? 0))
                : t.credits.rewardPreNote.replace('{amount}', rewardStr)}
            </p>
          )}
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
  const bannerInsRef = useRef<HTMLModElement>(null);

  const isBannerAdConfigured = HAS_VALID_ADSENSE_CLIENT && HAS_VALID_BANNER_SLOT;

  useEffect(() => {
    if (dismissed || !isBannerAdConfigured) return;
    ensureAdSenseScriptLoaded(ADSENSE_CLIENT_ID);
    return scheduleAdSensePush(bannerInsRef.current);
  }, [dismissed, refreshCycle, isBannerAdConfigured]);

  useEffect(() => {
    if (dismissed || !isBannerAdConfigured) return;
    const timer = window.setInterval(() => {
      setRefreshCycle(c => c + 1);
    }, BANNER_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [dismissed, isBannerAdConfigured]);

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
        className="flex min-h-[28px] flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200/90 bg-slate-50/70 px-2"
      >
        {isBannerAdConfigured ? (
          <ins
            ref={bannerInsRef}
            key={refreshCycle}
            className="adsbygoogle block min-h-[32px] w-full overflow-hidden"
            data-ad-client={ADSENSE_CLIENT_ID}
            data-ad-slot={ADSENSE_BANNER_SLOT}
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
        ) : (
          <span className="text-[10.5px] font-medium text-slate-400">
            Endlock AI Studio — Build &amp; share web apps free
          </span>
        )}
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
