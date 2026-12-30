import * as THREE from 'three';
import type { BuildSteps } from './glbLandmarks';
import { CAUSEWAY, ISLAND, WORLD_ROADS, WORLD_VENUES, coastX, type WorldRegion } from './openWorldLayout';
import { isInsideMetroFootprint } from './openWorldTransit';
import { CASA_MUSEO_POS } from './openWorldLore';
import { ROAD_HALF, TOWN_ZONES, surfaceAt, townAt, type TownStyle, type TownZone } from './openWorldZones';

export interface Block {
  x: number;
  z: number;
  cos: number;
  sin: number;
  hw: number;
  hd: number;
  topY: number;
}

export interface SettlementContext {
  height: (x: number, z: number) => number;
  baseHeight: (x: number) => number;
  roadDistance: (x: number, z: number) => number;
  regionAt: (x: number, z: number) => WorldRegion;
}

export interface Planting {
  species: 'eucalyptus' | 'coconut';
  x: number;
  z: number;
  s: number;
}

export interface Settlement {
  mesh: THREE.Mesh | null;
  blocks: Block[];
  plantings: Planting[];
  taken: (x: number, z: number, r: number) => boolean;
}

export const blockHit = (b: Block, x: number, z: number, radius: number): boolean => {
  const dx = x - b.x;
  const dz = z - b.z;
  return Math.abs(dx * b.cos - dz * b.sin) < b.hw + radius && Math.abs(dx * b.sin + dz * b.cos) < b.hd + radius;
};

const GLASS = 0x2b3a4a;
const STOREFRONT = 0x1e3a5f;

const hash = (x: number, z: number, seed: number): number => {
  const s = Math.sin(x * 12.9898 + z * 78.233 + seed * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

const pick = <T,>(list: T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))];

const EMISSIVE_BASE_COLOR = new THREE.Color(0xffd28a);
const EMISSIVE_WARM_NIGHT_COLOR = new THREE.Color(0xffb85c);

const createWindowEmissiveTexture = (): THREE.CanvasTexture | null => {
  if (typeof document === 'undefined') return null;
  try {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Pure black background (bottom-left 32x32 stays pitch black for non-window geometry)
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);

    // 8x8 apartment/office window grid occupying x: [36..252], y: [4..216]
    // (In Three.js CanvasTexture with flipY=true: u in [0.14..0.985], v in [0.156..0.984])
    const cols = 8;
    const rows = 8;
    const gridX = 36;
    const gridY = 4;
    const gridW = 216;
    const gridH = 212;
    const cellW = gridW / cols;
    const cellH = gridH / rows;

    const warmPalette = ['#ffbe6b', '#ffd28a', '#f5a65b', '#ffe2a8', '#ffb347'];
    const coolTvPalette = ['#5cb8ff', '#7ec8ff', '#4aa8f0'];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const h1 = hash(c * 13 + 7, r * 29 + 3, 101);
        const h2 = hash(c * 17 + 11, r * 19 + 5, 202);
        const cx = gridX + c * cellW;
        const cy = gridY + r * cellH;
        const padX = 2.5;
        const padY = 2.5;
        const paneW = cellW - padX * 2;
        const paneH = cellH - padY * 2;

        // ~38% dark unlit rooms, ~50% warm amber 2700K rooms, ~12% cool TV-blue rooms
        if (h1 < 0.38) {
          ctx.fillStyle = '#05070c';
          ctx.fillRect(cx + padX, cy + padY, paneW, paneH);
        } else {
          const isTvBlue = h1 > 0.88;
          const color = isTvBlue ? pick(coolTvPalette, h2) : pick(warmPalette, h2);
          const grad = ctx.createLinearGradient(cx, cy + padY, cx, cy + padY + paneH);
          grad.addColorStop(0, color);
          grad.addColorStop(1, isTvBlue ? '#28649e' : '#b86a28');
          ctx.fillStyle = grad;
          ctx.fillRect(cx + padX, cy + padY, paneW, paneH);

          // Subtle interior curtain/blind shadow on top or side for depth
          if (h2 > 0.45) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
            ctx.fillRect(cx + padX, cy + padY, paneW, paneH * 0.28);
          }

          // Subtle window mullion crossbar
          ctx.fillStyle = 'rgba(12, 16, 24, 0.55)';
          ctx.fillRect(cx + padX + paneW * 0.48, cy + padY, 1.5, paneH);
          ctx.fillRect(cx + padX, cy + padY + paneH * 0.52, paneW, 1.5);
        }
      }
    }

    // Warm ground-floor commercial storefront strip (tienda / panadería / farmacia)
    // Canvas y: [228..250] => Three.js v: [0.023..0.109], x: [44..248] => u: [0.172..0.969]
    const sfX = 44;
    const sfY = 228;
    const sfW = 204;
    const sfH = 22;
    const sfGrad = ctx.createLinearGradient(sfX, sfY, sfX, sfY + sfH);
    sfGrad.addColorStop(0, '#ffe4a8');
    sfGrad.addColorStop(0.55, '#ffc166');
    sfGrad.addColorStop(1, '#d98236');
    ctx.fillStyle = sfGrad;
    ctx.fillRect(sfX, sfY, sfW, sfH);

    // Storefront glass bay dividers
    ctx.fillStyle = 'rgba(18, 14, 10, 0.65)';
    for (let i = 1; i < 6; i++) {
      ctx.fillRect(sfX + (sfW * i) / 6, sfY, 2.5, sfH);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  } catch {
    return null;
  }
};

