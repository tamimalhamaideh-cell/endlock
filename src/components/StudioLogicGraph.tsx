import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
  GitBranch,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Users,
  Workflow,
} from 'lucide-react';
import type { AppBlueprintGraph } from '@/services/appArchitectBrain';
import type { StudioVfsPath } from '@/services/inBrowserCompiler';

export interface LogicGraphHistoryItem {
  prompt: string;
  lang: string;
  themeId: string;
  viewMode: 'customer' | 'owner';
  graph: AppBlueprintGraph;
  label?: string;
}

interface StudioLogicGraphProps {
  graph: AppBlueprintGraph;
  history: LogicGraphHistoryItem[];
  historyIndex: number;
  onJumpToHistory: (index: number) => void;
  moduleGraph: Array<{ id: StudioVfsPath; deps: StudioVfsPath[]; lines: number }>;
  accentColor: string;
  graphTitle: string;
  graphSubtitle: string;
  onOpenFile: (path: StudioVfsPath) => void;
  isRtl: boolean;
}

interface FlowNode {
  id: string;
  col: 0 | 1 | 2 | 3;
  y: number;
  title: string;
  detail: string;
  active: boolean;
  connectsTo: string[];
}

const FILE_COORDS: Record<StudioVfsPath, { x: number; y: number; role: string }> = {
  'src/App.tsx': { x: 340, y: 60, role: '4-Primitive Router & Broadcast Sync' },
  'src/components/Navbar.tsx': { x: 120, y: 190, role: 'Logical View Switcher' },
  'src/components/OwnerDashboard.tsx': { x: 560, y: 190, role: 'Owner VAT/Zakat & endlockAI' },
  'src/data/store.ts': { x: 340, y: 315, role: 'Entities + 60-30-10 Tokens' },
  'manifest.json': { x: 585, y: 60, role: 'PWA & RTL Manifest' },
  'schema.sql': { x: 115, y: 60, role: 'Neon / Supabase Postgres' },
};

const COL_X = [24, 240, 456, 672];

