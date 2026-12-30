import * as THREE from 'three';
import { clamp, damp } from './mathUtils';

export type VehicleSurface = 'asphalt' | 'cobble' | 'dirt' | 'water' | 'air';

export interface VehicleVisualInput {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  steerInput: number;
  throttleInput: number;
  braking: boolean;
  surface: VehicleSurface;
  raining: boolean;
  active: boolean;
}

export interface ChassisSuspensionState {
  pitchRad: number;
  rollRad: number;
  bounceY: number;
  wheelSpinRad: number;
  frontWheelSteerRad: number;
  brakeGlow: number;
}

const WHEEL_RADIUS = 0.34;
const MAX_FRONT_STEER_RAD = 0.52;
const MAX_PITCH_RAD = 0.11;
const MAX_ROLL_RAD = 0.14;

export function createInitialSuspensionState(): ChassisSuspensionState {
  return {
    pitchRad: 0,
    rollRad: 0,
    bounceY: 0,
    wheelSpinRad: 0,
    frontWheelSteerRad: 0,
    brakeGlow: 0.15,
  };
}

function stepChassisSuspensionInPlace(
  state: ChassisSuspensionState,
  input: VehicleVisualInput,
  dt: number,
): void {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
  if (safeDt <= 0) return;

  const speed = input.active ? input.speed : 0;
  const absSpeed = Math.abs(speed);
  const steer = input.active ? clamp(input.steerInput, -1, 1) : 0;
  const throttle = input.active ? clamp(input.throttleInput, 0, 1) : 0;
  const airborne = input.surface === 'air';

  // Wheel rotation accumulates proportionally to linear travel distance
  const wheelSpinRad = state.wheelSpinRad + (speed * safeDt) / WHEEL_RADIUS;

  // Pitch: nose-dive under braking, rear squat under throttle
  let targetPitch = 0;
  if (input.active && !airborne) {
    if (input.braking && absSpeed > 0.35) {
      const dirSign = speed >= 0 ? 1 : -1;
      const brakeStrength = clamp(absSpeed / 14, 0.25, 1);
      targetPitch = 0.085 * brakeStrength * dirSign;
    } else if (throttle > 0.05 && !input.braking) {
      // Stronger squat at launch and low-to-mid speeds
      const launchFactor = clamp(1.15 - absSpeed / 36, 0.45, 1.1);
      targetPitch = -0.055 * throttle * launchFactor;
    }
  }
  targetPitch = clamp(targetPitch, -MAX_PITCH_RAD, MAX_PITCH_RAD);

  // Body roll: leans outward on turns proportional to speed * steerInput
  let targetRoll = 0;
  if (input.active && !airborne && absSpeed > 0.4) {
    targetRoll = clamp((speed * steer) / 145, -MAX_ROLL_RAD, MAX_ROLL_RAD);
  }

  // Micro-vibration on cobblestone / dirt scaled by speed (purely driven by wheelSpinRad phase)
  let targetBounce = 0;
  if (input.active && !airborne && absSpeed > 0.5) {
    const speedScale = clamp(absSpeed / 18, 0, 1);
    if (input.surface === 'cobble') {
      const wave = Math.sin(wheelSpinRad * 3.7) * 0.65 + Math.sin(wheelSpinRad * 7.9) * 0.35;
      targetBounce = wave * 0.022 * speedScale;
    } else if (input.surface === 'dirt') {
      const wave = Math.sin(wheelSpinRad * 2.6) * 0.7 + Math.cos(wheelSpinRad * 6.1) * 0.3;
      targetBounce = wave * 0.032 * speedScale;
    } else if (input.surface === 'water') {
      targetBounce = Math.sin(wheelSpinRad * 1.5) * 0.015 * speedScale;
    }
  }

  // Smoothed front wheel steering angle
  const targetFrontSteer = steer * MAX_FRONT_STEER_RAD;

  // Brake tail-light glow (0.15 idle -> 1.0 when braking)
  const targetBrakeGlow = input.active && input.braking ? 1.0 : 0.15;

  state.pitchRad = damp(state.pitchRad, targetPitch, 10.5, safeDt);
  state.rollRad = damp(state.rollRad, targetRoll, 9.0, safeDt);
  state.bounceY = damp(state.bounceY, targetBounce, 22.0, safeDt);
  state.wheelSpinRad = wheelSpinRad;
  state.frontWheelSteerRad = damp(state.frontWheelSteerRad, targetFrontSteer, 14.0, safeDt);
  state.brakeGlow = clamp(damp(state.brakeGlow, targetBrakeGlow, 16.0, safeDt), 0.15, 1.0);
}