import { markSharedMaterial, markSharedTexture } from './assetCache';
import { getConcretePlasterPbrTextures } from './pbrProceduralTextures';

const windowEmissiveMap = createWindowEmissiveTexture();
const plasterPbr = getConcretePlasterPbrTextures();
let plasterNormalUv1: THREE.Texture | null = null;
let plasterRoughUv1: THREE.Texture | null = null;
if (plasterPbr) {
  plasterNormalUv1 = markSharedTexture(plasterPbr.normalMap.clone());
  plasterNormalUv1.channel = 1;
  plasterRoughUv1 = markSharedTexture(plasterPbr.roughnessMap.clone());
  plasterRoughUv1.channel = 1;
}

// Settlement faces keep window emissive atlas on UV0 and world-projected stucco PBR on UV1 (channel 1).
const material = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.82,
  metalness: 0.05,
  flatShading: false,
  side: THREE.DoubleSide,
  emissive: new THREE.Color(0xffd28a),
  emissiveIntensity: 0,
  ...(windowEmissiveMap ? { emissiveMap: windowEmissiveMap } : {}),
  ...(plasterNormalUv1 && plasterRoughUv1
    ? {
        normalMap: plasterNormalUv1,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: plasterRoughUv1,
      }
    : {}),
});
markSharedMaterial(material);

/**
 * Smoothly scales the shared building window & storefront emissive glow from
 * 0 (day) up to 1.35 (night) with zero extra draw calls.
 */
export const setSettlementNightFactor = (nightFactor: number): void => {
  const t = THREE.MathUtils.clamp(nightFactor, 0, 1);
  const smooth = t * t * (3 - 2 * t);
  material.emissiveIntensity = smooth * 1.35;
  material.emissive.copy(EMISSIVE_BASE_COLOR).lerp(EMISSIVE_WARM_NIGHT_COLOR, smooth * 0.42);
};

type Vec = [number, number, number];

interface Frame {
  x: number;
  y: number;
  z: number;
  cos: number;
  sin: number;
}

const tint = new THREE.Color();

class Mesher {
  positions: number[] = [];
  colors: number[] = [];
  uvs: number[] = [];

  tri(a: Vec, b: Vec, c: Vec, hex: number, ua = 0.03, va = 0.03, ub = 0.03, vb = 0.03, uc = 0.03, vc = 0.03): void {
    tint.setHex(hex);
    this.positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.uvs.push(ua, va, ub, vb, uc, vc);
    for (let i = 0; i < 3; i++) this.colors.push(tint.r, tint.g, tint.b);
  }

  quad(a: Vec, b: Vec, c: Vec, d: Vec, hex: number, u0 = 0.03, v0 = 0.03, u1 = 0.03, v1 = 0.03): void {
    this.tri(a, b, c, hex, u0, v0, u1, v0, u1, v1);
    this.tri(a, c, d, hex, u0, v0, u1, v1, u0, v1);
  }

  at(f: Frame, x: number, y: number, z: number): Vec {
    return [f.x + x * f.cos + z * f.sin, f.y + y, f.z - x * f.sin + z * f.cos];
  }

  box(f: Frame, x: number, y: number, z: number, w: number, h: number, d: number, hex: number): void {
    const p = (i: number, j: number, k: number): Vec => this.at(f, x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2);
    this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), hex);
    this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), hex);
    this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), hex);
    this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), hex);
    this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), hex);
  }

  panel(f: Frame, x: number, y: number, z: number, w: number, h: number, hex: number): void {
    let u0 = 0.03;
    let v0 = 0.03;
    let u1 = 0.03;
    let v1 = 0.03;

    if (hex === GLASS) {
      // Sample deterministic cell(s) from the 8x8 emissive window atlas
      const spanCols = w >= 4.5 ? 4 : w >= 2.5 ? 2 : 1;
      const maxStartCol = 8 - spanCols;
      const col = Math.floor(hash(Math.round(f.x + x * 3), Math.round(f.z + y * 5), 31) * (maxStartCol + 1));
      const row = Math.floor(hash(Math.round(f.z + y * 7), Math.round(f.x + x * 5), 47) * 8);
      const gridU0 = 36 / 256;
      const gridU1 = 252 / 256;
      const gridV0 = 40 / 256;
      const gridV1 = 252 / 256;
      const cellU = (gridU1 - gridU0) / 8;
      const cellV = (gridV1 - gridV0) / 8;
      u0 = gridU0 + col * cellU;
      u1 = gridU0 + (col + spanCols) * cellU;
      v0 = gridV0 + row * cellV;
      v1 = gridV0 + (row + 1) * cellV;
    } else if (hex === STOREFRONT) {
      // Sample warm ground-floor storefront strip
      const slice = Math.floor(hash(Math.round(f.x), Math.round(f.z), 59) * 3);
      u0 = (44 + slice * 34) / 256;
      u1 = (180 + slice * 34) / 256;
      v0 = 6 / 256;
      v1 = 28 / 256;
    }

    this.quad(
      this.at(f, x - w / 2, y - h / 2, z),
      this.at(f, x + w / 2, y - h / 2, z),
      this.at(f, x + w / 2, y + h / 2, z),
      this.at(f, x - w / 2, y + h / 2, z),
      hex,
      u0,
      v0,
      u1,
      v1,
    );
  }

  gable(f: Frame, y: number, w: number, d: number, rise: number, roof: number, wall: number): void {
    const x = w / 2 + 0.45;
    const z = d / 2 + 0.55;
    const l0 = this.at(f, -x, y, z);
    const r0 = this.at(f, x, y, z);
    const l1 = this.at(f, -x, y, -z);
    const r1 = this.at(f, x, y, -z);
    const lt = this.at(f, -x, y + rise, 0);
    const rt = this.at(f, x, y + rise, 0);
    this.quad(l0, r0, rt, lt, roof);
    this.quad(r1, l1, lt, rt, roof);
    for (const side of [-w / 2, w / 2]) this.tri(this.at(f, side, y, d / 2), this.at(f, side, y, -d / 2), this.at(f, side, y + rise * 0.92, 0), wall);
  }

  build(): THREE.Mesh | null {
    if (!this.positions.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.computeVertexNormals();
    // World-space box-projected UV1 channel for colonial stucco PBR normal/roughness maps
    const pos = geo.getAttribute('position');
    const nor = geo.getAttribute('normal');
    const uv1 = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const ax = Math.abs(nor.getX(i));
      const ay = Math.abs(nor.getY(i));
      const az = Math.abs(nor.getZ(i));
      if (ay >= ax && ay >= az) {
        uv1[i * 2] = px * 0.25;
        uv1[i * 2 + 1] = pz * 0.25;
      } else if (ax >= az) {
        uv1[i * 2] = pz * 0.25;
        uv1[i * 2 + 1] = py * 0.25;
      } else {
        uv1[i * 2] = px * 0.25;
        uv1[i * 2 + 1] = py * 0.25;
      }
    }
    geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}

