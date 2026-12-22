import * as THREE from 'three';
import { Mesher, createRandom, getNatureMaterials, noise3, rgb, vec, type ColorFn, type Vec3 } from './natureGeometry';

export interface AnimalRig {
  root: THREE.Group;
  update: (elapsed: number) => void;
}

export interface WingedRig {
  root: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  head?: THREE.Group;
}

export interface QuadrupedRig {
  root: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Group[];
}

const geoCache = new Map<string, THREE.BufferGeometry>();

const part = (key: string, build: (m: Mesher) => void, material?: THREE.Material): THREE.Mesh => {
  let geo = geoCache.get(key);
  if (!geo) {
    const m = new Mesher();
    build(m);
    geo = m.build();
    geoCache.set(key, geo);
  }
  const mesh = new THREE.Mesh(geo, material ?? getNatureMaterials().hide);
  mesh.castShadow = true;
  return mesh;
};

const pivot = (x: number, y: number, z: number, ...children: THREE.Object3D[]) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(...children);
  return g;
};

const chain = (
  m: Mesher,
  nodes: Array<[number, number, number, number, number?]>,
  color: THREE.Color | ColorFn,
  sides = 14,
  bump = 0,
) => {
  m.loft(
    nodes.map(([x, y, z]) => vec(x, y, z)),
    nodes.map(([, , , rx, ry]) => [rx, ry ?? rx] as [number, number]),
    sides,
    color,
    { capStart: true, capEnd: true, bump },
  );
};

const oval = (m: Mesher, at: Vec3, radii: Vec3, color: THREE.Color, detail = 2, rotation?: Vec3) => {
  m.blob(vec(...at), vec(...radii), detail, color, {
    rotation: rotation ? new THREE.Euler(...rotation) : undefined,
  });
};

const tufts = (
  m: Mesher,
  center: Vec3,
  radii: Vec3,
  count: number,
  length: number,
  color: (dir: THREE.Vector3, p: THREE.Vector3) => THREE.Color,
  flow: Vec3,
  seed: number,
) => {
  const rnd = createRandom(seed);
  const stream = vec(...flow);
  for (let i = 0; i < count; i++) {
    const y = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    const d = vec(Math.cos(a) * r, y, Math.sin(a) * r);
    const p = vec(center[0] + d.x * radii[0] * 0.95, center[1] + d.y * radii[1] * 0.95, center[2] + d.z * radii[2] * 0.95);
    const dir = stream.clone().addScaledVector(d, 0.75).add(vec(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.5)).normalize();
    const side = dir.clone().cross(d).normalize();
    const c = color(d, p).clone().multiplyScalar(0.92 + rnd() * 0.16);
    m.leaf(p, dir, side, length * (0.6 + rnd() * 0.8), length * 0.34, c, 0, d);
  }
};

const addEyes = (parent: THREE.Object3D, key: string, x: number, y: number, z: number, r: number, iris = 0x140c06) => {
  const eyes = part(
    `eyes:${key}`,
    (m) => {
      for (const s of [-1, 1]) {
        oval(m, [s * x, y, z], [r, r, r], rgb(iris), 2);
        oval(m, [s * (x + r * 0.62), y + r * 0.05, z + r * 0.28], [r * 0.55, r * 0.55, r * 0.55], rgb(0x050506), 1);
        oval(m, [s * (x + r * 0.95), y + r * 0.4, z + r * 0.55], [r * 0.2, r * 0.2, r * 0.2], rgb(0xffffff), 0);
      }
    },
    getNatureMaterials().eye,
  );
  eyes.castShadow = false;
  parent.add(eyes);
};

const legPair = (
  key: string,
  build: (m: Mesher) => void,
  spots: Vec3[],
  root: THREE.Object3D,
): THREE.Group[] =>
  spots.map(([x, y, z]) => {
    const leg = pivot(x, y, z, part(key, build));
    root.add(leg);
    return leg;
  });

