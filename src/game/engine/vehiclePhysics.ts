import type { VehicleGear } from '../types';

export type DriveVehicleType = 'bike' | 'kart' | 'taxi' | 'pickup' | 'bus' | 'moto' | 'helicopter' | 'boat';

export interface SlopeSample {
  /** Positive uphill, negative downhill (clamped to [-0.45, 0.45]). */
  grade: number;
  /** Visual pitch angle in radians for aligning the 3D vehicle chassis to the road slope. */
  pitchRad: number;
}

export interface VehicleKinematicsInput {
  vehicle: DriveVehicleType;
  walkSpeed: number;
  gas: boolean;
  brake: boolean;
  turbo: boolean;
  /** -1 (right) .. +1 (left) */
  steerInput: number;
  slopeGrade: number;
  raining: boolean;
  /** 0..100 vehicle health; below 20% limps at 58% top speed */
  health: number;
  /** Selected gear ('R' reverse, 1..4 forward speed caps; defaults to 3) */
  gear?: VehicleGear;
}

export interface VehicleKinematicsState {
  driveSpeed: number;
  driveHeading: number;
  vx: number;
  vz: number;
}

export interface CrashImpactResult {
  heavy: boolean;
  severity: number; // 0..1
  damage: number;
  cameraTrauma: number;
  reboundSpeed: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

const SPEED_MULT: Record<DriveVehicleType, number> = {
  helicopter: 5.6,
  moto: 4.5,
  boat: 4.4,
  taxi: 4.3,
  pickup: 3.9,
  kart: 3.6,
  bus: 3.2,
  bike: 2.4,
};

/** Higher = climbs steep Andean hills more effortlessly (4x4 pickup excels in Sierra!). */
const CLIMB_TORQUE: Record<DriveVehicleType, number> = {
  pickup: 0.42,
  moto: 0.55,
  taxi: 0.72,
  bus: 0.92,
  kart: 1.05,
  bike: 0.85,
  helicopter: 0,
  boat: 0,
};

/**
 * Samples terrain elevation ahead & behind along the vehicle's heading
 * to produce exact road grade and 3D chassis pitch angle.
 */
export function computeSlopeGrade(
  groundY: (x: number, z: number) => number,
  x: number,
  z: number,
  heading: number,
  sampleDist = 1.6,
): SlopeSample {
  const fx = Math.sin(heading) * sampleDist;
  const fz = Math.cos(heading) * sampleDist;
  const yAhead = groundY(x + fx, z + fz);
  const yBehind = groundY(x - fx, z - fz);
  const dy = yAhead - yBehind;
  const run = sampleDist * 2;
  const grade = clamp(dy / run, -0.45, 0.45);
  const pitchRad = clamp(-Math.atan2(dy, run), -0.42, 0.42);
  return { grade, pitchRad };
}

/**
 * Pure, deterministic vehicle kinematics step:
 * - Steering NEVER auto-accelerates; only Gas (or downhill gravity) accelerates.
 * - Real Andean slope gravity: downhill boosts speed naturally, uphill slows low-torque vehicles.
 * - Wet-road rain grip & controllable handbrake drift.
 * - Damaged engine limp-mode (< 20% health -> 58% max speed until repaired at TecniCar 593).
 */
export function stepVehicleKinematics(
  state: VehicleKinematicsState,
  input: VehicleKinematicsInput,
  dt: number,
): VehicleKinematicsState {
  const v = input.vehicle;
  const isCarLike = v === 'kart' || v === 'taxi' || v === 'pickup' || v === 'bus';
  const healthFactor = input.health < 20 && isCarLike ? 0.58 : 1.0;
  const gear = input.gear ?? 3;
  const top = input.walkSpeed * SPEED_MULT[v] * healthFactor;
  const gearCapMult =
    gear === 1 ? 0.3 : gear === 2 ? 0.55 : gear === 3 ? 0.8 : gear === 4 ? (input.turbo ? 1.2 : 1.0) : 0;
  const forwardTop = top * gearCapMult;
  const reverseTop = Math.min(9, top * 0.32);

  let target = 0;
  if (gear === 'R') {
    if (input.gas && !input.brake) {
      target = -reverseTop;
    } else if (input.brake) {
      target = 0;
    }
  } else if (input.gas && !input.brake) {
    target = forwardTop;
  } else if (input.brake && !input.gas) {
    target = state.driveSpeed > 0.8 ? 0 : -Math.min(7.5, top * 0.28);
  }

  // Real hill gravity effect (downhill accelerates, uphill resists based on vehicle torque)
  const torqueResistance = CLIMB_TORQUE[v];
  let slopeAccel = 0;
  if (torqueResistance > 0 && Math.abs(input.slopeGrade) > 0.015) {
    if (input.slopeGrade < 0) {
      // Downhill gravity boost (extra thrilling on wooden karts!)
      const gravityMult = v === 'kart' ? 18.5 : 12.0;
      slopeAccel = -input.slopeGrade * gravityMult;
    } else {
      // Uphill drag proportional to grade & vehicle torque rating
      slopeAccel = -input.slopeGrade * 13.5 * torqueResistance;
    }
  }

  let heading = state.driveHeading;
  const canSteer = !isCarLike || Math.abs(state.driveSpeed) > 0.12 || input.gas;
  if (Math.abs(input.steerInput) > 0.03 && canSteer) {
    const revSign = state.driveSpeed < -0.2 ? -1 : 1;
    const baseTurn = isCarLike ? (input.brake ? 3.45 : 2.75) : 3.55;
    const lowSpeedScale = isCarLike ? Math.min(1, Math.max(0.42, Math.abs(state.driveSpeed) / 3.2)) : 1;
    const turnRate = baseTurn * lowSpeedScale * (1 - 0.24 * Math.min(1, Math.abs(state.driveSpeed) / 40));
    heading += input.steerInput * turnRate * revSign * dt;
  }

  const engineBrake = gear !== 'R' && state.driveSpeed > forwardTop + 0.5;
  const rate = input.brake
    ? (isCarLike ? 3.6 : 4.2)
    : engineBrake
      ? 2.8
      : input.gas
        ? (isCarLike ? 1.65 : 2.4)
        : 0.48;
  let speed = state.driveSpeed + (target - state.driveSpeed) * (1 - Math.exp(-rate * dt));
  const upperCap = gear === 'R' ? top * 1.2 : Math.max(forwardTop * 1.18, state.driveSpeed);
  speed = clamp(speed + slopeAccel * dt, -Math.max(9.2, reverseTop), upperCap);

  // Rain reduces lateral tire grip so fast braking/cornering drifts smoothly
  const rainGripFactor = input.raining && isCarLike ? 0.68 : 1.0;
  const gripRate = (isCarLike ? (input.brake ? 2.1 : 6.2) : 12) * rainGripFactor;
  const grip = 1 - Math.exp(-gripRate * dt);
  const vx = state.vx + (Math.sin(heading) * speed - state.vx) * grip;
  const vz = state.vz + (Math.cos(heading) * speed - state.vz) * grip;

  return { driveSpeed: speed, driveHeading: heading, vx, vz };
}

/**
 * Evaluates a collision when movement is blocked by a building/obstacle.
 * Computes proportional bumper damage, camera impact trauma, and elastic rebound.
 */
export function computeCrashImpact(intendedSpeed: number, actualSpeed: number): CrashImpactResult {
  const lostSpeed = Math.max(0, intendedSpeed - actualSpeed);
  if (lostSpeed < 9.5) {
    return { heavy: false, severity: 0, damage: 0, cameraTrauma: 0, reboundSpeed: actualSpeed };
  }
  const severity = clamp((lostSpeed - 9.5) / 22, 0.15, 1);
  return {
    heavy: true,
    severity,
    damage: Math.round(severity * 24),
    cameraTrauma: clamp(0.25 + severity * 0.5, 0.25, 0.75),
    reboundSpeed: -Math.min(3.5, lostSpeed * 0.16),
  };
}
