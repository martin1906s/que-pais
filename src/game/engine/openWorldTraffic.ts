import * as THREE from 'three';
import { loadCachedGltf, markSharedAssets } from './assetCache';
import { WORLD_ROADS } from './openWorldLayout';
import { streetVoiceEngine } from '../voiceEngine';

const HD_VEHICLES_GLB_URL = new URL('../../../assets/models/pack_ecuador_hd_vehicles.glb', import.meta.url).href;
let hdVehiclesCache: Promise<THREE.Object3D | null> | null = null;

function loadHdVehiclesPack(): Promise<THREE.Object3D | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return Promise.resolve(null);
  if (!hdVehiclesCache) {
    hdVehiclesCache = loadCachedGltf(HD_VEHICLES_GLB_URL)
      .then((g) => {
        markSharedAssets(g.scene);
        return g.scene;
      })
      .catch(() => null);
  }
  return hdVehiclesCache;
}

export function preloadHdVehicles(): Promise<unknown> {
  return loadHdVehiclesPack();
}

type ShaderWarmup = (obj: THREE.Object3D) => Promise<unknown>;
let hdShaderWarmup: ShaderWarmup | null = null;
let hdWarmed: Promise<unknown> | null = null;

/**
 * Registers how to precompile HD vehicle shaders (`renderer.compileAsync` with scene lights)
 * so HD vehicles swap in smoothly without freezing the open world.
 */
export function setHdVehicleShaderWarmup(fn: ShaderWarmup | null): void {
  hdShaderWarmup = fn;
  hdWarmed = null;
}

function warmHdPack(pack: THREE.Object3D): Promise<unknown> {
  if (!hdShaderWarmup) return Promise.resolve();
  if (!hdWarmed) hdWarmed = hdShaderWarmup(pack).catch(() => undefined);
  return hdWarmed;
}

function disposeNonSharedObjects(objects: readonly THREE.Object3D[]): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  for (const root of objects) {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry && !mesh.geometry.userData?.sharedAsset) {
        geos.add(mesh.geometry);
      }
      const list = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const m of list) {
        if (m && !m.userData?.sharedAsset) mats.add(m);
      }
    });
  }
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}

const HD_VEHICLE_NODE_MAP: Partial<Record<EcuadorVehicleKind | 'kart' | 'bike', string>> = {
  taxi: 'TaxiQuito_HD',
  pickup: 'Camioneta4x4_HD',
  bus: 'ChivaRumbera_HD',
  helicopter: 'HelicopteroTricolor_HD',
  kart: 'CocheMadera_HD',
  moto: 'MotoEcuatoriana_HD',
  boat: 'LanchaCostera_HD',
  bike: 'BicicletaUrbana_HD',
};

/**
 * Mounts an ultra-detailed baked-PBR vehicle model from pack_ecuador_hd_vehicles.glb
 * into `root`, preserving VEHICLE_NEON, VEHICLE_SPOILER, VEHICLE_BEAMS, HELI_ROTOR,
 * wheel spin references (`userData.wheels`), and brake-light material (`userData.tailMat`).
 */
