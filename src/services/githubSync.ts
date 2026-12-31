/**
 * githubSync.ts — Endlock Studio
 * Official GitHub OAuth 2.0 Sign-In (server-side exchange via /api/github-exchange + /auth/callback)
 * + PAT fallback + 1-Click Repository Creation & Single-Commit Multi-File Push (Git Trees API)
 *
 * Zero frontend env vars (`process.env` / `import.meta.env` never referenced).
 */

import type { StudioLangCode } from './i18nEngine';

export const GITHUB_TOKEN_STORAGE_KEY = 'endlock_github_token';
const LEGACY_GITHUB_TOKEN_KEY = 'endlock_studio_github_token';
const GITHUB_USER_STORAGE_KEY = 'endlock_studio_github_user';
const GITHUB_AUTH_MODE_KEY = 'endlock_github_auth_mode';
const GITHUB_LINKED_REPOS_KEY = 'endlock_github_linked_repos_v1';
export const GITHUB_AUTH_CHANGE_EVENT = 'endlock:github-changed';

export type GitHubAuthMode = 'oauth-session' | 'token';

export interface GitHubUserProfile {
  login: string;
  name: string | null;
  avatarUrl: string;
}

export interface GitHubLinkedRepoState {
  projectKey: string;
  owner: string;
  repoName: string;
  htmlUrl: string;
  branch: string;
  isPrivate: boolean;
  lastCommitSha?: string;
  lastCommitMessage?: string;
  lastPushedAt: number;
  fileHashes: Record<string, string>;
}

export interface GitHubSyncResult {
  owner: string;
  repoName: string;
  htmlUrl: string;
  branch: string;
  commitSha?: string;
  commitMessage: string;
  pushedFiles: number;
  totalProjectFiles: number;
  createdNewRepo: boolean;
  isFollowUpUpdate: boolean;
  alreadyUpToDate?: boolean;
  usedSingleCommit: boolean;
  cloudflareHint: string;
}

export interface GitHubOAuthConfig {
  configured: boolean;
  callbackUrl?: string;
}

function notifyGitHubAuthChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event(GITHUB_AUTH_CHANGE_EVENT));
  } catch {
    // ignore
  }
}

export function getStoredGitHubToken(): string {
  try {
    const primary = localStorage.getItem(GITHUB_TOKEN_STORAGE_KEY);
    if (primary && primary.trim()) return primary.trim();
    const legacy = localStorage.getItem(LEGACY_GITHUB_TOKEN_KEY);
    if (legacy && legacy.trim()) {
      localStorage.setItem(GITHUB_TOKEN_STORAGE_KEY, legacy.trim());
      return legacy.trim();
    }
    return '';
  } catch {
    return '';
  }
}

export function setStoredGitHubToken(token: string): void {
  try {
    const clean = token.trim();
    if (!clean) {
      localStorage.removeItem(GITHUB_TOKEN_STORAGE_KEY);
      localStorage.removeItem(LEGACY_GITHUB_TOKEN_KEY);
    } else {
      localStorage.setItem(GITHUB_TOKEN_STORAGE_KEY, clean);
      localStorage.setItem(GITHUB_AUTH_MODE_KEY, 'token');
    }
  } catch {
    // ignore storage errors
  }
  notifyGitHubAuthChanged();
}

export function getStoredGitHubAuthMode(): GitHubAuthMode | null {
  try {
    const mode = localStorage.getItem(GITHUB_AUTH_MODE_KEY);
    if (mode === 'oauth-session' || mode === 'token') return mode;
    if (getStoredGitHubToken()) return 'token';
    return null;
  } catch {
    return null;
  }
}

export function saveStoredGitHubUser(profile: GitHubUserProfile, mode: GitHubAuthMode): void {
  try {
    localStorage.setItem(GITHUB_USER_STORAGE_KEY, JSON.stringify(profile));
    localStorage.setItem(GITHUB_AUTH_MODE_KEY, mode);
  } catch {
    // ignore storage errors
  }
  notifyGitHubAuthChanged();
}

export function getStoredGitHubUser(): GitHubUserProfile | null {
  try {
    const raw = localStorage.getItem(GITHUB_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GitHubUserProfile>;
    if (parsed && typeof parsed.login === 'string' && parsed.login.length > 0) {
      return {
        login: parsed.login,
        name: typeof parsed.name === 'string' ? parsed.name : null,
        avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl : '',
      };
    }
  } catch {
    // ignore parse errors
  }
  return null;
}

export function clearStoredGitHubConnection(): void {
  try {
    localStorage.removeItem(GITHUB_TOKEN_STORAGE_KEY);
    localStorage.removeItem(LEGACY_GITHUB_TOKEN_KEY);
    localStorage.removeItem(GITHUB_USER_STORAGE_KEY);
    localStorage.removeItem(GITHUB_AUTH_MODE_KEY);
  } catch {
    // ignore storage errors
  }
  void fetch('/api/github-exchange', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'logout' }),
  }).catch(() => {});
  notifyGitHubAuthChanged();
}

export function hashRepoContent(content: string | Uint8Array): string {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return `${bytes.length}:${(h >>> 0).toString(16)}`;
}

export function buildFileHashMap(files: Record<string, string | Uint8Array>): Record<string, string> {
  const map: Record<string, string> = {};
  for (const [path, content] of Object.entries(files)) {
    if (!isSafeRepoFilePath(path)) continue;
    map[path] = hashRepoContent(content);
  }
  return map;
}

function readLinkedReposMap(): Record<string, GitHubLinkedRepoState> {
  try {
    const raw = localStorage.getItem(GITHUB_LINKED_REPOS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, GitHubLinkedRepoState>)
      : {};
  } catch {
    return {};
  }
}

export function getLinkedGitHubRepo(projectKey: string): GitHubLinkedRepoState | null {
  if (!projectKey) return null;
  const map = readLinkedReposMap();
  const entry = map[projectKey];
  if (!entry || !entry.repoName || !entry.owner) return null;
  return entry;
}

export function saveLinkedGitHubRepo(state: GitHubLinkedRepoState): void {
  try {
    const map = readLinkedReposMap();
    map[state.projectKey] = state;
    const keys = Object.keys(map);
    if (keys.length > 30) {
      keys
        .sort((a, b) => (map[a]?.lastPushedAt || 0) - (map[b]?.lastPushedAt || 0))
        .slice(0, keys.length - 30)
        .forEach((k) => delete map[k]);
    }
    localStorage.setItem(GITHUB_LINKED_REPOS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
  notifyGitHubAuthChanged();
}

export function getChangedRepoFilePaths(
  projectKey: string,
  repoName: string,
  owner: string,
  files: Record<string, string | Uint8Array>
): { isSameLinkedRepo: boolean; changedPaths: string[]; allPaths: string[] } {
  const allPaths = Object.keys(files).filter((p) => isSafeRepoFilePath(p));
  const linked = getLinkedGitHubRepo(projectKey);
  const safeRepo = sanitizeRepoName(repoName);
  if (
    !linked ||
    linked.repoName !== safeRepo ||
    (owner && linked.owner.toLowerCase() !== owner.toLowerCase())
  ) {
    return { isSameLinkedRepo: false, changedPaths: allPaths, allPaths };
  }
  const changedPaths = allPaths.filter((p) => linked.fileHashes?.[p] !== hashRepoContent(files[p]));
  return { isSameLinkedRepo: true, changedPaths, allPaths };
}

export function sanitizeRepoName(raw: string): string {
  const cleaned = String(raw || 'my-endlock-app')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/\.{2,}/g, '-')
    .slice(0, 64);
  return cleaned || 'my-endlock-app';
}

export function autoSuggestRepoName(appTitle: string): string {
  const raw = String(appTitle || '').trim();
  if (!raw || /^endlock/i.test(raw)) return 'my-endlock-app';
  const slug = sanitizeRepoName(raw);
  return slug || 'my-endlock-app';
}

export function isSafeRepoFilePath(filePath: string): boolean {
  if (!filePath || typeof filePath !== 'string') return false;
  if (filePath.startsWith('/') || filePath.includes('\\') || filePath.includes('\0')) return false;
  const parts = filePath.split('/');
  return parts.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
}

export function isSafeGitHubHtmlUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.hostname === 'github.com';
  } catch {
    return false;
  }
}

function encodeBase64Utf8(content: string | Uint8Array): string {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function githubFetch(path: string, token: string, init?: RequestInit): Promise<Response> {
  return fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });
}

export async function getGitHubOAuthConfig(): Promise<GitHubOAuthConfig> {
  try {
    const res = await fetch('/api/github-exchange?action=config', { credentials: 'include' });
    if (!res.ok) return { configured: false };
    const data = (await res.json()) as { configured?: boolean; callbackUrl?: string };
    return {
      configured: Boolean(data.configured),
      callbackUrl: typeof data.callbackUrl === 'string' ? data.callbackUrl : undefined,
    };
  } catch {
    return { configured: false };
  }
}

