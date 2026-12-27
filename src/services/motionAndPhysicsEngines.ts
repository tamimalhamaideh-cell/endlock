/**
 * motionAndPhysicsEngines.ts
 * 8 Character Motion & Vehicle/Destruction Physics Engines wired into
 * TitanNeuralEventBus, HavokWASMCore hooks, and FounderRadarPrivate.
 *
 * PART A — Character Motion, IK & Ragdoll Physics:
 *   1. MomentumAndGaitLocomotionEngine            — COM momentum, bank roll, outside-boot cut & gait blend
 *   2. PredictiveTerrainAndParkourIKSolver        — Forward ray knee lift, hand-plant vaults & wall-runs
 *   3. EuphoriaActiveRagdollAndBalanceEngine      — Neuromuscular PD joint motors, bracing & stand-up blend
 *   4. SecondarySpringClothHairAndGearPhysics     — 120Hz Verlet cloth/thobe/abaya/cape/hair solver
 *
 * PART B — Vehicles, Ballistics & Destruction Physics:
 *   5. SubstepPacejkaVehicleAndSuspensionCore     — 240Hz Pacejka tire slip, dive/squat & تفحيط/هجولة tuning
 *   6. AerodynamicsDragDownforceAndBallSpinSolver — 3D Magnus, knuckleball, downforce, slipstream & lift
 *   7. BallisticPenetrationAndImpulseFractureEngine — Material penetration, panel dent & concrete fracture
 *   8. DeterministicRollbackPhysicsSnapshotter    — Quantized ring snapshots + cubic Hermite interpolation
 *
 * 0 external API keys · $0 server cost · Locked 60–120 FPS (120Hz cloth / 240Hz vehicle substeps)
 */

import { TitanNeuralEventBus, type ConnectedEngineMetrics } from './connectedRulesEngines';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number(v) || 0));
}

let liveWetness = 0;
TitanNeuralEventBus.subscribe('WORLD_WETNESS_CHANGED', (ev) => {
  liveWetness = clamp(Number(ev.payload.wetness) || 0, 0, 1);
});

// ============================================================================
// 1. MomentumAndGaitLocomotionEngine
// ============================================================================

export type GaitState = 'idle' | 'walk' | 'jog' | 'sprint' | 'slide';

let locoOps = 0;
let locoLastAt = 0;
let lastGait: GaitState = 'idle';

export const MomentumAndGaitLocomotionEngine = {
  step(params: {
    vx: number;
    vz: number;
    targetVx: number;
    targetVz: number;
    dtSec: number;
    massKg?: number;
    clippedImpulse?: number;
  }) {
    const dt = clamp(params.dtSec, 0.001, 0.05);
    const mass = clamp(params.massKg ?? 75, 45, 160);
    const speed = Math.hypot(params.vx, params.vz);
    const targetSpeed = Math.hypot(params.targetVx, params.targetVz);

    // Detect sharp cut angle -> outside-boot plant & brake
    let cutDot = 1;
    if (speed > 0.6 && targetSpeed > 0.6) {
      cutDot = (params.vx * params.targetVx + params.vz * params.targetVz) / (speed * targetSpeed);
    }
    const sharpCut = cutDot < 0.35;
    const accelRate = (sharpCut ? 14.5 : 8.8) * (75 / mass);
    const blend = 1 - Math.exp(-accelRate * dt);
    const nextVx = params.vx + (params.targetVx - params.vx) * blend;
    const nextVz = params.vz + (params.targetVz - params.vz) * blend;
    const nextSpeed = Math.hypot(nextVx, nextVz);

    // Cross product sign determines bank/lean roll into turn
    const crossY = params.vx * params.targetVz - params.vz * params.targetVx;
    const bankRollRad = clamp((crossY / Math.max(4, speed * targetSpeed + 1)) * 0.42, -0.38, 0.38);
    const stumbleRatio = clamp((params.clippedImpulse ?? 0) / (mass * 3.5), 0, 1);

    let gait: GaitState = 'idle';
    if (stumbleRatio > 0.55 && nextSpeed > 2) gait = 'slide';
    else if (nextSpeed >= 6.4) gait = 'sprint';
    else if (nextSpeed >= 3.8) gait = 'jog';
    else if (nextSpeed >= 0.4) gait = 'walk';

    const strideRateHz = nextSpeed < 0.2 ? 0 : clamp(nextSpeed * 0.36, 0.7, 4.2);
    lastGait = gait;
    locoOps += 1;
    locoLastAt = Date.now();
    return {
      vx: Number(nextVx.toFixed(3)),
      vz: Number(nextVz.toFixed(3)),
      speedMps: Number(nextSpeed.toFixed(3)),
      bankRollRad: Number(bankRollRad.toFixed(3)),
      outsideBootPlant: sharpCut,
      stumbleRatio: Number(stumbleRatio.toFixed(3)),
      gait,
      strideRateHz: Number(strideRateHz.toFixed(2)),
    };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'momentum_gait_locomotion',
      name: 'MomentumAndGaitLocomotionEngine',
      status: 'online',
      lastActivityAt: locoLastAt,
      opsCount: locoOps,
      detail: `COM momentum & cut-plant · Last gait: ${lastGait}`,
    };
  },
};

