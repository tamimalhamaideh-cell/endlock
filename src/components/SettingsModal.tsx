import { useState, useEffect } from 'react';
import {
  X,
  Zap,
  Globe,
  Infinity as InfinityIcon,
  Check,
  Trash2,
  LogOut,
  KeyRound,
  Loader2,
  ShieldCheck,
  Eye,
  EyeOff,
  Plus,
} from 'lucide-react';
import { useLanguage, LANGUAGES } from '@/i18n/LanguageContext';
import {
  broadcastKadoSessionSync,
  KADO_SESSION_UPDATED_EVENT,
  maskUserEmail,
} from '@/services/aiService';
import {
  getConfiguredKadoAppId,
  getEnvKadoAppId,
  getKadoAuthState,
  KADO_DASHBOARD_URL,
  setConfiguredKadoAppId,
  signOutKado,
  startKadoOAuthRedirect,
  subscribeKadoAuthUpdates,
  type KadoAuthState,
} from '@/services/kiloAuth';
import {
  deleteNamedByokKey,
  getActiveByokConfigSync,
  getByokProviderLabel,
  listNamedByokKeys,
  revealNamedByokKey,
  saveNamedByokKey,
  setActiveNamedByokKey,
  subscribeByokVaultUpdates,
  type ByokProvider,
  type NamedByokKeyMetadata,
} from '@/utils/byokVault';
import { formatCredits, getStoredBuildCredits } from '@/utils/buildCredits';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenRewardModal?: () => void;
}

const BYOK_PROVIDER_OPTIONS: Array<{
  id: ByokProvider;
  label: string;
  placeholder: string;
}> = [
  { id: 'gemini', label: 'Google AI Studio', placeholder: 'AIza...' },
  { id: 'groq', label: 'Groq', placeholder: 'gsk_...' },
  { id: 'openrouter', label: 'OpenRouter', placeholder: 'sk-or-...' },
];

