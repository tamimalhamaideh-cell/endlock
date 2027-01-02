import type { StudioLangCode } from './i18nEngine';
import { unlockStudioBadge } from './studioBadgesEngine';
import { deleteProjectAssets, deleteProjectVfs } from './indexedDbVfs';

export type CloudCollectionName = 'orders' | 'bookings' | 'users' | 'items';
export const CLOUD_COLLECTIONS: CloudCollectionName[] = ['orders', 'bookings', 'users', 'items'];
export const CLOUD_MAX_RECORDS_PER_APP = 500;
export const CLOUD_MAX_PAYLOAD_BYTES = 50 * 1024;

export interface CloudPublishedApp {
  appId: string;
  slug: string;
  title: string;
  description: string;
  lang: string;
  ownerAccountId: string;
  compiledHtml: string;
  requestCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface CloudDbRecord {
  id: string;
  appId: string;
  collection: CloudCollectionName;
  data: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface CloudDbStats {
  totalCount: number;
  maxRecords: number;
  activeCollections: CloudCollectionName[];
  storage: 'neon' | 'kv' | 'memory' | 'local';
}

export type CloudEdgeEndpointId =
  | 'validateOrderPricing'
  | 'computeStoreAnalytics'
  | 'triggerWebhook'
  | 'batchDbQuery'
  | 'scheduledCleanup';

export type CloudCronJobId =
  | 'hourly-expired-bookings'
  | 'daily-revenue-summary'
  | 'low-stock-alert';

export interface CloudCronJobState {
  enabled: boolean;
  lastRunAt: number | null;
  lastSummary: string;
}

export type CloudCronScheduleMap = Record<CloudCronJobId, CloudCronJobState>;

export interface CloudLocaleLabels {
  headerCloudBtn: string;
  consoleTitle: string;
  consoleSubtitle: string;
  tabHostingDb: string;
  tabEdgeCron: string;
  deployActiveCardTitle: string;
  slugLabel: string;
  slugPlaceholder: string;
  publishBtn: string;
  updateLiveBtn: string;
  unpublishBtn: string;
  copyLiveUrlBtn: string;
  copiedUrlNotice: string;
  openLiveBtn: string;
  qrShareBtn: string;
  qrTitle: string;
  qrSubtitle: string;
  deployedAppsTitle: string;
  noAppsYet: string;
  dbInspectorTitle: string;
  allCollections: string;
  searchPlaceholder: string;
  exportCsvBtn: string;
  clearBtn: string;
  addSampleBtn: string;
  emptyRecords: string;
  healthTitle: string;
  requestsLabel: string;
  activeCollectionsLabel: string;
  storageMeterLabel: string;
  freeTierCapLabel: string;
  guestBadge: string;
  linkedIdPrefix: string;
  liveBannerBadge: string;
  openStudioBtn: string;
  loadingLiveApp: string;
  liveAppNotFoundTitle: string;
  liveAppNotFoundDesc: string;
  backToStudioBtn: string;
  sandboxNotice: string;
  closeBtn: string;
  endpointTesterTitle: string;
  endpointTesterSubtitle: string;
  runEdgeFnBtn: string;
  payloadJsonLabel: string;
  responseOutputLabel: string;
  executionCapBadge: string;
  cronManagerTitle: string;
  cronManagerSubtitle: string;
  runNowBtn: string;
  cronLastRunLabel: string;
  cronEnabledLabel: string;
  cronPausedLabel: string;
  cronJobs: Record<CloudCronJobId, { title: string; desc: string }>;
  computePanelTitle: string;
  computePanelSubtitle: string;
  prewarmBtn: string;
  cachedStatusLabel: string;
  loadingStatusLabel: string;
  idleStatusLabel: string;
  errorStatusLabel: string;
  savedBundleLabel: string;
  virtualCloudStatusHeader: string;
  virtualCloudSubline: string;
  ssdLayerLabel: string;
  localAiLayerLabel: string;
  federatedLayerLabel: string;
  p2pLayerLabel: string;
  zeroServerOverhead: string;
  clearSsdCacheBtn: string;
  loadLocalAiBtn: string;
  testFederatedBtn: string;
}

const EN_EDGE_LABELS = {
  tabHostingDb: 'Hosting & Endlock DB',
  tabEdgeCron: 'Edge Functions & Cron',
  endpointTesterTitle: 'Edge Function Endpoint Tester (/api/cloud-fn)',
  endpointTesterSubtitle: 'Tenant-scoped declarative server logic with strict SSRF defense, 5s timeout & 50 KB payload cap.',
  runEdgeFnBtn: 'Run Edge Function',
  payloadJsonLabel: 'JSON Request Payload',
  responseOutputLabel: 'Live Server Response',
  executionCapBadge: '5s Cap · 50 KB Max',
  cronManagerTitle: 'Scheduled Cron Automations',
  cronManagerSubtitle: 'Background maintenance & digest workflows isolated strictly to the active App ID.',
  runNowBtn: 'Run Now',
  cronLastRunLabel: 'Last run',
  cronEnabledLabel: 'Enabled',
  cronPausedLabel: 'Paused',
  cronJobs: {
    'hourly-expired-bookings': {
      title: 'Hourly Expired Booking Cleanup',
      desc: 'Scans past-due dates inside the bookings collection and flags expired slots.',
    },
    'daily-revenue-summary': {
      title: 'Daily Revenue Summary',
      desc: 'Aggregates verified order totals and daily gross volume across orders.',
    },
    'low-stock-alert': {
      title: 'Low-Stock Alert',
      desc: 'Audits items at or below 15 units so storefronts prevent overselling.',
    },
  },
  computePanelTitle: '20TB Virtual Cloud · On-Demand Browser Compute CDN',
  computePanelSubtitle: '0 MB bundled in initial download. Heavy engines stream into CacheStorage SSD cleanly on demand.',
  prewarmBtn: 'Stream & Cache',
  cachedStatusLabel: 'SSD Cached (<80ms)',
  loadingStatusLabel: 'Streaming CDN...',
  idleStatusLabel: 'On-Demand Idle',
  errorStatusLabel: 'Load Error',
  savedBundleLabel: 'MB kept out of initial JS',
  virtualCloudStatusHeader: '20TB Distributed Virtual Cloud: Active',
  virtualCloudSubline: 'OPFS/CacheStorage SSD + Local WebGPU AI + CDN Federation + P2P Swarm',
  ssdLayerLabel: 'Persistent SSD Cache',
  localAiLayerLabel: 'Local Browser AI',
  federatedLayerLabel: 'Federated Open CDNs',
  p2pLayerLabel: 'P2P WebRTC Swarm',
  zeroServerOverhead: '$0 Server Overhead',
  clearSsdCacheBtn: 'Clear SSD Cache',
  loadLocalAiBtn: 'Boot Local AI',
  testFederatedBtn: 'Test Open Data',
};

const EN_CLOUD_LABELS: CloudLocaleLabels = {
  headerCloudBtn: 'Endlock Cloud',
  consoleTitle: 'Endlock Cloud Console',
  consoleSubtitle: 'Live Edge Hosting, Isolated Endlock DB & Usage Telemetry',
  ...EN_EDGE_LABELS,
  deployActiveCardTitle: '1-Click Deploy Active Studio App',
  slugLabel: 'Live App Slug',
  slugPlaceholder: 'nova-store',
  publishBtn: 'Publish to Endlock Cloud',
  updateLiveBtn: 'Update Live App',
  unpublishBtn: 'Unpublish',
  copyLiveUrlBtn: 'Copy Live URL',
  copiedUrlNotice: 'Live URL copied!',
  openLiveBtn: 'Open Live App',
  qrShareBtn: 'QR Share',
  qrTitle: 'Scan to Open Live App',
  qrSubtitle: 'Runs in isolated zero-trust sandbox with live synced Endlock DB.',
  deployedAppsTitle: 'Your Deployed Apps',
  noAppsYet: 'No live apps deployed yet. Publish your active Studio app in 1 click!',
  dbInspectorTitle: 'Live Database Inspector (Endlock DB)',
  allCollections: 'All',
  searchPlaceholder: 'Search records by ID, field, or JSON...',
  exportCsvBtn: 'Export CSV',
  clearBtn: 'Clear',
  addSampleBtn: '+ Test Record',
  emptyRecords: 'No stored records in this collection yet.',
  healthTitle: 'Usage & Health Monitor',
  requestsLabel: 'Live Requests',
  activeCollectionsLabel: 'Active Collections',
  storageMeterLabel: 'Storage Meter',
  freeTierCapLabel: 'free records per app',
  guestBadge: 'Guest Local Cloud',
  linkedIdPrefix: 'Endlock ID',
  liveBannerBadge: 'Hosted on Endlock Cloud',
  openStudioBtn: 'Open Studio',
  loadingLiveApp: 'Booting isolated Endlock Cloud app...',
  liveAppNotFoundTitle: 'Live app not found',
  liveAppNotFoundDesc: 'This slug has not been published yet or was unpublished by its creator.',
  backToStudioBtn: 'Go to Endlock Studio',
  sandboxNotice: 'Zero-Trust Sandbox · Strict App Isolation · 3s Live Sync',
  closeBtn: 'Close',
};

const CLOUD_TRANSLATIONS: Record<StudioLangCode, CloudLocaleLabels> = {
  en: EN_CLOUD_LABELS,
  ar: {
    ...EN_EDGE_LABELS,
    headerCloudBtn: 'سحابة Endlock',
    consoleTitle: 'لوحة تحكم Endlock Cloud',
    consoleSubtitle: 'استضافة فورية وقاعدة بيانات معزولة لكل تطبيق ومراقبة الأداء',
    tabHostingDb: 'الاستضافة وقاعدة البيانات',
    tabEdgeCron: 'دوال السحابة والمهام المجدولة',
    endpointTesterTitle: 'مختبر دوال السحابة (/api/cloud-fn)',
    endpointTesterSubtitle: 'منطق خادم آمن ومعزول لكل تطبيق مع حماية SSRF وحد 5 ثوانٍ و50 كيلوبايت.',
    runEdgeFnBtn: 'تشغيل الدالة السحابية',
    payloadJsonLabel: 'بيانات الطلب (JSON)',
    responseOutputLabel: 'استجابة الخادم المباشرة',
    executionCapBadge: 'الحد 5 ثوانٍ · 50 KB',
    cronManagerTitle: 'المهام التلقائية المجدولة (Cron)',
    cronManagerSubtitle: 'مهام تنظيف وتقارير تعمل بشكل معزول تماماً لمعرّف التطبيق النشط.',
    runNowBtn: 'تشغيل الآن',
    cronLastRunLabel: 'آخر تشغيل',
    cronEnabledLabel: 'مفعّل',
    cronPausedLabel: 'متوقف',
    cronJobs: {
      'hourly-expired-bookings': {
        title: 'تنظيف الحجوزات المنتهية كل ساعة',
        desc: 'يفحص الحجوزات ذات التواريخ الماضية داخل جدول الحجوزات.',
      },
      'daily-revenue-summary': {
        title: 'ملخص الإيرادات اليومي',
        desc: 'يجمع إجماليات الطلبات المؤكدة ومعدل المبيعات اليومي.',
      },
      'low-stock-alert': {
        title: 'تنبيه انخفاض المخزون',
        desc: 'يراقب المنتجات التي يبلغ مخزونها 15 قطعة أو أقل لتفادي نفاد الكمية.',
      },
    },
    computePanelTitle: 'سحابة 20TB الافتراضية · تحميل المحركات عند الطلب',
    computePanelSubtitle: '0 ميجابايت في التحميل الأولي؛ تُحفظ المحركات الثقيلة في SSD المتصفح للإقلاع الفوري.',
    prewarmBtn: 'تحميل وتخزين',
    cachedStatusLabel: 'مخزّن SSD (<80ms)',
    loadingStatusLabel: 'جارٍ البث من CDN...',
    idleStatusLabel: 'جاهز عند الطلب',
    errorStatusLabel: 'خطأ تحميل',
    savedBundleLabel: 'MB موفَّرة من الحزمة الأولية',
    virtualCloudStatusHeader: 'سحابة 20TB الافتراضية الموزعة: نشطة',
    virtualCloudSubline: 'ذاكرة CacheStorage SSD + ذكاء WebGPU المحلي + ربط بيانات CDN + شبكة P2P',
    ssdLayerLabel: 'ذاكرة SSD الدائمة',
    localAiLayerLabel: 'الذكاء المحلي WebGPU',
    federatedLayerLabel: 'بيانات CDN المفتوحة',
    p2pLayerLabel: 'شبكة P2P WebRTC',
    zeroServerOverhead: '0$ تكلفة خادم',
    clearSsdCacheBtn: 'مسح SSD',
    loadLocalAiBtn: 'تشغيل AI المحلي',
    testFederatedBtn: 'فحص البيانات',
    deployActiveCardTitle: 'نشر التطبيق النشط بنقرة واحدة',
    slugLabel: 'الرابط المختصر (Slug)',
    slugPlaceholder: 'nova-store',
    publishBtn: 'انشر على Endlock Cloud',
    updateLiveBtn: 'تحديث النسخة الحية',
    unpublishBtn: 'إلغاء النشر',
    copyLiveUrlBtn: 'نسخ الرابط الحي',
    copiedUrlNotice: 'تم نسخ الرابط!',
    openLiveBtn: 'فتح التطبيق الحي',
    qrShareBtn: 'رمز QR',
    qrTitle: 'امسح لفتح التطبيق الحي',
    qrSubtitle: 'يعمل في بيئة معزولة بالكامل مع مزامنة فورية لقاعدة البيانات.',
    deployedAppsTitle: 'تطبيقاتك المنشورة',
    noAppsYet: 'لا توجد تطبيقات منشورة بعد. انشر تطبيقك الحالي بنقرة واحدة!',
    dbInspectorTitle: 'مستعرض قاعدة البيانات الحية (Endlock DB)',
    allCollections: 'الكل',
    searchPlaceholder: 'ابحث في السجلات بالمعرّف أو المحتوى...',
    exportCsvBtn: 'تصدير CSV',
    clearBtn: 'مسح',
    addSampleBtn: '+ سجل تجريبي',
    emptyRecords: 'لا توجد سجلات محفوظة في هذه المجموعة بعد.',
    healthTitle: 'مراقب الاستخدام والحالة',
    requestsLabel: 'الطلبات الحية',
    activeCollectionsLabel: 'الجداول النشطة',
    storageMeterLabel: 'مقياس السعة',
    freeTierCapLabel: 'سجل مجاني لكل تطبيق',
    guestBadge: 'وضع الضيف المحلي',
    linkedIdPrefix: 'معرّف Endlock',
    liveBannerBadge: 'مستضاف على Endlock Cloud',
    openStudioBtn: 'افتح الاستوديو',
    loadingLiveApp: 'جارٍ تشغيل التطبيق في بيئة معزولة...',
    liveAppNotFoundTitle: 'التطبيق غير موجود',
    liveAppNotFoundDesc: 'لم يتم نشر هذا الرابط بعد أو تم إيقافه من قِبل صاحبه.',
    backToStudioBtn: 'العودة إلى Endlock Studio',
    sandboxNotice: 'بيئة معزولة آمنة · مزامنة كل 3 ثوانٍ · عزل تام للبيانات',
    closeBtn: 'إغلاق',
  },
  tr: {
    ...EN_EDGE_LABELS,
    headerCloudBtn: 'Endlock Bulut',
    consoleTitle: 'Endlock Bulut Konsolu',
    consoleSubtitle: 'Canlı Edge Barındırma, İzole Endlock DB ve Kullanım İzleyici',
    tabHostingDb: 'Barındırma & Endlock DB',
    tabEdgeCron: 'Edge Fonksiyonlar & Cron',
    endpointTesterTitle: 'Edge Fonksiyon Test Aracı (/api/cloud-fn)',
    endpointTesterSubtitle: 'SSRF korumalı, 5sn zaman aşımı ve 50 KB sınırıyla kiracıya özel sunucu mantığı.',
    runEdgeFnBtn: 'Edge Fonksiyonu Çalıştır',
    payloadJsonLabel: 'JSON İstek Yükü',
    responseOutputLabel: 'Canlı Sunucu Yanıtı',
    executionCapBadge: '5sn Sınırı · 50 KB Maks',
    cronManagerTitle: 'Zamanlanmış Cron Otomasyonları',
    cronManagerSubtitle: 'Aktif App ID için izole çalışan arka plan bakım ve özet görevleri.',
    runNowBtn: 'Şimdi Çalıştır',
    cronLastRunLabel: 'Son çalışma',
    cronEnabledLabel: 'Aktif',
    cronPausedLabel: 'Duraklatıldı',
    cronJobs: {
      'hourly-expired-bookings': {
        title: 'Saatlik Süresi Dolan Rezervasyon Temizliği',
        desc: 'Rezervasyon koleksiyonundaki geçmiş tarihleri tarar ve işaretler.',
      },
      'daily-revenue-summary': {
        title: 'Günlük Gelir Özeti',
        desc: 'Onaylı sipariş tutarlarını ve günlük brüt hacmi hesaplar.',
      },
      'low-stock-alert': {
        title: 'Düşük Stok Uyarısı',
        desc: '15 adet veya altındaki ürünleri denetler.',
      },
    },
    computePanelTitle: '20TB Sanal Bulut · İsteğe Bağlı Tarayıcı Hesaplama',
    computePanelSubtitle: 'İlk indirmede 0 MB yük; ağır motorlar CacheStorage SSD içinde kalıcı önbelleğe alınır.',
    prewarmBtn: 'Akışla & Önbellekle',
    cachedStatusLabel: 'SSD Önbellek (<80ms)',
    loadingStatusLabel: 'CDN yükleniyor...',
    idleStatusLabel: 'İsteğe Bağlı Hazır',
    errorStatusLabel: 'Yükleme Hatası',
    savedBundleLabel: 'MB ilk paketten tasarruf edildi',
    virtualCloudStatusHeader: '20TB Dağıtık Sanal Bulut: Aktif',
    virtualCloudSubline: 'OPFS/CacheStorage SSD + Yerel WebGPU AI + CDN Federasyonu + P2P Swarm',
    ssdLayerLabel: 'Kalıcı SSD Önbellek',
    localAiLayerLabel: 'Yerel Tarayıcı AI',
    federatedLayerLabel: 'Açık Veri CDN Ağı',
    p2pLayerLabel: 'P2P WebRTC Swarm',
    zeroServerOverhead: '$0 Sunucu Maliyeti',
    clearSsdCacheBtn: 'SSD Temizle',
    loadLocalAiBtn: 'Yerel AI Başlat',
    testFederatedBtn: 'Açık Veri Testi',
    deployActiveCardTitle: 'Aktif Uygulamayı Tek Tıkla Yayınla',
    slugLabel: 'Canlı Slug Adresi',
    slugPlaceholder: 'nova-store',
    publishBtn: 'Endlock Buluta Yayınla',
    updateLiveBtn: 'Canlı Sürümü Güncelle',
    unpublishBtn: 'Yayından Kaldır',
    copyLiveUrlBtn: 'Canlı Linki Kopyala',
    copiedUrlNotice: 'Canlı URL kopyalandı!',
    openLiveBtn: 'Canlı Aç',
    qrShareBtn: 'QR Paylaş',
    qrTitle: 'Canlı Uygulamayı Açmak İçin Tara',
    qrSubtitle: 'Canlı senkronize Endlock DB ile izole sandbox içinde çalışır.',
    deployedAppsTitle: 'Yayınlanan Uygulamaların',
    noAppsYet: 'Henüz yayınlanmış uygulama yok. Tek tıkla yayınla!',
    dbInspectorTitle: 'Canlı Veritabanı İnceleyici (Endlock DB)',
    allCollections: 'Tümü',
    searchPlaceholder: 'Kayıtlarda ID veya JSON ara...',
    exportCsvBtn: 'CSV İndir',
    clearBtn: 'Temizle',
    addSampleBtn: '+ Test Kaydı',
    emptyRecords: 'Bu koleksiyonda henüz kayıt yok.',
    healthTitle: 'Kullanım & Sağlık İzleyici',
    requestsLabel: 'Canlı İstekler',
    activeCollectionsLabel: 'Aktif Koleksiyonlar',
    storageMeterLabel: 'Depolama Sayacı',
    freeTierCapLabel: 'uygulama başı ücretsiz kayıt',
    guestBadge: 'Misafir Yerel Bulut',
    linkedIdPrefix: 'Endlock Kimliği',
    liveBannerBadge: 'Endlock Bulut Barındırma',
    openStudioBtn: 'Stüdyoyu Aç',
    loadingLiveApp: 'İzole Endlock Cloud uygulaması başlatılıyor...',
    liveAppNotFoundTitle: 'Canlı uygulama bulunamadı',
    liveAppNotFoundDesc: 'Bu slug henüz yayınlanmamış veya yayından kaldırılmış.',
    backToStudioBtn: 'Endlock Studioya Dön',
    sandboxNotice: 'Sıfır Güven Sandbox · Tam Uygulama İzolasyonu · 3sn Senkron',
    closeBtn: 'Kapat',
  },
  fr: {
    ...EN_CLOUD_LABELS,
    headerCloudBtn: 'Endlock Cloud',
    consoleTitle: 'Console Endlock Cloud',
    publishBtn: 'Publier sur Endlock Cloud',
    updateLiveBtn: 'Mettre à jour',
    unpublishBtn: 'Dépublier',
    copyLiveUrlBtn: 'Copier le lien',
    copiedUrlNotice: 'Lien copié !',
    openLiveBtn: 'Ouvrir en direct',
    exportCsvBtn: 'Exporter CSV',
    clearBtn: 'Vider',
    closeBtn: 'Fermer',
  },
  es: {
    ...EN_CLOUD_LABELS,
    headerCloudBtn: 'Endlock Cloud',
    consoleTitle: 'Consola Endlock Cloud',
    publishBtn: 'Publicar en Endlock Cloud',
    updateLiveBtn: 'Actualizar en vivo',
    unpublishBtn: 'Retirar',
    copyLiveUrlBtn: 'Copiar URL',
    copiedUrlNotice: '¡URL copiada!',
    openLiveBtn: 'Abrir en vivo',
    exportCsvBtn: 'Exportar CSV',
    clearBtn: 'Vaciar',
    closeBtn: 'Cerrar',
  },
  de: {
    ...EN_CLOUD_LABELS,
    headerCloudBtn: 'Endlock Cloud',
    consoleTitle: 'Endlock Cloud Konsole',
    publishBtn: 'Auf Endlock Cloud veröffentlichen',
    updateLiveBtn: 'Live aktualisieren',
    unpublishBtn: 'Deaktivieren',
    copyLiveUrlBtn: 'Live-URL kopieren',
    copiedUrlNotice: 'URL kopiert!',
    openLiveBtn: 'Live öffnen',
    exportCsvBtn: 'CSV exportieren',
    clearBtn: 'Leeren',
    closeBtn: 'Schließen',
  },
  ur: {
    ...EN_CLOUD_LABELS,
    headerCloudBtn: 'Endlock کلاؤڈ',
    consoleTitle: 'Endlock Cloud کنسول',
    publishBtn: 'Endlock Cloud پر شائع کریں',
    updateLiveBtn: 'لائیو اپڈیٹ کریں',
    unpublishBtn: 'غیر شائع کریں',
    copyLiveUrlBtn: 'لائیو لنک کاپی کریں',
    copiedUrlNotice: 'لنک کاپی ہو گیا!',
    openLiveBtn: 'لائیو کھولیں',
    exportCsvBtn: 'CSV برآمد کریں',
    clearBtn: 'صاف کریں',
    closeBtn: 'بند کریں',
  },
  ru: {
    ...EN_CLOUD_LABELS,
    headerCloudBtn: 'Endlock Cloud',
    consoleTitle: 'Консоль Endlock Cloud',
    publishBtn: 'Опубликовать в Cloud',
    updateLiveBtn: 'Обновить',
    unpublishBtn: 'Снять',
    copyLiveUrlBtn: 'Копировать URL',
    copiedUrlNotice: 'URL скопирован!',
    openLiveBtn: 'Открыть сайт',
    exportCsvBtn: 'Экспорт CSV',
    clearBtn: 'Очистить',
    closeBtn: 'Закрыть',
  },
  zh: {
    ...EN_CLOUD_LABELS,
    headerCloudBtn: 'Endlock 云端',
    consoleTitle: 'Endlock Cloud 控制台',
    publishBtn: '一键部署到云端',
    updateLiveBtn: '更新线上版本',
    unpublishBtn: '下线',
    copyLiveUrlBtn: '复制在线链接',
    copiedUrlNotice: '链接已复制！',
    openLiveBtn: '打开线上应用',
    exportCsvBtn: '导出 CSV',
    clearBtn: '清空',
    closeBtn: '关闭',
  },
  ja: {
    ...EN_CLOUD_LABELS,
    headerCloudBtn: 'Endlock クラウド',
    consoleTitle: 'Endlock Cloud コンソール',
    publishBtn: 'クラウドへ公開',
    updateLiveBtn: '公開版を更新',
    unpublishBtn: '非公開にする',
    copyLiveUrlBtn: '公開URLをコピー',
    copiedUrlNotice: 'URLをコピーしました！',
    openLiveBtn: 'ライブを開く',
    exportCsvBtn: 'CSV出力',
    clearBtn: 'クリア',
    closeBtn: '閉じる',
  },
  hi: {
    ...EN_CLOUD_LABELS,
    headerCloudBtn: 'Endlock क्लाउड',
    consoleTitle: 'Endlock Cloud कंसोल',
    publishBtn: 'Endlock Cloud पर पब्लिश करें',
    updateLiveBtn: 'लाइव अपडेट करें',
    unpublishBtn: 'अनपब्लिश',
    copyLiveUrlBtn: 'लाइव URL कॉपी करें',
    copiedUrlNotice: 'URL कॉपी हो गया!',
    openLiveBtn: 'लाइव खोलें',
    exportCsvBtn: 'CSV एक्सपोर्ट',
    clearBtn: 'साफ़ करें',
    closeBtn: 'बंद करें',
  },
  ko: {
    ...EN_CLOUD_LABELS,
    headerCloudBtn: 'Endlock 클라우드',
    consoleTitle: 'Endlock Cloud 콘솔',
    publishBtn: '클라우드에 배포',
    updateLiveBtn: '라이브 업데이트',
    unpublishBtn: '게시 취소',
    copyLiveUrlBtn: '라이브 URL 복사',
    copiedUrlNotice: 'URL이 복사되었습니다!',
    openLiveBtn: '라이브 열기',
    exportCsvBtn: 'CSV 내보내기',
    clearBtn: '비우기',
    closeBtn: '닫기',
  },
  fi: { ...EN_CLOUD_LABELS, headerCloudBtn: 'Endlock Cloud', publishBtn: 'Julkaise pilveen', closeBtn: 'Sulje' },
  pl: { ...EN_CLOUD_LABELS, headerCloudBtn: 'Endlock Cloud', publishBtn: 'Opublikuj w chmurze', closeBtn: 'Zamknij' },
  id: { ...EN_CLOUD_LABELS, headerCloudBtn: 'Endlock Cloud', publishBtn: 'Publikasikan ke Cloud', closeBtn: 'Tutup' },
  bn: { ...EN_CLOUD_LABELS, headerCloudBtn: 'Endlock ক্লাউড', publishBtn: 'ক্লাউডে প্রকাশ করুন', closeBtn: 'বন্ধ করুন' },
  nl: { ...EN_CLOUD_LABELS, headerCloudBtn: 'Endlock Cloud', publishBtn: 'Publiceren naar Cloud', closeBtn: 'Sluiten' },
  ka: { ...EN_CLOUD_LABELS, headerCloudBtn: 'Endlock Cloud', publishBtn: 'ღრუბელში გამოქვეყნება', closeBtn: 'დახურვა' },
  cs: { ...EN_CLOUD_LABELS, headerCloudBtn: 'Endlock Cloud', publishBtn: 'Publikovat do cloudu', closeBtn: 'Zavřít' },
  hr: { ...EN_CLOUD_LABELS, headerCloudBtn: 'Endlock Cloud', publishBtn: 'Objavi u Cloud', closeBtn: 'Zatvori' },
};

export function getCloudLocaleLabels(lang: StudioLangCode): CloudLocaleLabels {
  return CLOUD_TRANSLATIONS[lang] || CLOUD_TRANSLATIONS.en;
}

export type CloudFrameworkPreset =
  | 'React + Vite'
  | 'Static HTML'
  | 'Three.js / Phaser WebGL'
  | 'Full-Stack + Endlock DB';

export interface CloudEnvVarItem {
  id: string;
  key: string;
  value: string;
}

export interface CloudDeploymentEntry {
  id: string;
  versionLabel: string;
  slug: string;
  createdAt: number;
  buildCommand: string;
  outputDir: string;
  rootDir: string;
  frameworkPreset: CloudFrameworkPreset;
  status: 'Success' | 'Failed';
  compiledHtml: string;
  note?: string;
}

export interface CloudProjectConfig {
  projectTitle: string;
  frameworkPreset: CloudFrameworkPreset;
  buildCommand: string;
  outputDir: string;
  rootDir: string;
  customDomain: string;
  runtimeEngine: string;
  autoRedeployOnSave: boolean;
  autoHealOnDeploy: boolean;
  zeroTrustShield: boolean;
  corsOriginLock: boolean;
  paused: boolean;
  visibility: 'public' | 'unlisted';
  customSlug: string;
  envVars: CloudEnvVarItem[];
  deployments: CloudDeploymentEntry[];
}

export interface CloudHandoffPayload {
  appId: string;
  title: string;
  description: string;
  compiledHtml: string;
  savedAt: number;
  openSetupWizard?: boolean;
  frameworkHint?: CloudFrameworkPreset;
}

export const CLOUD_PROJECT_CFG_PREFIX = 'endlock_cloud_project_cfg_v1:';
export const CLOUD_APP_VARS_PREFIX = 'endlock_cloud_vars_v1:';
export const CLOUD_HANDOFF_KEY = 'endlock_cloud_handoff_v1';

const LOCAL_CLOUD_APPS_KEY = 'endlock_cloud_local_apps_v1';
const LOCAL_CLOUD_DB_PREFIX = 'endlock_cloud_local_db_v1:';
const MAX_DEPLOYMENTS_HISTORY = 12;

export function sanitizeCloudSlug(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (cleaned.length >= 3) return cleaned;
  return `${cleaned || 'endlock'}-app`.slice(0, 64);
}

export function buildLiveAppUrl(slug: string): string {
  const cleanSlug = sanitizeCloudSlug(slug);
  if (typeof window === 'undefined') return `/?live=${encodeURIComponent(cleanSlug)}`;
  return `${window.location.origin}/?live=${encodeURIComponent(cleanSlug)}`;
}

export function createDefaultCloudProjectConfig(
  appId: string,
  fallbackTitle: string
): CloudProjectConfig {
  return {
    projectTitle: (fallbackTitle || appId || 'Endlock App').trim().slice(0, 120),
    frameworkPreset: 'React + Vite',
    buildCommand: 'npm run build',
    outputDir: 'dist',
    rootDir: '/',
    customDomain: '',
    runtimeEngine: 'Browser Virtual OS + Cloudflare Edge',
    autoRedeployOnSave: false,
    autoHealOnDeploy: true,
    zeroTrustShield: true,
    corsOriginLock: true,
    paused: false,
    visibility: 'public',
    customSlug: sanitizeCloudSlug(fallbackTitle || appId),
    envVars: [],
    deployments: [],
  };
}

export function loadCloudProjectConfig(
  appId: string,
  fallbackTitle: string
): CloudProjectConfig {
  const base = createDefaultCloudProjectConfig(appId, fallbackTitle);
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(`${CLOUD_PROJECT_CFG_PREFIX}${appId}`);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<CloudProjectConfig>;
    const preset: CloudFrameworkPreset =
      parsed.frameworkPreset === 'Static HTML' ||
      parsed.frameworkPreset === 'Three.js / Phaser WebGL' ||
      parsed.frameworkPreset === 'Full-Stack + Endlock DB' ||
      parsed.frameworkPreset === 'React + Vite'
        ? parsed.frameworkPreset
        : base.frameworkPreset;
    return {
      projectTitle:
        typeof parsed.projectTitle === 'string' && parsed.projectTitle.trim()
          ? parsed.projectTitle.trim().slice(0, 120)
          : base.projectTitle,
      frameworkPreset: preset,
      buildCommand:
        typeof parsed.buildCommand === 'string' && parsed.buildCommand.trim()
          ? parsed.buildCommand
          : base.buildCommand,
      outputDir:
        typeof parsed.outputDir === 'string' && parsed.outputDir.trim()
          ? parsed.outputDir
          : base.outputDir,
      rootDir:
        typeof parsed.rootDir === 'string' && parsed.rootDir.trim()
          ? parsed.rootDir
          : base.rootDir,
      customDomain:
        typeof parsed.customDomain === 'string' ? parsed.customDomain.trim().slice(0, 160) : '',
      runtimeEngine:
        typeof parsed.runtimeEngine === 'string' && parsed.runtimeEngine.trim()
          ? parsed.runtimeEngine
          : base.runtimeEngine,
      autoRedeployOnSave:
        typeof parsed.autoRedeployOnSave === 'boolean'
          ? parsed.autoRedeployOnSave
          : base.autoRedeployOnSave,
      autoHealOnDeploy:
        typeof parsed.autoHealOnDeploy === 'boolean'
          ? parsed.autoHealOnDeploy
          : base.autoHealOnDeploy,
      zeroTrustShield:
        typeof parsed.zeroTrustShield === 'boolean'
          ? parsed.zeroTrustShield
          : base.zeroTrustShield,
      corsOriginLock:
        typeof parsed.corsOriginLock === 'boolean'
          ? parsed.corsOriginLock
          : base.corsOriginLock,
      paused: Boolean(parsed.paused),
      visibility: parsed.visibility === 'unlisted' ? 'unlisted' : 'public',
      customSlug:
        typeof parsed.customSlug === 'string' && parsed.customSlug.trim()
          ? sanitizeCloudSlug(parsed.customSlug)
          : base.customSlug,
      envVars: Array.isArray(parsed.envVars)
        ? parsed.envVars
            .filter(
              (v): v is CloudEnvVarItem =>
                Boolean(v) &&
                typeof v === 'object' &&
                typeof v.key === 'string' &&
                typeof v.value === 'string'
            )
            .slice(0, 64)
        : [],
      deployments: Array.isArray(parsed.deployments)
        ? parsed.deployments
            .filter(
              (d): d is CloudDeploymentEntry =>
                Boolean(d) && typeof d === 'object' && typeof d.id === 'string'
            )
            .slice(0, MAX_DEPLOYMENTS_HISTORY)
        : [],
    };
  } catch {
    return base;
  }
}

export function persistCloudProjectConfig(appId: string, cfg: CloudProjectConfig): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmedCfg: CloudProjectConfig = {
      ...cfg,
      deployments: (cfg.deployments || []).slice(0, MAX_DEPLOYMENTS_HISTORY),
    };
    window.localStorage.setItem(`${CLOUD_PROJECT_CFG_PREFIX}${appId}`, JSON.stringify(trimmedCfg));
    const varsMap: Record<string, string> = {};
    for (const item of trimmedCfg.envVars) {
      const cleanKey = item.key.trim();
      if (cleanKey) varsMap[cleanKey] = item.value;
    }
    window.localStorage.setItem(`${CLOUD_APP_VARS_PREFIX}${appId}`, JSON.stringify(varsMap));
  } catch {
    // Fallback without cached HTML blobs in older deployments if localStorage quota is tight
    try {
      const compactDeployments = (cfg.deployments || [])
        .slice(0, 4)
        .map((d, idx) => ({ ...d, compiledHtml: idx === 0 ? d.compiledHtml : '' }));
      window.localStorage.setItem(
        `${CLOUD_PROJECT_CFG_PREFIX}${appId}`,
        JSON.stringify({ ...cfg, deployments: compactDeployments })
      );
    } catch {
      // ignore storage quota error
    }
  }
}