const RESERVED: [number, number, number][] = [
  [-108, 370, 16],
  [-90, 660, 18],
  [134, 640, 14],
  [-50, -480, 14],
];

interface Plot {
  x: number;
  z: number;
  r: number;
}

interface Site {
  ctx: SettlementContext;
  mesher: Mesher;
  blocks: Block[];
  plots: Plot[];
  plantings: Planting[];
  x0: number;
  z0: number;
  size: number;
}

const inside = (site: Site, x: number, z: number): boolean => x >= site.x0 && x < site.x0 + site.size && z >= site.z0 && z < site.z0 + site.size;

const taken = (plots: Plot[], x: number, z: number, r: number): boolean => plots.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r);

const inVenue = (x: number, z: number, grow: number): boolean =>
  WORLD_VENUES.some((v) => Math.abs(x - v.x) < v.halfX + grow && z > v.z + v.zMin - grow && z < v.z + v.zMax + grow) ||
  isInsideMetroFootprint(x, z, grow) ||
  Math.hypot(x - CASA_MUSEO_POS.x, z - CASA_MUSEO_POS.z) < 22 + grow;

const onCauseway = (x: number, z: number, grow: number): boolean =>
  x > CAUSEWAY.minX - grow && x < CAUSEWAY.maxX + grow && Math.abs(z - CAUSEWAY.z) < CAUSEWAY.halfWidth + grow;

const groundRange = (site: Site, x: number, z: number, r: number): { low: number; high: number } => {
  let low = site.ctx.height(x, z);
  let high = low;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const h = site.ctx.height(x + dx * r, z + dz * r);
    low = Math.min(low, h);
    high = Math.max(high, h);
  }
  return { low, high };
};

const clear = (site: Site, x: number, z: number, r: number, roadGap: number): boolean =>
  site.ctx.roadDistance(x, z) >= r + roadGap &&
  !inVenue(x, z, r + 1.5) &&
  !onCauseway(x, z, r + 2) &&
  x > coastX(z) + 30 &&
  Math.hypot(x - ISLAND.x, z - ISLAND.z) > ISLAND.radius + 60 &&
  !RESERVED.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + r) &&
  !taken(site.plots, x, z, r);

const WALLS: Record<TownStyle, number[]> = {
  colonial: [0xf3ead6, 0xf6f1e4, 0xe8c27a, 0xd99a7c, 0xb9d3d6, 0xf0d9a8],
  modern: [0xd8d8d2, 0xb9c2c9, 0xc9b9a4, 0xe4e0d6, 0xa9745c],
  village: [0xc08e5f, 0xb37a4c, 0xd6b388, 0xeee4cf],
  coastal: [0x4fb3b0, 0xf2c14e, 0xe8795a, 0x86c06c, 0xece7da, 0x6fa3d8, 0xa9815a],
  city: [0xece7da, 0xf2c14e, 0x6fa3d8, 0xc9cfd4, 0xe8b7a0, 0xd8d8d2],
};
const TILES = [0xb5532c, 0xa34a2a, 0xc0653a];
const TRIM = [0x5b3a24, 0x2f5d50, 0x2c4a7a, 0x7a2e2e];

const AWNINGS = [0xdc2626, 0x0284c7, 0x15803d, 0xd97706];

