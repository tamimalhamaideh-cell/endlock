import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cloud,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  Globe,
  GraduationCap,
  HardDrive,
  History,
  KeyRound,
  Link2,
  Loader2,
  Package,
  PauseCircle,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Rocket,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Terminal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { getScriptLayoutStyle, type StudioLangCode } from '@/services/i18nEngine';
import {
  CLOUD_COLLECTIONS,
  CRON_JOB_CATALOG,
  EDGE_ENDPOINT_SAMPLES,
  buildLiveAppUrl,
  buildQrMatrix,
  callCloudFunction,
  checkCloudSlugAvailability,
  clearAppDbCollection,
  consumeCloudHandoffWizardFlag,
  deleteCloudProjectPermanently,
  exportAppDbCsv,
  fetchAppDbRecords,
  fetchCronSchedules,
  insertAppDbRecord,
  listPublishedCloudApps,
  loadCloudProjectConfig,
  persistCloudProjectConfig,
  publishAppToCloud,
  readLatestCloudHandoff,
  removeAppDbRecord,
  sanitizeCloudSlug,
  unpublishCloudApp,
  updateCronSchedule,
  type CloudCollectionName,
  type CloudCronJobId,
  type CloudCronScheduleMap,
  type CloudDbRecord,
  type CloudDbStats,
  type CloudDeploymentEntry,
  type CloudEdgeEndpointId,
  type CloudEnvVarItem,
  type CloudFrameworkPreset,
  type CloudHandoffPayload,
  type CloudProjectConfig,
  type CloudPublishedApp,
} from '@/services/endlockCloudEngine';
import {
  listSavedProjectSummaries,
  loadProjectVfs,
  loadSessionSnapshot,
  saveProjectFile,
  type StoredProjectSummary,
} from '@/services/indexedDbVfs';
import { compileVfsToSrcDoc, escapeUntrustedHtml } from '@/services/inBrowserCompiler';
import { unlockStudioBadge } from '@/services/studioBadgesEngine';
import {
  clearVirtualCloudSsdCache,
  inspectVirtualCloudStorageQuota,
  type VirtualCloudStorageEstimate,
} from '@/services/virtualCloud20TB';
import { exportAppInFormat, type AppExportFormat } from '@/services/appExportDownloads';
import {
  countEnabledBoosters,
  injectStoreBoostersIntoHtml,
  loadStoreBoostersConfig,
} from '@/services/storeBoostersInjector';
import { FounderLabModal } from './FounderLabModal';
import { StoreBoostersModal } from './StoreBoostersModal';
import { StandaloneLiveAppHost } from './StandaloneLiveAppHost';
import { CloudProConsoleTabs, type CloudProEnvironment } from './CloudProConsoleTabs';
import { PersonalCloudAndTeamPanel } from './PersonalCloudAndTeamPanel';

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  shape: 'dot' | 'ribbon';
  rot: number;
  vRot: number;
}

const FIREWORK_COLORS = ['#7C3AED', '#2563EB', '#10B981', '#F59E0B', '#EC4899', '#38BDF8'];

const PublishFireworksCanvas: React.FC<{ active: boolean }> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: FireworkParticle[] = [];
    let rafId = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnBurst = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 2.5 + Math.random() * 6.5;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          color: FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)],
          size: 3 + Math.random() * 4.5,
          life: 0,
          maxLife: 65 + Math.random() * 45,
          shape: i % 3 === 0 ? 'ribbon' : 'dot',
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
        });
      }
    };

    // Initial celebratory salvos
    spawnBurst(window.innerWidth * 0.25, window.innerHeight * 0.3, 46);
    spawnBurst(window.innerWidth * 0.75, window.innerHeight * 0.28, 46);
    spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.22, 54);

    let tick = 0;
    const frame = () => {
      tick += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (tick % 48 === 0 && particles.length < 240) {
        spawnBurst(
          canvas.width * (0.15 + Math.random() * 0.7),
          canvas.height * (0.15 + Math.random() * 0.35),
          36
        );
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.085;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.shape === 'ribbon') {
          ctx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[190] h-screen w-screen"
    />
  );
};

export interface EndlockCloudHubProps {
  open: boolean;
  onClose: () => void;
  lang: StudioLangCode;
  accountId: string | null;
  activeAppId: string;
  activeAppTitle: string;
  activeAppDescription: string;
  activeCompiledHtml: string;
  embedded?: boolean;
}

type CloudViewMode = 'list' | 'setup' | 'deploying' | 'dashboard';
type CloudDashboardTab =
  | 'overview'
  | 'pro'
  | 'deployments'
  | 'domains'
  | 'database'
  | 'variables'
  | 'settings';

interface SelectableProject {
  id: string;
  title: string;
  description: string;
  compiledHtml?: string;
  frameworkHint?: CloudFrameworkPreset;
}

interface DeployStageItem {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'error';
  ms?: number;
}

const FRAMEWORK_PRESETS: CloudFrameworkPreset[] = [
  'React + Vite',
  'Static HTML',
  'Three.js / Phaser WebGL',
  'Full-Stack + Endlock DB',
];