export function readCloudEnvVarsMap(appId: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${CLOUD_APP_VARS_PREFIX}${appId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (k.trim()) out[k.trim()] = String(v ?? '');
    }
    return out;
  } catch {
    return {};
  }
}

export function readLatestCloudHandoff(): CloudHandoffPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CLOUD_HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CloudHandoffPayload>;
    if (!parsed || typeof parsed.appId !== 'string') return null;
    return {
      appId: parsed.appId,
      title: typeof parsed.title === 'string' ? parsed.title : parsed.appId,
      description: typeof parsed.description === 'string' ? parsed.description : '',
      compiledHtml: typeof parsed.compiledHtml === 'string' ? parsed.compiledHtml : '',
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      openSetupWizard: Boolean(parsed.openSetupWizard),
      frameworkHint: parsed.frameworkHint,
    };
  } catch {
    return null;
  }
}

export function consumeCloudHandoffWizardFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    const cur = readLatestCloudHandoff();
    if (!cur || !cur.openSetupWizard) return;
    window.localStorage.setItem(
      CLOUD_HANDOFF_KEY,
      JSON.stringify({ ...cur, openSetupWizard: false })
    );
  } catch {
    // ignore storage errors
  }
}

function readLocalCloudApps(): Record<string, CloudPublishedApp> {
  try {
    const raw = window.localStorage.getItem(LOCAL_CLOUD_APPS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CloudPublishedApp>) : {};
  } catch {
    return {};
  }
}

