/**
 * collabRoom.ts — Endlock Studio
 * "Build With a Friend" Live Co-Building Room ($0 Serverless Dual-Transport Sync)
 *
 * Transports:
 * 1) Real cross-device relay via SSE + POST (/api/collab/stream & /api/collab/event)
 * 2) Instant cross-tab sync via BroadcastChannel('endlock_collab_<ROOM>')
 *
 * Guarantees:
 * - Room-based isolation (6-char uppercase room code)
 * - Idempotent event ID deduplication (safe across reconnects & dual transport)
 * - Deterministic simultaneous first-prompt tie-breaker (ts, clientId, eventId)
 * - Busy queue: queues incoming friend prompts when a build is running and runs them next
 */

import type { AppBlueprintGraph } from './appArchitectBrain';
import type { StudioLangCode } from './i18nEngine';
import type { BuildLogStep, BuildSummaryData } from '@/components/StudioBuildFeed';

export type CollabTransportState = 'offline' | 'tab-sync' | 'live-cloud';

export interface CollabMember {
  clientId: string;
  label: string;
  joinedAt: number;
  adStatus?: 'pending' | 'watching' | 'verified';
}

export type CollabEventPayload =
  | { kind: 'presence'; action: 'join' | 'leave' | 'ping'; label: string }
  | { kind: 'ad-status'; adState: 'pending' | 'watching' | 'verified'; label: string }
  | { kind: 'prompt'; prompt: string; mode: 'full' | 'followup'; lang: StudioLangCode; goldenId?: string; isFirstPrompt?: boolean }
  | { kind: 'build-progress'; steps: BuildLogStep[]; isRunning: boolean; feedId: string; promptText: string }
  | { kind: 'build-complete'; graph: AppBlueprintGraph; summary: BuildSummaryData; feedId: string }
  | { kind: 'sync-request' }
  | { kind: 'sync-state'; graph: AppBlueprintGraph };

export interface CollabEnvelope {
  eventId: string;
  roomCode: string;
  clientId: string;
  ts: number;
  payload: CollabEventPayload;
}

export interface QueuedCollabPrompt {
  eventId: string;
  senderId: string;
  prompt: string;
  mode: 'full' | 'followup';
  lang: StudioLangCode;
  goldenId?: string;
  ts: number;
}

const ROOM_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function buildCollabShareLink(roomCode: string): string {
  const code = normalizeRoomCode(roomCode);
  if (typeof window === 'undefined') return `https://endlock.studio/?room=${code}`;
  const url = new URL(window.location.href);
  url.searchParams.set('room', code);
  url.hash = '';
  return url.toString();
}

export function createClientId(): string {
  return `u_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

/**
 * Deterministic simultaneous first-prompt tie-breaker:
 * Returns negative if `a` wins, positive if `b` wins.
 */
export function compareCollabPrompts(a: QueuedCollabPrompt, b: QueuedCollabPrompt): number {
  if (a.ts !== b.ts) return a.ts - b.ts;
  if (a.senderId !== b.senderId) return a.senderId < b.senderId ? -1 : 1;
  return a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0;
}

export interface CollabRoomHandle {
  roomCode: string;
  clientId: string;
  shareUrl: string;
  send: (payload: CollabEventPayload, explicitTs?: number) => CollabEnvelope;
  close: () => void;
}

export function connectCollabRoom(params: {
  roomCode: string;
  clientId: string;
  label: string;
  onEvent: (env: CollabEnvelope, isRemote: boolean) => void;
  onTransportChange?: (state: CollabTransportState) => void;
}): CollabRoomHandle {
  const roomCode = normalizeRoomCode(params.roomCode);
  const shareUrl = buildCollabShareLink(roomCode);
  const seenIds = new Set<string>();
  let closed = false;

  const deliver = (env: CollabEnvelope) => {
    if (closed || !env || typeof env !== 'object') return;
    if (!env.eventId || env.roomCode !== roomCode || !env.payload) return;
    if (seenIds.has(env.eventId)) return;
    seenIds.add(env.eventId);
    if (seenIds.size > 400) {
      const first = seenIds.values().next().value;
      if (first) seenIds.delete(first);
    }
    params.onEvent(env, env.clientId !== params.clientId);
  };

  // Transport 1: BroadcastChannel (instant cross-tab sync, $0)
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`endlock_collab_${roomCode}`) : null;
  if (bc) {
    bc.onmessage = (ev) => {
      deliver(ev.data as CollabEnvelope);
    };
    params.onTransportChange?.('tab-sync');
  }

  // Transport 2: Express SSE Relay (/api/collab/stream) for real cross-device sync
  let es: EventSource | null = null;
  if (typeof EventSource !== 'undefined') {
    try {
      es = new EventSource(`/api/collab/stream?room=${encodeURIComponent(roomCode)}&client=${encodeURIComponent(params.clientId)}`);
      es.onopen = () => {
        if (!closed) params.onTransportChange?.('live-cloud');
      };
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as CollabEnvelope;
          deliver(parsed);
        } catch {
          // ignore keepalive or malformed line
        }
      };
      es.onerror = () => {
        // Gracefully stay on BroadcastChannel if static host lacks SSE endpoint
        if (!closed) params.onTransportChange?.(bc ? 'tab-sync' : 'offline');
      };
    } catch {
      params.onTransportChange?.(bc ? 'tab-sync' : 'offline');
    }
  }

  const send = (payload: CollabEventPayload, explicitTs?: number): CollabEnvelope => {
    const env: CollabEnvelope = {
      eventId: `${params.clientId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      roomCode,
      clientId: params.clientId,
      ts: explicitTs ?? Date.now(),
      payload,
    };
    seenIds.add(env.eventId);

    if (bc) {
      try {
        bc.postMessage(env);
      } catch {
        // ignore channel closed
      }
    }

    if (typeof fetch !== 'undefined') {
      void fetch('/api/collab/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(env),
      }).catch(() => {
        // offline / static preview — BroadcastChannel still works
      });
    }

    return env;
  };

  // Announce presence & ask peers for active state
  send({ kind: 'presence', action: 'join', label: params.label });
  send({ kind: 'sync-request' });

  const close = () => {
    if (closed) return;
    closed = true;
    try {
      const bye: CollabEnvelope = {
        eventId: `${params.clientId}_bye_${Date.now().toString(36)}`,
        roomCode,
        clientId: params.clientId,
        ts: Date.now(),
        payload: { kind: 'presence', action: 'leave', label: params.label },
      };
      bc?.postMessage(bye);
      if (typeof fetch !== 'undefined') {
        void fetch('/api/collab/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bye),
        }).catch(() => {});
      }
    } catch {
      // ignore
    }
    try {
      es?.close();
    } catch {
      // ignore
    }
    try {
      bc?.close();
    } catch {
      // ignore
    }
  };

  return { roomCode, clientId: params.clientId, shareUrl, send, close };
}
