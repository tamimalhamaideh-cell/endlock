import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { StudioLangCode } from '@/services/i18nEngine';
import {
  getMicStatusLabels,
  getStopTalkingLabel,
  getVoiceLocalePack,
  type BuildTimelineStageId,
  type PromptRationaleItem,
  type VoiceGenderMode,
} from '@/services/voiceArchitectEngine';

export const TIMELINE_STAGE_ORDER: BuildTimelineStageId[] = [
  'prompt',
  'arch',
  'ui',
  'qa',
  'ready',
];

export interface SoundwaveEqualizerProps {
  active: boolean;
  tone?: 'blue' | 'white' | 'emerald';
  compact?: boolean;
}

export const SoundwaveEqualizer: React.FC<SoundwaveEqualizerProps> = ({
  active,
  tone = 'blue',
  compact = false,
}) => {
  const barColor =
    tone === 'white'
      ? 'bg-white'
      : tone === 'emerald'
        ? 'bg-gradient-to-t from-emerald-500 to-teal-400'
        : 'bg-gradient-to-t from-[#2563EB] to-[#7C3AED]';
  const heightClass = compact ? 'h-3' : 'h-3.5';
  const durations = ['0.72s', '0.56s', '0.84s', '0.64s'];
  const delays = ['0s', '0.12s', '0.22s', '0.08s'];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-end gap-[2px] ${heightClass}`}
    >
      {durations.map((dur, i) => (
        <span
          key={i}
          className={`w-[2.5px] rounded-full ${barColor} ${heightClass} origin-bottom transition-transform ${
            active ? '' : 'opacity-40'
          }`}
          style={{
            transform: active ? undefined : `scaleY(${[0.35, 0.55, 0.4, 0.6][i]})`,
            animation: active ? `endlockWaveBar ${dur} ease-in-out ${delays[i]} infinite` : 'none',
          }}
        />
      ))}
    </span>
  );
};

export interface VoiceModeSwitcherBarProps {
  lang: StudioLangCode;
  voiceMode: VoiceGenderMode;
  isSpeaking: boolean;
  activeVoiceName: string | null;
  micHearEnabled: boolean;
  micPausedForSpeech?: boolean;
  onChangeMode: (mode: VoiceGenderMode) => void;
  onToggleMicHearing: () => void;
  onStopSpeaking: () => void;
  compact?: boolean;
  phoneMode?: boolean;
}

export const VoiceModeSwitcherBar: React.FC<VoiceModeSwitcherBarProps> = ({
  lang,
  voiceMode,
  isSpeaking,
  activeVoiceName,
  micHearEnabled,
  micPausedForSpeech = false,
  onChangeMode,
  onToggleMicHearing,
  onStopSpeaking,
  compact = false,
  phoneMode = false,
}) => {
  const pack = getVoiceLocalePack(lang);
  const micLabels = getMicStatusLabels(lang);

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#2563EB]/25 bg-gradient-to-r from-[#2563EB]/6 via-white to-[#7C3AED]/8 p-1 shadow-[0_2px_10px_rgba(37,99,235,0.06)] ${
        compact ? 'text-[10.5px]' : 'text-[11px]'
      }`}
      role="group"
      aria-label="Endlock AI Voice & Microphone Controls"
    >
      {/* Real-Time Microphone Listen / Mute Toggle */}
      <button
        type="button"
        onClick={onToggleMicHearing}
        title={micHearEnabled ? (micPausedForSpeech ? micLabels.pausedSpeaking : micLabels.hearingYou) : micLabels.micMuted}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 font-bold transition ${
          micHearEnabled
            ? micPausedForSpeech
              ? 'border-blue-300 bg-blue-50 text-[#1D4ED8]'
              : 'border-emerald-400 bg-emerald-50 text-emerald-800 shadow-[0_0_0_2px_rgba(16,185,129,0.16)]'
            : 'border-[#E2E8F0] bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-700'
        } ${phoneMode ? 'min-h-[36px] px-3' : ''}`}
      >
        {micHearEnabled ? (
          micPausedForSpeech ? (
            <Mic size={12} className="text-[#2563EB]" />
          ) : (
            <>
              <SoundwaveEqualizer active tone="emerald" compact />
              <Mic size={11} className="text-emerald-600" />
            </>
          )
        ) : (
          <MicOff size={12} className="text-slate-500" />
        )}
        <span>
          {micHearEnabled
            ? micPausedForSpeech
              ? micLabels.pausedSpeaking
              : micLabels.hearingYou
            : micLabels.micMuted}
        </span>
      </button>

      <span className="h-4 w-[1px] bg-[#E2E8F0]" aria-hidden="true" />

      <button
        type="button"
        onClick={() => onChangeMode('male')}
        title={activeVoiceName && voiceMode === 'male' ? activeVoiceName : pack.maleLabel}
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 font-semibold transition ${
          voiceMode === 'male'
            ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-sm'
            : 'text-slate-700 hover:bg-white hover:text-[#2563EB]'
        } ${phoneMode ? 'min-h-[36px] px-2.5' : ''}`}
      >
        <span aria-hidden="true">👨</span>
        <span>{pack.maleLabel}</span>
      </button>

      <button
        type="button"
        onClick={() => onChangeMode('female')}
        title={activeVoiceName && voiceMode === 'female' ? activeVoiceName : pack.femaleLabel}
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 font-semibold transition ${
          voiceMode === 'female'
            ? 'bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm'
            : 'text-slate-700 hover:bg-white hover:text-[#7C3AED]'
        } ${phoneMode ? 'min-h-[36px] px-2.5' : ''}`}
      >
        <span aria-hidden="true">👩</span>
        <span>{pack.femaleLabel}</span>
      </button>

      <button
        type="button"
        onClick={() => onChangeMode('mute')}
        title={pack.muteLabel}
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 font-semibold transition ${
          voiceMode === 'mute'
            ? 'bg-slate-800 text-white shadow-sm'
            : 'text-slate-600 hover:bg-white hover:text-slate-900'
        } ${phoneMode ? 'min-h-[36px] px-2.5' : ''}`}
      >
        {voiceMode === 'mute' ? <VolumeX size={12} /> : <span aria-hidden="true">🔇</span>}
        <span className="hidden sm:inline">{pack.muteLabel}</span>
      </button>

      {(isSpeaking || micHearEnabled) && (
        <button
          type="button"
          onClick={onStopSpeaking}
          title={getStopTalkingLabel(lang)}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-400 bg-rose-600 px-2.5 py-1 font-extrabold text-white shadow-sm transition hover:bg-rose-700 ${
            phoneMode ? 'min-h-[36px] px-3' : ''
          }`}
        >
          <Square size={10} className="fill-white" />
          <span>{getStopTalkingLabel(lang)}</span>
        </button>
      )}
      {!isSpeaking && !micHearEnabled && voiceMode !== 'mute' && (
        <span
          title={activeVoiceName || pack.voiceReadyLabel}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/70 px-2 py-1 font-semibold text-[#2563EB]"
        >
          <SoundwaveEqualizer active={false} compact />
          <span className="hidden md:inline">{pack.voiceReadyLabel}</span>
        </span>
      )}
    </div>
  );
};

export interface LiveHearingTranscriptBarProps {
  lang: StudioLangCode;
  interimText: string;
  pausedForSpeech: boolean;
  audioLevel?: number;
  onMute: () => void;
  onStopTalking?: () => void;
}

export const LiveHearingTranscriptBar: React.FC<LiveHearingTranscriptBarProps> = ({
  lang,
  interimText,
  pausedForSpeech,
  audioLevel = 0,
  onMute,
  onStopTalking,
}) => {
  const labels = getMicStatusLabels(lang);
  const stopLabel = getStopTalkingLabel(lang);
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const meterWeights = [0.45, 0.8, 1.0, 0.72, 0.5];

  return (
    <div
      className={`mx-3 mb-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-start text-[11.5px] transition ${
        pausedForSpeech
          ? 'border-[#2563EB]/25 bg-blue-50/70 text-[#1D4ED8]'
          : 'border-emerald-300 bg-emerald-50/90 text-emerald-950 shadow-[0_2px_10px_rgba(16,185,129,0.12)]'
      }`}
    >
      <span className="flex shrink-0 items-center gap-1.5">
        <span
          className={`h-2 w-2 rounded-full ${
            pausedForSpeech ? 'bg-[#2563EB]' : 'animate-ping bg-emerald-500'
          }`}
        />
        {pausedForSpeech ? (
          <SoundwaveEqualizer active={false} tone="blue" compact />
        ) : (
          <span
            aria-label="Live microphone input level"
            className="inline-flex h-3.5 items-end gap-[2px]"
          >
            {meterWeights.map((weight, idx) => {
              const barPct = Math.round(
                Math.max(22, Math.min(100, (0.18 + clampedLevel * 0.95 * weight) * 100))
              );
              const heightClass =
                barPct >= 82
                  ? 'h-3.5'
                  : barPct >= 62
                    ? 'h-2.5'
                    : barPct >= 40
                      ? 'h-2'
                      : 'h-1.5';
              return (
                <span
                  key={idx}
                  className={`w-[2.5px] rounded-full bg-gradient-to-t from-emerald-600 to-teal-400 transition-all duration-75 ${heightClass}`}
                />
              );
            })}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 truncate font-medium">
        {pausedForSpeech
          ? labels.pausedSpeaking
          : interimText
            ? `🎙️ ${labels.hearingYou}: ${interimText}`
            : `🎙️ ${labels.hearingYou}: ${labels.livePlaceholder}`}
      </span>
      {onStopTalking && (
        <button
          type="button"
          onClick={onStopTalking}
          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm hover:bg-rose-700"
        >
          <Square size={9} className="fill-white" />
          <span>{stopLabel}</span>
        </button>
      )}
      <button
        type="button"
        onClick={onMute}
        className="shrink-0 rounded-md border border-emerald-300/70 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 hover:border-rose-300 hover:text-rose-600"
      >
        {labels.micMuted}
      </button>
    </div>
  );
};

export interface LivePromptWriterCardProps {
  prompt: string;
  lang: StudioLangCode;
  activeStage: BuildTimelineStageId;
  completedStages: BuildTimelineStageId[];
  isGame?: boolean;
  voiceMode: VoiceGenderMode;
  onReplayNarration: () => void;
}

export const LivePromptWriterCard: React.FC<LivePromptWriterCardProps> = ({
  prompt,
  lang,
  activeStage,
  completedStages,
  isGame = false,
  voiceMode,
  onReplayNarration,
}) => {
  const pack = getVoiceLocalePack(lang);
  const rationaleList: PromptRationaleItem[] = isGame ? pack.gameRationaleItems : pack.rationaleItems;
  const [typedCount, setTypedCount] = useState<number>(0);

  useEffect(() => {
    setTypedCount(0);
    if (!prompt) return;

    // Smooth character-by-character typewriter (~24ms tick, adapts step so long prompts finish in ~1.8s–2.4s)
    const stepSize = Math.max(1, Math.ceil(prompt.length / 88));
    const timer = window.setInterval(() => {
      setTypedCount((prev) => {
        const next = Math.min(prompt.length, prev + stepSize);
        if (next >= prompt.length) {
          window.clearInterval(timer);
        }
        return next;
      });
    }, 22);

    return () => window.clearInterval(timer);
  }, [prompt]);

  const isTyping = typedCount < prompt.length;
  const displayedPrompt = prompt.slice(0, typedCount);
  const progressRatio = prompt.length > 0 ? Math.min(1, typedCount / prompt.length) : 1;
  const revealedRationaleCount = isTyping
    ? Math.max(1, Math.ceil(progressRatio * rationaleList.length))
    : rationaleList.length;

  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#2563EB]/40 via-[#4F46E5]/25 to-[#7C3AED]/40 p-[1px] shadow-[0_8px_28px_rgba(37,99,235,0.1)]">
      <div className="overflow-hidden rounded-[15px] bg-[#FFFFFF] p-4 text-start">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-sm">
              {isTyping ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-[#0F172A]">
                {pack.promptWriterTitle}
              </div>
              <div className="text-[10.5px] font-medium text-[#6D28D9]">
                {isTyping ? pack.promptWriterWriting : pack.promptWriterComplete}
              </div>
            </div>
          </div>

          {voiceMode !== 'mute' && (
            <button
              type="button"
              onClick={onReplayNarration}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#2563EB]/25 bg-[#F8FAFC] px-2 py-1 text-[10.5px] font-semibold text-[#2563EB] transition hover:border-[#7C3AED]/50 hover:bg-white"
            >
              <Volume2 size={11} />
              <span>{pack.replayLabel}</span>
            </button>
          )}
        </div>

        {/* Character-by-Character Live Typed Prompt Surface */}
        <div className="mt-3 rounded-xl border border-[#7C3AED]/25 bg-gradient-to-br from-[#F8FAFC] via-white to-violet-50/45 p-3">
          <p className="font-mono text-[11.5px] leading-relaxed text-[#0F172A] break-words">
            {displayedPrompt}
            {isTyping && (
              <span
                aria-hidden="true"
                className="ms-0.5 inline-block h-3.5 w-[2px] align-middle bg-gradient-to-b from-[#2563EB] to-[#7C3AED]"
                style={{ animation: 'endlockBlink 0.7s step-end infinite' }}
              />
            )}
          </p>
        </div>

        {/* Why Each Requirement Was Added */}
        <div className="mt-3">
          <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
            {pack.whyAddedTitle}
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {rationaleList.slice(0, revealedRationaleCount).map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/80 px-2.5 py-2 text-[10.5px] leading-snug"
                style={{ animation: 'fadeInUp 0.24s ease-out both' }}
              >
                <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-[#2563EB]" />
                <div className="min-w-0">
                  <div className="font-bold text-[#0F172A]">{item.title}</div>
                  <div className="text-slate-600">{item.why}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 5-Stage Real-Time Step-by-Step Build Progress Timeline */}
        <div className="mt-3.5 border-t border-[#E2E8F0] pt-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
            <span>{pack.timelineTitle}</span>
            <span className="font-mono text-[#2563EB] tabular-nums">
              {completedStages.length}/{TIMELINE_STAGE_ORDER.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TIMELINE_STAGE_ORDER.map((stageId) => {
              const isDone = completedStages.includes(stageId);
              const isActive = !isDone && activeStage === stageId;
              return (
                <div
                  key={stageId}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition ${
                    isDone
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : isActive
                        ? 'border-[#2563EB] bg-gradient-to-r from-[#2563EB]/12 to-[#7C3AED]/12 text-[#1D4ED8] shadow-sm'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-400'
                  }`}
                >
                  {isDone ? (
                    <Check size={11} className="shrink-0 text-emerald-600" />
                  ) : isActive ? (
                    <Loader2 size={11} className="shrink-0 animate-spin text-[#7C3AED]" />
                  ) : (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                  )}
                  <span className="whitespace-nowrap">{pack.timelineLabels[stageId]}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
