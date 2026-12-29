import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterLook } from '../types';

export type CharacterRole = 'hero' | 'leader' | 'informant' | 'enemy' | 'ally';

export const JOINT_DEFS = [
  ['pelvis', null, 0, 0.95, 0],
  ['spineLower', 'pelvis', 0, 1.02, -0.01],
  ['spineMid', 'spineLower', 0, 1.12, -0.012],
  ['chest', 'spineMid', 0, 1.23, -0.008],
  ['neck', 'chest', 0, 1.45, -0.012],
  ['head', 'neck', 0, 1.525, -0.006],
  ['clavicleL', 'chest', -0.03, 1.4, 0],
  ['shoulderL', 'clavicleL', -0.19, 1.405, -0.01],
  ['elbowL', 'shoulderL', -0.21, 1.11, -0.012],
  ['wristL', 'elbowL', -0.222, 0.855, 0],
  ['handL', 'wristL', -0.223, 0.835, 0.002],
  ['thumbL', 'handL', -0.214, 0.822, 0.03],
  ['thumbTipL', 'thumbL', -0.21, 0.785, 0.05],
  ['fingersL', 'handL', -0.225, 0.76, 0.002],
  ['fingerTipsL', 'fingersL', -0.225, 0.72, 0.002],
  ['clavicleR', 'chest', 0.03, 1.4, 0],
  ['shoulderR', 'clavicleR', 0.19, 1.405, -0.01],
  ['elbowR', 'shoulderR', 0.21, 1.11, -0.012],
  ['wristR', 'elbowR', 0.222, 0.855, 0],
  ['handR', 'wristR', 0.223, 0.835, 0.002],
  ['thumbR', 'handR', 0.214, 0.822, 0.03],
  ['thumbTipR', 'thumbR', 0.21, 0.785, 0.05],
  ['fingersR', 'handR', 0.225, 0.76, 0.002],
  ['fingerTipsR', 'fingersR', 0.225, 0.72, 0.002],
  ['hipL', 'pelvis', -0.092, 0.91, 0],
  ['kneeL', 'hipL', -0.095, 0.49, 0.004],
  ['ankleL', 'kneeL', -0.097, 0.08, -0.008],
  ['toeL', 'ankleL', -0.099, 0.028, 0.11],
  ['hipR', 'pelvis', 0.092, 0.91, 0],
  ['kneeR', 'hipR', 0.095, 0.49, 0.004],
  ['ankleR', 'kneeR', 0.097, 0.08, -0.008],
  ['toeR', 'ankleR', 0.099, 0.028, 0.11],
] as const;

export type JointName = (typeof JOINT_DEFS)[number][0];

export type Slot = 'cloth' | 'skin' | 'leather' | 'gloss' | 'metal' | 'straw' | 'glow';

export interface CharacterGeometry {
  body: Array<[Slot, THREE.BufferGeometry]>;
  prop: Array<[Slot, THREE.BufferGeometry]>;
  cane: Array<[Slot, THREE.BufferGeometry]>;
  propUpright: boolean;
  propHold: number;
  stride: number;
  triangles: number;
}

type Weight = [JointName, JointName, number];
type WeightFn = (p: THREE.Vector3) => Weight;
type Color = number | THREE.Color;

const JOINT_INDEX = new Map<JointName, number>(JOINT_DEFS.map((d, i) => [d[0], i]));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rigid = (j: JointName): WeightFn => () => [j, j, 0];
const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);
const sideOf = (s: -1 | 1) => (s < 0 ? 'L' : 'R');

function chain(points: Array<[number, JointName]>, y: number): Weight {
  if (y <= points[0][0]) return [points[0][1], points[0][1], 0];
  for (let i = 1; i < points.length; i++) {
    if (y <= points[i][0]) {
      const [y0, a] = points[i - 1];
      const [y1, b] = points[i];
      return [a, b, (y - y0) / (y1 - y0)];
    }
  }
  const last = points[points.length - 1][1];
  return [last, last, 0];
}

class Builder {
  private parts = new Map<Slot, THREE.BufferGeometry[]>();

  private push(slot: Slot, geo: THREE.BufferGeometry, color: (p: THREE.Vector3, i: number) => THREE.Color, weight: WeightFn): void {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const n = pos.count;
    const col = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    const p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(pos, i);
      const c = color(p, i);
      col.set([c.r, c.g, c.b], i * 3);
      uv.set([(p.x + p.z) * 9, p.y * 9], i * 2);
      const [a, b, w] = weight(p);
      si.set([JOINT_INDEX.get(a)!, JOINT_INDEX.get(b)!, 0, 0], i * 4);
      sw.set([1 - w, w, 0, 0], i * 4);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    let list = this.parts.get(slot);
    if (!list) this.parts.set(slot, (list = []));
    list.push(geo);
  }

  grid(slot: Slot, rings: THREE.Vector3[][], color: Color | ((p: THREE.Vector3) => Color), weight: WeightFn, closed = true): void {
    const m = rings[0].length;
    const positions: number[] = [];
    for (const r of rings) for (const p of r) positions.push(p.x, p.y, p.z);
    const index: number[] = [];
    let orientation = 0;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const center = new THREE.Vector3();
    for (let i = 0; i < rings.length - 1; i++) {
      center.set(0, 0, 0);
      for (let j = 0; j < m; j++) center.add(rings[i][j]).add(rings[i + 1][j]);
      center.divideScalar(m * 2);
      if (!closed) center.set(0, center.y, rings[0][0].y > 1.5 ? -0.01 : 0);
      for (let j = 0; j < (closed ? m : m - 1); j++) {
        const k = (j + 1) % m;
        const q = [i * m + j, i * m + k, (i + 1) * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j];
        index.push(...q);
        a.copy(rings[i][j]);
        b.copy(rings[i][k]).sub(a);
        c.copy(rings[i + 1][j]).sub(a);
        orientation += b.cross(c).dot(a.sub(center));
      }
    }
    if (orientation < 0) {
      for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const fixed = typeof color === 'function' ? null : new THREE.Color(color);
    this.push(slot, geo, (p) => fixed ?? new THREE.Color((color as (p: THREE.Vector3) => Color)(p)), weight);
  }

  add(
    slot: Slot,
    geo: THREE.BufferGeometry,
    color: Color,
    joint: JointName | WeightFn,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1],
  ): void {
    const m = new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...scale));
    geo.applyMatrix4(m);
    const c = new THREE.Color(color);
    this.push(slot, geo, () => c, typeof joint === 'function' ? joint : rigid(joint));
  }

  ball(slot: Slot, color: Color, joint: JointName | WeightFn, pos: [number, number, number], scale: [number, number, number], seg = 8, rot: [number, number, number] = [0, 0, 0]): void {
    this.add(slot, new THREE.SphereGeometry(1, seg, Math.max(5, Math.round(seg * 0.7))), color, joint, pos, rot, scale);
  }

  box(slot: Slot, color: Color, joint: JointName | WeightFn, pos: [number, number, number], size: [number, number, number], rot: [number, number, number] = [0, 0, 0]): void {
    this.add(slot, new THREE.BoxGeometry(...size), color, joint, pos, rot);
  }

  rod(slot: Slot, color: Color, joint: JointName | WeightFn, from: THREE.Vector3, to: THREE.Vector3, r0: number, r1 = r0, seg = 6): void {
    const d = to.clone().sub(from);
    const len = d.length();
    const geo = new THREE.CylinderGeometry(r1, r0, len, seg, 1);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    const mid = from.clone().add(to).multiplyScalar(0.5);
    this.add(slot, geo, color, joint, [mid.x, mid.y, mid.z]);
  }

  finish(): Array<[Slot, THREE.BufferGeometry]> {
    const out: Array<[Slot, THREE.BufferGeometry]> = [];
    for (const [slot, list] of this.parts) {
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (merged) out.push([slot, merged]);
    }
    return out;
  }
}

function ellipse(y: number, rx: number, zf: number, zb: number, n: number, cx = 0, power = 1): THREE.Vector3[] {
  const cz = (zf + zb) / 2;
  const rz = (zf - zb) / 2;
  const out: THREE.Vector3[] = [];
  for (let j = 0; j < n; j++) {
    const t = (j / n) * Math.PI * 2;
    const s = Math.sin(t);
    const c = Math.cos(t);
    out.push(V(cx + rx * Math.sign(s) * Math.abs(s) ** power, y, cz + rz * Math.sign(c) * Math.abs(c) ** power));
  }
  return out;
}

type Profile = Array<[number, number, number, number]>;

function sample(profile: Profile, y: number): [number, number, number] {
  if (y <= profile[0][0]) return [profile[0][1], profile[0][2], profile[0][3]];
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1];
    const b = profile[i];
    if (y <= b[0]) {
      const t = (y - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
    }
  }
  const l = profile[profile.length - 1];
  return [l[1], l[2], l[3]];
}

function frontZ(profile: Profile, x: number, y: number): number {
  const [rx, zf, zb] = sample(profile, y);
  const k = Math.min(0.98, Math.abs(x) / rx);
  return (zf + zb) / 2 + ((zf - zb) / 2) * Math.sqrt(1 - k * k);
}

function patch(
  b: Builder,
  profile: Profile,
  rows: Array<[number, number, number]>,
  off: number,
  color: Color,
  weight: WeightFn,
  slot: Slot = 'cloth',
  cols = 5,
): void {
  const rings = rows.map(([y, x0, x1]) => {
    const ring: THREE.Vector3[] = [];
    for (let j = 0; j < cols; j++) {
      const x = x0 + ((x1 - x0) * j) / (cols - 1);
      ring.push(V(x, y, frontZ(profile, x, y) + off));
    }
    return ring;
  });
  b.grid(slot, rings, color, weight, false);
}

const MALE_TORSO: Profile = [
  [0.835, 0.09, 0.05, -0.055],
  [0.87, 0.148, 0.092, -0.108],
  [0.93, 0.156, 0.098, -0.118],
  [1.02, 0.134, 0.094, -0.088],
  [1.12, 0.14, 0.104, -0.092],
  [1.22, 0.158, 0.118, -0.104],
  [1.31, 0.177, 0.118, -0.108],
  [1.38, 0.19, 0.098, -0.102],
  [1.43, 0.17, 0.07, -0.085],
  [1.458, 0.092, 0.048, -0.064],
  [1.475, 0.056, 0.04, -0.052],
];

const FEMALE_TORSO: Profile = [
  [0.835, 0.095, 0.05, -0.06],
  [0.87, 0.162, 0.092, -0.118],
  [0.93, 0.17, 0.096, -0.124],
  [1.04, 0.116, 0.078, -0.078],
  [1.12, 0.122, 0.09, -0.08],
  [1.2, 0.14, 0.112, -0.092],
  [1.27, 0.152, 0.128, -0.096],
  [1.33, 0.156, 0.106, -0.096],
  [1.38, 0.17, 0.084, -0.092],
  [1.425, 0.148, 0.062, -0.076],
  [1.458, 0.078, 0.044, -0.058],
  [1.475, 0.048, 0.036, -0.048],
];

const torsoJoint = (y: number): Weight =>
  chain([[0.95, 'pelvis'], [1.04, 'spineLower'], [1.13, 'spineMid'], [1.25, 'chest']], y);

