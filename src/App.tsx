import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { AlertCircle, X, RotateCcw, Play, Maximize, Minimize, Code2, Monitor, Check, Undo2, Sparkles, KeyRound, Zap, Download, Rocket, History, Info, ChevronDown, HelpCircle, ArrowRight, ArrowLeft, Flame, Square, Copy, FileCode2, SlidersHorizontal, CheckCircle2, Loader2, Clock, LogIn, LogOut, Mail, ShieldCheck, Trophy, Target, Vote, Medal, Award, Lock, Flag, Bot, Crown, Compass, Layers, Gift, Dna, Globe, RefreshCw, ListChecks, Cpu } from 'lucide-react';
import { LandingPage } from '@/components/LandingPage';
import { InfoSafetyModal } from '@/components/InfoSafetyModal';
import { DashboardSidebar, type SidebarMode } from '@/components/DashboardSidebar';
import { PreviewFrame } from '@/components/PreviewFrame';
import { CodeEditor } from '@/components/CodeEditor';
import { PlanTab } from '@/components/PlanTab';
import { SocialFeed } from '@/components/SocialFeed';
import { ProjectsTab } from '@/components/ProjectsTab';
import { ChannelView } from '@/components/ChannelView';
import { PlayArcadeView } from '@/components/PlayArcadeView';
import { SettingsModal } from '@/components/SettingsModal';
import { PublishModal } from '@/components/PublishModal';
import { WelcomeModal } from '@/components/WelcomeModal';
import { ByokApiKeyModal } from '@/components/ByokApiKeyModal';
import { AdRewardModal, BannerAdSlot } from '@/components/AdRewardModal';
import { FeedbackModal } from '@/components/FeedbackModal';
import { GitHubSyncModal } from '@/components/GitHubSyncModal';
import { SecretsModal } from '@/components/SecretsModal';
import { ShareDropdown } from '@/components/ShareDropdown';
import { BuildHealthModal } from '@/components/BuildHealthModal';
import { ENDLOCK_TOUR_STORAGE_KEY } from '@/components/GhostTourOverlay';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { PWAInstallButton, OfflineIndicator } from '@/components/PWAInstallButton';
import { enhanceUserPrompt, QUICK_POLISH_CHIPS } from '@/utils/promptEnhancer';
import { autoFixBuildHealthIssues, scanBuildHealth, type BuildHealthReport } from '@/utils/buildHealthScanner';
import {
  DEMO_SHOWREEL_BUNDLED_HTML,
  DEMO_SHOWREEL_FILES,
  DEMO_SHOWREEL_PROMPT,
} from '@/utils/demoShowreel';
import type { BrandVibeId } from '@/utils/brandVibes';
import { getCreatorSecretKeyNames } from '@/utils/creatorSecrets';
import { LANGUAGES, useLanguage } from '@/i18n/LanguageContext';
import { TOUR_TRANSLATIONS } from '@/i18n/tourTranslations';
import { useProjects } from '@/hooks/useProjects';
import { useCreatorChannel } from '@/hooks/useCreatorChannel';
import {
  buildSprintPrompt,
  decomposePromptIntoSprints,
  extractProjectMapJson,
  generateCode,
  generatePlan,
  getByokProviderLabel,
  getSelectedModelTier,
  getStoredByokConfig,
  isComplexMultiFeaturePrompt,
  isCreditOrQuotaError,
  isGameBuildPrompt,
  isTransientRateLimitError,
  isValidRealEmail,
  mergePlanBullets,
  setSelectedModelTier,
  subscribeQuotaUpdates,
  type BuildActivityInput,
  type ByokConfig,
  type ClarifyingQuestion,
  type DirectorCheckpoint,
  type DirectorSprint,
  type FrontierModelId,
  type ProjectMapBrain,
} from '@/services/aiService';
import {
  buildUnstoppableEvolvePrompt,
  bundleUnstoppableGame,
  createDailyChallengeForDate,
  getLocalDateKey,
  runUnstoppablePipeline,
  UNSTOPPABLE_FILES,
  UNSTOPPABLE_GENRE_PRESETS,
  UNSTOPPABLE_SEVEN_ENGINES,
  UNSTOPPABLE_STAGE_DEFS,
  type FileVerificationMeta,
  type PipelineStageState,
  type QALoopReport,
  type UnstoppableFileName,
} from '@/services/unstoppableEngine';
import {
  addBuildCredits,
  calculatePromptCost,
  checkAndApplyDailyCreditReset,
  deductBuildCredits,
  formatCredits,
  getStoredBuildCredits,
  subscribeBuildCreditUpdates,
} from '@/utils/buildCredits';
import { ZERO_TRUST_IFRAME_SANDBOX } from '@/utils/gameRuntimeHelpers';
import {
  bundleVirtualFiles,
  sanitizeHtmlPreview,
  sanitizeVirtualFiles,
  sortVirtualPaths,
} from '@/utils/virtualBundler';
import {
  buildLiveAppShareUrl,
  clearShareParamsFromUrl,
  copyTextToClipboard,
  parseSharedProjectFromLocation,
  prepareStandalonePlayHtml,
  type SharedAppData,
} from '@/utils/shareLink';
import { sanitizeEndlockAppId } from '@/utils/endlockDbScript';
import { buildProjectZipBlob } from '@/utils/projectExport';
import type {
  BuildActivityEntry,
  BuildChecklistStep,
  BuildStepId,
  ChatMessage,
  CreationType,
  PlanMessage,
  ProjectVersionSnapshot,
  PromptAttachment,
  PublishedProject,
  SavedProject,
  TabId,
  VirtualFiles,
} from '@/types';

const BUILD_STEP_DEFINITIONS: { id: BuildStepId; label: string }[] = [
  { id: 'inspect', label: 'Inspecting request & routing engine' },
  { id: 'design', label: 'Connecting to fast single-pass AI stream' },
  { id: 'write', label: 'Writing modular HTML, CSS & JS files' },
  { id: 'verify', label: 'Verifying syntax & live preview bundle' },
  { id: 'done', label: 'Done' },
];

const BUILD_STEP_ORDER: Record<BuildStepId, number> = {
  inspect: 0,
  design: 1,
  write: 2,
  verify: 3,
  done: 4,
};

function createInitialBuildSteps(now = Date.now()): BuildChecklistStep[] {
  return BUILD_STEP_DEFINITIONS.map((def, idx) => ({
    id: def.id,
    label: def.label,
    status: idx === 0 ? 'in_progress' : 'pending',
    ...(idx === 0 ? { startedAt: now } : {}),
  }));
}

const CREATION_KEY = 'endlock_creation_type';
const VERSION_HISTORY_KEY = 'endlock_version_history_v1';
const MAX_VERSION_SNAPSHOTS = 15;

const LOBBY_VIBES: Record<'game' | 'app', string[]> = {
  game: ['Cyberpunk', 'Realistic 3D', 'Twilight', 'Emerald', 'Desert', 'Retro Arcade'],
  app: ['Clean SaaS', 'Dark Glass', 'Minimalist', 'Editorial', 'Warm Craft', 'Playful'],
};

const LOBBY_FEATURES: Record<'game' | 'app', string[]> = {
  game: ['Online Multiplayer', 'Global Leaderboard', 'AI Textures', '3D GLB Models', 'Realistic Lighting', 'Sound Effects'],
  app: ['Live Charts', 'AI Assistant', 'Cloud Database', 'Custom AI Logos', 'CSV Export', 'Global Leaderboard'],
};

const LOBBY_STARTERS: Record<'game' | 'app', Array<{ label: string; prompt: string }>> = {
  game: [
    {
      label: '3D Night Stadium Soccer',
      prompt: 'Build a 3D night stadium football game with realistic lighting, smooth WASD controls, Space power-shot, diving goalkeepers, and a global leaderboard.',
    },
    {
      label: 'Cyberpunk Arena Shooter',
      prompt: 'Build a 3D cyberpunk third-person arena shooter with AI-generated neon textures, robot GLB enemy models, crosshair, waves, and online multiplayer rooms.',
    },
    {
      label: 'Sunset Drift Racer',
      prompt: 'Build a 3D sunset drift racing game with realistic PBR asphalt, nitro boost, checkpoints, lap timer, sound effects, and a top-10 global leaderboard.',
    },
  ],
  app: [
    {
      label: 'Revenue & CRM Dashboard',
      prompt: 'Build a clean SaaS revenue and CRM dashboard with KPI cards, interactive charts, a Kanban deal pipeline, search filters, and CSV export.',
    },
    {
      label: 'Boutique Storefront',
      prompt: 'Build a modern e-commerce storefront with custom AI-generated product logos, category filters, quick-view modal, and a working slide-over cart.',
    },
    {
      label: 'AI Study Workspace',
      prompt: 'Build a sleek AI study workspace with markdown notes, an AI tutor assistant, interactive flashcards, and a live streak leaderboard.',
    },
  ],
};

function genId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function readAllVersionHistories(): Record<string, ProjectVersionSnapshot[]> {
  try {
    const raw = localStorage.getItem(VERSION_HISTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, ProjectVersionSnapshot[]>;
    }
  } catch {
    // ignore corrupted storage
  }
  return {};
}

function writeAllVersionHistories(map: Record<string, ProjectVersionSnapshot[]>): void {
  try {
    localStorage.setItem(VERSION_HISTORY_KEY, JSON.stringify(map));
  } catch {
    // Trim oldest entries across projects if localStorage quota is tight
    try {
      const trimmed: Record<string, ProjectVersionSnapshot[]> = {};
      for (const [k, list] of Object.entries(map)) {
        trimmed[k] = list.slice(-5);
      }
      localStorage.setItem(VERSION_HISTORY_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore storage failure
    }
  }
}

function getScopedVersionHistory(scopeKey: string): ProjectVersionSnapshot[] {
  const all = readAllVersionHistories();
  return Array.isArray(all[scopeKey]) ? all[scopeKey] : [];
}

const CHALLENGE_RULE_STORAGE_KEY = 'endlock_active_challenge_rule';
const CHALLENGE_USED_STORAGE_KEY = 'endlock_challenge_used_by_date';
const CHALLENGE_REWARDS_STORAGE_KEY = 'endlock_challenge_rewards_claimed';
const CHALLENGE_RECEIPTS_STORAGE_KEY = 'endlock_challenge_reward_receipts_v1';
const ONBOARDING_STORAGE_KEY = 'endlock_onboarded_v1';
const STUDIO_AUTOSAVE_KEY = 'endlock_studio_autosave_v1';
const ABUSE_REPORTS_STORAGE_KEY = 'endlock_abuse_reports';
const DAILY_CHALLENGE_MAX_PROMPTS = 1;
const DAILY_CHALLENGE_MAX_WORDS = 120;
const PUTER_BUSY_RETRY_MESSAGE =
  'Puter.js is temporarily busy. Wait a few seconds and click Retry — your Puter.js access is unlimited.';

interface ActiveChallengeRule {
  dateKey: string;
  title: string;
  ruleLabel: string;
  maxPrompts: number;
  promptsUsed: number;
  maxWords: number;
  mode: 'game' | 'app';
}

interface ChallengeRewardReceipt {
  dateKey: string;
  rank: number;
  amount: number;
  entryId: string;
  creatorKey: string;
  digest: string;
  claimedAt: number;
}

interface DirectorMissionState {
  mode: 'app' | 'game';
  originalPrompt: string;
  sprints: DirectorSprint[];
  checkpoints: DirectorCheckpoint[];
  projectMapJson: string;
  projectMap: ProjectMapBrain | null;
  running: boolean;
  currentSprintIndex: number;
  startedAt: number;
  completedAt?: number;
  dismissed?: boolean;
}

interface RunGenerationOptions {
  skipClarification?: boolean;
  displayPrompt?: string;
  skipCreditDeduct?: boolean;
  skipUserMessage?: boolean;
  baseCode?: string;
  baseFiles?: VirtualFiles;
  skipDirectorDecompose?: boolean;
  sprintTimeoutMs?: number;
}

interface RunGenerationResult {
  ok: boolean;
  code?: string;
  files?: VirtualFiles;
  error?: string;
  cancelled?: boolean;
}

async function computeSha256Hex(payload: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
      return Array.from(new Uint8Array(buf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fall through to deterministic fallback hash when SubtleCrypto is unavailable
  }
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function readChallengeRewardReceipts(): Record<string, ChallengeRewardReceipt> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CHALLENGE_RECEIPTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, ChallengeRewardReceipt>;
    }
  } catch {
    // ignore corrupted receipts
  }
  return {};
}

function writeChallengeRewardReceipts(map: Record<string, ChallengeRewardReceipt>): void {
  try {
    localStorage.setItem(CHALLENGE_RECEIPTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage failure
  }
}

function getExactCountdownToMidnight(now = new Date()): { hours: number; minutes: number; seconds: number } {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const totalSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { hours, minutes, seconds };
}

function getChallengeRewardForRank(rank: number): number {
  if (rank === 1) return 6;
  if (rank === 2) return 4;
  if (rank === 3) return 2;
  return 1;
}

function countPromptWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function readNumericDateMap(key: string): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
      }
      return out;
    }
  } catch {
    // ignore storage parse failure
  }
  return {};
}

function readActiveChallengeRule(dateKey: string): ActiveChallengeRule | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CHALLENGE_RULE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveChallengeRule>;
    if (!parsed || parsed.dateKey !== dateKey) {
      localStorage.removeItem(CHALLENGE_RULE_STORAGE_KEY);
      return null;
    }
    const usedMap = readNumericDateMap(CHALLENGE_USED_STORAGE_KEY);
    const persistedUsed = Math.max(
      typeof parsed.promptsUsed === 'number' && Number.isFinite(parsed.promptsUsed) ? parsed.promptsUsed : 0,
      usedMap[dateKey] ?? 0
    );
    return {
      dateKey,
      title: typeof parsed.title === 'string' ? parsed.title : 'Daily Challenge',
      ruleLabel: typeof parsed.ruleLabel === 'string' ? parsed.ruleLabel : 'Build a game in 1 prompt',
      maxPrompts: typeof parsed.maxPrompts === 'number' && parsed.maxPrompts > 0 ? parsed.maxPrompts : DAILY_CHALLENGE_MAX_PROMPTS,
      promptsUsed: persistedUsed,
      maxWords: typeof parsed.maxWords === 'number' && parsed.maxWords > 0 ? parsed.maxWords : DAILY_CHALLENGE_MAX_WORDS,
      mode: parsed.mode === 'app' ? 'app' : 'game',
    };
  } catch {
    return null;
  }
}

function saveAbuseReport(entry: { appTitle: string; reason: string; details: string; source: string }): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(ABUSE_REPORTS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? list.slice(-49) : [];
    next.push({
      id: genId(),
      appTitle: entry.appTitle.slice(0, 120),
      reason: entry.reason.slice(0, 80),
      details: entry.details.slice(0, 400),
      source: entry.source,
      createdAt: new Date().toISOString(),
    });
    localStorage.setItem(ABUSE_REPORTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failure
  }
}

interface StudioTourStep {
  id: string;
  target: string;
  title: string;
  sectionLabel: string;
  description: string;
  whatToDo: string[];
  fallbackHint?: string;
  section?: 'fast' | 'unstoppable' | 'challenge';
  accent: string;
  Icon: typeof Compass;
}

const STUDIO_TOUR_STEPS: StudioTourStep[] = [
  {
    id: 'app-builder',
    target: 'nav-app-builder',
    title: 'App Builder & Creation Lobby',
    sectionLabel: '💻 App Builder',
    description:
      'Your starting studio for websites, dashboards, shops, and 2D games — no coding needed.',
    whatToDo: [
      'Type what you want to build in plain everyday words.',
      'Pick a style and features you like, then click Start Building.',
      'Send follow-up edits anytime while your live preview stays open.',
    ],
    section: 'fast',
    accent: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/15',
    Icon: Monitor,
  },
  {
    id: 'unstoppable',
    target: 'nav-unstoppable',
    title: 'Unstoppable Engine (Game Builder)',
    sectionLabel: '🔥 Unstoppable Engine',
    description:
      'Build full 3D games with realistic lighting, smooth movement, physics, and smart AI players.',
    whatToDo: [
      'Pick a game starter preset or write your own 3D game idea.',
      'Click Enhance to sharpen your idea, then press Launch Build.',
      'Use Tweak Physics, Evolve Game, or AI Test to refine your game.',
    ],
    section: 'unstoppable',
    accent: 'text-orange-300 border-orange-400/35 bg-orange-500/15',
    Icon: Flame,
  },
  {
    id: 'challenge',
    target: 'nav-challenge',
    title: 'Daily Challenge & Vote Arena',
    sectionLabel: '🏆 Challenge & Vote',
    description:
      'A brand-new creative challenge starts automatically every midnight (12:00 AM).',
    whatToDo: [
      "Open Today's Challenge & Build and click Start Challenge.",
      'Play community entries and vote for your favorites in Tab 2.',
      'Check the Leaderboard in Tab 3 to claim rank rewards (+6 / +4 / +2 / +1).',
    ],
    section: 'challenge',
    accent: 'text-amber-300 border-amber-400/35 bg-amber-500/15',
    Icon: Trophy,
  },
  {
    id: 'credits',
    target: 'credit-wallet',
    title: 'Shared Credit Wallet',
    sectionLabel: '⚡ Shared Wallet',
    description:
      'One shared balance powers both App Builder and Unstoppable Engine. Long multi-step builds still cost just one prompt.',
    whatToDo: [
      'Small edits cost fewer credits (1–2); bigger new builds cost 3–6.',
      'Your Puter.js account keeps AI access running with no token cap.',
      'If your credits ever reach 0, watch a quick ad for +3 extra credits.',
    ],
    accent: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/15',
    Icon: Zap,
  },
  {
    id: 'ai-test',
    target: 'ai-test',
    title: 'Automatic AI Test',
    sectionLabel: '🤖 AI Test',
    description:
      'Let the studio inspect your buttons, screens, game controls, and layout before you share.',
    whatToDo: [
      'Build any app or 3D game, then click AI Test above the preview.',
      'Watch it check every screen, button, and canvas interaction.',
      'If it spots a bug, click Auto-Fix to repair it in one step.',
    ],
    fallbackHint: 'Visible inside App Builder and Unstoppable Engine right after your first build.',
    accent: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/15',
    Icon: Bot,
  },
  {
    id: 'export',
    target: 'export-project',
    title: 'Save, Share & Export',
    sectionLabel: '🚀 Export & Share',
    description:
      'Your work is safely auto-saved as you create. Share or download whenever you are ready.',
    whatToDo: [
      'Copy a safe live play link or push your code to GitHub.',
      'Download a ZIP copy to keep or host anywhere you like.',
      'Click Publish to showcase your project in the community arena.',
    ],
    fallbackHint: 'Available in both App Builder and Unstoppable Engine toolbars.',
    accent: 'text-violet-300 border-violet-400/35 bg-violet-500/15',
    Icon: Download,
  },
];

