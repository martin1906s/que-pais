import * as THREE from 'three';
import { isSharedMaterial, isSharedTexture, markSharedMaterial } from './assetCache';
import { getTerrainPbrTextures } from './pbrProceduralTextures';
import { getRockGeometry, getTreeGeometry, type RockKind, type TreeSpecies } from './flora';
import type { BuildSteps } from './glbLandmarks';
import { getNatureMaterials } from './natureGeometry';
import { CAUSEWAY, ISLAND, WORLD_ROADS, WORLD_VENUES, coastX, type WorldRegion, type WorldVenue } from './openWorldLayout';
import { METRO_STATIONS, isInsideMetroCutout, isNearMetroSubterranean } from './openWorldTransit';
import { CASA_MUSEO_POS } from './openWorldLore';
import { buildRoadMesh, buildSignMesh } from './openWorldRoads';
import { blockHit, buildSettlement, type Block } from './openWorldSettlements';
import { createVolcanoes } from './openWorldVolcanoes';
import { townAt } from './openWorldZones';

export const CELL = 5;
export const CHUNK = 200;
const ORIGIN_X = -2000;
const ORIGIN_Z = -1200;
const CHUNKS_X = 16;
const CHUNKS_Z = 15;
const CELLS_X = (CHUNKS_X * CHUNK) / CELL;
const CELLS_Z = (CHUNKS_Z * CHUNK) / CELL;
export const SEA_LEVEL = 0.3;
const LOW_POWER = typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency <= 4);
const LOAD_RADIUS = LOW_POWER ? 150 : 200;
const UNLOAD_RADIUS = LOAD_RADIUS + 100;
const FAR_CELLS = 8;
const ROAD_BUCKET = 100;
const ROAD_REACH = 120;

const smooth = (a: number, b: number, t: number): number => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

const hash = (x: number, z: number, seed = 0): number => {
  const s = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

const noise = (x: number, z: number): number =>
  Math.sin(x * 0.061 + 1.7) * Math.cos(z * 0.053 - 0.4) +
  0.55 * Math.sin(x * 0.13 + z * 0.097 + 2.1) +
  0.3 * Math.cos(x * 0.21 - z * 0.24 + 0.6);

export const baseHeight = (x: number): number => 1.4 + 12.6 * smooth(-480, -300, x) - 11 * smooth(420, 600, x);

const PEAKS: { x: number; z: number; r: number; h: number; snow: number }[] = [
  { x: 360, z: 330, r: 240, h: 105, snow: 70 },
  { x: -310, z: 1090, r: 230, h: 110, snow: 70 },
  { x: -360, z: 80, r: 200, h: 78, snow: 62 },
  { x: 470, z: 720, r: 180, h: 75, snow: 65 },
  { x: 390, z: -600, r: 230, h: 95, snow: 68 },
  { x: -260, z: -320, r: 130, h: 40, snow: 99 },
  { x: 330, z: 1300, r: 220, h: 80, snow: 66 },
];

export const rectDistance = (x: number, z: number, v: WorldVenue, grow = 0): number => {
  const dx = Math.max(Math.abs(x - v.x) - v.halfX - grow, 0);
  const dz = Math.max(v.z + v.zMin - grow - z, z - v.z - v.zMax - grow, 0);
  return Math.hypot(dx, dz);
};

const SEGMENTS: [number, number, number, number][] = WORLD_ROADS.flatMap((road) =>
  road.slice(1).map((p, i): [number, number, number, number] => [road[i][0], road[i][1], p[0], p[1]]),
);

const nearbySegments = new Map<number, [number, number, number, number][]>();

const segmentsNear = (x: number, z: number): [number, number, number, number][] => {
  const i = Math.floor(x / ROAD_BUCKET);
  const j = Math.floor(z / ROAD_BUCKET);
  const key = i * 4096 + j;
  let list = nearbySegments.get(key);
  if (!list) {
    list = SEGMENTS.filter(
      ([ax, az, bx, bz]) =>
        Math.max(ax, bx) >= i * ROAD_BUCKET - ROAD_REACH &&
        Math.min(ax, bx) <= (i + 1) * ROAD_BUCKET + ROAD_REACH &&
        Math.max(az, bz) >= j * ROAD_BUCKET - ROAD_REACH &&
        Math.min(az, bz) <= (j + 1) * ROAD_BUCKET + ROAD_REACH,
    );
    nearbySegments.set(key, list);
  }
  return list;
};

export const roadDistance = (x: number, z: number): number => {
  let bestSq = Infinity;
  for (const [ax, az, bx, bz] of segmentsNear(x, z)) {
    const minX = ax < bx ? ax : bx;
    const maxX = ax > bx ? ax : bx;
    const bxDist = x < minX ? minX - x : x > maxX ? x - maxX : 0;
    if (bxDist * bxDist >= bestSq) continue;
    const minZ = az < bz ? az : bz;
    const maxZ = az > bz ? az : bz;
    const bzDist = z < minZ ? minZ - z : z > maxZ ? z - maxZ : 0;
    if (bzDist * bzDist >= bestSq) continue;
    const dx = bx - ax;
    const dz = bz - az;
    const len = dx * dx + dz * dz;
    const t = len > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len)) : 0;
    const ex = x - ax - dx * t;
    const ez = z - az - dz * t;
    const dSq = ex * ex + ez * ez;
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
};

