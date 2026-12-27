import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  GitBranch,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { CreationType, VirtualFiles } from '@/types';
import { maskApiKey, maskUserEmail, sanitizeClientErrorMessage } from '@/services/aiService';
import { buildSafeEnvExampleContent, getCreatorSecretKeyNames } from '@/utils/creatorSecrets';
function buildCleanHeaders(raw: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!v) continue;
    const clean = v.replace(/[^\x20-\x7E]/g, '').trim();
    if (clean) out[k] = clean;
  }
  return out;
}

interface GitHubSyncModalProps {
  open: boolean;
  onClose: () => void;
  virtualFiles: VirtualFiles;
  bundledHtml: string;
  projectTitle?: string;
  creationType?: CreationType;
}

interface VerifiedGitHubAccount {
  id: number;
  login: string;
  name: string;
  avatarUrl: string;
  email: string;
  maskedEmail: string;
  emailVerified: boolean;
}

interface GitHubEmailRecord {
  email?: unknown;
  primary?: unknown;
  verified?: unknown;
}

const GITHUB_PAT_LOCAL_KEY = 'endlock_github_pat';
const LEGACY_GITHUB_PAT_SESSION_KEY = 'endlock_github_pat_session';

function slugifyRepoName(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (cleaned || 'endlock-web-app').slice(0, 80);
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function encodeGitHubContentPath(filePath: string): string {
  return filePath
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');
}

function buildGeneratedReadme(
  repoName: string,
  title: string,
  fileNames: string[],
  creationType?: CreationType,
  secretKeyNames: string[] = []
): string {
  const kindLabel = creationType === 'game' ? 'HTML5 Game' : 'Web Application';
  const fileList = fileNames.map(name => `- \`${name}\``).join('\n');
  const envSection =
    secretKeyNames.length > 0
      ? `\n## Environment Variables\n\nConfigure these keys locally (copy \`.env.example\` — real values are never committed):\n\n\`\`\`env\n${secretKeyNames
          .map(k => `${k}=YOUR_SECRET_HERE`)
          .join('\n')}\n\`\`\`\n`
      : '';

  return `# ${title || repoName}

Generated with **Endlock AI Studio** (${kindLabel}).

## Project Files

${fileList}
${envSection}
## Run Locally

Open \`index.html\` directly in a browser or serve the directory with any static file server:

\`\`\`bash
npx serve .
\`\`\`
`;
}

function buildGitHubHeaders(pat: string): Record<string, string> {
  const cleanPat = String(pat || '').replace(/[^\x21-\x7E]/g, '');
  return buildCleanHeaders({
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${cleanPat}`,
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  });
}

async function fetchVerifiedGitHubAccount(
  pat: string,
  signal?: AbortSignal
): Promise<VerifiedGitHubAccount> {
  const headers = buildGitHubHeaders(pat);
  const userRes = await fetch('https://api.github.com/user', {
    method: 'GET',
    headers,
    signal,
  });
  const userJson = (await userRes.json().catch(() => ({}))) as {
    id?: unknown;
    login?: unknown;
    name?: unknown;
    avatar_url?: unknown;
    email?: unknown;
    message?: unknown;
  };
  if (!userRes.ok || typeof userJson.login !== 'string' || !userJson.login.trim()) {
    throw new Error(
      typeof userJson.message === 'string'
        ? userJson.message
        : `GitHub authentication failed (HTTP ${userRes.status}).`
    );
  }

  const login = userJson.login.trim();
  const numericId = typeof userJson.id === 'number' ? userJson.id : 0;
  const displayName =
    typeof userJson.name === 'string' && userJson.name.trim() ? userJson.name.trim() : login;
  const avatarUrl = typeof userJson.avatar_url === 'string' ? userJson.avatar_url.trim() : '';

  let selectedEmail = '';
  let emailVerified = false;

  try {
    const emailRes = await fetch('https://api.github.com/user/emails', {
      method: 'GET',
      headers,
      signal,
    });
    if (emailRes.ok) {
      const emailList = (await emailRes.json().catch(() => [])) as GitHubEmailRecord[];
      if (Array.isArray(emailList)) {
        const primaryVerified = emailList.find(
          e => e?.primary === true && e?.verified === true && typeof e?.email === 'string'
        );
        const anyVerified = emailList.find(
          e => e?.verified === true && typeof e?.email === 'string'
        );
        const anyEmail = emailList.find(e => typeof e?.email === 'string');
        const chosen = primaryVerified || anyVerified || anyEmail;
        if (chosen && typeof chosen.email === 'string') {
          selectedEmail = chosen.email.trim();
          emailVerified = Boolean(chosen.verified);
        }
      }
    }
  } catch {
    // Fallback below if /user/emails fails or lacks user:email scope
  }

  if (!selectedEmail && typeof userJson.email === 'string' && userJson.email.trim()) {
    selectedEmail = userJson.email.trim();
    emailVerified = true;
  }

  if (!selectedEmail) {
    selectedEmail = numericId
      ? `${numericId}+${login}@users.noreply.github.com`
      : `${login}@users.noreply.github.com`;
  }

  return {
    id: numericId,
    login,
    name: displayName,
    avatarUrl,
    email: selectedEmail,
    maskedEmail: maskUserEmail(selectedEmail) || '.........@github.com',
    emailVerified,
  };
}

export function GitHubSyncModal({
  open,
  onClose,
  virtualFiles,
  bundledHtml,
  projectTitle = '',
  creationType = 'app',
}: GitHubSyncModalProps) {
  const defaultRepo = useMemo(
    () => slugifyRepoName(projectTitle || 'endlock-project'),
    [projectTitle]
  );

  const [repoName, setRepoName] = useState(defaultRepo);
  const [commitMessage, setCommitMessage] = useState('Update project files from Endlock AI Studio');
  const [isPrivate, setIsPrivate] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [rememberToken, setRememberToken] = useState(false);
  const [verifyingToken, setVerifyingToken] = useState(false);
  const [verifiedAccount, setVerifiedAccount] = useState<VerifiedGitHubAccount | null>(null);
  const [verifyError, setVerifyError] = useState('');
  const [pushing, setPushing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [resultRepoUrl, setResultRepoUrl] = useState('');
  const verifyAbortRef = useRef<AbortController | null>(null);

  const verifyCurrentToken = useCallback(async (patRaw: string) => {
    const pat = patRaw.trim();
    if (verifyAbortRef.current) {
      verifyAbortRef.current.abort();
    }
    if (!pat) {
      setVerifiedAccount(null);
      setVerifyError('');
      setVerifyingToken(false);
      return null;
    }

    const controller = new AbortController();
    verifyAbortRef.current = controller;
    setVerifyingToken(true);
    setVerifyError('');

    try {
      const account = await fetchVerifiedGitHubAccount(pat, controller.signal);
      if (!controller.signal.aborted) {
        setVerifiedAccount(account);
      }
      return account;
    } catch (err) {
      if (controller.signal.aborted) return null;
      setVerifiedAccount(null);
      const rawMsg = err instanceof Error ? err.message : 'Could not verify GitHub token.';
      setVerifyError(sanitizeClientErrorMessage(rawMsg, 'Could not verify GitHub token.'));
      return null;
    } finally {
      if (!controller.signal.aborted) {
        setVerifyingToken(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!open) {
      verifyAbortRef.current?.abort();
      return;
    }
    setRepoName(slugifyRepoName(projectTitle || 'endlock-project'));
    setCommitMessage('Update project files from Endlock AI Studio');
    setErrorMsg('');
    setVerifyError('');
    setProgressText('');
    setResultRepoUrl('');
    try {
      sessionStorage.removeItem(LEGACY_GITHUB_PAT_SESSION_KEY);
      const savedToken = localStorage.getItem(GITHUB_PAT_LOCAL_KEY) || '';
      if (savedToken) {
        setTokenInput(savedToken);
        setRememberToken(true);
        void verifyCurrentToken(savedToken);
      } else {
        setRememberToken(false);
        setVerifiedAccount(null);
      }
    } catch {
      setRememberToken(false);
      setVerifiedAccount(null);
    }
  }, [open, projectTitle, verifyCurrentToken]);

  useEffect(() => {
    if (!open) return;
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      setVerifiedAccount(null);
      setVerifyError('');
      return;
    }
    if (trimmed.length < 12) return;
    const timer = window.setTimeout(() => {
      void verifyCurrentToken(trimmed);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [open, tokenInput, verifyCurrentToken]);

  const secretKeyNames = useMemo(() => (open ? getCreatorSecretKeyNames() : []), [open]);

  const hasBuiltProject = useMemo(() => {
    const hasVirtual = Object.values(virtualFiles).some(v => Boolean(v && v.trim()));
    return hasVirtual || Boolean(bundledHtml.trim());
  }, [virtualFiles, bundledHtml]);

  const filesToCommit = useMemo(() => {
    const baseFiles: Record<string, string> = {};
    if (!hasBuiltProject) return baseFiles;

    const keys = Object.keys(virtualFiles).filter(k => Boolean(virtualFiles[k]?.trim()));
    if (keys.length > 0) {
      for (const k of keys) {
        const cleanPath = k.replace(/^\/+/, '');
        // Never push raw .env files from generated files to GitHub
        if (/^\.env(?:\.local|\.production|\.development)?$/i.test(cleanPath)) {
          continue;
        }
        baseFiles[cleanPath] = virtualFiles[k];
      }
    } else if (bundledHtml.trim()) {
      baseFiles['index.html'] = bundledHtml;
    }

    if (secretKeyNames.length > 0) {
      baseFiles['.env.example'] = buildSafeEnvExampleContent(secretKeyNames);
    }

    const fileList = Object.keys(baseFiles);
    if (!baseFiles['README.md']) {
      baseFiles['README.md'] = buildGeneratedReadme(
        repoName,
        projectTitle || repoName,
        fileList,
        creationType,
        secretKeyNames
      );
    }
    return baseFiles;
  }, [
    hasBuiltProject,
    virtualFiles,
    bundledHtml,
    secretKeyNames,
    repoName,
    projectTitle,
    creationType,
  ]);

  if (!open) return null;

  const maskedPat = tokenInput.trim() ? maskApiKey(tokenInput.trim()) : '';

  const handlePushToGitHub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasBuiltProject) {
      setErrorMsg('Build an app or game first before adding changes to GitHub.');
      return;
    }

    const cleanRepo = slugifyRepoName(repoName);
    const pat = tokenInput.trim();
    const message = commitMessage.trim() || 'Add project files via Endlock AI Studio';

    if (!cleanRepo) {
      setErrorMsg('Please enter a valid GitHub repository name.');
      return;
    }
    if (!pat) {
      setErrorMsg('Please paste a GitHub Personal Access Token (repo + user:email scopes).');
      return;
    }
    const entries = Object.entries(filesToCommit);
    if (entries.length === 0) {
      setErrorMsg('Build an app or game first before adding changes to GitHub.');
      return;
    }

    try {
      sessionStorage.removeItem(LEGACY_GITHUB_PAT_SESSION_KEY);
      if (rememberToken) {
        localStorage.setItem(GITHUB_PAT_LOCAL_KEY, pat);
      } else {
        localStorage.removeItem(GITHUB_PAT_LOCAL_KEY);
      }
    } catch {
      // ignore localStorage error
    }

    setErrorMsg('');
    setResultRepoUrl('');
    setPushing(true);

    const ghHeaders = buildGitHubHeaders(pat);

    try {
      setProgressText('Verifying GitHub account & email…');
      const account = verifiedAccount || (await fetchVerifiedGitHubAccount(pat));
      setVerifiedAccount(account);
      const owner = account.login;
      const commitIdentity = {
        name: account.name || account.login,
        email: account.email,
      };

      setProgressText(`Checking repository ${owner}/${cleanRepo}…`);
      const repoLookup = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(cleanRepo)}`,
        { method: 'GET', headers: ghHeaders }
      );

      let defaultBranch = 'main';
      let repoHtmlUrl = `https://github.com/${owner}/${cleanRepo}`;

      if (repoLookup.status === 404) {
        setProgressText(`Creating repository ${cleanRepo}…`);
        const createRes = await fetch('https://api.github.com/user/repos', {
          method: 'POST',
          headers: ghHeaders,
          body: JSON.stringify({
            name: cleanRepo,
            description: `${projectTitle || cleanRepo} — built with Endlock AI Studio`,
            private: isPrivate,
            auto_init: false,
          }),
        });
        const createJson = (await createRes.json().catch(() => ({}))) as {
          default_branch?: string;
          html_url?: string;
          message?: string;
        };
        if (!createRes.ok) {
          throw new Error(
            createJson.message || `Could not create repository (HTTP ${createRes.status}).`
          );
        }
        defaultBranch = createJson.default_branch || 'main';
        repoHtmlUrl = createJson.html_url || repoHtmlUrl;
      } else if (repoLookup.ok) {
        const repoJson = (await repoLookup.json().catch(() => ({}))) as {
          default_branch?: string;
          html_url?: string;
        };
        defaultBranch = repoJson.default_branch || 'main';
        repoHtmlUrl = repoJson.html_url || repoHtmlUrl;
      } else {
        const errJson = (await repoLookup.json().catch(() => ({}))) as { message?: string };
        throw new Error(
          errJson.message || `Could not access repository (HTTP ${repoLookup.status}).`
        );
      }

      for (let idx = 0; idx < entries.length; idx++) {
        const [filePath, content] = entries[idx];
        setProgressText(`Committing ${filePath} (${idx + 1}/${entries.length})…`);
        const encodedPath = encodeGitHubContentPath(filePath);
        const contentsUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(cleanRepo)}/contents/${encodedPath}`;

        let existingSha: string | undefined;
        const headCheck = await fetch(`${contentsUrl}?ref=${encodeURIComponent(defaultBranch)}`, {
          method: 'GET',
          headers: ghHeaders,
        });
        if (headCheck.ok) {
          const existingJson = (await headCheck.json().catch(() => ({}))) as { sha?: string };
          if (typeof existingJson.sha === 'string') {
            existingSha = existingJson.sha;
          }
        }

        const putRes = await fetch(contentsUrl, {
          method: 'PUT',
          headers: ghHeaders,
          body: JSON.stringify({
            message,
            content: encodeUtf8Base64(content),
            branch: defaultBranch,
            author: commitIdentity,
            committer: commitIdentity,
            ...(existingSha ? { sha: existingSha } : {}),
          }),
        });

        if (!putRes.ok) {
          const putErr = (await putRes.json().catch(() => ({}))) as { message?: string };
          throw new Error(
            putErr.message || `Failed to commit ${filePath} (HTTP ${putRes.status}).`
          );
        }
      }

      setProgressText('');
      setResultRepoUrl(repoHtmlUrl);
    } catch (err) {
      setProgressText('');
      const rawMsg = err instanceof Error ? err.message : 'GitHub push failed. Please try again.';
      setErrorMsg(sanitizeClientErrorMessage(rawMsg, 'GitHub push failed. Please try again.'));
    } finally {
      setPushing(false);
    }
  };

  const handleClearSavedPat = () => {
    setTokenInput('');
    setRememberToken(false);
    setVerifiedAccount(null);
    setVerifyError('');
    try {
      localStorage.removeItem(GITHUB_PAT_LOCAL_KEY);
      sessionStorage.removeItem(LEGACY_GITHUB_PAT_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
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
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-md">
            <GitBranch size={18} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Add Changes to GitHub</h2>
            <p className="text-xs text-slate-500">
              Create or update a repository linked to your verified GitHub account &amp; email.
            </p>
          </div>
        </div>

        {!hasBuiltProject && !resultRepoUrl && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/85 px-3.5 py-2.5 text-xs font-medium text-amber-900">
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-amber-600" />
            <span>Build an app or game first before adding changes to GitHub.</span>
          </div>
        )}

        {resultRepoUrl ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 p-5 text-center">
            <CheckCircle2 size={30} className="mx-auto mb-2 text-emerald-600" />
            <h3 className="text-sm font-bold text-emerald-900">Changes pushed to GitHub!</h3>
            <p className="mt-1 text-xs text-emerald-800">
              Committed {Object.keys(filesToCommit).length} file(s) authored by{' '}
              <strong>@{verifiedAccount?.login}</strong> ({verifiedAccount?.maskedEmail}).
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <a
                href={resultRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-slate-800"
              >
                <span>Open Repository on GitHub</span>
                <ExternalLink size={13} />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handlePushToGitHub} className="space-y-3.5">
            {/* Repository Name + Visibility */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="gh-repo-name"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Repository Name
                </label>
                <input
                  id="gh-repo-name"
                  type="text"
                  value={repoName}
                  onChange={e => setRepoName(e.target.value)}
                  placeholder="my-endlock-app"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
              <div>
                <span className="mb-1 block text-xs font-semibold text-slate-700">Visibility</span>
                <button
                  type="button"
                  onClick={() => setIsPrivate(p => !p)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-white"
                >
                  {isPrivate ? <Lock size={12} /> : <Globe size={12} />}
                  <span>{isPrivate ? 'Private' : 'Public'}</span>
                </button>
              </div>
            </div>

            {/* Commit Message */}
            <div>
              <label
                htmlFor="gh-commit-msg"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Commit Message
              </label>
              <input
                id="gh-commit-msg"
                type="text"
                value={commitMessage}
                onChange={e => setCommitMessage(e.target.value)}
                placeholder="Initial commit from Endlock AI Studio"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            {/* GitHub PAT */}
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="gh-pat-input"
                  className="flex items-center gap-1 text-xs font-semibold text-slate-700"
                >
                  <KeyRound size={12} className="text-indigo-600" />
                  <span>GitHub Personal Access Token</span>
                </label>
                <a
                  href="https://github.com/settings/tokens/new?scopes=repo,user:email&description=Endlock+AI+Studio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                >
                  <span>Get Free GitHub Token (repo + user:email) →</span>
                </a>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    id="gh-pat-input"
                    type={showTokenInput ? 'text' : 'password'}
                    value={tokenInput}
                    onChange={e => {
                      setTokenInput(e.target.value);
                      setVerifiedAccount(null);
                      if (errorMsg) setErrorMsg('');
                      if (verifyError) setVerifyError('');
                    }}
                    placeholder="ghp_... or github_pat_..."
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-3 pr-16 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTokenInput(v => !v)}
                    title={showTokenInput ? 'Hide token' : 'Show token'}
                    aria-label={showTokenInput ? 'Hide token' : 'Show token'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showTokenInput ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void verifyCurrentToken(tokenInput)}
                  disabled={verifyingToken || !tokenInput.trim()}
                  className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-45"
                >
                  {verifyingToken ? <Loader2 size={13} className="animate-spin" /> : 'Verify'}
                </button>
              </div>

              {/* Verified GitHub Account Card */}
              {verifiedAccount && (
                <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/75 px-3 py-2">
                  {verifiedAccount.avatarUrl ? (
                    <img
                      src={verifiedAccount.avatarUrl}
                      alt={verifiedAccount.login}
                      className="h-8 w-8 shrink-0 rounded-full border border-emerald-300 object-cover"
                    />
                  ) : (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                      {verifiedAccount.login.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {verifiedAccount.name}
                      </p>
                      <span className="text-[11px] font-medium text-slate-500">
                        @{verifiedAccount.login}
                      </span>
                    </div>
                    <p className="truncate text-[11px] font-semibold text-emerald-800">
                      {verifiedAccount.maskedEmail}
                      {verifiedAccount.emailVerified
                        ? ' • Verified commit author'
                        : ' • Noreply commit fallback'}
                    </p>
                  </div>
                  <ShieldCheck size={16} className="shrink-0 text-emerald-600" />
                </div>
              )}

              {verifyError && (
                <p className="mt-1.5 text-[11px] font-medium text-red-600">{verifyError}</p>
              )}

              <div className="mt-2 flex items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600 select-none">
                  <input
                    type="checkbox"
                    checked={rememberToken}
                    onChange={e => {
                      const next = e.target.checked;
                      setRememberToken(next);
                      try {
                        if (!next) {
                          localStorage.removeItem(GITHUB_PAT_LOCAL_KEY);
                        } else if (tokenInput.trim()) {
                          localStorage.setItem(GITHUB_PAT_LOCAL_KEY, tokenInput.trim());
                        }
                      } catch {
                        // ignore storage errors
                      }
                    }}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-indigo-600"
                  />
                  <span>Remember token in this browser (localStorage only)</span>
                </label>
                {tokenInput && (
                  <button
                    type="button"
                    onClick={handleClearSavedPat}
                    className="text-[11px] font-semibold text-slate-500 hover:text-red-600 hover:underline"
                  >
                    Clear Token
                  </button>
                )}
              </div>
            </div>

            {/* Files preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <FileCode2 size={12} className="text-indigo-600" />
                <span>
                  Files to commit ({Object.keys(filesToCommit).length})
                </span>
              </p>
              {Object.keys(filesToCommit).length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  No project files yet — build an app or game first.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(filesToCommit).map(filePath => (
                    <span
                      key={filePath}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-medium text-slate-700"
                    >
                      {filePath}
                    </span>
                  ))}
                </div>
              )}
              {secretKeyNames.length > 0 && (
                <p className="mt-2 text-[10.5px] text-emerald-700">
                  {secretKeyNames.length} creator secret key(s) included as safe{' '}
                  <code className="font-mono">KEY=YOUR_SECRET_HERE</code> placeholders in{' '}
                  <code className="font-mono">.env.example</code> &amp;{' '}
                  <code className="font-mono">README.md</code>.
                </p>
              )}
            </div>

            {progressText && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-indigo-700">
                <Loader2 size={13} className="animate-spin" />
                <span>{progressText}</span>
              </p>
            )}

            {errorMsg && <p className="text-xs font-medium text-red-600">{errorMsg}</p>}

            <button
              type="submit"
              disabled={pushing || !hasBuiltProject}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-md transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {pushing ? <Loader2 size={14} className="animate-spin" /> : <GitBranch size={14} />}
              <span>{pushing ? 'Pushing to GitHub…' : 'Add Changes to GitHub'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
