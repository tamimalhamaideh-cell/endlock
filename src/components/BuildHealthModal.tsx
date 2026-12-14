import { AlertTriangle, Check, CheckCircle2, ShieldAlert, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { BuildHealthReport } from '@/utils/buildHealthScanner';

interface BuildHealthModalProps {
  open: boolean;
  onClose: () => void;
  report: BuildHealthReport | null;
  onFixAll: () => void;
  fixSummary: string[];
}

export function BuildHealthModal({
  open,
  onClose,
  report,
  onFixAll,
  fixSummary,
}: BuildHealthModalProps) {
  if (!open || !report) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pre-Publish Build Health Check"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/25"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                report.allClear
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {report.allClear ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Pre-Publish Build Health Scanner
              </h2>
              <p className="text-xs text-slate-500">
                {report.allClear
                  ? 'All 5 quality, asset, and security checks passed.'
                  : `${report.totalIssues} issue${report.totalIssues === 1 ? '' : 's'} flagged before publishing or exporting.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                report.score >= 90
                  ? 'bg-emerald-100 text-emerald-800'
                  : report.score >= 70
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              Score {report.score}/100
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {fixSummary.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <Check size={14} />
                <span>Auto-Fixes Applied</span>
              </div>
              <ul className="mt-1.5 space-y-1 text-xs text-emerald-700">
                {fixSummary.map((line, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-emerald-500" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 5-Check Matrix */}
          <div className="space-y-2">
            {report.checks.map(check => (
              <div
                key={check.id}
                className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                  check.passed
                    ? 'border-slate-200/80 bg-slate-50/60'
                    : check.severity === 'critical'
                    ? 'border-red-200 bg-red-50/75'
                    : 'border-amber-200 bg-amber-50/75'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {check.passed ? (
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle
                      size={16}
                      className={`mt-0.5 shrink-0 ${
                        check.severity === 'critical' ? 'text-red-600' : 'text-amber-600'
                      }`}
                    />
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-900">{check.title}</div>
                    <div className="text-[11.5px] text-slate-600">{check.detail}</div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${
                    check.passed
                      ? 'bg-emerald-100 text-emerald-700'
                      : check.severity === 'critical'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {check.passed ? 'Pass' : check.severity === 'critical' ? 'Critical' : 'Warn'}
                </span>
              </div>
            ))}
          </div>

          {/* Detailed Issue Breakdown */}
          {report.issues.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Detected Details
              </div>
              {report.issues.map(issue => (
                <div
                  key={issue.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                    <span>{issue.title}</span>
                    <span className="tabular-nums text-[11px] text-slate-500">
                      {issue.files.join(', ')}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-slate-600">{issue.description}</p>
                  {issue.samples.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {issue.samples.map((sample, idx) => (
                        <code
                          key={idx}
                          className="max-w-full truncate rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] text-slate-700"
                        >
                          {sample}
                        </code>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 bg-slate-50/80 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Close
          </button>

          {!report.allClear ? (
            <button
              type="button"
              onClick={onFixAll}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/25 transition-all hover:brightness-110 active:scale-[0.98]"
            >
              <Sparkles size={13} />
              <span>✨ Fix All Issues</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Check size={14} />
              <span>Ready to publish & export</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