export const regionAt = (x: number, z: number): WorldRegion => {
  if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.radius + 60) return 'galapagos';
  if (x < -390) return 'costa';
  if (x > 440) return 'amazonia';
  return 'sierra';
};

const rawHeight = (x: number, z: number): number => {
  const region = regionAt(x, z);
  const road = roadDistance(x, z);
  const amp = region === 'costa' ? 0.6 : region === 'amazonia' ? 1.6 : region === 'galapagos' ? 1.8 : 6.5;
  let h = baseHeight(x) + noise(x * 0.45, z * 0.45) * amp * smooth(4, 45, road);
  const mask = smooth(12, 110, road);
  for (const p of PEAKS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r) h += p.h * Math.pow(1 - d / p.r, 1.7) * mask;
  }
  for (const v of WORLD_VENUES) {
    if (Math.abs(x - v.x) - v.halfX >= 47) continue;
    const d = rectDistance(x, z, v, 7);
    if (d >= 40) continue;
    const level = baseHeight(v.x) - 0.06;
    h += (level - h) * (1 - smooth(0, 40, d));
  }
  for (const st of METRO_STATIONS) {
    const dx = x - st.x;
    const dz = z - st.z;
    if (dx * dx + dz * dz >= 48 * 48) continue;
    const c = Math.cos(-st.yaw);
    const s = Math.sin(-st.yaw);
    const lx = dx * c + dz * s;
    const lz = -dx * s + dz * c;
    const ox = Math.max(0, Math.abs(lx) - 12);
    const oz = lz < -28 ? -28 - lz : lz > 6 ? lz - 6 : 0;
    const d = Math.hypot(ox, oz);
    if (d >= 16) continue;
    const level = baseHeight(st.x);
    h += (level - h) * (1 - smooth(0, 16, d));
  }
  const dMuseo = Math.hypot(x - CASA_MUSEO_POS.x, z - CASA_MUSEO_POS.z);
  if (dMuseo < 32) {
    const level = baseHeight(CASA_MUSEO_POS.x);
    h += (level - h) * (1 - smooth(16, 32, dMuseo));
  }
  const shore = coastX(z);
  if (x < shore + 40) h = -3 + (h + 3) * smooth(shore - 20, shore + 40, x);
  const island = Math.hypot(x - ISLAND.x, z - ISLAND.z);
  if (island < ISLAND.radius + 40) {
    const land = 1.34 + (island > 80 ? noise(x, z) * 0.35 : 0);
    h = Math.max(h, -3 + (land + 3) * (1 - smooth(ISLAND.radius - 20, ISLAND.radius + 40, island)));
  }
  if (x > CAUSEWAY.minX && x < CAUSEWAY.maxX) {
    const d = Math.abs(z - CAUSEWAY.z);
    if (d < CAUSEWAY.halfWidth + 6) h = Math.max(h, -3 + 4.6 * (1 - smooth(CAUSEWAY.halfWidth, CAUSEWAY.halfWidth + 6, d)));
  }
  return h;
};

