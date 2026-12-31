import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { getScriptLayoutStyle, type StudioLangCode } from '@/services/i18nEngine';
import type { StudioVfsMap } from '@/services/inBrowserCompiler';
import type { ExecutiveThemeId } from '@/services/themeEngine';
import {
  createPyodideWorkerSession,
  executeNodeShellCommand,
  getTerminalLocaleLabels,
  type PyodideSession,
  type SandboxTab,
  type TerminalLogLine,
} from '@/services/sandboxRuntimeEngine';

export interface SandboxTerminalDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: StudioLangCode;
  themeId: ExecutiveThemeId;
  vfs: StudioVfsMap;
  onUpdateVfs: (nextVfs: StudioVfsMap, label: string) => void;
  onAskAiFix: (payload: { runtime: SandboxTab; source: string; errorText: string }) => void;
}

const DEFAULT_PYTHON_SNIPPET = `import json, math, os

files = sorted(os.listdir('/home/pyodide'))
print(f"Endlock VFS mounted ({len(files)} entries)")

squares = [round(math.sqrt(x), 3) for x in [4, 9, 16, 25, 42]]
print("Analysis:", json.dumps({"squares": squares, "sum": round(sum(squares), 2)}))
`;

const PYTHON_STARTERS: Array<{ label: string; code: string }> = [
  {
    label: 'Math & JSON',
    code: DEFAULT_PYTHON_SNIPPET,
  },
  {
    label: 'Inspect Project',
    code: `import os, json
for root, _, filenames in os.walk('/home/pyodide'):
    for fn in sorted(filenames):
        p = os.path.join(root, fn)
        print(p.replace('/home/pyodide/', ''), len(open(p).read()), "bytes")
`,
  },
  {
    label: 'micropip Demo',
    code: `import micropip
await micropip.install("packaging")
from packaging.version import Version
print("Parsed semver via micropip:", Version("2.4.1") > Version("2.1.0"))
`,
  },
];

const SHELL_QUICK_CMDS = [
  'ls',
  'npm run build',
  'npm install canvas-confetti',
  'cat package.json',
  'node src/data/store.ts',
];

