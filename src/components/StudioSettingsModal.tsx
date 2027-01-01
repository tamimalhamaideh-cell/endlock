import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Globe,
  HardDrive,
  Hash,
  Lock,
  Mic,
  Monitor,
  RefreshCw,
  Settings,
  Smartphone,
  Sparkles,
  Trash2,
  Unplug,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  STUDIO_LANG_CODES,
  STUDIO_LOCALE_META,
  getScriptLayoutStyle,
  type StudioLangCode,
} from '@/services/i18nEngine';
import {
  disconnectOpenRouter,
  isOpenRouterConnected,
  openOpenRouterAuthInNewTab,
  startOpenRouterPkceLogin,
} from '@/services/openRouterAuth';
import {
  INITIAL_FREE_TOKENS,
  loadLocalAccount,
  type StudioAccountProfile,
} from '@/services/studioAccountEngine';
import {
  getVoiceStateSnapshot,
  setVoiceMode,
  type VoiceGenderMode,
} from '@/services/voiceArchitectEngine';
import {
  clearVirtualCloudSsdCache,
  inspectVirtualCloudStorageQuota,
  type VirtualCloudStorageEstimate,
} from '@/services/virtualCloud20TB';
import { clearSessionSnapshot } from '@/services/indexedDbVfs';
import {
  getStudioPreferences,
  saveStudioPreferences,
  type DefaultCoFounderStyle,
  type EndlockStudioPreferences,
  type PreferredViewportMode,
  type SpeechSpeedMultiplier,
} from '@/services/studioPreferences';

type SettingsSectionTab = 'account' | 'language' | 'voice' | 'cofounder' | 'storage';

export interface StudioSettingsModalProps {
  open: boolean;
  onClose: () => void;
  lang: StudioLangCode;
  onChangeLang: (nextLang: StudioLangCode) => void;
  tokensRemaining?: number;
  accountProfile?: StudioAccountProfile | null;
  onApplyViewport?: (nextViewport: PreferredViewportMode) => void;
  onOpenRewardModal?: () => void;
  onOpenAccountGate?: () => void;
  onResetSession?: () => void;
}

