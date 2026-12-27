// /kernels/OpenWorld_City.js — Pre-Tuned AAA Open-World City Kernel (Riyadh / Gulf Edition)
export const OpenWorld_City = Object.freeze({
  id: 'OpenWorld_City',
  genre: 'open_world_city',
  physics: { substepHz: 240, gravityMps2: 9.81, suspensionStiffness: 38000, chassisRollGain: 4.2, hajwalahDriftGrip: 0.78, inputBufferMs: 60, hitStopMs: 42 },
  lighting: { ambientFill: 0.14, sunLux: 105000, sunKelvin: 5700, ev100: 15.4, contactAoDecal: true },
  camera: { mode: 'gta_speed_fov_chase', fovDeg: 78, lookAheadM: 8.5, slowMoReplayFactor: 0.3 },
  hud: { style: 'diegetic_minimap_wanted', diegeticIndicators: ['wanted_stars', 'brake_heat_glow', 'gps_road_ribbon'] },
  ai: { wantedTiers: 5, policeBoxIn: true, pedRvoFarHz: 15 },
});
export default OpenWorld_City;
