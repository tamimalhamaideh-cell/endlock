import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GitBranch,
  KeyRound,
  Loader2,
  MessageCircle,
  Share2,
  Unplug,
  X,
} from 'lucide-react';
import {
  clearStoredGitHubConnection,
  createAndSyncGitHubRepo,
  getStoredGitHubToken,
  getStoredGitHubUser,
  sanitizeRepoName,
  verifyGitHubToken,
  type GitHubSyncResult,
  type GitHubUserProfile,
} from '@/services/githubSync';
import { buildCloudflarePwaProjectFiles } from '@/services/pwaProjectPackager';
import { encodeAppGraphToShareUrl } from '@/services/shareAppLink';
import type { AppBlueprintGraph } from '@/services/appArchitectBrain';
import type { StudioVfsMap } from '@/services/inBrowserCompiler';

interface GitHubSyncModalProps {
  open: boolean;
  onClose: () => void;
  graph: AppBlueprintGraph;
  vfs: StudioVfsMap;
  accentColor: string;
  onAccentText: string;
}

export const StudioGitHubSyncModal: React.FC<GitHubSyncModalProps> = ({
  open,
  onClose,
  graph,
  vfs,
  accentColor,
  onAccentText,
}) => {
  const [tokenInput, setTokenInput] = useState<string>('');
  const [user, setUser] = useState<GitHubUserProfile | null>(null);
  const [repoName, setRepoName] = useState<string>(() => sanitizeRepoName(graph.blueprintId));
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [progressText, setProgressText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GitHubSyncResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setTokenInput(getStoredGitHubToken());
    setUser(getStoredGitHubUser());
    setRepoName(sanitizeRepoName(graph.blueprintId || graph.brandEn));
    setError(null);
    setResult(null);
    setProgressText('');
  }, [open, graph.blueprintId, graph.brandEn]);

  if (!open) return null;

  const handleConnect = async () => {
    setBusy(true);
    setError(null);
    try {
      const profile = await verifyGitHubToken(tokenInput);
      setUser(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify GitHub token.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = () => {
    clearStoredGitHubConnection();
    setTokenInput('');
    setUser(null);
    setResult(null);
    setError(null);
  };

  const handlePushRepo = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const files = buildCloudflarePwaProjectFiles(vfs, graph);
      const res = await createAndSyncGitHubRepo({
        token: tokenInput,
        repoName,
        description: `${graph.brandEn} — Built with Endlock Studio (Cloudflare Pages + Mobile PWA ready)`,
        isPrivate,
        files,
        onProgress: (label, done, total) => setProgressText(`${label} (${done}/${total})`),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'GitHub sync failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-gh-title"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-gradient-to-br from-[#2563EB]/35 via-[#4F46E5]/20 to-[#7C3AED]/35 p-[1px] shadow-[0_24px_64px_rgba(15,23,42,0.18)]">
        <div className="rounded-[15px] bg-[#FFFFFF] p-6 text-start text-[#0F172A]">
          <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB]/12 to-[#7C3AED]/15 text-[#2563EB]">
                <GitBranch size={16} />
              </span>
              <div>
                <h2 id="studio-gh-title" className="text-base font-bold text-[#0F172A]">
                  GitHub Sync (Cloudflare Pages Ready)
                </h2>
                <p className="text-xs text-slate-500">
                  Pushes React, TypeScript, Tailwind, schema.sql, manifest.json & sw.js
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {/* Token Connect / Connected User */}
            {user ? (
              <div className="flex items-center justify-between rounded-2xl border border-[#2563EB]/25 bg-gradient-to-r from-[#2563EB]/[0.06] to-[#7C3AED]/[0.06] p-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <CheckCircle2 size={15} className="text-[#2563EB]" />
                  <div>
                    <div className="font-bold text-[#0F172A]">Connected as @{user.login}</div>
                    <div className="text-[11px] text-slate-600">Token saved locally in browser storage</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-rose-300 hover:text-rose-600"
                >
                  <Unplug size={12} />
                  <span>Disconnect</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <label htmlFor="studio-gh-pat" className="block text-xs font-semibold text-[#0F172A]">
                  GitHub Personal Access Token (requires <code className="font-mono text-[#7C3AED]">repo</code> scope)
                </label>
                <div className="flex gap-2">
                  <input
                    id="studio-gh-pat"
                    type="password"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="ghp_... or github_pat_..."
                    autoComplete="off"
                    className="flex-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy || !tokenInput.trim()}
                    onClick={() => void handleConnect()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/30 bg-[#2563EB]/10 px-4 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#2563EB]/15 disabled:opacity-45"
                  >
                    <KeyRound size={13} />
                    <span>Connect</span>
                  </button>
                </div>
              </div>
            )}

            {/* Repo Config */}
            <div className="space-y-2">
              <label htmlFor="studio-gh-repo" className="block text-xs font-semibold text-[#0F172A]">
                Repository Name
              </label>
              <input
                id="studio-gh-repo"
                type="text"
                value={repoName}
                onChange={(e) => setRepoName(e.target.value)}
                className="w-full rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="rounded border-slate-300 accent-[#2563EB]"
                />
                <span>Create as private repository</span>
              </label>
            </div>

            {progressText && busy && (
              <div className="flex items-center gap-2 rounded-xl border border-[#2563EB]/20 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#2563EB]">
                <Loader2 size={13} className="animate-spin" />
                <span>{progressText}</span>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            {result && (
              <div className="space-y-2 rounded-xl border border-[#2563EB]/25 bg-[#F8FAFC] p-3 text-xs">
                <div className="font-bold text-[#0F172A]">
                  Synced {result.pushedFiles} files to {result.owner}/{result.repoName} ({result.branch})
                </div>
                <div className="text-[11px] text-slate-600">{result.cloudflareHint}</div>
                <a
                  href={result.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] underline"
                >
                  <span>Open Repository on GitHub</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              >
                Close
              </button>
              <button
                type="button"
                disabled={busy || !tokenInput.trim()}
                onClick={() => void handlePushRepo()}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-5 py-2 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(37,99,235,0.28)] transition hover:brightness-105 disabled:opacity-45"
                style={accentColor !== '#2563EB' ? { backgroundColor: accentColor, color: onAccentText } : undefined}
              >
                {busy ? <Loader2 size={13} className="animate-spin" /> : <GitBranch size={13} />}
                <span>Create & Push Repo</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ShareAppModalProps {
  open: boolean;
  onClose: () => void;
  graph: AppBlueprintGraph;
  accentColor: string;
  onAccentText: string;
}

export const StudioShareAppModal: React.FC<ShareAppModalProps> = ({
  open,
  onClose,
  graph,
  accentColor,
  onAccentText,
}) => {
  const [shareUrl, setShareUrl] = useState<string>('');
  const [whatsappUrl, setWhatsappUrl] = useState<string>('');
  const [byteLen, setByteLen] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setCopied(false);
    void encodeAppGraphToShareUrl(graph).then((res) => {
      if (!active) return;
      setShareUrl(res.shareUrl);
      setWhatsappUrl(res.whatsappUrl);
      setByteLen(res.byteLength);
    });
    return () => {
      active = false;
    };
  }, [open, graph]);

  if (!open) return null;

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard fallback unavailable
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-share-title"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-gradient-to-br from-[#2563EB]/35 via-[#4F46E5]/20 to-[#7C3AED]/35 p-[1px] shadow-[0_24px_64px_rgba(15,23,42,0.18)]">
        <div className="rounded-[15px] bg-[#FFFFFF] p-6 text-start text-[#0F172A]">
          <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB]/12 to-[#7C3AED]/15 text-[#7C3AED]">
                <Share2 size={16} />
              </span>
              <div>
                <h2 id="studio-share-title" className="text-base font-bold text-[#0F172A]">
                  Share Live App URL
                </h2>
                <p className="text-xs text-slate-500">
                  Compressed AppGraph ({byteLen.toLocaleString()} chars) · Opens full-screen on any device
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label="Shareable URL"
                className="flex-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 font-mono text-[11px] text-[#0F172A] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#2563EB]/30 bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#1D4ED8] hover:border-[#2563EB]/60 hover:bg-[#2563EB]/8"
              >
                {copied ? <Check size={13} className="text-[#2563EB]" /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
              >
                <MessageCircle size={14} />
                <span>Share on WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-5 py-2 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(37,99,235,0.28)] transition hover:brightness-105"
                style={accentColor !== '#2563EB' ? { backgroundColor: accentColor, color: onAccentText } : undefined}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
