import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  Download,
  Eye,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ContinuousVisionStream,
  OmniVisionEyes,
  OmniVoiceLiveBridge,
  SmartGPUArbiter,
} from '@/services/titanSystem1Multimodal';
import {
  AmbientSentinelDaemon,
  CognitiveWarRoom,
  DigitalTwinSimulator,
  DynamicDepthReasoner,
  EpistemicTruthShield,
  GhostHandsOperator,
  HolographicMemoryVault,
  LiveArtifactStudio,
  MetaSkillLearner,
  OmniActionSandbox,
  SovereignHybridRouter,
  SwarmMindNetwork,
  type WarRoomSession,
} from '@/services/titanMindSystem2';
import {
  AdaptiveMentorEngine,
  MindToBuilderPortal,
  SovereignSyncMesh,
  TitanInstantPublisher,
  type ByoStorageAdapter,
  type PaywallRailId,
  type PortalTransferBundle,
  type PublishTargetFormat,
} from '@/services/titanUnifiedBridges';
import {
  BinaryASTCartridgeVault,
  HardwareTierThermalGovernor,
  ParallelASTSwarmCompiler,
  TOTAL_CARTRIDGE_LINES,
  ZeroDrawCallGPUInstanceMicroPacker,
} from '@/services/binaryAstCartridgeCompiler';

export type TitanShellMode = 'chat' | 'research' | 'studio' | 'games' | 'live_run';

let uiAudioCtx: AudioContext | null = null;
function playUiClick(pitch: 'mech' | 'glass' = 'mech'): void {
  try {
    if (typeof window === 'undefined') return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!uiAudioCtx) uiAudioCtx = new Ctx();
    if (uiAudioCtx.state === 'suspended') {
      void uiAudioCtx.resume();
    }
    const now = uiAudioCtx.currentTime;
    const osc = uiAudioCtx.createOscillator();
    const gain = uiAudioCtx.createGain();
    osc.type = pitch === 'glass' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(pitch === 'glass' ? 1480 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(pitch === 'glass' ? 880 : 210, now + 0.01);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.011);
    osc.connect(gain);
    gain.connect(uiAudioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.011);
  } catch {
    // Non-blocking tactile audio feedback
  }
}

const ENDLOCK_DISCOVERY_GAMES = [
  {
    id: 'riyadh_drift_2030',
    titleEn: 'Riyadh KAFD Midnight Drift',
    titleAr: 'هجولة الرياض منتصف الليل',
    genreEn: 'Open World Racing',
    genreAr: 'سباق عالم مفتوح',
    prompt: 'Open-world Riyadh KAFD midnight drift city game with Pacejka twin-turbo physics and neon towers',
  },
  {
    id: 'pro_stadium_11v11',
    titleEn: 'Champions Stadium 11v11',
    titleAr: 'ملعب الأبطال 11 ضد 11',
    genreEn: 'Football Simulation',
    genreAr: 'محاكاة كرة قدم',
    prompt: '3D pro stadium football game with Magnus knuckleball spin, VAR offside geometry, and crowd audio',
  },
  {
    id: 'desert_oasis_bazaar',
    titleEn: 'Desert Oasis Bistro & Quest',
    titleAr: 'مغامرة واحة الصحراء',
    genreEn: 'Adventure & Interior',
    genreAr: 'مغامرة وداخلية',
    prompt: '3D desert oasis village with enterable WFC restaurant, sunset lighting, and merchant quests',
  },
  {
    id: 'cyber_chase_5star',
    titleEn: 'Neon Chase 5-Star',
    titleAr: 'مطاردة النيون 5 نجوم',
    genreEn: 'Action Pursuit',
    genreAr: 'أكشن ومطاردة',
    prompt: '3D futuristic highway police pursuit with five-star helicopter box-in AI and turbo boost pads',
  },
];

interface TitanOSUnifiedShellProps {
  open: boolean;
  onClose: () => void;
  language?: string;
  onLaunchBuild?: (prompt: string, mode: 'game' | 'app') => void;
}