export const createLlama = (variant: number): AnimalRig => {
  const palettes: Array<[number, number, number]> = [
    [0xe8dcc2, 0xf6efde, 0x6e5034],
    [0x9a6a42, 0xead9bc, 0x3d2a1c],
    [0x4a3628, 0xcdb594, 0x1f1712],
  ];
  const v = variant % palettes.length;
  const [main, light, dark] = palettes[v].map((h) => rgb(h));
  const coat = (_t: number, _a: number, p: THREE.Vector3) =>
    main.clone().lerp(light, THREE.MathUtils.clamp(noise3(p.x * 6, p.y * 6 + v, p.z * 4) * 0.9, 0, 1));
  const root = new THREE.Group();
  const body = part(`llama${v}:body`, (m) => {
    chain(
      m,
      [
        [0, 1.0, -0.62, 0.1],
        [0, 1.03, -0.52, 0.27, 0.3],
        [0, 1.02, -0.22, 0.31, 0.35],
        [0, 1.0, 0.1, 0.29, 0.33],
        [0, 1.02, 0.38, 0.29, 0.34],
        [0, 1.06, 0.55, 0.17, 0.24],
      ],
      coat,
      20,
      0.08,
    );
    tufts(m, [0, 1.03, -0.06], [0.31, 0.35, 0.6], 650, 0.13, (_d, p) => coat(0, 0, p), [0, -0.8, -0.5], 11 + v);
  });
  const legs = legPair(
    `llama${v}:leg`,
    (m) => {
      chain(
        m,
        [
          [0, 0.08, 0, 0.11, 0.14],
          [0, -0.18, 0.01, 0.085, 0.1],
          [0, -0.42, -0.02, 0.048],
          [0, -0.5, -0.02, 0.055],
          [0, -0.78, 0.01, 0.038],
          [0, -0.89, 0.02, 0.048],
        ],
        coat,
        10,
      );
      for (const s of [-1, 1]) oval(m, [s * 0.03, -0.92, 0.055], [0.033, 0.045, 0.075], dark, 1);
      tufts(m, [0, -0.08, 0], [0.11, 0.22, 0.13], 90, 0.09, (_d, p) => coat(0, 0, p), [0, -1, 0], 31 + v);
    },
    [
      [-0.19, 0.96, 0.33],
      [0.19, 0.96, 0.33],
      [-0.19, 0.96, -0.42],
      [0.19, 0.96, -0.42],
    ],
    root,
  );
  const neck = part(`llama${v}:neck`, (m) => {
    chain(
      m,
      [
        [0, -0.08, -0.06, 0.2, 0.24],
        [0, 0.22, 0.08, 0.135, 0.15],
        [0, 0.52, 0.13, 0.11, 0.12],
        [0, 0.8, 0.15, 0.1],
      ],
      coat,
      14,
      0.1,
    );
    tufts(m, [0, 0.3, 0.07], [0.13, 0.46, 0.14], 260, 0.1, (_d, p) => coat(0, 0, p), [0, -1, -0.2], 51 + v);
    chain(
      m,
      [
        [0, 0.83, 0.08, 0.08, 0.09],
        [0, 0.88, 0.18, 0.125, 0.12],
        [0, 0.85, 0.3, 0.085, 0.085],
        [0, 0.82, 0.42, 0.055, 0.058],
        [0, 0.81, 0.47, 0.035],
      ],
      (t) => (t > 0.6 ? light.clone() : main.clone()),
      12,
    );
    oval(m, [0, 0.835, 0.472], [0.032, 0.016, 0.012], dark, 1);
    oval(m, [0, 0.79, 0.455], [0.03, 0.006, 0.014], dark, 1);
    for (const s of [-1, 1]) {
      chain(
        m,
        [
          [s * 0.07, 0.95, 0.14, 0.035, 0.022],
          [s * 0.115, 1.07, 0.13, 0.046, 0.022],
          [s * 0.105, 1.18, 0.15, 0.028, 0.014],
          [s * 0.072, 1.25, 0.17, 0.006],
        ],
        main,
        8,
      );
      oval(m, [s * 0.103, 1.09, 0.152], [0.018, 0.075, 0.006], rgb(0xb98d7c), 1, [0, 0, -s * 0.18]);
    }
    tufts(m, [0, 0.96, 0.14], [0.08, 0.06, 0.07], 40, 0.07, () => light, [0, 1, 0.2], 71 + v);
  });
  const head = pivot(0, 1.14, 0.46, neck);
  addEyes(head, 'llama', 0.098, 0.91, 0.235, 0.027);
  const tail = pivot(
    0,
    1.18,
    -0.56,
    part(`llama${v}:tail`, (m) => {
      chain(
        m,
        [
          [0, 0, 0, 0.09, 0.07],
          [0, 0.02, -0.14, 0.08, 0.07],
          [0, -0.12, -0.24, 0.035],
        ],
        coat,
        10,
      );
      tufts(m, [0, -0.02, -0.13], [0.09, 0.09, 0.14], 70, 0.09, (_d, p) => coat(0, 0, p), [0, -0.9, -0.4], 91 + v);
    }),
  );
  root.add(body, head, tail);
  const phase = variant * 2.3;
  return {
    root,
    update: (t) => {
      const graze = THREE.MathUtils.smoothstep(Math.sin(t * 0.23 + phase), 0.35, 0.85);
      head.rotation.x = graze * 1.75 + Math.sin(t * 1.3 + phase) * 0.035;
      head.rotation.y = Math.sin(t * 0.37 + phase) * 0.35 * (1 - graze);
      tail.rotation.x = Math.sin(t * 3.1 + phase) * 0.12;
      legs[0].rotation.x = Math.max(0, Math.sin(t * 0.41 + phase) - 0.9) * -1.4;
    },
  };
};

