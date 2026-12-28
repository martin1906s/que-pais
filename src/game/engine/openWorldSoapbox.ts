import * as THREE from 'three';

export interface SoapboxHud {
  active: boolean;
  position: number; // 1..4
  totalRacers: number;
  checkpointIdx: number;
  totalCheckpoints: number;
  elapsedSec: number;
  bestSec: number | null;
}

export interface SoapboxResult {
  position: number;
  elapsedSec: number;
  reward: number;
  isRecord: boolean;
}

// Downhill Fiestas de Quito route: El Panecillo -> Centro Histórico / Plaza Grande
export const SOAPBOX_START = { x: 0, z: 238 } as const;

export const SOAPBOX_CHECKPOINTS: ReadonlyArray<[number, number]> = [
  [0, 198],
  [-14, 154],
  [12, 108],
  [-8, 62],
  [0, 20],
];

interface RivalKart {
  root: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  cpIdx: number;
  speed: number;
  baseSpeed: number;
  lateralOffset: number;
  stunTimer: number;
  finished: boolean;
}

interface StreetObstacle {
  mesh: THREE.Object3D;
  kind: 'pothole' | 'boost';
  x: number;
  z: number;
  cooldown: number;
}

const SOAPBOX_RECORD_KEY = 'carondelet_soapbox_best_v1';

const loadBest = (): number | null => {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SOAPBOX_RECORD_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
};

const saveBest = (sec: number): boolean => {
  try {
    if (typeof localStorage === 'undefined') return false;
    const prev = loadBest();
    if (prev === null || sec < prev) {
      localStorage.setItem(SOAPBOX_RECORD_KEY, String(Math.round(sec * 100) / 100));
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

function buildWoodenKartMesh(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78, metalness: 0.05 });
  const paint = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.2 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
  const ironRim = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.8 });
  const helmMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.2 });

  const plank = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 1.95), wood);
  plank.position.set(0, 0.28, 0);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.72), paint);
  nose.position.set(0, 0.48, 0.62);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.52, 0.14), paint);
  seatBack.position.set(0, 0.62, -0.52);
  // Rival driver silhouette + yellow helmet
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.26), paint);
  torso.position.set(0, 0.68, -0.2);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), helmMat);
  helmet.position.set(0, 1.06, -0.18);

  g.add(plank, nose, seatBack, torso, helmet);

  for (const [wx, wz] of [
    [-0.54, 0.68],
    [0.54, 0.68],
    [-0.54, -0.68],
    [0.54, -0.68],
  ] as const) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.24, wz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 8), ironRim);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.24, wz);
    g.add(w, rim);
  }
  return g;
}

/**
 * "Bajada Extrema en Coches de Madera" (Fiestas de Quito downhill race):
 * - 3 AI rival wooden karts racing from El Panecillo down to Plaza Grande
 * - Street potholes (bump + slow) & golden Fiestas de Quito boost pads
 * - Side shove mechanic to knock rivals sideways with wood sparks
 * - Live position (1..4), checkpoint arch, personal best & cash prizes
 */
export class OpenWorldSoapbox {
  readonly group = new THREE.Group();
  private active = false;
  private checkpointIdx = 0;
  private elapsedSec = 0;
  private bestSec: number | null = loadBest();

  private startBanner: THREE.Group;
  private gateGroup: THREE.Group;
  private gateRing: THREE.Mesh;
  private rivals: RivalKart[] = [];
  private obstacles: StreetObstacle[] = [];
  private groundY: (x: number, z: number) => number;

  constructor(groundY: (x: number, z: number) => number) {
    this.groundY = groundY;
    this.group.name = 'OpenWorldSoapbox';

    // 1) Festive Fiestas de Quito start arch at El Panecillo
    this.startBanner = this.buildStartArch(SOAPBOX_START.x, SOAPBOX_START.z);
    this.group.add(this.startBanner);

    // 2) Active checkpoint gate (hidden until race starts)
    const { gate, ring } = this.buildCheckpointGate();
    this.gateGroup = gate;
    this.gateRing = ring;
    this.gateGroup.visible = false;
    this.group.add(this.gateGroup);

    // 3) Build 3 AI rival wooden karts (hidden until race starts)
    const rivalSpecs = [
      { color: 0xdc2626, speed: 15.8, offset: -2.2 },
      { color: 0x0ea5e9, speed: 17.2, offset: 2.2 },
      { color: 0x10b981, speed: 14.6, offset: 0.0 },
    ];
    for (const sp of rivalSpecs) {
      const mesh = buildWoodenKartMesh(sp.color);
      mesh.visible = false;
      this.group.add(mesh);
      this.rivals.push({
        root: mesh,
        x: SOAPBOX_START.x + sp.offset,
        y: 0,
        z: SOAPBOX_START.z - 4,
        yaw: Math.PI,
        cpIdx: 0,
        speed: sp.speed,
        baseSpeed: sp.speed,
        lateralOffset: sp.offset,
        stunTimer: 0,
        finished: false,
      });
    }

    // 4) Build downhill obstacles (potholes & golden boost pads)
    this.buildObstacles();
  }

