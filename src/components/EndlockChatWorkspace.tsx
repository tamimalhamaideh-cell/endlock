import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  Users,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { OPFSDiskVault, type HybridLangCode } from '@/services/hybridNeuralBrain';
import {
  OmniVoiceLiveBridge,
  SmartGPUArbiter,
} from '@/services/titanSystem1Multimodal';
import {
  AmbientSentinelDaemon,
  DigitalTwinSimulator,
  DynamicDepthReasoner,
  GhostHandsOperator,
  HolographicMemoryVault,
  LiveArtifactStudio,
  MetaSkillLearner,
  OmniActionSandbox,
  OmniSenseLive,
  SovereignHybridRouter,
  SwarmMindNetwork,
  type ReasoningDepthMode,
} from '@/services/titanMindSystem2';
import { MindToBuilderPortal } from '@/services/titanUnifiedBridges';
import {
  AestheticQualityJudge,
  PixelMaskEditor,
  SubjectIdentityVault,
  TitanImageForge,
  type BuilderAssetExportKind,
  type ControlNetMode,
  type DiffusionQualityMode,
  type GeneratedImageArtifact,
} from '@/services/titanImageForge';
import { HardwareTierAutoGuard } from '@/services/titanHardwareEvolution5';
import {
  CoBrainChatMesh,
  type CoBrainRoomState,
} from '@/services/coBrainChatMesh';
import {
  TTS_ENGINE_OPTIONS,
  VOICE_PERSONA_OPTIONS,
  VoiceAndSpeechSelector,
  type TtsEngineId,
  type VoicePersonaId,
  type VoiceSpeechSettings,
} from '@/services/voiceAndSpeechSelector';
import {
  UniversalChatFileRouter,
  type AnalyzedChatAttachment,
} from '@/services/universalChatFileRouter';
import {
  EndlockLiveChatEngine,
  type ChatTurnMessage,
  type WebLLMEngineProgress,
} from '@/services/endlockLiveChatEngine';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  meta?: string;
  image?: GeneratedImageArtifact;
  attachments?: AnalyzedChatAttachment[];
  pythonOutput?: string;
  showBuilderPortal?: boolean;
}

interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  turns: ChatTurn[];
}

interface EndlockChatWorkspaceProps {
  language?: string;
  onSendToBuilder: (prompt: string, targetMode: 'game' | 'app') => void;
}

const LANG_OPTIONS: Array<{ code: HybridLangCode; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'ar', label: 'العربية' },
  { code: 'es', label: 'ES' },
  { code: 'fr', label: 'FR' },
  { code: 'de', label: 'DE' },
  { code: 'ru', label: 'RU' },
  { code: 'nl', label: 'NL' },
  { code: 'zh', label: '中文' },
  { code: 'ja', label: '日本語' },
  { code: 'pt', label: 'PT' },
  { code: 'it', label: 'IT' },
];

const OPFS_HISTORY_FILE = 'endlock_chat_threads_v5.json';

