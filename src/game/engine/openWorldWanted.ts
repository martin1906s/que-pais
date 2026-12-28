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
  groundY?: (x: number, z: number) => number;
  onWantedChange?: (stars: number, reason: string | null) => void;
  onBusted?: (finePlatica: number) => void;
  onEscaped?: (bonusPlatica: number) => void;
  onRoadblockSmash?: () => void;
}

interface CopUnit {
  rig: AnimatedCharacterRig;
  visionCone: THREE.Mesh;
  visionMat: THREE.MeshBasicMaterial;
  baton: THREE.Mesh;
  strobeMat: THREE.MeshBasicMaterial;
  alertOrb: THREE.Mesh;
  alertMat: THREE.MeshBasicMaterial;
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  walkPhase: number;
  trippedTimer: number;
  sawPlayer: boolean;
  state: 'chase' | 'search' | 'arrest' | 'tripped';
}

const COP_VISION_RANGE = 22;
const COP_VISION_COS = Math.cos((52 * Math.PI) / 180); // 104° total forward vision cone
const COP_CLOSE_SENSE = 4.2; // Hearing/peripheral radius behind the officer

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

  // 2-star Police Roadblock (crossed patrol cruisers + orange cones)
  private roadblockGroup: THREE.Group | null = null;
  private roadblockActive = false;
  private roadblockX = 0;
  private roadblockZ = 0;
  private roadblockCones: THREE.Mesh[] = [];
  private roadblockSmashed = false;

  // 3-star Police Helicopter with spinning rotor, realistic fly-in approach & fly-away departure
  private policeHeli: THREE.Group | null = null;
  private heliRotor: THREE.Group | null = null;
  private heliSearchlight: THREE.Mesh | null = null;
  private heliActive = false;
  private heliDeparting = false;
  private heliX = 0;
  private heliY = 40;
  private heliZ = 0;
  private heliAngle = 0;

  private stars = 0;
  private reason: string | null = null;
  private escapeTimer = 0;
  private escaping = false;
  private bustHold = 0;
  private heatCooldown = 0;
  private lastSeenX = 0;
  private lastSeenZ = 0;
  private hasLineOfSight = false;

  constructor(private deps: WantedDeps) {
    this.group.name = 'OpenWorldWanted';
  }

  getStars(): number {
    return this.stars;
  }

  getUnitPositions(): Array<{ x: number; z: number; yaw?: number; searching?: boolean }> {
    const out: Array<{ x: number; z: number; yaw?: number; searching?: boolean }> = [];
    for (const cop of this.cops) {
      if (cop.active) out.push({ x: cop.x, z: cop.z, yaw: cop.yaw, searching: !cop.sawPlayer });
    }
    if (this.patrolActive) out.push({ x: this.patrolX, z: this.patrolZ, yaw: this.patrolYaw, searching: !this.hasLineOfSight });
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
    if (playerPos) {
      this.lastSeenX = playerPos.x;
      this.lastSeenZ = playerPos.z;
      this.hasLineOfSight = true;
    }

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

  /** Comically trips chasing Chapa officers hit by Carnaval foam or knockback! */
  tripNearby(x: number, z: number, radius = 6.5): number {
    let tripped = 0;
    for (const cop of this.cops) {
      if (!cop.active || cop.trippedTimer > 0) continue;
      if (Math.hypot(cop.x - x, cop.z - z) <= radius) {
        cop.trippedTimer = 3.5;
        tripped++;
      }
    }
    return tripped;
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
      cop.visionCone.visible = false;
    }
    if (this.patrolCar) {
      this.patrolActive = false;
      this.patrolCar.visible = false;
    }
    if (this.roadblockGroup) {
      this.roadblockActive = false;
      this.roadblockSmashed = false;
      this.roadblockGroup.visible = false;
    }
    if (this.policeHeli && this.heliActive) {
      // Fly away smoothly instead of popping out of mid-air!
      this.heliDeparting = true;
    }
  }

  update(dt: number, elapsed: number, player: THREE.Vector3, playerYaw: number, playerSpeed: number): void {
    if (dt <= 0) return;
    this.heatCooldown = Math.max(0, this.heatCooldown - dt);

    // Smooth fly-away departure for the Police Helicopter after wanted clears
    if (this.stars <= 0) {
      if (this.heliDeparting && this.policeHeli) {
        this.heliX += Math.sin(this.policeHeli.rotation.y) * 28 * dt;
        this.heliZ += Math.cos(this.policeHeli.rotation.y) * 28 * dt;
        this.heliY += 11 * dt;
        this.policeHeli.position.set(this.heliX, this.heliY, this.heliZ);
        this.policeHeli.rotation.x = 0.14;
        if (this.heliRotor) this.heliRotor.rotation.y += dt * 24;
        if (Math.hypot(this.heliX - player.x, this.heliZ - player.z) > 130 || this.heliY > 95) {
          this.heliActive = false;
          this.heliDeparting = false;
          this.policeHeli.visible = false;
        }
      }
      return;
    }

    const targetCops = this.stars === 1 ? 1 : this.stars === 2 ? 2 : 3;
    this.ensureUnits(targetCops, player, playerYaw);

    let closestDist = Infinity;
    let closestBustDist = Infinity;
    let anySeesPlayer = false;
    const copSpeed = this.stars === 1 ? 4.8 : this.stars === 2 ? 5.5 : 6.1;
    const strobeRed = Math.floor(elapsed * 6.5) % 2 === 0;

    for (const cop of this.cops) {
      if (!cop.active) continue;
      if (cop.trippedTimer > 0) {
        cop.state = 'tripped';
        cop.trippedTimer = Math.max(0, cop.trippedTimer - dt);
        cop.rig.root.rotation.x = cop.trippedTimer > 0.3 ? -Math.PI * 0.45 : 0;
        cop.rig.root.position.set(cop.x, cop.y + (cop.trippedTimer > 0.3 ? 0.2 : 0), cop.z);
        cop.visionCone.visible = false;
        cop.alertOrb.visible = false;
        continue;
      }
      const dx = player.x - cop.x;
      const dz = player.z - cop.z;
      const dy = Math.abs(player.y - cop.y);
      const dist = Math.hypot(dx, dz);
      closestDist = Math.min(closestDist, dist);
      // 3D Bust check: ONLY reachable if on the same vertical level (< 2.2m height diff)!
      if (dy < 2.2) {
        closestBustDist = Math.min(closestBustDist, dist);
      }

      // Reduced realistic vision cone check (forward 104° up to 22m, or 4.2m close proximity if not way up in the air)
      const fwdX = Math.sin(cop.yaw);
      const fwdZ = Math.cos(cop.yaw);
      const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      const sees =
        dy < 14 &&
        (dist <= COP_CLOSE_SENSE || (dist <= COP_VISION_RANGE && dot >= COP_VISION_COS));
      cop.sawPlayer = sees;
      if (sees) {
        anySeesPlayer = true;
        this.lastSeenX = player.x;
        this.lastSeenZ = player.z;
      }

      if (dist > 65) {
        cop.active = false;
        cop.rig.root.visible = false;
        cop.visionCone.visible = false;
        continue;
      }

      // Chase if spotted; otherwise search toward last-known position & sweep vision cone
      const targetX = sees ? player.x : this.lastSeenX;
      const targetZ = sees ? player.z : this.lastSeenZ;
      const tdx = targetX - cop.x;
      const tdz = targetZ - cop.z;
      const tDist = Math.hypot(tdx, tdz);

      let moveSpd = 0;
      if (sees && dist < 2.4 && dy < 2.2) {
        cop.state = 'arrest';
        const desiredYaw = Math.atan2(dx, dz);
        cop.yaw += angleTo(cop.yaw, desiredYaw) * Math.min(1, dt * 10);
      } else if (tDist > 1.4) {
        cop.state = sees ? 'chase' : 'search';
        const desiredYaw = Math.atan2(tdx, tdz);
        cop.yaw += angleTo(cop.yaw, desiredYaw) * Math.min(1, dt * 6.5);
        const spd = sees ? copSpeed : copSpeed * 0.65;
        const nx = cop.x + (tdx / tDist) * spd * dt;
        const nz = cop.z + (tdz / tDist) * spd * dt;
        const ny = this.deps.walkable(nx, nz, cop.y);
        if (ny !== null) {
          cop.x = nx;
          cop.y = ny;
          cop.z = nz;
          moveSpd = spd;
        }
      } else {
        cop.state = 'search';
        // Reached last-known spot without sighting player -> tactical left/right sweep!
        cop.yaw += Math.sin(elapsed * 2.1 + cop.x) * dt * 1.65;
      }

      cop.walkPhase += dt * moveSpd * 3.6;
      cop.rig.root.position.set(cop.x, cop.y, cop.z);
      cop.rig.root.rotation.y = cop.yaw;
      // Pro tactical body posture per state: aggressive sprint lean, search crouch, or arrest stance
      const targetLeanX = cop.state === 'chase' && moveSpd > 2 ? 0.14 : cop.state === 'arrest' ? -0.06 : 0.04;
      cop.rig.root.rotation.x += (targetLeanX - cop.rig.root.rotation.x) * Math.min(1, dt * 10);
      cop.rig.root.scale.y = cop.state === 'search' ? 0.95 : 1.0;

      // Animate police baton (raised halt gesture during arrest, rhythmic swing during sprint)
      if (cop.state === 'arrest') {
        cop.baton.rotation.x = -1.15 + Math.sin(elapsed * 12) * 0.25;
      } else if (cop.state === 'chase') {
        cop.baton.rotation.x = Math.sin(cop.walkPhase) * 0.65 - 0.35;
      } else {
        cop.baton.rotation.x = 0.2;
      }

      // Flashing tactical shoulder strobe & overhead status indicator
      cop.strobeMat.color.setHex(strobeRed ? 0xef4444 : 0x3b82f6);
      cop.alertOrb.visible = true;
      cop.alertOrb.position.y = 2.25 + Math.sin(elapsed * 6) * 0.07;
      cop.alertOrb.rotation.y = elapsed * 3.2;
      cop.alertMat.color.setHex(cop.state === 'search' ? 0xf59e0b : 0xef4444);

      cop.visionCone.visible = true;
      cop.visionCone.position.set(cop.x, cop.y + 0.14, cop.z);
      cop.visionCone.rotation.y = cop.yaw;
      cop.visionMat.color.setHex(sees ? 0xef4444 : 0xf59e0b);
      cop.visionMat.opacity = sees ? 0.24 : 0.14;
      animateCharacterRig(cop.rig, dt, elapsed, moveSpd, cop.walkPhase, { talking: sees && dist < 8, baseScale: 1.0 });
    }
    this.hasLineOfSight = anySeesPlayer;

    // 3-star patrol car pursuit (only busts if on same vertical level!)
    if (this.stars >= 3 && this.patrolCar && this.patrolActive) {
      const dx = player.x - this.patrolX;
      const dz = player.z - this.patrolZ;
      const dy = Math.abs(player.y - this.patrolY);
      const dist = Math.hypot(dx, dz);
      closestDist = Math.min(closestDist, dist);
      if (dy < 2.5) closestBustDist = Math.min(closestBustDist, dist);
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

    // 2-star Police Roadblock check (smash through cones at speed!)
    if (this.stars >= 2 && this.roadblockActive && this.roadblockGroup) {
      const rDist = Math.hypot(player.x - this.roadblockX, player.z - this.roadblockZ);
      if (!this.roadblockSmashed && rDist < 5.2 && playerSpeed > 7.5) {
        this.roadblockSmashed = true;
        this.deps.onRoadblockSmash?.();
      }
      if (this.roadblockSmashed) {
        for (let i = 0; i < this.roadblockCones.length; i++) {
          const c = this.roadblockCones[i];
          c.position.y += dt * 3.5;
          c.position.z += dt * (i % 2 === 0 ? 9 : -9);
          c.rotation.x += dt * 10;
        }
      }
      // Reposition roadblock if player drove far past it
      if (rDist > 85) {
        this.roadblockActive = false;
        this.roadblockGroup.visible = false;
      }
    }

    // 3-star Police Helicopter flying in smoothly from horizon & orbiting overhead with banking
    if (this.stars >= 3 && this.heliActive && this.policeHeli) {
      this.heliDeparting = false;
      this.heliAngle += dt * 0.72;
      const groundAtPlayer = this.safeGroundY(player.x, player.z, player.y);
      const targetX = player.x + Math.cos(this.heliAngle) * 18;
      const targetZ = player.z + Math.sin(this.heliAngle) * 18;
      const targetY = Math.max(player.y + 16, groundAtPlayer + 18) + Math.sin(elapsed * 1.4) * 1.1;

      const dx = targetX - this.heliX;
      const dy = targetY - this.heliY;
      const dz = targetZ - this.heliZ;
      const dist = Math.hypot(dx, dz) || 1;
      const flySpeed = Math.min(34, Math.max(12, dist * 1.4));
      const step = Math.min(dist, flySpeed * dt);
      this.heliX += (dx / dist) * step;
      this.heliZ += (dz / dist) * step;
      this.heliY += dy * Math.min(1, dt * 2.4);

      this.policeHeli.position.set(this.heliX, this.heliY, this.heliZ);
      const aimYaw = Math.atan2(player.x - this.heliX, player.z - this.heliZ);
      this.policeHeli.rotation.y += angleTo(this.policeHeli.rotation.y, aimYaw) * Math.min(1, dt * 4);
      // Realistic nose-down pitch when flying fast toward player, gentle bank when orbiting
      const desiredPitch = dist > 26 ? 0.22 : 0.06;
      this.policeHeli.rotation.x += (desiredPitch - this.policeHeli.rotation.x) * Math.min(1, dt * 4);
      this.policeHeli.rotation.z += (-0.16 - this.policeHeli.rotation.z) * Math.min(1, dt * 4);
      if (this.heliRotor) this.heliRotor.rotation.y += dt * 26;
      if (this.heliSearchlight) {
        this.heliSearchlight.rotation.x = 0.55 + Math.sin(elapsed * 2.2) * 0.08;
      }
    }

    // Busted check: ONLY caught if an officer/patrol is physically close in 3D (never while hovering in a helicopter!)
    if (closestBustDist < 1.65 && playerSpeed < 4.5) {
      this.bustHold += dt;
      if (this.bustHold >= 1.2) {
        this.clear();
        this.deps.onBusted?.(BUST_FINE);
        return;
      }
    } else {
      this.bustHold = Math.max(0, this.bustHold - dt * 2);
    }

    // Escape check: stay outside police vision cones (or far away) until search timer expires
    if (!anySeesPlayer || closestDist > ESCAPE_DISTANCE) {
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

  /** Always grounds surface units on real terrain — NEVER floats them at player's airborne Y! */
  private safeGroundY(x: number, z: number, fallbackY: number): number {
    if (this.deps.groundY) return this.deps.groundY(x, z);
    const w = this.deps.walkable(x, z, 0);
    return w !== null ? w : Math.min(fallbackY, 0);
  }

  private ensureUnits(targetCops: number, player: THREE.Vector3, playerYaw = 0): void {
    const groundAtPlayer = this.safeGroundY(player.x, player.z, player.y);
    const playerAirborne = player.y > groundAtPlayer + 6.5;

    let active = this.cops.filter((c) => c.active).length;
    while (active < targetCops && !playerAirborne) {
      let cop = this.cops.find((c) => !c.active);
      if (!cop) {
        const rig = buildAnimatedCharacter(COP_LOOK, 'enemy', this.deps.shadowTex, 1.0);
        // Pro Ecuadorian Police Tactical Gear: reflective neon vest, shoulder radio strobe, baton & status marker
        const vest = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.44, 0.3),
          new THREE.MeshStandardMaterial({ color: 0xd9f99d, roughness: 0.4, metalness: 0.15 }),
        );
        vest.position.set(0, 1.06, 0.01);
        const strobeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), strobeMat);
        strobe.position.set(-0.22, 1.32, 0.08);
        const baton = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.032, 0.56, 6),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.4 }),
        );
        baton.position.set(0.32, 0.96, 0.24);
        const alertMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const alertOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), alertMat);
        alertOrb.position.set(0, 2.25, 0);
        rig.root.add(vest, strobe, baton, alertOrb);

        const visionMat = new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        // Ground-projected 104° vision wedge pointing along +Z
        const wedgeGeo = new THREE.CircleGeometry(COP_VISION_RANGE, 16, Math.PI * 0.5 - (52 * Math.PI) / 180, (104 * Math.PI) / 180);
        wedgeGeo.rotateX(-Math.PI / 2);
        const visionCone = new THREE.Mesh(wedgeGeo, visionMat);
        visionCone.visible = false;
        this.group.add(rig.root, visionCone);
        cop = {
          rig,
          visionCone,
          visionMat,
          baton,
          strobeMat,
          alertOrb,
          alertMat,
          active: false,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          walkPhase: 0,
          trippedTimer: 0,
          sawPlayer: false,
          state: 'chase',
        };
        this.cops.push(cop);
      }
      const angle = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 10;
      const x = player.x + Math.sin(angle) * dist;
      const z = player.z + Math.cos(angle) * dist;
      const y = this.safeGroundY(x, z, groundAtPlayer);
      cop.x = x;
      cop.y = y;
      cop.z = z;
      cop.yaw = Math.atan2(player.x - x, player.z - z);
      cop.active = true;
      cop.rig.root.position.set(x, y, z);
      cop.rig.root.visible = true;
      active++;
    }

    if (this.stars >= 3 && !this.patrolActive && !playerAirborne) {
      if (!this.patrolCar) {
        this.patrolCar = buildEcuadorVehicleMesh('taxi', true).root;
        this.group.add(this.patrolCar);
      }
      const angle = Math.random() * Math.PI * 2;
      this.patrolX = player.x + Math.sin(angle) * 28;
      this.patrolZ = player.z + Math.cos(angle) * 28;
      this.patrolY = this.safeGroundY(this.patrolX, this.patrolZ, groundAtPlayer);
      this.patrolYaw = Math.atan2(player.x - this.patrolX, player.z - this.patrolZ);
      this.patrolCar.position.set(this.patrolX, this.patrolY, this.patrolZ);
      this.patrolCar.visible = true;
      this.patrolActive = true;
    }

    // 2-star Police Roadblock spawned 32m ahead on solid ground (NEVER in mid-air!)
    if (this.stars >= 2 && !this.roadblockActive && !playerAirborne) {
      if (!this.roadblockGroup) {
        this.roadblockGroup = this.buildRoadblock();
        this.group.add(this.roadblockGroup);
      }
      this.roadblockX = player.x + Math.sin(playerYaw) * 32;
      this.roadblockZ = player.z + Math.cos(playerYaw) * 32;
      const ry = this.safeGroundY(this.roadblockX, this.roadblockZ, groundAtPlayer);
      this.roadblockGroup.position.set(this.roadblockX, ry, this.roadblockZ);
      this.roadblockGroup.rotation.y = playerYaw;
      for (let i = 0; i < this.roadblockCones.length; i++) {
        this.roadblockCones[i].position.set(-3.2 + i * 1.6, 0.32, 0);
        this.roadblockCones[i].rotation.set(0, 0, 0);
      }
      this.roadblockSmashed = false;
      this.roadblockGroup.visible = true;
      this.roadblockActive = true;
    }

    // 3-star Police Helicopter spawns far on the horizon (105m away) and flies in smoothly!
    if (this.stars >= 3 && (!this.heliActive || this.heliDeparting)) {
      if (!this.policeHeli) {
        const built = this.buildPoliceHelicopter();
        this.policeHeli = built.root;
        this.heliRotor = built.rotor;
        this.heliSearchlight = built.beam;
        this.group.add(this.policeHeli);
      }
      if (!this.heliActive) {
        const approachAngle = playerYaw + Math.PI * 0.35;
        this.heliX = player.x + Math.sin(approachAngle) * 105;
        this.heliZ = player.z + Math.cos(approachAngle) * 105;
        this.heliY = Math.max(player.y + 28, groundAtPlayer + 36);
        this.policeHeli.position.set(this.heliX, this.heliY, this.heliZ);
        this.policeHeli.rotation.y = Math.atan2(player.x - this.heliX, player.z - this.heliZ);
      }
      this.heliDeparting = false;
      this.policeHeli.visible = true;
      this.heliActive = true;
    }
  }

  private buildRoadblock(): THREE.Group {
    const g = new THREE.Group();
    const carL = buildEcuadorVehicleMesh('taxi', true).root;
    carL.position.set(-5.2, 0, 0.4);
    carL.rotation.y = Math.PI * 0.35;
    const carR = buildEcuadorVehicleMesh('taxi', true).root;
    carR.position.set(5.2, 0, -0.4);
    carR.rotation.y = -Math.PI * 0.35;
    g.add(carL, carR);

    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    this.roadblockCones = [];
    for (let i = 0; i < 5; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.64, 8), coneMat);
      cone.position.set(-3.2 + i * 1.6, 0.32, 0);
      this.roadblockCones.push(cone);
      g.add(cone);
    }
    return g;
  }

  private buildPoliceHelicopter(): { root: THREE.Group; rotor: THREE.Group; beam: THREE.Mesh } {
    const root = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.32, metalness: 0.45 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.3 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.1, metalness: 0.85, transparent: true, opacity: 0.55 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.45, 4.4), hullMat);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.36, 4.44), whiteMat);
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.9, 1.5), glassMat);
    cockpit.position.set(0, 0.15, 2.2);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 3.8), hullMat);
    tail.position.set(0, 0.25, -3.6);

    const rotor = new THREE.Group();
    rotor.position.set(0, 1.0, 0);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.06, 0.28), bladeMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 7.2), bladeMat);
    rotor.add(b1, b2);

    // Sweeping night searchlight cone pointing down toward the player
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 22, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef9c3,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    beam.position.set(0, -10.5, 4.5);
    beam.rotation.x = 0.55;

    root.add(body, stripe, cockpit, tail, rotor, beam);
    return { root, rotor, beam };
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