const house = (site: Site, f: Frame, style: TownStyle, w: number, d: number, r: (n: number) => number): number => {
  const m = site.mesher;
  const wall = pick(WALLS[style], r(1));
  const trim = pick(TRIM, r(2));
  const front = d / 2 + 0.04;
  // Concrete urban sidewalk apron along the front facade
  if (style !== 'village') {
    m.box(f, 0, 0.06, d / 2 + 1.0, w + 0.8, 0.16, 2.0, 0x94a3b8);
  }
  if (style === 'modern' || (style === 'city' && r(3) < 0.52)) {
    const floors = 3 + Math.floor(r(4) * 4);
    const h = floors * 2.6;
    m.box(f, 0, h / 2 - 0.5, 0, w, h + 1, d, wall);
    // Ground-floor commercial storefront & colored awning ("tienda / panadería / farmacia")
    if (r(5) < 0.6) {
      const awningCol = pick(AWNINGS, r(6));
      m.box(f, 0, 2.55, front + 0.52, w * 0.88, 0.24, 1.05, awningCol);
      m.panel(f, 0, 1.25, front + 0.02, w * 0.72, 1.85, STOREFRONT);
    }
    for (let n = 1; n < floors; n++) {
      const y = 1.5 + n * 2.6;
      m.panel(f, 0, y, front, w - 1, 1.3, GLASS);
      m.panel(f, 0, y, -front, w - 1, 1.3, GLASS);
      // Modern apartment balcony slab + railing
      m.box(f, 0, y - 0.74, front + 0.34, w - 0.8, 0.14, 0.68, 0x475569);
    }
    m.box(f, 0, h + 0.2, 0, w + 0.3, 0.4, d + 0.3, 0x8a8f96);
    m.box(f, w * 0.2, h + 0.9, -d * 0.15, 1.6, 1, 1.6, 0x6b7280);
    // Iconic Ecuadorian blue rooftop water tank ("tanque de agua")
    m.box(f, -w * 0.22, h + 1.05, -d * 0.18, 1.05, 1.35, 1.05, 0x0284c7);
    return h + 1.4;
  }
  const coastal = style === 'coastal' || style === 'city';
  const floors = style === 'village' ? 1 : r(4) < (style === 'colonial' ? 0.78 : 0.42) ? 2 : 1;
  const stilts = coastal && r(6) < 0.3 ? 1.1 : 0;
  const h = floors * 3.1;
  m.box(f, 0, stilts + h / 2 - (stilts ? 0 : 0.45), 0, w, h + (stilts ? 0 : 0.9), d, wall);
  if (stilts) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(f, sx * (w / 2 - 0.3), 0.3, sz * (d / 2 - 0.3), 0.25, 1.8, 0.25, 0x6b4a32);
  }
  if (style === 'colonial' && !stilts) m.box(f, 0, 0.35, 0, w + 0.1, 0.9, d + 0.1, trim);
  const roof = coastal ? pick([0x9aa3ab, 0x8c5a45, 0x6f7f8c], r(7)) : style === 'village' && r(7) < 0.3 ? 0xb89a54 : pick(TILES, r(7));
  m.gable(f, stilts + h, w, d, coastal ? 1.2 : 2.1, roof, wall);
  m.panel(f, -w * 0.22, stilts + 1.1, front, 1.3, 2.2, trim);
  // Neighborhood shop awning + sidewalk planter box
  if (!stilts && style !== 'village' && r(9) < 0.38) {
    m.box(f, w * 0.18, 2.45, front + 0.42, w * 0.46, 0.2, 0.85, pick(AWNINGS, r(5)));
    m.box(f, -w * 0.42, 0.32, front + 0.55, 0.72, 0.48, 0.55, 0x78350f);
    m.box(f, -w * 0.42, 0.68, front + 0.55, 0.62, 0.36, 0.48, 0x2f6e3b);
  }
  const columns = w > 8 ? [0.08, 0.32] : [0.24];
  for (let n = 0; n < floors; n++) {
    for (const c of columns) {
      const y = stilts + 1.75 + n * 3.1;
      m.panel(f, c * w, y, front, 1.25, 1.35, trim);
      m.panel(f, c * w, y, front + 0.02, 0.95, 1.05, GLASS);
    }
    if (n === 1) m.panel(f, -w * 0.25, stilts + 4.85, front + 0.02, 1.1, 1.9, GLASS);
  }
  if (floors === 2 && (style === 'colonial' || r(8) < 0.5)) {
    m.box(f, 0, stilts + 3.25, d / 2 + 0.45, w * 0.92, 0.16, 0.9, trim);
    m.box(f, 0, stilts + 4.2, d / 2 + 0.86, w * 0.92, 0.1, 0.08, trim);
    for (let x = -w * 0.45; x <= w * 0.451; x += w * 0.15) m.box(f, x, stilts + 3.75, d / 2 + 0.86, 0.08, 0.85, 0.06, trim);
  } else if (coastal && !stilts) {
    m.box(f, 0, 2.75, d / 2 + 0.7, w, 0.14, 1.5, roof);
    for (const sx of [-1, 1]) m.box(f, sx * (w / 2 - 0.2), 1.35, d / 2 + 1.3, 0.15, 2.8, 0.15, trim);
  }
  return stilts + h + (coastal ? 1.2 : 2.1);
};

