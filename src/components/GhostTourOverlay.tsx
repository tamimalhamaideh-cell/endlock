import { useEffect, useState, useCallback } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react';

export const ENDLOCK_TOUR_STORAGE_KEY = 'endlock_toured';

interface TourStepConfig {
  id: string;
  target: string;
  badge: string;
  title: string;
  description: string;
  missingHint: string;
}

const TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'starter-templates',
    target: 'starter-templates',
    badge: 'Step 1 of 3',
    title: '6 One-Click Starter Templates',
    description:
      'Pick a ready-made starter card—from SaaS Dashboards to 3D Racers and WebRTC Multiplayer—to prefill a complete build prompt in one click.',
    missingHint: 'Available on the home page right below the main prompt box.',
  },
  {
    id: 'visual-edit',
    target: 'visual-edit',
    badge: 'Step 2 of 3',
    title: 'Live Tweak Sliders & Visual Edit',
    description:
      'Tune game physics at 60fps with zero AI wait using Tweak Physics sliders, or inspect and edit 3D meshes and elements directly on the canvas.',
    missingHint: 'Appears in the Live Preview toolbar as soon as your first app or game renders.',
  },
  {
    id: 'share-github',
    target: 'share-github',
    badge: 'Step 3 of 3',
    title: '1-Click Share, Secrets & GitHub',
    description:
      'Push your full multi-file project straight to GitHub, store Supabase or Stripe keys in encrypted Secrets, or copy an instant live-app link.',
    missingHint: 'Located in the top header bar next to Settings and API Keys.',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface GhostTourOverlayProps {
  active: boolean;
  onComplete?: () => void;
}

export function GhostTourOverlay({ active, onComplete }: GhostTourOverlayProps) {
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

  const dismissTour = useCallback(() => {
    try {
      localStorage.setItem(ENDLOCK_TOUR_STORAGE_KEY, '1');
    } catch {
      // ignore storage failure
    }
    setVisible(false);
    onComplete?.();
  }, [onComplete]);

  const currentStep = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];

  const measureTarget = useCallback(() => {
    if (!visible || !active) return;
    const selector = `[data-tour="${currentStep.target}"]`;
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
  }, [visible, active, currentStep.target]);

  useEffect(() => {
    if (!visible || !active) return;
    const selector = `[data-tour="${currentStep.target}"]`;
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
  }, [visible, active, currentStep.target, stepIndex, measureTarget]);

  useEffect(() => {
    if (!visible || !active) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissTour();
      } else if (e.key === 'ArrowRight') {
        if (stepIndex < TOUR_STEPS.length - 1) {
          setStepIndex(i => i + 1);
        } else {
          dismissTour();
        }
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        setStepIndex(i => i - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [visible, active, stepIndex, dismissTour]);

  if (!visible || !active) return null;

  const isLastStep = stepIndex === TOUR_STEPS.length - 1;
  const padding = 8;

  // Compute safe tooltip card placement within viewport
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardWidth = Math.min(360, vw - 24);
  const estimatedCardHeight = 235;

  let cardStyle: { top?: number; left?: number; transform?: string } = {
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
      aria-label="Quick Studio Tour"
      className="fixed inset-0 z-[120]"
    >
      {/* Dim backdrop (when no target rect is mounted on screen, use full scrim; otherwise cutout ring creates scrim) */}
      {!targetRect ? (
        <div
          onClick={dismissTour}
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] transition-opacity"
        />
      ) : (
        <>
          <div
            onClick={dismissTour}
            className="absolute inset-0 bg-transparent"
          />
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
            <span>{currentStep.badge}</span>
          </span>
          <button
            type="button"
            onClick={dismissTour}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
          >
            <X size={11} />
            <span>Skip Tour</span>
          </button>
        </div>

        <h3 className="text-sm font-bold text-slate-900">{currentStep.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{currentStep.description}</p>

        {!targetRect && (
          <p className="mt-2 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-500">
            {currentStep.missingHint}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {/* Progress dots */}
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Go to ${s.badge}`}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-5 bg-indigo-600'
                    : idx < stepIndex
                    ? 'w-2 bg-indigo-300'
                    : 'w-2 bg-slate-200'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex(i => Math.max(0, i - 1))}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <ArrowLeft size={12} />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLastStep) {
                  dismissTour();
                } else {
                  setStepIndex(i => i + 1);
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-indigo-700"
            >
              {isLastStep ? (
                <>
                  <Check size={12} />
                  <span>Done</span>
                </>
              ) : (
                <>
                  <span>Next</span>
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
