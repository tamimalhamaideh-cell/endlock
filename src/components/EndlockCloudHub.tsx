import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  Cloud,
  Copy,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Hash,
  HardDrive,
  Loader2,
  Network,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { getScriptLayoutStyle, type StudioLangCode } from '@/services/i18nEngine';
import {
  CLOUD_COLLECTIONS,
  CLOUD_MAX_RECORDS_PER_APP,
  CRON_JOB_CATALOG,
  EDGE_ENDPOINT_SAMPLES,
  buildLiveAppUrl,
  buildQrMatrix,
  callCloudFunction,
  clearAppDbCollection,
  exportAppDbCsv,
  fetchAppDbRecords,
  fetchCronSchedules,
  getCloudLocaleLabels,
  insertAppDbRecord,
  listPublishedCloudApps,
  publishAppToCloud,
  removeAppDbRecord,
  sanitizeCloudSlug,
  unpublishCloudApp,
  updateCronSchedule,
  type CloudCollectionName,
  type CloudCronJobId,
  type CloudCronScheduleMap,
  type CloudDbRecord,
  type CloudDbStats,
  type CloudEdgeEndpointId,
  type CloudPublishedApp,
} from '@/services/endlockCloudEngine';
import {
  ON_DEMAND_COMPUTE_CATALOG,
  getComputeStatusSnapshot,
  loadOnDemandComputeModule,
  subscribeComputeStatus,
  type ComputeCacheEntryState,
  type ComputeCapabilityId,
} from '@/services/onDemandComputeLoader';
import {
  clearVirtualCloudSsdCache,
  getVirtualCloud20TBTelemetry,
  inspectVirtualCloudStorageQuota,
  loadLocalBrowserAI,
  queryFederatedOpenData,
  subscribeVirtualCloud20TB,
  type VirtualCloud20TBTelemetry,
  type VirtualCloudStorageEstimate,
} from '@/services/virtualCloud20TB';

export interface EndlockCloudHubProps {
  open: boolean;
  onClose: () => void;
  lang: StudioLangCode;
  accountId: string | null;
  activeAppId: string;
  activeAppTitle: string;
  activeAppDescription: string;
  activeCompiledHtml: string;
}

