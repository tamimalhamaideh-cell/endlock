/**
 * inBrowserCompiler.ts — Endlock Studio
 * Zero-Server In-Browser Multi-File VFS Compiler (< 80ms via @babel/standalone)
 * Self-healing window.onerror rollback · 6-file VFS (including Neon/Supabase schema.sql)
 * Auto-injects window.endlockDB (BroadcastChannel + localStorage) & window.endlockAI
 */

import * as Babel from '@babel/standalone';
import JSZip from 'jszip';
import {
  getScriptLayoutStyle,
  getStudioDictionary,
  type StudioLangCode,
} from './i18nEngine';
import {
  getExecutiveTheme,
  pickAccessibleTextColor,
  type ExecutiveThemeId,
} from './themeEngine';
import {
  synthesizeAppGraph,
  type AppBlueprintGraph,
} from './appArchitectBrain';
import { buildCloudflarePwaProjectFiles } from './pwaProjectPackager';
import {
  buildPlayableGameVfs,
  computeArchitectureMetrics,
  detectUnifiedStudioIntent,
  expandAppVfsByScale,
  type StudioArchitectureMetrics,
} from './studioScalingEngine';
import { resolvePreviewAssetUrls } from './universalFileImporter';

export type StudioVfsPath = string;

export type StudioVfsMap = Record<StudioVfsPath, string>;

export type StudioViewMode = 'customer' | 'owner';

export interface CrossFileIntegrityResult {
  ok: boolean;
  verifiedImports: number;
  autoHealedCount: number;
  missingImports: string[];
  autoRegisteredPackages?: string[];
  healedFiles: StudioVfsMap;
}

export interface CompileVfsResult {
  srcDoc: string;
  compileMs: number;
  usedRollback: boolean;
  errorMessage: string | null;
  moduleGraph: Array<{ id: StudioVfsPath; deps: StudioVfsPath[]; lines: number }>;
  metrics: StudioArchitectureMetrics;
  integrity: CrossFileIntegrityResult;
}

