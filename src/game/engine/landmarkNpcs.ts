import * as THREE from 'three';
import type { CharacterLook, VenueTheme } from '../types';
import { animateCharacterRig, buildAnimatedCharacter, type AnimatedCharacterRig } from './characters';
import { getLandmarkWalk, landmarkLocalToWorld, type LandmarkWalk } from './glbLandmarks';

type Kind = 'priest' | 'guard' | 'pray' | 'kneel' | 'visitor' | 'stand';

interface Spot {
  kind: Kind;
  look: CharacterLook;
  at: [number, number, number];
}

interface Npc {
  kind: Kind;
  rig: AnimatedCharacterRig;
  homeX: number;
  homeZ: number;
  y: number;
  yaw: number;
  axisX: number;
  axisZ: number;
  span: number;
  phase: number;
  walkPhase: number;
}

const NPC_SCALE = 0.99;
const VIEW_RANGE = 45;
const VIEW_HEIGHT = 14;
const CLEARANCE = 1.5;
const PACE_SPEED = 0.45;
const KNEEL_DROP = 0.42;

const person = (look: Partial<CharacterLook>): CharacterLook => ({
  skinColor: 0xd9a17b,
  coatColor: 0x334155,
  pantsColor: 0x1e293b,
  accentColor: 0xf4c430,
  hatStyle: 'none',
  hatColor: 0x292524,
  propType: 'none',
  ...look,
});

const priest = (robe: number, trim: number): CharacterLook =>
  person({ coatColor: robe, pantsColor: robe, shirtColor: 0xf8fafc, accentColor: trim, tieColor: robe });

const GUARD = person({ skinColor: 0xc98b63, coatColor: 0x1e3a8a, pantsColor: 0xf1f5f9, accentColor: 0xdc2626, tieColor: 0xdc2626, hatStyle: 'military_cap', hatColor: 0x1e3a8a, hasSash: true });
const SENTRY = person({ coatColor: 0x3f4a3c, pantsColor: 0x1c1917, accentColor: 0x78716c, hatStyle: 'police_cap', hatColor: 0x2f3a2c });

const FOLK: CharacterLook[] = [
  person({ coatColor: 0x7c2d12, pantsColor: 0x1c1917, hatStyle: 'andino', outfitStyle: 'poncho' }),
  person({ skinColor: 0xdfa984, coatColor: 0xfefce8, pantsColor: 0xbe123c, hatStyle: 'panama', hatColor: 0xf7ecd2, outfitStyle: 'pollera', hairStyle: 'braids' }),
  person({ skinColor: 0xe0b28e, coatColor: 0x334155, pantsColor: 0x0f172a, accentColor: 0x38bdf8 }),
  person({ skinColor: 0xc98b63, coatColor: 0x0f766e, pantsColor: 0x292524, hatStyle: 'cap', hatColor: 0x0f766e }),
  person({ coatColor: 0xf8fafc, pantsColor: 0x57534e, hatStyle: 'panama', hatColor: 0xf7ecd2, outfitStyle: 'guayabera' }),
  person({ skinColor: 0xe0b28e, coatColor: 0x9f1239, pantsColor: 0x1e293b, hairStyle: 'long', hairColor: 0x2a1a12 }),
];

const OFFICIALS: CharacterLook[] = [
  person({ coatColor: 0x1f2937, pantsColor: 0x111827, accentColor: 0x1d4ed8 }),
  person({ skinColor: 0xe0b28e, coatColor: 0x4b2e2a, pantsColor: 0x1c1917, hairStyle: 'long' }),
  person({ skinColor: 0xc98b63, coatColor: 0x1e3a5f, pantsColor: 0x0f172a, accentColor: 0xca8a04 }),
];

const spot = (kind: Kind, x: number, y: number, z: number, look: CharacterLook): Spot => ({ kind, at: [x, y, z], look });
const folk = (kind: Kind, x: number, y: number, z: number, i: number): Spot => spot(kind, x, y, z, FOLK[i % FOLK.length]);
const official = (kind: Kind, x: number, y: number, z: number, i: number): Spot => spot(kind, x, y, z, OFFICIALS[i % OFFICIALS.length]);

