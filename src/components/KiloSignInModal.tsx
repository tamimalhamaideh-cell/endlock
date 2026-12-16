import { useState } from 'react';
import { Eye, EyeOff, ExternalLink, Infinity as InfinityIcon, KeyRound, Loader2, LogIn, ShieldCheck, Zap } from 'lucide-react';
import {
  setStoredManualKiloKey,
  signInWithKiloOAuth,
} from '@/services/kiloAuth';

interface KiloSignInModalProps {
  open: boolean;
  onAuthenticated?: () => void;
}

export function KiloSignInModal({ open, onAuthenticated }: KiloSignInModalProps) {
  const [oauthLoading, setOauthLoading] = useState(false);
  const [keyLoading, setKeyLoading] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const busy = oauthLoading || keyLoading;

  const handleOAuthSignIn = async () => {
    if (busy) return;
    setErrorMsg('');
    setOauthLoading(true);
    try {
      await signInWithKiloOAuth();
      onAuthenticated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not complete Kilo sign-in. Please try again.'
      );
    } finally {
      setOauthLoading(false);
    }
  };

  const handleVerifyPersonalKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const trimmed = apiKeyInput.trim();
    if (!trimmed || trimmed.toLowerCase() === 'anonymous') {
      setErrorMsg('Please paste a valid personal Kilo API key from kilo.ai.');
      return;
    }

    setErrorMsg('');
    setKeyLoading(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${trimmed}`,
        },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'ok' }],
          max_tokens: 1,
        }),
      });
      await res.body?.cancel().catch(() => {});
      if (!res.ok) {
        throw new Error(
          res.status === 401 || res.status === 403
            ? 'Invalid or revoked Kilo API key. Please check your key at kilo.ai.'
            : 'Kilo could not verify that API key. Please check your key and balance at kilo.ai.'
        );
      }
      setStoredManualKiloKey(trimmed);
      setApiKeyInput('');
      onAuthenticated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to verify Kilo API key right now. Please try again.'
      );
    } finally {
      setKeyLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kilo-mandatory-signin-title"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xl shadow-slate-950/35 sm:p-8">
        <div className="mb-5 flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 shadow-lg shadow-indigo-500/25">
            <Zap size={22} className="text-white" fill="currentColor" />
          </div>
          <div className="min-w-0">
            <h2
              id="kilo-mandatory-signin-title"
              className="text-lg font-extrabold tracking-tight text-slate-900"
            >
              Sign in with Kilo to Start Building
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Connect your real Kilo AI account or paste your personal Kilo API key to unlock unlimited builds on your account.
            </p>
          </div>
        </div>

        {/* Primary OAuth 2.1 Sign-In */}
        <button
          type="button"
          onClick={handleOAuthSignIn}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-slate-900 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-slate-900/15 transition-all hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
        >
          {oauthLoading ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <LogIn size={16} />
          )}
          <span>{oauthLoading ? 'Connecting to Kilo…' : 'Continue with Kilo'}</span>
        </button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            or use personal API key
          </span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {/* Secondary Live-Verified Personal Kilo Key */}
        <form onSubmit={handleVerifyPersonalKey} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="kilo-gate-api-key"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
            >
              <KeyRound size={13} className="text-indigo-600" />
              <span>Or Paste Personal Kilo API Key</span>
            </label>
            <a
              href="https://kilo.ai"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
            >
              <span>kilo.ai</span>
              <ExternalLink size={11} />
            </a>
          </div>

          <div className="relative">
            <input
              id="kilo-gate-api-key"
              type={showKey ? 'text' : 'password'}
              value={apiKeyInput}
              onChange={e => {
                setApiKeyInput(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Paste personal Kilo API key…"
              autoComplete="off"
              spellCheck={false}
              disabled={busy}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/75 py-2.5 pl-3.5 pr-10 text-xs text-slate-900 placeholder-slate-400 transition-colors focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
            <button
              type="button"
              onClick={() => setShowKey(v => !v)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
            >
              {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-indigo-500/20 transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
          >
            {keyLoading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <ShieldCheck size={14} />
            )}
            <span>{keyLoading ? 'Verifying with Kilo…' : 'Verify & Connect Key'}</span>
          </button>
        </form>

        {errorMsg && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {errorMsg}
          </p>
        )}

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/75 px-3 py-2 text-[11px] font-medium text-emerald-900">
          <InfinityIcon size={14} className="shrink-0 text-emerald-600" />
          <span>
            Verified live against Kilo AI — unlocks unlimited builds on your Kilo account.
          </span>
        </div>
      </div>
    </div>
  );
}
