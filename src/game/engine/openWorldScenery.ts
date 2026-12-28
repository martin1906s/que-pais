import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createBooby,
  createCondor,
  createFrigatebird,
  createLlama,
  createMarineIguana,
  createSeagull,
  createTortoise,
  type AnimalRig,
  type QuadrupedRig,
  type WingedRig,
} from './fauna';
import type { SilhouetteKind } from './openWorldLayout';
import { terrainHeight } from './openWorldTerrain';

type Part = [THREE.BufferGeometry, number, number, number, number];

const box = (w: number, h: number, d: number, color: number, x = 0, y = h / 2, z = 0): Part => [new THREE.BoxGeometry(w, h, d), color, x, y, z];
const cone = (r: number, h: number, color: number, x = 0, y = h / 2, z = 0, sides = 8): Part => [new THREE.ConeGeometry(r, h, sides), color, x, y, z];
const tube = (top: number, bottom: number, h: number, color: number, x = 0, y = h / 2, z = 0): Part => [new THREE.CylinderGeometry(top, bottom, h, 10, 1, true), color, x, y, z];
const ball = (r: number, color: number, x: number, y: number, z: number): Part => [new THREE.SphereGeometry(r, 8, 6), color, x, y, z];

const SHAPES: Record<SilhouetteKind, () => Part[]> = {
  palace: () => [box(60, 14, 18, 0xe9e1cc, 0, 7, -34), box(62, 2, 20, 0xb5532c, 0, 15, -34)],
  church: () => [
    box(22, 24, 90, 0x9a958c, 0, 12, -70),
    box(9, 48, 9, 0xa8a398, -13, 24, -26),
    box(9, 48, 9, 0xa8a398, 13, 24, -26),
    cone(6, 24, 0x6d7d72, -13, 60, -26, 4),
    cone(6, 24, 0x6d7d72, 13, 60, -26, 4),
  ],
  hill: () => [cone(70, 34, 0x56764a, 0, 17, -80, 16), box(8, 12, 8, 0xb8b2a4, 0, 39, -80), cone(5, 16, 0xcbd5e1, 0, 53, -80)],
  monument: () => [box(7, 26, 7, 0xb8a98c, 0, 13, -24), ball(4.5, 0xc9b06a, 0, 30, -24)],
  crater: () => [tube(48, 86, 36, 0x7d8a52, 0, 18, -100), [new THREE.CircleGeometry(46, 20).rotateX(-Math.PI / 2), 0x1f8f8a, 0, 26, -100]],
  tree: () => [cone(36, 42, 0x4f6b3c, 0, 21, -150, 12), tube(1.5, 2.5, 16, 0x6b4a32, 0, 48, -150), ball(9, 0x2f5a2c, 0, 58, -150)],
  lighthouse: () => [cone(68, 56, 0x8a7a58, 0, 28, -80, 14), tube(3, 4, 18, 0x3b82c4, 0, 62, -80), cone(4, 4, 0xf8fafc, 0, 73, -80)],
  block: () => [box(28, 12, 12, 0xd9c39a, 0, 6, -18), box(29, 1, 13, 0x8a5a44, 0, 12.5, -18)],
  stadium: () => [tube(36, 30, 14, 0xcbd5e1, 0, 7, -38), box(2, 30, 2, 0x64748b, -34, 15, -20), box(2, 30, 2, 0x64748b, 34, 15, -20)],
  derrick: () => [cone(6, 30, 0x3f3f46, -10, 15, -14, 4), cone(6, 30, 0x3f3f46, 10, 15, -14, 4), box(24, 6, 8, 0x6b7b8f, 0, 3, -22)],
  memorial: () => [box(3, 16, 2, 0xcbd5e1, 0, 8, -16), box(18, 2, 8, 0x8d8a86, 0, 1, -16)],
  house: () => [box(20, 7, 10, 0xeadcb8, 0, 3.5, -18), cone(12, 5, 0xb5532c, 0, 9.5, -18, 4)],
};

const silhouetteMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const silhouetteCache = new Map<SilhouetteKind, THREE.BufferGeometry>();

export function createSilhouette(kind: SilhouetteKind): THREE.Mesh {
  let geo = silhouetteCache.get(kind);
  if (!geo) {
    const color = new THREE.Color();
    const parts = SHAPES[kind]().map(([source, hex, x, y, z]) => {
      const part = source.index ? source.toNonIndexed() : source;
      part.translate(x, y, z);
      part.deleteAttribute('uv');
      color.setHex(hex);
      const colors = new Float32Array(part.getAttribute('position').count * 3);
      for (let i = 0; i < colors.length; i += 3) colors.set([color.r, color.g, color.b], i);
      part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      return part;
    });
    geo = mergeGeometries(parts, false)!;
    silhouetteCache.set(kind, geo);
  }
  return new THREE.Mesh(geo, silhouetteMaterial);
}

