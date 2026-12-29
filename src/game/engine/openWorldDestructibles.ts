import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WORLD_ROADS, WORLD_VENUES } from './openWorldLayout';
import { rectDistance, roadDistance, SEA_LEVEL, terrainHeight } from './openWorldTerrain';

export type DestructibleKind = 'hydrant' | 'cone' | 'trashcan' | 'crate';

const TARGET_PROP_COUNT = 60;
const GRAVITY = 18;
const RESPAWN_DELAY = 45;
const RESPAWN_PLAYER_DIST_SQ = 35 * 35;
const VEHICLE_HIT_RADIUS_SQ = 1.8 * 1.8;
const VEHICLE_MIN_SPEED_SQ = 3.0 * 3.0;
const FOOT_CONE_HIT_RADIUS_SQ = 1.1 * 1.1;
const FOOT_SPRINT_SPEED_SQ = 4.2 * 4.2;
const VERTICAL_HIT_RANGE = 3.5;

const MAX_GEYSERS = 3;
const DROPLETS_PER_GEYSER = 48;
const TOTAL_DROPLETS = MAX_GEYSERS * DROPLETS_PER_GEYSER;
const GEYSER_DURATION = 10.0;
// Peak height H = vy^2 / (2 * g) => sqrt(2 * 18 * 6.5) = 15.297 m/s
const GEYSER_PEAK_VY = 15.3;

const PROP_INTACT = 0;
const PROP_AIRBORNE = 1;
const PROP_SETTLED = 2;

const PROP_KINDS: readonly DestructibleKind[] = ['hydrant', 'cone', 'trashcan', 'crate'];

interface HubAnchor {
  x: number;
  z: number;
  weight: number;
  radius: number;
  cap: number;
}

const ECUADOR_HUBS: readonly HubAnchor[] = [
  // Quito & Sierra Norte
  { x: 0, z: 36, weight: 1.0, radius: 130, cap: 8 },        // Carondelet / Plaza Grande
  { x: 120, z: 20, weight: 0.95, radius: 130, cap: 7 },     // Basílica / Casa Guayasamín
  { x: -90, z: -120, weight: 0.92, radius: 150, cap: 8 },   // Hospital / Bicentenario / Atahualpa
  { x: 100, z: 260, weight: 0.88, radius: 120, cap: 6 },    // Panecillo / Chimbacalle
  { x: 85, z: -260, weight: 0.84, radius: 120, cap: 5 },    // Parque El Arbolito
  { x: -10, z: -500, weight: 0.78, radius: 150, cap: 5 },   // Pusuquí / Mitad del Mundo
  // Guayaquil & Costa
  { x: -620, z: 950, weight: 0.9, radius: 220, cap: 9 },    // Malecón / 9 de Octubre / Las Peñas
  { x: -600, z: 1150, weight: 0.74, radius: 120, cap: 3 },  // Cancha Puerto Sur
  { x: -550, z: -680, weight: 0.7, radius: 120, cap: 3 },   // Esmeraldas / Mataje
  // Sierra Centro & Sur
  { x: -10, z: 1280, weight: 0.84, radius: 150, cap: 5 },   // Cuenca / Parque Calderón
  { x: 110, z: 850, weight: 0.76, radius: 170, cap: 4 },    // Píllaro / Baños
  // Amazonía & Galápagos
  { x: 600, z: -90, weight: 0.72, radius: 120, cap: 3 },    // Lago Agrio
  { x: -1380, z: 300, weight: 0.68, radius: 120, cap: 2 },  // Galápagos
];

interface ColoredPart {
  geo: THREE.BufferGeometry;
  colorHex: number;
  y?: number;
}

function mergeColoredParts(parts: ColoredPart[]): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  const color = new THREE.Color();

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    if (part.y) g.translate(0, part.y, 0);

    color.setHex(part.colorHex);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let v = 0; v < count; v++) {
      colors[v * 3] = color.r;
      colors[v * 3 + 1] = color.g;
      colors[v * 3 + 2] = color.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    prepared.push(g);
  }

  const merged = mergeGeometries(prepared, false);
  for (let i = 0; i < prepared.length; i++) {
    prepared[i].dispose();
  }
  if (!merged) {
    throw new Error('OpenWorldDestructibles: failed to merge prop geometries');
  }
  return merged;
}

