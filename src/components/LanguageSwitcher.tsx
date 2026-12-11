import { useState, useRef, useEffect } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { useLanguage, LANGUAGES } from '@/i18n/LanguageContext';

interface LanguageSwitcherProps {
  variant?: 'header' | 'sidebar';
  className?: string;
}

export function LanguageSwitcher({
  variant = 'header',
  className = '',
}: LanguageSwitcherProps) {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const current = LANGUAGES.find(l => l.code === language) ?? LANGUAGES[0];

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (variant === 'sidebar') {
    return (
      <div ref={ref} className={`relative ${className}`}>
        <button
          type="button"
          onClick={() => setOpen(prev => !prev)}
          aria-expanded={open}
          aria-label={t.settings.language}
          className="flex items-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/75 px-3 py-1.5 text-[11px] font-semibold text-sky-700 transition-all hover:border-sky-300 hover:bg-sky-100 active:scale-[0.97]"
        >
          <Globe size={12} />
          <span>{current.flagEmoji}</span>
          <span className="font-bold">{current.flag}</span>
          <ChevronDown size={11} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div className="absolute bottom-full start-0 z-50 mb-1.5 max-h-72 w-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/15">
            {LANGUAGES.map(lang => {
              const isSelected = lang.code === language;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    setLanguage(lang.code);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start text-xs transition-colors ${
                    isSelected
                      ? 'bg-indigo-50 font-semibold text-indigo-700'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-base leading-none">{lang.flagEmoji}</span>
                  <span className="min-w-0 flex-1 truncate">{lang.nativeLabel}</span>
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    {lang.flag}
                  </span>
                  {isSelected && <Check size={13} className="shrink-0 text-indigo-600" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        aria-expanded={open}
        aria-label={t.settings.language}
        title={`${t.settings.language}: ${current.nativeLabel}`}
        className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/90 bg-white/90 px-3 py-1 text-[11px] font-semibold text-sky-800 shadow-2xs backdrop-blur-sm transition-all hover:border-sky-300 hover:bg-sky-50 hover:text-sky-950 active:scale-[0.97]"
      >
        <span aria-hidden="true">🌐</span>
        <span className="font-bold tracking-wide">{current.flag}</span>
        <ChevronDown
          size={12}
          className={`text-sky-600 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.settings.language}
          className="absolute end-0 top-full z-50 mt-1.5 max-h-80 w-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/15"
        >
          {LANGUAGES.map(lang => {
            const isSelected = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  setLanguage(lang.code);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-xs transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/90 font-semibold text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="text-base leading-none" aria-hidden="true">
                  {lang.flagEmoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{lang.nativeLabel}</div>
                  <div className="truncate text-[10px] text-slate-400">{lang.label}</div>
                </div>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    isSelected ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {lang.flag}
                </span>
                {isSelected && <Check size={13} className="shrink-0 text-indigo-600" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