function mountHdVehicleModel(root: THREE.Group, src: THREE.Object3D, isPolice = false): void {
  const clone = src.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);
  clone.updateMatrixWorld(true);

  const hdWheels: THREE.Object3D[] = [];
  let hdTailMat: THREE.MeshStandardMaterial | null = null;
  let policeBodyMat: THREE.MeshStandardMaterial | null = null;

  clone.traverse((child) => {
    if (/^Wheel_(FL|FR|RL|RR)$/.test(child.name)) {
      hdWheels.push(child);
    }
    const m = child as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial | undefined;
    if (!mat) return;
    // Ensure tinted glass renders cleanly without occluding interior seats & dashboard
    if (mat.transparent) {
      mat.depthWrite = false;
    }
    if (mat.name === 'Emissive_Taillight') {
      if (!hdTailMat) {
        hdTailMat = mat.clone();
        hdTailMat.userData = { ...hdTailMat.userData, sharedAsset: false };
      }
      m.material = hdTailMat;
    } else if (isPolice && /Paint|Taxi|Body|Hull|Car/i.test(mat.name || m.name)) {
      if (!policeBodyMat) {
        policeBodyMat = mat.clone();
        policeBodyMat.color.setHex(0x1e3a8a);
        policeBodyMat.roughness = 0.28;
        policeBodyMat.metalness = 0.42;
        policeBodyMat.userData = { ...policeBodyMat.userData, sharedAsset: false };
      }
      m.material = policeBodyMat;
    }
  });

  const toRemove: THREE.Object3D[] = [];
  for (const ch of [...root.children]) {
    if (
      ch.name !== 'VEHICLE_NEON' &&
      ch.name !== 'VEHICLE_SPOILER' &&
      ch.name !== 'VEHICLE_BEAMS' &&
      ch.name !== 'POLICE_LIGHTBAR' &&
      ch.name !== 'POLICE_SEARCHLIGHT'
    ) {
      toRemove.push(ch);
      root.remove(ch);
    }
  }
  disposeNonSharedObjects(toRemove);

  const holder = new THREE.Group();
  holder.name = 'HD_VEHICLE_MODEL';
  holder.add(clone);
  root.add(holder);

  if (isPolice && !root.getObjectByName('POLICE_LIGHTBAR')) {
    const bar = new THREE.Group();
    bar.name = 'POLICE_LIGHTBAR';
    const box = new THREE.Box3().setFromObject(clone);
    const barY = Number.isFinite(box.max.y) ? box.max.y + 0.06 : 1.56;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.08, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.5 }),
    );
    const redL = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.12, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    );
    redL.position.set(-0.26, 0.06, 0);
    const blueR = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.12, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6 }),
    );
    blueR.position.set(0.26, 0.06, 0);
    bar.add(base, redL, blueR);
    bar.position.set(0, barY, 0.05);
    root.add(bar);
  }

  if (hdWheels.length > 0) {
    root.userData.wheels = hdWheels;
  }
  if (hdTailMat) {
    root.userData.tailMat = hdTailMat;
  }
}

function attachHdVehicleAsync(root: THREE.Group, kind: EcuadorVehicleKind | 'kart' | 'bike', isPolice: boolean): void {
  const nodeName = HD_VEHICLE_NODE_MAP[kind];
  if (!nodeName) return;
  void loadHdVehiclesPack().then(async (pack) => {
    const hd = pack?.getObjectByName(nodeName);
    if (!hd || !pack) return;
    await warmHdPack(pack);
    mountHdVehicleModel(root, hd, isPolice);
  });
}

export type EcuadorVehicleKind = 'taxi' | 'bus' | 'pickup' | 'moto' | 'helicopter' | 'boat';

export interface TrafficDeps {
  groundY: (x: number, z: number) => number;
  onHorn?: (x: number, z: number) => void;
  onCrash?: (heat: number, reason: string) => void;
  lowPower: boolean;
}

interface TrafficCar {
  kind: EcuadorVehicleKind;
  root: THREE.Group;
  headlights: THREE.MeshBasicMaterial;
  beams: THREE.Group;
  active: boolean;
  road: number;
  vertex: number;
  dir: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  maxSpeed: number;
  honkCooldown: number;
  crashCooldown: number;
}

const SEGMENTS: [number, number][] = WORLD_ROADS.flatMap((road, r) =>
  road.slice(1).map((_, i): [number, number] => [r, i]),
);

const LANE_OFFSET = 1.65;
const SPAWN_MIN = 28;
const SPAWN_MAX = 115;
const DESPAWN_DIST = 135;

/** Major Ecuadorian intersections with functional red/yellow/green traffic lights. */
export const TRAFFIC_INTERSECTIONS: readonly [number, number][] = [
  [-90, 36],   // Quito Centro
  [80, 36],    // Quito Basílica
  [-90, -204], // Estadio Atahualpa
  [100, 296],  // Panecillo / Sur
  [-480, 936], // Guayaquil Bulevar
  [-592, 965], // Av. 9 de Octubre
  [40, 1296],  // Cuenca
];

const KIND_WEIGHTS: EcuadorVehicleKind[] = ['taxi', 'taxi', 'taxi', 'pickup', 'pickup', 'bus', 'moto', 'moto'];
const KIND_SPEED: Record<EcuadorVehicleKind, number> = {
  taxi: 10.5,
  pickup: 9.8,
  bus: 8.2,
  moto: 12.2,
  helicopter: 26,
  boat: 18,
};
const KIND_LABEL: Record<EcuadorVehicleKind, string> = {
  taxi: 'Taxi Amarillo',
  pickup: 'Camioneta 4x4',
  bus: 'Bus Interprovincial',
  moto: 'Moto Urbana',
  helicopter: 'Helicóptero Tricolor',
  boat: 'Lancha Rápida',
};