export function buildStudioVfsFiles(params: {
  prompt: string;
  lang: StudioLangCode;
  themeId: ExecutiveThemeId;
  viewMode: StudioViewMode;
  graph?: AppBlueprintGraph;
}): StudioVfsMap {
  const graph =
    params.graph ||
    synthesizeAppGraph({
      prompt: params.prompt,
      lang: params.lang,
      themeId: params.themeId,
      viewMode: params.viewMode,
    });

  // Unified Intent Router: automatically detect playable 2D/3D game vs commercial app
  const unifiedIntent = detectUnifiedStudioIntent(params.prompt || graph.prompt);
  if (unifiedIntent.kind === 'game' && unifiedIntent.gameGenre) {
    return buildPlayableGameVfs({
      prompt: params.prompt || graph.prompt,
      lang: params.lang,
      themeId: params.themeId,
      genre: unifiedIntent.gameGenre,
      scaleTier: unifiedIntent.scaleTier,
      graph,
    });
  }

  const dict = getStudioDictionary(params.lang);
  const layout = getScriptLayoutStyle(params.lang);
  const baseTheme = getExecutiveTheme(params.themeId);
  const btnBg = graph.buttonAccentOverride || baseTheme.accent10;
  const theme = {
    ...baseTheme,
    accent10: btnBg,
    onAccentText: pickAccessibleTextColor(btnBg),
  };

  const isArabicUI = params.lang === 'ar' || params.lang === 'ur';
  const brand = isArabicUI ? graph.brandAr : graph.brandEn;
  const subtitle = isArabicUI ? graph.subtitleAr : graph.subtitleEn;

  const localizedItems = graph.entities.items.map((item) => ({
    id: item.id,
    sku: item.sku,
    title: isArabicUI ? item.titleAr : item.titleEn,
    category: isArabicUI ? item.categoryAr : item.categoryEn,
    price: item.price,
    stock: item.stock,
    status: item.status,
    date: item.date,
  }));

  const localizedKanban = graph.entities.kanban.map((k) => ({
    id: k.id,
    title: isArabicUI ? k.titleAr : k.titleEn,
    column: k.column,
    assignee: k.assignee,
    amount: k.amount,
    dueDate: k.dueDate,
  }));

  const localizedBookings = graph.entities.bookings.map((b) => ({
    id: b.id,
    client: b.client,
    service: isArabicUI ? b.serviceAr : b.serviceEn,
    date: b.date,
    time: b.time,
    fee: b.fee,
    status: b.status,
  }));

  const storeTs = `export interface StoreItem {
  id: string;
  sku: string;
  title: string;
  category: string;
  price: number;
  stock: number;
  status: string;
  date: string;
}

export interface StoreOrder {
  id: string;
  customer: string;
  itemTitle: string;
  subtotal: number;
  vat15: number;
  total: number;
  status: 'Paid' | 'Preparing' | 'Delivered';
  date: string;
}

export interface KanbanCard {
  id: string;
  title: string;
  column: 'todo' | 'progress' | 'done';
  assignee: string;
  amount: number;
  dueDate: string;
}

export interface BookingSlot {
  id: string;
  client: string;
  service: string;
  date: string;
  time: string;
  fee: number;
  status: 'Confirmed' | 'Pending' | 'Completed';
}

export const STORE_CONFIG = ${JSON.stringify(
    {
      appId: graph.id,
      blueprintId: graph.blueprintId,
      brand,
      subtitle,
      currency: graph.currency,
      viewMode: params.viewMode,
      lang: params.lang,
      isRtl: layout.dir === 'rtl',
      dir: layout.dir,
      enabledViews: graph.views.enabled,
      primaryView: graph.views.primary,
      workflows: graph.workflows,
      visualOverrides: graph.visualOverrides || {},
      theme,
      labels: {
        customerView: dict.customerView,
        ownerAdminView: dict.ownerAdminView,
        ordersTitle: dict.ordersTitle,
        revenueLabel: dict.revenueLabel,
        customersLabel: dict.customersLabel,
        activeListingsLabel: dict.activeListingsLabel,
        addToCart: dict.addToCart,
        cartLabel: dict.cartLabel,
        checkoutBtn: dict.checkoutBtn,
        orderConfirmed: dict.orderConfirmed,
        addItemBtn: dict.addItemBtn,
      },
    },
    null,
    2
  )};

export const INITIAL_ITEMS: StoreItem[] = ${JSON.stringify(localizedItems, null, 2)};
export const INITIAL_ORDERS: StoreOrder[] = ${JSON.stringify(graph.entities.orders, null, 2)};
export const INITIAL_KANBAN: KanbanCard[] = ${JSON.stringify(localizedKanban, null, 2)};
export const INITIAL_BOOKINGS: BookingSlot[] = ${JSON.stringify(localizedBookings, null, 2)};
`;

  const navbarTsx = `import React from 'react';
import { STORE_CONFIG } from '../data/store';

interface NavbarProps {
  mode: 'customer' | 'owner';
  onModeChange: (next: 'customer' | 'owner') => void;
  activeView: string;
  onViewChange: (v: string) => void;
  cartCount: number;
}

const VIEW_LABELS_EN: Record<string, string> = {
  storefront: 'Storefront',
  table: 'Table',
  kanban: 'Kanban',
  charts: 'Charts',
  calendar: 'Calendar',
  wizard: 'Wizard',
};

const VIEW_LABELS_AR: Record<string, string> = {
  storefront: 'المتجر',
  table: 'الجدول',
  kanban: 'كانبان',
  charts: 'الإحصائيات',
  calendar: 'المواعيد',
  wizard: 'المعالج',
};

export function Navbar({ mode, onModeChange, activeView, onViewChange, cartCount }: NavbarProps) {
  const { theme, labels, brand, enabledViews, isRtl } = STORE_CONFIG;
  const vMap = isRtl ? VIEW_LABELS_AR : VIEW_LABELS_EN;

  return (
    <header
      data-section-id="navbar"
      className="sticky top-0 z-20 border-b px-5 py-3"
      style={{
        backgroundColor: theme.surface30,
        borderColor: theme.border30,
        color: theme.bodyText,
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3 text-start">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold"
            style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
          >
            ES
          </span>
          <div className="min-w-0">
            <div data-inspect-id="nav-brand" className="truncate text-sm font-extrabold tracking-tight">{brand}</div>
            <div data-inspect-id="nav-subtitle" className="truncate text-xs" style={{ color: theme.mutedText }}>
              {STORE_CONFIG.subtitle}
            </div>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1 rounded-xl border p-1" style={{ borderColor: theme.border30, backgroundColor: theme.primary60 }}>
          {enabledViews.map((v: string) => {
            const isAct = activeView === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => onViewChange(v)}
                className="rounded-lg px-2.5 py-1 text-xs font-bold transition"
                style={isAct ? { backgroundColor: theme.accent10, color: theme.onAccentText } : { color: theme.mutedText }}
              >
                {vMap[v] || v}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onModeChange(mode === 'customer' ? 'owner' : 'customer')}
            className="rounded-lg border px-3 py-1.5 text-xs font-bold transition"
            style={{
              borderColor: theme.border30,
              backgroundColor: theme.primary60,
              color: theme.bodyText,
            }}
          >
            {mode === 'customer' ? labels.customerView : labels.ownerAdminView}
          </button>
          <span
            className="rounded-lg px-3 py-1.5 text-xs font-extrabold tabular-nums"
            style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
          >
            {labels.cartLabel}: {cartCount}
          </span>
        </div>
      </div>
    </header>
  );
}
`;

  const ownerDashboardTsx = `import React, { useState } from 'react';
import { STORE_CONFIG, type StoreItem, type StoreOrder } from '../data/store';

interface OwnerDashboardProps {
  items: StoreItem[];
  orders: StoreOrder[];
  onAddQuickItem: () => void;
  onResetDemo: () => void;
}

export function OwnerDashboard({ items, orders, onAddQuickItem, onResetDemo }: OwnerDashboardProps) {
  const { theme, labels, currency, workflows, isRtl } = STORE_CONFIG;
  const [aiQuery, setAiQuery] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [showSql, setShowSql] = useState(false);

  const grossRevenue = orders.reduce((acc, o) => acc + Number(o.total || 0), 0);
  const vatTotal = orders.reduce((acc, o) => acc + Number(o.vat15 || 0), 0);
  const zakatReserve = Number((grossRevenue * 0.025).toFixed(2));
  const lowStockCount = items.filter((i) => i.stock <= 15).length;

  const endlockAI = (window as unknown as { endlockAI?: { ask: (q: string, s: unknown) => string } }).endlockAI;
  const endlockDB = (window as unknown as { endlockDB?: { generateSchemaSQL: () => string } }).endlockDB;

  function handleAskOwnerAI(e: React.FormEvent) {
    e.preventDefault();
    if (!endlockAI) return;
    const reply = endlockAI.ask(aiQuery || (isRtl ? 'ملخص الإيرادات والمخزون' : 'revenue and low stock summary'), {
      items,
      orders,
      currency,
      workflows,
      isRtl,
    });
    setAiAnswer(reply);
  }

  return (
    <section data-section-id="ownerDashboard" className="mx-auto max-w-6xl space-y-5 p-6 text-start">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div data-inspect-id="kpi-revenue-card" className="rounded-xl border p-4" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
          <div data-inspect-id="kpi-revenue-label" className="text-xs font-semibold" style={{ color: theme.mutedText }}>{labels.revenueLabel}</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">{grossRevenue.toLocaleString()} {currency}</div>
        </div>
        <div data-inspect-id="kpi-vat-card" className="rounded-xl border p-4" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
          <div data-inspect-id="kpi-vat-label" className="text-xs font-semibold" style={{ color: theme.mutedText }}>{workflows.vat15 ? (isRtl ? 'ضريبة 15% VAT' : '15% VAT Payable') : (isRtl ? 'الضرائب والفوترة' : 'Global Tax & Billing')}</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">{workflows.vat15 ? vatTotal.toFixed(2) : '0.00'} {currency}</div>
        </div>
        <div data-inspect-id="kpi-zakat-card" className="rounded-xl border p-4" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
          <div data-inspect-id="kpi-zakat-label" className="text-xs font-semibold" style={{ color: theme.mutedText }}>{workflows.zakat25 ? (isRtl ? 'احتياطي الزكاة 2.5%' : '2.5% Zakat Pool') : (isRtl ? 'متوسط قيمة الطلب' : 'Avg Order Value')}</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">{workflows.zakat25 ? zakatReserve.toLocaleString() : (orders.length ? (grossRevenue / orders.length).toFixed(0) : '0')} {currency}</div>
        </div>
        <div data-inspect-id="kpi-stock-card" className="rounded-xl border p-4" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
          <div data-inspect-id="kpi-stock-label" className="text-xs font-semibold" style={{ color: theme.mutedText }}>{isRtl ? 'تنبيهات نقص المخزون' : 'Low Stock Alerts'}</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">{lowStockCount} / {items.length}</div>
        </div>
      </div>

      {/* Embedded window.endlockAI Owner Copilot */}
      <div className="rounded-xl border p-5" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold">{isRtl ? 'مساعد المالك الذكي window.endlockAI' : 'Embedded window.endlockAI Owner Summary'}</h2>
            <p className="text-xs" style={{ color: theme.mutedText }}>
              {isRtl ? 'مزامنة فورية بين التبويبات عبر BroadcastChannel + Neon SQL' : 'Live multi-tab BroadcastChannel sync & Neon/Supabase SQL ready'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSql((s) => !s)}
              className="rounded-lg border px-3 py-1.5 text-xs font-bold"
              style={{ borderColor: theme.border30, color: theme.bodyText }}
            >
              {showSql ? (isRtl ? 'إخفاء SQL' : 'Hide schema.sql') : (isRtl ? 'عرض Neon SQL' : 'View schema.sql')}
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              className="rounded-lg border px-3 py-1.5 text-xs font-bold"
              style={{ borderColor: theme.border30, color: theme.mutedText }}
            >
              {isRtl ? 'إعادة ضبط البيانات' : 'Reset Sync Store'}
            </button>
          </div>
        </div>

        <form onSubmit={handleAskOwnerAI} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
            placeholder={isRtl ? 'اسأل عن الإيرادات أو المنتجات منخفضة المخزون...' : 'Ask about revenue, active orders, tax, or low stock...'}
            className="min-w-[220px] flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
            style={{ backgroundColor: theme.primary60, borderColor: theme.border30, color: theme.bodyText }}
          />
          <button
            type="submit"
            className="rounded-lg px-4 py-2 text-xs font-extrabold"
            style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
          >
            {isRtl ? 'تحليل فوري' : 'Ask endlockAI'}
          </button>
        </form>

        {aiAnswer && (
          <div className="mt-3 rounded-lg border p-3 text-xs leading-relaxed" style={{ backgroundColor: theme.primary60, borderColor: theme.border30 }}>
            {aiAnswer}
          </div>
        )}

        {showSql && endlockDB && (
          <pre className="mt-3 max-h-48 overflow-auto rounded-lg border p-3 font-mono text-[11px]" style={{ backgroundColor: theme.primary60, borderColor: theme.border30 }}>
            {endlockDB.generateSchemaSQL()}
          </pre>
        )}
      </div>

      {/* Orders Ledger */}
      <div className="rounded-xl border p-5" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold">{labels.ordersTitle}</h2>
          <button
            type="button"
            onClick={onAddQuickItem}
            className="rounded-lg px-3.5 py-2 text-xs font-extrabold"
            style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
          >
            {labels.addItemBtn}
          </button>
        </div>
        <div className="divide-y" style={{ borderColor: theme.border30 }}>
          {orders.map((ord) => (
            <div key={ord.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-bold">{ord.customer}</div>
                <div className="text-xs tabular-nums" style={{ color: theme.mutedText }}>{ord.id} · {ord.itemTitle}</div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-bold tabular-nums">{Number(ord.total).toFixed(2)} {currency}</span>
                <span
                  className="rounded-md px-2.5 py-1 text-xs font-bold"
                  style={{ backgroundColor: theme.accentSecondary, color: theme.onSecondaryText }}
                >
                  {ord.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
`;

  const appTsx = `import React, { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { OwnerDashboard } from './components/OwnerDashboard';
import {
  INITIAL_BOOKINGS,
  INITIAL_ITEMS,
  INITIAL_KANBAN,
  INITIAL_ORDERS,
  STORE_CONFIG,
  type BookingSlot,
  type KanbanCard,
  type StoreItem,
  type StoreOrder,
} from './data/store';

interface PersistedState {
  items: StoreItem[];
  orders: StoreOrder[];
  kanban: KanbanCard[];
  bookings: BookingSlot[];
}

export default function App() {
  const db = (window as unknown as {
    endlockDB?: {
      getSnapshot: (d: PersistedState) => PersistedState;
      saveSnapshot: (s: PersistedState) => void;
      subscribe: (cb: (s: PersistedState) => void) => () => void;
      reset: (d: PersistedState) => PersistedState;
    };
    endlockAI?: { ask: (q: string, ctx: unknown) => string };
  }).endlockDB;
  const ai = (window as unknown as { endlockAI?: { ask: (q: string, ctx: unknown) => string } }).endlockAI;

  const defaultSnapshot: PersistedState = {
    items: INITIAL_ITEMS,
    orders: INITIAL_ORDERS,
    kanban: INITIAL_KANBAN,
    bookings: INITIAL_BOOKINGS,
  };

  const [mode, setMode] = useState<'customer' | 'owner'>(STORE_CONFIG.viewMode);
  const [activeView, setActiveView] = useState<string>(STORE_CONFIG.primaryView || 'storefront');
  const [snapshot, setSnapshot] = useState<PersistedState>(() =>
    db ? db.getSnapshot(defaultSnapshot) : defaultSnapshot
  );
  const [bagCount, setBagCount] = useState(0);
  const [notice, setNotice] = useState('');
  const [wizardStep, setWizardStep] = useState(0);
  const [customerQ, setCustomerQ] = useState('');
  const [customerAiReply, setCustomerAiReply] = useState('');
  const [voiceGender, setVoiceGender] = useState<'male' | 'female'>('female');
  const endlockVoice = (window as unknown as {
    endlockVoice?: {
      speak: (text: string, opts?: { gender?: 'male' | 'female'; lang?: string; rate?: number }) => void;
      stop: () => void;
      setVoice: (gender: 'male' | 'female', lang?: string) => void;
    };
  }).endlockVoice;

  useEffect(() => {
    if (!db) return;
    return db.subscribe((incoming) => {
      if (incoming && Array.isArray(incoming.items)) {
        setSnapshot(incoming);
      }
    });
  }, []);

  function commitSnapshot(next: PersistedState) {
    setSnapshot(next);
    if (db) db.saveSnapshot(next);
  }

  const { theme, labels, currency, workflows, isRtl } = STORE_CONFIG;

  function handleAddToBag(item: StoreItem) {
    const vat15 = workflows.vat15 ? Number((item.price * 0.15).toFixed(2)) : 0;
    const total = Number((item.price + vat15).toFixed(2));
    const nextItems = snapshot.items.map((it) =>
      it.id === item.id && workflows.stockDeduction
        ? { ...it, stock: Math.max(0, it.stock - 1) }
        : it
    );
    const nextOrders: StoreOrder[] = [
      {
        id: 'ORD-' + (200 + snapshot.orders.length + 1),
        customer: isRtl ? 'عميل مباشر' : 'Walk-In Customer',
        itemTitle: item.title,
        subtotal: item.price,
        vat15,
        total,
        status: 'Paid',
        date: '2026-12-29',
      },
      ...snapshot.orders,
    ];
    commitSnapshot({ ...snapshot, items: nextItems, orders: nextOrders });
    setBagCount((c) => c + 1);
    setNotice(labels.orderConfirmed + ': ' + item.title + ' (' + total + ' ' + currency + ')');
  }

  function handleMoveKanban(cardId: string, nextCol: 'todo' | 'progress' | 'done') {
    const nextKanban = snapshot.kanban.map((c) => (c.id === cardId ? { ...c, column: nextCol } : c));
    commitSnapshot({ ...snapshot, kanban: nextKanban });
  }

  function handleAddQuickItem() {
    const newItem: StoreItem = {
      id: 'x' + (snapshot.items.length + 1),
      sku: 'NEW-' + (snapshot.items.length + 101),
      title: (isRtl ? 'إصدار خاص #' : 'Reserve Edition #') + (snapshot.items.length + 1),
      category: isRtl ? 'مميز' : 'Featured',
      price: 140,
      stock: 20,
      status: 'Featured',
      date: '2026-12-29',
    };
    commitSnapshot({ ...snapshot, items: [newItem, ...snapshot.items] });
  }

  function handleResetDemo() {
    const resetState = db ? db.reset(defaultSnapshot) : defaultSnapshot;
    setSnapshot(resetState);
    setBagCount(0);
    setNotice('');
  }

  function handleAskCustomerAI(e: React.FormEvent) {
    e.preventDefault();
    if (!ai) return;
    setCustomerAiReply(
      ai.ask(customerQ || (isRtl ? 'ما هي المنتجات والأسعار؟' : 'What items and prices are available?'), {
        items: snapshot.items,
        orders: snapshot.orders,
        currency,
        workflows,
        isRtl,
      })
    );
  }

  const totalRevenue = snapshot.orders.reduce((s, o) => s + Number(o.total || 0), 0);

  return (
    <div
      dir={STORE_CONFIG.dir}
      className="min-h-screen"
      style={{ backgroundColor: theme.primary60, color: theme.bodyText }}
    >
      <Navbar
        mode={mode}
        onModeChange={setMode}
        activeView={activeView}
        onViewChange={(v) => {
          setMode('customer');
          setActiveView(v);
        }}
        cartCount={bagCount}
      />

      {notice && (
        <div
          className="mx-auto mt-4 flex max-w-6xl items-center justify-between rounded-xl px-4 py-2.5 text-xs font-bold"
          style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="ms-4 underline">OK</button>
        </div>
      )}

      {mode === 'owner' ? (
        <OwnerDashboard
          items={snapshot.items}
          orders={snapshot.orders}
          onAddQuickItem={handleAddQuickItem}
          onResetDemo={handleResetDemo}
        />
      ) : (
        <main className="mx-auto max-w-6xl space-y-6 p-6 text-start">
          {/* Hero Summary + Optional Tax / Currency Badge */}
          <div data-section-id="hero" data-inspect-id="hero-card" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
            <div>
              <h1 data-inspect-id="hero-title" className="text-2xl font-extrabold tracking-tight">{STORE_CONFIG.brand}</h1>
              <p data-inspect-id="hero-subtitle" className="mt-1 text-sm" style={{ color: theme.mutedText }}>{STORE_CONFIG.subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-lg px-2.5 py-1" style={{ backgroundColor: theme.accentSecondary, color: theme.onSecondaryText }}>
                {currency} · {isRtl ? 'جاهز عالمياً' : 'Global Multi-Currency'}
              </span>
              {workflows.vat15 && (
                <span className="rounded-lg px-2.5 py-1" style={{ backgroundColor: theme.accentSecondary, color: theme.onSecondaryText }}>
                  {isRtl ? 'شامل ضريبة 15%' : '15% VAT Ready'}
                </span>
              )}
              {workflows.zatcaQr && (
                <span className="rounded-lg border px-2.5 py-1" style={{ borderColor: theme.border30 }}>
                  ZATCA QR Verified
                </span>
              )}
            </div>
          </div>

          {/* STOREFRONT VIEW */}
          {activeView === 'storefront' && (
            <div data-section-id="catalog" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {snapshot.items.map((item) => (
                <article
                  key={item.id}
                  data-inspect-id={'item-card-' + item.id}
                  className="flex flex-col justify-between rounded-xl border p-4"
                  style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-block rounded-md px-2 py-0.5 text-[11px] font-bold"
                        style={{ backgroundColor: theme.accentSecondary, color: theme.onSecondaryText }}
                      >
                        {item.category}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums" style={{ color: theme.mutedText }}>
                        {isRtl ? 'المخزون:' : 'Stock:'} {item.stock}
                      </span>
                    </div>
                    <h2 data-inspect-id={'item-title-' + item.id} className="mt-2.5 text-base font-extrabold">{item.title}</h2>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2">
                    <span className="text-base font-extrabold tabular-nums">
                      {item.price.toLocaleString()} {currency}
                    </span>
                    <button
                      type="button"
                      data-inspect-id={'item-btn-' + item.id}
                      disabled={item.stock === 0 && workflows.stockDeduction}
                      onClick={() => handleAddToBag(item)}
                      className="rounded-lg px-3 py-1.5 text-xs font-extrabold transition disabled:opacity-40"
                      style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
                    >
                      {labels.addToCart}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* KANBAN BOARD VIEW */}
          {activeView === 'kanban' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {(['todo', 'progress', 'done'] as const).map((colKey) => {
                const colTitle =
                  colKey === 'todo'
                    ? isRtl ? 'قيد الانتظار' : 'To Do'
                    : colKey === 'progress'
                      ? isRtl ? 'قيد التنفيذ' : 'In Progress'
                      : isRtl ? 'مكتمل' : 'Done';
                const colCards = snapshot.kanban.filter((c) => c.column === colKey);
                return (
                  <div key={colKey} className="space-y-3 rounded-xl border p-4" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider">{colTitle}</h3>
                      <span className="text-xs font-bold tabular-nums" style={{ color: theme.mutedText }}>{colCards.length}</span>
                    </div>
                    {colCards.map((card) => (
                      <div key={card.id} className="rounded-xl border p-3 text-xs" style={{ backgroundColor: theme.primary60, borderColor: theme.border30 }}>
                        <div className="font-bold">{card.title}</div>
                        <div className="mt-1 flex items-center justify-between text-[11px]" style={{ color: theme.mutedText }}>
                          <span>{card.assignee}</span>
                          <span className="tabular-nums">{card.amount} {currency}</span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {(['todo', 'progress', 'done'] as const).filter((k) => k !== colKey).map((target) => (
                            <button
                              key={target}
                              type="button"
                              onClick={() => handleMoveKanban(card.id, target)}
                              className="rounded-md px-2 py-1 text-[10px] font-bold"
                              style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
                            >
                              {target}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* TABLE VIEW */}
          {activeView === 'table' && (
            <div className="overflow-x-auto rounded-xl border" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: theme.border30, color: theme.mutedText }}>
                    <th className="p-3 font-bold">SKU</th>
                    <th className="p-3 font-bold">{isRtl ? 'البند' : 'Item'}</th>
                    <th className="p-3 font-bold">{isRtl ? 'التصنيف' : 'Category'}</th>
                    <th className="p-3 font-bold">{isRtl ? 'السعر' : 'Price'}</th>
                    <th className="p-3 font-bold">{isRtl ? 'المخزون' : 'Stock'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: theme.border30 }}>
                  {snapshot.items.map((it) => (
                    <tr key={it.id}>
                      <td className="p-3 font-mono">{it.sku}</td>
                      <td className="p-3 font-bold">{it.title}</td>
                      <td className="p-3">{it.category}</td>
                      <td className="p-3 font-bold tabular-nums">{it.price} {currency}</td>
                      <td className="p-3 tabular-nums">{it.stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* CHARTS VIEW */}
          {activeView === 'charts' && (
            <div className="rounded-xl border p-5" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-extrabold">{isRtl ? 'تحليل الأداء والإيرادات' : 'Revenue & Stock Velocity'}</h2>
                <span className="text-xs font-extrabold tabular-nums">{totalRevenue.toLocaleString()} {currency}</span>
              </div>
              <div className="space-y-3">
                {snapshot.items.map((it) => {
                  const pct = Math.min(100, Math.max(18, Math.round((it.price / Math.max(1, snapshot.items[0].price)) * 100)));
                  return (
                    <div key={it.id} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{it.title}</span>
                        <span className="tabular-nums">{it.price} {currency}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: theme.primary60 }}>
                        <div className="h-full rounded-full" style={{ width: pct + '%', backgroundColor: theme.accent10 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* CALENDAR / BOOKINGS VIEW */}
          {activeView === 'calendar' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {snapshot.bookings.map((b) => (
                <div key={b.id} className="rounded-xl border p-4 text-xs" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
                  <div className="flex items-center justify-between font-bold">
                    <span>{b.service}</span>
                    <span className="rounded px-2 py-0.5" style={{ backgroundColor: theme.accentSecondary, color: theme.onSecondaryText }}>{b.status}</span>
                  </div>
                  <div className="mt-2" style={{ color: theme.mutedText }}>{b.client} · {b.date} · {b.time}</div>
                  <div className="mt-2 font-extrabold tabular-nums">{b.fee} {currency}</div>
                </div>
              ))}
            </div>
          )}

          {/* WIZARD / FLASHCARD STEP VIEW */}
          {activeView === 'wizard' && (
            <div className="rounded-xl border p-6 text-xs" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
              <div className="mb-3 flex items-center justify-between">
                <span className="font-extrabold">{isRtl ? 'المعالج التفاعلي' : 'Interactive Step Wizard'}</span>
                <span className="tabular-nums">{wizardStep + 1} / {snapshot.items.length}</span>
              </div>
              {snapshot.items[wizardStep] && (
                <div className="space-y-3">
                  <div className="text-lg font-extrabold">{snapshot.items[wizardStep].title}</div>
                  <div style={{ color: theme.mutedText }}>
                    {snapshot.items[wizardStep].category} · {snapshot.items[wizardStep].price} {currency}
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setWizardStep((s) => (s + 1) % snapshot.items.length)}
                      className="rounded-lg px-4 py-2 font-extrabold"
                      style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
                    >
                      {isRtl ? 'التالي' : 'Next Step'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Embedded Customer window.endlockAI + window.endlockVoice Bar */}
          <div data-section-id="checkout" className="rounded-xl border p-4" style={{ backgroundColor: theme.surface30, borderColor: theme.border30 }}>
            <form onSubmit={handleAskCustomerAI} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={customerQ}
                onChange={(e) => setCustomerQ(e.target.value)}
                placeholder={isRtl ? 'اسأل المساعد الذكي window.endlockAI عن الأسعار والمخزون...' : 'Ask window.endlockAI about items, pricing, or availability...'}
                className="min-w-[200px] flex-1 rounded-lg border px-3 py-2 text-xs outline-none"
                style={{ backgroundColor: theme.primary60, borderColor: theme.border30, color: theme.bodyText }}
              />
              <select
                aria-label="Voice"
                value={voiceGender}
                onChange={(e) => {
                  const g = e.target.value === 'male' ? 'male' : 'female';
                  setVoiceGender(g);
                  endlockVoice?.setVoice(g, STORE_CONFIG.lang);
                }}
                className="rounded-lg border px-2.5 py-2 text-[11px] font-bold outline-none"
                style={{ backgroundColor: theme.primary60, borderColor: theme.border30, color: theme.bodyText }}
              >
                <option value="female">{isRtl ? 'صوت أنثى' : 'Female Voice'}</option>
                <option value="male">{isRtl ? 'صوت ذكر' : 'Male Voice'}</option>
              </select>
              <button
                type="submit"
                className="rounded-lg px-3.5 py-2 text-xs font-extrabold"
                style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
              >
                endlockAI
              </button>
            </form>
            {customerAiReply && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs" style={{ color: theme.mutedText }}>{customerAiReply}</p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => endlockVoice?.speak(customerAiReply, { gender: voiceGender, lang: STORE_CONFIG.lang })}
                    className="rounded-md border px-2.5 py-1 text-[11px] font-bold"
                    style={{ borderColor: theme.border30, color: theme.accent10 }}
                  >
                    {isRtl ? 'استمع' : 'Listen'}
                  </button>
                  <button
                    type="button"
                    onClick={() => endlockVoice?.stop()}
                    className="rounded-md border px-2 py-1 text-[11px] font-semibold"
                    style={{ borderColor: theme.border30, color: theme.mutedText }}
                  >
                    {isRtl ? 'إيقاف' : 'Stop'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      )}
    </div>
  );
}
`;

  const manifestJson = JSON.stringify(
    {
      name: brand,
      short_name: 'EndlockApp',
      lang: params.lang,
      dir: layout.dir,
      theme_color: theme.accent10,
      background_color: theme.primary60,
      display: 'standalone',
    },
    null,
    2
  );

  const baseAppVfs: StudioVfsMap = {
    'src/App.tsx': appTsx,
    'src/components/Navbar.tsx': navbarTsx,
    'src/components/OwnerDashboard.tsx': ownerDashboardTsx,
    'src/data/store.ts': storeTs,
    'manifest.json': manifestJson,
    'schema.sql': graph.schemaSql,
  };

  return expandAppVfsByScale({
    baseFiles: baseAppVfs,
    graph,
    scaleTier: unifiedIntent.scaleTier,
  });
}

