import * as THREE from 'three';

export interface MetroStation {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  colorHex: number;
  accentHex: number;
}

export const METRO_TUNNEL_DEPTH = -16.0;

/**
 * All 5 Metro de Quito Línea 1 stations positioned cleanly on sidewalks/plazas
 * parallel to nearby avenues (full pavilion + back-deck footprint >= 14m from roads
 * and >= 20m from all active venues).
 */
export const METRO_STATIONS: readonly MetroStation[] = [
  { id: 'quitumbe', name: 'Metro Quitumbe · Sur', x: 136, z: 370, yaw: Math.PI, colorHex: 0xf1f5f9, accentHex: 0xdc2626 },
  { id: 'el_recreo', name: 'Metro El Recreo · Sur', x: 210, z: 195, yaw: Math.PI, colorHex: 0xe2e8f0, accentHex: 0x1d4ed8 },
  { id: 'san_francisco', name: 'Metro San Francisco · Centro', x: -42, z: 54, yaw: Math.PI, colorHex: 0xfacc15, accentHex: 0xb45309 },
  { id: 'la_carolina', name: 'Metro La Carolina · Parque', x: -68, z: -130, yaw: Math.PI, colorHex: 0x14b8a6, accentHex: 0x0f766e },
  { id: 'el_labrador', name: 'Metro El Labrador · Norte', x: -114, z: -310, yaw: Math.PI, colorHex: 0xf8fafc, accentHex: 0x0284c7 },
];

/** Distance from station chamber center (z+59) going North past the escalator ramp (to z-3). */
export const METRO_NORTH_STRAIGHT = 62;
/** Distance from station chamber center (z+59) going South past the chamber portal (to z+95). */
export const METRO_SOUTH_STRAIGHT = 36;

/** Exact street-aligned yaw (radians) of station `idx` facing the adjacent avenue. */
export function getMetroStationYaw(idx: number): number {
  const safeIdx = Math.max(0, Math.min(METRO_STATIONS.length - 1, idx));
  return METRO_STATIONS[safeIdx].yaw;
}

export interface MetroRouteSample {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  totalLen: number;
}

/**
 * Tangent-aligned cubic Hermite spline between two North-South Metro stations (`p0` -> `p1`)
 * so both tunnels and trains strictly follow the station rails at entry and exit.
 */
export function sampleMetroHermite(
  p0: { x: number; y: number; z: number },
  p1: { x: number; y: number; z: number },
  u: number,
): { x: number; y: number; z: number; dx: number; dy: number; dz: number } {
  const clamped = Math.max(0, Math.min(1, u));
  const dirZ = p1.z < p0.z ? -1 : 1;
  const spanZ = Math.abs(p1.z - p0.z);
  const tanLen = Math.min(68, Math.max(12, spanZ * 1.25));
  const mZ = dirZ * tanLen;

  const u2 = clamped * clamped;
  const u3 = u2 * clamped;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + clamped;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;

  const dh00 = 6 * u2 - 6 * clamped;
  const dh10 = 3 * u2 - 4 * clamped + 1;
  const dh01 = -6 * u2 + 6 * clamped;
  const dh11 = 3 * u2 - 2 * clamped;

  return {
    x: h00 * p0.x + h01 * p1.x,
    y: p0.y + (p1.y - p0.y) * (3 * u2 - 2 * u3),
    z: h00 * p0.z + h10 * mZ + h01 * p1.z + h11 * mZ,
    dx: dh00 * p0.x + dh01 * p1.x,
    dy: (p1.y - p0.y) * (6 * clamped * (1 - clamped)),
    dz: dh00 * p0.z + dh10 * mZ + dh01 * p1.z + dh11 * mZ,
  };
}

/**
 * 3-piece C1-continuous route between station track centers `a` and `b`:
 * straight exit inside `a`, Hermite curve between portals, straight entry inside `b`.
 */
