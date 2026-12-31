/**
 * EndlockChatWorkspace.tsx — Endlock Chat (Powered by Endlock Nexus Engine)
 *
 * Layer 1: ChatGPT-grade workspace ($0 on Cloudflare Pages) — Dark/Light theme, pinned & searchable
 *          threads sidebar, folder tags, prompt templates, 5 modes, 11-language RTL/LTR (CSS Logical
 *          Properties only), SSE streaming with Markdown/KaTeX/code blocks + live artifact preview,
 *          Web Speech API mic + TTS, zero-storage PDF/DOCX/TXT/CSV/code BM25 RAG + Canvas image compressor.
 * Layer 2: Instant Guest Mode + Pure 1-Click "Connect OpenRouter (Free AI)" PKCE OAuth (no OpenRouter
 *          API key input box) streaming directly through /api/chat with optional Groq/Google BYOK vault.
 * Layer 3: Single-call Endlock Nexus Research Worker (/api/chat) with collapsible status pills.
 * Layer 4: Instant localStorage persistence + rolling 10-message memory compression.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronRight,
  Code2,
  ExternalLink,
  FileText,
  Folder,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Unplug,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  STUDIO_LANG_CODES,
  STUDIO_LOCALE_META,
  getScriptLayoutStyle,
  type StudioLangCode,
} from '@/services/i18nEngine';
import {
  OPENROUTER_AUTH_CHANGE_EVENT,
  OPENROUTER_AUTH_ERROR_EVENT,
  clearLastOpenRouterError,
  disconnectOpenRouter,
  exchangeOpenRouterCodeFromUrl,
  getOpenRouterSessionKey,
  isOpenRouterConnected,
  openOpenRouterAuthInNewTab,
  startOpenRouterPkceLogin,
} from '@/services/openRouterAuth';
import {
  NEXUS_CHAT_MODES,
  analyzeNexusIntent,
  compressRollingMemory,
  evaluateDeterministicMath,
  type NexusChatMessage,
  type NexusChatMode,
  type NexusMathFact,
  type NexusWebSource,
} from '@/services/endlockNexusCore';
import {
  buildFileRagContextForPrompt,
  compressVisionImageFile,
  parseBrowserDocumentFile,
  type NexusAttachedFile,
  type NexusAttachedImage,
} from '@/services/nexusFileRag';
import {
  NEXUS_FOLDER_TAGS,
  clearOptionalByokVault,
  createNexusThread,
  loadNexusPrefs,
  loadNexusThreads,
  loadOptionalByokVault,
  saveNexusPrefs,
  saveNexusThreads,
  saveOptionalByokVault,
  type NexusFolderTag,
  type NexusThread,
  type NexusUiMessage,
  type OptionalByokVault,
} from '@/services/nexusChatStorage';
import { NexusMarkdownRenderer } from '@/components/NexusMarkdownRenderer';

interface EndlockChatWorkspaceProps {
  language?: string;
  onSendToBuilder: (prompt: string, targetMode: 'game' | 'app') => void;
}

// Preserved helper exports
export function isChatImageRequest(text: string): boolean {
  const clean = (text || '').trim();
  if (!clean) return false;
  if (/(صورة|صوره|ارسم|شعار|بوستر)/.test(clean)) return true;
  return /\b(?:draw|generate|create|make)\s+(?:me\s+)?(?:a|an)?\s*(?:image|picture|photo|logo|illustration)\b/i.test(
    clean
  );
}

export function resolveImageGenerationPrompt(rawPrompt: string): string {
  return (rawPrompt || '').trim();
}

const PROMPT_TEMPLATES: Array<{
  mode: NexusChatMode;
  folder: NexusFolderTag;
  titleEn: string;
  titleAr: string;
  promptEn: string;
  promptAr: string;
}> = [
  {
    mode: 'general',
    folder: 'Work',
    titleEn: 'Global Tax & Margin Calculator',
    titleAr: 'حاسبة الضريبة والهامش التجاري',
    promptEn: 'Calculate a 15% tax breakdown and net margin on $48,500 USD revenue with clean invoice line items.',
    promptAr: 'احسب تفصيل ضريبة 15% وصافي الهامش على إيرادات بقيمة 48,500 دولار مع بنود فاتورة واضحة.',
  },
  {
    mode: 'coder',
    folder: 'Code',
    titleEn: 'Build a Specialty Coffee QR App',
    titleAr: 'تطبيق منيو QR لمقهى مختص',
    promptEn: 'Design a React + Tailwind QR menu app for a global specialty coffee bar with guest checkout and live cart.',
    promptAr: 'صمم لي تطبيق منيو QR لمقهى مختص عالمي مع شراء سريع كضيف وسلة تسوق مباشرة.',
  },
  {
    mode: 'general',
    folder: 'Work',
    titleEn: 'Live Startup Research Briefing',
    titleAr: 'بحث مباشر وموثّق',
    promptEn: 'Give me the latest trends and key facts on global AI software startups with verified sources.',
    promptAr: 'أعطني أحدث الاتجاهات والمعلومات الموثقة عن الشركات الناشئة العالمية في برمجيات الذكاء الاصطناعي.',
  },
  {
    mode: 'tutor',
    folder: 'Study',
    titleEn: 'Interactive Math Tutor (KaTeX)',
    titleAr: 'معلم رياضيات تفاعلي',
    promptEn: 'Explain the quadratic formula step by step with KaTeX math and solve 2x^2 - 5x - 3 = 0.',
    promptAr: 'اشرح القانون العام للمعادلة التربيعية خطوة بخطوة مع حل المعادلة 2x^2 - 5x - 3 = 0.',
  },
];

function buildArtifactSrcDoc(code: string, lang: string): string {
  const clean = lang.toLowerCase();
  if (clean === 'html' || clean === 'htm' || clean === 'svg') {
    if (/<html[\s>]/i.test(code)) return code;
    return `<!doctype html><html><head><meta charset="utf-8"><script src="https://cdn.tailwindcss.com"></script></head><body class="bg-slate-50 p-4 text-slate-900">${code}</body></html>`;
  }
  const safeCode = code.replace(/<\/script/gi, '<\\/script');
  return `<!doctype html><html><head><meta charset="utf-8"><script src="https://cdn.tailwindcss.com"></script><script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script><script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script><script src="https://unpkg.com/@babel/standalone/babel.min.js"></script></head><body class="bg-slate-50 text-slate-900"><div id="root"></div><script type="text/babel" data-presets="react,typescript">${safeCode}\n;const __Root = typeof App !== 'undefined' ? App : typeof StarterApp !== 'undefined' ? StarterApp : null;if(__Root){ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(__Root));}</script></body></html>`;
}

function shouldShowStudioHandoff(msg: NexusUiMessage): boolean {
  if (msg.role !== 'assistant') return false;
  if (msg.content.includes('```')) return true;
  return /\b(app|website|dashboard|store|shop|saas|crm|menu|booking|tracker|react|html|tailwind)\b|(تطبيق|موقع|متجر|لوحة تحكم|نظام|منصة)/i.test(
    msg.content
  );
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function EndlockChatWorkspace({
  language,
  onSendToBuilder,
}: EndlockChatWorkspaceProps) {
  const initialPrefs = useMemo(() => loadNexusPrefs(), []);
  const initialThreads = useMemo(() => loadNexusThreads(), []);

  const [theme, setTheme] = useState<'light' | 'dark'>(initialPrefs.theme);
  const [lang, setLang] = useState<StudioLangCode>(() => {
    if (language && STUDIO_LANG_CODES.includes(language as StudioLangCode)) {
      return language as StudioLangCode;
    }
    return initialPrefs.language;
  });
  const [threads, setThreads] = useState<NexusThread[]>(initialThreads);
  const [activeThreadId, setActiveThreadId] = useState<string>(initialThreads[0].id);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [folderFilter, setFolderFilter] = useState<'All' | NexusFolderTag>('All');

  const [input, setInput] = useState<string>('');
  const [streaming, setStreaming] = useState<boolean>(false);
  const [enableWebSearch, setEnableWebSearch] = useState<boolean>(true);
  const [statusLabel, setStatusLabel] = useState<string>('');
  const [expandedPills, setExpandedPills] = useState<Record<string, boolean>>({});

  // Zero-storage in-memory files & compressed vision image
  const [attachedFilesByThread, setAttachedFilesByThread] = useState<Record<string, NexusAttachedFile[]>>({});
  const [pendingImage, setPendingImage] = useState<NexusAttachedImage | null>(null);
  const [fileBusy, setFileBusy] = useState<boolean>(false);

  // Layer 2: Pure 1-Click OpenRouter PKCE OAuth (no OpenRouter API key input box!)
  const [openRouterLinked, setOpenRouterLinked] = useState<boolean>(() => isOpenRouterConnected());
  const [openRouterConnecting, setOpenRouterConnecting] = useState<boolean>(false);
  const [openRouterFallbackUrl, setOpenRouterFallbackUrl] = useState<string | null>(null);
  const [openRouterNotice, setOpenRouterNotice] = useState<string | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);

  // Optional BYOK Vault (Groq / Google AI Studio only — strictly separate from OpenRouter PKCE)
  const [showByokModal, setShowByokModal] = useState<boolean>(false);
  const [byokVault, setByokVault] = useState<OptionalByokVault>(() => loadOptionalByokVault());

  // Live HTML/React artifact preview drawer
  const [artifactPreview, setArtifactPreview] = useState<{ code: string; lang: string } | null>(null);

  // Voice input / TTS
  const [listening, setListening] = useState<boolean>(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const endOfChatRef = useRef<HTMLDivElement | null>(null);

  const isDark = theme === 'dark';
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);
  const isRtl = layout.dir === 'rtl';

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || threads[0],
    [threads, activeThreadId]
  );

  const activeFiles = attachedFilesByThread[activeThread.id] || [];

  // Persist prefs & threads automatically
  useEffect(() => {
    saveNexusPrefs({ language: lang, theme, defaultMode: activeThread.mode });
  }, [lang, theme, activeThread.mode]);

  useEffect(() => {
    saveNexusThreads(threads);
  }, [threads]);

  // Complete OpenRouter PKCE callback & stay synced across tabs/workspaces
  useEffect(() => {
    let mounted = true;
    const syncLinked = () => {
      if (!mounted) return;
      const linked = isOpenRouterConnected();
      setOpenRouterLinked(linked);
      if (linked) {
        setOpenRouterConnecting(false);
        setOpenRouterFallbackUrl(null);
      }
    };
    const onAuthError = (ev: Event) => {
      if (!mounted) return;
      const detail = (ev as CustomEvent<{ error?: string }>).detail;
      const msg = detail?.error?.trim();
      if (!msg) return;
      setOpenRouterConnecting(false);
      setOpenRouterNotice(msg);
      clearLastOpenRouterError();
    };
    window.addEventListener(OPENROUTER_AUTH_CHANGE_EVENT, syncLinked);
    window.addEventListener(OPENROUTER_AUTH_ERROR_EVENT, onAuthError);
    window.addEventListener('storage', syncLinked);

    void exchangeOpenRouterCodeFromUrl().then((res) => {
      if (!mounted) return;
      if (res.connected) {
        setOpenRouterLinked(true);
        setOpenRouterConnecting(false);
        setOpenRouterFallbackUrl(null);
        setOpenRouterNotice('Connected (Free AI)');
      } else if (res.error) {
        setOpenRouterConnecting(false);
        setOpenRouterNotice(res.error);
        clearLastOpenRouterError();
      }
    });
    return () => {
      mounted = false;
      window.removeEventListener(OPENROUTER_AUTH_CHANGE_EVENT, syncLinked);
      window.removeEventListener(OPENROUTER_AUTH_ERROR_EVENT, onAuthError);
      window.removeEventListener('storage', syncLinked);
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
      abortRef.current?.abort();
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    endOfChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeThread.messages.length, streaming]);

  const updateActiveThread = useCallback(
    (updater: (prev: NexusThread) => NexusThread) => {
      setThreads((list) =>
        list.map((t) => (t.id === activeThreadId ? updater(t) : t))
      );
    },
    [activeThreadId]
  );

  const handleNewChat = useCallback((mode: NexusChatMode = 'general', folder: NexusFolderTag = 'General') => {
    const t = createNexusThread(isRtl ? 'محادثة جديدة' : 'New Chat', mode, folder);
    setThreads((prev) => [t, ...prev]);
    setActiveThreadId(t.id);
    setInput('');
    setPendingImage(null);
  }, [isRtl]);

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (next.length === 0) {
        const fresh = createNexusThread(isRtl ? 'محادثة جديدة' : 'New Chat');
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (activeThreadId === id) {
        setActiveThreadId(next[0].id);
      }
      return next;
    });
  };

  const handleTogglePin = (id: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isPinned: !t.isPinned } : t))
    );
  };

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...threads]
      .filter((t) => {
        if (folderFilter !== 'All' && t.folderTag !== folderFilter) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.messages.some((m) => m.content.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [threads, searchQuery, folderFilter]);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFileBusy(true);
    try {
      const parsed: NexusAttachedFile[] = [];
      for (const file of Array.from(fileList).slice(0, 5)) {
        const doc = await parseBrowserDocumentFile(file);
        parsed.push(doc);
      }
      setAttachedFilesByThread((prev) => ({
        ...prev,
        [activeThread.id]: [...(prev[activeThread.id] || []), ...parsed],
      }));
      updateActiveThread((prev) => ({
        ...prev,
        filesMeta: [
          ...prev.filesMeta,
          ...parsed.map((f) => ({
            id: f.id,
            name: f.name,
            mimeType: f.mimeType,
            sizeBytes: f.sizeBytes,
            charCount: f.charCount,
            strategy: f.strategy,
            createdAt: f.createdAt,
          })),
        ],
        updatedAt: Date.now(),
      }));
    } catch (err) {
      setOpenRouterNotice(err instanceof Error ? err.message : 'File parsing failed.');
    } finally {
      setFileBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUploadImage = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFileBusy(true);
    try {
      const compressed = await compressVisionImageFile(fileList[0]);
      setPendingImage(compressed);
    } catch (err) {
      setOpenRouterNotice(err instanceof Error ? err.message : 'Image compression failed.');
    } finally {
      setFileBusy(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleToggleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setOpenRouterNotice('Voice dictation is not supported in this browser.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new Rec();
    rec.lang = lang === 'ar' ? 'ar-SA' : lang === 'ur' ? 'ur-PK' : lang;
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (ev) => {
      const last = ev.results?.[ev.results.length - 1]?.[0]?.transcript || '';
      if (last) setInput((prev) => (prev ? `${prev} ${last}` : last));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleSpeakMessage = (msg: NexusUiMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingMsgId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = msg.content
      .replace(/```[\s\S]*?```/g, ' code block ')
      .replace(/[#*_`>]/g, '')
      .slice(0, 1200);
    const utt = new SpeechSynthesisUtterance(plain);
    utt.lang = /[\u0600-\u06FF]/.test(plain) ? 'ar-SA' : lang;
    utt.onend = () => setSpeakingMsgId(null);
    utt.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msg.id);
    window.speechSynthesis.speak(utt);
  };

  const handleConnectOpenRouter = async () => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    setOpenRouterConnecting(true);
    setOpenRouterFallbackUrl(null);
    const res = await startOpenRouterPkceLogin();
    if (res.blocked) {
      setOpenRouterConnecting(false);
      setOpenRouterFallbackUrl(res.authUrl);
      setOpenRouterNotice('Preview frame blocked redirect — click "Open Sign-In Tab".');
    } else {
      fallbackTimerRef.current = window.setTimeout(() => {
        setOpenRouterConnecting(false);
        setOpenRouterFallbackUrl(res.authUrl);
      }, 1200);
    }
  };

  const sendMessage = async (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? input).trim();
    if (!prompt || streaming) return;

    setInput('');
    const currentImage = pendingImage;
    setPendingImage(null);
    setOpenRouterNotice(null);

    const userMsg: NexusUiMessage = {
      id: `u_${Date.now().toString(36)}`,
      role: 'user',
      content: prompt,
      timestamp: Date.now(),
      imagePreviewDataUrl: currentImage?.dataUrl,
      attachedFilesMeta: activeFiles.map((f) => ({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        charCount: f.charCount,
        strategy: f.strategy,
        createdAt: f.createdAt,
      })),
    };

    const assistantMsgId = `a_${(Date.now() + 1).toString(36)}`;
    const placeholderAssistant: NexusUiMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: Date.now() + 1,
      sources: [],
      mathFacts: [],
      searchQueries: [],
    };

    const nextTitle =
      activeThread.messages.length === 0
        ? prompt.slice(0, 42) + (prompt.length > 42 ? '…' : '')
        : activeThread.title;

    const priorMsgs: NexusChatMessage[] = [
      ...activeThread.messages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: prompt },
    ];

    updateActiveThread((prev) => ({
      ...prev,
      title: nextTitle,
      messages: [...prev.messages, userMsg, placeholderAssistant],
      updatedAt: Date.now(),
    }));

    const ragBundle = buildFileRagContextForPrompt(activeFiles, prompt);
    const localIntent = analyzeNexusIntent(prompt, Boolean(ragBundle.contextText), activeThread.mode);
    const localMath = localIntent.needsMath ? evaluateDeterministicMath(prompt) : [];
    const compressed = compressRollingMemory(priorMsgs, activeThread.rollingSummary);

    setStreaming(true);
    setStatusLabel(isRtl ? 'جارٍ البحث وقراءة المصادر…' : 'Searching & Reading Sources…');

    const controller = new AbortController();
    abortRef.current = controller;

    // Select active Authorization Bearer header (OpenRouter PKCE first, optional BYOK secondary)
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const openRouterToken = getOpenRouterSessionKey();
    if (openRouterToken) {
      headers.Authorization = 'Bearer ' + openRouterToken;
    } else if (byokVault.provider === 'groq' && byokVault.groqKey.trim()) {
      headers.Authorization = 'Bearer ' + byokVault.groqKey.trim();
      headers['X-Byok-Provider'] = 'groq';
    } else if (byokVault.provider === 'google' && byokVault.googleKey.trim()) {
      headers.Authorization = 'Bearer ' + byokVault.googleKey.trim();
      headers['X-Byok-Provider'] = 'google';
    }

    const patchAssistant = (patch: Partial<NexusUiMessage> | ((m: NexusUiMessage) => NexusUiMessage)) => {
      updateActiveThread((prev) => ({
        ...prev,
        messages: prev.messages.map((m) => {
          if (m.id !== assistantMsgId) return m;
          return typeof patch === 'function' ? patch(m) : { ...m, ...patch };
        }),
        updatedAt: Date.now(),
      }));
    };

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          messages: priorMsgs,
          mode: activeThread.mode,
          language: lang,
          rollingSummary: compressed.summary,
          ragContext: ragBundle.contextText,
          ragStatsLabel: ragBundle.statsLabel,
          imageDataUrl: currentImage?.dataUrl,
          enableWebSearch,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const events = sseBuffer.split('\n\n');
        sseBuffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const lines = rawEvent.split('\n');
          let eventType = 'message';
          let dataLine = '';
          for (const l of lines) {
            if (l.startsWith('event:')) eventType = l.slice(6).trim();
            else if (l.startsWith('data:')) dataLine += l.slice(5).trim();
          }
          if (!dataLine) continue;
          try {
            const payload = JSON.parse(dataLine) as {
              label?: string;
              content?: string;
              model?: string;
              usedRemoteAi?: boolean;
              sources?: NexusWebSource[];
              mathFacts?: NexusMathFact[];
              queries?: string[];
              ragStatsLabel?: string;
              rollingSummary?: string;
              compressedCount?: number;
            };

            if (eventType === 'status') {
              if (payload.label) setStatusLabel(payload.label);
              patchAssistant({
                sources: payload.sources || [],
                mathFacts: payload.mathFacts || [],
                searchQueries: payload.queries || [],
                ragStatsLabel: payload.ragStatsLabel || ragBundle.statsLabel,
              });
            } else if (eventType === 'delta' && payload.content) {
              patchAssistant((m) => ({
                ...m,
                content: m.content + payload.content,
                modelUsed: payload.model || m.modelUsed,
              }));
            } else if (eventType === 'done') {
              patchAssistant((m) => ({
                ...m,
                modelUsed: payload.model || m.modelUsed,
                usedRemoteAi: payload.usedRemoteAi,
                sources: payload.sources || m.sources,
                mathFacts: payload.mathFacts || m.mathFacts,
                searchQueries: payload.queries || m.searchQueries,
              }));
              if (payload.rollingSummary !== undefined) {
                updateActiveThread((prev) => ({
                  ...prev,
                  rollingSummary: payload.rollingSummary || prev.rollingSummary,
                  compressedCount: payload.compressedCount ?? prev.compressedCount,
                }));
              }
            }
          } catch {
            // skip malformed SSE frame
          }
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setStatusLabel('Stopped');
      } else {
        // Offline client-side fallback using deterministic math + BM25 RAG
        const fallbackLines: string[] = [];
        if (localMath.length > 0) {
          fallbackLines.push(isRtl ? '### الحسابات المؤكدة' : '### Verified Calculations');
          for (const f of localMath) {
            fallbackLines.push(`- **${f.expression}**: \`${f.result}\` — ${f.explanation}`);
          }
        }
        if (ragBundle.contextText) {
          fallbackLines.push(isRtl ? '### المقاطع المطابقة من ملفاتك' : '### Matched File Excerpts (BM25 RAG)');
          fallbackLines.push(ragBundle.contextText.slice(0, 1200));
        }
        if (fallbackLines.length === 0) {
          fallbackLines.push(
            isRtl
              ? 'وضع العمل المحلي الفوري نشط حالياً. يمكنك طرح أسئلة حسابية، إرفاق ملفات، أو ربط **OpenRouter (Free AI)** لتشغيل التوليد السحابي.'
              : 'Instant offline fallback is active right now. Connect **OpenRouter (Free AI)** in the top bar for live multi-step cloud synthesis at $0.'
          );
        }
        patchAssistant({
          content: fallbackLines.join('\n\n'),
          mathFacts: localMath,
          ragStatsLabel: ragBundle.statsLabel,
          modelUsed: 'offline-nexus-core',
          usedRemoteAi: false,
        });
      }
    } finally {
      setStreaming(false);
      setStatusLabel('');
      abortRef.current = null;
    }
  };

  const bgShell = isDark ? 'bg-[#0B1120] text-slate-100' : 'bg-[#F8FAFC] text-[#0F172A]';
  const bgPanel = isDark ? 'bg-[#111827] border-slate-800' : 'bg-[#FFFFFF] border-[#E2E8F0]';
  const bgMuted = isDark ? 'bg-slate-800/60 border-slate-700/70' : 'bg-[#F8FAFC] border-[#E2E8F0]';
  const textMuted = isDark ? 'text-slate-400' : 'text-slate-500';

  return (
    <div
      dir={layout.dir}
      style={{
        fontFamily: layout.fontFamily,
        lineHeight: layout.lineHeight,
        wordBreak: layout.wordBreak,
      }}
      className={`flex min-h-0 flex-1 overflow-hidden ${bgShell}`}
    >
      {/* Collapsible Threads Sidebar */}
      {sidebarOpen && (
        <aside className={`flex w-72 shrink-0 flex-col border-e ${bgPanel}`}>
          <div className={`border-b p-3 ${isDark ? 'border-slate-800' : 'border-[#E2E8F0]'}`}>
            <button
              type="button"
              onClick={() => handleNewChat(activeThread.mode, folderFilter === 'All' ? 'General' : folderFilter)}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(37,99,235,0.22)] transition hover:brightness-110"
            >
              <Plus size={14} />
              <span>{isRtl ? 'محادثة جديدة' : 'New Chat'}</span>
            </button>

            <div className="relative mt-2.5">
              <Search size={13} className={`pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 ${textMuted}`} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isRtl ? 'ابحث في المحادثات…' : 'Search chats…'}
                className={`w-full rounded-full border py-1.5 ps-8 pe-3 text-xs outline-none transition focus:border-[#2563EB] ${bgMuted}`}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1">
              {(['All', ...NEXUS_FOLDER_TAGS] as const).map((tag) => {
                const active = folderFilter === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setFolderFilter(tag)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition ${
                      active
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white'
                        : isDark
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {filteredThreads.map((t) => {
              const isAct = t.id === activeThread.id;
              return (
                <div
                  key={t.id}
                  onClick={() => setActiveThreadId(t.id)}
                  className={`group flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-start transition ${
                    isAct
                      ? isDark
                        ? 'border-[#2563EB]/40 bg-[#2563EB]/15 text-white'
                        : 'border-[#2563EB]/30 bg-gradient-to-r from-[#2563EB]/8 to-[#7C3AED]/8 text-[#0F172A]'
                      : 'border-transparent hover:bg-slate-500/10'
                  }`}
                >
                  <MessageSquare size={13} className="shrink-0 text-[#2563EB]" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold">{t.title}</div>
                    <div className={`flex items-center gap-1.5 text-[10px] ${textMuted}`}>
                      <Folder size={9} />
                      <span>{t.folderTag}</span>
                      {t.compressedCount > 0 && (
                        <span>· {t.compressedCount} archived</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={t.isPinned ? 'Unpin chat' : 'Pin chat'}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTogglePin(t.id);
                    }}
                    className={`rounded p-1 opacity-70 hover:opacity-100 ${t.isPinned ? 'text-amber-500 opacity-100' : ''}`}
                  >
                    {t.isPinned ? <PinOff size={11} /> : <Pin size={11} />}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete chat"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteThread(t.id);
                    }}
                    className="rounded p-1 opacity-0 transition hover:text-rose-500 group-hover:opacity-100"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className={`border-t p-3 text-[11px] ${isDark ? 'border-slate-800' : 'border-[#E2E8F0]'}`}>
            <button
              type="button"
              onClick={() => setShowByokModal(true)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 font-semibold transition hover:border-[#7C3AED]/50 ${bgMuted}`}
            >
              <span>Optional BYOK Vault</span>
              <span className="text-[10px] text-[#7C3AED]">
                {byokVault.provider !== 'none' ? byokVault.provider.toUpperCase() : 'Groq / Google'}
              </span>
            </button>
          </div>
        </aside>
      )}

      {/* Main Chat Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Accent Line */}
        <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]" />

        {/* Header Bar */}
        <header className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 ${bgPanel}`}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Toggle sidebar"
              onClick={() => setSidebarOpen((v) => !v)}
              className={`rounded-lg border p-1.5 transition hover:border-[#2563EB]/40 ${bgMuted}`}
            >
              {sidebarOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
            </button>

            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-[0_4px_12px_rgba(37,99,235,0.28)]">
              <Sparkles size={15} />
            </div>

            <div className="text-start">
              <div className="text-sm font-extrabold tracking-tight">Endlock Chat</div>
              <div className={`text-[10px] font-medium ${textMuted}`}>Endlock Nexus Engine · Free & Grounded</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Pure 1-Click OpenRouter PKCE OAuth — NO OpenRouter API key input box anywhere */}
            {openRouterLinked ? (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className={`font-semibold ${isDark ? 'text-emerald-200' : 'text-emerald-900'}`}>
                  Connected (Free AI)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    disconnectOpenRouter();
                    setOpenRouterLinked(false);
                    setOpenRouterFallbackUrl(null);
                    setOpenRouterNotice('Signed out — guest mode active');
                  }}
                  className={`ms-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition hover:border-rose-400 hover:text-rose-500 ${bgPanel}`}
                >
                  <Unplug size={10} />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={openRouterConnecting}
                  onClick={() => void handleConnectOpenRouter()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.22)] transition hover:brightness-110 disabled:opacity-60"
                >
                  {openRouterConnecting ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  <span>Connect OpenRouter (Free AI)</span>
                </button>
                {openRouterFallbackUrl && (
                  <button
                    type="button"
                    onClick={() => openOpenRouterAuthInNewTab(openRouterFallbackUrl)}
                    className={`inline-flex items-center gap-1 rounded-full border border-[#2563EB]/40 px-3 py-1.5 text-xs font-semibold text-[#2563EB] ${bgPanel}`}
                  >
                    <ExternalLink size={12} />
                    <span>Open Sign-In Tab</span>
                  </button>
                )}
              </div>
            )}

            {/* Mode Selector */}
            <select
              aria-label="Assistant mode"
              value={activeThread.mode}
              onChange={(e) => {
                const nextMode = e.target.value as NexusChatMode;
                updateActiveThread((prev) => ({ ...prev, mode: nextMode, updatedAt: Date.now() }));
              }}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold outline-none ${bgMuted}`}
            >
              {NEXUS_CHAT_MODES.map((m) => (
                <option key={m.id} value={m.id} className={isDark ? 'bg-[#111827]' : 'bg-white'}>
                  {isRtl ? m.labelAr : m.labelEn}
                </option>
              ))}
            </select>

            {/* 11-Language Selector */}
            <label className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs ${bgMuted}`}>
              <Globe size={12} className="text-[#2563EB]" />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value as StudioLangCode)}
                className="bg-transparent text-xs font-medium outline-none"
              >
                {STUDIO_LANG_CODES.map((code) => (
                  <option key={code} value={code} className={isDark ? 'bg-[#111827]' : 'bg-white'}>
                    {STUDIO_LOCALE_META[code].nativeName} ({code.toUpperCase()})
                  </option>
                ))}
              </select>
            </label>

            {/* Dark / Light Theme Toggle */}
            <button
              type="button"
              aria-label="Toggle dark or light theme"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className={`rounded-full border p-1.5 transition hover:border-[#7C3AED]/50 ${bgMuted}`}
            >
              {isDark ? <Sun size={14} className="text-amber-400" /> : <Moon size={14} className="text-[#7C3AED]" />}
            </button>
          </div>
        </header>

        {/* Subtle status / OAuth notice */}
        {openRouterNotice && (() => {
          const isConnectedMsg = openRouterNotice === 'Connected (Free AI)';
          return (
            <div className={`flex items-center justify-between border-b px-4 py-1.5 text-xs ${
              isConnectedMsg
                ? (isDark ? 'border-emerald-900 bg-emerald-950/60 text-emerald-200' : 'border-emerald-200 bg-emerald-50 text-emerald-900')
                : (isDark ? 'border-amber-900 bg-amber-950/60 text-amber-200' : 'border-amber-200 bg-amber-50 text-amber-900')
            }`}>
              <span className="flex items-center gap-1.5">
                <ShieldCheck size={13} className={isConnectedMsg ? 'text-emerald-600' : 'text-amber-600'} />
                {openRouterNotice}
              </span>
              <button type="button" onClick={() => setOpenRouterNotice(null)} className="opacity-70 hover:opacity-100">
                <X size={13} />
              </button>
            </div>
          );
        })()}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {activeThread.messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-[0_12px_30px_rgba(37,99,235,0.28)]">
                  <Sparkles size={26} />
                </div>
                <h2 className="mt-4 text-xl font-extrabold tracking-tight">
                  {isRtl ? 'مرحباً بك في Endlock Chat' : 'Ask anything. Research, code & build.'}
                </h2>
                <p className={`mt-1.5 max-w-md text-xs leading-relaxed ${textMuted}`}>
                  {isRtl
                    ? 'بحث مباشر، حسابات ضريبة 15% وزكاة 2.5% مؤكدة، تحليل ملفات PDF/DOCX محلياً، وصوت تفاعلي مجاناً بدون مفاتيح.'
                    : 'Live web research, exact 15% VAT & 2.5% Zakat math, in-browser PDF/DOCX BM25 RAG, Canvas image compression, and 1-click studio handoff.'}
                </p>

                <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {PROMPT_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.titleEn}
                      type="button"
                      onClick={() => {
                        updateActiveThread((prev) => ({
                          ...prev,
                          mode: tpl.mode,
                          folderTag: tpl.folder,
                        }));
                        void sendMessage(isRtl ? tpl.promptAr : tpl.promptEn);
                      }}
                      className={`rounded-2xl border p-3.5 text-start transition hover:border-[#2563EB]/50 ${bgPanel}`}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold">
                        {tpl.mode === 'saudi_zatca' ? (
                          <Calculator size={13} className="text-emerald-500" />
                        ) : tpl.mode === 'coder' ? (
                          <Code2 size={13} className="text-[#2563EB]" />
                        ) : tpl.mode === 'tutor' ? (
                          <BookOpen size={13} className="text-[#7C3AED]" />
                        ) : (
                          <Globe size={13} className="text-[#2563EB]" />
                        )}
                        <span>{isRtl ? tpl.titleAr : tpl.titleEn}</span>
                      </div>
                      <p className={`mt-1 line-clamp-2 text-[11px] ${textMuted}`}>
                        {isRtl ? tpl.promptAr : tpl.promptEn}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeThread.messages.map((msg) => {
                const isUser = msg.role === 'user';
                const hasDetails =
                  Boolean(msg.sources?.length) ||
                  Boolean(msg.mathFacts?.length) ||
                  Boolean(msg.ragStatsLabel) ||
                  Boolean(msg.searchQueries?.length);
                const isExpanded = Boolean(expandedPills[msg.id]);

                return (
                  <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[92%] space-y-2 text-start ${
                        isUser
                          ? 'rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-3 text-sm text-white shadow-[0_6px_20px_rgba(37,99,235,0.2)]'
                          : 'w-full'
                      }`}
                    >
                      {isUser ? (
                        <>
                          {msg.imagePreviewDataUrl && (
                            <img
                              src={msg.imagePreviewDataUrl}
                              alt="Uploaded vision attachment"
                              className="mb-2 max-h-52 rounded-xl border border-white/25 object-contain"
                            />
                          )}
                          <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                          {msg.attachedFilesMeta && msg.attachedFilesMeta.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {msg.attachedFilesMeta.map((f) => (
                                <span
                                  key={f.id}
                                  className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px]"
                                >
                                  <FileText size={10} />
                                  {f.name} ({f.strategy === 'bm25-rag' ? 'BM25 RAG' : 'Direct'})
                                </span>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className={`rounded-2xl border p-4 ${bgPanel}`}>
                          {/* Collapsible "Searching & Reading Sources..." status pill */}
                          {hasDetails && (
                            <div className="mb-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedPills((prev) => ({
                                    ...prev,
                                    [msg.id]: !prev[msg.id],
                                  }))
                                }
                                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${bgMuted}`}
                              >
                                <Globe size={11} className="text-[#2563EB]" />
                                <span>
                                  {msg.sources?.length
                                    ? `${isRtl ? 'مصادر مباشرة' : 'Sources'} (${msg.sources.length})`
                                    : msg.mathFacts?.length
                                    ? isRtl
                                      ? 'حسابات مؤكدة'
                                      : 'Verified math'
                                    : msg.ragStatsLabel || (isRtl ? 'تفاصيل البحث' : 'Research details')}
                                </span>
                                {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                              </button>

                              {isExpanded && (
                                <div className={`mt-2 space-y-2 rounded-xl border p-3 text-xs ${bgMuted}`}>
                                  {msg.mathFacts && msg.mathFacts.length > 0 && (
                                    <div>
                                      <div className="mb-1 font-bold text-emerald-600 dark:text-emerald-400">
                                        Verified Deterministic Math
                                      </div>
                                      {msg.mathFacts.map((f, i) => (
                                        <div key={i} className="text-[11px]">
                                          <strong>{f.expression}</strong> = <code>{f.result}</code> — {f.explanation}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  {msg.ragStatsLabel && (
                                    <div className="text-[11px]">
                                      <strong>Files:</strong> {msg.ragStatsLabel}
                                    </div>
                                  )}
                                  {msg.sources && msg.sources.length > 0 && (
                                    <div className="space-y-1">
                                      {msg.sources.map((s, i) => (
                                        <a
                                          key={i}
                                          href={s.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="flex items-center justify-between gap-2 rounded-lg border border-transparent px-2 py-1 text-[11px] transition hover:border-[#2563EB]/30 hover:bg-blue-500/5"
                                        >
                                          <span className="truncate font-medium">
                                            [{i + 1}] {s.title}
                                          </span>
                                          <ExternalLink size={10} className="shrink-0 text-[#2563EB]" />
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {msg.content ? (
                            <NexusMarkdownRenderer
                              content={msg.content}
                              isDark={isDark}
                              onPreviewArtifact={(code, artLang) =>
                                setArtifactPreview({ code, lang: artLang })
                              }
                            />
                          ) : (
                            <div className={`flex items-center gap-2 text-xs ${textMuted}`}>
                              <Loader2 size={14} className="animate-spin text-[#2563EB]" />
                              <span>{statusLabel || 'Thinking…'}</span>
                            </div>
                          )}

                          {msg.content && (
                            <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px] ${isDark ? 'border-slate-800' : 'border-[#E2E8F0]'}`}>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSpeakMessage(msg)}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold transition ${bgMuted}`}
                                >
                                  {speakingMsgId === msg.id ? <VolumeX size={11} /> : <Volume2 size={11} />}
                                  <span>{speakingMsgId === msg.id ? 'Stop' : 'Speak'}</span>
                                </button>
                                {msg.modelUsed && (
                                  <span className={`font-mono text-[10px] ${textMuted}`}>
                                    {msg.modelUsed}
                                  </span>
                                )}
                              </div>

                              {shouldShowStudioHandoff(msg) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const spec = msg.content.slice(0, 1200);
                                    onSendToBuilder(spec, 'app');
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1 text-[11px] font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.2)] transition hover:brightness-110"
                                >
                                  <Layers size={11} />
                                  <span>{isRtl ? 'ابنِ هذا في Endlock Studio' : 'Build This in Endlock Studio'}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endOfChatRef} />
          </div>
        </div>

        {/* Composer */}
        <div className={`border-t px-4 py-3 ${bgPanel}`}>
          <div className="mx-auto max-w-3xl">
            {/* Attached files & compressed vision image chips */}
            {(activeFiles.length > 0 || pendingImage || fileBusy) && (
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                {fileBusy && (
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] ${bgMuted}`}>
                    <Loader2 size={11} className="animate-spin text-[#2563EB]" />
                    Processing…
                  </span>
                )}
                {pendingImage && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-medium">
                    <ImageIcon size={11} className="text-[#2563EB]" />
                    <span>
                      {pendingImage.name} · {Math.round(pendingImage.compressedBytes / 1024)} KB ({pendingImage.width}×{pendingImage.height})
                    </span>
                    <button type="button" onClick={() => setPendingImage(null)} aria-label="Remove image">
                      <X size={11} />
                    </button>
                  </span>
                )}
                {activeFiles.map((f) => (
                  <span
                    key={f.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${bgMuted}`}
                  >
                    <FileText size={11} className="text-[#7C3AED]" />
                    <span className="max-w-[160px] truncate">{f.name}</span>
                    <span className="text-[10px] text-[#7C3AED]">
                      {f.strategy === 'bm25-rag'
                        ? `BM25 (${f.chunks?.length || 0} chunks)`
                        : 'Direct'}
                    </span>
                    <button
                      type="button"
                      aria-label="Remove file"
                      onClick={() =>
                        setAttachedFilesByThread((prev) => ({
                          ...prev,
                          [activeThread.id]: (prev[activeThread.id] || []).filter((x) => x.id !== f.id),
                        }))
                      }
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="rounded-2xl bg-gradient-to-r from-[#2563EB]/30 via-[#4F46E5]/20 to-[#7C3AED]/30 p-[1px] focus-within:from-[#2563EB] focus-within:to-[#7C3AED]"
            >
              <div className={`flex items-end gap-2 rounded-[15px] p-2 ${isDark ? 'bg-[#0F172A]' : 'bg-white'}`}>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.txt,.csv,.json,.md,.ts,.tsx,.js,.jsx,.py,.sql,.html,.css"
                  className="hidden"
                  onChange={(e) => void handleUploadFiles(e.target.files)}
                />
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleUploadImage(e.target.files)}
                />

                <div className="flex items-center gap-1 pb-0.5">
                  <button
                    type="button"
                    title="Attach PDF, DOCX, TXT, CSV, or code (in-browser BM25 RAG)"
                    onClick={() => fileInputRef.current?.click()}
                    className={`rounded-full p-2 transition hover:bg-blue-500/10 hover:text-[#2563EB] ${textMuted}`}
                  >
                    <Paperclip size={15} />
                  </button>
                  <button
                    type="button"
                    title="Attach vision image (compressed to max 1024px @ 80% JPEG)"
                    onClick={() => imageInputRef.current?.click()}
                    className={`rounded-full p-2 transition hover:bg-blue-500/10 hover:text-[#7C3AED] ${textMuted}`}
                  >
                    <ImageIcon size={15} />
                  </button>
                  <button
                    type="button"
                    title="Toggle live web research"
                    onClick={() => setEnableWebSearch((v) => !v)}
                    className={`rounded-full p-2 transition ${
                      enableWebSearch
                        ? 'bg-[#2563EB]/12 text-[#2563EB]'
                        : `${textMuted} hover:bg-slate-500/10`
                    }`}
                  >
                    <Globe size={15} />
                  </button>
                </div>

                <textarea
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  placeholder={
                    isRtl
                      ? 'اسأل أي شيء، أرفق ملف PDF/DOCX، أو اطلب بناء تطبيق…'
                      : 'Ask anything, attach a PDF/DOCX/image, or ask to build an app…'
                  }
                  className="max-h-36 flex-1 resize-none bg-transparent py-2 text-start text-sm outline-none placeholder:text-slate-400"
                />

                <div className="flex items-center gap-1 pb-0.5">
                  <button
                    type="button"
                    aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                    onClick={handleToggleVoiceInput}
                    className={`rounded-full p-2 transition ${
                      listening
                        ? 'bg-rose-500 text-white'
                        : `${textMuted} hover:bg-blue-500/10 hover:text-[#2563EB]`
                    }`}
                  >
                    {listening ? <MicOff size={15} /> : <Mic size={15} />}
                  </button>

                  {streaming ? (
                    <button
                      type="button"
                      aria-label="Stop streaming"
                      onClick={() => abortRef.current?.abort()}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500 text-white transition hover:bg-rose-600"
                    >
                      <Square size={14} />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      aria-label="Send message"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-[0_4px_14px_rgba(37,99,235,0.28)] transition hover:brightness-110 disabled:opacity-40"
                    >
                      <Send size={14} />
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Live HTML/React Artifact Preview Modal */}
      {artifactPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className={`flex h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${bgPanel}`}>
            <div className={`flex items-center justify-between border-b px-4 py-3 ${isDark ? 'border-slate-800' : 'border-[#E2E8F0]'}`}>
              <div className="flex items-center gap-2 text-sm font-bold">
                <Code2 size={15} className="text-[#2563EB]" />
                <span>Live Artifact Preview ({artifactPreview.lang.toUpperCase()})</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSendToBuilder(artifactPreview.code, 'app');
                    setArtifactPreview(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1 text-xs font-semibold text-white"
                >
                  <Layers size={12} />
                  <span>Build This in Endlock Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setArtifactPreview(null)}
                  className={`rounded-full border p-1.5 ${bgMuted}`}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
            <iframe
              title="Live Artifact Preview"
              sandbox="allow-scripts"
              srcDoc={buildArtifactSrcDoc(artifactPreview.code, artifactPreview.lang)}
              className="flex-1 bg-white"
            />
          </div>
        </div>
      )}

      {/* Optional BYOK Vault Modal (Groq / Google AI Studio only — OpenRouter uses 1-click PKCE) */}
      {showByokModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className={`w-full max-w-md space-y-4 rounded-2xl border p-5 shadow-2xl ${bgPanel}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Optional BYOK Vault (Groq / Google)</h3>
              <button
                type="button"
                onClick={() => setShowByokModal(false)}
                className={`rounded-full border p-1 ${bgMuted}`}
              >
                <X size={14} />
              </button>
            </div>
            <p className={`text-xs leading-relaxed ${textMuted}`}>
              Completely optional and saved only in your browser. OpenRouter uses 1-click OAuth above—no key needed here.
            </p>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold">Active BYOK Provider</span>
                <select
                  value={byokVault.provider}
                  onChange={(e) =>
                    setByokVault((v) => ({
                      ...v,
                      provider: e.target.value as OptionalByokVault['provider'],
                    }))
                  }
                  className={`w-full rounded-xl border px-3 py-2 outline-none ${bgMuted}`}
                >
                  <option value="none">None (Use OpenRouter PKCE / Guest Mode)</option>
                  <option value="groq">Groq (Llama 3.3 70B)</option>
                  <option value="google">Google AI Studio (Gemini 2.0 Flash)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Groq Token (Optional)</span>
                <input
                  type="password"
                  value={byokVault.groqKey}
                  onChange={(e) => setByokVault((v) => ({ ...v, groqKey: e.target.value }))}
                  placeholder="gsk_..."
                  autoComplete="off"
                  className={`w-full rounded-xl border px-3 py-2 outline-none ${bgMuted}`}
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Google AI Studio Token (Optional)</span>
                <input
                  type="password"
                  value={byokVault.googleKey}
                  onChange={(e) => setByokVault((v) => ({ ...v, googleKey: e.target.value }))}
                  placeholder="AIza..."
                  autoComplete="off"
                  className={`w-full rounded-xl border px-3 py-2 outline-none ${bgMuted}`}
                />
              </label>
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  clearOptionalByokVault();
                  setByokVault({ provider: 'none', groqKey: '', googleKey: '' });
                }}
                className="text-xs font-semibold text-rose-500 hover:underline"
              >
                Clear Vault
              </button>
              <button
                type="button"
                onClick={() => {
                  saveOptionalByokVault(byokVault);
                  setShowByokModal(false);
                }}
                className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-5 py-2 text-xs font-semibold text-white"
              >
                Save Vault
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
