import { useState } from 'react';
import { Download, Monitor, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '@/hooks/usePWAInstall';
import { useLanguage } from '@/i18n/LanguageContext';

interface PWAInstallButtonProps {
  className?: string;
  compact?: boolean;
}

export function PWAInstallButton({ className = '', compact = false }: PWAInstallButtonProps) {
  const { language } = useLanguage();
  const isAr = language === 'ar';
  const { isInstalled, isIOS, canPromptNative, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    const result = await promptInstall();
    if (result === 'manual') {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={
          isAr
            ? 'تثبيت Endlock AI كتطبيق أصلي (PWA) على جهازك'
            : canPromptNative
            ? 'Install Native App (PWA) on your device'
            : 'Install Endlock AI to your Home Screen or Desktop (PWA)'
        }
        className={`inline-flex items-center gap-1.5 rounded-full border border-indigo-200/90 bg-indigo-50/85 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-100/80 active:scale-[0.97] ${className}`}
      >
        <span aria-hidden="true">📲</span>
        <span className={compact ? 'hidden xl:inline' : ''}>
          {isAr ? 'تثبيت التطبيق (PWA)' : 'Install App (PWA)'}
        </span>
      </button>

      {showGuideModal && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="endlock-pwa-install-title"
        >
          <div className="relative w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl shadow-indigo-500/15">
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              aria-label={isAr ? 'إغلاق تعليمات التثبيت' : 'Close install instructions'}
              className="absolute end-4 top-4 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={17} />
            </button>

            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 text-white shadow-md shadow-indigo-500/20">
                <Download size={20} />
              </div>
              <div>
                <h2 id="endlock-pwa-install-title" className="text-base font-bold text-slate-900">
                  {isAr ? 'تثبيت تطبيق Endlock AI' : 'Install Endlock AI App (PWA)'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isAr
                    ? 'شغّل الاستوديو مباشرة من سطح المكتب أو الشاشة الرئيسية'
                    : 'Launch directly from your Dock, Desktop, or Home Screen'}
                </p>
              </div>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 text-xs text-slate-700">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                    1
                  </span>
                  <p className="leading-relaxed">
                    {isAr ? (
                      <>
                        اضغط زر <Share size={13} className="mx-0.5 inline text-indigo-600" />{' '}
                        <strong>المشاركة</strong> في شريط Safari.
                      </>
                    ) : (
                      <>
                        Tap the <Share size={13} className="mx-0.5 inline text-indigo-600" />{' '}
                        <strong>Share</strong> button in Safari&apos;s toolbar.
                      </>
                    )}
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                    2
                  </span>
                  <p className="leading-relaxed">
                    {isAr ? (
                      <>
                        مرر للأسفل واضغط <strong>&ldquo;إضافة إلى الشاشة الرئيسية&rdquo;</strong> ثم{' '}
                        <strong>إضافة</strong>.
                      </>
                    ) : (
                      <>
                        Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>, then tap{' '}
                        <strong>Add</strong>.
                      </>
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 text-xs text-slate-700">
                <div className="flex items-start gap-2.5">
                  <Monitor size={15} className="mt-0.5 shrink-0 text-indigo-600" />
                  <p className="leading-relaxed">
                    {isAr ? (
                      <>
                        <strong>سطح المكتب (Chrome / Edge):</strong> افتح الاستوديو في تبويب مستقل
                        واضغط أيقونة <strong>التثبيت</strong> في شريط العنوان.
                      </>
                    ) : (
                      <>
                        <strong>Desktop Chrome / Edge:</strong> Open this studio in a standalone browser tab
                        and click the <strong>Install icon</strong> in the right side of the address bar (or
                        Browser Menu → <em>Save and share → Install page as app</em>).
                      </>
                    )}
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Smartphone size={15} className="mt-0.5 shrink-0 text-violet-600" />
                  <p className="leading-relaxed">
                    {isAr ? (
                      <>
                        <strong>أندرويد (Chrome):</strong> افتح قائمة المتصفح (⋮) واضغط{' '}
                        <strong>&ldquo;تثبيت التطبيق&rdquo;</strong>.
                      </>
                    ) : (
                      <>
                        <strong>Android Chrome:</strong> Open the browser menu (⋮) and tap{' '}
                        <strong>&ldquo;Add to Home screen&rdquo;</strong> or{' '}
                        <strong>&ldquo;Install app&rdquo;</strong>.
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-4 flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:brightness-110"
            >
              {isAr ? 'تم' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const { language } = useLanguage();
  const isAr = language === 'ar';
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed bottom-4 start-4 z-[85] inline-flex items-center gap-2 rounded-full border border-amber-300/90 bg-amber-50/95 px-3.5 py-1.5 text-xs font-semibold text-amber-900 shadow-lg backdrop-blur-md"
    >
      <WifiOff size={13} className="shrink-0 text-amber-600" />
      <span>
        {isAr
          ? 'وضع عدم الاتصال — مشاريعك المحلية متاحة بالكامل'
          : 'Offline mode — local projects remain accessible'}
      </span>
    </div>
  );
}
