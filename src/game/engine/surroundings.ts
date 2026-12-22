import * as THREE from 'three';
import type { VenueTheme } from '../types';
import { getRockGeometry, getTreeGeometry, type RockKind, type TreeLod, type TreeSpecies } from './flora';
import { getNatureMaterials } from './natureGeometry';

/**
 * Low-poly "world around the plaza": rolling terrain that climbs away from the
 * playable area plus instanced houses, churches and trees, so the background
 * reads as a place (Quito's valley, Guayaquil's riverside, the páramo…) instead
 * of a flat green plane. Everything is instanced: a region costs ~8 draw calls.
 */

export type SurroundRegion = 'quito' | 'sierra_town' | 'guayaquil' | 'andes_wild' | 'jungle' | 'island';

const VENUE_REGION: Partial<Record<VenueTheme, SurroundRegion>> = {
  carondelet: 'quito',
  gradas_garcia_moreno: 'quito',
  chimbacalle_tren: 'quito',
  basilica_quito: 'quito',
  panecillo_quito: 'quito',
  arbolito_paro: 'quito',
  escuela_policia: 'quito',
  quitofest_bicentenario: 'quito',
  hospital_30s: 'quito',
  estadio_atahualpa_2001: 'quito',
  mitad_del_mundo: 'sierra_town',
  catedral_cuenca: 'sierra_town',
  cruces_guayaquil_1922: 'guayaquil',
  malecon_abdala: 'guayaquil',
  las_penas_guayaquil: 'guayaquil',
  malvinas_guayaquil: 'guayaquil',
  tc_television: 'guayaquil',
  feriado_bancario: 'guayaquil',
  laguna_yambo_avc: 'andes_wild',
  casa_del_arbol_banos: 'andes_wild',
  giro_carapaz_2019: 'andes_wild',
  lago_agrio: 'jungle',
  mataje_frontera: 'jungle',
  galapagos_tortugas: 'island',
  // laguna_quilotoa (sunken crater water) and atlanta_1996 (abroad) keep the plain ground.
};

/** Venues with a river/sea strip in front of the plaza (z ≈ 13…48) that must stay flat. */
/**
 * Venues with a walkable, real-scale HD landmark behind the plaza (see glbLandmarks.ts): keep the
 * ground flat and free of houses and trees down to this depth so the landmark has room to stand.
 */
const LANDMARK_FLAT_ZMIN: Partial<Record<VenueTheme, number>> = {
  carondelet: -70,
  gradas_garcia_moreno: -70,
  panecillo_quito: -155,
  mitad_del_mundo: -34,
  las_penas_guayaquil: -150,
  basilica_quito: -182,
  catedral_cuenca: -130,
  laguna_quilotoa: -205,
  casa_del_arbol_banos: -218,
};

/** Half-width of the flat zone for landmarks wider than the default 30 m. */
const LANDMARK_FLAT_X: Partial<Record<VenueTheme, number>> = {
  carondelet: 46,
  gradas_garcia_moreno: 46,
  panecillo_quito: 78,
  las_penas_guayaquil: 72,
  basilica_quito: 34,
  catedral_cuenca: 37,
  laguna_quilotoa: 100,
  casa_del_arbol_banos: 48,
};

const FRONT_WATER = new Set<VenueTheme>([
  'cruces_guayaquil_1922',
  'laguna_yambo_avc',
  'malecon_abdala',
  'mataje_frontera',
  'galapagos_tortugas',
]);

interface RegionStyle {
  /** Asymptotic hill height and how fast it is reached (world units). */
  hillMax: number;
  hillReach: number;
  noiseAmp: number;
  houseDensity: number;
  houseReach: number;
  walls: number[];
  roofs: number[];
  flatRoofShare: number;
  churches: number;
  domeHex: number;
  towers: number;
  treeDensity: number;
  trees: TreeSpecies[];
  treeScale: number;
  rockDensity: number;
  rockKind: RockKind;
  ground: { low: number; mid: number; high: number; fields?: number[] };
}

