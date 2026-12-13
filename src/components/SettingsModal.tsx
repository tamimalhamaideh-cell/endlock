import { useState, useEffect } from 'react';
import {
  X,
  Zap,
  Globe,
  Infinity as InfinityIcon,
  Mail,
  Check,
  Trash2,
  LogIn,
  LogOut,
  KeyRound,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage, LANGUAGES } from '@/i18n/LanguageContext';
import {
  clearStoredUserEmail,
  getStoredByokConfig,
  getStoredUserEmail,
  isValidUserEmail,
  maskApiKey,
  maskUserEmail,
  setStoredUserEmail,
} from '@/services/aiService';
import {
  clearStoredManualKiloKey,
  getKiloAuthState,
  getStoredManualKiloKey,
  setStoredManualKiloKey,
  signInWithKiloOAuth,
  signOutKiloOAuth,
  subscribeKiloAuthUpdates,
  type KiloAuthState,
} from '@/services/kiloAuth';
import {
  WELCOME_BUILD_CREDITS,
  formatCredits,
  getStoredBuildCredits,
} from '@/utils/buildCredits';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenRewardModal?: () => void;
}

export function SettingsModal({ open, onClose, onOpenRewardModal }: SettingsModalProps) {
  const { t, language, setLanguage } = useLanguage();
  const [emailInput, setEmailInput] = useState('');
  const [savedEmail, setSavedEmail] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [buildCredits, setBuildCredits] = useState(() => getStoredBuildCredits());
  const [hasByok, setHasByok] = useState(() => Boolean(getStoredByokConfig()));

  const [kiloAuth, setKiloAuth] = useState<KiloAuthState>(() => getKiloAuthState());
  const [kiloOAuthLoading, setKiloOAuthLoading] = useState(false);
  const [kiloAuthError, setKiloAuthError] = useState('');
  const [kiloKeyInput, setKiloKeyInput] = useState('');
  const [kiloKeySavedNotice, setKiloKeySavedNotice] = useState(false);

  useEffect(() => {
    const unsub = subscribeKiloAuthUpdates(() => {
      setKiloAuth(getKiloAuthState());
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    setSavedEmail(getStoredUserEmail());
    setEmailInput('');
    setSavedNotice(false);
    setEmailError('');
    setBuildCredits(getStoredBuildCredits());
    setHasByok(Boolean(getStoredByokConfig()));
    setKiloAuth(getKiloAuthState());
    setKiloAuthError('');
    setKiloKeyInput('');
    setKiloKeySavedNotice(false);
  }, [open]);

  if (!open) return null;

  const maskEmailDisplay = (raw: string) => (raw ? maskUserEmail(raw) : '');
  const maskedSavedEmail = maskEmailDisplay(savedEmail);
  const maskedKiloAccountLabel = kiloAuth.accountLabel?.includes('@')
    ? maskEmailDisplay(kiloAuth.accountLabel) || 'Kilo Account'
    : kiloAuth.accountLabel;
  const storedManualKiloKey = getStoredManualKiloKey();
  const maskedManualKiloKey = storedManualKiloKey ? maskApiKey(storedManualKiloKey) : '';

  const handleSaveEmail = async () => {
    const normalized = emailInput.trim().toLowerCase();
    if (!isValidUserEmail(normalized)) {
      setEmailError(t.emailGate.invalidEmail);
      return;
    }
    setEmailError('');
    const saved = setStoredUserEmail(normalized);
    setSavedEmail(saved);
    setEmailInput('');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleClearEmail = () => {
    clearStoredUserEmail();
    setSavedEmail('');
    setEmailInput('');
    setSavedNotice(false);
    setEmailError('');
  };

  const handleKiloOAuthSignIn = async () => {
    setKiloAuthError('');
    setKiloOAuthLoading(true);
    try {
      const next = await signInWithKiloOAuth();
      setKiloAuth(next);
    } catch (err) {
      setKiloAuthError(
        err instanceof Error ? err.message : 'Could not complete Kilo sign-in. Please try again.'
      );
    } finally {
      setKiloOAuthLoading(false);
    }
  };

  const handleKiloSignOut = async () => {
    setKiloAuthError('');
    await signOutKiloOAuth();
    setKiloAuth(getKiloAuthState());
  };

  const handleSaveManualKiloKey = () => {
    const trimmed = kiloKeyInput.trim();
    if (!trimmed) {
      setKiloAuthError('Paste your Kilo API key from app.kilo.ai first.');
      return;
    }
    setKiloAuthError('');
    try {
      setStoredManualKiloKey(trimmed);
      setKiloKeyInput('');
      setKiloAuth(getKiloAuthState());
      setKiloKeySavedNotice(true);
      setTimeout(() => setKiloKeySavedNotice(false), 2000);
    } catch (err) {
      setKiloAuthError(err instanceof Error ? err.message : 'Could not save Kilo API key.');
    }
  };

  const handleClearManualKiloKey = () => {
    clearStoredManualKiloKey();
    setKiloKeyInput('');
    setKiloAuthError('');
    setKiloKeySavedNotice(false);
    setKiloAuth(getKiloAuthState());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl shadow-indigo-500/10 sm:p-7">
        <button
          onClick={onClose}
          className="absolute end-4 top-4 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20">
            <Zap size={18} className="text-white" fill="currentColor" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">{t.settings.aiConfig}</h2>
            <p className="text-xs text-slate-500">{t.settings.zeroKeys}</p>
          </div>
        </div>

        {/* Kilo AI Gateway + OAuth 2.1 Card */}
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-start gap-3">
            <InfinityIcon size={18} className="mt-0.5 shrink-0 text-emerald-600" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-emerald-900">
                  {kiloAuth.mode === 'oauth'
                    ? 'Kilo Account Connected (OAuth 2.1)'
                    : kiloAuth.mode === 'apikey'
                      ? 'Personal Kilo API Key Active'
                      : t.settings.kiloActive}
                </p>
                {hasByok ? (
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200">
                    {t.credits.byokFreeUnlimited}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRewardModal?.();
                    }}
                    className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-emerald-700 ring-1 ring-emerald-200 transition-colors hover:bg-emerald-100"
                  >
                    {formatCredits(buildCredits)} {t.credits.freeBuildsLabel} • +3.0
                  </button>
                )}
              </div>

              <p className="mt-1 text-[11px] leading-relaxed text-emerald-800/90">
                {kiloAuth.mode === 'oauth'
                  ? `Builds run using your own Kilo account (${maskedKiloAccountLabel || 'Connected'}) with scope kilo-gateway:inference.`
                  : kiloAuth.mode === 'apikey'
                    ? `Builds pass your personal Kilo API key (${kiloAuth.maskedKey}) directly to Kilo AI Gateway.`
                    : t.emailGate.perksNote.replace('{amount}', formatCredits(WELCOME_BUILD_CREDITS))}
              </p>
            </div>
          </div>

          {/* Primary OAuth 2.1 Continue with Kilo CTA */}
          <div className="mt-3 space-y-2.5 border-t border-emerald-200/70 pt-3">
            {kiloAuth.mode === 'oauth' ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldCheck size={14} className="shrink-0 text-emerald-600" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {maskedKiloAccountLabel || 'Kilo OAuth 2.1'}
                    </p>
                    <p className="text-[10px] text-emerald-700">
                      Token {kiloAuth.maskedKey} • {kiloAuth.scope}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleKiloSignOut}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut size={12} />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleKiloOAuthSignIn}
                disabled={kiloOAuthLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
              >
                {kiloOAuthLoading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <LogIn size={14} />
                )}
                <span>{kiloOAuthLoading ? 'Opening Kilo Sign-In…' : 'Continue with Kilo'}</span>
              </button>
            )}

            {/* Secondary manual Kilo API key fallback */}
            <div className="rounded-lg border border-emerald-200/80 bg-white/90 p-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="settings-kilo-api-key"
                  className="flex items-center gap-1 text-[11px] font-semibold text-slate-700"
                >
                  <KeyRound size={11} className="text-indigo-600" />
                  <span>Or paste Kilo API key from app.kilo.ai</span>
                </label>
                <a
                  href="https://app.kilo.ai"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                >
                  <span>app.kilo.ai</span>
                  <ExternalLink size={10} />
                </a>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  id="settings-kilo-api-key"
                  type="password"
                  value={kiloKeyInput}
                  onChange={e => {
                    setKiloKeyInput(e.target.value);
                    setKiloKeySavedNotice(false);
                    if (kiloAuthError) setKiloAuthError('');
                  }}
                  placeholder={maskedManualKiloKey || 'Paste Kilo API key (optional)…'}
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
                <button
                  type="button"
                  onClick={handleSaveManualKiloKey}
                  className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-indigo-700"
                >
                  {kiloKeySavedNotice ? <Check size={12} /> : null}
                  <span>{kiloKeySavedNotice ? t.settings.saved : t.settings.save}</span>
                </button>
                {(kiloKeyInput || storedManualKiloKey) && (
                  <button
                    type="button"
                    onClick={handleClearManualKiloKey}
                    title="Clear Kilo API key"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>

            {kiloAuthError && (
              <p className="text-[11px] font-medium leading-snug text-red-600">{kiloAuthError}</p>
            )}
          </div>
        </div>

        {/* Unlocked Email Card */}
        <div className="mb-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="settings-user-email"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
            >
              <Mail size={13} className="text-indigo-600" />
              {t.settings.builderEmailTitle}
            </label>
            {maskedSavedEmail && (
              <span className="rounded-md border border-indigo-200/80 bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700">
                {maskedSavedEmail}
              </span>
            )}
          </div>
          <p className="mb-2.5 text-[11px] leading-relaxed text-slate-500">
            {t.settings.builderEmailDesc}
          </p>

          <div className="flex items-center gap-1.5">
            <input
              id="settings-user-email"
              type="email"
              value={emailInput}
              onChange={e => {
                setEmailInput(e.target.value);
                setSavedNotice(false);
                if (emailError) setEmailError('');
              }}
              placeholder={maskedSavedEmail || t.emailGate.emailPlaceholder}
              autoComplete="off"
              className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
            <button
              type="button"
              onClick={handleSaveEmail}
              className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              {savedNotice ? <Check size={13} /> : null}
              {savedNotice ? t.settings.saved : t.settings.save}
            </button>
            {(emailInput || savedEmail) && (
              <button
                type="button"
                onClick={handleClearEmail}
                title="Clear saved email"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
          {emailError && (
            <p className="mt-2 text-[11px] font-medium text-red-600">{emailError}</p>
          )}
        </div>

        {/* Language switcher */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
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
          className="mt-5 flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition-all hover:shadow-lg hover:shadow-indigo-500/30"
        >
          {t.settings.gotIt}
        </button>
      </div>
    </div>
  );
}
