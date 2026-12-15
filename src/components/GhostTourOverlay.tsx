import { useEffect, useState, useCallback } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { TOUR_STEP_ORDER, TOUR_TRANSLATIONS, type TourStepId } from '@/i18n/tourTranslations';

export const ENDLOCK_TOUR_STORAGE_KEY = 'endlock_toured';

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface GhostTourOverlayProps {
  active: boolean;
  replayNonce?: number;
  onComplete?: () => void;
  onStepChange?: (stepId: TourStepId) => void;
}

export function GhostTourOverlay({
  active,
  replayNonce = 0,
  onComplete,
  onStepChange,
}: GhostTourOverlayProps) {
  const { language } = useLanguage();
  const tourCopy = TOUR_TRANSLATIONS[language] ?? TOUR_TRANSLATIONS.en;

  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return !localStorage.getItem(ENDLOCK_TOUR_STORAGE_KEY);
    } catch {
      return false;
    }
  });
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);

  useEffect(() => {
    if (replayNonce > 0) {
      setStepIndex(0);
      setVisible(true);
    }
  }, [replayNonce]);

  const dismissTour = useCallback(() => {
    try {
      localStorage.setItem(ENDLOCK_TOUR_STORAGE_KEY, '1');
    } catch {
      // ignore storage failure
    }
    setVisible(false);
    onComplete?.();
  }, [onComplete]);

  const totalSteps = TOUR_STEP_ORDER.length;
  const safeIndex = Math.min(Math.max(0, stepIndex), totalSteps - 1);
  const currentMeta = TOUR_STEP_ORDER[safeIndex] || TOUR_STEP_ORDER[0];
  const currentStepCopy = tourCopy.steps[currentMeta.id];
  const badgeLabel = tourCopy.stepBadge
    .replace('{current}', String(safeIndex + 1))
    .replace('{total}', String(totalSteps));

  const measureTarget = useCallback(() => {
    if (!visible || !active) return;
    const selector = `[data-tour="${currentMeta.target}"]`;
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
    const el = candidates.find(node => {
      const r = node.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (!el) {
      setTargetRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }, [visible, active, currentMeta.target]);

  useEffect(() => {
    if (!visible || !active) return;
    onStepChange?.(currentMeta.id);
    const selector = `[data-tour="${currentMeta.target}"]`;
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
    const el = candidates.find(node => {
      const r = node.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (el) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
    const timer = window.setTimeout(measureTarget, 120);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [visible, active, currentMeta.id, currentMeta.target, safeIndex, measureTarget, onStepChange]);

  useEffect(() => {
    if (!visible || !active) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissTour();
      } else if (e.key === 'ArrowRight') {
        if (safeIndex < totalSteps - 1) {
          setStepIndex(i => Math.min(totalSteps - 1, i + 1));
        } else {
          dismissTour();
        }
      } else if (e.key === 'ArrowLeft' && safeIndex > 0) {
        setStepIndex(i => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [visible, active, safeIndex, totalSteps, dismissTour]);

  if (!visible || !active) return null;

  const isLastStep = safeIndex === totalSteps - 1;
  const padding = 8;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardWidth = Math.min(390, vw - 24);
  const estimatedCardHeight = 278;

  let cardStyle: { top?: number; left?: number } = {
    top: Math.max(24, vh / 2 - estimatedCardHeight / 2),
    left: Math.max(12, vw / 2 - cardWidth / 2),
  };

  if (targetRect) {
    const spaceBelow = vh - (targetRect.top + targetRect.height + padding);
    const spaceAbove = targetRect.top - padding;
    const placeBelow = spaceBelow >= estimatedCardHeight + 16 || spaceBelow >= spaceAbove;
    const rawTop = placeBelow
      ? targetRect.top + targetRect.height + padding + 12
      : Math.max(16, targetRect.top - padding - estimatedCardHeight - 12);
    const clampedTop = Math.min(Math.max(16, rawTop), Math.max(16, vh - estimatedCardHeight - 16));
    const centeredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.min(Math.max(12, centeredLeft), Math.max(12, vw - cardWidth - 12));
    cardStyle = { top: clampedTop, left: clampedLeft };
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tourCopy.ariaLabel}
      className="fixed inset-0 z-[120]"
    >
      {/* Dim backdrop */}
      {!targetRect ? (
        <div
          onClick={dismissTour}
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] transition-opacity"
        />
      ) : (
        <>
          <div onClick={dismissTour} className="absolute inset-0 bg-transparent" />
          <div
            aria-hidden="true"
            style={{
              top: Math.max(4, targetRect.top - padding),
              left: Math.max(4, targetRect.left - padding),
              width: targetRect.width + padding * 2,
              height: targetRect.height + padding * 2,
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.64)',
            }}
            className="pointer-events-none fixed rounded-2xl border-2 border-indigo-400 bg-transparent ring-4 ring-indigo-500/30 transition-all duration-200 ease-out"
          />
        </>
      )}

      {/* Spotlight Card */}
      <div
        style={{
          width: `${cardWidth}px`,
          top: cardStyle.top,
          left: cardStyle.left,
        }}
        className="fixed z-[125] rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xl shadow-slate-950/30 transition-all duration-200 ease-out"
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-200/80">
            <Sparkles size={11} className="text-indigo-600" />
            <span>{badgeLabel}</span>
          </span>

          {/* Progress dots */}
          <div className="flex items-center gap-1">
            {TOUR_STEP_ORDER.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={tourCopy.stepBadge
                  .replace('{current}', String(idx + 1))
                  .replace('{total}', String(totalSteps))}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === safeIndex
                    ? 'w-4 bg-indigo-600'
                    : idx < safeIndex
                    ? 'w-1.5 bg-indigo-300'
                    : 'w-1.5 bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>

        <h3 className="text-sm font-bold text-slate-900">{currentStepCopy.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
          {currentStepCopy.description}
        </p>

        {!targetRect && (
          <p className="mt-2 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-500">
            {currentStepCopy.missingHint}
          </p>
        )}

        {/* Permanent bottom bar with Skip Tour pinned on EVERY step */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={dismissTour}
            data-testid="tour-skip-bottom"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-200 hover:text-slate-900"
          >
            <X size={12} />
            <span>{tourCopy.skipTour}</span>
          </button>

          <div className="flex items-center gap-1.5">
            {safeIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex(i => Math.max(0, i - 1))}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <ArrowLeft size={12} />
                <span>{tourCopy.back}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLastStep) {
                  dismissTour();
                } else {
                  setStepIndex(i => Math.min(totalSteps - 1, i + 1));
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-indigo-700"
            >
              {isLastStep ? (
                <>
                  <Check size={12} />
                  <span>{tourCopy.done}</span>
                </>
              ) : (
                <>
                  <span>{tourCopy.next}</span>
                  <ArrowRight size={12} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
