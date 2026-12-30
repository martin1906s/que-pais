/**
 * Shared scalar and angle math helpers used across engine subsystems.
 */

export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Frame-rate independent exponential smoothing. */
export const damp = (current: number, target: number, lambda: number, dt: number): number =>
  current + (target - current) * (1 - Math.exp(-lambda * dt));

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Shortest signed angular delta in [-π, π] from `from` to `to`. */
export const angleDiff = (from: number, to: number): number =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));