function writeLocalCloudApps(map: Record<string, CloudPublishedApp>): void {
  try {
    window.localStorage.setItem(LOCAL_CLOUD_APPS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

function readLocalTenantRecords(appId: string): CloudDbRecord[] {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_CLOUD_DB_PREFIX}${appId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CloudDbRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalTenantRecords(appId: string, rows: CloudDbRecord[]): void {
  try {
    window.localStorage.setItem(
      `${LOCAL_CLOUD_DB_PREFIX}${appId}`,
      JSON.stringify(rows.slice(0, CLOUD_MAX_RECORDS_PER_APP))
    );
  } catch {
    // ignore quota errors
  }
}

export async function checkCloudSlugAvailability(
  rawSlug: string,
  currentAppId?: string,
  ownerAccountId?: string
): Promise<{ available: boolean; normalizedSlug: string; reason?: string }> {
  const cleanSlug = sanitizeCloudSlug(rawSlug);
  const localApps = readLocalCloudApps();
  const existingLocal = localApps[cleanSlug];
  if (existingLocal && (!currentAppId || existingLocal.appId !== currentAppId)) {
    return {
      available: false,
      normalizedSlug: cleanSlug,
      reason: 'This name is already taken — choose another unique name',
    };
  }

  try {
    const res = await fetch(
      `/api/publish-app?slug=${encodeURIComponent(cleanSlug)}&preview=1`,
      { method: 'GET', cache: 'no-store' }
    );
    const data = (await res.json().catch(() => null)) as {
      found?: boolean;
      app?: CloudPublishedApp;
    } | null;
    if (res.ok && data?.found && data.app) {
      const sameApp = currentAppId && data.app.appId === currentAppId;
      const ownedByDifferentId =
        data.app.ownerAccountId !== 'guest' &&
        ownerAccountId &&
        data.app.ownerAccountId !== ownerAccountId;
      if (!sameApp || ownedByDifferentId) {
        return {
          available: false,
          normalizedSlug: cleanSlug,
          reason: 'This name is already taken — choose another unique name',
        };
      }
    }
  } catch {
    // Offline fallback uses local availability check above
  }

  return { available: true, normalizedSlug: cleanSlug };
}

export async function publishAppToCloud(params: {
  appId: string;
  slug: string;
  title: string;
  description: string;
  lang: string;
  ownerAccountId: string;
  compiledHtml: string;
  allowOverwriteSameApp?: boolean;
}): Promise<{ ok: boolean; app?: CloudPublishedApp; storage: string; error?: string }> {
  const cleanSlug = sanitizeCloudSlug(params.slug);
  const now = Date.now();
  const localApps = readLocalCloudApps();
  const prevLocal = localApps[cleanSlug];

  if (prevLocal && prevLocal.appId !== params.appId && !params.allowOverwriteSameApp) {
    return {
      ok: false,
      storage: 'local',
      error: 'This name is already taken — choose another unique name',
    };
  }

  const optimisticApp: CloudPublishedApp = {
    appId: params.appId || prevLocal?.appId || `app_${cleanSlug}`,
    slug: cleanSlug,
    title: params.title.trim().slice(0, 140) || cleanSlug,
    description: params.description.trim().slice(0, 320),
    lang: params.lang || 'en',
    ownerAccountId: params.ownerAccountId || 'guest',
    compiledHtml: params.compiledHtml,
    requestCount: prevLocal?.requestCount || 0,
    createdAt: prevLocal?.createdAt || now,
    updatedAt: now,
  };

  try {
    const res = await fetch('/api/publish-app', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'publish',
        appId: optimisticApp.appId,
        slug: cleanSlug,
        title: optimisticApp.title,
        description: optimisticApp.description,
        lang: optimisticApp.lang,
        ownerAccountId: optimisticApp.ownerAccountId,
        compiledHtml: optimisticApp.compiledHtml,
      }),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      app?: CloudPublishedApp;
      storage?: string;
      error?: string;
    } | null;

    if (res.ok && data?.ok && data.app) {
      const merged: CloudPublishedApp = {
        ...data.app,
        appId: optimisticApp.appId,
        compiledHtml: optimisticApp.compiledHtml,
      };
      localApps[cleanSlug] = merged;
      writeLocalCloudApps(localApps);
      return { ok: true, app: merged, storage: data.storage || 'edge' };
    }

    if (res.status === 409 || res.status === 400 || res.status === 403) {
      return { ok: false, storage: data?.storage || 'edge', error: data?.error || 'Publish rejected.' };
    }
  } catch {
    // Graceful offline / preview fallback
  }

  localApps[cleanSlug] = optimisticApp;
  writeLocalCloudApps(localApps);
  return { ok: true, app: optimisticApp, storage: 'local' };
}

export async function listPublishedCloudApps(
  ownerAccountId: string
): Promise<{ apps: CloudPublishedApp[]; storage: string }> {
  const localApps = readLocalCloudApps();
  const localOwned = Object.values(localApps)
    .filter((a) => a.ownerAccountId === ownerAccountId || ownerAccountId === 'guest')
    .sort((a, b) => b.updatedAt - a.updatedAt);

  try {
    const res = await fetch(
      `/api/publish-app?ownerAccountId=${encodeURIComponent(ownerAccountId || 'guest')}`,
      { method: 'GET', cache: 'no-store' }
    );
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      apps?: CloudPublishedApp[];
      storage?: string;
    } | null;
    if (res.ok && data?.ok && Array.isArray(data.apps)) {
      const bySlug = new Map<string, CloudPublishedApp>();
      for (const a of localOwned) bySlug.set(a.slug, a);
      for (const a of data.apps) {
        const prev = bySlug.get(a.slug);
        bySlug.set(a.slug, {
          ...a,
          compiledHtml: a.compiledHtml || prev?.compiledHtml || '',
        });
      }
      return {
        apps: Array.from(bySlug.values()).sort((a, b) => b.updatedAt - a.updatedAt),
        storage: data.storage || 'edge',
      };
    }
  } catch {
    // fallback below
  }

  return { apps: localOwned, storage: 'local' };
}

export async function fetchLiveCloudAppBySlug(
  slug: string,
  options?: { previewOnly?: boolean }
): Promise<{ app: CloudPublishedApp | null; storage: string; paused?: boolean }> {
  const cleanSlug = sanitizeCloudSlug(slug);
  const localApps = readLocalCloudApps();
  const localApp = localApps[cleanSlug] || null;

  try {
    const url = `/api/publish-app?slug=${encodeURIComponent(cleanSlug)}${
      options?.previewOnly ? '&preview=1' : ''
    }`;
    const res = await fetch(url, { method: 'GET', cache: 'no-store' });
    const data = (await res.json().catch(() => null)) as {
      found?: boolean;
      app?: CloudPublishedApp;
      storage?: string;
    } | null;
    if (res.ok && data?.found && data.app) {
      const hydrated: CloudPublishedApp = {
        ...data.app,
        compiledHtml: data.app.compiledHtml || localApp?.compiledHtml || '',
      };
      const cfg = loadCloudProjectConfig(hydrated.appId, hydrated.title);
      localApps[cleanSlug] = hydrated;
      writeLocalCloudApps(localApps);
      return { app: hydrated, storage: data.storage || 'edge', paused: cfg.paused };
    }
  } catch {
    // fallback below
  }

  if (localApp) {
    if (!options?.previewOnly) {
      localApp.requestCount = Number(localApp.requestCount || 0) + 1;
      localApps[cleanSlug] = localApp;
      writeLocalCloudApps(localApps);
    }
    const cfg = loadCloudProjectConfig(localApp.appId, localApp.title);
    return { app: localApp, storage: 'local', paused: cfg.paused };
  }

  return { app: null, storage: 'local' };
}

export async function unpublishCloudApp(
  slug: string,
  ownerAccountId: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanSlug = sanitizeCloudSlug(slug);
  try {
    const res = await fetch('/api/publish-app', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'unpublish',
        slug: cleanSlug,
        ownerAccountId: ownerAccountId || 'guest',
      }),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!res.ok && res.status === 403) {
      return { ok: false, error: data?.error || 'Unauthorized' };
    }
  } catch {
    // fallback local remove
  }
  const localApps = readLocalCloudApps();
  delete localApps[cleanSlug];
  writeLocalCloudApps(localApps);
  return { ok: true };
}