const torsoWeight: WeightFn = (p) => {
  if (p.y > 1.34 && Math.abs(p.x) > 0.09) {
    return ['chest', p.x < 0 ? 'clavicleL' : 'clavicleR', smooth(0.09, 0.19, Math.abs(p.x)) * 0.8];
  }
  return torsoJoint(p.y);
};

function torsoLoft(b: Builder, profile: Profile, color: Color | ((p: THREE.Vector3) => Color), grow: number, hem: number, top = 1.475): void {
  const ys = [hem, ...profile.map((r) => r[0]).filter((y) => y > hem + 0.012 && y < top), top];
  const fine: number[] = [];
  for (let i = 0; i < ys.length - 1; i++) fine.push(ys[i], (ys[i] + ys[i + 1]) / 2);
  fine.push(top);
  const segs = 28;
  const rings = fine.map((y) => {
    const [rx, zf, zb] = sample(profile, hem < 0.95 && top > 1.2 ? Math.max(0.925, y) : y);
    const ring = ellipse(y, rx + grow, zf + grow, zb - grow, segs, 0, 0.95);
    // Subtle organic chest/shoulder/back contour & cloth drapery folds (breaks pure geometric cylinder look)
    const waistBell = Math.exp(-Math.pow((y - 1.03) / 0.09, 2));
    const chestBell = Math.exp(-Math.pow((y - 1.27) / 0.08, 2));
    for (let j = 0; j < segs; j++) {
      const p = ring[j];
      const ang = (j / segs) * Math.PI * 2;
      const front = Math.cos(ang);
      const side = Math.abs(Math.sin(ang));
      // Subtle vertical coat/shirt drapery folds near waist & lower hem
      const fold = (Math.sin(ang * 5 + y * 9) * 0.0022 + Math.cos(ang * 3 - y * 6) * 0.0018) * (0.4 + 0.6 * waistBell);
      p.x += Math.sin(ang) * fold;
      p.z += Math.cos(ang) * fold;
      // Subtle chest/pectoral fullness & back spine groove
      if (front > 0.25 && chestBell > 0.1) {
        p.z += chestBell * 0.006 * (1 - side * 0.65);
      } else if (front < -0.55) {
        p.z += 0.0045 * (1 - side) * (0.5 + 0.5 * chestBell);
      }
    }
    return ring;
  });
  rings.unshift(ellipse(hem + 0.012, 0.02, 0.02, -0.02, segs));
  // Baked subtle vertex AO (under collar, underarms, waist crease) for realistic fabric depth
  const baseColor = typeof color === 'function' ? null : new THREE.Color(color);
  const shadedColor = (p: THREE.Vector3): THREE.Color => {
    const c = baseColor ? baseColor.clone() : new THREE.Color((color as (pt: THREE.Vector3) => Color)(p));
    const underArmAo = Math.exp(-Math.pow((p.y - 1.32) / 0.06, 2)) * smooth(0.11, 0.18, Math.abs(p.x)) * 0.16;
    const collarAo = smooth(1.41, 1.47, p.y) * 0.1;
    const waistAo = Math.exp(-Math.pow((p.y - 1.01) / 0.045, 2)) * 0.08;
    const hemAo = (1 - smooth(hem, hem + 0.06, p.y)) * 0.12;
    const ao = 1 - Math.min(0.28, underArmAo + collarAo + waistAo + hemAo);
    return c.multiplyScalar(ao);
  };
  b.grid('cloth', rings, shadedColor, torsoWeight);
}

function armWeight(s: -1 | 1): WeightFn {
  const L = sideOf(s);
  return (p) => {
    if (p.y > 1.37) return [`clavicle${L}`, `shoulder${L}`, 0.45 + (1 - smooth(1.37, 1.45, p.y)) * 0.55];
    if (p.y > 0.98) return [`shoulder${L}`, `elbow${L}`, 1 - smooth(1.07, 1.15, p.y)];
    return [`elbow${L}`, `wrist${L}`, (1 - smooth(0.85, 0.89, p.y)) * 0.6];
  };
}

const ARM: Array<[number, number, number]> = [
  [1.45, 0.012, 0.142],
  [1.434, 0.033, 0.16],
  [1.4, 0.049, 0.177],
  [1.34, 0.048, 0.19],
  [1.24, 0.042, 0.2],
  [1.16, 0.038, 0.208],
  [1.11, 0.037, 0.21],
  [1.06, 0.04, 0.212],
  [0.98, 0.035, 0.215],
  [0.9, 0.027, 0.219],
  [0.855, 0.025, 0.222],
];

function armLoft(b: Builder, s: -1 | 1, color: Color, grow: number, from: number, to: number, slot: Slot = 'cloth'): void {
  const rows = ARM.filter((r) => r[0] <= from + 0.001 && r[0] >= to - 0.001);
  const base = new THREE.Color(color);
  b.grid(
    slot,
    rows.map(([y, r, x]) => {
      const rr = r + (y > 1.42 ? grow * 0.3 : grow);
      // Subtle deltoid & forearm anatomical taper
      const deltoid = Math.exp(-Math.pow((y - 1.37) / 0.055, 2)) * 0.004;
      return ellipse(y, rr + deltoid, (rr + deltoid) * 1.06, -(rr + deltoid) * 1.04 - 0.008, 16, s * x, 0.96);
    }),
    (p) => {
      const elbowAo = Math.exp(-Math.pow((p.y - 1.11) / 0.04, 2)) * 0.09;
      const innerAo = smooth(0.22, 0.16, Math.abs(p.x)) * 0.09;
      return base.clone().multiplyScalar(1 - elbowAo - innerAo);
    },
    armWeight(s),
  );
}

function legWeight(s: -1 | 1): WeightFn {
  const L = sideOf(s);
  return (p) => {
    if (p.y > 0.78) return [`hip${L}`, 'pelvis', smooth(0.8, 0.96, p.y) * 0.85];
    if (p.y > 0.3) return [`hip${L}`, `knee${L}`, 1 - smooth(0.445, 0.545, p.y)];
    return [`knee${L}`, `ankle${L}`, (1 - smooth(0.07, 0.12, p.y)) * 0.6];
  };
}

function legLoft(b: Builder, s: -1 | 1, color: Color, rows: Array<[number, number]>, slot: Slot = 'cloth'): void {
  const base = new THREE.Color(color);
  b.grid(
    slot,
    rows.map(([y, r]) => {
      // Subtle calf fullness at back & knee definition
      const calf = Math.exp(-Math.pow((y - 0.33) / 0.08, 2)) * 0.0045;
      return ellipse(y, r, r * 1.05, -(r + calf) * 1.08, 18, s * (0.084 + (0.91 - y) * 0.016), 0.96);
    }),
    (p) => {
      const kneeAo = Math.exp(-Math.pow((p.y - 0.49) / 0.05, 2)) * 0.08;
      const innerAo = smooth(0.11, 0.04, Math.abs(p.x)) * 0.12;
      return base.clone().multiplyScalar(1 - kneeAo - innerAo);
    },
    legWeight(s),
  );
}

const TROUSERS: Array<[number, number]> = [
  [0.94, 0.052], [0.87, 0.07], [0.76, 0.068], [0.62, 0.058], [0.54, 0.054], [0.49, 0.055], [0.44, 0.052],
  [0.34, 0.052], [0.22, 0.047], [0.12, 0.05], [0.085, 0.052],
];
const BARE_LEG: Array<[number, number]> = [
  [0.9, 0.07], [0.76, 0.062], [0.6, 0.048], [0.52, 0.042], [0.49, 0.045], [0.44, 0.042], [0.37, 0.05],
  [0.28, 0.042], [0.17, 0.029], [0.1, 0.028], [0.06, 0.03],
];

function shoes(b: Builder, color: Color, sole: Color, style: 'oxford' | 'boot' | 'alpargata' | 'sneaker'): void {
  for (const s of [-1, 1] as const) {
    const L = sideOf(s);
    const x = s * 0.098;
    const weight: WeightFn = (p) => [`ankle${L}`, `toe${L}`, smooth(0.075, 0.135, p.z)];
    const rows: Array<[number, number, number]> = [
      [-0.075, 0.012, 0.055], [-0.065, 0.036, 0.085], [-0.03, 0.046, 0.1], [0.02, 0.049, 0.092],
      [0.07, 0.052, 0.07], [0.12, 0.054, 0.056], [0.16, 0.047, 0.048], [0.188, 0.022, 0.034],
    ];
    const ring = (z: number, w: number, y0: number, y1: number) => {
      const out: THREE.Vector3[] = [];
      for (let j = 0; j < 12; j++) {
        const t = (j / 12) * Math.PI * 2;
        const c = Math.cos(t);
        out.push(V(x + w * Math.sin(t), (y0 + y1) / 2 + ((y1 - y0) / 2) * Math.sign(c) * Math.abs(c) ** 0.7, z));
      }
      return out;
    };
    const top = style === 'alpargata' ? 0.8 : 1;
    b.grid(style === 'alpargata' || style === 'sneaker' ? 'cloth' : 'leather', rows.map(([z, w, h]) => ring(z, w, 0.018, h * top)), color, weight);
    b.grid('leather', rows.map(([z, w]) => ring(z, w * 1.1, 0, 0.022)), sole, weight);
    if (style === 'oxford' || style === 'boot') b.box('leather', sole, `ankle${L}`, [x, 0.012, -0.045], [0.088, 0.024, 0.058]);
    if (style === 'sneaker' || style === 'oxford') {
      for (let k = 0; k < 3; k++) b.box('cloth', style === 'sneaker' ? 0xf4f4f0 : sole, `ankle${L}`, [x, 0.099 - k * 0.012, 0.022 + k * 0.022], [0.036, 0.005, 0.006], [0.45, 0, 0]);
    }
    if (style === 'boot') {
      legLoft(b, s, color, [[0.4, 0.063], [0.385, 0.06], [0.28, 0.059], [0.17, 0.052], [0.1, 0.056], [0.06, 0.052]], 'leather');
    }
  }
}

function hands(b: Builder, skin: Color, curlL: number, curlR: number): void {
  for (const s of [-1, 1] as const) {
    const L = sideOf(s);
    const x = s * 0.223;
    const curl = s < 0 ? curlL : curlR;
    b.grid(
      'skin',
      ([[0.865, 0.02, 0.026], [0.835, 0.017, 0.034], [0.8, 0.017, 0.041], [0.77, 0.013, 0.041], [0.755, 0.006, 0.034]] as const).map(
        ([y, rx, rz]) => ellipse(y, rx, rz, -rz, 10, x, 0.8),
      ),
      skin,
      (p) => [`hand${L}`, `wrist${L}`, smooth(0.825, 0.865, p.y)],
    );
    const inward = -s;
    for (let f = 0; f < 4; f++) {
      const z = 0.028 - f * 0.0185;
      const len = f === 3 ? 0.03 : f === 0 ? 0.036 : 0.04;
      const top = V(x, 0.766, z);
      const mid = V(x + inward * Math.sin(curl) * len, 0.766 - Math.cos(curl) * len, z);
      const end = V(mid.x + inward * Math.sin(curl * 2.1) * len * 0.82, mid.y - Math.cos(curl * 2.1) * len * 0.82, z);
      b.rod('skin', skin, `fingers${L}`, top, mid, 0.0096, 0.0088);
      b.ball('skin', skin, `fingers${L}`, [mid.x, mid.y, mid.z], [0.009, 0.009, 0.009], 6);
      b.rod('skin', skin, `fingerTips${L}`, mid, end, 0.0088, 0.0072);
      b.ball('skin', skin, `fingerTips${L}`, [end.x, end.y, end.z], [0.0073, 0.0073, 0.0073], 6);
    }
    const t0 = V(x + inward * 0.008, 0.822, 0.028);
    const t1 = V(x + inward * 0.014, 0.79, 0.05);
    const t2 = V(x + inward * 0.02, 0.766, 0.056);
    b.rod('skin', skin, `thumb${L}`, t0, t1, 0.014, 0.0105);
    b.ball('skin', skin, `thumb${L}`, [t1.x, t1.y, t1.z], [0.0108, 0.0108, 0.0108], 6);
    b.rod('skin', skin, `thumbTip${L}`, t1, t2, 0.0105, 0.0085);
    b.ball('skin', skin, `thumbTip${L}`, [t2.x, t2.y, t2.z], [0.0087, 0.0087, 0.0087], 6);
  }
}

