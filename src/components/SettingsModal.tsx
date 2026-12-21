import { useState, useEffect } from 'react';
import {
  X,
  Zap,
  Globe,
  LogOut,
  ShieldCheck,
  Mail,
} from 'lucide-react';
import { useLanguage, LANGUAGES } from '@/i18n/LanguageContext';
import { formatCredits, getStoredBuildCredits } from '@/utils/buildCredits';
import { OpenRouterSignInCard } from '@/components/OpenRouterSignInCard';
import {
  clearStudioOpenRouterKey,
  getStudioOpenRouterKey,
  maskOpenRouterKey,
  OPENROUTER_KEY_UPDATED_EVENT,
} from '@/utils/openRouterOAuth';
import { resetWaterfallCooldown } from '@/services/unstoppableEngine';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenRewardModal?: () => void;
}

export function SettingsModal({ open, onClose, onOpenRewardModal }: SettingsModalProps) {
  const { t, language, setLanguage, dir } = useLanguage();
  const isAr = language === 'ar';
  const [buildCredits, setBuildCredits] = useState(() => getStoredBuildCredits());
  const [openRouterKey, setOpenRouterKey] = useState<string>(() => getStudioOpenRouterKey());

  useEffect(() => {
    const syncAuth = () => setOpenRouterKey(getStudioOpenRouterKey());
    window.addEventListener(OPENROUTER_KEY_UPDATED_EVENT, syncAuth);
    return () => {
      window.removeEventListener(OPENROUTER_KEY_UPDATED_EVENT, syncAuth);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setBuildCredits(getStoredBuildCredits());
    setOpenRouterKey(getStudioOpenRouterKey());
  }, [open]);

  if (!open) return null;

  const isConnected = Boolean(openRouterKey);

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl shadow-indigo-500/10 sm:p-7">
        <button
          onClick={onClose}
          className="absolute end-4 top-4 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div className="mb-4 flex items-center gap-3 pr-7">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20">
            <Zap size={16} className="text-white" fill="currentColor" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-slate-900">{t.settings.aiConfig}</h2>
            <p className="truncate text-[11px] text-slate-500">{t.settings.zeroKeys}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenRewardModal?.();
            }}
            className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-emerald-700 ring-1 ring-emerald-200 transition-colors hover:bg-emerald-100"
          >
            {formatCredits(buildCredits)} {t.credits.freeBuildsLabel}
          </button>
        </div>

        {/* OpenRouter Zero-Key Email OAuth Session */}
        <div className="mb-4 rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/65 via-white to-cyan-50/55 px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${
                isConnected ? 'bg-emerald-600' : 'bg-indigo-600'
              }`}
            >
              {isConnected ? <ShieldCheck size={16} /> : <Mail size={15} />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900">
                  {t.settings.openRouterActive}
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isConnected
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-100 text-amber-800 ring-1 ring-amber-200'
                  }`}
                >
                  {isConnected
                    ? isAr
                      ? 'متصل (50 بناءً/يوم)'
                      : 'Email Connected'
                    : isAr
                    ? 'غير متصل'
                    : 'Not Signed In'}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                {isAr
                  ? 'كل شيء يعمل تلقائياً في الخلفية بدون الحاجة لاختيار أي نموذج أو نسخ مفاتيح.'
                  : 'Everything runs automatically in the background — just describe what you want to build with no setup or model picking required.'}
              </p>

              {isConnected && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      {isAr ? 'جلسة البريد النشطة: ' : 'Active Email Session: '}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-slate-800">
                      {maskOpenRouterKey(openRouterKey)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearStudioOpenRouterKey();
                      resetWaterfallCooldown();
                      setOpenRouterKey('');
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 transition-colors hover:bg-rose-100"
                  >
                    <LogOut size={12} />
                    <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {!isConnected && (
            <OpenRouterSignInCard
              variant="light"
              compact
              onConnected={() => setOpenRouterKey(getStudioOpenRouterKey())}
            />
          )}
        </div>

        {/* Language switcher */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Globe size={13} className="text-cyan-600" />
                {t.settings.language}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">{t.settings.changeLanguage}</p>
            </div>
            <select
              value={language}
              onChange={e => setLanguage(e.target.value as typeof language)}
              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-400 focus:outline-none"
            >
              {LANGUAGES.map(l => (
                <option key={l.code} value={l.code}>
                  {l.flagEmoji} {l.nativeLabel} ({l.flag})
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-4 flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition-all hover:shadow-lg hover:shadow-indigo-500/30"
        >
          {t.settings.gotIt}
        </button>
      </div>
    </div>
  );
}
