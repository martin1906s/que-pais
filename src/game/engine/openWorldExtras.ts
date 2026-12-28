import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const PHONE_GLB_URL = new URL('../../../assets/models/ecu_phone_593.glb', import.meta.url).href;

export interface StreetRaceDef {
  id: 'panecillo' | 'malecon' | 'cotopaxi';
  name: string;
  regionLabel: string;
  reward: number;
  checkpoints: ReadonlyArray<[number, number]>;
}

export const STREET_RACES: readonly StreetRaceDef[] = [
  {
    id: 'panecillo',
    name: 'Subida al Panecillo',
    regionLabel: 'Quito · Sierra',
    reward: 120,
    checkpoints: [
      [-18, 42],
      [-52, 84],
      [-86, 128],
      [-128, 162],
    ],
  },
  {
    id: 'malecon',
    name: 'Malecón 2000 Drift',
    regionLabel: 'Guayaquil · Costa',
    reward: 150,
    checkpoints: [
      [-510, 740],
      [-560, 790],
      [-610, 840],
      [-585, 910],
      [-530, 860],
    ],
  },
  {
    id: 'cotopaxi',
    name: 'Ruta del Cotopaxi',
    regionLabel: 'Panamericana · Sierra',
    reward: 180,
    checkpoints: [
      [110, 290],
      [145, 395],
      [195, 505],
      [255, 610],
      [310, 710],
    ],
  },
];

export interface ActiveRaceHud {
  raceId: StreetRaceDef['id'];
  raceName: string;
  checkpointIdx: number;
  totalCheckpoints: number;
  elapsedSec: number;
  bestSec: number | null;
}

// Placed cleanly off the road (18m south of the [0,36]->[80,36] Quito avenue, NEVER in the street!)
export const TECNICAR_GARAGE_POS = { x: 46, z: 58 } as const;

const RACE_RECORDS_KEY = 'carondelet_race_records_v1';

const loadRaceRecords = (): Partial<Record<StreetRaceDef['id'], number>> => {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(RACE_RECORDS_KEY);
    return raw ? (JSON.parse(raw) as Partial<Record<StreetRaceDef['id'], number>>) : {};
  } catch {
    return {};
  }
};

const saveRaceRecord = (id: StreetRaceDef['id'], sec: number): void => {
  try {
    if (typeof localStorage === 'undefined') return;
    const all = loadRaceRecords();
    const prev = all[id];
    if (prev === undefined || sec < prev) {
      all[id] = Math.round(sec * 100) / 100;
      localStorage.setItem(RACE_RECORDS_KEY, JSON.stringify(all));
    }
  } catch {
    // Ignore storage quota errors
  }
};

/**
 * Bundled Open-World realism & replayability systems:
 * 1. TecniCar 593 — 3D Quito Garage / Pay 'n' Spray (repaint + clear Wanted Level)
 * 2. Timed Street Races with 3D glowing checkpoint arches & personal bests
 * 3. Realistic Night Streetlamps + Vehicle Headlight Cone (zero shadow-map cost = 60 FPS)
 */
export class OpenWorldExtras {
  readonly group = new THREE.Group();

  // Street Race state
  private activeRace: StreetRaceDef | null = null;
  private checkpointIdx = 0;
  private raceElapsed = 0;
  private records: Partial<Record<StreetRaceDef['id'], number>> = loadRaceRecords();
  private checkpointGate: THREE.Group;
  private checkpointRing: THREE.Mesh;

  // Night lighting: warm streetlamps + vehicle headlight rig
  private lampBulbs: THREE.MeshBasicMaterial[] = [];
  private lampPools: THREE.MeshBasicMaterial[] = [];
  private headlightRig: THREE.Group;
  private headlightSpot: THREE.SpotLight;
  private headlightTarget: THREE.Object3D;

  // Garage bay highlight pulse
  private garageSignMat: THREE.MeshBasicMaterial;
  private groundY: (x: number, z: number) => number;

  // 3D Spline ECU-Phone 593 Pro handheld prop (visible in player's hand when phone UI is open)
  private phone3dGroup = new THREE.Group();
  private phone3dOpen = false;
  private phone3dLoaded = false;