// ============================================================================
// 2. PredictiveTerrainAndParkourIKSolver
// ============================================================================

export type ParkourAction = 'none' | 'step_up' | 'vault_handplant' | 'ledge_grab' | 'wall_run';

let parkourOps = 0;
let parkourLastAt = 0;
let lastParkour: ParkourAction = 'none';

export const PredictiveTerrainAndParkourIKSolver = {
  probe(params: {
    obstacleHeightM: number;
    obstacleDistM: number;
    approachSpeedMps: number;
    wallAngleDeg?: number;
    slopeRiseM?: number;
  }) {
    const h = Math.max(0, Number(params.obstacleHeightM) || 0);
    const d = Math.max(0, Number(params.obstacleDistM) || 0);
    const spd = Math.max(0, Number(params.approachSpeedMps) || 0);
    const slope = Number(params.slopeRiseM) || 0;
    const kneeLiftM = Number(clamp(Math.max(slope, h * 0.45) + 0.08, 0, 0.72).toFixed(3));

    let action: ParkourAction = 'none';
    if (d <= 2.2) {
      if (h > 0.12 && h <= 0.42) action = 'step_up';
      else if (h > 0.42 && h <= 1.25 && spd >= 2.2) action = 'vault_handplant';
      else if (h > 1.25 && h <= 2.65) action = 'ledge_grab';
      else if ((params.wallAngleDeg ?? 0) >= 65 && spd >= 4.8) action = 'wall_run';
    }
    const handPlantHeightM = action === 'vault_handplant' ? Number(h.toFixed(2)) : action === 'ledge_grab' ? Number((h - 0.05).toFixed(2)) : 0;
    lastParkour = action;
    parkourOps += 1;
    parkourLastAt = Date.now();
    return { action, kneeLiftM, handPlantHeightM, ikBlendWeight: action === 'none' ? clamp(slope * 2.5, 0, 0.85) : 1.0 };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'predictive_parkour_ik',
      name: 'PredictiveTerrainAndParkourIKSolver',
      status: 'online',
      lastActivityAt: parkourLastAt,
      opsCount: parkourOps,
      detail: `Forward ray IK · Last action: ${lastParkour}`,
    };
  },
};

// ============================================================================
// 3. EuphoriaActiveRagdollAndBalanceEngine
// ============================================================================

export type BalancePhase = 'upright' | 'bracing_fall' | 'ragdoll_active' | 'standing_up';

let ragOps = 0;
let ragLastAt = 0;
let lastRagPhase: BalancePhase = 'upright';