const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export interface VehicleTuningSpec {
  paintHex?: number;
  neonHex?: number | null;
  spoiler?: boolean;
}

/**
 * Applies live 3D garage tuning to the player's vehicle:
 * - Glossy PBR metallic paint
 * - Glowing underbody neon pad (zero extra PointLights!)
 * - Sport rear spoiler
 */
export function applyVehicleTuning(root: THREE.Group, tuning: VehicleTuningSpec): void {
  if (typeof tuning.paintHex === 'number') {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial | undefined;
      if (!mat) return;
      if (mat.name && mat.name.startsWith('Paint_')) {
        const cloned = mat.clone();
        cloned.color.setHex(tuning.paintHex!);
        m.material = cloned;
      } else if (
        (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshLambertMaterial) &&
        m.geometry instanceof THREE.BoxGeometry &&
        m.position.y > 0.45 &&
        m.position.y < 1.55
      ) {
        mat.color.setHex(tuning.paintHex!);
      }
    });
  }

  const prevNeon = root.getObjectByName('VEHICLE_NEON');
  if (prevNeon) root.remove(prevNeon);
  if (typeof tuning.neonHex === 'number') {
    const neon = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 4.4),
      new THREE.MeshBasicMaterial({
        color: tuning.neonHex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    neon.name = 'VEHICLE_NEON';
    neon.rotation.x = -Math.PI / 2;
    neon.position.set(0, 0.08, 0);
    root.add(neon);
  }

  const prevSpoiler = root.getObjectByName('VEHICLE_SPOILER');
  if (prevSpoiler) root.remove(prevSpoiler);
  if (tuning.spoiler) {
    const spoilerGroup = new THREE.Group();
    spoilerGroup.name = 'VEHICLE_SPOILER';
    const mat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.7 });
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.36), mat);
    wing.position.set(0, 1.32, -1.85);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.14), mat);
    legL.position.set(-0.56, 1.12, -1.85);
    const legR = legL.clone();
    legR.position.x = 0.56;
    spoilerGroup.add(wing, legL, legR);
    root.add(spoilerGroup);
  }
}

export function getVehicleDisplayName(kind: EcuadorVehicleKind): string {
  return KIND_LABEL[kind];
}

/**
 * Builds a lightweight, stylized 3D Ecuadorian vehicle mesh with night headlights.
 */
