// ============================================================================
// DeterministicReplayVerifier v2
// Cryptographic rolling SHA-256 chain-hash signer & physics plausibility
// validator for GhostSyncEngine replays (<15KB) & Progression/Leaderboard scores.
// ============================================================================

import { sha256Sync } from '@/utils/atomicLedger';

export type GhostFrameTuple = [elapsed: number, x: number, z: number, yaw: number];

export interface SignedGhostReplay {
  v: 2;
  frames: GhostFrameTuple[];
  chainHash: string;
  peakVelocity: number;
  durationSec: number;
  signedAt: number;
}

export interface SignedScoreSubmission {
  v: 2;
  score: number;
  xp: number;
  level: number;
  chainHash: string;
  durationSec: number;
  maxScorePerTick: number;
  signedAt: number;
}

export interface ReplayVerificationResult {
  valid: boolean;
  reason?: string;
  peakVelocity?: number;
  frameCount?: number;
}

const MAX_PLAUSIBLE_SPEED_MPS = 155; // ~558 km/h hypercar boost ceiling
const MIN_DT_SEC = 0.015;
const MAX_DT_SEC = 3.5;

export function computeReplayChainHash(frames: GhostFrameTuple[], seed = 'ENDLOCK_REPLAY_V2'): string {
  let chain = sha256Sync(seed);
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    if (!Array.isArray(f) || f.length < 4) continue;
    chain = sha256Sync(`${chain}|${f[0]}|${f[1]}|${f[2]}|${f[3]}`);
  }
  return chain;
}

export function verifyGhostReplay(replay: unknown): ReplayVerificationResult {
  if (!replay || typeof replay !== 'object') {
    return { valid: false, reason: 'Invalid replay payload' };
  }
  const r = replay as Partial<SignedGhostReplay>;
  if (!Array.isArray(r.frames) || r.frames.length < 2) {
    return { valid: false, reason: 'Insufficient replay frames' };
  }
  if (r.frames.length > 500) {
    return { valid: false, reason: 'Replay exceeds max frame budget' };
  }

  let peakVelocity = 0;
  for (let i = 0; i < r.frames.length; i++) {
    const cur = r.frames[i];
    if (
      !Array.isArray(cur) ||
      cur.length < 4 ||
      !cur.every(n => typeof n === 'number' && Number.isFinite(n))
    ) {
      return { valid: false, reason: `Corrupted frame at index ${i}` };
    }
    if (i > 0) {
      const prev = r.frames[i - 1];
      const dt = cur[0] - prev[0];
      if (dt < MIN_DT_SEC || dt > MAX_DT_SEC) {
        return { valid: false, reason: `Implausible delta-time (${dt.toFixed(3)}s) at frame ${i}` };
      }
      const dx = cur[1] - prev[1];
      const dz = cur[2] - prev[2];
      const speed = Math.hypot(dx, dz) / dt;
      if (speed > peakVelocity) peakVelocity = speed;
      if (speed > MAX_PLAUSIBLE_SPEED_MPS) {
        return {
          valid: false,
          reason: `Velocity teleport detected (${speed.toFixed(1)} m/s > ${MAX_PLAUSIBLE_SPEED_MPS} m/s)`,
        };
      }
    }
  }

  const expectedChain = computeReplayChainHash(r.frames);
  if (r.chainHash !== expectedChain) {
    return { valid: false, reason: 'Rolling SHA-256 chain hash mismatch (tampered replay)' };
  }

  return {
    valid: true,
    peakVelocity: Math.round(peakVelocity * 10) / 10,
    frameCount: r.frames.length,
  };
}

export const MAX_GHOST_REPLAY_BYTES = 15_000;

export function computeReplayBytes(replay: unknown): number {
  try {
    const raw = JSON.stringify(replay ?? '');
    return typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(raw).byteLength
      : raw.length;
  } catch {
    return Infinity;
  }
}

export function verifyGhostReplayWithBudget(
  replay: unknown,
  maxBytes = MAX_GHOST_REPLAY_BYTES
): ReplayVerificationResult & { bytes: number } {
  const bytes = computeReplayBytes(replay);
  if (bytes > maxBytes) {
    return { valid: false, bytes, reason: `Replay exceeds ${maxBytes}B cap (${bytes}B)` };
  }
  return { ...verifyGhostReplay(replay), bytes };
}

export function verifyScoreSubmission(
  submission: Partial<SignedScoreSubmission>
): { valid: boolean; reason?: string } {
  const score = Number(submission?.score);
  const xp = Number(submission?.xp || 0);
  const durationSec = Math.max(0.1, Number(submission?.durationSec || 1));
  const maxPerTick = Math.max(100, Number(submission?.maxScorePerTick || 5000));

  if (!Number.isFinite(score) || score < 0 || score > 10_000_000) {
    return { valid: false, reason: 'Out-of-range score value' };
  }
  if (!Number.isFinite(xp) || xp < 0 || xp > 1_000_000) {
    return { valid: false, reason: 'Out-of-range XP value' };
  }
  const impliedRatePerSec = score / durationSec;
  if (impliedRatePerSec > maxPerTick * 2) {
    return { valid: false, reason: 'Implausible score-per-second progression ceiling exceeded' };
  }
  const expectedSig = sha256Sync(
    `ENDLOCK_SCORE_V2|${Math.round(score)}|${Math.round(xp)}|${Math.round(durationSec * 10)}`
  );
  if (submission.chainHash && submission.chainHash !== expectedSig) {
    return { valid: false, reason: 'Score signature mismatch' };
  }
  return { valid: true };
}