const church = (site: Site, zone: TownZone): void => {
  for (let ring = 0; ring < 5; ring++) {
    for (let a = 0; a < 8; a++) {
      const angle = (a / 8) * Math.PI * 2;
      const radius = 14 + ring * 9;
      const x = zone.x + Math.sin(angle) * radius;
      const z = zone.z + Math.cos(angle) * radius;
      if (!clear(site, x, z, 12, 4.5)) continue;
      const { low, high } = groundRange(site, x, z, 10);
      if (low < 0.9 || high - low > 3) continue;
      if (!inside(site, x, z)) return;
      const yaw = angle + Math.PI;
      const f: Frame = { x, y: low, z, cos: Math.cos(yaw), sin: Math.sin(yaw) };
      const m = site.mesher;
      const wall = zone.style === 'coastal' ? 0xf4f1e8 : 0xeadfc6;
      m.box(f, 0, 2.6, -3, 8, 6.2, 11, wall);
      m.gable({ ...f, x: f.x - 3 * f.sin, z: f.z - 3 * f.cos, cos: f.sin, sin: -f.cos }, 5.7, 11, 8, 2.6, 0xb5532c, wall);
      m.box(f, -4.4, 4.6, 3, 3, 10.2, 3, wall);
      m.box(f, -4.4, 10, 3, 3.5, 0.5, 3.5, 0x8a5a44);
      const top = m.at(f, -4.4, 13.4, 3);
      for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        m.tri(m.at(f, -4.4 + ax * 1.6, 10.2, 3 + az * 1.6), m.at(f, -4.4 + bx * 1.6, 10.2, 3 + bz * 1.6), top, 0xa34a2a);
      }
      m.box(f, -4.4, 14, 3, 0.15, 1.4, 0.15, 0x3f3f46);
      m.box(f, -4.4, 14.2, 3, 0.8, 0.15, 0.15, 0x3f3f46);
      m.panel(f, 0, 1.6, 2.54, 2.2, 3.2, 0x5b3a24);
      m.panel(f, 0, 4.4, 2.54, 1.6, 1.6, GLASS);
      m.panel(f, -4.4, 8.4, 4.54, 1, 1.6, GLASS);
      m.box(f, 1, 0.02, 7.5, 12, 0.14, 7, 0xb9b0a0);
      m.box(f, 3.5, 0.4, 8, 2.4, 0.7, 2.4, 0x9a958c);
      m.box(f, 3.5, 0.78, 8, 1.9, 0.1, 1.9, 0x3b82c4);
      m.box(f, 3.5, 1.3, 8, 0.35, 1.4, 0.35, 0x9a958c);
      const c = m.at(f, -1, 0, -1.5);
      site.blocks.push({ x: c[0], z: c[2], cos: f.cos, sin: f.sin, hw: 5.2, hd: 6, topY: low + 14.5 });
      site.plots.push({ x, z, r: 12 });
      return;
    }
  }
};

const alongRoads = (site: Site, spacing: number, visit: (x: number, z: number, dx: number, dz: number, t: number, len: number, n: number) => void): void => {
  const margin = 45;
  for (const road of WORLD_ROADS) {
    for (let s = 1; s < road.length; s++) {
      const [ax, az] = road[s - 1];
      const [bx, bz] = road[s];
      if (Math.max(ax, bx) < site.x0 - margin || Math.min(ax, bx) > site.x0 + site.size + margin) continue;
      if (Math.max(az, bz) < site.z0 - margin || Math.min(az, bz) > site.z0 + site.size + margin) continue;
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      for (let n = 0; n * spacing < len; n++) {
        const t = n * spacing + spacing / 2;
        if (t < len) visit(ax + dx * t, az + dz * t, dx, dz, t, len, n);
      }
    }
  }
};

function* buildings(site: Site): BuildSteps<void> {
  const spots: [number, number, number, number, number][] = [];
  alongRoads(site, 11, (x, z, dx, dz) => {
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        const off = 10 + row * 13;
        const px = x - dz * side * off;
        const pz = z + dx * side * off;
        if (inside(site, px, pz) && townAt(px, pz)) spots.push([px, pz, dz * side, -dx * side, row]);
      }
    }
  });
  spots.sort((a, b) => a[4] - b[4]);
  let work = 0;
  for (const [x, z, fx, fz, row] of spots) {
    const zone = townAt(x, z)!;
    const r = (n: number): number => hash(Math.round(x), Math.round(z), n);
    const dense = zone.style === 'village' || zone.style === 'coastal' ? 0.55 : 0.88;
    if (r(0) > dense - row * 0.16) continue;
    const w = 6.5 + r(10) * 3.5;
    const d = 6 + r(11) * 2;
    const radius = Math.max(w, d) / 2;
    if (!clear(site, x, z, radius, 4.4)) continue;
    const { low, high } = groundRange(site, x, z, radius);
    if (low < 0.9 || high - low > 2) continue;
    const yaw = Math.atan2(fx, fz);
    const f: Frame = { x, y: low, z, cos: Math.cos(yaw), sin: Math.sin(yaw) };
    const houseHeight = house(site, f, zone.style, w, d, r);
    site.blocks.push({ x, z, cos: f.cos, sin: f.sin, hw: w / 2, hd: d / 2, topY: low + houseHeight });
    site.plots.push({ x, z, r: radius });
    if ((zone.style === 'coastal' || zone.style === 'city') && r(12) < 0.25) {
      const px = x + f.cos * (w / 2 + 1.6);
      const pz = z - f.sin * (w / 2 + 1.6);
      if (clear(site, px, pz, 1, 4.5)) site.plantings.push({ species: 'coconut', x: px, z: pz, s: 0.8 });
    }
    if (++work % 8 === 0) yield 'work';
  }
}