const PALACE: Spot[] = [
  spot('guard', -2.5, 0.15, 401.5, GUARD),
  spot('guard', 2.5, 0.15, 401.5, GUARD),
  official('stand', 3, 0.15, 397, 1),
  folk('visitor', -16, 0.15, 378, 2),
  folk('visitor', 17, 0.15, 372, 5),
  folk('visitor', 0, 3.32, 380, 4),
  official('visitor', -24, 6.5, 390.8, 0),
  official('stand', -31, 6.5, 389, 1),
  official('stand', 15, 6.5, 392.2, 2),
  official('visitor', 35.9, 6.5, 368, 0),
];

const VENUE_SPOTS: Partial<Record<VenueTheme, Spot[]>> = {
  carondelet: PALACE,
  gradas_garcia_moreno: PALACE,
  basilica_quito: [
    spot('priest', 0, 3.51, -89.5, priest(0xe7e5e4, 0xca8a04)),
    folk('kneel', 0, 3, -40, 1),
    folk('pray', 0, 3, -58, 0),
    folk('kneel', -3.8, 3, -33, 5),
    folk('pray', 3.8, 3, -47, 2),
    folk('visitor', -12, 3, -30, 3),
    folk('visitor', 12, 3, -52, 4),
    folk('visitor', -12, 3, -66, 2),
    spot('guard', 2.2, 3, -6, SENTRY),
  ],
  catedral_cuenca: [
    spot('priest', 120, 2.1, -79, priest(0x17171a, 0xf8fafc)),
    folk('kneel', 120, 1.2, -30, 1),
    folk('pray', 117, 1.2, -45, 0),
    folk('kneel', 123, 1.2, -55, 5),
    folk('visitor', 109.25, 1.2, -40, 3),
    folk('visitor', 130.75, 1.2, -25, 4),
  ],
  casa_del_arbol_banos: [
    folk('visitor', -205, 10, -4, 2),
    folk('visitor', -196, 10, 3, 5),
    folk('stand', -200, 10, 6, 3),
    folk('stand', -202.5, 10, -1, 1),
    folk('visitor', -193, 10, -3, 4),
    folk('visitor', -208, 10, 4, 0),
  ],
  panecillo_quito: [
    folk('visitor', -152.5, 20.05, 429, 2),
    folk('stand', -147.5, 20.05, 433, 5),
    folk('visitor', -144.5, 31, 430, 4),
    folk('stand', -155.5, 31, 430, 3),
    folk('visitor', -150, 31, 435.5, 1),
    folk('visitor', -162, 20, 442, 0),
    folk('visitor', -138, 20, 442, 2),
  ],
  las_penas_guayaquil: [
    folk('kneel', 142.1, 60, 413.4, 1),
    folk('pray', 146, 60, 410, 4),
    spot('priest', 144, 60, 408.2, priest(0x17171a, 0xf8fafc)),
    folk('visitor', 152, 60, 418, 2),
    folk('visitor', 158, 60, 404, 5),
    folk('stand', 146, 60, 402, 3),
    folk('visitor', 162.75, 60, 411.95, 4),
  ],
  laguna_quilotoa: [
    folk('stand', 247, 30, 66, 3),
    folk('visitor', 253, 30, 66, 5),
  ],
};

const NUDGES: [number, number][] = [[0, 0]];
for (const r of [0.4, 0.8, 1.3, 1.9]) {
  for (let i = 0; i < 8; i++) NUDGES.push([Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r]);
}

function standable(walk: LandmarkWalk, x: number, z: number, y: number): number | null {
  if (walk.waterAt(x, z) !== null) return null;
  const g = walk.standAt(x, z, y, 0.3);
  if (g === null || Math.abs(g - y) > 0.3) return null;
  for (const [dx, dz] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) {
    const side = walk.standAt(x + dx, z + dz, g, 0.3);
    if (side === null || Math.abs(side - g) > 0.3) return null;
  }
  return g;
}

