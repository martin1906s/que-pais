import * as THREE from 'three';
import type { BuildSteps } from './glbLandmarks';
import { WORLD_ROADS } from './openWorldLayout';
import { ROAD_HALF, surfaceAt, type RoadSurface } from './openWorldZones';

type Height = (x: number, z: number) => number;

const CELL_PX = 128;
const TILE_PX = 256;
const TILE_METERS = 8;
const ATLAS: RoadSurface[] = ['asphalt', 'cobble', 'dirt'];

const speckle = (g: CanvasRenderingContext2D, x0: number, colors: string[], count: number, size: number): void => {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[i % colors.length];
    g.fillRect(x0 + ((i * 73) % (CELL_PX - size)), (i * 151 + Math.floor(i / 7) * 13) % (TILE_PX - size), size, size);
  }
};

const roadTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = CELL_PX * ATLAS.length;
  canvas.height = TILE_PX;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#45484e';
  g.fillRect(0, 0, CELL_PX, TILE_PX);
  speckle(g, 0, ['#3d4046', '#55585f'], 900, 2);
  g.fillStyle = '#e8e6dc';
  g.fillRect(8, 0, 5, TILE_PX);
  g.fillRect(CELL_PX - 13, 0, 5, TILE_PX);
  g.fillStyle = '#f2c233';
  g.fillRect(CELL_PX / 2 - 3, 0, 6, TILE_PX * 0.55);
  g.fillStyle = '#57514a';
  g.fillRect(CELL_PX, 0, CELL_PX, TILE_PX);
  const stones = ['#8b857a', '#9a9387', '#7e786f', '#a39a8b'];
  for (let row = 0; row < 16; row++) {
    for (let col = -1; col < 8; col++) {
      const x = CELL_PX + col * 18 + (row % 2) * 9;
      const left = Math.max(CELL_PX, x + 1);
      const right = Math.min(CELL_PX * 2, x + 17);
      if (right <= left) continue;
      g.fillStyle = stones[(row * 5 + col * 3 + 40) % stones.length];
      g.fillRect(left, row * 16 + 1, right - left, 13);
    }
  }
  g.fillStyle = '#6a645b';
  g.fillRect(CELL_PX * 2 - 8, 0, 8, TILE_PX);
  g.fillRect(CELL_PX, 0, 8, TILE_PX);
  g.fillStyle = '#9b7650';
  g.fillRect(CELL_PX * 2, 0, CELL_PX, TILE_PX);
  speckle(g, CELL_PX * 2, ['#86643f', '#ad8a62', '#c0a07a'], 600, 3);
  g.fillStyle = 'rgba(90, 62, 36, 0.45)';
  g.fillRect(CELL_PX * 2 + 26, 0, 22, TILE_PX);
  g.fillRect(CELL_PX * 3 - 48, 0, 22, TILE_PX);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
};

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
  const material = new THREE.MeshLambertMaterial({
    map: roadTexture(),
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