function makeLineId(): string {
  return `tl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const SandboxTerminalDrawer: React.FC<SandboxTerminalDrawerProps> = ({
  open,
  onClose,
  lang,
  themeId,
  vfs,
  onUpdateVfs,
  onAskAiFix,
}) => {
  const labels = useMemo(() => getTerminalLocaleLabels(lang), [lang]);
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);

  const [activeTab, setActiveTab] = useState<SandboxTab>('node');
  const [expanded, setExpanded] = useState<boolean>(false);

  // Python / Pyodide state
  const pySessionRef = useRef<PyodideSession | null>(null);
  const [pyStatus, setPyStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [pyCode, setPyCode] = useState<string>(DEFAULT_PYTHON_SNIPPET);
  const [pyRunning, setPyRunning] = useState<boolean>(false);
  const [pyLines, setPyLines] = useState<TerminalLogLine[]>([]);
  const [pyLastError, setPyLastError] = useState<{ source: string; errorText: string } | null>(null);
  const pyLogEndRef = useRef<HTMLDivElement | null>(null);

  // Node / Shell state
  const [shellInput, setShellInput] = useState<string>('');
  const [shellRunning, setShellRunning] = useState<boolean>(false);
  const [shellHistory, setShellHistory] = useState<string[]>([]);
  const [shellHistoryIdx, setShellHistoryIdx] = useState<number>(-1);
  const [nodeLines, setNodeLines] = useState<TerminalLogLine[]>(() => [
    {
      id: makeLineId(),
      kind: 'info',
      text: 'Endlock Node / Shell Sandbox Ready · Type "help" for commands ($0 local runtime).',
      ts: Date.now(),
    },
  ]);
  const [nodeLastError, setNodeLastError] = useState<{ source: string; errorText: string } | null>(
    null
  );
  const nodeLogEndRef = useRef<HTMLDivElement | null>(null);

  // Lazy-load Pyodide Worker strictly when user opens Python tab while drawer is open
  useEffect(() => {
    if (!open || activeTab !== 'python') return;
    if (pySessionRef.current) return;

    const session = createPyodideWorkerSession({
      onStatus: (status, errText) => {
        setPyStatus(status);
        if (status === 'error' && errText) {
          setPyLines((prev) => [
            ...prev,
            { id: makeLineId(), kind: 'stderr', text: errText, ts: Date.now() },
          ]);
        }
      },
      onStdout: (text) => {
        setPyLines((prev) => [
          ...prev,
          { id: makeLineId(), kind: 'stdout', text, ts: Date.now() },
        ]);
      },
      onStderr: (text) => {
        setPyLines((prev) => [
          ...prev,
          { id: makeLineId(), kind: 'stderr', text, ts: Date.now() },
        ]);
      },
    });
    pySessionRef.current = session;
    session.init();
  }, [open, activeTab]);

  useEffect(() => {
    return () => {
      pySessionRef.current?.terminate();
      pySessionRef.current = null;
    };
  }, []);

  useEffect(() => {
    pyLogEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [pyLines]);

  useEffect(() => {
    nodeLogEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [nodeLines]);

  const handleRunPython = useCallback(async () => {
    if (pyRunning || !pyCode.trim()) return;
    if (!pySessionRef.current) return;
    setPyRunning(true);
    setPyLastError(null);
    setPyLines((prev) => [
      ...prev,
      { id: makeLineId(), kind: 'cmd', text: '>>> python3 main.py', ts: Date.now() },
    ]);
    try {
      const res = await pySessionRef.current.run(pyCode, vfs);
      if (res.ok) {
        setPyLines((prev) => [
          ...prev,
          {
            id: makeLineId(),
            kind: 'success',
            text: `✓ Completed in ${res.durationMs}ms`,
            ts: Date.now(),
          },
        ]);
      } else {
        const errMsg = res.error || 'Python error';
        setPyLastError({ source: pyCode, errorText: errMsg });
      }
    } finally {
      setPyRunning(false);
    }
  }, [pyRunning, pyCode, vfs]);

  const runShellCommand = useCallback(
    async (rawCmd: string) => {
      const clean = rawCmd.trim();
      if (!clean || shellRunning) return;
      setShellRunning(true);
      setNodeLastError(null);
      setShellHistory((prev) => [clean, ...prev.filter((c) => c !== clean)].slice(0, 40));
      setShellHistoryIdx(-1);

      setNodeLines((prev) => [
        ...prev,
        { id: makeLineId(), kind: 'cmd', text: `endlock@studio:~/project$ ${clean}`, ts: Date.now() },
      ]);

      try {
        const res = await executeNodeShellCommand({
          rawCommand: clean,
          vfs,
          lang,
          themeId,
        });
        if (res.cleared) {
          setNodeLines([]);
          return;
        }
        if (res.updatedVfs) {
          onUpdateVfs(res.updatedVfs, `Terminal: ${clean}`);
        }
        if (res.lines.length > 0) {
          setNodeLines((prev) => [
            ...prev,
            ...res.lines.map((l) => ({
              id: makeLineId(),
              kind: l.kind,
              text: l.text,
              ts: Date.now(),
            })),
          ]);
        }
        if (res.hasError && res.errorSummary) {
          setNodeLastError({ source: clean, errorText: res.errorSummary });
        }
      } finally {
        setShellRunning(false);
      }
    },
    [shellRunning, vfs, lang, themeId, onUpdateVfs]
  );

  const handleShellSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = shellInput;
    setShellInput('');
    void runShellCommand(cmd);
  };

  const handleShellKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (shellHistory.length === 0) return;
      const nextIdx = Math.min(shellHistory.length - 1, shellHistoryIdx + 1);
      setShellHistoryIdx(nextIdx);
      setShellInput(shellHistory[nextIdx] || '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (shellHistoryIdx <= 0) {
        setShellHistoryIdx(-1);
        setShellInput('');
        return;
      }
      const nextIdx = shellHistoryIdx - 1;
      setShellHistoryIdx(nextIdx);
      setShellInput(shellHistory[nextIdx] || '');
    }
  };

  if (!open) return null;

  const activeError = activeTab === 'python' ? pyLastError : nodeLastError;

  return (
    <section
      aria-label={labels.drawerTitle}
      dir={layout.dir}
      style={{ fontFamily: layout.fontFamily }}
      className={`flex shrink-0 flex-col border-t border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] shadow-[0_-6px_24px_rgba(15,23,42,0.08)] transition-all ${
        expanded ? 'h-[410px]' : 'h-[268px]'
      }`}
    >
      {/* Crisp White & Blue-Purple Drawer Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
            <Terminal size={13} className="text-[#2563EB]" />
            <span>{labels.drawerTitle}</span>
          </div>

          <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('node')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                activeTab === 'node'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              ⚡ {labels.nodeTab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('python')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                activeTab === 'python'
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              🐍 {labels.pythonTab}
            </button>
          </div>

          {activeTab === 'python' && (
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
                pyStatus === 'ready'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : pyStatus === 'loading'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : pyStatus === 'error'
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : 'border-[#E2E8F0] bg-white text-slate-600'
              }`}
            >
              {pyStatus === 'loading' && <Loader2 size={10} className="animate-spin" />}
              <span>
                {pyStatus === 'ready'
                  ? labels.pyodideStatusReady
                  : pyStatus === 'loading'
                    ? labels.pyodideStatusLoading
                    : pyStatus === 'error'
                      ? labels.pyodideStatusError
                      : labels.pyodideStatusIdle}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {activeError && (
            <button
              type="button"
              onClick={() =>
                onAskAiFix({
                  runtime: activeTab,
                  source: activeError.source,
                  errorText: activeError.errorText,
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs transition hover:brightness-105"
            >
              <Sparkles size={11} />
              <span>{labels.askAiFixBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'python') {
                setPyLines([]);
                setPyLastError(null);
              } else {
                setNodeLines([]);
                setNodeLastError(null);
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#0F172A]"
          >
            <Trash2 size={11} />
            <span className="hidden sm:inline">{labels.clearBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? labels.collapseLabel : labels.expandLabel}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#0F172A]"
          >
            {expanded ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
          </button>

          <button
            type="button"
            onClick={onClose}
            title={labels.closeLabel}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-600"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      {/* Console Body (strictly LTR monospace for crisp stdout/stderr alignment) */}
      {activeTab === 'node' ? (
        <div dir="ltr" className="flex min-h-0 flex-1 flex-col bg-[#0B1120] text-slate-100">
          {/* Quick Shell Chips */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 bg-[#0F172A] px-3 py-1.5">
            {SHELL_QUICK_CMDS.map((qCmd) => (
              <button
                key={qCmd}
                type="button"
                onClick={() => void runShellCommand(qCmd)}
                className="rounded-md border border-slate-700/80 bg-slate-900 px-2 py-0.5 font-mono text-[10.5px] font-medium text-sky-300 transition hover:border-sky-400/60 hover:bg-slate-800"
              >
                $ {qCmd}
              </button>
            ))}
          </div>

          {/* Scrolling Output */}
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2 font-mono text-[11.5px] leading-relaxed">
            {nodeLines.map((line) => (
              <pre
                key={line.id}
                className={`whitespace-pre-wrap break-words ${
                  line.kind === 'cmd'
                    ? 'font-bold text-sky-400'
                    : line.kind === 'stderr'
                      ? 'text-rose-400'
                      : line.kind === 'success'
                        ? 'text-emerald-400'
                        : line.kind === 'info'
                          ? 'text-slate-400'
                          : 'text-slate-100'
                }`}
              >
                {line.text}
              </pre>
            ))}
            <div ref={nodeLogEndRef} />
          </div>

          {/* Prompt Bar */}
          <form
            onSubmit={handleShellSubmit}
            className="flex shrink-0 items-center gap-2 border-t border-slate-800 bg-[#0F172A] px-3 py-1.5"
          >
            <span className="shrink-0 font-mono text-[11.5px] font-bold text-emerald-400">
              endlock@studio:~/project$
            </span>
            <input
              type="text"
              value={shellInput}
              onChange={(e) => setShellInput(e.target.value)}
              onKeyDown={handleShellKeyDown}
              placeholder={labels.shellHint}
              className="min-w-0 flex-1 bg-transparent font-mono text-[11.5px] text-white outline-none placeholder:text-slate-500"
            />
            {shellRunning && <Loader2 size={13} className="animate-spin text-sky-400" />}
          </form>
        </div>
      ) : (
        <div
          dir="ltr"
          className="grid min-h-0 flex-1 grid-cols-1 bg-[#0B1120] text-slate-100 md:grid-cols-2"
        >
          {/* Python Script Editor */}
          <div className="flex min-h-0 flex-col border-b border-slate-800 md:border-b-0 md:border-e">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0F172A] px-3 py-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {PYTHON_STARTERS.map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => setPyCode(st.code)}
                    className="rounded-md border border-slate-700/80 bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-medium text-violet-300 hover:border-violet-400/60"
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={pyRunning}
                onClick={() => void handleRunPython()}
                className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:brightness-105 disabled:opacity-60"
              >
                {pyRunning ? <Loader2 size={11} className="animate-spin" /> : <Play size={11} />}
                <span>{pyRunning ? labels.runningLabel : labels.runPythonBtn}</span>
              </button>
            </div>
            <textarea
              spellCheck={false}
              value={pyCode}
              onChange={(e) => setPyCode(e.target.value)}
              className="min-h-0 flex-1 resize-none bg-[#0B1120] p-3 font-mono text-[11.5px] leading-relaxed text-slate-100 outline-none"
            />
          </div>

          {/* Python Live Output */}
          <div className="min-h-0 overflow-y-auto bg-[#070B14] p-3 font-mono text-[11.5px] leading-relaxed">
            {pyLines.length === 0 ? (
              <div className="text-slate-500">
                # Click &quot;{labels.runPythonBtn}&quot; to execute Python 3.12 via Pyodide WASM...
              </div>
            ) : (
              pyLines.map((line) => (
                <pre
                  key={line.id}
                  className={`whitespace-pre-wrap break-words ${
                    line.kind === 'cmd'
                      ? 'font-bold text-sky-400'
                      : line.kind === 'stderr'
                        ? 'text-rose-400'
                        : line.kind === 'success'
                          ? 'text-emerald-400'
                          : 'text-slate-100'
                  }`}
                >
                  {line.text}
                </pre>
              ))
            )}
            <div ref={pyLogEndRef} />
          </div>
        </div>
      )}
    </section>
  );
};
