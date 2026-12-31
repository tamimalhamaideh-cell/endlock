import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  GitBranch,
  GitCommit,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  Share2,
  ShieldCheck,
  Unplug,
  X,
} from 'lucide-react';
import {
  GITHUB_AUTH_CHANGE_EVENT,
  autoSuggestRepoName,
  checkGitHubOAuthSession,
  clearStoredGitHubConnection,
  createAndSyncGitHubRepo,
  getChangedRepoFilePaths,
  getGitHubLocaleLabels,
  getGitHubOAuthConfig,
  getLinkedGitHubRepo,
  getStoredGitHubAuthMode,
  getStoredGitHubToken,
  getStoredGitHubUser,
  isSafeGitHubHtmlUrl,
  requestGitHubAuthorizeUrl,
  sanitizeRepoName,
  verifyGitHubToken,
  type GitHubAuthMode,
  type GitHubLinkedRepoState,
  type GitHubSyncResult,
  type GitHubUserProfile,
} from '@/services/githubSync';
import { getScriptLayoutStyle, type StudioLangCode } from '@/services/i18nEngine';
import { buildCloudflarePwaProjectFiles } from '@/services/pwaProjectPackager';
import { encodeAppGraphToShareUrl } from '@/services/shareAppLink';
import type { AppBlueprintGraph } from '@/services/appArchitectBrain';
import type { StudioVfsMap } from '@/services/inBrowserCompiler';

interface GitHubSyncModalProps {
  open: boolean;
  onClose: () => void;
  lang: StudioLangCode;
  graph: AppBlueprintGraph;
  vfs: StudioVfsMap;
  accentColor: string;
  onAccentText: string;
}

