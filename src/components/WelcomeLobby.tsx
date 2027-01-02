import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bot,
  Cloud,
  Dices,
  FolderOpen,
  FolderUp,
  Globe,
  Home,
  KeyRound,
  Layers,
  Loader2,
  Settings,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { StudioBadgesModal } from '@/components/StudioBadgesModal';
import { StudioSettingsModal } from '@/components/StudioSettingsModal';
import {
  STUDIO_LANG_CODES,
  STUDIO_LOCALE_META,
  getScriptLayoutStyle,
  type StudioLangCode,
} from '@/services/i18nEngine';
import {
  deleteProjectAssets,
  deleteProjectVfs,
  listSavedProjectSummaries,
  type StoredProjectSummary,
} from '@/services/indexedDbVfs';
import {
  isOpenRouterConnected,
  startOpenRouterPkceLogin,
} from '@/services/openRouterAuth';
import {
  getOrCreateAccountForEmail,
  loadLocalAccount,
} from '@/services/studioAccountEngine';
import {
  extractDroppedEntries,
  importUniversalFiles,
  type UniversalInputEntry,
} from '@/services/universalFileImporter';
import { unlockStudioBadge, useStudioBadges } from '@/services/studioBadgesEngine';

export interface WelcomeLobbyProps {
  lang: StudioLangCode;
  onChangeLang: (nextLang: StudioLangCode) => void;
  onStartIdea: (prompt: string) => void;
  onRandomIdea: () => void;
  onAutonomousBuild: (prompt: string) => void;
  onOpenProject: (projectId: string) => void;
  onOpenStudio: () => void;
  onOpenCloud: () => void;
}

const STARTER_INSPIRATIONS: Array<{
  id: string;
  labelEn: string;
  labelAr: string;
  labelTr: string;
  promptEn: string;
  promptAr: string;
  promptTr: string;
}> = [
  {
    id: 'starter-cafe',
    labelEn: 'Specialty Roastery & QR Menu',
    labelAr: 'مقهى مختص وقائمة QR',
    labelTr: 'Kahve Mağazası & QR Menü',
    promptEn:
      'Build a specialty coffee roastery storefront with grind selector, live shopping cart, QR table menu, and Owner Revenue Dashboard saved via window.endlockDB.',
    promptAr:
      'ابنِ متجر قهوة مختصة مع اختيار الطحن وسلة تسوق فورية وقائمة طاولة QR ولوحة تحكم للمالك محفوظة عبر window.endlockDB.',
    promptTr:
      'Öğütme seçicili, canlı sepetli, QR masa menülü ve window.endlockDB yönetici panelli özel kahve mağazası oluştur.',
  },
  {
    id: 'starter-crm',
    labelEn: 'Client CRM & Invoice Studio',
    labelAr: 'إدارة العملاء والفواتير',
    labelTr: 'Müşteri CRM & Fatura',
    promptEn:
      'Build a clean freelancer CRM and invoice builder with Kanban deal pipeline, client contacts, printable invoices, and cashflow charts persisted in window.endlockDB.',
    promptAr:
      'ابنِ نظام CRM للمستقلين مع لوحة Kanban للصفقات وإدارة العملاء وفواتير قابلة للطباعة ورسوم التدفق النقدي عبر window.endlockDB.',
    promptTr:
      'Kanban satış panolu, müşteri rehberli, yazdırılabilir faturalı ve nakit akışı grafikli CRM uygulaması oluştur.',
  },
  {
    id: 'starter-booking',
    labelEn: 'Clinic & Studio Booking App',
    labelAr: 'تطبيق حجوزات ومواعيد',
    labelTr: 'Randevu & Rezervasyon',
    promptEn:
      'Build a calm appointment booking platform with service picker, live time-slot calendar, guest confirmation receipt, and Owner Schedule Dashboard via window.endlockDB.',
    promptAr:
      'ابنِ منصة حجز مواعيد هادئة مع اختيار الخدمات وتقويم الأوقات المتاحة وإيصال حجز للضيوف ولوحة إدارة الجدول عبر window.endlockDB.',
    promptTr:
      'Hizmet seçici, canlı takvim, misafir onay makbuzu ve yönetici program panelli randevu uygulaması oluştur.',
  },
  {
    id: 'starter-game',
    labelEn: '60 FPS Rooftop Arcade Runner',
    labelAr: 'لعبة توصيل سريعة 60 إطار',
    labelTr: '60 FPS Arcade Koşu Oyunu',
    promptEn:
      'Build a playable 60 FPS 2D rooftop delivery arcade game with smooth jump and dash physics, combo multipliers, Web Audio sound effects, mobile touch controls, and a leaderboard.',
    promptAr:
      'ابنِ لعبة توصيل سريعة بسرعة 60 إطار مع قفز واندفاع ومضاعفات كومبو ومؤثرات صوتية وتحكم لمسي ولوحة متصدرين.',
    promptTr:
      'Akıcı zıplama, atılma fiziği, kombo çarpanı, ses efektleri, dokunmatik kontroller ve skor tablolu 60 FPS 2D oyun oluştur.',
  },
];