const HEAD: Profile = [
  [1.492, 0.012, 0.062, 0.03],
  [1.5, 0.036, 0.082, 0.004],
  [1.52, 0.053, 0.088, -0.032],
  [1.545, 0.064, 0.087, -0.062],
  [1.575, 0.072, 0.086, -0.083],
  [1.605, 0.0755, 0.082, -0.096],
  [1.635, 0.078, 0.089, -0.102],
  [1.665, 0.076, 0.084, -0.1],
  [1.69, 0.066, 0.07, -0.088],
  [1.708, 0.049, 0.048, -0.066],
  [1.72, 0.008, 0.008, -0.02],
];

function headGeometry(b: Builder, color: Color | ((p: THREE.Vector3) => Color), slot: Slot): void {
  const segs = 32;
  const rings = HEAD.map(([y, rx, zf, zb]) => {
    const ring = ellipse(y, rx, zf, zb, segs, 0, 0.94);
    for (let j = 0; j < segs; j++) {
      const p = ring[j];
      const ax = Math.abs(p.x);
      // 1) Sculpted eye-socket recesses so eyes sit naturally inside the skull
      if (p.z > 0.045) {
        const socketX = Math.exp(-Math.pow((ax - 0.03) / 0.016, 2));
        const socketY = Math.exp(-Math.pow((y - 1.61) / 0.014, 2));
        p.z -= socketX * socketY * 0.0085;
        // 2) Subtle brow ridge above eye sockets
        const browY = Math.exp(-Math.pow((y - 1.632) / 0.011, 2));
        const browX = Math.exp(-Math.pow(ax / 0.052, 2));
        p.z += browX * browY * 0.0045;
        // 3) Zygomatic cheekbone fullness
        const cheekX = Math.exp(-Math.pow((ax - 0.046) / 0.018, 2));
        const cheekY = Math.exp(-Math.pow((y - 1.584) / 0.016, 2));
        p.x += Math.sign(p.x) * cheekX * cheekY * 0.0038;
        p.z += cheekX * cheekY * 0.0042;
        // 4) Defined chin projection & gentle jaw taper
        const chinY = Math.exp(-Math.pow((y - 1.512) / 0.015, 2));
        const chinX = Math.exp(-Math.pow(ax / 0.022, 2));
        p.z += chinX * chinY * 0.0065;
        // 5) Subtle temple narrowing above cheekbones
        const templeY = Math.exp(-Math.pow((y - 1.635) / 0.018, 2));
        const templeX = smooth(0.052, 0.074, ax);
        p.x -= Math.sign(p.x) * templeX * templeY * 0.0035;
      }
      // Subtle jaw taper below ears
      if (y >= 1.505 && y <= 1.565 && p.z > -0.02 && p.z < 0.055) {
        const jawT = smooth(1.565, 1.515, y);
        p.x *= 1 - jawT * 0.055;
      }
    }
    return ring;
  });
  b.grid(slot, rings, color, rigid('head'));
}

interface Face {
  skin: number;
  lip: number;
  hair: number;
  feminine: boolean;
  angry: boolean;
}

function face(b: Builder, f: Face): void {
  const baseSkin = new THREE.Color(f.skin);
  const blushTint = new THREE.Color(0xc95a52);
  // Baked organic facial shading: subtle ambient occlusion in eye sockets & under chin + warm cheek/nose bloodflow
  const faceSkinColor = (p: THREE.Vector3): THREE.Color => {
    const c = baseSkin.clone();
    const ax = Math.abs(p.x);
    if (p.z > 0.04) {
      const socketAo = Math.exp(-Math.pow((ax - 0.03) / 0.016, 2)) * Math.exp(-Math.pow((p.y - 1.61) / 0.014, 2)) * 0.14;
      const chinShadow = (1 - smooth(1.495, 1.535, p.y)) * 0.14;
      const cheekWarmth = Math.exp(-Math.pow((ax - 0.042) / 0.022, 2)) * Math.exp(-Math.pow((p.y - 1.582) / 0.018, 2)) * (f.feminine ? 0.16 : 0.1);
      c.lerp(blushTint, cheekWarmth);
      c.multiplyScalar(1 - socketAo - chinShadow);
    } else if (p.y < 1.535) {
      c.multiplyScalar(0.88);
    }
    return c;
  };
  headGeometry(b, faceSkinColor, 'skin');
  b.grid(
    'skin',
    ([[1.42, 0.056], [1.455, 0.046], [1.49, 0.043], [1.53, 0.043], [1.57, 0.045]] as const).map(([y, r]) =>
      ellipse(y, r, r - 0.006, -r - 0.012, 18, 0, 0.96),
    ),
    (p) => baseSkin.clone().multiplyScalar(0.86 + smooth(1.45, 1.54, p.y) * 0.1),
    (p) => (p.y < 1.49 ? ['chest', 'neck', smooth(1.42, 1.49, p.y)] : ['neck', 'head', smooth(1.5, 1.57, p.y)]),
  );
  // Nose bridge & tip with subtle warmth
  const noseTipCol = baseSkin.clone().lerp(blushTint, 0.08);
  b.rod('skin', f.skin, 'head', V(0, 1.622, 0.082), V(0, 1.578, 0.101), 0.0065, 0.011, 10);
  b.ball('skin', noseTipCol, 'head', [0, 1.576, 0.096], [0.012, 0.01, 0.012], 12);
  for (const s of [-1, 1]) {
    b.ball('skin', noseTipCol, 'head', [s * 0.011, 1.574, 0.091], [0.008, 0.007, 0.009], 8);
    b.add('skin', new THREE.TorusGeometry(0.019, 0.007, 8, 14), noseTipCol, 'head', [s * 0.077, 1.598, -0.008], [0, s * 1.35, 0], [0.85, 1.3, 1]);
    b.ball('skin', f.skin, 'head', [s * 0.074, 1.595, -0.008], [0.007, 0.022, 0.013], 10);
    // Expressive eyes: sclera, warm brown iris, dark pupil, and bright specular catchlight glint!
    b.ball('gloss', 0xf3efe8, 'head', [s * 0.029, 1.61, 0.0775], [0.0125, 0.007, 0.0072], 12);
    b.ball('gloss', 0x3b2416, 'head', [s * 0.029, 1.61, 0.084], [0.006, 0.006, 0.0024], 10);
    b.ball('gloss', 0x0a0706, 'head', [s * 0.029, 1.61, 0.086], [0.003, 0.003, 0.0012], 8);
    // Corneal catchlight dot (makes eyes look genuinely alive!)
    b.ball('gloss', 0xffffff, 'head', [s * 0.029 + 0.0024, 1.6122, 0.0868], [0.0015, 0.0015, 0.0008], 6);
    // Upper lash rim & sculpted eyelids
    b.add('skin', new THREE.TorusGeometry(0.013, 0.0033, 6, 12, Math.PI), f.skin, 'head', [s * 0.029, 1.61, 0.0825], [-0.1, 0, 0], [1, 0.62, 1]);
    b.add('skin', new THREE.TorusGeometry(0.0132, 0.0014, 5, 12, Math.PI), f.hair, 'head', [s * 0.029, 1.6112, 0.0842], [-0.08, 0, 0], [1, 0.58, 1]);
    b.add('skin', new THREE.TorusGeometry(0.0125, 0.0022, 6, 12, Math.PI), f.skin, 'head', [s * 0.029, 1.61, 0.0822], [0.1, 0, Math.PI], [1, 0.55, 1]);
    const tilt = f.angry ? 0.26 : -0.05;
    b.add('skin', new THREE.CapsuleGeometry(f.feminine ? 0.0026 : 0.0038, 0.024, 3, 8), f.hair, 'head', [s * 0.03, 1.63, 0.085], [0, s * 0.22, Math.PI / 2 + s * tilt]);
  }
  const upperLip = new THREE.Color(f.lip).multiplyScalar(0.9);
  b.add('skin', new THREE.CapsuleGeometry(0.0038, 0.024, 3, 10), upperLip, 'head', [0, 1.5455, 0.085], [0, 0, Math.PI / 2], [1, 1, 0.8]);
  b.add('skin', new THREE.CapsuleGeometry(0.0046, 0.018, 3, 10), f.lip, 'head', [0, 1.5365, 0.0844], [0, 0, Math.PI / 2], [1, 1, 0.8]);
}

function hairShell(b: Builder, color: Color, grow: number, lineAt: (front: number) => number, cap = 1.732): void {
  const n = 28;
  const rows = 7;
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= rows; i++) {
    const ring: THREE.Vector3[] = [];
    for (let j = 0; j < n; j++) {
      const t = (j / n) * Math.PI * 2;
      const start = lineAt(Math.cos(t));
      const y = start + (1.72 - start) * Math.sin((i / rows) * Math.PI * 0.5);
      const [rx, zf, zb] = sample(HEAD, y);
      const g = i === 0 ? 0.002 : grow * (i === rows ? 0.3 : 1);
      const cz = (zf + zb) / 2;
      const rz = (zf - zb) / 2;
      const s = Math.sin(t);
      const c = Math.cos(t);
      ring.push(V((rx + g) * Math.sign(s) * Math.abs(s) ** 0.9, i === rows ? cap : y + g * 0.4, cz + (rz + g) * Math.sign(c) * Math.abs(c) ** 0.9));
    }
    rings.push(ring);
  }
  b.grid('leather', rings, color, rigid('head'));
}

const hairLine = (frontY: number, sideY: number, backY: number) => (c: number) =>
  c > 0 ? sideY + (frontY - sideY) * smooth(0.15, 0.85, c) : sideY + (backY - sideY) * smooth(0, 0.8, -c);

