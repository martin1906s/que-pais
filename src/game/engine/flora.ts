import * as THREE from 'three';
import { Mesher, createRandom, getNatureMaterials, noise3, rgb, vec } from './natureGeometry';

export type TreeSpecies =
  | 'eucalyptus'
  | 'alder'
  | 'arupo'
  | 'capuli'
  | 'royalPalm'
  | 'coconut'
  | 'ceibo'
  | 'mangrove'
  | 'kapok'
  | 'amazonPalm'
  | 'scalesia'
  | 'cactus';

export type TreeLod = 0 | 1 | 2;

export type RockKind = 'andesite' | 'mossy' | 'lava' | 'river';

type Random = () => number;

interface TreeContext {
  wood: Mesher;
  leaf: Mesher;
  lod: TreeLod;
  rnd: Random;
  variant: number;
}

const UP = new THREE.Vector3(0, 1, 0);

const shade = (hex: number, rnd: Random, spread = 0.14) =>
  rgb(hex).offsetHSL((rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * spread);

const bark = (a: number, b: number, freq = 2.4) => {
  const ca = rgb(a);
  const cb = rgb(b);
  return (_t: number, angle: number, p: THREE.Vector3) =>
    ca.clone().lerp(cb, THREE.MathUtils.clamp(noise3(angle * 2.2, p.y * freq, p.x * 3) * 1.4 + 0.5, 0, 1));
};

const randomDir = (rnd: Random) => {
  const a = rnd() * Math.PI * 2;
  const y = rnd() * 2 - 1;
  const r = Math.sqrt(1 - y * y);
  return vec(Math.cos(a) * r, y, Math.sin(a) * r);
};

const curve = (from: THREE.Vector3, to: THREE.Vector3, bend: THREE.Vector3, segments: number) => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push(from.clone().lerp(to, t).addScaledVector(bend, Math.sin(t * Math.PI)));
  }
  return pts;
};

const taper = (r0: number, r1: number, count: number) =>
  Array.from({ length: count }, (_, i) => r0 + (r1 - r0) * (i / (count - 1)));

interface ClusterStyle {
  radius: number;
  flat?: number;
  count: number;
  length: number;
  width: number;
  colors: number[];
  droop?: number;
  sway?: number;
}

const cluster = (ctx: TreeContext, center: THREE.Vector3, style: ClusterStyle) => {
  const { rnd, leaf, lod } = ctx;
  const flat = style.flat ?? 0.8;
  const sway = style.sway ?? 0.7;
  if (lod > 0) {
    const k = lod === 1 ? 1.05 : 1.3;
    leaf.blob(
      center.clone().add(vec(0, style.droop ? -style.radius * 0.5 : 0, 0)),
      vec(style.radius * k, style.radius * flat * k * (style.droop ? 1.7 : 1), style.radius * k),
      0,
      shade(style.colors[Math.floor(rnd() * style.colors.length)], rnd),
      { noise: 0.35, freq: 3, seed: rnd() * 20, sway: sway * 0.6 },
    );
    return;
  }
  leaf.blob(center, vec(style.radius * 0.2, style.radius * flat * 0.2, style.radius * 0.2), 0, rgb(style.colors[0]).multiplyScalar(0.35), {
    noise: 0.3,
    seed: rnd() * 9,
    sway: sway * 0.5,
  });
  const count = Math.round(style.count * 1.25);
  for (let i = 0; i < count; i++) {
    const d = randomDir(rnd);
    const reach = 0.2 + rnd() * 0.85;
    const base = vec(d.x * style.radius * reach, d.y * style.radius * flat * reach, d.z * style.radius * reach).add(center);
    const dir = style.droop
      ? vec(d.x * 0.25, -1, d.z * 0.25).normalize()
      : d.clone().add(vec(rnd() - 0.5, rnd() - 0.7, rnd() - 0.5)).normalize();
    const side = vec(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(dir).normalize();
    const normal = d.clone().add(vec(0, 0.55, 0)).normalize();
    const color = shade(style.colors[Math.floor(rnd() * style.colors.length)], rnd, 0.1);
    color.multiplyScalar(0.8 + 0.3 * THREE.MathUtils.clamp(d.y * 0.5 + 0.5, 0, 1));
    leaf.leaf(base, dir, side, style.length * (0.92 + rnd() * 0.6), style.width * 1.25, color, sway, normal);
  }
};

const trunk = (
  ctx: TreeContext,
  pts: THREE.Vector3[],
  radii: number[],
  color: Parameters<Mesher['loft']>[3],
  sides = 10,
) => {
  const s = ctx.lod === 0 ? sides : ctx.lod === 1 ? 5 : 4;
  let p = pts;
  let r = radii;
  if (ctx.lod === 2 && pts.length > 3) {
    const pickAt = [0, Math.floor((pts.length - 1) / 2), pts.length - 1];
    p = pickAt.map((i) => pts[i]);
    r = pickAt.map((i) => radii[i]);
  }
  ctx.wood.loft(p, r, s, color, { sway: (t) => t * 0.12, bump: ctx.lod === 0 ? 0.07 : 0 });
};

interface CrownStyle {
  height: number;
  spread: number;
  radius: number;
  trunkR: number;
  limbs: number;
  splits: number;
  lean: number;
  cluster: ClusterStyle;
  color: ReturnType<typeof bark>;
}

const broadleaf = (ctx: TreeContext, st: CrownStyle) => {
  const { rnd, lod } = ctx;
  const fork = vec((rnd() - 0.5) * st.lean, st.height, (rnd() - 0.5) * st.lean);
  const trunkPts = curve(vec(0, -0.1, 0), fork, vec((rnd() - 0.5) * st.lean, 0, (rnd() - 0.5) * st.lean), 5);
  const trunkRadii = taper(st.trunkR, st.trunkR * 0.68, 6);
  trunkRadii[0] = st.trunkR * 1.45;
  trunk(ctx, trunkPts, trunkRadii, st.color);
  const limbs = lod === 2 ? 3 : st.limbs;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rnd() * 0.7 + ctx.variant;
    const out = i === 0 ? 0.15 : 0.65 + rnd() * 0.35;
    const end = fork
      .clone()
      .add(vec(Math.cos(a) * st.spread * out, st.radius * (i === 0 ? 1.25 : 0.35 + rnd() * 0.65), Math.sin(a) * st.spread * out));
    const limb = curve(fork, end, vec(0, st.radius * 0.18, 0), lod === 0 ? 4 : 2);
    if (lod < 2) {
      ctx.wood.loft(limb, taper(st.trunkR * 0.55, st.trunkR * 0.16, limb.length), lod === 0 ? 6 : 3, st.color, {
        sway: (t) => 0.1 + t * 0.35,
      });
    }
    cluster(ctx, end, st.cluster);
    if (lod > 0) continue;
    for (let j = 0; j < st.splits; j++) {
      const t = 0.4 + (j / st.splits) * 0.5;
      const start = limb[Math.round(t * (limb.length - 1))];
      const d = randomDir(rnd);
      const tip = start.clone().add(vec(d.x * st.radius * 0.75, Math.abs(d.y) * st.radius * 0.55, d.z * st.radius * 0.75));
      ctx.wood.loft(curve(start, tip, vec(0, 0.1, 0), 2), taper(st.trunkR * 0.2, st.trunkR * 0.06, 3), 4, st.color, {
        sway: (k) => 0.2 + k * 0.4,
      });
      cluster(ctx, tip, { ...st.cluster, radius: st.cluster.radius * 0.8, count: Math.round(st.cluster.count * 0.65) });
    }
  }
};

