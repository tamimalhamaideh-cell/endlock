import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Mail, Sparkles, X, Zap } from 'lucide-react';
import {
  getStoredUserEmail,
  isValidUserEmail,
  maskUserEmail,
  setStoredUserEmail,
} from '@/services/aiService';
import { WELCOME_BUILD_CREDITS, formatCredits } from '@/utils/buildCredits';
import { useLanguage } from '@/i18n/LanguageContext';

interface EmailUnlockModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: (email: string) => void;
  hasPendingBuild?: boolean;
}

export function EmailUnlockModal({
  open,
  onClose,
  onUnlocked,
  hasPendingBuild = false,
}: EmailUnlockModalProps) {
  const { t } = useLanguage();
  const [emailInput, setEmailInput] = useState('');
  const [savedEmail, setSavedEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSavedEmail(getStoredUserEmail());
    setEmailInput('');
    setErrorMsg('');
    setSubmitting(false);
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [open]);

  if (!open) return null;

  const welcomeAmount = formatCredits(WELCOME_BUILD_CREDITS);
  const maskedSavedEmail = savedEmail ? maskUserEmail(savedEmail) : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = emailInput.trim().toLowerCase();
    if (!isValidUserEmail(cleaned)) {
      setErrorMsg(t.emailGate.invalidEmail);
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const saved = setStoredUserEmail(cleaned);
      onUnlocked(saved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save email address.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl shadow-indigo-500/15 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute end-4 top-4 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20">
            <Sparkles size={20} className="text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {t.emailGate.titlePrefix} {welcomeAmount} {t.emailGate.titleSuffix}
            </h2>
            <p className="text-xs text-slate-500">
              {t.emailGate.subtitle}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="endlock-email-gate-input"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.emailGate.emailLabel}
              </label>
              {maskedSavedEmail && (
                <span className="rounded-md border border-indigo-200/80 bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700">
                  {maskedSavedEmail}
                </span>
              )}
            </div>
            <div className="relative">
              <Mail
                size={15}
                className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                ref={inputRef}
                id="endlock-email-gate-input"
                type="email"
                value={emailInput}
                onChange={e => {
                  setEmailInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={maskedSavedEmail || t.emailGate.emailPlaceholder}
                autoComplete="off"
                className="w-full rounded-xl border border-[#E2E8F0] bg-slate-50/60 py-2.5 pe-3 ps-9 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>
            {errorMsg && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{errorMsg}</p>
            )}
            <p className="mt-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
              {t.emailGate.explanation}
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-[11px] font-medium text-emerald-800">
            <Zap size={13} className="shrink-0 text-emerald-600" fill="currentColor" />
            <span>
              {t.emailGate.perksNote.replace('{amount}', welcomeAmount)}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition-all hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
          >
            <span>{hasPendingBuild ? t.emailGate.submitPending : t.emailGate.submitDefault}</span>
            <ArrowRight size={14} />
          </button>
        </form>
      </div>
    </div>
  );
}