export const StudioLogicGraph: React.FC<StudioLogicGraphProps> = ({
  graph,
  history,
  historyIndex,
  onJumpToHistory,
  moduleGraph,
  accentColor,
  graphTitle,
  graphSubtitle,
  onOpenFile,
  isRtl,
}) => {
  const [mapMode, setMapMode] = useState<'primitives' | 'modules'>('primitives');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ent_items');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  useEffect(() => {
    if (!isPlaying) return;
    if (history.length <= 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      if (historyIndex >= history.length - 1) {
        setIsPlaying(false);
      } else {
        onJumpToHistory(historyIndex + 1);
      }
    }, 800);
    return () => window.clearInterval(timer);
  }, [isPlaying, history.length, historyIndex, onJumpToHistory]);

  const flowNodes = useMemo<FlowNode[]>(() => {
    const viewEnabled = (v: string) => graph.views.enabled.includes(v as never);
    return [
      // Entities (Col 0)
      {
        id: 'ent_items',
        col: 0,
        y: 66,
        title: 'Items Catalog',
        detail: `${graph.entities.items.length} records · ${graph.currency}`,
        active: true,
        connectsTo: ['view_storefront', 'view_table', 'wf_stock'],
      },
      {
        id: 'ent_orders',
        col: 0,
        y: 152,
        title: 'Orders Ledger',
        detail: `${graph.entities.orders.length} records`,
        active: true,
        connectsTo: ['view_charts', 'wf_vat', 'wf_zakat'],
      },
      {
        id: 'ent_kanban',
        col: 0,
        y: 238,
        title: 'Kanban Cards',
        detail: `${graph.entities.kanban.length} tasks`,
        active: true,
        connectsTo: ['view_kanban'],
      },
      {
        id: 'ent_bookings',
        col: 0,
        y: 324,
        title: 'Bookings',
        detail: `${graph.entities.bookings.length} slots`,
        active: true,
        connectsTo: ['view_calendar'],
      },

      // Views (Col 1)
      {
        id: 'view_storefront',
        col: 1,
        y: 66,
        title: 'Storefront',
        detail: graph.views.primary === 'storefront' ? 'Primary View' : viewEnabled('storefront') ? 'Enabled' : 'Off',
        active: viewEnabled('storefront'),
        connectsTo: ['wf_stock', 'role_customer'],
      },
      {
        id: 'view_table',
        col: 1,
        y: 152,
        title: 'Table & Wizard',
        detail: `${viewEnabled('table') ? 'Table' : ''}${viewEnabled('table') && viewEnabled('wizard') ? ' + ' : ''}${viewEnabled('wizard') ? 'Wizard' : ''}` || 'Off',
        active: viewEnabled('table') || viewEnabled('wizard'),
        connectsTo: ['wf_vat', 'role_customer'],
      },
      {
        id: 'view_charts',
        col: 1,
        y: 238,
        title: 'Charts & Analytics',
        detail: graph.views.primary === 'charts' ? 'Primary View' : viewEnabled('charts') ? 'Enabled' : 'Off',
        active: viewEnabled('charts'),
        connectsTo: ['wf_zakat', 'role_owner'],
      },
      {
        id: 'view_kanban',
        col: 1,
        y: 324,
        title: 'Kanban / Calendar',
        detail: `${viewEnabled('kanban') ? 'Kanban' : ''}${viewEnabled('kanban') && viewEnabled('calendar') ? ' · ' : ''}${viewEnabled('calendar') ? 'Calendar' : ''}` || 'Off',
        active: viewEnabled('kanban') || viewEnabled('calendar'),
        connectsTo: ['role_owner'],
      },

      // Workflows (Col 2)
      {
        id: 'wf_stock',
        col: 2,
        y: 88,
        title: 'Auto Stock Deduction',
        detail: graph.workflows.stockDeduction ? 'Active on Bag Add' : 'Disabled',
        active: graph.workflows.stockDeduction,
        connectsTo: ['role_customer', 'role_owner'],
      },
      {
        id: 'wf_vat',
        col: 2,
        y: 178,
        title: '15% VAT & ZATCA QR',
        detail: graph.workflows.vat15 ? 'Enabled · Phase-2 TLV' : 'Disabled',
        active: graph.workflows.vat15,
        connectsTo: ['role_owner'],
      },
      {
        id: 'wf_zakat',
        col: 2,
        y: 268,
        title: '2.5% Zakat Pool',
        detail: graph.workflows.zakat25 ? 'Auto Computed' : 'Standby',
        active: graph.workflows.zakat25,
        connectsTo: ['role_owner'],
      },

      // Roles (Col 3)
      {
        id: 'role_customer',
        col: 3,
        y: 120,
        title: 'Customer View',
        detail: graph.roles.activeRole === 'customer' ? 'Active Preview Role' : 'Switchable',
        active: true,
        connectsTo: [],
      },
      {
        id: 'role_owner',
        col: 3,
        y: 240,
        title: 'Owner / Admin',
        detail: graph.roles.activeRole === 'owner' ? 'Active Preview Role' : 'KPIs + endlockAI',
        active: true,
        connectsTo: [],
      },
    ];
  }, [graph]);

  const nodeMap = useMemo(() => new Map(flowNodes.map((n) => [n.id, n])), [flowNodes]);
  const selectedNode = nodeMap.get(selectedNodeId) || flowNodes[0];

  const handleTogglePlay = () => {
    if (history.length <= 1) return;
    if (!isPlaying && historyIndex >= history.length - 1) {
      onJumpToHistory(0);
    }
    setIsPlaying((p) => !p);
  };

  const activeSnap = history[historyIndex];
  const overrideCount = Object.keys(graph.visualOverrides || {}).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 text-start shadow-[0_12px_36px_rgba(15,23,42,0.05)]">
      {/* Header + Map Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold tracking-tight text-[#0F172A]">{graphTitle}</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {graphSubtitle} · {graph.goldenMatches.join(' + ')}
            {overrideCount > 0 ? ` · ${overrideCount} visual edits` : ''}
          </p>
        </div>
        <div className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F1F5F9] p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMapMode('primitives')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 transition ${
              mapMode === 'primitives'
                ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-[0_3px_10px_rgba(37,99,235,0.25)]'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            <Workflow size={13} />
            <span>{isRtl ? 'تدفق العناصر (4-Primitive)' : '4-Primitive Flow'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMapMode('modules')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 transition ${
              mapMode === 'modules'
                ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-[0_3px_10px_rgba(37,99,235,0.25)]'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            <GitBranch size={13} />
            <span>{isRtl ? 'ملفات VFS' : 'VFS Modules'}</span>
          </button>
        </div>
      </div>

      {/* Step-by-Step State History Replay Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => { setIsPlaying(false); onJumpToHistory(0); }}
            disabled={historyIndex <= 0}
            title="First State"
            className="rounded-full p-1.5 text-slate-600 hover:bg-white hover:text-[#2563EB] disabled:opacity-35"
          >
            <SkipBack size={14} />
          </button>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); onJumpToHistory(Math.max(0, historyIndex - 1)); }}
            disabled={historyIndex <= 0}
            title="Previous State"
            className="rounded-full p-1.5 text-slate-600 hover:bg-white hover:text-[#2563EB] disabled:opacity-35"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            onClick={handleTogglePlay}
            disabled={history.length <= 1}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-105 disabled:opacity-40 ${
              isPlaying
                ? 'bg-amber-500 shadow-[0_4px_12px_rgba(245,158,11,0.3)]'
                : 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] shadow-[0_4px_12px_rgba(37,99,235,0.28)]'
            }`}
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
            <span>{isPlaying ? (isRtl ? 'إيقاف' : 'Pause') : (isRtl ? 'إعادة التشغيل' : 'Replay History')}</span>
          </button>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); onJumpToHistory(Math.min(history.length - 1, historyIndex + 1)); }}
            disabled={historyIndex >= history.length - 1}
            title="Next State"
            className="rounded-full p-1.5 text-slate-600 hover:bg-white hover:text-[#2563EB] disabled:opacity-35"
          >
            <ChevronRight size={14} />
          </button>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); onJumpToHistory(history.length - 1); }}
            disabled={historyIndex >= history.length - 1}
            title="Latest State"
            className="rounded-full p-1.5 text-slate-600 hover:bg-white hover:text-[#2563EB] disabled:opacity-35"
          >
            <SkipForward size={14} />
          </button>
        </div>

        <div className="flex min-w-[200px] flex-1 items-center gap-3">
          <input
            type="range"
            min={0}
            max={Math.max(0, history.length - 1)}
            value={historyIndex}
            onChange={(e) => {
              setIsPlaying(false);
              onJumpToHistory(Number(e.target.value));
            }}
            aria-label="State History Replay Scrubber"
            className="h-1.5 flex-1 cursor-pointer accent-[#2563EB]"
          />
          <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#2563EB]">
            {historyIndex + 1} / {history.length}
          </span>
        </div>

        <div className="max-w-[260px] truncate text-xs font-medium text-slate-600">
          {activeSnap?.label || activeSnap?.prompt || graph.brandEn}
        </div>
      </div>

      {/* Main Graph Viewport */}
      {mapMode === 'primitives' ? (
        <div className="flex flex-col gap-3">
          <div className="relative overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <svg viewBox="0 0 880 400" className="h-[370px] w-full min-w-[760px]">
              <defs>
                <linearGradient id="endlock-bp-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#2563EB" />
                  <stop offset="100%" stopColor="#7C3AED" />
                </linearGradient>
                <marker id="flow-arrow-on" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                  <path d="M0,0 L0,6 L7,3 z" fill="#7C3AED" />
                </marker>
                <marker id="flow-arrow-dim" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                  <path d="M0,0 L0,6 L7,3 z" fill="#94A3B8" />
                </marker>
              </defs>

              {/* Column Headers */}
              {[
                { label: 'ENTITIES', x: COL_X[0] + 92 },
                { label: 'VIEWS', x: COL_X[1] + 92 },
                { label: 'WORKFLOWS', x: COL_X[2] + 92 },
                { label: 'ROLES', x: COL_X[3] + 92 },
              ].map((h) => (
                <text
                  key={h.label}
                  x={h.x}
                  y="30"
                  textAnchor="middle"
                  fill="#475569"
                  fontSize="11"
                  fontWeight="700"
                  letterSpacing="1.4"
                >
                  {h.label}
                </text>
              ))}

              {/* Directional Bezier Edges */}
              {flowNodes.flatMap((src) =>
                src.connectsTo.map((targetId) => {
                  const dst = nodeMap.get(targetId);
                  if (!dst) return null;
                  const x1 = COL_X[src.col] + 184;
                  const y1 = src.y + 28;
                  const x2 = COL_X[dst.col];
                  const y2 = dst.y + 28;
                  const mx = (x1 + x2) / 2;
                  const highlighted =
                    selectedNodeId === src.id ||
                    selectedNodeId === dst.id ||
                    (src.active && dst.active);
                  const isFocused = selectedNodeId === src.id || selectedNodeId === dst.id;
                  return (
                    <path
                      key={`${src.id}->${dst.id}`}
                      d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`}
                      fill="none"
                      stroke={isFocused ? 'url(#endlock-bp-grad)' : highlighted ? accentColor : '#CBD5E1'}
                      strokeOpacity={isFocused ? 1 : highlighted ? 0.35 : 0.6}
                      strokeWidth={isFocused ? 2.6 : 1.5}
                      markerEnd={isFocused ? 'url(#flow-arrow-on)' : 'url(#flow-arrow-dim)'}
                    />
                  );
                })
              )}

              {/* Interactive Node Cards */}
              {flowNodes.map((node) => {
                const isSelected = node.id === selectedNodeId;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${COL_X[node.col]}, ${node.y})`}
                    onClick={() => setSelectedNodeId(node.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      width="184"
                      height="56"
                      rx="12"
                      fill={isSelected ? '#EEF2FF' : node.active ? '#FFFFFF' : '#F1F5F9'}
                      stroke={isSelected ? 'url(#endlock-bp-grad)' : node.active ? '#CBD5E1' : '#E2E8F0'}
                      strokeWidth={isSelected ? 2.2 : 1.2}
                    />
                    <text x="14" y="23" fill={node.active ? '#0F172A' : '#64748B'} fontSize="12" fontWeight="700">
                      {node.title}
                    </text>
                    <text x="14" y="42" fill={node.active ? '#475569' : '#94A3B8'} fontSize="10.5">
                      {node.detail}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Node Detail Footer */}
          {selectedNode && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5">
                {selectedNode.col === 0 && <Database size={14} className="text-[#2563EB]" />}
                {selectedNode.col === 1 && <Eye size={14} className="text-[#4F46E5]" />}
                {selectedNode.col === 2 && <Workflow size={14} className="text-[#7C3AED]" />}
                {selectedNode.col === 3 && <Users size={14} className="text-[#2563EB]" />}
                <span className="font-bold text-[#0F172A]">{selectedNode.title}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600">{selectedNode.detail}</span>
              </div>
              <span className="text-slate-500">
                {selectedNode.connectsTo.length > 0
                  ? `Feeds: ${selectedNode.connectsTo.map((id) => nodeMap.get(id)?.title || id).join(', ')}`
                  : 'Terminal Role Surface'}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="relative min-h-[390px] w-full overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          {(() => {
            const dynamicCoords: Record<string, { x: number; y: number; role: string }> = {};
            const cols = 3;
            const colSpacing = 275;
            const rowSpacing = 88;
            moduleGraph.forEach((node, idx) => {
              const preset = FILE_COORDS[node.id];
              if (preset && moduleGraph.length <= 6) {
                dynamicCoords[node.id] = preset;
              } else {
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                dynamicCoords[node.id] = {
                  x: 135 + col * colSpacing,
                  y: 62 + row * rowSpacing,
                  role:
                    preset?.role ||
                    (node.id.startsWith('src/game/')
                      ? '60 FPS Game Module'
                      : node.id.startsWith('src/lib/')
                        ? 'Core Utility'
                        : node.id.startsWith('src/components/')
                          ? 'UI Component'
                          : 'App Module'),
                };
              }
            });
            const totalRows = Math.max(1, Math.ceil(moduleGraph.length / cols));
            const svgHeight = moduleGraph.length <= 6 ? 400 : Math.max(400, totalRows * rowSpacing + 60);
            return (
              <svg viewBox={`0 0 860 ${svgHeight}`} className="w-full min-w-[680px]">
                <defs>
                  <linearGradient id="endlock-mod-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#2563EB" />
                    <stop offset="100%" stopColor="#7C3AED" />
                  </linearGradient>
                  <marker id="studio-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L7,3 z" fill="#7C3AED" />
                  </marker>
                </defs>
                {moduleGraph.flatMap((node) =>
                  node.deps.map((dep) => {
                    const from = dynamicCoords[node.id];
                    const to = dynamicCoords[dep];
                    if (!from || !to) return null;
                    return (
                      <line
                        key={`${node.id}->${dep}`}
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke="url(#endlock-mod-grad)"
                        strokeOpacity="0.45"
                        strokeWidth="1.6"
                        markerEnd="url(#studio-arrow)"
                      />
                    );
                  })
                )}
                {moduleGraph.map((node) => {
                  const pos = dynamicCoords[node.id];
                  if (!pos) return null;
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${pos.x - 118}, ${pos.y - 28})`}
                      onClick={() => onOpenFile(node.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect width="236" height="56" rx="12" fill="#FFFFFF" stroke="url(#endlock-mod-grad)" strokeWidth="1.4" />
                      <text x="12" y="23" fill="#0F172A" fontSize="10.5" fontWeight="700" fontFamily="monospace">
                        {node.id.length > 29 ? '…' + node.id.slice(-28) : node.id}
                      </text>
                      <text x="12" y="41" fill="#64748B" fontSize="10">
                        {pos.role} · {node.lines} lines
                      </text>
                    </g>
                  );
                })}
              </svg>
            );
          })()}
        </div>
      )}
    </div>
  );
};
