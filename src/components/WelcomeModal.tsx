import { useState } from 'react';
import { Sparkles, Check, Globe } from 'lucide-react';
import { useLanguage, LANGUAGES } from '@/i18n/LanguageContext';
import type { LanguageCode } from '@/i18n/translations';

interface WelcomeModalProps {
  open: boolean;
}

export function WelcomeModal({ open }: WelcomeModalProps) {
  const { setLanguage, t } = useLanguage();
  const [selected, setSelected] = useState<LanguageCode | null>(null);

  if (!open) return null;

  const handleContinue = () => {
    if (selected) {
      setLanguage(selected);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-md">
      {/* Subtle studio ambient glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-indigo-500/15 blur-[110px]" />
        <div className="absolute -bottom-32 -right-32 h-[420px] w-[420px] rounded-full bg-cyan-500/15 blur-[110px]" />
      </div>

      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-8 shadow-2xl shadow-slate-900/10 animate-[fadeInUp_0.45s_ease-out]">
        {/* Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 shadow-lg shadow-indigo-500/25">
            <Sparkles size={22} className="text-white" />
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {t.welcome.title}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
            {t.welcome.subtitle}
          </p>
        </div>

        {/* Language grid */}
        <div className="mb-6">
          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Globe size={13} className="text-indigo-500" />
            {t.welcome.selectLanguage}
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {LANGUAGES.map(lang => {
              const isSelected = selected === lang.code;
              return (
                <button
                  key={lang.code}
                  onClick={() => setSelected(lang.code)}
                  className={`group relative flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-200 ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/25 shadow-xs'
                      : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      isSelected ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'
                    }`}
                  >
                    {lang.flag}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${isSelected ? 'text-indigo-900' : 'text-slate-900'}`}>
                      {lang.nativeLabel}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">{lang.label}</p>
                  </div>
                  {isSelected && (
                    <div className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 shadow-xs">
                      <Check size={11} className="text-white" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Continue button */}
        <button
          onClick={handleContinue}
          disabled={!selected}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition-all hover:brightness-105 hover:shadow-lg hover:shadow-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:brightness-100"
        >
          {t.welcome.continue}
        </button>
      </div>
    </div>
  );
}
