import { Sparkles, Zap, Infinity as InfinityIcon } from 'lucide-react';
import { calculatePromptCost, formatCredits } from '@/utils/buildCredits';

interface LiveCreditsStatusBarProps {
  prompt: string;
  buildCredits: number;
  hasByokOrKilo: boolean;
  onOpenRewardModal: () => void;
  hasGenerated?: boolean;
  hasAttachments?: boolean;
}

export function LiveCreditsStatusBar({
  prompt,
  buildCredits,
  hasByokOrKilo,
  onOpenRewardModal,
  hasGenerated = false,
  hasAttachments = false,
}: LiveCreditsStatusBarProps) {
  const costResult = calculatePromptCost(prompt, {
    mode: 'build',
    hasByokKey: hasByokOrKilo,
    isFollowUp: hasGenerated,
    hasAttachments,
  });

  const estimatedCost = costResult.cost;
  const remainingCredits = Math.max(0, buildCredits - estimatedCost);

  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/80 via-white to-cyan-50/80 px-3 py-2 text-xs shadow-2xs transition-all duration-300">
      {hasByokOrKilo ? (
        <div className="flex items-center gap-2 font-bold text-emerald-800">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
            <InfinityIcon size={12} />
          </span>
          <span className="bg-gradient-to-r from-emerald-700 to-teal-700 bg-clip-text text-transparent">
            ♾️ Unlimited (Kilo / BYOK Connected)
          </span>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 font-bold text-slate-700">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-white shadow-xs">
              <Zap size={11} fill="currentColor" />
            </span>
            <span className="tabular-nums transition-all duration-300">
              ⚡ {formatCredits(buildCredits)} Credits Available
            </span>
          </div>

          <div className="flex items-center gap-2 font-semibold">
            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700 ring-1 ring-indigo-200/80">
              Cost: <strong className="tabular-nums">⚡ {estimatedCost}</strong>
            </span>
            <span className="text-slate-400">→</span>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 tabular-nums ring-1 ${
                buildCredits < estimatedCost
                  ? 'bg-red-50 text-red-700 ring-red-200 font-bold'
                  : 'bg-emerald-50 text-emerald-700 ring-emerald-200/80 font-bold'
              }`}
            >
              Left: {formatCredits(remainingCredits)}
            </span>

            <button
              type="button"
              onClick={onOpenRewardModal}
              title="Refill credits (+3.0)"
              className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs transition-transform hover:scale-105 active:scale-95"
            >
              <Sparkles size={11} />
              <span>+3.0 Refill</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
