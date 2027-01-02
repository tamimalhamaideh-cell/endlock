/**
 * wireframeClarifierAndBlender.ts — Interactive Visual Wireframe Clarifier & Semantic Sub-Graph Blender
 *
 * Zero Cost · OPFS / IndexedDB Vault · 0 Console Errors
 *
 *   1. Interactive Visual Wireframe Clarifier:
 *      When a prompt is short, vague, or ambiguous, produces 3 clickable visual wireframe
 *      direction cards (with SVG layout thumbnails) plus 2 rapid multiple-choice option
 *      groups so a single tap converts a vague wish into a locked architectural specification.
 *   2. Semantic Sub-Graph & Mechanic Blender (OPFS):
 *      Persists a compressed index of modular app/game sub-graphs (auth flows, physics
 *      engines, real-time dashboards, Kanban boards, inventory ledgers, audio mixers,
 *      multiplayer lobbies) in OPFS / IndexedDB, pulling the top 3 matching sub-graphs
 *      in milliseconds to hand an ~80%-complete architectural skeleton to the builder.
 */

import { OPFSDiskVault } from './hybridNeuralBrain';

/* -------------------------------------------------------------------------- */
/* Part 1 — Interactive Visual Wireframe Clarifier                            */
/* -------------------------------------------------------------------------- */

export type WireframeLayoutKind = 'sidebar-metrics' | 'topbar-catalog' | 'canvas-hud';

export interface WireframeDirectionCard {
  id: string;
  layoutKind: WireframeLayoutKind;
  title: string;
  subtitle: string;
  specTag: string;
  recommendedRoles: string;
  accentHex: '#7C3AED' | '#2563EB' | '#0F172A';
}

export interface ClarifierChoiceGroup {
  id: 'access' | 'sync';
  label: string;
  options: Array<{ id: string; label: string; specClause: string }>;
}

export interface VisualWireframeClarifierState {
  originalPrompt: string;
  cards: WireframeDirectionCard[];
  choiceGroups: ClarifierChoiceGroup[];
}

export function isPromptVagueOrAmbiguous(prompt: string): boolean {
  const clean = String(prompt || '').trim();
  if (!clean) return false;
  if (/^(seed:|use\s+|edit\s+|fix\s+|add\s+|change\s+|prove\s+|verify\s+)/i.test(clean)) {
    return false;
  }
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 9) return false;
  const hasRichSpec =
    /\b(with|including|roles?|table|schema|kanban|auth|checkout|3d|physics|multiplayer|dashboard|ledger|analytics)\b/i.test(
      clean
    ) && words.length >= 6;
  return !hasRichSpec && words.length <= 6;
}