const STYLES: Record<SurroundRegion, RegionStyle> = {
  quito: {
    hillMax: 30,
    hillReach: 52,
    noiseAmp: 3.2,
    houseDensity: 0.82,
    houseReach: 70,
    walls: [0xf3efe6, 0xeadcb8, 0xd9b26f, 0x9fc3d6, 0xd99a6c, 0xb9cfa5, 0xe6b8a8, 0xb8b4ad, 0xa65b3d, 0xf5f1e8],
    roofs: [0xb5532c, 0x9c4524, 0xc4673a, 0xa8492a],
    flatRoofShare: 0.3,
    churches: 9,
    domeHex: 0x4f8f86,
    towers: 0,
    treeDensity: 0.1,
    trees: ['eucalyptus', 'alder'],
    treeScale: 0.9,
    rockDensity: 0.008,
    rockKind: 'andesite',
    ground: { low: 0x7a8a5c, mid: 0x5f7d4a, high: 0x8a8f5a },
  },
  sierra_town: {
    hillMax: 26,
    hillReach: 48,
    noiseAmp: 3.6,
    houseDensity: 0.34,
    houseReach: 38,
    walls: [0xf5f1e8, 0xf3efe6, 0xeadcb8, 0xd9c39a, 0xc9d8e4],
    roofs: [0xb5532c, 0x9c4524, 0xc4673a],
    flatRoofShare: 0.08,
    churches: 4,
    domeHex: 0x3b82c4,
    towers: 0,
    treeDensity: 0.14,
    trees: ['eucalyptus', 'capuli'],
    treeScale: 0.9,
    rockDensity: 0.02,
    rockKind: 'andesite',
    ground: {
      low: 0x6f8a4e,
      mid: 0x5e7d45,
      high: 0x9a9260,
      fields: [0x8fa858, 0xb8a55c, 0x6f9a4a, 0xa7864f, 0x7d9a3f, 0xc2b36a],
    },
  },
  guayaquil: {
    hillMax: 4,
    hillReach: 40,
    noiseAmp: 0.8,
    houseDensity: 0.72,
    houseReach: 62,
    walls: [0xf2c94c, 0x5aa9e6, 0xe85d4a, 0x7bc47f, 0xf29e4c, 0xf5f1e8, 0xc78bd6, 0x4fc3c3],
    roofs: [0x9aa3ab, 0xb5532c, 0x7f8a93],
    flatRoofShare: 0.55,
    churches: 2,
    domeHex: 0xe9e4d8,
    towers: 26,
    treeDensity: 0.08,
    trees: ['coconut', 'royalPalm', 'ceibo'],
    treeScale: 0.85,
    rockDensity: 0.006,
    rockKind: 'river',
    ground: { low: 0x8a8a62, mid: 0x7d8f55, high: 0x6f8a4e },
  },
  andes_wild: {
    hillMax: 36,
    hillReach: 46,
    noiseAmp: 5,
    houseDensity: 0.05,
    houseReach: 55,
    walls: [0xf3efe6, 0xd9c39a, 0xa65b3d],
    roofs: [0xb5532c, 0x8a6a4a],
    flatRoofShare: 0,
    churches: 0,
    domeHex: 0xffffff,
    towers: 0,
    treeDensity: 0.16,
    trees: ['eucalyptus', 'alder'],
    treeScale: 0.9,
    rockDensity: 0.06,
    rockKind: 'andesite',
    ground: {
      low: 0x6c8c48,
      mid: 0x5b7a42,
      high: 0xa69a62,
      fields: [0x8fa858, 0xb8a55c, 0x6f9a4a, 0xa7864f, 0xc2b36a],
    },
  },
  jungle: {
    hillMax: 14,
    hillReach: 44,
    noiseAmp: 2.6,
    houseDensity: 0.03,
    houseReach: 30,
    walls: [0x8a6a4a, 0xa6805a],
    roofs: [0x8f8f7a, 0x6b6b5c],
    flatRoofShare: 0,
    churches: 0,
    domeHex: 0xffffff,
    towers: 0,
    treeDensity: 0.62,
    trees: ['kapok', 'amazonPalm'],
    treeScale: 0.72,
    rockDensity: 0.015,
    rockKind: 'mossy',
    ground: { low: 0x3f6b33, mid: 0x2f5a2c, high: 0x3a6630 },
  },
  island: {
    hillMax: 9,
    hillReach: 40,
    noiseAmp: 2.2,
    houseDensity: 0,
    houseReach: 0,
    walls: [0xffffff],
    roofs: [0xffffff],
    flatRoofShare: 0,
    churches: 0,
    domeHex: 0xffffff,
    towers: 0,
    treeDensity: 0.12,
    trees: ['scalesia', 'cactus'],
    treeScale: 0.85,
    rockDensity: 0.14,
    rockKind: 'lava',
    ground: { low: 0x6e6152, mid: 0x5b5148, high: 0x7d8a52 },
  },
};