export function TitanOSUnifiedShell({
  open,
  onClose,
  language = 'en',
  onLaunchBuild,
}: TitanOSUnifiedShellProps) {
  const isAr = language === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const isPhoneViewport = typeof window !== 'undefined' && window.innerWidth < 640;

  const [mode, setMode] = useState<TitanShellMode>(isPhoneViewport ? 'games' : 'chat');
  const [prompt, setPrompt] = useState('');
  const [targetType, setTargetType] = useState<'app' | 'game'>('app');
  const [voiceActive, setVoiceActive] = useState(false);
  const [visionActive, setVisionActive] = useState(false);

  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string; meta: string }>>([]);
  const [warRoom, setWarRoom] = useState<WarRoomSession | null>(null);
  const [artifactTitle, setArtifactTitle] = useState(isAr ? 'مواصفة المشروع' : 'Project Specification');
  const [artifactText, setArtifactText] = useState('');
  const [truthSummary, setTruthSummary] = useState<{ passed: boolean; shieldScore: number; claimsCount: number } | null>(null);
  const [twinPaths, setTwinPaths] = useState<ReturnType<typeof DigitalTwinSimulator.simulateFivePaths> | null>(null);
  const [portalBundle, setPortalBundle] = useState<PortalTransferBundle | null>(null);
  const [portalBusy, setPortalBusy] = useState(false);

  const [syncAdapter, setSyncAdapter] = useState<ByoStorageAdapter>('local_usb_folder');
  const [syncNote, setSyncNote] = useState('');
  const [publishFormat, setPublishFormat] = useState<PublishTargetFormat>('pwa_apk_ready');
  const [publishRails, setPublishRails] = useState<PaywallRailId[]>(['mada', 'apple_pay', 'tabby', 'stripe']);
  const [publishNote, setPublishNote] = useState('');
  const [mathExpr, setMathExpr] = useState('125 * 1.15');
  const [mathResult, setMathResult] = useState<string>('');
  const [metaRuleInput, setMetaRuleInput] = useState('');
  const [metaNote, setMetaNote] = useState('');
  const [sentinelNote, setSentinelNote] = useState('');
  const [ghostNote, setGhostNote] = useState('');
  const [swarmNote, setSwarmNote] = useState('');
  const [mentorIndex, setMentorIndex] = useState(0);
  const [mentorFeedback, setMentorFeedback] = useState('');

  const studyPack = useMemo(
    () => AdaptiveMentorEngine.buildStudyPack(artifactTitle || (isAr ? 'معمارية التطبيق' : 'App Architecture')),
    [artifactTitle, isAr]
  );

  const routerStatus = SovereignHybridRouter.getStatus();
  const vramState = SmartGPUArbiter.getVramState();
  const workerBridgeInfo = useMemo(() => ParallelASTSwarmCompiler.resolveWorkerBridge(), []);
  const thermalSample = useMemo(() => HardwareTierThermalGovernor.sampleFrame(8.1), []);
  const gpuPackInfo = useMemo(() => ZeroDrawCallGPUInstanceMicroPacker.pack(50000, 12), []);
  const [directorOpen, setDirectorOpen] = useState(false);

  if (!open) return null;

  const handleThinkSubmit = async () => {
    const clean = prompt.trim();
    if (!clean) return;

    const reasoning = DynamicDepthReasoner.reason(clean);
    const council = CognitiveWarRoom.convene(clean);
    const truth = EpistemicTruthShield.auditText(clean, 0, HolographicMemoryVault.getStats().tier2TimelineCount);
    const route = SovereignHybridRouter.route(clean);

    HolographicMemoryVault.addWorkingTurn('user', clean);
    HolographicMemoryVault.addWorkingTurn('assistant', council.consensusVerdict);
    await HolographicMemoryVault.commitEpisode(clean.slice(0, 48), council.consensusVerdict);

    const doc = LiveArtifactStudio.upsertArtifact({
      title: artifactTitle || (isAr ? 'مواصفة المشروع' : 'Project Specification'),
      kind: 'spec',
      content: `${artifactText ? artifactText + '\n\n' : ''}## ${clean}\n${council.consensusVerdict}`,
    });

    setArtifactText(doc.content);
    setWarRoom(council);
    setTruthSummary({ passed: truth.passed, shieldScore: truth.shieldScore, claimsCount: truth.claimsChecked.length });
    setTwinPaths(DigitalTwinSimulator.simulateFivePaths(clean));
    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        text: clean,
        meta: `${route.lane === 'local_webgpu_free' ? (isAr ? 'محلي مجاني' : 'Local Free') : route.provider}`,
      },
      {
        role: 'assistant',
        text: council.consensusVerdict,
        meta: `${reasoning.depth} · ${reasoning.elapsedMs}ms · ${isAr ? 'توافق المجلس' : 'Consensus'} ${council.consensusScore}%`,
      },
    ]);

    if (voiceActive) {
      OmniVoiceLiveBridge.speak(council.consensusVerdict, isAr ? 'ar' : 'en', true);
    }
    setPrompt('');
  };

  const handlePortalBuild = async () => {
    const seedText = artifactText.trim() || prompt.trim() || (messages[messages.length - 1]?.text ?? '');
    if (!seedText) return;
    setPortalBusy(true);
    try {
      const bundle = await MindToBuilderPortal.transferSpecToBuilder({
        title: artifactTitle,
        conversationOrSpec: seedText,
        targetMode: targetType,
      });
      setPortalBundle(bundle);
      if (onLaunchBuild) {
        onLaunchBuild(bundle.promptToCompile, bundle.targetMode);
      }
    } finally {
      setPortalBusy(false);
    }
  };

  const handleToggleVoice = () => {
    if (voiceActive) {
      OmniVoiceLiveBridge.triggerBargeIn('user_toggle_off');
      setVoiceActive(false);
    } else {
      OmniVoiceLiveBridge.speak(isAr ? 'تم تفعيل الصوت الثنائي الكامل.' : 'Full-duplex voice active.', isAr ? 'ar' : 'en', false);
      setVoiceActive(true);
    }
  };

  const handleToggleVision = () => {
    if (visionActive) {
      ContinuousVisionStream.stop();
      setVisionActive(false);
    } else {
      ContinuousVisionStream.start();
      ContinuousVisionStream.ingestFrame(1280, 720);
      OmniVisionEyes.reconstructToTarget({
        kind: 'screenshot',
        promptHint: artifactTitle,
        targetMode: targetType === 'game' ? 'game_3d' : 'app_ui',
      });
      setVisionActive(true);
    }
  };

  const handleRunMath = () => {
    const res = OmniActionSandbox.runSandboxedPythonMath(mathExpr);
    setMathResult(res.ok ? String(res.result) : (isAr ? 'تعبير غير صالح' : 'Invalid expression'));
  };

  const handleSaveMetaRule = async () => {
    const clean = metaRuleInput.trim();
    if (!clean) return;
    const rule = await MetaSkillLearner.learnCorrection(targetType, clean);
    setMetaNote(isAr ? `تم حفظ القاعدة: ${rule.id}` : `Saved rule ${rule.id} to OPFS`);
    setMetaRuleInput('');
  };

  const handleCreateSyncSnapshot = async () => {
    SovereignSyncMesh.selectAdapter(syncAdapter);
    const env = await SovereignSyncMesh.createEncryptedSnapshot(artifactTitle, {
      artifactText,
      messagesCount: messages.length,
    });
    setSyncNote(
      isAr
        ? `تم التشفير (${env.cipher}) · ${env.byteLength} بايت · $0/شهر`
        : `Encrypted (${env.cipher}) · ${env.byteLength} bytes · $0/mo`
    );
  };

  const handlePublish = () => {
    const pkg = TitanInstantPublisher.buildPackage({
      projectTitle: artifactTitle || 'Titan Project',
      format: publishFormat,
      priceSar: 149,
      paywallRails: publishRails,
    });
    setPublishNote(
      `${pkg.filename} · ZATCA VAT ${(pkg.sampleVatHalala / 100).toFixed(2)} SAR · ${pkg.paywallRails.join(', ')}`
    );
  };

  const handleExportDoc = (format: 'pdf' | 'xlsx' | 'docx') => {
    const exp = OmniActionSandbox.generateStructuredExport(format, artifactTitle || 'Titan_Spec', [
      { Section: 'Title', Detail: artifactTitle },
      { Section: 'Mode', Detail: targetType },
      { Section: 'Content', Detail: artifactText.slice(0, 180) || 'Empty' },
    ]);
    setPublishNote(`${exp.filename} (${exp.byteLength} bytes)`);
  };

  const handleAddSentinel = () => {
    const w = AmbientSentinelDaemon.registerWatcher({
      category: 'zatca_sales',
      label: isAr ? 'هدف مبيعات اليوم' : 'Daily ZATCA sales target',
      thresholdValue: 5000,
      operator: '>=',
    });
    const evalRes = AmbientSentinelDaemon.evaluateSample(w.id, 5240);
    setSentinelNote(
      evalRes?.triggered
        ? (isAr ? `تنبيه نشط: ${evalRes.label} (${evalRes.lastValue} SAR)` : `Alert triggered: ${evalRes.label} (${evalRes.lastValue} SAR)`)
        : (isAr ? 'المراقب نشط' : 'Watcher registered')
    );
  };

  const handleGhostPreview = () => {
    GhostHandsOperator.queueStep({
      action: 'read',
      selector: '#preview-root',
      description: isAr ? 'فحص حالة الشاشة الحية' : 'Inspect live preview root',
      approvedByUser: true,
    });
    const out = GhostHandsOperator.executeApprovedNext();
    setGhostNote(out.ok && out.step ? (isAr ? `نُفّذت الخطوة: ${out.step.description}` : `Executed: ${out.step.description}`) : String(out.reason || 'done'));
  };

  const handleGhostTakeover = () => {
    const res = GhostHandsOperator.userTakeoverAbort();
    setGhostNote(isAr ? `تم استلام التحكم فوراً (${res.remainingUnfinished} متوقفة)` : `User takeover active (${res.remainingUnfinished} paused)`);
  };

  const handlePackSwarmSkill = () => {
    const pkt = SwarmMindNetwork.packEncryptedSkillPacket({
      skillId: `${targetType}_spec_${messages.length}`,
      domain: targetType,
      schemaKeys: ['items', 'orders', 'locale', 'zatca_qr'],
      privateChatText: prompt || 'PRIVATE_USER_CHAT',
    });
    setSwarmNote(
      `${pkt.byteLength} B · ${pkt.under2Kb ? '<2KB' : '>2KB'} · ${pkt.zeroPrivateChatLeakage ? (isAr ? 'صفر تسريب للمحادثات' : 'Zero chat leakage') : 'Check failed'}`
    );
  };

  const toggleRail = (rail: PaywallRailId) => {
    setPublishRails((prev) =>
      prev.includes(rail) ? (prev.length > 1 ? prev.filter((r) => r !== rail) : prev) : [...prev, rail]
    );
  };

  const activeQuestion = studyPack.quizzes[mentorIndex % studyPack.quizzes.length];

  return (
    <div
      className="fixed inset-0 z-[9995] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
      dir={dir}
      onClick={onClose}
    >
      <div
        className="flex h-[90vh] w-full max-w-[1380px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar — 1ms Command Bar + Status Pill */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
          <div className="whitespace-nowrap shrink-0 text-base font-semibold tracking-tight text-slate-900">
            {isAr ? 'تايتن أو إس الموحد' : 'Titan OS'}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
            {(
              [
                ['chat', isAr ? 'محادثة إندلوك' : 'Endlock Chat'],
                ['research', isAr ? 'بحث معمق' : 'Deep Research'],
                ['studio', isAr ? 'استوديو الألعاب' : 'Game Studio'],
                ['games', isAr ? 'ألعاب إندلوك' : 'Endlock Games'],
                ['live_run', isAr ? 'تشغيل حي' : 'Live Run'],
              ] as Array<[TitanShellMode, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playUiClick('mech');
                  setMode(id);
                }}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 tabular-nums md:inline-flex">
              <span>{isAr ? '11 لغة · RTL' : `${language.toUpperCase()} · LTR`}</span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span>{isAr ? '10 مجاني / +3 إعلان / ∞ برو' : '10 Free / +3 Ad / ∞ Pro'}</span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span>{thermalSample.physicsHz}Hz · {gpuPackInfo.indirectDrawCalls}&nbsp;DC</span>
            </div>
            <button
              type="button"
              onClick={() => {
                playUiClick('glass');
                void handlePortalBuild();
              }}
              disabled={portalBusy}
              className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              <span>{isAr ? 'تحويل للبناء' : 'Build from Mind'}</span>
              <ArrowRight size={13} />
            </button>
            <button
              type="button"
              onClick={() => {
                playUiClick('mech');
                onClose();
              }}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Split-Screen Workspace — Instant 1ms CSS toggle across modes */}
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left Rail: Titan Mind (System 2) */}
          <section className="flex min-h-0 flex-col bg-white lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <div className="text-xs text-slate-500">
                <span className="font-semibold text-slate-900">{isAr ? 'تايتن مايند' : 'Titan Mind'}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{routerStatus.activeLane === 'local_webgpu_free' ? (isAr ? 'WebGPU مجاني' : 'Local WebGPU') : routerStatus.byokProvider}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    voiceActive
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {voiceActive ? <Mic size={12} /> : <MicOff size={12} />}
                  <span>{isAr ? 'صوت' : 'Voice'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleVision}
                  className={`inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    visionActive
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Eye size={12} />
                  <span>{isAr ? 'رؤية' : 'Vision'}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {messages.length === 0 ? (
                <div className="space-y-2 py-8 text-sm text-slate-500">
                  <p className="font-medium text-slate-900">
                    {isAr ? 'ابدأ فكرة أو نقاشاً هندسياً' : 'Start a strategy, research, or product brainstorm'}
                  </p>
                  <p>
                    {isAr
                      ? 'يقوم مجلس الوكلاء الخمسة بمناقشة فكرتك وتدقيق الأرقام محلياً بدون مفاتيح خارجية.'
                      : 'The 5-agent debate council analyzes tradeoffs and verifies math locally with zero API keys.'}
                  </p>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`space-y-1 border-b border-slate-100 pb-3 ${
                      m.role === 'user' ? 'text-slate-900' : 'text-slate-700'
                    }`}
                  >
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      <span>{m.role === 'user' ? (isAr ? 'أنت' : 'You') : (isAr ? 'تايتن مايند' : 'Titan Mind')}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{m.meta}</span>
                    </div>
                    <p className="text-sm leading-relaxed">{m.text}</p>
                  </div>
                ))
              )}

              {/* Mode-specific secondary quick box inside left pane */}
              <div className="space-y-2 border-t border-slate-200 pt-4">
                <div className="text-xs font-semibold text-slate-900">
                  {isAr ? 'مدقق الرياضيات الآمن' : 'Wasm Math Verifier'}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={mathExpr}
                    onChange={(e) => setMathExpr(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs tabular-nums focus:border-slate-400 focus:outline-none"
                    placeholder="125 * 1.15"
                  />
                  <button
                    type="button"
                    onClick={handleRunMath}
                    className="whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {isAr ? 'احسب' : 'Verify'}
                  </button>
                </div>
                {mathResult && (
                  <div className="font-mono text-xs text-slate-600 tabular-nums">
                    = {mathResult}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{isAr ? 'نوع البناء المستهدف' : 'Target Build'}</span>
                <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
                  {(['app', 'game'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTargetType(t)}
                      className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium ${
                        targetType === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {t === 'app' ? (isAr ? 'تطبيق' : 'App') : (isAr ? 'لعبة' : 'Game')}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleThinkSubmit();
                  }
                }}
                rows={2}
                placeholder={isAr ? 'اكتب فكرة أو سؤالاً معقداً...' : 'Ask a complex question or describe your product...'}
                className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {truthSummary
                    ? `${isAr ? 'درع الحقيقة' : 'Truth Shield'} ${truthSummary.shieldScore}%`
                    : (isAr ? '0 مفاتيح مطلوبة' : '0 API keys required')}
                </span>
                <button
                  type="button"
                  onClick={() => void handleThinkSubmit()}
                  className="whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  {isAr ? 'تحليل' : 'Analyze'}
                </button>
              </div>
            </div>
          </section>

          {/* Right Pane: Instant 1ms CSS-Toggled Viewports */}
          <section className="flex min-h-0 flex-col bg-slate-50 lg:col-span-7">
            {/* CHAT MODE: LiveArtifactStudio + 5-Agent War Room */}
            <div className={mode === 'chat' ? 'flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6' : 'hidden'}>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600">
                  {isAr ? 'مساحة المستندات الحية (LiveArtifactStudio)' : 'Live Artifact Canvas'}
                </label>
                <input
                  value={artifactTitle}
                  onChange={(e) => setArtifactTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-400 focus:outline-none"
                />
                <textarea
                  value={artifactText}
                  onChange={(e) => setArtifactText(e.target.value)}
                  rows={6}
                  placeholder={isAr ? 'ستُكتب المواصفة القابلة للتحرير هنا...' : 'Editable spec, essay, plan, or code lives here...'}
                  className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-relaxed text-slate-800 focus:border-slate-400 focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-2">
                  {(['pdf', 'xlsx', 'docx'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => handleExportDoc(fmt)}
                      className="inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Download size={12} />
                      <span>.{fmt.toUpperCase()}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-200 pt-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isAr ? 'مجلس النقاش الخماسي (CognitiveWarRoom)' : '5-Agent Debate Council'}
                </h3>
                {warRoom ? (
                  <div className="space-y-2.5">
                    {warRoom.statements.map((st) => (
                      <div key={st.role} className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">{st.title}</span>
                          <span className="text-slate-500 tabular-nums">{Math.round(st.confidence * 100)}%</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">{st.argument}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    {isAr ? 'أرسل سؤالاً على اليسار لعرض مداولات الوكلاء الخمسة.' : 'Submit a prompt on the left to inspect all 5 council perspectives.'}
                  </p>
                )}
              </div>
            </div>

            {/* DEEP RESEARCH MODE: DigitalTwinSimulator + Truth Shield + MetaSkillLearner */}
            <div className={mode === 'research' ? 'flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6' : 'hidden'}>
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isAr ? 'محاكاة 5 مسارات مستقبلية (DigitalTwinSimulator)' : '5-Path Decision Simulator'}
                </h3>
                {twinPaths ? (
                  <div className="space-y-2">
                    {twinPaths.paths.map((p) => (
                      <div key={p.id} className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">{p.label}</span>
                          <span className="text-slate-500 tabular-nums">
                            {p.probabilityPct}% · {p.score}/100
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{p.recommendedMitigation}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTwinPaths(DigitalTwinSimulator.simulateFivePaths(artifactTitle))}
                    className="whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    {isAr ? 'تشغيل المحاكاة الآن' : 'Simulate 5 Paths'}
                  </button>
                )}
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isAr ? 'متعلم المهارات الدائم (MetaSkillLearner)' : 'Meta-Skill Rule Compiler'}
                </h3>
                <div className="flex items-center gap-2">
                  <input
                    value={metaRuleInput}
                    onChange={(e) => setMetaRuleInput(e.target.value)}
                    placeholder={isAr ? 'مثال: استخدم الريال السعودي دائماً مع ضريبة 15%' : 'Example: Always format prices in SAR with 15% VAT'}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveMetaRule()}
                    className="whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    {isAr ? 'حفظ قاعدة' : 'Save Rule'}
                  </button>
                </div>
                {metaNote && <p className="text-xs text-slate-600">{metaNote}</p>}
              </div>
            </div>

            {/* STUDIO MODE: 4 Collapsible Drawers + Portal + SmartGPUArbiter + SovereignSyncMesh + Publisher + Mentor */}
            <div className={mode === 'studio' ? 'flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6' : 'hidden'}>
              <div className="space-y-2">
                <details open className="rounded-lg border border-slate-200 bg-white px-4 py-2.5">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-900">
                    {isAr ? '1. العالم والخريطة (World & Map)' : '1. World & Map'}
                  </summary>
                  <p className="mt-2 text-xs text-slate-600">
                    {isAr
                      ? `مجمّع الخريطة جاهز · ${gpuPackInfo.instanceCount.toLocaleString()} عنصر في ${gpuPackInfo.indirectDrawCalls} سحب رسم فقط`
                      : `Instanced world ready · ${gpuPackInfo.instanceCount.toLocaleString()} micro-props packed into ${gpuPackInfo.indirectDrawCalls} indirect draw calls (COOP/COEP-free OSM/Terrain compatible).`}
                  </p>
                </details>
                <details className="rounded-lg border border-slate-200 bg-white px-4 py-2.5">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-900">
                    {isAr ? '2. المظهر والخياط (Skin & Tailor)' : '2. Skin & Tailor'}
                  </summary>
                  <p className="mt-2 text-xs text-slate-600">
                    {isAr
                      ? 'خرطوشة الهياكل والملابس: biomech_skins.js (4,500 سطر) مع دعم كامل للغة العربية RTL.'
                      : 'Active cartridge: biomech_skins.js (4,500 lines) with parametric archetypes and RTL/LTR typography forge.'}
                  </p>
                </details>
                <details className="rounded-lg border border-slate-200 bg-white px-4 py-2.5">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-900">
                    {isAr ? '3. الفيزياء والصوت (Physics & Sound)' : '3. Physics & Sound'}
                  </summary>
                  <p className="mt-2 text-xs text-slate-600 tabular-nums">
                    {isAr
                      ? `تردد الفيزياء: ${thermalSample.physicsHz}Hz · نسبة البكسل: ${thermalSample.cappedDpr}x · إضاءة: ${thermalSample.giMode}`
                      : `Physics: ${thermalSample.physicsHz}Hz · DPR Cap: ${thermalSample.cappedDpr}x · GI: ${thermalSample.giMode} · pacejka_vehicles.js + imax_audio.js.`}
                  </p>
                </details>
                <details className="rounded-lg border border-slate-200 bg-white px-4 py-2.5">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-900">
                    {isAr ? '4. الملفات / كود AST (Files/AST Code)' : '4. Files/AST Code'}
                  </summary>
                  <p className="mt-2 font-mono text-[11px] text-slate-600 tabular-nums">
                    {`${BinaryASTCartridgeVault.subsystems.length} cartridges · ${TOTAL_CARTRIDGE_LINES.toLocaleString()} lines · ${BinaryASTCartridgeVault.format} · bridge=${workerBridgeInfo.bufferMode} · workers=${workerBridgeInfo.workerCount}`}
                  </p>
                </details>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                      <Cpu size={13} />
                      <span>{isAr ? 'جدولة كرت الشاشة (SmartGPUArbiter)' : 'VRAM Scheduler'}</span>
                    </span>
                    <span className="tabular-nums text-slate-500">{vramState.currentVramMb} MB</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {isAr
                      ? 'تفريغ VRAM بالكامل قبل اللعب لضمان 120 FPS.'
                      : 'Sequential OPFS load and device.destroy() flush before 120 FPS play.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      SmartGPUArbiter.flushVRAMBeforePlay();
                      setSyncNote(isAr ? 'تم تفريغ الذاكرة بالكامل (0 MB)' : 'VRAM flushed clean (0 MB)');
                    }}
                    className="inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    <RefreshCw size={12} />
                    <span>{isAr ? 'تفريغ الذاكرة' : 'Flush VRAM'}</span>
                  </button>
                </div>

                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-900">
                    {isAr ? 'المزامنة السيادية ($0/شهر)' : 'Sovereign Sync Mesh ($0/mo)'}
                  </div>
                  <select
                    value={syncAdapter}
                    onChange={(e) => setSyncAdapter(e.target.value as ByoStorageAdapter)}
                    className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                  >
                    <option value="local_usb_folder">{isAr ? 'مجلد محلي / USB' : 'Local USB / Folder'}</option>
                    <option value="google_drive_byo">Google Drive (BYO)</option>
                    <option value="cloudflare_r2_byo">Cloudflare R2 (BYO)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleCreateSyncSnapshot()}
                    className="whitespace-nowrap shrink-0 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    {isAr ? 'نسخة مشفرة' : 'Create Encrypted Snapshot'}
                  </button>
                  {syncNote && <p className="text-[11px] text-slate-600 tabular-nums">{syncNote}</p>}
                </div>
              </div>

              {portalBundle && (
                <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700 tabular-nums">
                  <span className="font-semibold text-slate-900">{portalBundle.portalId}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{portalBundle.projectedTotalLines.toLocaleString()} {isAr ? 'سطر مستهدف' : 'target lines'}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{portalBundle.blocksCount} {isAr ? 'كتلة' : 'blocks'}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{portalBundle.elapsedMs}ms</span>
                </div>
              )}

              <div className="space-y-3 border-t border-slate-200 pt-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isAr ? 'النشر الفوري (TitanInstantPublisher)' : 'Instant Publisher'}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['html_standalone', '.HTML'],
                      ['pwa_apk_ready', 'PWA / .APK'],
                      ['desktop_exe_ready', '.EXE Desktop'],
                      ['live_url', 'Live URL'],
                    ] as Array<[PublishTargetFormat, string]>
                  ).map(([fmt, label]) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setPublishFormat(fmt)}
                      className={`whitespace-nowrap shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium ${
                        publishFormat === fmt
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(['mada', 'apple_pay', 'tabby', 'stripe'] as PaywallRailId[]).map((rail) => (
                    <button
                      key={rail}
                      type="button"
                      onClick={() => toggleRail(rail)}
                      className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium ${
                        publishRails.includes(rail)
                          ? 'border-slate-900 bg-slate-100 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-500'
                      }`}
                    >
                      {rail.replace('_', ' ')}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handlePublish}
                    className="whitespace-nowrap shrink-0 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    {isAr ? 'تجهيز الحزمة' : 'Build Package'}
                  </button>
                </div>
                {publishNote && <p className="font-mono text-xs text-slate-600 tabular-nums">{publishNote}</p>}
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <BookOpen size={14} />
                    <span>{isAr ? 'المدرب التكيفي (AdaptiveMentorEngine)' : 'Adaptive Mentor Coach'}</span>
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">{studyPack.masteryPct}%</span>
                </div>
                <p className="text-xs text-slate-800">{activeQuestion.question}</p>
                <div className="flex flex-wrap gap-2">
                  {activeQuestion.options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        const ok = idx === activeQuestion.correctIndex;
                        const nextScore = AdaptiveMentorEngine.recordQuizOutcome(studyPack.topic, ok);
                        setMentorFeedback(
                          ok
                            ? `${isAr ? 'إجابة صحيحة' : 'Correct'} · ${nextScore}%`
                            : `${isAr ? 'راجع الشرح' : 'Review'}: ${activeQuestion.explanation}`
                        );
                        setMentorIndex((n) => n + 1);
                      }}
                      className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {mentorFeedback && <p className="text-xs text-slate-600">{mentorFeedback}</p>}
              </div>
            </div>

            {/* ENDLOCK GAMES FEED (/games): 1-Click Free Discovery */}
            <div className={mode === 'games' ? 'flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6' : 'hidden'}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {isAr ? 'ألعاب إندلوك (/games) — لعب مجاني بنقرة واحدة' : 'Endlock Games (/games) — 1-Click Free Feed'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isAr ? 'اختر لعبة للتشغيل الفوري أو افتحها للتعديل في الاستوديو.' : 'Launch instantly at zero server cost or remix directly inside Game Studio.'}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {ENDLOCK_DISCOVERY_GAMES.map((g) => (
                  <div key={g.id} className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{isAr ? g.titleAr : g.titleEn}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{isAr ? g.genreAr : g.genreEn}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playUiClick('glass');
                          if (onLaunchBuild) {
                            onLaunchBuild(g.prompt, 'game');
                          }
                        }}
                        className="inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                      >
                        <Play size={12} />
                        <span>{isAr ? 'العب الآن' : 'Play Now'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playUiClick('mech');
                          setTargetType('game');
                          setArtifactTitle(isAr ? g.titleAr : g.titleEn);
                          setPrompt(g.prompt);
                          setMode('studio');
                        }}
                        className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {isAr ? 'تعديل في الاستوديو' : 'Remix in Studio'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* LIVE RUN MODE: Director's Chair + AmbientSentinelDaemon + GhostHandsOperator + SwarmMindNetwork */}
            <div className={mode === 'live_run' ? 'flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6' : 'hidden'}>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    {isAr ? 'كرسي المخرج (Ctrl+D)' : "Director's Chair (Ctrl+D)"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {directorOpen
                      ? (isAr ? 'تم فتح أدوات تعديل المشهد والطقس والكاميرا الحية.' : 'Live weather, camera, physics, and spawn controls armed.')
                      : (isAr ? 'اضغط للتبديل السريع أثناء اللعب دون إيقاف الإطارات.' : 'Quick-toggle live mutations without stalling gameplay frames.')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playUiClick('glass');
                    setDirectorOpen((v) => !v);
                  }}
                  className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                >
                  {directorOpen ? (isAr ? 'إخفاء' : 'Hide') : 'Ctrl+D'}
                </button>
              </div>
              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
                <div className="text-xs font-semibold text-slate-900">
                  {isAr ? 'مشغل الأتمتة الآمن (GhostHandsOperator)' : 'Ghost Hands Operator (Permission-Gated)'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGhostPreview}
                    className="inline-flex whitespace-nowrap shrink-0 items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    <Play size={12} />
                    <span>{isAr ? 'تنفيذ الخطوة المعتمدة' : 'Run Approved Step'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGhostTakeover}
                    className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {isAr ? 'استلام التحكم فوراً' : 'Take Over Now'}
                  </button>
                </div>
                {ghostNote && <p className="text-xs text-slate-600">{ghostNote}</p>}
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
                <div className="text-xs font-semibold text-slate-900">
                  {isAr ? 'المراقب الاستباقي (AmbientSentinelDaemon)' : 'Ambient Sentinel Watchers'}
                </div>
                <button
                  type="button"
                  onClick={handleAddSentinel}
                  className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                >
                  {isAr ? 'إضافة وفحص مراقب مبيعات ZATCA' : 'Test ZATCA Sales Watcher'}
                </button>
                {sentinelNote && <p className="text-xs text-slate-600 tabular-nums">{sentinelNote}</p>}
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <ShieldCheck size={13} />
                  <span>{isAr ? 'شبكة مشاركة المهارات المشفرة (< 2KB)' : 'Swarm Mind Network (< 2KB Encrypted Skills)'}</span>
                </div>
                <button
                  type="button"
                  onClick={handlePackSwarmSkill}
                  className="block whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                >
                  {isAr ? 'حزم مهارة بدون تسريب للمحادثات' : 'Pack Skill (Strip Private Chat)'}
                </button>
                {swarmNote && <p className="font-mono text-xs text-slate-600 tabular-nums">{swarmNote}</p>}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
