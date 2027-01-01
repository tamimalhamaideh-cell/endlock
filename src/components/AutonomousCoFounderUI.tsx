import React from 'react';
import {
  Bot,
  CheckCircle2,
  ClipboardList,
  Crown,
  Dices,
  Handshake,
  Loader2,
  Pencil,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { StudioLangCode } from '@/services/i18nEngine';
import {
  getAutonomousLabels,
  type AutonomousBuildPlan,
  type AutonomousControlMode,
  type AutonomousStageId,
  type UserActionChecklistItem,
} from '@/services/autonomousBuildOrchestrator';

export interface ControlModeSelectorModalProps {
  open: boolean;
  lang: StudioLangCode;
  plan: AutonomousBuildPlan | null;
  onSelectMode: (mode: AutonomousControlMode) => void;
  onClose: () => void;
}

export const ControlModeSelectorModal: React.FC<ControlModeSelectorModalProps> = ({
  open,
  lang,
  plan,
  onSelectMode,
  onClose,
}) => {
  if (!open || !plan) return null;
  const labels = getAutonomousLabels(lang);

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-3xl bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] p-[1.5px] shadow-2xl">
        <div className="rounded-[22.5px] bg-white p-5 text-start text-[#0F172A]">
          <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-sm">
                {plan.source === 'random' ? <Dices size={18} /> : <Bot size={18} />}
              </div>
              <div>
                <h2 className="text-sm font-extrabold">
                  {plan.source === 'random' ? labels.modalTitleRandom : labels.modalTitleUser}
                </h2>
                <p className="text-[11px] text-slate-500">{labels.modalSubtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close control mode selector"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A]"
            >
              <X size={15} />
            </button>
          </div>

          <div className="mt-3.5 rounded-2xl border border-[#2563EB]/20 bg-[#F8FAFC] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0F172A]">{plan.ideaTitle}</span>
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                <ShieldCheck size={11} />
                {labels.freePolicyBadge}
              </span>
            </div>
            <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-relaxed text-slate-600">
              {plan.prompt}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {plan.engines.map((eng) => (
                <span
                  key={eng.id}
                  className={`rounded-md border px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                    eng.cost === '$0 Free'
                      ? 'border-blue-200 bg-blue-50 text-[#1D4ED8]'
                      : 'border-amber-300 bg-amber-50 text-amber-800'
                  }`}
                >
                  {eng.label} · {eng.cost}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onSelectMode('plan-together')}
              className="flex flex-col items-start gap-2 rounded-2xl border border-[#2563EB]/30 bg-white p-4 text-start transition hover:border-[#2563EB] hover:bg-blue-50/50 hover:shadow-md"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-[#1D4ED8]">
                <Handshake size={18} />
              </div>
              <div className="text-xs font-extrabold text-[#0F172A]">{labels.planTogetherTitle}</div>
              <p className="text-[11px] leading-snug text-slate-600">{labels.planTogetherDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => onSelectMode('full-privilege')}
              className="flex flex-col items-start gap-2 rounded-2xl border border-[#7C3AED]/40 bg-gradient-to-br from-[#2563EB]/8 to-[#7C3AED]/10 p-4 text-start transition hover:border-[#7C3AED] hover:shadow-md"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white">
                <Crown size={18} />
              </div>
              <div className="text-xs font-extrabold text-[#0F172A]">{labels.fullPrivilegeTitle}</div>
              <p className="text-[11px] leading-snug text-slate-600">{labels.fullPrivilegeDesc}</p>
              <span className="font-mono text-[10px] font-bold text-[#6D28D9]">
                ETA {plan.estimatedLabel}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface CoFounderPlanCardProps {
  plan: AutonomousBuildPlan;
  lang: StudioLangCode;
  busy?: boolean;
  onApprove: () => void;
  onEdit: () => void;
}

export const CoFounderPlanCard: React.FC<CoFounderPlanCardProps> = ({
  plan,
  lang,
  busy = false,
  onApprove,
  onEdit,
}) => {
  const labels = getAutonomousLabels(lang);
  return (
    <div className="mx-3 mb-2 rounded-2xl border border-[#2563EB]/30 bg-gradient-to-br from-blue-50/80 via-white to-violet-50/60 p-3.5 text-start shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="shrink-0 text-[#2563EB]" />
          <span className="text-xs font-extrabold text-[#0F172A]">{plan.ideaTitle}</span>
        </div>
        <span className="shrink-0 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold text-emerald-800">
          {labels.freePolicyBadge}
        </span>
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-slate-700">
        {plan.plainEnglishSummary}
      </p>
      <p className="mt-1.5 text-[11.5px] font-semibold text-[#1D4ED8]">
        {plan.confirmationQuestion}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onApprove}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
        >
          {busy ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
          <span>{labels.approveBuildBtn}</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#2563EB]/50 hover:text-[#0F172A] disabled:opacity-50"
        >
          <Pencil size={11} />
          <span>{labels.changeSomethingBtn}</span>
        </button>
      </div>
    </div>
  );
};

export interface AutonomousProgressCardProps {
  lang: StudioLangCode;
  activeStage: AutonomousStageId | 'done';
  ideaTitle: string;
  qaSummary?: string | null;
  onDismiss?: () => void;
}

export const AutonomousExecutionProgressCard: React.FC<AutonomousProgressCardProps> = ({
  lang,
  activeStage,
  ideaTitle,
  qaSummary,
  onDismiss,
}) => {
  const labels = getAutonomousLabels(lang);
  const stages: Array<{ id: AutonomousStageId; label: string }> = [
    { id: 'architect', label: labels.stageArchitect },
    { id: 'engineer', label: labels.stageEngineer },
    { id: 'qa-verify', label: labels.stageQa },
  ];
  const order: AutonomousStageId[] = ['architect', 'engineer', 'qa-verify'];
  const activeIdx = activeStage === 'done' ? 3 : order.indexOf(activeStage);

  return (
    <div className="mx-3 mb-2 rounded-2xl border border-[#7C3AED]/30 bg-white p-3 text-start shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11.5px] font-extrabold text-[#0F172A]">
          {activeStage === 'done' ? (
            <CheckCircle2 size={14} className="text-emerald-600" />
          ) : (
            <Loader2 size={14} className="animate-spin text-[#7C3AED]" />
          )}
          <span className="truncate">{ideaTitle}</span>
        </div>
        {activeStage === 'done' && (
          <div className="flex items-center gap-1.5">
            <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              {labels.builtAndTestedBadge}
            </span>
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss autonomous progress"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={12} />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-2 space-y-1.5">
        {stages.map((st, idx) => {
          const isDone = idx < activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <div
              key={st.id}
              className={`flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] ${
                isDone
                  ? 'bg-emerald-50/70 font-semibold text-emerald-800'
                  : isCurrent
                    ? 'bg-violet-50 font-bold text-[#6D28D9]'
                    : 'text-slate-400'
              }`}
            >
              {isDone ? (
                <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
              ) : isCurrent ? (
                <Loader2 size={12} className="shrink-0 animate-spin text-[#7C3AED]" />
              ) : (
                <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-300" />
              )}
              <span className="truncate">{st.label}</span>
            </div>
          );
        })}
      </div>

      {qaSummary && (
        <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-emerald-900">
          {qaSummary}
        </div>
      )}
    </div>
  );
};

export interface UserActionHandoffCardProps {
  lang: StudioLangCode;
  items: UserActionChecklistItem[];
  onDismiss: () => void;
}

export const UserActionHandoffCard: React.FC<UserActionHandoffCardProps> = ({
  lang,
  items,
  onDismiss,
}) => {
  if (items.length === 0) return null;
  const labels = getAutonomousLabels(lang);

  return (
    <div className="mx-3 mb-2 rounded-2xl border border-amber-300/80 bg-amber-50/65 p-3.5 text-start shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList size={15} className="shrink-0 text-amber-700" />
          <div>
            <div className="text-xs font-extrabold text-amber-950">{labels.handoffTitle}</div>
            <p className="text-[10.5px] text-amber-800">{labels.handoffSubtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss setup checklist"
          className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
        >
          <X size={13} />
        </button>
      </div>

      <div className="mt-2.5 space-y-2">
        {items.map((item) => (
          <div key={item.id} className="rounded-xl border border-amber-200/80 bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0F172A]">{item.title}</span>
              <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-amber-900">
                {item.estimatedTime}
              </span>
            </div>
            <ol className="mt-1 list-decimal space-y-0.5 ps-4 text-[10.5px] leading-snug text-slate-600">
              {item.steps.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
};