  constructor(groundY: (x: number, z: number) => number) {
    this.groundY = groundY;
    this.group.name = 'OpenWorldExtras';

    // 1) Build 3D Quito Garage "TecniCar 593"
    const { garage, signMat } = this.buildTecniCarGarage(TECNICAR_GARAGE_POS.x, TECNICAR_GARAGE_POS.z);
    this.garageSignMat = signMat;
    this.group.add(garage);

    // 2) Build glowing 3D Street Race Checkpoint Gate (hidden until a race starts)
    const { gate, ring } = this.buildCheckpointGate();
    this.checkpointGate = gate;
    this.checkpointRing = ring;
    this.checkpointGate.visible = false;
    this.group.add(this.checkpointGate);

    // 3) Build 24 Warm Quito Avenue Streetlamps (auto-ignite at night)
    this.buildStreetLamps();

    // 4) Build Lightweight Vehicle Headlight Cone (zero shadow map = 60 FPS)
    const hl = this.buildHeadlightRig();
    this.headlightRig = hl.rig;
    this.headlightSpot = hl.spot;
    this.headlightTarget = hl.target;
    this.headlightRig.visible = false;
    this.group.add(this.headlightRig, this.headlightTarget);

    // 5) 3D Spline ECU-Phone 593 Pro handheld model (lazy-loaded on first open)
    this.phone3dGroup.name = 'EcuPhone593_Handheld';
    this.phone3dGroup.visible = false;
    this.group.add(this.phone3dGroup);
  }

  setPhoneOpen(open: boolean): void {
    this.phone3dOpen = open;
    this.phone3dGroup.visible = open;
    if (open && !this.phone3dLoaded && typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      this.phone3dLoaded = true;
      void this.loadSplinePhone();
    }
  }