function hair(b: Builder, style: string, color: number, ribbon: number, hatted: boolean): void {
  if (style === 'banker_hair') {
    hairShell(b, color, 0.007, hairLine(1.695, 1.61, 1.55));
    return;
  }
  const front = style === 'braids' || style === 'long' ? 1.665 : 1.678;
  const top = hatted ? 1.73 : 1.742;
  hairShell(b, color, hatted ? 0.007 : 0.012, hairLine(front, style === 'short' || style === 'sabatina_hair' ? 1.625 : 1.57, 1.535), top);
  if (style === 'sabatina_hair') {
    b.ball('leather', color, 'head', [0.012, 1.705, 0.052], [0.055, 0.026, 0.04], 12, [-0.4, 0, -0.2]);
  } else if (style === 'curly') {
    for (let i = 0; i < 46; i++) {
      const y = 1.72 - (i / 46) * 0.13;
      const t = i * 2.399;
      const c = Math.cos(t);
      if (c > 0.45 && y < 1.69) continue;
      const [rx, zf, zb] = sample(HEAD, Math.min(1.708, y));
      const cz = (zf + zb) / 2;
      b.ball('leather', color, 'head', [Math.sin(t) * (rx + 0.008), y, cz + c * ((zf - zb) / 2 + 0.008)], [0.023, 0.023, 0.023], 6);
    }
  } else if (style === 'long') {
    const rows: Array<[number, number, number]> = [[1.66, 0.084, -0.085], [1.58, 0.092, -0.112], [1.5, 0.098, -0.118], [1.42, 0.11, -0.14], [1.34, 0.085, -0.14]];
    const rings = rows.map(([y, w, z]) => {
      const ring: THREE.Vector3[] = [];
      for (let j = 0; j <= 14; j++) {
        const t = Math.PI * 0.5 + (j / 14) * Math.PI;
        ring.push(V(Math.sin(t) * w, y, -0.005 + Math.cos(t) * -(z + 0.005)));
      }
      return ring;
    });
    b.grid('leather', rings, color, (p) => (p.y > 1.52 ? ['head', 'neck', 1 - smooth(1.52, 1.6, p.y)] : ['chest', 'neck', smooth(1.42, 1.52, p.y)]), false);
  } else if (style === 'braids') {
    const weight: WeightFn = (p) => (p.y > 1.5 ? ['head', 'head', 0] : ['chest', 'head', smooth(1.4, 1.52, p.y)]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 13; i++) {
        const k = i / 12;
        const y = 1.57 - k * 0.34;
        const x = s * (0.068 + Math.sin(k * 2) * 0.02) + (i % 2 ? 0.006 : -0.006);
        const z = -0.05 - k * 0.075 + Math.sin(k * Math.PI) * 0.015;
        b.ball('leather', color, weight, [x, y, z], [0.024 - k * 0.01, 0.022, 0.022 - k * 0.008], 8, [0, 0, i % 2 ? 0.5 : -0.5]);
      }
      b.add('cloth', new THREE.TorusGeometry(0.014, 0.007, 6, 10), ribbon, weight, [s * 0.086, 1.212, -0.125], [Math.PI / 2, 0, 0]);
      b.rod('leather', color, weight, V(s * 0.086, 1.21, -0.125), V(s * 0.09, 1.17, -0.125), 0.014, 0.002);
    }
  }
}

function moustache(b: Builder, color: number): void {
  for (const s of [-1, 1]) {
    b.add('skin', new THREE.CapsuleGeometry(0.0062, 0.022, 3, 8), color, 'head', [s * 0.015, 1.5575, 0.0885], [0, s * 0.32, Math.PI / 2 - s * 0.24]);
    b.rod('skin', color, 'head', V(s * 0.028, 1.554, 0.084), V(s * 0.042, 1.551, 0.075), 0.0045, 0.001);
  }
}

function glasses(b: Builder): void {
  for (const s of [-1, 1]) {
    b.add('gloss', new THREE.TorusGeometry(0.018, 0.0022, 6, 16), 0x14161c, 'head', [s * 0.031, 1.609, 0.096], [0, s * 0.12, 0], [1.12, 0.9, 1]);
    b.rod('gloss', 0x14161c, 'head', V(s * 0.051, 1.612, 0.094), V(s * 0.082, 1.612, 0.005), 0.0022);
  }
  b.rod('gloss', 0x14161c, 'head', V(-0.012, 1.615, 0.098), V(0.012, 1.615, 0.098), 0.0022);
}

function brimRings(y: number, inner: number, rows: Array<[number, number]>, n: number, stretch: number, curl: number, dip: number): THREE.Vector3[][] {
  return rows.map(([r, dy]) => {
    const ring: THREE.Vector3[] = [];
    const k = Math.max(0, (r - inner) / 0.08);
    for (let j = 0; j < n; j++) {
      const t = (j / n) * Math.PI * 2;
      const s = Math.sin(t);
      const c = Math.cos(t);
      ring.push(V(r * s, y + dy + k * (curl * s * s - dip * Math.max(0, c) ** 2), -0.01 + r * c * stretch));
    }
    return ring;
  });
}

interface HatSpec {
  brim: number;
  height: number;
  crown: number;
  crease: number;
  curl: number;
  dip: number;
  band: number;
}

function brimmedHat(b: Builder, slot: Slot, color: number, band: number, h: HatSpec): void {
  const y = 1.668;
  const r0 = 0.092;
  b.grid(
    slot,
    brimRings(y, r0, [[r0, 0.006], [(r0 + h.brim) / 2, 0.003], [h.brim - 0.008, 0], [h.brim, 0.004], [h.brim - 0.004, 0.009], [(r0 + h.brim) / 2, 0.01], [r0, 0.014]], 28, 1.08, h.curl, h.dip),
    color,
    rigid('head'),
  );
  const levels: Array<[number, number]> = [[0, 1], [0.35, 0.99], [0.7, h.crown], [0.93, h.crown * 0.92], [1, h.crown * 0.66], [1.01, h.crown * 0.3], [1.012, 0.02]];
  const crown = levels.map(([t, k]) => {
    const r = 0.093 * k;
    return ellipse(y + 0.006 + h.height * t, r, -0.01 + r * 1.16, -0.01 - r * 1.2, 28);
  });
  for (const ring of crown) {
    for (const p of ring) {
      const k = smooth(y + h.height * 0.6, y + h.height, p.y);
      p.y -= h.crease * k * Math.exp(-((p.x / 0.032) ** 2));
      if (p.z > 0.02) p.x *= 1 - h.crease * 6 * k * smooth(0.02, 0.09, p.z);
    }
  }
  b.grid(slot, crown, color, rigid('head'));
  b.grid(
    'cloth',
    [0.008, 0.008 + h.band].map((dy) => ellipse(y + dy, 0.0945, -0.01 + 0.0945 * 1.16, -0.01 - 0.0945 * 1.2, 28)),
    band,
    rigid('head'),
  );
  b.box('cloth', band, 'head', [0.096, y + 0.008 + h.band / 2, -0.035], [0.006, h.band * 0.9, 0.022]);
}

function dome(b: Builder, slot: Slot, color: number, y: number, r: number, height: number, ribs = 0): void {
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= 7; i++) {
    const a = (i / 7) * Math.PI * 0.5;
    const rr = Math.max(0.004, r * Math.cos(a));
    const ring = ellipse(y + height * Math.sin(a), rr, -0.009 + rr * 1.14, -0.009 - rr * 1.2, 32);
    if (ribs) ring.forEach((p, j) => (j % 2 ? p.multiply(V(1 - ribs, 1, 1 - ribs)) : p));
    rings.push(ring);
  }
  b.grid(slot, rings, color, rigid('head'));
}

function peak(b: Builder, slot: Slot, color: number, y: number, reach: number, droop: number): void {
  const rings = [0, 0.5, 1].map((k) => {
    const ring: THREE.Vector3[] = [];
    for (let j = 0; j <= 14; j++) {
      const t = -1.05 + (j / 14) * 2.1;
      const r = 0.098 + reach * k * Math.cos(t * 1.25);
      ring.push(V(Math.sin(t) * (0.085 + reach * k * 0.3), y - droop * k - Math.sin(t) ** 2 * 0.016 * k, -0.01 + Math.cos(t) * r * 1.1));
    }
    return ring;
  });
  b.grid(slot, rings, color, rigid('head'), false);
}

function hat(b: Builder, style: CharacterLook['hatStyle'], color: number, band: number, accent: number): void {
  if (style === 'panama') {
    brimmedHat(b, 'straw', color, band, { brim: 0.158, height: 0.105, crown: 0.93, crease: 0.026, curl: 0.012, dip: 0.012, band: 0.03 });
  } else if (style === 'sombrero_alfaro') {
    brimmedHat(b, 'straw', color, band, { brim: 0.182, height: 0.12, crown: 0.88, crease: 0.018, curl: 0.022, dip: 0.008, band: 0.038 });
  } else if (style === 'andino') {
    brimmedHat(b, 'cloth', color, band, { brim: 0.15, height: 0.092, crown: 0.95, crease: 0, curl: 0.006, dip: 0, band: 0.024 });
  } else if (style === 'cap') {
    dome(b, 'cloth', color, 1.662, 0.091, 0.082);
    peak(b, 'cloth', color, 1.668, 0.082, 0.012);
    b.ball('cloth', color, 'head', [0, 1.745, -0.01], [0.009, 0.006, 0.009], 8);
  } else if (style === 'beanie') {
    dome(b, 'cloth', color, 1.645, 0.093, 0.11, 0.035);
    b.grid('cloth', [1.64, 1.652, 1.672, 1.678].map((y, i) => {
      const r = i === 0 || i === 3 ? 0.092 : 0.098;
      return ellipse(y, r, -0.008 + r * 1.14, -0.01 - r * 1.2, 28);
    }), new THREE.Color(color).multiplyScalar(0.8), rigid('head'));
  } else if (style === 'military_cap' || style === 'police_cap') {
    const metal = style === 'police_cap' ? 0xcbd5e1 : 0xe6b422;
    b.grid('cloth', ([[1.655, 0.09], [1.69, 0.091], [1.728, 0.115], [1.745, 0.11], [1.752, 0.06], [1.753, 0.003]] as const).map(([y, r]) =>
      ellipse(y, r, -0.008 + r * 1.13, -0.01 - r * 1.15, 28)), color, rigid('head'));
    b.grid('cloth', [1.66, 1.684].map((y) => ellipse(y, 0.0925, 0.0985, -0.117, 28)), style === 'police_cap' ? 0x111111 : band, rigid('head'));
    peak(b, 'gloss', 0x111014, 1.664, 0.055, 0.016);
    b.ball('metal', metal, 'head', [0, 1.71, 0.111], [0.014, 0.017, 0.006], 8);
    b.rod('metal', metal, 'head', V(-0.062, 1.668, 0.082), V(0.062, 1.668, 0.082), 0.003);
  } else if (style === 'bicorne') {
    for (const s of [-1, 1]) {
      const rings = [0, 0.5, 1].map((k) => {
        const ring: THREE.Vector3[] = [];
        for (let j = 0; j <= 16; j++) {
          const u = -1 + j / 8;
          ring.push(V(u * 0.19, 1.67 + k * 0.135 * Math.cos(u * 1.4) + (1 - k) * Math.abs(u) * 0.012, s * (0.095 - k * 0.075) * (1 - u * u * 0.8) - 0.008));
        }
        return ring;
      });
      b.grid('cloth', rings, color, rigid('head'), false);
      for (let j = 0; j < 16; j++) b.rod('metal', 0xe6b422, 'head', rings[2][j], rings[2][j + 1], 0.005);
    }
    b.ball('cloth', 0x1546a0, 'head', [0.055, 1.735, 0.066], [0.028, 0.028, 0.008], 12);
    b.ball('cloth', 0xcc2929, 'head', [0.055, 1.735, 0.072], [0.016, 0.016, 0.007], 10);
    b.ball('cloth', 0xf7c41f, 'head', [0.055, 1.735, 0.077], [0.007, 0.007, 0.006], 8);
  } else if (style === 'feather_band') {
    b.grid('cloth', [1.655, 1.69].map((y) => {
      const [rx, zf, zb] = sample(HEAD, y);
      return ellipse(y, rx + 0.016, zf + 0.016, zb - 0.016, 24, 0, 0.9);
    }), color, rigid('head'));
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.02;
      b.ball('cloth', i % 3 === 0 ? 0xcc2929 : Math.abs(i) === 1 ? 0xf7c41f : 0x0ea5e9, 'head', [x * 1.9, 1.755 - Math.abs(i) * 0.008, 0.066 - Math.abs(i) * 0.012], [0.014, 0.075, 0.004], 8, [-0.15, 0, -i * 0.14]);
    }
    b.ball('metal', accent, 'head', [0, 1.672, 0.106], [0.014, 0.014, 0.006], 8);
  } else if (style === 'hood') {
    const rows: Array<[number, number, number, number, number]> = [
      [1.44, 0.15, 0.06, -0.12, 1.1], [1.52, 0.092, 0.06, -0.12, 0.85], [1.61, 0.096, 0.1, -0.128, 0.82], [1.68, 0.093, 0.108, -0.128, 0.75], [1.735, 0.06, 0.075, -0.1, 0.5], [1.752, 0.004, 0.0, -0.05, 0.1],
    ];
    b.grid('cloth', rows.map(([y, rx, zf, zb, open]) => {
      const ring: THREE.Vector3[] = [];
      for (let j = 0; j <= 22; j++) {
        const t = open + (j / 22) * (Math.PI * 2 - open * 2);
        ring.push(V(rx * Math.sin(t), y, (zf + zb) / 2 + ((zf - zb) / 2) * Math.cos(t)));
      }
      return ring;
    }), color, (p) => (p.y > 1.55 ? ['head', 'head', 0] : ['chest', 'head', smooth(1.44, 1.55, p.y)]), false);
  }
}