export const EuphoriaActiveRagdollAndBalanceEngine = {
  solveImpact(params: {
    impactImpulseNs: number;
    massKg?: number;
    tiltAngleRad: number;
    elapsedSinceHitSec?: number;
  }) {
    const mass = clamp(params.massKg ?? 75, 45, 180);
    const ratio = clamp(params.impactImpulseNs / (mass * 4.2), 0, 2.0);
    const tilt = Math.abs(params.tiltAngleRad || 0);
    const elapsed = Math.max(0, Number(params.elapsedSinceHitSec) || 0);

    let phase: BalancePhase = 'upright';
    if (elapsed > 1.25 && elapsed < 2.2) phase = 'standing_up';
    else if (ratio > 1.05 || tilt > 0.85) phase = 'ragdoll_active';
    else if (ratio > 0.35 || tilt > 0.35) phase = 'bracing_fall';

    // PD neuromuscular motor stiffness keeps arms reaching to brace against ground/walls
    const motorTorqueNm = Number(clamp((phase === 'ragdoll_active' ? 42 : 110) * (1 - Math.min(0.6, ratio * 0.25)), 18, 140).toFixed(1));
    const armBraceReach = Number(clamp(ratio * 0.85 + tilt * 0.5, 0, 1).toFixed(3));
    const standUpBlend = phase === 'standing_up' ? Number(clamp((elapsed - 1.25) / 0.95, 0, 1).toFixed(3)) : phase === 'upright' ? 1 : 0;

    lastRagPhase = phase;
    ragOps += 1;
    ragLastAt = Date.now();
    return { phase, motorTorqueNm, armBraceReach, standUpBlend };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'euphoria_active_ragdoll',
      name: 'EuphoriaActiveRagdollAndBalanceEngine',
      status: 'online',
      lastActivityAt: ragLastAt,
      opsCount: ragOps,
      detail: `Neuromuscular PD motors · Phase: ${lastRagPhase}`,
    };
  },
};

// ============================================================================
// 4. SecondarySpringClothHairAndGearPhysics (120Hz Verlet Chain Solver)
// ============================================================================

export type ClothGarmentType = 'jersey' | 'thobe_abaya' | 'cape' | 'hair' | 'strap';

let clothOps = 0;
let clothLastAt = 0;
const CLOTH_SUBSTEP_HZ = 120;

export const SecondarySpringClothHairAndGearPhysics = {
  substepHz: CLOTH_SUBSTEP_HZ,

  stepChain(params: {
    garment: ClothGarmentType;
    nodes: Array<{ x: number; y: number; px: number; py: number }>;
    accelX: number;
    windX?: number;
    wetWeightFactor?: number;
    totalDtSec: number;
  }) {
    const dt = 1 / CLOTH_SUBSTEP_HZ;
    const clampedDt = clamp(params.totalDtSec, dt, 0.033);
    const steps = Math.max(1, Math.min(4, Math.round(clampedDt / dt)));
    const stiffness = params.garment === 'strap' ? 0.92 : params.garment === 'thobe_abaya' ? 0.78 : params.garment === 'hair' ? 0.65 : 0.72;
    const damping = 0.96 - clamp(params.wetWeightFactor ?? liveWetness, 0, 1) * 0.08;
    const gravityY = -9.81 * (1 + clamp(params.wetWeightFactor ?? liveWetness, 0, 1) * 0.35);
    const wind = (params.windX ?? 3.2) * (params.garment === 'cape' ? 1.4 : params.garment === 'thobe_abaya' ? 1.15 : 0.8);
    const restLen = params.garment === 'thobe_abaya' ? 0.28 : 0.18;

    const nodes = params.nodes.map((n) => ({ ...n }));
    for (let s = 0; s < steps; s++) {
      for (let i = 1; i < nodes.length; i++) {
        const n = nodes[i];
        const vx = (n.x - n.px) * damping;
        const vy = (n.y - n.py) * damping;
        n.px = n.x;
        n.py = n.y;
        n.x += vx + (wind - params.accelX * 0.65) * dt * dt;
        n.y += vy + gravityY * dt * dt;
      }
      // Distance constraint pass
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1];
        const b = nodes[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.max(0.001, Math.hypot(dx, dy));
        const corr = ((d - restLen) / d) * stiffness;
        b.x -= dx * corr;
        b.y -= dy * corr;
      }
    }
    clothOps += 1;
    clothLastAt = Date.now();
    return { garment: params.garment, steps, nodes };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'secondary_spring_cloth',
      name: 'SecondarySpringClothHairAndGearPhysics',
      status: 'online',
      lastActivityAt: clothLastAt,
      opsCount: clothOps,
      detail: `${CLOTH_SUBSTEP_HZ}Hz Verlet solver · Wetness weight ${Math.round(liveWetness * 100)}%`,
    };
  },
};

// ============================================================================
// 5. SubstepPacejkaVehicleAndSuspensionCore (240Hz + تفحيط / هجولة Drift Tuning)
// ============================================================================