export const createTortoise = (variant = 0, pet = false): QuadrupedRig => {
  const root = new THREE.Group();
  const skin = rgb(0x5f6150);
  const skinDark = rgb(0x42443a);
  const skinColor = (_t: number, a: number, p: THREE.Vector3) =>
    skin.clone().lerp(skinDark, THREE.MathUtils.clamp(Math.sin(p.y * 90) * Math.sin(a * 11) + noise3(p.x * 14, p.y * 14, p.z * 14), 0, 1));
  const shell = part(`tortoise${variant}:shell`, (m) => {
    const centres: THREE.Vector3[] = [];
    for (let i = 0; i < 5; i++) {
      const a = -1.0 + i * 0.5;
      centres.push(vec(0, Math.cos(a), Math.sin(a)));
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const a = -0.9 + i * 0.6;
        centres.push(vec(s * 0.82, Math.cos(a) * 0.6, Math.sin(a) * 0.82).normalize());
      }
    }
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      centres.push(vec(Math.sin(a), 0.06, Math.cos(a)).normalize());
    }
    const base = rgb(variant % 2 === 0 ? 0x4c4f3d : 0x3f4038);
    const centre = rgb(variant % 2 === 0 ? 0x76755a : 0x66644f);
    const groove = rgb(0x24251c);
    const cols = 72;
    const rows = 30;
    const verts: THREE.Vector3[] = [];
    const colors: THREE.Color[] = [];
    const faces: number[] = [];
    for (let r = 0; r <= rows; r++) {
      const phi = (r / rows) * Math.PI * 0.56;
      for (let c = 0; c < cols; c++) {
        const th = (c / cols) * Math.PI * 2;
        const d = vec(Math.sin(phi) * Math.sin(th), Math.cos(phi), Math.sin(phi) * Math.cos(th));
        let d1 = 9;
        let d2 = 9;
        for (const s of centres) {
          const dist = d.distanceTo(s);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
          } else if (dist < d2) d2 = dist;
        }
        const edge = THREE.MathUtils.smoothstep(d2 - d1, 0, 0.1);
        const rings = Math.sin(d1 * 62) * 0.006 * edge;
        const k = 0.955 + edge * 0.045 + Math.max(0, 0.3 - d1) * 0.12 + rings;
        const flare = r === rows ? 1.06 : 1;
        verts.push(vec(d.x * 0.56 * k * flare, d.y * 0.47 * k, d.z * 0.74 * k * flare));
        const col = base.clone().lerp(centre, Math.max(0, 1 - d1 / 0.3));
        col.lerp(groove, 1 - edge);
        col.offsetHSL(0, 0, noise3(d.x * 9, d.y * 9 + variant, d.z * 9) * 0.035);
        colors.push(col);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * cols + c;
        const b = r * cols + ((c + 1) % cols);
        faces.push(a, a + cols, b, b, a + cols, b + cols);
      }
    }
    for (const v of verts) v.y += 0.42;
    m.add(verts, faces, colors);
    m.blob(vec(0, 0.34, 0), vec(0.5, 0.11, 0.66), 3, rgb(0x8b7f5c), { noise: 0.04 });
  });
  const legs = legPair(
    'tortoise:leg',
    (m) => {
      chain(
        m,
        [
          [0, 0.06, 0, 0.115],
          [0, -0.1, 0.02, 0.1],
          [0, -0.24, 0.03, 0.085],
          [0, -0.33, 0.04, 0.1],
        ],
        skinColor,
        14,
        0.08,
      );
      for (let i = -1.5; i <= 1.5; i++) {
        chain(
          m,
          [
            [i * 0.045, -0.31, 0.12 - Math.abs(i) * 0.012, 0.022],
            [i * 0.05, -0.335, 0.175 - Math.abs(i) * 0.015, 0.004],
          ],
          rgb(0x2b2618),
          6,
        );
      }
    },
    [
      [-0.37, 0.35, 0.4],
      [0.37, 0.35, 0.4],
      [-0.36, 0.35, -0.42],
      [0.36, 0.35, -0.42],
    ],
    root,
  );
  const neck = part('tortoise:neck', (m) => {
    chain(
      m,
      [
        [0, -0.04, -0.18, 0.13],
        [0, 0.02, 0.08, 0.1],
        [0, 0.12, 0.24, 0.078],
        [0, 0.23, 0.33, 0.072],
      ],
      skinColor,
      16,
      0.1,
    );
    chain(
      m,
      [
        [0, 0.24, 0.28, 0.068, 0.062],
        [0, 0.265, 0.37, 0.092, 0.078],
        [0, 0.255, 0.47, 0.07, 0.056],
        [0, 0.24, 0.52, 0.035, 0.03],
      ],
      skinColor,
      14,
    );
    oval(m, [0, 0.225, 0.5], [0.048, 0.006, 0.03], rgb(0x23221a), 1);
    for (const s of [-1, 1]) oval(m, [s * 0.016, 0.258, 0.522], [0.007, 0.006, 0.005], rgb(0x14130e), 0);
  });
  const head = pivot(0, 0.46, 0.64, neck);
  addEyes(head, 'tortoise', 0.074, 0.29, 0.43, 0.019);
  const tail = pivot(
    0,
    0.38,
    -0.7,
    part('tortoise:tail', (m) => {
      chain(
        m,
        [
          [0, 0, 0, 0.06],
          [0, -0.06, -0.12, 0.012],
        ],
        skinColor,
        8,
      );
    }),
  );
  root.add(shell, head, tail);
  if (pet) root.scale.setScalar(0.82);
  return { root, head, tail, legs };
};

export const createMarineIguana = (variant: number): AnimalRig => {
  const v = variant % 3;
  const root = new THREE.Group();
  const dark = rgb(0x26272a);
  const patch = rgb([0x7a3b2e, 0x4c5a4a, 0x55565a][v]);
  const skin = (_t: number, a: number, p: THREE.Vector3) =>
    dark.clone().lerp(patch, THREE.MathUtils.clamp(noise3(p.x * 16, p.y * 16, p.z * 9 + v) * 1.2 + noise3(a * 9, p.z * 40, 0) * 0.35, 0, 1));
  const spine = (m: Mesher, z0: number, z1: number, n: number, y: (z: number) => number, h: (t: number) => number) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const z = z0 + (z1 - z0) * t;
      const s = h(t);
      m.tri(vec(0, y(z), z - 0.012), vec(0, y(z) + s, z - s * 0.35), vec(0, y(z), z + 0.012), rgb(0x8f8b74));
    }
  };
  const body = part(`iguana${v}:body`, (m) => {
    chain(
      m,
      [
        [0, 0.11, -0.24, 0.05],
        [0, 0.12, -0.1, 0.095, 0.082],
        [0, 0.13, 0.08, 0.1, 0.086],
        [0, 0.14, 0.24, 0.07, 0.065],
      ],
      skin,
      16,
      0.12,
    );
    spine(m, -0.22, 0.24, 22, (z) => 0.19 - Math.abs(z - 0.04) * 0.08, () => 0.045);
  });
  const tail = pivot(
    0,
    0.11,
    -0.22,
    part(`iguana${v}:tail`, (m) => {
      chain(
        m,
        [
          [0, 0, 0.02, 0.055, 0.052],
          [0.03, -0.035, -0.2, 0.033],
          [0.09, -0.075, -0.4, 0.021],
          [0.19, -0.092, -0.56, 0.012],
          [0.31, -0.095, -0.64, 0.003],
        ],
        skin,
        10,
        0.08,
      );
      spine(m, -0.02, -0.26, 14, (z) => 0.05 + z * 0.33, (t) => 0.036 * (1 - t * 0.7));
    }),
  );
  const head = pivot(
    0,
    0.15,
    0.22,
    part(`iguana${v}:head`, (m) => {
      chain(
        m,
        [
          [0, 0, -0.02, 0.066, 0.06],
          [0, 0.035, 0.07, 0.062, 0.055],
          [0, 0.04, 0.13, 0.05, 0.044],
          [0, 0.03, 0.18, 0.03, 0.024],
        ],
        skin,
        14,
        0.14,
      );
      const rnd = createRandom(5 + v);
      for (let i = 0; i < 40; i++) {
        oval(m, [(rnd() - 0.5) * 0.075, 0.075 + rnd() * 0.018, rnd() * 0.13], [0.011, 0.014, 0.011], rgb(0x6c6e66), 0);
      }
      oval(m, [0, 0.018, 0.155], [0.036, 0.004, 0.04], rgb(0x101012), 1);
    }),
  );
  addEyes(head, 'iguana', 0.053, 0.055, 0.085, 0.012, 0x6b4a1c);
  const legs = legPair(
    `iguana${v}:leg`,
    (m) => {
      chain(
        m,
        [
          [0, 0, 0, 0.038],
          [0.075, -0.015, -0.015, 0.027],
          [0.1, -0.095, 0.02, 0.018],
        ],
        skin,
        8,
      );
      for (let i = -2; i <= 2; i++) {
        chain(
          m,
          [
            [0.1, -0.098, 0.02, 0.009],
            [0.115 + (2 - Math.abs(i)) * 0.012, -0.106, 0.035 + i * 0.022, 0.002],
          ],
          dark,
          5,
        );
      }
    },
    [
      [-0.07, 0.11, 0.15],
      [0.07, 0.11, 0.15],
      [-0.07, 0.11, -0.13],
      [0.07, 0.11, -0.13],
    ],
    root,
  );
  legs[0].scale.x = -1;
  legs[2].scale.x = -1;
  root.add(body, head, tail);
  root.scale.setScalar(1.15);
  const phase = variant * 1.9;
  return {
    root,
    update: (t) => {
      head.rotation.x = -0.1 - Math.max(0, Math.sin(t * 0.9 + phase)) * Math.abs(Math.sin(t * 9)) * 0.16;
      head.rotation.y = Math.sin(t * 0.31 + phase) * 0.4;
      tail.rotation.y = Math.sin(t * 0.7 + phase) * 0.14;
    },
  };
};

