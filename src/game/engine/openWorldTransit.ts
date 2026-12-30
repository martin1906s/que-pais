import * as THREE from 'three';
import { disposeOwnedObject, loadCachedGltf, markSharedAssets } from './assetCache';
import { angleDiff } from './mathUtils';
import { batchStaticMeshes } from './staticBatch';
import {
  METRO_NORTH_STRAIGHT,
  METRO_SOUTH_STRAIGHT,
  METRO_STATIONS,
  METRO_TUNNEL_DEPTH,
  getMetroStationYaw,
  isInsideMetroCutout,
  isInsideMetroFootprint,
  isNearMetroStation,
  isNearMetroSubterranean,
  sampleMetroHermite,
  sampleMetroRoute,
  type MetroStation,
} from './metroTextures';
import {
  buildMetroStationRig,
  buildSubterraneanTunnel,
  updateEscalatorSteps,
  type MetroStationRig,
} from './metroStationMesh';
import { buildMetroTrainRig, type MetroTrainRig } from './metroTrainMesh';

export {
  METRO_NORTH_STRAIGHT,
  METRO_SOUTH_STRAIGHT,
  METRO_STATIONS,
  METRO_TUNNEL_DEPTH,
  getMetroStationYaw,
  isInsideMetroCutout,
  isInsideMetroFootprint,
  isNearMetroStation,
  isNearMetroSubterranean,
  sampleMetroHermite,
  sampleMetroRoute,
  type MetroStation,
};

/** Wraps a GLB node so its baked transform is preserved while centering on XZ and placing min.y flush at 0. */
export function normalizeGlbToGround(obj: THREE.Object3D, targetLength: number): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(obj);
  wrapper.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrapper);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const s = targetLength / Math.max(size.x, size.z, 1);
  wrapper.scale.setScalar(s);
  wrapper.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  return wrapper;
}

const TRANSIT_GLB_URL = new URL('../../../assets/models/pack_transit_quito.glb', import.meta.url).href;
const METRO_DWELL_SEC = 10.0;
const METRO_MAX_SPEED = 28.0;
const METRO_NUDGE_SPEED = 42.0;

export interface TollBooth {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  arm: THREE.Group;
  lampMat: THREE.MeshBasicMaterial;
  state: 'closed' | 'open' | 'broken';
  timer: number;
}

export interface TransitPrompt {
  id: string;
  label: string;
  kind: 'metro' | 'metro_enter' | 'metro_exit' | 'trole' | 'toll' | 'parade';
}

const TROLE_ROUTE: [number, number][] = [
  [100, 260], [100, 60], [0, 36], [-90, 36], [-90, 6], [-90, -164], [-90, -204],
  [-90, -164], [-90, 6], [-90, 36], [0, 36], [100, 60], [100, 260],
];

export const TROLE_STOPS: ReadonlyArray<{ name: string; x: number; z: number }> = [
  { name: 'Parada Trole El Recreo', x: 110, z: 210 },
  { name: 'Parada Trole Santo Domingo', x: 110, z: 95 },
  { name: 'Parada Trole Centro', x: -100, z: 14 },
  { name: 'Parada Trole El Ejido', x: -100, z: -90 },
  { name: 'Parada Trole La Y · Labrador', x: -100, z: -188 },
];

const PARADE_ROUTE: [number, number][] = [
  [-60, 22], [55, 22], [55, -20], [-60, -20], [-60, 22],
];

const angleTo = angleDiff;
const smoothProfile = (t: number): number => {
  // Smooth S-curve acceleration/braking speed factor (0 at ends, 1 across middle cruise)
  if (t < 0.18) {
    const k = t / 0.18;
    return 0.12 + 0.88 * (k * k * (3 - 2 * k));
  }
  if (t > 0.82) {
    const k = (1 - t) / 0.18;
    return 0.12 + 0.88 * (k * k * (3 - 2 * k));
  }
  return 1.0;
};

/**
 * Cleanly modularized Ecuadorian public transit controller:
 * - Real-scale Metro de Quito Línea 1 (5 stations, animated escalators, Tarjeta Ciudad turnstiles,
 *   walk-in 6-car CAF train with smooth accel/braking, opposite-track passing train, live LED boards)
 * - Articulated Trolebús de Quito (corridor route & sidewalk stops)
 * - Panamericana Toll Booths & Banda de Pueblo Parade
 */
export class OpenWorldTransit {
  readonly group = new THREE.Group();

  private metroStationRigs: MetroStationRig[] = [];
  private metroTrainRig: MetroTrainRig;
  private passingTrainRig: MetroTrainRig;
  private metroSeg = 2;
  private metroDir: 1 | -1 = 1;
  private metroT = 0;
  private metroDwell = METRO_DWELL_SEC;
  private metroNudgeStationIdx: number | null = null;
  private passSeg = 4;
  private passDir: 1 | -1 = -1;
  private passT = 0;
  private escalatorPhase = 0;
  private validatedStations = new Set<string>();
  private turnstileOpenTimer = new Map<string, number>();