function diabloHuma(b: Builder): void {
  const tones = [0xcc2929, 0xf7c41f, 0x1546a0, 0x10b981];
  headGeometry(b, (p) => tones[(p.x < 0 ? 0 : 1) + (p.y > 1.6 ? 2 : 0)], 'cloth');
  for (const z of [1, -1]) {
    for (const s of [-1, 1]) {
      const fz = z > 0 ? 0.088 : -0.096;
      b.add('cloth', new THREE.TorusGeometry(0.02, 0.006, 6, 12), 0xf4f4f0, 'head', [s * 0.031, 1.61, fz]);
      b.ball('gloss', 0x0a0706, 'head', [s * 0.031, 1.61, fz - z * 0.004], [0.013, 0.013, 0.005], 8);
    }
    b.rod('cloth', 0xd97706, 'head', V(0, 1.585, z > 0 ? 0.08 : -0.09), V(0, 1.565, z > 0 ? 0.155 : -0.16), 0.016, 0.01, 8);
    b.add('cloth', new THREE.TorusGeometry(0.028, 0.007, 6, 14), 0xf4f4f0, 'head', [0, 1.54, z > 0 ? 0.087 : -0.074], [0, 0, 0], [1, 0.55, 1]);
  }
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    const c = tones[i % 4];
    const a = V(Math.sin(t) * 0.05, 1.7, -0.01 + Math.cos(t) * 0.05);
    const m = V(Math.sin(t) * 0.13, 1.79, -0.01 + Math.cos(t) * 0.13);
    const e = V(Math.sin(t) * 0.2, 1.72, -0.01 + Math.cos(t) * 0.2);
    b.rod('cloth', c, 'head', a, m, 0.018, 0.012);
    b.rod('cloth', c, 'head', m, e, 0.012, 0.003);
    b.ball('cloth', c, 'head', [m.x, m.y, m.z], [0.012, 0.012, 0.012], 6);
  }
}

function fringe(b: Builder, ring: THREE.Vector3[], colors: number[], length: number, weight: WeightFn): void {
  let n = 0;
  for (let j = 0; j < ring.length; j++) {
    const a = ring[j];
    const c = ring[(j + 1) % ring.length];
    for (let k = 0; k < 3; k++) {
      const p = a.clone().lerp(c, k / 3);
      const end = V(p.x * 1.02, p.y - length * (0.85 + ((n * 7) % 5) * 0.06), p.z * 1.02);
      const w = weight(p);
      b.rod('cloth', colors[n % colors.length], () => w, p, end, 0.0042, 0.0022, 3);
      n++;
    }
  }
}

const poncholWeight: WeightFn = (p) => {
  const ax = Math.abs(p.x);
  if (ax > 0.13 && p.y < 1.44) {
    return ['chest', p.x < 0 ? 'shoulderL' : 'shoulderR', smooth(0.13, 0.32, ax) * 0.72];
  }
  return ['chest', 'neck', smooth(1.45, 1.49, p.y) * 0.4];
};

function poncho(b: Builder, coat: THREE.Color, accent: number, collar: number): void {
  const levels: Array<[number, number, number, number, number]> = [
    [1.488, 0.062, 0.054, -0.068, 0], [1.465, 0.125, 0.082, -0.096, 0], [1.437, 0.218, 0.105, -0.115, 1], [1.385, 0.262, 0.125, -0.128, 0],
    [1.3, 0.29, 0.14, -0.136, 0], [1.2, 0.315, 0.148, -0.143, 2], [1.14, 0.33, 0.153, -0.147, 0], [1.05, 0.352, 0.16, -0.153, 1],
    [1.0, 0.362, 0.163, -0.156, 2], [0.96, 0.37, 0.165, -0.158, 0], [0.9, 0.382, 0.168, -0.161, 0],
  ];
  const accentCol = new THREE.Color(accent);
  const darkCol = coat.clone().multiplyScalar(0.55);
  const creamCol = new THREE.Color(0xf4efe4);
  const tones = [coat, accentCol, darkCol];
  const n = 36;
  const rings = levels.map(([y, rx, zf, zb]) => ellipse(y, rx, zf, zb, n, 0, 0.88));
  // Rich natural wool drape folds + subtle wave
  rings.slice(1).forEach((ring, ri) => {
    const waveAmp = 0.028 + ri * 0.004;
    ring.forEach((p, j) => {
      const wave = 1 + Math.sin((j / n) * Math.PI * 18) * waveAmp;
      p.x *= 1 + (wave - 1) * 0.45;
      p.z *= wave;
    });
  });
  rings.forEach((ring, i) => {
    const drop = smooth(1.32, 0.9, levels[i][0]) * 0.135;
    ring.forEach((p, j) => (p.y -= drop * Math.cos((j / n) * Math.PI * 2) ** 4 - drop * 0.3));
  });
  for (let i = 0; i < levels.length - 1; i++) {
    const bandType = levels[i][4];
    const baseTone = tones[bandType];
    // Woven Andean fretwork pattern on accent bands + subtle fold valley AO
    b.grid(
      'cloth',
      [rings[i].map((p) => p.clone()), rings[i + 1].map((p) => p.clone())],
      (p) => {
        const ang = Math.atan2(p.x, p.z);
        const foldShade = 0.91 + 0.09 * Math.sin(ang * 9);
        if (bandType === 1) {
          const weave = Math.sin(ang * 16) * Math.cos(p.y * 95);
          if (weave > 0.35) return creamCol.clone().multiplyScalar(foldShade);
          if (weave < -0.45) return darkCol.clone().multiplyScalar(foldShade);
        }
        return baseTone.clone().multiplyScalar(foldShade);
      },
      poncholWeight,
    );
  }
  fringe(b, rings[rings.length - 1], [accent, coat.getHex(), 0xf4efe4], 0.072, poncholWeight);
  b.add('cloth', new THREE.TorusGeometry(0.068, 0.017, 10, 24), collar, 'chest', [0, 1.482, -0.008], [Math.PI / 2 + 0.12, 0, 0], [1, 0.95, 1]);
  b.add('cloth', new THREE.TorusGeometry(0.072, 0.007, 6, 24), accent, 'chest', [0, 1.472, -0.008], [Math.PI / 2 + 0.12, 0, 0], [1, 0.95, 1]);
}

function skirtWeight(hem: number): WeightFn {
  return (p) => {
    if (p.y > 0.92) return torsoJoint(p.y);
    const k = smooth(0.92, hem + 0.2, p.y) * 0.9 * smooth(0.0, 0.09, Math.abs(p.x));
    const j: JointName = p.x < 0 ? 'hipL' : 'hipR';
    return ['pelvis', j, Math.min(1, k + smooth(0.92, 0.72, p.y) * 0.18)];
  };
}

function skirt(b: Builder, color: Color, trim: number, hem: number, flare: number, pleat: number): void {
  const n = 44;
  const baseCol = new THREE.Color(color);
  const trimCol = new THREE.Color(trim);
  const ring = (y: number) => {
    const k = (1.02 - y) / (1.02 - hem);
    const r = 0.14 + Math.sqrt(Math.max(0, k)) * flare;
    const out = ellipse(y, r, r * 0.82, -r * 0.86, n, 0, 0.96);
    out.forEach((p, j) => {
      const f = 1 + (j % 2 ? pleat : -pleat) * k;
      p.x *= f;
      p.z *= f;
    });
    return out;
  };
  // Pleat valley ambient occlusion makes every accordion fold pop in 3D
  const pleatShade = (base: THREE.Color) => (p: THREE.Vector3): THREE.Color => {
    const ang = Math.atan2(p.x, p.z);
    const valley = 0.85 + 0.15 * Math.cos(ang * (n * 0.5));
    const waistAo = smooth(0.92, 1.02, p.y) * 0.12;
    return base.clone().multiplyScalar(valley * (1 - waistAo));
  };
  const ys = [1.02, 0.97, 0.9, 0.8, 0.68, 0.56, 0.45, hem + 0.09];
  b.grid('cloth', ys.map(ring), pleatShade(baseCol), skirtWeight(hem));
  b.grid('cloth', [ring(hem + 0.09), ring(hem + 0.06)], pleatShade(trimCol), skirtWeight(hem));
  b.grid('cloth', [ring(hem + 0.06), ring(hem)], pleatShade(baseCol), skirtWeight(hem));
  b.grid('cloth', [ring(hem + 0.022), ring(hem + 0.01)].map((r) => r.map((p) => p.multiply(V(1.012, 1, 1.012)))), trim, skirtWeight(hem));
}

function sash(b: Builder, profile: Profile, off: number): void {
  const colors = [0xf4c430, 0x1d4ed8, 0xd62828];
  const widths = [[-0.045, 0], [0, 0.022], [0.022, 0.044]];
  const path: Array<[number, number]> = [[0.95, 0.12], [1.02, 0.085], [1.1, 0.05], [1.18, 0.008], [1.26, -0.035], [1.33, -0.075], [1.39, -0.11], [1.43, -0.12]];
  colors.forEach((c, i) => {
    patch(b, profile, path.map(([y, x]) => [y, x + widths[i][0], x + widths[i][1]] as [number, number, number]), off, c, torsoWeight, 'cloth', 3);
  });
  b.ball('metal', 0xe6b422, 'pelvis', [0.11, 0.945, frontZ(profile, 0.11, 0.945) + off], [0.02, 0.02, 0.008], 10);
}