interface WingStyle {
  span: number;
  chord: (u: number) => [number, number];
  color: (u: number, c: number) => THREE.Color;
  fingers: number;
  fingerLength: number;
  fingerColor: number;
}

const buildWing = (m: Mesher, side: number, st: WingStyle) => {
  const us = 22;
  const cs = 8;
  const verts: THREE.Vector3[] = [];
  const colors: THREE.Color[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= us; i++) {
    const u = i / us;
    const [lead, trail] = st.chord(u);
    for (let j = 0; j <= cs; j++) {
      const c = j / cs;
      const serration = j === cs && i % 2 === 1 ? -(lead - trail) * 0.14 : 0;
      verts.push(
        vec(
          side * u * st.span,
          Math.sin(c * Math.PI) * st.span * 0.028 + Math.sin(u * Math.PI) * st.span * 0.025 + (j > 3 && i % 2 === 1 ? -0.004 : 0),
          lead + (trail - lead) * c + serration,
        ),
      );
      colors.push(st.color(u, c));
    }
  }
  for (let i = 0; i < us; i++) {
    for (let j = 0; j < cs; j++) {
      const a = i * (cs + 1) + j;
      const b = a + cs + 1;
      faces.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  m.add(verts, faces, colors);
  const [lead, trail] = st.chord(1);
  for (let i = 0; i < st.fingers; i++) {
    const k = st.fingers === 1 ? 0.5 : i / (st.fingers - 1);
    const z = lead + (trail - lead) * k;
    const len = st.fingerLength * (1 - Math.abs(k - 0.3) * 0.7);
    const dir = vec(side, 0.12 - k * 0.08, 0.22 - k * 0.6).normalize();
    m.leaf(vec(side * st.span * 0.96, 0.004 * i, z), dir, vec(0, 0, 1), len, (lead - trail) / st.fingers * 1.1, rgb(st.fingerColor), 0, vec(0, 1, 0));
  }
  chain(
    m,
    [
      [0, 0, st.chord(0)[0] - 0.02, st.span * 0.035, st.span * 0.028],
      [side * st.span * 0.45, st.span * 0.03, st.chord(0.45)[0] - 0.015, st.span * 0.022, st.span * 0.017],
      [side * st.span * 0.9, st.span * 0.015, st.chord(0.9)[0] - 0.01, st.span * 0.008],
    ],
    st.color(0, 0),
    8,
  );
};

const wingPair = (key: string, st: WingStyle, x: number, y: number, z: number): [THREE.Mesh, THREE.Mesh] => {
  const make = (side: number) => {
    const wing = part(`${key}:wing${side}`, (m) => buildWing(m, side, st));
    wing.position.set(side * x, y, z);
    return wing;
  };
  return [make(-1), make(1)];
};

export const createCondor = (): WingedRig => {
  const root = new THREE.Group();
  const black = rgb(0x17181c);
  const white = rgb(0xe9eaec);
  const grey = rgb(0x34363c);
  const [wingL, wingR] = wingPair(
    'condor',
    {
      span: 1.08,
      chord: (u) => [0.24 - u * u * 0.13, -0.26 - Math.sin(u * Math.PI) * 0.045 + u * 0.07],
      color: (u, c) => (u > 0.08 && u < 0.62 && c > 0.34 && c < 0.78 ? white : c > 0.75 ? grey : black),
      fingers: 6,
      fingerLength: 0.34,
      fingerColor: 0x101115,
    },
    0.2,
    0.07,
    0.04,
  );
  const body = part('condor:body', (m) => {
    chain(
      m,
      [
        [0, -0.02, -0.46, 0.07, 0.045],
        [0, 0, -0.25, 0.18, 0.14],
        [0, 0.02, 0.08, 0.23, 0.2],
        [0, 0.05, 0.3, 0.16, 0.15],
        [0, 0.07, 0.4, 0.09],
      ],
      black,
      18,
    );
    for (let i = -4; i <= 4; i++) {
      m.leaf(vec(i * 0.025, -0.01, -0.42), vec(i * 0.11, -0.04, -1).normalize(), vec(1, 0, 0), 0.4 - Math.abs(i) * 0.012, 0.085, i % 2 === 0 ? black : grey, 0, vec(0, 1, 0));
    }
    tufts(m, [0, 0.07, 0.36], [0.13, 0.125, 0.085], 320, 0.09, () => white, [0, -0.1, -0.9], 3);
    for (const s of [-1, 1]) {
      chain(
        m,
        [
          [s * 0.07, -0.14, -0.14, 0.035],
          [s * 0.07, -0.2, -0.36, 0.018],
        ],
        rgb(0x6d6a66),
        6,
      );
    }
  });
  const head = pivot(
    0,
    0.08,
    0.39,
    part('condor:head', (m) => {
      const bare = rgb(0x8e3a34);
      chain(
        m,
        [
          [0, -0.01, -0.03, 0.068],
          [0, 0.035, 0.06, 0.05],
          [0, 0.07, 0.12, 0.066, 0.07],
          [0, 0.06, 0.19, 0.04, 0.042],
        ],
        (t, a) => bare.clone().offsetHSL(0, 0, Math.sin(t * 40 + a * 3) * 0.025),
        12,
        0.06,
      );
      chain(
        m,
        [
          [0, 0.06, 0.18, 0.027, 0.033],
          [0, 0.052, 0.245, 0.019, 0.022],
          [0, 0.028, 0.278, 0.011],
          [0, 0.004, 0.268, 0.002],
        ],
        (t) => rgb(t > 0.35 ? 0xe8dfc4 : 0x4a3a30),
        8,
      );
      chain(
        m,
        [
          [0, 0.11, 0.08, 0.009, 0.014],
          [0, 0.155, 0.135, 0.01, 0.026],
          [0, 0.125, 0.2, 0.008, 0.012],
        ],
        rgb(0x6e2826),
        8,
      );
      oval(m, [0, 0.0, 0.09], [0.022, 0.045, 0.05], bare, 1);
    }),
  );
  addEyes(head, 'condor', 0.058, 0.082, 0.135, 0.012, 0x7a3b12);
  root.add(wingL, wingR, body, head);
  return { root, wingL, wingR, head };
};

export const createSeagull = (): WingedRig => {
  const root = new THREE.Group();
  const white = rgb(0xf1f3f5);
  const grey = rgb(0x9aa7b4);
  const [wingL, wingR] = wingPair(
    'gull',
    {
      span: 0.62,
      chord: (u) => [0.09 + Math.sin(u * Math.PI * 0.8) * 0.05 - u * u * 0.14, -0.09 - u * 0.05],
      color: (u, c) => (u > 0.82 ? rgb(0x1c1e22) : c > 0.85 ? white : grey),
      fingers: 3,
      fingerLength: 0.1,
      fingerColor: 0x1c1e22,
    },
    0.06,
    0.02,
    0.02,
  );
  const body = part('gull:body', (m) => {
    chain(
      m,
      [
        [0, 0, -0.26, 0.02, 0.012],
        [0, 0, -0.13, 0.075, 0.065],
        [0, 0, 0.06, 0.09, 0.085],
        [0, 0.02, 0.18, 0.05],
        [0, 0.045, 0.24, 0.055],
        [0, 0.04, 0.3, 0.032],
      ],
      white,
      12,
    );
    for (let i = -3; i <= 3; i++) {
      m.leaf(vec(i * 0.012, 0, -0.23), vec(i * 0.12, 0, -1).normalize(), vec(1, 0, 0), 0.17, 0.04, white, 0, vec(0, 1, 0));
    }
    chain(
      m,
      [
        [0, 0.035, 0.29, 0.017],
        [0, 0.03, 0.36, 0.01],
        [0, 0.018, 0.385, 0.004],
      ],
      rgb(0xe8b21f),
      8,
    );
    for (const s of [-1, 1]) oval(m, [s * 0.045, 0.06, 0.26], [0.01, 0.01, 0.01], rgb(0x101010), 0);
  });
  root.add(wingL, wingR, body);
  return { root, wingL, wingR };
};

export const createFrigatebird = (): WingedRig => {
  const root = new THREE.Group();
  const black = rgb(0x15161b);
  const sheen = rgb(0x2a2440);
  const [wingL, wingR] = wingPair(
    'frigate',
    {
      span: 1.0,
      chord: (u) => {
        const elbow = u < 0.42 ? u * 0.42 : 0.176 - (u - 0.42) * 0.55;
        return [0.08 + elbow, -0.08 + elbow * 0.75 - Math.sin(u * Math.PI) * 0.035];
      },
      color: (u, c) => (c < 0.3 ? sheen : u > 0.6 ? black : c > 0.7 ? rgb(0x26242a) : black),
      fingers: 2,
      fingerLength: 0.17,
      fingerColor: 0x121318,
    },
    0.06,
    0.02,
    0.02,
  );
  const body = part('frigate:body', (m) => {
    chain(
      m,
      [
        [0, 0, -0.27, 0.025, 0.015],
        [0, 0, -0.12, 0.07, 0.06],
        [0, 0, 0.08, 0.085, 0.08],
        [0, 0.02, 0.21, 0.04],
        [0, 0.035, 0.28, 0.045],
        [0, 0.035, 0.33, 0.024],
      ],
      black,
      12,
    );
    oval(m, [0, -0.035, 0.21], [0.05, 0.06, 0.08], rgb(0xc4221f), 2);
    chain(
      m,
      [
        [0, 0.035, 0.32, 0.014],
        [0, 0.025, 0.45, 0.009],
        [0, 0.0, 0.47, 0.004],
      ],
      rgb(0x8d949b),
      7,
    );
    for (const s of [-1, 1]) {
      m.leaf(vec(s * 0.025, 0, -0.24), vec(s * 0.2, 0, -1).normalize(), vec(1, 0, 0), 0.48, 0.055, black, 0, vec(0, 1, 0));
    }
  });
  root.add(wingL, wingR, body);
  return { root, wingL, wingR };
};

export const createBooby = (variant: number): AnimalRig => {
  const root = new THREE.Group();
  const white = rgb(0xf2f0ea);
  const brown = rgb(0x5d4a39);
  const blue = rgb(0x2fa3cf);
  const body = part('booby:body', (m) => {
    chain(
      m,
      [
        [0, 0.27, -0.3, 0.015, 0.01],
        [0, 0.31, -0.17, 0.075, 0.065],
        [0, 0.36, -0.01, 0.12, 0.125],
        [0, 0.43, 0.1, 0.1, 0.11],
        [0, 0.5, 0.15, 0.06],
      ],
      (_t, a, p) => (Math.sin(a) > 0.25 && p.z < 0.08 ? brown.clone().lerp(white, Math.max(0, noise3(p.x * 40, p.y * 40, p.z * 30))) : white),
      18,
    );
    for (let i = -3; i <= 3; i++) {
      m.leaf(vec(i * 0.012, 0.29, -0.24), vec(i * 0.09, -0.18, -1).normalize(), vec(1, 0, 0), 0.2, 0.04, brown, 0, vec(0, 1, 0));
    }
    for (const s of [-1, 1]) {
      chain(
        m,
        [
          [s * 0.11, 0.41, 0.07, 0.022, 0.07],
          [s * 0.135, 0.37, -0.08, 0.018, 0.075],
          [s * 0.09, 0.31, -0.24, 0.01, 0.03],
          [s * 0.03, 0.27, -0.4, 0.004],
        ],
        brown,
        10,
      );
      chain(
        m,
        [
          [s * 0.055, 0.28, 0.0, 0.028],
          [s * 0.062, 0.14, 0.015, 0.016],
          [s * 0.064, 0.022, 0.03, 0.018],
        ],
        blue,
        8,
      );
      const heel = vec(s * 0.064, 0.016, 0.02);
      const toes = [-0.052, 0, 0.052].map((dx) => vec(s * 0.064 + dx, 0.008, 0.13 - Math.abs(dx) * 0.4));
      m.tri(heel, toes[0], toes[1], blue);
      m.tri(heel, toes[1], toes[2], blue);
      for (const toe of toes) m.loft([heel, toe], [0.013, 0.005], 5, rgb(0x2483ab));
    }
  });
  const head = pivot(
    0,
    0.48,
    0.14,
    part('booby:head', (m) => {
      chain(
        m,
        [
          [0, -0.02, -0.02, 0.062],
          [0, 0.075, 0.015, 0.042],
          [0, 0.13, 0.04, 0.052, 0.054],
          [0, 0.13, 0.09, 0.032],
        ],
        (_t, a, p) => (noise3(p.x * 70, p.y * 70, a * 6) > 0.15 ? brown : white),
        12,
      );
      chain(
        m,
        [
          [0, 0.128, 0.08, 0.026, 0.03],
          [0, 0.112, 0.16, 0.015, 0.018],
          [0, 0.095, 0.215, 0.003],
        ],
        rgb(0x687784),
        8,
      );
    }),
  );
  addEyes(head, 'booby', 0.043, 0.142, 0.068, 0.012, 0xe2c23a);
  root.add(body, head);
  const phase = variant * 2.1;
  return {
    root,
    update: (t) => {
      head.rotation.y = Math.sin(t * 0.6 + phase) * 0.7;
      head.rotation.x = Math.max(0, Math.sin(t * 0.27 + phase) - 0.8) * -2.5;
      body.rotation.z = Math.sin(t * 1.8 + phase) * 0.02;
    },
  };
};

export const createPigeon = (): WingedRig => {
  const root = new THREE.Group();
  const bodyGrey = rgb(0x8a93a3);
  const wingGrey = rgb(0x747e90);
  const bar = rgb(0x23262e);
  const [wingL, wingR] = wingPair(
    'pigeon',
    {
      span: 0.24,
      chord: (u) => [0.06 - u * u * 0.08, -0.07 - u * 0.04],
      color: (u, c) => (u > 0.8 || (u < 0.7 && ((c > 0.5 && c < 0.64) || (c > 0.82 && c < 0.96))) ? bar : wingGrey),
      fingers: 3,
      fingerLength: 0.05,
      fingerColor: 0x2b2f38,
    },
    0.052,
    0.165,
    0,
  );
  const body = part('pigeon:body', (m) => {
    chain(
      m,
      [
        [0, 0.12, -0.14, 0.02, 0.012],
        [0, 0.12, -0.08, 0.05, 0.044],
        [0, 0.13, 0.02, 0.07, 0.072],
        [0, 0.16, 0.08, 0.052, 0.058],
        [0, 0.2, 0.1, 0.033],
        [0, 0.235, 0.115, 0.03],
      ],
      (t, a) => (t > 0.58 ? rgb(Math.sin(a * 3 + t * 30) > 0 ? 0x2f7d6c : 0x6a4f8c) : bodyGrey),
      14,
    );
    oval(m, [0, 0.245, 0.125], [0.037, 0.036, 0.042], rgb(0x5d6678), 2);
    for (let i = -3; i <= 3; i++) {
      m.leaf(vec(i * 0.008, 0.123, -0.11), vec(i * 0.09, -0.06, -1).normalize(), vec(1, 0, 0), 0.11, 0.028, i % 2 === 0 ? bar : wingGrey, 0, vec(0, 1, 0));
    }
    chain(
      m,
      [
        [0, 0.24, 0.16, 0.01],
        [0, 0.232, 0.19, 0.003],
      ],
      rgb(0x3a332c),
      6,
    );
    oval(m, [0, 0.248, 0.164], [0.011, 0.007, 0.009], rgb(0xe8e6e0), 1);
    for (const s of [-1, 1]) {
      oval(m, [s * 0.032, 0.252, 0.138], [0.009, 0.009, 0.009], rgb(0xe0701c), 1);
      oval(m, [s * 0.038, 0.252, 0.142], [0.005, 0.005, 0.005], rgb(0x08080a), 0);
      m.loft([vec(s * 0.028, 0.09, 0), vec(s * 0.03, 0.012, 0.012)], [0.009, 0.007], 6, rgb(0xc4444a));
      for (const dx of [-0.022, 0, 0.022]) {
        m.loft([vec(s * 0.03, 0.012, 0.012), vec(s * 0.03 + dx, 0.004, 0.05)], [0.006, 0.003], 4, rgb(0xc4444a));
      }
    }
  });
  root.add(body, wingL, wingR);
  return { root, wingL, wingR };
};

const bandana = (m: Mesher, center: Vec3, radius: number, thickness: number, tilt: number) => {
  const colors = [0xfacc15, 0x1d4ed8, 0xdc2626];
  for (let band = 0; band < 3; band++) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const local = vec(Math.cos(a) * radius, -band * thickness * 1.5, Math.sin(a) * radius).applyEuler(new THREE.Euler(tilt, 0, 0));
      pts.push(local.add(vec(...center)));
    }
    m.loft(pts, pts.map(() => thickness * (band === 0 ? 1.3 : 0.9)), 6, rgb(colors[band]));
  }
};