export async function checkGitHubOAuthSession(): Promise<GitHubUserProfile | null> {
  try {
    const res = await fetch('/api/github-exchange?action=session', { credentials: 'include' });
    if (!res.ok) return null;
    const data = (await res.json()) as { connected?: boolean; user?: GitHubUserProfile };
    if (data.connected && data.user && data.user.login) {
      saveStoredGitHubUser(data.user, 'oauth-session');
      return data.user;
    }
  } catch {
    // ignore offline/static preview
  }
  return null;
}

export async function requestGitHubAuthorizeUrl(): Promise<{
  ok: boolean;
  url?: string;
  configured?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch('/api/github-exchange?action=authorize', { credentials: 'include' });
    const data = (await res.json().catch(() => ({}))) as {
      configured?: boolean;
      url?: string;
      error?: string;
    };
    if (!res.ok || !data.url) {
      return {
        ok: false,
        configured: data.configured ?? false,
        error:
          data.error ||
          'GitHub OAuth app keys are not configured yet. Connect with a Personal Access Token below.',
      };
    }
    return { ok: true, url: data.url, configured: true };
  } catch {
    return {
      ok: false,
      configured: false,
      error: 'Unable to reach /api/github-exchange. Use a Personal Access Token below.',
    };
  }
}

export async function exchangeGitHubCodeFromUrl(): Promise<{
  connected: boolean;
  user: GitHubUserProfile | null;
  error: string | null;
}> {
  if (typeof window === 'undefined') return { connected: false, user: null, error: null };
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const ghFlag = params.get('github_oauth') || params.get('provider');
  // Only handle direct URL callback when tagged for GitHub or when OpenRouter isn't claiming ?code=
  if (!code || (ghFlag !== 'github' && params.get('state')?.length !== 48)) {
    return { connected: Boolean(getStoredGitHubUser()), user: getStoredGitHubUser(), error: null };
  }

  try {
    const cleaned = new URL(window.location.href);
    cleaned.searchParams.delete('code');
    cleaned.searchParams.delete('state');
    cleaned.searchParams.delete('github_oauth');
    window.history.replaceState({}, document.title, cleaned.toString());
  } catch {
    // ignore URL cleanup error
  }

  try {
    const res = await fetch('/api/github-exchange', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'exchange',
        code,
        redirect_uri: `${window.location.origin}${window.location.pathname}`,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      user?: GitHubUserProfile;
      error?: string;
    };
    if (!res.ok || !data.access_token) {
      return {
        connected: false,
        user: null,
        error: data.error || 'GitHub OAuth token exchange failed.',
      };
    }
    setStoredGitHubToken(data.access_token);
    const profile = data.user || (await verifyGitHubToken(data.access_token));
    saveStoredGitHubUser(profile, 'token');
    return { connected: true, user: profile, error: null };
  } catch {
    return { connected: false, user: null, error: 'Network error exchanging GitHub OAuth code.' };
  }
}

export async function verifyGitHubToken(token: string): Promise<GitHubUserProfile> {
  const clean = token.trim();
  if (!clean) throw new Error('Please enter a GitHub Personal Access Token.');

  const res = await githubFetch('/user', clean);
  if (!res.ok) {
    throw new Error(
      res.status === 401
        ? 'Invalid or expired GitHub token (401).'
        : `GitHub verification failed (${res.status}).`
    );
  }
  const data = (await res.json()) as { login?: string; name?: string | null; avatar_url?: string };
  if (!data.login) throw new Error('GitHub returned an invalid user profile.');

  const profile: GitHubUserProfile = {
    login: data.login,
    name: data.name ?? null,
    avatarUrl: data.avatar_url || '',
  };
  try {
    localStorage.setItem(GITHUB_TOKEN_STORAGE_KEY, clean);
    localStorage.setItem(GITHUB_USER_STORAGE_KEY, JSON.stringify(profile));
    localStorage.setItem(GITHUB_AUTH_MODE_KEY, 'token');
  } catch {
    // ignore storage quota errors
  }
  notifyGitHubAuthChanged();
  return profile;
}