export const EndlockCloudHub: React.FC<EndlockCloudHubProps> = ({
  open,
  onClose,
  lang,
  accountId,
  activeAppId,
  activeAppTitle,
  activeAppDescription,
  activeCompiledHtml,
}) => {
  const labels = useMemo(() => getCloudLocaleLabels(lang), [lang]);
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);
  const ownerId = accountId || 'guest';

  const [slugInput, setSlugInput] = useState<string>(() =>
    sanitizeCloudSlug(activeAppTitle || activeAppId || 'nova-store')
  );
  const [apps, setApps] = useState<CloudPublishedApp[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [loadingApps, setLoadingApps] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [qrTargetSlug, setQrTargetSlug] = useState<string | null>(null);

  const [hubTab, setHubTab] = useState<'hosting' | 'edge'>('hosting');

  // Edge Functions & Cron state
  const [selectedEndpoint, setSelectedEndpoint] = useState<CloudEdgeEndpointId>('validateOrderPricing');
  const [edgePayloadJson, setEdgePayloadJson] = useState<string>(() =>
    JSON.stringify(EDGE_ENDPOINT_SAMPLES.validateOrderPricing.samplePayload, null, 2)
  );
  const [runningEdgeFn, setRunningEdgeFn] = useState(false);
  const [edgeFnOutput, setEdgeFnOutput] = useState<Record<string, unknown> | null>(null);
  const [edgeFnError, setEdgeFnError] = useState<string | null>(null);
  const [cronSchedules, setCronSchedules] = useState<CloudCronScheduleMap>({
    'hourly-expired-bookings': { enabled: false, lastRunAt: null, lastSummary: 'Never run' },
    'daily-revenue-summary': { enabled: true, lastRunAt: null, lastSummary: 'Never run' },
    'low-stock-alert': { enabled: true, lastRunAt: null, lastSummary: 'Never run' },
  });
  const [runningCronJobId, setRunningCronJobId] = useState<CloudCronJobId | null>(null);
  const [computeStatus, setComputeStatus] = useState<Record<ComputeCapabilityId, ComputeCacheEntryState>>(
    () => getComputeStatusSnapshot()
  );
  const [vcQuota, setVcQuota] = useState<VirtualCloudStorageEstimate | null>(null);
  const [vcTelemetry, setVcTelemetry] = useState<VirtualCloud20TBTelemetry>(() =>
    getVirtualCloud20TBTelemetry()
  );
  const [testingFederated, setTestingFederated] = useState(false);

  // Live DB Inspector state
  const [activeCollection, setActiveCollection] = useState<CloudCollectionName | 'all'>('all');
  const [dbSearch, setDbSearch] = useState('');
  const [dbRows, setDbRows] = useState<CloudDbRecord[]>([]);
  const [dbStats, setDbStats] = useState<CloudDbStats>({
    totalCount: 0,
    maxRecords: CLOUD_MAX_RECORDS_PER_APP,
    activeCollections: [],
    storage: 'local',
  });
  const [loadingDb, setLoadingDb] = useState(false);

  const selectedApp = useMemo(
    () => apps.find((a) => a.slug === selectedSlug) || apps[0] || null,
    [apps, selectedSlug]
  );

  const inspectedAppId = selectedApp?.appId || activeAppId;

  useEffect(() => {
    if (!open) return;
    if (!selectedSlug) {
      setSlugInput(sanitizeCloudSlug(activeAppTitle || activeAppId || 'nova-store'));
    }
  }, [open, activeAppTitle, activeAppId, selectedSlug]);

  const refreshApps = useCallback(async () => {
    setLoadingApps(true);
    try {
      const res = await listPublishedCloudApps(ownerId);
      setApps(res.apps);
      if (res.apps.length > 0 && !res.apps.some((a) => a.slug === selectedSlug)) {
        setSelectedSlug(res.apps[0].slug);
      }
    } finally {
      setLoadingApps(false);
    }
  }, [ownerId, selectedSlug]);

  const refreshDb = useCallback(async () => {
    if (!inspectedAppId) return;
    setLoadingDb(true);
    try {
      const res = await fetchAppDbRecords(inspectedAppId, activeCollection);
      setDbRows(res.rows);
      setDbStats(res.stats);
    } finally {
      setLoadingDb(false);
    }
  }, [inspectedAppId, activeCollection]);

  useEffect(() => {
    if (!open) return;
    void refreshApps();
  }, [open, refreshApps]);

  useEffect(() => {
    if (!open) return;
    void refreshDb();
  }, [open, refreshDb]);

  // Live 3-second DB sync inside Endlock Cloud Hub while open
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void refreshDb();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [open, refreshDb]);

  // Sync Cron schedules & 20TB Virtual Cloud quota + telemetry listeners while open
  useEffect(() => {
    if (!open) return;
    void fetchCronSchedules(inspectedAppId).then((res) => {
      setCronSchedules(res.schedules);
    });
    const refreshQuotaAndTelemetry = () => {
      setComputeStatus(getComputeStatusSnapshot());
      setVcTelemetry(getVirtualCloud20TBTelemetry());
      void inspectVirtualCloudStorageQuota().then((est) => setVcQuota(est));
    };
    refreshQuotaAndTelemetry();
    const unsubCompute = subscribeComputeStatus(refreshQuotaAndTelemetry);
    const unsubVc = subscribeVirtualCloud20TB(refreshQuotaAndTelemetry);
    return () => {
      unsubCompute();
      unsubVc();
    };
  }, [open, inspectedAppId]);

  const handleTestFederatedFx = async () => {
    setTestingFederated(true);
    try {
      const res = await queryFederatedOpenData('currency-fx-rates', 'USD');
      const est = await inspectVirtualCloudStorageQuota();
      setVcQuota(est);
      if (res.ok) {
        const fx = (res.data as { rates?: Record<string, number> })?.rates;
        setStatusBanner({
          tone: 'success',
          text: `CDN Federation (${res.provider}, ${res.source}, ${res.loadMs}ms): USD -> EUR ${fx?.EUR ?? '-'}, GBP ${fx?.GBP ?? '-'}`,
        });
      } else {
        setStatusBanner({
          tone: 'error',
          text: res.error || 'Federated open data check failed.',
        });
      }
    } finally {
      setTestingFederated(false);
    }
  };

  const handleClearSsdCache = async () => {
    await clearVirtualCloudSsdCache();
    const est = await inspectVirtualCloudStorageQuota();
    setVcQuota(est);
  };

  const handleSelectEndpoint = (ep: CloudEdgeEndpointId) => {
    setSelectedEndpoint(ep);
    setEdgePayloadJson(JSON.stringify(EDGE_ENDPOINT_SAMPLES[ep].samplePayload, null, 2));
    setEdgeFnError(null);
    setEdgeFnOutput(null);
  };

  const handleRunEdgeFunction = async () => {
    setEdgeFnError(null);
    let parsedPayload: Record<string, unknown> = {};
    try {
      const raw = JSON.parse(edgePayloadJson || '{}') as unknown;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        setEdgeFnError('Payload must be a JSON object.');
        return;
      }
      parsedPayload = raw as Record<string, unknown>;
    } catch {
      setEdgeFnError('Invalid JSON syntax in request payload.');
      return;
    }

    setRunningEdgeFn(true);
    try {
      const out = await callCloudFunction({
        appId: inspectedAppId,
        action: selectedEndpoint,
        payload: parsedPayload,
      });
      setEdgeFnOutput(out);
      if (out.schedules && typeof out.schedules === 'object') {
        setCronSchedules(out.schedules as CloudCronScheduleMap);
      }
    } finally {
      setRunningEdgeFn(false);
    }
  };

  const handleToggleCronJob = async (jobId: CloudCronJobId) => {
    const nextEnabled = !cronSchedules[jobId]?.enabled;
    const res = await updateCronSchedule(inspectedAppId, jobId, nextEnabled);
    setCronSchedules(res.schedules);
  };

  const handleRunCronNow = async (jobId: CloudCronJobId) => {
    setRunningCronJobId(jobId);
    try {
      const out = await callCloudFunction({
        appId: inspectedAppId,
        action: 'scheduledCleanup',
        payload: { jobId },
      });
      if (out.schedules && typeof out.schedules === 'object') {
        setCronSchedules(out.schedules as CloudCronScheduleMap);
      }
      setStatusBanner({
        tone: out.ok ? 'success' : 'error',
        text: String(out.summary || out.error || 'Cron execution completed.'),
      });
    } finally {
      setRunningCronJobId(null);
    }
  };

  const handlePublishActiveApp = async (overrideSlug?: string) => {
    const cleanSlug = sanitizeCloudSlug(overrideSlug || slugInput);
    setSlugInput(cleanSlug);
    setPublishing(true);
    setStatusBanner(null);
    try {
      const res = await publishAppToCloud({
        appId: activeAppId,
        slug: cleanSlug,
        title: activeAppTitle || cleanSlug,
        description: activeAppDescription || '',
        lang,
        ownerAccountId: ownerId,
        compiledHtml: activeCompiledHtml,
      });
      if (!res.ok || !res.app) {
        setStatusBanner({ tone: 'error', text: res.error || 'Publish failed.' });
        return;
      }
      setSelectedSlug(res.app.slug);
      setStatusBanner({
        tone: 'success',
        text: `${res.app.title} -> /?live=${res.app.slug}`,
      });
      await refreshApps();
      await refreshDb();
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async (slug: string) => {
    const res = await unpublishCloudApp(slug, ownerId);
    if (!res.ok) {
      setStatusBanner({ tone: 'error', text: res.error || 'Unpublish failed.' });
      return;
    }
    if (selectedSlug === slug) setSelectedSlug(null);
    if (qrTargetSlug === slug) setQrTargetSlug(null);
    await refreshApps();
  };

  const handleCopyLiveUrl = async (slug: string) => {
    const url = buildLiveAppUrl(slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleInsertSampleRecord = async () => {
    const targetCol: CloudCollectionName =
      activeCollection === 'all' ? 'orders' : activeCollection;
    const sampleData: Record<CloudCollectionName, Record<string, unknown>> = {
      orders: { customer: 'Layla Al-Mansoor', total: 48.5, status: 'confirmed', source: 'cloud-test' },
      bookings: { guest: 'Tariq Hassan', date: new Date().toISOString().slice(0, 10), seats: 2 },
      users: { name: 'Studio Member', role: 'customer', verified: true },
      items: { title: 'Specialty Signature Item', price: 24, stock: 18 },
    };
    const res = await insertAppDbRecord(inspectedAppId, targetCol, sampleData[targetCol]);
    if (!res.ok && res.error) {
      setStatusBanner({ tone: 'error', text: res.error });
    } else {
      await refreshDb();
    }
  };

  const filteredRows = useMemo(() => {
    const q = dbSearch.trim().toLowerCase();
    if (!q) return dbRows;
    return dbRows.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.collection.toLowerCase().includes(q) ||
        JSON.stringify(r.data).toLowerCase().includes(q)
    );
  }, [dbRows, dbSearch]);

  const qrMatrix = useMemo(() => {
    if (!qrTargetSlug) return null;
    return buildQrMatrix(buildLiveAppUrl(qrTargetSlug));
  }, [qrTargetSlug]);

  if (!open) return null;

  const storagePct = Math.min(
    100,
    Math.round((dbStats.totalCount / Math.max(1, dbStats.maxRecords)) * 100)
  );
  const matchingExistingSlug = apps.some(
    (a) => a.slug === sanitizeCloudSlug(slugInput)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labels.consoleTitle}
      dir={layout.dir}
      style={{ fontFamily: layout.fontFamily }}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] shadow-2xl">
        {/* Top Accent Line */}
        <div className="h-[3px] w-full shrink-0 bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]" />

        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFFFFF] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white shadow-[0_6px_18px_rgba(37,99,235,0.28)]">
              <Cloud size={20} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-[#0F172A]">
                  {labels.consoleTitle}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md border border-[#2563EB]/25 bg-[#2563EB]/8 px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                  <Hash size={11} />
                  <span>
                    {accountId ? `${labels.linkedIdPrefix} #${accountId}` : labels.guestBadge}
                  </span>
                </span>
              </div>
              <p className="text-xs text-slate-500">{labels.consoleSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              <button
                type="button"
                onClick={() => setHubTab('hosting')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  hubTab === 'hosting'
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <Cloud size={13} />
                <span>{labels.tabHostingDb}</span>
              </button>
              <button
                type="button"
                onClick={() => setHubTab('edge')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  hubTab === 'edge'
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <Zap size={13} />
                <span>{labels.tabEdgeCron}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-slate-300 hover:bg-slate-100"
            >
              <X size={14} />
              <span>{labels.closeBtn}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6">
          {statusBanner && (
            <div
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                statusBanner.tone === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <span className="flex items-center gap-2">
                <ShieldCheck size={14} />
                <span>{statusBanner.text}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="rounded p-0.5 hover:bg-black/5"
              >
                <X size={13} />
              </button>
            </div>
          )}

          {/* 20TB Distributed Virtual Cloud Status Panel */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB]/10 text-[#2563EB]">
                  <Network size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    {labels.virtualCloudStatusHeader}
                  </h3>
                  <p className="text-xs text-slate-500">{labels.virtualCloudSubline}</p>
                </div>
              </div>

              <span className="font-mono text-xs font-bold tabular-nums text-emerald-700">
                {labels.zeroServerOverhead}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {/* Layer 1: Persistent CacheStorage SSD */}
              <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                    <span>{labels.ssdLayerLabel}</span>
                    <HardDrive size={13} className="text-[#2563EB]" />
                  </div>
                  <div className="mt-1 font-mono text-sm font-extrabold tabular-nums text-[#0F172A]">
                    {vcQuota ? vcQuota.cachedEntries : 0} cached ·{' '}
                    {vcQuota ? (vcQuota.estimatedSsdUsedBytes / (1024 * 1024)).toFixed(1) : '0.0'} MB
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] tabular-nums text-slate-500">
                    15% free cap:{' '}
                    {vcQuota
                      ? `${Math.round(vcQuota.safeBudgetBytes / (1024 * 1024)).toLocaleString()} MB free cap`
                      : 'checking'}
                  </div>
                </div>
                {vcQuota && vcQuota.cachedEntries > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearSsdCache()}
                    className="mt-2 self-start rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {labels.clearSsdCacheBtn}
                  </button>
                )}
              </div>

              {/* Layer 2: On-Demand Local Browser AI */}
              <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                    <span>{labels.localAiLayerLabel}</span>
                    <Cpu size={13} className="text-[#7C3AED]" />
                  </div>
                  <div className="mt-1 font-mono text-sm font-extrabold tabular-nums text-[#0F172A]">
                    {vcTelemetry.localAi.webGpuHardware ? 'WebGPU Ready' : 'WASM CPU'} ·{' '}
                    {vcTelemetry.localAi.status}
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-slate-500">
                    @xenova/transformers {vcTelemetry.localAi.loadMs ? `(${vcTelemetry.localAi.loadMs}ms)` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={vcTelemetry.localAi.status === 'loading'}
                  onClick={() => void loadLocalBrowserAI().catch(() => {})}
                  className="mt-2 self-start rounded-lg border border-[#7C3AED]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6D28D9] hover:bg-[#7C3AED]/8 disabled:opacity-50"
                >
                  {vcTelemetry.localAi.status === 'loading' ? labels.loadingStatusLabel : labels.loadLocalAiBtn}
                </button>
              </div>

              {/* Layer 3: Federated Open Data CDNs */}
              <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                    <span>{labels.federatedLayerLabel}</span>
                    <Cloud size={13} className="text-[#2563EB]" />
                  </div>
                  <div className="mt-1 font-mono text-sm font-extrabold tabular-nums text-[#0F172A]">
                    {vcTelemetry.federatedConnectorsCount} CDNs · {vcTelemetry.federatedRequests} queries
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-slate-500">
                    FX · GeoMaps · Products · Wiki
                  </div>
                </div>
                <button
                  type="button"
                  disabled={testingFederated}
                  onClick={() => void handleTestFederatedFx()}
                  className="mt-2 self-start rounded-lg border border-[#2563EB]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#2563EB]/8 disabled:opacity-50"
                >
                  {testingFederated ? labels.loadingStatusLabel : labels.testFederatedBtn}
                </button>
              </div>

              {/* Layer 4: P2P WebRTC Swarm */}
              <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                    <span>{labels.p2pLayerLabel}</span>
                    <Zap size={13} className="text-[#7C3AED]" />
                  </div>
                  <div className="mt-1 font-mono text-sm font-extrabold tabular-nums text-[#0F172A]">
                    {vcTelemetry.p2pSwarm.connectedPeers} P2P peers
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] tabular-nums text-slate-500">
                    {(vcTelemetry.p2pSwarm.bytesOffloaded / 1024).toFixed(1)} KB offloaded ·{' '}
                    {vcTelemetry.p2pSwarm.messagesRelayed} msgs
                  </div>
                </div>
                <div className="mt-2 font-mono text-[10.5px] text-slate-500">
                  RTCDataChannel + SSE signaling
                </div>
              </div>
            </div>
          </section>

          {hubTab === 'edge' ? (
            <div className="space-y-5">
              {/* Edge Function Endpoint Tester */}
              <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                      <Zap size={16} className="text-[#2563EB]" />
                      <span>{labels.endpointTesterTitle}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{labels.endpointTesterSubtitle}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-bold text-[#7C3AED]">
                      {inspectedAppId}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      <ShieldCheck size={12} />
                      <span>{labels.executionCapBadge}</span>
                    </span>
                  </div>
                </div>

                {/* Endpoint Switcher Buttons */}
                <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1.5">
                  {(Object.keys(EDGE_ENDPOINT_SAMPLES) as CloudEdgeEndpointId[]).map((ep) => (
                    <button
                      key={ep}
                      type="button"
                      onClick={() => handleSelectEndpoint(ep)}
                      className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition ${
                        selectedEndpoint === ep
                          ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                          : 'text-slate-600 hover:bg-white hover:text-[#0F172A]'
                      }`}
                    >
                      {ep}
                    </button>
                  ))}
                </div>

                <div className="mt-2.5 text-xs text-slate-600">
                  {EDGE_ENDPOINT_SAMPLES[selectedEndpoint].description}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {labels.payloadJsonLabel}
                      </label>
                      <button
                        type="button"
                        disabled={runningEdgeFn}
                        onClick={() => void handleRunEdgeFunction()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:brightness-105 disabled:opacity-60"
                      >
                        {runningEdgeFn ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Play size={12} />
                        )}
                        <span>{labels.runEdgeFnBtn}</span>
                      </button>
                    </div>
                    <textarea
                      value={edgePayloadJson}
                      onChange={(e) => setEdgePayloadJson(e.target.value)}
                      rows={8}
                      spellCheck={false}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
                    />
                    {edgeFnError && (
                      <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
                        {edgeFnError}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {labels.responseOutputLabel}
                      </span>
                      {edgeFnOutput && (
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          {typeof edgeFnOutput.durationMs === 'number' && (
                            <span className="rounded bg-[#F8FAFC] px-2 py-0.5 font-semibold text-slate-600">
                              {edgeFnOutput.durationMs}ms
                            </span>
                          )}
                          <span
                            className={`rounded px-2 py-0.5 font-bold ${
                              edgeFnOutput.ok
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {edgeFnOutput.ok ? '200 OK' : 'BLOCKED / ERROR'}
                          </span>
                        </div>
                      )}
                    </div>
                    <pre className="h-[194px] overflow-auto rounded-xl border border-[#E2E8F0] bg-slate-950 p-3 font-mono text-[11.5px] leading-relaxed text-slate-100">
                      {edgeFnOutput
                        ? JSON.stringify(edgeFnOutput, null, 2)
                        : '// Click "Run Edge Function" to test /api/cloud-fn'}
                    </pre>
                  </div>
                </div>
              </section>

              {/* Scheduled Cron Automations Manager */}
              <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                      <Clock size={16} className="text-[#7C3AED]" />
                      <span>{labels.cronManagerTitle}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{labels.cronManagerSubtitle}</p>
                  </div>
                  <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
                    {inspectedAppId}
                  </span>
                </div>

                <div className="mt-4 divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border border-[#E2E8F0]">
                  {CRON_JOB_CATALOG.map((job) => {
                    const state = cronSchedules[job.id] || {
                      enabled: false,
                      lastRunAt: null,
                      lastSummary: 'Never run',
                    };
                    const meta = labels.cronJobs[job.id];
                    const isRunning = runningCronJobId === job.id;
                    return (
                      <div
                        key={job.id}
                        className="flex flex-col justify-between gap-3 bg-white p-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-[#0F172A]">{meta.title}</span>
                            <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#7C3AED]">
                              {job.scheduleBadge}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">{meta.desc}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span className="font-semibold text-slate-700">{labels.cronLastRunLabel}:</span>
                            <span className="font-mono">{state.lastSummary}</span>
                            {state.lastRunAt && (
                              <span className="text-slate-400">
                                ({new Date(state.lastRunAt).toLocaleTimeString()})
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleToggleCronJob(job.id)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                              state.enabled
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-500'
                            }`}
                          >
                            {state.enabled ? labels.cronEnabledLabel : labels.cronPausedLabel}
                          </button>

                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() => void handleRunCronNow(job.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:brightness-105 disabled:opacity-60"
                          >
                            {isRunning ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Play size={11} />
                            )}
                            <span>{labels.runNowBtn}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 5TB Trick · On-Demand Browser Compute CDN */}
              <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                      <Cpu size={16} className="text-[#2563EB]" />
                      <span>{labels.computePanelTitle}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{labels.computePanelSubtitle}</p>
                  </div>
                  <span className="rounded-md border border-[#2563EB]/25 bg-[#2563EB]/8 px-2.5 py-1 font-mono text-[11px] font-bold text-[#1D4ED8]">
                    {ON_DEMAND_COMPUTE_CATALOG.reduce((s, c) => s + c.estimatedSavedMb, 0).toFixed(1)}{' '}
                    {labels.savedBundleLabel}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {ON_DEMAND_COMPUTE_CATALOG.map((item) => {
                    const st = computeStatus[item.id] || { status: 'idle' };
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#7C3AED]">
                              {item.category}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 text-[10.5px] font-bold ${
                                st.status === 'cached'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : st.status === 'loading'
                                    ? 'bg-blue-50 text-blue-700'
                                    : st.status === 'error'
                                      ? 'bg-rose-50 text-rose-700'
                                      : 'bg-white text-slate-500'
                              }`}
                            >
                              {st.status === 'cached'
                                ? `${labels.cachedStatusLabel}${typeof st.loadMs === 'number' ? ` · ${st.loadMs}ms` : ''}`
                                : st.status === 'loading'
                                  ? labels.loadingStatusLabel
                                  : st.status === 'error'
                                    ? labels.errorStatusLabel
                                    : labels.idleStatusLabel}
                            </span>
                          </div>
                          <div className="mt-2 text-xs font-extrabold text-[#0F172A]">{item.label}</div>
                          <div className="mt-1 truncate font-mono text-[10.5px] text-slate-400">
                            {item.cdnUrl}
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 pt-2">
                          <span className="font-mono text-[11px] font-semibold text-slate-600">
                            {item.estimatedSavedMb} MB CDN
                          </span>
                          <button
                            type="button"
                            disabled={st.status === 'loading'}
                            onClick={() => void loadOnDemandComputeModule(item.id).catch(() => {})}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#2563EB]/8 disabled:opacity-50"
                          >
                            {st.status === 'loading' ? (
                              <Loader2 size={11} className="animate-spin" />
                            ) : st.status === 'cached' ? (
                              <Check size={11} className="text-emerald-600" />
                            ) : (
                              <Play size={11} />
                            )}
                            <span>{labels.prewarmBtn}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          ) : (
            <>
          {/* Top Grid: 1-Click Deploy + Health & Usage Monitor */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Deploy Card */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <Rocket size={16} className="text-[#2563EB]" />
                  <span>{labels.deployActiveCardTitle}</span>
                </div>
                <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#7C3AED]">
                  {activeAppId}
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="text-xs font-bold text-[#0F172A]">{activeAppTitle}</div>
                <div className="mt-0.5 truncate text-[11px] text-slate-500">
                  {activeAppDescription || labels.sandboxNotice}
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {labels.slugLabel}
                  </label>
                  <div className="flex items-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-white focus-within:border-[#2563EB]">
                    <span className="border-e border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 font-mono text-xs text-slate-500">
                      /?live=
                    </span>
                    <input
                      type="text"
                      value={slugInput}
                      onChange={(e) => setSlugInput(e.target.value)}
                      placeholder={labels.slugPlaceholder}
                      className="min-w-0 flex-1 px-2.5 py-2 font-mono text-xs font-semibold text-[#0F172A] outline-none"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handlePublishActiveApp()}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
                >
                  {publishing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  <span>
                    {matchingExistingSlug ? labels.updateLiveBtn : labels.publishBtn}
                  </span>
                </button>
              </div>
            </section>

            {/* Usage & Health Monitor */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <Activity size={16} className="text-[#7C3AED]" />
                  <span>{labels.healthTitle}</span>
                </div>
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold uppercase text-emerald-700">
                  {dbStats.storage}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {labels.requestsLabel}
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#2563EB]">
                    {selectedApp?.requestCount ?? 0}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {labels.activeCollectionsLabel}
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#7C3AED]">
                    {dbStats.activeCollections.length}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-600">{labels.storageMeterLabel}</span>
                  <span className="font-mono text-[#0F172A]">
                    {dbStats.totalCount} / {dbStats.maxRecords} {labels.freeTierCapLabel}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] transition-all duration-300"
                    style={{ width: `${storagePct}%` }}
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Deployed Apps List */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                <Cloud size={16} className="text-[#2563EB]" />
                <span>{labels.deployedAppsTitle}</span>
                <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs font-bold text-[#2563EB]">
                  {apps.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void refreshApps()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RefreshCw size={12} className={loadingApps ? 'animate-spin' : ''} />
              </button>
            </div>

            {apps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
                {labels.noAppsYet}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {apps.map((app) => {
                  const isSelected = selectedApp?.slug === app.slug;
                  const liveUrl = buildLiveAppUrl(app.slug);
                  return (
                    <div
                      key={app.slug}
                      onClick={() => setSelectedSlug(app.slug)}
                      className={`cursor-pointer rounded-xl border p-4 transition ${
                        isSelected
                          ? 'border-[#2563EB] bg-[#2563EB]/[0.03] ring-1 ring-[#2563EB]/20'
                          : 'border-[#E2E8F0] bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-[#0F172A]">
                            {app.title}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11px] font-semibold text-[#2563EB]">
                            /?live={app.slug}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                          {app.requestCount} req
                        </span>
                      </div>

                      <div
                        className="mt-3 flex flex-wrap items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => void handleCopyLiveUrl(app.slug)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#2563EB]/50"
                        >
                          {copiedSlug === app.slug ? (
                            <>
                              <Check size={12} className="text-emerald-600" />
                              <span className="text-emerald-700">{labels.copiedUrlNotice}</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>{labels.copyLiveUrlBtn}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setQrTargetSlug((prev) => (prev === app.slug ? null : app.slug))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#7C3AED]/50"
                        >
                          <QrCode size={12} />
                          <span>{labels.qrShareBtn}</span>
                        </button>

                        <a
                          href={liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 bg-[#2563EB]/8 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#2563EB]/15"
                        >
                          <ExternalLink size={12} />
                          <span>{labels.openLiveBtn}</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => void handlePublishActiveApp(app.slug)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#7C3AED]/30 bg-[#7C3AED]/8 px-2.5 py-1 text-[11px] font-semibold text-[#6D28D9] hover:bg-[#7C3AED]/15"
                        >
                          <RefreshCw size={11} />
                          <span>{labels.updateLiveBtn}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleUnpublish(app.slug)}
                          className="ms-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 size={11} />
                          <span>{labels.unpublishBtn}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Inline QR Share Drawer */}
            {qrTargetSlug && qrMatrix && (
              <div className="mt-4 flex flex-col items-center gap-4 rounded-xl border border-[#7C3AED]/30 bg-[#F8FAFC] p-4 sm:flex-row">
                <div className="shrink-0 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-xs">
                  <svg
                    width={136}
                    height={136}
                    viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
                    shapeRendering="crispEdges"
                    aria-label={labels.qrTitle}
                  >
                    <rect
                      x={0}
                      y={0}
                      width={qrMatrix.length + 4}
                      height={qrMatrix.length + 4}
                      fill="#FFFFFF"
                    />
                    {qrMatrix.map((row, r) =>
                      row.map((dark, c) =>
                        dark ? (
                          <rect
                            key={`${r}-${c}`}
                            x={c + 2}
                            y={r + 2}
                            width={1}
                            height={1}
                            fill="#0F172A"
                          />
                        ) : null
                      )
                    )}
                  </svg>
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-start">
                  <div className="text-sm font-bold text-[#0F172A]">{labels.qrTitle}</div>
                  <p className="mt-1 text-xs text-slate-600">{labels.qrSubtitle}</p>
                  <div className="mt-2 truncate rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-[#2563EB]">
                    {buildLiveAppUrl(qrTargetSlug)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setQrTargetSlug(null)}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {labels.closeBtn}
                </button>
              </div>
            )}
          </section>

          {/* Live Database Inspector (Endlock DB Viewer) */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Database size={16} className="text-[#2563EB]" />
                <h3 className="text-sm font-bold text-[#0F172A]">{labels.dbInspectorTitle}</h3>
                <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-bold text-[#7C3AED]">
                  {inspectedAppId}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleInsertSampleRecord()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 bg-[#2563EB]/8 px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#2563EB]/15"
                >
                  <Plus size={12} />
                  <span>{labels.addSampleBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={filteredRows.length === 0}
                  onClick={() => exportAppDbCsv(selectedApp?.slug || inspectedAppId, filteredRows)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB]/40 disabled:opacity-45"
                >
                  <Download size={12} />
                  <span>{labels.exportCsvBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={dbRows.length === 0}
                  onClick={async () => {
                    await clearAppDbCollection(inspectedAppId, activeCollection);
                    await refreshDb();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-45"
                >
                  <Trash2 size={12} />
                  <span>{labels.clearBtn}</span>
                </button>
              </div>
            </div>

            {/* Collection Filter Tabs + Search */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                <button
                  type="button"
                  onClick={() => setActiveCollection('all')}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    activeCollection === 'all'
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {labels.allCollections}
                </button>
                {CLOUD_COLLECTIONS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setActiveCollection(col)}
                    className={`rounded-lg px-3 py-1 font-mono text-xs font-semibold transition ${
                      activeCollection === col
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>

              <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 sm:max-w-xs">
                <Search size={13} className="shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={dbSearch}
                  onChange={(e) => setDbSearch(e.target.value)}
                  placeholder={labels.searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-xs text-[#0F172A] outline-none placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Records Table */}
            <div className="mt-4 overflow-x-auto rounded-xl border border-[#E2E8F0]">
              {loadingDb && filteredRows.length === 0 ? (
                <div className="flex items-center justify-center gap-2 p-8 text-xs text-slate-500">
                  <Loader2 size={14} className="animate-spin text-[#2563EB]" />
                </div>
              ) : filteredRows.length === 0 ? (
                <div className="bg-[#F8FAFC] p-8 text-center text-xs text-slate-500">
                  {labels.emptyRecords}
                </div>
              ) : (
                <table className="w-full border-collapse text-start text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-3 py-2.5 text-start">ID</th>
                      <th className="px-3 py-2.5 text-start">Collection</th>
                      <th className="px-3 py-2.5 text-start">Payload (JSON)</th>
                      <th className="px-3 py-2.5 text-start">Updated</th>
                      <th className="px-3 py-2.5 text-end"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {filteredRows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F8FAFC]/80">
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                          {row.id}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className="rounded-md border border-[#7C3AED]/25 bg-[#7C3AED]/8 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#6D28D9]">
                            {row.collection}
                          </span>
                        </td>
                        <td className="max-w-md px-3 py-2.5">
                          <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-slate-700">
                            {JSON.stringify(row.data)}
                          </pre>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-slate-500">
                          {new Date(row.updatedAt).toLocaleTimeString()}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end">
                          <button
                            type="button"
                            onClick={async () => {
                              await removeAppDbRecord(inspectedAppId, row.id);
                              await refreshDb();
                            }}
                            title="Delete record"
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