const eucalyptus = (ctx: TreeContext) => {
  const { rnd, lod, variant } = ctx;
  const h = variant === 0 ? 10.5 : 9.2;
  const top = vec((rnd() - 0.5) * 0.7, h, (rnd() - 0.5) * 0.7);
  const pts = curve(vec(0, -0.1, 0), top, vec((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5), 10);
  const radii = taper(0.3, 0.05, 11);
  radii[0] = 0.44;
  const cream = rgb(0xcdbd9c);
  const grey = rgb(0x8f9384);
  const brown = rgb(0x7a5236);
  trunk(ctx, pts, radii, (_t, a, p) => {
    const n = noise3(a * 2.6, p.y * 0.8, a);
    const c = cream.clone().lerp(n > 0.12 ? brown : grey, Math.min(1, Math.abs(n) * 1.8));
    return p.y < 1.1 ? c.lerp(brown, 0.6) : c;
  });
  const leaves: ClusterStyle = {
    radius: 0.62,
    flat: 1,
    count: 46,
    length: 0.34,
    width: 0.055,
    colors: [0x5f7f5c, 0x6e8f6a, 0x4d6e52, 0x87996a],
    droop: 1,
    sway: 0.95,
  };
  const limbs = lod === 2 ? 3 : lod === 1 ? 6 : 13;
  for (let i = 0; i < limbs; i++) {
    const t = 0.38 + (i / limbs) * 0.58;
    const start = pts[Math.round(t * 10)];
    const a = i * 2.4 + variant * 1.3 + rnd() * 0.5;
    const reach = (1 - t) * 2.3 + 0.55;
    const end = start.clone().add(vec(Math.cos(a) * reach, 0.6 + rnd() * 0.9, Math.sin(a) * reach));
    if (lod < 2) {
      ctx.wood.loft(curve(start, end, vec(0, 0.35, 0), 3), taper(0.09, 0.02, 4), lod === 0 ? 5 : 3, rgb(0x8c735a), {
        sway: (k) => 0.15 + k * 0.45,
      });
    }
    cluster(ctx, end, { ...leaves, radius: lod === 2 ? 1.1 : lod === 1 ? 0.85 : leaves.radius });
    if (lod === 0) cluster(ctx, start.clone().lerp(end, 0.55).add(vec(0, 0.25, 0)), { ...leaves, radius: 0.45, count: 24 });
  }
  cluster(ctx, top, { ...leaves, radius: lod === 0 ? 0.6 : 0.9 });
};

const alder = (ctx: TreeContext) => {
  const { rnd, lod, variant } = ctx;
  const h = variant === 0 ? 7.6 : 6.6;
  const top = vec((rnd() - 0.5) * 0.4, h, (rnd() - 0.5) * 0.4);
  const pts = curve(vec(0, -0.1, 0), top, vec((rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3), 8);
  const radii = taper(0.27, 0.04, 9);
  radii[0] = 0.4;
  const color = bark(0xa7a49a, 0x6f6c64, 6);
  trunk(ctx, pts, radii, color);
  const leaves: ClusterStyle = {
    radius: 0.62,
    count: 42,
    length: 0.22,
    width: 0.15,
    colors: [0x2f5d2c, 0x3d7036, 0x4f8240, 0x274c27],
  };
  const tiers = lod === 2 ? 2 : lod === 1 ? 3 : 6;
  const per = lod === 2 ? 2 : 3;
  for (let i = 0; i < tiers; i++) {
    const t = 0.34 + (i / tiers) * 0.56;
    const start = pts[Math.round(t * 8)];
    for (let j = 0; j < per; j++) {
      const a = (j / per) * Math.PI * 2 + i * 1.1 + variant;
      const reach = (1 - t) * 2.1 + 0.45;
      const end = start.clone().add(vec(Math.cos(a) * reach, 0.35 + rnd() * 0.45, Math.sin(a) * reach));
      if (lod < 2) {
        ctx.wood.loft(curve(start, end, vec(0, -0.12, 0), 2), taper(0.075, 0.02, 3), lod === 0 ? 5 : 3, color, {
          sway: (k) => 0.1 + k * 0.4,
        });
      }
      cluster(ctx, end, { ...leaves, radius: lod === 2 ? 1.05 : leaves.radius });
      if (lod === 0) cluster(ctx, start.clone().lerp(end, 0.5).add(vec(0, 0.2, 0)), { ...leaves, radius: 0.4, count: 20 });
    }
  }
  cluster(ctx, top.clone().add(vec(0, 0.15, 0)), leaves);
};

const arupo = (ctx: TreeContext) => {
  broadleaf(ctx, {
    height: ctx.variant === 0 ? 2.1 : 1.7,
    spread: 1.75,
    radius: 1.65,
    trunkR: 0.2,
    limbs: ctx.lod === 1 ? 6 : 7,
    splits: 3,
    lean: 0.45,
    cluster: {
      radius: 0.62,
      count: 56,
      length: 0.17,
      width: 0.09,
      colors: [0xf29ac0, 0xf7b6d2, 0xe2729f, 0xfbd3e3, 0xd8628f],
    },
    color: bark(0x7d6a5a, 0x4f4036),
  });
};

const capuli = (ctx: TreeContext) => {
  broadleaf(ctx, {
    height: ctx.variant === 0 ? 2.6 : 3,
    spread: 1.8,
    radius: 1.9,
    trunkR: 0.27,
    limbs: ctx.lod === 1 ? 6 : 7,
    splits: 3,
    lean: 0.35,
    cluster: {
      radius: 0.7,
      count: 50,
      length: 0.24,
      width: 0.1,
      colors: [0x2c5427, 0x3b6b30, 0x4a7a35, 0x2c5427, 0x3b6b30, 0x6e1423],
    },
    color: bark(0x5b4434, 0x382a22, 5),
  });
};

interface FrondStyle {
  length: number;
  lift: number;
  droop: number;
  pairs: number;
  leaflet: number;
  width: number;
  colors: number[];
  plume?: boolean;
}

const frond = (ctx: TreeContext, origin: THREE.Vector3, angle: number, lift: number, st: FrondStyle) => {
  const { rnd, lod, leaf } = ctx;
  const out = vec(Math.cos(angle), 0, Math.sin(angle));
  const across = vec(-out.z, 0, out.x);
  const segments = lod === 0 ? 8 : lod === 1 ? 4 : 2;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push(
      origin
        .clone()
        .addScaledVector(out, st.length * (t * 0.95 - t * t * 0.12))
        .addScaledVector(UP, st.length * (lift * t - st.droop * t * t)),
    );
  }
  const color = shade(st.colors[Math.floor(rnd() * st.colors.length)], rnd, 0.08);
  if (lod > 0) {
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const w0 = st.leaflet * 0.85 * Math.sin(Math.PI * (0.12 + t0 * 0.86));
      const w1 = st.leaflet * 0.85 * Math.sin(Math.PI * (0.12 + t1 * 0.86));
      const a = pts[i].clone().addScaledVector(across, w0).add(vec(0, -w0 * 0.45, 0));
      const b = pts[i].clone().addScaledVector(across, -w0).add(vec(0, -w0 * 0.45, 0));
      const c = pts[i + 1].clone().addScaledVector(across, w1).add(vec(0, -w1 * 0.45, 0));
      const d = pts[i + 1].clone().addScaledVector(across, -w1).add(vec(0, -w1 * 0.45, 0));
      leaf.add([pts[i], a, c, pts[i + 1], b, d], [0, 1, 2, 0, 2, 3, 0, 5, 4, 0, 3, 5], color, t1 * 0.8, [UP, UP, UP, UP, UP, UP]);
    }
    return;
  }
  leaf.loft(pts, taper(0.045, 0.008, pts.length), 3, rgb(0x8c9a42), { sway: (t) => t * 0.9 });
  for (let i = 1; i <= st.pairs; i++) {
    const t = i / (st.pairs + 1);
    const f = t * segments;
    const k = Math.min(segments - 1, Math.floor(f));
    const base = pts[k].clone().lerp(pts[k + 1], f - k);
    const along = pts[k + 1].clone().sub(pts[k]).normalize();
    const len = st.leaflet * Math.sin(Math.PI * (0.14 + t * 0.8));
    for (const s of [-1, 1]) {
      const tilt = st.plume ? (rnd() - 0.4) * 1.1 : -0.35 - rnd() * 0.15;
      const dir = across.clone().multiplyScalar(s).addScaledVector(along, 0.55).addScaledVector(UP, tilt).normalize();
      const width = along.clone().addScaledVector(dir, -along.dot(dir)).normalize();
      leaf.leaf(base, dir, width, len, st.width, color.clone().multiplyScalar(0.88 + rnd() * 0.24), 0.25 + t * 0.7, UP);
    }
  }
};

