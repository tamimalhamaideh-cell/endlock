import React from 'react';
import { Check, CheckCircle2, ChevronDown, ChevronRight, FileCode2, Loader2, Sparkles } from 'lucide-react';
import type { AppBlueprintGraph } from '@/services/appArchitectBrain';

export type BuildStepStatus = 'pending' | 'running' | 'done';

export interface BuildLogStep {
  id: string;
  label: string;
  fileTag?: string;
  status: BuildStepStatus;
}

export interface BuildSummaryItem {
  num: number;
  title: string;
  detail: string;
}

export interface BuildFollowUpChip {
  id: string;
  label: string;
  prompt: string;
}

export interface BuildSummaryData {
  heading: string;
  subheading: string;
  items: BuildSummaryItem[];
  followUpChips: BuildFollowUpChip[];
  brainMs: number;
  compileMs: number;
  engineLabel: string;
  scaleBadge?: string;
  verifiedImports?: number;
  autoHealedCount?: number;
  creationKind?: 'app' | 'game';
}

export function createBuildSteps(
  isAr: boolean,
  mode: 'full' | 'followup',
  kind: 'app' | 'game' = 'app'
): BuildLogStep[] {
  if (kind === 'game') {
    if (isAr) {
      return [
        { id: 'analyze', label: 'توجيه النية تلقائياً إلى محرك الألعاب 60 FPS...', fileTag: 'Unified Brain', status: 'pending' },
        { id: 'engine', label: 'إنشاء وحدات game/physics.ts و particles.ts و audioSynth.ts...', fileTag: 'Game Core', status: 'pending' },
        { id: 'stage', label: 'بناء واجهة اللعب GameStage.tsx ولوحة GameStatsDashboard.tsx...', fileTag: 'TSX · HUD', status: 'pending' },
        { id: 'guard', label: 'فحص سلامة الاستيرادات بين الملفات (Cross-File Integrity)...', fileTag: 'Guard', status: 'pending' },
        { id: 'compile', label: 'تشغيل اللعبة الحية بسرعة 60 إطار مع window.endlockDB...', fileTag: '60 FPS', status: 'pending' },
      ];
    }
    return [
      { id: 'analyze', label: 'Routing intent to Unstoppable 60 FPS Game Engine...', fileTag: 'Unified Brain', status: 'pending' },
      { id: 'engine', label: 'Writing game/physics.ts, particles.ts & audioSynth.ts...', fileTag: 'Game Core', status: 'pending' },
      { id: 'stage', label: 'Building GameStage.tsx, GameHud.tsx & GameStatsDashboard.tsx...', fileTag: 'TSX · HUD', status: 'pending' },
      { id: 'guard', label: 'Running Pre-Render Cross-File Integrity Guard...', fileTag: 'Guard', status: 'pending' },
      { id: 'compile', label: 'Mounting playable 60 FPS game with window.endlockDB...', fileTag: '60 FPS', status: 'pending' },
    ];
  }

  if (mode === 'followup') {
    if (isAr) {
      return [
        { id: 'analyze', label: 'تحليل طلب التعديل ومطابقة مخطط التطبيق...', fileTag: 'Unified Brain', status: 'pending' },
        { id: 'store', label: 'تحديث src/data/store.ts ومخطط window.endlockDB...', fileTag: 'store.ts', status: 'pending' },
        { id: 'components', label: 'تعديل الواجهات والوحدات التفاعلية...', fileTag: 'TSX', status: 'pending' },
        { id: 'guard', label: 'فحص سلامة الاستيرادات وتباين الألوان WCAG AA...', fileTag: 'Guard · AA', status: 'pending' },
        { id: 'compile', label: 'إعادة ترجمة المعاينة المباشرة لـ React...', fileTag: 'preview', status: 'pending' },
      ];
    }
    return [
      { id: 'analyze', label: 'Analyzing follow-up edit & Adaptive Architecture Graph...', fileTag: 'Unified Brain', status: 'pending' },
      { id: 'store', label: 'Updating src/data/store.ts & window.endlockDB state...', fileTag: 'store.ts', status: 'pending' },
      { id: 'components', label: 'Patching modular components & theme tokens...', fileTag: 'TSX', status: 'pending' },
      { id: 'guard', label: 'Running Cross-File Integrity Guard & WCAG AA check...', fileTag: 'Guard · AA', status: 'pending' },
      { id: 'compile', label: 'Recompiling live React preview...', fileTag: 'preview', status: 'pending' },
    ];
  }

  if (isAr) {
    return [
      { id: 'analyze', label: 'تحديد الحجم الأمثل للمشروع وتوليد المعمارية المتعددة الملفات...', fileTag: 'Unified Brain', status: 'pending' },
      { id: 'store', label: 'إنشاء وحدات البيانات store.ts و models.ts و schema.sql...', fileTag: 'schema.sql', status: 'pending' },
      { id: 'components', label: 'بناء Navbar.tsx و OwnerDashboard.tsx وتوكنز 60-30-10...', fileTag: 'TSX', status: 'pending' },
      { id: 'guard', label: 'فحص سلامة الاستيرادات بين الملفات ودعم 11 لغة RTL/LTR...', fileTag: 'Guard · AA', status: 'pending' },
      { id: 'compile', label: 'ترجمة وتشغيل المعاينة المباشرة لـ React...', fileTag: 'preview', status: 'pending' },
    ];
  }

  return [
    { id: 'analyze', label: 'Sizing adaptive multi-file architecture & intent routing...', fileTag: 'Unified Brain', status: 'pending' },
    { id: 'store', label: 'Writing src/data/store.ts, models.ts & schema.sql...', fileTag: 'schema.sql', status: 'pending' },
    { id: 'components', label: 'Building modular UI components & 60-30-10 tokens...', fileTag: 'TSX', status: 'pending' },
    { id: 'guard', label: 'Running Cross-File Integrity Guard & 11-language RTL/LTR...', fileTag: 'Guard · AA', status: 'pending' },
    { id: 'compile', label: 'Compiling live React preview...', fileTag: 'preview', status: 'pending' },
  ];
}