// ---- deterministic helpers -------------------------------------------------

const hash = (x: number, z: number, seed = 0) => {
  const s = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

const noise = (x: number, z: number) =>
  Math.sin(x * 0.061 + 1.7) * Math.cos(z * 0.053 - 0.4) +
  0.55 * Math.sin(x * 0.13 + z * 0.097 + 2.1) +
  0.3 * Math.cos(x * 0.21 - z * 0.24 + 0.6);

const smooth = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

interface FlatZone {
  x: number;
  zMin: number;
  zMax: number;
  /** Skip the terrain's stand-in Cerro Santa Ana bump (the venue shows the real HD hill). */
  noSantaAnaBump?: boolean;
}

/** Distance from (x, z) to the flat, playable rectangle (0 inside). */
const outside = (x: number, z: number, f: FlatZone) => {
  const dx = Math.max(Math.abs(x) - f.x, 0);
  const dz = Math.max(f.zMin - z, z - f.zMax, 0);
  return Math.hypot(dx, dz);
};

const SINK = -0.5;

/**
 * White facade with a grid of windows (and a door on the ground floor) that the
 * per-instance wall colour tints. Shared by every region, built once.
 */
const facadeCache = new Map<string, THREE.CanvasTexture>();
const facadeTexture = (floors: number, bays: number, door: boolean) => {
  const key = `${floors}x${bays}${door ? 'd' : ''}`;
  const hit = facadeCache.get(key);
  if (hit) return hit;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  // Plinth band (mostly below ground on slopes)
  const plinth = S * 0.16;
  g.fillStyle = '#cfc8bd';
  g.fillRect(0, S - plinth, S, plinth);
  const usable = S - plinth - S * 0.06;
  const rowH = usable / floors;
  const bayW = S / bays;
  for (let f = 0; f < floors; f++) {
    for (let b = 0; b < bays; b++) {
      const groundDoor = door && f === floors - 1 && b === Math.floor(bays / 2);
      const w = bayW * (groundDoor ? 0.5 : 0.46);
      const h = rowH * (groundDoor ? 0.82 : 0.56);
      const x = b * bayW + (bayW - w) / 2;
      const y = S * 0.06 + f * rowH + (groundDoor ? rowH - h : rowH * 0.2);
      g.fillStyle = '#e9e4da';
      g.fillRect(x - 2, y - 2, w + 4, h + 4);
      g.fillStyle = groundDoor ? '#6b4a32' : '#3d4b5a';
      g.fillRect(x, y, w, h);
      if (!groundDoor) {
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.fillRect(x + w * 0.46, y, w * 0.08, h);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  facadeCache.set(key, tex);
  return tex;
};
const TERRAIN_SIZE = 330;
const TERRAIN_SEGS = 110;

interface Placement {
  x: number;
  z: number;
  y: number;
  s: number;
}

const NEAR_RING = 20;

const scatter = (
  group: THREE.Group,
  items: Placement[],
  flat: FlatZone,
  scale: number,
  kinds: number,
  source: (kind: number, lod: TreeLod) => { geometry: THREE.BufferGeometry; material: THREE.Material },
) => {
  const buckets = new Map<string, { kind: number; lod: TreeLod; list: Array<Placement & { id: number }> }>();
  items.forEach((item, id) => {
    const kind = Math.floor(hash(id, 2, 21) * kinds);
    const lod: TreeLod = outside(item.x, item.z, flat) < NEAR_RING ? 1 : 2;
    const sector = Math.floor(((Math.atan2(item.x, item.z) + Math.PI) / (Math.PI * 2)) * 4) % 4;
    const key = `${kind}:${lod}:${sector}`;
    const bucket = buckets.get(key) ?? { kind, lod, list: [] };
    bucket.list.push({ ...item, id });
    buckets.set(key, bucket);
  });
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  buckets.forEach(({ kind, lod, list }) => {
    const { geometry, material } = source(kind, lod);
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((t, i) => {
      dummy.position.set(t.x, t.y - 0.3, t.z);
      dummy.rotation.set(0, hash(t.id, 1, 16) * Math.PI * 2, 0);
      dummy.scale.setScalar(t.s * scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint.setScalar(0.82 + hash(t.id, 6, 13) * 0.32));
    });
    group.add(mesh);
  });
};

// ---- builder ---------------------------------------------------------------

interface BuiltRegion {
  group: THREE.Group;
  heightAt: (x: number, z: number) => number;
}

const buildRegion = (region: SurroundRegion, flat: FlatZone): BuiltRegion => {
  const st = STYLES[region];
  const group = new THREE.Group();
  group.name = `surroundings_${region}`;

  const heightAt = (x: number, z: number) => {
    const d = outside(x, z, flat);
    if (d <= 0) return SINK;
    const rise = st.hillMax * (1 - Math.exp(-d / st.hillReach));
    const n = noise(x, z) * st.noiseAmp * smooth(0, 18, d);
    let h = SINK + rise + n;
    if (region === 'guayaquil' && !flat.noSantaAnaBump) {
      // Cerro Santa Ana: one lone hill on the riverside skyline.
      const hd = Math.hypot(x + 74, z + 58);
      h += 17 * Math.exp(-(hd * hd) / (2 * 20 * 20));
    }
    return h;
  };

  // Terrain ---------------------------------------------------------------
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color(st.ground.low);
  const cMid = new THREE.Color(st.ground.mid);
  const cHigh = new THREE.Color(st.ground.high);
  const fieldCols = (st.ground.fields ?? []).map((h) => new THREE.Color(h));
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const t = Math.min(1, Math.max(0, h / st.hillMax));
    tmp.copy(cLow).lerp(cMid, smooth(0, 0.45, t)).lerp(cHigh, smooth(0.55, 1, t));
    if (fieldCols.length > 0 && t > 0.05 && t < 0.7) {
      // Andean patchwork: rotated grid of chacras in mixed crop colours.
      const u = Math.floor((x * 0.82 + z * 0.57) / 13);
      const v = Math.floor((-x * 0.57 + z * 0.82) / 9);
      tmp.lerp(fieldCols[Math.floor(hash(u, v, 3) * fieldCols.length)], 0.62);
    }
    tmp.offsetHSL(0, 0, (hash(Math.round(x), Math.round(z), 9) - 0.5) * 0.05);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  terrain.receiveShadow = false;
  group.add(terrain);

  // Placement pass --------------------------------------------------------
  const houses: { x: number; z: number; y: number; w: number; d: number; h: number; yaw: number; tall: boolean }[] = [];
  const trees: Placement[] = [];
  const rocks: Placement[] = [];
  const STEP = 4.6;
  const half = TERRAIN_SIZE / 2 - 12;
  for (let gx = -half; gx <= half; gx += STEP) {
    for (let gz = -half; gz <= half; gz += STEP) {
      const x = gx + (hash(gx, gz, 1) - 0.5) * STEP * 0.7;
      const z = gz + (hash(gx, gz, 2) - 0.5) * STEP * 0.7;
      const d = outside(x, z, flat);
      if (d < 2.5) continue;
      const y = heightAt(x, z);
      const r = hash(gx, gz, 4);
      const barrio = noise(x * 1.7 + 40, z * 1.7 - 20);
      const dens = st.houseDensity * (d < st.houseReach ? 1 : Math.exp(-(d - st.houseReach) / 14));
      if (barrio > -0.55 && r < dens) {
        const tall = st.towers > 0 && Math.hypot(x - 46, z + 44) < 30 && hash(gx, gz, 5) < 0.5;
        houses.push({
          x,
          z,
          y,
          w: 2.8 + hash(gx, gz, 6) * 2.2,
          d: 2.8 + hash(gx, gz, 7) * 2.0,
          h: tall ? 10 + hash(gx, gz, 8) * 22 : 2.6 + hash(gx, gz, 8) * (d < 20 ? 4.2 : 3),
          yaw: Math.atan2(x, z) + (hash(gx, gz, 10) - 0.5) * 0.35,
          tall,
        });
      } else if (hash(gx, gz, 11) < st.treeDensity * (barrio < -0.3 ? 2.2 : 1)) {
        trees.push({ x, z, y, s: 0.8 + hash(gx, gz, 12) * 0.7 });
      } else if (hash(gx, gz, 17) < st.rockDensity) {
        rocks.push({ x, z, y, s: 0.35 + Math.pow(hash(gx, gz, 18), 2) * 1.5 });
      }
    }
  }

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const pick = (list: number[], i: number, seed: number) => list[Math.floor(hash(i, seed, 13) * list.length)];

  // Houses: body + hip roof, both instanced -------------------------------
  if (houses.length > 0) {
    const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const smallCount = houses.filter((h) => !h.tall).length;
    const tallCount = houses.length - smallCount;
    const smallBodies = new THREE.InstancedMesh(
      boxGeo,
      new THREE.MeshLambertMaterial({ map: facadeTexture(2, 2, true) }),
      Math.max(1, smallCount),
    );
    smallBodies.count = smallCount;
    const tallBodies = new THREE.InstancedMesh(
      boxGeo,
      new THREE.MeshLambertMaterial({ map: facadeTexture(7, 3, false) }),
      Math.max(1, tallCount),
    );
    tallBodies.count = tallCount;
    let si = 0;
    let ti = 0;
    const roofGeo = new THREE.ConeGeometry(0.75, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
    const roofs = new THREE.InstancedMesh(roofGeo, new THREE.MeshLambertMaterial(), houses.length);
    houses.forEach((hs, i) => {
      // Sink the base so a house on a slope never floats.
      const base = hs.y - 1.2;
      const height = hs.h + 1.2;
      dummy.position.set(hs.x, base, hs.z);
      dummy.rotation.set(0, hs.yaw, 0);
      dummy.scale.set(hs.w, height, hs.d);
      dummy.updateMatrix();
      if (hs.tall) {
        tallBodies.setMatrixAt(ti, dummy.matrix);
        col.setHex(pick([0xd8dde3, 0xb9c4cf, 0x8fa3b5, 0xe9e4d8], i, 1));
        tallBodies.setColorAt(ti++, col);
      } else {
        smallBodies.setMatrixAt(si, dummy.matrix);
        col.setHex(pick(st.walls, i, 2));
        smallBodies.setColorAt(si++, col);
      }

      const flatRoof = hs.tall || hash(i, 3, 14) < st.flatRoofShare;
      dummy.position.set(hs.x, base + height, hs.z);
      dummy.scale.set(hs.w * 1.18, flatRoof ? 0.18 : 1.1 + hash(i, 4, 15) * 0.8, hs.d * 1.18);
      dummy.updateMatrix();
      roofs.setMatrixAt(i, dummy.matrix);
      col.setHex(flatRoof ? 0x9aa0a6 : pick(st.roofs, i, 5));
      roofs.setColorAt(i, col);
    });
    group.add(smallBodies, tallBodies, roofs);
  }

  // Churches: white bell towers with a cap, and a few domes ---------------
  if (st.churches > 0 && houses.length > 0) {
    const towers = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      new THREE.MeshLambertMaterial({ color: 0xf5f1e8 }),
      st.churches * 2,
    );
    const caps = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.8, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0),
      new THREE.MeshLambertMaterial({ color: 0xb5532c }),
      st.churches * 2,
    );
    const domes = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: st.domeHex }),
      st.churches,
    );
    const nave = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      new THREE.MeshLambertMaterial({ color: 0xeee7d8 }),
      st.churches,
    );
    // Spread churches around the ring by picking houses at evenly spaced angles.
    const near = houses.filter((h) => !h.tall && outside(h.x, h.z, flat) < 45);
    for (let c = 0; c < st.churches; c++) {
      const target = (c / st.churches) * Math.PI * 2 + 0.3;
      let best = near[0];
      let bestErr = Infinity;
      for (const h of near) {
        const a = Math.atan2(h.x, h.z);
        const err = Math.abs(Math.atan2(Math.sin(a - target), Math.cos(a - target)));
        const dist = outside(h.x, h.z, flat);
        const score = err + Math.abs(dist - 16) * 0.01;
        if (score < bestErr) {
          bestErr = score;
          best = h;
        }
      }
      if (!best) break;
      const base = best.y - 1.2;
      const yaw = best.yaw;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const sx = Math.cos(yaw);
      const sz = -Math.sin(yaw);
      dummy.rotation.set(0, yaw, 0);
      dummy.position.set(best.x, base, best.z);
      dummy.scale.set(6, 7.5, 11);
      dummy.updateMatrix();
      nave.setMatrixAt(c, dummy.matrix);
      dummy.position.set(best.x - fx * 1.5, base + 7.5, best.z - fz * 1.5);
      dummy.scale.set(3.2, 3.2, 3.2);
      dummy.updateMatrix();
      domes.setMatrixAt(c, dummy.matrix);
      [-1, 1].forEach((side, k) => {
        const tx = best.x + fx * 5 + sx * side * 2.6;
        const tz = best.z + fz * 5 + sz * side * 2.6;
        dummy.position.set(tx, base, tz);
        dummy.scale.set(2, 13, 2);
        dummy.updateMatrix();
        towers.setMatrixAt(c * 2 + k, dummy.matrix);
        dummy.position.set(tx, base + 13, tz);
        dummy.scale.set(2.3, 2.6, 2.3);
        dummy.updateMatrix();
        caps.setMatrixAt(c * 2 + k, dummy.matrix);
      });
    }
    group.add(nave, towers, caps, domes);
  }

  // Trees and rocks ---------------------------------------------------------
  const mats = getNatureMaterials();
  scatter(group, trees, flat, st.treeScale, st.trees.length * 2, (kind, lod) => ({
    geometry: getTreeGeometry(st.trees[Math.floor(kind / 2)], kind % 2, lod).wood,
    material: mats.lod,
  }));
  scatter(group, rocks, flat, 1, 2, (kind, lod) => ({
    geometry: getRockGeometry(st.rockKind, kind, lod === 1 ? 1 : 0),
    material: mats.rock,
  }));

  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      // Instances spread across the whole valley: the default sphere is too small.
      if ((m as THREE.InstancedMesh).isInstancedMesh) {
        (m as THREE.InstancedMesh).computeBoundingSphere();
      }
    }
  });

  return { group, heightAt };
};