const lattice = new Float32Array((CELLS_X + 1) * (CELLS_Z + 1)).fill(NaN);

const node = (i: number, j: number): number => {
  const k = j * (CELLS_X + 1) + i;
  let h = lattice[k];
  if (Number.isNaN(h)) {
    h = rawHeight(ORIGIN_X + i * CELL, ORIGIN_Z + j * CELL);
    lattice[k] = h;
  }
  return h;
};

export const terrainHeight = (x: number, z: number): number => {
  const fx = Math.min(CELLS_X - 0.001, Math.max(0, (x - ORIGIN_X) / CELL));
  const fz = Math.min(CELLS_Z - 0.001, Math.max(0, (z - ORIGIN_Z) / CELL));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  if (u + v <= 1) {
    const a = node(i, j);
    return a + (node(i + 1, j) - a) * u + (node(i, j + 1) - a) * v;
  }
  const d = node(i + 1, j + 1);
  return d + (node(i, j + 1) - d) * (1 - u) + (node(i + 1, j) - d) * (1 - v);
};

const GROUND: Record<WorldRegion, [number, number]> = {
  sierra: [0x688548, 0x99914f],
  costa: [0x5f8a45, 0x8f9a52],
  amazonia: [0x2c5a2a, 0x1d4523],
  galapagos: [0x332f2c, 0x4d3d34],
};
const PATCH: Record<WorldRegion, number> = { sierra: 0xb89a5c, costa: 0xa88a58, amazonia: 0x3f6b2c, galapagos: 0x6b4535 };
const FIELDS = [0x7fa843, 0xc9ab4e, 0x558f3c, 0x99683f, 0xd0c070];
const colorA = new THREE.Color();
const colorB = new THREE.Color();

const groundColor = (x: number, z: number, h: number, out: THREE.Color): THREE.Color => {
  const region = regionAt(x, z);
  const [low, high] = GROUND[region];
  out.setHex(low).lerp(colorA.setHex(high), smooth(-1, 1, noise(x * 0.3, z * 0.3)));
  const dry = region === 'sierra' && z < -440 ? 0.45 : 0;
  out.lerp(colorB.setHex(PATCH[region]), Math.min(0.9, smooth(0.15, 1.1, noise(x * 0.11 + 31, z * 0.11 - 17)) * 0.8 + dry));
  const rel = h - baseHeight(x);
  if (region === 'sierra' && rel > 0.8 && rel < 22) {
    const u = Math.floor((x * 0.82 + z * 0.57) / 26);
    const v = Math.floor((-x * 0.57 + z * 0.82) / 18);
    out.lerp(colorB.setHex(FIELDS[Math.floor(hash(u, v, 3) * FIELDS.length)]), 0.62);
  }
  out.lerp(colorA.setHex(0xa8914f), smooth(9, 24, rel));
  out.lerp(colorB.setHex(0x6b6258), smooth(34, 52, rel));
  if (rel > 55) out.lerp(colorA.setHex(0xf1f5f9), smooth(58, 72, rel));
  const town = townAt(x, z, 10);
  if (town && rel < 9) out.lerp(colorA.setHex(town.style === 'village' || town.style === 'coastal' ? 0xa8936c : 0x8f8a7e), town.style === 'village' ? 0.45 : 0.72);
  if (h < 0.9) out.setHex(h < 0 ? 0x3d5a5c : region === 'galapagos' ? 0x2a2624 : 0xd8c48c);
  const road = roadDistance(x, z);
  if (road < 8 && h > 0.5) out.lerp(colorA.setHex(town ? 0x9a9488 : 0xb3a079), 1 - smooth(4, 8, road));
  return out.offsetHSL(0, 0, (hash(Math.round(x), Math.round(z), 9) - 0.5) * 0.06);
};

