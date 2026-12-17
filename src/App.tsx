import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { AlertCircle, X, RotateCcw, Play, Maximize, Minimize, Code2, Monitor, Check, Undo2, Sparkles, KeyRound, Zap, Download, Rocket, History, Info, ChevronDown, HelpCircle, ArrowRight, Flame, Square, Copy, FileCode2, SlidersHorizontal, CheckCircle2, Loader2, ExternalLink, Clock } from 'lucide-react';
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
import { KiloSignInModal } from '@/components/KiloSignInModal';
import { PublishModal } from '@/components/PublishModal';
import { WelcomeModal } from '@/components/WelcomeModal';
import { ByokApiKeyModal } from '@/components/ByokApiKeyModal';
import { AdRewardModal, BannerAdSlot } from '@/components/AdRewardModal';
import { FeedbackModal } from '@/components/FeedbackModal';
import { GitHubSyncModal } from '@/components/GitHubSyncModal';
import { SecretsModal } from '@/components/SecretsModal';
import { ShareDropdown } from '@/components/ShareDropdown';
import { BuildHealthModal } from '@/components/BuildHealthModal';
import { ENDLOCK_TOUR_STORAGE_KEY, GhostTourOverlay } from '@/components/GhostTourOverlay';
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
import { useLanguage } from '@/i18n/LanguageContext';
import { TOUR_TRANSLATIONS, type TourStepId } from '@/i18n/tourTranslations';
import { useProjects } from '@/hooks/useProjects';
import { useCreatorChannel } from '@/hooks/useCreatorChannel';
import {
  generateCode,
  generatePlan,
  getByokProviderLabel,
  getSelectedModelTier,
  getStoredByokConfig,
  isCreditOrQuotaError,
  isGameBuildPrompt,
  mergePlanBullets,
  setSelectedModelTier,
  subscribeQuotaUpdates,
  type BuildActivityInput,
  type ByokConfig,
  type ClarifyingQuestion,
  type FrontierModelId,
} from '@/services/aiService';
import { getActiveKiloToken, subscribeKiloAuthUpdates } from '@/services/kiloAuth';
import {
  createDailyChallengeForDate,
  runUnstoppablePipeline,
  UNSTOPPABLE_FILES,
  UNSTOPPABLE_GENRE_PRESETS,
  UNSTOPPABLE_STAGE_DEFS,
  type FileVerificationMeta,
  type PipelineStageState,
  type QALoopReport,
  type UnstoppableFileName,
} from '@/services/unstoppableEngine';
import {
  calculatePromptCost,
  checkAndApplyDailyCreditReset,
  deductBuildCredits,
  formatCredits,
  getStoredBuildCredits,
  subscribeBuildCreditUpdates,
} from '@/utils/buildCredits';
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

