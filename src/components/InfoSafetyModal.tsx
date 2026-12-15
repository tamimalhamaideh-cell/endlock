import { X, ShieldCheck } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

interface InfoSafetyModalProps {
  open: boolean;
  onClose: () => void;
}

export function InfoSafetyModal({ open, onClose }: InfoSafetyModalProps) {
  const { t } = useLanguage();
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-safety-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xl shadow-slate-950/30 sm:p-7">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/80">
              <ShieldCheck size={20} />
            </div>
            <h2 id="info-safety-title" className="text-base font-extrabold text-slate-900">
              {t.settings.infoSafetyTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-slate-600">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
            <p className="font-medium text-slate-800">{t.settings.infoBody1}</p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
            <p className="font-medium text-slate-800">{t.settings.infoBody2}</p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
            <p className="font-medium text-slate-800">{t.settings.infoBody3}</p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
            <p className="font-medium text-slate-800">{t.settings.infoBody4}</p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:bg-indigo-700"
          >
            {t.settings.gotIt}
          </button>
        </div>
      </div>
    </div>
  );
}