export function sampleMetroRoute(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  t: number,
  northStraight = METRO_NORTH_STRAIGHT,
  southStraight = METRO_SOUTH_STRAIGHT,
): MetroRouteSample {
  const dirZ = b.z < a.z ? -1 : 1;
  const spanZ = Math.abs(b.z - a.z);
  const rawOffA = dirZ === -1 ? northStraight : southStraight;
  const rawOffB = dirZ === -1 ? southStraight : northStraight;
  const maxStraight = Math.max(8, spanZ - 8);
  const scale = rawOffA + rawOffB > maxStraight ? maxStraight / Math.max(1, rawOffA + rawOffB) : 1;
  const offA = rawOffA * scale;
  const offB = rawOffB * scale;
  const p0 = { x: a.x, y: a.y, z: a.z + dirZ * offA };
  const p1 = { x: b.x, y: b.y, z: b.z - dirZ * offB };

  const l1 = offA;
  const l3 = offB;
  let l2 = 0;
  let prevX = p0.x;
  let prevY = p0.y;
  let prevZ = p0.z;
  for (let i = 1; i <= 8; i++) {
    const pt = sampleMetroHermite(p0, p1, i / 8);
    l2 += Math.hypot(pt.x - prevX, pt.y - prevY, pt.z - prevZ);
    prevX = pt.x;
    prevY = pt.y;
    prevZ = pt.z;
  }
  const totalLen = l1 + l2 + l3;
  const s = Math.max(0, Math.min(1, t)) * totalLen;

  if (s <= l1) {
    const frac = l1 > 0 ? s / l1 : 0;
    return {
      x: a.x,
      y: a.y,
      z: a.z + dirZ * offA * frac,
      yaw: dirZ < 0 ? Math.PI : 0,
      pitch: 0,
      totalLen,
    };
  }
  if (s >= l1 + l2) {
    const frac = l3 > 0 ? (s - l1 - l2) / l3 : 1;
    return {
      x: b.x,
      y: b.y,
      z: p1.z + dirZ * offB * frac,
      yaw: dirZ < 0 ? Math.PI : 0,
      pitch: 0,
      totalLen,
    };
  }
  const u = l2 > 0 ? (s - l1) / l2 : 0;
  const pt = sampleMetroHermite(p0, p1, u);
  const horiz = Math.hypot(pt.dx, pt.dz) || 1;
  return {
    x: pt.x,
    y: pt.y,
    z: pt.z,
    yaw: Math.atan2(pt.dx, pt.dz),
    pitch: -Math.atan2(pt.dy, horiz),
    totalLen,
  };
}

/** True when world (x, z) lies inside a Metro stairwell opening so terrain mesh cuts a clean hole under the pavilion. */
export function isInsideMetroCutout(x: number, z: number): boolean {
  for (let i = 0; i < METRO_STATIONS.length; i++) {
    const st = METRO_STATIONS[i];
    const dx = x - st.x;
    const dz = z - st.z;
    if (dx * dx + dz * dz > 900) continue;
    const yaw = st.yaw;
    const c = Math.cos(-yaw);
    const s = Math.sin(-yaw);
    const lx = dx * c + dz * s;
    const lz = -dx * s + dz * c;
    if (Math.abs(lx) < 5.0 && lz > -12.4 && lz < -0.2) return true;
  }
  return false;
}

/** True when world (x, z) lies inside any station's oriented surface pavilion + back-deck footprint. */
export function isInsideMetroFootprint(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < METRO_STATIONS.length; i++) {
    const st = METRO_STATIONS[i];
    const dx = x - st.x;
    const dz = z - st.z;
    const maxR = 36 + margin;
    if (dx * dx + dz * dz > maxR * maxR) continue;
    const yaw = st.yaw;
    const c = Math.cos(-yaw);
    const s = Math.sin(-yaw);
    const lx = dx * c + dz * s;
    const lz = -dx * s + dz * c;
    if (Math.abs(lx) <= 12 + margin && lz >= -30 - margin && lz <= 6 + margin) return true;
  }
  return false;
}

/** True when world (x, z) is within any station's full subterranean chamber, dark tunnel collars, or far-mesh safety margin. */
export function isNearMetroSubterranean(x: number, z: number): boolean {
  for (let i = 0; i < METRO_STATIONS.length; i++) {
    const st = METRO_STATIONS[i];
    const dx = x - st.x;
    const dz = z - st.z;
    if (dx * dx + dz * dz > 165 * 165) continue;
    const yaw = st.yaw;
    const c = Math.cos(-yaw);
    const s = Math.sin(-yaw);
    const lx = dx * c + dz * s;
    const lz = -dx * s + dz * c;
    if (Math.abs(lx) <= 52 && lz >= -150 && lz <= 38) return true;
  }
  return false;
}

/** True when world (x, z) is within `radius` meters of any Metro de Quito station surface portal. */
export function isNearMetroStation(x: number, z: number, radius: number): boolean {
  const r2 = radius * radius;
  for (let i = 0; i < METRO_STATIONS.length; i++) {
    const st = METRO_STATIONS[i];
    const dx = x - st.x;
    const dz = z - st.z;
    if (dx * dx + dz * dz < r2) return true;
  }
  return false;
}

export interface DynamicBoard {
  material: THREE.MeshBasicMaterial;
  update: (title: string, subtitle: string, accentCss: string) => void;
}

/** Official red zigzag "M" emblem on crisp white monolith panel. */
export function createMetroLogoMaterial(): THREE.MeshBasicMaterial {
  if (typeof document === 'undefined') {
    return new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.MeshBasicMaterial({ color: 0xdc2626 });

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 240, 256, 16);

  ctx.beginPath();
  ctx.moveTo(42, 168);
  ctx.lineTo(96, 86);
  ctx.lineTo(136, 134);
  ctx.lineTo(188, 66);
  ctx.lineTo(214, 92);
  ctx.lineTo(140, 178);
  ctx.lineTo(98, 130);
  ctx.lineTo(66, 184);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.moveTo(118, 152);
  ctx.lineTo(156, 178);
  ctx.lineTo(214, 108);
  ctx.lineTo(214, 130);
  ctx.lineTo(156, 198);
  ctx.lineTo(106, 164);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Metro', 128, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex });
}