function* gridMesh(
  x0: number,
  z0: number,
  cols: number,
  rows: number,
  step: number,
  height: (x: number, z: number) => number,
  material: THREE.Material,
  cutout?: (x: number, z: number) => boolean,
): BuildSteps<THREE.Mesh> {
  const geo = new THREE.PlaneGeometry(cols * step, rows * step, cols, rows);
  geo.rotateX(-Math.PI / 2);
  geo.translate(x0 + (cols * step) / 2, 0, z0 + (rows * step) / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uvs = new Float32Array(pos.count * 2);
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, height(x, z));
    uvs[i * 2] = x / 14;
    uvs[i * 2 + 1] = z / 14;
    groundColor(x, z, terrainHeight(x, z), tmp);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
    if (i % 80 === 79) yield 'work';
  }
  const indices: number[] = [];
  const totalQuads = cols * rows;
  for (let q = 0; q < totalQuads; q++) {
    const col = q % cols;
    const row = Math.floor(q / cols);
    if (cutout) {
      const qx = x0 + (col + 0.5) * step;
      const qz = z0 + (row + 0.5) * step;
      if (cutout(qx, qz)) continue;
    }
    const a = col + row * (cols + 1);
    const b = a + cols + 1;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  geo.setIndex(indices);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return new THREE.Mesh(geo, material);
}

interface Flora {
  trees: TreeSpecies[];
  density: number;
  rock: RockKind;
  rocks: number;
  scale: number;
}

const FLORA: Record<WorldRegion, Flora> = {
  sierra: { trees: ['eucalyptus', 'alder', 'capuli'], density: 0.11, rock: 'andesite', rocks: 0.025, scale: 0.9 },
  costa: { trees: ['coconut', 'royalPalm', 'ceibo'], density: 0.09, rock: 'river', rocks: 0.008, scale: 0.85 },
  amazonia: { trees: ['kapok', 'amazonPalm'], density: 0.34, rock: 'mossy', rocks: 0.012, scale: 0.72 },
  galapagos: { trees: ['scalesia', 'cactus'], density: 0.13, rock: 'lava', rocks: 0.12, scale: 0.85 },
};

export interface TreeCollider {
  x: number;
  z: number;
  r: number;
  topY: number;
}

interface Chunk {
  group: THREE.Group;
  trunks: TreeCollider[];
  blocks: Block[];
}

