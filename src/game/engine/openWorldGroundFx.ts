import * as THREE from 'three';

const FOOTPRINT_POOL_SIZE = 32;
const FOOTPRINT_LIFE_SEC = 12;

const RIPPLE_POOL_SIZE = 24;
const RIPPLE_MIN_RADIUS = 0.15;
const RIPPLE_MAX_RADIUS = 1.9;
const RIPPLE_Y_OFFSET = 0.03;

const DROPLET_POOL_SIZE = 24;
const DROPLET_GRAVITY = 9.8;

const FOV_SPEED_THRESHOLD_MPS = 14;
const FOV_SPEED_FULL_RANGE_MPS = 28;
const FOV_MAX_SPEED_DELTA = 14;
const FOV_TURBO_EXTRA_DELTA = 4;

export type GroundSurface = 'sand' | 'dirt' | 'asphalt' | 'cobble' | 'water';

export interface GroundFxInput {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  grounded: boolean;
  inVehicle: boolean;
  surface: GroundSurface;
  waterY: number | null;
  raining: boolean;
}

interface FootprintSlot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  age: number;
  baseScale: number;
  active: boolean;
}

interface RippleSlot {
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  initialOpacity: number;
  active: boolean;
}

interface DropletSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  floorY: number;
  age: number;
  life: number;
  active: boolean;
}

/**
 * Smoothly expands camera FOV from `baseFov` up to `baseFov + 14` (plus `+4` when
 * `turbo` is active) as `speedMps` rises above 14 m/s, returning smoothly to `baseFov`
 * when slowing down.
 */
export function computeDynamicFov(
  currentFov: number,
  baseFov: number,
  speedMps: number,
  turbo: boolean,
  dt: number,
): number {
  const safeDt = dt > 0 ? (dt < 0.25 ? dt : 0.25) : 0;
  if (safeDt === 0) return currentFov;

  const speed = speedMps > 0 ? speedMps : 0;
  let speedBoost = 0;
  if (speed > FOV_SPEED_THRESHOLD_MPS) {
    const raw = (speed - FOV_SPEED_THRESHOLD_MPS) / FOV_SPEED_FULL_RANGE_MPS;
    const t = raw >= 1 ? 1 : raw;
    const smooth = t * t * (3 - 2 * t);
    speedBoost = FOV_MAX_SPEED_DELTA * smooth;
  }

  let turboBoost = 0;
  if (turbo && speed > 0) {
    const ramp = speed >= FOV_SPEED_THRESHOLD_MPS ? 1 : speed / FOV_SPEED_THRESHOLD_MPS;
    turboBoost = FOV_TURBO_EXTRA_DELTA * ramp;
  }

  const targetFov = baseFov + speedBoost + turboBoost;
  const responseRate = targetFov > currentFov ? 6.5 : 4.5;
  const alpha = 1 - Math.exp(-responseRate * safeDt);
  return currentFov + (targetFov - currentFov) * alpha;
}

export class OpenWorldGroundFx {
  readonly group: THREE.Group;

  private readonly footprintGeo: THREE.CircleGeometry;
  private readonly footprintMat: THREE.MeshBasicMaterial;
  private readonly footprintMesh: THREE.InstancedMesh;

  private readonly rippleGeo: THREE.RingGeometry;
  private readonly rippleMat: THREE.MeshBasicMaterial;
  private readonly rippleMesh: THREE.InstancedMesh;

  private readonly dropletGeo: THREE.SphereGeometry;
  private readonly dropletMat: THREE.MeshBasicMaterial;
  private readonly dropletMesh: THREE.InstancedMesh;

  private readonly footprints: FootprintSlot[] = [];
  private readonly ripples: RippleSlot[] = [];
  private readonly droplets: DropletSlot[] = [];

  private readonly zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();

  private footprintCursor = 0;
  private rippleCursor = 0;
  private dropletCursor = 0;

  private stepDistance = 0;
  private leftFoot = false;
  private wadeRippleTimer = 0;
  private rainRippleTimer = 0;
  private splashTimer = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'open-world-ground-fx';

    // 1. Flat oval footprint InstancedMesh (1 draw call for all 32 slots)
    this.footprintGeo = new THREE.CircleGeometry(0.14, 12);
    this.footprintGeo.scale(0.62, 1.0, 1.0);
    this.footprintGeo.rotateX(-Math.PI / 2);

    this.footprintMat = new THREE.MeshBasicMaterial({
      color: 0x3b2a1a,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    });

