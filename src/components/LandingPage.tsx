import { useState, useRef, useEffect } from 'react';
import {
  ArrowRight,
  Sparkles,
  Plus,
  Upload,
  FolderOpen,
  Clock,
  Pencil,
  Trash2,
  Check,
  X,
  Gamepad2,
  Smartphone,
  Infinity as InfinityIcon,
  Mic,
  MicOff,
  FileCode2,
  Tv,
  Layers,
  MessageSquarePlus,
  Lock,
  Settings,
  Zap,
  Play,
  Paperclip,
  Box,
  Music,
} from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { TOUR_TRANSLATIONS } from '@/i18n/tourTranslations';
import { isGameBuildPrompt, type FrontierModelId } from '@/services/aiService';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { PROMPT_ATTACHMENT_ACCEPT, readPromptFiles } from '@/utils/promptMedia';
import { ChannelView } from '@/components/ChannelView';
import { PlayArcadeView } from '@/components/PlayArcadeView';
import { BannerAdSlot } from '@/components/AdRewardModal';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { ShareDropdown } from '@/components/ShareDropdown';
import { getFeedbackUiLabels } from '@/components/FeedbackModal';
import { LiveCreditsStatusBar } from '@/components/LiveCreditsStatusBar';
import { enhanceUserPrompt } from '@/utils/promptEnhancer';
import { buildShowcaseInstantGameHtml } from '@/services/unstoppableEngine';
import { bundleAppFiles, buildInstantShellHtml, buildFallbackBlueprint, buildStoreTemplate, buildFallbackViewsJs } from '@/services/appEngine';
import { FEATURED_ARCADE_SAMPLES } from '@/data/arcadeSamples';
import {
  WELCOME_BUILD_CREDITS,
  calculatePromptCost,
  formatCredits,
} from '@/utils/buildCredits';
import type { ChannelAnalyticsTotals } from '@/hooks/useCreatorChannel';
import type {
  ChannelProfile,
  CreationType,
  ProjectVote,
  PromptAttachment,
  PublishedProject,
  SavedProject,
} from '@/types';

interface LandingPageProps {
  onBuild: (prompt: string, attachments?: PromptAttachment[]) => void;
  onNewProject: () => void;
  onImportHtml: (title: string, htmlCode: string) => void;
  projects: SavedProject[];
  onLoadProject: (project: SavedProject) => void;
  onRenameProject: (id: string, title: string) => void;
  onDeleteProject: (id: string) => void;
  channelProfile: ChannelProfile;
  publishedProjects: PublishedProject[];
  projectVotes: Record<string, ProjectVote>;
  commentLikes?: Record<string, boolean>;
  channelAnalytics: ChannelAnalyticsTotals;
  onUpdateChannelProfile: (updates: Partial<ChannelProfile>) => void;
  onPlayPublishedProject: (projectId: string) => void;
  onRatePublishedProject: (projectId: string, vote: ProjectVote) => void;
  onSharePublishedProject: (projectId: string) => void;
  onAddPublishedComment: (projectId: string, text: string, author?: string) => void;
  onToggleCommentLike?: (projectId: string, commentId: string, replyId?: string) => void;
  onAddPublishedCommentReply?: (
    projectId: string,
    commentId: string,
    text: string,
    author?: string
  ) => void;
  onEditPublishedComment?: (
    projectId: string,
    commentId: string,
    text: string,
    replyId?: string
  ) => void;
  onDeletePublishedComment?: (
    projectId: string,
    commentId: string,
    replyId?: string
  ) => void;
  onUpdatePublishedProject?: (
    projectId: string,
    updates: { title?: string; desc?: string; coverImage?: string | null }
  ) => void;
  onDeletePublishedProject: (projectId: string) => void;
  onQuickPublishSaved: (input: {
    title: string;
    creator?: string;
    desc: string;
    code: string;
    creationType: CreationType;
    coverImage?: string;
  }) => void;
  onOpenSettings?: () => void;
  byokProviderLabel?: string | null;
  buildCredits?: number;
  onOpenRewardModal?: () => void;
  onOpenFeedback?: () => void;
  onOpenOwnerInbox?: () => void;
  onOpenGitHub?: () => void;
  onOpenSecrets?: () => void;
  secretsCount?: number;
  onReplayTour?: () => void;
  onOpenInfoSafety?: () => void;
  onLaunchDemo?: () => void;
  onLaunchFullScreenPlayer?: (project: PublishedProject) => void;
  selectedModel?: FrontierModelId;
  onModelChange?: (model: FrontierModelId) => void;
}

type HomeTab = 'new' | 'projects' | 'channel' | 'play';