function StudioGuidedTour({
  active,
  replayNonce,
  studioSection,
  onSwitchSection,
  onComplete,
}: {
  active: boolean;
  replayNonce: number;
  studioSection: 'fast' | 'unstoppable' | 'challenge';
  onSwitchSection: (next: 'fast' | 'unstoppable' | 'challenge') => void;
  onComplete: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (active) setStepIndex(0);
  }, [active, replayNonce]);

  const step = STUDIO_TOUR_STEPS[Math.min(stepIndex, STUDIO_TOUR_STEPS.length - 1)];

  const finishTour = useCallback(() => {
    try {
      localStorage.setItem(ENDLOCK_TOUR_STORAGE_KEY, 'done');
    } catch {
      // ignore storage failure
    }
    onComplete();
  }, [onComplete]);

  const goToStep = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(STUDIO_TOUR_STEPS.length - 1, nextIndex));
      const nextStep = STUDIO_TOUR_STEPS[clamped];
      if (nextStep.section && nextStep.section !== studioSection) {
        onSwitchSection(nextStep.section);
      }
      setStepIndex(clamped);
    },
    [onSwitchSection, studioSection]
  );

  useEffect(() => {
    if (!active) {
      setRect(null);
      return;
    }
    const measure = () => {
      const nodes = Array.from(document.querySelectorAll(`[data-tour="${step.target}"]`));
      const visible = nodes.find(el => {
        const r = el.getBoundingClientRect();
        return r.width > 4 && r.height > 4;
      });
      setRect(visible ? visible.getBoundingClientRect() : null);
    };
    measure();
    const raf = window.requestAnimationFrame(measure);
    const t1 = window.setTimeout(measure, 140);
    const t2 = window.setTimeout(measure, 360);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [active, step.target, studioSection]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishTour();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (stepIndex >= STUDIO_TOUR_STEPS.length - 1) finishTour();
        else goToStep(stepIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (stepIndex > 0) goToStep(stepIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, stepIndex, finishTour, goToStep]);

  if (!active) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardWidth = Math.min(390, vw - 24);
  const pad = 6;

  let cardStyle: { top: number; left: number; width: number };
  if (rect) {
    const preferBelow = rect.bottom + 260 <= vh || rect.top < 220;
    const rawTop = preferBelow ? rect.bottom + 14 : Math.max(16, rect.top - 252);
    const rawLeft = rect.left + rect.width / 2 - cardWidth / 2;
    cardStyle = {
      top: Math.max(16, Math.min(vh - 260, rawTop)),
      left: Math.max(12, Math.min(vw - cardWidth - 12, rawLeft)),
      width: cardWidth,
    };
  } else {
    cardStyle = {
      top: Math.max(24, Math.round((vh - 270) / 2)),
      left: Math.max(12, Math.round((vw - cardWidth) / 2)),
      width: cardWidth,
    };
  }

  const StepIcon = step.Icon;
  const isLast = stepIndex === STUDIO_TOUR_STEPS.length - 1;
  const progressPct = Math.round(((stepIndex + 1) / STUDIO_TOUR_STEPS.length) * 100);

  return (
    <div className="fixed inset-0 z-[120]" role="dialog" aria-modal="true" aria-labelledby="studio-tour-title">
      <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-[2px]" onClick={finishTour} />

      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl border-2 border-cyan-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.45),0_0_24px_rgba(34,211,238,0.45)] transition-all duration-200"
          style={{
            top: Math.max(4, rect.top - pad),
            left: Math.max(4, rect.left - pad),
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
          }}
        />
      )}

      <div
        className="fixed overflow-hidden rounded-2xl border border-cyan-400/35 bg-slate-900/95 text-slate-100 shadow-2xl shadow-black/70 backdrop-blur-xl transition-all duration-200"
        style={cardStyle}
      >
        <div className="h-1 w-full bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-violet-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${step.accent}`}>
                <StepIcon size={17} />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  {step.sectionLabel} · <span className="tabular-nums">{stepIndex + 1} / {STUDIO_TOUR_STEPS.length}</span>
                </div>
                <h2 id="studio-tour-title" className="text-sm font-extrabold tracking-tight text-white">
                  {step.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={finishTour}
              aria-label="Close studio tour"
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X size={15} />
            </button>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-300">{step.description}</p>

          {step.whatToDo.length > 0 && (
            <div className="mt-3 rounded-xl border border-slate-800/90 bg-slate-950/70 px-3 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                What to do here
              </div>
              <ol className="mt-1.5 space-y-1 text-[11px] leading-snug text-slate-200">
                {step.whatToDo.map((line, i) => (
                  <li key={`${step.id}-do-${i}`} className="flex items-start gap-2">
                    <span className="mt-px shrink-0 font-bold text-cyan-300 tabular-nums">{i + 1}.</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {!rect && step.fallbackHint && (
            <p className="mt-2.5 rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2 text-[11px] text-slate-400">
              {step.fallbackHint}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800 pt-3.5">
            <div className="flex items-center gap-1.5" aria-label="Tour steps">
              {STUDIO_TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Go to step ${idx + 1}: ${s.title}`}
                  onClick={() => goToStep(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIndex
                      ? 'w-5 bg-gradient-to-r from-emerald-400 to-cyan-400'
                      : idx < stepIndex
                        ? 'w-1.5 bg-cyan-500/60'
                        : 'w-1.5 bg-slate-700 hover:bg-slate-500'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={finishTour}
                className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 transition-colors hover:text-white"
              >
                Skip
              </button>
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => goToStep(stepIndex - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft size={11} />
                  <span>Back</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => (isLast ? finishTour() : goToStep(stepIndex + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-500 via-cyan-500 to-violet-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 transition-all hover:brightness-110"
              >
                <span>{isLast ? 'Finish Tour' : 'Next'}</span>
                {!isLast && <ArrowRight size={11} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StudioMissionChecklist({
  mission,
  onRetrySprint,
  onRestoreCheckpoint,
  onDismiss,
}: {
  mission: DirectorMissionState | null;
  onRetrySprint: (sprintIndex: number) => void;
  onRestoreCheckpoint: (checkpoint: DirectorCheckpoint) => void;
  onDismiss: () => void;
}) {
  const [showBrain, setShowBrain] = useState(false);
  if (!mission || mission.dismissed) return null;

  const doneCount = mission.sprints.filter(s => s.status === 'done').length;
  const totalCount = mission.sprints.length;
  const allDone = doneCount === totalCount && !mission.running;

  return (
    <div className="shrink-0 border-b border-slate-800/90 bg-slate-900/95 px-3.5 py-2.5 text-slate-100 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <ListChecks size={14} className={allDone ? 'shrink-0 text-emerald-400' : 'shrink-0 text-cyan-400'} />
          <span className="font-bold text-white">Studio Mission Checklist</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-semibold tabular-nums text-cyan-300">
            {doneCount}/{totalCount} sprints
          </span>
          {mission.running && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                <Loader2 size={11} className="animate-spin" />
                <span>Building Sprint {Math.min(mission.currentSprintIndex + 1, totalCount)}</span>
              </span>
            </>
          )}
          {allDone && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-[11px] font-medium text-emerald-300">Mission complete · 1 credit charge</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {mission.projectMapJson && (
            <button
              type="button"
              onClick={() => setShowBrain(prev => !prev)}
              aria-expanded={showBrain}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950/80 px-2 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white"
            >
              <FileCode2 size={11} className="text-cyan-400" />
              <span>PROJECT_MAP.json</span>
            </button>
          )}
          {!mission.running && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss mission checklist"
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
        {mission.sprints.map(sprint => {
          const checkpoint = mission.checkpoints.find(c => c.sprintIndex === sprint.index);
          const glyph =
            sprint.status === 'done'
              ? '[✓]'
              : sprint.status === 'running'
                ? '[⚡]'
                : sprint.status === 'failed'
                  ? '[!]'
                  : '[⏳]';
          const statusCls =
            sprint.status === 'done'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
              : sprint.status === 'running'
                ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100'
                : sprint.status === 'failed'
                  ? 'border-rose-500/45 bg-rose-500/12 text-rose-200'
                  : 'border-slate-800 bg-slate-950/70 text-slate-400';
          return (
            <div
              key={sprint.id}
              title={sprint.error || sprint.goal}
              className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] transition-colors ${statusCls}`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="shrink-0 font-mono font-bold">{glyph}</span>
                <div className="min-w-0">
                  <div className="truncate font-semibold text-white">
                    {sprint.title.replace(/^Sprint \d+:\s*/, '')}
                  </div>
                  <div className="truncate text-[10px] opacity-80 tabular-nums">
                    {sprint.status === 'done' && typeof sprint.durationMs === 'number'
                      ? `Saved · ${(sprint.durationMs / 1000).toFixed(1)}s`
                      : sprint.status === 'running'
                        ? 'Running now…'
                        : sprint.status === 'failed'
                          ? sprint.error?.slice(0, 42) || 'Failed — retry ready'
                          : `Step ${sprint.index + 1} queued`}
                  </div>
                </div>
              </div>
              {!mission.running && sprint.status === 'failed' && (
                <button
                  type="button"
                  onClick={() => onRetrySprint(sprint.index)}
                  className="shrink-0 inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-rose-400"
                >
                  <RefreshCw size={10} />
                  <span>Retry</span>
                </button>
              )}
              {!mission.running && sprint.status === 'done' && checkpoint && (
                <button
                  type="button"
                  onClick={() => onRestoreCheckpoint(checkpoint)}
                  title={`Restore ${sprint.title} checkpoint`}
                  className="shrink-0 whitespace-nowrap rounded-md border border-white/15 bg-slate-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white"
                >
                  Restore
                </button>
              )}
            </div>
          );
        })}
      </div>

      {showBrain && mission.projectMapJson && (
        <pre className="mt-2 max-h-44 overflow-auto rounded-xl border border-slate-800 bg-slate-950/95 p-3 font-mono text-[10.5px] leading-relaxed text-cyan-200">
          {mission.projectMapJson}
        </pre>
      )}
    </div>
  );
}

export default function App() {
  const { showWelcome, setShowWelcome, language, setLanguage, hasChosen, t } = useLanguage();
  const {
    projects,
    loading: projectsLoading,
    error: projectsError,
    saveProject,
    updateProjectMessages,
    updateProjectPlanMessages,
    deleteProject,
    renameProject,
  } = useProjects();

  const {
    channelProfile,
    publishedProjects,
    projectVotes,
    commentLikes,
    analytics: channelAnalytics,
    updateChannelProfile,
    publishProject,
    updatePublishedProject,
    recordPlay,
    rateProject,
    recordShare,
    addComment: addPublishedComment,
    addCommentReply: addPublishedCommentReply,
    toggleCommentLike,
    editComment: editPublishedComment,
    deleteComment: deletePublishedComment,
    deletePublishedProject,
  } = useCreatorChannel();

  const [creationType, setCreationType] = useState<CreationType | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('build');
  const [studioSection, setStudioSection] = useState<'fast' | 'unstoppable' | 'challenge'>('fast');
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>('build');

  // Dedicated Unstoppable Engine (6-stage AAA 3D Game Studio) state
  const [unstoppablePrompt, setUnstoppablePrompt] = useState<string>(UNSTOPPABLE_GENRE_PRESETS[0].prompt);
  const [unstoppablePresetId, setUnstoppablePresetId] = useState<string>(UNSTOPPABLE_GENRE_PRESETS[0].id);
  const [unstoppableRunning, setUnstoppableRunning] = useState(false);
  const [unstoppableElapsedMs, setUnstoppableElapsedMs] = useState(0);
  const [unstoppableStages, setUnstoppableStages] = useState<PipelineStageState[]>(() =>
    UNSTOPPABLE_STAGE_DEFS.map(d => ({ id: d.id, status: 'pending', detail: d.outputs }))
  );
  const [unstoppableFiles, setUnstoppableFiles] = useState<Partial<Record<UnstoppableFileName, string>>>({});
  const [unstoppableFileMeta, setUnstoppableFileMeta] = useState<Partial<Record<UnstoppableFileName, FileVerificationMeta>>>({});
  const [unstoppableSelectedFile, setUnstoppableSelectedFile] = useState<UnstoppableFileName>('GDD.json');
  const [unstoppableView, setUnstoppableView] = useState<'preview' | 'files'>('files');
  const [unstoppableBundledHtml, setUnstoppableBundledHtml] = useState('');
  const [unstoppableProjectId, setUnstoppableProjectId] = useState<string | null>(null);
  const unstoppableProjectIdRef = useRef<string | null>(null);
  const [unstoppableIsFinal, setUnstoppableIsFinal] = useState(false);
  const [unstoppableShowTools, setUnstoppableShowTools] = useState(false);
  const [unstoppableQaLoops, setUnstoppableQaLoops] = useState<QALoopReport[]>([]);
  const [unstoppableProvider, setUnstoppableProvider] = useState('');
  const [unstoppableError, setUnstoppableError] = useState('');
  const [unstoppableCopiedFile, setUnstoppableCopiedFile] = useState(false);
  const unstoppableAbortRef = useRef<AbortController | null>(null);
  const unstoppableStartRef = useRef<number>(0);
  const unstoppablePreviewWrapRef = useRef<HTMLDivElement>(null);
  const [challengeDateKey, setChallengeDateKey] = useState<string>(() => getLocalDateKey());
  const challengeDateKeyRef = useRef<string>(challengeDateKey);
  challengeDateKeyRef.current = challengeDateKey;
  const dailyChallenge = useMemo(() => {
    const [y, m, d] = challengeDateKey.split('-').map(Number);
    return createDailyChallengeForDate(new Date(y, (m || 1) - 1, d || 1, 12, 0, 0));
  }, [challengeDateKey]);
  const [challengeTab, setChallengeTab] = useState<'today' | 'vote' | 'leaderboard'>('today');
  const [challengeVoteFilter, setChallengeVoteFilter] = useState<'all' | 'game' | 'app' | 'mine'>('all');
  const [challengeCountdown, setChallengeCountdown] = useState<{ hours: number; minutes: number; seconds: number }>(() =>
    getExactCountdownToMidnight()
  );
  const [activeChallengeRule, setActiveChallengeRule] = useState<ActiveChallengeRule | null>(() =>
    readActiveChallengeRule(getLocalDateKey())
  );
  const activeChallengeRuleRef = useRef<ActiveChallengeRule | null>(activeChallengeRule);
  activeChallengeRuleRef.current = activeChallengeRule;
  const [todayChallengePromptsUsed, setTodayChallengePromptsUsed] = useState<number>(() => {
    const map = readNumericDateMap(CHALLENGE_USED_STORAGE_KEY);
    return map[getLocalDateKey()] ?? 0;
  });
  const [claimedChallengeRewards, setClaimedChallengeRewards] = useState<Record<string, number>>(() =>
    readNumericDateMap(CHALLENGE_REWARDS_STORAGE_KEY)
  );
  const [challengeRewardReceipts, setChallengeRewardReceipts] = useState<Record<string, ChallengeRewardReceipt>>(() =>
    readChallengeRewardReceipts()
  );
  const claimedTodayRef = useRef<number>(claimedChallengeRewards[dailyChallenge.dateKey] ?? 0);
  const rewardClaimInFlightRef = useRef<string | null>(null);
  const [appDirectorMission, setAppDirectorMission] = useState<DirectorMissionState | null>(null);
  const [unstoppableDirectorMission, setUnstoppableDirectorMission] = useState<DirectorMissionState | null>(null);
  const unstoppableDirectorMissionRef = useRef<DirectorMissionState | null>(null);
  unstoppableDirectorMissionRef.current = unstoppableDirectorMission;
  const [showUnstoppableEngines, setShowUnstoppableEngines] = useState(false);
  const [studioAutoSavedAt, setStudioAutoSavedAt] = useState<number | null>(null);
  const [playerAbuseOpen, setPlayerAbuseOpen] = useState(false);
  const [playerAbuseReason, setPlayerAbuseReason] = useState('Malicious or phishing behavior');
  const [playerAbuseDetails, setPlayerAbuseDetails] = useState('');
  const [playerAbuseSent, setPlayerAbuseSent] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showInfoSafetyModal, setShowInfoSafetyModal] = useState(false);
  const [showPublish, setShowPublish] = useState(false);
  const [loading, setLoading] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [gameCode, setGameCode] = useState('');
  const [virtualFiles, setVirtualFiles] = useState<VirtualFiles>({});
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [hasGenerated, setHasGenerated] = useState(false);
  const [error, setError] = useState('');
  const [transitioning, setTransitioning] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [workspaceView, setWorkspaceView] = useState<'preview' | 'code'>('preview');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [showDeviceMenu, setShowDeviceMenu] = useState(false);
  const deviceMenuRef = useRef<HTMLDivElement>(null);
  const [showCreditsMenu, setShowCreditsMenu] = useState(false);
  const creditsMenuRef = useRef<HTMLDivElement>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLiveLink, setCopiedLiveLink] = useState(false);
  const [exportingToolbarZip, setExportingToolbarZip] = useState(false);
  const [sharedLiveApp, setSharedLiveApp] = useState<SharedAppData | null>(null);
  const [activeShowcaseProject, setActiveShowcaseProject] = useState<PublishedProject | null>(null);
  const [resolvingSharedApp, setResolvingSharedApp] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return (
      params.has('share') ||
      params.has('app') ||
      window.location.hash.includes('code=')
    );
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [streamingCode, setStreamingCode] = useState('');
  const [aiStatus, setAiStatus] = useState('');
  const [buildCredits, setBuildCredits] = useState<number>(() => getStoredBuildCredits());
  const [byokConfig, setByokConfig] = useState<ByokConfig | null>(() => getStoredByokConfig());
  const [selectedModel, setSelectedModel] = useState<FrontierModelId>(() => getSelectedModelTier());
  const [showByokModal, setShowByokModal] = useState(false);
  const [showAdRewardModal, setShowAdRewardModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackInitialTab, setFeedbackInitialTab] = useState<'submit' | 'inbox'>('submit');
  const [showGitHubModal, setShowGitHubModal] = useState(false);
  const [showSecretsModal, setShowSecretsModal] = useState(false);
  const [secretsCount, setSecretsCount] = useState<number>(() => getCreatorSecretKeyNames().length);
  const [puterUser, setPuterUser] = useState<{ uuid?: string; username: string; email?: string; is_temp?: boolean } | null>(null);
  const [puterEmail, setPuterEmail] = useState<string>('');
  const [puterEmailInput, setPuterEmailInput] = useState<string>('');
  const [puterAuthBusy, setPuterAuthBusy] = useState<boolean>(false);
  const [puterAuthError, setPuterAuthError] = useState<string>('');
  const [puterAuthPrompted, setPuterAuthPrompted] = useState<boolean>(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [changePuterEmailOpen, setChangePuterEmailOpen] = useState<boolean>(false);
  const [changeEmailDraft, setChangeEmailDraft] = useState<string>('');
  const [changeEmailBusy, setChangeEmailBusy] = useState<boolean>(false);
  const [changeEmailError, setChangeEmailError] = useState<string>('');
  const [rateLimitReached, setRateLimitReached] = useState(false);
  const [isTokenErrorBanner, setIsTokenErrorBanner] = useState(false);
  const [requiredRewardCost, setRequiredRewardCost] = useState<number | null>(null);
  const [hasPendingBuild, setHasPendingBuild] = useState(false);
  const [activeVibe, setActiveVibe] = useState<BrandVibeId | null>(null);
  const [showStudioTools, setShowStudioTools] = useState(false);
  const [selectedEditTarget, setSelectedEditTarget] = useState<string>('');
  const [showBuildHealthModal, setShowBuildHealthModal] = useState(false);
  const [buildHealthFixSummary, setBuildHealthFixSummary] = useState<string[]>([]);
  const [lobbyVibes, setLobbyVibes] = useState<string[]>([]);
  const [lobbyFeatures, setLobbyFeatures] = useState<string[]>([]);
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return !localStorage.getItem(ENDLOCK_TOUR_STORAGE_KEY);
    } catch {
      return false;
    }
  });
  const [tourReplayNonce, setTourReplayNonce] = useState(0);
  const handleReplayTour = useCallback(() => {
    setTourReplayNonce(n => n + 1);
    setTourOpen(true);
  }, []);
  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const rewardToastTimerRef = useRef<number | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [planMessages, setPlanMessages] = useState<PlanMessage[]>([]);
  const [activeActivities, setActiveActivities] = useState<BuildActivityEntry[]>([]);
  const [activeBuildSteps, setActiveBuildSteps] = useState<BuildChecklistStep[]>([]);
  const activeActivitiesRef = useRef<BuildActivityEntry[]>([]);
  const activeBuildStepsRef = useRef<BuildChecklistStep[]>([]);
  const buildStartedAtRef = useRef<number>(0);
  const chatMessagesRef = useRef<ChatMessage[]>([]);
  const planMessagesRef = useRef<PlanMessage[]>([]);
  const currentProjectIdRef = useRef<string | null>(null);
  currentProjectIdRef.current = currentProjectId;
  const workspaceRef = useRef<HTMLDivElement>(null);
  const generationAbortRef = useRef<AbortController | null>(null);
  const generationSeqRef = useRef(0);
  const planAbortRef = useRef<AbortController | null>(null);
  const planSeqRef = useRef(0);
  const lastPlanPromptRef = useRef('');
  const pendingBuildRef = useRef<{ prompt: string; attachments?: PromptAttachment[] } | null>(null);
  const pendingLandingBuildRef = useRef<{ prompt: string; attachments?: PromptAttachment[] } | null>(null);
  const pendingUnstoppableBuildRef = useRef<boolean>(false);
  const pendingAutoStartRef = useRef<{ prompt: string; attachments?: PromptAttachment[] } | null>(null);
  const pendingAfterAuthRef = useRef<
    | { kind: 'landing'; prompt: string; attachments?: PromptAttachment[] }
    | { kind: 'build'; prompt: string; attachments?: PromptAttachment[]; options?: RunGenerationOptions }
    | { kind: 'unstoppable' }
    | { kind: 'plan'; prompt: string }
    | null
  >(null);
  const isPuterAccountVerifiedRef = useRef<boolean>(false);
  const handleBuildFromLandingRef = useRef<((landingPrompt: string, attachments?: PromptAttachment[]) => void) | null>(null);
  const runGenerationRef = useRef<((genPrompt: string, attachments?: PromptAttachment[], options?: RunGenerationOptions) => Promise<RunGenerationResult>) | null>(null);
  const handleRunUnstoppableRef = useRef<((opts?: { overridePrompt?: string; resumeFromSprint?: number; baseFiles?: Partial<Record<UnstoppableFileName, string>>; isEvolve?: boolean }) => Promise<void>) | null>(null);
  const handleSendPlanRef = useRef<((planPrompt: string) => Promise<void>) | null>(null);
  // Version history: every successful edit pushes the previous snapshot here
  const [codeHistory, setCodeHistory] = useState<string[]>([]);
  const [filesHistory, setFilesHistory] = useState<VirtualFiles[]>([]);
  const [versionHistory, setVersionHistory] = useState<ProjectVersionSnapshot[]>([]);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [livePlanBullets, setLivePlanBullets] = useState<string[]>([]);
  const activePlanBulletsRef = useRef<string[]>([]);
  const [nextStepSuggestions, setNextStepSuggestions] = useState<string[]>([]);
  const [creatorFiles, setCreatorFiles] = useState<PromptAttachment[]>([]);
  const [pendingClarification, setPendingClarification] = useState<{
    question: ClarifyingQuestion;
    attachments?: PromptAttachment[];
  } | null>(null);
  const pendingClarificationRef = useRef<{
    question: ClarifyingQuestion;
    attachments?: PromptAttachment[];
  } | null>(null);
  pendingClarificationRef.current = pendingClarification;
  const [clarificationCustomReply, setClarificationCustomReply] = useState('');
  // Last prompts sent for follow-up edit context
  const recentPromptsRef = useRef<string[]>([]);

  const isTokenErrorBannerRef = useRef(false);
  isTokenErrorBannerRef.current = isTokenErrorBanner;

  const showSuccessRewardToast = useCallback(
    (addedAmount: number) => {
      const msg = t.credits.rewardToast.replace('{amount}', formatCredits(addedAmount));
      setRewardToast(msg);
      if (rewardToastTimerRef.current !== null) {
        window.clearTimeout(rewardToastTimerRef.current);
      }
      rewardToastTimerRef.current = window.setTimeout(() => {
        setRewardToast(null);
        rewardToastTimerRef.current = null;
      }, 4200);
    },
    [t]
  );

  const isOwnPublishedProject = useCallback(
    (project: PublishedProject): boolean => {
      if (project.userCreated) return true;
      const myName = channelProfile.name?.trim().toLowerCase();
      if (!myName) return false;
      return project.creator?.trim().toLowerCase() === myName;
    },
    [channelProfile.name]
  );

  const rankedChallengeEntries = useMemo(() => {
    return [...publishedProjects].sort((a, b) => {
      const netA = (a.likes || 0) - (a.dislikes || 0);
      const netB = (b.likes || 0) - (b.dislikes || 0);
      if (netB !== netA) return netB - netA;
      if ((b.likes || 0) !== (a.likes || 0)) return (b.likes || 0) - (a.likes || 0);
      if ((b.views || 0) !== (a.views || 0)) return (b.views || 0) - (a.views || 0);
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [publishedProjects]);

  // Live 1-second local midnight (12:00 AM) countdown & automatic daily challenge rotation
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setChallengeCountdown(getExactCountdownToMidnight(now));
      const nowKey = getLocalDateKey(now);
      if (nowKey !== challengeDateKeyRef.current) {
        setChallengeDateKey(nowKey);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Automatically clear stale challenge rule & reset prompt count when local date crosses 12:00 AM
  useEffect(() => {
    const usedMap = readNumericDateMap(CHALLENGE_USED_STORAGE_KEY);
    setTodayChallengePromptsUsed(usedMap[dailyChallenge.dateKey] ?? 0);
    const receipts = readChallengeRewardReceipts();
    const existingReceipt = receipts[dailyChallenge.dateKey];
    claimedTodayRef.current = existingReceipt?.amount ?? (readNumericDateMap(CHALLENGE_REWARDS_STORAGE_KEY)[dailyChallenge.dateKey] ?? 0);
    const current = activeChallengeRuleRef.current;
    if (current && current.dateKey !== dailyChallenge.dateKey) {
      activeChallengeRuleRef.current = null;
      setActiveChallengeRule(null);
      try {
        localStorage.removeItem(CHALLENGE_RULE_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }, [dailyChallenge.dateKey]);

  // SHA-256 verified Daily Challenge reward payout (+6 / +4 / +2 / +1 credits) — strictly once per challenge
  useEffect(() => {
    if (rankedChallengeEntries.length === 0) return;
    const bestIdx = rankedChallengeEntries.findIndex(p => isOwnPublishedProject(p));
    if (bestIdx < 0) return;
    const entry = rankedChallengeEntries[bestIdx];
    const dateKey = dailyChallenge.dateKey;
    if (rewardClaimInFlightRef.current === dateKey) return;

    const receipts = readChallengeRewardReceipts();
    const existingReceipt = receipts[dateKey];
    const legacyClaimed = readNumericDateMap(CHALLENGE_REWARDS_STORAGE_KEY)[dateKey] ?? 0;
    if (existingReceipt || legacyClaimed > 0 || claimedTodayRef.current > 0) {
      return;
    }

    const rank = bestIdx + 1;
    const targetReward = getChallengeRewardForRank(rank);
    const creatorKey = (entry.creator || channelProfile.name || 'creator').trim().toLowerCase();
    rewardClaimInFlightRef.current = dateKey;
    let cancelled = false;

    (async () => {
      try {
        const canonical = `endlock-reward-v1|${dateKey}|${rank}|${targetReward}|${entry.id}|${creatorKey}`;
        const digest = await computeSha256Hex(canonical);
        if (cancelled) return;
        const freshReceipts = readChallengeRewardReceipts();
        if (freshReceipts[dateKey] || (readNumericDateMap(CHALLENGE_REWARDS_STORAGE_KEY)[dateKey] ?? 0) > 0) {
          return;
        }
        const receipt: ChallengeRewardReceipt = {
          dateKey,
          rank,
          amount: targetReward,
          entryId: entry.id,
          creatorKey,
          digest,
          claimedAt: Date.now(),
        };
        const nextReceipts = { ...freshReceipts, [dateKey]: receipt };
        writeChallengeRewardReceipts(nextReceipts);
        setChallengeRewardReceipts(nextReceipts);
        claimedTodayRef.current = targetReward;
        const nextMap = {
          ...readNumericDateMap(CHALLENGE_REWARDS_STORAGE_KEY),
          [dateKey]: targetReward,
        };
        setClaimedChallengeRewards(nextMap);
        try {
          localStorage.setItem(CHALLENGE_REWARDS_STORAGE_KEY, JSON.stringify(nextMap));
        } catch {
          // ignore storage failure
        }
        addBuildCredits(targetReward);
        showSuccessRewardToast(targetReward);
      } finally {
        if (rewardClaimInFlightRef.current === dateKey) {
          rewardClaimInFlightRef.current = null;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [rankedChallengeEntries, isOwnPublishedProject, dailyChallenge.dateKey, channelProfile.name, showSuccessRewardToast]);

  // Host-side guard against benign third-party rejection noise so DevTools stays at 0 uncaught errors
  useEffect(() => {
    const onUnhandled = (ev: PromiseRejectionEvent) => {
      const reason = ev?.reason;
      const msg = reason instanceof Error ? reason.message : String(reason || '');
      if (
        !msg ||
        /AbortError|ResizeObserver|NotAllowedError|puter|Failed to fetch|Load failed/i.test(msg)
      ) {
        ev.preventDefault();
      }
    };
    window.addEventListener('unhandledrejection', onUnhandled);
    return () => window.removeEventListener('unhandledrejection', onUnhandled);
  }, []);

  // Zero-Trust SHA-256 verified studio auto-save snapshot (projects, credits checksum, Puter email, checkpoints)
  const flushStudioAutoSave = useCallback(async () => {
    if (typeof window === 'undefined') return;
    try {
      const activeMission = studioSection === 'unstoppable' ? unstoppableDirectorMission : appDirectorMission;
      const payload = {
        v: 1,
        savedAt: Date.now(),
        projectId: currentProjectIdRef.current,
        creationType,
        studioSection,
        prompt: (prompt || lastPrompt || '').slice(0, 2000),
        creditsBalance: getStoredBuildCredits(),
        puterEmail: puterEmail || '',
        fileCount: Object.keys(virtualFiles || {}).length,
        hasCode: Boolean(gameCode || unstoppableBundledHtml),
        projectMapJson: activeMission?.projectMapJson || virtualFiles['PROJECT_MAP.json'] || '',
        sprintCheckpoints: (activeMission?.checkpoints || []).map(c => ({
          sprintIndex: c.sprintIndex,
          sprintTitle: c.sprintTitle,
          timestamp: c.timestamp,
        })),
        versionHistoryCount: versionHistory.length,
        codeBackup: (gameCode || unstoppableBundledHtml || '').slice(0, 120000),
      };
      const serialized = JSON.stringify(payload);
      const digest = await computeSha256Hex(serialized);
      try {
        localStorage.setItem(STUDIO_AUTOSAVE_KEY, JSON.stringify({ payload, digest }));
      } catch {
        const compact = { ...payload, codeBackup: '' };
        const compactDigest = await computeSha256Hex(JSON.stringify(compact));
        localStorage.setItem(STUDIO_AUTOSAVE_KEY, JSON.stringify({ payload: compact, digest: compactDigest }));
      }
      setStudioAutoSavedAt(payload.savedAt);
    } catch {
      // ignore storage quota errors silently
    }
  }, [
    studioSection,
    unstoppableDirectorMission,
    appDirectorMission,
    creationType,
    prompt,
    lastPrompt,
    puterEmail,
    virtualFiles,
    gameCode,
    unstoppableBundledHtml,
    versionHistory.length,
  ]);

  useEffect(() => {
    if (!gameCode && !unstoppableBundledHtml && !puterEmail) return;
    const timer = window.setTimeout(() => {
      void flushStudioAutoSave();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [gameCode, unstoppableBundledHtml, virtualFiles, puterEmail, buildCredits, appDirectorMission, unstoppableDirectorMission, flushStudioAutoSave]);

  useEffect(() => {
    const onBeforeUnload = () => {
      try {
        const raw = localStorage.getItem(STUDIO_AUTOSAVE_KEY);
        if (!raw && (gameCode || unstoppableBundledHtml)) {
          localStorage.setItem(
            STUDIO_AUTOSAVE_KEY,
            JSON.stringify({
              payload: { v: 1, savedAt: Date.now(), projectId: currentProjectIdRef.current, puterEmail },
              digest: 'flush',
            })
          );
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [gameCode, unstoppableBundledHtml, puterEmail]);

  // Persist abuse reports posted from inside Zero-Trust standalone iframes
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source === window) return;
      const data = event.data as { __zeroTrustReportAbuse?: boolean; report?: { title?: unknown; reason?: unknown; details?: unknown } } | null;
      if (!data || typeof data !== 'object' || data.__zeroTrustReportAbuse !== true) return;
      const rep = data.report && typeof data.report === 'object' ? data.report : {};
      saveAbuseReport({
        appTitle: typeof rep.title === 'string' ? rep.title : 'Shared Project',
        reason: typeof rep.reason === 'string' ? rep.reason : 'User report',
        details: typeof rep.details === 'string' ? rep.details : '',
        source: 'sandbox-badge',
      });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const checkActiveChallengeBeforeBuild = useCallback(
    (mode: 'game' | 'app', promptText: string): string | null => {
      const rule = activeChallengeRuleRef.current;
      if (!rule || rule.mode !== mode) return null;
      const usedToday = Math.max(
        rule.promptsUsed,
        readNumericDateMap(CHALLENGE_USED_STORAGE_KEY)[dailyChallenge.dateKey] ?? 0
      );
      if (usedToday >= rule.maxPrompts) {
        if (rule.promptsUsed !== usedToday) {
          const synced = { ...rule, promptsUsed: usedToday };
          activeChallengeRuleRef.current = synced;
          setActiveChallengeRule(synced);
        }
        return `Daily Challenge rule locked: ${rule.maxPrompts}/${rule.maxPrompts} prompt used today. Submit your entry in the Arena or exit Challenge Mode to keep building freely.`;
      }
      const words = countPromptWords(promptText);
      if (words > rule.maxWords) {
        return `Daily Challenge rule: keep your prompt at ${rule.maxWords} words or fewer (currently ${words} words).`;
      }
      return null;
    },
    [dailyChallenge.dateKey]
  );

  const consumeActiveChallengePrompt = useCallback(
    (mode: 'game' | 'app') => {
      const rule = activeChallengeRuleRef.current;
      if (!rule || rule.mode !== mode) return;
      const usedMap = readNumericDateMap(CHALLENGE_USED_STORAGE_KEY);
      const nextUsed = Math.max(rule.promptsUsed, usedMap[dailyChallenge.dateKey] ?? 0) + 1;
      const nextRule: ActiveChallengeRule = { ...rule, promptsUsed: nextUsed };
      activeChallengeRuleRef.current = nextRule;
      setActiveChallengeRule(nextRule);
      setTodayChallengePromptsUsed(nextUsed);
      try {
        localStorage.setItem(CHALLENGE_RULE_STORAGE_KEY, JSON.stringify(nextRule));
        localStorage.setItem(
          CHALLENGE_USED_STORAGE_KEY,
          JSON.stringify({ ...usedMap, [dailyChallenge.dateKey]: nextUsed })
        );
      } catch {
        // ignore storage failure
      }
    },
    [dailyChallenge.dateKey]
  );

  const handleStartDailyChallenge = useCallback(() => {
    const usedMap = readNumericDateMap(CHALLENGE_USED_STORAGE_KEY);
    const usedToday = usedMap[dailyChallenge.dateKey] ?? 0;
    const rule: ActiveChallengeRule = {
      dateKey: dailyChallenge.dateKey,
      title: dailyChallenge.title,
      ruleLabel: dailyChallenge.ruleLabel || 'Build a game in 1 prompt',
      maxPrompts: dailyChallenge.maxPrompts ?? DAILY_CHALLENGE_MAX_PROMPTS,
      promptsUsed: usedToday,
      maxWords: dailyChallenge.maxWords ?? DAILY_CHALLENGE_MAX_WORDS,
      mode: 'game',
    };
    activeChallengeRuleRef.current = rule;
    setActiveChallengeRule(rule);
    setTodayChallengePromptsUsed(usedToday);
    try {
      localStorage.setItem(CHALLENGE_RULE_STORAGE_KEY, JSON.stringify(rule));
    } catch {
      // ignore storage failure
    }
    setCreationType('game');
    localStorage.setItem(CREATION_KEY, 'game');
    setUnstoppablePresetId(dailyChallenge.presetId);
    if (usedToday === 0) {
      setUnstoppablePrompt(dailyChallenge.prompt);
    }
    setStudioSection('unstoppable');
  }, [dailyChallenge]);

  const handleExitChallengeMode = useCallback(() => {
    activeChallengeRuleRef.current = null;
    setActiveChallengeRule(null);
    try {
      localStorage.removeItem(CHALLENGE_RULE_STORAGE_KEY);
    } catch {
      // ignore storage failure
    }
  }, []);

  const handleModelTierChange = useCallback((nextModel: FrontierModelId) => {
    setSelectedModel(nextModel);
    setSelectedModelTier(nextModel);
  }, []);

  useEffect(() => {
    const refreshFromStore = () => {
      checkAndApplyDailyCreditReset();
      const nextByok = getStoredByokConfig();
      const hasExtByok = Boolean(nextByok && nextByok.provider !== 'kilo');
      setByokConfig(nextByok);
      setBuildCredits(getStoredBuildCredits());
      if (!hasExtByok) {
        setSelectedModel('kilo-auto/free');
        if (getSelectedModelTier() !== 'kilo-auto/free') {
          setSelectedModelTier('kilo-auto/free');
        }
      } else {
        setSelectedModel(getSelectedModelTier());
      }
      if (hasExtByok) {
        setRateLimitReached(false);
        if (isTokenErrorBannerRef.current) {
          setIsTokenErrorBanner(false);
          setError('');
        }
      }
    };
    refreshFromStore();
    const unsubQuota = subscribeQuotaUpdates(refreshFromStore);
    const unsubCredits = subscribeBuildCreditUpdates(() => {
      setBuildCredits(getStoredBuildCredits());
    });
    const handleVisibilityOrFocus = () => {
      checkAndApplyDailyCreditReset();
      setBuildCredits(getStoredBuildCredits());
    };
    const handleOwnerInboxShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setFeedbackInitialTab('inbox');
        setShowFeedbackModal(true);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('keydown', handleOwnerInboxShortcut);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const dailyCheckInterval = window.setInterval(handleVisibilityOrFocus, 60 * 1000);
    return () => {
      unsubQuota();
      unsubCredits();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('keydown', handleOwnerInboxShortcut);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(dailyCheckInterval);
    };
  }, []);

  useEffect(() => {
    if (!showDeviceMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (deviceMenuRef.current && !deviceMenuRef.current.contains(e.target as Node)) {
        setShowDeviceMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDeviceMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showDeviceMenu]);

  useEffect(() => {
    if (!showCreditsMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (creditsMenuRef.current && !creditsMenuRef.current.contains(e.target as Node)) {
        setShowCreditsMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCreditsMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showCreditsMenu]);

  useEffect(() => {
    let active = true;
    parseSharedProjectFromLocation()
      .then(data => {
        if (!active) return;
        if (data) setSharedLiveApp(data);
        setResolvingSharedApp(false);
      })
      .catch(() => {
        if (active) setResolvingSharedApp(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateChat = useCallback((updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => {
    setChatMessages(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      chatMessagesRef.current = next;
      return next;
    });
  }, []);

  const updatePlan = useCallback((updater: PlanMessage[] | ((prev: PlanMessage[]) => PlanMessage[])) => {
    setPlanMessages(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      planMessagesRef.current = next;
      return next;
    });
  }, []);

  const clearActivities = useCallback(() => {
    activeActivitiesRef.current = [];
    setActiveActivities([]);
  }, []);

  const clearBuildSteps = useCallback(() => {
    activeBuildStepsRef.current = [];
    activePlanBulletsRef.current = [];
    buildStartedAtRef.current = 0;
    setActiveBuildSteps([]);
    setLivePlanBullets([]);
  }, []);

  const recordVersionSnapshot = useCallback(
    (
      scopeKey: string,
      snapshotInput: { prompt: string; code: string; files?: VirtualFiles },
      migrateFromKey?: string
    ) => {
      const all = readAllVersionHistories();
      const baseList =
        migrateFromKey && migrateFromKey !== scopeKey && Array.isArray(all[migrateFromKey])
          ? [...all[migrateFromKey]]
          : Array.isArray(all[scopeKey])
          ? [...all[scopeKey]]
          : [];
      if (migrateFromKey && migrateFromKey !== scopeKey) {
        delete all[migrateFromKey];
      }
      const prevVersion = baseList.length > 0 ? baseList[baseList.length - 1].version : 0;
      const nextSnap: ProjectVersionSnapshot = {
        id: genId(),
        version: prevVersion + 1,
        prompt: snapshotInput.prompt.slice(0, 240),
        code: snapshotInput.code,
        ...(snapshotInput.files && Object.keys(snapshotInput.files).length > 0
          ? { files: snapshotInput.files }
          : {}),
        timestamp: Date.now(),
      };
      const updatedList = [...baseList, nextSnap].slice(-MAX_VERSION_SNAPSHOTS);
      all[scopeKey] = updatedList;
      writeAllVersionHistories(all);
      setVersionHistory(updatedList);
      setActiveVersionId(nextSnap.id);
    },
    []
  );

  const resetBuildSteps = useCallback(() => {
    const now = Date.now();
    buildStartedAtRef.current = now;
    const initial = createInitialBuildSteps(now);
    activeBuildStepsRef.current = initial;
    activePlanBulletsRef.current = [];
    setActiveBuildSteps(initial);
    setLivePlanBullets([]);
  }, []);

  const advanceBuildStep = useCallback((phase: BuildStepId, detail?: string) => {
    const now = Date.now();
    const base =
      activeBuildStepsRef.current.length > 0
        ? activeBuildStepsRef.current
        : createInitialBuildSteps(buildStartedAtRef.current || now);
    const targetIdx = BUILD_STEP_ORDER[phase];
    const currentActiveIdx = base.findIndex(s => s.status === 'in_progress');
    const highestDoneIdx = base.reduce(
      (max, s, i) => (s.status === 'done' ? Math.max(max, i) : max),
      -1
    );
    const currentCursor = Math.max(currentActiveIdx, highestDoneIdx);

    // Allow refining detail on same phase, or advancing forward; prevent regressing from verify/done back to design/write
    if (targetIdx < currentCursor && !(phase === 'design' && currentCursor <= 1)) {
      return;
    }

    const next = base.map((step, idx) => {
      if (phase === 'done' || idx < targetIdx) {
        return {
          ...step,
          status: 'done' as const,
          startedAt: step.startedAt ?? now,
          completedAt: step.completedAt ?? now,
          ...(idx === targetIdx && detail ? { detail } : {}),
        };
      }
      if (idx === targetIdx) {
        return {
          ...step,
          status: 'in_progress' as const,
          startedAt: step.startedAt ?? now,
          completedAt: undefined,
          ...(detail ? { detail } : {}),
        };
      }
      return step;
    });

    activeBuildStepsRef.current = next;
    setActiveBuildSteps(next);
  }, []);

  const markActiveBuildStepsInterrupted = useCallback((): BuildChecklistStep[] | undefined => {
    if (activeBuildStepsRef.current.length === 0) return undefined;
    const now = Date.now();
    const finalized = activeBuildStepsRef.current.map(step =>
      step.status === 'in_progress'
        ? { ...step, status: 'error' as const, completedAt: now }
        : step
    );
    activeBuildStepsRef.current = finalized;
    setActiveBuildSteps(finalized);
    return finalized;
  }, []);

  const pushActivity = useCallback((input: BuildActivityInput) => {
    const prev = activeActivitiesRef.current;
    if (
      input.kind === 'file' &&
      input.filePath &&
      prev.some(item => item.kind === 'file' && item.filePath === input.filePath)
    ) {
      return;
    }
    const last = prev[prev.length - 1];
    if (last && last.kind === input.kind && last.text === input.text) {
      return;
    }
    const entry: BuildActivityEntry = {
      id: genId(),
      kind: input.kind,
      text: input.text,
      ...(input.filePath ? { filePath: input.filePath } : {}),
      ...(input.detail ? { detail: input.detail } : {}),
      timestamp: Date.now(),
    };
    const next = [...prev, entry];
    activeActivitiesRef.current = next;
    setActiveActivities(next);
  }, []);

  const cancelActivePlan = useCallback(() => {
    planSeqRef.current++;
    if (planAbortRef.current) {
      planAbortRef.current.abort();
      planAbortRef.current = null;
    }
    setPlanLoading(false);
  }, []);

  const handleSelectCreation = (type: CreationType) => {
    cancelActivePlan();
    setTransitioning(true);
    setTimeout(() => {
      setCreationType(type);
      localStorage.setItem(CREATION_KEY, type);
      setCurrentProjectId(null);
      currentProjectIdRef.current = null;
      setGameCode('');
      setVirtualFiles({});
      setSelectedFilePath('');
      setHasGenerated(false);
      setError('');
      setCodeHistory([]);
      setFilesHistory([]);
      setVersionHistory([]);
      setActiveVersionId(null);
      updateChat([]);
      updatePlan([]);
      if (!pendingAutoStartRef.current) {
        setCreatorFiles([]);
      }
      lastPlanPromptRef.current = '';
      recentPromptsRef.current = [];
      setSidebarMode('build');
      setActiveTab('build');
      setTransitioning(false);
    }, 300);
  };

  // Homepage prompt box: route to app by default, or game when requested
  const handleBuildFromLanding = (landingPrompt: string, attachments?: PromptAttachment[]) => {
    if (!isPuterAccountVerifiedRef.current) {
      pendingAfterAuthRef.current = { kind: 'landing', prompt: landingPrompt, attachments };
      setPuterAuthPrompted(true);
      return;
    }
    const storedByok = getStoredByokConfig();
    const hasPersonalExternalKey = Boolean(storedByok && storedByok.provider !== 'kilo');
    const landingCost = calculatePromptCost(landingPrompt, {
      mode: 'build',
      hasByokKey: hasPersonalExternalKey,
      isFollowUp: false,
      hasAttachments: Boolean(attachments?.length),
    }).cost;
    const availableLandingCredits = getStoredBuildCredits();
    if (!hasPersonalExternalKey && availableLandingCredits < landingCost) {
      pendingLandingBuildRef.current = { prompt: landingPrompt, attachments };
      setRequiredRewardCost(landingCost);
      setRateLimitReached(false);
      setError(`This build needs ${landingCost} credits (you have ${formatCredits(availableLandingCredits)}). Watch a fast ad for +3.0 credits to continue.`);
      setShowAdRewardModal(true);
      return;
    }
    if (isGameBuildPrompt(landingPrompt)) {
      setUnstoppablePrompt(landingPrompt);
      setCreationType('game');
      localStorage.setItem(CREATION_KEY, 'game');
      setStudioSection('unstoppable');
      setUnstoppableView('preview');
      window.setTimeout(() => {
        void handleRunUnstoppableRef.current?.({ overridePrompt: landingPrompt });
      }, 60);
      return;
    }
    setPrompt(landingPrompt);
    setStudioSection('fast');
    pendingAutoStartRef.current = { prompt: landingPrompt, attachments };
    handleSelectCreation('app');
  };

  // Homepage 'Try Live 3D & App Demo': launch instant interactive 3D + Telemetry HUD showreel (0 AI calls)
  const handleLaunchDemoShowreel = useCallback(() => {
    cancelActivePlan();
    generationSeqRef.current++;
    if (generationAbortRef.current) {
      generationAbortRef.current.abort();
      generationAbortRef.current = null;
    }
    setLoading(false);
    setCreationType('game');
    localStorage.setItem(CREATION_KEY, 'game');
    setGameCode(DEMO_SHOWREEL_BUNDLED_HTML);
    setVirtualFiles(DEMO_SHOWREEL_FILES);
    setSelectedFilePath('app.js');
    setHasGenerated(true);
    setError('');
    setPrompt('');
    setLastPrompt(DEMO_SHOWREEL_PROMPT);
    setCurrentProjectId(null);
    currentProjectIdRef.current = null;
    setCreatorFiles([]);
    setSaveStatus('idle');
    setCodeHistory([]);
    setFilesHistory([]);
    setActiveVibe(null);
    setShowStudioTools(true);
    const demoSnap: ProjectVersionSnapshot = {
      id: genId(),
      version: 1,
      prompt: DEMO_SHOWREEL_PROMPT,
      code: DEMO_SHOWREEL_BUNDLED_HTML,
      files: DEMO_SHOWREEL_FILES,
      timestamp: Date.now(),
    };
    setVersionHistory([demoSnap]);
    setActiveVersionId(demoSnap.id);
    setStreamingCode('');
    setAiStatus('');
    clearActivities();
    clearBuildSteps();
    updateChat([
      {
        id: genId(),
        role: 'assistant',
        text: 'Welcome to the Live 3D & HUD Showreel (0 AI calls)! Open Studio Tools above the preview to test Tweak Physics sliders, Vibe Themes, and Visual Click-to-Edit—or describe any change below to customize it.',
        createdAt: Date.now(),
      },
    ]);
    updatePlan([]);
    lastPlanPromptRef.current = '';
    recentPromptsRef.current = [DEMO_SHOWREEL_PROMPT];
    setSidebarMode('build');
    setActiveTab('build');
    setWorkspaceView('preview');
    setReloadKey(k => k + 1);
    setTransitioning(false);
  }, [cancelActivePlan, clearActivities, clearBuildSteps, updateChat, updatePlan]);

  // Homepage '+ New Project': open a fresh blank studio session
  const handleNewProjectFromLanding = () => {
    cancelActivePlan();
    setTransitioning(true);
    setTimeout(() => {
      setCreationType('app');
      localStorage.setItem(CREATION_KEY, 'app');
      setGameCode('');
      setVirtualFiles({});
      setSelectedFilePath('');
      setHasGenerated(false);
      setError('');
      setPrompt('');
      setLastPrompt('');
      setLobbyVibes([]);
      setLobbyFeatures([]);
      setCurrentProjectId(null);
      currentProjectIdRef.current = null;
      setSaveStatus('idle');
      setCodeHistory([]);
      setFilesHistory([]);
      setVersionHistory([]);
      setActiveVersionId(null);
      setShowStudioTools(false);
      setStreamingCode('');
      setAiStatus('');
      clearActivities();
      clearBuildSteps();
      updateChat([]);
      updatePlan([]);
      setCreatorFiles([]);
      lastPlanPromptRef.current = '';
      recentPromptsRef.current = [];
      setSidebarMode('build');
      setActiveTab('build');
      setWorkspaceView('preview');
      setTransitioning(false);
    }, 300);
  };

  // Homepage 'Import .html': open an exported HTML file straight into the editor and auto-save
  const handleImportHtmlFromLanding = (title: string, htmlCode: string) => {
    cancelActivePlan();
    const cleanHtml = sanitizeHtmlPreview(htmlCode);
    const detectedType: CreationType = isGameBuildPrompt(
      `${title}\n${cleanHtml.slice(0, 2000)}`
    )
      ? 'game'
      : 'app';
    const initialFiles: VirtualFiles = { 'index.html': cleanHtml };
    const initialMsgs: ChatMessage[] = [
      {
        id: genId(),
        role: 'assistant',
        text: `Imported "${title}" into the live preview on the right! Try interacting with it or tell me what features, visuals, or tweaks you'd like to add next.`,
        createdAt: Date.now(),
      },
    ];
    setTransitioning(true);
    setTimeout(async () => {
      setCreationType(detectedType);
      localStorage.setItem(CREATION_KEY, detectedType);
      setGameCode(cleanHtml);
      setVirtualFiles(initialFiles);
      setSelectedFilePath('index.html');
      setHasGenerated(true);
      setError('');
      setPrompt('');
      setLastPrompt(title);
      setCodeHistory([]);
      setFilesHistory([]);
      setStreamingCode('');
      setAiStatus('');
      updateChat(initialMsgs);
      updatePlan([]);
      setCreatorFiles([]);
      lastPlanPromptRef.current = '';
      recentPromptsRef.current = [title];
      setSidebarMode('build');
      setActiveTab('build');
      setWorkspaceView('preview');
      setReloadKey(k => k + 1);
      setTransitioning(false);

      setSaveStatus('saving');
      const saved = await saveProject({
        prompt: title,
        title,
        code: cleanHtml,
        files: initialFiles,
        creationType: detectedType,
        messages: initialMsgs,
        buildMessages: initialMsgs,
        planMessages: [],
      });
      if (saved) {
        setCurrentProjectId(saved.id);
        currentProjectIdRef.current = saved.id;
        setSaveStatus('saved');
      } else {
        setSaveStatus('error');
      }
    }, 300);
  };

  const handleBackToLanding = () => {
    generationSeqRef.current++;
    if (generationAbortRef.current) {
      generationAbortRef.current.abort();
      generationAbortRef.current = null;
    }
    cancelActivePlan();
    setLoading(false);
    setTransitioning(true);
    setTimeout(() => {
      setCreationType(null);
      localStorage.removeItem(CREATION_KEY);
      setGameCode('');
      setVirtualFiles({});
      setSelectedFilePath('');
      setHasGenerated(false);
      setError('');
      setSidebarMode('build');
      setActiveTab('build');
      setPrompt('');
      setLastPrompt('');
      setLobbyVibes([]);
      setLobbyFeatures([]);
      setCurrentProjectId(null);
      currentProjectIdRef.current = null;
      setSaveStatus('idle');
      setCodeHistory([]);
      setFilesHistory([]);
      setVersionHistory([]);
      setActiveVersionId(null);
      setNextStepSuggestions([]);
      setPendingClarification(null);
      pendingClarificationRef.current = null;
      setClarificationCustomReply('');
      setSelectedEditTarget('');
      setActiveVibe(null);
      setStreamingCode('');
      setAiStatus('');
      clearActivities();
      clearBuildSteps();
      updateChat([]);
      updatePlan([]);
      lastPlanPromptRef.current = '';
      recentPromptsRef.current = [];
      setTransitioning(false);
    }, 300);
  };

  const runGeneration = useCallback(
    async (
      genPrompt: string,
      attachments?: PromptAttachment[],
      options?: RunGenerationOptions
    ): Promise<RunGenerationResult> => {
      if (!creationType || generationAbortRef.current) return { ok: false, error: 'Builder is busy.' };
      if (!isPuterAccountVerifiedRef.current) {
        pendingAfterAuthRef.current = { kind: 'build', prompt: genPrompt, attachments, options };
        setPuterAuthPrompted(true);
        return { ok: false, error: 'Sign in with Puter.js required.' };
      }

      const storedByok = getStoredByokConfig();
      const hasExternalByok = Boolean(storedByok && storedByok.provider !== 'kilo');

      const promptCost = options?.skipCreditDeduct
        ? { cost: 0, badgeText: 'Included', tierHint: 'Included in Director sprint mission' }
        : calculatePromptCost(genPrompt, {
            mode: 'build',
            hasByokKey: hasExternalByok,
            isFollowUp: Boolean(options?.baseCode ?? gameCode) || Object.keys(options?.baseFiles ?? virtualFiles).length > 0,
            hasAttachments: Boolean(attachments?.length),
          });

      const currentBalance = getStoredBuildCredits();
      if (!options?.skipCreditDeduct && !hasExternalByok && currentBalance < promptCost.cost) {
        pendingBuildRef.current = { prompt: genPrompt, attachments };
        pendingLandingBuildRef.current = null;
        setHasPendingBuild(true);
        setRateLimitReached(false);
        setRequiredRewardCost(promptCost.cost);
        setError(`This build needs ${promptCost.cost} credits (you have ${formatCredits(currentBalance)}). Watch a fast ad for +3.0 credits to continue.`);
        setShowAdRewardModal(true);
        return { ok: false, error: 'Insufficient credits.' };
      }

      const controller = new AbortController();
      generationAbortRef.current = controller;
      const sprintTimeoutId =
        typeof options?.sprintTimeoutMs === 'number' && options.sprintTimeoutMs > 0
          ? window.setTimeout(() => controller.abort(), options.sprintTimeoutMs)
          : null;
      const seq = ++generationSeqRef.current;

      const previousCode = options?.baseCode !== undefined ? options.baseCode : gameCode;
      const previousFiles = options?.baseFiles !== undefined ? options.baseFiles : virtualFiles;
      setPendingClarification(null);
      pendingClarificationRef.current = null;
      setClarificationCustomReply('');
      setLoading(true);
      setError('');
      setIsTokenErrorBanner(false);
      setRateLimitReached(false);
      setStreamingCode('');
      setAiStatus('');
      clearActivities();
      resetBuildSteps();
      if (!options?.skipUserMessage) {
        setPrompt('');
        setLastPrompt(options?.displayPrompt ?? genPrompt);
      }
      setActiveTab('build');

      if (attachments && attachments.length > 0) {
        setCreatorFiles(prev => {
          const byName = new Map(prev.map(item => [item.name.toLowerCase(), item]));
          for (const att of attachments) {
            byName.set(att.name.toLowerCase(), att);
          }
          return Array.from(byName.values());
        });
      }

      const msgsAfterUser = options?.skipUserMessage
        ? [...chatMessagesRef.current]
        : [
            ...chatMessagesRef.current,
            {
              id: genId(),
              role: 'user' as const,
              text: options?.displayPrompt ?? genPrompt,
              createdAt: Date.now(),
              ...(attachments && attachments.length > 0 ? { attachments } : {}),
            },
          ];
      if (!options?.skipUserMessage) {
        updateChat(msgsAfterUser);
      }

      try {
        if (controller.signal.aborted || seq !== generationSeqRef.current) {
          return { ok: false, cancelled: true };
        }

        const targetActiveFilePath =
          selectedFilePath && previousFiles[selectedFilePath]
            ? selectedFilePath
            : previousFiles['index.html']
            ? 'index.html'
            : previousFiles['App.tsx']
            ? 'App.tsx'
            : sortVirtualPaths(Object.keys(previousFiles))[0] || '';

        const result = await generateCode(
          genPrompt,
          creationType,
          previousCode || undefined,
          [...recentPromptsRef.current],
          {
            onStatus: msg => {
              if (!controller.signal.aborted && seq === generationSeqRef.current) {
                setAiStatus(msg);
              }
            },
            onActivity: activity => {
              if (!controller.signal.aborted && seq === generationSeqRef.current) {
                pushActivity(activity);
              }
            },
            onStepPhase: (phase, detail) => {
              if (!controller.signal.aborted && seq === generationSeqRef.current) {
                advanceBuildStep(phase, detail);
              }
            },
            onStreamChunk: chunk => {
              if (!controller.signal.aborted && seq === generationSeqRef.current) {
                setStreamingCode(chunk);
              }
            },
            onPlanChecklist: bullets => {
              if (!controller.signal.aborted && seq === generationSeqRef.current) {
                const merged = mergePlanBullets(activePlanBulletsRef.current, bullets);
                activePlanBulletsRef.current = merged;
                setLivePlanBullets(merged);
              }
            },
            onIntermediateResult: snapshot => {
              if (!controller.signal.aborted && seq === generationSeqRef.current) {
                setGameCode(snapshot.code);
                setVirtualFiles(snapshot.files);
                setHasGenerated(true);
              }
            },
            signal: controller.signal,
          },
          Object.keys(previousFiles).length > 0 ? previousFiles : undefined,
          attachments,
          {
            activeFilePath: targetActiveFilePath || undefined,
            selectedTarget: selectedEditTarget || undefined,
            activeVibe,
            skipClarification: options?.skipClarification,
          }
        );

        if (controller.signal.aborted || seq !== generationSeqRef.current) {
          return { ok: false, cancelled: true };
        }

        const capturedActivities =
          activeActivitiesRef.current.length > 0 ? [...activeActivitiesRef.current] : undefined;
        const totalDurationMs =
          buildStartedAtRef.current > 0 ? Math.max(1, Date.now() - buildStartedAtRef.current) : undefined;

        if (result.cancelled) {
          const capturedErrorSteps = markActiveBuildStepsInterrupted();
          const cancelledMsg =
            'Request was interrupted or timed out waiting for Puter.js AI. Please try again.';
          setSidebarMode('build');
          setError(cancelledMsg);
          updateChat([
            ...msgsAfterUser,
            {
              id: genId(),
              role: 'assistant',
              text: cancelledMsg,
              createdAt: Date.now(),
              isError: true,
              ...(capturedActivities ? { activities: capturedActivities } : {}),
              ...(capturedErrorSteps ? { buildSteps: capturedErrorSteps } : {}),
              ...(typeof totalDurationMs === 'number' ? { buildDurationMs: totalDurationMs } : {}),
            },
          ]);
          return { ok: false, cancelled: true, error: cancelledMsg };
        }

        recentPromptsRef.current = [...recentPromptsRef.current.slice(-1), genPrompt];

        if (result.error) {
          const capturedErrorSteps = markActiveBuildStepsInterrupted();
          const isPuterSession = !hasExternalByok;
          const isTransientOrQuota =
            isTransientRateLimitError(result.error) || isCreditOrQuotaError(result.error);
          const friendlyError =
            isPuterSession && isTransientOrQuota ? PUTER_BUSY_RETRY_MESSAGE : result.error;
          setSidebarMode('build');
          setError(friendlyError);
          setIsTokenErrorBanner(Boolean(hasExternalByok && isCreditOrQuotaError(result.error)));
          const errMsg: ChatMessage = {
            id: genId(),
            role: 'assistant',
            text: friendlyError || 'Something went wrong. Please try again.',
            createdAt: Date.now(),
            isError: true,
            ...(capturedActivities ? { activities: capturedActivities } : {}),
            ...(capturedErrorSteps ? { buildSteps: capturedErrorSteps } : {}),
            ...(typeof totalDurationMs === 'number' ? { buildDurationMs: totalDurationMs } : {}),
          };
          updateChat([...msgsAfterUser, errMsg]);
          return { ok: false, error: friendlyError };
        } else if (result.clarifyingQuestion) {
          setSidebarMode('build');
          setActiveTab('build');
          const nextPending = {
            question: result.clarifyingQuestion,
            attachments,
          };
          pendingClarificationRef.current = nextPending;
          setPendingClarification(nextPending);
          setClarificationCustomReply('');
          updateChat([
            ...msgsAfterUser,
            {
              id: genId(),
              role: 'assistant',
              text: result.clarifyingQuestion.question,
              createdAt: Date.now(),
            },
          ]);
          return { ok: false, error: 'Awaiting clarification.' };
        } else {
          const hasChangedCode = result.codeChanged !== false;
          const nextFiles: VirtualFiles | null = hasChangedCode
            ? result.files && Object.keys(result.files).length > 0
              ? result.files
              : result.code && result.code.trim()
              ? { 'index.html': result.code }
              : null
            : null;
          const hasValidOutputCode =
            Boolean(result.code && result.code.trim()) ||
            Boolean(
              nextFiles &&
                Object.values(nextFiles).some(content => Boolean(content && content.trim()))
            );

          if (hasChangedCode && !hasValidOutputCode) {
            const capturedErrorSteps = markActiveBuildStepsInterrupted();
            const emptyErr =
              'Puter.js AI returned empty code instead of a runnable build. Please try again.';
            setSidebarMode('build');
            setError(emptyErr);
            updateChat([
              ...msgsAfterUser,
              {
                id: genId(),
                role: 'assistant',
                text: emptyErr,
                createdAt: Date.now(),
                isError: true,
                ...(capturedActivities ? { activities: capturedActivities } : {}),
                ...(capturedErrorSteps ? { buildSteps: capturedErrorSteps } : {}),
                ...(typeof totalDurationMs === 'number' ? { buildDurationMs: totalDurationMs } : {}),
              },
            ]);
            return { ok: false, error: emptyErr };
          }

          advanceBuildStep('done');
          const capturedSteps =
            activeBuildStepsRef.current.length > 0 ? [...activeBuildStepsRef.current] : undefined;
          const capturedPlanBullets =
            activePlanBulletsRef.current.length > 0 ? [...activePlanBulletsRef.current] : undefined;
          const generatedFileList = nextFiles ? sortVirtualPaths(Object.keys(nextFiles)) : undefined;

          const shouldAddAssistantMsg = Boolean(
            result.reply ||
              capturedActivities ||
              generatedFileList ||
              capturedSteps ||
              capturedPlanBullets
          );
          const assistantMsg: ChatMessage | null = shouldAddAssistantMsg
            ? {
                id: genId(),
                role: 'assistant',
                text: result.reply || 'Build complete.',
                createdAt: Date.now(),
                ...(capturedActivities ? { activities: capturedActivities } : {}),
                ...(capturedSteps ? { buildSteps: capturedSteps } : {}),
                ...(capturedPlanBullets ? { planBullets: capturedPlanBullets } : {}),
                ...(typeof totalDurationMs === 'number' ? { buildDurationMs: totalDurationMs } : {}),
                ...(generatedFileList && generatedFileList.length > 0
                  ? { generatedFiles: generatedFileList }
                  : {}),
              }
            : null;

          const nextMessages = assistantMsg ? [...msgsAfterUser, assistantMsg] : msgsAfterUser;

          if (assistantMsg) {
            updateChat(nextMessages);
          }

          if (Array.isArray(result.suggestions) && result.suggestions.length > 0) {
            setNextStepSuggestions(result.suggestions.slice(0, 3));
          } else if (hasChangedCode) {
            setNextStepSuggestions([]);
          }

          if (hasChangedCode && nextFiles) {
            const storedByokNow = getStoredByokConfig();
            const hasExternalByokNow = Boolean(storedByokNow && storedByokNow.provider !== 'kilo');
            if (hasValidOutputCode && !options?.skipCreditDeduct && !hasExternalByokNow && promptCost.cost > 0) {
              deductBuildCredits(promptCost.cost);
            }
            if (previousCode) {
              setCodeHistory(prev => [...prev, previousCode]);
              setFilesHistory(prev => [...prev, previousFiles]);
            }
            const finalCreationType = result.effectiveType ?? creationType;
            if (finalCreationType !== creationType) {
              setCreationType(finalCreationType);
              localStorage.setItem(CREATION_KEY, finalCreationType);
            }
            setGameCode(result.code);
            setVirtualFiles(nextFiles);
            setSelectedEditTarget('');
            setSelectedFilePath(prev =>
              prev && nextFiles[prev]
                ? prev
                : nextFiles['index.html']
                ? 'index.html'
                : nextFiles['App.tsx']
                ? 'App.tsx'
                : sortVirtualPaths(Object.keys(nextFiles))[0] || ''
            );
            setHasGenerated(true);
            // Auto-save multi-file codebase + bundled code + full chat to localStorage/DB
            setSaveStatus('saving');
            const prevScope = currentProjectId ?? 'new';
            const saved = await saveProject({
              prompt: genPrompt,
              code: result.code,
              files: nextFiles,
              creationType: finalCreationType,
              existingId: currentProjectId ?? undefined,
              messages: nextMessages,
              buildMessages: nextMessages,
              planMessages: planMessagesRef.current,
            });
            const finalScope = saved ? saved.id : prevScope;
            recordVersionSnapshot(
              finalScope,
              {
                prompt: genPrompt,
                code: result.code,
                files: nextFiles,
              },
              prevScope
            );
            if (saved) {
              setCurrentProjectId(saved.id);
              currentProjectIdRef.current = saved.id;
              setSaveStatus('saved');
            } else {
              setSaveStatus('error');
            }
            return { ok: true, code: result.code, files: nextFiles };
          } else if (currentProjectId) {
            updateProjectMessages(currentProjectId, nextMessages);
          }
          return { ok: true, code: previousCode, files: previousFiles };
        }
      } catch (err) {
        if (!controller.signal.aborted && seq === generationSeqRef.current) {
          const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
          const isTransientOrQuota = isTransientRateLimitError(msg) || isCreditOrQuotaError(msg);
          const friendlyError =
            !hasExternalByok && isTransientOrQuota ? PUTER_BUSY_RETRY_MESSAGE : msg;
          markActiveBuildStepsInterrupted();
          setError(friendlyError);
          setIsTokenErrorBanner(Boolean(hasExternalByok && isCreditOrQuotaError(msg)));
          updateChat([
            ...msgsAfterUser,
            {
              id: genId(),
              role: 'assistant',
              text: friendlyError,
              createdAt: Date.now(),
              isError: true,
            },
          ]);
          return { ok: false, error: friendlyError };
        }
        return { ok: false, cancelled: true, error: 'Request timed out or was cancelled.' };
      } finally {
        if (sprintTimeoutId !== null) {
          window.clearTimeout(sprintTimeoutId);
        }
        if (generationAbortRef.current === controller) {
          generationAbortRef.current = null;
        }
        if (seq === generationSeqRef.current) {
          setAiStatus('');
          setStreamingCode('');
          clearActivities();
          clearBuildSteps();
          setLoading(false);
        }
      }
    },
    [
      creationType,
      saveProject,
      updateProjectMessages,
      updateChat,
      clearActivities,
      clearBuildSteps,
      resetBuildSteps,
      advanceBuildStep,
      markActiveBuildStepsInterrupted,
      pushActivity,
      recordVersionSnapshot,
      currentProjectId,
      gameCode,
      virtualFiles,
      selectedFilePath,
      selectedEditTarget,
      activeVibe,
    ]
  );

  const handleStopGeneration = useCallback(() => {
    if (!generationAbortRef.current && !loading) return;
    generationSeqRef.current++;
    if (generationAbortRef.current) {
      generationAbortRef.current.abort();
      generationAbortRef.current = null;
    }
    const capturedActivities =
      activeActivitiesRef.current.length > 0 ? [...activeActivitiesRef.current] : undefined;
    const capturedStoppedSteps = markActiveBuildStepsInterrupted();
    const totalDurationMs =
      buildStartedAtRef.current > 0 ? Math.max(1, Date.now() - buildStartedAtRef.current) : undefined;
    setAiStatus('');
    setStreamingCode('');
    clearActivities();
    clearBuildSteps();
    setLoading(false);
    const stopMsg: ChatMessage = {
      id: genId(),
      role: 'assistant',
      text: '⏹ Generation stopped.',
      createdAt: Date.now(),
      isError: true,
      ...(capturedActivities ? { activities: capturedActivities } : {}),
      ...(capturedStoppedSteps ? { buildSteps: capturedStoppedSteps } : {}),
      ...(typeof totalDurationMs === 'number' ? { buildDurationMs: totalDurationMs } : {}),
    };
    const nextMessages = [...chatMessagesRef.current, stopMsg];
    updateChat(nextMessages);
    if (currentProjectId) {
      updateProjectMessages(currentProjectId, nextMessages);
    }
  }, [
    loading,
    currentProjectId,
    updateChat,
    updateProjectMessages,
    clearActivities,
    clearBuildSteps,
    markActiveBuildStepsInterrupted,
  ]);

  const runDirectorAppMission = useCallback(
    async (
      fullPrompt: string,
      attachments?: PromptAttachment[],
      startFromIndex = 0,
      existingMission?: DirectorMissionState
    ) => {
      const mode: 'app' | 'game' = creationType === 'game' ? 'game' : 'app';
      if (!isPuterAccountVerifiedRef.current) {
        pendingAfterAuthRef.current = { kind: 'build', prompt: fullPrompt, attachments };
        setPuterAuthPrompted(true);
        return;
      }

      const storedByok = getStoredByokConfig();
      const hasExternalByok = Boolean(storedByok && storedByok.provider !== 'kilo');
      const isRetry = startFromIndex > 0 && Boolean(existingMission);
      const missionCost = isRetry
        ? 0
        : calculatePromptCost(fullPrompt, {
            mode: 'build',
            hasByokKey: hasExternalByok,
            isFollowUp: Boolean(gameCode || Object.keys(virtualFiles).length > 0),
            hasAttachments: Boolean(attachments?.length),
          }).cost;

      const currentBalance = getStoredBuildCredits();
      if (!isRetry && !hasExternalByok && currentBalance < missionCost) {
        pendingBuildRef.current = { prompt: fullPrompt, attachments };
        pendingLandingBuildRef.current = null;
        setHasPendingBuild(true);
        setRateLimitReached(false);
        setRequiredRewardCost(missionCost);
        setError(`This build needs ${missionCost} credits (you have ${formatCredits(currentBalance)}). Watch a fast ad for +3.0 credits to continue.`);
        setShowAdRewardModal(true);
        return;
      }

      const baseSprints: DirectorSprint[] = existingMission
        ? existingMission.sprints.map(s =>
            s.index < startFromIndex
              ? s
              : { ...s, status: 'pending', error: undefined, durationMs: undefined }
          )
        : decomposePromptIntoSprints(fullPrompt, mode);
      const baseCheckpoints: DirectorCheckpoint[] = existingMission
        ? existingMission.checkpoints.filter(c => c.sprintIndex < startFromIndex)
        : [];
      const restoreCp =
        startFromIndex > 0
          ? baseCheckpoints.find(c => c.sprintIndex === startFromIndex - 1) ||
            baseCheckpoints[baseCheckpoints.length - 1]
          : undefined;

      let workingCode = restoreCp ? restoreCp.code : gameCode;
      let workingFiles: VirtualFiles = restoreCp ? { ...restoreCp.files } : { ...virtualFiles };
      let workingMapJson = restoreCp ? restoreCp.projectMapJson : existingMission?.projectMapJson || '';
      let workingMap: ProjectMapBrain | null = restoreCp ? restoreCp.projectMap : existingMission?.projectMap || null;

      if (restoreCp) {
        setGameCode(workingCode);
        setVirtualFiles(workingFiles);
      }

      if (!isRetry) {
        setPrompt('');
        setLastPrompt(fullPrompt);
        updateChat([
          ...chatMessagesRef.current,
          {
            id: genId(),
            role: 'user',
            text: fullPrompt,
            createdAt: Date.now(),
            ...(attachments && attachments.length > 0 ? { attachments } : {}),
          },
        ]);
      }

      const initialMission: DirectorMissionState = {
        mode,
        originalPrompt: fullPrompt,
        sprints: baseSprints,
        checkpoints: baseCheckpoints,
        projectMapJson: workingMapJson,
        projectMap: workingMap,
        running: true,
        currentSprintIndex: startFromIndex,
        startedAt: existingMission?.startedAt ?? Date.now(),
        dismissed: false,
      };
      setAppDirectorMission(initialMission);

      let creditCharged = isRetry;
      let sprintsState = [...baseSprints];
      let checkpointsState = [...baseCheckpoints];

      for (let i = startFromIndex; i < sprintsState.length; i++) {
        const sprint = sprintsState[i];
        const sprintStart = Date.now();
        sprintsState = sprintsState.map(s =>
          s.index === i ? { ...s, status: 'running', error: undefined } : s
        );
        setAppDirectorMission(prev =>
          prev ? { ...prev, sprints: sprintsState, currentSprintIndex: i, running: true } : prev
        );

        const sprintPrompt = buildSprintPrompt({
          sprint,
          totalSprints: sprintsState.length,
          originalPrompt: fullPrompt,
          projectMapJson: workingMapJson,
          mode,
        });

        const res = await runGeneration(sprintPrompt, i === 0 ? attachments : undefined, {
          skipClarification: true,
          skipCreditDeduct: true,
          skipUserMessage: true,
          skipDirectorDecompose: true,
          baseCode: workingCode,
          baseFiles: workingFiles,
          sprintTimeoutMs: isRetry ? 15000 : undefined,
        });

        const durationMs = Math.max(100, Date.now() - sprintStart);

        if (!res.ok) {
          sprintsState = sprintsState.map(s =>
            s.index === i
              ? {
                  ...s,
                  status: 'failed',
                  durationMs,
                  error: res.cancelled ? 'Timed out — click Retry' : res.error || 'Sprint failed',
                }
              : s
          );
          setAppDirectorMission(prev =>
            prev ? { ...prev, sprints: sprintsState, running: false } : prev
          );
          return;
        }

        if (!creditCharged && !hasExternalByok && missionCost > 0) {
          deductBuildCredits(missionCost);
          creditCharged = true;
        }

        workingCode = res.code ?? workingCode;
        workingFiles = { ...(res.files ?? workingFiles) };
        const completedTitles = sprintsState
          .filter(s => s.index <= i)
          .map(s => s.title);
        const nextGoal = sprintsState[i + 1]?.goal || 'All planned sprints complete.';
        const extracted = extractProjectMapJson(workingFiles, workingCode, {
          mode,
          completedSprints: completedTitles,
          nextSprintGoal: nextGoal,
          prompt: fullPrompt,
        });
        workingMap = extracted.map;
        workingMapJson = extracted.json;
        workingFiles['PROJECT_MAP.json'] = workingMapJson;
        setVirtualFiles({ ...workingFiles });

        const cp: DirectorCheckpoint = {
          sprintIndex: i,
          sprintTitle: sprint.title,
          code: workingCode,
          files: { ...workingFiles },
          projectMap: workingMap,
          projectMapJson: workingMapJson,
          timestamp: Date.now(),
        };
        checkpointsState = [...checkpointsState.filter(c => c.sprintIndex !== i), cp];
        sprintsState = sprintsState.map(s =>
          s.index === i ? { ...s, status: 'done', durationMs, error: undefined } : s
        );
        setAppDirectorMission(prev =>
          prev
            ? {
                ...prev,
                sprints: sprintsState,
                checkpoints: checkpointsState,
                projectMap: workingMap,
                projectMapJson: workingMapJson,
                currentSprintIndex: i,
              }
            : prev
        );
      }

      setAppDirectorMission(prev =>
        prev ? { ...prev, running: false, completedAt: Date.now() } : prev
      );
    },
    [creationType, gameCode, virtualFiles, runGeneration, updateChat]
  );

  const handleGenerate = useCallback(
    (genPrompt: string, attachments?: PromptAttachment[]) => {
      const pending = pendingClarificationRef.current;
      const trimmed = genPrompt.trim();
      if (pending && trimmed) {
        const merged = `${pending.question.originalPrompt}\n\nCreator's choice (${pending.question.question}): ${trimmed}`;
        pendingClarificationRef.current = null;
        setPendingClarification(null);
        setClarificationCustomReply('');
        void runGeneration(merged, attachments ?? pending.attachments, {
          skipClarification: true,
          displayPrompt: trimmed,
        });
        return;
      }
      const ruleViolation = checkActiveChallengeBeforeBuild('app', trimmed);
      if (ruleViolation) {
        setError(ruleViolation);
        return;
      }
      if (trimmed) consumeActiveChallengePrompt('app');
      if (trimmed && isComplexMultiFeaturePrompt(trimmed) && !activeChallengeRuleRef.current) {
        void runDirectorAppMission(trimmed, attachments);
        return;
      }
      void runGeneration(genPrompt, attachments);
    },
    [runGeneration, runDirectorAppMission, checkActiveChallengeBeforeBuild, consumeActiveChallengePrompt]
  );

  const handleAnswerClarification = useCallback(
    (answer: string) => {
      const pending = pendingClarificationRef.current;
      const cleanAnswer = answer.trim();
      if (!pending || !cleanAnswer || loading) return;
      const merged = `${pending.question.originalPrompt}\n\nCreator's choice (${pending.question.question}): ${cleanAnswer}`;
      pendingClarificationRef.current = null;
      setPendingClarification(null);
      setClarificationCustomReply('');
      void runGeneration(merged, pending.attachments, {
        skipClarification: true,
        displayPrompt: cleanAnswer,
      });
    },
    [loading, runGeneration]
  );

  const handleSkipClarification = useCallback(
    (buildNow: boolean) => {
      const pending = pendingClarificationRef.current;
      pendingClarificationRef.current = null;
      setPendingClarification(null);
      setClarificationCustomReply('');
      if (buildNow && pending && !loading) {
        void runGeneration(pending.question.originalPrompt, pending.attachments, {
          skipClarification: true,
          displayPrompt: 'Skip question — build with your best defaults',
        });
      }
    },
    [loading, runGeneration]
  );

  const handleEnhancePrompt = useCallback(() => {
    setPrompt(prev =>
      enhanceUserPrompt(prev, {
        isExistingProject: hasGenerated,
        creationType,
      })
    );
  }, [hasGenerated, creationType]);

  const handlePolishUI = useCallback(() => {
    if (!gameCode || loading) return;
    void runGeneration(
      'Run a targeted design-only Polish UI pass: upgrade layout spacing (p-6 / gap-6), crisp typographic hierarchy, subtle hairline glassmorphic border-white/10 or border-slate-200/80 depth, smooth hover transitions, and realistic copy—while strictly preserving ALL existing JavaScript logic, functions, state, IDs, and window.GAME_CONFIG parameters.',
      undefined,
      { skipClarification: true }
    );
  }, [gameCode, loading, runGeneration]);

  const handleSelect3DMesh = useCallback((meshName: string) => {
    const cleanName = meshName.trim();
    if (!cleanName) return;
    setSelectedEditTarget(cleanName);
    setSidebarMode('build');
    setActiveTab('build');
    setPrompt(prev => {
      const stripped = prev.replace(/^\[Selected:\s*[^\]]+\]\s*/i, '');
      return `[Selected: ${cleanName}] ${stripped}`;
    });
  }, []);

  // Ref so the landing-page handler can trigger generation reliably after creationType settles
  const handleGenerateRef = useRef(handleGenerate);
  useEffect(() => { handleGenerateRef.current = handleGenerate; }, [handleGenerate]);

  useEffect(() => {
    if (creationType && !transitioning && pendingAutoStartRef.current) {
      const pending = pendingAutoStartRef.current;
      pendingAutoStartRef.current = null;
      handleGenerateRef.current(pending.prompt, pending.attachments);
    }
  }, [creationType, transitioning]);

  const handleRetry = useCallback(() => {
    if (lastPrompt) {
      runGeneration(lastPrompt);
    }
  }, [lastPrompt, runGeneration]);

  const handleSelectCodeFile = useCallback((filePath: string) => {
    setActiveTab('build');
    setWorkspaceView('code');
    setSelectedFilePath(filePath);
  }, []);

  const handleToolbarExportZip = useCallback(async () => {
    const useUnstoppable = studioSection === 'unstoppable' || (!gameCode && Boolean(unstoppableBundledHtml));
    const exportCode = useUnstoppable ? unstoppableBundledHtml : gameCode;
    const exportFiles = useUnstoppable
      ? (Object.keys(unstoppableFiles).length > 0 ? { ...(unstoppableFiles as VirtualFiles), 'index.html': unstoppableBundledHtml } : { 'index.html': unstoppableBundledHtml })
      : virtualFiles;
    const exportPrompt = useUnstoppable ? unstoppablePrompt : (lastPrompt || prompt);
    const exportType: CreationType = useUnstoppable ? 'game' : 'app';
    if (!exportCode || exportingToolbarZip) return;
    setExportingToolbarZip(true);
    try {
      const slug =
        (exportPrompt || 'endlock-project')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 48) || 'endlock-project';
      const zipBlob = await buildProjectZipBlob(
        exportFiles,
        exportCode,
        exportType,
        slug
      );
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setExportingToolbarZip(false);
    }
  }, [studioSection, unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, gameCode, exportingToolbarZip, lastPrompt, prompt, virtualFiles]);

  const buildHealthReport = useMemo<BuildHealthReport | null>(() => {
    if (!gameCode && Object.keys(virtualFiles).length === 0) return null;
    return scanBuildHealth(
      gameCode,
      Object.keys(virtualFiles).length > 0 ? virtualFiles : undefined
    );
  }, [gameCode, virtualFiles]);

  const handleFixAllBuildIssues = useCallback(() => {
    if (!creationType || (!gameCode && Object.keys(virtualFiles).length === 0)) return;
    if (gameCode) {
      setCodeHistory(prev => [...prev, gameCode]);
      setFilesHistory(prev => [...prev, virtualFiles]);
    }
    const fixed = autoFixBuildHealthIssues(gameCode, virtualFiles, creationType);
    const nextFiles =
      Object.keys(fixed.files).length > 0 ? fixed.files : { 'index.html': fixed.code };
    setGameCode(fixed.code);
    setVirtualFiles(nextFiles);
    setBuildHealthFixSummary(
      fixed.summary.length > 0 ? fixed.summary : ['Verified build structure and script order.']
    );
    setReloadKey(k => k + 1);
    const scope = currentProjectId ?? 'new';
    recordVersionSnapshot(scope, {
      prompt: 'Pre-publish Check Build auto-fix',
      code: fixed.code,
      files: nextFiles,
    });
    if (currentProjectId) {
      saveProject({
        prompt: lastPrompt || prompt || 'Pre-publish health fix',
        code: fixed.code,
        files: nextFiles,
        creationType,
        existingId: currentProjectId,
        messages: chatMessagesRef.current,
      });
    }
  }, [
    creationType,
    gameCode,
    virtualFiles,
    currentProjectId,
    lastPrompt,
    prompt,
    recordVersionSnapshot,
    saveProject,
  ]);

  const handlePublish = (input: {
    title: string;
    creator: string;
    desc: string;
    coverImage?: string;
  }) => {
    const useUnstoppable = studioSection === 'unstoppable' || (!gameCode && Boolean(unstoppableBundledHtml));
    const publishCode = useUnstoppable ? unstoppableBundledHtml : gameCode;
    const publishType: CreationType = useUnstoppable ? 'game' : 'app';
    const publishPrompt = useUnstoppable ? unstoppablePrompt : (lastPrompt || prompt);
    if (!publishCode) return;

    publishProject({
      title: input.title,
      creator: input.creator,
      desc:
        input.desc ||
        publishPrompt.slice(0, 180) ||
        'A custom AI-built app or game',
      code: publishCode,
      creationType: publishType,
      ...(input.coverImage ? { coverImage: input.coverImage } : {}),
    });
    setShowPublish(false);
    setStudioSection('challenge');
    setChallengeTab('vote');
  };

  const handleSendPlan = useCallback(
    async (planPrompt: string) => {
      const trimmed = planPrompt.trim();
      if (!trimmed || !creationType || planAbortRef.current) return;
      if (!isPuterAccountVerifiedRef.current) {
        pendingAfterAuthRef.current = { kind: 'plan', prompt: trimmed };
        setPuterAuthPrompted(true);
        return;
      }

      const controller = new AbortController();
      planAbortRef.current = controller;
      const seq = ++planSeqRef.current;
      lastPlanPromptRef.current = trimmed;
      setPlanLoading(true);

      const userPlanMsg: PlanMessage = {
        id: genId(),
        role: 'user',
        text: trimmed,
        createdAt: Date.now(),
      };
      const priorHistory = planMessagesRef.current
        .filter(m => !m.isError)
        .map(m => ({ role: m.role, text: m.text }));
      const msgsAfterUser = [...planMessagesRef.current, userPlanMsg];
      updatePlan(msgsAfterUser);

      let targetProjectId = currentProjectIdRef.current;
      if (!targetProjectId) {
        const created = await saveProject({
          prompt: trimmed,
          code: gameCode || '',
          files: Object.keys(virtualFiles).length > 0 ? virtualFiles : {},
          creationType,
          messages: chatMessagesRef.current,
          buildMessages: chatMessagesRef.current,
          planMessages: msgsAfterUser,
        });
        if (created) {
          targetProjectId = created.id;
          setCurrentProjectId(created.id);
          currentProjectIdRef.current = created.id;
        }
      } else {
        updateProjectPlanMessages(targetProjectId, msgsAfterUser);
      }

      try {
        const result = await generatePlan(
          trimmed,
          creationType,
          { signal: controller.signal },
          priorHistory,
          Object.keys(virtualFiles).length > 0 ? virtualFiles : undefined,
          language
        );

        if (
          controller.signal.aborted ||
          seq !== planSeqRef.current ||
          (targetProjectId && currentProjectIdRef.current !== targetProjectId)
        ) {
          return;
        }

        const hasPlanByok = Boolean(getStoredByokConfig() && getStoredByokConfig()?.provider !== 'kilo');
        const isPlanBusyOrQuota = Boolean(
          result.error &&
            !hasPlanByok &&
            (isTransientRateLimitError(result.error) || isCreditOrQuotaError(result.error))
        );
        const replyText = result.error
          ? isPlanBusyOrQuota
            ? PUTER_BUSY_RETRY_MESSAGE
            : result.error
          : result.text || 'No response generated.';

        if (isPlanBusyOrQuota) {
          setError(PUTER_BUSY_RETRY_MESSAGE);
          setIsTokenErrorBanner(false);
        }

        const replyMsg: PlanMessage = result.error
          ? {
              id: genId(),
              role: 'assistant',
              text: replyText,
              createdAt: Date.now(),
              isError: true,
            }
          : {
              id: genId(),
              role: 'assistant',
              text: replyText,
              createdAt: Date.now(),
            };

        const finalPlanMsgs = [...msgsAfterUser, replyMsg];
        updatePlan(finalPlanMsgs);
        if (targetProjectId) {
          updateProjectPlanMessages(targetProjectId, finalPlanMsgs);
        }
      } finally {
        if (planAbortRef.current === controller) {
          planAbortRef.current = null;
        }
        if (seq === planSeqRef.current) {
          setPlanLoading(false);
        }
      }
    },
    [
      creationType,
      gameCode,
      virtualFiles,
      language,
      saveProject,
      updatePlan,
      updateProjectPlanMessages,
      t,
    ]
  );

  const handleStopPlan = useCallback(() => {
    cancelActivePlan();
  }, [cancelActivePlan]);

  const handleRetryPlan = useCallback(() => {
    const promptToRetry = lastPlanPromptRef.current;
    if (!promptToRetry || planAbortRef.current) return;
    const cleaned = planMessagesRef.current.filter(m => !m.isError);
    updatePlan(cleaned.slice(0, -1));
    if (currentProjectIdRef.current) {
      updateProjectPlanMessages(currentProjectIdRef.current, cleaned.slice(0, -1));
    }
    void handleSendPlan(promptToRetry);
  }, [handleSendPlan, updatePlan, updateProjectPlanMessages]);

  const handleSendPlanPromptToBuilder = useCallback(
    (promptText: string) => {
      const cleanPrompt = promptText.trim();
      if (!cleanPrompt) return;
      setSidebarMode('build');
      setActiveTab('build');
      void runGeneration(cleanPrompt, undefined, { skipClarification: true });
    },
    [runGeneration]
  );

  const handleSidebarModeChange = useCallback((mode: SidebarMode) => {
    setSidebarMode(mode);
    setActiveTab('build');
  }, []);

  const handleLoadProject = useCallback((project: SavedProject) => {
    generationSeqRef.current++;
    if (generationAbortRef.current) {
      generationAbortRef.current.abort();
      generationAbortRef.current = null;
    }
    cancelActivePlan();
    setLoading(false);
    setAiStatus('');
    setStreamingCode('');
    clearActivities();
    clearBuildSteps();

    const rawFiles: VirtualFiles =
      project.files && Object.keys(project.files).length > 0
        ? project.files
        : project.code
        ? { 'index.html': project.code }
        : {};
    const loadedFiles = sanitizeVirtualFiles(rawFiles, project.creation_type);
    const cleanBundledCode =
      bundleVirtualFiles(loadedFiles, project.creation_type) ||
      (project.code ? sanitizeHtmlPreview(project.code) : '');

    if (project.creation_type === 'game') {
      const nextUnstoppableFiles: Partial<Record<UnstoppableFileName, string>> = {};
      for (const fname of UNSTOPPABLE_FILES) {
        if (typeof loadedFiles[fname] === 'string' && loadedFiles[fname]) {
          nextUnstoppableFiles[fname] = loadedFiles[fname];
        }
      }
      if (!nextUnstoppableFiles['index.html'] && cleanBundledCode) {
        nextUnstoppableFiles['index.html'] = cleanBundledCode;
      }
      setCreationType('game');
      localStorage.setItem(CREATION_KEY, 'game');
      setUnstoppableFiles(nextUnstoppableFiles);
      setUnstoppableBundledHtml(cleanBundledCode);
      setUnstoppablePrompt(project.prompt || project.title || '');
      setUnstoppableError('');
      setUnstoppableProjectId(project.id);
      unstoppableProjectIdRef.current = project.id;
      setUnstoppableView('preview');
      setStudioSection('unstoppable');
      setSaveStatus('idle');
      return;
    }

    setCreationType('app');
    localStorage.setItem(CREATION_KEY, 'app');
    setStudioSection('fast');
    setGameCode(cleanBundledCode);
    setVirtualFiles(loadedFiles);
    setSelectedFilePath(
      loadedFiles['index.html']
        ? 'index.html'
        : loadedFiles['App.tsx']
        ? 'App.tsx'
        : sortVirtualPaths(Object.keys(loadedFiles))[0] || ''
    );
    setHasGenerated(!!project.code);
    setPrompt('');
    setLastPrompt(project.prompt);
    setCurrentProjectId(project.id);
    currentProjectIdRef.current = project.id;
    setError('');
    setSaveStatus('idle');
    setCodeHistory([]);
    setFilesHistory([]);
    const restoredVersions = getScopedVersionHistory(project.id);
    if (restoredVersions.length > 0) {
      setVersionHistory(restoredVersions);
      setActiveVersionId(restoredVersions[restoredVersions.length - 1].id);
    } else if (cleanBundledCode) {
      const initialSnap: ProjectVersionSnapshot = {
        id: genId(),
        version: 1,
        prompt: project.prompt || project.title,
        code: cleanBundledCode,
        files: loadedFiles,
        timestamp: Date.now(),
      };
      setVersionHistory([initialSnap]);
      setActiveVersionId(initialSnap.id);
    } else {
      setVersionHistory([]);
      setActiveVersionId(null);
    }
    setNextStepSuggestions([]);
    setPendingClarification(null);
    pendingClarificationRef.current = null;
    setClarificationCustomReply('');

    const savedBuildMessages = project.buildMessages ?? project.messages;
    const restoredChat: ChatMessage[] =
      savedBuildMessages && savedBuildMessages.length > 0
        ? savedBuildMessages
        : project.code
        ? [
            { id: genId(), role: 'user', text: project.prompt, createdAt: Date.now() - 1000 },
            {
              id: genId(),
              role: 'assistant',
              text: `Loaded "${project.title}" into the live preview on the right! Try playing or testing it, and let me know what you'd like to tweak or add next.`,
              createdAt: Date.now(),
            },
          ]
        : [];
    const restoredPlan: PlanMessage[] = Array.isArray(project.planMessages)
      ? project.planMessages
      : [];
    updateChat(restoredChat);
    updatePlan(restoredPlan);
    lastPlanPromptRef.current = '';
    recentPromptsRef.current = project.prompt ? [project.prompt] : [];
    setSidebarMode(!project.code && restoredPlan.length > 0 ? 'plan' : 'build');
    setActiveTab('build');
    setWorkspaceView('preview');
    setReloadKey(k => k + 1);
    setTransitioning(false);
  }, [updateChat, updatePlan, cancelActivePlan, clearActivities, clearBuildSteps]);

  const handleDeleteProject = useCallback(async (id: string) => {
    const success = await deleteProject(id);
    if (success && id === currentProjectId) {
      cancelActivePlan();
      setCurrentProjectId(null);
      currentProjectIdRef.current = null;
      setGameCode('');
      setVirtualFiles({});
      setSelectedFilePath('');
      setHasGenerated(false);
      setPrompt('');
      setLastPrompt('');
      setCodeHistory([]);
      setFilesHistory([]);
      setVersionHistory([]);
      setActiveVersionId(null);
      setNextStepSuggestions([]);
      setPendingClarification(null);
      pendingClarificationRef.current = null;
      setClarificationCustomReply('');
      updateChat([]);
      updatePlan([]);
      lastPlanPromptRef.current = '';
    }
  }, [deleteProject, currentProjectId, updateChat, updatePlan, cancelActivePlan]);

  const handleRenameProject = useCallback(async (id: string, title: string) => {
    await renameProject(id, title);
  }, [renameProject]);

  const handleCreateNew = useCallback(() => {
    generationSeqRef.current++;
    if (generationAbortRef.current) {
      generationAbortRef.current.abort();
      generationAbortRef.current = null;
    }
    cancelActivePlan();
    setLoading(false);
    setAiStatus('');
    setStreamingCode('');
    clearActivities();
    clearBuildSteps();
    setGameCode('');
    setVirtualFiles({});
    setSelectedFilePath('');
    setHasGenerated(false);
    setPrompt('');
    setLastPrompt('');
    setCurrentProjectId(null);
    currentProjectIdRef.current = null;
    setSaveStatus('idle');
    setCodeHistory([]);
    setFilesHistory([]);
    setVersionHistory([]);
    setActiveVersionId(null);
    setNextStepSuggestions([]);
    setPendingClarification(null);
    pendingClarificationRef.current = null;
    setClarificationCustomReply('');
    setSelectedEditTarget('');
    setActiveVibe(null);
    updateChat([]);
    updatePlan([]);
    lastPlanPromptRef.current = '';
    recentPromptsRef.current = [];
    setSidebarMode('build');
    setActiveTab('build');
  }, [updateChat, updatePlan, clearActivities, clearBuildSteps, cancelActivePlan]);

  // Clear save status indicator after a few seconds
  useEffect(() => {
    if (saveStatus === 'saved' || saveStatus === 'error') {
      const timer = setTimeout(() => setSaveStatus('idle'), 3000);
      return () => clearTimeout(timer);
    }
  }, [saveStatus]);

  const handleRestoreVersion = useCallback(
    (snapshot: ProjectVersionSnapshot) => {
      if (loading || !snapshot) return;
      if (gameCode) {
        setCodeHistory(prev => [...prev, gameCode]);
        setFilesHistory(prev => [...prev, virtualFiles]);
      }
      const nextFiles =
        snapshot.files && Object.keys(snapshot.files).length > 0
          ? snapshot.files
          : { 'index.html': snapshot.code };
      setGameCode(snapshot.code);
      setVirtualFiles(nextFiles);
      setActiveVersionId(snapshot.id);
      setSelectedFilePath(prev =>
        prev && nextFiles[prev]
          ? prev
          : nextFiles['index.html']
          ? 'index.html'
          : nextFiles['App.tsx']
          ? 'App.tsx'
          : sortVirtualPaths(Object.keys(nextFiles))[0] || ''
      );
      setReloadKey(k => k + 1);
      setError('');
      if (currentProjectId && creationType) {
        saveProject({
          prompt: snapshot.prompt || lastPrompt || prompt || 'Restored version',
          code: snapshot.code,
          files: nextFiles,
          creationType,
          existingId: currentProjectId,
          messages: chatMessagesRef.current,
        });
      }
    },
    [loading, gameCode, virtualFiles, currentProjectId, creationType, lastPrompt, prompt, saveProject]
  );

  const handleUndoEdit = () => {
    if (codeHistory.length === 0) return;
    const prevCode = codeHistory[codeHistory.length - 1];
    const prevFiles = filesHistory[filesHistory.length - 1] ?? { 'index.html': prevCode };
    setCodeHistory(prev => prev.slice(0, -1));
    setFilesHistory(prev => prev.slice(0, -1));
    setGameCode(prevCode);
    setVirtualFiles(prevFiles);
    setSelectedFilePath(prev =>
      prev && prevFiles[prev]
        ? prev
        : prevFiles['App.tsx']
        ? 'App.tsx'
        : sortVirtualPaths(Object.keys(prevFiles))[0] || ''
    );
    setReloadKey(k => k + 1);
    setError('');
    if (currentProjectId && creationType) {
      saveProject({
        prompt: lastPrompt || prompt || 'Restored version',
        code: prevCode,
        files: prevFiles,
        creationType,
        existingId: currentProjectId,
        messages: chatMessagesRef.current,
      });
    }
  };

  const handleRunPreview = () => {
    setWorkspaceView('preview');
    setActiveTab('build');
    setReloadKey(k => k + 1);
  };

  const displayFiles: VirtualFiles =
    Object.keys(virtualFiles).length > 0
      ? virtualFiles
      : gameCode
      ? { [creationType === 'game' ? 'game.html' : 'app.html']: gameCode }
      : {};
  const orderedFilePaths = sortVirtualPaths(Object.keys(displayFiles));
  const activeFileKey =
    selectedFilePath && displayFiles[selectedFilePath]
      ? selectedFilePath
      : displayFiles['App.tsx']
      ? 'App.tsx'
      : orderedFilePaths[0] || '';
  const activeFileContent = activeFileKey ? displayFiles[activeFileKey] : '';

  const handleCopyCode = async () => {
    const textToCopy = activeFileContent || gameCode;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // clipboard unavailable
    }
  };

  const handleToggleFullscreen = () => {
    const el = workspaceRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if (el.requestFullscreen) {
      el.requestFullscreen();
    }
  };

  const handleCopyLiveAppLink = useCallback(async () => {
    const useUnstoppable = studioSection === 'unstoppable' || (!gameCode && Boolean(unstoppableBundledHtml));
    const shareCode = useUnstoppable ? unstoppableBundledHtml : gameCode;
    const shareFiles = useUnstoppable
      ? (Object.keys(unstoppableFiles).length > 0 ? { ...(unstoppableFiles as VirtualFiles), 'index.html': unstoppableBundledHtml } : { 'index.html': unstoppableBundledHtml })
      : virtualFiles;
    const sharePrompt = useUnstoppable ? unstoppablePrompt : (lastPrompt || prompt);
    const shareType: CreationType = useUnstoppable ? 'game' : 'app';
    const shareProjId = useUnstoppable ? unstoppableProjectId : currentProjectId;
    if (!shareCode && Object.keys(shareFiles).length === 0) return;
    try {
      const appId = sanitizeEndlockAppId(shareProjId, sharePrompt);
      const shareUrl = await buildLiveAppShareUrl({
        appId,
        title: sharePrompt || 'Endlock Live App',
        creationType: shareType,
        prompt: sharePrompt,
        code: shareCode,
        files: Object.keys(shareFiles).length > 0 ? shareFiles : undefined,
      });
      const ok = await copyTextToClipboard(shareUrl);
      if (ok) {
        setCopiedLiveLink(true);
        setTimeout(() => setCopiedLiveLink(false), 2500);
      }
    } catch {
      // clipboard unavailable
    }
  }, [studioSection, unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, unstoppableProjectId, currentProjectId, gameCode, virtualFiles, lastPrompt, prompt]);

  const fullScreenPlayerApp = useMemo(() => {
    if (sharedLiveApp) {
      return {
        source: 'shared' as const,
        title: sharedLiveApp.title || 'Endlock Live App',
        creationType: sharedLiveApp.creationType,
        prompt: sharedLiveApp.prompt || sharedLiveApp.title,
        code: sharedLiveApp.code,
        files: sharedLiveApp.files,
      };
    }
    if (activeShowcaseProject) {
      const preparedCode = prepareStandalonePlayHtml({
        appId: activeShowcaseProject.id,
        title: activeShowcaseProject.title,
        code: activeShowcaseProject.code,
      });
      return {
        source: 'showcase' as const,
        title: activeShowcaseProject.title || 'Endlock Showcase App',
        creationType: activeShowcaseProject.creationType,
        prompt: activeShowcaseProject.desc || activeShowcaseProject.title,
        code: preparedCode,
        files: undefined as VirtualFiles | undefined,
      };
    }
    return null;
  }, [sharedLiveApp, activeShowcaseProject]);

  const handleExitFullScreenPlayer = useCallback(() => {
    if (sharedLiveApp) {
      setSharedLiveApp(null);
      clearShareParamsFromUrl();
    }
    setActiveShowcaseProject(null);
  }, [sharedLiveApp]);

  const handleRemixFullScreenPlayer = useCallback(() => {
    if (!fullScreenPlayerApp) return;
    const filesToLoad =
      fullScreenPlayerApp.files && Object.keys(fullScreenPlayerApp.files).length > 0
        ? sanitizeVirtualFiles(fullScreenPlayerApp.files, fullScreenPlayerApp.creationType)
        : { 'index.html': fullScreenPlayerApp.code };
    setCreationType(fullScreenPlayerApp.creationType);
    localStorage.setItem(CREATION_KEY, fullScreenPlayerApp.creationType);
    setGameCode(fullScreenPlayerApp.code);
    setVirtualFiles(filesToLoad);
    setSelectedFilePath(
      filesToLoad['index.html']
        ? 'index.html'
        : filesToLoad['App.tsx']
        ? 'App.tsx'
        : sortVirtualPaths(Object.keys(filesToLoad))[0] || ''
    );
    setHasGenerated(true);
    setLastPrompt(fullScreenPlayerApp.prompt || fullScreenPlayerApp.title);
    setPrompt('');
    setCurrentProjectId(null);
    currentProjectIdRef.current = null;
    setError('');
    setCodeHistory([]);
    setFilesHistory([]);
    setNextStepSuggestions([]);
    updateChat([
      {
        id: genId(),
        role: 'assistant',
        text: `Loaded "${fullScreenPlayerApp.title}" into the builder! Describe any changes or upgrades you'd like to make next.`,
        createdAt: Date.now(),
      },
    ]);
    updatePlan([]);
    setSidebarMode('build');
    setActiveTab('build');
    setWorkspaceView('preview');
    setReloadKey(k => k + 1);
    setShowWelcome(false);
    setSharedLiveApp(null);
    setActiveShowcaseProject(null);
    clearShareParamsFromUrl();
  }, [fullScreenPlayerApp, updateChat, updatePlan, setShowWelcome]);

  useEffect(() => {
    if (!fullScreenPlayerApp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleExitFullScreenPlayer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullScreenPlayerApp, handleExitFullScreenPlayer]);

  const PUTER_EMAILS_STORAGE_KEY = 'endlock_puter_profile_emails';

  const readSavedPuterEmail = useCallback((userKey: string): string => {
    if (!userKey) return '';
    try {
      const raw = localStorage.getItem(PUTER_EMAILS_STORAGE_KEY);
      if (!raw) return '';
      const map = JSON.parse(raw) as Record<string, unknown>;
      const val = map && typeof map === 'object' ? map[userKey] : '';
      return typeof val === 'string' && isValidRealEmail(val) ? val.trim().toLowerCase() : '';
    } catch {
      return '';
    }
  }, []);

  const writeSavedPuterEmail = useCallback((userKey: string, email: string) => {
    if (!userKey || !isValidRealEmail(email)) return;
    try {
      const raw = localStorage.getItem(PUTER_EMAILS_STORAGE_KEY);
      const map: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
      const next = map && typeof map === 'object' ? { ...map, [userKey]: email.trim().toLowerCase() } : { [userKey]: email.trim().toLowerCase() };
      localStorage.setItem(PUTER_EMAILS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const waitForPuterAuthSdk = useCallback(async (maxWaitMs = 2600) => {
    type PuterAuthApi = {
      isSignedIn?: () => boolean;
      signIn?: (opts?: unknown) => Promise<unknown>;
      signOut?: () => Promise<unknown> | void;
      getUser?: () => Promise<{ uuid?: string; username?: string; email?: string; is_temp?: boolean } | null>;
    };
    const getAuth = (): PuterAuthApi | null => {
      if (typeof window === 'undefined') return null;
      const w = window as unknown as { puter?: { auth?: PuterAuthApi } };
      return w.puter?.auth && typeof w.puter.auth.signIn === 'function' ? w.puter.auth : null;
    };
    const existing = getAuth();
    if (existing) return existing;
    if (typeof document !== 'undefined' && !document.querySelector('script[src*="puter.com"]')) {
      const s = document.createElement('script');
      s.src = 'https://js.puter.com/v2/puter.js';
      s.async = true;
      document.head.appendChild(s);
    }
    const deadline = Date.now() + maxWaitMs;
    while (Date.now() < deadline) {
      await new Promise(resolve => window.setTimeout(resolve, 180));
      const auth = getAuth();
      if (auth) return auth;
    }
    return getAuth();
  }, []);

  const markOnboardingComplete = useCallback(() => {
    setHasCompletedOnboarding(true);
    setShowWelcome(false);
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // ignore storage failure
    }
  }, [setShowWelcome]);

  // Restore active Puter.js session on mount (tokens remain strictly managed by Puter SDK)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const auth = await waitForPuterAuthSdk(2200);
      if (cancelled || !auth || typeof auth.isSignedIn !== 'function') return;
      try {
        if (!auth.isSignedIn()) return;
        const user = typeof auth.getUser === 'function' ? await auth.getUser() : null;
        if (cancelled || !user || !user.username || user.is_temp === true) return;
        const userKey = user.uuid || user.username;
        const resolvedEmail =
          user.email && isValidRealEmail(user.email)
            ? user.email.trim().toLowerCase()
            : readSavedPuterEmail(userKey);
        setPuterUser({
          uuid: user.uuid,
          username: user.username,
          email: resolvedEmail || undefined,
          is_temp: Boolean(user.is_temp),
        });
        if (resolvedEmail) {
          setPuterEmail(resolvedEmail);
          setPuterEmailInput(resolvedEmail);
          if (hasChosen) {
            markOnboardingComplete();
          }
        }
      } catch {
        // leave unverified until explicit sign-in
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [waitForPuterAuthSdk, readSavedPuterEmail, hasChosen, markOnboardingComplete]);

  const handlePuterSignIn = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (puterAuthBusy) return;
      const normalizedEmail = puterEmailInput.trim().toLowerCase();
      if (!isValidRealEmail(normalizedEmail)) {
        setPuterAuthError('Please enter a valid real email address (test or disposable addresses are not allowed).');
        return;
      }
      setPuterAuthError('');
      setPuterAuthBusy(true);
      try {
        const auth = await waitForPuterAuthSdk(3000);
        if (!auth || typeof auth.signIn !== 'function') {
          throw new Error('Puter.js SDK is not reachable right now. Check your connection and try again.');
        }
        const alreadySignedIn = typeof auth.isSignedIn === 'function' && auth.isSignedIn();
        if (!alreadySignedIn) {
          await auth.signIn();
        }
        const user = typeof auth.getUser === 'function' ? await auth.getUser() : null;
        if (!user || !user.username) {
          throw new Error('Could not verify your Puter.js account. Please complete sign-in and try again.');
        }
        if (user.is_temp === true) {
          if (typeof auth.signOut === 'function') {
            await Promise.resolve(auth.signOut()).catch(() => {});
          }
          throw new Error('Temporary guest accounts are not allowed. Please sign in with a real Puter.js account.');
        }
        const verifiedEmail =
          user.email && isValidRealEmail(user.email)
            ? user.email.trim().toLowerCase()
            : normalizedEmail;
        const userKey = user.uuid || user.username;
        writeSavedPuterEmail(userKey, verifiedEmail);
        setPuterUser({
          uuid: user.uuid,
          username: user.username,
          email: verifiedEmail,
          is_temp: false,
        });
        setPuterEmail(verifiedEmail);
        setPuterEmailInput(verifiedEmail);
        isPuterAccountVerifiedRef.current = true;
        setPuterAuthPrompted(false);
        markOnboardingComplete();
        const pending = pendingAfterAuthRef.current;
        pendingAfterAuthRef.current = null;
        if (pending) {
          window.setTimeout(() => {
            if (pending.kind === 'landing') {
              handleBuildFromLandingRef.current?.(pending.prompt, pending.attachments);
            } else if (pending.kind === 'build') {
              void runGenerationRef.current?.(pending.prompt, pending.attachments, pending.options);
            } else if (pending.kind === 'unstoppable') {
              void handleRunUnstoppableRef.current?.();
            } else if (pending.kind === 'plan') {
              void handleSendPlanRef.current?.(pending.prompt);
            }
          }, 0);
        }
      } catch (err) {
        setPuterAuthError(
          err instanceof Error ? err.message : 'Unable to complete Puter.js sign-in. Please try again.'
        );
      } finally {
        setPuterAuthBusy(false);
      }
    },
    [puterAuthBusy, puterEmailInput, waitForPuterAuthSdk, writeSavedPuterEmail, markOnboardingComplete]
  );

  const openChangePuterEmailModal = useCallback(() => {
    setChangeEmailDraft(puterEmail || puterEmailInput || '');
    setChangeEmailError('');
    setShowCreditsMenu(false);
    setChangePuterEmailOpen(true);
  }, [puterEmail, puterEmailInput]);

  const handleSaveChangedPuterEmail = useCallback(
    async (switchAccount: boolean) => {
      if (changeEmailBusy) return;
      const normalized = changeEmailDraft.trim().toLowerCase();
      if (!isValidRealEmail(normalized)) {
        setChangeEmailError('Please enter a valid personal or work email address.');
        return;
      }
      setChangeEmailBusy(true);
      setChangeEmailError('');
      try {
        if (switchAccount) {
          const auth = await waitForPuterAuthSdk(4000);
          if (!auth || typeof auth.signIn !== 'function') {
            throw new Error('Puter.js is still loading. Please try again in a moment.');
          }
          if (typeof auth.signOut === 'function') {
            await Promise.resolve(auth.signOut()).catch(() => {});
          }
          await Promise.resolve(auth.signIn());
          const user = typeof auth.getUser === 'function' ? await auth.getUser() : null;
          if (!user || !user.username || user.is_temp === true) {
            throw new Error('Please sign in with a real Puter.js account (guest accounts are not allowed).');
          }
          const userKey = user.uuid || user.username;
          writeSavedPuterEmail(userKey, normalized);
          setPuterUser({
            uuid: user.uuid,
            username: user.username,
            email: normalized,
            is_temp: false,
          });
        } else if (puterUser?.username) {
          const userKey = puterUser.uuid || puterUser.username;
          writeSavedPuterEmail(userKey, normalized);
          setPuterUser({ ...puterUser, email: normalized });
        }
        setPuterEmail(normalized);
        setPuterEmailInput(normalized);
        isPuterAccountVerifiedRef.current = Boolean(puterUser?.username || switchAccount);
        markOnboardingComplete();
        setChangePuterEmailOpen(false);
      } catch (err) {
        setChangeEmailError(
          err instanceof Error ? err.message : 'Unable to update Puter.js email right now.'
        );
      } finally {
        setChangeEmailBusy(false);
      }
    },
    [changeEmailBusy, changeEmailDraft, puterUser, waitForPuterAuthSdk, writeSavedPuterEmail, markOnboardingComplete]
  );

  const handlePuterSignOut = useCallback(async () => {
    try {
      const w = window as unknown as { puter?: { auth?: { signOut?: () => Promise<unknown> | void } } };
      if (typeof w.puter?.auth?.signOut === 'function') {
        await Promise.resolve(w.puter.auth.signOut());
      }
    } catch {
      // ignore sign-out error
    }
    setPuterUser(null);
    setPuterEmail('');
    isPuterAccountVerifiedRef.current = false;
    pendingAfterAuthRef.current = null;
    setShowCreditsMenu(false);
  }, []);

  const hasExternalByokKey = Boolean(byokConfig && byokConfig.provider !== 'kilo');
  const isPuterAccountVerified = Boolean(
    puterUser && !puterUser.is_temp && puterUser.username && isValidRealEmail(puterEmail)
  );
  isPuterAccountVerifiedRef.current = isPuterAccountVerified;

  const isOutsideAiStudioIframe =
    typeof window !== 'undefined' &&
    window.self === window.top &&
    !window.location.hostname.includes('scf.usercontent.goog');
  const showMandatoryPuterGate =
    !isPuterAccountVerified &&
    !resolvingSharedApp &&
    !fullScreenPlayerApp &&
    (isOutsideAiStudioIframe || puterAuthPrompted);

  const unstoppableCostEstimate = useMemo(
    () =>
      calculatePromptCost(unstoppablePrompt.trim() || '3D game', {
        mode: 'build',
        hasByokKey: hasExternalByokKey,
        isFollowUp: false,
      }),
    [unstoppablePrompt, hasExternalByokKey]
  );

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Live elapsed timer for Unstoppable Engine builds
  useEffect(() => {
    if (!unstoppableRunning) return;
    const id = window.setInterval(() => {
      setUnstoppableElapsedMs(Date.now() - unstoppableStartRef.current);
    }, 250);
    return () => window.clearInterval(id);
  }, [unstoppableRunning]);

  useEffect(() => {
    return () => {
      unstoppableAbortRef.current?.abort();
    };
  }, []);

  const unstoppableVirtualFiles = useMemo<VirtualFiles | undefined>(() => {
    if (!unstoppableIsFinal || !unstoppableBundledHtml) return undefined;
    const out: VirtualFiles = {};
    for (const fname of UNSTOPPABLE_FILES) {
      const content = unstoppableFiles[fname];
      if (typeof content === 'string') out[fname] = content;
    }
    out['index.html'] = unstoppableBundledHtml;
    return out;
  }, [unstoppableIsFinal, unstoppableBundledHtml, unstoppableFiles]);

  const formatElapsed = useCallback((ms: number) => {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }, []);

  // Save Unstoppable Engine builds strictly inside their own game project slot without overwriting App Builder preview state
  const syncUnstoppableToStudio = useCallback(
    async (
      bundled: string,
      filesMap: Partial<Record<UnstoppableFileName, string>>,
      visionPrompt: string,
      _openInFast: boolean
    ) => {
      if (!bundled) return;
      const virtual: VirtualFiles = {};
      for (const fname of UNSTOPPABLE_FILES) {
        if (typeof filesMap[fname] === 'string' && filesMap[fname]) {
          virtual[fname] = filesMap[fname] as string;
        }
      }
      virtual['index.html'] = bundled;
      try {
        setSaveStatus('saving');
        const saved = await saveProject({
          prompt: visionPrompt,
          code: bundled,
          files: virtual,
          creationType: 'game',
          existingId: unstoppableProjectIdRef.current ?? undefined,
          messages: [],
          buildMessages: [],
          planMessages: [],
        });
        if (saved) {
          setUnstoppableProjectId(saved.id);
          unstoppableProjectIdRef.current = saved.id;
          setSaveStatus('saved');
        } else {
          setSaveStatus('idle');
        }
      } catch {
        setSaveStatus('error');
      }
    },
    [saveProject]
  );

  const handleRunUnstoppable = useCallback(
    async (runOpts?: {
      overridePrompt?: string;
      resumeFromSprint?: number;
      baseFiles?: Partial<Record<UnstoppableFileName, string>>;
      isEvolve?: boolean;
    }) => {
      const vision = (runOpts?.overridePrompt ?? unstoppablePrompt).trim();
      if (!vision || unstoppableRunning) return;
      const isRetry = typeof runOpts?.resumeFromSprint === 'number' && runOpts.resumeFromSprint > 0;
      if (!isRetry && !runOpts?.isEvolve) {
        const ruleViolation = checkActiveChallengeBeforeBuild('game', vision);
        if (ruleViolation) {
          setUnstoppableError(ruleViolation);
          return;
        }
      }
      if (!isPuterAccountVerifiedRef.current) {
        pendingAfterAuthRef.current = { kind: 'unstoppable' };
        setPuterAuthPrompted(true);
        return;
      }

      const storedByok = getStoredByokConfig();
      const hasExtByok = Boolean(storedByok && storedByok.provider !== 'kilo');
      const buildCost = isRetry
        ? 0
        : calculatePromptCost(vision, {
            mode: 'build',
            hasByokKey: hasExtByok,
            isFollowUp: Boolean(runOpts?.isEvolve),
          }).cost;
      const currentBalance = getStoredBuildCredits();
      if (!isRetry && !hasExtByok && currentBalance < buildCost) {
        pendingUnstoppableBuildRef.current = true;
        pendingBuildRef.current = null;
        pendingLandingBuildRef.current = null;
        setHasPendingBuild(true);
        setRateLimitReached(false);
        setRequiredRewardCost(buildCost);
        setUnstoppableError(`This 3D build needs ${buildCost} credits (you have ${formatCredits(currentBalance)}). Watch a fast ad for +3.0 credits to continue.`);
        setShowAdRewardModal(true);
        return;
      }

      if (!isRetry && !runOpts?.isEvolve) {
        consumeActiveChallengePrompt('game');
      }

      const useDirector = isComplexMultiFeaturePrompt(vision) || isRetry || Boolean(runOpts?.isEvolve);
      const resumeIdx = runOpts?.resumeFromSprint ?? 0;
      const existingMission = unstoppableDirectorMissionRef.current;
      let latestFiles: Partial<Record<UnstoppableFileName, string>> = { ...(runOpts?.baseFiles || {}) };
      let latestBundled = unstoppableBundledHtml;
      let missionStart = Date.now();

      if (useDirector) {
        const sprints =
          isRetry && existingMission
            ? existingMission.sprints.map(s =>
                s.index < resumeIdx ? s : { ...s, status: 'pending' as const, error: undefined }
              )
            : decomposePromptIntoSprints(vision, 'game');
        const checkpoints =
          isRetry && existingMission
            ? existingMission.checkpoints.filter(c => c.sprintIndex < resumeIdx)
            : [];
        missionStart = Date.now();
        setUnstoppableDirectorMission({
          mode: 'game',
          originalPrompt: vision,
          sprints: sprints.map(s => (s.index === resumeIdx ? { ...s, status: 'running' } : s)),
          checkpoints,
          projectMapJson: existingMission?.projectMapJson || '',
          projectMap: existingMission?.projectMap || null,
          running: true,
          currentSprintIndex: resumeIdx,
          startedAt: missionStart,
          dismissed: false,
        });
      }

      if (unstoppableAbortRef.current) unstoppableAbortRef.current.abort();
      const controller = new AbortController();
      unstoppableAbortRef.current = controller;
      unstoppableStartRef.current = Date.now();
      setUnstoppableRunning(true);
      setUnstoppableElapsedMs(0);
      setUnstoppableError('');
      setUnstoppableProvider('');
      setUnstoppableIsFinal(false);
      if (!runOpts?.isEvolve && !isRetry) {
        setUnstoppableBundledHtml('');
        setUnstoppableFiles({});
        setUnstoppableView('files');
      }
      setUnstoppableQaLoops([]);
      setUnstoppableFileMeta({});
      setUnstoppableSelectedFile('GDD.json');
      setUnstoppableStages(UNSTOPPABLE_STAGE_DEFS.map(d => ({ id: d.id, status: 'pending', detail: d.outputs })));

      const saveUnstoppableSprintCheckpoint = (sprintIdx: number, allFiles: Partial<Record<UnstoppableFileName, string>>, bundled: string) => {
        if (!useDirector) return;
        const virtual: Record<string, string> = {};
        for (const fname of UNSTOPPABLE_FILES) {
          if (typeof allFiles[fname] === 'string' && allFiles[fname]) virtual[fname] = allFiles[fname] as string;
        }
        if (bundled) virtual['index.html'] = bundled;
        setUnstoppableDirectorMission(prev => {
          if (!prev) return prev;
          const completed = prev.sprints.filter(s => s.index <= sprintIdx).map(s => s.title);
          const nextGoal = prev.sprints[sprintIdx + 1]?.goal || 'All planned sprints complete.';
          const extracted = extractProjectMapJson(virtual, bundled, {
            mode: 'game',
            completedSprints: completed,
            nextSprintGoal: nextGoal,
            prompt: vision,
          });
          virtual['PROJECT_MAP.json'] = extracted.json;
          const cp: DirectorCheckpoint = {
            sprintIndex: sprintIdx,
            sprintTitle: prev.sprints[sprintIdx]?.title || `Sprint ${sprintIdx + 1}`,
            code: bundled,
            files: virtual,
            projectMap: extracted.map,
            projectMapJson: extracted.json,
            timestamp: Date.now(),
          };
          return {
            ...prev,
            projectMap: extracted.map,
            projectMapJson: extracted.json,
            checkpoints: [...prev.checkpoints.filter(c => c.sprintIndex !== sprintIdx), cp],
            currentSprintIndex: Math.min(sprintIdx + 1, prev.sprints.length - 1),
            sprints: prev.sprints.map(s => {
              if (s.index <= sprintIdx) {
                return s.status === 'done'
                  ? s
                  : { ...s, status: 'done', durationMs: s.durationMs ?? Math.max(400, Date.now() - missionStart) };
              }
              if (s.index === sprintIdx + 1) return { ...s, status: 'running' };
              return s;
            }),
          };
        });
      };

      const retryTimerId = isRetry ? window.setTimeout(() => controller.abort(), 16000) : null;

      try {
        const result = await runUnstoppablePipeline({
          prompt: vision,
          presetId: unstoppablePresetId,
          signal: controller.signal,
          cooldownMs: isRetry ? 600 : 3500,
          enableAiQaLoops: !isRetry,
          projectMapJson: existingMission?.projectMapJson || undefined,
          sprintContext:
            useDirector && existingMission?.sprints[resumeIdx]
              ? {
                  index: resumeIdx,
                  title: existingMission.sprints[resumeIdx].title,
                  goal: existingMission.sprints[resumeIdx].goal,
                }
              : undefined,
          baseFiles: runOpts?.baseFiles,
          onStageChange: nextStages => {
            setUnstoppableStages(nextStages);
            const doneIds = new Set(nextStages.filter(s => s.status === 'done').map(s => s.id));
            if (doneIds.has(2)) saveUnstoppableSprintCheckpoint(0, latestFiles, latestBundled);
            if (doneIds.has(3)) saveUnstoppableSprintCheckpoint(1, latestFiles, latestBundled);
            if (doneIds.has(5)) saveUnstoppableSprintCheckpoint(2, latestFiles, latestBundled);
          },
          onFileUpdate: (meta, allFiles) => {
            latestFiles = allFiles;
            setUnstoppableFiles(allFiles);
            setUnstoppableFileMeta(prev => ({ ...prev, [meta.name]: meta }));
            if (meta.status === 'verified' || meta.status === 'repaired') {
              setUnstoppableSelectedFile(meta.name);
            }
          },
          onPreviewReady: (bundled, isFinal) => {
            latestBundled = bundled;
            setUnstoppableBundledHtml(bundled);
            setUnstoppableIsFinal(isFinal);
            setUnstoppableView('preview');
          },
          onQALoop: report => setUnstoppableQaLoops(prev => [...prev, report]),
          onProviderChange: label => setUnstoppableProvider(label),
        });
        const storedByokNow = getStoredByokConfig();
        const hasExtByokNow = Boolean(storedByokNow && storedByokNow.provider !== 'kilo');
        if (!isRetry && !hasExtByokNow && buildCost > 0 && result.bundledHtml) {
          deductBuildCredits(buildCost);
        }
        setUnstoppableElapsedMs(result.elapsedMs);
        saveUnstoppableSprintCheckpoint(3, result.files, result.bundledHtml);
        if (useDirector) {
          setUnstoppableDirectorMission(prev =>
            prev
              ? {
                  ...prev,
                  running: false,
                  completedAt: Date.now(),
                  sprints: prev.sprints.map(s => ({ ...s, status: 'done' })),
                }
              : prev
          );
        }
        await syncUnstoppableToStudio(result.bundledHtml, result.files, vision, false);
      } catch (err) {
        const rawMsg = err instanceof Error ? err.message : 'Unstoppable Engine build failed.';
        const isAbort = (err as Error)?.name === 'AbortError';
        const isBusy = !hasExtByok && (isTransientRateLimitError(rawMsg) || isCreditOrQuotaError(rawMsg));
        const friendly = isAbort
          ? isRetry
            ? 'Sprint retry timed out. Click Retry on the checklist to try again.'
            : 'Build cancelled.'
          : isBusy
            ? PUTER_BUSY_RETRY_MESSAGE
            : rawMsg;
        setUnstoppableError(friendly);
        if (useDirector) {
          setUnstoppableDirectorMission(prev =>
            prev
              ? {
                  ...prev,
                  running: false,
                  sprints: prev.sprints.map(s =>
                    s.status === 'running' ? { ...s, status: 'failed', error: friendly } : s
                  ),
                }
              : prev
          );
        }
      } finally {
        if (retryTimerId !== null) window.clearTimeout(retryTimerId);
        if (unstoppableAbortRef.current === controller) {
          unstoppableAbortRef.current = null;
        }
        setUnstoppableRunning(false);
      }
    },
    [
      unstoppablePrompt,
      unstoppablePresetId,
      unstoppableRunning,
      unstoppableBundledHtml,
      syncUnstoppableToStudio,
      checkActiveChallengeBeforeBuild,
      consumeActiveChallengePrompt,
    ]
  );

  const handleEnhanceUnstoppablePrompt = useCallback(() => {
    setUnstoppablePrompt(prev =>
      enhanceUserPrompt(prev, {
        isExistingProject: Boolean(unstoppableBundledHtml),
        creationType: 'game',
      })
    );
  }, [unstoppableBundledHtml]);

  const handleEvolveUnstoppableGame = useCallback(() => {
    if (!unstoppableBundledHtml || unstoppableRunning) return;
    const evolved = buildUnstoppableEvolvePrompt(
      unstoppablePrompt,
      unstoppableDirectorMissionRef.current?.projectMapJson
    );
    void handleRunUnstoppable({
      overridePrompt: evolved,
      baseFiles: unstoppableFiles,
      isEvolve: true,
    });
  }, [unstoppableBundledHtml, unstoppableRunning, unstoppablePrompt, unstoppableFiles, handleRunUnstoppable]);

  const handleTriggerAppAiTest = useCallback(() => {
    setWorkspaceView('preview');
    setActiveTab('build');
    window.setTimeout(() => {
      const root = workspaceRef.current;
      if (!root) return;
      const aiBtn = root.querySelector('button[data-tour="ai-test"]') as HTMLButtonElement | null;
      if (aiBtn) aiBtn.click();
    }, 150);
  }, []);

  handleBuildFromLandingRef.current = handleBuildFromLanding;
  runGenerationRef.current = runGeneration;
  handleRunUnstoppableRef.current = handleRunUnstoppable;
  handleSendPlanRef.current = handleSendPlan;

  const handleStopUnstoppable = useCallback(() => {
    unstoppableAbortRef.current?.abort();
  }, []);

  const handleTriggerUnstoppableAiTest = useCallback(() => {
    setUnstoppableView('preview');
    window.setTimeout(() => {
      const wrap = unstoppablePreviewWrapRef.current;
      if (!wrap) return;
      const aiBtn =
        (wrap.querySelector('button[data-tour="ai-test"]') as HTMLButtonElement | null) ||
        Array.from(wrap.querySelectorAll('button')).find(b => /AI Test|Stop Test|Testing…/i.test(b.textContent || '')) ||
        null;
      if (aiBtn) aiBtn.click();
    }, 150);
  }, []);

  const handleToggleUnstoppableTweakPhysics = useCallback(() => {
    setUnstoppableView('preview');
    setUnstoppableShowTools(true);
    window.setTimeout(() => {
      const wrap = unstoppablePreviewWrapRef.current;
      if (!wrap) return;
      const tweakBtn = wrap.querySelector('button[data-tour="tweak-physics"]') as HTMLButtonElement | null;
      if (tweakBtn) tweakBtn.click();
    }, 150);
  }, []);

  const handleOpenRewardModal = useCallback(() => {
    const storedByok = getStoredByokConfig();
    const hasExt = Boolean(storedByok && storedByok.provider !== 'kilo');
    if (hasExt) return;
    setRateLimitReached(false);
    setShowCreditsMenu(false);
    setShowAdRewardModal(true);
  }, []);

  const dismissRewardModalSafe = useCallback(() => {
    const activeCloseBtn = document.querySelector(
      '[aria-labelledby="endlock-reward-modal-title"] button[aria-label="Close"]'
    ) as HTMLButtonElement | null;
    if (activeCloseBtn?.disabled) return;
    setShowAdRewardModal(false);
    setRateLimitReached(false);
    setRequiredRewardCost(null);
    setHasPendingBuild(false);
    pendingLandingBuildRef.current = null;
    pendingBuildRef.current = null;
    pendingUnstoppableBuildRef.current = false;
  }, []);

  useEffect(() => {
    const onGlobalEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (changePuterEmailOpen && !changeEmailBusy) {
        setChangePuterEmailOpen(false);
        return;
      }
      if (showAdRewardModal) {
        dismissRewardModalSafe();
        return;
      }
      if (showCreditsMenu) setShowCreditsMenu(false);
      if (showDeviceMenu) setShowDeviceMenu(false);
    };
    window.addEventListener('keydown', onGlobalEscape);
    return () => window.removeEventListener('keydown', onGlobalEscape);
  }, [changePuterEmailOpen, changeEmailBusy, showAdRewardModal, dismissRewardModalSafe, showCreditsMenu, showDeviceMenu]);

  const handleSwitchStudioSection = useCallback((next: 'fast' | 'unstoppable' | 'challenge') => {
    setStudioSection(next);
    setShowCreditsMenu(false);
    setShowDeviceMenu(false);
    if (next === 'unstoppable') {
      if (!creationType) {
        setCreationType('game');
        localStorage.setItem(CREATION_KEY, 'game');
      }
    } else if (next === 'challenge') {
      if (!creationType) {
        setCreationType('app');
        localStorage.setItem(CREATION_KEY, 'app');
      }
      setActiveTab('feed');
    } else {
      setCreationType('app');
      localStorage.setItem(CREATION_KEY, 'app');
      if (activeTab === 'feed') setActiveTab('build');
    }
  }, [creationType, activeTab]);

  if (resolvingSharedApp) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
          <p className="text-xs font-medium text-slate-300">Loading Live App...</p>
        </div>
      </div>
    );
  }

  // Clean Distraction-Free Full-Screen Player Mode (Community Showcase Play & #code= / ?share= / ?app= links)
  if (fullScreenPlayerApp) {
    return (
      <div className="fixed inset-0 z-[100] h-screen w-screen overflow-hidden bg-slate-950">
        <iframe
          title={fullScreenPlayerApp.title}
          srcDoc={fullScreenPlayerApp.code}
          sandbox={ZERO_TRUST_IFRAME_SANDBOX}
          referrerPolicy="no-referrer"
          className={`h-full w-full border-0 outline-none ${
            fullScreenPlayerApp.creationType === 'game' ? 'bg-slate-950' : 'bg-white'
          }`}
        />

        {/* Minimal Floating Top Bar: Project Title + Zero-Trust + Report Abuse + Remix + Exit */}
        <div className="pointer-events-none fixed inset-x-0 top-3 z-20 flex flex-col items-center gap-2 px-3">
          <div className="pointer-events-auto inline-flex max-w-[min(96vw,880px)] items-center gap-2 rounded-2xl border border-cyan-400/25 bg-slate-900/85 px-3.5 py-1.5 text-white shadow-2xl shadow-black/50 backdrop-blur-xl">
            <span
              className="min-w-0 truncate text-xs font-bold tracking-tight text-slate-100 sm:text-sm"
              title={fullScreenPlayerApp.title}
            >
              {fullScreenPlayerApp.title}
            </span>
            <div className="hidden h-4 w-px shrink-0 bg-white/15 md:block" aria-hidden="true" />
            <span
              className="hidden shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-300 md:inline-flex"
              title="Sandboxed without same-origin access, protected by CSP and SHA-256 state verification"
            >
              <ShieldCheck size={13} />
              <span>Zero-Trust Protected</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setPlayerAbuseOpen(v => !v);
                setPlayerAbuseSent(false);
              }}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-300 transition-colors hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-200"
            >
              <Flag size={11} />
              <span className="hidden sm:inline">Report Abuse</span>
            </button>
            <div className="h-4 w-px shrink-0 bg-white/15" aria-hidden="true" />
            <button
              type="button"
              onClick={handleRemixFullScreenPlayer}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-emerald-500 via-cyan-500 to-violet-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-md shadow-cyan-500/20 transition-all duration-150 hover:brightness-110 active:scale-[0.97]"
            >
              <span>Remix in Builder</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayerAbuseOpen(false);
                handleExitFullScreenPlayer();
              }}
              aria-label="Exit full-screen player"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-100 transition-all duration-150 hover:border-white/30 hover:bg-white/20 active:scale-[0.97]"
            >
              <span>✕ Exit</span>
            </button>
          </div>

          {playerAbuseOpen && (
            <form
              onSubmit={e => {
                e.preventDefault();
                saveAbuseReport({
                  appTitle: fullScreenPlayerApp.title,
                  reason: playerAbuseReason,
                  details: playerAbuseDetails.trim(),
                  source: fullScreenPlayerApp.source,
                });
                setPlayerAbuseSent(true);
                setPlayerAbuseDetails('');
                window.setTimeout(() => setPlayerAbuseOpen(false), 1400);
              }}
              className="pointer-events-auto w-full max-w-sm rounded-2xl border border-rose-400/35 bg-slate-900/95 p-4 text-left text-xs text-slate-100 shadow-2xl shadow-black/60 backdrop-blur-xl"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-rose-200">
                  <Flag size={13} />
                  Report Abuse
                </span>
                <button
                  type="button"
                  onClick={() => setPlayerAbuseOpen(false)}
                  className="rounded p-0.5 text-slate-400 hover:text-white"
                  aria-label="Close report dialog"
                >
                  <X size={13} />
                </button>
              </div>
              {playerAbuseSent ? (
                <p className="mt-2.5 text-emerald-300 font-semibold">
                  Report recorded safely. Thank you for helping keep the arena secure.
                </p>
              ) : (
                <div className="mt-2.5 space-y-2.5">
                  <select
                    value={playerAbuseReason}
                    onChange={e => setPlayerAbuseReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="Malicious or phishing behavior">Malicious or phishing behavior</option>
                    <option value="Payment or card scam attempt">Payment or card scam attempt</option>
                    <option value="Inappropriate or harmful content">Inappropriate or harmful content</option>
                    <option value="Spam or broken entry">Spam or broken entry</option>
                  </select>
                  <textarea
                    rows={2}
                    value={playerAbuseDetails}
                    onChange={e => setPlayerAbuseDetails(e.target.value)}
                    placeholder="Optional details..."
                    className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPlayerAbuseOpen(false)}
                      className="rounded-lg px-2.5 py-1.5 text-slate-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-rose-500 px-3 py-1.5 font-bold text-white hover:bg-rose-400"
                    >
                      Submit Report
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    );
  }

  const renderPuterAuthGate = () => {
    if (!showMandatoryPuterGate) return null;
    const isEmailValid = isValidRealEmail(puterEmailInput);
    const isFirstDayOnboarding = !hasCompletedOnboarding;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="puter-mandatory-signin-title"
        className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      >
        <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl shadow-slate-900/15 sm:p-8">
          <div className="mb-5 flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 shadow-md shadow-indigo-500/20">
              <ShieldCheck size={22} className="text-white" />
            </div>
            <div className="min-w-0">
              <h2
                id="puter-mandatory-signin-title"
                className="text-lg font-extrabold tracking-tight text-slate-900"
              >
                {isFirstDayOnboarding ? 'Welcome to Endlock AI' : 'Sign in with Puter.js to Build'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {isFirstDayOnboarding
                  ? 'One-time setup: choose your language and connect your Puter.js account with a real email. We will remember this on every future visit.'
                  : 'Enter your real email address and connect your Puter.js account to unlock App Builder and Unstoppable Engine.'}
              </p>
            </div>
          </div>

          <form onSubmit={e => void handlePuterSignIn(e)} className="space-y-4">
            {isFirstDayOnboarding && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Globe size={13} className="text-indigo-600" />
                  <span>Preferred Language</span>
                </div>
                <div className="grid max-h-32 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
                  {LANGUAGES.map(lang => {
                    const selected = language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => setLanguage(lang.code)}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
                          selected
                            ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                            : 'border-transparent bg-white text-slate-700 hover:border-slate-200 hover:text-slate-900'
                        }`}
                      >
                        <span aria-hidden="true">{lang.flagEmoji}</span>
                        <span className="truncate">{lang.nativeLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <label
                htmlFor="puter-gate-email"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
              >
                <Mail size={13} className="text-indigo-600" />
                <span>Real Email Address</span>
              </label>
              <input
                id="puter-gate-email"
                type="email"
                required
                value={puterEmailInput}
                onChange={e => {
                  setPuterEmailInput(e.target.value);
                  if (puterAuthError) setPuterAuthError('');
                }}
                placeholder="you@domain.com"
                autoComplete="email"
                spellCheck={false}
                disabled={puterAuthBusy}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 disabled:opacity-60"
              />
              <p className="text-[11px] text-slate-500">
                Personal or work email required. Disposable and temporary addresses are blocked.
              </p>
            </div>

            <button
              type="submit"
              disabled={puterAuthBusy || !puterEmailInput.trim()}
              className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {puterAuthBusy ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <LogIn size={16} />
              )}
              <span>
                {puterAuthBusy
                  ? 'Connecting to Puter.js…'
                  : isEmailValid
                    ? 'Sign in with Puter.js'
                    : 'Verify Email & Sign in with Puter.js'}
              </span>
            </button>
          </form>

          {puterAuthError && (
            <p
              role="alert"
              className="mt-3.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {puterAuthError}
            </p>
          )}

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] font-medium text-emerald-800">
            <Zap size={14} className="shrink-0 text-emerald-600" fill="currentColor" />
            <span>
              Powered by Puter.js AI. Account verification is required before generating projects.
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderChangePuterEmailModal = () => {
    if (!changePuterEmailOpen) return null;
    const isValid = isValidRealEmail(changeEmailDraft);
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-puter-email-title"
        onClick={e => {
          if (e.target === e.currentTarget && !changeEmailBusy) setChangePuterEmailOpen(false);
        }}
        className="fixed inset-0 z-[96] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      >
        <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl shadow-slate-900/15">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-600">
                <Mail size={18} />
              </span>
              <div>
                <h2 id="change-puter-email-title" className="text-base font-extrabold text-slate-900">
                  Change Puter Email
                </h2>
                <p className="text-xs text-slate-500">
                  Update your email or switch Puter.js accounts without losing your current work.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => !changeEmailBusy && setChangePuterEmailOpen(false)}
              aria-label="Close Change Puter Email dialog"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={15} />
            </button>
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              void handleSaveChangedPuterEmail(false);
            }}
            className="mt-4 space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="change-puter-email-input" className="block text-xs font-bold text-slate-700">
                New Real Email Address
              </label>
              <input
                id="change-puter-email-input"
                type="email"
                required
                value={changeEmailDraft}
                onChange={e => {
                  setChangeEmailDraft(e.target.value);
                  if (changeEmailError) setChangeEmailError('');
                }}
                placeholder="you@domain.com"
                disabled={changeEmailBusy}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 disabled:opacity-60"
              />
              {puterEmail && (
                <p className="text-[11px] text-slate-500">Current: {puterEmail}</p>
              )}
            </div>

            {changeEmailError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {changeEmailError}
              </p>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="submit"
                disabled={changeEmailBusy || !isValid}
                className="flex-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white transition-all hover:brightness-110 disabled:opacity-50"
              >
                {changeEmailBusy ? 'Saving…' : 'Save New Email'}
              </button>
              <button
                type="button"
                disabled={changeEmailBusy || !isValid}
                onClick={() => void handleSaveChangedPuterEmail(true)}
                className="flex-1 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
              >
                Switch Puter.js Account
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  const renderMainNavHeader = () => {
    const isDarkNav = studioSection === 'unstoppable';
    return (
      <header
        className={`relative z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 backdrop-blur-md transition-colors ${
          isDarkNav
            ? 'border-slate-800/90 bg-slate-950/95 text-slate-100'
            : 'border-slate-200 bg-white/95 text-slate-900'
        }`}
      >
        <button
          type="button"
          onClick={() => handleSwitchStudioSection('fast')}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-extrabold tracking-tight"
        >
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg shadow-2xs ${
              isDarkNav
                ? 'bg-gradient-to-br from-rose-500 via-amber-500 to-emerald-500 text-slate-950'
                : 'bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 text-white'
            }`}
          >
            <Sparkles size={14} />
          </span>
          <span className={isDarkNav ? 'text-white' : 'text-slate-900'}>
            Endlock AI
          </span>
        </button>

        <nav
          aria-label="Primary studio workspace"
          className={`flex items-center gap-1 overflow-x-auto rounded-xl border p-1 ${
            isDarkNav
              ? 'border-slate-800 bg-slate-900/90'
              : 'border-slate-200 bg-slate-100/90'
          }`}
        >
          {(
            [
              { id: 'fast', label: '💻 App Builder', subtitle: '', tour: 'nav-app-builder' },
              { id: 'unstoppable', label: '🔥 Unstoppable Engine', subtitle: '(Game Builder)', tour: 'nav-unstoppable' },
              { id: 'challenge', label: '🏆 Challenge & Vote', subtitle: '', tour: 'nav-challenge' },
            ] as const
          ).map(tab => {
            const isActive = studioSection === tab.id;
            const activeCls =
              tab.id === 'unstoppable'
                ? 'bg-gradient-to-r from-rose-600/25 via-amber-500/20 to-emerald-500/20 text-amber-200 ring-1 ring-amber-400/40'
                : isDarkNav
                  ? 'bg-slate-800 text-white'
                  : 'bg-white text-indigo-700 shadow-2xs ring-1 ring-slate-200/80';
            const idleCls = isDarkNav
              ? 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
              : 'text-slate-600 hover:bg-white/70 hover:text-slate-900';
            return (
              <button
                key={tab.id}
                type="button"
                data-tour={tab.tour}
                onClick={() => handleSwitchStudioSection(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-center text-xs font-semibold transition-all ${
                  tab.subtitle ? 'flex flex-col items-center justify-center py-0.5 leading-tight' : ''
                } ${isActive ? activeCls : idleCls}`}
              >
                <span className="leading-tight">{tab.label}</span>
                {tab.subtitle && (
                  <span
                    className={`text-[10px] font-medium leading-tight ${
                      isActive
                        ? 'text-amber-200/90'
                        : isDarkNav
                          ? 'text-slate-500'
                          : 'text-slate-400'
                    }`}
                  >
                    {tab.subtitle}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {/* Unified live credit wallet shared across App Builder & Unstoppable Engine */}
          <button
            type="button"
            data-tour="credit-wallet"
            onClick={handleOpenRewardModal}
            title={
              !hasExternalByokKey
                ? 'Shared credit wallet — click to watch a fast ad for +3.0 credits or redeem a promo code'
                : 'Shared credit wallet across App Builder & Unstoppable Engine'
            }
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-bold tabular-nums transition-colors ${
              buildCredits < 3 && !hasExternalByokKey
                ? isDarkNav
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : isDarkNav
                  ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <Zap size={12} className={isDarkNav ? 'text-emerald-400' : 'text-emerald-600'} fill="currentColor" />
            <span>{hasExternalByokKey ? 'BYOK · ∞' : `⚡ ${formatCredits(buildCredits)}`}</span>
            {!hasExternalByokKey && buildCredits < 3 && (
              <span className="text-[10.5px] font-bold">
                <span className="hidden lg:inline">· 🎬 Watch Ad +3.0</span>
                <span className="lg:hidden">· 🎬 +3</span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleReplayTour}
            title="Start interactive guided tour across all studio sections"
            aria-label="Start interactive guided tour"
            className={`hidden sm:inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
              isDarkNav
                ? 'border-slate-800 bg-slate-900/90 text-amber-300 hover:border-amber-400/45 hover:text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700'
            }`}
          >
            <Compass size={13} />
            <span className="hidden xl:inline">Tour</span>
          </button>

          {isPuterAccountVerified ? (
            <div className="hidden shrink-0 items-center gap-1 sm:flex">
              <span
                title={puterEmail}
                className={`hidden max-w-[120px] truncate rounded-lg border px-2 py-1 text-[11px] font-medium xl:inline ${
                  isDarkNav
                    ? 'border-slate-800 bg-slate-900/90 text-slate-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                {puterUser?.username}
              </span>
              <button
                type="button"
                onClick={openChangePuterEmailModal}
                title={`Change Puter Email (${puterEmail})`}
                aria-label="Change Puter Email"
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  isDarkNav
                    ? 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-amber-400/45 hover:text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Mail size={12} className={isDarkNav ? 'text-amber-300' : 'text-indigo-600'} />
                <span className="hidden 2xl:inline">Change Puter Email</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePuterSignOut()}
                title={`Sign out (${puterEmail})`}
                aria-label="Sign out of Puter.js"
                className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-1.5 transition-colors ${
                  isDarkNav
                    ? 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600 hover:text-white'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <LogOut size={13} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setPuterAuthPrompted(true)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all hover:brightness-110 ${
                isDarkNav
                  ? 'bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 text-slate-950'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              <LogIn size={12} />
              <span>Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowByokModal(true)}
            className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              isDarkNav
                ? 'border-slate-800 bg-slate-900/90 text-slate-200 hover:border-emerald-400/45 hover:text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            API Keys
          </button>
        </div>
      </header>
    );
  };

  // Landing page
  if (!creationType && studioSection === 'fast') {
    return (
      <div className={`min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900 transition-opacity duration-300 ${transitioning ? 'opacity-0' : 'opacity-100'}`}>
        {renderMainNavHeader()}
        <div className="flex-1 min-h-0">
        <LandingPage
          onBuild={handleBuildFromLanding}
          onNewProject={handleNewProjectFromLanding}
          onImportHtml={handleImportHtmlFromLanding}
          projects={projects}
          onLoadProject={handleLoadProject}
          onRenameProject={handleRenameProject}
          onDeleteProject={handleDeleteProject}
          channelProfile={channelProfile}
          publishedProjects={publishedProjects}
          projectVotes={projectVotes}
          commentLikes={commentLikes}
          channelAnalytics={channelAnalytics}
          onUpdateChannelProfile={updateChannelProfile}
          onPlayPublishedProject={recordPlay}
          onRatePublishedProject={rateProject}
          onSharePublishedProject={recordShare}
          onAddPublishedComment={addPublishedComment}
          onToggleCommentLike={toggleCommentLike}
          onAddPublishedCommentReply={addPublishedCommentReply}
          onEditPublishedComment={editPublishedComment}
          onDeletePublishedComment={deletePublishedComment}
          onUpdatePublishedProject={updatePublishedProject}
          onDeletePublishedProject={deletePublishedProject}
          onQuickPublishSaved={publishProject}
          onOpenApiKeys={() => setShowByokModal(true)}
          onOpenSettings={() => setShowSettings(true)}
          byokProviderLabel={
            byokConfig && byokConfig.provider !== 'kilo'
              ? getByokProviderLabel(byokConfig.provider)
              : null
          }
          kiloUserActive={false}
          buildCredits={buildCredits}
          onOpenRewardModal={handleOpenRewardModal}
          onOpenFeedback={() => {
            setFeedbackInitialTab('submit');
            setShowFeedbackModal(true);
          }}
          onOpenOwnerInbox={() => {
            setFeedbackInitialTab('inbox');
            setShowFeedbackModal(true);
          }}
          onOpenGitHub={() => setShowGitHubModal(true)}
          onOpenSecrets={() => setShowSecretsModal(true)}
          secretsCount={secretsCount}
          onReplayTour={handleReplayTour}
          onOpenInfoSafety={() => setShowInfoSafetyModal(true)}
          onLaunchDemo={handleLaunchDemoShowreel}
          onLaunchFullScreenPlayer={setActiveShowcaseProject}
          selectedModel={selectedModel}
          onModelChange={handleModelTierChange}
        />
        </div>
        <ByokApiKeyModal open={showByokModal} onClose={() => setShowByokModal(false)} />
        <SettingsModal
          open={showSettings}
          onClose={() => setShowSettings(false)}
          onOpenRewardModal={handleOpenRewardModal}
        />
        <GitHubSyncModal
          open={showGitHubModal}
          onClose={() => setShowGitHubModal(false)}
          virtualFiles={virtualFiles}
          bundledHtml={gameCode}
          projectTitle={lastPrompt || 'endlock-project'}
          creationType={creationType ?? 'app'}
        />
        <SecretsModal
          open={showSecretsModal}
          onClose={() => setShowSecretsModal(false)}
          onSecretsChanged={setSecretsCount}
        />
        <FeedbackModal
          open={showFeedbackModal}
          initialTab={feedbackInitialTab}
          onClose={() => setShowFeedbackModal(false)}
          currentPage="landing"
        />
        <div
          onClick={e => {
            const el = e.target as HTMLElement | null;
            if (el?.getAttribute('role') === 'dialog' && el?.getAttribute('aria-labelledby') === 'endlock-reward-modal-title') {
              dismissRewardModalSafe();
            }
          }}
        >
          <AdRewardModal
            open={showAdRewardModal}
            currentCredits={buildCredits}
            requiredCost={requiredRewardCost}
            rateLimitReached={rateLimitReached}
            hasPendingBuild={Boolean(pendingLandingBuildRef.current || pendingBuildRef.current)}
            onOpenApiKeys={() => {
              setRateLimitReached(false);
              setShowByokModal(true);
            }}
            onClose={dismissRewardModalSafe}
            onRewardGranted={(added, nextBalance) => {
              const pendingLanding = pendingLandingBuildRef.current;
              setRateLimitReached(false);
              setError('');
              showSuccessRewardToast(added);
              if (pendingLanding) {
                const storedByokReward = getStoredByokConfig();
                const cost = calculatePromptCost(pendingLanding.prompt, {
                  mode: 'build',
                  hasByokKey: Boolean(storedByokReward && storedByokReward.provider !== 'kilo'),
                  isFollowUp: false,
                  hasAttachments: Boolean(pendingLanding.attachments?.length),
                }).cost;
                if (nextBalance >= cost) {
                  pendingLandingBuildRef.current = null;
                  setRequiredRewardCost(null);
                  setHasPendingBuild(false);
                  setTimeout(() => {
                    handleBuildFromLanding(pendingLanding.prompt, pendingLanding.attachments);
                  }, 0);
                } else {
                  setRequiredRewardCost(cost);
                }
              } else {
                setRequiredRewardCost(null);
                setHasPendingBuild(false);
              }
            }}
          />
        </div>
        {renderPuterAuthGate()}
        {renderChangePuterEmailModal()}
        <WelcomeModal
          open={showWelcome && !hasCompletedOnboarding && !showMandatoryPuterGate && !resolvingSharedApp && !fullScreenPlayerApp}
          onLaunchDemo={handleLaunchDemoShowreel}
        />
        <StudioGuidedTour
          active={(!showWelcome || hasCompletedOnboarding) && !showMandatoryPuterGate && !resolvingSharedApp && !fullScreenPlayerApp && tourOpen}
          replayNonce={tourReplayNonce}
          studioSection={studioSection}
          onSwitchSection={handleSwitchStudioSection}
          onComplete={() => setTourOpen(false)}
        />
        <OfflineIndicator />
        {rewardToast && (
          <div className="pointer-events-none fixed bottom-5 end-5 z-[70]">
            <div
              role="status"
              className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-xs font-bold text-slate-900 shadow-xl shadow-slate-900/10"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Check size={13} />
              </span>
              <span>{rewardToast}</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Dashboard
  const effectiveCreationType: CreationType = studioSection === 'unstoppable' ? 'game' : 'app';
  const activeModalUsesUnstoppable =
    studioSection === 'unstoppable' || (!gameCode && Boolean(unstoppableBundledHtml));
  const completedUnstoppableCount = UNSTOPPABLE_FILES.filter(
    f => unstoppableFileMeta[f]?.status === 'verified' || unstoppableFileMeta[f]?.status === 'repaired'
  ).length;

  const unstoppableWordCount = countPromptWords(unstoppablePrompt);
  const isUnstoppableChallenge = Boolean(activeChallengeRule && activeChallengeRule.mode === 'game');
  const isUnstoppableChallengeLocked = Boolean(
    isUnstoppableChallenge && activeChallengeRule && activeChallengeRule.promptsUsed >= activeChallengeRule.maxPrompts
  );
  const unstoppableOverWordLimit = Boolean(
    isUnstoppableChallenge && activeChallengeRule && unstoppableWordCount > activeChallengeRule.maxWords
  );
  const unstoppablePromptsRemaining = activeChallengeRule
    ? Math.max(0, activeChallengeRule.maxPrompts - activeChallengeRule.promptsUsed)
    : 0;
  const challengeCountdownLabel = `${String(challengeCountdown.hours).padStart(2, '0')}:${String(challengeCountdown.minutes).padStart(2, '0')}:${String(challengeCountdown.seconds).padStart(2, '0')}`;
  const todayRewardReceipt = challengeRewardReceipts[dailyChallenge.dateKey] ?? null;
  const userBestChallengeEntry = rankedChallengeEntries.findIndex(p => isOwnPublishedProject(p));
  const userBestChallengeRank = userBestChallengeEntry >= 0 ? userBestChallengeEntry + 1 : null;
  const claimedTodayReward = claimedChallengeRewards[dailyChallenge.dateKey] ?? 0;
  const filteredVoteEntries = rankedChallengeEntries.filter(p => {
    if (challengeVoteFilter === 'game') return p.creationType === 'game';
    if (challengeVoteFilter === 'app') return p.creationType === 'app';
    if (challengeVoteFilter === 'mine') return isOwnPublishedProject(p);
    return true;
  });

  return (
    <div
      className={`flex h-screen w-screen flex-col overflow-hidden transition-opacity duration-300 ${
        studioSection === 'unstoppable' ? 'bg-slate-950 text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
      } ${transitioning ? 'opacity-0' : 'opacity-100'}`}
    >
      {renderMainNavHeader()}

      {studioSection === 'unstoppable' ? (
        <section
          aria-label="The Unstoppable Engine AAA 3D Game Studio"
          className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-950 text-slate-100 lg:flex-row"
        >
          {/* Left Director & Pipeline Rail */}
          <div className="w-full shrink-0 space-y-5 overflow-y-auto border-b border-slate-800/80 bg-slate-900/80 p-5 backdrop-blur-xl lg:w-[410px] lg:border-b-0 lg:border-r xl:w-[440px]">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-500/40 bg-gradient-to-br from-rose-500/25 via-amber-500/20 to-emerald-500/20 text-amber-300">
                  <Flame size={17} />
                </span>
                <span>The Unstoppable Engine</span>
              </h1>
              <p className="mt-1 text-xs font-semibold text-orange-300">(Game Builder)</p>
              <p className="mt-1 text-xs text-slate-400">
                Babylon.js WebGPU · Havok WASM · 7 AAA Engines · 9-file autonomous build
              </p>
              <button
                type="button"
                onClick={() => setShowUnstoppableEngines(prev => !prev)}
                aria-expanded={showUnstoppableEngines}
                className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
              >
                <Cpu size={12} />
                <span>All 7 Babylon.js + Havok Engines Ready</span>
                <ChevronDown size={11} className={`transition-transform ${showUnstoppableEngines ? 'rotate-180' : ''}`} />
              </button>
              {showUnstoppableEngines && (
                <ul className="mt-2 divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-1 text-[11px]">
                  {UNSTOPPABLE_SEVEN_ENGINES.map((eng, idx) => (
                    <li key={eng.id} className="flex items-start justify-between gap-2 py-1.5">
                      <span className="font-semibold text-white tabular-nums">
                        {idx + 1}. {eng.name}
                      </span>
                      <span className="text-right text-[10px] text-slate-400">{eng.role}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {isUnstoppableChallenge && activeChallengeRule && (
              <div
                className={`rounded-xl border p-3.5 backdrop-blur-md transition-colors ${
                  isUnstoppableChallengeLocked
                    ? 'border-amber-400/45 bg-amber-500/10'
                    : 'border-cyan-400/40 bg-gradient-to-br from-emerald-500/10 via-cyan-500/10 to-violet-500/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {isUnstoppableChallengeLocked ? (
                      <Lock size={14} className="shrink-0 text-amber-300" />
                    ) : (
                      <Target size={14} className="shrink-0 text-cyan-300" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {isUnstoppableChallengeLocked ? 'Challenge Locked · Rule Enforced' : 'Daily Challenge Active'}
                      </div>
                      <div className="truncate text-[11px] text-slate-300">
                        {activeChallengeRule.ruleLabel}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-bold tabular-nums ${
                      isUnstoppableChallengeLocked ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {isUnstoppableChallengeLocked
                      ? `${activeChallengeRule.promptsUsed}/${activeChallengeRule.maxPrompts} used`
                      : `${unstoppablePromptsRemaining}/${activeChallengeRule.maxPrompts} left`}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px]">
                  <span className={`tabular-nums ${unstoppableOverWordLimit ? 'font-semibold text-rose-300' : 'text-slate-400'}`}>
                    {unstoppableWordCount}/{activeChallengeRule.maxWords} words
                    {unstoppableOverWordLimit ? ' · trim prompt' : ''}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isUnstoppableChallengeLocked && unstoppableBundledHtml && (
                      <button
                        type="button"
                        onClick={async () => {
                          await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false);
                          setShowPublish(true);
                        }}
                        className="rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition-all hover:brightness-110"
                      >
                        Submit Entry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setStudioSection('challenge')}
                      className="rounded-lg border border-slate-700 bg-slate-900/80 px-2 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white"
                    >
                      Arena
                    </button>
                    <button
                      type="button"
                      onClick={handleExitChallengeMode}
                      className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-200"
                    >
                      Exit
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="unstoppable-concept" className="block text-xs font-semibold text-slate-200">
                  Game Concept
                </label>
                <div className="flex items-center gap-2">
                  {isUnstoppableChallengeLocked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                      <Lock size={11} />
                      <span>Input locked</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={unstoppableRunning || !unstoppablePrompt.trim()}
                      onClick={handleEnhanceUnstoppablePrompt}
                      title="Expand and sharpen your 3D game concept"
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-semibold text-cyan-200 transition-colors hover:border-cyan-400 hover:bg-cyan-500/20 disabled:opacity-40"
                    >
                      <Sparkles size={11} />
                      <span>✨ Enhance</span>
                    </button>
                  )}
                </div>
              </div>
              <textarea
                id="unstoppable-concept"
                rows={4}
                value={unstoppablePrompt}
                onChange={e => setUnstoppablePrompt(e.target.value)}
                disabled={unstoppableRunning || isUnstoppableChallengeLocked}
                placeholder="Describe your AAA 3D game world, camera feel, mechanics, AI tactics, progression, and HUD..."
                className="w-full resize-none rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:border-amber-500/30 disabled:opacity-60"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-200">AAA Genre Presets</div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {UNSTOPPABLE_GENRE_PRESETS.map(preset => {
                  const selected = unstoppablePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={unstoppableRunning || isUnstoppableChallengeLocked}
                      onClick={() => {
                        setUnstoppablePresetId(preset.id);
                        setUnstoppablePrompt(preset.prompt);
                      }}
                      className={`rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        selected
                          ? 'border-orange-400/80 bg-orange-500/12 text-white shadow-xs shadow-orange-500/15'
                          : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-cyan-500/35 hover:text-white'
                      }`}
                    >
                      <div className="truncate text-xs font-semibold">
                        {preset.emoji} {preset.label}
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                        {preset.summary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0 tabular-nums">
                  <Zap size={13} className="text-emerald-400 shrink-0" fill="currentColor" />
                  <span className="font-semibold text-slate-200 truncate">
                    {hasExternalByokKey ? 'BYOK · ∞' : `⚡ ${formatCredits(buildCredits)} wallet`}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-slate-400 whitespace-nowrap" title={unstoppableCostEstimate.tierHint}>
                    Cost: {unstoppableCostEstimate.badgeText}
                  </span>
                </div>
                {!hasExternalByokKey && buildCredits <= 0 && (
                  <button
                    type="button"
                    onClick={handleOpenRewardModal}
                    className="whitespace-nowrap shrink-0 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
                  >
                    🎬 Watch a Fast Ad for +3 Extra Credits
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRunUnstoppable()}
                  disabled={unstoppableRunning || !unstoppablePrompt.trim() || isUnstoppableChallengeLocked || unstoppableOverWordLimit}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 via-amber-400 to-orange-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-orange-500/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:bg-none disabled:text-slate-500 disabled:shadow-none"
                >
                  {unstoppableRunning ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : isUnstoppableChallengeLocked ? (
                    <Lock size={14} />
                  ) : (
                    <Play size={14} />
                  )}
                  <span>
                    {unstoppableRunning
                      ? 'Building 9-File AAA Game…'
                      : isUnstoppableChallengeLocked
                        ? 'Prompt Limit Reached · Locked'
                        : unstoppableOverWordLimit
                          ? 'Trim Prompt to Fit Challenge Cap'
                          : `Launch 6-Stage Build · ${unstoppableCostEstimate.badgeText}`}
                  </span>
                </button>
                {unstoppableRunning && (
                  <button
                    type="button"
                    onClick={handleStopUnstoppable}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20"
                  >
                    <Square size={12} />
                    <span>Stop / Cancel</span>
                  </button>
                )}
              </div>
            </div>

            {(unstoppableRunning || unstoppableElapsedMs > 0 || unstoppableProvider) && (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 tabular-nums">
                <span className="inline-flex items-center gap-1 text-slate-200 font-mono">
                  <Clock size={12} className="text-slate-400" />
                  {formatElapsed(unstoppableElapsedMs)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{completedUnstoppableCount}/{UNSTOPPABLE_FILES.length} files</span>
                {unstoppableProvider && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[190px]" title={unstoppableProvider}>
                      {unstoppableProvider}
                    </span>
                  </>
                )}
              </div>
            )}

            {unstoppableError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
                <div className="flex items-start gap-2">
                  <AlertCircle size={14} className="mt-0.5 shrink-0 text-rose-400" />
                  <span className="min-w-0 flex-1 leading-relaxed">{unstoppableError}</span>
                  <button
                    type="button"
                    aria-label="Dismiss error"
                    onClick={() => setUnstoppableError('')}
                    className="shrink-0 rounded-md p-0.5 text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-white"
                  >
                    <X size={13} />
                  </button>
                </div>
                {!hasExternalByokKey && (/credit|balance|insufficient|needs\s+\d/i.test(unstoppableError) || requiredRewardCost !== null) && (
                  <button
                    type="button"
                    onClick={handleOpenRewardModal}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-emerald-400 px-3 py-2 text-xs font-extrabold text-slate-950 transition-all hover:brightness-110"
                  >
                    <span>🎬 Watch a Fast Ad for +3.0 Credits</span>
                  </button>
                )}
              </div>
            )}

            {/* 6-Stage Pipeline Tracker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">6-Stage Studio Pipeline</span>
                <span className="text-slate-400 tabular-nums">3 Waves · 5 QA Loops</span>
              </div>
              <ol className="divide-y divide-slate-800/80 border-y border-slate-800">
                {UNSTOPPABLE_STAGE_DEFS.map(def => {
                  const st = unstoppableStages.find(s => s.id === def.id);
                  const status = st?.status || 'pending';
                  const durSec =
                    st?.startedAt && st?.completedAt
                      ? `${((st.completedAt - st.startedAt) / 1000).toFixed(1)}s`
                      : null;
                  return (
                    <li key={def.id} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            0{def.id}.
                          </span>
                          <span className="truncate">{def.title}</span>
                          <span className="text-[11px] font-normal text-slate-500">
                            Wave {def.wave}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate pl-6 text-[11px] text-slate-400">
                          {st?.detail || def.outputs}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums">
                        {durSec && <span className="font-mono text-slate-500">{durSec}</span>}
                        {status === 'running' && (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-300">
                            <Loader2 size={12} className="animate-spin" />
                            Running
                          </span>
                        )}
                        {status === 'done' && (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                            <CheckCircle2 size={12} />
                            Done
                          </span>
                        )}
                        {status === 'error' && (
                          <span className="inline-flex items-center gap-1 font-medium text-rose-400">
                            <AlertCircle size={12} />
                            Error
                          </span>
                        )}
                        {status === 'pending' && <span className="text-slate-500">Pending</span>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {unstoppableQaLoops.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-200">QA &amp; Juice Critic Loops</div>
                <ul className="space-y-1.5 text-[11px] text-slate-400">
                  {unstoppableQaLoops.map(loop => (
                    <li key={loop.loop} className="leading-snug">
                      <span className="font-mono text-slate-300 tabular-nums">Loop {loop.loop}/5</span>
                      <span aria-hidden="true"> · </span>
                      <span className={loop.passed ? 'text-emerald-400' : 'text-amber-300'}>
                        {loop.passed ? 'Verified' : 'Patched'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{loop.findings[loop.findings.length - 1] || loop.focus}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Right Live Preview & 9-File Explorer */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-slate-950">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-4 py-2.5">
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => setUnstoppableView('preview')}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    unstoppableView === 'preview'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Monitor size={13} />
                  <span>3D Preview</span>
                  {unstoppableBundledHtml && (
                    <span className="text-[11px] text-emerald-400">
                      {unstoppableIsFinal ? 'Final' : 'Live'}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setUnstoppableView('files')}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold tabular-nums transition-colors ${
                    unstoppableView === 'files'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <FileCode2 size={13} />
                  <span>9 Files ({completedUnstoppableCount}/9)</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-tour="ai-test"
                  disabled={!unstoppableBundledHtml}
                  onClick={handleTriggerUnstoppableAiTest}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-500/35 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:border-cyan-400 hover:bg-cyan-500/15 hover:text-white disabled:opacity-40"
                >
                  <Bot size={13} />
                  <span>AI Test</span>
                </button>
                <button
                  type="button"
                  disabled={!unstoppableBundledHtml}
                  onClick={handleToggleUnstoppableTweakPhysics}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white disabled:opacity-40"
                >
                  <SlidersHorizontal size={12} />
                  <span>🎛️ Tweak Physics</span>
                </button>
                <button
                  type="button"
                  disabled={!unstoppableBundledHtml || unstoppableRunning}
                  onClick={handleEvolveUnstoppableGame}
                  title="Run a targeted AAA upgrade pass across all 7 engines"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition-colors hover:border-emerald-400 hover:bg-emerald-500/20 disabled:opacity-40"
                >
                  <Dna size={12} />
                  <span>🧬 Evolve Game</span>
                </button>
                <ShareDropdown
                  onOpenGitHub={async () => {
                    if (unstoppableBundledHtml) {
                      await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false);
                    }
                    setShowGitHubModal(true);
                  }}
                  onOpenSecrets={() => setShowSecretsModal(true)}
                  onCopyLiveLink={async () => {
                    if (unstoppableBundledHtml) {
                      await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false);
                    }
                    await handleCopyLiveAppLink();
                  }}
                  hasBuiltApp={Boolean(unstoppableBundledHtml)}
                  copiedLiveLink={copiedLiveLink}
                  secretsCount={secretsCount}
                />
                <button
                  type="button"
                  data-tour="export-project"
                  disabled={!unstoppableBundledHtml || exportingToolbarZip}
                  onClick={async () => {
                    await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false);
                    await handleToolbarExportZip();
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white disabled:opacity-40"
                >
                  <Download size={12} />
                  <span>Export ZIP</span>
                </button>
                <PWAInstallButton compact />
                <button
                  type="button"
                  disabled={!unstoppableBundledHtml}
                  onClick={async () => {
                    await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false);
                    setShowPublish(true);
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-emerald-500 via-cyan-500 to-violet-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-md shadow-cyan-500/20 transition-all hover:brightness-110 disabled:opacity-40"
                >
                  <Rocket size={12} />
                  <span>Publish</span>
                </button>
              </div>
            </div>

            <StudioMissionChecklist
              mission={unstoppableDirectorMission}
              onRetrySprint={sprintIndex => {
                const mission = unstoppableDirectorMissionRef.current;
                if (!mission) return;
                const prevCp = mission.checkpoints
                  .filter(c => c.sprintIndex < sprintIndex)
                  .sort((a, b) => b.sprintIndex - a.sprintIndex)[0];
                const base: Partial<Record<UnstoppableFileName, string>> = {};
                if (prevCp) {
                  for (const fname of UNSTOPPABLE_FILES) {
                    if (prevCp.files[fname]) base[fname] = prevCp.files[fname];
                  }
                }
                void handleRunUnstoppable({
                  overridePrompt: mission.originalPrompt,
                  resumeFromSprint: sprintIndex,
                  baseFiles: base,
                });
              }}
              onRestoreCheckpoint={cp => {
                const restored: Partial<Record<UnstoppableFileName, string>> = {};
                for (const fname of UNSTOPPABLE_FILES) {
                  if (cp.files[fname]) restored[fname] = cp.files[fname];
                }
                setUnstoppableFiles(restored);
                const fullFiles = UNSTOPPABLE_FILES.reduce((acc, f) => {
                  acc[f] = restored[f] || '';
                  return acc;
                }, {} as Record<UnstoppableFileName, string>);
                const html = cp.code || bundleUnstoppableGame(fullFiles);
                setUnstoppableBundledHtml(html);
                setUnstoppableView('preview');
              }}
              onDismiss={() =>
                setUnstoppableDirectorMission(prev => (prev ? { ...prev, dismissed: true } : prev))
              }
            />

            {unstoppableView === 'preview' ? (
              <div ref={unstoppablePreviewWrapRef} className="relative min-h-0 flex-1 bg-slate-950">
                {unstoppableBundledHtml ? (
                  <PreviewFrame
                    key="unstoppable-live-preview"
                    code={unstoppableBundledHtml}
                    files={unstoppableVirtualFiles}
                    creatorFiles={creatorFiles}
                    loading={unstoppableRunning && Boolean(unstoppableBundledHtml)}
                    hasGenerated={true}
                    creationType="game"
                    onPublish={async () => {
                      await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false);
                      setShowPublish(true);
                    }}
                    onRetry={() => void handleRunUnstoppable()}
                    hasError={false}
                    prompt={unstoppablePrompt}
                    projectId={unstoppableProjectId ?? currentProjectId}
                    showStudioTools={unstoppableShowTools}
                    onToggleStudioTools={() => setUnstoppableShowTools(v => !v)}
                    onFixConsoleIssues={async errs => {
                      if (!errs.length || unstoppableRunning) return;
                      const fixPrompt = `${unstoppablePrompt || '3D game'}\n\n[AUTO-FIX CONSOLE ERRORS]: Fix these runtime errors cleanly without breaking gameplay:\n${errs.slice(0, 6).join('\n')}`;
                      void handleRunUnstoppable({
                        overridePrompt: fixPrompt,
                        baseFiles: unstoppableFiles,
                        isEvolve: true,
                      });
                    }}
                    onAutoFixPlaytest={async report => {
                      if (unstoppableRunning) return;
                      const summary = report.issues.map((i, idx) => `${idx + 1}. [${i.severity}] ${i.message}`).join('\n');
                      const fixPrompt = `${unstoppablePrompt || '3D game'}\n\n[AI TEST AUTO-FIX]: Fix these issues in the 3D game cleanly while keeping BabylonAAAKernel and all controls working:\n${summary || 'Polish stability and controls.'}`;
                      void handleRunUnstoppable({
                        overridePrompt: fixPrompt,
                        baseFiles: unstoppableFiles,
                        isEvolve: true,
                      });
                    }}
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center px-8 text-center">
                    <div className="max-w-lg space-y-4">
                      <h2 className="text-2xl font-bold tracking-tight text-white" style={{ textWrap: 'balance' }}>
                        Pick a genre preset or describe your 3D world to launch
                      </h2>
                      <p className="text-sm leading-relaxed text-slate-400">
                        Wave 1 locks GDD.json and hydrates the Babylon.js WebGPU + Havok WASM kernel. Wave 2 mounts a live 3D preview with HDRI reflections, PBR materials, and HUD while Wave 3 builds rigged characters, tactical AI bots, and runs 5 QA polish loops.
                      </p>
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => void handleRunUnstoppable()}
                          disabled={unstoppableRunning || !unstoppablePrompt.trim() || isUnstoppableChallengeLocked || unstoppableOverWordLimit}
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 via-amber-400 to-orange-500 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-orange-500/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isUnstoppableChallengeLocked ? <Lock size={14} /> : <Play size={14} />}
                          <span>
                            {unstoppableRunning
                              ? 'Mounting preview after Wave 2…'
                              : isUnstoppableChallengeLocked
                                ? 'Challenge Prompt Limit Reached'
                                : 'Start 6-Stage Build'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 overflow-hidden">
                <aside className="w-52 shrink-0 overflow-y-auto border-r border-slate-800 bg-slate-900/50 py-2">
                  {UNSTOPPABLE_FILES.map((fname, idx) => {
                    const meta = unstoppableFileMeta[fname];
                    const active = unstoppableSelectedFile === fname;
                    const statusLabel =
                      meta?.status === 'verified'
                        ? 'Verified'
                        : meta?.status === 'repaired'
                          ? 'Repaired'
                          : meta?.status === 'generating'
                            ? 'Building'
                            : meta?.status === 'error'
                              ? 'Error'
                              : 'Pending';
                    return (
                      <button
                        key={fname}
                        type="button"
                        onClick={() => setUnstoppableSelectedFile(fname)}
                        className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition-colors ${
                          active
                            ? 'bg-slate-800 text-white font-semibold'
                            : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                        }`}
                      >
                        <span className="truncate font-mono text-[11.5px]">
                          <span className="mr-1.5 text-slate-600 tabular-nums">{idx + 1}.</span>
                          {fname}
                        </span>
                        <span
                          className={`shrink-0 text-[10.5px] ${
                            meta?.status === 'verified'
                              ? 'text-emerald-400'
                              : meta?.status === 'repaired'
                                ? 'text-amber-300'
                                : meta?.status === 'generating'
                                  ? 'text-sky-300'
                                  : 'text-slate-600'
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </button>
                    );
                  })}
                </aside>
                <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-slate-950">
                  <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 px-4 py-2 text-xs text-slate-400">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono font-semibold text-slate-100">{unstoppableSelectedFile}</span>
                      {unstoppableFileMeta[unstoppableSelectedFile]?.lines ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {unstoppableFileMeta[unstoppableSelectedFile]?.lines} lines
                          </span>
                        </>
                      ) : null}
                      {unstoppableFileMeta[unstoppableSelectedFile]?.source && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{unstoppableFileMeta[unstoppableSelectedFile]?.source}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!unstoppableFiles[unstoppableSelectedFile]}
                      onClick={() => {
                        const txt = unstoppableFiles[unstoppableSelectedFile] || '';
                        if (!txt) return;
                        void copyTextToClipboard(txt);
                        setUnstoppableCopiedFile(true);
                        window.setTimeout(() => setUnstoppableCopiedFile(false), 1600);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-700 hover:text-white disabled:opacity-40"
                    >
                      {unstoppableCopiedFile ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                      <span>{unstoppableCopiedFile ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-[12px] leading-relaxed text-slate-200 whitespace-pre">
                    <code>
                      {unstoppableFiles[unstoppableSelectedFile] ||
                        `// ${unstoppableSelectedFile} will stream here once its pipeline stage completes.`}
                    </code>
                  </pre>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : studioSection === 'challenge' ? (
        <section
          aria-label="Daily Challenge and Vote Arena"
          className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F8FAFC] text-slate-900"
        >
          <div className="relative mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
            {/* Arena Header */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
              <div className="flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600 shadow-2xs">
                  <Trophy size={22} />
                </div>
                <div>
                  <h1 className="text-balance text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    Daily Challenge &amp; Vote Arena
                  </h1>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
                    <span className="font-semibold text-indigo-600">{dailyChallenge.dateKey}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} className="text-emerald-600" />
                      Resets at 12:00 AM · {challengeCountdownLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{rankedChallengeEntries.length} community entries</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-700">1st +6 · 2nd +4 · 3rd +2 · 4th+ +1 ⚡</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(gameCode || unstoppableBundledHtml) && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!gameCode && unstoppableBundledHtml) {
                        await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false);
                      }
                      setShowPublish(true);
                    }}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-emerald-700"
                  >
                    <Rocket size={13} />
                    <span>Submit Current Build</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSwitchStudioSection('fast')}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                >
                  <ArrowLeft size={13} />
                  <span>Back to Studio</span>
                </button>
              </div>
            </div>

            {/* 3-Part Arena Tab Switcher */}
            <div
              role="tablist"
              aria-label="Daily Challenge and Vote sections"
              className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs sm:grid-cols-3"
            >
              {(
                [
                  { id: 'today' as const, label: "Today's Challenge & Build", emoji: '🎯', meta: 'Rules & Start', Icon: Target },
                  { id: 'vote' as const, label: 'Community Vote', emoji: '🗳️', meta: `${rankedChallengeEntries.length} entries`, Icon: Vote },
                  { id: 'leaderboard' as const, label: 'Leaderboard & Rewards', emoji: '🥇', meta: 'Auto-payouts', Icon: Crown },
                ]
              ).map(tab => {
                const active = challengeTab === tab.id;
                const Icon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setChallengeTab(tab.id)}
                    className={`flex items-center justify-between gap-2 rounded-xl px-4 py-3 text-left transition-all ${
                      active
                        ? 'border border-indigo-200 bg-indigo-50 text-indigo-900 shadow-2xs'
                        : 'border border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon size={16} className={active ? 'shrink-0 text-indigo-600' : 'shrink-0 text-slate-400'} />
                      <span className="truncate text-xs font-bold sm:text-sm">
                        <span aria-hidden="true" className="mr-1">{tab.emoji}</span>
                        {tab.label}
                      </span>
                    </span>
                    <span className={`shrink-0 text-[11px] font-medium tabular-nums ${active ? 'text-indigo-700' : 'text-slate-400'}`}>
                      {tab.meta}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Tab 1: Today's Challenge & Build */}
            {challengeTab === 'today' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <span className="uppercase tracking-[0.14em] text-indigo-600">
                      Today&apos;s Brief · {dailyChallenge.theme}
                    </span>
                    <span className={`tabular-nums ${todayChallengePromptsUsed >= 1 ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {todayChallengePromptsUsed >= 1 ? '1 / 1 prompt used today' : '0 / 1 prompt used · Ready'}
                    </span>
                  </div>

                  <h2 className="mt-3 text-balance text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    {dailyChallenge.title}
                  </h2>
                  <p className="mt-1.5 text-sm font-medium text-slate-600">
                    Rule: {dailyChallenge.ruleLabel || 'Build a game in 1 prompt (max 120 words)'}. The AI Rule Enforcer automatically locks your prompt input the moment you launch.
                  </p>

                  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                    {dailyChallenge.prompt}
                  </div>

                  <div className="mt-6 grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/60 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                    <div className="p-3.5">
                      <div className="text-[11px] font-medium text-slate-500">Prompt Limit</div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                        {dailyChallenge.maxPrompts ?? 1} Prompt{(dailyChallenge.maxPrompts ?? 1) === 1 ? '' : 's'}
                      </div>
                    </div>
                    <div className="p-3.5">
                      <div className="text-[11px] font-medium text-slate-500">Word Cap</div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                        {dailyChallenge.maxWords ?? 120} Words
                      </div>
                    </div>
                    <div className="p-3.5">
                      <div className="text-[11px] font-medium text-slate-500">Builder Engine</div>
                      <div className="mt-0.5 text-sm font-bold text-amber-700">Unstoppable 3D</div>
                    </div>
                    <div className="p-3.5">
                      <div className="text-[11px] font-medium text-slate-500">Rule Enforcer</div>
                      <div className="mt-0.5 text-sm font-bold text-emerald-700">Auto-Locks</div>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleStartDailyChallenge}
                      className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition-all hover:brightness-110 active:scale-[0.98]"
                    >
                      {todayChallengePromptsUsed >= 1 ? <Lock size={15} /> : <Flame size={16} />}
                      <span>
                        {todayChallengePromptsUsed >= 1
                          ? 'Open Challenge Build (Locked)'
                          : isUnstoppableChallenge
                            ? 'Resume Challenge in Unstoppable Engine'
                            : 'Start Challenge'}
                      </span>
                      <ArrowRight size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setChallengeTab('vote')}
                      className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Vote size={14} className="text-indigo-600" />
                      <span>Browse Entries &amp; Vote</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-5 lg:col-span-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Gift size={16} className="text-emerald-600" />
                      <span>Automatic Daily Rewards</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      Publish your entry to the showcase. Credits are added straight into your shared wallet as your rank updates.
                    </p>
                    <ul className="mt-4 divide-y divide-slate-100 text-xs">
                      <li className="flex items-center justify-between py-2.5">
                        <span className="inline-flex items-center gap-2 font-semibold text-amber-700">
                          <Crown size={14} /> 1st Place
                        </span>
                        <span className="font-extrabold text-amber-700 tabular-nums">+6.0 ⚡</span>
                      </li>
                      <li className="flex items-center justify-between py-2.5">
                        <span className="inline-flex items-center gap-2 font-semibold text-indigo-700">
                          <Medal size={14} /> 2nd Place
                        </span>
                        <span className="font-extrabold text-indigo-700 tabular-nums">+4.0 ⚡</span>
                      </li>
                      <li className="flex items-center justify-between py-2.5">
                        <span className="inline-flex items-center gap-2 font-semibold text-violet-700">
                          <Award size={14} /> 3rd Place
                        </span>
                        <span className="font-extrabold text-violet-700 tabular-nums">+2.0 ⚡</span>
                      </li>
                      <li className="flex items-center justify-between py-2.5">
                        <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                          <Gift size={14} className="text-emerald-600" /> 4th &amp; under
                        </span>
                        <span className="font-bold text-emerald-700 tabular-nums">+1.0 ⚡</span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">Current Top 3</span>
                      <button
                        type="button"
                        onClick={() => setChallengeTab('leaderboard')}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        Full board →
                      </button>
                    </div>
                    {rankedChallengeEntries.length === 0 ? (
                      <p className="mt-3 text-xs text-slate-500">
                        No entries yet today. Start the challenge to claim 1st place.
                      </p>
                    ) : (
                      <ol className="mt-3 space-y-2.5">
                        {rankedChallengeEntries.slice(0, 3).map((entry, idx) => {
                          const net = (entry.likes || 0) - (entry.dislikes || 0);
                          return (
                            <li key={entry.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold text-slate-900">
                                  <span className="mr-1.5 text-amber-600 tabular-nums">#{idx + 1}</span>
                                  {entry.title}
                                </div>
                                <div className="truncate text-[11px] text-slate-500">by {entry.creator}</div>
                              </div>
                              <span className="shrink-0 text-xs font-bold text-emerald-700 tabular-nums">
                                {net} votes
                              </span>
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Community Vote */}
            {challengeTab === 'vote' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                    {(
                      [
                        { id: 'all' as const, label: 'All Entries' },
                        { id: 'game' as const, label: 'Games' },
                        { id: 'app' as const, label: 'Apps' },
                        { id: 'mine' as const, label: 'My Entries' },
                      ]
                    ).map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={challengeVoteFilter === opt.id}
                        onClick={() => setChallengeVoteFilter(opt.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          challengeVoteFilter === opt.id
                            ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500">
                    Play any entry in a Zero-Trust sandbox, then cast your vote to shift live rewards.
                  </p>
                </div>

                {filteredVoteEntries.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-xs">
                    <Trophy size={28} className="text-slate-400" />
                    <h3 className="mt-3 text-base font-bold text-slate-900">No entries match this filter</h3>
                    <p className="mt-1 max-w-sm text-xs text-slate-500">
                      {challengeVoteFilter === 'mine'
                        ? 'Build and publish a project to compete for automatic daily credit payouts.'
                        : 'Switch back to All Entries or start today’s challenge to publish the first contender.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => (challengeVoteFilter === 'mine' ? handleStartDailyChallenge() : setChallengeVoteFilter('all'))}
                      className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      {challengeVoteFilter === 'mine' ? 'Start Challenge' : 'Show All Entries'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {filteredVoteEntries.map(project => {
                      const rank = rankedChallengeEntries.findIndex(p => p.id === project.id) + 1;
                      const netVotes = (project.likes || 0) - (project.dislikes || 0);
                      const prize = getChallengeRewardForRank(rank);
                      const hasVoted = projectVotes[project.id] === 'like';
                      const own = isOwnPublishedProject(project);
                      const frameClass =
                        rank === 1
                          ? 'border-amber-300 shadow-md shadow-amber-500/10'
                          : rank === 2
                            ? 'border-indigo-300 shadow-sm'
                            : rank === 3
                              ? 'border-violet-300 shadow-sm'
                              : 'border-slate-200 hover:border-indigo-300';
                      const crestAccent =
                        rank === 1
                          ? 'bg-amber-50 text-amber-800 border-amber-200/80'
                          : rank === 2
                            ? 'bg-indigo-50 text-indigo-800 border-indigo-200/80'
                            : rank === 3
                              ? 'bg-violet-50 text-violet-800 border-violet-200/80'
                              : 'bg-slate-50 text-slate-700 border-slate-200/80';
                      const RankIcon = rank === 1 ? Crown : rank === 2 ? Medal : rank === 3 ? Award : Trophy;
                      return (
                        <article
                          key={project.id}
                          className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 hover:-translate-y-0.5 ${frameClass}`}
                        >
                          <div className={`flex items-center justify-between gap-2 border-b px-4 py-2.5 text-xs ${crestAccent}`}>
                            <span className="inline-flex items-center gap-1.5 font-extrabold tabular-nums">
                              <RankIcon size={14} />
                              <span>#{rank}</span>
                              <span aria-hidden="true" className="opacity-50">·</span>
                              <span className="font-semibold">
                                {project.creationType === 'game' ? 'Game Entry' : 'App Entry'}
                              </span>
                            </span>
                            <span className="font-extrabold tabular-nums text-emerald-700">
                              +{prize}.0 ⚡
                            </span>
                          </div>

                          <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                            {project.coverImage ? (
                              <img
                                src={project.coverImage}
                                alt={project.title}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${project.gradient || 'from-indigo-500 via-violet-500 to-cyan-500'}`}>
                                <RankIcon size={40} className="text-white/35" />
                              </div>
                            )}
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent" />
                            <button
                              type="button"
                              onClick={() => {
                                recordPlay(project.id);
                                setActiveShowcaseProject(project);
                              }}
                              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md backdrop-blur-sm transition-all hover:bg-indigo-600 hover:text-white"
                            >
                              <Play size={12} fill="currentColor" />
                              <span>Play Entry</span>
                            </button>
                          </div>

                          <div className="flex flex-1 flex-col p-4">
                            <h3 className="line-clamp-1 text-base font-bold tracking-tight text-slate-900">
                              {project.title}
                            </h3>
                            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                              by <span className="font-medium text-slate-700">{project.creator}</span>
                              {own && <span className="ml-1 font-semibold text-emerald-700">(You)</span>}
                              <span aria-hidden="true"> · </span>
                              {project.views || 0} plays
                            </p>
                            <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-600">
                              {project.desc || 'Built in Endlock Studio.'}
                            </p>

                            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                              <div className="text-xs font-extrabold text-slate-900 tabular-nums">
                                {netVotes} <span className="font-medium text-slate-500">{netVotes === 1 ? 'vote' : 'votes'}</span>
                              </div>
                              <button
                                type="button"
                                aria-pressed={hasVoted}
                                onClick={() => rateProject(project.id, 'like')}
                                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-all active:scale-[0.97] ${
                                  hasVoted
                                    ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                                }`}
                              >
                                {hasVoted ? <Check size={13} /> : <Vote size={13} />}
                                <span>{hasVoted ? 'Voted' : 'Vote'}</span>
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Leaderboard & Rewards */}
            {challengeTab === 'leaderboard' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:px-5">
                  <div className="flex items-center gap-3">
                    {userBestChallengeRank ? (
                      <CheckCircle2 size={20} className="shrink-0 text-emerald-600" />
                    ) : (
                      <Zap size={20} className="shrink-0 text-indigo-600" fill="currentColor" />
                    )}
                    <div className="text-xs sm:text-sm">
                      {userBestChallengeRank ? (
                        <p className="font-semibold text-slate-900">
                          Your highest entry is ranked <span className="font-extrabold text-amber-700 tabular-nums">#{userBestChallengeRank}</span> —{' '}
                          <span className="font-extrabold text-emerald-700 tabular-nums">+{claimedTodayReward.toFixed(1)} ⚡</span> credited once for today&apos;s challenge.
                          {todayRewardReceipt && (
                            <span
                              title={`SHA-256 verified receipt: ${todayRewardReceipt.digest}`}
                              className="ms-2 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700"
                            >
                              <ShieldCheck size={12} />
                              <span>Verified · Claimed once</span>
                            </span>
                          )}
                        </p>
                      ) : (
                        <p className="font-medium text-slate-700">
                          Publish a build to enter today&apos;s standings. Rewards (+6 / +4 / +2 / +1 ⚡) are paid automatically to your wallet.
                        </p>
                      )}
                    </div>
                  </div>
                  {!userBestChallengeRank && (
                    <button
                      type="button"
                      onClick={handleStartDailyChallenge}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                      <Flame size={13} />
                      <span>Enter Challenge</span>
                    </button>
                  )}
                </div>

                {rankedChallengeEntries.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
                    {[
                      { rank: 2, entry: rankedChallengeEntries[1], order: 'md:order-1', border: 'border-indigo-200', bg: 'bg-white', text: 'text-indigo-700', label: '2nd Place', reward: 4, Icon: Medal },
                      { rank: 1, entry: rankedChallengeEntries[0], order: 'md:order-2 md:py-7', border: 'border-amber-300 shadow-md shadow-amber-500/10', bg: 'bg-amber-50/40', text: 'text-amber-700', label: '1st Place', reward: 6, Icon: Crown },
                      { rank: 3, entry: rankedChallengeEntries[2], order: 'md:order-3', border: 'border-violet-200', bg: 'bg-white', text: 'text-violet-700', label: '3rd Place', reward: 2, Icon: Award },
                    ].map(slot => {
                      const SlotIcon = slot.Icon;
                      const e = slot.entry;
                      const net = e ? (e.likes || 0) - (e.dislikes || 0) : 0;
                      return (
                        <div
                          key={slot.rank}
                          className={`flex flex-col rounded-2xl border p-5 shadow-2xs ${slot.border} ${slot.bg} ${slot.order}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${slot.text}`}>
                              <SlotIcon size={16} />
                              {slot.label}
                            </span>
                            <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
                              +{slot.reward}.0 ⚡
                            </span>
                          </div>
                          {e ? (
                            <>
                              <h3 className="mt-3 line-clamp-1 text-base font-bold text-slate-900">{e.title}</h3>
                              <p className="mt-0.5 text-xs text-slate-500">
                                by {e.creator} · <span className="font-bold text-slate-900 tabular-nums">{net} votes</span>
                              </p>
                              <div className="mt-4 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    recordPlay(e.id);
                                    setActiveShowcaseProject(e);
                                  }}
                                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                                >
                                  Play
                                </button>
                                <button
                                  type="button"
                                  onClick={() => rateProject(e.id, 'like')}
                                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                                    projectVotes[e.id] === 'like'
                                      ? 'border border-emerald-300 bg-emerald-50 text-emerald-800'
                                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                                  }`}
                                >
                                  {projectVotes[e.id] === 'like' ? 'Voted ✓' : 'Vote'}
                                </button>
                              </div>
                            </>
                          ) : (
                            <p className="mt-4 text-xs text-slate-400">Open podium spot — publish to claim.</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3">Rank</th>
                          <th className="px-4 py-3">Entry</th>
                          <th className="px-4 py-3">Creator</th>
                          <th className="px-4 py-3 text-right">Votes</th>
                          <th className="px-4 py-3 text-right">Reward</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rankedChallengeEntries.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                              No ranked entries yet. Be the first creator to publish today.
                            </td>
                          </tr>
                        ) : (
                          rankedChallengeEntries.map((entry, idx) => {
                            const rank = idx + 1;
                            const net = (entry.likes || 0) - (entry.dislikes || 0);
                            const reward = getChallengeRewardForRank(rank);
                            const own = isOwnPublishedProject(entry);
                            const voted = projectVotes[entry.id] === 'like';
                            return (
                              <tr key={entry.id} className={own ? 'bg-emerald-50/60' : 'hover:bg-slate-50'}>
                                <td className="px-4 py-3 font-extrabold tabular-nums">
                                  <span className={rank === 1 ? 'text-amber-600' : rank === 2 ? 'text-indigo-600' : rank === 3 ? 'text-violet-600' : 'text-slate-500'}>
                                    #{rank}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="font-bold text-slate-900">{entry.title}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {entry.creationType === 'game' ? 'Game' : 'App'} · {entry.views || 0} plays
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-slate-700">
                                  {entry.creator}
                                  {own && <span className="ml-1.5 font-semibold text-emerald-700">(You)</span>}
                                </td>
                                <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">{net}</td>
                                <td className="px-4 py-3 text-right font-extrabold tabular-nums text-emerald-700">+{reward}.0 ⚡</td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        recordPlay(entry.id);
                                        setActiveShowcaseProject(entry);
                                      }}
                                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                                    >
                                      Play
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => rateProject(entry.id, 'like')}
                                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                        voted
                                          ? 'border border-emerald-300 bg-emerald-50 text-emerald-800'
                                          : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                                      }`}
                                    >
                                      {voted ? 'Voted' : 'Vote'}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : (
      <div className="flex min-h-0 w-screen flex-1 overflow-hidden bg-[#F8FAFC] text-slate-900">
        {/* Chat panel — left 35% */}
        <aside className="relative h-full w-[35%] shrink-0 border-r border-slate-200 bg-white">
          <DashboardSidebar
            creationType="app"
            activeTab={activeTab}
            onTabChange={nextTab => {
              setActiveTab(nextTab);
              setStudioSection(nextTab === 'feed' ? 'challenge' : 'fast');
            }}
            sidebarMode={sidebarMode}
            onSidebarModeChange={handleSidebarModeChange}
            onGenerate={handleGenerate}
            onStopGeneration={handleStopGeneration}
            loading={loading}
            onOpenSettings={() => setShowSettings(true)}
            onBackToLanding={handleBackToLanding}
            prompt={prompt}
            onPromptChange={setPrompt}
            saveStatus={saveStatus}
            projectCount={projects.length}
            publishedCount={publishedProjects.length}
            hasGenerated={hasGenerated}
            onNewGame={handleCreateNew}
            liveCode={loading ? streamingCode : gameCode}
            statusMessage={aiStatus}
            chatMessages={chatMessages}
            planMessages={planMessages}
            planLoading={planLoading}
            onSendPlan={handleSendPlan}
            onStopPlan={handleStopPlan}
            onRetryPlan={handleRetryPlan}
            onSendPlanPromptToBuilder={handleSendPlanPromptToBuilder}
            activeActivities={activeActivities}
            activeBuildSteps={activeBuildSteps}
            livePlanBullets={livePlanBullets}
            onSelectCodeFile={handleSelectCodeFile}
            projectScopeKey={currentProjectId || 'new'}
            buildCredits={buildCredits}
            hasByokKey={Boolean(byokConfig && byokConfig.provider !== 'kilo')}
            onOpenRewardModal={handleOpenRewardModal}
            onEnhancePrompt={handleEnhancePrompt}
            onOpenFeedback={() => {
              setFeedbackInitialTab('submit');
              setShowFeedbackModal(true);
            }}
            onOpenOwnerInbox={() => {
              setFeedbackInitialTab('inbox');
              setShowFeedbackModal(true);
            }}
            nextStepSuggestions={nextStepSuggestions}
            selectedModel={selectedModel}
            onModelChange={handleModelTierChange}
          />

          {pendingClarification && !loading && sidebarMode === 'build' && activeTab === 'build' && (
            <div className="absolute inset-x-3 bottom-3 z-30 rounded-2xl border border-slate-200/95 bg-white p-4 shadow-xl shadow-slate-900/10 ring-1 ring-cyan-500/15">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-700">
                  <HelpCircle size={13} className="shrink-0" />
                  <span>Quick question before building</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSkipClarification(true)}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    Skip &amp; build
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss question"
                    onClick={() => handleSkipClarification(false)}
                    className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>

              <p className="mt-2 text-sm font-semibold leading-snug text-slate-900">
                {pendingClarification.question.question}
              </p>
              {pendingClarification.question.hint && (
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {pendingClarification.question.hint}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5">
                {pendingClarification.question.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleAnswerClarification(opt)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition-all hover:border-cyan-500 hover:bg-cyan-50 hover:text-cyan-900"
                  >
                    {opt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAnswerClarification(clarificationCustomReply);
                }}
                className="mt-3 flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={clarificationCustomReply}
                  onChange={(e) => setClarificationCustomReply(e.target.value)}
                  placeholder="Or type your own answer..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
                />
                <button
                  type="submit"
                  disabled={!clarificationCustomReply.trim()}
                  aria-label="Send answer and build"
                  className="inline-flex shrink-0 items-center justify-center rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  <ArrowRight size={14} />
                </button>
              </form>
            </div>
          )}
        </aside>

        {/* Workspace — right 65% */}
        <main ref={workspaceRef} className="flex h-full w-[65%] flex-col overflow-hidden bg-[#F8FAFC] text-slate-900">
          {/* Workspace toolbar */}
          <div className="relative z-20 flex flex-wrap shrink-0 items-center gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur-md">
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              <button
                onClick={() => { setWorkspaceView('preview'); setActiveTab('build'); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  workspaceView === 'preview' ? 'bg-white text-indigo-700 shadow-2xs ring-1 ring-slate-200/80' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Monitor size={13} />
                {t.toolbar.preview}
              </button>
              <button
                data-tour={workspaceView === 'code' ? undefined : 'code-xray'}
                onClick={() => { setWorkspaceView('code'); setActiveTab('build'); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  workspaceView === 'code' ? 'bg-white text-indigo-700 shadow-2xs ring-1 ring-slate-200/80' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Code2 size={13} />
                {t.toolbar.code}
                {orderedFilePaths.length > 1 && (
                  <span className="text-[10px] font-bold tabular-nums text-indigo-600">
                    ({orderedFilePaths.length})
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'build' && workspaceView === 'preview' && (
              <div ref={deviceMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowDeviceMenu(prev => !prev)}
                  aria-expanded={showDeviceMenu}
                  title="Switch preview viewport size (Laptop / Desktop, iPad / Tablet, Phone)"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    previewDevice !== 'desktop' || showDeviceMenu
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Monitor size={12} className="text-indigo-600" />
                  <span className="hidden sm:inline">
                    {previewDevice === 'desktop' ? 'Laptop' : previewDevice === 'tablet' ? 'iPad' : 'Phone'}
                  </span>
                  <ChevronDown
                    size={12}
                    className={`text-slate-400 transition-transform duration-150 ${showDeviceMenu ? 'rotate-180' : ''}`}
                  />
                </button>
                {showDeviceMenu && (
                  <div className="absolute left-0 top-full z-40 mt-1.5 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/10">
                    {[
                      { id: 'desktop' as const, label: '💻 Laptop / Desktop', size: '100%' },
                      { id: 'tablet' as const, label: '📱 iPad / Tablet', size: '768px' },
                      { id: 'mobile' as const, label: '📲 Phone', size: '390px' },
                    ].map(opt => {
                      const active = previewDevice === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setPreviewDevice(opt.id);
                            setShowDeviceMenu(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="flex items-center gap-1.5 text-[10px] font-medium tabular-nums text-slate-400">
                            {opt.size}
                            {active && <Check size={12} className="text-indigo-600" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Collapsible Credits & Account Dropdown */}
            <div ref={creditsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowCreditsMenu(prev => !prev)}
                aria-expanded={showCreditsMenu}
                title="View build credits, cost tiers, refill & account status"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                  buildCredits < 3 && !(byokConfig && byokConfig.provider !== 'kilo')
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                <Zap size={12} className="text-emerald-600" fill="currentColor" />
                <span className="tabular-nums">
                  {byokConfig && byokConfig.provider !== 'kilo'
                    ? `${byokConfig.name || 'BYOK'} · ∞`
                    : `${formatCredits(buildCredits)} Credits`}
                </span>
                <ChevronDown size={11} className={`opacity-75 transition-transform ${showCreditsMenu ? 'rotate-180' : ''}`} />
              </button>

              {showCreditsMenu && (
                <div className="absolute left-0 top-full z-40 mt-1.5 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 text-slate-900 shadow-xl shadow-slate-900/12">
                  <div className="flex flex-col gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Build Credits
                        </div>
                        <div className="text-sm font-extrabold tabular-nums text-slate-900">
                          {byokConfig && byokConfig.provider !== 'kilo'
                            ? `${byokConfig.name || 'External BYOK'} (∞)`
                            : `⚡ ${formatCredits(buildCredits)} Available`}
                        </div>
                      </div>
                    </div>
                    {!hasExternalByokKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreditsMenu(false);
                          handleOpenRewardModal();
                        }}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-2.5 py-2 text-[11px] font-bold text-white transition-all hover:brightness-110"
                      >
                        <span>🎬 Watch a Fast Ad for +3.0 Credits</span>
                      </button>
                    )}
                  </div>

                  <div className="mt-2.5 space-y-1 text-[10.5px] text-slate-500">
                    <div className="font-bold text-slate-700">Work-Based Credit Cost:</div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 tabular-nums">
                      <span>⚡ 1.0 · Color/text tweak</span>
                      <span>⚡ 2.0 · UI/layout edit</span>
                      <span>⚡ 3.0 · Features/logic</span>
                      <span>⚡ 4.0 · App / 2D game</span>
                      <span>⚡ 5.0 · Multi-file / 3D</span>
                      <span>⚡ 6.0 · Full-stack / MP</span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">
                          {isPuterAccountVerified
                            ? `Puter.js · ${puterUser?.username}`
                            : 'Sign In Required'}
                        </div>
                        <div className="truncate text-[10px] text-slate-500">
                          {isPuterAccountVerified
                            ? hasExternalByokKey
                              ? `${puterEmail} · ${getByokProviderLabel(byokConfig!.provider)} backup`
                              : puterEmail
                            : 'Connect Puter.js + real email'}
                        </div>
                      </div>
                      {isPuterAccountVerified ? (
                        <button
                          type="button"
                          onClick={() => void handlePuterSignOut()}
                          className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Sign Out
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setShowCreditsMenu(false);
                            setPuterAuthPrompted(true);
                          }}
                          className="shrink-0 rounded-lg bg-indigo-600 px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-indigo-700"
                        >
                          Sign In
                        </button>
                      )}
                    </div>
                    {isPuterAccountVerified && (
                      <button
                        type="button"
                        onClick={openChangePuterEmailModal}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-50"
                      >
                        <Mail size={11} />
                        <span>✉️ Change Puter Email</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="ms-auto flex flex-wrap items-center gap-1.5">
              {studioAutoSavedAt && (
                <span
                  title="Protected auto-save snapshot verified with SHA-256"
                  className="hidden items-center gap-1 text-[11px] font-medium text-emerald-700 2xl:inline-flex"
                >
                  <ShieldCheck size={12} />
                  <span>Auto-saved</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleTriggerAppAiTest}
                disabled={!gameCode || loading}
                title="Run autonomous AI Test across every screen, route, button, and interaction"
                className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition-all duration-150 hover:bg-indigo-100 active:scale-[0.97] disabled:opacity-40"
              >
                <Bot size={12} />
                <span>🤖 AI Test</span>
              </button>
              <button
                type="button"
                data-tour="export-project"
                onClick={handleToolbarExportZip}
                disabled={!gameCode || exportingToolbarZip}
                title="Export project source files as a ZIP package"
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.97] disabled:opacity-40"
              >
                <Download size={12} />
                <span>{exportingToolbarZip ? 'Exporting…' : 'Export ZIP'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPublish(true)}
                disabled={!gameCode}
                title="Publish project to the Endlock Showcase"
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition-all duration-150 hover:brightness-110 active:scale-[0.97] disabled:opacity-40"
              >
                <Rocket size={12} />
                <span>Publish</span>
              </button>

              <ShareDropdown
                onOpenGitHub={() => setShowGitHubModal(true)}
                onOpenSecrets={() => setShowSecretsModal(true)}
                onCopyLiveLink={handleCopyLiveAppLink}
                hasBuiltApp={Boolean(gameCode)}
                copiedLiveLink={copiedLiveLink}
                secretsCount={secretsCount}
              />
              <button
                onClick={handleRunPreview}
                disabled={!gameCode}
                title={t.toolbar.run}
                className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-all duration-150 hover:bg-emerald-100 active:scale-[0.98] disabled:opacity-40"
              >
                <Play size={12} />
                <span className="hidden lg:inline">{t.toolbar.run}</span>
              </button>
              <button
                onClick={handleRunPreview}
                disabled={!gameCode}
                title={t.toolbar.restart}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.97] disabled:opacity-40"
              >
                <RotateCcw size={12} />
                <span className="hidden xl:inline">{t.toolbar.restart}</span>
              </button>
              <button
                onClick={handleUndoEdit}
                disabled={codeHistory.length === 0 || loading}
                title={t.toolbar.undoEdit}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.97] disabled:opacity-40"
              >
                <Undo2 size={12} />
                <span className="hidden xl:inline">{t.toolbar.undoEdit}</span>
              </button>
              <button
                onClick={handleToggleFullscreen}
                title={isFullscreen ? t.toolbar.exitFullscreen : t.toolbar.fullscreen}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.97]"
              >
                {isFullscreen ? <Minimize size={12} /> : <Maximize size={12} />}
                <span className="hidden xl:inline">{isFullscreen ? t.toolbar.exitFullscreen : t.toolbar.fullscreen}</span>
              </button>
              <button
                type="button"
                onClick={handleReplayTour}
                title={TOUR_TRANSLATIONS[language]?.replayButtonTitle || 'Replay Interactive Studio Tour'}
                aria-label={TOUR_TRANSLATIONS[language]?.replayButtonTitle || 'Replay Interactive Studio Tour'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-indigo-600 transition-all duration-150 hover:border-indigo-300 hover:bg-indigo-50 active:scale-[0.97]"
              >
                <Compass size={14} />
              </button>
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => setShowInfoSafetyModal(true)}
                title="Info & Safety, AI Rules & Credits"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.97]"
              >
                <Info size={13} />
              </button>
              <LanguageSwitcher variant="header" />
              <button
                type="button"
                onClick={() => setShowByokModal(true)}
                title={
                  byokConfig
                    ? `Using your ${byokConfig.name || getByokProviderLabel(byokConfig.provider)} key (click to manage)`
                    : 'Optional: Add a named Google AI Studio, Groq, or OpenRouter API key'
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                  byokConfig
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <KeyRound size={12} />
                <span>API Keys{byokConfig ? ` · ${getByokProviderLabel(byokConfig.provider)}` : ''}</span>
              </button>
            </div>
          </div>

          {/* Error banner with retry & credit top-up */}
          {error && (
            <div className="flex flex-wrap items-center gap-2.5 border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-rose-900">
              <AlertCircle size={17} className="shrink-0 text-rose-600" />
              <p className="min-w-[200px] flex-1 text-xs font-medium text-rose-900">{error}</p>
              {!hasExternalByokKey && (/credit|balance|insufficient|needs\s+\d/i.test(error) || requiredRewardCost !== null) && (
                <button
                  type="button"
                  onClick={handleOpenRewardModal}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition-all hover:brightness-110"
                >
                  <span>🎬 Watch a Fast Ad for +3.0 Credits</span>
                </button>
              )}
              {isTokenErrorBanner && (
                <button
                  type="button"
                  onClick={() => setShowByokModal(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-indigo-700 transition-all hover:bg-indigo-50"
                >
                  <KeyRound size={12} />
                  <span>{t.credits.openKeysBtn}</span>
                </button>
              )}
              <button
                onClick={handleRetry}
                disabled={loading}
                className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-40"
              >
                <RotateCcw size={12} />
                Retry
              </button>
              <button
                type="button"
                aria-label="Dismiss error banner"
                onClick={() => {
                  setError('');
                  setIsTokenErrorBanner(false);
                }}
                className="rounded-md p-1 text-rose-500 transition-colors hover:bg-rose-100 hover:text-rose-800"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Tab content */}
          <div className="relative flex-1 overflow-hidden">
            {activeTab === 'build' && (
              <>
                <div
                  className={
                    workspaceView === 'preview'
                      ? 'absolute inset-0 flex h-full w-full min-h-0 flex-1 flex-col overflow-hidden bg-[#F8FAFC]'
                      : 'hidden'
                  }
                >
                  <StudioMissionChecklist
                    mission={appDirectorMission}
                    onRetrySprint={sprintIndex => {
                      if (!appDirectorMission) return;
                      void runDirectorAppMission(
                        appDirectorMission.originalPrompt,
                        undefined,
                        sprintIndex,
                        appDirectorMission
                      );
                    }}
                    onRestoreCheckpoint={cp => {
                      setGameCode(cp.code);
                      setVirtualFiles({ ...cp.files });
                      setHasGenerated(true);
                    }}
                    onDismiss={() =>
                      setAppDirectorMission(prev => (prev ? { ...prev, dismissed: true } : prev))
                    }
                  />
                  {/* Preview Canvas Container with smooth width transition */}
                  <div
                    className={`relative flex min-h-0 flex-1 flex-col h-full w-full ${
                      previewDevice === 'desktop'
                        ? 'overflow-hidden p-0'
                        : 'items-center overflow-auto bg-slate-100 p-3 sm:p-5'
                    }`}
                  >
                    <div
                      className={`flex min-h-0 flex-1 flex-col h-full transition-all duration-300 ease-out ${
                        previewDevice === 'desktop'
                          ? 'w-full'
                          : previewDevice === 'tablet'
                          ? 'w-[768px] max-w-full overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-xl shadow-slate-900/10'
                          : 'w-[390px] max-w-full overflow-hidden rounded-[26px] border-4 border-slate-300 bg-white shadow-xl shadow-slate-900/15'
                      }`}
                    >
                      {!hasGenerated && !loading && !error && !gameCode && Object.keys(virtualFiles).length === 0 ? (() => {
                        const vibes = LOBBY_VIBES.app;
                        const features = LOBBY_FEATURES.app;
                        const starters = LOBBY_STARTERS.app;
                        const toggleChip = (list: string[], setter: (next: string[]) => void, value: string) => {
                          setter(list.includes(value) ? list.filter(v => v !== value) : [...list, value]);
                        };
                        const launchLobbyBuild = () => {
                          const base = prompt.trim();
                          if (!base || loading) return;
                          setCreationType('app');
                          localStorage.setItem(CREATION_KEY, 'app');
                          const extras: string[] = [];
                          if (lobbyVibes.length > 0) extras.push(`Visual vibe: ${lobbyVibes.join(', ')}`);
                          if (lobbyFeatures.length > 0) extras.push(`Include features: ${lobbyFeatures.join(', ')}`);
                          const composed = extras.length > 0 ? `${base}\n\n${extras.join('.\n')}.` : base;
                          handleGenerate(composed, creatorFiles.length > 0 ? creatorFiles : undefined);
                        };
                        const lobbyChallengeLocked = Boolean(
                          activeChallengeRule &&
                            activeChallengeRule.mode === 'app' &&
                            activeChallengeRule.promptsUsed >= activeChallengeRule.maxPrompts
                        );
                        return (
                          <div className="relative flex h-full w-full flex-1 flex-col items-center justify-center overflow-y-auto bg-[#F8FAFC] px-5 py-10 text-slate-900 sm:px-8">
                            <div className="relative w-full max-w-2xl">
                              <div className="mb-6 flex flex-col items-center text-center">
                                <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">
                                  💻 App Builder
                                </p>
                                <h1 className="text-balance text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                                  What app are we building today?
                                </h1>
                                <p className="mt-2 max-w-lg text-sm text-slate-500">
                                  Describe your web app, pick a visual vibe and built-in features, and launch straight into a live build.
                                </p>
                              </div>

                              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                                <div className="flex items-center justify-between gap-2">
                                  <label htmlFor="creation-lobby-prompt" className="block text-xs font-bold uppercase tracking-[0.12em] text-slate-600">
                                    Describe your app
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => handleSwitchStudioSection('unstoppable')}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 transition-colors hover:text-rose-700"
                                  >
                                    <Flame size={12} />
                                    <span>Building a game? Open Unstoppable Engine →</span>
                                  </button>
                                </div>
                                <textarea
                                  id="creation-lobby-prompt"
                                  rows={3}
                                  value={prompt}
                                  disabled={lobbyChallengeLocked}
                                  onChange={e => setPrompt(e.target.value)}
                                  onKeyDown={e => {
                                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !lobbyChallengeLocked) {
                                      e.preventDefault();
                                      launchLobbyBuild();
                                    }
                                  }}
                                  placeholder="e.g. A clean SaaS revenue dashboard with live charts, Kanban deal board, and CSV export..."
                                  className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                                />

                                <div className="mt-5">
                                  <span className="block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                                    Vibe
                                  </span>
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    {vibes.map(vibe => {
                                      const active = lobbyVibes.includes(vibe);
                                      return (
                                        <button
                                          key={vibe}
                                          type="button"
                                          aria-pressed={active}
                                          onClick={() => toggleChip(lobbyVibes, setLobbyVibes, vibe)}
                                          className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                                            active
                                              ? 'border-indigo-300 bg-indigo-50 text-indigo-800 shadow-2xs'
                                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                                          }`}
                                        >
                                          {vibe}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="mt-4">
                                  <span className="block text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                                    Features
                                  </span>
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    {features.map(feature => {
                                      const active = lobbyFeatures.includes(feature);
                                      return (
                                        <button
                                          key={feature}
                                          type="button"
                                          aria-pressed={active}
                                          onClick={() => toggleChip(lobbyFeatures, setLobbyFeatures, feature)}
                                          className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                                            active
                                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 shadow-2xs'
                                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                                          }`}
                                        >
                                          {feature}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                                  <p className="text-xs text-slate-500 tabular-nums">
                                    {lobbyVibes.length + lobbyFeatures.length > 0
                                      ? `${lobbyVibes.length + lobbyFeatures.length} selected · Ctrl+Enter to build`
                                      : 'Pick any vibe or feature · Ctrl+Enter to build'}
                                  </p>
                                  <button
                                    type="button"
                                    disabled={!prompt.trim() || loading || lobbyChallengeLocked}
                                    onClick={launchLobbyBuild}
                                    className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    {lobbyChallengeLocked ? <Lock className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                                    <span>{lobbyChallengeLocked ? 'Challenge Locked' : 'Start Building'}</span>
                                    <ArrowRight className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>

                              <div className="mt-5">
                                <span className="block text-center text-xs font-medium text-slate-500">
                                  Or start from a curated app blueprint
                                </span>
                                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                                  {starters.map((item, idx) => {
                                    const StarterIcon = idx === 0 ? Sparkles : idx === 1 ? Layers : Rocket;
                                    const iconTone = idx === 0 ? 'text-indigo-600' : idx === 1 ? 'text-violet-600' : 'text-emerald-600';
                                    return (
                                      <button
                                        key={item.label}
                                        type="button"
                                        onClick={() => setPrompt(item.prompt)}
                                        className="group flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-left shadow-2xs transition-all hover:border-indigo-300 hover:shadow-sm"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <StarterIcon className={`h-3.5 w-3.5 shrink-0 ${iconTone}`} />
                                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                                        </div>
                                        <span className="truncate text-xs font-bold text-slate-800">{item.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })() : (
                      <PreviewFrame
                        key={`app-preview-${reloadKey}`}
                        code={gameCode}
                        files={virtualFiles}
                        creatorFiles={creatorFiles}
                        loading={loading}
                        hasGenerated={hasGenerated}
                        creationType="app"
                        onPublish={() => setShowPublish(true)}
                        onRetry={handleRetry}
                        hasError={!!error}
                        prompt={prompt || lastPrompt}
                        projectId={currentProjectId}
                        onOptimizePrompt={(optPrompt) =>
                          void runGeneration(optPrompt, undefined, { skipClarification: true })
                        }
                        onSelect3DMesh={handleSelect3DMesh}
                        activeVibe={activeVibe}
                        onVibeChange={setActiveVibe}
                        showStudioTools={showStudioTools}
                        onToggleStudioTools={() => setShowStudioTools(prev => !prev)}
                        onPolishUI={handlePolishUI}
                        onOpenCheckBuild={() => {
                          setBuildHealthFixSummary([]);
                          setShowBuildHealthModal(true);
                        }}
                        buildHealthIssuesCount={buildHealthReport?.totalIssues ?? 0}
                        buildHealthAllClear={buildHealthReport ? buildHealthReport.allClear : true}
                        onFixConsoleIssues={(consoleErrs) => {
                          if (loading || !consoleErrs.length) return;
                          const summary = consoleErrs
                            .slice(0, 6)
                            .map((errMsg, idx) => `${idx + 1}. ${errMsg}`)
                            .join('\n');
                          void runGeneration(
                            `Fix the following runtime, console, or resource loading errors captured in the live Preview Console cleanly while preserving all existing working features:\n${summary}`,
                            undefined,
                            { skipClarification: true }
                          );
                        }}
                        onAutoFixPlaytest={(report) => {
                          if (loading) return;
                          const isGameReport = report.mode === 'game';
                          const issueLines =
                            report.issues.length > 0
                              ? report.issues
                                  .map(
                                    (issue, idx) =>
                                      `${idx + 1}. [${issue.severity.toUpperCase()} · ${issue.category}] ${issue.message}`
                                  )
                                  .join('\n')
                              : 'No explicit issues listed; polish stability and responsiveness.';
                          const metricsSummary = isGameReport
                            ? [
                                `mode: game`,
                                `duration: ${report.duration} (${report.durationMs}ms)`,
                                `avgFps: ${report.avgFps}`,
                                `canvasActive: ${report.canvasActive}`,
                                `scoreChanged: ${report.scoreChanged}`,
                                `instantDeath: ${report.instantDeath}`,
                                `hudOverflowCount: ${report.hudOverflowCount}`,
                                `overflowElements: ${report.overflowElements}`,
                                `runtimeErrors: ${report.runtimeErrors.length}`,
                              ].join(' | ')
                            : [
                                `mode: app`,
                                `duration: ${report.duration} (${report.durationMs}ms)`,
                                `elementsTested: ${report.elementsTested}`,
                                `routesChecked: ${report.routesChecked}`,
                                `deadButtons: ${report.deadButtons.length}`,
                                `blankRoutes: ${report.blankRoutes.length}`,
                                `missingDataItems: ${report.missingDataItems.length}`,
                                `overflowElements: ${report.overflowElements}`,
                                `runtimeErrors: ${report.runtimeErrors.length}`,
                              ].join(' | ');
                          const reportJson = JSON.stringify(report, null, 2);
                          const fixInstructions = isGameReport
                            ? `- Fix EVERY entry in runtimeErrors so the console stays at 0 errors.\n- If instantDeath is true, add safe spawn clearance / brief spawn invulnerability so the player never dies within 1 second of clicking Start.\n- If canvasActive is false, ensure the Start/Play button, full-viewport canvas sizing, and requestAnimationFrame loop launch and render immediately.\n- If avgFps < 45, optimize the render/update loop (avoid per-frame allocations, cap particles/objects, keep smooth 60fps).\n- If scoreChanged is false, verify WASD/Arrows/Space/mouse controls, collision/scoring detection, and live HUD updates work responsively.\n- If hudOverflowCount > 0 or overflowElements > 0, pin HUD controls safely inside the viewport with zero horizontal overflow.`
                            : `- Fix EVERY entry in runtimeErrors so the console stays at 0 errors.\n- Wire every dead button, tab, modal trigger, filter, and interactive card listed in deadButtons so each produces a visible DOM/state/route change.\n- Populate every route listed in blankRoutes with complete, realistic content.\n- Fix every item in missingDataItems (replace placeholder/Lorem ipsum text, eliminate NaN values, fix broken images, ensure chart canvases have non-zero width/height and real data).\n- If overflowElements > 0, fix horizontal overflow (rect.right > window.innerWidth) across all views, tables, and cards.`;
                          void runGeneration(
                            `An autonomous full-coverage AI Test Inspector (${report.mode.toUpperCase()} mode, ${report.duration}) just tested this project.\n\nMetrics: ${metricsSummary}\n\nDetected issues:\n${issueLines}\n\nFull diagnostic report:\n\`\`\`json\n${reportJson}\n\`\`\`\n\nFix EVERY detected issue cleanly while preserving all existing working features:\n${fixInstructions}`,
                            undefined,
                            { skipClarification: true }
                          );
                        }}
                      />
                      )}
                    </div>
                  </div>

                  {/* Collapsible Studio Tools Bottom Strip: Version History & Quick Polish */}
                  {showStudioTools && hasGenerated && versionHistory.length > 0 && (
                    <div
                      data-tour="version-history"
                      className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-t border-slate-200/80 bg-slate-50/90 px-3 py-1.5 backdrop-blur-sm"
                    >
                      <span className="me-1 inline-flex shrink-0 items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                        <History size={11} className="text-indigo-600" />
                        <span>History</span>
                      </span>
                      <div className="flex items-center gap-1">
                        {versionHistory.map((snap, idx) => {
                          const isCurrent =
                            snap.id === activeVersionId ||
                            (!activeVersionId && idx === versionHistory.length - 1);
                          return (
                            <div key={snap.id} className="flex items-center gap-1">
                              {idx > 0 && (
                                <span className="text-[10px] font-bold text-slate-300">→</span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRestoreVersion(snap)}
                                disabled={loading || isCurrent}
                                title={`v${snap.version}: ${snap.prompt || 'Snapshot'} (click to restore)`}
                                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums transition-all ${
                                  isCurrent
                                    ? 'border-indigo-300 bg-indigo-600 text-white shadow-2xs'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50'
                                }`}
                              >
                                <span>v{snap.version}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                      <span className="ms-auto hidden shrink-0 text-[10px] text-slate-400 md:inline">
                        Click any version to restore
                      </span>
                    </div>
                  )}

                  {showStudioTools && hasGenerated && Boolean(gameCode) && !error && (
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-slate-200/80 bg-white/95 px-3 py-2 backdrop-blur-sm">
                      <span className="me-1 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                        Quick Polish
                      </span>
                      {QUICK_POLISH_CHIPS.map(chip => (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => handleGenerate(chip.prompt)}
                          disabled={loading}
                          className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-[11px] font-semibold text-indigo-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-100 hover:text-indigo-900 active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {workspaceView === 'code' && (
                  <CodeEditor
                    files={displayFiles}
                    selectedFilePath={activeFileKey}
                    onSelectFilePath={setSelectedFilePath}
                    language={language}
                    copiedCode={copiedCode}
                    onCopyCode={handleCopyCode}
                    labels={{
                      files: t.toolbar.files,
                      copy: t.toolbar.copy,
                      copied: t.toolbar.copied,
                    }}
                  />
                )}
              </>
            )}
            {activeTab === 'plan' && (
              <PlanTab
                creationType={effectiveCreationType}
                planMessages={planMessages}
                onPlanMessagesChange={nextPlan => {
                  updatePlan(nextPlan);
                  if (currentProjectIdRef.current) {
                    updateProjectPlanMessages(currentProjectIdRef.current, nextPlan);
                  }
                }}
                onSendToBuilder={handleSendPlanPromptToBuilder}
                builderBusy={loading}
              />
            )}
            {activeTab === 'feed' && (
              <div className="flex h-full flex-col overflow-hidden">
                <div className="min-h-0 flex-1 overflow-hidden">
                  <SocialFeed
                    creationType={effectiveCreationType}
                    publishedProjects={publishedProjects}
                    projectVotes={projectVotes}
                    onAddComment={addPublishedComment}
                    onPlayProject={recordPlay}
                    onRateProject={rateProject}
                    onShareProject={recordShare}
                    onLaunchFullScreenPlayer={setActiveShowcaseProject}
                  />
                </div>
              </div>
            )}
            {activeTab === 'channel' && (
              <ChannelView
                channelProfile={channelProfile}
                publishedProjects={publishedProjects}
                projectVotes={projectVotes}
                analytics={channelAnalytics}
                savedProjects={projects}
                onUpdateProfile={updateChannelProfile}
                onPlayProject={recordPlay}
                onRateProject={rateProject}
                onShareProject={recordShare}
                onAddComment={addPublishedComment}
                onUpdatePublished={updatePublishedProject}
                onDeletePublished={deletePublishedProject}
                onQuickPublishSaved={publishProject}
                onGoToCreate={handleCreateNew}
                onLaunchFullScreenPlayer={setActiveShowcaseProject}
              />
            )}
            {activeTab === 'play' && (
              <PlayArcadeView
                publishedProjects={publishedProjects}
                projectVotes={projectVotes}
                commentLikes={commentLikes}
                defaultAuthor={channelProfile.name}
                onPlayProject={recordPlay}
                onRateProject={rateProject}
                onShareProject={recordShare}
                onAddComment={addPublishedComment}
                onToggleCommentLike={toggleCommentLike}
                onAddCommentReply={addPublishedCommentReply}
                onEditComment={editPublishedComment}
                onDeleteComment={deletePublishedComment}
                onUpdatePublished={updatePublishedProject}
                onDeletePublished={deletePublishedProject}
                onGoToCreate={handleCreateNew}
                onLaunchFullScreenPlayer={setActiveShowcaseProject}
              />
            )}
            {activeTab === 'projects' && (
              <ProjectsTab
                creationType={effectiveCreationType}
                projects={projects}
                activeProjectId={currentProjectId}
                loading={projectsLoading}
                error={projectsError}
                onLoadProject={handleLoadProject}
                onDeleteProject={handleDeleteProject}
                onRenameProject={handleRenameProject}
                onCreateNew={handleCreateNew}
              />
            )}
          </div>

          {/* Slim Non-Blocking Google-Ads-Ready Bottom Banner */}
          <BannerAdSlot />
        </main>
      </div>
      )}

      {/* Modals */}
      <ByokApiKeyModal open={showByokModal} onClose={() => setShowByokModal(false)} />
      <div
        onClick={e => {
          const el = e.target as HTMLElement | null;
          if (el?.getAttribute('role') === 'dialog' && el?.getAttribute('aria-labelledby') === 'endlock-reward-modal-title') {
            dismissRewardModalSafe();
          }
        }}
      >
        <AdRewardModal
          open={showAdRewardModal}
          currentCredits={buildCredits}
          requiredCost={requiredRewardCost}
          rateLimitReached={rateLimitReached}
          hasPendingBuild={Boolean(pendingBuildRef.current || pendingUnstoppableBuildRef.current || hasPendingBuild)}
          onOpenApiKeys={() => {
            setRateLimitReached(false);
            setShowByokModal(true);
          }}
          onClose={dismissRewardModalSafe}
          onRewardGranted={(added, nextBalance) => {
            const pending = pendingBuildRef.current;
            const pendingUnstoppable = pendingUnstoppableBuildRef.current;
            setRateLimitReached(false);
            setError('');
            setUnstoppableError('');
            showSuccessRewardToast(added);
            if (pendingUnstoppable) {
              const storedByokUn = getStoredByokConfig();
              const cost = calculatePromptCost(unstoppablePrompt.trim() || '3D game', {
                mode: 'build',
                hasByokKey: Boolean(storedByokUn && storedByokUn.provider !== 'kilo'),
                isFollowUp: false,
              }).cost;
              if (nextBalance >= cost) {
                pendingUnstoppableBuildRef.current = false;
                setRequiredRewardCost(null);
                setHasPendingBuild(false);
                setTimeout(() => {
                  void handleRunUnstoppableRef.current?.();
                }, 0);
              } else {
                setRequiredRewardCost(cost);
              }
            } else if (pending) {
              const storedByokWs = getStoredByokConfig();
              const cost = calculatePromptCost(pending.prompt, {
                mode: 'build',
                hasByokKey: Boolean(storedByokWs && storedByokWs.provider !== 'kilo'),
                isFollowUp: Boolean(gameCode || Object.keys(virtualFiles).length > 0),
                hasAttachments: Boolean(pending.attachments?.length),
              }).cost;
              if (nextBalance >= cost) {
                pendingBuildRef.current = null;
                setRequiredRewardCost(null);
                setHasPendingBuild(false);
                setTimeout(() => {
                  void runGeneration(pending.prompt, pending.attachments);
                }, 0);
              } else {
                setRequiredRewardCost(cost);
              }
            } else {
              setRequiredRewardCost(null);
              setHasPendingBuild(false);
            }
          }}
        />
      </div>
      <SettingsModal
        open={showSettings}
        onClose={() => {
          setShowSettings(false);
        }}
        onOpenRewardModal={handleOpenRewardModal}
      />
      <PublishModal
        open={showPublish}
        onClose={() => setShowPublish(false)}
        onPublish={handlePublish}
        creationType={activeModalUsesUnstoppable ? 'game' : 'app'}
        defaultCreator={channelProfile.name}
        defaultDesc={activeModalUsesUnstoppable ? unstoppablePrompt : (lastPrompt || prompt)}
        previewCode={activeModalUsesUnstoppable ? unstoppableBundledHtml : gameCode}
        virtualFiles={activeModalUsesUnstoppable ? (unstoppableVirtualFiles ?? {}) : virtualFiles}
        projectId={activeModalUsesUnstoppable ? unstoppableProjectId : currentProjectId}
      />
      <GitHubSyncModal
        open={showGitHubModal}
        onClose={() => setShowGitHubModal(false)}
        virtualFiles={activeModalUsesUnstoppable ? (unstoppableVirtualFiles ?? {}) : virtualFiles}
        bundledHtml={activeModalUsesUnstoppable ? unstoppableBundledHtml : gameCode}
        projectTitle={activeModalUsesUnstoppable ? (unstoppablePrompt || 'endlock-game') : (lastPrompt || 'endlock-project')}
        creationType={activeModalUsesUnstoppable ? 'game' : 'app'}
      />
      <SecretsModal
        open={showSecretsModal}
        onClose={() => setShowSecretsModal(false)}
        onSecretsChanged={setSecretsCount}
      />
      <FeedbackModal
        open={showFeedbackModal}
        initialTab={feedbackInitialTab}
        onClose={() => setShowFeedbackModal(false)}
        currentPage={activeTab}
      />
      <BuildHealthModal
        open={showBuildHealthModal}
        onClose={() => setShowBuildHealthModal(false)}
        report={buildHealthReport}
        onFixAll={handleFixAllBuildIssues}
        fixSummary={buildHealthFixSummary}
      />
      {renderPuterAuthGate()}
      {renderChangePuterEmailModal()}
      <WelcomeModal
        open={showWelcome && !hasCompletedOnboarding && !showMandatoryPuterGate && isPuterAccountVerified && !resolvingSharedApp && !fullScreenPlayerApp}
        onLaunchDemo={handleLaunchDemoShowreel}
      />
      <InfoSafetyModal
        open={showInfoSafetyModal}
        onClose={() => setShowInfoSafetyModal(false)}
      />
      <StudioGuidedTour
        active={isPuterAccountVerified && !showMandatoryPuterGate && (!showWelcome || hasCompletedOnboarding) && !resolvingSharedApp && !fullScreenPlayerApp && tourOpen}
        replayNonce={tourReplayNonce}
        studioSection={studioSection}
        onSwitchSection={handleSwitchStudioSection}
        onComplete={() => setTourOpen(false)}
      />
      <OfflineIndicator />
      {rewardToast && (
        <div className="pointer-events-none fixed bottom-12 end-5 z-[70]">
          <div
            role="status"
            className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-xs font-bold text-slate-900 shadow-xl shadow-slate-900/10"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check size={13} />
            </span>
            <span>{rewardToast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
