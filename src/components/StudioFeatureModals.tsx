import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FlaskConical,
  Hash,
  Loader2,
  Radio,
  Sparkles,
  Users,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import type { CollabMember, CollabTransportState } from '@/services/collabRoom';
import type { QaTestReport } from '@/services/autoAppTester';

interface CollabRoomModalProps {
  open: boolean;
  onClose: () => void;
  roomCode: string | null;
  shareUrl: string;
  transport: CollabTransportState;
  members: CollabMember[];
  myClientId?: string;
  myAdStatus?: 'pending' | 'watching' | 'verified';
  allMembersVerified?: boolean;
  onStartMyAdCheck?: () => void;
  queuedCount: number;
  isAr: boolean;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
}

export const StudioCollabRoomModal: React.FC<CollabRoomModalProps> = ({
  open,
  onClose,
  roomCode,
  shareUrl,
  transport,
  members,
  myClientId,
  myAdStatus = 'pending',
  allMembersVerified = false,
  onStartMyAdCheck,
  queuedCount,
  isAr,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
}) => {
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const copyText = (text: string) => {
    try {
      void navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-gradient-to-br from-[#2563EB]/40 via-[#4F46E5]/25 to-[#7C3AED]/40 p-[1px] shadow-2xl">
        <div className="rounded-[15px] bg-white p-5 text-start text-[#0F172A]">
          <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white">
                <Users size={16} />
              </div>
              <div>
                <h2 className="text-sm font-bold">
                  {isAr ? 'ابنِ مع صديق (مزامنة مباشرة)' : 'Build With a Friend'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {isAr
                    ? 'غرفة مباشرة بدون خادم مدفوع — ما يُبنى عندك يظهر فوراً لدى صديقك'
                    : 'Zero-cost live sync across tabs & devices with deterministic queue'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Room Modal"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A]"
            >
              <X size={15} />
            </button>
          </div>

          {!roomCode ? (
            <div className="mt-4 space-y-4">
              <button
                type="button"
                onClick={onCreateRoom}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-2.5 text-xs font-semibold text-white shadow-md transition hover:brightness-105"
              >
                <Sparkles size={14} />
                <span>{isAr ? 'إنشاء غرفة جديدة (رمز من 6 أحرف)' : 'Create Live 6-Char Room'}</span>
              </button>

              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="h-px flex-1 bg-[#E2E8F0]" />
                <span>{isAr ? 'أو انضم لغرفة' : 'OR JOIN EXISTING'}</span>
                <span className="h-px flex-1 bg-[#E2E8F0]" />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = joinInput.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
                  if (clean.length >= 4) {
                    onJoinRoom(clean);
                    setJoinInput('');
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  maxLength={6}
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                  placeholder={isAr ? 'مثال: K7M4P2' : 'Enter 6-char code'}
                  className="min-h-[44px] flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-sm uppercase tracking-widest text-[#0F172A] outline-none focus:border-[#2563EB] focus:bg-white"
                />
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl border border-[#2563EB]/40 bg-[#2563EB]/10 px-4 text-xs font-bold text-[#1D4ED8] hover:bg-[#2563EB]/20"
                >
                  {isAr ? 'انضمام' : 'Join'}
                </button>
              </form>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {isAr ? 'رمز الغرفة' : 'Room Code'}
                    </div>
                    <div className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.2em] text-[#2563EB]">
                      {roomCode}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                    <Radio size={12} className="animate-pulse text-emerald-600" />
                    <span>
                      {transport === 'live-cloud'
                        ? isAr ? 'سحابي مباشر' : 'Live Sync'
                        : transport === 'tab-sync'
                          ? isAr ? 'مزامنة تبويبات' : 'Tab Sync'
                          : isAr ? 'محلي' : 'Local'}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    readOnly
                    value={shareUrl}
                    className="flex-1 truncate rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-600 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(shareUrl)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0F172A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                  >
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ الرابط' : 'Copy')}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  {isAr
                    ? `اللاعبون المتصلون: ${Math.max(1, members.length)}`
                    : `Connected players: ${Math.max(1, members.length)}`}
                </span>
                {queuedCount > 0 && (
                  <span className="font-semibold text-[#7C3AED]">
                    {isAr ? `في الانتظار: ${queuedCount}` : `Queued next: ${queuedCount}`}
                  </span>
                )}
              </div>

              {/* Per-Player Rewarded Ad Gate Checklist (2 to 7+ Friends) */}
              <div
                className={`rounded-xl border p-3 ${
                  allMembersVerified
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-amber-200 bg-amber-50/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className={allMembersVerified ? 'text-emerald-800' : 'text-amber-900'}>
                    {allMembersVerified
                      ? isAr
                        ? 'جميع اللاعبين جاهزون — البناء مفتوح!'
                        : 'All players verified — building unlocked!'
                      : isAr
                        ? 'بوابة الإعلان: مطلوب 1 إعلان لكل لاعب'
                        : 'Room Ad Gate: 1 check required per player'}
                  </span>
                  <span className="font-mono text-[10px] text-slate-600">
                    {members.filter((m) => m.adStatus === 'verified').length}/{Math.max(1, members.length)}
                  </span>
                </div>

                <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto">
                  {members.map((member, idx) => {
                    const isSelf = myClientId ? member.clientId === myClientId : idx === 0;
                    const status = isSelf ? myAdStatus : member.adStatus || 'pending';
                    return (
                      <div
                        key={member.clientId}
                        className="flex items-center justify-between rounded-lg border border-white bg-white/90 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="truncate font-semibold text-[#0F172A]">
                          {`Player ${idx + 1} · ${member.label}${isSelf ? (isAr ? ' (أنت)' : ' (You)') : ''}`}
                        </span>
                        <span
                          className={`shrink-0 font-bold ${
                            status === 'verified'
                              ? 'text-emerald-700'
                              : status === 'watching'
                                ? 'text-[#2563EB]'
                                : 'text-slate-500'
                          }`}
                        >
                          {status === 'verified'
                            ? isAr ? '✅ تم التحقق' : '✅ Ready'
                            : status === 'watching'
                              ? isAr ? '⏳ يشاهد الإعلان...' : '⏳ Watching Ad...'
                              : isAr ? '⬜ بانتظار الإعلان' : '⬜ Pending'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {myAdStatus !== 'verified' && onStartMyAdCheck && (
                  <button
                    type="button"
                    onClick={onStartMyAdCheck}
                    className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 text-xs font-bold text-white shadow-sm hover:brightness-105"
                  >
                    <span>{isAr ? '🎬 إكمال التحقق الإعلاني الخاص بي' : '🎬 Complete My Ad Check'}</span>
                  </button>
                )}
              </div>

              <p className="rounded-lg border border-blue-100 bg-blue-50/70 p-2.5 text-[11px] leading-relaxed text-slate-700">
                {isAr
                  ? 'إذا أرسل الطرفان أول أمر بنفس اللحظة، يتم اختيار أمر واحد تلقائياً أولاً ثم تنفيذ الثاني مباشرة من قائمة الانتظار.'
                  : 'Simultaneous first prompts resolve deterministically so both screens stay identical. Prompts sent during an active build queue automatically and run next.'}
              </p>

              <button
                type="button"
                onClick={onLeaveRoom}
                className="w-full rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                {isAr ? 'مغادرة الغرفة' : 'Leave Room'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface QaReportModalProps {
  open: boolean;
  onClose: () => void;
  running: boolean;
  report: QaTestReport | null;
  isAr: boolean;
  autoFixBtnLabel: string;
  onReRun: () => void;
  onAutoFix: () => void;
}

export const StudioQaReportModal: React.FC<QaReportModalProps> = ({
  open,
  onClose,
  running,
  report,
  isAr,
  autoFixBtnLabel,
  onReRun,
  onAutoFix,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-gradient-to-br from-[#2563EB]/40 via-[#4F46E5]/25 to-[#7C3AED]/40 p-[1px] shadow-2xl">
        <div className="rounded-[15px] bg-white p-5 text-start text-[#0F172A]">
          <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white">
                <FlaskConical size={16} />
              </div>
              <div>
                <h2 className="text-sm font-bold">
                  {isAr ? 'تقرير اختبار التطبيق الذكي (AI QA)' : 'Autonomous AI App QA Report'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {report
                    ? `${report.passedCount}/${report.totalCount} checks passed · ${report.viewportWidth}px · ${report.durationMs}ms`
                    : isAr ? 'جارٍ فحص العناصر والأزرار...' : 'Scanning live DOM, clicks, errors & 375px layout...'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close QA Report"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0F172A]"
            >
              <X size={15} />
            </button>
          </div>

          <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
            {running && (
              <div className="flex items-center justify-center gap-2 py-8 text-xs font-medium text-[#2563EB]">
                <Loader2 size={16} className="animate-spin" />
                <span>{isAr ? 'يتم اختبار الأزرار والتجاوب الآن...' : 'Simulating button clicks & checking responsiveness...'}</span>
              </div>
            )}

            {!running &&
              report?.checks.map((chk) => (
                <div
                  key={chk.id}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                    chk.passed
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                      : chk.severity === 'warn'
                        ? 'border-amber-200 bg-amber-50/80 text-amber-950'
                        : 'border-rose-200 bg-rose-50/80 text-rose-950'
                  }`}
                >
                  {chk.passed ? (
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                  ) : chk.severity === 'warn' ? (
                    <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                  ) : (
                    <XCircle size={15} className="mt-0.5 shrink-0 text-rose-600" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{chk.label}</div>
                    <div className="mt-0.5 text-[11px] opacity-85">{chk.detail}</div>
                  </div>
                </div>
              ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
            <button
              type="button"
              disabled={running}
              onClick={onReRun}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB]/40 disabled:opacity-50"
            >
              {isAr ? 'إعادة الاختبار' : 'Re-Run Test'}
            </button>
            <button
              type="button"
              disabled={running}
              onClick={onAutoFix}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-2 text-xs font-semibold text-white shadow-md hover:brightness-105 disabled:opacity-50"
            >
              <Wrench size={12} />
              <span>{autoFixBtnLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SeedModalProps {
  open: boolean;
  onClose: () => void;
  currentSeed: string;
  isAr: boolean;
  onLoadSeed: (seed: string) => void;
}

export const StudioSeedModal: React.FC<SeedModalProps> = ({
  open,
  onClose,
  currentSeed,
  isAr,
  onLoadSeed,
}) => {
  const [seedInput, setSeedInput] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-gradient-to-br from-[#2563EB]/40 via-[#4F46E5]/25 to-[#7C3AED]/40 p-[1px] shadow-2xl">
        <div className="rounded-[15px] bg-white p-5 text-start text-[#0F172A]">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <Hash size={16} className="text-[#7C3AED]" />
              <h2 className="text-sm font-bold">{isAr ? 'بذرة التطبيق (Seed-to-App)' : 'Seed-to-App'}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close Seed Modal" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
              <X size={15} />
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {isAr ? 'البذرة الحالية' : 'Current Seed'}
              </div>
              <div className="font-mono text-xl font-extrabold text-[#2563EB]">{currentSeed}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                try {
                  void navigator.clipboard.writeText(currentSeed);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                } catch {}
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              <span>{copied ? (isAr ? 'تم' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (seedInput.trim().length >= 3) {
                onLoadSeed(seedInput.trim());
                setSeedInput('');
                onClose();
              }
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value.toUpperCase())}
              placeholder="END-7X9"
              className="min-h-[42px] flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-sm uppercase text-[#0F172A] outline-none focus:border-[#2563EB] focus:bg-white"
            />
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 text-xs font-semibold text-white"
            >
              {isAr ? 'توليد' : 'Load'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
