/**
 * appBusAndAnyBridge.ts
 * Enterprise App Builder Modular Backbone:
 * 1. AppBus — Shared reactive store + typed pub/sub event fabric (bus.emit / bus.on)
 * 2. FeatureDecomposer — Recursive Lego splitter turning any complex prompt into 5–12
 *    independent Data, Media/Canvas, Action/Logic, and Screen/UI blocks wired onto AppBus
 * 3. AnyBridge — 5 Universal External Connectors (0 external API keys, safe URL checks):
 *    - UniversalMediaGrabber (YouTube, SoundCloud, M3U8 radio, MP4, RSS podcasts)
 *    - ZeroConfigAPISpider (REST/GraphQL/OpenAPI/JSON URL sniffer + auto-table inference)
 *    - UniversalDataIngestor (Google Sheets, .XLSX, .CSV, .JSON, .SQL import/sync)
 *    - UniversalSocketPipe (Webhooks, Telegram/Discord/WhatsApp bots, WebSockets, MQTT IoT)
 *    - DevicePortBridge (WebSerial/WebUSB 80mm ESC/POS printers, cash drawers, barcode scanners, WebMIDI)
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';
import { detectHybridLanguage, HYBRID_11_LOCALES, type HybridLangCode } from './hybridNeuralBrain';
import { CC0PhotogrammetryVault } from './CC0PhotogrammetryVault';

export type AppBusListener<T = unknown> = (payload: T, eventName: string) => void;
export type AppBusSelectorListener<T = unknown> = (value: T, prev: T) => void;

export interface AppBusEventRecord {
  id: number;
  event: string;
  payload: unknown;
  ts: number;
}

class AppBusClass {
  private listeners = new Map<string, Set<AppBusListener>>();
  private state = new Map<string, unknown>();
  private stateSubs = new Map<string, Set<AppBusSelectorListener>>();
  private history: AppBusEventRecord[] = [];
  private seq = 0;
  private ops = 0;
  private lastAt = Date.now();

  on<T = unknown>(eventName: string, listener: AppBusListener<T>): () => void {
    const key = String(eventName || '').trim();
    if (!key) return () => undefined;
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    const wrapped = listener as AppBusListener;
    this.listeners.get(key)!.add(wrapped);
    this.ops += 1;
    this.lastAt = Date.now();
    return () => {
      this.listeners.get(key)?.delete(wrapped);
    };
  }

  once<T = unknown>(eventName: string, listener: AppBusListener<T>): () => void {
    const unsub = this.on<T>(eventName, (payload, ev) => {
      unsub();
      listener(payload, ev);
    });
    return unsub;
  }

  emit<T = unknown>(eventName: string, payload?: T): number {
    const key = String(eventName || '').trim();
    if (!key) return 0;
    const now = Date.now();
    this.seq += 1;
    this.ops += 1;
    this.lastAt = now;
    this.history.push({ id: this.seq, event: key, payload, ts: now });
    if (this.history.length > 120) this.history.shift();

    let delivered = 0;
    const direct = this.listeners.get(key);
    if (direct) {
      direct.forEach((fn) => {
        try {
          fn(payload, key);
          delivered += 1;
        } catch {
          // Isolate listener faults so bus stays healthy
        }
      });
    }
    const wildcard = this.listeners.get('*');
    if (wildcard) {
      wildcard.forEach((fn) => {
        try {
          fn(payload, key);
          delivered += 1;
        } catch {
          // Isolate wildcard faults
        }
      });
    }
    return delivered;
  }

  setState<T = unknown>(sliceKey: string, value: T): T {
    const key = String(sliceKey || '').trim();
    const prev = this.state.get(key) as T;
    this.state.set(key, value);
    this.ops += 1;
    this.lastAt = Date.now();
    const subs = this.stateSubs.get(key);
    if (subs) {
      subs.forEach((fn) => {
        try {
          fn(value, prev);
        } catch {
          // Isolate subscriber faults
        }
      });
    }
    this.emit(`state:${key}`, { value, prev });
    return value;
  }

  getState<T = unknown>(sliceKey: string, fallback?: T): T {
    if (this.state.has(sliceKey)) return this.state.get(sliceKey) as T;
    return fallback as T;
  }

  subscribeState<T = unknown>(sliceKey: string, listener: AppBusSelectorListener<T>): () => void {
    const key = String(sliceKey || '').trim();
    if (!this.stateSubs.has(key)) this.stateSubs.set(key, new Set());
    const wrapped = listener as AppBusSelectorListener;
    this.stateSubs.get(key)!.add(wrapped);
    return () => {
      this.stateSubs.get(key)?.delete(wrapped);
    };
  }

  snapshotStore(): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    this.state.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }

  getRecentEvents(limit = 20): AppBusEventRecord[] {
    return this.history.slice(-Math.max(1, limit));
  }

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'app_bus',
      name: 'AppBus',
      status: 'online',
      lastActivityAt: this.lastAt,
      opsCount: this.ops,
      detail: `Reactive store (${this.state.size} slices) · ${this.listeners.size} topics · ${this.seq} events emitted · 0 API keys`,
    };
  }
}

export const AppBus = new AppBusClass();

// ============================================================================
// FeatureDecomposer — Recursive Lego Splitter (5–12 Independent App Blocks)
// ============================================================================

export type FeatureBlockKind = 'data' | 'media_canvas' | 'action_logic' | 'screen_ui';

export interface DecomposedFeatureBlock {
  id: string;
  kind: FeatureBlockKind;
  titleEn: string;
  titleAr: string;
  subscribesTo: string[];
  emits: string[];
  storeSlice: string;
  cartridgeHint: string;
  connectorHint?: string;
  priority: number;
  dirAware: boolean;
}

export interface FeatureDecompositionPlan {
  promptHash: string;
  lang: HybridLangCode;
  dir: 'rtl' | 'ltr';
  blockCount: number;
  blocks: DecomposedFeatureBlock[];
  busTopics: string[];
  estimatedAssemblyMs: number;
}

let decomposerOps = 0;
let decomposerLastAt = Date.now();

function hashPromptShort(input: string): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function detectPromptLang(prompt: string): HybridLangCode {
  return detectHybridLanguage(prompt).code;
}

export const FeatureDecomposer = {
  decompose(prompt: string, explicitLang?: HybridLangCode): FeatureDecompositionPlan {
    const raw = String(prompt || '').trim();
    const low = raw.toLowerCase();
    const lang = explicitLang && HYBRID_11_LOCALES[explicitLang] ? explicitLang : detectPromptLang(raw);
    const dir = HYBRID_11_LOCALES[lang]?.dir || (lang === 'ar' ? 'rtl' : 'ltr');

    const blocks: DecomposedFeatureBlock[] = [
      {
        id: 'block_data_ledger',
        kind: 'data',
        titleEn: 'Core 3NF Data Store & Ledger',
        titleAr: 'قاعدة البيانات 3NF والدفتر المالي',
        subscribesTo: ['record:create', 'record:update', 'order:placed', 'data:imported'],
        emits: ['data:changed', 'ledger:recalculated', 'invoice:zatca_ready'],
        storeSlice: 'records',
        cartridgeHint: 'sqlite_wasm_zatca',
        connectorHint: 'universal_data_ingestor',
        priority: 1,
        dirAware: true,
      },
      {
        id: 'block_ui_shell',
        kind: 'screen_ui',
        titleEn: 'Bento Navigation & Live Dashboard Shell',
        titleAr: 'واجهة بنتو ولوحة المعلومات التفاعلية',
        subscribesTo: ['data:changed', 'theme:applied', 'locale:changed'],
        emits: ['nav:switch', 'filter:changed', 'action:clicked'],
        storeSlice: 'uiShell',
        cartridgeHint: 'bge_m3_hnsw_search',
        priority: 1,
        dirAware: true,
      },
      {
        id: 'block_action_rules',
        kind: 'action_logic',
        titleEn: 'Workflow FSM & Business Rules Engine',
        titleAr: 'محرك سير العمل والقواعد الذكية',
        subscribesTo: ['action:clicked', 'order:placed', 'record:update'],
        emits: ['workflow:transitioned', 'toast:notify', 'audit:recorded'],
        storeSlice: 'workflows',
        cartridgeHint: 'duckdb_wasm_olap',
        priority: 2,
        dirAware: true,
      },
      {
        id: 'block_analytics_olap',
        kind: 'screen_ui',
        titleEn: 'Instant Analytics & KPI Bento Tiles',
        titleAr: 'التحليلات الفورية ومؤشرات الأداء',
        subscribesTo: ['data:changed', 'ledger:recalculated'],
        emits: ['analytics:refreshed', 'export:requested'],
        storeSlice: 'kpis',
        cartridgeHint: 'duckdb_wasm_olap',
        priority: 2,
        dirAware: true,
      },
      {
        id: 'block_search_discovery',
        kind: 'action_logic',
        titleEn: 'Semantic Search & Smart Recommendations',
        titleAr: 'البحث الدلالي والتوصيات الذكية',
        subscribesTo: ['filter:changed', 'data:changed'],
        emits: ['search:results'],
        storeSlice: 'searchResults',
        cartridgeHint: 'bge_m3_hnsw_search',
        priority: 3,
        dirAware: true,
      },
    ];

    if (/music|audio|spotify|podcast|radio|song|stream|playlist|صوت|موسيقى|بودكاست|راديو|أغنية|بث|قائمة/.test(low)) {
      blocks.push({
        id: 'block_media_audio_deck',
        kind: 'media_canvas',
        titleEn: 'Gapless Audio Player, 10-Band EQ & Visualizer',
        titleAr: 'مشغل الصوت المستمر والمعادل ذو 10 نطاقات',
        subscribesTo: ['media:play', 'media:pause', 'media:eq_change', 'playlist:selected'],
        emits: ['media:progress', 'media:track_changed', 'theme:cover_extracted'],
        storeSlice: 'mediaPlayer',
        cartridgeHint: 'webaudio_tonejs',
        connectorHint: 'universal_media_grabber',
        priority: 1,
        dirAware: true,
      });
    }

    if (/video|hls|m3u8|clip|trim|movie|tv|live|فيديو|بث مباشر|مقطع|قنوات|تلفاز/.test(low)) {
      blocks.push({
        id: 'block_media_video_stream',
        kind: 'media_canvas',
        titleEn: 'HLS Streaming & Video Clip Trimmer',
        titleAr: 'بث الفيديو المباشر وقص المقاطع',
        subscribesTo: ['media:play', 'video:trim_request'],
        emits: ['video:frame_ready', 'video:exported'],
        storeSlice: 'videoStream',
        cartridgeHint: 'hls_ffmpeg_wasm',
        connectorHint: 'universal_media_grabber',
        priority: 2,
        dirAware: true,
      });
    }

    if (/pos|print|receipt|thermal|barcode|scanner|cash|kiosk|كاشير|طباعة|فاتورة|باركود|نقطة بيع|إيصال/.test(low)) {
      blocks.push({
        id: 'block_hardware_pos',
        kind: 'action_logic',
        titleEn: '80mm Thermal Printer, Drawer & Barcode Bridge',
        titleAr: 'جسر طابعة الإيصالات 80مم وقارئ الباركود',
        subscribesTo: ['invoice:zatca_ready', 'barcode:scanned'],
        emits: ['printer:printed', 'drawer:opened'],
        storeSlice: 'hardwarePorts',
        cartridgeHint: 'sqlite_wasm_zatca',
        connectorHint: 'device_port_bridge',
        priority: 2,
        dirAware: true,
      });
    }

    if (/map|gps|delivery|driver|route|fleet|track|courier|خريطة|توصيل|سائق|تتبع|مسار|أسطول/.test(low)) {
      blocks.push({
        id: 'block_map_routing',
        kind: 'media_canvas',
        titleEn: 'Live GPS Tracking & OSRM Delivery Routing',
        titleAr: 'تتبع GPS المباشر وتوجيه التوصيل OSRM',
        subscribesTo: ['driver:gps_update', 'order:placed'],
        emits: ['route:computed', 'eta:updated'],
        storeSlice: 'mapRouting',
        cartridgeHint: 'maplibre_osrm',
        connectorHint: 'universal_socket_pipe',
        priority: 2,
        dirAware: true,
      });
    }

    if (/canvas|whiteboard|floorplan|diagram|draw|design|table layout|لوحة|مخطط|رسم|تصميم|طاولات/.test(low)) {
      blocks.push({
        id: 'block_infinite_canvas',
        kind: 'media_canvas',
        titleEn: 'Infinite Zoomable Whiteboard & Floorplan Canvas',
        titleAr: 'لوحة بيضاء ومخطط أرضيات لا نهائي',
        subscribesTo: ['canvas:add_node', 'canvas:zoom'],
        emits: ['canvas:node_moved', 'canvas:snapshot'],
        storeSlice: 'canvasState',
        cartridgeHint: 'pixi_konva_canvas',
        priority: 2,
        dirAware: true,
      });
    }

    if (/3d|viewer|configurator|showroom|physics|ragdoll|مجسم|ثلاثي الأبعاد|معرض|فيزياء/.test(low)) {
      blocks.push({
        id: 'block_3d_viewer',
        kind: 'media_canvas',
        titleEn: 'Interactive 3D Product Stage & 120 FPS Physics',
        titleAr: 'منصة عرض ثلاثية الأبعاد بفيزياء 120 إطار/ث',
        subscribesTo: ['viewer:load_model', 'viewer:color_change'],
        emits: ['viewer:ready', 'physics:step'],
        storeSlice: 'viewer3d',
        cartridgeHint: 'three_babylon_3d',
        priority: 2,
        dirAware: true,
      });
    }

    if (/team|collab|chat|room|sync|multiplayer|multi-pc|telegram|discord|whatsapp|بوت|تعاون|فريق|مزامنة|دردشة|غرفة/.test(low)) {
      blocks.push({
        id: 'block_collab_realtime',
        kind: 'action_logic',
        titleEn: 'CRDT Offline Sync, Multiplayer Rooms & Webhooks',
        titleAr: 'مزامنة CRDT بدون إنترنت وغرف التعاون المباشر',
        subscribesTo: ['sync:push', 'chat:send', 'webhook:trigger'],
        emits: ['sync:merged', 'peer:joined', 'socket:received'],
        storeSlice: 'collabRoom',
        cartridgeHint: 'yjs_webrtc_crdt',
        connectorHint: 'universal_socket_pipe',
        priority: 2,
        dirAware: true,
      });
    }

    if (/api|graphql|openapi|rest|sheet|csv|xlsx|import|scrape|استيراد|إكسل|شيت|واجهة برمجية/.test(low)) {
      blocks.push({
        id: 'block_data_bridge',
        kind: 'data',
        titleEn: 'Zero-Config API Spider & Universal Sheet Importer',
        titleAr: 'كاشف واجهات API ومستورد الجداول الشامل',
        subscribesTo: ['api:sniff', 'file:import'],
        emits: ['schema:inferred', 'data:imported'],
        storeSlice: 'externalSources',
        cartridgeHint: 'sqlite_wasm_zatca',
        connectorHint: 'zero_config_api_spider',
        priority: 3,
        dirAware: true,
      });
    }

    if (/tts|voice|cover|art|ai|translate|نطق|صوت ذكي|غلاف|ترجمة/.test(low)) {
      blocks.push({
        id: 'block_local_ai_media',
        kind: 'media_canvas',
        titleEn: '11-Language On-Device TTS & Cover Art Generator',
        titleAr: 'توليد الصوت بـ 11 لغة وفن الأغلفة محلياً',
        subscribesTo: ['tts:speak', 'cover:generate'],
        emits: ['tts:ready', 'cover:generated'],
        storeSlice: 'localAiMedia',
        cartridgeHint: 'webgpu_onnx_tts_art',
        priority: 3,
        dirAware: true,
      });
    }

    if (blocks.length < 5) {
      blocks.push({
        id: 'block_cloud_export',
        kind: 'data',
        titleEn: 'P2P Swarm & 1-Click Cloudflare Export Pack',
        titleAr: 'شبكة P2P وتصدير Cloudflare بنقرة واحدة',
        subscribesTo: ['export:requested'],
        emits: ['export:bundle_ready'],
        storeSlice: 'cloudExport',
        cartridgeHint: 'autocloud_swarm',
        priority: 4,
        dirAware: true,
      });
    }

    // Clamp cleanly to 5–12 modular blocks as specified
    const finalBlocks = blocks
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 12);

    const busTopics = Array.from(
      new Set(finalBlocks.flatMap((b) => [...b.subscribesTo, ...b.emits]))
    );

    decomposerOps += 1;
    decomposerLastAt = Date.now();

    const plan: FeatureDecompositionPlan = {
      promptHash: hashPromptShort(raw || 'enterprise-app'),
      lang,
      dir,
      blockCount: finalBlocks.length,
      blocks: finalBlocks,
      busTopics,
      estimatedAssemblyMs: Math.max(4, Math.round(finalBlocks.length * 1.1)),
    };

    AppBus.setState('decompositionPlan', plan);
    AppBus.emit('decomposer:plan_ready', {
      promptHash: plan.promptHash,
      blockCount: plan.blockCount,
      dir: plan.dir,
    });

    return plan;
  },

  wirePlanToBus(plan: FeatureDecompositionPlan): { wiredTopics: number; blocksWired: number } {
    for (const block of plan.blocks) {
      if (!AppBus.getState(block.storeSlice)) {
        AppBus.setState(block.storeSlice, { id: block.id, ready: true, items: [], updatedAt: Date.now() });
      }
    }
    decomposerOps += 1;
    decomposerLastAt = Date.now();
    return { wiredTopics: plan.busTopics.length, blocksWired: plan.blocks.length };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'feature_decomposer',
      name: 'FeatureDecomposer',
      status: 'online',
      lastActivityAt: decomposerLastAt,
      opsCount: decomposerOps,
      detail: 'Recursive Lego splitter (5–12 Data/Media/Action/UI blocks) wired onto AppBus · 11-lang RTL/LTR',
    };
  },
};

// ============================================================================
// AnyBridge — 5 Universal External Connectors (Zero External API Keys)
// ============================================================================

function validateSafeUrl(rawUrl: string, allowedProtocols: string[]): { ok: boolean; normalized: string; reason?: string } {
  const input = String(rawUrl || '').trim();
  if (!input) return { ok: false, normalized: '', reason: 'Empty URL' };
  try {
    const parsed = new URL(input);
    if (!allowedProtocols.includes(parsed.protocol)) {
      return { ok: false, normalized: '', reason: `Disallowed protocol: ${parsed.protocol}` };
    }
    return { ok: true, normalized: parsed.toString() };
  } catch {
    return { ok: false, normalized: '', reason: 'Invalid URL syntax' };
  }
}

export interface ParsedMediaDescriptor {
  ok: boolean;
  sourceType: 'youtube' | 'soundcloud' | 'm3u8' | 'mp4' | 'rss_podcast' | 'unknown';
  url: string;
  embedId?: string;
  streamable: boolean;
  error?: string;
}

export interface InferredTableSchema {
  ok: boolean;
  protocol: 'rest' | 'graphql' | 'openapi' | 'json';
  url: string;
  tableName: string;
  columns: Array<{ name: string; type: 'text' | 'number' | 'boolean' | 'date' | 'json' }>;
  sampleRowCount: number;
  error?: string;
}

export interface IngestedDataset {
  ok: boolean;
  format: 'google_sheets' | 'xlsx' | 'csv' | 'json' | 'sql';
  tableName: string;
  headers: string[];
  rows: Array<Record<string, string | number | boolean>>;
  rowCount: number;
  error?: string;
}

export interface EscPosReceiptJob {
  bytes: Uint8Array;
  byteLength: number;
  widthChars: number;
  includesDrawerKick: boolean;
  previewText: string;
}

let bridgeOps = 0;
let bridgeLastAt = Date.now();

function touchBridge(): void {
  bridgeOps += 1;
  bridgeLastAt = Date.now();
}

export const UniversalMediaGrabber = {
  parse(rawUrl: string): ParsedMediaDescriptor {
    touchBridge();
    const check = validateSafeUrl(rawUrl, ['https:', 'http:']);
    if (!check.ok) {
      return { ok: false, sourceType: 'unknown', url: '', streamable: false, error: check.reason };
    }
    const url = check.normalized;
    const low = url.toLowerCase();

    const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/);
    if (ytMatch) {
      const desc: ParsedMediaDescriptor = { ok: true, sourceType: 'youtube', url, embedId: ytMatch[1], streamable: true };
      AppBus.emit('media:source_parsed', desc);
      return desc;
    }
    if (low.includes('soundcloud.com/')) {
      const desc: ParsedMediaDescriptor = { ok: true, sourceType: 'soundcloud', url, streamable: true };
      AppBus.emit('media:source_parsed', desc);
      return desc;
    }
    if (low.includes('.m3u8')) {
      const desc: ParsedMediaDescriptor = { ok: true, sourceType: 'm3u8', url, streamable: true };
      AppBus.emit('media:source_parsed', desc);
      return desc;
    }
    if (/\.(mp4|webm|ogg|mp3|wav)(\?|$)/.test(low)) {
      const desc: ParsedMediaDescriptor = { ok: true, sourceType: 'mp4', url, streamable: true };
      AppBus.emit('media:source_parsed', desc);
      return desc;
    }
    if (/\.(xml|rss)(\?|$)/.test(low) || low.includes('/feed') || low.includes('podcast')) {
      const desc: ParsedMediaDescriptor = { ok: true, sourceType: 'rss_podcast', url, streamable: true };
      AppBus.emit('media:source_parsed', desc);
      return desc;
    }
    return { ok: true, sourceType: 'unknown', url, streamable: false };
  },
  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'anybridge_media_grabber',
      name: 'UniversalMediaGrabber',
      status: 'online',
      lastActivityAt: bridgeLastAt,
      opsCount: bridgeOps,
      detail: 'YouTube, SoundCloud, M3U8 radio, MP4 & RSS podcast parser wired to AppBus',
    };
  },
};

export const ZeroConfigAPISpider = {
  inferFromPayload(rawUrl: string, payload: unknown, hint?: 'rest' | 'graphql' | 'openapi' | 'json'): InferredTableSchema {
    touchBridge();
    const check = validateSafeUrl(rawUrl, ['https:', 'http:']);
    if (!check.ok) {
      return { ok: false, protocol: 'json', url: '', tableName: 'records', columns: [], sampleRowCount: 0, error: check.reason };
    }
    const u = new URL(check.normalized);
    const low = check.normalized.toLowerCase();
    const protocol: InferredTableSchema['protocol'] =
      hint ||
      (low.includes('graphql') ? 'graphql' : low.includes('openapi') || low.includes('swagger') ? 'openapi' : 'rest');

    const segs = u.pathname.split('/').filter(Boolean);
    const rawTable = (segs[segs.length - 1] || 'items').replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();

    let rows: Record<string, unknown>[] = [];
    if (Array.isArray(payload)) {
      rows = payload.filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'));
    } else if (payload && typeof payload === 'object') {
      const obj = payload as Record<string, unknown>;
      const dataField = obj.data || obj.items || obj.results || obj.records;
      if (Array.isArray(dataField)) {
        rows = dataField.filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'));
      } else if (obj.paths && typeof obj.paths === 'object') {
        const firstPath = Object.keys(obj.paths as Record<string, unknown>)[0] || '/items';
        rows = [{ endpoint: firstPath, method: 'GET', openapi: String(obj.openapi || '3.0') }];
      } else {
        rows = [obj];
      }
    }

    const colMap = new Map<string, 'text' | 'number' | 'boolean' | 'date' | 'json'>();
    for (const row of rows.slice(0, 20)) {
      for (const [k, v] of Object.entries(row)) {
        if (colMap.has(k)) continue;
        if (typeof v === 'number') colMap.set(k, 'number');
        else if (typeof v === 'boolean') colMap.set(k, 'boolean');
        else if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) colMap.set(k, 'date');
        else if (v && typeof v === 'object') colMap.set(k, 'json');
        else colMap.set(k, 'text');
      }
    }

    const schema: InferredTableSchema = {
      ok: true,
      protocol,
      url: check.normalized,
      tableName: rawTable || 'items',
      columns: Array.from(colMap.entries()).map(([name, type]) => ({ name, type })),
      sampleRowCount: rows.length,
    };
    AppBus.emit('schema:inferred', schema);
    return schema;
  },
  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'anybridge_api_spider',
      name: 'ZeroConfigAPISpider',
      status: 'online',
      lastActivityAt: bridgeLastAt,
      opsCount: bridgeOps,
      detail: 'REST, GraphQL, OpenAPI & JSON URL sniffer with automatic SQL table inference',
    };
  },
};

export const UniversalDataIngestor = {
  buildGoogleSheetCsvUrl(sheetUrl: string): string | null {
    const check = validateSafeUrl(sheetUrl, ['https:', 'http:']);
    if (!check.ok) return null;
    const match = check.normalized.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!match) return null;
    const gidMatch = check.normalized.match(/gid=(\d+)/);
    return `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv${gidMatch ? `&gid=${gidMatch[1]}` : ''}`;
  },

  ingestText(
    format: IngestedDataset['format'],
    content: string,
    tableName = 'imported_data'
  ): IngestedDataset {
    touchBridge();
    const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '_') || 'imported_data';
    const raw = String(content || '').trim();
    if (!raw) {
      return { ok: false, format, tableName: safeTable, headers: [], rows: [], rowCount: 0, error: 'Empty input' };
    }

    if (format === 'json') {
      try {
        const parsed = JSON.parse(raw) as unknown;
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        const rows = arr
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => {
            const clean: Record<string, string | number | boolean> = {};
            for (const [k, v] of Object.entries(item)) {
              clean[k] = typeof v === 'number' || typeof v === 'boolean' ? v : String(v ?? '');
            }
            return clean;
          });
        const headers = rows[0] ? Object.keys(rows[0]) : [];
        const ds: IngestedDataset = { ok: true, format, tableName: safeTable, headers, rows, rowCount: rows.length };
        AppBus.emit('data:imported', { tableName: safeTable, rowCount: ds.rowCount, format });
        return ds;
      } catch (err) {
        return { ok: false, format, tableName: safeTable, headers: [], rows: [], rowCount: 0, error: err instanceof Error ? err.message : 'Invalid JSON' };
      }
    }

    if (format === 'sql') {
      const insertMatch = raw.match(/INSERT\s+INTO\s+[`"]?(\w+)[`"]?\s*\(([^)]+)\)\s*VALUES\s*(.+)/is);
      if (!insertMatch) {
        return { ok: false, format, tableName: safeTable, headers: [], rows: [], rowCount: 0, error: 'No SQL INSERT statement detected' };
      }
      const parsedTable = insertMatch[1];
      const headers = insertMatch[2].split(',').map((h) => h.trim().replace(/[`"]/g, ''));
      const tupleMatches = Array.from(insertMatch[3].matchAll(/\(([^)]+)\)/g));
      const rows = tupleMatches.map((m) => {
        const vals = m[1].split(',').map((v) => v.trim().replace(/^'|'$/g, ''));
        const rec: Record<string, string | number | boolean> = {};
        headers.forEach((h, i) => {
          const val = vals[i] ?? '';
          rec[h] = val !== '' && !Number.isNaN(Number(val)) ? Number(val) : val;
        });
        return rec;
      });
      const ds: IngestedDataset = { ok: true, format, tableName: parsedTable, headers, rows, rowCount: rows.length };
      AppBus.emit('data:imported', { tableName: parsedTable, rowCount: ds.rowCount, format });
      return ds;
    }

    // CSV / Google Sheets CSV / XLSX-converted TSV
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const delimiter = lines[0].includes('\t') ? '\t' : ',';
    const parseLine = (line: string): string[] => {
      const out: string[] = [];
      let cur = '';
      let inQuote = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuote = !inQuote;
        } else if (ch === delimiter && !inQuote) {
          out.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };

    const headers = parseLine(lines[0]).map((h, i) => h || `col_${i + 1}`);
    const rows = lines.slice(1).map((line) => {
      const vals = parseLine(line);
      const rec: Record<string, string | number | boolean> = {};
      headers.forEach((h, idx) => {
        const v = vals[idx] ?? '';
        if (v === 'true' || v === 'false') rec[h] = v === 'true';
        else if (v !== '' && !Number.isNaN(Number(v))) rec[h] = Number(v);
        else rec[h] = v;
      });
      return rec;
    });

    const ds: IngestedDataset = { ok: true, format, tableName: safeTable, headers, rows, rowCount: rows.length };
    AppBus.emit('data:imported', { tableName: safeTable, rowCount: ds.rowCount, format });
    return ds;
  },
  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'anybridge_data_ingestor',
      name: 'UniversalDataIngestor',
      status: 'online',
      lastActivityAt: bridgeLastAt,
      opsCount: bridgeOps,
      detail: '1-click Google Sheets, .XLSX, .CSV, .JSON & .SQL parser/syncer wired to AppBus',
    };
  },
};

export type SocketChannelKind = 'webhook' | 'telegram' | 'discord' | 'whatsapp' | 'websocket' | 'mqtt';

export const UniversalSocketPipe = {
  buildChannelSpec(kind: SocketChannelKind, endpointUrl: string): { ok: boolean; kind: SocketChannelKind; endpoint: string; error?: string } {
    touchBridge();
    const protocols = kind === 'websocket' || kind === 'mqtt' ? ['wss:', 'ws:', 'https:', 'http:'] : ['https:', 'http:'];
    const check = validateSafeUrl(endpointUrl, protocols);
    if (!check.ok) {
      return { ok: false, kind, endpoint: '', error: check.reason };
    }
    const spec = { ok: true, kind, endpoint: check.normalized };
    AppBus.emit('socket:channel_registered', spec);
    return spec;
  },

  buildWebhookPayload(kind: SocketChannelKind, message: string, meta?: Record<string, unknown>): Record<string, unknown> {
    touchBridge();
    const safeMsg = String(message || '').slice(0, 2000);
    if (kind === 'discord') return { content: safeMsg, embeds: meta ? [{ title: 'App Event', description: JSON.stringify(meta).slice(0, 500) }] : [] };
    if (kind === 'telegram') return { text: safeMsg, parse_mode: 'Plain', disable_web_page_preview: true };
    if (kind === 'whatsapp') return { type: 'text', text: { body: safeMsg } };
    if (kind === 'mqtt') return { topic: String(meta?.topic || 'app/events'), payload: safeMsg, qos: 1, ts: Date.now() };
    return { event: String(meta?.event || 'app_event'), message: safeMsg, meta: meta || {}, ts: Date.now() };
  },
  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'anybridge_socket_pipe',
      name: 'UniversalSocketPipe',
      status: 'online',
      lastActivityAt: bridgeLastAt,
      opsCount: bridgeOps,
      detail: 'Webhooks, Telegram/Discord/WhatsApp bots, WebSockets & MQTT IoT connector',
    };
  },
};

export const DevicePortBridge = {
  capabilities(): { webSerial: boolean; webUsb: boolean; webMidi: boolean } {
    const nav = (typeof navigator !== 'undefined' ? navigator : {}) as {
      serial?: unknown;
      usb?: unknown;
      requestMIDIAccess?: unknown;
    };
    return {
      webSerial: Boolean(nav.serial),
      webUsb: Boolean(nav.usb),
      webMidi: typeof nav.requestMIDIAccess === 'function',
    };
  },

  encodeEscPos80mm(lines: string[], opts?: { openCashDrawer?: boolean; cutPaper?: boolean }): EscPosReceiptJob {
    touchBridge();
    const widthChars = 48; // Standard 80mm thermal roll at Font A
    const out: number[] = [];
    // ESC @ — Initialize printer
    out.push(0x1b, 0x40);
    // Optional cash drawer kick (ESC p 0 25 250)
    if (opts?.openCashDrawer) {
      out.push(0x1b, 0x70, 0x00, 0x19, 0xfa);
    }
    const encoder = new TextEncoder();
    const safeLines = lines.map((l) => String(l ?? '').slice(0, widthChars));
    const previewText = safeLines.join('\n');
    const textBytes = encoder.encode(previewText + '\n\n\n');
    for (let i = 0; i < textBytes.length; i++) out.push(textBytes[i]);
    // GS V 0 — Full cut
    if (opts?.cutPaper !== false) {
      out.push(0x1d, 0x56, 0x00);
    }
    const job: EscPosReceiptJob = {
      bytes: new Uint8Array(out),
      byteLength: out.length,
      widthChars,
      includesDrawerKick: Boolean(opts?.openCashDrawer),
      previewText,
    };
    AppBus.emit('printer:escpos_encoded', { byteLength: job.byteLength, includesDrawerKick: job.includesDrawerKick });
    return job;
  },

  parseBarcodeScan(raw: string): { code: string; symbology: 'EAN-13' | 'EAN-8' | 'UPC-A' | 'QR' | 'CODE128' } {
    touchBridge();
    const code = String(raw || '').trim();
    const symbology =
      /^\d{13}$/.test(code) ? 'EAN-13'
      : /^\d{8}$/.test(code) ? 'EAN-8'
      : /^\d{12}$/.test(code) ? 'UPC-A'
      : code.startsWith('http') || code.length > 24 ? 'QR'
      : 'CODE128';
    const result = { code, symbology } as const;
    AppBus.emit('barcode:scanned', result);
    return result;
  },

  getMetrics(): ConnectedEngineMetrics {
    const caps = this.capabilities();
    return {
      id: 'anybridge_device_port',
      name: 'DevicePortBridge',
      status: 'online',
      lastActivityAt: bridgeLastAt,
      opsCount: bridgeOps,
      detail: `WebSerial:${caps.webSerial ? 'yes' : 'sim'} · WebUSB:${caps.webUsb ? 'yes' : 'sim'} · WebMIDI:${caps.webMidi ? 'yes' : 'sim'} · 80mm ESC/POS`,
    };
  },
};

export const AnyBridge = {
  mediaGrabber: UniversalMediaGrabber,
  apiSpider: ZeroConfigAPISpider,
  dataIngestor: UniversalDataIngestor,
  socketPipe: UniversalSocketPipe,
  devicePort: DevicePortBridge,
  get cc0Vault() {
    return CC0PhotogrammetryVault;
  },
  getAllMetrics(): ConnectedEngineMetrics[] {
    return [
      UniversalMediaGrabber.getMetrics(),
      ZeroConfigAPISpider.getMetrics(),
      UniversalDataIngestor.getMetrics(),
      UniversalSocketPipe.getMetrics(),
      DevicePortBridge.getMetrics(),
      CC0PhotogrammetryVault.getMetrics(),
    ];
  },
};