export function buildEcuadorVehicleMesh(
  kind: EcuadorVehicleKind | 'kart' | 'bike',
  isPolice = false,
  useHd = true,
): { root: THREE.Group; headlights: THREE.MeshBasicMaterial; beams: THREE.Group } {
  const root = new THREE.Group();
  root.userData.kind = kind === 'moto' || kind === 'bike' ? 'bike' : 'kart';
  const wheelMeshes: THREE.Mesh[] = [];
  root.userData.wheels = wheelMeshes;
  const headlights = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.78, metalness: 0.25 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.08, metalness: 0.9 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
  root.userData.tailMat = tailMat;
  const paint = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.48 });
  const beams = new THREE.Group();
  beams.name = 'VEHICLE_BEAMS';
  beams.visible = false;
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const addBeam = (x: number, y: number, z: number, length = 7.5, radius = 1.45) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 8, 1, true), beamMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(x, y - 0.18, z + length / 2);
    beams.add(cone);
  };
  root.add(beams);

  const addWheel = (x: number, y: number, z: number, r = 0.34, w = 0.24) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 12), darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, y, z);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(x, y, z);
    wheelMeshes.push(wheel);
    root.add(wheel, rim);
  };

  if (kind === 'helicopter') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.35, 3.6), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
    hull.position.set(0, 1.35, 0.2);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.28, 3.4), new THREE.MeshLambertMaterial({ color: 0x1d4ed8 }));
    stripe.position.set(0, 1.15, 0.2);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.95, 1.1), glassMat);
    nose.position.set(0, 1.4, 2.25);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 3.6), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
    tail.position.set(0, 1.55, -3.1);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.7), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
    fin.position.set(0, 2.0, -4.6);
    for (const sx of [-0.95, 0.95]) {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 3.6), darkMat);
      skid.position.set(sx, 0.14, 0.2);
      root.add(skid);
    }
    const rotorHub = new THREE.Group();
    rotorHub.name = 'HELI_ROTOR';
    rotorHub.position.set(0, 2.35, 0.2);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.06, 0.26), darkMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 7.2), darkMat);
    rotorHub.add(blade1, blade2);
    root.add(hull, stripe, nose, tail, fin, rotorHub);
    addBeam(0, 0.95, 2.7, 14, 2.8);
    if (useHd) attachHdVehicleAsync(root, 'helicopter', false);
    return { root, headlights, beams };
  }

  if (kind === 'kart') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xc88d4b, roughness: 0.72, metalness: 0.0 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 1.92), woodMat);
    frame.position.set(0, 0.30, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.52), darkMat);
    seat.position.set(0, 0.54, -0.22);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), headlights);
    lamp.position.set(0, 0.42, 0.98);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.06), tailMat);
    tail.position.set(0, 0.34, -0.98);
    root.add(frame, seat, lamp, tail);
    addWheel(-0.50, 0.22, 0.74, 0.22, 0.13);
    addWheel(0.50, 0.22, 0.74, 0.22, 0.13);
    addWheel(-0.50, 0.22, -0.70, 0.22, 0.14);
    addWheel(0.50, 0.22, -0.70, 0.22, 0.14);
    addBeam(0, 0.42, 1.02, 5.5, 1.0);
    if (useHd) attachHdVehicleAsync(root, 'kart', false);
    return { root, headlights, beams };
  }

  if (kind === 'boat') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 5.2), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
    hull.position.set(0, 0.48, 0);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.48, 1.8, 4), new THREE.MeshLambertMaterial({ color: 0x0284c7 }));
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.48, 3.3);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.18, 4.8), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
    stripe.position.set(0, 0.72, -0.1);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 0.14), glassMat);
    windshield.position.set(0, 1.05, 0.95);
    windshield.rotation.x = -0.35;
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.55), darkMat);
    motor.position.set(0, 0.62, -2.75);
    root.add(hull, bow, stripe, windshield, motor);
    addBeam(0, 0.85, 3.9, 10, 2.0);
    if (useHd) attachHdVehicleAsync(root, 'boat', isPolice);
    return { root, headlights, beams };
  }

  if (kind === 'bike') {
    const frameMat = paint(0x0d9488);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.42, 1.05), frameMat);
    frame.position.set(0, 0.62, 0);
    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.06), darkMat);
    handlebar.position.set(0, 0.98, 0.40);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.24), darkMat);
    saddle.position.set(0, 0.96, -0.22);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), headlights);
    lamp.position.set(0, 1.00, 0.44);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.04), tailMat);
    tail.position.set(0, 0.74, -0.72);
    root.add(frame, handlebar, saddle, lamp, tail);
    addWheel(0, 0.35, 0.54, 0.35, 0.06);
    addWheel(0, 0.35, -0.54, 0.35, 0.06);
    addBeam(0, 0.96, 0.48, 4.8, 0.85);
    if (useHd) attachHdVehicleAsync(root, 'bike', isPolice);
    return { root, headlights, beams };
  }

  if (kind === 'moto') {
    const bodyColor = isPolice ? 0x1d4ed8 : 0xdc2626;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 1.55), new THREE.MeshLambertMaterial({ color: bodyColor }));
    body.position.set(0, 0.62, 0);
    root.add(body);
    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.1), darkMat);
    handlebar.position.set(0, 1.02, 0.56);
    root.add(handlebar);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.08), headlights);
    lamp.position.set(0, 0.86, 0.78);
    root.add(lamp);
    addWheel(0, 0.34, 0.58, 0.32, 0.16);
    addWheel(0, 0.34, -0.58, 0.32, 0.16);
    addBeam(0, 0.86, 0.82, 6.2, 1.1);
    if (useHd) attachHdVehicleAsync(root, 'moto', isPolice);
    return { root, headlights, beams };
  }

  if (kind === 'bus') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.25, 2.05, 6.4),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
    );
    body.position.set(0, 1.48, 0);
    root.add(body);
    // Ecuadorian tricolor stripe along the bus
    const stripeY = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 6.2), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
    stripeY.position.set(0, 1.25, 0);
    const stripeB = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 6.2), new THREE.MeshLambertMaterial({ color: 0x1d4ed8 }));
    stripeB.position.set(0, 1.04, 0);
    const stripeR = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 6.2), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
    stripeR.position.set(0, 0.86, 0);
    root.add(stripeY, stripeB, stripeR);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.85, 0.08), glassMat);
    windshield.position.set(0, 1.88, 3.21);
    root.add(windshield);
    for (const sx of [-0.72, 0.72]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.08), headlights);
      l.position.set(sx, 0.85, 3.21);
      root.add(l);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.08), tailMat);
      t.position.set(sx, 0.9, -3.21);
      root.add(t);
    }
    addWheel(-1.05, 0.45, 1.95, 0.45, 0.3);
    addWheel(1.05, 0.45, 1.95, 0.45, 0.3);
    addWheel(-1.05, 0.45, -1.95, 0.45, 0.3);
    addWheel(1.05, 0.45, -1.95, 0.45, 0.3);
    addBeam(-0.72, 0.85, 3.25, 9.0, 1.7);
    addBeam(0.72, 0.85, 3.25, 9.0, 1.7);
    if (useHd) attachHdVehicleAsync(root, 'bus', isPolice);
    return { root, headlights, beams };
  }

  if (kind === 'pickup') {
    const color = isPolice ? 0xf8fafc : 0x0f766e;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.72, 4.2), paint(color));
    base.position.set(0, 0.72, 0);
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.2), darkMat);
    frontBumper.position.set(0, 0.44, 2.12);
    const rearBumper = frontBumper.clone();
    rearBumper.position.z = -2.12;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.26, 0.08), darkMat);
    grille.position.set(0, 0.76, 2.11);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.06), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    plate.position.set(0, 0.46, 2.23);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 0.74, 1.68),
      paint(isPolice ? 0x1e3a8a : color),
    );
    cabin.position.set(0, 1.42, 0.35);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.52, 1.72), glassMat);
    glass.position.set(0, 1.44, 0.35);
    const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.14), darkMat);
    mirrorL.position.set(-0.98, 1.24, 0.92);
    const mirrorR = mirrorL.clone();
    mirrorR.position.x = 0.98;
    root.add(base, frontBumper, rearBumper, grille, plate, cabin, glass, mirrorL, mirrorR);
    for (const sx of [-0.62, 0.62]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.08), headlights);
      l.position.set(sx, 0.82, 2.12);
      root.add(l);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), tailMat);
      t.position.set(sx, 0.82, -2.12);
      root.add(t);
    }
    addWheel(-0.92, 0.38, 1.25, 0.38, 0.26);
    addWheel(0.92, 0.38, 1.25, 0.38, 0.26);
    addWheel(-0.92, 0.38, -1.25, 0.38, 0.26);
    addWheel(0.92, 0.38, -1.25, 0.38, 0.26);
    addBeam(-0.62, 0.82, 2.15, 7.8, 1.45);
    addBeam(0.62, 0.82, 2.15, 7.8, 1.45);
    if (useHd) attachHdVehicleAsync(root, 'pickup', isPolice);
    return { root, headlights, beams };
  }

  // Default: Yellow Ecuadorian Taxi (or Police Sedan when isPolice=true)
  const mainColor = isPolice ? 0xf8fafc : 0xfacc15;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.66, 3.92), paint(mainColor));
  body.position.set(0, 0.66, 0);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.22, 0.18), darkMat);
  frontBumper.position.set(0, 0.42, 1.98);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -1.98;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.08), darkMat);
  grille.position.set(0, 0.72, 1.97);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.05), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  plate.position.set(0, 0.44, 2.08);
  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), darkMat);
  mirrorL.position.set(-0.95, 1.14, 0.56);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 0.95;
  root.add(body, frontBumper, rearBumper, grille, plate, mirrorL, mirrorR);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.64, 1.95),
    paint(isPolice ? 0x1e3a8a : mainColor),
  );
  cabin.position.set(0, 1.28, -0.1);
  root.add(cabin);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 2.0), glassMat);
  glass.position.set(0, 1.3, -0.1);
  root.add(glass);

  if (isPolice) {
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.24), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    barL.position.set(-0.24, 1.67, -0.1);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.24), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
    barR.position.set(0.24, 1.67, -0.1);
    root.add(barL, barR);
  } else {
    // Classic yellow taxi sign + dark checkered side trim
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.26), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
    sign.position.set(0, 1.68, 0.05);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.12, 3.4), darkMat);
    trim.position.set(0, 0.72, 0);
    root.add(sign, trim);
  }

  for (const sx of [-0.58, 0.58]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), headlights);
    l.position.set(sx, 0.74, 1.94);
    root.add(l);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), tailMat);
    t.position.set(sx, 0.74, -1.94);
    root.add(t);
  }
  addWheel(-0.88, 0.34, 1.18, 0.34, 0.24);
  addWheel(0.88, 0.34, 1.18, 0.34, 0.24);
  addWheel(-0.88, 0.34, -1.18, 0.34, 0.24);
  addWheel(0.88, 0.34, -1.18, 0.34, 0.24);
  addBeam(-0.58, 0.74, 1.98, 7.5, 1.4);
  addBeam(0.58, 0.74, 1.98, 7.5, 1.4);
  if (useHd) attachHdVehicleAsync(root, 'taxi', isPolice);
  return { root, headlights, beams };
}