export async function createAndSyncGitHubRepo(params: {
  token?: string;
  useOAuthSession?: boolean;
  ownerHint?: string;
  projectKey?: string;
  repoName: string;
  description: string;
  isPrivate?: boolean;
  commitMessage?: string;
  onlyChangedFiles?: boolean;
  files: Record<string, string | Uint8Array>;
  onProgress?: (label: string, done: number, total: number) => void;
}): Promise<GitHubSyncResult> {
  const safeRepo = sanitizeRepoName(params.repoName);
  const allEntries = Object.entries(params.files).filter(([p]) => isSafeRepoFilePath(p));
  if (allEntries.length === 0) throw new Error('No valid files to push.');

  const allFileHashes = buildFileHashMap(params.files);
  const existingLinked = params.projectKey ? getLinkedGitHubRepo(params.projectKey) : null;
  const sameRepoAsLinked = Boolean(
    existingLinked &&
      existingLinked.repoName === safeRepo &&
      (!params.ownerHint || existingLinked.owner.toLowerCase() === params.ownerHint.toLowerCase())
  );

  let entries = allEntries;
  if (params.onlyChangedFiles !== false && sameRepoAsLinked && existingLinked) {
    const diffEntries = allEntries.filter(
      ([filePath]) => existingLinked.fileHashes?.[filePath] !== allFileHashes[filePath]
    );
    if (diffEntries.length > 0) {
      entries = diffEntries;
    }
  }

  const resolvedCommitMessage =
    String(params.commitMessage || '').trim().slice(0, 140) ||
    (sameRepoAsLinked ? 'Update app via Endlock Studio' : 'Initial app commit via Endlock Studio');

  // Path A: Server-side push using HttpOnly OAuth session cookie (keeps token off browser JS)
  if (params.useOAuthSession && !params.token?.trim()) {
    params.onProgress?.(`Preparing single commit (${entries.length} files)...`, 1, entries.length);
    const encodedMap: Record<string, { content: string; isBase64?: boolean }> = {};
    for (const [filePath, content] of entries) {
      if (typeof content === 'string') {
        encodedMap[filePath] = { content, isBase64: false };
      } else {
        encodedMap[filePath] = { content: encodeBase64Utf8(content), isBase64: true };
      }
    }
    const res = await fetch('/api/github-exchange', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'push',
        repoName: safeRepo,
        description: params.description,
        isPrivate: Boolean(params.isPrivate),
        commitMessage: resolvedCommitMessage,
        files: encodedMap,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      owner?: string;
      repoName?: string;
      htmlUrl?: string;
      branch?: string;
      commitSha?: string;
      pushedFiles?: number;
      createdNewRepo?: boolean;
    };
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `GitHub push failed (${res.status}).`);
    }
    params.onProgress?.('Push complete', data.pushedFiles || entries.length, entries.length);
    const resolvedOwner = data.owner || params.ownerHint || '';
    const resolvedRepoName = data.repoName || safeRepo;
    const resolvedBranch = data.branch || 'main';
    const safeUrl = data.htmlUrl && isSafeGitHubHtmlUrl(data.htmlUrl)
      ? data.htmlUrl
      : `https://github.com/${encodeURIComponent(resolvedOwner)}/${encodeURIComponent(resolvedRepoName)}`;
    if (params.projectKey && resolvedOwner) {
      saveLinkedGitHubRepo({
        projectKey: params.projectKey,
        owner: resolvedOwner,
        repoName: resolvedRepoName,
        htmlUrl: safeUrl,
        branch: resolvedBranch,
        isPrivate: Boolean(params.isPrivate),
        lastCommitSha: data.commitSha,
        lastCommitMessage: resolvedCommitMessage,
        lastPushedAt: Date.now(),
        fileHashes: allFileHashes,
      });
    }
    return {
      owner: resolvedOwner,
      repoName: resolvedRepoName,
      htmlUrl: safeUrl,
      branch: resolvedBranch,
      commitSha: data.commitSha,
      commitMessage: resolvedCommitMessage,
      pushedFiles: data.pushedFiles || entries.length,
      totalProjectFiles: allEntries.length,
      createdNewRepo: Boolean(data.createdNewRepo),
      isFollowUpUpdate: !data.createdNewRepo,
      usedSingleCommit: true,
      cloudflareHint: 'Cloudflare Pages: Build command "npm run build" · Output directory "dist"',
    };
  }

  // Path B: Direct browser api.github.com push using stored `endlock_github_token`
  const token = (params.token || getStoredGitHubToken()).trim();
  if (!token) throw new Error('Connect your GitHub account first.');

  params.onProgress?.('Verifying GitHub account...', 0, entries.length);
  const ownerProfile = await verifyGitHubToken(token);
  const owner = ownerProfile.login;

  let createdNewRepo = false;
  let branch = 'main';
  let htmlUrl = `https://github.com/${owner}/${safeRepo}`;

  params.onProgress?.(`Preparing repo ${owner}/${safeRepo}...`, 0, entries.length);
  const createRes = await githubFetch('/user/repos', token, {
    method: 'POST',
    body: JSON.stringify({
      name: safeRepo,
      description: String(params.description || 'Built with Endlock Studio (Cloudflare Pages ready)').slice(0, 180),
      private: Boolean(params.isPrivate),
      auto_init: true,
    }),
  });

  if (createRes.ok) {
    const repoJson = (await createRes.json()) as { html_url?: string; default_branch?: string };
    createdNewRepo = true;
    if (repoJson.html_url && isSafeGitHubHtmlUrl(repoJson.html_url)) htmlUrl = repoJson.html_url;
    if (repoJson.default_branch) branch = repoJson.default_branch;
  } else if (createRes.status === 422) {
    const existingRes = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}`, token);
    if (!existingRes.ok) {
      throw new Error(`Repository "${safeRepo}" could not be accessed (${existingRes.status}).`);
    }
    const existingJson = (await existingRes.json()) as { html_url?: string; default_branch?: string };
    if (existingJson.html_url && isSafeGitHubHtmlUrl(existingJson.html_url)) htmlUrl = existingJson.html_url;
    if (existingJson.default_branch) branch = existingJson.default_branch;
  } else {
    throw new Error(`Failed to create GitHub repository (${createRes.status}). Check repo token scope.`);
  }

  const repoBase = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}`;

  // Attempt 1-Commit Multi-File Push via Git Trees & Commits API
  try {
    const refRes = await githubFetch(`${repoBase}/git/ref/heads/${encodeURIComponent(branch)}`, token);
    if (refRes.ok) {
      const refJson = (await refRes.json()) as { object?: { sha?: string } };
      const baseCommitSha = refJson.object?.sha;
      if (baseCommitSha) {
        const commitRes = await githubFetch(`${repoBase}/git/commits/${baseCommitSha}`, token);
        const commitJson = commitRes.ok
          ? ((await commitRes.json()) as { tree?: { sha?: string } })
          : null;
        const baseTreeSha = commitJson?.tree?.sha;

        if (baseTreeSha) {
          const treeItems: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];
          let uploaded = 0;
          const batchSize = 4;
          for (let i = 0; i < entries.length; i += batchSize) {
            const batch = entries.slice(i, i + batchSize);
            const results = await Promise.all(
              batch.map(async ([filePath, content]) => {
                const isBinary = typeof content !== 'string';
                const blobRes = await githubFetch(`${repoBase}/git/blobs`, token, {
                  method: 'POST',
                  body: JSON.stringify({
                    content: isBinary ? encodeBase64Utf8(content) : content,
                    encoding: isBinary ? 'base64' : 'utf-8',
                  }),
                });
                if (!blobRes.ok) throw new Error(`Blob upload failed for ${filePath}`);
                const blobJson = (await blobRes.json()) as { sha?: string };
                if (!blobJson.sha) throw new Error(`Missing blob sha for ${filePath}`);
                return { path: filePath, mode: '100644' as const, type: 'blob' as const, sha: blobJson.sha };
              })
            );
            treeItems.push(...results);
            uploaded += results.length;
            params.onProgress?.(`Uploading files to commit tree...`, uploaded, entries.length);
          }

          params.onProgress?.('Creating single commit...', entries.length, entries.length);
          const newTreeRes = await githubFetch(`${repoBase}/git/trees`, token, {
            method: 'POST',
            body: JSON.stringify({ base_tree: baseTreeSha, tree: treeItems }),
          });
          if (!newTreeRes.ok) throw new Error('Tree creation failed');
          const newTreeJson = (await newTreeRes.json()) as { sha?: string };
          if (!newTreeJson.sha) throw new Error('Missing tree sha');

          const effectiveCommitMsg =
            String(params.commitMessage || '').trim().slice(0, 140) ||
            (createdNewRepo ? 'Initial app commit via Endlock Studio' : 'Update app via Endlock Studio');

          const newCommitRes = await githubFetch(`${repoBase}/git/commits`, token, {
            method: 'POST',
            body: JSON.stringify({
              message: effectiveCommitMsg,
              tree: newTreeJson.sha,
              parents: [baseCommitSha],
            }),
          });
          if (!newCommitRes.ok) throw new Error('Commit creation failed');
          const newCommitJson = (await newCommitRes.json()) as { sha?: string };
          if (!newCommitJson.sha) throw new Error('Missing commit sha');

          const patchRefRes = await githubFetch(
            `${repoBase}/git/refs/heads/${encodeURIComponent(branch)}`,
            token,
            { method: 'PATCH', body: JSON.stringify({ sha: newCommitJson.sha }) }
          );
          if (patchRefRes.ok) {
            params.onProgress?.('Push complete', treeItems.length, entries.length);
            if (params.projectKey) {
              saveLinkedGitHubRepo({
                projectKey: params.projectKey,
                owner,
                repoName: safeRepo,
                htmlUrl,
                branch,
                isPrivate: Boolean(params.isPrivate),
                lastCommitSha: newCommitJson.sha,
                lastCommitMessage: effectiveCommitMsg,
                lastPushedAt: Date.now(),
                fileHashes: allFileHashes,
              });
            }
            return {
              owner,
              repoName: safeRepo,
              htmlUrl,
              branch,
              commitSha: newCommitJson.sha,
              commitMessage: effectiveCommitMsg,
              pushedFiles: treeItems.length,
              totalProjectFiles: allEntries.length,
              createdNewRepo,
              isFollowUpUpdate: !createdNewRepo,
              usedSingleCommit: true,
              cloudflareHint: 'Cloudflare Pages: Build command "npm run build" · Output directory "dist"',
            };
          }
        }
      }
    }
  } catch {
    // Fall back to Contents API below for empty/newly initialized repos
  }

  // Fallback: PUT /repos/{owner}/{repo}/contents/{path}
  const effectiveFallbackMsg =
    String(params.commitMessage || '').trim().slice(0, 140) ||
    (createdNewRepo ? 'Initial app commit via Endlock Studio' : 'Update app via Endlock Studio');
  let pushedFiles = 0;
  let lastCommitSha: string | undefined;
  for (const [filePath, content] of entries) {
    params.onProgress?.(`Pushing ${filePath}...`, pushedFiles, entries.length);
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const apiPath = `${repoBase}/contents/${encodedPath}`;

    let existingSha: string | undefined;
    try {
      const checkRes = await githubFetch(`${apiPath}?ref=${encodeURIComponent(branch)}`, token);
      if (checkRes.ok) {
        const meta = (await checkRes.json()) as { sha?: string };
        if (meta && typeof meta.sha === 'string') existingSha = meta.sha;
      }
    } catch {
      // new file
    }

    const putRes = await githubFetch(apiPath, token, {
      method: 'PUT',
      body: JSON.stringify({
        message: `${effectiveFallbackMsg}: ${filePath}`.slice(0, 140),
        content: encodeBase64Utf8(content),
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });

    if (!putRes.ok) {
      throw new Error(`Failed to push ${filePath} (${putRes.status}).`);
    }
    const putJson = (await putRes.json().catch(() => ({}))) as { commit?: { sha?: string } };
    if (putJson.commit?.sha) lastCommitSha = putJson.commit.sha;
    pushedFiles += 1;
  }

  params.onProgress?.('Push complete', pushedFiles, entries.length);
  if (params.projectKey) {
    saveLinkedGitHubRepo({
      projectKey: params.projectKey,
      owner,
      repoName: safeRepo,
      htmlUrl,
      branch,
      isPrivate: Boolean(params.isPrivate),
      lastCommitSha,
      lastCommitMessage: effectiveFallbackMsg,
      lastPushedAt: Date.now(),
      fileHashes: allFileHashes,
    });
  }
  return {
    owner,
    repoName: safeRepo,
    htmlUrl,
    branch,
    commitSha: lastCommitSha,
    commitMessage: effectiveFallbackMsg,
    pushedFiles,
    totalProjectFiles: allEntries.length,
    createdNewRepo,
    isFollowUpUpdate: !createdNewRepo,
    usedSingleCommit: false,
    cloudflareHint: 'Cloudflare Pages: Build command "npm run build" · Output directory "dist"',
  };
}

export interface GitHubSyncLocaleLabels {
  headerConnectBtn: string;
  headerPushChangesBtn: string;
  modalTitle: string;
  modalSubtitle: string;
  userOwnedNotice: string;
  connectOAuthBtn: string;
  waitingGitHub: string;
  orUsePat: string;
  patLabel: string;
  verifyTokenBtn: string;
  connectedOAuthNote: string;
  connectedPatNote: string;
  disconnectBtn: string;
  repoNameLabel: string;
  repoNamePlaceholder: string;
  commitMessageLabel: string;
  defaultInitialCommitMsg: string;
  defaultUpdateCommitMsg: string;
  publicLabel: string;
  privateLabel: string;
  initialPushHint: string;
  followUpHint: string;
  changedFilesBadge: string;
  upToDateNote: string;
  pushFirstBtn: string;
  pushChangesBtn: string;
  pushedSuccessInitial: string;
  pushedSuccessUpdate: string;
  openRepoLink: string;
  closeBtn: string;
}

const GITHUB_LOCALE_LABELS: Record<StudioLangCode, GitHubSyncLocaleLabels> = {
  en: {
    headerConnectBtn: 'Push to GitHub',
    headerPushChangesBtn: 'Push Changes to GitHub',
    modalTitle: 'Push My App to GitHub',
    modalSubtitle: 'Save & push your generated project files and follow-up edits directly to your own GitHub repository.',
    userOwnedNotice: '100% yours — connect your own GitHub account and choose your own repository name.',
    connectOAuthBtn: 'Connect My GitHub Account (OAuth)',
    waitingGitHub: 'Waiting for GitHub...',
    orUsePat: 'Or connect with your GitHub Personal Access Token',
    patLabel: 'Your GitHub Personal Access Token (requires repo scope)',
    verifyTokenBtn: 'Connect',
    connectedOAuthNote: 'Connected to your GitHub account via OAuth',
    connectedPatNote: 'Connected to your GitHub account via Personal Access Token',
    disconnectBtn: 'Disconnect',
    repoNameLabel: 'Your GitHub Repository Name',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Commit Message',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Public',
    privateLabel: 'Private',
    initialPushHint: 'First push creates this repo on your GitHub and commits package.json, index.html, src/App.tsx, schema.sql & all components.',
    followUpHint: 'Repo linked — push your latest Endlock Studio edits as a clean update commit.',
    changedFilesBadge: '{count} edited file(s) ready to push',
    upToDateNote: 'All project files match your last GitHub push.',
    pushFirstBtn: 'Push to GitHub',
    pushChangesBtn: 'Push Changes to GitHub',
    pushedSuccessInitial: 'Created {owner}/{repo} & pushed {count} files ({branch})',
    pushedSuccessUpdate: 'Updated {count} file(s) in {owner}/{repo} ({branch})',
    openRepoLink: 'Open Repo on GitHub',
    closeBtn: 'Close',
  },
  ar: {
    headerConnectBtn: 'رفع إلى GitHub',
    headerPushChangesBtn: 'دفع التعديلات إلى GitHub',
    modalTitle: 'رفع تطبيقي إلى GitHub',
    modalSubtitle: 'احفظ وادفع ملفات مشروعك المولّدة وتعديلاتك اللاحقة مباشرةً إلى مستودعك الخاص على GitHub.',
    userOwnedNotice: 'مشروعك بالكامل لك — اربط حسابك الشخصي على GitHub واختر اسم المستودع الذي تريده.',
    connectOAuthBtn: 'ربط حسابي في GitHub (OAuth)',
    waitingGitHub: 'بانتظار موافقة GitHub...',
    orUsePat: 'أو الربط عبر Personal Access Token الخاص بك',
    patLabel: 'رمز Personal Access Token الخاص بك (بصلاحية repo)',
    verifyTokenBtn: 'ربط',
    connectedOAuthNote: 'متصل بحسابك في GitHub عبر OAuth',
    connectedPatNote: 'متصل بحسابك في GitHub عبر Token',
    disconnectBtn: 'فصل الحساب',
    repoNameLabel: 'اسم مستودعك على GitHub',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'رسالة الـ Commit',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'عام (Public)',
    privateLabel: 'خاص (Private)',
    initialPushHint: 'الرفع الأول ينشئ المستودع في حسابك ويرفع package.json و index.html و src/App.tsx و schema.sql وجميع المكونات.',
    followUpHint: 'المستودع مربوط — ادفع تعديلاتك الجديدة في Endlock Studio كـ Commit محدّث.',
    changedFilesBadge: '{count} ملفات معدّلة جاهزة للرفع',
    upToDateNote: 'جميع ملفات المشروع مطابقة لآخر رفع على GitHub.',
    pushFirstBtn: 'رفع إلى GitHub',
    pushChangesBtn: 'دفع التعديلات إلى GitHub',
    pushedSuccessInitial: 'تم إنشاء {owner}/{repo} ورفع {count} ملفات ({branch})',
    pushedSuccessUpdate: 'تم تحديث {count} ملفات في {owner}/{repo} ({branch})',
    openRepoLink: 'فتح المستودع على GitHub',
    closeBtn: 'إغلاق',
  },
  tr: {
    headerConnectBtn: 'GitHub’a Gönder',
    headerPushChangesBtn: 'Değişiklikleri GitHub’a Gönder',
    modalTitle: 'Uygulamamı GitHub’a Gönder',
    modalSubtitle: 'Oluşturduğunuz proje dosyalarını ve sonraki düzenlemelerinizi doğrudan kendi GitHub deponuza kaydedin.',
    userOwnedNotice: '%100 size ait — kendi GitHub hesabınızı bağlayın ve kendi depo adınızı girin.',
    connectOAuthBtn: 'GitHub Hesabımı Bağla (OAuth)',
    waitingGitHub: 'GitHub bekleniyor...',
    orUsePat: 'Veya GitHub Kişisel Erişim Jetonu (PAT) ile bağlanın',
    patLabel: 'GitHub Kişisel Erişim Jetonunuz (repo izni gerekli)',
    verifyTokenBtn: 'Bağla',
    connectedOAuthNote: 'Resmi GitHub OAuth ile hesabınıza bağlandı',
    connectedPatNote: 'Kişisel Erişim Jetonu ile hesabınıza bağlandı',
    disconnectBtn: 'Bağlantıyı Kes',
    repoNameLabel: 'GitHub Depo Adınız',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Commit Mesajı',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Herkese Açık',
    privateLabel: 'Özel',
    initialPushHint: 'İlk gönderim bu depoyu hesabınızda oluşturur ve package.json, index.html, src/App.tsx, schema.sql ile tüm bileşenleri yükler.',
    followUpHint: 'Depo bağlı — Endlock Studio düzenlemelerinizi yeni bir commit olarak gönderin.',
    changedFilesBadge: '{count} değişen dosya gönderilmeye hazır',
    upToDateNote: 'Tüm proje dosyaları son GitHub gönderiminizle eşleşiyor.',
    pushFirstBtn: 'GitHub’a Gönder',
    pushChangesBtn: 'Değişiklikleri GitHub’a Gönder',
    pushedSuccessInitial: '{owner}/{repo} oluşturuldu ve {count} dosya gönderildi ({branch})',
    pushedSuccessUpdate: '{owner}/{repo} içinde {count} dosya güncellendi ({branch})',
    openRepoLink: 'Depoyu GitHub’da Aç',
    closeBtn: 'Kapat',
  },
  fr: {
    headerConnectBtn: 'Envoyer sur GitHub',
    headerPushChangesBtn: 'Pousser les modifications',
    modalTitle: 'Envoyer mon app sur GitHub',
    modalSubtitle: 'Enregistrez et poussez vos fichiers générés et vos mises à jour directement dans votre propre dépôt GitHub.',
    userOwnedNotice: '100 % à vous — connectez votre compte GitHub et choisissez le nom de votre dépôt.',
    connectOAuthBtn: 'Connecter mon GitHub (OAuth)',
    waitingGitHub: 'En attente de GitHub...',
    orUsePat: 'Ou connecter avec votre jeton personnel GitHub',
    patLabel: 'Jeton d’accès personnel GitHub (portée repo requise)',
    verifyTokenBtn: 'Connecter',
    connectedOAuthNote: 'Connecté à votre compte GitHub via OAuth',
    connectedPatNote: 'Connecté via jeton personnel GitHub',
    disconnectBtn: 'Déconnecter',
    repoNameLabel: 'Nom de votre dépôt GitHub',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Message de commit',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Public',
    privateLabel: 'Privé',
    initialPushHint: 'Le premier envoi crée le dépôt sur votre GitHub et commit package.json, index.html, src/App.tsx, schema.sql et tous les composants.',
    followUpHint: 'Dépôt lié — poussez vos dernières modifications Endlock Studio en un nouveau commit.',
    changedFilesBadge: '{count} fichier(s) modifié(s) prêt(s)',
    upToDateNote: 'Tous les fichiers correspondent à votre dernier envoi GitHub.',
    pushFirstBtn: 'Envoyer sur GitHub',
    pushChangesBtn: 'Pousser les modifications sur GitHub',
    pushedSuccessInitial: '{owner}/{repo} créé et {count} fichiers envoyés ({branch})',
    pushedSuccessUpdate: '{count} fichier(s) mis à jour dans {owner}/{repo} ({branch})',
    openRepoLink: 'Ouvrir le dépôt sur GitHub',
    closeBtn: 'Fermer',
  },
  es: {
    headerConnectBtn: 'Subir a GitHub',
    headerPushChangesBtn: 'Subir cambios a GitHub',
    modalTitle: 'Subir mi app a GitHub',
    modalSubtitle: 'Guarda y sube los archivos generados y tus ediciones directamente a tu propio repositorio de GitHub.',
    userOwnedNotice: '100 % tuyo — conecta tu propia cuenta de GitHub y elige el nombre de tu repositorio.',
    connectOAuthBtn: 'Conectar mi GitHub (OAuth)',
    waitingGitHub: 'Esperando a GitHub...',
    orUsePat: 'O conecta con tu Token Personal de GitHub',
    patLabel: 'Tu Token de Acceso Personal (requiere permiso repo)',
    verifyTokenBtn: 'Conectar',
    connectedOAuthNote: 'Conectado a tu cuenta de GitHub vía OAuth',
    connectedPatNote: 'Conectado mediante Token Personal',
    disconnectBtn: 'Desconectar',
    repoNameLabel: 'Nombre de tu repositorio',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Mensaje del commit',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Público',
    privateLabel: 'Privado',
    initialPushHint: 'El primer envío crea el repo en tu GitHub y sube package.json, index.html, src/App.tsx, schema.sql y todos los componentes.',
    followUpHint: 'Repo vinculado — sube tus últimos cambios de Endlock Studio en un nuevo commit.',
    changedFilesBadge: '{count} archivo(s) editado(s) listos',
    upToDateNote: 'Todos los archivos coinciden con tu último envío a GitHub.',
    pushFirstBtn: 'Subir a GitHub',
    pushChangesBtn: 'Subir cambios a GitHub',
    pushedSuccessInitial: 'Creado {owner}/{repo} y subidos {count} archivos ({branch})',
    pushedSuccessUpdate: '{count} archivo(s) actualizado(s) en {owner}/{repo} ({branch})',
    openRepoLink: 'Abrir repo en GitHub',
    closeBtn: 'Cerrar',
  },
  de: {
    headerConnectBtn: 'Auf GitHub pushen',
    headerPushChangesBtn: 'Änderungen pushen',
    modalTitle: 'Meine App auf GitHub pushen',
    modalSubtitle: 'Speichere und pushe deine generierten Dateien und spätere Änderungen direkt in dein eigenes GitHub-Repository.',
    userOwnedNotice: '100 % deins — verbinde dein eigenes GitHub-Konto und wähle deinen eigenen Repo-Namen.',
    connectOAuthBtn: 'Mein GitHub verbinden (OAuth)',
    waitingGitHub: 'Warte auf GitHub...',
    orUsePat: 'Oder mit deinem GitHub Personal Access Token verbinden',
    patLabel: 'Dein Personal Access Token (benötigt repo-Berechtigung)',
    verifyTokenBtn: 'Verbinden',
    connectedOAuthNote: 'Per GitHub OAuth mit deinem Konto verbunden',
    connectedPatNote: 'Per Personal Access Token verbunden',
    disconnectBtn: 'Trennen',
    repoNameLabel: 'Dein Repository-Name',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Commit-Nachricht',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Öffentlich',
    privateLabel: 'Privat',
    initialPushHint: 'Der erste Push erstellt dieses Repo in deinem GitHub-Konto und lädt package.json, index.html, src/App.tsx, schema.sql & alle Komponenten hoch.',
    followUpHint: 'Repo verknüpft — pushe deine neuesten Endlock Studio-Änderungen als Update-Commit.',
    changedFilesBadge: '{count} geänderte Datei(en) bereit',
    upToDateNote: 'Alle Projektdateien entsprechen dem letzten GitHub-Push.',
    pushFirstBtn: 'Auf GitHub pushen',
    pushChangesBtn: 'Änderungen auf GitHub pushen',
    pushedSuccessInitial: '{owner}/{repo} erstellt & {count} Dateien gepusht ({branch})',
    pushedSuccessUpdate: '{count} Datei(en) in {owner}/{repo} aktualisiert ({branch})',
    openRepoLink: 'Repo auf GitHub öffnen',
    closeBtn: 'Schließen',
  },
  ur: {
    headerConnectBtn: 'GitHub پر پش کریں',
    headerPushChangesBtn: 'تبدیلیاں GitHub پر پش کریں',
    modalTitle: 'میری ایپ GitHub پر پش کریں',
    modalSubtitle: 'اپنے تیار کردہ پروجیکٹ کی فائلیں اور بعد کی تبدیلیاں براہ راست اپنے GitHub ریپوزٹری میں محفوظ کریں۔',
    userOwnedNotice: '100% آپ کا — اپنا GitHub اکاؤنٹ جوڑیں اور اپنی ریپو کا نام خود منتخب کریں۔',
    connectOAuthBtn: 'میرا GitHub اکاؤنٹ جوڑیں (OAuth)',
    waitingGitHub: 'GitHub کا انتظار ہے...',
    orUsePat: 'یا اپنے GitHub Personal Access Token سے جڑیں',
    patLabel: 'آپ کا Personal Access Token (repo اسکوپ درکار)',
    verifyTokenBtn: 'جوڑیں',
    connectedOAuthNote: 'OAuth کے ذریعے آپ کے GitHub اکاؤنٹ سے منسلک',
    connectedPatNote: 'Personal Access Token کے ذریعے منسلک',
    disconnectBtn: 'منقطع کریں',
    repoNameLabel: 'آپ کی GitHub ریپوزٹری کا نام',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'کمیٹ پیغام',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'پبلک',
    privateLabel: 'پرائیویٹ',
    initialPushHint: 'پہلا پش آپ کے اکاؤنٹ میں ریپو بناتا ہے اور package.json، index.html، src/App.tsx، schema.sql اور تمام کمپوننٹس اپلوڈ کرتا ہے۔',
    followUpHint: 'ریپو منسلک ہے — اپنی نئی Endlock Studio تبدیلیاں بطور نیا کمیٹ پش کریں۔',
    changedFilesBadge: '{count} تبدیل شدہ فائلیں پش کے لیے تیار ہیں',
    upToDateNote: 'تمام فائلیں آپ کے آخری GitHub پش کے مطابق ہیں۔',
    pushFirstBtn: 'GitHub پر پش کریں',
    pushChangesBtn: 'تبدیلیاں GitHub پر پش کریں',
    pushedSuccessInitial: '{owner}/{repo} بنا کر {count} فائلیں پش کر دی گئیں ({branch})',
    pushedSuccessUpdate: '{owner}/{repo} میں {count} فائلیں اپڈیٹ ہو گئیں ({branch})',
    openRepoLink: 'GitHub پر ریپو کھولیں',
    closeBtn: 'بند کریں',
  },
  ru: {
    headerConnectBtn: 'Отправить в GitHub',
    headerPushChangesBtn: 'Отправить изменения',
    modalTitle: 'Отправить моё приложение в GitHub',
    modalSubtitle: 'Сохраняйте сгенерированные файлы и последующие правки прямо в ваш собственный репозиторий GitHub.',
    userOwnedNotice: 'Полностью ваше — подключите свой аккаунт GitHub и выберите имя репозитория.',
    connectOAuthBtn: 'Подключить мой GitHub (OAuth)',
    waitingGitHub: 'Ожидание GitHub...',
    orUsePat: 'Или подключить через Personal Access Token',
    patLabel: 'Ваш Personal Access Token (нужен доступ repo)',
    verifyTokenBtn: 'Подключить',
    connectedOAuthNote: 'Подключено к вашему GitHub через OAuth',
    connectedPatNote: 'Подключено через Personal Access Token',
    disconnectBtn: 'Отключить',
    repoNameLabel: 'Имя вашего репозитория',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Сообщение коммита',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Публичный',
    privateLabel: 'Приватный',
    initialPushHint: 'Первый push создаёт репозиторий в вашем аккаунте и загружает package.json, index.html, src/App.tsx, schema.sql и все компоненты.',
    followUpHint: 'Репозиторий привязан — отправьте свежие правки из Endlock Studio новым коммитом.',
    changedFilesBadge: 'Изменено файлов для отправки: {count}',
    upToDateNote: 'Все файлы совпадают с последним коммитом на GitHub.',
    pushFirstBtn: 'Отправить в GitHub',
    pushChangesBtn: 'Отправить изменения в GitHub',
    pushedSuccessInitial: 'Создан {owner}/{repo} и загружено файлов: {count} ({branch})',
    pushedSuccessUpdate: 'Обновлено файлов в {owner}/{repo}: {count} ({branch})',
    openRepoLink: 'Открыть репо на GitHub',
    closeBtn: 'Закрыть',
  },
  zh: {
    headerConnectBtn: '推送到 GitHub',
    headerPushChangesBtn: '推送更改到 GitHub',
    modalTitle: '将我的应用推送到 GitHub',
    modalSubtitle: '将您生成的项目文件和后续修改直接保存并推送到您自己的 GitHub 仓库。',
    userOwnedNotice: '完全属于您 — 连接您自己的 GitHub 账户并填写您自己的仓库名称。',
    connectOAuthBtn: '连接我的 GitHub 账户 (OAuth)',
    waitingGitHub: '正在等待 GitHub 授权...',
    orUsePat: '或使用您的 GitHub Personal Access Token 连接',
    patLabel: '您的 GitHub Personal Access Token（需要 repo 权限）',
    verifyTokenBtn: '连接',
    connectedOAuthNote: '已通过 OAuth 连接到您的 GitHub 账户',
    connectedPatNote: '已通过 Personal Access Token 连接到您的账户',
    disconnectBtn: '断开连接',
    repoNameLabel: '您的 GitHub 仓库名称',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: '提交信息 (Commit)',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: '公开',
    privateLabel: '私有',
    initialPushHint: '首次推送会在您的账户创建该仓库，并提交 package.json、index.html、src/App.tsx、schema.sql 及全部组件。',
    followUpHint: '仓库已关联 — 将您在 Endlock Studio 的最新修改作为新提交推送。',
    changedFilesBadge: '{count} 个已修改文件待推送',
    upToDateNote: '所有项目文件与您上次推送的 GitHub 版本一致。',
    pushFirstBtn: '推送到 GitHub',
    pushChangesBtn: '推送更改到 GitHub',
    pushedSuccessInitial: '已创建 {owner}/{repo} 并推送 {count} 个文件 ({branch})',
    pushedSuccessUpdate: '已在 {owner}/{repo} 更新 {count} 个文件 ({branch})',
    openRepoLink: '在 GitHub 打开仓库',
    closeBtn: '关闭',
  },
  ja: {
    headerConnectBtn: 'GitHubへプッシュ',
    headerPushChangesBtn: '変更をGitHubへプッシュ',
    modalTitle: '自分のアプリをGitHubへプッシュ',
    modalSubtitle: '生成されたプロジェクトファイルと追加の編集内容を、ご自身のGitHubリポジトリへ直接保存します。',
    userOwnedNotice: '完全にあなたのもの — ご自身のGitHubアカウントとリポジトリ名で保存されます。',
    connectOAuthBtn: '自分のGitHubを連携 (OAuth)',
    waitingGitHub: 'GitHubの認証を待機中...',
    orUsePat: 'または GitHub Personal Access Token で連携',
    patLabel: 'GitHub Personal Access Token（repo スコープ必須）',
    verifyTokenBtn: '連携する',
    connectedOAuthNote: 'OAuthであなたのGitHubアカウントに連携済み',
    connectedPatNote: 'Personal Access Token で連携済み',
    disconnectBtn: '連携解除',
    repoNameLabel: 'あなたのGitHubリポジトリ名',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'コミットメッセージ',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'パブリック',
    privateLabel: 'プライベート',
    initialPushHint: '初回プッシュでリポジトリを作成し、package.json・index.html・src/App.tsx・schema.sql・全コンポーネントをコミットします。',
    followUpHint: 'リポジトリ連携済み — Endlock Studioでの最新編集を新しいコミットとしてプッシュします。',
    changedFilesBadge: '{count} 件の変更ファイルをプッシュ可能',
    upToDateNote: 'すべてのファイルは前回のGitHubプッシュと一致しています。',
    pushFirstBtn: 'GitHubへプッシュ',
    pushChangesBtn: '変更をGitHubへプッシュ',
    pushedSuccessInitial: '{owner}/{repo} を作成し {count} ファイルをプッシュ ({branch})',
    pushedSuccessUpdate: '{owner}/{repo} の {count} ファイルを更新 ({branch})',
    openRepoLink: 'GitHubでリポジトリを開く',
    closeBtn: '閉じる',
  },
  hi: {
    headerConnectBtn: 'GitHub पर पुश करें',
    headerPushChangesBtn: 'बदलाव GitHub पर पुश करें',
    modalTitle: 'मेरा ऐप GitHub पर पुश करें',
    modalSubtitle: 'अपनी बनाई गई प्रोजेक्ट फ़ाइलें और बाद के बदलाव सीधे अपने खुद के GitHub रिपॉज़िटरी में सेव करें।',
    userOwnedNotice: 'पूरी तरह आपका — अपना खुद का GitHub खाता जोड़ें और अपना रिपॉज़िटरी नाम चुनें।',
    connectOAuthBtn: 'मेरा GitHub खाता जोड़ें (OAuth)',
    waitingGitHub: 'GitHub की प्रतीक्षा...',
    orUsePat: 'या अपने GitHub Personal Access Token से जोड़ें',
    patLabel: 'आपका Personal Access Token (repo अनुमति ज़रूरी)',
    verifyTokenBtn: 'जोड़ें',
    connectedOAuthNote: 'OAuth से आपके GitHub खाते से जुड़ा हुआ',
    connectedPatNote: 'Personal Access Token से जुड़ा हुआ',
    disconnectBtn: 'डिस्कनेक्ट करें',
    repoNameLabel: 'आपका GitHub रिपॉज़िटरी नाम',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'कमिट संदेश',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'पब्लिक',
    privateLabel: 'प्राइवेट',
    initialPushHint: 'पहला पुश आपके खाते में यह रिपो बनाता है और package.json, index.html, src/App.tsx, schema.sql व सभी कंपोनेंट अपलोड करता है।',
    followUpHint: 'रिपो लिंक है — Endlock Studio के नए बदलावों को नए कमिट के रूप में पुश करें।',
    changedFilesBadge: '{count} बदली हुई फ़ाइलें पुश के लिए तैयार',
    upToDateNote: 'सभी प्रोजेक्ट फ़ाइलें आपके पिछले GitHub पुश से मेल खाती हैं।',
    pushFirstBtn: 'GitHub पर पुश करें',
    pushChangesBtn: 'बदलाव GitHub पर पुश करें',
    pushedSuccessInitial: '{owner}/{repo} बनाया और {count} फ़ाइलें पुश कीं ({branch})',
    pushedSuccessUpdate: '{owner}/{repo} में {count} फ़ाइलें अपडेट की गईं ({branch})',
    openRepoLink: 'GitHub पर रिपो खोलें',
    closeBtn: 'बंद करें',
  },
  ko: {
    headerConnectBtn: 'GitHub에 푸시',
    headerPushChangesBtn: '변경사항 GitHub에 푸시',
    modalTitle: '내 앱을 GitHub에 푸시',
    modalSubtitle: '생성된 프로젝트 파일과 이후 수정 사항을 내 GitHub 저장소로 바로 저장하고 푸시하세요.',
    userOwnedNotice: '100% 사용자 소유 — 내 GitHub 계정을 연결하고 저장소 이름을 직접 지정하세요.',
    connectOAuthBtn: '내 GitHub 계정 연결 (OAuth)',
    waitingGitHub: 'GitHub 응답 대기 중...',
    orUsePat: '또는 GitHub Personal Access Token으로 연결',
    patLabel: '내 GitHub Personal Access Token (repo 권한 필요)',
    verifyTokenBtn: '연결',
    connectedOAuthNote: 'OAuth로 내 GitHub 계정에 연결됨',
    connectedPatNote: 'Personal Access Token으로 연결됨',
    disconnectBtn: '연결 해제',
    repoNameLabel: '내 GitHub 저장소 이름',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: '커밋 메시지',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: '공개',
    privateLabel: '비공개',
    initialPushHint: '첫 푸시 시 내 계정에 저장소를 생성하고 package.json, index.html, src/App.tsx, schema.sql 및 모든 컴포넌트를 커밋합니다.',
    followUpHint: '저장소 연결됨 — Endlock Studio에서 수정한 최신 내용을 새 커밋으로 푸시하세요.',
    changedFilesBadge: '수정된 파일 {count}개 푸시 준비 완료',
    upToDateNote: '모든 프로젝트 파일이 마지막 GitHub 푸시와 일치합니다.',
    pushFirstBtn: 'GitHub에 푸시',
    pushChangesBtn: '변경사항 GitHub에 푸시',
    pushedSuccessInitial: '{owner}/{repo} 생성 및 파일 {count}개 푸시 완료 ({branch})',
    pushedSuccessUpdate: '{owner}/{repo}의 파일 {count}개 업데이트 완료 ({branch})',
    openRepoLink: 'GitHub에서 저장소 열기',
    closeBtn: '닫기',
  },
  fi: {
    headerConnectBtn: 'Vie GitHubiin',
    headerPushChangesBtn: 'Lähetä muutokset GitHubiin',
    modalTitle: 'Vie sovellukseni GitHubiin',
    modalSubtitle: 'Tallenna ja lähetä luodut projektitiedostot ja jatkomuutokset suoraan omaan GitHub-arkistoosi.',
    userOwnedNotice: '100 % sinun — yhdistä oma GitHub-tilisi ja valitse oma arkiston nimesi.',
    connectOAuthBtn: 'Yhdistä oma GitHub (OAuth)',
    waitingGitHub: 'Odotetaan GitHubia...',
    orUsePat: 'Tai yhdistä GitHub Personal Access Tokenilla',
    patLabel: 'Oma Personal Access Token (vaatii repo-oikeuden)',
    verifyTokenBtn: 'Yhdistä',
    connectedOAuthNote: 'Yhdistetty GitHub-tiliisi OAuthilla',
    connectedPatNote: 'Yhdistetty Personal Access Tokenilla',
    disconnectBtn: 'Katkaise yhteys',
    repoNameLabel: 'Oman GitHub-arkistosi nimi',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Commit-viesti',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Julkinen',
    privateLabel: 'Yksityinen',
    initialPushHint: 'Ensimmäinen vienti luo arkiston tilillesi ja tallentaa tiedostot package.json, index.html, src/App.tsx, schema.sql ja kaikki komponentit.',
    followUpHint: 'Arkisto linkitetty — lähetä uusimmat Endlock Studio -muokkauksesi uutena commitina.',
    changedFilesBadge: '{count} muokattua tiedostoa valmiina',
    upToDateNote: 'Kaikki tiedostot vastaavat edellistä GitHub-vientiäsi.',
    pushFirstBtn: 'Vie GitHubiin',
    pushChangesBtn: 'Lähetä muutokset GitHubiin',
    pushedSuccessInitial: 'Luotiin {owner}/{repo} ja vietiin {count} tiedostoa ({branch})',
    pushedSuccessUpdate: 'Päivitettiin {count} tiedosto(a) kohteeseen {owner}/{repo} ({branch})',
    openRepoLink: 'Avaa arkisto GitHubissa',
    closeBtn: 'Sulje',
  },
  pl: {
    headerConnectBtn: 'Wyślij na GitHub',
    headerPushChangesBtn: 'Wyślij zmiany na GitHub',
    modalTitle: 'Wyślij moją aplikację na GitHub',
    modalSubtitle: 'Zapisuj i wysyłaj wygenerowane pliki projektu oraz kolejne zmiany bezpośrednio do własnego repozytorium GitHub.',
    userOwnedNotice: 'W 100% Twoje — połącz własne konto GitHub i wybierz własną nazwę repozytorium.',
    connectOAuthBtn: 'Połącz mój GitHub (OAuth)',
    waitingGitHub: 'Oczekiwanie na GitHub...',
    orUsePat: 'Lub połącz za pomocą Personal Access Token',
    patLabel: 'Twój Personal Access Token (wymaga zakresu repo)',
    verifyTokenBtn: 'Połącz',
    connectedOAuthNote: 'Połączono z Twoim kontem GitHub przez OAuth',
    connectedPatNote: 'Połączono przez Personal Access Token',
    disconnectBtn: 'Rozłącz',
    repoNameLabel: 'Nazwa Twojego repozytorium',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Wiadomość commita',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Publiczne',
    privateLabel: 'Prywatne',
    initialPushHint: 'Pierwszy push tworzy repozytorium na Twoim koncie i wysyła package.json, index.html, src/App.tsx, schema.sql oraz wszystkie komponenty.',
    followUpHint: 'Repozytorium połączone — wyślij najnowsze zmiany z Endlock Studio jako nowy commit.',
    changedFilesBadge: 'Zmienionych plików do wysłania: {count}',
    upToDateNote: 'Wszystkie pliki projektu są zgodne z ostatnim wysłaniem na GitHub.',
    pushFirstBtn: 'Wyślij na GitHub',
    pushChangesBtn: 'Wyślij zmiany na GitHub',
    pushedSuccessInitial: 'Utworzono {owner}/{repo} i wysłano {count} plików ({branch})',
    pushedSuccessUpdate: 'Zaktualizowano {count} plik(i) w {owner}/{repo} ({branch})',
    openRepoLink: 'Otwórz repo na GitHubie',
    closeBtn: 'Zamknij',
  },
  id: {
    headerConnectBtn: 'Push ke GitHub',
    headerPushChangesBtn: 'Push Perubahan ke GitHub',
    modalTitle: 'Push Aplikasi Saya ke GitHub',
    modalSubtitle: 'Simpan dan kirim file proyek serta edit lanjutan Anda langsung ke repositori GitHub milik Anda sendiri.',
    userOwnedNotice: '100% milik Anda — hubungkan akun GitHub Anda sendiri dan tentukan nama repositori Anda.',
    connectOAuthBtn: 'Hubungkan GitHub Saya (OAuth)',
    waitingGitHub: 'Menunggu GitHub...',
    orUsePat: 'Atau hubungkan dengan Personal Access Token GitHub Anda',
    patLabel: 'Personal Access Token GitHub Anda (perlu izin repo)',
    verifyTokenBtn: 'Hubungkan',
    connectedOAuthNote: 'Terhubung ke akun GitHub Anda melalui OAuth',
    connectedPatNote: 'Terhubung melalui Personal Access Token',
    disconnectBtn: 'Putuskan',
    repoNameLabel: 'Nama Repositori GitHub Anda',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Pesan Commit',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Publik',
    privateLabel: 'Privat',
    initialPushHint: 'Push pertama membuat repo di akun Anda dan mengirim package.json, index.html, src/App.tsx, schema.sql & semua komponen.',
    followUpHint: 'Repo terhubung — kirim edit terbaru Endlock Studio Anda sebagai commit pembaruan.',
    changedFilesBadge: '{count} file berubah siap dikirim',
    upToDateNote: 'Semua file proyek sudah sama dengan push GitHub terakhir Anda.',
    pushFirstBtn: 'Push ke GitHub',
    pushChangesBtn: 'Push Perubahan ke GitHub',
    pushedSuccessInitial: 'Membuat {owner}/{repo} & mengirim {count} file ({branch})',
    pushedSuccessUpdate: 'Memperbarui {count} file di {owner}/{repo} ({branch})',
    openRepoLink: 'Buka Repo di GitHub',
    closeBtn: 'Tutup',
  },
  bn: {
    headerConnectBtn: 'GitHub-এ পুশ করুন',
    headerPushChangesBtn: 'পরিবর্তন GitHub-এ পুশ করুন',
    modalTitle: 'আমার অ্যাপ GitHub-এ পুশ করুন',
    modalSubtitle: 'আপনার তৈরি করা প্রজেক্ট ফাইল এবং পরবর্তী এডিটগুলো সরাসরি আপনার নিজের GitHub রিপোজিটরিতে সেভ ও পুশ করুন।',
    userOwnedNotice: '১০০% আপনার — আপনার নিজের GitHub অ্যাকাউন্ট যুক্ত করুন এবং নিজের রিপোজিটরি নাম দিন।',
    connectOAuthBtn: 'আমার GitHub যুক্ত করুন (OAuth)',
    waitingGitHub: 'GitHub-এর অপেক্ষা করছে...',
    orUsePat: 'অথবা আপনার Personal Access Token দিয়ে যুক্ত করুন',
    patLabel: 'আপনার GitHub Personal Access Token (repo স্কোপ প্রয়োজন)',
    verifyTokenBtn: 'যুক্ত করুন',
    connectedOAuthNote: 'OAuth-এর মাধ্যমে আপনার GitHub অ্যাকাউন্টে যুক্ত',
    connectedPatNote: 'Personal Access Token দিয়ে যুক্ত',
    disconnectBtn: 'বিচ্ছিন্ন করুন',
    repoNameLabel: 'আপনার GitHub রিপোজিটরি নাম',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'কমিট বার্তা',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'পাবলিক',
    privateLabel: 'প্রাইভেট',
    initialPushHint: 'প্রথম পুশ আপনার অ্যাকাউন্টে রিপো তৈরি করে এবং package.json, index.html, src/App.tsx, schema.sql ও সব কম্পোনেন্ট আপলোড করে।',
    followUpHint: 'রিপো যুক্ত আছে — Endlock Studio-তে করা নতুন এডিটগুলো নতুন কমিট হিসেবে পুশ করুন।',
    changedFilesBadge: '{count}টি পরিবর্তিত ফাইল পুশের জন্য প্রস্তুত',
    upToDateNote: 'সব ফাইল আপনার সর্বশেষ GitHub পুশের সাথে মিলে গেছে।',
    pushFirstBtn: 'GitHub-এ পুশ করুন',
    pushChangesBtn: 'পরিবর্তন GitHub-এ পুশ করুন',
    pushedSuccessInitial: '{owner}/{repo} তৈরি হয়েছে ও {count}টি ফাইল পুশ হয়েছে ({branch})',
    pushedSuccessUpdate: '{owner}/{repo}-তে {count}টি ফাইল আপডেট হয়েছে ({branch})',
    openRepoLink: 'GitHub-এ রিপো খুলুন',
    closeBtn: 'বন্ধ করুন',
  },
  nl: {
    headerConnectBtn: 'Naar GitHub pushen',
    headerPushChangesBtn: 'Wijzigingen pushen',
    modalTitle: 'Mijn app naar GitHub pushen',
    modalSubtitle: 'Sla je gegenereerde projectbestanden en latere bewerkingen rechtstreeks op in je eigen GitHub-repository.',
    userOwnedNotice: '100% van jou — koppel je eigen GitHub-account en kies je eigen repositorynaam.',
    connectOAuthBtn: 'Mijn GitHub koppelen (OAuth)',
    waitingGitHub: 'Wachten op GitHub...',
    orUsePat: 'Of koppel met je eigen GitHub Personal Access Token',
    patLabel: 'Jouw Personal Access Token (vereist repo-toegang)',
    verifyTokenBtn: 'Koppelen',
    connectedOAuthNote: 'Via OAuth gekoppeld aan je GitHub-account',
    connectedPatNote: 'Gekoppeld via Personal Access Token',
    disconnectBtn: 'Ontkoppelen',
    repoNameLabel: 'Jouw repositorynaam',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Commit-bericht',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Openbaar',
    privateLabel: 'Privé',
    initialPushHint: 'De eerste push maakt deze repo aan op je account en commit package.json, index.html, src/App.tsx, schema.sql & alle componenten.',
    followUpHint: 'Repo gekoppeld — push je nieuwste Endlock Studio-bewerkingen als update-commit.',
    changedFilesBadge: '{count} gewijzigde bestand(en) klaar om te pushen',
    upToDateNote: 'Alle projectbestanden komen overeen met je laatste GitHub-push.',
    pushFirstBtn: 'Naar GitHub pushen',
    pushChangesBtn: 'Wijzigingen naar GitHub pushen',
    pushedSuccessInitial: '{owner}/{repo} aangemaakt & {count} bestanden gepusht ({branch})',
    pushedSuccessUpdate: '{count} bestand(en) bijgewerkt in {owner}/{repo} ({branch})',
    openRepoLink: 'Repo openen op GitHub',
    closeBtn: 'Sluiten',
  },
  ka: {
    headerConnectBtn: 'GitHub-ზე გაგზავნა',
    headerPushChangesBtn: 'ცვლილებების გაგზავნა GitHub-ზე',
    modalTitle: 'ჩემი აპის GitHub-ზე გაგზავნა',
    modalSubtitle: 'შეინახეთ და გაგზავნეთ თქვენი გენერირებული ფაილები და შემდგომი ცვლილებები პირდაპირ თქვენს GitHub რეპოზიტორიაში.',
    userOwnedNotice: '100% თქვენია — დააკავშირეთ თქვენი GitHub ანგარიში და აირჩიეთ რეპოზიტორიის სახელი.',
    connectOAuthBtn: 'ჩემი GitHub-ის დაკავშირება (OAuth)',
    waitingGitHub: 'GitHub-ის მოლოდინში...',
    orUsePat: 'ან დაუკავშირდით თქვენი Personal Access Token-ით',
    patLabel: 'თქვენი Personal Access Token (საჭიროებს repo უფლებას)',
    verifyTokenBtn: 'დაკავშირება',
    connectedOAuthNote: 'დაკავშირებულია თქვენს GitHub ანგარიშთან OAuth-ით',
    connectedPatNote: 'დაკავშირებულია Personal Access Token-ით',
    disconnectBtn: 'გათიშვა',
    repoNameLabel: 'თქვენი GitHub რეპოზიტორიის სახელი',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Commit-ის შეტყობინება',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'საჯარო',
    privateLabel: 'პირადი',
    initialPushHint: 'პირველი გაგზავნა ქმნის რეპოს თქვენს ანგარიშში და ტვირთავს package.json, index.html, src/App.tsx, schema.sql და ყველა კომპონენტს.',
    followUpHint: 'რეპო დაკავშირებულია — გაგზავნეთ Endlock Studio-ს უახლესი ცვლილებები ახალ commit-ად.',
    changedFilesBadge: 'შეცვლილია {count} ფაილი გასაგზავნად',
    upToDateNote: 'ყველა ფაილი ემთხვევა ბოლო GitHub-ზე გაგზავნილ ვერსიას.',
    pushFirstBtn: 'GitHub-ზე გაგზავნა',
    pushChangesBtn: 'ცვლილებების გაგზავნა GitHub-ზე',
    pushedSuccessInitial: 'შეიქმნა {owner}/{repo} და გაიგზავნა {count} ფაილი ({branch})',
    pushedSuccessUpdate: '{owner}/{repo}-ში განახლდა {count} ფაილი ({branch})',
    openRepoLink: 'რეპოს გახსნა GitHub-ზე',
    closeBtn: 'დახურვა',
  },
  cs: {
    headerConnectBtn: 'Nahrát na GitHub',
    headerPushChangesBtn: 'Nahrát změny na GitHub',
    modalTitle: 'Nahrát mou aplikaci na GitHub',
    modalSubtitle: 'Uložte a nahrajte vygenerované soubory projektu i další úpravy přímo do svého vlastního repozitáře na GitHubu.',
    userOwnedNotice: '100% vaše — připojte svůj vlastní účet GitHub a zvolte si vlastní název repozitáře.',
    connectOAuthBtn: 'Připojit můj GitHub (OAuth)',
    waitingGitHub: 'Čekání na GitHub...',
    orUsePat: 'Nebo připojte pomocí Personal Access Tokenu',
    patLabel: 'Váš Personal Access Token (vyžaduje oprávnění repo)',
    verifyTokenBtn: 'Připojit',
    connectedOAuthNote: 'Připojeno k vašemu účtu GitHub přes OAuth',
    connectedPatNote: 'Připojeno přes Personal Access Token',
    disconnectBtn: 'Odpojit',
    repoNameLabel: 'Název vašeho repozitáře',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Zpráva commitu',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Veřejný',
    privateLabel: 'Soukromý',
    initialPushHint: 'První nahrání vytvoří repozitář na vašem účtu a uloží package.json, index.html, src/App.tsx, schema.sql a všechny komponenty.',
    followUpHint: 'Repozitář propojen — nahrajte nejnovější úpravy z Endlock Studio jako nový commit.',
    changedFilesBadge: 'Počet změněných souborů k nahrání: {count}',
    upToDateNote: 'Všechny soubory odpovídají vašemu poslednímu nahrání na GitHub.',
    pushFirstBtn: 'Nahrát na GitHub',
    pushChangesBtn: 'Nahrát změny na GitHub',
    pushedSuccessInitial: 'Vytvořen {owner}/{repo} a nahráno {count} souborů ({branch})',
    pushedSuccessUpdate: 'Aktualizováno {count} souborů v {owner}/{repo} ({branch})',
    openRepoLink: 'Otevřít repo na GitHubu',
    closeBtn: 'Zavřít',
  },
  hr: {
    headerConnectBtn: 'Pošalji na GitHub',
    headerPushChangesBtn: 'Pošalji promjene na GitHub',
    modalTitle: 'Pošalji moju aplikaciju na GitHub',
    modalSubtitle: 'Spremite i pošaljite generirane datoteke projekta te naknadne izmjene izravno u vlastiti GitHub repozitorij.',
    userOwnedNotice: '100% vaše — povežite vlastiti GitHub račun i odaberite vlastiti naziv repozitorija.',
    connectOAuthBtn: 'Poveži moj GitHub (OAuth)',
    waitingGitHub: 'Čekanje na GitHub...',
    orUsePat: 'Ili povežite putem osobnog pristupnog tokena (PAT)',
    patLabel: 'Vaš Personal Access Token (zahtijeva repo dozvolu)',
    verifyTokenBtn: 'Poveži',
    connectedOAuthNote: 'Povezano s vašim GitHub računom putem OAuth-a',
    connectedPatNote: 'Povezano putem osobnog pristupnog tokena',
    disconnectBtn: 'Odspoji',
    repoNameLabel: 'Naziv vašeg repozitorija',
    repoNamePlaceholder: 'my-endlock-app',
    commitMessageLabel: 'Poruka commita',
    defaultInitialCommitMsg: 'Initial app commit via Endlock Studio',
    defaultUpdateCommitMsg: 'Update app via Endlock Studio',
    publicLabel: 'Javan',
    privateLabel: 'Privatan',
    initialPushHint: 'Prvo slanje stvara repozitorij na vašem računu i šalje package.json, index.html, src/App.tsx, schema.sql i sve komponente.',
    followUpHint: 'Repozitorij je povezan — pošaljite najnovije izmjene iz Endlock Studija kao novi commit.',
    changedFilesBadge: '{count} izmijenjenih datoteka spremno za slanje',
    upToDateNote: 'Sve datoteke projekta podudaraju se s vašim zadnjim slanjem na GitHub.',
    pushFirstBtn: 'Pošalji na GitHub',
    pushChangesBtn: 'Pošalji promjene na GitHub',
    pushedSuccessInitial: 'Stvoren {owner}/{repo} i poslano {count} datoteka ({branch})',
    pushedSuccessUpdate: 'Ažurirano {count} datoteka u {owner}/{repo} ({branch})',
    openRepoLink: 'Otvori repo na GitHubu',
    closeBtn: 'Zatvori',
  },
};

export function getGitHubLocaleLabels(lang: StudioLangCode): GitHubSyncLocaleLabels {
  return GITHUB_LOCALE_LABELS[lang] || GITHUB_LOCALE_LABELS.en;
}