export default function App() {
  const { showWelcome, setShowWelcome, language, t } = useLanguage();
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
  const [unstoppableIsFinal, setUnstoppableIsFinal] = useState(false);
  const [unstoppablePreviewKey, setUnstoppablePreviewKey] = useState(0);
  const [unstoppableShowTools, setUnstoppableShowTools] = useState(false);
  const [unstoppableQaLoops, setUnstoppableQaLoops] = useState<QALoopReport[]>([]);
  const [unstoppableProvider, setUnstoppableProvider] = useState('');
  const [unstoppableError, setUnstoppableError] = useState('');
  const [unstoppableCopiedFile, setUnstoppableCopiedFile] = useState(false);
  const unstoppableAbortRef = useRef<AbortController | null>(null);
  const unstoppableStartRef = useRef<number>(0);
  const unstoppablePreviewWrapRef = useRef<HTMLDivElement>(null);
  const dailyChallenge = useMemo(() => createDailyChallengeForDate(), []);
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
  const [kiloToken, setKiloToken] = useState<string>(() => getActiveKiloToken());
  const [kiloUserActive, setKiloUserActive] = useState<boolean>(
    () => Boolean(getActiveKiloToken()) || getStoredByokConfig()?.provider === 'kilo'
  );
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
  const pendingAutoStartRef = useRef<{ prompt: string; attachments?: PromptAttachment[] } | null>(null);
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

  const handleModelTierChange = useCallback((nextModel: FrontierModelId) => {
    setSelectedModel(nextModel);
    setSelectedModelTier(nextModel);
  }, []);

  useEffect(() => {
    const refreshFromStore = () => {
      checkAndApplyDailyCreditReset();
      const nextByok = getStoredByokConfig();
      const nextToken = getActiveKiloToken();
      const nextKilo = Boolean(nextToken) || nextByok?.provider === 'kilo';
      setByokConfig(nextByok);
      setBuildCredits(getStoredBuildCredits());
      setKiloToken(nextToken);
      setKiloUserActive(nextKilo);
      if (!nextByok && !nextKilo) {
        setSelectedModel('kilo-auto/free');
        if (getSelectedModelTier() !== 'kilo-auto/free') {
          setSelectedModelTier('kilo-auto/free');
        }
      } else {
        setSelectedModel(getSelectedModelTier());
      }
      if (nextByok || nextKilo) {
        setRateLimitReached(false);
        if (isTokenErrorBannerRef.current) {
          setIsTokenErrorBanner(false);
          setError('');
        }
      }
    };
    refreshFromStore();
    const unsubQuota = subscribeQuotaUpdates(refreshFromStore);
    const unsubKiloAuth = subscribeKiloAuthUpdates(refreshFromStore);
    const unsubCredits = subscribeBuildCreditUpdates(() => {
      setBuildCredits(getStoredBuildCredits());
    });
    const handleVisibilityOrFocus = () => {
      checkAndApplyDailyCreditReset();
      setBuildCredits(getStoredBuildCredits());
      const nextToken = getActiveKiloToken();
      setKiloToken(nextToken);
      setKiloUserActive(Boolean(nextToken) || getStoredByokConfig()?.provider === 'kilo');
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
      unsubKiloAuth();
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
    const storedByok = getStoredByokConfig();
    const hasPersonalExternalKey = Boolean(storedByok && storedByok.provider !== 'kilo');
    const landingCost = calculatePromptCost(landingPrompt, {
      mode: 'build',
      hasByokKey: hasPersonalExternalKey,
      isFollowUp: false,
      hasAttachments: Boolean(attachments?.length),
    }).cost;
    if (!hasPersonalExternalKey && getStoredBuildCredits() < landingCost) {
      pendingLandingBuildRef.current = { prompt: landingPrompt, attachments };
      setRequiredRewardCost(landingCost);
      setRateLimitReached(false);
      setShowAdRewardModal(true);
      return;
    }
    setPrompt(landingPrompt);
    pendingAutoStartRef.current = { prompt: landingPrompt, attachments };
    handleSelectCreation(isGameBuildPrompt(landingPrompt) ? 'game' : 'app');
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
      options?: { skipClarification?: boolean; displayPrompt?: string }
    ) => {
      if (!creationType || generationAbortRef.current) return;

      const storedByok = getStoredByokConfig();
      const hasExternalByok = Boolean(storedByok && storedByok.provider !== 'kilo');

      const promptCost = calculatePromptCost(genPrompt, {
        mode: 'build',
        hasByokKey: hasExternalByok,
        isFollowUp: Boolean(gameCode || Object.keys(virtualFiles).length > 0),
        hasAttachments: Boolean(attachments?.length),
      });

      if (!hasExternalByok && getStoredBuildCredits() < promptCost.cost) {
        pendingBuildRef.current = { prompt: genPrompt, attachments };
        pendingLandingBuildRef.current = null;
        setHasPendingBuild(true);
        setRateLimitReached(false);
        setRequiredRewardCost(promptCost.cost);
        setShowAdRewardModal(true);
        return;
      }

      const controller = new AbortController();
      generationAbortRef.current = controller;
      const seq = ++generationSeqRef.current;

      const previousCode = gameCode;
      const previousFiles = virtualFiles;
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
      setPrompt('');
      setLastPrompt(genPrompt);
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

      const userMsg: ChatMessage = {
        id: genId(),
        role: 'user',
        text: options?.displayPrompt ?? genPrompt,
        createdAt: Date.now(),
        ...(attachments && attachments.length > 0 ? { attachments } : {}),
      };
      const msgsAfterUser = [...chatMessagesRef.current, userMsg];
      updateChat(msgsAfterUser);

      try {
        if (controller.signal.aborted || seq !== generationSeqRef.current) {
          return;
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
          return;
        }

        const capturedActivities =
          activeActivitiesRef.current.length > 0 ? [...activeActivitiesRef.current] : undefined;
        const totalDurationMs =
          buildStartedAtRef.current > 0 ? Math.max(1, Date.now() - buildStartedAtRef.current) : undefined;

        if (result.cancelled) {
          const capturedErrorSteps = markActiveBuildStepsInterrupted();
          const cancelledMsg =
            'Request was interrupted or timed out waiting for Kilo AI Gateway. Please try again.';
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
          return;
        }

        recentPromptsRef.current = [...recentPromptsRef.current.slice(-1), genPrompt];

        if (result.error) {
          const capturedErrorSteps = markActiveBuildStepsInterrupted();
          const isDailyTokenLimit = !hasExternalByok && isCreditOrQuotaError(result.error);
          const friendlyError = isDailyTokenLimit
            ? t.credits.dailyTokensFinishedBody
            : result.error;
          setSidebarMode('build');
          setError(friendlyError);
          setIsTokenErrorBanner(isDailyTokenLimit);
          if (isDailyTokenLimit) {
            setRequiredRewardCost(null);
            setRateLimitReached(true);
            setShowAdRewardModal(true);
          }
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
          return;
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
              'Kilo AI Gateway returned empty code instead of a playable build. Please try again.';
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
            return;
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
            if (hasValidOutputCode && !hasExternalByokNow && promptCost.cost > 0) {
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
          } else if (currentProjectId) {
            updateProjectMessages(currentProjectId, nextMessages);
          }
        }
      } catch (err) {
        if (!controller.signal.aborted && seq === generationSeqRef.current) {
          const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
          const isDailyTokenLimit = !hasExternalByok && isCreditOrQuotaError(msg);
          const friendlyError = isDailyTokenLimit
            ? t.credits.dailyTokensFinishedBody
            : msg;
          markActiveBuildStepsInterrupted();
          setError(friendlyError);
          setIsTokenErrorBanner(isDailyTokenLimit);
          if (isDailyTokenLimit) {
            setRequiredRewardCost(null);
            setRateLimitReached(true);
            setShowAdRewardModal(true);
          }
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
        }
      } finally {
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
      t,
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
      void runGeneration(genPrompt, attachments);
    },
    [runGeneration]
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

  const handleTourStepChange = useCallback(
    (stepId: TourStepId) => {
      if (
        hasGenerated &&
        (stepId === 'tweak-physics' ||
          stepId === 'visual-edit-vibe' ||
          stepId === 'version-history' ||
          stepId === 'check-build')
      ) {
        setShowStudioTools(true);
      }
    },
    [hasGenerated]
  );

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
    if (!gameCode || exportingToolbarZip) return;
    setExportingToolbarZip(true);
    try {
      const slug =
        (lastPrompt || prompt || 'endlock-project')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 48) || 'endlock-project';
      const zipBlob = await buildProjectZipBlob(
        virtualFiles,
        gameCode,
        creationType || 'app',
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
  }, [gameCode, exportingToolbarZip, lastPrompt, prompt, virtualFiles, creationType]);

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
    if (!creationType || !gameCode) return;

    publishProject({
      title: input.title,
      creator: input.creator,
      desc:
        input.desc ||
        (lastPrompt || prompt).slice(0, 180) ||
        'A custom AI-built app or game',
      code: gameCode,
      creationType,
      ...(input.coverImage ? { coverImage: input.coverImage } : {}),
    });
    setShowPublish(false);
    setActiveTab('channel');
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

        const isPlanTokenLimit = Boolean(
          result.error && !getStoredByokConfig() && isCreditOrQuotaError(result.error)
        );
        const replyText = result.error
          ? isPlanTokenLimit
            ? t.credits.dailyTokensFinishedBody
            : result.error
          : result.text || 'No response generated.';

        if (isPlanTokenLimit) {
          setError(t.credits.dailyTokensFinishedBody);
          setIsTokenErrorBanner(true);
          setRequiredRewardCost(null);
          setRateLimitReached(true);
          setShowAdRewardModal(true);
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

    setCreationType(project.creation_type);
    localStorage.setItem(CREATION_KEY, project.creation_type);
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
    if (!creationType || (!gameCode && Object.keys(virtualFiles).length === 0)) return;
    try {
      const appId = sanitizeEndlockAppId(currentProjectId, lastPrompt || prompt);
      const shareUrl = await buildLiveAppShareUrl({
        appId,
        title: lastPrompt || prompt || 'Endlock Live App',
        creationType,
        prompt: lastPrompt || prompt,
        code: gameCode,
        files: Object.keys(virtualFiles).length > 0 ? virtualFiles : undefined,
      });
      const ok = await copyTextToClipboard(shareUrl);
      if (ok) {
        setCopiedLiveLink(true);
        setTimeout(() => setCopiedLiveLink(false), 2500);
      }
    } catch {
      // clipboard unavailable
    }
  }, [creationType, currentProjectId, gameCode, virtualFiles, lastPrompt, prompt]);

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

  const handleKiloGateAuthenticated = useCallback(() => {
    const nextToken = getActiveKiloToken();
    const nextByok = getStoredByokConfig();
    setByokConfig(nextByok);
    setKiloToken(nextToken);
    setKiloUserActive(Boolean(nextToken) || nextByok?.provider === 'kilo');
  }, []);

  const hasKiloToken = Boolean(kiloToken) || byokConfig?.provider === 'kilo';
  const isOutsideAiStudioIframe =
    typeof window !== 'undefined' &&
    window.self === window.top &&
    !window.location.hostname.includes('scf.usercontent.goog');
  const showMandatoryKiloGate =
    !hasKiloToken &&
    isOutsideAiStudioIframe &&
    !resolvingSharedApp &&
    !fullScreenPlayerApp;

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

  const syncUnstoppableToStudio = useCallback(
    async (
      bundled: string,
      filesMap: Partial<Record<UnstoppableFileName, string>>,
      visionPrompt: string,
      openInFast: boolean
    ) => {
      if (!bundled) return;
      const virtual: VirtualFiles = {};
      for (const fname of UNSTOPPABLE_FILES) {
        if (typeof filesMap[fname] === 'string' && filesMap[fname]) {
          virtual[fname] = filesMap[fname] as string;
        }
      }
      virtual['index.html'] = bundled;
      setCreationType('game');
      localStorage.setItem(CREATION_KEY, 'game');
      setGameCode(bundled);
      setVirtualFiles(virtual);
      setLastPrompt(visionPrompt);
      setPrompt(visionPrompt);
      setHasGenerated(true);
      setError('');
      setSelectedFilePath('index.html');
      setReloadKey(k => k + 1);
      try {
        setSaveStatus('saving');
        const saved = await saveProject({
          prompt: visionPrompt,
          code: bundled,
          files: virtual,
          creationType: 'game',
          existingId: currentProjectIdRef.current ?? undefined,
          messages: chatMessages,
          buildMessages: chatMessages,
          planMessages: planMessagesRef.current,
        });
        if (saved) {
          setCurrentProjectId(saved.id);
          currentProjectIdRef.current = saved.id;
          setSaveStatus('saved');
        } else {
          setSaveStatus('idle');
        }
      } catch {
        setSaveStatus('error');
      }
      if (openInFast) {
        setStudioSection('fast');
        setActiveTab('build');
        setWorkspaceView('preview');
      }
    },
    [chatMessages, saveProject]
  );

  const handleRunUnstoppable = useCallback(async () => {
    const vision = unstoppablePrompt.trim();
    if (!vision || unstoppableRunning) return;
    if (unstoppableAbortRef.current) unstoppableAbortRef.current.abort();
    const controller = new AbortController();
    unstoppableAbortRef.current = controller;
    unstoppableStartRef.current = Date.now();
    setUnstoppableRunning(true);
    setUnstoppableElapsedMs(0);
    setUnstoppableError('');
    setUnstoppableProvider('');
    setUnstoppableIsFinal(false);
    setUnstoppableBundledHtml('');
    setUnstoppableQaLoops([]);
    setUnstoppableFiles({});
    setUnstoppableFileMeta({});
    setUnstoppableSelectedFile('GDD.json');
    setUnstoppableView('files');
    setUnstoppableStages(UNSTOPPABLE_STAGE_DEFS.map(d => ({ id: d.id, status: 'pending', detail: d.outputs })));

    try {
      const result = await runUnstoppablePipeline({
        prompt: vision,
        presetId: unstoppablePresetId,
        signal: controller.signal,
        cooldownMs: 3500,
        onStageChange: nextStages => setUnstoppableStages(nextStages),
        onFileUpdate: (meta, allFiles) => {
          setUnstoppableFiles(allFiles);
          setUnstoppableFileMeta(prev => ({ ...prev, [meta.name]: meta }));
          if (meta.status === 'verified' || meta.status === 'repaired') {
            setUnstoppableSelectedFile(meta.name);
          }
        },
        onPreviewReady: (bundled, isFinal) => {
          setUnstoppableBundledHtml(bundled);
          setUnstoppableIsFinal(isFinal);
          setUnstoppablePreviewKey(k => k + 1);
          setUnstoppableView('preview');
        },
        onQALoop: report => setUnstoppableQaLoops(prev => [...prev, report]),
        onProviderChange: label => setUnstoppableProvider(label),
      });
      setUnstoppableElapsedMs(result.elapsedMs);
      await syncUnstoppableToStudio(result.bundledHtml, result.files, vision, false);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setUnstoppableError('Build cancelled.');
      } else {
        setUnstoppableError(err instanceof Error ? err.message : 'Unstoppable Engine build failed.');
      }
    } finally {
      if (unstoppableAbortRef.current === controller) {
        unstoppableAbortRef.current = null;
      }
      setUnstoppableRunning(false);
    }
  }, [unstoppablePrompt, unstoppablePresetId, unstoppableRunning, syncUnstoppableToStudio]);

  const handleStopUnstoppable = useCallback(() => {
    unstoppableAbortRef.current?.abort();
  }, []);

  const handleTriggerUnstoppableAiTest = useCallback(() => {
    setUnstoppableView('preview');
    window.setTimeout(() => {
      const wrap = unstoppablePreviewWrapRef.current;
      if (!wrap) return;
      const btns = Array.from(wrap.querySelectorAll('button'));
      const aiBtn = btns.find(b => /AI Test|Stop Test/i.test(b.textContent || ''));
      if (aiBtn) aiBtn.click();
    }, 80);
  }, []);

  const handleToggleUnstoppableTweakPhysics = useCallback(() => {
    setUnstoppableView('preview');
    setUnstoppableShowTools(true);
    window.setTimeout(() => {
      const wrap = unstoppablePreviewWrapRef.current;
      if (!wrap) return;
      const tweakBtn = wrap.querySelector('button[data-tour="tweak-physics"]') as HTMLButtonElement | null;
      if (tweakBtn) tweakBtn.click();
    }, 100);
  }, []);

  const handleSwitchStudioSection = useCallback((next: 'fast' | 'unstoppable' | 'challenge') => {
    setStudioSection(next);
    if (next === 'unstoppable') {
      if (!creationType) {
        setCreationType('game');
        localStorage.setItem(CREATION_KEY, 'game');
      }
    } else if (next === 'challenge') {
      if (!creationType) {
        setCreationType('game');
        localStorage.setItem(CREATION_KEY, 'game');
      }
      setActiveTab('feed');
    } else if (activeTab === 'feed') {
      setActiveTab('build');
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
          sandbox="allow-scripts allow-pointer-lock allow-downloads allow-forms allow-popups allow-modals"
          className={`h-full w-full border-0 outline-none ${
            fullScreenPlayerApp.creationType === 'game' ? 'bg-slate-950' : 'bg-white'
          }`}
        />

        {/* Minimal Floating Top Bar: Project Title + Remix in Builder + Exit */}
        <div className="pointer-events-none fixed inset-x-0 top-3 z-20 flex justify-center px-3">
          <div className="pointer-events-auto inline-flex max-w-[min(94vw,720px)] items-center gap-2.5 rounded-2xl border border-white/15 bg-slate-900/80 px-3.5 py-1.5 text-white shadow-2xl shadow-black/40 backdrop-blur-md">
            <span
              className="min-w-0 truncate text-xs font-bold tracking-tight text-slate-100 sm:text-sm"
              title={fullScreenPlayerApp.title}
            >
              {fullScreenPlayerApp.title}
            </span>
            <div className="h-4 w-px shrink-0 bg-white/15" aria-hidden="true" />
            <button
              type="button"
              onClick={handleRemixFullScreenPlayer}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 px-3 py-1.5 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition-all duration-150 hover:brightness-110 active:scale-[0.97]"
            >
              <span>🛠️ Remix in Builder</span>
            </button>
            <button
              type="button"
              onClick={handleExitFullScreenPlayer}
              aria-label="Exit full-screen player"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-100 transition-all duration-150 hover:border-white/30 hover:bg-white/20 active:scale-[0.97]"
            >
              <span>✕ Exit</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderMainNavHeader = (dark: boolean) => (
    <header
      className={`z-30 flex h-12 shrink-0 items-center justify-between gap-4 border-b px-4 ${
        dark
          ? 'border-slate-800 bg-slate-950 text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      <button
        type="button"
        onClick={() => handleSwitchStudioSection('fast')}
        className={`whitespace-nowrap shrink-0 text-sm font-extrabold tracking-tight ${
          dark ? 'text-white' : 'text-slate-900'
        }`}
      >
        Endlock AI
      </button>

      <nav
        aria-label="Primary studio workspace"
        className={`flex items-center gap-1 rounded-lg p-1 overflow-x-auto ${
          dark ? 'bg-slate-900 border border-slate-800' : 'bg-slate-100'
        }`}
      >
        {(
          [
            { id: 'fast', label: '⚡ Fast Studio' },
            { id: 'unstoppable', label: '🔥 Unstoppable Engine' },
            { id: 'challenge', label: '🗳️ Daily Challenge & Vote' },
          ] as const
        ).map(tab => {
          const isActive = studioSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSwitchStudioSection(tab.id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                isActive
                  ? dark
                    ? 'bg-slate-800 text-amber-300 shadow-xs'
                    : 'bg-white text-slate-900 shadow-xs'
                  : dark
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="flex shrink-0 items-center gap-2">
        {studioSection === 'unstoppable' && unstoppableBundledHtml ? (
          <button
            type="button"
            onClick={() => void syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-white"
          >
            <ExternalLink size={12} />
            <span>Open in Fast Studio</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowByokModal(true)}
            className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              dark
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 hover:text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            API Keys
          </button>
        )}
      </div>
    </header>
  );

  // Landing page
  if (!creationType && studioSection === 'fast') {
    return (
      <div className={`min-h-screen flex flex-col transition-opacity duration-300 ${transitioning ? 'opacity-0' : 'opacity-100'}`}>
        {renderMainNavHeader(false)}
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
          kiloUserActive={kiloUserActive}
          buildCredits={buildCredits}
          onOpenRewardModal={() => {
            setRequiredRewardCost(null);
            setRateLimitReached(false);
            setShowAdRewardModal(true);
          }}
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
          onOpenRewardModal={() => {
            setRequiredRewardCost(null);
            setShowAdRewardModal(true);
          }}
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
          onClose={() => {
            setShowAdRewardModal(false);
            setRateLimitReached(false);
            setRequiredRewardCost(null);
            setHasPendingBuild(false);
            pendingLandingBuildRef.current = null;
            pendingBuildRef.current = null;
          }}
          onRewardGranted={(added, nextBalance) => {
            const pendingLanding = pendingLandingBuildRef.current;
            setRateLimitReached(false);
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
        <KiloSignInModal
          open={showMandatoryKiloGate}
          onAuthenticated={handleKiloGateAuthenticated}
        />
        <WelcomeModal
          open={showWelcome && !showMandatoryKiloGate && !resolvingSharedApp && !fullScreenPlayerApp}
          onLaunchDemo={handleLaunchDemoShowreel}
        />
        <GhostTourOverlay
          active={!showWelcome && !showMandatoryKiloGate && !resolvingSharedApp && !fullScreenPlayerApp && tourOpen}
          replayNonce={tourReplayNonce}
          onComplete={() => setTourOpen(false)}
          onStepChange={handleTourStepChange}
        />
        <OfflineIndicator />
        {rewardToast && (
          <div
            role="status"
            className="fixed bottom-5 end-5 z-[70] flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-xs font-bold text-emerald-800 shadow-xl shadow-emerald-500/15"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
              <Check size={13} />
            </span>
            <span>{rewardToast}</span>
          </div>
        )}
      </div>
    );
  }

  // Dashboard
  const effectiveCreationType: CreationType = creationType ?? 'game';
  const completedUnstoppableCount = UNSTOPPABLE_FILES.filter(
    f => unstoppableFileMeta[f]?.status === 'verified' || unstoppableFileMeta[f]?.status === 'repaired'
  ).length;

  return (
    <div className={`flex h-screen w-screen flex-col overflow-hidden transition-opacity duration-300 ${transitioning ? 'opacity-0' : 'opacity-100'}`}>
      {renderMainNavHeader(studioSection === 'unstoppable')}

      {studioSection === 'unstoppable' ? (
        <section
          aria-label="The Unstoppable Engine AAA 3D Game Studio"
          className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-950 text-slate-100 lg:flex-row"
        >
          {/* Left Director & Pipeline Rail */}
          <div className="w-full shrink-0 space-y-6 overflow-y-auto border-b border-slate-800 bg-slate-900/75 p-5 lg:w-[410px] lg:border-b-0 lg:border-r xl:w-[440px]">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-white">
                <Flame size={19} className="text-orange-400 shrink-0" />
                <span>The Unstoppable Engine</span>
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Babylon.js WebGPU · Havok WASM · HDRI · 9-file autonomous build
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="unstoppable-concept" className="block text-xs font-semibold text-slate-200">
                Game Concept
              </label>
              <textarea
                id="unstoppable-concept"
                rows={4}
                value={unstoppablePrompt}
                onChange={e => setUnstoppablePrompt(e.target.value)}
                disabled={unstoppableRunning}
                placeholder="Describe your AAA 3D game world, camera feel, mechanics, AI tactics, progression, and HUD..."
                className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-400/20 disabled:opacity-60"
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
                      disabled={unstoppableRunning}
                      onClick={() => {
                        setUnstoppablePresetId(preset.id);
                        setUnstoppablePrompt(preset.prompt);
                      }}
                      className={`rounded-xl border px-3 py-2 text-left transition-colors disabled:opacity-60 ${
                        selected
                          ? 'border-orange-400/80 bg-orange-500/10 text-white'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700 hover:text-white'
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

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRunUnstoppable()}
                disabled={unstoppableRunning || !unstoppablePrompt.trim()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                {unstoppableRunning ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                <span>{unstoppableRunning ? 'Building 9-File AAA Game…' : 'Launch 6-Stage Build'}</span>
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
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
                <AlertCircle size={14} className="mt-0.5 shrink-0 text-rose-400" />
                <span>{unstoppableError}</span>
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
                  disabled={!unstoppableBundledHtml}
                  onClick={handleTriggerUnstoppableAiTest}
                  className="whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white disabled:opacity-40"
                >
                  🤖 AI Test
                </button>
                <button
                  type="button"
                  disabled={!unstoppableBundledHtml}
                  onClick={handleToggleUnstoppableTweakPhysics}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white disabled:opacity-40"
                >
                  <SlidersHorizontal size={12} />
                  <span>🎛️ Tweak Physics</span>
                </button>
                <PWAInstallButton />
                <button
                  type="button"
                  disabled={!unstoppableBundledHtml}
                  onClick={async () => {
                    await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false);
                    setShowPublish(true);
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-400 disabled:opacity-40"
                >
                  <Rocket size={12} />
                  <span>🚀 Share</span>
                </button>
              </div>
            </div>

            {unstoppableView === 'preview' ? (
              <div ref={unstoppablePreviewWrapRef} className="relative min-h-0 flex-1 bg-slate-950">
                {unstoppableBundledHtml ? (
                  <PreviewFrame
                    key={`unstoppable-${unstoppablePreviewKey}`}
                    code={unstoppableBundledHtml}
                    files={unstoppableVirtualFiles}
                    creatorFiles={creatorFiles}
                    loading={false}
                    hasGenerated={true}
                    creationType="game"
                    onPublish={async () => {
                      await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, false);
                      setShowPublish(true);
                    }}
                    onRetry={() => void handleRunUnstoppable()}
                    hasError={false}
                    prompt={unstoppablePrompt}
                    projectId={currentProjectId}
                    showStudioTools={unstoppableShowTools}
                    onToggleStudioTools={() => setUnstoppableShowTools(v => !v)}
                    onFixConsoleIssues={async errs => {
                      if (!errs.length) return;
                      await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, true);
                      void runGeneration(
                        `Fix these runtime console errors in the 9-file BabylonAAAKernel game:\n${errs.slice(0, 6).join('\n')}`,
                        undefined,
                        { skipClarification: true }
                      );
                    }}
                    onAutoFixPlaytest={async report => {
                      await syncUnstoppableToStudio(unstoppableBundledHtml, unstoppableFiles, unstoppablePrompt, true);
                      const summary = report.issues.map((i, idx) => `${idx + 1}. [${i.severity}] ${i.message}`).join('\n');
                      void runGeneration(
                        `Fix these AI Test issues in the 3D game cleanly while keeping BabylonAAAKernel and all controls working:\n${summary || 'Polish stability and controls.'}`,
                        undefined,
                        { skipClarification: true }
                      );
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
                          disabled={unstoppableRunning || !unstoppablePrompt.trim()}
                          className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-orange-400 disabled:opacity-50"
                        >
                          <Play size={14} />
                          <span>{unstoppableRunning ? 'Mounting preview after Wave 2…' : 'Start 6-Stage Build'}</span>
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
      ) : (
      <div className="flex min-h-0 w-screen flex-1 overflow-hidden bg-[#F1F5F9] text-slate-900">
        {/* Chat panel — left 35% */}
        <aside className="relative h-full w-[35%] shrink-0 border-r border-[#E2E8F0]">
          <DashboardSidebar
            creationType={effectiveCreationType}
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
            onOpenRewardModal={() => {
              setRequiredRewardCost(null);
              setShowAdRewardModal(true);
            }}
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
        <main ref={workspaceRef} className="flex h-full w-[65%] flex-col overflow-hidden bg-[#F8FAFC]">
          {/* Workspace toolbar */}
          <div className="relative z-20 flex flex-wrap shrink-0 items-center gap-2 border-b border-slate-200/90 bg-white/95 px-3 py-2 backdrop-blur-sm">
            <div className="flex items-center gap-1 rounded-xl border border-slate-200/90 bg-slate-50/80 p-0.5">
              <button
                onClick={() => { setWorkspaceView('preview'); setActiveTab('build'); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  workspaceView === 'preview' ? 'bg-white text-cyan-700 shadow-xs ring-1 ring-cyan-500/25' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Monitor size={13} />
                {t.toolbar.preview}
              </button>
              <button
                data-tour={workspaceView === 'code' ? undefined : 'code-xray'}
                onClick={() => { setWorkspaceView('code'); setActiveTab('build'); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  workspaceView === 'code' ? 'bg-white text-cyan-700 shadow-xs ring-1 ring-cyan-500/25' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Code2 size={13} />
                {t.toolbar.code}
                {orderedFilePaths.length > 1 && (
                  <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-indigo-700">
                    {orderedFilePaths.length}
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
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-2xs transition-all duration-150 ${
                    previewDevice !== 'desktop' || showDeviceMenu
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span>📱 Device</span>
                  <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 sm:inline">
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

            {/* Collapsible Credits & Account Dropdown (▼ Closed / ▲ Open) */}
            <div ref={creditsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowCreditsMenu(prev => !prev)}
                aria-expanded={showCreditsMenu}
                title="View build credits, cost tiers, refill & account status"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-2xs transition-all ${
                  buildCredits <= 1 && !(byokConfig && byokConfig.provider !== 'kilo')
                    ? 'border-amber-300 bg-amber-50/90 text-amber-800 hover:bg-amber-100/80'
                    : 'border-emerald-200/90 bg-emerald-50/85 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100/80'
                }`}
              >
                <Zap size={12} className="text-emerald-600" fill="currentColor" />
                <span className="tabular-nums">
                  {byokConfig && byokConfig.provider !== 'kilo'
                    ? `${byokConfig.name || 'BYOK'} • ∞`
                    : `⚡ ${formatCredits(buildCredits)} Credits`}
                </span>
                {(hasKiloToken || byokConfig) && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                    aria-hidden="true"
                  />
                )}
                <span className="text-[9.5px] opacity-75" aria-hidden="true">
                  {showCreditsMenu ? '▲' : '▼'}
                </span>
              </button>

              {showCreditsMenu && (
                <div className="absolute left-0 top-full z-40 mt-1.5 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl shadow-slate-900/12">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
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
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreditsMenu(false);
                        setRequiredRewardCost(null);
                        setShowAdRewardModal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-xs transition-transform hover:scale-105"
                    >
                      <Sparkles size={11} />
                      <span>+3.0 / Promo</span>
                    </button>
                  </div>

                  <div className="mt-2.5 space-y-1 text-[10.5px] text-slate-600">
                    <div className="font-bold text-slate-700">Work-Based Credit Cost:</div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 tabular-nums">
                      <span>⚡ 1.0 • Color/text tweak</span>
                      <span>⚡ 2.0 • UI/layout edit</span>
                      <span>⚡ 3.0 • Features/logic</span>
                      <span>⚡ 4.0 • App / 2D game</span>
                      <span>⚡ 5.0 • Multi-file / 3D</span>
                      <span>⚡ 6.0 • Full-stack / MP</span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-2.5 py-2 text-[11px]">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">
                        {byokConfig
                          ? `${getByokProviderLabel(byokConfig.provider)} Connected`
                          : hasKiloToken
                            ? 'Kilo Account Connected'
                            : 'Free Guest Mode'}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {byokConfig && byokConfig.provider !== 'kilo'
                          ? 'Personal API key active'
                          : hasKiloToken
                            ? 'Authenticated via Kilo Gateway'
                            : 'Sign in or use promo refills'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreditsMenu(false);
                        setShowSettings(true);
                      }}
                      className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      Account
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="ms-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleToolbarExportZip}
                disabled={!gameCode || exportingToolbarZip}
                title="Export project source files as a ZIP package"
                className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 active:scale-[0.97] disabled:opacity-40 disabled:hover:translate-y-0"
              >
                <Download size={12} />
                <span>{exportingToolbarZip ? 'Exporting…' : 'Export ZIP'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPublish(true)}
                disabled={!gameCode}
                title="Publish project to the Endlock Showcase"
                className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs shadow-indigo-500/20 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.97] disabled:opacity-40 disabled:hover:translate-y-0"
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
                className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-emerald-500/25 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-40 disabled:hover:translate-y-0"
              >
                <Play size={12} />
                <span className="hidden lg:inline">{t.toolbar.run}</span>
              </button>
              <button
                onClick={handleRunPreview}
                disabled={!gameCode}
                title={t.toolbar.restart}
                className="flex items-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/80 px-3 py-1.5 text-xs font-semibold text-sky-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900 active:scale-[0.97] disabled:opacity-40 disabled:hover:translate-y-0"
              >
                <RotateCcw size={12} />
                <span className="hidden lg:inline">{t.toolbar.restart}</span>
              </button>
              <button
                onClick={handleUndoEdit}
                disabled={codeHistory.length === 0 || loading}
                title={t.toolbar.undoEdit}
                className="flex items-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/80 px-3 py-1.5 text-xs font-semibold text-sky-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900 active:scale-[0.97] disabled:opacity-40 disabled:hover:translate-y-0"
              >
                <Undo2 size={12} />
                <span className="hidden lg:inline">{t.toolbar.undoEdit}</span>
              </button>
              <button
                onClick={handleToggleFullscreen}
                title={isFullscreen ? t.toolbar.exitFullscreen : t.toolbar.fullscreen}
                className="flex items-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/80 px-3 py-1.5 text-xs font-semibold text-sky-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900 active:scale-[0.97]"
              >
                {isFullscreen ? <Minimize size={12} /> : <Maximize size={12} />}
                <span className="hidden lg:inline">{isFullscreen ? t.toolbar.exitFullscreen : t.toolbar.fullscreen}</span>
              </button>
              <button
                type="button"
                onClick={handleReplayTour}
                title={TOUR_TRANSLATIONS[language]?.replayButtonTitle || 'Replay Interactive Studio Tour'}
                aria-label={TOUR_TRANSLATIONS[language]?.replayButtonTitle || 'Replay Interactive Studio Tour'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/90 bg-white text-xs shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/70 active:scale-[0.97]"
              >
                <span aria-hidden="true">👁️</span>
              </button>
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => setShowInfoSafetyModal(true)}
                title="Info & Safety, AI Rules & Credits"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/90 bg-white text-xs shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/70 active:scale-[0.97]"
              >
                <Info size={13} className="text-slate-600" />
              </button>
              <LanguageSwitcher variant="header" />
              <button
                type="button"
                onClick={() => setShowByokModal(true)}
                title={
                  byokConfig
                    ? `Using your ${byokConfig.name || getByokProviderLabel(byokConfig.provider)} key (click to manage)`
                    : 'Optional: Add a named Kilo AI, Google AI Studio, Groq, or OpenRouter API key'
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  byokConfig
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:border-indigo-400 hover:bg-indigo-100/70'
                    : 'border-slate-200/90 bg-slate-50/90 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700'
                }`}
              >
                <span>🔑 API Keys (Optional)</span>
                {byokConfig && (
                  <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                    {getByokProviderLabel(byokConfig.provider)}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Error banner with retry */}
          {error && (
            <div className="flex flex-wrap items-center gap-3 border-b border-red-200 bg-red-50 px-5 py-2.5">
              <AlertCircle size={17} className="shrink-0 text-red-600" />
              <p className="min-w-[200px] flex-1 text-xs font-medium text-red-700">{error}</p>
              {isTokenErrorBanner && (
                <button
                  type="button"
                  onClick={() => setShowByokModal(true)}
                  className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-all hover:brightness-110"
                >
                  <KeyRound size={12} />
                  <span>{t.credits.openKeysBtn}</span>
                </button>
              )}
              <button
                onClick={handleRetry}
                disabled={loading}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-40"
              >
                <RotateCcw size={12} />
                Retry
              </button>
              <button
                onClick={() => {
                  setError('');
                  setIsTokenErrorBanner(false);
                }}
                className="text-red-500 transition-colors hover:text-red-700"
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
                      ? 'absolute inset-0 flex h-full w-full min-h-0 flex-1 flex-col overflow-hidden bg-[#F1F5F9]'
                      : 'hidden'
                  }
                >
                  {/* Preview Canvas Container with smooth width transition */}
                  <div
                    className={`relative flex min-h-0 flex-1 flex-col h-full w-full ${
                      previewDevice === 'desktop'
                        ? 'overflow-hidden p-0'
                        : 'items-center overflow-auto bg-slate-200/70 p-3 sm:p-5'
                    }`}
                  >
                    <div
                      className={`flex min-h-0 flex-1 flex-col h-full transition-all duration-300 ease-out ${
                        previewDevice === 'desktop'
                          ? 'w-full'
                          : previewDevice === 'tablet'
                          ? 'w-[768px] max-w-full overflow-hidden rounded-2xl border border-slate-300/90 bg-white shadow-2xl shadow-slate-900/10'
                          : 'w-[390px] max-w-full overflow-hidden rounded-[26px] border-4 border-slate-800/90 bg-white shadow-2xl shadow-slate-900/20'
                      }`}
                    >
                      {!hasGenerated && !loading && !error && !gameCode && Object.keys(virtualFiles).length === 0 ? (() => {
                        const lobbyMode: 'game' | 'app' = creationType === 'game' ? 'game' : 'app';
                        const vibes = LOBBY_VIBES[lobbyMode];
                        const features = LOBBY_FEATURES[lobbyMode];
                        const starters = LOBBY_STARTERS[lobbyMode];
                        const toggleChip = (list: string[], setter: (next: string[]) => void, value: string) => {
                          setter(list.includes(value) ? list.filter(v => v !== value) : [...list, value]);
                        };
                        const launchLobbyBuild = () => {
                          const base = prompt.trim();
                          if (!base || loading) return;
                          const extras: string[] = [];
                          if (lobbyVibes.length > 0) extras.push(`Visual vibe: ${lobbyVibes.join(', ')}`);
                          if (lobbyFeatures.length > 0) extras.push(`Include features: ${lobbyFeatures.join(', ')}`);
                          const composed = extras.length > 0 ? `${base}\n\n${extras.join('.\n')}.` : base;
                          handleGenerate(composed, creatorFiles.length > 0 ? creatorFiles : undefined);
                        };
                        return (
                          <div className="flex h-full w-full flex-1 flex-col items-center justify-center overflow-y-auto bg-[#F1F5F9] px-5 py-10 sm:px-8">
                            <div className="w-full max-w-2xl">
                              <div className="mb-6 flex flex-col items-center text-center">
                                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                                  Studio Creation Lobby
                                </p>
                                <h1 className="text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                  What are we building today?
                                </h1>
                                <p className="mt-2 max-w-lg text-sm text-slate-600">
                                  Choose a track, pick your visual vibe and built-in features, and launch straight into a live build.
                                </p>

                                <div
                                  role="group"
                                  aria-label="Creation mode"
                                  className="mt-5 inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white p-1 shadow-xs"
                                >
                                  <button
                                    type="button"
                                    aria-pressed={lobbyMode === 'game'}
                                    onClick={() => {
                                      setCreationType('game');
                                      localStorage.setItem(CREATION_KEY, 'game');
                                      setLobbyVibes([]);
                                      setLobbyFeatures([]);
                                    }}
                                    className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                                      lobbyMode === 'game'
                                        ? 'bg-slate-900 text-white shadow-xs'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                    }`}
                                  >
                                    <span aria-hidden="true">🎮</span>
                                    <span>Build a Game</span>
                                  </button>
                                  <button
                                    type="button"
                                    aria-pressed={lobbyMode === 'app'}
                                    onClick={() => {
                                      setCreationType('app');
                                      localStorage.setItem(CREATION_KEY, 'app');
                                      setLobbyVibes([]);
                                      setLobbyFeatures([]);
                                    }}
                                    className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                                      lobbyMode === 'app'
                                        ? 'bg-slate-900 text-white shadow-xs'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                    }`}
                                  >
                                    <span aria-hidden="true">💻</span>
                                    <span>Build an App</span>
                                  </button>
                                </div>
                              </div>

                              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7">
                                <label htmlFor="creation-lobby-prompt" className="block text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
                                  {lobbyMode === 'game' ? 'Describe your game' : 'Describe your app'}
                                </label>
                                <textarea
                                  id="creation-lobby-prompt"
                                  rows={3}
                                  value={prompt}
                                  onChange={e => setPrompt(e.target.value)}
                                  onKeyDown={e => {
                                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                                      e.preventDefault();
                                      launchLobbyBuild();
                                    }
                                  }}
                                  placeholder={
                                    lobbyMode === 'game'
                                      ? 'e.g. A 3D night stadium soccer game with diving keepers, realistic grass, and a global leaderboard...'
                                      : 'e.g. A clean SaaS revenue dashboard with live charts, Kanban deal board, and CSV export...'
                                  }
                                  className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
                                />

                                <div className="mt-5">
                                  <span className="block text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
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
                                          className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                            active
                                              ? 'border-slate-900 bg-slate-900 text-white'
                                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                                          }`}
                                        >
                                          {vibe}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="mt-4">
                                  <span className="block text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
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
                                          className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                            active
                                              ? 'border-slate-900 bg-slate-900 text-white'
                                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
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
                                      ? `${lobbyVibes.length + lobbyFeatures.length} selected · Press Ctrl+Enter to build`
                                      : 'Mix any vibe or feature chips · Press Ctrl+Enter to build'}
                                  </p>
                                  <button
                                    type="button"
                                    disabled={!prompt.trim() || loading}
                                    onClick={launchLobbyBuild}
                                    className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    <Sparkles className="h-4 w-4" />
                                    <span>Start Building</span>
                                    <ArrowRight className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>

                              <div className="mt-5">
                                <span className="block text-center text-xs font-medium text-slate-500">
                                  Or start from a template idea
                                </span>
                                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                                  {starters.map(item => (
                                    <button
                                      key={item.label}
                                      type="button"
                                      onClick={() => setPrompt(item.prompt)}
                                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white/80 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900"
                                    >
                                      <span className="truncate">{item.label}</span>
                                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })() : (
                      <PreviewFrame
                        key={reloadKey}
                        code={gameCode}
                        files={virtualFiles}
                        creatorFiles={creatorFiles}
                        loading={loading}
                        hasGenerated={hasGenerated}
                        creationType={effectiveCreationType}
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
                {studioSection === 'challenge' && (
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-500 tabular-nums">
                        Daily Challenge · {dailyChallenge.dateKey} · {dailyChallenge.theme}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900">
                        {dailyChallenge.title}
                      </div>
                      <p className="mt-0.5 max-w-2xl text-xs text-slate-600 line-clamp-1">
                        {dailyChallenge.prompt}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUnstoppablePresetId(dailyChallenge.presetId);
                        setUnstoppablePrompt(dailyChallenge.prompt);
                        setStudioSection('unstoppable');
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                    >
                      <Flame size={13} className="text-orange-400" />
                      <span>Build in Unstoppable Engine</span>
                    </button>
                  </div>
                )}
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
      <AdRewardModal
        open={showAdRewardModal}
        currentCredits={buildCredits}
        requiredCost={requiredRewardCost}
        rateLimitReached={rateLimitReached}
        hasPendingBuild={Boolean(pendingBuildRef.current)}
        onOpenApiKeys={() => {
          setRateLimitReached(false);
          setShowByokModal(true);
        }}
        onClose={() => {
          setShowAdRewardModal(false);
          setRateLimitReached(false);
          setRequiredRewardCost(null);
          setHasPendingBuild(false);
          pendingBuildRef.current = null;
        }}
        onRewardGranted={(added, nextBalance) => {
          const pending = pendingBuildRef.current;
          setRateLimitReached(false);
          showSuccessRewardToast(added);
          if (pending) {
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
      <SettingsModal
        open={showSettings}
        onClose={() => {
          setShowSettings(false);
        }}
        onOpenRewardModal={() => {
          setRequiredRewardCost(null);
          setShowAdRewardModal(true);
        }}
      />
      <PublishModal
        open={showPublish}
        onClose={() => setShowPublish(false)}
        onPublish={handlePublish}
        creationType={effectiveCreationType}
        defaultCreator={channelProfile.name}
        defaultDesc={lastPrompt || prompt}
        previewCode={gameCode}
        virtualFiles={virtualFiles}
        projectId={currentProjectId}
      />
      <GitHubSyncModal
        open={showGitHubModal}
        onClose={() => setShowGitHubModal(false)}
        virtualFiles={virtualFiles}
        bundledHtml={gameCode}
        projectTitle={lastPrompt || 'endlock-project'}
        creationType={effectiveCreationType}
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
      <KiloSignInModal
        open={showMandatoryKiloGate}
        onAuthenticated={handleKiloGateAuthenticated}
      />
      <WelcomeModal
        open={showWelcome && !showMandatoryKiloGate && kiloUserActive && !resolvingSharedApp && !fullScreenPlayerApp}
        onLaunchDemo={handleLaunchDemoShowreel}
      />
      <InfoSafetyModal
        open={showInfoSafetyModal}
        onClose={() => setShowInfoSafetyModal(false)}
      />
      <GhostTourOverlay
        active={kiloUserActive && !showMandatoryKiloGate && !showWelcome && !resolvingSharedApp && !fullScreenPlayerApp && tourOpen}
        replayNonce={tourReplayNonce}
        onComplete={() => setTourOpen(false)}
        onStepChange={handleTourStepChange}
      />
      <OfflineIndicator />
      {rewardToast && (
        <div
          role="status"
          className="fixed bottom-12 end-5 z-[70] flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-xs font-bold text-emerald-800 shadow-xl shadow-emerald-500/15"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check size={13} />
          </span>
          <span>{rewardToast}</span>
        </div>
      )}
    </div>
  );
}