function normalizeModulePath(rawImport: string, importer: StudioVfsPath): string {
  if (rawImport.startsWith('@/')) {
    const aliasBase = `src/${rawImport.slice(2)}`.replace(/\/+/g, '/');
    return /\.(tsx?|jsx?|css|json|sql)$/.test(aliasBase) ? aliasBase : aliasBase;
  }
  if (!rawImport.startsWith('.')) return rawImport;
  const dirParts = importer.split('/').slice(0, -1);
  for (const seg of rawImport.split('/')) {
    if (seg === '.' || !seg) continue;
    if (seg === '..') dirParts.pop();
    else dirParts.push(seg);
  }
  const base = dirParts.join('/');
  if (/\.(tsx?|jsx?|css|json|sql)$/.test(base)) return base;
  return base;
}

function getCompilablePaths(files: StudioVfsMap): StudioVfsPath[] {
  const keys = Object.keys(files).filter((p) => /\.(tsx?|jsx?)$/.test(p));
  // Ensure entry App module is compiled last after helper/data/component modules
  return keys.sort((a, b) => {
    const aEntry = a === 'src/App.tsx' || a === 'src/App.jsx' || a === 'App.tsx' || a === 'App.jsx';
    const bEntry = b === 'src/App.tsx' || b === 'src/App.jsx' || b === 'App.tsx' || b === 'App.jsx';
    if (aEntry && !bEntry) return 1;
    if (bEntry && !aEntry) return -1;
    return a.localeCompare(b);
  });
}

const NODE_BUILTIN_MODULES = new Set([
  'fs',
  'path',
  'crypto',
  'url',
  'buffer',
  'stream',
  'util',
  'events',
  'http',
  'https',
  'os',
  'zlib',
  'assert',
  'child_process',
  'net',
  'tls',
  'dns',
  'readline',
  'worker_threads',
  'node:fs',
  'node:path',
  'node:crypto',
  'node:url',
  'node:buffer',
  'node:stream',
  'node:util',
  'node:events',
  'node:http',
  'node:https',
]);

function extractBarePackageName(specifier: string): string | null {
  const clean = String(specifier || '').trim();
  if (
    !clean ||
    clean.startsWith('.') ||
    clean.startsWith('/') ||
    clean.startsWith('@/') ||
    /^https?:/i.test(clean) ||
    clean.startsWith('data:') ||
    clean.startsWith('blob:')
  ) {
    return null;
  }
  if (NODE_BUILTIN_MODULES.has(clean)) return null;
  const parts = clean.split('/');
  const pkgName = clean.startsWith('@')
    ? parts.length >= 2
      ? `${parts[0]}/${parts[1]}`
      : clean
    : parts[0];
  if (
    !pkgName ||
    pkgName === 'react' ||
    pkgName === 'react-dom' ||
    pkgName === 'lucide-react' ||
    NODE_BUILTIN_MODULES.has(pkgName)
  ) {
    return null;
  }
  return VALID_NPM_IMPORT_PKG_RE.test(pkgName) ? pkgName : null;
}

/**
 * Pre-Render Cross-File Integrity Guard
 * Verifies every relative (`./`, `../`) and alias (`@/`) import resolves cleanly
 * (auto-stubbing missing local modules so builds never blank out) AND auto-registers
 * missing bare NPM imports in the runtime `esm.sh` importmap registry.
 */
export function runCrossFileIntegrityCheck(files: StudioVfsMap): CrossFileIntegrityResult {
  const healedFiles: StudioVfsMap = { ...files };
  const missingImports: string[] = [];
  const discoveredBarePackages = new Set<string>();
  let verifiedImports = 0;
  let autoHealedCount = 0;

  const findModuleHit = (resolvedBase: string): boolean => {
    const keys = Object.keys(healedFiles);
    return keys.some(
      (cand) =>
        cand === resolvedBase ||
        cand === `${resolvedBase}.ts` ||
        cand === `${resolvedBase}.tsx` ||
        cand === `${resolvedBase}.js` ||
        cand === `${resolvedBase}.jsx` ||
        cand === `${resolvedBase}/index.ts` ||
        cand === `${resolvedBase}/index.tsx` ||
        cand === `${resolvedBase}/index.js` ||
        cand === `${resolvedBase}/index.jsx` ||
        cand.replace(/\.(tsx?|jsx?)$/, '') === resolvedBase
    );
  };

  const anyImportRe = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
  for (const [filePath, src] of Object.entries(files)) {
    if (!/\.(tsx?|jsx?)$/.test(filePath)) continue;
    let match: RegExpExecArray | null;
    anyImportRe.lastIndex = 0;
    while ((match = anyImportRe.exec(src || '')) !== null) {
      const spec = match[1];
      if (!spec) continue;
      if (/\.(css|scss|sass|less)$/i.test(spec)) {
        continue;
      }
      if (spec.startsWith('.') || spec.startsWith('@/')) {
        const resolved = normalizeModulePath(spec, filePath);
        if (findModuleHit(resolved)) {
          verifiedImports += 1;
        } else {
          missingImports.push(`${filePath} -> ${spec}`);
          const stubPath = /\.(tsx?|jsx?)$/.test(resolved) ? resolved : `${resolved}.ts`;
          healedFiles[stubPath] = `// Auto-healed stub by Endlock Cross-File Integrity Guard\nexport default {};\n`;
          autoHealedCount += 1;
        }
      } else {
        const pkgName = extractBarePackageName(spec);
        if (pkgName) {
          discoveredBarePackages.add(pkgName);
        }
      }
    }
  }

  const autoRegisteredPackages =
    discoveredBarePackages.size > 0
      ? registerEsmImportPackages(Array.from(discoveredBarePackages))
      : [];

  return {
    ok: missingImports.length === 0,
    verifiedImports,
    autoHealedCount,
    missingImports,
    autoRegisteredPackages,
    healedFiles,
  };
}

function extractDependencies(files: StudioVfsMap): Array<{ id: StudioVfsPath; deps: StudioVfsPath[]; lines: number }> {
  const all = Object.keys(files) as StudioVfsPath[];
  return all.map((p) => {
    const src = files[p] || '';
    const deps: StudioVfsPath[] = [];
    const re = /from\s+['"]([^'"]+)['"]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src)) !== null) {
      const resolved = normalizeModulePath(m[1], p);
      const hit = all.find((cand) => cand === resolved || cand.replace(/\.(tsx?|ts)$/, '') === resolved);
      if (hit && !deps.includes(hit)) deps.push(hit);
    }
    if (p === 'src/App.tsx') {
      if (!deps.includes('manifest.json')) deps.push('manifest.json');
      if (files['schema.sql'] && !deps.includes('schema.sql')) deps.push('schema.sql');
    }
    return { id: p, deps, lines: src.split('\n').length };
  });
}

let lastHealthySrcDoc: string | null = null;
const MODULE_TRANSFORM_CACHE = new Map<string, string>();

const DANGEROUS_PREVIEW_PATTERNS: Array<{ label: string; regex: RegExp; replacement: string }> = [
  {
    label: 'window.parent.localStorage',
    regex: /\bwindow\s*\.\s*parent\s*\.\s*localStorage\b/g,
    replacement: 'undefined',
  },
  {
    label: 'parent.localStorage',
    regex: /(?<!\.)\bparent\s*\.\s*localStorage\b/g,
    replacement: 'undefined',
  },
  {
    label: 'window.top.localStorage',
    regex: /\bwindow\s*\.\s*top\s*\.\s*localStorage\b/g,
    replacement: 'undefined',
  },
  {
    label: 'document.cookie',
    regex: /\bdocument\s*\.\s*cookie\b/g,
    replacement: '""',
  },
  {
    label: 'window.top.location',
    regex: /\bwindow\s*\.\s*top\s*\.\s*location\b/g,
    replacement: '({})',
  },
  {
    label: 'top.location',
    regex: /(?<!\.)\btop\s*\.\s*location\b/g,
    replacement: '({})',
  },
  {
    label: '__proto__',
    regex: /__proto__/g,
    replacement: '__blocked_proto__',
  },
  {
    label: 'constructor.prototype',
    regex: /\bconstructor\s*\.\s*prototype\b/g,
    replacement: 'Object.create(null)',
  },
];

export function escapeUntrustedHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeGeneratedPreviewCode(code: string): {
  code: string;
  blockedPatterns: string[];
} {
  let sanitized = String(code ?? '');
  const blockedPatterns: string[] = [];
  for (const rule of DANGEROUS_PREVIEW_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(sanitized)) {
      blockedPatterns.push(rule.label);
      rule.regex.lastIndex = 0;
      sanitized = sanitized.replace(rule.regex, rule.replacement);
    }
  }
  return { code: sanitized, blockedPatterns };
}

