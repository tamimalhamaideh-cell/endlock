/**
 * studioPreferences.ts — Endlock Studio
 * Persisted global workspace preferences synced across Lobby, Studio Workspace, Voice Engine,
 * and Autonomous Co-Founder without any manual API key fields.
 */

export type PreferredViewportMode = 'desktop' | 'phone';
export type SpeechSpeedMultiplier = 0.9 | 1.0 | 1.15;
export type DefaultCoFounderStyle = 'ask' | 'plan-together' | 'full-privilege';

export interface EndlockStudioPreferences {
  defaultViewport: PreferredViewportMode;
  speechSpeed: SpeechSpeedMultiplier;
  handsFreeAutoListen: boolean;
  defaultControlMode: DefaultCoFounderStyle;
  freeOnlyMode: true;
}

export const STUDIO_PREFS_STORAGE_KEY = 'endlock_studio_prefs_v1';
export const STUDIO_PREFS_CHANGE_EVENT = 'endlock:studio-prefs-changed';

const DEFAULT_STUDIO_PREFERENCES: EndlockStudioPreferences = {
  defaultViewport: 'desktop',
  speechSpeed: 1.0,
  handsFreeAutoListen: false,
  defaultControlMode: 'ask',
  freeOnlyMode: true,
};

function sanitizePreferences(raw: unknown): EndlockStudioPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_STUDIO_PREFERENCES };
  }
  const rec = raw as Partial<EndlockStudioPreferences>;
  const defaultViewport: PreferredViewportMode =
    rec.defaultViewport === 'phone' ? 'phone' : 'desktop';
  const speechSpeed: SpeechSpeedMultiplier =
    rec.speechSpeed === 0.9 || rec.speechSpeed === 1.15 ? rec.speechSpeed : 1.0;
  const handsFreeAutoListen = Boolean(rec.handsFreeAutoListen);
  const defaultControlMode: DefaultCoFounderStyle =
    rec.defaultControlMode === 'plan-together' || rec.defaultControlMode === 'full-privilege'
      ? rec.defaultControlMode
      : 'ask';

  return {
    defaultViewport,
    speechSpeed,
    handsFreeAutoListen,
    defaultControlMode,
    freeOnlyMode: true,
  };
}

export function getStudioPreferences(): EndlockStudioPreferences {
  if (typeof localStorage === 'undefined') {
    return { ...DEFAULT_STUDIO_PREFERENCES };
  }
  try {
    const raw = localStorage.getItem(STUDIO_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STUDIO_PREFERENCES };
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_STUDIO_PREFERENCES };
  }
}

export function saveStudioPreferences(
  patch: Partial<Omit<EndlockStudioPreferences, 'freeOnlyMode'>>
): EndlockStudioPreferences {
  const current = getStudioPreferences();
  const next = sanitizePreferences({ ...current, ...patch, freeOnlyMode: true });
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STUDIO_PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent(STUDIO_PREFS_CHANGE_EVENT, { detail: next })
      );
    } catch {
      // ignore event dispatch errors
    }
  }
  return next;
}

export function subscribeStudioPreferences(
  listener: (prefs: EndlockStudioPreferences) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onUpdate = () => listener(getStudioPreferences());
  window.addEventListener(STUDIO_PREFS_CHANGE_EVENT, onUpdate);
  window.addEventListener('storage', onUpdate);
  return () => {
    window.removeEventListener(STUDIO_PREFS_CHANGE_EVENT, onUpdate);
    window.removeEventListener('storage', onUpdate);
  };
}
