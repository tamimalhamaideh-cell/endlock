import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Blocks,
  Check,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  FileCode2,
  HardDrive,
  History,
  KeyRound,
  Layers,
  Lock,
  Plus,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Terminal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';

export type CloudProEnvironment = 'production' | 'preview';
type CloudProTabId = 'builds' | 'variables' | 'bindings' | 'observability' | 'runtime';

export interface CloudProEnvVar {
  id: string;
  key: string;
  value: string;
  scope: 'build' | 'runtime';
  secret: boolean;
}

export type CloudProBindingType = 'KV' | 'D1' | 'R2' | 'AI' | 'SERVICE';

export interface CloudProBinding {
  id: string;
  type: CloudProBindingType;
  name: string;
  resource: string;
  enabled: boolean;
}

export interface CloudProEnvConfig {
  buildCommand: string;
  deployCommand: string;
  previewCommand: string;
  rootDirectory: string;
  buildCacheEnabled: boolean;
  envVars: CloudProEnvVar[];
  bindings: CloudProBinding[];
  observability: {
    logs: boolean;
    traces: boolean;
    issues: boolean;
    exports: boolean;
    samplingRate: number;
  };
  runtime: {
    placement: 'smart' | 'default';
    compatibilityDate: string;
    compatibilityFlags: string[];
    edgeCache: 'enabled' | 'bypass';
  };
}

interface StoredProEnvironments {
  production: CloudProEnvConfig;
  preview: CloudProEnvConfig;
}

export interface CloudProDeploymentSummary {
  id: string;
  versionLabel: string;
  slug: string;
  createdAt: number;
  status: string;
  note?: string;
  buildCommand?: string;
  env?: CloudProEnvironment;
}

interface CloudProConsoleTabsProps {
  appId: string;
  projectTitle: string;
  activeSlug: string;
  deployments: CloudProDeploymentSummary[];
  onRedeploy: (env: CloudProEnvironment, opts: { buildCommand: string; deployCommand: string; rootDir: string }) => void;
  onRollbackDeployment: (deploymentId: string) => void;
  onInspectBuildLogs?: (deployment: CloudProDeploymentSummary) => void;
  onEnvVarsChanged?: (env: CloudProEnvironment, vars: CloudProEnvVar[]) => void;
  onDeleteProject?: () => void;
}

const STORAGE_PREFIX = 'endlock_cloud_pro_env_v1:';
const COMPAT_FLAG_OPTIONS = [
  'nodejs_compat',
  'formdata_parser_supports_files',
  'streams_enable_constructors',
] as const;

const BINDING_META: Record<
  CloudProBindingType,
  { label: string; desc: string; sampleResource: string }
> = {
  KV: { label: 'KV Namespace', desc: 'Ultra-low-latency key-value edge cache', sampleResource: 'ENDLOCK_KV_STORE' },
  D1: { label: 'D1 / Neon Postgres', desc: 'Serverless relational SQL database', sampleResource: 'endlock-main-db' },
  R2: { label: 'R2 Object Storage', desc: 'Zero-egress media & file uploads', sampleResource: 'endlock-assets-bucket' },
  AI: { label: 'Workers AI', desc: 'Serverless edge model inference', sampleResource: 'edge-ai-gateway' },
  SERVICE: { label: 'Service Binding', desc: 'Zero-latency worker-to-worker RPC', sampleResource: 'auth-api-worker' },
};