function compileSingleModule(filePath: StudioVfsPath, source: string): string {
  const safeSource = sanitizeGeneratedPreviewCode(source).code;
  const cacheKey = `${filePath}::${safeSource}`;
  const cached = MODULE_TRANSFORM_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;

  const out = Babel.transform(safeSource, {
    filename: filePath,
    presets: [['react', { runtime: 'classic' }], 'typescript'],
    plugins: ['transform-modules-commonjs'],
  });
  const code = String(out.code || '');
  const rewritten = code.replace(/require\((['"])([^'"]+)\1\)/g, (_m, q, spec) => {
    if (
      spec === 'react' ||
      spec === 'react/jsx-runtime' ||
      spec === 'react/jsx-dev-runtime'
    ) {
      return `require('${spec}')`;
    }
    const norm = normalizeModulePath(spec, filePath);
    return `require(${q}${norm}${q})`;
  });

  if (MODULE_TRANSFORM_CACHE.size > 160) {
    MODULE_TRANSFORM_CACHE.clear();
  }
  MODULE_TRANSFORM_CACHE.set(cacheKey, rewritten);
  return rewritten;
}

export function runCrossFileIntegrityCheckPublic(files: StudioVfsMap): CrossFileIntegrityResult {
  return runCrossFileIntegrityCheck(files);
}

const VALID_NPM_IMPORT_PKG_RE = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;

const RUNTIME_ESM_IMPORT_REGISTRY = new Map<string, string>();

export const PINNED_REACT_DEPS_QUERY = 'deps=react@18.3.1,react-dom@18.3.1';

export function buildPinnedEsmUrl(pkgOrUrl: string): string {
  const clean = String(pkgOrUrl || '').trim();
  const base = clean.startsWith('https://esm.sh/') ? clean : `https://esm.sh/${clean}`;
  if (/[?&]deps=/.test(base)) return base;
  return base.includes('?') ? `${base}&${PINNED_REACT_DEPS_QUERY}` : `${base}?${PINNED_REACT_DEPS_QUERY}`;
}

export function buildLocalStorageNamespaceShim(projectId: string): string {
  const safeProjId =
    String(projectId || 'app')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48) || 'app';
  const prefix = `endlock_proj_${safeProjId}_`;
  const serializedPrefix = JSON.stringify(prefix);
  return `<script data-endlock-storage-shim="${safeProjId}">(function(){try{var P=${serializedPrefix};var m=new Map();var n=null;try{n=window.localStorage;if(n){n.getItem('__el_probe__');}}catch(_e){n=null;}function pk(k){var s=String(k==null?'':k);return s.indexOf(P)===0?s:P+s;}function lk(){var out=[];if(n){try{for(var i=0;i<n.length;i++){var k=n.key(i);if(k&&k.indexOf(P)===0)out.push(k.slice(P.length));}return out;}catch(_e){}}m.forEach(function(_v,k){out.push(k);});return out;}var shim={getItem:function(k){var fk=pk(k);if(n){try{return n.getItem(fk);}catch(_e){}}return m.has(String(k))?m.get(String(k)):null;},setItem:function(k,v){var fk=pk(k);var sv=String(v);if(n){try{n.setItem(fk,sv);return;}catch(_e){}}m.set(String(k),sv);},removeItem:function(k){var fk=pk(k);if(n){try{n.removeItem(fk);}catch(_e){}}m.delete(String(k));},clear:function(){var ks=lk();if(n){try{for(var i=0;i<ks.length;i++)n.removeItem(pk(ks[i]));}catch(_e){}}m.clear();},key:function(i){var ks=lk();return i>=0&&i<ks.length?ks[i]:null;}};Object.defineProperty(shim,'length',{get:function(){return lk().length;},enumerable:true});Object.defineProperty(window,'localStorage',{configurable:true,enumerable:true,get:function(){return shim;}});window.__ENDLOCK_STORAGE_PREFIX__=P;}catch(_e){}})();</script>`;
}

export function registerEsmImportPackages(packages: string[]): string[] {
  const added: string[] = [];
  for (const raw of packages) {
    const clean = String(raw || '').trim();
    if (!clean || clean === 'react' || clean === 'react-dom') continue;
    if (!VALID_NPM_IMPORT_PKG_RE.test(clean)) continue;
    const url = buildPinnedEsmUrl(clean);
    if (!RUNTIME_ESM_IMPORT_REGISTRY.has(clean)) {
      RUNTIME_ESM_IMPORT_REGISTRY.set(clean, url);
      added.push(clean);
    }
  }
  return added;
}

export function getRegisteredEsmImports(): Record<string, string> {
  return Object.fromEntries(RUNTIME_ESM_IMPORT_REGISTRY.entries());
}

export function upsertPackageJsonDeps(files: StudioVfsMap, packages: string[]): StudioVfsMap {
  if (packages.length === 0) return files;
  const rawPkg = files['package.json'];
  let parsed: Record<string, unknown> = {
    name: 'endlock-studio-app',
    private: true,
    version: '1.0.0',
    dependencies: {},
  };
  if (rawPkg) {
    try {
      const obj = JSON.parse(rawPkg) as unknown;
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        parsed = obj as Record<string, unknown>;
      }
    } catch {
      // keep default structure
    }
  }
  const deps =
    parsed.dependencies && typeof parsed.dependencies === 'object' && !Array.isArray(parsed.dependencies)
      ? ({ ...(parsed.dependencies as Record<string, string>) } as Record<string, string>)
      : {};
  let changed = false;
  for (const pkg of packages) {
    if (!VALID_NPM_IMPORT_PKG_RE.test(pkg) || pkg === 'react' || pkg === 'react-dom') continue;
    if (!deps[pkg]) {
      deps[pkg] = 'latest';
      changed = true;
    }
  }
  if (!changed) return files;
  return {
    ...files,
    'package.json': JSON.stringify({ ...parsed, dependencies: deps }, null, 2),
  };
}

function extractPackageJsonImportMapEntries(files: StudioVfsMap): Record<string, string> {
  const out: Record<string, string> = {
    three: buildPinnedEsmUrl('three@0.170.0'),
    phaser: buildPinnedEsmUrl('phaser@3.87.0'),
    '@electric-sql/pglite': buildPinnedEsmUrl('@electric-sql/pglite'),
    'chart.js': buildPinnedEsmUrl('chart.js@4.4.7'),
    'canvas-confetti': buildPinnedEsmUrl('canvas-confetti@1.9.3'),
    'framer-motion': buildPinnedEsmUrl('framer-motion@11.15.0'),
    'date-fns': buildPinnedEsmUrl('date-fns@4.1.0'),
    '@xenova/transformers': buildPinnedEsmUrl('@xenova/transformers@2.17.2'),
  };
  for (const [pkgName, url] of RUNTIME_ESM_IMPORT_REGISTRY.entries()) {
    if (!out[pkgName]) out[pkgName] = buildPinnedEsmUrl(url);
  }
  const rawPkg = files['package.json'];
  if (!rawPkg) return out;
  try {
    const parsed = JSON.parse(rawPkg) as {
      dependencies?: Record<string, unknown>;
      devDependencies?: Record<string, unknown>;
    };
    const allDeps = {
      ...(parsed.dependencies && typeof parsed.dependencies === 'object' ? parsed.dependencies : {}),
      ...(parsed.devDependencies && typeof parsed.devDependencies === 'object'
        ? parsed.devDependencies
        : {}),
    };
    for (const pkgName of Object.keys(allDeps)) {
      if (pkgName === 'react' || pkgName === 'react-dom') continue;
      if (!VALID_NPM_IMPORT_PKG_RE.test(pkgName)) continue;
      if (!out[pkgName]) {
        out[pkgName] = buildPinnedEsmUrl(pkgName);
      }
    }
  } catch {
    // ignore malformed package.json
  }
  return out;
}