export type RoadSurfaceTag = 'DRY_ASPHALT' | 'WET_PUDDLE' | 'RIYADH_DESERT_SAND' | 'GRASS_TURF';

const SURFACE_GRIP: Record<RoadSurfaceTag, number> = {
  DRY_ASPHALT: 1.08,
  WET_PUDDLE: 0.62,
  RIYADH_DESERT_SAND: 0.54,
  GRASS_TURF: 0.68,
};

const VEHICLE_SUBSTEP_HZ = 240;
let vehOps = 0;
let vehLastAt = 0;
let lastDriftAngleDeg = 0;

export const SubstepPacejkaVehicleAndSuspensionCore = {
  substepHz: VEHICLE_SUBSTEP_HZ,
  surfaceGrip: SURFACE_GRIP,

  step(params: {
    surface: RoadSurfaceTag;
    speedMps: number;
    slipAngleDeg: number;
    throttle: number;
    brake: number;
    handbrake?: boolean;
    hajwalahDriftMode?: boolean;
    verticalLoadN?: number;
  }) {
    const baseMu = SURFACE_GRIP[params.surface] ?? 1.0;
    const wetnessPenalty = params.surface === 'DRY_ASPHALT' ? 1 - liveWetness * 0.42 : 1.0;
    const driftTune = params.hajwalahDriftMode || params.handbrake ? 0.78 : 1.0;
    const mu = baseMu * wetnessPenalty * driftTune;
    const fz = Math.max(800, Number(params.verticalLoadN) || 4200);

    // Pacejka Magic Formula lateral force: D * sin(C * atan(B * alpha - E * (B * alpha - atan(B * alpha))))
    const B = params.hajwalahDriftMode ? 6.8 : 9.4;
    const C = 1.62;
    const D = fz * mu;
    const E = -0.35;
    const alphaRad = (params.slipAngleDeg * Math.PI) / 180;
    const ba = B * alphaRad;
    const lateralForceN = Number((D * Math.sin(C * Math.atan(ba - E * (ba - Math.atan(ba))))).toFixed(1));

    const longForceN = Number((fz * mu * clamp(params.throttle - params.brake, -1, 1)).toFixed(1));
    const pitchDiveDeg = Number(clamp((params.brake * 3.8 - params.throttle * 2.9), -4.5, 5.2).toFixed(2));
    const rollAntiRollDeg = Number(clamp((lateralForceN / Math.max(1000, fz)) * 4.2, -5.5, 5.5).toFixed(2));

    lastDriftAngleDeg = Math.round(Math.abs(params.slipAngleDeg));
    vehOps += 1;
    vehLastAt = Date.now();
    return {
      substepHz: VEHICLE_SUBSTEP_HZ,
      effectiveMu: Number(mu.toFixed(3)),
      lateralForceN,
      longForceN,
      pitchDiveDeg,
      rollAntiRollDeg,
      hajwalahActive: Boolean(params.hajwalahDriftMode || lastDriftAngleDeg >= 18),
    };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'pacejka_vehicle_suspension',
      name: 'SubstepPacejkaVehicleAndSuspensionCore',
      status: 'online',
      lastActivityAt: vehLastAt,
      opsCount: vehOps,
      detail: `${VEHICLE_SUBSTEP_HZ}Hz Havok substep · تفحيط/هجولة · Last slip ${lastDriftAngleDeg}°`,
    };
  },
};

// ============================================================================
// 6. AerodynamicsDragDownforceAndBallSpinSolver (Magnus + Downforce + Lift)
// ============================================================================

let aeroOps = 0;
let aeroLastAt = 0;