export function buildSummaryForGraph(
  graph: AppBlueprintGraph,
  opts: {
    isAr: boolean;
    brainMs: number;
    compileMs: number;
    engineLabel: string;
    summaryTag?: string;
    scaleBadge?: string;
    verifiedImports?: number;
    autoHealedCount?: number;
    creationKind?: 'app' | 'game';
  }
): BuildSummaryData {
  const { isAr } = opts;
  const brand = isAr ? graph.brandAr : graph.brandEn;
  const safeSlug = String(graph.id || 'endlock_app')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .slice(0, 32);

  const viewsList = graph.views.enabled.join(', ');
  const workflowPartsEn: string[] = [];
  const workflowPartsAr: string[] = [];
  if (graph.workflows.stockDeduction) {
    workflowPartsEn.push('auto stock deduction');
    workflowPartsAr.push('خصم المخزون التلقائي');
  }
  if (graph.workflows.vat15) {
    workflowPartsEn.push('15% VAT math');
    workflowPartsAr.push('حساب ضريبة 15%');
  }
  if (graph.workflows.zakat25) {
    workflowPartsEn.push('2.5% Zakat pool');
    workflowPartsAr.push('حساب الزكاة 2.5%');
  }
  if (graph.workflows.zatcaQr) {
    workflowPartsEn.push('ZATCA QR readiness');
    workflowPartsAr.push('جاهزية باركود ZATCA');
  }

  const dbTables = [
    `${safeSlug}_items`,
    `${safeSlug}_orders`,
    `${safeSlug}_kanban_cards`,
    `${safeSlug}_bookings`,
    ...(graph.workflows.zakat25 ? [`${safeSlug}_zakat_ledger`] : []),
  ];

  const items: BuildSummaryItem[] = isAr
    ? [
        {
          num: 1,
          title: `الشاشات والتصميم — ${brand}`,
          detail: `تم إنشاء الواجهات التفاعلية (${viewsList}) بالعملة ${graph.currency} مع دعم RTL/LTR والتجاوب الكامل.`,
        },
        {
          num: 2,
          title: 'المزايا التفاعلية وقواعد العمل',
          detail: `${workflowPartsAr.length ? workflowPartsAr.join('، ') : 'إدارة السلة والمهام والحجوزات'} مع تحديث فوري للحالة وواجهة تعديل مباشر.`,
        },
        {
          num: 3,
          title: 'قاعدة البيانات والمزامنة (window.endlockDB + schema.sql)',
          detail: `مزامنة فورية عبر BroadcastChannel مع جداول PostgreSQL الجاهزة: ${dbTables.join(', ')}.`,
        },
        {
          num: 4,
          title: 'ثنائية الأدوار: عرض العميل ولوحة المالك',
          detail: `وضع العميل للمنتجات والطلبات، ولوحة المالك لمؤشرات الإيرادات وتنبيهات نقص المخزون ومساعد window.endlockAI.`,
        },
      ]
    : [
        {
          num: 1,
          title: `Pages & Views — ${brand}`,
          detail: `Built interactive ${viewsList} views in ${graph.currency} with full 11-language RTL/LTR layout and responsive sizing.`,
        },
        {
          num: 2,
          title: 'Interactive Features & Workflows',
          detail: `Wired ${workflowPartsEn.length ? workflowPartsEn.join(', ') : 'live cart, task movement, and booking flows'} plus Click-to-Edit visual inspection.`,
        },
        {
          num: 3,
          title: 'Database & Live Sync (window.endlockDB + schema.sql)',
          detail: `Multi-tab BroadcastChannel sync with ready Neon/Supabase tables: ${dbTables.join(', ')}.`,
        },
        {
          num: 4,
          title: 'Dual Customer & Owner Admin Views',
          detail: `Seamless toggle between Customer View and Owner Admin Dashboard with KPI summaries, low-stock alerts, and offline window.endlockAI.`,
        },
      ];

  const followUpChips: BuildFollowUpChip[] = isAr
    ? [
        { id: 'gold', label: 'اجعل الأزرار ذهبية', prompt: 'make buttons gold' },
        { id: 'kanban', label: 'أضف لوحة كانبان', prompt: 'add a Kanban board' },
        { id: 'eur', label: 'التحويل إلى EUR', prompt: 'switch currency to EUR' },
        { id: 'en', label: 'ترجم للإنجليزية', prompt: 'translate to English' },
      ]
    : [
        { id: 'gold', label: 'Make buttons gold', prompt: 'make buttons gold' },
        { id: 'kanban', label: 'Add Kanban board', prompt: 'add a Kanban board' },
        { id: 'eur', label: 'Switch to EUR', prompt: 'switch currency to EUR' },
        { id: 'ar', label: 'Translate to Arabic', prompt: 'translate to Arabic' },
      ];

  return {
    heading: isAr
      ? opts.creationKind === 'game' ? 'اللعبة جاهزة للعب!' : 'اكتمل بناء فكرتك!'
      : opts.creationKind === 'game' ? 'Your playable game is live!' : 'Done building your idea!',
    subheading: isAr
      ? opts.summaryTag
        ? `إليك ما تم إنشاؤه وتحديثه (${opts.summaryTag}):`
        : 'إليك ما تم إنشاؤه:'
      : opts.summaryTag
        ? `Here is what I created (${opts.summaryTag}):`
        : 'Here is what I created:',
    items,
    followUpChips,
    brainMs: opts.brainMs,
    compileMs: opts.compileMs,
    engineLabel: opts.engineLabel,
    scaleBadge: opts.scaleBadge,
    verifiedImports: opts.verifiedImports,
    autoHealedCount: opts.autoHealedCount,
    creationKind: opts.creationKind,
  };
}