function buildProp(b: Builder, type: string, accent: number): { upright: boolean; hold: number } {
  const j: JointName = 'handR';
  const hx = 0.21;
  const hy = 0.765;
  if (type === 'briefcase') {
    b.box('leather', 0x3b2314, j, [hx + 0.01, 0.56, 0.01], [0.075, 0.25, 0.34]);
    b.box('leather', 0x2a180e, j, [hx + 0.01, 0.66, 0.01], [0.082, 0.07, 0.345]);
    for (const z of [-0.07, 0.09]) b.box('metal', 0xe6b422, j, [hx - 0.035, 0.635, z], [0.012, 0.035, 0.026]);
    b.add('leather', new THREE.TorusGeometry(0.055, 0.009, 6, 14, Math.PI), 0x1c120b, j, [hx + 0.01, 0.69, 0.01], [0, Math.PI / 2, 0], [1, 1.35, 1]);
    return { upright: true, hold: 0 };
  }
  if (type === 'megaphone') {
    b.add('gloss', new THREE.CylinderGeometry(0.095, 0.032, 0.25, 18, 1, true), 0xeceae2, j, [hx, hy + 0.04, 0.15], [Math.PI / 2, 0, 0]);
    b.add('gloss', new THREE.TorusGeometry(0.096, 0.008, 6, 20), accent, j, [hx, hy + 0.04, 0.277]);
    b.rod('gloss', 0x22252c, j, V(hx, hy + 0.04, -0.03), V(hx, hy + 0.04, 0.03), 0.036);
    b.box('leather', 0xcc2929, j, [hx, hy - 0.015, 0.03], [0.028, 0.1, 0.035]);
    return { upright: true, hold: 0.55 };
  }
  if (type === 'scroll') {
    b.rod('cloth', 0xefe4c8, j, V(hx, hy, -0.09), V(hx, hy, 0.2), 0.026, 0.026, 12);
    for (const z of [-0.1, 0.21]) b.ball('leather', 0x5a2c16, j, [hx, hy, z], [0.018, 0.018, 0.018]);
    b.rod('cloth', 0xcc2929, j, V(hx, hy, 0.045), V(hx, hy, 0.07), 0.028, 0.028, 12);
    return { upright: false, hold: 0.3 };
  }
  if (type === 'camera') {
    b.box('leather', 0x191a1f, j, [hx, hy - 0.01, 0.055], [0.13, 0.085, 0.06]);
    b.box('metal', 0xb9c0c9, j, [hx, hy + 0.04, 0.055], [0.132, 0.018, 0.062]);
    b.rod('leather', 0x111216, j, V(hx, hy - 0.012, 0.08), V(hx, hy - 0.012, 0.14), 0.034, 0.031, 16);
    b.ball('gloss', 0x1e4f7a, j, [hx, hy - 0.012, 0.14], [0.025, 0.025, 0.008], 14);
    b.box('metal', 0xb9c0c9, j, [hx + 0.035, hy + 0.058, 0.055], [0.035, 0.02, 0.03]);
    return { upright: true, hold: 1.0 };
  }
  if (type === 'guitar') {
    b.ball('leather', 0x9a4a16, j, [hx + 0.05, 0.4, 0.04], [0.04, 0.13, 0.135], 18);
    b.ball('leather', 0x9a4a16, j, [hx + 0.05, 0.53, 0.04], [0.038, 0.095, 0.1], 16);
    b.ball('gloss', 0x14100c, j, [hx + 0.087, 0.47, 0.04], [0.006, 0.042, 0.042], 14);
    b.box('leather', 0x2c1608, j, [hx + 0.045, 0.74, 0.04], [0.028, 0.34, 0.04]);
    b.box('leather', 0x3b1f0c, j, [hx + 0.045, 0.935, 0.04], [0.028, 0.08, 0.062]);
    for (const z of [-0.01, 0, 0.01]) b.box('metal', 0xd9d9d9, j, [hx + 0.092, 0.66, 0.04 + z], [0.0015, 0.5, 0.0015]);
    return { upright: false, hold: 0.25 };
  }
  if (type === 'lantern') {
    b.add('metal', new THREE.TorusGeometry(0.038, 0.005, 6, 14), 0x6b5a32, j, [hx, hy - 0.035, 0.02]);
    b.add('metal', new THREE.ConeGeometry(0.075, 0.05, 6), 0x6b5a32, j, [hx, 0.67, 0.02]);
    b.add('glow', new THREE.CylinderGeometry(0.048, 0.04, 0.11, 6), 0xfbbf24, j, [hx, 0.59, 0.02]);
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2;
      b.rod('metal', 0x4a3c20, j, V(hx + Math.sin(t) * 0.052, 0.65, 0.02 + Math.cos(t) * 0.052), V(hx + Math.sin(t) * 0.044, 0.53, 0.02 + Math.cos(t) * 0.044), 0.004);
    }
    b.add('metal', new THREE.CylinderGeometry(0.05, 0.062, 0.022, 6), 0x6b5a32, j, [hx, 0.525, 0.02]);
    return { upright: true, hold: 0.45 };
  }
  if (type === 'flag_sign') {
    b.rod('leather', 0x6b3f1d, j, V(hx, 0.45, 0.012), V(hx, 1.55, 0.012), 0.013, 0.013, 8);
    b.box('cloth', 0xf4f0e2, j, [hx + 0.02, 1.62, 0.012], [0.5, 0.3, 0.018]);
    [0xf4c430, 0x1d4ed8, 0xd62828].forEach((c, i) => b.box('cloth', c, j, [hx + 0.02, 1.71 - i * (i === 1 ? 0.075 : 0.07), 0.024], [0.46, i === 0 ? 0.085 : 0.045, 0.01]));
    return { upright: true, hold: 0.55 };
  }
  if (type === 'shield') {
    b.add('gloss', new THREE.CylinderGeometry(0.32, 0.32, 0.6, 20, 1, true, -0.55, 1.1), 0x3b4a5e, j, [hx, 0.78, -0.2]);
    b.box('gloss', 0x9fd0ee, j, [hx, 0.93, 0.122], [0.2, 0.07, 0.008]);
    b.box('cloth', 0xf4f4f0, j, [hx, 0.82, 0.122], [0.24, 0.045, 0.006]);
    return { upright: true, hold: 0.7 };
  }
  if (type === 'barrel') {
    b.add('leather', new THREE.LatheGeometry([[0.001, -0.14], [0.09, -0.14], [0.112, -0.07], [0.118, 0], [0.112, 0.07], [0.09, 0.14], [0.001, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)), 16), 0x20303f, j, [hx + 0.08, 0.6, 0.02]);
    for (const y of [0.51, 0.69]) b.add('metal', new THREE.TorusGeometry(0.108, 0.008, 5, 20), 0x8c939d, j, [hx + 0.08, y, 0.02], [Math.PI / 2, 0, 0]);
    b.rod('metal', 0x8c939d, j, V(hx + 0.01, 0.75, 0.02), V(hx + 0.09, 0.73, 0.02), 0.007);
    return { upright: true, hold: 0 };
  }
  if (type === 'baton') {
    b.rod('leather', 0x14161c, j, V(hx, hy, -0.08), V(hx, hy, 0.42), 0.019, 0.021, 10);
    b.ball('leather', 0x14161c, j, [hx, hy, 0.42], [0.021, 0.021, 0.021]);
    return { upright: false, hold: 0.25 };
  }
  if (type === 'mic') {
    b.rod('leather', 0x1c1e24, j, V(hx, hy - 0.06, 0.02), V(hx, hy + 0.1, 0.035), 0.016, 0.022, 10);
    b.ball('metal', 0xaab2bd, j, [hx, hy + 0.125, 0.038], [0.033, 0.033, 0.033], 14);
    b.box('cloth', accent, j, [hx, hy + 0.06, 0.032], [0.05, 0.045, 0.05]);
    return { upright: true, hold: 1.1 };
  }
  return { upright: false, hold: 0 };
}

const _hsl = { h: 0, s: 0, l: 0 };
function dye(hex: number, factor = 1): THREE.Color {
  const c = new THREE.Color(hex);
  c.getHSL(_hsl);
  c.setHSL(_hsl.h, _hsl.s * 0.82, Math.min(_hsl.l, 0.86));
  return c.multiplyScalar(factor);
}

const cache = new Map<string, CharacterGeometry>();

export function hasHeroCane(role: CharacterRole, skinId: string | undefined): boolean {
  return role === 'hero' && (skinId === 'chulla_quiteno' || skinId === 'leyenda_tricolor' || skinId === 'alfarista_gala');
}

