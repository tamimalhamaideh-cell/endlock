import { useEffect, useRef, useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, Loader2, Plus, ShieldCheck, Trash2, X, Zap } from 'lucide-react';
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

interface ByokApiKeyModalProps {
  open: boolean;
  onClose: () => void;
}

interface ProviderOption {
  id: ByokProvider;
  name: string;
  modelSummary: string;
  placeholder: string;
  helperText: string;
}

const PROVIDER_OPTIONS: ProviderOption[] = [
  {
    id: 'kilo',
    name: 'Kilo AI',
    modelSummary: 'Kilo Gateway + Frontier Models',
    placeholder: 'sk_live_...',
    helperText: 'Use your personal Kilo API key for unlimited builds and frontier models.',
  },
  {
    id: 'gemini',
    name: 'Google AI Studio',
    modelSummary: 'gemini-2.5-flash / Gemini 4',
    placeholder: 'AIza...',
    helperText: 'Key from Google AI Studio. Calls Gemini directly from your browser.',
  },
  {
    id: 'groq',
    name: 'Groq',
    modelSummary: 'llama-3.3-70b-versatile',
    placeholder: 'gsk_...',
    helperText: 'Ultra-fast inference from console.groq.com.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    modelSummary: 'openrouter/free + Frontier models',
    placeholder: 'sk-or-...',
    helperText: 'Routes through openrouter.ai using your free or paid OpenRouter models.',
  },
];

