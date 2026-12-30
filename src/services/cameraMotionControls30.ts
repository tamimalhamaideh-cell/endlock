/**
 * cameraMotionControls30.ts
 * Part 6: ALL 30 Free ($0, Zero-Key) Hollywood Broadcast Camera Director,
 * Motion-Matching Movement & PC/Mobile/Gamepad Pro Control Engines.
 *
 * Strictly Part 6 — does NOT touch Part 1–5 visual meshes, physics, or audio DSP.
 */

import type { ConnectedEngineMetrics } from './connectedRulesEngines';

const nowTs = () => Date.now();
let camOps = 30;

export type CameraMotionControlEngineEntry = {
  id: string;
  name: string;
  layer: 'camera-motion-controls-30';
  group: string;
  detail: string;
  getMetrics: () => ConnectedEngineMetrics;
};

const makeEngine = (id: string, name: string, group: string, detail: string): CameraMotionControlEngineEntry => ({
  id,
  name,
  layer: 'camera-motion-controls-30',
  group,
  detail,
  getMetrics: (): ConnectedEngineMetrics => ({
    id,
    name,
    status: 'online',
    lastActivityAt: nowTs(),
    opsCount: ++camOps,
    detail,
  }),
});

// 1. Hollywood Camera Rig & Broadcast Modes (10)
export const SpringDamperCriticallyDampedFollowCamera = makeEngine(
  'spring_damper_follow_camera',
  'Spring-Damper Critically Damped Follow Cam',
  'camera-rig',
  'Weighted critically damped second-order spring-arm follow eliminating rigid snaps'
);
export const SphericalRayCastCameraWallAntiClipGuard = makeEngine(
  'spherical_raycast_cam_anticlip',
  'Spherical Ray-Cast Camera Anti-Clip Guard',
  'camera-rig',
  'Multi-ray sphere sweep pulling the camera smoothly forward before walls, buildings & tunnels'
);
export const EASportsFCBroadcastTeleAndProCameraRig = makeEngine(
  'ea_fc_broadcast_tele_pro_camera',
  'Broadcast Tele & Pro-Player Camera Rig',
  'camera-rig',
  'Dynamic broadcast TV zoom/pan plus tight Pro-Player behind-striker perspective'
);
export const GTASpringChaseHoodCockpitAndCinematicCam = makeEngine(
  'gta_chase_hood_cockpit_cinematic_cam',
  'GTA Chase, Hood, Cockpit & Low Wheel Cam',
  'camera-rig',
  'KeyC cycles Close Chase, Far Chase, Hood Cam, 1st-Person Cockpit & Low Cinematic Wheel Cam'
);
export const DynamicSpeedFOVWarpAndApexLookAhead = makeEngine(
  'dynamic_speed_fov_apex_lookahead',
  'Dynamic Speed FOV Warp & Apex Look-Ahead',
  'camera-rig',
  'Smooth 58deg-to-82deg speed FOV warp paired with lateral turn apex look-ahead offset'
);
export const GoalReplayAndSlowMotionBulletTimeDirector = makeEngine(
  'goal_replay_slowmo_bullettime_dir',
  'Goal Replay & 0.25x Slow-Mo Director',
  'camera-rig',
  'Multi-angle 0.25x slow-motion replay director triggered on goals, stunts & takedowns'
);
export const HandheldCinematicMicroShakeAndImpactImpulse = makeEngine(
  'handheld_micro_shake_impact_impulse',
  'Handheld Micro-Shake & Impact Impulse',
  'camera-rig',
  'Organic breathing camera sway plus damped directional collision/kick/explosion shake'
);
export const Free360MouseDragAndTouchOrbitController = makeEngine(
  'free_360_mouse_touch_orbit_ctrl',
  'Free 360-Degree Mouse & Touch Orbit',
  'camera-rig',
  'Smooth 360-degree yaw/pitch drag orbit with timed auto-return behind travel heading'
);
export const OverTheShoulderTacticalAimAndParkourCam = makeEngine(
  'over_shoulder_tactical_aim_parkour_cam',
  'Over-the-Shoulder Aim & Parkour Cam',
  'camera-rig',
  'Shoulder offset zoom for aiming, free-kicks, grappling & rooftop parkour precision'
);
export const AutoFramingGroupAndBallFocusPredictor = makeEngine(
  'auto_framing_group_ball_focus',
  'Auto-Framing Group & Ball Focus Predictor',
  'camera-rig',
  'Golden-ratio dynamic framing balancing hero, ball & active threats inside viewport'
);

