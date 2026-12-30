import type { LandmarkWalk } from './glbLandmarks';
import { LANDMARK_STEP } from './glbLandmarks';

export type StandFn = (x: number, z: number, fromY: number, reach: number) => number | null;

const SEAM_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0.32, 0],
  [-0.32, 0],
  [0, 0.32],
  [0, -0.32],
];

const CARDINAL_PROBE: ReadonlyArray<readonly [number, number]> = [
  [0.55, 0],
  [-0.55, 0],
  [0, 0.55],
  [0, -0.55],
];

const SAFE_NEIGHBORS: ReadonlyArray<readonly [number, number]> = [
  [0.6, 0],
  [-0.6, 0],
  [0, 0.6],
  [0, -0.6],
];

const SEAM_PROBE_DIST = 0.32;
const SEAM_GROUND_DIST = 0.4;
const SEAM_MAX_HEIGHT_DIFF = 1.2;

function hasInteriorSeamSupport(
  walk: LandmarkWalk,
  x: number,
  z: number,
  fromY: number,
  reach: number,
  dist: number,
): number | null {
  const xPos = walk.standAt(x + dist, z, fromY, reach);
  const xNeg = walk.standAt(x - dist, z, fromY, reach);
  const zPos = walk.standAt(x, z + dist, fromY, reach);
  const zNeg = walk.standAt(x, z - dist, fromY, reach);

  const pairSupport = (a: number | null, b: number | null): number | null => {
    if (a === null || b === null) return null;
    if (Math.abs(a - b) > SEAM_MAX_HEIGHT_DIFF) return null;
    return Math.max(a, b);
  };

  const hx = pairSupport(xPos, xNeg);
  const hz = pairSupport(zPos, zNeg);
  if (hx === null) return hz;
  if (hz === null) return hx;
  return Math.max(hx, hz);
}

/**
 * Samples a landmark walk field with small seam tolerance so microscopic gaps
 * between stair treads or rock triangles never drop the player inside a hill,
 * while open edges outside a structure's footprint cleanly return null.
 */
export function sampleWalkableWithSeamTolerance(
  walk: LandmarkWalk,
  x: number,
  z: number,
  fromY: number,
  reach: number,
): number | null {
  const direct = walk.standAt(x, z, fromY, reach);
  if (direct !== null) return direct;

  if (Number.isFinite(walk.topAt(x, z))) {
    let best: number | null = null;
    for (let i = 0; i < SEAM_OFFSETS.length; i++) {
      const [dx, dz] = SEAM_OFFSETS[i];
      const h = walk.standAt(x + dx, z + dz, fromY, reach);
      if (h !== null && h <= fromY + reach && (best === null || h > best)) {
        best = h;
      }
    }
    return best;
  }

  // Open cell (no landmark geometry directly here): only bridge true interior seams
  // flanked on opposite sides by matching surfaces, never outer ledges/edges.
  return hasInteriorSeamSupport(walk, x, z, fromY, reach, SEAM_PROBE_DIST);
}

/**
 * Returns a reliable landing height on top of landmarks and terrain so stepping
 * onto a seam on El Panecillo, Las Peñas, or Quilotoa never drops to ground level,
 * while jumping off a structure edge lands cleanly on terrain below.
 */
export function safeLandmarkGroundY(
  walk: LandmarkWalk | null,
  x: number,
  z: number,
  fromY: number,
  terrainY: number,
  standFn: StandFn,
): number {
  const direct = standFn(x, z, fromY, 0.45);
  if (direct !== null) return direct;

  if (walk && walk.covers(x, z)) {
    const top = walk.topAt(x, z);
    // Open air beside a structure footprint: never reach sideways onto a roof or balcony.
    if (!Number.isFinite(top)) return terrainY;

    if (top > terrainY + 1.5 && fromY >= top - 0.8) {
      return top;
    }

    const seam = hasInteriorSeamSupport(walk, x, z, fromY, 0.6, SEAM_GROUND_DIST);
    if (seam !== null) return seam;
  }

  return terrainY;
}

/**
 * Detects when an actor has fallen under the terrain or slipped inside a hollow
 * landmark shell (such as El Panecillo hill or a sealed terrace wall).
 */
export function isTrappedInStructure(
  walk: LandmarkWalk | null,
  x: number,
  y: number,
  z: number,
  terrainY: number,
  standFn: StandFn,
): boolean {
  if (y < terrainY - 2.0) return true;
  if (!walk || !walk.covers(x, z)) return false;

  const top = walk.topAt(x, z);
  // Open air outside the structure's vertical footprint (jumping/falling off the side).
  if (!Number.isFinite(top)) return false;
  // On top of or jumping off the upper edge of the structure, not inside a hollow shell.
  if (y >= top - 2.2) return false;

  const here = standFn(x, z, y, LANDMARK_STEP);
  if (here !== null) return false;

  // Inside a hollow landmark shell with open sky above and no valid floor here.
  if (walk.ceilingAbove(x, z, y) === Infinity) {
    return true;
  }

  if (y > terrainY + 0.8) return false;
  for (let i = 0; i < CARDINAL_PROBE.length; i++) {
    const [dx, dz] = CARDINAL_PROBE[i];
    if (standFn(x + dx, z + dz, y, LANDMARK_STEP) !== null) return false;
  }
  return true;
}

/**
 * Remembers the last solidly grounded, open-footprint world position so the
 * player can always be rescued cleanly if a structure ever clips them.
 */
export class SafePositionTracker {
  private lastSafe: { x: number; y: number; z: number } | null = null;

  reset(x: number, y: number, z: number): void {
    this.lastSafe = { x, y, z };
  }

  get(): { x: number; y: number; z: number } | null {
    return this.lastSafe ? { ...this.lastSafe } : null;
  }

  recordIfSafe(x: number, y: number, z: number, standFn: StandFn): boolean {
    if (standFn(x, z, y, LANDMARK_STEP) === null) return false;
    let walkableNeighbors = 0;
    for (let i = 0; i < SAFE_NEIGHBORS.length; i++) {
      const [dx, dz] = SAFE_NEIGHBORS[i];
      if (standFn(x + dx, z + dz, y, LANDMARK_STEP) !== null) {
        walkableNeighbors++;
      }
    }
    if (walkableNeighbors < 2) return false;
    this.lastSafe = { x, y, z };
    return true;
  }
}