export function ByokApiKeyModal({ open, onClose }: ByokApiKeyModalProps) {
  const [keyName, setKeyName] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<ByokProvider>('kilo');
  const [apiKey, setApiKey] = useState('');
  const [showInputKey, setShowInputKey] = useState(false);
  const [savedKeys, setSavedKeys] = useState<NamedByokKeyMetadata[]>(() => listNamedByokKeys());
  const [isActive, setIsActive] = useState(() => Boolean(getActiveByokConfigSync()));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, string>>({});
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribeByokVaultUpdates(() => {
      setSavedKeys(listNamedByokKeys());
      setIsActive(Boolean(getActiveByokConfigSync()));
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) {
      setRevealedSecrets({});
      return;
    }
    const active = getActiveByokConfigSync();
    setSelectedProvider(active?.provider ?? 'kilo');
    setSavedKeys(listNamedByokKeys());
    setIsActive(Boolean(active));
    setKeyName('');
    setApiKey('');
    setShowInputKey(false);
    setErrorMsg('');
    setSavedNotice(false);
    setRevealedSecrets({});
    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [open]);

  if (!open) return null;

  const activeOption =
    PROVIDER_OPTIONS.find(opt => opt.id === selectedProvider) ?? PROVIDER_OPTIONS[0];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const keyToSave = apiKey.trim();
    if (!keyToSave) {
      setErrorMsg('Paste an API key to save.');
      return;
    }
    const cleanName = keyName.trim() || `My ${activeOption.name} Key`;
    setErrorMsg('');
    setSaving(true);
    try {
      if (selectedProvider === 'kilo') {
        const res = await fetch('https://api.kilo.ai/api/gateway/models', {
          method: 'GET',
          headers: { Authorization: `Bearer ${keyToSave}` },
        });
        if (res.status === 401 || res.status === 403) {
          throw new Error('Invalid Kilo API key. Please verify your key at kilo.ai.');
        }
      }
      const next = await saveNamedByokKey(cleanName, selectedProvider, keyToSave, true);
      setSavedKeys(next);
      setKeyName('');
      setApiKey('');
      setIsActive(true);
      setSavedNotice(true);
      setTimeout(() => {
        setSavedNotice(false);
      }, 1500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save encrypted API key.');
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async (id: string) => {
    setErrorMsg('');
    try {
      const next = await setActiveNamedByokKey(id);
      setSavedKeys(next);
      setIsActive(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not activate saved key.');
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
    setErrorMsg('');
    setRevealingId(id);
    try {
      const plain = await revealNamedByokKey(id);
      setRevealedSecrets(prev => ({ ...prev, [id]: plain }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not decrypt saved key.');
    } finally {
      setRevealingId(null);
    }
  };

  const handleDelete = (id: string) => {
    setErrorMsg('');
    const next = deleteNamedByokKey(id);
    setSavedKeys(next);
    setIsActive(Boolean(getActiveByokConfigSync()));
    setRevealedSecrets(prev => {
      if (!(id in prev)) return prev;
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl shadow-indigo-500/15 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        {/* Modal Header */}
        <div className="mb-4 flex items-center gap-3 pr-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20">
            <KeyRound size={18} className="text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Named BYOK API Key Manager</h2>
            <p className="text-xs text-slate-500">
              Save named keys locally in AES-GCM encrypted browser storage.
            </p>
          </div>
        </div>

        {/* Status notice */}
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200/90 bg-emerald-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-emerald-800">
          <Zap size={14} className="mt-0.5 shrink-0 text-emerald-600" fill="currentColor" />
          <span>
            {isActive ? (
              <>
                <strong>Active BYOK Key Enabled:</strong> Unlimited builds and Frontier Model tier selection are unlocked.
              </>
            ) : (
              <>
                <strong>Zero-Key Default Active:</strong> Built-in free credits work without keys. Add a named key anytime for unlimited builds.
              </>
            )}
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="endlock-byok-name-input" className="mb-1 block text-xs font-semibold text-slate-700">
                Key Name
              </label>
              <input
                ref={nameInputRef}
                id="endlock-byok-name-input"
                type="text"
                value={keyName}
                onChange={e => {
                  setKeyName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="My Personal Key"
                maxLength={48}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>
            <div>
              <label htmlFor="endlock-byok-provider-select" className="mb-1 block text-xs font-semibold text-slate-700">
                Provider
              </label>
              <select
                id="endlock-byok-provider-select"
                value={selectedProvider}
                onChange={e => {
                  setSelectedProvider(e.target.value as ByokProvider);
                  if (errorMsg) setErrorMsg('');
                  setSavedNotice(false);
                }}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              >
                {PROVIDER_OPTIONS.map(opt => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            <strong className="text-slate-700">{activeOption.modelSummary}:</strong> {activeOption.helperText}
          </p>

          <div>
            <label htmlFor="endlock-byok-key-input" className="mb-1 block text-xs font-semibold text-slate-700">
              {activeOption.name} API Key
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  id="endlock-byok-key-input"
                  type={showInputKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={e => {
                    setApiKey(e.target.value);
                    if (errorMsg) setErrorMsg('');
                    setSavedNotice(false);
                  }}
                  placeholder={`Paste ${activeOption.name} key (${activeOption.placeholder})`}
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-3 pr-9 font-mono text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
                <button
                  type="button"
                  onClick={() => setShowInputKey(v => !v)}
                  title={showInputKey ? 'Hide key' : 'Show key'}
                  aria-label={showInputKey ? 'Hide key' : 'Show key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                >
                  {showInputKey ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : savedNotice ? (
                  <Check size={13} />
                ) : (
                  <Plus size={13} />
                )}
                <span>{savedNotice ? 'Saved' : 'Save Key'}</span>
              </button>
            </div>
            {errorMsg && <p className="mt-1.5 text-xs font-medium text-red-600">{errorMsg}</p>}
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck size={12} className="shrink-0 text-emerald-600" />
              Encrypted locally with Web Crypto AES-GCM 256 — never stored in plaintext.
            </p>
          </div>
        </form>

        {/* Saved Encrypted Named Keys List */}
        {savedKeys.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-bold text-slate-800">Saved Encrypted Keys ({savedKeys.length})</p>
            {savedKeys.map(item => {
              const revealedPlain = revealedSecrets[item.id];
              const isRevealing = revealingId === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                    item.isActive
                      ? 'border-emerald-300 bg-emerald-50/40 ring-1 ring-emerald-500/20'
                      : 'border-[#E2E8F0] bg-white'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-slate-900">{item.name}</span>
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        {getByokProviderLabel(item.provider)}
                      </span>
                      {item.isActive && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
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
                        onClick={() => handleActivate(item.id)}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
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
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                    >
                      {isRevealing ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : revealedPlain ? (
                        <EyeOff size={14} />
                      ) : (
                        <Eye size={14} />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      title="Delete saved API key"
                      aria-label={`Delete ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
