import { useState, useRef, useEffect } from 'react';
import { Lightbulb, Loader2, Send, Sparkles, RotateCcw, Globe, Mic, MicOff, Database } from 'lucide-react';
import type { CreationType, PlanMessage } from '@/types';
import { useLanguage } from '@/i18n/LanguageContext';
import { generatePlan } from '@/services/aiService';
import { PlanMessageBody } from '@/components/PlanPromptActions';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { ERDiagramPreview } from '@/components/AppArchitectTabs';

interface PlanTabProps {
  creationType: CreationType;
  planMessages?: PlanMessage[];
  onPlanMessagesChange?: (messages: PlanMessage[]) => void;
  onSendToBuilder?: (prompt: string) => void;
  onBuildInGameStudio?: (prompt: string) => void;
  onBuildInAppStudio?: (prompt: string) => void;
  existingFiles?: Record<string, string>;
  builderBusy?: boolean;
}

export function PlanTab({
  creationType,
  planMessages,
  onPlanMessagesChange,
  onSendToBuilder,
  onBuildInGameStudio,
  onBuildInAppStudio,
  existingFiles,
  builderBusy = false,
}: PlanTabProps) {
  const { t, language } = useLanguage();
  const [localMessages, setLocalMessages] = useState<PlanMessage[]>([]);
  const messages = planMessages ?? localMessages;
  const setMessages = (updater: PlanMessage[] | ((prev: PlanMessage[]) => PlanMessage[])) => {
    const next = typeof updater === 'function' ? updater(messages) : updater;
    if (onPlanMessagesChange) {
      onPlanMessagesChange(next);
    } else {
      setLocalMessages(next);
    }
  };

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const [showErDiagram, setShowErDiagram] = useState(false);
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

  const isGame = creationType === 'game';
  const isAr = language === 'ar';
  const erPromptContext =
    lastPrompt ||
    messages
      .slice(-4)
      .map(m => m.text)
      .join(' ');
  const starters = isGame
    ? [
        t.plan.starterGame4,
        isAr
          ? 'قارن أفضل ميكانيكيات ألعاب السباق والمطاردة ثلاثية الأبعاد'
          : 'Compare the best 3D chase & driving game mechanics and pitfalls',
        isAr
          ? 'خطط لي لعبة قتال زعماء متوازنة مع هجمات تفادي واضحة'
          : 'Plan a tight boss arena combat game with fair dodge-roll timing',
        isAr
          ? 'كيف أحسن أداء WebGL و Babylon.js عند 60 إطار بالثانية؟'
          : 'How do I optimize Babylon.js WebGL scenes for steady 60 FPS?',
      ]
    : [
        t.plan.starterApp1,
        t.plan.starterApp2,
        t.plan.starterApp3,
        isAr
          ? 'ما هي أفضل طريقة لبناء صلاحيات الأدوار وحساب ضريبة 15%؟'
          : 'What is the cleanest way to design RBAC roles and 15% VAT invoicing?',
      ];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, loading]);

  const handleSend = async (text?: string) => {
    const prompt = (text || input).trim();
    if (!prompt || loading) return;
    if (isRecording) stopRecording();

    const userMsg: PlanMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      text: prompt,
      createdAt: Date.now(),
    };
    const nextWithUser = [...messages, userMsg];
    setMessages(nextWithUser);
    setInput('');
    setStreamingText('');
    setLoading(true);
    setLastPrompt(prompt);

    const history = messages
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
      setMessages([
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
      setMessages([
        ...nextWithUser,
        {
          id: `${Date.now()}-a`,
          role: 'assistant',
          text: result.text || 'No response generated.',
          createdAt: Date.now(),
        },
      ]);
    }

    setLoading(false);
  };

  const handleRetry = () => {
    if (!lastPrompt || loading) return;
    setMessages(prev => prev.filter(m => !m.isError).slice(0, -1));
    void handleSend(lastPrompt);
  };

  const handleClear = () => {
    if (loading) return;
    setMessages([]);
    setLastPrompt('');
  };

  const hasError = messages.length > 0 && messages[messages.length - 1].isError;

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC] text-slate-900">
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-200/80 bg-white/95 px-5 py-3.5 backdrop-blur-sm">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 ring-1 ring-amber-200/80">
          <Lightbulb size={18} className="text-amber-600" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-900">
            {isGame ? t.plan.gameBrainstorm : t.plan.appBrainstorm}
          </h2>
          <p className="truncate text-xs text-slate-500">
            {isAr
              ? 'مساحة نقاش وبحث مباشر وتخطيط غير محدود مع معاينة مخطط قاعدة البيانات'
              : 'Unlimited brainstorming, schema planning & interactive ER Diagram preview at 0 credits'}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowErDiagram(prev => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              showErDiagram
                ? 'border-indigo-500 bg-indigo-600 text-white'
                : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <Database size={12} />
            <span>{isAr ? 'مخطط ER' : 'ER Diagram'}</span>
          </button>

          {existingFiles && Object.keys(existingFiles).length > 0 && (
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                void handleSend(
                  isAr
                    ? 'اشرح لي بنية هذا الكود والنظام بالكامل بلغة بسيطة: الملفات الأساسية، كيف تتواصل المحركات، وأين أعدّل لإضافة ميزة جديدة.'
                    : 'Explain this entire code and system architecture in plain English: core files, how the engines connect, and where to edit to add a new feature.'
                )
              }
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 transition-colors hover:border-indigo-300 hover:bg-indigo-100 disabled:opacity-45"
            >
              {isAr ? '🎓 اشرح الكود / النظام' : '🎓 Explain This Code / System'}
            </button>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
            <Globe size={11} />
            <span>{isAr ? '0 رصيد · بدون مفاتيح' : '0 Credits · Unlimited'}</span>
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              {isAr ? 'محادثة جديدة' : 'New Chat'}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Visual ER-Diagram Preview Panel */}
      {showErDiagram && (
        <div className="max-h-80 shrink-0 overflow-y-auto border-b border-slate-200 bg-slate-50/90 p-4">
          <div className="mx-auto max-w-4xl">
            <ERDiagramPreview
              files={existingFiles}
              promptContext={erPromptContext}
              isRtl={isAr}
              compact
            />
          </div>
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto w-full max-w-3xl">
          {messages.length === 0 ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center gap-5 py-8">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-200/80 bg-white shadow-sm">
                <Sparkles size={26} className="text-amber-500" />
              </div>
              <div className="text-center">
                <p className="text-base font-bold text-slate-800">
                  {isGame ? t.plan.whatGame : t.plan.whatApp}
                </p>
                <p className="mt-1 max-w-md text-sm text-slate-500">
                  {isAr
                    ? 'اسأل أي سؤال بلا حدود، استعرض مخطط ER، ثم اضغط ترجمة وبناء التطبيق الكامل في الاستوديو.'
                    : 'Brainstorm across unlimited turns, preview the relational ER Diagram, and compile straight into Studio.'}
                </p>
              </div>
              <div className="grid w-full max-w-2xl gap-2 sm:grid-cols-2">
                {starters.map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSend(s)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-xs font-semibold text-slate-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-300 hover:bg-amber-50/60 hover:text-slate-900 hover:shadow-sm active:translate-y-0"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                        : msg.isError
                        ? 'border border-red-200 bg-red-50 text-red-700'
                        : 'border border-slate-200 bg-white text-slate-800 shadow-xs'
                    }`}
                  >
                    {msg.role === 'assistant' && !msg.isError ? (
                      <PlanMessageBody
                        messageText={msg.text}
                        onSendToBuilder={onSendToBuilder}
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
                    <div className="max-w-[88%] rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 shadow-xs">
                      <PlanMessageBody
                        messageText={streamingText}
                        onSendToBuilder={onSendToBuilder}
                        onBuildInGameStudio={onBuildInGameStudio}
                        onBuildInAppStudio={onBuildInAppStudio}
                        builderBusy={builderBusy}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-start">
                    <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
                      <Loader2 size={14} className="animate-spin text-amber-500" />
                      <span className="text-sm text-slate-600">
                        {isAr ? 'جارٍ الرد السريع…' : 'Streaming response…'}
                      </span>
                    </div>
                  </div>
                )
              )}
              {hasError && !loading && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="flex items-center gap-2 rounded-full border border-sky-200/90 bg-sky-50/80 px-4 py-2 text-xs font-semibold text-sky-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-100 active:scale-[0.98]"
                  >
                    <RotateCcw size={14} />
                    Retry
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Chat & 11-Language Voice Dictation Bar */}
      <div className="shrink-0 border-t border-slate-200/80 bg-white p-4">
        {(isRecording || voiceError) && (
          <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 px-1 text-xs">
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
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSend()}
            dir={isRtlVoice && !input ? 'rtl' : 'auto'}
            placeholder={
              isAr
                ? 'اسأل أي شيء، عدّل الجداول أو سير العمل، أو ابدأ البناء…'
                : 'Ask anything, refine tables & workflows, or plan your next feature...'
            }
            disabled={loading}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
          />
          <select
            value={activeVoiceOption.bcp47}
            onChange={e => setVoiceLanguage(e.target.value)}
            disabled={loading}
            aria-label="Voice dictation language (11 languages)"
            title="Select 11-language voice dictation locale"
            className="flex h-11 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-2.5 text-xs font-bold text-sky-700 transition-colors hover:border-sky-300 hover:bg-sky-100 focus:outline-none disabled:opacity-40"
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
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-all disabled:opacity-40 ${
              isRecording
                ? 'border-red-300 bg-red-50 text-red-600 shadow-xs'
                : 'border-sky-200 bg-sky-50 text-sky-700 hover:border-sky-300 hover:bg-sky-100'
            }`}
          >
            {isRecording ? <MicOff size={16} /> : <Mic size={16} />}
          </button>
          <button
            type="button"
            onClick={() => handleSend()}
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 text-white shadow-md shadow-indigo-500/25 transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-lg active:translate-y-0 active:scale-[0.98] disabled:opacity-40 disabled:hover:translate-y-0"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
