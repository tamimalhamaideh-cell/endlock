import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Code2,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  GitBranch,
  Globe,
  Layers,
  Loader2,
  Monitor,
  MousePointerClick,
  Palette,
  Play,
  Redo2,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Undo2,
  Unplug,
  Users,
  X,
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
  applyFollowUpDelta,
  generateNeonSupabaseSql,
  synthesizeAppGraph,
  type AppBlueprintGraph,
  type VisualElementOverride,
} from '@/services/appArchitectBrain';
import {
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
import { StudioLogicGraph } from './StudioLogicGraph';
import { StudioGitHubSyncModal, StudioShareAppModal } from './StudioPublishModals';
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
  | { id: string; kind: 'user'; text: string; lang: StudioLangCode }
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

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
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
  const [viewport, setViewport] = useState<ViewportSize>('1440px');
  const [activeTab, setActiveTab] = useState<StudioTabMode>('preview');
  const [activeFile, setActiveFile] = useState<StudioVfsPath>('src/App.tsx');
  const [promptInput, setPromptInput] = useState<string>('');
  const [activePrompt, setActivePrompt] = useState<string>(
    'Riyadh Specialty Coffee & QR Menu with 15% VAT'
  );
  const [runtimeIframeError, setRuntimeIframeError] = useState<string | null>(null);
  const [exportingZip, setExportingZip] = useState<boolean>(false);
  const [showBlueprintsShelf, setShowBlueprintsShelf] = useState<boolean>(false);

  // OpenRouter 1-Click PKCE (:free) state — zero API key input boxes
  const [openRouterLinked, setOpenRouterLinked] = useState<boolean>(() => isOpenRouterConnected());
  const [openRouterConnecting, setOpenRouterConnecting] = useState<boolean>(false);
  const [openRouterFallbackUrl, setOpenRouterFallbackUrl] = useState<string | null>(null);
  const openRouterFallbackTimerRef = useRef<number | null>(null);
  const [freeModelId, setFreeModelId] = useState<OpenRouterFreeModelId>(() => getSelectedFreeModel());
  const [aiBusy, setAiBusy] = useState<boolean>(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiNoticeTone, setAiNoticeTone] = useState<'success' | 'info' | 'warn'>('info');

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
        prompt: 'Riyadh Specialty Coffee & QR Menu with 15% VAT',
        lang: 'en',
        themeId: 'royal_emerald_gold',
        viewMode: 'customer',
        goldenBlueprintId: 'riyadh_cafe_qr',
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
      label: 'Initial Blueprint: Riyadh Café',
    },
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const [feed, setFeed] = useState<FeedEntry[]>([]);

  const dict = useMemo(() => getStudioDictionary(lang), [lang]);
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);
  const activeTheme = useMemo(() => getExecutiveTheme(themeId), [themeId]);
  const isArUi = lang === 'ar' || lang === 'ur';

  const compileResult = useMemo(
    () => compileVfsToSrcDoc(vfs, lang, themeId),
    [vfs, lang, themeId]
  );

  // Auto-scroll prompt feed cleanly on new build steps / summaries
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [feed]);

  // Receive 1-click "Build This in Endlock Studio" spec handoff from Endlock Chat
  useEffect(() => {
    if (!initialHandoffPrompt || !initialHandoffPrompt.trim()) return;
    setPromptInput(initialHandoffPrompt.trim().slice(0, 1200));
    setAiNoticeTone('info');
    setAiNotice('Loaded spec from Endlock Chat — press Enter or Send to build it live!');
    onConsumeHandoff?.();
  }, [initialHandoffPrompt, onConsumeHandoff]);

  // Sync inspector mode flag into iframe whenever toggled or reloaded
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

  // Complete OpenRouter PKCE callback & load shared URL (#endlock-app=...) on mount
  useEffect(() => {
    let active = true;
    void exchangeOpenRouterCodeFromUrl().then((res) => {
      if (!active) return;
      if (res.connected) {
        setOpenRouterLinked(true);
        setOpenRouterConnecting(false);
        setOpenRouterFallbackUrl(null);
        setAiNoticeTone('success');
        setAiNotice('Connected to OpenRouter (Free AI)');
      } else if (res.error) {
        setOpenRouterConnecting(false);
        setAiNoticeTone('warn');
        setAiNotice(res.error + ' — using <5ms local brain');
      }
    });

    if (typeof window !== 'undefined' && window.location.hash.startsWith('#endlock-app=')) {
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
        lastGoodGraphRef.current = sharedGraph;
        setHasBuiltPreview(true);
        setStandaloneSharedMode(true);
      });
    }

    return () => {
      active = false;
      if (openRouterFallbackTimerRef.current !== null) {
        window.clearTimeout(openRouterFallbackTimerRef.current);
        openRouterFallbackTimerRef.current = null;
      }
    };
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

  // Updates an animated build steps card in place
  const updateStepsEntry = useCallback(
    (entryId: string, updater: (prev: Extract<FeedEntry, { kind: 'steps' }>) => Extract<FeedEntry, { kind: 'steps' }>) => {
      setFeed((prev) =>
        prev.map((item) => (item.id === entryId && item.kind === 'steps' ? updater(item) : item))
      );
    },
    []
  );

  const runAnimatedBuild = useCallback(
    async (params: {
      userText: string;
      mode: 'full' | 'followup';
      goldenId?: string;
      allowOpenRouter?: boolean;
    }) => {
      if (aiBusy) return;
      const cleanText = params.userText.trim();
      if (!cleanText && !params.goldenId) return;

      setAiBusy(true);
      setAiNotice(null);
      setInspectedEl(null);

      const stamp = Date.now().toString(36);
      const userEntryId = `u-${stamp}`;
      const stepsEntryId = `s-${stamp}`;
      const summaryEntryId = `sum-${stamp}`;
      const initialSteps = createBuildSteps(isArUi, params.mode);

      setFeed((prev) => [
        ...prev,
        { id: userEntryId, kind: 'user', text: cleanText || 'Golden Blueprint', lang },
        {
          id: stepsEntryId,
          kind: 'steps',
          isRunning: true,
          collapsed: false,
          steps: initialSteps.map((s, i) => (i === 0 ? { ...s, status: 'running' } : s)),
        },
      ]);

      try {
        let engineLabel = '12-Layer Local Brain';
        let nextGraph: AppBlueprintGraph;
        let summaryTag: string | undefined;

        if (params.goldenId) {
          await sleepMs(100);
          nextGraph = synthesizeAppGraph({
            prompt: cleanText,
            lang,
            themeId,
            viewMode,
            goldenBlueprintId: params.goldenId,
          });
          summaryTag = isArUi ? nextGraph.brandAr : nextGraph.brandEn;
        } else {
          let remoteDelta = null;
          if (params.allowOpenRouter && openRouterLinked) {
            const aiRes = await enhanceDeltaWithOpenRouterFree({
              prompt: cleanText,
              currentGraph: graph,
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
            await sleepMs(90);
          }

          if (params.mode === 'full') {
            nextGraph = synthesizeAppGraph({
              prompt: cleanText,
              lang,
              themeId,
              viewMode,
            });
            summaryTag = nextGraph.blueprintId;
          } else {
            const res = applyFollowUpDelta(graph, cleanText, remoteDelta || undefined);
            nextGraph = res.nextGraph;
            summaryTag = res.summaryTag;
          }
        }

        // Step 1 -> Done, Step 2 -> Running
        updateStepsEntry(stepsEntryId, (entry) => ({
          ...entry,
          steps: entry.steps.map((s, i) =>
            i === 0 ? { ...s, status: 'done' } : i === 1 ? { ...s, status: 'running' } : s
          ),
        }));
        await sleepMs(95);

        // Step 2 -> Done, Step 3 -> Running
        updateStepsEntry(stepsEntryId, (entry) => ({
          ...entry,
          steps: entry.steps.map((s, i) =>
            i <= 1 ? { ...s, status: 'done' } : i === 2 ? { ...s, status: 'running' } : s
          ),
        }));
        await sleepMs(95);

        // Step 3 -> Done, Step 4 -> Running
        updateStepsEntry(stepsEntryId, (entry) => ({
          ...entry,
          steps: entry.steps.map((s, i) =>
            i <= 2 ? { ...s, status: 'done' } : i === 3 ? { ...s, status: 'running' } : s
          ),
        }));
        await sleepMs(85);

        // Step 4 -> Done, Step 5 -> Running (Compile Live React Preview)
        updateStepsEntry(stepsEntryId, (entry) => ({
          ...entry,
          steps: entry.steps.map((s, i) =>
            i <= 3 ? { ...s, status: 'done' } : i === 4 ? { ...s, status: 'running' } : s
          ),
        }));

        const { compileMs } = commitGraphAndVfs(nextGraph, {
          snapshotLabel: summaryTag || cleanText,
        });
        setHasBuiltPreview(true);
        await sleepMs(85);

        // All 5 steps done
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
          summaryTag,
        });

        setFeed((prev) => [...prev, { id: summaryEntryId, kind: 'summary', summary }]);
        setActiveTab('preview');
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
      }
    },
    [aiBusy, isArUi, lang, themeId, viewMode, openRouterLinked, graph, freeModelId, commitGraphAndVfs, updateStepsEntry]
  );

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
    if (!cleaned || aiBusy) return;
    setPromptInput('');
    void runAnimatedBuild({
      userText: cleaned,
      mode: hasBuiltPreview ? 'followup' : 'full',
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
    viewport === '375px' ? 'w-[375px]' : viewport === '768px' ? 'w-[768px]' : 'w-full';

  // Standalone full-screen player when opened via a #endlock-app=... shared URL
  if (standaloneSharedMode) {
    return (
      <section dir={layout.dir} className="fixed inset-0 z-[95] flex flex-col bg-[#F8FAFC] text-[#0F172A]">
        <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]" />
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 text-xs shadow-[0_1px_6px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2 font-bold text-[#0F172A]">
            <Sparkles size={14} className="text-[#2563EB]" />
            <span>{isArUi ? graph.brandAr : graph.brandEn}</span>
            <span className="text-slate-500">· Shared Live Preview</span>
          </div>
          <button
            type="button"
            onClick={() => setStandaloneSharedMode(false)}
            className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(37,99,235,0.28)] transition hover:brightness-105"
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
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 px-4 py-2.5 shadow-[0_1px_8px_rgba(15,23,42,0.03)] backdrop-blur-xl">
        {/* Brand Identity */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-[0_4px_14px_rgba(37,99,235,0.3)]">
            <Sparkles size={16} />
          </div>
          <div className="flex items-center gap-2 text-start">
            <h1 className="whitespace-nowrap text-sm font-bold tracking-tight text-[#0F172A]">
              {dict.studioTitle}
            </h1>
            <span className="hidden text-xs text-slate-500 sm:inline">
              · {isArUi ? graph.brandAr : graph.brandEn}
            </span>
          </div>
        </div>

        {/* Right Controls: Connect AI, Language, Theme, Undo/Redo, GitHub Sync, Share, Export ZIP */}
        <div className="flex flex-wrap items-center gap-2">
          {openRouterLinked ? (
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span className="whitespace-nowrap font-semibold">Connected to OpenRouter (Free AI)</span>
              <span className="text-emerald-300">·</span>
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
                className="ms-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-300/70 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A] transition hover:border-rose-300 hover:text-rose-600"
              >
                <Unplug size={11} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="inline-flex flex-wrap items-center gap-1.5">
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
                    setAiNotice('Preview frame blocked redirect — click "Open Sign-In Tab" to sign in with OpenRouter.');
                  } else {
                    openRouterFallbackTimerRef.current = window.setTimeout(() => {
                      setOpenRouterConnecting(false);
                      setOpenRouterFallbackUrl(res.authUrl);
                    }, 1200);
                  }
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#2563EB]/30 bg-gradient-to-r from-[#2563EB]/8 to-[#7C3AED]/8 px-3 py-1.5 text-xs font-semibold text-[#2563EB] transition hover:border-[#7C3AED]/50 hover:from-[#2563EB]/14 hover:to-[#7C3AED]/14 disabled:opacity-60"
              >
                {openRouterConnecting ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Sparkles size={12} />
                )}
                <span>{openRouterConnecting ? 'Opening OpenRouter…' : 'Sign in with OpenRouter'}</span>
              </button>
              {openRouterFallbackUrl && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const opened = openOpenRouterAuthInNewTab(openRouterFallbackUrl);
                      if (!opened) {
                        setAiNoticeTone('warn');
                        setAiNotice('Please allow pop-ups or new tabs to complete OpenRouter sign-in.');
                      }
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1.5 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.22)] transition hover:brightness-110"
                  >
                    <ExternalLink size={12} />
                    <span>Open Sign-In Tab</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss sign-in link"
                    onClick={() => setOpenRouterFallbackUrl(null)}
                    className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A]"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>
          )}

          <label className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs transition hover:border-[#2563EB]/40">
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
                    {m.nativeName} ({code.toUpperCase()} · {m.dir.toUpperCase()})
                  </option>
                );
              })}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs transition hover:border-[#7C3AED]/40">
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

          <div className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            <button
              type="button"
              onClick={() => handleJumpToHistory(historyIndex - 1)}
              disabled={historyIndex <= 0}
              title={dict.undo}
              className="inline-flex items-center rounded-full px-2 py-1 text-xs text-slate-600 transition hover:bg-white hover:text-[#2563EB] disabled:opacity-35"
            >
              <Undo2 size={13} />
            </button>
            <button
              type="button"
              onClick={() => handleJumpToHistory(historyIndex + 1)}
              disabled={historyIndex >= history.length - 1}
              title={dict.redo}
              className="inline-flex items-center rounded-full px-2 py-1 text-xs text-slate-600 transition hover:bg-white hover:text-[#2563EB] disabled:opacity-35"
            >
              <Redo2 size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGitHubModal(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#0F172A] transition hover:border-[#2563EB]/50 hover:text-[#2563EB]"
          >
            <GitBranch size={12} />
            <span>GitHub Sync</span>
          </button>

          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#7C3AED]/30 bg-[#7C3AED]/8 px-3 py-1.5 text-xs font-semibold text-[#6D28D9] transition hover:border-[#7C3AED]/60 hover:bg-[#7C3AED]/14"
          >
            <Share2 size={12} />
            <span>Share App</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportZip()}
            disabled={exportingZip}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(37,99,235,0.28)] transition hover:brightness-105 disabled:opacity-60"
          >
            <Download size={12} />
            <span>{dict.exportZip}</span>
          </button>
        </div>
      </header>

      {/* Split-Screen IDE Workspace: ~35% Prompt Side / ~65% Live App Stage */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* START / PROMPT SIDE (~35% width) */}
        <aside className="relative flex w-full shrink-0 flex-col border-b border-[#E2E8F0] bg-[#FFFFFF] lg:w-[35%] lg:min-w-[340px] lg:max-w-[520px] lg:border-b-0 lg:border-e">
          {/* Subtle geometric gradient glow inside top corner of prompt rail */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 end-0 h-44 w-44 rounded-full bg-gradient-to-br from-[#2563EB]/8 to-[#7C3AED]/10 blur-3xl"
          />

          {/* Collapsible 10 Golden Reference Builds Shelf */}
          <div className="relative z-10 border-b border-[#E2E8F0] px-4 py-2.5">
            <button
              type="button"
              onClick={() => setShowBlueprintsShelf((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-[#0F172A] transition hover:text-[#2563EB]"
            >
              <span className="flex items-center gap-2">
                <Layers size={13} className="text-[#7C3AED]" />
                <span>{isArUi ? '10 قوالب مرجعية ذهبية' : '10 Golden Reference Builds'}</span>
              </span>
              {showBlueprintsShelf ? (
                <ChevronDown size={14} className="text-slate-400" />
              ) : (
                <ChevronRight size={14} className="text-slate-400" />
              )}
            </button>

            {showBlueprintsShelf && (
              <div className="mt-2.5 grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto pe-1">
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
                        });
                      }}
                      className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-start text-[11px] font-medium transition disabled:opacity-50 ${
                        isSelected
                          ? 'border-[#2563EB]/45 bg-gradient-to-r from-[#2563EB]/10 to-[#7C3AED]/10 text-[#1D4ED8]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:border-[#2563EB]/40 hover:bg-white hover:text-[#0F172A]'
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

          {/* Conversational AI Build Feed */}
          <div className="relative z-10 flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC]/55 p-4">
            {feed.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-4 py-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB]/12 to-[#7C3AED]/15 text-[#2563EB] shadow-[0_6px_20px_rgba(37,99,235,0.12)]">
                  <Sparkles size={20} />
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-bold text-[#0F172A]">{dict.emptyPreviewTitle}</div>
                  <p className="max-w-xs text-xs leading-relaxed text-slate-500">
                    {dict.emptyPreviewSubtitle}
                  </p>
                </div>
              </div>
            )}
            {feed.map((entry) => {
              if (entry.kind === 'user') {
                return (
                  <div key={entry.id} className="flex justify-end">
                    <div className="max-w-[90%] rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-2.5 text-start text-xs font-medium leading-relaxed text-white shadow-[0_6px_18px_rgba(37,99,235,0.22)]">
                      {entry.text}
                    </div>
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
                    void runAnimatedBuild({
                      userText: followUpPrompt,
                      mode: 'followup',
                      allowOpenRouter: true,
                    });
                  }}
                />
              );
            })}
            <div ref={feedEndRef} />
          </div>

          {/* Rollback / AI Notice */}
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
              <div className={`relative z-10 mx-4 mb-2 flex items-start gap-2 rounded-xl border p-2.5 text-start text-[11px] ${toneClass}`}>
                {effectiveTone === 'success' ? (
                  <ShieldCheck size={13} className="mt-0.5 shrink-0 text-emerald-600" />
                ) : effectiveTone === 'info' ? (
                  <Sparkles size={13} className="mt-0.5 shrink-0 text-[#2563EB]" />
                ) : (
                  <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-600" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{aiNotice || dict.selfHealedNotice}</div>
                  {(compileResult.errorMessage || runtimeIframeError) && (
                    <div className="mt-0.5 truncate text-[10px] text-amber-700">
                      {compileResult.errorMessage || runtimeIframeError}
                    </div>
                  )}
                </div>
                {hasRuntimeError ? (
                  <button
                    type="button"
                    onClick={() => commitGraphAndVfs(lastGoodGraphRef.current)}
                    className="shrink-0 rounded-full bg-amber-200/70 p-1 text-amber-900 hover:bg-amber-200"
                  >
                    <RotateCcw size={11} />
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="Dismiss notice"
                    onClick={() => setAiNotice(null)}
                    className="shrink-0 rounded-full p-1 opacity-70 hover:bg-black/5 hover:opacity-100"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            );
          })()}

          {/* Sleek Prompt Composer with Blue-Purple Glowing Border */}
          <form onSubmit={handleSubmitPrompt} className="relative z-10 border-t border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
            <div className="rounded-2xl bg-gradient-to-br from-[#2563EB]/30 via-[#6366F1]/20 to-[#7C3AED]/30 p-[1px] transition focus-within:from-[#2563EB] focus-within:via-[#4F46E5] focus-within:to-[#7C3AED] focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.12),0_10px_28px_rgba(124,58,237,0.14)]">
              <div className="rounded-[15px] bg-[#FFFFFF] p-2">
                <textarea
                  rows={2}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (promptInput.trim() && !aiBusy) {
                        handleSubmitPrompt(e as unknown as React.FormEvent);
                      }
                    }
                  }}
                  placeholder={dict.promptPlaceholder}
                  className="w-full resize-none bg-transparent px-1.5 py-1 text-start text-xs text-[#0F172A] placeholder:text-slate-400 focus:outline-none"
                />
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[10px] text-slate-500 tabular-nums">
                    {activePrompt ? `${graph.currency} · ${graph.views.enabled.length} views · ${compileResult.compileMs}ms` : ''}
                  </span>
                  <button
                    type="submit"
                    disabled={aiBusy || !promptInput.trim()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(37,99,235,0.28)] transition hover:brightness-105 disabled:opacity-40 disabled:shadow-none"
                  >
                    {aiBusy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                    <span>{dict.buildBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        </aside>

        {/* LIVE APP STAGE (~65% width) */}
        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F8FAFC] lg:w-[65%]">
          {/* Subtle Geometric Blue-Purple Background Shapes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 start-16 h-72 w-72 rounded-full bg-gradient-to-br from-[#2563EB]/10 via-[#6366F1]/8 to-transparent blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 end-10 h-80 w-80 rounded-full bg-gradient-to-tl from-[#7C3AED]/10 via-[#2563EB]/6 to-transparent blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute end-10 top-20 h-28 w-28 rotate-12 rounded-3xl border border-[#7C3AED]/15 bg-gradient-to-br from-[#2563EB]/[0.04] to-[#7C3AED]/[0.06]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-14 start-10 h-20 w-20 -rotate-12 rounded-2xl border border-[#2563EB]/15 bg-gradient-to-tr from-[#2563EB]/[0.04] to-[#7C3AED]/[0.05]"
          />

          {/* Dedicated Stage Toolbar: Tabs | Dual Role Switch | Viewport | Click-to-Edit */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#FFFFFF]/90 px-4 py-2 backdrop-blur-md">
            {/* Preview / Code / Logic Graph Tabs */}
            <div className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F1F5F9] p-0.5">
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
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-[0_3px_10px_rgba(37,99,235,0.26)]'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    <tab.Icon size={12} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Dual Role Switch (Customer / Owner) */}
            <div className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F1F5F9] p-0.5">
              <button
                type="button"
                onClick={() => handleViewModeToggle('customer')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                  viewMode === 'customer'
                    ? 'bg-[#FFFFFF] text-[#2563EB] shadow-[0_1px_4px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <Users size={12} />
                <span>{dict.customerView}</span>
              </button>
              <button
                type="button"
                onClick={() => handleViewModeToggle('owner')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                  viewMode === 'owner'
                    ? 'bg-[#FFFFFF] text-[#7C3AED] shadow-[0_1px_4px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <ShieldCheck size={12} />
                <span>{dict.ownerAdminView}</span>
              </button>
            </div>

            {/* Viewport Switcher + Inspect Toggle */}
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F1F5F9] p-0.5">
                {(
                  [
                    { id: '1440px', label: dict.viewportDesktop, Icon: Monitor },
                    { id: '768px', label: dict.viewportTablet, Icon: Tablet },
                    { id: '375px', label: dict.viewportMobile, Icon: Smartphone },
                  ] as const
                ).map((vp) => (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    title={vp.label}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium tabular-nums transition ${
                      viewport === vp.id
                        ? 'bg-[#FFFFFF] text-[#2563EB] shadow-[0_1px_4px_rgba(15,23,42,0.08)]'
                        : 'text-slate-500 hover:text-[#0F172A]'
                    }`}
                  >
                    <vp.Icon size={12} />
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={!hasBuiltPreview}
                onClick={() => {
                  const next = !inspectorActive;
                  setInspectorActive(next);
                  setActiveTab('preview');
                  if (!next) setInspectedEl(null);
                }}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  inspectorActive
                    ? 'border-[#2563EB]/50 bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-[0_4px_12px_rgba(37,99,235,0.25)]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:border-[#2563EB]/45 hover:text-[#2563EB]'
                }`}
              >
                <MousePointerClick size={12} />
                <span>{isArUi ? 'تعديل مباشر' : 'Inspect'}</span>
              </button>
            </div>
          </div>

          {/* Stage Viewport Content */}
          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden p-4">
            {activeTab === 'preview' && (
              <div className="relative flex min-h-0 flex-1 flex-col items-center overflow-auto">
                {inspectorActive && (
                  <div className="mb-2.5 flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#2563EB]/30 bg-gradient-to-r from-[#2563EB]/[0.06] to-[#7C3AED]/[0.06] px-4 py-2 text-xs text-[#0F172A]">
                    <div className="flex items-center gap-2 font-medium">
                      <MousePointerClick size={13} className="text-[#2563EB]" />
                      <span>
                        {isArUi
                          ? 'انقر أي عنوان أو بطاقة أو زر داخل المعاينة للتعديل الفوري'
                          : 'Click any heading, card, KPI, or button to edit inline (< 50ms)'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {hiddenElementsCount > 0 && (
                        <button
                          type="button"
                          onClick={handleRestoreAllHidden}
                          className="rounded-full bg-[#2563EB]/12 px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#2563EB]/20"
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
                        className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}

                <div
                  className={`relative flex min-h-[540px] flex-1 flex-col overflow-hidden rounded-2xl border bg-[#FFFFFF] transition-all duration-200 ${
                    aiBusy && hasBuiltPreview
                      ? 'border-[#2563EB]/45 shadow-[0_0_0_3px_rgba(37,99,235,0.10),0_18px_50px_rgba(124,58,237,0.10)]'
                      : 'border-[#E2E8F0] shadow-[0_18px_50px_rgba(15,23,42,0.08)]'
                  } ${viewportWidthClass}`}
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-[11px] text-slate-500">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                      <span className="ms-2 font-mono text-[11px] text-slate-600">
                        {hasBuiltPreview
                          ? `${graph.blueprintId} · ${graph.currency} · ${lang}/${viewMode}`
                          : dict.studioTitle}
                      </span>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-[#2563EB]">{viewport}</span>
                  </div>

                  {/* Floating "Updating preview..." badge pill (never closes or blanks live preview) */}
                  {aiBusy && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="pointer-events-none absolute start-1/2 top-14 z-30 -translate-x-1/2 rtl:translate-x-1/2"
                    >
                      <div className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] p-[1px] shadow-[0_10px_28px_rgba(37,99,235,0.28)]">
                        <div className="inline-flex items-center gap-2 rounded-full bg-[#FFFFFF]/95 px-4 py-1.5 text-xs font-semibold text-[#0F172A] backdrop-blur-md">
                          <Loader2 size={13} className="animate-spin text-[#2563EB]" />
                          <span>{dict.updatingPreview}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {!hasBuiltPreview ? (
                    <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#F8FAFC] to-[#FFFFFF] p-8 text-center">
                      {/* Soft glowing blue-purple geometric halo */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute h-64 w-64 rounded-full bg-gradient-to-br from-[#2563EB]/14 via-[#4F46E5]/10 to-[#7C3AED]/14 blur-3xl"
                      />
                      <div className="relative z-10 flex max-w-lg flex-col items-center">
                        <div className="mb-5 rounded-3xl bg-gradient-to-br from-[#2563EB]/30 via-[#4F46E5]/20 to-[#7C3AED]/30 p-[1px] shadow-[0_12px_36px_rgba(37,99,235,0.20)]">
                          <div className="flex h-16 w-16 items-center justify-center rounded-[23px] bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white">
                            <Sparkles size={28} />
                          </div>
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
                                  allowOpenRouter: true,
                                });
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#0F172A] shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition hover:border-[#2563EB]/50 hover:bg-gradient-to-r hover:from-[#2563EB]/8 hover:to-[#7C3AED]/10 hover:text-[#2563EB] disabled:opacity-50"
                            >
                              <Play size={11} className="text-[#7C3AED]" />
                              <span>{chip.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <iframe
                      ref={iframeRef}
                      onLoad={() => syncInspectorToIframe(inspectorActive, graph.visualOverrides || {})}
                      title="Endlock Studio Live Preview"
                      sandbox="allow-scripts allow-forms allow-modals"
                      srcDoc={compileResult.srcDoc}
                      className={`h-full min-h-[500px] w-full flex-1 border-0 bg-white transition-opacity duration-200 ${
                        aiBusy ? 'opacity-90' : 'opacity-100'
                      }`}
                    />
                  )}

                  {/* Inline Floating Click-to-Edit Popover */}
                  {inspectorActive && inspectedEl && (
                    <div className="absolute end-4 top-14 z-30 w-80 rounded-2xl bg-gradient-to-br from-[#2563EB]/40 via-[#4F46E5]/25 to-[#7C3AED]/40 p-[1px] shadow-[0_20px_50px_rgba(15,23,42,0.16)]">
                      <div className="rounded-[15px] bg-[#FFFFFF]/98 p-4 text-start text-xs text-[#0F172A] backdrop-blur-xl">
                        <div className="mb-3 flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                          <div className="font-mono text-[11px] font-bold text-[#2563EB]">
                            &lt;{inspectedEl.tag}&gt; · {inspectedEl.id}
                          </div>
                          <button
                            type="button"
                            onClick={() => setInspectedEl(null)}
                            aria-label="Close Inspector"
                            className="rounded-full p-1 text-slate-400 hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                          >
                            <X size={13} />
                          </button>
                        </div>

                        {inspectedEl.isEditableText && (
                          <div className="mb-3 space-y-1.5">
                            <label htmlFor="inspector-text-input" className="block text-[11px] font-semibold text-slate-700">
                              Element Text
                            </label>
                            <div className="flex gap-1.5">
                              <input
                                id="inspector-text-input"
                                type="text"
                                value={draftInspectText}
                                onChange={(e) => setDraftInspectText(e.target.value)}
                                className="flex-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  applyVisualOverridePatch(
                                    inspectedEl.id,
                                    { text: draftInspectText },
                                    `Edited text: ${inspectedEl.id}`
                                  )
                                }
                                className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:brightness-105"
                              >
                                Apply
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="mb-3 space-y-1.5">
                          <div className="text-[11px] font-semibold text-slate-700">
                            WCAG AA Color Swatches (Contrast Locked)
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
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
                                      `Color ${sw.label} on ${inspectedEl.id}`
                                    )
                                  }
                                  style={{ backgroundColor: sw.hex, color: fg }}
                                  className="rounded-lg border border-black/10 px-1.5 py-1.5 text-center text-[10px] font-bold transition hover:scale-105"
                                  title={`${sw.label} (${ratio}:1 AA)`}
                                >
                                  {ratio}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                          <button
                            type="button"
                            onClick={() => {
                              const nextHidden = !Boolean(graph.visualOverrides?.[inspectedEl.id]?.hidden);
                              applyVisualOverridePatch(
                                inspectedEl.id,
                                { hidden: nextHidden },
                                `${nextHidden ? 'Hidden' : 'Shown'}: ${inspectedEl.id}`
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-semibold text-[#0F172A] hover:border-[#2563EB]/40"
                          >
                            <EyeOff size={12} />
                            <span>{graph.visualOverrides?.[inspectedEl.id]?.hidden ? 'Show' : 'Hide'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleResetElementOverride(inspectedEl.id)}
                            className="rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'code' && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_12px_36px_rgba(15,23,42,0.06)] lg:flex-row">
                <div className="w-full shrink-0 border-b border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:w-64 lg:border-b-0 lg:border-e">
                  <div className="mb-2 text-[11px] font-semibold text-slate-500">
                    {dict.filesLabel}
                  </div>
                  <div className="space-y-1">
                    {VFS_FILE_LIST.map((filePath) => (
                      <button
                        key={filePath}
                        type="button"
                        onClick={() => setActiveFile(filePath)}
                        className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start font-mono text-xs transition ${
                          activeFile === filePath
                            ? 'bg-gradient-to-r from-[#2563EB]/12 to-[#7C3AED]/12 font-bold text-[#1D4ED8]'
                            : 'text-slate-600 hover:bg-white hover:text-[#0F172A]'
                        }`}
                      >
                        <FileCode2 size={13} className="shrink-0" />
                        <span className="truncate">{filePath}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2.5 text-xs">
                    <span className="font-mono font-semibold text-[#0F172A]">{activeFile}</span>
                    <span className="font-mono text-[11px] font-semibold text-[#7C3AED] tabular-nums">
                      {dict.compiledIn} {compileResult.compileMs}ms
                    </span>
                  </div>
                  <textarea
                    spellCheck={false}
                    value={vfs[activeFile] || ''}
                    onChange={(e) => handleCodeEdit(activeFile, e.target.value)}
                    className="h-full min-h-[420px] w-full flex-1 resize-none bg-[#F8FAFC] p-4 font-mono text-xs leading-relaxed text-[#0F172A] focus:outline-none"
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

      {/* GitHub Sync Modal (Cloudflare Pages Ready) */}
      <StudioGitHubSyncModal
        open={showGitHubModal}
        onClose={() => setShowGitHubModal(false)}
        graph={graph}
        vfs={vfs}
        accentColor="#2563EB"
        onAccentText="#FFFFFF"
      />

      {/* Share App URL & WhatsApp Modal */}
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