const strip = (site: Site, f: Frame, x: number, z: number, length: number, width: number, height: number, hex: number): void => {
  const m = site.mesher;
  const parts = 4;
  const point = (lx: number, lz: number, up: number): Vec => {
    const p = m.at(f, lx, 0, lz);
    p[1] = site.ctx.height(p[0], p[2]) + up;
    return p;
  };
  for (let i = 0; i < parts; i++) {
    const x0 = x - length / 2 + (i * length) / parts;
    const x1 = x0 + length / parts;
    const a = point(x0, z - width / 2, 0);
    const b = point(x1, z - width / 2, 0);
    const c = point(x1, z, height);
    const d = point(x0, z, height);
    m.quad(a, b, c, d, hex);
    m.quad(d, c, point(x1, z + width / 2, 0), point(x0, z + width / 2, 0), hex);
  }
};

const fence = (site: Site, f: Frame, w: number, d: number): void => {
  const corners: [number, number][] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  const m = site.mesher;
  for (let side = 0; side < 4; side++) {
    const [ax, az] = corners[side];
    const [bx, bz] = corners[(side + 1) % 4];
    const count = Math.ceil(Math.hypot(bx - ax, bz - az) / 3.5);
    let last: Vec | null = null;
    for (let i = 0; i <= count; i++) {
      const p = m.at(f, ax + ((bx - ax) * i) / count, 0, az + ((bz - az) * i) / count);
      p[1] = site.ctx.height(p[0], p[2]);
      m.box({ x: p[0], y: p[1], z: p[2], cos: f.cos, sin: f.sin }, 0, 0.55, 0, 0.16, 1.2, 0.16, 0x6b4a32);
      if (last) for (const y of [0.55, 0.95]) m.quad([last[0], last[1] + y, last[2]], [p[0], p[1] + y, p[2]], [p[0], p[1] + y + 0.1, p[2]], [last[0], last[1] + y + 0.1, last[2]], 0x8a6a45);
      last = p;
    }
  }
};

const banana = (site: Site, x: number, z: number, r: number): void => {
  const m = site.mesher;
  const y = site.ctx.height(x, z);
  const f: Frame = { x, y, z, cos: Math.cos(r * 6), sin: Math.sin(r * 6) };
  const h = 1.9 + r;
  m.box(f, 0, h / 2, 0, 0.22, h, 0.22, 0x8a9a4a);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r * 4;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const top: Vec = [x, y + h, z];
    const tip: Vec = [x + c * 2.1, y + h - 0.2 + (i % 2) * 0.5, z + s * 2.1];
    const mid = (side: number): Vec => [x + c * 1.1 - s * side * 0.45, y + h + 0.55, z + s * 1.1 + c * side * 0.45];
    m.quad(top, mid(1), tip, mid(-1), i % 2 ? 0x4f9a3c : 0x67ad45);
  }
  if (r < 0.4) m.box(f, 0.3, h - 0.5, 0, 0.3, 0.5, 0.3, 0xd8c23c);
};

const CROPS = [0x4f8a38, 0xd2b04a, 0x8a5a36, 0x9cbb4a, 0xc7873e, 0x3f7a55];

