import { useState } from 'react';
import { Search, Sparkles, Loader2, X, Palette, Layers, User2, Zap } from 'lucide-react';
import {
  ReferenceSearchEngine,
  type ReferenceMode,
  type ReferenceSpec,
} from '@/services/referenceSearchEngine';

interface ReferenceSearchPillProps {
  mode: ReferenceMode;
  lang: 'en' | 'ar';
  disabled?: boolean;
  compact?: boolean;
  onApplyReference: (generatedPrompt: string, spec: ReferenceSpec) => void;
}

const GAME_CHIPS = {
  en: ['Mbappé', 'Riyadh Kingdom Centre', 'Supercar', 'Al-Hilal'],
  ar: ['مبابي', 'برج المملكة', 'سيارة خارقة', 'الهلال'],
};

const APP_CHIPS = {
  en: ['Food Delivery App', 'Clinic Booking', 'SaaS CRM', 'E-commerce'],
  ar: ['توصيل طعام', 'حجز عيادة', 'متجر إلكتروني', 'إدارة مهام'],
};

export function ReferenceSearchPill({
  mode,
  lang,
  disabled = false,
  compact = false,
  onApplyReference,
}: ReferenceSearchPillProps) {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [spec, setSpec] = useState<ReferenceSpec | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDark = mode === 'game';
  const chips = mode === 'game' ? GAME_CHIPS[lang] : APP_CHIPS[lang];

  const runLookup = async (raw?: string) => {
    const q = (raw ?? query).trim();
    if (!q || q.length < 2 || loading || disabled) return;
    setQuery(q);
    setLoading(true);
    setError(null);
    try {
      const result = await ReferenceSearchEngine.search(q, { mode, lang });
      setSpec(result);
    } catch {
      setError(isAr ? 'تعذر البحث الآن، حاول مرة أخرى.' : 'Lookup failed, please retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleBuildWithRef = () => {
    if (!spec || disabled) return;
    const prompt = ReferenceSearchEngine.buildPromptFromReference(spec, mode, lang);
    onApplyReference(prompt, spec);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`rounded-xl border transition-all ${
        isDark
          ? 'border-cyan-500/25 bg-slate-950/70 text-slate-100'
          : 'border-indigo-200/80 bg-indigo-50/40 text-slate-800'
      } ${compact ? 'p-2' : 'p-2.5'}`}
    >
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <Search
            size={12}
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${
              isAr ? 'right-2.5' : 'left-2.5'
            } ${isDark ? 'text-cyan-400/80' : 'text-indigo-500'}`}
          />
          <input
            type="text"
            value={query}
            disabled={disabled || loading}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void runLookup();
              }
            }}
            placeholder={
              isAr
                ? 'ابحث عن مرجع / احصل على أفكار بناء...'
                : 'Search Reference / Get Build Ideas...'
            }
            className={`w-full rounded-lg border py-1.5 text-[11px] font-medium focus:outline-none focus:ring-2 disabled:opacity-50 ${
              isAr ? 'pr-7 pl-2.5' : 'pl-7 pr-2.5'
            } ${
              isDark
                ? 'border-slate-700/80 bg-slate-900/90 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:ring-cyan-400/20'
                : 'border-indigo-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:ring-indigo-300/30'
            }`}
          />
        </div>
        <button
          type="button"
          onClick={() => void runLookup()}
          disabled={disabled || loading || query.trim().length < 2}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-40 ${
            isDark
              ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 hover:bg-cyan-500/30'
              : 'bg-indigo-600 text-white hover:bg-indigo-700'
          }`}
        >
          {loading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
          <span>{isAr ? 'بحث' : 'Inspire'}</span>
        </button>
      </div>

      {/* Quick suggestion chips */}
      {!spec && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {chips.map(chip => (
            <button
              key={chip}
              type="button"
              disabled={disabled || loading}
              onClick={() => void runLookup(chip)}
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-40 ${
                isDark
                  ? 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200'
                  : 'border-indigo-200/80 bg-white text-indigo-700 hover:bg-indigo-100/70'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="mt-1.5 text-[10px] font-medium text-amber-500">{error}</p>
      )}

      {/* Visual & Feature Blueprint Card */}
      {spec && (
        <div
          className={`mt-2 rounded-lg border p-2.5 text-[11px] ${
            isDark
              ? 'border-cyan-500/30 bg-slate-900/95'
              : 'border-indigo-200 bg-white shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`font-extrabold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {isAr && spec.titleAr ? spec.titleAr : spec.title}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                    isDark ? 'bg-cyan-500/20 text-cyan-300' : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {spec.category}
                </span>
                <span className={`text-[9px] font-medium ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  {spec.sources.slice(0, 2).join(' · ')}
                  {spec.cached ? ` · ${spec.latencyMs}ms` : ''}
                </span>
              </div>
              <p className={`mt-0.5 line-clamp-2 text-[10px] leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {spec.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSpec(null)}
              title={isAr ? 'إغلاق' : 'Dismiss'}
              className={`rounded p-0.5 ${isDark ? 'text-slate-400 hover:bg-slate-800 hover:text-white' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'}`}
            >
              <X size={12} />
            </button>
          </div>

          {/* Palette swatches + character / app traits */}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1">
              <Palette size={10} className={isDark ? 'text-slate-400' : 'text-slate-500'} />
              {spec.colors.map(hex => (
                <span
                  key={hex}
                  title={hex}
                  className="h-3.5 w-3.5 rounded-full border border-white/40 shadow-xs"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            {spec.character && (
              <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${isDark ? 'text-amber-200' : 'text-amber-700'}`}>
                <User2 size={10} />
                #{spec.character.jerseyNumber} · {spec.character.bodyBuild} · {spec.character.signatureEmote.replace('_', ' ')}
              </span>
            )}
            {spec.appBlueprint && (
              <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${isDark ? 'text-indigo-200' : 'text-indigo-700'}`}>
                <Layers size={10} />
                {spec.appBlueprint.recommendedAtoms.length} {isAr ? 'ذرات تطبيق' : 'App Atoms'}
              </span>
            )}
          </div>

          {/* Traits & Suggested Features */}
          <div className="mt-1.5 flex flex-wrap gap-1">
            {spec.suggestedFeatures.slice(0, 4).map(feat => (
              <span
                key={feat}
                className={`rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${
                  isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {feat}
              </span>
            ))}
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={handleBuildWithRef}
            className={`mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition-all disabled:opacity-45 ${
              isDark
                ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 hover:brightness-110'
                : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:brightness-110'
            }`}
          >
            <Zap size={12} fill="currentColor" />
            <span>{isAr ? 'ابنِ بهذا المرجع' : 'Build With This Reference'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