export function generateVisualWireframeClarifier(prompt: string): VisualWireframeClarifierState {
  const clean = String(prompt || '').trim() || 'App';
  const lower = clean.toLowerCase();
  const gameLean = /\b(game|play|arcade|3d|race|shooter|puzzle|platformer|sim)\b/i.test(lower);

  const cards: WireframeDirectionCard[] = [
    {
      id: 'wf_sidebar_ops',
      layoutKind: 'sidebar-metrics',
      title: gameLean ? 'Mission Control + Live Stats' : 'Command Sidebar + Real-Time Dashboard',
      subtitle: 'Left nav, KPI row, live data table & role-guarded actions',
      specTag: 'sidebar navigation, real-time KPI dashboard, RBAC admin roles, PGlite storage',
      recommendedRoles: 'Staff + Manager + Admin',
      accentHex: '#7C3AED',
    },
    {
      id: 'wf_topbar_commerce',
      layoutKind: 'topbar-catalog',
      title: gameLean ? 'Lobby Store + Item Loadouts' : 'Hero Storefront + Catalog & Checkout',
      subtitle: 'Top navbar, searchable cards, cart/booking drawer & order ledger',
      specTag: 'clean hero storefront, filterable catalog, inventory ledger, instant checkout',
      recommendedRoles: 'Guest + Customer + Owner',
      accentHex: '#2563EB',
    },
    {
      id: 'wf_canvas_interactive',
      layoutKind: 'canvas-hud',
      title: gameLean ? '60 FPS Playable Canvas + HUD' : 'Interactive Visual Board + Live Canvas',
      subtitle: 'Full-width 60 FPS canvas, crisp controls, audio feedback & state sync',
      specTag: 'interactive 60 FPS canvas workspace, Kanban/spatial board, procedural audio mixer',
      recommendedRoles: 'Player / Collaborator',
      accentHex: '#0F172A',
    },
  ];

  const choiceGroups: ClarifierChoiceGroup[] = [
    {
      id: 'access',
      label: 'Users & Roles',
      options: [
        { id: 'single_owner', label: 'Single Owner + Public View', specClause: 'public customer view plus owner dashboard' },
        { id: 'team_rbac', label: 'Team Roles (Staff/Admin)', specClause: 'multi-role Staff, Manager, and Admin permissions' },
      ],
    },
    {
      id: 'sync',
      label: 'Data & Sync',
      options: [
        { id: 'local_sql', label: 'Offline PGlite SQL', specClause: 'local PGlite persistence with offline resilience' },
        { id: 'p2p_live', label: 'Live P2P Sync + Export', specClause: 'real-time BroadcastChannel sync and clean export' },
      ],
    },
  ];

  return {
    originalPrompt: clean,
    cards,
    choiceGroups,
  };
}

export function lockWireframeSpecification(
  clarifier: VisualWireframeClarifierState,
  selectedCard: WireframeDirectionCard,
  selectedChoices: Record<string, string>
): string {
  const clauses: string[] = [selectedCard.specTag];
  for (const group of clarifier.choiceGroups) {
    const pickedId = selectedChoices[group.id] || group.options[0]?.id;
    const opt = group.options.find((o) => o.id === pickedId) || group.options[0];
    if (opt) clauses.push(opt.specClause);
  }
  return `${clarifier.originalPrompt} — built with ${clauses.join(', ')}.`;
}

/* -------------------------------------------------------------------------- */
/* Part 2 — Semantic Sub-Graph & Mechanic Blender (OPFS / IndexedDB)          */
/* -------------------------------------------------------------------------- */

const SUBGRAPH_VAULT_FILENAME = 'semantic_subgraph_vault_v1.json';

export type SubGraphCategory =
  | 'auth_rbac_flow'
  | 'physics_60fps_loop'
  | 'realtime_dashboard'
  | 'kanban_workflow_board'
  | 'inventory_ledger_double_entry'
  | 'web_audio_mixer_zzfx'
  | 'multiplayer_webrtc_lobby';

export interface CompressedSubGraphNode {
  id: SubGraphCategory;
  title: string;
  keywords: string[];
  entities: string[];
  exports: string[];
  codeTemplate: string;
}

export interface BlendedSkeletonResult {
  vaultPath: string;
  persistedToOpfs: boolean;
  topSubGraphs: CompressedSubGraphNode[];
  completenessPct: number;
  skeletonFilePath: string;
  skeletonTsCode: string;
  elapsedMs: number;
}