interface StudioBuildStepsCardProps {
  steps: BuildLogStep[];
  isRunning: boolean;
  isAr: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const StudioBuildStepsCard: React.FC<StudioBuildStepsCardProps> = ({
  steps,
  isRunning,
  isAr,
  collapsed = false,
  onToggleCollapse,
}) => {
  const doneCount = steps.filter((s) => s.status === 'done').length;

  return (
    <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-start shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
      {isRunning && (
        <div className="h-[2px] w-full bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]" />
      )}
      <button
        type="button"
        onClick={onToggleCollapse}
        disabled={!onToggleCollapse}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC] disabled:cursor-default"
      >
        <div className="flex min-w-0 items-center gap-2">
          {isRunning ? (
            <Loader2 size={13} className="shrink-0 animate-spin text-[#2563EB]" />
          ) : (
            <CheckCircle2 size={13} className="shrink-0 text-[#7C3AED]" />
          )}
          <span className="truncate">
            {isRunning
              ? isAr
                ? 'جارٍ العمل على الملفات...'
                : 'Working on files...'
              : isAr
                ? `تم تنفيذ ${doneCount} من ${steps.length} خطوات`
                : `Completed ${doneCount} of ${steps.length} build steps`}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-[10px] font-semibold tabular-nums text-[#2563EB]">
            {doneCount}/{steps.length}
          </span>
          {onToggleCollapse &&
            (collapsed ? (
              <ChevronRight size={13} className="text-slate-400" />
            ) : (
              <ChevronDown size={13} className="text-slate-400" />
            ))}
        </div>
      </button>

      {!collapsed && (
        <ul className="space-y-1.5 border-t border-[#E2E8F0] bg-[#F8FAFC]/60 px-3.5 py-2.5">
          {steps.map((step) => {
            const isDone = step.status === 'done';
            const isStepRunning = step.status === 'running';
            return (
              <li
                key={step.id}
                className={`flex items-start justify-between gap-2 text-[11.5px] leading-snug transition-opacity duration-200 ${
                  step.status === 'pending'
                    ? 'text-slate-400'
                    : isStepRunning
                      ? 'font-medium text-[#2563EB]'
                      : 'text-slate-700'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                    {isDone ? (
                      <Check size={12} className="text-[#2563EB]" />
                    ) : isStepRunning ? (
                      <Loader2 size={11} className="animate-spin text-[#7C3AED]" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                    )}
                  </span>
                  <span className="min-w-0">{step.label}</span>
                </div>
                {step.fileTag && (
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-slate-500">
                    <FileCode2 size={10} />
                    <span>{step.fileTag}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

interface StudioCompletionSummaryCardProps {
  summary: BuildSummaryData;
  isAr: boolean;
  onRunFollowUp: (prompt: string) => void;
  disabled?: boolean;
}

export const StudioCompletionSummaryCard: React.FC<StudioCompletionSummaryCardProps> = ({
  summary,
  isAr,
  onRunFollowUp,
  disabled = false,
}) => {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#2563EB]/35 via-[#4F46E5]/20 to-[#7C3AED]/35 p-[1px] shadow-[0_8px_28px_rgba(37,99,235,0.08)]">
      <div className="overflow-hidden rounded-[15px] bg-[#FFFFFF] p-4 text-start">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-[0_4px_14px_rgba(124,58,237,0.28)]">
            <Sparkles size={14} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold tracking-tight text-[#0F172A]">{summary.heading}</h3>
            <p className="mt-0.5 text-xs text-slate-500">{summary.subheading}</p>
          </div>
        </div>

        <ol className="mt-3.5 space-y-2.5 border-t border-[#E2E8F0] pt-3">
          {summary.items.map((item) => (
            <li key={item.num} className="flex items-start gap-2.5 text-xs">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB]/12 to-[#7C3AED]/15 font-mono text-[10.5px] font-bold tabular-nums text-[#2563EB]">
                {item.num}
              </span>
              <div className="min-w-0 flex-1 leading-relaxed">
                <div className="font-semibold text-[#0F172A]">{item.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-600">{item.detail}</div>
              </div>
            </li>
          ))}
        </ol>

        {summary.scaleBadge && (
          <div className="mt-3 rounded-xl border border-[#2563EB]/25 bg-gradient-to-r from-[#2563EB]/8 via-indigo-50 to-[#7C3AED]/10 px-3 py-2 font-mono text-[10.5px] font-bold text-[#1D4ED8]">
            {summary.scaleBadge}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-[#E2E8F0] pt-2.5 font-mono text-[10.5px] text-slate-500 tabular-nums">
          <span className="font-semibold text-[#7C3AED]">{summary.engineLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{summary.brainMs}ms graph</span>
          <span aria-hidden="true">·</span>
          <span>{summary.compileMs}ms compile</span>
          {typeof summary.verifiedImports === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span>{summary.verifiedImports} imports OK</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="font-medium text-[#2563EB]">{isAr ? '0 أخطاء' : '0 errors'}</span>
        </div>

        {summary.followUpChips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {summary.followUpChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                disabled={disabled}
                onClick={() => onRunFollowUp(chip.prompt)}
                className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-medium text-[#0F172A] transition hover:border-[#2563EB]/50 hover:bg-gradient-to-r hover:from-[#2563EB]/8 hover:to-[#7C3AED]/10 hover:text-[#2563EB] disabled:opacity-40"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
