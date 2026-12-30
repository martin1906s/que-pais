import * as THREE from 'three';
import { markSharedAssets } from './assetCache';
import { withRepeat, type PhotoTexturePair } from './photoTextures';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createColonialFacadeTexture,
  createColonialStuccoTextures,
  createPathSlabTextures,
  type ColonialFacadeStyle,
  type MaterialTexturePair,
} from './textures';

/**
 * Set dressing for Quito's historic plaza (Plaza Grande in front of Carondelet):
 * rows of colonial houses, stone paths, bunting, benches, planters, flowerbeds,
 * vendor umbrellas and extra trees.
 *
 * Everything is purely decorative (no colliders) and kept away from the open play
 * area. Geometry is merged or instanced so the whole kit costs ~20 draw calls, and
 * it is built once and reused every time the venue loads.
 */

export interface ColonialKitMaterials {
  wood: THREE.Material;
  iron: THREE.Material;
  stone: THREE.Material;
  /** Roof tile set; it is re-mapped here in world units. */
  terracotta: PhotoTexturePair;
}

const FACADE_STYLES: ColonialFacadeStyle[] = [
  { wall: '#f3ede1', trim: '#1f4e8c', door: '#5b3a22', seed: 11 },
  { wall: '#e8c66f', trim: '#7a3b1f', door: '#4a2c18', seed: 23 },
  { wall: '#9cc3d3', trim: '#24476b', door: '#5b3a22', seed: 37 },
  { wall: '#f1e6d2', trim: '#2f6b4f', door: '#3f2616', seed: 41 },
  { wall: '#e7a98f', trim: '#6b2a26', door: '#4a2c18', seed: 59 },
];

/** Plaza floor rectangle (see plazaWorld): x ∈ [-26, 26], z ∈ [-16, 26]. */
export const PLAZA_FLOOR = { halfX: 26, minZ: -16, maxZ: 26 };
const MONUMENT = { x: 0, z: 11.5 };
/** Inner face of each house row. */
const ROW_FACE_X = 25.3;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();

function placed(geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  _q.setFromEuler(_e.set(rx, ry, rz));
  _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1));
  return geo.clone().applyMatrix4(_m);
}

