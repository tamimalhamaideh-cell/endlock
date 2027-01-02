import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Dices,
  Flame,
  GraduationCap,
  Mic,
  Play,
  ShieldAlert,
  Sparkles,
  Square,
  ThumbsUp,
  Upload,
  UserCheck,
  Video,
  Wand2,
  X,
} from 'lucide-react';

export type FounderLabTabId = 'test' | 'rival' | 'mystery' | 'shopper' | 'pitch';

export interface FounderLabModalProps {
  open: boolean;
  projectTitle: string;
  projectNiche?: string;
  liveUrl?: string;
  onClose: () => void;
  onApplyPrompt?: (prompt: string) => void;
}

interface ChaosEvent {
  id: string;
  title: string;
  detail: string;
  severity: 'High' | 'Critical' | 'Spike';
  options: Array<{ label: string; scoreDelta: number; feedback: string }>;
}

const CHAOS_EVENTS: ChaosEvent[] = [
  {
    id: 'spike',
    title: 'Viral Traffic Spike (8× normal load)',
    detail: 'A creator just posted your link. Checkout latency jumped from 180ms to 2.4s.',
    severity: 'Spike',
    options: [
      {
        label: 'Enable edge caching & queue burst orders',
        scoreDelta: 22,
        feedback: 'Calm engineering move — checkout stays responsive with zero dropped carts.',
      },
      {
        label: 'Take the whole site offline in panic',
        scoreDelta: 4,
        feedback: 'You lost peak viral momentum when simple caching would have handled it.',
      },
    ],
  },
  {
    id: 'bug',
    title: 'Mobile Coupon Button Bug Ticket',
    detail: '3 iPhone shoppers report the promo code input overflows on small screens.',
    severity: 'High',
    options: [
      {
        label: 'Ship a surgical CSS fix + reply directly to buyers',
        scoreDelta: 24,
        feedback: 'Fast targeted hot-patch + personal reply turns annoyed users into fans.',
      },
      {
        label: 'Rewrite the entire checkout page from scratch',
        scoreDelta: 6,
        feedback: 'Full rewrites under pressure introduce bigger regressions.',
      },
    ],
  },
  {
    id: 'query',
    title: 'Slow Database Query Alert',
    detail: 'Orders list query is scanning full table rows at 1,850ms p95.',
    severity: 'Critical',
    options: [
      {
        label: 'Add index + limit payload to 25 paginated rows',
        scoreDelta: 26,
        feedback: 'Classic production win — p95 drops below 40ms immediately.',
      },
      {
        label: 'Ignore it until tomorrow morning',
        scoreDelta: 2,
        feedback: 'Unchecked slow queries cascade into timeouts during peak hours.',
      },
    ],
  },
  {
    id: 'refund',
    title: 'Angry First-Time Buyer DM',
    detail: 'Customer asks why tracking hasn’t moved after 4 hours.',
    severity: 'High',
    options: [
      {
        label: 'Respond warmly with ETA + small loyalty perk',
        scoreDelta: 28,
        feedback: 'Clear empathy saves reviews and builds repeat trust.',
      },
      {
        label: 'Send a stiff policy link and close ticket',
        scoreDelta: 5,
        feedback: 'Robotic policy replies spark public refund complaints.',
      },
    ],
  },
];

const MYSTERY_TAGS = [
  'Gaming',
  'Under $15',
  'Digital',
  'Fitness',
  'Study',
  'Creators',
  'Local Shop',
  'SaaS',
];

interface PitchEntry {
  id: string;
  founderName: string;
  appTitle: string;
  liveUrl: string;
  tagline: string;
  votes: number;
  votedByMe?: boolean;
  pinnedTop?: boolean;
  videoUrl?: string;
  createdAt: number;
}

const PITCH_STORAGE_KEY = 'endlock_founder_lab_pitches_v1';

const DEFAULT_PITCHES: PitchEntry[] = [
  {
    id: 'p_top_1',
    founderName: 'Maya Chen',
    appTitle: 'SnapHabit Pro',
    liveUrl: '/?live=snaphabit',
    tagline: 'Streak-based study timer for med students — hit 420 active users in week one.',
    votes: 48,
    pinnedTop: true,
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'p_2',
    founderName: 'Tariq Haddad',
    appTitle: 'RoastDrop',
    liveUrl: '/?live=roastdrop',
    tagline: 'QR table menu & bean subscription with live Haggle Bot bundles.',
    votes: 31,
    createdAt: Date.now() - 86400000,
  },
];