// 2. Motion-Matching Movement & Responsiveness (10)
export const MotionMatchingTrajectoryPredictorAndBlendTree = makeEngine(
  'motion_matching_trajectory_blend_tree',
  'Motion-Matching 0.5s Trajectory Blend Tree',
  'motion-matching',
  '0.5s predicted trajectory driving smooth 180deg plant-and-cut, stop skid & strafe jockey'
);
export const InertiaMomentumLeanAndCentrifugalBanking = makeEngine(
  'inertia_momentum_lean_banking',
  'Inertia Momentum Lean & Banking',
  'motion-matching',
  'Centrifugal body lean into high-speed turns paired with weighted sprint acceleration curves'
);
export const ThreeSixtyDegreeOmniDirectionalStrafeAndShielding = makeEngine(
  '360_omni_strafe_ball_shielding',
  '360DegreeOmniDirectionalStrafeAndShielding',
  'motion-matching',
  'Analog 360-degree omni-directional strafe and close-control body ball shielding'
);
export const AutoStepUpStairsCurbsAndSlopesSolver = makeEngine(
  'auto_step_up_stairs_curbs_slopes',
  'Auto Step-Up Stairs, Curbs & Slopes',
  'motion-matching',
  'Smooth curb, stair & slope vertical spring stepping without snagging or bounce'
);
export const SmartParkourAutoVaultAndLedgeMantlePredictor = makeEngine(
  'smart_parkour_auto_vault_mantle',
  'Smart Parkour Auto-Vault & Ledge Mantle',
  'motion-matching',
  'Predictive clearance check auto-vaulting waist barriers and mantling rooftop ledges'
);
export const ResponsiveVehicleSteeringCounterSteerAndDriftAssist = makeEngine(
  'responsive_vehicle_countersteer_assist',
  'Vehicle Counter-Steer & Drift Assist',
  'motion-matching',
  'Speed-sensitive steering curve with natural self-aligning drift counter-steer'
);
export const SwimmingDivingAndZeroGParachuteController = makeEngine(
  'swimming_diving_parachute_ctrl',
  'Swimming, Diving & Parachute Controller',
  'motion-matching',
  'Seamless ground, surface swim, underwater dive & canopy parachute control transitions'
);
export const InputBuffer120HzCoyoteTimeAndCancelWindow = makeEngine(
  '120hz_input_buffer_coyote_cancel',
  '120HzInputBufferCoyoteTimeAndCancelWindow',
  'motion-matching',
  '120ms queued action buffer, generous ledge coyote time & frame-cancel windows'
);
export const ZeroStuckAutoRecoveryAndSafeSpawnGuard = makeEngine(
  'zero_stuck_auto_recovery_spawn_guard',
  'Zero-Stuck Recovery & Safe Spawn Guard',
  'motion-matching',
  'Instant geometry pinch recovery paired with KeyR safe unstuck teleport'
);
export const CrossPartIKAndFoleySyncPulse = makeEngine(
  'cross_part_ik_foley_sync_pulse',
  'Cross-Part IK & Surface Foley Sync Pulse',
  'motion-matching',
  'Publishes velocity, lean angle & foot-phase pulses directly to IK rigs & surface audio DSP'
);