function tint(geo: THREE.BufferGeometry, hex: string | number) {
  const c = new THREE.Color(hex);
  const n = geo.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function shadowed<T extends THREE.Mesh | THREE.InstancedMesh>(mesh: T, cast = true): T {
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

/** Stone paths: a ring around the monument, a cross of walkways and a border band. */
function buildPaths(aniso: number): THREE.Mesh {
  const pieces: THREE.BufferGeometry[] = [];
  const flat = (w: number, d: number, x: number, z: number) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, 0, z);
    pieces.push(g);
  };
  const ring = new THREE.RingGeometry(3.85, 5.2, 56, 1);
  ring.rotateX(-Math.PI / 2);
  ring.translate(MONUMENT.x, 0, MONUMENT.z);
  pieces.push(ring.toNonIndexed());

  const { halfX, maxZ } = PLAZA_FLOOR;
  const band = 1.3;
  // Border band just inside the plaza edge (front band sits under the palace steps)
  flat(halfX * 2, band, 0, maxZ - band / 2);
  flat(halfX * 2, band, 0, -8.6 + band / 2);
  flat(band, maxZ + 8.6 - band * 2, -halfX + band / 2, (maxZ - 8.6) / 2);
  flat(band, maxZ + 8.6 - band * 2, halfX - band / 2, (maxZ - 8.6) / 2);
  // North–south axis from the palace steps to the south edge, broken by the ring
  flat(3.2, MONUMENT.z - 5.1 - (-8.6 + band), 0, (MONUMENT.z - 5.1 + (-8.6 + band)) / 2);
  flat(3.2, maxZ - band - (MONUMENT.z + 5.1), 0, (maxZ - band + MONUMENT.z + 5.1) / 2);
  // East–west axis through the monument
  const ewLen = halfX - band - 5.1;
  flat(ewLen, 2.4, -(5.1 + ewLen / 2), MONUMENT.z);
  flat(ewLen, 2.4, 5.1 + ewLen / 2, MONUMENT.z);

  const geo = mergeGeometries(pieces.map((p) => (p.index ? p.toNonIndexed() : p)))!;
  // World-space UVs: one texture repeat per 2 m, whatever the piece's shape
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 2, pos.getZ(i) / 2);
  uv.needsUpdate = true;

  const tex = createPathSlabTextures(aniso);
  const mat = new THREE.MeshStandardMaterial({
    map: tex.map,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.012;
  mesh.receiveShadow = true;
  return mesh;
}

/** Two rows of painted two-storey houses with wooden balconies and teja roofs. */
function buildHouseRows(mats: ColonialKitMaterials, aniso: number): THREE.Group {
  const group = new THREE.Group();
  const widths = [5.2, 6.4, 4.8, 6.0, 5.6, 6.0];
  const heights = [7.6, 8.8, 7.2, 9.2, 8.0, 8.6];
  const depth = 6.5;

  const bodyParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const facadeParts: THREE.BufferGeometry[][] = FACADE_STYLES.map(() => []);
  const postSpots: Array<[number, number, number]> = [];
  const flowerSpots: Array<[number, number, number]> = [];

  const roofSlope = 7.4;
  const roofTile = { u: mats.terracotta.tileMetres, v: mats.terracotta.tileMetres };

  [-1, 1].forEach((side) => {
    let z = -13;
    widths.forEach((w0, idx) => {
      const i = side < 0 ? idx : widths.length - 1 - idx;
      const w = w0;
      const h = heights[(i + (side > 0 ? 2 : 0)) % heights.length];
      const style = (idx * 2 + (side > 0 ? 1 : 0)) % FACADE_STYLES.length;
      const zc = z + w / 2;
      const xc = side * (ROW_FACE_X + depth / 2);
      const faceX = side * ROW_FACE_X;
      const inward = -side; // direction the facade faces

      bodyParts.push(tint(placed(new THREE.BoxGeometry(depth, h, w), xc, h / 2, zc), FACADE_STYLES[style].wall));

      // Facade plane, a hair in front of the wall, facing the plaza
      const face = new THREE.PlaneGeometry(w, h);
      face.rotateY(inward > 0 ? Math.PI / 2 : -Math.PI / 2);
      face.translate(faceX + inward * 0.01, h / 2, zc);
      facadeParts[style].push(face);

      // Single-pitch teja roof draining toward the plaza, with a 0.8 m eave
      const roof = new THREE.BoxGeometry(roofSlope, 0.2, w + 0.3);
      const uv = roof.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) {
        const u = uv.getX(k);
        const v = uv.getY(k);
        uv.setXY(k, (v * (w + 0.3)) / roofTile.u, (u * roofSlope) / roofTile.v);
      }
      const tilt = 0.3;
      roofParts.push(placed(roof, xc + inward * 0.45, h + 0.75, zc, 0, 0, inward > 0 ? -tilt : tilt));

      // Wooden balcony on the upper floor (most houses)
      if (idx % 3 !== 2) {
        const bw = w * 0.82;
        const by = h * 0.5 + 0.05;
        const bx = faceX + inward * 0.55;
        woodParts.push(placed(new THREE.BoxGeometry(1.1, 0.16, bw), bx, by, zc));
        woodParts.push(placed(new THREE.BoxGeometry(0.1, 0.1, bw), faceX + inward * 1.05, by + 1.0, zc));
        woodParts.push(placed(new THREE.BoxGeometry(0.08, 0.08, bw), faceX + inward * 1.05, by + 0.2, zc));
        // Little tiled hood over the balcony
        const hood = new THREE.BoxGeometry(1.3, 0.1, bw + 0.2);
        roofParts.push(placed(hood, faceX + inward * 0.62, by + 2.55, zc, 0, 0, inward > 0 ? -0.35 : 0.35));
        for (let pz = -bw / 2 + 0.1; pz <= bw / 2 - 0.05; pz += 0.32) {
          postSpots.push([faceX + inward * 1.05, by + 0.6, zc + pz]);
        }
        for (let fz = -bw / 2 + 0.3; fz < bw / 2 - 0.2; fz += 0.7) {
          flowerSpots.push([faceX + inward * 1.12, by + 1.12, zc + fz]);
        }
      }
      // Cornice moulding under the eave
      woodParts.push(placed(new THREE.BoxGeometry(0.3, 0.22, w), faceX + inward * 0.12, h - 0.15, zc));
      z += w;
    });
  });

  const stucco = createColonialStuccoTextures('#f6f3ec', aniso);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: stucco.map,
    roughness: 0.88,
    vertexColors: true,
  });
  group.add(shadowed(new THREE.Mesh(mergeGeometries(bodyParts)!, bodyMat)));

  FACADE_STYLES.forEach((style, i) => {
    if (facadeParts[i].length === 0) return;
    const mat = new THREE.MeshStandardMaterial({
      map: createColonialFacadeTexture(style, aniso),
      roughness: 0.86,
    });
    group.add(shadowed(new THREE.Mesh(mergeGeometries(facadeParts[i])!, mat), false));
  });

  const roofTex = withRepeat(mats.terracotta, 1, 1);
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex.map, normalMap: roofTex.normalMap, roughness: 0.8 });
  group.add(shadowed(new THREE.Mesh(mergeGeometries(roofParts)!, roofMat)));

  const balconyWood = new THREE.MeshStandardMaterial({ color: 0x5a3720, roughness: 0.75 });
  group.add(shadowed(new THREE.Mesh(mergeGeometries(woodParts)!, balconyWood)));

  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.82, 0.06), balconyWood, postSpots.length);
  postSpots.forEach(([x, y, z], i) => {
    posts.setMatrixAt(i, _m.makeTranslation(x, y, z));
  });
  group.add(shadowed(posts));

  group.add(buildFlowers(flowerSpots, 0.22));
  return group;
}