function loadSavedPitches(): PitchEntry[] {
  if (typeof window === 'undefined') return DEFAULT_PITCHES;
  try {
    const raw = window.localStorage.getItem(PITCH_STORAGE_KEY);
    if (!raw) return DEFAULT_PITCHES;
    const parsed = JSON.parse(raw) as PitchEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PITCHES;
  } catch {
    return DEFAULT_PITCHES;
  }
}

function savePitches(list: PitchEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Strip transient blob: URLs before serializing to localStorage
    const clean = list.map((p) => ({
      ...p,
      videoUrl: p.videoUrl && p.videoUrl.startsWith('blob:') ? undefined : p.videoUrl,
    }));
    window.localStorage.setItem(PITCH_STORAGE_KEY, JSON.stringify(clean.slice(0, 25)));
  } catch {
    // ignore storage errors
  }
}

export const FounderLabModal: React.FC<FounderLabModalProps> = ({
  open,
  projectTitle,
  projectNiche,
  liveUrl,
  onClose,
  onApplyPrompt,
}) => {
  const [activeTab, setActiveTab] = useState<FounderLabTabId>('test');

  // Tab 1: 🔥 Test Me (60s Launch Chaos Simulator)
  const [chaosRunning, setChaosRunning] = useState(false);
  const [chaosTimeLeft, setChaosTimeLeft] = useState(60);
  const [chaosIndex, setChaosIndex] = useState(0);
  const [chaosScore, setChaosScore] = useState(0);
  const [chaosDone, setChaosDone] = useState(false);
  const [chaosFeedback, setChaosFeedback] = useState<string | null>(null);
  const [copiedScorecard, setCopiedScorecard] = useState(false);

  // Tab 2: 🥷 Shadow Rival
  const rivalBrand = useMemo(() => {
    const base = (projectNiche || projectTitle || 'Studio').split(/\s+/)[0] || 'Apex';
    return `Apex ${base.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'Labs'}`;
  }, [projectNiche, projectTitle]);
  const [rivalFlashActive, setRivalFlashActive] = useState(false);

  // Tab 3: 🎰 Mystery Box
  const [selectedTags, setSelectedTags] = useState<string[]>(['Digital', 'Under $15']);
  const [mysteryResult, setMysteryResult] = useState<{
    name: string;
    hook: string;
    price: string;
    prompt: string;
  } | null>(null);

  // Tab 4: 🕵️ Mystery Shopper (no state needed — instant persona review cards)
  // Tab 5: 🎤 Pitch Arena
  const [pitches, setPitches] = useState<PitchEntry[]>(() => loadSavedPitches());
  const [pitchFounder, setPitchFounder] = useState('');
  const [pitchTagline, setPitchTagline] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);
  const [pitchNotice, setPitchNotice] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!chaosRunning || chaosDone) return;
    const t = window.setInterval(() => {
      setChaosTimeLeft((prev) => {
        if (prev <= 1) {
          setChaosRunning(false);
          setChaosDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [chaosRunning, chaosDone]);

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  if (!open) return null;

  const startChaos = () => {
    setChaosRunning(true);
    setChaosTimeLeft(60);
    setChaosIndex(0);
    setChaosScore(0);
    setChaosDone(false);
    setChaosFeedback(null);
    setCopiedScorecard(false);
  };

  const answerChaos = (scoreDelta: number, feedback: string) => {
    const speedBonus = Math.min(4, Math.floor(chaosTimeLeft / 18));
    setChaosScore((s) => Math.min(100, s + Math.min(25, scoreDelta + speedBonus)));
    setChaosFeedback(feedback);
    if (chaosIndex + 1 >= CHAOS_EVENTS.length) {
      setChaosRunning(false);
      setChaosDone(true);
    } else {
      setChaosIndex((i) => i + 1);
    }
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= 3) return [...prev.slice(1), tag];
      return [...prev, tag];
    });
  };

  const spinMysteryBox = () => {
    const tags = selectedTags.length > 0 ? selectedTags : ['Digital', 'Under $15'];
    const tagLine = tags.join(' + ');
    const concepts = [
      {
        name: `${tags[0]} Sprint Pass`,
        hook: `Instant micro-offer crafted for ${tagLine} buyers who want results in 15 minutes.`,
        price: tags.includes('Under $15') ? '$9 one-time + $4 upsell bundle' : '$19 launch pack',
      },
      {
        name: `Pocket ${tags[0]} Kit`,
        hook: `Zero-bloat ${tagLine} companion with live progress streaks and shareable wins.`,
        price: tags.includes('Under $15') ? '$12 instant unlock' : '$24 starter tier',
      },
      {
        name: `Daily ${tags[0]} Vault`,
        hook: `Bite-sized challenges & drop-in templates built specifically for ${tagLine}.`,
        price: tags.includes('Under $15') ? '$7/mo or $14 lifetime' : '$29 founder pass',
      },
    ];
    const picked = concepts[Math.floor(Math.random() * concepts.length)];
    setMysteryResult({
      ...picked,
      prompt: `Build ${picked.name}: ${picked.hook}. Target pricing: ${picked.price}. Include clean purple/white modern dashboard, instant guest checkout, streak tracking, and mobile-first layout.`,
    });
  };

  const handleToggleRecordPitch = async () => {
    setPitchNotice(null);
    if (recording) {
      mediaRecorderRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      setRecording(false);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPitchNotice('Camera/mic recording not available in this browser — upload a short video file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      mediaStreamRef.current = stream;
      const chunks: BlobPart[] = [];
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        setRecordedBlobUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((tr) => tr.stop());
      };
      mr.start();
      setRecording(true);
      window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
          setRecording(false);
        }
      }, 60000);
    } catch {
      setPitchNotice('Permission denied for camera/mic — you can still upload a 30–60s video or post your live link pitch.');
    }
  };

  const handleSubmitPitch = (e: React.FormEvent) => {
    e.preventDefault();
    const tagline = pitchTagline.trim();
    if (!tagline) return;
    const entry: PitchEntry = {
      id: `p_${Date.now().toString(36)}`,
      founderName: pitchFounder.trim() || 'Indie Founder',
      appTitle: projectTitle || 'My Endlock App',
      liveUrl: liveUrl || '/?live=my-app',
      tagline,
      votes: 1,
      votedByMe: true,
      videoUrl: recordedBlobUrl || undefined,
      createdAt: Date.now(),
    };
    const next = [entry, ...pitches];
    setPitches(next);
    savePitches(next);
    setPitchTagline('');
    setRecordedBlobUrl(null);
    setPitchNotice('Pitch published to Pitch Arena!');
  };

  const handleVotePitch = (id: string) => {
    const next = pitches.map((p) => {
      if (p.id !== id) return p;
      const toggled = !p.votedByMe;
      return {
        ...p,
        votedByMe: toggled,
        votes: Math.max(0, p.votes + (toggled ? 1 : -1)),
      };
    });
    setPitches(next);
    savePitches(next);
  };

  const triggerPromptAndClose = (prompt: string) => {
    onApplyPrompt?.(prompt);
    onClose();
  };

  const tabs: Array<{ id: FounderLabTabId; label: string; icon: React.ReactNode }> = [
    { id: 'test', label: 'Test Me', icon: <Flame size={13} /> },
    { id: 'rival', label: 'Shadow Rival', icon: <ShieldAlert size={13} /> },
    { id: 'mystery', label: 'Mystery Box', icon: <Dices size={13} /> },
    { id: 'shopper', label: 'Mystery Shopper', icon: <UserCheck size={13} /> },
    { id: 'pitch', label: 'Pitch Arena', icon: <Mic size={13} /> },
  ];

  const sortedPitches = [...pitches].sort((a, b) => {
    if (a.pinnedTop && !b.pinnedTop) return -1;
    if (!a.pinnedTop && b.pinnedTop) return 1;
    return b.votes - a.votes;
  });

  const currentChaos = CHAOS_EVENTS[Math.min(chaosIndex, CHAOS_EVENTS.length - 1)];

  return (
    <div className="fixed inset-0 z-[185] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-900/15 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-900/15 bg-[#F8FAFC] px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7C3AED] text-white shadow-sm">
              <GraduationCap size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-slate-900">
                Founder Lab — Coaching &amp; Community Suite
              </h2>
              <p className="truncate text-[11px] text-slate-500">
                5 interactive $0 launch simulators tailored to{' '}
                <strong className="text-slate-800">{projectTitle || 'your project'}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Founder Lab"
            className="rounded-lg border border-slate-900/15 bg-white p-1.5 text-slate-600 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-900/15 bg-white px-5 py-2.5">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'border-[#7C3AED] bg-[#7C3AED] text-white shadow-xs'
                    : 'border-slate-900/15 bg-[#F8FAFC] text-slate-700 hover:border-[#7C3AED]/50 hover:text-[#7C3AED]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* 1. 🔥 TEST ME */}
          {activeTab === 'test' && (
            <div className="space-y-4">
              {!chaosRunning && !chaosDone && (
                <div className="rounded-2xl border border-slate-900/15 bg-[#F8FAFC] p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7C3AED]/10 text-[#7C3AED]">
                    <Flame size={24} />
                  </div>
                  <h3 className="mt-3 text-base font-extrabold text-slate-900">
                    60-Second Launch Chaos Simulator
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-600">
                    Handle simulated viral traffic spikes, mobile bugs, slow queries, and angry DMs to earn your Founder Stress Scorecard (0–100).
                  </p>
                  <button
                    type="button"
                    onClick={startChaos}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#6D28D9]"
                  >
                    <Play size={14} />
                    <span>Start 60s Simulation</span>
                  </button>
                </div>
              )}

              {chaosRunning && currentChaos && (
                <div className="space-y-4 rounded-2xl border border-slate-900/15 bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-700 border border-rose-200">
                      {currentChaos.severity} · Incident {chaosIndex + 1}/{CHAOS_EVENTS.length}
                    </span>
                    <span className="font-mono text-sm font-black text-[#7C3AED]">
                      {chaosTimeLeft}s left · Score {chaosScore}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">{currentChaos.title}</h4>
                    <p className="mt-1 text-xs text-slate-600">{currentChaos.detail}</p>
                  </div>
                  {chaosFeedback && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[11.5px] font-semibold text-blue-900">
                      {chaosFeedback}
                    </div>
                  )}
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {currentChaos.options.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => answerChaos(opt.scoreDelta, opt.feedback)}
                        className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3.5 text-start text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:bg-[#7C3AED]/5"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {chaosDone && (
                <div className="rounded-2xl border border-[#7C3AED]/30 bg-gradient-to-br from-[#F5F3FF] to-white p-6 text-center">
                  <Award size={28} className="mx-auto text-[#7C3AED]" />
                  <p className="mt-2 text-[11px] font-extrabold uppercase tracking-wider text-[#2563EB]">
                    Founder Stress Scorecard
                  </p>
                  <div className="mt-1 font-mono text-4xl font-black text-slate-900">
                    {chaosScore} / 100
                  </div>
                  <p className="mt-2 text-xs text-slate-600">
                    {chaosScore >= 80
                      ? 'Ice-cold operator! Ready to handle real viral launch traffic.'
                      : chaosScore >= 50
                        ? 'Solid instincts — practice fast surgical fixes to hit 90+.'
                        : 'Great warm-up! Run another 60s drill to sharpen launch calm.'}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const text = `I scored ${chaosScore}/100 on the Endlock Founder Lab 60s Launch Chaos Simulator!`;
                        void navigator.clipboard?.writeText(text).catch(() => {});
                        setCopiedScorecard(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white px-4 py-2 text-xs font-bold text-slate-900 hover:border-[#7C3AED]"
                    >
                      {copiedScorecard ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      <span>{copiedScorecard ? 'Scorecard Copied!' : 'Share Scorecard'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={startChaos}
                      className="rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white hover:bg-[#6D28D9]"
                    >
                      Run Again
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. 🥷 SHADOW RIVAL */}
          {activeTab === 'rival' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4">
                <div>
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-rose-600">
                    Simulated Competitor Bot
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">{rivalBrand}</h3>
                  <p className="text-xs text-slate-600">
                    {rivalFlashActive
                      ? `ALERT: ${rivalBrand} just launched a 24h 20%-off bundle targeting your exact buyers.`
                      : `Monitoring your niche for ${projectTitle}. Launch a rival move to test your counter-strategy.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRivalFlashActive((v) => !v)}
                  className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7C3AED]"
                >
                  {rivalFlashActive ? 'Reset Rival Alert' : 'Simulate Flash Sale'}
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    title: 'Beat Their Bundle',
                    desc: 'Add a VIP value bundle with instant bonus perk instead of cutting price.',
                    prompt:
                      'Add a high-converting VIP Bundle section with a limited-time bonus perk and clear savings badge while keeping current colors and layout.',
                  },
                  {
                    title: 'Trust Guarantee Bar',
                    desc: 'Out-trust the rival with a 30-day promise and social proof row.',
                    prompt:
                      'Add a clean 30-day satisfaction guarantee and verified buyer ratings trust strip under the hero section without changing the theme.',
                  },
                  {
                    title: '1-Click Checkout Speed',
                    desc: 'Remove extra form fields so shoppers finish in under 15 seconds.',
                    prompt:
                      'Streamline the checkout/action flow with an express guest button and instant confirmation toast while keeping existing styling.',
                  },
                ].map((strat, i) => (
                  <div key={i} className="flex flex-col rounded-xl border border-slate-900/15 bg-white p-4">
                    <h4 className="text-xs font-extrabold text-slate-900">{strat.title}</h4>
                    <p className="mt-1 flex-1 text-[11px] text-slate-600">{strat.desc}</p>
                    <button
                      type="button"
                      onClick={() => triggerPromptAndClose(strat.prompt)}
                      className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#6D28D9]"
                    >
                      <Wand2 size={12} />
                      <span>Apply Counter-Move</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. 🎰 MYSTERY BOX */}
          {activeTab === 'mystery' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4">
                <h3 className="text-xs font-extrabold text-slate-900">
                  Pick 2–3 tags and spin for a fresh micro-product concept:
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {MYSTERY_TAGS.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                            : 'border-slate-900/15 bg-white text-slate-700 hover:border-[#7C3AED]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={spinMysteryBox}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700"
                >
                  <Dices size={14} />
                  <span>Spin Mystery Box</span>
                </button>
              </div>
              {mysteryResult && (
                <div className="rounded-2xl border border-[#7C3AED]/30 bg-white p-5 shadow-sm">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                    Unlocked Concept
                  </div>
                  <h4 className="mt-1 text-base font-extrabold text-slate-900">
                    {mysteryResult.name}
                  </h4>
                  <p className="mt-1 text-xs text-slate-600">{mysteryResult.hook}</p>
                  <p className="mt-2 font-mono text-xs font-bold text-[#2563EB]">
                    Pricing: {mysteryResult.price}
                  </p>
                  <button
                    type="button"
                    onClick={() => triggerPromptAndClose(mysteryResult.prompt)}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#6D28D9]"
                  >
                    <Sparkles size={13} />
                    <span>Build This Now</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 4. 🕵️ MYSTERY SHOPPER */}
          {activeTab === 'shopper' && (
            <div className="grid gap-3 md:grid-cols-3">
              {[
                {
                  persona: 'The Broke Skeptic',
                  quote:
                    'Why should I trust this in 5 seconds? Show me real value and zero hidden fees before asking me to click.',
                  fixLabel: 'Add Transparent Pricing & Guarantee',
                  prompt:
                    'Add a clear transparent pricing card with zero hidden fees and a short trust guarantee badge without altering existing colors.',
                },
                {
                  persona: 'The Impulse Buyer',
                  quote:
                    'Cool vibe — I want one big button to grab it now with a playful deal timer or limited drop counter.',
                  fixLabel: 'Add Express CTA & Urgency Strip',
                  prompt:
                    'Sharpen the primary call-to-action button for instant 1-tap buying and add a clean limited-drop counter right beneath it.',
                },
                {
                  persona: 'The Picky Parent',
                  quote:
                    'Font looks tiny on my phone and I want to know how refunds and customer support actually work.',
                  fixLabel: 'Boost Mobile Readability & FAQ',
                  prompt:
                    'Add a concise 3-question FAQ covering support and refunds and improve mobile button padding and text readability.',
                },
              ].map((item, idx) => (
                <div key={idx} className="flex flex-col rounded-xl border border-slate-900/15 bg-white p-4">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                    <UserCheck size={14} className="text-[#7C3AED]" />
                    <span>{item.persona}</span>
                  </div>
                  <p className="mt-2 flex-1 rounded-lg border border-slate-100 bg-[#F8FAFC] p-3 text-[11.5px] leading-relaxed text-slate-700">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={() => triggerPromptAndClose(item.prompt)}
                    className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#7C3AED]/30 bg-[#7C3AED]/10 px-3 py-1.5 text-[11px] font-bold text-[#6D28D9] hover:bg-[#7C3AED] hover:text-white"
                  >
                    <Wand2 size={12} />
                    <span>{item.fixLabel}</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 5. 🎤 PITCH ARENA */}
          {activeTab === 'pitch' && (
            <div className="space-y-4">
              <form
                onSubmit={handleSubmitPitch}
                className="space-y-3 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-900">
                    Post a 30–60s Founder Pitch for {projectTitle || 'Your App'}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleRecordPitch()}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                        recording
                          ? 'bg-rose-600 text-white'
                          : 'border border-slate-900/15 bg-white text-slate-900 hover:border-[#7C3AED]'
                      }`}
                    >
                      {recording ? <Square size={11} className="fill-white" /> : <Video size={12} />}
                      <span>{recording ? 'Stop Recording' : 'Record Video'}</span>
                    </button>
                    <input
                      ref={uploadInputRef}
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setRecordedBlobUrl(URL.createObjectURL(file));
                          setPitchNotice(`Attached "${file.name}"`);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => uploadInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-900 hover:border-[#7C3AED]"
                    >
                      <Upload size={12} />
                      <span>Upload Clip</span>
                    </button>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={pitchFounder}
                    onChange={(e) => setPitchFounder(e.target.value)}
                    placeholder="Your name"
                    className="rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                  />
                  <input
                    type="text"
                    value={pitchTagline}
                    onChange={(e) => setPitchTagline(e.target.value)}
                    placeholder="1-line pitch for what makes your app special..."
                    className="rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#7C3AED] sm:col-span-2"
                  />
                </div>
                {recordedBlobUrl && (
                  <video
                    src={recordedBlobUrl}
                    controls
                    className="h-36 w-full rounded-lg border border-slate-900/15 bg-slate-900 object-cover"
                  />
                )}
                {pitchNotice && (
                  <p className="text-[11px] font-semibold text-[#2563EB]">{pitchNotice}</p>
                )}
                <button
                  type="submit"
                  disabled={!pitchTagline.trim()}
                  className="rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                >
                  Publish to Pitch Arena
                </button>
              </form>

              <div className="space-y-2.5">
                {sortedPitches.map((p) => (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-3.5 ${
                      p.pinnedTop
                        ? 'border-[#7C3AED]/40 bg-[#F5F3FF]/60'
                        : 'border-slate-900/15 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {p.pinnedTop && (
                            <span className="rounded bg-[#7C3AED] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                              Top Founder
                            </span>
                          )}
                          <span className="text-xs font-extrabold text-slate-900">
                            {p.appTitle}
                          </span>
                          <span className="text-[11px] text-slate-500">by {p.founderName}</span>
                          <span className="font-mono text-[10.5px] text-[#2563EB]">{p.liveUrl}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-700">{p.tagline}</p>
                        {p.videoUrl && (
                          <video
                            src={p.videoUrl}
                            controls
                            className="mt-2 h-32 w-full max-w-xs rounded-lg border border-slate-900/15 bg-slate-900"
                          />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleVotePitch(p.id)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                          p.votedByMe
                            ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                            : 'border-slate-900/15 bg-white text-slate-800 hover:border-[#7C3AED]'
                        }`}
                      >
                        <ThumbsUp size={12} />
                        <span className="font-mono">{p.votes}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