export const createDog = (): QuadrupedRig => {
  const root = new THREE.Group();
  const tan = rgb(0xb8773a);
  const dark = rgb(0x6c3f1d);
  const cream = rgb(0xf0e2c2);
  const coat = (p: THREE.Vector3) => {
    if (p.y < 0.4 && p.z > 0.02) return cream;
    if (p.y > 0.5 && p.z < 0.12) return tan.clone().lerp(dark, THREE.MathUtils.clamp(noise3(p.x * 5, p.y * 5, p.z * 5) + 0.45, 0, 1));
    return tan;
  };
  const coatLoft: ColorFn = (_t, _a, p) => coat(p);
  const body = part('dog:body', (m) => {
    chain(
      m,
      [
        [0, 0.48, -0.34, 0.06],
        [0, 0.47, -0.25, 0.13, 0.14],
        [0, 0.48, -0.08, 0.115, 0.125],
        [0, 0.45, 0.12, 0.165, 0.19],
        [0, 0.47, 0.25, 0.135, 0.16],
        [0, 0.5, 0.31, 0.07],
      ],
      coatLoft,
      20,
      0.04,
    );
    tufts(m, [0, 0.47, 0], [0.155, 0.17, 0.33], 500, 0.034, (_d, p) => coat(p), [0, -0.3, -1], 7);
    bandana(m, [0, 0.6, 0.3], 0.108, 0.014, 0.75);
    m.tri(vec(-0.09, 0.52, 0.38), vec(0.09, 0.52, 0.38), vec(0, 0.36, 0.43), rgb(0x1d4ed8));
    m.tri(vec(-0.045, 0.44, 0.415), vec(0.045, 0.44, 0.415), vec(0, 0.35, 0.44), rgb(0xdc2626));
  });
  const legBuild = (rear: boolean) => (m: Mesher) => {
    chain(
      m,
      rear
        ? [
            [0, 0.04, 0, 0.07, 0.1],
            [0, -0.11, 0.035, 0.048, 0.065],
            [0, -0.24, -0.055, 0.028, 0.034],
            [0, -0.36, -0.03, 0.026],
            [0, -0.41, -0.005, 0.03],
          ]
        : [
            [0, 0.04, -0.01, 0.062, 0.08],
            [0, -0.14, 0.0, 0.038, 0.044],
            [0, -0.3, 0.005, 0.029],
            [0, -0.41, 0.015, 0.032],
          ],
      (_t, _a, p) => (p.y < -0.22 ? cream : tan),
      10,
    );
    for (let i = -1.5; i <= 1.5; i++) {
      oval(m, [i * 0.02, -0.425, 0.052 - Math.abs(i) * 0.008], [0.014, 0.019, 0.028], cream, 1);
      oval(m, [i * 0.021, -0.432, 0.08 - Math.abs(i) * 0.009], [0.005, 0.005, 0.007], rgb(0x1c1410), 0);
    }
    oval(m, [0, -0.428, 0.02], [0.044, 0.02, 0.046], cream, 1);
  };
  const legs = [
    ...legPair('dog:front', legBuild(false), [[-0.11, 0.44, 0.22], [0.11, 0.44, 0.22]], root),
    ...legPair('dog:rear', legBuild(true), [[-0.11, 0.44, -0.23], [0.11, 0.44, -0.23]], root),
  ];
  const head = pivot(
    0,
    0.56,
    0.26,
    part('dog:head', (m) => {
      chain(
        m,
        [
          [0, -0.04, -0.03, 0.1, 0.11],
          [0, 0.09, 0.06, 0.075, 0.085],
          [0, 0.17, 0.1, 0.075],
        ],
        tan,
        14,
      );
      oval(m, [0, 0.19, 0.12], [0.115, 0.108, 0.118], tan, 3);
      chain(
        m,
        [
          [0, 0.17, 0.17, 0.072, 0.062],
          [0, 0.15, 0.27, 0.052, 0.044],
          [0, 0.148, 0.335, 0.038, 0.032],
        ],
        cream,
        14,
      );
      chain(
        m,
        [
          [0, 0.12, 0.15, 0.052, 0.03],
          [0, 0.095, 0.25, 0.038, 0.018],
          [0, 0.092, 0.3, 0.018, 0.01],
        ],
        cream,
        10,
      );
      oval(m, [0, 0.165, 0.346], [0.028, 0.022, 0.018], rgb(0x17110e), 2);
      chain(
        m,
        [
          [0, 0.11, 0.24, 0.024, 0.008],
          [0, 0.082, 0.3, 0.027, 0.007],
          [0, 0.042, 0.305, 0.017, 0.006],
        ],
        rgb(0xe8737f),
        8,
      );
      oval(m, [0, 0.235, 0.18], [0.028, 0.05, 0.06], cream, 1, [0.5, 0, 0]);
      for (const s of [-1, 1]) {
        chain(
          m,
          [
            [s * 0.075, 0.27, 0.085, 0.018, 0.045],
            [s * 0.13, 0.27, 0.09, 0.014, 0.055],
            [s * 0.155, 0.19, 0.11, 0.012, 0.045],
            [s * 0.15, 0.13, 0.13, 0.008, 0.014],
          ],
          dark,
          10,
        );
      }
    }),
  );
  addEyes(head, 'dog', 0.052, 0.215, 0.212, 0.019, 0x3b2008);
  const tail = pivot(
    0,
    0.54,
    -0.3,
    part('dog:tail', (m) => {
      chain(
        m,
        [
          [0, 0, 0, 0.04],
          [0, 0.1, -0.11, 0.034],
          [0, 0.22, -0.14, 0.024],
          [0, 0.31, -0.09, 0.008],
        ],
        (t) => (t > 0.65 ? cream : tan),
        10,
      );
      tufts(m, [0, 0.16, -0.11], [0.035, 0.14, 0.045], 120, 0.055, (_d, p) => (p.y > 0.22 ? cream : tan), [0, 0.3, -0.8], 13);
    }),
  );
  root.add(body, head, tail);
  return { root, head, tail, legs };
};