  public metroX = METRO_STATIONS[2].x;
  public metroY = METRO_TUNNEL_DEPTH;
  public metroZ = METRO_STATIONS[2].z;
  public metroYaw = 0;
  public metroSpeed = 0;
  public metroStationIdx = 2;
  public metroCurrentStationName = METRO_STATIONS[2].name;

  private troleFront: THREE.Group;
  private troleRear: THREE.Group;
  private troleSeg = 0;
  private troleT = 0;
  private troleDwell = 0;
  public troleX = 100;
  public troleY = 0;
  public troleZ = 260;
  public troleYaw = 0;
  private troleRearYaw = 0;

  readonly tolls: TollBooth[] = [];

  private paradeGroup: THREE.Group;
  private paradeMembers: THREE.Group[] = [];
  private paradeSeg = 0;
  private paradeT = 0;
  public paradeX = -60;
  public paradeY = 0;
  public paradeZ = 22;
  private paradeCooldown = 0;

  private groundY: (x: number, z: number) => number;

  constructor(groundY: (x: number, z: number) => number) {
    this.groundY = groundY;
    this.group.name = 'OpenWorldTransit';

    for (let i = 0; i < METRO_STATIONS.length; i++) {
      const st = METRO_STATIONS[i];
      const rig = buildMetroStationRig(st, i, groundY(st.x, st.z), getMetroStationYaw(i));
      batchStaticMeshes(rig.group);
      this.metroStationRigs.push(rig);
      this.group.add(rig.group);
    }
    const tunnel = buildSubterraneanTunnel(METRO_STATIONS, (i) => this.getStationTrackPos(i, -7.8));
    batchStaticMeshes(tunnel);
    this.group.add(tunnel);

    this.metroTrainRig = buildMetroTrainRig({ includeInterior: true });
    this.passingTrainRig = buildMetroTrainRig({ includeInterior: false });
    batchStaticMeshes(this.metroTrainRig.root);
    batchStaticMeshes(this.passingTrainRig.root);
    this.syncTrainToStation(this.metroStationIdx);
    this.group.add(this.metroTrainRig.root, this.passingTrainRig.root);

    const { front, rear } = this.buildArticulatedTrole();
    this.troleFront = front;
    this.troleRear = rear;
    this.group.add(front, rear);
    for (const stop of TROLE_STOPS) this.group.add(this.buildTroleStop(stop.x, stop.z));

    for (const [id, name, tx, tz, yaw] of [
      ['toll_sur', 'Peaje Panamericana Sur', 110, 380, 0],
      ['toll_costa', 'Peaje Vía a Guayaquil', -420, 740, -Math.PI / 2],
      ['toll_cuenca', 'Peaje Vía a Cuenca', -240, 1220, Math.PI / 2],
    ] as const) {
      this.buildTollBooth(id, name, tx, tz, yaw);
    }

    this.paradeGroup = this.buildParade();
    this.group.add(this.paradeGroup);

    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      void this.upgradeWithSplineModels();
    }
  }

  private async upgradeWithSplineModels(): Promise<void> {
    try {
      const gltf = await loadCachedGltf(TRANSIT_GLB_URL);
      markSharedAssets(gltf.scene);
      const troleSrc = gltf.scene.getObjectByName('TrolebusQuito_Articulado');
      if (!troleSrc) return;
      const clone = troleSrc.clone(true);
      clone.traverse((child) => {
        const m = child as THREE.Mesh;
        if (m.isMesh && m.material && (m.material as THREE.MeshStandardMaterial).transparent) {
          (m.material as THREE.MeshStandardMaterial).depthWrite = false;
        }
      });
      const wrapper = normalizeGlbToGround(clone, 14.5);
      const holder = new THREE.Group();
      holder.add(wrapper);
      holder.rotation.y = Math.PI / 2;
      this.troleFront.clear();
      this.troleRear.clear();
      this.troleFront.add(holder);
    } catch {
      // Fallback gracefully to procedural PBR trolebus
    }
  }

  /** Resets transient transit state on Free Roam Reiniciar without disposing GPU geometry. */
  resetSession(): void {
    this.metroSeg = 2;
    this.metroDir = 1;
    this.metroT = 0;
    this.metroDwell = METRO_DWELL_SEC;
    this.metroNudgeStationIdx = null;
    this.metroStationIdx = 2;
    this.metroSpeed = 0;
    this.metroCurrentStationName = METRO_STATIONS[2].name;
    this.validatedStations.clear();
    this.turnstileOpenTimer.clear();
    this.syncTrainToStation(2);
    this.metroTrainRig.setDoorsOpen(1);
    for (const toll of this.tolls) {
      toll.state = 'closed';
      toll.timer = 0;
      toll.arm.rotation.set(0, 0, 0);
      toll.lampMat.color.setHex(0xef4444);
    }
    this.paradeCooldown = 0;
  }

  private getStationTrackPos(idx: number, trackLx: number): { x: number; y: number; z: number } {
    const st = METRO_STATIONS[idx];
    const yaw = getMetroStationYaw(idx);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const lz = -59.0;
    return {
      x: st.x + trackLx * c + lz * s,
      y: this.groundY(st.x, st.z) + METRO_TUNNEL_DEPTH,
      z: st.z - trackLx * s + lz * c,
    };
  }

  private syncTrainToStation(idx: number): void {
    const tr = this.getStationTrackPos(idx, -5.85);
    this.metroX = tr.x;
    this.metroY = tr.y;
    this.metroZ = tr.z;
    this.metroYaw = getMetroStationYaw(idx);
    this.metroTrainRig.root.position.set(this.metroX, this.metroY, this.metroZ);
    this.metroTrainRig.root.rotation.order = 'YXZ';
    this.metroTrainRig.root.rotation.y = this.metroYaw;
    this.metroTrainRig.root.rotation.x = 0;
  }

  boardMetroAt(stationId: string): MetroStation {
    const idx = Math.max(0, METRO_STATIONS.findIndex((s) => s.id === stationId));
    const isLast = idx >= METRO_STATIONS.length - 1;
    this.metroDir = isLast ? -1 : 1;
    this.metroSeg = idx;
    this.metroT = 0.02;
    this.metroDwell = 0.4;
    this.metroNudgeStationIdx = null;
    this.metroStationIdx = idx;
    this.metroCurrentStationName = METRO_STATIONS[idx].name;
    const tr = this.getStationTrackPos(idx, -5.85);
    const nextIdx = isLast ? idx - 1 : idx + 1;
    this.metroX = tr.x;
    this.metroY = tr.y;
    this.metroZ = tr.z;
    this.metroYaw = this.metroDir > 0 ? Math.PI : 0;
    this.metroTrainRig.root.position.set(this.metroX, this.metroY, this.metroZ);
    this.metroTrainRig.root.rotation.order = 'YXZ';
    this.metroTrainRig.root.rotation.y = this.metroYaw;
    this.metroTrainRig.root.rotation.x = 0;
    return METRO_STATIONS[nextIdx];
  }

  isMetroDoorsOpenAt(stationId: string): boolean {
    const idx = METRO_STATIONS.findIndex((s) => s.id === stationId);
    return idx >= 0 && this.metroStationIdx === idx && this.metroDwell > 0.5 && this.metroDwell < METRO_DWELL_SEC - 0.35;
  }

  isMetroStoppedAtStation(): MetroStation | null {
    return this.metroDwell > 0.35 ? (METRO_STATIONS[this.metroStationIdx] ?? null) : null;
  }

  nudgeTrainTowardStation(stationId: string): void {
    const idx = METRO_STATIONS.findIndex((s) => s.id === stationId);
    if (idx < 0) return;
    if (this.metroStationIdx === idx && this.metroDwell > 0.5) {
      this.metroNudgeStationIdx = null;
      return;
    }
    this.metroNudgeStationIdx = idx;
  }

  isSteppingIntoOpenMetroTrain(stationId: string, wx: number, wz: number): boolean {
    if (!this.isMetroDoorsOpenAt(stationId)) return false;
    const loc = this.toStationLocal(stationId, wx, wz);
    return loc !== null && loc.lx <= -4.15 && loc.lx >= -6.4 && loc.lz >= -81.0 && loc.lz <= -37.0;
  }

  /** Converts cabin-local (x, z) inside the riding train to world coordinates. */
  getMetroCabinWorldPos(localCarX: number, localCarZ: number): { x: number; y: number; z: number; yaw: number } {
    const c = Math.cos(this.metroYaw);
    const s = Math.sin(this.metroYaw);
    return {
      x: this.metroX + localCarX * c + localCarZ * s,
      y: this.metroY + 0.85,
      z: this.metroZ - localCarX * s + localCarZ * c,
      yaw: this.metroYaw,
    };
  }

  /** Returns the stopped station when a riding player walks out the open doorway onto the platform. */
  isSteppingOutOfOpenMetroTrain(localCarX: number): MetroStation | null {
    const stopped = this.isMetroStoppedAtStation();
    if (!stopped || !this.isMetroDoorsOpenAt(stopped.id)) return null;
    if (Math.abs(localCarX) < 0.72) return null;
    const worldPt = this.getMetroCabinWorldPos(localCarX, 0);
    const loc = this.toStationLocal(stopped.id, worldPt.x, worldPt.z);
    return loc !== null && loc.lx >= -5.1 ? stopped : null;
  }

  /** Triggers Tarjeta Ciudad turnstile barrier swing & validation once per entry. */
  checkTurnstilePass(stationId: string, wx: number, wz: number): boolean {
    const loc = this.toStationLocal(stationId, wx, wz);
    if (!loc || loc.lz > -31.0 || loc.lz < -36.5) return false;
    this.turnstileOpenTimer.set(stationId, 3.2);
    if (this.validatedStations.has(stationId)) return false;
    this.validatedStations.add(stationId);
    return true;
  }

  getMetroEscalatorAssist(stationId: string, wx: number, wz: number): { vx: number; vz: number } | null {
    const loc = this.toStationLocal(stationId, wx, wz);
    if (!loc || loc.lz < -27.0 || loc.lz > -0.8) return null;
    const yaw = getMetroStationYaw(loc.idx);
    if (loc.lx >= 1.8 && loc.lx <= 4.2) return { vx: -Math.sin(yaw) * 1.45, vz: -Math.cos(yaw) * 1.45 };
    if (loc.lx >= -4.2 && loc.lx <= -1.8) return { vx: Math.sin(yaw) * 1.45, vz: Math.cos(yaw) * 1.45 };
    return null;
  }

  nearestMetroStation(): MetroStation {
    let best = METRO_STATIONS[0];
    let bestD = Infinity;
    for (const st of METRO_STATIONS) {
      const d = Math.hypot(this.metroX - st.x, this.metroZ - st.z);
      if (d < bestD) {
        bestD = d;
        best = st;
      }
    }
    return best;
  }

  nextMetroStation(currentId: string): MetroStation {
    const idx = METRO_STATIONS.findIndex((s) => s.id === currentId);
    const next = METRO_STATIONS[(Math.max(0, idx) + 1) % METRO_STATIONS.length];
    this.metroStationIdx = METRO_STATIONS.indexOf(next);
    return next;
  }

  private toStationLocal(stationId: string, wx: number, wz: number): { lx: number; lz: number; st: MetroStation; idx: number } | null {
    const idx = METRO_STATIONS.findIndex((s) => s.id === stationId);
    if (idx < 0) return null;
    const st = METRO_STATIONS[idx];
    const yaw = getMetroStationYaw(idx);
    const dx = wx - st.x;
    const dz = wz - st.z;
    const c = Math.cos(-yaw);
    const s = Math.sin(-yaw);
    return { lx: dx * c + dz * s, lz: -dx * s + dz * c, st, idx };
  }

  private fromStationLocal(stationId: string, lx: number, lz: number): { x: number; y: number; z: number; yaw: number; station: MetroStation } | null {
    const idx = METRO_STATIONS.findIndex((s) => s.id === stationId);
    if (idx < 0) return null;
    const st = METRO_STATIONS[idx];
    const yaw = getMetroStationYaw(idx);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return {
      x: st.x + lx * c + lz * s,
      y: this.groundY(st.x, st.z) + METRO_TUNNEL_DEPTH + 0.85,
      z: st.z - lx * s + lz * c,
      yaw,
      station: st,
    };
  }

  enterMetroStation(stationId: string): { x: number; y: number; z: number; yaw: number; station: MetroStation } | null {
    const pt = this.fromStationLocal(stationId, 0, -35.0);
    return pt ? { ...pt, yaw: pt.yaw + Math.PI } : null;
  }

  exitMetroStationToStreet(stationId: string): { x: number; y: number; z: number; station: MetroStation } | null {
    this.validatedStations.delete(stationId);
    const pt = this.fromStationLocal(stationId, 0, 5.5);
    return pt ? { x: pt.x, y: this.groundY(pt.x, pt.z), z: pt.z, station: pt.station } : null;
  }

  metroPlatformStandAt(stationId: string, wx: number, wz: number): number | null {
    const loc = this.toStationLocal(stationId, wx, wz);
    if (!loc) return null;
    const baseY = this.groundY(loc.st.x, loc.st.z);
    if (loc.lz >= -27.0 && loc.lz <= 1.4) {
      if (Math.abs(loc.lx) > 4.15) return null;
      const frac = Math.max(0, Math.min(1, (-1.0 - loc.lz) / 26.0));
      return baseY + frac * (METRO_TUNNEL_DEPTH + 0.85);
    }
    if (loc.lz >= -90.5 && loc.lz < -27.0) {
      const minLx = this.isMetroDoorsOpenAt(stationId) ? -5.15 : -4.2;
      if (loc.lx < minLx || loc.lx > 5.75) return null;
      return baseY + METRO_TUNNEL_DEPTH + 0.85;
    }
    return null;
  }

  metroPlatformCeiling(stationId: string): number {
    const st = METRO_STATIONS.find((s) => s.id === stationId);
    return st ? this.groundY(st.x, st.z) + METRO_TUNNEL_DEPTH + 8.4 : 0;
  }

  clampMetroCamera(stationId: string, camX: number, camY: number, camZ: number): { x: number; y: number; z: number } {
    const loc = this.toStationLocal(stationId, camX, camZ);
    if (!loc) return { x: camX, y: camY, z: camZ };
    const baseY = this.groundY(loc.st.x, loc.st.z);
    const platY = baseY + METRO_TUNNEL_DEPTH + 0.85;
    if (loc.lz > -27.0) {
      const clx = Math.max(-4.1, Math.min(4.1, loc.lx));
      const clz = Math.max(-27.0, Math.min(1.5, loc.lz));
      const rampY = baseY + Math.max(0, Math.min(1, (-1.0 - clz) / 26.0)) * (METRO_TUNNEL_DEPTH + 0.85);
      const world = this.fromStationLocal(stationId, clx, clz);
      return world ? { x: world.x, y: Math.max(rampY + 0.75, Math.min(rampY + 4.1, camY)), z: world.z } : { x: camX, y: camY, z: camZ };
    }
    const world = this.fromStationLocal(stationId, Math.max(-4.2, Math.min(5.75, loc.lx)), Math.max(-89.5, Math.min(-27.0, loc.lz)));
    return world ? { x: world.x, y: Math.max(platY + 0.85, Math.min(platY + 7.6, camY)), z: world.z } : { x: camX, y: camY, z: camZ };
  }

  findSurfaceStairwell(wx: number, wz: number): MetroStation | null {
    for (const st of METRO_STATIONS) {
      const loc = this.toStationLocal(st.id, wx, wz);
      if (loc && Math.abs(loc.lx) <= 4.35 && loc.lz <= -0.2 && loc.lz >= -13.0) return st;
    }
    return null;
  }

  isAtUndergroundExit(stationId: string, wx: number, wz: number): boolean {
    const loc = this.toStationLocal(stationId, wx, wz);
    return loc !== null && loc.lz > 0.5;
  }

  findPrompt(px: number, pz: number, activeMetroStationId?: string | null): TransitPrompt | null {
    if (activeMetroStationId) {
      const loc = this.toStationLocal(activeMetroStationId, px, pz);
      if (loc && loc.lz > -26.0) return { id: loc.st.id, label: `Subir a la calle · ${loc.st.name}`, kind: 'metro_exit' };
      return null;
    }
    for (const st of METRO_STATIONS) {
      if (Math.hypot(px - st.x, pz - st.z) < 10.0) return { id: st.id, label: `Bajar al ${st.name} (Andén)`, kind: 'metro_enter' };
    }
    if (Math.hypot(px - this.troleX, pz - this.troleZ) < 6.0) return { id: 'trole', label: 'Subir al Trolebús Articulado', kind: 'trole' };
    for (const toll of this.tolls) {
      if (toll.state === 'closed' && Math.hypot(px - toll.x, pz - toll.z) < 9.5) return { id: toll.id, label: `Pagar ${toll.name} ($1)`, kind: 'toll' };
    }
    if (this.paradeCooldown <= 0 && Math.hypot(px - this.paradeX, pz - this.paradeZ) < 7.0) {
      return { id: 'parade', label: 'Unirse a la Banda de Pueblo (+$30)', kind: 'parade' };
    }
    return null;
  }

  payToll(tollId: string): boolean {
    const toll = this.tolls.find((t) => t.id === tollId && t.state === 'closed');
    if (!toll) return false;
    toll.state = 'open';
    toll.timer = 9;
    toll.lampMat.color.setHex(0x22c55e);
    return true;
  }

  claimParadeBonus(): boolean {
    if (this.paradeCooldown > 0) return false;
    this.paradeCooldown = 20;
    return true;
  }

  private buildArticulatedTrole(): { front: THREE.Group; rear: THREE.Group } {
    const bodyWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.35 });
    const troleGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35, metalness: 0.3 });
    const troleBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.78, metalness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.08, metalness: 0.85, transparent: true, opacity: 0.26 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.7 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const makeBody = (isFront: boolean): THREE.Group => {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 6.2), darkMat);
      floor.position.y = 0.55;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.22, 6.2), bodyWhite);
      roof.position.y = 2.85;
      const roofLight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 5.2), ledMat);
      roofLight.position.y = 2.7;
      g.add(floor, roof, roofLight);

      for (const sx of [-1.18, 1.18]) {
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 6.1), bodyWhite);
        lower.position.set(sx, 1.05, 0);
        const stripeG = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.24, 6.1), troleGreen);
        stripeG.position.set(sx, 1.12, 0);
        const stripeB = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 6.1), troleBlue);
        stripeB.position.set(sx, 0.85, 0);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 5.8), glassMat);
        glass.position.set(sx, 2.12, 0);
        g.add(lower, stripeG, stripeB, glass);
      }
      for (let z = -2.2; z <= 2.2; z += 1.4) {
        for (const sx of [-0.75, 0.75]) {
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), seatMat);
          seat.position.set(sx, 0.9, z);
          g.add(seat);
        }
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 6), railMat);
        bar.position.set(0, 1.72, z);
        g.add(bar);
      }
      for (const sx of [-1.15, 1.15]) {
        for (const wz of [-1.8, 1.8]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 10), darkMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(sx, 0.42, wz);
          g.add(wheel);
        }
      }
      if (isFront) {
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.25, 0.1), glassMat);
        windshield.position.set(0, 2.1, 3.12);
        const destLed = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 0.12), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
        destLed.position.set(0, 2.72, 3.12);
        const bellows = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.15, 1.15), darkMat);
        bellows.position.set(0, 1.72, -3.55);
        g.add(windshield, destLed, bellows);
      } else {
        for (const sx of [-0.45, 0.45]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.6, 6), darkMat);
          pole.position.set(sx, 3.85, -1.2);
          pole.rotation.x = -0.75;
          g.add(pole);
        }
      }
      return g;
    };
    return { front: makeBody(true), rear: makeBody(false) };
  }

  private buildTroleStop(x: number, z: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, this.groundY(x, z), z);
    const plat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 }));
    plat.position.y = 0.28;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.18, 10.4), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.4 }));
    roof.position.y = 3.1;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 9.6), new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.32, roughness: 0.1 }));
    glass.position.set(1.5, 1.7, 0);
    g.add(plat, roof, glass);
    return g;
  }

  private buildTollBooth(id: string, name: string, x: number, z: number, yaw: number): void {
    const g = new THREE.Group();
    g.position.set(x, this.groundY(x, z), z);
    g.rotation.y = yaw;
    const concrete = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35, metalness: 0.4 });
    const booth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 3.2), concrete);
    booth.position.set(-4.6, 1.4, 0);
    const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.8, 0.7), concrete);
    pillarR.position.set(4.6, 2.4, 0);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.75, 4.4), canopyMat);
    canopy.position.set(0, 4.9, 0);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lampMat);
    lamp.position.set(0, 4.35, 2.2);
    const arm = new THREE.Group();
    arm.position.set(-3.4, 1.15, 0);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 0.16), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
    bar.position.x = 3.4;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    stripe.position.x = 3.4;
    arm.add(bar, stripe);
    g.add(booth, pillarR, canopy, lamp, arm);
    this.group.add(g);
    this.tolls.push({ id, name, x, z, yaw, arm, lampMat, state: 'closed', timer: 0 });
  }

  private buildParade(): THREE.Group {
    const g = new THREE.Group();
    const outfits = [0xdc2626, 0xfacc15, 0x1d4ed8, 0x10b981, 0xf97316, 0x7e22ce];
    const brass = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc98b63, roughness: 0.75 });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Group();
      m.position.set(i % 2 === 0 ? -1.1 : 1.1, 0, -Math.floor(i / 2) * 2.1);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.15, 8), new THREE.MeshStandardMaterial({ color: outfits[i], roughness: 0.7 }));
      body.position.y = 0.75;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), skin);
      head.position.y = 1.52;
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0x1c1917 }));
      hat.position.y = 1.75;
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), brass);
      horn.rotation.x = Math.PI / 2;
      horn.position.set(0.24, 1.25, 0.38);
      m.add(body, head, hat, horn);
      this.paradeMembers.push(m);
      g.add(m);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.08), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    banner.position.set(0, 2.2, 1.4);
    g.add(banner);
    return g;
  }

  private updateMetroSystems(dt: number, elapsed: number): void {
    // Main rideable CAF train with smooth S-curve acceleration/braking & realistic 10s dwell
    let metroPitch = 0;
    let nextTargetIdx = Math.max(0, Math.min(METRO_STATIONS.length - 1, this.metroSeg + this.metroDir));
    if (this.metroDwell > 0) {
      this.metroDwell -= dt;
      this.metroSpeed = 0;
      const doorRatio = Math.max(0, Math.min(1, Math.min(this.metroDwell / 1.2, (METRO_DWELL_SEC - this.metroDwell) / 1.0)));
      this.metroTrainRig.setDoorsOpen(doorRatio);
      this.syncTrainToStation(this.metroStationIdx);
      const curr = METRO_STATIONS[this.metroStationIdx];
      this.metroTrainRig.interiorBoard.update(
        curr.name.replace(/^Metro\s+/i, '').toUpperCase(),
        this.metroDwell < 2.0 ? 'CIERRE DE PUERTAS · ATENCIÓN' : 'PUERTAS ABIERTAS · ABORDAR',
        this.metroDwell < 2.0 ? '#f59e0b' : '#22c55e',
      );
      if (this.metroNudgeStationIdx !== null && this.metroNudgeStationIdx !== this.metroStationIdx) {
        this.metroDwell = 0;
        this.metroDir = this.metroNudgeStationIdx > this.metroStationIdx ? 1 : -1;
      }
    } else {
      this.metroTrainRig.setDoorsOpen(0);
      if (this.metroNudgeStationIdx !== null && this.metroNudgeStationIdx !== this.metroSeg) {
        const desiredDir: 1 | -1 = this.metroNudgeStationIdx > this.metroSeg ? 1 : -1;
        if (desiredDir !== this.metroDir && this.metroT < 0.15) this.metroDir = desiredDir;
      }
      if (this.metroSeg + this.metroDir < 0 || this.metroSeg + this.metroDir >= METRO_STATIONS.length) {
        this.metroDir = this.metroDir === 1 ? -1 : 1;
      }
      nextTargetIdx = Math.max(0, Math.min(METRO_STATIONS.length - 1, this.metroSeg + this.metroDir));
      const a = this.getStationTrackPos(this.metroSeg, -5.85);
      const b = this.getStationTrackPos(nextTargetIdx, -5.85);
      const routeLen = sampleMetroRoute(a, b, 0).totalLen || 1;
      const baseMax = this.metroNudgeStationIdx !== null ? METRO_NUDGE_SPEED : METRO_MAX_SPEED;
      this.metroSpeed = baseMax * smoothProfile(this.metroT);
      this.metroT += (this.metroSpeed * dt) / routeLen;
      if (this.metroT >= 1) {
        this.metroT = 0;
        this.metroSeg = nextTargetIdx;
        this.metroStationIdx = nextTargetIdx;
        this.metroCurrentStationName = METRO_STATIONS[nextTargetIdx].name;
        this.metroDwell = METRO_DWELL_SEC;
        this.metroSpeed = 0;
        if (this.metroNudgeStationIdx === nextTargetIdx) this.metroNudgeStationIdx = null;
        if (nextTargetIdx === 0) this.metroDir = 1;
        else if (nextTargetIdx === METRO_STATIONS.length - 1) this.metroDir = -1;
      }
      const sample = sampleMetroRoute(a, b, this.metroT);
      this.metroX = sample.x;
      this.metroZ = sample.z;
      this.metroY = sample.y;
      this.metroYaw = sample.yaw;
      metroPitch = sample.pitch;
      this.metroTrainRig.root.position.set(this.metroX, this.metroY, this.metroZ);
      this.metroTrainRig.root.rotation.order = 'YXZ';
      this.metroTrainRig.root.rotation.y = this.metroYaw;
      this.metroTrainRig.root.rotation.x = metroPitch;
      this.metroTrainRig.interiorBoard.update(
        `PRÓXIMA: ${METRO_STATIONS[nextTargetIdx].name.replace(/^Metro\s+/i, '').toUpperCase()}`,
        `${Math.round(this.metroSpeed * 3.6)} KM/H · LÍNEA 1`,
        '#38bdf8',
      );
    }

    // Opposite-track passing train (adds real living subway traffic!)
    if (this.passSeg + this.passDir < 0 || this.passSeg + this.passDir >= METRO_STATIONS.length) {
      this.passDir = this.passDir === 1 ? -1 : 1;
    }
    const pTarget = Math.max(0, Math.min(METRO_STATIONS.length - 1, this.passSeg + this.passDir));
    const pa = this.getStationTrackPos(this.passSeg, -9.75);
    const pb = this.getStationTrackPos(pTarget, -9.75);
    const pRouteLen = sampleMetroRoute(pa, pb, 0).totalLen || 1;
    this.passT += (24 * dt) / pRouteLen;
    if (this.passT >= 1) {
      this.passT = 0;
      this.passSeg = pTarget;
    }
    const pSample = sampleMetroRoute(pa, pb, this.passT);
    this.passingTrainRig.root.position.set(pSample.x, pSample.y, pSample.z);
    this.passingTrainRig.root.rotation.order = 'YXZ';
    this.passingTrainRig.root.rotation.y = pSample.yaw;
    this.passingTrainRig.root.rotation.x = pSample.pitch;

    // Animate station escalators, turnstile flaps, arrival boards, warning edge & waiting commuters
    this.escalatorPhase = (this.escalatorPhase + dt * 0.22) % 1;
    for (let i = 0; i < this.metroStationRigs.length; i++) {
      const rig = this.metroStationRigs[i];
      const st = METRO_STATIONS[i];
      updateEscalatorSteps(rig, this.escalatorPhase);

      const tOpen = Math.max(0, (this.turnstileOpenTimer.get(st.id) ?? 0) - dt);
      this.turnstileOpenTimer.set(st.id, tOpen);
      const flapAngle = tOpen > 0 ? Math.PI * 0.44 : 0;
      for (let f = 0; f < rig.turnstileFlaps.length; f++) {
        rig.turnstileFlaps[f].rotation.y += (flapAngle - rig.turnstileFlaps[f].rotation.y) * Math.min(1, dt * 10);
      }

      const isHere = this.metroStationIdx === i && this.metroDwell > 0.45;
      const isArriving = this.metroDwell <= 0 && nextTargetIdx === i;
      if (isHere) {
        const closing = this.metroDwell < 2.0;
        rig.warningEdgeMat.color.setHex(closing ? (Math.sin(elapsed * 12) > 0 ? 0xf59e0b : 0x78350f) : 0x22c55e);
        rig.arrivalBoard.update('TREN EN ANDÉN', closing ? 'PUERTAS CERRÁNDOSE' : 'PUERTAS ABIERTAS · ABORDAR', closing ? '#f59e0b' : '#22c55e');
      } else if (isArriving) {
        rig.warningEdgeMat.color.setHex(Math.sin(elapsed * 9) > 0 ? 0xfacc15 : 0xd97706);
        rig.arrivalBoard.update('TREN LLEGANDO...', `${st.name.replace(/^Metro\s+/i, '').toUpperCase()} · ALÉJESE DEL BORDE`, '#facc15');
      } else {
        rig.warningEdgeMat.color.setHex(0xfacc15);
        rig.arrivalBoard.update('PRÓXIMO TREN · LÍNEA 1', `${st.name.replace(/^Metro\s+/i, '').toUpperCase()} · EN RUTA`, '#38bdf8');
      }

      for (let c = 0; c < rig.commuters.length; c++) {
        rig.commuters[c].position.y = 0.85 + Math.abs(Math.sin(elapsed * 1.4 + c * 1.7)) * 0.02;
      }
    }
  }

  update(
    dt: number,
    elapsed: number,
    px: number,
    pz: number,
    playerSpeed: number,
    onTollSmash?: (tollName: string) => void,
    py?: number,
  ): void {
    if (dt <= 0) return;
    this.paradeCooldown = Math.max(0, this.paradeCooldown - dt);
    this.updateMetroSystems(dt, elapsed);

    if (this.troleDwell > 0) {
      this.troleDwell -= dt;
    } else {
      const [ax, az] = TROLE_ROUTE[this.troleSeg];
      const [bx, bz] = TROLE_ROUTE[(this.troleSeg + 1) % TROLE_ROUTE.length];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      this.troleT += (8.5 * dt) / len;
      if (this.troleT >= 1) {
        this.troleT = 0;
        this.troleSeg = (this.troleSeg + 1) % (TROLE_ROUTE.length - 1);
        this.troleDwell = 2.8;
      }
      this.troleX = ax + (bx - ax) * this.troleT;
      this.troleZ = az + (bz - az) * this.troleT;
      this.troleY = this.groundY(this.troleX, this.troleZ);
      this.troleYaw += angleTo(this.troleYaw, Math.atan2(bx - ax, bz - az)) * Math.min(1, dt * 6);
      this.troleRearYaw += angleTo(this.troleRearYaw, this.troleYaw) * Math.min(1, dt * 3.2);
    }
    this.troleFront.position.set(this.troleX, this.troleY, this.troleZ);
    this.troleFront.rotation.y = this.troleYaw;
    const rx = this.troleX - Math.sin(this.troleRearYaw) * 6.9;
    const rz = this.troleZ - Math.cos(this.troleRearYaw) * 6.9;
    this.troleRear.position.set(rx, this.groundY(rx, rz), rz);
    this.troleRear.rotation.y = this.troleRearYaw;

    for (const toll of this.tolls) {
      const onRoadLevel = py === undefined || Math.abs(py - this.groundY(toll.x, toll.z)) < 4.0;
      if (toll.state === 'closed' && onRoadLevel && playerSpeed > 10.5 && Math.hypot(px - toll.x, pz - toll.z) < 4.5) {
        toll.state = 'broken';
        toll.timer = 14;
        toll.lampMat.color.setHex(0xf97316);
        onTollSmash?.(toll.name);
      }
      if (toll.timer > 0) {
        toll.timer -= dt;
        if (toll.timer <= 0) {
          toll.state = 'closed';
          toll.lampMat.color.setHex(0xef4444);
          toll.arm.rotation.y = 0;
        }
      }
      const targetZ = toll.state === 'open' ? 1.35 : toll.state === 'broken' ? 1.85 : 0;
      toll.arm.rotation.z += (targetZ - toll.arm.rotation.z) * Math.min(1, dt * 8);
      if (toll.state === 'broken') toll.arm.rotation.y += dt * 4;
    }

    const [px0, pz0] = PARADE_ROUTE[this.paradeSeg];
    const [px1, pz1] = PARADE_ROUTE[(this.paradeSeg + 1) % PARADE_ROUTE.length];
    this.paradeT += (2.4 * dt) / (Math.hypot(px1 - px0, pz1 - pz0) || 1);
    if (this.paradeT >= 1) {
      this.paradeT = 0;
      this.paradeSeg = (this.paradeSeg + 1) % (PARADE_ROUTE.length - 1);
    }
    this.paradeX = px0 + (px1 - px0) * this.paradeT;
    this.paradeZ = pz0 + (pz1 - pz0) * this.paradeT;
    this.paradeY = this.groundY(this.paradeX, this.paradeZ);
    this.paradeGroup.position.set(this.paradeX, this.paradeY, this.paradeZ);
    this.paradeGroup.rotation.y = Math.atan2(px1 - px0, pz1 - pz0);
    for (let i = 0; i < this.paradeMembers.length; i++) {
      this.paradeMembers[i].position.y = Math.abs(Math.sin(elapsed * 7 + i * 0.8)) * 0.16;
    }
  }

  dispose(): void {
    disposeOwnedObject(this.group);
    this.group.removeFromParent();
  }
}
