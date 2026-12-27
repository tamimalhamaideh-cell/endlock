import { useCallback, useEffect, useState } from 'react';
import { Activity, Cpu, Play, RefreshCw, ShieldCheck, X, Zap } from 'lucide-react';
import { FounderRadarPrivate } from '@/services/FounderRadarPrivate';

interface FounderRadarModalProps {
  open: boolean;
  onClose: () => void;
  language?: string;
}

export function FounderRadarModal({ open, onClose, language = 'en' }: FounderRadarModalProps) {
  const isRtl = language === 'ar';
  const [snapshot, setSnapshot] = useState(() => FounderRadarPrivate.getSnapshot());
  const [testNote, setTestNote] = useState('');

  const refresh = useCallback(() => {
    setSnapshot(FounderRadarPrivate.getSnapshot());
  }, []);

  useEffect(() => {
    if (!open) return;
    refresh();
    const id = window.setInterval(refresh, 1500);
    return () => window.clearInterval(id);
  }, [open, refresh]);

  if (!open) return null;

  const handleSelfTest = () => {
    const res = FounderRadarPrivate.runConnectedSelfTest();
    refresh();
    setTestNote(
      isRtl
        ? `تم اختبار ${res.engineCount} محركات · التفاعلات: ${res.reactions.length} · الطفرة: ${res.dna.mutationMs}ms · الإجمالي: ${res.ledger.totalSar} SAR`
        : `Tested ${res.engineCount} engines · Reactions: ${res.reactions.length} · DNA: ${res.dna.mutationMs}ms · Ledger: ${res.ledger.totalSar} SAR`
    );
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 text-slate-100 shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
              <Activity size={17} />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                {isRtl ? 'رادار المؤسس الخاص (Ctrl+Shift+Alt+F)' : 'FounderRadarPrivate (Ctrl+Shift+Alt+F)'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {snapshot.sharedMemoryActive
                  ? isRtl ? 'ذاكرة مشتركة SharedArrayBuffer نشطة' : 'SharedArrayBuffer active · 0 API keys'
                  : isRtl ? 'وضع TypedArray الاحتياطي نشط' : 'TypedArray fallback active · 0 API keys'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Founder Radar"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {snapshot.engines.map((eng) => (
              <div
                key={eng.id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Cpu size={13} className="text-sky-400" />
                    <span className="truncate">{eng.name}</span>
                  </span>
                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                    {eng.status}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">{eng.detail}</p>
                <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                  <span>{isRtl ? 'العمليات' : 'Ops'}: {eng.opsCount}</span>
                  <span>{eng.layer}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                {isRtl ? 'البلل / التماسك' : 'Wetness / Grip'}
              </div>
              <div className="mt-1 text-sm font-bold text-sky-300">
                {Math.round(snapshot.worldState.wetness * 100)}% / {snapshot.worldState.pacejkaTireGrip.toFixed(2)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                {isRtl ? 'الطلبات' : 'Orders'}
              </div>
              <div className="mt-1 text-sm font-bold text-emerald-300">
                {snapshot.worldState.orderCount}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                {isRtl ? 'المستوى الأمني' : 'Wanted Level'}
              </div>
              <div className="mt-1 text-sm font-bold text-amber-300">
                {snapshot.worldState.wantedLevel} ★
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                {isRtl ? 'التنبؤ المالي' : 'Forecast (SAR)'}
              </div>
              <div className="mt-1 text-sm font-bold text-indigo-300">
                {(snapshot.worldState.forecastCents / 100).toFixed(2)}
              </div>
            </div>
          </div>

          {snapshot.benchmarkJudge && (
            <div className="rounded-xl border border-emerald-500/30 bg-slate-950/70 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-300">
                  {isRtl ? 'حكم الواقعية (AAABenchmarkJudge)' : 'AAABenchmarkJudge (6 Metrics)'}
                </span>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                  {snapshot.benchmarkJudge.grade} · {snapshot.benchmarkJudge.overallScore}/100
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-300 sm:grid-cols-3">
                <div>{isRtl ? 'انزلاق القدم' : 'Foot Slip'}: {snapshot.benchmarkJudge.metrics.footSlipMm.value}mm</div>
                <div>{isRtl ? 'استجابة التلامس' : 'Contact'}: {snapshot.benchmarkJudge.metrics.contactLatencyMs.value}ms</div>
                <div>{isRtl ? 'المدى الضوئي' : 'DR Stops'}: {snapshot.benchmarkJudge.metrics.lightingDynamicRange.value}</div>
                <div>{isRtl ? 'تنسيق الذكاء' : 'AI Coord'}: {snapshot.benchmarkJudge.metrics.aiCoordination.value}/100</div>
                <div>{isRtl ? 'سلاسة الكاميرا' : 'Camera'}: {snapshot.benchmarkJudge.metrics.cameraSmoothness.value}/100</div>
                <div>{isRtl ? 'ثبات الإطار' : 'Frame-Time'}: {snapshot.benchmarkJudge.metrics.frameTimeConsistencyMs.value}ms</div>
              </div>
            </div>
          )}

          {testNote && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-200">
              <ShieldCheck size={14} className="shrink-0" />
              <span>{testNote}</span>
            </div>
          )}

          {snapshot.recentConsequences.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                <Zap size={13} className="text-amber-400" />
                <span>{isRtl ? 'سجل الأثر السببي الحديث' : 'Recent Causal Memory'}</span>
              </div>
              <div className="space-y-1.5">
                {snapshot.recentConsequences.slice().reverse().map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-3 text-[11px] text-slate-400">
                    <span className="truncate">{isRtl ? c.radioHeadlineAr : c.radioHeadlineEn}</span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-500">#{c.hash}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/60 px-5 py-3">
          <div className="text-[11px] text-slate-500">
            {snapshot.sharedModules.join(' · ')}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700"
            >
              <RefreshCw size={13} />
              <span>{isRtl ? 'تحديث' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleSelfTest}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
            >
              <Play size={13} />
              <span>{isRtl ? 'تشغيل اختبار الترابط' : 'Run Rule Self-Test'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