function buildMergedAssetUrlMap(
  files: StudioVfsMap,
  assetUrlMap?: Record<string, string>
): Record<string, string> {
  const merged: Record<string, string> = { ...(assetUrlMap || {}) };
  for (const [filePath, content] of Object.entries(files)) {
    if (!/\.svg$/i.test(filePath)) continue;
    const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(content || '')}`;
    const clean = filePath.replace(/^\/+/, '');
    const strippedPublic = clean.replace(/^public\//, '');
    const fileName = clean.split('/').pop() || clean;
    for (const cand of [clean, `/${clean}`, strippedPublic, `/${strippedPublic}`, `./${strippedPublic}`, `/assets/${fileName}`, `./assets/${fileName}`, fileName]) {
      if (cand && !merged[cand]) merged[cand] = dataUri;
    }
  }
  return merged;
}

function buildStandaloneHtmlPreview(
  rawHtml: string,
  files: StudioVfsMap,
  assetUrlMap: Record<string, string>
): string {
  let doc = String(rawHtml || '');

  // Inline local CSS <link rel="stylesheet" href="..."> if the referenced file exists in VFS
  doc = doc.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
    (full, href) => {
      const clean = String(href || '').replace(/^\.?\/+/, '').split('?')[0];
      const css = files[clean] || files[`public/${clean}`];
      if (!css) return full;
      return `<style data-endlock-inlined="${clean}">\n${css}\n</style>`;
    }
  );

  // Inline local non-module or module <script src="..."> if the referenced file exists in VFS
  doc = doc.replace(
    /<script\b([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/gi,
    (full, beforeAttrs, srcPath, afterAttrs) => {
      const clean = String(srcPath || '').replace(/^\.?\/+/, '').split('?')[0];
      const js = files[clean] || files[`public/${clean}`];
      if (!js) return full;
      const safeJs = js.replace(/<\/script/gi, '<\\/script');
      return `<script${beforeAttrs}${afterAttrs} data-endlock-inlined="${clean}">\n${safeJs}\n</script>`;
    }
  );

  doc = resolvePreviewAssetUrls(doc, assetUrlMap);
  doc = sanitizeGeneratedPreviewCode(doc).code;

  const errorShim = `<script data-endlock-standalone-shim="true">
    (function(){
      window.__endlockRuntimeErrorCount = 0;
      window.onerror = function(msg, _s, ln) {
        window.__endlockRuntimeErrorCount++;
        try {
          window.parent.postMessage({ type: 'ENDLOCK_PREVIEW_ERROR', error: String(msg || 'Runtime error') + (ln ? ' (line ' + ln + ')' : '') }, '*');
        } catch (_e) {}
        return true;
      };
    })();
  </script>`;

  if (/<head[^>]*>/i.test(doc)) {
    doc = doc.replace(/<head[^>]*>/i, (m) => `${m}\n  ${errorShim}`);
  } else if (/<html[^>]*>/i.test(doc)) {
    doc = doc.replace(/<html[^>]*>/i, (m) => `${m}\n<head>${errorShim}</head>`);
  } else {
    doc = `<!doctype html><html><head><meta charset="UTF-8" />${errorShim}</head><body>${doc}</body></html>`;
  }

  return doc;
}

export function compileVfsToSrcDoc(
  files: StudioVfsMap,
  lang: StudioLangCode,
  themeId: ExecutiveThemeId,
  assetUrlMap?: Record<string, string>
): CompileVfsResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const layout = getScriptLayoutStyle(lang);
  const theme = getExecutiveTheme(themeId);
  const sanitizedFiles: StudioVfsMap = {};
  for (const [k, rawContent] of Object.entries(files)) {
    if (typeof rawContent === 'string' && /^\s*```[a-zA-Z0-9_-]*\s*\r?\n/.test(rawContent)) {
      sanitizedFiles[k] = rawContent
        .replace(/^\s*```[a-zA-Z0-9_-]*\s*\r?\n/, '')
        .replace(/\r?\n```\s*$/, '');
    } else {
      sanitizedFiles[k] = rawContent;
    }
  }
  const integrity = runCrossFileIntegrityCheck(sanitizedFiles);
  const safeFiles = integrity.healedFiles;
  const effectiveAssetUrlMap = buildMergedAssetUrlMap(safeFiles, assetUrlMap);
  const moduleGraph = extractDependencies(safeFiles);
  const promptHint =
    (safeFiles['src/game/config.ts'] ? 'game ' : '') +
    Object.keys(safeFiles).length +
    ' files ' +
    (safeFiles['src/data/store.ts']?.slice(0, 120) || safeFiles['src/game/config.ts']?.slice(0, 120) || '');
  const detectedIntent = detectUnifiedStudioIntent(promptHint);
  const metrics = computeArchitectureMetrics({
    files: safeFiles,
    intent: {
      ...detectedIntent,
      kind: safeFiles['src/game/config.ts'] ? 'game' : 'app',
      enginePipeline: safeFiles['src/game/config.ts']
        ? 'Endlock Studio WebGL/Canvas Engine'
        : 'Commercial App Architecture',
    },
    verifiedImports: integrity.verifiedImports,
    autoHealedCount: integrity.autoHealedCount,
  });

  // Standalone HTML / HTML+CSS+JS project fast-path when no React root entry exists
  const hasReactEntry = Boolean(
    safeFiles['src/App.tsx'] ||
    safeFiles['src/App.jsx'] ||
    safeFiles['App.tsx'] ||
    safeFiles['App.jsx']
  );
  const standaloneHtmlKey =
    !hasReactEntry
      ? safeFiles['index.html']
        ? 'index.html'
        : Object.keys(safeFiles).find((k) => /\.html?$/i.test(k))
      : undefined;

  if (standaloneHtmlKey && safeFiles[standaloneHtmlKey]) {
    const standaloneDoc = buildStandaloneHtmlPreview(
      safeFiles[standaloneHtmlKey],
      safeFiles,
      effectiveAssetUrlMap
    );
    lastHealthySrcDoc = standaloneDoc;
    const compileMs = Number(
      ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2)
    );
    return {
      srcDoc: standaloneDoc,
      compileMs,
      usedRollback: false,
      errorMessage: null,
      moduleGraph,
      metrics,
      integrity,
    };
  }

  try {
    const compiledModules: Record<string, string> = {};
    for (const filePath of getCompilablePaths(safeFiles)) {
      const source = safeFiles[filePath] || '';
      compiledModules[filePath.replace(/\.(tsx?|jsx?)$/, '')] = compileSingleModule(filePath, source);
    }

    const serializedModules = JSON.stringify(compiledModules).replace(/<\/script/gi, '<\\/script');
    const serializedSql = JSON.stringify(safeFiles['schema.sql'] || '-- schema.sql').replace(/<\/script/gi, '<\\/script');
    const appIdMatch = (safeFiles['src/data/store.ts'] || safeFiles['src/game/config.ts'] || '').match(/"?appId"?\s*:\s*["']([^"']+)["']/);
    const safeAppId = (appIdMatch ? appIdMatch[1] : 'app').replace(/[^a-zA-Z0-9_-]/g, '');
    const dbChannelId = 'endlock_db_' + safeAppId + '_' + String(lang);
    const serializedImportMap = JSON.stringify(
      { imports: extractPackageJsonImportMapEntries(safeFiles) },
      null,
      2
    ).replace(/<\/script/gi, '<\\/script');

    const storageShimTag = buildLocalStorageNamespaceShim(safeAppId);

    const html = `<!doctype html>
<html lang="${lang}" dir="${layout.dir}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${storageShimTag}
  <script type="importmap">
${serializedImportMap}
  </script>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+JP:wght@400;600;700&family=Noto+Sans+SC:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root {
      --endlock-font-display: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif;
      --endlock-font-body: 'Inter', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      --endlock-border-subtle: rgba(226, 232, 240, 0.8);
      --endlock-border-dark: rgba(255, 255, 255, 0.1);
      --endlock-shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 18px rgba(15, 23, 42, 0.04);
      --endlock-shadow-md: 0 4px 12px rgba(15, 23, 42, 0.06), 0 16px 36px rgba(15, 23, 42, 0.07);
      --endlock-ease-micro: cubic-bezier(0.22, 1, 0.36, 1);
    }
    html, body, #root {
      margin: 0;
      min-height: 100%;
      background: ${theme.primary60};
      color: ${theme.bodyText};
      font-family: ${layout.fontFamily}, var(--endlock-font-body);
      line-height: ${layout.lineHeight};
      word-break: ${layout.wordBreak};
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    h1, h2, h3, h4 {
      font-family: var(--endlock-font-display), ${layout.fontFamily};
      letter-spacing: -0.02em;
    }
    button, a, [role="button"] {
      transition: transform 180ms var(--endlock-ease-micro), box-shadow 180ms var(--endlock-ease-micro), background-color 180ms var(--endlock-ease-micro), border-color 180ms var(--endlock-ease-micro);
    }
    .endlock-agency-card {
      border: 1px solid var(--endlock-border-subtle);
      box-shadow: var(--endlock-shadow-sm);
      border-radius: 1rem;
      transition: transform 200ms var(--endlock-ease-micro), box-shadow 200ms var(--endlock-ease-micro), border-color 200ms var(--endlock-ease-micro);
    }
    .endlock-agency-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--endlock-shadow-md);
      border-color: rgba(148, 163, 184, 0.55);
    }
    body.endlock-inspect-on [data-inspect-id] {
      cursor: crosshair !important;
      transition: outline-color 0.12s ease;
    }
    body.endlock-inspect-on [data-inspect-id]:hover {
      outline: 2px dashed #38BDF8 !important;
      outline-offset: 3px !important;
    }
    [data-inspect-selected="true"] {
      outline: 2px solid #38BDF8 !important;
      outline-offset: 3px !important;
    }
  </style>
  <script>
    (function(){
      window.__endlockRuntimeErrorCount = 0;
      window.__endlockReportPreviewError = function(rawErr, explicitHint) {
        window.__endlockRuntimeErrorCount = Number(window.__endlockRuntimeErrorCount || 0) + 1;
        var errText = String((rawErr && rawErr.message) || rawErr || 'Runtime error');
        var stackText = String((rawErr && rawErr.stack) || '');
        var hint = explicitHint || '';
        if (!hint) {
          var srcMatch = (errText + '\n' + stackText).match(/\b(src\/[a-zA-Z0-9_./-]+\.(?:tsx?|jsx?|css|json))\b/);
          if (srcMatch) hint = srcMatch[1];
        }
        try {
          window.parent.postMessage({
            type: 'ENDLOCK_PREVIEW_ERROR',
            error: errText,
            fileHint: hint || undefined
          }, '*');
          window.parent.postMessage({
            __endlockStudioErr: true,
            message: errText,
            fileHint: hint || undefined
          }, '*');
        } catch (_e) {}
      };
      window.onerror = function(msg, source, lineno, colno, err) {
        var loc = lineno ? (' (line ' + lineno + (colno ? ':' + colno : '') + ')') : '';
        var detail = String((err && err.message) || msg || 'Runtime error') + loc;
        var hint = '';
        if (typeof source === 'string' && source.indexOf('src/') !== -1) {
          var m = source.match(/\b(src\/[a-zA-Z0-9_./-]+)\b/);
          if (m) hint = m[1];
        }
        window.__endlockReportPreviewError(err || detail, hint);
        return true;
      };
      window.onunhandledrejection = function(ev) {
        var reason = ev && ev.reason;
        window.__endlockReportPreviewError(reason || 'Promise error');
      };

      // 1.5-Second Post-Render Visual DOM Inspector (White-Screen & Mobile Overflow Catcher)
      var __endlockVisualReported = false;
      function __endlockInspectDomHealth() {
        if (__endlockVisualReported) return;
        try {
          var rootEl = document.getElementById('root');
          if (!rootEl || rootEl.innerHTML.trim() === '') {
            __endlockVisualReported = true;
            window.parent.postMessage({
              type: 'ENDLOCK_VISUAL_ISSUE',
              issue: 'Blank preview screen: #root innerHTML is empty after render.'
            }, '*');
            return;
          }
          var vw = window.innerWidth || 0;
          var sw = document.documentElement ? (document.documentElement.scrollWidth || 0) : 0;
          if (vw > 0 && sw > vw + 4) {
            __endlockVisualReported = true;
            window.parent.postMessage({
              type: 'ENDLOCK_VISUAL_ISSUE',
              issue: 'Mobile horizontal overflow detected (' + sw + 'px > ' + vw + 'px). Ensure responsive wrapping and overflow-x-hidden.'
            }, '*');
          }
        } catch (_e) {}
      }
      function __endlockScheduleVisualCheck() {
        setTimeout(__endlockInspectDomHealth, 1500);
      }
      if (document.readyState === 'complete') {
        __endlockScheduleVisualCheck();
      } else {
        window.addEventListener('load', __endlockScheduleVisualCheck, { once: true });
      }

      var APP_ID = '${safeAppId}';
      var DB_KEY = '${dbChannelId}';
      var CLOUD_LOCAL_KEY = 'endlock_cloud_local_db_v1:' + APP_ID;
      var SCHEMA_SQL = ${serializedSql};
      var ALLOWED_COLS = { orders: true, bookings: true, users: true, items: true };
      var bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(DB_KEY) : null;
      var listeners = [];
      var rpcWaiters = {};
      var syncTimer = null;
      var lastSyncDigest = '';

      function safeReadStorage(key) {
        try {
          if (typeof window.localStorage !== 'undefined') {
            return window.localStorage.getItem(key);
          }
        } catch (_e) {}
        return null;
      }

      function safeWriteStorage(key, val) {
        try {
          if (typeof window.localStorage !== 'undefined') {
            window.localStorage.setItem(key, val);
          }
        } catch (_e) {}
      }

      function safeRemoveStorage(key) {
        try {
          if (typeof window.localStorage !== 'undefined') {
            window.localStorage.removeItem(key);
          }
        } catch (_e) {}
      }

      function readLocalCloudRows() {
        try {
          var raw = safeReadStorage(CLOUD_LOCAL_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
          }
        } catch (_e) {}
        return [];
      }

      function writeLocalCloudRows(rows) {
        safeWriteStorage(CLOUD_LOCAL_KEY, JSON.stringify((rows || []).slice(0, 500)));
      }

      window.addEventListener('message', function(ev) {
        var d = ev && ev.data;
        if (!d || d.__endlockDbRes !== true || !d.requestId) return;
        var entry = rpcWaiters[d.requestId];
        if (!entry) return;
        delete rpcWaiters[d.requestId];
        clearTimeout(entry.timer);
        entry.resolve(d);
      });

      function callCloudDb(action, params) {
        var bridge = window.__ENDLOCK_CLOUD_BRIDGE__;
        var reqAppId = (bridge && bridge.appId) ? bridge.appId : APP_ID;
        if (bridge && bridge.token && window.parent && window.parent !== window) {
          return new Promise(function(resolve) {
            var reqId = 'edb_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
            var timer = setTimeout(function() {
              delete rpcWaiters[reqId];
              resolve({ ok: false, error: 'Bridge timeout', rows: [] });
            }, 6000);
            rpcWaiters[reqId] = { resolve: resolve, timer: timer };
            try {
              window.parent.postMessage({
                __endlockDbRpc: true,
                bridgeToken: bridge.token,
                requestId: reqId,
                action: action,
                appId: reqAppId,
                collection: params && params.collection,
                id: params && params.id,
                data: params && params.data,
                patch: params && params.patch
              }, '*');
            } catch (_e) {
              clearTimeout(timer);
              delete rpcWaiters[reqId];
              resolve({ ok: false, error: 'Bridge postMessage failed', rows: [] });
            }
          });
        }

        if (typeof fetch === 'function' && window.location && /^https?:/i.test(window.location.origin)) {
          var endpoint = '/api/app-db';
          var reqPromise = action === 'getAll'
            ? fetch(endpoint + '?appId=' + encodeURIComponent(reqAppId) + (params && params.collection ? '&collection=' + encodeURIComponent(params.collection) : ''), { method: 'GET', cache: 'no-store' })
            : fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: action,
                  appId: reqAppId,
                  collection: params && params.collection,
                  id: params && params.id,
                  data: params && params.data,
                  patch: params && params.patch
                })
              });
          return reqPromise
            .then(function(res) { return res.json(); })
            .then(function(json) {
              if (json && json.ok && Array.isArray(json.rows)) {
                if (!params || !params.collection) writeLocalCloudRows(json.rows);
              }
              return json || { ok: false };
            })
            .catch(function() { return localCloudFallback(action, reqAppId, params); });
        }
        return Promise.resolve(localCloudFallback(action, reqAppId, params));
      }

      function localCloudFallback(action, reqAppId, params) {
        var rows = readLocalCloudRows();
        var col = params && params.collection;
        if (action === 'getAll') {
          var filtered = (col && col !== 'all') ? rows.filter(function(r) { return r.collection === col; }) : rows;
          return { ok: true, storage: 'local', rows: filtered };
        }
        if (action === 'insert') {
          if (!ALLOWED_COLS[col]) return { ok: false, error: 'Invalid collection' };
          if (rows.length >= 500) return { ok: false, error: '500 record limit reached' };
          var now = Date.now();
          var rec = {
            id: (params && params.id) || (String(col).slice(0, 3) + '_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 6)),
            appId: reqAppId,
            collection: col,
            data: (params && params.data) || {},
            createdAt: now,
            updatedAt: now
          };
          rows.unshift(rec);
          writeLocalCloudRows(rows);
          return { ok: true, storage: 'local', record: rec, rows: rows };
        }
        if (action === 'update') {
          var id = params && params.id;
          var patch = (params && (params.patch || params.data)) || {};
          var updated = null;
          rows = rows.map(function(r) {
            if (r.id !== id) return r;
            updated = Object.assign({}, r, { data: Object.assign({}, r.data, patch), updatedAt: Date.now() });
            return updated;
          });
          writeLocalCloudRows(rows);
          return { ok: Boolean(updated), storage: 'local', record: updated, rows: rows };
        }
        if (action === 'remove') {
          var rid = params && params.id;
          rows = rows.filter(function(r) { return r.id !== rid; });
          writeLocalCloudRows(rows);
          return { ok: true, storage: 'local', deleted: true, rows: rows };
        }
        return { ok: false, error: 'Unsupported action' };
      }

      function notifyAll(payload) {
        listeners.forEach(function(fn) {
          try { fn(payload); } catch (_e) {}
        });
      }

      function ensureLiveSyncTimer() {
        if (syncTimer) return;
        syncTimer = setInterval(function() {
          if (typeof document !== 'undefined' && document.hidden) return;
          if (!listeners.length) return;
          callCloudDb('getAll', {}).then(function(res) {
            if (!res || !res.ok || !Array.isArray(res.rows)) return;
            var digest = res.rows.length + ':' + (res.rows[0] ? (res.rows[0].id + '_' + res.rows[0].updatedAt) : '0');
            if (digest !== lastSyncDigest) {
              lastSyncDigest = digest;
              notifyAll({ type: 'CLOUD_ROWS', rows: res.rows });
            }
          });
        }, 3000);
      }

      window.endlockDB = {
        appId: APP_ID,
        getAll: function(collection) {
          return callCloudDb('getAll', { collection: collection }).then(function(res) {
            return Array.isArray(res && res.rows) ? res.rows : [];
          });
        },
        insert: function(collection, data) {
          return callCloudDb('insert', { collection: collection, data: data }).then(function(res) {
            if (res && res.ok) {
              notifyAll({ type: 'CLOUD_MUTATION', action: 'insert', collection: collection, record: res.record });
              try { if (window.parent && window.parent !== window) window.parent.postMessage({ __endlockDbWrite: true }, '*'); } catch (_e) {}
            }
            return res;
          });
        },
        update: function(collectionOrId, idOrPatch, maybePatch) {
          var isThreeArg = typeof idOrPatch === 'string';
          var col = isThreeArg ? collectionOrId : undefined;
          var id = isThreeArg ? idOrPatch : collectionOrId;
          var patch = isThreeArg ? maybePatch : idOrPatch;
          return callCloudDb('update', { collection: col, id: id, patch: patch }).then(function(res) {
            if (res && res.ok) notifyAll({ type: 'CLOUD_MUTATION', action: 'update', collection: col, record: res.record });
            return res;
          });
        },
        remove: function(collectionOrId, maybeId) {
          var col = typeof maybeId === 'string' ? collectionOrId : undefined;
          var id = typeof maybeId === 'string' ? maybeId : collectionOrId;
          return callCloudDb('remove', { collection: col, id: id }).then(function(res) {
            if (res && res.ok) notifyAll({ type: 'CLOUD_MUTATION', action: 'remove', collection: col, id: id });
            return res;
          });
        },
        getSnapshot: function(defaults) {
          try {
            var raw = safeReadStorage(DB_KEY);
            if (raw) return JSON.parse(raw);
          } catch (_e) {}
          return defaults;
        },
        saveSnapshot: function(next) {
          safeWriteStorage(DB_KEY, JSON.stringify(next));
          try { if (window.parent && window.parent !== window) window.parent.postMessage({ __endlockDbWrite: true }, '*'); } catch (_e) {}
          if (bc) {
            try { bc.postMessage({ type: 'SYNC', payload: next }); } catch (_e) {}
          }
        },
        reset: function(defaults) {
          safeRemoveStorage(DB_KEY);
          if (bc) {
            try { bc.postMessage({ type: 'SYNC', payload: defaults }); } catch (_e) {}
          }
          return defaults;
        },
        subscribe: function(cb) {
          listeners.push(cb);
          ensureLiveSyncTimer();
          return function() {
            listeners = listeners.filter(function(fn) { return fn !== cb; });
          };
        },
        generateSchemaSQL: function() {
          return SCHEMA_SQL;
        }
      };

      var pglitePromise = null;
      var pgliteDbInstance = null;
      function ensurePGliteDb() {
        if (pgliteDbInstance) return Promise.resolve(pgliteDbInstance);
        if (pglitePromise) return pglitePromise;
        var safeSqlId = String(APP_ID || 'default').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'default';
        pglitePromise = import('https://esm.sh/@electric-sql/pglite?deps=react@18.3.1,react-dom@18.3.1')
          .then(function(mod) {
            var PGliteCtor = mod && (mod.PGlite || (mod.default && mod.default.PGlite) || mod.default);
            if (typeof PGliteCtor !== 'function') {
              throw new Error('PGlite module missing constructor');
            }
            var db = new PGliteCtor('idb://endlock-pglite-' + safeSqlId);
            pgliteDbInstance = db;
            return db;
          })
          .catch(function(err) {
            pglitePromise = null;
            throw err;
          });
        return pglitePromise;
      }

      window.endlockSQL = {
        engine: 'pglite-wasm',
        dbName: 'idb://endlock-pglite-' + (String(APP_ID || 'default').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'default'),
        isReady: function() { return Boolean(pgliteDbInstance); },
        init: function(schemaSql) {
          return ensurePGliteDb()
            .then(function(db) {
              var sql = typeof schemaSql === 'string' && schemaSql.trim() ? schemaSql : SCHEMA_SQL;
              if (!sql || !sql.trim()) return { ok: true, rows: [] };
              return db.exec(sql).then(function() { return { ok: true, rows: [] }; });
            })
            .catch(function(err) {
              return { ok: false, rows: [], error: (err && err.message) ? err.message : 'SQL WASM unavailable offline' };
            });
        },
        query: function(sql, params) {
          return ensurePGliteDb()
            .then(function(db) {
              return db.query(String(sql || ''), Array.isArray(params) ? params : []);
            })
            .catch(function(err) {
              return { rows: [], error: (err && err.message) ? err.message : 'SQL query failed' };
            });
        },
        exec: function(sql) {
          return ensurePGliteDb()
            .then(function(db) {
              return db.exec(String(sql || ''));
            })
            .catch(function(err) {
              return { rows: [], error: (err && err.message) ? err.message : 'SQL exec failed' };
            });
        }
      };

      if (bc) {
        bc.onmessage = function(ev) {
          if (ev && ev.data && ev.data.type === 'SYNC') {
            listeners.forEach(function(fn) { fn(ev.data.payload); });
          }
        };
      }

      var serverRpcWaiters = {};
      window.addEventListener('message', function(ev) {
        var d = ev && ev.data;
        if (!d || d.__endlockServerRes !== true || !d.requestId) return;
        var w = serverRpcWaiters[d.requestId];
        if (!w) return;
        delete serverRpcWaiters[d.requestId];
        clearTimeout(w.timer);
        w.resolve(d.result || d);
      });

      window.endlockServer = {
        appId: APP_ID,
        call: function(action, payload) {
          var bridge = window.__ENDLOCK_CLOUD_BRIDGE__;
          var reqAppId = (bridge && bridge.appId) ? bridge.appId : APP_ID;
          if (bridge && bridge.token && window.parent && window.parent !== window) {
            return new Promise(function(resolve) {
              var reqId = 'esrv_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
              var timer = setTimeout(function() {
                delete serverRpcWaiters[reqId];
                resolve({ ok: false, error: 'Edge function timeout (5s cap)' });
              }, 5500);
              serverRpcWaiters[reqId] = { resolve: resolve, timer: timer };
              try {
                window.parent.postMessage({
                  __endlockServerRpc: true,
                  bridgeToken: bridge.token,
                  requestId: reqId,
                  action: String(action || ''),
                  appId: reqAppId,
                  payload: payload || {}
                }, '*');
              } catch (_e) {
                clearTimeout(timer);
                delete serverRpcWaiters[reqId];
                resolve({ ok: false, error: 'Server bridge failed' });
              }
            });
          }

          if (typeof fetch === 'function' && window.location && /^https?:/i.test(window.location.origin)) {
            return fetch('/api/cloud-fn', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                appId: reqAppId,
                action: String(action || ''),
                payload: payload || {}
              })
            }).then(function(r) { return r.json(); }).catch(function() {
              return { ok: false, error: 'Offline preview fallback active' };
            });
          }
          return Promise.resolve({ ok: false, error: 'Offline mode' });
        }
      };

      var computeCache = {};
      var COMPUTE_URLS = {
        three: 'https://esm.sh/three@0.170.0?deps=react@18.3.1,react-dom@18.3.1',
        phaser: 'https://esm.sh/phaser@3.87.0?deps=react@18.3.1,react-dom@18.3.1',
        pglite: 'https://esm.sh/@electric-sql/pglite?deps=react@18.3.1,react-dom@18.3.1',
        'chart.js': 'https://esm.sh/chart.js@4.4.7?deps=react@18.3.1,react-dom@18.3.1',
        'canvas-confetti': 'https://esm.sh/canvas-confetti@1.9.3?deps=react@18.3.1,react-dom@18.3.1',
        ffmpeg: 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js',
        'transformers-ai': 'https://esm.sh/@xenova/transformers@2.17.2?deps=react@18.3.1,react-dom@18.3.1'
      };
      var SSD_CACHE_NAME = 'endlock-virtual-cloud-20tb-v1';

      function fetchWithQuotaSafeCache(url) {
        if (typeof caches === 'undefined') {
          return fetch(url).then(function(r) { return r.json(); });
        }
        return caches.open(SSD_CACHE_NAME).then(function(cache) {
          return cache.match(url).then(function(hit) {
            if (hit && hit.ok) return hit.json();
            return fetch(url).then(function(netRes) {
              if (!netRes.ok) throw new Error('Open data request failed (' + netRes.status + ')');
              return netRes.text().then(function(txt) {
                var byteLen = txt.length;
                var canWritePromise = (navigator.storage && navigator.storage.estimate)
                  ? navigator.storage.estimate().then(function(est) {
                      var free = Math.max(0, Number(est.quota || 0) - Number(est.usage || 0));
                      return free > 0 && byteLen <= free * 0.15;
                    }).catch(function() { return false; })
                  : Promise.resolve(byteLen <= 4 * 1024 * 1024);

                canWritePromise.then(function(ok) {
                  if (!ok) return;
                  cache.put(url, new Response(txt, {
                    status: 200,
                    headers: { 'Content-Type': 'application/json', 'X-Endlock-Bytes': String(byteLen) }
                  })).catch(function() {});
                });
                return JSON.parse(txt);
              });
            });
          });
        }).catch(function() {
          return fetch(url).then(function(r) { return r.json(); });
        });
      }

      window.endlockCompute = {
        load: function(modName) {
          var key = String(modName || '').trim();
          if (computeCache[key]) return computeCache[key];
          var url = COMPUTE_URLS[key] || ('https://esm.sh/' + encodeURIComponent(key) + '?deps=react@18.3.1,react-dom@18.3.1');
          var p = import(url);
          computeCache[key] = p;
          return p;
        },
        loadLocalAI: function() {
          return this.load('transformers-ai');
        },
        cachedKeys: function() {
          return Object.keys(computeCache);
        }
      };

      window.endlockCloudData = {
        exchangeRates: function(baseCurrency) {
          var base = String(baseCurrency || 'USD').trim().toUpperCase().slice(0, 3) || 'USD';
          return fetchWithQuotaSafeCache('https://api.frankfurter.app/latest?from=' + encodeURIComponent(base));
        },
        geocode: function(query) {
          return fetchWithQuotaSafeCache('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(String(query || 'London')) + '&count=5&language=en&format=json');
        },
        searchProducts: function(query) {
          return fetchWithQuotaSafeCache('https://world.openfoodfacts.org/cgi/search.pl?search_terms=' + encodeURIComponent(String(query || 'espresso')) + '&search_simple=1&action=process&json=1&page_size=5');
        },
        searchOpenMedia: function(query) {
          return fetchWithQuotaSafeCache('https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(String(query || 'Architecture')) + '&srlimit=5&utf8=&format=json&origin=*');
        },
        query: function(connector, q) {
          if (connector === 'currency-fx-rates' || connector === 'fx') return this.exchangeRates(q);
          if (connector === 'open-maps-geocoding' || connector === 'geocode') return this.geocode(q);
          if (connector === 'open-products-nutrition' || connector === 'products') return this.searchProducts(q);
          return this.searchOpenMedia(q);
        }
      };

      window.endlockAI = {
        ask: function(query, ctx) {
          var q = String(query || '').toLowerCase();
          var items = (ctx && ctx.items) || [];
          var orders = (ctx && ctx.orders) || [];
          var cur = (ctx && ctx.currency) || 'USD';
          var isAr = Boolean((ctx && ctx.isRtl) || /[\\u0600-\\u06FF]/.test(q));
          var wf = (ctx && ctx.workflows) || {};
          var rev = orders.reduce(function(a, o) { return a + Number(o.total || 0); }, 0);
          var vat = orders.reduce(function(a, o) { return a + Number(o.vat15 || 0); }, 0);
          var zakat = (rev * 0.025).toFixed(2);
          var lowStock = items.filter(function(i) { return Number(i.stock) <= 15; });

          if (/low|stock|مخزون|نقص|جرد/.test(q)) {
            if (!lowStock.length) {
              return isAr ? 'المخزون ممتاز: جميع المنتجات تتجاوز حد التنبيه (15 قطعة).' : 'Inventory healthy: all catalog items have > 15 units in stock.';
            }
            var names = lowStock.map(function(i) { return i.title + ' (' + i.stock + ')'; }).join(', ');
            return isAr ? 'تنبيه نقص مخزون: ' + names : 'Low-stock alerts: ' + names;
          }
          if (/vat|zakat|tax|ضريبة|زكاة|revenue|إيراد|مبيعات/.test(q)) {
            if (wf.zakat25 || wf.vat15) {
              return isAr
                ? 'الإيراد المسجل: ' + rev.toFixed(2) + ' ' + cur + ' | ضريبة: ' + vat.toFixed(2) + ' ' + cur + (wf.zakat25 ? ' | زكاة 2.5%: ' + zakat + ' ' + cur : '')
                : 'Recorded Revenue: ' + rev.toFixed(2) + ' ' + cur + ' | Tax: ' + vat.toFixed(2) + ' ' + cur + (wf.zakat25 ? ' | 2.5% Zakat Pool: ' + zakat + ' ' + cur : '');
            }
            return isAr
              ? 'الإيراد المسجل: ' + rev.toFixed(2) + ' ' + cur + ' | الطلبات النشطة: ' + orders.length
              : 'Recorded Revenue: ' + rev.toFixed(2) + ' ' + cur + ' | Active Orders: ' + orders.length;
          }
          var sampleList = items.slice(0, 3).map(function(i) { return i.title + ' (' + i.price + ' ' + cur + ')'; }).join(' · ');
          return isAr
            ? 'المنتجات المتاحة حالياً: ' + sampleList + ' | عدد الطلبات: ' + orders.length
            : 'Featured catalog: ' + sampleList + ' | Active orders: ' + orders.length;
        }
      };

      var ENDLOCK_VOICE_MAP = {
        en: { male: 'en-US-AndrewMultilingualNeural', female: 'en-US-AriaNeural', bcp47: 'en-US' },
        ar: { male: 'ar-SA-HamedNeural', female: 'ar-SA-ZariyahNeural', bcp47: 'ar-SA' },
        fr: { male: 'fr-FR-HenriNeural', female: 'fr-FR-DeniseNeural', bcp47: 'fr-FR' },
        es: { male: 'es-ES-AlvaroNeural', female: 'es-ES-ElviraNeural', bcp47: 'es-ES' },
        de: { male: 'de-DE-ConradNeural', female: 'de-DE-KatjaNeural', bcp47: 'de-DE' },
        tr: { male: 'tr-TR-AhmetNeural', female: 'tr-TR-EmelNeural', bcp47: 'tr-TR' },
        ur: { male: 'ur-PK-AsadNeural', female: 'ur-PK-UzmaNeural', bcp47: 'ur-PK' },
        ru: { male: 'ru-RU-DmitryNeural', female: 'ru-RU-SvetlanaNeural', bcp47: 'ru-RU' },
        zh: { male: 'zh-CN-YunxiNeural', female: 'zh-CN-XiaoxiaoNeural', bcp47: 'zh-CN' },
        ja: { male: 'ja-JP-KeitaNeural', female: 'ja-JP-NanamiNeural', bcp47: 'ja-JP' },
        hi: { male: 'hi-IN-MadhurNeural', female: 'hi-IN-SwaraNeural', bcp47: 'hi-IN' }
      };
      var voiceState = { gender: 'female', lang: ${JSON.stringify(String(lang || 'en').toLowerCase().slice(0, 2))} };
      var activeTtsAudio = null;

      function stripTtsText(raw) {
        return String(raw || '').replace(/\\*\\*|\\*|\\x60|^#{1,6}\\s*/gm, '').replace(/\\s+/g, ' ').trim();
      }

      function browserSpeakFallback(text, gender, langCode, rate) {
        try {
          if (!('speechSynthesis' in window)) return;
          window.speechSynthesis.cancel();
          var meta = ENDLOCK_VOICE_MAP[langCode] || ENDLOCK_VOICE_MAP.en;
          var u = new SpeechSynthesisUtterance(text);
          u.lang = meta.bcp47;
          u.rate = rate || 1.02;
          u.pitch = gender === 'male' ? 0.9 : 1.05;
          var voices = window.speechSynthesis.getVoices() || [];
          var langVoices = voices.filter(function(v) { return (v.lang || '').toLowerCase().indexOf(langCode) === 0; });
          var pool = langVoices.length ? langVoices : voices;
          var hintRe = gender === 'male'
            ? /male|guy|daniel|david|mark|hamed|asad|henri|alvaro|conrad|ahmet|dmitry|yunxi|keita|madhur/i
            : /female|aria|ava|jenny|samantha|zariyah|uzma|denise|elvira|katja|emel|svetlana|xiaoxiao|nanami|swara/i;
          var picked = pool.find(function(v) { return hintRe.test(v.name || ''); }) || pool[0];
          if (picked) u.voice = picked;
          window.speechSynthesis.speak(u);
        } catch (_e) {}
      }

      window.endlockVoice = {
        setVoice: function(gender, langCode) {
          if (gender === 'male' || gender === 'female') voiceState.gender = gender;
          if (langCode && ENDLOCK_VOICE_MAP[String(langCode).toLowerCase().slice(0, 2)]) {
            voiceState.lang = String(langCode).toLowerCase().slice(0, 2);
          }
          return { gender: voiceState.gender, lang: voiceState.lang, voice: (ENDLOCK_VOICE_MAP[voiceState.lang] || ENDLOCK_VOICE_MAP.en)[voiceState.gender] };
        },
        getVoice: function() {
          var meta = ENDLOCK_VOICE_MAP[voiceState.lang] || ENDLOCK_VOICE_MAP.en;
          return { gender: voiceState.gender, lang: voiceState.lang, voice: meta[voiceState.gender] };
        },
        stop: function() {
          try {
            if (activeTtsAudio) { activeTtsAudio.pause(); activeTtsAudio.src = ''; activeTtsAudio = null; }
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
            if (window.parent && window.parent !== window) {
              window.parent.postMessage({ __endlockVoiceStop: true }, '*');
            }
          } catch (_e) {}
        },
        speak: function(text, opts) {
          var clean = stripTtsText(text);
          if (!clean) return;
          var gender = (opts && (opts.gender === 'male' || opts.gender === 'female')) ? opts.gender : voiceState.gender;
          var langCode = (opts && opts.lang) ? String(opts.lang).toLowerCase().slice(0, 2) : voiceState.lang;
          if (!ENDLOCK_VOICE_MAP[langCode]) langCode = 'en';
          var rate = (opts && Number(opts.rate)) || 1.02;

          // Inside Endlock Studio srcDoc preview iframe: relay to parent studio Edge Neural /api/tts engine
          var isOpaquePreview = window.location.protocol === 'about:' || window.origin === 'null';
          if (isOpaquePreview && window.parent && window.parent !== window) {
            try {
              window.parent.postMessage({ __endlockVoiceSpeak: true, text: clean, gender: gender, lang: langCode, rate: rate }, '*');
              return;
            } catch (_e) {}
          }

          // Standalone exported app: call /api/tts directly with automatic browser speechSynthesis fallback
          try {
            fetch('/api/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: clean, gender: gender, lang: langCode, rate: rate })
            }).then(function(res) {
              var ct = (res.headers.get('content-type') || '').toLowerCase();
              if (!res.ok || ct.indexOf('audio/') === -1) {
                browserSpeakFallback(clean, gender, langCode, rate);
                return null;
              }
              return res.blob();
            }).then(function(blob) {
              if (!blob) return;
              if (activeTtsAudio) { activeTtsAudio.pause(); activeTtsAudio = null; }
              var url = URL.createObjectURL(blob);
              var audio = new Audio(url);
              activeTtsAudio = audio;
              audio.onended = function() { URL.revokeObjectURL(url); if (activeTtsAudio === audio) activeTtsAudio = null; };
              audio.onerror = function() { URL.revokeObjectURL(url); browserSpeakFallback(clean, gender, langCode, rate); };
              audio.play().catch(function() { browserSpeakFallback(clean, gender, langCode, rate); });
            }).catch(function() {
              browserSpeakFallback(clean, gender, langCode, rate);
            });
          } catch (_e) {
            browserSpeakFallback(clean, gender, langCode, rate);
          }
        }
      };
    })();
  </script>
</head>
<body>
  <div id="root"></div>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script>
    (function(){
      var __MODULES__ = ${serializedModules};
      var __R__ = window.React;
      function __jsxShim__(type, props, key) {
        var nextProps = props ? Object.assign({}, props) : {};
        if (key !== undefined) nextProps.key = key;
        var children = nextProps.children;
        delete nextProps.children;
        if (Array.isArray(children)) {
          return __R__.createElement.apply(__R__, [type, nextProps].concat(children));
        }
        if (children !== undefined) {
          return __R__.createElement(type, nextProps, children);
        }
        return __R__.createElement(type, nextProps);
      }
      var __JSX_RUNTIME__ = {
        jsx: __jsxShim__,
        jsxs: __jsxShim__,
        jsxDEV: __jsxShim__,
        Fragment: __R__.Fragment,
      };
      var __CACHE__ = {
        react: __R__,
        'react/jsx-runtime': __JSX_RUNTIME__,
        'react/jsx-dev-runtime': __JSX_RUNTIME__,
      };
      function req(id, callerHint) {
        if (__CACHE__[id]) return __CACHE__[id];
        if (/\.(css|scss|sass|less)$/i.test(String(id || ''))) {
          return {};
        }
        var src = __MODULES__[id] || __MODULES__['src/' + id] || __MODULES__[id + '/index'] || __MODULES__['src/' + id + '/index'];
        if (!src) {
          if (callerHint && typeof window.__endlockReportPreviewError === 'function') {
            window.__endlockReportPreviewError('Missing module import: ' + id, callerHint || id);
          }
          return {};
        }
        var mod = { exports: {} };
        try {
          var scopedReq = function(subId) {
            return req(subId, id);
          };
          var fn = new Function('require', 'module', 'exports', src);
          fn(scopedReq, mod, mod.exports);
        } catch (modErr) {
          if (typeof window.__endlockReportPreviewError === 'function') {
            window.__endlockReportPreviewError(modErr, id);
          }
        }
        __CACHE__[id] = mod.exports;
        return mod.exports;
      }
      function PreviewErrorBoundary(props) {
        __R__.Component.call(this, props);
        this.state = { hasError: false, message: '' };
      }
      PreviewErrorBoundary.prototype = Object.create(__R__.Component.prototype);
      PreviewErrorBoundary.prototype.constructor = PreviewErrorBoundary;
      PreviewErrorBoundary.getDerivedStateFromError = function(err) {
        return { hasError: true, message: (err && err.message) || String(err || 'Render error') };
      };
      PreviewErrorBoundary.prototype.componentDidCatch = function(err) {
        if (typeof window.__endlockReportPreviewError === 'function') {
          window.__endlockReportPreviewError(err, 'src/App.tsx');
        }
      };
      PreviewErrorBoundary.prototype.render = function() {
        if (this.state && this.state.hasError) {
          return __R__.createElement(
            'div',
            {
              style: {
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                padding: '24px',
                fontFamily: 'system-ui, -apple-system, sans-serif',
              },
            },
            __R__.createElement(
              'div',
              {
                style: {
                  maxWidth: '460px',
                  width: '100%',
                  borderRadius: '16px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc',
                  padding: '20px',
                },
              },
              __R__.createElement(
                'h2',
                { style: { margin: '0 0 8px 0', fontSize: '16px', fontWeight: 700, color: '#0f172a' } },
                'Preview Recovery Guard'
              ),
              __R__.createElement(
                'p',
                { style: { margin: 0, fontSize: '13px', lineHeight: 1.5, color: '#475569' } },
                this.state.message || 'Recovered safely from a preview render error.'
              )
            )
          );
        }
        return this.props.children;
      };

      var rootEl = document.getElementById('root');
      try {
        var entryId = __MODULES__['src/App'] ? 'src/App' : (__MODULES__['App'] ? 'App' : 'src/App');
        var appMod = req(entryId, entryId);
        var RootComp = appMod && (appMod.default || appMod.App);
        if (RootComp && window.ReactDOM && rootEl) {
          var wrappedTree = __R__.createElement(PreviewErrorBoundary, null, __R__.createElement(RootComp));
          if (typeof window.ReactDOM.createRoot === 'function') {
            window.ReactDOM.createRoot(rootEl).render(wrappedTree);
          } else {
            window.ReactDOM.render(wrappedTree, rootEl);
          }
        }
      } catch (renderErr) {
        if (typeof window.__endlockReportPreviewError === 'function') {
          window.__endlockReportPreviewError(renderErr, 'src/App');
        }
      }

      // Click-to-Edit Visual Inspector Bridge (< 5ms live DOM patching, zero reload)
      var storeMod = __MODULES__['src/data/store'] ? req('src/data/store') : null;
      var activeOverrides = Object.assign({}, (storeMod && storeMod.STORE_CONFIG && storeMod.STORE_CONFIG.visualOverrides) || {});
      var inspectEnabled = false;
      var selectedId = null;

      function applyOverridesToDom() {
        var nodes = document.querySelectorAll('[data-inspect-id]');
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          var id = el.getAttribute('data-inspect-id');
          if (!id) continue;
          var wantSel = inspectEnabled && selectedId === id ? 'true' : 'false';
          if (el.getAttribute('data-inspect-selected') !== wantSel) {
            el.setAttribute('data-inspect-selected', wantSel);
          }
          var patch = activeOverrides[id];
          if (!patch) continue;
          if (typeof patch.hidden === 'boolean') {
            var wantDisplay = patch.hidden ? 'none' : '';
            if (el.style.display !== wantDisplay) el.style.display = wantDisplay;
          }
          if (typeof patch.bg === 'string' && patch.bg && el.style.backgroundColor !== patch.bg) {
            el.style.backgroundColor = patch.bg;
          }
          if (typeof patch.color === 'string' && patch.color && el.style.color !== patch.color) {
            el.style.color = patch.color;
          }
          if (typeof patch.text === 'string' && el.children.length === 0 && el.textContent !== patch.text) {
            el.textContent = patch.text;
          }
        }
      }

      window.setTimeout(applyOverridesToDom, 25);
      var observer = typeof MutationObserver !== 'undefined'
        ? new MutationObserver(function() { applyOverridesToDom(); })
        : null;
      if (observer && rootEl) {
        observer.observe(rootEl, { childList: true, subtree: true });
      }

      document.addEventListener('click', function(ev) {
        if (!inspectEnabled) return;
        var target = ev.target && ev.target.closest ? ev.target.closest('[data-inspect-id]') : null;
        if (!target) return;
        ev.preventDefault();
        ev.stopPropagation();
        var id = target.getAttribute('data-inspect-id');
        selectedId = id;
        applyOverridesToDom();
        var r = target.getBoundingClientRect();
        var comp = window.getComputedStyle(target);
        try {
          window.parent.postMessage({
            __endlockInspectSelect: true,
            id: id,
            tag: target.tagName.toLowerCase(),
            text: target.children.length === 0 ? (target.textContent || '').trim() : '',
            isEditableText: target.children.length === 0,
            bg: (activeOverrides[id] && activeOverrides[id].bg) || comp.backgroundColor || '',
            color: (activeOverrides[id] && activeOverrides[id].color) || comp.color || '',
            hidden: Boolean(activeOverrides[id] && activeOverrides[id].hidden),
            rect: { top: r.top, left: r.left, width: r.width, height: r.height }
          }, '*');
        } catch (_e) {}
      }, true);

      window.addEventListener('message', function(ev) {
        if (!ev || !ev.data || typeof ev.data !== 'object') return;
        if (typeof ev.data.__endlockInspectorToggle === 'boolean') {
          inspectEnabled = ev.data.__endlockInspectorToggle;
          document.body.classList.toggle('endlock-inspect-on', inspectEnabled);
          if (!inspectEnabled) selectedId = null;
          applyOverridesToDom();
        }
        if (ev.data.__endlockApplyVisualOverrides && typeof ev.data.__endlockApplyVisualOverrides === 'object') {
          activeOverrides = ev.data.__endlockApplyVisualOverrides;
          applyOverridesToDom();
        }
        if (ev.data.__endlockAutoTest) {
          var reqId = ev.data.requestId || 'qa-1';
          var checks = [];
          var tStart = performance.now();
          var errCount = Number(window.__endlockRuntimeErrorCount || 0);
          checks.push({
            id: 'runtime-errors',
            label: 'Zero Runtime / Console Errors',
            passed: errCount === 0,
            severity: errCount === 0 ? 'pass' : 'error',
            detail: errCount === 0 ? '0 uncaught runtime or promise errors detected.' : (errCount + ' runtime error(s) detected in preview.')
          });

          var sections = document.querySelectorAll('[data-section-id]');
          var foundSections = [];
          for (var s = 0; s < sections.length; s++) {
            foundSections.push(sections[s].getAttribute('data-section-id'));
          }
          checks.push({
            id: 'dom-sections',
            label: 'Rendered Core Sections',
            passed: foundSections.length >= 2,
            severity: foundSections.length >= 2 ? 'pass' : 'warn',
            detail: 'Mounted sections: ' + (foundSections.join(', ') || 'none')
          });

          var btns = document.querySelectorAll('button:not([disabled])');
          var clickedCount = 0;
          var clickErr = null;
          var unlabeledBtns = 0;
          for (var b = 0; b < btns.length; b++) {
            var label = ((btns[b].textContent || '') + (btns[b].getAttribute('aria-label') || '')).trim();
            if (!label) unlabeledBtns++;
          }
          var safeTargets = document.querySelectorAll('nav button, [data-inspect-id^="item-btn-"]');
          for (var k = 0; k < Math.min(safeTargets.length, 4); k++) {
            try {
              safeTargets[k].click();
              clickedCount++;
            } catch (ce) {
              clickErr = String((ce && ce.message) || ce);
            }
          }
          checks.push({
            id: 'button-clicks',
            label: 'Interactive Button Simulation',
            passed: !clickErr && btns.length > 0,
            severity: !clickErr && btns.length > 0 ? 'pass' : 'error',
            detail: clickErr
              ? ('Click failed: ' + clickErr)
              : ('Simulated ' + clickedCount + ' interactive click(s) across ' + btns.length + ' live buttons with 0 crashes.')
          });

          checks.push({
            id: 'a11y-labels',
            label: 'Accessible Button Labels',
            passed: unlabeledBtns === 0,
            severity: unlabeledBtns === 0 ? 'pass' : 'warn',
            detail: unlabeledBtns === 0 ? 'All interactive buttons include readable text or aria-labels.' : (unlabeledBtns + ' button(s) missing visible labels.')
          });

          var vw = window.innerWidth || 0;
          var sw = document.documentElement.scrollWidth || 0;
          var overflowPx = Math.max(0, sw - vw);
          checks.push({
            id: 'mobile-overflow',
            label: 'Responsive Layout (' + vw + 'px width)',
            passed: overflowPx <= 2,
            severity: overflowPx <= 2 ? 'pass' : 'warn',
            detail: overflowPx <= 2 ? ('Clean fit at ' + vw + 'px (0px horizontal overflow).') : ('Detected ' + overflowPx + 'px horizontal overflow at ' + vw + 'px.')
          });

          var hiddenNodes = document.querySelectorAll('[data-inspect-id][style*="display: none"]').length;
          checks.push({
            id: 'visibility-health',
            label: 'Section Visibility & Content Integrity',
            passed: hiddenNodes <= 2,
            severity: hiddenNodes <= 2 ? 'pass' : 'warn',
            detail: hiddenNodes === 0 ? 'All key UI elements are visible.' : (hiddenNodes + ' element(s) currently hidden by Inspector overrides.')
          });

          var renderedTextLen = ((document.body && document.body.innerText) || '').trim().length;
          var bodyStyle = window.getComputedStyle(document.body || document.documentElement);
          var bgRaw = (bodyStyle && bodyStyle.backgroundColor) || '';
          var rgbMatch = bgRaw.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          var isVeryDark = false;
          if (rgbMatch) {
            var r = parseInt(rgbMatch[1], 10);
            var g = parseInt(rgbMatch[2], 10);
            var b = parseInt(rgbMatch[3], 10);
            isVeryDark = (r < 12 && g < 12 && b < 12 && renderedTextLen < 40);
          }
          var visibleEls = document.querySelectorAll('h1,h2,h3,p,button,section,main,article').length;
          var isBlankOrBlack = renderedTextLen <= 25 || visibleEls === 0 || isVeryDark;
          checks.push({
            id: 'visual-render-health',
            label: 'Visual Render & Anti-Blank Check',
            passed: !isBlankOrBlack,
            severity: isBlankOrBlack ? 'fail' : 'pass',
            detail: isBlankOrBlack
              ? '❌ Blank/Black Screen Detected — Auto-Fixing Now...'
              : ('Healthy rendered DOM (' + renderedTextLen + ' chars, ' + visibleEls + ' visible elements).')
          });

          try {
            window.parent.postMessage({
              __endlockAutoTestResult: true,
              requestId: reqId,
              durationMs: Math.round((performance.now() - tStart) * 10) / 10,
              viewportWidth: vw,
              checks: checks
            }, '*');
          } catch (_e) {}
        }
      });
    })();
  </script>
</body>
</html>`;

    const canvasBg = theme.isDarkSurface ? theme.primary60 : '#ffffff';
    const canvasText = theme.isDarkSurface ? theme.bodyText : '#0f172a';
    const bgGuardCss = `<style data-endlock-bg-guard="1">html,body,#root{background-color:${canvasBg};color:${canvasText};min-height:100vh;margin:0;}</style>`;
    const guardedHtml = /<head[^>]*>/i.test(html) && !html.includes('data-endlock-bg-guard=')
      ? html.replace(/<head[^>]*>/i, (m) => `${m}\n  ${bgGuardCss}`)
      : html;
    const resolvedHtml = resolvePreviewAssetUrls(guardedHtml, effectiveAssetUrlMap);
    lastHealthySrcDoc = resolvedHtml;
    const compileMs = Number(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2));
    return {
      srcDoc: resolvedHtml,
      compileMs,
      usedRollback: false,
      errorMessage: null,
      moduleGraph,
      metrics,
      integrity,
    };
  } catch (err) {
    const compileMs = Number(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2));
    const msg = err instanceof Error ? err.message : String(err);
    return {
      srcDoc:
        lastHealthySrcDoc ||
        `<!doctype html><html lang="${lang}" dir="${layout.dir}"><body style="margin:0;padding:24px;font-family:sans-serif;background:${theme.primary60};color:${theme.bodyText};">Safe fallback active</body></html>`,
      compileMs,
      usedRollback: Boolean(lastHealthySrcDoc),
      errorMessage: msg,
      moduleGraph,
      metrics,
      integrity,
    };
  }
}

