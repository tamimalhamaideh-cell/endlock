import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteCreatorSecret,
  isValidSecretKeyName,
  listCreatorSecrets,
  normalizeSecretKeyName,
  revealCreatorSecret,
  saveCreatorSecret,
  type CreatorSecretMetadata,
} from '@/utils/creatorSecrets';

interface SecretsModalProps {
  open: boolean;
  onClose: () => void;
  onSecretsChanged?: (count: number) => void;
}

const AUTO_REMASK_SECONDS = 15;
const MASKED_BULLETS = '••••••••••••';

export function SecretsModal({ open, onClose, onSecretsChanged }: SecretsModalProps) {
  const [secrets, setSecrets] = useState<CreatorSecretMetadata[]>([]);
  const [keyInput, setKeyInput] = useState('');
  const [valueInput, setValueInput] = useState('');
  const [showInputValue, setShowInputValue] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Stores temporarily revealed secret values strictly in component memory for max 15 seconds
  const [revealedMap, setRevealedMap] = useState<Record<string, { value: string; remainingSec: number }>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const intervalRef = useRef<number | null>(null);

  const clearAllRevealed = useCallback(() => {
    setRevealedMap({});
    setValueInput('');
    setShowInputValue(false);
  }, []);

  useEffect(() => {
    if (!open) {
      clearAllRevealed();
      return;
    }
    let active = true;
    void (async () => {
      try {
        const email = localStorage.getItem('endlock_user_email');
        if (email && email.trim()) {
          await saveCreatorSecret('BUILDER_EMAIL', email.trim());
        }
        const kiloManual = localStorage.getItem('endlock_kilo_manual_key');
        if (kiloManual && kiloManual.trim()) {
          await saveCreatorSecret('KILO_API_KEY', kiloManual.trim());
        }
        const kiloOAuthRaw = localStorage.getItem('endlock_kilo_oauth_session');
        if (kiloOAuthRaw) {
          try {
            const parsed = JSON.parse(kiloOAuthRaw) as { token?: string; accessToken?: string };
            const token = parsed.token || parsed.accessToken;
            if (token && typeof token === 'string' && token.trim()) {
              await saveCreatorSecret('KILO_OAUTH_TOKEN', token.trim());
            }
          } catch {}
        }
        const githubPat = localStorage.getItem('endlock_github_pat');
        if (githubPat && githubPat.trim()) {
          await saveCreatorSecret('GITHUB_PAT', githubPat.trim());
        }
        const adminPin = localStorage.getItem('endlock_admin_pin');
        if (adminPin && adminPin.trim()) {
          await saveCreatorSecret('OWNER_PIN', adminPin.trim());
        }
        const byokRaw = localStorage.getItem('endlock_byok_config');
        if (byokRaw) {
          try {
            const parsedByok = JSON.parse(byokRaw) as Record<string, unknown>;
            for (const [provider, val] of Object.entries(parsedByok)) {
              if (typeof val === 'string' && val.trim()) {
                const secretKeyName = `${provider.toUpperCase()}_API_KEY`;
                await saveCreatorSecret(secretKeyName, val.trim());
              }
            }
          } catch {}
        }
      } catch {}

      if (!active) return;
      const list = listCreatorSecrets();
      setSecrets(list);
      onSecretsChanged?.(list.length);
    })();

    setErrorMsg('');
    return () => {
      active = false;
    };
  }, [open, clearAllRevealed, onSecretsChanged]);

  // 15-second auto-re-mask countdown loop
  useEffect(() => {
    const hasRevealed = Object.keys(revealedMap).length > 0;
    if (!open || !hasRevealed) {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setRevealedMap(prev => {
        const next: Record<string, { value: string; remainingSec: number }> = {};
        let changed = false;
        for (const [id, entry] of Object.entries(prev)) {
          if (entry.remainingSec > 1) {
            next[id] = { value: entry.value, remainingSec: entry.remainingSec - 1 };
          } else {
            changed = true;
          }
        }
        return changed || Object.keys(next).length !== Object.keys(prev).length ? next : next;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [open, revealedMap]);

  if (!open) return null;

  const handleAddSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedKey = normalizeSecretKeyName(keyInput);
    if (!isValidSecretKeyName(cleanedKey)) {
      setErrorMsg('Use letters, numbers, and underscores only (e.g. STRIPE_SECRET_KEY).');
      return;
    }
    if (!valueInput) {
      setErrorMsg('Enter a secret value before saving.');
      return;
    }

    setErrorMsg('');
    setSaving(true);
    try {
      const updated = await saveCreatorSecret(cleanedKey, valueInput);
      setSecrets(updated);
      onSecretsChanged?.(updated.length);
      setKeyInput('');
      setValueInput('');
      setShowInputValue(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not encrypt and store secret locally.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleReveal = async (id: string) => {
    if (revealedMap[id]) {
      setRevealedMap(prev => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      return;
    }

    setErrorMsg('');
    try {
      const plaintext = await revealCreatorSecret(id);
      setRevealedMap(prev => ({
        ...prev,
        [id]: { value: plaintext, remainingSec: AUTO_REMASK_SECONDS },
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not decrypt secret.');
    }
  };

  const handleCopySecret = async (id: string) => {
    setErrorMsg('');
    try {
      const plaintext = revealedMap[id]?.value ?? (await revealCreatorSecret(id));
      await navigator.clipboard.writeText(plaintext);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId(prev => (prev === id ? null : prev));
      }, 1500);
    } catch {
      setErrorMsg('Could not copy secret to clipboard.');
    }
  };

  const handleDeleteSecret = (id: string) => {
    setRevealedMap(prev => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    const updated = deleteCreatorSecret(id);
    setSecrets(updated);
    onSecretsChanged?.(updated.length);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl shadow-indigo-500/15 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute end-4 top-4 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div className="mb-4 flex items-center gap-3 pr-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-indigo-900 text-white shadow-md">
            <Lock size={17} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">Creator Secrets</h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                <ShieldCheck size={11} />
                AES-GCM 256-bit
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Encrypted privately in your browser only — never sent to AI builds or GitHub commits.
            </p>
          </div>
        </div>

        {/* Add Secret Form */}
        <form
          onSubmit={handleAddSecret}
          className="mb-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
        >
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <KeyRound size={13} className="text-indigo-600" />
            <span>Add Encrypted Secret</span>
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={keyInput}
              onChange={e => {
                setKeyInput(e.target.value.toUpperCase());
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="KEY_NAME (e.g. STRIPE_KEY)"
              autoComplete="off"
              spellCheck={false}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
            <div className="relative">
              <input
                type={showInputValue ? 'text' : 'password'}
                value={valueInput}
                onChange={e => {
                  setValueInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Secret value"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-3 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
              <button
                type="button"
                onClick={() => setShowInputValue(v => !v)}
                title={showInputValue ? 'Hide secret input' : 'Show secret input'}
                aria-label={showInputValue ? 'Hide secret input' : 'Show secret input'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                {showInputValue ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
          </div>

          {errorMsg && <p className="mt-2 text-xs font-medium text-red-600">{errorMsg}</p>}

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[10.5px] text-slate-500">
              GitHub commits export only <code className="font-mono text-slate-700">KEY=YOUR_SECRET_HERE</code>.
            </span>
            <button
              type="submit"
              disabled={saving || !keyInput.trim() || !valueInput}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-all hover:bg-slate-800 disabled:opacity-45"
            >
              <Plus size={13} />
              <span>{saving ? 'Encrypting…' : 'Save Secret'}</span>
            </button>
          </div>
        </form>

        {/* Stored Secrets List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              Stored Secrets ({secrets.length})
            </span>
            <span className="text-[10.5px] text-slate-400">
              Auto-re-masks after {AUTO_REMASK_SECONDS}s
            </span>
          </div>

          {secrets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-7 text-center text-xs text-slate-400">
              No creator secrets saved yet. Add environment keys above to encrypt and store them locally.
            </div>
          ) : (
            <div className="max-h-[42vh] space-y-2 overflow-y-auto pr-0.5">
              {secrets.map(item => {
                const revealed = revealedMap[item.id];
                const isCopied = copiedId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-xs font-bold text-slate-900">
                        {item.keyName}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <code className="truncate font-mono text-[11px] text-slate-600">
                          {revealed ? revealed.value : MASKED_BULLETS}
                        </code>
                        {revealed && (
                          <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums text-amber-700 ring-1 ring-amber-200">
                            {revealed.remainingSec}s
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleReveal(item.id)}
                        title={revealed ? 'Hide secret' : 'Reveal secret for 15s'}
                        aria-label={revealed ? `Hide ${item.keyName}` : `Reveal ${item.keyName}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopySecret(item.id)}
                        title="Copy decrypted secret value"
                        aria-label={`Copy ${item.keyName}`}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                          isCopied
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700'
                        }`}
                      >
                        {isCopied ? <Check size={13} /> : <Copy size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSecret(item.id)}
                        title="Delete secret"
                        aria-label={`Delete ${item.keyName}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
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
      </div>
    </div>
  );
}