const palmCrown = (ctx: TreeContext, origin: THREE.Vector3, count: number, st: FrondStyle) => {
  const n = ctx.lod === 2 ? 6 : ctx.lod === 1 ? 8 : count;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + ctx.variant;
    const rank = i / n;
    frond(ctx, origin, a, st.lift * (1.25 - rank * 1.35) + (ctx.rnd() - 0.5) * 0.15, st);
  }
};

const royalPalm = (ctx: TreeContext) => {
  const h = ctx.variant === 0 ? 8.6 : 7.6;
  const pts = curve(vec(0, -0.1, 0), vec(0, h, 0), vec(0.08, 0, 0), 14);
  const radii = [0.4, 0.34, 0.29, 0.28, 0.3, 0.33, 0.35, 0.34, 0.31, 0.27, 0.23, 0.21, 0.2, 0.19, 0.18];
  const pale = bark(0xb9b4a8, 0x918c80, 1.2);
  trunk(ctx, pts, radii, (t, a, p) => pale(t, a, p).multiplyScalar(Math.sin(p.y * 11) > 0.8 ? 0.82 : 1), 12);
  const shaft = curve(vec(0, h - 0.05, 0), vec(0, h + 1.5, 0), vec(0, 0, 0), 4);
  ctx.wood.loft(shaft, [0.21, 0.23, 0.19, 0.13, 0.08], ctx.lod === 0 ? 10 : 4, rgb(0x5d8a3a), { sway: 0.1 });
  palmCrown(ctx, vec(0, h + 1.45, 0), 15, {
    length: 3.1,
    lift: 0.72,
    droop: 0.78,
    pairs: 30,
    leaflet: 0.72,
    width: 0.085,
    colors: [0x3f7f2e, 0x4d8f36, 0x356b2a],
    plume: true,
  });
};

