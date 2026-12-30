import { clamp } from './mathUtils';

export interface BallisticShot {
  vx: number;
  vy: number;
  vz: number;
}

/**
 * Exact ballistic parabola for Ecuavóley that clears the 2.85m high net at z = 4.5
 * and lands cleanly at (targetX, targetZ).
 */
export function computeEcuavoleyShot(
  px: number,
  joyX: number,
  joyY: number,
  vbx: number,
  vby: number,
  vbz: number,
  isSpike: boolean,
): BallisticShot {
  const targetX = clamp(px * 0.55 + joyX * 4.8 + (Math.random() - 0.5) * 2.2, -7.2, 7.2);
  const targetZ = isSpike
    ? clamp(-2.2 + joyY * 2.4 + (Math.random() - 0.5) * 1.2, -4.6, 1.8)
    : clamp(-1.2 + joyY * 2.2 + (Math.random() - 0.5) * 1.4, -3.8, 2.2);

  const g = 9.8;
  const fNet = clamp((4.5 - vbz) / Math.min(-0.2, targetZ - vbz), 0.14, 0.86);
  const minNetHeight = isSpike ? 3.18 : 3.75;
  const linearYAtNet = vby + fNet * (0.36 - vby);
  const neededArc = Math.max(0.18, minNetHeight - linearYAtNet);
  const tClearNet = Math.sqrt(neededArc / Math.max(0.08, 0.5 * g * fNet * (1 - fNet)));
  const flightTime = clamp(Math.max(isSpike ? 0.78 : 1.28, tClearNet), 0.65, 1.65);

  return {
    vx: (targetX - vbx) / flightTime,
    vz: (targetZ - vbz) / flightTime,
    vy: (0.36 - vby + 0.5 * g * flightTime * flightTime) / flightTime,
  };
}

/** Checks official Ecuavóley set victory (12 points with a 2-point lead). */
export function checkEcuavoleySetWinner(playerPts: number, cpuPts: number): 'player' | 'cpu' | null {
  if (playerPts >= 12 && playerPts - cpuPts >= 2) return 'player';
  if (cpuPts >= 12 && cpuPts - playerPts >= 2) return 'cpu';
  return null;
}

/** Evaluates ball ground hit: out-of-bounds faults vs court side winners. */
export function evaluateEcuavoleyLanding(
  vbx: number,
  vbz: number,
  lastTeam: 'player' | 'cpu',
): { winner: 'player' | 'cpu'; reason?: string } {
  const outOfBounds = Math.abs(vbx) > 9.15 || vbz < -6.4 || vbz > 15.4;
  if (outOfBounds) {
    return { winner: lastTeam === 'player' ? 'cpu' : 'player', reason: '¡BOLA FUERA!' };
  }
  return { winner: vbz < 4.5 ? 'player' : 'cpu' };
}
