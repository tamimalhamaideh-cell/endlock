import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Mail, Sparkles } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { startOpenRouterEmailSignIn } from '@/utils/openRouterOAuth';
import { resetWaterfallCooldown } from '@/services/unstoppableEngine';

interface OpenRouterSignInCardProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
  onConnected?: () => void;
  titleOverride?: string;
}

export function OpenRouterSignInCard({
  variant = 'light',
  compact = false,
  onConnected,
  titleOverride,
}: OpenRouterSignInCardProps) {
  const { language, dir } = useLanguage();
  const isAr = language === 'ar';
  const isDark = variant === 'dark';

  const [connecting, setConnecting] = useState(false);
  const [connectedOk, setConnectedOk] = useState(false);
  const [error, setError] = useState('');
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  const handleSignIn = async () => {
    if (connecting) return;
    setError('');
    setConnecting(true);
    try {
      cleanupRef.current?.();
      cleanupRef.current = await startOpenRouterEmailSignIn({
        onSuccess: () => {
          resetWaterfallCooldown();
          setConnecting(false);
          setConnectedOk(true);
          window.setTimeout(() => setConnectedOk(false), 2200);
          onConnected?.();
        },
        onError: msg => {
          setConnecting(false);
          setError(msg);
        },
      });
    } catch (err) {
      setConnecting(false);
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر بدء تسجيل الدخول عبر البريد الإلكتروني.'
          : 'Unable to start Email sign-in right now.'
      );
    }
  };

  const titleText =
    titleOverride ||
    (isAr
      ? 'الوضع المجاني الفوري مفعّل (دخول اختياري بالبريد لـ 50 بناءً سحابياً/يوم)'
      : 'Instant Guest Mode Active — Optional Email Sign-In for 50 Cloud Builds/Day');

  const ctaLabel = connectedOk
    ? isAr
      ? 'تم الاتصال!'
      : 'Connected!'
    : connecting
    ? isAr
      ? 'جاري إتمام الدخول...'
      : 'Connecting with Email...'
    : isAr
    ? 'المتابعة بالبريد الإلكتروني (مجاناً — 50 بناءً يومياً)'
    : 'Continue With Email (Free — 50 Daily Builds)';

  const subText = isAr
    ? 'ابنِ ألعابك وتطبيقاتك فوراً بدون أي إعداد — أو سجّل الدخول بالبريد الإلكتروني لمزامنة عملك.'
    : 'Build games & apps immediately with no setup, or sign in with Email to sync your work.';

  return (
    <div
      dir={dir}
      className={
        compact
          ? `mt-2 rounded-xl border p-2.5 ${
              isDark
                ? 'border-indigo-400/35 bg-slate-900/90 text-slate-100'
                : 'border-indigo-200/90 bg-gradient-to-br from-indigo-50/80 via-white to-cyan-50/70 text-slate-800 shadow-2xs'
            }`
          : `mt-2.5 rounded-2xl border p-3.5 ${
              isDark
                ? 'border-indigo-400/35 bg-slate-900/90 text-slate-100'
                : 'border-indigo-200/90 bg-gradient-to-br from-indigo-50/80 via-white to-cyan-50/70 text-slate-800 shadow-xs'
            }`
      }
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Sparkles
              size={13}
              className={isDark ? 'shrink-0 text-indigo-400' : 'shrink-0 text-indigo-600'}
            />
            <span className="text-[11.5px] font-bold leading-snug">{titleText}</span>
          </div>
          <p className={`mt-0.5 text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {subText}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSignIn()}
          disabled={connecting}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 px-3.5 py-2 text-[11.5px] font-bold text-white shadow-sm shadow-indigo-500/20 transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
        >
          {connecting ? (
            <Loader2 size={13} className="animate-spin" />
          ) : connectedOk ? (
            <CheckCircle2 size={13} />
          ) : (
            <Mail size={13} />
          )}
          <span>{ctaLabel}</span>
        </button>
      </div>

      {error && (
        <p className={`mt-2 text-[10.5px] font-medium ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
          {error}
        </p>
      )}
    </div>
  );
}