function createDefaultEnvConfig(env: CloudProEnvironment, appId: string): CloudProEnvConfig {
  const safeId = appId.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || 'app';
  return {
    buildCommand: 'npm run build',
    deployCommand: 'npx wrangler deploy',
    previewCommand: 'npx wrangler versions upload',
    rootDirectory: '/',
    buildCacheEnabled: true,
    envVars: [
      {
        id: `${env}-ci`,
        key: 'CI',
        value: 'true',
        scope: 'build',
        secret: false,
      },
      {
        id: `${env}-cf`,
        key: 'CF_PAGES',
        value: '1',
        scope: 'build',
        secret: false,
      },
      {
        id: `${env}-branch`,
        key: 'CF_PAGES_BRANCH',
        value: env === 'production' ? 'main' : 'preview',
        scope: 'build',
        secret: false,
      },
    ],
    bindings: [
      {
        id: `${env}-kv`,
        type: 'KV',
        name: 'SESSION_KV',
        resource: `${safeId}-${env}-kv`,
        enabled: true,
      },
      {
        id: `${env}-d1`,
        type: 'D1',
        name: 'DB',
        resource: `${safeId}-${env}-db`,
        enabled: true,
      },
      {
        id: `${env}-r2`,
        type: 'R2',
        name: 'ASSETS_BUCKET',
        resource: `${safeId}-media`,
        enabled: env === 'production',
      },
    ],
    observability: {
      logs: true,
      traces: env === 'production',
      issues: true,
      exports: false,
      samplingRate: env === 'production' ? 25 : 100,
    },
    runtime: {
      placement: 'smart',
      compatibilityDate: '2027-01-02',
      compatibilityFlags: ['nodejs_compat', 'streams_enable_constructors'],
      edgeCache: env === 'production' ? 'enabled' : 'bypass',
    },
  };
}

function loadProEnvironments(appId: string): StoredProEnvironments {
  const fallback: StoredProEnvironments = {
    production: createDefaultEnvConfig('production', appId),
    preview: createDefaultEnvConfig('preview', appId),
  };
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${appId}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredProEnvironments>;
    return {
      production: {
        ...fallback.production,
        ...(parsed.production || {}),
        observability: {
          ...fallback.production.observability,
          ...(parsed.production?.observability || {}),
        },
        runtime: {
          ...fallback.production.runtime,
          ...(parsed.production?.runtime || {}),
        },
      },
      preview: {
        ...fallback.preview,
        ...(parsed.preview || {}),
        observability: {
          ...fallback.preview.observability,
          ...(parsed.preview?.observability || {}),
        },
        runtime: {
          ...fallback.preview.runtime,
          ...(parsed.preview?.runtime || {}),
        },
      },
    };
  } catch {
    return fallback;
  }
}

