/**
 * collabRoom.ts — Endlock Studio
 * "Build With a Friend" Live Co-Building Room ($0 Serverless + Layer 4 P2P WebRTC Swarm Relay)
 *
 * Transports:
 * 1) P2P WebRTC Swarm DataChannel (`RTCPeerConnection` + `RTCDataChannel` streaming compiled app snapshots
 *    and JSON state directly peer-to-peer at $0 server bandwidth cost)
 * 2) Cross-device signaling & fallback relay via SSE + POST (/api/collab/stream & /api/collab/event)
 * 3) Instant cross-tab sync via BroadcastChannel('endlock_collab_<ROOM>')
 *
 * Guarantees:
 * - Room-based isolation (6-char uppercase room code)
 * - Idempotent event ID deduplication across WebRTC, SSE, and BroadcastChannel
 * - Deterministic simultaneous first-prompt tie-breaker (ts, clientId, eventId)
 * - Busy queue: queues incoming friend prompts when a build is running and runs them next
 */

import type { AppBlueprintGraph } from './appArchitectBrain';
import type { StudioLangCode } from './i18nEngine';
import type { BuildLogStep, BuildSummaryData } from '@/components/StudioBuildFeed';
import { recordP2PSwarmOffload, updateP2PSwarmPeers } from './virtualCloud20TB';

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
  | { kind: 'sync-state'; graph: AppBlueprintGraph }
  | {
      kind: 'webrtc-signal';
      targetId: string;
      signalType: 'offer' | 'answer' | 'ice';
      sdp?: string;
      candidate?: Record<string, unknown>;
    };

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
const WEBRTC_CHUNK_BYTES = 16000;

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
  getP2PPeerCount: () => number;
  close: () => void;
}

interface WebRtcPeerEntry {
  peerId: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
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
  const peers = new Map<string, WebRtcPeerEntry>();
  const incomingChunks = new Map<string, { total: number; parts: string[]; ts: number }>();
  let closed = false;

  const refreshSwarmPeerMetric = () => {
    let openCount = 0;
    for (const p of peers.values()) {
      if (p.dc && p.dc.readyState === 'open') openCount += 1;
    }
    updateP2PSwarmPeers(openCount);
  };

