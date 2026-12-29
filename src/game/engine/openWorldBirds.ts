import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLAND, WORLD_VENUES, coastX } from './openWorldLayout';
import { terrainHeight } from './openWorldTerrain';

const LOW_POWER =
  typeof window !== 'undefined' &&
  ((typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
    (typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4));

const PIGEON_COUNT = LOW_POWER ? 10 : 20;
const CONDOR_COUNT = LOW_POWER ? 3 : 5;
const SEAGULL_COUNT = LOW_POWER ? 5 : 10;

const PIGEON_CULL_DIST_SQ = 95 * 95;
const CONDOR_CULL_DIST_SQ = 260 * 260;
const SEAGULL_CULL_DIST_SQ = 220 * 220;

const PIGEON_STARTLE_SPEED = 2.5;
const PIGEON_STARTLE_DIST_SQ = 8 * 8;
const PIGEON_HONK_DIST_SQ = 18 * 18;
const PIGEON_FLOCK_CASCADE_DIST_SQ = 16 * 16;
const PIGEON_VERTICAL_RANGE = 10;

type PigeonState = 'ground' | 'takeoff' | 'circling' | 'landing';

interface ColoredPart {
  geo: THREE.BufferGeometry;
  colorHex: number;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}

function mergeColoredParts(parts: ColoredPart[]): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  const color = new THREE.Color();
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scl = new THREE.Vector3();

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();

    if (part.pos || part.rot || part.scale) {
      pos.set(part.pos ? part.pos[0] : 0, part.pos ? part.pos[1] : 0, part.pos ? part.pos[2] : 0);
      euler.set(part.rot ? part.rot[0] : 0, part.rot ? part.rot[1] : 0, part.rot ? part.rot[2] : 0);
      quat.setFromEuler(euler);
      scl.set(part.scale ? part.scale[0] : 1, part.scale ? part.scale[1] : 1, part.scale ? part.scale[2] : 1);
      mat.compose(pos, quat, scl);
      g.applyMatrix4(mat);
    }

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
    throw new Error('OpenWorldBirds: failed to merge vertex-colored geometries');
  }
  return merged;
}

interface PigeonAgent {
  scale: number;
  state: PigeonState;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  groundY: number;
  // Ground waddle & peck state
  targetX: number;
  targetZ: number;
  waddleTimer: number;
  peckTimer: number;
  peckDuration: number;
  // Flight / startle state
  stateTimer: number;
  circleDuration: number;
  orbitAngle: number;
  orbitRadius: number;
  orbitSpeed: number;
  orbitDir: number;
  cruiseAlt: number;
  flapPhase: number;
  flapFreq: number;
  reactionDelay: number;
  // Landing state
  landStartX: number;
  landStartY: number;
  landStartZ: number;
  landX: number;
  landY: number;
  landZ: number;
  landDuration: number;
}

interface CondorAgent {
  scale: number;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  altAmp: number;
  altFreq: number;
  startAngle: number;
  angularSpeed: number;
  phase: number;
  flapCycle: number;
  flapPeriod: number;
  bankAngle: number;
  visible: boolean;
}

interface SeagullAgent {
  scale: number;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  altAmp: number;
  startAngle: number;
  angularSpeed: number;
  figureEight: boolean;
  phase: number;
  flapPeriod: number;
  bankAngle: number;
  visible: boolean;
}

interface SharedAssets {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  birdMat: THREE.MeshLambertMaterial;
  pigeonBodyGeo: THREE.BufferGeometry;
  pigeonWingLGeo: THREE.BufferGeometry;
  pigeonWingRGeo: THREE.BufferGeometry;
  condorBodyGeo: THREE.BufferGeometry;
  condorWingLGeo: THREE.BufferGeometry;
  condorWingRGeo: THREE.BufferGeometry;
  gullBodyGeo: THREE.BufferGeometry;
  gullWingLGeo: THREE.BufferGeometry;
  gullWingRGeo: THREE.BufferGeometry;
}

const seededRandom = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
};

const wrapAngle = (a: number): number => {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
};

const lerpAngle = (a: number, b: number, t: number): number => a + wrapAngle(b - a) * t;

const smoothstep = (t: number): number => {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return k * k * (3 - 2 * k);
};

export class OpenWorldBirds {
  readonly group = new THREE.Group();

  private readonly assets: SharedAssets;
  private readonly pigeons: PigeonAgent[] = [];
  private readonly condors: CondorAgent[] = [];
  private readonly seagulls: SeagullAgent[] = [];

  // 9 InstancedMeshes total (3 per species: merged body + merged wingL + merged wingR)
  private readonly pigeonBodyMesh: THREE.InstancedMesh;
  private readonly pigeonWingLMesh: THREE.InstancedMesh;
  private readonly pigeonWingRMesh: THREE.InstancedMesh;

  private readonly condorBodyMesh: THREE.InstancedMesh;
  private readonly condorWingLMesh: THREE.InstancedMesh;
  private readonly condorWingRMesh: THREE.InstancedMesh;

  private readonly gullBodyMesh: THREE.InstancedMesh;
  private readonly gullWingLMesh: THREE.InstancedMesh;
  private readonly gullWingRMesh: THREE.InstancedMesh;

  private readonly plazaCenterX: number;
  private readonly plazaCenterZ: number;
  private readonly rand = seededRandom(18090810);
  private readonly tmpSpot = { x: 0, z: 0 };

  // Scratch math objects reused every frame (zero heap allocations in update)
  private readonly zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpRootMat = new THREE.Matrix4();
  private readonly tmpLocalMat = new THREE.Matrix4();
  private readonly tmpBodyMat = new THREE.Matrix4();
  private readonly tmpWingMat = new THREE.Matrix4();
  private readonly tmpColor = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.group.name = 'OpenWorldBirds';