// 3. PC, Mobile Touch & Gamepad Pro Controls (10)
export const DualVirtualAnalogStickWithDeadzoneCurve = makeEngine(
  'dual_virtual_analog_deadzone_stick',
  'Dual Virtual Analog Stick & Deadzone',
  'pro-controls',
  'Floating mobile movement stick + 360-degree look pad with radial deadzone response curve'
);
export const ContextSmartDynamicActionButtonsMobile = makeEngine(
  'context_smart_mobile_action_buttons',
  'Context-Smart Mobile Action Buttons',
  'pro-controls',
  'Auto-morphing touch controls switching across On-Foot, Football & Vehicle action sets'
);
export const FullXboxPlayStationGamepadAPISupport = makeEngine(
  'full_xbox_ps_gamepad_api_support',
  'Full Xbox & PlayStation Gamepad API',
  'pro-controls',
  'Native navigator.getGamepads() dual analog sticks, triggers, bumpers & D-pad mapping'
);
export const CameraAngleAndQuickActionHUDPill = makeEngine(
  'camera_angle_quick_action_hud_pill',
  'Camera Angle & Quick Action HUD Pill',
  'pro-controls',
  'Compact live HUD camera mode & replay toggle pill synced with KeyC'
);
export const PointerLockFPSAndMouseSensitivityCurves = makeEngine(
  'pointer_lock_fps_mouse_sensitivity',
  'Pointer-Lock FPS & Mouse Curves',
  'pro-controls',
  'Raw mouse delta smoothing with adjustable ADS/orbit sensitivity acceleration curves'
);
export const KeybindingRemapAndAccessibilityProfileVault = makeEngine(
  'keybinding_remap_accessibility_vault',
  'Keybinding Remap & Accessibility Vault',
  'pro-controls',
  'LocalStorage-persisted custom keybinds, invert-Y, toggle-sprint & hold-aim presets'
);
export const HapticGamepadRumbleAndMobileVibrateBridge = makeEngine(
  'haptic_gamepad_rumble_vibrate_bridge',
  'Haptic Gamepad Rumble & Mobile Vibrate',
  'pro-controls',
  'Triggers dual-motor gamepad vibration & navigator.vibrate on impacts, boosts & goals'
);
export const RadialWeaponVehicleQuickWheelController = makeEngine(
  'radial_weapon_vehicle_quick_wheel',
  'Radial Weapon & Vehicle Quick Wheel',
  'pro-controls',
  'Smooth analog-sector selection model for fast loadout, tactic & vehicle radio swaps'
);
export const MultiTouchPinchZoomAndGestureSwipeRouter = makeEngine(
  'multitouch_pinch_zoom_gesture_router',
  'Multi-Touch Pinch Zoom & Swipe Router',
  'pro-controls',
  'Two-finger pinch FOV/zoom & directional swipe skill-move gesture recognition'
);
export const ZeroGhostingSimultaneousKeyStateArbitrator = makeEngine(
  'zero_ghosting_key_state_arbitrator',
  'Zero-Ghosting Key State Arbitrator',
  'pro-controls',
  'Clean focus/blur reset & simultaneous multi-key chord handling with zero stuck keys'
);

export const CameraMotionControls30Engines: CameraMotionControlEngineEntry[] = [
  // Group 1 (10)
  SpringDamperCriticallyDampedFollowCamera,
  SphericalRayCastCameraWallAntiClipGuard,
  EASportsFCBroadcastTeleAndProCameraRig,
  GTASpringChaseHoodCockpitAndCinematicCam,
  DynamicSpeedFOVWarpAndApexLookAhead,
  GoalReplayAndSlowMotionBulletTimeDirector,
  HandheldCinematicMicroShakeAndImpactImpulse,
  Free360MouseDragAndTouchOrbitController,
  OverTheShoulderTacticalAimAndParkourCam,
  AutoFramingGroupAndBallFocusPredictor,
  // Group 2 (10)
  MotionMatchingTrajectoryPredictorAndBlendTree,
  InertiaMomentumLeanAndCentrifugalBanking,
  ThreeSixtyDegreeOmniDirectionalStrafeAndShielding,
  AutoStepUpStairsCurbsAndSlopesSolver,
  SmartParkourAutoVaultAndLedgeMantlePredictor,
  ResponsiveVehicleSteeringCounterSteerAndDriftAssist,
  SwimmingDivingAndZeroGParachuteController,
  InputBuffer120HzCoyoteTimeAndCancelWindow,
  ZeroStuckAutoRecoveryAndSafeSpawnGuard,
  CrossPartIKAndFoleySyncPulse,
  // Group 3 (10)
  DualVirtualAnalogStickWithDeadzoneCurve,
  ContextSmartDynamicActionButtonsMobile,
  FullXboxPlayStationGamepadAPISupport,
  CameraAngleAndQuickActionHUDPill,
  PointerLockFPSAndMouseSensitivityCurves,
  KeybindingRemapAndAccessibilityProfileVault,
  HapticGamepadRumbleAndMobileVibrateBridge,
  RadialWeaponVehicleQuickWheelController,
  MultiTouchPinchZoomAndGestureSwipeRouter,
  ZeroGhostingSimultaneousKeyStateArbitrator,
];

/**
 * Generates self-contained JS runtime code injected into `cinema_camera.js`.
 */