export interface Surroundings {
  /** Show the scenery for this venue (or none). Returns true if a region is active. */
  setVenue: (venue: VenueTheme) => boolean;
  /**
   * How far to raise a distant prop whose footprint is centred at (x, z) with
   * the given radius so it sits on the hills (never floating above them).
   */
  liftFor: (x: number, z: number, radius: number) => number;
}

export function createSurroundings(parent: THREE.Group): Surroundings {
  const cache = new Map<string, BuiltRegion>();
  let active: BuiltRegion | null = null;

  return {
    setVenue: (venue) => {
      const region = VENUE_REGION[venue];
      if (active) active.group.visible = false;
      active = null;
      if (!region) return false;
      const water = FRONT_WATER.has(venue);
      const zMin = LANDMARK_FLAT_ZMIN[venue] ?? -19;
      const flatX = LANDMARK_FLAT_X[venue] ?? (water ? 41 : 30);
      const noSantaAnaBump = venue === 'las_penas_guayaquil';
      const key = `${region}:${water ? 'w' : 'd'}:${zMin}:${flatX}:${noSantaAnaBump ? 'n' : 'b'}`;
      let built = cache.get(key);
      if (!built) {
        built = buildRegion(region, { x: flatX, zMin, zMax: water ? 60 : 30, noSantaAnaBump });
        cache.set(key, built);
        parent.add(built.group);
      }
      built.group.visible = true;
      active = built;
      return true;
    },
    liftFor: (x, z, radius) => {
      if (!active) return 0;
      let lowest = active.heightAt(x, z);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        lowest = Math.min(lowest, active.heightAt(x + Math.cos(a) * radius, z + Math.sin(a) * radius));
      }
      return Math.max(0, lowest);
    },
  };
}