const FLOWER_COLORS = [0xe63946, 0xffb703, 0xf72585, 0xffffff, 0x9d4edd, 0xfb8500];

/** Clusters of geranium-like blooms on a green cushion: one instanced mesh each. */
function buildFlowers(spots: Array<[number, number, number]>, radius: number): THREE.Group {
  const group = new THREE.Group();
  if (spots.length === 0) return group;
  const leaves = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(radius, 1),
    new THREE.MeshStandardMaterial({ color: 0x2f6b34, roughness: 0.9 }),
    spots.length,
  );
  const perSpot = 4;
  const blooms = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(radius * 0.38, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    spots.length * perSpot,
  );
  const c = new THREE.Color();
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  spots.forEach(([x, y, z], i) => {
    _m.compose(_p.set(x, y, z), _q.identity(), _s.set(1.15, 0.7, 1.15));
    leaves.setMatrixAt(i, _m);
    const hex = FLOWER_COLORS[i % FLOWER_COLORS.length];
    for (let k = 0; k < perSpot; k++) {
      const a = (k / perSpot) * Math.PI * 2 + rnd();
      _m.makeTranslation(x + Math.cos(a) * radius * 0.6, y + radius * 0.45, z + Math.sin(a) * radius * 0.6);
      blooms.setMatrixAt(i * perSpot + k, _m);
      blooms.setColorAt(i * perSpot + k, c.setHex(hex).offsetHSL(0, 0, (rnd() - 0.5) * 0.1));
    }
  });
  group.add(shadowed(leaves, false), shadowed(blooms, false));
  return group;
}