const coconut = (ctx: TreeContext) => {
  const { rnd, lod, variant } = ctx;
  const h = variant === 0 ? 7.6 : 6.6;
  const a = rnd() * Math.PI * 2;
  const lean = variant === 0 ? 1.5 : 1.05;
  const top = vec(Math.cos(a) * lean, h, Math.sin(a) * lean);
  const segments = lod === 0 ? 26 : 8;
  const pts: THREE.Vector3[] = [];
  const radii: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push(vec(top.x * t * t, -0.1 + (h + 0.1) * t, top.z * t * t));
    radii.push((i === 0 ? 0.36 : 0.23 - t * 0.09) * (lod === 0 && i % 2 === 1 ? 1.13 : 1));
  }
  const fibre = bark(0x9a8568, 0x665440, 3);
  trunk(ctx, pts, radii, (t, ang, p) => fibre(t, ang, p).multiplyScalar(lod === 0 && Math.round(t * segments) % 2 === 0 ? 0.72 : 1), 9);
  palmCrown(ctx, top.clone().add(vec(0, 0.1, 0)), 14, {
    length: 3,
    lift: 0.75,
    droop: 0.95,
    pairs: 28,
    leaflet: 0.78,
    width: 0.09,
    colors: [0x55892c, 0x6b9a32, 0x457524, 0x93982f],
  });
  const nuts = lod === 0 ? 7 : lod === 1 ? 3 : 0;
  for (let i = 0; i < nuts; i++) {
    const na = (i / nuts) * Math.PI * 2;
    ctx.wood.blob(
      top.clone().add(vec(Math.cos(na) * 0.24, -0.18 - (i % 2) * 0.16, Math.sin(na) * 0.24)),
      vec(0.16, 0.2, 0.16),
      lod === 0 ? 1 : 0,
      shade(i % 3 === 0 ? 0x8a6a2c : 0x6f8a2a, rnd),
      { sway: 0.15 },
    );
  }
};

