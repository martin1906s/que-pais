import * as THREE from 'three';
import type { BuildSteps } from './glbLandmarks';
import { WORLD_ROADS } from './openWorldLayout';
import { ROAD_HALF, surfaceAt, type RoadSurface } from './openWorldZones';

type Height = (x: number, z: number) => number;

const CELL_PX = 256;
const TILE_PX = 512;
const TILE_METERS = 24;
const ATLAS: RoadSurface[] = ['asphalt', 'cobble', 'dirt'];

const DRY_ROAD_COLOR = new THREE.Color(0xffffff);
const WET_ROAD_COLOR = new THREE.Color(0xb8c4d4);

const speckle = (g: CanvasRenderingContext2D, x0: number, colors: string[], count: number, size: number): void => {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[i % colors.length];
    g.fillRect(x0 + ((i * 73) % (CELL_PX - size)), (i * 151 + Math.floor(i / 7) * 13) % (TILE_PX - size), size, size);
  }
};

interface RoadTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const createRoadTextures = (): RoadTextures => {
  const width = CELL_PX * ATLAS.length;
  const height = TILE_PX;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const g = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rg = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bg = bumpCanvas.getContext('2d')!;

  // === 1. ASPHALT (cell 0) ===
  g.fillStyle = '#3f434a';
  g.fillRect(0, 0, CELL_PX, TILE_PX);
  // Subtle longitudinal tire wear bands
  g.fillStyle = 'rgba(28, 31, 36, 0.34)';
  g.fillRect(42, 0, 38, TILE_PX);
  g.fillRect(CELL_PX - 80, 0, 38, TILE_PX);
  // Fine asphalt aggregate grain
  speckle(g, 0, ['#34383f', '#4c515a', '#595f68', '#2f3238'], 2800, 2);
  // Subtle longitudinal tar seam
  g.fillStyle = 'rgba(22, 24, 28, 0.42)';
  g.fillRect(CELL_PX * 0.5 - 1, 0, 2, TILE_PX);

  // Crisp solid white shoulder lines
  g.fillStyle = '#ecebe2';
  g.fillRect(14, 0, 7, TILE_PX);
  g.fillRect(CELL_PX - 21, 0, 7, TILE_PX);

  // Crisp dashed yellow center lane markings (3 dashes per 24m tile)
  g.fillStyle = '#f4c537';
  const dashCount = 3;
  const dashSpan = TILE_PX / dashCount;
  for (let d = 0; d < dashCount; d++) {
    const y0 = Math.round(d * dashSpan + 14);
    if (y0 < 84) continue; // Keep clear of crosswalk zone
    g.fillRect(CELL_PX / 2 - 4, y0, 8, Math.round(dashSpan * 0.54));
  }

  // Crosswalk zebra markings (urban Quito-style crisp bars near tile start)
  g.fillStyle = '#e7e6dd';
  const stripeW = 14;
  const stripeGap = 14;
  for (let x = 28; x <= CELL_PX - 42; x += stripeW + stripeGap) {
    g.fillRect(x, 12, stripeW, 56);
  }
  // Subtle tire wear over crosswalk bars
  g.fillStyle = 'rgba(52, 56, 63, 0.22)';
  g.fillRect(42, 12, 38, 56);
  g.fillRect(CELL_PX - 80, 12, 38, 56);

  // Asphalt roughness (~0.85 = 217, slightly smoother on worn tracks & paint)
  rg.fillStyle = '#d9d9d9';
  rg.fillRect(0, 0, CELL_PX, TILE_PX);
  speckle(rg, 0, ['#cfcfcf', '#e3e3e3', '#c8c8c8'], 2000, 2);
  rg.fillStyle = '#c4c4c4';
  rg.fillRect(42, 0, 38, TILE_PX);
  rg.fillRect(CELL_PX - 80, 0, 38, TILE_PX);
  // Painted markings have slightly lower roughness (~0.70)
  rg.fillStyle = '#b4b4b4';
  rg.fillRect(14, 0, 7, TILE_PX);
  rg.fillRect(CELL_PX - 21, 0, 7, TILE_PX);
  for (let x = 28; x <= CELL_PX - 42; x += stripeW + stripeGap) {
    rg.fillRect(x, 12, stripeW, 56);
  }