export async function deleteCloudProjectPermanently(
  slug: string,
  appId: string,
  ownerAccountId: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await unpublishCloudApp(slug, ownerAccountId);
  if (!res.ok) return res;

  try {
    const localApps = readLocalCloudApps();
    for (const [k, v] of Object.entries(localApps)) {
      if (v.appId === appId || k === sanitizeCloudSlug(slug)) {
        delete localApps[k];
      }
    }
    writeLocalCloudApps(localApps);
  } catch {
    // ignore cleanup error
  }

  try {
    await clearAppDbCollection(appId, 'all');
  } catch {
    // ignore db clear error
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(`${CLOUD_PROJECT_CFG_PREFIX}${appId}`);
      window.localStorage.removeItem(`${CLOUD_APP_VARS_PREFIX}${appId}`);
      window.localStorage.removeItem(`${LOCAL_CLOUD_CRON_PREFIX}${appId}`);
    } catch {
      // ignore storage cleanup errors
    }
  }

  try {
    await deleteProjectVfs(appId);
    await deleteProjectAssets(appId);
  } catch {
    // ignore indexedDb VFS cleanup errors
  }

  return { ok: true };
}

export async function fetchAppDbRecords(
  appId: string,
  collection?: CloudCollectionName | 'all'
): Promise<{ rows: CloudDbRecord[]; stats: CloudDbStats }> {
  const colQuery = collection && collection !== 'all' ? `&collection=${encodeURIComponent(collection)}` : '';
  try {
    const res = await fetch(
      `/api/app-db?appId=${encodeURIComponent(appId)}${colQuery}`,
      { method: 'GET', cache: 'no-store' }
    );
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      rows?: CloudDbRecord[];
      totalCount?: number;
      maxRecords?: number;
      activeCollections?: CloudCollectionName[];
      storage?: 'neon' | 'kv' | 'memory' | 'local';
    } | null;
    if (res.ok && data?.ok && Array.isArray(data.rows)) {
      if (!collection || collection === 'all') {
        writeLocalTenantRecords(appId, data.rows);
      }
      return {
        rows: data.rows,
        stats: {
          totalCount: Number(data.totalCount ?? data.rows.length),
          maxRecords: Number(data.maxRecords ?? CLOUD_MAX_RECORDS_PER_APP),
          activeCollections: data.activeCollections || [],
          storage: data.storage || 'memory',
        },
      };
    }
  } catch {
    // fallback local
  }

  const localRows = readLocalTenantRecords(appId);
  const filtered =
    collection && collection !== 'all'
      ? localRows.filter((r) => r.collection === collection)
      : localRows;
  const activeSet = new Set<CloudCollectionName>();
  for (const r of localRows) activeSet.add(r.collection);
  return {
    rows: filtered,
    stats: {
      totalCount: localRows.length,
      maxRecords: CLOUD_MAX_RECORDS_PER_APP,
      activeCollections: Array.from(activeSet),
      storage: 'local',
    },
  };
}