/**
 * Pure, deterministic chassis suspension & wheel visual kinematics step.
 * Follows vehiclePhysics.ts conventions:
 * - Forward vector is (+sin(heading), 0, +cos(heading))
 * - Positive pitchRad = nose-dive (braking); negative pitchRad = squat (acceleration)
 * - Positive steerInput = left turn; positive rollRad = lean outward (right) on left turn
 */
export function stepChassisSuspension(
  prev: ChassisSuspensionState,
  input: VehicleVisualInput,
  dt: number,
): ChassisSuspensionState {
  const next: ChassisSuspensionState = {
    pitchRad: prev.pitchRad,
    rollRad: prev.rollRad,
    bounceY: prev.bounceY,
    wheelSpinRad: prev.wheelSpinRad,
    frontWheelSteerRad: prev.frontWheelSteerRad,
    brakeGlow: prev.brakeGlow,
  };
  stepChassisSuspensionInPlace(next, input, dt);
  return next;
}

interface SkidSlot {
  x: number;
  y: number;
  z: number;
  heading: number;
  age: number;
  maxAge: number;
  widthScale: number;
  active: boolean;
}

interface ParticleSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

const SKID_POOL_SIZE = 40;
const PARTICLE_POOL_SIZE = 36;

const COLOR_EXHAUST = 0x90959c;
const COLOR_DIRT_DUST = 0x9c7b56;
const COLOR_RAIN_SPRAY = 0xdbeeff;

/**
 * Instanced, object-pooled visual FX manager for player/active vehicles:
 * - Skid marks InstancedMesh (40 flat translucent quads on asphalt/cobble, 1 draw call)
 * - Exhaust, dirt dust, and wet-road rain spray InstancedMesh (36 soft spheres, 1 draw call)
 * Zero runtime allocations of Three.js geometries, materials, meshes, or state objects.
 */
export class VehicleVisualFx {
  private readonly scene: THREE.Scene;
  private readonly root: THREE.Group;
  private readonly skidGeometry: THREE.PlaneGeometry;
  private readonly skidMaterial: THREE.MeshBasicMaterial;
  private readonly skidMesh: THREE.InstancedMesh;
  private readonly particleGeometry: THREE.SphereGeometry;
  private readonly particleMaterial: THREE.MeshBasicMaterial;
  private readonly particleMesh: THREE.InstancedMesh;

  private readonly skids: SkidSlot[] = [];
  private readonly particles: ParticleSlot[] = [];

  private readonly zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();

  private readonly state: ChassisSuspensionState = createInitialSuspensionState();
  private skidCursor = 0;
  private particleCursor = 0;
  private skidDistAccum = 0;
  private exhaustTimer = 0;
  private dustTimer = 0;
  private sprayTimer = 0;
  private spraySideToggle = 1;
  private particleColorDirty = false;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'VehicleVisualFx';
    this.scene.add(this.root);

    // 1. Pre-allocate skid mark InstancedMesh (40 pooled flat dark translucent quads -> 1 draw call)
    this.skidGeometry = new THREE.PlaneGeometry(0.28, 0.92);
    this.skidGeometry.rotateX(-Math.PI / 2);

