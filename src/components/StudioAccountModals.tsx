import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  ExternalLink,
  Film,
  Globe,
  Hash,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  STUDIO_LANG_CODES,
  STUDIO_LOCALE_META,
  type StudioLangCode,
} from '@/services/i18nEngine';
import {
  REWARDED_AD_TOKEN_BONUS,
  getAccountLocaleLabels,
  isValidEmail,
  normalizeFiveDigitInput,
  type StudioAccountProfile,
} from '@/services/studioAccountEngine';

interface StudioOnboardingGateProps {
  open: boolean;
  initialStep?: 1 | 2;
  initialTab?: 'connect' | 'restore';
  lang: StudioLangCode;
  onSelectLang: (lang: StudioLangCode) => void;
  onStartOpenRouter: () => Promise<{ blocked: boolean; authUrl: string }>;
  onOpenAuthTab: (authUrl: string) => void;
  openRouterError: string | null;
  onConnectEmail?: (email: string) => void;
  onContinueGuest?: () => void;
  onRestoreById: (id: string) => Promise<{ ok: boolean; error: string | null }>;
  onCloseIfOptional?: () => void;
}

export const StudioOnboardingGate: React.FC<StudioOnboardingGateProps> = ({
  open,
  initialStep = 1,
  initialTab = 'connect',
  lang,
  onSelectLang,
  onStartOpenRouter,
  onOpenAuthTab,
  openRouterError,
  onConnectEmail,
  onContinueGuest,
  onRestoreById,
  onCloseIfOptional,
}) => {
  const [step, setStep] = useState<1 | 2>(initialStep);
  const [tab, setTab] = useState<'connect' | 'restore'>(initialTab);
  const [connecting, setConnecting] = useState(false);
  const [fallbackAuthUrl, setFallbackAuthUrl] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [idInput, setIdInput] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStep(initialStep);
      setTab(initialTab);
      setRestoreError(null);
    }
  }, [open, initialStep, initialTab]);

  if (!open) return null;

  const safeLang: StudioLangCode = STUDIO_LOCALE_META[lang] ? lang : 'en';
  const labels = getAccountLocaleLabels(safeLang);
  const meta = STUDIO_LOCALE_META[safeLang] || STUDIO_LOCALE_META.en;
  const isRtl = meta.dir === 'rtl';

  const handleConnectClick = async () => {
    setConnecting(true);
    setFallbackAuthUrl(null);
    try {
      const res = await onStartOpenRouter();
      if (res.blocked && res.authUrl) {
        setFallbackAuthUrl(res.authUrl);
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setEmailError('Please enter a valid email address (e.g. you@example.com).');
      return;
    }
    setEmailError(null);
    onConnectEmail?.(cleanEmail);
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeFiveDigitInput(idInput);
    if (clean.length !== 5) {
      setRestoreError(labels.enterIdPrompt);
      return;
    }
    setRestoring(true);
    setRestoreError(null);
    try {
      const out = await onRestoreById(clean);
      if (!out.ok) {
        setRestoreError(out.error || labels.enterIdPrompt);
      }
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      dir={meta.dir}
      className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] p-[1.5px] shadow-[0_32px_90px_rgba(37,99,235,0.28)]">
        <div className="rounded-[22.5px] bg-white p-5 text-start text-[#0F172A] sm:p-7">
          {/* Header Bar */}
          <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-md">
                {step === 1 ? <Globe size={20} /> : <KeyRound size={20} />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                    Endlock Studio · {step === 1 ? 'Step 1 / 2' : 'Step 2 / 2'}
                  </span>
                </div>
                <h1 className="mt-0.5 text-lg font-extrabold tracking-tight sm:text-xl">
                  {step === 1 ? labels.welcomeStep1Title : labels.welcomeStep2Title}
                </h1>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                  {step === 1 ? labels.welcomeStep1Subtitle : labels.welcomeStep2Subtitle}
                </p>
              </div>
            </div>
            {onCloseIfOptional && (
              <button
                type="button"
                onClick={onCloseIfOptional}
                aria-label="Close"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A]"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Step Indicators */}
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`h-1.5 flex-1 rounded-full transition ${
                step === 1 ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED]' : 'bg-[#2563EB]'
              }`}
            />
            <div
              className={`h-1.5 flex-1 rounded-full transition ${
                step === 2 ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED]' : 'bg-slate-200'
              }`}
            />
          </div>

          {step === 1 ? (
            <div className="mt-5 space-y-5">
              <div className="grid max-h-[54vh] grid-cols-2 gap-2 overflow-y-auto pe-1 sm:grid-cols-3 md:grid-cols-4">
                {STUDIO_LANG_CODES.map((code) => {
                  const info = STUDIO_LOCALE_META[code];
                  const active = lang === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onSelectLang(code)}
                      className={`group flex min-h-[56px] items-center justify-between rounded-2xl border px-3.5 py-2.5 text-start transition ${
                        active
                          ? 'border-[#2563EB] bg-gradient-to-br from-[#2563EB]/10 to-[#7C3AED]/10 shadow-sm ring-1 ring-[#2563EB]/30'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB]/40 hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[#0F172A]">
                          {info.nativeName}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
                          <span>{info.englishName}</span>
                          {info.dir === 'rtl' && (
                            <span className="rounded bg-[#7C3AED]/10 px-1 py-0.5 text-[9px] font-bold text-[#7C3AED]">
                              RTL
                            </span>
                          )}
                        </div>
                      </div>
                      <div
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          active
                            ? 'bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white'
                            : 'border border-slate-300 bg-white'
                        }`}
                      >
                        {active && <Check size={12} />}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-6 text-sm font-bold text-white shadow-lg transition hover:brightness-105 sm:w-auto"
                >
                  <span>{labels.continueBtn}</span>
                  {isRtl ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {/* Two-option switcher: New OpenRouter Account vs Returning 5-Digit ID */}
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab('connect');
                    setRestoreError(null);
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                    tab === 'connect'
                      ? 'bg-white text-[#2563EB] shadow-sm'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <Sparkles size={14} />
                  <span>{labels.connectTabLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('restore');
                    setRestoreError(null);
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                    tab === 'restore'
                      ? 'bg-white text-[#7C3AED] shadow-sm'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <Hash size={14} />
                  <span>{labels.restoreTabLabel}</span>
                </button>
              </div>

              {tab === 'connect' ? (
                <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-[#2563EB]">
                      <ShieldCheck size={20} />
                    </div>
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-[#0F172A]">
                        1-Click OpenRouter OAuth (PKCE)
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600">
                        {labels.requiredNote}
                      </p>
                    </div>
                  </div>

                  {openRouterError && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                      {openRouterError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleConnectClick}
                    disabled={connecting}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-5 text-sm font-bold text-white shadow-lg transition hover:brightness-105 disabled:opacity-60"
                  >
                    {connecting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    <span>{labels.continueWithOpenRouter}</span>
                  </button>

                  {fallbackAuthUrl && (
                    <button
                      type="button"
                      onClick={() => onOpenAuthTab(fallbackAuthUrl)}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#2563EB]/40 bg-white px-4 text-xs font-bold text-[#1D4ED8] hover:bg-blue-50"
                    >
                      <ExternalLink size={14} />
                      <span>{labels.openSignInTab}</span>
                    </button>
                  )}

                  {onConnectEmail && (
                    <form
                      onSubmit={handleEmailSubmit}
                      className="space-y-2.5 border-t border-[#E2E8F0] pt-4"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <Mail size={12} className="text-[#2563EB]" />
                        <span>Or unlock your 5-digit Sync ID with Email</span>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="email"
                          value={emailInput}
                          onChange={(e) => {
                            setEmailInput(e.target.value);
                            setEmailError(null);
                          }}
                          placeholder="you@example.com"
                          autoComplete="email"
                          className="min-h-[44px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] outline-none transition focus:border-[#2563EB] focus:ring-4 focus:ring-[#2563EB]/15"
                        />
                        <button
                          type="submit"
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white transition hover:bg-slate-800"
                        >
                          <Hash size={13} />
                          <span>Unlock 5-Digit ID</span>
                        </button>
                      </div>
                      {emailError && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-rose-800">
                          {emailError}
                        </div>
                      )}
                    </form>
                  )}

                  <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px] font-semibold text-slate-600">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                      <div className="font-mono text-sm font-extrabold text-[#2563EB]">10000+</div>
                      <div className="mt-0.5 text-[10px] text-slate-500">5-Digit Sync ID</div>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                      <div className="text-sm font-extrabold text-[#7C3AED]">10 ⚡</div>
                      <div className="mt-0.5 text-[10px] text-slate-500">Starter Tokens</div>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                      <div className="text-sm font-extrabold text-emerald-600">20</div>
                      <div className="mt-0.5 text-[10px] text-slate-500">Voice Languages</div>
                    </div>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleRestoreSubmit}
                  className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
                >
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A]">
                      {labels.enterIdPrompt}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={5}
                      value={idInput}
                      onChange={(e) => {
                        setIdInput(normalizeFiveDigitInput(e.target.value));
                        setRestoreError(null);
                      }}
                      placeholder="48291"
                      className="mt-2 min-h-[54px] w-full rounded-2xl border border-[#CBD5E1] bg-white px-4 text-center font-mono text-2xl font-extrabold tracking-[0.35em] text-[#2563EB] outline-none transition focus:border-[#2563EB] focus:ring-4 focus:ring-[#2563EB]/15"
                    />
                  </div>

                  {restoreError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                      {restoreError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={restoring || idInput.length !== 5}
                    className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-5 text-sm font-bold text-white shadow-lg transition hover:brightness-105 disabled:opacity-50"
                  >
                    {restoring ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                    <span>{restoring ? labels.restoringLabel : labels.restoreAccountBtn}</span>
                  </button>
                </form>
              )}

              {onContinueGuest && !onCloseIfOptional && (
                <div className="space-y-2 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-3.5 text-center">
                  <button
                    type="button"
                    onClick={onContinueGuest}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-bold text-slate-700 transition hover:border-[#2563EB]/40 hover:bg-blue-50/50 hover:text-[#1D4ED8]"
                  >
                    <span>Continue Without Email (Guest Mode)</span>
                    {isRtl ? <ArrowLeft size={14} /> : <ArrowRight size={14} />}
                  </button>
                  <p className="text-[11px] text-slate-500">
                    Guest Mode active — add your email/account anytime via &ldquo;Get Your ID&rdquo; in the header to unlock your 5-digit Laptop ↔ Phone Sync ID.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]"
                >
                  {isRtl ? <ArrowRight size={14} /> : <ArrowLeft size={14} />}
                  <span>{labels.backBtn}</span>
                </button>
                <div className="text-[11px] font-medium text-slate-500">
                  {meta.nativeName}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface StudioYourIdPopoverProps {
  open: boolean;
  onClose: () => void;
  account: StudioAccountProfile;
  lang: StudioLangCode;
  savedAppCount: number;
  latestBuildName: string;
  onOpenSwitchId: () => void;
  onOpenTokensModal: () => void;
}

export const StudioYourIdPopover: React.FC<StudioYourIdPopoverProps> = ({
  open,
  onClose,
  account,
  lang,
  savedAppCount,
  latestBuildName,
  onOpenSwitchId,
  onOpenTokensModal,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const labels = getAccountLocaleLabels(lang);
  const storageLabel =
    account.lastSyncStorage === 'neon'
      ? 'Neon PostgreSQL'
      : account.lastSyncStorage === 'kv'
        ? 'Cloud KV Sync'
        : account.lastSyncStorage === 'memory'
          ? 'Live Preview Relay'
          : 'Synced Locally';

  const handleCopy = () => {
    try {
      void navigator.clipboard.writeText(account.accountId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 z-[120]" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute end-3 top-14 w-[min(92vw,340px)] rounded-2xl bg-gradient-to-br from-[#2563EB]/45 via-[#4F46E5]/30 to-[#7C3AED]/45 p-[1px] shadow-2xl sm:end-6"
      >
        <div className="rounded-[15px] bg-white p-4 text-start text-[#0F172A]">
          <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white">
                <Hash size={15} />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500">{labels.yourIdLabel}</div>
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700">
                  <Cloud size={11} />
                  <span>{storageLabel}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close ID Popover"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A]"
            >
              <X size={14} />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
            <div className="font-mono text-2xl font-extrabold tracking-[0.22em] text-[#2563EB]">
              #{account.accountId}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 text-[11px] font-bold text-white hover:bg-slate-800"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              <span>{copied ? labels.copiedLabel : labels.copyIdBtn}</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTokensModal();
              }}
              className="flex flex-col rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-start hover:bg-amber-50"
            >
              <span className="text-[10px] font-semibold text-amber-800">{labels.tokensLabel}</span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-extrabold text-amber-900">
                <Zap size={13} className="fill-amber-500 text-amber-600" />
                {account.tokens}
              </span>
            </button>
            <div className="flex flex-col rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <span className="text-[10px] font-semibold text-slate-500">{labels.savedAppsLabel}</span>
              <span className="mt-0.5 text-sm font-extrabold text-[#0F172A]">{savedAppCount}</span>
            </div>
          </div>

          {account.email && (
            <div className="mt-2 flex items-center gap-1.5 truncate rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-slate-700">
              <Mail size={11} className="shrink-0 text-[#2563EB]" />
              <span className="truncate font-medium">{account.email}</span>
            </div>
          )}

          {latestBuildName && (
            <div className="mt-2 truncate rounded-lg bg-blue-50/70 px-2.5 py-1.5 text-[11px] text-[#1E40AF]">
              <span className="font-semibold">{labels.latestBuildLabel}:</span> {latestBuildName}
            </div>
          )}

          <p className="mt-3 rounded-xl border border-[#E2E8F0] bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-600">
            {labels.crossDeviceNote}
          </p>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSwitchId();
            }}
            className="mt-2.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white text-[11px] font-bold text-[#2563EB] hover:bg-blue-50"
          >
            <RefreshCw size={12} />
            <span>{labels.switchIdBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface StudioRewardedAdModalProps {
  open: boolean;
  purpose: 'tokens' | 'collab-gate';
  lang: StudioLangCode;
  currentTokens: number;
  onClose: () => void;
  onComplete: () => void;
}

const AD_DURATION_SECONDS = 5;

export const StudioRewardedAdModal: React.FC<StudioRewardedAdModalProps> = ({
  open,
  purpose,
  lang,
  currentTokens,
  onClose,
  onComplete,
}) => {
  const [remainingSec, setRemainingSec] = useState(AD_DURATION_SECONDS);
  const [claimed, setClaimed] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRemainingSec(AD_DURATION_SECONDS);
    setClaimed(false);
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, purpose]);

  if (!open) return null;

  const labels = getAccountLocaleLabels(lang);
  const progressPct = Math.round(((AD_DURATION_SECONDS - remainingSec) / AD_DURATION_SECONDS) * 100);
  const ready = remainingSec === 0;

  const handleClaim = () => {
    if (!ready || claimed) return;
    setClaimed(true);
    onComplete();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] p-[1.5px] shadow-2xl">
        <div className="rounded-[22.5px] bg-white p-5 text-start text-[#0F172A]">
          <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white">
                {purpose === 'collab-gate' ? <Users size={18} /> : <Film size={18} />}
              </div>
              <div>
                <h2 className="text-sm font-extrabold">
                  {purpose === 'collab-gate' ? labels.collabAdTitle : labels.watchAdTitle}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {purpose === 'collab-gate'
                    ? labels.waitingPlayersAds
                    : `${labels.tokensLabel}: ${currentTokens} → ${currentTokens + REWARDED_AD_TOKEN_BONUS}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Ad Modal"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A]"
            >
              <X size={15} />
            </button>
          </div>

          {/* Animated In-App Sponsor Preview Card (Zero External Ad SDK Errors) */}
          <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#2563EB]/20 bg-gradient-to-br from-[#EFF6FF] via-white to-[#F5F3FF] p-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-lg">
              {ready ? (
                <CheckCircle2 size={28} />
              ) : (
                <span className="font-mono text-2xl font-extrabold">{remainingSec}</span>
              )}
            </div>
            <div className="mt-3 text-sm font-extrabold text-[#0F172A]">
              {ready
                ? purpose === 'collab-gate'
                  ? 'Ad Check Verified!'
                  : `+${REWARDED_AD_TOKEN_BONUS} Free Build Tokens Ready!`
                : 'Endlock Studio · Sponsor Break'}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {ready
                ? 'Thank you for supporting free AI builds on Endlock Studio.'
                : `${labels.watchAdCountdownNote} ${remainingSec}s...`}
            </p>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] transition-all duration-700"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="mt-4">
            <button
              type="button"
              disabled={!ready}
              onClick={handleClaim}
              className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold transition ${
                ready
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-lg hover:brightness-105'
                  : 'cursor-not-allowed bg-slate-100 text-slate-400'
              }`}
            >
              {ready ? <Zap size={16} /> : <Film size={16} />}
              <span>
                {ready
                  ? purpose === 'collab-gate'
                    ? labels.completeAdCheckBtn
                    : labels.claimTokensBtn
                  : `${labels.watchAdCountdownNote} ${remainingSec}s`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