let plumeParts: [THREE.BufferGeometry, THREE.Material, number][] | null = null;
let robeGeo: THREE.BufferGeometry | null = null;
const robeMats = new Map<number, THREE.MeshStandardMaterial>();

function addPlume(rig: AnimatedCharacterRig): void {
  if (!plumeParts) {
    const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.35, metalness: 0.7 });
    plumeParts = [
      [new THREE.CylinderGeometry(0.018, 0.026, 0.05, 8), gold, 0.245],
      [new THREE.SphereGeometry(0.038, 10, 8).scale(1, 2.2, 1), red, 0.34],
    ];
  }
  for (const [geo, mat, height] of plumeParts) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, height, 0.07);
    rig.headGroup.add(mesh);
  }
}

function addRobe(rig: AnimatedCharacterRig, color: number): void {
  robeGeo ??= new THREE.CylinderGeometry(0.2, 0.31, 0.98, 18, 1, true).scale(1, 1, 0.72);
  let mat = robeMats.get(color);
  if (!mat) robeMats.set(color, (mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide })));
  const robe = new THREE.Mesh(robeGeo, mat);
  robe.position.y = 0.55;
  robe.receiveShadow = true;
  rig.bodyPivot.add(robe);
}

export class LandmarkNpcs {
  private group = new THREE.Group();
  private walk: LandmarkWalk | null = null;
  private npcs: Npc[] = [];

  constructor(
    private source: { walk: typeof getLandmarkWalk; toWorld: typeof landmarkLocalToWorld; range?: number } = {
      walk: getLandmarkWalk,
      toWorld: landmarkLocalToWorld,
    },
  ) {}

  update(
    venue: VenueTheme,
    dt: number,
    elapsed: number,
    player: THREE.Vector3,
    parent: THREE.Group,
    shadowTex: THREE.CanvasTexture,
    avoid: () => { x: number; y?: number; z: number }[],
  ): void {
    const walk = this.source.walk(venue);
    if (!walk) return;
    if (walk !== this.walk || this.group.parent !== parent) {
      this.walk = walk;
      this.spawn(venue, walk, parent, shadowTex, avoid());
    }
    for (const npc of this.npcs) this.animate(npc, dt, elapsed, player);
  }

  private spawn(
    venue: VenueTheme,
    walk: LandmarkWalk,
    parent: THREE.Group,
    shadowTex: THREE.CanvasTexture,
    avoid: { x: number; y?: number; z: number }[],
  ): void {
    this.group.removeFromParent();
    this.group = new THREE.Group();
    this.group.name = 'LandmarkNpcs';
    parent.add(this.group);
    this.npcs = [];
    const taken: THREE.Vector3[] = [];
    for (const [index, s] of (VENUE_SPOTS[venue] ?? []).entries()) {
      const target = this.source.toWorld(venue, ...s.at);
      if (!target) continue;
      let at: THREE.Vector3 | null = null;
      for (const [dx, dz] of NUDGES) {
        const x = target.x + dx;
        const z = target.z + dz;
        const g = standable(walk, x, z, target.y);
        if (g === null) continue;
        if (avoid.some((p) => Math.abs(g - (p.y ?? 0)) < 2 &&Math.hypot(p.x - x, p.z - z) < CLEARANCE)) continue;
        if (taken.some((p) => Math.abs(p.y - g) < 2 && Math.hypot(p.x - x, p.z - z) < CLEARANCE)) continue;
        at = new THREE.Vector3(x, g, z);
        break;
      }
      if (!at) continue;
      taken.push(at);

      const yaw = s.kind === 'priest' || s.kind === 'guard' ? 0 : s.kind === 'pray' || s.kind === 'kneel' ? Math.PI : (index * 2.4) % (Math.PI * 2);
      let axisX = 0;
      let axisZ = 0;
      let span = 0;
      if (s.kind === 'visitor') {
        for (let turn = 0; turn < 4 && !span; turn++) {
          const a = yaw + (turn * Math.PI) / 4;
          const free = [-0.75, -0.4, 0.4, 0.75].every((d) => standable(walk, at.x + Math.sin(a) * d, at.z + Math.cos(a) * d, at.y) !== null);
          if (!free) continue;
          axisX = Math.sin(a);
          axisZ = Math.cos(a);
          span = 0.75;
        }
      }

      const rig = buildAnimatedCharacter(s.look, 'ally', shadowTex, NPC_SCALE);
      rig.root.traverse((o) => {
        o.castShadow = false;
      });
      if (s.kind === 'priest') addRobe(rig, s.look.coatColor);
      if (s.look === GUARD) addPlume(rig);
      rig.root.position.copy(at);
      rig.root.rotation.y = yaw;
      this.group.add(rig.root);
      this.npcs.push({ kind: s.kind, rig, homeX: at.x, homeZ: at.z, y: at.y, yaw, axisX, axisZ, span, phase: index * 1.7, walkPhase: index });
    }
  }