export const createGuineaPig = (): { root: THREE.Group; head: THREE.Group } => {
  const root = new THREE.Group();
  const ginger = rgb(0xc4721c);
  const cream = rgb(0xf6edd8);
  const choco = rgb(0x4c2b16);
  const coat = (p: THREE.Vector3) => {
    if (p.z > 0.36 && Math.abs(p.x) < 0.075) return cream;
    if (p.z > 0.18) return p.y < 0.24 ? cream : ginger;
    if (p.z < -0.18 + p.x * 0.4) return choco;
    return noise3(p.x * 7, p.y * 7, p.z * 7) > 0.05 ? ginger : cream;
  };
  const body = part('cuy:body', (m) => {
    chain(
      m,
      [
        [0, 0.22, -0.43, 0.09],
        [0, 0.26, -0.32, 0.25, 0.22],
        [0, 0.27, -0.08, 0.29, 0.245],
        [0, 0.28, 0.14, 0.25, 0.22],
        [0, 0.31, 0.27, 0.19, 0.18],
      ],
      (_t, _a, p) => coat(p),
      24,
      0.05,
    );
    tufts(m, [0, 0.27, -0.08], [0.29, 0.245, 0.37], 1100, 0.05, (_d, p) => coat(p), [0, -0.35, -1], 17);
    bandana(m, [0, 0.31, 0.22], 0.212, 0.018, 1.32);
    const toe = rgb(0xe9a1a8);
    for (const [x, z] of [[-0.14, 0.2], [0.14, 0.2], [-0.19, -0.24], [0.19, -0.24]]) {
      oval(m, [x, 0.07, z], [0.05, 0.055, 0.065], cream, 1);
      for (let i = -1; i <= 1; i++) oval(m, [x + i * 0.028, 0.022, z + 0.065], [0.014, 0.02, 0.04], toe, 1);
    }
  });
  const head = pivot(
    0,
    0.3,
    0.22,
    part('cuy:head', (m) => {
      const shift = (p: THREE.Vector3) => coat(vec(p.x, p.y + 0.3, p.z + 0.22));
      chain(
        m,
        [
          [0, 0, -0.04, 0.19, 0.18],
          [0, 0.045, 0.1, 0.18, 0.165],
          [0, 0.035, 0.23, 0.125, 0.12],
          [0, 0.015, 0.32, 0.082, 0.078],
          [0, 0.01, 0.355, 0.04],
        ],
        (_t, _a, p) => shift(p),
        20,
        0.04,
      );
      tufts(m, [0, 0.035, 0.1], [0.175, 0.16, 0.19], 260, 0.032, (_d, p) => shift(p), [0, -0.2, -1], 19);
      const pink = rgb(0xd98b90);
      oval(m, [0, 0.03, 0.362], [0.034, 0.024, 0.016], pink, 2);
      for (const s of [-1, 1]) {
        oval(m, [s * 0.014, 0.038, 0.376], [0.007, 0.007, 0.005], choco, 0);
        oval(m, [s * 0.012, -0.043, 0.33], [0.01, 0.022, 0.007], rgb(0xfdfaf0), 1);
        oval(m, [s * 0.175, 0.15, 0.04], [0.035, 0.085, 0.075], s < 0 ? choco : ginger, 2, [0, 0, -s * 0.75]);
        oval(m, [s * 0.196, 0.142, 0.05], [0.018, 0.062, 0.052], pink, 2, [0, 0, -s * 0.75]);
        for (let i = 0; i < 6; i++) {
          m.loft(
            [vec(s * 0.05, 0.005 + i * 0.006, 0.34), vec(s * (0.21 + (i % 2) * 0.03), -0.04 + i * 0.022, 0.35 - (i % 3) * 0.03)],
            [0.0022, 0.0006],
            3,
            rgb(0xe8e2d4),
          );
        }
      }
    }),
  );
  addEyes(head, 'cuy', 0.128, 0.095, 0.17, 0.028);
  root.add(body, head);
  return { root, head };
};