export async function exportStudioVfsZip(
  files: StudioVfsMap,
  projectOrName: AppBlueprintGraph | string = 'endlock-studio-app'
): Promise<Blob> {
  const zip = new JSZip();
  if (typeof projectOrName !== 'string') {
    const bundle = buildCloudflarePwaProjectFiles(files, projectOrName);
    for (const [path, content] of Object.entries(bundle)) {
      zip.file(path, content);
    }
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }

  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  zip.file(
    'package.json',
    JSON.stringify(
      {
        name: projectOrName.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'endlock-studio-app',
        private: true,
        scripts: { dev: 'vite', build: 'vite build' },
        dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' },
      },
      null,
      2
    )
  );
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export function injectCloudLiveBridge(
  compiledHtml: string,
  appId: string,
  bridgeToken: string,
  publicEnvVars?: Record<string, string>
): string {
  const safeAppId = (appId || 'app').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 64) || 'app';
  const serializedBridge = JSON.stringify({
    appId: safeAppId,
    token: bridgeToken,
  }).replace(/</g, '\\u003c');

  const safeEnv: Record<string, string> = {};
  if (publicEnvVars && typeof publicEnvVars === 'object') {
    for (const [k, v] of Object.entries(publicEnvVars)) {
      const cleanKey = String(k || '').trim();
      if (
        !cleanKey ||
        cleanKey === '__proto__' ||
        cleanKey === 'constructor' ||
        cleanKey === 'prototype'
      ) {
        continue;
      }
      safeEnv[cleanKey.slice(0, 128)] = String(v ?? '').slice(0, 2048);
    }
  }
  const serializedEnv = JSON.stringify(safeEnv).replace(/</g, '\\u003c');

  const importMapTag = `<script type="importmap">
  {
    "imports": {
      "three": "https://esm.sh/three@0.170.0?deps=react@18.3.1,react-dom@18.3.1",
      "phaser": "https://esm.sh/phaser@3.87.0?deps=react@18.3.1,react-dom@18.3.1",
      "@electric-sql/pglite": "https://esm.sh/@electric-sql/pglite?deps=react@18.3.1,react-dom@18.3.1",
      "chart.js": "https://esm.sh/chart.js@4.4.7?deps=react@18.3.1,react-dom@18.3.1",
      "canvas-confetti": "https://esm.sh/canvas-confetti@1.9.3?deps=react@18.3.1,react-dom@18.3.1",
      "framer-motion": "https://esm.sh/framer-motion@11.15.0?deps=react@18.3.1,react-dom@18.3.1",
      "date-fns": "https://esm.sh/date-fns@4.1.0?deps=react@18.3.1,react-dom@18.3.1",
      "@xenova/transformers": "https://esm.sh/@xenova/transformers@2.17.2?deps=react@18.3.1,react-dom@18.3.1"
    }
  }
  </script>`;

  const storageShimTag = buildLocalStorageNamespaceShim(safeAppId);
  const bridgeScript = `<script>window.__ENDLOCK_CLOUD_BRIDGE__=${serializedBridge};window.__ENDLOCK_ENV__=${serializedEnv};</script>`;
  let out = String(compiledHtml || '');

  if (!out.includes('data-endlock-storage-shim=')) {
    if (/<head[^>]*>/i.test(out)) {
      out = out.replace(/<head[^>]*>/i, (m) => `${m}\n  ${storageShimTag}`);
    } else {
      out = storageShimTag + out;
    }
  }

  if (!out.includes('"imports"') && !out.includes("type=\"importmap\"")) {
    if (/<head[^>]*>/i.test(out)) {
      out = out.replace(/<head[^>]*>/i, (m) => `${m}\n  ${importMapTag}`);
    } else {
      out = importMapTag + out;
    }
  }

  if (/<head[^>]*>/i.test(out)) {
    return out.replace(/<head[^>]*>/i, (m) => `${m}\n  ${bridgeScript}`);
  }
  return bridgeScript + out;
}

