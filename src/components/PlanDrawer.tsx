import { useState, useRef, useEffect } from 'react';
import { Lightbulb, Loader2, Send, Sparkles, RotateCcw, X, Trash2, Mic, MicOff } from 'lucide-react';
import type { CreationType, PlanMessage, VirtualFiles } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';
import { generatePlan } from '@/services/aiService';
import { PlanMessageBody } from '@/components/PlanPromptActions';
import { useVoiceInput } from '@/hooks/useVoiceInput';

interface PlanDrawerProps {
  open: boolean;
  onClose: () => void;
  creationType: CreationType;
  planMessages: PlanMessage[];
  onPlanMessagesChange: (messages: PlanMessage[]) => void;
  onBuildInGameStudio?: (prompt: string) => void;
  onBuildInAppStudio?: (prompt: string) => void;
  existingFiles?: VirtualFiles;
  builderBusy?: boolean;
}

export function PlanDrawer({
  open,
  onClose,
  creationType,
  planMessages,
  onPlanMessagesChange,
  onBuildInGameStudio,
  onBuildInAppStudio,
  existingFiles,
  builderBusy = false,
}: PlanDrawerProps) {
  const { language, dir } = useLanguage();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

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
    onTranscript: spoken => {
      setInput(prev => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
    },
  });

  const isAr = language === 'ar';
  const isGame = creationType === 'game';

  const starters = isGame
    ? [
        isAr ? 'صمم لعبة كرة قدم 3D مستوحاة من مبابي' : 'Architect a 3D stadium football game inspired by Mbappé',
        isAr ? 'اشرح لي رياضيات القفز والكاميرا في 3D' : 'Teach me 3D jump physics & action camera math step-by-step',
        isAr ? 'ابتكر لعبة سباق دريفت في الرياض' : 'Brainstorm a hypercar drift game in Riyadh at night',
      ]
    : [
        isAr ? 'خطط لتطبيق توصيل طعام مع فواتير ضريبية' : 'Architect a food delivery app with ZATCA tax invoices',
        isAr ? 'ساعدني أخطط نموذج ربح لتطبيقي' : 'Help me plan monetization & growth strategy for my SaaS app',
        isAr ? 'صمم متجر أزياء ثنائي اللغة عربي/إنجليزي' : 'Plan a bilingual Arabic/English fashion store with instant cart',
      ];

  useEffect(() => {
    if (!open) return;
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, planMessages.length, loading]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSend = async (text?: string) => {
    const prompt = (text ?? input).trim();
    if (!prompt || loading) return;
    if (isRecording) stopRecording();

    const userMsg: PlanMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      text: prompt,
      createdAt: Date.now(),
    };
    const nextWithUser = [...planMessages, userMsg];
    onPlanMessagesChange(nextWithUser);
    setInput('');
    setStreamingText('');
    setLoading(true);
    setLastPrompt(prompt);

    try {
      const history = planMessages
        .filter(m => !m.isError)
        .map(m => ({ role: m.role, text: m.text }));
      const result = await generatePlan(
        prompt,
        creationType,
        {
          onStreamChunk: partial => {
            setStreamingText(partial);
          },
        },
        history,
        existingFiles,
        language
      );

      setStreamingText('');
      if (result.error) {
        onPlanMessagesChange([
          ...nextWithUser,
          {
            id: `${Date.now()}-e`,
            role: 'assistant',
            text: result.error,
            createdAt: Date.now(),
            isError: true,
          },
        ]);
      } else {
        onPlanMessagesChange([
          ...nextWithUser,
          {
            id: `${Date.now()}-a`,
            role: 'assistant',
            text: result.text || 'No response generated.',
            createdAt: Date.now(),
          },
        ]);
      }
    } catch (err) {
      setStreamingText('');
      onPlanMessagesChange([
        ...nextWithUser,
        {
          id: `${Date.now()}-e`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach Plan Co-Architect right now.',
          createdAt: Date.now(),
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = () => {
    if (!lastPrompt || loading) return;
    onPlanMessagesChange(planMessages.filter(m => !m.isError).slice(0, -1));
    void handleSend(lastPrompt);
  };

  const hasError = planMessages.length > 0 && planMessages[planMessages.length - 1].isError;

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end bg-slate-950/40 backdrop-blur-[2px]"
      dir={dir}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-label="Plan & Brainstorm Co-Architect"
        className="flex h-full w-full max-w-[460px] flex-col border-s border-slate-200 bg-[#F8FAFC] shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 ring-1 ring-amber-200">
            <Lightbulb size={16} className="text-amber-600" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-bold text-slate-900">
              {isAr ? 'التخطيط والعصف الذهني' : 'Plan & Brainstorm'}
            </h2>
            <p className="truncate text-[11px] text-slate-500">
              {isAr ? '0 رصيد · محادثة غير محدودة مع بحث مباشر' : '0 Credits · Unlimited Co-Architect + Live Search'}
            </p>
          </div>
          {planMessages.length > 0 && (
            <button
              type="button"
              onClick={() => onPlanMessagesChange([])}
              title={isAr ? 'مسح المحادثة' : 'Clear history'}
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <Trash2 size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Plan drawer"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X size={16} />
          </button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
          {planMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-100 bg-white shadow-sm">
                <Sparkles size={22} className="text-indigo-500" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">
                  {isAr ? 'اسألني أي شيء أو خطط لمشروعك' : 'Ask anything, learn, or architect your build'}
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  {isAr
                    ? 'برمجة، رياضيات 3D، تسويق، علوم أو بحث مباشر — بدون خصم أي رصيد.'
                    : 'Coding, 3D math, business, science, or live real-world facts — always 0 build credits.'}
                </p>
              </div>
              <div className="flex w-full flex-col gap-2">
                {starters.map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void handleSend(s)}
                    className="rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-start text-xs font-semibold text-sky-800 transition-all hover:border-sky-300 hover:bg-sky-100"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {planMessages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                        : msg.isError
                        ? 'border border-red-200 bg-red-50 text-red-700'
                        : 'border border-slate-200 bg-white text-slate-700 shadow-2xs'
                    }`}
                  >
                    {msg.role === 'assistant' && !msg.isError ? (
                      <PlanMessageBody
                        messageText={msg.text}
                        onSendToBuilder={isGame ? onBuildInGameStudio : onBuildInAppStudio}
                        onBuildInGameStudio={onBuildInGameStudio}
                        onBuildInAppStudio={onBuildInAppStudio}
                        builderBusy={builderBusy}
                      />
                    ) : (
                      <div className="whitespace-pre-wrap">{msg.text}</div>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                streamingText ? (
                  <div className="flex justify-start">
                    <div className="max-w-[90%] rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 shadow-2xs">
                      <PlanMessageBody
                        messageText={streamingText}
                        onSendToBuilder={isGame ? onBuildInGameStudio : onBuildInAppStudio}
                        onBuildInGameStudio={onBuildInGameStudio}
                        onBuildInAppStudio={onBuildInAppStudio}
                        builderBusy={builderBusy}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-start">
                    <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs">
                      <Loader2 size={13} className="animate-spin text-indigo-600" />
                      <span className="text-xs text-slate-600">
                        {isAr ? 'جاري الرد السريع...' : 'Streaming response…'}
                      </span>
                    </div>
                  </div>
                )
              )}
              {hasError && !loading && (
                <div className="flex flex-col items-start gap-2">
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
                  >
                    <RotateCcw size={12} />
                    <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 bg-white p-3">
          {(isRecording || voiceError) && (
            <div className="mb-1.5 flex items-center gap-2 px-0.5 text-[11px]">
              {isRecording ? (
                <span className="flex items-center gap-1.5 font-medium text-red-600">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600" />
                  </span>
                  <span className="truncate">
                    {interimText
                      ? interimText
                      : `Listening (${activeVoiceOption.nativeLabel})...`}
                  </span>
                </span>
              ) : (
                <span className="font-medium text-amber-600">{voiceError}</span>
              )}
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              dir={isRtlVoice && !input ? 'rtl' : 'auto'}
              placeholder={isAr ? 'اسأل عن أي موضوع أو فكرة لعبة/تطبيق...' : 'Ask anything or brainstorm a game/app…'}
              disabled={loading}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
            />
            <select
              value={activeVoiceOption.bcp47}
              onChange={e => setVoiceLanguage(e.target.value)}
              disabled={loading}
              aria-label="Voice language (11 languages)"
              title="Select 11-language voice locale"
              className="flex h-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-2 text-[10px] font-bold text-sky-700 hover:bg-sky-100 focus:outline-none disabled:opacity-40"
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
              disabled={loading}
              aria-label={isRecording ? 'Stop voice input' : 'Start voice input'}
              title={isRecording ? 'Stop voice input' : `Speak (${activeVoiceOption.nativeLabel})`}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all disabled:opacity-40 ${
                isRecording
                  ? 'border-red-300 bg-red-50 text-red-600'
                  : 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100'
              }`}
            >
              {isRecording ? <MicOff size={14} /> : <Mic size={14} />}
            </button>
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={loading || !input.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-40"
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