  private animate(npc: Npc, dt: number, elapsed: number, player: THREE.Vector3): void {
    const { rig, kind } = npc;
    const near = Math.abs(npc.y - player.y) < VIEW_HEIGHT && Math.hypot(npc.homeX - player.x, npc.homeZ - player.z) < (this.source.range ?? VIEW_RANGE);
    rig.root.visible = near;
    if (!near) return;

    let speed = 0;
    let yaw = npc.yaw;
    if (npc.span) {
      const cycle = elapsed * (PACE_SPEED / npc.span) * 0.5 + npc.phase;
      const wave = Math.sin(cycle);
      const slope = Math.cos(cycle);
      const offset = THREE.MathUtils.clamp(wave * 1.4, -1, 1) * npc.span;
      const x = npc.homeX + npc.axisX * offset;
      const z = npc.homeZ + npc.axisZ * offset;
      const ground = this.walk?.standAt(x, z, rig.root.position.y, 0.3) ?? npc.y;
      rig.root.position.set(x, ground, z);
      if (Math.abs(wave) * 1.4 < 1) {
        speed = 0.7;
        npc.walkPhase += dt * 4;
        yaw = Math.atan2(npc.axisX * slope, npc.axisZ * slope);
      }
    }
    const turn = Math.atan2(Math.sin(yaw - rig.root.rotation.y), Math.cos(yaw - rig.root.rotation.y));
    rig.root.rotation.y += turn * Math.min(1, dt * 4);

    animateCharacterRig(rig, dt, elapsed, speed, npc.walkPhase, {
      talking: kind === 'priest',
      baseScale: NPC_SCALE,
    });

    if (kind === 'guard') {
      rig.headGroup.rotation.set(0, Math.sin(elapsed * 0.3 + npc.phase) * 0.12, 0);
    } else if (kind === 'pray' || kind === 'kneel') {
      rig.headGroup.rotation.set(0.28 + Math.sin(elapsed * 0.7 + npc.phase) * 0.04, 0, 0);
      const { joints } = rig;
      rig.leftArm.rotation.set(-0.5, 0, 0.1);
      rig.rightArm.rotation.set(-0.5, 0, -0.1);
      joints.elbowL.rotation.set(-1.45, 0, 0.6);
      joints.elbowR.rotation.set(-1.45, 0, -0.6);
      if (kind === 'kneel') {
        rig.bodyPivot.position.y = -KNEEL_DROP;
        rig.leftLeg.rotation.set(0, 0, 0);
        rig.rightLeg.rotation.set(0, 0, 0);
        joints.kneeL.rotation.set(1.55, 0, 0);
        joints.kneeR.rotation.set(1.55, 0, 0);
        joints.ankleL.rotation.set(0.5, 0, 0);
        joints.ankleR.rotation.set(0.5, 0, 0);
      }
    }
  }
}