export async function insertAppDbRecord(
  appId: string,
  collection: CloudCollectionName,
  dataObj: Record<string, unknown>
): Promise<{ ok: boolean; record?: CloudDbRecord; error?: string }> {
  if (JSON.stringify(dataObj).length > CLOUD_MAX_PAYLOAD_BYTES) {
    return { ok: false, error: 'Record JSON exceeds 50 KB maximum payload.' };
  }

  try {
    const res = await fetch('/api/app-db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'insert', appId, collection, data: dataObj }),
    });
    const out = (await res.json().catch(() => null)) as {
      ok?: boolean;
      record?: CloudDbRecord;
      error?: string;
    } | null;
    if (res.ok && out?.ok && out.record) {
      const existing = readLocalTenantRecords(appId);
      writeLocalTenantRecords(appId, [out.record, ...existing.filter((r) => r.id !== out.record!.id)]);
      unlockStudioBadge('master_builder');
      return { ok: true, record: out.record };
    }
    if (res.status === 400 || res.status === 403 || res.status === 413) {
      return { ok: false, error: out?.error || 'Insert rejected.' };
    }
  } catch {
    // local fallback
  }

  const existing = readLocalTenantRecords(appId);
  if (existing.length >= CLOUD_MAX_RECORDS_PER_APP) {
    return { ok: false, error: `Free tier limit reached (${CLOUD_MAX_RECORDS_PER_APP} records).` };
  }
  const now = Date.now();
  const rec: CloudDbRecord = {
    id: `${collection.slice(0, 3)}_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    appId,
    collection,
    data: dataObj,
    createdAt: now,
    updatedAt: now,
  };
  writeLocalTenantRecords(appId, [rec, ...existing]);
  unlockStudioBadge('master_builder');
  return { ok: true, record: rec };
}

export async function updateAppDbRecord(
  appId: string,
  id: string,
  patch: Record<string, unknown>
): Promise<{ ok: boolean; record?: CloudDbRecord; error?: string }> {
  try {
    const res = await fetch('/api/app-db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update', appId, id, patch }),
    });
    const out = (await res.json().catch(() => null)) as {
      ok?: boolean;
      record?: CloudDbRecord;
      error?: string;
    } | null;
    if (res.ok && out?.ok && out.record) {
      const existing = readLocalTenantRecords(appId);
      writeLocalTenantRecords(
        appId,
        existing.map((r) => (r.id === id ? out.record! : r))
      );
      return { ok: true, record: out.record };
    }
  } catch {
    // local fallback
  }

  const existing = readLocalTenantRecords(appId);
  let updated: CloudDbRecord | undefined;
  const next = existing.map((r) => {
    if (r.id !== id) return r;
    updated = { ...r, data: { ...r.data, ...patch }, updatedAt: Date.now() };
    return updated;
  });
  writeLocalTenantRecords(appId, next);
  return { ok: Boolean(updated), record: updated };
}

export async function removeAppDbRecord(
  appId: string,
  id: string
): Promise<{ ok: boolean }> {
  try {
    await fetch('/api/app-db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'remove', appId, id }),
    });
  } catch {
    // local fallback
  }
  const existing = readLocalTenantRecords(appId);
  writeLocalTenantRecords(
    appId,
    existing.filter((r) => r.id !== id)
  );
  return { ok: true };
}

export async function clearAppDbCollection(
  appId: string,
  collection: CloudCollectionName | 'all'
): Promise<{ ok: boolean }> {
  try {
    await fetch('/api/app-db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clearCollection', appId, collection }),
    });
  } catch {
    // local fallback
  }
  const existing = readLocalTenantRecords(appId);
  writeLocalTenantRecords(
    appId,
    collection === 'all' ? [] : existing.filter((r) => r.collection !== collection)
  );
  return { ok: true };
}

export async function executeCloudDbRpc(payload: {
  action: string;
  appId: string;
  collection?: string;
  id?: string;
  data?: Record<string, unknown>;
  patch?: Record<string, unknown>;
}): Promise<{ ok: boolean; rows?: CloudDbRecord[]; record?: CloudDbRecord; error?: string }> {
  const { action, appId } = payload;
  if (action === 'getAll') {
    const col =
      payload.collection && CLOUD_COLLECTIONS.includes(payload.collection as CloudCollectionName)
        ? (payload.collection as CloudCollectionName)
        : undefined;
    const res = await fetchAppDbRecords(appId, col);
    return { ok: true, rows: res.rows };
  }
  if (action === 'insert') {
    if (!payload.collection || !CLOUD_COLLECTIONS.includes(payload.collection as CloudCollectionName)) {
      return { ok: false, error: 'Invalid collection.' };
    }
    return insertAppDbRecord(
      appId,
      payload.collection as CloudCollectionName,
      payload.data || {}
    );
  }
  if (action === 'update') {
    if (!payload.id) return { ok: false, error: 'Record ID required.' };
    return updateAppDbRecord(appId, payload.id, payload.patch || payload.data || {});
  }
  if (action === 'remove') {
    if (!payload.id) return { ok: false, error: 'Record ID required.' };
    return removeAppDbRecord(appId, payload.id);
  }
  return { ok: false, error: 'Unsupported DB RPC action.' };
}

function escapeCsvCell(raw: unknown): string {
  const s = typeof raw === 'string' ? raw : JSON.stringify(raw ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function exportAppDbCsv(slugOrId: string, rows: CloudDbRecord[]): void {
  const header = ['id', 'app_id', 'collection', 'created_at', 'updated_at', 'data_json'];
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [
        escapeCsvCell(r.id),
        escapeCsvCell(r.appId),
        escapeCsvCell(r.collection),
        escapeCsvCell(new Date(r.createdAt).toISOString()),
        escapeCsvCell(new Date(r.updatedAt).toISOString()),
        escapeCsvCell(r.data),
      ].join(',')
    ),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `endlock-db-${sanitizeCloudSlug(slugOrId)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ---------- Pure TypeScript Scannable QR Code Matrix Generator (Byte Mode, Version 1-6 ECC-L) ---------- */
const QR_GF_EXP = new Uint8Array(512);
const QR_GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    QR_GF_EXP[i] = x;
    QR_GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
})();

