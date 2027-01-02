import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bot,
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  Code2,
  Copy,
  Cpu,
  Dices,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileBox,
  FileCode2,
  FlaskConical,
  FolderUp,
  GitBranch,
  Globe,
  GraduationCap,
  Hash,
  Home,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  MousePointerClick,
  Package,
  Palette,
  Play,
  Redo2,
  RotateCcw,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Sparkles,
  Square,
  Tablet,
  Terminal,
  Undo2,
  Unlock,
  Unplug,
  Upload,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  STUDIO_LANG_CODES,
  STUDIO_LOCALE_META,
  getScriptLayoutStyle,
  getStudioDictionary,
  type StudioLangCode,
} from '@/services/i18nEngine';
import {
  EXECUTIVE_THEME_LIST,
  getContrastRatio,
  getExecutiveTheme,
  pickAccessibleTextColor,
  type ExecutiveThemeId,
} from '@/services/themeEngine';
import { GOLDEN_BUILDS_CATALOG } from '@/services/goldenBuildsCatalog';
import {
  STUDIO_SECTION_IDS,
  applyFollowUpDelta,
  generateNeonSupabaseSql,
  generateSurprisePrompt,
  remixGraphWithLocks,
  synthesizeAppGraph,
  synthesizeFromSeed,
  type AppBlueprintGraph,
  type StudioSectionId,
  type VisualElementOverride,
} from '@/services/appArchitectBrain';
import {
  OPENROUTER_AUTH_CHANGE_EVENT,
  OPENROUTER_AUTH_ERROR_EVENT,
  OPENROUTER_QUOTA_EXHAUSTED_EVENT,
  OPENROUTER_FREE_MODELS,
  clearLastOpenRouterError,
  disconnectOpenRouter,
  enhanceDeltaWithOpenRouterFree,
  exchangeOpenRouterCodeFromUrl,
  generateSurgicalPatchWithOpenRouterFree,
  getSelectedFreeModel,
  isOpenRouterConnected,
  openOpenRouterAuthInNewTab,
  setSelectedFreeModel,
  startOpenRouterPkceLogin,
  streamXmlArtifactWithOpenRouterFree,
  type OpenRouterFreeModelId,
} from '@/services/openRouterAuth';
import {
  buildStudioVfsFiles,
  compileVfsToSrcDoc,
  registerEndlockPreviewServiceWorker,
  registerEsmImportPackages,
  upsertPackageJsonDeps,
  type StudioVfsMap,
  type StudioVfsPath,
  type StudioViewMode,
} from '@/services/inBrowserCompiler';
import {
  buildAssetPreviewUrlMapFromList,
  clearSessionSnapshot,
  getProjectUndoStackCount,
  loadProjectAssets,
  loadProjectVfs,
  loadSessionSnapshot,
  migrateLegacyVfsIfNeeded,
  popProjectUndoSnapshot,
  pushProjectUndoSnapshot,
  saveProjectVfs,
  saveSessionSnapshot,
  type PersistedStudioSessionSnapshot,
  type StoredBinaryAsset,
} from '@/services/indexedDbVfs';
import {
  countEnabledBoosters,
  injectStoreBoostersIntoHtml,
  loadStoreBoostersConfig,
} from '@/services/storeBoostersInjector';
import { FounderLabModal } from './FounderLabModal';
import { StoreBoostersModal } from './StoreBoostersModal';
import {
  extractDroppedEntries,
  importUniversalFiles,
  type UniversalInputEntry,
} from '@/services/universalFileImporter';
import {
  exportAppInFormat,
  type AppExportFormat,
} from '@/services/appExportDownloads';
import {
  applySurgicalPatches,
  buildDeterministicErrorRepairPatch,
} from '@/services/surgicalPatchEngine';
import { applyStreamedFileToVfs } from '@/services/xmlArtifactStreamer';
import {
  UNIFIED_STUDIO_STARTERS,
  detectUnifiedStudioIntent,
  generateUnifiedSurprisePrompt,
  type StudioArchitectureMetrics,
} from '@/services/studioScalingEngine';
import { decodeAppGraphFromHash } from '@/services/shareAppLink';
import {
  generateCoArchitectReply,
  getArchitectLocalePack,
  isAffirmativeBuildReply,
  synthesizeFullBuildPrompt,
  type ActiveAppContextSnapshot,
  type ArchitectTurn,
} from '@/services/coArchitectEngine';
import {
  autoFixGraphIssues,
  runIframeAutoQaTest,
  type QaTestReport,
} from '@/services/autoAppTester';
import {
  compareCollabPrompts,
  connectCollabRoom,
  createClientId,
  generateRoomCode,
  normalizeRoomCode,
  type CollabEnvelope,
  type CollabMember,
  type CollabRoomHandle,
  type CollabTransportState,
  type QueuedCollabPrompt,
} from '@/services/collabRoom';
import { StudioLogicGraph } from './StudioLogicGraph';
import { StudioGitHubSyncModal, StudioShareAppModal } from './StudioPublishModals';
import {
  StudioCollabRoomModal,
  StudioQaReportModal,
  StudioSeedModal,
} from './StudioFeatureModals';
import {
  StudioBuildStepsCard,
  StudioCompletionSummaryCard,
  buildSummaryForGraph,
  createBuildSteps,
  type BuildLogStep,
  type BuildSummaryData,
} from './StudioBuildFeed';
import {
  getStopTalkingLabel,
  getVoiceLocalePack,
  getVoiceStateSnapshot,
  isVoiceStopCommand,
  requestMicrophonePermission,
  setVoiceMode,
  speakWithArchitectVoice,
  startContinuousMicHearing,
  startSpeechRecognitionSession,
  stopSpeaking,
  subscribeVoiceState,
  type BuildTimelineStageId,
  type ContinuousMicHandle,
  type SpeechRecognitionHandle,
  type VoiceGenderMode,
  type VoiceStateSnapshot,
} from '@/services/voiceArchitectEngine';
import {
  LiveHearingTranscriptBar,
  LivePromptWriterCard,
  SoundwaveEqualizer,
  VoiceModeSwitcherBar,
} from './StudioVoiceArchitectUI';
import {
  buildAutonomousExecutionPrompt,
  buildCoFounderPlan,
  getAutonomousLabels,
  inventRandomCommercialIdea,
  localizeIdea,
  type AutonomousBuildPlan,
  type AutonomousControlMode,
  type AutonomousStageId,
  type UserActionChecklistItem,
} from '@/services/autonomousBuildOrchestrator';
import {
  AutonomousExecutionProgressCard,
  CoFounderPlanCard,
  ControlModeSelectorModal,
  UserActionHandoffCard,
} from './AutonomousCoFounderUI';
import {
  INITIAL_FREE_TOKENS,
  LOW_TOKEN_PROMPT_THRESHOLD,
  REWARDED_AD_TOKEN_BONUS,
  calculatePromptTokenCost,
  getAccountLocaleLabels,
  getOrCreateAccountForEmail,
  getOrCreateAccountForOpenRouter,
  isGuestModeActive,
  loadLocalAccount,
  restoreAccountFromCloud,
  saveLocalAccount,
  setGuestModeActive,
  syncAccountToCloud,
  type SavedStudioAppRecord,
  type StudioAccountProfile,
  type SyncedStudioSnapshot,
} from '@/services/studioAccountEngine';
import {
  StudioOnboardingGate,
  StudioRewardedAdModal,
  StudioYourIdPopover,
} from './StudioAccountModals';
import {
  GITHUB_AUTH_CHANGE_EVENT,
  checkGitHubOAuthSession,
  exchangeGitHubCodeFromUrl,
  getGitHubLocaleLabels,
  getLinkedGitHubRepo,
  getStoredGitHubUser,
  type GitHubLinkedRepoState,
  type GitHubUserProfile,
} from '@/services/githubSync';
import {
  getCloudLocaleLabels,
  loadCloudProjectConfig,
  persistCloudProjectConfig,
  publishAppToCloud,
  type CloudFrameworkPreset,
} from '@/services/endlockCloudEngine';
import { getTerminalLocaleLabels } from '@/services/sandboxRuntimeEngine';
import { EndlockCloudHub } from './EndlockCloudHub';
import { SandboxTerminalDrawer } from './SandboxTerminalDrawer';
import { StudioBadgesModal } from './StudioBadgesModal';
import { StudioSettingsModal } from './StudioSettingsModal';
import { getStudioPreferences } from '@/services/studioPreferences';
import { unlockStudioBadge, useStudioBadges } from '@/services/studioBadgesEngine';

type StudioTabMode = 'preview' | 'code' | 'graph';
type ViewportSize = '1440px' | '768px' | '375px';
type ComposerMode = 'instant' | 'architect';
type MobileDockPane = 'chat' | 'preview' | 'code';

interface StudioSnapshot {
  prompt: string;
  lang: StudioLangCode;
  themeId: ExecutiveThemeId;
  viewMode: StudioViewMode;
  graph: AppBlueprintGraph;
  vfs: StudioVfsMap;
  label?: string;
}

type FeedEntry =
  | { id: string; kind: 'user'; text: string; lang: StudioLangCode; senderLabel?: string }
  | { id: string; kind: 'architect'; text: string; lang: StudioLangCode; usedModel: string; ctaLabel: string; isGreeting?: boolean }
  | {
      id: string;
      kind: 'synthesized-prompt';
      prompt: string;
      lang: StudioLangCode;
      activeStage?: BuildTimelineStageId;
      completedStages?: BuildTimelineStageId[];
      isGame?: boolean;
    }
  | { id: string; kind: 'plan'; text: string; isStreaming: boolean; collapsed: boolean }
  | { id: string; kind: 'steps'; steps: BuildLogStep[]; isRunning: boolean; collapsed: boolean }
  | { id: string; kind: 'summary'; summary: BuildSummaryData };

interface InspectedElementState {
  id: string;
  tag: string;
  text: string;
  isEditableText: boolean;
  bg: string;
  color: string;
  hidden: boolean;
  rect: { top: number; left: number; width: number; height: number };
}

const VFS_FILE_LIST: StudioVfsPath[] = [
  'src/App.tsx',
  'src/components/Navbar.tsx',
  'src/components/OwnerDashboard.tsx',
  'src/data/store.ts',
  'manifest.json',
  'schema.sql',
];

const INSPECTOR_COLOR_SWATCHES = [
  { hex: '#047857', label: 'Emerald' },
  { hex: '#D97706', label: 'Gold' },
  { hex: '#0891B2', label: 'Cyan' },
  { hex: '#1D4ED8', label: 'Cobalt' },
  { hex: '#C2410C', label: 'Terracotta' },
  { hex: '#0F172A', label: 'Obsidian' },
  { hex: '#F8FAFC', label: 'Alabaster' },
];

const SECTION_LABELS: Record<StudioSectionId, { en: string; ar: string }> = {
  navbar: { en: 'Navbar', ar: 'الشريط العلوي' },
  hero: { en: 'Hero', ar: 'الواجهة الرئيسية' },
  catalog: { en: 'Catalog', ar: 'الكتالوج' },
  checkout: { en: 'Checkout', ar: 'الدفع' },
  ownerDashboard: { en: 'Owner', ar: 'لوحة المالك' },
};

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function renderBoldLines(text: string) {
  return text.split('\n').map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-1.5" />;
    const boldMatch = trimmed.match(/^\*\*(.+?)\*\*$/);
    if (boldMatch) {
      return (
        <div key={i} className="mt-1 text-[11.5px] font-bold text-[#1D4ED8]">
          {boldMatch[1]}
        </div>
      );
    }
    return (
      <div key={i} className="text-xs leading-relaxed text-[#0F172A]">
        {trimmed}
      </div>
    );
  });
}

export interface LobbyAutoAction {
  id: number;
  kind: 'build' | 'random' | 'autonomous';
  prompt?: string;
}

export interface EndlockStudioWorkspaceProps {
  initialHandoffPrompt?: string | null;
  onConsumeHandoff?: () => void;
  initialAutoAction?: LobbyAutoAction | null;
  onConsumeAutoAction?: () => void;
  initialProjectIdToLoad?: string | null;
  onConsumeProjectLoad?: () => void;
  onNavigateHomeLobby?: () => void;
  onOpenCloudTab?: () => void;
}

