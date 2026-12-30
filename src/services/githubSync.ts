/**
 * githubSync.ts — Endlock Studio
 * 1-Click GitHub Repository Creation & Multi-File Sync (Cloudflare Pages Ready)
 * Connects via user-supplied GitHub PAT stored in localStorage with instant Disconnect.
 */

const GITHUB_TOKEN_STORAGE_KEY = 'endlock_studio_github_token';
const GITHUB_USER_STORAGE_KEY = 'endlock_studio_github_user';

export interface GitHubUserProfile {
  login: string;
  name: string | null;
  avatarUrl: string;
}

export interface GitHubSyncResult {
  owner: string;
  repoName: string;
  htmlUrl: string;
  branch: string;
  pushedFiles: number;
  createdNewRepo: boolean;
  cloudflareHint: string;
}

export function getStoredGitHubToken(): string {
  try {
    return localStorage.getItem(GITHUB_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredGitHubToken(token: string): void {
  try {
    const clean = token.trim();
    if (!clean) {
      localStorage.removeItem(GITHUB_TOKEN_STORAGE_KEY);
    } else {
      localStorage.setItem(GITHUB_TOKEN_STORAGE_KEY, clean);
    }
  } catch {
    // ignore storage errors
  }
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
    localStorage.removeItem(GITHUB_USER_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function sanitizeRepoName(raw: string): string {
  const cleaned = String(raw || 'endlock-studio-app')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/\.{2,}/g, '-')
    .slice(0, 64);
  return cleaned || 'endlock-studio-app';
}

export function isSafeRepoFilePath(filePath: string): boolean {
  if (!filePath || typeof filePath !== 'string') return false;
  if (filePath.startsWith('/') || filePath.includes('\\') || filePath.includes('\0')) return false;
  const parts = filePath.split('/');
  return parts.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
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

async function githubFetch(
  path: string,
  token: string,
  init?: RequestInit
): Promise<Response> {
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
  } catch {
    // ignore storage quota errors
  }
  return profile;
}

export async function createAndSyncGitHubRepo(params: {
  token: string;
  repoName: string;
  description: string;
  isPrivate?: boolean;
  files: Record<string, string | Uint8Array>;
  onProgress?: (label: string, done: number, total: number) => void;
}): Promise<GitHubSyncResult> {
  const token = params.token.trim();
  if (!token) throw new Error('Connect a GitHub token first.');

  const safeRepo = sanitizeRepoName(params.repoName);
  const entries = Object.entries(params.files).filter(([p]) => isSafeRepoFilePath(p));
  if (entries.length === 0) throw new Error('No valid files to push.');

  // 1. Verify account owner
  params.onProgress?.('Verifying GitHub account...', 0, entries.length);
  const ownerProfile = await verifyGitHubToken(token);
  const owner = ownerProfile.login;

  // 2. Create repository (or reuse existing repo with the same name)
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
    if (repoJson.html_url) htmlUrl = repoJson.html_url;
    if (repoJson.default_branch) branch = repoJson.default_branch;
  } else if (createRes.status === 422) {
    const existingRes = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}`, token);
    if (!existingRes.ok) {
      throw new Error(`Repository "${safeRepo}" could not be accessed (${existingRes.status}).`);
    }
    const existingJson = (await existingRes.json()) as { html_url?: string; default_branch?: string };
    if (existingJson.html_url) htmlUrl = existingJson.html_url;
    if (existingJson.default_branch) branch = existingJson.default_branch;
  } else {
    throw new Error(`Failed to create GitHub repository (${createRes.status}). Check repo token scope.`);
  }

  // 3. Push every project file via PUT /repos/{owner}/{repo}/contents/{path}
  let pushedFiles = 0;
  for (const [filePath, content] of entries) {
    params.onProgress?.(`Pushing ${filePath}...`, pushedFiles, entries.length);
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const apiPath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(safeRepo)}/contents/${encodedPath}`;

    let existingSha: string | undefined;
    try {
      const checkRes = await githubFetch(`${apiPath}?ref=${encodeURIComponent(branch)}`, token);
      if (checkRes.ok) {
        const meta = (await checkRes.json()) as { sha?: string };
        if (meta && typeof meta.sha === 'string') existingSha = meta.sha;
      }
    } catch {
      // proceed without sha for new file
    }

    const putRes = await githubFetch(apiPath, token, {
      method: 'PUT',
      body: JSON.stringify({
        message: `chore(endlock): sync ${filePath}`,
        content: encodeBase64Utf8(content),
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });

    if (!putRes.ok) {
      throw new Error(`Failed to push ${filePath} (${putRes.status}).`);
    }
    pushedFiles += 1;
  }

  params.onProgress?.('Sync complete', pushedFiles, entries.length);
  return {
    owner,
    repoName: safeRepo,
    htmlUrl,
    branch,
    pushedFiles,
    createdNewRepo,
    cloudflareHint: 'Cloudflare Pages: Build command "npm run build" · Output directory "dist"',
  };
}
