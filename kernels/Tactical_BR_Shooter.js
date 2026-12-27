// /kernels/Tactical_BR_Shooter.js — Pre-Tuned AAA 100P Tactical BR Shooter Kernel
export const Tactical_BR_Shooter = Object.freeze({
  id: 'Tactical_BR_Shooter',
  genre: 'battle_royale_shooter_100p',
  physics: { substepHz: 240, gravityMps2: 9.81, ballisticDrop: true, penetrationEnabled: true, inputBufferMs: 60, hitStopMs: 35 },
  lighting: { ambientFill: 0.14, sunLux: 42000, sunKelvin: 5400, ev100: 14.0, contactAoDecal: true },
  camera: { mode: 'tactical_ots_ads', fovDeg: 74, lookAheadM: 6.0, slowMoReplayFactor: 0.25 },
  hud: { style: 'tactical_compass_plates', diegeticIndicators: ['storm_ring', 'armor_plates', 'hit_marker_pip'] },
  ai: { maxPlayers: 100, goapFlanking: true, suppressionFire: true },
});
export default Tactical_BR_Shooter;
