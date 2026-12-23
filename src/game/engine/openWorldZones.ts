export type TownStyle = 'colonial' | 'modern' | 'village' | 'coastal' | 'city';

export interface TownZone {
  x: number;
  z: number;
  r: number;
  style: TownStyle;
  church?: boolean;
}

export const TOWN_ZONES: TownZone[] = [
  { x: 40, z: 10, r: 190, style: 'colonial' },
  { x: 120, z: 250, r: 90, style: 'colonial' },
  { x: -70, z: -240, r: 170, style: 'modern' },
  { x: 90, z: -300, r: 90, style: 'modern' },
  { x: -60, z: -450, r: 80, style: 'village', church: true },
  { x: 105, z: 430, r: 80, style: 'village', church: true },
  { x: -95, z: 660, r: 60, style: 'village', church: true },
  { x: 92, z: 700, r: 75, style: 'village', church: true },
  { x: 135, z: 930, r: 60, style: 'village' },
  { x: 40, z: 1180, r: 80, style: 'village', church: true },
  { x: -40, z: 1270, r: 130, style: 'colonial' },
  { x: -620, z: 960, r: 230, style: 'city' },
  { x: -490, z: 760, r: 90, style: 'coastal', church: true },
  { x: -550, z: -680, r: 100, style: 'coastal', church: true },
  { x: -815, z: 560, r: 80, style: 'coastal' },
  { x: -360, z: 720, r: 55, style: 'coastal' },
  { x: 600, z: -100, r: 90, style: 'coastal', church: true },
];

export const townAt = (x: number, z: number, grow = 0): TownZone | null => {
  for (const t of TOWN_ZONES) {
    const dx = x - t.x;
    const dz = z - t.z;
    const r = t.r + grow;
    if (dx * dx + dz * dz < r * r) return t;
  }
  return null;
};

export type RoadSurface = 'asphalt' | 'cobble' | 'dirt';

export const ROAD_HALF: Record<RoadSurface, number> = { asphalt: 3.6, cobble: 3.4, dirt: 2.8 };

const DIRT_AREAS: [number, number, number, number][] = [
  [-262, -140, 640, 720],
  [18, 106, 768, 784],
  [-575, -470, -702, -640],
  [-82, -28, -392, -376],
  [-1420, -1342, 290, 320],
  [132, 224, 968, 984],
];

export const surfaceAt = (x: number, z: number): RoadSurface => {
  if (DIRT_AREAS.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)) return 'dirt';
  const town = townAt(x, z);
  return town?.style === 'colonial' && town.r > 100 ? 'cobble' : 'asphalt';
};