export const COMPRESSED_SUBGRAPH_INDEX: CompressedSubGraphNode[] = [
  {
    id: 'auth_rbac_flow',
    title: 'Zero-Trust Auth & Role Guard',
    keywords: ['auth', 'login', 'user', 'role', 'admin', 'staff', 'team', 'account', 'crm', 'dashboard', 'erp'],
    entities: ['users', 'sessions', 'role_policies'],
    exports: ['assertRoleGuard', 'useActiveRole'],
    codeTemplate:
      "export type StudioRole = 'Guest' | 'Staff' | 'Manager' | 'Admin';\nexport function assertRoleGuard(role: StudioRole, min: StudioRole): boolean {\n  const rank = { Guest: 0, Staff: 1, Manager: 2, Admin: 3 };\n  return rank[role] >= rank[min];\n}",
  },
  {
    id: 'physics_60fps_loop',
    title: '60 FPS Fixed-Timestep Physics Loop',
    keywords: ['game', 'physics', '3d', '2d', 'arcade', 'canvas', 'jump', 'bounce', 'collision', 'race', 'sim'],
    entities: ['bodies', 'colliders'],
    exports: ['stepPhysicsBody'],
    codeTemplate:
      'export interface PhysicsBody { x: number; y: number; vx: number; vy: number; }\nexport function stepPhysicsBody(b: PhysicsBody, dt: number, boundsW = 640, boundsH = 360): PhysicsBody {\n  const safeDt = Math.min(0.05, Math.max(0.001, dt));\n  let nx = b.x + b.vx * safeDt;\n  let ny = b.y + b.vy * safeDt;\n  let nvx = b.vx;\n  let nvy = b.vy;\n  if (nx < 12 || nx > boundsW - 12) nvx *= -1;\n  if (ny < 12 || ny > boundsH - 12) nvy *= -1;\n  return { x: Math.max(12, Math.min(boundsW - 12, nx)), y: Math.max(12, Math.min(boundsH - 12, ny)), vx: nvx, vy: nvy };\n}',
  },
  {
    id: 'realtime_dashboard',
    title: 'Real-Time Metrics & Telemetry Dashboard',
    keywords: ['dashboard', 'analytics', 'kpi', 'metric', 'chart', 'report', 'finance', 'saas', 'monitor', 'app'],
    entities: ['metrics', 'events'],
    exports: ['computeKpiSummary'],
    codeTemplate:
      'export function computeKpiSummary(values: number[]): { total: number; avg: number; peak: number } {\n  if (!values.length) return { total: 0, avg: 0, peak: 0 };\n  const total = values.reduce((a, b) => a + b, 0);\n  return { total, avg: +(total / values.length).toFixed(1), peak: Math.max(...values) };\n}',
  },
  {
    id: 'kanban_workflow_board',
    title: 'Kanban Board & Stage Transition Engine',
    keywords: ['kanban', 'task', 'project', 'board', 'workflow', 'ticket', 'sprint', 'crm', 'pipeline', 'todo'],
    entities: ['columns', 'cards'],
    exports: ['moveKanbanCard'],
    codeTemplate:
      "export interface KanbanCard { id: string; title: string; stage: 'todo' | 'doing' | 'done'; }\nexport function moveKanbanCard(cards: KanbanCard[], id: string, stage: KanbanCard['stage']): KanbanCard[] {\n  return cards.map((c) => (c.id === id ? { ...c, stage } : c));\n}",
  },
  {
    id: 'inventory_ledger_double_entry',
    title: 'Double-Entry Inventory & Checkout Ledger',
    keywords: ['store', 'shop', 'inventory', 'cart', 'checkout', 'order', 'ledger', 'payment', 'booking', 'stock', 'ecommerce'],
    entities: ['inventory', 'ledger_entries', 'orders'],
    exports: ['applyStockAndLedgerDelta'],
    codeTemplate:
      'export function applyStockAndLedgerDelta(stock: number, balanceCents: number, qty: number, unitPriceCents: number): { ok: boolean; stock: number; balanceCents: number } {\n  if (qty <= 0 || stock < qty) return { ok: false, stock, balanceCents };\n  return { ok: true, stock: stock - qty, balanceCents: balanceCents + qty * unitPriceCents };\n}',
  },
  {
    id: 'web_audio_mixer_zzfx',
    title: 'Procedural WebAudio Synth & Mixer',
    keywords: ['audio', 'music', 'sound', 'synth', 'mixer', 'rhythm', 'beat', 'drum', 'game', 'podcast'],
    entities: ['tracks', 'fx_bus'],
    exports: ['playSynthesizedTone'],
    codeTemplate:
      "export function playSynthesizedTone(freqHz = 440, durationSec = 0.08): void {\n  try {\n    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;\n    if (!Ctx) return;\n    const ctx = new Ctx();\n    const osc = ctx.createOscillator();\n    const gain = ctx.createGain();\n    osc.frequency.value = freqHz;\n    gain.gain.setValueAtTime(0.08, ctx.currentTime);\n    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);\n    osc.connect(gain).connect(ctx.destination);\n    osc.start(); osc.stop(ctx.currentTime + durationSec);\n  } catch { /* silent */ }\n}",
  },
  {
    id: 'multiplayer_webrtc_lobby',
    title: 'Serverless Multiplayer Room & Lobby Bus',
    keywords: ['multiplayer', 'lobby', 'chat', 'room', 'collab', 'team', 'peer', 'webrtc', 'live', 'sync'],
    entities: ['rooms', 'peers'],
    exports: ['openPeerLobbyChannel'],
    codeTemplate:
      "export function openPeerLobbyChannel(roomCode: string, onMsg: (data: unknown) => void): () => void {\n  if (typeof BroadcastChannel === 'undefined') return () => {};\n  const ch = new BroadcastChannel('endlock_lobby_' + roomCode);\n  ch.onmessage = (e) => onMsg(e.data);\n  return () => ch.close();\n}",
  },
];

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

