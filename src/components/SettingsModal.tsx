import { useState, useEffect } from 'react';
import {
  X,
  Zap,
  Globe,
  Cpu,
  HardDrive,
  Languages,
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  Infinity as InfinityIcon,
} from 'lucide-react';
import { useLanguage, LANGUAGES } from '@/i18n/LanguageContext';
import { formatCredits, getStoredBuildCredits } from '@/utils/buildCredits';
import { HybridNeuralBrain, HYBRID_11_LOCALES, NeuralHardwareGovernor } from '@/services/hybridNeuralBrain';
import {
  activateTitanLicenseKey,
  getTitanModeState,
  issueTitanLicenseKey,
  resetTitanModeToFree,
  subscribeTitanMode,
  type TitanModeState,
} from '@/services/titanModeGate';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenRewardModal?: () => void;
}

export function SettingsModal({ open, onClose, onOpenRewardModal }: SettingsModalProps) {
  const { t, language, setLanguage, dir } = useLanguage();
  const isAr = language === 'ar';
  const [buildCredits, setBuildCredits] = useState(() => getStoredBuildCredits());
  const [titanMode, setTitanMode] = useState<TitanModeState>(() => getTitanModeState());
  const [titanKeyInput, setTitanKeyInput] = useState<string>(() => getTitanModeState().key || '');
  const [titanFeedback, setTitanFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [brainStatus, setBrainStatus] = useState<{ tier: string; opfsSupported: boolean }>(() => {
    const cached = NeuralHardwareGovernor.getCachedProfile();
    return { tier: cached.tier, opfsSupported: cached.opfsSupported };
  });

  useEffect(() => {
    if (!open) return;
    setBuildCredits(getStoredBuildCredits());
    const current = getTitanModeState();
    setTitanMode(current);
    setTitanKeyInput(current.tier === 'free' ? '' : current.key);
    setTitanFeedback(null);
    const cached = NeuralHardwareGovernor.getCachedProfile();
    setBrainStatus({ tier: cached.tier, opfsSupported: cached.opfsSupported });
    void HybridNeuralBrain.getStatus()
      .then(next => setBrainStatus({ tier: next.tier, opfsSupported: next.opfsSupported }))
      .catch(() => {});
    return subscribeTitanMode(() => {
      setTitanMode(getTitanModeState());
    });
  }, [open]);

  if (!open) return null;

  const isWebGpuActive = brainStatus.tier === 'webgpu-neural';

  const handleActivateTitanKey = (e: React.FormEvent) => {
    e.preventDefault();
    const res = activateTitanLicenseKey(titanKeyInput);
    setTitanMode(res.state);
    setTitanFeedback({ ok: res.valid, text: res.message });
  };

  const handleQuickSwitchTier = (tier: 'free' | 'pro' | 'agency') => {
    if (tier === 'free') {
      const next = resetTitanModeToFree();
      setTitanMode(next);
      setTitanKeyInput('');
      setTitanFeedback({
        ok: true,
        text: isAr
          ? 'تم التبديل إلى الوضع المجاني (10 بناءات يومية + إعلانات المكافآت).'
          : 'Switched to Zero-Key / Free Mode (10 daily builds + rewarded ad refills).',
      });
      return;
    }
    const generatedKey = issueTitanLicenseKey(tier, 'workstation');
    setTitanKeyInput(generatedKey);
    const res = activateTitanLicenseKey(generatedKey);
    setTitanMode(res.state);
    setTitanFeedback({ ok: res.valid, text: res.message });
  };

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
          {titanMode.unlimited ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-1 text-[10px] font-bold text-white">
              <InfinityIcon size={11} />
              {titanMode.label}
            </span>
          ) : (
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
          )}
        </div>

        {/* TitanEngine Mode Gate (Dual-Mode SDK & Credit Switcher) */}
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound size={15} className="text-indigo-600" />
              <h3 className="text-xs font-bold text-slate-900">
                {isAr ? 'بوابة وضع محرك تايتن (TitanEngine Mode Gate)' : 'TitanEngine Mode Gate'}
              </h3>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                titanMode.unlimited
                  ? 'bg-indigo-600 text-white'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              <ShieldCheck size={10} />
              {titanMode.label} · {titanMode.priceLabel}
            </span>
          </div>

          <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
            {isAr
              ? 'اختر الوضع المجاني (10 بناءات يومية + إعلانات المكافآت) أو فعّل مفتاح Pro / Agency غير محدود لإزالة الحدود والإعلانات والعلامات المائية.'
              : 'Use Zero-Key Free Mode (10 daily builds + +3/ad) or verify a Pro / Agency license key for unlimited builds with zero ads or watermarks.'}
          </p>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              {
                id: 'free' as const,
                title: isAr ? 'مجاني' : 'Zero-Key Free',
                sub: isAr ? '10 يومياً · +3/إعلان' : '10 daily · +3/ad',
                prefix: 'sk-titan-free-...',
              },
              {
                id: 'pro' as const,
                title: 'Pro Unlimited',
                sub: '$79 / 295 SAR/mo',
                prefix: 'sk-titan-pro-...',
              },
              {
                id: 'agency' as const,
                title: 'Agency Key',
                sub: '$199 / 750 SAR/mo',
                prefix: 'sk-titan-agency-...',
              },
            ].map(card => {
              const active = titanMode.tier === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleQuickSwitchTier(card.id)}
                  className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-start transition-all ${
                    active
                      ? 'border-indigo-500 bg-white ring-1 ring-indigo-500/30 shadow-2xs'
                      : 'border-slate-200 bg-white/80 hover:border-indigo-300 hover:bg-white'
                  }`}
                >
                  <span className="text-[11px] font-bold text-slate-900">{card.title}</span>
                  <span className="mt-0.5 text-[10px] font-semibold tabular-nums text-indigo-700">{card.sub}</span>
                  <span className="mt-0.5 font-mono text-[9.5px] text-slate-400">{card.prefix}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleActivateTitanKey} className="mt-3 flex items-center gap-2">
            <input
              type="text"
              value={titanKeyInput}
              onChange={e => {
                setTitanKeyInput(e.target.value);
                if (titanFeedback) setTitanFeedback(null);
              }}
              placeholder="sk-titan-free-... | sk-titan-pro-... | sk-titan-agency-..."
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-800 placeholder-slate-400 focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-slate-900 px-3 py-2 text-[11px] font-bold text-white transition-colors hover:bg-indigo-700"
            >
              {isAr ? 'تفعيل' : 'Activate'}
            </button>
          </form>

          {titanFeedback && (
            <p
              className={`mt-2 text-[11px] font-semibold ${
                titanFeedback.ok ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {titanFeedback.text}
            </p>
          )}
        </div>

        {/* 2-Layer In-Browser Hybrid Brain Status Card */}
        <div className="mb-4 rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/65 via-white to-cyan-50/55 px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Cpu size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900">
                  {isAr ? 'العقل الهجين المحلي (طبقتان)' : '2-Layer Local Hybrid Brain'}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  <CheckCircle2 size={10} />
                  {isAr ? 'جاهز • 0 مفاتيح' : 'Ready • 0 Keys'}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                {isAr
                  ? 'يعمل بالكامل داخل المتصفح بسرعة 60–120 إطار/ثانية بدون أي حساب أو مفاتيح API أو حدود استخدام.'
                  : 'Runs directly in your browser with zero API keys, zero sign-in, and zero rate limits.'}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    <Cpu size={11} className="text-indigo-600" />
                    <span>{isAr ? 'الطبقة النشطة' : 'Hardware Tier'}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold text-slate-900">
                    {isWebGpuActive
                      ? 'WebGPU Neural'
                      : isAr
                      ? 'محرك تايتن الفوري'
                      : 'Titan Core 10'}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    <HardDrive size={11} className="text-cyan-600" />
                    <span>{isAr ? 'ذاكرة OPFS' : 'OPFS Cache'}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold text-slate-900">
                    {brainStatus.opfsSupported
                      ? isAr
                        ? 'مفعّل محلياً'
                        : 'Local SSD Active'
                      : isAr
                      ? 'الذاكرة السريعة'
                      : 'In-Memory Active'}
                  </p>
                </div>

                <div className="col-span-2 rounded-lg border border-slate-200/80 bg-white px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    <Languages size={11} className="text-violet-600" />
                    <span>{isAr ? 'اللغات المدعومة' : 'Native Languages'}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-800">
                    {Object.keys(HYBRID_11_LOCALES).join(' · ')}
                  </p>
                </div>
              </div>
            </div>
          </div>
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