const amazonPalm = (ctx: TreeContext) => {
  const { rnd, lod, variant } = ctx;
  const h = variant === 0 ? 8 : 6.8;
  const top = vec((rnd() - 0.5) * 0.6, h, (rnd() - 0.5) * 0.6);
  const pts = curve(vec(0, 0.55, 0), top, vec((rnd() - 0.5) * 0.4, 0, 0), 12);
  const dark = bark(0x6e5c46, 0x453827, 4);
  trunk(ctx, pts, taper(0.17, 0.11, 13), (t, a, p) => dark(t, a, p).multiplyScalar(Math.sin(p.y * 9) > 0.7 ? 0.55 : 1), 9);
  const roots = lod === 2 ? 3 : lod === 1 ? 4 : 11;
  for (let i = 0; i < roots; i++) {
    const a = (i / roots) * Math.PI * 2 + rnd() * 0.3;
    const foot = vec(Math.cos(a) * (0.55 + rnd() * 0.2), -0.08, Math.sin(a) * (0.55 + rnd() * 0.2));
    const start = vec(Math.cos(a) * 0.08, 0.7 + rnd() * 0.45, Math.sin(a) * 0.08);
    ctx.wood.loft(curve(start, foot, vec(Math.cos(a) * 0.08, 0.08, Math.sin(a) * 0.08), 3), taper(0.06, 0.04, 4), lod === 0 ? 5 : 3, rgb(0x5a4632));
  }
  ctx.wood.loft(curve(top, top.clone().add(vec(0, 0.9, 0)), vec(0, 0, 0), 2), [0.14, 0.11, 0.05], lod === 0 ? 8 : 4, rgb(0x6a8a34), { sway: 0.1 });
  palmCrown(ctx, top.clone().add(vec(0, 0.85, 0)), 13, {
    length: 2.7,
    lift: 0.95,
    droop: 0.95,
    pairs: 24,
    leaflet: 0.82,
    width: 0.12,
    colors: [0x2f6f2a, 0x3f8432, 0x265a24],
    plume: true,
  });
  if (lod === 0) {
    for (let i = 0; i < 60; i++) {
      const a = rnd() * Math.PI * 2;
      ctx.wood.blob(
        top.clone().add(vec(Math.cos(a) * (0.18 + rnd() * 0.12), -0.15 - rnd() * 0.55, Math.sin(a) * (0.18 + rnd() * 0.12))),
        vec(0.055, 0.07, 0.055),
        0,
        shade(0x9c3d18, rnd),
      );
    }
  }
};

const ceibo = (ctx: TreeContext) => {
  const { rnd, lod, variant } = ctx;
  const h = variant === 0 ? 5.6 : 5;
  const pts = curve(vec(0, -0.1, 0), vec(0, h, 0), vec(0.05, 0, 0.05), 11);
  const radii =
    variant === 0
      ? [0.85, 0.66, 0.68, 0.82, 0.92, 0.9, 0.78, 0.62, 0.46, 0.36, 0.3, 0.27]
      : [0.75, 0.56, 0.56, 0.66, 0.74, 0.76, 0.68, 0.54, 0.42, 0.33, 0.28, 0.24];
  const green = bark(0x8fa05e, 0x8a8674, 1.3);
  trunk(ctx, pts, radii, green, 16);
  if (lod === 0) {
    for (let i = 0; i < 90; i++) {
      const k = 1 + Math.floor(rnd() * 8);
      const a = rnd() * Math.PI * 2;
      const r = radii[k];
      const base = pts[k].clone().add(vec(Math.cos(a) * r * 0.97, rnd() * 0.45, Math.sin(a) * r * 0.97));
      const tip = base.clone().add(vec(Math.cos(a) * 0.1, 0.03, Math.sin(a) * 0.1));
      ctx.wood.loft([base, tip], [0.035, 0.002], 4, rgb(0x6d6650));
    }
  }
  const fork = pts[11];
  const limbs = lod === 2 ? 4 : 6;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + variant * 0.8 + rnd() * 0.4;
    const reach = 1.5 + rnd() * 0.8;
    const end = fork.clone().add(vec(Math.cos(a) * reach, 1 + rnd() * 1.3, Math.sin(a) * reach));
    const limb = curve(fork.clone().add(vec(0, -0.25, 0)), end, vec(0, 0.45, 0), lod === 0 ? 4 : 2);
    ctx.wood.loft(limb, taper(0.2, 0.05, limb.length), lod === 0 ? 7 : 3, green, { sway: (t) => t * 0.3 });
    const leaves: ClusterStyle = {
      radius: 0.62,
      flat: 0.55,
      count: 36,
      length: 0.22,
      width: 0.09,
      colors: [0x5d8a34, 0x739a3c, 0x4a7430],
    };
    cluster(ctx, end, leaves);
    if (lod === 0) {
      const mid = limb[2].clone().add(vec((rnd() - 0.5) * 0.9, 0.55, (rnd() - 0.5) * 0.9));
      ctx.wood.loft([limb[2], mid], [0.07, 0.02], 4, green);
      cluster(ctx, mid, { ...leaves, radius: 0.45, count: 22 });
    }
  }
};