interface HerdSpec {
  x: number;
  z: number;
  count: number;
  spread: number;
  make: (i: number) => AnimalRig | QuadrupedRig;
}

interface FlockSpec {
  x: number;
  z: number;
  count: number;
  radius: number;
  height: number;
  make: () => WingedRig;
}

const HERDS: HerdSpec[] = [
  { x: -108, z: 370, count: 4, spread: 12, make: createLlama },
  { x: -90, z: 660, count: 4, spread: 14, make: createLlama },
  { x: 134, z: 640, count: 3, spread: 10, make: createLlama },
  { x: -50, z: -480, count: 3, spread: 10, make: createLlama },
  { x: -1384, z: 340, count: 4, spread: 14, make: (i) => createTortoise(i) },
  { x: -1390, z: 262, count: 5, spread: 10, make: createMarineIguana },
  { x: -1350, z: 318, count: 4, spread: 6, make: createBooby },
];

const FLOCKS: FlockSpec[] = [
  { x: -150, z: 520, count: 2, radius: 60, height: 55, make: createCondor },
  { x: 200, z: 820, count: 1, radius: 50, height: 60, make: createCondor },
  { x: -860, z: 920, count: 5, radius: 30, height: 14, make: createSeagull },
  { x: -1330, z: 300, count: 4, radius: 45, height: 20, make: createFrigatebird },
];

const ALL_FAUNA: (HerdSpec | FlockSpec)[] = [...HERDS, ...FLOCKS];

export class WorldFauna {
  readonly group = new THREE.Group();
  private live = new Map<HerdSpec | FlockSpec, { root: THREE.Group; update: (elapsed: number) => void }>();

  update(x: number, z: number, elapsed: number): void {
    let spawned = false;
    for (let i = 0; i < ALL_FAUNA.length; i++) {
      const spec = ALL_FAUNA[i];
      const d = Math.hypot(spec.x - x, spec.z - z);
      let entry = this.live.get(spec);
      if (!entry && d < 210 && !spawned) {
        entry = 'spread' in spec ? this.herd(spec) : this.flock(spec);
        this.live.set(spec, entry);
        this.group.add(entry.root);
        spawned = true;
      } else if (entry && d > 280) {
        this.group.remove(entry.root);
        this.live.delete(spec);
        continue;
      }
      entry?.update(elapsed);
    }
  }

  dispose(): void {
    this.live.clear();
    this.group.removeFromParent();
  }

  private herd(spec: HerdSpec) {
    const root = new THREE.Group();
    const rigs: (AnimalRig | QuadrupedRig)[] = [];
    for (let i = 0; i < spec.count; i++) {
      const rig = spec.make(i);
      const a = (i / spec.count) * Math.PI * 2;
      const r = spec.spread * (0.5 + (i % 3) * 0.25);
      const px = spec.x + Math.cos(a) * r;
      const pz = spec.z + Math.sin(a) * r;
      rig.root.position.set(px, terrainHeight(px, pz), pz);
      rig.root.rotation.y = i * 2.3;
      root.add(rig.root);
      rigs.push(rig);
    }
    return {
      root,
      update: (elapsed: number) =>
        rigs.forEach((rig, i) => {
          if ('update' in rig) rig.update(elapsed);
          else rig.head.rotation.x = Math.max(0, Math.sin(elapsed * 0.21 + i * 2.2)) * 0.75;
        }),
    };
  }

  private flock(spec: FlockSpec) {
    const root = new THREE.Group();
    const rigs = Array.from({ length: spec.count }, () => spec.make());
    for (const rig of rigs) root.add(rig.root);
    const ground = terrainHeight(spec.x, spec.z);
    return {
      root,
      update: (elapsed: number) =>
        rigs.forEach((rig, i) => {
          const a = elapsed * (7 / spec.radius) + (i / spec.count) * Math.PI * 2;
          const r = spec.radius * (0.8 + (i % 3) * 0.15);
          rig.root.position.set(spec.x + Math.cos(a) * r, ground + spec.height + (i % 3) * 2, spec.z + Math.sin(a) * r);
          rig.root.rotation.y = -a;
          const flap = Math.sin(elapsed * 5 + i) * 0.35;
          rig.wingL.rotation.z = flap;
          rig.wingR.rotation.z = -flap;
        }),
    };
  }
}