export const StudioGitHubSyncModal: React.FC<GitHubSyncModalProps> = ({
  open,
  onClose,
  lang,
  graph,
  vfs,
  accentColor,
  onAccentText,
}) => {
  const [tokenInput, setTokenInput] = useState<string>('');
  const [user, setUser] = useState<GitHubUserProfile | null>(null);
  const [authMode, setAuthMode] = useState<GitHubAuthMode | null>(null);
  const [oauthConfigured, setOauthConfigured] = useState<boolean>(false);
  const [showPatFallback, setShowPatFallback] = useState<boolean>(false);
  const [oauthBusy, setOauthBusy] = useState<boolean>(false);
  const [repoName, setRepoName] = useState<string>(() => autoSuggestRepoName(graph.brandEn || graph.blueprintId));
  const [isPrivate, setIsPrivate] = useState<boolean>(false);
  const [commitMessage, setCommitMessage] = useState<string>('');
  const [linkedRepo, setLinkedRepo] = useState<GitHubLinkedRepoState | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [progressText, setProgressText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GitHubSyncResult | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  const labels = useMemo(() => getGitHubLocaleLabels(lang), [lang]);
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);
  const projectKey = graph.blueprintId || 'endlock-project';

  const stopPopupPoll = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) return;
    const storedUser = getStoredGitHubUser();
    const existingLink = getLinkedGitHubRepo(projectKey);
    const matchesUser =
      existingLink && storedUser
        ? existingLink.owner.toLowerCase() === storedUser.login.toLowerCase()
        : Boolean(existingLink);
    setTokenInput(getStoredGitHubToken());
    setUser(storedUser);
    setAuthMode(getStoredGitHubAuthMode());
    setLinkedRepo(matchesUser ? existingLink : null);
    setRepoName(
      matchesUser && existingLink
        ? existingLink.repoName
        : autoSuggestRepoName(graph.brandEn || graph.blueprintId)
    );
    setIsPrivate(matchesUser && existingLink ? existingLink.isPrivate : false);
    setCommitMessage(
      matchesUser && existingLink
        ? labels.defaultUpdateCommitMsg
        : labels.defaultInitialCommitMsg
    );
    setError(null);
    setResult(null);
    setProgressText('');
    void getGitHubOAuthConfig().then((cfg) => {
      setOauthConfigured(cfg.configured);
      if (!cfg.configured) setShowPatFallback(true);
    });
    void checkGitHubOAuthSession().then((profile) => {
      if (profile) {
        setUser(profile);
        setAuthMode('oauth-session');
      }
    });
  }, [open, projectKey, graph.blueprintId, graph.brandEn, labels.defaultInitialCommitMsg, labels.defaultUpdateCommitMsg]);

  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      const data = event.data as { type?: string; provider?: string; error?: string } | null;
      if (!data || data.provider !== 'github') return;
      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        stopPopupPoll();
        popupRef.current = null;
        setOauthBusy(false);
        setError(null);
        void checkGitHubOAuthSession().then((profile) => {
          if (profile) {
            setUser(profile);
            setAuthMode('oauth-session');
          }
        });
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        stopPopupPoll();
        popupRef.current = null;
        setOauthBusy(false);
        setError(data.error || 'GitHub OAuth sign-in failed.');
      }
    };
    const onSync = () => {
      const nextUser = getStoredGitHubUser();
      setUser(nextUser);
      setAuthMode(getStoredGitHubAuthMode());
      setTokenInput(getStoredGitHubToken());
      setLinkedRepo(getLinkedGitHubRepo(projectKey));
    };
    window.addEventListener('message', onMessage);
    window.addEventListener(GITHUB_AUTH_CHANGE_EVENT, onSync);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener(GITHUB_AUTH_CHANGE_EVENT, onSync);
      stopPopupPoll();
    };
  }, [open, projectKey]);

  const currentProjectFiles = useMemo(() => {
    if (!open) return {} as Record<string, string | Uint8Array>;
    return buildCloudflarePwaProjectFiles(vfs, graph);
  }, [open, vfs, graph]);

  const diffStatus = useMemo(() => {
    if (!open || !user) {
      return { isSameLinkedRepo: false, changedPaths: [] as string[], allPaths: [] as string[] };
    }
    return getChangedRepoFilePaths(projectKey, repoName, user.login, currentProjectFiles);
  }, [open, user, projectKey, repoName, currentProjectFiles]);

  if (!open) return null;

  const isFollowUpMode = Boolean(
    user && linkedRepo && sanitizeRepoName(repoName) === linkedRepo.repoName && linkedRepo.owner.toLowerCase() === user.login.toLowerCase()
  );

  const handleGitHubOAuth = async () => {
    setOauthBusy(true);
    setError(null);
    const authRes = await requestGitHubAuthorizeUrl();
    if (!authRes.ok || !authRes.url) {
      setOauthBusy(false);
      setOauthConfigured(false);
      setShowPatFallback(true);
      setError(authRes.error || 'GitHub OAuth is not configured yet. Use a Personal Access Token below.');
      return;
    }

    const popup = window.open(authRes.url, 'github_oauth_popup', 'width=600,height=720');
    if (!popup) {
      setOauthBusy(false);
      setError('Popup was blocked by your browser. Please allow popups for this site and click Connect GitHub again.');
      return;
    }

    popupRef.current = popup;
    stopPopupPoll();
    pollRef.current = window.setInterval(async () => {
      if (!popup.closed) return;
      stopPopupPoll();
      popupRef.current = null;
      setOauthBusy(false);
      const profile = await checkGitHubOAuthSession();
      if (profile) {
        setUser(profile);
        setAuthMode('oauth-session');
      }
    }, 500);
  };

  const handleConnectPat = async () => {
    setBusy(true);
    setError(null);
    try {
      const profile = await verifyGitHubToken(tokenInput);
      setUser(profile);
      setAuthMode('token');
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
    setAuthMode(null);
    setResult(null);
    setError(null);
  };

  const handlePushRepo = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await createAndSyncGitHubRepo({
        token: authMode === 'token' ? tokenInput : undefined,
        useOAuthSession: authMode === 'oauth-session',
        ownerHint: user?.login,
        projectKey,
        repoName,
        description: `${graph.brandEn} — Built with Endlock Studio (Cloudflare Pages + Mobile PWA ready)`,
        isPrivate,
        commitMessage:
          commitMessage.trim() ||
          (isFollowUpMode ? labels.defaultUpdateCommitMsg : labels.defaultInitialCommitMsg),
        onlyChangedFiles: isFollowUpMode,
        files: currentProjectFiles,
        onProgress: (label, done, total) => setProgressText(`${label} (${done}/${total})`),
      });
      setResult(res);
      setLinkedRepo(getLinkedGitHubRepo(projectKey));
      setCommitMessage(labels.defaultUpdateCommitMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'GitHub push failed.');
    } finally {
      setBusy(false);
    }
  };

  const canPush = Boolean(user && (authMode === 'oauth-session' || tokenInput.trim().length > 0));
  const activeRepoUrl =
    (result && isSafeGitHubHtmlUrl(result.htmlUrl) ? result.htmlUrl : null) ||
    (isFollowUpMode && linkedRepo && isSafeGitHubHtmlUrl(linkedRepo.htmlUrl) ? linkedRepo.htmlUrl : null);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-gh-title"
      dir={layout.dir}
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-gradient-to-br from-[#2563EB]/40 via-[#4F46E5]/25 to-[#7C3AED]/40 p-[1px] shadow-[0_24px_64px_rgba(15,23,42,0.2)]">
        <div className="rounded-[15px] bg-[#FFFFFF] p-6 text-start text-[#0F172A]">
          <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F172A] to-[#334155] text-white">
                <GitBranch size={16} />
              </span>
              <div>
                <h2 id="studio-gh-title" className="text-base font-bold text-[#0F172A]">
                  {labels.modalTitle}
                </h2>
                <p className="text-xs text-slate-500">
                  {labels.modalSubtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={labels.closeBtn}
              className="rounded-full p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#2563EB]/20 bg-[#EFF6FF]/60 px-3 py-2 text-[11px] font-medium text-[#1E3A8A]">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#2563EB]" />
            <span>{labels.userOwnedNotice}</span>
          </div>

          <div className="mt-4 space-y-4">
            {user ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="flex min-w-0 items-center gap-2.5 text-xs">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.login}
                      className="h-9 w-9 shrink-0 rounded-full border border-white object-cover shadow-sm"
                    />
                  ) : (
                    <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-bold text-[#0F172A]">@{user.login}</div>
                    <div className="text-[11px] text-emerald-800">
                      {authMode === 'oauth-session' ? labels.connectedOAuthNote : labels.connectedPatNote}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-rose-300 hover:text-rose-600"
                >
                  <Unplug size={12} />
                  <span>{labels.disconnectBtn}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={oauthBusy}
                  onClick={() => void handleGitHubOAuth()}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {oauthBusy ? <Loader2 size={14} className="animate-spin" /> : <GitBranch size={14} />}
                  <span>{oauthBusy ? labels.waitingGitHub : labels.connectOAuthBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPatFallback((v) => !v)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 hover:text-[#2563EB]"
                >
                  <span>
                    {oauthConfigured
                      ? labels.orUsePat
                      : `${labels.orUsePat}`}
                  </span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${showPatFallback ? 'rotate-180' : ''}`}
                  />
                </button>

                {showPatFallback && (
                  <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <label htmlFor="studio-gh-pat" className="block text-[11px] font-semibold text-[#0F172A]">
                      {labels.patLabel}
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="studio-gh-pat"
                        type="password"
                        value={tokenInput}
                        onChange={(e) => setTokenInput(e.target.value)}
                        placeholder="ghp_... or github_pat_..."
                        autoComplete="off"
                        className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busy || !tokenInput.trim()}
                        onClick={() => void handleConnectPat()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#2563EB]/30 bg-[#2563EB]/10 px-3.5 py-2 text-xs font-bold text-[#1D4ED8] hover:bg-[#2563EB]/15 disabled:opacity-45"
                      >
                        <KeyRound size={13} />
                        <span>{labels.verifyTokenBtn}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* User-Owned Repo Name, Follow-Up Status & Public / Private Selector */}
            <div className="space-y-2.5 border-t border-[#E2E8F0] pt-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="studio-gh-repo" className="block text-xs font-semibold text-[#0F172A]">
                    {labels.repoNameLabel}
                  </label>
                  {user && (
                    <span className="truncate font-mono text-[11px] text-slate-500">
                      {user.login}/{sanitizeRepoName(repoName)}
                    </span>
                  )}
                </div>
                <input
                  id="studio-gh-repo"
                  type="text"
                  value={repoName}
                  placeholder={labels.repoNamePlaceholder}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setRepoName(nextVal);
                    const matches = Boolean(
                      linkedRepo && sanitizeRepoName(nextVal) === linkedRepo.repoName
                    );
                    setCommitMessage(
                      matches ? labels.defaultUpdateCommitMsg : labels.defaultInitialCommitMsg
                    );
                  }}
                  className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>

              {isFollowUpMode && (
                <div className="space-y-2 rounded-xl border border-[#2563EB]/20 bg-[#F8FAFC] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#1E40AF]">{labels.followUpHint}</span>
                    {diffStatus.changedPaths.length > 0 ? (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                        {labels.changedFilesBadge.replace('{count}', String(diffStatus.changedPaths.length))}
                      </span>
                    ) : (
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                        {labels.upToDateNote}
                      </span>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="studio-gh-commit-msg"
                      className="flex items-center gap-1 text-[11px] font-semibold text-slate-700"
                    >
                      <GitCommit size={12} className="text-[#2563EB]" />
                      <span>{labels.commitMessageLabel}</span>
                    </label>
                    <input
                      id="studio-gh-commit-msg"
                      type="text"
                      value={commitMessage}
                      onChange={(e) => setCommitMessage(e.target.value)}
                      placeholder={labels.defaultUpdateCommitMsg}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {!isFollowUpMode && (
                <p className="text-[11px] leading-relaxed text-slate-500">
                  {labels.initialPushHint}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsPrivate(false)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    !isPrivate
                      ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#1D4ED8]'
                      : 'border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Globe size={13} />
                  <span>{labels.publicLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrivate(true)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    isPrivate
                      ? 'border-[#7C3AED] bg-[#7C3AED]/10 text-[#6D28D9]'
                      : 'border-[#E2E8F0] bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Lock size={13} />
                  <span>{labels.privateLabel}</span>
                </button>
              </div>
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

            {result && isSafeGitHubHtmlUrl(result.htmlUrl) && (
              <div className="space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-emerald-950">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                  <span>
                    {(result.createdNewRepo ? labels.pushedSuccessInitial : labels.pushedSuccessUpdate)
                      .replace('{owner}', result.owner)
                      .replace('{repo}', result.repoName)
                      .replace('{count}', String(result.pushedFiles))
                      .replace('{branch}', result.branch)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-800">
                  <span>{result.commitMessage}</span>
                  {result.commitSha && (
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                      {result.commitSha.slice(0, 7)}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-600">{result.cloudflareHint}</div>
                <a
                  href={result.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                >
                  <span>{labels.openRepoLink} ↗</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
              <div>
                {!result && activeRepoUrl && (
                  <a
                    href={activeRepoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-bold text-[#0F172A] transition hover:border-[#2563EB]/40 hover:text-[#1D4ED8]"
                  >
                    <span>{labels.openRepoLink} ↗</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                >
                  {labels.closeBtn}
                </button>
                <button
                  type="button"
                  disabled={busy || !canPush}
                  onClick={() => void handlePushRepo()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-5 py-2 text-xs font-bold text-white shadow-[0_6px_16px_rgba(37,99,235,0.28)] transition hover:brightness-105 disabled:opacity-45"
                  style={accentColor !== '#2563EB' ? { backgroundColor: accentColor, color: onAccentText } : undefined}
                >
                  {busy ? <Loader2 size={13} className="animate-spin" /> : <GitBranch size={13} />}
                  <span>{isFollowUpMode ? labels.pushChangesBtn : labels.pushFirstBtn}</span>
                </button>
              </div>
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
