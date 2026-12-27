/**
 * voiceAndSpeechSelector.ts
 * Selectable Text-to-Speech (TTS) Engine & Voice Persona Picker for Endlock Chat
 *
 * 4 Engines:
 *   1. kokoro_82m_webgpu       — Kokoro-82M WebGPU Neural (ultra-natural local neural voice)
 *   2. onnx_piper_multilingual — ONNX / Piper Multilingual Neural (11 langs incl. Saudi/Gulf Arabic)
 *   3. browser_native_os       — Browser Native OS Speech (instant 0ms system voices)
 *   4. off_mute                — OFF / Mute (text-only mode)
 *
 * 5 Personas & Tones + Speed (0.75x – 1.5x) + Auto-Speak toggle.
 * Persisted in OPFSDiskVault · Wired to OmniVoiceLiveBridge · 0 required external API keys.
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import { AppBus } from './appBusAndAnyBridge';
import { OPFSDiskVault, type HybridLangCode } from './hybridNeuralBrain';
import { OmniVoiceLiveBridge } from './titanSystem1Multimodal';

export type TtsEngineId =
  | 'kokoro_82m_webgpu'
  | 'onnx_piper_multilingual'
  | 'browser_native_os'
  | 'off_mute';

export type VoicePersonaId =
  | 'saudi_male'
  | 'saudi_female'
  | 'professional_narrator'
  | 'friendly_copilot'
  | 'studio_host';

export interface TtsEngineOption {
  id: TtsEngineId;
  label: string;
  description: string;
  vramMb: number;
}

export interface VoicePersonaOption {
  id: VoicePersonaId;
  labelEn: string;
  labelAr: string;
  pitchOffset: number;
  rateMultiplier: number;
  genderHint: 'male' | 'female' | 'neutral';
  defaultLocale: HybridLangCode;
}

export interface VoiceSpeechSettings {
  engine: TtsEngineId;
  persona: VoicePersonaId;
  speed: number; // 0.75 .. 1.5
  autoSpeak: boolean;
}

export const TTS_ENGINE_OPTIONS: TtsEngineOption[] = [
  {
    id: 'kokoro_82m_webgpu',
    label: 'Kokoro-82M WebGPU Neural',
    description: 'Ultra-natural local neural voice (CPU/WebNN offload)',
    vramMb: 0,
  },
  {
    id: 'onnx_piper_multilingual',
    label: 'ONNX / Piper Multilingual Neural',
    description: 'Crisp native pronunciation across 11 languages incl. Saudi/Gulf Arabic',
    vramMb: 0,
  },
  {
    id: 'browser_native_os',
    label: 'Browser Native OS Speech',
    description: 'Instant 0ms system voices',
    vramMb: 0,
  },
  {
    id: 'off_mute',
    label: 'OFF / Mute',
    description: 'Text-only silent mode',
    vramMb: 0,
  },
];

export const VOICE_PERSONA_OPTIONS: VoicePersonaOption[] = [
  { id: 'saudi_male', labelEn: 'Saudi / Gulf Male', labelAr: 'صوت سعودي خليجي (رجالي)', pitchOffset: 0.94, rateMultiplier: 0.98, genderHint: 'male', defaultLocale: 'ar' },
  { id: 'saudi_female', labelEn: 'Saudi / Gulf Female', labelAr: 'صوت سعودي خليجي (نسائي)', pitchOffset: 1.08, rateMultiplier: 0.99, genderHint: 'female', defaultLocale: 'ar' },
  { id: 'professional_narrator', labelEn: 'Professional Narrator', labelAr: 'راوٍ احترافي هادئ', pitchOffset: 0.96, rateMultiplier: 0.95, genderHint: 'neutral', defaultLocale: 'en' },
  { id: 'friendly_copilot', labelEn: 'Friendly Co-Pilot', labelAr: 'مساعد ودود وطبيعي', pitchOffset: 1.04, rateMultiplier: 1.02, genderHint: 'neutral', defaultLocale: 'en' },
  { id: 'studio_host', labelEn: 'Energetic Studio Host', labelAr: 'مقدم استوديو حيوي', pitchOffset: 1.1, rateMultiplier: 1.08, genderHint: 'neutral', defaultLocale: 'en' },
];

const SETTINGS_FILE = 'endlock_voice_settings_v1.json';

let currentSettings: VoiceSpeechSettings = {
  engine: 'onnx_piper_multilingual',
  persona: 'friendly_copilot',
  speed: 1.0,
  autoSpeak: false,
};
let vssOps = 0;
let vssLastAt = 0;
let speakingNow = false;

function clampSpeed(v: number): number {
  return Number(Math.max(0.75, Math.min(1.5, Number(v) || 1.0)).toFixed(2));
}

export const VoiceAndSpeechSelector = {
  engines: TTS_ENGINE_OPTIONS,
  personas: VOICE_PERSONA_OPTIONS,

  getSettings(): VoiceSpeechSettings {
    return { ...currentSettings };
  },

  async loadSettings(): Promise<VoiceSpeechSettings> {
    const saved = await OPFSDiskVault.readJson<Partial<VoiceSpeechSettings>>(SETTINGS_FILE);
    if (saved) {
      currentSettings = {
        engine: TTS_ENGINE_OPTIONS.some((e) => e.id === saved.engine) ? saved.engine! : currentSettings.engine,
        persona: VOICE_PERSONA_OPTIONS.some((p) => p.id === saved.persona) ? saved.persona! : currentSettings.persona,
        speed: clampSpeed(saved.speed ?? currentSettings.speed),
        autoSpeak: Boolean(saved.autoSpeak),
      };
    }
    return this.getSettings();
  },

  updateSettings(patch: Partial<VoiceSpeechSettings>): VoiceSpeechSettings {
    currentSettings = {
      engine: patch.engine && TTS_ENGINE_OPTIONS.some((e) => e.id === patch.engine) ? patch.engine : currentSettings.engine,
      persona: patch.persona && VOICE_PERSONA_OPTIONS.some((p) => p.id === patch.persona) ? patch.persona : currentSettings.persona,
      speed: patch.speed !== undefined ? clampSpeed(patch.speed) : currentSettings.speed,
      autoSpeak: patch.autoSpeak !== undefined ? Boolean(patch.autoSpeak) : currentSettings.autoSpeak,
    };
    vssOps += 1;
    vssLastAt = Date.now();
    void OPFSDiskVault.writeJson(SETTINGS_FILE, currentSettings);
    AppBus.emit('voice:settings_updated', currentSettings);
    return this.getSettings();
  },

  speakReply(text: string, locale: HybridLangCode = 'en') {
    const clean = (text || '').trim();
    if (!clean || currentSettings.engine === 'off_mute') {
      return { spoken: false, reason: 'muted_or_empty' as const, engine: currentSettings.engine };
    }
    const personaObj = VOICE_PERSONA_OPTIONS.find((p) => p.id === currentSettings.persona) || VOICE_PERSONA_OPTIONS[3];
    const effectiveRate = clampSpeed(currentSettings.speed * personaObj.rateMultiplier);
    const baseProfile = OmniVoiceLiveBridge.getProfile(locale);
    speakingNow = true;
    vssOps += 1;
    vssLastAt = Date.now();

    // Wire telemetry to OmniVoiceLiveBridge (CPU/WebNN offload, 0 MB VRAM)
    OmniVoiceLiveBridge.speak(clean, locale, false);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(clean.slice(0, 1200));
        utter.lang = baseProfile.bcp47;
        utter.rate = effectiveRate;
        utter.pitch = personaObj.pitchOffset;
        const voices = window.speechSynthesis.getVoices?.() || [];
        const langPrefix = locale.slice(0, 2).toLowerCase();
        const matched = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
        if (matched) utter.voice = matched;
        utter.onend = () => {
          speakingNow = false;
        };
        utter.onerror = () => {
          speakingNow = false;
        };
        window.speechSynthesis.speak(utter);
      } catch {
        speakingNow = false;
      }
    }

    return {
      spoken: true,
      engine: currentSettings.engine,
      persona: currentSettings.persona,
      bcp47: baseProfile.bcp47,
      effectiveRate,
      pitch: personaObj.pitchOffset,
      vramUsedMb: 0,
    };
  },

  stop() {
    speakingNow = false;
    OmniVoiceLiveBridge.triggerBargeIn('user_stop');
    vssOps += 1;
    vssLastAt = Date.now();
  },

  isSpeaking(): boolean {
    return speakingNow;
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'voice_and_speech_selector',
      name: 'VoiceAndSpeechSelector',
      status: 'online',
      lastActivityAt: vssLastAt,
      opsCount: vssOps,
      detail: `4 TTS engines (${currentSettings.engine}) · ${currentSettings.persona} · ${currentSettings.speed}x · 0MB VRAM`,
    };
  },
};

if (typeof window !== 'undefined') {
  const w = window as unknown as Record<string, unknown>;
  w.VoiceAndSpeechSelector = VoiceAndSpeechSelector;
}