function* buildChunk(cx: number, cz: number, material: THREE.Material): BuildSteps<Chunk> {
  const x0 = ORIGIN_X + cx * CHUNK;
  const z0 = ORIGIN_Z + cz * CHUNK;
  const group = new THREE.Group();
  const ground = yield* gridMesh(x0, z0, CHUNK / CELL, CHUNK / CELL, CELL, terrainHeight, material, isInsideMetroCutout);
  ground.receiveShadow = true;
  group.add(ground);
  const settlement = yield* buildSettlement(x0, z0, CHUNK, { height: terrainHeight, baseHeight, roadDistance, regionAt });
  if (settlement.mesh) group.add(settlement.mesh);
  const trunks: TreeCollider[] = [];
  const buckets = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material; list: THREE.Matrix4[] }>();
  const mats = getNatureMaterials();
  const dummy = new THREE.Object3D();
  const STEP = 8;
  for (let gx = 0; gx < CHUNK; gx += STEP) {
    yield 'work';
    for (let gz = 0; gz < CHUNK; gz += STEP) {
      const wx = x0 + gx;
      const wz = z0 + gz;
      const x = wx + hash(wx, wz, 1) * STEP;
      const z = wz + hash(wx, wz, 2) * STEP;
      const region = regionAt(x, z);
      const flora = FLORA[region];
      const clump = noise(x * 0.8 + 40, z * 0.8 - 20);
      const r = hash(wx, wz, 4);
      const tree = r < flora.density * (clump > 0.3 ? 2.4 : clump < -0.4 ? 0.3 : 1) * (townAt(x, z) ? 0.2 : 1);
      const rock = !tree && hash(wx, wz, 5) < flora.rocks;
      if (!tree && !rock) continue;
      const y = terrainHeight(x, z);
      if (y < 0.9 || y - baseHeight(x) > 40) continue;
      if (roadDistance(x, z) < 8 || WORLD_VENUES.some((v) => rectDistance(x, z, v, 6) === 0) || settlement.taken(x, z, 1.5)) continue;
      const variant = hash(cx, cz, 6) < 0.5 ? 0 : 1;
      const s = tree ? (0.8 + hash(wx, wz, 7) * 0.6) * flora.scale : 0.35 + Math.pow(hash(wx, wz, 7), 2) * 1.4;
      const species = flora.trees[Math.floor(hash(wx, wz, 8) * flora.trees.length)];
      const key = tree ? `${species}:${variant}` : `${flora.rock}:${variant}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = tree
          ? { geometry: getTreeGeometry(species, variant, 2).wood, material: mats.lod, list: [] }
          : { geometry: getRockGeometry(flora.rock, variant, 1), material: mats.rock, list: [] };
        buckets.set(key, bucket);
      }
      dummy.position.set(x, y - 0.15, z);
      dummy.rotation.set(0, hash(wx, wz, 9) * Math.PI * 2, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      bucket.list.push(dummy.matrix.clone());
      if (tree || s > 0.7) trunks.push({ x, z, r: tree ? 0.4 * s : 0.8 * s, topY: y + (tree ? 7.5 * s : 2.2 * s) });
    }
  }
  for (const plant of settlement.plantings) {
    const key = `${plant.species}:0`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { geometry: getTreeGeometry(plant.species, 0, 2).wood, material: mats.lod, list: [] };
      buckets.set(key, bucket);
    }
    const py = terrainHeight(plant.x, plant.z);
    dummy.position.set(plant.x, py - 0.15, plant.z);
    dummy.rotation.set(0, hash(plant.x, plant.z, 9) * Math.PI * 2, 0);
    dummy.scale.setScalar(plant.s);
    dummy.updateMatrix();
    bucket.list.push(dummy.matrix.clone());
    trunks.push({ x: plant.x, z: plant.z, r: 0.35 * plant.s, topY: py + 7.5 * plant.s });
  }
  for (const bucket of buckets.values()) {
    const mesh = new THREE.InstancedMesh(bucket.geometry, bucket.material, bucket.list.length);
    bucket.list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  group.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  return { group, trunks, blocks: settlement.blocks };
}

export class WorldTerrain {
  readonly group = new THREE.Group();
  private chunks = new Map<number, Chunk>();
  private material: THREE.MeshStandardMaterial;
  private seaMaterial = new THREE.MeshStandardMaterial({ color: 0x0e5e7e, roughness: 0.14, metalness: 0.68 });
  private seaMesh: THREE.Mesh;
  private roadsMesh: THREE.Mesh | null = null;
  private owned: THREE.BufferGeometry[] = [];
  private decals: THREE.Mesh[] = [];
  private volcanoes = createVolcanoes();
  private job: { key: number; steps: BuildSteps<void> } | null;
  private lastElapsed = 0;

  constructor() {
    const pbr = getTerrainPbrTextures();
    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: false,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.55,
      ...(pbr
        ? {
            normalMap: pbr.normalMap,
            normalScale: new THREE.Vector2(0.85, 0.85),
            roughnessMap: pbr.roughnessMap,
          }
        : {}),
    });
    markSharedMaterial(this.material);
    this.job = { key: -1, steps: this.buildFar() };
    const shape = new THREE.Shape();
    const zFrom = ORIGIN_Z;
    const zTo = ORIGIN_Z + CHUNKS_Z * CHUNK;
    shape.moveTo(ORIGIN_X - 900, -zFrom);
    for (let z = zFrom; z <= zTo; z += 50) shape.lineTo(coastX(z) + 30, -z);
    shape.lineTo(ORIGIN_X - 900, -zTo);
    const sea = new THREE.Mesh(new THREE.ShapeGeometry(shape), this.seaMaterial);
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = SEA_LEVEL;
    this.seaMesh = sea;
    this.group.add(sea, this.volcanoes);
    this.owned.push(sea.geometry);
    this.decals.push(this.volcanoes);
  }

  private *buildFar(): BuildSteps<void> {
    const far = yield* gridMesh(ORIGIN_X, ORIGIN_Z, CELLS_X / FAR_CELLS, CELLS_Z / FAR_CELLS, CELL * FAR_CELLS, (x, z) => {
      let low = terrainHeight(x, z);
      const land = low > SEA_LEVEL;
      for (const [dx, dz] of [[18, 0], [-18, 0], [0, 18], [0, -18]]) low = Math.min(low, terrainHeight(x + dx, z + dz));
      if (isNearMetroSubterranean(x, z)) return low - 28.0;
      return land ? Math.max(low - 2.5, 0.45) : -3.5;
    }, this.material);
    this.group.add(far);
    this.owned.push(far.geometry);
    const roads = yield* buildRoadMesh(terrainHeight);
    const signs = buildSignMesh(terrainHeight);
    this.roadsMesh = roads;
    this.group.add(roads, signs);
    this.decals.push(roads, signs);
  }

  private *addChunk(key: number): BuildSteps<void> {
    const chunk = yield* buildChunk(key % CHUNKS_X, Math.floor(key / CHUNKS_X), this.material);
    this.chunks.set(key, chunk);
    this.group.add(chunk.group);
  }

  private run(budgetMs: number): void {
    const start = performance.now();
    while (this.job && performance.now() - start < budgetMs) {
      if (this.job.steps.next().done) this.job = null;
    }
  }

  get busy(): boolean {
    return this.job !== null;
  }

  get roadMesh(): THREE.Mesh | null {
    return this.roadsMesh;
  }

  get seaMeshHandle(): THREE.Mesh {
    return this.seaMesh;
  }

  setSeaMaterial(mat: THREE.Material): void {
    this.seaMesh.material = mat;
  }

  /** Modulates terrain PBR roughness & specular response smoothly with atmospheric wetness. */
  public setWetness(wetness: number): void {
    const w = Math.max(0, Math.min(1, wetness));
    this.material.roughness = 0.92 - w * 0.36;
    this.material.envMapIntensity = 0.55 + w * 0.5;
  }

  update(x: number, z: number, budgetMs: number, vx = 0, vz = 0, elapsed = 0, raining = false): void {
    this.volcanoes.position.set(x, 0, z);
    this.volcanoes.visible = x > -1000;
    this.lastElapsed = elapsed;
    // Gentle ocean wave bob & shimmering roughness (when using default sea material)
    this.seaMesh.position.y = SEA_LEVEL + Math.sin(elapsed * 1.4) * 0.12;
    if (this.seaMesh.material === this.seaMaterial) {
      this.seaMaterial.roughness = raining ? 0.28 : 0.12 + Math.sin(elapsed * 0.9) * 0.03;
    }
    // Look-ahead streaming anchor when moving fast so chunks ahead build before arrival
    const speed = Math.hypot(vx, vz);
    const lead = speed > 5 ? Math.min(3.5, 1.5 + speed * 0.08) : 0;
    const focusX = x + vx * lead;
    const focusZ = z + vz * lead;

    // Unload at most 1 far chunk per frame to avoid GC/GPU disposal spikes
    for (const [key, chunk] of this.chunks) {
      if (this.distance(key % CHUNKS_X, Math.floor(key / CHUNKS_X), x, z) > UNLOAD_RADIUS) {
        this.drop(key, chunk);
        break;
      }
    }
    const wanted: { key: number; d: number }[] = [];
    const reach = Math.ceil(LOAD_RADIUS / CHUNK) + 1;
    const ci = Math.floor((focusX - ORIGIN_X) / CHUNK);
    const cj = Math.floor((focusZ - ORIGIN_Z) / CHUNK);
    for (let i = Math.max(0, ci - reach); i <= Math.min(CHUNKS_X - 1, ci + reach); i++) {
      for (let j = Math.max(0, cj - reach); j <= Math.min(CHUNKS_Z - 1, cj + reach); j++) {
        const key = j * CHUNKS_X + i;
        const d = this.distance(i, j, focusX, focusZ);
        if (d < LOAD_RADIUS && !this.chunks.has(key)) wanted.push({ key, d });
      }
    }
    wanted.sort((a, b) => a.d - b.d);
    const under = wanted[0]?.d === 0 ? wanted[0].key : null;
    // Never synchronously build a full chunk on the main thread (causes 150-600ms freeze);
    // instead, preempt any distant background chunk job and give the immediate chunk a small boost.
    if (under !== null && this.job?.key !== under && this.job?.key !== -1) {
      this.job = { key: under, steps: this.addChunk(under) };
    }
    if (!this.job && wanted.length) this.job = { key: wanted[0].key, steps: this.addChunk(wanted[0].key) };
    this.run(budgetMs > 10 ? budgetMs : under !== null ? Math.min(budgetMs * 2.2, 8) : budgetMs);
  }

  blockedByTree(x: number, z: number, radius: number, playerY?: number): boolean {
    const i = Math.floor((x - ORIGIN_X) / CHUNK);
    const j = Math.floor((z - ORIGIN_Z) / CHUNK);
    const chunk = this.chunks.get(j * CHUNKS_X + i);
    if (
      chunk &&
      chunk.trunks.some(
        (t) => (playerY === undefined || playerY < t.topY - 0.25) && Math.hypot(t.x - x, t.z - z) < t.r + radius,
      )
    ) {
      return true;
    }
    for (const dx of [-12, 12]) {
      for (const dz of [-12, 12]) {
        const near = this.chunks.get(Math.floor((z + dz - ORIGIN_Z) / CHUNK) * CHUNKS_X + Math.floor((x + dx - ORIGIN_X) / CHUNK));
        if (
          near?.blocks.some(
            (block) => (playerY === undefined || playerY < block.topY - 0.25) && blockHit(block, x, z, radius),
          )
        ) {
          return true;
        }
      }
    }
    return false;
  }

  /** Highest walkable rooftop Y at (x, z) for settlement buildings the player is above or landing on. */
  rooftopAt(x: number, z: number, fromY: number): number | null {
    let best: number | null = null;
    for (const dx of [-12, 12]) {
      for (const dz of [-12, 12]) {
        const near = this.chunks.get(Math.floor((z + dz - ORIGIN_Z) / CHUNK) * CHUNKS_X + Math.floor((x + dx - ORIGIN_X) / CHUNK));
        if (!near) continue;
        for (const block of near.blocks) {
          if (fromY >= block.topY - 0.65 && blockHit(block, x, z, 0.25)) {
            if (best === null || block.topY > best) best = block.topY;
          }
        }
      }
    }
    return best;
  }

  get chunkCount(): number {
    return this.chunks.size;
  }

  dispose(): void {
    for (const [key, chunk] of this.chunks) this.drop(key, chunk);
    for (const geo of this.owned) geo.dispose();
    if (!isSharedMaterial(this.material)) this.material.dispose();
    for (const mesh of this.decals) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (isSharedMaterial(mat)) continue;
        const std = mat as THREE.MeshStandardMaterial;
        if (!isSharedTexture(std.map)) std.map?.dispose();
        if (!isSharedTexture(std.normalMap)) std.normalMap?.dispose();
        if (!isSharedTexture(std.roughnessMap)) std.roughnessMap?.dispose();
        mat.dispose();
      }
      mesh.geometry.dispose();
    }
    this.seaMaterial.dispose();
    this.group.removeFromParent();
  }

  private distance(i: number, j: number, x: number, z: number): number {
    const x0 = ORIGIN_X + i * CHUNK;
    const z0 = ORIGIN_Z + j * CHUNK;
    return Math.hypot(Math.max(x0 - x, x - x0 - CHUNK, 0), Math.max(z0 - z, z - z0 - CHUNK, 0));
  }

  private drop(key: number, chunk: Chunk): void {
    this.group.remove(chunk.group);
    chunk.group.traverse((o) => {
      const mesh = o as THREE.InstancedMesh;
      if (mesh.isInstancedMesh) mesh.dispose();
      else if (mesh.isMesh) mesh.geometry.dispose();
    });
    this.chunks.delete(key);
  }
}