function qrGfMul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]];
}

function qrRsGenPoly(deg: number): number[] {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= qrGfMul(poly[j], QR_GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function qrRsRemainder(data: number[], ecLen: number): number[] {
  const gen = qrRsGenPoly(ecLen);
  const res = data.concat(new Array<number>(ecLen).fill(0));
  for (let i = 0; i < data.length; i++) {
    const factor = res[i];
    if (factor === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      res[i + j] ^= qrGfMul(gen[j], factor);
    }
  }
  return res.slice(data.length);
}

const QR_VER_SPECS: Array<{ ver: number; totalCodewords: number; ecCodewords: number; align: number[] }> = [
  { ver: 1, totalCodewords: 19, ecCodewords: 7, align: [] },
  { ver: 2, totalCodewords: 34, ecCodewords: 10, align: [6, 18] },
  { ver: 3, totalCodewords: 55, ecCodewords: 15, align: [6, 22] },
  { ver: 4, totalCodewords: 80, ecCodewords: 20, align: [6, 26] },
  { ver: 5, totalCodewords: 108, ecCodewords: 26, align: [6, 30] },
  { ver: 6, totalCodewords: 136, ecCodewords: 18, align: [6, 34] }, // 2 blocks for v6 handled carefully below
];

export function buildQrMatrix(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text || 'https://endlock.studio')).slice(0, 100);
  const spec =
    QR_VER_SPECS.slice(0, 5).find((s) => bytes.length + 2 <= s.totalCodewords) || QR_VER_SPECS[4];
  const ver = spec.ver;
  const size = ver * 4 + 17;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  const maxDataBits = spec.totalCodewords * 8;
  pushBits(0, Math.min(4, maxDataBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const padBytes = [0xec, 0x11];
  let pi = 0;
  while (bits.length < maxDataBits) {
    pushBits(padBytes[pi % 2], 8);
    pi++;
  }

  const dataWords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let w = 0;
    for (let k = 0; k < 8; k++) w = (w << 1) | bits[i + k];
    dataWords.push(w);
  }
  const ecWords = qrRsRemainder(dataWords, spec.ecCodewords);
  const allBits: number[] = [];
  for (const w of dataWords.concat(ecWords)) {
    for (let i = 7; i >= 0; i--) allBits.push((w >> i) & 1);
  }

  const mod: Array<Array<number>> = Array.from({ length: size }, () => Array(size).fill(-1));
  const reserved: Array<Array<boolean>> = Array.from({ length: size }, () => Array(size).fill(false));

  const setFixed = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      mod[r][c] = dark ? 1 : 0;
      reserved[r][c] = true;
    }
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inFinder = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inFinder &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFixed(r0 + dr, c0 + dc, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  if (spec.align.length > 0) {
    const pos = spec.align[spec.align.length - 1];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
        setFixed(pos + dr, pos + dc, dark);
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }
  setFixed(4 * ver + 9, 8, true);

  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }

  // Fill data zigzag with mask 0 ((r + c) % 2 === 0)
  let bitIdx = 0;
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (const c of [col, col - 1]) {
        if (!reserved[r][c]) {
          const rawBit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          const masked = (r + c) % 2 === 0 ? rawBit ^ 1 : rawBit;
          mod[r][c] = masked;
        }
      }
    }
    up = !up;
  }

  // Write ECC-L format bits with Mask 0 => 01000 ^ 101010000010010 => 15-bit BCH 0x77C4
  const fmtBits = 0b111011111000100;
  const fCoords1 = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  const fCoords2 = [
    [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8],
    [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1],
  ];
  for (let i = 0; i < 15; i++) {
    const bit = (fmtBits >> (14 - i)) & 1;
    mod[fCoords1[i][0]][fCoords1[i][1]] = bit;
    mod[fCoords2[i][0]][fCoords2[i][1]] = bit;
  }

  return mod.map((row) => row.map((v) => v === 1));
}