function formatLastEdited(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatExactDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function extractHtmlTitle(html: string, fallbackName: string): string {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const extracted = match?.[1]?.trim();
  if (extracted) return extracted.slice(0, 60);
  return fallbackName.replace(/\.(html|htm)$/i, '').trim() || 'Imported Project';
}

export function LandingPage({
  onBuild,
  onNewProject,
  onImportHtml,
  projects,
  onLoadProject,
  onRenameProject,
  onDeleteProject,
  channelProfile,
  publishedProjects,
  projectVotes,
  commentLikes,
  channelAnalytics,
  onUpdateChannelProfile,
  onPlayPublishedProject,
  onRatePublishedProject,
  onSharePublishedProject,
  onAddPublishedComment,
  onToggleCommentLike,
  onAddPublishedCommentReply,
  onEditPublishedComment,
  onDeletePublishedComment,
  onUpdatePublishedProject,
  onDeletePublishedProject,
  onQuickPublishSaved,
  onOpenSettings,
  byokProviderLabel,
  buildCredits = WELCOME_BUILD_CREDITS,
  onOpenRewardModal,
  onOpenFeedback,
  onOpenOwnerInbox,
  onOpenGitHub,
  onOpenSecrets,
  secretsCount = 0,
  onReplayTour,
  onOpenInfoSafety,
  onLaunchDemo,
  onLaunchFullScreenPlayer,
  selectedModel = 'titan-core-instant',
  onModelChange,
}: LandingPageProps) {
  const [activeTab, setActiveTab] = useState<HomeTab>('new');
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<PromptAttachment[]>([]);
  const [attachError, setAttachError] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [importError, setImportError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [launchingShowcaseId, setLaunchingShowcaseId] = useState<string | null>(null);
  const [kvCommunityBuilds, setKvCommunityBuilds] = useState<PublishedProject[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const w = window as unknown as {
          puter?: { kv?: { get?: (k: string) => Promise<string | null> } };
        };
        if (w.puter?.kv && typeof w.puter.kv.get === 'function') {
          const raw = await w.puter.kv.get('endlock_discover_showcase_v1').catch(() => null);
          if (active && typeof raw === 'string' && raw.trim()) {
            const parsed = JSON.parse(raw) as PublishedProject[];
            if (Array.isArray(parsed)) setKvCommunityBuilds(parsed.slice(0, 6));
          }
        }
      } catch {
        // ignore Puter KV offline state
      }
    })();
    return () => { active = false; };
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const promptTextareaRef = useRef<HTMLTextAreaElement>(null);
  const { t, language } = useLanguage();

  const {
    isRecording,
    activeVoiceOption,
    voiceOptions,
    isRtlVoice,
    interimText,
    voiceError,
    toggleRecording,
    setVoiceLanguage,
    stopRecording,
  } = useVoiceInput({
    language,
    onTranscript: (spoken) => {
      setPrompt(prev => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
    },
  });

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const sortedProjects = [...projects].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const content = await file.text();
      if (!content.trim() || !content.includes('<')) {
        setImportError('Please select a valid .html game or app file.');
        return;
      }
      const title = extractHtmlTitle(content, file.name);
      onImportHtml(title, content);
    } catch {
      setImportError('Could not read the selected .html file.');
    }
  };

  const addAttachmentFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setAttachError('');
    const { attachments: parsed, error } = await readPromptFiles(files);
    if (error) setAttachError(error);
    if (parsed.length > 0) {
      setAttachments(prev => [...prev, ...parsed].slice(0, 8));
    }
  };

  const handleAttachChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await addAttachmentFiles(files);
    e.target.value = '';
  };

  const handleDropFiles = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFiles(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      await addAttachmentFiles(e.dataTransfer.files);
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  const canSubmit = Boolean(prompt.trim() || attachments.length > 0);
  const promptCost = calculatePromptCost(prompt, {
    mode: 'build',
    hasByokKey: Boolean(byokProviderLabel),
    hasAttachments: attachments.length > 0,
  });

  const handleSubmitBuild = () => {
    if (!canSubmit) return;
    if (isRecording) stopRecording();
    const finalPrompt =
      prompt.trim() || 'Build a complete app or game inspired by the attached reference file(s)';
    onBuild(finalPrompt, attachments.length > 0 ? attachments : undefined);
  };

  const handleStartRename = (project: SavedProject) => {
    setConfirmDeleteId(null);
    setEditingId(project.id);
    setEditTitle(project.title);
  };

  const handleConfirmRename = () => {
    if (editingId && editTitle.trim()) {
      onRenameProject(editingId, editTitle.trim());
    }
    setEditingId(null);
    setEditTitle('');
  };

  return (
    <div className="flex min-h-screen w-screen flex-col bg-[#F8FAFC] text-slate-900 md:h-screen md:flex-row md:overflow-hidden">
      {/* Left Navigation Sidebar */}
      <aside className="flex shrink-0 flex-col border-b border-slate-200/90 bg-white/95 backdrop-blur-md md:h-screen md:w-72 md:border-b-0 md:border-r">
        {/* Studio Brand + Free Badge */}
        <div className="border-b border-slate-200/80 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 shadow-md shadow-indigo-500/25">
              <Sparkles size={19} className="text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                Endlock <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">AI</span>
              </h1>
              <p className="text-[11px] font-medium text-slate-500">{t.landing.studioTagline}</p>
            </div>
            <LanguageSwitcher variant="header" className="ms-auto md:hidden" />
          </div>

          <div className="mt-3.5">
            {byokProviderLabel ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-600 px-3 py-1 text-[11px] font-bold text-white shadow-sm shadow-indigo-500/15">
                <InfinityIcon size={12} />
                {t.credits.byokFreeUnlimited}
              </span>
            ) : (
              <button
                type="button"
                onClick={onOpenRewardModal}
                title={t.credits.getMoreTitle.replace('{amount}', '3.0')}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-600 px-3 py-1 text-[11px] font-bold tabular-nums text-white shadow-sm shadow-indigo-500/15 transition-all hover:brightness-105"
              >
                <Sparkles size={12} />
                {formatCredits(buildCredits)} {t.credits.freeBuildsLabel}
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex gap-2 p-3 md:flex-1 md:flex-col md:gap-1.5 md:p-4" aria-label="Homepage sections">
          <button
            onClick={() => setActiveTab('new')}
            className={`flex flex-1 items-center gap-2.5 rounded-xl px-3.5 py-3 text-left text-xs font-semibold transition-all duration-200 md:flex-none ${
              activeTab === 'new'
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${activeTab === 'new' ? 'bg-white/20' : 'bg-indigo-50'}`}>
              <Plus size={14} className={activeTab === 'new' ? 'text-white' : 'text-indigo-600'} />
            </span>
            <span className="flex-1">{t.sidebar.tabNewProject}</span>
          </button>

          <button
            onClick={() => setActiveTab('projects')}
            className={`flex flex-1 items-center gap-2.5 rounded-xl px-3.5 py-3 text-start text-xs font-semibold transition-all duration-200 md:flex-none ${
              activeTab === 'projects'
                ? 'bg-cyan-50/90 text-cyan-900 ring-1 ring-cyan-500/35 shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-lg ${
                activeTab === 'projects' ? 'bg-cyan-500/15 text-cyan-700' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <FolderOpen size={14} />
            </span>
            <span className="flex-1">{t.sidebar.tabProjects}</span>
            <span
              className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                activeTab === 'projects'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70'
              }`}
            >
              {sortedProjects.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('channel')}
            className={`flex flex-1 items-center gap-2.5 rounded-xl px-3.5 py-3 text-start text-xs font-semibold transition-all duration-200 md:flex-none ${
              activeTab === 'channel'
                ? 'bg-indigo-50/90 text-indigo-900 ring-1 ring-indigo-500/35 shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-lg ${
                activeTab === 'channel' ? 'bg-indigo-500/15 text-indigo-700' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Tv size={14} />
            </span>
            <span className="flex-1">{t.sidebar.tabChannel}</span>
            <span
              className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                activeTab === 'channel'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70'
              }`}
            >
              {publishedProjects.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('play')}
            className={`flex flex-1 items-center gap-2.5 rounded-xl px-3.5 py-3 text-start text-xs font-semibold transition-all duration-200 md:flex-none ${
              activeTab === 'play'
                ? 'bg-violet-50/90 text-violet-900 ring-1 ring-violet-500/35 shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-lg ${
                activeTab === 'play' ? 'bg-violet-500/15 text-violet-700' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Layers size={14} />
            </span>
            <span className="flex-1">{t.sidebar.tabPlay}</span>
            <span
              className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                activeTab === 'play'
                  ? 'bg-violet-600 text-white'
                  : 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70'
              }`}
            >
              {publishedProjects.length > 0 ? publishedProjects.length : FEATURED_ARCADE_SAMPLES.length}
            </span>
          </button>
        </nav>

        {/* Sidebar Bottom Note & Feedback */}
        <div className="hidden space-y-2.5 border-t border-slate-200/80 px-4 py-3.5 md:block">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenFeedback}
              className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 px-2.5 py-2 text-[11px] font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700"
            >
              <MessageSquarePlus size={12} className="shrink-0 text-indigo-600" />
              <span className="truncate">{getFeedbackUiLabels(language).buttonLabel}</span>
            </button>
            <button
              type="button"
              onClick={onOpenOwnerInbox}
              title={`${getFeedbackUiLabels(language).ownerLockLabel} (Ctrl+Shift+A)`}
              aria-label={getFeedbackUiLabels(language).ownerLockLabel}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-400 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
            >
              <Lock size={12} />
            </button>
          </div>
          <p className="px-1 text-[11px] font-medium text-slate-400">
            {t.landing.zeroKeysNote}
          </p>
        </div>
      </aside>

      {/* Right Main Content Area */}
      <div className="relative flex flex-1 flex-col overflow-y-auto bg-gradient-to-br from-[#F8FAFC] via-white to-indigo-50/40">
        {/* Soft colorful background orbs */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-24 -top-24 h-[440px] w-[440px] rounded-full bg-indigo-300/25 blur-[120px]" />
          <div className="absolute -bottom-32 -right-32 h-[440px] w-[440px] rounded-full bg-violet-300/20 blur-[120px]" />
          <div className="absolute left-1/2 top-1/3 h-[280px] w-[380px] -translate-x-1/2 rounded-full bg-cyan-200/25 blur-[100px]" />
        </div>

        {/* Grid overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.32]"
          style={{
            backgroundImage: `linear-gradient(#E2E8F0 1px, transparent 1px), linear-gradient(90deg, #E2E8F0 1px, transparent 1px)`,
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(ellipse at center, black 35%, transparent 80%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, black 35%, transparent 80%)',
          }}
        />

        <div className="relative z-20 flex flex-wrap items-center justify-end gap-2 px-6 pt-4 sm:px-10">
          {onOpenInfoSafety && (
            <button
              type="button"
              onClick={onOpenInfoSafety}
              title={t.settings.infoSafetyTitle}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/85 px-3 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs backdrop-blur-sm transition-all hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700"
            >
              <span>{t.settings.infoSafetyBtn}</span>
            </button>
          )}
          {onReplayTour && (
            <button
              type="button"
              onClick={onReplayTour}
              title={TOUR_TRANSLATIONS[language]?.replayButtonTitle || 'Replay Interactive Studio Tour'}
              aria-label={TOUR_TRANSLATIONS[language]?.replayButtonTitle || 'Replay Interactive Studio Tour'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/90 bg-white/85 text-xs shadow-2xs backdrop-blur-sm transition-all hover:border-indigo-300 hover:bg-indigo-50/70"
            >
              <span aria-hidden="true">👁️</span>
            </button>
          )}
          <PWAInstallButton />
          <LanguageSwitcher variant="header" className="hidden md:block" />
          {!byokProviderLabel && onOpenRewardModal && (
            <button
              type="button"
              onClick={onOpenRewardModal}
              title={t.credits.getMoreTitle.replace('{amount}', '3.0')}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1 text-[11px] font-bold tabular-nums text-emerald-800 shadow-2xs backdrop-blur-sm transition-all hover:border-emerald-300 hover:bg-emerald-100/80"
            >
              <Sparkles size={12} className="text-emerald-600" />
              <span>{formatCredits(buildCredits)} {t.credits.freeBuildsLabel}</span>
              <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                +3.0
              </span>
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              title={language === 'ar' ? 'الإعدادات والعقل الهجين المحلي' : 'Settings & Local Hybrid Brain'}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1 text-[11px] font-semibold text-emerald-700 shadow-2xs backdrop-blur-sm transition-all hover:border-emerald-300 hover:bg-emerald-100/80"
            >
              <Settings size={12} />
              <span>{language === 'ar' ? 'الإعدادات' : 'Settings'}</span>
            </button>
          )}
          {onOpenGitHub && onOpenSecrets && (
            <ShareDropdown
              onOpenGitHub={onOpenGitHub}
              onOpenSecrets={onOpenSecrets}
              hasBuiltApp={false}
              secretsCount={secretsCount}
            />
          )}
        </div>

        <main
          className={`relative z-10 mx-auto flex w-full flex-1 flex-col ${
            activeTab === 'channel' || activeTab === 'play'
              ? 'max-w-6xl px-0 py-0'
              : 'max-w-5xl px-6 py-8 sm:px-10 sm:py-10'
          }`}
        >
          {activeTab === 'channel' ? (
            <ChannelView
              channelProfile={channelProfile}
              publishedProjects={publishedProjects}
              projectVotes={projectVotes}
              analytics={channelAnalytics}
              savedProjects={sortedProjects}
              onUpdateProfile={onUpdateChannelProfile}
              onPlayProject={onPlayPublishedProject}
              onRateProject={onRatePublishedProject}
              onShareProject={onSharePublishedProject}
              onAddComment={onAddPublishedComment}
              onUpdatePublished={onUpdatePublishedProject}
              onDeletePublished={onDeletePublishedProject}
              onQuickPublishSaved={onQuickPublishSaved}
              onGoToCreate={() => setActiveTab('new')}
              onLaunchFullScreenPlayer={onLaunchFullScreenPlayer}
              scrollable={false}
            />
          ) : activeTab === 'play' ? (
            <PlayArcadeView
              publishedProjects={publishedProjects}
              projectVotes={projectVotes}
              commentLikes={commentLikes}
              defaultAuthor={channelProfile.name}
              onPlayProject={onPlayPublishedProject}
              onRateProject={onRatePublishedProject}
              onShareProject={onSharePublishedProject}
              onAddComment={onAddPublishedComment}
              onToggleCommentLike={onToggleCommentLike}
              onAddCommentReply={onAddPublishedCommentReply}
              onEditComment={onEditPublishedComment}
              onDeleteComment={onDeletePublishedComment}
              onUpdatePublished={onUpdatePublishedProject}
              onDeletePublished={onDeletePublishedProject}
              onGoToCreate={() => setActiveTab('new')}
              onLaunchFullScreenPlayer={onLaunchFullScreenPlayer}
              scrollable={false}
            />
          ) : activeTab === 'new' ? (
            <div className="my-auto mx-auto w-full max-w-2xl">
              {/* Hero Title */}
              <div className="mb-8 text-center">
                <h2 className="mb-3 text-3xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance] sm:text-[2.6rem] sm:leading-[1.12]">
                  {t.landing.headlinePre}{' '}
                  <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 bg-clip-text text-transparent">
                    {t.landing.headlineHighlight}
                  </span>
                </h2>
                <p className="mx-auto max-w-xl text-sm font-medium leading-relaxed text-slate-500 sm:text-[15px]">
                  {t.landing.subheading}
                </p>
              </div>

              {/* Elevated Universal Creator Card + 6 Starter Templates */}
              <div data-tour="starter-templates">
                <div className="rounded-3xl bg-gradient-to-br from-indigo-400/45 via-violet-400/40 to-cyan-400/45 p-[1.5px] shadow-[0_24px_60px_-15px_rgba(79,70,229,0.16)] transition-shadow duration-300 hover:shadow-[0_28px_70px_-15px_rgba(79,70,229,0.22)]">
                <div className="rounded-[calc(1.5rem-1.5px)] bg-white/95 p-6 backdrop-blur-xl sm:p-8">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 text-indigo-600 ring-1 ring-indigo-200/70">
                        <Sparkles size={18} />
                      </div>
                      <div>
                        <h3 className="text-base font-bold tracking-tight text-slate-900">
                          {t.landing.startNewProject}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {t.landing.startNewProjectDesc}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {onLaunchDemo && (
                        <button
                          type="button"
                          onClick={onLaunchDemo}
                          title="Launch a pre-built 60fps 3D + Telemetry HUD showreel in 1 click (0 AI calls)"
                          className="flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/90 px-3.5 py-1.5 text-xs font-bold text-indigo-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-100 active:scale-[0.98]"
                        >
                          <Play size={12} fill="currentColor" />
                          <span>▶️ Try Live 3D &amp; App Demo</span>
                        </button>
                      )}
                      <button
                        onClick={onNewProject}
                        className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-emerald-500/20 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 hover:shadow-md active:translate-y-0 active:scale-[0.98]"
                      >
                        <Plus size={13} />
                        {t.landing.blankStudio}
                      </button>
                    </div>
                  </div>

                  <LiveCreditsStatusBar
                    prompt={prompt}
                    buildCredits={buildCredits}
                    hasByokKey={Boolean(byokProviderLabel)}
                    onOpenRewardModal={onOpenRewardModal || (() => {})}
                    hasGenerated={false}
                    hasAttachments={attachments.length > 0}
                  />
                  <div
                    onDragOver={e => {
                      e.preventDefault();
                      setIsDraggingFiles(true);
                    }}
                    onDragLeave={e => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setIsDraggingFiles(false);
                      }
                    }}
                    onDrop={handleDropFiles}
                    className={`rounded-2xl border p-2 transition-colors focus-within:border-indigo-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-500/10 ${
                      isDraggingFiles
                        ? 'border-indigo-500 bg-indigo-50/70 ring-4 ring-indigo-500/15'
                        : 'border-[#E2E8F0] bg-[#F8FAFC]'
                    }`}
                  >
                    {/* Attachment chips */}
                    {attachments.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-2 px-2 pt-1">
                        {attachments.map(att => (
                          <div
                            key={att.id}
                            className="flex items-center gap-1.5 rounded-xl border border-indigo-200/80 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 shadow-xs"
                          >
                            {att.kind === 'image' && att.dataUrl ? (
                              <img
                                src={att.dataUrl}
                                alt={att.name}
                                className="h-5 w-5 rounded object-cover"
                              />
                            ) : att.kind === 'model' ? (
                              <Box size={13} className="text-violet-600" />
                            ) : att.kind === 'audio' ? (
                              <Music size={13} className="text-emerald-600" />
                            ) : (
                              <FileCode2 size={13} className="text-indigo-600" />
                            )}
                            <span className="max-w-[140px] truncate">{att.name}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveAttachment(att.id)}
                              title="Remove attachment"
                              className="ml-0.5 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <textarea
                      ref={promptTextareaRef}
                      value={prompt}
                      onChange={e => setPrompt(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && !e.shiftKey && canSubmit) {
                          e.preventDefault();
                          handleSubmitBuild();
                        }
                      }}
                      rows={5}
                      autoFocus
                      dir={isRtlVoice && !prompt ? 'rtl' : 'auto'}
                      placeholder={t.sidebar.promptPlaceholderGame}
                      className="w-full resize-none rounded-xl border-0 bg-transparent px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                    />

                    {/* Input toolbar: 📎 Add File + 11-Language Voice */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0]/80 px-2 pt-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => attachInputRef.current?.click()}
                          title="Add any file (images, .glb/.gltf 3D models, .mp3/.wav audio, .json/.csv/.txt data, or .html/.js/.css code) or drag & drop"
                          className="flex items-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/80 px-3 py-1.5 text-xs font-semibold text-sky-700 shadow-2xs transition-all hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900 active:scale-[0.97]"
                        >
                          <Paperclip size={13} />
                          <span>Add File</span>
                        </button>
                        <input
                          ref={attachInputRef}
                          type="file"
                          multiple
                          accept={PROMPT_ATTACHMENT_ACCEPT}
                          onChange={handleAttachChange}
                          className="hidden"
                        />

                        {isRecording && (
                          <span className="flex items-center gap-1.5 text-[11px] font-medium text-red-600">
                            <span className="relative flex h-2 w-2">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600" />
                            </span>
                            {interimText
                              ? interimText
                              : `Listening (${activeVoiceOption.nativeLabel})...`}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPrompt(prev =>
                              enhanceUserPrompt(prev, {
                                creationType: isGameBuildPrompt(prev) ? 'game' : 'app',
                              })
                            )
                          }
                          disabled={!prompt.trim()}
                          title="Transform a short idea into a structured, high-craft UI/UX prompt"
                          className="flex items-center gap-1 rounded-full border border-violet-200/90 bg-violet-50/85 px-3 py-1.5 text-xs font-bold text-violet-700 shadow-2xs transition-all hover:border-violet-300 hover:bg-violet-100 hover:text-violet-900 active:scale-[0.97] disabled:opacity-40"
                        >
                          <span aria-hidden="true">✨</span>
                          <span>Enhance</span>
                        </button>
                        <select
                          value={activeVoiceOption.bcp47}
                          onChange={e => setVoiceLanguage(e.target.value)}
                          aria-label="Voice dictation language (11 languages)"
                          title="Select voice dictation language (11 locales)"
                          className="rounded-full border border-sky-200/90 bg-sky-50/80 px-2.5 py-1.5 text-[11px] font-bold text-sky-700 shadow-2xs transition-all hover:border-sky-300 hover:bg-sky-100 focus:outline-none"
                        >
                          {voiceOptions.map(opt => (
                            <option key={opt.bcp47} value={opt.bcp47}>
                              {opt.shortLabel}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={toggleRecording}
                          title={isRecording ? 'Stop voice input' : `Speak your app or game idea (${activeVoiceOption.nativeLabel})`}
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-2xs transition-all active:scale-[0.97] ${
                            isRecording
                              ? 'border-red-300 bg-red-50 text-red-600 shadow-xs'
                              : 'border-sky-200/90 bg-sky-50/80 text-sky-700 hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900'
                          }`}
                        >
                          {isRecording ? <MicOff size={14} /> : <Mic size={14} />}
                          <span>{isRecording ? t.landing.stopVoice : t.landing.voice}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="mt-2 text-[11px] font-medium text-slate-400">
                    {t.landing.aiPrivacyNotice}
                  </p>

                  {(attachError || voiceError) && (
                    <p className="mt-2 text-xs font-medium text-amber-600">
                      {attachError || voiceError}
                    </p>
                  )}

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <button
                      onClick={handleSubmitBuild}
                      disabled={!canSubmit}
                      className="group flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-xl hover:shadow-indigo-500/35 active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:shadow-none"
                    >
                      <span>{t.landing.buildGame}</span>
                      <span
                        title={promptCost.tierHint}
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums ${
                          promptCost.isFree
                            ? 'bg-emerald-400/25 text-emerald-50 ring-1 ring-emerald-300/40'
                            : promptCost.tier === 'heavy'
                            ? 'bg-amber-400/25 text-amber-50 ring-1 ring-amber-300/40'
                            : 'bg-white/20 text-white'
                        }`}
                      >
                        {promptCost.isFree
                          ? t.credits.freeByok
                          : promptCost.badgeText}
                      </span>
                      <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
                    </button>

                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center justify-center gap-2 rounded-full border border-sky-200/90 bg-sky-50/80 px-5 py-3.5 text-sm font-semibold text-sky-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900 active:translate-y-0 active:scale-[0.98]"
                    >
                      <Upload size={15} />
                      {t.landing.importHtml}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".html,.htm,text/html"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </div>

                  {importError && (
                    <p className="mt-3 text-xs font-medium text-red-600">{importError}</p>
                  )}
                </div>
              </div>

              {/* 6 One-Click Starter Templates */}
              <div
                className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
              >
                {[
                  {
                    title: '🚀 SaaS Analytics Dashboard',
                    desc: 'KPI metric cards, interactive revenue charts, customer table, search filters & DataHelper persistence.',
                    promptText:
                      'Build a modern SaaS Analytics Dashboard web app with KPI cards (MRR, Active Users, Churn, Conversion), interactive revenue & traffic charts, filterable customer activity table, dark/light toggle, and persistent notes/goals saved with window.DataHelper.',
                    isExperimental: false,
                  },
                  {
                    title: '🤖 AI Study Assistant',
                    desc: 'Smart tutor, flashcard generator & quiz mode powered by window.EndlockAI.ask() and DataHelper.',
                    promptText:
                      'Build an AI Study Assistant web app where students paste notes or enter a topic to generate plain-language summaries, interactive flashcards, and multiple-choice quizzes using window.EndlockAI.ask(prompt), with saved study decks in window.DataHelper.',
                    isExperimental: false,
                  },
                  {
                    title: '🏎️ 3D Low-Poly Car Racer',
                    desc: 'Three.js arcade track racer with drift trails, boost pads, lap timer & Tweak Physics sliders.',
                    promptText:
                      'Build a 3D Low-Poly Car Racer game with Three.js featuring a procedural neon circuit track, boost pads, drift smoke trails, lap timer, Web Audio engine & boost SFX, tunable window.GAME_CONFIG physics (speed, turnSpeed, boostPower), and a top-lap leaderboard saved with window.DataHelper.',
                    isExperimental: true,
                  },
                  {
                    title: '⚔️ 2-Player WebRTC Tank Battle',
                    desc: 'Real-time 2-player online arena duel via window.PeerHelper 4-digit room codes & obstacles.',
                    promptText:
                      'Build a 2-Player Online Tank Battle arena game using window.PeerHelper for 4-digit Host/Join room codes (plus single-player bot fallback), destructible arena walls, ricocheting projectiles, screen shake via JuiceHelper, and particle explosions.',
                    isExperimental: true,
                  },
                  {
                    title: '🛍️ Modern Store + Stripe',
                    desc: 'Curated storefront with category filters, cart drawer, MediaHelper images & Stripe checkout.',
                    promptText:
                      'Build a Modern E-Commerce Storefront with product category filters, search, product cards using window.MediaHelper.image() with crisp fallbacks, slide-out shopping cart drawer, persisted cart/orders in window.DataHelper, and a Checkout button integrated with window.APP_SECRETS.STRIPE_PAYMENT_LINK.',
                    isExperimental: false,
                  },
                  {
                    title: '✅ Auth & Leaderboard App',
                    desc: 'Instant sign-up/login flow with user profiles, live score board & optional Supabase sync.',
                    promptText:
                      'Build a sleek Auth & Leaderboard community challenge app with user sign-up/login using window.DataHelper.setUser()/getUser(), interactive daily challenge scorer, live ranked leaderboard via window.DataHelper.getAll()/save() (auto-upgrading to Supabase when configured), and Lucide icons.',
                    isExperimental: false,
                  },
                ].map(item => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => {
                      setPrompt(item.promptText);
                      promptTextareaRef.current?.focus();
                    }}
                    className={`flex flex-col items-start gap-1 rounded-xl border px-3.5 py-2.5 text-start transition-all hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 ${
                      item.isExperimental
                        ? 'border-amber-200/90 bg-amber-50/60 hover:border-amber-300 hover:bg-amber-50'
                        : 'border-slate-200/90 bg-white/90 hover:border-indigo-300 hover:bg-indigo-50/40'
                    }`}
                  >
                    <span className="flex w-full items-center gap-1.5 text-xs font-bold text-slate-800">
                      {item.isExperimental ? (
                        <Gamepad2 size={13} className="shrink-0 text-amber-600" />
                      ) : (
                        <Smartphone size={13} className="shrink-0 text-indigo-600" />
                      )}
                      <span className="truncate">{item.title}</span>
                    </span>
                    <span className="line-clamp-2 text-[11px] leading-snug text-slate-500">
                      {item.desc}
                    </span>
                  </button>
                ))}
              </div>

              {/* DiscoverAndRemixHub — Compact Play & Remix Showcase */}
              <div className="mt-5 rounded-2xl border border-slate-200/90 bg-white/85 p-4 text-start shadow-xs backdrop-blur-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      🎮 Play &amp; Remix Showcase
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Play instant pre-seeded 3D games &amp; Saudi business apps or remix any prompt in 1 click
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('play')}
                    className="whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    Browse Full Arcade →
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      id: 'showcase_kafd_drift',
                      title: 'Riyadh KAFD Night Drift',
                      tag: '3D Racing · 120 FPS',
                      creationType: 'game' as CreationType,
                      prompt:
                        'Riyadh KAFD Night Drift: Neon skyline street drifting hypercar circuit around King Abdullah Financial District towers with wet puddle SSR reflections, turbo nitro boost, and Lap Timer',
                    },
                    {
                      id: 'showcase_stadium_11v11',
                      title: '11v11 Night Stadium',
                      tag: '3D Sports · Havok',
                      creationType: 'game' as CreationType,
                      prompt:
                        '11v11 Champions Night Football Stadium match with striped turf, floodlights, smart AI strikers and goalkeepers, curled power shots, and broadcast replay camera',
                    },
                    {
                      id: 'showcase_boss_arena',
                      title: 'Dark-Fantasy Boss Arena',
                      tag: '3D Action · Boss AI',
                      creationType: 'game' as CreationType,
                      prompt:
                        'Dark-Fantasy Boss Arena: Third-person obsidian temple sword & dodge combat against a 3-phase colossal boss with combo strikes, stamina parry, and volumetric torchlight',
                    },
                    {
                      id: 'showcase_saudi_coffee_vat',
                      title: 'Saudi Specialty Coffee + 15% VAT App',
                      tag: 'POS · 15% VAT QR',
                      creationType: 'app' as CreationType,
                      prompt:
                        'Saudi Specialty Coffee Cafe POS & Ordering Web App with Arabic/English RTL, 15% ZATCA VAT QR tax invoice, live order Kanban board, and SAR inventory sync',
                    },
                    ...kvCommunityBuilds.map(c => ({
                      id: c.id,
                      title: c.title,
                      tag: c.creationType === 'game' ? 'Community 3D' : 'Community App',
                      creationType: c.creationType,
                      prompt: c.desc || c.title,
                      existingProject: c,
                    })),
                  ]
                    .slice(0, 4)
                    .map(card => {
                      const matchedPublished =
                        (card as { existingProject?: PublishedProject }).existingProject ||
                        publishedProjects.find(p => p.title.toLowerCase() === card.title.toLowerCase());
                      const isLaunching = launchingShowcaseId === card.id;
                      return (
                        <div
                          key={card.id}
                          className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/75 p-3 transition-all hover:border-indigo-300 hover:bg-white hover:shadow-xs"
                        >
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                              {card.tag}
                            </div>
                            <div className="mt-0.5 truncate text-xs font-extrabold text-slate-900">
                              {card.title}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isLaunching}
                              onClick={() => {
                                if (matchedPublished && onLaunchFullScreenPlayer) {
                                  onPlayPublishedProject?.(matchedPublished.id);
                                  onLaunchFullScreenPlayer(matchedPublished);
                                  return;
                                }
                                setLaunchingShowcaseId(card.id);
                                try {
                                  let html = '';
                                  if (card.creationType === 'game') {
                                    html = buildShowcaseInstantGameHtml(card.prompt, card.title);
                                  } else {
                                    const bp = buildFallbackBlueprint(card.prompt);
                                    bp.title = card.title;
                                    bp.currency = 'SAR';
                                    html = bundleAppFiles({
                                      'APP_BLUEPRINT.json': JSON.stringify(bp, null, 2),
                                      'store.js': buildStoreTemplate(bp),
                                      'views.js': buildFallbackViewsJs(bp),
                                      'index.html': buildInstantShellHtml(bp),
                                    });
                                  }
                                  onLaunchFullScreenPlayer?.({
                                    id: card.id,
                                    title: card.title,
                                    creator: channelProfile.name || 'Showcase',
                                    desc: card.prompt,
                                    code: html,
                                    creationType: card.creationType,
                                    createdAt: Date.now(),
                                    views: 1,
                                    likes: 0,
                                    shares: 0,
                                    gradient: 'from-indigo-600 via-violet-600 to-cyan-500',
                                    comments: [],
                                  });
                                } finally {
                                  setLaunchingShowcaseId(null);
                                }
                              }}
                              className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-indigo-600 disabled:opacity-50"
                            >
                              <Play size={11} />
                              <span>Play Instantly</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPrompt(card.prompt);
                                promptTextareaRef.current?.focus();
                              }}
                              className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                            >
                              Remix Prompt
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
              </div>
            </div>
          ) : (
            <div className="w-full">
              {/* Your Projects Library Header */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-700 ring-1 ring-cyan-500/25">
                    <FolderOpen size={19} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-bold text-slate-900">{t.landing.yourProjectsTitle}</h2>
                      <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-indigo-700 ring-1 ring-indigo-200/70">
                        {sortedProjects.length}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {t.landing.yourProjectsSubtitle}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab('new')}
                  className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-lg active:translate-y-0 active:scale-[0.98]"
                >
                  <Plus size={14} />
                  {t.sidebar.tabNewProject}
                </button>
              </div>

              {/* Saved Project Cards Grid */}
              {sortedProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white/90 px-6 py-16 text-center shadow-xs">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <FolderOpen size={24} />
                  </div>
                  <p className="text-base font-semibold text-slate-700">{t.landing.noProjectsTitle}</p>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    {t.landing.noProjectsDesc}
                  </p>
                  <button
                    onClick={() => setActiveTab('new')}
                    className="mt-5 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98]"
                  >
                    <Sparkles size={14} />
                    {t.landing.buildGame}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {sortedProjects.map(project => {
                    const isGame = project.creation_type === 'game';
                    const isEditing = editingId === project.id;
                    const isConfirmingDelete = confirmDeleteId === project.id;

                    return (
                      <div
                        key={project.id}
                        className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300/80 hover:shadow-lg hover:shadow-indigo-500/10"
                      >
                        <div>
                          <div className="mb-4 flex items-start gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                isGame ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'
                              }`}
                            >
                              {isGame ? <Gamepad2 size={17} /> : <Smartphone size={17} />}
                            </div>
                            <div className="min-w-0 flex-1">
                              {isEditing ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    ref={editInputRef}
                                    value={editTitle}
                                    onChange={e => setEditTitle(e.target.value)}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') handleConfirmRename();
                                      if (e.key === 'Escape') {
                                        setEditingId(null);
                                        setEditTitle('');
                                      }
                                    }}
                                    className="w-full rounded-lg border border-indigo-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                  />
                                  <button
                                    onClick={handleConfirmRename}
                                    title="Save name"
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                                  >
                                    <Check size={13} />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditingId(null);
                                      setEditTitle('');
                                    }}
                                    title="Cancel"
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500 hover:bg-slate-200"
                                  >
                                    <X size={13} />
                                  </button>
                                </div>
                              ) : (
                                <h3 className="truncate text-sm font-bold text-slate-900" title={project.title}>
                                  {project.title}
                                </h3>
                              )}
                              <div
                                className="mt-1 flex items-center gap-1 text-[11px] text-slate-400"
                                title={formatExactDate(project.updated_at)}
                              >
                                <Clock size={11} />
                                <span>{t.landing.lastEdited} {formatLastEdited(project.updated_at)}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2 border-t border-[#F1F5F9] pt-3.5">
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-2">
                              <span className="flex-1 text-[11px] font-medium text-red-600">{t.projects.deleteConfirm}</span>
                              <button
                                onClick={() => {
                                  onDeleteProject(project.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-full bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-all hover:bg-rose-700 active:scale-[0.98]"
                              >
                                {t.projects.confirm}
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-full border border-sky-200/90 bg-sky-50/75 px-3 py-1.5 text-[11px] font-semibold text-sky-700 transition-all hover:border-sky-300 hover:bg-sky-100 active:scale-[0.98]"
                              >
                                {t.projects.cancel}
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => onLoadProject(project)}
                                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-lg hover:shadow-indigo-500/30 active:translate-y-0 active:scale-[0.98]"
                              >
                                {t.landing.continueBuilding}
                              </button>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleStartRename(project)}
                                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/75 px-3 py-1.5 text-[11px] font-semibold text-sky-700 shadow-2xs transition-all hover:border-sky-300 hover:bg-sky-100 hover:text-sky-900 active:scale-[0.97]"
                                >
                                  <Pencil size={11} />
                                  {t.projects.rename}
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingId(null);
                                    setConfirmDeleteId(project.id);
                                  }}
                                  className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/75 px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-2xs transition-all hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 active:scale-[0.97]"
                                >
                                  <Trash2 size={11} />
                                  {t.projects.delete}
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>

        {/* Slim Google-Ads-Ready Footer Banner */}
        <BannerAdSlot className="relative z-10 mt-auto" />
      </div>
    </div>
  );
}