function formatShortDate(ts: number): string {
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(ts);
  }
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
  embedded = false,
}) => {
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);
  const isRtl = lang === 'ar' || lang === 'ur';
  const isTr = lang === 'tr';
  const ownerId = accountId || 'guest';

  const copy = useMemo(() => {
    if (isRtl) {
      return {
        cloudTitle: 'Endlock Cloud',
        cloudSubtitle: 'استضافة بنقرة واحدة · نطاقات فرعية · قاعدة بيانات معزولة · متغيرات بيئة',
        backStudio: 'العودة إلى الاستوديو',
        backAllProjects: '← كل مشاريع السحابة',
        deployNewBtn: 'نشر مشروع جديد',
        setupHeading: 'إعداد ونشر مشروع على Endlock Cloud',
        setupSub: 'اختر نطاقاً فرعياً فريداً وأعدّ أوامر البناء قبل النشر المباشر.',
        subdomainLabel: 'اسم النطاق الفرعي الفريد (Subdomain)',
        duplicateErr: 'هذا الاسم مستخدم بالفعل — اختر اسماً فريداً آخر',
        availableOk: 'متاح للنشر الفوري',
        frameworkLabel: 'إطار العمل (Framework Preset)',
        buildCmdLabel: 'أمر البناء (Build Command)',
        outputDirLabel: 'مجلد المخرجات (Output Directory)',
        rootDirLabel: 'المجلد الجذري (Root Directory)',
        initialVarsToggle: 'متغيرات البيئة الأولية (اختياري)',
        saveAndDeploy: 'حفظ ونشر الآن',
        cancelBtn: 'إلغاء',
        deployingTitle: 'جاري البناء والنشر على الحافة...',
        statusActive: 'نشط',
        statusPaused: 'متوقف مؤقتاً',
        copyLink: 'نسخ الرابط',
        copied: 'تم النسخ',
        openLiveSite: 'فتح الموقع المباشر',
        previewRouteBtn: 'معاينة فورية',
        qrShareBtn: 'رمز QR',
        redeployBtn: 'إعادة نشر أحدث بناء',
        tabs: {
          overview: 'نظرة عامة',
          deployments: 'الإصدارات',
          domains: 'النطاقات',
          database: 'البيانات والتخزين',
          variables: 'المتغيرات والأسرار',
          settings: 'إعدادات المشروع',
        },
        noProjectsTitle: 'لا توجد مشاريع منشورة في السحابة بعد',
        noProjectsSub: 'انقل مشروعك النشط من الاستوديو أو انقر "نشر مشروع جديد" للبدء خلال ثوانٍ.',
      };
    }
    if (isTr) {
      return {
        cloudTitle: 'Endlock Cloud',
        cloudSubtitle: 'Tek tıkla Edge barındırma · Benzersiz alt alan adları · İzole DB',
        backStudio: 'Stüdyoya Dön',
        backAllProjects: '← Tüm Bulut Projeleri',
        deployNewBtn: 'Yeni Proje Yayınla',
        setupHeading: "Endlock Cloud'a Yapılandır ve Yayınla",
        setupSub: 'Canlı yayından önce benzersiz bir alt alan adı ve derleme ayarlarını seçin.',
        subdomainLabel: 'Benzersiz Proje Alt Alan Adı',
        duplicateErr: 'Bu ad zaten alınmış — başka bir benzersiz ad seçin',
        availableOk: 'Kullanılabilir',
        frameworkLabel: 'Çerçeve Ön Ayarı (Framework Preset)',
        buildCmdLabel: 'Derleme Komutu (Build Command)',
        outputDirLabel: 'Çıktı Dizini (Output Directory)',
        rootDirLabel: 'Kök Dizin (Root Directory)',
        initialVarsToggle: 'Başlangıç Ortam Değişkenleri (İsteğe bağlı)',
        saveAndDeploy: 'Kaydet ve Yayınla',
        cancelBtn: 'İptal',
        deployingTitle: 'Derleniyor ve Endlock Cloud’a yayınlanıyor...',
        statusActive: 'Aktif',
        statusPaused: 'Duraklatıldı',
        copyLink: 'Linki Kopyala',
        copied: 'Kopyalandı',
        openLiveSite: 'Canlı Siteyi Aç',
        previewRouteBtn: 'Önizle',
        qrShareBtn: 'QR Paylaş',
        redeployBtn: 'Son Yapıyı Yeniden Yayınla',
        tabs: {
          overview: 'Genel Bakış',
          deployments: 'Dağıtımlar',
          domains: 'Alan Adları',
          database: 'Veritabanı ve Depolama',
          variables: 'Değişkenler',
          settings: 'Proje Ayarları',
        },
        noProjectsTitle: 'Henüz yayınlanmış bulut projesi yok',
        noProjectsSub: 'Stüdyodan aktif projenizi taşıyın veya yeni bir proje yayınlayın.',
      };
    }
    return {
      cloudTitle: 'Endlock Cloud',
      cloudSubtitle:
        'Edge hosting, unique subdomains, isolated window.endlockDB tables & environment config.',
      backStudio: 'Back to Studio',
      backAllProjects: '← All Cloud Projects',
      deployNewBtn: 'Deploy New Project',
      setupHeading: 'Configure & Deploy to Endlock Cloud',
      setupSub:
        'Choose a unique subdomain URL and review Cloudflare Pages-style build settings before publishing.',
      subdomainLabel: 'Unique Project Subdomain Name',
      duplicateErr: 'This name is already taken — choose another unique name',
      availableOk: 'Available',
      frameworkLabel: 'Framework Preset',
      buildCmdLabel: 'Build Command',
      outputDirLabel: 'Output Directory',
      rootDirLabel: 'Root Directory',
      initialVarsToggle: 'Initial Environment Variables (Optional)',
      saveAndDeploy: 'Save and Deploy',
      cancelBtn: 'Cancel',
      deployingTitle: 'Building & deploying to Endlock Cloud...',
      statusActive: 'Active',
      statusPaused: 'Paused',
      copyLink: 'Copy Link',
      copied: 'Copied',
      openLiveSite: 'Open Live Site',
      previewRouteBtn: 'Preview Live',
      qrShareBtn: 'QR / Share',
      redeployBtn: 'Redeploy Latest Build',
      tabs: {
        overview: 'Overview',
        deployments: 'Deployments',
        domains: 'Domains & Subdomain',
        database: 'Database & Storage',
        variables: 'Variables & Secrets',
        settings: 'Project Settings',
      },
      noProjectsTitle: 'No Cloud deployments yet',
      noProjectsSub:
        'Move a build from Endlock Studio or click "Deploy New Project" to go live in seconds.',
    };
  }, [isRtl, isTr]);

  // View State
  const [cloudView, setCloudView] = useState<CloudViewMode>('list');
  const [activeTab, setActiveTab] = useState<CloudDashboardTab>('overview');
  const [inlineLiveSlug, setInlineLiveSlug] = useState<string | null>(null);
  const [previewHtmlModal, setPreviewHtmlModal] = useState<{ title: string; html: string } | null>(
    null
  );

  // Published Apps & Studio Projects
  const [apps, setApps] = useState<CloudPublishedApp[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [savedProjects, setSavedProjects] = useState<StoredProjectSummary[]>([]);
  const [handoffProject, setHandoffProject] = useState<CloudHandoffPayload | null>(() =>
    readLatestCloudHandoff()
  );

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    handoffProject?.appId || activeAppId || 'endlock-app'
  );
  const [projectConfig, setProjectConfig] = useState<CloudProjectConfig>(() =>
    loadCloudProjectConfig(selectedProjectId, activeAppTitle || selectedProjectId)
  );

  // Feedback / Notices
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showQrBox, setShowQrBox] = useState(false);
  const [editingHeaderTitle, setEditingHeaderTitle] = useState(false);
  const [headerTitleDraft, setHeaderTitleDraft] = useState('');

  // Step 2 Setup Form State
  const [setupAppId, setSetupAppId] = useState<string>(selectedProjectId);
  const [setupTitle, setSetupTitle] = useState<string>(activeAppTitle || 'Endlock App');
  const [setupSlug, setSetupSlug] = useState<string>(sanitizeCloudSlug(activeAppTitle || activeAppId));
  const [setupFramework, setSetupFramework] = useState<CloudFrameworkPreset>('React + Vite');
  const [setupBuildCmd, setSetupBuildCmd] = useState<string>('npm run build');
  const [setupOutputDir, setSetupOutputDir] = useState<string>('dist');
  const [setupRootDir, setSetupRootDir] = useState<string>('/');
  const [setupVars, setSetupVars] = useState<CloudEnvVarItem[]>([]);
  const [setupVarsOpen, setSetupVarsOpen] = useState<boolean>(false);
  const [setupNewVarKey, setSetupNewVarKey] = useState<string>('');
  const [setupNewVarVal, setSetupNewVarVal] = useState<string>('');
  const [slugCheckState, setSlugCheckState] = useState<
    'idle' | 'checking' | 'available' | 'taken'
  >('idle');
  const [slugCheckReason, setSlugCheckReason] = useState<string>('');

  // Step 3 Build Pipeline State + 1-Ad Deploy Gate ($0 Forever)
  const [deployStages, setDeployStages] = useState<DeployStageItem[]>([]);
  const [deployLogs, setDeployLogs] = useState<string[]>([]);
  const [pendingDeployPayload, setPendingDeployPayload] = useState<{
    appId: string;
    title: string;
    description: string;
    slug: string;
    frameworkPreset: CloudFrameworkPreset;
    buildCommand: string;
    outputDir: string;
    rootDir: string;
    envVars: CloudEnvVarItem[];
    overrideCompiledHtml?: string;
    deployNote?: string;
  } | null>(null);
  const [adCountdown, setAdCountdown] = useState<number>(5);

  // Celebratory Publish Fireworks Modal & Multi-Format Export Controls
  const [showPublishCelebration, setShowPublishCelebration] = useState<boolean>(false);
  const [publishingCelebration, setPublishingCelebration] = useState<boolean>(false);
  const [showDownloadDropdown, setShowDownloadDropdown] = useState<boolean>(false);
  const [downloadingFormat, setDownloadingFormat] = useState<AppExportFormat | null>(null);
  const [hotPatching, setHotPatching] = useState<boolean>(false);
  const [showFounderLab, setShowFounderLab] = useState<boolean>(false);
  const [showStoreBoosters, setShowStoreBoosters] = useState<boolean>(false);
  const [boosterTick, setBoosterTick] = useState<number>(0);

  // Domains Tab Subdomain Edit + Custom Domain
  const [domainSlugDraft, setDomainSlugDraft] = useState<string>('');
  const [domainSlugStatus, setDomainSlugStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken'
  >('idle');
  const [customDomainInput, setCustomDomainInput] = useState<string>('');
  const [updatingDomain, setUpdatingDomain] = useState<boolean>(false);

  // Variables Tab State (Add + Inline Edit)
  const [newVarKey, setNewVarKey] = useState('');
  const [newVarValue, setNewVarValue] = useState('');
  const [revealedVarIds, setRevealedVarIds] = useState<Record<string, boolean>>({});
  const [editingVarId, setEditingVarId] = useState<string | null>(null);
  const [editVarKey, setEditVarKey] = useState('');
  const [editVarValue, setEditVarValue] = useState('');

  // Database & Storage Tab State
  const [dbRows, setDbRows] = useState<CloudDbRecord[]>([]);
  const [dbStats, setDbStats] = useState<CloudDbStats>({
    totalCount: 0,
    maxRecords: 500,
    activeCollections: [],
    storage: 'local',
  });
  const [loadingDb, setLoadingDb] = useState(false);
  const [activeCollection, setActiveCollection] = useState<CloudCollectionName | 'all'>('all');
  const [dbSearch, setDbSearch] = useState('');
  const [showAddRowDrawer, setShowAddRowDrawer] = useState(false);
  const [newRowCollection, setNewRowCollection] = useState<CloudCollectionName>('items');
  const [newRowJson, setNewRowJson] = useState(
    '{\n  "title": "Sample Record",\n  "status": "active",\n  "amount": 49\n}'
  );
  const [confirmClearCollection, setConfirmClearCollection] = useState(false);
  const [storageQuota, setStorageQuota] = useState<VirtualCloudStorageEstimate | null>(null);

  // Edge Functions & Cron (Collapsible inside Database & Storage tab)
  const [showEdgeTools, setShowEdgeTools] = useState(false);
  const [selectedEndpoint, setSelectedEndpoint] =
    useState<CloudEdgeEndpointId>('validateOrderPricing');
  const [edgePayloadJson, setEdgePayloadJson] = useState<string>(() =>
    JSON.stringify(EDGE_ENDPOINT_SAMPLES.validateOrderPricing.samplePayload, null, 2)
  );
  const [runningEdgeFn, setRunningEdgeFn] = useState(false);
  const [edgeFnOutput, setEdgeFnOutput] = useState<Record<string, unknown> | null>(null);
  const [cronSchedules, setCronSchedules] = useState<CloudCronScheduleMap>({
    'hourly-expired-bookings': { enabled: false, lastRunAt: null, lastSummary: 'Never run' },
    'daily-revenue-summary': { enabled: true, lastRunAt: null, lastSummary: 'Never run' },
    'low-stock-alert': { enabled: true, lastRunAt: null, lastSummary: 'Never run' },
  });

  // Settings Tab State
  const [confirmDeletePermanent, setConfirmDeletePermanent] = useState(false);
  const [confirmDeleteCardSlug, setConfirmDeleteCardSlug] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Build merged project catalog across handoff, active prop, saved IndexedDB projects, and published apps
  const projectOptions = useMemo<SelectableProject[]>(() => {
    const map = new Map<string, SelectableProject>();
    if (handoffProject && handoffProject.appId) {
      map.set(handoffProject.appId, {
        id: handoffProject.appId,
        title: handoffProject.title || handoffProject.appId,
        description: handoffProject.description || '',
        compiledHtml: handoffProject.compiledHtml || undefined,
        frameworkHint: handoffProject.frameworkHint,
      });
    }
    const activeId = activeAppId || 'endlock-app';
    if (!map.has(activeId)) {
      map.set(activeId, {
        id: activeId,
        title: activeAppTitle || 'Current Active Project',
        description: activeAppDescription || '',
        compiledHtml: activeCompiledHtml || undefined,
      });
    }
    for (const s of savedProjects) {
      if (!map.has(s.projectId)) {
        map.set(s.projectId, {
          id: s.projectId,
          title: s.name || s.projectId,
          description: s.prompt || '',
        });
      }
    }
    for (const a of apps) {
      if (!map.has(a.appId)) {
        map.set(a.appId, {
          id: a.appId,
          title: a.title || a.slug,
          description: a.description || '',
          compiledHtml: a.compiledHtml || undefined,
        });
      }
    }
    return Array.from(map.values());
  }, [
    handoffProject,
    activeAppId,
    activeAppTitle,
    activeAppDescription,
    activeCompiledHtml,
    savedProjects,
    apps,
  ]);

  const selectedProject = useMemo(
    () => projectOptions.find((p) => p.id === selectedProjectId) || projectOptions[0],
    [projectOptions, selectedProjectId]
  );

  const inspectedAppId = selectedProject?.id || activeAppId || 'endlock-app';

  const activePublishedApp = useMemo(
    () =>
      apps.find((a) => a.appId === inspectedAppId) ||
      apps.find((a) => a.slug === projectConfig.customSlug) ||
      null,
    [apps, inspectedAppId, projectConfig.customSlug]
  );

  const activeSlug = useMemo(
    () =>
      sanitizeCloudSlug(
        activePublishedApp?.slug ||
          projectConfig.customSlug ||
          selectedProject?.title ||
          inspectedAppId
      ),
    [activePublishedApp?.slug, projectConfig.customSlug, selectedProject?.title, inspectedAppId]
  );

  const liveUrl = useMemo(() => buildLiveAppUrl(activeSlug), [activeSlug]);
  const liveRelativePath = useMemo(() => `/?live=${encodeURIComponent(activeSlug)}`, [activeSlug]);
  const qrMatrix = useMemo(() => (showQrBox ? buildQrMatrix(liveUrl) : []), [showQrBox, liveUrl]);

  const refreshApps = useCallback(async () => {
    setLoadingApps(true);
    try {
      const res = await listPublishedCloudApps(ownerId);
      setApps(res.apps);
    } finally {
      setLoadingApps(false);
    }
  }, [ownerId]);

  const refreshDb = useCallback(async () => {
    if (!inspectedAppId) return;
    setLoadingDb(true);
    try {
      const res = await fetchAppDbRecords(inspectedAppId, activeCollection);
      setDbRows(res.rows);
      setDbStats(res.stats);
      if (res.stats && res.stats.totalCount > 0) {
        unlockStudioBadge('master_builder');
      }
    } finally {
      setLoadingDb(false);
    }
  }, [inspectedAppId, activeCollection]);

  const refreshStorageQuota = useCallback(async () => {
    try {
      const q = await inspectVirtualCloudStorageQuota();
      setStorageQuota(q);
    } catch {
      // ignore storage estimate error
    }
  }, []);

  const populateSetupWizard = useCallback(
    (proj: SelectableProject | undefined, explicitCfg?: CloudProjectConfig) => {
      const targetId = proj?.id || activeAppId || 'endlock-app';
      const targetTitle = proj?.title || activeAppTitle || targetId;
      const cfg = explicitCfg || loadCloudProjectConfig(targetId, targetTitle);
      setSetupAppId(targetId);
      setSetupTitle(cfg.projectTitle || targetTitle);
      setSetupSlug(sanitizeCloudSlug(cfg.customSlug || targetTitle || targetId));
      setSetupFramework(proj?.frameworkHint || cfg.frameworkPreset || 'React + Vite');
      setSetupBuildCmd(cfg.buildCommand || 'npm run build');
      setSetupOutputDir(cfg.outputDir || 'dist');
      setSetupRootDir(cfg.rootDir || '/');
      setSetupVars(cfg.envVars || []);
      setSetupNewVarKey('');
      setSetupNewVarVal('');
      setErrorMsg(null);
      setStatusNotice(null);
    },
    [activeAppId, activeAppTitle]
  );

  // On Open: check handoff wizard flag, load apps & saved Studio projects
  useEffect(() => {
    if (!open) return;
    const latestHandoff = readLatestCloudHandoff();
    setHandoffProject(latestHandoff);
    const targetId = latestHandoff?.appId || activeAppId || 'endlock-app';
    setSelectedProjectId(targetId);
    setStatusNotice(null);
    setErrorMsg(null);
    setConfirmDeletePermanent(false);
    setConfirmClearCollection(false);

    if (latestHandoff?.openSetupWizard) {
      consumeCloudHandoffWizardFlag();
      const cfg = loadCloudProjectConfig(targetId, latestHandoff.title || targetId);
      populateSetupWizard(
        {
          id: targetId,
          title: latestHandoff.title || targetId,
          description: latestHandoff.description || '',
          compiledHtml: latestHandoff.compiledHtml,
          frameworkHint: latestHandoff.frameworkHint,
        },
        cfg
      );
      setCloudView('setup');
    } else {
      setCloudView('list');
    }

    void listSavedProjectSummaries()
      .then((list) => setSavedProjects(list))
      .catch(() => setSavedProjects([]));
    void refreshApps();
  }, [open, activeAppId, populateSetupWizard, refreshApps]);

  // Keep per-project config synchronized
  useEffect(() => {
    if (!open) return;
    const cfg = loadCloudProjectConfig(inspectedAppId, selectedProject?.title || inspectedAppId);
    setProjectConfig(cfg);
    setDomainSlugDraft(cfg.customSlug);
    setCustomDomainInput(cfg.customDomain || '');
    setRevealedVarIds({});
    setEditingVarId(null);
    setConfirmDeletePermanent(false);
    setConfirmClearCollection(false);
  }, [open, inspectedAppId, selectedProject?.title]);

  useEffect(() => {
    if (!open || cloudView !== 'dashboard') return;
    void refreshDb();
    void refreshStorageQuota();
  }, [open, cloudView, refreshDb, refreshStorageQuota]);

  useEffect(() => {
    if (!open || !showEdgeTools) return;
    void fetchCronSchedules(inspectedAppId).then((res) => {
      setCronSchedules(res.schedules);
    });
  }, [open, showEdgeTools, inspectedAppId]);

  // Live duplicate-name check during Step 2 Setup
  useEffect(() => {
    if (!open || cloudView !== 'setup') return;
    const rawTrimmed = setupSlug.trim();
    if (!rawTrimmed || rawTrimmed.length < 3) {
      setSlugCheckState('idle');
      setSlugCheckReason('');
      return;
    }
    let alive = true;
    setSlugCheckState('checking');
    const timer = window.setTimeout(() => {
      void checkCloudSlugAvailability(rawTrimmed, setupAppId, ownerId).then((res) => {
        if (!alive) return;
        if (res.available) {
          setSlugCheckState('available');
          setSlugCheckReason('');
        } else {
          setSlugCheckState('taken');
          setSlugCheckReason(res.reason || copy.duplicateErr);
        }
      });
    }, 180);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [open, cloudView, setupSlug, setupAppId, ownerId, copy.duplicateErr]);

  // Live duplicate-name check on Domains & Subdomain tab
  useEffect(() => {
    if (!open || cloudView !== 'dashboard' || activeTab !== 'domains') return;
    const clean = sanitizeCloudSlug(domainSlugDraft);
    if (!domainSlugDraft.trim() || clean === activeSlug) {
      setDomainSlugStatus('idle');
      return;
    }
    let alive = true;
    setDomainSlugStatus('checking');
    const timer = window.setTimeout(() => {
      void checkCloudSlugAvailability(clean, inspectedAppId, ownerId).then((res) => {
        if (!alive) return;
        setDomainSlugStatus(res.available ? 'available' : 'taken');
      });
    }, 180);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [open, cloudView, activeTab, domainSlugDraft, activeSlug, inspectedAppId, ownerId]);

  const updateConfig = useCallback(
    (updater: (prev: CloudProjectConfig) => CloudProjectConfig, targetId = inspectedAppId) => {
      setProjectConfig((prev) => {
        const next = updater(prev);
        persistCloudProjectConfig(targetId, next);
        const varsMap: Record<string, string> = {};
        for (const v of next.envVars) {
          if (v.key.trim()) varsMap[v.key.trim()] = v.value;
        }
        void saveProjectFile(targetId, '.endlock.env.json', JSON.stringify(varsMap, null, 2)).catch(
          () => {}
        );
        return next;
      });
    },
    [inspectedAppId]
  );

  const resolveHtmlForProject = async (proj: SelectableProject): Promise<string> => {
    if (proj.compiledHtml && proj.compiledHtml.trim().length > 40) {
      return proj.compiledHtml;
    }
    try {
      const vfsFiles = await loadProjectVfs(proj.id);
      if (vfsFiles && Object.keys(vfsFiles).length > 0) {
        return compileVfsToSrcDoc(vfsFiles, lang, 'clinical_slate_cobalt').srcDoc;
      }
      const session = await loadSessionSnapshot();
      if (session) {
        if (session.previewHtml && session.previewHtml.trim().length > 40) {
          return session.previewHtml;
        }
        if (session.files && Object.keys(session.files).length > 0) {
          return compileVfsToSrcDoc(session.files, lang, 'clinical_slate_cobalt').srcDoc;
        }
      }
    } catch {
      // fall through
    }
    const safeTitle = escapeUntrustedHtml(proj.title || proj.id);
    const safeDesc = escapeUntrustedHtml(proj.description || 'Hosted with Endlock Cloud');
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle}</title></head><body style="font-family:system-ui,sans-serif;padding:2rem;max-width:680px;margin:0 auto"><h1>${safeTitle}</h1><p>${safeDesc}</p></body></html>`;
  };

  // Step 3: Execute 4-stage build & deploy pipeline
  const runDeployPipeline = async (opts: {
    appId: string;
    title: string;
    description: string;
    slug: string;
    frameworkPreset: CloudFrameworkPreset;
    buildCommand: string;
    outputDir: string;
    rootDir: string;
    envVars: CloudEnvVarItem[];
    overrideCompiledHtml?: string;
    deployNote?: string;
  }) => {
    const cleanSlug = sanitizeCloudSlug(opts.slug);
    const commitSha = `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 6)}`.slice(
      0,
      10
    );
    const stages: DeployStageItem[] = [
      { id: 'init', label: 'Initializing (NODE_VERSION=20, CF_PAGES=1)', status: 'running' },
      { id: 'clone', label: `Cloning (CF_PAGES_COMMIT_SHA=${commitSha})`, status: 'pending' },
      { id: 'install', label: 'Installing (esbuild-wasm runtime modules)', status: 'pending' },
      { id: 'build', label: `Building (${opts.buildCommand || 'npm run build'})`, status: 'pending' },
      { id: 'deploy', label: 'Deploying (npx wrangler deploy)', status: 'pending' },
    ];
    setDeployStages(stages);
    setDeployLogs([
      `> Initializing Endlock Cloud CI/CD pipeline for "${opts.title}"`,
      `> env: NODE_VERSION=20 · CF_PAGES=1 · CF_PAGES_COMMIT_SHA=${commitSha}`,
      `> Root: ${opts.rootDir} · Build: ${opts.buildCommand} · Out: ${opts.outputDir}`,
    ]);
    setErrorMsg(null);
    setStatusNotice(null);
    setCloudView('deploying');

    const markStage = (idx: number, status: DeployStageItem['status'], ms?: number) => {
      setDeployStages((prev) =>
        prev.map((s, i) => {
          if (i === idx) return { ...s, status, ms };
          if (status === 'done' && i === idx + 1) return { ...s, status: 'running' };
          return s;
        })
      );
    };

    // Stage 1: Initializing & verifying unique subdomain
    const t0 = performance.now();
    const avail = await checkCloudSlugAvailability(cleanSlug, opts.appId, ownerId);
    if (!avail.available) {
      markStage(0, 'error');
      setDeployLogs((prev) => [...prev, `❌ Conflict: ${avail.reason || copy.duplicateErr}`]);
      setErrorMsg(avail.reason || copy.duplicateErr);
      setCloudView('setup');
      return;
    }
    await new Promise((r) => setTimeout(r, 140));
    markStage(0, 'done', Math.max(12, Math.round(performance.now() - t0)));
    setDeployLogs((prev) => [
      ...prev,
      `✓ Stage 1/5 ready · Route /?live=${cleanSlug} (${cleanSlug}.endlock.app) verified unique`,
    ]);

    // Stage 2: Cloning workspace snapshot
    const tClone = performance.now();
    await new Promise((r) => setTimeout(r, 130));
    markStage(1, 'done', Math.max(14, Math.round(performance.now() - tClone)));
    setDeployLogs((prev) => [
      ...prev,
      `✓ Stage 2/5 cloned · CF_PAGES_COMMIT_SHA=${commitSha} (${opts.frameworkPreset})`,
    ]);

    // Stage 3: Installing runtime modules
    const tInstall = performance.now();
    await new Promise((r) => setTimeout(r, 150));
    markStage(2, 'done', Math.max(16, Math.round(performance.now() - tInstall)));
    setDeployLogs((prev) => [
      ...prev,
      `✓ Stage 3/5 installed · esbuild-wasm, React 19 & isolated DB shims cached`,
    ]);

    // Stage 4: Building & provisioning DB/env config
    const t1 = performance.now();
    const projRef: SelectableProject = projectOptions.find((p) => p.id === opts.appId) || {
      id: opts.appId,
      title: opts.title,
      description: opts.description,
      compiledHtml: opts.overrideCompiledHtml,
    };
    const html =
      opts.overrideCompiledHtml && opts.overrideCompiledHtml.trim().length > 40
        ? opts.overrideCompiledHtml
        : await resolveHtmlForProject(projRef);

    const prevCfg = loadCloudProjectConfig(opts.appId, opts.title);
    const nextVer = (prevCfg.deployments?.length || 0) + 1;
    const deploymentEntry: CloudDeploymentEntry = {
      id: `dep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      versionLabel: `v${nextVer}`,
      slug: cleanSlug,
      createdAt: Date.now(),
      buildCommand: opts.buildCommand,
      outputDir: opts.outputDir,
      rootDir: opts.rootDir,
      frameworkPreset: opts.frameworkPreset,
      status: 'Success',
      compiledHtml: html,
      note: opts.deployNote || 'Production deployment',
    };
    const nextCfg: CloudProjectConfig = {
      ...prevCfg,
      projectTitle: opts.title,
      frameworkPreset: opts.frameworkPreset,
      buildCommand: opts.buildCommand,
      outputDir: opts.outputDir,
      rootDir: opts.rootDir,
      customSlug: cleanSlug,
      paused: false,
      envVars: opts.envVars,
      deployments: [deploymentEntry, ...(prevCfg.deployments || [])].slice(0, 12),
    };
    persistCloudProjectConfig(opts.appId, nextCfg);
    const varsMap: Record<string, string> = {};
    for (const item of opts.envVars) {
      if (item.key.trim()) varsMap[item.key.trim()] = item.value;
    }
    void saveProjectFile(opts.appId, '.endlock.env.json', JSON.stringify(varsMap, null, 2)).catch(
      () => {}
    );
    await new Promise((r) => setTimeout(r, 200));
    markStage(3, 'done', Math.max(22, Math.round(performance.now() - t1)));
    setDeployLogs((prev) => [
      ...prev,
      `✓ Stage 4/5 built · ${Math.max(1, Math.round(html.length / 1024))} KB bundle · ${opts.envVars.length} env var(s) synced`,
    ]);

    // Stage 5: Deploying live edge route
    const t3 = performance.now();
    const pubRes = await publishAppToCloud({
      appId: opts.appId,
      slug: cleanSlug,
      title: opts.title,
      description: opts.description,
      lang,
      ownerAccountId: ownerId,
      compiledHtml: html,
    });
    if (!pubRes.ok || !pubRes.app) {
      markStage(4, 'error');
      const errText = pubRes.error || 'Could not publish right now.';
      setDeployLogs((prev) => [...prev, `❌ Publish error: ${errText}`]);
      setErrorMsg(errText);
      setCloudView('setup');
      return;
    }

    markStage(4, 'done', Math.max(14, Math.round(performance.now() - t3)));
    setDeployLogs((prev) => [
      ...prev,
      `✓ Stage 5/5 deployed · Live at ${window.location.origin}/?live=${pubRes.app!.slug} (${deploymentEntry.versionLabel})`,
    ]);

    unlockStudioBadge('cloud_pioneer');
    setSelectedProjectId(opts.appId);
    setProjectConfig(nextCfg);
    setDomainSlugDraft(pubRes.app.slug);
    await refreshApps();
    await refreshDb();

    await new Promise((r) => setTimeout(r, 340));
    setStatusNotice(`Deployed ${deploymentEntry.versionLabel} · Live at /?live=${pubRes.app.slug}`);
    setActiveTab('overview');
    setCloudView('dashboard');
  };

  // 1-Ad Deploy Gate Countdown Timer (5s -> 0s, auto-proceeds cleanly at 0s)
  useEffect(() => {
    if (!pendingDeployPayload) return;
    if (adCountdown <= 0) {
      const autoTimer = window.setTimeout(() => {
        const nextJob = pendingDeployPayload;
        if (!nextJob) return;
        setPendingDeployPayload(null);
        void runDeployPipeline(nextJob);
      }, 320);
      return () => window.clearTimeout(autoTimer);
    }
    const tickTimer = window.setTimeout(() => {
      setAdCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(tickTimer);
  }, [pendingDeployPayload, adCountdown]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveAndDeployFromSetup = (e: React.FormEvent) => {
    e.preventDefault();
    if (slugCheckState === 'taken') {
      setErrorMsg(copy.duplicateErr);
      return;
    }
    const cleanSlug = sanitizeCloudSlug(setupSlug);
    const chosenProj = projectOptions.find((p) => p.id === setupAppId);
    // Open Step 3: 1-Ad Deploy Gate ($0 cost) before running the live deploy pipeline
    setAdCountdown(5);
    setPendingDeployPayload({
      appId: setupAppId,
      title: setupTitle.trim() || chosenProj?.title || cleanSlug,
      description: chosenProj?.description || '',
      slug: cleanSlug,
      frameworkPreset: setupFramework,
      buildCommand: setupBuildCmd.trim() || 'npm run build',
      outputDir: setupOutputDir.trim() || 'dist',
      rootDir: setupRootDir.trim() || '/',
      envVars: setupVars,
      overrideCompiledHtml: chosenProj?.compiledHtml,
      deployNote: 'Initial setup & deploy',
    });
  };

  const handleTriggerCelebratoryPublish = async () => {
    setPublishingCelebration(true);
    setErrorMsg(null);
    try {
      const title = projectConfig.projectTitle || selectedProject?.title || activeSlug;
      const html = await resolveHtmlForProject(
        selectedProject || {
          id: inspectedAppId,
          title,
          description: activePublishedApp?.description || '',
          compiledHtml: activePublishedApp?.compiledHtml,
        }
      );
      const res = await publishAppToCloud({
        appId: inspectedAppId,
        slug: activeSlug,
        title,
        description: selectedProject?.description || activePublishedApp?.description || '',
        lang,
        ownerAccountId: ownerId,
        compiledHtml: html,
        allowOverwriteSameApp: true,
      });
      if (!res.ok || !res.app) {
        setErrorMsg(res.error || 'Could not publish right now.');
        return;
      }
      if (projectConfig.paused) {
        updateConfig((prev) => ({ ...prev, paused: false }));
      }
      unlockStudioBadge('cloud_pioneer');
      await refreshApps();
      setStatusNotice(`Published live at /?live=${res.app.slug}`);
      setShowPublishCelebration(true);
    } finally {
      setPublishingCelebration(false);
    }
  };

  const handleHotPatchLiveSite = async () => {
    if (hotPatching) return;
    setHotPatching(true);
    setErrorMsg(null);
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      const title = projectConfig.projectTitle || selectedProject?.title || activeSlug;
      let html = '';
      try {
        const storedVfs = await loadProjectVfs(inspectedAppId);
        if (storedVfs && Object.keys(storedVfs).length > 0) {
          html = compileVfsToSrcDoc(storedVfs, lang, 'clinical_slate_cobalt').srcDoc;
        }
      } catch {
        // fallback below
      }
      if (!html.trim()) {
        html = await resolveHtmlForProject(
          selectedProject || {
            id: inspectedAppId,
            title,
            description: activePublishedApp?.description || '',
            compiledHtml: activePublishedApp?.compiledHtml,
          }
        );
      }
      const boosters = loadStoreBoostersConfig(inspectedAppId);
      const patchedHtml = injectStoreBoostersIntoHtml(html, boosters, {
        brandTitle: title,
        liveSlug: activeSlug,
        currencySymbol: '$',
      });
      const res = await publishAppToCloud({
        appId: inspectedAppId,
        slug: activeSlug,
        title,
        description: selectedProject?.description || activePublishedApp?.description || '',
        lang,
        ownerAccountId: ownerId,
        compiledHtml: patchedHtml,
        allowOverwriteSameApp: true,
      });
      if (!res.ok || !res.app) {
        setErrorMsg(res.error || 'Hot-patch failed.');
        return;
      }
      const elapsedSec = Math.max(
        0.1,
        Number((((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) / 1000).toFixed(2))
      );
      await refreshApps();
      setStatusNotice(`⚡ Live site updated in ${elapsedSec}s! (/?live=${res.app.slug})`);
    } finally {
      setHotPatching(false);
    }
  };

  const handleDownloadAppFormat = async (format: AppExportFormat) => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    setErrorMsg(null);
    try {
      const title = projectConfig.projectTitle || selectedProject?.title || activeSlug;
      const html = await resolveHtmlForProject(
        selectedProject || {
          id: inspectedAppId,
          title,
          description: activePublishedApp?.description || '',
          compiledHtml: activePublishedApp?.compiledHtml,
        }
      );
      const res = await exportAppInFormat({
        format,
        projectId: inspectedAppId,
        projectTitle: title,
        slug: activeSlug,
        compiledHtml: html,
      });
      setStatusNotice(`Saved ${res.filename} (${res.detail})`);
      setShowDownloadDropdown(false);
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleRedeployLatest = () => {
    const title = projectConfig.projectTitle || selectedProject?.title || activeSlug;
    void runDeployPipeline({
      appId: inspectedAppId,
      title,
      description: selectedProject?.description || activePublishedApp?.description || '',
      slug: activeSlug,
      frameworkPreset: projectConfig.frameworkPreset,
      buildCommand: projectConfig.buildCommand,
      outputDir: projectConfig.outputDir,
      rootDir: projectConfig.rootDir,
      envVars: projectConfig.envVars,
      overrideCompiledHtml: selectedProject?.compiledHtml,
      deployNote: 'Manual redeploy from Cloud Dashboard',
    });
  };

  const handleRollbackDeployment = (dep: CloudDeploymentEntry) => {
    const title = projectConfig.projectTitle || selectedProject?.title || activeSlug;
    void runDeployPipeline({
      appId: inspectedAppId,
      title,
      description: selectedProject?.description || activePublishedApp?.description || '',
      slug: activeSlug,
      frameworkPreset: dep.frameworkPreset,
      buildCommand: dep.buildCommand,
      outputDir: dep.outputDir,
      rootDir: dep.rootDir,
      envVars: projectConfig.envVars,
      overrideCompiledHtml: dep.compiledHtml || undefined,
      deployNote: `Rollback to ${dep.versionLabel}`,
    });
  };

  const handleUpdateSubdomain = async () => {
    const nextSlug = sanitizeCloudSlug(domainSlugDraft);
    if (!domainSlugDraft.trim() || nextSlug === activeSlug) return;
    if (domainSlugStatus === 'taken') {
      setErrorMsg(copy.duplicateErr);
      return;
    }
    setUpdatingDomain(true);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const avail = await checkCloudSlugAvailability(nextSlug, inspectedAppId, ownerId);
      if (!avail.available) {
        setDomainSlugStatus('taken');
        setErrorMsg(copy.duplicateErr);
        return;
      }
      const html = await resolveHtmlForProject(
        selectedProject || {
          id: inspectedAppId,
          title: projectConfig.projectTitle || activeSlug,
          description: '',
          compiledHtml: activePublishedApp?.compiledHtml,
        }
      );
      const oldSlug = activePublishedApp?.slug || activeSlug;
      const res = await publishAppToCloud({
        appId: inspectedAppId,
        slug: nextSlug,
        title: projectConfig.projectTitle || selectedProject?.title || nextSlug,
        description: selectedProject?.description || activePublishedApp?.description || '',
        lang,
        ownerAccountId: ownerId,
        compiledHtml: html,
      });
      if (!res.ok || !res.app) {
        setErrorMsg(res.error || 'Could not update subdomain.');
        return;
      }
      if (oldSlug && oldSlug !== nextSlug) {
        await unpublishCloudApp(oldSlug, ownerId);
      }
      updateConfig((prev) => ({ ...prev, customSlug: res.app!.slug }));
      setDomainSlugDraft(res.app.slug);
      setDomainSlugStatus('idle');
      setStatusNotice(`Subdomain updated to /?live=${res.app.slug}`);
      await refreshApps();
    } finally {
      setUpdatingDomain(false);
    }
  };

  const handleCopyUrl = async (slugToCopy: string) => {
    const url = buildLiveAppUrl(slugToCopy);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slugToCopy);
      window.setTimeout(() => setCopiedSlug(null), 1800);
    } catch {
      setStatusNotice(url);
    }
  };

  const handleAddEnvVar = () => {
    const cleanKey = newVarKey.trim().replace(/\s+/g, '_').toUpperCase();
    if (!cleanKey) return;
    const item: CloudEnvVarItem = {
      id: `var_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      key: cleanKey,
      value: newVarValue,
    };
    updateConfig((prev) => ({
      ...prev,
      envVars: [item, ...prev.envVars.filter((v) => v.key !== cleanKey)],
    }));
    setNewVarKey('');
    setNewVarValue('');
    setStatusNotice(`Saved variable ${cleanKey}`);
  };

  const handleSaveEditedVar = (id: string) => {
    const cleanKey = editVarKey.trim().replace(/\s+/g, '_').toUpperCase();
    if (!cleanKey) return;
    updateConfig((prev) => ({
      ...prev,
      envVars: prev.envVars.map((v) => (v.id === id ? { ...v, key: cleanKey, value: editVarValue } : v)),
    }));
    setEditingVarId(null);
    setStatusNotice(`Updated variable ${cleanKey}`);
  };

  const handleAddDbRow = async () => {
    setErrorMsg(null);
    try {
      const parsed = JSON.parse(newRowJson || '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setErrorMsg('Row data must be a valid JSON object.');
        return;
      }
      const res = await insertAppDbRecord(
        inspectedAppId,
        newRowCollection,
        parsed as Record<string, unknown>
      );
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not insert record.');
        return;
      }
      setShowAddRowDrawer(false);
      setStatusNotice(`Inserted row into ${newRowCollection}`);
      await refreshDb();
    } catch {
      setErrorMsg('Invalid JSON payload for new row.');
    }
  };

  const handleRunEdgeFn = async () => {
    setRunningEdgeFn(true);
    setErrorMsg(null);
    try {
      let parsed: Record<string, unknown> = {};
      if (edgePayloadJson.trim()) parsed = JSON.parse(edgePayloadJson) as Record<string, unknown>;
      const res = await callCloudFunction({
        appId: inspectedAppId,
        action: selectedEndpoint,
        payload: parsed,
      });
      setEdgeFnOutput(res);
      await refreshDb();
    } catch (err) {
      setEdgeFnOutput({
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid JSON payload.',
      });
    } finally {
      setRunningEdgeFn(false);
    }
  };

  const handleDeleteProjectPermanently = async () => {
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      const slugToDelete = activePublishedApp?.slug || activeSlug;
      const res = await deleteCloudProjectPermanently(slugToDelete, inspectedAppId, ownerId);
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not delete project.');
        return;
      }
      setConfirmDeletePermanent(false);
      setStatusNotice(`Deleted "${projectConfig.projectTitle || slugToDelete}" permanently.`);
      await refreshApps();
      setCloudView('list');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteCardProject = async (app: CloudPublishedApp) => {
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      const res = await deleteCloudProjectPermanently(app.slug, app.appId, ownerId);
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not delete project.');
        return;
      }
      setConfirmDeleteCardSlug(null);
      setStatusNotice(`Deleted "${app.title || app.slug}" permanently.`);
      await refreshApps();
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredDbRows = useMemo(() => {
    const q = dbSearch.trim().toLowerCase();
    if (!q) return dbRows;
    return dbRows.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.collection.toLowerCase().includes(q) ||
        JSON.stringify(r.data).toLowerCase().includes(q)
    );
  }, [dbRows, dbSearch]);

  if (!open) return null;

  // Full inline live runner overlay (tests ?live=<slug> cleanly inside iframe or preview modal)
  if (inlineLiveSlug) {
    return (
      <StandaloneLiveAppHost
        slug={inlineLiveSlug}
        lang={lang}
        onExitToStudio={() => setInlineLiveSlug(null)}
      />
    );
  }

  const wrapperCls = embedded
    ? 'flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F8FAFC] text-[#0F172A]'
    : 'fixed inset-0 z-[125] flex flex-col overflow-y-auto bg-[#F8FAFC] text-[#0F172A]';

  const BackArrowIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <section
      aria-label="Endlock Cloud Console"
      dir={layout.dir}
      style={{ fontFamily: layout.fontFamily }}
      className={wrapperCls}
    >
      {/* Top Cloud Navigation Header */}
      <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-900/15 bg-white px-4 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {cloudView === 'dashboard' || cloudView === 'setup' ? (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setStatusNotice(null);
                setCloudView('list');
              }}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
            >
              <span>{copy.backAllProjects}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
            >
              <BackArrowIcon size={14} />
              <span>{copy.backStudio}</span>
            </button>
          )}

          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7C3AED] text-white">
              <Cloud size={16} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {cloudView === 'dashboard' && editingHeaderTitle ? (
                  <input
                    type="text"
                    autoFocus
                    value={headerTitleDraft}
                    onChange={(e) => setHeaderTitleDraft(e.target.value)}
                    onBlur={() => {
                      const next = headerTitleDraft.trim();
                      if (next) {
                        updateConfig((prev) => ({ ...prev, projectTitle: next }));
                      }
                      setEditingHeaderTitle(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const next = headerTitleDraft.trim();
                        if (next) {
                          updateConfig((prev) => ({ ...prev, projectTitle: next }));
                        }
                        setEditingHeaderTitle(false);
                      } else if (e.key === 'Escape') {
                        setEditingHeaderTitle(false);
                      }
                    }}
                    className="w-44 rounded-lg border border-[#7C3AED] bg-white px-2 py-0.5 text-sm font-extrabold text-slate-900 outline-none sm:w-56"
                    aria-label="Edit project name"
                  />
                ) : (
                  <h1 className="flex min-w-0 items-center gap-1.5 truncate text-sm font-extrabold tracking-tight text-slate-900">
                    <span className="truncate">
                      {cloudView === 'dashboard'
                        ? projectConfig.projectTitle || activeSlug
                        : copy.cloudTitle}
                    </span>
                    {cloudView === 'dashboard' && (
                      <button
                        type="button"
                        onClick={() => {
                          setHeaderTitleDraft(projectConfig.projectTitle || activeSlug);
                          setEditingHeaderTitle(true);
                        }}
                        className="shrink-0 rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#7C3AED]"
                        aria-label="Rename project"
                        title="Rename project"
                      >
                        <Edit3 size={12} />
                      </button>
                    )}
                  </h1>
                )}
                {cloudView === 'dashboard' && (
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      projectConfig.paused ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    · {projectConfig.paused ? copy.statusPaused : copy.statusActive}
                  </span>
                )}
              </div>
              <p className="hidden truncate text-[11px] text-slate-500 sm:block">
                {cloudView === 'dashboard' ? liveRelativePath : copy.cloudSubtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {cloudView === 'dashboard' && (
            <a
              href={liveRelativePath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Globe size={13} />
              <span>Open Live Website</span>
              <ExternalLink size={11} />
            </a>
          )}
          <span className="hidden whitespace-nowrap font-mono text-xs font-semibold text-slate-600 md:inline">
            {accountId ? `ID #${accountId}` : 'Guest Cloud'}
          </span>
          <button
            type="button"
            onClick={() => setShowFounderLab(true)}
            className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED] sm:inline-flex"
          >
            <GraduationCap size={13} className="text-[#7C3AED]" />
            <span>Founder Lab</span>
          </button>

          {cloudView === 'dashboard' && (
            <>
              <button
                type="button"
                onClick={() => setShowStoreBoosters(true)}
                className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#7C3AED]/35 bg-[#7C3AED]/8 px-3 py-2 text-xs font-bold text-[#6D28D9] transition hover:border-[#7C3AED] hover:bg-[#7C3AED]/15 lg:inline-flex"
              >
                <Zap size={13} />
                <span>
                  Boosters ({boosterTick >= 0 ? countEnabledBoosters(loadStoreBoostersConfig(inspectedAppId)) : 0})
                </span>
              </button>

              <button
                type="button"
                disabled={hotPatching}
                onClick={() => void handleHotPatchLiveSite()}
                title="Incrementally compile & push updates to /?live= in under 1 second"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
              >
                {hotPatching ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Zap size={13} />
                )}
                <span className="hidden xl:inline">Hot-Patch (&lt; 1s)</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowDownloadDropdown((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
                >
                  <Download size={13} />
                  <span>Download</span>
                  <ChevronDown size={12} />
                </button>
                {showDownloadDropdown && (
                  <div className="absolute end-0 top-full z-40 mt-1.5 w-60 overflow-hidden rounded-xl border border-slate-900/15 bg-white p-1.5 shadow-lg">
                    <button
                      type="button"
                      disabled={Boolean(downloadingFormat)}
                      onClick={() => void handleDownloadAppFormat('zip')}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-bold text-slate-800 hover:bg-[#F8FAFC] hover:text-[#7C3AED]"
                    >
                      <Package size={14} className="shrink-0 text-[#7C3AED]" />
                      <span>Full Project (.ZIP)</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(downloadingFormat)}
                      onClick={() => void handleDownloadAppFormat('html')}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-bold text-slate-800 hover:bg-[#F8FAFC] hover:text-[#2563EB]"
                    >
                      <Globe size={14} className="shrink-0 text-[#2563EB]" />
                      <span>Standalone Single-File (.HTML)</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(downloadingFormat)}
                      onClick={() => void handleDownloadAppFormat('json')}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-xs font-bold text-slate-800 hover:bg-[#F8FAFC] hover:text-slate-900"
                    >
                      <FileCode2 size={14} className="shrink-0 text-slate-600" />
                      <span>Source Bundle (.JSON)</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={publishingCelebration}
                onClick={() => void handleTriggerCelebratoryPublish()}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#6D28D9] disabled:opacity-60"
              >
                {publishingCelebration ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Sparkles size={13} />
                )}
                <span>🎉 Publish</span>
              </button>
            </>
          )}
          {cloudView !== 'dashboard' && cloudView !== 'setup' && cloudView !== 'deploying' && (
            <button
              type="button"
              onClick={() => {
                populateSetupWizard(selectedProject);
                setCloudView('setup');
              }}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#6D28D9]"
            >
              <Rocket size={13} />
              <span>{copy.deployNewBtn}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Canvas */}
      <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 lg:px-8">
        {/* Notices & Errors */}
        {statusNotice && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
              <span>{statusNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-emerald-700 hover:text-emerald-950"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900">
            <span className="flex items-center gap-2">
              <AlertTriangle size={14} className="shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-rose-700 hover:text-rose-950"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* ==================== VIEW 1: CLOUD PROJECTS DIRECTORY ==================== */}
        {cloudView === 'list' && (
          <div className="space-y-5">
            {/* Quick Deploy Card for Active Studio Build */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-900/15 bg-white p-5">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Active Studio Workspace Build
                </p>
                <h2 className="truncate text-lg font-extrabold text-slate-900">
                  {selectedProject?.title || activeAppTitle || 'Endlock Project'}
                </h2>
                <p className="truncate text-xs text-slate-600">
                  Ready to deploy with unique subdomain routing, version rollback, and isolated
                  Endlock DB.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <select
                  aria-label="Choose Studio build"
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="max-w-[220px] rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#7C3AED]"
                >
                  {projectOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    populateSetupWizard(selectedProject);
                    setCloudView('setup');
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#6D28D9]"
                >
                  <Rocket size={14} />
                  <span>Configure & Deploy</span>
                </button>
              </div>
            </div>

            {/* Cloud Deployed Apps List */}
            <div className="rounded-2xl border border-slate-900/15 bg-white p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Cloud Projects</h2>
                  <p className="text-xs text-slate-500">
                    Click any project to manage Overview, Deployments, Domains, Database, Variables
                    & Settings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshApps()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                >
                  <RefreshCw size={12} className={loadingApps ? 'animate-spin' : ''} />
                  <span>Refresh</span>
                </button>
              </div>

              {loadingApps && apps.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                  <Loader2 size={15} className="animate-spin text-[#7C3AED]" />
                  <span>Loading Endlock Cloud projects...</span>
                </div>
              ) : apps.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-8 text-center">
                  <Cloud size={26} className="mx-auto text-[#7C3AED]" />
                  <h3 className="mt-3 text-sm font-extrabold text-slate-900">
                    {copy.noProjectsTitle}
                  </h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                    {copy.noProjectsSub}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      populateSetupWizard(selectedProject);
                      setCloudView('setup');
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white hover:bg-[#6D28D9]"
                  >
                    <Rocket size={13} />
                    <span>{copy.deployNewBtn}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {apps.map((app) => {
                    const cfg = loadCloudProjectConfig(app.appId, app.title);
                    const latestVer = cfg.deployments?.[0]?.versionLabel || 'v1';
                    const appLiveUrl = buildLiveAppUrl(app.slug);
                    return (
                      <div
                        key={app.slug}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-900/15 bg-white p-4 transition hover:border-[#7C3AED]/60"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-sm font-extrabold text-slate-900">
                                {cfg.projectTitle || app.title}
                              </h3>
                              <span
                                className={`font-mono text-[11px] font-bold ${
                                  cfg.paused ? 'text-amber-700' : 'text-emerald-700'
                                }`}
                              >
                                {cfg.paused ? copy.statusPaused : copy.statusActive}
                              </span>
                            </div>
                            <p className="mt-1 truncate font-mono text-xs text-[#2563EB]">
                              /?live={app.slug} · {app.slug}.endlock.app
                            </p>
                            <p className="mt-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
                              {cfg.frameworkPreset} · {latestVer} · {Number(app.requestCount || 0)}{' '}
                              requests · {formatShortDate(app.updatedAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProjectId(app.appId);
                              setActiveTab('overview');
                              setCloudView('dashboard');
                            }}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
                          >
                            <span>Manage Project</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setInlineLiveSlug(app.slug)}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                          >
                            <Play size={12} />
                            <span>{copy.previewRouteBtn}</span>
                          </button>

                          <a
                            href={appLiveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#2563EB] hover:text-[#2563EB]"
                          >
                            <ExternalLink size={12} />
                            <span>{copy.openLiveSite}</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => void handleCopyUrl(app.slug)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {copiedSlug === app.slug ? (
                              <Check size={12} className="text-emerald-600" />
                            ) : (
                              <Copy size={12} />
                            )}
                            <span>{copiedSlug === app.slug ? copy.copied : copy.copyLink}</span>
                          </button>

                          {confirmDeleteCardSlug === app.slug ? (
                            <div className="ml-auto inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingSettings}
                                onClick={() => void handleDeleteCardProject(app)}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                              >
                                <Trash2 size={12} />
                                <span>Confirm Delete</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCardSlug(null)}
                                className="inline-flex items-center whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                <span>{copy.cancelBtn}</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCardSlug(app.slug)}
                              title="Delete Project"
                              className="ml-auto inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 size={12} />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== VIEW 2: CLOUDFLARE-STYLE SETUP FORM ==================== */}
        {cloudView === 'setup' && (
          <form
            onSubmit={handleSaveAndDeployFromSetup}
            className="rounded-2xl border border-slate-900/15 bg-white p-6 space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{copy.setupHeading}</h2>
                <p className="mt-1 text-xs text-slate-600">{copy.setupSub}</p>
              </div>
              <span className="font-mono text-xs font-bold text-[#7C3AED]">
                Step 2 of 3 · Build & Subdomain Config
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Source Build Selection */}
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-800">Source Studio Build</span>
                <select
                  value={setupAppId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const chosen = projectOptions.find((p) => p.id === nextId);
                    populateSetupWizard(chosen);
                  }}
                  className="w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#7C3AED] focus:bg-white"
                >
                  {projectOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>

              {/* Display Name */}
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-800">Project Display Name</span>
                <input
                  type="text"
                  required
                  value={setupTitle}
                  onChange={(e) => setSetupTitle(e.target.value)}
                  placeholder="My Endlock App"
                  className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#7C3AED]"
                />
              </label>
            </div>

            {/* Unique Project Subdomain Name + Real-Time Duplicate Check */}
            <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="setup-subdomain-input" className="text-xs font-bold text-slate-900">
                  {copy.subdomainLabel}
                </label>
                {slugCheckState === 'checking' && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-500">
                    <Loader2 size={11} className="animate-spin" />
                    Checking availability...
                  </span>
                )}
                {slugCheckState === 'available' && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 size={12} />
                    {copy.availableOk}
                  </span>
                )}
                {slugCheckState === 'taken' && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                    <AlertTriangle size={12} />
                    {slugCheckReason || copy.duplicateErr}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center overflow-hidden rounded-lg border border-slate-900/15 bg-white focus-within:border-[#7C3AED]">
                  <span className="border-e border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">
                    /?live=
                  </span>
                  <input
                    id="setup-subdomain-input"
                    type="text"
                    required
                    value={setupSlug}
                    onChange={(e) => setSetupSlug(e.target.value)}
                    placeholder="my-cool-app"
                    className="w-full px-3 py-2 font-mono text-xs font-bold text-slate-900 outline-none"
                  />
                  <span className="hidden border-s border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-500 sm:inline">
                    .endlock.app
                  </span>
                </div>
              </div>

              {slugCheckState === 'taken' ? (
                <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                  ❌ {copy.duplicateErr}
                </div>
              ) : (
                <p className="font-mono text-[11px] text-slate-600">
                  Live URL preview:{' '}
                  <span className="font-bold text-[#2563EB]">
                    /?live={sanitizeCloudSlug(setupSlug)}
                  </span>{' '}
                  · {sanitizeCloudSlug(setupSlug)}.endlock.app
                </p>
              )}
            </div>

            {/* Framework & Build Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-800">{copy.frameworkLabel}</span>
                <select
                  value={setupFramework}
                  onChange={(e) => setSetupFramework(e.target.value as CloudFrameworkPreset)}
                  className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#7C3AED]"
                >
                  {FRAMEWORK_PRESETS.map((fw) => (
                    <option key={fw} value={fw}>
                      {fw}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-800">{copy.buildCmdLabel}</span>
                <input
                  type="text"
                  value={setupBuildCmd}
                  onChange={(e) => setSetupBuildCmd(e.target.value)}
                  className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-800">{copy.outputDirLabel}</span>
                <input
                  type="text"
                  value={setupOutputDir}
                  onChange={(e) => setSetupOutputDir(e.target.value)}
                  className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-800">{copy.rootDirLabel}</span>
                <input
                  type="text"
                  value={setupRootDir}
                  onChange={(e) => setSetupRootDir(e.target.value)}
                  className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                />
              </label>
            </div>

            {/* Collapsible Initial Environment Variables */}
            <div className="rounded-xl border border-slate-900/15 bg-white">
              <button
                type="button"
                onClick={() => setSetupVarsOpen((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-slate-900 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <KeyRound size={14} className="text-[#7C3AED]" />
                  <span>{copy.initialVarsToggle}</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    ({setupVars.length})
                  </span>
                </span>
                {setupVarsOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>

              {setupVarsOpen && (
                <div className="space-y-3 border-t border-slate-200 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={setupNewVarKey}
                      onChange={(e) => setSetupNewVarKey(e.target.value)}
                      placeholder="KEY (e.g. PUBLIC_API_URL)"
                      className="min-w-[160px] flex-1 rounded-lg border border-slate-900/15 px-3 py-1.5 font-mono text-xs outline-none focus:border-[#7C3AED]"
                    />
                    <input
                      type="text"
                      value={setupNewVarVal}
                      onChange={(e) => setSetupNewVarVal(e.target.value)}
                      placeholder="VALUE"
                      className="min-w-[180px] flex-1 rounded-lg border border-slate-900/15 px-3 py-1.5 font-mono text-xs outline-none focus:border-[#7C3AED]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const k = setupNewVarKey.trim().replace(/\s+/g, '_').toUpperCase();
                        if (!k) return;
                        setSetupVars((prev) => [
                          {
                            id: `sv_${Date.now().toString(36)}`,
                            key: k,
                            value: setupNewVarVal,
                          },
                          ...prev.filter((v) => v.key !== k),
                        ]);
                        setSetupNewVarKey('');
                        setSetupNewVarVal('');
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <Plus size={13} />
                      <span>Add</span>
                    </button>
                  </div>

                  {setupVars.length > 0 && (
                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {setupVars.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 font-mono">
                            <span className="font-bold text-slate-900">{v.key}</span>
                            <span className="mx-2 text-slate-400">=</span>
                            <span className="text-slate-600">{v.value}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSetupVars((prev) => prev.filter((item) => item.id !== v.id))
                            }
                            className="text-rose-600 hover:text-rose-800"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setCloudView('list')}
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-900/15 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={slugCheckState === 'taken' || slugCheckState === 'checking'}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#7C3AED] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#6D28D9] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Rocket size={14} />
                <span>{copy.saveAndDeploy}</span>
              </button>
            </div>
          </form>
        )}

        {/* ==================== VIEW 3: LIVE 4-STAGE BUILD & DEPLOY PROGRESS ==================== */}
        {cloudView === 'deploying' && (
          <div className="rounded-2xl border border-slate-900/15 bg-white p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7C3AED]/10 text-[#7C3AED]">
                <Loader2 size={20} className="animate-spin" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">{copy.deployingTitle}</h2>
                <p className="font-mono text-xs text-slate-500">
                  Target route: /?live={sanitizeCloudSlug(setupSlug || activeSlug)}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {deployStages.map((st, idx) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-900/15 bg-[#F8FAFC] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    {st.status === 'done' ? (
                      <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                    ) : st.status === 'running' ? (
                      <Loader2 size={16} className="shrink-0 animate-spin text-[#7C3AED]" />
                    ) : st.status === 'error' ? (
                      <AlertTriangle size={16} className="shrink-0 text-rose-600" />
                    ) : (
                      <div className="h-4 w-4 shrink-0 rounded-full border border-slate-300 bg-white" />
                    )}
                    <span className="text-xs font-bold text-slate-900">
                      {idx + 1}. {st.label}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                    {st.ms !== undefined ? `${st.ms}ms` : st.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-900/15 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-100">
              {deployLogs.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== VIEW 4: 6-TAB CLOUD PROJECT DASHBOARD ==================== */}
        {cloudView === 'dashboard' && (
          <div className="space-y-5">
            {/* Cloud Project Sections Strip */}
            <nav
              aria-label="Cloud project sections"
              className="flex items-center gap-2 overflow-x-auto rounded-xl border border-slate-900/15 bg-white p-2 shadow-xs"
            >
              {(
                [
                  { id: 'overview', label: copy.tabs.overview, icon: Globe },
                  { id: 'pro', label: 'Pro Console', icon: Shield },
                  { id: 'deployments', label: copy.tabs.deployments, icon: History },
                  { id: 'domains', label: copy.tabs.domains, icon: Link2 },
                  { id: 'database', label: copy.tabs.database, icon: Database },
                  { id: 'variables', label: copy.tabs.variables, icon: KeyRound },
                  { id: 'settings', label: copy.tabs.settings, icon: Settings },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? 'bg-[#7C3AED] text-white shadow-xs'
                        : 'text-slate-700 hover:bg-[#F8FAFC] hover:text-slate-900'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* ---------- PRO CONSOLE (PRODUCTION & PREVIEW BASE) ---------- */}
            {activeTab === 'pro' && (
              <CloudProConsoleTabs
                appId={inspectedAppId}
                projectTitle={projectConfig.projectTitle || activeSlug}
                activeSlug={activeSlug}
                deployments={projectConfig.deployments || []}
                onRedeploy={(env: CloudProEnvironment, opts) => {
                  void runDeployPipeline({
                    appId: inspectedAppId,
                    title: projectConfig.projectTitle || activeSlug,
                    description:
                      projectOptions.find((p) => p.id === inspectedAppId)?.description ||
                      'Hosted with Endlock Cloud',
                    slug: env === 'production' ? activeSlug : `${activeSlug}-preview`,
                    frameworkPreset: projectConfig.frameworkPreset,
                    buildCommand: opts.buildCommand,
                    outputDir: projectConfig.outputDir,
                    rootDir: opts.rootDir,
                    envVars: projectConfig.envVars,
                    deployNote:
                      env === 'production'
                        ? 'Production CI/CD deployment'
                        : 'Preview Base staging deployment',
                  });
                }}
                onRollbackDeployment={(deploymentId) => {
                  const found = (projectConfig.deployments || []).find(
                    (d) => d.id === deploymentId
                  );
                  if (found) handleRollbackDeployment(found);
                }}
                onDeleteProject={() => void handleDeleteProjectPermanently()}
              />
            )}

            {/* ---------- TAB 1: OVERVIEW ---------- */}
            {activeTab === 'overview' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                        Live Production Endpoint
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-slate-900">
                          {liveRelativePath}
                        </span>
                        <span className="font-mono text-xs text-slate-500">
                          ({activeSlug}.endlock.app)
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={publishingCelebration}
                        onClick={() => void handleTriggerCelebratoryPublish()}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#6D28D9] disabled:opacity-60"
                      >
                        <Sparkles size={13} />
                        <span>🎉 Publish</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleRedeployLatest}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-4 py-2 text-xs font-bold text-slate-900 transition hover:border-[#7C3AED] hover:text-[#7C3AED]"
                      >
                        <Rocket size={13} />
                        <span>{copy.redeployBtn}</span>
                      </button>
                    </div>
                  </div>

                  {/* Primary Action Bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(activeSlug)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-xs font-bold text-slate-900 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                    >
                      {copiedSlug === activeSlug ? (
                        <Check size={13} className="text-emerald-600" />
                      ) : (
                        <Copy size={13} />
                      )}
                      <span>{copiedSlug === activeSlug ? copy.copied : copy.copyLink}</span>
                    </button>

                    <a
                      href={liveRelativePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-xs font-bold text-slate-900 hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      <ExternalLink size={13} />
                      <span>{copy.openLiveSite}</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => setInlineLiveSlug(activeSlug)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-slate-900 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                    >
                      <Play size={13} className="text-[#7C3AED]" />
                      <span>Launch Full-Screen Live Host</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowQrBox((v) => !v)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-bold transition ${
                        showQrBox
                          ? 'border-[#7C3AED] bg-[#7C3AED]/10 text-[#7C3AED]'
                          : 'border-slate-900/15 bg-white text-slate-800 hover:border-[#7C3AED]'
                      }`}
                    >
                      <QrCode size={13} />
                      <span>{copy.qrShareBtn}</span>
                    </button>
                  </div>

                  {/* QR Code Share Drawer */}
                  {showQrBox && qrMatrix.length > 0 && (
                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4">
                      <svg
                        width={120}
                        height={120}
                        viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                        className="shrink-0 rounded-lg border border-slate-900/15 bg-white p-2"
                        aria-label="QR Code for Live App"
                      >
                        {qrMatrix.map((row, r) =>
                          row.map((dark, c) =>
                            dark ? (
                              <rect
                                key={`${r}-${c}`}
                                x={c}
                                y={r}
                                width={1}
                                height={1}
                                fill="#0F172A"
                              />
                            ) : null
                          )
                        )}
                      </svg>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-extrabold text-slate-900">
                          Scan QR to Open Live App
                        </p>
                        <p className="break-all font-mono text-[11px] text-[#2563EB]">{liveUrl}</p>
                        <p className="text-[11px] text-slate-500">
                          Runs in strict zero-trust sandbox with isolated Endlock DB sync.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3">
                      <p className="text-[11px] font-semibold text-slate-500">Status</p>
                      <p
                        className={`mt-1 text-sm font-extrabold ${
                          projectConfig.paused ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {projectConfig.paused ? copy.statusPaused : copy.statusActive}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3">
                      <p className="text-[11px] font-semibold text-slate-500">Live Requests</p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                        {Number(activePublishedApp?.requestCount || 0)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3">
                      <p className="text-[11px] font-semibold text-slate-500">Framework Preset</p>
                      <p className="mt-1 truncate text-xs font-extrabold text-slate-900">
                        {projectConfig.frameworkPreset}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3">
                      <p className="text-[11px] font-semibold text-slate-500">Latest Version</p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-[#7C3AED] tabular-nums">
                        {projectConfig.deployments?.[0]?.versionLabel || 'v1'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Personal Cloud Migration Bridge (PGlite -> Supabase/Neon) & Encrypted P2P Team Room */}
                <PersonalCloudAndTeamPanel appId={inspectedAppId} />
              </div>
            )}

            {/* ---------- TAB 2: DEPLOYMENTS ---------- */}
            {activeTab === 'deployments' && (
              <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">Deployment History</h2>
                    <p className="text-xs text-slate-500">
                      Every build creates an immutable snapshot you can preview or roll back to
                      instantly.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRedeployLatest}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#6D28D9]"
                  >
                    <Rocket size={13} />
                    <span>New Deployment</span>
                  </button>
                </div>

                {(!projectConfig.deployments || projectConfig.deployments.length === 0) ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
                    No deployment snapshots recorded yet. Click "New Deployment" to publish a
                    versioned snapshot.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-900/15">
                    {projectConfig.deployments.map((dep, idx) => (
                      <div
                        key={dep.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-[#7C3AED] tabular-nums">
                              {dep.versionLabel}
                            </span>
                            {idx === 0 && (
                              <span className="font-mono text-[11px] font-bold text-emerald-700">
                                · Current Live
                              </span>
                            )}
                            <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                              {formatShortDate(dep.createdAt)}
                            </span>
                          </div>
                          <p className="font-mono text-xs text-slate-700">
                            {dep.buildCommand} · {dep.frameworkPreset} · /?live={dep.slug}
                          </p>
                          {dep.note && <p className="text-[11px] text-slate-500">{dep.note}</p>}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-emerald-700">
                            {dep.status}
                          </span>
                          {dep.compiledHtml && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewHtmlModal({
                                  title: `${projectConfig.projectTitle} (${dep.versionLabel})`,
                                  html: dep.compiledHtml,
                                })
                              }
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#2563EB] hover:text-[#2563EB]"
                            >
                              <Eye size={12} />
                              <span>Preview</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRollbackDeployment(dep)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-[#7C3AED] hover:text-[#7C3AED]"
                          >
                            <RotateCcw size={12} />
                            <span>Rollback</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ---------- TAB 3: DOMAINS & SUBDOMAIN ---------- */}
            {activeTab === 'domains' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-4">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Unique Endlock Subdomain
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Rename your live route with instant duplicate-name protection.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex min-w-[260px] flex-1 items-center overflow-hidden rounded-lg border border-slate-900/15 bg-white focus-within:border-[#7C3AED]">
                      <span className="border-e border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-slate-500">
                        /?live=
                      </span>
                      <input
                        type="text"
                        value={domainSlugDraft}
                        onChange={(e) => setDomainSlugDraft(e.target.value)}
                        className="w-full px-3 py-2 font-mono text-xs font-bold text-slate-900 outline-none"
                      />
                      <span className="hidden border-s border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[11px] text-slate-500 sm:inline">
                        .endlock.app
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={
                        updatingDomain ||
                        domainSlugStatus === 'taken' ||
                        domainSlugStatus === 'checking' ||
                        sanitizeCloudSlug(domainSlugDraft) === activeSlug
                      }
                      onClick={() => void handleUpdateSubdomain()}
                      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                    >
                      {updatingDomain ? <Loader2 size={13} className="animate-spin" /> : null}
                      <span>Save Subdomain</span>
                    </button>
                  </div>

                  {domainSlugStatus === 'taken' && (
                    <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                      ❌ {copy.duplicateErr}
                    </div>
                  )}
                  {domainSlugStatus === 'available' && (
                    <p className="font-mono text-xs font-bold text-emerald-700">
                      ✓ {sanitizeCloudSlug(domainSlugDraft)} is available
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-4">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">Custom Domain</h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Attach your own domain and point DNS CNAME traffic to your Endlock Edge
                      target.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={customDomainInput}
                      onChange={(e) => setCustomDomainInput(e.target.value)}
                      placeholder="app.yourdomain.com"
                      className="min-w-[240px] flex-1 rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cleanHost = customDomainInput
                          .trim()
                          .toLowerCase()
                          .replace(/^https?:\/\//, '')
                          .replace(/\/.*$/, '');
                        updateConfig((prev) => ({ ...prev, customDomain: cleanHost }));
                        setCustomDomainInput(cleanHost);
                        setStatusNotice(
                          cleanHost
                            ? `Saved custom domain ${cleanHost}`
                            : 'Cleared custom domain'
                        );
                      }}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <Plus size={13} />
                      <span>Save Custom Domain</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-900/15 bg-[#F8FAFC]">
                    <table className="w-full text-start text-xs">
                      <thead className="border-b border-slate-200 bg-white text-[11px] font-bold text-slate-600">
                        <tr>
                          <th className="px-3 py-2 text-start">Type</th>
                          <th className="px-3 py-2 text-start">Name</th>
                          <th className="px-3 py-2 text-start">Target</th>
                          <th className="px-3 py-2 text-start">Proxy Status</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono text-xs text-slate-800">
                        <tr>
                          <td className="px-3 py-2.5 font-bold text-[#7C3AED]">CNAME</td>
                          <td className="px-3 py-2.5">
                            {projectConfig.customDomain || 'app.yourdomain.com'}
                          </td>
                          <td className="px-3 py-2.5 font-bold text-[#2563EB]">
                            {activeSlug}.endlock.app
                          </td>
                          <td className="px-3 py-2.5 text-emerald-700">Proxied (TLS Auto)</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ---------- TAB 4: DATABASE & STORAGE ---------- */}
            {activeTab === 'database' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Isolated window.endlockDB Tables
                      </h2>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">
                        Tenant: {inspectedAppId} · {dbStats.totalCount}/{dbStats.maxRecords} records ·{' '}
                        {dbStats.storage}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddRowDrawer((v) => !v)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
                      >
                        <Plus size={13} />
                        <span>Add Row</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void refreshDb()}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#7C3AED]"
                      >
                        <RefreshCw size={12} className={loadingDb ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                      </button>
                      <button
                        type="button"
                        disabled={dbRows.length === 0}
                        onClick={() => exportAppDbCsv(activeSlug, dbRows)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-45"
                      >
                        <Download size={12} />
                        <span>Export CSV</span>
                      </button>
                      {!confirmClearCollection ? (
                        <button
                          type="button"
                          disabled={dbRows.length === 0}
                          onClick={() => setConfirmClearCollection(true)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-45"
                        >
                          <Trash2 size={12} />
                          <span>Clear Table</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs">
                          <span className="font-bold text-rose-800">Confirm?</span>
                          <button
                            type="button"
                            onClick={async () => {
                              await clearAppDbCollection(inspectedAppId, activeCollection);
                              setConfirmClearCollection(false);
                              await refreshDb();
                            }}
                            className="font-bold text-rose-700 underline"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearCollection(false)}
                            className="text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Add Row Drawer */}
                  {showAddRowDrawer && (
                    <div className="space-y-3 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          Insert Record into Isolated Table
                        </span>
                        <select
                          value={newRowCollection}
                          onChange={(e) =>
                            setNewRowCollection(e.target.value as CloudCollectionName)
                          }
                          className="rounded-lg border border-slate-900/15 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900"
                        >
                          {CLOUD_COLLECTIONS.map((col) => (
                            <option key={col} value={col}>
                              {col}
                            </option>
                          ))}
                        </select>
                      </div>
                      <textarea
                        rows={4}
                        value={newRowJson}
                        onChange={(e) => setNewRowJson(e.target.value)}
                        className="w-full rounded-lg border border-slate-900/15 bg-white p-2.5 font-mono text-xs text-slate-900 outline-none focus:border-[#7C3AED]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddRowDrawer(false)}
                          className="rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAddDbRow()}
                          className="rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
                        >
                          Insert Row
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Collection Filter + Search */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['all', ...CLOUD_COLLECTIONS] as const).map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setActiveCollection(col)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                            activeCollection === col
                              ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                              : 'border-slate-900/15 bg-white text-slate-700 hover:border-[#7C3AED]'
                          }`}
                        >
                          {col}
                        </button>
                      ))}
                    </div>

                    <input
                      type="search"
                      value={dbSearch}
                      onChange={(e) => setDbSearch(e.target.value)}
                      placeholder="Filter rows by ID or JSON..."
                      className="min-w-[200px] rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  {/* Table Viewer */}
                  {filteredDbRows.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
                      No records in this collection yet. Use "Add Row" or trigger{' '}
                      <code>window.endlockDB.insert(...)</code> inside your live app.
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 rounded-xl border border-slate-900/15">
                      {filteredDbRows.map((row) => (
                        <div
                          key={row.id}
                          className="flex items-start justify-between gap-3 p-3 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 font-mono">
                              <span className="font-bold text-[#7C3AED]">{row.collection}</span>
                              <span className="text-slate-500">{row.id}</span>
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                {formatShortDate(row.updatedAt)}
                              </span>
                            </div>
                            <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-slate-700">
                              {JSON.stringify(row.data)}
                            </pre>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await removeAppDbRecord(inspectedAppId, row.id);
                              await refreshDb();
                            }}
                            title="Delete row"
                            className="shrink-0 text-rose-600 hover:text-rose-800"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 20TB Virtual Cloud Storage Usage */}
                <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <HardDrive size={16} className="text-[#2563EB]" />
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          20TB Virtual Cloud SSD Cache & Storage Quota
                        </h3>
                        <p className="text-xs text-slate-500">
                          Client-side CacheStorage SSD layer capped at 15% of free browser quota.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await clearVirtualCloudSsdCache();
                        await refreshStorageQuota();
                        setStatusNotice('Cleared Virtual Cloud SSD cache');
                      }}
                      className="rounded-lg border border-slate-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#7C3AED]"
                    >
                      Clear SSD Cache
                    </button>
                  </div>

                  {storageQuota && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3">
                        <p className="text-[11px] font-semibold text-slate-500">Cached Assets</p>
                        <p className="mt-1 font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                          {storageQuota.cachedEntries}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3">
                        <p className="text-[11px] font-semibold text-slate-500">SSD Used</p>
                        <p className="mt-1 font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                          {(storageQuota.estimatedSsdUsedBytes / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3">
                        <p className="text-[11px] font-semibold text-slate-500">Safe 15% Cap</p>
                        <p className="mt-1 font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                          {Math.round(storageQuota.safeBudgetBytes / (1024 * 1024))} MB
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3">
                        <p className="text-[11px] font-semibold text-slate-500">Health Guard</p>
                        <p className="mt-1 text-xs font-extrabold text-emerald-700">
                          {storageQuota.withinSafetyCap ? 'Within Safety Cap' : 'Near Cap'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Collapsible Edge Functions & Cron Jobs */}
                <div className="rounded-2xl border border-slate-900/15 bg-white">
                  <button
                    type="button"
                    onClick={() => setShowEdgeTools((v) => !v)}
                    className="flex w-full items-center justify-between px-5 py-3.5 text-xs font-extrabold text-slate-900 hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      <Terminal size={14} className="text-[#7C3AED]" />
                      <span>Edge Functions (/api/cloud-fn) & Scheduled Cron Automations</span>
                    </span>
                    {showEdgeTools ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  </button>

                  {showEdgeTools && (
                    <div className="space-y-4 border-t border-slate-200 p-5">
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <select
                              value={selectedEndpoint}
                              onChange={(e) => {
                                const ep = e.target.value as CloudEdgeEndpointId;
                                setSelectedEndpoint(ep);
                                setEdgePayloadJson(
                                  JSON.stringify(EDGE_ENDPOINT_SAMPLES[ep].samplePayload, null, 2)
                                );
                              }}
                              className="flex-1 rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 font-mono text-xs font-bold"
                            >
                              {(Object.keys(EDGE_ENDPOINT_SAMPLES) as CloudEdgeEndpointId[]).map(
                                (ep) => (
                                  <option key={ep} value={ep}>
                                    {ep}
                                  </option>
                                )
                              )}
                            </select>
                            <button
                              type="button"
                              disabled={runningEdgeFn}
                              onClick={() => void handleRunEdgeFn()}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
                            >
                              {runningEdgeFn ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Play size={12} />
                              )}
                              <span>Run</span>
                            </button>
                          </div>
                          <textarea
                            rows={5}
                            value={edgePayloadJson}
                            onChange={(e) => setEdgePayloadJson(e.target.value)}
                            className="w-full rounded-lg border border-slate-900/15 bg-[#F8FAFC] p-2.5 font-mono text-xs outline-none focus:border-[#7C3AED]"
                          />
                          {edgeFnOutput && (
                            <pre className="max-h-40 overflow-auto rounded-lg border border-slate-900/15 bg-slate-950 p-2.5 font-mono text-[11px] text-slate-100">
                              {JSON.stringify(edgeFnOutput, null, 2)}
                            </pre>
                          )}
                        </div>

                        <div className="space-y-2">
                          {CRON_JOB_CATALOG.map((job) => {
                            const st = cronSchedules[job.id];
                            return (
                              <div
                                key={job.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3"
                              >
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-bold text-slate-900">
                                    {job.id}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    {job.scheduleBadge} · {st?.lastSummary || 'Never run'}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const res = await updateCronSchedule(
                                        inspectedAppId,
                                        job.id,
                                        !st?.enabled
                                      );
                                      setCronSchedules(res.schedules);
                                    }}
                                    className={`rounded-md border px-2 py-1 text-[11px] font-bold ${
                                      st?.enabled
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                        : 'border-slate-300 bg-white text-slate-600'
                                    }`}
                                  >
                                    {st?.enabled ? 'Enabled' : 'Paused'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const out = await callCloudFunction({
                                        appId: inspectedAppId,
                                        action: 'scheduledCleanup',
                                        payload: { jobId: job.id },
                                      });
                                      if (out.schedules) {
                                        setCronSchedules(out.schedules as CloudCronScheduleMap);
                                      }
                                      setEdgeFnOutput(out);
                                    }}
                                    className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
                                  >
                                    Run Now
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ---------- TAB 5: VARIABLES & SECRETS ---------- */}
            {activeTab === 'variables' && (
              <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Environment Variables & Secrets
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Scoped strictly to this project and exposed at runtime via{' '}
                    <code>window.__ENDLOCK_ENV__</code> and <code>.endlock.env.json</code>. Platform
                    keys are never shared.
                  </p>
                </div>

                {/* Add Row */}
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3.5">
                  <input
                    type="text"
                    value={newVarKey}
                    onChange={(e) => setNewVarKey(e.target.value)}
                    placeholder="VARIABLE_KEY"
                    className="min-w-[160px] flex-1 rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs font-bold outline-none focus:border-[#7C3AED]"
                  />
                  <input
                    type="text"
                    value={newVarValue}
                    onChange={(e) => setNewVarValue(e.target.value)}
                    placeholder="Value"
                    className="min-w-[200px] flex-1 rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#7C3AED]"
                  />
                  <button
                    type="button"
                    onClick={handleAddEnvVar}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white hover:bg-[#6D28D9]"
                  >
                    <Plus size={13} />
                    <span>Add Variable</span>
                  </button>
                </div>

                {projectConfig.envVars.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
                    No environment variables defined for this project yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-900/15">
                    {projectConfig.envVars.map((item) => {
                      const revealed = Boolean(revealedVarIds[item.id]);
                      const isEditing = editingVarId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs"
                        >
                          {isEditing ? (
                            <div className="flex flex-1 flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={editVarKey}
                                onChange={(e) => setEditVarKey(e.target.value)}
                                className="min-w-[140px] flex-1 rounded-lg border border-slate-900/15 px-2.5 py-1.5 font-mono text-xs font-bold"
                              />
                              <input
                                type="text"
                                value={editVarValue}
                                onChange={(e) => setEditVarValue(e.target.value)}
                                className="min-w-[160px] flex-1 rounded-lg border border-slate-900/15 px-2.5 py-1.5 font-mono text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveEditedVar(item.id)}
                                className="rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingVarId(null)}
                                className="rounded-lg border border-slate-900/15 px-3 py-1.5 text-xs font-semibold text-slate-700"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="min-w-0 flex-1 font-mono">
                                <span className="font-bold text-slate-900">{item.key}</span>
                                <span className="mx-2 text-slate-400">=</span>
                                <span className="break-all text-slate-600">
                                  {revealed
                                    ? item.value || '""'
                                    : '•'.repeat(Math.min(18, Math.max(6, item.value.length)))}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedVarIds((prev) => ({
                                      ...prev,
                                      [item.id]: !prev[item.id],
                                    }))
                                  }
                                  title={revealed ? 'Hide value' : 'Reveal value'}
                                  className="rounded-lg border border-slate-900/15 bg-white p-1.5 text-slate-700 hover:border-[#7C3AED]"
                                >
                                  {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingVarId(item.id);
                                    setEditVarKey(item.key);
                                    setEditVarValue(item.value);
                                  }}
                                  title="Edit variable"
                                  className="rounded-lg border border-slate-900/15 bg-white p-1.5 text-slate-700 hover:border-[#2563EB]"
                                >
                                  <Edit3 size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateConfig((prev) => ({
                                      ...prev,
                                      envVars: prev.envVars.filter((v) => v.id !== item.id),
                                    }));
                                  }}
                                  title="Delete variable"
                                  className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ---------- TAB 6: PROJECT SETTINGS (4 CLOUDFLARE SUBSECTIONS) ---------- */}
            {activeTab === 'settings' && (
              <div className="space-y-4">
                {/* 1. General */}
                <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-4">
                  <h3 className="text-sm font-extrabold text-slate-900">1. General</h3>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-slate-700">
                        Project Display Title
                      </span>
                      <input
                        type="text"
                        value={projectConfig.projectTitle}
                        onChange={(e) =>
                          updateConfig((prev) => ({ ...prev, projectTitle: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#7C3AED]"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-bold text-slate-700">
                        Site Visibility
                      </span>
                      <div className="flex items-center gap-2">
                        {(['public', 'unlisted'] as const).map((vis) => (
                          <button
                            key={vis}
                            type="button"
                            onClick={() =>
                              updateConfig((prev) => ({ ...prev, visibility: vis }))
                            }
                            className={`flex-1 rounded-lg border px-3 py-2 text-xs font-bold capitalize transition ${
                              projectConfig.visibility === vis
                                ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                                : 'border-slate-900/15 bg-white text-slate-700 hover:border-[#7C3AED]'
                            }`}
                          >
                            {vis}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Build & Deployments */}
                <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-4">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    2. Build & Deployments
                  </h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-slate-700">Framework Preset</span>
                      <select
                        value={projectConfig.frameworkPreset}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            frameworkPreset: e.target.value as CloudFrameworkPreset,
                          }))
                        }
                        className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-xs font-semibold"
                      >
                        {FRAMEWORK_PRESETS.map((fw) => (
                          <option key={fw} value={fw}>
                            {fw}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-slate-700">Build Command</span>
                      <input
                        type="text"
                        value={projectConfig.buildCommand}
                        onChange={(e) =>
                          updateConfig((prev) => ({ ...prev, buildCommand: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-slate-700">Output Directory</span>
                      <input
                        type="text"
                        value={projectConfig.outputDir}
                        onChange={(e) =>
                          updateConfig((prev) => ({ ...prev, outputDir: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-slate-700">Root Directory</span>
                      <input
                        type="text"
                        value={projectConfig.rootDir}
                        onChange={(e) =>
                          updateConfig((prev) => ({ ...prev, rootDir: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </label>
                  </div>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-900/15 bg-[#F8FAFC] px-4 py-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Auto-Redeploy on Studio Save
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Automatically updates the live Endlock Cloud route whenever you save a
                        new Studio build.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={projectConfig.autoRedeployOnSave}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          autoRedeployOnSave: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#7C3AED]"
                    />
                  </label>
                </div>

                {/* 3. Runtime & Security */}
                <div className="rounded-2xl border border-slate-900/15 bg-white p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Shield size={15} className="text-[#2563EB]" />
                    <h3 className="text-sm font-extrabold text-slate-900">
                      3. Runtime & Security
                    </h3>
                  </div>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-900/15 bg-[#F8FAFC] px-4 py-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-slate-900">Zero-Trust Sandbox Shield</p>
                      <p className="text-[11px] text-slate-500">
                        Runs deployed builds inside an opaque origin sandbox with scoped parent
                        RPC tokens.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={projectConfig.zeroTrustShield}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, zeroTrustShield: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#7C3AED]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-900/15 bg-[#F8FAFC] px-4 py-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-slate-900">CORS / Origin Lock</p>
                      <p className="text-[11px] text-slate-500">
                        Restricts Edge API mutations strictly to trusted same-origin requests.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={projectConfig.corsOriginLock}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, corsOriginLock: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#7C3AED]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-900/15 bg-[#F8FAFC] px-4 py-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-slate-900">Auto-Heal Error Guard</p>
                      <p className="text-[11px] text-slate-500">
                        Falls back automatically to clean last-good builds if compilation fails.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={projectConfig.autoHealOnDeploy}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, autoHealOnDeploy: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#7C3AED]"
                    />
                  </label>
                </div>

                {/* 4. Danger Zone */}
                <div className="rounded-2xl border border-rose-300 bg-rose-50/40 p-5 space-y-4">
                  <h3 className="text-sm font-extrabold text-rose-900">4. Danger Zone</h3>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-900/15 bg-white p-4">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {projectConfig.paused ? 'Resume Live Site' : 'Pause / Unpublish Site'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Temporarily stops serving visitors on /?live={activeSlug} while preserving
                        your settings and DB.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextPaused = !projectConfig.paused;
                        updateConfig((prev) => ({ ...prev, paused: nextPaused }));
                        setStatusNotice(
                          nextPaused
                            ? `Site /?live=${activeSlug} is now paused.`
                            : `Site /?live=${activeSlug} is active again.`
                        );
                      }}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-bold ${
                        projectConfig.paused
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      <PauseCircle size={13} />
                      <span>
                        {projectConfig.paused ? 'Resume Live Site' : 'Pause / Unpublish Site'}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-white p-4">
                    <div>
                      <p className="text-xs font-bold text-rose-900">Delete Project Permanently</p>
                      <p className="text-[11px] text-rose-700">
                        Removes the published live route, Cloud configuration, variables, and
                        isolated DB records.
                      </p>
                    </div>

                    {!confirmDeletePermanent ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePermanent(true)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                      >
                        <Trash2 size={13} />
                        <span>Delete Project Permanently</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-rose-800">
                          Confirm permanent deletion?
                        </span>
                        <button
                          type="button"
                          disabled={savingSettings}
                          onClick={() => void handleDeleteProjectPermanently()}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          {savingSettings ? 'Deleting...' : 'Yes, Delete Forever'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePermanent(false)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Step 3: 1-Ad Deploy Gate Modal ($0 Cost) */}
      {pendingDeployPayload && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="deploy-ad-gate-title"
          className="fixed inset-0 z-[170] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-900/15 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="deploy-ad-gate-title"
                  className="text-base font-extrabold text-slate-900"
                >
                  🎬 Watch 1 Short Ad to Deploy Free
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  100% Free Forever ($0) edge hosting for{' '}
                  <span className="font-mono font-bold text-[#7C3AED]">
                    /?live={pendingDeployPayload.slug}
                  </span>
                </p>
              </div>
              <span className="font-mono text-sm font-extrabold text-[#2563EB] tabular-nums">
                {adCountdown}s
              </span>
            </div>

            <div className="rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Endlock $0 Cloud Sponsor Slot</span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {adCountdown > 0 ? `Ready in ${adCountdown}s...` : 'Ready!'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#7C3AED] transition-all duration-700"
                  style={{ width: `${((5 - adCountdown) / 5) * 100}%` }}
                />
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Your single 5-second sponsor view covers edge hosting, TLS, and isolated{' '}
                <code>window.endlockDB</code> tables at zero cost.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeployPayload(null)}
                className="rounded-lg border border-slate-900/15 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={adCountdown > 0}
                onClick={() => {
                  const job = pendingDeployPayload;
                  setPendingDeployPayload(null);
                  if (job) void runDeployPipeline(job);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#6D28D9] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Rocket size={13} />
                <span>{adCountdown > 0 ? `Deploying in ${adCountdown}s` : 'Continue Deploy'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Celebratory "🎉 Publish" Fireworks & Multi-Format Save Modal */}
      <PublishFireworksCanvas active={showPublishCelebration} />
      {showPublishCelebration && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="publish-celebration-title"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-900/15 bg-white p-6 shadow-2xl space-y-5">
            <div className="text-center space-y-2">
              <h2
                id="publish-celebration-title"
                className="text-xl font-extrabold tracking-tight text-slate-900"
              >
                🎆 Congrats, you made the dream! 🎆
              </h2>
              <p className="text-xs text-slate-600">
                Your app is now live for the world to open and explore.
              </p>
            </div>

            {/* Live Shareable URL */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-900/15 bg-[#F8FAFC] p-3.5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  Shareable Live Link
                </p>
                <p className="truncate font-mono text-xs font-extrabold text-slate-900">
                  {liveUrl}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyUrl(activeSlug)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-[#7C3AED]"
                >
                  {copiedSlug === activeSlug ? (
                    <Check size={12} className="text-emerald-600" />
                  ) : (
                    <Copy size={12} />
                  )}
                  <span>{copiedSlug === activeSlug ? copy.copied : copy.copyLink}</span>
                </button>
                <a
                  href={liveRelativePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#6D28D9]"
                >
                  <ExternalLink size={12} />
                  <span>Open</span>
                </a>
              </div>
            </div>

            {/* Device Save Prompt + 3 Export Formats */}
            <div className="space-y-3 border-t border-slate-200 pt-4">
              <p className="text-center text-sm font-bold text-slate-900">
                Would you like to save your app to your device?
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={Boolean(downloadingFormat)}
                  onClick={() => void handleDownloadAppFormat('zip')}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-900/15 bg-white p-3 text-center transition hover:border-[#7C3AED] hover:bg-[#F8FAFC]"
                >
                  <Package size={18} className="text-[#7C3AED]" />
                  <span className="text-xs font-extrabold text-slate-900">Full Project</span>
                  <span className="font-mono text-[11px] font-semibold text-slate-500">.ZIP</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(downloadingFormat)}
                  onClick={() => void handleDownloadAppFormat('html')}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-900/15 bg-white p-3 text-center transition hover:border-[#2563EB] hover:bg-[#F8FAFC]"
                >
                  <Globe size={18} className="text-[#2563EB]" />
                  <span className="text-xs font-extrabold text-slate-900">Standalone</span>
                  <span className="font-mono text-[11px] font-semibold text-slate-500">.HTML</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(downloadingFormat)}
                  onClick={() => void handleDownloadAppFormat('json')}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-900/15 bg-white p-3 text-center transition hover:border-[#7C3AED] hover:bg-[#F8FAFC]"
                >
                  <FileCode2 size={18} className="text-slate-700" />
                  <span className="text-xs font-extrabold text-slate-900">Source Bundle</span>
                  <span className="font-mono text-[11px] font-semibold text-slate-500">.JSON</span>
                </button>
              </div>
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setShowPublishCelebration(false)}
                className="rounded-lg border border-slate-900/15 bg-white px-5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                No, Thanks
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Snapshot Preview Modal (for Deployments tab) */}
      {previewHtmlModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[160] flex flex-col bg-slate-950/75 p-4 backdrop-blur-xs"
        >
          <div className="flex items-center justify-between rounded-t-2xl border border-slate-900/15 bg-white px-4 py-2.5">
            <span className="text-xs font-extrabold text-slate-900">{previewHtmlModal.title}</span>
            <button
              type="button"
              onClick={() => setPreviewHtmlModal(null)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-900/15 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <X size={13} />
              <span>Close Preview</span>
            </button>
          </div>
          <iframe
            title={previewHtmlModal.title}
            sandbox="allow-scripts allow-forms allow-modals allow-popups"
            srcDoc={previewHtmlModal.html}
            className="w-full flex-1 rounded-b-2xl border border-t-0 border-slate-900/15 bg-white"
          />
        </div>
      )}

      <FounderLabModal
        open={showFounderLab}
        projectTitle={projectConfig.projectTitle || activeSlug || 'My Endlock App'}
        liveUrl={liveRelativePath}
        onClose={() => setShowFounderLab(false)}
      />

      <StoreBoostersModal
        open={showStoreBoosters}
        projectId={inspectedAppId}
        projectTitle={projectConfig.projectTitle || activeSlug || 'My Endlock App'}
        onClose={() => setShowStoreBoosters(false)}
        onConfigSaved={() => setBoosterTick((n) => n + 1)}
      />
    </section>
  );
};
