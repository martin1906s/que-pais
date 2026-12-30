import { resolvePlazaPosition, PLAZA_BOUNDS } from '../rules';
import type { VenueTheme } from '../types';
import type { LandmarkWalk } from './glbLandmarks';

/**
 * Fraction (0-1) of the segment from the look target to the desired camera position
 * that is free of landmark geometry; keeps camera inside rooms instead of behind walls.
 */
export function computeLandmarkCamClearance(
  walk: LandmarkWalk,
  tx: number,
  ty: number,
  tz: number,
  cx: number,
  cy: number,
  cz: number,
): number {
  const dx = cx - tx;
  const dy = cy - ty;
  const dz = cz - tz;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.01) return 1;
  const steps = Math.ceil(len / 0.3);
  let prevY = ty;
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    const y = ty + dy * f;
    if (walk.solidBetween(tx + dx * f, tz + dz * f, Math.min(prevY, y) - 0.25, Math.max(prevY, y) + 0.25)) {
      return Math.max(0, (i - 1) / steps - 0.45 / len);
    }
    prevY = y;
  }
  return 1;
}

/**
 * Player movement over a walkable landmark: climbs stair steps and slides along walls/railings.
 */
export function resolveLandmarkMoveStep(
  walk: LandmarkWalk,
  venue: VenueTheme,
  px: number,
  pz: number,
  py: number,
  nx: number,
  nz: number,
  reach: number,
  standY: (walk: LandmarkWalk, x: number, z: number, fromY: number, r: number) => number | null,
): { x: number; z: number } {
  const bounds = {
    minX: Math.min(PLAZA_BOUNDS.minX, walk.minX),
    maxX: Math.max(PLAZA_BOUNDS.maxX, walk.maxX),
    minZ: Math.min(PLAZA_BOUNDS.minZ, walk.minZ),
    maxZ: PLAZA_BOUNDS.maxZ,
  };
  const ok = (x: number, z: number): boolean => {
    const r = 0.3;
    const pts: [number, number][] = [[x, z], [x + r, z], [x - r, z], [x, z + r], [x, z - r]];
    for (const [qx, qz] of pts) {
      if (standY(walk, qx, qz, py, reach) === null) return false;
    }
    return true;
  };
  const target = resolvePlazaPosition(nx, nz, 0.65, venue, bounds);
  if (ok(target.x, target.z)) return target;
  if (ok(target.x, pz)) return { x: target.x, z: pz };
  if (ok(px, target.z)) return { x: px, z: target.z };
  return { x: px, z: pz };
}