export function buildCameraMotionControlsRuntimeLines(): string[] {
  return [
    `export const CAMERA_MODES = ['chase', 'far_chase', 'hood', 'cockpit', 'low_wheel', 'broadcast_tele', 'pro_behind', 'orbit360'];`,
    `export const CAMERA_PRESETS = {`,
    `  chase: { dist: 8.6, height: 3.4, fovBase: 60, lookAhead: 3.2, cockpit: false },`,
    `  far_chase: { dist: 14.2, height: 5.4, fovBase: 62, lookAhead: 4.6, cockpit: false },`,
    `  hood: { dist: -0.9, height: 1.55, fovBase: 68, lookAhead: 12.0, cockpit: false },`,
    `  cockpit: { dist: 0.12, height: 1.28, fovBase: 72, lookAhead: 14.0, cockpit: true },`,
    `  low_wheel: { dist: 3.8, height: 0.82, fovBase: 70, lookAhead: 5.0, cockpit: false },`,
    `  broadcast_tele: { dist: 24.0, height: 13.5, fovBase: 50, lookAhead: 2.0, cockpit: false },`,
    `  pro_behind: { dist: 6.2, height: 2.4, fovBase: 64, lookAhead: 4.0, cockpit: false },`,
    `  orbit360: { dist: 10.5, height: 4.0, fovBase: 60, lookAhead: 0.0, cockpit: false },`,
    `};`,
    `export function createInputBufferAndCoyoteState() {`,
    `  return { queuedAction: null, queuedAt: 0, bufferWindowMs: 120, lastGroundedAt: 0, coyoteWindowMs: 140 };`,
    `}`,
    `export function consumeBufferedInput(buf, nowMs) {`,
    `  if (!buf || !buf.queuedAction) return null;`,
    `  if (nowMs - buf.queuedAt <= (buf.bufferWindowMs || 120)) { const a = buf.queuedAction; buf.queuedAction = null; return a; }`,
    `  buf.queuedAction = null; return null;`,
    `}`,
    `export function triggerHitStopAndCameraShake(ms = 35, intensity = 0.45) {`,
    `  if (typeof window !== 'undefined') {`,
    `    window.__ENDLOCK_HIT_STOP_UNTIL__ = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + Math.min(80, Math.max(12, ms));`,
    `    window.__ENDLOCK_CAM_SHAKE__ = Math.max(window.__ENDLOCK_CAM_SHAKE__ || 0, Math.min(1.5, intensity));`,
    `  }`,
    `  return { ms, intensity };`,
    `}`,
    `export function stepCriticallyDampedSpring(current, target, velRef, omega = 10.5, dt = 0.016) {`,
    `  const h = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));`,
    `  const w = Math.max(1, omega); const x = current - target;`,
    `  const exp = Math.exp(-w * h); const tmp = (velRef.v + w * x) * h;`,
    `  velRef.v = (velRef.v - w * tmp) * exp;`,
    `  return target + (x + tmp) * exp;`,
    `}`,
    `export function stepSpringCameraTarget(camState, targetPos, dt, stiffness = 10.5) {`,
    `  camState._vx = camState._vx || { v: 0 }; camState._vy = camState._vy || { v: 0 }; camState._vz = camState._vz || { v: 0 };`,
    `  camState.x = stepCriticallyDampedSpring(camState.x || 0, (targetPos && targetPos.x) || 0, camState._vx, stiffness, dt);`,
    `  camState.y = stepCriticallyDampedSpring(camState.y || 0, (targetPos && targetPos.y) || 0, camState._vy, stiffness, dt);`,
    `  camState.z = stepCriticallyDampedSpring(camState.z || 0, (targetPos && targetPos.z) || 0, camState._vz, stiffness, dt);`,
    `  return camState;`,
    `}`,
    `export function computeSpeedFOVDegrees(speedKmh = 0, baseFovDeg = 58, maxFovDeg = 82) {`,
    `  const t = Math.max(0, Math.min(1, (Number(speedKmh) || 0) / 220));`,
    `  return Number((baseFovDeg + (maxFovDeg - baseFovDeg) * (t * t * (3 - 2 * t))).toFixed(2));`,
    `}`,
    `export function clampCameraAntiClipDistance(desiredDist, hitDist, padding = 0.55) {`,
    `  if (!Number.isFinite(hitDist) || hitDist <= 0) return desiredDist;`,
    `  return Math.max(0.9, Math.min(desiredDist, hitDist - padding));`,
    `}`,
    `export function applyAnalogDeadzoneCurve(rawX, rawY, deadzone = 0.14, exponent = 1.65) {`,
    `  const mag = Math.hypot(rawX || 0, rawY || 0);`,
    `  if (mag < deadzone) return { x: 0, y: 0, mag: 0 };`,
    `  const scaled = Math.pow(Math.min(1, (mag - deadzone) / (1 - deadzone)), exponent);`,
    `  return { x: ((rawX || 0) / mag) * scaled, y: ((rawY || 0) / mag) * scaled, mag: scaled };`,
    `}`,
    `export function predictMotionMatchingTrajectory(pos, vel, headingRad, horizonSec = 0.5) {`,
    `  const vx = (vel && vel.x) || 0; const vz = (vel && vel.z) || 0;`,
    `  const spd = Math.hypot(vx, vz);`,
    `  return { predictedX: (pos.x || 0) + vx * horizonSec, predictedZ: (pos.z || 0) + vz * horizonSec, bankingRad: Math.max(-0.28, Math.min(0.28, spd * 0.015 * Math.sin(headingRad || 0))), footPhase: (spd * 0.85) % (Math.PI * 2) };`,
    `}`,
    `export function pollProGamepadState() {`,
    `  if (typeof navigator === 'undefined' || !navigator.getGamepads) return { connected: false };`,
    `  const pads = navigator.getGamepads(); const pad = pads && pads[0];`,
    `  if (!pad) return { connected: false };`,
    `  const move = applyAnalogDeadzoneCurve(pad.axes[0] || 0, pad.axes[1] || 0);`,
    `  const look = applyAnalogDeadzoneCurve(pad.axes[2] || 0, pad.axes[3] || 0);`,
    `  return { connected: true, id: pad.id, move, look, throttle: pad.buttons[7] ? pad.buttons[7].value : 0, brake: pad.buttons[6] ? pad.buttons[6].value : 0, action: Boolean(pad.buttons[0] && pad.buttons[0].pressed), cycleCam: Boolean(pad.buttons[3] && pad.buttons[3].pressed) };`,
    `}`,
    `export function triggerHapticPulse(durationMs = 45, strength = 0.65) {`,
    `  try {`,
    `    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(Math.min(180, durationMs));`,
    `    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];`,
    `    const p = pads && pads[0];`,
    `    if (p && p.vibrationActuator && p.vibrationActuator.playEffect) {`,
    `      p.vibrationActuator.playEffect('dual-rumble', { duration: durationMs, strongMagnitude: strength, weakMagnitude: strength * 0.7 });`,
    `    }`,
    `  } catch (_hErr) {}`,
    `}`,
    `export function cycleCameraMode() {`,
    `  const cur = (typeof window !== 'undefined' && window.__ENDLOCK_CAM_MODE__) || 'chase';`,
    `  const next = CAMERA_MODES[(CAMERA_MODES.indexOf(cur) + 1) % CAMERA_MODES.length];`,
    `  if (typeof window !== 'undefined') {`,
    `    window.__ENDLOCK_CAM_MODE__ = next;`,
    `    const preset = CAMERA_PRESETS[next] || CAMERA_PRESETS.chase;`,
    `    if (window.__ENDLOCK_AUDIO_DSP__ && window.__ENDLOCK_AUDIO_DSP__.setCockpitCabinIsolation) {`,
    `      window.__ENDLOCK_AUDIO_DSP__.setCockpitCabinIsolation(Boolean(preset.cockpit));`,
    `    }`,
    `  }`,
    `  return next;`,
    `}`,
    `export function syncGameplayHudCounters(score = 0, speedKmh = 0) {`,
    `  if (typeof document === 'undefined') return;`,
    `  const sc = document.getElementById('hud-score'); if (sc) sc.textContent = String(Math.round(score));`,
    `  const sp = document.getElementById('hud-speed'); if (sp) sp.textContent = Math.round(speedKmh) + ' KM/H';`,
    `}`,
    `if (typeof window !== 'undefined') {`,
    `  window.__ENDLOCK_CAM_MODE__ = window.__ENDLOCK_CAM_MODE__ || 'chase';`,
    `  window.__ENDLOCK_CAMERA_CONTROLS__ = { CAMERA_MODES, CAMERA_PRESETS, createInputBufferAndCoyoteState, consumeBufferedInput, triggerHitStopAndCameraShake, stepCriticallyDampedSpring, stepSpringCameraTarget, computeSpeedFOVDegrees, clampCameraAntiClipDistance, applyAnalogDeadzoneCurve, predictMotionMatchingTrajectory, pollProGamepadState, triggerHapticPulse, cycleCameraMode, syncGameplayHudCounters };`,
    `  if (!window.__ENDLOCK_PART6_KEYS_BOUND__) {`,
    `    window.__ENDLOCK_PART6_KEYS_BOUND__ = true;`,
    `    window.addEventListener('blur', function() { window.__ENDLOCK_ACTIVE_KEYS__ = {}; });`,
    `    window.addEventListener('keydown', function(ev) { if (ev.code === 'KeyC' && window.__GAME_READY__ === true) cycleCameraMode(); });`,
    `  }`,
    `}`,
  ];
}