const mangrove = (ctx: TreeContext) => {
  const { rnd, lod, variant } = ctx;
  const color = bark(0x7a6453, 0x4a3b30, 3);
  const roots = lod === 2 ? 4 : lod === 1 ? 6 : 14;
  for (let i = 0; i < roots; i++) {
    const a = (i / roots) * Math.PI * 2 + rnd() * 0.5;
    const reach = 0.8 + rnd() * 0.8;
    const start = vec(Math.cos(a) * 0.1, 0.9 + rnd() * 0.9, Math.sin(a) * 0.1);
    const foot = vec(Math.cos(a) * reach, -0.1, Math.sin(a) * reach);
    const root = curve(start, foot, vec(Math.cos(a) * 0.25, 0.45, Math.sin(a) * 0.25), lod === 0 ? 7 : 3);
    ctx.wood.loft(root, taper(0.08, 0.045, root.length), lod === 0 ? 6 : 3, color);
  }
  const fork = vec(0, variant === 0 ? 2.5 : 2.2, 0);
  trunk(ctx, curve(vec(0, 0.85, 0), fork, vec(0.1, 0, 0), 4), taper(0.2, 0.16, 5), color);
  const limbs = lod === 2 ? 3 : 7;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + variant;
    const reach = i === 0 ? 0.2 : 1.1 + rnd() * 0.6;
    const end = fork.clone().add(vec(Math.cos(a) * reach, 0.7 + rnd() * 1.4, Math.sin(a) * reach));
    ctx.wood.loft(curve(fork, end, vec(0, 0.2, 0), 2), taper(0.09, 0.025, 3), lod === 0 ? 5 : 3, color, { sway: (t) => t * 0.3 });
    const leaves: ClusterStyle = {
      radius: 0.72,
      count: 52,
      length: 0.22,
      width: 0.11,
      colors: [0x2f6a30, 0x3e7d38, 0x25592a, 0x5a8c34],
    };
    cluster(ctx, end, leaves);
    if (lod === 0) cluster(ctx, fork.clone().lerp(end, 0.6).add(vec(0, 0.35, 0)), { ...leaves, radius: 0.5, count: 24 });
  }
};

const kapok = (ctx: TreeContext) => {
  const { rnd, lod, variant } = ctx;
  const h = variant === 0 ? 8.8 : 7.8;
  const color = bark(0x9c927c, 0x686150, 1.6);
  const pts = curve(vec(0, -0.1, 0), vec(0, h, 0), vec(0.15, 0, 0.1), 9);
  trunk(ctx, pts, [0.66, 0.5, 0.44, 0.4, 0.37, 0.35, 0.33, 0.31, 0.29, 0.27], color, 14);
  const fins = lod === 2 ? 3 : 6;
  for (let i = 0; i < fins; i++) {
    const a = (i / fins) * Math.PI * 2 + variant + rnd() * 0.35;
    const out = vec(Math.cos(a), 0, Math.sin(a));
    const across = vec(-out.z, 0, out.x);
    const reach = 1.5 + rnd() * 0.6;
    const height = 2.2 + rnd() * 0.9;
    const steps = lod === 0 ? 6 : 2;
    const verts: THREE.Vector3[] = [];
    const faces: number[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const wobble = across.clone().multiplyScalar(Math.sin(t * 5 + i) * 0.1 * t);
      const d = 0.3 + (reach - 0.3) * t;
      const y = height * Math.pow(1 - t, 2.2);
      const thick = 0.11 * (1 - t * 0.75);
      const base = out.clone().multiplyScalar(d).add(wobble);
      verts.push(
        base.clone().addScaledVector(across, thick * 1.5).setY(-0.1),
        base.clone().addScaledVector(across, thick * 0.35).setY(y),
        base.clone().addScaledVector(across, -thick * 0.35).setY(y),
        base.clone().addScaledVector(across, -thick * 1.5).setY(-0.1),
      );
    }
    for (let k = 0; k < steps; k++) {
      const b = k * 4;
      for (let e = 0; e < 3; e++) faces.push(b + e, b + e + 1, b + e + 4, b + e + 1, b + e + 5, b + e + 4);
    }
    ctx.wood.add(
      verts,
      faces,
      verts.map((p) => color(0, a, p)),
    );
  }
  const fork = pts[9];
  const limbs = lod === 2 ? 4 : 7;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rnd() * 0.4;
    const reach = i === 0 ? 0.3 : 2.1 + rnd() * 0.9;
    const end = fork.clone().add(vec(Math.cos(a) * reach, 1 + rnd() * 0.8 + (i === 0 ? 0.9 : 0), Math.sin(a) * reach));
    const limb = curve(fork.clone().add(vec(0, -0.3, 0)), end, vec(0, 0.55, 0), lod === 0 ? 5 : 2);
    ctx.wood.loft(limb, taper(0.2, 0.04, limb.length), lod === 0 ? 7 : 3, color, { sway: (t) => t * 0.3 });
    const leaves: ClusterStyle = {
      radius: 1,
      flat: 0.42,
      count: 70,
      length: 0.3,
      width: 0.12,
      colors: [0x2b6428, 0x3a7a2e, 0x1f5222, 0x4f8a34],
    };
    cluster(ctx, end.clone().add(vec(0, 0.2, 0)), leaves);
    if (lod === 0) cluster(ctx, limb[3].clone().add(vec(0, 0.4, 0)), { ...leaves, radius: 0.65, count: 34 });
  }
};

