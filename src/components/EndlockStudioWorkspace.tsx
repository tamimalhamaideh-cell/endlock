import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  ChevronDown,
  ChevronRight,
  Code2,
  Cpu,
  Dices,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  FlaskConical,
  GitBranch,
  Globe,
  Hash,
  Layers,
  Loader2,
  Lock,
  MessageSquare,
  Monitor,
  MousePointerClick,
  Palette,
  Play,
  Redo2,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Sparkles,
  Tablet,
  Undo2,
  Unlock,
  Unplug,
  Users,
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
  OPENROUTER_FREE_MODELS,
  disconnectOpenRouter,
  enhanceDeltaWithOpenRouterFree,
  exchangeOpenRouterCodeFromUrl,
  getSelectedFreeModel,
  isOpenRouterConnected,
  openOpenRouterAuthInNewTab,
  setSelectedFreeModel,
  startOpenRouterPkceLogin,
  type OpenRouterFreeModelId,
} from '@/services/openRouterAuth';
import {
  buildStudioVfsFiles,
  compileVfsToSrcDoc,
  exportStudioVfsZip,
  type StudioVfsMap,
  type StudioVfsPath,
  type StudioViewMode,
} from '@/services/inBrowserCompiler';
import { decodeAppGraphFromHash } from '@/services/shareAppLink';
import {
  generateCoArchitectReply,
  getArchitectLocalePack,
  isAffirmativeBuildReply,
  synthesizeFullBuildPrompt,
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
  | { id: string; kind: 'architect'; text: string; lang: StudioLangCode; usedModel: string; ctaLabel: string }
  | { id: string; kind: 'synthesized-prompt'; prompt: string; lang: StudioLangCode }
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

export interface EndlockStudioWorkspaceProps {
  initialHandoffPrompt?: string | null;
  onConsumeHandoff?: () => void;
}

export const EndlockStudioWorkspace: React.FC<EndlockStudioWorkspaceProps> = ({
  initialHandoffPrompt,
  onConsumeHandoff,
}) => {
  const [lang, setLang] = useState<StudioLangCode>('en');
  const [themeId, setThemeId] = useState<ExecutiveThemeId>('royal_emerald_gold');
  const [viewMode, setViewMode] = useState<StudioViewMode>('customer');
  const [viewport, setViewport] = useState<ViewportSize>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? '375px' : '1440px'
  );
  const [activeTab, setActiveTab] = useState<StudioTabMode>('preview');
  const [activeFile, setActiveFile] = useState<StudioVfsPath>('src/App.tsx');
  const [promptInput, setPromptInput] = useState<string>('');
  const [composerMode, setComposerMode] = useState<ComposerMode>('instant');
  const [activePrompt, setActivePrompt] = useState<string>(
    'Aurora Specialty Roastery & QR Table Menu'
  );
  const [runtimeIframeError, setRuntimeIframeError] = useState<string | null>(null);
  const [exportingZip, setExportingZip] = useState<boolean>(false);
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

  // Feature 2: AI Co-Architect conversation memory
  const [architectHistory, setArchitectHistory] = useState<ArchitectTurn[]>([]);
  const [architectThinking, setArchitectThinking] = useState<boolean>(false);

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

  // Click-to-Edit Visual Inspector, GitHub Sync, Share URL & Standalone Share Mode
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const [inspectorActive, setInspectorActive] = useState<boolean>(false);
  const [inspectedEl, setInspectedEl] = useState<InspectedElementState | null>(null);
  const [draftInspectText, setDraftInspectText] = useState<string>('');
  const [showGitHubModal, setShowGitHubModal] = useState<boolean>(false);
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [standaloneSharedMode, setStandaloneSharedMode] = useState<boolean>(false);
  const [hasBuiltPreview, setHasBuiltPreview] = useState<boolean>(false);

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
    aiBusyRef.current = aiBusy;
  }, [aiBusy]);
  useEffect(() => {
    queuedPromptsRef.current = queuedPrompts;
  }, [queuedPrompts]);

  const dict = useMemo(() => getStudioDictionary(lang), [lang]);
  const archPack = useMemo(() => getArchitectLocalePack(lang), [lang]);
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);
  const isArUi = lang === 'ar' || lang === 'ur';

  const compileResult = useMemo(
    () => compileVfsToSrcDoc(vfs, lang, themeId),
    [vfs, lang, themeId]
  );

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
      opts?: { snapshotLabel?: string; skipVfsRecompile?: boolean }
    ): { compileMs: number; ok: boolean } => {
      const targetVfs = opts?.skipVfsRecompile
        ? vfs
        : buildStudioVfsFiles({
            prompt: nextGraph.prompt,
            lang: nextGraph.lang,
            themeId: nextGraph.themeId,
            viewMode: nextGraph.roles.activeRole,
            graph: nextGraph,
          });

      let measuredCompileMs = compileResult.compileMs;
      if (!opts?.skipVfsRecompile) {
        const compiledCheck = compileVfsToSrcDoc(targetVfs, nextGraph.lang, nextGraph.themeId);
        measuredCompileMs = compiledCheck.compileMs;
        if (compiledCheck.usedRollback || compiledCheck.errorMessage) {
          const safeGraph = lastGoodGraphRef.current;
          const safeVfs = buildStudioVfsFiles({
            prompt: safeGraph.prompt,
            lang: safeGraph.lang,
            themeId: safeGraph.themeId,
            viewMode: safeGraph.roles.activeRole,
            graph: safeGraph,
          });
          setGraph(safeGraph);
          setVfs(safeVfs);
          setRuntimeIframeError('Rolled back cleanly to lastGoodGraph');
          return { compileMs: measuredCompileMs, ok: false };
        }
      }

      lastGoodGraphRef.current = nextGraph;
      graphRef.current = nextGraph;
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

      return { compileMs: measuredCompileMs, ok: true };
    },
    [pushSnapshot, vfs, compileResult.compileMs]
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
    }) => {
      const effectiveTs = params.ts ?? Date.now();
      const effectiveSender = params.senderId || clientIdRef.current;
      const effectiveId = params.eventId || `${effectiveSender}_${effectiveTs}`;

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
    [dict.collabQueuedNotice, lang]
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
    }) => {
      if (aiBusyRef.current) return;
      const cleanText = params.userText.trim();
      if (!cleanText && !params.goldenId && !params.directGraph) return;

      const effectiveLang = params.targetLang || lang;
      const localIsAr = effectiveLang === 'ar' || effectiveLang === 'ur';

      setAiBusy(true);
      aiBusyRef.current = true;
      setAiNotice(null);
      setInspectedEl(null);
      firstPromptSeenRef.current = true;

      const stamp = Date.now().toString(36);
      const userEntryId = `u-${stamp}`;
      const stepsEntryId = `s-${stamp}`;
      const summaryEntryId = `sum-${stamp}`;
      const initialSteps = createBuildSteps(localIsAr, params.mode);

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
          if (params.allowOpenRouter && openRouterLinked) {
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
          } else {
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
            summaryTag = res.summaryTag;
          }
        }

        const stepUpdates = [0, 1, 2, 3];
        for (const stepIdx of stepUpdates) {
          const nextSteps = initialSteps.map((s, i) => ({
            ...s,
            status: (i <= stepIdx ? 'done' : i === stepIdx + 1 ? 'running' : 'pending') as BuildLogStep['status'],
          }));
          updateStepsEntry(stepsEntryId, (entry) => ({ ...entry, steps: nextSteps }));
          if (stepIdx < 3) await sleepMs(75);
        }

        const { compileMs } = commitGraphAndVfs(nextGraph, {
          snapshotLabel: summaryTag || cleanText,
        });
        setHasBuiltPreview(true);
        if (phoneMode) {
          setViewport('375px');
          setMobilePane('preview');
        }
        await sleepMs(75);

        updateStepsEntry(stepsEntryId, (entry) => ({
          ...entry,
          isRunning: false,
          collapsed: false,
          steps: entry.steps.map((s) => ({ ...s, status: 'done' })),
        }));

        const targetIsAr = nextGraph.lang === 'ar' || nextGraph.lang === 'ur';
        const summary = buildSummaryForGraph(nextGraph, {
          isAr: targetIsAr,
          brainMs: nextGraph.brainMs,
          compileMs,
          engineLabel,
          summaryTag: `${nextGraph.seed}${summaryTag ? ` · ${summaryTag}` : ''}`,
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
    [lang, themeId, viewMode, openRouterLinked, freeModelId, commitGraphAndVfs, updateStepsEntry, phoneMode]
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
              return [...prev, { clientId: env.clientId, label: p.label, joinedAt: env.ts }];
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
      setRoomMembers([{ clientId: clientIdRef.current, label: 'You', joinedAt: Date.now() }]);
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
  };

  // Cleanup collab room on unmount
  useEffect(() => {
    return () => {
      roomHandleRef.current?.close();
    };
  }, []);

  // Complete OpenRouter PKCE callback, load #endlock-app=... shared URL, or auto-join ?room=...
  useEffect(() => {
    let active = true;
    const syncLinked = () => {
      if (!active) return;
      const linked = isOpenRouterConnected();
      setOpenRouterLinked(linked);
      if (linked) {
        setOpenRouterConnecting(false);
        setOpenRouterFallbackUrl(null);
      }
    };
    window.addEventListener(OPENROUTER_AUTH_CHANGE_EVENT, syncLinked);
    window.addEventListener('storage', syncLinked);

    void exchangeOpenRouterCodeFromUrl().then((res) => {
      if (!active) return;
      if (res.connected) {
        setOpenRouterLinked(true);
        setOpenRouterConnecting(false);
        setOpenRouterFallbackUrl(null);
        setAiNoticeTone('success');
        setAiNotice('Connected (Free AI)');
      } else if (res.error) {
        setOpenRouterConnecting(false);
        setAiNoticeTone('warn');
        setAiNotice(res.error + ' — using <5ms local brain');
      }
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
      window.removeEventListener('storage', syncLinked);
      if (openRouterFallbackTimerRef.current !== null) {
        window.clearTimeout(openRouterFallbackTimerRef.current);
        openRouterFallbackTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listen to iframe runtime errors + Click-to-Edit element selection events
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (!ev.data || typeof ev.data !== 'object') return;
      if (ev.data.__endlockStudioErr) {
        setRuntimeIframeError(String(ev.data.message || 'Sandbox runtime error'));
      }
      if (ev.data.__endlockInspectSelect) {
        const payload = ev.data as InspectedElementState;
        if (typeof payload.id === 'string') {
          setInspectedEl(payload);
          setDraftInspectText(payload.text || '');
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Trigger AI Co-Architect conversation turn or auto-build on "yes"
  const handleArchitectSubmit = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned || architectThinking || aiBusy) return;

    // If user replies "yes" / "نعم" / "oui" / etc. after an architect turn, synthesize & build immediately!
    if (architectHistory.length > 0 && isAffirmativeBuildReply(cleaned, lang)) {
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
    });

    setArchitectHistory((prev) => [...prev, { role: 'assistant', text: res.reply, usedModel: res.usedModel }]);
    setFeed((prev) => [
      ...prev,
      {
        id: `aa-${stamp}`,
        kind: 'architect',
        text: res.reply,
        lang,
        usedModel: res.usedModel,
        ctaLabel: getArchitectLocalePack(lang).ctaYes,
      },
    ]);
    setArchitectThinking(false);
  };

  const handleArchitectApproveAndBuild = async (latestReply?: string) => {
    const fullPrompt = synthesizeFullBuildPrompt({
      history: architectHistory,
      latestIdea: latestReply,
      lang,
    });
    const stamp = Date.now().toString(36);
    setFeed((prev) => [...prev, { id: `sp-${stamp}`, kind: 'synthesized-prompt', prompt: fullPrompt, lang }]);
    setComposerMode('instant');

    if (roomHandleRef.current) {
      roomHandleRef.current.send({
        kind: 'prompt',
        prompt: fullPrompt,
        mode: hasBuiltPreview ? 'followup' : 'full',
        lang,
        isFirstPrompt: !firstPromptSeenRef.current,
      });
    }

    await enqueueOrRunBuild({
      userText: fullPrompt,
      mode: hasBuiltPreview ? 'followup' : 'full',
      targetLang: lang,
      allowOpenRouter: true,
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
    const surprise = generateSurprisePrompt(lang);
    void runAnimatedBuild({
      userText: surprise.prompt,
      mode: 'full',
      goldenId: surprise.blueprintId,
      targetLang: lang,
    });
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

  const handleLanguageChange = (nextLang: StudioLangCode) => {
    setLang(nextLang);
    commitGraphAndVfs(
      { ...graph, lang: nextLang, schemaSql: generateNeonSupabaseSql(graph) },
      { snapshotLabel: `Language -> ${nextLang.toUpperCase()}` }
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

  const handleCodeEdit = (filePath: StudioVfsPath, nextCode: string) => {
    setRuntimeIframeError(null);
    setHasBuiltPreview(true);
    setVfs({ ...vfs, [filePath]: nextCode });
  };

  const handleExportZip = async () => {
    if (exportingZip) return;
    setExportingZip(true);
    try {
      const syncedVfs = buildStudioVfsFiles({
        prompt: graph.prompt,
        lang: graph.lang,
        themeId: graph.themeId,
        viewMode: graph.roles.activeRole,
        graph,
      });
      const blob = await exportStudioVfsZip(syncedVfs, graph);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `endlock-pwa-${graph.blueprintId}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExportingZip(false);
    }
  };

  const hiddenElementsCount = useMemo(
    () => Object.values(graph.visualOverrides || {}).filter((o) => o.hidden).length,
    [graph.visualOverrides]
  );

  const viewportWidthClass =
    viewport === '375px' ? 'w-full max-w-[375px]' : viewport === '768px' ? 'w-full max-w-[768px]' : 'w-full';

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
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F8FAFC] text-[#0F172A]"
    >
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
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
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

          {/* Feature 5: I Am Working on Phone One-Tap Mode */}
          <button
            type="button"
            onClick={() => {
              const next = !phoneMode;
              setPhoneMode(next);
              if (next) {
                setViewport('375px');
                setMobilePane('chat');
              } else {
                setViewport('1440px');
              }
            }}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              phoneMode
                ? 'border-[#7C3AED] bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-sm min-h-[44px]'
                : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#7C3AED]/50'
            }`}
          >
            <Smartphone size={12} />
            <span className="hidden sm:inline">{dict.phoneModeBtn}</span>
          </button>

          {/* 11-Language Selector */}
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

              <button
                type="button"
                onClick={() => setShowGitHubModal(true)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#2563EB]/50"
              >
                <GitBranch size={12} />
                <span className="hidden xl:inline">GitHub</span>
              </button>

              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#7C3AED]/30 bg-[#7C3AED]/8 px-2.5 py-1.5 text-xs font-semibold text-[#6D28D9] hover:border-[#7C3AED]/60"
              >
                <Share2 size={12} />
                <span className="hidden xl:inline">Share</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExportZip()}
                disabled={exportingZip}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-60"
              >
                <Download size={12} />
                <span>{dict.exportZip}</span>
              </button>
            </>
          )}
        </div>
      </header>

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
                  <span>{isArUi ? '10 قوالب عالمية جاهزة' : '10 Global Reference Builds'}</span>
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

            {showBlueprintsShelf && (
              <div className="mt-2 grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto pe-1">
                {GOLDEN_BUILDS_CATALOG.map((bp) => {
                  const isSelected = graph.blueprintId === bp.id;
                  return (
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
                      className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-start text-[11px] font-medium transition disabled:opacity-50 ${
                        isSelected
                          ? 'border-[#2563EB]/45 bg-[#2563EB]/10 text-[#1D4ED8]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:border-[#2563EB]/40 hover:bg-white'
                      }`}
                    >
                      <span className="truncate">{isArUi ? bp.brandAr : bp.brandEn}</span>
                      <Play size={10} className="shrink-0 text-[#7C3AED]" />
                    </button>
                  );
                })}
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
                return (
                  <div key={entry.id} className="rounded-2xl border border-[#2563EB]/25 bg-white p-4 text-start shadow-sm">
                    <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2563EB]">
                        <Brain size={13} />
                        <span>AI Co-Architect</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{entry.usedModel}</span>
                    </div>
                    <div className="space-y-1">{renderBoldLines(entry.text)}</div>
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
                  </div>
                );
              }
              if (entry.kind === 'synthesized-prompt') {
                return (
                  <div key={entry.id} className="rounded-xl border border-[#7C3AED]/30 bg-violet-50/70 p-3 text-start">
                    <div className="mb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#6D28D9]">
                      {isArUi ? 'أمر البناء المولّد تلقائياً' : 'Synthesized Build Prompt'}
                    </div>
                    <p className="text-[11.5px] leading-relaxed text-[#0F172A]">{entry.prompt}</p>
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

          {/* Composer with ⚡ Instant Build / 🧠 Talk to AI Architect Mode Switch */}
          <form onSubmit={handleSubmitPrompt} className="border-t border-[#E2E8F0] bg-[#FFFFFF] p-3">
            <div className="mb-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setComposerMode('instant')}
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
                onClick={() => setComposerMode('architect')}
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
                    {`${graph.currency} · ${graph.views.enabled.length} views · ${graph.seed}`}
                  </span>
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
                    <span className="font-mono font-semibold text-[#2563EB] tabular-nums">{viewport}</span>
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
                <div className="w-full shrink-0 border-b border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:w-60 lg:border-b-0 lg:border-e">
                  <div className="mb-2 text-[11px] font-semibold text-slate-500">{dict.filesLabel}</div>
                  <div className="space-y-1">
                    {VFS_FILE_LIST.map((filePath) => (
                      <button
                        key={filePath}
                        type="button"
                        onClick={() => setActiveFile(filePath)}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start font-mono text-xs ${
                          activeFile === filePath ? 'bg-[#2563EB]/12 font-bold text-[#1D4ED8]' : 'text-slate-600 hover:bg-white'
                        }`}
                      >
                        <FileCode2 size={13} className="shrink-0" />
                        <span className="truncate">{filePath}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-2 text-xs">
                    <span className="font-mono font-semibold text-[#0F172A]">{activeFile}</span>
                    <span className="font-mono text-[11px] font-semibold text-[#7C3AED] tabular-nums">
                      {dict.compiledIn} {compileResult.compileMs}ms
                    </span>
                  </div>
                  <textarea
                    spellCheck={false}
                    value={vfs[activeFile] || ''}
                    onChange={(e) => handleCodeEdit(activeFile, e.target.value)}
                    className="h-full min-h-[380px] w-full flex-1 resize-none bg-[#F8FAFC] p-4 font-mono text-xs leading-relaxed text-[#0F172A] focus:outline-none"
                  />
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
        queuedCount={queuedPrompts.length}
        isAr={isArUi}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={joinCollabRoomByCode}
        onLeaveRoom={handleLeaveRoom}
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
        onClose={() => setShowGitHubModal(false)}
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
    </section>
  );
};
