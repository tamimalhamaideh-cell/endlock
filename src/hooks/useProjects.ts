import { useState, useEffect, useCallback } from 'react';
import type { CreationType, SavedProject, ChatMessage, PlanMessage, VirtualFiles } from '@/types';
import { bundleVirtualFiles, sanitizeHtmlPreview, sanitizeVirtualFiles } from '@/utils/virtualBundler';

const LOCAL_PROJECTS_KEY = 'endlock_saved_projects';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '');
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const hasSupabaseRest = Boolean(supabaseUrl && supabaseKey);

async function supabaseRest<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (!supabaseUrl || !supabaseKey) return null;
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) return null;
  if (res.status === 204) return null;
  return (await res.json()) as T;
}

function repairSavedProject(project: SavedProject): SavedProject {
  const buildMessages = Array.isArray(project.buildMessages)
    ? project.buildMessages
    : Array.isArray(project.messages)
    ? project.messages
    : [];
  const planMessages = Array.isArray(project.planMessages) ? project.planMessages : [];

  if (project.files && Object.keys(project.files).length > 0) {
    const cleanFiles = sanitizeVirtualFiles(project.files, project.creation_type);
    const cleanCode = bundleVirtualFiles(cleanFiles, project.creation_type) || project.code;
    return {
      ...project,
      files: cleanFiles,
      code: cleanCode,
      messages: buildMessages,
      buildMessages,
      planMessages,
    };
  }
  if (project.code) {
    return {
      ...project,
      code: sanitizeHtmlPreview(project.code),
      messages: buildMessages,
      buildMessages,
      planMessages,
    };
  }
  return {
    ...project,
    messages: buildMessages,
    buildMessages,
    planMessages,
  };
}

function readLocalProjects(): SavedProject[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const repaired = (parsed as SavedProject[]).map(repairSavedProject);
    const serialized = JSON.stringify(repaired);
    if (serialized !== raw) {
      localStorage.setItem(LOCAL_PROJECTS_KEY, serialized);
    }
    return repaired;
  } catch {
    return [];
  }
}

function writeLocalProjects(items: SavedProject[]) {
  try {
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(items));
  } catch {
    // storage unavailable
  }
}

function deriveTitle(prompt: string, creationType: CreationType): string {
  const clean = prompt.trim().replace(/\s+/g, ' ');
  if (!clean) return creationType === 'game' ? 'Untitled Game' : 'Untitled App';
  return clean.length > 42 ? `${clean.slice(0, 42)}...` : clean;
}

interface SaveInput {
  prompt: string;
  code: string;
  files?: VirtualFiles;
  creationType: CreationType;
  existingId?: string;
  title?: string;
  messages?: ChatMessage[];
  buildMessages?: ChatMessage[];
  planMessages?: PlanMessage[];
}