/** Authentic CAF UT livery: matte white + black window ribbon + red faceted Andean peaks. */
export function createMetroLiveryTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 42, 512, 92);

  const polys: Array<[string, Array<[number, number]>]> = [
    ['#7f1d1d', [[0, 256], [0, 170], [72, 154], [116, 256]]],
    ['#dc2626', [[0, 170], [72, 154], [128, 194], [46, 224]]],
    ['#b91c1c', [[72, 154], [156, 138], [186, 212], [128, 194]]],
    ['#ef4444', [[156, 138], [218, 168], [186, 212]]],
    ['#991b1b', [[116, 256], [128, 194], [218, 256]]],
    ['#dc2626', [[186, 212], [218, 168], [284, 152], [306, 222]]],
    ['#7f1d1d', [[218, 256], [186, 212], [306, 222], [292, 256]]],
    ['#ef4444', [[284, 152], [344, 136], [374, 198], [306, 222]]],
    ['#b91c1c', [[344, 136], [420, 164], [374, 198]]],
    ['#991b1b', [[292, 256], [306, 222], [374, 198], [412, 256]]],
    ['#dc2626', [[374, 198], [420, 164], [512, 150], [512, 216]]],
    ['#7f1d1d', [[412, 256], [374, 198], [512, 216], [512, 256]]],
  ];
  for (const [color, pts] of polys) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 170);
  ctx.lineTo(72, 154);
  ctx.lineTo(156, 138);
  ctx.lineTo(218, 168);
  ctx.lineTo(284, 152);
  ctx.lineTo(344, 136);
  ctx.lineTo(420, 164);
  ctx.lineTo(512, 150);
  ctx.stroke();

  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.arc(256, 172, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('A', 256, 173);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** High-contrast static station/portal signage material. */
export function createMetroSignMaterial(
  bgCss: string,
  accentCss: string,
  title: string,
  subtitle: string,
  fallbackHex: number,
  textCss = '#f8fafc',
): THREE.MeshBasicMaterial {
  if (typeof document === 'undefined') {
    return new THREE.MeshBasicMaterial({ color: fallbackHex });
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.MeshBasicMaterial({ color: fallbackHex });
  drawSignText(ctx, bgCss, accentCss, title, subtitle, textCss);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex });
}

function drawSignText(
  ctx: CanvasRenderingContext2D,
  bgCss: string,
  accentCss: string,
  title: string,
  subtitle: string,
  textCss: string,
): void {
  ctx.fillStyle = bgCss;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentCss;
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 114, 512, 14);
  ctx.fillStyle = textCss;
  ctx.font = 'bold 31px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 34), 256, 52);
  ctx.fillStyle = accentCss;
  ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle.slice(0, 42), 256, 90);
}

/** Backlit Línea 1 route diagram highlighting `highlightIdx` if provided. */
export function createMetroRouteMapMaterial(highlightIdx = -1): THREE.MeshBasicMaterial {
  if (typeof document === 'undefined') {
    return new THREE.MeshBasicMaterial({ color: 0x0f172a });
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.MeshBasicMaterial({ color: 0x0f172a });

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(46, 52, 420, 10);

  const shortNames = ['Quitumbe', 'El Recreo', 'San Francisco', 'La Carolina', 'El Labrador'];
  for (let i = 0; i < shortNames.length; i++) {
    const cx = 46 + (i / (shortNames.length - 1)) * 420;
    const isActive = i === highlightIdx;
    ctx.fillStyle = isActive ? '#22c55e' : '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, 57, isActive ? 13 : 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = isActive ? '#86efac' : '#e2e8f0';
    ctx.font = isActive ? 'bold 14px system-ui, sans-serif' : '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shortNames[i], cx, 94);
  }
  ctx.fillStyle = '#fca5a5';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('METRO DE QUITO · LÍNEA 1', 256, 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex });
}

/** Live-updating LED board reusing a single CanvasTexture (zero per-frame allocations). */
export function createDynamicArrivalBoard(
  initialTitle: string,
  initialSubtitle: string,
  initialAccent = '#facc15',
): DynamicBoard {
  if (typeof document === 'undefined') {
    const material = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    return { material, update: () => {} };
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const material = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    return { material, update: () => {} };
  }
  drawSignText(ctx, '#020617', initialAccent, initialTitle, initialSubtitle, '#fef08a');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: tex });

  let lastKey = `${initialTitle}|${initialSubtitle}|${initialAccent}`;
  return {
    material,
    update: (title: string, subtitle: string, accentCss: string) => {
      const key = `${title}|${subtitle}|${accentCss}`;
      if (key === lastKey) return;
      lastKey = key;
      drawSignText(ctx, '#020617', accentCss, title, subtitle, '#f8fafc');
      tex.needsUpdate = true;
    },
  };
}