    const carondelet = WORLD_VENUES.find((v) => v.id === 'carondelet');
    this.plazaCenterX = carondelet ? carondelet.x : 0;
    this.plazaCenterZ = carondelet ? carondelet.z + 8 : 8;

    this.assets = this.createSharedAssets();

    const makeInstanced = (geo: THREE.BufferGeometry, count: number): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geo, this.assets.birdMat, count);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };

    this.pigeonBodyMesh = makeInstanced(this.assets.pigeonBodyGeo, PIGEON_COUNT);
    this.pigeonWingLMesh = makeInstanced(this.assets.pigeonWingLGeo, PIGEON_COUNT);
    this.pigeonWingRMesh = makeInstanced(this.assets.pigeonWingRGeo, PIGEON_COUNT);

    this.condorBodyMesh = makeInstanced(this.assets.condorBodyGeo, CONDOR_COUNT);
    this.condorWingLMesh = makeInstanced(this.assets.condorWingLGeo, CONDOR_COUNT);
    this.condorWingRMesh = makeInstanced(this.assets.condorWingRGeo, CONDOR_COUNT);

    this.gullBodyMesh = makeInstanced(this.assets.gullBodyGeo, SEAGULL_COUNT);
    this.gullWingLMesh = makeInstanced(this.assets.gullWingLGeo, SEAGULL_COUNT);
    this.gullWingRMesh = makeInstanced(this.assets.gullWingRGeo, SEAGULL_COUNT);

    this.spawnPigeons();
    this.spawnCondors();
    this.spawnSeagulls();

    scene.add(this.group);
  }

  private createSharedAssets(): SharedAssets {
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

    // Single shared vertex-colored lightweight material for all birds
    const birdMat = trackMat(
      new THREE.MeshLambertMaterial({
        color: 0xffffff,
        vertexColors: true,
        flatShading: true,
      }),
    );

    // --- Pigeon merged vertex-colored geometries (torso+neck+head+beak+tail, wingL, wingR) ---
    const pBody = new THREE.SphereGeometry(0.11, 7, 5);
    pBody.scale(0.88, 0.84, 1.45);
    const pNeck = new THREE.CylinderGeometry(0.055, 0.075, 0.09, 6);
    const pHead = new THREE.SphereGeometry(0.058, 6, 5);
    const pBeak = new THREE.ConeGeometry(0.018, 0.06, 4);
    pBeak.rotateX(Math.PI / 2);
    const pTail = new THREE.BoxGeometry(0.11, 0.016, 0.16);
    const pWingInner = new THREE.BoxGeometry(0.18, 0.016, 0.14);
    const pWingOuter = new THREE.BoxGeometry(0.16, 0.014, 0.11);

    const pigeonBodyGeo = trackGeo(
      mergeColoredParts([
        { geo: pBody, colorHex: 0x828e9c },
        { geo: pNeck, colorHex: 0x2f6c68, pos: [0, 0.07, 0.11], rot: [0.25, 0, 0] },
        { geo: pHead, colorHex: 0x828e9c, pos: [0, 0.13, 0.13] },
        { geo: pBeak, colorHex: 0xd99b52, pos: [0, 0.125, 0.195] },
        { geo: pTail, colorHex: 0x3b424d, pos: [0, -0.01, -0.2], rot: [-0.14, 0, 0] },
      ]),
    );

    const buildPigeonWingGeo = (side: 1 | -1): THREE.BufferGeometry =>
      trackGeo(
        mergeColoredParts([
          { geo: pWingInner, colorHex: 0x828e9c, pos: [side * 0.09, 0, -0.01] },
          { geo: pWingOuter, colorHex: 0x3b424d, pos: [side * 0.24, 0, -0.03], rot: [0, -side * 0.14, 0] },
        ]),
      );

    const pigeonWingLGeo = buildPigeonWingGeo(1);
    const pigeonWingRGeo = buildPigeonWingGeo(-1);

    pBody.dispose();
    pNeck.dispose();
    pHead.dispose();
    pBeak.dispose();
    pTail.dispose();
    pWingInner.dispose();
    pWingOuter.dispose();

    // --- Andean Condor merged vertex-colored geometries ---
    const cBody = new THREE.SphereGeometry(0.32, 8, 6);
    cBody.scale(0.9, 0.78, 2.05);
    const cRuff = new THREE.TorusGeometry(0.21, 0.085, 5, 8);
    const cHead = new THREE.SphereGeometry(0.14, 6, 5);
    cHead.scale(0.85, 0.9, 1.25);
    const cBeak = new THREE.ConeGeometry(0.055, 0.18, 4);
    cBeak.rotateX(Math.PI / 2);
    const cTail = new THREE.BoxGeometry(0.62, 0.04, 0.65);
    const cWingInner = new THREE.BoxGeometry(1.05, 0.055, 0.68);
    const cWingPatch = new THREE.BoxGeometry(0.88, 0.062, 0.24);
    const cWingOuter = new THREE.BoxGeometry(0.82, 0.04, 0.52);

    const condorBodyGeo = trackGeo(
      mergeColoredParts([
        { geo: cBody, colorHex: 0x16181d },
        { geo: cRuff, colorHex: 0xf1f5f9, pos: [0, 0.04, 0.52] },
        { geo: cHead, colorHex: 0x8f5650, pos: [0, 0.05, 0.74] },
        { geo: cBeak, colorHex: 0x16181d, pos: [0, 0.02, 0.92], rot: [0.22, 0, 0] },
        { geo: cTail, colorHex: 0x16181d, pos: [0, 0.01, -0.78] },
      ]),
    );

    const buildCondorWingGeo = (side: 1 | -1): THREE.BufferGeometry =>
      trackGeo(
        mergeColoredParts([
          { geo: cWingInner, colorHex: 0x16181d, pos: [side * 0.52, 0, 0] },
          { geo: cWingPatch, colorHex: 0xf1f5f9, pos: [side * 0.54, 0.018, -0.14] },
          {
            geo: cWingOuter,
            colorHex: 0x16181d,
            pos: [side * 1.38, 0.04, -0.06],
            rot: [0, -side * 0.08, side * 0.1],
          },
        ]),
      );

    const condorWingLGeo = buildCondorWingGeo(1);
    const condorWingRGeo = buildCondorWingGeo(-1);

    cBody.dispose();
    cRuff.dispose();
    cHead.dispose();
    cBeak.dispose();
    cTail.dispose();
    cWingInner.dispose();
    cWingPatch.dispose();
    cWingOuter.dispose();

    // --- Seagull merged vertex-colored geometries ---
    const gBody = new THREE.SphereGeometry(0.12, 7, 5);
    gBody.scale(0.82, 0.76, 1.85);
    const gHead = new THREE.SphereGeometry(0.075, 6, 5);
    const gBeak = new THREE.ConeGeometry(0.022, 0.095, 4);
    gBeak.rotateX(Math.PI / 2);
    const gTail = new THREE.BoxGeometry(0.18, 0.02, 0.22);
    const gWingInner = new THREE.BoxGeometry(0.34, 0.022, 0.2);
    const gWingOuter = new THREE.BoxGeometry(0.32, 0.018, 0.13);

    const gullBodyGeo = trackGeo(
      mergeColoredParts([
        { geo: gBody, colorHex: 0xf8fafc },
        { geo: gHead, colorHex: 0xf8fafc, pos: [0, 0.05, 0.21] },
        { geo: gBeak, colorHex: 0xeab308, pos: [0, 0.04, 0.31] },
        { geo: gTail, colorHex: 0xf8fafc, pos: [0, 0.01, -0.26] },
      ]),
    );

    const buildGullWingGeo = (side: 1 | -1): THREE.BufferGeometry =>
      trackGeo(
        mergeColoredParts([
          { geo: gWingInner, colorHex: 0x94a3b8, pos: [side * 0.17, 0.02, 0.01], rot: [0, 0, side * 0.14] },
          {
            geo: gWingOuter,
            colorHex: 0x27272a,
            pos: [side * 0.45, 0.01, -0.05],
            rot: [0, -side * 0.24, -side * 0.18],
          },
        ]),
      );

    const gullWingLGeo = buildGullWingGeo(1);
    const gullWingRGeo = buildGullWingGeo(-1);

    gBody.dispose();
    gHead.dispose();
    gBeak.dispose();
    gTail.dispose();
    gWingInner.dispose();
    gWingOuter.dispose();

    return {
      geometries,
      materials,
      birdMat,
      pigeonBodyGeo,
      pigeonWingLGeo,
      pigeonWingRGeo,
      condorBodyGeo,
      condorWingLGeo,
      condorWingRGeo,
      gullBodyGeo,
      gullWingLGeo,
      gullWingRGeo,
    };
  }

  private setPigeonInstance(
    index: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    scale: number,
    bodyY: number,
    bodyPitch: number,
    wingLRx: number,
    wingLRy: number,
    wingLRz: number,
    wingRRx: number,
    wingRRy: number,
    wingRRz: number,
  ): void {
    // Root matrix (YXZ order)
    this.tmpPos.set(x, y, z);
    this.tmpEuler.set(rx, ry, rz, 'YXZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpScale.setScalar(scale);
    this.tmpRootMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);

    // Body matrix = root * local(0, bodyY, 0, rotX=bodyPitch)
    this.tmpPos.set(0, bodyY, 0);
    this.tmpEuler.set(bodyPitch, 0, 0, 'XYZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpScale.set(1, 1, 1);
    this.tmpLocalMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    this.tmpBodyMat.multiplyMatrices(this.tmpRootMat, this.tmpLocalMat);
    this.pigeonBodyMesh.setMatrixAt(index, this.tmpBodyMat);

    // WingL matrix = body * local(0.085, 0.03, 0.02, rot)
    this.tmpPos.set(0.085, 0.03, 0.02);
    this.tmpEuler.set(wingLRx, wingLRy, wingLRz, 'XYZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpLocalMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    this.tmpWingMat.multiplyMatrices(this.tmpBodyMat, this.tmpLocalMat);
    this.pigeonWingLMesh.setMatrixAt(index, this.tmpWingMat);

    // WingR matrix = body * local(-0.085, 0.03, 0.02, rot)
    this.tmpPos.set(-0.085, 0.03, 0.02);
    this.tmpEuler.set(wingRRx, wingRRy, wingRRz, 'XYZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpLocalMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    this.tmpWingMat.multiplyMatrices(this.tmpBodyMat, this.tmpLocalMat);
    this.pigeonWingRMesh.setMatrixAt(index, this.tmpWingMat);
  }

  private setSoaringBirdInstance(
    bodyMesh: THREE.InstancedMesh,
    wingLMesh: THREE.InstancedMesh,
    wingRMesh: THREE.InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    pitch: number,
    heading: number,
    bank: number,
    scale: number,
    wingOffX: number,
    wingOffY: number,
    wingOffZ: number,
    flap: number,
  ): void {
    this.tmpPos.set(x, y, z);
    this.tmpEuler.set(pitch, heading, bank, 'YXZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpScale.setScalar(scale);
    this.tmpRootMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    bodyMesh.setMatrixAt(index, this.tmpRootMat);

    this.tmpScale.set(1, 1, 1);

    this.tmpPos.set(wingOffX, wingOffY, wingOffZ);
    this.tmpEuler.set(0, 0, flap, 'XYZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpLocalMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    this.tmpWingMat.multiplyMatrices(this.tmpRootMat, this.tmpLocalMat);
    wingLMesh.setMatrixAt(index, this.tmpWingMat);

    this.tmpPos.set(-wingOffX, wingOffY, wingOffZ);
    this.tmpEuler.set(0, 0, -flap, 'XYZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpLocalMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    this.tmpWingMat.multiplyMatrices(this.tmpRootMat, this.tmpLocalMat);
    wingRMesh.setMatrixAt(index, this.tmpWingMat);
  }

  private pickPlazaSpot(): { x: number; z: number } {
    // Cluster pigeons around Carondelet Plaza (x ≈ -11..11, z ≈ 0..16)
    const angle = this.rand() * Math.PI * 2;
    const rad = Math.sqrt(this.rand());
    this.tmpSpot.x = this.plazaCenterX + Math.cos(angle) * rad * 11;
    this.tmpSpot.z = this.plazaCenterZ + Math.sin(angle) * rad * 8;
    return this.tmpSpot;
  }

  private spawnPigeons(): void {
    for (let i = 0; i < PIGEON_COUNT; i++) {
      const spot = this.pickPlazaSpot();
      const sx = spot.x;
      const sz = spot.z;
      const groundY = terrainHeight(sx, sz);
      const scale = 0.88 + this.rand() * 0.24;
      const heading = this.rand() * Math.PI * 2;

      // Subtle plumage tint variation (every 3rd pigeon darker slate)
      this.tmpColor.setHex(i % 3 === 0 ? 0xd2d8e0 : 0xffffff);
      this.pigeonBodyMesh.setColorAt(i, this.tmpColor);
      this.pigeonWingLMesh.setColorAt(i, this.tmpColor);
      this.pigeonWingRMesh.setColorAt(i, this.tmpColor);

      this.setPigeonInstance(
        i,
        sx,
        groundY,
        sz,
        0,
        heading,
        0,
        scale,
        0.14,
        0,
        0.15,
        -0.55,
        -1.15,
        0.15,
        0.55,
        1.15,
      );

      const nextSpot = this.pickPlazaSpot();
      this.pigeons.push({
        scale,
        state: 'ground',
        x: sx,
        y: groundY,
        z: sz,
        vx: 0,
        vy: 0,
        vz: 0,
        heading,
        groundY,
        targetX: nextSpot.x,
        targetZ: nextSpot.z,
        waddleTimer: 0.6 + this.rand() * 2.8,
        peckTimer: 0.5 + this.rand() * 3.0,
        peckDuration: 0,
        stateTimer: 0,
        circleDuration: 7.5 + this.rand() * 2.0,
        orbitAngle: this.rand() * Math.PI * 2,
        orbitRadius: 10 + this.rand() * 12,
        orbitSpeed: 0.55 + this.rand() * 0.35,
        orbitDir: this.rand() < 0.5 ? 1 : -1,
        cruiseAlt: 8.5 + this.rand() * 9.5,
        flapPhase: this.rand() * Math.PI * 2,
        flapFreq: 16 + this.rand() * 5,
        reactionDelay: 0,
        landStartX: sx,
        landStartY: groundY,
        landStartZ: sz,
        landX: sx,
        landY: groundY,
        landZ: sz,
        landDuration: 2.2,
      });
    }

    this.pigeonBodyMesh.instanceMatrix.needsUpdate = true;
    this.pigeonWingLMesh.instanceMatrix.needsUpdate = true;
    this.pigeonWingRMesh.instanceMatrix.needsUpdate = true;
    if (this.pigeonBodyMesh.instanceColor) this.pigeonBodyMesh.instanceColor.needsUpdate = true;
    if (this.pigeonWingLMesh.instanceColor) this.pigeonWingLMesh.instanceColor.needsUpdate = true;
    if (this.pigeonWingRMesh.instanceColor) this.pigeonWingRMesh.instanceColor.needsUpdate = true;
  }

  private spawnCondors(): void {
    // Thermal anchors over Quito, El Panecillo, Basílica, and Andean peaks
    const anchors: Array<{ x: number; z: number; rx: number; rz: number; y: number }> = [
      { x: 0, z: 30, rx: 75, rz: 65, y: 64 },
      { x: 10, z: 240, rx: 95, rz: 85, y: 74 },
      { x: 160, z: -40, rx: 85, rz: 70, y: 68 },
      { x: -120, z: 120, rx: 110, rz: 95, y: 84 },
      { x: 240, z: 260, rx: 120, rz: 100, y: 90 },
    ];

    for (let i = 0; i < CONDOR_COUNT; i++) {
      const anchor = anchors[i % anchors.length];
      const scale = 0.92 + this.rand() * 0.24;
      const dir = i % 2 === 0 ? 1 : -1;
      const startAngle = this.rand() * Math.PI * 2;
      const angularSpeed = dir * (0.09 + this.rand() * 0.05);
      const baseY = Math.max(55, Math.min(95, anchor.y + (this.rand() - 0.5) * 8));

      const x = anchor.x + Math.cos(startAngle) * anchor.rx;
      const z = anchor.z + Math.sin(startAngle) * anchor.rz;
      this.setSoaringBirdInstance(
        this.condorBodyMesh,
        this.condorWingLMesh,
        this.condorWingRMesh,
        i,
        x,
        baseY,
        z,
        0,
        0,
        0,
        scale,
        0.22,
        0.06,
        0.08,
        0.06,
      );

      this.condors.push({
        scale,
        centerX: anchor.x,
        centerZ: anchor.z,
        radiusX: anchor.rx,
        radiusZ: anchor.rz,
        baseY,
        altAmp: 3.5 + this.rand() * 4.5,
        altFreq: 0.14 + this.rand() * 0.08,
        startAngle,
        angularSpeed,
        phase: this.rand() * Math.PI * 2,
        flapCycle: this.rand() * 10,
        flapPeriod: 9 + this.rand() * 5,
        bankAngle: 0,
        visible: true,
      });
    }

    this.condorBodyMesh.instanceMatrix.needsUpdate = true;
    this.condorWingLMesh.instanceMatrix.needsUpdate = true;
    this.condorWingRMesh.instanceMatrix.needsUpdate = true;
  }

  private spawnSeagulls(): void {
    // Split gulls across Galápagos island and Pacific coast (coastX)
    const galapagosCount = Math.max(2, Math.floor(SEAGULL_COUNT * 0.45));
    const coastZs = [300, 760, 920, 1060, -640, 520];

    for (let i = 0; i < SEAGULL_COUNT; i++) {
      const isGalapagos = i < galapagosCount;
      const scale = 0.88 + this.rand() * 0.26;

      let centerX: number;
      let centerZ: number;
      let radiusX: number;
      let radiusZ: number;
      let baseY: number;

      if (isGalapagos) {
        const ringAngle = (i / galapagosCount) * Math.PI * 2 + this.rand() * 0.5;
        centerX = ISLAND.x + Math.cos(ringAngle) * (ISLAND.radius * 0.55);
        centerZ = ISLAND.z + Math.sin(ringAngle) * (ISLAND.radius * 0.55);
        radiusX = 35 + this.rand() * 45;
        radiusZ = 30 + this.rand() * 40;
        baseY = 12 + this.rand() * 14;
      } else {
        const idx = i - galapagosCount;
        centerZ = coastZs[idx % coastZs.length] + (this.rand() - 0.5) * 90;
        centerX = coastX(centerZ) + (this.rand() - 0.5) * 55;
        radiusX = 28 + this.rand() * 38;
        radiusZ = 45 + this.rand() * 55;
        baseY = 11 + this.rand() * 15;
      }

      const dir = i % 2 === 0 ? 1 : -1;
      const startAngle = this.rand() * Math.PI * 2;
      const angularSpeed = dir * (0.24 + this.rand() * 0.14);

      const x = centerX + Math.cos(startAngle) * radiusX;
      const z = centerZ + Math.sin(startAngle) * radiusZ;
      this.setSoaringBirdInstance(
        this.gullBodyMesh,
        this.gullWingLMesh,
        this.gullWingRMesh,
        i,
        x,
        baseY,
        z,
        0,
        0,
        0,
        scale,
        0.08,
        0.04,
        0.03,
        0.08,
      );

      this.seagulls.push({
        scale,
        centerX,
        centerZ,
        radiusX,
        radiusZ,
        baseY,
        altAmp: 2.0 + this.rand() * 3.0,
        startAngle,
        angularSpeed,
        figureEight: i % 3 === 0,
        phase: this.rand() * Math.PI * 2,
        flapPeriod: 3.4 + this.rand() * 2.4,
        bankAngle: 0,
        visible: true,
      });
    }

    this.gullBodyMesh.instanceMatrix.needsUpdate = true;
    this.gullWingLMesh.instanceMatrix.needsUpdate = true;
    this.gullWingRMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Triggers nearby Plaza Grande pigeons to burst into flight away from `(px, pz)`.
   */
  startlePigeons(px: number, pz: number): void {
    let anyStartled = false;

    for (let i = 0; i < this.pigeons.length; i++) {
      const p = this.pigeons[i];
      if (p.state !== 'ground' && p.state !== 'landing') continue;
      const dx = p.x - px;
      const dz = p.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq <= PIGEON_HONK_DIST_SQ) {
        this.launchPigeon(p, px, pz, Math.sqrt(distSq) * 0.015);
        anyStartled = true;
      }
    }

    // Flock cascade: nearby plaza pigeons react together with a short staggered delay
    if (anyStartled) {
      for (let i = 0; i < this.pigeons.length; i++) {
        const p = this.pigeons[i];
        if (p.state !== 'ground') continue;
        const dx = p.x - this.plazaCenterX;
        const dz = p.z - this.plazaCenterZ;
        if (dx * dx + dz * dz <= PIGEON_FLOCK_CASCADE_DIST_SQ) {
          this.launchPigeon(p, px, pz, 0.08 + this.rand() * 0.28);
        }
      }
    }
  }

  private launchPigeon(p: PigeonAgent, awayX: number, awayZ: number, delay: number): void {
    const dx = p.x - awayX;
    const dz = p.z - awayZ;
    const len = Math.hypot(dx, dz);
    const nx = len > 0.05 ? dx / len : Math.sin(p.heading);
    const nz = len > 0.05 ? dz / len : Math.cos(p.heading);

    // Slight random spread so the flock fans out naturally
    const spread = (this.rand() - 0.5) * 0.9;
    const cs = Math.cos(spread);
    const sn = Math.sin(spread);
    const dirX = nx * cs - nz * sn;
    const dirZ = nx * sn + nz * cs;

    const burstSpeed = 6.5 + this.rand() * 3.5;
    p.state = 'takeoff';
    p.stateTimer = 0;
    p.reactionDelay = delay;
    p.vx = dirX * burstSpeed;
    p.vz = dirZ * burstSpeed;
    p.vy = 5.5 + this.rand() * 2.8;
    p.heading = Math.atan2(dirX, dirZ);
    p.circleDuration = 7.2 + this.rand() * 2.2;
    p.orbitRadius = 11 + this.rand() * 11;
    p.orbitSpeed = 0.58 + this.rand() * 0.34;
    p.orbitDir = this.rand() < 0.5 ? 1 : -1;
    p.cruiseAlt = 8.5 + this.rand() * 9.5;
    p.flapFreq = 18 + this.rand() * 5;
  }

  update(dt: number, elapsed: number, px: number, py: number, pz: number, pSpeed: number, honking = false): void {
    const step = dt > 0.1 ? 0.1 : dt < 0 ? 0 : dt;
    if (step === 0) return;

    this.updatePigeons(step, elapsed, px, py, pz, pSpeed, honking);
    this.updateCondors(step, elapsed, px, pz);
    this.updateSeagulls(step, elapsed, px, pz);
  }

  private updatePigeons(
    dt: number,
    elapsed: number,
    px: number,
    py: number,
    pz: number,
    pSpeed: number,
    honking: boolean,
  ): void {
    const plazaDx = px - this.plazaCenterX;
    const plazaDz = pz - this.plazaCenterZ;
    const plazaDistSq = plazaDx * plazaDx + plazaDz * plazaDz;

    // Strict distance culling: hide and skip all pigeons when player is > 95m from Plaza Grande
    if (plazaDistSq > PIGEON_CULL_DIST_SQ) {
      if (this.pigeonBodyMesh.visible) {
        this.pigeonBodyMesh.visible = false;
        this.pigeonWingLMesh.visible = false;
        this.pigeonWingRMesh.visible = false;
      }
      return;
    }

    if (!this.pigeonBodyMesh.visible) {
      this.pigeonBodyMesh.visible = true;
      this.pigeonWingLMesh.visible = true;
      this.pigeonWingRMesh.visible = true;
    }

    // Check player startle trigger once for the plaza flock
    if (plazaDistSq < 36 * 36) {
      const plazaGroundY = terrainHeight(this.plazaCenterX, this.plazaCenterZ);
      const vertClose = Math.abs(py - plazaGroundY) < PIGEON_VERTICAL_RANGE;

      if (vertClose) {
        if (honking) {
          this.startlePigeons(px, pz);
        } else if (pSpeed > PIGEON_STARTLE_SPEED) {
          for (let i = 0; i < this.pigeons.length; i++) {
            const p = this.pigeons[i];
            if (p.state !== 'ground') continue;
            const dx = p.x - px;
            const dz = p.z - pz;
            if (dx * dx + dz * dz < PIGEON_STARTLE_DIST_SQ) {
              this.startlePigeons(px, pz);
              break;
            }
          }
        }
      }
    }

    for (let i = 0; i < this.pigeons.length; i++) {
      const p = this.pigeons[i];

      if (p.state === 'ground') {
        p.waddleTimer -= dt;
        p.peckTimer -= dt;

        let peckPitch = 0;
        if (p.peckDuration > 0) {
          p.peckDuration -= dt;
          peckPitch = Math.sin(Math.max(0, p.peckDuration) * 18) * 0.55;
        } else if (p.peckTimer <= 0) {
          p.peckDuration = 0.45 + this.rand() * 0.35;
          p.peckTimer = 1.6 + this.rand() * 3.4;
        }

        const dx = p.targetX - p.x;
        const dz = p.targetZ - p.z;
        const dist = Math.hypot(dx, dz);

        let bodyY = 0.14;
        let rootRoll = 0;

        if (dist > 0.25 && p.peckDuration <= 0) {
          const desiredHeading = Math.atan2(dx, dz);
          p.heading = lerpAngle(p.heading, desiredHeading, Math.min(1, dt * 4.5));
          const walkSpeed = 0.65;
          p.x += Math.sin(p.heading) * walkSpeed * dt;
          p.z += Math.cos(p.heading) * walkSpeed * dt;
          p.groundY = terrainHeight(p.x, p.z);
          p.y = p.groundY;

          const bob = Math.abs(Math.sin(elapsed * 9 + i * 1.7));
          bodyY = 0.14 + bob * 0.025;
          rootRoll = Math.sin(elapsed * 9 + i * 1.7) * 0.08;
        } else if (p.waddleTimer <= 0) {
          const spot = this.pickPlazaSpot();
          p.targetX = spot.x;
          p.targetZ = spot.z;
          p.waddleTimer = 1.8 + this.rand() * 3.5;
        }

        this.setPigeonInstance(
          i,
          p.x,
          p.y,
          p.z,
          0,
          p.heading,
          rootRoll,
          p.scale,
          bodyY,
          peckPitch,
          0.15,
          -0.55,
          -1.15,
          0.15,
          0.55,
          1.15,
        );
        continue;
      }

      if (p.state === 'takeoff') {
        if (p.reactionDelay > 0) {
          p.reactionDelay -= dt;
          continue;
        }
        p.stateTimer += dt;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.y += p.vy * dt;

        const targetAlt = p.groundY + p.cruiseAlt;
        if (p.y < targetAlt) {
          p.vy = Math.max(2.2, p.vy - dt * 1.6);
        } else {
          p.vy *= 0.92;
        }

        p.flapPhase += dt * p.flapFreq;
        const flap = Math.sin(p.flapPhase) * 1.05;

        this.setPigeonInstance(i, p.x, p.y, p.z, -0.32, p.heading, 0, p.scale, 0.14, 0, 0, 0, flap, 0, 0, -flap);

        if (p.stateTimer >= 1.35 || p.y >= targetAlt) {
          p.state = 'circling';
          p.stateTimer = 0;
          p.orbitAngle = Math.atan2(p.z - this.plazaCenterZ, p.x - this.plazaCenterX);
          p.orbitRadius = Math.max(9, Math.min(24, Math.hypot(p.x - this.plazaCenterX, p.z - this.plazaCenterZ)));
        }
        continue;
      }

      if (p.state === 'circling') {
        p.stateTimer += dt;
        p.orbitAngle += p.orbitDir * p.orbitSpeed * dt;

        const targetX = this.plazaCenterX + Math.cos(p.orbitAngle) * p.orbitRadius;
        const targetZ = this.plazaCenterZ + Math.sin(p.orbitAngle) * p.orbitRadius;
        const targetY =
          p.groundY + p.cruiseAlt + Math.sin(p.stateTimer * 1.1 + i) * 1.6 + Math.min(3.5, p.stateTimer * 0.45);

        const prevX = p.x;
        const prevZ = p.z;
        const blend = Math.min(1, dt * 2.8);
        p.x += (targetX - p.x) * blend;
        p.z += (targetZ - p.z) * blend;
        p.y += (targetY - p.y) * Math.min(1, dt * 2.0);

        const moveX = p.x - prevX;
        const moveZ = p.z - prevZ;
        if (moveX * moveX + moveZ * moveZ > 1e-6) {
          p.heading = lerpAngle(p.heading, Math.atan2(moveX, moveZ), Math.min(1, dt * 6));
        }

        const glideWindow = Math.sin(elapsed * 1.5 + i * 2.1);
        const flapAmp = glideWindow > 0.35 ? 0.18 : 0.85;
        p.flapPhase += dt * (p.flapFreq * 0.82);
        const flap = Math.sin(p.flapPhase) * flapAmp + 0.08;
        const bank = p.orbitDir * 0.38;

        this.setPigeonInstance(i, p.x, p.y, p.z, -0.06, p.heading, bank, p.scale, 0.14, 0, 0, 0, flap, 0, 0, -flap);

        if (p.stateTimer >= p.circleDuration) {
          const spot = this.pickPlazaSpot();
          p.state = 'landing';
          p.stateTimer = 0;
          p.landStartX = p.x;
          p.landStartY = p.y;
          p.landStartZ = p.z;
          p.landX = spot.x;
          p.landZ = spot.z;
          p.landY = terrainHeight(spot.x, spot.z);
          p.landDuration = 2.1 + this.rand() * 0.8;
        }
        continue;
      }

      // Landing glide back down to Carondelet Plaza
      p.stateTimer += dt;
      const u = Math.min(1, p.stateTimer / p.landDuration);
      const s = smoothstep(u);

      const prevX = p.x;
      const prevZ = p.z;
      const arc = Math.sin(u * Math.PI) * 2.4;
      p.x = p.landStartX + (p.landX - p.landStartX) * s + Math.cos(p.orbitAngle) * arc;
      p.z = p.landStartZ + (p.landZ - p.landStartZ) * s + Math.sin(p.orbitAngle) * arc;
      p.y = p.landStartY + (p.landY - p.landStartY) * Math.pow(u, 0.85);

      const moveX = p.x - prevX;
      const moveZ = p.z - prevZ;
      if (moveX * moveX + moveZ * moveZ > 1e-6) {
        p.heading = lerpAngle(p.heading, Math.atan2(moveX, moveZ), Math.min(1, dt * 6));
      }

      const flare = u > 0.72 ? (u - 0.72) / 0.28 : 0;
      p.flapPhase += dt * 19;
      const flap = flare > 0 ? Math.sin(p.flapPhase) * (0.75 * flare) + 0.15 : 0.16;
      const pitch = flare > 0 ? -0.35 * flare : 0.22 * (1 - u);

      if (u >= 1) {
        p.state = 'ground';
        p.x = p.landX;
        p.y = p.landY;
        p.z = p.landZ;
        p.groundY = p.landY;
        p.targetX = p.landX;
        p.targetZ = p.landZ;
        p.waddleTimer = 1.2 + this.rand() * 2.5;
        p.peckTimer = 0.8 + this.rand() * 2.0;
        p.peckDuration = 0;
        this.setPigeonInstance(
          i,
          p.x,
          p.y,
          p.z,
          0,
          p.heading,
          0,
          p.scale,
          0.14,
          0,
          0.15,
          -0.55,
          -1.15,
          0.15,
          0.55,
          1.15,
        );
      } else {
        this.setPigeonInstance(i, p.x, p.y, p.z, pitch, p.heading, 0, p.scale, 0.14, 0, 0, 0, flap, 0, 0, -flap);
      }
    }

    this.pigeonBodyMesh.instanceMatrix.needsUpdate = true;
    this.pigeonWingLMesh.instanceMatrix.needsUpdate = true;
    this.pigeonWingRMesh.instanceMatrix.needsUpdate = true;
  }

  private updateCondors(dt: number, elapsed: number, px: number, pz: number): void {
    let anyVisible = false;
    let dirty = false;

    for (let i = 0; i < this.condors.length; i++) {
      const c = this.condors[i];
      const angle = c.startAngle + elapsed * c.angularSpeed;
      const x = c.centerX + Math.cos(angle) * c.radiusX;
      const z = c.centerZ + Math.sin(angle) * c.radiusZ;

      const dx = x - px;
      const dz = z - pz;
      if (dx * dx + dz * dz > CONDOR_CULL_DIST_SQ) {
        if (c.visible) {
          c.visible = false;
          this.condorBodyMesh.setMatrixAt(i, this.zeroMatrix);
          this.condorWingLMesh.setMatrixAt(i, this.zeroMatrix);
          this.condorWingRMesh.setMatrixAt(i, this.zeroMatrix);
          dirty = true;
        }
        continue;
      }

      c.visible = true;
      anyVisible = true;
      dirty = true;

      const vx = -Math.sin(angle) * c.radiusX * c.angularSpeed;
      const vz = Math.cos(angle) * c.radiusZ * c.angularSpeed;

      const thermalY = c.baseY + Math.sin(elapsed * c.altFreq + c.phase) * c.altAmp;
      const vy = Math.cos(elapsed * c.altFreq + c.phase) * c.altAmp * c.altFreq;

      const heading = Math.atan2(vx, vz);
      const speed = Math.hypot(vx, vz);
      const pitch = speed > 0.1 ? -Math.atan2(vy, speed) * 0.7 : 0;

      const targetBank = (c.angularSpeed > 0 ? 1 : -1) * (0.26 + Math.sin(elapsed * 0.35 + c.phase) * 0.06);
      c.bankAngle += (targetBank - c.bankAngle) * Math.min(1, dt * 2.0);

      c.flapCycle = (c.flapCycle + dt) % c.flapPeriod;
      let flap = 0.06;
      if (c.flapCycle < 2.2) {
        const beat = Math.sin((c.flapCycle / 2.2) * Math.PI * 2 * 2);
        const env = Math.sin((c.flapCycle / 2.2) * Math.PI);
        flap = 0.06 + beat * env * 0.42;
      }

      this.setSoaringBirdInstance(
        this.condorBodyMesh,
        this.condorWingLMesh,
        this.condorWingRMesh,
        i,
        x,
        thermalY,
        z,
        pitch,
        heading,
        c.bankAngle,
        c.scale,
        0.22,
        0.06,
        0.08,
        flap,
      );
    }

    this.condorBodyMesh.visible = anyVisible;
    this.condorWingLMesh.visible = anyVisible;
    this.condorWingRMesh.visible = anyVisible;

    if (dirty) {
      this.condorBodyMesh.instanceMatrix.needsUpdate = true;
      this.condorWingLMesh.instanceMatrix.needsUpdate = true;
      this.condorWingRMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateSeagulls(dt: number, elapsed: number, px: number, pz: number): void {
    let anyVisible = false;
    let dirty = false;

    for (let i = 0; i < this.seagulls.length; i++) {
      const g = this.seagulls[i];
      const angle = g.startAngle + elapsed * g.angularSpeed;

      let x: number;
      let z: number;
      if (g.figureEight) {
        x = g.centerX + Math.sin(angle) * g.radiusX;
        z = g.centerZ + Math.sin(angle * 2) * (g.radiusZ * 0.55);
      } else {
        x = g.centerX + Math.cos(angle) * g.radiusX;
        z = g.centerZ + Math.sin(angle) * g.radiusZ;
      }

      const dx = x - px;
      const dz = z - pz;
      if (dx * dx + dz * dz > SEAGULL_CULL_DIST_SQ) {
        if (g.visible) {
          g.visible = false;
          this.gullBodyMesh.setMatrixAt(i, this.zeroMatrix);
          this.gullWingLMesh.setMatrixAt(i, this.zeroMatrix);
          this.gullWingRMesh.setMatrixAt(i, this.zeroMatrix);
          dirty = true;
        }
        continue;
      }

      g.visible = true;
      anyVisible = true;
      dirty = true;

      let vx: number;
      let vz: number;
      if (g.figureEight) {
        vx = Math.cos(angle) * g.radiusX * g.angularSpeed;
        vz = Math.cos(angle * 2) * g.radiusZ * 1.1 * g.angularSpeed;
      } else {
        vx = -Math.sin(angle) * g.radiusX * g.angularSpeed;
        vz = Math.cos(angle) * g.radiusZ * g.angularSpeed;
      }

      const y = g.baseY + Math.sin(elapsed * 0.55 + g.phase) * g.altAmp;
      const vy = Math.cos(elapsed * 0.55 + g.phase) * g.altAmp * 0.55;

      const heading = Math.atan2(vx, vz);
      const speed = Math.hypot(vx, vz);
      const pitch = speed > 0.1 ? -Math.atan2(vy, speed) * 0.65 : 0;

      const turnSign = g.figureEight ? -Math.sign(Math.sin(angle)) : g.angularSpeed > 0 ? 1 : -1;
      const targetBank = turnSign * 0.3;
      g.bankAngle += (targetBank - g.bankAngle) * Math.min(1, dt * 3.0);

      const cycle = (elapsed + g.phase) % g.flapPeriod;
      let flap = 0.08;
      if (cycle < 1.35) {
        const env = Math.sin((cycle / 1.35) * Math.PI);
        flap = 0.08 + Math.sin(cycle * 9.5) * env * 0.55;
      }

      this.setSoaringBirdInstance(
        this.gullBodyMesh,
        this.gullWingLMesh,
        this.gullWingRMesh,
        i,
        x,
        y,
        z,
        pitch,
        heading,
        g.bankAngle,
        g.scale,
        0.08,
        0.04,
        0.03,
        flap,
      );
    }

    this.gullBodyMesh.visible = anyVisible;
    this.gullWingLMesh.visible = anyVisible;
    this.gullWingRMesh.visible = anyVisible;

    if (dirty) {
      this.gullBodyMesh.instanceMatrix.needsUpdate = true;
      this.gullWingLMesh.instanceMatrix.needsUpdate = true;
      this.gullWingRMesh.instanceMatrix.needsUpdate = true;
    }
  }

  getAirbornePigeonCount(): number {
    let count = 0;
    for (let i = 0; i < this.pigeons.length; i++) {
      if (this.pigeons[i].state !== 'ground') count++;
    }
    return count;
  }

  getTotalBirdCount(): number {
    return this.pigeons.length + this.condors.length + this.seagulls.length;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.pigeonBodyMesh.dispose();
    this.pigeonWingLMesh.dispose();
    this.pigeonWingRMesh.dispose();
    this.condorBodyMesh.dispose();
    this.condorWingLMesh.dispose();
    this.condorWingRMesh.dispose();
    this.gullBodyMesh.dispose();
    this.gullWingLMesh.dispose();
    this.gullWingRMesh.dispose();
    for (let i = 0; i < this.assets.geometries.length; i++) {
      this.assets.geometries[i].dispose();
    }
    for (let i = 0; i < this.assets.materials.length; i++) {
      this.assets.materials[i].dispose();
    }
    this.pigeons.length = 0;
    this.condors.length = 0;
    this.seagulls.length = 0;
  }
}
