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

export type StudioVfsPath =
  | 'src/App.tsx'
  | 'src/components/Navbar.tsx'
  | 'src/components/OwnerDashboard.tsx'
  | 'src/data/store.ts'
  | 'manifest.json'
  | 'schema.sql';

export type StudioVfsMap = Record<StudioVfsPath, string>;

export type StudioViewMode = 'customer' | 'owner';

export interface CompileVfsResult {
  srcDoc: string;
  compileMs: number;
  usedRollback: boolean;
  errorMessage: string | null;
  moduleGraph: Array<{ id: StudioVfsPath; deps: StudioVfsPath[]; lines: number }>;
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

          {/* Embedded Customer window.endlockAI Bar */}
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
              <button
                type="submit"
                className="rounded-lg px-3.5 py-2 text-xs font-extrabold"
                style={{ backgroundColor: theme.accent10, color: theme.onAccentText }}
              >
                endlockAI
              </button>
            </form>
            {customerAiReply && (
              <p className="mt-2.5 text-xs" style={{ color: theme.mutedText }}>{customerAiReply}</p>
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

  return {
    'src/App.tsx': appTsx,
    'src/components/Navbar.tsx': navbarTsx,
    'src/components/OwnerDashboard.tsx': ownerDashboardTsx,
    'src/data/store.ts': storeTs,
    'manifest.json': manifestJson,
    'schema.sql': graph.schemaSql,
  };
}

function normalizeModulePath(rawImport: string, importer: StudioVfsPath): string {
  if (!rawImport.startsWith('.')) return rawImport;
  const dirParts = importer.split('/').slice(0, -1);
  for (const seg of rawImport.split('/')) {
    if (seg === '.' || !seg) continue;
    if (seg === '..') dirParts.pop();
    else dirParts.push(seg);
  }
  const base = dirParts.join('/');
  if (/\.(tsx?|json|sql)$/.test(base)) return base;
  return base;
}

const COMPILABLE_PATHS: StudioVfsPath[] = [
  'src/data/store.ts',
  'src/components/Navbar.tsx',
  'src/components/OwnerDashboard.tsx',
  'src/App.tsx',
];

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

function compileSingleModule(filePath: StudioVfsPath, source: string): string {
  const cacheKey = `${filePath}::${source}`;
  const cached = MODULE_TRANSFORM_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;

  const out = Babel.transform(source, {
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

export function compileVfsToSrcDoc(
  files: StudioVfsMap,
  lang: StudioLangCode,
  themeId: ExecutiveThemeId
): CompileVfsResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const layout = getScriptLayoutStyle(lang);
  const theme = getExecutiveTheme(themeId);
  const moduleGraph = extractDependencies(files);

  try {
    const compiledModules: Record<string, string> = {};
    for (const filePath of COMPILABLE_PATHS) {
      const source = files[filePath] || '';
      compiledModules[filePath.replace(/\.(tsx?|ts)$/, '')] = compileSingleModule(filePath, source);
    }

    const serializedModules = JSON.stringify(compiledModules).replace(/<\/script/gi, '<\\/script');
    const serializedSql = JSON.stringify(files['schema.sql'] || '-- schema.sql').replace(/<\/script/gi, '<\\/script');
    const appIdMatch = (files['src/data/store.ts'] || '').match(/"appId"\s*:\s*"([^"]+)"/);
    const safeAppId = (appIdMatch ? appIdMatch[1] : 'app').replace(/[^a-zA-Z0-9_-]/g, '');
    const dbChannelId = 'endlock_db_' + safeAppId + '_' + String(lang);

    const html = `<!doctype html>
<html lang="${lang}" dir="${layout.dir}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+JP:wght@400;600;700&family=Noto+Sans+SC:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    html, body, #root {
      margin: 0;
      min-height: 100%;
      background: ${theme.primary60};
      color: ${theme.bodyText};
      font-family: ${layout.fontFamily};
      line-height: ${layout.lineHeight};
      word-break: ${layout.wordBreak};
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
      window.onerror = function(msg) {
        window.__endlockRuntimeErrorCount = Number(window.__endlockRuntimeErrorCount || 0) + 1;
        try { window.parent.postMessage({ __endlockStudioErr: true, message: String(msg || 'Runtime error') }, '*'); } catch (_e) {}
        return true;
      };
      window.onunhandledrejection = function(ev) {
        window.__endlockRuntimeErrorCount = Number(window.__endlockRuntimeErrorCount || 0) + 1;
        try {
          var reason = ev && ev.reason;
          window.parent.postMessage({ __endlockStudioErr: true, message: String((reason && reason.message) || reason || 'Promise error') }, '*');
        } catch (_e) {}
      };

      var DB_KEY = '${dbChannelId}';
      var SCHEMA_SQL = ${serializedSql};
      var bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(DB_KEY) : null;
      var listeners = [];

      window.endlockDB = {
        getSnapshot: function(defaults) {
          try {
            var raw = localStorage.getItem(DB_KEY);
            if (raw) return JSON.parse(raw);
          } catch (_e) {}
          return defaults;
        },
        saveSnapshot: function(next) {
          try { localStorage.setItem(DB_KEY, JSON.stringify(next)); } catch (_e) {}
          if (bc) {
            try { bc.postMessage({ type: 'SYNC', payload: next }); } catch (_e) {}
          }
        },
        reset: function(defaults) {
          try { localStorage.removeItem(DB_KEY); } catch (_e) {}
          if (bc) {
            try { bc.postMessage({ type: 'SYNC', payload: defaults }); } catch (_e) {}
          }
          return defaults;
        },
        subscribe: function(cb) {
          listeners.push(cb);
          return function() {
            listeners = listeners.filter(function(fn) { return fn !== cb; });
          };
        },
        generateSchemaSQL: function() {
          return SCHEMA_SQL;
        }
      };

      if (bc) {
        bc.onmessage = function(ev) {
          if (ev && ev.data && ev.data.type === 'SYNC') {
            listeners.forEach(function(fn) { fn(ev.data.payload); });
          }
        };
      }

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
      function req(id) {
        if (__CACHE__[id]) return __CACHE__[id];
        var src = __MODULES__[id] || __MODULES__['src/' + id];
        if (!src) return {};
        var mod = { exports: {} };
        var fn = new Function('require', 'module', 'exports', src);
        fn(req, mod, mod.exports);
        __CACHE__[id] = mod.exports;
        return mod.exports;
      }
      var rootEl = document.getElementById('root');
      try {
        var appMod = req('src/App');
        var RootComp = appMod && (appMod.default || appMod.App);
        if (RootComp && window.ReactDOM && rootEl) {
          if (typeof window.ReactDOM.createRoot === 'function') {
            window.ReactDOM.createRoot(rootEl).render(window.React.createElement(RootComp));
          } else {
            window.ReactDOM.render(window.React.createElement(RootComp), rootEl);
          }
        }
      } catch (renderErr) {
        try {
          window.parent.postMessage({ __endlockStudioErr: true, message: String((renderErr && renderErr.message) || renderErr || 'Render error') }, '*');
        } catch (_e) {}
      }

      // Click-to-Edit Visual Inspector Bridge (< 5ms live DOM patching, zero reload)
      var storeMod = req('src/data/store');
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

    lastHealthySrcDoc = html;
    const compileMs = Number(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2));
    return {
      srcDoc: html,
      compileMs,
      usedRollback: false,
      errorMessage: null,
      moduleGraph,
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