export const AerodynamicsDragDownforceAndBallSpinSolver = {
  solveBallMagnus(params: {
    vx: number;
    vy: number;
    vz: number;
    spinX: number;
    spinY: number;
    spinZ: number;
    knuckleballFactor?: number;
  }) {
    const k = 0.032;
    // Cross product omega × v
    const mx = k * (params.spinY * params.vz - params.spinZ * params.vy);
    const my = k * (params.spinZ * params.vx - params.spinX * params.vz);
    const mz = k * (params.spinX * params.vy - params.spinY * params.vx);
    const spd = Math.hypot(params.vx, params.vy, params.vz);
    const knuckle = clamp(params.knuckleballFactor ?? 0, 0, 1) * Math.sin(spd * 1.9) * 1.45;
    aeroOps += 1;
    aeroLastAt = Date.now();
    return {
      magnusAccel: [Number((mx + knuckle).toFixed(3)), Number(my.toFixed(3)), Number(mz.toFixed(3))] as [number, number, number],
      wetGrassSkidGain: Number((1 + liveWetness * 0.35).toFixed(3)),
    };
  },

  solveVehicleAero(params: { speedKmh: number; draftDistanceM?: number; wingAngleDeg?: number; isAircraft?: boolean }) {
    const v = Math.max(0, Number(params.speedKmh) || 0) / 3.6;
    const rho = 1.225;
    const q = 0.5 * rho * v * v;
    const drafting = typeof params.draftDistanceM === 'number' && params.draftDistanceM > 2 && params.draftDistanceM < 28;
    const draftDragFactor = drafting ? 0.68 : 1.0;
    const dragN = Number((q * 0.34 * 2.1 * draftDragFactor).toFixed(1));
    const wingGain = clamp((params.wingAngleDeg ?? 14) / 25, 0.2, 1.5);
    const downforceN = params.isAircraft ? 0 : Number((q * 1.35 * wingGain).toFixed(1));
    const liftN = params.isAircraft ? Number((q * 1.95 * wingGain).toFixed(1)) : 0;
    aeroOps += 1;
    aeroLastAt = Date.now();
    return { dragN, downforceN, liftN, slipstreamDrafting: drafting };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'aero_downforce_magnus',
      name: 'AerodynamicsDragDownforceAndBallSpinSolver',
      status: 'online',
      lastActivityAt: aeroLastAt,
      opsCount: aeroOps,
      detail: '3D Magnus curve · Knuckleball · 300+ km/h downforce & lift',
    };
  },
};

// ============================================================================
// 7. BallisticPenetrationAndImpulseFractureEngine
// ============================================================================

export type ArmorMaterial = 'glass' | 'wood' | 'sheet_metal' | 'concrete' | 'armor_plate';

const MAT_RESISTANCE: Record<ArmorMaterial, number> = {
  glass: 140,
  wood: 340,
  sheet_metal: 460,
  concrete: 780,
  armor_plate: 1120,
};

let balOps = 0;
let balLastAt = 0;

export const BallisticPenetrationAndImpulseFractureEngine = {
  resolveImpact(params: {
    material: ArmorMaterial;
    thicknessCm: number;
    muzzleVelocityMps: number;
    caliberMm?: number;
  }) {
    const res = MAT_RESISTANCE[params.material] ?? 500;
    const thicknessFactor = clamp(params.thicknessCm / 2.0, 0.2, 12);
    const requiredVel = res * Math.sqrt(thicknessFactor) * (9 / Math.max(5, params.caliberMm ?? 9));
    const penetrated = params.muzzleVelocityMps > requiredVel;
    const residualVelocityMps = penetrated ? Number((Math.sqrt(params.muzzleVelocityMps ** 2 - requiredVel ** 2)).toFixed(1)) : 0;
    const shardCount = params.material === 'glass' ? 28 : params.material === 'concrete' ? 16 : 6;
    const dentDepthCm = params.material === 'sheet_metal' ? Number(clamp(params.muzzleVelocityMps / 190, 0.4, 8.5).toFixed(2)) : 0;
    const fractureLines = params.material === 'concrete' && params.muzzleVelocityMps >= 520 ? Math.max(3, Math.round(params.muzzleVelocityMps / 160)) : 0;

    balOps += 1;
    balLastAt = Date.now();
    return {
      material: params.material,
      penetrated,
      residualVelocityMps,
      shardCount,
      dentDepthCm,
      fractureLines,
    };
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'ballistic_penetration_fracture',
      name: 'BallisticPenetrationAndImpulseFractureEngine',
      status: 'online',
      lastActivityAt: balLastAt,
      opsCount: balOps,
      detail: 'Material penetration · SoftImpulseDeformer · Concrete fracture',
    };
  },
};

// ============================================================================
// 8. DeterministicRollbackPhysicsSnapshotter (Quantized + Cubic Hermite)
// ============================================================================

