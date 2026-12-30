import * as THREE from 'three';
import { markSharedMaterial } from './assetCache';
import { getBarkPbrTextures, getFoliagePbrTextures, getRockPbrTextures } from './pbrProceduralTextures';

export type Vec3 = [number, number, number];

export type ColorFn = (t: number, angle: number, p: THREE.Vector3) => THREE.Color;

export const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const rgb = (hex: number) => new THREE.Color(hex);

export const createRandom = (seed: number) => {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

export const noise3 = (x: number, y: number, z: number) =>
  Math.sin(x * 1.7 + Math.sin(z * 2.3 + 0.6)) * 0.5 +
  Math.sin(y * 2.9 + Math.sin(x * 1.9 + 2.1)) * 0.3 +
  Math.sin(z * 4.3 + y * 3.1 + x * 2.2) * 0.2;

const sphereCache = new Map<number, { verts: THREE.Vector3[]; faces: number[] }>();

const unitSphere = (detail: number) => {
  const hit = sphereCache.get(detail);
  if (hit) return hit;
  const src = new THREE.IcosahedronGeometry(1, detail);
  const pos = src.getAttribute('position');
  const lookup = new Map<string, number>();
  const verts: THREE.Vector3[] = [];
  const faces: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    const key = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
    let id = lookup.get(key);
    if (id === undefined) {
      id = verts.length;
      verts.push(v);
      lookup.set(key, id);
    }
    faces.push(id);
  }
  src.dispose();
  const out = { verts, faces };
  sphereCache.set(detail, out);
  return out;
};

export class Mesher {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private sway: number[] = [];
  private idx: number[] = [];

  get triangles(): number {
    return this.idx.length / 3;
  }