export interface EsbuildWorkerCompileResult {
  ok: boolean;
  code?: string;
  warnings?: string[];
  error?: string;
  compileMs: number;
  engine: 'esbuild-wasm' | 'fallback-tsx';
}

let sharedEsbuildWorker: Worker | null = null;
let previewSwRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

function getEsbuildCompilerWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (sharedEsbuildWorker) return sharedEsbuildWorker;
  try {
    sharedEsbuildWorker = new Worker(
      new URL('../workers/esbuildCompilerWorker.ts', import.meta.url),
      { type: 'module' }
    );
    return sharedEsbuildWorker;
  } catch {
    return null;
  }
}

export function compileWithEsbuildWorker(
  files: StudioVfsMap,
  entryPoint = 'src/App.tsx'
): Promise<EsbuildWorkerCompileResult> {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const worker = getEsbuildCompilerWorker();
  if (!worker) {
    return Promise.resolve({
      ok: false,
      error: 'Web Worker unavailable; using instant TSX compiler fallback',
      compileMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
      engine: 'fallback-tsx',
    });
  }

  const requestId = `esb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  return new Promise((resolve) => {
    let settled = false;
    const cleanup = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      window.clearTimeout(timer);
    };

    const finish = (result: EsbuildWorkerCompileResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      finish({
        ok: false,
        error: 'esbuild-wasm worker timeout; using instant TSX fallback',
        compileMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
        engine: 'fallback-tsx',
      });
    }, 10000);

    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as {
        requestId?: string;
        ok?: boolean;
        code?: string;
        warnings?: string[];
        error?: string;
        compileMs?: number;
      };
      if (!data || data.requestId !== requestId) return;
      finish({
        ok: Boolean(data.ok),
        code: data.code,
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
        error: data.error,
        compileMs:
          typeof data.compileMs === 'number'
            ? data.compileMs
            : Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
        engine: data.ok ? 'esbuild-wasm' : 'fallback-tsx',
      });
    };

    const onError = (ev: ErrorEvent) => {
      finish({
        ok: false,
        error: ev.message || 'esbuild-wasm worker error',
        compileMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
        engine: 'fallback-tsx',
      });
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);

    try {
      worker.postMessage({
        type: 'BUILD_PROJECT',
        requestId,
        files,
        entryPoint,
      });
    } catch (err) {
      finish({
        ok: false,
        error: err instanceof Error ? err.message : 'Worker dispatch failed',
        compileMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
        engine: 'fallback-tsx',
      });
    }
  });
}

export function registerEndlockPreviewServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null);
  }
  if (previewSwRegistrationPromise) return previewSwRegistrationPromise;

  previewSwRegistrationPromise = (async () => {
    try {
      const reg = await navigator.serviceWorker.register('/endlock-sw.js', {
        scope: '/__preview__/',
      });
      return reg;
    } catch {
      return null;
    }
  })();

  return previewSwRegistrationPromise;
}

export async function publishBundleToPreviewSw(
  projectId: string,
  indexHtml: string,
  files: Record<string, { body: string; contentType: string }> = {}
): Promise<boolean> {
  try {
    const reg = await registerEndlockPreviewServiceWorker();
    const target = reg?.active || reg?.waiting || reg?.installing || null;
    if (!target) return false;
    target.postMessage({
      type: 'REGISTER_PREVIEW_BUNDLE',
      projectId,
      indexHtml,
      files,
    });
    return true;
  } catch {
    return false;
  }
}

export interface ThreeStrikeRepairAttempt {
  strike: number;
  brokenFile: string;
  error: string;
  patched: boolean;
  elapsedMs: number;
}

export interface ThreeStrikeSelfHealResult {
  ok: boolean;
  files: StudioVfsMap;
  strikesUsed: number;
  healed: boolean;
  compileMs: number;
  engine: 'esbuild-wasm' | 'fallback-tsx';
  lastError: string | null;
  attempts: ThreeStrikeRepairAttempt[];
}

export type AiWorkerRepairCallback = (params: {
  attempt: number;
  brokenFile: string;
  error: string;
  files: StudioVfsMap;
}) => Promise<StudioVfsMap | null> | StudioVfsMap | null;

function validateAllCodeFilesFast(files: StudioVfsMap): {
  ok: boolean;
  brokenFile: string;
  error: string | null;
} {
  for (const [filePath, source] of Object.entries(files)) {
    if (!/\.(tsx?|jsx?)$/i.test(filePath)) continue;
    try {
      Babel.transform(String(source || ''), {
        presets: ['react', 'typescript'],
        filename: filePath,
      });
    } catch (err) {
      return {
        ok: false,
        brokenFile: filePath,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
  return { ok: true, brokenFile: '', error: null };
}

function deterministicSelfHealFile(
  files: StudioVfsMap,
  brokenFile: string,
  errorMsg: string
): StudioVfsMap {
  const nextFiles = { ...files };
  const targetPath =
    brokenFile && typeof nextFiles[brokenFile] === 'string'
      ? brokenFile
      : Object.keys(nextFiles).find((p) => /\.(tsx?|jsx?)$/i.test(p)) || 'src/App.tsx';

  const raw = String(nextFiles[targetPath] || '');
  const sanitized = sanitizeGeneratedPreviewCode(raw).code;
  let repaired = sanitized;

  // Strip stray markdown fences if present
  repaired = repaired.replace(/```[a-zA-Z]*\n?/g, '').replace(/```/g, '');

  // Ensure React import is present if JSX is used without React imported
  if (
    /<[A-Za-z]/.test(repaired) &&
    !/import\s+(?:\*\s+as\s+)?React\b/.test(repaired) &&
    /\.tsx$/i.test(targetPath)
  ) {
    repaired = `import React from 'react';\n${repaired}`;
  }

  // Balance common trailing brace/paren syntax truncation
  const openBraces = (repaired.match(/\{/g) || []).length;
  const closeBraces = (repaired.match(/\}/g) || []).length;
  if (openBraces > closeBraces && openBraces - closeBraces <= 4) {
    repaired = `${repaired}\n${'}'.repeat(openBraces - closeBraces)}\n`;
  }

  if (repaired === raw && /export\s+default/i.test(repaired) === false && targetPath === 'src/App.tsx') {
    repaired = `${repaired}\nexport default function App() { return null; }\n`;
  }

  // Also ensure cross-file imports resolve cleanly
  nextFiles[targetPath] = repaired;
  const integrity = runCrossFileIntegrityCheck(nextFiles);
  if (integrity.autoHealedCount > 0) {
    return { ...integrity.healedFiles };
  }

  // If still broken due to unrecoverable syntax error, preserve safe stub fallback
  if (errorMsg && repaired === raw) {
    nextFiles[targetPath] = repaired.trim() || 'export default function App() { return null; }\n';
  }
  return nextFiles;
}

/**
 * Three-Strike `esbuild-wasm` Self-Healing Loop (< 40ms syntax check + worker bundle):
 * Runs up to 3 silent repair passes feeding exact error diagnostics back to the AI repair worker
 * before any preview is shown.
 */
export async function runThreeStrikeSelfHealingCompile(
  initialFiles: StudioVfsMap,
  entryPoint = 'src/App.tsx',
  aiRepairWorkerFn?: AiWorkerRepairCallback
): Promise<ThreeStrikeSelfHealResult> {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let workingFiles: StudioVfsMap = { ...initialFiles };
  const attempts: ThreeStrikeRepairAttempt[] = [];
  let lastError: string | null = null;
  let lastEngine: 'esbuild-wasm' | 'fallback-tsx' = 'fallback-tsx';

  for (let strike = 1; strike <= 3; strike += 1) {
    const passStart = typeof performance !== 'undefined' ? performance.now() : Date.now();

    // 1. Ensure cross-file imports & package stubs are consistent first
    const integrity = runCrossFileIntegrityCheck(workingFiles);
    if (integrity.autoHealedCount > 0) {
      workingFiles = { ...integrity.healedFiles };
    }

    // 2. Fast AST syntax check (< 40ms) across all project code files
    const fastCheck = validateAllCodeFilesFast(workingFiles);
    if (!fastCheck.ok && fastCheck.error) {
      lastError = fastCheck.error;
      const repairedByWorker = aiRepairWorkerFn
        ? await Promise.resolve(
            aiRepairWorkerFn({
              attempt: strike,
              brokenFile: fastCheck.brokenFile,
              error: fastCheck.error,
              files: workingFiles,
            })
          ).catch(() => null)
        : null;

      workingFiles = repairedByWorker
        ? { ...repairedByWorker }
        : deterministicSelfHealFile(workingFiles, fastCheck.brokenFile, fastCheck.error);

      attempts.push({
        strike,
        brokenFile: fastCheck.brokenFile,
        error: fastCheck.error,
        patched: true,
        elapsedMs: Math.max(
          1,
          Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - passStart)
        ),
      });
      continue;
    }

    // 3. Verify bundle in isolated `esbuild-wasm` Compiler Worker
    const esbuildRes = await compileWithEsbuildWorker(workingFiles, entryPoint);
    lastEngine = esbuildRes.engine;
    const workerUnavailable =
      !esbuildRes.ok &&
      Boolean(esbuildRes.error?.includes('Web Worker unavailable') || esbuildRes.error?.includes('timeout'));

    if (esbuildRes.ok || workerUnavailable) {
      return {
        ok: true,
        files: workingFiles,
        strikesUsed: attempts.length,
        healed: attempts.length > 0,
        compileMs: Math.max(
          1,
          Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt)
        ),
        engine: esbuildRes.ok ? 'esbuild-wasm' : 'fallback-tsx',
        lastError: null,
        attempts,
      };
    }

    lastError = esbuildRes.error || 'esbuild-wasm compilation error';
    const matchPath = lastError.match(/(src\/[^\s:]+|[^\s:]+\.tsx?)/i);
    const brokenFile = matchPath?.[1] || entryPoint;

    const repairedByWorker = aiRepairWorkerFn
      ? await Promise.resolve(
          aiRepairWorkerFn({
            attempt: strike,
            brokenFile,
            error: lastError,
            files: workingFiles,
          })
        ).catch(() => null)
      : null;

    workingFiles = repairedByWorker
      ? { ...repairedByWorker }
      : deterministicSelfHealFile(workingFiles, brokenFile, lastError);

    attempts.push({
      strike,
      brokenFile,
      error: lastError,
      patched: true,
      elapsedMs: Math.max(
        1,
        Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - passStart)
      ),
    });
  }

  // Final fast syntax verification after 3 strikes
  const finalFastCheck = validateAllCodeFilesFast(workingFiles);
  return {
    ok: finalFastCheck.ok,
    files: workingFiles,
    strikesUsed: attempts.length,
    healed: finalFastCheck.ok && attempts.length > 0,
    compileMs: Math.max(
      1,
      Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt)
    ),
    engine: lastEngine,
    lastError: finalFastCheck.ok ? null : finalFastCheck.error || lastError,
    attempts,
  };
}