    this.skidMaterial = new THREE.MeshBasicMaterial({
      color: 0x161618,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.skidMesh = new THREE.InstancedMesh(this.skidGeometry, this.skidMaterial, SKID_POOL_SIZE);
    this.skidMesh.frustumCulled = false;
    this.skidMesh.visible = false;

    for (let i = 0; i < SKID_POOL_SIZE; i++) {
      this.skidMesh.setMatrixAt(i, this.zeroMatrix);
      this.skids.push({
        x: 0,
        y: 0,
        z: 0,
        heading: 0,
        age: 0,
        maxAge: 6.0,
        widthScale: 1,
        active: false,
      });
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.root.add(this.skidMesh);

    // 2. Pre-allocate particle InstancedMesh (36 pooled soft spheres -> 1 draw call, per-instance color)
    this.particleGeometry = new THREE.SphereGeometry(0.16, 6, 5);
    this.particleMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });

    this.particleMesh = new THREE.InstancedMesh(this.particleGeometry, this.particleMaterial, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.visible = false;

    this.tmpColor.setHex(COLOR_EXHAUST);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particleMesh.setMatrixAt(i, this.zeroMatrix);
      this.particleMesh.setColorAt(i, this.tmpColor);
      this.particles.push({
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        age: 0,
        maxAge: 0.8,
        startScale: 0.5,
        endScale: 1.5,
        active: false,
      });
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.root.add(this.particleMesh);
  }

  public update(dt: number, input: VehicleVisualInput): ChassisSuspensionState {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    stepChassisSuspensionInPlace(this.state, input, safeDt);

    if (this.disposed || safeDt <= 0) {
      return this.state;
    }

    const fwdX = Math.sin(input.heading);
    const fwdZ = Math.cos(input.heading);
    // Right vector for heading where forward is (+sin, 0, +cos)
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const absSpeed = Math.abs(input.speed);

    let skidDirty = false;
    let particleDirty = false;

    // 1. Emit skid marks on asphalt/cobble during hard braking or high-speed cornering
    const onPaved = input.surface === 'asphalt' || input.surface === 'cobble';
    const hardBrake = input.braking && absSpeed > 6.5;
    const hardCorner = Math.abs(input.steerInput) > 0.55 && absSpeed > 13.5;

    if (input.active && onPaved && (hardBrake || hardCorner)) {
      this.skidDistAccum += absSpeed * safeDt;
      if (this.skidDistAccum >= 0.72) {
        this.skidDistAccum = 0;
        const rearX = input.x - fwdX * 1.15;
        const rearZ = input.z - fwdZ * 1.15;
        const trackHalf = 0.72;
        const widthScale = input.raining ? 0.7 : hardBrake ? 1.05 : 0.85;
        const y = input.y + 0.03;

        this.spawnSkid(rearX - rightX * trackHalf, y, rearZ - rightZ * trackHalf, input.heading, widthScale);
        this.spawnSkid(rearX + rightX * trackHalf, y, rearZ + rightZ * trackHalf, input.heading, widthScale);
        skidDirty = true;
      }
    } else {
      this.skidDistAccum = Math.min(this.skidDistAccum, 0.5);
    }

    // 2. Emit exhaust puffs, dirt dust kicks, and rain/water spray
    if (input.active) {
      // Exhaust puffs from rear tailpipe
      const exhaustInterval = input.throttleInput > 0.15 ? 0.14 : 0.38;
      this.exhaustTimer += safeDt;
      if (this.exhaustTimer >= exhaustInterval) {
        this.exhaustTimer = 0;
        const exX = input.x - fwdX * 1.75 - rightX * 0.44;
        const exY = input.y + 0.32;
        const exZ = input.z - fwdZ * 1.75 - rightZ * 0.44;
        const puffBoost = 0.6 + input.throttleInput * 1.1;
        this.spawnParticle(
          exX,
          exY,
          exZ,
          -fwdX * puffBoost + (Math.random() - 0.5) * 0.35,
          0.55 + Math.random() * 0.35,
          -fwdZ * puffBoost + (Math.random() - 0.5) * 0.35,
          0.15,
          COLOR_EXHAUST,
          0.42,
          1.45,
          0.72,
        );
        particleDirty = true;
      }

      // Brown dust kicks on dirt roads
      if (input.surface === 'dirt' && absSpeed > 2.2) {
        const dustInterval = clamp(0.16 - absSpeed * 0.005, 0.045, 0.14);
        this.dustTimer += safeDt;
        if (this.dustTimer >= dustInterval) {
          this.dustTimer = 0;
          const side = this.spraySideToggle;
          this.spraySideToggle = -this.spraySideToggle;
          const dustX = input.x - fwdX * 1.25 + rightX * 0.72 * side;
          const dustY = input.y + 0.18;
          const dustZ = input.z - fwdZ * 1.25 + rightZ * 0.72 * side;
          const kick = clamp(absSpeed * 0.14, 0.4, 2.2);
          this.spawnParticle(
            dustX,
            dustY,
            dustZ,
            -fwdX * kick + rightX * side * (0.4 + Math.random() * 0.5),
            0.85 + Math.random() * 0.7,
            -fwdZ * kick + rightZ * side * (0.4 + Math.random() * 0.5),
            -0.6,
            COLOR_DIRT_DUST,
            0.65,
            2.15,
            0.85,
          );
          particleDirty = true;
        }
      }

      // Bright misty water spray behind rear tires when raining & speed > 5 (or driving in water)
      const shouldSpray =
        (input.raining && absSpeed > 5 && input.surface !== 'air') ||
        (input.surface === 'water' && absSpeed > 2.5);
      if (shouldSpray) {
        const sprayInterval = clamp(0.11 - absSpeed * 0.003, 0.035, 0.095);
        this.sprayTimer += safeDt;
        if (this.sprayTimer >= sprayInterval) {
          this.sprayTimer = 0;
          const side = this.spraySideToggle;
          this.spraySideToggle = -this.spraySideToggle;
          const spX = input.x - fwdX * 1.28 + rightX * 0.72 * side;
          const spY = input.y + 0.22;
          const spZ = input.z - fwdZ * 1.28 + rightZ * 0.72 * side;
          const kick = clamp(absSpeed * 0.2, 0.8, 3.2);
          this.spawnParticle(
            spX,
            spY,
            spZ,
            -fwdX * kick + rightX * side * (0.55 + Math.random() * 0.55),
            1.15 + Math.random() * 0.85,
            -fwdZ * kick + rightZ * side * (0.55 + Math.random() * 0.55),
            -2.4,
            COLOR_RAIN_SPRAY,
            0.55,
            1.95,
            0.55,
          );
          particleDirty = true;
        }
      }
    }

    // 3. Advance pooled skid marks
    let activeSkids = 0;
    for (let i = 0; i < this.skids.length; i++) {
      const slot = this.skids[i];
      if (!slot.active) continue;
      slot.age += safeDt;
      if (slot.age >= slot.maxAge) {
        slot.active = false;
        this.skidMesh.setMatrixAt(i, this.zeroMatrix);
        skidDirty = true;
        continue;
      }
      activeSkids++;
      const lifeT = slot.age / slot.maxAge;
      // Hold strong for first 40% of life, then shrink smoothly to 0
      const fade = lifeT < 0.4 ? 1 : 1 - (lifeT - 0.4) / 0.6;
      this.tmpPos.set(slot.x, slot.y, slot.z);
      this.tmpEuler.set(0, slot.heading, 0);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(slot.widthScale * fade, 1, fade);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.skidMesh.setMatrixAt(i, this.tmpMatrix);
      skidDirty = true;
    }

    this.skidMesh.visible = activeSkids > 0;
    if (skidDirty) {
      this.skidMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Advance pooled particles
    let activeParticles = 0;
    this.tmpQuat.identity();
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.particleMesh.setMatrixAt(i, this.zeroMatrix);
        particleDirty = true;
        continue;
      }
      activeParticles++;
      const t = p.age / p.maxAge;
      p.vy += p.gravity * safeDt;
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.z += p.vz * safeDt;

      // Expand smoothly, then taper down to 0 over the final 35% of life
      const taper = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
      const scale = (p.startScale + (p.endScale - p.startScale) * t) * taper;
      this.tmpPos.set(p.x, p.y, p.z);
      this.tmpScale.setScalar(scale);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.particleMesh.setMatrixAt(i, this.tmpMatrix);
      particleDirty = true;
    }

    this.particleMesh.visible = activeParticles > 0;
    if (particleDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.particleColorDirty && this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
      this.particleColorDirty = false;
    }

    return this.state;
  }