    this.footprintMesh = new THREE.InstancedMesh(this.footprintGeo, this.footprintMat, FOOTPRINT_POOL_SIZE);
    this.footprintMesh.frustumCulled = false;
    this.footprintMesh.renderOrder = 2;
    this.footprintMesh.visible = false;

    for (let i = 0; i < FOOTPRINT_POOL_SIZE; i++) {
      this.footprintMesh.setMatrixAt(i, this.zeroMatrix);
      this.footprints.push({
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        age: FOOTPRINT_LIFE_SEC,
        baseScale: 1,
        active: false,
      });
    }
    this.footprintMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.footprintMesh);

    // 2. Expanding water ripple InstancedMesh (1 draw call for all 24 slots, additive fade via instanceColor)
    this.rippleGeo = new THREE.RingGeometry(0.84, 1.0, 28);
    this.rippleGeo.rotateX(-Math.PI / 2);

    this.rippleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
    });

    this.rippleMesh = new THREE.InstancedMesh(this.rippleGeo, this.rippleMat, RIPPLE_POOL_SIZE);
    this.rippleMesh.frustumCulled = false;
    this.rippleMesh.renderOrder = 3;
    this.rippleMesh.visible = false;

    this.tmpColor.setRGB(0, 0, 0);
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      this.rippleMesh.setMatrixAt(i, this.zeroMatrix);
      this.rippleMesh.setColorAt(i, this.tmpColor);
      this.ripples.push({
        x: 0,
        y: 0,
        z: 0,
        age: 1,
        life: 1,
        initialOpacity: 0.5,
        active: false,
      });
    }
    this.rippleMesh.instanceMatrix.needsUpdate = true;
    if (this.rippleMesh.instanceColor) this.rippleMesh.instanceColor.needsUpdate = true;
    this.group.add(this.rippleMesh);

    // 3. Wet foot-splash droplets InstancedMesh (1 draw call for all 24 slots)
    this.dropletGeo = new THREE.SphereGeometry(0.032, 6, 5);
    this.dropletMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });

    this.dropletMesh = new THREE.InstancedMesh(this.dropletGeo, this.dropletMat, DROPLET_POOL_SIZE);
    this.dropletMesh.frustumCulled = false;
    this.dropletMesh.renderOrder = 4;
    this.dropletMesh.visible = false;

    for (let i = 0; i < DROPLET_POOL_SIZE; i++) {
      this.dropletMesh.setMatrixAt(i, this.zeroMatrix);
      this.droplets.push({
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        floorY: 0,
        age: 1,
        life: 0.4,
        active: false,
      });
    }
    this.dropletMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.dropletMesh);

    scene.add(this.group);
  }

  update(dt: number, input: GroundFxInput): void {
    if (this.disposed) return;
    const safeDt = dt > 0 ? (dt < 0.25 ? dt : 0.25) : 0;
    if (safeDt === 0) return;

    const fpEmitted = this.emitFootprints(safeDt, input);
    const rpEmitted = this.emitRipples(safeDt, input);
    const drEmitted = this.emitWetSplashes(safeDt, input);

    this.updateFootprints(safeDt, fpEmitted);
    this.updateRipples(safeDt, rpEmitted);
    this.updateDroplets(safeDt, drEmitted);
  }

  getActiveFootprintCount(): number {
    let count = 0;
    for (let i = 0; i < FOOTPRINT_POOL_SIZE; i++) {
      if (this.footprints[i].active) count++;
    }
    return count;
  }

  getActiveRippleCount(): number {
    let count = 0;
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      if (this.ripples[i].active) count++;
    }
    return count;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (let i = 0; i < FOOTPRINT_POOL_SIZE; i++) this.footprints[i].active = false;
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) this.ripples[i].active = false;
    for (let i = 0; i < DROPLET_POOL_SIZE; i++) this.droplets[i].active = false;

    this.footprintMesh.visible = false;
    this.rippleMesh.visible = false;
    this.dropletMesh.visible = false;

    this.footprintMesh.dispose();
    this.rippleMesh.dispose();
    this.dropletMesh.dispose();

    this.footprintGeo.dispose();
    this.footprintMat.dispose();
    this.rippleGeo.dispose();
    this.rippleMat.dispose();
    this.dropletGeo.dispose();
    this.dropletMat.dispose();

    this.group.removeFromParent();
  }

  private emitFootprints(dt: number, input: GroundFxInput): boolean {
    const canLeavePrint =
      !input.inVehicle &&
      input.grounded &&
      input.speed > 0.6 &&
      (input.surface === 'sand' || (input.surface === 'dirt' && input.raining));

    if (!canLeavePrint) {
      this.stepDistance = 0;
      return false;
    }

    const strideLength = input.speed > 4.5 ? 1.02 : 0.78;
    this.stepDistance += input.speed * dt;
    if (this.stepDistance < strideLength) return false;

    // Emit at most one footprint per update to avoid bursts on frame hiccups.
    this.stepDistance = this.stepDistance % strideLength;
    this.leftFoot = !this.leftFoot;

    const idx = this.footprintCursor;
    const slot = this.footprints[idx];
    this.footprintCursor = (idx + 1) % FOOTPRINT_POOL_SIZE;

    const lateralOffset = this.leftFoot ? -0.14 : 0.14;
    const cosH = Math.cos(input.heading);
    const sinH = Math.sin(input.heading);
    const fx = input.x + cosH * lateralOffset;
    const fz = input.z - sinH * lateralOffset;
    const toeOut = this.leftFoot ? 0.08 : -0.08;

    slot.active = true;
    slot.age = 0;
    slot.x = fx;
    slot.y = input.y + 0.015;
    slot.z = fz;
    slot.yaw = input.heading + toeOut;
    slot.baseScale = input.surface === 'sand' ? 1.0 : 0.9;
    return true;
  }

  private emitRipples(dt: number, input: GroundFxInput): boolean {
    const waterY = input.waterY;
    if (waterY === null) return false;

    let emitted = false;
    const rippleY = waterY + RIPPLE_Y_OFFSET;

    // Wading / swimming ripples around the player or vehicle in water.
    if (input.surface === 'water') {
      this.wadeRippleTimer += dt;
      const interval =
        input.speed > 0.4
          ? Math.max(0.14, 0.34 - input.speed * 0.024)
          : 0.95;

      if (this.wadeRippleTimer >= interval) {
        this.wadeRippleTimer = 0;
        const jitterX = (Math.random() - 0.5) * 0.28;
        const jitterZ = (Math.random() - 0.5) * 0.28;
        this.spawnRipple(input.x + jitterX, rippleY, input.z + jitterZ, 1.35, 0.58);
        emitted = true;
      }
    } else {
      this.wadeRippleTimer = 0;
    }

    // Occasional raindrop splash rings on the water surface.
    if (input.raining) {
      this.rainRippleTimer += dt;
      const rainInterval = input.surface === 'water' ? 0.18 : 0.36;
      if (this.rainRippleTimer >= rainInterval) {
        this.rainRippleTimer = 0;
        const angle = Math.random() * Math.PI * 2;
        const dist = 1.2 + Math.random() * 8.5;
        const rx = input.x + Math.cos(angle) * dist;
        const rz = input.z + Math.sin(angle) * dist;
        this.spawnRipple(rx, rippleY, rz, 1.1, 0.38);
        emitted = true;
      }
    } else {
      this.rainRippleTimer = 0;
    }

    return emitted;
  }

  private spawnRipple(
    x: number,
    y: number,
    z: number,
    life: number,
    initialOpacity: number,
  ): void {
    const idx = this.rippleCursor;
    const slot = this.ripples[idx];
    this.rippleCursor = (idx + 1) % RIPPLE_POOL_SIZE;

    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.initialOpacity = initialOpacity;
    slot.x = x;
    slot.y = y;
    slot.z = z;
  }

  private emitWetSplashes(dt: number, input: GroundFxInput): boolean {
    const isWetSprint =
      !input.inVehicle &&
      input.grounded &&
      input.raining &&
      input.speed >= 4.2 &&
      (input.surface === 'asphalt' || input.surface === 'cobble');

    if (!isWetSprint) {
      this.splashTimer = 0;
      return false;
    }

    this.splashTimer += dt;
    const interval = 0.085;
    if (this.splashTimer < interval) return false;
    this.splashTimer = 0;

    const sinH = Math.sin(input.heading);
    const cosH = Math.cos(input.heading);
    const kickBackSpeed = Math.min(2.6, 0.9 + input.speed * 0.18);

    // Kick up 2 tiny bright water droplets per burst.
    for (let k = 0; k < 2; k++) {
      const idx = this.dropletCursor;
      const slot = this.droplets[idx];
      this.dropletCursor = (idx + 1) % DROPLET_POOL_SIZE;

      const side = (k === 0 ? -1 : 1) * (0.1 + Math.random() * 0.12);
      const spread = (Math.random() - 0.5) * 1.1;

      slot.x = input.x + cosH * side;
      slot.y = input.y + 0.06;
      slot.z = input.z - sinH * side;
      slot.vx = -sinH * kickBackSpeed + cosH * spread;
      slot.vy = 1.45 + Math.random() * 1.15;
      slot.vz = -cosH * kickBackSpeed - sinH * spread;
      slot.floorY = input.y + 0.02;
      slot.age = 0;
      slot.life = 0.32 + Math.random() * 0.16;
      slot.active = true;
    }

    return true;
  }

  private updateFootprints(dt: number, emitted: boolean): void {
    let activeCount = 0;
    let dirty = emitted;

    for (let i = 0; i < FOOTPRINT_POOL_SIZE; i++) {
      const slot = this.footprints[i];
      if (!slot.active) continue;

      slot.age += dt;
      if (slot.age >= FOOTPRINT_LIFE_SEC) {
        slot.active = false;
        this.footprintMesh.setMatrixAt(i, this.zeroMatrix);
        dirty = true;
        continue;
      }

      activeCount++;
      const t = slot.age / FOOTPRINT_LIFE_SEC;
      // Hold full footprint size for first half of TTL, then shrink smoothly to 0
      const fadeScale = slot.baseScale * (t < 0.5 ? 1 : 1 - (t - 0.5) * 2);
      this.tmpPos.set(slot.x, slot.y, slot.z);
      this.tmpEuler.set(0, slot.yaw, 0);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(fadeScale, 1, fadeScale);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.footprintMesh.setMatrixAt(i, this.tmpMatrix);
      dirty = true;
    }

    this.footprintMesh.visible = activeCount > 0;
    if (dirty) {
      this.footprintMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateRipples(dt: number, emitted: boolean): void {
    const radiusSpan = RIPPLE_MAX_RADIUS - RIPPLE_MIN_RADIUS;
    let activeCount = 0;
    let dirty = emitted;
    this.tmpQuat.identity();

    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const slot = this.ripples[i];
      if (!slot.active) continue;

      slot.age += dt;
      if (slot.age >= slot.life) {
        slot.active = false;
        this.rippleMesh.setMatrixAt(i, this.zeroMatrix);
        this.tmpColor.setRGB(0, 0, 0);
        this.rippleMesh.setColorAt(i, this.tmpColor);
        dirty = true;
        continue;
      }

      activeCount++;
      const t = slot.age / slot.life;
      const eased = 1 - (1 - t) * (1 - t);
      const radius = RIPPLE_MIN_RADIUS + radiusSpan * eased;
      const intensity = slot.initialOpacity * (1 - t);

      this.tmpPos.set(slot.x, slot.y, slot.z);
      this.tmpScale.set(radius, 1, radius);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.rippleMesh.setMatrixAt(i, this.tmpMatrix);

      this.tmpColor.setRGB(intensity, intensity, intensity);
      this.rippleMesh.setColorAt(i, this.tmpColor);
      dirty = true;
    }

    this.rippleMesh.visible = activeCount > 0;
    if (dirty) {
      this.rippleMesh.instanceMatrix.needsUpdate = true;
      if (this.rippleMesh.instanceColor) this.rippleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateDroplets(dt: number, emitted: boolean): void {
    let activeCount = 0;
    let dirty = emitted;
    this.tmpQuat.identity();

    for (let i = 0; i < DROPLET_POOL_SIZE; i++) {
      const slot = this.droplets[i];
      if (!slot.active) continue;

      slot.age += dt;
      slot.vy -= DROPLET_GRAVITY * dt;
      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.z += slot.vz * dt;

      if (slot.age >= slot.life || slot.y < slot.floorY) {
        slot.active = false;
        this.dropletMesh.setMatrixAt(i, this.zeroMatrix);
        dirty = true;
        continue;
      }

      activeCount++;
      const t = slot.age / slot.life;
      const s = Math.max(0.01, 1 - t);
      this.tmpPos.set(slot.x, slot.y, slot.z);
      this.tmpScale.setScalar(s);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.dropletMesh.setMatrixAt(i, this.tmpMatrix);
      dirty = true;
    }

    this.dropletMesh.visible = activeCount > 0;
    if (dirty) {
      this.dropletMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