  add(
    verts: THREE.Vector3[],
    faces: number[],
    colors: THREE.Color[] | THREE.Color,
    sway: number[] | number = 0,
    normals?: THREE.Vector3[],
  ): void {
    const base = this.pos.length / 3;
    let ns = normals;
    if (!ns) {
      ns = verts.map(() => new THREE.Vector3());
      const ab = new THREE.Vector3();
      const ac = new THREE.Vector3();
      for (let i = 0; i < faces.length; i += 3) {
        const a = faces[i];
        const b = faces[i + 1];
        const c = faces[i + 2];
        ab.subVectors(verts[b], verts[a]);
        ac.subVectors(verts[c], verts[a]);
        ab.cross(ac);
        ns[a].add(ab);
        ns[b].add(ab);
        ns[c].add(ab);
      }
      for (const n of ns) n.normalize();
    }
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i];
      const n = ns[i];
      const c = Array.isArray(colors) ? colors[i] : colors;
      this.pos.push(v.x, v.y, v.z);
      this.nor.push(n.x, n.y, n.z);
      this.col.push(c.r, c.g, c.b);
      this.sway.push(Array.isArray(sway) ? sway[i] : sway);
    }
    for (const f of faces) this.idx.push(base + f);
  }

  loft(
    path: THREE.Vector3[],
    radii: Array<number | [number, number]>,
    sides: number,
    color: THREE.Color | ColorFn,
    opts: { sway?: number | ((t: number) => number); rib?: number; ribs?: number; bump?: number; capStart?: boolean; capEnd?: boolean } = {},
  ): void {
    const verts: THREE.Vector3[] = [];
    const cols: THREE.Color[] = [];
    const sways: number[] = [];
    const faces: number[] = [];
    const n = path.length;
    const side = new THREE.Vector3(1, 0, 0);
    const up = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const swayAt = (t: number) => (typeof opts.sway === 'function' ? opts.sway(t) : (opts.sway ?? 0));
    const colorAt = (t: number, a: number, p: THREE.Vector3) => (typeof color === 'function' ? color(t, a, p) : color);
    for (let i = 0; i < n; i++) {
      tan.subVectors(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
      side.addScaledVector(tan, -side.dot(tan));
      if (side.lengthSq() < 1e-6) side.set(0, 0, 1).addScaledVector(tan, -tan.z);
      side.normalize();
      up.crossVectors(tan, side).normalize();
      const r = radii[Math.min(i, radii.length - 1)];
      const rx = typeof r === 'number' ? r : r[0];
      const ry = typeof r === 'number' ? r : r[1];
      const t = i / (n - 1);
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        let k = 1;
        if (opts.rib) k += Math.cos(a * (opts.ribs ?? sides / 2)) * opts.rib;
        if (opts.bump) k += noise3(path[i].x * 9 + a * 3, path[i].y * 9, path[i].z * 9 + a * 5) * opts.bump;
        const p = path[i]
          .clone()
          .addScaledVector(side, Math.cos(a) * rx * k)
          .addScaledVector(up, Math.sin(a) * ry * k);
        verts.push(p);
        cols.push(colorAt(t, a, p));
        sways.push(swayAt(t));
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < sides; j++) {
        const a = i * sides + j;
        const b = i * sides + ((j + 1) % sides);
        const c = a + sides;
        const d = b + sides;
        faces.push(a, b, c, b, d, c);
      }
    }
    const cap = (ring: number, flip: boolean) => {
      const t = ring / (n - 1);
      const center = verts.length;
      verts.push(path[ring].clone());
      cols.push(colorAt(t, 0, path[ring]));
      sways.push(swayAt(t));
      for (let j = 0; j < sides; j++) {
        const a = ring * sides + j;
        const b = ring * sides + ((j + 1) % sides);
        if (flip) faces.push(center, b, a);
        else faces.push(center, a, b);
      }
    };
    if (opts.capStart) cap(0, true);
    if (opts.capEnd) cap(n - 1, false);
    this.add(verts, faces, cols, sways);
  }

  blob(
    center: THREE.Vector3,
    radii: THREE.Vector3,
    detail: number,
    color: THREE.Color | ((dir: THREE.Vector3, p: THREE.Vector3) => THREE.Color),
    opts: {
      noise?: number;
      grain?: number;
      freq?: number;
      seed?: number;
      sway?: number;
      rotation?: THREE.Euler;
      floor?: number;
    } = {},
  ): void {
    const src = unitSphere(detail);
    const amp = opts.noise ?? 0;
    const freq = opts.freq ?? 2;
    const seed = opts.seed ?? 0;
    const verts: THREE.Vector3[] = [];
    const cols: THREE.Color[] = [];
    for (const d of src.verts) {
      let k = 1 + noise3(d.x * freq + seed, d.y * freq + seed * 1.7, d.z * freq - seed) * amp;
      if (opts.grain) k += noise3(d.x * freq * 3.7 - seed, d.y * freq * 3.7, d.z * freq * 3.7 + seed) * opts.grain;
      const p = new THREE.Vector3(d.x * radii.x * k, d.y * radii.y * k, d.z * radii.z * k);
      if (opts.rotation) p.applyEuler(opts.rotation);
      p.add(center);
      if (opts.floor !== undefined && p.y < opts.floor) p.y = opts.floor;
      verts.push(p);
      cols.push(typeof color === 'function' ? color(d, p) : color);
    }
    this.add(verts, src.faces, cols, opts.sway ?? 0);
  }

  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: THREE.Color, sway = 0, normal?: THREE.Vector3): void {
    this.add([a, b, c], [0, 1, 2], color, sway, normal ? [normal, normal, normal] : undefined);
  }

  leaf(
    base: THREE.Vector3,
    dir: THREE.Vector3,
    side: THREE.Vector3,
    length: number,
    width: number,
    color: THREE.Color,
    sway: number,
    normal: THREE.Vector3,
  ): void {
    const mid = base.clone().addScaledVector(dir, length * 0.45);
    const tip = base.clone().addScaledVector(dir, length);
    const left = mid.clone().addScaledVector(side, width * 0.5);
    const right = mid.clone().addScaledVector(side, -width * 0.5);
    this.add([base, left, tip, right], [0, 1, 2, 0, 2, 3], color, sway, [normal, normal, normal, normal]);
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const vertCount = this.pos.length / 3;
    const uvs = new Float32Array(vertCount * 2);
    for (let i = 0; i < vertCount; i++) {
      const px = this.pos[i * 3];
      const py = this.pos[i * 3 + 1];
      const pz = this.pos[i * 3 + 2];
      const nx = Math.abs(this.nor[i * 3]);
      const ny = Math.abs(this.nor[i * 3 + 1]);
      const nz = Math.abs(this.nor[i * 3 + 2]);
      // Tri-planar UV projection so procedural bark/leaf/rock PBR maps wrap seamlessly
      if (ny >= nx && ny >= nz) {
        uvs[i * 2] = px * 0.45;
        uvs[i * 2 + 1] = pz * 0.45;
      } else if (nx >= nz) {
        uvs[i * 2] = pz * 0.45;
        uvs[i * 2 + 1] = py * 0.45;
      } else {
        uvs[i * 2] = px * 0.45;
        uvs[i * 2 + 1] = py * 0.45;
      }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('aSway', new THREE.Float32BufferAttribute(this.sway, 1));
    geo.setIndex(this.idx);
    geo.computeBoundingSphere();
    return geo;
  }
}

