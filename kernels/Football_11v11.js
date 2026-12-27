// /kernels/Football_11v11.js — Pre-Tuned AAA 11v11 Football Kernel
export const Football_11v11 = Object.freeze({
  id: 'Football_11v11',
  genre: 'football_11v11',
  physics: { substepHz: 240, gravityMps2: 9.81, ballMassKg: 0.43, ballRestitution: 0.72, magnusGain: 0.032, grassFriction: 0.68, inputBufferMs: 60, hitStopMs: 38 },
  lighting: { ambientFill: 0.14, sunLux: 2200, sunKelvin: 5600, ev100: 9.8, contactAoDecal: true },
  camera: { mode: 'ea_fc_tele_broadcast', fovDeg: 62, lookAheadM: 4.5, slowMoReplayFactor: 0.25 },
  hud: { style: 'broadcast_scoreboard', diegeticIndicators: ['stamina_ring', 'timed_finish_bar', 'passing_lane_chevron'] },
  ai: { formations: ['4-3-3', '4-2-3-1'], voronoiPressing: true, offBallRunBias: 0.85 },
});
export default Football_11v11;