export const StudioSettingsModal: React.FC<StudioSettingsModalProps> = ({
  open,
  onClose,
  lang,
  onChangeLang,
  tokensRemaining,
  accountProfile,
  onApplyViewport,
  onOpenRewardModal,
  onOpenAccountGate,
  onResetSession,
}) => {
  const layout = useMemo(() => getScriptLayoutStyle(lang), [lang]);
  const isRtl = lang === 'ar' || lang === 'ur';
  const isTr = lang === 'tr';

  const [activeTab, setActiveTab] = useState<SettingsSectionTab>('account');
  const [prefs, setPrefs] = useState<EndlockStudioPreferences>(() => getStudioPreferences());
  const [voiceMode, setLocalVoiceMode] = useState<VoiceGenderMode>(() => getVoiceStateSnapshot().mode);
  const [openRouterLinked, setOpenRouterLinked] = useState<boolean>(() => isOpenRouterConnected());
  const [fallbackAuthUrl, setFallbackAuthUrl] = useState<string | null>(null);
  const [localAccount, setLocalAccount] = useState<StudioAccountProfile | null>(
    () => accountProfile ?? loadLocalAccount()
  );
  const [storageInfo, setStorageInfo] = useState<VirtualCloudStorageEstimate | null>(null);
  const [loadingStorage, setLoadingStorage] = useState<boolean>(false);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const loadStorageStats = useCallback(async () => {
    setLoadingStorage(true);
    try {
      const est = await inspectVirtualCloudStorageQuota();
      setStorageInfo(est);
    } catch {
      setStorageInfo(null);
    } finally {
      setLoadingStorage(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setPrefs(getStudioPreferences());
    setLocalVoiceMode(getVoiceStateSnapshot().mode);
    setOpenRouterLinked(isOpenRouterConnected());
    setLocalAccount(accountProfile ?? loadLocalAccount());
    setFeedbackNotice(null);
    setFallbackAuthUrl(null);
    void loadStorageStats();
  }, [open, accountProfile, loadStorageStats]);

  const effectiveTokens = useMemo(() => {
    if (typeof tokensRemaining === 'number' && Number.isFinite(tokensRemaining)) {
      return Math.max(0, Math.round(tokensRemaining));
    }
    if (localAccount && typeof localAccount.tokens === 'number') {
      return Math.max(0, Math.round(localAccount.tokens));
    }
    try {
      const raw = localStorage.getItem('endlock_guest_tokens_v1');
      if (raw !== null) {
        const parsed = Math.round(Number(raw));
        if (Number.isFinite(parsed) && parsed >= 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_FREE_TOKENS;
  }, [tokensRemaining, localAccount]);

  const copy = useMemo(() => {
    if (isRtl) {
      return {
        title: 'إعدادات Endlock Studio',
        subtitle: 'تحكم في المزامنة واللغة والصوت والذكاء التلقائي والتخزين.',
        tabs: {
          account: 'الحساب والمزامنة',
          language: 'اللغة والواجهة',
          voice: 'صوت Endlock AI',
          cofounder: 'الشريك الذكي',
          storage: 'التخزين والذاكرة',
        },
        syncIdTitle: 'معرف المزامنة (5 أرقام)',
        guestModeText: 'وضع الضيف نشط (10000–99999 متاح عبر البريد أو OpenRouter)',
        openSyncBtn: 'إعداد المعرف',
        openRouterTitle: 'اتصال OpenRouter (OAuth بنقرة واحدة)',
        openRouterConnected: 'متصل بنماذج مجانية ($0)',
        openRouterDisconnected: 'غير متصل — يعمل بالمحرك المحلي الفوري',
        connectBtn: 'ربط OpenRouter',
        disconnectBtn: 'فصل الاتصال',
        openTabBtn: 'فتح نافذة الربط',
        tokensTitle: 'الرموز المتبقية',
        tokensSub: '10 عند البدء · +3 لكل إعلان مكافأة',
        refillBtn: 'شحن +3 رموز',
        langTitle: 'لغة الاستوديو (20 لغة)',
        viewportTitle: 'حجم المعاينة الافتراضي',
        desktopLabel: 'سطح المكتب',
        phoneLabel: 'الهاتف',
        voiceGenderTitle: 'صوت Endlock AI الافتراضي',
        maleLabel: 'ذكر',
        femaleLabel: 'أنثى',
        muteLabel: 'كتم',
        speedTitle: 'سرعة التحدث',
        autoListenTitle: 'الاستماع التلقائي بدون استخدام اليدين',
        autoListenDesc: 'تشغيل الميكروفون تلقائياً عند فتح وضع المحادثة الصوتية.',
        controlModeTitle: 'أسلوب البناء التلقائي الافتراضي',
        askEveryTime: 'اسألني في كل مرة',
        planTogether: 'نخطط معاً (تفاعلي)',
        fullPrivilege: 'تحكم كامل للذكاء الاصطناعي',
        freeOnlyTitle: 'وضع $0 المجاني فقط',
        freeOnlyDesc: 'مقفل على ON — لا توجد رسوم أو بطاقات أو مفاتيح مدفوعة.',
        lockedOn: 'مقفل قيد التشغيل',
        virtualStorageTitle: 'استهلاك ذاكرة السحابة الافتراضية (20TB)',
        safetyCapLabel: 'حد الأمان المسموح: 15% من مساحة المتصفح',
        clearCacheBtn: 'مسح الحزم المخزنة مؤقتاً',
        resetSessionBtn: 'إعادة ضبط الجلسة الحالية',
        cacheClearedNotice: 'تم تنظيف الذاكرة المؤقتة للحزم بنجاح.',
        sessionResetNotice: 'تم إعادة ضبط الجلسة الحالية بنجاح.',
        closeBtn: 'تم',
      };
    }
    if (isTr) {
      return {
        title: 'Endlock Studio Ayarları',
        subtitle: 'Senkronizasyon, dil, ses, AI eş-kurucu ve önbellek tercihleri.',
        tabs: {
          account: 'Hesap & Senkron',
          language: 'Dil & Arayüz',
          voice: 'Endlock AI Sesi',
          cofounder: 'AI Eş-Kurucu',
          storage: 'Depolama & Önbellek',
        },
        syncIdTitle: '5 Haneli Çapraz Cihaz Senkron ID',
        guestModeText: 'Misafir Modu aktif (10000–99999 ID almak için bağlan)',
        openSyncBtn: 'ID Yönet',
        openRouterTitle: 'OpenRouter OAuth Bağlantısı (Tek Tık)',
        openRouterConnected: 'Bağlı ($0 Ücretsiz Modeller)',
        openRouterDisconnected: 'Bağlı değil — yerel motorla anında çalışır',
        connectBtn: 'OpenRouter Bağla',
        disconnectBtn: 'Bağlantıyı Kes',
        openTabBtn: 'Sekmede Aç',
        tokensTitle: 'Kalan Jetonlar',
        tokensSub: '10 başlangıç · +3 ödüllü reklam',
        refillBtn: '+3 Jeton Al',
        langTitle: 'Stüdyo Dili (20 Dil)',
        viewportTitle: 'Varsayılan Önizleme Ekranı',
        desktopLabel: 'Masaüstü',
        phoneLabel: 'Telefon',
        voiceGenderTitle: 'Varsayılan Ses Cinsiyeti',
        maleLabel: 'Erkek',
        femaleLabel: 'Kadın',
        muteLabel: 'Sessiz',
        speedTitle: 'Konuşma Hızı',
        autoListenTitle: 'Eller Serbest Otomatik Dinleme',
        autoListenDesc: 'Sesli mimar modu açıldığında mikrofonu otomatik hazırla.',
        controlModeTitle: 'Varsayılan İnşa Stili',
        askEveryTime: 'Her seferinde sor',
        planTogether: 'Birlikte Planlayalım',
        fullPrivilege: 'Tam AI Yetkisi',
        freeOnlyTitle: '$0 Tamamen Ücretsiz Mod',
        freeOnlyDesc: 'Her zaman AÇIK kilitli — asla ücret veya gizli fatura yok.',
        lockedOn: 'AÇIK Kilitli',
        virtualStorageTitle: '20TB Sanal Bulut Yerel Önbellek',
        safetyCapLabel: '%15 tarayıcı kotası güvenlik sınırı aktif',
        clearCacheBtn: 'Önbellekteki Paketleri Temizle',
        resetSessionBtn: 'Mevcut Oturumu Sıfırla',
        cacheClearedNotice: 'Önbellekteki paketler temizlendi.',
        sessionResetNotice: 'Mevcut oturum sıfırlandı.',
        closeBtn: 'Tamam',
      };
    }
    return {
      title: 'Endlock Studio Settings',
      subtitle: 'Manage sync ID, 20-language UI, Endlock AI voice, build style, and local storage.',
      tabs: {
        account: 'Account & Sync',
        language: 'Language & Interface',
        voice: 'Endlock AI Voice',
        cofounder: 'AI Co-Founder Default',
        storage: 'Storage & Cache',
      },
      syncIdTitle: '5-Digit Cross-Device Sync ID',
      guestModeText: 'Guest Mode active (10000–99999 Sync ID optional anytime)',
      openSyncBtn: 'Manage Sync ID',
      openRouterTitle: 'OpenRouter OAuth Connection (1-Click)',
      openRouterConnected: 'Connected (Free :free Models)',
      openRouterDisconnected: 'Not connected — running instant local engine',
      connectBtn: 'Connect OpenRouter',
      disconnectBtn: 'Disconnect',
      openTabBtn: 'Open Sign-In Tab',
      tokensTitle: 'Tokens Remaining',
      tokensSub: '10 start · +3 rewarded ad refill',
      refillBtn: 'Refill +3 Tokens',
      langTitle: 'Studio Language (20 Languages)',
      viewportTitle: 'Default Preview Viewport',
      desktopLabel: 'Desktop',
      phoneLabel: 'Phone',
      voiceGenderTitle: 'Default Voice Gender',
      maleLabel: 'Male',
      femaleLabel: 'Female',
      muteLabel: 'Mute',
      speedTitle: 'Speech Speed',
      autoListenTitle: 'Hands-Free Auto-Listen',
      autoListenDesc: 'Automatically ready continuous microphone capture when opening Voice Architect.',
      controlModeTitle: 'Default Build Style',
      askEveryTime: 'Ask every time',
      planTogether: 'Plan Together With Me',
      fullPrivilege: 'Full AI Privilege',
      freeOnlyTitle: '$0 Free-Only Mode',
      freeOnlyDesc: 'Locked ON — zero paid upgrades, zero billing, zero manual API keys.',
      lockedOn: 'Locked ON',
      virtualStorageTitle: '20TB Virtual Cloud Local Cache',
      safetyCapLabel: '15% browser quota safety cap enforced',
      clearCacheBtn: 'Clear Cached Packages',
      resetSessionBtn: 'Reset Current Session',
      cacheClearedNotice: 'Cleared cached Virtual Cloud packages cleanly.',
      sessionResetNotice: 'Current studio session reset cleanly.',
      closeBtn: 'Done',
    };
  }, [isRtl, isTr]);

  if (!open) return null;

  const updatePrefs = (patch: Partial<Omit<EndlockStudioPreferences, 'freeOnlyMode'>>) => {
    const next = saveStudioPreferences(patch);
    setPrefs(next);
    if (patch.defaultViewport && onApplyViewport) {
      onApplyViewport(patch.defaultViewport);
    }
  };

  const tabItems: Array<{ id: SettingsSectionTab; label: string; Icon: React.ElementType }> = [
    { id: 'account', label: copy.tabs.account, Icon: Hash },
    { id: 'language', label: copy.tabs.language, Icon: Globe },
    { id: 'voice', label: copy.tabs.voice, Icon: Volume2 },
    { id: 'cofounder', label: copy.tabs.cofounder, Icon: Bot },
    { id: 'storage', label: copy.tabs.storage, Icon: HardDrive },
  ];

  const storageUsedMb = storageInfo
    ? Math.round((storageInfo.estimatedSsdUsedBytes / (1024 * 1024)) * 10) / 10
    : 0;
  const storagePercent =
    storageInfo && storageInfo.quotaBytes > 0
      ? Math.min(100, Math.round((storageInfo.usageBytes / storageInfo.quotaBytes) * 1000) / 10)
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      dir={layout.dir}
      style={{ fontFamily: layout.fontFamily }}
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-900/15 bg-white text-[#0F172A] shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-900/15 bg-white px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#7C3AED]/25 bg-[#7C3AED]/10 text-[#7C3AED]">
              <Settings size={17} />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900">{copy.title}</h2>
              <p className="truncate text-xs text-slate-500">{copy.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-900/15 bg-white text-slate-600 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED]"
          >
            <X size={15} />
          </button>
        </div>

        {/* 5 Clean Horizontal Tabs */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-900/10 bg-[#F8FAFC] px-4 py-2.5"
        >
          {tabItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setFeedbackNotice(null);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                    : 'border-slate-900/10 bg-white text-slate-700 hover:border-[#2563EB]/40 hover:text-[#1D4ED8]'
                }`}
              >
                <Icon size={13} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#F8FAFC] p-5">
          {feedbackNotice && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#2563EB]/30 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1D4ED8]">
              <Check size={14} />
              <span>{feedbackNotice}</span>
            </div>
          )}

          {/* Tab 1: Account & Sync */}
          {activeTab === 'account' && (
            <div className="space-y-4">
              {/* 5-Digit Sync ID */}
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{copy.syncIdTitle}</div>
                    <div className="mt-1 font-mono text-lg font-bold tracking-wider text-[#7C3AED] tabular-nums">
                      {localAccount?.accountId ? `#${localAccount.accountId}` : 'Guest'}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {localAccount?.accountId
                        ? localAccount.email || 'Cross-device cloud sync ready'
                        : copy.guestModeText}
                    </p>
                  </div>
                  {onOpenAccountGate && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAccountGate();
                      }}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-900/15 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:border-[#2563EB] hover:text-[#1D4ED8]"
                    >
                      <Hash size={13} />
                      <span>{copy.openSyncBtn}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* OpenRouter 1-Click OAuth Status (NO API Key Input!) */}
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                      <Sparkles size={14} className="text-[#2563EB]" />
                      <span>{copy.openRouterTitle}</span>
                    </div>
                    <p
                      className={`mt-1 text-xs font-semibold ${
                        openRouterLinked ? 'text-emerald-700' : 'text-slate-600'
                      }`}
                    >
                      {openRouterLinked ? copy.openRouterConnected : copy.openRouterDisconnected}
                    </p>
                  </div>

                  {openRouterLinked ? (
                    <button
                      type="button"
                      onClick={() => {
                        disconnectOpenRouter();
                        setOpenRouterLinked(false);
                        setFallbackAuthUrl(null);
                      }}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                    >
                      <Unplug size={13} />
                      <span>{copy.disconnectBtn}</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await startOpenRouterPkceLogin();
                          if (res.blocked) {
                            setFallbackAuthUrl(res.authUrl);
                          }
                        }}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9]"
                      >
                        <Sparkles size={13} />
                        <span>{copy.connectBtn}</span>
                      </button>
                      {fallbackAuthUrl && (
                        <button
                          type="button"
                          onClick={() => openOpenRouterAuthInNewTab(fallbackAuthUrl)}
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white"
                        >
                          <span>{copy.openTabBtn}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Tokens Remaining */}
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Zap size={14} className="fill-amber-400 text-amber-500" />
                      <span>{copy.tokensTitle}</span>
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                      {effectiveTokens}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{copy.tokensSub}</p>
                  </div>
                  {onOpenRewardModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenRewardModal();
                      }}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#7C3AED]/30 bg-[#7C3AED]/10 px-3.5 py-1.5 text-xs font-bold text-[#7C3AED] transition-colors hover:bg-[#7C3AED] hover:text-white"
                    >
                      <Zap size={13} />
                      <span>{copy.refillBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Language & Interface */}
          {activeTab === 'language' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <label className="block text-xs font-bold text-slate-900">{copy.langTitle}</label>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {STUDIO_LANG_CODES.map((code) => {
                    const meta = STUDIO_LOCALE_META[code];
                    const active = lang === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => onChangeLang(code)}
                        className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-start text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#7C3AED] bg-[#7C3AED]/10 text-[#6D28D9]'
                            : 'border-slate-900/10 bg-white text-slate-700 hover:border-[#2563EB]/40'
                        }`}
                      >
                        <span className="truncate">{meta.nativeName}</span>
                        <span className="font-mono text-[10px] uppercase opacity-60">{code}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="text-xs font-bold text-slate-900">{copy.viewportTitle}</div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {(
                    [
                      { id: 'desktop', label: copy.desktopLabel, Icon: Monitor },
                      { id: 'phone', label: copy.phoneLabel, Icon: Smartphone },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = prefs.defaultViewport === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updatePrefs({ defaultViewport: id })}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                            : 'border-slate-900/15 bg-white text-slate-800 hover:border-[#2563EB]/50'
                        }`}
                      >
                        <Icon size={15} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Endlock AI Voice */}
          {activeTab === 'voice' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="text-xs font-bold text-slate-900">{copy.voiceGenderTitle}</div>
                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'male', label: copy.maleLabel },
                      { id: 'female', label: copy.femaleLabel },
                      { id: 'mute', label: copy.muteLabel },
                    ] as const
                  ).map((item) => {
                    const active = voiceMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setVoiceMode(item.id);
                          setLocalVoiceMode(item.id);
                        }}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                            : 'border-slate-900/15 bg-white text-slate-800 hover:border-[#2563EB]/50'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="text-xs font-bold text-slate-900">{copy.speedTitle}</div>
                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  {([0.9, 1.0, 1.15] as SpeechSpeedMultiplier[]).map((spd) => {
                    const active = prefs.speechSpeed === spd;
                    return (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => updatePrefs({ speechSpeed: spd })}
                        className={`rounded-xl border px-3 py-2.5 font-mono text-xs font-bold tabular-nums transition-colors ${
                          active
                            ? 'border-[#2563EB] bg-[#2563EB] text-white'
                            : 'border-slate-900/15 bg-white text-slate-800 hover:border-[#7C3AED]/50'
                        }`}
                      >
                        {spd.toFixed(spd === 1.15 ? 2 : 1)}x
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <Mic size={16} className="mt-0.5 shrink-0 text-[#7C3AED]" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">{copy.autoListenTitle}</div>
                      <p className="mt-0.5 text-xs text-slate-500">{copy.autoListenDesc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs.handsFreeAutoListen}
                    onClick={() =>
                      updatePrefs({ handsFreeAutoListen: !prefs.handsFreeAutoListen })
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                      prefs.handsFreeAutoListen
                        ? 'border-[#7C3AED] bg-[#7C3AED]'
                        : 'border-slate-300 bg-slate-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                        prefs.handsFreeAutoListen
                          ? isRtl
                            ? '-translate-x-5'
                            : 'translate-x-5'
                          : isRtl
                            ? '-translate-x-1'
                            : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: AI Co-Founder Default */}
          {activeTab === 'cofounder' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="text-xs font-bold text-slate-900">{copy.controlModeTitle}</div>
                <div className="mt-3 space-y-2.5">
                  {(
                    [
                      { id: 'ask', label: copy.askEveryTime },
                      { id: 'plan-together', label: copy.planTogether },
                      { id: 'full-privilege', label: copy.fullPrivilege },
                    ] as Array<{ id: DefaultCoFounderStyle; label: string }>
                  ).map((item) => {
                    const active = prefs.defaultControlMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => updatePrefs({ defaultControlMode: item.id })}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-start text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#7C3AED] bg-[#7C3AED]/10 text-[#6D28D9]'
                            : 'border-slate-900/15 bg-white text-slate-800 hover:border-[#2563EB]/40'
                        }`}
                      >
                        <span>{item.label}</span>
                        {active && <Check size={14} className="text-[#7C3AED]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lock size={15} className="text-emerald-700" />
                    <span className="text-xs font-bold text-slate-900">{copy.freeOnlyTitle}</span>
                  </div>
                  <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    {copy.lockedOn}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{copy.freeOnlyDesc}</p>
              </div>
            </div>
          )}

          {/* Tab 5: Storage & Cache */}
          {activeTab === 'storage' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-900/15 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <HardDrive size={15} className="text-[#2563EB]" />
                    <span>{copy.virtualStorageTitle}</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#7C3AED] tabular-nums">
                    {loadingStorage
                      ? '...'
                      : storageInfo
                        ? `${storageUsedMb} MB (${storagePercent}%)`
                        : '0 MB'}
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#7C3AED] transition-all"
                    style={{ width: `${Math.max(4, Math.min(100, (storagePercent / 15) * 100))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">{copy.safetyCapLabel}</p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={async () => {
                    await clearVirtualCloudSsdCache();
                    await loadStorageStats();
                    setFeedbackNotice(copy.cacheClearedNotice);
                  }}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-900/15 bg-white px-4 py-2 text-xs font-bold text-slate-900 transition-colors hover:border-[#2563EB] hover:text-[#1D4ED8]"
                >
                  <Trash2 size={14} />
                  <span>{copy.clearCacheBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await clearSessionSnapshot().catch(() => {});
                    onResetSession?.();
                    setFeedbackNotice(copy.sessionResetNotice);
                  }}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
                >
                  <RefreshCw size={14} />
                  <span>{copy.resetSessionBtn}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-900/15 bg-white px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-xl bg-[#7C3AED] px-5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#6D28D9]"
          >
            {copy.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