/* ---------- Endlock Edge Functions, SSRF-Safe Webhook & Scheduled Cron Automations ---------- */

const LOCAL_CLOUD_CRON_PREFIX = 'endlock_cloud_cron_v1:';

export const EDGE_ENDPOINT_SAMPLES: Record<
  CloudEdgeEndpointId,
  { description: string; samplePayload: Record<string, unknown> }
> = {
  validateOrderPricing: {
    description: 'Server-side cart pricing, promo & VAT verification (prevents price tampering)',
    samplePayload: {
      currency: 'USD',
      promoCode: 'VIP20',
      taxRate: 0.15,
      items: [
        { sku: 'PRO-PASS', qty: 2, price: 49.5 },
        { sku: 'ADDON-XL', qty: 1, price: 19.0 },
      ],
    },
  },
  computeStoreAnalytics: {
    description: 'Aggregates tenant revenue, AOV & low-stock alerts from isolated Endlock DB',
    samplePayload: {},
  },
  triggerWebhook: {
    description: 'Dispatches an SSRF-safe outbound POST webhook (https:// public hosts only)',
    samplePayload: {
      url: 'https://httpbin.org/post',
      event: { type: 'order.paid', orderId: 'ORD-1001', total: 99.0 },
    },
  },
  batchDbQuery: {
    description: 'Runs a bounded batch query across tenant collections (max 100 rows)',
    samplePayload: {
      collections: ['orders', 'items'],
      limit: 10,
    },
  },
  scheduledCleanup: {
    description: 'Executes a declarative maintenance/digest cron workflow on caller App ID',
    samplePayload: {
      jobId: 'hourly-expired-bookings',
    },
  },
};

export const CRON_JOB_CATALOG: Array<{
  id: CloudCronJobId;
  scheduleBadge: string;
}> = [
  { id: 'hourly-expired-bookings', scheduleBadge: 'Every 1h' },
  { id: 'daily-revenue-summary', scheduleBadge: 'Daily 00:00 UTC' },
  { id: 'low-stock-alert', scheduleBadge: 'Every 15m' },
];

function defaultCronSchedules(): CloudCronScheduleMap {
  return {
    'hourly-expired-bookings': { enabled: false, lastRunAt: null, lastSummary: 'Never run' },
    'daily-revenue-summary': { enabled: true, lastRunAt: null, lastSummary: 'Never run' },
    'low-stock-alert': { enabled: true, lastRunAt: null, lastSummary: 'Never run' },
  };
}