function* farms(site: Site): BuildSteps<void> {
  const GRID = 34;
  let work = 0;
  for (let gx = Math.ceil(site.x0 / GRID); gx * GRID < site.x0 + site.size; gx++) {
    for (let gz = Math.ceil(site.z0 / GRID); gz * GRID < site.z0 + site.size; gz++) {
      const x = gx * GRID + (hash(gx, gz, 1) - 0.5) * 6;
      const z = gz * GRID + (hash(gx, gz, 2) - 0.5) * 6;
      if (!inside(site, x, z) || townAt(x, z, 12)) continue;
      const region = site.ctx.regionAt(x, z);
      if (region === 'galapagos') continue;
      const kind = hash(gx, gz, 3);
      const near = site.ctx.roadDistance(x, z);
      if (near > 90 && kind > 0.15) continue;
      const w = 18 + hash(gx, gz, 4) * 8;
      const d = 16 + hash(gx, gz, 5) * 8;
      const radius = Math.hypot(w, d) / 2;
      if (!clear(site, x, z, radius, 4)) continue;
      const { low, high } = groundRange(site, x, z, radius);
      const rel = low - site.ctx.baseHeight(x);
      if (low < 0.9 || rel > 40) continue;
      const angle = Math.round(hash(Math.floor(x / 200), Math.floor(z / 200), 6) * 4) * 0.4 + (hash(gx, gz, 7) - 0.5) * 0.3;
      const f: Frame = { x, y: low, z, cos: Math.cos(angle), sin: Math.sin(angle) };
      if (region === 'sierra' && rel > 9) {
        for (let i = 0; i < 46; i++) {
          const px = x + (hash(gx * 61 + i, gz, 8) - 0.5) * w * 1.4;
          const pz = z + (hash(gx, gz * 61 + i, 9) - 0.5) * d * 1.4;
          const py = site.ctx.height(px, pz);
          const color = i % 3 ? 0xc2a552 : 0xa8893c;
          for (const a of [0, 2.1, 4.2]) site.mesher.tri([px + Math.cos(a) * 0.55, py, pz + Math.sin(a) * 0.55], [px + Math.cos(a + 2.1) * 0.55, py, pz + Math.sin(a + 2.1) * 0.55], [px, py + 0.9, pz], color);
        }
      } else if (high - low > 6) {
        continue;
      } else if ((region === 'costa' && kind < 0.55) || (region === 'amazonia' && kind < 0.2)) {
        for (let lx = -w / 2; lx <= w / 2; lx += 4.4) {
          for (let lz = -d / 2; lz <= d / 2; lz += 4.4) {
            const p = site.mesher.at(f, lx, 0, lz);
            banana(site, p[0], p[2], hash(Math.round(p[0]), Math.round(p[2]), 10));
          }
        }
      } else if (region === 'amazonia') {
        continue;
      } else if (kind < 0.55) {
        const color = pick(CROPS, hash(gx, gz, 11));
        for (let lz = -d / 2; lz <= d / 2; lz += 2.2) strip(site, f, 0, lz, w, 1.5, 0.42, color);
      } else if (kind < 0.78) {
        fence(site, f, w, d);
        for (let i = 0; i < 3; i++) {
          const p = site.mesher.at(f, (hash(gx + i, gz, 12) - 0.5) * (w - 4), 0, (hash(gx, gz + i, 13) - 0.5) * (d - 4));
          const cow: Frame = { x: p[0], y: site.ctx.height(p[0], p[2]), z: p[2], cos: Math.cos(i * 2.4), sin: Math.sin(i * 2.4) };
          const coat = i % 2 ? 0x2e2a28 : 0x8a5636;
          site.mesher.box(cow, 0, 0.95, 0, 0.7, 0.75, 1.6, coat);
          site.mesher.box(cow, 0, 1.3, 1, 0.42, 0.45, 0.55, 0xf0ece4);
          for (const sx of [-0.22, 0.22]) for (const sz of [-0.6, 0.6]) site.mesher.box(cow, sx, 0.3, sz, 0.16, 0.6, 0.16, coat);
        }
      } else if (region === 'sierra') {
        for (let lx = -w / 2; lx <= w / 2; lx += 4) {
          const p = site.mesher.at(f, lx, 0, 0);
          site.plantings.push({ species: 'eucalyptus', x: p[0], z: p[2], s: 0.95 });
        }
      } else continue;
      site.plots.push({ x, z, r: Math.max(w, d) / 2 });
      if (++work % 2 === 0) yield 'work';
    }
  }
}

const roadside = (site: Site, x: number, z: number, dx: number, dz: number, side: number, off: number): Frame => {
  const px = x - dz * side * off;
  const pz = z + dx * side * off;
  const yaw = Math.atan2(dz * side, -dx * side);
  return { x: px, y: site.ctx.height(px, pz), z: pz, cos: Math.cos(yaw), sin: Math.sin(yaw) };
};