export const EndlockStudioWorkspace: React.FC<EndlockStudioWorkspaceProps> = ({
  initialHandoffPrompt,
  onConsumeHandoff,
  initialAutoAction,
  onConsumeAutoAction,
  initialProjectIdToLoad,
  onConsumeProjectLoad,
  onNavigateHomeLobby,
  onOpenCloudTab,
}) => {
  const [lang, setLang] = useState<StudioLangCode>('en');
  const [themeId, setThemeId] = useState<ExecutiveThemeId>('royal_emerald_gold');
  const [viewMode, setViewMode] = useState<StudioViewMode>('customer');
  const [viewport, setViewport] = useState<ViewportSize>(() => {
    const pref = getStudioPreferences().defaultViewport;
    if (pref === 'phone') return '375px';
    return typeof window !== 'undefined' && window.innerWidth < 768 ? '375px' : '1440px';
  });
  const [activeTab, setActiveTab] = useState<StudioTabMode>('preview');
  const [activeFile, setActiveFile] = useState<StudioVfsPath>('src/App.tsx');
  const [promptInput, setPromptInput] = useState<string>('');
  const [composerMode, setComposerMode] = useState<ComposerMode>('instant');
  const [activePrompt, setActivePrompt] = useState<string>(
    'Aurora Specialty Roastery & QR Table Menu'
  );
  const [runtimeIframeError, setRuntimeIframeError] = useState<string | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<AppExportFormat | null>(null);
  const [showStudioDownloadMenu, setShowStudioDownloadMenu] = useState<boolean>(false);
  const studioDownloadMenuRef = useRef<HTMLDivElement | null>(null);
  const [importingFiles, setImportingFiles] = useState<boolean>(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState<boolean>(false);
  const [projectBinaryAssets, setProjectBinaryAssets] = useState<StoredBinaryAsset[]>([]);
  const [selectedBinaryAssetPath, setSelectedBinaryAssetPath] = useState<string | null>(null);
  const studioDragDepthRef = useRef<number>(0);
  const studioFilePickerRef = useRef<HTMLInputElement | null>(null);
  const studioFolderPickerRef = useRef<HTMLInputElement | null>(null);
  const [showBlueprintsShelf, setShowBlueprintsShelf] = useState<boolean>(false);

  // Feature 5: One-Tap "Working on Phone" Touch Mode (auto-detect small screens)
  const [phoneMode, setPhoneMode] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768
  );
  const [mobilePane, setMobilePane] = useState<MobileDockPane>('chat');

  // OpenRouter 1-Click PKCE (:free) state — zero API key input boxes
  const [openRouterLinked, setOpenRouterLinked] = useState<boolean>(() => isOpenRouterConnected());
  const [openRouterConnecting, setOpenRouterConnecting] = useState<boolean>(false);
  const [openRouterFallbackUrl, setOpenRouterFallbackUrl] = useState<string | null>(null);
  const openRouterFallbackTimerRef = useRef<number | null>(null);
  const [freeModelId, setFreeModelId] = useState<OpenRouterFreeModelId>(() => getSelectedFreeModel());
  const [aiBusy, setAiBusy] = useState<boolean>(false);
  const aiBusyRef = useRef<boolean>(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiNoticeTone, setAiNoticeTone] = useState<'success' | 'info' | 'warn'>('info');

  // Feature 2: AI Co-Architect conversation memory & Real Spoken Voice + Continuous Hearing Engine
  const [architectHistory, setArchitectHistory] = useState<ArchitectTurn[]>([]);
  const [architectThinking, setArchitectThinking] = useState<boolean>(false);
  const [voiceState, setVoiceState] = useState<VoiceStateSnapshot>(() => getVoiceStateSnapshot());
  const [micListening, setMicListening] = useState<boolean>(false);
  const [micHearEnabled, setMicHearEnabled] = useState<boolean>(false);
  const [micInterimText, setMicInterimText] = useState<string>('');
  const [micAudioLevel, setMicAudioLevel] = useState<number>(0);
  const [micFallbackReason, setMicFallbackReason] = useState<string | null>(null);
  const [micFallbackDraft, setMicFallbackDraft] = useState<string>('');
  const recognitionRef = useRef<SpeechRecognitionHandle | null>(null);
  const continuousMicRef = useRef<ContinuousMicHandle | null>(null);
  const lastArchitectSpokenTextRef = useRef<string>('');
  const architectVoiceModeRef = useRef<VoiceGenderMode>(voiceState.mode);
  const pendingSuggestedEditRef = useRef<string | null>(null);
  const handleArchitectSubmitRef = useRef<(rawText: string) => Promise<void>>(async () => {});

  // Feature 3: "Build With a Friend" Live Co-Building Room
  const clientIdRef = useRef<string>(createClientId());
  const roomHandleRef = useRef<CollabRoomHandle | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [roomShareUrl, setRoomShareUrl] = useState<string>('');
  const [roomTransport, setRoomTransport] = useState<CollabTransportState>('offline');
  const [roomMembers, setRoomMembers] = useState<CollabMember[]>([]);
  const [showCollabModal, setShowCollabModal] = useState<boolean>(false);
  const [queuedPrompts, setQueuedPrompts] = useState<QueuedCollabPrompt[]>([]);
  const queuedPromptsRef = useRef<QueuedCollabPrompt[]>([]);
  const firstPromptSeenRef = useRef<boolean>(false);

  // Feature 4: Autonomous AI App QA Tester
  const [showQaModal, setShowQaModal] = useState<boolean>(false);
  const [qaRunning, setQaRunning] = useState<boolean>(false);
  const [qaReport, setQaReport] = useState<QaTestReport | null>(null);

  // Feature 6: Locked Section Remix + Seed-to-App
  const [lockedSections, setLockedSections] = useState<StudioSectionId[]>([]);
  const [showSeedModal, setShowSeedModal] = useState<boolean>(false);

  // Autonomous AI Co-Founder & Full-Control App Builder
  const autonomousLabels = useMemo(() => getAutonomousLabels(lang), [lang]);
  const [pendingControlPlan, setPendingControlPlan] = useState<AutonomousBuildPlan | null>(null);
  const [activePlanTogetherCard, setActivePlanTogetherCard] = useState<AutonomousBuildPlan | null>(null);
  const [autonomousRun, setAutonomousRun] = useState<{
    title: string;
    stage: AutonomousStageId | 'done';
    qaSummary: string | null;
  } | null>(null);
  const [handoffChecklist, setHandoffChecklist] = useState<UserActionChecklistItem[]>([]);
  const [lastControlMode, setLastControlMode] = useState<AutonomousControlMode | null>(null);
  const sessionHydratedRef = useRef<boolean>(false);
  const latestSessionBuilderRef = useRef<() => PersistedStudioSessionSnapshot | null>(() => null);

  // Click-to-Edit Visual Inspector, GitHub Sync, Share URL & Standalone Share Mode
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const [inspectorActive, setInspectorActive] = useState<boolean>(false);
  const [inspectedEl, setInspectedEl] = useState<InspectedElementState | null>(null);
  const [draftInspectText, setDraftInspectText] = useState<string>('');
  const [showGitHubModal, setShowGitHubModal] = useState<boolean>(false);
  const [githubUser, setGithubUser] = useState<GitHubUserProfile | null>(() => getStoredGitHubUser());
  const githubLabels = useMemo(() => getGitHubLocaleLabels(lang), [lang]);
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [showFounderLab, setShowFounderLab] = useState<boolean>(false);
  const [showStoreBoosters, setShowStoreBoosters] = useState<boolean>(false);
  const [boosterTick, setBoosterTick] = useState<number>(0);
  const [undoStackDepth, setUndoStackDepth] = useState<number>(0);
  const [showCloudHub, setShowCloudHub] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('cloud') === '1';
  });
  const cloudLabels = useMemo(() => getCloudLocaleLabels(lang), [lang]);
  const [showMoveToCloudConfirm, setShowMoveToCloudConfirm] = useState<boolean>(false);
  const [showStudioSettings, setShowStudioSettings] = useState<boolean>(false);
  const [showTerminalDrawer, setShowTerminalDrawer] = useState<boolean>(false);
  const terminalLabels = useMemo(() => getTerminalLocaleLabels(lang), [lang]);
  const [standaloneSharedMode, setStandaloneSharedMode] = useState<boolean>(false);
  const [fullPagePreviewMode, setFullPagePreviewMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(new URLSearchParams(window.location.search).get('previewFull'));
  });
  const [showBadgesModal, setShowBadgesModal] = useState<boolean>(false);
  const { unlockedCount: badgeUnlockedCount, totalCount: badgeTotalCount } = useStudioBadges();
  const [hasBuiltPreview, setHasBuiltPreview] = useState<boolean>(false);

  // Onboarding Gate, 5-Digit Cross-Device Account ID Sync & Rewarded Ad-Token Economy
  const [account, setAccount] = useState<StudioAccountProfile | null>(() => loadLocalAccount());
  const accountRef = useRef<StudioAccountProfile | null>(account);
  useEffect(() => {
    accountRef.current = account;
  }, [account]);
  const [guestTokens, setGuestTokens] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('endlock_guest_tokens_v1');
      if (raw !== null) {
        const parsed = Math.round(Number(raw));
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 9999) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_FREE_TOKENS;
  });
  const guestTokensRef = useRef<number>(guestTokens);
  useEffect(() => {
    guestTokensRef.current = guestTokens;
  }, [guestTokens]);
  const [guestMode, setGuestMode] = useState<boolean>(
    () => !loadLocalAccount()?.accountId && isGuestModeActive()
  );
  const [showOnboardingGate, setShowOnboardingGate] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#endlock-app=')) {
      return false;
    }
    return !isOpenRouterConnected() && !loadLocalAccount()?.accountId && !isGuestModeActive();
  });
  const [onboardingInitialStep, setOnboardingInitialStep] = useState<1 | 2>(1);
  const [onboardingInitialTab, setOnboardingInitialTab] = useState<'connect' | 'restore'>('connect');
  const [onboardingOptional, setOnboardingOptional] = useState<boolean>(false);
  const [accountOpenRouterError, setAccountOpenRouterError] = useState<string | null>(null);
  const [showIdPopover, setShowIdPopover] = useState<boolean>(false);
  const [showAdModal, setShowAdModal] = useState<boolean>(false);
  const [adModalPurpose, setAdModalPurpose] = useState<'tokens' | 'collab-gate'>('tokens');
  const [syncBanner, setSyncBanner] = useState<string | null>(null);
  const [savedApps, setSavedApps] = useState<SavedStudioAppRecord[]>([]);
  const savedAppsRef = useRef<SavedStudioAppRecord[]>([]);
  useEffect(() => {
    savedAppsRef.current = savedApps;
  }, [savedApps]);
  const [myCollabAdStatus, setMyCollabAdStatus] = useState<'pending' | 'watching' | 'verified'>('pending');
  const myCollabAdStatusRef = useRef<'pending' | 'watching' | 'verified'>('pending');
  useEffect(() => {
    myCollabAdStatusRef.current = myCollabAdStatus;
  }, [myCollabAdStatus]);
  const roomMembersRef = useRef<CollabMember[]>([]);
  useEffect(() => {
    roomMembersRef.current = roomMembers;
  }, [roomMembers]);
  const pendingLowTokenPromptRef = useRef<boolean>(false);
  const deferredGreetingTimerRef = useRef<number | null>(null);
  const langRef = useRef<StudioLangCode>(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  useEffect(() => {
    return () => {
      if (deferredGreetingTimerRef.current !== null) {
        window.clearTimeout(deferredGreetingTimerRef.current);
      }
    };
  }, []);
  const accountLabels = useMemo(() => getAccountLocaleLabels(lang), [lang]);
  const allCollabMembersVerified = useMemo(() => {
    if (!roomCode) return true;
    if (roomMembers.length === 0) return myCollabAdStatus === 'verified';
    return roomMembers.every((m) =>
      m.clientId === clientIdRef.current ? myCollabAdStatus === 'verified' : m.adStatus === 'verified'
    );
  }, [roomCode, roomMembers, myCollabAdStatus]);

  const initialGraph = useMemo(
    () =>
      synthesizeAppGraph({
        prompt: 'Aurora Specialty Roastery & QR Table Menu',
        lang: 'en',
        themeId: 'royal_emerald_gold',
        viewMode: 'customer',
        goldenBlueprintId: 'specialty_cafe_qr',
      }),
    []
  );

  const initialVfs = useMemo(
    () =>
      buildStudioVfsFiles({
        prompt: initialGraph.prompt,
        lang: 'en',
        themeId: 'royal_emerald_gold',
        viewMode: 'customer',
        graph: initialGraph,
      }),
    [initialGraph]
  );

  const [graph, setGraph] = useState<AppBlueprintGraph>(initialGraph);
  const graphRef = useRef<AppBlueprintGraph>(initialGraph);
  const lastGoodGraphRef = useRef<AppBlueprintGraph>(initialGraph);
  const [vfs, setVfs] = useState<StudioVfsMap>(initialVfs);
  const vfsRef = useRef<StudioVfsMap>(initialVfs);
  const lastGoodVfsRef = useRef<StudioVfsMap>(initialVfs);
  const themeIdRef = useRef<ExecutiveThemeId>('royal_emerald_gold');
  const autoHealStateRef = useRef<{ attempts: number; lastErrorKey: string; healing: boolean }>({
    attempts: 0,
    lastErrorKey: '',
    healing: false,
  });
  const autoHealTimerRef = useRef<number | null>(null);
  const [autoHealedNotice, setAutoHealedNotice] = useState<string | null>(null);
  const [linkedGitHubRepo, setLinkedGitHubRepo] = useState<GitHubLinkedRepoState | null>(() =>
    getLinkedGitHubRepo(initialGraph.blueprintId || 'endlock-project')
  );
  useEffect(() => {
    setLinkedGitHubRepo(getLinkedGitHubRepo(graph.blueprintId || 'endlock-project'));
  }, [graph.blueprintId]);

  const [history, setHistory] = useState<StudioSnapshot[]>([
    {
      prompt: initialGraph.prompt,
      lang: 'en',
      themeId: 'royal_emerald_gold',
      viewMode: 'customer',
      graph: initialGraph,
      vfs: initialVfs,
      label: 'Global Starter: Specialty Roastery',
    },
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const [feed, setFeed] = useState<FeedEntry[]>([]);

  useEffect(() => {
    graphRef.current = graph;
  }, [graph]);
  useEffect(() => {
    vfsRef.current = vfs;
  }, [vfs]);

  // Layer 3: Register scoped preview Service Worker (/__preview__/ only) non-blockingly
  useEffect(() => {
    void registerEndlockPreviewServiceWorker().catch(() => {});
  }, []);

  // Layer 1: Hydrate/migrate per-project IndexedDB Virtual Filesystem safely
  const vfsHydratedProjectRef = useRef<string | null>(null);
  useEffect(() => {
    const projectId = graph.blueprintId || 'endlock-project';
    if (vfsHydratedProjectRef.current === projectId) return;
    vfsHydratedProjectRef.current = projectId;
    let cancelled = false;
    void (async () => {
      try {
        const res = await migrateLegacyVfsIfNeeded(projectId, vfsRef.current);
        if (!cancelled && res.files && Object.keys(res.files).length > 0 && Object.keys(vfsRef.current).length === 0) {
          setVfs(res.files);
        }
      } catch {
        // non-blocking fallback keeps active in-memory VFS
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [graph.blueprintId]);

  // Layer 1: Debounced persistence of active project VFS to IndexedDB
  useEffect(() => {
    if (!sessionHydratedRef.current) return;
    const projectId = graph.blueprintId || 'endlock-project';
    if (Object.keys(vfs).length === 0) return;
    const timer = window.setTimeout(() => {
      void saveProjectVfs(projectId, vfs).catch(() => {});
    }, 650);
    return () => {
      window.clearTimeout(timer);
    };
  }, [graph.blueprintId, vfs]);

  // Automatic Zero-Loss Session Resume: restore full workspace, chat, voice memory & files on load
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (typeof window !== 'undefined' && window.location.hash.startsWith('#endlock-app=')) {
          sessionHydratedRef.current = true;
          return;
        }
        const saved = await loadSessionSnapshot();
        if (cancelled) return;
        if (saved && saved.version === 1) {
          const validLang = (STUDIO_LOCALE_META[saved.lang as StudioLangCode]
            ? saved.lang
            : 'en') as StudioLangCode;
          setLang(validLang);
          if (saved.themeId) setThemeId(saved.themeId as ExecutiveThemeId);
          if (saved.viewMode === 'customer' || saved.viewMode === 'owner') {
            setViewMode(saved.viewMode);
          }
          if (saved.voiceMode === 'male' || saved.voiceMode === 'female' || saved.voiceMode === 'mute') {
            setVoiceMode(saved.voiceMode);
          }
          if (saved.composerMode === 'instant' || saved.composerMode === 'architect') {
            setComposerMode(saved.composerMode);
          }
          if (typeof saved.activePrompt === 'string') setActivePrompt(saved.activePrompt);
          if (typeof saved.promptInput === 'string') setPromptInput(saved.promptInput);
          if (typeof saved.hasBuiltPreview === 'boolean') setHasBuiltPreview(saved.hasBuiltPreview);
          if (saved.activeFilePath) setActiveFile(saved.activeFilePath as StudioVfsPath);
          if (Array.isArray(saved.savedApps) && saved.savedApps.length > 0) {
            setSavedApps(saved.savedApps as unknown as SavedStudioAppRecord[]);
          }
          if (Array.isArray(saved.messages) && saved.messages.length > 0) {
            setFeed(saved.messages as unknown as FeedEntry[]);
          }
          if (Array.isArray(saved.architectHistory) && saved.architectHistory.length > 0) {
            setArchitectHistory(saved.architectHistory as unknown as ArchitectTurn[]);
          }
          if (saved.graph && typeof saved.graph === 'object') {
            const restoredGraph = saved.graph as unknown as AppBlueprintGraph;
            graphRef.current = restoredGraph;
            lastGoodGraphRef.current = restoredGraph;
            setGraph(restoredGraph);
          }
          if (saved.files && Object.keys(saved.files).length > 0) {
            vfsRef.current = saved.files;
            lastGoodVfsRef.current = saved.files;
            setVfs(saved.files);
          }
          if (!accountRef.current && typeof saved.tokensRemaining === 'number' && Number.isFinite(saved.tokensRemaining)) {
            const safeTokens = Math.max(0, Math.round(saved.tokensRemaining));
            guestTokensRef.current = safeTokens;
            setGuestTokens(safeTokens);
          }
          if (saved.controlMode === 'plan-together' || saved.controlMode === 'full-privilege') {
            setLastControlMode(saved.controlMode);
          }
          if (saved.activePlan && typeof saved.activePlan === 'object') {
            setActivePlanTogetherCard(saved.activePlan as unknown as AutonomousBuildPlan);
          }
          if (saved.autonomousStage && saved.autonomousRunTitle) {
            setAutonomousRun({
              title: saved.autonomousRunTitle,
              stage: saved.autonomousStage as AutonomousStageId | 'done',
              qaSummary: saved.autonomousQaSummary || null,
            });
          }
          if (Array.isArray(saved.handoffChecklist) && saved.handoffChecklist.length > 0) {
            setHandoffChecklist(saved.handoffChecklist as unknown as UserActionChecklistItem[]);
          }

          const hasMeaningfulProgress =
            (Array.isArray(saved.messages) && saved.messages.length > 0) ||
            (Array.isArray(saved.architectHistory) && saved.architectHistory.length > 0) ||
            Boolean(saved.hasBuiltPreview) ||
            Boolean(saved.activePlan);
          if (hasMeaningfulProgress) {
            setShowOnboardingGate(false);
            setOnboardingOptional(false);
            setAiNoticeTone('info');
            setAiNotice(getAutonomousLabels(validLang).sessionResumedNotice);
          }
        }
      } catch {
        // non-blocking recovery fallback
      } finally {
        if (!cancelled) {
          sessionHydratedRef.current = true;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    themeIdRef.current = themeId;
  }, [themeId]);
  useEffect(() => {
    aiBusyRef.current = aiBusy;
  }, [aiBusy]);
  useEffect(() => {
    queuedPromptsRef.current = queuedPrompts;
  }, [queuedPrompts]);

  const dict = useMemo(() => getStudioDictionary(lang), [lang]);
  const archPack = useMemo(() => getArchitectLocalePack(lang), [lang]);
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);
  const isArUi = lang === 'ar' || lang === 'ur';

  const assetUrlMap = useMemo(
    () => buildAssetPreviewUrlMapFromList(projectBinaryAssets),
    [projectBinaryAssets]
  );

  const activeProjectKey = graph.seed || graph.blueprintId || 'endlock-app';

  const compileResult = useMemo(() => {
    const base = compileVfsToSrcDoc(vfs, lang, themeId, assetUrlMap);
    if (!base.srcDoc) return base;
    const boosters = loadStoreBoostersConfig(activeProjectKey);
    if (countEnabledBoosters(boosters) === 0) return base;
    const brandTitle = (isArUi ? graph.brandAr : graph.brandEn) || graph.brandEn || 'Endlock App';
    return {
      ...base,
      srcDoc: injectStoreBoostersIntoHtml(base.srcDoc, boosters, {
        brandTitle,
        currencySymbol: graph.currency === 'EUR' ? '€' : graph.currency === 'GBP' ? '£' : '$',
      }),
    };
  }, [vfs, lang, themeId, assetUrlMap, activeProjectKey, boosterTick, isArUi, graph.brandAr, graph.brandEn, graph.currency]);

  useEffect(() => {
    void getProjectUndoStackCount(activeProjectKey).then((count) => {
      setUndoStackDepth(count);
    });
  }, [activeProjectKey]);

  useEffect(() => {
    if (!compileResult.errorMessage && !compileResult.usedRollback && Object.keys(vfs).length > 0) {
      lastGoodVfsRef.current = vfs;
    }
  }, [compileResult.errorMessage, compileResult.usedRollback, vfs]);

  // Keep latest session builder ref updated for instant save on tab close / visibility change
  useEffect(() => {
    latestSessionBuilderRef.current = () => ({
      version: 1,
      savedAt: Date.now(),
      lang,
      themeId,
      viewMode,
      voiceMode: voiceState.mode,
      composerMode,
      activePrompt,
      promptInput,
      hasBuiltPreview,
      activeFilePath: activeFile,
      previewHtml: compileResult.srcDoc,
      tokensRemaining: account ? account.tokens : guestTokens,
      graph: graph as unknown as Record<string, unknown>,
      files: vfs,
      messages: feed as unknown as Array<Record<string, unknown>>,
      architectHistory: architectHistory as unknown as Array<Record<string, unknown>>,
      savedApps: savedApps as unknown as Array<Record<string, unknown>>,
      autonomousStage: autonomousRun ? autonomousRun.stage : null,
      autonomousRunTitle: autonomousRun ? autonomousRun.title : null,
      autonomousQaSummary: autonomousRun ? autonomousRun.qaSummary : null,
      controlMode: lastControlMode,
      activePlan: activePlanTogetherCard ? (activePlanTogetherCard as unknown as Record<string, unknown>) : null,
      handoffChecklist: handoffChecklist as unknown as Array<Record<string, unknown>>,
    });
  }, [
    lang,
    themeId,
    viewMode,
    voiceState.mode,
    composerMode,
    activePrompt,
    promptInput,
    hasBuiltPreview,
    activeFile,
    compileResult.srcDoc,
    account,
    guestTokens,
    graph,
    vfs,
    feed,
    architectHistory,
    savedApps,
    autonomousRun,
    lastControlMode,
    activePlanTogetherCard,
    handoffChecklist,
  ]);

  // Debounced auto-save after every message, voice turn, file edit, stage, or token update
  useEffect(() => {
    if (!sessionHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      const snap = latestSessionBuilderRef.current();
      if (snap) void saveSessionSnapshot(snap).catch(() => {});
      try {
        localStorage.setItem('endlock_active_project_id', activeProjectKey);
      } catch {
        // ignore storage quota errors
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [
    lang,
    themeId,
    viewMode,
    voiceState.mode,
    composerMode,
    activePrompt,
    promptInput,
    hasBuiltPreview,
    activeFile,
    activeProjectKey,
    account?.tokens,
    guestTokens,
    graph,
    vfs,
    feed,
    architectHistory,
    savedApps,
    autonomousRun,
    lastControlMode,
    activePlanTogetherCard,
    handoffChecklist,
  ]);

  const activeProjectKeyRef = useRef(activeProjectKey);
  useEffect(() => {
    activeProjectKeyRef.current = activeProjectKey;
  }, [activeProjectKey]);

  // Flush snapshot immediately before close, refresh, or switching away
  useEffect(() => {
    const flushNow = () => {
      if (!sessionHydratedRef.current) return;
      const snap = latestSessionBuilderRef.current();
      if (snap) void saveSessionSnapshot(snap).catch(() => {});
      try {
        localStorage.setItem('endlock_active_project_id', activeProjectKeyRef.current);
      } catch {
        // ignore storage quota errors
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [feed, architectThinking]);

  // Receive 1-click "Build This in Endlock Studio" spec handoff from Endlock Chat
  useEffect(() => {
    if (!initialHandoffPrompt || !initialHandoffPrompt.trim()) return;
    setPromptInput(initialHandoffPrompt.trim().slice(0, 1200));
    setComposerMode('instant');
    setAiNoticeTone('info');
    setAiNotice(
      isArUi
        ? 'تم تحميل المواصفات من المحادثة — اضغط إرسال للبناء فوراً!'
        : 'Loaded spec from Endlock Chat — press Enter or Send to build it live!'
    );
    onConsumeHandoff?.();
  }, [initialHandoffPrompt, onConsumeHandoff, isArUi]);

  // Receive direct actions from the Welcome Lobby (Start Building, Random Idea, Make AI Build It)
  const consumedAutoActionIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!initialAutoAction || consumedAutoActionIdRef.current === initialAutoAction.id) return;
    consumedAutoActionIdRef.current = initialAutoAction.id;
    setShowOnboardingGate(false);
    setOnboardingOptional(false);
    unlockStudioBadge('first_spark');
    const kind = initialAutoAction.kind;
    const rawPrompt = (initialAutoAction.prompt || '').trim();
    onConsumeAutoAction?.();

    window.setTimeout(() => {
      if (kind === 'random') {
        const template = inventRandomCommercialIdea(langRef.current);
        const localized = localizeIdea(template, langRef.current);
        const plan = buildCoFounderPlan({
          ideaTitle: localized.title,
          prompt: localized.prompt,
          source: 'random',
          lang: langRef.current,
          ideaCategory: template.category,
          isOpenRouterConnected: isOpenRouterConnected(),
        });
        const defaultMode = getStudioPreferences().defaultControlMode;
        if (defaultMode === 'full-privilege') {
          setLastControlMode('full-privilege');
          void executeAutonomousBuild(plan);
        } else if (defaultMode === 'plan-together') {
          setLastControlMode('plan-together');
          setActivePlanTogetherCard(plan);
          speakWithArchitectVoice({
            text: `${plan.spokenAnnouncement} ${plan.confirmationQuestion}`,
            lang: langRef.current,
            modeOverride: architectVoiceModeRef.current,
            interrupt: true,
          });
        } else {
          setPendingControlPlan(plan);
          speakWithArchitectVoice({
            text: plan.spokenAnnouncement,
            lang: langRef.current,
            modeOverride: architectVoiceModeRef.current,
            interrupt: true,
          });
        }
      } else if (kind === 'autonomous' && rawPrompt) {
        setPromptInput(rawPrompt);
        const shortTitle = rawPrompt.length > 56 ? `${rawPrompt.slice(0, 56).trim()}…` : rawPrompt;
        const plan = buildCoFounderPlan({
          ideaTitle: shortTitle,
          prompt: rawPrompt,
          source: 'user',
          lang: langRef.current,
          isOpenRouterConnected: isOpenRouterConnected(),
        });
        setActivePlanTogetherCard(null);
        setHandoffChecklist([]);
        const defaultMode = getStudioPreferences().defaultControlMode;
        if (defaultMode === 'full-privilege') {
          setLastControlMode('full-privilege');
          void executeAutonomousBuild(plan);
        } else if (defaultMode === 'plan-together') {
          setLastControlMode('plan-together');
          setActivePlanTogetherCard(plan);
          speakWithArchitectVoice({
            text: `${plan.spokenAnnouncement} ${plan.confirmationQuestion}`,
            lang: langRef.current,
            modeOverride: architectVoiceModeRef.current,
            interrupt: true,
          });
        } else {
          setPendingControlPlan(plan);
          speakWithArchitectVoice({
            text: plan.spokenAnnouncement,
            lang: langRef.current,
            modeOverride: architectVoiceModeRef.current,
            interrupt: true,
          });
        }
      } else if (rawPrompt) {
        setPromptInput('');
        setComposerMode('instant');
        setActiveTab('preview');
        enqueueOrRunBuild({
          userText: rawPrompt,
          mode: 'full',
          targetLang: langRef.current,
          allowOpenRouter: true,
        });
      }
    }, 120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAutoAction]);

  // Open a specific saved or newly imported project selected in the Welcome Lobby
  useEffect(() => {
    if (!initialProjectIdToLoad) return;
    const targetId = initialProjectIdToLoad;
    onConsumeProjectLoad?.();
    let cancelled = false;
    void (async () => {
      try {
        const activeSnap = await loadSessionSnapshot();
        const activeBpId = (activeSnap?.graph as { blueprintId?: string } | null)?.blueprintId;
        if (activeSnap && activeBpId === targetId) {
          const assets = await loadProjectAssets(targetId);
          if (!cancelled) {
            setProjectBinaryAssets(assets);
            setShowOnboardingGate(false);
            setActiveTab('preview');
            setAiNoticeTone('info');
            setAiNotice(getAutonomousLabels(langRef.current).sessionResumedNotice);
          }
          return;
        }
        const [files, assets] = await Promise.all([
          loadProjectVfs(targetId),
          loadProjectAssets(targetId),
        ]);
        if (!cancelled && (Object.keys(files).length > 0 || assets.length > 0)) {
          let pkgName = '';
          if (files['package.json']) {
            try {
              const parsed = JSON.parse(files['package.json']) as { name?: string };
              if (parsed?.name) pkgName = String(parsed.name);
            } catch {
              // ignore
            }
          }
          const cleanName =
            pkgName ||
            targetId
              .replace(/^imp[_-]+/i, '')
              .replace(/[_-]+/g, ' ')
              .replace(/\b\w/g, (c) => c.toUpperCase())
              .trim() ||
            'Imported Project';

          if (Object.keys(files).length > 0) {
            vfsRef.current = files;
            lastGoodVfsRef.current = files;
            setVfs(files);
          }
          setProjectBinaryAssets(assets);
          setSelectedBinaryAssetPath(null);
          setGraph((prev) => ({
            ...prev,
            blueprintId: targetId,
            brandEn: cleanName,
            brandAr: cleanName,
            prompt: cleanName,
          }));
          setActivePrompt(cleanName);
          setHasBuiltPreview(true);
          setActiveTab('preview');
          setShowOnboardingGate(false);
          const keys = Object.keys(files);
          const firstFile = (
            files['src/App.tsx']
              ? 'src/App.tsx'
              : files['src/App.jsx']
                ? 'src/App.jsx'
                : files['index.html']
                  ? 'index.html'
                  : keys.find((k) => /\.html?$/i.test(k)) || keys[0] || 'index.html'
          ) as StudioVfsPath;
          setActiveFile(firstFile);
          setAiNoticeTone('success');
          setAiNotice(
            `Opened "${cleanName}" (${keys.length} files${assets.length > 0 ? `, ${assets.length} media/3D assets` : ''}).`
          );
        }
      } catch {
        // non-blocking fallback keeps active workspace open
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialProjectIdToLoad, onConsumeProjectLoad]);

  const syncInspectorToIframe = useCallback(
    (enabled: boolean, overrides?: Record<string, VisualElementOverride>) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage({ __endlockInspectorToggle: enabled }, '*');
      if (overrides) {
        win.postMessage({ __endlockApplyVisualOverrides: overrides }, '*');
      }
    },
    []
  );

  useEffect(() => {
    syncInspectorToIframe(inspectorActive, graph.visualOverrides || {});
  }, [inspectorActive, graph.visualOverrides, syncInspectorToIframe]);

  const pushSnapshot = useCallback(
    (next: StudioSnapshot) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, next].slice(-30);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [historyIndex]
  );

  const commitGraphAndVfs = useCallback(
    (
      nextGraph: AppBlueprintGraph,
      opts?: { snapshotLabel?: string; skipVfsRecompile?: boolean; vfsOverride?: StudioVfsMap }
    ): { compileMs: number; ok: boolean; metrics: StudioArchitectureMetrics } => {
      const targetVfs = opts?.vfsOverride
        ? opts.vfsOverride
        : opts?.skipVfsRecompile
          ? vfs
          : buildStudioVfsFiles({
              prompt: nextGraph.prompt,
              lang: nextGraph.lang,
              themeId: nextGraph.themeId,
              viewMode: nextGraph.roles.activeRole,
              graph: nextGraph,
            });

      let measuredCompileMs = compileResult.compileMs;
      let measuredMetrics = compileResult.metrics;
      if (!opts?.skipVfsRecompile) {
        const compiledCheck = compileVfsToSrcDoc(targetVfs, nextGraph.lang, nextGraph.themeId);
        measuredCompileMs = compiledCheck.compileMs;
        measuredMetrics = compiledCheck.metrics;
        if (compiledCheck.usedRollback || compiledCheck.errorMessage) {
          const safeGraph = lastGoodGraphRef.current;
          const safeVfs =
            Object.keys(lastGoodVfsRef.current).length > 0
              ? lastGoodVfsRef.current
              : buildStudioVfsFiles({
                  prompt: safeGraph.prompt,
                  lang: safeGraph.lang,
                  themeId: safeGraph.themeId,
                  viewMode: safeGraph.roles.activeRole,
                  graph: safeGraph,
                });
          setGraph(safeGraph);
          setVfs(safeVfs);
          vfsRef.current = safeVfs;
          setRuntimeIframeError('Rolled back cleanly to lastGoodGraph');
          return { compileMs: measuredCompileMs, ok: false, metrics: measuredMetrics };
        }
      }

      // Auto-snapshot current project state into persistent IndexedDB Undo Stack before follow-up edits
      const currentFiles = vfsRef.current || vfs;
      if (Object.keys(currentFiles).length > 0 && targetVfs !== currentFiles) {
        const projKey = nextGraph.seed || nextGraph.blueprintId || 'endlock-app';
        let serializedGraph: string | undefined;
        try {
          serializedGraph = JSON.stringify(graphRef.current || graph);
        } catch {
          serializedGraph = undefined;
        }
        void pushProjectUndoSnapshot({
          projectId: projKey,
          files: currentFiles,
          label: opts?.snapshotLabel || nextGraph.prompt || 'Edit',
          activePrompt: activePrompt,
          themeId: themeId,
          graphJson: serializedGraph,
        }).then((depth) => setUndoStackDepth(depth));
      }

      lastGoodGraphRef.current = nextGraph;
      lastGoodVfsRef.current = targetVfs;
      graphRef.current = nextGraph;
      vfsRef.current = targetVfs;
      setRuntimeIframeError(null);
      setActivePrompt(nextGraph.prompt);
      setLang(nextGraph.lang);
      setThemeId(nextGraph.themeId);
      setViewMode(nextGraph.roles.activeRole);
      setGraph(nextGraph);
      setVfs(targetVfs);

      pushSnapshot({
        prompt: nextGraph.prompt,
        lang: nextGraph.lang,
        themeId: nextGraph.themeId,
        viewMode: nextGraph.roles.activeRole,
        graph: nextGraph,
        vfs: targetVfs,
        label: opts?.snapshotLabel || nextGraph.prompt,
      });

      // Optional Auto-Redeploy to Endlock Cloud when enabled for this project
      const projectIdForCloud = nextGraph.blueprintId || nextGraph.seed || 'endlock-project';
      try {
        const cloudCfg = loadCloudProjectConfig(
          projectIdForCloud,
          nextGraph.brandEn || projectIdForCloud
        );
        if (cloudCfg.autoRedeployOnSave && cloudCfg.customSlug && !cloudCfg.paused) {
          const freshCompiled = compileVfsToSrcDoc(targetVfs, nextGraph.lang, nextGraph.themeId);
          if (!freshCompiled.usedRollback && !freshCompiled.errorMessage && freshCompiled.srcDoc) {
            const ownerAcctId = accountRef.current?.accountId || 'guest';
            void publishAppToCloud({
              appId: projectIdForCloud,
              slug: cloudCfg.customSlug,
              title: cloudCfg.projectTitle || nextGraph.brandEn || projectIdForCloud,
              description: nextGraph.prompt || '',
              lang: nextGraph.lang,
              ownerAccountId: ownerAcctId,
              compiledHtml: freshCompiled.srcDoc,
              allowOverwriteSameApp: true,
            }).then((pubRes) => {
              if (pubRes.ok && pubRes.app) {
                const nextVer = (cloudCfg.deployments?.length || 0) + 1;
                persistCloudProjectConfig(projectIdForCloud, {
                  ...cloudCfg,
                  deployments: [
                    {
                      id: `dep_${Date.now().toString(36)}`,
                      versionLabel: `v${nextVer}`,
                      slug: pubRes.app.slug,
                      createdAt: Date.now(),
                      buildCommand: cloudCfg.buildCommand,
                      outputDir: cloudCfg.outputDir,
                      rootDir: cloudCfg.rootDir,
                      frameworkPreset: cloudCfg.frameworkPreset,
                      status: 'Success' as const,
                      compiledHtml: freshCompiled.srcDoc,
                      note: 'Auto-redeployed from Studio save',
                    },
                    ...(cloudCfg.deployments || []),
                  ].slice(0, 12),
                });
              }
            });
          }
        }
      } catch {
        // ignore background cloud auto-redeploy errors
      }

      return { compileMs: measuredCompileMs, ok: true, metrics: measuredMetrics };
    },
    [pushSnapshot, vfs, compileResult.compileMs, compileResult.metrics]
  );

  const updateStepsEntry = useCallback(
    (
      entryId: string,
      updater: (prev: Extract<FeedEntry, { kind: 'steps' }>) => Extract<FeedEntry, { kind: 'steps' }>
    ) => {
      setFeed((prev) =>
        prev.map((item) => (item.id === entryId && item.kind === 'steps' ? updater(item) : item))
      );
    },
    []
  );

  const updatePromptWriterEntry = useCallback(
    (
      entryId: string,
      updater: (
        prev: Extract<FeedEntry, { kind: 'synthesized-prompt' }>
      ) => Extract<FeedEntry, { kind: 'synthesized-prompt' }>
    ) => {
      setFeed((prev) =>
        prev.map((item) =>
          item.id === entryId && item.kind === 'synthesized-prompt' ? updater(item) : item
        )
      );
    },
    []
  );

  const runAnimatedBuildRef = useRef<
    (params: {
      userText: string;
      mode: 'full' | 'followup';
      goldenId?: string;
      allowOpenRouter?: boolean;
      fromRemote?: boolean;
      senderLabel?: string;
      directGraph?: AppBlueprintGraph;
      targetLang?: StudioLangCode;
      promptWriterId?: string;
      narrateStages?: boolean;
    }) => Promise<void>
  >(async () => {});

  const enqueueOrRunBuild = useCallback(
    (params: {
      userText: string;
      mode: 'full' | 'followup';
      goldenId?: string;
      allowOpenRouter?: boolean;
      fromRemote?: boolean;
      senderId?: string;
      senderLabel?: string;
      ts?: number;
      eventId?: string;
      directGraph?: AppBlueprintGraph;
      targetLang?: StudioLangCode;
      promptWriterId?: string;
      narrateStages?: boolean;
    }) => {
      const effectiveTs = params.ts ?? Date.now();
      const effectiveSender = params.senderId || clientIdRef.current;
      const effectiveId = params.eventId || `${effectiveSender}_${effectiveTs}`;

      // Multiplayer Room Per-Player Ad Gate: require all connected players to finish 1 ad check first
      if (roomCode && roomHandleRef.current) {
        const everyoneReady = roomMembersRef.current.every((m) =>
          m.clientId === clientIdRef.current
            ? myCollabAdStatusRef.current === 'verified'
            : m.adStatus === 'verified'
        );
        if (!everyoneReady) {
          setShowCollabModal(true);
          setAiNoticeTone('warn');
          setAiNotice(accountLabels.waitingPlayersAds);
          return;
        }
      }

      // Dynamic Complexity-Based Token Economy (1-5 tokens per build, 10 starting, +3 per rewarded ad)
      if (!params.fromRemote) {
        const { cost: promptCost, reason: costReason } = calculatePromptTokenCost(params.userText);
        const currentTokens = accountRef.current ? accountRef.current.tokens : guestTokensRef.current;
        if (currentTokens < promptCost) {
          setAdModalPurpose('tokens');
          setShowAdModal(true);
          setAiNoticeTone('warn');
          setAiNotice(`${accountLabels.lowTokensToast} (⚡ -${promptCost} · ${costReason})`);
          return;
        }
        const remaining = Math.max(0, currentTokens - promptCost);
        if (accountRef.current) {
          const updatedProfile: StudioAccountProfile = {
            ...accountRef.current,
            tokens: remaining,
            updatedAt: Date.now(),
          };
          accountRef.current = updatedProfile;
          setAccount(updatedProfile);
          saveLocalAccount(updatedProfile);
        } else {
          guestTokensRef.current = remaining;
          setGuestTokens(remaining);
          try {
            localStorage.setItem('endlock_guest_tokens_v1', String(remaining));
          } catch {
            // ignore storage errors
          }
        }
        if (remaining <= LOW_TOKEN_PROMPT_THRESHOLD) {
          pendingLowTokenPromptRef.current = true;
        }
      }

      if (aiBusyRef.current) {
        const queuedItem: QueuedCollabPrompt = {
          eventId: effectiveId,
          senderId: effectiveSender,
          prompt: params.userText,
          mode: params.mode,
          lang: params.targetLang || lang,
          goldenId: params.goldenId,
          ts: effectiveTs,
        };
        setQueuedPrompts((prev) => [...prev, queuedItem].sort(compareCollabPrompts));
        setAiNoticeTone('info');
        setAiNotice(dict.collabQueuedNotice);
        return;
      }

      void runAnimatedBuildRef.current(params);
    },
    [accountLabels.lowTokensToast, accountLabels.waitingPlayersAds, dict.collabQueuedNotice, lang, phoneMode, roomCode]
  );

  const runAnimatedBuild = useCallback(
    async (params: {
      userText: string;
      mode: 'full' | 'followup';
      goldenId?: string;
      allowOpenRouter?: boolean;
      fromRemote?: boolean;
      senderLabel?: string;
      directGraph?: AppBlueprintGraph;
      targetLang?: StudioLangCode;
      promptWriterId?: string;
      narrateStages?: boolean;
    }) => {
      if (aiBusyRef.current) return;
      const cleanText = params.userText.trim();
      if (!cleanText && !params.goldenId && !params.directGraph) return;

      const effectiveLang = params.targetLang || lang;
      const localIsAr = effectiveLang === 'ar' || effectiveLang === 'ur';
      const vPack = getVoiceLocalePack(effectiveLang);

      setAiBusy(true);
      aiBusyRef.current = true;
      setAiNotice(null);
      setInspectedEl(null);
      firstPromptSeenRef.current = true;
      autoHealStateRef.current = { attempts: 0, lastErrorKey: '', healing: false };
      setAutoHealedNotice(null);

      const stamp = Date.now().toString(36);
      const userEntryId = `u-${stamp}`;
      const stepsEntryId = `s-${stamp}`;
      const summaryEntryId = `sum-${stamp}`;
      const unifiedIntent = detectUnifiedStudioIntent(cleanText || params.directGraph?.prompt || '');
      const initialSteps = createBuildSteps(localIsAr, params.mode, unifiedIntent.kind);

      setFeed((prev) => [
        ...prev,
        {
          id: userEntryId,
          kind: 'user',
          text: cleanText || (params.directGraph ? params.directGraph.prompt : 'Blueprint'),
          lang: effectiveLang,
          senderLabel: params.senderLabel,
        },
        {
          id: stepsEntryId,
          kind: 'steps',
          isRunning: true,
          collapsed: false,
          steps: initialSteps.map((s, i) => (i === 0 ? { ...s, status: 'running' } : s)),
        },
      ]);

      // Broadcast progress to friend room if local origin
      if (!params.fromRemote && roomHandleRef.current) {
        roomHandleRef.current.send({
          kind: 'build-progress',
          steps: initialSteps.map((s, i) => (i === 0 ? { ...s, status: 'running' } : s)),
          isRunning: true,
          feedId: stepsEntryId,
          promptText: cleanText,
        });
      }

      try {
        let engineLabel = '12-Layer Global Brain';
        let nextGraph: AppBlueprintGraph;
        let summaryTag: string | undefined;
        let surgicalVfsOverride: StudioVfsMap | undefined;

        if (params.directGraph) {
          await sleepMs(80);
          nextGraph = params.directGraph;
          summaryTag = params.directGraph.seed;
        } else if (params.goldenId) {
          await sleepMs(90);
          nextGraph = synthesizeAppGraph({
            prompt: cleanText,
            lang: effectiveLang,
            themeId,
            viewMode,
            goldenBlueprintId: params.goldenId,
          });
          summaryTag = localIsAr ? nextGraph.brandAr : nextGraph.brandEn;
        } else {
          let remoteDelta = null;
          const existingFilesCount = Object.keys(vfsRef.current).length;

          // Live XML Artifact Streaming (<endlockArtifact> / <endlockAction>) with token-by-token file opening & instant npm install
          if (params.allowOpenRouter && openRouterLinked) {
            let streamCommittedVfs: StudioVfsMap = { ...vfsRef.current };
            const streamBaseVfs: StudioVfsMap = { ...vfsRef.current };
            let streamChangedAny = false;
            const streamInstalledPkgs: string[] = [];
            let lastChunkFlushMs = 0;
            const planEntryId = `plan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            let planEntryCreated = false;
            let lastPlanFlushMs = 0;

            const xmlRes = await streamXmlArtifactWithOpenRouterFree({
              prompt: cleanText,
              mode: params.mode === 'followup' && existingFilesCount > 0 ? 'followup' : 'full',
              existingFiles: streamBaseVfs,
              currentGraph: graphRef.current,
              preferredModel: freeModelId,
              callbacks: {
                onArtifactStart: (meta) => {
                  setAiNoticeTone('info');
                  setAiNotice(`Streaming artifact: ${meta.title}`);
                },
                onPlanOpen: () => {
                  if (planEntryCreated) return;
                  planEntryCreated = true;
                  setFeed((prev) => [
                    ...prev,
                    { id: planEntryId, kind: 'plan', text: '', isStreaming: true, collapsed: false },
                  ]);
                },
                onPlanChunk: ({ fullContent }) => {
                  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
                  if (now - lastPlanFlushMs < 48) return;
                  lastPlanFlushMs = now;
                  setFeed((prev) =>
                    prev.map((item) =>
                      item.id === planEntryId && item.kind === 'plan'
                        ? { ...item, text: fullContent, isStreaming: true }
                        : item
                    )
                  );
                },
                onPlanClose: ({ content }) => {
                  setFeed((prev) => {
                    const exists = prev.some((item) => item.id === planEntryId);
                    if (!exists) {
                      return [
                        ...prev,
                        { id: planEntryId, kind: 'plan', text: content, isStreaming: false, collapsed: false },
                      ];
                    }
                    return prev.map((item) =>
                      item.id === planEntryId && item.kind === 'plan'
                        ? { ...item, text: content, isStreaming: false }
                        : item
                    );
                  });
                },
                onFileOpen: ({ filePath }) => {
                  setActiveFile(filePath as StudioVfsPath);
                  setActiveTab('code');
                  setAiNoticeTone('info');
                  setAiNotice(`Opening & streaming ${filePath}...`);
                },
                onFileChunk: ({ filePath, fullContent, isPatch }) => {
                  if (isPatch) return;
                  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
                  if (now - lastChunkFlushMs < 48) return;
                  lastChunkFlushMs = now;
                  const liveVfs: StudioVfsMap = { ...streamCommittedVfs, [filePath]: fullContent };
                  setVfs(liveVfs);
                },
                onFileClose: ({ filePath, content, isPatch }) => {
                  const applied = applyStreamedFileToVfs(streamCommittedVfs, filePath, content, isPatch);
                  if (applied.ok && !applied.blocked) {
                    streamCommittedVfs = applied.files;
                    streamChangedAny = true;
                    setVfs({ ...streamCommittedVfs });
                    setActiveFile(filePath as StudioVfsPath);
                  }
                },
                onShellCommand: ({ packages }) => {
                  if (packages.length === 0) return;
                  registerEsmImportPackages(packages);
                  streamCommittedVfs = upsertPackageJsonDeps(streamCommittedVfs, packages);
                  streamChangedAny = true;
                  for (const pkg of packages) {
                    if (!streamInstalledPkgs.includes(pkg)) streamInstalledPkgs.push(pkg);
                  }
                  setVfs({ ...streamCommittedVfs });
                  setAiNoticeTone('success');
                  setAiNotice(`Registered ${packages.join(', ')} -> esm.sh importmap`);
                },
                onLockedFileBlocked: (blockedPath) => {
                  setAiNoticeTone('warn');
                  setAiNotice(`Protected config file locked: ${blockedPath}`);
                },
              },
            });

            if (xmlRes.usedRemoteAi && streamChangedAny) {
              const check = compileVfsToSrcDoc(streamCommittedVfs, effectiveLang, themeId);
              if (!check.errorMessage && !check.usedRollback) {
                surgicalVfsOverride = streamCommittedVfs;
                engineLabel = `${xmlRes.usedModel} · xml stream${
                  streamInstalledPkgs.length > 0 ? ` (+${streamInstalledPkgs.length} pkg)` : ''
                }`;
              } else {
                // Restore safe baseline if streamed output did not compile cleanly
                setVfs(streamBaseVfs);
              }
            }
          }

          // Surgical Diff & Patch fallback for follow-up edits on existing VFS (3x faster, 3x-5x fewer tokens)
          if (!surgicalVfsOverride && params.mode === 'followup' && existingFilesCount > 0 && params.allowOpenRouter && openRouterLinked) {
            const surgicalRes = await generateSurgicalPatchWithOpenRouterFree({
              prompt: cleanText,
              existingFiles: vfsRef.current,
              currentGraph: graphRef.current,
              preferredModel: freeModelId,
            });
            if (surgicalRes.patchResult && surgicalRes.patchResult.ok && surgicalRes.patchResult.appliedCount > 0) {
              const check = compileVfsToSrcDoc(surgicalRes.patchResult.files, effectiveLang, themeId);
              if (!check.errorMessage && !check.usedRollback) {
                surgicalVfsOverride = surgicalRes.patchResult.files;
                engineLabel = `${surgicalRes.usedModel} · surgical patch`;
              }
            }
          }

          if (!surgicalVfsOverride && params.allowOpenRouter && openRouterLinked) {
            const aiRes = await enhanceDeltaWithOpenRouterFree({
              prompt: cleanText,
              currentGraph: graphRef.current,
              preferredModel: freeModelId,
            });
            remoteDelta = aiRes.delta;
            if (aiRes.usedRemoteAi) {
              engineLabel = aiRes.usedModel;
            } else if (aiRes.fallbackReason) {
              setAiNoticeTone('info');
              setAiNotice(aiRes.fallbackReason);
            }
          } else if (!surgicalVfsOverride) {
            await sleepMs(80);
          }

          if (params.mode === 'full') {
            nextGraph = synthesizeAppGraph({
              prompt: cleanText,
              lang: effectiveLang,
              themeId,
              viewMode,
            });
            summaryTag = nextGraph.blueprintId;
          } else {
            const res = applyFollowUpDelta(graphRef.current, cleanText, remoteDelta || undefined);
            nextGraph = res.nextGraph;
            summaryTag = surgicalVfsOverride ? `patch(${Object.keys(surgicalVfsOverride).length} files)` : res.summaryTag;
          }
        }

        const isGameBuild = unifiedIntent.kind === 'game';
        const timelineStages: Array<{
          stepIdx: number;
          stageId: BuildTimelineStageId;
          completed: BuildTimelineStageId[];
          spoken: string;
          delayMs: number;
        }> = [
          {
            stepIdx: 0,
            stageId: 'arch',
            completed: ['prompt'],
            spoken: isGameBuild ? vPack.narrationStages.gameArch : vPack.narrationStages.arch,
            delayMs: params.narrateStages ? 340 : 75,
          },
          {
            stepIdx: 1,
            stageId: 'ui',
            completed: ['prompt', 'arch'],
            spoken: isGameBuild ? vPack.narrationStages.gameUi : vPack.narrationStages.ui,
            delayMs: params.narrateStages ? 360 : 75,
          },
          {
            stepIdx: 2,
            stageId: 'qa',
            completed: ['prompt', 'arch', 'ui'],
            spoken: vPack.narrationStages.qa,
            delayMs: params.narrateStages ? 300 : 75,
          },
          {
            stepIdx: 3,
            stageId: 'ready',
            completed: ['prompt', 'arch', 'ui', 'qa'],
            spoken: isGameBuild ? vPack.narrationStages.gameReady : vPack.narrationStages.ready,
            delayMs: params.narrateStages ? 180 : 0,
          },
        ];

        for (const st of timelineStages) {
          const nextSteps = initialSteps.map((s, i) => ({
            ...s,
            status: (i <= st.stepIdx ? 'done' : i === st.stepIdx + 1 ? 'running' : 'pending') as BuildLogStep['status'],
          }));
          updateStepsEntry(stepsEntryId, (entry) => ({ ...entry, steps: nextSteps }));
          if (params.promptWriterId) {
            updatePromptWriterEntry(params.promptWriterId, (entry) => ({
              ...entry,
              activeStage: st.stageId,
              completedStages: st.completed,
              isGame: isGameBuild,
            }));
          }
          if (params.narrateStages && st.stageId !== 'ready') {
            speakWithArchitectVoice({
              text: st.spoken,
              lang: effectiveLang,
              interrupt: false,
            });
          }
          if (st.delayMs > 0) await sleepMs(st.delayMs);
        }

        const { compileMs, metrics } = commitGraphAndVfs(nextGraph, {
          snapshotLabel: summaryTag || cleanText,
          vfsOverride: surgicalVfsOverride,
        });
        setHasBuiltPreview(true);
        unlockStudioBadge('first_spark');
        // Track saved app history for 5-digit cross-device sync
        setSavedApps((prev) => {
          const entry: SavedStudioAppRecord = {
            id: nextGraph.seed,
            name: nextGraph.brandEn || cleanText.slice(0, 42) || 'Studio App',
            prompt: cleanText.slice(0, 300),
            updatedAt: Date.now(),
            graph: nextGraph,
          };
          const nextList = [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 12);
          if (nextList.length >= 5) {
            unlockStudioBadge('master_builder');
          }
          return nextList;
        });
        if (phoneMode) {
          setViewport('375px');
          setMobilePane('preview');
        }
        if (pendingLowTokenPromptRef.current) {
          pendingLowTokenPromptRef.current = false;
          setAiNoticeTone('warn');
          setAiNotice(getAccountLocaleLabels(effectiveLang).lowTokensToast);
          window.setTimeout(() => {
            setAdModalPurpose('tokens');
            setShowAdModal(true);
          }, 550);
        }
        await sleepMs(75);

        updateStepsEntry(stepsEntryId, (entry) => ({
          ...entry,
          isRunning: false,
          collapsed: false,
          steps: entry.steps.map((s) => ({ ...s, status: 'done' })),
        }));
        if (params.promptWriterId) {
          updatePromptWriterEntry(params.promptWriterId, (entry) => ({
            ...entry,
            activeStage: 'ready',
            completedStages: ['prompt', 'arch', 'ui', 'qa', 'ready'],
            isGame: isGameBuild,
          }));
        }
        if (params.narrateStages) {
          speakWithArchitectVoice({
            text: isGameBuild ? vPack.narrationStages.gameReady : vPack.narrationStages.ready,
            lang: effectiveLang,
            interrupt: false,
          });
        }

        const targetIsAr = nextGraph.lang === 'ar' || nextGraph.lang === 'ur';
        const summary = buildSummaryForGraph(nextGraph, {
          isAr: targetIsAr,
          brainMs: nextGraph.brainMs,
          compileMs,
          engineLabel: isGameBuild ? '60 FPS Game Engine' : engineLabel,
          summaryTag: `${nextGraph.seed}${summaryTag ? ` · ${summaryTag}` : ''}`,
          scaleBadge: metrics.badgeText,
          verifiedImports: metrics.verifiedImports,
          autoHealedCount: metrics.autoHealedCount,
          creationKind: unifiedIntent.kind,
        });

        setFeed((prev) => [...prev, { id: summaryEntryId, kind: 'summary', summary }]);
        setActiveTab('preview');

        // Sync completed compiled state to friend room immediately
        if (!params.fromRemote && roomHandleRef.current) {
          roomHandleRef.current.send({
            kind: 'build-complete',
            graph: nextGraph,
            summary,
            feedId: summaryEntryId,
          });
        }
      } catch {
        commitGraphAndVfs(lastGoodGraphRef.current);
        setRuntimeIframeError('Recovered via lastGoodGraph fallback');
        updateStepsEntry(stepsEntryId, (entry) => ({
          ...entry,
          isRunning: false,
          steps: entry.steps.map((s) => (s.status === 'running' ? { ...s, status: 'done' } : s)),
        }));
      } finally {
        setAiBusy(false);
        aiBusyRef.current = false;

        // Auto-drain next queued prompt from friend room immediately after active build completes
        if (queuedPromptsRef.current.length > 0) {
          const [nextUp, ...rest] = [...queuedPromptsRef.current].sort(compareCollabPrompts);
          queuedPromptsRef.current = rest;
          setQueuedPrompts(rest);
          window.setTimeout(() => {
            void runAnimatedBuildRef.current({
              userText: nextUp.prompt,
              mode: nextUp.mode,
              goldenId: nextUp.goldenId,
              targetLang: nextUp.lang,
              fromRemote: nextUp.senderId !== clientIdRef.current,
              senderLabel: nextUp.senderId === clientIdRef.current ? undefined : 'Friend',
              allowOpenRouter: true,
            });
          }, 120);
        }
      }
    },
    [lang, themeId, viewMode, openRouterLinked, freeModelId, commitGraphAndVfs, updateStepsEntry, updatePromptWriterEntry, phoneMode]
  );

  useEffect(() => {
    runAnimatedBuildRef.current = runAnimatedBuild;
  }, [runAnimatedBuild]);

  // Connect to "Build With a Friend" live room (cross-tab + SSE cross-device)
  const joinCollabRoomByCode = useCallback(
    (rawCode: string) => {
      const clean = normalizeRoomCode(rawCode);
      if (!clean) return;
      roomHandleRef.current?.close();

      const handle = connectCollabRoom({
        roomCode: clean,
        clientId: clientIdRef.current,
        label: isArUi ? 'مشارك' : 'Builder',
        onTransportChange: (st) => setRoomTransport(st),
        onEvent: (env: CollabEnvelope, isRemote: boolean) => {
          const p = env.payload;
          if (p.kind === 'presence') {
            setRoomMembers((prev) => {
              if (p.action === 'leave') return prev.filter((m) => m.clientId !== env.clientId);
              if (prev.some((m) => m.clientId === env.clientId)) return prev;
              return [
                ...prev,
                {
                  clientId: env.clientId,
                  label: p.label,
                  joinedAt: env.ts,
                  adStatus: env.clientId === clientIdRef.current ? myCollabAdStatusRef.current : 'pending',
                },
              ];
            });
            // Rebroadcast our current ad check status so late joiners see an accurate checklist
            if (isRemote && p.action === 'join') {
              handle.send({
                kind: 'ad-status',
                adState: myCollabAdStatusRef.current,
                label: isArUi ? 'مشارك' : 'Builder',
              });
            }
            return;
          }

          if (p.kind === 'ad-status') {
            setRoomMembers((prev) => {
              const exists = prev.some((m) => m.clientId === env.clientId);
              if (!exists) {
                return [
                  ...prev,
                  {
                    clientId: env.clientId,
                    label: p.label,
                    joinedAt: env.ts,
                    adStatus: p.adState,
                  },
                ];
              }
              return prev.map((m) =>
                m.clientId === env.clientId ? { ...m, adStatus: p.adState } : m
              );
            });
            return;
          }

          if (!isRemote) return;

          if (p.kind === 'sync-request') {
            if (hasBuiltPreview) {
              handle.send({ kind: 'sync-state', graph: graphRef.current });
            }
            return;
          }

          if (p.kind === 'sync-state') {
            commitGraphAndVfs(p.graph, { snapshotLabel: `Room Sync ${p.graph.seed}` });
            setHasBuiltPreview(true);
            return;
          }

          if (p.kind === 'build-progress') {
            setFeed((prev) => {
              const exists = prev.some((it) => it.id === p.feedId && it.kind === 'steps');
              if (exists) {
                return prev.map((it) =>
                  it.id === p.feedId && it.kind === 'steps'
                    ? { ...it, steps: p.steps, isRunning: p.isRunning }
                    : it
                );
              }
              return [
                ...prev,
                { id: `rf-${p.feedId}`, kind: 'user', text: p.promptText, lang, senderLabel: 'Friend' },
                { id: p.feedId, kind: 'steps', steps: p.steps, isRunning: p.isRunning, collapsed: false },
              ];
            });
            return;
          }

          if (p.kind === 'build-complete') {
            commitGraphAndVfs(p.graph, { snapshotLabel: `Friend Build ${p.graph.seed}` });
            setHasBuiltPreview(true);
            setFeed((prev) => {
              const updated = prev.map((it) =>
                it.kind === 'steps' && it.isRunning
                  ? { ...it, isRunning: false, steps: it.steps.map((s) => ({ ...s, status: 'done' as const })) }
                  : it
              );
              if (updated.some((it) => it.id === p.feedId)) return updated;
              return [...updated, { id: p.feedId, kind: 'summary', summary: p.summary }];
            });
            return;
          }

          if (p.kind === 'prompt') {
            if (p.isFirstPrompt && !firstPromptSeenRef.current && aiBusyRef.current) {
              setAiNoticeTone('info');
              setAiNotice(dict.collabTieWinnerNotice);
            }
            enqueueOrRunBuild({
              userText: p.prompt,
              mode: p.mode,
              goldenId: p.goldenId,
              targetLang: p.lang,
              fromRemote: true,
              senderId: env.clientId,
              senderLabel: 'Friend',
              ts: env.ts,
              eventId: env.eventId,
            });
          }
        },
      });

      roomHandleRef.current = handle;
      setRoomCode(clean);
      setRoomShareUrl(handle.shareUrl);
      setMyCollabAdStatus('pending');
      myCollabAdStatusRef.current = 'pending';
      setRoomMembers([{ clientId: clientIdRef.current, label: 'You', joinedAt: Date.now(), adStatus: 'pending' }]);
      setAiNoticeTone('success');
      setAiNotice(
        isArUi ? `متصل بغرفة الأصدقاء: ${clean}` : `Connected to Live Room ${clean}`
      );
    },
    [commitGraphAndVfs, dict.collabTieWinnerNotice, enqueueOrRunBuild, hasBuiltPreview, isArUi, lang]
  );

  const handleCreateRoom = () => {
    const code = generateRoomCode();
    joinCollabRoomByCode(code);
  };

  const handleLeaveRoom = () => {
    roomHandleRef.current?.close();
    roomHandleRef.current = null;
    setRoomCode(null);
    setRoomShareUrl('');
    setRoomTransport('offline');
    setRoomMembers([]);
    setQueuedPrompts([]);
    setMyCollabAdStatus('pending');
    myCollabAdStatusRef.current = 'pending';
  };

  const handleStartMyCollabAdCheck = useCallback(() => {
    setMyCollabAdStatus('watching');
    myCollabAdStatusRef.current = 'watching';
    setRoomMembers((prev) =>
      prev.map((m) => (m.clientId === clientIdRef.current ? { ...m, adStatus: 'watching' } : m))
    );
    roomHandleRef.current?.send({
      kind: 'ad-status',
      adState: 'watching',
      label: isArUi ? 'مشارك' : 'Builder',
    });
    setAdModalPurpose('collab-gate');
    setShowAdModal(true);
  }, [isArUi]);

  const handleAdModalComplete = useCallback(() => {
    if (adModalPurpose === 'collab-gate') {
      setMyCollabAdStatus('verified');
      myCollabAdStatusRef.current = 'verified';
      setRoomMembers((prev) =>
        prev.map((m) => (m.clientId === clientIdRef.current ? { ...m, adStatus: 'verified' } : m))
      );
      roomHandleRef.current?.send({
        kind: 'ad-status',
        adState: 'verified',
        label: isArUi ? 'مشارك' : 'Builder',
      });
      setAiNoticeTone('success');
      setAiNotice(accountLabels.allPlayersReady);
      return;
    }

    if (accountRef.current) {
      const updated: StudioAccountProfile = {
        ...accountRef.current,
        tokens: accountRef.current.tokens + REWARDED_AD_TOKEN_BONUS,
        updatedAt: Date.now(),
      };
      accountRef.current = updated;
      setAccount(updated);
      saveLocalAccount(updated);
      setAiNoticeTone('success');
      setAiNotice(`+${REWARDED_AD_TOKEN_BONUS} ${accountLabels.tokensLabel}! (${updated.tokens})`);
      return;
    }

    const nextGuestTokens = guestTokensRef.current + REWARDED_AD_TOKEN_BONUS;
    guestTokensRef.current = nextGuestTokens;
    setGuestTokens(nextGuestTokens);
    try {
      localStorage.setItem('endlock_guest_tokens_v1', String(nextGuestTokens));
    } catch {
      // ignore storage errors
    }
    setAiNoticeTone('success');
    setAiNotice(`+${REWARDED_AD_TOKEN_BONUS} ${accountLabels.tokensLabel}! (${nextGuestTokens})`);
  }, [accountLabels.allPlayersReady, accountLabels.tokensLabel, adModalPurpose, isArUi]);

  const handleRestoreAccountById = useCallback(
    async (rawId: string): Promise<{ ok: boolean; error: string | null }> => {
      const res = await restoreAccountFromCloud(rawId);
      if (!res.found || !res.account || !res.snapshot) {
        return { ok: false, error: res.error || 'Account ID not found.' };
      }
      accountRef.current = res.account;
      setAccount(res.account);
      setLang(res.snapshot.lang);
      setThemeId(res.snapshot.themeId as ExecutiveThemeId);
      setViewMode(res.snapshot.viewMode);
      if (res.snapshot.activePrompt) setActivePrompt(res.snapshot.activePrompt);
      const restoredSavedApps = Array.isArray(res.snapshot.savedApps) ? res.snapshot.savedApps : [];
      setSavedApps(restoredSavedApps);
      if (Array.isArray(res.snapshot.feed) && res.snapshot.feed.length > 0) {
        setFeed(res.snapshot.feed as unknown as FeedEntry[]);
      }
      if (Array.isArray(res.snapshot.architectHistory)) {
        setArchitectHistory(res.snapshot.architectHistory);
      }
      if (res.snapshot.voiceMode === 'male' || res.snapshot.voiceMode === 'female' || res.snapshot.voiceMode === 'mute') {
        setVoiceMode(res.snapshot.voiceMode);
      }
      if (res.snapshot.composerMode === 'instant' || res.snapshot.composerMode === 'architect') {
        setComposerMode(res.snapshot.composerMode);
      }
      if (res.snapshot.activeFilePath) {
        setActiveFile(res.snapshot.activeFilePath as StudioVfsPath);
      }
      if (res.snapshot.controlMode === 'plan-together' || res.snapshot.controlMode === 'full-privilege') {
        setLastControlMode(res.snapshot.controlMode);
      }
      if (res.snapshot.activePlan && typeof res.snapshot.activePlan === 'object') {
        setActivePlanTogetherCard(res.snapshot.activePlan as unknown as AutonomousBuildPlan);
      }
      if (res.snapshot.autonomousStage && res.snapshot.autonomousRunTitle) {
        setAutonomousRun({
          title: res.snapshot.autonomousRunTitle,
          stage: res.snapshot.autonomousStage as AutonomousStageId | 'done',
          qaSummary: res.snapshot.autonomousQaSummary || null,
        });
      }
      if (Array.isArray(res.snapshot.handoffChecklist)) {
        setHandoffChecklist(res.snapshot.handoffChecklist as unknown as UserActionChecklistItem[]);
      }
      if (res.snapshot.graph) {
        commitGraphAndVfs(res.snapshot.graph, { snapshotLabel: `ID #${res.account.accountId}` });
        setHasBuiltPreview(Boolean(res.snapshot.hasBuiltPreview));
      }
      if (res.snapshot.files && Object.keys(res.snapshot.files).length > 0) {
        setVfs(res.snapshot.files);
      }
      const restoredCount = restoredSavedApps.length;
      const latestName =
        restoredSavedApps[0]?.name ||
        res.snapshot.graph?.brandEn ||
        res.account.latestBuildName ||
        'Workspace';
      const labels = getAccountLocaleLabels(res.snapshot.lang);
      setSyncBanner(
        `${labels.syncedFromPrefix} #${res.account.accountId}: ${restoredCount} ${labels.savedAppsLabel.toLowerCase()}, ${labels.latestBuildLabel.toLowerCase()} '${latestName}' ready`
      );
      setGuestModeActive(false);
      setGuestMode(false);
      setShowOnboardingGate(false);
      setOnboardingOptional(false);
      setAiNoticeTone('success');
      setAiNotice(`${labels.syncedFromPrefix} #${res.account.accountId}`);
      return { ok: true, error: null };
    },
    [commitGraphAndVfs]
  );

  const handleConnectEmail = useCallback(
    (email: string) => {
      const assigned = getOrCreateAccountForEmail(email, langRef.current);
      accountRef.current = assigned;
      setAccount(assigned);
      setGuestMode(false);
      setGuestModeActive(false);
      setShowOnboardingGate(false);
      setOnboardingOptional(false);
      setSyncBanner(`Account ID #${assigned.accountId} unlocked for ${email} — Laptop ↔ Phone sync is live!`);
      setAiNoticeTone('success');
      setAiNotice(`Unlocked Sync ID #${assigned.accountId}`);
    },
    []
  );

  const handleContinueGuest = useCallback(() => {
    setGuestModeActive(true);
    setGuestMode(true);
    setShowOnboardingGate(false);
    setOnboardingOptional(false);
    setSyncBanner(
      "Guest Mode active — add your email/account anytime via 'Get Your ID' in the header to unlock your 5-digit Laptop ↔ Phone Sync ID."
    );
  }, []);

  // Subscribe to voice synthesis state & cleanup on unmount
  useEffect(() => {
    const unsubscribe = subscribeVoiceState((snap) => {
      setVoiceState(snap);
      architectVoiceModeRef.current = snap.mode;
    });
    return () => {
      unsubscribe();
      continuousMicRef.current?.stop();
      continuousMicRef.current = null;
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      stopSpeaking();
    };
  }, []);

  // Echo-safe continuous microphone lifecycle in Talk to AI Architect mode
  useEffect(() => {
    if (composerMode !== 'architect' || !micHearEnabled) {
      if (continuousMicRef.current) {
        continuousMicRef.current.stop();
        continuousMicRef.current = null;
      }
      setMicInterimText('');
      return;
    }

    const vPack = getVoiceLocalePack(lang);
    const handle = startContinuousMicHearing({
      lang,
      onInterim: (text) => setMicInterimText(text),
      onAudioLevel: (level) => setMicAudioLevel(level),
      onFinalSentence: (sentence) => {
        setMicInterimText('');
        if (isVoiceStopCommand(sentence)) {
          handleStopTalkingRef.current();
          return;
        }
        unlockStudioBadge('voice_architect');
        void handleArchitectSubmitRef.current(sentence);
      },
      onError: (message) => {
        const msg = message || vPack.micUnsupported;
        setMicHearEnabled(false);
        setMicInterimText('');
        setMicAudioLevel(0);
        continuousMicRef.current = null;
        setMicFallbackReason(msg);
        setAiNoticeTone('warn');
        setAiNotice(msg);
      },
    });
    continuousMicRef.current = handle;

    if (handle && (voiceState.isSpeaking || architectThinking)) {
      handle.setPaused(true);
    }

    return () => {
      handle?.stop();
      if (continuousMicRef.current === handle) {
        continuousMicRef.current = null;
      }
    };
    // Only restart recognition when mode, enabled flag, or language changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composerMode, micHearEnabled, lang]);

  // Pause mic capture automatically while Endlock AI is speaking so it never hears its own voice
  useEffect(() => {
    if (!continuousMicRef.current) return;
    continuousMicRef.current.setPaused(voiceState.isSpeaking || architectThinking);
  }, [voiceState.isSpeaking, architectThinking]);

  // Cleanup collab room on unmount
  useEffect(() => {
    return () => {
      roomHandleRef.current?.close();
    };
  }, []);

  // Complete OpenRouter PKCE callback, load #endlock-app=... shared URL, or auto-join ?room=...
  useEffect(() => {
    let active = true;
    const transitionToConnectedStudio = (announceNotice?: boolean) => {
      if (!active) return;
      const alreadyAssigned =
        accountRef.current &&
        accountRef.current.openRouterConnected &&
        accountRef.current.accountId;
      const assigned = alreadyAssigned
        ? accountRef.current!
        : getOrCreateAccountForOpenRouter(langRef.current);
      if (!alreadyAssigned) {
        accountRef.current = assigned;
        setAccount(assigned);
      }
      setOpenRouterLinked(true);
      setOpenRouterConnecting(false);
      setOpenRouterFallbackUrl(null);
      setAccountOpenRouterError(null);
      setGuestMode(false);
      setGuestModeActive(false);
      setShowOnboardingGate(false);
      setOnboardingOptional(false);
      if (announceNotice) {
        setAiNoticeTone('success');
        setAiNotice(`Connected (Free AI) · ID #${assigned.accountId}`);
      }
      if (deferredGreetingTimerRef.current !== null) {
        window.clearTimeout(deferredGreetingTimerRef.current);
      }
      deferredGreetingTimerRef.current = window.setTimeout(() => {
        if (!active || architectVoiceModeRef.current === 'mute') return;
        try {
          const greeting = getStudioDictionary(langRef.current).architectWelcomeGreeting;
          lastArchitectSpokenTextRef.current = greeting;
          speakWithArchitectVoice({
            text: greeting,
            lang: langRef.current,
            interrupt: true,
          });
        } catch {
          // ignore autoplay rejections cleanly
        }
      }, 250);
    };

    const syncLinked = () => {
      if (!active) return;
      const linked = isOpenRouterConnected();
      if (!linked) {
        setOpenRouterLinked(false);
        return;
      }
      transitionToConnectedStudio(false);
    };
    const onAuthError = (ev: Event) => {
      if (!active) return;
      const detail = (ev as CustomEvent<{ error?: string }>).detail;
      const msg = detail?.error?.trim();
      if (!msg) return;
      setOpenRouterConnecting(false);
      setAccountOpenRouterError(msg);
      setAiNoticeTone('warn');
      setAiNotice(msg);
      clearLastOpenRouterError();
    };
    const onQuotaExhausted = (ev: Event) => {
      if (!active) return;
      const detail = (ev as CustomEvent<{ message?: string }>).detail;
      const msg = detail?.message?.trim();
      if (!msg) return;
      setAiNoticeTone('warn');
      setAiNotice(msg);
    };
    window.addEventListener(OPENROUTER_AUTH_CHANGE_EVENT, syncLinked);
    window.addEventListener(OPENROUTER_AUTH_ERROR_EVENT, onAuthError);
    window.addEventListener(OPENROUTER_QUOTA_EXHAUSTED_EVENT, onQuotaExhausted);
    window.addEventListener('storage', syncLinked);

    void exchangeOpenRouterCodeFromUrl()
      .then((res) => {
        if (!active) return;
        if (res.connected) {
          transitionToConnectedStudio(true);
        } else if (res.error) {
          setOpenRouterConnecting(false);
          setAccountOpenRouterError(res.error);
          setAiNoticeTone('warn');
          setAiNotice(res.error);
          clearLastOpenRouterError();
        }
      })
      .catch(() => {
        if (active) setOpenRouterConnecting(false);
      });

    const syncGitHub = () => {
      if (!active) return;
      setGithubUser(getStoredGitHubUser());
      setLinkedGitHubRepo(getLinkedGitHubRepo(graphRef.current.blueprintId || 'endlock-project'));
    };
    window.addEventListener(GITHUB_AUTH_CHANGE_EVENT, syncGitHub);
    void exchangeGitHubCodeFromUrl().then((ghRes) => {
      if (!active) return;
      if (ghRes.connected && ghRes.user) {
        setGithubUser(ghRes.user);
        setAiNoticeTone('success');
        setAiNotice(`GitHub connected as @${ghRes.user.login}`);
      } else if (ghRes.error) {
        setAiNoticeTone('warn');
        setAiNotice(ghRes.error);
      }
    });
    void checkGitHubOAuthSession().then((profile) => {
      if (active && profile) setGithubUser(profile);
    });

    if (typeof window !== 'undefined') {
      if (window.location.hash.startsWith('#endlock-app=')) {
        void decodeAppGraphFromHash(window.location.hash).then((sharedGraph) => {
          if (!active || !sharedGraph) return;
          const sharedVfs = buildStudioVfsFiles({
            prompt: sharedGraph.prompt,
            lang: sharedGraph.lang,
            themeId: sharedGraph.themeId,
            viewMode: sharedGraph.roles.activeRole,
            graph: sharedGraph,
          });
          setGraph(sharedGraph);
          setVfs(sharedVfs);
          setLang(sharedGraph.lang);
          setThemeId(sharedGraph.themeId);
          setViewMode(sharedGraph.roles.activeRole);
          setActivePrompt(sharedGraph.prompt);
          setLockedSections(sharedGraph.lockedSections || []);
          lastGoodGraphRef.current = sharedGraph;
          setHasBuiltPreview(true);
          setStandaloneSharedMode(true);
        });
      }

      const urlRoom = new URLSearchParams(window.location.search).get('room');
      if (urlRoom && urlRoom.trim().length >= 4) {
        window.setTimeout(() => {
          if (active) joinCollabRoomByCode(urlRoom);
        }, 120);
      }
    }

    return () => {
      active = false;
      window.removeEventListener(OPENROUTER_AUTH_CHANGE_EVENT, syncLinked);
      window.removeEventListener(OPENROUTER_AUTH_ERROR_EVENT, onAuthError);
      window.removeEventListener(GITHUB_AUTH_CHANGE_EVENT, syncGitHub);
      window.removeEventListener('storage', syncLinked);
      if (openRouterFallbackTimerRef.current !== null) {
        window.clearTimeout(openRouterFallbackTimerRef.current);
        openRouterFallbackTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced cross-device sync to /api/sync-account (Neon PostgreSQL / KV / localStorage; never syncs API keys)
  useEffect(() => {
    if (!account) return;
    const timer = window.setTimeout(() => {
      const snapshot: SyncedStudioSnapshot = {
        lang,
        themeId,
        viewMode,
        activePrompt,
        hasBuiltPreview,
        graph,
        feed: feed as unknown as Array<Record<string, unknown>>,
        architectHistory,
        savedApps,
        voiceMode: voiceState.mode,
        composerMode,
        activeFilePath: activeFile,
        files: vfs,
        tokensRemaining: account.tokens,
        autonomousStage: autonomousRun ? autonomousRun.stage : null,
        autonomousRunTitle: autonomousRun ? autonomousRun.title : null,
        autonomousQaSummary: autonomousRun ? autonomousRun.qaSummary : null,
        controlMode: lastControlMode,
        activePlan: activePlanTogetherCard ? (activePlanTogetherCard as unknown as Record<string, unknown>) : null,
        handoffChecklist: handoffChecklist as unknown as Array<Record<string, unknown>>,
      };
      void syncAccountToCloud({ ...account, lang, openRouterConnected: openRouterLinked }, snapshot).then(
        (res) => {
          if (res.storage && res.storage !== account.lastSyncStorage) {
            setAccount((prev) =>
              prev && prev.accountId === account.accountId
                ? { ...prev, lastSyncStorage: res.storage, updatedAt: res.updatedAt }
                : prev
            );
          }
        }
      );
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    account?.accountId,
    account?.tokens,
    lang,
    themeId,
    viewMode,
    voiceState.mode,
    composerMode,
    activePrompt,
    activeFile,
    hasBuiltPreview,
    graph,
    vfs,
    savedApps,
    feed,
    architectHistory,
    autonomousRun,
    lastControlMode,
    activePlanTogetherCard,
    handoffChecklist,
    openRouterLinked,
  ]);

  // Listen to iframe runtime errors + Silent Auto-Heal (max 2 attempts) + Click-to-Edit element selection events
  useEffect(() => {
    const attemptSilentPreviewHeal = async (errorMsg: string, fileHint?: string) => {
      const state = autoHealStateRef.current;
      const errKey = `${errorMsg}::${fileHint || ''}`;
      if (state.healing) return;
      if (state.attempts >= 2) {
        setRuntimeIframeError(errorMsg);
        return;
      }

      state.healing = true;
      state.attempts += 1;
      state.lastErrorKey = errKey;

      try {
        const snapshotFiles = { ...vfsRef.current };
        if (Object.keys(snapshotFiles).length === 0) return;

        let candidateFiles: StudioVfsMap | null = null;

        if (isOpenRouterConnected()) {
          const aiPatch = await generateSurgicalPatchWithOpenRouterFree({
            prompt: 'Fix preview runtime error cleanly',
            existingFiles: snapshotFiles,
            currentGraph: graphRef.current,
            preferredModel: freeModelId,
            errorTrace: errorMsg,
            fileHint,
          });
          if (aiPatch.patchResult?.ok && aiPatch.patchResult.appliedCount > 0) {
            candidateFiles = aiPatch.patchResult.files;
          }
        }

        if (!candidateFiles) {
          const detPatch = buildDeterministicErrorRepairPatch(
            snapshotFiles,
            lastGoodVfsRef.current,
            errorMsg,
            fileHint
          );
          if (detPatch) {
            const detResult = applySurgicalPatches(snapshotFiles, detPatch);
            if (detResult.ok && detResult.appliedCount > 0) {
              candidateFiles = detResult.files;
            }
          }
        }

        if (candidateFiles) {
          const check = compileVfsToSrcDoc(candidateFiles, langRef.current, themeIdRef.current);
          if (!check.errorMessage && !check.usedRollback) {
            vfsRef.current = candidateFiles;
            lastGoodVfsRef.current = candidateFiles;
            setVfs(candidateFiles);
            setRuntimeIframeError(null);
            setAutoHealedNotice('✨ Auto-healed runtime issue');
            if (autoHealTimerRef.current) {
              window.clearTimeout(autoHealTimerRef.current);
            }
            autoHealTimerRef.current = window.setTimeout(() => {
              setAutoHealedNotice(null);
            }, 6000);
            return;
          }
        }

        if (state.attempts >= 2) {
          setRuntimeIframeError(errorMsg);
        }
      } finally {
        autoHealStateRef.current.healing = false;
      }
    };

    const onMessage = (ev: MessageEvent) => {
      if (!ev.data || typeof ev.data !== 'object') return;
      if (ev.data.type === 'ENDLOCK_PREVIEW_ERROR') {
        const errorText = String(ev.data.error || 'Sandbox runtime error');
        const hint = typeof ev.data.fileHint === 'string' ? ev.data.fileHint : undefined;
        void attemptSilentPreviewHeal(errorText, hint);
        return;
      }
      if (ev.data.type === 'ENDLOCK_VISUAL_ISSUE') {
        const issueText = String(ev.data.issue || 'Visual layout issue detected');
        void attemptSilentPreviewHeal(issueText, 'src/App.tsx');
        return;
      }
      if (ev.data.__endlockStudioErr) {
        if (!autoHealStateRef.current.healing && autoHealStateRef.current.attempts >= 2) {
          setRuntimeIframeError(String(ev.data.message || 'Sandbox runtime error'));
        }
      }
      if (ev.data.__endlockInspectSelect) {
        const payload = ev.data as InspectedElementState;
        if (typeof payload.id === 'string') {
          setInspectedEl(payload);
          setDraftInspectText(payload.text || '');
        }
      }
      if (ev.data.__endlockVoiceStop && ev.source === iframeRef.current?.contentWindow) {
        stopSpeaking();
      }
      if (ev.data.__endlockDbWrite && ev.source === iframeRef.current?.contentWindow) {
        unlockStudioBadge('master_builder');
      }
      if (ev.data.__endlockVoiceSpeak && ev.source === iframeRef.current?.contentWindow) {
        const spokenText = typeof ev.data.text === 'string' ? ev.data.text.trim() : '';
        if (spokenText) {
          const requestedGender: VoiceGenderMode = ev.data.gender === 'male' ? 'male' : 'female';
          const rawLang = typeof ev.data.lang === 'string' ? ev.data.lang.slice(0, 2) : lang;
          const validLang = (STUDIO_LANG_CODES.includes(rawLang as StudioLangCode) ? rawLang : lang) as StudioLangCode;
          speakWithArchitectVoice({
            text: spokenText,
            lang: validLang,
            modeOverride: requestedGender,
            interrupt: true,
          });
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (autoHealTimerRef.current) {
        window.clearTimeout(autoHealTimerRef.current);
      }
    };
  }, [freeModelId, lang]);

  const buildLiveAppContext = useCallback((): ActiveAppContextSnapshot => {
    const activeTheme = getExecutiveTheme(graph.themeId);
    const workflowFlags: string[] = [];
    if (graph.workflows.stockDeduction) workflowFlags.push('stockDeduction');
    if (graph.workflows.vat15) workflowFlags.push('vat15');
    if (graph.workflows.zakat25) workflowFlags.push('zakat25');
    if (graph.workflows.zatcaQr) workflowFlags.push('zatcaQr');
    return {
      hasBuiltPreview,
      brand: isArUi ? graph.brandAr : graph.brandEn,
      currency: graph.currency,
      primaryView: graph.views.primary,
      enabledViews: [...graph.views.enabled],
      activeRole: graph.roles.activeRole,
      themeName: activeTheme.name,
      accentHex: graph.buttonAccentOverride || activeTheme.accent10,
      fileCount: compileResult.metrics.fileCount,
      totalLines: compileResult.metrics.totalLines,
      filePaths: Object.keys(vfs),
      itemCount: graph.entities.items.length,
      orderCount: graph.entities.orders.length,
      workflows: workflowFlags,
      activeError: runtimeIframeError || compileResult.errorMessage || null,
    };
  }, [graph, hasBuiltPreview, isArUi, compileResult.metrics.fileCount, compileResult.metrics.totalLines, compileResult.errorMessage, vfs, runtimeIframeError]);

  // Trigger AI Co-Architect conversation turn or auto-build/edit on "yes"
  const handleArchitectSubmit = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned || architectThinking || aiBusy) return;

    // Auto-trigger Stop Talking if user says "stop", "quiet", "توقف", "اسكت", "dur", etc.
    if (isVoiceStopCommand(cleaned)) {
      handleStopTalkingRef.current();
      return;
    }

    // If user replies "yes" / "نعم" / "oui" / etc. after an architect turn, apply suggested edit or synthesize & build immediately!
    if ((architectHistory.length > 0 || pendingSuggestedEditRef.current) && isAffirmativeBuildReply(cleaned, lang)) {
      await handleArchitectApproveAndBuild(cleaned);
      return;
    }

    const stamp = Date.now().toString(36);
    setArchitectThinking(true);
    setFeed((prev) => [...prev, { id: `au-${stamp}`, kind: 'user', text: cleaned, lang }]);

    const nextHistory: ArchitectTurn[] = [...architectHistory, { role: 'user', text: cleaned }];
    setArchitectHistory(nextHistory);

    const res = await generateCoArchitectReply({
      userText: cleaned,
      lang,
      history: architectHistory,
      preferredModel: freeModelId,
      appContext: buildLiveAppContext(),
    });

    pendingSuggestedEditRef.current = res.suggestedEditPrompt || null;

    setArchitectHistory((prev) => [...prev, { role: 'assistant', text: res.reply, usedModel: res.usedModel }]);
    lastArchitectSpokenTextRef.current = res.reply;
    setFeed((prev) => [
      ...prev,
      {
        id: `aa-${stamp}`,
        kind: 'architect',
        text: res.reply,
        lang,
        usedModel: res.usedModel,
        ctaLabel: res.suggestedEditPrompt
          ? isArUi
            ? '✨ نعم — طبّق التعديل على المعاينة الحية'
            : '✨ Yes — Apply Edit to Live Preview'
          : getArchitectLocalePack(lang).ctaYes,
      },
    ]);
    setArchitectThinking(false);
    speakWithArchitectVoice({
      text: res.reply,
      lang,
      interrupt: true,
    });
  };
  handleArchitectSubmitRef.current = handleArchitectSubmit;

  const handleArchitectApproveAndBuild = async (latestReply?: string) => {
    const suggestedEdit = pendingSuggestedEditRef.current;
    pendingSuggestedEditRef.current = null;
    const isTargetedFollowUp = Boolean(suggestedEdit && hasBuiltPreview);
    const fullPrompt = isTargetedFollowUp
      ? suggestedEdit!
      : synthesizeFullBuildPrompt({
          history: architectHistory,
          latestIdea: latestReply,
          lang,
        });
    const stamp = Date.now().toString(36);
    const promptWriterId = `sp-${stamp}`;
    const detected = detectUnifiedStudioIntent(fullPrompt);
    const vPack = getVoiceLocalePack(lang);

    setFeed((prev) => [
      ...prev,
      {
        id: promptWriterId,
        kind: 'synthesized-prompt',
        prompt: fullPrompt,
        lang,
        activeStage: 'prompt',
        completedStages: [],
        isGame: detected.kind === 'game',
      },
    ]);

    lastArchitectSpokenTextRef.current = vPack.narrationStages.promptCrafted;
    speakWithArchitectVoice({
      text: vPack.narrationStages.promptCrafted,
      lang,
      interrupt: true,
    });

    if (roomHandleRef.current) {
      roomHandleRef.current.send({
        kind: 'prompt',
        prompt: fullPrompt,
        mode: hasBuiltPreview ? 'followup' : 'full',
        lang,
        isFirstPrompt: !firstPromptSeenRef.current,
      });
    }

    // Give the live character-by-character typewriter card a moment to visibly write before advancing stages
    await sleepMs(1100);

    await enqueueOrRunBuild({
      userText: fullPrompt,
      mode: hasBuiltPreview ? 'followup' : 'full',
      targetLang: lang,
      allowOpenRouter: true,
      promptWriterId,
      narrateStages: true,
    });
  };

  // Feature 4: Run Autonomous AI App QA Test
  const handleRunAiQaTest = async () => {
    if (!hasBuiltPreview) {
      setAiNoticeTone('info');
      setAiNotice(isArUi ? 'ابنِ معاينة أولاً قبل تشغيل الاختبار.' : 'Build a live preview first before running QA tests.');
      return;
    }
    setActiveTab('preview');
    if (phoneMode) setMobilePane('preview');
    setShowQaModal(true);
    setQaRunning(true);
    await sleepMs(180);
    const report = await runIframeAutoQaTest(iframeRef.current);
    setQaReport(report);
    setQaRunning(false);
    const hasBlankScreen = report.checks.some((c) => c.id === 'visual-render-health' && !c.passed);
    if (hasBlankScreen) {
      setAiNoticeTone('warn');
      setAiNotice('❌ Blank/Black Screen Detected — Auto-Fixing Now...');
      await handleAutoFixQa();
    }
  };

  const handleAutoFixQa = async () => {
    const { nextGraph, fixedSummary } = autoFixGraphIssues(graph);
    commitGraphAndVfs(nextGraph, { snapshotLabel: 'Auto-Fix QA Pass' });
    setAiNoticeTone('success');
    setAiNotice(fixedSummary.join(' · '));
    setQaRunning(true);
    await sleepMs(260);
    const reReport = await runIframeAutoQaTest(iframeRef.current);
    setQaReport(reReport);
    setQaRunning(false);
  };

  // Feature 6: Toggle Locked Section, Remix Unlocked Sections, Load Seed, Surprise Me
  const toggleSectionLock = (sec: StudioSectionId) => {
    setLockedSections((prev) =>
      prev.includes(sec) ? prev.filter((s) => s !== sec) : [...prev, sec]
    );
  };

  const handleLockedRemix = () => {
    const remixed = remixGraphWithLocks(graph, lockedSections);
    void runAnimatedBuild({
      userText: `Remix (${lockedSections.length} locked) · ${remixed.seed}`,
      mode: 'full',
      directGraph: remixed,
      targetLang: lang,
    });
  };

  const handleLoadSeed = (rawSeed: string) => {
    const seededGraph = synthesizeFromSeed(rawSeed, lang);
    void runAnimatedBuild({
      userText: `Seed ${seededGraph.seed}`,
      mode: 'full',
      directGraph: seededGraph,
      targetLang: lang,
    });
  };

  const handleSurpriseMe = () => {
    const surprise = generateUnifiedSurprisePrompt(lang);
    void runAnimatedBuild({
      userText: surprise.prompt,
      mode: 'full',
      goldenId: surprise.blueprintId,
      targetLang: lang,
    });
  };

  // Autonomous AI Co-Founder handlers ("🎲 Random Idea" & "🤖 Make AI Build It")
  const handleRandomIdeaAutonomous = () => {
    const template = inventRandomCommercialIdea(lang);
    const localized = localizeIdea(template, lang);
    const plan = buildCoFounderPlan({
      ideaTitle: localized.title,
      prompt: localized.prompt,
      source: 'random',
      lang,
      ideaCategory: template.category,
      isOpenRouterConnected: openRouterLinked,
    });
    setActivePlanTogetherCard(null);
    setHandoffChecklist([]);
    const defaultMode = getStudioPreferences().defaultControlMode;
    if (defaultMode === 'full-privilege') {
      setLastControlMode('full-privilege');
      void executeAutonomousBuild(plan);
      return;
    }
    if (defaultMode === 'plan-together') {
      setLastControlMode('plan-together');
      setActivePlanTogetherCard(plan);
      speakWithArchitectVoice({
        text: `${plan.spokenAnnouncement} ${plan.confirmationQuestion}`,
        lang,
        modeOverride: voiceState.mode,
        interrupt: true,
      });
      return;
    }
    setPendingControlPlan(plan);
    speakWithArchitectVoice({
      text: plan.spokenAnnouncement,
      lang,
      modeOverride: voiceState.mode,
      interrupt: true,
    });
  };

  const handleBuildMyIdeaAutonomous = () => {
    const raw = promptInput.trim();
    if (!raw) {
      setAiNoticeTone('info');
      setAiNotice(autonomousLabels.emptyIdeaHint);
      return;
    }
    const shortTitle = raw.length > 56 ? `${raw.slice(0, 56).trim()}…` : raw;
    const plan = buildCoFounderPlan({
      ideaTitle: shortTitle,
      prompt: raw,
      source: 'user',
      lang,
      isOpenRouterConnected: openRouterLinked,
    });
    setActivePlanTogetherCard(null);
    setHandoffChecklist([]);
    const defaultMode = getStudioPreferences().defaultControlMode;
    if (defaultMode === 'full-privilege') {
      setLastControlMode('full-privilege');
      void executeAutonomousBuild(plan);
      return;
    }
    if (defaultMode === 'plan-together') {
      setLastControlMode('plan-together');
      setActivePlanTogetherCard(plan);
      speakWithArchitectVoice({
        text: `${plan.spokenAnnouncement} ${plan.confirmationQuestion}`,
        lang,
        modeOverride: voiceState.mode,
        interrupt: true,
      });
      return;
    }
    setPendingControlPlan(plan);
    speakWithArchitectVoice({
      text: plan.spokenAnnouncement,
      lang,
      modeOverride: voiceState.mode,
      interrupt: true,
    });
  };

  const executeAutonomousBuild = async (plan: AutonomousBuildPlan) => {
    setPendingControlPlan(null);
    setActivePlanTogetherCard(null);
    setHandoffChecklist([]);
    unlockStudioBadge('ai_cofounder');

    // Stage 1: Engine & Schema Architect
    setAutonomousRun({ title: plan.ideaTitle, stage: 'architect', qaSummary: null });
    await sleepMs(380);

    // Stage 2: Full-Stack Multi-File Engineering (respecting token & collab ad gates)
    setAutonomousRun({ title: plan.ideaTitle, stage: 'engineer', qaSummary: null });
    enqueueOrRunBuild({
      userText: buildAutonomousExecutionPrompt(plan),
      mode: 'full',
      targetLang: lang,
      allowOpenRouter: true,
      narrateStages: true,
    });

    await sleepMs(140);
    if (!aiBusyRef.current) {
      // Blocked by token gate or multiplayer ad gate — clear progress cleanly
      setAutonomousRun(null);
      return;
    }

    const waitStart = Date.now();
    while (aiBusyRef.current && Date.now() - waitStart < 180000) {
      await sleepMs(200);
    }

    // Switch preview into focus before Stage 3 click-testing
    setActiveTab('preview');
    if (phoneMode) setMobilePane('preview');

    // Stage 3: Automated Virtual User Click-Test & Self-Heal
    setAutonomousRun({ title: plan.ideaTitle, stage: 'qa-verify', qaSummary: null });
    await sleepMs(750);

    let report = await runIframeAutoQaTest(iframeRef.current);
    let healed = false;
    const hasBlankScreen = report.checks.some((c) => c.id === 'visual-render-health' && !c.passed);
    if (hasBlankScreen) {
      setAiNoticeTone('warn');
      setAiNotice('❌ Blank/Black Screen Detected — Auto-Fixing Now...');
    }
    if (report.overallStatus !== 'pass' || hasBlankScreen) {
      const { nextGraph } = autoFixGraphIssues(graphRef.current);
      commitGraphAndVfs(nextGraph, { snapshotLabel: 'Autonomous QA Auto-Heal' });
      healed = true;
      await sleepMs(550);
      report = await runIframeAutoQaTest(iframeRef.current);
    }

    const qaSummary = `QA ${report.passedCount}/${report.totalCount} checks passed · ${report.durationMs}ms${healed ? ' · auto-healed' : ''}`;
    setAutonomousRun({ title: plan.ideaTitle, stage: 'done', qaSummary });
    setHandoffChecklist(plan.userActionChecklist);

    speakWithArchitectVoice({
      text:
        lang === 'ar' || lang === 'ur'
          ? `تم بناء واختبار ${plan.ideaTitle} بنجاح. ${report.passedCount} من ${report.totalCount} اختبارات نجحت.`
          : lang === 'tr'
            ? `${plan.ideaTitle} başarıyla inşa edildi ve test edildi.`
            : `${plan.ideaTitle} is built and tested! ${report.passedCount} of ${report.totalCount} automated checks passed.`,
      lang,
      modeOverride: voiceState.mode,
      interrupt: false,
    });
  };

  const handleSelectControlMode = (mode: AutonomousControlMode) => {
    const plan = pendingControlPlan;
    if (!plan) return;
    setLastControlMode(mode);
    if (mode === 'plan-together') {
      setPendingControlPlan(null);
      setActivePlanTogetherCard(plan);
      speakWithArchitectVoice({
        text: `${plan.spokenAnnouncement} ${plan.confirmationQuestion}`,
        lang,
        modeOverride: voiceState.mode,
        interrupt: true,
      });
      return;
    }
    void executeAutonomousBuild(plan);
  };

  // Instant (< 50ms, zero iframe reload) Click-to-Edit Visual Patch
  const applyVisualOverridePatch = (
    elementId: string,
    patch: VisualElementOverride,
    label: string
  ) => {
    const existing = graph.visualOverrides || {};
    const nextOverrides: Record<string, VisualElementOverride> = {
      ...existing,
      [elementId]: { ...(existing[elementId] || {}), ...patch },
    };

    syncInspectorToIframe(inspectorActive, nextOverrides);
    commitGraphAndVfs(
      { ...graph, visualOverrides: nextOverrides },
      { snapshotLabel: label, skipVfsRecompile: true }
    );
  };

  const handleResetElementOverride = (elementId: string) => {
    const nextOverrides = { ...(graph.visualOverrides || {}) };
    delete nextOverrides[elementId];
    setInspectedEl(null);
    commitGraphAndVfs(
      { ...graph, visualOverrides: nextOverrides },
      { snapshotLabel: `Reset ${elementId}` }
    );
  };

  const handleRestoreAllHidden = () => {
    const existing = graph.visualOverrides || {};
    const cleaned: Record<string, VisualElementOverride> = {};
    for (const [k, v] of Object.entries(existing)) {
      cleaned[k] = { ...v, hidden: false };
    }
    syncInspectorToIframe(inspectorActive, cleaned);
    commitGraphAndVfs(
      { ...graph, visualOverrides: cleaned },
      { snapshotLabel: 'Restored hidden elements', skipVfsRecompile: true }
    );
  };

  const handleJumpToHistory = useCallback(
    (index: number) => {
      if (index < 0 || index >= history.length) return;
      const snap = history[index];
      setHistoryIndex(index);
      setLang(snap.lang);
      setThemeId(snap.themeId);
      setViewMode(snap.viewMode);
      setActivePrompt(snap.prompt);
      setGraph(snap.graph);
      setVfs(snap.vfs);
      lastGoodGraphRef.current = snap.graph;
      setRuntimeIframeError(null);
      syncInspectorToIframe(inspectorActive, snap.graph.visualOverrides || {});
    },
    [history, inspectorActive, syncInspectorToIframe]
  );

  const ensureArchitectGreeting = useCallback((targetLang: StudioLangCode) => {
    const welcomeText = getStudioDictionary(targetLang).architectWelcomeGreeting;
    setFeed((prev) => {
      if (prev.some((entry) => entry.kind === 'architect' && entry.isGreeting)) {
        return prev;
      }
      return [
        ...prev,
        {
          id: `ag-${Date.now().toString(36)}`,
          kind: 'architect',
          text: welcomeText,
          lang: targetLang,
          usedModel: openRouterLinked ? 'Endlock AI' : 'Endlock AI · Local',
          ctaLabel: getArchitectLocalePack(targetLang).ctaYes,
          isGreeting: true,
        },
      ];
    });
  }, [openRouterLinked]);

  // Switching Talk to AI Architect -> Instant Building: silence TTS & stop Mic immediately, keep ALL messages & preview intact
  const handleEnterInstantMode = () => {
    stopSpeaking();
    setMicHearEnabled(false);
    setMicInterimText('');
    continuousMicRef.current?.stop();
    continuousMicRef.current = null;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setMicListening(false);
    setComposerMode('instant');
  };

  // Switching Instant Building -> Talk to AI Architect: keep ALL messages & preview intact so Endlock AI sees everything built so far
  const handleEnterArchitectMode = () => {
    setComposerMode('architect');
    ensureArchitectGreeting(lang);
    if (getStudioPreferences().handsFreeAutoListen && !micHearEnabled) {
      void requestMicrophonePermission().then((granted) => {
        if (granted) setMicHearEnabled(true);
      });
    }
    const activeVoice: VoiceGenderMode =
      architectVoiceModeRef.current === 'mute' ? 'female' : architectVoiceModeRef.current;
    if (architectVoiceModeRef.current === 'mute') {
      setVoiceMode(activeVoice);
    }
    const brandName = isArUi ? graph.brandAr : graph.brandEn;
    const greeting = hasBuiltPreview
      ? isArUi
        ? `أرى معاينتك الحية لـ ${brandName} مفتوحة الآن وفيها ${compileResult.metrics.fileCount} ملفات. ما الذي تريد تطويره أو تعديله؟`
        : `I can see your live preview of ${brandName} is open with ${compileResult.metrics.fileCount} files. What would you like to review or upgrade?`
      : getStudioDictionary(lang).architectWelcomeGreeting;
    lastArchitectSpokenTextRef.current = greeting;
    speakWithArchitectVoice({
      text: greeting,
      lang,
      modeOverride: activeVoice,
      interrupt: true,
    });
  };

  const handleStopTalking = useCallback(() => {
    if (deferredGreetingTimerRef.current !== null) {
      window.clearTimeout(deferredGreetingTimerRef.current);
      deferredGreetingTimerRef.current = null;
    }
    stopSpeaking();
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setMicListening(false);
    if (continuousMicRef.current) {
      continuousMicRef.current.stop();
      continuousMicRef.current = null;
    }
    setMicHearEnabled(false);
    setMicInterimText('');
    setAiNoticeTone('info');
    setAiNotice(
      lang === 'ar' || lang === 'ur'
        ? 'تم إيقاف الصوت — محادثتك ومعاينة تطبيقك محفوظتان بالكامل.'
        : lang === 'tr'
          ? 'Ses durduruldu — sohbetin ve canlı önizlemen tamamen korundu.'
          : 'Stopped talking — your conversation and live app preview are intact.'
    );
  }, [lang]);

  const handleStopTalkingRef = useRef<() => void>(() => {});
  useEffect(() => {
    handleStopTalkingRef.current = handleStopTalking;
  }, [handleStopTalking]);

  const handleNewProject = useCallback(() => {
    handleStopTalking();
    void clearSessionSnapshot().catch(() => {});
    try {
      localStorage.removeItem('endlock_active_project_id');
    } catch {
      // ignore storage errors
    }
    const freshGraph = synthesizeAppGraph({
      prompt: 'Aurora Specialty Roastery & QR Table Menu',
      lang,
      themeId,
      viewMode: 'customer',
      goldenBlueprintId: 'specialty_cafe_qr',
    });
    const freshVfs = buildStudioVfsFiles({
      prompt: freshGraph.prompt,
      lang,
      themeId,
      viewMode: 'customer',
      graph: freshGraph,
    });
    graphRef.current = freshGraph;
    lastGoodGraphRef.current = freshGraph;
    vfsRef.current = freshVfs;
    lastGoodVfsRef.current = freshVfs;
    setGraph(freshGraph);
    setVfs(freshVfs);
    setActiveFile('src/App.tsx');
    setFeed([]);
    setArchitectHistory([]);
    setActivePrompt('');
    setPromptInput('');
    setHasBuiltPreview(false);
    setPendingControlPlan(null);
    setActivePlanTogetherCard(null);
    setAutonomousRun(null);
    setHandoffChecklist([]);
    setLastControlMode(null);
    setLockedSections([]);
    setInspectedEl(null);
    firstPromptSeenRef.current = false;
    setAiNoticeTone('success');
    setAiNotice(getAutonomousLabels(lang).freshProjectNotice);
  }, [handleStopTalking, lang, themeId]);

  const handleToggleMicHearing = () => {
    if (micHearEnabled) {
      setMicHearEnabled(false);
      setMicInterimText('');
      setMicAudioLevel(0);
      continuousMicRef.current?.stop();
      continuousMicRef.current = null;
      return;
    }
    setMicFallbackReason(null);
    // Pause one-shot composer mic if active
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setMicListening(false);
    }
    const vPack = getVoiceLocalePack(lang);
    void requestMicrophonePermission().then((granted) => {
      if (!granted) {
        setMicFallbackReason(vPack.micDenied);
        setAiNoticeTone('warn');
        setAiNotice(vPack.micDenied);
        return;
      }
      setMicHearEnabled(true);
    });
  };

  const handleVoiceModeChange = (nextMode: VoiceGenderMode) => {
    setVoiceMode(nextMode);
    if (nextMode === 'mute') {
      stopSpeaking();
      return;
    }
    const greeting = getStudioDictionary(lang).architectWelcomeGreeting;
    lastArchitectSpokenTextRef.current = greeting;
    speakWithArchitectVoice({
      text: greeting,
      lang,
      modeOverride: nextMode,
      interrupt: true,
    });
  };

  const handleToggleMicInput = () => {
    if (micListening) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setMicListening(false);
      setMicInterimText('');
      setMicAudioLevel(0);
      return;
    }

    setMicFallbackReason(null);
    if (micHearEnabled || continuousMicRef.current) {
      setMicHearEnabled(false);
      setMicInterimText('');
      setMicAudioLevel(0);
      continuousMicRef.current?.stop();
      continuousMicRef.current = null;
    }
    const vPack = getVoiceLocalePack(lang);
    void requestMicrophonePermission().then((granted) => {
      if (!granted) {
        setMicFallbackReason(vPack.micDenied);
        setAiNoticeTone('warn');
        setAiNotice(vPack.micDenied);
        return;
      }
      setMicListening(true);
      setMicInterimText('');
      let capturedFinal = '';
      const session = startSpeechRecognitionSession({
        lang,
        onAudioLevel: (level) => setMicAudioLevel(level),
        onTranscript: (text, isFinal) => {
          setMicInterimText(text);
          setPromptInput(text);
          if (isFinal) capturedFinal = text;
        },
        onError: (message) => {
          const msg = message || vPack.micUnsupported;
          setMicListening(false);
          setMicInterimText('');
          setMicAudioLevel(0);
          recognitionRef.current = null;
          setMicFallbackReason(msg);
          setAiNoticeTone('warn');
          setAiNotice(msg);
        },
        onEnd: () => {
          setMicListening(false);
          setMicInterimText('');
          setMicAudioLevel(0);
          recognitionRef.current = null;
          const finalText = capturedFinal.trim();
          if (!finalText) return;
          if (isVoiceStopCommand(finalText)) {
            setPromptInput('');
            handleStopTalkingRef.current();
            return;
          }
          if (composerMode === 'architect') {
            unlockStudioBadge('voice_architect');
            setPromptInput('');
            void handleArchitectSubmit(finalText);
          } else {
            unlockStudioBadge('voice_architect');
          }
        },
      });
      if (!session) {
        setMicListening(false);
        setMicAudioLevel(0);
        setMicFallbackReason(vPack.micUnsupported);
        setAiNoticeTone('info');
        setAiNotice(vPack.micUnsupported);
        return;
      }
      recognitionRef.current = session;
    });
  };

  useEffect(() => {
    if (composerMode === 'architect') {
      ensureArchitectGreeting(lang);
    }
  }, [composerMode, lang, ensureArchitectGreeting]);

  const handleLanguageChange = (nextLang: StudioLangCode) => {
    const safeNextLang: StudioLangCode = STUDIO_LOCALE_META[nextLang] ? nextLang : 'en';
    setLang(safeNextLang);
    const nextGreeting = getStudioDictionary(safeNextLang).architectWelcomeGreeting;
    setFeed((prev) =>
      Array.isArray(prev)
        ? prev.map((entry) =>
            entry.kind === 'architect' && entry.isGreeting
              ? { ...entry, text: nextGreeting, lang: safeNextLang, ctaLabel: getArchitectLocalePack(safeNextLang).ctaYes }
              : entry
          )
        : []
    );
    if (composerMode === 'architect' && architectVoiceModeRef.current !== 'mute') {
      if (deferredGreetingTimerRef.current !== null) {
        window.clearTimeout(deferredGreetingTimerRef.current);
      }
      deferredGreetingTimerRef.current = window.setTimeout(() => {
        try {
          lastArchitectSpokenTextRef.current = nextGreeting;
          speakWithArchitectVoice({ text: nextGreeting, lang: safeNextLang, interrupt: true });
        } catch {
          // ignore audio autoplay restriction
        }
      }, 250);
    }
    commitGraphAndVfs(
      { ...graph, lang: safeNextLang, schemaSql: generateNeonSupabaseSql(graph) },
      { snapshotLabel: `Language -> ${safeNextLang.toUpperCase()}` }
    );
  };

  const handleThemeChange = (nextTheme: ExecutiveThemeId) => {
    commitGraphAndVfs(
      { ...graph, themeId: nextTheme, buttonAccentOverride: null },
      { snapshotLabel: `Theme -> ${getExecutiveTheme(nextTheme).name}` }
    );
  };

  const handleViewModeToggle = (nextView: StudioViewMode) => {
    commitGraphAndVfs(
      { ...graph, roles: { ...graph.roles, activeRole: nextView } },
      { snapshotLabel: `Role -> ${nextView}` }
    );
  };

  const handleSubmitPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promptInput.trim();
    if (!cleaned || architectThinking) return;
    setPromptInput('');

    if (composerMode === 'architect') {
      void handleArchitectSubmit(cleaned);
      return;
    }

    const mode: 'full' | 'followup' = hasBuiltPreview ? 'followup' : 'full';
    const isFirst = !firstPromptSeenRef.current;

    if (roomHandleRef.current) {
      roomHandleRef.current.send({
        kind: 'prompt',
        prompt: cleaned,
        mode,
        lang,
        isFirstPrompt: isFirst,
      });
    }

    enqueueOrRunBuild({
      userText: cleaned,
      mode,
      targetLang: lang,
      allowOpenRouter: true,
    });
  };

  // Keep IndexedDB binary/media/3D assets synced whenever active blueprint changes
  useEffect(() => {
    let cancelled = false;
    void loadProjectAssets(graph.blueprintId)
      .then((list) => {
        if (!cancelled) setProjectBinaryAssets(list);
      })
      .catch(() => {
        if (!cancelled) setProjectBinaryAssets([]);
      });
    return () => {
      cancelled = true;
    };
  }, [graph.blueprintId]);

  const handleCodeEdit = (filePath: StudioVfsPath, nextCode: string) => {
    setRuntimeIframeError(null);
    setHasBuiltPreview(true);
    setVfs({ ...vfs, [filePath]: nextCode });
  };

  const handleStudioUniversalImport = async (inputEntries: Array<File | UniversalInputEntry>) => {
    if (importingFiles || inputEntries.length === 0) return;
    setImportingFiles(true);
    try {
      const hasZip = inputEntries.some((item) => {
        const fileObj = item instanceof File ? item : item.file;
        return /\.zip$/i.test(fileObj.name);
      });
      const onlyHtmlSelected = inputEntries.every((item) => {
        const fileObj = item instanceof File ? item : item.file;
        return /\.html?$/i.test(fileObj.name);
      });
      const replaceProject = hasZip || onlyHtmlSelected || !hasBuiltPreview;

      const res = await importUniversalFiles({
        inputFiles: inputEntries,
        targetProjectId: graph.blueprintId,
        existingVfs: replaceProject ? undefined : vfsRef.current,
        projectNameHint: replaceProject ? undefined : graph.brandEn,
      });

      const updatedAssets = await loadProjectAssets(res.projectId);
      setProjectBinaryAssets(updatedAssets);

      if (Object.keys(res.textFiles).length > 0) {
        vfsRef.current = res.textFiles;
        lastGoodVfsRef.current = res.textFiles;
        setVfs(res.textFiles);
      }

      if (replaceProject) {
        setGraph((prev) => ({
          ...prev,
          blueprintId: res.projectId,
          brandEn: res.projectName,
          brandAr: res.projectName,
          prompt: res.projectName,
        }));
        setActivePrompt(res.projectName);
      }

      if (res.primaryEntryFile) {
        setActiveFile(res.primaryEntryFile);
        setSelectedBinaryAssetPath(null);
      } else if (res.binaryAssets.length > 0) {
        setSelectedBinaryAssetPath(res.binaryAssets[0].assetPath);
        setActiveTab('code');
      }

      setRuntimeIframeError(null);
      setHasBuiltPreview(true);
      if (res.kind === 'zip-project' || res.kind === 'standalone-html') {
        setActiveTab('preview');
      }
      setAiNoticeTone('success');
      setAiNotice(res.summaryText);
    } catch (err) {
      setAiNoticeTone('warn');
      setAiNotice(err instanceof Error ? err.message : 'Import fallback triggered; please retry.');
    } finally {
      setImportingFiles(false);
    }
  };

  const handleStudioDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    studioDragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleStudioDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleStudioDragLeave = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    studioDragDepthRef.current = Math.max(0, studioDragDepthRef.current - 1);
    if (studioDragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleStudioDrop = async (e: React.DragEvent) => {
    if (!e.dataTransfer) return;
    e.preventDefault();
    e.stopPropagation();
    studioDragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const entries = await extractDroppedEntries(e.dataTransfer);
    if (entries.length > 0) {
      await handleStudioUniversalImport(entries);
    }
  };

  useEffect(() => {
    if (!showStudioDownloadMenu) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        studioDownloadMenuRef.current &&
        !studioDownloadMenuRef.current.contains(event.target as Node)
      ) {
        setShowStudioDownloadMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showStudioDownloadMenu]);

  const handleDownloadFormat = async (format: AppExportFormat) => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    setShowStudioDownloadMenu(false);
    try {
      const title =
        (isArUi ? graph.brandAr : graph.brandEn) ||
        graph.brandEn ||
        activePrompt ||
        'endlock-project';
      const result = await exportAppInFormat({
        format,
        projectId: graph.blueprintId || graph.seed || 'endlock-project',
        projectTitle: title,
        slug: graph.seed || graph.blueprintId,
        vfs,
        compiledHtml: compileResult.srcDoc,
      });
      setAiNoticeTone('success');
      setAiNotice(`Downloaded "${result.filename}" (${result.detail}).`);
    } finally {
      setDownloadingFormat(null);
    }
  };

  const hiddenElementsCount = useMemo(
    () => Object.values(graph.visualOverrides || {}).filter((o) => o.hidden).length,
    [graph.visualOverrides]
  );

  const viewportWidthClass =
    viewport === '375px' ? 'w-full max-w-[375px]' : viewport === '768px' ? 'w-full max-w-[768px]' : 'w-full';

  const handleOpenFullPagePreview = useCallback(() => {
    const targetProjectId = graphRef.current?.blueprintId || graphRef.current?.seed || 'app';
    setFullPagePreviewMode(true);
    unlockStudioBadge('universal_creator');
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('previewFull', targetProjectId);
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      } catch {
        // ignore URL update error
      }
    }
  }, []);

  const handleExitFullPagePreview = useCallback(() => {
    setFullPagePreviewMode(false);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('previewFull')) {
          url.searchParams.delete('previewFull');
          window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        }
      } catch {
        // ignore URL update error
      }
    }
  }, []);

  useEffect(() => {
    if (!fullPagePreviewMode) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') handleExitFullPagePreview();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullPagePreviewMode, handleExitFullPagePreview]);

  // 1-Click Full-Page Live Preview View (/?previewFull=<projectId>, zero allow-same-origin)
  if (fullPagePreviewMode) {
    return (
      <section
        dir={layout.dir}
        aria-label={isArUi ? 'معاينة ملء الصفحة' : lang === 'tr' ? 'Tam Sayfa Önizleme' : 'Full-Page App Preview'}
        className="fixed inset-0 z-[98] flex flex-col bg-white text-[#0F172A]"
      >
        <button
          type="button"
          onClick={handleExitFullPagePreview}
          className="fixed start-3 top-3 z-20 inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-900/20 bg-white/95 px-3.5 py-2 text-xs font-bold text-slate-900 shadow-lg backdrop-blur-md transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
        >
          {isArUi ? <ArrowRight size={13} /> : <ArrowLeft size={13} />}
          <span>
            {isArUi ? 'العودة إلى المحرر' : lang === 'tr' ? 'Editöre Dön' : 'Back to Editor'}
          </span>
        </button>
        <iframe
          title="Endlock Studio Full-Page Preview"
          sandbox="allow-scripts allow-forms allow-modals"
          srcDoc={compileResult.srcDoc}
          className="h-full w-full flex-1 border-0 bg-white"
        />
      </section>
    );
  }

  // Standalone full-screen player when opened via a #endlock-app=... shared URL
  if (standaloneSharedMode) {
    return (
      <section dir={layout.dir} className="fixed inset-0 z-[95] flex flex-col bg-[#F8FAFC] text-[#0F172A]">
        <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]" />
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 text-xs shadow-[0_1px_6px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2 font-bold text-[#0F172A]">
            <Sparkles size={14} className="text-[#2563EB]" />
            <span>{isArUi ? graph.brandAr : graph.brandEn}</span>
            <span className="font-mono text-[11px] text-[#7C3AED]">{graph.seed}</span>
          </div>
          <button
            type="button"
            onClick={() => setStandaloneSharedMode(false)}
            className="rounded-lg bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
          >
            Open in Endlock Studio
          </button>
        </div>
        <iframe
          title="Shared Endlock Studio App"
          sandbox="allow-scripts allow-forms allow-modals"
          srcDoc={compileResult.srcDoc}
          className="h-full w-full flex-1 border-0 bg-white"
        />
      </section>
    );
  }

  return (
    <section
      aria-label={dict.studioTitle}
      dir={layout.dir}
      style={{
        fontFamily: layout.fontFamily,
        lineHeight: layout.lineHeight,
        wordBreak: layout.wordBreak,
      }}
      onDragEnter={handleStudioDragEnter}
      onDragOver={handleStudioDragOver}
      onDragLeave={handleStudioDragLeave}
      onDrop={(e) => void handleStudioDrop(e)}
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F8FAFC] text-[#0F172A]"
    >
      {/* Hidden Zero-Rejection File & Folder Inputs (NO accept attribute) */}
      <input
        ref={studioFilePickerRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.target.files || []);
          e.target.value = '';
          if (picked.length > 0) void handleStudioUniversalImport(picked);
        }}
      />
      <input
        ref={studioFolderPickerRef}
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.target.files || []);
          e.target.value = '';
          if (picked.length > 0) void handleStudioUniversalImport(picked);
        }}
      />

      {isDraggingFiles && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 backdrop-blur-[2px]">
          <div className="mx-4 max-w-md rounded-2xl border-2 border-dashed border-[#7C3AED] bg-white px-8 py-7 text-center shadow-xl">
            <Upload size={28} className="mx-auto mb-2.5 text-[#7C3AED]" />
            <p className="text-sm font-bold text-slate-900">
              {isArUi
                ? 'استيراد أي ملفات أو مجلدات أو .ZIP'
                : lang === 'tr'
                  ? 'Herhangi Bir Dosya, Klasör veya .ZIP Bırakın'
                  : 'Drop Literally Any Files, Folders, .ZIP, .HTML or 3D/Media'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {isArUi
                ? 'يتم قبول جميع الصيغ والصور والفيديو والملفات ثلاثية الأبعاد فوراً بدون أي رفض.'
                : lang === 'tr'
                  ? 'Tüm kodlar, HTML, medya ve 3D .glb dosyaları anında yüklenir — sıfır ret.'
                  : 'Zero rejection policy — .zip archives, .html, code, images, audio, video & .glb mount instantly.'}
            </p>
          </div>
        </div>
      )}

      {/* Signature Blue-to-Purple Top Gradient Line */}
      <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]" />

      {/* Crisp White Studio Header */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 px-3 py-2 shadow-[0_1px_8px_rgba(15,23,42,0.03)] backdrop-blur-xl sm:px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-[0_4px_14px_rgba(37,99,235,0.3)]">
            <Sparkles size={16} />
          </div>
          <div className="flex items-center gap-2 text-start">
            <h1 className="whitespace-nowrap text-sm font-bold tracking-tight text-[#0F172A]">
              {dict.studioTitle}
            </h1>
            <button
              type="button"
              onClick={() => setShowSeedModal(true)}
              title={`${dict.seedLabel}: ${graph.seed}`}
              className="hidden items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#7C3AED] transition hover:border-[#7C3AED]/50 sm:inline-flex"
            >
              <Hash size={10} />
              <span>{graph.seed}</span>
            </button>
            {onNavigateHomeLobby && (
              <button
                type="button"
                onClick={onNavigateHomeLobby}
                title="Back to Welcome Lobby"
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:border-[#2563EB]/50 hover:text-[#1D4ED8] ${
                  phoneMode ? 'min-h-[36px]' : ''
                }`}
              >
                {isArUi ? <ArrowRight size={11} /> : <ArrowLeft size={11} />}
                <Home size={11} />
                <span>{isArUi ? 'الرئيسية' : 'Lobby'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleNewProject}
              title={autonomousLabels.newProjectBtn}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#2563EB]/25 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] transition hover:border-[#2563EB]/60 hover:bg-blue-50/60 ${
                phoneMode ? 'min-h-[36px]' : ''
              }`}
            >
              <Sparkles size={11} />
              <span>{autonomousLabels.newProjectBtn}</span>
            </button>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Endlock AI Top-Bar Mic Listen/Mute + Male / Female Voice Switcher + Stop Talking */}
          {(composerMode === 'architect' || voiceState.isSpeaking || micHearEnabled || micListening) && (
            <VoiceModeSwitcherBar
              lang={lang}
              voiceMode={voiceState.mode}
              isSpeaking={voiceState.isSpeaking}
              activeVoiceName={voiceState.activeVoiceName}
              micHearEnabled={(micHearEnabled && composerMode === 'architect') || micListening}
              micPausedForSpeech={voiceState.isSpeaking || architectThinking}
              onChangeMode={handleVoiceModeChange}
              onToggleMicHearing={handleToggleMicHearing}
              onStopSpeaking={handleStopTalking}
              phoneMode={phoneMode}
            />
          )}

          {/* Header 5-Digit "Your ID" Badge (Connected) or "Get Your ID" Button (Guest Mode) */}
          {account ? (
            <>
              <button
                type="button"
                onClick={() => setShowIdPopover((v) => !v)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#2563EB]/30 bg-gradient-to-r from-[#2563EB]/8 to-[#7C3AED]/8 px-2.5 py-1.5 text-xs font-bold text-[#1D4ED8] transition hover:border-[#2563EB]/60 ${
                  phoneMode ? 'min-h-[44px]' : ''
                }`}
              >
                <Hash size={12} />
                <span className="font-mono">#{account.accountId}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdModalPurpose('tokens');
                  setShowAdModal(true);
                }}
                title={accountLabels.watchAdTitle}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                  account.tokens <= LOW_TOKEN_PROMPT_THRESHOLD
                    ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'border-amber-200 bg-amber-50/70 text-amber-800 hover:border-amber-400'
                } ${phoneMode ? 'min-h-[44px]' : ''}`}
              >
                <Zap size={12} className="fill-amber-500 text-amber-600" />
                <span className="font-mono">{account.tokens}</span>
                <span className="hidden sm:inline">{accountLabels.tokensLabel}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setOnboardingInitialStep(2);
                setOnboardingInitialTab('connect');
                setOnboardingOptional(true);
                setShowOnboardingGate(true);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#2563EB]/40 bg-gradient-to-r from-[#2563EB]/10 to-[#7C3AED]/10 px-2.5 py-1.5 text-xs font-bold text-[#1D4ED8] transition hover:border-[#2563EB]/70 hover:brightness-95 ${
                phoneMode ? 'min-h-[44px]' : ''
              }`}
              title={
                guestMode
                  ? 'Guest Mode active — unlock your 5-digit Laptop ↔ Phone Sync ID'
                  : 'Get your 5-digit Sync ID'
              }
            >
              <Hash size={12} />
              <span>Get Your ID</span>
            </button>
          )}

          {/* OpenRouter Free OAuth (Zero Manual Key Input Box) */}
          {openRouterLinked ? (
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-900">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span className="whitespace-nowrap font-semibold">Connected (Free AI)</span>
              <Cpu size={12} className="shrink-0 text-[#2563EB]" />
              <select
                aria-label="OpenRouter Free Model"
                value={freeModelId}
                onChange={(e) => {
                  const id = e.target.value as OpenRouterFreeModelId;
                  setFreeModelId(id);
                  setSelectedFreeModel(id);
                }}
                className="bg-transparent text-[11px] font-semibold text-[#0F172A] outline-none"
              >
                {OPENROUTER_FREE_MODELS.map((m) => (
                  <option key={m.id} value={m.id} className="bg-white text-[#0F172A]">
                    {m.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  disconnectOpenRouter();
                  setOpenRouterLinked(false);
                  setOpenRouterFallbackUrl(null);
                  setAiNoticeTone('info');
                  setAiNotice('Signed out — using <5ms zero-login local brain');
                }}
                className="ms-1 inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-emerald-300/70 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#0F172A] transition hover:border-rose-300 hover:text-rose-600"
              >
                <Unplug size={10} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="inline-flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={openRouterConnecting}
                onClick={async () => {
                  if (openRouterFallbackTimerRef.current !== null) {
                    window.clearTimeout(openRouterFallbackTimerRef.current);
                    openRouterFallbackTimerRef.current = null;
                  }
                  setOpenRouterConnecting(true);
                  setOpenRouterFallbackUrl(null);
                  const res = await startOpenRouterPkceLogin();
                  if (res.blocked) {
                    setOpenRouterConnecting(false);
                    setOpenRouterFallbackUrl(res.authUrl);
                    setAiNoticeTone('info');
                    setAiNotice('Preview frame blocked redirect — click "Open Sign-In Tab".');
                  } else {
                    openRouterFallbackTimerRef.current = window.setTimeout(() => {
                      setOpenRouterConnecting(false);
                      setOpenRouterFallbackUrl(res.authUrl);
                    }, 1200);
                  }
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#2563EB]/30 bg-gradient-to-r from-[#2563EB]/8 to-[#7C3AED]/8 px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] transition hover:border-[#7C3AED]/50 disabled:opacity-60"
              >
                {openRouterConnecting ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                <span>{openRouterConnecting ? 'Opening…' : 'Sign in with OpenRouter'}</span>
              </button>
              {openRouterFallbackUrl && (
                <button
                  type="button"
                  onClick={() => openOpenRouterAuthInNewTab(openRouterFallbackUrl)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  <ExternalLink size={11} />
                  <span>Open Sign-In Tab</span>
                </button>
              )}
            </div>
          )}

          {/* Feature 3: Build With a Friend */}
          <button
            type="button"
            onClick={() => setShowCollabModal(true)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              roomCode
                ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                : 'border-[#2563EB]/30 bg-white text-[#0F172A] hover:border-[#2563EB]/60 hover:text-[#2563EB]'
            } ${phoneMode ? 'min-h-[44px]' : ''}`}
          >
            <Users size={12} />
            <span>{roomCode ? `Room ${roomCode}` : dict.collabBtn}</span>
          </button>

          {/* Prominent 1-Click "☁️ Move to Endlock Cloud" CTA (opens Step 1 Confirmation Modal) */}
          <button
            type="button"
            onClick={() => setShowMoveToCloudConfirm(true)}
            title={cloudLabels.consoleTitle}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#6D28D9] ${
              phoneMode ? 'min-h-[44px]' : ''
            }`}
          >
            <Cloud size={13} />
            <span>
              {isArUi
                ? 'نقل إلى Endlock Cloud'
                : lang === 'tr'
                  ? "Endlock Cloud'a Taşı"
                  : 'Move to Endlock Cloud'}
            </span>
          </button>

          {/* Badges Progress Button */}
          <button
            type="button"
            onClick={() => setShowBadgesModal(true)}
            title="Endlock Studio & Endlock Cloud Badge Challenges"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED] tabular-nums ${
              phoneMode ? 'min-h-[44px]' : ''
            }`}
          >
            <Award size={13} className="text-[#7C3AED]" />
            <span className="hidden xl:inline">
              {isArUi ? 'الشارات' : lang === 'tr' ? 'Rozetler' : 'Badges'}
            </span>
            <span className="font-mono text-[11px] text-[#2563EB]">
              ({badgeUnlockedCount}/{badgeTotalCount})
            </span>
          </button>

          {/* Optional Endlock Sandbox Terminal (Python Pyodide WASM + Node / Shell) */}
          <button
            type="button"
            onClick={() => setShowTerminalDrawer((v) => !v)}
            title={terminalLabels.drawerTitle}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              showTerminalDrawer
                ? 'border-[#2563EB] bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-sm'
                : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#2563EB]/50'
            } ${phoneMode ? 'min-h-[44px]' : ''}`}
          >
            <Terminal size={12} />
            <span>{terminalLabels.headerTerminalBtn}</span>
          </button>

          {/* 20-Language Selector */}
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1.5 text-xs hover:border-[#2563EB]/40">
            <Globe size={12} className="text-[#2563EB]" />
            <span className="sr-only">{dict.languageLabel}</span>
            <select
              aria-label={dict.languageLabel}
              value={lang}
              onChange={(e) => handleLanguageChange(e.target.value as StudioLangCode)}
              className="bg-transparent text-xs font-medium text-[#0F172A] outline-none"
            >
              {STUDIO_LANG_CODES.map((code) => {
                const m = STUDIO_LOCALE_META[code];
                return (
                  <option key={code} value={code} className="bg-white text-[#0F172A]">
                    {m.nativeName} ({code.toUpperCase()})
                  </option>
                );
              })}
            </select>
          </label>

          {!phoneMode && (
            <>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1.5 text-xs hover:border-[#7C3AED]/40">
                <Palette size={12} className="text-[#7C3AED]" />
                <span className="sr-only">{dict.paletteLabel}</span>
                <select
                  aria-label={dict.paletteLabel}
                  value={themeId}
                  onChange={(e) => handleThemeChange(e.target.value as ExecutiveThemeId)}
                  className="bg-transparent text-xs font-medium text-[#0F172A] outline-none"
                >
                  {EXECUTIVE_THEME_LIST.map((t) => (
                    <option key={t.id} value={t.id} className="bg-white text-[#0F172A]">
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                <button
                  type="button"
                  onClick={() => handleJumpToHistory(historyIndex - 1)}
                  disabled={historyIndex <= 0}
                  title={dict.undo}
                  className="rounded-md px-2 py-1 text-slate-600 transition hover:bg-white hover:text-[#2563EB] disabled:opacity-35"
                >
                  <Undo2 size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToHistory(historyIndex + 1)}
                  disabled={historyIndex >= history.length - 1}
                  title={dict.redo}
                  className="rounded-md px-2 py-1 text-slate-600 transition hover:bg-white hover:text-[#2563EB] disabled:opacity-35"
                >
                  <Redo2 size={13} />
                </button>
              </div>

              {undoStackDepth > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    void popProjectUndoSnapshot(activeProjectKey).then(({ snapshot, remaining }) => {
                      setUndoStackDepth(remaining);
                      if (!snapshot) return;
                      setVfs(snapshot.files);
                      vfsRef.current = snapshot.files;
                      lastGoodVfsRef.current = snapshot.files;
                      if (snapshot.graphJson) {
                        try {
                          const restoredGraph = JSON.parse(snapshot.graphJson) as AppBlueprintGraph;
                          setGraph(restoredGraph);
                          graphRef.current = restoredGraph;
                          lastGoodGraphRef.current = restoredGraph;
                        } catch {
                          // ignore malformed snapshot graph
                        }
                      }
                      if (snapshot.activePrompt) setActivePrompt(snapshot.activePrompt);
                      setRuntimeIframeError(null);
                      setAiNoticeTone('success');
                      setAiNotice(
                        `Restored v${snapshot.versionNumber} in < 10ms (${Object.keys(snapshot.files).length} files)`
                      );
                    });
                  }}
                  title={`Restore previous snapshot (v${undoStackDepth + 1} → v${undoStackDepth})`}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                >
                  <RotateCcw size={12} />
                  <span>Undo Edit (v{undoStackDepth + 1}→v{undoStackDepth})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowFounderLab(true)}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
              >
                <GraduationCap size={13} className="text-[#7C3AED]" />
                <span className="hidden xl:inline">Founder Lab</span>
              </button>

              <button
                type="button"
                onClick={() => setShowStoreBoosters(true)}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#7C3AED]/30 bg-[#7C3AED]/8 px-2.5 py-1.5 text-xs font-bold text-[#6D28D9] transition hover:border-[#7C3AED] hover:bg-[#7C3AED]/15"
              >
                <Zap size={12} />
                <span className="hidden xl:inline">
                  Boosters ({boosterTick >= 0 ? countEnabledBoosters(loadStoreBoostersConfig(activeProjectKey)) : 0})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowGitHubModal(true)}
                title={
                  githubUser && linkedGitHubRepo
                    ? `${githubLabels.headerPushChangesBtn} (@${githubUser.login}/${linkedGitHubRepo.repoName})`
                    : githubLabels.modalTitle
                }
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  githubUser
                    ? 'border-emerald-300 bg-emerald-50/80 text-[#0F172A] hover:border-emerald-400'
                    : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#2563EB]/50'
                }`}
              >
                {githubUser?.avatarUrl ? (
                  <img
                    src={githubUser.avatarUrl}
                    alt={githubUser.login}
                    className="h-4 w-4 rounded-full object-cover"
                  />
                ) : (
                  <GitBranch size={12} />
                )}
                <span className="hidden xl:inline">
                  {githubUser && linkedGitHubRepo
                    ? githubLabels.headerPushChangesBtn
                    : githubUser
                      ? `@${githubUser.login} · ${githubLabels.headerConnectBtn}`
                      : githubLabels.headerConnectBtn}
                </span>
              </button>

              <button
                type="button"
                disabled={importingFiles}
                onClick={() => studioFilePickerRef.current?.click()}
                title="Import any files, .zip archive, standalone .html, or media/3D assets"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED] disabled:opacity-60"
              >
                {importingFiles ? (
                  <Loader2 size={12} className="animate-spin text-[#7C3AED]" />
                ) : (
                  <Upload size={12} className="text-[#7C3AED]" />
                )}
                <span className="hidden xl:inline">
                  {isArUi
                    ? 'استيراد ملفات / .ZIP'
                    : lang === 'tr'
                      ? 'Dosya / .ZIP İçe Aktar'
                      : 'Import Any Files / .ZIP'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#7C3AED]/30 bg-[#7C3AED]/8 px-2.5 py-1.5 text-xs font-semibold text-[#6D28D9] hover:border-[#7C3AED]/60"
              >
                <Share2 size={12} />
                <span className="hidden xl:inline">Share</span>
              </button>
            </>
          )}

          <div ref={studioDownloadMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowStudioDownloadMenu((prev) => !prev)}
              disabled={Boolean(downloadingFormat)}
              aria-expanded={showStudioDownloadMenu}
              aria-haspopup="menu"
              title="Download your app (.ZIP, .HTML, or .JSON)"
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60 ${
                phoneMode ? 'min-h-[44px]' : ''
              }`}
            >
              {downloadingFormat ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Download size={12} />
              )}
              <span>
                {isArUi
                  ? 'تنزيل'
                  : lang === 'tr'
                    ? 'İndir'
                    : 'Download'}
              </span>
              <ChevronDown size={11} />
            </button>
            {showStudioDownloadMenu && (
              <div
                role="menu"
                className="absolute end-0 top-full z-50 mt-1.5 w-64 overflow-hidden rounded-xl border border-slate-900/15 bg-white p-1.5 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={Boolean(downloadingFormat)}
                  onClick={() => void handleDownloadFormat('zip')}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-bold text-slate-900 transition hover:bg-[#F8FAFC] hover:text-[#7C3AED]"
                >
                  <Package size={14} className="shrink-0 text-[#7C3AED]" />
                  <span>Full Project (.ZIP)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={Boolean(downloadingFormat)}
                  onClick={() => void handleDownloadFormat('html')}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-bold text-slate-900 transition hover:bg-[#F8FAFC] hover:text-[#2563EB]"
                >
                  <Globe size={14} className="shrink-0 text-[#2563EB]" />
                  <span>Standalone Single-File (.HTML)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={Boolean(downloadingFormat)}
                  onClick={() => void handleDownloadFormat('json')}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-bold text-slate-900 transition hover:bg-[#F8FAFC] hover:text-slate-900"
                >
                  <FileCode2 size={14} className="shrink-0 text-slate-700" />
                  <span>Source Bundle (.JSON)</span>
                </button>
              </div>
            )}
          </div>

          {/* Top-Right Corner Studio Settings Button (mirrored top-left in RTL) */}
          <button
            type="button"
            onClick={() => setShowStudioSettings(true)}
            aria-label={isArUi ? 'الإعدادات' : lang === 'tr' ? 'Ayarlar' : 'Settings'}
            title={isArUi ? 'إعدادات الاستوديو' : lang === 'tr' ? 'Stüdyo Ayarları' : 'Studio Settings'}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED] ${
              phoneMode ? 'min-h-[44px]' : ''
            }`}
          >
            <Settings size={13} />
            <span className="hidden sm:inline">
              {isArUi ? 'الإعدادات' : lang === 'tr' ? 'Ayarlar' : 'Settings'}
            </span>
          </button>
        </div>
      </header>

      {/* Cross-Device Account Sync Summary Banner */}
      {syncBanner && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900">
          <div className="flex items-center gap-2 truncate">
            <ShieldCheck size={14} className="shrink-0 text-emerald-600" />
            <span className="truncate">{syncBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncBanner(null)}
            aria-label="Dismiss sync banner"
            className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Main Split-Screen Workspace (adapts to Single-Hand Phone Mode) */}
      <div className={`flex min-h-0 flex-1 ${phoneMode ? 'flex-col pb-16' : 'flex-col lg:flex-row'}`}>
        {/* START / PROMPT & CO-ARCHITECT RAIL */}
        <aside
          className={`relative flex shrink-0 flex-col border-b border-[#E2E8F0] bg-[#FFFFFF] ${
            phoneMode
              ? mobilePane === 'chat'
                ? 'min-h-0 flex-1 w-full'
                : 'hidden'
              : 'w-full lg:w-[36%] lg:min-w-[350px] lg:max-w-[540px] lg:border-b-0 lg:border-e'
          }`}
        >
          {/* Collapsible 10 Global Golden Reference Builds */}
          <div className="border-b border-[#E2E8F0] px-4 py-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowBlueprintsShelf((v) => !v)}
                className={`flex flex-1 items-center justify-between text-xs font-semibold text-[#0F172A] hover:text-[#2563EB] ${
                  phoneMode ? 'min-h-[44px]' : ''
                }`}
              >
                <span className="flex items-center gap-2">
                  <Layers size={13} className="text-[#7C3AED]" />
                  <span>{isArUi ? 'قوالب التطبيقات والألعاب (موحدة)' : 'Unified App & Game Starters'}</span>
                </span>
                {showBlueprintsShelf ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronRight size={14} className="text-slate-400" />}
              </button>

              <button
                type="button"
                disabled={aiBusy}
                onClick={handleSurpriseMe}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#7C3AED]/30 bg-gradient-to-r from-[#2563EB]/8 to-[#7C3AED]/10 px-2.5 py-1 text-[11px] font-bold text-[#6D28D9] transition hover:border-[#7C3AED] disabled:opacity-50 ${
                  phoneMode ? 'min-h-[44px] px-3' : ''
                }`}
              >
                <Dices size={12} />
                <span>{dict.surpriseMeBtn}</span>
              </button>
            </div>

            {/* Autonomous AI Co-Founder Action Bar */}
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleRandomIdeaAutonomous}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2563EB]/30 bg-gradient-to-r from-[#2563EB]/10 to-[#4F46E5]/10 px-2.5 py-1.5 text-[11px] font-extrabold text-[#1D4ED8] transition hover:border-[#2563EB] hover:shadow-sm disabled:opacity-50 ${
                  phoneMode ? 'min-h-[44px]' : ''
                }`}
              >
                <Dices size={13} />
                <span className="truncate">{autonomousLabels.randomIdeaBtn}</span>
              </button>
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleBuildMyIdeaAutonomous}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50 ${
                  phoneMode ? 'min-h-[44px]' : ''
                }`}
              >
                <Bot size={13} />
                <span className="truncate">{autonomousLabels.buildMyIdeaBtn}</span>
              </button>
            </div>

            {showBlueprintsShelf && (
              <div className="mt-2 space-y-2">
                <div className="grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto pe-1">
                  {UNIFIED_STUDIO_STARTERS.map((starter) => (
                    <button
                      key={starter.id}
                      type="button"
                      disabled={aiBusy}
                      onClick={() => {
                        setShowBlueprintsShelf(false);
                        void runAnimatedBuild({
                          userText: isArUi ? starter.promptAr : starter.promptEn,
                          mode: 'full',
                          goldenId: starter.blueprintId,
                          targetLang: lang,
                        });
                      }}
                      className={`flex flex-col gap-0.5 rounded-lg border px-2.5 py-2 text-start text-[11px] font-medium transition disabled:opacity-50 ${
                        starter.kind === 'game'
                          ? 'border-[#7C3AED]/30 bg-violet-50/70 text-[#4C1D95] hover:border-[#7C3AED]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-800 hover:border-[#2563EB]/45 hover:bg-white'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider opacity-75">
                          {isArUi ? starter.badgeAr : starter.badgeEn}
                        </span>
                        <Play size={10} className="shrink-0 text-[#7C3AED]" />
                      </div>
                      <span className="truncate font-semibold">
                        {isArUi ? starter.labelAr : starter.labelEn}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="grid max-h-24 grid-cols-2 gap-1 overflow-y-auto border-t border-[#E2E8F0] pt-2 pe-1">
                  {GOLDEN_BUILDS_CATALOG.slice(0, 6).map((bp) => (
                    <button
                      key={bp.id}
                      type="button"
                      disabled={aiBusy}
                      onClick={() => {
                        setShowBlueprintsShelf(false);
                        void runAnimatedBuild({
                          userText: isArUi ? bp.brandAr : bp.brandEn,
                          mode: 'full',
                          goldenId: bp.id,
                          targetLang: lang,
                        });
                      }}
                      className="truncate rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-start text-[10.5px] text-slate-600 hover:border-[#2563EB]/40 hover:text-[#2563EB]"
                    >
                      {isArUi ? bp.brandAr : bp.brandEn}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Conversational Build & Co-Architect Feed */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC]/60 p-4">
            {feed.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-4 px-2 py-6 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB]/12 to-[#7C3AED]/15 text-[#2563EB]">
                  {composerMode === 'architect' ? <Brain size={21} /> : <Sparkles size={20} />}
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[#0F172A]">
                    {composerMode === 'architect' ? archPack.greetingTitle : dict.emptyPreviewTitle}
                  </div>
                  <p className="max-w-xs text-xs leading-relaxed text-slate-500">
                    {composerMode === 'architect' ? archPack.greetingBody : dict.emptyPreviewSubtitle}
                  </p>
                </div>

                {/* 11-Language Entry Sync Selector */}
                <div className="w-full max-w-sm rounded-xl border border-[#E2E8F0] bg-white p-3 text-start shadow-sm">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                    <Globe size={12} className="text-[#2563EB]" />
                    <span>{dict.welcomeLangLabel}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STUDIO_LANG_CODES.map((code) => {
                      const m = STUDIO_LOCALE_META[code];
                      const active = code === lang;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleLanguageChange(code)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-[#2563EB] bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-sm'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#2563EB]/45'
                          } ${phoneMode ? 'min-h-[42px] px-3' : ''}`}
                        >
                          {m.nativeName}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick-Tap Chips for Phone Mode / Fast Start */}
                <div className="flex flex-wrap justify-center gap-1.5">
                  {dict.starterChips.slice(0, 3).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        if (composerMode === 'architect') {
                          void handleArchitectSubmit(chip.prompt);
                        } else {
                          void runAnimatedBuild({
                            userText: chip.prompt,
                            mode: 'full',
                            targetLang: lang,
                            allowOpenRouter: true,
                          });
                        }
                      }}
                      className={`rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0F172A] hover:border-[#2563EB]/50 hover:text-[#2563EB] ${
                        phoneMode ? 'min-h-[48px]' : ''
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {feed.map((entry) => {
              if (entry.kind === 'user') {
                return (
                  <div key={entry.id} className="flex justify-end">
                    <div className="max-w-[90%] rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-2.5 text-start text-xs font-medium leading-relaxed text-white shadow-sm">
                      {entry.senderLabel && (
                        <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-100">
                          {entry.senderLabel}
                        </div>
                      )}
                      {entry.text}
                    </div>
                  </div>
                );
              }
              if (entry.kind === 'architect') {
                const vPack = getVoiceLocalePack(entry.lang);
                return (
                  <div key={entry.id} className="rounded-2xl border border-[#2563EB]/25 bg-white p-4 text-start shadow-sm">
                    <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2563EB]">
                        <Brain size={13} />
                        <span>Endlock AI</span>
                        {voiceState.isSpeaking && lastArchitectSpokenTextRef.current === entry.text && (
                          <SoundwaveEqualizer active compact />
                        )}
                      </span>
                      <div className="flex items-center gap-2">
                        {voiceState.mode !== 'mute' && (
                          <button
                            type="button"
                            onClick={() => {
                              lastArchitectSpokenTextRef.current = entry.text;
                              speakWithArchitectVoice({
                                text: entry.text,
                                lang: entry.lang,
                                interrupt: true,
                              });
                            }}
                            title={vPack.replayLabel}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB] transition hover:border-[#7C3AED]/50 hover:bg-white"
                          >
                            <Volume2 size={10} />
                            <span>{vPack.replayLabel}</span>
                          </button>
                        )}
                        <span className="font-mono text-[10px] text-slate-400">{entry.usedModel}</span>
                      </div>
                    </div>
                    <div className="space-y-1">{renderBoldLines(entry.text)}</div>
                    {!entry.isGreeting && (
                      <button
                        type="button"
                        disabled={aiBusy}
                        onClick={() => void handleArchitectApproveAndBuild()}
                        className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-2.5 text-xs font-bold text-white shadow-[0_6px_18px_rgba(37,99,235,0.28)] transition hover:brightness-105 disabled:opacity-50 ${
                          phoneMode ? 'min-h-[48px]' : ''
                        }`}
                      >
                        <Sparkles size={13} />
                        <span>{entry.ctaLabel}</span>
                      </button>
                    )}
                  </div>
                );
              }
              if (entry.kind === 'synthesized-prompt') {
                return (
                  <LivePromptWriterCard
                    key={entry.id}
                    prompt={entry.prompt}
                    lang={entry.lang}
                    activeStage={entry.activeStage || 'prompt'}
                    completedStages={entry.completedStages || []}
                    isGame={entry.isGame}
                    voiceMode={voiceState.mode}
                    onReplayNarration={() => {
                      const vPack = getVoiceLocalePack(entry.lang);
                      speakWithArchitectVoice({
                        text: vPack.narrationStages.promptCrafted,
                        lang: entry.lang,
                        interrupt: true,
                      });
                    }}
                  />
                );
              }
              if (entry.kind === 'plan') {
                return (
                  <div
                    key={entry.id}
                    className="overflow-hidden rounded-2xl border border-[#7C3AED]/25 bg-white text-start shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setFeed((prev) =>
                          prev.map((item) =>
                            item.id === entry.id && item.kind === 'plan'
                              ? { ...item, collapsed: !item.collapsed }
                              : item
                          )
                        )
                      }
                      className="flex w-full items-center justify-between gap-2 bg-gradient-to-r from-[#2563EB]/6 to-[#7C3AED]/6 px-3.5 py-2.5 text-start transition hover:from-[#2563EB]/10 hover:to-[#7C3AED]/10"
                    >
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0F172A]">
                        <span>📐 Architect Plan</span>
                        {entry.isStreaming && (
                          <span className="h-2 w-2 animate-pulse rounded-full bg-[#7C3AED]" />
                        )}
                      </span>
                      {entry.collapsed ? (
                        <ChevronRight size={14} className="shrink-0 text-slate-400" />
                      ) : (
                        <ChevronDown size={14} className="shrink-0 text-slate-400" />
                      )}
                    </button>
                    {!entry.collapsed && (
                      <div className="space-y-1 border-t border-[#E2E8F0] px-4 py-3 text-[11.5px] leading-relaxed text-slate-700">
                        {entry.text.trim() ? (
                          renderBoldLines(entry.text)
                        ) : (
                          <span className="text-slate-400">Drafting blueprint...</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              }
              if (entry.kind === 'steps') {
                return (
                  <StudioBuildStepsCard
                    key={entry.id}
                    steps={entry.steps}
                    isRunning={entry.isRunning}
                    collapsed={entry.collapsed}
                    isAr={isArUi}
                    onToggleCollapse={() =>
                      updateStepsEntry(entry.id, (prev) => ({ ...prev, collapsed: !prev.collapsed }))
                    }
                  />
                );
              }
              return (
                <StudioCompletionSummaryCard
                  key={entry.id}
                  summary={entry.summary}
                  isAr={isArUi}
                  disabled={aiBusy}
                  onRunFollowUp={(followUpPrompt) => {
                    enqueueOrRunBuild({
                      userText: followUpPrompt,
                      mode: 'followup',
                      targetLang: lang,
                      allowOpenRouter: true,
                    });
                  }}
                />
              );
            })}

            {architectThinking && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#2563EB]/25 bg-white px-3.5 py-2.5 text-xs font-medium text-[#2563EB] shadow-sm">
                <Loader2 size={13} className="animate-spin" />
                <span>{isArUi ? 'المهندس المعماري يفكر...' : 'AI Co-Architect is analyzing & debating your idea...'}</span>
              </div>
            )}
            <div ref={feedEndRef} />
          </div>

          {/* Notices (Queued Prompt / Tie-Breaker / OpenRouter / Rollback) */}
          {(compileResult.usedRollback || compileResult.errorMessage || runtimeIframeError || aiNotice) && (() => {
            const hasRuntimeError = Boolean(
              compileResult.usedRollback || compileResult.errorMessage || runtimeIframeError
            );
            const effectiveTone = hasRuntimeError ? 'warn' : aiNoticeTone;
            const toneClass =
              effectiveTone === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : effectiveTone === 'info'
                  ? 'border-[#2563EB]/25 bg-blue-50/70 text-[#0F172A]'
                  : 'border-amber-300 bg-amber-50 text-amber-900';
            return (
              <div className={`mx-4 mb-2 flex items-start gap-2 rounded-xl border p-2.5 text-start text-[11px] ${toneClass}`}>
                {effectiveTone === 'success' ? (
                  <ShieldCheck size={13} className="mt-0.5 shrink-0 text-emerald-600" />
                ) : effectiveTone === 'info' ? (
                  <Sparkles size={13} className="mt-0.5 shrink-0 text-[#2563EB]" />
                ) : (
                  <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-600" />
                )}
                <div className="min-w-0 flex-1 font-semibold">
                  {aiNotice || dict.selfHealedNotice}
                </div>
                {hasRuntimeError ? (
                  <button
                    type="button"
                    onClick={() => commitGraphAndVfs(lastGoodGraphRef.current)}
                    className="shrink-0 rounded-md bg-amber-200/70 p-1 text-amber-900"
                  >
                    <RotateCcw size={11} />
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="Dismiss notice"
                    onClick={() => setAiNotice(null)}
                    className="shrink-0 rounded-md p-1 opacity-70 hover:opacity-100"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            );
          })()}

          {/* Live Hearing Transcript Preview Banner + Audio Input Meter (Continuous or One-Shot Mic) */}
          {((composerMode === 'architect' && micHearEnabled) || micListening) && (
            <LiveHearingTranscriptBar
              lang={lang}
              interimText={micInterimText}
              pausedForSpeech={micHearEnabled && (voiceState.isSpeaking || architectThinking)}
              audioLevel={micAudioLevel}
              onMute={micHearEnabled ? handleToggleMicHearing : handleToggleMicInput}
              onStopTalking={handleStopTalking}
            />
          )}

          {/* Clean Fallback Text Box when browser blocks Web Speech API */}
          {micFallbackReason && !micHearEnabled && !micListening && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = micFallbackDraft.trim();
                if (!text) return;
                setMicFallbackDraft('');
                setMicFallbackReason(null);
                if (composerMode === 'architect') {
                  void handleArchitectSubmit(text);
                } else {
                  setPromptInput(text);
                }
              }}
              className="mx-3 mb-2 rounded-xl border border-amber-300 bg-amber-50/90 p-2.5 text-start shadow-sm"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-900">
                <span className="truncate">{micFallbackReason}</span>
                <button
                  type="button"
                  onClick={() => setMicFallbackReason(null)}
                  aria-label="Dismiss voice fallback input"
                  className="shrink-0 rounded p-0.5 text-amber-700 hover:bg-amber-100"
                >
                  <X size={12} />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={micFallbackDraft}
                  onChange={(e) => setMicFallbackDraft(e.target.value)}
                  placeholder={
                    isArUi
                      ? 'اكتب رسالتك لـ Endlock AI هنا...'
                      : lang === 'tr'
                        ? 'Endlock AI için mesajınızı buraya yazın...'
                        : 'Type what you wanted to say to Endlock AI...'
                  }
                  className="min-w-0 flex-1 rounded-lg border border-amber-300/80 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                />
                <button
                  type="submit"
                  disabled={!micFallbackDraft.trim()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#6D28D9] disabled:opacity-50"
                >
                  <Send size={11} />
                  <span>{isArUi ? 'إرسال' : lang === 'tr' ? 'Gönder' : 'Send'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Always-Reachable Instant "⏹️ Stop Talking" Bar Whenever AI Is Speaking */}
          {voiceState.isSpeaking && !(composerMode === 'architect' && micHearEnabled) && !micListening && (
            <div className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 shadow-sm">
              <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-rose-900">
                <SoundwaveEqualizer active tone="blue" compact />
                <span className="truncate">{getVoiceLocalePack(lang).speakingLabel}</span>
              </div>
              <button
                type="button"
                onClick={handleStopTalking}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-extrabold text-white shadow-sm transition hover:bg-rose-700"
              >
                <Square size={10} className="fill-white" />
                <span>{getStopTalkingLabel(lang)}</span>
              </button>
            </div>
          )}

          {/* Autonomous Co-Founder Plan / Live Progress / 2-Min Handoff Checklist */}
          {activePlanTogetherCard && (
            <CoFounderPlanCard
              plan={activePlanTogetherCard}
              lang={lang}
              busy={aiBusy}
              onApprove={() => void executeAutonomousBuild(activePlanTogetherCard)}
              onEdit={() => {
                setPromptInput(activePlanTogetherCard.prompt);
                setActivePlanTogetherCard(null);
                setComposerMode('architect');
              }}
            />
          )}

          {autonomousRun && (
            <AutonomousExecutionProgressCard
              lang={lang}
              activeStage={autonomousRun.stage}
              ideaTitle={autonomousRun.title}
              qaSummary={autonomousRun.qaSummary}
              onDismiss={() => setAutonomousRun(null)}
            />
          )}

          {handoffChecklist.length > 0 && (
            <UserActionHandoffCard
              lang={lang}
              items={handoffChecklist}
              onDismiss={() => setHandoffChecklist([])}
            />
          )}

          {/* Composer with ⚡ Instant Build / 🧠 Talk to AI Architect Mode Switch */}
          <form onSubmit={handleSubmitPrompt} className="border-t border-[#E2E8F0] bg-[#FFFFFF] p-3">
            <div className="mb-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleEnterInstantMode}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-bold transition ${
                  composerMode === 'instant'
                    ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#1D4ED8]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:text-[#0F172A]'
                } ${phoneMode ? 'min-h-[48px]' : ''}`}
              >
                <Zap size={12} />
                <span className="truncate">{dict.instantBuildMode.replace(/^⚡\s*/, '')}</span>
              </button>
              <button
                type="button"
                onClick={handleEnterArchitectMode}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-bold transition ${
                  composerMode === 'architect'
                    ? 'border-[#7C3AED] bg-gradient-to-r from-[#2563EB]/10 to-[#7C3AED]/15 text-[#6D28D9]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:text-[#0F172A]'
                } ${phoneMode ? 'min-h-[48px]' : ''}`}
              >
                <Brain size={12} />
                <span className="truncate">{dict.architectMode.replace(/^🧠\s*/, '')}</span>
              </button>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#2563EB]/30 via-[#6366F1]/20 to-[#7C3AED]/30 p-[1px] focus-within:from-[#2563EB] focus-within:to-[#7C3AED]">
              <div className="rounded-[15px] bg-[#FFFFFF] p-2">
                <textarea
                  rows={2}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (promptInput.trim() && !architectThinking) {
                        handleSubmitPrompt(e as unknown as React.FormEvent);
                      }
                    }
                  }}
                  placeholder={composerMode === 'architect' ? dict.architectPlaceholder : dict.promptPlaceholder}
                  className="w-full resize-none bg-transparent px-1.5 py-1 text-start text-xs text-[#0F172A] placeholder:text-slate-400 focus:outline-none"
                />
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[10px] text-slate-500 tabular-nums">
                    {`${compileResult.metrics.tierLabel} · ${compileResult.metrics.fileCount} files · ${compileResult.metrics.totalLines.toLocaleString()}L · ${graph.seed}`}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToggleMicInput}
                      disabled={architectThinking}
                      title={
                        micListening
                          ? getVoiceLocalePack(lang).micListeningLabel
                          : getVoiceLocalePack(lang).micSpeakLabel
                      }
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-40 ${
                        micListening
                          ? 'border-rose-400 bg-rose-50 text-rose-700 shadow-sm animate-pulse'
                          : 'border-[#2563EB]/30 bg-[#F8FAFC] text-[#2563EB] hover:border-[#7C3AED]/50 hover:bg-white'
                      } ${phoneMode ? 'min-h-[48px] px-3' : ''}`}
                    >
                      {micListening ? <MicOff size={12} /> : <Mic size={12} />}
                      <span className="hidden sm:inline">
                        {micListening
                          ? getVoiceLocalePack(lang).micListeningLabel
                          : getVoiceLocalePack(lang).micSpeakLabel}
                      </span>
                    </button>
                    {composerMode !== 'architect' && promptInput.trim().length > 0 && (() => {
                      const est = calculatePromptTokenCost(promptInput);
                      return (
                        <span
                          title={est.reason}
                          className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-amber-300/80 bg-amber-50 px-2 py-1 font-mono text-[10.5px] font-bold text-amber-800"
                        >
                          <Zap size={10} />
                          {`-${est.cost}`}
                        </span>
                      );
                    })()}
                    <button
                      type="submit"
                      disabled={architectThinking || !promptInput.trim()}
                      className={`inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-40 ${
                        phoneMode ? 'min-h-[48px] px-5' : ''
                      }`}
                    >
                      {aiBusy || architectThinking ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                      <span>{composerMode === 'architect' ? (isArUi ? 'اسأل المهندس' : 'Discuss') : dict.buildBtn}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </aside>

        {/* LIVE APP STAGE (~64% width on desktop, switched via dock on Phone Mode) */}
        <main
          className={`relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F8FAFC] ${
            phoneMode ? (mobilePane === 'chat' ? 'hidden' : 'w-full') : 'lg:w-[64%]'
          }`}
        >
          {/* Stage Toolbar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 px-3 py-2 backdrop-blur-md">
            {/* Tabs */}
            <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-0.5">
              {(
                [
                  { id: 'preview', label: dict.previewTab, Icon: Eye },
                  { id: 'code', label: dict.codeTab, Icon: Code2 },
                  { id: 'graph', label: dict.logicGraphTab, Icon: GitBranch },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    <tab.Icon size={12} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Role Toggle */}
            <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-0.5">
              <button
                type="button"
                onClick={() => handleViewModeToggle('customer')}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === 'customer' ? 'bg-white text-[#2563EB] shadow-sm' : 'text-slate-600'
                }`}
              >
                <Users size={11} />
                <span>{dict.customerView}</span>
              </button>
              <button
                type="button"
                onClick={() => handleViewModeToggle('owner')}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === 'owner' ? 'bg-white text-[#7C3AED] shadow-sm' : 'text-slate-600'
                }`}
              >
                <ShieldCheck size={11} />
                <span>{dict.ownerAdminView}</span>
              </button>
            </div>

            {/* Viewport + AI Test + Inspect + Remix */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-0.5">
                {(
                  [
                    { id: '1440px', Icon: Monitor },
                    { id: '768px', Icon: Tablet },
                    { id: '375px', Icon: Smartphone },
                  ] as const
                ).map((vp) => (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    title={vp.id}
                    className={`rounded-md px-2 py-1 text-xs ${
                      viewport === vp.id ? 'bg-white text-[#2563EB] shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    <vp.Icon size={12} />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleOpenFullPagePreview}
                title={
                  isArUi
                    ? 'فتح المعاينة في صفحة كاملة'
                    : lang === 'tr'
                      ? 'Tam Sayfa Önizleme Aç'
                      : 'Open Full Page'
                }
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1 text-xs font-bold text-[#7C3AED] transition hover:border-[#7C3AED] hover:bg-[#FAF5FF]"
              >
                <Maximize2 size={12} />
                <span>
                  {isArUi
                    ? 'فتح بملء الصفحة'
                    : lang === 'tr'
                      ? 'Tam Sayfa Aç'
                      : 'Open Full Page'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleRunAiQaTest()}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                <FlaskConical size={12} />
                <span>{dict.aiTestBtn.replace(/^🧪\s*/, '')}</span>
              </button>

              <button
                type="button"
                disabled={!hasBuiltPreview}
                onClick={() => {
                  const next = !inspectorActive;
                  setInspectorActive(next);
                  setActiveTab('preview');
                  if (!next) setInspectedEl(null);
                }}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-40 ${
                  inspectorActive
                    ? 'border-[#2563EB] bg-[#2563EB] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                }`}
              >
                <MousePointerClick size={12} />
                <span>{dict.inspectBtn}</span>
              </button>

              <button
                type="button"
                disabled={aiBusy}
                onClick={handleLockedRemix}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#7C3AED]/30 bg-[#7C3AED]/8 px-2.5 py-1 text-xs font-semibold text-[#6D28D9] hover:border-[#7C3AED] disabled:opacity-40"
              >
                <Shuffle size={12} />
                <span>{dict.remixBtn}</span>
              </button>
            </div>
          </div>

          {/* Locked Section Remix Bar */}
          {activeTab === 'preview' && hasBuiltPreview && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-1.5 text-[11px]">
              <span className="me-1 font-semibold text-slate-500">
                {isArUi ? 'اقفل الأقسام قبل إعادة المزج:' : 'Lock sections before Remix:'}
              </span>
              {STUDIO_SECTION_IDS.map((sec) => {
                const locked = lockedSections.includes(sec);
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => toggleSectionLock(sec)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold transition ${
                      locked
                        ? 'border-amber-400 bg-amber-50 text-amber-900'
                        : 'border-[#E2E8F0] bg-white text-slate-600 hover:border-[#2563EB]/40'
                    }`}
                  >
                    {locked ? <Lock size={10} /> : <Unlock size={10} />}
                    <span>{isArUi ? SECTION_LABELS[sec].ar : SECTION_LABELS[sec].en}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Stage Viewport Content */}
          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4">
            {activeTab === 'preview' && (
              <div className="relative flex min-h-0 flex-1 flex-col items-center overflow-auto">
                {inspectorActive && (
                  <div className="mb-2 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2563EB]/30 bg-blue-50/70 px-3 py-1.5 text-xs text-[#0F172A]">
                    <span className="font-medium">
                      {isArUi
                        ? 'انقر أي عنصر داخل المعاينة للتعديل الفوري'
                        : 'Click any heading, card, KPI, or button inside the preview to edit inline'}
                    </span>
                    <div className="flex items-center gap-2">
                      {hiddenElementsCount > 0 && (
                        <button
                          type="button"
                          onClick={handleRestoreAllHidden}
                          className="rounded-md bg-[#2563EB]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]"
                        >
                          Restore Hidden ({hiddenElementsCount})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setInspectorActive(false);
                          setInspectedEl(null);
                        }}
                        className="rounded-md bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-semibold text-white"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}

                <div
                  className={`relative flex min-h-[480px] flex-1 flex-col overflow-hidden rounded-2xl border bg-[#FFFFFF] shadow-[0_14px_40px_rgba(15,23,42,0.08)] transition-all duration-200 ${
                    aiBusy && hasBuiltPreview ? 'border-[#2563EB]/50' : 'border-[#E2E8F0]'
                  } ${viewportWidthClass}`}
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px] text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                      <span className="ms-2 font-mono text-[10.5px] text-slate-600">
                        {hasBuiltPreview
                          ? `${graph.blueprintId} · ${graph.currency} · ${graph.seed}`
                          : dict.studioTitle}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {autoHealedNotice && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                          {autoHealedNotice}
                        </span>
                      )}
                      <span className="font-mono font-semibold text-[#2563EB] tabular-nums">{viewport}</span>
                    </div>
                  </div>

                  {/* Persistent Floating "Updating preview..." indicator */}
                  {aiBusy && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="pointer-events-none absolute start-1/2 top-12 z-30 -translate-x-1/2 rtl:translate-x-1/2"
                    >
                      <div className="inline-flex items-center gap-2 rounded-full border border-[#2563EB]/30 bg-white/95 px-4 py-1.5 text-xs font-semibold text-[#0F172A] shadow-lg backdrop-blur-md">
                        <Loader2 size={13} className="animate-spin text-[#2563EB]" />
                        <span>{dict.updatingPreview}</span>
                      </div>
                    </div>
                  )}

                  {!hasBuiltPreview ? (
                    <div className="relative flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-white via-[#F8FAFC] to-white p-8 text-center">
                      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-[0_12px_36px_rgba(37,99,235,0.22)]">
                        <Sparkles size={28} />
                      </div>
                      <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                        {dict.emptyPreviewTitle}
                      </h2>
                      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
                        {dict.emptyPreviewSubtitle}
                      </p>
                      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                        {dict.starterChips.map((chip) => (
                          <button
                            key={chip.id}
                            type="button"
                            disabled={aiBusy}
                            onClick={() => {
                              void runAnimatedBuild({
                                userText: chip.prompt,
                                mode: 'full',
                                targetLang: lang,
                                allowOpenRouter: true,
                              });
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] shadow-sm transition hover:border-[#2563EB]/50 hover:text-[#2563EB] disabled:opacity-50"
                          >
                            <Play size={11} className="text-[#7C3AED]" />
                            <span>{chip.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <iframe
                      ref={iframeRef}
                      onLoad={() => syncInspectorToIframe(inspectorActive, graph.visualOverrides || {})}
                      title="Endlock Studio Live Preview"
                      sandbox="allow-scripts allow-forms allow-modals"
                      srcDoc={compileResult.srcDoc}
                      className={`h-full min-h-[460px] w-full flex-1 border-0 bg-white transition-opacity ${
                        aiBusy ? 'opacity-90' : 'opacity-100'
                      }`}
                    />
                  )}

                  {/* Inline Floating Click-to-Edit Popover */}
                  {inspectorActive && inspectedEl && (
                    <div className="absolute end-3 top-12 z-30 w-72 rounded-2xl border border-[#2563EB]/30 bg-white/98 p-4 text-start text-xs text-[#0F172A] shadow-2xl backdrop-blur-xl">
                      <div className="mb-2.5 flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                        <span className="font-mono text-[11px] font-bold text-[#2563EB]">
                          &lt;{inspectedEl.tag}&gt; · {inspectedEl.id}
                        </span>
                        <button type="button" onClick={() => setInspectedEl(null)} aria-label="Close Inspector" className="p-1 text-slate-400 hover:text-[#0F172A]">
                          <X size={13} />
                        </button>
                      </div>

                      {inspectedEl.isEditableText && (
                        <div className="mb-3 flex gap-1.5">
                          <input
                            type="text"
                            value={draftInspectText}
                            onChange={(e) => setDraftInspectText(e.target.value)}
                            className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs outline-none focus:border-[#2563EB]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              applyVisualOverridePatch(
                                inspectedEl.id,
                                { text: draftInspectText },
                                `Edited ${inspectedEl.id}`
                              )
                            }
                            className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            Apply
                          </button>
                        </div>
                      )}

                      <div className="mb-3 grid grid-cols-4 gap-1.5">
                        {INSPECTOR_COLOR_SWATCHES.map((sw) => {
                          const fg = pickAccessibleTextColor(sw.hex);
                          const ratio = getContrastRatio(fg, sw.hex);
                          return (
                            <button
                              key={sw.hex}
                              type="button"
                              onClick={() =>
                                applyVisualOverridePatch(
                                  inspectedEl.id,
                                  { bg: sw.hex, color: fg },
                                  `Color ${sw.label}`
                                )
                              }
                              style={{ backgroundColor: sw.hex, color: fg }}
                              className="rounded-lg border border-black/10 py-1 text-center text-[10px] font-bold"
                            >
                              {ratio}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            const nextHidden = !Boolean(graph.visualOverrides?.[inspectedEl.id]?.hidden);
                            applyVisualOverridePatch(inspectedEl.id, { hidden: nextHidden }, 'Toggle visibility');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold"
                        >
                          <EyeOff size={11} />
                          <span>{graph.visualOverrides?.[inspectedEl.id]?.hidden ? 'Show' : 'Hide'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResetElementOverride(inspectedEl.id)}
                          className="text-[11px] font-semibold text-slate-500 hover:text-[#0F172A]"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'code' && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] lg:flex-row">
                <div className="w-full shrink-0 border-b border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:w-64 lg:border-b-0 lg:border-e">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span>{dict.filesLabel}</span>
                    <span className="font-mono text-[10px] text-[#7C3AED] tabular-nums">
                      {compileResult.metrics.fileCount} files · {projectBinaryAssets.length} assets
                    </span>
                  </div>
                  <div className="mb-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={importingFiles}
                      onClick={() => studioFilePickerRef.current?.click()}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-900/15 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-800 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                    >
                      <Upload size={11} />
                      <span>Import Files / .ZIP</span>
                    </button>
                    <button
                      type="button"
                      disabled={importingFiles}
                      onClick={() => studioFolderPickerRef.current?.click()}
                      title="Import Folder"
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-700 hover:border-[#2563EB]/50"
                    >
                      <FolderUp size={11} />
                    </button>
                  </div>
                  <div className="max-h-[420px] space-y-1 overflow-y-auto pe-1">
                    {Object.keys(vfs)
                      .sort((a, b) => {
                        if (a === 'src/App.tsx') return -1;
                        if (b === 'src/App.tsx') return 1;
                        if (a === 'index.html') return -1;
                        if (b === 'index.html') return 1;
                        return a.localeCompare(b);
                      })
                      .map((filePath) => (
                        <button
                          key={filePath}
                          type="button"
                          onClick={() => {
                            setSelectedBinaryAssetPath(null);
                            setActiveFile(filePath);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-start font-mono text-[11px] ${
                            !selectedBinaryAssetPath && activeFile === filePath
                              ? 'bg-[#2563EB]/12 font-bold text-[#1D4ED8]'
                              : 'text-slate-600 hover:bg-white'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <FileCode2 size={12} className="shrink-0" />
                            <span className="truncate">{filePath}</span>
                          </span>
                          <span className="shrink-0 text-[9.5px] opacity-60 tabular-nums">
                            {(vfs[filePath] || '').split('\n').length}L
                          </span>
                        </button>
                      ))}

                    {projectBinaryAssets.length > 0 && (
                      <div className="mt-2 border-t border-slate-200 pt-2">
                        <div className="mb-1 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Media & 3D Assets ({projectBinaryAssets.length})
                        </div>
                        {projectBinaryAssets.map((asset) => (
                          <button
                            key={asset.assetPath}
                            type="button"
                            onClick={() => setSelectedBinaryAssetPath(asset.assetPath)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-start font-mono text-[11px] ${
                              selectedBinaryAssetPath === asset.assetPath
                                ? 'bg-[#7C3AED]/12 font-bold text-[#6D28D9]'
                                : 'text-slate-600 hover:bg-white'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              {asset.mimeType.startsWith('image/') ? (
                                <ImageIcon size={12} className="shrink-0 text-[#2563EB]" />
                              ) : (
                                <FileBox size={12} className="shrink-0 text-[#7C3AED]" />
                              )}
                              <span className="truncate">{asset.fileName}</span>
                            </span>
                            <span className="shrink-0 text-[9.5px] opacity-60 tabular-nums">
                              {Math.max(1, Math.round(asset.size / 1024))}KB
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 flex-col">
                  {(() => {
                    const activeBinary = selectedBinaryAssetPath
                      ? projectBinaryAssets.find((a) => a.assetPath === selectedBinaryAssetPath) || null
                      : null;
                    if (activeBinary) {
                      const publicPath = `/${activeBinary.assetPath.replace(/^public\//, '')}`;
                      const previewUri = assetUrlMap[publicPath] || assetUrlMap[activeBinary.assetPath] || '';
                      return (
                        <>
                          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-2 text-xs">
                            <span className="font-mono font-semibold text-[#0F172A]">
                              {activeBinary.assetPath}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(publicPath);
                                setAiNoticeTone('info');
                                setAiNotice(`Copied "${publicPath}" to clipboard.`);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                            >
                              <Copy size={11} />
                              <span>Copy {publicPath}</span>
                            </button>
                          </div>
                          <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-[#F8FAFC] p-6 text-center">
                            {activeBinary.mimeType.startsWith('image/') && previewUri && (
                              <img
                                src={previewUri}
                                alt={activeBinary.fileName}
                                className="max-h-72 rounded-xl border border-slate-200 bg-white object-contain shadow-sm"
                              />
                            )}
                            {activeBinary.mimeType.startsWith('video/') && previewUri && (
                              <video
                                controls
                                src={previewUri}
                                className="max-h-72 rounded-xl border border-slate-200 bg-black shadow-sm"
                              />
                            )}
                            {activeBinary.mimeType.startsWith('audio/') && previewUri && (
                              <audio controls src={previewUri} className="w-full max-w-md" />
                            )}
                            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                              <p className="font-bold text-slate-900">{activeBinary.fileName}</p>
                              <p className="mt-1 font-mono text-[11px]">
                                {activeBinary.mimeType} · {(activeBinary.size / 1024).toFixed(1)} KB
                              </p>
                              <p className="mt-1 text-[11px] text-slate-500">
                                Use <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[#6D28D9]">{publicPath}</code> anywhere in your HTML, CSS, or TSX.
                              </p>
                            </div>
                          </div>
                        </>
                      );
                    }
                    return (
                      <>
                        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-2 text-xs">
                          <span className="font-mono font-semibold text-[#0F172A]">{activeFile}</span>
                          <span className="font-mono text-[11px] font-semibold text-[#7C3AED] tabular-nums">
                            {compileResult.metrics.tierLabel} · {dict.compiledIn} {compileResult.compileMs}ms
                          </span>
                        </div>
                        <textarea
                          spellCheck={false}
                          value={vfs[activeFile] || ''}
                          onChange={(e) => handleCodeEdit(activeFile, e.target.value)}
                          className="h-full min-h-[380px] w-full flex-1 resize-none bg-[#F8FAFC] p-4 font-mono text-xs leading-relaxed text-[#0F172A] focus:outline-none"
                        />
                      </>
                    );
                  })()}
                </div>
              </div>
            )}

            {activeTab === 'graph' && (
              <StudioLogicGraph
                graph={graph}
                history={history}
                historyIndex={historyIndex}
                onJumpToHistory={handleJumpToHistory}
                moduleGraph={compileResult.moduleGraph}
                accentColor="#2563EB"
                graphTitle={dict.graphTitle}
                graphSubtitle={dict.graphSubtitle}
                isRtl={isArUi}
                onOpenFile={(filePath) => {
                  setActiveFile(filePath);
                  setActiveTab('code');
                }}
              />
            )}
          </div>
        </main>
      </div>

      <SandboxTerminalDrawer
        open={showTerminalDrawer}
        onClose={() => setShowTerminalDrawer(false)}
        lang={lang}
        themeId={themeId}
        vfs={vfs}
        onUpdateVfs={(nextVfs, label) => {
          setVfs(nextVfs);
          setRuntimeIframeError(null);
          setAiNoticeTone('success');
          setAiNotice(label);
        }}
        onAskAiFix={({ runtime, source, errorText }) => {
          const fixPrompt = `Fix the ${
            runtime === 'python' ? 'Python (Pyodide)' : 'Node / TSX build'
          } error from Sandbox Terminal:\nError: ${errorText.slice(0, 500)}\nContext: ${source.slice(0, 400)}`;
          if (composerMode === 'architect') {
            void handleArchitectSubmit(fixPrompt);
          } else {
            enqueueOrRunBuild({
              userText: fixPrompt,
              mode: 'followup',
              targetLang: lang,
              allowOpenRouter: true,
            });
          }
        }}
      />

      {/* Feature 5: Sticky Bottom Navigation Dock for Single-Hand Phone Mode */}
      {phoneMode && (
        <nav
          aria-label="Phone Mode Navigation"
          className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-3 border-t border-[#E2E8F0] bg-white/95 p-1.5 shadow-[0_-6px_24px_rgba(15,23,42,0.08)] backdrop-blur-lg"
        >
          {(
            [
              { id: 'chat', label: dict.chatDockLabel, Icon: MessageSquare },
              { id: 'preview', label: dict.previewTab, Icon: Eye },
              { id: 'code', label: dict.codeTab, Icon: Code2 },
            ] as const
          ).map((item) => {
            const active = mobilePane === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobilePane(item.id);
                  if (item.id === 'preview') {
                    setActiveTab('preview');
                    setViewport('375px');
                  } else if (item.id === 'code') {
                    setActiveTab('code');
                  }
                }}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-bold transition ${
                  active
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                <item.Icon size={16} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Modals */}
      <StudioCollabRoomModal
        open={showCollabModal}
        onClose={() => setShowCollabModal(false)}
        roomCode={roomCode}
        shareUrl={roomShareUrl}
        transport={roomTransport}
        members={roomMembers}
        myClientId={clientIdRef.current}
        myAdStatus={myCollabAdStatus}
        allMembersVerified={allCollabMembersVerified}
        onStartMyAdCheck={handleStartMyCollabAdCheck}
        queuedCount={queuedPrompts.length}
        isAr={isArUi}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={joinCollabRoomByCode}
        onLeaveRoom={handleLeaveRoom}
      />

      {account && (
        <StudioYourIdPopover
          open={showIdPopover}
          onClose={() => setShowIdPopover(false)}
          account={account}
          lang={lang}
          savedAppCount={savedApps.length}
          latestBuildName={savedApps[0]?.name || graph.brandEn || account.latestBuildName}
          onOpenSwitchId={() => {
            setOnboardingInitialStep(2);
            setOnboardingInitialTab('restore');
            setOnboardingOptional(true);
            setShowOnboardingGate(true);
          }}
          onOpenTokensModal={() => {
            setAdModalPurpose('tokens');
            setShowAdModal(true);
          }}
        />
      )}

      <StudioRewardedAdModal
        open={showAdModal}
        purpose={adModalPurpose}
        lang={lang}
        currentTokens={account?.tokens ?? guestTokens}
        onClose={() => setShowAdModal(false)}
        onComplete={handleAdModalComplete}
      />

      <StudioOnboardingGate
        open={showOnboardingGate}
        initialStep={onboardingInitialStep}
        initialTab={onboardingInitialTab}
        lang={lang}
        onSelectLang={handleLanguageChange}
        onStartOpenRouter={async () => {
          const res = await startOpenRouterPkceLogin();
          return { blocked: res.blocked, authUrl: res.authUrl };
        }}
        onOpenAuthTab={(authUrl) => openOpenRouterAuthInNewTab(authUrl)}
        openRouterError={accountOpenRouterError}
        onConnectEmail={handleConnectEmail}
        onContinueGuest={handleContinueGuest}
        onRestoreById={handleRestoreAccountById}
        onCloseIfOptional={
          onboardingOptional
            ? () => {
                setShowOnboardingGate(false);
                setOnboardingOptional(false);
              }
            : undefined
        }
      />

      <StudioQaReportModal
        open={showQaModal}
        onClose={() => setShowQaModal(false)}
        running={qaRunning}
        report={qaReport}
        isAr={isArUi}
        autoFixBtnLabel={dict.autoFixBtn}
        onReRun={() => void handleRunAiQaTest()}
        onAutoFix={() => void handleAutoFixQa()}
      />

      <StudioSeedModal
        open={showSeedModal}
        onClose={() => setShowSeedModal(false)}
        currentSeed={graph.seed}
        isAr={isArUi}
        onLoadSeed={handleLoadSeed}
      />

      <StudioGitHubSyncModal
        open={showGitHubModal}
        onClose={() => {
          setShowGitHubModal(false);
          setLinkedGitHubRepo(getLinkedGitHubRepo(graph.blueprintId || 'endlock-project'));
        }}
        lang={lang}
        graph={graph}
        vfs={vfs}
        accentColor="#2563EB"
        onAccentText="#FFFFFF"
      />

      <StudioShareAppModal
        open={showShareModal}
        onClose={() => setShowShareModal(false)}
        graph={graph}
        accentColor="#2563EB"
        onAccentText="#FFFFFF"
      />

      <EndlockCloudHub
        open={showCloudHub}
        onClose={() => {
          setShowCloudHub(false);
          try {
            const url = new URL(window.location.href);
            if (url.searchParams.has('cloud')) {
              url.searchParams.delete('cloud');
              window.history.replaceState({}, '', url.pathname + url.search + url.hash);
            }
          } catch {
            // ignore URL cleanup error
          }
        }}
        lang={lang}
        accountId={account?.accountId || null}
        activeAppId={graph.seed || graph.blueprintId || 'endlock-app'}
        activeAppTitle={isArUi ? graph.brandAr : graph.brandEn}
        activeAppDescription={graph.prompt}
        activeCompiledHtml={compileResult.srcDoc}
      />

      <FounderLabModal
        open={showFounderLab}
        projectTitle={(isArUi ? graph.brandAr : graph.brandEn) || activePrompt || 'My Endlock App'}
        projectNiche={activePrompt}
        liveUrl={`/?live=${activeProjectKey}`}
        onClose={() => setShowFounderLab(false)}
        onApplyPrompt={(prompt) => {
          setPromptInput(prompt);
          setComposerMode('instant');
          setAiNoticeTone('info');
          setAiNotice('Loaded Founder Lab action into the prompt bar — press Build to apply!');
        }}
      />

      <StoreBoostersModal
        open={showStoreBoosters}
        projectId={activeProjectKey}
        projectTitle={(isArUi ? graph.brandAr : graph.brandEn) || activePrompt || 'My Endlock App'}
        currencySymbol={graph.currency === 'EUR' ? '€' : graph.currency === 'GBP' ? '£' : '$'}
        onClose={() => setShowStoreBoosters(false)}
        onConfigSaved={() => {
          setBoosterTick((n) => n + 1);
          setAiNoticeTone('success');
          setAiNotice('Live Store Boosters updated in preview and ready for Endlock Cloud!');
        }}
      />

      <ControlModeSelectorModal
        open={Boolean(pendingControlPlan)}
        lang={lang}
        plan={pendingControlPlan}
        onSelectMode={handleSelectControlMode}
        onClose={() => setPendingControlPlan(null)}
      />

      <StudioSettingsModal
        open={showStudioSettings}
        onClose={() => {
          setShowStudioSettings(false);
          setOpenRouterLinked(isOpenRouterConnected());
        }}
        lang={lang}
        onChangeLang={handleLanguageChange}
        tokensRemaining={account?.tokens ?? guestTokens}
        accountProfile={account}
        onApplyViewport={(nextVp) => {
          if (nextVp === 'phone') {
            setViewport('375px');
            setPhoneMode(true);
          } else {
            setViewport('1440px');
            setPhoneMode(false);
          }
        }}
        onOpenRewardModal={() => {
          setAdModalPurpose('tokens');
          setShowAdModal(true);
        }}
        onOpenAccountGate={() => {
          setOnboardingInitialStep(2);
          setOnboardingInitialTab('connect');
          setOnboardingOptional(true);
          setShowOnboardingGate(true);
        }}
        onResetSession={handleNewProject}
      />

      <StudioBadgesModal
        open={showBadgesModal}
        onClose={() => setShowBadgesModal(false)}
        lang={lang}
      />

      {/* Step 1: Move to Endlock Cloud Confirmation Modal */}
      {showMoveToCloudConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="move-to-cloud-confirm-title"
          className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-900/15 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#7C3AED]/25 bg-[#7C3AED]/10 text-[#7C3AED]">
                <Cloud size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="move-to-cloud-confirm-title"
                  className="text-base font-extrabold text-slate-900"
                >
                  {isArUi
                    ? 'نقل المشروع إلى Endlock Cloud'
                    : lang === 'tr'
                      ? "Endlock Cloud'a Taşı"
                      : 'Move to Endlock Cloud'}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {isArUi
                    ? 'هل أنت متأكد أنك تريد نقل هذا المشروع إلى Endlock Cloud؟'
                    : lang === 'tr'
                      ? "Bu yapıyı Endlock Cloud'a taşımak istediğinizden emin misiniz?"
                      : 'Are you sure you want to move this build to Endlock Cloud?'}
                </p>
                <div className="mt-3 rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-800">
                  {isArUi ? graph.brandAr : graph.brandEn}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowMoveToCloudConfirm(false)}
                className="inline-flex min-h-[38px] items-center justify-center whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {isArUi ? 'إلغاء' : lang === 'tr' ? 'İptal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const snap = latestSessionBuilderRef.current();
                  if (snap) {
                    void saveSessionSnapshot(snap).catch(() => {});
                  }
                  const projectId = graph.blueprintId || graph.seed || 'endlock-project';
                  if (Object.keys(vfs).length > 0) {
                    void saveProjectVfs(projectId, vfs).catch(() => {});
                  }
                  const vfsText = Object.entries(vfs)
                    .map(([p, c]) => `${p}\n${c.slice(0, 600)}`)
                    .join('\n')
                    .toLowerCase();
                  let frameworkHint: CloudFrameworkPreset = 'React + Vite';
                  if (vfsText.includes('three') || vfsText.includes('phaser')) {
                    frameworkHint = 'Three.js / Phaser WebGL';
                  } else if (vfsText.includes('endlockdb')) {
                    frameworkHint = 'Full-Stack + Endlock DB';
                  } else if (!vfs['src/App.tsx'] && !vfs['src/main.tsx']) {
                    frameworkHint = 'Static HTML';
                  }
                  try {
                    localStorage.setItem(
                      'endlock_cloud_handoff_v1',
                      JSON.stringify({
                        appId: projectId,
                        title: isArUi ? graph.brandAr : graph.brandEn,
                        description: graph.prompt,
                        compiledHtml: compileResult.srcDoc,
                        savedAt: Date.now(),
                        openSetupWizard: true,
                        frameworkHint,
                      })
                    );
                  } catch {
                    // ignore storage errors
                  }
                  setShowMoveToCloudConfirm(false);
                  if (onOpenCloudTab) onOpenCloudTab();
                  else setShowCloudHub(true);
                }}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#6D28D9]"
              >
                <Check size={14} />
                <span>
                  {isArUi ? 'نعم، متابعة' : lang === 'tr' ? 'Evet, Devam Et' : 'Yes, Continue'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