export class OpenWorldTraffic {
  readonly group = new THREE.Group();
  private cars: TrafficCar[] = [];
  private activeCount = 0;
  private readonly target: number;
  private spawnTimer = 0;
  private nightFactor = 0;
  private lastDark = false;
  private speedMult = 1;
  private lightPhase = 0; // 0..10s cycle (0..5 green, 5..6.5 yellow, 6.5..10 red)
  private lightLamps: THREE.MeshBasicMaterial[] = [];
  private trafficLightGeos: THREE.BufferGeometry[] = [];
  private trafficLightMats: THREE.Material[] = [];

  constructor(private deps: TrafficDeps) {
    this.target = deps.lowPower ? 6 : 11;
    this.group.name = 'OpenWorldTraffic';
    this.buildTrafficLights();
  }

  private buildTrafficLights(): void {
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.12, 4.4, 6);
    const boxGeo = new THREE.BoxGeometry(0.42, 1.1, 0.34);
    const lampGeo = new THREE.SphereGeometry(0.18, 6, 6);
    this.trafficLightGeos.push(poleGeo, boxGeo, lampGeo);
    this.trafficLightMats.push(poleMat);
    for (const [ix, iz] of TRAFFIC_INTERSECTIONS) {
      const x = ix + 4.4;
      const z = iz + 4.4;
      const y = this.deps.groundY(x, z);
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 2.2;
      const box = new THREE.Mesh(boxGeo, poleMat);
      box.position.y = 4.2;
      const lampMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(0, 4.2, 0.18);
      this.lightLamps.push(lampMat);
      g.add(pole, box, lamp);
      this.group.add(g);
    }
  }

  setSpeedMultiplier(mult: number): void {
    this.speedMult = Math.max(0.5, Math.min(3, mult));
  }

  isRedLight(): boolean {
    return this.lightPhase >= 6.5;
  }

  setNightFactor(night: number): void {
    this.nightFactor = Math.max(0, Math.min(1, night));
    const dark = this.nightFactor > 0.35;
    if (dark === this.lastDark) return;
    this.lastDark = dark;
    const hex = dark ? 0xfef08a : 0xd6d3d1;
    for (const car of this.cars) {
      car.headlights.color.setHex(hex);
      car.beams.visible = dark;
    }
  }

  update(dt: number, player: THREE.Vector3, playerYaw: number, playerSpeed: number): void {
    if (dt <= 0) return;
    this.lightPhase = (this.lightPhase + dt) % 10;
    const lampHex = this.lightPhase < 5 ? 0x22c55e : this.lightPhase < 6.5 ? 0xfacc15 : 0xef4444;
    for (let i = 0; i < this.lightLamps.length; i++) this.lightLamps[i].color.setHex(lampHex);
    this.populate(dt, player);
    for (const car of this.cars) {
      if (!car.active) continue;
      this.stepCar(car, dt, player, playerYaw, playerSpeed);
    }
  }

  /**
   * Returns the nearest traffic vehicle within boarding range (4.5 m), if any.
   */
  findBoardableVehicle(px: number, pz: number): { kind: EcuadorVehicleKind; label: string; dist: number; car: TrafficCar } | null {
    let best: { kind: EcuadorVehicleKind; label: string; dist: number; car: TrafficCar } | null = null;
    for (const car of this.cars) {
      if (!car.active) continue;
      const dist = Math.hypot(car.x - px, car.z - pz);
      if (dist <= 4.6 && (!best || dist < best.dist)) {
        best = { kind: car.kind, label: KIND_LABEL[car.kind], dist, car };
      }
    }
    return best;
  }

  /**
   * Claims a nearby traffic vehicle so the player can drive it away.
   */
  claimNearbyVehicle(px: number, pz: number): { kind: EcuadorVehicleKind; x: number; z: number; yaw: number } | null {
    const found = this.findBoardableVehicle(px, pz);
    if (!found) return null;
    const { car } = found;
    const out = { kind: car.kind, x: car.x, z: car.z, yaw: car.yaw };
    this.despawn(car);
    return out;
  }

  stats() {
    return { active: this.activeCount, pooled: this.cars.length };
  }

  dispose(): void {
    disposeNonSharedObjects(this.cars.map((car) => car.root));
    this.cars = [];
    for (const geo of this.trafficLightGeos) geo.dispose();
    this.trafficLightGeos = [];
    for (const mat of this.trafficLightMats) mat.dispose();
    this.trafficLightMats = [];
    for (const mat of this.lightLamps) mat.dispose();
    this.lightLamps = [];
    this.group.clear();
    this.group.removeFromParent();
  }

  private populate(dt: number, player: THREE.Vector3): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0 || this.activeCount >= this.target) return;
    this.spawnTimer = this.activeCount < this.target / 2 ? 0.15 : 0.65;

    const offset = Math.floor(Math.random() * SEGMENTS.length);
    for (let n = 0; n < SEGMENTS.length; n++) {
      const [r, i] = SEGMENTS[(offset + n) % SEGMENTS.length];
      const [ax, az] = WORLD_ROADS[r][i];
      const [bx, bz] = WORLD_ROADS[r][i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 6) continue;
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      const along = THREE.MathUtils.clamp((player.x - ax) * ux + (player.z - az) * uz, 0, len);
      const nearDist = Math.hypot(ax + ux * along - player.x, az + uz * along - player.z);
      if (nearDist > SPAWN_MAX - 10) continue;

      const t = THREE.MathUtils.clamp(along + (Math.random() < 0.5 ? 1 : -1) * (SPAWN_MIN + Math.random() * 45), 0, len);
      const dir = Math.random() < 0.5 ? 1 : -1;
      const x = ax + ux * t - uz * LANE_OFFSET * dir;
      const z = az + uz * t + ux * LANE_OFFSET * dir;
      const dist = Math.hypot(x - player.x, z - player.z);
      if (dist < SPAWN_MIN || dist > SPAWN_MAX) continue;
      if (this.cars.some((c) => c.active && Math.hypot(c.x - x, c.z - z) < 12)) continue;

      const kind = pick(KIND_WEIGHTS);
      const car = this.acquire(kind);
      car.active = true;
      this.activeCount++;
      car.road = r;
      car.dir = dir;
      car.vertex = dir > 0 ? i + 1 : i;
      car.x = x;
      car.z = z;
      car.y = this.deps.groundY(x, z);
      car.yaw = Math.atan2(ux * dir, uz * dir);
      car.maxSpeed = KIND_SPEED[kind] * (0.85 + Math.random() * 0.3);
      car.speed = car.maxSpeed * 0.7;
      car.honkCooldown = 0;
      car.crashCooldown = 0;
      car.root.position.set(car.x, car.y, car.z);
      car.root.rotation.y = car.yaw;
      car.root.visible = true;
      return;
    }
  }

  private acquire(kind: EcuadorVehicleKind): TrafficCar {
    const spare = this.cars.find((c) => !c.active && c.kind === kind);
    if (spare) return spare;
    const { root, headlights, beams } = buildEcuadorVehicleMesh(kind);
    const dark = this.nightFactor > 0.35;
    headlights.color.setHex(dark ? 0xfef08a : 0xd6d3d1);
    beams.visible = dark;
    this.group.add(root);
    const car: TrafficCar = {
      kind,
      root,
      headlights,
      beams,
      active: false,
      road: 0,
      vertex: 0,
      dir: 1,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      speed: 0,
      maxSpeed: KIND_SPEED[kind],
      honkCooldown: 0,
      crashCooldown: 0,
    };
    this.cars.push(car);
    return car;
  }

  private despawn(car: TrafficCar): void {
    if (!car.active) return;
    car.active = false;
    car.root.visible = false;
    this.activeCount = Math.max(0, this.activeCount - 1);
  }

  private stepCar(car: TrafficCar, dt: number, player: THREE.Vector3, playerYaw: number, playerSpeed: number): void {
    car.honkCooldown = Math.max(0, car.honkCooldown - dt);
    car.crashCooldown = Math.max(0, car.crashCooldown - dt);

    const distToPlayer = Math.hypot(car.x - player.x, car.z - player.z);
    if (distToPlayer > DESPAWN_DIST) {
      this.despawn(car);
      return;
    }

    const road = WORLD_ROADS[car.road];
    const [bx, bz] = road[car.vertex];
    const [ax, az] = road[THREE.MathUtils.clamp(car.vertex - car.dir, 0, road.length - 1)];
    const segLen = Math.hypot(bx - ax, bz - az) || 1;
    const tx = bx - ((bz - az) / segLen) * LANE_OFFSET * car.dir;
    const tz = bz + ((bx - ax) / segLen) * LANE_OFFSET * car.dir;

    const gx = tx - car.x;
    const gz = tz - car.z;
    const left = Math.hypot(gx, gz);
    if (left < 2.2) {
      if (car.vertex + car.dir < 0 || car.vertex + car.dir >= road.length) {
        car.dir = -car.dir;
      }
      car.vertex = THREE.MathUtils.clamp(car.vertex + car.dir, 0, road.length - 1);
    }

    const desiredYaw = Math.atan2(gx, gz);
    car.yaw += angleTo(car.yaw, desiredYaw) * Math.min(1, dt * 5.5);

    // Check if player or another car is right in front -> brake & honk
    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    const toPx = player.x - car.x;
    const toPz = player.z - car.z;
    const forwardDot = toPx * fx + toPz * fz;
    const sideDist = Math.abs(toPx * fz - toPz * fx);
    // Dynamic safe following distance proportional to speed (prevents highway rear-ending)
    const safeGap = 7.5 + car.speed * 0.45;
    let blocked = forwardDot > 0 && forwardDot < safeGap && sideDist < 2.4;

    if (!blocked) {
      for (const other of this.cars) {
        if (!other.active || other === car) continue;
        const ox = other.x - car.x;
        const oz = other.z - car.z;
        const ofwd = ox * fx + oz * fz;
        const oside = Math.abs(ox * fz - oz * fx);
        if (ofwd > 0 && ofwd < safeGap && oside < 2.2) {
          blocked = true;
          break;
        }
      }
    }

    // Stop at red traffic lights near major Ecuadorian intersections
    if (!blocked && this.isRedLight()) {
      for (let i = 0; i < TRAFFIC_INTERSECTIONS.length; i++) {
        const [ix, iz] = TRAFFIC_INTERSECTIONS[i];
        const rx = ix - car.x;
        const rz = iz - car.z;
        const rfwd = rx * fx + rz * fz;
        if (rfwd > 3 && rfwd < 11 && Math.abs(rx * fz - rz * fx) < 6) {
          blocked = true;
          break;
        }
      }
    }

    if (blocked) {
      car.speed = Math.max(0, car.speed - 18 * dt);
      if (forwardDot > 0 && forwardDot < 10.5 && sideDist < 2.4 && car.honkCooldown <= 0) {
        car.honkCooldown = 4.5;
        this.deps.onHorn?.(car.x, car.z);
        streetVoiceEngine.speakCategory('driver', undefined, { x: car.x, z: car.z }, { x: player.x, z: player.z }, playerYaw, 2000);
      }
    } else {
      car.speed = Math.min(car.maxSpeed * this.speedMult, car.speed + 6.5 * this.speedMult * dt);
    }

    // Light crash detection if player rams a traffic car fast
    const hitRadius = car.kind === 'bus' ? 2.8 : car.kind === 'moto' ? 1.4 : 2.1;
    if (distToPlayer < hitRadius && playerSpeed > 5.5 && car.crashCooldown <= 0) {
      car.crashCooldown = 3.5;
      car.speed = 0;
      this.deps.onCrash?.(1, `¡Choque contra ${KIND_LABEL[car.kind]}!`);
      streetVoiceEngine.speakCategory('driver', undefined, { x: car.x, z: car.z }, { x: player.x, z: player.z }, playerYaw, 800);
    }

    car.x += Math.sin(car.yaw) * car.speed * dt;
    car.z += Math.cos(car.yaw) * car.speed * dt;
    car.y = this.deps.groundY(car.x, car.z);
    const yAhead = this.deps.groundY(car.x + fx * 1.6, car.z + fz * 1.6);
    const targetPitch = THREE.MathUtils.clamp(-Math.atan2(yAhead - car.y, 1.6), -0.35, 0.35);
    car.root.position.set(car.x, car.y, car.z);
    car.root.rotation.y = car.yaw;
    car.root.rotation.x += (targetPitch - car.root.rotation.x) * Math.min(1, dt * 8);
  }
}