  private async loadSplinePhone(): Promise<void> {
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(PHONE_GLB_URL);
      const src = gltf.scene;
      const mats = {
        titanium: new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.22, metalness: 0.88 }),
        screen: new THREE.MeshStandardMaterial({ color: 0x070b14, roughness: 0.05, metalness: 0.25 }),
        display: new THREE.MeshBasicMaterial({ color: 0x102a56 }),
        island: new THREE.MeshStandardMaterial({ color: 0x020408, roughness: 0.1 }),
        back: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.3 }),
        lensGlass: new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.04, metalness: 0.92 }),
        flash: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
        yellow: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
        blue: new THREE.MeshBasicMaterial({ color: 0x1d4ed8 }),
        red: new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
      };
      const iconPalette = [0x0ea5e9, 0xf59e0b, 0x10b981, 0xec4899, 0x8b5cf6, 0xef4444, 0x14b8a6, 0xf97316, 0x3b82f6];
      src.traverse((child) => {
        const m = child as THREE.Mesh;
        if (!m.isMesh) return;
        const n = m.name || '';
        if (/DisplayGlow/i.test(n)) m.material = mats.display;
        else if (/Screen/i.test(n)) m.material = mats.screen;
        else if (/DynamicIsland/i.test(n)) m.material = mats.island;
        else if (/FrontCam|Lens\d_Glass/i.test(n)) m.material = mats.lensGlass;
        else if (/Flash/i.test(n)) m.material = mats.flash;
        else if (/TricolorY/i.test(n)) m.material = mats.yellow;
        else if (/TricolorB/i.test(n)) m.material = mats.blue;
        else if (/TricolorR/i.test(n)) m.material = mats.red;
        else if (/BackGlass|CameraBump/i.test(n)) m.material = mats.back;
        else if (/AppIcon_(\d+)/i.test(n)) {
          const idx = Number(n.match(/AppIcon_(\d+)/i)?.[1] ?? 0) % iconPalette.length;
          m.material = new THREE.MeshBasicMaterial({ color: iconPalette[idx] });
        } else m.material = mats.titanium;
      });
      const box = new THREE.Box3().setFromObject(src);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const s = 0.28 / Math.max(size.y, 1);
      src.position.set(-center.x * s, -center.y * s, -center.z * s);
      src.scale.setScalar(s);
      this.phone3dGroup.clear();
      this.phone3dGroup.add(src);
    } catch {
      // Non-fatal fallback
    }
  }

  private buildTecniCarGarage(x: number, z: number): { garage: THREE.Group; signMat: THREE.MeshBasicMaterial } {
    const g = new THREE.Group();
    g.name = 'TecniCar593_Garage';
    g.position.set(x, this.groundY(x, z), z);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.15 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55, metalness: 0.1 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, metalness: 0.45 });
    const liftMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.6 });
    const signMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Concrete workshop pad + checkered bay stripe
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.18, 12.0), floorMat);
    floor.position.y = 0.09;
    const bayBorder = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.2, 0.45), accentMat);
    bayBorder.position.set(0, 0.11, 5.6);

    // Side & back walls (open front bay so you can drive straight in!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.6, 0.45), wallMat);
    backWall.position.set(0, 2.3, -5.8);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 12.0), wallMat);
    leftWall.position.set(-5.05, 2.3, 0);
    const rightWall = leftWall.clone();
    rightWall.position.x = 5.05;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.38, 12.6), accentMat);
    roof.position.set(0, 4.75, 0);

    // Red hydraulic car lift posts inside bay
    for (const lx of [-2.4, 2.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.4, 0.32), liftMat);
      post.position.set(lx, 1.7, -1.2);
      g.add(post);
    }

    // Glowing "TECNICAR 593" neon arch bar over entrance
    const neonBar = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.65, 0.35), signMat);
    neonBar.position.set(0, 4.3, 6.2);

    g.add(floor, bayBorder, backWall, leftWall, rightWall, roof, neonBar);
    return { garage: g, signMat };
  }

  private buildCheckpointGate(): { gate: THREE.Group; ring: THREE.Mesh } {
    const gate = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 });
    for (const sx of [-4.5, 4.5]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 6.2, 8), pillarMat);
      pillar.position.set(sx, 3.1, 0);
      gate.add(pillar);
    }
    const arch = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.55, 0.55), glowMat);
    arch.position.set(0, 6.1, 0);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.18, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 }),
    );
    ring.position.set(0, 3.1, 0);
    gate.add(arch, ring);
    return { gate, ring };
  }

  private buildStreetLamps(): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.7 });
    const coords: Array<[number, number]> = [
      [-16, 18], [16, 18], [-16, -24], [16, -24], [-16, -68], [16, -68],
      [-16, -112], [16, -112], [-22, -155], [22, -155], [-55, -195], [-82, -220],
      [26, 62], [44, 110], [44, 158], [72, 210], [88, 250], [46, 52],
      [-45, 38], [-78, 78], [-115, 130], [-515, 745], [-565, 800], [-605, 850],
    ];
    for (const [lx, lz] of coords) {
      const y = this.groundY(lx, lz);
      const lamp = new THREE.Group();
      lamp.position.set(lx, y, lz);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.6, 6), poleMat);
      pole.position.y = 2.8;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), poleMat);
      arm.position.set(0.5, 5.5, 0);

      const bulbMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bulbMat);
      bulb.position.set(1.0, 5.38, 0);
      this.lampBulbs.push(bulbMat);

      const poolMat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const pool = new THREE.Mesh(new THREE.CircleGeometry(3.4, 14), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(1.0, 0.08, 0);
      this.lampPools.push(poolMat);

      lamp.add(pole, arm, bulb, pool);
      this.group.add(lamp);
    }
  }

  private buildHeadlightRig(): { rig: THREE.Group; spot: THREE.SpotLight; target: THREE.Object3D } {
    const rig = new THREE.Group();
    const target = new THREE.Object3D();
    const spot = new THREE.SpotLight(0xfffbeb, 0, 36, Math.PI * 0.24, 0.65, 1.4);
    spot.castShadow = false;
    spot.position.set(0, 0.9, 1.8);
    spot.target = target;
    rig.add(spot);

    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const sx of [-0.65, 0.65]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9.5, 10, 1, true), coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(sx, 0.72, 6.4);
      rig.add(cone);
    }
    return { rig, spot, target };
  }

  isNearGarage(px: number, pz: number): boolean {
    return Math.hypot(px - TECNICAR_GARAGE_POS.x, pz - TECNICAR_GARAGE_POS.z) < 7.5;
  }

  startRace(id: StreetRaceDef['id']): { startX: number; startY: number; startZ: number; race: StreetRaceDef } | null {
    const race = STREET_RACES.find((r) => r.id === id);
    if (!race) return null;
    this.activeRace = race;
    this.checkpointIdx = 0;
    this.raceElapsed = 0;
    this.placeCheckpointGate();
    const [sx, sz] = race.checkpoints[0];
    return { startX: sx - 8, startY: this.groundY(sx - 8, sz - 8), startZ: sz - 8, race };
  }

  cancelRace(): void {
    this.activeRace = null;
    this.checkpointGate.visible = false;
  }

  getActiveRaceHud(): ActiveRaceHud | null {
    if (!this.activeRace) return null;
    return {
      raceId: this.activeRace.id,
      raceName: this.activeRace.name,
      checkpointIdx: this.checkpointIdx,
      totalCheckpoints: this.activeRace.checkpoints.length,
      elapsedSec: this.raceElapsed,
      bestSec: this.records[this.activeRace.id] ?? null,
    };
  }

  getNextCheckpointPos(): { x: number; z: number } | null {
    if (!this.activeRace) return null;
    const cp = this.activeRace.checkpoints[this.checkpointIdx];
    return cp ? { x: cp[0], z: cp[1] } : null;
  }

  private placeCheckpointGate(): void {
    if (!this.activeRace) {
      this.checkpointGate.visible = false;
      return;
    }
    const [cx, cz] = this.activeRace.checkpoints[this.checkpointIdx];
    this.checkpointGate.position.set(cx, this.groundY(cx, cz), cz);
    const next = this.activeRace.checkpoints[this.checkpointIdx + 1];
    if (next) {
      this.checkpointGate.rotation.y = Math.atan2(next[0] - cx, next[1] - cz);
    }
    this.checkpointGate.visible = true;
  }

  update(
    dt: number,
    elapsed: number,
    hour: number,
    px: number,
    py: number,
    pz: number,
    yaw: number,
    inMotorVehicle: boolean,
    onCheckpoint?: (idx: number, total: number) => void,
    onFinish?: (race: StreetRaceDef, timeSec: number, isRecord: boolean) => void,
  ): void {
    if (dt <= 0) return;

    // 1) Pulse TecniCar 593 neon sign & position handheld 3D Spline ECU-Phone 593 Pro
    this.garageSignMat.color.setHSL(0.54 + Math.sin(elapsed * 2.5) * 0.04, 0.9, 0.62);
    if (this.phone3dOpen) {
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      this.phone3dGroup.position.set(
        px + fwdX * 0.55 + rightX * 0.28,
        py + 1.28 + Math.sin(elapsed * 3.0) * 0.02,
        pz + fwdZ * 0.55 + rightZ * 0.28,
      );
      this.phone3dGroup.rotation.set(-0.28, yaw + Math.PI, 0.08);
    }

    // 2) Auto-ignite streetlamps & vehicle headlight beam at dusk/night
    const isNight = hour >= 18.2 || hour <= 6.2;
    const nightAlpha = isNight ? 1 : 0;
    for (let i = 0; i < this.lampBulbs.length; i++) {
      this.lampBulbs[i].color.setHex(isNight ? 0xfef08a : 0x64748b);
      this.lampPools[i].opacity = isNight ? 0.22 : 0;
    }
    const showHeadlights = isNight && inMotorVehicle;
    this.headlightRig.visible = showHeadlights;
    if (showHeadlights) {
      this.headlightRig.position.set(px, py, pz);
      this.headlightRig.rotation.y = yaw;
      this.headlightSpot.intensity = 4.2 * nightAlpha;
      this.headlightTarget.position.set(px + Math.sin(yaw) * 18, py - 0.5, pz + Math.cos(yaw) * 18);
    } else {
      this.headlightSpot.intensity = 0;
    }

    // 3) Update active Street Race timer & checkpoint gate collision (must be near ground level, not flying overhead!)
    if (this.activeRace) {
      this.raceElapsed += dt;
      this.checkpointRing.rotation.z = elapsed * 2.4;
      const [cx, cz] = this.activeRace.checkpoints[this.checkpointIdx];
      const cpY = this.groundY(cx, cz);
      if (Math.hypot(px - cx, pz - cz) < 6.5 && Math.abs(py - cpY) < 5.5) {
        this.checkpointIdx++;
        if (this.checkpointIdx >= this.activeRace.checkpoints.length) {
          const finished = this.activeRace;
          const time = this.raceElapsed;
          const prev = this.records[finished.id];
          const isRecord = prev === undefined || time < prev;
          saveRaceRecord(finished.id, time);
          this.records = loadRaceRecords();
          this.activeRace = null;
          this.checkpointGate.visible = false;
          onFinish?.(finished, time, isRecord);
        } else {
          this.placeCheckpointGate();
          onCheckpoint?.(this.checkpointIdx, this.activeRace.checkpoints.length);
        }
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
