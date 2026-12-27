import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { AlertCircle, X, RotateCcw, Play, Maximize, Minimize, Code2, Monitor, Tablet, Smartphone, Check, Undo2, Redo2, Sparkles, KeyRound, Zap, Download, Rocket, History, Info, ChevronDown, HelpCircle, ArrowRight, ArrowLeft, Flame, Square, Copy, FileCode2, SlidersHorizontal, CheckCircle2, Loader2, Clock, LogIn, LogOut, Mail, ShieldCheck, Trophy, Target, Vote, Medal, Award, Lock, Flag, Bot, Crown, Compass, Layers, Gift, Dna, Globe, RefreshCw, ListChecks, Cpu, Lightbulb, Mic, MicOff, Settings, Database, GitBranch, FolderTree } from 'lucide-react';
import { LandingPage } from '@/components/LandingPage';
import { InfoSafetyModal } from '@/components/InfoSafetyModal';
import { DashboardSidebar, type SidebarMode } from '@/components/DashboardSidebar';
import { PreviewFrame } from '@/components/PreviewFrame';
import { CodeEditor } from '@/components/CodeEditor';
import { PlanTab } from '@/components/PlanTab';
import { DataAndSchemaPanel, WorkflowsPanel, FilesExplorerPanel } from '@/components/AppArchitectTabs';
import { isShortLanguageSwitchCommand } from '@/services/universalLocaleEngine';
import {
  getTitanModeState,
  subscribeTitanMode,
  type TitanModeState,
} from '@/services/titanModeGate';
import { bundleAppFiles } from '@/services/appEngine';
import {
  MAX_OPFS_TIMELINE_SNAPSHOTS,
  ShardedHubAndVault,
  StudioWorkerPipeline,
} from '@/services/studioHyperScaleCore';
import { SocialFeed } from '@/components/SocialFeed';
import { ProjectsTab } from '@/components/ProjectsTab';
import { ChannelView } from '@/components/ChannelView';
import { PlayArcadeView } from '@/components/PlayArcadeView';
import { SettingsModal } from '@/components/SettingsModal';
import { PublishModal } from '@/components/PublishModal';
import { WelcomeModal } from '@/components/WelcomeModal';
import { AdRewardModal, BannerAdSlot } from '@/components/AdRewardModal';
import { FeedbackModal } from '@/components/FeedbackModal';
import { GitHubSyncModal } from '@/components/GitHubSyncModal';
import { SecretsModal } from '@/components/SecretsModal';
import { ShareDropdown } from '@/components/ShareDropdown';
import { BuildHealthModal } from '@/components/BuildHealthModal';
import { FounderRadarModal } from '@/components/FounderRadarModal';
import { TitanOSUnifiedShell } from '@/components/TitanOSUnifiedShell';
import { EndlockChatWorkspace } from '@/components/EndlockChatWorkspace';
import { FounderRadarPrivate } from '@/services/FounderRadarPrivate';
import { OPFSDiskVault } from '@/services/hybridNeuralBrain';
import { PrecompiledASTCache } from '@/services/appBuildSpeedSuite';
import { ENDLOCK_TOUR_STORAGE_KEY } from '@/components/GhostTourOverlay';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ReferenceSearchPill } from '@/components/ReferenceSearchPill';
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
import type { LanguageCode } from '@/i18n/translations';
import { TOUR_TRANSLATIONS } from '@/i18n/tourTranslations';
import { useProjects } from '@/hooks/useProjects';
import { useCreatorChannel } from '@/hooks/useCreatorChannel';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import {
  buildSprintPrompt,
  decomposePromptIntoSprints,
  extractProjectMapJson,
  generateCode,
  generatePlan,
  getByokProviderLabel,
  getSelectedModelTier,
  getStoredByokConfig,
  installPuterOverlayGuard,
  isComplexMultiFeaturePrompt,
  isCreditOrQuotaError,
  isGameBuildPrompt,
  isTransientRateLimitError,
  isValidRealEmail,
  mergePlanBullets,
  publishProjectToPuterHosting,
  readLocalIdbValue,
  setPuterUserActionActive,
  setSelectedModelTier,
  subscribeQuotaUpdates,
  writeLocalIdbValue,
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
  generateStoryScript,
  getLocalDateKey,
  matchReferenceVaultPreset,
  REFERENCE_VAULT_PRESETS,
  resetWaterfallCooldown,
  runUnstoppablePipeline,
  shouldOfferStoryCoWriter,
  UNSTOPPABLE_FILES,
  UNSTOPPABLE_GENRE_PRESETS,
  UNSTOPPABLE_SEVEN_ENGINES,
  UNSTOPPABLE_STAGE_DEFS,
  type FileVerificationMeta,
  type PipelineStageState,
  type QALoopReport,
  type ReferenceVaultPreset,
  type StoryScript,
  type UnstoppableFileName,
} from '@/services/unstoppableEngine';
import humanAssetsRaw from '@/data/humanAssets.json';
import {
  purgeAllStaleBuildCaches,
  THIRTY_TWO_PROJECT_FILES,
  type ThirtyTwoProjectFileName,
} from '@/services/multiWave12FileCompiler';
import { OPFSVirtualFileSystem } from '@/services/scale500kVirtualizationAndFirewall';
import { VirtualizedOpfsCodePane } from '@/components/CodeEditor';
import {
  addBuildCredits,
  calculatePromptCost,
  checkAndApplyDailyCreditReset,
  deductBuildCredits,
  formatCredits,
  getLocalDateString,
  getStoredBuildCredits,
  setStoredBuildCredits,
  subscribeBuildCreditUpdates,
  syncPuterEconomyRead,
  syncPuterEconomyWrite,
} from '@/utils/buildCredits';
import { PREVIEW_3D_IFRAME_SANDBOX, ZERO_TRUST_IFRAME_SANDBOX } from '@/utils/gameRuntimeHelpers';
import { AtomicLedgerAndChecksumGuard } from '@/utils/atomicLedger';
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
  { id: 'design', label: 'Instant local blueprint & CodeForge synthesis (<0.2s)' },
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
const MAX_VERSION_SNAPSHOTS = MAX_OPFS_TIMELINE_SNAPSHOTS;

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

let versionHistoryRev = 0;

function mergeVersionHistoryMaps(
  remote: Record<string, ProjectVersionSnapshot[]>,
  local: Record<string, ProjectVersionSnapshot[]>
): Record<string, ProjectVersionSnapshot[]> {
  const merged: Record<string, ProjectVersionSnapshot[]> = { ...remote };
  for (const [scope, list] of Object.entries(local)) {
    if (!Array.isArray(list)) continue;
    const prevList = Array.isArray(merged[scope]) ? merged[scope] : [];
    const byId = new Map<string, ProjectVersionSnapshot>();
    for (const s of prevList) {
      if (s && s.id) byId.set(s.id, s);
    }
    for (const s of list) {
      if (s && s.id) byId.set(s.id, s);
    }
    merged[scope] = Array.from(byId.values())
      .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
      .slice(-MAX_VERSION_SNAPSHOTS);
  }
  return merged;
}

function readAllVersionHistories(): Record<string, ProjectVersionSnapshot[]> {
  try {
    const res = AtomicLedgerAndChecksumGuard.read<Record<string, ProjectVersionSnapshot[]>>(
      VERSION_HISTORY_KEY
    );
    if (res.corrupted) {
      return {};
    }
    if (res.ok && res.data && typeof res.data === 'object' && !Array.isArray(res.data)) {
      versionHistoryRev = res.rev;
      return res.data;
    }
  } catch {
    // ignore corrupted storage
  }
  return {};
}