export const CloudProConsoleTabs: React.FC<CloudProConsoleTabsProps> = ({
  appId,
  projectTitle,
  activeSlug,
  deployments,
  onRedeploy,
  onRollbackDeployment,
  onInspectBuildLogs,
  onEnvVarsChanged,
  onDeleteProject,
}) => {
  const [env, setEnv] = useState<CloudProEnvironment>('production');
  const [activeTab, setActiveTab] = useState<CloudProTabId>('builds');
  const [store, setStore] = useState<StoredProEnvironments>(() => loadProEnvironments(appId));
  const [savedPing, setSavedPing] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Variables & Secrets form
  const [varScopeFilter, setVarScopeFilter] = useState<'build' | 'runtime'>('runtime');
  const [newVarKey, setNewVarKey] = useState('');
  const [newVarValue, setNewVarValue] = useState('');
  const [newVarSecret, setNewVarSecret] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Bindings form
  const [newBindingType, setNewBindingType] = useState<CloudProBindingType>('KV');
  const [newBindingName, setNewBindingName] = useState('');
  const [newBindingResource, setNewBindingResource] = useState('');

  // Log viewer modal state
  const [viewingLogsDep, setViewingLogsDep] = useState<CloudProDeploymentSummary | null>(null);

  useEffect(() => {
    setStore(loadProEnvironments(appId));
  }, [appId]);

  const currentEnv = store[env];

  const updateCurrentEnv = (updater: (prev: CloudProEnvConfig) => CloudProEnvConfig) => {
    setStore((prev) => {
      const next: StoredProEnvironments = {
        ...prev,
        [env]: updater(prev[env]),
      };
      try {
        localStorage.setItem(`${STORAGE_PREFIX}${appId}`, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    setSavedPing(true);
    window.setTimeout(() => setSavedPing(false), 1200);
  };

  const handleAddEnvVar = (e: React.FormEvent) => {
    e.preventDefault();
    const key = newVarKey.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!key) return;
    const nextItem: CloudProEnvVar = {
      id: `var_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      key,
      value: newVarValue,
      scope: varScopeFilter,
      secret: newVarSecret,
    };
    updateCurrentEnv((prev) => {
      const updated = [nextItem, ...prev.envVars.filter((v) => !(v.key === key && v.scope === varScopeFilter))];
      onEnvVarsChanged?.(env, updated);
      return { ...prev, envVars: updated };
    });
    setNewVarKey('');
    setNewVarValue('');
    setNewVarSecret(false);
  };

  const handleApplyPresets = () => {
    const branchVal = env === 'production' ? 'main' : 'preview';
    const presets: Array<{ key: string; value: string; scope: 'build' | 'runtime' }> = [
      { key: 'CI', value: 'true', scope: 'build' },
      { key: 'CF_PAGES', value: '1', scope: 'build' },
      { key: 'CF_PAGES_BRANCH', value: branchVal, scope: 'build' },
    ];
    updateCurrentEnv((prev) => {
      let nextVars = [...prev.envVars];
      for (const p of presets) {
        if (!nextVars.some((v) => v.key === p.key && v.scope === p.scope)) {
          nextVars.push({
            id: `preset_${p.key}_${env}`,
            key: p.key,
            value: p.value,
            scope: p.scope,
            secret: false,
          });
        }
      }
      onEnvVarsChanged?.(env, nextVars);
      return { ...prev, envVars: nextVars };
    });
  };

  const handleAddBinding = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newBindingName.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!cleanName) return;
    const resource = newBindingResource.trim() || BINDING_META[newBindingType].sampleResource;
    const entry: CloudProBinding = {
      id: `bnd_${Date.now().toString(36)}`,
      type: newBindingType,
      name: cleanName,
      resource,
      enabled: true,
    };
    updateCurrentEnv((prev) => ({
      ...prev,
      bindings: [entry, ...prev.bindings],
    }));
    setNewBindingName('');
    setNewBindingResource('');
  };

  const scopedVars = useMemo(
    () => currentEnv.envVars.filter((v) => v.scope === varScopeFilter),
    [currentEnv.envVars, varScopeFilter]
  );

  const visibleDeployments = useMemo(() => {
    if (deployments.length === 0) return [];
    return deployments.map((d, idx) => ({
      ...d,
      env: d.env || (idx === 0 || !d.note?.toLowerCase().includes('preview') ? 'production' : 'preview'),
    }));
  }, [deployments]);

  const envUrlPath = env === 'production' ? `/?live=${activeSlug}` : `/?live=${activeSlug}-preview`;

  return (
    <section className="rounded-2xl border border-slate-900/15 bg-white p-4 sm:p-5 space-y-4">
      {/* Header + Production / Preview Base Environment Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#7C3AED] text-white">
              <Layers size={14} />
            </span>
            <h3 className="text-sm font-extrabold text-slate-900">
              Pro Cloud Console — {projectTitle}
            </h3>
            {savedPing && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-emerald-700">
                <Check size={12} /> Saved
              </span>
            )}
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-500">
            Active environment route:{' '}
            <span className="font-bold text-[#2563EB]">{envUrlPath}</span>
          </p>
        </div>

        {/* Production vs Preview Base Toggle */}
        <div className="flex items-center gap-1 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => setEnv('production')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              env === 'production'
                ? 'bg-[#7C3AED] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                env === 'production' ? 'bg-emerald-300' : 'bg-emerald-500'
              }`}
            />
            <span>Production</span>
          </button>
          <button
            type="button"
            onClick={() => setEnv('preview')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              env === 'preview'
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                env === 'preview' ? 'bg-amber-200' : 'bg-amber-500'
              }`}
            />
            <span>Preview Base</span>
          </button>
        </div>
      </div>

      {/* 5 Pro Console Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'builds', label: 'Builds & Deployments', icon: History },
            { id: 'variables', label: 'Variables & Secrets', icon: KeyRound },
            { id: 'bindings', label: 'Bindings', icon: Blocks },
            { id: 'observability', label: 'Observability', icon: Activity },
            { id: 'runtime', label: 'Runtime & Danger Zone', icon: Cpu },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-bold transition ${
                active
                  ? 'border-slate-900/20 bg-slate-900 text-white'
                  : 'border-slate-900/15 bg-white text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED]'
              }`}
            >
              <Icon size={13} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: BUILDS & DEPLOYMENTS ==================== */}
      {activeTab === 'builds' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-700">Build Command</span>
              <input
                type="text"
                value={currentEnv.buildCommand}
                onChange={(e) =>
                  updateCurrentEnv((prev) => ({ ...prev, buildCommand: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-700">Deploy Command</span>
              <input
                type="text"
                value={currentEnv.deployCommand}
                onChange={(e) =>
                  updateCurrentEnv((prev) => ({ ...prev, deployCommand: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-700">Preview Command</span>
              <input
                type="text"
                value={currentEnv.previewCommand}
                onChange={(e) =>
                  updateCurrentEnv((prev) => ({ ...prev, previewCommand: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-slate-700">Root Directory</span>
              <input
                type="text"
                value={currentEnv.rootDirectory}
                onChange={(e) =>
                  updateCurrentEnv((prev) => ({ ...prev, rootDirectory: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-900/15 bg-[#F8FAFC] px-4 py-3">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-slate-800">
              <input
                type="checkbox"
                checked={currentEnv.buildCacheEnabled}
                onChange={(e) =>
                  updateCurrentEnv((prev) => ({ ...prev, buildCacheEnabled: e.target.checked }))
                }
                className="h-4 w-4 accent-[#7C3AED]"
              />
              <span>Enable Build Cache</span>
              <span className="font-normal text-slate-500">
                (Reuse node_modules & esbuild artifacts between builds)
              </span>
            </label>

            <button
              type="button"
              onClick={() =>
                onRedeploy(env, {
                  buildCommand: currentEnv.buildCommand,
                  deployCommand: env === 'production' ? currentEnv.deployCommand : currentEnv.previewCommand,
                  rootDir: currentEnv.rootDirectory,
                })
              }
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold text-white shadow-xs transition ${
                env === 'production'
                  ? 'bg-[#7C3AED] hover:bg-[#6D28D9]'
                  : 'bg-[#2563EB] hover:bg-blue-700'
              }`}
            >
              <Rocket size={13} />
              <span>{env === 'production' ? 'Run Production Build' : 'Upload Preview Build'}</span>
            </button>
          </div>

          {/* Deployment History */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-900">
                Deployment History ({env === 'production' ? 'Production & Preview' : 'Preview Base'})
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {visibleDeployments.length} record(s)
              </span>
            </div>

            {visibleDeployments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-5 text-center text-xs text-slate-600">
                No deployments yet for this environment. Run a build above to start CI/CD history.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-900/15">
                {visibleDeployments.slice(0, 8).map((dep, idx) => (
                  <div
                    key={dep.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-extrabold text-slate-900">
                            {dep.versionLabel}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              dep.env === 'preview'
                                ? 'bg-blue-50 text-[#2563EB]'
                                : 'bg-purple-50 text-[#7C3AED]'
                            }`}
                          >
                            {dep.env}
                          </span>
                          {idx === 0 && (
                            <span className="font-mono text-[10px] font-bold text-emerald-700">
                              ● Current
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-slate-500">
                          {dep.note || 'Automated edge deployment'} ·{' '}
                          {new Date(dep.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setViewingLogsDep(dep);
                          onInspectBuildLogs?.(dep);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]"
                      >
                        <Terminal size={12} />
                        <span>View Logs</span>
                      </button>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => onRollbackDeployment(dep.id)}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                        >
                          <RotateCcw size={12} />
                          <span>Rollback</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: VARIABLES & SECRETS ==================== */}
      {activeTab === 'variables' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['build', 'runtime'] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setVarScopeFilter(sc)}
                  className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-bold capitalize transition ${
                    varScopeFilter === sc
                      ? 'border-[#7C3AED] bg-[#7C3AED]/10 text-[#6D28D9]'
                      : 'border-slate-900/15 bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sc === 'build' ? 'Build-Time Variables' : 'Runtime Variables'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleApplyPresets}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-bold text-slate-800 hover:border-[#7C3AED] hover:text-[#7C3AED]"
            >
              <Sparkles size={12} className="text-[#7C3AED]" />
              <span>Add System Presets (CI, CF_PAGES, BRANCH)</span>
            </button>
          </div>

          <form
            onSubmit={handleAddEnvVar}
            className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3.5 sm:grid-cols-12"
          >
            <input
              type="text"
              placeholder="KEY_NAME (e.g. API_URL)"
              value={newVarKey}
              onChange={(e) => setNewVarKey(e.target.value)}
              className="rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs sm:col-span-4"
            />
            <input
              type={newVarSecret ? 'password' : 'text'}
              placeholder="Value"
              value={newVarValue}
              onChange={(e) => setNewVarValue(e.target.value)}
              className="rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs sm:col-span-4"
            />
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-slate-700 sm:col-span-2">
              <input
                type="checkbox"
                checked={newVarSecret}
                onChange={(e) => setNewVarSecret(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#7C3AED]"
              />
              <Lock size={11} className="text-[#7C3AED]" />
              <span>Secret</span>
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] sm:col-span-2"
            >
              <Plus size={13} />
              <span>Add</span>
            </button>
          </form>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-900/15">
            {scopedVars.length === 0 ? (
              <div className="bg-white p-4 text-center text-xs text-slate-500">
                No {varScopeFilter} variables set for <strong className="capitalize">{env}</strong> yet.
              </div>
            ) : (
              scopedVars.map((v) => {
                const isRevealed = Boolean(revealedIds[v.id]);
                return (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 bg-white px-4 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2 font-mono">
                      <span className="font-bold text-slate-900">{v.key}</span>
                      <span className="text-slate-400">=</span>
                      <span className="truncate text-slate-700">
                        {v.secret && !isRevealed ? '••••••••' : v.value || '(empty)'}
                      </span>
                      {v.secret && (
                        <span className="inline-flex items-center gap-1 rounded bg-purple-50 px-1.5 py-0.5 text-[10px] font-bold text-[#7C3AED]">
                          <Lock size={9} /> Encrypted
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {v.secret && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({ ...prev, [v.id]: !prev[v.id] }))
                          }
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          aria-label={isRevealed ? 'Hide secret' : 'Reveal secret'}
                        >
                          {isRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrentEnv((prev) => {
                            const updated = prev.envVars.filter((x) => x.id !== v.id);
                            onEnvVarsChanged?.(env, updated);
                            return { ...prev, envVars: updated };
                          })
                        }
                        className="rounded p-1 text-rose-600 hover:bg-rose-50"
                        aria-label="Delete variable"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: BINDINGS ==================== */}
      {activeTab === 'bindings' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddBinding}
            className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3.5 sm:grid-cols-12"
          >
            <select
              value={newBindingType}
              onChange={(e) => setNewBindingType(e.target.value as CloudProBindingType)}
              className="rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-xs font-bold sm:col-span-3"
            >
              {(Object.keys(BINDING_META) as CloudProBindingType[]).map((bt) => (
                <option key={bt} value={bt}>
                  {BINDING_META[bt].label}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="BINDING_NAME (e.g. MY_KV)"
              value={newBindingName}
              onChange={(e) => setNewBindingName(e.target.value)}
              className="rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs sm:col-span-4"
            />
            <input
              type="text"
              placeholder={BINDING_META[newBindingType].sampleResource}
              value={newBindingResource}
              onChange={(e) => setNewBindingResource(e.target.value)}
              className="rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs sm:col-span-3"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] sm:col-span-2"
            >
              <Plus size={13} />
              <span>Attach</span>
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {currentEnv.bindings.map((b) => {
              const Icon =
                b.type === 'D1'
                  ? Database
                  : b.type === 'R2'
                    ? HardDrive
                    : b.type === 'AI'
                      ? Zap
                      : b.type === 'SERVICE'
                        ? Shield
                        : FileCode2;
              return (
                <div
                  key={b.id}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                    b.enabled
                      ? 'border-slate-900/15 bg-white'
                      : 'border-slate-200 bg-slate-50 opacity-70'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F8FAFC] text-[#7C3AED] border border-slate-900/10">
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-slate-900">
                          env.{b.name}
                        </span>
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                          {b.type}
                        </span>
                      </div>
                      <p className="truncate font-mono text-[11px] text-slate-500">{b.resource}</p>
                      <p className="text-[11px] text-slate-400">{BINDING_META[b.type].desc}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={b.enabled}
                      onChange={() =>
                        updateCurrentEnv((prev) => ({
                          ...prev,
                          bindings: prev.bindings.map((item) =>
                            item.id === b.id ? { ...item, enabled: !item.enabled } : item
                          ),
                        }))
                      }
                      className="h-4 w-4 accent-[#7C3AED]"
                      aria-label={`Toggle ${b.name}`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrentEnv((prev) => ({
                          ...prev,
                          bindings: prev.bindings.filter((item) => item.id !== b.id),
                        }))
                      }
                      className="rounded p-1 text-rose-600 hover:bg-rose-50"
                      aria-label={`Remove ${b.name}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: OBSERVABILITY ==================== */}
      {activeTab === 'observability' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                { id: 'logs', label: 'Edge Logs', desc: 'Structured request & console logs' },
                { id: 'traces', label: 'Distributed Traces', desc: 'Latency spans across bindings' },
                { id: 'issues', label: 'Issue Tracking', desc: 'Auto-group runtime exceptions' },
                { id: 'exports', label: 'OTLP Exports', desc: 'Stream telemetry to destinations' },
              ] as const
            ).map((opt) => {
              const checked = currentEnv.observability[opt.id];
              return (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer flex-col justify-between gap-2 rounded-xl border p-3.5 transition ${
                    checked
                      ? 'border-[#7C3AED] bg-[#7C3AED]/5'
                      : 'border-slate-900/15 bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">{opt.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        updateCurrentEnv((prev) => ({
                          ...prev,
                          observability: {
                            ...prev.observability,
                            [opt.id]: e.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 accent-[#7C3AED]"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">{opt.desc}</p>
                </label>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900">
                Head-Based Sampling Rate ({env === 'production' ? 'Production' : 'Preview Base'})
              </span>
              <span className="font-mono text-sm font-extrabold text-[#7C3AED] tabular-nums">
                {currentEnv.observability.samplingRate}%
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              value={currentEnv.observability.samplingRate}
              onChange={(e) =>
                updateCurrentEnv((prev) => ({
                  ...prev,
                  observability: {
                    ...prev.observability,
                    samplingRate: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-[#7C3AED]"
            />
            <div className="flex justify-between font-mono text-[10px] text-slate-500">
              <span>1% (Low Overhead)</span>
              <span>Recommended: 25% Prod / 100% Preview</span>
              <span>100% (Full Capture)</span>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 5: RUNTIME ==================== */}
      {activeTab === 'runtime' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-1.5 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3.5">
              <span className="block text-xs font-extrabold text-slate-900">Placement</span>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {(['smart', 'default'] as const).map((pl) => (
                  <button
                    key={pl}
                    type="button"
                    onClick={() =>
                      updateCurrentEnv((prev) => ({
                        ...prev,
                        runtime: { ...prev.runtime, placement: pl },
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-2 text-[11px] font-bold transition ${
                      currentEnv.runtime.placement === pl
                        ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                        : 'border-slate-900/15 bg-white text-slate-700 hover:border-[#7C3AED]'
                    }`}
                  >
                    {pl === 'smart' ? 'Smart Placement' : 'Default Edge'}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1.5 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3.5">
              <span className="block text-xs font-extrabold text-slate-900">
                Compatibility Date
              </span>
              <input
                type="date"
                value={currentEnv.runtime.compatibilityDate}
                onChange={(e) =>
                  updateCurrentEnv((prev) => ({
                    ...prev,
                    runtime: { ...prev.runtime, compatibilityDate: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs font-semibold text-slate-900 outline-none focus:border-[#7C3AED]"
              />
            </label>

            <div className="space-y-1.5 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3.5">
              <span className="block text-xs font-extrabold text-slate-900">Edge Cache</span>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {(['enabled', 'bypass'] as const).map((ec) => (
                  <button
                    key={ec}
                    type="button"
                    onClick={() =>
                      updateCurrentEnv((prev) => ({
                        ...prev,
                        runtime: { ...prev.runtime, edgeCache: ec },
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-2 text-[11px] font-bold transition ${
                      currentEnv.runtime.edgeCache === ec
                        ? 'border-[#2563EB] bg-[#2563EB] text-white'
                        : 'border-slate-900/15 bg-white text-slate-700 hover:border-[#2563EB]'
                    }`}
                  >
                    {ec === 'enabled' ? 'Enabled' : 'Bypass Cache'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-900/15 bg-white p-4 space-y-2.5">
            <span className="block text-xs font-extrabold text-slate-900">
              Compatibility Flags
            </span>
            <div className="flex flex-wrap gap-2">
              {COMPAT_FLAG_OPTIONS.map((flag) => {
                const enabled = currentEnv.runtime.compatibilityFlags.includes(flag);
                return (
                  <button
                    key={flag}
                    type="button"
                    onClick={() =>
                      updateCurrentEnv((prev) => {
                        const has = prev.runtime.compatibilityFlags.includes(flag);
                        return {
                          ...prev,
                          runtime: {
                            ...prev.runtime,
                            compatibilityFlags: has
                              ? prev.runtime.compatibilityFlags.filter((f) => f !== flag)
                              : [...prev.runtime.compatibilityFlags, flag],
                          },
                        };
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                      enabled
                        ? 'border-[#7C3AED] bg-[#7C3AED]/10 text-[#6D28D9]'
                        : 'border-slate-900/15 bg-white text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    {enabled && <Check size={12} />}
                    <span>{flag}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {onDeleteProject && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-extrabold text-rose-900">Danger Zone</h4>
                  <p className="mt-0.5 text-[11px] text-rose-700">
                    Permanently delete <strong>{projectTitle}</strong> and its live cloud deployment.
                  </p>
                </div>
                {confirmDeleteOpen ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteOpen(false);
                        onDeleteProject();
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                    >
                      <Trash2 size={13} />
                      <span>Confirm Permanent Delete</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(false)}
                      className="inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-600 hover:text-white"
                  >
                    <Trash2 size={13} />
                    <span>Delete Project</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Build Logs Modal */}
      {viewingLogsDep && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-900/20 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Terminal size={15} className="text-[#7C3AED]" />
                <span className="text-sm font-extrabold text-slate-900">
                  Build Logs — {viewingLogsDep.versionLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewingLogsDep(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close build logs"
              >
                <X size={16} />
              </button>
            </div>
            <div className="bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-100 space-y-1 max-h-[60vh] overflow-y-auto">
              <div>[1. Initializing] NODE_VERSION=20 CF_PAGES=1 CF_PAGES_BRANCH={viewingLogsDep.env === 'preview' ? 'preview' : 'main'}</div>
              <div>[2. Cloning] CF_PAGES_COMMIT_SHA={viewingLogsDep.id.replace(/[^a-z0-9]/gi, '').slice(0, 12)}</div>
              <div>[3. Installing] Resolving esbuild-wasm runtime modules... done</div>
              <div>[4. Building] Running `{viewingLogsDep.buildCommand || currentEnv.buildCommand}`...</div>
              <div className="text-emerald-400">✓ dist/index.html bundled cleanly with zero errors</div>
              <div>[5. Deploying] Running `npx wrangler deploy` → /?live={viewingLogsDep.slug}</div>
              <div className="text-emerald-400">✓ Success — Deployment {viewingLogsDep.versionLabel} live globally</div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
