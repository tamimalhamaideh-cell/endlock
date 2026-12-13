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
  Eye,
  EyeOff,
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
  const [buildCredits, setBuildCredits] = useState(() => getStoredBuildCredits());
  const [hasByok, setHasByok] = useState(() => Boolean(getStoredByokConfig()));

  const [kiloAuth, setKiloAuth] = useState<KiloAuthState>(() => getKiloAuthState());
  const [kiloOAuthLoading, setKiloOAuthLoading] = useState(false);
  const [kiloAuthError, setKiloAuthError] = useState('');
  const [kiloKeyInput, setKiloKeyInput] = useState('');
  const [showKiloKeyInput, setShowKiloKeyInput] = useState(false);
  const [kiloKeySavedNotice, setKiloKeySavedNotice] = useState(false);

  useEffect(() => {
    const unsub = subscribeKiloAuthUpdates(() => {
      setKiloAuth(getKiloAuthState());
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    setBuildCredits(getStoredBuildCredits());
    setHasByok(Boolean(getStoredByokConfig()));
    setKiloAuth(getKiloAuthState());
    setKiloAuthError('');
    setKiloKeyInput('');
    setShowKiloKeyInput(false);
    setKiloKeySavedNotice(false);
  }, [open]);

  if (!open) return null;

  const maskedKiloAccountLabel = kiloAuth.accountLabel?.includes('@')
    ? maskUserEmail(kiloAuth.accountLabel) || 'Kilo Account'
    : kiloAuth.accountLabel;
  const storedManualKiloKey = getStoredManualKiloKey();
  const maskedManualKiloKey = storedManualKiloKey ? maskApiKey(storedManualKiloKey) : '';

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

  const handleSaveManualKiloKey = async () => {
    const trimmed = kiloKeyInput.trim();
    if (!trimmed) {
      setKiloAuthError('Paste your Kilo API key from app.kilo.ai first.');
      return;
    }
    setKiloAuthError('');
    setKiloOAuthLoading(true);
    try {
      const res = await fetch('https://api.kilo.ai/api/gateway/models', {
        method: 'GET',
        headers: { Authorization: `Bearer ${trimmed}` },
      });
      if (!res.ok) {
        throw new Error('Invalid Kilo API key. Please verify your key at app.kilo.ai.');
      }
      setStoredManualKiloKey(trimmed);
      setKiloKeyInput('');
      setShowKiloKeyInput(false);
      setKiloAuth(getKiloAuthState());
      setKiloKeySavedNotice(true);
      setTimeout(() => setKiloKeySavedNotice(false), 2000);
    } catch (err) {
      setKiloAuthError(err instanceof Error ? err.message : 'Could not verify Kilo API key.');
    } finally {
      setKiloOAuthLoading(false);
    }
  };

  const handleClearManualKiloKey = () => {
    clearStoredManualKiloKey();
    setKiloKeyInput('');
    setShowKiloKeyInput(false);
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
        <div className="mb-3.5 flex items-center gap-3 pr-7">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20">
            <Zap size={16} className="text-white" fill="currentColor" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-slate-900">{t.settings.aiConfig}</h2>
            <p className="truncate text-[11px] text-slate-500">{t.settings.zeroKeys}</p>
          </div>
          {hasByok ? (
            <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200">
              {t.credits.byokFreeUnlimited}
            </span>
          ) : kiloAuth.mode !== 'anonymous' ? (
            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
              Free • Kilo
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
              {formatCredits(buildCredits)} {t.credits.freeBuildsLabel} • +3.0
            </button>
          )}
        </div>

        {/* 1) Free Instant Access (No Sign-In Needed) */}
        <div className="mb-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <div className="flex items-start gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white text-xs font-bold">
              ⚡
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900">Free Instant Access (No Sign-In Needed)</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                Visitors can build immediately using keyless <code className="font-mono text-indigo-700">Authorization: Bearer anonymous</code> (6.0 dynamic daily credits).
              </p>
            </div>
          </div>
        </div>

        {/* 2) Connect Your Real Kilo Account (Unlimited Builds on Your Own Credits) */}
        <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="flex items-start gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <InfinityIcon size={15} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-emerald-950">
                Connect Your Real Kilo Account (Unlimited Builds)
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-900">
                {kiloAuth.mode === 'oauth'
                  ? `Connected to Kilo account (${maskedKiloAccountLabel || 'OAuth 2.1'}) with scope kilo-gateway:inference.`
                  : kiloAuth.mode === 'apikey'
                    ? `Personal Kilo API key active (${kiloAuth.maskedKey}).`
                    : 'Unlock unlimited builds by connecting your real Kilo AI account or pasting your personal key.'}
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2.5 border-t border-emerald-200/85 pt-3">
            {kiloAuth.mode === 'oauth' ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldCheck size={16} className="shrink-0 text-emerald-600" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {maskedKiloAccountLabel || 'Kilo OAuth 2.1'}
                    </p>
                    <p className="text-[10.5px] text-emerald-700">
                      Token {kiloAuth.maskedKey} • {kiloAuth.scope}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleKiloSignOut}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut size={13} />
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
                <span>{kiloOAuthLoading ? 'Connecting to Kilo AI…' : 'Continue with Kilo (OAuth 2.1 PKCE)'}</span>
              </button>
            )}

            <div className="rounded-xl border border-emerald-200/90 bg-white p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="settings-kilo-api-key"
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
                >
                  <KeyRound size={13} className="text-indigo-600" />
                  <span>Paste Personal Kilo API Key</span>
                </label>
                <a
                  href="https://app.kilo.ai"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                >
                  <span>Get Free Kilo Key at app.kilo.ai →</span>
                </a>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    id="settings-kilo-api-key"
                    type={showKiloKeyInput ? 'text' : 'password'}
                    value={kiloKeyInput}
                    onChange={e => {
                      setKiloKeyInput(e.target.value);
                      setKiloKeySavedNotice(false);
                      if (kiloAuthError) setKiloAuthError('');
                    }}
                    placeholder={maskedManualKiloKey || 'Paste Kilo API key (sk_live_...)'}
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-3 pr-9 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKiloKeyInput(v => !v)}
                    title={showKiloKeyInput ? 'Hide key' : 'Show key'}
                    aria-label={showKiloKeyInput ? 'Hide key' : 'Show key'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                  >
                    {showKiloKeyInput ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleSaveManualKiloKey}
                  disabled={kiloOAuthLoading}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
                >
                  {kiloOAuthLoading ? <Loader2 size={13} className="animate-spin" /> : kiloKeySavedNotice ? <Check size={13} /> : null}
                  <span>{kiloKeySavedNotice ? 'Verified & Saved' : 'Verify & Save'}</span>
                </button>
                {(kiloKeyInput || storedManualKiloKey) && (
                  <button
                    type="button"
                    onClick={handleClearManualKiloKey}
                    title="Clear Kilo API key"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>

            {kiloAuthError && (
              <p className="text-xs font-medium leading-relaxed text-red-600">{kiloAuthError}</p>
            )}
          </div>
        </div>

        {/* 3) Language switcher */}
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