function makeThread(title: string): ChatThread {
  return {
    id: `thr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title,
    updatedAt: Date.now(),
    turns: [],
  };
}

const EXPLICIT_CODE_FOR_VISUAL_RE =
  /\b(write|show|give)\s+(?:me\s+)?(?:the\s+)?(?:python|turtle|javascript|typescript|html|css|svg|canvas|react|sql)\s+(?:code|script|snippet)\b|\b(?:in|using)\s+(?:python|turtle|javascript|html|css|svg)\b/i;

const EXPLICIT_NON_IMAGE_CREATION_RE =
  /\b(code|script|python|turtle|javascript|typescript|html|css|sql|regex|function|class|component|program|api|essay|email|plan|summary|list|table|comparison|opinion|poem|story|song)\b/i;

const VISUAL_MEDIA_NOUN_RE =
  /\b(image|images|img|pic|pics|picture|pictures|photo|photos|photograph|photographs|illustration|illustrations|art|artwork|painting|drawing|portrait|poster|logo|logos|icon|avatar|wallpaper|sprite|texture|sketch)\b/i;

export function isChatImageRequest(text: string): boolean {
  const clean = (text || '').trim();
  if (!clean) return false;

  // Explicit requests to write code (e.g. "write python turtle code to draw a monkey") stay in text LLM
  if (EXPLICIT_CODE_FOR_VISUAL_RE.test(clean) && !/\bnot\s+code\b|\bno\s+code\b/i.test(clean)) {
    return false;
  }

  // Explicit Arabic visual requests
  if (/(صورة|صوره|ارسم|رسمة|صمم شعار|شعار|بوستر|خامة|لقطة|توليد صورة|اعمل صورة|سوي صورة|ابي صورة|لا اعمل صورة|لا سوي صورة)/.test(clean)) {
    return true;
  }

  // Explicit follow-up corrections like "no make a pic", "not code, make a picture", "no bro make an image"
  if (
    /\b(?:make|draw|generate|create|give me|render|paint|sketch|show me)\s+(?:me\s+)?(?:a|an|that|it|the|real)?\s*(?:pic|pics|picture|pictures|photo|photos|photograph|image|images|img|drawing|illustration|logo|art|artwork|painting|poster|portrait|avatar|wallpaper|sketch)\b/i.test(
      clean
    )
  ) {
    return true;
  }

  // Asking directly for a pic/photo/image/logo/art (even when mentioning "for my game" or "for my app")
  if (VISUAL_MEDIA_NOUN_RE.test(clean) && !/\b(?:how to|what is|explain|best ai|website for|app for)\b/i.test(clean)) {
    if (/\b(?:make|draw|generate|create|design|paint|sketch|render|show|give|turn|convert|build)\b/i.test(clean) || /^no\b/i.test(clean)) {
      return true;
    }
  }

  if (EXPLICIT_NON_IMAGE_CREATION_RE.test(clean) || /\b(app|website|game)\b/i.test(clean)) {
    return false;
  }

  // Direct visual commands without explicit noun like "make me a monkey eating a blue banana" or "draw a cat in space"
  if (/^(?:please\s+)?(?:can you\s+)?(?:no\b[,\s]*(?:bro\b[,\s]*)?)?(?:make|draw|paint|sketch|generate|create|render)\s+(?:me\s+)?(?:a|an)\s+[a-z0-9]/i.test(clean)) {
    return true;
  }

  return false;
}

export function resolveImageGenerationPrompt(rawPrompt: string, priorHistory: ChatTurnMessage[]): string {
  const clean = (rawPrompt || '').trim();
  const isVagueFollowUp =
    /^(?:no\b[,\s]*(?:bro\b[,\s]*)?|not\s+code\b[,\s]*|just\s+|actually\s+)*(?:make|draw|generate|create|render|paint|show|turn)\s+(?:me\s+)?(?:it|that|this|a|an|the|real)?\s*(?:real\s+)?(?:pic|pics|picture|photo|image|img|logo|art|artwork|drawing)?\s*(?:of\s+(?:it|that|this))?[\s!.]*$/i.test(
      clean
    ) || /^(ارسمها|حولها صورة|اعملها صورة|سويها صورة|لا\s*صورة)[\s!.]*$/.test(clean);

  const stripLeadVerbs = (s: string) =>
    s
      .replace(
        /^(?:please\s+|can you\s+|no\b[,\s]*(?:bro\b[,\s]*)?|not\s+code\b[,\s]*|just\s+|actually\s+)*(?:make|draw|paint|sketch|generate|create|render|show)\s+(?:me\s+)?(?:a|an|the)?\s*(?:real\s+)?(?:pic|picture|photo|photograph|image|img|illustration|artwork|art|drawing|logo)?\s*(?:of\s+)?/i,
        ''
      )
      .replace(/^(ارسم|صورة|توليد صورة|اعمل صورة|سوي صورة|لا اعمل صورة|لا سوي صورة)\s+/i, '')
      .trim();

  if (isVagueFollowUp) {
    const prevUsers = priorHistory.filter((m) => m.role === 'user' && m.content.trim().length > 3);
    for (let i = prevUsers.length - 1; i >= 0; i--) {
      const candidate = stripLeadVerbs(prevUsers[i].content);
      if (candidate.length >= 4 && !/^(?:make a )?(?:pic|picture|image|photo|img|logo|art)$/i.test(candidate)) {
        return candidate;
      }
    }
  }

  const stripped = stripLeadVerbs(clean);
  return stripped.length >= 3 ? stripped : clean;
}

/** Safe inline Markdown parser for links, bold, and inline code (zero dangerouslySetInnerHTML) */
function renderInlineMarkdown(line: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRe = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = tokenRe.exec(line)) !== null) {
    if (m.index > last) {
      nodes.push(line.slice(last, m.index));
    }
    const tok = m[0];
    if (tok.startsWith('[')) {
      const match = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (match) {
        nodes.push(
          <a
            key={`${keyPrefix}_lnk_${idx++}`}
            href={match[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[var(--studio-accent)] underline decoration-indigo-300 underline-offset-2 hover:text-[var(--studio-accent-hover)]"
          >
            {match[1]}
          </a>
        );
      } else {
        nodes.push(tok);
      }
    } else if (tok.startsWith('**') && tok.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}_b_${idx++}`} className="font-semibold text-[var(--studio-text)]">
          {tok.slice(2, -2)}
        </strong>
      );
    } else if (tok.startsWith('`') && tok.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}_c_${idx++}`}
          className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-1.5 py-0.5 font-mono text-[12px] text-indigo-700"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    last = tokenRe.lastIndex;
  }
  if (last < line.length) {
    nodes.push(line.slice(last));
  }
  return nodes.length > 0 ? nodes : [line];
}

/** Safe React Markdown + fenced code block renderer (zero dangerouslySetInnerHTML) */
function MarkdownMessageBody({
  text,
  copiedId,
  onCopy,
}: {
  text: string;
  copiedId: string | null;
  onCopy: (id: string, code: string) => void;
}) {
  const parts = useMemo(() => {
    const out: Array<{ kind: 'text' | 'code'; lang?: string; content: string }> = [];
    const fence = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    let lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = fence.exec(text)) !== null) {
      if (m.index > lastIndex) {
        out.push({ kind: 'text', content: text.slice(lastIndex, m.index) });
      }
      out.push({ kind: 'code', lang: m[1] || 'code', content: m[2].replace(/\n$/, '') });
      lastIndex = fence.lastIndex;
    }
    if (lastIndex < text.length) {
      out.push({ kind: 'text', content: text.slice(lastIndex) });
    }
    return out;
  }, [text]);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[var(--studio-text)]">
      {parts.map((part, idx) => {
        if (part.kind === 'code') {
          const cid = `code_${idx}_${part.content.length}`;
          return (
            <div key={cid} className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-3 py-1.5 text-[11px] text-slate-300">
                <span className="font-mono">{part.lang}</span>
                <button
                  type="button"
                  onClick={() => onCopy(cid, part.content)}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                >
                  {copiedId === cid ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedId === cid ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-sky-200">
                <code>{part.content}</code>
              </pre>
            </div>
          );
        }
        return (
          <div key={`txt_${idx}`} className="space-y-1.5">
            {part.content.split('\n').map((rawLine, lIdx) => {
              const keyP = `${idx}_${lIdx}`;
              const trimmed = rawLine.trim();
              if (!trimmed) {
                return <div key={lIdx} className="h-1.5" />;
              }
              if (trimmed.startsWith('#### ')) {
                return (
                  <h5 key={lIdx} className="pt-1.5 text-sm font-bold text-[var(--studio-text)]">
                    {renderInlineMarkdown(trimmed.slice(5), keyP)}
                  </h5>
                );
              }
              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lIdx} className="pt-1.5 text-sm font-bold text-[var(--studio-text)]">
                    {renderInlineMarkdown(trimmed.slice(4), keyP)}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={lIdx} className="pt-1.5 text-base font-bold text-[var(--studio-text)]">
                    {renderInlineMarkdown(trimmed.slice(3), keyP)}
                  </h3>
                );
              }
              const bulletMatch = rawLine.match(/^(\s*)[-*•]\s+(.*)$/);
              if (bulletMatch) {
                const indent = bulletMatch[1].length >= 2 ? 'ps-6' : 'ps-2';
                return (
                  <div key={lIdx} className={`flex items-start gap-2 ${indent}`}>
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--studio-accent)]/75" />
                    <p className="min-w-0 flex-1 leading-relaxed">
                      {renderInlineMarkdown(bulletMatch[2], keyP)}
                    </p>
                  </div>
                );
              }
              const numMatch = rawLine.match(/^(\s*)(\d+)\.\s+(.*)$/);
              if (numMatch) {
                const indent = numMatch[1].length >= 2 ? 'ps-6' : 'ps-1';
                return (
                  <div key={lIdx} className={`flex items-start gap-2 ${indent}`}>
                    <span className="shrink-0 font-semibold text-[var(--studio-accent)]">
                      {numMatch[2]}.
                    </span>
                    <p className="min-w-0 flex-1 leading-relaxed">
                      {renderInlineMarkdown(numMatch[3], keyP)}
                    </p>
                  </div>
                );
              }
              return (
                <p key={lIdx} className="leading-relaxed">
                  {renderInlineMarkdown(rawLine, keyP)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function EndlockChatWorkspace({
  language = 'en',
  onSendToBuilder,
}: EndlockChatWorkspaceProps) {
  const initialLang: HybridLangCode = LANG_OPTIONS.some((l) => l.code === language)
    ? (language as HybridLangCode)
    : 'en';
  const [chatLang, setChatLang] = useState<HybridLangCode>(initialLang);
  const isRtl = chatLang === 'ar';

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showArtifactRail, setShowArtifactRail] = useState(false);
  const [artifactTitle, setArtifactTitle] = useState(isRtl ? 'مساحة العمل' : 'Live Artifact Canvas');
  const [artifactContent, setArtifactContent] = useState('');

  const [threads, setThreads] = useState<ChatThread[]>(() => [
    makeThread(initialLang === 'ar' ? 'محادثة جديدة' : 'New chat'),
  ]);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [historySearch, setHistorySearch] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [reasoningDepth, setReasoningDepth] = useState<'auto' | ReasoningDepthMode>('auto');
  const [useWarRoom, setUseWarRoom] = useState(false);
  const [omniSenseOn, setOmniSenseOn] = useState(false);
  const [listeningMic, setListeningMic] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Voice & Speech Selector
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  const [voiceSettings, setVoiceSettings] = useState<VoiceSpeechSettings>(() =>
    VoiceAndSpeechSelector.getSettings()
  );

  // Universal File Dropzone & Pending Attachments
  const [draggingFiles, setDraggingFiles] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<AnalyzedChatAttachment[]>([]);
  const fileAttachInputRef = useRef<HTMLInputElement | null>(null);

  // System 2 Tools Drawer
  const [showToolsBar, setShowToolsBar] = useState(false);
  const [pythonExpr, setPythonExpr] = useState('250 * 1.15');
  const [memoryQuery, setMemoryQuery] = useState('');
  const [metaRuleDraft, setMetaRuleDraft] = useState('');
  const [byokLabel, setByokLabel] = useState('');
  const [byokKey, setByokKey] = useState('');
  const [byokEndpoint, setByokEndpoint] = useState('https://api.openai.com/v1/chat/completions');

  // Inline 8-Stage TitanImageForge Studio panel
  const [showImagePanel, setShowImagePanel] = useState(false);
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageMode, setImageMode] = useState<DiffusionQualityMode>('fast');
  const [controlNet, setControlNet] = useState<ControlNetMode>('none');
  const [overlayText, setOverlayText] = useState('');
  const [upscale4K, setUpscale4K] = useState(true);
  const [refNames, setRefNames] = useState<string[]>([]);
  const [activeIdentityId, setActiveIdentityId] = useState<string | undefined>(undefined);
  const [maskCount, setMaskCount] = useState(0);
  const [maskBrushDrawing, setMaskBrushDrawing] = useState(false);
  const [editingImageId, setEditingImageId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState('');
  const [modelProgress, setModelProgress] = useState<WebLLMEngineProgress>(() =>
    EndlockLiveChatEngine.getProgress()
  );

  // CoBrainChatMesh — Live Group Room / Co-Build state
  const [showGroupRoom, setShowGroupRoom] = useState(false);
  const [roomState, setRoomState] = useState<CoBrainRoomState | null>(() =>
    CoBrainChatMesh.getState()
  );
  const [roomInput, setRoomInput] = useState('');
  const [roomJoinCode, setRoomJoinCode] = useState('');
  const [roomDisplayName, setRoomDisplayName] = useState('Creator');
  const [roomLinkCopied, setRoomLinkCopied] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const refPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setChatLang(
      LANG_OPTIONS.some((l) => l.code === language) ? (language as HybridLangCode) : 'en'
    );
  }, [language]);

  useEffect(() => {
    let alive = true;
    const unsub = EndlockLiveChatEngine.subscribeProgress((p) => {
      if (alive) setModelProgress(p);
    });
    void EndlockLiveChatEngine.warmupWebLLM();
    void OPFSDiskVault.readJson<ChatThread[]>(OPFS_HISTORY_FILE).then((saved) => {
      if (!alive || !Array.isArray(saved) || saved.length === 0) return;
      setThreads(saved);
      setActiveThreadId(saved[0].id);
    });
    void VoiceAndSpeechSelector.loadSettings().then((s) => {
      if (alive) setVoiceSettings(s);
    });
    const unsubRoom = CoBrainChatMesh.subscribe((rs) => {
      if (alive) setRoomState(rs);
    });
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlRoom = params.get('room');
        if (urlRoom && urlRoom.trim().length >= 3) {
          CoBrainChatMesh.createOrJoinRoom(urlRoom.trim());
          setShowGroupRoom(true);
        }
      } catch {
        // ignore URL parse issues
      }
    }
    return () => {
      alive = false;
      unsub();
      unsubRoom();
    };
  }, []);

  useEffect(() => {
    if (!activeThreadId && threads.length > 0) {
      setActiveThreadId(threads[0].id);
    }
  }, [activeThreadId, threads]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || threads[0],
    [threads, activeThreadId]
  );

  const filteredThreads = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return q ? threads.filter((t) => t.title.toLowerCase().includes(q)) : threads;
  }, [threads, historySearch]);

  const persistThreads = useCallback((next: ChatThread[]) => {
    setThreads(next);
    void OPFSDiskVault.writeJson(OPFS_HISTORY_FILE, next.slice(0, 40));
  }, []);

  const appendTurnToActive = useCallback(
    (turn: ChatTurn, maybeTitle?: string) => {
      setThreads((prev) => {
        const targetId = activeThreadId || prev[0]?.id;
        const next = prev.map((t) => {
          if (t.id !== targetId) return t;
          const nextTitle =
            t.turns.length === 0 && maybeTitle ? maybeTitle.slice(0, 42) : t.title;
          return {
            ...t,
            title: nextTitle,
            updatedAt: Date.now(),
            turns: [...t.turns, turn],
          };
        });
        void OPFSDiskVault.writeJson(OPFS_HISTORY_FILE, next.slice(0, 40));
        return next;
      });
      window.setTimeout(() => {
        scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 35);
    },
    [activeThreadId]
  );

  const patchTurnInActive = useCallback(
    (turnId: string, patch: Partial<ChatTurn>, persistNow = false) => {
      setThreads((prev) => {
        const targetId = activeThreadId || prev[0]?.id;
        const next = prev.map((t) => {
          if (t.id !== targetId) return t;
          return {
            ...t,
            updatedAt: Date.now(),
            turns: t.turns.map((turn) => (turn.id === turnId ? { ...turn, ...patch } : turn)),
          };
        });
        if (persistNow) {
          void OPFSDiskVault.writeJson(OPFS_HISTORY_FILE, next.slice(0, 40));
        }
        return next;
      });
    },
    [activeThreadId]
  );

  const handleCopyCode = (id: string, code: string) => {
    void navigator.clipboard?.writeText(code);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleUpdateVoice = (patch: Partial<VoiceSpeechSettings>) => {
    const updated = VoiceAndSpeechSelector.updateSettings(patch);
    setVoiceSettings(updated);
  };

  const handleNewChat = () => {
    const fresh = makeThread(isRtl ? 'محادثة جديدة' : 'New chat');
    persistThreads([fresh, ...threads]);
    setActiveThreadId(fresh.id);
    setStatusNotice('');
  };

  const handleCommitRename = (id: string) => {
    const clean = renameDraft.trim();
    if (clean) {
      persistThreads(threads.map((t) => (t.id === id ? { ...t, title: clean } : t)));
    }
    setRenamingId(null);
    setRenameDraft('');
  };

  const handleDeleteThread = (id: string) => {
    const remaining = threads.filter((t) => t.id !== id);
    if (remaining.length === 0) {
      const fresh = makeThread(isRtl ? 'محادثة جديدة' : 'New chat');
      persistThreads([fresh]);
      setActiveThreadId(fresh.id);
    } else {
      persistThreads(remaining);
      if (activeThreadId === id) setActiveThreadId(remaining[0].id);
    }
  };

  const handleProcessDroppedFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const arr = Array.from(fileList).slice(0, 6);
      if (arr.length === 0) return;
      const results: AnalyzedChatAttachment[] = [];
      for (const file of arr) {
        const analyzed = await UniversalChatFileRouter.analyzeFile(file);
        results.push(analyzed);
        if (analyzed.identityLockedId) setActiveIdentityId(analyzed.identityLockedId);
        if (analyzed.artifactId) {
          const doc = LiveArtifactStudio.getActive();
          if (doc) {
            setArtifactTitle(doc.title);
            setArtifactContent(doc.content);
            setShowArtifactRail(true);
          }
        }
      }
      setPendingAttachments((prev) => [...prev, ...results].slice(0, 8));
      setStatusNotice(
        isRtl
          ? `تم تحليل ${results.length} ملف محلياً بنجاح`
          : `Analyzed ${results.length} file${results.length === 1 ? '' : 's'} locally`
      );
    },
    [isRtl]
  );

  const handleRunImageGeneration = useCallback(
    async (promptToUse: string, isEdit = false, existingTurnId?: string) => {
      const clean = promptToUse.trim();
      if (!clean) return;
      setThinking(true);
      const targetTurnId = existingTurnId || `imgmsg_${Date.now().toString(36)}`;
      if (!existingTurnId) {
        appendTurnToActive(
          {
            id: targetTurnId,
            role: 'assistant',
            timestamp: Date.now(),
            text: '',
          },
          clean
        );
      }
      try {
        await HardwareTierAutoGuard.probeAndLockTier({ skipLocalhostProbe: true });
        const artifact = await TitanImageForge.generate({
          prompt: clean,
          mode: imageMode,
          controlNet,
          overlayText,
          identityId: activeIdentityId,
          width: 1024,
          height: 1024,
          locale: chatLang,
          upscale4K,
        });
        const caption = isEdit
          ? isRtl
            ? `تم تطبيق التعديل السحري على (${artifact.maskStrokesApplied}) مناطق مقنّعة وتفريغ VRAM إلى 0 MB.`
            : `Applied Magic Edit (${artifact.maskStrokesApplied} masked region${artifact.maskStrokesApplied === 1 ? '' : 's'}) and flushed GPU VRAM to 0 MB.`
          : isRtl
            ? `تم إنشاء الصورة: **${clean}**`
            : `Generated image for **${clean}**`;

        patchTurnInActive(
          targetTurnId,
          {
            text: caption,
            meta: `${artifact.route.engineSelected} · QA ${artifact.qa.score}/100 · ${artifact.width}×${artifact.height}`,
            image: artifact,
          },
          true
        );

        if (isEdit) {
          PixelMaskEditor.clearMask();
          setMaskCount(0);
          setEditingImageId(null);
        }
        setStatusNotice(
          isRtl
            ? `تم توليد الصورة (${artifact.route.steps} خطوات) · VRAM = 0 MB`
            : `Image generated (${artifact.route.steps} steps) · VRAM flushed clean`
        );
      } finally {
        setThinking(false);
      }
    },
    [activeIdentityId, appendTurnToActive, chatLang, controlNet, imageMode, isRtl, overlayText, patchTurnInActive, upscale4K]
  );

  const handleDownloadGeneratedImage = async (img: GeneratedImageArtifact) => {
    const safeName = (img.prompt || 'titan-forge-image')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'titan-forge-image';
    if (img.dataUrl.startsWith('data:')) {
      const a = document.createElement('a');
      a.href = img.dataUrl;
      a.download = `${safeName}.png`;
      a.click();
      return;
    }
    try {
      const res = await fetch(img.dataUrl);
      if (res.ok) {
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objUrl;
        a.download = `${safeName}.jpg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
        return;
      }
    } catch {
      // fall through to direct anchor link
    }
    const a = document.createElement('a');
    a.href = img.dataUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.download = `${safeName}.jpg`;
    a.click();
  };

  const handleSendMessage = async () => {
    const clean = input.trim();
    if ((!clean && pendingAttachments.length === 0) || thinking) return;

    const currentAttachments = pendingAttachments.slice();
    const effectivePrompt =
      clean ||
      `Analyze attached file${currentAttachments.length > 1 ? 's' : ''}: ${currentAttachments.map((a) => a.name).join(', ')}`;

    const priorHistory: ChatTurnMessage[] = (activeThread?.turns || [])
      .filter((t) => (t.role === 'user' || t.role === 'assistant') && t.text.trim().length > 0)
      .map((t) => ({ role: t.role, content: t.text }));

    const userTurn: ChatTurn = {
      id: `usr_${Date.now().toString(36)}`,
      role: 'user',
      text: effectivePrompt,
      timestamp: Date.now(),
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
    };

    appendTurnToActive(userTurn, effectivePrompt);
    setInput('');
    setPendingAttachments([]);

    if (isChatImageRequest(effectivePrompt)) {
      const resolvedImagePrompt = resolveImageGenerationPrompt(effectivePrompt, priorHistory);
      const imageTurnId = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      appendTurnToActive({
        id: imageTurnId,
        role: 'assistant',
        text: '',
        timestamp: Date.now(),
      });
      await handleRunImageGeneration(resolvedImagePrompt, Boolean(editingImageId), imageTurnId);
      return;
    }

    const assistantTurnId = `ast_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const showBuilderPortal = DynamicDepthReasoner.isBuilderBrainstormIntent(effectivePrompt);

    appendTurnToActive({
      id: assistantTurnId,
      role: 'assistant',
      text: '',
      timestamp: Date.now(),
      showBuilderPortal,
    });

    const controller = new AbortController();
    activeAbortRef.current = controller;
    setThinking(true);

    try {
      const attachmentsSummary =
        currentAttachments.length > 0
          ? currentAttachments.map((a) => `- ${a.name}: ${a.summary}`).join('\n')
          : '';

      const conversationMessages: ChatTurnMessage[] = [
        ...priorHistory,
        { role: 'user', content: effectivePrompt },
      ];

      const streamed = await EndlockLiveChatEngine.streamChatResponse({
        messages: conversationMessages,
        locale: chatLang,
        attachmentsSummary,
        deepThink: useWarRoom,
        signal: controller.signal,
        onToken: (fullSoFar) => {
          patchTurnInActive(assistantTurnId, { text: fullSoFar }, false);
        },
      });

      const finalText =
        streamed.text.trim() ||
        (isRtl ? 'لم يكتمل الرد — جرّب إعادة الإرسال.' : 'Response stopped.');
      patchTurnInActive(assistantTurnId, { text: finalText }, true);

      HolographicMemoryVault.addWorkingTurn('user', effectivePrompt);
      HolographicMemoryVault.addWorkingTurn('assistant', finalText);
      await HolographicMemoryVault.commitEpisode(
        effectivePrompt.slice(0, 48),
        finalText.slice(0, 180)
      );

      if (currentAttachments.length > 0) {
        const updatedDoc = LiveArtifactStudio.upsertArtifact({
          title: artifactTitle,
          kind: 'spec',
          content: finalText,
        });
        setArtifactContent(updatedDoc.content);
      }

      if (voiceSettings.autoSpeak && voiceSettings.engine !== 'off_mute' && finalText) {
        VoiceAndSpeechSelector.speakReply(finalText, chatLang);
      }
    } finally {
      activeAbortRef.current = null;
      setThinking(false);
    }
  };

  const handleRunPython = () => {
    const res = OmniActionSandbox.runSandboxedPythonMath(pythonExpr);
    appendTurnToActive({
      id: `py_${Date.now().toString(36)}`,
      role: 'assistant',
      timestamp: Date.now(),
      text: res.ok
        ? `\`\`\`python\n# WasmPythonVerifier (${res.elapsedMs}ms)\nresult = ${res.expression}\n# => ${res.result}\n\`\`\``
        : isRtl
        ? 'تعذر تحليل التعبير الرياضي.'
        : 'Unable to parse numeric expression.',
      meta: `WasmPythonVerifier · ${res.elapsedMs}ms`,
      pythonOutput: res.ok ? String(res.result) : 'ERROR',
    });
  };

  const handleExportThreadFile = (format: 'pdf' | 'xlsx' | 'docx') => {
    const rows = (activeThread?.turns || []).map((t, i) => ({
      Turn: i + 1,
      Role: t.role,
      Content: t.text.slice(0, 160),
    }));
    const exp = OmniActionSandbox.generateStructuredExport(
      format,
      activeThread?.title || 'Endlock_Chat',
      rows.length > 0 ? rows : [{ Turn: 1, Role: 'system', Content: 'Empty chat' }]
    );
    const blob = new Blob([exp.payloadText], { type: exp.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exp.filename;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice(`${isRtl ? 'تم تصدير' : 'Exported'} ${exp.filename}`);
  };

  const handleSearchMemory = () => {
    const hits = HolographicMemoryVault.searchAllTiers(memoryQuery);
    setStatusNotice(
      `HolographicMemory: T1=${hits.workingHits.length} · T2=${hits.timelineHits.length} · T3=${hits.entityHits.length} · Vector=${hits.vectorHits.length}`
    );
  };

  const handleSaveMetaRule = async () => {
    const clean = metaRuleDraft.trim();
    if (!clean) return;
    const rule = await MetaSkillLearner.learnCorrection(chatLang, clean);
    setMetaRuleDraft('');
    setStatusNotice(`MetaSkillLearner saved rule ${rule.id} to OPFS`);
  };

  const handleTriggerSentinelAndTwin = () => {
    const w = AmbientSentinelDaemon.registerWatcher({
      category: 'zatca_sales',
      label: isRtl ? 'هدف مبيعات ZATCA' : 'Daily ZATCA Target',
      thresholdValue: 5000,
      operator: '>=',
    });
    const ev = AmbientSentinelDaemon.evaluateSample(w.id, 5420);
    const twin = DigitalTwinSimulator.simulateFivePaths(activeThread?.title || 'Launch Strategy');
    const pkt = SwarmMindNetwork.packEncryptedSkillPacket({
      skillId: 'endlock_chat_skill',
      domain: 'general',
      schemaKeys: ['memory', 'reasoning', 'locale'],
      privateChatText: input || 'PRIVATE_USER_CHAT',
    });
    GhostHandsOperator.queueStep({
      action: 'read',
      selector: '#chat-stream',
      description: 'Inspect chat artifact state',
      approvedByUser: true,
    });
    GhostHandsOperator.executeApprovedNext();
    setStatusNotice(
      `Sentinel=${ev?.triggered ? 'ALERT' : 'OK'} · DigitalTwin=${twin.paths.length} paths · Swarm=${pkt.byteLength}B (0 chat leak)`
    );
  };

  const handleToggleOmniSense = () => {
    const next = !omniSenseOn;
    setOmniSenseOn(next);
    if (next) {
      OmniSenseLive.engage(chatLang);
      setStatusNotice(isRtl ? 'تم تفعيل OmniSenseLive (صوت + رؤية)' : 'OmniSenseLive active (Voice + 30 FPS Vision)');
    } else {
      VoiceAndSpeechSelector.stop();
      setStatusNotice(isRtl ? 'تم إيقاف OmniSenseLive' : 'OmniSenseLive paused');
    }
  };

  const handleAttachRefs = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const names = Array.from(files).slice(0, 4).map((f) => f.name);
    setRefNames(names);
    const locked = await SubjectIdentityVault.lockIdentity({
      label: names[0].replace(/\.[^.]+$/, ''),
      kind: 'product',
      referenceNames: names,
    });
    setActiveIdentityId(locked.id);
    setStatusNotice(`Identity locked (${locked.refCount} ref${locked.refCount === 1 ? '' : 's'}) in ${locked.extractedMs}ms`);
  };

  const handleToggleMic = () => {
    if (listeningMic) {
      setListeningMic(false);
      return;
    }
    const w = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : null;
    const SR = (w?.SpeechRecognition || w?.webkitSpeechRecognition) as
      | (new () => {
          lang: string;
          interimResults: boolean;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
        })
      | undefined;
    if (!SR) {
      setStatusNotice(
        isRtl
          ? 'الميكروفون غير متاح في هذا المتصفح — يمكنك استخدام الكتابة ومحدد الصوت.'
          : 'Browser speech capture unavailable — type or use TTS playback.'
      );
      return;
    }
    try {
      const rec = new SR();
      rec.lang = OmniVoiceLiveBridge.getProfile(chatLang).bcp47;
      rec.interimResults = false;
      rec.onresult = (evt) => {
        const spoken = evt.results?.[0]?.[0]?.transcript || '';
        if (spoken) setInput((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
      };
      rec.onerror = () => setListeningMic(false);
      rec.onend = () => setListeningMic(false);
      setListeningMic(true);
      rec.start();
    } catch {
      setListeningMic(false);
    }
  };

  const handlePortalForward = async (text: string, targetMode: 'game' | 'app') => {
    const bundle = await MindToBuilderPortal.transferSpecToBuilder({
      title: activeThread?.title || 'Endlock Chat Build',
      conversationOrSpec: text,
      targetMode,
    });
    SmartGPUArbiter.flushVRAMBeforePlay();
    onSendToBuilder(bundle.promptToCompile, targetMode);
  };

  const handleExportImageAsset = (img: GeneratedImageArtifact, kind: BuilderAssetExportKind) => {
    const exp = AestheticQualityJudge.buildAssetExportPayload({
      imageId: img.id,
      title: img.prompt.slice(0, 36),
      kind,
      dataUrl: img.dataUrl,
    });
    onSendToBuilder(exp.promptInjection, exp.targetMode);
  };

  const recordMaskPointer = (e: React.MouseEvent<HTMLDivElement>, imgId: string, kind: 'sam_click' | 'brush') => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xNorm = (e.clientX - rect.left) / Math.max(1, rect.width);
    const yNorm = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (kind === 'sam_click') {
      PixelMaskEditor.segmentAtClick(xNorm, yNorm);
    } else {
      PixelMaskEditor.addPoint({ xNorm, yNorm, radiusNorm: 0.08, kind: 'brush' });
    }
    setMaskCount(PixelMaskEditor.getMaskPoints().length);
    setEditingImageId(imgId);
  };

  const hwProfile = HardwareTierAutoGuard.getProfile();
  const fontClass = isRtl
    ? 'font-[Cairo,Noto_Sans_Arabic,Plus_Jakarta_Sans,system-ui,sans-serif]'
    : 'font-[Plus_Jakarta_Sans,system-ui,sans-serif]';

  return (
    <div
      className={`relative flex min-h-0 flex-1 overflow-hidden bg-[var(--studio-bg)] text-[var(--studio-text)] ${fontClass}`}
      dir={isRtl ? 'rtl' : 'ltr'}
      onDragOver={(e) => {
        e.preventDefault();
        if (!draggingFiles) setDraggingFiles(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingFiles(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingFiles(false);
        if (e.dataTransfer?.files?.length) {
          void handleProcessDroppedFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Full Drag-and-Drop Overlay */}
      {draggingFiles && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm">
          <div className="rounded-2xl border-2 border-dashed border-[var(--studio-accent)] bg-[var(--studio-surface)] px-8 py-6 text-center shadow-xl">
            <Upload size={26} className="mx-auto mb-2 text-[var(--studio-accent)]" />
            <div className="text-sm font-semibold text-[var(--studio-text)]">
              {isRtl ? 'أفلت أي ملف هنا للتحليل المحلي الفوري' : 'Drop any file here for instant local analysis'}
            </div>
            <div className="mt-1 text-xs text-[var(--studio-text-muted)]">
              PNG · JPG · PDF · DOCX · XLSX · CSV · JS · PY · GLB · MP3 · WAV
            </div>
          </div>
        </div>
      )}

      {/* Collapsible OPFS Chat History Sidebar (Unified Homepage & App Builder Palette) */}
      <aside
        className={`flex shrink-0 flex-col border-e border-[var(--studio-border)] bg-[var(--studio-surface)] transition-all duration-150 ${
          sidebarOpen ? 'w-64' : 'w-0 overflow-hidden border-e-0'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--studio-border)] px-3 py-3">
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--studio-accent)] px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[var(--studio-accent-hover)]"
          >
            <Plus size={13} />
            <span>{isRtl ? 'محادثة جديدة' : 'New chat'}</span>
          </button>
        </div>

        <div className="px-3 py-2">
          <input
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
            placeholder={isRtl ? 'بحث في السجل...' : 'Search history...'}
            className="w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-[var(--studio-text)] placeholder:text-[var(--studio-text-muted)] focus:border-[var(--studio-accent)] focus:outline-none"
          />
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-3">
          {filteredThreads.map((t) => {
            const active = t.id === activeThread?.id;
            return (
              <div
                key={t.id}
                onClick={() => setActiveThreadId(t.id)}
                className={`group flex cursor-pointer items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border border-[var(--studio-accent-border)] bg-[var(--studio-accent-soft)] text-[var(--studio-accent)]'
                    : 'text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]'
                }`}
              >
                {renamingId === t.id ? (
                  <input
                    value={renameDraft}
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => handleCommitRename(t.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCommitRename(t.id);
                      if (e.key === 'Escape') setRenamingId(null);
                    }}
                    className="min-w-0 flex-1 rounded border border-[var(--studio-accent)] bg-white px-1.5 py-0.5 text-xs text-[var(--studio-text)] focus:outline-none"
                  />
                ) : (
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                )}
                <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    type="button"
                    aria-label="Rename thread"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRenamingId(t.id);
                      setRenameDraft(t.title);
                    }}
                    className="hover:text-[var(--studio-accent)]"
                  >
                    <Pencil size={11} />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete thread"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteThread(t.id);
                    }}
                    className="hover:text-rose-600"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-[var(--studio-border)] bg-[var(--studio-bg)]/60 px-3 py-2.5 text-[11px] text-[var(--studio-text-muted)] tabular-nums">
          <div className="truncate font-semibold text-[var(--studio-text)]">
            {modelProgress.status === 'ready'
              ? `${modelProgress.modelId.split('-MLC')[0]} · WebGPU Ready`
              : modelProgress.status === 'downloading'
                ? `Caching WebGPU ${modelProgress.progressPct}% · Live LLM`
                : 'Titan Mind · Live Zero-Key LLM'}
          </div>
          <div>
            Tier {hwProfile.tier} ({hwProfile.modelParamRange})
          </div>
        </div>
      </aside>

      {/* Main Workspace Column */}
      <div className="flex min-h-0 flex-1 flex-col bg-[var(--studio-bg)]">
        {/* Clean Header Bar */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-[var(--studio-border)] bg-[var(--studio-surface)]/95 px-4 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle history sidebar"
              className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1.5 text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]"
            >
              {sidebarOpen ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
            </button>
            <div className="whitespace-nowrap text-sm font-bold text-[var(--studio-text)]">
              {isRtl ? 'إندلوك شات — Titan Mind' : 'Endlock Chat'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <select
              value={chatLang}
              onChange={(e) => setChatLang(e.target.value as HybridLangCode)}
              aria-label="Language"
              className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--studio-text)] focus:border-[var(--studio-accent)] focus:outline-none"
            >
              {LANG_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowVoiceMenu((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
            >
              <Volume2 size={12} />
              <span>{voiceSettings.engine === 'off_mute' ? 'Muted' : 'Voice & TTS'}</span>
            </button>

            <button
              type="button"
              onClick={() => setUseWarRoom((v) => !v)}
              title={isRtl ? 'وضع التفكير العميق ومجلس التحليل' : 'Deep Think mode'}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors ${
                useWarRoom
                  ? 'border-[var(--studio-accent-border)] bg-[var(--studio-accent-soft)] text-[var(--studio-accent)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]'
              }`}
            >
              <ShieldCheck size={12} />
              <span>{isRtl ? 'تفكير عميق' : 'Deep Think'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleOmniSense}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors ${
                omniSenseOn
                  ? 'border-[var(--studio-accent-border)] bg-[var(--studio-accent-soft)] text-[var(--studio-accent)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]'
              }`}
            >
              <Eye size={12} />
              <span>Sense</span>
            </button>

            <button
              type="button"
              onClick={() => setShowToolsBar((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors ${
                showToolsBar
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]'
              }`}
            >
              <Code2 size={12} />
              <span>Tools</span>
            </button>

            <button
              type="button"
              onClick={() => setShowImagePanel((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors ${
                showImagePanel
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]'
              }`}
            >
              <ImageIcon size={12} />
              <span>{isRtl ? 'الصور' : 'Image Forge'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!showGroupRoom && !roomState) {
                  CoBrainChatMesh.createOrJoinRoom(undefined, roomDisplayName);
                }
                setShowGroupRoom((v) => !v);
              }}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors ${
                showGroupRoom || roomState
                  ? 'border-indigo-300 bg-[var(--studio-accent-soft)] text-[var(--studio-accent)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]'
              }`}
            >
              <Users size={12} />
              <span>{isRtl ? 'غرفة جماعية' : 'Group Room / Co-Build'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowArtifactRail((v) => !v)}
              aria-label="Toggle Live Artifact Canvas"
              className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1.5 text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]"
            >
              {showArtifactRail ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
            </button>
          </div>

          {/* Voice & Speech Engine Picker Popover */}
          {showVoiceMenu && (
            <div className="absolute end-4 top-12 z-40 w-80 space-y-3 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-4 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  {isRtl ? 'إعدادات الصوت ومحرك النطق' : 'Voice & Speech Engine Picker'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowVoiceMenu(false)}
                  className="text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[var(--studio-text-muted)]">
                  {isRtl ? 'محرك النطق (TTS Engine)' : 'TTS Engine'}
                </label>
                <select
                  value={voiceSettings.engine}
                  onChange={(e) => handleUpdateVoice({ engine: e.target.value as TtsEngineId })}
                  className="w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-[var(--studio-text)]"
                >
                  {TTS_ENGINE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[var(--studio-text-muted)]">
                  {isRtl ? 'الشخصية والنبرة' : 'Voice Persona & Tone'}
                </label>
                <select
                  value={voiceSettings.persona}
                  onChange={(e) => handleUpdateVoice({ persona: e.target.value as VoicePersonaId })}
                  className="w-full rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-[var(--studio-text)]"
                >
                  {VOICE_PERSONA_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {isRtl ? p.labelAr : p.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--studio-text-muted)] tabular-nums">
                  <span>{isRtl ? 'السرعة' : 'Speed'}</span>
                  <span>{voiceSettings.speed.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.5}
                  step={0.05}
                  value={voiceSettings.speed}
                  onChange={(e) => handleUpdateVoice({ speed: Number(e.target.value) })}
                  className="w-full accent-[var(--studio-accent)]"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[var(--studio-text)]">
                  <input
                    type="checkbox"
                    checked={voiceSettings.autoSpeak}
                    onChange={(e) => handleUpdateVoice({ autoSpeak: e.target.checked })}
                    className="accent-[var(--studio-accent)]"
                  />
                  <span>{isRtl ? 'قراءة الردود تلقائياً' : 'Auto-speak replies'}</span>
                </label>
                <button
                  type="button"
                  onClick={() => VoiceAndSpeechSelector.stop()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2 py-1 text-[11px] font-semibold text-[var(--studio-text)] hover:bg-slate-200"
                >
                  <Square size={10} />
                  <span>Stop</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* CoBrainChatMesh — Live Group Room / Co-Build Panel */}
        {showGroupRoom && (
          <div className="border-b border-[var(--studio-border)] bg-[var(--studio-surface)] px-4 py-3">
            <div className="mx-auto max-w-4xl space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[var(--studio-text)]">
                    <Users size={13} className="text-[var(--studio-accent)]" />
                    <span>{isRtl ? 'غرفة Co-Build الجماعية' : 'Group Room / Co-Build'}</span>
                  </span>
                  {roomState && (
                    <>
                      <span className="rounded-full border border-indigo-200 bg-[var(--studio-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--studio-accent)]">
                        {roomState.roomId}
                      </span>
                      <span className="text-[11px] text-[var(--studio-text-muted)]">
                        {roomState.peers.length}/{roomState.maxCapacity} peers ·{' '}
                        {roomState.topology === '2hop_super_peer_tree' ? '2-hop Super-Peer Tree' : 'Direct P2P'} · $0 server
                      </span>
                      {roomState.electedHostPeerId && (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          AI Host:{' '}
                          {roomState.electedHostPeerId === CoBrainChatMesh.localPeerId
                            ? isRtl
                              ? 'هذا الجهاز (الأعلى GPU)'
                              : 'This device (Top GPU)'
                            : roomState.peers.find((p) => p.peerId === roomState.electedHostPeerId)?.displayName ||
                              roomState.electedHostPeerId.slice(0, 10)}
                        </span>
                      )}
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {roomState && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator !== 'undefined' && navigator.clipboard) {
                            void navigator.clipboard.writeText(roomState.shareUrl);
                            setRoomLinkCopied(true);
                            setTimeout(() => setRoomLinkCopied(false), 1800);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
                      >
                        {roomLinkCopied ? <Check size={11} /> : <Copy size={11} />}
                        <span>{roomLinkCopied ? 'Copied!' : isRtl ? 'نسخ رابط الغرفة' : 'Copy Room Link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => CoBrainChatMesh.syncArtifact(artifactTitle, artifactContent)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--studio-accent-border)] bg-[var(--studio-accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--studio-accent)] hover:bg-indigo-100"
                      >
                        <Layers size={11} />
                        <span>{isRtl ? 'مزامنة المشروع' : 'Sync Artifact'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => CoBrainChatMesh.leaveRoom()}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        {isRtl ? 'مغادرة' : 'Leave'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowGroupRoom(false)}
                    className="rounded-lg p-1 text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]"
                    aria-label="Close group room panel"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>

              {!roomState ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={roomDisplayName}
                    onChange={(e) => setRoomDisplayName(e.target.value)}
                    placeholder={isRtl ? 'اسمك' : 'Your display name'}
                    className="w-36 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-[var(--studio-text)]"
                  />
                  <input
                    value={roomJoinCode}
                    onChange={(e) => setRoomJoinCode(e.target.value)}
                    placeholder={isRtl ? 'رمز الغرفة (اختياري)' : 'Room code (optional)'}
                    className="w-44 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-[var(--studio-text)]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      CoBrainChatMesh.createOrJoinRoom(roomJoinCode || undefined, roomDisplayName)
                    }
                    className="rounded-lg bg-[var(--studio-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--studio-accent-hover)]"
                  >
                    {roomJoinCode.trim()
                      ? isRtl
                        ? 'انضم للغرفة'
                        : 'Join Room'
                      : isRtl
                        ? 'إنشاء غرفة جديدة'
                        : 'Create Room'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] p-2.5 text-xs">
                    {roomState.messages.length === 0 && !roomState.activeAiText ? (
                      <p className="text-[var(--studio-text-muted)]">
                        {isRtl
                          ? 'شارك رابط الغرفة مع فريقك. اكتب @Endlock أو @Titan ليرد الجهاز الأعلى GPU مرة واحدة للجميع.'
                          : 'Share the room link to collaborate across tabs/peers. Tag @Endlock or @Titan and the highest-GPU peer answers once and broadcasts <2KB chunks to everyone.'}
                      </p>
                    ) : (
                      roomState.messages.map((m) => (
                        <div key={m.id} className="rounded-lg bg-[var(--studio-surface)] px-2.5 py-1.5 border border-[var(--studio-border)]/70">
                          <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--studio-text-muted)]">
                            <span className="font-semibold text-[var(--studio-text)]">{m.senderName}</span>
                            <span>{m.kind === 'ai_reply' ? 'SingleHostInference' : m.kind}</span>
                          </div>
                          <p className="mt-0.5 whitespace-pre-wrap text-xs text-[var(--studio-text)]">{m.text}</p>
                        </div>
                      ))
                    )}
                    {roomState.activeAiText && (
                      <div className="rounded-lg border border-indigo-200 bg-[var(--studio-accent-soft)] px-2.5 py-1.5">
                        <div className="text-[10px] font-semibold text-[var(--studio-accent)]">
                          Endlock Chat (streaming &lt;2KB chunks from top GPU host...)
                        </div>
                        <p className="mt-0.5 whitespace-pre-wrap text-xs text-[var(--studio-text)]">
                          {roomState.activeAiText}
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={roomInput}
                      onChange={(e) => setRoomInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          if (roomInput.trim()) {
                            void CoBrainChatMesh.sendMessage({ text: roomInput, locale: chatLang });
                            setRoomInput('');
                          }
                        }
                      }}
                      placeholder={
                        isRtl
                          ? 'أرسل رسالة للغرفة أو اكتب @Endlock لسؤال الذكاء...'
                          : 'Message room (tag @Endlock or @Titan for shared AI answer)...'
                      }
                      className="min-w-0 flex-1 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-1.5 text-xs text-[var(--studio-text)]"
                    />
                    <button
                      type="button"
                      onClick={() => setRoomInput((prev) => (prev.includes('@Endlock') ? prev : `@Endlock ${prev}`))}
                      className="rounded-lg border border-[var(--studio-accent-border)] bg-[var(--studio-accent-soft)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--studio-accent)] hover:bg-indigo-100"
                    >
                      @Endlock
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (roomInput.trim()) {
                          void CoBrainChatMesh.sendMessage({ text: roomInput, locale: chatLang });
                          setRoomInput('');
                        }
                      }}
                      className="rounded-lg bg-[var(--studio-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--studio-accent-hover)]"
                    >
                      {isRtl ? 'إرسال' : 'Send'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* System 2 Tools Drawer */}
        {showToolsBar && (
          <div className="space-y-2 border-b border-[var(--studio-border)] bg-[var(--studio-surface)] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={reasoningDepth}
                onChange={(e) => setReasoningDepth(e.target.value as 'auto' | ReasoningDepthMode)}
                className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs text-[var(--studio-text)]"
              >
                <option value="auto">Auto (Smart Depth)</option>
                <option value="reflex_fast">Fast Reply (&lt;100ms)</option>
                <option value="structured_analysis">Structured Analysis</option>
                <option value="mcts_deep_graph">Deep Think</option>
              </select>
              <input
                value={pythonExpr}
                onChange={(e) => setPythonExpr(e.target.value)}
                className="w-40 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 font-mono text-xs text-[var(--studio-text)] tabular-nums"
                placeholder="250 * 1.15"
              />
              <button
                type="button"
                onClick={handleRunPython}
                className="whitespace-nowrap rounded-xl bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Run Python
              </button>
              {(['pdf', 'xlsx', 'docx'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => handleExportThreadFile(fmt)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 font-medium text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
                >
                  <Download size={11} />
                  <span>.{fmt.toUpperCase()}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={handleTriggerSentinelAndTwin}
                className="whitespace-nowrap rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 font-medium text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
              >
                Run Sentinel / Twin / Swarm
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={memoryQuery}
                onChange={(e) => setMemoryQuery(e.target.value)}
                placeholder="Search 3-tier OPFS memory..."
                className="w-48 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs text-[var(--studio-text)]"
              />
              <button
                type="button"
                onClick={handleSearchMemory}
                className="whitespace-nowrap rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 font-medium text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
              >
                Search Memory
              </button>
              <input
                value={metaRuleDraft}
                onChange={(e) => setMetaRuleDraft(e.target.value)}
                placeholder="Save permanent rule (MetaSkillLearner)..."
                className="min-w-[180px] flex-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs text-[var(--studio-text)]"
              />
              <button
                type="button"
                onClick={() => void handleSaveMetaRule()}
                className="whitespace-nowrap rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 font-medium text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
              >
                Learn Rule
              </button>
              <input
                value={byokLabel}
                onChange={(e) => setByokLabel(e.target.value)}
                placeholder="Model / Provider (optional)"
                className="w-36 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs text-[var(--studio-text)]"
              />
              <input
                type="password"
                value={byokKey}
                onChange={(e) => setByokKey(e.target.value)}
                placeholder="Optional session key"
                className="w-36 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs text-[var(--studio-text)]"
              />
              <input
                value={byokEndpoint}
                onChange={(e) => setByokEndpoint(e.target.value)}
                placeholder="OpenAI-compatible endpoint"
                className="w-48 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs text-[var(--studio-text)]"
              />
              <button
                type="button"
                onClick={() => {
                  const hasKey = Boolean(byokKey.trim());
                  const res = SovereignHybridRouter.setOptionalByokSlot(
                    byokLabel || 'BYOK OpenAI-Compatible',
                    hasKey,
                    hasKey
                      ? {
                          endpoint: byokEndpoint.trim(),
                          apiKey: byokKey.trim(),
                          model: byokLabel.trim() || 'gpt-4o-mini',
                        }
                      : undefined
                  );
                  setStatusNotice(`Router lane: ${res.lane}`);
                }}
                className="whitespace-nowrap rounded-xl bg-[var(--studio-accent)] px-3 py-1 font-semibold text-white hover:bg-[var(--studio-accent-hover)]"
              >
                Set Router
              </button>
            </div>
          </div>
        )}

        {/* Inline 8-Stage TitanImageForge Controls Drawer */}
        {showImagePanel && (
          <div className="space-y-2 border-b border-[var(--studio-border)] bg-[var(--studio-surface)] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder={
                  isRtl
                    ? 'صف الصورة أو التعديل السحري...'
                    : 'Describe any picture to generate (e.g. a monkey eating a blue banana)...'
                }
                className="min-w-[220px] flex-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-1.5 text-xs text-[var(--studio-text)] placeholder:text-[var(--studio-text-muted)]"
              />
              <select
                value={imageMode}
                onChange={(e) => setImageMode(e.target.value as DiffusionQualityMode)}
                className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-[var(--studio-text)]"
              >
                <option value="fast">Fast (4-step)</option>
                <option value="ultra">Ultra (FLUX)</option>
              </select>
              <select
                value={controlNet}
                onChange={(e) => setControlNet(e.target.value as ControlNetMode)}
                className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1.5 text-xs text-[var(--studio-text)]"
              >
                <option value="none">ControlNet: Off</option>
                <option value="depth">Depth Map</option>
                <option value="canny">Canny Edges</option>
                <option value="openpose">OpenPose</option>
              </select>
              <button
                type="button"
                disabled={thinking || !imagePrompt.trim()}
                onClick={() => void handleRunImageGeneration(imagePrompt, Boolean(editingImageId))}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--studio-accent)] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[var(--studio-accent-hover)] disabled:opacity-50"
              >
                <Wand2 size={13} />
                <span>{editingImageId ? (isRtl ? 'تطبيق التعديل' : 'Apply Edit') : isRtl ? 'توليد' : 'Generate'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                value={overlayText}
                onChange={(e) => setOverlayText(e.target.value)}
                placeholder={isRtl ? 'نص متصل (عربي / EN)...' : 'Poster text (AR/EN)...'}
                className="w-52 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs text-[var(--studio-text)]"
              />
              <button
                type="button"
                onClick={() => refPhotoInputRef.current?.click()}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1 text-xs font-medium text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
              >
                <Upload size={12} />
                <span>{refNames.length > 0 ? `${refNames.length} Ref Locked` : 'Identity Refs (1–4)'}</span>
              </button>
              <input
                ref={refPhotoInputRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleAttachRefs(e.target.files)}
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--studio-text)]">
                <input
                  type="checkbox"
                  checked={upscale4K}
                  onChange={(e) => setUpscale4K(e.target.checked)}
                  className="accent-[var(--studio-accent)]"
                />
                <span>4K Refiner</span>
              </label>
              {maskCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    PixelMaskEditor.clearMask();
                    setMaskCount(0);
                    setEditingImageId(null);
                  }}
                  className="font-semibold text-amber-700 hover:text-amber-800"
                >
                  Clear mask ({maskCount})
                </button>
              )}
            </div>
          </div>
        )}

        {/* Chat Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-4xl space-y-6">
            {(!activeThread || activeThread.turns.length === 0) && (
              <div className="space-y-5 py-12 text-center">
                <h1 className="text-2xl font-bold tracking-tight text-[var(--studio-text)] [text-wrap:balance]">
                  {isRtl ? 'كيف أقدر أساعدك اليوم؟' : 'How can I help you today?'}
                </h1>
                <p className="mx-auto max-w-xl text-sm leading-relaxed text-[var(--studio-text-muted)]">
                  {isRtl
                    ? 'اسأل أي سؤال، احصل على مساعدة في الدراسة والكتابة والبرمجة، أرفق ملفاً أو صورة للتحليل، أو أنشئ صوراً حقيقية بالذكاء الاصطناعي.'
                    : 'Ask anything, compare 2026 tools, get help with coding or study, drop files to analyze, or generate custom pictures right in chat.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {[
                    isRtl
                      ? 'ميسي ضد رونالدو — أعطني مقارنة واضحة'
                      : 'What is the best AI app where the AI writes the code for me?',
                    isRtl
                      ? 'ارسم قرد يأكل موزة زرقاء'
                      : 'Make me a monkey eating a blue banana',
                    isRtl
                      ? 'اكتب دالة TypeScript ذكية للبحث مع debounce'
                      : 'Messi vs Ronaldo — give me your honest opinion',
                  ].map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => setInput(starter)}
                      className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3.5 py-2 text-xs font-medium text-[var(--studio-text)] shadow-2xs transition-colors hover:border-[var(--studio-accent-border)] hover:bg-[var(--studio-accent-soft)] hover:text-[var(--studio-accent)]"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeThread?.turns.map((turn) => (
              <div
                key={turn.id}
                className={`space-y-2.5 ${
                  turn.role === 'user'
                    ? 'ms-auto max-w-2xl rounded-2xl border border-[var(--studio-accent-border)] bg-[var(--studio-accent-soft)] px-4 py-3 text-[var(--studio-text)] shadow-2xs'
                    : 'max-w-3xl rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-5 text-[var(--studio-text)] shadow-2xs'
                }`}
              >
                {turn.meta && (
                  <div className="text-[11px] font-medium text-[var(--studio-text-muted)] tabular-nums">
                    {turn.meta}
                  </div>
                )}

                {turn.attachments && turn.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {turn.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--studio-text)]"
                      >
                        <FileText size={12} />
                        <span>{att.name}</span>
                      </div>
                    ))}
                  </div>
                )}

                {turn.role === 'assistant' && !turn.text ? (
                  <div className="flex items-center gap-2 text-xs font-medium text-[var(--studio-text-muted)]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--studio-accent)]" />
                    <span>{isRtl ? 'جاري التوليد...' : 'Thinking...'}</span>
                  </div>
                ) : (
                  <MarkdownMessageBody text={turn.text} copiedId={copiedId} onCopy={handleCopyCode} />
                )}

                {/* Inline Generated Image Card + Download Button + Builder Asset Exports */}
                {turn.image && (
                  <div className="space-y-2.5 pt-1">
                    <div
                      onClick={(e) => recordMaskPointer(e, turn.image!.id, 'sam_click')}
                      onMouseDown={() => setMaskBrushDrawing(true)}
                      onMouseUp={() => setMaskBrushDrawing(false)}
                      onMouseLeave={() => setMaskBrushDrawing(false)}
                      onMouseMove={(e) => {
                        if (maskBrushDrawing) recordMaskPointer(e, turn.image!.id, 'brush');
                      }}
                      className="relative cursor-crosshair overflow-hidden rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)]"
                      title={
                        isRtl
                          ? 'اضغط لتحديد SAM أو اسحب بالفرشاة للتعديل السحري'
                          : 'Click for SAM mask or drag brush to paint Magic Edit mask'
                      }
                    >
                      <img
                        src={turn.image.dataUrl}
                        alt={turn.image.prompt}
                        onError={(e) => {
                          const el = e.currentTarget;
                          const backup = turn.image?.fallbackDataUrl;
                          if (backup && el.src !== backup) {
                            el.src = backup;
                          }
                        }}
                        className="block max-h-[420px] w-full select-none object-contain bg-slate-900/5"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleDownloadGeneratedImage(turn.image!)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--studio-accent)] px-3 py-1.5 font-semibold text-white shadow-xs hover:bg-[var(--studio-accent-hover)]"
                      >
                        <Download size={12} />
                        <span>{isRtl ? 'تحميل الصورة' : 'Download'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportImageAsset(turn.image!, 'pbr_texture')}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 font-medium text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
                      >
                        <Layers size={12} />
                        <span>Export 3D PBR Texture</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportImageAsset(turn.image!, 'game_sprite')}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 font-medium text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
                      >
                        <ArrowUpRight size={12} />
                        <span>Export Game Sprite</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportImageAsset(turn.image!, 'app_ui_asset')}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] px-2.5 py-1.5 font-medium text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
                      >
                        <ArrowUpRight size={12} />
                        <span>Export App UI Asset</span>
                      </button>
                    </div>
                  </div>
                )}

                {turn.role === 'assistant' && turn.text && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => VoiceAndSpeechSelector.speakReply(turn.text, chatLang)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs font-medium text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]"
                    >
                      <Volume2 size={12} />
                      <span>{isRtl ? 'استماع' : 'Listen'}</span>
                    </button>
                    {!turn.image && turn.showBuilderPortal && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handlePortalForward(turn.text, 'game')}
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
                        >
                          <ArrowUpRight size={12} />
                          <span>{isRtl ? 'إرسال لباني الألعاب' : 'Send to Game Builder'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handlePortalForward(turn.text, 'app')}
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--studio-text)] hover:bg-[var(--studio-surface-subtle)]"
                        >
                          <ArrowUpRight size={12} />
                          <span>{isRtl ? 'إرسال لباني التطبيقات' : 'Send to App Builder'}</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={scrollEndRef} />
          </div>
        </div>

        {/* Composer with Universal "+" / Paperclip Dropzone */}
        <div className="border-t border-[var(--studio-border)] bg-[var(--studio-surface)]/95 px-4 py-3 backdrop-blur-md">
          <div className="mx-auto max-w-4xl space-y-2">
            {statusNotice && (
              <div className="text-[11px] font-medium text-[var(--studio-text-muted)] tabular-nums">
                {statusNotice}
              </div>
            )}

            {pendingAttachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {pendingAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--studio-text)]"
                  >
                    <FileText size={12} />
                    <span className="max-w-[180px] truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAttachments((prev) => prev.filter((x) => x.id !== att.id))
                      }
                      className="text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-2 shadow-sm focus-within:border-[var(--studio-accent)] focus-within:ring-2 focus-within:ring-indigo-500/15">
              <button
                type="button"
                onClick={() => fileAttachInputRef.current?.click()}
                aria-label="Attach any file"
                title={isRtl ? 'إرفاق صورة أو ملف أو كود أو صوت' : 'Attach image, document, spreadsheet, code, 3D GLB, or audio'}
                className="rounded-xl p-2 text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]"
              >
                <Paperclip size={16} />
              </button>
              <input
                ref={fileAttachInputRef}
                type="file"
                multiple
                accept={UniversalChatFileRouter.acceptedExtensions}
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) void handleProcessDroppedFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={handleToggleMic}
                aria-label="Voice input"
                className={`rounded-xl p-2 transition-colors ${
                  listeningMic
                    ? 'bg-rose-600 text-white'
                    : 'text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-subtle)] hover:text-[var(--studio-text)]'
                }`}
              >
                {listeningMic ? <Mic size={16} /> : <MicOff size={16} />}
              </button>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                rows={1}
                placeholder={
                  isRtl
                    ? 'اسأل أي سؤال، أرفق ملفاً، أو اطلب رسم صورة...'
                    : 'Ask anything, drop any file, or ask to generate an image...'
                }
                className="max-h-36 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-[var(--studio-text)] placeholder:text-[var(--studio-text-muted)] focus:outline-none"
              />
              {thinking ? (
                <button
                  type="button"
                  onClick={() => activeAbortRef.current?.abort()}
                  aria-label="Stop generating"
                  className="rounded-xl bg-rose-600 p-2 text-white shadow-xs transition-colors hover:bg-rose-700"
                >
                  <Square size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!input.trim() && pendingAttachments.length === 0}
                  onClick={() => void handleSendMessage()}
                  aria-label="Send message"
                  className="rounded-xl bg-[var(--studio-accent)] p-2 text-white shadow-xs transition-colors hover:bg-[var(--studio-accent-hover)] disabled:opacity-40"
                >
                  <Send size={16} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Split-Screen LiveArtifactStudio Canvas */}
      <aside
        className={`flex shrink-0 flex-col border-s border-[var(--studio-border)] bg-[var(--studio-surface)] transition-all duration-150 ${
          showArtifactRail ? 'w-80 xl:w-96' : 'w-0 overflow-hidden border-s-0'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--studio-border)] px-4 py-3">
          <span className="text-xs font-bold text-[var(--studio-text)]">LiveArtifactStudio</span>
          <button
            type="button"
            onClick={() => setShowArtifactRail(false)}
            className="text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]"
          >
            <X size={14} />
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-3">
          <input
            value={artifactTitle}
            onChange={(e) => setArtifactTitle(e.target.value)}
            className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--studio-text)] focus:border-[var(--studio-accent)] focus:outline-none"
          />
          <textarea
            value={artifactContent}
            onChange={(e) => {
              setArtifactContent(e.target.value);
              LiveArtifactStudio.upsertArtifact({
                title: artifactTitle,
                kind: 'code',
                content: e.target.value,
              });
            }}
            placeholder={isRtl ? 'المحتوى القابل للتحرير...' : 'Editable doc, spec, or code...'}
            className="flex-1 resize-none rounded-xl border border-[var(--studio-border)] bg-[var(--studio-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--studio-text)] focus:border-[var(--studio-accent)] focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handlePortalForward(artifactContent, 'app')}
              className="flex-1 rounded-xl bg-[var(--studio-accent)] py-1.5 text-xs font-semibold text-white hover:bg-[var(--studio-accent-hover)]"
            >
              Build App
            </button>
            <button
              type="button"
              onClick={() => void handlePortalForward(artifactContent, 'game')}
              className="flex-1 rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface-subtle)] py-1.5 text-xs font-semibold text-[var(--studio-text)] hover:bg-slate-200"
            >
              Build Game
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
