import * as THREE from 'three';
import type { CharacterLook } from '../types';
import { animateCharacterRig, buildAnimatedCharacter, type AnimatedCharacterRig } from './characters';
import { buildEcuadorVehicleMesh } from './openWorldTraffic';
import { streetVoiceEngine } from '../voiceEngine';

export interface WantedSnapshot {
  stars: number; // 0..3
  escaping: boolean;
  reason: string | null;
}

export interface WantedDeps {
  shadowTex: THREE.CanvasTexture;
  walkable: (x: number, z: number, fromY: number) => number | null;
  onWantedChange?: (stars: number, reason: string | null) => void;
  onBusted?: (finePlatica: number) => void;
  onEscaped?: (bonusPlatica: number) => void;
}

interface CopUnit {
  rig: AnimatedCharacterRig;
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  walkPhase: number;
}

const COP_LOOK: CharacterLook = {
  skinColor: 0xc98b63,
  coatColor: 0x1e3a8a,
  pantsColor: 0x0f172a,
  accentColor: 0xfacc15,
  hatStyle: 'police_cap',
  hatColor: 0x1e3a8a,
  propType: 'none',
};

const MAX_STARS = 3;
const ESCAPE_DISTANCE = 36;
const ESCAPE_TIME_SEC = 11;
const BUST_FINE = 25;
const ESCAPE_BONUS = 20;

const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * GTA-style Ecuadorian Wanted Level ("Chapa / Nivel de Relajo") system.
 * Deterministic, zero AI cost, pooled police units + 3-star patrol car.
 */
export class OpenWorldWanted {
  readonly group = new THREE.Group();
  private cops: CopUnit[] = [];
  private patrolCar: THREE.Group | null = null;
  private patrolActive = false;
  private patrolX = 0;
  private patrolY = 0;
  private patrolZ = 0;
  private patrolYaw = 0;

  private stars = 0;
  private reason: string | null = null;
  private escapeTimer = 0;
  private escaping = false;
  private bustHold = 0;
  private heatCooldown = 0;

  constructor(private deps: WantedDeps) {
    this.group.name = 'OpenWorldWanted';
  }

  getStars(): number {
    return this.stars;
  }

  getUnitPositions(): Array<{ x: number; z: number }> {
    const out: Array<{ x: number; z: number }> = [];
    for (const cop of this.cops) {
      if (cop.active) out.push({ x: cop.x, z: cop.z });
    }
    if (this.patrolActive) out.push({ x: this.patrolX, z: this.patrolZ });
    return out;
  }

  snapshot(): WantedSnapshot {
    return {
      stars: this.stars,
      escaping: this.escaping,
      reason: this.reason,
    };
  }

  addHeat(deltaStars: number, reason: string, playerPos?: { x: number; z: number }, playerYaw = 0): void {
    if (this.heatCooldown > 0 && this.stars >= MAX_STARS) return;
    const prev = this.stars;
    this.stars = Math.min(MAX_STARS, Math.max(this.stars, 0) + Math.max(1, deltaStars));
    this.reason = reason;
    this.escapeTimer = 0;
    this.escaping = false;
    this.heatCooldown = 2.0;

    if (this.stars > prev) {
      this.deps.onWantedChange?.(this.stars, reason);
      streetVoiceEngine.speakById(
        this.stars >= 2 ? 'chapa_chase_1' : 'chapa_alert_1',
        playerPos ?? null,
        playerPos ?? null,
        playerYaw,
        900,
      );
    }
  }

  clear(): void {
    this.stars = 0;
    this.reason = null;
    this.escapeTimer = 0;
    this.escaping = false;
    this.bustHold = 0;
    for (const cop of this.cops) {
      cop.active = false;
      cop.rig.root.visible = false;
    }
    if (this.patrolCar) {
      this.patrolActive = false;
      this.patrolCar.visible = false;
    }
  }