  const sendOverSignalingOnly = (payload: CollabEventPayload): void => {
    if (closed) return;
    const env: CollabEnvelope = {
      eventId: `${params.clientId}_sig_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      roomCode,
      clientId: params.clientId,
      ts: Date.now(),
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
      }).catch(() => {});
    }
  };

  const attachDataChannel = (entry: WebRtcPeerEntry, dc: RTCDataChannel) => {
    entry.dc = dc;
    dc.onopen = () => {
      refreshSwarmPeerMetric();
    };
    dc.onclose = () => {
      refreshSwarmPeerMetric();
    };
    dc.onerror = () => {
      refreshSwarmPeerMetric();
    };
    dc.onmessage = (ev) => {
      try {
        const rawStr = typeof ev.data === 'string' ? ev.data : '';
        if (!rawStr) return;
        recordP2PSwarmOffload(rawStr.length);
        const parsed = JSON.parse(rawStr) as
          | { __p2pChunkId?: string; idx?: number; total?: number; part?: string }
          | CollabEnvelope;

        if (
          parsed &&
          '__p2pChunkId' in parsed &&
          typeof parsed.__p2pChunkId === 'string' &&
          typeof parsed.idx === 'number' &&
          typeof parsed.total === 'number' &&
          typeof parsed.part === 'string'
        ) {
          let buf = incomingChunks.get(parsed.__p2pChunkId);
          if (!buf) {
            buf = { total: parsed.total, parts: new Array<string>(parsed.total).fill(''), ts: Date.now() };
            incomingChunks.set(parsed.__p2pChunkId, buf);
          }
          buf.parts[parsed.idx] = parsed.part;
          if (buf.parts.every((p) => p.length > 0)) {
            incomingChunks.delete(parsed.__p2pChunkId);
            const fullEnv = JSON.parse(buf.parts.join('')) as CollabEnvelope;
            deliver(fullEnv);
          }
          return;
        }

        deliver(parsed as CollabEnvelope);
      } catch {
        // ignore malformed data channel packet
      }
    };
  };

  const ensurePeerConnection = (remotePeerId: string, initiator: boolean): WebRtcPeerEntry | null => {
    if (closed || typeof RTCPeerConnection === 'undefined') return null;
    if (!remotePeerId || remotePeerId === params.clientId) return null;
    const existing = peers.get(remotePeerId);
    if (existing) return existing;

    try {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      const entry: WebRtcPeerEntry = { peerId: remotePeerId, pc, dc: null };
      peers.set(remotePeerId, entry);

      pc.onicecandidate = (ev) => {
        if (ev.candidate && !closed) {
          sendOverSignalingOnly({
            kind: 'webrtc-signal',
            targetId: remotePeerId,
            signalType: 'ice',
            candidate: ev.candidate.toJSON() as Record<string, unknown>,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed' ||
          pc.connectionState === 'disconnected'
        ) {
          peers.delete(remotePeerId);
          refreshSwarmPeerMetric();
        }
      };

      pc.ondatachannel = (ev) => {
        attachDataChannel(entry, ev.channel);
      };

      if (initiator) {
        const dc = pc.createDataChannel('endlock-swarm-20tb', { ordered: true });
        attachDataChannel(entry, dc);
        void pc
          .createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            if (!closed && offer.sdp) {
              sendOverSignalingOnly({
                kind: 'webrtc-signal',
                targetId: remotePeerId,
                signalType: 'offer',
                sdp: offer.sdp,
              });
            }
          })
          .catch(() => {});
      }

      return entry;
    } catch {
      return null;
    }
  };

  const handleIncomingSignal = async (
    senderId: string,
    sig: Extract<CollabEventPayload, { kind: 'webrtc-signal' }>
  ) => {
    if (sig.targetId !== params.clientId || closed) return;
    if (sig.signalType === 'offer' && sig.sdp) {
      const entry = ensurePeerConnection(senderId, false);
      if (!entry) return;
      try {
        await entry.pc.setRemoteDescription({ type: 'offer', sdp: sig.sdp });
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        if (answer.sdp) {
          sendOverSignalingOnly({
            kind: 'webrtc-signal',
            targetId: senderId,
            signalType: 'answer',
            sdp: answer.sdp,
          });
        }
      } catch {
        // ignore negotiation race
      }
      return;
    }

    if (sig.signalType === 'answer' && sig.sdp) {
      const entry = peers.get(senderId);
      if (!entry) return;
      try {
        if (entry.pc.signalingState === 'have-local-offer') {
          await entry.pc.setRemoteDescription({ type: 'answer', sdp: sig.sdp });
        }
      } catch {
        // ignore
      }
      return;
    }

    if (sig.signalType === 'ice' && sig.candidate) {
      const entry = peers.get(senderId);
      if (!entry) return;
      try {
        await entry.pc.addIceCandidate(sig.candidate as RTCIceCandidateInit);
      } catch {
        // ignore
      }
    }
  };

  const deliver = (env: CollabEnvelope) => {
    if (closed || !env || typeof env !== 'object') return;
    if (!env.eventId || env.roomCode !== roomCode || !env.payload) return;
    if (seenIds.has(env.eventId)) return;
    seenIds.add(env.eventId);
    if (seenIds.size > 400) {
      const first = seenIds.values().next().value;
      if (first) seenIds.delete(first);
    }

    const isRemote = env.clientId !== params.clientId;
    if (env.payload.kind === 'webrtc-signal') {
      if (isRemote) void handleIncomingSignal(env.clientId, env.payload);
      return;
    }

    if (isRemote && env.payload.kind === 'presence') {
      if (env.payload.action === 'leave') {
        const gone = peers.get(env.clientId);
        if (gone) {
          try {
            gone.pc.close();
          } catch {
            // ignore
          }
          peers.delete(env.clientId);
          refreshSwarmPeerMetric();
        }
      } else if (params.clientId < env.clientId) {
        ensurePeerConnection(env.clientId, true);
      }
    }

    params.onEvent(env, isRemote);
  };

  // Transport 1: BroadcastChannel (instant cross-tab sync, $0)
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`endlock_collab_${roomCode}`) : null;
  if (bc) {
    bc.onmessage = (ev) => {
      deliver(ev.data as CollabEnvelope);
    };
    params.onTransportChange?.('tab-sync');
  }

  // Transport 2: Express SSE Relay (/api/collab/stream) for signaling & cross-device fallback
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

  const sendOverWebRtcSwarm = (env: CollabEnvelope): number => {
    let sentPeers = 0;
    const raw = JSON.stringify(env);
    for (const p of peers.values()) {
      if (!p.dc || p.dc.readyState !== 'open') continue;
      try {
        if (raw.length <= WEBRTC_CHUNK_BYTES) {
          p.dc.send(raw);
        } else {
          const total = Math.ceil(raw.length / WEBRTC_CHUNK_BYTES);
          const chunkId = `${env.eventId}_c`;
          for (let idx = 0; idx < total; idx++) {
            p.dc.send(
              JSON.stringify({
                __p2pChunkId: chunkId,
                idx,
                total,
                part: raw.slice(idx * WEBRTC_CHUNK_BYTES, (idx + 1) * WEBRTC_CHUNK_BYTES),
              })
            );
          }
        }
        recordP2PSwarmOffload(raw.length);
        sentPeers += 1;
      } catch {
        // ignore single peer send issue; signaling relay still covers delivery
      }
    }
    return sentPeers;
  };

  const send = (payload: CollabEventPayload, explicitTs?: number): CollabEnvelope => {
    const env: CollabEnvelope = {
      eventId: `${params.clientId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      roomCode,
      clientId: params.clientId,
      ts: explicitTs ?? Date.now(),
      payload,
    };
    seenIds.add(env.eventId);

    // Layer 4: Broadcast compiled snapshots & room events directly over open WebRTC DataChannels ($0 server bandwidth)
    const p2pDelivered = sendOverWebRtcSwarm(env);

    if (bc) {
      try {
        bc.postMessage(env);
      } catch {
        // ignore channel closed
      }
    }

    // Only relay via /api/collab/event when P2P swarm hasn't linked all peers yet or for room-level catchup
    const isHeavySnapshot = payload.kind === 'build-complete' || payload.kind === 'sync-state';
    const skipServerRelay = isHeavySnapshot && p2pDelivered > 0 && p2pDelivered >= peers.size;

    if (!skipServerRelay && typeof fetch !== 'undefined') {
      void fetch('/api/collab/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(env),
      }).catch(() => {
        // offline / static preview — BroadcastChannel & WebRTC still work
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
      sendOverWebRtcSwarm(bye);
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
    for (const entry of peers.values()) {
      try {
        entry.dc?.close();
        entry.pc.close();
      } catch {
        // ignore
      }
    }
    peers.clear();
    updateP2PSwarmPeers(0);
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

  return {
    roomCode,
    clientId: params.clientId,
    shareUrl,
    send,
    getP2PPeerCount: () => {
      let n = 0;
      for (const p of peers.values()) {
        if (p.dc && p.dc.readyState === 'open') n += 1;
      }
      return n;
    },
    close,
  };
}