interface DestructibleProp {
  kind: DestructibleKind;
  kindIndex: number;
  instanceIndex: number;
  originX: number;
  originY: number;
  originZ: number;
  originYaw: number;
  restOffset: number;
  massFactor: number;
  bounciness: number;
  state: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
  downTimer: number;
}

interface GeyserSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  elapsed: number;
  duration: number;
  spawnOrder: number;
}

interface PropCandidate {
  x: number;
  y: number;
  z: number;
  yaw: number;
  score: number;
  hubIndex: number;
}

interface SharedAssets {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  propGeos: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
  propMats: [
    THREE.MeshStandardMaterial,
    THREE.MeshStandardMaterial,
    THREE.MeshStandardMaterial,
    THREE.MeshStandardMaterial,
  ];
  dropletGeo: THREE.IcosahedronGeometry;
  dropletMat: THREE.MeshStandardMaterial;
  jetCoreGeo: THREE.CylinderGeometry;
  jetCoreMat: THREE.MeshStandardMaterial;
}

const detHash = (a: number, b: number, seed: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453123;
  return s - Math.floor(s);
};

function createSharedAssets(): SharedAssets {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Merged vertex-colored red fire hydrant
  const hBase = new THREE.CylinderGeometry(0.24, 0.27, 0.12, 8);
  const hBody = new THREE.CylinderGeometry(0.18, 0.21, 0.68, 10);
  const hDome = new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const hNozzle = new THREE.CylinderGeometry(0.062, 0.062, 0.48, 8);
  hNozzle.rotateZ(Math.PI * 0.5);
  const hNut = new THREE.CylinderGeometry(0.055, 0.065, 0.09, 6);

  const hydrantGeo = trackGeo(
    mergeColoredParts([
      { geo: hBase, colorHex: 0x262b33, y: 0.06 },
      { geo: hBody, colorHex: 0xd92626, y: 0.46 },
      { geo: hDome, colorHex: 0xd92626, y: 0.78 },
      { geo: hNozzle, colorHex: 0xd4a34a, y: 0.62 },
      { geo: hNut, colorHex: 0xd4a34a, y: 0.99 },
    ]),
  );
  hBase.dispose();
  hBody.dispose();
  hDome.dispose();
  hNozzle.dispose();
  hNut.dispose();

  const hydrantMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0.38 }),
  );

  // 2. Merged vertex-colored orange reflective traffic cone
  const cBase = new THREE.BoxGeometry(0.46, 0.06, 0.46);
  const cBody = new THREE.ConeGeometry(0.185, 0.72, 10);
  const cBand = new THREE.CylinderGeometry(0.082, 0.122, 0.16, 10);

  const coneGeo = trackGeo(
    mergeColoredParts([
      { geo: cBase, colorHex: 0x1e2229, y: 0.03 },
      { geo: cBody, colorHex: 0xff5a12, y: 0.42 },
      { geo: cBand, colorHex: 0xf8fafc, y: 0.52 },
    ]),
  );
  cBase.dispose();
  cBody.dispose();
  cBand.dispose();

  const coneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.44, metalness: 0.08 }),
  );

  // 3. Merged vertex-colored municipal street trash can
  const tBody = new THREE.CylinderGeometry(0.27, 0.23, 0.84, 10);
  const tRim = new THREE.CylinderGeometry(0.295, 0.295, 0.08, 10);
  const tInner = new THREE.CylinderGeometry(0.22, 0.22, 0.04, 10);

  const trashGeo = trackGeo(
    mergeColoredParts([
      { geo: tBody, colorHex: 0x2a4d3f, y: 0.42 },
      { geo: tRim, colorHex: 0x738290, y: 0.85 },
      { geo: tInner, colorHex: 0x111827, y: 0.86 },
    ]),
  );
  tBody.dispose();
  tRim.dispose();
  tInner.dispose();

  const trashMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.52, metalness: 0.36 }),
  );

  // 4. Merged vertex-colored market wooden crate
  const crBody = new THREE.BoxGeometry(0.74, 0.62, 0.74);
  const crBand = new THREE.BoxGeometry(0.79, 0.11, 0.79);

  const crateGeo = trackGeo(
    mergeColoredParts([
      { geo: crBody, colorHex: 0xa67646, y: 0.32 },
      { geo: crBand, colorHex: 0x6f4725, y: 0.07 },
      { geo: crBand, colorHex: 0x6f4725, y: 0.57 },
    ]),
  );
  crBody.dispose();
  crBand.dispose();

  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.84, metalness: 0.02 }),
  );

  // Pooled hydrant geyser water droplets & pressurized spray core
  const dropletGeo = trackGeo(new THREE.IcosahedronGeometry(0.115, 0));
  const dropletMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.32,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );

  const jetCoreGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.09, 1.0, 8, 1, true));
  jetCoreGeo.translate(0, 0.5, 0);
  const jetCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0fbff,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.4,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  return {
    geometries,
    materials,
    propGeos: [hydrantGeo, coneGeo, trashGeo, crateGeo],
    propMats: [hydrantMat, coneMat, trashMat, crateMat],
    dropletGeo,
    dropletMat,
    jetCoreGeo,
    jetCoreMat,
  };
}

