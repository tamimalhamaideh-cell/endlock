import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Cpu, Sparkles } from 'lucide-react';
import {
  FRONTIER_MODEL_OPTIONS,
  type FrontierModelId,
} from '@/services/aiService';

interface ModelTierPillProps {
  model: FrontierModelId;
  onChange: (nextModel: FrontierModelId) => void;
  disabled?: boolean;
  openDirection?: 'up' | 'down';
  compact?: boolean;
}

export function ModelTierPill({
  model,
  onChange,
  disabled = false,
  openDirection = 'up',
  compact = false,
}: ModelTierPillProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeOption =
    FRONTIER_MODEL_OPTIONS.find(opt => opt.id === model) ?? FRONTIER_MODEL_OPTIONS[0];

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          if (!disabled) setOpen(prev => !prev);
        }}
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={`Selected AI model: ${activeOption.label} (using your connected account credits)`}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold shadow-2xs transition-all active:scale-[0.97] disabled:opacity-45 ${
          compact ? 'h-8' : 'h-9'
        } ${
          activeOption.isFreeTier
            ? 'border-emerald-200/90 bg-emerald-50/85 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100/80'
            : 'border-indigo-300/90 bg-gradient-to-r from-indigo-50 to-violet-50 text-indigo-800 hover:border-indigo-400 hover:from-indigo-100/80 hover:to-violet-100/80'
        }`}
      >
        {activeOption.isFreeTier ? (
          <Sparkles size={12} className="shrink-0 text-emerald-600" />
        ) : (
          <Cpu size={12} className="shrink-0 text-indigo-600" />
        )}
        <span className="max-w-[92px] truncate">{activeOption.shortLabel}</span>
        <ChevronDown
          size={11}
          className={`shrink-0 opacity-70 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select AI Model Tier"
          className={`absolute end-0 z-50 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/15 ${
            openDirection === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Model Tier (Your Account Credits)
          </div>
          {FRONTIER_MODEL_OPTIONS.map(option => {
            const isSelected = option.id === model;
            return (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(option.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-indigo-50 font-bold text-indigo-800'
                    : 'font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate">{option.label}</div>
                  <div className="truncate font-mono text-[10px] font-normal text-slate-400">
                    {option.id}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                      option.isFreeTier
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-indigo-100 text-indigo-700'
                    }`}
                  >
                    {option.badge}
                  </span>
                  {isSelected && <Check size={12} className="text-indigo-600" />}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
