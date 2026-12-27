import { useState, useRef, useCallback, useEffect } from 'react';

export interface VoiceLocaleOption {
  code: string;
  bcp47: string;
  shortLabel: string;
  nativeLabel: string;
  rtl?: boolean;
}

export const VOICE_LOCALE_OPTIONS: VoiceLocaleOption[] = [
  { code: 'en', bcp47: 'en-US', shortLabel: 'EN', nativeLabel: 'English' },
  { code: 'ar', bcp47: 'ar-SA', shortLabel: 'AR', nativeLabel: 'العربية', rtl: true },
  { code: 'es', bcp47: 'es-ES', shortLabel: 'ES', nativeLabel: 'Español' },
  { code: 'fr', bcp47: 'fr-FR', shortLabel: 'FR', nativeLabel: 'Français' },
  { code: 'de', bcp47: 'de-DE', shortLabel: 'DE', nativeLabel: 'Deutsch' },
  { code: 'ru', bcp47: 'ru-RU', shortLabel: 'RU', nativeLabel: 'Русский' },
  { code: 'nl', bcp47: 'nl-NL', shortLabel: 'NL', nativeLabel: 'Nederlands' },
  { code: 'zh', bcp47: 'zh-CN', shortLabel: 'ZH', nativeLabel: '中文' },
  { code: 'ja', bcp47: 'ja-JP', shortLabel: 'JA', nativeLabel: '日本語' },
  { code: 'pt-BR', bcp47: 'pt-BR', shortLabel: 'PT', nativeLabel: 'Português' },
  { code: 'it', bcp47: 'it-IT', shortLabel: 'IT', nativeLabel: 'Italiano' },
];

export type VoiceLang = string;

export function resolveVoiceBcp47(langOrBcp47?: string): string {
  const raw = String(langOrBcp47 || 'en').trim();
  const byExact = VOICE_LOCALE_OPTIONS.find(
    o => o.bcp47.toLowerCase() === raw.toLowerCase() || o.code.toLowerCase() === raw.toLowerCase()
  );
  if (byExact) return byExact.bcp47;
  const prefix = raw.toLowerCase().split('-')[0];
  const byPrefix = VOICE_LOCALE_OPTIONS.find(o => o.code.toLowerCase().split('-')[0] === prefix);
  return byPrefix ? byPrefix.bcp47 : 'en-US';
}

export function getVoiceLocaleOption(bcp47: string): VoiceLocaleOption {
  const resolved = resolveVoiceBcp47(bcp47);
  return VOICE_LOCALE_OPTIONS.find(o => o.bcp47 === resolved) || VOICE_LOCALE_OPTIONS[0];
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

interface UseVoiceInputOptions {
  onTranscript: (finalText: string) => void;
  language?: string;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function useVoiceInput({ onTranscript, language }: UseVoiceInputOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>(() => resolveVoiceBcp47(language));
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState('');

  useEffect(() => {
    if (!language) return;
    const synced = resolveVoiceBcp47(language);
    setVoiceLang(prev => (prev === synced ? prev : synced));
  }, [language]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const stopCleanup = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsRecording(false);
    setInterimText('');
  }, []);

  useEffect(() => {
    return () => {
      stopCleanup();
    };
  }, [stopCleanup]);

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopCleanup();
      return;
    }

    setVoiceError('');
    setInterimText('');
    const Ctor = getSpeechRecognitionCtor();

    if (!Ctor) {
      setVoiceError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = voiceLang;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalChunk += (finalChunk ? ' ' : '') + text.trim();
          } else {
            interimChunk += text;
          }
        }
        if (finalChunk.trim()) {
          onTranscriptRef.current(finalChunk.trim());
        }
        setInterimText(interimChunk.trim());
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Microphone permission denied.');
        } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
          setVoiceError(`Voice error: ${event.error || 'failed'}`);
        }
        setIsRecording(false);
        setInterimText('');
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setIsRecording(false);
        setInterimText('');
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsRecording(true);
    } catch {
      setVoiceError('Could not start voice recognition.');
      setIsRecording(false);
    }
  }, [isRecording, voiceLang, stopCleanup]);

  const setVoiceLanguage = useCallback((langOrBcp47: string) => {
    const resolved = resolveVoiceBcp47(langOrBcp47);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setVoiceLang(resolved);
  }, []);

  const toggleLanguage = useCallback(() => {
    setVoiceLang(prev => {
      const idx = VOICE_LOCALE_OPTIONS.findIndex(o => o.bcp47 === prev);
      const next = VOICE_LOCALE_OPTIONS[(idx + 1) % VOICE_LOCALE_OPTIONS.length]?.bcp47 || 'en-US';
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      return next;
    });
  }, []);

  const activeVoiceOption = getVoiceLocaleOption(voiceLang);

  return {
    isRecording,
    voiceLang,
    activeVoiceOption,
    voiceOptions: VOICE_LOCALE_OPTIONS,
    isRtlVoice: Boolean(activeVoiceOption.rtl),
    interimText,
    voiceError,
    toggleRecording,
    toggleLanguage,
    setVoiceLanguage,
    stopRecording: stopCleanup,
  };
}