function formatRelativeTime(timestamp: number, lang: StudioLangCode): string {
  const diffMs = Math.max(0, Date.now() - timestamp);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) {
    if (lang === 'ar' || lang === 'ur') return 'الآن';
    if (lang === 'tr') return 'Az önce';
    return 'Just now';
  }
  if (mins < 60) {
    if (lang === 'ar' || lang === 'ur') return `قبل ${mins} د`;
    if (lang === 'tr') return `${mins} dk önce`;
    return `${mins}m ago`;
  }
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {
    if (lang === 'ar' || lang === 'ur') return `قبل ${hrs} س`;
    if (lang === 'tr') return `${hrs} sa önce`;
    return `${hrs}h ago`;
  }
  const days = Math.floor(hrs / 24);
  if (lang === 'ar' || lang === 'ur') return `قبل ${days} ي`;
  if (lang === 'tr') return `${days} gün önce`;
  return `${days}d ago`;
}

export const WelcomeLobby: React.FC<WelcomeLobbyProps> = ({
  lang,
  onChangeLang,
  onStartIdea,
  onRandomIdea,
  onAutonomousBuild,
  onOpenProject,
  onOpenStudio,
  onOpenCloud,
}) => {
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);
  const isRtl = lang === 'ar' || lang === 'ur';
  const isTr = lang === 'tr';

  const [lobbyView, setLobbyView] = useState<'home' | 'projects'>('home');
  const [ideaInput, setIdeaInput] = useState<string>('');
  const [projects, setProjects] = useState<StoredProjectSummary[]>([]);
  const [loadingProjects, setLoadingProjects] = useState<boolean>(true);
  const [connected, setConnected] = useState<boolean>(() => isOpenRouterConnected());
  const [accountId, setAccountId] = useState<string | null>(() => loadLocalAccount()?.accountId || null);
  const [showEmailForm, setShowEmailForm] = useState<boolean>(false);
  const [emailInput, setEmailInput] = useState<string>('');
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showBadgesModal, setShowBadgesModal] = useState<boolean>(false);
  const { unlockedCount: badgeUnlockedCount, totalCount: badgeTotalCount } = useStudioBadges();
  const [isDraggingFiles, setIsDraggingFiles] = useState<boolean>(false);
  const [importingFiles, setImportingFiles] = useState<boolean>(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const dragDepthRef = React.useRef<number>(0);
  const filePickerRef = React.useRef<HTMLInputElement | null>(null);
  const folderPickerRef = React.useRef<HTMLInputElement | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);

  const handleConfirmDeleteProject = async (projectId: string) => {
    setDeletingProjectId(projectId);
    try {
      await deleteProjectVfs(projectId);
      await deleteProjectAssets(projectId).catch(() => {});
      try {
        if (localStorage.getItem('endlock_active_project_id') === projectId) {
          localStorage.removeItem('endlock_active_project_id');
        }
      } catch {
        // ignore storage errors
      }
      setProjects((prev) => prev.filter((p) => p.projectId !== projectId));
      setConfirmDeleteId(null);
    } finally {
      setDeletingProjectId(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setLoadingProjects(true);
    void listSavedProjectSummaries()
      .then((list) => {
        if (!cancelled) {
          setProjects(list);
          if (list.length >= 5) {
            unlockStudioBadge('master_builder');
          }
        }
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lobbyView]);

  const copy = useMemo(() => {
    if (isRtl) {
      return {
        freeBadge: 'مجاني 100% بالكامل — للأبد ($0)',
        headline: 'حوّل أي فكرة إلى تطبيق أو لعبة حية.',
        subhead:
          'صف ما تريد بناءه بلغة بسيطة. يتولى Endlock Studio المعمارية والبرمجة والاختبار والنشر الفوري على Endlock Cloud بدون أي رسوم.',
        placeholder: 'صف الفكرة التي تريد بناءها...',
        startBtn: 'ابدأ البناء',
        randomBtn: 'فكرة عشوائية',
        aiBuildBtn: 'دع الذكاء يبنيها',
        startersLabel: 'أفكار سريعة للانطلاق',
        projectsTitle: 'المشاريع',
        projectsSubtitle: 'تابع عملك فوراً من نفس النقطة التي توقفت عندها.',
        backBtn: 'رجوع',
        continueBtn: 'متابعة البناء',
        emptyTitle: 'لا توجد مشاريع محفوظة بعد',
        emptySub: 'ارجع إلى الرئيسية واكتب فكرة أو جرّب "فكرة عشوائية" لإنشاء أول مشروع لك.',
        navLobby: 'الرئيسية',
        navStudio: 'Endlock Studio',
        navCloud: 'Endlock Cloud',
        connectBtn: 'ربط',
        connectedLabel: 'متصل',
        emailPlaceholder: 'بريدك الإلكتروني للحصول على رقم مزامنة 5 خانات',
        saveEmailBtn: 'حفظ',
        filesWord: 'ملفات',
        settingsBtn: 'الإعدادات',
        importBtn: 'استيراد أي ملفات / .ZIP',
        importFolderBtn: 'استيراد مجلد',
        dropHint: 'أسقط أي ملفات أو مجلدات أو .ZIP أو .HTML هنا — قبول 100% لجميع الصيغ',
        importingLabel: 'جاري الاستيراد...',
      };
    }
    if (isTr) {
      return {
        freeBadge: '%100 Tamamen Ücretsiz — Sonsuza Kadar ($0)',
        headline: 'Her fikri canlı bir uygulamaya veya oyuna dönüştür.',
        subhead:
          'Aklındaki fikri sade bir dille yaz. Endlock Studio mimariyi, kodlamayı, otomatik testi ve Endlock Cloud yayınını ücretsiz üstlenir.',
        placeholder: 'İnşa etmek istediğin fikri yaz...',
        startBtn: 'İnşaya Başla',
        randomBtn: 'Rastgele Fikir',
        aiBuildBtn: 'AI İnşa Etsin',
        startersLabel: 'Hızlı başlangıç fikirleri',
        projectsTitle: 'Projeler',
        projectsSubtitle: 'Kaldığın yerden doğrudan Endlock Studio içinde devam et.',
        backBtn: 'Geri',
        continueBtn: 'Devam Et',
        emptyTitle: 'Henüz kayıtlı proje yok',
        emptySub: 'Ana sayfaya dönüp bir fikir yaz veya "Rastgele Fikir" ile ilk projeni başlat.',
        navLobby: 'Lobi',
        navStudio: 'Endlock Studio',
        navCloud: 'Endlock Cloud',
        connectBtn: 'Bağlan',
        connectedLabel: 'Bağlı',
        emailPlaceholder: '5 haneli senkron ID için e-posta',
        saveEmailBtn: 'Kaydet',
        filesWord: 'dosya',
        settingsBtn: 'Ayarlar',
        importBtn: 'Dosya / .ZIP İçe Aktar',
        importFolderBtn: 'Klasör İçe Aktar',
        dropHint: 'Herhangi bir dosya, klasör, .ZIP veya .HTML sürükleyip bırakın — sıfır ret',
        importingLabel: 'İçe aktarılıyor...',
      };
    }
    return {
      freeBadge: '100% Totally Free — Forever ($0)',
      headline: 'Turn any idea into a live app or game.',
      subhead:
        'Describe what you want in plain language. Endlock Studio designs, builds, click-tests, and hosts it on Endlock Cloud with zero fees.',
      placeholder: 'Describe the idea you want to build...',
      startBtn: 'Start Building',
      randomBtn: 'Random Idea',
      aiBuildBtn: 'Make the AI Build the Idea',
      startersLabel: 'Starter inspiration',
      projectsTitle: 'Projects',
      projectsSubtitle: 'Pick up right where you left off inside Endlock Studio.',
      backBtn: 'Back',
      continueBtn: 'Continue Building',
      emptyTitle: 'No saved projects yet',
      emptySub: 'Head back to describe an idea or try Random Idea to create your first project.',
      navLobby: 'Lobby',
      navStudio: 'Endlock Studio',
      navCloud: 'Endlock Cloud',
      connectBtn: 'Connect',
      connectedLabel: 'Connected',
      emailPlaceholder: 'Enter email for a 5-digit Sync ID',
      saveEmailBtn: 'Save',
      filesWord: 'files',
      settingsBtn: 'Settings',
      importBtn: 'Import Any Files / .ZIP',
      importFolderBtn: 'Import Folder',
      dropHint: 'Drop literally any file, folder, .ZIP, .HTML, 3D .GLB, or media — zero rejections',
      importingLabel: 'Importing files...',
    };
  }, [isRtl, isTr]);

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = ideaInput.trim();
    if (!clean) {
      onOpenStudio();
      return;
    }
    onStartIdea(clean);
  };

  const handleSaveEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailInput.trim();
    if (!clean || !clean.includes('@')) return;
    const profile = getOrCreateAccountForEmail(clean, lang);
    setAccountId(profile.accountId);
    setEmailFeedback(`ID #${profile.accountId}`);
    setShowEmailForm(false);
    setEmailInput('');
  };

  const openHome = () => {
    setLobbyView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const runUniversalImport = async (inputEntries: Array<File | UniversalInputEntry>) => {
    if (importingFiles || inputEntries.length === 0) return;
    setImportingFiles(true);
    setImportFeedback(null);
    try {
      const res = await importUniversalFiles({ inputFiles: inputEntries });
      setImportFeedback(res.summaryText);
      const updatedList = await listSavedProjectSummaries();
      setProjects(updatedList);
      onOpenProject(res.projectId);
    } catch {
      setImportFeedback('Could not unpack that item — try individual files or a clean .zip.');
    } finally {
      setImportingFiles(false);
    }
  };

  const handleLobbyDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleLobbyDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleLobbyDragLeave = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleLobbyDrop = async (e: React.DragEvent) => {
    if (!e.dataTransfer) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const entries = await extractDroppedEntries(e.dataTransfer);
    if (entries.length > 0) {
      await runUniversalImport(entries);
    }
  };

  return (
    <div
      dir={layout.dir}
      style={{ fontFamily: layout.fontFamily }}
      onDragEnter={handleLobbyDragEnter}
      onDragOver={handleLobbyDragOver}
      onDragLeave={handleLobbyDragLeave}
      onDrop={(e) => void handleLobbyDrop(e)}
      className="relative flex min-h-screen w-full flex-col bg-[#F8FAFC] text-[#0F172A]"
    >
      {/* Hidden Zero-Rejection File & Folder Inputs (NO accept filter) */}
      <input
        ref={filePickerRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.target.files || []);
          e.target.value = '';
          if (picked.length > 0) void runUniversalImport(picked);
        }}
      />
      <input
        ref={folderPickerRef}
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.target.files || []);
          e.target.value = '';
          if (picked.length > 0) void runUniversalImport(picked);
        }}
      />

      {isDraggingFiles && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 backdrop-blur-[2px]">
          <div className="mx-4 max-w-md rounded-2xl border-2 border-dashed border-[#7C3AED] bg-white px-8 py-7 text-center shadow-xl">
            <Upload size={28} className="mx-auto mb-2.5 text-[#7C3AED]" />
            <p className="text-sm font-bold text-slate-900">{copy.importBtn}</p>
            <p className="mt-1 text-xs text-slate-600">{copy.dropHint}</p>
          </div>
        </div>
      )}
      {/* Clean 3-Zone Top Navigation Header (Projects button sits on the right side; mirrored left in RTL) */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-5 backdrop-blur-md lg:px-10">
        {/* Zone 1: Single-line Wordmark */}
        <button
          type="button"
          onClick={openHome}
          className="shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-slate-900"
        >
          Endlock Studio
        </button>

        {/* Zone 2: Primary Top-Level Navigation */}
        <nav
          aria-label="Primary workspace navigation"
          className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex"
        >
          <button
            type="button"
            onClick={openHome}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-1 transition-colors ${
              lobbyView === 'home'
                ? 'border-b-2 border-[#2563EB] text-slate-900'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Home size={14} />
            <span>{copy.navLobby}</span>
          </button>
          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-1 text-slate-600 transition-colors hover:text-slate-900"
          >
            <Wrench size={14} />
            <span>{copy.navStudio}</span>
          </button>
          <button
            type="button"
            onClick={onOpenCloud}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-1 text-slate-600 transition-colors hover:text-slate-900"
          >
            <Cloud size={14} />
            <span>{copy.navCloud}</span>
          </button>
        </nav>

        {/* Zone 3 (Right Side, auto-mirrored Left in RTL): Language, Connect, & Projects Library button */}
        <div className="flex shrink-0 items-center gap-2">
          <label className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 sm:inline-flex">
            <Globe size={13} className="shrink-0 text-slate-500" />
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as StudioLangCode)}
              className="bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
            >
              {STUDIO_LANG_CODES.map((code) => (
                <option key={code} value={code}>
                  {STUDIO_LOCALE_META[code]?.nativeName || code.toUpperCase()}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setShowEmailForm((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <KeyRound size={13} className="text-[#2563EB]" />
            <span className="hidden lg:inline">
              {accountId
                ? `ID #${accountId}`
                : connected
                  ? copy.connectedLabel
                  : copy.connectBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowBadgesModal(true)}
            aria-label="Badge Challenges"
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED] tabular-nums"
          >
            <Award size={13} className="text-[#7C3AED]" />
            <span className="hidden sm:inline">
              {isRtl ? 'الشارات' : isTr ? 'Rozetler' : 'Badges'}
            </span>
            <span className="font-mono text-[11px] text-[#2563EB]">
              ({badgeUnlockedCount}/{badgeTotalCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLobbyView(lobbyView === 'projects' ? 'home' : 'projects')}
            className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              lobbyView === 'projects'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <FolderOpen size={14} />
            <span>{copy.projectsTitle}</span>
            {projects.length > 0 && (
              <span className="ms-0.5 font-mono text-[11px] opacity-85 tabular-nums">
                ({projects.length})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            aria-label={copy.settingsBtn}
            title={copy.settingsBtn}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED]"
          >
            <Settings size={13} />
            <span className="hidden sm:inline">{copy.settingsBtn}</span>
          </button>
        </div>
      </header>

      {/* Mobile Primary Nav Strip */}
      <div className="flex items-center justify-center gap-2 border-b border-slate-200 bg-white px-4 py-2 md:hidden">
        <button
          type="button"
          onClick={openHome}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${
            lobbyView === 'home'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          <Home size={13} />
          <span>{copy.navLobby}</span>
        </button>
        <button
          type="button"
          onClick={onOpenStudio}
          className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <Wrench size={13} />
          <span>Studio</span>
        </button>
        <button
          type="button"
          onClick={onOpenCloud}
          className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <Cloud size={13} />
          <span>Cloud</span>
        </button>
      </div>

      {/* Optional Inline Connect Drawer */}
      {showEmailForm && (
        <div className="border-b border-slate-200 bg-white px-5 py-3 lg:px-10">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <form onSubmit={handleSaveEmail} className="flex flex-1 flex-wrap items-center gap-2">
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder={copy.emailPlaceholder}
                className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {copy.saveEmailBtn}
              </button>
            </form>
            <button
              type="button"
              onClick={() => {
                setConnected(true);
                void startOpenRouterPkceLogin();
              }}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              OpenRouter Free Sign-In
            </button>
          </div>
        </div>
      )}

      {/* Standalone Main Content: either clean Homepage Lobby OR dedicated Projects Library view */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 py-12 lg:px-8 lg:py-16">
        {lobbyView === 'home' ? (
          <section className="my-auto flex flex-col items-center text-center">
            <p className="mb-3 text-sm font-semibold text-[#1D4ED8]">
              {copy.freeBadge}
            </p>

            <h1
              className="max-w-3xl text-balance font-bold tracking-tight text-slate-900"
              style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.65rem)', lineHeight: 1.08 }}
            >
              {copy.headline}
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              {copy.subhead}
            </p>

            {emailFeedback && (
              <p className="mt-3 text-xs font-semibold text-emerald-700">
                Sync {emailFeedback} ready
              </p>
            )}

            {/* Large Inviting Idea Prompt Card */}
            <form
              onSubmit={handleSubmit}
              className="mt-8 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 text-start shadow-sm transition-shadow focus-within:border-[#2563EB]/60 focus-within:shadow-md"
            >
              <textarea
                rows={3}
                value={ideaInput}
                onChange={(e) => setIdeaInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (ideaInput.trim()) onStartIdea(ideaInput.trim());
                  }
                }}
                placeholder={copy.placeholder}
                className="w-full resize-none bg-transparent p-2 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onRandomIdea}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#2563EB]/40 hover:bg-white"
                  >
                    <Dices size={14} className="text-[#4F46E5]" />
                    <span>{copy.randomBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAutonomousBuild(ideaInput.trim())}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#7C3AED]/40 hover:bg-white"
                  >
                    <Bot size={14} className="text-[#7C3AED]" />
                    <span>{copy.aiBuildBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={importingFiles}
                    onClick={() => filePickerRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED] disabled:opacity-60"
                  >
                    {importingFiles ? (
                      <Loader2 size={14} className="animate-spin text-[#7C3AED]" />
                    ) : (
                      <Upload size={14} className="text-[#7C3AED]" />
                    )}
                    <span>{importingFiles ? copy.importingLabel : copy.importBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={importingFiles}
                    onClick={() => folderPickerRef.current?.click()}
                    title={copy.importFolderBtn}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#2563EB]/40 hover:bg-white disabled:opacity-60"
                  >
                    <FolderUp size={14} className="text-[#2563EB]" />
                    <span className="hidden sm:inline">{copy.importFolderBtn}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                >
                  <span>{copy.startBtn}</span>
                  <ForwardIcon size={14} />
                </button>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                {importFeedback || copy.dropHint}
              </p>
            </form>

            {/* Quick Starter Inspiration Buttons */}
            <div className="mt-6 w-full max-w-3xl text-start">
              <p className="mb-2.5 text-center text-xs font-medium text-slate-500">
                {copy.startersLabel}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {STARTER_INSPIRATIONS.map((item) => {
                  const label = isRtl ? item.labelAr : isTr ? item.labelTr : item.labelEn;
                  const prompt = isRtl ? item.promptAr : isTr ? item.promptTr : item.promptEn;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onStartIdea(prompt)}
                      className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-[#2563EB]/40 hover:text-[#1D4ED8]"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        ) : (
          /* Dedicated Projects Library View with Top-Left "← Back" Arrow (flipped in RTL) */
          <section aria-labelledby="lobby-projects-heading" className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={openHome}
                  aria-label={copy.backBtn}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#2563EB]/50 hover:text-[#1D4ED8]"
                >
                  <BackIcon size={15} />
                  <span>{copy.backBtn}</span>
                </button>
                <div>
                  <h1
                    id="lobby-projects-heading"
                    className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900"
                  >
                    <FolderOpen size={21} className="text-[#2563EB]" />
                    <span>{copy.projectsTitle}</span>
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">{copy.projectsSubtitle}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={importingFiles}
                  onClick={() => filePickerRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED] disabled:opacity-60"
                >
                  {importingFiles ? (
                    <Loader2 size={14} className="animate-spin text-[#7C3AED]" />
                  ) : (
                    <Upload size={14} className="text-[#7C3AED]" />
                  )}
                  <span>{importingFiles ? copy.importingLabel : copy.importBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={importingFiles}
                  onClick={() => folderPickerRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#2563EB]/40 hover:text-[#1D4ED8] disabled:opacity-60"
                >
                  <FolderUp size={14} className="text-[#2563EB]" />
                  <span>{copy.importFolderBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCloud}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900"
                >
                  <Cloud size={14} className="text-[#2563EB]" />
                  <span>{copy.navCloud}</span>
                </button>
              </div>
            </div>

            {loadingProjects ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
                  />
                ))}
              </div>
            ) : projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
                <Layers size={30} className="mb-3 text-slate-400" />
                <p className="text-base font-semibold text-slate-900">{copy.emptyTitle}</p>
                <p className="mt-1.5 max-w-md text-xs text-slate-500">{copy.emptySub}</p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={openHome}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <BackIcon size={14} />
                    <span>{copy.backBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRandomIdea}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                  >
                    <Dices size={14} />
                    <span>{copy.randomBtn}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {projects.map((proj) => (
                  <article
                    key={proj.projectId}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-sm"
                  >
                    <div>
                      <h2 className="truncate text-sm font-bold text-slate-900">{proj.name}</h2>
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                        <span>{formatRelativeTime(proj.updatedAt, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {proj.fileCount} {copy.filesWord}
                        </span>
                      </div>
                      {proj.prompt && (
                        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {proj.prompt}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.projectId)}
                        className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-900 transition-colors hover:border-[#2563EB]/40 hover:bg-[#2563EB] hover:text-white"
                      >
                        <span>{copy.continueBtn}</span>
                        <ForwardIcon size={13} />
                      </button>

                      {confirmDeleteId === proj.projectId ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingProjectId === proj.projectId}
                            onClick={() => void handleConfirmDeleteProject(proj.projectId)}
                            className="inline-flex min-h-[38px] items-center justify-center whitespace-nowrap rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {deletingProjectId === proj.projectId ? '…' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(proj.projectId)}
                          title="Delete Project"
                          aria-label={`Delete ${proj.name}`}
                          className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-rose-600 transition-colors hover:border-rose-300 hover:bg-rose-50"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white px-5 py-5 text-center text-xs text-slate-500">
        Endlock Studio · Endlock Cloud · $0 Forever
      </footer>

      <StudioSettingsModal
        open={showSettingsModal}
        onClose={() => {
          setShowSettingsModal(false);
          setConnected(isOpenRouterConnected());
          setAccountId(loadLocalAccount()?.accountId || null);
        }}
        lang={lang}
        onChangeLang={onChangeLang}
        onOpenAccountGate={() => setShowEmailForm(true)}
      />

      <StudioBadgesModal
        open={showBadgesModal}
        onClose={() => setShowBadgesModal(false)}
        lang={lang}
      />
    </div>
  );
};
