import type { ColliderBox, VenueTheme } from './types';

export const SWIM_DEPTH = 1.15;
export const SWIM_FROM = 0.9;
export const WADE_FROM = 0.3;
export const VENUE_SURFACE = 0.04;
const SHORE_SLOPE = 0.4;

interface WaterArea {
  shoreZ: number;
  endZ: number;
  halfX: number;
  deck?: { halfX: number; maxZ: number };
  walls?: ColliderBox[];
}

export const VENUE_WATER: Partial<Record<VenueTheme, WaterArea>> = {
  galapagos_tortugas: { shoreZ: 12.6, endZ: 44.5, halfX: 40 },
  cruces_guayaquil_1922: {
    shoreZ: 16.4,
    endZ: 47.8,
    halfX: 40,
    walls: [
      { minX: -26, maxX: -4, minZ: 15.2, maxZ: 16.4 },
      { minX: 4, maxX: 26, minZ: 15.2, maxZ: 16.4 },
    ],
  },
  malecon_abdala: { shoreZ: 16, endZ: 48, halfX: 40 },
  laguna_yambo_avc: { shoreZ: 12.6, endZ: 44.5, halfX: 40, deck: { halfX: 2.8, maxZ: 21.4 } },
  mataje_frontera: {
    shoreZ: 13.5,
    endZ: 45.5,
    halfX: 40,
    deck: { halfX: 5.1, maxZ: 23.1 },
    walls: [
      { minX: -5.1, maxX: -4.7, minZ: 12, maxZ: 23.1 },
      { minX: 4.7, maxX: 5.1, minZ: 12, maxZ: 23.1 },
    ],
  },
};

export function venueWaterDepth(venue: VenueTheme, x: number, z: number): number {
  const area = VENUE_WATER[venue];
  if (!area || Math.abs(x) >= area.halfX || z <= area.shoreZ || z >= area.endZ) return 0;
  if (area.deck && Math.abs(x) < area.deck.halfX && z <= area.deck.maxZ) return 0;
  return Math.min(SWIM_DEPTH, (z - area.shoreZ) * SHORE_SLOPE);
}
