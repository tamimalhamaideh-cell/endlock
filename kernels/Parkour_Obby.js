// /kernels/Parkour_Obby.js — Pre-Tuned AAA Parkour / Obby Kernel
export const Parkour_Obby = Object.freeze({
  id: 'Parkour_Obby',
  genre: 'parkour_obby',
  physics: { substepHz: 240, gravityMps2: 14.5, coyoteTimeMs: 140, wallRunTiltDeg: 22, inputBufferMs: 60, hitStopMs: 35 },
  lighting: { ambientFill: 0.14, sunLux: 52000, sunKelvin: 6000, ev100: 14.5, contactAoDecal: true },
  camera: { mode: 'momentum_first_third', fovDeg: 82, lookAheadM: 5.5, slowMoReplayFactor: 0.3 },
  hud: { style: 'clean_speedrun_ghost', diegeticIndicators: ['grapple_reticle', 'ledge_edge_rim', 'ghost_pacer'] },
  ai: { ghostLeaderboards: true, checkpointAutoHeal: true },
});
export default Parkour_Obby;