const scalesia = (ctx: TreeContext) => {
  broadleaf(ctx, {
    height: ctx.variant === 0 ? 2.5 : 2.1,
    spread: 1.9,
    radius: 1.15,
    trunkR: 0.19,
    limbs: ctx.lod === 1 ? 6 : 8,
    splits: 2,
    lean: 0.6,
    cluster: {
      radius: 0.66,
      flat: 0.45,
      count: 48,
      length: 0.26,
      width: 0.09,
      colors: [0x6e8a3a, 0x8aa046, 0x55722f, 0xa0ad55],
    },
    color: bark(0x8b7b66, 0x5c5042, 3),
  });
};

const cactus = (ctx: TreeContext) => {
  const { rnd, lod, variant } = ctx;
  const sides = lod === 0 ? 24 : lod === 1 ? 6 : 4;
  const green = [rgb(0x5d8a3e), rgb(0x3f6b30)];
  const skin = (_t: number, a: number) => green[Math.cos(a * 8) > 0 ? 0 : 1];
  const rib = lod === 0 ? { rib: 0.16, ribs: 8, capEnd: true } : { capEnd: true };
  const column = (pts: THREE.Vector3[], r: number) => {
    const radii = pts.map((_, i) => (i === pts.length - 1 ? r * 0.35 : i === pts.length - 2 ? r * 0.85 : r));
    ctx.wood.loft(pts, radii, sides, skin, rib);
    if (lod > 0) return;
    for (let i = 0; i < 55; i++) {
      const f = rnd() * (pts.length - 2);
      const k = Math.floor(f);
      const c = pts[k].clone().lerp(pts[k + 1], f - k);
      const along = pts[k + 1].clone().sub(pts[k]).normalize();
      const ref = Math.abs(along.y) > 0.9 ? vec(1, 0, 0) : UP;
      const u = ref.clone().cross(along).normalize();
      const v = along.clone().cross(u);
      const a = (Math.floor(rnd() * 8) / 8) * Math.PI * 2;
      const out = u.multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      const base = c.addScaledVector(out, r * 1.14);
      ctx.wood.tri(
        base.clone().addScaledVector(along, 0.012),
        base.clone().addScaledVector(out, 0.07),
        base.clone().addScaledVector(along, -0.012),
        rgb(0xd9cf9a),
      );
    }
  };
  const h = variant === 0 ? 4.6 : 3.8;
  ctx.wood.loft(curve(vec(0, -0.1, 0), vec(0, 1.5, 0), vec(0, 0, 0), 3), [0.34, 0.27, 0.25, 0.23], lod === 0 ? 12 : sides, bark(0x8a6f4c, 0x604a32, 5));
  column(curve(vec(0, 1.3, 0), vec(0, h, 0), vec(0.05, 0, 0), 6), 0.21);
  const arms = variant === 0 ? 5 : 3;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + variant + rnd() * 0.4;
    const y = 1.35 + (i % 3) * 0.35;
    const out = 0.62 + rnd() * 0.35;
    const x = Math.cos(a);
    const z = Math.sin(a);
    const topY = h - 0.3 - rnd() * 1.1;
    column(
      [
        vec(0, y, 0),
        vec(x * out * 0.6, y + 0.08, z * out * 0.6),
        vec(x * out * 0.95, y + 0.38, z * out * 0.95),
        vec(x * out, y + 0.85, z * out),
        vec(x * out, (y + 0.85 + topY) / 2, z * out),
        vec(x * out, topY, z * out),
        vec(x * out, topY + 0.14, z * out),
      ],
      0.15,
    );
  }
};

const BUILDERS: Record<TreeSpecies, (ctx: TreeContext) => void> = {
  eucalyptus,
  alder,
  arupo,
  capuli,
  royalPalm,
  coconut,
  ceibo,
  mangrove,
  kapok,
  amazonPalm,
  scalesia,
  cactus,
};

interface TreeGeometry {
  wood: THREE.BufferGeometry;
  leaf: THREE.BufferGeometry | null;
}

const treeCache = new Map<string, TreeGeometry>();