  // Asphalt bump (fine aggregate micro-relief)
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, CELL_PX, TILE_PX);
  speckle(bg, 0, ['#6c6c6c', '#969696', '#767676', '#a0a0a0'], 3000, 2);

  // === 2. COBBLE (cell 1) ===
  const cobbleX = CELL_PX;
  g.fillStyle = '#514b44';
  g.fillRect(cobbleX, 0, CELL_PX, TILE_PX);
  // Cobble roughness (~0.78 = 199 on stones, ~0.94 = 240 in mortar joints)
  rg.fillStyle = '#f0f0f0';
  rg.fillRect(cobbleX, 0, CELL_PX, TILE_PX);
  // Cobble bump (dark recessed mortar, raised stones)
  bg.fillStyle = '#383838';
  bg.fillRect(cobbleX, 0, CELL_PX, TILE_PX);

  const stones = ['#8b857a', '#9a9387', '#7e786f', '#a39a8b', '#847e74'];
  const stoneRough = ['#c4c4c4', '#cccccc', '#bfbfbf', '#d0d0d0'];
  const stoneBump = ['#c6c6c6', '#d6d6d6', '#b8b8b8', '#dedede'];
  const rows = 32;
  const rowH = TILE_PX / rows;
  const colW = 24;
  for (let row = 0; row < rows; row++) {
    for (let col = -1; col < 12; col++) {
      const x = cobbleX + col * colW + (row % 2) * (colW * 0.5);
      const left = Math.max(cobbleX, x + 2);
      const right = Math.min(cobbleX + CELL_PX, x + colW - 2);
      if (right <= left) continue;
      const idx = row * 7 + col * 3 + 40;
      const y = row * rowH + 2;
      const h = rowH - 3;
      g.fillStyle = stones[idx % stones.length];
      g.fillRect(left, y, right - left, h);
      rg.fillStyle = stoneRough[idx % stoneRough.length];
      rg.fillRect(left, y, right - left, h);
      bg.fillStyle = stoneBump[idx % stoneBump.length];
      bg.fillRect(left, y, right - left, h);
    }
  }
  // Stone curbs
  g.fillStyle = '#6a645b';
  g.fillRect(cobbleX, 0, 12, TILE_PX);
  g.fillRect(cobbleX + CELL_PX - 12, 0, 12, TILE_PX);
  rg.fillStyle = '#c8c8c8';
  rg.fillRect(cobbleX, 0, 12, TILE_PX);
  rg.fillRect(cobbleX + CELL_PX - 12, 0, 12, TILE_PX);
  bg.fillStyle = '#e0e0e0';
  bg.fillRect(cobbleX, 0, 12, TILE_PX);
  bg.fillRect(cobbleX + CELL_PX - 12, 0, 12, TILE_PX);

  // === 3. DIRT (cell 2) ===
  const dirtX = CELL_PX * 2;
  g.fillStyle = '#9b7650';
  g.fillRect(dirtX, 0, CELL_PX, TILE_PX);
  speckle(g, dirtX, ['#86643f', '#ad8a62', '#c0a07a', '#7c5b37'], 1600, 3);
  g.fillStyle = 'rgba(90, 62, 36, 0.45)';
  g.fillRect(dirtX + 48, 0, 40, TILE_PX);
  g.fillRect(dirtX + CELL_PX - 88, 0, 40, TILE_PX);

  // Dirt roughness (~0.95 = 242, compacted tire ruts slightly smoother ~0.88)
  rg.fillStyle = '#f2f2f2';
  rg.fillRect(dirtX, 0, CELL_PX, TILE_PX);
  speckle(rg, dirtX, ['#ebebeb', '#fafafa', '#e4e4e4'], 1200, 3);
  rg.fillStyle = '#e0e0e0';
  rg.fillRect(dirtX + 48, 0, 40, TILE_PX);
  rg.fillRect(dirtX + CELL_PX - 88, 0, 40, TILE_PX);

  // Dirt bump (ruts & coarse gravel)
  bg.fillStyle = '#888888';
  bg.fillRect(dirtX, 0, CELL_PX, TILE_PX);
  bg.fillStyle = '#5c5c5c';
  bg.fillRect(dirtX + 48, 0, 40, TILE_PX);
  bg.fillRect(dirtX + CELL_PX - 88, 0, 40, TILE_PX);
  speckle(bg, dirtX, ['#686868', '#a8a8a8', '#787878', '#b8b8b8'], 1800, 3);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;

  return { map, roughnessMap, bumpMap };
};

/**
 * Smoothly adjusts road surface PBR properties for dry (0) to rain-soaked (1) asphalt.
 * Zero allocations per call.
 */
export function setRoadWetness(roadMesh: THREE.Mesh | null, wetness: number): void {
  if (!roadMesh) return;
  const w = THREE.MathUtils.clamp(wetness, 0, 1);
  const apply = (mat: THREE.Material): void => {
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    mat.roughness = THREE.MathUtils.lerp(0.86, 0.18, w);
    mat.metalness = THREE.MathUtils.lerp(0.04, 0.28, w);
    mat.envMapIntensity = THREE.MathUtils.lerp(0.7, 1.85, w);
    mat.color.copy(DRY_ROAD_COLOR).lerp(WET_ROAD_COLOR, w);
  };
  if (Array.isArray(roadMesh.material)) {
    for (let i = 0; i < roadMesh.material.length; i++) {
      apply(roadMesh.material[i]);
    }
  } else {
    apply(roadMesh.material);
  }
}

