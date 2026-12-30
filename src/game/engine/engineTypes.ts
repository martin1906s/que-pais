import * as THREE from 'three';
import type {
  ActiveDialogue,
  CharacterLook,
  EnemyArchetype,
  EraObjectiveSpec,
  GameOutcome,
  GamePhase,
  HudSnapshot,
  RunStats,
} from '../types';
import type { AnimatedCharacterRig } from './characters';

export interface EngineCallbacks {
  onPhaseChange: (phase: GamePhase, outcome: GameOutcome, stats: RunStats, eraIndex: number) => void;
  onHudUpdate: (hud: HudSnapshot) => void;
  onDialogueChange: (dialogue: ActiveDialogue | null) => void;
  onProgressUnlock: (completedEra: number, score: number, stars?: number) => void;
  onWalletChange: (deltaPlatica: number) => void;
  onRelicFound?: (eraId: string) => void;
  onEndlessWave?: (wave: number) => void;
  onAchievement?: (achievementId: string) => void;
  onDailyComplete?: () => void;
  onToggleSummary?: () => void;
  onSceneLoading?: (loading: boolean) => void;
  onArcadeComplete?: (mode: 'ecuavoley' | 'coches', won: boolean, place?: number) => void;
}

export interface ObjectiveActor {
  spec: EraObjectiveSpec;
  group: THREE.Group;
  collected: boolean;
  hp: number;
  beaconRing: THREE.Mesh;
  citizenRig?: AnimatedCharacterRig;
}

export interface EnemyActor {
  archetype: EnemyArchetype;
  name: string;
  rig: AnimatedCharacterRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  patrolAngle: number;
  facing: number;
  walkPhase: number;
  state: 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'stunned';
  stateTimer: number;
  attackCooldown: number;
  chargeDirX: number;
  chargeDirZ: number;
  telegraphRing: THREE.Mesh;
  visionCone?: THREE.Mesh;
  hasToken: boolean;
  hp: number;
  maxHp: number;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  hpBarMat: THREE.MeshBasicMaterial;
  hasShield?: boolean;
}

export interface AllyActor {
  rig: AnimatedCharacterRig;
  x: number;
  z: number;
  facing: number;
  walkPhase: number;
  life: number;
  bumpCooldown: number;
  role: 'empuje' | 'distractor' | 'apoyo';
  roleCd: number;
}

export type RoleNpcKind = 'vendedor' | 'reportero' | 'musico' | 'ciudadano';

export interface RoleNpcActor {
  kind: RoleNpcKind;
  label: string;
  rig: AnimatedCharacterRig;
  halo: THREE.Mesh;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  facing: number;
  walkPhase: number;
  cooldown: number;
}

export interface BonusPickup {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  collected: boolean;
  life: number;
}

export interface Projectile {
  active: boolean;
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  deflected?: boolean;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  colorHex: number;
}

/** Max drop the player follows while walking down (stairs/ramps); more than this is a fall. */
export const LANDMARK_STEP_DOWN = 0.75;
/** Free camera: lowest orbit pitch above the horizon, and how far below it the input goes to look straight up. */
export const FREE_CAM_MIN_ORBIT = 0.08;
export const FREE_CAM_SKY_PITCH = 1.2;
/** Key light strength per unit of era.sunIntensity (physically based lighting, r155+). */
export const SUN_SCALE = 1.55;
export const SCENE_LOAD_TIMEOUT_MS = 20000;
export const HITCH_SECONDS = 0.25;
/** Sun position relative to the point it lights: front-right and ~45° up for readable shadows. */
export const SUN_OFFSET = new THREE.Vector3(19, 26, 15);

export const FALLBACK_ENEMY_LOOKS: Record<EnemyArchetype, CharacterLook> = {
  pipon: {
    skinColor: 0xe0b28e,
    coatColor: 0x4b5563,
    pantsColor: 0x1f2430,
    accentColor: 0xf4c430,
    hatStyle: 'banker_hair',
    hatColor: 0x2b241d,
    hasMustache: true,
    propType: 'briefcase',
  },
  troll: {
    skinColor: 0xdca580,
    coatColor: 0xd62828,
    pantsColor: 0x232533,
    accentColor: 0xfde047,
    hatStyle: 'beanie',
    hatColor: 0x14161f,
    hasGlasses: true,
    propType: 'megaphone',
  },
  contraloria: {
    skinColor: 0xd9a786,
    coatColor: 0x1c2541,
    pantsColor: 0x12182b,
    accentColor: 0xd62828,
    hatStyle: 'military_cap',
    hatColor: 0x1c2541,
    hasMustache: true,
    propType: 'shield',
  },
};

export const ALLY_LOOKS: CharacterLook[] = [
  {
    skinColor: 0xd9a17b,
    coatColor: 0x1e3a8a,
    pantsColor: 0xf5f5f4,
    accentColor: 0xf4c430,
    hatStyle: 'andino',
    hatColor: 0x2b211a,
    outfitStyle: 'poncho',
    propType: 'flag_sign',
  },
  {
    skinColor: 0xdfa984,
    coatColor: 0xfefce8,
    pantsColor: 0xbe123c,
    accentColor: 0xf4c430,
    hatStyle: 'panama',
    hatColor: 0xf7ecd2,
    outfitStyle: 'pollera',
    hairStyle: 'braids',
    propType: 'flag_sign',
  },
  {
    skinColor: 0xc98b63,
    coatColor: 0xf8fafc,
    pantsColor: 0x1e293b,
    accentColor: 0xd62828,
    hatStyle: 'cap',
    hatColor: 0x0284c7,
    outfitStyle: 'guayabera',
    propType: 'megaphone',
  },
];

export function detectSoftwareGl(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}
