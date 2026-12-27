// /kernels/Sim_Arcade_Racer.js — Pre-Tuned AAA Sim-Arcade Racer Kernel
export const Sim_Arcade_Racer = Object.freeze({
  id: 'Sim_Arcade_Racer',
  genre: 'sim_arcade_racer',
  physics: { substepHz: 240, gravityMps2: 9.81, pacejkaB: 9.4, pacejkaC: 1.62, wingDownforceCoeff: 1.35, inputBufferMs: 60, hitStopMs: 40 },
  lighting: { ambientFill: 0.14, sunLux: 8500, sunKelvin: 3200, ev100: 11.8, contactAoDecal: true },
  camera: { mode: 'dynamic_apex_chase', fovDeg: 80, lookAheadM: 12.0, slowMoReplayFactor: 0.25 },
  hud: { style: 'telemetry_tach_shift', diegeticIndicators: ['apex_line', 'drift_angle_arc', 'tire_temp_glow'] },
  ai: { draftingEnabled: true, brakeMarkerLearning: true, rubberBandFairness: 0.25 },
});
export default Sim_Arcade_Racer;