export function* buildRoadMesh(height: Height): BuildSteps<THREE.Mesh> {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let order = 0;
  for (const road of WORLD_ROADS) {
    for (let s = 1; s < road.length; s++) {
      const [ax, az] = road[s - 1];
      const [bx, bz] = road[s];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.1) continue;
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      const lift = 0.09 + (order++ % 5) * 0.004;
      const reach = 3;
      const steps = Math.ceil((len + reach * 2) / 2.5);
      const at = (i: number): number => -reach + ((len + reach * 2) * i) / steps;
      const row = (t: number, surface: RoadSurface): void => {
        const half = ROAD_HALF[surface];
        const cell = ATLAS.indexOf(surface);
        for (const side of [-1, 0, 1]) {
          const x = ax + dx * t - dz * side * half;
          const z = az + dz * t + dx * side * half;
          positions.push(x, height(x, z) + lift, z);
          uvs.push((cell + 0.5 + side * 0.49) / ATLAS.length, t / TILE_METERS);
        }
      };
      let current: RoadSurface | null = null;
      for (let i = 0; i < steps; i++) {
        const mid = (at(i) + at(i + 1)) / 2;
        const surface = surfaceAt(ax + dx * mid, az + dz * mid);
        if (surface !== current) {
          row(at(i), surface);
          current = surface;
        }
        row(at(i + 1), surface);
        const a = positions.length / 3 - 6;
        for (const c of [0, 1]) index.push(a + c, a + c + 1, a + c + 3, a + c + 1, a + c + 4, a + c + 3);
      }
      yield 'work';
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const { map, roughnessMap, bumpMap } = createRoadTextures();
  const material = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    bumpMap,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.04,
    envMapIntensity: 0.7,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

export const ROAD_SIGNS: [number, number, string][] = [
  [-90, -40, 'QUITO CENTRO'],
  [-90, -260, 'MITAD DEL MUNDO 12 km'],
  [-30, -440, 'MITAD DEL MUNDO 3 km'],
  [100, 200, 'PANAMERICANA SUR'],
  [105, 355, 'LATACUNGA 45 km'],
  [-92, 420, 'QUILOTOA · GUAYAQUIL'],
  [110, 500, 'PANAMERICANA'],
  [110, 640, 'AMBATO 30 km'],
  [120, 876, 'BAÑOS 8 km'],
  [52, 1150, 'CUENCA 12 km'],
  [-240, 1220, 'QUITO 320 km'],
  [-420, 740, 'GUAYAQUIL 20 km'],
  [-480, 880, 'GUAYAQUIL'],
  [-820, 650, 'PUENTE A GALÁPAGOS'],
  [-210, -420, 'ESMERALDAS 180 km'],
  [-440, -580, 'MATAJE 40 km'],
  [320, -218, 'LAGO AGRIO 90 km'],
  [-30, 36, 'PLAZA GRANDE'],
];

const signSpot = (x: number, z: number): { x: number; z: number; yaw: number } => {
  let best = { x, z, yaw: 0, d: Infinity };
  for (const road of WORLD_ROADS) {
    for (let s = 1; s < road.length; s++) {
      const [ax, az] = road[s - 1];
      const [bx, bz] = road[s];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (len * len)));
      const px = ax + dx * t;
      const pz = az + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < best.d) best = { x: px - (dz / len) * 5.8, z: pz + (dx / len) * 5.8, yaw: Math.atan2(dx, dz), d };
    }
  }
  return best;
};

export function buildSignMesh(height: Height): THREE.Mesh {
  const rows = ROAD_SIGNS.length + 1;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64 * rows;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#8d939b';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ROAD_SIGNS.forEach(([, , text], i) => {
    g.fillStyle = '#f8fafc';
    g.fillRect(0, i * 64, 512, 64);
    g.fillStyle = '#17693f';
    g.fillRect(5, i * 64 + 5, 502, 54);
    g.fillStyle = '#ffffff';
    g.font = 'bold 36px sans-serif';
    g.fillText(text, 256, i * 64 + 34, 486);
  });
  const positions: number[] = [];
  const uvs: number[] = [];
  const quad = (corners: number[][], u: [number, number], v: [number, number]): void => {
    const uv = [[u[0], v[0]], [u[1], v[0]], [u[1], v[1]], [u[0], v[1]]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(...corners[i]);
      uvs.push(uv[i][0], uv[i][1]);
    }
  };
  const solid: [number, number] = [0.5 / rows, 0.5 / rows];
  ROAD_SIGNS.forEach(([sx, sz], i) => {
    const spot = signSpot(sx, sz);
    const y = height(spot.x, spot.z);
    const rx = Math.cos(spot.yaw);
    const rz = -Math.sin(spot.yaw);
    const fx = Math.sin(spot.yaw);
    const fz = Math.cos(spot.yaw);
    const point = (side: number, up: number, front: number): number[] => [spot.x + rx * side + fx * front, y + up, spot.z + rz * side + fz * front];
    const v: [number, number] = [1 - (i + 1) / rows, 1 - i / rows];
    for (const face of [1, -1]) {
      quad([point(-2.1 * face, 2.6, 0.06 * face), point(2.1 * face, 2.6, 0.06 * face), point(2.1 * face, 3.65, 0.06 * face), point(-2.1 * face, 3.65, 0.06 * face)], [0, 1], v);
    }
    for (const side of [-1.6, 1.6]) {
      quad([point(side - 0.07, -0.2, 0), point(side + 0.07, -0.2, 0), point(side + 0.07, 2.65, 0), point(side - 0.07, 2.65, 0)], [0.5, 0.5], solid);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide }));
}