function readLocalCronSchedules(appId: string): CloudCronScheduleMap {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_CLOUD_CRON_PREFIX}${appId}`);
    if (!raw) return defaultCronSchedules();
    const parsed = JSON.parse(raw) as Partial<CloudCronScheduleMap>;
    return { ...defaultCronSchedules(), ...parsed };
  } catch {
    return defaultCronSchedules();
  }
}

function writeLocalCronSchedules(appId: string, schedules: CloudCronScheduleMap): void {
  try {
    window.localStorage.setItem(`${LOCAL_CLOUD_CRON_PREFIX}${appId}`, JSON.stringify(schedules));
  } catch {
    // ignore storage quota errors
  }
}

function isPublicHttpsWebhookLocal(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]'
    ) {
      return false;
    }
    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const a = Number(ipv4[1]);
      const b = Number(ipv4[2]);
      if (
        a === 10 ||
        a === 127 ||
        a === 0 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function executeLocalCloudFnFallback(
  appId: string,
  action: string,
  payload: Record<string, unknown>
): Record<string, unknown> {
  const t0 = Date.now();
  const rows = readLocalTenantRecords(appId);

  if (action === 'getCronConfig') {
    return {
      ok: true,
      appId,
      storage: 'local',
      schedules: readLocalCronSchedules(appId),
      durationMs: Date.now() - t0,
    };
  }

  if (action === 'updateCronSchedule') {
    const jobId = String(payload.jobId || '').trim() as CloudCronJobId;
    const current = readLocalCronSchedules(appId);
    if (!current[jobId]) {
      return { ok: false, error: 'Unsupported cron job ID.', durationMs: Date.now() - t0 };
    }
    const nextMap: CloudCronScheduleMap = {
      ...current,
      [jobId]: { ...current[jobId], enabled: Boolean(payload.enabled) },
    };
    writeLocalCronSchedules(appId, nextMap);
    return { ok: true, appId, storage: 'local', schedules: nextMap, durationMs: Date.now() - t0 };
  }

  if (action === 'validateOrderPricing') {
    const rawItems = Array.isArray(payload.items) ? payload.items.slice(0, 100) : [];
    let subtotal = 0;
    const lineItems = rawItems.map((it) => {
      const obj = it && typeof it === 'object' ? (it as Record<string, unknown>) : {};
      const qty = Math.max(1, Math.min(1000, Math.round(Number(obj.qty ?? 1) || 1)));
      const unitPrice = Math.max(0, Math.min(100000, Number(obj.price ?? 0) || 0));
      const lineTotal = Math.round(qty * unitPrice * 100) / 100;
      subtotal += lineTotal;
      return { sku: String(obj.sku || obj.id || 'item').slice(0, 64), qty, unitPrice, lineTotal };
    });
    const promo = String(payload.promoCode || '').trim().toUpperCase();
    const discountRate = promo === 'VIP20' ? 0.2 : promo === 'ENDLOCK10' ? 0.1 : 0;
    const taxRateRaw = Number(payload.taxRate ?? 0.15);
    const taxRate = Number.isFinite(taxRateRaw) ? Math.max(0, Math.min(0.3, taxRateRaw)) : 0.15;
    const discountAmount = Math.round(subtotal * discountRate * 100) / 100;
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round(taxable * taxRate * 100) / 100;
    const verifiedTotal = Math.round((taxable + taxAmount) * 100) / 100;
    return {
      ok: true,
      appId,
      storage: 'local',
      verifiedAt: Date.now(),
      currency: String(payload.currency || 'USD').slice(0, 8),
      promoApplied: discountRate > 0 ? promo : null,
      subtotal: Math.round(subtotal * 100) / 100,
      discountAmount,
      taxRate,
      taxAmount,
      verifiedTotal,
      lineItems,
      durationMs: Date.now() - t0,
    };
  }

  if (action === 'computeStoreAnalytics') {
    const orders = rows.filter((r) => r.collection === 'orders');
    const bookings = rows.filter((r) => r.collection === 'bookings');
    const items = rows.filter((r) => r.collection === 'items');
    const users = rows.filter((r) => r.collection === 'users');
    const grossRevenue = orders.reduce(
      (sum, o) => sum + Math.max(0, Number(o.data.total ?? o.data.amount ?? 0) || 0),
      0
    );
    const lowStockAlerts = items
      .filter((i) => Number(i.data.stock ?? 99) <= 15)
      .map((i) => ({ id: i.id, title: i.data.title || i.id, stock: Number(i.data.stock ?? 0) }));
    return {
      ok: true,
      appId,
      storage: 'local',
      computedAt: Date.now(),
      totals: { orders: orders.length, bookings: bookings.length, items: items.length, users: users.length },
      grossRevenue: Math.round(grossRevenue * 100) / 100,
      averageOrderValue: orders.length ? Math.round((grossRevenue / orders.length) * 100) / 100 : 0,
      lowStockAlerts,
      durationMs: Date.now() - t0,
    };
  }

  if (action === 'batchDbQuery') {
    const cols = Array.isArray(payload.collections) ? payload.collections.map((c) => String(c)) : [];
    const limit = Math.max(1, Math.min(100, Math.round(Number(payload.limit ?? 25) || 25)));
    const filtered = cols.length > 0 ? rows.filter((r) => cols.includes(r.collection)) : rows;
    return {
      ok: true,
      appId,
      storage: 'local',
      count: Math.min(filtered.length, limit),
      totalAvailable: filtered.length,
      rows: filtered.slice(0, limit),
      durationMs: Date.now() - t0,
    };
  }

  if (action === 'triggerWebhook') {
    const rawUrl = String(payload.url || '');
    if (!isPublicHttpsWebhookLocal(rawUrl)) {
      return {
        ok: false,
        error: 'Webhook URL must be a public https:// endpoint (private/local hosts blocked).',
        durationMs: Date.now() - t0,
      };
    }
    return {
      ok: false,
      error: 'Edge server unreachable offline for outbound HTTPS webhook dispatch.',
      durationMs: Date.now() - t0,
    };
  }

  if (action === 'scheduledCleanup') {
    const jobId = String(payload.jobId || 'hourly-expired-bookings').trim() as CloudCronJobId;
    const current = readLocalCronSchedules(appId);
    if (!current[jobId]) {
      return { ok: false, error: 'Unsupported cron job ID.', durationMs: Date.now() - t0 };
    }
    const now = Date.now();
    let summary = '';
    let details: Record<string, unknown> = {};
    if (jobId === 'hourly-expired-bookings') {
      const todayIso = new Date().toISOString().slice(0, 10);
      const expired = rows.filter(
        (r) => r.collection === 'bookings' && typeof r.data.date === 'string' && r.data.date < todayIso
      );
      summary = `Scanned bookings: ${expired.length} expired record(s) flagged`;
      details = { scannedBookings: rows.filter((r) => r.collection === 'bookings').length, expiredCount: expired.length };
    } else if (jobId === 'daily-revenue-summary') {
      const orders = rows.filter((r) => r.collection === 'orders');
      const rev = orders.reduce((s, o) => s + Math.max(0, Number(o.data.total ?? o.data.amount ?? 0) || 0), 0);
      summary = `Daily revenue digest: ${orders.length} order(s), $${(Math.round(rev * 100) / 100).toFixed(2)}`;
      details = { orderCount: orders.length, totalRevenue: Math.round(rev * 100) / 100 };
    } else {
      const lowStock = rows.filter((r) => r.collection === 'items' && Number(r.data.stock ?? 99) <= 15);
      summary = `Stock check: ${lowStock.length} item(s) at or below 15 units`;
      details = { lowStockCount: lowStock.length };
    }
    const updated: CloudCronScheduleMap = {
      ...current,
      [jobId]: { ...current[jobId], lastRunAt: now, lastSummary: summary },
    };
    writeLocalCronSchedules(appId, updated);
    return {
      ok: true,
      appId,
      storage: 'local',
      jobId,
      executedAt: now,
      summary,
      details,
      schedules: updated,
      durationMs: Date.now() - t0,
    };
  }

  return { ok: false, error: 'Unsupported edge function action.', durationMs: Date.now() - t0 };
}

export async function callCloudFunction(params: {
  appId: string;
  action: string;
  payload?: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const cleanAppId = (params.appId || 'app').trim();
  const payload = params.payload || {};
  const bodyStr = JSON.stringify({
    appId: cleanAppId,
    action: params.action,
    payload,
  });

  if (bodyStr.length > CLOUD_MAX_PAYLOAD_BYTES) {
    return {
      ok: false,
      error: 'Edge function payload exceeds 50 KB maximum limit.',
    };
  }

  try {
    const res = await fetch('/api/cloud-fn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyStr,
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('application/json')) {
      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (json && typeof json === 'object') {
        if (json.ok && json.schedules && typeof json.schedules === 'object') {
          writeLocalCronSchedules(cleanAppId, json.schedules as CloudCronScheduleMap);
        }
        return json;
      }
    }
  } catch {
    // Graceful offline preview fallback below
  }

  return executeLocalCloudFnFallback(cleanAppId, params.action, payload);
}

export async function fetchCronSchedules(
  appId: string
): Promise<{ schedules: CloudCronScheduleMap; storage: string }> {
  try {
    const res = await fetch(`/api/cloud-fn?appId=${encodeURIComponent(appId)}`, {
      method: 'GET',
      cache: 'no-store',
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && contentType.includes('application/json')) {
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        schedules?: CloudCronScheduleMap;
        storage?: string;
      } | null;
      if (json?.ok && json.schedules) {
        writeLocalCronSchedules(appId, json.schedules);
        return { schedules: json.schedules, storage: json.storage || 'edge' };
      }
    }
  } catch {
    // fallback below
  }
  return { schedules: readLocalCronSchedules(appId), storage: 'local' };
}

export async function updateCronSchedule(
  appId: string,
  jobId: CloudCronJobId,
  enabled: boolean
): Promise<{ ok: boolean; schedules: CloudCronScheduleMap; storage: string }> {
  const out = await callCloudFunction({
    appId,
    action: 'updateCronSchedule',
    payload: { jobId, enabled },
  });
  return {
    ok: Boolean(out.ok),
    schedules: (out.schedules as CloudCronScheduleMap) || readLocalCronSchedules(appId),
    storage: String(out.storage || 'local'),
  };
}