function isOutsideVenues(x: number, z: number): boolean {
  for (let i = 0; i < WORLD_VENUES.length; i++) {
    if (rectDistance(x, z, WORLD_VENUES[i], 2.5) === 0) return false;
  }
  return true;
}

function generatePropCandidates(): PropCandidate[] {
  const candidates: PropCandidate[] = [];

  for (let r = 0; r < WORLD_ROADS.length; r++) {
    const road = WORLD_ROADS[r];
    for (let s = 1; s < road.length; s++) {
      const ax = road[s - 1][0];
      const az = road[s - 1][1];
      const bx = road[s][0];
      const bz = road[s][1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 14) continue;

      const nx = -dz / len;
      const nz = dx / len;
      const yaw = Math.atan2(dx, dz);
      const steps = Math.max(1, Math.floor(len / 18));

      for (let i = 0; i <= steps; i++) {
        const t = (i + 0.5) / (steps + 1);
        const sx = ax + dx * t;
        const sz = az + dz * t;

        for (let side = -1; side <= 1; side += 2) {
          const offset = 8.4 + detHash(sx, sz, r * 17 + s * 5 + side) * 2.4;
          const x = sx + nx * side * offset;
          const z = sz + nz * side * offset;

          const rd = roadDistance(x, z);
          if (rd < 7.6 || rd > 12.0) continue;

          const y = terrainHeight(x, z);
          if (y <= SEA_LEVEL + 0.5) continue;

          if (!isOutsideVenues(x, z)) continue;

          let bestScore = 0.05;
          let bestHub = -1;
          for (let h = 0; h < ECUADOR_HUBS.length; h++) {
            const hub = ECUADOR_HUBS[h];
            const dist = Math.hypot(x - hub.x, z - hub.z);
            if (dist < hub.radius) {
              const score = hub.weight * (0.35 + 0.65 * (1 - dist / hub.radius));
              if (score > bestScore) {
                bestScore = score;
                bestHub = h;
              }
            }
          }

          // Deterministic jitter so props spread naturally along sidewalks
          const jitter = detHash(x, z, 31) * 0.14;
          candidates.push({
            x,
            y,
            z,
            yaw: yaw + (detHash(x, z, 53) - 0.5) * 0.35,
            score: bestScore + jitter,
            hubIndex: bestHub,
          });
        }
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

function selectPropPlacements(): PropCandidate[] {
  const candidates = generatePropCandidates();
  const chosen: PropCandidate[] = [];
  const hubCounts = new Int32Array(ECUADOR_HUBS.length);

  const tryPick = (minSpacing: number, respectCaps: boolean): void => {
    const minSpacingSq = minSpacing * minSpacing;
    for (let i = 0; i < candidates.length && chosen.length < TARGET_PROP_COUNT; i++) {
      const c = candidates[i];
      if (respectCaps && c.hubIndex >= 0 && hubCounts[c.hubIndex] >= ECUADOR_HUBS[c.hubIndex].cap) {
        continue;
      }
      let tooClose = false;
      for (let j = 0; j < chosen.length; j++) {
        const dx = c.x - chosen[j].x;
        const dz = c.z - chosen[j].z;
        if (dx * dx + dz * dz < minSpacingSq) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      chosen.push(c);
      if (c.hubIndex >= 0) hubCounts[c.hubIndex]++;
    }
  };

  tryPick(18, true);
  if (chosen.length < TARGET_PROP_COUNT) tryPick(11, false);
  return chosen;
}

export class OpenWorldDestructibles {
  readonly group = new THREE.Group();

  private readonly assets: SharedAssets;
  private readonly props: DestructibleProp[] = [];
  private readonly propMeshes: THREE.InstancedMesh[] = [];
  private readonly geysers: GeyserSlot[] = [];
  private readonly dropletMesh: THREE.InstancedMesh;
  private readonly jetCoreMesh: THREE.InstancedMesh;

  // Flat typed-array pools for zero-allocation droplet simulation
  private readonly dropX = new Float32Array(TOTAL_DROPLETS);
  private readonly dropY = new Float32Array(TOTAL_DROPLETS);
  private readonly dropZ = new Float32Array(TOTAL_DROPLETS);
  private readonly dropVx = new Float32Array(TOTAL_DROPLETS);
  private readonly dropVy = new Float32Array(TOTAL_DROPLETS);
  private readonly dropVz = new Float32Array(TOTAL_DROPLETS);
  private readonly dropAge = new Float32Array(TOTAL_DROPLETS);
  private readonly dropLife = new Float32Array(TOTAL_DROPLETS);
  private readonly dropSize = new Float32Array(TOTAL_DROPLETS);

  // Scratch math objects reused every frame (zero heap allocations in update)
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3(1, 1, 1);
  private readonly tmpColor = new THREE.Color();
  private readonly dirtyKinds: [boolean, boolean, boolean, boolean] = [false, false, false, false];

  private geyserCounter = 0;
  private activeGeyserCount = 0;
  private rngState = 0x51a7c3d9;

  constructor(scene: THREE.Scene) {
    this.group.name = 'OpenWorldDestructibles';
    this.assets = createSharedAssets();

    // Place ~60 roadside destructible props across 4 InstancedMeshes (1 per kind)
    const placements = selectPropPlacements();
    const kindCounts = [0, 0, 0, 0];
    for (let i = 0; i < placements.length; i++) {
      kindCounts[i % PROP_KINDS.length]++;
    }

    for (let k = 0; k < PROP_KINDS.length; k++) {
      const count = Math.max(1, kindCounts[k]);
      const inst = new THREE.InstancedMesh(this.assets.propGeos[k], this.assets.propMats[k], count);
      inst.frustumCulled = false;
      // Only hydrants (0) and trashcans (2) cast shadows; cones (1) and crates (3) skip shadow pass
      inst.castShadow = k === 0 || k === 2;
      if (kindCounts[k] === 0) {
        inst.visible = false;
      }
      this.propMeshes.push(inst);
      this.group.add(inst);
    }

    const kindCursor = [0, 0, 0, 0];
    this.tmpScale.set(1, 1, 1);

    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const kindIndex = i % PROP_KINDS.length;
      const kind = PROP_KINDS[kindIndex];
      const instanceIndex = kindCursor[kindIndex]++;

      this.tmpPos.set(p.x, p.y, p.z);
      this.tmpEuler.set(0, p.yaw, 0);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.propMeshes[kindIndex].setMatrixAt(instanceIndex, this.tmpMatrix);

      const restOffset = kind === 'crate' ? 0.34 : kind === 'trashcan' ? 0.27 : kind === 'hydrant' ? 0.22 : 0.18;
      const massFactor = kind === 'cone' ? 1.32 : kind === 'crate' ? 1.15 : kind === 'trashcan' ? 0.98 : 0.86;
      const bounciness = kind === 'cone' ? 0.46 : kind === 'trashcan' ? 0.42 : kind === 'crate' ? 0.34 : 0.3;

      this.props.push({
        kind,
        kindIndex,
        instanceIndex,
        originX: p.x,
        originY: p.y,
        originZ: p.z,
        originYaw: p.yaw,
        restOffset,
        massFactor,
        bounciness,
        state: PROP_INTACT,
        x: p.x,
        y: p.y,
        z: p.z,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: p.yaw,
        rz: 0,
        avx: 0,
        avy: 0,
        avz: 0,
        downTimer: 0,
      });
    }

    for (let k = 0; k < this.propMeshes.length; k++) {
      this.propMeshes[k].instanceMatrix.needsUpdate = true;
    }

    // Pre-allocate pooled 3D hydrant water geysers
    this.dropletMesh = new THREE.InstancedMesh(this.assets.dropletGeo, this.assets.dropletMat, TOTAL_DROPLETS);
    this.dropletMesh.frustumCulled = false;
    this.dropletMesh.visible = false;

    this.jetCoreMesh = new THREE.InstancedMesh(this.assets.jetCoreGeo, this.assets.jetCoreMat, MAX_GEYSERS);
    this.jetCoreMesh.frustumCulled = false;
    this.jetCoreMesh.visible = false;

    this.tmpPos.set(0, -9999, 0);
    this.tmpQuat.identity();
    this.tmpScale.set(0, 0, 0);
    this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);

    const cyan = new THREE.Color(0x67e8f9);
    for (let i = 0; i < TOTAL_DROPLETS; i++) {
      this.dropletMesh.setMatrixAt(i, this.tmpMatrix);
      // Tint droplets between crisp frothy white and bright cyan
      const mix = (i % 7) / 6;
      this.tmpColor.setHex(0xffffff).lerp(cyan, mix * 0.75);
      this.dropletMesh.setColorAt(i, this.tmpColor);
    }
    this.dropletMesh.instanceMatrix.needsUpdate = true;
    if (this.dropletMesh.instanceColor) this.dropletMesh.instanceColor.needsUpdate = true;

    for (let g = 0; g < MAX_GEYSERS; g++) {
      this.jetCoreMesh.setMatrixAt(g, this.tmpMatrix);
      this.geysers.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        elapsed: 0,
        duration: GEYSER_DURATION,
        spawnOrder: 0,
      });
    }
    this.jetCoreMesh.instanceMatrix.needsUpdate = true;

    this.group.add(this.dropletMesh, this.jetCoreMesh);
    scene.add(this.group);
  }

  private nextRand(): number {
    // Fast xorshift32 PRNG (zero allocations)
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x;
    return ((x >>> 0) & 0x7fffffff) / 0x80000000;
  }

  private resetDroplet(idx: number, gx: number, gy: number, gz: number, pressure: number, stagger: boolean): void {
    const angle = this.nextRand() * Math.PI * 2;
    const radialSpeed = (0.45 + this.nextRand() * 1.95) * (0.4 + 0.6 * pressure);
    const vy = GEYSER_PEAK_VY * (0.86 + this.nextRand() * 0.16) * pressure;
    const life = 1.45 + this.nextRand() * 0.5;

    this.dropVx[idx] = Math.cos(angle) * radialSpeed;
    this.dropVy[idx] = vy;
    this.dropVz[idx] = Math.sin(angle) * radialSpeed;
    this.dropLife[idx] = life;
    this.dropSize[idx] = 0.65 + this.nextRand() * 0.85;

    if (stagger) {
      const age = this.nextRand() * 0.35;
      this.dropAge[idx] = age;
      this.dropX[idx] = gx + this.dropVx[idx] * age;
      this.dropY[idx] = gy + 0.14 + vy * age - 0.5 * GRAVITY * age * age;
      this.dropZ[idx] = gz + this.dropVz[idx] * age;
      this.dropVy[idx] = vy - GRAVITY * age;
    } else {
      this.dropAge[idx] = 0;
      this.dropX[idx] = gx + (this.nextRand() - 0.5) * 0.12;
      this.dropY[idx] = gy + 0.14;
      this.dropZ[idx] = gz + (this.nextRand() - 0.5) * 0.12;
    }
  }

  private triggerGeyser(x: number, y: number, z: number): void {
    let slotIndex = -1;
    let oldestOrder = Infinity;
    let oldestIndex = 0;

    for (let i = 0; i < MAX_GEYSERS; i++) {
      if (!this.geysers[i].active) {
        slotIndex = i;
        break;
      }
      if (this.geysers[i].spawnOrder < oldestOrder) {
        oldestOrder = this.geysers[i].spawnOrder;
        oldestIndex = i;
      }
    }
    if (slotIndex === -1) slotIndex = oldestIndex;

    const slot = this.geysers[slotIndex];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.elapsed = 0;
    slot.duration = GEYSER_DURATION;
    slot.spawnOrder = ++this.geyserCounter;

    const base = slotIndex * DROPLETS_PER_GEYSER;
    for (let d = 0; d < DROPLETS_PER_GEYSER; d++) {
      this.resetDroplet(base + d, x, y, z, 1.0, true);
    }

    this.dropletMesh.visible = true;
    this.jetCoreMesh.visible = true;
  }

  private launchProp(prop: DestructibleProp, px: number, pz: number, vx: number, vz: number, speed: number): void {
    const dx = prop.x - px;
    const dz = prop.z - pz;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;

    const impact = Math.min(26, Math.max(5.5, speed * 1.15)) * prop.massFactor;
    const dirX = speed > 0.5 ? (vx / speed) * 0.65 + nx * 0.35 : nx;
    const dirZ = speed > 0.5 ? (vz / speed) * 0.65 + nz * 0.35 : nz;
    const norm = Math.hypot(dirX, dirZ) || 1;

    prop.state = PROP_AIRBORNE;
    prop.downTimer = 0;
    prop.vx = (dirX / norm) * impact + (this.nextRand() - 0.5) * 2.4;
    prop.vz = (dirZ / norm) * impact + (this.nextRand() - 0.5) * 2.4;
    prop.vy = (4.8 + Math.min(6.2, speed * 0.28)) * prop.massFactor + this.nextRand() * 1.6;

    const spin = 6 + Math.min(10, speed * 0.45);
    prop.avx = (this.nextRand() - 0.5) * 2 * spin;
    prop.avy = (this.nextRand() - 0.5) * 2 * spin;
    prop.avz = (this.nextRand() - 0.5) * 2 * spin;
  }

  update(
    dt: number,
    px: number,
    py: number,
    pz: number,
    vx: number,
    vz: number,
    inVehicle: boolean,
    onHit?: (kind: DestructibleKind, x: number, z: number) => void,
  ): void {
    const step = dt > 0.05 ? 0.05 : dt < 0 ? 0 : dt;
    if (step === 0) return;

    const speedSq = vx * vx + vz * vz;
    const canVehicleHit = inVehicle && speedSq > VEHICLE_MIN_SPEED_SQ;
    const canFootHit = !inVehicle && speedSq > FOOT_SPRINT_SPEED_SQ;
    const speed = canVehicleHit || canFootHit ? Math.sqrt(speedSq) : 0;

    this.dirtyKinds[0] = false;
    this.dirtyKinds[1] = false;
    this.dirtyKinds[2] = false;
    this.dirtyKinds[3] = false;
    this.tmpScale.set(1, 1, 1);

    // 1. Update destructible props (proximity hit, 3D ballistic physics, respawn)
    for (let i = 0; i < this.props.length; i++) {
      const prop = this.props[i];

      if (prop.state === PROP_INTACT) {
        if (!canVehicleHit && !(canFootHit && prop.kind === 'cone')) continue;
        if (Math.abs(py - prop.originY) > VERTICAL_HIT_RANGE) continue;

        const dx = prop.x - px;
        const dz = prop.z - pz;
        const distSq = dx * dx + dz * dz;
        const hitRadiusSq = canVehicleHit ? VEHICLE_HIT_RADIUS_SQ : FOOT_CONE_HIT_RADIUS_SQ;

        if (distSq < hitRadiusSq) {
          this.launchProp(prop, px, pz, vx, vz, speed);
          if (prop.kind === 'hydrant') {
            this.triggerGeyser(prop.originX, prop.originY, prop.originZ);
          }
          onHit?.(prop.kind, prop.originX, prop.originZ);
        }
        continue;
      }

      prop.downTimer += step;

      if (prop.state === PROP_AIRBORNE) {
        prop.vy -= GRAVITY * step;
        prop.x += prop.vx * step;
        prop.y += prop.vy * step;
        prop.z += prop.vz * step;

        prop.rx += prop.avx * step;
        prop.ry += prop.avy * step;
        prop.rz += prop.avz * step;

        const groundY = terrainHeight(prop.x, prop.z) + prop.restOffset;
        if (prop.y <= groundY) {
          prop.y = groundY;
          if (prop.vy < -1.4) {
            prop.vy = -prop.vy * prop.bounciness;
            prop.vx *= 0.62;
            prop.vz *= 0.62;
            prop.avx *= 0.55;
            prop.avy *= 0.55;
            prop.avz *= 0.55;
          } else {
            prop.vy = 0;
            prop.vx *= 0.72;
            prop.vz *= 0.72;
            prop.avx *= 0.6;
            prop.avy *= 0.6;
            prop.avz *= 0.6;
            if (prop.vx * prop.vx + prop.vz * prop.vz < 0.08) {
              prop.vx = 0;
              prop.vz = 0;
              prop.avx = 0;
              prop.avy = 0;
              prop.avz = 0;
              prop.state = PROP_SETTLED;
            }
          }
        }

        this.tmpPos.set(prop.x, prop.y, prop.z);
        this.tmpEuler.set(prop.rx, prop.ry, prop.rz);
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.propMeshes[prop.kindIndex].setMatrixAt(prop.instanceIndex, this.tmpMatrix);
        this.dirtyKinds[prop.kindIndex] = true;
      }

      // Respawn upright after 45s once the player is far away (> 35m)
      if (prop.downTimer >= RESPAWN_DELAY) {
        const odx = prop.originX - px;
        const odz = prop.originZ - pz;
        if (odx * odx + odz * odz > RESPAWN_PLAYER_DIST_SQ) {
          prop.state = PROP_INTACT;
          prop.downTimer = 0;
          prop.x = prop.originX;
          prop.y = prop.originY;
          prop.z = prop.originZ;
          prop.vx = 0;
          prop.vy = 0;
          prop.vz = 0;
          prop.rx = 0;
          prop.ry = prop.originYaw;
          prop.rz = 0;
          prop.avx = 0;
          prop.avy = 0;
          prop.avz = 0;

          this.tmpPos.set(prop.originX, prop.originY, prop.originZ);
          this.tmpEuler.set(0, prop.originYaw, 0);
          this.tmpQuat.setFromEuler(this.tmpEuler);
          this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
          this.propMeshes[prop.kindIndex].setMatrixAt(prop.instanceIndex, this.tmpMatrix);
          this.dirtyKinds[prop.kindIndex] = true;
        }
      }
    }

    for (let k = 0; k < this.propMeshes.length; k++) {
      if (this.dirtyKinds[k]) {
        this.propMeshes[k].instanceMatrix.needsUpdate = true;
      }
    }

    // 2. Update pooled 3D fire hydrant water geysers
    let activeCount = 0;
    let matrixDirty = false;
    this.tmpQuat.identity();

    for (let g = 0; g < MAX_GEYSERS; g++) {
      const slot = this.geysers[g];
      if (!slot.active) continue;

      slot.elapsed += step;
      const base = g * DROPLETS_PER_GEYSER;
      matrixDirty = true;

      if (slot.elapsed >= slot.duration) {
        slot.active = false;
        this.tmpPos.set(0, -9999, 0);
        this.tmpScale.set(0, 0, 0);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        for (let d = 0; d < DROPLETS_PER_GEYSER; d++) {
          this.dropletMesh.setMatrixAt(base + d, this.tmpMatrix);
        }
        this.jetCoreMesh.setMatrixAt(g, this.tmpMatrix);
        continue;
      }

      activeCount++;

      // Smooth ramp-up at burst start and pressure fade during final 1.6s
      const rampIn = slot.elapsed < 0.2 ? slot.elapsed / 0.2 : 1.0;
      const remaining = slot.duration - slot.elapsed;
      const rampOut = remaining < 1.6 ? remaining / 1.6 : 1.0;
      const pressure = rampIn * rampOut;

      // Update pressurized core spray column right above the sheared hydrant pipe
      const coreHeight = Math.max(0.01, (3.4 + Math.sin(slot.elapsed * 26 + g) * 0.35) * pressure);
      const coreRadius = (0.85 + Math.sin(slot.elapsed * 19 + g * 2) * 0.12) * Math.sqrt(pressure);
      this.tmpPos.set(slot.x, slot.y + 0.08, slot.z);
      this.tmpScale.set(coreRadius, coreHeight, coreRadius);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.jetCoreMesh.setMatrixAt(g, this.tmpMatrix);

      // Update 48 parabolic water droplets for this geyser
      for (let d = 0; d < DROPLETS_PER_GEYSER; d++) {
        const idx = base + d;
        const age = this.dropAge[idx] + step;
        const life = this.dropLife[idx];

        let x = this.dropX[idx] + this.dropVx[idx] * step;
        let vy = this.dropVy[idx] - GRAVITY * step;
        let y = this.dropY[idx] + vy * step;
        let z = this.dropZ[idx] + this.dropVz[idx] * step;

        if (age >= life || y < slot.y) {
          if (remaining > 0.45) {
            this.resetDroplet(idx, slot.x, slot.y, slot.z, Math.max(0.25, pressure), false);
            x = this.dropX[idx];
            y = this.dropY[idx];
            z = this.dropZ[idx];
            vy = this.dropVy[idx];
          } else {
            this.dropAge[idx] = life;
            this.tmpPos.set(0, -9999, 0);
            this.tmpScale.set(0, 0, 0);
            this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
            this.dropletMesh.setMatrixAt(idx, this.tmpMatrix);
            continue;
          }
        } else {
          this.dropAge[idx] = age;
          this.dropX[idx] = x;
          this.dropY[idx] = y;
          this.dropZ[idx] = z;
          this.dropVy[idx] = vy;
        }

        const lifeFrac = 1 - this.dropAge[idx] / this.dropLife[idx];
        const s = this.dropSize[idx] * (0.45 + 0.75 * lifeFrac) * (0.5 + 0.5 * pressure);
        const stretchY = s * (1.0 + Math.min(2.6, Math.abs(vy) * 0.14));

        this.tmpPos.set(x, y, z);
        this.tmpScale.set(s, stretchY, s);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.dropletMesh.setMatrixAt(idx, this.tmpMatrix);
      }
    }

    this.activeGeyserCount = activeCount;
    if (matrixDirty) {
      this.dropletMesh.instanceMatrix.needsUpdate = true;
      this.jetCoreMesh.instanceMatrix.needsUpdate = true;
    }
    if (activeCount === 0 && this.dropletMesh.visible) {
      this.dropletMesh.visible = false;
      this.jetCoreMesh.visible = false;
    }
  }

  getPropCount(): number {
    return this.props.length;
  }

  getActiveGeyserCount(): number {
    return this.activeGeyserCount;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (let k = 0; k < this.propMeshes.length; k++) {
      this.propMeshes[k].dispose();
    }
    this.dropletMesh.dispose();
    this.jetCoreMesh.dispose();
    for (let i = 0; i < this.assets.geometries.length; i++) {
      this.assets.geometries[i].dispose();
    }
    for (let i = 0; i < this.assets.materials.length; i++) {
      this.assets.materials[i].dispose();
    }
    this.props.length = 0;
    this.propMeshes.length = 0;
    this.geysers.length = 0;
    this.activeGeyserCount = 0;
  }
}