export function useProjects() {
  const [projects, setProjects] = useState<SavedProject[]>(() => readLocalProjects());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!hasSupabaseRest) return;
      setLoading(true);
      try {
        const data = await supabaseRest<SavedProject[]>(
          'projects?select=id,title,prompt,code,creation_type,created_at,updated_at&order=updated_at.desc'
        );

        if (!active) return;
        if (Array.isArray(data)) {
          const localMap = new Map(readLocalProjects().map(p => [p.id, p]));
          const merged = data.map(p => {
            const local = localMap.get(p.id);
            return repairSavedProject({
              ...p,
              files: local?.files,
              messages: local?.buildMessages ?? local?.messages,
              buildMessages: local?.buildMessages ?? local?.messages,
              planMessages: local?.planMessages,
            });
          });
          setProjects(merged);
          writeLocalProjects(merged);
        }
      } catch {
        // Fall back silently to locally persisted projects
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const saveProject = useCallback(async ({
    prompt,
    code,
    files,
    creationType,
    existingId,
    title: customTitle,
    messages,
    buildMessages,
    planMessages,
  }: SaveInput): Promise<SavedProject | null> => {
    setError('');
    const now = new Date().toISOString();
    const title = customTitle?.trim() || deriveTitle(prompt, creationType);
    const resolvedBuildMessages = buildMessages ?? messages;

    if (hasSupabaseRest) {
      try {
        if (existingId) {
          const rows = await supabaseRest<SavedProject[]>(
            `projects?id=eq.${encodeURIComponent(existingId)}&select=*`,
            {
              method: 'PATCH',
              headers: { Prefer: 'return=representation' },
              body: JSON.stringify({ prompt, code, updated_at: now }),
            }
          );
          const data = Array.isArray(rows) ? rows[0] : null;
          if (data) {
            let saved: SavedProject | null = null;
            setProjects(prev => {
              const existing = prev.find(p => p.id === existingId);
              const nextBuild = resolvedBuildMessages ?? existing?.buildMessages ?? existing?.messages;
              const nextPlan = planMessages ?? existing?.planMessages;
              saved = {
                ...data,
                files: files ?? existing?.files,
                messages: nextBuild,
                buildMessages: nextBuild,
                planMessages: nextPlan,
              };
              const next = prev.map(p => (p.id === saved!.id ? saved! : p));
              writeLocalProjects(next);
              return next;
            });
            if (saved) return saved;
          }
        } else {
          const rows = await supabaseRest<SavedProject[]>('projects?select=*', {
            method: 'POST',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({ title, prompt, code, creation_type: creationType }),
          });
          const data = Array.isArray(rows) ? rows[0] : null;
          if (data) {
            const saved: SavedProject = {
              ...data,
              files,
              messages: resolvedBuildMessages,
              buildMessages: resolvedBuildMessages,
              planMessages: planMessages ?? [],
            };
            setProjects(prev => {
              const next = [saved, ...prev];
              writeLocalProjects(next);
              return next;
            });
            return saved;
          }
        }
      } catch {
        // Fallback to localStorage below
      }
    }

    if (existingId) {
      let updated: SavedProject | null = null;
      setProjects(prev => {
        const next = prev.map(p => {
          if (p.id !== existingId) return p;
          const nextBuild = resolvedBuildMessages ?? p.buildMessages ?? p.messages;
          const nextPlan = planMessages ?? p.planMessages;
          updated = {
            ...p,
            prompt,
            code,
            files: files ?? p.files,
            updated_at: now,
            messages: nextBuild,
            buildMessages: nextBuild,
            planMessages: nextPlan,
          };
          return updated;
        });
        writeLocalProjects(next);
        return next;
      });
      if (updated) return updated;
    }

    const localSaved: SavedProject = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      prompt,
      code,
      files,
      creation_type: creationType,
      created_at: now,
      updated_at: now,
      messages: resolvedBuildMessages ?? [],
      buildMessages: resolvedBuildMessages ?? [],
      planMessages: planMessages ?? [],
    };
    setProjects(prev => {
      const next = [localSaved, ...prev];
      writeLocalProjects(next);
      return next;
    });
    return localSaved;
  }, []);

  const updateProjectMessages = useCallback((id: string, messages: ChatMessage[]) => {
    const now = new Date().toISOString();
    setProjects(prev => {
      const next = prev.map(p =>
        p.id === id ? { ...p, messages, buildMessages: messages, updated_at: now } : p
      );
      writeLocalProjects(next);
      return next;
    });
  }, []);

  const updateProjectPlanMessages = useCallback((id: string, planMessages: PlanMessage[]) => {
    const now = new Date().toISOString();
    setProjects(prev => {
      const next = prev.map(p =>
        p.id === id ? { ...p, planMessages, updated_at: now } : p
      );
      writeLocalProjects(next);
      return next;
    });
  }, []);

  const deleteProject = useCallback(async (id: string): Promise<boolean> => {
    setError('');
    if (hasSupabaseRest) {
      try {
        await supabaseRest(`projects?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch {
        // continue with local delete
      }
    }
    setProjects(prev => {
      const next = prev.filter(p => p.id !== id);
      writeLocalProjects(next);
      return next;
    });
    return true;
  }, []);

  const renameProject = useCallback(async (id: string, title: string): Promise<boolean> => {
    setError('');
    const now = new Date().toISOString();
    if (hasSupabaseRest) {
      try {
        await supabaseRest(`projects?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ title, updated_at: now }),
        });
      } catch {
        // continue with local rename
      }
    }
    setProjects(prev => {
      const next = prev.map(p => (p.id === id ? { ...p, title, updated_at: now } : p));
      writeLocalProjects(next);
      return next;
    });
    return true;
  }, []);

  return {
    projects,
    loading,
    error,
    saveProject,
    updateProjectMessages,
    updateProjectPlanMessages,
    deleteProject,
    renameProject,
  };
}