/** Benches, planters, monument flowerbed, umbrella stalls, bunting and its poles. */
function buildDressing(mats: ColonialKitMaterials): THREE.Group {
  const group = new THREE.Group();

  // --- Benches (wood slats + iron frame), facing into the plaza
  const benches: Array<[number, number, number]> = [
    [-23.6, 0.5, Math.PI / 2], [-23.6, 17, Math.PI / 2],
    [23.6, 0.5, -Math.PI / 2], [23.6, 17, -Math.PI / 2],
    [-12.6, -7.4, 0], [12.6, -7.4, 0],
  ];
  const seat = mergeGeometries([
    placed(new THREE.BoxGeometry(2.2, 0.08, 0.2), 0, 0.5, -0.16),
    placed(new THREE.BoxGeometry(2.2, 0.08, 0.2), 0, 0.5, 0.08),
    placed(new THREE.BoxGeometry(2.2, 0.08, 0.2), 0, 0.5, 0.32),
    placed(new THREE.BoxGeometry(2.2, 0.16, 0.06), 0, 0.86, -0.3, -0.18),
    placed(new THREE.BoxGeometry(2.2, 0.16, 0.06), 0, 1.08, -0.34, -0.18),
  ])!;
  const frame = mergeGeometries([
    placed(new THREE.BoxGeometry(0.08, 0.5, 0.62), -0.95, 0.25, 0.06),
    placed(new THREE.BoxGeometry(0.08, 0.5, 0.62), 0.95, 0.25, 0.06),
    placed(new THREE.BoxGeometry(0.06, 0.66, 0.06), -0.95, 0.82, -0.32, -0.18),
    placed(new THREE.BoxGeometry(0.06, 0.66, 0.06), 0.95, 0.82, -0.32, -0.18),
  ])!;
  const benchWood = new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.7 });
  const seats = new THREE.InstancedMesh(seat, benchWood, benches.length);
  const frames = new THREE.InstancedMesh(frame, mats.iron, benches.length);
  benches.forEach(([x, z, ry], i) => {
    _m.compose(_p.set(x, 0, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(1, 1, 1));
    seats.setMatrixAt(i, _m);
    frames.setMatrixAt(i, _m);
  });
  group.add(shadowed(seats), shadowed(frames));

  // --- Stone planters (urns) with flowers
  const urnSpots: Array<[number, number]> = [
    [-10.2, -6.4], [10.2, -6.4], [-23.6, 8.6], [23.6, 8.6], [-23.6, 22.4], [23.6, 22.4],
  ];
  const urnProfile = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.42, 0), new THREE.Vector2(0.46, 0.12),
    new THREE.Vector2(0.34, 0.22), new THREE.Vector2(0.38, 0.5), new THREE.Vector2(0.6, 0.82),
    new THREE.Vector2(0.66, 0.92), new THREE.Vector2(0.6, 0.96), new THREE.Vector2(0, 0.96),
  ];
  const urns = new THREE.InstancedMesh(new THREE.LatheGeometry(urnProfile, 16), mats.stone, urnSpots.length);
  const urnFlowers: Array<[number, number, number]> = [];
  urnSpots.forEach(([x, z], i) => {
    urns.setMatrixAt(i, _m.makeTranslation(x, 0, z));
    urnFlowers.push([x, 1.04, z]);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + i;
      urnFlowers.push([x + Math.cos(a) * 0.34, 0.98, z + Math.sin(a) * 0.34]);
    }
  });
  group.add(shadowed(urns));

  // --- Flowerbed ring on the monument's base step
  const bed: Array<[number, number, number]> = [];
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * Math.PI * 2;
    bed.push([MONUMENT.x + Math.cos(a) * 3.0, 0.56, MONUMENT.z + Math.sin(a) * 3.0]);
  }
  group.add(buildFlowers([...urnFlowers, ...bed], 0.26));

  // --- Vendor umbrellas with carts at the plaza corners
  const stalls: Array<[number, number, number]> = [
    [-18.5, 24.2, 0xd62828], [18.5, 24.2, 0x034ea2], [-17.5, -6.6, 0xffd100], [17.5, -6.6, 0x2a9d8f],
  ];
  const canopyGeo = new THREE.ConeGeometry(1.7, 0.7, 10, 1, true);
  const canopies = new THREE.InstancedMesh(
    canopyGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide }),
    stalls.length,
  );
  const cart = mergeGeometries([
    placed(new THREE.BoxGeometry(1.6, 0.8, 0.9), 0, 0.75, 0),
    placed(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6), 0, 1.25, 0),
  ])!;
  const carts = new THREE.InstancedMesh(cart, new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.75 }), stalls.length);
  const wheels = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14),
    mats.iron,
    stalls.length * 2,
  );
  const col = new THREE.Color();
  stalls.forEach(([x, z, hex], i) => {
    _m.makeTranslation(x, 2.75, z);
    canopies.setMatrixAt(i, _m);
    canopies.setColorAt(i, col.setHex(hex));
    carts.setMatrixAt(i, _m.makeTranslation(x, 0, z));
    for (let k = 0; k < 2; k++) {
      _m.compose(_p.set(x - 0.5 + k, 0.32, z + 0.5), _q.setFromEuler(_e.set(Math.PI / 2, 0, 0)), _s.set(1, 1, 1));
      wheels.setMatrixAt(i * 2 + k, _m);
    }
  });
  group.add(shadowed(canopies), shadowed(carts), shadowed(wheels));

  // --- Bunting: poles along both sides, strings across the ends and down the sides
  const poleX = 22.5;
  const poleZ = [-6, 8.5, 23];
  const poleTop = 6.9;
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, poleTop, 8), benchWood, poleZ.length * 2);
  let pi = 0;
  for (const sx of [-poleX, poleX]) {
    for (const pz of poleZ) poles.setMatrixAt(pi++, _m.makeTranslation(sx, poleTop / 2, pz));
  }
  group.add(shadowed(poles));

  const spans: Array<[THREE.Vector3, THREE.Vector3]> = [];
  const top = (x: number, z: number) => new THREE.Vector3(x, poleTop - 0.1, z);
  spans.push([top(-poleX, poleZ[0]), top(poleX, poleZ[0])]);
  spans.push([top(-poleX, poleZ[2]), top(poleX, poleZ[2])]);
  for (const sx of [-poleX, poleX]) {
    spans.push([top(sx, poleZ[0]), top(sx, poleZ[1])]);
    spans.push([top(sx, poleZ[1]), top(sx, poleZ[2])]);
  }
  const linePts: number[] = [];
  const flagSpots: Array<{ p: THREE.Vector3; yaw: number }> = [];
  const point = (a: THREE.Vector3, b: THREE.Vector3, t: number, sag: number) =>
    new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * sag);
  for (const [a, b] of spans) {
    const len = a.distanceTo(b);
    const sag = Math.min(1.4, len * 0.035);
    const steps = 24;
    for (let k = 0; k < steps; k++) {
      const p0 = point(a, b, k / steps, sag);
      const p1 = point(a, b, (k + 1) / steps, sag);
      linePts.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    }
    const yaw = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2;
    const count = Math.floor(len / 0.62);
    for (let k = 1; k < count; k++) flagSpots.push({ p: point(a, b, k / count, sag), yaw });
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
  group.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x3b3027 })));

  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, 0, 0.22, 0, 0, 0, -0.42, 0], 3));
  tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  const flags = new THREE.InstancedMesh(
    tri,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, side: THREE.DoubleSide }),
    flagSpots.length,
  );
  const tricolor = [0xffd100, 0xffd100, 0x034ea2, 0xed1c24];
  flagSpots.forEach(({ p, yaw }, i) => {
    _m.compose(p, _q.setFromEuler(_e.set(0, yaw, 0)), _s.set(1, 1, 1));
    flags.setMatrixAt(i, _m);
    flags.setColorAt(i, col.setHex(tricolor[i % tricolor.length]));
  });
  flags.castShadow = true;
  group.add(flags);

  return group;
}