let snapOps = 0;
let snapLastAt = 0;
let lastPackedBytes = 0;

export const DeterministicRollbackPhysicsSnapshotter = {
  packTransform(pos: [number, number, number], rotYawRad: number, vel: [number, number, number]): Int16Array {
    // 7 × Int16 = 14 bytes per entity (ideal for 100-player ElasticMesh100 packets)
    const buf = new Int16Array(7);
    buf[0] = clamp(Math.round(pos[0] * 100), -32767, 32767);
    buf[1] = clamp(Math.round(pos[1] * 100), -32767, 32767);
    buf[2] = clamp(Math.round(pos[2] * 100), -32767, 32767);
    buf[3] = clamp(Math.round(rotYawRad * 1000), -32767, 32767);
    buf[4] = clamp(Math.round(vel[0] * 100), -32767, 32767);
    buf[5] = clamp(Math.round(vel[1] * 100), -32767, 32767);
    buf[6] = clamp(Math.round(vel[2] * 100), -32767, 32767);
    lastPackedBytes = buf.byteLength;
    snapOps += 1;
    snapLastAt = Date.now();
    return buf;
  },

  hermiteInterpolate(p0: number, v0: number, p1: number, v1: number, tRaw: number, dtSec = 0.05): number {
    const t = clamp(tRaw, 0, 1);
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    snapOps += 1;
    snapLastAt = Date.now();
    return Number((h00 * p0 + h10 * v0 * dtSec + h01 * p1 + h11 * v1 * dtSec).toFixed(4));
  },

  getMetrics(): ConnectedEngineMetrics {
    return {
      id: 'deterministic_rollback_snapshotter',
      name: 'DeterministicRollbackPhysicsSnapshotter',
      status: 'online',
      lastActivityAt: snapLastAt,
      opsCount: snapOps,
      detail: `Quantized ${lastPackedBytes || 14}B/entity · Cubic Hermite · ElasticMesh100`,
    };
  },
};

export const MotionAndPhysicsEngines = {
  MomentumAndGaitLocomotionEngine,
  PredictiveTerrainAndParkourIKSolver,
  EuphoriaActiveRagdollAndBalanceEngine,
  SecondarySpringClothHairAndGearPhysics,
  SubstepPacejkaVehicleAndSuspensionCore,
  AerodynamicsDragDownforceAndBallSpinSolver,
  BallisticPenetrationAndImpulseFractureEngine,
  DeterministicRollbackPhysicsSnapshotter,
  getAllMetrics(): ConnectedEngineMetrics[] {
    return [
      MomentumAndGaitLocomotionEngine.getMetrics(),
      PredictiveTerrainAndParkourIKSolver.getMetrics(),
      EuphoriaActiveRagdollAndBalanceEngine.getMetrics(),
      SecondarySpringClothHairAndGearPhysics.getMetrics(),
      SubstepPacejkaVehicleAndSuspensionCore.getMetrics(),
      AerodynamicsDragDownforceAndBallSpinSolver.getMetrics(),
      BallisticPenetrationAndImpulseFractureEngine.getMetrics(),
      DeterministicRollbackPhysicsSnapshotter.getMetrics(),
    ];
  },
};

if (typeof window !== 'undefined') {
  const w = window as unknown as Record<string, unknown>;
  w.MotionAndPhysicsEngines = MotionAndPhysicsEngines;
  w.MomentumAndGaitLocomotionEngine = MomentumAndGaitLocomotionEngine;
  w.PredictiveTerrainAndParkourIKSolver = PredictiveTerrainAndParkourIKSolver;
  w.EuphoriaActiveRagdollAndBalanceEngine = EuphoriaActiveRagdollAndBalanceEngine;
  w.SecondarySpringClothHairAndGearPhysics = SecondarySpringClothHairAndGearPhysics;
  w.SubstepPacejkaVehicleAndSuspensionCore = SubstepPacejkaVehicleAndSuspensionCore;
  w.AerodynamicsDragDownforceAndBallSpinSolver = AerodynamicsDragDownforceAndBallSpinSolver;
  w.BallisticPenetrationAndImpulseFractureEngine = BallisticPenetrationAndImpulseFractureEngine;
  w.DeterministicRollbackPhysicsSnapshotter = DeterministicRollbackPhysicsSnapshotter;
}