export function getCharacterGeometry(look: CharacterLook, role: CharacterRole, skinId: string | undefined): CharacterGeometry {
  const key = `${role}|${skinId ?? ''}|${JSON.stringify(look)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const b = new Builder();
  const outfit = look.outfitStyle ?? 'jacket';
  const hatStyle = look.hatStyle;
  const hairStyle =
    hatStyle === 'banker_hair' || hatStyle === 'sabatina_hair' ? hatStyle : (look.hairStyle ?? (outfit === 'pollera' ? 'braids' : 'short'));
  const feminine = outfit === 'pollera' || look.hairStyle === 'braids' || look.hairStyle === 'long';
  const profile = feminine ? FEMALE_TORSO : MALE_TORSO;
  const diablo = skinId === 'diablo_huma';
  const athlete = skinId === 'futbolista_2001' || skinId === 'ciclista_rosa';
  const skin = diablo ? 0xc98b63 : look.skinColor;
  const coat = dye(look.coatColor);
  const coatDark = dye(look.coatColor, 0.62);
  const pants = dye(look.pantsColor);
  const shirt = look.shirtColor ?? 0xf4f1e8;
  const accent = look.accentColor;
  const hairColor = look.hairColor ?? (hatStyle === 'banker_hair' ? 0x8d929b : (look.mustacheColor ?? 0x1d1612));
  const hatBand = look.hatBandColor ?? (accent === 0xfacc15 ? 0x14264f : new THREE.Color(accent).multiplyScalar(0.4).getHex());
  const isSuit = outfit === 'jacket';
  const showScarf = Boolean(look.hasScarf) && outfit === 'jacket';
  const lip = new THREE.Color(skin).lerp(new THREE.Color(feminine ? 0xa8323c : 0x9a4a40), feminine ? 0.6 : 0.38).getHex();

  if (diablo) diabloHuma(b);
  else face(b, { skin, lip, hair: hairColor, feminine, angry: role === 'enemy' });

  if (!diablo && hatStyle !== 'hood') {
    const covered = hatStyle !== 'none' && hatStyle !== 'banker_hair' && hatStyle !== 'sabatina_hair';
    hair(b, covered && hairStyle === 'curly' ? 'short' : hairStyle, hairColor, accent, covered);
  }

  const showMustache =
    !feminine &&
    !diablo &&
    (look.hasMustache ||
      (role === 'hero'
        ? skinId === 'chulla_quiteno' || skinId === 'alfarista_gala'
        : role === 'leader' || ((look.coatColor ^ look.pantsColor) >>> 0) % 3 === 0));
  if (showMustache) moustache(b, look.mustacheColor ?? hairColor);
  if (look.hasGlasses) glasses(b);
  if (!diablo) {
    if (skinId === 'ciclista_rosa') {
      dome(b, 'gloss', new THREE.Color(look.hatColor).getHex(), 1.66, 0.104, 0.095, 0.1);
      for (const x of [-0.045, 0, 0.045]) b.ball('gloss', 0xf4f4f0, 'head', [x, 1.74 - Math.abs(x) * 0.3, -0.01], [0.009, 0.014, 0.085], 8);
      for (const s of [-1, 1]) b.rod('leather', 0x14161c, 'head', V(s * 0.082, 1.66, -0.01), V(0, 1.488, 0.066), 0.004);
    } else {
      hat(b, hatStyle, dye(look.hatColor).getHex(), hatBand, accent);
    }
  }

  hands(b, skin, 0.32, look.propType && look.propType !== 'none' ? 1.05 : 0.36);

  const boots = hatStyle === 'military_cap' || hatStyle === 'police_cap' || hatStyle === 'bicorne' || skinId === 'alfarista_gala';
  const alpargata = outfit === 'poncho' || outfit === 'pollera' || outfit === 'tunic';

  if (outfit === 'pollera') {
    torsoLoft(b, profile, shirt, 0.004, 0.96);
    skirt(b, pants, accent, 0.26, 0.235, 0.035);
    for (const s of [-1, 1] as const) {
      armLoft(b, s, shirt, 0.012, 1.45, 1.06);
      armLoft(b, s, skin, 0, 1.11, 0.855, 'skin');
      b.add('cloth', new THREE.TorusGeometry(0.05, 0.009, 6, 16), accent, rigid(`shoulder${sideOf(s)}`), [s * 0.212, 1.11, -0.004], [Math.PI / 2, 0, 0]);
      legLoft(b, s, skin, BARE_LEG, 'skin');
    }
    b.grid('cloth', [0.985, 1.035].map((y) => {
      const [rx, zf, zb] = sample(profile, y);
      return ellipse(y, rx + 0.022, zf + 0.022, zb - 0.022, 24);
    }), accent, torsoWeight);
    const shawl = ([[1.476, 0.066, 0.05, -0.07], [1.446, 0.14, 0.085, -0.108], [1.4, 0.205, 0.112, -0.128], [1.3, 0.207, 0.128, -0.132], [1.19, 0.17, 0.12, -0.128]] as const).map(
      ([y, rx, zf, zb]) => {
        const ring: THREE.Vector3[] = [];
        const open = (1.48 - y) * 1.6 + 0.08;
        for (let j = 0; j <= 24; j++) {
          const t = open + (j / 24) * (Math.PI * 2 - open * 2);
          ring.push(V(rx * Math.sin(t), y, (zf + zb) / 2 + ((zf - zb) / 2) * Math.cos(t)));
        }
        return ring;
      },
    );
    b.grid('cloth', shawl, dye(accent, 0.75), poncholWeight, false);
    patch(b, profile, [[1.36, -0.085, 0.085], [1.385, -0.08, 0.08]], 0.009, accent, torsoWeight, 'cloth', 9);
    for (let row = 0; row < 3; row++) {
      for (let i = -8; i <= 8; i++) {
        const x = (i / 8) * (0.052 + row * 0.01);
        const y = 1.442 - row * 0.02 - (1 - (i / 8) ** 2) * (0.012 + row * 0.01);
        b.ball('metal', 0xd9a521, 'chest', [x, y, frontZ(profile, x, y) + 0.014], [0.0072, 0.0072, 0.0072], 6);
      }
    }
    for (const s of [-1, 1]) b.ball('metal', 0xe6b422, 'head', [s * 0.078, 1.568, -0.006], [0.007, 0.012, 0.007], 6);
  } else if (outfit === 'tunic') {
    torsoLoft(b, profile, coat, 0.008, 0.95);
    skirt(b, coat, accent, 0.5, 0.075, 0.012);
    for (const s of [-1, 1] as const) {
      armLoft(b, s, coat, 0.01, 1.445, 1.16);
      armLoft(b, s, skin, 0, 1.16, 0.855, 'skin');
      b.add('cloth', new THREE.TorusGeometry(0.047, 0.008, 6, 16), accent, rigid(`shoulder${sideOf(s)}`), [s * 0.208, 1.16, -0.004], [Math.PI / 2, 0, 0]);
      legLoft(b, s, pants, TROUSERS);
    }
    b.add('cloth', new THREE.TorusGeometry(0.066, 0.014, 8, 20), 0xe6b422, 'chest', [0, 1.472, -0.006], [Math.PI / 2 + 0.15, 0, 0]);
    patch(b, profile, [[1.0, -0.016, 0.016], [1.2, -0.016, 0.016], [1.43, -0.016, 0.016]], 0.014, accent, torsoWeight);
    b.grid('cloth', [0.975, 1.025].map((y) => {
      const [rx, zf, zb] = sample(profile, y);
      return ellipse(y, rx + 0.018, zf + 0.018, zb - 0.018, 24);
    }), dye(accent, 0.6), torsoWeight);
  } else {
    const bodyColor = outfit === 'poncho' ? dye(shirt) : coat;
    const hem = outfit === 'poncho' ? 0.92 : outfit === 'guayabera' ? 0.86 : 0.84;
    torsoLoft(b, profile, pants, 0, 0.835, 1.0);
    torsoLoft(b, profile, bodyColor, 0.011, hem);
    const shortSleeve = athlete;
    const isFootballer = skinId === 'futbolista_2001';
    const isCyclist = skinId === 'ciclista_rosa';
    for (const s of [-1, 1] as const) {
      armLoft(b, s, bodyColor, 0.009, 1.445, shortSleeve ? 1.16 : 0.9);
      if (shortSleeve) {
        // Athletic sleeve cuff trim + exposed forearm
        b.add('cloth', new THREE.TorusGeometry(0.047, 0.007, 6, 16), isFootballer ? 0x1546a0 : accent, rigid(`shoulder${sideOf(s)}`), [s * 0.208, 1.16, -0.004], [Math.PI / 2, 0, 0]);
        armLoft(b, s, skin, 0, 1.16, 0.855, 'skin');
        if (isCyclist) {
          // Fingerless cycling glove cuff
          b.add('leather', new THREE.TorusGeometry(0.028, 0.007, 6, 12), 0x14161c, rigid(`wrist${sideOf(s)}`), [s * 0.223, 0.845, 0.002], [Math.PI / 2, 0, 0]);
        }
      } else {
        // Tailored jacket sleeve cuff + shirt cuff + 3 brass cuff buttons on suits
        if (isSuit) {
          b.add('cloth', new THREE.TorusGeometry(0.036, 0.006, 6, 14), coatDark, rigid(`elbow${sideOf(s)}`), [s * 0.219, 0.902, -0.004], [Math.PI / 2, 0, 0]);
        }
        armLoft(b, s, isSuit ? shirt : bodyColor, 0.006, 0.9, 0.855);
        if (isSuit) {
          for (let bi = 0; bi < 3; bi++) {
            b.ball('metal', 0xe6b422, `elbow${sideOf(s)}`, [s * 0.252, 0.912 + bi * 0.015, -0.008], [0.0038, 0.0048, 0.0048], 6);
          }
        }
      }
      if (isFootballer || isCyclist) {
        // Authentic athletic shorts + bare knees/calves + tall socks (with tricolor band on La Tri)
        legLoft(b, s, pants, [[0.94, 0.056], [0.87, 0.072], [0.76, 0.07], [0.62, 0.064], [0.56, 0.063]]);
        b.add('cloth', new THREE.TorusGeometry(0.063, 0.006, 6, 16), isFootballer ? 0xf7c41f : accent, rigid(`hip${sideOf(s)}`), [s * 0.09, 0.565, -0.002], [Math.PI / 2, 0, 0]);
        legLoft(b, s, skin, [[0.56, 0.049], [0.49, 0.046], [0.44, 0.043], [0.37, 0.05], [0.32, 0.046]], 'skin');
        const sockCol = isFootballer ? 0xcc2929 : 0xf4f4f0;
        legLoft(b, s, sockCol, [[0.32, 0.049], [0.24, 0.04], [0.16, 0.033], [0.09, 0.034], [0.06, 0.032]]);
        if (isFootballer) {
          b.add('cloth', new THREE.TorusGeometry(0.049, 0.007, 6, 14), 0xf7c41f, rigid(`knee${sideOf(s)}`), [s * 0.096, 0.312, -0.004], [Math.PI / 2, 0, 0]);
        }
      } else {
        legLoft(b, s, pants, TROUSERS);
        // Subtle tailored trouser ankle cuff hem above shoes
        if (!boots) {
          b.add('cloth', new THREE.TorusGeometry(0.053, 0.0055, 6, 16), dye(look.pantsColor, 0.78), rigid(`ankle${sideOf(s)}`), [s * 0.097, 0.088, -0.002], [Math.PI / 2, 0, 0]);
        }
      }
    }
    const front = 0.014;
    if (isSuit) {
      // 3D tailored jacket collar wrapping around the back/sides of the neck
      b.add('cloth', new THREE.TorusGeometry(0.062, 0.013, 8, 22, Math.PI * 1.45), coatDark, 'chest', [0, 1.466, -0.008], [Math.PI / 2 + 0.14, 0, Math.PI * 0.275]);
      // Crisp shirt collar ring peeking out inside the jacket collar
      b.add('cloth', new THREE.TorusGeometry(0.053, 0.009, 8, 20), shirt, 'chest', [0, 1.474, -0.006], [Math.PI / 2 + 0.1, 0, 0]);
      // Subtle tailored jacket lower hem trim & center overlap seam
      b.add('cloth', new THREE.TorusGeometry(0.156, 0.007, 6, 26), coatDark, 'pelvis', [0, 0.844, -0.005], [Math.PI / 2, 0, 0], [1, 0.72, 1]);
      patch(b, profile, [[0.845, -0.005, 0.005], [1.0, -0.005, 0.005], [1.16, -0.005, 0.005]], front + 0.001, coatDark, torsoWeight, 'cloth', 3);
      patch(b, profile, [[1.17, -0.006, 0.006], [1.3, -0.038, 0.038], [1.39, -0.052, 0.052], [1.445, -0.046, 0.046], [1.466, -0.036, 0.036]], front, shirt, torsoWeight);
      for (const s of [-1, 1]) {
        patch(b, profile, [[1.14, s * 0.004, s * 0.016], [1.26, s * 0.028, s * 0.064], [1.345, s * 0.046, s * 0.102], [1.375, s * 0.05, s * 0.078], [1.395, s * 0.05, s * 0.106], [1.45, s * 0.042, s * 0.068], [1.468, s * 0.034, s * 0.05]], front + 0.006, coatDark, torsoWeight, 'cloth', 4);
        patch(b, profile, [[1.424, s * 0.006, s * 0.048], [1.452, s * 0.004, s * 0.046], [1.466, s * 0.022, s * 0.044]], front + 0.011, shirt, torsoWeight, 'cloth', 3);
        // 3D raised hip pocket flap + dark shadow lip
        patch(b, profile, [[0.985, s * 0.058, s * 0.125], [1.012, s * 0.058, s * 0.125]], 0.021, coatDark, torsoWeight);
        patch(b, profile, [[0.976, s * 0.06, s * 0.123], [0.985, s * 0.06, s * 0.123]], 0.017, dye(look.coatColor, 0.4), torsoWeight);
      }
      for (const y of [1.13, 1.055, 0.98]) b.ball('gloss', 0x2a1a12, torsoWeight, [0.012, y, frontZ(profile, 0.012, y) + 0.016], [0.01, 0.01, 0.0045], 10);
      patch(b, profile, [[1.292, -0.118, -0.064], [1.3, -0.118, -0.064]], front + 0.002, coatDark, torsoWeight);
      patch(b, profile, [[1.3, -0.108, -0.078], [1.318, -0.1, -0.088]], front + 0.004, accent, torsoWeight);
      if (showScarf) {
        const scarf = look.scarfColor ?? accent;
        b.add('cloth', new THREE.TorusGeometry(0.058, 0.022, 10, 22), scarf, 'chest', [0, 1.468, -0.006], [Math.PI / 2 + 0.2, 0, 0]);
        patch(b, profile, [[1.2, 0.006, 0.062], [1.3, 0.002, 0.052], [1.445, -0.012, 0.036]], 0.026, scarf, torsoWeight);
      } else if (skinId !== 'cientifico_galapagos') {
        const tie = look.tieColor ?? new THREE.Color(accent).multiplyScalar(0.45).getHex();
        patch(b, profile, [[1.158, -0.001, 0.001], [1.185, -0.022, 0.022], [1.3, -0.015, 0.015], [1.418, -0.008, 0.008]], front + 0.008, tie, torsoWeight, 'cloth', 3);
        patch(b, profile, [[1.418, -0.009, 0.009], [1.446, -0.017, 0.017]], front + 0.013, tie, torsoWeight, 'cloth', 3);
      }
    } else if (outfit === 'guayabera') {
      if (!athlete) {
        // 3D Cuban open collar wrapping around neck
        b.add('cloth', new THREE.TorusGeometry(0.058, 0.011, 8, 22, Math.PI * 1.45), coatDark, 'chest', [0, 1.468, -0.008], [Math.PI / 2 + 0.14, 0, Math.PI * 0.275]);
        // Center placket & stitched alforza vertical pleat columns
        patch(b, profile, [[0.865, -0.012, 0.012], [1.15, -0.012, 0.012], [1.43, -0.012, 0.012]], front + 0.002, dye(look.coatColor, 0.92), torsoWeight, 'cloth', 3);
        for (const s of [-1, 1]) {
          // Double alforza vertical pleats
          patch(b, profile, [[0.87, s * 0.044, s * 0.058], [1.1, s * 0.044, s * 0.058], [1.3, s * 0.044, s * 0.058], [1.42, s * 0.044, s * 0.058]], front + 0.002, accent, torsoWeight, 'cloth', 3);
          patch(b, profile, [[0.87, s * 0.064, s * 0.074], [1.1, s * 0.064, s * 0.074], [1.3, s * 0.064, s * 0.074], [1.42, s * 0.064, s * 0.074]], front + 0.002, accent, torsoWeight, 'cloth', 3);
          for (const y of [1.3, 0.985]) {
            patch(b, profile, [[y - 0.055, s * 0.07, s * 0.128], [y, s * 0.07, s * 0.128]], front + 0.002, dye(look.coatColor, 0.86), torsoWeight);
            patch(b, profile, [[y, s * 0.068, s * 0.13], [y + 0.014, s * 0.068, s * 0.13]], front + 0.006, coatDark, torsoWeight);
            b.ball('gloss', 0xf4f1e8, torsoWeight, [s * 0.098, y - 0.005, frontZ(profile, s * 0.098, y) + 0.018], [0.0055, 0.0055, 0.003], 6);
          }
          patch(b, profile, [[1.405, s * 0.03, s * 0.08], [1.45, s * 0.006, s * 0.07], [1.47, s * 0.02, s * 0.05]], front + 0.006, coatDark, torsoWeight, 'cloth', 3);
        }
        for (let i = 0; i < 7; i++) {
          const y = 0.9 + i * 0.08;
          b.ball('gloss', 0xf4f1e8, torsoWeight, [0, y, frontZ(profile, 0, y) + 0.016], [0.007, 0.007, 0.004], 8);
        }
      } else if (skinId === 'futbolista_2001') {
        b.add('cloth', new THREE.TorusGeometry(0.066, 0.014, 8, 22), 0x1546a0, 'chest', [0, 1.47, -0.006], [Math.PI / 2 + 0.2, 0, 0]);
        [0xf7c41f, 0x1546a0, 0xcc2929].forEach((c, i) => patch(b, profile, [[1.19 - i * 0.026, -0.13, 0.13], [1.214 - i * 0.026, -0.13, 0.13]], front + 0.001, c, torsoWeight, 'cloth', 11));
        // FEF tricolor chest crest shield
        b.ball('metal', 0xe6b422, 'chest', [0.065, 1.3, frontZ(profile, 0.065, 1.3) + 0.016], [0.022, 0.028, 0.005], 8);
        b.ball('cloth', 0x1546a0, 'chest', [0.065, 1.3, frontZ(profile, 0.065, 1.3) + 0.019], [0.016, 0.02, 0.004], 8);
      } else {
        // Aerodynamic cycling jersey collar, full front zipper & accent chest band
        b.add('cloth', new THREE.TorusGeometry(0.06, 0.011, 8, 20), 0x14161c, 'chest', [0, 1.472, -0.006], [Math.PI / 2 + 0.12, 0, 0]);
        patch(b, profile, [[0.9, -0.004, 0.004], [1.2, -0.004, 0.004], [1.46, -0.004, 0.004]], front + 0.002, 0x14161c, torsoWeight, 'cloth', 3);
        patch(b, profile, [[1.12, -0.125, 0.125], [1.175, -0.125, 0.125]], front + 0.002, accent, torsoWeight, 'cloth', 11);
      }
    } else {
      poncho(b, coat, accent, shirt);
      if (look.hasScarf) b.add('cloth', new THREE.TorusGeometry(0.06, 0.022, 10, 22), look.scarfColor ?? accent, 'chest', [0, 1.49, -0.004], [Math.PI / 2 + 0.16, 0, 0]);
    }
    if (outfit === 'poncho' || boots || isSuit) {
      b.grid('leather', [0.955, 0.992].map((y) => {
        const [rx, zf, zb] = sample(profile, y);
        return ellipse(y, rx + 0.016, zf + 0.016, zb - 0.016, 26, 0, 0.94);
      }), 0x1a1210, torsoWeight);
      b.box('metal', 0xe6b422, 'pelvis', [0, 0.974, frontZ(profile, 0, 0.974) + 0.018], [0.044, 0.032, 0.008]);
    }
  }

  if (role === 'enemy' && (hatStyle === 'police_cap' || hatStyle === 'military_cap')) {
    torsoLoft(b, profile, 0x1e222b, 0.026, 1.03, 1.4);
    for (const x of [-0.085, 0, 0.085]) b.box('cloth', 0x14161c, 'spineMid', [x, 1.11, frontZ(profile, x, 1.11) + 0.035], [0.062, 0.085, 0.026]);
    b.box('metal', 0xcbd5e1, 'chest', [-0.075, 1.32, frontZ(profile, 0.075, 1.32) + 0.03], [0.038, 0.028, 0.008]);
    // Tactical shoulder epaulets
    for (const s of [-1, 1] as const) {
      b.box('metal', hatStyle === 'military_cap' ? 0xe6b422 : 0x94a3b8, `clavicle${sideOf(s)}`, [s * 0.145, 1.425, -0.006], [0.07, 0.012, 0.038], [0, 0, -s * 0.18]);
    }
  }
  if (look.hasSash) sash(b, profile, outfit === 'poncho' ? 0.075 : 0.031);
  if (skinId === 'cientifico_galapagos') {
    // Rounded expedition backpack + sleeping roll + leather harness straps
    b.ball('cloth', 0x6b5b3a, 'chest', [0, 1.22, -0.175], [0.125, 0.175, 0.072], 14);
    b.ball('cloth', 0x514429, 'chest', [0, 1.16, -0.235], [0.095, 0.07, 0.034], 12);
    b.rod('cloth', 0x3f6212, 'chest', V(-0.13, 1.41, -0.18), V(0.13, 1.41, -0.18), 0.044, 0.044, 16);
    b.ball('metal', 0xd4a373, 'chest', [0, 1.24, -0.248], [0.018, 0.014, 0.006], 8);
    for (const s of [-1, 1]) patch(b, profile, [[1.08, s * 0.11, s * 0.132], [1.28, s * 0.1, s * 0.124], [1.43, s * 0.09, s * 0.115]], 0.027, 0x3b3220, torsoWeight, 'leather', 3);
  }

  const shoeColor = skinId === 'futbolista_2001' || skinId === 'ciclista_rosa' ? 0x16171c : outfit === 'guayabera' ? 0x6b4423 : alpargata ? 0xe6dcc3 : boots ? 0x161210 : 0x3a2012;
  shoes(b, shoeColor, alpargata ? 0x9b8259 : athlete ? 0xf4f4f0 : 0x100c0a, boots ? 'boot' : alpargata ? 'alpargata' : athlete ? 'sneaker' : 'oxford');

  const propBuilder = new Builder();
  let propType: string = look.propType ?? 'none';
  if (role === 'enemy' && hatStyle === 'police_cap') propType = 'baton';
  else if (role === 'enemy' && hatStyle === 'banker_hair') propType = 'briefcase';
  else if (role === 'informant') propType = 'mic';
  const held = buildProp(propBuilder, propType, accent);

  const caneBuilder = new Builder();
  if (hasHeroCane(role, skinId)) {
    caneBuilder.rod('leather', 0x4a2413, 'handR', V(0.21, 0.02, 0.012), V(0.21, 0.775, 0.012), 0.009, 0.013, 10);
    caneBuilder.rod('metal', 0xe6b422, 'handR', V(0.21, 0, 0.012), V(0.21, 0.04, 0.012), 0.011, 0.011, 10);
    caneBuilder.rod('metal', 0xe6b422, 'handR', V(0.21, 0.755, 0.012), V(0.21, 0.785, 0.012), 0.016, 0.016, 10);
    caneBuilder.ball('metal', 0xe6b422, 'handR', [0.21, 0.8, 0.012], [0.022, 0.02, 0.022], 12);
  }

  const body = b.finish();
  const prop = propBuilder.finish();
  const cane = caneBuilder.finish();
  for (const [, g] of [...body, ...prop, ...cane]) {
    g.userData.sharedAsset = true;
  }
  const triangles = [...body, ...prop, ...cane].reduce((sum, [, g]) => sum + (g.index?.count ?? 0) / 3, 0);
  const result: CharacterGeometry = { body, prop, cane, propUpright: held.upright, propHold: held.hold, stride: outfit === 'pollera' ? 0.55 : outfit === 'tunic' ? 0.75 : 1, triangles };
  cache.set(key, result);
  return result;
}