export const getTreeGeometry = (species: TreeSpecies, variant: number, lod: TreeLod): TreeGeometry => {
  const key = `${species}:${variant}:${lod}`;
  const hit = treeCache.get(key);
  if (hit) return hit;
  const wood = new Mesher();
  const leaf = lod === 0 ? new Mesher() : wood;
  const seed = Object.keys(BUILDERS).indexOf(species) * 977 + variant * 131 + 17;
  BUILDERS[species]({ wood, leaf, lod, variant, rnd: createRandom(seed) });
  const out = { wood: wood.build(), leaf: lod === 0 && leaf.triangles > 0 ? leaf.build() : null };
  out.wood.userData.sharedAsset = true;
  if (out.leaf) out.leaf.userData.sharedAsset = true;
  treeCache.set(key, out);
  return out;
};

export const plantTrees = (
  parent: THREE.Object3D,
  coords: Array<[number, number]>,
  species: TreeSpecies[],
): void => {
  const mats = getNatureMaterials();
  const buckets = new Map<string, { species: TreeSpecies; variant: number; items: number[] }>();
  coords.forEach((_, idx) => {
    const sp = species[idx % species.length];
    const variant = Math.floor(idx / species.length) % 2;
    const key = `${sp}:${variant}`;
    const bucket = buckets.get(key) ?? { species: sp, variant, items: [] };
    bucket.items.push(idx);
    buckets.set(key, bucket);
  });
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  buckets.forEach((bucket) => {
    const geo = getTreeGeometry(bucket.species, bucket.variant, 0);
    const parts: Array<[THREE.BufferGeometry, THREE.Material]> = [[geo.wood, mats.bark]];
    if (geo.leaf) parts.push([geo.leaf, mats.leaf]);
    for (const [geometry, material] of parts) {
      const mesh = new THREE.InstancedMesh(geometry, material, bucket.items.length);
      bucket.items.forEach((idx, i) => {
        const [x, z] = coords[idx];
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, idx * 2.1, 0);
        dummy.scale.setScalar(0.86 + ((idx * 37) % 10) * 0.028);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, tint.setScalar(0.9 + ((idx * 13) % 5) * 0.045));
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
  });
};

export const createSingleTree = (species: TreeSpecies, variant: number, scale: number): THREE.Group => {
  const mats = getNatureMaterials();
  const geo = getTreeGeometry(species, variant, 0);
  const group = new THREE.Group();
  const wood = new THREE.Mesh(geo.wood, mats.bark);
  wood.castShadow = true;
  group.add(wood);
  if (geo.leaf) {
    const leaf = new THREE.Mesh(geo.leaf, mats.leaf);
    leaf.castShadow = true;
    group.add(leaf);
  }
  group.scale.setScalar(scale);
  return group;
};

const ROCK_PALETTE: Record<RockKind, { a: number; b: number; accent: number; accentAt: number; rough: number }> = {
  andesite: { a: 0x8d8a86, b: 0x66635f, accent: 0xa9a36a, accentAt: 0.42, rough: 0.3 },
  mossy: { a: 0x75726a, b: 0x514f48, accent: 0x4d6b2a, accentAt: 0.05, rough: 0.26 },
  lava: { a: 0x2b2c2f, b: 0x141517, accent: 0x342b27, accentAt: 0.55, rough: 0.42 },
  river: { a: 0xaaa397, b: 0x7b756b, accent: 0xcfc7b4, accentAt: 0.3, rough: 0.12 },
};

const rockCache = new Map<string, THREE.BufferGeometry>();

export const getRockGeometry = (kind: RockKind, variant: number, detail: number): THREE.BufferGeometry => {
  const key = `${kind}:${variant}:${detail}`;
  const hit = rockCache.get(key);
  if (hit) return hit;
  const p = ROCK_PALETTE[kind];
  const a = rgb(p.a);
  const b = rgb(p.b);
  const accent = rgb(p.accent);
  const seed = variant * 7.3 + p.a % 11;
  const m = new Mesher();
  m.blob(
    vec(0, 0.45, 0),
    vec(1, 0.72, variant === 0 ? 0.88 : 1.12),
    detail,
    (d, v) => {
      const c = a.clone().lerp(b, THREE.MathUtils.clamp(noise3(v.x * 4 + seed, v.y * 4, v.z * 4) + 0.5, 0, 1));
      if (d.y + noise3(v.x * 3, v.y * 3 + seed, v.z * 3) * 0.6 > p.accentAt) c.lerp(accent, 0.72);
      if (v.y < 0.14) c.multiplyScalar(0.68);
      return c;
    },
    { noise: p.rough, freq: kind === 'lava' ? 2.6 : 1.5, seed, floor: 0, grain: detail > 2 ? p.rough * 0.4 : 0 },
  );
  const geo = m.build();
  geo.userData.sharedAsset = true;
  rockCache.set(key, geo);
  return geo;
};

export const createRockMesh = (kind: RockKind, variant: number, detail = 5): THREE.Mesh => {
  const mesh = new THREE.Mesh(getRockGeometry(kind, variant, detail), getNatureMaterials().rock);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};