  update(dt: number, elapsed: number, player: THREE.Vector3, playerYaw: number, playerSpeed: number): void {
    if (dt <= 0) return;
    this.heatCooldown = Math.max(0, this.heatCooldown - dt);
    if (this.stars <= 0) return;

    const targetCops = this.stars === 1 ? 1 : this.stars === 2 ? 2 : 3;
    this.ensureUnits(targetCops, player);

    let closestDist = Infinity;
    const copSpeed = this.stars === 1 ? 4.5 : this.stars === 2 ? 5.2 : 5.8;

    for (const cop of this.cops) {
      if (!cop.active) continue;
      const dx = player.x - cop.x;
      const dz = player.z - cop.z;
      const dist = Math.hypot(dx, dz);
      closestDist = Math.min(closestDist, dist);

      // Re-spawn far-behind cops ahead of player if still wanted and not escaping
      if (dist > 65) {
        cop.active = false;
        cop.rig.root.visible = false;
        continue;
      }

      const desiredYaw = Math.atan2(dx, dz);
      cop.yaw += angleTo(cop.yaw, desiredYaw) * Math.min(1, dt * 7);
      let moveSpd = 0;
      if (dist > 1.35) {
        const nx = cop.x + (dx / dist) * copSpeed * dt;
        const nz = cop.z + (dz / dist) * copSpeed * dt;
        const ny = this.deps.walkable(nx, nz, cop.y);
        if (ny !== null) {
          cop.x = nx;
          cop.y = ny;
          cop.z = nz;
          moveSpd = copSpeed;
        }
      }
      cop.walkPhase += dt * moveSpd * 3.4;
      cop.rig.root.position.set(cop.x, cop.y, cop.z);
      cop.rig.root.rotation.y = cop.yaw;
      animateCharacterRig(cop.rig, dt, elapsed, moveSpd, cop.walkPhase, { talking: dist < 8, baseScale: 1.0 });
    }

    // 3-star patrol car pursuit
    if (this.stars >= 3 && this.patrolCar && this.patrolActive) {
      const dx = player.x - this.patrolX;
      const dz = player.z - this.patrolZ;
      const dist = Math.hypot(dx, dz);
      closestDist = Math.min(closestDist, dist);
      if (dist > 4.2 && dist < 85) {
        const desiredYaw = Math.atan2(dx, dz);
        this.patrolYaw += angleTo(this.patrolYaw, desiredYaw) * Math.min(1, dt * 4);
        const speed = 9.5;
        const nx = this.patrolX + Math.sin(this.patrolYaw) * speed * dt;
        const nz = this.patrolZ + Math.cos(this.patrolYaw) * speed * dt;
        const ny = this.deps.walkable(nx, nz, this.patrolY);
        if (ny !== null) {
          this.patrolX = nx;
          this.patrolY = ny;
          this.patrolZ = nz;
        }
      }
      this.patrolCar.position.set(this.patrolX, this.patrolY, this.patrolZ);
      this.patrolCar.rotation.y = this.patrolYaw;
    }

    // Busted check: caught close on foot or stopped
    if (closestDist < 1.55 && playerSpeed < 4.5) {
      this.bustHold += dt;
      if (this.bustHold >= 1.1) {
        this.clear();
        this.deps.onBusted?.(BUST_FINE);
        return;
      }
    } else {
      this.bustHold = Math.max(0, this.bustHold - dt * 2);
    }

    // Escape check: stay away from cops until cooldown finishes
    if (closestDist > ESCAPE_DISTANCE) {
      this.escaping = true;
      this.escapeTimer += dt;
      if (this.escapeTimer >= ESCAPE_TIME_SEC) {
        this.clear();
        streetVoiceEngine.speakById('chapa_clear_1', { x: player.x, z: player.z }, { x: player.x, z: player.z }, playerYaw, 500);
        this.deps.onEscaped?.(ESCAPE_BONUS);
      }
    } else {
      this.escaping = false;
      this.escapeTimer = Math.max(0, this.escapeTimer - dt * 0.5);
    }
  }

  private ensureUnits(targetCops: number, player: THREE.Vector3): void {
    let active = this.cops.filter((c) => c.active).length;
    while (active < targetCops) {
      let cop = this.cops.find((c) => !c.active);
      if (!cop) {
        const rig = buildAnimatedCharacter(COP_LOOK, 'enemy', this.deps.shadowTex, 1.0);
        this.group.add(rig.root);
        cop = { rig, active: false, x: 0, y: 0, z: 0, yaw: 0, walkPhase: 0 };
        this.cops.push(cop);
      }
      const angle = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 10;
      const x = player.x + Math.sin(angle) * dist;
      const z = player.z + Math.cos(angle) * dist;
      const y = this.deps.walkable(x, z, player.y) ?? player.y;
      cop.x = x;
      cop.y = y;
      cop.z = z;
      cop.yaw = Math.atan2(player.x - x, player.z - z);
      cop.active = true;
      cop.rig.root.position.set(x, y, z);
      cop.rig.root.visible = true;
      active++;
    }

    if (this.stars >= 3 && !this.patrolActive) {
      if (!this.patrolCar) {
        this.patrolCar = buildEcuadorVehicleMesh('taxi', true).root;
        this.group.add(this.patrolCar);
      }
      const angle = Math.random() * Math.PI * 2;
      this.patrolX = player.x + Math.sin(angle) * 28;
      this.patrolZ = player.z + Math.cos(angle) * 28;
      this.patrolY = this.deps.walkable(this.patrolX, this.patrolZ, player.y) ?? player.y;
      this.patrolYaw = Math.atan2(player.x - this.patrolX, player.z - this.patrolZ);
      this.patrolCar.position.set(this.patrolX, this.patrolY, this.patrolZ);
      this.patrolCar.visible = true;
      this.patrolActive = true;
    }
  }

  dispose(): void {
    this.clear();
    for (const cop of this.cops) {
      (cop.rig.shadowMesh.material as THREE.Material).dispose();
    }
    this.cops = [];
    this.group.removeFromParent();
  }
}