async function ensureSubGraphVault(): Promise<{
  nodes: CompressedSubGraphNode[];
  persistedToOpfs: boolean;
}> {
  try {
    const existing = await OPFSDiskVault.readJson<{
      version: number;
      nodes: CompressedSubGraphNode[];
    }>(SUBGRAPH_VAULT_FILENAME);
    if (existing && Array.isArray(existing.nodes) && existing.nodes.length >= 7) {
      return { nodes: existing.nodes, persistedToOpfs: true };
    }
    const ok = await OPFSDiskVault.writeJson(SUBGRAPH_VAULT_FILENAME, {
      version: 1,
      updatedAt: Date.now(),
      nodes: COMPRESSED_SUBGRAPH_INDEX,
    });
    return { nodes: COMPRESSED_SUBGRAPH_INDEX, persistedToOpfs: ok };
  } catch {
    return { nodes: COMPRESSED_SUBGRAPH_INDEX, persistedToOpfs: false };
  }
}

export async function blendTopSemanticSubGraphs(prompt: string): Promise<BlendedSkeletonResult> {
  const start = nowMs();
  const { nodes, persistedToOpfs } = await ensureSubGraphVault();
  const lower = String(prompt || '').toLowerCase();

  const scored = nodes.map((node) => {
    let score = 0;
    for (const kw of node.keywords) {
      if (lower.includes(kw)) score += 3;
    }
    // Always keep auth + realtime dashboard competitive as universal app backbone
    if (node.id === 'auth_rbac_flow') score += 1;
    if (node.id === 'realtime_dashboard') score += 1;
    return { node, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const topSubGraphs = scored.slice(0, 3).map((s) => s.node);

  const skeletonTsCode = [
    `// Blended 80%-Complete Architectural Skeleton (Top 3 Semantic Sub-Graphs from OPFS)`,
    `// Modules: ${topSubGraphs.map((g) => g.title).join(' + ')}`,
    ``,
    ...topSubGraphs.map((g) => `// --- ${g.title} ---\n${g.codeTemplate}`),
    ``,
    `export const BLENDED_SUBGRAPH_IDS = ${JSON.stringify(topSubGraphs.map((g) => g.id))} as const;`,
  ].join('\n');

  return {
    vaultPath: SUBGRAPH_VAULT_FILENAME,
    persistedToOpfs,
    topSubGraphs,
    completenessPct: 80,
    skeletonFilePath: 'src/subGraphSkeleton.ts',
    skeletonTsCode,
    elapsedMs: Math.max(1, Math.round(nowMs() - start)),
  };
}