function* furniture(site: Site): BuildSteps<void> {
  const m = site.mesher;
  const { ctx } = site;
  const open = (f: Frame, gap: number): boolean => inside(site, f.x, f.z) && ctx.roadDistance(f.x, f.z) > gap && !inVenue(f.x, f.z, 0.5);
  alongRoads(site, 3, (x, z, dx, dz) => {
    if (!townAt(x, z)) return;
    const half = ROAD_HALF[surfaceAt(x, z)];
    for (const side of [-1, 1]) {
      const at = (along: number, off: number, up: number): Vec => {
        const px = x + dx * along - dz * side * off;
        const pz = z + dz * along + dx * side * off;
        return [px, ctx.height(px, pz) + up, pz];
      };
      const probe = at(0, half + 0.8, 0);
      if (!inside(site, probe[0], probe[2]) || ctx.roadDistance(probe[0], probe[2]) < half + 0.5 || inVenue(probe[0], probe[2], 0)) continue;
      m.quad(at(-1.5, half, 0.2), at(1.5, half, 0.2), at(1.5, half + 1.7, 0.16), at(-1.5, half + 1.7, 0.16), 0xb4aea2);
      m.quad(at(-1.5, half, 0), at(1.5, half, 0), at(1.5, half, 0.2), at(-1.5, half, 0.2), 0x7f7a70);
    }
  });
  yield 'work';
  alongRoads(site, 26, (x, z, dx, dz, _t, _len, n) => {
    const zone = townAt(x, z);
    if (!zone) return;
    const f = roadside(site, x, z, dx, dz, n % 2 ? 1 : -1, 5);
    if (!open(f, 4.4)) return;
    const post = zone.style === 'colonial' ? 0x23262b : 0x6b7280;
    m.box(f, 0, 2.2, 0, 0.16, 4.6, 0.16, post);
    m.box(f, 0, 4.5, 0.5, 0.1, 0.1, 1.1, post);
    m.box(f, 0, 4.32, 1, 0.36, 0.3, 0.46, 0xffe9a8);
  });
  alongRoads(site, 90, (x, z, dx, dz, _t, _len, n) => {
    if (hash(Math.round(x), Math.round(z), 20) > 0.34 || surfaceAt(x, z) === 'dirt') return;
    const f = roadside(site, x, z, dx, dz, n % 2 ? -1 : 1, 7);
    if (!open(f, 6) || taken(site.plots, f.x, f.z, 2.4) || onCauseway(f.x, f.z, 2)) return;
    m.box(f, 0, 0.05, 0, 3.6, 0.14, 1.8, 0x9a958c);
    for (const sx of [-1.6, 1.6]) m.box(f, sx, 1.25, -0.7, 0.14, 2.5, 0.14, 0x3f3f46);
    m.box(f, 0, 1.45, -0.78, 3.3, 1.5, 0.08, 0x8fb4c8);
    m.box(f, 0, 2.55, -0.1, 3.8, 0.18, 1.9, 0x1d5fa8);
    m.box(f, 0, 0.6, -0.4, 2.6, 0.14, 0.5, 0x8a5a36);
    m.box(f, 2.1, 1.3, 0.6, 0.1, 2.6, 0.1, 0x6b7280);
    m.box(f, 2.1, 2.6, 0.6, 0.55, 0.55, 0.08, 0xf2c233);
    site.blocks.push({ x: f.x - f.sin * 0.75, z: f.z - f.cos * 0.75, cos: f.cos, sin: f.sin, hw: 1.7, hd: 0.2, topY: f.y + 3.0 });
    site.plots.push({ x: f.x, z: f.z, r: 2.4 });
  });
  yield 'work';
  for (const road of WORLD_ROADS) {
    for (let s = 1; s < road.length - 1; s++) {
      const [vx, vz] = road[s];
      if (ctx.regionAt(vx, vz) !== 'sierra' || townAt(vx, vz) || vx < site.x0 - 40 || vx > site.x0 + site.size + 40 || vz < site.z0 - 40 || vz > site.z0 + site.size + 40) continue;
      const arms = [road[s - 1], road[s + 1]].map(([px, pz]) => {
        const len = Math.hypot(px - vx, pz - vz);
        return { dx: (px - vx) / len, dz: (pz - vz) / len, len };
      });
      for (const arm of arms) {
        const nx = -arm.dz;
        const nz = arm.dx;
        const other = arm === arms[0] ? arms[1] : arms[0];
        const out = nx * other.dx + nz * other.dz > 0 ? -1 : 1;
        let last: Vec | null = null;
        for (let t = 3; t <= Math.min(30, arm.len); t += 3) {
          const px = vx + arm.dx * t + nx * out * 4.8;
          const pz = vz + arm.dz * t + nz * out * 4.8;
          if (!inside(site, px, pz) || ctx.roadDistance(px, pz) < 4.4 || inVenue(px, pz, 0.5)) {
            last = null;
            continue;
          }
          const p: Vec = [px, ctx.height(px, pz), pz];
          m.box({ x: px, y: p[1], z: pz, cos: 1, sin: 0 }, 0, 0.4, 0, 0.14, 0.9, 0.14, 0x64748b);
          if (last) m.quad([last[0], last[1] + 0.5, last[2]], [px, p[1] + 0.5, pz], [px, p[1] + 0.85, pz], [last[0], last[1] + 0.85, last[2]], 0xd5dbe1);
          last = p;
        }
      }
    }
  }
  if (site.x0 < CAUSEWAY.maxX + 10 && site.x0 + site.size > CAUSEWAY.minX - 10 && inside(site, Math.max(site.x0, CAUSEWAY.minX), CAUSEWAY.z)) {
    const f = (x: number): Frame => ({ x, y: 0, z: CAUSEWAY.z, cos: 1, sin: 0 });
    for (let x = Math.max(site.x0, CAUSEWAY.minX); x < Math.min(site.x0 + site.size, CAUSEWAY.maxX); x += 4) {
      const y = ctx.height(x + 2, CAUSEWAY.z);
      for (const side of [-1, 1]) {
        m.box(f(x + 2), 0, y + 0.95, side * 5.2, 4, 0.18, 0.28, 0xd5dbe1);
        m.box(f(x + 2), -1.7, y + 0.45, side * 5.2, 0.3, 1.1, 0.3, 0xa8a29e);
        m.box(f(x + 2), 0, y - 0.05, side * 4.7, 4, 0.34, 1.6, 0xb4aea2);
        if (Math.round((x - CAUSEWAY.minX) / 4) % 5 === 0) m.box(f(x + 2), 0, y - 2.4, side * 8.4, 1.6, 5, 1.6, 0x9a958c);
      }
    }
  }
}

export function* buildSettlement(x0: number, z0: number, size: number, ctx: SettlementContext): BuildSteps<Settlement> {
  const site: Site = { ctx, mesher: new Mesher(), blocks: [], plots: [], plantings: [], x0, z0, size };
  for (const zone of TOWN_ZONES) {
    if (zone.church && Math.abs(zone.x - x0 - size / 2) < size / 2 + 50 && Math.abs(zone.z - z0 - size / 2) < size / 2 + 50) church(site, zone);
  }
  yield 'work';
  yield* furniture(site);
  yield 'work';
  yield* buildings(site);
  yield 'work';
  yield* farms(site);
  yield 'work';
  return { mesh: site.mesher.build(), blocks: site.blocks, plantings: site.plantings, taken: (x, z, r) => taken(site.plots, x, z, r) };
}