  public getState(): ChassisSuspensionState {
    return { ...this.state };
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public reset(): void {
    for (let i = 0; i < this.skids.length; i++) this.skids[i].active = false;
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    this.skidMesh.visible = false;
    this.particleMesh.visible = false;
    this.state.pitchRad = 0;
    this.state.rollRad = 0;
    this.state.bounceY = 0;
    this.state.frontWheelSteerRad = 0;
    this.state.brakeGlow = 0.15;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (let i = 0; i < this.skids.length; i++) this.skids[i].active = false;
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;

    this.skidMesh.visible = false;
    this.particleMesh.visible = false;
    this.skidMesh.dispose();
    this.particleMesh.dispose();
    this.skidGeometry.dispose();
    this.skidMaterial.dispose();
    this.particleGeometry.dispose();
    this.particleMaterial.dispose();
    this.scene.remove(this.root);
  }

  private spawnSkid(x: number, y: number, z: number, heading: number, widthScale: number): void {
    const idx = this.skidCursor;
    const slot = this.skids[idx];
    this.skidCursor = (idx + 1) % this.skids.length;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = 6.0;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.heading = heading;
    slot.widthScale = widthScale;
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    maxAge: number,
  ): void {
    const idx = this.particleCursor;
    const p = this.particles[idx];
    this.particleCursor = (idx + 1) % this.particles.length;

    p.active = true;
    p.age = 0;
    p.maxAge = maxAge;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.gravity = gravity;
    p.startScale = startScale;
    p.endScale = endScale;

    this.tmpColor.setHex(colorHex);
    this.particleMesh.setColorAt(idx, this.tmpColor);
    this.particleColorDirty = true;
  }
}