  private buildStartArch(x: number, z: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, this.groundY(x, z), z);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.3 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.3 });
    const flagMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const sx of [-4.4, 4.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 5.2, 8), poleMat);
      p.position.set(sx, 2.6, 0);
      g.add(p);
    }
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.55, 0.3), blueMat);
    bar1.position.set(0, 4.9, 0);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.3, 0.34), flagMat);
    bar2.position.set(0, 4.45, 0);
    g.add(bar1, bar2);
    return g;
  }

  private buildCheckpointGate(): { gate: THREE.Group; ring: THREE.Mesh } {
    const gate = new THREE.Group();
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
    for (const sx of [-4.8, 4.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 5.4, 8), redMat);
      post.position.set(sx, 2.7, 0);
      gate.add(post);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.5, 0.16, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 }),
    );
    ring.position.set(0, 2.8, 0);
    gate.add(ring);
    return { gate, ring };
  }

  private buildObstacles(): void {
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 });
    const boostMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.8 });
    const items: Array<{ kind: 'pothole' | 'boost'; x: number; z: number }> = [
      { kind: 'pothole', x: -2.2, z: 215 },
      { kind: 'boost', x: 2.0, z: 184 },
      { kind: 'pothole', x: -11.5, z: 140 },
      { kind: 'boost', x: 6.0, z: 122 },
      { kind: 'pothole', x: 9.5, z: 95 },
      { kind: 'boost', x: -4.5, z: 76 },
      { kind: 'pothole', x: -3.2, z: 44 },
    ];
    for (const it of items) {
      const geo =
        it.kind === 'pothole'
          ? new THREE.CylinderGeometry(1.35, 1.35, 0.08, 12)
          : new THREE.BoxGeometry(2.8, 0.08, 4.2);
      const mesh = new THREE.Mesh(geo, it.kind === 'pothole' ? holeMat : boostMat);
      mesh.position.set(it.x, this.groundY(it.x, it.z) + 0.05, it.z);
      mesh.visible = false;
      this.group.add(mesh);
      this.obstacles.push({ mesh, kind: it.kind, x: it.x, z: it.z, cooldown: 0 });
    }
  }

  isNearStart(px: number, pz: number): boolean {
    return !this.active && Math.hypot(px - SOAPBOX_START.x, pz - SOAPBOX_START.z) < 7.5;
  }

  isActive(): boolean {
    return this.active;
  }

  start(): { x: number; y: number; z: number; yaw: number } {
    this.active = true;
    this.checkpointIdx = 0;
    this.elapsedSec = 0;
    this.placeGate();
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      r.x = SOAPBOX_START.x + r.lateralOffset;
      r.z = SOAPBOX_START.z - 4.5 - i * 1.6;
      r.y = this.groundY(r.x, r.z);
      r.yaw = Math.PI;
      r.cpIdx = 0;
      r.speed = r.baseSpeed;
      r.stunTimer = 0;
      r.finished = false;
      r.root.position.set(r.x, r.y, r.z);
      r.root.rotation.set(0, r.yaw, 0);
      r.root.visible = true;
    }
    for (const ob of this.obstacles) {
      ob.cooldown = 0;
      ob.mesh.visible = true;
    }
    return {
      x: SOAPBOX_START.x,
      y: this.groundY(SOAPBOX_START.x, SOAPBOX_START.z),
      z: SOAPBOX_START.z,
      yaw: Math.PI,
    };
  }

  cancel(): void {
    this.active = false;
    this.gateGroup.visible = false;
    for (const r of this.rivals) r.root.visible = false;
    for (const ob of this.obstacles) ob.mesh.visible = false;
  }

  /** Shove nearby rival wooden karts sideways during the downhill race! */
  shoveNearby(px: number, pz: number): boolean {
    if (!this.active) return false;
    let hit = false;
    for (const r of this.rivals) {
      if (r.finished) continue;
      const d = Math.hypot(r.x - px, r.z - pz);
      if (d < 4.5) {
        r.stunTimer = 1.6;
        r.x += (r.x >= px ? 1 : -1) * 1.8;
        hit = true;
      }
    }
    return hit;
  }

  getNextCheckpoint(): { x: number; z: number } | null {
    if (!this.active) return null;
    const cp = SOAPBOX_CHECKPOINTS[this.checkpointIdx];
    return cp ? { x: cp[0], z: cp[1] } : null;
  }

  getHud(px: number, pz: number): SoapboxHud | null {
    if (!this.active) return null;
    const playerProgress = this.computeProgress(this.checkpointIdx, px, pz);
    let rank = 1;
    for (const r of this.rivals) {
      const rp = r.finished ? 9999 : this.computeProgress(r.cpIdx, r.x, r.z);
      if (rp > playerProgress) rank++;
    }
    return {
      active: true,
      position: rank,
      totalRacers: this.rivals.length + 1,
      checkpointIdx: this.checkpointIdx,
      totalCheckpoints: SOAPBOX_CHECKPOINTS.length,
      elapsedSec: this.elapsedSec,
      bestSec: this.bestSec,
    };
  }

  private computeProgress(cpIdx: number, x: number, z: number): number {
    const cp = SOAPBOX_CHECKPOINTS[Math.min(cpIdx, SOAPBOX_CHECKPOINTS.length - 1)];
    const dist = Math.hypot(x - cp[0], z - cp[1]);
    return cpIdx * 200 - dist;
  }

  private placeGate(): void {
    const cp = SOAPBOX_CHECKPOINTS[this.checkpointIdx];
    if (!cp) {
      this.gateGroup.visible = false;
      return;
    }
    this.gateGroup.position.set(cp[0], this.groundY(cp[0], cp[1]), cp[1]);
    this.gateGroup.visible = true;
  }

  update(
    dt: number,
    elapsed: number,
    px: number,
    pz: number,
    callbacks: {
      onCheckpoint?: (idx: number, total: number) => void;
      onPothole?: () => void;
      onBoost?: () => void;
      onFinish?: (res: SoapboxResult) => void;
    },
  ): void {
    if (!this.active || dt <= 0) return;
    this.elapsedSec += dt;
    this.gateRing.rotation.z = elapsed * 2.8;

    // 1) Update 3 AI rival wooden karts
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.finished) continue;
      const cp = SOAPBOX_CHECKPOINTS[r.cpIdx];
      const tx = cp[0] + r.lateralOffset * 0.7;
      const tz = cp[1];
      const dx = tx - r.x;
      const dz = tz - r.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.0) {
        r.cpIdx++;
        if (r.cpIdx >= SOAPBOX_CHECKPOINTS.length) {
          r.finished = true;
          continue;
        }
      }
      if (r.stunTimer > 0) {
        r.stunTimer = Math.max(0, r.stunTimer - dt);
        r.speed = r.baseSpeed * 0.45;
      } else {
        r.speed = r.baseSpeed + Math.sin(elapsed * 2.1 + i) * 1.4;
      }
      const dirX = dist > 0.01 ? dx / dist : 0;
      const dirZ = dist > 0.01 ? dz / dist : -1;
      r.x += dirX * r.speed * dt;
      r.z += dirZ * r.speed * dt;
      r.y = this.groundY(r.x, r.z);
      r.yaw = Math.atan2(dirX, dirZ);
      r.root.position.set(r.x, r.y, r.z);
      r.root.rotation.set(0, r.yaw, r.stunTimer > 0 ? Math.sin(elapsed * 24) * 0.25 : 0);
    }

    // 2) Check potholes & golden boost pads
    for (const ob of this.obstacles) {
      ob.cooldown = Math.max(0, ob.cooldown - dt);
      if (ob.cooldown <= 0 && Math.hypot(px - ob.x, pz - ob.z) < 2.2) {
        ob.cooldown = 2.0;
        if (ob.kind === 'pothole') callbacks.onPothole?.();
        else callbacks.onBoost?.();
      }
    }

    // 3) Check player checkpoint progress & finish line
    const target = SOAPBOX_CHECKPOINTS[this.checkpointIdx];
    if (target && Math.hypot(px - target[0], pz - target[1]) < 7.2) {
      this.checkpointIdx++;
      if (this.checkpointIdx >= SOAPBOX_CHECKPOINTS.length) {
        const hud = this.getHud(px, pz);
        const pos = hud?.position ?? 1;
        const reward = pos === 1 ? 200 : pos === 2 ? 120 : pos === 3 ? 75 : 40;
        const isRecord = saveBest(this.elapsedSec);
        this.bestSec = loadBest();
        const elapsedDone = this.elapsedSec;
        this.cancel();
        callbacks.onFinish?.({ position: pos, elapsedSec: elapsedDone, reward, isRecord });
      } else {
        this.placeGate();
        callbacks.onCheckpoint?.(this.checkpointIdx, SOAPBOX_CHECKPOINTS.length);
      }
    }
  }

  dispose(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}
