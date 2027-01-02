import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Database,
  FileJson2,
  GitCommitHorizontal,
  Lock,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  executeSimulatedApiRequest,
  runFiveEnterpriseReliabilityEngines,
  type ApiEndpointContract,
  type EnterpriseReliabilityReport,
  type RbacRole,
  type SimulatedApiResponse,
} from '@/services/fiveEnterpriseReliabilityEngines';

interface ApiPlaygroundModalProps {
  open: boolean;
  projectId: string;
  prompt: string;
  report: EnterpriseReliabilityReport | null;
  onReportGenerated?: (report: EnterpriseReliabilityReport) => void;
  onClose: () => void;
}

type ModalTab = 'tester' | 'openapi' | 'sdk' | 'proofs';

const ROLES: RbacRole[] = ['Guest', 'Staff', 'Manager', 'Admin'];

export const ApiPlaygroundModal: React.FC<ApiPlaygroundModalProps> = ({
  open,
  projectId,
  prompt,
  report,
  onReportGenerated,
  onClose,
}) => {
  const [tab, setTab] = useState<ModalTab>('tester');
  const [selectedEndpointId, setSelectedEndpointId] = useState<string>('');
  const [role, setRole] = useState<RbacRole>('Admin');
  const [idempotencyKey, setIdempotencyKey] = useState<string>('idem-demo-001');
  const [bodyDraft, setBodyDraft] = useState<string>('{}');
  const [response, setResponse] = useState<SimulatedApiResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [running, setRunning] = useState<boolean>(false);

  // Run verification on-demand when opened before the first full build completes
  useEffect(() => {
    if (!open || report || running) return;
    let cancelled = false;
    setRunning(true);
    void runFiveEnterpriseReliabilityEngines({
      projectId: projectId || 'endlock-app',
      prompt: prompt || 'bookings ledger inventory users',
      tables: [],
      schemaSql: '',
      endpoints: [],
    })
      .then((generated) => {
        if (!cancelled) onReportGenerated?.(generated);
      })
      .finally(() => {
        if (!cancelled) setRunning(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, report, running, projectId, prompt, onReportGenerated]);

  const endpoints = useMemo<ApiEndpointContract[]>(
    () => report?.step5OpenApi.endpoints ?? [],
    [report]
  );

  const activeEndpoint = useMemo<ApiEndpointContract | null>(() => {
    if (endpoints.length === 0) return null;
    return endpoints.find((e) => e.id === selectedEndpointId) || endpoints[0];
  }, [endpoints, selectedEndpointId]);

  useEffect(() => {
    if (activeEndpoint && activeEndpoint.id !== selectedEndpointId) {
      setSelectedEndpointId(activeEndpoint.id);
      setBodyDraft(JSON.stringify(activeEndpoint.sampleBody ?? {}, null, 2));
      setResponse(null);
    }
  }, [activeEndpoint, selectedEndpointId]);

  if (!open) return null;

  const copyText = (key: string, value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    }
  };

  const handleSelectEndpoint = (ep: ApiEndpointContract) => {
    setSelectedEndpointId(ep.id);
    setBodyDraft(JSON.stringify(ep.sampleBody ?? {}, null, 2));
    setResponse(null);
  };

  const handleSend = () => {
    if (!activeEndpoint) return;
    let parsed: Record<string, unknown> | undefined;
    if (activeEndpoint.method === 'POST' || activeEndpoint.method === 'PATCH') {
      try {
        parsed = JSON.parse(bodyDraft || '{}') as Record<string, unknown>;
      } catch {
        setResponse({
          status: 400,
          statusText: 'Bad Request',
          latencyMs: 1,
          role,
          rbacDecision: 'ALLOWED',
          headers: { 'content-type': 'application/json' },
          body: { error: 'INVALID_JSON', message: 'Request body must be valid JSON.' },
        });
        return;
      }
    }
    const res = executeSimulatedApiRequest(activeEndpoint, role, idempotencyKey, parsed);
    setResponse(res);
  };

  const methodTone = (method: string) => {
    if (method === 'GET') return 'bg-blue-50 text-[#2563EB] border-blue-200';
    if (method === 'POST') return 'bg-purple-50 text-[#7C3AED] border-purple-200';
    if (method === 'DELETE') return 'bg-rose-50 text-rose-700 border-rose-200';
    return 'bg-slate-100 text-slate-800 border-slate-300';
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-sm sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-900/20 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-900/10 bg-slate-50/70 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-purple-200 bg-purple-50 text-[#7C3AED]">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h2 className="text-sm font-black tracking-tight text-slate-900 sm:text-base">
                API Playground &amp; Verified Contracts
              </h2>
              <p className="text-xs font-medium text-slate-600">
                OpenAPI 3.1.0 · Petri-Net Proof · 10k-Row Indexes · Zero-Trust RLS · Idempotent OPFS Log
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close API Playground"
            className="rounded-lg border border-slate-900/15 bg-white p-1.5 text-slate-700 transition hover:border-slate-900 hover:text-slate-950"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-900/10 bg-white px-5 py-2.5">
          {[
            { id: 'tester' as const, label: 'Interactive Tester', icon: Play },
            { id: 'openapi' as const, label: 'OpenAPI 3.1 JSON', icon: FileJson2 },
            { id: 'sdk' as const, label: 'TypeScript SDK', icon: Code2 },
            { id: 'proofs' as const, label: 'Reliability Proofs', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                    : 'border-slate-900/15 bg-white text-slate-800 hover:border-[#7C3AED] hover:text-[#7C3AED]'
                }`}
              >
                <Icon size={13} />
                <span>{item.label}</span>
              </button>
            );
          })}
          {report && (
            <span className="ml-auto hidden text-[11px] font-bold text-slate-500 sm:inline">
              Verified in {report.totalElapsedMs}ms · {endpoints.length} endpoints
            </span>
          )}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-white p-5">
          {!report ? (
            <div className="flex h-60 flex-col items-center justify-center gap-2 text-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#7C3AED] border-t-transparent" />
              <p className="text-sm font-bold text-slate-800">Running 5-step reliability verification…</p>
            </div>
          ) : tab === 'tester' ? (
            <div className="grid gap-4 lg:grid-cols-[270px_1fr]">
              {/* Endpoint List */}
              <div className="max-h-[55vh] space-y-1.5 overflow-y-auto pr-1">
                {endpoints.map((ep) => {
                  const selected = activeEndpoint?.id === ep.id;
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => handleSelectEndpoint(ep)}
                      className={`w-full rounded-xl border p-2.5 text-left transition ${
                        selected
                          ? 'border-[#7C3AED] bg-purple-50/70'
                          : 'border-slate-900/12 bg-white hover:border-[#7C3AED]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-black ${methodTone(
                            ep.method
                          )}`}
                        >
                          {ep.method}
                        </span>
                        <span className="truncate font-mono text-[11px] font-bold text-slate-900">
                          {ep.path}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-600">{ep.summary}</p>
                    </button>
                  );
                })}
              </div>

              {/* Request / Response Panel */}
              {activeEndpoint && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-900/15 bg-slate-50/60 p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-black ${methodTone(
                          activeEndpoint.method
                        )}`}
                      >
                        {activeEndpoint.method}
                      </span>
                      <code className="font-mono text-xs font-bold text-slate-900 sm:text-sm">
                        {activeEndpoint.path}
                      </code>
                      <button
                        type="button"
                        onClick={handleSend}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#6D28D9]"
                      >
                        <Play size={12} />
                        Send Request
                      </button>
                    </div>

                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-[11px] font-bold text-slate-700">Simulate Role (RLS Check)</span>
                        <select
                          value={role}
                          onChange={(e) => setRole(e.target.value as RbacRole)}
                          className="mt-1 w-full rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="text-[11px] font-bold text-slate-700">
                          Idempotency-Key {activeEndpoint.requiresIdempotencyKey ? '(click Send twice to test replay)' : '(optional)'}
                        </span>
                        <input
                          type="text"
                          value={idempotencyKey}
                          onChange={(e) => setIdempotencyKey(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </label>
                    </div>

                    {(activeEndpoint.method === 'POST' || activeEndpoint.method === 'PATCH') && (
                      <label className="mt-2.5 block">
                        <span className="text-[11px] font-bold text-slate-700">JSON Body</span>
                        <textarea
                          rows={4}
                          value={bodyDraft}
                          onChange={(e) => setBodyDraft(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-900/15 bg-white p-2.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </label>
                    )}
                  </div>

                  {/* Response */}
                  <div className="rounded-xl border border-slate-900/15 bg-white p-3.5">
                    <div className="flex flex-wrap items-center gap-2 border-b border-slate-900/10 pb-2">
                      <span className="text-xs font-black text-slate-900">Response</span>
                      {response ? (
                        <>
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-black ${
                              response.status < 300
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                            }`}
                          >
                            {response.status} {response.statusText}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {response.latencyMs}ms · RLS: {response.rbacDecision}
                          </span>
                          {response.idempotencyStatus && (
                            <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                              {response.idempotencyStatus}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          Click &ldquo;Send Request&rdquo; to test RBAC permissions and idempotent replay.
                        </span>
                      )}
                    </div>
                    <pre className="mt-2.5 max-h-56 overflow-auto rounded-lg border border-slate-900/10 bg-slate-950 p-3 font-mono text-xs text-slate-100">
                      {response ? JSON.stringify(response.body, null, 2) : '// Awaiting request…'}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          ) : tab === 'openapi' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-700">OpenAPI 3.1.0 Specification</p>
                <button
                  type="button"
                  onClick={() => copyText('openapi', report.step5OpenApi.specJson)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                >
                  {copiedKey === 'openapi' ? <Check size={13} /> : <Copy size={13} />}
                  {copiedKey === 'openapi' ? 'Copied' : 'Copy JSON'}
                </button>
              </div>
              <pre className="max-h-[54vh] overflow-auto rounded-xl border border-slate-900/15 bg-slate-950 p-4 font-mono text-xs text-slate-100">
                {report.step5OpenApi.specJson}
              </pre>
            </div>
          ) : tab === 'sdk' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-700">Typed TypeScript Client SDK</p>
                <button
                  type="button"
                  onClick={() => copyText('sdk', report.step5OpenApi.typescriptSdk)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                >
                  {copiedKey === 'sdk' ? <Check size={13} /> : <Copy size={13} />}
                  {copiedKey === 'sdk' ? 'Copied' : 'Copy SDK'}
                </button>
              </div>
              <pre className="max-h-[54vh] overflow-auto rounded-xl border border-slate-900/15 bg-slate-950 p-4 font-mono text-xs text-slate-100">
                {report.step5OpenApi.typescriptSdk}
              </pre>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {/* Step 1: Petri-Net */}
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                  <ShieldCheck size={15} className="text-[#7C3AED]" />
                  <span>1. Petri-Net Concurrency Proof</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  Simulated <strong>{report.step1PetriNet.totalTransitions.toLocaleString()}</strong> concurrent transitions ·{' '}
                  <strong>{report.step1PetriNet.totalDeadlocks}</strong> deadlocks ·{' '}
                  <strong>{report.step1PetriNet.totalDoubleSpends}</strong> double-spends.
                </p>
                <pre className="mt-2.5 overflow-x-auto rounded-lg border border-slate-900/10 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-800">
                  {report.step1PetriNet.tlaSpecSnippet}
                </pre>
              </div>

              {/* Step 2: Query Optimizer */}
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                  <Database size={15} className="text-[#2563EB]" />
                  <span>2. Query Optimizer ({report.step2QueryOptimizer.syntheticRowsSeeded.toLocaleString()} rows)</span>
                </div>
                <div className="mt-2 space-y-1.5">
                  {report.step2QueryOptimizer.findings.slice(0, 4).map((f) => (
                    <div
                      key={f.table}
                      className="rounded-lg border border-slate-900/10 bg-slate-50 px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-900">
                        <span>{f.table}</span>
                        <span className="text-[#2563EB]">
                          {f.beforeMs}ms → {f.afterMs}ms ({f.speedupX}x)
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-slate-600">
                        {f.injectedIndexSql}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 3: RBAC / RLS */}
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                  <Lock size={15} className="text-[#7C3AED]" />
                  <span>3. Zero-Trust RBAC &amp; RLS Policies</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  <strong>{report.step3RbacRls.assertionsRun}</strong> penetration checks run ·{' '}
                  <strong>{report.step3RbacRls.gapsLockedWithRls}</strong> gaps locked with PostgreSQL RLS.
                </p>
                <pre className="mt-2.5 max-h-40 overflow-auto rounded-lg border border-slate-900/10 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-800">
                  {report.step3RbacRls.rlsPolicySql}
                </pre>
              </div>

              {/* Step 4: Event Sourcing */}
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                  <GitCommitHorizontal size={15} className="text-[#2563EB]" />
                  <span>4. Idempotent OPFS Audit Log</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  <strong>{report.step4EventSourcing.duplicateMutationsPrevented}/{report.step4EventSourcing.duplicateRetriesSimulated}</strong> duplicate retries blocked · Checkpoint{' '}
                  <code className="font-mono font-bold text-slate-900">
                    {report.step4EventSourcing.rollbackCheckpointHash}
                  </code>
                </p>
                <div className="mt-2 space-y-1.5">
                  {report.step4EventSourcing.entries.map((entry) => (
                    <div
                      key={entry.eventId}
                      className="flex items-center justify-between rounded-lg border border-slate-900/10 bg-slate-50 px-2.5 py-1.5 font-mono text-[10px] text-slate-800"
                    >
                      <span className="truncate">
                        #{entry.seq} {entry.action} ({entry.workflow})
                      </span>
                      <span className="ml-2 shrink-0 text-emerald-700">#{entry.entryHash}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