let kitCache: THREE.Group | null = null;
let pathsCache: THREE.Mesh | null = null;

/**
 * Ensures every InstancedMesh under `root` uploads its instance buffers, has a valid
 * bounding sphere, and is never spuriously frustum-culled after creation or cloning.
 */
export function finalizeInstancedMeshes(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && !mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const im = o as THREE.InstancedMesh;
    if (!im.isInstancedMesh) return;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    im.frustumCulled = false;
  });
}

/** The decorated colonial plaza (houses + dressing), built once and cloned per use. */
export function getColonialPlazaKit(mats: ColonialKitMaterials, aniso: number): THREE.Group {
  if (!kitCache) {
    kitCache = new THREE.Group();
    kitCache.name = 'colonialPlazaKit';
    kitCache.userData.noBatch = true;
    kitCache.add(buildHouseRows(mats, aniso), buildDressing(mats));
    finalizeInstancedMeshes(kitCache);
    markSharedAssets(kitCache);
  }
  const clone = kitCache.clone(true);
  clone.userData.noBatch = true;
  finalizeInstancedMeshes(clone);
  return clone;
}

/** Stone walkways laid over the cobbles (ring, cross and border), built once and cloned per use. */
export function getPlazaPaths(aniso: number): THREE.Mesh {
  if (!pathsCache) {
    pathsCache = buildPaths(aniso);
    pathsCache.userData.noBatch = true;
    markSharedAssets(pathsCache);
  }
  const clone = pathsCache.clone(true);
  clone.userData.noBatch = true;
  return clone;
}

/**
 * Macro variation for the plaza floor: broad tonal patches so the repeating cobble
 * tile disappears, plus soft ambient occlusion along the walls and curbs.
 * Written as vertex colours on a subdivided plane (multiplied with the texture).
 */
export function applyFloorVariation(geo: THREE.PlaneGeometry, halfW: number, halfD: number) {
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const n =
      Math.sin(x * 0.27 + 1.3) * Math.cos(y * 0.31 - 0.4) * 0.5 +
      Math.sin(x * 0.11 - y * 0.13 + 2.1) * 0.35 +
      Math.sin(x * 0.63 + y * 0.57) * 0.15;
    const edge = Math.min(halfW - Math.abs(x), halfD - Math.abs(y));
    const ao = 1 - 0.32 * Math.exp(-edge / 1.4);
    const v = (0.93 + n * 0.08) * ao;
    colors[i * 3] = v;
    colors[i * 3 + 1] = v * 0.995;
    colors[i * 3 + 2] = v * 0.985;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