export const windUniform = { value: 0 };
export const windStrengthUniform = { value: 1.0 };

const applyFoliageShader = (material: THREE.Material, keepNormals: boolean) => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.uniforms.uWindStrength = windStrengthUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway;\nuniform float uWindTime;\nuniform float uWindStrength;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  float windPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53;
#else
  float windPhase = 0.0;
#endif
transformed.x += sin(uWindTime * 1.6 + windPhase + position.y * 0.45) * aSway * 0.11 * uWindStrength;
transformed.z += cos(uWindTime * 1.25 + windPhase * 1.3 + position.x * 0.8) * aSway * 0.08 * uWindStrength;
transformed.y += sin(uWindTime * 2.3 + windPhase + position.x * 1.7 + position.z) * aSway * 0.03 * uWindStrength;`,
      );
    if (keepNormals) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
      );
    }
  };
  material.customProgramCacheKey = () => (keepNormals ? 'foliage_pbr' : 'wood_pbr');
};

const buildMaterials = () => {
  const barkPbr = getBarkPbrTextures();
  const leafPbr = getFoliagePbrTextures();
  const rockPbr = getRockPbrTextures();

  const bark = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    ...(barkPbr
      ? {
          normalMap: barkPbr.normalMap,
          normalScale: new THREE.Vector2(1.15, 1.15),
          roughnessMap: barkPbr.roughnessMap,
        }
      : {}),
  });
  const leaf = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.76,
    side: THREE.DoubleSide,
    ...(leafPbr
      ? {
          normalMap: leafPbr.normalMap,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: leafPbr.roughnessMap,
        }
      : {}),
  });
  const lod = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  applyFoliageShader(bark, false);
  applyFoliageShader(leaf, true);
  applyFoliageShader(lod, true);
  const out = {
    bark,
    leaf,
    lod,
    rock: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      flatShading: false,
      ...(rockPbr
        ? {
            normalMap: rockPbr.normalMap,
            normalScale: new THREE.Vector2(1.15, 1.15),
            roughnessMap: rockPbr.roughnessMap,
          }
        : {}),
    }),
    hide: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: THREE.DoubleSide }),
    eye: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.2 }),
  };
  for (const m of Object.values(out)) {
    markSharedMaterial(m);
  }
  return out;
};

let materials: ReturnType<typeof buildMaterials> | null = null;

export const getNatureMaterials = () => (materials ??= buildMaterials());