function writeAllVersionHistories(map: Record<string, ProjectVersionSnapshot[]>): void {
  // Layer 1: Mirror full 120-snapshot timelines asynchronously to OPFSDiskVault (<5ms NVMe)
  for (const [scopeKey, list] of Object.entries(map)) {
    if (Array.isArray(list)) {
      void ShardedHubAndVault.opfsVault.saveTimelineSnapshots(scopeKey, list).catch(() => {});
    }
  }
  try {
    const result = AtomicLedgerAndChecksumGuard.write<Record<string, ProjectVersionSnapshot[]>>(
      VERSION_HISTORY_KEY,
      map,
      {
        expectedRev: versionHistoryRev,
        mergeOnConflict: mergeVersionHistoryMaps,
        mirrorToPuterKv: true,
      }
    );
    versionHistoryRev = result.rev;
  } catch {
    // Trim oldest localStorage mirror entries if quota is tight; full 100+ history remains in OPFSDiskVault
    try {
      const trimmed: Record<string, ProjectVersionSnapshot[]> = {};
      for (const [k, list] of Object.entries(map)) {
        trimmed[k] = list.slice(-15);
      }
      const fallback = AtomicLedgerAndChecksumGuard.write<Record<string, ProjectVersionSnapshot[]>>(
        VERSION_HISTORY_KEY,
        trimmed,
        { mirrorToPuterKv: false }
      );
      versionHistoryRev = fallback.rev;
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

// =============================================================================
// 7-Tier Creator Rank & Progression System + 100% 11-Language Parity Dictionary
// =============================================================================

export type CreatorRankId =
  | 'rookie'
  | 'builder'
  | 'architect'
  | 'pro_creator'
  | 'master_studio'
  | 'legend'
  | 'grandmaster';

export interface CreatorRankTier {
  id: CreatorRankId;
  order: number;
  emoji: string;
  colorHex: string;
  buildsMin: number;
  playsMin: number;
  remixesMin: number;
  requiresPublishedOrAdvanced?: boolean;
  requiresTopFeatured?: boolean;
  rewardCredits: number;
  badgeClass: string;
  avatarFrameClass: string;
  isFeaturedPlacement: boolean;
}

export const CREATOR_RANK_TIERS: CreatorRankTier[] = [
  {
    id: 'rookie',
    order: 0,
    emoji: '🛡️',
    colorHex: '#94A3B8',
    buildsMin: 0,
    playsMin: 0,
    remixesMin: 0,
    rewardCredits: 0,
    badgeClass: 'border-slate-400/70 bg-slate-500/20 text-slate-200 shadow-none',
    avatarFrameClass: 'ring-1 ring-slate-400/60',
    isFeaturedPlacement: false,
  },
  {
    id: 'builder',
    order: 1,
    emoji: '🌿',
    colorHex: '#10B981',
    buildsMin: 2,
    playsMin: 0,
    remixesMin: 0,
    rewardCredits: 3,
    badgeClass: 'border-emerald-400/80 bg-emerald-500/20 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.45)]',
    avatarFrameClass: 'ring-2 ring-emerald-400/80 shadow-[0_0_10px_rgba(16,185,129,0.4)]',
    isFeaturedPlacement: false,
  },
  {
    id: 'architect',
    order: 2,
    emoji: '💠',
    colorHex: '#3B82F6',
    buildsMin: 5,
    playsMin: 0,
    remixesMin: 0,
    requiresPublishedOrAdvanced: true,
    rewardCredits: 6,
    badgeClass: 'border-blue-400/90 bg-blue-500/20 text-blue-100 ring-1 ring-inset ring-sky-200/40 shadow-[0_0_14px_rgba(59,130,246,0.5)]',
    avatarFrameClass: 'ring-2 ring-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.5)]',
    isFeaturedPlacement: false,
  },
  {
    id: 'pro_creator',
    order: 3,
    emoji: '⚡',
    colorHex: '#8B5CF6',
    buildsMin: 12,
    playsMin: 25,
    remixesMin: 0,
    rewardCredits: 10,
    badgeClass: 'border-violet-400/90 bg-violet-500/25 text-violet-100 shadow-[0_0_16px_rgba(139,92,246,0.65)]',
    avatarFrameClass: 'ring-2 ring-violet-400 shadow-[0_0_14px_rgba(139,92,246,0.6)]',
    isFeaturedPlacement: false,
  },
  {
    id: 'master_studio',
    order: 4,
    emoji: '👑',
    colorHex: '#F59E0B',
    buildsMin: 25,
    playsMin: 100,
    remixesMin: 5,
    rewardCredits: 15,
    badgeClass: 'border-yellow-300/90 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black shadow-[0_0_18px_rgba(245,158,11,0.75)]',
    avatarFrameClass: 'ring-2 ring-yellow-300 shadow-[0_0_16px_rgba(250,204,21,0.75)]',
    isFeaturedPlacement: true,
  },
  {
    id: 'legend',
    order: 5,
    emoji: '🔥',
    colorHex: '#EF4444',
    buildsMin: 50,
    playsMin: 500,
    remixesMin: 0,
    rewardCredits: 25,
    badgeClass: 'border-orange-400 bg-gradient-to-r from-red-600 via-orange-500 to-red-600 text-white font-black animate-pulse shadow-[0_0_20px_rgba(239,68,68,0.85)]',
    avatarFrameClass: 'ring-2 ring-orange-400 animate-pulse shadow-[0_0_18px_rgba(249,115,22,0.85)]',
    isFeaturedPlacement: true,
  },
  {
    id: 'grandmaster',
    order: 6,
    emoji: '💎',
    colorHex: '#06B6D4',
    buildsMin: 50,
    playsMin: 500,
    remixesMin: 0,
    requiresTopFeatured: true,
    rewardCredits: 40,
    badgeClass: 'border-cyan-200 bg-gradient-to-r from-cyan-400 via-pink-500 to-yellow-300 text-slate-950 font-black shadow-[0_0_22px_rgba(6,182,212,0.75),0_0_12px_rgba(236,72,153,0.65)]',
    avatarFrameClass: 'ring-2 ring-cyan-300 shadow-[0_0_18px_rgba(6,182,212,0.8),0_0_10px_rgba(236,72,153,0.6)]',
    isFeaturedPlacement: true,
  },
];

export interface CreatorProgressionState {
  buildsCount: number;
  totalPlays: number;
  remixesCount: number;
  isTopFeatured: boolean;
  hasPublishedOrAdvanced: boolean;
  claimedRankRewards: CreatorRankId[];
  updatedAt: number;
  signature: string;
}

const CREATOR_PROGRESSION_STORAGE_KEY = 'endlock_creator_progression_v1';
const CREATOR_PROGRESSION_KV_KEY = 'endlock_creator_progression_v1';

function defaultCreatorProgression(): CreatorProgressionState {
  return {
    buildsCount: 0,
    totalPlays: 0,
    remixesCount: 0,
    isTopFeatured: false,
    hasPublishedOrAdvanced: false,
    claimedRankRewards: ['rookie'],
    updatedAt: 0,
    signature: '',
  };
}

function readCreatorProgressionLocal(): CreatorProgressionState {
  try {
    const raw = localStorage.getItem(CREATOR_PROGRESSION_STORAGE_KEY);
    if (!raw) return defaultCreatorProgression();
    const parsed = JSON.parse(raw) as Partial<CreatorProgressionState>;
    const claimed = Array.isArray(parsed.claimedRankRewards)
      ? (Array.from(new Set(['rookie', ...parsed.claimedRankRewards])) as CreatorRankId[])
      : (['rookie'] as CreatorRankId[]);
    return {
      buildsCount: Math.max(0, Number(parsed.buildsCount) || 0),
      totalPlays: Math.max(0, Number(parsed.totalPlays) || 0),
      remixesCount: Math.max(0, Number(parsed.remixesCount) || 0),
      isTopFeatured: Boolean(parsed.isTopFeatured),
      hasPublishedOrAdvanced: Boolean(parsed.hasPublishedOrAdvanced),
      claimedRankRewards: claimed,
      updatedAt: Number(parsed.updatedAt) || 0,
      signature: typeof parsed.signature === 'string' ? parsed.signature : '',
    };
  } catch {
    return defaultCreatorProgression();
  }
}

async function signCreatorProgression(state: Omit<CreatorProgressionState, 'signature'>): Promise<string> {
  const canonical = `endlock-rank-v1|${state.buildsCount}|${state.totalPlays}|${state.remixesCount}|${state.isTopFeatured ? 1 : 0}|${state.hasPublishedOrAdvanced ? 1 : 0}|${state.claimedRankRewards.slice().sort().join(',')}`;
  try {
    const shield = (window as unknown as { ZeroTrustShield?: { hash?: (s: string) => Promise<string> | string } }).ZeroTrustShield;
    if (shield && typeof shield.hash === 'function') {
      const h = await Promise.resolve(shield.hash(canonical));
      if (h) return String(h);
    }
  } catch {
    // fallback to Web Crypto SHA-256
  }
  return computeSha256Hex(canonical);
}

async function writeCreatorProgressionSigned(
  next: Omit<CreatorProgressionState, 'signature'>,
  syncToPuter = false
): Promise<CreatorProgressionState> {
  const signature = await signCreatorProgression(next);
  const signed: CreatorProgressionState = { ...next, signature, updatedAt: Date.now() };
  const serialized = JSON.stringify(signed);
  try {
    localStorage.setItem(CREATOR_PROGRESSION_STORAGE_KEY, serialized);
  } catch {
    // ignore storage quota errors
  }
  void writeLocalIdbValue(CREATOR_PROGRESSION_STORAGE_KEY, serialized);
  if (syncToPuter) {
    try {
      const kv = (window as unknown as { puter?: { kv?: { set?: (k: string, v: string) => Promise<unknown> } } }).puter?.kv;
      if (kv && typeof kv.set === 'function') {
        await kv.set(CREATOR_PROGRESSION_KV_KEY, serialized);
      }
    } catch {
      // ignore offline Puter KV failures
    }
  }
  return signed;
}

export function evaluateCreatorRank(stats: {
  buildsCount: number;
  totalPlays: number;
  remixesCount: number;
  isTopFeatured?: boolean;
  hasPublishedOrAdvanced?: boolean;
}): {
  tier: CreatorRankTier;
  nextTier: CreatorRankTier | null;
  progressPct: number;
  buildsTarget: number;
} {
  const builds = Math.max(0, Number(stats.buildsCount) || 0);
  const plays = Math.max(0, Number(stats.totalPlays) || 0);
  const remixes = Math.max(0, Number(stats.remixesCount) || 0);
  const hasPubAdv = Boolean(stats.hasPublishedOrAdvanced);
  const topFeatured = Boolean(stats.isTopFeatured);

  let tier = CREATOR_RANK_TIERS[0];
  if (builds >= 2) tier = CREATOR_RANK_TIERS[1];
  if (builds >= 5 && hasPubAdv) tier = CREATOR_RANK_TIERS[2];
  if (builds >= 12 && plays >= 25) tier = CREATOR_RANK_TIERS[3];
  if (builds >= 25 && (plays >= 100 || remixes >= 5)) tier = CREATOR_RANK_TIERS[4];
  if (builds >= 50 && plays >= 500) tier = CREATOR_RANK_TIERS[5];
  if (topFeatured) tier = CREATOR_RANK_TIERS[6];

  const nextIdx = tier.order + 1;
  const nextTier = nextIdx < CREATOR_RANK_TIERS.length ? CREATOR_RANK_TIERS[nextIdx] : null;
  if (!nextTier) {
    return { tier, nextTier: null, progressPct: 100, buildsTarget: tier.buildsMin };
  }

  let progressPct = 0;
  if (nextTier.id === 'grandmaster') {
    progressPct = topFeatured ? 100 : Math.min(95, Math.round((plays / 1000) * 100));
  } else {
    const buildRatio = nextTier.buildsMin > 0 ? Math.min(1, builds / nextTier.buildsMin) : 1;
    const playRatio =
      nextTier.id === 'master_studio'
        ? Math.min(1, Math.max(plays / 100, remixes / 5))
        : nextTier.playsMin > 0
          ? Math.min(1, plays / nextTier.playsMin)
          : 1;
    progressPct = Math.round(((buildRatio + playRatio) / 2) * 100);
  }
  return { tier, nextTier, progressPct: Math.max(0, Math.min(100, progressPct)), buildsTarget: nextTier.buildsMin };
}

interface TourStepTranslation {
  title: string;
  sectionLabel: string;
  description: string;
  whatToDo: [string, string, string];
}

interface StudioParityBundle {
  ranks: Record<CreatorRankId, string>;
  rankUpToast: string;
  rankProgress: string;
  rankMax: string;
  featuredArcade: string;
  playAndFeelLike: string;
  storyCoWriterPrompt: string;
  storyExpandBtn: string;
  storyWriting: string;
  changePuterEmail: string;
  watchFastAd: string;
  watchFastAdShort: string;
  dailyChallengeTitle: string;
  dailyChallengeArena: string;
  verifiedBalanced: string;
  tourLabel: string;
  tourNext: string;
  tourBack: string;
  tourSkip: string;
  tourFinish: string;
  tourWhatToDo: string;
  tourSteps: Record<string, TourStepTranslation>;
}

const STUDIO_UI_PARITY_TRANSLATIONS: Record<LanguageCode, StudioParityBundle> = {
  en: {
    ranks: { rookie: 'Rookie', builder: 'Builder', architect: 'Architect', pro_creator: 'Pro Creator', master_studio: 'Master Studio', legend: 'Legend', grandmaster: 'Grandmaster' },
    rankUpToast: 'Rank Up! You reached {rank} (+{credits} Credits)',
    rankProgress: '{pct}% to {next}',
    rankMax: 'Top 1% Featured Creator',
    featuredArcade: 'Featured',
    playAndFeelLike: 'Play & Feel Like...',
    storyCoWriterPrompt: 'Want me to expand this into a full 3-Act Hollywood-style script with rival characters, plot twists, and branching dialogue?',
    storyExpandBtn: 'Expand 3-Act Script',
    storyWriting: 'Writing 3 Acts…',
    changePuterEmail: 'Change Puter Email',
    watchFastAd: 'Watch a Fast Ad (+3.0 Credits)',
    watchFastAdShort: 'Watch Ad +3.0',
    dailyChallengeTitle: 'Daily Challenge & Vote',
    dailyChallengeArena: 'Daily Challenge & Vote Arena',
    verifiedBalanced: 'Verified & Balanced',
    tourLabel: 'Tour', tourNext: 'Next', tourBack: 'Back', tourSkip: 'Skip', tourFinish: 'Finish Tour', tourWhatToDo: 'What to do here',
    tourSteps: {
      'app-builder': { title: 'App Builder & Creation Lobby', sectionLabel: '💻 App Builder', description: 'Your starting studio for websites, dashboards, shops, and 2D games — no coding needed.', whatToDo: ['Type what you want to build in plain everyday words.', 'Pick a style and features you like, then click Start Building.', 'Send follow-up edits anytime while your live preview stays open.'] },
      unstoppable: { title: 'Unstoppable Engine (Game Builder)', sectionLabel: '🔥 Unstoppable Engine', description: 'Build full 3D games with realistic lighting, smooth movement, physics, and smart AI players.', whatToDo: ['Pick a game starter preset or write your own 3D game idea.', 'Click Enhance to sharpen your idea, then press Launch Build.', 'Use Tweak Physics, Evolve Game, or AI Test to refine your game.'] },
      challenge: { title: 'Daily Challenge & Vote Arena', sectionLabel: '🏆 Challenge & Vote', description: 'A brand-new creative challenge starts automatically every midnight (12:00 AM).', whatToDo: ["Open Today's Challenge & Build and click Start Challenge.", 'Play community entries and vote for your favorites in Tab 2.', 'Check the Leaderboard in Tab 3 to claim rank rewards (+6 / +4 / +2 / +1).'] },
      credits: { title: 'Shared Credit Wallet', sectionLabel: '⚡ Shared Wallet', description: 'One shared balance powers both App Builder and Game Builder.', whatToDo: ['Small edits cost fewer credits (1–2); bigger new builds cost 3–6.', 'Everything runs automatically in the background with no setup or model picking required.', 'If your credits ever reach 0, watch a quick ad for +3 extra credits.'] },
      'ai-test': { title: 'Automatic AI Test', sectionLabel: '🤖 AI Test', description: 'Let the studio inspect your buttons, screens, game controls, and layout before you share.', whatToDo: ['Build any app or 3D game, then click AI Test above the preview.', 'Watch it check every screen, button, and canvas interaction.', 'If it spots a bug, click Auto-Fix to repair it in one step.'] },
      export: { title: 'Save, Share & Export', sectionLabel: '🚀 Export & Share', description: 'Your work is safely auto-saved as you create. Share or download whenever you are ready.', whatToDo: ['Copy a safe live play link or push your code to GitHub.', 'Download a ZIP copy to keep or host anywhere you like.', 'Click Publish to showcase your project in the community arena.'] },
    },
  },
  ar: {
    ranks: { rookie: 'مبتدئ', builder: 'صانع', architect: 'مهندس', pro_creator: 'محترف', master_studio: 'أستاذ الاستوديو', legend: 'أسطورة', grandmaster: 'أسطورة المنصة' },
    rankUpToast: 'ترقية! وصلت إلى رتبة {rank} (+{credits} رصيد)',
    rankProgress: '{pct}% نحو {next}',
    rankMax: 'ضمن أفضل 1% من المبدعين المميزين',
    featuredArcade: 'مميز',
    playAndFeelLike: 'العب واشعر وكأنك...',
    storyCoWriterPrompt: 'هل تريد توسيع الفكرة إلى سيناريو هوليوودي كامل من 3 فصول مع منافسين ومنعطفات وحوار متفرع؟',
    storyExpandBtn: 'توسيع سيناريو 3 فصول',
    storyWriting: 'جاري كتابة 3 فصول…',
    changePuterEmail: 'تغيير بريد Puter',
    watchFastAd: 'شاهد إعلانًا سريعًا (+3.0 رصيد)',
    watchFastAdShort: 'إعلان +3.0',
    dailyChallengeTitle: 'التحدي اليومي والتصويت',
    dailyChallengeArena: 'ساحة التحدي اليومي والتصويت',
    verifiedBalanced: 'تم التحقق والتوازن',
    tourLabel: 'الجولة', tourNext: 'التالي', tourBack: 'السابق', tourSkip: 'تخطي', tourFinish: 'إنهاء الجولة', tourWhatToDo: 'ماذا تفعل هنا',
    tourSteps: {
      'app-builder': { title: 'منشئ التطبيقات', sectionLabel: '💻 منشئ التطبيقات', description: 'الاستوديو الأساسي للمواقع ولوحات التحكم والمتاجر وألعاب 2D بدون برمجة.', whatToDo: ['اكتب ما تريد بناءه بكلمات بسيطة.', 'اختر التصميم والميزات ثم اضغط ابدأ البناء.', 'أرسل تعديلات فورية بينما المعاينة مفتوحة.'] },
      unstoppable: { title: 'المحرك الذي لا يُقهر (ألعاب 3D)', sectionLabel: '🔥 المحرك الذي لا يُقهر', description: 'ابنِ ألعاب 3D كاملة بإضاءة واقعية وحركة سلسة وفيزياء وذكاء اصطناعي.', whatToDo: ['اختر قالبًا جاهزًا أو اكتب فكرة لعبتك.', 'اضغط تحسين ثم إطلاق البناء.', 'استخدم تعديل الفيزياء أو اختبار AI لتطوير اللعبة.'] },
      challenge: { title: 'التحدي اليومي والتصويت', sectionLabel: '🏆 التحدي والتصويت', description: 'تحدٍ إبداعي جديد يبدأ يوميًا عند منتصف الليل.', whatToDo: ['افتح تحدي اليوم واضغط ابدأ التحدي.', 'العب مشاركات المجتمع وصوّت للمفضلة.', 'تابع لوحة المتصدرين لاستلام المكافآت (+6/+4/+2/+1).'] },
      credits: { title: 'محفظة الرصيد الموحدة', sectionLabel: '⚡ المحفظة الموحدة', description: 'رصيد واحد مشترك لمنشئ التطبيقات ومحرك الألعاب.', whatToDo: ['التعديلات الصغيرة تكلف 1–2 والمشاريع الجديدة 3–6.', 'حساب Puter.js يوفر وصول AI مستمرًا.', 'عند وصول الرصيد إلى 0 شاهد إعلانًا سريعًا للحصول على +3 رصيد.'] },
      'ai-test': { title: 'اختبار AI التلقائي', sectionLabel: '🤖 اختبار AI', description: 'يفحص الأزرار والشاشات وتحكم اللعبة والتصميم قبل المشاركة.', whatToDo: ['ابنِ أي تطبيق أو لعبة ثم اضغط اختبار AI.', 'شاهد فحص كل شاشة وزر وتفاعل.', 'عند وجود خطأ اضغط إصلاح تلقائي في خطوة واحدة.'] },
      export: { title: 'الحفظ والمشاركة والتصدير', sectionLabel: '🚀 التصدير والمشاركة', description: 'يتم حفظ عملك تلقائيًا بأمان. شاركه أو نزّله في أي وقت.', whatToDo: ['انسخ رابط لعب آمن أو ارفع الكود إلى GitHub.', 'نزّل نسخة ZIP للاستضافة أينما شئت.', 'اضغط نشر لعرض مشروعك في ساحة المجتمع.'] },
    },
  },
  es: {
    ranks: { rookie: 'Novato', builder: 'Constructor', architect: 'Arquitecto', pro_creator: 'Creador Pro', master_studio: 'Estudio Maestro', legend: 'Leyenda', grandmaster: 'Gran Maestro' },
    rankUpToast: '¡Subiste de rango! Alcanzaste {rank} (+{credits} Créditos)',
    rankProgress: '{pct}% hacia {next}',
    rankMax: 'Top 1% Creadores Destacados',
    featuredArcade: 'Destacado',
    playAndFeelLike: 'Juega y Siéntete Como...',
    storyCoWriterPrompt: '¿Quieres expandir esto en un guion completo de 3 actos estilo Hollywood con rivales, giros y diálogos ramificados?',
    storyExpandBtn: 'Expandir Guion de 3 Actos',
    storyWriting: 'Escribiendo 3 Actos…',
    changePuterEmail: 'Cambiar Correo de Puter',
    watchFastAd: 'Ver Anuncio Rápido (+3.0 Créditos)',
    watchFastAdShort: 'Ver Anuncio +3.0',
    dailyChallengeTitle: 'Desafío Diario y Votación',
    dailyChallengeArena: 'Arena de Desafío Diario y Votación',
    verifiedBalanced: 'Verificado y Equilibrado',
    tourLabel: 'Tour', tourNext: 'Siguiente', tourBack: 'Atrás', tourSkip: 'Omitir', tourFinish: 'Finalizar Tour', tourWhatToDo: 'Qué hacer aquí',
    tourSteps: {
      'app-builder': { title: 'Constructor de Apps', sectionLabel: '💻 App Builder', description: 'Tu estudio para webs, paneles, tiendas y juegos 2D sin programar.', whatToDo: ['Describe lo que quieres crear con tus propias palabras.', 'Elige un estilo y haz clic en Empezar a Construir.', 'Envía cambios en vivo mientras la vista previa sigue abierta.'] },
      unstoppable: { title: 'Motor Imparable (Juegos 3D)', sectionLabel: '🔥 Motor Imparable', description: 'Crea juegos 3D completos con física, iluminación realista e IA.', whatToDo: ['Elige una plantilla o escribe tu idea 3D.', 'Pulsa Mejorar y luego Lanzar Build.', 'Refina con Ajustar Física, Evolucionar o Test IA.'] },
      challenge: { title: 'Desafío Diario y Votación', sectionLabel: '🏆 Desafío y Votos', description: 'Un nuevo desafío creativo comienza cada medianoche.', whatToDo: ['Abre el desafío de hoy y empieza.', 'Juega y vota por tus favoritos en la comunidad.', 'Reclama recompensas en la clasificación (+6/+4/+2/+1).'] },
      credits: { title: 'Billetera Compartida', sectionLabel: '⚡ Billetera', description: 'Un único saldo compartido para ambos constructores.', whatToDo: ['Cambios pequeños cuestan 1–2; builds nuevos 3–6.', 'Tu cuenta Puter.js mantiene el acceso IA activo.', 'Si llegas a 0, mira un anuncio rápido para +3 créditos.'] },
      'ai-test': { title: 'Test IA Automático', sectionLabel: '🤖 Test IA', description: 'Inspecciona botones, pantallas, controles y diseño antes de compartir.', whatToDo: ['Crea una app o juego y pulsa Test IA.', 'Observa la revisión automática de cada interacción.', 'Usa Auto-Corregir si aparece algún problema.'] },
      export: { title: 'Guardar, Compartir y Exportar', sectionLabel: '🚀 Exportar', description: 'Tu trabajo se guarda automáticamente. Comparte o descarga cuando quieras.', whatToDo: ['Copia un enlace en vivo o súbelo a GitHub.', 'Descarga un ZIP para alojar donde prefieras.', 'Pulsa Publicar para aparecer en la comunidad.'] },
    },
  },
  fr: {
    ranks: { rookie: 'Recrue', builder: 'Bâtisseur', architect: 'Architecte', pro_creator: 'Créateur Pro', master_studio: 'Studio Maître', legend: 'Légende', grandmaster: 'Grand Maître' },
    rankUpToast: 'Promotion ! Rang {rank} atteint (+{credits} Crédits)',
    rankProgress: '{pct}% vers {next}',
    rankMax: 'Top 1% Créateurs Vedettes',
    featuredArcade: 'En vedette',
    playAndFeelLike: 'Jouez & Ressentez Comme...',
    storyCoWriterPrompt: 'Voulez-vous développer ceci en scénario hollywoodien en 3 actes avec rivaux, rebondissements et dialogues ?',
    storyExpandBtn: 'Écrire le Scénario 3 Actes',
    storyWriting: 'Écriture des 3 Actes…',
    changePuterEmail: 'Changer l’Email Puter',
    watchFastAd: 'Voir une Pub Rapide (+3.0 Crédits)',
    watchFastAdShort: 'Pub +3.0',
    dailyChallengeTitle: 'Défi Quotidien & Vote',
    dailyChallengeArena: 'Arène Défi Quotidien & Vote',
    verifiedBalanced: 'Vérifié et Équilibré',
    tourLabel: 'Visite', tourNext: 'Suivant', tourBack: 'Retour', tourSkip: 'Passer', tourFinish: 'Terminer', tourWhatToDo: 'À faire ici',
    tourSteps: {
      'app-builder': { title: 'Créateur d’Apps', sectionLabel: '💻 App Builder', description: 'Votre studio pour sites, tableaux de bord, boutiques et jeux 2D sans code.', whatToDo: ['Décrivez votre projet en mots simples.', 'Choisissez un style et lancez la création.', 'Modifiez en direct dans l’aperçu.'] },
      unstoppable: { title: 'Moteur Inarrêtable (Jeux 3D)', sectionLabel: '🔥 Moteur Inarrêtable', description: 'Créez des jeux 3D complets avec éclairage réaliste, physique et IA.', whatToDo: ['Choisissez un modèle ou écrivez votre idée.', 'Cliquez sur Améliorer puis Lancer.', 'Utilisez Test IA et Physique pour peaufiner.'] },
      challenge: { title: 'Défi Quotidien & Vote', sectionLabel: '🏆 Défi & Vote', description: 'Un nouveau défi créatif démarre chaque minuit.', whatToDo: ['Lancez le défi du jour.', 'Jouez et votez pour les créations de la communauté.', 'Réclamez vos récompenses au classement (+6/+4/+2/+1).'] },
      credits: { title: 'Portefeuille Partagé', sectionLabel: '⚡ Portefeuille', description: 'Un seul solde pour App Builder et le moteur 3D.', whatToDo: ['Petits changements : 1–2 crédits ; nouveaux builds : 3–6.', 'Votre compte Puter.js assure l’accès IA.', 'À 0 crédit, regardez une pub rapide pour +3 crédits.'] },
      'ai-test': { title: 'Test IA Automatique', sectionLabel: '🤖 Test IA', description: 'Vérifie boutons, écrans, contrôles et mise en page avant le partage.', whatToDo: ['Créez un projet puis cliquez sur Test IA.', 'Suivez l’inspection automatique.', 'Corrigez en un clic avec Auto-Fix.'] },
      export: { title: 'Sauvegarder & Exporter', sectionLabel: '🚀 Exporter', description: 'Sauvegarde automatique continue. Partagez à tout moment.', whatToDo: ['Copiez un lien live ou poussez vers GitHub.', 'Téléchargez le ZIP.', 'Publiez dans l’arène communautaire.'] },
    },
  },
  it: {
    ranks: { rookie: 'Principiante', builder: 'Costruttore', architect: 'Architetto', pro_creator: 'Creatore Pro', master_studio: 'Studio Maestro', legend: 'Leggenda', grandmaster: 'Gran Maestro' },
    rankUpToast: 'Salito di grado! Hai raggiunto {rank} (+{credits} Crediti)',
    rankProgress: '{pct}% verso {next}',
    rankMax: 'Top 1% Creatori in Evidenza',
    featuredArcade: 'In evidenza',
    playAndFeelLike: 'Gioca e Sentiti Come...',
    storyCoWriterPrompt: 'Vuoi espandere questa idea in una sceneggiatura in 3 atti stile Hollywood con rivali, colpi di scena e dialoghi?',
    storyExpandBtn: 'Espandi Script 3 Atti',
    storyWriting: 'Scrittura 3 Atti…',
    changePuterEmail: 'Cambia Email Puter',
    watchFastAd: 'Guarda un Annuncio Veloce (+3.0 Crediti)',
    watchFastAdShort: 'Annuncio +3.0',
    dailyChallengeTitle: 'Sfida Giornaliera e Voto',
    dailyChallengeArena: 'Arena Sfida Giornaliera e Voto',
    verifiedBalanced: 'Verificato e Bilanciato',
    tourLabel: 'Tour', tourNext: 'Avanti', tourBack: 'Indietro', tourSkip: 'Salta', tourFinish: 'Fine Tour', tourWhatToDo: 'Cosa fare qui',
    tourSteps: {
      'app-builder': { title: 'Costruttore di App', sectionLabel: '💻 App Builder', description: 'Il tuo studio per siti, dashboard, negozi e giochi 2D senza codice.', whatToDo: ['Descrivi cosa vuoi creare con parole semplici.', 'Scegli lo stile e avvia la creazione.', 'Invia modifiche live con anteprima attiva.'] },
      unstoppable: { title: 'Motore Inarrestabile (3D)', sectionLabel: '🔥 Motore 3D', description: 'Crea giochi 3D completi con fisica, luci realistiche e IA.', whatToDo: ['Scegli un preset o scrivi la tua idea 3D.', 'Clicca Migliora e poi Avvia Build.', 'Affina con Fisica, Evolvi o Test IA.'] },
      challenge: { title: 'Sfida Giornaliera e Voto', sectionLabel: '🏆 Sfida e Voto', description: 'Una nuova sfida creativa inizia ogni mezzanotte.', whatToDo: ['Apri la sfida di oggi e inizia.', 'Gioca e vota i progetti della community.', 'Riscuoti i premi in classifica (+6/+4/+2/+1).'] },
      credits: { title: 'Portafoglio Condiviso', sectionLabel: '⚡ Portafoglio', description: 'Un unico saldo per entrambi gli editor.', whatToDo: ['Modifiche rapide: 1–2; nuovi progetti: 3–6.', 'Puter.js mantiene attivo l’accesso IA.', 'A 0 crediti guarda un annuncio per +3 crediti.'] },
      'ai-test': { title: 'Test IA Automatico', sectionLabel: '🤖 Test IA', description: 'Controlla pulsanti, schermate, comandi e layout.', whatToDo: ['Crea un progetto e premi Test IA.', 'Segui la verifica automatica.', 'Correggi eventuali bug con Auto-Fix.'] },
      export: { title: 'Salva, Condividi ed Esporta', sectionLabel: '🚀 Esporta', description: 'Salvataggio automatico continuo e condivisione sicura.', whatToDo: ['Copia un link live o invia a GitHub.', 'Scarica uno ZIP.', 'Pubblica nella community.'] },
    },
  },
  ru: {
    ranks: { rookie: 'Новичок', builder: 'Строитель', architect: 'Архитектор', pro_creator: 'Про-Автор', master_studio: 'Мастер Студии', legend: 'Легенда', grandmaster: 'Грандмастер' },
    rankUpToast: 'Повышение! Достигнут ранг {rank} (+{credits} кредитов)',
    rankProgress: '{pct}% до {next}',
    rankMax: 'Топ-1% Избранных Авторов',
    featuredArcade: 'Рекомендуемое',
    playAndFeelLike: 'Играй в стиле...',
    storyCoWriterPrompt: 'Расширить идею в полноценный 3-актный голливудский сценарий с соперниками, поворотами и ветвящимися диалогами?',
    storyExpandBtn: 'Создать сценарий (3 акта)',
    storyWriting: 'Пишем 3 акта…',
    changePuterEmail: 'Сменить Email Puter',
    watchFastAd: 'Смотреть рекламу (+3.0 кредита)',
    watchFastAdShort: 'Реклама +3.0',
    dailyChallengeTitle: 'Ежедневный челлендж и голосование',
    dailyChallengeArena: 'Арена челленджа и голосования',
    verifiedBalanced: 'Проверено и Сбалансировано',
    tourLabel: 'Тур', tourNext: 'Далее', tourBack: 'Назад', tourSkip: 'Пропустить', tourFinish: 'Завершить', tourWhatToDo: 'Что здесь делать',
    tourSteps: {
      'app-builder': { title: 'Конструктор приложений', sectionLabel: '💻 App Builder', description: 'Студия для сайтов, дашбордов, магазинов и 2D-игр без кода.', whatToDo: ['Опишите идею обычными словами.', 'Выберите стиль и нажмите Начать.', 'Вносите правки в реальном времени.'] },
      unstoppable: { title: 'Неудержимый движок (3D)', sectionLabel: '🔥 Движок 3D', description: 'Создавайте 3D-игры с реалистичным светом, физикой и ИИ.', whatToDo: ['Выберите пресет или опишите свою 3D-игру.', 'Нажмите Улучшить, затем Запустить.', 'Дорабатывайте через Физику и ИИ-Тест.'] },
      challenge: { title: 'Челлендж и голосование', sectionLabel: '🏆 Челлендж', description: 'Новый творческий челлендж стартует каждый день в полночь.', whatToDo: ['Откройте задание дня и начните.', 'Играйте и голосуйте за работы сообщества.', 'Забирайте награды рейтинга (+6/+4/+2/+1).'] },
      credits: { title: 'Общий кошелек кредитов', sectionLabel: '⚡ Кошелек', description: 'Единый баланс для конструктора приложений и 3D-движка.', whatToDo: ['Мелкие правки: 1–2; новые проекты: 3–6.', 'Аккаунт Puter.js поддерживает доступ к ИИ.', 'При 0 кредитов посмотрите рекламу за +3 кредита.'] },
      'ai-test': { title: 'Автоматический ИИ-Тест', sectionLabel: '🤖 ИИ-Тест', description: 'Проверяет кнопки, экраны, управление и верстку перед публикацией.', whatToDo: ['Создайте проект и нажмите ИИ-Тест.', 'Дождитесь проверки всех взаимодействий.', 'Исправьте ошибки в один клик.'] },
      export: { title: 'Сохранение и экспорт', sectionLabel: '🚀 Экспорт', description: 'Автосохранение работает постоянно. Делитесь в любой момент.', whatToDo: ['Скопируйте ссылку или отправьте в GitHub.', 'Скачайте ZIP-архив.', 'Опубликуйте проект в сообществе.'] },
    },
  },
  'pt-BR': {
    ranks: { rookie: 'Iniciante', builder: 'Construtor', architect: 'Arquiteto', pro_creator: 'Criador Pro', master_studio: 'Estúdio Mestre', legend: 'Lenda', grandmaster: 'Grão-Mestre' },
    rankUpToast: 'Subiu de rank! Você alcançou {rank} (+{credits} Créditos)',
    rankProgress: '{pct}% para {next}',
    rankMax: 'Top 1% Criadores em Destaque',
    featuredArcade: 'Destaque',
    playAndFeelLike: 'Jogue e Sinta Como...',
    storyCoWriterPrompt: 'Quer expandir isso para um roteiro completo em 3 atos estilo Hollywood com rivais, reviravoltas e diálogos?',
    storyExpandBtn: 'Expandir Roteiro (3 Atos)',
    storyWriting: 'Escrevendo 3 Atos…',
    changePuterEmail: 'Alterar E-mail Puter',
    watchFastAd: 'Ver Anúncio Rápido (+3.0 Créditos)',
    watchFastAdShort: 'Anúncio +3.0',
    dailyChallengeTitle: 'Desafio Diário e Votação',
    dailyChallengeArena: 'Arena de Desafio Diário e Votação',
    verifiedBalanced: 'Verificado e Balanceado',
    tourLabel: 'Tour', tourNext: 'Próximo', tourBack: 'Voltar', tourSkip: 'Pular', tourFinish: 'Concluir', tourWhatToDo: 'O que fazer aqui',
    tourSteps: {
      'app-builder': { title: 'Construtor de Apps', sectionLabel: '💻 App Builder', description: 'Seu estúdio para sites, painéis, lojas e jogos 2D sem código.', whatToDo: ['Descreva o que deseja criar.', 'Escolha o estilo e clique em Começar.', 'Envie edições com prévia ao vivo.'] },
      unstoppable: { title: 'Motor Imparável (3D)', sectionLabel: '🔥 Motor 3D', description: 'Crie jogos 3D com iluminação realista, física e IA.', whatToDo: ['Escolha um modelo ou escreva sua ideia.', 'Clique em Melhorar e depois Lançar.', 'Refine com Física e Teste IA.'] },
      challenge: { title: 'Desafio Diário e Votação', sectionLabel: '🏆 Desafio', description: 'Um novo desafio criativo começa toda meia-noite.', whatToDo: ['Inicie o desafio de hoje.', 'Jogue e vote nas criações da comunidade.', 'Resgate prêmios no ranking (+6/+4/+2/+1).'] },
      credits: { title: 'Carteira Compartilhada', sectionLabel: '⚡ Carteira', description: 'Um saldo único para os dois construtores.', whatToDo: ['Ajustes pequenos: 1–2; novos builds: 3–6.', 'Sua conta Puter.js mantém a IA ativa.', 'Com 0 créditos, veja um anúncio para +3.'] },
      'ai-test': { title: 'Teste IA Automático', sectionLabel: '🤖 Teste IA', description: 'Inspeciona botões, telas, controles e layout.', whatToDo: ['Crie algo e clique em Teste IA.', 'Acompanhe a checagem automática.', 'Corrija erros com Auto-Fix.'] },
      export: { title: 'Salvar e Exportar', sectionLabel: '🚀 Exportar', description: 'Auto-save contínuo e compartilhamento rápido.', whatToDo: ['Copie o link ao vivo ou envie ao GitHub.', 'Baixe o ZIP.', 'Publique na arena da comunidade.'] },
    },
  },
  ja: {
    ranks: { rookie: 'ルーキー', builder: 'ビルダー', architect: 'アーキテクト', pro_creator: 'プロクリエイター', master_studio: 'マスタースタジオ', legend: 'レジェンド', grandmaster: 'グランドマスター' },
    rankUpToast: 'ランクアップ！{rank} に到達 (+{credits} クレジット)',
    rankProgress: '{next} まで {pct}%',
    rankMax: 'トップ1% 注目クリエイター',
    featuredArcade: '注目',
    playAndFeelLike: 'プレイ感覚を選択...',
    storyCoWriterPrompt: 'ライバル、どんでん返し、分岐セリフ付きの本格的な3幕脚本に拡張しますか？',
    storyExpandBtn: '3幕脚本を作成',
    storyWriting: '3幕を執筆中…',
    changePuterEmail: 'Puter メールを変更',
    watchFastAd: '短い広告を見る (+3.0 クレジット)',
    watchFastAdShort: '広告 +3.0',
    dailyChallengeTitle: 'デイリーチャレンジ & 投票',
    dailyChallengeArena: 'デイリーチャレンジ & 投票アリーナ',
    verifiedBalanced: '検証済み・バランス調整済',
    tourLabel: 'ツアー', tourNext: '次へ', tourBack: '戻る', tourSkip: 'スキップ', tourFinish: '完了', tourWhatToDo: 'ここでできること',
    tourSteps: {
      'app-builder': { title: 'アプリビルダー', sectionLabel: '💻 アプリビルダー', description: 'Webサイト、ダッシュボード、ショップ、2Dゲームをノーコードで作成。', whatToDo: ['作りたいものを普段の言葉で入力。', 'スタイルを選んで作成開始。', 'ライブプレビューを見ながら修正を送信。'] },
      unstoppable: { title: 'アンストッパブルエンジン (3D)', sectionLabel: '🔥 3Dエンジン', description: 'リアルなライティング、物理演算、AIを備えた3Dゲームを作成。', whatToDo: ['プリセットを選ぶか3Dのアイデアを入力。', '強化を押してからビルド開始。', '物理調整やAIテストで仕上げ。'] },
      challenge: { title: 'デイリーチャレンジ & 投票', sectionLabel: '🏆 チャレンジ', description: '毎日0時に新しいクリエイティブチャレンジが開始されます。', whatToDo: ['今日のチャレンジを開始。', 'コミュニティ作品を遊んで投票。', 'ランキング報酬 (+6/+4/+2/+1) を獲得。'] },
      credits: { title: '共通クレジットウォレット', sectionLabel: '⚡ ウォレット', description: 'アプリビルダーと3Dエンジンで共有される残高です。', whatToDo: ['小さな修正は1–2、新規作成は3–6消費。', 'Puter.jsアカウントでAIアクセスを維持。', '0になったら短い広告で+3獲得。'] },
      'ai-test': { title: '自動AIテスト', sectionLabel: '🤖 AIテスト', description: '共有前にボタン、画面、操作性、レイアウトを自動点検します。', whatToDo: ['作成後にAIテストをクリック。', '各画面と操作の検査を確認。', '不具合があればワンクリックで自動修正。'] },
      export: { title: '保存・共有・エクスポート', sectionLabel: '🚀 エクスポート', description: '作業は常に自動保存されます。いつでも共有・ダウンロード可能。', whatToDo: ['共有リンクをコピーするかGitHubへ送信。', 'ZIPをダウンロードして保管。', '公開ボタンでコミュニティに投稿。'] },
    },
  },
  zh: {
    ranks: { rookie: '新手', builder: '建造者', architect: '架构师', pro_creator: '专业创作者', master_studio: '大师工作室', legend: '传奇', grandmaster: '宗师' },
    rankUpToast: '段位晋升！达成 {rank} (+{credits} 积分)',
    rankProgress: '距离 {next} 还差 ({pct}%)',
    rankMax: '前 1% 精选创作者',
    featuredArcade: '精选',
    playAndFeelLike: '体验类似手感...',
    storyCoWriterPrompt: '是否将此创意扩展为包含对手角色、剧情反转和分支对话的好莱坞式三幕剧本？',
    storyExpandBtn: '扩展三幕剧本',
    storyWriting: '正在撰写三幕…',
    changePuterEmail: '更改 Puter 邮箱',
    watchFastAd: '观看快速广告 (+3.0 积分)',
    watchFastAdShort: '看广告 +3.0',
    dailyChallengeTitle: '每日挑战与投票',
    dailyChallengeArena: '每日挑战与投票竞技场',
    verifiedBalanced: '已验证且已平衡',
    tourLabel: '导览', tourNext: '下一步', tourBack: '上一步', tourSkip: '跳过', tourFinish: '完成导览', tourWhatToDo: '这里可以做什么',
    tourSteps: {
      'app-builder': { title: '应用构建器', sectionLabel: '💻 应用构建器', description: '无需编码即可创建网站、仪表盘、商店和 2D 游戏。', whatToDo: ['用日常语言描述你想做的项目。', '选择风格并点击开始构建。', '实时预览同时随时发送修改。'] },
      unstoppable: { title: '势不可挡引擎 (3D)', sectionLabel: '🔥 3D 引擎', description: '打造具有逼真光影、物理与智能 AI 的完整 3D 游戏。', whatToDo: ['选择预设或输入你的 3D 创意。', '点击优化后启动构建。', '使用物理调优或 AI 测试完善游戏。'] },
      challenge: { title: '每日挑战与投票', sectionLabel: '🏆 挑战与投票', description: '每天午夜自动开启全新创意挑战。', whatToDo: ['打开今日挑战并开始构建。', '试玩社区作品并为喜欢的投票。', '在排行榜领取奖励 (+6/+4/+2/+1)。'] },
      credits: { title: '共享积分钱包', sectionLabel: '⚡ 共享钱包', description: '应用构建器与 3D 引擎共用同一余额。', whatToDo: ['小修改消耗 1–2，新建项目消耗 3–6。', 'Puter.js 账号保持 AI 持续可用。', '积分归零时看个短广告即可 +3。'] },
      'ai-test': { title: '自动 AI 测试', sectionLabel: '🤖 AI 测试', description: '在分享前自动检查按钮、页面、操作与布局。', whatToDo: ['构建完成后点击 AI 测试。', '查看各项交互自动检测结果。', '发现问题时一键自动修复。'] },
      export: { title: '保存、分享与导出', sectionLabel: '🚀 导出与分享', description: '作品自动安全保存，随时可分享或下载。', whatToDo: ['复制实时链接或推送至 GitHub。', '下载 ZIP 压缩包自由部署。', '点击发布展示到社区竞技场。'] },
    },
  },
  de: {
    ranks: { rookie: 'Neuling', builder: 'Erbauer', architect: 'Architekt', pro_creator: 'Profi-Creator', master_studio: 'Meister-Studio', legend: 'Legende', grandmaster: 'Großmeister' },
    rankUpToast: 'Rangaufstieg! Du hast {rank} erreicht (+{credits} Credits)',
    rankProgress: '{pct}% bis {next}',
    rankMax: 'Top 1% Featured Creator',
    featuredArcade: 'Featured',
    playAndFeelLike: 'Spielen wie...',
    storyCoWriterPrompt: 'Soll dies zu einem vollständigen 3-Akt-Hollywood-Skript mit Rivalen, Wendungen und verzweigten Dialogen ausgebaut werden?',
    storyExpandBtn: '3-Akt-Skript erweitern',
    storyWriting: 'Schreibe 3 Akte…',
    changePuterEmail: 'Puter-E-Mail ändern',
    watchFastAd: 'Kurze Werbung ansehen (+3.0 Credits)',
    watchFastAdShort: 'Werbung +3.0',
    dailyChallengeTitle: 'Tägliche Challenge & Voting',
    dailyChallengeArena: 'Tägliche Challenge & Voting-Arena',
    verifiedBalanced: 'Geprüft & Ausbalanciert',
    tourLabel: 'Tour', tourNext: 'Weiter', tourBack: 'Zurück', tourSkip: 'Überspringen', tourFinish: 'Fertig', tourWhatToDo: 'Was du hier tun kannst',
    tourSteps: {
      'app-builder': { title: 'App-Builder', sectionLabel: '💻 App-Builder', description: 'Dein Studio für Websites, Dashboards, Shops und 2D-Spiele ohne Code.', whatToDo: ['Beschreibe deine Idee in einfachen Worten.', 'Wähle einen Stil und starte den Build.', 'Sende Live-Änderungen bei offener Vorschau.'] },
      unstoppable: { title: 'Unstoppable Engine (3D)', sectionLabel: '🔥 3D-Engine', description: 'Erstelle komplette 3D-Spiele mit Licht, Physik und smarter KI.', whatToDo: ['Wähle ein Preset oder beschreibe dein 3D-Spiel.', 'Klicke Verbessern und starte den Build.', 'Verfeinere mit Physik-Feintuning oder KI-Test.'] },
      challenge: { title: 'Tägliche Challenge & Voting', sectionLabel: '🏆 Challenge', description: 'Jede Nacht um 0:00 Uhr startet eine neue kreative Aufgabe.', whatToDo: ['Starte die heutige Challenge.', 'Spiele und stimme für Community-Einträge.', 'Sichere dir Belohnungen (+6/+4/+2/+1).'] },
      credits: { title: 'Gemeinsame Credit-Wallet', sectionLabel: '⚡ Wallet', description: 'Ein gemeinsames Guthaben für beide Builder.', whatToDo: ['Kleine Änderungen: 1–2; neue Builds: 3–6.', 'Puter.js hält den KI-Zugang aktiv.', 'Bei 0 Credits bringt eine kurze Werbung +3.'] },
      'ai-test': { title: 'Automatischer KI-Test', sectionLabel: '🤖 KI-Test', description: 'Prüft Buttons, Screens, Steuerung und Layout vor dem Teilen.', whatToDo: ['Erstelle ein Projekt und starte den KI-Test.', 'Verfolge die automatische Prüfung.', 'Behebe Fehler per Auto-Fix.'] },
      export: { title: 'Speichern & Exportieren', sectionLabel: '🚀 Export', description: 'Automatisch gesichert. Jederzeit teilen oder herunterladen.', whatToDo: ['Live-Link kopieren oder nach GitHub pushen.', 'ZIP herunterladen.', 'In der Community veröffentlichen.'] },
    },
  },
  nl: {
    ranks: { rookie: 'Rookie', builder: 'Bouwer', architect: 'Architect', pro_creator: 'Pro Creator', master_studio: 'Master Studio', legend: 'Legende', grandmaster: 'Grootmeester' },
    rankUpToast: 'Rang omhoog! Je bereikte {rank} (+{credits} Credits)',
    rankProgress: '{pct}% naar {next}',
    rankMax: 'Top 1% Uitgelichte Creator',
    featuredArcade: 'Uitgelicht',
    playAndFeelLike: 'Speel & Voel Als...',
    storyCoWriterPrompt: 'Wil je dit uitbreiden tot een volledig 3-akten Hollywood-script met rivalen, twists en vertakkende dialogen?',
    storyExpandBtn: '3-Akten Script uitbreiden',
    storyWriting: '3 Akten schrijven…',
    changePuterEmail: 'Puter-e-mail wijzigen',
    watchFastAd: 'Korte advertentie bekijken (+3.0 Credits)',
    watchFastAdShort: 'Advertentie +3.0',
    dailyChallengeTitle: 'Dagelijkse Uitdaging & Stemmen',
    dailyChallengeArena: 'Dagelijkse Uitdaging & Stemarena',
    verifiedBalanced: 'Geverifieerd & Gebalanceerd',
    tourLabel: 'Tour', tourNext: 'Volgende', tourBack: 'Terug', tourSkip: 'Overslaan', tourFinish: 'Voltooien', tourWhatToDo: 'Wat je hier kunt doen',
    tourSteps: {
      'app-builder': { title: 'App Builder', sectionLabel: '💻 App Builder', description: 'Jouw studio voor websites, dashboards, winkels en 2D-games zonder code.', whatToDo: ['Beschrijf wat je wilt bouwen in gewone taal.', 'Kies een stijl en klik op Starten.', 'Stuur live aanpassingen terwijl de preview open blijft.'] },
      unstoppable: { title: 'Unstoppable Engine (3D)', sectionLabel: '🔥 3D Engine', description: 'Bouw complete 3D-games met realistisch licht, fysica en slimme AI.', whatToDo: ['Kies een preset of schrijf je 3D-idee.', 'Klik Verbeteren en start de build.', 'Verfijn met Fysica of AI-test.'] },
      challenge: { title: 'Dagelijkse Uitdaging & Stemmen', sectionLabel: '🏆 Uitdaging', description: 'Elke nacht om 00:00 uur start een nieuwe uitdaging.', whatToDo: ['Open de uitdaging van vandaag.', 'Speel en stem op community-inzendingen.', 'Claim rangbeloningen (+6/+4/+2/+1).'] },
      credits: { title: 'Gedeelde Credit Wallet', sectionLabel: '⚡ Wallet', description: 'Eén gedeeld saldo voor beide bouwers.', whatToDo: ['Kleine edits: 1–2; nieuwe builds: 3–6.', 'Puter.js houdt AI-toegang actief.', 'Bij 0 credits levert een korte advertentie +3 op.'] },
      'ai-test': { title: 'Automatische AI-test', sectionLabel: '🤖 AI-test', description: 'Controleert knoppen, schermen, besturing en lay-out.', whatToDo: ['Bouw iets en klik op AI-test.', 'Bekijk de automatische inspectie.', 'Los fouten op met Auto-Fix.'] },
      export: { title: 'Opslaan & Exporteren', sectionLabel: '🚀 Export', description: 'Altijd automatisch opgeslagen. Deel wanneer je wilt.', whatToDo: ['Kopieer een live link of push naar GitHub.', 'Download een ZIP.', 'Publiceer in de community.'] },
    },
  },
};

function getStudioParity(language: LanguageCode): StudioParityBundle {
  return STUDIO_UI_PARITY_TRANSLATIONS[language] || STUDIO_UI_PARITY_TRANSLATIONS.en;
}

const RANK_ROADMAP_I18N: Record<LanguageCode, {
  roadmapTitle: string;
  nextRankGift: string;
  starterRank: string;
  giftSuffix: string;
  cloudSyncBtn: string;
  builds: string;
  plays: string;
  remixes: string;
  unlocked: string;
  current: string;
  locked: string;
  remaining: string;
  publishReq: string;
  featuredReq: string;
  creditsWord: string;
  howToReach: Record<CreatorRankId, string>;
}> = {
  en: {
    roadmapTitle: '7-Tier Creator Roadmap', nextRankGift: 'Next gift', starterRank: 'Starter Rank', giftSuffix: 'Credits Gift', cloudSyncBtn: 'Cloud Sync',
    builds: 'Builds', plays: 'Plays', remixes: 'Remixes', unlocked: 'Unlocked', current: 'Current', locked: 'Locked', remaining: '{n} left',
    publishReq: 'Publish 1 or use MP/Atoms', featuredReq: 'Top 1% Featured Creator', creditsWord: 'Credits',
    howToReach: {
      rookie: 'Sign up or create your first game/app (0–1 builds)',
      builder: 'Ship 2–4 working games or apps and test them live',
      architect: 'Reach 5–11 builds and publish to the Arcade or use multiplayer/advanced atoms',
      pro_creator: 'Reach 12–24 builds and earn 25+ total plays/uses',
      master_studio: 'Reach 25–49 builds and earn 100+ plays or 5+ remixes (unlocks Gold Avatar Frame & Featured slot)',
      legend: 'Reach 50+ builds and 500+ total plays (unlocks Crimson Phoenix Lobby Badge)',
      grandmaster: 'Reach Top 1% Featured Viral Creators on the platform',
    },
  },
  ar: {
    roadmapTitle: 'خارطة الرتب السبع للمبدعين', nextRankGift: 'المكافأة القادمة', starterRank: 'رتبة البداية', giftSuffix: 'هدية رصيد', cloudSyncBtn: 'المزامنة السحابية',
    builds: 'المشاريع', plays: 'المشاهدات', remixes: 'الإعادات', unlocked: 'مفتوحة', current: 'الحالية', locked: 'مقفلة', remaining: 'متبقٍ {n}',
    publishReq: 'انشر مشروعًا أو استخدم MP/Atoms', featuredReq: 'ضمن أفضل 1% مميز', creditsWord: 'رصيد',
    howToReach: {
      rookie: 'سجّل أو أنشئ أول لعبة/تطبيق (0–1 مشاريع)',
      builder: 'أطلق 2–4 ألعاب أو تطبيقات فعّالة واختبرها مباشرة',
      architect: 'صل إلى 5–11 مشروعًا وانشر في الساحة أو استخدم اللعب الجماعي/الذرات المتقدمة',
      pro_creator: 'صل إلى 12–24 مشروعًا واحصد 25+ تشغيلًا/استخدامًا',
      master_studio: 'صل إلى 25–49 مشروعًا و100+ تشغيل أو 5+ إعادات (يفتح الإطار الذهبي ومكان التميز)',
      legend: 'صل إلى 50+ مشروعًا و500+ تشغيل (يفتح شارة العنقاء القرمزية في اللوبي)',
      grandmaster: 'صل إلى أفضل 1% من المبدعين الفيروسيين المميزين على المنصة',
    },
  },
  es: {
    roadmapTitle: 'Hoja de Ruta (7 Rangos)', nextRankGift: 'Próximo regalo', starterRank: 'Rango Inicial', giftSuffix: 'Créditos de Regalo', cloudSyncBtn: 'Sinc. en Nube',
    builds: 'Builds', plays: 'Partidas', remixes: 'Remixes', unlocked: 'Desbloqueado', current: 'Actual', locked: 'Bloqueado', remaining: 'Faltan {n}',
    publishReq: 'Publica 1 o usa MP/Atoms', featuredReq: 'Top 1% Destacado', creditsWord: 'Créditos',
    howToReach: {
      rookie: 'Regístrate o crea tu primer juego/app (0–1 builds)',
      builder: 'Lanza 2–4 juegos o apps funcionales y pruébalos en vivo',
      architect: 'Alcanza 5–11 builds y publica en el Arcade o usa multijugador/átomos avanzados',
      pro_creator: 'Alcanza 12–24 builds y logra 25+ partidas/usos totales',
      master_studio: 'Alcanza 25–49 builds y 100+ partidas o 5+ remixes (desbloquea Marco Dorado y Destacado)',
      legend: 'Alcanza 50+ builds y 500+ partidas totales (desbloquea Insignia Fénix Carmesí)',
      grandmaster: 'Entra al Top 1% de Creadores Virales Destacados de la plataforma',
    },
  },
  fr: {
    roadmapTitle: 'Feuille de route (7 Rangs)', nextRankGift: 'Cadeau suivant', starterRank: 'Rang Initial', giftSuffix: 'Crédits Offerts', cloudSyncBtn: 'Sync Cloud',
    builds: 'Builds', plays: 'Parties', remixes: 'Remixes', unlocked: 'Débloqué', current: 'Actuel', locked: 'Verrouillé', remaining: '{n} restants',
    publishReq: 'Publiez 1 ou MP/Atoms', featuredReq: 'Top 1% Vedette', creditsWord: 'Crédits',
    howToReach: {
      rookie: 'Inscrivez-vous ou créez votre premier jeu/app (0–1 builds)',
      builder: 'Livrez 2–4 jeux ou apps fonctionnels et testez-les en direct',
      architect: 'Atteignez 5–11 builds et publiez dans l’Arcade ou utilisez multijoueur/atomes avancés',
      pro_creator: 'Atteignez 12–24 builds et obtenez 25+ parties/utilisations',
      master_studio: 'Atteignez 25–49 builds et 100+ parties ou 5+ remixes (Cadre Or & Vedette)',
      legend: 'Atteignez 50+ builds et 500+ parties totales (Badge Phénix Pourpre)',
      grandmaster: 'Rejoignez le Top 1% des Créateurs Viraux en Vedette',
    },
  },
  it: {
    roadmapTitle: 'Percorso Creatori (7 Gradi)', nextRankGift: 'Prossimo premio', starterRank: 'Grado Iniziale', giftSuffix: 'Crediti Regalo', cloudSyncBtn: 'Sync Cloud',
    builds: 'Build', plays: 'Partite', remixes: 'Remix', unlocked: 'Sbloccato', current: 'Attuale', locked: 'Bloccato', remaining: '{n} mancanti',
    publishReq: 'Pubblica 1 o MP/Atoms', featuredReq: 'Top 1% in Evidenza', creditsWord: 'Crediti',
    howToReach: {
      rookie: 'Registrati o crea il tuo primo gioco/app (0–1 build)',
      builder: 'Rilascia 2–4 giochi o app funzionanti e testali dal vivo',
      architect: 'Raggiungi 5–11 build e pubblica in Arcade o usa multigiocatore/atomi avanzati',
      pro_creator: 'Raggiungi 12–24 build e ottieni 25+ partite/utilizzi',
      master_studio: 'Raggiungi 25–49 build e 100+ partite o 5+ remix (Cornice Oro & Evidenza)',
      legend: 'Raggiungi 50+ build e 500+ partite totali (Badge Fenice Cremisi)',
      grandmaster: 'Entra nella Top 1% dei Creatori Virali in Evidenza',
    },
  },
  ru: {
    roadmapTitle: 'Путь Автора (7 Рангов)', nextRankGift: 'Награда', starterRank: 'Стартовый ранг', giftSuffix: 'Кредитов в подарок', cloudSyncBtn: 'Облако',
    builds: 'Билды', plays: 'Запуски', remixes: 'Ремиксы', unlocked: 'Открыто', current: 'Текущий', locked: 'Закрыто', remaining: 'Осталось {n}',
    publishReq: 'Опубликуйте 1 или MP/Atoms', featuredReq: 'Топ-1% Избранных', creditsWord: 'Кредитов',
    howToReach: {
      rookie: 'Зарегистрируйтесь или создайте первую игру/приложение (0–1 билдов)',
      builder: 'Выпустите 2–4 рабочих игры или приложения и проверьте их вживую',
      architect: 'Достигните 5–11 билдов и опубликуйте в Аркаде или используйте мультиплеер/атомы',
      pro_creator: 'Достигните 12–24 билдов и наберите 25+ запусков',
      master_studio: 'Достигните 25–49 билдов и 100+ запусков или 5+ ремиксов (Золотая рамка и Витрина)',
      legend: 'Достигните 50+ билдов и 500+ запусков (Значок Алого Феникса)',
      grandmaster: 'Войдите в Топ-1% виральных избранных авторов платформы',
    },
  },
  'pt-BR': {
    roadmapTitle: 'Roteiro de Criador (7 Níveis)', nextRankGift: 'Próximo prêmio', starterRank: 'Nível Inicial', giftSuffix: 'Créditos de Bônus', cloudSyncBtn: 'Sync Nuvem',
    builds: 'Builds', plays: 'Jogos', remixes: 'Remixes', unlocked: 'Liberado', current: 'Atual', locked: 'Bloqueado', remaining: 'Faltam {n}',
    publishReq: 'Publique 1 ou MP/Atoms', featuredReq: 'Top 1% Destaque', creditsWord: 'Créditos',
    howToReach: {
      rookie: 'Cadastre-se ou crie seu primeiro jogo/app (0–1 builds)',
      builder: 'Entregue 2–4 jogos ou apps funcionando e teste ao vivo',
      architect: 'Alcance 5–11 builds e publique no Arcade ou use multiplayer/átomos avançados',
      pro_creator: 'Alcance 12–24 builds e conquiste 25+ jogadas/usos totais',
      master_studio: 'Alcance 25–49 builds e 100+ jogadas ou 5+ remixes (Moldura Dourada e Destaque)',
      legend: 'Alcance 50+ builds e 500+ jogadas totais (Insígnia Fênix Carmesim)',
      grandmaster: 'Entre no Top 1% de Criadores Virais em Destaque na plataforma',
    },
  },
  ja: {
    roadmapTitle: '7段階クリエイターロードマップ', nextRankGift: '次の報酬', starterRank: 'スターター', giftSuffix: 'クレジット贈呈', cloudSyncBtn: 'クラウド同期',
    builds: '作成数', plays: 'プレイ数', remixes: 'リミックス', unlocked: '解放済', current: '現在', locked: 'ロック中', remaining: 'あと {n}',
    publishReq: '1件公開またはMP/Atoms使用', featuredReq: 'トップ1% 注目', creditsWord: 'クレジット',
    howToReach: {
      rookie: '登録するか最初のゲーム/アプリを作成 (0–1件)',
      builder: '動作するゲーム/アプリを2–4件公開しライブテスト',
      architect: '5–11件作成しアーケード公開またはマルチ/高度アトムを使用',
      pro_creator: '12–24件作成し合計25回以上のプレイ/利用を獲得',
      master_studio: '25–49件作成し100回以上のプレイまたは5件以上のリミックス (金枠＆注目枠解放)',
      legend: '50件以上作成し合計500回以上のプレイを獲得 (真紅の不死鳥バッジ解放)',
      grandmaster: 'プラットフォームのトップ1%注目バイラルクリエイターに到達',
    },
  },
  zh: {
    roadmapTitle: '7级创作者晋升路线', nextRankGift: '下一奖励', starterRank: '初始段位', giftSuffix: '积分奖励', cloudSyncBtn: '云同步',
    builds: '构建数', plays: '游玩数', remixes: '改编数', unlocked: '已解锁', current: '当前', locked: '未解锁', remaining: '还差 {n}',
    publishReq: '发布1个或使用联机/原子', featuredReq: '前1%精选创作者', creditsWord: '积分',
    howToReach: {
      rookie: '注册或创建你的第一个游戏/应用（0–1个构建）',
      builder: '发布2–4个可运行的游戏或应用并在线测试',
      architect: '达成5–11个构建并发布到街机或使用联机/高级原子',
      pro_creator: '达成12–24个构建并获得25+总游玩/使用量',
      master_studio: '达成25–49个构建并获得100+游玩或5+改编（解锁黄金头像框与精选位）',
      legend: '达成50+构建并获得500+总游玩（解锁绯红凤凰大厅徽章）',
      grandmaster: '跻身平台前1%精选热门创作者',
    },
  },
  de: {
    roadmapTitle: '7-Stufen Creator-Roadmap', nextRankGift: 'Nächstes Geschenk', starterRank: 'Start-Rang', giftSuffix: 'Credits Geschenk', cloudSyncBtn: 'Cloud-Sync',
    builds: 'Builds', plays: 'Plays', remixes: 'Remixes', unlocked: 'Frei', current: 'Aktuell', locked: 'Gesperrt', remaining: 'Noch {n}',
    publishReq: '1 veröffentlichen oder MP/Atoms', featuredReq: 'Top 1% Featured', creditsWord: 'Credits',
    howToReach: {
      rookie: 'Registrieren oder erstes Spiel/App erstellen (0–1 Builds)',
      builder: '2–4 funktionierende Spiele oder Apps veröffentlichen & live testen',
      architect: '5–11 Builds erreichen und im Arcade veröffentlichen oder MP/Atoms nutzen',
      pro_creator: '12–24 Builds erreichen und 25+ Plays/Nutzungen erzielen',
      master_studio: '25–49 Builds und 100+ Plays oder 5+ Remixes (Gold-Rahmen & Featured-Slot)',
      legend: '50+ Builds und 500+ Plays erreichen (Crimson-Phoenix Lobby-Badge)',
      grandmaster: 'Top 1% der Featured Viral Creators auf der Plattform erreichen',
    },
  },
  nl: {
    roadmapTitle: '7-Stappen Creator Roadmap', nextRankGift: 'Volgend cadeau', starterRank: 'Start-rang', giftSuffix: 'Credits Cadeau', cloudSyncBtn: 'Cloud Sync',
    builds: 'Builds', plays: 'Plays', remixes: 'Remixes', unlocked: 'Vrij', current: 'Huidig', locked: 'Op slot', remaining: 'Nog {n}',
    publishReq: 'Publiceer 1 of MP/Atoms', featuredReq: 'Top 1% Uitgelicht', creditsWord: 'Credits',
    howToReach: {
      rookie: 'Meld je aan of maak je eerste game/app (0–1 builds)',
      builder: 'Lanceer 2–4 werkende games of apps en test ze live',
      architect: 'Bereik 5–11 builds en publiceer in de Arcade of gebruik MP/geavanceerde atoms',
      pro_creator: 'Bereik 12–24 builds en verdien 25+ totale plays/uses',
      master_studio: 'Bereik 25–49 builds en 100+ plays of 5+ remixes (Gouden kader & Featured-plek)',
      legend: 'Bereik 50+ builds en 500+ plays (Crimson Phoenix Lobby-badge)',
      grandmaster: 'Bereik Top 1% Featured Viral Creators op het platform',
    },
  },
};

function CreatorRankBadge({
  tier,
  language,
  compact = false,
  showFeatured = false,
}: {
  tier: CreatorRankTier;
  language: LanguageCode;
  compact?: boolean;
  showFeatured?: boolean;
}) {
  const parity = getStudioParity(language);
  const rankLabel = parity.ranks[tier.id] || tier.id;
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <span
        title={`${rankLabel} (${tier.colorHex})`}
        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border font-bold tracking-tight ${
          compact ? 'px-1.5 py-0.5 text-[9.5px] leading-none' : 'px-2 py-0.5 text-[10.5px] leading-tight'
        } ${tier.badgeClass}`}
      >
        <span aria-hidden="true">{tier.emoji}</span>
        <span>{rankLabel}</span>
      </span>
      {showFeatured && tier.isFeaturedPlacement && (
        <span className="inline-flex shrink-0 items-center rounded-full border border-amber-300/80 bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-700">
          ★ {parity.featuredArcade}
        </span>
      )}
    </span>
  );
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
  language,
}: {
  active: boolean;
  language: LanguageCode;
  replayNonce: number;
  studioSection: 'fast' | 'unstoppable' | 'chat' | 'challenge';
  onSwitchSection: (next: 'fast' | 'unstoppable' | 'chat' | 'challenge') => void;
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

  const parity = getStudioParity(language);
  const isRtl = language === 'ar';
  const locStep = parity.tourSteps[step.id];
  const stepTitle = locStep?.title || step.title;
  const stepSectionLabel = locStep?.sectionLabel || step.sectionLabel;
  const stepDescription = locStep?.description || step.description;
  const stepWhatToDo = locStep?.whatToDo || step.whatToDo;

  const StepIcon = step.Icon;
  const isLast = stepIndex === STUDIO_TOUR_STEPS.length - 1;
  const progressPct = Math.round(((stepIndex + 1) / STUDIO_TOUR_STEPS.length) * 100);

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-[120]" role="dialog" aria-modal="true" aria-labelledby="studio-tour-title">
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
                  {stepSectionLabel} · <span className="tabular-nums">{stepIndex + 1} / {STUDIO_TOUR_STEPS.length}</span>
                </div>
                <h2 id="studio-tour-title" className="text-sm font-extrabold tracking-tight text-white">
                  {stepTitle}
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

          <p className="mt-3 text-xs leading-relaxed text-slate-300">{stepDescription}</p>

          {stepWhatToDo.length > 0 && (
            <div className="mt-3 rounded-xl border border-slate-800/90 bg-slate-950/70 px-3 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                {parity.tourWhatToDo}
              </div>
              <ol className="mt-1.5 space-y-1 text-[11px] leading-snug text-slate-200">
                {stepWhatToDo.map((line, i) => (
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
                {parity.tourSkip}
              </button>
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => goToStep(stepIndex - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <ArrowLeft size={11} />
                  <span>{parity.tourBack}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => (isLast ? finishTour() : goToStep(stepIndex + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-500 via-cyan-500 to-violet-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 transition-all hover:brightness-110"
              >
                <span>{isLast ? parity.tourFinish : parity.tourNext}</span>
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
  const { showWelcome, setShowWelcome, language, setLanguage, t } = useLanguage();
  const {
    projects,
    loading: projectsLoading,
    error: projectsError,
    saveProject,
    updateProjectMessages,
    updateProjectPlanMessages,
    deleteProject,
    renameProject,
    importProjects,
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
  const [studioSection, setStudioSection] = useState<'fast' | 'unstoppable' | 'chat' | 'challenge'>('fast');
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>('build');

  // Dedicated Unstoppable Engine (6-stage AAA 3D Game Studio) state
  const [unstoppablePrompt, setUnstoppablePrompt] = useState<string>(UNSTOPPABLE_GENRE_PRESETS[0].prompt);
  const unstoppableVoice = useVoiceInput({
    language,
    onTranscript: spoken => {
      setUnstoppablePrompt(prev => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
    },
  });
  const lobbyVoice = useVoiceInput({
    language,
    onTranscript: spoken => {
      setPrompt(prev => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
    },
  });
  const [unstoppablePresetId, setUnstoppablePresetId] = useState<string>(UNSTOPPABLE_GENRE_PRESETS[0].id);
  const [unstoppableVaultId, setUnstoppableVaultId] = useState<string>('');
  const [storyScript, setStoryScript] = useState<StoryScript | null>(null);
  const [storyScriptJson, setStoryScriptJson] = useState<string>('');
  const [storyGenerating, setStoryGenerating] = useState(false);
  const [storyExpanded, setStoryExpanded] = useState(false);
  const [storyDismissedForPrompt, setStoryDismissedForPrompt] = useState('');
  const [unstoppableRunning, setUnstoppableRunning] = useState(false);
  const [unstoppableWarmingModel, setUnstoppableWarmingModel] = useState(false);
  const [unstoppableWarmupLabel, setUnstoppableWarmupLabel] = useState('');
  const [unstoppableElapsedMs, setUnstoppableElapsedMs] = useState(0);
  const [unstoppableModular12Files, setUnstoppableModular12Files] = useState<Record<string, string>>({});
  const [unstoppableTotalLines, setUnstoppableTotalLines] = useState(0);
  const [unstoppableStages, setUnstoppableStages] = useState<PipelineStageState[]>(() =>
    UNSTOPPABLE_STAGE_DEFS.map(d => ({ id: d.id, status: 'pending', detail: d.outputs }))
  );
  const [unstoppableFiles, setUnstoppableFiles] = useState<Partial<Record<UnstoppableFileName, string>>>({});
  const [unstoppableFileMeta, setUnstoppableFileMeta] = useState<Partial<Record<UnstoppableFileName, FileVerificationMeta>>>({});
  const [unstoppableSelectedFile, setUnstoppableSelectedFile] = useState<string>('TDD.json');
  const [unstoppableView, setUnstoppableView] = useState<'preview' | 'files' | 'plan'>('files');
  const [unstoppableBundledHtml, setUnstoppableBundledHtml] = useState('');
  const [unstoppableBuildSeq, setUnstoppableBuildSeq] = useState(0);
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
  const unstoppableWave1StartedRef = useRef<boolean>(false);
  const unstoppablePreviewWrapRef = useRef<HTMLDivElement>(null);

  // Silent background homepage asset pre-warmer (Babylon.js, Havok WASM & safe CC0 archetypes)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const assets = humanAssetsRaw as {
      coreRuntime?: Array<{ url: string; priority?: number }>;
      archetypes?: Array<{ url: string; priority?: number }>;
    };
    const urls = [
      ...(assets.coreRuntime || []),
      ...(assets.archetypes || []),
    ]
      .sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))
      .map(item => item.url)
      .filter(u => /^https:\/\//i.test(u));

    let cancelled = false;
    const runPrewarm = () => {
      if (cancelled) return;
      const cacheKey = '__endlock_assets_prewarmed_v1';
      if ((window as unknown as Record<string, unknown>)[cacheKey]) return;
      (window as unknown as Record<string, unknown>)[cacheKey] = true;
      for (const url of urls) {
        try {
          // Non-blocking low-priority cache warm via connect-src (avoids default-src 'self' prefetch CSP errors)
          void fetch(url, { mode: 'no-cors', cache: 'force-cache' }).catch(() => {});
        } catch {
          // ignore offline / CORS prefetch errors silently
        }
      }
      // Pre-warm App Builder kernel libs (Turf.js, Day.js, Decimal.js, jsPDF, SheetJS) into Cache API
      const appUrls = [
        'https://cdn.jsdelivr.net/npm/@turf/turf@7/turf.min.js',
        'https://cdn.jsdelivr.net/npm/dayjs@1/dayjs.min.js',
        'https://cdn.jsdelivr.net/npm/decimal.js@10.4.3/decimal.min.js',
        'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
        'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
      ];
      for (const url of appUrls) {
        try {
          void fetch(url, { mode: 'no-cors', cache: 'force-cache' }).catch(() => {});
        } catch {
          // ignore offline / CORS prefetch errors silently
        }
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(runPrewarm, { timeout: 2500 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }
    const timerId = window.setTimeout(runPrewarm, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, []);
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
  useEffect(() => {
    const trimmed = prompt.trim();
    if (trimmed.length < 3) return;
    const timer = window.setTimeout(() => {
      try {
        StudioWorkerPipeline.prefetchAppIntent(trimmed);
      } catch {
        // Non-blocking speculative prefetch
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [prompt]);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [workspaceView, setWorkspaceView] = useState<'preview' | 'plan' | 'data' | 'workflows' | 'files' | 'code'>('preview');
  const [showFounderRadar, setShowFounderRadar] = useState(false);
  const [showTitanOSShell, setShowTitanOSShell] = useState(false);
  useEffect(() => {
    const isGamePreview = studioSection === 'unstoppable' && unstoppableView === 'preview';
    const isAppPreview = studioSection !== 'unstoppable' && activeTab === 'build' && workspaceView === 'preview';
    const muted = !(isGamePreview || isAppPreview);
    try {
      const iframes = document.querySelectorAll('iframe');
      iframes.forEach((fr) => {
        try {
          fr.contentWindow?.postMessage({ type: 'endlock:audioFocus', muted }, '*');
        } catch {}
      });
    } catch {}
  }, [activeTab, studioSection, workspaceView, unstoppableView]);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [showCreditsMenu, setShowCreditsMenu] = useState(false);
  const creditsMenuRef = useRef<HTMLDivElement>(null);
  const [showRankMenu, setShowRankMenu] = useState(false);
  const rankMenuRef = useRef<HTMLDivElement>(null);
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
  const [titanMode, setTitanMode] = useState<TitanModeState>(() => getTitanModeState());
  const [selectedModel, setSelectedModel] = useState<FrontierModelId>(() => getSelectedModelTier());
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
  const [puterHostingBusy, setPuterHostingBusy] = useState<boolean>(false);
  const [puterHostedUrl, setPuterHostedUrl] = useState<string>('');
  const [puterHostedError, setPuterHostedError] = useState<string>('');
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
  useEffect(() => {
    return AtomicLedgerAndChecksumGuard.onCrossTabUpdate((key) => {
      if (key !== VERSION_HISTORY_KEY) return;
      const scopeKey = currentProjectIdRef.current || '__draft_project__';
      const synced = getScopedVersionHistory(scopeKey);
      if (synced.length > 0) {
        setVersionHistory(synced);
      }
    });
  }, []);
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

  const parity = getStudioParity(language);
  const [creatorProgression, setCreatorProgression] = useState<CreatorProgressionState>(() =>
    readCreatorProgressionLocal()
  );
  const rankRewardInFlightRef = useRef<boolean>(false);

  // Hydrate signed progression from local IndexedDB vault on mount & purge stale build caches
  useEffect(() => {
    let cancelled = false;
    try {
      PrecompiledASTCache.clearBuildCache();
      void OPFSDiskVault.clearStaleBuilds();
      if (typeof localStorage !== 'undefined') {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && /^(?:endlock_ast_cache_|endlock_stale_build_|endlock_last_build_)/.test(k)) {
            localStorage.removeItem(k);
          }
        }
      }
    } catch {
      // ignore startup cache cleanup errors
    }
    (async () => {
      try {
        const raw = await readLocalIdbValue(CREATOR_PROGRESSION_STORAGE_KEY);
        if (!raw || cancelled) return;
        const stored = JSON.parse(raw) as Partial<CreatorProgressionState>;
        setCreatorProgression(prev => ({
          buildsCount: Math.max(prev.buildsCount, Number(stored.buildsCount) || 0),
          totalPlays: Math.max(prev.totalPlays, Number(stored.totalPlays) || 0),
          remixesCount: Math.max(prev.remixesCount, Number(stored.remixesCount) || 0),
          isTopFeatured: prev.isTopFeatured || Boolean(stored.isTopFeatured),
          hasPublishedOrAdvanced: prev.hasPublishedOrAdvanced || Boolean(stored.hasPublishedOrAdvanced),
          claimedRankRewards: Array.from(
            new Set([
              'rookie',
              ...prev.claimedRankRewards,
              ...(Array.isArray(stored.claimedRankRewards) ? stored.claimedRankRewards : []),
            ])
          ) as CreatorRankId[],
          updatedAt: Math.max(prev.updatedAt, Number(stored.updatedAt) || 0),
          signature: stored.signature || prev.signature,
        }));
      } catch {
        // ignore local IndexedDB read errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const recordVerifiedBuild = useCallback(
    (isAdvancedOrMultiplayer = false) => {
      setCreatorProgression(prev => {
        const nextPayload: Omit<CreatorProgressionState, 'signature'> = {
          ...prev,
          buildsCount: prev.buildsCount + 1,
          hasPublishedOrAdvanced: prev.hasPublishedOrAdvanced || isAdvancedOrMultiplayer,
          updatedAt: Date.now(),
        };
        void writeCreatorProgressionSigned(nextPayload);
        return { ...nextPayload, signature: prev.signature };
      });
    },
    []
  );

  const ownPublishedStats = useMemo(() => {
    const mine = publishedProjects.filter(p => isOwnPublishedProject(p));
    const plays = mine.reduce((sum, p) => sum + (Number(p.views) || 0), 0);
    return {
      count: mine.length,
      plays,
      isFeatured: mine.some(p => (p.likes || 0) >= 50 || (p.views || 0) >= 1000),
    };
  }, [publishedProjects, isOwnPublishedProject]);

  const effectiveCreatorStats = useMemo(() => ({
    buildsCount: Math.max(creatorProgression.buildsCount, projects.length, ownPublishedStats.count),
    totalPlays: Math.max(creatorProgression.totalPlays, ownPublishedStats.plays),
    remixesCount: creatorProgression.remixesCount,
    isTopFeatured: creatorProgression.isTopFeatured || ownPublishedStats.isFeatured,
    hasPublishedOrAdvanced: creatorProgression.hasPublishedOrAdvanced || ownPublishedStats.count > 0,
  }), [creatorProgression, projects.length, ownPublishedStats]);

  const creatorRankEval = useMemo(
    () => evaluateCreatorRank(effectiveCreatorStats),
    [effectiveCreatorStats]
  );

  const activeCreatorRankPayload = useMemo(() => ({
    id: creatorRankEval.tier.id,
    label: parity.ranks[creatorRankEval.tier.id] || creatorRankEval.tier.id,
    colorHex: creatorRankEval.tier.colorHex,
    playerName: channelProfile.name || puterUser?.username || 'Creator',
    isMasterOrHigher: creatorRankEval.tier.isFeaturedPlacement,
  }), [creatorRankEval.tier, parity.ranks, channelProfile.name, puterUser?.username]);

  const resolveEntryCreatorRank = useCallback(
    (creatorName: string): CreatorRankTier => {
      const key = (creatorName || '').trim().toLowerCase();
      if (key && key === (channelProfile.name || '').trim().toLowerCase()) {
        return creatorRankEval.tier;
      }
      const authored = publishedProjects.filter(p => (p.creator || '').trim().toLowerCase() === key);
      const plays = authored.reduce((sum, p) => sum + (Number(p.views) || 0), 0);
      const topFeatured = authored.some(p => (p.likes || 0) >= 50 || (p.views || 0) >= 1000);
      return evaluateCreatorRank({
        buildsCount: authored.length,
        totalPlays: plays,
        remixesCount: 0,
        hasPublishedOrAdvanced: authored.length > 0,
        isTopFeatured: topFeatured,
      }).tier;
    },
    [channelProfile.name, creatorRankEval.tier, publishedProjects]
  );

  // One-time rank-up unified credit rewards (claimed once per rank via ZeroTrustShield-signed state)
  useEffect(() => {
    if (rankRewardInFlightRef.current) return;
    const eligibleToClaim = CREATOR_RANK_TIERS.filter(
      tier =>
        tier.order > 0 &&
        tier.order <= creatorRankEval.tier.order &&
        !creatorProgression.claimedRankRewards.includes(tier.id)
    );
    if (eligibleToClaim.length === 0) return;

    rankRewardInFlightRef.current = true;
    const totalBonus = eligibleToClaim.reduce((sum, t) => sum + t.rewardCredits, 0);
    const highestClaimed = eligibleToClaim[eligibleToClaim.length - 1];
    const nextClaimed = Array.from(
      new Set([...creatorProgression.claimedRankRewards, ...eligibleToClaim.map(t => t.id)])
    ) as CreatorRankId[];

    (async () => {
      try {
        const nextPayload: Omit<CreatorProgressionState, 'signature'> = {
          buildsCount: effectiveCreatorStats.buildsCount,
          totalPlays: effectiveCreatorStats.totalPlays,
          remixesCount: effectiveCreatorStats.remixesCount,
          isTopFeatured: effectiveCreatorStats.isTopFeatured,
          hasPublishedOrAdvanced: effectiveCreatorStats.hasPublishedOrAdvanced,
          claimedRankRewards: nextClaimed,
          updatedAt: Date.now(),
        };
        const signed = await writeCreatorProgressionSigned(nextPayload);
        setCreatorProgression(signed);
        if (totalBonus > 0) {
          addBuildCredits(totalBonus);
          const rankName = parity.ranks[highestClaimed.id] || highestClaimed.id;
          const toastMsg = `${highestClaimed.emoji} ${parity.rankUpToast
            .replace('{rank}', rankName)
            .replace('{credits}', String(totalBonus))}`;
          setRewardToast(toastMsg);
          if (rewardToastTimerRef.current !== null) {
            window.clearTimeout(rewardToastTimerRef.current);
          }
          rewardToastTimerRef.current = window.setTimeout(() => {
            setRewardToast(null);
            rewardToastTimerRef.current = null;
          }, 5200);
        }
      } finally {
        rankRewardInFlightRef.current = false;
      }
    })();
  }, [creatorRankEval.tier.order, creatorProgression.claimedRankRewards, effectiveCreatorStats, parity]);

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
      const hasExtByok = Boolean(nextByok);
      setByokConfig(nextByok);
      setBuildCredits(getStoredBuildCredits());
      if (!hasExtByok) {
        const currentTier = getSelectedModelTier();
        setSelectedModel(currentTier || 'titan-core-instant');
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
    const unsubTitan = subscribeTitanMode(() => {
      setTitanMode(getTitanModeState());
    });
    const handleVisibilityOrFocus = () => {
      checkAndApplyDailyCreditReset();
      setBuildCredits(getStoredBuildCredits());
    };
    const handleOwnerInboxShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void FounderRadarPrivate;
        setShowFounderRadar((prev) => !prev);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setShowTitanOSShell((prev) => !prev);
        return;
      }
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
      unsubTitan();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('keydown', handleOwnerInboxShortcut);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(dailyCheckInterval);
    };
  }, []);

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
    if (!showRankMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (rankMenuRef.current && !rankMenuRef.current.contains(e.target as Node)) {
        setShowRankMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowRankMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showRankMenu]);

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
      void ShardedHubAndVault.opfsVault
        .saveDraft(scopeKey, { prompt: snapshotInput.prompt, code: snapshotInput.code, files: snapshotInput.files })
        .catch(() => {});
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
    // Guest-first frictionless Day-1 builds powered by daily-resetting Cloudflare /api/chat.
    // Puter.js sign-in is strictly optional (top bar Cloud Sync button).
    const storedByok = getStoredByokConfig();
    const hasPersonalExternalKey = Boolean(storedByok);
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

      const storedByok = getStoredByokConfig();
      const hasExternalByok = Boolean(storedByok);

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

      const isFreshGamePrompt =
        creationType === 'game' &&
        options?.baseCode === undefined &&
        options?.baseFiles === undefined &&
        !/^(?:add|change|make\s+it|update|fix|increase|decrease|turn|switch|remove|patch|tweak|give|set|improve|adjust|replace|enable|disable|boost|slow)\b/i.test(
          genPrompt.trim()
        );
      const previousCode = isFreshGamePrompt ? '' : (options?.baseCode !== undefined ? options.baseCode : gameCode);
      const previousFiles = isFreshGamePrompt ? {} : (options?.baseFiles !== undefined ? options.baseFiles : virtualFiles);
      if (isFreshGamePrompt) {
        setGameCode('');
        setVirtualFiles({});
        setUnstoppableBundledHtml('');
        setUnstoppableFiles({});
      }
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
            const hasExternalByokNow = Boolean(storedByokNow);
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

      const storedByok = getStoredByokConfig();
      const hasExternalByok = Boolean(storedByok);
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
      const langSwitch = trimmed ? isShortLanguageSwitchCommand(trimmed) : null;
      if (langSwitch && (hasGenerated || gameCode || unstoppableBundledHtml)) {
        try {
          const frames = document.querySelectorAll('iframe');
          frames.forEach(fr => {
            try {
              fr.contentWindow?.postMessage(
                { type: 'ENDLOCK_SET_LOCALE', lang: langSwitch.code },
                '*'
              );
            } catch {
              // ignore sandboxed frame edge cases
            }
          });
        } catch {
          // ignore DOM edge cases
        }
        setRewardToast(`Language switched to ${langSwitch.meta.name} (${langSwitch.meta.dir.toUpperCase()})`);
        setTimeout(() => setRewardToast(null), 2600);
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
      ? (Object.keys(unstoppableModular12Files).length > 0
          ? { ...(unstoppableModular12Files as VirtualFiles), 'index.html': unstoppableBundledHtml }
          : (Object.keys(unstoppableFiles).length > 0
              ? { ...(unstoppableFiles as VirtualFiles), 'index.html': unstoppableBundledHtml }
              : { 'index.html': unstoppableBundledHtml }))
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
  }, [studioSection, unstoppableBundledHtml, unstoppableModular12Files, unstoppableFiles, unstoppablePrompt, gameCode, exportingToolbarZip, lastPrompt, prompt, virtualFiles]);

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
      try {
        StudioWorkerPipeline.prefetchFromPlanChat(msgsAfterUser);
      } catch {
        // Non-blocking speculative prefetch while chatting in PlanModeCoArchitect
      }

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
        const streamReplyId = genId();
        const result = await generatePlan(
          trimmed,
          creationType,
          {
            signal: controller.signal,
            onStreamChunk: partial => {
              if (
                controller.signal.aborted ||
                seq !== planSeqRef.current ||
                (targetProjectId && currentProjectIdRef.current !== targetProjectId)
              ) {
                return;
              }
              updatePlan([
                ...msgsAfterUser,
                {
                  id: streamReplyId,
                  role: 'assistant',
                  text: partial,
                  createdAt: Date.now(),
                },
              ]);
            },
          },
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

        const hasPlanByok = Boolean(getStoredByokConfig());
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
      const nextModular12: Record<string, string> = {};
      let mod12Lines = 0;
      for (const fname of THIRTY_TWO_PROJECT_FILES) {
        if (typeof loadedFiles[fname] === 'string' && loadedFiles[fname]) {
          nextModular12[fname] = loadedFiles[fname];
          mod12Lines += loadedFiles[fname].split('\n').length;
        }
      }
      const nextUnstoppableFiles: Partial<Record<UnstoppableFileName, string>> = {};
      if (Object.keys(nextModular12).length < 12) {
        for (const fname of UNSTOPPABLE_FILES) {
          if (typeof loadedFiles[fname] === 'string' && loadedFiles[fname]) {
            nextUnstoppableFiles[fname] = loadedFiles[fname];
          }
        }
        if (!nextUnstoppableFiles['index.html'] && cleanBundledCode) {
          nextUnstoppableFiles['index.html'] = cleanBundledCode;
        }
      }
      setCreationType('game');
      localStorage.setItem(CREATION_KEY, 'game');
      setUnstoppableFiles(nextUnstoppableFiles);
      setUnstoppableModular12Files(Object.keys(nextModular12).length >= 12 ? nextModular12 : {});
      setUnstoppableTotalLines(mod12Lines);
      setUnstoppableSelectedFile('TDD.json');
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
    void ShardedHubAndVault.opfsVault.loadTimelineSnapshots(project.id).then(opfsSnaps => {
      if (opfsSnaps.length > restoredVersions.length && currentProjectIdRef.current === project.id) {
        setVersionHistory(opfsSnaps);
        setActiveVersionId(opfsSnaps[opfsSnaps.length - 1]?.id || null);
      }
    }).catch(() => {});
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
      if (snapshot.files && (snapshot.files['gameScene.js'] || snapshot.files['GDD.json'])) {
        setUnstoppableBundledHtml(snapshot.code);
        setUnstoppableFiles(snapshot.files as Partial<Record<UnstoppableFileName, string>>);
      }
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

  const activeTimelineIndex = useMemo(() => {
    if (versionHistory.length === 0) return -1;
    if (!activeVersionId) return versionHistory.length - 1;
    const idx = versionHistory.findIndex(v => v.id === activeVersionId);
    return idx >= 0 ? idx : versionHistory.length - 1;
  }, [versionHistory, activeVersionId]);

  const canTimelineUndo = activeTimelineIndex > 0 || codeHistory.length > 0;
  const canTimelineRedo = activeTimelineIndex >= 0 && activeTimelineIndex < versionHistory.length - 1;

  const handleUndoEdit = () => {
    if (activeTimelineIndex > 0 && versionHistory[activeTimelineIndex - 1]) {
      handleRestoreVersion(versionHistory[activeTimelineIndex - 1]);
      return;
    }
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

  const handleRedoEdit = () => {
    if (canTimelineRedo && versionHistory[activeTimelineIndex + 1]) {
      handleRestoreVersion(versionHistory[activeTimelineIndex + 1]);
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

  const handleHotReloadFile = useCallback(
    (filePath: string, nextContent: string) => {
      setVirtualFiles(prev => {
        const base: VirtualFiles =
          Object.keys(prev).length > 0
            ? { ...prev }
            : gameCode
            ? { [creationType === 'game' ? 'game.html' : 'app.html']: gameCode }
            : {};
        base[filePath] = nextContent;
        let rebundled = '';
        if (
          base['store.js'] ||
          base['views.js'] ||
          base['rules.js'] ||
          base['rbac_policies.js']
        ) {
          rebundled = bundleAppFiles(base);
        } else if (/\.html?$/i.test(filePath) && Object.keys(base).length === 1) {
          rebundled = nextContent;
        } else {
          rebundled = bundleVirtualFiles(base, creationType ?? 'app');
        }
        if (rebundled) {
          setGameCode(rebundled);
          setReloadKey(k => k + 1);
        }
        return base;
      });
      setHasGenerated(true);
    },
    [creationType, gameCode]
  );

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
      ? (Object.keys(unstoppableModular12Files).length > 0
          ? { ...(unstoppableModular12Files as VirtualFiles), 'index.html': unstoppableBundledHtml }
          : (Object.keys(unstoppableFiles).length > 0
              ? { ...(unstoppableFiles as VirtualFiles), 'index.html': unstoppableBundledHtml }
              : { 'index.html': unstoppableBundledHtml }))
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
  }, [studioSection, unstoppableBundledHtml, unstoppableModular12Files, unstoppableFiles, unstoppablePrompt, unstoppableProjectId, currentProjectId, gameCode, virtualFiles, lastPrompt, prompt]);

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
    setLanguage(language);
    setShowWelcome(false);
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
      sessionStorage.removeItem('endlock_day1_rules_ok');
    } catch {
      // ignore storage failure
    }
  }, [language, setLanguage, setShowWelcome]);

  // Puter.js is never auto-initialized or queried on page load; invoke only when the user clicks Cloud Sync / Publish.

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
      setPuterUserActionActive(true);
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
        void (async () => {
          try {
            const remote = await syncPuterEconomyRead();
            if (remote) {
              const validRankIds = new Set<string>(CREATOR_RANK_TIERS.map(t => t.id));
              const filteredClaimed = remote.claimedRankRewards.filter((id): id is CreatorRankId =>
                validRankIds.has(id)
              );
              const localProg = creatorProgressionRef.current;
              const today = getLocalDateString();
              if (
                remote.lastResetDate === today &&
                (remote.updatedAt > localProg.updatedAt || localProg.updatedAt === 0)
              ) {
                const synced = setStoredBuildCredits(remote.credits);
                setBuildCredits(synced);
              }
              setCreatorProgression(prev => {
                const merged: Omit<CreatorProgressionState, 'signature'> = {
                  buildsCount: Math.max(prev.buildsCount, remote.buildsCount),
                  totalPlays: Math.max(prev.totalPlays, remote.totalPlays),
                  remixesCount: Math.max(prev.remixesCount, remote.remixesCount),
                  isTopFeatured: prev.isTopFeatured || remote.isTopFeatured,
                  hasPublishedOrAdvanced: prev.hasPublishedOrAdvanced || remote.hasPublishedOrAdvanced,
                  claimedRankRewards: Array.from(
                    new Set<CreatorRankId>(['rookie', ...prev.claimedRankRewards, ...filteredClaimed])
                  ),
                  updatedAt: Math.max(prev.updatedAt, remote.updatedAt),
                };
                void writeCreatorProgressionSigned(merged);
                return { ...merged, signature: prev.signature };
              });
            }
          } catch {
            // Keep localStorage credits as resilient default if Puter KV is unavailable
          } finally {
            puterEconomyHydratedRef.current = userKey;
          }
        })();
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
        setPuterUserActionActive(false);
        setPuterAuthBusy(false);
      }
    },
    [puterAuthBusy, puterEmailInput, waitForPuterAuthSdk, writeSavedPuterEmail]
  );

  const creatorProgressionRef = useRef<CreatorProgressionState>(creatorProgression);
  creatorProgressionRef.current = creatorProgression;
  const puterEconomyHydratedRef = useRef<string | null>(null);

  // Sync credits & 7-tier creator rank to Puter.js KV strictly after explicit sign-in (0 popups on load)
  useEffect(() => {
    const activeKey = puterUser && !puterUser.is_temp ? puterUser.uuid || puterUser.username : null;
    if (!activeKey) {
      puterEconomyHydratedRef.current = null;
      return;
    }
    let timer: number | null = null;
    const scheduleWrite = () => {
      if (puterEconomyHydratedRef.current !== activeKey) return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const prog = creatorProgressionRef.current;
        void syncPuterEconomyWrite({
          credits: getStoredBuildCredits(),
          lastResetDate: getLocalDateString(),
          buildsCount: prog.buildsCount,
          totalPlays: prog.totalPlays,
          remixesCount: prog.remixesCount,
          isTopFeatured: prog.isTopFeatured,
          hasPublishedOrAdvanced: prog.hasPublishedOrAdvanced,
          claimedRankRewards: prog.claimedRankRewards,
          updatedAt: Math.max(prog.updatedAt, Date.now()),
          signature: prog.signature || undefined,
        });
      }, 800);
    };
    const unsubscribe = subscribeBuildCreditUpdates(scheduleWrite);
    scheduleWrite();
    return () => {
      unsubscribe();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [puterUser, creatorProgression]);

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
      if (switchAccount) setPuterUserActionActive(true);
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
        setChangePuterEmailOpen(false);
      } catch (err) {
        setChangeEmailError(
          err instanceof Error ? err.message : 'Unable to update Puter.js email right now.'
        );
      } finally {
        if (switchAccount) setPuterUserActionActive(false);
        setChangeEmailBusy(false);
      }
    },
    [changeEmailBusy, changeEmailDraft, puterUser, waitForPuterAuthSdk, writeSavedPuterEmail]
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

  const hasExternalByokKey = Boolean(byokConfig) || titanMode.unlimited;
  const isPuterAccountVerified = Boolean(
    puterUser && !puterUser.is_temp && puterUser.username && isValidRealEmail(puterEmail)
  );
  isPuterAccountVerifiedRef.current = isPuterAccountVerified;

  const isOutsideAiStudioIframe =
    typeof window !== 'undefined' &&
    window.self === window.top &&
    !window.location.hostname.includes('scf.usercontent.goog');
  void isOutsideAiStudioIframe;
  // Optional Cloud Sync modal: NEVER block Day-1 entry or building; open only when explicitly clicked in top bar.
  const showMandatoryPuterGate =
    !isPuterAccountVerified &&
    !resolvingSharedApp &&
    !fullScreenPlayerApp &&
    puterAuthPrompted;

  const showDay1EntryGate =
    !hasCompletedOnboarding &&
    !resolvingSharedApp &&
    !fullScreenPlayerApp &&
    !showMandatoryPuterGate;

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

  // Remove any unsolicited Puter.js 'Out of Usage' / 'Upgrade' overlay injected outside #root
  useEffect(() => {
    return installPuterOverlayGuard();
  }, []);

  // Live elapsed timer for Unstoppable Engine builds (starts ONLY when Wave 1 begins, excludes model warmup)
  useEffect(() => {
    if (!unstoppableRunning || unstoppableWarmingModel) return;
    const id = window.setInterval(() => {
      if (!unstoppableWave1StartedRef.current) return;
      setUnstoppableElapsedMs(Date.now() - unstoppableStartRef.current);
    }, 250);
    return () => window.clearInterval(id);
  }, [unstoppableRunning, unstoppableWarmingModel]);

  useEffect(() => {
    return () => {
      unstoppableAbortRef.current?.abort();
    };
  }, []);

  const unstoppableVirtualFiles = useMemo<VirtualFiles | undefined>(() => {
    if (!unstoppableIsFinal || !unstoppableBundledHtml) return undefined;
    const out: VirtualFiles = {};
    const modKeys = Object.keys(unstoppableModular12Files);
    if (modKeys.length > 0) {
      for (const mName of modKeys) {
        const mContent = unstoppableModular12Files[mName];
        if (typeof mContent === 'string' && mContent) out[mName] = mContent;
      }
      out['index.html'] = unstoppableBundledHtml;
      return out;
    }
    for (const fname of UNSTOPPABLE_FILES) {
      const content = unstoppableFiles[fname];
      if (typeof content === 'string') out[fname] = content;
    }
    out['index.html'] = unstoppableBundledHtml;
    return out;
  }, [unstoppableIsFinal, unstoppableBundledHtml, unstoppableModular12Files, unstoppableFiles]);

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
      _openInFast: boolean,
      modular12Files?: Record<string, string>
    ) => {
      if (!bundled) return;
      const virtual: VirtualFiles = {};
      const modEntries = modular12Files ? Object.entries(modular12Files).filter(([, c]) => typeof c === 'string' && c.length > 0) : [];
      if (modEntries.length >= 12) {
        // Strictly bind studio project slot to the new 12-file dictionary (purging legacy 9-file state & gameplay.js)
        for (const [mName, mContent] of modEntries) {
          virtual[mName] = mContent;
        }
      } else {
        for (const fname of UNSTOPPABLE_FILES) {
          if (typeof filesMap[fname] === 'string' && filesMap[fname]) {
            virtual[fname] = filesMap[fname] as string;
          }
        }
        for (const [mName, mContent] of modEntries) {
          virtual[mName] = mContent;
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
          recordVersionSnapshot(
            saved.id || 'unstoppable_session',
            { prompt: visionPrompt || '3D Game', code: bundled, files: virtual },
            'unstoppable_session'
          );
        } else {
          setSaveStatus('idle');
          recordVersionSnapshot('unstoppable_session', {
            prompt: visionPrompt || '3D Game',
            code: bundled,
            files: virtual,
          });
        }
      } catch {
        setSaveStatus('error');
      }
    },
    [saveProject, recordVersionSnapshot]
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

      const storedByok = getStoredByokConfig();
      const hasExtByok = Boolean(storedByok);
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
      // Rule 1: Purge stale 9-file build caches (localStorage, sessionStorage, OPFSDiskVault) on build start
      if (!runOpts?.isEvolve && !isRetry) {
        void purgeAllStaleBuildCaches();
      }
      const controller = new AbortController();
      unstoppableAbortRef.current = controller;
      unstoppableStartRef.current = Date.now();
      unstoppableWave1StartedRef.current = false;
      setUnstoppableRunning(true);
      setUnstoppableWarmingModel(true);
      setUnstoppableWarmupLabel('Warming Local WebGPU Model...');
      setUnstoppableElapsedMs(0);
      setUnstoppableError('');
      setUnstoppableProvider('');
      setUnstoppableIsFinal(false);
      if (!runOpts?.isEvolve && !isRetry) {
        setUnstoppableBuildSeq(seq => seq + 1);
        setUnstoppableBundledHtml('');
        setUnstoppableFiles({});
        setUnstoppableModular12Files({});
        setUnstoppableTotalLines(0);
        setUnstoppableProjectId(null);
        unstoppableProjectIdRef.current = null;
        if (!useDirector) setUnstoppableDirectorMission(null);
        setUnstoppableView('files');
      }
      setUnstoppableQaLoops([]);
      setUnstoppableFileMeta({});
      setUnstoppableSelectedFile('TDD.json');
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
          referenceVaultId: unstoppableVaultId || undefined,
          storyScriptJson: storyScriptJson || undefined,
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
          },
          onModular12Progress: (modularFiles, totalLines) => {
            setUnstoppableFiles({});
            setUnstoppableFileMeta({});
            setUnstoppableModular12Files(modularFiles);
            setUnstoppableTotalLines(totalLines);
            setUnstoppableSelectedFile(prev =>
              Object.prototype.hasOwnProperty.call(modularFiles, prev) ? prev : 'TDD.json'
            );
          },
          onPreviewReady: (bundled, isFinal) => {
            latestBundled = bundled;
            setUnstoppableBundledHtml(bundled);
            setUnstoppableIsFinal(isFinal);
            setUnstoppableView('preview');
          },
          onQALoop: report => setUnstoppableQaLoops(prev => [...prev, report]),
          onProviderChange: label => setUnstoppableProvider(label),
          onWarmupChange: (warming, label) => {
            setUnstoppableWarmingModel(warming);
            setUnstoppableWarmupLabel(warming ? (label || 'Warming Local WebGPU Model...') : '');
          },
          onWave1Start: () => {
            unstoppableWave1StartedRef.current = true;
            unstoppableStartRef.current = Date.now();
            setUnstoppableElapsedMs(0);
            setUnstoppableWarmingModel(false);
            setUnstoppableWarmupLabel('');
          },
        });
        const storedByokNow = getStoredByokConfig();
        const hasExtByokNow = Boolean(storedByokNow);
        if (!isRetry && !hasExtByokNow && buildCost > 0 && result.bundledHtml) {
          deductBuildCredits(buildCost);
        }
        if (result.bundledHtml) {
          recordVerifiedBuild(/\b(multiplayer|gun\.js|netSync|atoms|BabylonAAAKernel)\b/i.test(result.bundledHtml));
        }
        setUnstoppableWarmingModel(false);
        setUnstoppableWarmupLabel('');
        setUnstoppableElapsedMs(result.elapsedMs);
        if (result.modular12Files && Object.keys(result.modular12Files).length >= 12) {
          // Completely purge legacy 9-file state and cached gameplay.js when the 12-file bundle completes
          setUnstoppableFiles({});
          setUnstoppableFileMeta({});
          setUnstoppableModular12Files(result.modular12Files);
          setUnstoppableSelectedFile(prev =>
            Object.prototype.hasOwnProperty.call(result.modular12Files, prev) ? prev : 'TDD.json'
          );
          setUnstoppableBuildSeq(seq => seq + 1);
        }
        if (typeof result.totalGeneratedLines === 'number') {
          setUnstoppableTotalLines(result.totalGeneratedLines);
        }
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
        await syncUnstoppableToStudio(
          result.bundledHtml,
          result.modular12Files && Object.keys(result.modular12Files).length >= 12 ? {} : result.files,
          vision,
          false,
          result.modular12Files
        );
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
      unstoppableVaultId,
      storyScriptJson,
      unstoppableRunning,
      unstoppableBundledHtml,
      syncUnstoppableToStudio,
      checkActiveChallengeBeforeBuild,
      consumeActiveChallengePrompt,
    ]
  );

  const handleSelectReferenceVault = useCallback((vault: ReferenceVaultPreset) => {
    setUnstoppableVaultId(vault.id);
    const matchedGenre = UNSTOPPABLE_GENRE_PRESETS.find(p => p.id === vault.genre);
    if (matchedGenre) setUnstoppablePresetId(matchedGenre.id);
    setUnstoppablePrompt(vault.prompt);
    setStoryScript(null);
    setStoryScriptJson('');
    setStoryExpanded(false);
  }, []);

  const handleExpandStoryScript = useCallback(async () => {
    if (storyGenerating || !unstoppablePrompt.trim()) return;
    setStoryGenerating(true);
    try {
      const res = await generateStoryScript(unstoppablePrompt, {
        referenceVaultId: unstoppableVaultId || undefined,
        onProviderChange: label => setUnstoppableProvider(label),
      });
      setStoryScript(res.script);
      setStoryScriptJson(res.json);
      setStoryExpanded(true);
    } finally {
      setStoryGenerating(false);
    }
  }, [storyGenerating, unstoppablePrompt, unstoppableVaultId]);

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
    const hasExt = Boolean(storedByok) || getTitanModeState().unlimited;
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
    };
    window.addEventListener('keydown', onGlobalEscape);
    return () => window.removeEventListener('keydown', onGlobalEscape);
  }, [changePuterEmailOpen, changeEmailBusy, showAdRewardModal, dismissRewardModalSafe, showCreditsMenu]);

  const handleSwitchStudioSection = useCallback((next: 'fast' | 'unstoppable' | 'chat' | 'challenge') => {
    setStudioSection(next);
    setShowCreditsMenu(false);
    if (next === 'unstoppable') {
      if (!creationType) {
        setCreationType('game');
        localStorage.setItem(CREATION_KEY, 'game');
      }
    } else if (next === 'chat') {
      if (!creationType) {
        setCreationType('app');
        localStorage.setItem(CREATION_KEY, 'app');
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

  const handleBuildFromPlanInGameStudio = useCallback(
    (promptText: string) => {
      const cleanPrompt = promptText.trim();
      if (!cleanPrompt) return;
      setCreationType('game');
      localStorage.setItem(CREATION_KEY, 'game');
      setUnstoppablePrompt(cleanPrompt);
      setUnstoppableView('preview');
      handleSwitchStudioSection('unstoppable');
      void handleRunUnstoppable({ overridePrompt: cleanPrompt });
    },
    [handleSwitchStudioSection, handleRunUnstoppable]
  );

  const handleBuildFromPlanInAppStudio = useCallback(
    (promptText: string) => {
      const cleanPrompt = promptText.trim();
      if (!cleanPrompt) return;
      setCreationType('app');
      localStorage.setItem(CREATION_KEY, 'app');
      handleSwitchStudioSection('fast');
      setSidebarMode('build');
      setActiveTab('build');
      void runGeneration(cleanPrompt, undefined, { skipClarification: true });
    },
    [handleSwitchStudioSection, runGeneration]
  );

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
          sandbox={PREVIEW_3D_IFRAME_SANDBOX}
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

  const handleHostLiveOnPuter = async () => {
    if (puterHostingBusy || !gameCode.trim()) return;
    setPuterHostedError('');
    setPuterHostingBusy(true);
    try {
      const slug = (prompt || 'endlock-project').slice(0, 32);
      const res = await publishProjectToPuterHosting(gameCode, slug);
      if (res.ok && res.url) {
        setPuterHostedUrl(res.url);
      } else {
        setPuterHostedError(res.error || 'Could not publish via Puter Hosting.');
      }
    } finally {
      setPuterHostingBusy(false);
    }
  };

  const renderDay1EntryGate = () => {
    if (!showDay1EntryGate) return null;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="day1-entry-gate-title"
        className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md"
      >
        <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl shadow-slate-950/25 sm:p-8">
          <div className="mb-6 flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-800 shadow-md">
              <Rocket size={22} className="text-amber-400" />
            </div>
            <div className="min-w-0">
              <h2
                id="day1-entry-gate-title"
                className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl"
              >
                {t.welcome.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                {t.welcome.subtitle}
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                <Globe size={14} className="text-indigo-600" />
                <span>{t.welcome.selectLanguage}</span>
              </div>
              <span className="text-[11px] font-semibold text-slate-500">
                {LANGUAGES.find(l => l.code === language)?.nativeLabel || 'English'}
              </span>
            </div>
            <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
              {LANGUAGES.map(lang => {
                const selected = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setLanguage(lang.code)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-indigo-400 bg-indigo-50 text-indigo-900 shadow-xs'
                        : 'border-slate-200/80 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <span aria-hidden="true">{lang.flagEmoji}</span>
                    <span className="truncate">{lang.nativeLabel}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="mt-6 space-y-2">
            <button
              type="button"
              onClick={markOnboardingComplete}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-md shadow-indigo-500/20 transition-all hover:brightness-110 active:scale-[0.99]"
            >
              <span>🚀 Start Building</span>
              <ArrowRight size={16} />
            </button>
            <p className="text-center text-[11px] font-medium text-slate-500">
              No login or API key required — 1,000 free AI builds/day ready right away.
            </p>
          </div>
        </div>
      </div>
    );
  };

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
          <div className="mb-5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 shadow-md shadow-indigo-500/20">
                <ShieldCheck size={22} className="text-white" />
              </div>
              <div className="min-w-0">
                <h2
                  id="puter-mandatory-signin-title"
                  className="text-lg font-extrabold tracking-tight text-slate-900"
                >
                  ☁️ Optional Cloud Sync (Puter.js)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Everything runs automatically in the background — just type what you want to build or plan with no setup or model selection required. Connect your cloud account anytime for optional saves, file uploads, and live hosted links.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPuterAuthPrompted(false)}
              aria-label="Close Cloud Sync dialog"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={16} />
            </button>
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
              Optional Puter.js cloud storage &amp; textures. Guests can close this dialog and build right away.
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
                  {parity.changePuterEmail}
                </h2>
                <p className="text-xs text-slate-500">
                  Update your email or switch Puter.js accounts without losing your current work.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => !changeEmailBusy && setChangePuterEmailOpen(false)}
              aria-label={parity.changePuterEmail}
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
              { id: 'unstoppable', label: '🔥 Unstoppable Engine', subtitle: '(Game Builder)', tour: 'nav-unstoppable' },
              { id: 'fast', label: '💻 App Builder', subtitle: '', tour: 'nav-app-builder' },
              { id: 'challenge', label: `🏆 ${parity.dailyChallengeTitle}`, subtitle: '', tour: 'nav-challenge' },
              { id: 'chat', label: 'Endlock Chat', subtitle: '', tour: 'nav-endlock-chat' },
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
            <span>{hasExternalByokKey ? 'Unlimited · ∞' : `⚡ ${formatCredits(buildCredits)}`}</span>
            {!hasExternalByokKey && buildCredits < 3 && (
              <span className="text-[10.5px] font-bold">
                <span className="hidden lg:inline">· 🎬 {parity.watchFastAdShort}</span>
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
            <span className="hidden xl:inline">{parity.tourLabel}</span>
          </button>

          {/* Interactive Creator 7-Tier Rank Dropdown Pill & Roadmap Popover */}
          <div ref={rankMenuRef} className="relative hidden shrink-0 md:block">
            <button
              type="button"
              onClick={() => {
                setShowRankMenu(v => !v);
                if (showCreditsMenu) setShowCreditsMenu(false);
              }}
              aria-expanded={showRankMenu}
              aria-haspopup="menu"
              title={
                creatorRankEval.nextTier
                  ? parity.rankProgress
                      .replace('{pct}', String(creatorRankEval.progressPct))
                      .replace('{next}', parity.ranks[creatorRankEval.nextTier.id])
                  : parity.rankMax
              }
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-2 py-1 transition-all hover:brightness-105 ${
                isDarkNav
                  ? 'border-slate-800 bg-slate-900/90 hover:border-slate-600'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              } ${creatorRankEval.tier.avatarFrameClass}`}
            >
              <CreatorRankBadge tier={creatorRankEval.tier} language={language} compact />
              <div className="hidden w-14 flex-col gap-0.5 lg:flex">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-700/40">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${creatorRankEval.progressPct}%`,
                      backgroundColor: creatorRankEval.tier.colorHex,
                    }}
                  />
                </div>
                <span className={`text-start text-[8.5px] font-bold tabular-nums leading-none ${isDarkNav ? 'text-slate-400' : 'text-slate-500'}`}>
                  {effectiveCreatorStats.buildsCount} · {creatorRankEval.progressPct}%
                </span>
              </div>
              <ChevronDown
                size={12}
                className={`shrink-0 transition-transform duration-200 ${
                  isDarkNav ? 'text-slate-300' : 'text-slate-500'
                } ${showRankMenu ? 'rotate-180' : ''}`}
              />
            </button>

            {showRankMenu && (() => {
              const rm = RANK_ROADMAP_I18N[language] || RANK_ROADMAP_I18N.en;
              const nextTier = creatorRankEval.nextTier;
              const buildsLeft = nextTier ? Math.max(0, nextTier.buildsMin - effectiveCreatorStats.buildsCount) : 0;
              const playsLeft = nextTier ? Math.max(0, nextTier.playsMin - effectiveCreatorStats.totalPlays) : 0;
              const remixesLeft = nextTier ? Math.max(0, nextTier.remixesMin - effectiveCreatorStats.remixesCount) : 0;
              return (
                <div
                  role="menu"
                  dir={language === 'ar' ? 'rtl' : 'ltr'}
                  className={`absolute end-0 top-full z-[95] mt-2 w-80 overflow-hidden rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl ${
                    isDarkNav
                      ? 'border-slate-700/80 bg-slate-950/92 text-slate-100 shadow-black/60'
                      : 'border-slate-200/90 bg-white/95 text-slate-900 shadow-slate-900/15'
                  }`}
                >
                  {/* Header */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-500/20">
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-70">
                        {rm.roadmapTitle}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <CreatorRankBadge tier={creatorRankEval.tier} language={language} compact />
                        {nextTier && (
                          <span className="text-[10.5px] font-bold text-emerald-500 tabular-nums">
                            {rm.nextRankGift}: +{nextTier.rewardCredits} ⚡
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-sm font-black tabular-nums" style={{ color: creatorRankEval.tier.colorHex }}>
                      {creatorRankEval.progressPct}%
                    </span>
                  </div>

                  {/* Next-Rank Progress & Checklist */}
                  <div className={`mt-3 rounded-xl border p-2.5 ${isDarkNav ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/90'}`}>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span>
                        {nextTier
                          ? parity.rankProgress
                              .replace('{pct}', String(creatorRankEval.progressPct))
                              .replace('{next}', parity.ranks[nextTier.id])
                          : parity.rankMax}
                      </span>
                      {nextTier && (
                        <span className="text-[10px] font-extrabold text-amber-500 tabular-nums">
                          +{nextTier.rewardCredits} {rm.creditsWord}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-500/20">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${creatorRankEval.progressPct}%`,
                          background: nextTier
                            ? `linear-gradient(90deg, ${creatorRankEval.tier.colorHex}, ${nextTier.colorHex})`
                            : creatorRankEval.tier.colorHex,
                        }}
                      />
                    </div>
                    {nextTier && (
                      <ul className="mt-2.5 space-y-1 text-[10.5px]">
                        <li className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            {buildsLeft === 0 ? <CheckCircle2 size={12} className="text-emerald-500" /> : <Lock size={11} className="opacity-50" />}
                            <span>{rm.builds}: <strong className="tabular-nums">{effectiveCreatorStats.buildsCount}/{nextTier.buildsMin}</strong></span>
                          </span>
                          <span className={`font-semibold tabular-nums ${buildsLeft === 0 ? 'text-emerald-500' : 'opacity-65'}`}>
                            {buildsLeft === 0 ? rm.unlocked : rm.remaining.replace('{n}', String(buildsLeft))}
                          </span>
                        </li>
                        {nextTier.playsMin > 0 && (
                          <li className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5">
                              {playsLeft === 0 ? <CheckCircle2 size={12} className="text-emerald-500" /> : <Lock size={11} className="opacity-50" />}
                              <span>{rm.plays}: <strong className="tabular-nums">{effectiveCreatorStats.totalPlays}/{nextTier.playsMin}</strong></span>
                            </span>
                            <span className={`font-semibold tabular-nums ${playsLeft === 0 ? 'text-emerald-500' : 'opacity-65'}`}>
                              {playsLeft === 0 ? rm.unlocked : rm.remaining.replace('{n}', String(playsLeft))}
                            </span>
                          </li>
                        )}
                        {nextTier.remixesMin > 0 && (
                          <li className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5">
                              {remixesLeft === 0 ? <CheckCircle2 size={12} className="text-emerald-500" /> : <Lock size={11} className="opacity-50" />}
                              <span>{rm.remixes}: <strong className="tabular-nums">{effectiveCreatorStats.remixesCount}/{nextTier.remixesMin}</strong></span>
                            </span>
                            <span className={`font-semibold tabular-nums ${remixesLeft === 0 ? 'text-emerald-500' : 'opacity-65'}`}>
                              {remixesLeft === 0 ? rm.unlocked : rm.remaining.replace('{n}', String(remixesLeft))}
                            </span>
                          </li>
                        )}
                        {nextTier.requiresPublishedOrAdvanced && (
                          <li className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5">
                              {effectiveCreatorStats.hasPublishedOrAdvanced ? <CheckCircle2 size={12} className="text-emerald-500" /> : <Lock size={11} className="opacity-50" />}
                              <span>{rm.publishReq}</span>
                            </span>
                            <span className={`font-semibold ${effectiveCreatorStats.hasPublishedOrAdvanced ? 'text-emerald-500' : 'opacity-65'}`}>
                              {effectiveCreatorStats.hasPublishedOrAdvanced ? rm.unlocked : rm.locked}
                            </span>
                          </li>
                        )}
                        {nextTier.requiresTopFeatured && (
                          <li className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5">
                              {effectiveCreatorStats.isTopFeatured ? <CheckCircle2 size={12} className="text-emerald-500" /> : <Lock size={11} className="opacity-50" />}
                              <span>{rm.featuredReq}</span>
                            </span>
                            <span className={`font-semibold ${effectiveCreatorStats.isTopFeatured ? 'text-emerald-500' : 'opacity-65'}`}>
                              {effectiveCreatorStats.isTopFeatured ? rm.unlocked : rm.locked}
                            </span>
                          </li>
                        )}
                      </ul>
                    )}
                  </div>

                  {/* Full 7-Tier Roadmap with Credit Gift Badges & How-to-Reach Subtitles */}
                  <ul className="mt-3 max-h-80 space-y-1.5 overflow-y-auto pe-0.5">
                    {CREATOR_RANK_TIERS.map(tier => {
                      const isUnlocked = tier.order <= creatorRankEval.tier.order;
                      const isCurrent = tier.id === creatorRankEval.tier.id;
                      return (
                        <li
                          key={tier.id}
                          className={`rounded-lg border px-2.5 py-2 text-[11px] transition-colors ${
                            isCurrent
                              ? isDarkNav
                                ? 'border-cyan-400/50 bg-slate-800/90'
                                : 'border-indigo-300 bg-indigo-50/90'
                              : isUnlocked
                                ? isDarkNav
                                  ? 'border-slate-800/80 bg-slate-900/50'
                                  : 'border-slate-100 bg-slate-50/70'
                                : isDarkNav
                                  ? 'border-slate-800/40 bg-slate-900/25 opacity-75'
                                  : 'border-slate-100/80 bg-white/60 opacity-80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                              {isUnlocked ? (
                                <CheckCircle2 size={12} className="shrink-0 text-emerald-500" />
                              ) : (
                                <Lock size={11} className="shrink-0 opacity-55" />
                              )}
                              <span
                                aria-hidden="true"
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: tier.colorHex }}
                              />
                              <span className="truncate font-bold">
                                {tier.order + 1}. {tier.emoji} {parity.ranks[tier.id]}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              {isCurrent && (
                                <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[8.5px] font-extrabold uppercase text-emerald-500">
                                  {rm.current}
                                </span>
                              )}
                              {tier.rewardCredits > 0 ? (
                                <span className={`rounded-full px-1.5 py-0.5 font-extrabold tabular-nums text-[9.5px] ${isUnlocked ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}`}>
                                  +{tier.rewardCredits} {rm.giftSuffix}
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-500/15 px-1.5 py-0.5 text-[9.5px] font-bold opacity-80">
                                  {rm.starterRank}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className={`mt-1 ps-5 text-[10px] leading-snug ${isDarkNav ? 'text-slate-400' : 'text-slate-500'}`}>
                            {rm.howToReach[tier.id]}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })()}
          </div>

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
                title={`${parity.changePuterEmail} (${puterEmail})`}
                aria-label={parity.changePuterEmail}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  isDarkNav
                    ? 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-amber-400/45 hover:text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Mail size={12} className={isDarkNav ? 'text-amber-300' : 'text-indigo-600'} />
                <span className="hidden 2xl:inline">{parity.changePuterEmail}</span>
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
              title="Optional Puter.js cloud sync & cross-device saves"
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all hover:brightness-110 ${
                isDarkNav
                  ? 'bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 text-slate-950'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              <span>☁️ {(RANK_ROADMAP_I18N[language] || RANK_ROADMAP_I18N.en).cloudSyncBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowTitanOSShell(true)}
            title={language === 'ar' ? 'تايتن أو إس الموحد (Ctrl+Shift+Alt+T)' : 'Unified Titan OS Shell (Ctrl+Shift+Alt+T)'}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              isDarkNav
                ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-600'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Cpu size={12} />
            <span>{language === 'ar' ? 'Titan OS' : 'Titan OS'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            title={language === 'ar' ? 'الإعدادات والعقل الهجين المحلي' : 'Settings & Local Hybrid Brain'}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              isDarkNav
                ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-600'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Settings size={12} />
            <span>{language === 'ar' ? 'الإعدادات' : 'Settings'}</span>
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
          onOpenSettings={() => setShowSettings(true)}
          byokProviderLabel={
            byokConfig
              ? getByokProviderLabel(byokConfig.provider)
              : titanMode.unlimited
              ? titanMode.label
              : null
          }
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
                  hasByokKey: Boolean(storedByokReward),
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
        {renderDay1EntryGate()}
        {renderPuterAuthGate()}
        {renderChangePuterEmailModal()}
        <WelcomeModal
          open={showWelcome && hasCompletedOnboarding && !showMandatoryPuterGate && !resolvingSharedApp && !fullScreenPlayerApp}
          onLaunchDemo={handleLaunchDemoShowreel}
        />
        <StudioGuidedTour
          active={!showDay1EntryGate && !showWelcome && !showMandatoryPuterGate && !resolvingSharedApp && !fullScreenPlayerApp && tourOpen}
          replayNonce={tourReplayNonce}
          studioSection={studioSection}
          onSwitchSection={handleSwitchStudioSection}
          onComplete={() => setTourOpen(false)}
          language={language}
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
  const completedTwelveCount = THIRTY_TWO_PROJECT_FILES.filter(
    f =>
      Boolean(OPFSVirtualFileSystem.getManifestEntry(f)) ||
      (typeof unstoppableModular12Files[f] === 'string' && unstoppableModular12Files[f].length > 0)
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
        studioSection === 'unstoppable' ? 'bg-slate-950 text-slate-100' : 'bg-[var(--studio-bg)] text-[var(--studio-text)]'
      } ${transitioning ? 'opacity-0' : 'opacity-100'}`}
    >
      {renderMainNavHeader()}

      <div className={studioSection === 'chat' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
        <EndlockChatWorkspace
          language={language}
          onSendToBuilder={(portalPrompt, targetMode) => {
            if (targetMode === 'game') {
              handleBuildFromPlanInGameStudio(portalPrompt);
            } else {
              handleSwitchStudioSection('fast');
              setPrompt(portalPrompt);
              setActiveTab('build');
            }
          }}
        />
      </div>

      <div className={studioSection === 'chat' ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}>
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
                Babylon.js WebGPU · Havok WASM · 7 AAA Engines · 12-file autonomous build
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
                          await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false, unstoppableModular12Files);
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
              <ReferenceSearchPill
                mode="game"
                lang={language === 'ar' ? 'ar' : 'en'}
                disabled={unstoppableRunning || isUnstoppableChallengeLocked}
                compact
                onApplyReference={(generatedPrompt) => {
                  setUnstoppablePrompt(generatedPrompt);
                }}
              />
              <textarea
                id="unstoppable-concept"
                rows={4}
                value={unstoppablePrompt}
                onChange={e => {
                  setUnstoppablePrompt(e.target.value);
                  if (unstoppableVaultId) setUnstoppableVaultId('');
                }}
                dir={unstoppableVoice.isRtlVoice && !unstoppablePrompt ? 'rtl' : 'auto'}
                disabled={unstoppableRunning || isUnstoppableChallengeLocked}
                placeholder="Describe your AAA 3D game world, camera feel, mechanics, AI tactics, progression, and HUD..."
                className="w-full resize-none rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:border-amber-500/30 disabled:opacity-60"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 text-[11px]">
                  {unstoppableVoice.isRecording ? (
                    <span className="flex items-center gap-1.5 font-medium text-rose-400">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
                      </span>
                      <span className="truncate">
                        {unstoppableVoice.interimText
                          ? unstoppableVoice.interimText
                          : `Listening (${unstoppableVoice.activeVoiceOption.nativeLabel})...`}
                      </span>
                    </span>
                  ) : unstoppableVoice.voiceError ? (
                    <span className="text-amber-300">{unstoppableVoice.voiceError}</span>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <select
                    value={unstoppableVoice.activeVoiceOption.bcp47}
                    onChange={e => unstoppableVoice.setVoiceLanguage(e.target.value)}
                    disabled={unstoppableRunning || isUnstoppableChallengeLocked}
                    aria-label="Voice dictation language (11 languages)"
                    title="Select 11-language voice locale"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] font-bold text-slate-200 transition-colors hover:border-cyan-400/60 hover:text-white focus:outline-none disabled:opacity-40"
                  >
                    {unstoppableVoice.voiceOptions.map(opt => (
                      <option key={opt.bcp47} value={opt.bcp47}>
                        {opt.shortLabel}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={unstoppableVoice.toggleRecording}
                    disabled={unstoppableRunning || isUnstoppableChallengeLocked}
                    aria-label={unstoppableVoice.isRecording ? 'Stop voice input' : 'Speak game prompt'}
                    title={unstoppableVoice.isRecording ? 'Stop voice input' : `Speak game prompt (${unstoppableVoice.activeVoiceOption.nativeLabel})`}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold transition-all disabled:opacity-40 ${
                      unstoppableVoice.isRecording
                        ? 'border-rose-400/80 bg-rose-500/20 text-rose-200'
                        : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:border-cyan-400 hover:bg-cyan-500/20'
                    }`}
                  >
                    {unstoppableVoice.isRecording ? <MicOff size={12} /> : <Mic size={12} />}
                    <span>{unstoppableVoice.isRecording ? 'Listening' : 'Voice'}</span>
                  </button>
                </div>
              </div>

              {/* Compact 🎮 Play & Feel Like... Pill Picker (15 Pre-Warmed Reference Vault Configs) */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-amber-200">🎮 {parity.playAndFeelLike}</span>
                  {(() => {
                    const activeVault = matchReferenceVaultPreset(unstoppablePrompt, unstoppableVaultId || undefined);
                    return activeVault ? (
                      <span className="truncate text-[10px] font-medium text-emerald-300 tabular-nums">
                        FOV {activeVault.cameraFOV} · Dist {activeVault.cameraDistance} · HitStop {activeVault.hitStopMs}ms
                      </span>
                    ) : null;
                  })()}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {REFERENCE_VAULT_PRESETS.map(vault => {
                    const active = unstoppableVaultId === vault.id;
                    return (
                      <button
                        key={vault.id}
                        type="button"
                        disabled={unstoppableRunning || isUnstoppableChallengeLocked}
                        onClick={() => handleSelectReferenceVault(vault)}
                        title={`${vault.name} — ${vault.summary}`}
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors disabled:opacity-45 ${
                          active
                            ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-100 shadow-xs shadow-emerald-500/20'
                            : 'border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-amber-400/50 hover:text-white'
                        }`}
                      >
                        <span>{vault.emoji}</span>
                        <span>{vault.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Non-Blocking 📖 3-Act Story Co-Writer Card (STORY_SCRIPT.json + Prosody Tags) */}
              {(storyScript || (shouldOfferStoryCoWriter(unstoppablePrompt) && storyDismissedForPrompt !== unstoppablePrompt.trim())) && (
                <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-500/10 via-slate-950/90 to-rose-500/10 p-3 text-xs">
                  {!storyScript ? (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <p className="leading-snug text-amber-100">
                        📖 {parity.storyCoWriterPrompt}
                      </p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={storyGenerating || unstoppableRunning}
                          onClick={() => void handleExpandStoryScript()}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/60 bg-amber-400/20 px-2.5 py-1 text-[11px] font-bold text-amber-100 transition-colors hover:bg-amber-400/30 disabled:opacity-50"
                        >
                          {storyGenerating ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                          <span>{storyGenerating ? parity.storyWriting : parity.storyExpandBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStoryDismissedForPrompt(unstoppablePrompt.trim())}
                          className="rounded-lg border border-slate-700/80 px-1.5 py-1 text-slate-400 hover:text-white"
                          aria-label="Dismiss story co-writer"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate font-bold text-amber-200">📖 {storyScript.title} · STORY_SCRIPT.json attached</div>
                          <div className="truncate text-[10px] text-slate-400">
                            Hero: {storyScript.hero.name} vs Rival: {storyScript.rival.name}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setStoryExpanded(prev => !prev)}
                            className="rounded-lg border border-slate-700 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-amber-400/50"
                          >
                            {storyExpanded ? 'Hide' : 'View Acts'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStoryScript(null);
                              setStoryScriptJson('');
                              setStoryExpanded(false);
                            }}
                            className="rounded-lg border border-slate-700 px-1.5 py-0.5 text-slate-400 hover:text-rose-300"
                            aria-label="Remove story script"
                          >
                            <X size={11} />
                          </button>
                        </div>
                      </div>
                      {storyExpanded && (
                        <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg border border-slate-800/80 bg-slate-950/80 p-2.5 text-[11px]">
                          <p className="italic text-slate-300">{storyScript.logline}</p>
                          <div className="rounded border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-100">
                            <span className="font-bold">Rival ({storyScript.rival.name}):</span> {storyScript.rival.backstory}{' '}
                            <span className="font-mono text-[10px] text-amber-300">{storyScript.rival.catchphraseTag}</span>{' '}
                            “{storyScript.rival.catchphrase}”
                          </div>
                          {storyScript.acts.map(act => (
                            <div key={act.act} className="space-y-1 border-t border-slate-800 pt-1.5">
                              <div className="font-bold text-cyan-200">Act {act.act}: {act.title}</div>
                              <div className="text-[10px] text-amber-300">Twist: {act.twist}</div>
                              {act.beats.map(beat => (
                                <div key={beat.id} className="pl-2 text-[10px] text-slate-300">
                                  <span className="font-semibold text-white">{beat.speaker}</span>{' '}
                                  <span className="font-mono text-emerald-300">{beat.prosodyTag}</span>: “{beat.dialogue}”
                                  <span className="ml-1 text-slate-500">[{beat.cameraCue}]</span>
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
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
                    {hasExternalByokKey ? 'Unlimited · ∞' : `⚡ ${formatCredits(buildCredits)} wallet`}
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
                    🎬 {parity.watchFastAd}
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
                      ? unstoppableWarmingModel
                        ? 'Warming Local WebGPU Model…'
                        : 'Building 12-File AAA Game…'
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

            {(unstoppableRunning || unstoppableElapsedMs > 0 || unstoppableProvider || unstoppableWarmingModel) && (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 tabular-nums">
                {unstoppableWarmingModel ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
                    <Loader2 size={12} className="animate-spin" />
                    {unstoppableWarmupLabel || 'Warming Local WebGPU Model...'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-200 font-mono">
                    <Clock size={12} className="text-slate-400" />
                    {formatElapsed(unstoppableElapsedMs)}
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span>
                  {`${completedTwelveCount}/${THIRTY_TWO_PROJECT_FILES.length} files`}
                </span>
                {unstoppableTotalLines > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-300 font-mono">{unstoppableTotalLines.toLocaleString()} lines</span>
                  </>
                )}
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
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={unstoppableRunning}
                    onClick={() => void handleRunUnstoppable()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-rose-500 disabled:opacity-40"
                  >
                    <RotateCcw size={12} />
                    <span>Retry (0 credits charged)</span>
                  </button>
                  {!hasExternalByokKey && (/credit|balance|insufficient|needs\s+\d/i.test(unstoppableError) || requiredRewardCost !== null) && (
                    <button
                      type="button"
                      onClick={handleOpenRewardModal}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-emerald-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 transition-all hover:brightness-110"
                    >
                      <span>🎬 {parity.watchFastAd}</span>
                    </button>
                  )}
                </div>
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

          {/* Right Live Preview & 12-File Explorer */}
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
                  <span>
                    {completedTwelveCount > 0
                      ? `32 Files (${completedTwelveCount}/${THIRTY_TWO_PROJECT_FILES.length})`
                      : `${completedTwelveCount}/${THIRTY_TWO_PROJECT_FILES.length} Files`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnstoppableView('plan')}
                  title="Open Dedicated Plan Workspace (0 Credits)"
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    unstoppableView === 'plan'
                      ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/45'
                      : 'text-amber-300/80 hover:bg-amber-500/10 hover:text-amber-200'
                  }`}
                >
                  <Lightbulb size={13} />
                  <span>Plan</span>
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
                      await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false, unstoppableModular12Files);
                    }
                    setShowGitHubModal(true);
                  }}
                  onOpenSecrets={() => setShowSecretsModal(true)}
                  onCopyLiveLink={async () => {
                    if (unstoppableBundledHtml) {
                      await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false, unstoppableModular12Files);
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
                    await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false, unstoppableModular12Files);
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
                    await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false, unstoppableModular12Files);
                    setShowPublish(true);
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-emerald-500 via-cyan-500 to-violet-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-md shadow-cyan-500/20 transition-all hover:brightness-110 disabled:opacity-40"
                >
                  <Rocket size={12} />
                  <span>Publish</span>
                </button>
              </div>
              {versionHistory.length > 0 && (
                <div className="flex w-full items-center gap-1.5 overflow-x-auto border-t border-slate-800/80 pt-1.5">
                  <button
                    type="button"
                    onClick={handleUndoEdit}
                    disabled={!canTimelineUndo || unstoppableRunning}
                    title="Undo snapshot (0 credits)"
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-400 disabled:opacity-35"
                  >
                    <Undo2 size={11} />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRedoEdit}
                    disabled={!canTimelineRedo || unstoppableRunning}
                    title="Redo snapshot (0 credits)"
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-400 disabled:opacity-35"
                  >
                    <Redo2 size={11} />
                    <span>Redo</span>
                  </button>
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {versionHistory.map((snap, idx) => {
                      const isCur = idx === activeTimelineIndex;
                      return (
                        <button
                          key={snap.id}
                          type="button"
                          onClick={() => handleRestoreVersion(snap)}
                          disabled={isCur || unstoppableRunning}
                          title={`v${snap.version}: ${snap.prompt || 'Snapshot'}`}
                          className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums transition-all ${
                            isCur
                              ? 'bg-cyan-500 text-slate-950'
                              : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400 hover:text-white'
                          }`}
                        >
                          v{snap.version}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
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

            <div ref={unstoppablePreviewWrapRef} className={unstoppableView === 'preview' ? 'relative min-h-0 flex-1 bg-slate-950' : 'hidden'}>
                {unstoppableBundledHtml ? (
                  <PreviewFrame
                    key={`unstoppable-live-preview-${unstoppableBuildSeq}`}
                    code={unstoppableBundledHtml}
                    files={unstoppableVirtualFiles}
                    creatorFiles={creatorFiles}
                    loading={unstoppableRunning && Boolean(unstoppableBundledHtml)}
                    hasGenerated={true}
                    creationType="game"
                    onPublish={async () => {
                      await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false, unstoppableModular12Files);
                      setShowPublish(true);
                    }}
                    onRetry={() => void handleRunUnstoppable()}
                    hasError={false}
                    prompt={unstoppablePrompt}
                    projectId={unstoppableProjectId ?? currentProjectId}
                    creatorRank={activeCreatorRankPayload}
                    onLiveMutationSnapshot={(summary) => {
                      if (!unstoppableBundledHtml) return;
                      recordVersionSnapshot(
                        unstoppableProjectIdRef.current || 'unstoppable_session',
                        {
                          prompt: `Tweak: ${summary}`,
                          code: unstoppableBundledHtml,
                          files: (unstoppableVirtualFiles || unstoppableFiles) as VirtualFiles,
                        }
                      );
                    }}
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
            <div className={unstoppableView === 'plan' ? 'min-h-0 flex-1 overflow-hidden bg-[#F8FAFC]' : 'hidden'}>
              <PlanTab
                creationType="game"
                planMessages={planMessages}
                onPlanMessagesChange={nextPlan => {
                  updatePlan(nextPlan);
                  if (currentProjectIdRef.current) {
                    updateProjectPlanMessages(currentProjectIdRef.current, nextPlan);
                  }
                }}
                onBuildInGameStudio={handleBuildFromPlanInGameStudio}
                onBuildInAppStudio={handleBuildFromPlanInAppStudio}
                existingFiles={unstoppableVirtualFiles}
                builderBusy={loading || unstoppableRunning}
              />
            </div>
            <div className={unstoppableView === 'files' ? 'flex min-h-0 flex-1 overflow-hidden' : 'hidden'}>
                <aside className="w-56 shrink-0 overflow-y-auto border-r border-slate-800 bg-slate-900/50 py-2">
                  {THIRTY_TWO_PROJECT_FILES.map((fname: ThirtyTwoProjectFileName, idx) => {
                    const opfsMeta = OPFSVirtualFileSystem.getManifestEntry(fname);
                    const modContent = unstoppableModular12Files[fname];
                    const lineCnt = opfsMeta?.lineCount ?? (typeof modContent === 'string' && modContent.length > 0 ? modContent.split('\n').length : 0);
                    const hasContent = lineCnt > 0;
                    const active = unstoppableSelectedFile === fname;
                    const statusLabel = hasContent
                      ? `${lineCnt.toLocaleString()}L`
                      : unstoppableRunning
                        ? 'Building'
                        : 'Pending';
                    return (
                      <button
                        key={fname}
                        type="button"
                        onClick={() => setUnstoppableSelectedFile(fname)}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                          active
                            ? 'bg-slate-800 text-white font-semibold'
                            : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                        }`}
                      >
                        <span className="truncate font-mono text-[11px]">
                          <span className="mr-1.5 text-slate-600 tabular-nums">{idx + 1}.</span>
                          {fname}
                        </span>
                        <span
                          className={`shrink-0 text-[10px] tabular-nums ${
                            hasContent
                              ? 'text-emerald-400'
                              : unstoppableRunning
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
                  {(() => {
                    const opfsMeta = OPFSVirtualFileSystem.getManifestEntry(unstoppableSelectedFile);
                    const selectedCode = unstoppableModular12Files[unstoppableSelectedFile] || '';
                    const selectedLines = opfsMeta?.lineCount ?? (selectedCode ? selectedCode.split('\n').length : 0);
                    const selectedSource = selectedLines > 0 ? 'OPFSVirtualFileSystem · Virtualized60FPSCodeViewer' : undefined;
                    return (
                      <>
                        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 px-4 py-2 text-xs text-slate-400">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="font-mono font-semibold text-slate-100">{unstoppableSelectedFile}</span>
                            {selectedLines > 0 ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{selectedLines.toLocaleString()} lines</span>
                              </>
                            ) : null}
                            {selectedSource && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{selectedSource}</span>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!selectedLines}
                            onClick={async () => {
                              const text = opfsMeta ? await OPFSVirtualFileSystem.readFile(unstoppableSelectedFile) : selectedCode;
                              if (!text) return;
                              void copyTextToClipboard(text);
                              setUnstoppableCopiedFile(true);
                              window.setTimeout(() => setUnstoppableCopiedFile(false), 1600);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-700 hover:text-white disabled:opacity-40"
                          >
                            {unstoppableCopiedFile ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                            <span>{unstoppableCopiedFile ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                        <VirtualizedOpfsCodePane
                          fileName={unstoppableSelectedFile}
                          fallbackCode={selectedCode}
                          lineCountHint={selectedLines}
                        />
                      </>
                    );
                  })()}
                </div>
              </div>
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
                    {parity.dailyChallengeArena}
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
                        await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false, unstoppableModular12Files);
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
                                <div className="flex items-center gap-1.5 truncate text-[11px] text-slate-500">
                                  <span className="truncate">by {entry.creator}</span>
                                  <CreatorRankBadge tier={resolveEntryCreatorRank(entry.creator)} language={language} compact />
                                </div>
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
                      const creatorTier = resolveEntryCreatorRank(project.creator);
                      return (
                        <article
                          key={project.id}
                          className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 hover:-translate-y-0.5 ${
                            creatorTier.isFeaturedPlacement
                              ? 'border-amber-400 ring-1 ring-amber-300/70 shadow-md shadow-amber-500/20'
                              : frameClass
                          }`}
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
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                              <span>
                                by <span className="font-medium text-slate-700">{project.creator}</span>
                                {own && <span className="ml-1 font-semibold text-emerald-700">(You)</span>}
                              </span>
                              <CreatorRankBadge tier={creatorTier} language={language} compact showFeatured />
                              <span aria-hidden="true">·</span>
                              <span>{project.views || 0} plays</span>
                            </div>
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
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                <span>by {e.creator}</span>
                                <CreatorRankBadge tier={resolveEntryCreatorRank(e.creator)} language={language} compact />
                                <span>· <span className="font-bold text-slate-900 tabular-nums">{net} votes</span></span>
                              </div>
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
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span>
                                      {entry.creator}
                                      {own && <span className="ml-1.5 font-semibold text-emerald-700">(You)</span>}
                                    </span>
                                    <CreatorRankBadge tier={resolveEntryCreatorRank(entry.creator)} language={language} compact />
                                  </div>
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
            hasByokKey={hasExternalByokKey}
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

          {puterHostedUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs text-emerald-900">
              <span className="truncate font-semibold">
                Live Puter Hosting URL:{' '}
                <a href={puterHostedUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  {puterHostedUrl}
                </a>
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void navigator.clipboard?.writeText(puterHostedUrl)}
                  className="rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  Copy URL
                </button>
                <button
                  type="button"
                  onClick={() => setPuterHostedUrl('')}
                  aria-label="Dismiss hosted URL"
                  className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
                >
                  <X size={12} />
                </button>
              </div>
            </div>
          )}

          {puterHostedError && (
            <div className="flex items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-3.5 py-1.5 text-xs text-red-800">
              <span className="truncate">{puterHostedError}</span>
              <button type="button" onClick={() => setPuterHostedError('')} className="rounded p-0.5 hover:bg-red-100">
                <X size={12} />
              </button>
            </div>
          )}

          {/* 100% Laptop / PC Workstation Mode gate on phones (generated apps remain 100% mobile-responsive) */}
          <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-950 px-6 text-center text-slate-100 md:hidden">
            <div className="flex max-w-sm flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl shadow-black/50 backdrop-blur-xl">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/35 bg-indigo-500/15 text-indigo-300">
                <Monitor size={24} />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold tracking-tight text-white">
                  {language === 'ar'
                    ? 'مطلوب حاسوب محمول أو مكتبي'
                    : 'Desktop / PC Workstation Required'}
                </h2>
                <p className="text-xs leading-relaxed text-slate-300">
                  {language === 'ar'
                    ? 'يعمل محرر البناء بمحرك WebGPU وذاكرة OPFS على أجهزة الكمبيوتر واللابتوب. تظل التطبيقات والألعاب التي تنشئها متجاوبة 100% مع الهواتف ويمكنك معاينتها من خلال أزرار العرض داخل المحرر.'
                    : 'The Studio Builder Workstation runs on Desktop & Laptop hardware for WebGPU Neural AI and OPFS NVMe speed. Generated apps remain 100% mobile-responsive with built-in Desktop, Tablet, and Mobile preview viewports on PC.'}
                </p>
              </div>
            </div>
          </div>

          {/* Workspace toolbar — Zero-Unmount 6-Tab Matrix + 1-Click 4-Mode Viewport Switcher */}
          <div className="relative z-20 flex flex-wrap shrink-0 items-center gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur-md">
            <div className="flex items-center gap-0.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              {(
                [
                  { id: 'preview' as const, label: t.toolbar.preview, icon: Monitor },
                  { id: 'plan' as const, label: language === 'ar' ? 'التخطيط' : 'Plan', icon: Lightbulb },
                  { id: 'data' as const, label: language === 'ar' ? 'البيانات' : 'Data & Schema', icon: Database },
                  { id: 'workflows' as const, label: language === 'ar' ? 'سير العمل' : 'Workflows', icon: GitBranch },
                  { id: 'files' as const, label: language === 'ar' ? 'الملفات' : 'Files', icon: FolderTree },
                  { id: 'code' as const, label: t.toolbar.code, icon: Code2 },
                ] as const
              ).map(tabItem => {
                const TabIcon = tabItem.icon;
                const isSelected =
                  tabItem.id === 'plan'
                    ? activeTab === 'plan' || (activeTab === 'build' && workspaceView === 'plan')
                    : activeTab === 'build' && workspaceView === tabItem.id;
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    data-tour={tabItem.id === 'code' && !isSelected ? 'code-xray' : undefined}
                    onClick={() => {
                      setActiveTab('build');
                      setWorkspaceView(tabItem.id);
                    }}
                    className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                      isSelected
                        ? 'bg-white text-indigo-700 shadow-2xs ring-1 ring-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <TabIcon size={13} className={tabItem.id === 'plan' ? 'text-amber-600' : ''} />
                    <span>{tabItem.label}</span>
                    {tabItem.id === 'files' && orderedFilePaths.length > 0 && (
                      <span className="text-[10px] font-bold tabular-nums text-indigo-600">
                        ({orderedFilePaths.length})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {hasGenerated && gameCode.trim().length > 0 && (
              <button
                type="button"
                disabled={puterHostingBusy}
                onClick={() => void handleHostLiveOnPuter()}
                title="Publish live shareable URL via Puter.js Hosting (0 AI tokens)"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-2.5 py-1.5 text-xs font-bold text-cyan-800 transition-colors hover:bg-cyan-100 disabled:opacity-60"
              >
                {puterHostingBusy ? <Loader2 size={12} className="animate-spin" /> : <Globe size={12} />}
                <span className="hidden md:inline">{puterHostingBusy ? 'Hosting...' : 'Host Live'}</span>
              </button>
            )}

            {hasGenerated && versionHistory.length > 0 && (
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={handleUndoEdit}
                  disabled={!canTimelineUndo || loading}
                  title="Undo snapshot (<0.1s, 0 credits)"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-35"
                >
                  <Undo2 size={12} />
                </button>
                <button
                  type="button"
                  onClick={handleRedoEdit}
                  disabled={!canTimelineRedo || loading}
                  title="Redo snapshot (<0.1s, 0 credits)"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-35"
                >
                  <Redo2 size={12} />
                </button>
                <div className="flex max-w-[220px] items-center gap-1 overflow-x-auto px-0.5">
                  {versionHistory.map((snap, idx) => {
                    const isCurrent = idx === activeTimelineIndex;
                    return (
                      <button
                        key={snap.id}
                        type="button"
                        onClick={() => handleRestoreVersion(snap)}
                        disabled={loading || isCurrent}
                        title={`v${snap.version}: ${snap.prompt || 'Snapshot'} (instant restore)`}
                        className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums transition-all ${
                          isCurrent
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                        }`}
                      >
                        v{snap.version}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 1-Click 4-Mode Viewport Switcher (Desktop 1920×1080 / Tablet 1024×1366 / Mobile 375×812 / Fullscreen) */}
            {activeTab === 'build' && workspaceView === 'preview' && (
              <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100 p-0.5">
                {[
                  { id: 'desktop' as const, label: '1920×1080', shortLabel: 'Desktop', icon: Monitor },
                  { id: 'tablet' as const, label: '1024×1366', shortLabel: 'Tablet', icon: Tablet },
                  { id: 'mobile' as const, label: '375×812', shortLabel: 'Mobile', icon: Smartphone },
                ].map(vp => {
                  const VpIcon = vp.icon;
                  const active = previewDevice === vp.id;
                  return (
                    <button
                      key={vp.id}
                      type="button"
                      onClick={() => {
                        setPreviewDevice(vp.id);
                      }}
                      title={`${vp.shortLabel} (${vp.label})`}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold tabular-nums transition-all ${
                        active
                          ? 'bg-white text-indigo-700 shadow-2xs ring-1 ring-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <VpIcon size={12} />
                      <span className="hidden xl:inline">{vp.shortLabel}</span>
                      <span className="hidden 2xl:inline text-[10px] text-slate-400">{vp.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  title={isFullscreen ? t.toolbar.exitFullscreen : t.toolbar.fullscreen}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                    isFullscreen
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {isFullscreen ? <Minimize size={12} /> : <Maximize size={12} />}
                </button>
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
                  buildCredits < 3 && !hasExternalByokKey
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                <Zap size={12} className="text-emerald-600" fill="currentColor" />
                <span className="tabular-nums">
                  {hasExternalByokKey
                    ? titanMode.unlimited
                      ? `${titanMode.tier === 'agency' ? 'Agency' : 'Pro'} · ∞`
                      : 'Unlimited · ∞'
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
                          {hasExternalByokKey
                            ? `Unlimited (∞) · ${titanMode.label}`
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
                        <span>🎬 {parity.watchFastAd}</span>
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
                    {/* Creator Rank Progression Card */}
                    <div className={`rounded-lg border border-slate-200 bg-white px-2.5 py-2 ${creatorRankEval.tier.avatarFrameClass}`}>
                      <div className="flex items-center justify-between gap-2">
                        <CreatorRankBadge tier={creatorRankEval.tier} language={language} compact />
                        <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                          {effectiveCreatorStats.buildsCount} · {effectiveCreatorStats.totalPlays} ▶
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${creatorRankEval.progressPct}%`, backgroundColor: creatorRankEval.tier.colorHex }}
                        />
                      </div>
                      <div className="mt-1 text-[10px] font-medium text-slate-600">
                        {creatorRankEval.nextTier
                          ? parity.rankProgress
                              .replace('{pct}', String(creatorRankEval.progressPct))
                              .replace('{next}', `${parity.ranks[creatorRankEval.nextTier.id]} (+${creatorRankEval.nextTier.rewardCredits} ⚡)`)
                          : parity.rankMax}
                      </div>
                    </div>
                    {isPuterAccountVerified && (
                      <button
                        type="button"
                        onClick={openChangePuterEmailModal}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-50"
                      >
                        <Mail size={11} />
                        <span>✉️ {parity.changePuterEmail}</span>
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
              <button
                type="button"
                onClick={() => {
                  setActiveTab('build');
                  setWorkspaceView('plan');
                }}
                title="Open Dedicated Plan Workspace (0 Credits)"
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
                  activeTab === 'plan' || (activeTab === 'build' && workspaceView === 'plan')
                    ? 'border-amber-300 bg-amber-100 text-amber-900'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300 hover:bg-amber-100'
                }`}
              >
                <Lightbulb size={12} className="text-amber-600" />
                <span className="hidden lg:inline">Plan</span>
              </button>
              <LanguageSwitcher variant="header" />
            </div>
          </div>

          {/* Error banner with retry & credit top-up */}
          {error && (
            <div className="border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-rose-900">
              <div className="flex flex-wrap items-center gap-2.5">
                <AlertCircle size={17} className="shrink-0 text-rose-600" />
                <p className="min-w-[200px] flex-1 text-xs font-medium text-rose-900">{error}</p>
                {!hasExternalByokKey && (/credit|balance|insufficient|needs\s+\d/i.test(error) || requiredRewardCost !== null) && (
                  <button
                    type="button"
                    onClick={handleOpenRewardModal}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition-all hover:brightness-110"
                  >
                    <span>🎬 {parity.watchFastAd}</span>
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
            </div>
          )}

          {/* Tab content */}
          <div className="relative flex-1 overflow-hidden">
                <div
                  className={
                    activeTab === 'build' && workspaceView === 'preview'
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
                          ? 'w-[1024px] max-w-full overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-xl shadow-slate-900/10'
                          : 'w-[375px] max-w-full overflow-hidden rounded-[26px] border-4 border-slate-300 bg-white shadow-xl shadow-slate-900/15'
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
                                  dir={lobbyVoice.voiceLang === 'ar-SA' && !prompt ? 'rtl' : 'auto'}
                                  disabled={lobbyChallengeLocked}
                                  onChange={e => setPrompt(e.target.value)}
                                  onKeyDown={e => {
                                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !lobbyChallengeLocked) {
                                      e.preventDefault();
                                      if (lobbyVoice.isRecording) lobbyVoice.stopRecording();
                                      launchLobbyBuild();
                                    }
                                  }}
                                  placeholder="e.g. A clean SaaS revenue dashboard with live charts, Kanban deal board, and CSV export..."
                                  className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15 disabled:cursor-not-allowed disabled:opacity-60"
                                />

                                {(lobbyVoice.isRecording || lobbyVoice.voiceError) && (
                                  <div className="mt-1.5 flex items-center gap-2 text-xs">
                                    {lobbyVoice.isRecording ? (
                                      <span className="flex items-center gap-1.5 font-medium text-red-600">
                                        <span className="relative flex h-2 w-2">
                                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                                          <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600" />
                                        </span>
                                        <span className="truncate">
                                          {lobbyVoice.interimText
                                            ? lobbyVoice.interimText
                                            : lobbyVoice.voiceLang === 'ar-SA'
                                            ? 'جاري الاستماع (العربية)...'
                                            : 'Listening (EN)...'}
                                        </span>
                                      </span>
                                    ) : (
                                      <span className="font-medium text-amber-600">{lobbyVoice.voiceError}</span>
                                    )}
                                  </div>
                                )}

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
                                  <div className="flex items-center gap-2">
                                    <select
                                      value={lobbyVoice.activeVoiceOption.bcp47}
                                      onChange={e => lobbyVoice.setVoiceLanguage(e.target.value)}
                                      disabled={loading || lobbyChallengeLocked}
                                      aria-label="Voice recognition language (11 languages)"
                                      title="Select 11-language voice dictation locale"
                                      className="rounded-lg border border-sky-200 bg-sky-50 px-2 py-1.5 text-[11px] font-bold text-sky-700 transition-colors hover:bg-sky-100 focus:outline-none disabled:opacity-40"
                                    >
                                      {lobbyVoice.voiceOptions.map(opt => (
                                        <option key={opt.bcp47} value={opt.bcp47}>
                                          {opt.shortLabel}
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      onClick={lobbyVoice.toggleRecording}
                                      disabled={loading || lobbyChallengeLocked}
                                      aria-label={lobbyVoice.isRecording ? 'Stop voice input' : 'Speak app prompt'}
                                      title={lobbyVoice.isRecording ? 'Stop voice input' : `Speak prompt (${lobbyVoice.activeVoiceOption.nativeLabel})`}
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all disabled:opacity-40 ${
                                        lobbyVoice.isRecording
                                          ? 'border-red-300 bg-red-50 text-red-600'
                                          : 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100'
                                      }`}
                                    >
                                      {lobbyVoice.isRecording ? <MicOff size={14} /> : <Mic size={14} />}
                                      <span>{lobbyVoice.isRecording ? 'Listening' : 'Speak'}</span>
                                    </button>
                                    <p className="text-xs text-slate-500 tabular-nums">
                                      {lobbyVibes.length + lobbyFeatures.length > 0
                                        ? `${lobbyVibes.length + lobbyFeatures.length} selected · Ctrl+Enter to build`
                                        : 'Pick any vibe or feature · Ctrl+Enter to build'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={!prompt.trim() || loading || lobbyChallengeLocked}
                                    onClick={() => {
                                      if (lobbyVoice.isRecording) lobbyVoice.stopRecording();
                                      launchLobbyBuild();
                                    }}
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
                        creatorRank={activeCreatorRankPayload}
                        onOptimizePrompt={(optPrompt) =>
                          void runGeneration(optPrompt, undefined, { skipClarification: true })
                        }
                        onSelect3DMesh={handleSelect3DMesh}
                        onLiveMutationSnapshot={(summary) => {
                          if (!gameCode) return;
                          recordVersionSnapshot(
                            currentProjectIdRef.current || 'unsaved_session',
                            { prompt: `Tweak: ${summary}`, code: gameCode, files: virtualFiles }
                          );
                        }}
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
                <div
                  className={
                    activeTab === 'build' && workspaceView === 'data'
                      ? 'h-full min-h-0 overflow-hidden'
                      : 'hidden'
                  }
                >
                  <DataAndSchemaPanel
                    files={displayFiles}
                    promptContext={prompt || lastPrompt}
                    isRtl={language === 'ar'}
                    onUpdateFileContent={handleHotReloadFile}
                    onOpenCodeFile={filePath => {
                      setSelectedFilePath(filePath);
                      setActiveTab('build');
                      setWorkspaceView('code');
                    }}
                  />
                </div>
                <div
                  className={
                    activeTab === 'build' && workspaceView === 'workflows'
                      ? 'h-full min-h-0 overflow-hidden'
                      : 'hidden'
                  }
                >
                  <WorkflowsPanel
                    files={displayFiles}
                    isRtl={language === 'ar'}
                    onOpenCodeFile={filePath => {
                      setSelectedFilePath(filePath);
                      setActiveTab('build');
                      setWorkspaceView('code');
                    }}
                  />
                </div>
                <div
                  className={
                    activeTab === 'build' && workspaceView === 'files'
                      ? 'h-full min-h-0 overflow-hidden'
                      : 'hidden'
                  }
                >
                  <FilesExplorerPanel
                    files={displayFiles}
                    selectedFilePath={activeFileKey}
                    onSelectFilePath={setSelectedFilePath}
                    onOpenInCodeEditor={filePath => {
                      setSelectedFilePath(filePath);
                      setActiveTab('build');
                      setWorkspaceView('code');
                    }}
                    isRtl={language === 'ar'}
                  />
                </div>
                <div
                  className={
                    activeTab === 'build' && workspaceView === 'code'
                      ? 'h-full min-h-0 overflow-hidden'
                      : 'hidden'
                  }
                >
                  <CodeEditor
                    files={displayFiles}
                    selectedFilePath={activeFileKey}
                    onSelectFilePath={setSelectedFilePath}
                    language={language}
                    copiedCode={copiedCode}
                    onCopyCode={handleCopyCode}
                    onUpdateFileContent={handleHotReloadFile}
                    labels={{
                      files: t.toolbar.files,
                      copy: t.toolbar.copy,
                      copied: t.toolbar.copied,
                    }}
                  />
                </div>
            <div
              className={
                activeTab === 'plan' || (activeTab === 'build' && workspaceView === 'plan')
                  ? 'h-full min-h-0 overflow-hidden'
                  : 'hidden'
              }
            >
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
                onBuildInGameStudio={handleBuildFromPlanInGameStudio}
                onBuildInAppStudio={handleBuildFromPlanInAppStudio}
                existingFiles={displayFiles}
                builderBusy={loading || unstoppableRunning}
              />
            </div>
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
                onImportProjects={importProjects}
                onCreateNew={handleCreateNew}
              />
            )}
          </div>

          {/* Slim Non-Blocking Google-Ads-Ready Bottom Banner */}
          <BannerAdSlot />
        </main>
      </div>
      )}
      </div>

      {/* Modals */}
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
                hasByokKey: Boolean(storedByokUn),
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
                hasByokKey: Boolean(storedByokWs),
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
      {renderDay1EntryGate()}
      {renderPuterAuthGate()}
      {renderChangePuterEmailModal()}
      <WelcomeModal
        open={showWelcome && hasCompletedOnboarding && !showMandatoryPuterGate && !resolvingSharedApp && !fullScreenPlayerApp}
        onLaunchDemo={handleLaunchDemoShowreel}
      />
      <InfoSafetyModal
        open={showInfoSafetyModal}
        onClose={() => setShowInfoSafetyModal(false)}
      />
      <FounderRadarModal
        open={showFounderRadar}
        onClose={() => setShowFounderRadar(false)}
        language={language}
      />
      <TitanOSUnifiedShell
        open={showTitanOSShell}
        onClose={() => setShowTitanOSShell(false)}
        language={language}
        onLaunchBuild={(portalPrompt, mode) => {
          setShowTitanOSShell(false);
          setCreationType(mode);
          setPrompt(portalPrompt);
          setActiveTab('build');
          setStudioSection(mode === 'game' ? 'unstoppable' : 'fast');
        }}
      />
      <StudioGuidedTour
        active={!showDay1EntryGate && !showMandatoryPuterGate && !showWelcome && !resolvingSharedApp && !fullScreenPlayerApp && tourOpen}
        replayNonce={tourReplayNonce}
        studioSection={studioSection}
        onSwitchSection={handleSwitchStudioSection}
        onComplete={() => setTourOpen(false)}
        language={language}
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