export function SettingsModal({ open, onClose, onOpenRewardModal }: SettingsModalProps) {
  const { t, language, setLanguage } = useLanguage();
  const [buildCredits, setBuildCredits] = useState(() => getStoredBuildCredits());
  const [savedKeys, setSavedKeys] = useState<NamedByokKeyMetadata[]>(() => listNamedByokKeys());
  const [activeByokProvider, setActiveByokProvider] = useState<ByokProvider | null>(
    () => getActiveByokConfigSync()?.provider ?? null
  );
  const hasActiveByok = activeByokProvider !== null && activeByokProvider !== 'kilo';

  const envKadoAppId = getEnvKadoAppId();
  const [kadoAuth, setKadoAuth] = useState<KadoAuthState>(() => getKadoAuthState());
  const [kadoAppIdDraft, setKadoAppIdDraft] = useState(() => getConfiguredKadoAppId());
  const [kadoBusy, setKadoBusy] = useState(false);
  const [kadoAuthError, setKadoAuthError] = useState('');
  const [kadoAppIdSaved, setKadoAppIdSaved] = useState(false);

  // Named BYOK form state
  const [keyNameInput, setKeyNameInput] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<ByokProvider>('gemini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showNewKeyInput, setShowNewKeyInput] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [keyError, setKeyError] = useState('');
  const [keySavedNotice, setKeySavedNotice] = useState(false);

  // Per-row Eye Toggle decrypted cache (kept strictly in transient component state)
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, string>>({});
  const [revealingId, setRevealingId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setKadoAuth(getKadoAuthState());
      setKadoAppIdDraft(getConfiguredKadoAppId());
    };
    const unsubKado = subscribeKadoAuthUpdates(sync);
    const unsubVault = subscribeByokVaultUpdates(() => {
      setSavedKeys(listNamedByokKeys());
      setActiveByokProvider(getActiveByokConfigSync()?.provider ?? null);
    });
    window.addEventListener(KADO_SESSION_UPDATED_EVENT, sync);
    return () => {
      unsubKado();
      unsubVault();
      window.removeEventListener(KADO_SESSION_UPDATED_EVENT, sync);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setRevealedSecrets({});
      return;
    }
    setBuildCredits(getStoredBuildCredits());
    setSavedKeys(listNamedByokKeys());
    setActiveByokProvider(getActiveByokConfigSync()?.provider ?? null);
    setKadoAuth(getKadoAuthState());
    setKadoAppIdDraft(getConfiguredKadoAppId());
    setKadoAuthError('');
    setKadoAppIdSaved(false);
    setKeyNameInput('');
    setApiKeyInput('');
    setShowNewKeyInput(false);
    setKeyError('');
    setKeySavedNotice(false);
    setRevealedSecrets({});
  }, [open]);

  if (!open) return null;

  const maskedKadoAccountLabel = kadoAuth.accountLabel?.includes('@')
    ? maskUserEmail(kadoAuth.accountLabel) || 'Kado Account'
    : kadoAuth.accountLabel;

  const activeProviderMeta =
    BYOK_PROVIDER_OPTIONS.find(p => p.id === selectedProvider) ?? BYOK_PROVIDER_OPTIONS[0];

  const handleKadoConnect = async () => {
    if (kadoBusy) return;
    setKadoAuthError('');
    setKadoBusy(true);
    try {
      await startKadoOAuthRedirect(envKadoAppId || kadoAppIdDraft);
    } catch (err) {
      setKadoBusy(false);
      setKadoAuthError(
        err instanceof Error ? err.message : 'Could not start Kado sign-in.'
      );
    }
  };

  const handleSaveKadoAppId = (e: React.FormEvent) => {
    e.preventDefault();
    setKadoAuthError('');
    try {
      const saved = setConfiguredKadoAppId(kadoAppIdDraft);
      setKadoAppIdDraft(saved);
      setKadoAuth(getKadoAuthState());
      setKadoAppIdSaved(true);
      window.setTimeout(() => setKadoAppIdSaved(false), 1800);
    } catch (err) {
      setKadoAuthError(err instanceof Error ? err.message : 'Invalid Kado App ID.');
    }
  };

  const handleKadoSignOut = async () => {
    setKadoAuthError('');
    await signOutKado();
    broadcastKadoSessionSync();
    setKadoAuth(getKadoAuthState());
  };

  const handleSaveNamedKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKey = apiKeyInput.trim().replace(/^Bearer\s+/i, '').trim();
    const trimmedName = keyNameInput.trim() || `My ${activeProviderMeta.label} Key`;

    if (!trimmedKey) {
      setKeyError('Paste an API key to save.');
      return;
    }

    setKeyError('');
    setSavingKey(true);
    try {

      const updated = await saveNamedByokKey(trimmedName, selectedProvider, trimmedKey, true);
      setSavedKeys(updated);
      setActiveByokProvider(getActiveByokConfigSync()?.provider ?? null);
      setKeyNameInput('');
      setApiKeyInput('');
      setShowNewKeyInput(false);
      setKeySavedNotice(true);
      setTimeout(() => setKeySavedNotice(false), 2000);
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Could not save encrypted API key.');
    } finally {
      setSavingKey(false);
    }
  };

  const handleActivateKey = async (id: string) => {
    setKeyError('');
    try {
      const updated = await setActiveNamedByokKey(id);
      setSavedKeys(updated);
      setActiveByokProvider(getActiveByokConfigSync()?.provider ?? null);
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Could not activate saved key.');
    }
  };

  const handleToggleReveal = async (id: string) => {
    if (revealedSecrets[id]) {
      setRevealedSecrets(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }
    setKeyError('');
    setRevealingId(id);
    try {
      const plain = await revealNamedByokKey(id);
      setRevealedSecrets(prev => ({ ...prev, [id]: plain }));
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Could not decrypt saved key.');
    } finally {
      setRevealingId(null);
    }
  };

  const handleDeleteKey = (id: string) => {
    setKeyError('');
    const updated = deleteNamedByokKey(id);
    setSavedKeys(updated);
    setActiveByokProvider(getActiveByokConfigSync()?.provider ?? null);
    setRevealedSecrets(prev => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl shadow-indigo-500/10 sm:p-7">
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
          {hasActiveByok ? (
            <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200">
              {t.credits.byokFreeUnlimited}
            </span>
          ) : kadoAuth.connected ? (
            <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
              Kado Connected (1,000/day)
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

        {/* 1) Connect with Kado (1,000 Free Builds/Day via Google/GitHub PKCE) */}
        <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="flex items-start gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <InfinityIcon size={15} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-emerald-950">
                Kado — 1,000 Free Builds/Day
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-900">
                {kadoAuth.connected
                  ? `Connected (${maskedKadoAccountLabel || 'Kado Account'}) directly from your browser. Zero API keys or server load.`
                  : 'Sign in once with Google or GitHub via Kado for 1,000 free requests every day. No API keys to paste.'}
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2.5 border-t border-emerald-200/85 pt-3">
            {kadoAuth.connected ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldCheck size={16} className="shrink-0 text-emerald-600" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {maskedKadoAccountLabel || 'Kado Account'}
                    </p>
                    <p className="text-[10.5px] text-emerald-700">
                      Session {kadoAuth.maskedToken} • Google / GitHub PKCE
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleKadoSignOut()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut size={13} />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleKadoConnect()}
                disabled={kadoBusy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
              >
                {kadoBusy ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Zap size={14} className="text-amber-400" fill="currentColor" />
                )}
                <span>
                  {kadoBusy
                    ? 'Redirecting to Kado…'
                    : '⚡ Continue with Kado (1,000 Free Builds/Day)'}
                </span>
              </button>
            )}

            {!envKadoAppId && (
              <form
                onSubmit={handleSaveKadoAppId}
                className="space-y-1.5 rounded-xl border border-emerald-200/80 bg-white p-2.5"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="settings-kado-app-id" className="font-semibold text-slate-700">
                    Public Kado App ID (or set VITE_KADO_APP_ID)
                  </label>
                  <a
                    href={KADO_DASHBOARD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Open kado.so ↗
                  </a>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    id="settings-kado-app-id"
                    type="text"
                    value={kadoAppIdDraft}
                    onChange={e => {
                      setKadoAppIdDraft(e.target.value);
                      if (kadoAuthError) setKadoAuthError('');
                    }}
                    placeholder="app_..."
                    autoComplete="off"
                    spellCheck={false}
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Check size={12} />
                    <span>{kadoAppIdSaved ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
              </form>
            )}

            {kadoAuthError && (
              <p className="text-xs font-medium leading-relaxed text-red-600">{kadoAuthError}</p>
            )}
          </div>
        </div>

        {/* 2) Clean Named BYOK Key Manager (Encrypted Storage) */}
        <div className="mb-3 rounded-xl border border-indigo-200/90 bg-indigo-50/40 p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <KeyRound size={14} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">Named BYOK API Keys</p>
                <p className="text-[10.5px] text-slate-500">
                  Saved locally in AES-GCM encrypted storage
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              <ShieldCheck size={11} />
              Encrypted
            </span>
          </div>

          <form onSubmit={handleSaveNamedKey} className="space-y-2 rounded-xl border border-[#E2E8F0] bg-white p-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-byok-key-name"
                  className="mb-1 block text-[11px] font-semibold text-slate-700"
                >
                  Key Name
                </label>
                <input
                  id="settings-byok-key-name"
                  type="text"
                  value={keyNameInput}
                  onChange={e => {
                    setKeyNameInput(e.target.value);
                    if (keyError) setKeyError('');
                  }}
                  placeholder="My Personal Key"
                  maxLength={48}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
              <div>
                <label
                  htmlFor="settings-byok-provider"
                  className="mb-1 block text-[11px] font-semibold text-slate-700"
                >
                  Provider
                </label>
                <select
                  id="settings-byok-provider"
                  value={selectedProvider}
                  onChange={e => {
                    setSelectedProvider(e.target.value as ByokProvider);
                    if (keyError) setKeyError('');
                  }}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                >
                  {BYOK_PROVIDER_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-byok-secret"
                className="mb-1 block text-[11px] font-semibold text-slate-700"
              >
                API Key
              </label>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    id="settings-byok-secret"
                    type={showNewKeyInput ? 'text' : 'password'}
                    value={apiKeyInput}
                    onChange={e => {
                      setApiKeyInput(e.target.value);
                      setKeySavedNotice(false);
                      if (keyError) setKeyError('');
                    }}
                    placeholder={`Paste ${activeProviderMeta.label} key (${activeProviderMeta.placeholder})`}
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-1.5 pl-2.5 pr-8 font-mono text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewKeyInput(v => !v)}
                    title={showNewKeyInput ? 'Hide API key' : 'Show API key'}
                    aria-label={showNewKeyInput ? 'Hide API key' : 'Show API key'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                  >
                    {showNewKeyInput ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={savingKey}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingKey ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : keySavedNotice ? (
                    <Check size={13} />
                  ) : (
                    <Plus size={13} />
                  )}
                  <span>{keySavedNotice ? 'Saved' : 'Save Key'}</span>
                </button>
              </div>
            </div>

            {keyError && <p className="text-[11px] font-medium text-red-600">{keyError}</p>}
          </form>

          {/* Saved Named Keys List */}
          {savedKeys.length > 0 && (
            <div className="mt-2.5 space-y-1.5">
              {savedKeys.map(item => {
                const revealedPlain = revealedSecrets[item.id];
                const isRevealing = revealingId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
                      item.isActive
                        ? 'border-emerald-300 bg-white ring-1 ring-emerald-500/20'
                        : 'border-[#E2E8F0] bg-white/90 hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-slate-900">{item.name}</span>
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {getByokProviderLabel(item.provider)}
                        </span>
                        {item.isActive && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                        {revealedPlain ?? item.maskedKey}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {!item.isActive && (
                        <button
                          type="button"
                          onClick={() => handleActivateKey(item.id)}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10.5px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
                        >
                          Use
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleReveal(item.id)}
                        disabled={isRevealing}
                        title={revealedPlain ? 'Hide API key' : 'Show API key'}
                        aria-label={revealedPlain ? 'Hide API key' : 'Show API key'}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                      >
                        {isRevealing ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : revealedPlain ? (
                          <EyeOff size={13} />
                        ) : (
                          <Eye size={13} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteKey(item.id)}
                        title="Delete saved API key"
                        aria-label={`Delete ${item.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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
