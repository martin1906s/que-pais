import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getLandmarkWalk, getPendingLandmark, landmarkLocalToWorld, LANDMARK_STEP, preloadCoreLandmarks, type LandmarkWalk } from './glbLandmarks';
import { LandmarkNpcs } from './landmarkNpcs';
import { OpenWorld } from './openWorld';
import { computeCrashImpact, computeSlopeGrade, stepVehicleKinematics, type DriveVehicleType } from './vehiclePhysics';
import type { EcuadorEventKind } from './openWorldAttractions';
import { evaluateDayNight } from './openWorldDayNight';
import { computeDynamicFov } from './openWorldGroundFx';
import { setSettlementNightFactor } from './openWorldSettlements';
import { surfaceAt } from './openWorldZones';
import { CockpitInterior, type CockpitUpdateInput } from './cockpitInterior';
import { WORLD_VENUES } from './openWorldLayout';
import { applyVehicleTuning, buildEcuadorVehicleMesh, getVehicleDisplayName, preloadHdVehicles, setHdVehicleShaderWarmup, type EcuadorVehicleKind, type VehicleTuningSpec } from './openWorldTraffic';
import { WaterFx } from './waterFx';
import { ambientDrivingAudio } from '../ambientDrivingAudio';
import { ecuadorRadio, type RadioStationId } from '../radio';
import { streetVoiceEngine } from '../voiceEngine';
import { SWIM_FROM, VENUE_SURFACE, VENUE_WATER, venueWaterDepth, WADE_FROM } from '../water';
import { ARCADE_COCHES_ERA, ARCADE_ECUAVOLEY_ERA } from '../arcadeEras';
import { EcuadorAudioSynth } from '../audio';
import { ERAS } from '../eras';
import { historicalAudio } from '../historicalAudio';
import { getEraTrackId, TITLE_TRACK_ID } from '../musicScores';
import { hapticTap } from '../native';
import {
  applyDenunciaBonus,
  applyObjectiveReward,
  applyPlayerDamage,
  applyPoliticalChoice,
  clamp,
  computeAdjustedActionCost,
  createInitialRunStats,
  getNextEraIndex,
  getRegionalClimate,
  getSafeOutdoorAnchor,
  INFORMANT_POS,
  LEADER_POS,
  PLAYER_SPAWN,
  resolvePlazaPosition,
  PLAZA_BOUNDS,
  LANDMARK_RELAYS,
} from '../rules';
import {
  getDifficultyConfig,
  getPetBonus,
  getPlayerUpgradeModifiers,
  getSkinById,
  getSkinPassive,
} from '../skinsAndShop';
import type {
  ActiveDialogue,
  CameraMode,
  CharacterLook,
  DifficultyId,
  EnemyArchetype,
  EraDefinition,
  EraObjectiveSpec,
  GameOutcome,
  GamePhase,
  HudSnapshot,
  OnomatopoeiaSfx,
  PetId,
  PoliticalChoice,
  PostcardPose,
  VehicleGear,
  QuickEmoteId,
  RunStats,
  ShopUpgradeId,
  VenueTheme,
} from '../types';
import {
  animateCharacterRig,
  applyUpgradeVisuals,
  buildAnimatedCharacter,
  triggerCharacterHitFlash,
  type AnimatedCharacterRig,
} from './characters';
import { poseRiderRig, type RideKind, type RideState } from './riderPose';
import { preloadChullaGlb,setRigCaneVisible, syncCharacterSkeletons } from './glbCharacter';
import {
  createCameraPropMesh,
  createDiabloPillaroMask,
  createEasterEggPropMesh,
  createEnemyHealthBar,
  createEspumillaCartMesh,
  createFireHydrantMesh,
  createFireworksCrateMesh,
  createGhostRacerMesh,
  createGlidePonchoMesh,
  createHandTricolorFlagMesh,
  createKarmaFlowerbedMesh,
  createKarmaPotholeMesh,
  createPetMesh3D,
  createPigeonMesh,
  createRiotShieldMesh,
  createStreetGuitarMesh,
  createSurveillanceDroneMesh,
  type DroneRig3D,
  type GlidePonchoRig3D,
  type PetRig3D,
  type PigeonRig3D,
} from './glbExpansion';
import { buildPlazaWorld, releaseGpuBuffers, type PlazaWorldHandles } from './plazaWorld';
import { photoTexturesReady } from './photoTextures';
import { createContactShadowTexture, createSoccerBallTexture } from './textures';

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

interface ObjectiveActor {
  spec: EraObjectiveSpec;
  group: THREE.Group;
  collected: boolean;
  hp: number;
  beaconRing: THREE.Mesh;
  citizenRig?: AnimatedCharacterRig;
}

interface EnemyActor {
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

interface AllyActor {
  rig: AnimatedCharacterRig;
  x: number;
  z: number;
  facing: number;
  walkPhase: number;
  life: number; // < 0 means permanent for this era (recruited citizen!)
  bumpCooldown: number;
  role: 'empuje' | 'distractor' | 'apoyo';
  roleCd: number;
}

type RoleNpcKind = 'vendedor' | 'reportero' | 'musico' | 'ciudadano';

interface RoleNpcActor {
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

interface BonusPickup {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  collected: boolean;
  life: number;
}

interface Projectile {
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

interface Particle {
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

// Reusable scratch vectors (zero GC in hot loop)
/** Max drop the player follows while walking down (stairs/ramps); more than this is a fall. */
const LANDMARK_STEP_DOWN = 0.75;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
/** Free camera: lowest orbit pitch above the horizon, and how far below it the input goes to look straight up. */
const FREE_CAM_MIN_ORBIT = 0.08;
const FREE_CAM_SKY_PITCH = 1.2;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
/** Key light strength per unit of era.sunIntensity (physically based lighting, r155+). */
const SUN_SCALE = 1.55;
const SCENE_LOAD_TIMEOUT_MS = 20000;
const HITCH_SECONDS = 0.25;
/** Sun position relative to the point it lights: front-right and ~45° up for readable shadows. */
const SUN_OFFSET = new THREE.Vector3(19, 26, 15);

const FALLBACK_ENEMY_LOOKS: Record<EnemyArchetype, CharacterLook> = {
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

const ALLY_LOOKS: CharacterLook[] = [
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

function detectSoftwareGl(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class CarondeletEngine {
  private mountEl: HTMLElement;
  private callbacks: EngineCallbacks;
  public audio: EcuadorAudioSynth;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private interiorLight: THREE.PointLight;
  /** 0 under open sky, 1 inside a roofed landmark (eased). */
  private indoorBlend = 0;
  private camSideSign = 1;
  private world: PlazaWorldHandles;
  private shadowTex: THREE.CanvasTexture;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsed = 0;

  // Player Profile & Persistent Settings
  private difficulty: DifficultyId = 'normal';
  private selectedSkinId = 'chulla_quiteno';
  private previewSkinId: string | null = null;
  private previewUpgradeId: ShopUpgradeId | null = null;
  private selectedPetId: PetId = 'none';
  private petRig: PetRig3D | null = null;
  private petX = 0;
  private petZ = 16.5;
  private petAngle = 0;
  private arcadeEraOverride: EraDefinition | null = null;
  private kartColorHex = 0xdc2626;
  private kartDorsalNumber = 10;
  private ecuavoleyTeamName = 'Los del Barrio';
  private ecuavoleySpikeTrailTimer = 0;
  private foodStallCooldown = 0;
  private espumillaCooldown = 0;
  private espumillaBoostTimer = 0;
  private groundSlamActive = false;
  private petSkillTimer = 7.0;
  private tortugaShieldReady = false;
  private hydrantSprayTimer = 0;
  private hydrantCooldown = 0;
  private fireworksDistractTimer = 0;
  private fireworksCooldown = 0;
  private photographerRig: AnimatedCharacterRig | null = null;
  private photographerCooldown = 0;
  private musicianRigs: AnimatedCharacterRig[] = [];
  private musiciansCooldown = 0;
  private hasOutdoorProps = false;
  private foodPos = { x: 15.6, z: 16.4 };
  private espumillaPos = { x: -14.6, z: 15.6 };
  private musiciansPos = { x: 12.2, z: 5.2 };
  private hydrantPos = { x: -11.2, z: 6.4 };
  private fireworksPos = { x: 10.5, z: -1.2 };
  private easterEggPos = { x: -9.2, z: -1.8 };
  private easterEggFound = false;
  private easterEggMesh: THREE.Group | null = null;
  private petPetCooldown = 0;
  private petHappyTimer = 0;
  private fireworksShowTimer = 0;
  private crowdCheerTimer = 0;
  private droneActor: {
    rig: DroneRig3D;
    angle: number;
    x: number;
    z: number;
    alive: boolean;
  } | null = null;
  private floatingTexts: Array<{
    sprite: THREE.Sprite;
    vy: number;
    life: number;
    maxLife: number;
  }> = [];
  private postcardPose: PostcardPose | null = null;
  private quickEmote: QuickEmoteId | null = null;
  private quickEmoteTimer = 0;
  private handFlagMesh: THREE.Group | null = null;
  private pigeons: Array<{
    rig: PigeonRig3D;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    flying: boolean;
    phase: number;
  }> = [];

  // B1.1 Ecuavóley 3D state (3 vs 3 oficial: 12 puntos, Cambio de saque, máx. 3 toques)
  private vBall: THREE.Mesh | null = null;
  private vLandingRing: THREE.Mesh | null = null;
  private vbx = 0;
  private vby = 2.5;
  private vbz = 10.5;
  private vvx = 0;
  private vvy = 0;
  private vvz = 0;
  private ecuavoleyPlayerPts = 0;
  private ecuavoleyCpuPts = 0;
  private ecuavoleyServing: 'player' | 'cpu' = 'player';
  private ecuavoleyTouches = 0;
  private ecuavoleyLastSide: 'player' | 'cpu' = 'player';
  private ecuavoleyLastTeam: 'player' | 'cpu' = 'player';
  private ecuavoleyServeTimer = 0;
  private ecuavoleyTouchCd = 0;
  private ecuavoleyCpuRigs: Array<{ rig: AnimatedCharacterRig; role: string; x: number; z: number; homeX: number; homeZ: number }> = [];
  private ecuavoleyTeamRigs: Array<{ rig: AnimatedCharacterRig; role: string; x: number; z: number; homeX: number; homeZ: number }> = [];

  // B1.2 Coches de Madera — física real con colisiones entre coches/casas y errores IA
  private kartRivals: Array<{
    rig: AnimatedCharacterRig;
    kart: THREE.Group;
    x: number;
    z: number;
    vx: number;
    vz: number;
    facing: number;
    wpIndex: number;
    totalGates: number;
    baseSpeed: number;
    stunTimer: number;
    errPhase: number;
    errAmp: number;
  }> = [];
  private unlockedUpgrades: ShopUpgradeId[] = [];
  private walletPlatica = 140;

  // Camera Mode (free 360° by default / first person / fixed third)
  private cameraMode: CameraMode = 'free';
  private orbitYaw = 0;
  private orbitPitch = 0.44;
  private orbitManualTimer = 0;
  private fpYaw = Math.PI;
  private fpPitch = -0.06;
  private fpSensitivity = 1.0;
  private dailyModifier: 'none' | 'first_person' | 'rain' | 'double_speed' = 'none';
  private isDailyRun = false;
  private playerBike: THREE.Group | null = null;
  private airJumpsLeft = 1;
  private gliding = false;
  private glidePonchoRig: GlidePonchoRig3D | null = null;
  private freeRoamVehicle: 'foot' | 'bike' | 'kart' | EcuadorVehicleKind = 'foot';
  private playerVehicleBeams: THREE.Group | null = null;
  private vehicleTuning: VehicleTuningSpec = { neonHex: null, spoiler: false };
  private baseEnvTarget: THREE.WebGLRenderTarget | null = null;
  private cockpitInterior: CockpitInterior | null = null;
  private readonly cockpitInput: CockpitUpdateInput = {
    speedMps: 0,
    gear: 1,
    steerInput: 0,
    braking: false,
    nightFactor: 0,
    raining: false,
    visible: false,
  };
  private vehiclePitch = 0;
  private terrainSlopePitch = 0;
  private crashFxCooldown = 0;
  private heliVy = 0;
  private skidMarks: THREE.InstancedMesh | null = null;
  private skidIndex = 0;
  private skidDummy = new THREE.Object3D();
  private lightningTimer = 7;
  private lightningFlash = 0;
  private petBarkCooldown = 0;
  private vehicleHealth = 100;
  private ridingTrole = false;
  private ridingMetro = false;
  private inMetroStationId: string | null = null;
  private metroStairCooldown = 0;
  private cinematicCam = false;
  private photoMode = false;
  private photoYaw = 0.6;
  private photoPitch = 0.22;
  private photoDist = 8.5;
  private dustCooldown = 0;
  private openWorldHour = 10.5;
  private activeEcuadorEvent: EcuadorEventKind = 'none';
  private ecuadorEventTimer = 0;
  private partyPulse = 0;
  private bargainTries = 0;
  private dayNightSummary: { hour: number; clockText: string; label: string; weatherText: string; raining: boolean } | null = null;
  private activeGig: {
    kind: 'taxi' | 'delivery' | 'race' | 'bus_route' | 'photo_quest';
    title: string;
    targetName: string;
    tx: number;
    tz: number;
    reward: number;
    stopsLeft: number;
  } | null = null;
  private driveSpeed = 0;
  private driveHeading = 0;
  private driveCamBlend = 0;
  private vehicleGas = false;
  private vehicleBrake = false;
  private selectedGear: VehicleGear = 2;
  private playerFlashlight: THREE.SpotLight;
  private blackoutLightTarget: THREE.Object3D;
  private raceElapsedSec = 0;
  private ghostSampleAccum = 0;
  private ghostRecord: Array<[number, number, number]> = [];
  private ghostPlayback: Array<[number, number, number]> = [];
  private ghostBestTime: number | null = null;
  private ghostMesh: THREE.Group | null = null;
  private bossWaveRing: THREE.Mesh | null = null;
  private bossWaveRadius = 0;
  private bossWaveActive = false;
  private bossWaveCooldown = 4.2;
  private bossWaveOriginX = 0;
  private bossWaveOriginZ = 0;

  // Game State
  private phase: GamePhase = 'title';
  private outcome: GameOutcome = 'none';
  private eraIndex = 0;
  private stats: RunStats = createInitialRunStats('normal', []);
  private activeDialogue: ActiveDialogue | null = null;
  private informantQuoteIdx = 0;

  // Player state
  private playerRig: AnimatedCharacterRig;
  private playerAnimSpeed = 0;
  private px = PLAYER_SPAWN.x;
  private py = 0;
  private pz = PLAYER_SPAWN.z;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pFacing = Math.PI;
  private walkPhase = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private waterFx: WaterFx | null = null;
  private waterDepth = 0;
  private splashTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private denunciaCooldown = 0;
  private marchCooldown = 0;
  private megaCooldown = 0;
  private healCooldown = 0;
  private invulnTimer = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  /** Ajuste de accesibilidad: 0 = sin sacudida, 1 = normal. */
  private shakeScale = 1;
  private blackoutCycle = 0;
  private blackoutDark = false;

  // Shockwave visual ring, 3D Compass Arrow, and Blackout Flashlight
  private shockwaveRing: THREE.Mesh;
  private shockwaveTimer = 0;
  private shockwaveMaxScale = 5.0;
  private compassArrow: THREE.Mesh;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;

  // Camera state
  private camPos = new THREE.Vector3(16.5, 7.6, 5.5);
  private camLook = new THREE.Vector3(-4.5, 4.2, -10.5);

  // Era actors
  private eraActorsGroup = new THREE.Group();
  private leaderRig: AnimatedCharacterRig | null = null;
  private leaderMarker: THREE.Mesh | null = null;
  private informantRig: AnimatedCharacterRig | null = null;
  private objectives: ObjectiveActor[] = [];
  private enemies: EnemyActor[] = [];
  private allies: AllyActor[] = [];
  private roleNpcs: RoleNpcActor[] = [];
  private landmarkNpcs = new LandmarkNpcs();
  private openWorld: OpenWorld | null = null;
  private bonusPickups: BonusPickup[] = [];
  private boostPads: Array<{ mesh: THREE.Mesh; x: number; z: number; cd: number }> = [];
  private extractionPortal: THREE.Group | null = null;
  private relayRing: THREE.Mesh | null = null;
  private relayIndex = 0;
  private relayWaypoints: Array<{ x: number; z: number; y?: number; seconds?: number }> = [];
  private placedWalk: LandmarkWalk | null = null;
  private speedBoostTimer = 0;
  private missionTimerSec: number | null = null;
  private waveCurrent = 1;
  private waveDefeated = 0;
  private waveNeeded = 3;
  private isRaining = false;
  private rainTimer = 0;
  private eventCooldown = 16;
  private eventId = 0;
  private activeEventBanner: { title: string; color: string; id: number; timer: number } | null = null;
  private slowMoTimer = 0;
  private ultimateCharge = 0;
  private maxComboInEra = 0;
  private isEndless = false;
  private isFreeRoam = false;
  private relicMesh: THREE.Mesh | null = null;
  private relicCollected = false;

  // 2001 Atahualpa Soccer Mode state
  private soccerBall: THREE.Mesh | null = null;
  private bx = 0;
  private by = 0.38;
  private bz = 6.5;
  private bvx = 0;
  private bvy = 0;
  private bvz = 0;
  private goalScored2001 = false;
  private nearBall = false;
  private playerHasBall = false;
  private ballStealCooldown = 0;
  private celebrationFans: AnimatedCharacterRig[] = [];

  // Multi-lap oval circuit race state (marcha_olimpica 1996 & ciclismo_cumbre 2019)
  private raceWaypoints: Array<{ x: number; z: number; angle: number; mesh: THREE.Mesh }> = [];
  private raceGateIndex = 0; // 0 .. raceTotalGates - 1
  private raceTotalLaps = 2;
  private raceTotalGates = 16;
  private raceFinished = false;
  private racePlace = 1;
  private raceSlowTimer = 0;
  private raceSprintCd = 0;
  private raceOffTrack = false;
  private prevPlayerFacing = 0;
  private bikeLean = 0;
  private readonly rideState: RideState = { crank: Math.PI / 2, steer: 0, speed: 0, travel: 0, elapsed: 0, standing: false };
  private raceHazards: Array<{ mesh: THREE.Object3D; x: number; z: number; cd: number }> = [];
  private raceRivals: Array<{
    rig: AnimatedCharacterRig;
    bike: THREE.Group | null;
    progress: number; // continuous gate index (0 .. raceTotalGates)
    speed: number; // gates per second
    laneOffset: number;
    walkPhase: number;
  }> = [];

  // Short 3D story cutscene state (TikTok dance, Showman stage, 2001 2-shot celebration, story pans, memorials)
  private cutscene: {
    kind: 'tiktok' | 'gol_2001' | 'intro_dance' | 'story_pan' | 'memorial' | 'musicos_fp';
    timer: number;
    shot?: 'player' | 'crowd';
    handle?: string;
    caption: string;
    subtext?: string;
  } | null = null;

  // Dynamic activity state: Defense Zone & Vigil Channeling
  private defenseZoneProgress = 0;
  private defenseZoneRing: THREE.Mesh | null = null;
  private defenseZoneFill: THREE.Mesh | null = null;
  private channelProgress = 0;
  private channelTarget: ObjectiveActor | null = null;

  // Pooled projectiles & particles (zero GC!)
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private particleInstanced: THREE.InstancedMesh;
  private particleCursor = 0;

  // Input state
  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private interactHeld = false;

  // Dynamic gameplay state (combos, stealth, precision timing minigame, adaptive FPS)
  private comboCount = 0;
  private comboTimer = 0;
  private stealthAlertRatio = 0;
  private graphicsQuality: 'auto' | 'alta' | 'media' = 'auto';
  private appliedQuality: 'auto' | 'alta' | 'media' | null = null;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private lowFpsStrikes = 0;
  private timingGame: {
    target: ObjectiveActor;
    cursor: number;
    dir: 1 | -1;
    speed: number;
    zoneStart: number;
    zoneEnd: number;
    hits: number;
    needed: number;
  } | null = null;
  private hudAccumulator = 0;
  private calloutId = 0;
  private activeCallout: {
    text: string;
    color: string;
    id: number;
    timer: number;
    sfxLabel?: string;
  } | null = null;

  private resizeObserver: ResizeObserver;
  private sceneLoading = false;
  private sceneLoadToken = 0;
  private startupAssetsReady = false;

  constructor(
    mountEl: HTMLElement,
    callbacks: EngineCallbacks,
    initialProfile: {
      muted: boolean;
      skinId: string;
      difficulty: DifficultyId;
      upgrades: ShopUpgradeId[];
      walletPlatica: number;
    },
  ) {
    this.mountEl = mountEl;
    this.callbacks = callbacks;
    this.audio = new EcuadorAudioSynth(initialProfile.muted);
    historicalAudio.setMuted(initialProfile.muted);
    this.selectedSkinId = initialProfile.skinId;
    this.difficulty = initialProfile.difficulty;
    this.unlockedUpgrades = [...initialProfile.upgrades];
    this.walletPlatica = initialProfile.walletPlatica;
    this.stats = createInitialRunStats(this.difficulty, this.unlockedUpgrades);

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    // Cap pixelRatio to 1.5 for rock-solid smooth framerate on every device
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, mountEl.clientWidth || window.innerWidth);
    const height = Math.max(1, mountEl.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'carondelet-canvas');
    mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(ERAS[0].skyHex);
    this.scene.fog = new THREE.FogExp2(ERAS[0].fogHex, 0.008);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.baseEnvTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.baseEnvTarget.texture;
    // Unified studio IBL fill so PBR materials and water reflect naturally across all modes.
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 240);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.hemiLight = new THREE.HemisphereLight(
      ERAS[0].hemiSkyHex,
      ERAS[0].hemiGroundHex,
      0.62,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(ERAS[0].sunHex, ERAS[0].sunIntensity * SUN_SCALE);
    this.keyLight.position.copy(SUN_OFFSET);
    this.keyLight.castShadow = !this.isSoftwareGl;
    // Tight frustum that follows the player (see followSun) = crisp shadows from a 1024 map.
    const shadowSize = window.matchMedia('(pointer: coarse)').matches ? 512 : 1024;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 80;
    this.keyLight.shadow.camera.left = -19;
    this.keyLight.shadow.camera.right = 19;
    this.keyLight.shadow.camera.top = 19;
    this.keyLight.shadow.camera.bottom = -19;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xa3c9ff, 0.45);
    rimLight.position.set(-22, 16, -24);
    this.scene.add(rimLight);

    // Warm fill that follows the player inside enterable landmarks (always present so the light
    // count, and therefore the shader programs, never change; intensity 0 outdoors).
    this.interiorLight = new THREE.PointLight(0xffdcae, 0, 34, 1.1);
    this.scene.add(this.interiorLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildPlazaWorld(this.scene, maxAniso);
    this.shadowTex = createContactShadowTexture();

    // Build player rig with selected Ecuadorian skin (upgrades to modular Spline GLB once loaded)
    preloadChullaGlb();
    preloadCoreLandmarks();
    preloadHdVehicles();
    setHdVehicleShaderWarmup((obj) => this.renderer.compileAsync(obj, this.camera, this.scene));
    const initialLook = getSkinById(this.selectedSkinId).look;
    this.playerRig = buildAnimatedCharacter(
      initialLook,
      'hero',
      this.shadowTex,
      1.05,
      this.selectedSkinId,
    );
    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.playerRig.root.rotation.y = this.pFacing;
    this.attachGlidePoncho();
    this.refreshPlayerUpgradesVisual();
    this.scene.add(this.playerRig.root);

    // A3 Blackout Flashlight SpotLight
    this.playerFlashlight = new THREE.SpotLight(0xfffbeb, 0, 24, Math.PI / 4, 0.55, 1.2);
    this.blackoutLightTarget = new THREE.Object3D();
    this.scene.add(this.playerFlashlight, this.blackoutLightTarget);
    this.playerFlashlight.target = this.blackoutLightTarget;

    // Denuncia / Cacerolazo Shockwave Ring
    this.shockwaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.0, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf4c430,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.shockwaveRing.rotation.x = -Math.PI / 2;
    this.shockwaveRing.position.y = 0.09;
    this.scene.add(this.shockwaveRing);
    this.waterFx = new WaterFx(this.scene);

    // 3D Floating Compass Arrow at player's feet (points to active target!)
    const arrowGeo = new THREE.ConeGeometry(0.28, 0.72, 4);
    arrowGeo.rotateX(Math.PI / 2);
    this.compassArrow = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }),
    );
    this.compassArrow.visible = false;
    this.scene.add(this.compassArrow);

    // Real Flashlight SpotLight for blackout eras
    this.flashlight = new THREE.SpotLight(0xfff3c4, 0, 26, Math.PI * 0.28, 0.45, 1.2);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    this.scene.add(this.eraActorsGroup);

    this.initProjectilePool();
    this.particleInstanced = this.initParticlePool();
    this.loadEraScene(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('pointerdown', this.handleCanvasClick);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(mountEl);

    this.lastTimeMs = performance.now();
    this.emitHud(true);
    this.scheduleNextTick();
  }

  public syncPlayerProfile(profile: {
    skinId: string;
    difficulty: DifficultyId;
    upgrades: ShopUpgradeId[];
    walletPlatica: number;
    graphicsQuality?: 'auto' | 'alta' | 'media';
  }): void {
    this.difficulty = profile.difficulty;
    this.unlockedUpgrades = [...profile.upgrades];
    this.walletPlatica = profile.walletPlatica;
    if (profile.graphicsQuality) {
      this.setGraphicsQuality(profile.graphicsQuality);
    }

    if (profile.skinId !== this.selectedSkinId) {
      this.selectedSkinId = profile.skinId;
      if (!this.previewSkinId) {
        this.rebuildPlayerRig(this.selectedSkinId);
      }
    } else {
      this.refreshPlayerUpgradesVisual();
    }
    this.emitHud(true);
  }

  private rebuildPlayerRig(skinId: string): void {
    this.scene.remove(this.playerRig.root);
    const skinLook = getSkinById(skinId).look;
    this.playerRig = buildAnimatedCharacter(
      skinLook,
      'hero',
      this.shadowTex,
      1.05,
      skinId,
    );
    this.playerRig.root.position.set(this.px, this.playerBike ? this.py + 0.35 : this.py, this.pz);
    this.playerRig.root.rotation.y = this.pFacing;
    if (this.playerBike) {
      this.playerBike.position.set(this.px, this.py, this.pz);
      this.playerBike.rotation.y = this.pFacing;
      this.playerBike.visible = this.cameraMode !== 'first' || this.phase !== 'playing';
    }
    const mode = this.getActiveEra().missionMode;
    setRigCaneVisible(this.playerRig, !this.playerBike && mode !== 'partido_gol_2001');
    this.attachGlidePoncho();
    this.refreshPlayerUpgradesVisual();
    this.playerRig.root.visible = this.cameraMode !== 'first' || this.phase !== 'playing';
    this.scene.add(this.playerRig.root);
  }

  private attachGlidePoncho(): void {
    const poncho = createGlidePonchoMesh();
    poncho.root.position.set(0, 1.36, -0.14);
    poncho.root.visible = false;
    this.playerRig.bodyPivot.add(poncho.root);
    this.glidePonchoRig = poncho;
  }

  /** A4 — Cycle mount (Foot -> Taxi -> Moto -> Pickup -> Bus -> Helicopter -> Boat -> Bike -> Kart) */
  public toggleFreeRoamVehicle(): void {
    const order: Array<'foot' | 'bike' | 'kart' | EcuadorVehicleKind> = [
      'foot',
      'taxi',
      'moto',
      'pickup',
      'bus',
      'helicopter',
      'boat',
      'bike',
      'kart',
    ];
    const idx = order.indexOf(this.freeRoamVehicle);
    this.mountFreeRoamVehicle(order[(idx + 1) % order.length]);
  }

  public setFreeRoamVehicle(next: 'foot' | 'bike' | 'kart' | EcuadorVehicleKind): void {
    this.mountFreeRoamVehicle(next);
  }

  public boardNearbyVehicle(): boolean {
    if (!this.openWorld || !this.isFreeRoam || this.phase !== 'playing' || this.ridingMetro || this.ridingTrole) return false;
    const claimed = this.openWorld.traffic.claimNearbyVehicle(this.px, this.pz);
    if (!claimed) return false;
    this.px = claimed.x;
    this.pz = claimed.z;
    this.pFacing = claimed.yaw;
    this.mountFreeRoamVehicle(claimed.kind);
    return true;
  }

  public greetNearbyPed(): void {
    if (!this.openWorld || this.phase !== 'playing') return;
    if (this.openWorld.people.greetNearest()) {
      this.triggerQuickEmote('saludo');
    }
  }

  public provokeNearbyPed(): void {
    if (!this.openWorld || this.phase !== 'playing') return;
    if (this.openWorld.people.provokeNearest()) {
      this.audio.playOnomatopoeia('chuta');
      this.showCallout('¡SE ARMÓ EL RELAJO!', '#EF4444');
    }
  }

  public nextRadioStation(): void {
    const st = ecuadorRadio.nextStation();
    this.showCallout(`${st.freq} · ${st.stationName}`, st.color);
    this.emitHud(true);
  }

  public skipRadioSong(step: 1 | -1): void {
    ecuadorRadio.skipSong(step);
    this.emitHud(true);
  }

  public setRadioStation(id: RadioStationId): void {
    const st = ecuadorRadio.setStation(id);
    this.showCallout(`${st.freq} · ${st.stationName}`, st.color);
    this.emitHud(true);
  }

  public cycleTimeOfDay(): void {
    this.openWorldHour = (this.openWorldHour + 4) % 24;
    if (this.openWorld) {
      const dn = evaluateDayNight(this.openWorldHour, this.openWorld.regionAt(this.px, this.pz), this.elapsed);
      this.showCallout(`${dn.clockText} · ${dn.label}`, '#38BDF8');
    }
    this.emitHud(true);
  }

  public startStreetGig(kind: 'taxi' | 'delivery' | 'race' | 'bus_route' | 'photo_quest'): void {
    if (!this.openWorld || !this.isFreeRoam || this.phase !== 'playing') return;
    const candidates = WORLD_VENUES.filter((v) => {
      const d = Math.hypot(v.x - this.px, v.z - this.pz);
      return d > 110 && d < 950;
    });
    const pool = candidates.length > 0 ? candidates : WORLD_VENUES.filter((v) => Math.hypot(v.x - this.px, v.z - this.pz) > 60);
    const target = pool[Math.floor(Math.random() * pool.length)] ?? WORLD_VENUES[1];
    const rewardMap = { taxi: 45, delivery: 35, race: 65, bus_route: 75, photo_quest: 50 };
    const prefixMap = {
      taxi: 'Carrera a',
      delivery: 'Delivery a',
      race: 'Pique hasta',
      bus_route: 'Parada 1/2:',
      photo_quest: 'Foto en',
    };
    const reward = rewardMap[kind];
    this.activeGig = {
      kind,
      title: `${prefixMap[kind]} ${target.name}`,
      targetName: target.name,
      tx: target.x,
      tz: target.z,
      reward,
      stopsLeft: kind === 'bus_route' ? 2 : 1,
    };
    const colorMap = { taxi: 0xfacc15, delivery: 0x10b981, race: 0xf97316, bus_route: 0x38bdf8, photo_quest: 0xe879f9 };
    this.openWorld.gps.setTarget(target.x, target.z, colorMap[kind]);
    if (kind === 'taxi' && this.freeRoamVehicle === 'foot') this.mountFreeRoamVehicle('taxi');
    else if (kind === 'delivery' && this.freeRoamVehicle === 'foot') this.mountFreeRoamVehicle('moto');
    else if (kind === 'race' && this.freeRoamVehicle === 'foot') this.mountFreeRoamVehicle('kart');
    else if (kind === 'bus_route' && this.freeRoamVehicle !== 'bus') this.mountFreeRoamVehicle('bus');
    this.showCallout(`${this.activeGig.title.toUpperCase()} (+$${reward})`, '#10B981');
    this.emitHud(true);
  }

  public useNearbyStall(): void {
    if (!this.openWorld || !this.isFreeRoam || this.phase !== 'playing') return;
    const stall = this.openWorld.stalls.findNearbyStall(this.px, this.pz);
    if (!stall) return;
    if (this.walletPlatica < stall.cost) {
      this.showCallout(`NECESITAS $${stall.cost} PARA ${stall.name.toUpperCase()}`, '#EF4444');
      return;
    }
    this.walletPlatica -= stall.cost;
    this.callbacks.onWalletChange(-stall.cost);
    if (stall.kind === 'food') {
      this.stats.hp = this.stats.maxHp;
      this.speedBoostTimer = Math.max(this.speedBoostTimer, 14);
      this.audio.playPickup();
      this.spawnParticleBurst(this.px, this.py + 1.4, this.pz, 18, [0x10b981, 0xfacc15], 3.8);
      this.showCallout(`¡QUÉ RICO ${stall.dishOrService.toUpperCase()}! VIDA + TURBO`, '#10B981');
    } else {
      this.vehicleHealth = 100;
      if (this.playerBike) {
        const paint = [0xfacc15, 0x0ea5e9, 0x10b981, 0xf97316, 0xec4899][Math.floor(Math.random() * 5)];
        applyVehicleTuning(this.playerBike, { ...this.vehicleTuning, paintHex: paint });
      }
      this.audio.playKartHorn();
      this.spawnParticleBurst(this.px, this.py + 1.2, this.pz, 20, [0x38bdf8, 0xfacc15], 4.2);
      this.showCallout('¡VEHÍCULO REPARADO Y PINTADO!', '#38BDF8');
    }
    this.emitHud(true);
  }

  public tuneCurrentVehicle(patch: VehicleTuningSpec): void {
    this.vehicleTuning = { ...this.vehicleTuning, ...patch };
    if (this.playerBike) {
      applyVehicleTuning(this.playerBike, this.vehicleTuning);
      this.audio.playPickup();
      this.spawnParticleBurst(this.px, this.py + 1.1, this.pz, 18, [patch.neonHex ?? 0x38bdf8, 0xfacc15], 3.8);
      this.showCallout('TUNEO APLICADO EN EL GARAGE', '#38BDF8');
    } else {
      this.showCallout('SUBE A UN VEHÍCULO PARA TUNEARLO', '#FACC15');
    }
    this.emitHud(true);
  }

  public launchTricolorFirework(): void {
    if (this.phase !== 'playing' || !this.openWorld) return;
    const fx = this.px + Math.sin(this.pFacing) * 6;
    const fz = this.pz + Math.cos(this.pFacing) * 6;
    const fy = this.py + 16;
    this.audio.playOnomatopoeia('boom');
    this.spawnParticleBurst(fx, fy, fz, 34, [0xfacc15, 0x1d4ed8, 0xdc2626], 8.5);
    this.openWorld.people.notifyEmote(this.px, this.pz);
    this.openWorld.chaos.addViralViews(3500);
    this.showCallout('VOLADOR TRICOLOR', '#FACC15');
    this.emitHud(true);
  }

  public sprayCarnavalFoam(): void {
    if (this.phase !== 'playing' || !this.openWorld) return;
    const fx = Math.sin(this.pFacing);
    const fz = Math.cos(this.pFacing);
    this.spawnParticleBurst(this.px + fx * 2.2, this.py + 1.3, this.pz + fz * 2.2, 26, [0xffffff, 0xbae6fd, 0xa855f7], 6.0);
    this.audio.playPickup();
    this.openWorld.people.notifyEmote(this.px, this.pz);
    const tripped = this.openWorld.wanted.tripNearby(this.px + fx * 2.5, this.pz + fz * 2.5, 7.5);
    if (tripped > 0) {
      this.openWorld.chaos.addViralViews(6200);
      this.showCallout('CHAPA RESBALADO CON ESPUMA', '#A855F7');
    } else {
      this.showCallout('ESPUMA DE CARNAVAL', '#A855F7');
    }
    this.emitHud(true);
  }

  private spawnSkidMark(x: number, y: number, z: number, yaw: number): void {
    if (!this.openWorld) return;
    if (!this.skidMarks) {
      const geo = new THREE.PlaneGeometry(0.32, 1.25);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x0b0f19,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      });
      this.skidMarks = new THREE.InstancedMesh(geo, mat, 48);
      this.skidMarks.frustumCulled = false;
      this.eraActorsGroup.add(this.skidMarks);
    }
    const rx = Math.cos(yaw) * 0.65;
    const rz = -Math.sin(yaw) * 0.65;
    for (const side of [-1, 1]) {
      this.skidDummy.position.set(x + rx * side, y + 0.06, z + rz * side);
      this.skidDummy.rotation.set(0, yaw, 0);
      this.skidDummy.scale.setScalar(1);
      this.skidDummy.updateMatrix();
      this.skidMarks.setMatrixAt(this.skidIndex, this.skidDummy.matrix);
      this.skidIndex = (this.skidIndex + 1) % 48;
    }
    this.skidMarks.instanceMatrix.needsUpdate = true;
  }

  public toggleCinematicCam(): void {
    this.cinematicCam = !this.cinematicCam;
    this.showCallout(this.cinematicCam ? 'CÁMARA CINEMATOGRÁFICA' : 'CÁMARA NORMAL', '#38BDF8');
    this.emitHud(true);
  }

  public setPhoneOpen(open: boolean): void {
    this.openWorld?.extras.setPhoneOpen(open);
  }

  public triggerCodersReveal(): void {
    if (!this.openWorld || !this.isFreeRoam) return;
    if (this.openWorld.lore.triggerCodersReveal()) {
      this.audio.playPickup();
      streetVoiceEngine.speakById('coders_proximamente', { x: 0, z: 8.85 }, { x: this.px, z: this.pz }, this.pFacing, 200);
      this.spawnParticleBurst(0, this.py + 1.8, 8.85, 22, [0xc026d3, 0xfacc15, 0x38bdf8], 4.5);
      this.showCallout('LOS 3 PROGRAMADORES: "¡PRÓXIMAMENTE!"', '#FACC15');
      this.emitHud(true);
    }
  }

  public togglePhotoMode(): void {
    if (this.phase !== 'playing') return;
    this.photoMode = !this.photoMode;
    if (this.photoMode) {
      this.photoYaw = this.pFacing + 0.65;
      this.photoPitch = 0.2;
      this.photoDist = this.isDriving() ? 9.5 : 5.5;
      this.showCallout('MODO FOTO PRO · ORBITA Y CAPTURA', '#38BDF8');
    } else {
      this.showCallout('MODO FOTO CERRADO', '#94A3B8');
    }
    this.emitHud(true);
  }

  public adjustPhotoCamera(dYaw: number, dPitch: number, dDist: number): void {
    if (!this.photoMode) return;
    this.photoYaw += dYaw;
    this.photoPitch = clamp(this.photoPitch + dPitch, -0.15, 1.15);
    this.photoDist = clamp(this.photoDist + dDist, 2.5, 24);
  }

  public capturePhotoDataUrl(filterCss = 'none'): string | null {
    try {
      this.renderer.render(this.scene, this.camera);
      const src = this.renderer.domElement;
      const out = document.createElement('canvas');
      out.width = src.width;
      out.height = src.height;
      const ctx = out.getContext('2d');
      if (!ctx) return src.toDataURL('image/png');
      ctx.filter = filterCss;
      ctx.drawImage(src, 0, 0);
      return out.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public startStreetRace(id: 'panecillo' | 'malecon' | 'cotopaxi'): void {
    if (!this.openWorld || !this.isFreeRoam) return;
    // Clean state transition: cancel soapbox race, exit transit & close photo mode
    this.openWorld.soapbox.cancel();
    this.ridingMetro = false;
    this.ridingTrole = false;
    this.inMetroStationId = null;
    if (this.openWorld) this.openWorld.activeMetroStationId = null;
    this.photoMode = false;
    const res = this.openWorld.extras.startRace(id);
    if (!res) return;
    if (this.freeRoamVehicle === 'foot' || this.freeRoamVehicle === 'bike') {
      this.setFreeRoamVehicle('taxi');
    }
    this.placeInFreeWorld(res.startX, res.startY, res.startZ);
    const nextCp = this.openWorld.extras.getNextCheckpointPos();
    if (nextCp) this.openWorld.gps.setTarget(nextCp.x, nextCp.z, 0xfacc15);
    this.audio.playStadiumHorn();
    this.showCallout(`CARRERA: ${res.race.name.toUpperCase()}`, '#FACC15');
    this.emitHud(true);
  }

  public cancelStreetRace(): void {
    if (!this.openWorld) return;
    this.openWorld.extras.cancelRace();
    this.openWorld.gps.clear();
    this.showCallout('CARRERA CANCELADA', '#94A3B8');
    this.emitHud(true);
  }

  public startSoapboxRace(): void {
    if (!this.openWorld || !this.isFreeRoam) return;
    // Clean state transition: cancel street race, exit transit & close photo mode
    this.openWorld.extras.cancelRace();
    this.ridingMetro = false;
    this.ridingTrole = false;
    this.inMetroStationId = null;
    if (this.openWorld) this.openWorld.activeMetroStationId = null;
    this.photoMode = false;
    const start = this.openWorld.soapbox.start();
    this.setFreeRoamVehicle('kart');
    this.selectedGear = 3;
    this.placeInFreeWorld(start.x, start.y, start.z);
    this.pFacing = start.yaw;
    this.driveHeading = start.yaw;
    this.driveSpeed = 8;
    const cp = this.openWorld.soapbox.getNextCheckpoint();
    if (cp) this.openWorld.gps.setTarget(cp.x, cp.z, 0xfacc15);
    this.audio.playStadiumHorn();
    this.showCallout('¡BAJADA EN COCHES DE MADERA · FIESTAS DE QUITO!', '#FACC15');
    this.emitHud(true);
  }

  public cancelSoapboxRace(): void {
    if (!this.openWorld) return;
    this.openWorld.soapbox.cancel();
    this.openWorld.gps.clear();
    this.showCallout('BAJADA CANCELADA', '#94A3B8');
    this.emitHud(true);
  }

  public useTecniCarGarage(): void {
    if (!this.openWorld || !this.isFreeRoam) return;
    if (this.walletPlatica < 25) {
      this.showCallout('NECESITAS $25 PARA TECNICAR 593', '#EF4444');
      return;
    }
    this.walletPlatica -= 25;
    this.callbacks.onWalletChange(-25);
    const palette = [0xef4444, 0x0ea5e9, 0x10b981, 0xfacc15, 0xa855f7, 0xf97316];
    const paintHex = palette[Math.floor(Math.random() * palette.length)];
    const neonHex = palette[Math.floor(Math.random() * palette.length)];
    this.tuneCurrentVehicle({ paintHex, neonHex, spoiler: true });
    this.vehicleHealth = 100;
    const hadHeat = this.openWorld.wanted.getStars() > 0;
    if (hadHeat) this.openWorld.wanted.clear();
    this.audio.playPickup();
    this.spawnParticleBurst(this.px, this.py + 1.2, this.pz, 28, [paintHex, neonHex, 0xffffff], 5.2);
    this.showCallout(
      hadHeat ? 'TECNICAR 593 · REPINTADO Y CHAPA DESPISTADA' : 'TECNICAR 593 · CARRO REPARADO Y TUNEADO',
      '#10B981',
    );
    this.emitHud(true);
  }

  public exitMetro(): void {
    if (!this.ridingMetro || !this.openWorld) return;
    this.ridingMetro = false;
    const st = this.openWorld.transit.nearestMetroStation();
    const plat = this.openWorld.transit.enterMetroStation(st.id);
    if (plat) {
      this.inMetroStationId = st.id;
      this.openWorld.activeMetroStationId = st.id;
      this.metroStairCooldown = 1.6;
      this.pFacing = plat.yaw;
      this.placeInFreeWorld(plat.x, plat.y, plat.z);
      this.showCallout(`BAJASTE AL ANDÉN · ${st.name.toUpperCase()}`, '#38BDF8');
    } else {
      const y = this.openWorld.groundY(st.x + 5, st.z + 5, 0);
      this.placeInFreeWorld(st.x + 5, y, st.z + 5);
      this.showCallout(`SALISTE EN ${st.name.toUpperCase()}`, '#38BDF8');
    }
    this.emitHud(true);
  }

  private enterMetroStation(stationId: string): void {
    if (!this.openWorld) return;
    const plat = this.openWorld.transit.enterMetroStation(stationId);
    if (!plat) return;
    if (this.freeRoamVehicle !== 'foot') this.exitFreeRoamVehicle();
    this.openWorld.extras.cancelRace();
    this.openWorld.soapbox.cancel();
    this.inMetroStationId = stationId;
    this.openWorld.activeMetroStationId = stationId;
    this.metroStairCooldown = 1.6;
    this.pFacing = plat.yaw;
    this.placeInFreeWorld(plat.x, plat.y, plat.z);
    this.audio.playPickup();
    this.showCallout(`ESTACIÓN SUBTERRÁNEA · ${plat.station.name.toUpperCase()}`, '#38BDF8');
    this.emitHud(true);
  }

  private exitMetroStationToStreet(): void {
    if (!this.openWorld || !this.inMetroStationId) return;
    const exit = this.openWorld.transit.exitMetroStationToStreet(this.inMetroStationId);
    this.inMetroStationId = null;
    this.openWorld.activeMetroStationId = null;
    this.metroStairCooldown = 1.8;
    if (exit) {
      this.placeInFreeWorld(exit.x, exit.y, exit.z);
      this.showCallout(`SUBISTE A LA CALLE · ${exit.station.name.toUpperCase()}`, '#10B981');
    }
    this.audio.playPickup();
    this.emitHud(true);
  }

  public exitTrole(): void {
    if (!this.ridingTrole) return;
    this.ridingTrole = false;
    const nx = this.px + 3.2;
    const ny = this.openWorld ? this.openWorld.groundY(nx, this.pz, this.py) : this.py;
    this.placeInFreeWorld(nx, ny, this.pz);
    this.showCallout('BAJASTE DEL TROLEBÚS', '#38BDF8');
    this.emitHud(true);
  }

  public triggerTransitAction(): void {
    if (!this.openWorld || !this.isFreeRoam || this.phase !== 'playing') return;
    if (this.ridingMetro) {
      this.exitMetro();
      return;
    }
    if (this.ridingTrole) {
      this.exitTrole();
      return;
    }
    if (this.openWorld.extras.isNearGarage(this.px, this.pz)) {
      this.useTecniCarGarage();
      return;
    }
    const prompt = this.openWorld.transit.findPrompt(this.px, this.pz, this.inMetroStationId);
    if (!prompt) return;

    if (prompt.kind === 'metro_enter') {
      this.enterMetroStation(prompt.id);
      return;
    }
    if (prompt.kind === 'metro_exit') {
      this.exitMetroStationToStreet();
      return;
    }
    if (prompt.kind === 'metro') {
      const next = this.openWorld.transit.boardMetroAt(prompt.id);
      if (this.freeRoamVehicle !== 'foot') this.exitFreeRoamVehicle();
      this.openWorld.extras.cancelRace();
      this.openWorld.soapbox.cancel();
      this.inMetroStationId = null;
      this.openWorld.activeMetroStationId = null;
      this.ridingMetro = true;
      if (this.openWorld.wanted.getStars() > 0) {
        this.openWorld.wanted.clear();
      }
      this.audio.playPickup();
      this.showCallout(`METRO SUBTERRÁNEO · PRÓXIMA: ${next.name.toUpperCase()}`, '#38BDF8');
    } else if (prompt.kind === 'trole') {
      if (this.freeRoamVehicle !== 'foot') this.exitFreeRoamVehicle();
      this.openWorld.extras.cancelRace();
      this.openWorld.soapbox.cancel();
      this.ridingTrole = true;
      this.audio.playPickup();
      this.showCallout('A BORDO DEL TROLEBÚS · CORREDOR CENTRAL', '#10B981');
    } else if (prompt.kind === 'toll') {
      if (this.walletPlatica >= 1 && this.openWorld.transit.payToll(prompt.id)) {
        this.walletPlatica -= 1;
        this.callbacks.onWalletChange(-1);
        this.audio.playPickup();
        this.showCallout('PEAJE PAGADO ($1) · BUEN VIAJE', '#10B981');
      }
    } else if (prompt.kind === 'parade') {
      if (this.openWorld.transit.claimParadeBonus()) {
        this.walletPlatica += 30;
        this.callbacks.onWalletChange(30);
        this.triggerQuickEmote('diablada');
        this.openWorld.chaos.addViralViews(7500);
        this.showCallout('COMPARSA BANDA DE PUEBLO +$30', '#FACC15');
      }
    }
    this.emitHud(true);
  }

  public applySecretCode(code: string): { ok: boolean; title: string } {
    if (!this.openWorld) return { ok: false, title: 'Disponible solo en Modo Libre' };
    const res = this.openWorld.chaos.applySecretCode(code);
    this.openWorld.traffic.setSpeedMultiplier(this.openWorld.chaos.cheats.crazyTraffic ? 2.2 : 1);
    if (res.ok) {
      this.audio.playPickup();
      if (code.replace(/\D/g, '') === '5935') {
        ecuadorRadio.announceLiveEvent('¡Alerta sísmica! Reportan caída de ceniza y rocas cerca del Cotopaxi.');
      }
      this.showCallout(res.title, '#FACC15');
    } else {
      this.audio.playOnomatopoeia('chuta');
      this.showCallout(res.title, '#EF4444');
    }
    this.emitHud(true);
    return res;
  }

  public triggerChaosAction(playerName = ''): void {
    if (!this.openWorld || !this.isFreeRoam || this.phase !== 'playing') return;
    const prompt = this.openWorld.chaos.findPrompt(this.px, this.pz, this.openWorldHour);
    if (!prompt) return;
    if (prompt.kind === 'billboard') {
      if (this.openWorld.chaos.hijackBillboard(prompt.id, playerName)) {
        this.openWorld.people.notifyEmote(this.px, this.pz);
        this.audio.playStadiumHorn();
        this.spawnParticleBurst(this.px, this.py + 3, this.pz, 28, [0x38bdf8, 0xfacc15, 0xec4899], 5.5);
        ecuadorRadio.announceLiveEvent('¡Hackearon las pantallas gigantes del centro! Todo el barrio está mirando.');
        this.showCallout('PANTALLA GIGANTE TOMADA EN VIVO', '#38BDF8');
      }
    } else if (prompt.kind === 'cantuna') {
      this.walletPlatica += 85;
      this.callbacks.onWalletChange(85);
      this.openWorld.chaos.addViralViews(8500);
      this.audio.playPickup();
      this.spawnParticleBurst(this.px, this.py + 1.5, this.pz, 24, [0xf97316, 0xfacc15], 4.5);
      this.showCallout('TRATO DE CANTUÑA CUMPLIDO +$85', '#F97316');
    }
    this.emitHud(true);
  }

  public setEcuadorEvent(kind: EcuadorEventKind): void {
    this.activeEcuadorEvent = kind;
    this.ecuadorEventTimer = kind === 'none' ? 0 : 45;
    if (kind === 'apagon') {
      this.blackoutDark = true;
      this.audio.playOnomatopoeia('apagon');
      ecuadorRadio.announceLiveEvent('¡Última hora! Apagón nacional de 45 segundos en todo el Ecuador.');
      this.showCallout('¡APAGÓN NACIONAL!', '#FACC15');
    } else if (kind === 'carnaval') {
      this.blackoutDark = false;
      this.openWorld?.wanted.clear();
      this.audio.playOnomatopoeia('aplauso');
      ecuadorRadio.announceLiveEvent('¡Arranca el Carnaval! Espuma y alegría en las plazas del país.');
      this.showCallout('¡CARNAVAL EN ECUADOR!', '#A855F7');
    } else if (kind === 'ano_viejo') {
      this.blackoutDark = false;
      this.openWorldHour = 23.2;
      this.openWorld?.attractions.resetMonigotes();
      this.audio.playStadiumHorn();
      ecuadorRadio.announceLiveEvent('¡Noche de Año Viejo! Quema los monigotes en Quito, Guayaquil y Cuenca.');
      this.showCallout('¡QUEMA DE AÑOS VIEJOS!', '#F97316');
    } else {
      this.blackoutDark = false;
      this.showCallout('Día normal en Ecuador', '#38BDF8');
    }
    this.emitHud(true);
  }

  public triggerNearbyAttraction(): void {
    if (!this.openWorld || !this.isFreeRoam || this.phase !== 'playing') return;
    const prompt = this.openWorld.attractions.findPrompt(this.px, this.pz);
    if (!prompt) return;

    if (prompt.kind === 'chiva') {
      if (this.freeRoamVehicle !== 'foot') this.exitFreeRoamVehicle();
      this.px = this.openWorld.attractions.chivaX;
      this.pz = this.openWorld.attractions.chivaZ;
      this.py = this.openWorld.attractions.chivaY + 2.8;
      this.triggerQuickEmote('baile');
      ecuadorRadio.announceLiveEvent('¡La Chiva Fiestera recorre Quito a todo volumen!');
      this.showCallout('¡ARRIBA EN LA CHIVA!', '#FACC15');
    } else if (prompt.kind === 'equator_egg') {
      const won = Math.random() < 0.7;
      if (won) {
        this.walletPlatica += 30;
        this.callbacks.onWalletChange(30);
        this.audio.playPickup();
        this.spawnParticleBurst(this.px, this.py + 1.5, this.pz, 20, [0xfacc15, 0x38bdf8], 3.8);
        this.showCallout('¡HUEVO EQUILIBRADO EN 0°0\'0"! +$30', '#FACC15');
      } else {
        this.audio.playOnomatopoeia('chuta');
        this.showCallout('¡Casi! Intenta otra vez', '#F97316');
      }
    } else if (prompt.kind === 'swing') {
      this.pvy = 13.5;
      this.grounded = false;
      this.gliding = true;
      this.audio.playOnomatopoeia('aplauso');
      this.spawnParticleBurst(this.px, this.py + 2, this.pz, 18, [0x38bdf8, 0x10b981], 4.2);
      this.showCallout('¡COLUMPIO DEL FIN DEL MUNDO!', '#38BDF8');
    } else if (prompt.kind === 'glider') {
      if (this.freeRoamVehicle !== 'foot') this.exitFreeRoamVehicle();
      this.pvy = 15.5;
      this.pvx = Math.sin(this.pFacing) * 16;
      this.pvz = Math.cos(this.pFacing) * 16;
      this.grounded = false;
      this.gliding = true;
      this.audio.playPickup();
      this.spawnParticleBurst(this.px, this.py + 1.8, this.pz, 22, [0xf97316, 0xfacc15], 4.5);
      this.showCallout('¡VUELO EN PONCHO-ALA!', '#F97316');
    } else if (prompt.kind === 'monigote') {
      if (this.openWorld.attractions.burnMonigote(prompt.id)) {
        this.walletPlatica += 100;
        this.callbacks.onWalletChange(100);
        this.pvy = 10.5;
        this.grounded = false;
        this.audio.playOnomatopoeia('boom');
        this.spawnParticleBurst(this.px, this.py + 2.2, this.pz, 36, [0xf97316, 0xfacc15, 0xef4444], 6.0);
        ecuadorRadio.announceLiveEvent('¡Fuegos artificiales! Acaban de quemar un Año Viejo gigante.');
        this.showCallout('¡FELIZ AÑO NUEVO! +$100', '#F97316');
      }
    } else if (prompt.kind === 'market') {
      this.bargainTries++;
      if (this.bargainTries % 3 !== 0) {
        this.walletPlatica += 20;
        this.callbacks.onWalletChange(20);
        this.audio.playPickup();
        this.showCallout('¡TE DIERON LA YAPA! +$20', '#10B981');
      } else {
        this.audio.playOnomatopoeia('chuta');
        this.showCallout('«¡No pues caserito, así no sale ni el costo!»', '#EF4444');
      }
    }
    this.emitHud(true);
  }

  public notifyPhotoTaken(): void {
    if (!this.openWorld || !this.activeGig || this.activeGig.kind !== 'photo_quest') return;
    const dist = Math.hypot(this.activeGig.tx - this.px, this.activeGig.tz - this.pz);
    if (dist < 42) {
      const reward = this.activeGig.reward;
      const targetName = this.activeGig.targetName;
      this.activeGig = null;
      this.openWorld.gps.clear();
      this.walletPlatica += reward;
      this.stats.platica += reward;
      this.callbacks.onWalletChange(reward);
      this.audio.playPickup();
      this.showCallout(`¡POSTAL PERFECTA EN ${targetName.toUpperCase()}! +$${reward}`, '#E879F9');
      this.emitHud(true);
    }
  }

  public exitFreeRoamVehicle(): void {
    if (this.freeRoamVehicle === 'foot') return;
    const wasAirborneHeli =
      this.freeRoamVehicle === 'helicopter' &&
      this.openWorld &&
      this.py > this.openWorld.groundY(this.px, this.pz, this.py) + 3.5;
    this.mountFreeRoamVehicle('foot');
    if (wasAirborneHeli && !this.gliding) {
      this.grounded = false;
      this.gliding = true;
      this.pvy = -1.5;
      this.showCallout('SALTO EN PONCHO-ALA DESDE EL HELICÓPTERO', '#F97316');
    }
  }

  public setVehicleInput(kind: 'gas' | 'brake', held: boolean): void {
    if (kind === 'gas') this.vehicleGas = held;
    else this.vehicleBrake = held;
    if (held) void hapticTap('light');
  }

  public shiftVehicleGear(delta: -1 | 1): void {
    if (!this.isDriving() || this.phase !== 'playing') return;
    const order: readonly VehicleGear[] = ['R', 1, 2, 3, 4];
    const idx = order.indexOf(this.selectedGear);
    const nextIdx = clamp(idx + delta, 0, order.length - 1);
    if (nextIdx === idx) return;
    this.setVehicleGear(order[nextIdx]);
  }

  public setVehicleGear(gear: VehicleGear): void {
    if (!this.isDriving() || this.phase !== 'playing') return;
    if (this.selectedGear === gear) return;
    this.selectedGear = gear;
    this.audio.playPickup();
    void hapticTap('light');
    const label =
      gear === 'R'
        ? 'REVERSA (R)'
        : gear === 1
          ? 'MARCHA 1 · CIUDAD'
          : gear === 2
            ? 'MARCHA 2 · AVENIDA'
            : gear === 3
              ? 'MARCHA 3 · RUTA'
              : 'MARCHA 4 · SPORT';
    const color = gear === 'R' ? '#F87171' : gear === 4 ? '#F59E0B' : '#38BDF8';
    this.showCallout(label, color);
    this.emitHud(true);
  }

  public triggerVehicleHorn(): void {
    if (!this.isDriving() || this.phase !== 'playing') return;
    if (this.openWorld?.soapbox.isActive() && this.openWorld.soapbox.shoveNearby(this.px, this.pz)) {
      this.audio.playOnomatopoeia('zas');
      this.cameraTrauma = Math.max(this.cameraTrauma, 0.35);
      this.spawnParticleBurst(this.px, this.py + 0.5, this.pz, 16, [0xfacc15, 0xf97316, 0xb45309], 4.5);
      this.showCallout('¡EMPUJÓN LATERAL!', '#F97316');
      return;
    }
    if (this.freeRoamVehicle === 'bike') this.audio.playBikeBell();
    else if (this.freeRoamVehicle === 'bus') this.audio.playStadiumHorn();
    else this.audio.playKartHorn();
    this.openWorld?.people.notifyHorn(this.px, this.pz);
    this.openWorld?.birds.startlePigeons(this.px, this.pz);
    void hapticTap('light');
  }

  private isDriving(): boolean {
    return this.isFreeRoam && this.freeRoamVehicle !== 'foot';
  }

  private mountFreeRoamVehicle(next: 'foot' | 'bike' | 'kart' | EcuadorVehicleKind): void {
    if (!this.isFreeRoam || this.phase !== 'playing') return;
    if (this.ridingMetro) this.exitMetro();
    if (this.ridingTrole) this.exitTrole();
    if (next !== 'kart' && this.openWorld?.soapbox.isActive()) {
      this.openWorld.soapbox.cancel();
      this.openWorld.gps.clear();
    }
    const leavingHeli = this.freeRoamVehicle === 'helicopter' && next !== 'helicopter';
    const airborneHeliExit = leavingHeli && next === 'foot' && !this.grounded;
    if (leavingHeli) {
      this.heliVy = 0;
      this.terrainSlopePitch = 0;
    }
    if (this.playerBike) {
      this.eraActorsGroup.remove(this.playerBike);
      releaseGpuBuffers(this.playerBike);
      this.playerBike = null;
    }
    this.playerVehicleBeams = null;
    this.driveSpeed = 0;
    this.driveHeading = this.pFacing;
    this.vehicleGas = false;
    this.vehicleBrake = false;
    this.selectedGear = 2;
    this.dashTimer = 0;
    this.vehicleHealth = 100;
    this.freeRoamVehicle = next;
    if (next === 'bike') {
      const { root, beams } = buildEcuadorVehicleMesh('bike', false, true);
      root.position.set(this.px, this.py, this.pz);
      root.rotation.y = this.pFacing;
      this.eraActorsGroup.add(root);
      this.playerBike = root;
      this.playerVehicleBeams = beams;
      this.showCallout('¡EN BICICLETA POR EL ECUADOR!', '#EC4899');
    } else if (next === 'kart') {
      const { root, beams } = buildEcuadorVehicleMesh('kart', false, true);
      root.position.set(this.px, this.py, this.pz);
      root.rotation.y = this.pFacing;
      this.eraActorsGroup.add(root);
      this.playerBike = root;
      this.playerVehicleBeams = beams;
      this.showCallout(`¡COCHE DE MADERA #${this.kartDorsalNumber}!`, '#FACC15');
    } else if (
      next === 'taxi' ||
      next === 'bus' ||
      next === 'pickup' ||
      next === 'moto' ||
      next === 'helicopter' ||
      next === 'boat'
    ) {
      const { root, beams } = buildEcuadorVehicleMesh(next, false, true);
      root.position.set(this.px, this.py, this.pz);
      root.rotation.y = this.pFacing;
      this.eraActorsGroup.add(root);
      this.playerBike = root;
      this.playerVehicleBeams = beams;
      applyVehicleTuning(root, this.vehicleTuning);
      if (next === 'helicopter') {
        this.py += 1.5;
        this.grounded = false;
      }
      this.showCallout(`AL VOLANTE: ${getVehicleDisplayName(next).toUpperCase()}`, '#FACC15');
    } else if (airborneHeliExit) {
      this.grounded = false;
      this.gliding = true;
      this.pvy = -1.5;
      this.showCallout('SALTO EN PONCHO-ALA DESDE EL HELICÓPTERO', '#F97316');
    } else {
      this.showCallout('A PIE · PASEO LIBRE', '#38BDF8');
    }
    setRigCaneVisible(this.playerRig, !this.playerBike);
    this.spawnParticleBurst(this.px, 1.0, this.pz, 14, [0xfacc15, 0x38bdf8], 4.0);
    this.audio.playPickup();
    this.emitHud(true);
  }

  private refreshPlayerUpgradesVisual(): void {
    const active: ShopUpgradeId[] =
      this.phase === 'shop' && this.previewUpgradeId
        ? [this.previewUpgradeId]
        : this.unlockedUpgrades;
    applyUpgradeVisuals(this.playerRig, active);
  }

  public previewUpgrade(upgradeId: ShopUpgradeId | null): void {
    this.previewUpgradeId = upgradeId;
    this.refreshPlayerUpgradesVisual();
    if (this.phase === 'shop' && upgradeId) {
      this.pFacing = 0.28;
      this.playerRig.root.rotation.y = this.pFacing;
      const palette: Record<ShopUpgradeId, number[]> = {
        megafono: [0x1d4ed8, 0x38bdf8, 0xf8fafc],
        zapatos_marcha: [0x16a34a, 0x4ade80, 0xfacc15],
        escudo_pueblo: [0xdc2626, 0xfacc15, 0x1d4ed8],
        caja_cacerolas: [0xfacc15, 0xe2e8f0, 0xf97316],
      };
      this.spawnParticleBurst(this.px, 1.15, this.pz, 12, palette[upgradeId], 3.2);
    }
  }

  public previewSkin(skinId: string | null): void {
    this.previewSkinId = skinId;
    this.rebuildPlayerRig(skinId ?? this.selectedSkinId);
    if (this.phase === 'shop') {
      this.spawnParticleBurst(this.px, 1.1, this.pz, 10, [0xfacc15, 0x38bdf8], 3.2);
    }
  }

  public toggleCameraMode(): CameraMode {
    // Strictly 2 camera modes: 360° Free Orbit ('free') and First-Person ('first')
    this.cameraMode = this.cameraMode === 'first' ? 'free' : 'first';
    if (this.cameraMode === 'first') {
      this.fpYaw = this.pFacing;
      this.fpPitch = -0.05;
      this.showCallout('PRIMERA PERSONA', '#38BDF8');
    } else {
      this.orbitYaw = Math.atan2(this.camPos.x - this.px, this.camPos.z - this.pz);
      this.orbitPitch = 0.44;
      this.showCallout('CÁMARA 360°', '#34D399');
    }
    this.playerRig.root.visible = this.cameraMode !== 'first' || this.phase !== 'playing';
    void hapticTap('light');
    this.emitHud(true);
    return this.cameraMode;
  }

  public rotateFirstPerson(deltaX: number, deltaY: number): void {
    if (this.phase !== 'playing' || this.activeDialogue) return;
    if (this.photoMode) {
      this.adjustPhotoCamera(-deltaX * 0.008, deltaY * 0.006, 0);
      return;
    }
    if (this.cameraMode === 'first') {
      this.fpYaw -= deltaX * 0.0055 * this.fpSensitivity;
      this.fpPitch = clamp(this.fpPitch - deltaY * 0.004 * this.fpSensitivity, -0.52, 0.42);
      this.pFacing = this.fpYaw;
    } else if (this.cameraMode === 'free') {
      // Full 360° horizontal orbit; vertical pitch clamped strictly above the ground plane (0.08..1.48 rad)
      this.orbitYaw -= deltaX * 0.0068 * this.fpSensitivity;
      // Positive pitch = camera above looking down; negative = camera low behind, tilting up to the sky (−90°).
      this.orbitPitch = clamp(this.orbitPitch + deltaY * 0.0052 * this.fpSensitivity, -FREE_CAM_SKY_PITCH, 1.48);
      this.orbitManualTimer = 4.0;
    }
  }

  public setFpSensitivity(sens: number): void {
    this.fpSensitivity = clamp(sens, 0.5, 2.0);
  }

  /** Comodidad visual: fuerza de la sacudida de cámara y destellos. */
  public setComfort(options: { shakeStrength: number; reduceFlashes: boolean }): void {
    this.shakeScale = clamp(options.shakeStrength, 0, 1);
    this.world.setReduceFlashes(options.reduceFlashes);
  }

  public startDailyChallenge(eraIndex: number, modifier: 'first_person' | 'rain' | 'double_speed'): void {
    this.isEndless = false;
    this.isDailyRun = true;
    this.dailyModifier = modifier;
    this.startNewGame(eraIndex, true);
    if (modifier === 'first_person') {
      this.cameraMode = 'first';
      this.playerRig.root.visible = false;
    } else if (modifier === 'rain') {
      this.isRaining = true;
      this.rainTimer = 999;
      this.audio.setRainAmbient(true);
    }
    const label =
      modifier === 'first_person'
        ? 'RETO DIARIO · 1ª PERSONA'
        : modifier === 'rain'
          ? 'RETO DIARIO · TORMENTA'
          : 'RETO DIARIO · TURBO x2';
    this.triggerEventBanner(label, '#FACC15');
    this.emitHud(true);
  }

  public setMenuScreen(screen: 'title' | 'episodes' | 'shop'): void {
    if (this.openWorld) {
      this.isFreeRoam = false;
      this.loadEraScene(this.eraIndex);
    }
    this.phase = screen;
    this.playerRig.root.visible = true;
    if (screen !== 'shop' && (this.previewSkinId || this.previewUpgradeId)) {
      this.previewSkinId = null;
      this.previewUpgradeId = null;
      this.rebuildPlayerRig(this.selectedSkinId);
    }
    if (screen === 'shop') {
      this.px = PLAYER_SPAWN.x;
      this.py = 0;
      this.pz = PLAYER_SPAWN.z;
      this.pFacing = 0.25;
      this.playerRig.root.position.set(this.px, 0, this.pz);
      this.playerRig.root.rotation.y = this.pFacing;
    }
    this.setDialogue(null);
    this.keysHeld.clear();
    this.justPressed.clear();
    this.callbacks.onPhaseChange(screen, 'none', { ...this.stats }, this.eraIndex);
  }

  private initProjectilePool(): void {
    const geo = new THREE.OctahedronGeometry(0.3, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd62828,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        active: false,
        mesh,
        x: 0,
        y: 1.2,
        z: 0,
        vx: 0,
        vz: 0,
        life: 0,
      });
    }
  }

  private initParticlePool(): THREE.InstancedMesh {
    const capacity = 76;
    const geo = new THREE.OctahedronGeometry(0.16, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const inst = new THREE.InstancedMesh(geo, mat, capacity);
    inst.frustumCulled = false;
    for (let i = 0; i < capacity; i++) {
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
      inst.setColorAt(i, _color.setHex(0xf4c430));
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        scale: 1,
        colorHex: 0xf4c430,
      });
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.scene.add(inst);
    return inst;
  }

  private spawnParticleBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colors: number[],
    speedBase = 4.5,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      const ang = Math.random() * Math.PI * 2;
      const spd = speedBase * (0.45 + Math.random() * 0.85);
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(ang) * spd;
      p.vy = 2.6 + Math.random() * 3.8;
      p.vz = Math.sin(ang) * spd;
      p.maxLife = 0.32 + Math.random() * 0.28;
      p.life = p.maxLife;
      p.scale = 0.7 + Math.random() * 0.85;
      p.colorHex = colors[i % colors.length];
    }
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.interactHeld = false;
    this.jumpBufferTimer = 0;
    this.pvx = 0;
    this.pvz = 0;
    this.driveSpeed = 0;
    this.vehicleGas = false;
    this.vehicleBrake = false;
  }

  public setGraphicsQuality(quality: 'auto' | 'alta' | 'media'): void {
    this.graphicsQuality = quality;
    if (this.isSoftwareGl || quality === this.appliedQuality) return;
    this.appliedQuality = quality;
    this.setShadowsActive(quality !== 'media');
    if (quality === 'media') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 0.92));
    } else if (quality === 'alta') {
      // Crisp 1.35x + 1024 tight-frustum shadow = sharp AND smooth 60 FPS on mobile GPUs!
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15));
    }
    this.handleResize();
  }

  private setShadowsActive(active: boolean): void {
    this.renderer.shadowMap.autoUpdate = active;
    this.renderer.shadowMap.needsUpdate = true;
    this.keyLight.shadow.intensity = active ? 1 : 0;
  }

  public setVirtualJoystick(x: number, y: number): void {
    const len = Math.hypot(x, y);
    if (len > 1) {
      this.joyX = x / len;
      this.joyY = y / len;
    } else {
      this.joyX = x;
      this.joyY = y;
    }
  }

  public triggerJump(): void {
    if (this.phase !== 'playing' || this.activeDialogue || this.cutscene) return;

    // -1. Soccer kick / header in 2001 Atahualpa mode (and block ALL dialogues on the pitch!)
    if (this.getActiveEra().missionMode === 'partido_gol_2001') {
      if (this.soccerBall && !this.goalScored2001 && (this.playerHasBall || Math.hypot(this.px - this.bx, this.pz - this.bz) < 2.5)) {
        const isHeader = this.py > 0.22;
        this.playerHasBall = false;
        this.ballStealCooldown = 0.35;
        const toGoalX = 0 - this.bx;
        const toGoalZ = -10.2 - this.bz;
        const gLen = Math.max(0.01, Math.hypot(toGoalX, toGoalZ));
        const fx = Math.sin(this.pFacing);
        const fz = Math.cos(this.pFacing);
        const dirX = fz < 0.25 ? (fx * 0.4 + (toGoalX / gLen) * 0.6) : fx;
        const dirZ = fz < 0.25 ? (fz * 0.4 + (toGoalZ / gLen) * 0.6) : fz;
        const dLen = Math.max(0.01, Math.hypot(dirX, dirZ));
        const power = isHeader ? 23.0 : 19.0;
        this.bvx = (dirX / dLen) * power;
        this.bvz = (dirZ / dLen) * power;
        this.bvy = isHeader ? 4.8 : 2.5;
        if (isHeader) {
          this.slowMoTimer = 0.22;
          this.showCallout('¡CABEZAZO!', '#FACC15');
        }
        this.audio.playDenuncia(1);
        void hapticTap('heavy');
        this.spawnParticleBurst(this.bx, this.by, this.bz, 12, [0xfacc15, 0xffffff], 5.5);
      }
      return;
    }
    if (
      this.openWorld &&
      !this.isDriving() &&
      this.grounded &&
      this.openWorld.attractions.isNearEquator(this.px, this.pz)
    ) {
      this.pvy = Math.max(this.pvy, 11.4);
      this.grounded = false;
      this.audio.playPickup();
      void hapticTap('light');
      return;
    }
    this.justPressed.add('Space');
    void hapticTap('light');
  }

  public triggerDash(): void {
    if (this.phase !== 'playing' || this.activeDialogue || this.cutscene) return;

    // -1. Soccer kick / header in 2001 Atahualpa mode (and block ALL dialogues on the pitch!)
    if (this.getActiveEra().missionMode === 'partido_gol_2001') {
      if (this.soccerBall && !this.goalScored2001 && (this.playerHasBall || Math.hypot(this.px - this.bx, this.pz - this.bz) < 2.5)) {
        const isHeader = this.py > 0.22;
        this.playerHasBall = false;
        this.ballStealCooldown = 0.35;
        const toGoalX = 0 - this.bx;
        const toGoalZ = -10.2 - this.bz;
        const gLen = Math.max(0.01, Math.hypot(toGoalX, toGoalZ));
        const fx = Math.sin(this.pFacing);
        const fz = Math.cos(this.pFacing);
        const dirX = fz < 0.25 ? (fx * 0.4 + (toGoalX / gLen) * 0.6) : fx;
        const dirZ = fz < 0.25 ? (fz * 0.4 + (toGoalZ / gLen) * 0.6) : fz;
        const dLen = Math.max(0.01, Math.hypot(dirX, dirZ));
        const power = isHeader ? 23.0 : 19.0;
        this.bvx = (dirX / dLen) * power;
        this.bvz = (dirZ / dLen) * power;
        this.bvy = isHeader ? 4.8 : 2.5;
        if (isHeader) {
          this.slowMoTimer = 0.22;
          this.showCallout('¡CABEZAZO!', '#FACC15');
        }
        this.audio.playDenuncia(1);
        void hapticTap('heavy');
        this.spawnParticleBurst(this.bx, this.by, this.bz, 12, [0xfacc15, 0xffffff], 5.5);
      }
      return;
    }
    this.justPressed.add('ShiftLeft');
    void hapticTap('medium');
  }

  public setInteractHeld(held: boolean): void {
    this.interactHeld = held;
    if (held && this.phase === 'playing' && !this.activeDialogue) {
      this.triggerInteractOrDenuncia();
    }
  }

  public tapTimingGame(): void {
    if (!this.timingGame || this.phase !== 'playing' || this.activeDialogue) return;
    const tg = this.timingGame;
    const inZone = tg.cursor >= tg.zoneStart && tg.cursor <= tg.zoneEnd;
    if (inZone) {
      tg.hits += 1;
      this.addCombo(1);
      void hapticTap('medium');
      this.audio.playPickup();
      this.spawnParticleBurst(tg.target.spec.x, (tg.target.spec.y ?? 0) + 1.5, tg.target.spec.z,12, [0x22c55e, 0xfacc15], 4.5);
      if (tg.hits >= tg.needed) {
        const doneObj = tg.target;
        this.timingGame = null;
        this.addCombo(1);
        this.completeObjective(doneObj);
      } else {
        // Shift zone & slightly speed up for thrilling progression
        const width = Math.max(0.18, 0.28 - tg.hits * 0.04);
        tg.zoneStart = 0.16 + Math.random() * (0.68 - width);
        tg.zoneEnd = tg.zoneStart + width;
        tg.speed = Math.min(1.65, tg.speed + 0.18);
      }
    } else {
      void hapticTap('light');
      this.audio.playLand();
      tg.dir = tg.dir === 1 ? -1 : 1;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.12);
    }
    this.emitHud(true);
  }

  public triggerUltimate(): void {
    if (this.phase !== 'playing' || this.activeDialogue || this.ultimateCharge < 100) return;
    const era = this.getActiveEra();
    if (era.isMemorial) return;
    this.ultimateCharge = 0;
    this.slowMoTimer = 0.25;
    this.cameraTrauma = 0.85;
    this.shockwaveTimer = 0.55;
    this.shockwaveMaxScale = 18;
    this.shockwaveRing.position.set(this.px, 0.12, this.pz);
    const stunned = this.enemies.length;
    for (const e of [...this.enemies]) {
      this.damageEnemy(e, 2, e.x - this.px, e.z - this.pz, 3.8, true);
    }
    if (stunned > 0) this.registerWaveStuns(stunned);
    this.spawnAlly(this.px + 2.0, this.pz + 1.5, false, this.allies.length % 3);
    this.spawnParticleBurst(this.px, 1.5, this.pz, 40, [0xfacc15, 0x1d4ed8, 0xdc2626], 9.0);
    this.stats.score += 120;
    this.audio.playOnomatopoeia('boom');
    void hapticTap('heavy');
    this.showCallout('¡FURIA TRICOLOR!', '#FACC15', '¡BOOM!');
    this.emitHud(true);
  }

  public skipCutscene(): void {
    if (!this.cutscene) return;
    const wasGoal = this.cutscene.kind === 'gol_2001';
    const wasMusicians = this.cutscene.kind === 'musicos_fp';
    this.cutscene = null;
    this.playerRig.root.visible = this.cameraMode !== 'first' || this.phase !== 'playing';
    this.clearInputs();
    if (wasMusicians) {
      this.spawnAlly(this.musiciansPos.x - 1.2, this.musiciansPos.z + 1.0, false, 0);
      this.spawnAlly(this.musiciansPos.x + 1.2, this.musiciansPos.z + 1.0, false, 1);
      this.showCallout('¡2 VECINOS SE UNEN A TU MARCHA!', '#22C55E');
      this.audio.playOnomatopoeia('aplauso');
    }
    if (wasGoal) {
      const era = this.getActiveEra();
      this.objectives.forEach((o) => {
        o.collected = true;
        o.group.visible = false;
      });
      this.callbacks.onProgressUnlock(this.eraIndex, this.stats.score + 300, 3);
      // Show decision screen directly after the celebration (no walking to NPCs on the pitch!)
      this.setDialogue({
        eraId: era.id,
        kind: 'era_decision',
        title: era.title,
        subtitle: era.subtitle,
        yearTag: era.yearLabel,
        locationLabel: era.locationLabel,
        beats: [
          {
            side: 'left',
            speaker: era.leaderName,
            role: era.leaderRole,
            portraitId: era.leaderPortrait,
            quote: era.leaderResolutionPrompt,
            accentHex: '#FACC15',
          },
        ],
        choices: era.choices,
      });
    }
    this.emitHud(true);
  }

  public startEndlessMode(): void {
    this.isFreeRoam = false;
    this.isEndless = true;
    const idx = ERAS.findIndex((e) => e.id === 'era_2010_30s');
    this.startNewGame(idx >= 0 ? idx : 0, true);
    this.showCallout('¡PLAZA SIN FIN · OLEADA 1!', '#F59E0B');
  }

  public startFreeRoam(): void {
    this.isEndless = false;
    this.isDailyRun = false;
    this.dailyModifier = 'none';
    this.isFreeRoam = true;
    this.startNewGame(Math.max(0, ERAS.findIndex((e) => e.venue === 'carondelet')), true);
    this.showCallout('TURISMO LIBRE · RECORRE EL ECUADOR', '#38BDF8');
    this.emitHud(true);
  }

  public fastTravel(venue: VenueTheme): void {
    const spot = this.openWorld?.fastTravel(venue, true);
    if (!spot) return;
    // Cleanly reset transit rides, photo mode & active races on fast travel
    this.ridingMetro = false;
    this.ridingTrole = false;
    this.inMetroStationId = null;
    if (this.openWorld) this.openWorld.activeMetroStationId = null;
    this.photoMode = false;
    this.openWorld?.extras.cancelRace();
    this.openWorld?.soapbox.cancel();
    this.placeInFreeWorld(spot.x, spot.y, spot.z);
    this.emitHud(true);
  }

  private placeInFreeWorld(x: number, y: number, z: number): void {
    this.px = x;
    this.py = y;
    this.pz = z;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.driveSpeed = 0;
    this.grounded = true;
    this.petX = x + 1.2;
    this.petZ = z + 1.2;
    this.playerRig.root.position.set(x, y, z);
    this.playerRig.shadowMesh.position.y = 0.018;
    this.camPos.set(x, y + 9.4, z + 10.6);
    this.camLook.set(x, y + 1.8, z - 2.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private openFreeWorld(): void {
    this.setDialogue(null);
    this.clearEraActors();
    this.camera.far = 1500;
    this.camera.updateProjectionMatrix();
    (this.scene.fog as THREE.FogExp2).density = 0.0022;
    const openWorld = new OpenWorld({
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      plaza: this.world,
      shadowTex: this.shadowTex,
      onArrive: (name) => this.showCallout(`¡LLEGASTE A ${name.toUpperCase()}!`, '#38BDF8'),
      onPeopleReward: (platica, title) => {
        const delta = Math.max(platica, -this.walletPlatica);
        this.walletPlatica += delta;
        this.stats.platica += delta;
        this.callbacks.onWalletChange(delta);
        this.audio.playPickup();
        this.showCallout(delta ? `${title} ${delta > 0 ? '+' : '-'}$${Math.abs(Math.round(delta))}` : title, '#FACC15');
        this.emitHud(true);
      },
      onWantedChange: (stars, reason) => {
        if (reason?.includes('Choque')) {
          this.vehicleHealth = Math.max(20, this.vehicleHealth - 18);
          this.spawnParticleBurst(this.px, this.py + 0.9, this.pz, 14, [0xf97316, 0x94a3b8], 3.8);
        }
        this.audio.playOnomatopoeia('sirena');
        this.showCallout(`★`.repeat(stars) + ` ${reason ?? '¡TE BUSCA EL CHAPA!'}`, '#EF4444');
        this.emitHud(true);
      },
      onBusted: (finePlatica) => {
        this.photoMode = false;
        const delta = -Math.min(this.walletPlatica, finePlatica);
        this.walletPlatica += delta;
        this.callbacks.onWalletChange(delta);
        this.audio.playOnomatopoeia('sirena');
        this.showCallout(`¡MULTADO POR EL CHAPA! -$${Math.abs(delta)}`, '#EF4444');
        this.emitHud(true);
      },
      onEscaped: (bonusPlatica) => {
        this.walletPlatica += bonusPlatica;
        this.callbacks.onWalletChange(bonusPlatica);
        this.audio.playPickup();
        ecuadorRadio.announceLiveEvent('Reportan a un conductor escapando de los agentes por las calles del Ecuador.');
        this.showCallout(`¡ESCAPASTE DEL CHAPA! +$${bonusPlatica}`, '#10B981');
        this.emitHud(true);
      },
      onTrafficHorn: () => {
        this.audio.playKartHorn();
      },
      onStreetGoal: () => {
        this.walletPlatica += 25;
        this.callbacks.onWalletChange(25);
        this.audio.playStadiumHorn();
        this.spawnParticleBurst(this.px, this.py + 2, this.pz, 24, [0xfacc15, 0x1d4ed8, 0xdc2626], 5.0);
        this.showCallout('¡GOOOL DE CASCARITA! +$25', '#22C55E');
        this.emitHud(true);
      },
      onTollSmash: (tollName) => {
        this.openWorld?.wanted.addHeat(1, `¡Volaste el ${tollName}!`, { x: this.px, z: this.pz }, this.pFacing);
        this.openWorld?.chaos.addViralViews(6800);
        this.spawnParticleBurst(this.px, this.py + 1.2, this.pz, 24, [0xef4444, 0xfacc15, 0xffffff], 5.5);
        ecuadorRadio.announceLiveEvent(`¡Última hora! Se acaban de volar la barrera del ${tollName}.`);
        this.emitHud(true);
      },
      onRoadblockSmash: () => {
        this.audio.playOnomatopoeia('boom');
        this.cameraTrauma = Math.max(this.cameraTrauma, 0.55);
        this.spawnParticleBurst(this.px, this.py + 1.0, this.pz, 26, [0xf97316, 0xfacc15, 0xffffff], 6.0);
        this.showCallout('¡ROMPISTE EL CONTROL POLICIAL!', '#F97316');
        this.emitHud(true);
      },
    });
    this.openWorld = openWorld;
    this.activeGig = null;
    this.placeInFreeWorld(PLAYER_SPAWN.x, openWorld.spawnY, PLAYER_SPAWN.z);
    this.holdSceneUntilReady(openWorld.spawnReady);
  }

  private closeFreeWorld(): void {
    if (!this.openWorld) return;
    this.openWorld.dispose();
    this.openWorld = null;
    this.activeGig = null;
    this.ridingTrole = false;
    this.ridingMetro = false;
    this.inMetroStationId = null;
    this.cinematicCam = false;
    this.photoMode = false;
    this.dayNightSummary = null;
    if (this.cockpitInterior) this.cockpitInterior.group.visible = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.environment = this.baseEnvTarget?.texture ?? null;
    this.scene.environmentIntensity = 0.72;
    ecuadorRadio.stop();
    ambientDrivingAudio.stop();
    streetVoiceEngine.stopAll();
    this.camera.far = 240;
    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();
    this.keyLight.shadow.camera.left = -19;
    this.keyLight.shadow.camera.right = 19;
    this.keyLight.shadow.camera.top = 19;
    this.keyLight.shadow.camera.bottom = -19;
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 80;
    this.keyLight.shadow.camera.updateProjectionMatrix();
  }

  private addCombo(amount = 1): void {
    const passive = getSkinPassive(this.selectedSkinId);
    this.comboCount = Math.min(99, this.comboCount + amount);
    if (this.comboCount > this.maxComboInEra) this.maxComboInEra = this.comboCount;
    this.comboTimer = 4.6;
    this.ultimateCharge = Math.min(100, this.ultimateCharge + 14 * amount * passive.ultGainMult);
    if (this.comboCount >= 5) this.callbacks.onAchievement?.('combo_5');
    if (this.comboCount >= 2) {
      this.stats.score += 15 * this.comboCount;
    }
  }

  private showCallout(text: string, color = '#F4C430', sfxLabel?: string): void {
    this.calloutId += 1;
    const era = this.getActiveEra();
    const cleanSfx = era?.isMemorial ? undefined : sfxLabel;
    this.activeCallout = { text, color, id: this.calloutId, timer: 1.55, sfxLabel: cleanSfx };
    this.emitHud(true);
  }

  private buildObjectiveActor(spec: EraObjectiveSpec, era: EraDefinition, idx: number): ObjectiveActor {
    const g = new THREE.Group();
    let citizenRig: AnimatedCharacterRig | undefined;

    const ringColor =
      era.missionMode === 'sabotaje_corrupcion'
        ? 0xd62828
        : era.missionMode === 'encender_protesta'
          ? 0xa855f7
          : era.missionMode === 'escolta_pueblo'
            ? 0x22c55e
            : 0xf4c430;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.18, 22),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(ring);

    if (spec.shape === 'citizen') {
      // Actual 3D Ecuadorian citizen waiting to join your protest march!
      const look = ALLY_LOOKS[idx % ALLY_LOOKS.length];
      citizenRig = buildAnimatedCharacter(look, 'ally', this.shadowTex, 0.98);
      g.add(citizenRig.root);
    } else {
      const mainMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.34,
        metalness: 0.3,
        emissive: spec.color,
        emissiveIntensity: 0.28,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf4c430,
        roughness: 0.25,
        metalness: 0.7,
      });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 });

      const bodyGroup = new THREE.Group();
      bodyGroup.position.y = spec.shape === 'barrier' || spec.shape === 'candle' ? 0.65 : 1.08;
      g.add(bodyGroup);
      g.userData.bodyGroup = bodyGroup;

      if (spec.shape === 'scroll') {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 10), mainMat);
        cyl.rotation.z = 0.4;
        bodyGroup.add(cyl);
      } else if (spec.shape === 'rail') {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 0.32), mainMat);
        beam.rotation.z = 0.22;
        bodyGroup.add(beam);
      } else if (spec.shape === 'barrel') {
        bodyGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 12), mainMat));
      } else if (spec.shape === 'camera') {
        bodyGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.46, 0.44), darkMat));
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.42, 10), mainMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.z = 0.32;
        bodyGroup.add(lens);
      } else if (spec.shape === 'mic') {
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.9, 8), darkMat);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), mainMat);
        head.position.y = 0.48;
        bodyGroup.add(stand, head);
      } else if (spec.shape === 'candle') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.4, 8), darkMat);
        const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.85, 10), mainMat);
        candle.position.y = 0.55;
        const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), goldMat);
        flame.position.y = 1.15;
        bodyGroup.add(base, candle, flame);
      } else if (spec.shape === 'barrier') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.72), mainMat);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.76), goldMat);
        stripe.position.y = 0.2;
        bodyGroup.add(box, stripe);
      } else {
        bodyGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.32), mainMat));
        const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
        top.position.y = 0.45;
        bodyGroup.add(top);
      }
    }

    g.position.set(spec.x, 0, spec.z);
    this.eraActorsGroup.add(g);

    return {
      spec,
      group: g,
      collected: false,
      hp: era.missionMode === 'sabotaje_corrupcion' ? 2 : 1,
      beaconRing: ring,
      citizenRig,
    };
  }

  private spawnAlly(x: number, z: number, permanent: boolean, lookIdx = 0, partOfMinigame = false): void {
    if (this.isMinigame() && !partOfMinigame) return;
    const rig = buildAnimatedCharacter(
      ALLY_LOOKS[lookIdx % ALLY_LOOKS.length],
      'ally',
      this.shadowTex,
      0.96,
    );
    rig.root.position.set(x, 0, z);
    this.eraActorsGroup.add(rig.root);
    const roles: Array<'empuje' | 'distractor' | 'apoyo'> = ['empuje', 'distractor', 'apoyo'];
    this.allies.push({
      rig,
      x,
      z,
      facing: this.pFacing,
      walkPhase: Math.random() * 5,
      life: permanent ? -1 : 14.0,
      bumpCooldown: 0,
      role: roles[lookIdx % roles.length],
      roleCd: 3.0 + Math.random() * 3.0,
    });
  }

  private getActiveEra(): EraDefinition {
    return this.arcadeEraOverride ?? ERAS[this.eraIndex] ?? ERAS[0];
  }

  /** Sports minigames field only their own players: no allies, enemies or random world events. */
  private isMinigame(): boolean {
    const mode = this.getActiveEra().missionMode;
    return (
      mode === 'ecuavoley_arcade' ||
      mode === 'coches_madera' ||
      mode === 'partido_gol_2001' ||
      mode === 'marcha_olimpica' ||
      mode === 'ciclismo_cumbre'
    );
  }

  /** True when the current run is a story chapter, which opens with its newspaper summary. */
  public isStoryRun(): boolean {
    return !this.isFreeRoam && !this.isEndless && !this.isDailyRun && this.arcadeEraOverride === null;
  }

  public setPet(petId: PetId): void {
    this.selectedPetId = petId;
    if (this.petRig) {
      this.scene.remove(this.petRig.root);
      this.petRig = null;
    }
    const built = createPetMesh3D(petId);
    if (built) {
      this.petRig = built;
      const isShop = this.phase === 'shop';
      this.petX = isShop ? this.px - 0.88 : this.px - 1.15;
      this.petZ = isShop ? this.pz + 0.35 : this.pz + 0.85;
      const petY = petId === 'condor' ? (isShop ? 1.68 : 4.4) : 0;
      this.petRig.root.position.set(this.petX, petY, this.petZ);
      this.scene.add(this.petRig.root);
      if (isShop) {
        this.spawnParticleBurst(this.petX, petY + 0.45, this.petZ, 10, [0xfacc15, 0x34d399], 2.8);
      }
    }
  }

  public setPostcardPose(pose: PostcardPose | null): void {
    this.postcardPose = pose;
    if (pose) {
      this.pFacing = this.orbitYaw;
    }
    this.emitHud(true);
  }

  /** 3.3 Trigger a live 3D quick emote (Saludo, Baile Bomba/Pasacalle, or Bandera Tricolor) */
  public triggerQuickEmote(emote: QuickEmoteId): void {
    if (
      this.phase !== 'playing' ||
      this.activeDialogue ||
      this.cutscene ||
      this.isDriving() ||
      this.ridingMetro ||
      this.ridingTrole ||
      Boolean(this.openWorld?.soapbox.isActive()) ||
      !this.grounded
    ) {
      return;
    }
    const waterSurf = this.waterSurfaceAt(this.px, this.pz);
    if (waterSurf !== null && waterSurf - this.py > SWIM_FROM) return;
    this.quickEmote = emote;
    this.quickEmoteTimer = 2.6;
    this.openWorld?.people.notifyEmote(this.px, this.pz);
    if (
      this.openWorld &&
      (emote === 'baile' || emote === 'marimba' || emote === 'salsa' || emote === 'diablada') &&
      this.openWorld.people.hasNearbyPed()
    ) {
      this.openWorld.chaos.startDanceDuel(this.px, this.py, this.pz);
      this.walletPlatica += 35;
      this.callbacks.onWalletChange(35);
      this.showCallout('DUELO DE BAILE GANADO +$35', '#EC4899');
    }
    if (this.handFlagMesh) {
      this.handFlagMesh.parent?.remove(this.handFlagMesh);
      this.handFlagMesh = null;
    }
    if (emote === 'bandera') {
      const flag = createHandTricolorFlagMesh();
      flag.position.set(0.02, -0.48, 0.14);
      this.playerRig.rightArm.add(flag);
      this.handFlagMesh = flag;
      this.spawnParticleBurst(this.px, this.py + 2.0, this.pz, 18, [0xfacc15, 0x1d4ed8, 0xdc2626], 4.5);
      this.audio.playStadiumHorn();
      this.showCallout('¡VIVA EL ECUADOR!', '#FACC15');
    } else if (emote === 'baile') {
      this.spawnParticleBurst(this.px, this.py + 1.5, this.pz, 14, [0xfacc15, 0xec4899, 0x22c55e], 3.6);
      this.audio.playOnomatopoeia('aplauso');
      this.showCallout('¡SANJUANITO!', '#F472B6');
    } else if (emote === 'marimba') {
      this.spawnParticleBurst(this.px, this.py + 1.5, this.pz, 16, [0x10b981, 0xfacc15], 3.8);
      this.audio.playOnomatopoeia('aplauso');
      this.showCallout('¡MARIMBA!', '#10B981');
    } else if (emote === 'salsa') {
      this.spawnParticleBurst(this.px, this.py + 1.5, this.pz, 16, [0xf97316, 0xfacc15], 4.0);
      this.audio.playPickup();
      this.showCallout('¡SALSA CHOKE!', '#F97316');
    } else if (emote === 'diablada') {
      this.spawnParticleBurst(this.px, this.py + 1.8, this.pz, 18, [0xef4444, 0xfacc15], 4.4);
      this.audio.playOnomatopoeia('boom');
      this.showCallout('¡DIABLADA!', '#EF4444');
    } else if (emote === 'gol') {
      this.spawnParticleBurst(this.px, this.py + 2.0, this.pz, 20, [0x22c55e, 0xfacc15], 4.6);
      this.audio.playStadiumHorn();
      this.showCallout('¡GOOOOL!', '#22C55E');
    } else if (emote === 'carioca') {
      this.spawnParticleBurst(this.px, this.py + 1.6, this.pz, 24, [0xffffff, 0xbae6fd, 0xa855f7], 5.2);
      this.audio.playPickup();
      this.showCallout('¡CARNAVAL!', '#A855F7');
    } else {
      this.spawnParticleBurst(this.px, this.py + 1.8, this.pz, 10, [0x38bdf8, 0xfacc15], 3.0);
      this.audio.playPickup();
      this.showCallout('¡QUÉ MÁS VECI!', '#38BDF8');
    }
    void hapticTap('light');
    // 1.2 Street Photographer snaps a photo when you perform an emote!
    this.triggerPhotographerSnap();
  }

  private triggerPhotographerSnap(): void {
    if (!this.photographerRig || this.photographerCooldown > 0 || this.phase !== 'playing') return;
    this.photographerCooldown = 16;
    this.walletPlatica += 25;
    this.stats.platica += 25;
    this.callbacks.onWalletChange(25);
    this.spawnFloatingText(this.px, 2.25, this.pz, '+$25', '#38BDF8');
    this.spawnParticleBurst(this.px, 1.85, this.pz, 16, [0xffffff, 0xfef08a, 0x38bdf8], 5.5);
    this.audio.playOnomatopoeia('billete');
    this.showCallout('¡PRIMERA PLANA, VECI! +25 PLATICA', '#38BDF8', '¡FLASH!');
  }

  /** 1.3 Floating 3D pop-up damage / Platica / reaction text */
  private spawnFloatingText(x: number, y: number, z: number, text: string, colorHex = '#FACC15'): void {
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 72;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.font = '900 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#09090b';
    ctx.strokeText(text, 128, 36);
    ctx.fillStyle = colorHex;
    ctx.fillText(text, 128, 36);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(2.3, 0.65, 1);
    this.scene.add(sprite);
    this.floatingTexts.push({ sprite, vy: 1.65, life: 0.95, maxLife: 0.95 });
    if (this.floatingTexts.length > 14) {
      const old = this.floatingTexts.shift();
      if (old) {
        this.scene.remove(old.sprite);
        old.sprite.material.map?.dispose();
        old.sprite.material.dispose();
      }
    }
  }

  /** 2.2 Trigger nearby neighbors to cheer and react to player's cool moves */
  private triggerCrowdCheer(): void {
    this.crowdCheerTimer = 2.6;
    let nearest: RoleNpcActor | null = null;
    let bestD = 14;
    for (const npc of this.roleNpcs) {
      const d = Math.hypot(npc.x - this.px, npc.z - this.pz);
      if (d < bestD) {
        bestD = d;
        nearest = npc;
      }
    }
    if (nearest) {
      const cheers = ['¡BIEN AHÍ, VECI!', '¡ELE!', '¡QUÉ JUGADA!'];
      this.spawnFloatingText(
        nearest.x,
        2.35,
        nearest.z,
        cheers[Math.floor(Math.random() * cheers.length)],
        '#4ADE80',
      );
    }
  }

  /** Deals HP damage to an enemy, updates its 3D health bar, checks Riot Shield, and removes it on 0 HP */
  private damageEnemy(
    enemy: EnemyActor,
    amount: number,
    dirX: number,
    dirZ: number,
    stunSec = 1.5,
    bypassShield = false,
  ): boolean {
    // 1.1 Shield Guard blocks frontal VOZ attacks! Must flank with PIQUE or Ground Slam from above!
    if (enemy.hasShield && !bypassShield && enemy.state !== 'stunned') {
      const toPlayerX = this.px - enemy.x;
      const toPlayerZ = this.pz - enemy.z;
      const plen = Math.max(0.01, Math.hypot(toPlayerX, toPlayerZ));
      const dot = (Math.sin(enemy.facing) * toPlayerX + Math.cos(enemy.facing) * toPlayerZ) / plen;
      if (dot > 0.32) {
        this.spawnParticleBurst(enemy.x, 1.35, enemy.z, 12, [0x38bdf8, 0xe2e8f0], 4.8);
        this.spawnFloatingText(enemy.x, 2.55, enemy.z, '¡BLOQUEADO!', '#38BDF8');
        this.audio.playLand();
        this.showCallout('¡ESCUDO! RODÉALO O PISOTÓN', '#38BDF8');
        return false;
      }
    }

    const len = Math.max(0.01, Math.hypot(dirX, dirZ));
    enemy.vx = (dirX / len) * 13.5;
    enemy.vz = (dirZ / len) * 13.5;
    enemy.state = 'stunned';
    enemy.stateTimer = Math.max(enemy.stateTimer, stunSec);
    enemy.hasToken = false;
    (enemy.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
    triggerCharacterHitFlash(enemy.rig, 0.12);

    enemy.hp = Math.max(0, enemy.hp - amount);
    const ratio = enemy.hp / Math.max(1, enemy.maxHp);
    enemy.hpBarFill.scale.x = Math.max(0.001, ratio);
    enemy.hpBarFill.position.x = -(1 - ratio) * 0.44;
    enemy.hpBarMat.color.setHex(ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444);

    if (enemy.hp <= 0) {
      this.eraActorsGroup.remove(enemy.rig.root);
      this.eraActorsGroup.remove(enemy.telegraphRing);
      if (enemy.visionCone) this.eraActorsGroup.remove(enemy.visionCone);
      const idx = this.enemies.indexOf(enemy);
      if (idx >= 0) this.enemies.splice(idx, 1);
      this.spawnParticleBurst(enemy.x, 1.35, enemy.z, 22, [0xfacc15, 0xef4444, 0xffffff], 6.4);
      this.spawnFloatingText(enemy.x, 2.5, enemy.z, '¡K.O.! +$10', '#FACC15');
      this.stats.score += 25;
      this.walletPlatica += 10;
      this.callbacks.onWalletChange(10);
      this.triggerCrowdCheer();
      this.showCallout('¡ENEMIGO FUERA! +10 PLATICA', '#FACC15', '¡K.O.!');
      return true;
    }
    this.spawnFloatingText(
      enemy.x,
      2.5,
      enemy.z,
      amount >= 2 ? `-${amount} ¡CRÍTICO!` : `-${amount}`,
      amount >= 2 ? '#FACC15' : '#FB7185',
    );
    this.spawnParticleBurst(enemy.x, 1.4, enemy.z, 12, [0xf4c430, 0xd62828, 0x1d4ed8], 5.2);
    return false;
  }

  public setArcadeCustomization(kartColor: string, kartNumber: number, teamName: string): void {
    const parsed = Number.parseInt(kartColor.replace('#', ''), 16);
    this.kartColorHex = Number.isFinite(parsed) ? parsed : 0xdc2626;
    this.kartDorsalNumber = clamp(Math.round(kartNumber), 1, 99);
    this.ecuavoleyTeamName = teamName.trim().slice(0, 18) || 'Los del Barrio';
  }

  public startArcadeMode(mode: 'ecuavoley' | 'coches'): void {
    this.isEndless = false;
    this.isFreeRoam = false;
    this.isDailyRun = false;
    this.arcadeEraOverride = mode === 'ecuavoley' ? ARCADE_ECUAVOLEY_ERA : ARCADE_COCHES_ERA;
    this.stats = createInitialRunStats(this.difficulty, this.unlockedUpgrades);
    this.outcome = 'none';
    this.phase = 'playing';
    this.clearInputs();
    this.setDialogue(null);
    this.loadEraScene(0);
    this.callbacks.onPhaseChange('playing', 'none', { ...this.stats }, this.eraIndex);
    this.showCallout(
      mode === 'ecuavoley' ? '¡ECUAVÓLEY A 3 PUNTOS!' : '¡COCHES DE MADERA · 2 VUELTAS!',
      '#FACC15',
    );
    this.emitHud(true);
  }

  public restartCurrentMode(): void {
    if (this.arcadeEraOverride) {
      this.startArcadeMode(
        this.arcadeEraOverride.missionMode === 'ecuavoley_arcade' ? 'ecuavoley' : 'coches',
      );
      return;
    }
    if (this.isFreeRoam) {
      this.startFreeRoam();
      return;
    }
    if (this.isEndless) {
      this.startEndlessMode();
      return;
    }
    if (this.isDailyRun && this.dailyModifier !== 'none') {
      this.startDailyChallenge(this.eraIndex, this.dailyModifier);
      return;
    }
    this.startNewGame(this.eraIndex, false);
  }

  public triggerEcuavoleyAssist(): void {
    if (this.phase !== 'playing' || this.getActiveEra().missionMode !== 'ecuavoley_arcade') return;
    if (!this.vBall || this.ecuavoleyTouchCd > 0) return;
    const dist = Math.hypot(this.px - this.vbx, this.pz - this.vbz);
    if (dist > 3.8 || this.vby > 4.6) return;
    this.ecuavoleyTouchCd = 0.28;
    this.ecuavoleyTouches += 1;
    this.ecuavoleyLastTeam = 'player';
    if (this.ecuavoleyTouches > 3) {
      this.scoreEcuavoleyRally('cpu', '¡4 TOQUES! FALTA');
      return;
    }
    // Pase alto al compañero más cercano para que remate o coloque!
    const mate = this.ecuavoleyTeamRigs[0];
    const tx = mate ? mate.x : -3.5;
    const tz = mate ? mate.z : 9.2;
    const ft = 1.05;
    this.vvx = (tx - this.vbx) / ft;
    this.vvz = (tz - this.vbz) / ft;
    this.vvy = 6.8;
    this.audio.playPickup();
    void hapticTap('light');
    this.spawnParticleBurst(this.vbx, this.vby, this.vbz, 8, [0x38bdf8, 0xfef08a], 3.2);
    this.showCallout(`¡ALZADA! (${this.ecuavoleyTouches}/3)`, '#38BDF8');
    this.emitHud(true);
  }

  public triggerEcuavoleyAttack(isSpike: boolean): void {
    if (this.phase !== 'playing' || this.getActiveEra().missionMode !== 'ecuavoley_arcade') return;
    if (isSpike && this.grounded) {
      this.pvy = 7.4;
      this.grounded = false;
    }
    this.hitEcuavoleyBall(isSpike);
  }

  public triggerKartAction(kind: 'turbo' | 'brake' | 'shove'): void {
    if (this.phase !== 'playing' || this.getActiveEra().missionMode !== 'coches_madera') return;
      if (kind === 'turbo') {
      if (this.raceSprintCd <= 0) {
        this.speedBoostTimer = Math.max(this.speedBoostTimer, 1.5);
        this.raceSprintCd = 2.6;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
        this.audio.playDash();
        void hapticTap('medium');
        this.spawnParticleBurst(this.px, 0.4, this.pz, 14, [0xfacc15, 0xf97316, 0x38bdf8], 5.2);
        this.showCallout('¡TURBO DE BAJADA!', '#FACC15');
      }
    } else if (kind === 'brake') {
      this.pvx *= 0.45;
      this.pvz *= 0.45;
      void hapticTap('light');
      this.spawnParticleBurst(this.px, 0.2, this.pz, 12, [0xe2e8f0, 0x94a3b8, 0xfacc15], 3.4);
      this.showCallout('¡DERRAPE!', '#38BDF8');
    } else if (kind === 'shove') {
      this.audio.playDenuncia(1);
      void hapticTap('heavy');
      for (const kr of this.kartRivals) {
        const dx = kr.x - this.px;
        const dz = kr.z - this.pz;
        const d = Math.hypot(dx, dz);
        if (d < 3.4 && d > 0.01) {
          kr.vx += (dx / d) * 11.5;
          kr.vz += (dz / d) * 11.5;
          kr.stunTimer = Math.max(kr.stunTimer, 0.55);
          this.slowMoTimer = 0.12;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
          this.spawnParticleBurst(kr.x, 0.6, kr.z, 16, [0xf97316, 0xfacc15], 5.0);
          this.showCallout('¡EMPUJÓN QUITEÑO!', '#F97316');
        }
      }
    }
  }

  private clearEraActors(): void {
    this.vBall = null;
    this.vLandingRing = null;
    this.ecuavoleyCpuRigs = [];
    this.ecuavoleyTeamRigs = [];
    this.ecuavoleyPlayerPts = 0;
    this.ecuavoleyCpuPts = 0;
    this.ecuavoleyServing = 'player';
    this.ecuavoleyTouches = 0;
    this.ecuavoleyLastSide = 'player';
    this.ecuavoleyLastTeam = 'player';
    this.ecuavoleyServeTimer = 0;
    this.ecuavoleyTouchCd = 0;
    this.kartRivals = [];
    this.foodStallCooldown = 0;
    this.espumillaCooldown = 0;
    this.espumillaBoostTimer = 0;
    this.groundSlamActive = false;
    this.petSkillTimer = 7.0;
    this.tortugaShieldReady = this.selectedPetId === 'tortuga';
    this.hydrantSprayTimer = 0;
    this.hydrantCooldown = 0;
    this.fireworksDistractTimer = 0;
    this.fireworksCooldown = 0;
    this.photographerRig = null;
    this.photographerCooldown = 0;
    this.musicianRigs = [];
    this.musiciansCooldown = 0;
    this.hasOutdoorProps = false;
    this.easterEggFound = false;
    this.easterEggMesh = null;
    this.petPetCooldown = 0;
    this.petHappyTimer = 0;
    this.fireworksShowTimer = 0;
    this.crowdCheerTimer = 0;
    this.droneActor = null;
    for (const ft of this.floatingTexts) {
      this.scene.remove(ft.sprite);
      ft.sprite.material.map?.dispose();
      ft.sprite.material.dispose();
    }
    this.floatingTexts = [];
    this.postcardPose = null;
    this.quickEmote = null;
    this.quickEmoteTimer = 0;
    this.pigeons = [];
    if (this.handFlagMesh) {
      this.handFlagMesh.parent?.remove(this.handFlagMesh);
      this.handFlagMesh = null;
    }
    this.clearInputs();
    this.timingGame = null;
    this.stealthAlertRatio = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxComboInEra = 0;
    this.slowMoTimer = 0;
    this.cutscene = null;
    this.soccerBall = null;
    this.goalScored2001 = false;
    this.nearBall = false;
    this.playerHasBall = false;
    this.ballStealCooldown = 0;
    this.celebrationFans = [];
    this.playerBike = null;
    setRigCaneVisible(this.playerRig, true);
    this.raceWaypoints = [];
    this.raceGateIndex = 0;
    this.raceFinished = false;
    this.racePlace = 1;
    this.raceSlowTimer = 0;
    this.raceSprintCd = 0;
    this.raceOffTrack = false;
    this.freeRoamVehicle = 'foot';
    this.airJumpsLeft = 1;
    this.gliding = false;
    if (this.glidePonchoRig) this.glidePonchoRig.root.visible = false;
    this.raceElapsedSec = 0;
    this.ghostSampleAccum = 0;
    this.ghostRecord = [];
    this.ghostPlayback = [];
    this.ghostBestTime = null;
    this.ghostMesh = null;
    this.raceHazards = [];
    this.raceRivals = [];
    this.bossWaveRing = null;
    this.bossWaveActive = false;
    this.bossWaveCooldown = 4.2;
    this.audio.setRainAmbient(false);
    this.relicMesh = null;
    this.relicCollected = false;
    releaseGpuBuffers(this.eraActorsGroup);
    while (this.eraActorsGroup.children.length > 0) {
      this.eraActorsGroup.remove(this.eraActorsGroup.children[0]);
    }
    this.skidMarks = null;
    this.skidIndex = 0;
    this.objectives = [];
    this.relayWaypoints = [];
    this.placedWalk = null;
    this.enemies = [];
    this.allies = [];
    this.roleNpcs = [];
    this.bonusPickups = [];
    this.boostPads = [];
    this.extractionPortal = null;
    this.relayRing = null;
    this.relayIndex = 0;
    this.speedBoostTimer = 0;
    this.missionTimerSec = null;
    this.waveCurrent = 1;
    this.waveDefeated = 0;
    this.waveNeeded = 3;
    this.isRaining = false;
    this.rainTimer = 0;
    this.eventCooldown = 16;
    this.activeEventBanner = null;
    this.leaderRig = null;
    this.leaderMarker = null;
    this.informantRig = null;
    this.defenseZoneRing = null;
    this.defenseZoneFill = null;
    this.defenseZoneProgress = 0;
    this.channelProgress = 0;
    this.channelTarget = null;
    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  private loadEraScene(index: number): void {
    this.closeFreeWorld();
    this.eraIndex = clamp(index, 0, ERAS.length - 1);
    const era = this.getActiveEra();
    this.clearEraActors();

    this.scene.background = new THREE.Color(era.skyHex);
    (this.scene.fog as THREE.FogExp2).color.setHex(era.fogHex);
    // Unify PBR tone mapping, IBL reflections, and soft shadows across all Story, Arcade & Daily modes
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.environment = this.baseEnvTarget?.texture ?? null;
    this.scene.environmentIntensity = 0.72;
    // Giant walkable landmarks (Cerro Santa Ana ×3) need thinner haze so the summit stays readable.
    const fogDensity = era.venue === 'las_penas_guayaquil' ? 0.0038 : 0.0075;
    (this.scene.fog as THREE.FogExp2).density = era.isBlackoutEra ? 0.011 : fogDensity;
    this.keyLight.color.setHex(era.sunHex);
    this.keyLight.intensity = era.sunIntensity * SUN_SCALE;
    this.hemiLight.color.setHex(era.hemiSkyHex);
    this.hemiLight.groundColor.setHex(era.hemiGroundHex);
    this.blackoutCycle = 0;
    this.blackoutDark = false;

    this.world.updateEraVisuals(era, this.renderer.capabilities.getMaxAnisotropy());

    // 1.1 Colonial church bell on historic Sierra plazas + 3.1 Plaza pigeons & Espumilla cart
    const isOutdoorPlaza =
      era.venue !== 'estadio_atahualpa_2001' &&
      era.venue !== 'atlanta_1996' &&
      era.venue !== 'giro_carapaz_2019' &&
      era.venue !== 'bajada_coches_quito' &&
      era.venue !== 'cancha_ecuavoley' &&
      era.venue !== 'taller_guayasamin_1950';
    if (isOutdoorPlaza) {
      this.hasOutdoorProps = true;
      const narrow = era.venue === 'las_penas_guayaquil';
      this.foodPos = getSafeOutdoorAnchor(era.venue, 15.6, 16.4, 1.6);
      this.espumillaPos = getSafeOutdoorAnchor(era.venue, narrow ? -4.2 : -14.6, narrow ? 9.4 : 15.6, 1.6);
      this.hydrantPos = getSafeOutdoorAnchor(era.venue, -11.2, 6.4, 1.3);
      this.fireworksPos = getSafeOutdoorAnchor(era.venue, 10.5, -1.2, 1.3);
      this.musiciansPos = getSafeOutdoorAnchor(era.venue, 12.2, 8, 1.8);
      const photoPos = getSafeOutdoorAnchor(era.venue, -12.5, 10.5, 1.4);

      if (
        this.phase === 'playing' &&
        (era.venue === 'carondelet' ||
          era.venue === 'basilica_quito' ||
          era.venue === 'panecillo_quito' ||
          era.venue === 'catedral_cuenca')
      ) {
        this.audio.playChurchBell();
      }
      const cart = createEspumillaCartMesh();
      cart.position.set(this.espumillaPos.x, 0, this.espumillaPos.z);
      cart.rotation.y = 0.55;
      this.eraActorsGroup.add(cart);

      // 2.3 Interactive Street Hydrant & Camaretas Fireworks Crate
      const hydrant = createFireHydrantMesh();
      hydrant.position.set(this.hydrantPos.x, 0, this.hydrantPos.z);
      this.eraActorsGroup.add(hydrant);

      const fwCrate = createFireworksCrateMesh();
      fwCrate.position.set(this.fireworksPos.x, 0, this.fireworksPos.z);
      this.eraActorsGroup.add(fwCrate);

      // E1 — Visual Plaza Karma (Honest -> Tricolor flowerbeds; Corrupt -> Potholes & warning cones!)
      const karma = this.stats.honestChoices - this.stats.corruptChoices;
      if (karma > 0) {
        for (const [kx, kz] of [[-5.6, 2.2], [5.6, 2.2], [0, 14.5]]) {
          const kp = getSafeOutdoorAnchor(era.venue, kx, kz, 1.4);
          const fl = createKarmaFlowerbedMesh();
          fl.position.set(kp.x, 0, kp.z);
          this.eraActorsGroup.add(fl);
        }
      } else if (karma < 0) {
        for (const [kx, kz] of [[-4.8, 7.2], [4.8, 9.4], [-2.5, 13.6]]) {
          const kp = getSafeOutdoorAnchor(era.venue, kx, kz, 1.4);
          const ph = createKarmaPotholeMesh();
          ph.position.set(kp.x, 0, kp.z);
          this.eraActorsGroup.add(ph);
        }
      }

      // E2 — Hidden Interactive Ecuadorian Easter Egg Prop
      this.easterEggPos = getSafeOutdoorAnchor(era.venue, narrow ? -4.5 : -9.2, narrow ? -3.6 : -1.8, 1.3);
      const eggMesh = createEasterEggPropMesh(Math.max(0, era.index));
      eggMesh.position.set(this.easterEggPos.x, 0, this.easterEggPos.z);
      this.eraActorsGroup.add(eggMesh);
      this.easterEggMesh = eggMesh;

      // 1.2 Street Photographer NPC (snaps photos when you emote or hit combo >= 3)
      const photoRig = buildAnimatedCharacter(
        {
          skinColor: 0xd9a17b,
          coatColor: 0x334155,
          shirtColor: 0xf8fafc,
          pantsColor: 0x1e293b,
          accentColor: 0x38bdf8,
          hatStyle: 'cap',
          hatColor: 0x0f172a,
          outfitStyle: 'jacket',
        },
        'ally',
        this.shadowTex,
        0.96,
      );
      const camProp = createCameraPropMesh();
      camProp.position.set(0, 1.18, 0.34);
      photoRig.bodyPivot.add(camProp);
      photoRig.root.position.set(photoPos.x, 0, photoPos.z);
      photoRig.root.rotation.y = 0.8;
      this.eraActorsGroup.add(photoRig.root);
      this.photographerRig = photoRig;

      // 1.4 Street Musicians Duo (interactive First-Person performance!)
      for (let m = 0; m < 2; m++) {
        const mRig = buildAnimatedCharacter(
          {
            skinColor: m === 0 ? 0xd1946a : 0xdea982,
            coatColor: m === 0 ? 0x1e3a8a : 0x991b1b,
            shirtColor: 0xfefce8,
            pantsColor: 0x1c1917,
            accentColor: 0xfacc15,
            hatStyle: m === 0 ? 'andino' : 'panama',
            hatColor: m === 0 ? 0x292524 : 0xf5ebd6,
            outfitStyle: m === 0 ? 'poncho' : 'jacket',
            hasScarf: true,
            scarfColor: 0xfacc15,
          },
          'ally',
          this.shadowTex,
          0.98,
        );
        const guitar = createStreetGuitarMesh();
        guitar.position.set(0.06, 1.05, 0.3);
        guitar.rotation.z = -1.15;
        mRig.bodyPivot.add(guitar);
        mRig.root.position.set(this.musiciansPos.x - 0.7 + m * 1.4, 0, this.musiciansPos.z);
        mRig.root.rotation.y = 0;
        this.eraActorsGroup.add(mRig.root);
        this.musicianRigs.push(mRig);
      }

      for (let i = 0; i < 7; i++) {
        const rig = createPigeonMesh();
        const safeP = getSafeOutdoorAnchor(
          era.venue,
          -5.5 + Math.cos(i * 1.1) * 2.2,
          12.0 + Math.sin(i * 1.3) * 1.8,
          0.9,
        );
        rig.root.position.set(safeP.x, 0, safeP.z);
        rig.root.rotation.y = Math.random() * Math.PI * 2;
        this.eraActorsGroup.add(rig.root);
        this.pigeons.push({
          rig,
          x: safeP.x,
          y: 0,
          z: safeP.z,
          vx: 0,
          vy: 0,
          vz: 0,
          flying: false,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    // Leader NPC
    const leaderRig = buildAnimatedCharacter(era.leaderLook, 'leader', this.shadowTex, 1.12);
    leaderRig.root.position.set(LEADER_POS.x, 0, LEADER_POS.z);
    leaderRig.root.rotation.y = 0;
    this.eraActorsGroup.add(leaderRig.root);
    this.leaderRig = leaderRig;

    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf4c430,
        emissive: 0xf4c430,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      }),
    );
    marker.position.set(LEADER_POS.x, 2.95, LEADER_POS.z);
    this.eraActorsGroup.add(marker);
    this.leaderMarker = marker;

    // Friendly Informant NPC
    const informantRig = buildAnimatedCharacter(era.informantLook, 'informant', this.shadowTex, 1.0);
    informantRig.root.position.set(INFORMANT_POS.x, 0, INFORMANT_POS.z);
    informantRig.root.rotation.y = 0.7;
    this.eraActorsGroup.add(informantRig.root);
    this.informantRig = informantRig;

    // Spawn Era Objectives (varies visually & mechanically by missionMode!)
    if (era.missionMode === 'defender_zona' && era.defenseZone) {
      const dz = era.defenseZone;
      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(dz.radius - 0.3, dz.radius, 40),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        }),
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.set(dz.x, 0.06, dz.z);
      this.eraActorsGroup.add(outerRing);
      this.defenseZoneRing = outerRing;

      const innerFill = new THREE.Mesh(
        new THREE.CircleGeometry(dz.radius - 0.35, 36),
        new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        }),
      );
      innerFill.rotation.x = -Math.PI / 2;
      innerFill.position.set(dz.x, 0.05, dz.z);
      innerFill.scale.setScalar(0.05);
      this.eraActorsGroup.add(innerFill);
      this.defenseZoneFill = innerFill;

      // Single tracking objective tied to the Defense Zone
      era.objectives.forEach((spec, idx) => {
        const actor = this.buildObjectiveActor(spec, era, idx);
        actor.group.visible = false;
        this.objectives.push(actor);
      });
    } else {
      era.objectives.forEach((spec, idx) => {
        this.objectives.push(this.buildObjectiveActor(spec, era, idx));
      });
    }

    // Hide standard 3-point objective meshes in the 3 special dynamic modes (they track completion)
    if (
      era.missionMode === 'escape_ciudad' ||
      era.missionMode === 'oleada_resistencia' ||
      era.missionMode === 'relevo_mensajero' ||
      era.missionMode === 'partido_gol_2001' ||
      era.missionMode === 'marcha_olimpica' ||
      era.missionMode === 'ciclismo_cumbre'
    ) {
      this.objectives.forEach((o) => {
        o.group.visible = false;
      });
    }

    if (
      era.missionMode === 'marcha_olimpica' ||
      era.missionMode === 'ciclismo_cumbre' ||
      era.missionMode === 'coches_madera'
    ) {
      const isBike = era.missionMode === 'ciclismo_cumbre';
      const isKart = era.missionMode === 'coches_madera';
      if (this.leaderRig) this.leaderRig.root.visible = false;
      if (this.leaderMarker) this.leaderMarker.visible = false;
      if (this.informantRig) this.informantRig.root.visible = false;

      // Build 8-gate counterclockwise oval circuit centered at (0, 7.0), rx=16.5, rz=10.5
      // Angle Math.PI/2 = (0, 17.5) bottom straight; decreasing angle goes right (+X) -> top -> left -> start
      this.raceTotalLaps = isBike ? 3 : 2;
      const gatesPerLap = 8;
      this.raceTotalGates = this.raceTotalLaps * gatesPerLap;
      this.raceGateIndex = 0;
      this.raceFinished = false;
      this.racePlace = 1;
      this.raceSlowTimer = 0;
      this.raceSprintCd = 0;
      this.raceOffTrack = false;
    this.freeRoamVehicle = 'foot';
    this.airJumpsLeft = 1;
    this.gliding = false;
    if (this.glidePonchoRig) this.glidePonchoRig.root.visible = false;
    this.raceElapsedSec = 0;
    this.ghostSampleAccum = 0;
    this.ghostRecord = [];
    this.ghostPlayback = [];
    this.ghostBestTime = null;
    this.ghostMesh = null;
      this.missionTimerSec = isBike ? 38 : 30;

      const accentHex = isKart ? 0xfacc15 : isBike ? 0xec4899 : 0xfacc15;
      if (isKart) {
        // CIRCUITO URBANO EN S Y L POR CALLES DE QUITO (NO CIRCULAR, SIN CONOS/CHARCOS)
        this.raceTotalLaps = 2;
        this.missionTimerSec = 55;
        const streetPts: Array<[number, number]> = [
          [6.0, 16.5],
          [16.4, 15.8],
          [16.4, 7.3],
          [0.2, 7.3],
          [0.2, -4.8],
          [-16.2, -4.8],
          [-16.4, 6.5],
          [-8.0, 16.5],
        ];
        this.raceTotalGates = this.raceTotalLaps * streetPts.length;
        for (let i = 0; i < streetPts.length; i++) {
          const [gx, gz] = streetPts[i];
          const [nx, nz] = streetPts[(i + 1) % streetPts.length];
          const gateMesh = new THREE.Mesh(
            new THREE.TorusGeometry(2.35, 0.18, 8, 22, Math.PI),
            new THREE.MeshBasicMaterial({
              color: i === streetPts.length - 1 ? 0x22c55e : accentHex,
              transparent: true,
              opacity: i === 0 ? 0.95 : 0.2,
              depthWrite: false,
            }),
          );
          gateMesh.position.set(gx, 0.1, gz);
          gateMesh.rotation.y = Math.atan2(nx - gx, nz - gz) + Math.PI / 2;
          this.eraActorsGroup.add(gateMesh);
          this.raceWaypoints.push({ x: gx, z: gz, angle: i, mesh: gateMesh });
        }

        // 3 coches de madera rivales con física real, colisiones y errores humanos
        const kartSpecs = [
          { coat: 0x2563eb, accent: 0x60a5fa, kart: 0x2563eb, sx: -10.5, sz: 15.0, spd: 9.8, amp: 1.55 },
          { coat: 0x16a34a, accent: 0x86efac, kart: 0x16a34a, sx: -12.6, sz: 17.8, spd: 9.2, amp: 1.95 },
          { coat: 0xd97706, accent: 0xfde047, kart: 0xea580c, sx: -12.6, sz: 15.0, spd: 8.8, amp: 2.25 },
        ];
        for (let r = 0; r < kartSpecs.length; r++) {
          const ks = kartSpecs[r];
          const rig = buildAnimatedCharacter(
            { skinColor: r === 1 ? 0x8d5524 : 0xe0ac69, coatColor: ks.coat, pantsColor: 0x111827, accentColor: ks.accent, hatStyle: 'cap', hatColor: ks.coat, outfitStyle: 'guayabera' },
            'ally',
            this.shadowTex,
            1.0,
          );
          const { root: kart } = buildEcuadorVehicleMesh('kart', false, true);
          applyVehicleTuning(kart, { paintHex: ks.kart });
          rig.root.position.set(ks.sx, 0.35, ks.sz);
          kart.position.set(ks.sx, 0, ks.sz);
          rig.root.rotation.y = Math.PI / 2;
          kart.rotation.y = Math.PI / 2;
          this.eraActorsGroup.add(rig.root, kart);
          this.kartRivals.push({
            rig,
            kart,
            x: ks.sx,
            z: ks.sz,
            vx: 0,
            vz: 0,
            facing: Math.PI / 2,
            wpIndex: 0,
            totalGates: 0,
            baseSpeed: ks.spd,
            stunTimer: 0,
            errPhase: r * 2.1,
            errAmp: ks.amp,
          });
        }
        const { root: playerKart } = buildEcuadorVehicleMesh('kart', false, true);
        applyVehicleTuning(playerKart, { ...this.vehicleTuning, paintHex: this.kartColorHex });
        this.eraActorsGroup.add(playerKart);
        this.playerBike = playerKart;
        setRigCaneVisible(this.playerRig, false);
      } else {
      for (let i = 0; i < gatesPerLap; i++) {
        // Gate 0 is first gate ahead of start line so player crosses 1, 2, ... and finishes at start line
        const angle = Math.PI / 2 - ((i + 1) / gatesPerLap) * Math.PI * 2;
        const gx = Math.cos(angle) * 16.5;
        const gz = 7.0 + Math.sin(angle) * 10.5;
        const tx = Math.sin(angle) * 16.5;
        const tz = -Math.cos(angle) * 10.5;
        const gateMesh = new THREE.Mesh(
          new THREE.TorusGeometry(2.35, 0.18, 8, 22, Math.PI),
          new THREE.MeshBasicMaterial({
            color: i === gatesPerLap - 1 ? 0x22c55e : accentHex,
            transparent: true,
            opacity: i === 0 ? 0.95 : 0.2,
            depthWrite: false,
          }),
        );
        gateMesh.position.set(gx, 0.1, gz);
        gateMesh.rotation.y = Math.atan2(tx, tz) + Math.PI / 2;
        this.eraActorsGroup.add(gateMesh);
        this.raceWaypoints.push({ x: gx, z: gz, angle, mesh: gateMesh });
      }

      // 4 glowing turbo/hydration pads spaced on the oval corners
      for (let i = 0; i < 4; i++) {
        const angle = Math.PI / 2 - ((i * 2 + 0.5) / gatesPerLap) * Math.PI * 2;
        const bx = Math.cos(angle) * 16.5;
        const bz = 7.0 + Math.sin(angle) * 10.5;
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(1.4, 1.55, 0.1, 14),
          new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
          }),
        );
        pad.position.set(bx, 0.07, bz);
        this.eraActorsGroup.add(pad);
        this.boostPads.push({ mesh: pad, x: bx, z: bz, cd: 0 });
      }

      // 6 visible track hazards (orange cones in marcha, slick puddles in ciclismo) forcing steering
      for (let i = 0; i < 6; i++) {
        const angle = Math.PI / 2 - ((i * 1.33 + 0.9) / gatesPerLap) * Math.PI * 2;
        const laneOff = i % 2 === 0 ? -1.4 : 1.5;
        const hx = Math.cos(angle) * (16.5 + laneOff);
        const hz = 7.0 + Math.sin(angle) * (10.5 + laneOff);
        let hMesh: THREE.Object3D;
        if (isBike) {
          hMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(1.15, 1.25, 0.06, 14),
            new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.78, depthWrite: false }),
          );
          hMesh.position.set(hx, 0.06, hz);
        } else {
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(0.42, 0.95, 10),
            new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, emissive: 0xea580c, emissiveIntensity: 0.25 }),
          );
          cone.position.set(hx, 0.48, hz);
          cone.castShadow = true;
          hMesh = cone;
        }
        this.eraActorsGroup.add(hMesh);
        this.raceHazards.push({ mesh: hMesh, x: hx, z: hz, cd: 0 });
      }

      // Spawn 3 competitive AI racing rivals (paced against real 8.4–12.1 m/s player speed)
      const rivalSpecs = [
        { coat: 0x2563eb, accent: 0x60a5fa, bike: 0x3b82f6, lane: -1.45, spd: isBike ? 1.04 : 0.94 },
        { coat: 0xdc2626, accent: 0xfca5a5, bike: 0xef4444, lane: 1.45, spd: isBike ? 0.96 : 0.87 },
        { coat: 0x16a34a, accent: 0x86efac, bike: 0x22c55e, lane: 0.0, spd: isBike ? 0.88 : 0.80 },
      ];
      for (let r = 0; r < rivalSpecs.length; r++) {
        const rs = rivalSpecs[r];
        const rig = buildAnimatedCharacter(
          {
            skinColor: r === 1 ? 0x8d5524 : 0xe0ac69,
            coatColor: rs.coat,
            pantsColor: 0x111827,
            accentColor: rs.accent,
            hatStyle: 'cap',
            hatColor: rs.coat,
            outfitStyle: 'guayabera',
          },
          'ally',
          this.shadowTex,
          1.0,
        );
        const startProg = 0.08 + r * 0.06;
        const a0 = Math.PI / 2 - (startProg / gatesPerLap) * Math.PI * 2;
        const rx = Math.cos(a0) * (16.5 + rs.lane);
        const rz = 7.0 + Math.sin(a0) * (10.5 + rs.lane);
        rig.root.position.set(rx, isBike ? 0.35 : 0, rz);
        rig.root.rotation.y = Math.PI / 2;
        this.eraActorsGroup.add(rig.root);

        let rBike: THREE.Group | null = null;
        if (isBike) {
          const { root } = buildEcuadorVehicleMesh('bike', false, true);
          root.rotation.order = 'YXZ';
          applyVehicleTuning(root, { paintHex: rs.bike });
          rBike = root;
          rBike.position.set(rx, 0, rz);
          rBike.rotation.y = Math.PI / 2;
          this.eraActorsGroup.add(rBike);
        }
        this.raceRivals.push({ rig, bike: rBike, progress: startProg, speed: rs.spd, laneOffset: rs.lane, walkPhase: r * 1.4 });
      }

      if (isBike) {
        const { root: bike } = buildEcuadorVehicleMesh('bike', false, true);
        bike.rotation.order = 'YXZ';
        applyVehicleTuning(bike, { ...this.vehicleTuning, paintHex: 0xec4899 });
        this.eraActorsGroup.add(bike);
        this.playerBike = bike;
        setRigCaneVisible(this.playerRig, false);
      }
      }

      // A6 — Load Personal-Best Ghost Racer for this race!
      try {
        const raw = window.localStorage.getItem(`cronicas_ghost_v1_${era.id}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { time?: number; pts?: Array<[number, number, number]> };
          if (typeof parsed.time === 'number' && Array.isArray(parsed.pts) && parsed.pts.length > 2) {
            this.ghostBestTime = parsed.time;
            this.ghostPlayback = parsed.pts;
            const gm = createGhostRacerMesh(isKart);
            gm.position.set(parsed.pts[0][0], 0, parsed.pts[0][1]);
            this.eraActorsGroup.add(gm);
            this.ghostMesh = gm;
          }
        }
      } catch {
        // Ignore storage restrictions
      }
    }

    // B1.1 — ECUAVÓLEY 3D OFICIAL 3 vs 3 (Colocador, Servidor y Volador por equipo!)
    if (era.missionMode === 'ecuavoley_arcade') {
      setRigCaneVisible(this.playerRig, false);
      if (this.leaderRig) this.leaderRig.root.visible = false;
      if (this.leaderMarker) this.leaderMarker.visible = false;
      if (this.informantRig) this.informantRig.root.visible = false;

      const ballTex = createSoccerBallTexture();
      const vBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 16, 12),
        new THREE.MeshStandardMaterial({ map: ballTex, color: 0xfef08a, roughness: 0.35 }),
      );
      vBall.castShadow = true;
      this.eraActorsGroup.add(vBall);
      this.vBall = vBall;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 1.05, 22),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.1, 10.5);
      this.eraActorsGroup.add(ring);
      this.vLandingRing = ring;

      // 3 rivales IA en cancha norte (Colocador, Servidor, Volador)
      const cpuSpecs: Array<[string, number, number, number]> = [
        ['Colocador', 0.0, 1.4, 0xdc2626],
        ['Servidor', -4.4, -1.6, 0x991b1b],
        ['Volador', 4.4, -4.0, 0xb91c1c],
      ];
      for (const [role, cx, cz, col] of cpuSpecs) {
        const rig = buildAnimatedCharacter(
          { skinColor: 0xd9a17b, coatColor: col, pantsColor: 0x111827, accentColor: 0xfacc15, hatStyle: 'cap', hatColor: col, outfitStyle: 'guayabera' },
          'enemy',
          this.shadowTex,
          1.0,
        );
        rig.root.position.set(cx, 0, cz);
        this.eraActorsGroup.add(rig.root);
        this.ecuavoleyCpuRigs.push({ rig, role, x: cx, z: cz, homeX: cx, homeZ: cz });
      }

      // 2 compañeros IA activos en cancha sur (Servidor + Volador, contigo son 3!)
      const mateSpecs: Array<[string, number, number, number]> = [
        ['Servidor', -4.2, 9.6, 0xfacc15],
        ['Volador', 4.4, 12.8, 0x1d4ed8],
      ];
      for (const [role, mx, mz, col] of mateSpecs) {
        const rig = buildAnimatedCharacter(
          { skinColor: 0xdca580, coatColor: col, pantsColor: 0x1e293b, accentColor: 0xdc2626, hatStyle: 'none', hatColor: col, outfitStyle: 'guayabera' },
          'ally',
          this.shadowTex,
          1.0,
        );
        rig.root.position.set(mx, 0, mz);
        this.eraActorsGroup.add(rig.root);
        this.ecuavoleyTeamRigs.push({ rig, role, x: mx, z: mz, homeX: mx, homeZ: mz });
      }

      this.resetEcuavoleyPoint(true);
    }

    historicalAudio.setScene(this.phase === 'playing' ? getEraTrackId(era) : TITLE_TRACK_ID);

    if (era.missionMode === 'partido_gol_2001') {
      setRigCaneVisible(this.playerRig, false);
      // Hide leader/informant NPCs completely — pure soccer pitch!
      if (this.leaderRig) this.leaderRig.root.visible = false;
      if (this.leaderMarker) this.leaderMarker.visible = false;
      if (this.informantRig) this.informantRig.root.visible = false;

      // Spawn 3D soccer ball with classic black-pentagon texture!
      const ballTex = createSoccerBallTexture();
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 16, 12),
        new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.32, metalness: 0.06 }),
      );
      this.bx = 0;
      this.by = 0.42;
      this.bz = 8.2;
      this.bvx = 0;
      this.bvy = 0;
      this.bvz = 0;
      ball.position.set(this.bx, this.by, this.bz);
      ball.castShadow = true;
      this.eraActorsGroup.add(ball);
      this.soccerBall = ball;
      this.world.setStadiumGoalScored(false, this.renderer.capabilities.getMaxAnisotropy());
      // Move player right behind the ball facing north goal
      this.px = 0;
      this.pz = 10.6;
      this.pFacing = Math.PI;
    }

    // Spawn 1 hidden golden relic ("Recorte de Diario") tucked in a distinct corner per story era
    if (era.index >= 0 && era.missionMode !== 'partido_gol_2001' && !this.isEndless) {
      const corners = [
        [-18.5, -3.5], [18.5, -3.5], [-18.5, 17.5], [18.5, 17.5],
      ];
      const [rx, rz] = corners[Math.abs(era.index) % corners.length];
      const safeR = getSafeOutdoorAnchor(era.venue, rx, rz, 1.2);
      const relic = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.46, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfde047,
          emissive: 0xd97706,
          emissiveIntensity: 1.1,
          metalness: 0.8,
          roughness: 0.2,
        }),
      );
      relic.position.set(safeR.x, 1.05, safeR.z);
      this.eraActorsGroup.add(relic);
      this.relicMesh = relic;
    }

    if (era.missionMode === 'escape_ciudad') {
      this.missionTimerSec = 38;
      // 3 glowing cyan turbo pads along the escape route
      for (const [bx, bz] of [
        [-6.5, 6.2],
        [6.5, 10.5],
        [-3.5, 15.2],
      ]) {
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(1.5, 1.65, 0.08, 16),
          new THREE.MeshBasicMaterial({
            color: 0x06b6d4,
            transparent: true,
            opacity: 0.65,
            depthWrite: false,
          }),
        );
        pad.position.set(bx, 0.05, bz);
        this.eraActorsGroup.add(pad);
        this.boostPads.push({ mesh: pad, x: bx, z: bz, cd: 0 });
      }
      // Glowing emerald Extraction Portal at far end of plaza
      const portal = new THREE.Group();
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(2.3, 0.18, 12, 28, Math.PI),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 1.3,
        }),
      );
      arch.position.y = 0.2;
      const floorDisk = new THREE.Mesh(
        new THREE.CircleGeometry(2.2, 24),
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        }),
      );
      floorDisk.rotation.x = -Math.PI / 2;
      floorDisk.position.y = 0.06;
      portal.add(arch, floorDisk);
      portal.position.set(0, 0, 19.2);
      this.eraActorsGroup.add(portal);
      this.extractionPortal = portal;
    } else if (era.missionMode === 'oleada_resistencia') {
      this.waveCurrent = 1;
      this.waveDefeated = 0;
      this.waveNeeded = 3;
    } else if (era.missionMode === 'relevo_mensajero') {
      this.missionTimerSec = 26;
      this.relayIndex = 0;
      const rawRelay = [
        { x: -13, z: 3.5 },
        { x: 13, z: 4.5 },
        { x: 12, z: 16.0 },
        { x: -12, z: 16.5 },
        { x: 0, z: 18.8 },
      ];
      this.relayWaypoints = rawRelay.map((pt) =>
        getSafeOutdoorAnchor(era.venue, pt.x, pt.z, 1.4),
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.16, 12, 28),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.35,
        }),
      );
      ring.position.set(this.relayWaypoints[0].x, 1.8, this.relayWaypoints[0].z);
      this.eraActorsGroup.add(ring);
      this.relayRing = ring;
    }

    // Spawn 4 interactive Role NPCs so every plaza feels alive (except pure soccer pitch!)
    if (
      era.missionMode !== 'partido_gol_2001' &&
      era.missionMode !== 'marcha_olimpica' &&
      era.missionMode !== 'ciclismo_cumbre' &&
      era.missionMode !== 'ecuavoley_arcade' &&
      era.missionMode !== 'coches_madera'
    ) {
      this.spawnRoleNpcs(era);
    }

    // Apply persistent HONEST consequence: volunteer allies join you automatically!
    if (this.phase === 'playing' && this.stats.startingAlliesNextEra > 0) {
      for (let aIdx = 0; aIdx < this.stats.startingAlliesNextEra; aIdx++) {
        this.spawnAlly(PLAYER_SPAWN.x + (aIdx === 0 ? -2.2 : 2.2), PLAYER_SPAWN.z + 1.8, true, aIdx);
      }
    }

    // Spawn Era-Specific Enemies (skip generic combat enemies during pure oval circuit races)
    const isRaceMode =
      era.missionMode === 'marcha_olimpica' ||
      era.missionMode === 'ciclismo_cumbre' ||
      era.missionMode === 'coches_madera' ||
      era.missionMode === 'ecuavoley_arcade';
    const effectiveSpawns = isRaceMode ? [] : [...era.enemies];
    if (!isRaceMode && this.phase === 'playing' && this.stats.scandalEnforcersNextEra > 0) {
      for (let sIdx = 0; sIdx < this.stats.scandalEnforcersNextEra; sIdx++) {
        effectiveSpawns.push({
          archetype: 'contraloria',
          name: 'Agente de Escándalo Público',
          x: sIdx === 0 ? 0 : -12,
          z: 14.5,
          patrolRadius: 6.5,
        });
      }
    }
    for (const spawn of effectiveSpawns) {
      const look = spawn.look ?? FALLBACK_ENEMY_LOOKS[spawn.archetype];
      const rig = buildAnimatedCharacter(
        look,
        'enemy',
        this.shadowTex,
        spawn.archetype === 'contraloria' ? 1.1 : 0.98,
      );
      if (era.missionMode === 'diablada_ritmo') {
        const mask = createDiabloPillaroMask();
        mask.position.set(0, 1.72, 0.14);
        rig.root.add(mask);
      }
      rig.root.position.set(spawn.x, 0, spawn.z);
      this.eraActorsGroup.add(rig.root);

      const ringColor =
        spawn.archetype === 'contraloria'
          ? 0xd62828
          : spawn.archetype === 'troll'
            ? 0xf4c430
            : 0xf97316;
      const telegraphRing = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 1.0, 20),
        new THREE.MeshBasicMaterial({
          color: ringColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      telegraphRing.rotation.x = -Math.PI / 2;
      telegraphRing.position.set(spawn.x, 0.055, spawn.z);
      this.eraActorsGroup.add(telegraphRing);

      let visionCone: THREE.Mesh | undefined;
      if (era.missionMode === 'sigilo_archivo') {
        const coneGeo = new THREE.CircleGeometry(7.6, 16, -Math.PI * 0.19, Math.PI * 0.38);
        coneGeo.rotateX(-Math.PI / 2);
        coneGeo.rotateY(-Math.PI / 2);
        visionCone = new THREE.Mesh(
          coneGeo,
          new THREE.MeshBasicMaterial({
            color: 0xfacc15,
            transparent: true,
            opacity: 0.22,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        visionCone.position.set(spawn.x, 0.045, spawn.z);
        this.eraActorsGroup.add(visionCone);
      }

      const hpBar = createEnemyHealthBar();
      rig.root.add(hpBar.group);
      const maxHp = spawn.name.includes('Jefe') ? 5 : 3;
      const hasShield = spawn.archetype === 'contraloria';
      if (hasShield) {
        const shield = createRiotShieldMesh();
        shield.position.set(0, -0.36, 0.22);
        rig.leftArm.add(shield);
      }

      this.enemies.push({
        archetype: spawn.archetype,
        name: spawn.name,
        rig,
        x: spawn.x,
        z: spawn.z,
        vx: 0,
        vz: 0,
        homeX: spawn.x,
        homeZ: spawn.z,
        patrolRadius: spawn.patrolRadius,
        patrolAngle: Math.random() * Math.PI * 2,
        facing: 0,
        walkPhase: Math.random() * 6,
        state: 'patrol',
        stateTimer: 0,
        attackCooldown: 1.6 + Math.random() * 1.1,
        chargeDirX: 0,
        chargeDirZ: 1,
        telegraphRing,
        visionCone,
        hasToken: false,
        hp: maxHp,
        maxHp,
        hpBarGroup: hpBar.group,
        hpBarFill: hpBar.fill,
        hpBarMat: hpBar.fillMat,
        hasShield,
      });
    }

    // 1.1 Surveillance Drone on modern episodes (2010–2025, non-memorial, non-race)
    if (
      era.sortYear >= 2010 &&
      !era.isMemorial &&
      !isRaceMode &&
      era.missionMode !== 'partido_gol_2001' &&
      era.missionMode !== 'tertulia_vasija_1950'
    ) {
      const dRig = createSurveillanceDroneMesh();
      dRig.root.position.set(0, 2.75, 5.5);
      this.eraActorsGroup.add(dRig.root);
      this.droneActor = { rig: dRig, angle: 0, x: 0, z: 5.5, alive: true };
    }

    if (era.missionMode === 'partido_gol_2001') {
      setRigCaneVisible(this.playerRig, false);
      this.px = 0;
      this.pz = 11.5;
      this.pFacing = Math.PI;
    } else if (era.missionMode === 'ecuavoley_arcade') {
      setRigCaneVisible(this.playerRig, false);
      this.px = 0;
      this.pz = 10.5;
      this.pFacing = Math.PI;
    } else if (era.missionMode === 'coches_madera') {
      // Grid de salida sobre Av. Sur antes del Arco de Meta
      this.px = -10.5;
      this.pz = 17.8;
      this.pFacing = Math.PI / 2;
    } else if (era.missionMode === 'marcha_olimpica' || era.missionMode === 'ciclismo_cumbre') {
      // Start right behind checkered start/finish line on the bottom straight, facing +X (counterclockwise)
      this.px = -1.2;
      this.pz = 17.5;
      this.pFacing = Math.PI / 2;
    } else {
      this.px = PLAYER_SPAWN.x;
      this.pz = PLAYER_SPAWN.z;
      this.pFacing = Math.PI;
    }
    this.py = 0;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.clearInputs();
    this.invulnTimer = 1.8;
    this.fpYaw = this.pFacing;
    this.fpPitch = -0.05;
    this.orbitYaw = this.pFacing - Math.PI;
    this.orbitPitch = 0.44;
    this.orbitManualTimer = 0;
    this.playerRig.root.visible = this.cameraMode !== 'first' || this.phase !== 'playing';
    this.marchCooldown = 0;
    this.megaCooldown = 0;
    this.healCooldown = 0;
    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.playerRig.root.rotation.y = this.pFacing;
    this.informantQuoteIdx = 0;
    this.holdSceneUntilReady();
  }

  /** Keeps the canvas covered and the simulation frozen until the venue can be shown finished. */
  private holdSceneUntilReady(extra?: Promise<unknown>): void {
    const token = ++this.sceneLoadToken;
    const waits: Promise<unknown>[] = extra ? [extra] : [];
    const landmark = getPendingLandmark();
    if (landmark) waits.push(landmark);
    if (!this.startupAssetsReady) {
      waits.push(preloadChullaGlb(), photoTexturesReady(), preloadCoreLandmarks(), preloadHdVehicles());
    }
    this.setSceneLoading(true);
    const reveal = (): void => {
      if (this.disposed || !this.sceneLoading || token !== this.sceneLoadToken) return;
      this.startupAssetsReady = true;
      syncCharacterSkeletons();
      this.renderer.render(this.scene, this.camera);
      this.setSceneLoading(false);
    };
    const warmUp = (): void => {
      window.requestAnimationFrame(() => {
        if (this.disposed || token !== this.sceneLoadToken) return;
        void this.renderer.compileAsync(this.scene, this.camera).then(reveal, reveal);
      });
    };
    window.setTimeout(reveal, SCENE_LOAD_TIMEOUT_MS);
    void Promise.all(waits).then(warmUp, warmUp);
  }

  private setSceneLoading(loading: boolean): void {
    this.sceneLoading = loading;
    this.callbacks.onSceneLoading?.(loading);
  }

  // --- Public API ---

  public startNewGame(startEraIndex = 0, skipIntroComic = false): void {
    this.arcadeEraOverride = null;
    if (startEraIndex !== -1 && !this.isEndless) this.isEndless = false;
    this.stats = createInitialRunStats(this.difficulty, this.unlockedUpgrades);
    const passive = getSkinPassive(this.selectedSkinId);
    const petBonus = getPetBonus(this.selectedPetId);
    this.stats.maxHp += passive.bonusHp + petBonus.bonusHp;
    this.stats.hp = this.stats.maxHp;
    this.outcome = 'none';
    this.phase = 'playing';
    this.clearInputs();
    this.loadEraScene(startEraIndex);
    this.callbacks.onPhaseChange('playing', 'none', { ...this.stats }, this.eraIndex);

    const era = this.getActiveEra();
    if (this.isFreeRoam) {
      this.openFreeWorld();
      this.emitHud(true);
      return;
    }
    if (
      era.missionMode === 'partido_gol_2001' ||
      era.missionMode === 'marcha_olimpica' ||
      era.missionMode === 'ciclismo_cumbre'
    ) {
      this.setDialogue(null);
      this.launchEraIntroCutscene(era);
    } else if (skipIntroComic) {
      this.setDialogue(null);
      this.showCallout(
        `¡${era.yearLabel} · ${era.locationLabel.toUpperCase()}!`,
        '#F4C430',
        '¡ACCIÓN!',
      );
    } else {
      this.openEraIntroComic(era);
    }
    // Snap camera immediately to gameplay framing and render first frame cleanly
    this.camPos.set(clamp(this.px * 0.9, -21, 21), 9.4, clamp(this.pz + 10.6, 0.5, 27.5));
    this.camLook.set(this.px, 1.8, this.pz - 2.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (this.photoMode && this.phase === 'playing') {
      const targetY = this.py + 1.35;
      const cx = this.px + Math.sin(this.photoYaw) * Math.cos(this.photoPitch) * this.photoDist;
      const cy = targetY + Math.sin(this.photoPitch) * this.photoDist;
      const cz = this.pz + Math.cos(this.photoYaw) * Math.cos(this.photoPitch) * this.photoDist;
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(this.px, targetY, this.pz);
    }

    syncCharacterSkeletons();
    if (!this.sceneLoading) this.renderer.render(this.scene, this.camera);
    this.emitHud(true);
  }

  public setPaused(paused: boolean): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = paused ? 'paused' : 'playing';
    // The camera can be switched from the pause menu: hide the body again in 1st person.
    this.playerRig.root.visible = this.cameraMode !== 'first' || this.phase !== 'playing';
    this.clearInputs();
    if (paused) {
      historicalAudio.stopNarration();
    }
    this.callbacks.onPhaseChange(this.phase, this.outcome, { ...this.stats }, this.eraIndex);
  }

  public returnToTitle(): void {
    this.arcadeEraOverride = null;
    this.isEndless = false;
    this.isFreeRoam = false;
    this.isDailyRun = false;
    this.dailyModifier = 'none';
    this.audio.setRainAmbient(false);
    this.cutscene = null;
    this.clearInputs();
    this.phase = 'title';
    this.outcome = 'none';
    this.setDialogue(null);
    historicalAudio.stopAll();
    this.keysHeld.clear();
    this.justPressed.clear();
    this.loadEraScene(0);
    this.callbacks.onPhaseChange('title', 'none', { ...this.stats }, 0);
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    const next = this.audio.toggleMute();
    historicalAudio.setMuted(next);
    streetVoiceEngine.setMuted(next);
    ecuadorRadio.setMuted(next);
    ambientDrivingAudio.setMuted(next);
    return next;
  }

  public playOnomatopoeia(sfx: OnomatopoeiaSfx): void {
    this.audio.playOnomatopoeia(sfx);
  }

  public toggleHistoricalAudio(): void {
    historicalAudio.toggleAnthem();
  }

  // Spend earned Wallet Platica on live Protest Support actions (costs reflect honest/corrupt reputation!)
  public triggerProtestAction(slot: 1 | 2 | 3): void {
    if (this.phase !== 'playing' || this.activeDialogue || this.cutscene) return;

    // -1. Soccer kick / header in 2001 Atahualpa mode (and block ALL dialogues on the pitch!)
    if (this.getActiveEra().missionMode === 'partido_gol_2001') {
      if (this.soccerBall && !this.goalScored2001 && (this.playerHasBall || Math.hypot(this.px - this.bx, this.pz - this.bz) < 2.5)) {
        const isHeader = this.py > 0.22;
        this.playerHasBall = false;
        this.ballStealCooldown = 0.35;
        const toGoalX = 0 - this.bx;
        const toGoalZ = -10.2 - this.bz;
        const gLen = Math.max(0.01, Math.hypot(toGoalX, toGoalZ));
        const fx = Math.sin(this.pFacing);
        const fz = Math.cos(this.pFacing);
        const dirX = fz < 0.25 ? (fx * 0.4 + (toGoalX / gLen) * 0.6) : fx;
        const dirZ = fz < 0.25 ? (fz * 0.4 + (toGoalZ / gLen) * 0.6) : fz;
        const dLen = Math.max(0.01, Math.hypot(dirX, dirZ));
        const power = isHeader ? 23.0 : 19.0;
        this.bvx = (dirX / dLen) * power;
        this.bvz = (dirZ / dLen) * power;
        this.bvy = isHeader ? 4.8 : 2.5;
        if (isHeader) {
          this.slowMoTimer = 0.22;
          this.showCallout('¡CABEZAZO!', '#FACC15');
        }
        this.audio.playDenuncia(1);
        void hapticTap('heavy');
        this.spawnParticleBurst(this.bx, this.by, this.bz, 12, [0xfacc15, 0xffffff], 5.5);
      }
      return;
    }
    const mods = getPlayerUpgradeModifiers(this.unlockedUpgrades);
    const repCostMult = this.stats.protestCostModifier * mods.protestCostMult;

    if (slot === 1) {
      const cost = computeAdjustedActionCost(50, repCostMult);
      if (this.marchCooldown > 0) return;
      if (this.walletPlatica < cost) {
        this.showCallout(`NECESITAS ${cost}$ EN BILLETERA`, '#D62828', '¡SIN PLATA!');
        this.audio.playOnomatopoeia('chuta');
        return;
      }
      this.walletPlatica -= cost;
      this.callbacks.onWalletChange(-cost);
      this.marchCooldown = 8.5 * mods.protestCooldownMult;
      this.spawnAlly(this.px - 1.6, this.pz + 1.2, false, this.allies.length);
      this.spawnAlly(this.px + 1.6, this.pz + 1.2, false, this.allies.length + 1);
      this.stats.popularidad = clamp(this.stats.popularidad + 12, 0, 200);
      this.audio.playOnomatopoeia('aplauso');
      this.spawnParticleBurst(this.px, 1.2, this.pz, 16, [0xf4c430, 0x1d4ed8, 0xd62828], 5.2);
      this.showCallout('¡LLEGÓ EL APOYO DEL PUEBLO!', '#16A34A', '¡MARCHA!');
      this.emitHud(true);
    } else if (slot === 2) {
      const cost = computeAdjustedActionCost(65, repCostMult);
      if (this.megaCooldown > 0) return;
      if (this.walletPlatica < cost) {
        this.showCallout(`NECESITAS ${cost}$ EN BILLETERA`, '#D62828', '¡SIN PLATA!');
        this.audio.playOnomatopoeia('chuta');
        return;
      }
      this.walletPlatica -= cost;
      this.callbacks.onWalletChange(-cost);
      this.megaCooldown = 10.5 * mods.protestCooldownMult;
      this.performMegaCacerolazo();
    } else if (slot === 3) {
      const cost = computeAdjustedActionCost(40, this.stats.protestCostModifier);
      if (this.healCooldown > 0) return;
      if (this.stats.hp >= this.stats.maxHp) {
        this.showCallout('¡TU AGUANTE ESTÁ AL MÁXIMO!', '#1D4ED8', '¡BIEN!');
        return;
      }
      if (this.walletPlatica < cost) {
        this.showCallout(`NECESITAS ${cost}$ EN BILLETERA`, '#D62828', '¡SIN PLATA!');
        this.audio.playOnomatopoeia('chuta');
        return;
      }
      this.walletPlatica -= cost;
      this.callbacks.onWalletChange(-cost);
      this.healCooldown = 6.5;
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 2);
      this.audio.playOnomatopoeia('aplauso');
      this.spawnParticleBurst(this.px, 1.3, this.pz, 14, [0x22c55e, 0xf4c430, 0xffffff], 4.5);
      this.showCallout('¡REMEDIO SOLIDARIO +2 HP!', '#16A34A', '¡RECUPERADO!');
      this.emitHud(true);
    }
  }

  private performMegaCacerolazo(): void {
    this.shockwaveTimer = 0.52;
    this.shockwaveMaxScale = 10.5;
    this.shockwaveRing.position.set(this.px, 0.1, this.pz);
    this.shockwaveRing.scale.setScalar(0.8);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.72);
    this.hitstopTimer = 0.065;

    let hits = 0;
    for (const enemy of this.enemies) {
      const dx = enemy.x - this.px;
      const dz = enemy.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= 11.5) {
        hits += 1;
        const nx = dist > 0.01 ? dx / dist : 0;
        const nz = dist > 0.01 ? dz / dist : 1;
        enemy.vx = nx * 16;
        enemy.vz = nz * 16;
        enemy.state = 'stunned';
        enemy.stateTimer = 2.6;
        enemy.hasToken = false;
        (enemy.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
        triggerCharacterHitFlash(enemy.rig, 0.14);
      }
    }

    for (const proj of this.projectiles) {
      proj.active = false;
      proj.mesh.visible = false;
    }

    // Also hits nearby sabotage targets!
    const era = this.getActiveEra();
    if (era.missionMode === 'sabotaje_corrupcion') {
      for (const obj of this.objectives) {
        if (!obj.collected && Math.hypot(obj.spec.x - this.px, obj.spec.z - this.pz) <= 10.0) {
          this.damageObjectiveTarget(obj, 1);
        }
      }
    }

    if (hits > 0) {
      const prevPlatica = this.stats.platica;
      this.stats = applyDenunciaBonus(this.stats, hits, this.difficulty);
      const earned = Math.max(0, this.stats.platica - prevPlatica);
      if (earned > 0) {
        this.walletPlatica += earned;
        this.callbacks.onWalletChange(earned);
      }
    }

    this.audio.playOnomatopoeia('boom');
    this.spawnParticleBurst(this.px, 1.2, this.pz, 24, [0xf4c430, 0xd62828, 0x1d4ed8], 6.5);
    this.showCallout('¡CACEROLAZO MASIVO DEL PUEBLO!', '#F4C430', '¡CLANG!');
    this.emitHud(true);
  }

  public dismissDialogue(): void {
    if (!this.activeDialogue) return;
    const prev = this.activeDialogue;
    this.setDialogue(null);
    this.keysHeld.clear();
    this.justPressed.clear();
    this.audio.playDialoguePop();

    if (prev.kind === 'era_result' && prev.canAdvanceEra) {
      const stars =
        1 +
        (this.stats.hp >= this.stats.maxHp - 1 ? 1 : 0) +
        (this.maxComboInEra >= 3 ? 1 : 0);
      this.callbacks.onProgressUnlock(this.eraIndex, this.stats.score, stars);
      this.callbacks.onAchievement?.('first_era');
      if (this.isDailyRun) {
        this.callbacks.onDailyComplete?.();
        this.callbacks.onAchievement?.('daily_win');
        this.isDailyRun = false;
        this.dailyModifier = 'none';
        this.returnToTitle();
        return;
      }
      const nextIdx = getNextEraIndex(this.eraIndex);
      if (nextIdx !== null) {
        this.loadEraScene(nextIdx);
        const nextEra = ERAS[nextIdx];
        if (nextEra.missionMode === 'partido_gol_2001') {
          this.launchEraIntroCutscene(nextEra);
        } else {
          this.openEraIntroComic(nextEra);
        }
        this.emitHud(true);
      } else {
        this.phase = 'gameover';
        this.outcome = 'victory';
        this.audio.playVictoryFanfare();
        this.callbacks.onPhaseChange('gameover', 'victory', { ...this.stats }, this.eraIndex);
      }
    } else if (prev.kind === 'era_intro') {
      this.launchEraIntroCutscene(this.getActiveEra());
    }
  }

  public selectPoliticalChoice(choice: PoliticalChoice): void {
    const era = this.getActiveEra();
    const prevPlatica = this.stats.platica;
    this.stats = applyPoliticalChoice(this.stats, choice, this.eraIndex, this.difficulty);
    const deltaCash = Math.max(0, this.stats.platica - prevPlatica);
    if (deltaCash > 0) {
      this.walletPlatica += deltaCash;
      this.callbacks.onWalletChange(deltaCash);
    }

    this.audio.playOnomatopoeia(choice.sfxType);
    this.spawnParticleBurst(
      this.px,
      1.6,
      this.pz,
      20,
      choice.id === 'honest' ? [0x16a34a, 0xf4c430, 0xffffff] : [0xd62828, 0xf4c430, 0x14161f],
      5.5,
    );

    this.setDialogue({
      eraId: era.id,
      kind: 'era_result',
      title: choice.responseSpeaker,
      subtitle: `${era.yearLabel} · Consecuencia y Reflexión`,
      yearTag: era.yearLabel,
      locationLabel: era.locationLabel,
      beats: [
        {
          side: 'left',
          speaker: choice.responseSpeaker,
          role: `${era.yearLabel} · ${era.locationLabel}`,
          portraitId: choice.responsePortraitId,
          quote: choice.responseQuote,
          sfxLabel: choice.sfxLabel,
          sfxType: choice.sfxType,
          accentHex: choice.id === 'honest' ? '#16A34A' : '#D62828',
        },
      ],
      stamp: choice.comicStamp,
      consequenceTitle: choice.consequenceTitle,
      consequenceEffect: choice.consequenceEffect,
      chapterReflection: era.detailedSummary.reflection,
      canAdvanceEra: true,
    });
    this.emitHud(true);
  }

  private completeObjective(obj: ObjectiveActor): void {
    if (obj.collected) return;
    obj.collected = true;
    const era = this.getActiveEra();

    if (era.missionMode === 'tertulia_vasija_1950') {
      obj.group.visible = false;
      this.spawnParticleBurst(0, 2.5, 6.5, 16, [0xf59e0b, 0xfde68a, 0xc2592b], 4.8);
      if (obj.spec.id === 'vasija_6_danzante') {
        this.showCallout('¡ESTRENO EN LA MADRUGADA!', '#22C55E');
        this.audio.playOnomatopoeia('aplauso');
      } else if (obj.spec.id !== 'vasija_1_cuadro') {
        this.showCallout(`¡${obj.spec.shortTag} ESCRITA!`, '#FACC15');
      }
    } else if (era.missionMode === 'encender_protesta') {
      (obj.beaconRing.material as THREE.MeshBasicMaterial).color.setHex(0x22c55e);
      this.spawnAlly(obj.spec.x + 1.2, obj.spec.z, true, this.allies.length);
    } else if (era.missionMode === 'escolta_pueblo') {
      // Citizen joins your live animated protest march!
      obj.group.visible = false;
      this.spawnAlly(obj.spec.x, obj.spec.z, true, this.allies.length);
    } else {
      obj.group.visible = false;
    }

    if (!era.isMemorial) {
      const prevPlatica = this.stats.platica;
      this.stats = applyObjectiveReward(this.stats, this.eraIndex, this.difficulty);
      const earned = Math.max(0, this.stats.platica - prevPlatica);
      if (earned > 0) {
        this.walletPlatica += earned;
        this.callbacks.onWalletChange(earned);
      }
      this.addCombo(1);
    }
    void hapticTap('medium');

    this.audio.playPickup();
    this.spawnParticleBurst(
      obj.spec.x,
      (obj.spec.y ?? 0) + 1.2,
      obj.spec.z,
      16,
      [0xf4c430, 0x1d4ed8, 0xd62828],
      4.8,
    );

    const remaining = this.objectives.filter((o) => !o.collected).length;
    if (remaining === 0) {
      this.audio.playOnomatopoeia('aplauso');
      this.showCallout(`¡HABLA CON ${era.leaderName.toUpperCase()}!`, '#16A34A', '¡LISTO!');
    } else if (era.missionMode === 'escolta_pueblo') {
      this.showCallout(`¡${obj.spec.shortTag} SE UNIÓ A LA MARCHA!`, '#16A34A', '¡PRESENTE!');
    } else if (era.missionMode === 'encender_protesta') {
      this.showCallout(`¡${obj.spec.shortTag} ENCENDIDA!`, '#F4C430', '¡MEMORIA!');
    } else if (era.missionMode === 'sabotaje_corrupcion') {
      this.showCallout(`¡${obj.spec.shortTag} DESMANTELADA!`, '#F4C430', '¡CRACK!');
    } else {
      this.showCallout(`¡${obj.spec.shortTag} RECUPERADA!`, '#F4C430', '¡PLIN!');
    }
    this.emitHud(true);
  }

  private damageObjectiveTarget(obj: ObjectiveActor, dmg = 1): void {
    if (obj.collected) return;
    obj.hp -= dmg;
    this.spawnParticleBurst(obj.spec.x, 1.1, obj.spec.z, 12, [0xf4c430, 0xd62828], 4.5);
    if (obj.hp <= 0) {
      this.completeObjective(obj);
    } else {
      this.audio.playOnomatopoeia('zas');
      this.showCallout(`¡1 GOLPE MÁS A ${obj.spec.shortTag}!`, '#F4C430', '¡ZAS!');
    }
  }

  public triggerInteractOrDenuncia(): void {
    if (this.phase !== 'playing' || this.activeDialogue || this.cutscene) return;
    if (this.isFreeRoam) {
      if (this.openWorld?.people.interact()) {
        this.audio.playDialoguePop();
        this.emitHud(true);
      }
      return;
    }

    // -1. Soccer kick / header in 2001 Atahualpa mode (and block ALL dialogues on the pitch!)
    if (this.getActiveEra().missionMode === 'partido_gol_2001') {
      if (this.soccerBall && !this.goalScored2001 && (this.playerHasBall || Math.hypot(this.px - this.bx, this.pz - this.bz) < 2.5)) {
        const isHeader = this.py > 0.22;
        this.playerHasBall = false;
        this.ballStealCooldown = 0.35;
        const toGoalX = 0 - this.bx;
        const toGoalZ = -10.2 - this.bz;
        const gLen = Math.max(0.01, Math.hypot(toGoalX, toGoalZ));
        const fx = Math.sin(this.pFacing);
        const fz = Math.cos(this.pFacing);
        const dirX = fz < 0.25 ? (fx * 0.4 + (toGoalX / gLen) * 0.6) : fx;
        const dirZ = fz < 0.25 ? (fz * 0.4 + (toGoalZ / gLen) * 0.6) : fz;
        const dLen = Math.max(0.01, Math.hypot(dirX, dirZ));
        const power = isHeader ? 23.0 : 19.0;
        this.bvx = (dirX / dLen) * power;
        this.bvz = (dirZ / dLen) * power;
        this.bvy = isHeader ? 4.8 : 2.5;
        if (isHeader) {
          this.slowMoTimer = 0.22;
          this.showCallout('¡CABEZAZO!', '#FACC15');
        }
        this.audio.playDenuncia(1);
        void hapticTap('heavy');
        this.spawnParticleBurst(this.bx, this.by, this.bz, 12, [0xfacc15, 0xffffff], 5.5);
      }
      return;
    }

    // -0.8. Ecuavóley 3D hit / colocada / gancho!
    const activeEra = this.getActiveEra();
    if (activeEra.missionMode === 'ecuavoley_arcade') {
      this.hitEcuavoleyBall(this.py > 0.2);
      return;
    }

    // -0.5. Timed rhythm sprint tap in marcha_olimpica / ciclismo_cumbre / coches_madera!
    if (
      activeEra.missionMode === 'marcha_olimpica' ||
      activeEra.missionMode === 'ciclismo_cumbre' ||
      activeEra.missionMode === 'coches_madera'
    ) {
      if (this.raceSprintCd <= 0 && this.raceSlowTimer <= 0) {
        this.speedBoostTimer = Math.max(this.speedBoostTimer, 0.58);
        this.raceSprintCd = 1.05;
        void hapticTap('light');
        this.spawnParticleBurst(this.px, 0.5, this.pz, 6, [0xfacc15, 0xec4899], 3.2);
      }
      return;
    }
    if (this.timingGame) {
      this.tapTimingGame();
      return;
    }

    const era = this.getActiveEra();

    // 0b. Check nearby transmision_ritmo OR tertulia_vasija_1950 interactive station
    if (era.missionMode === 'tertulia_vasija_1950') {
      const nextStep = this.objectives.find((o) => !o.collected);
      if (nextStep && Math.hypot(this.px - nextStep.spec.x, this.pz - nextStep.spec.z) < 3.6) {
        if (nextStep.spec.id === 'vasija_1_cuadro') {
          this.spawnParticleBurst(0, 2.6, -5.8, 18, [0xf59e0b, 0xfde68a, 0xc2592b], 4.2);
          this.showCallout('«EL ORIGEN» · ¡A LA BIBLIOTECA!', '#F59E0B');
          this.audio.playOnomatopoeia('aplauso');
          void hapticTap('medium');
          this.completeObjective(nextStep);
          return;
        }
        const isDanzante = nextStep.spec.id === 'vasija_6_danzante';
        if (isDanzante) {
          historicalAudio.setScene('danzante_barro');
          this.showCallout('¡MARCA EL RITMO DEL DANZANTE!', '#22C55E');
        }
        this.timingGame = {
          target: nextStep,
          cursor: 0.08,
          dir: 1,
          speed: isDanzante ? 0.88 : 0.78,
          zoneStart: isDanzante ? 0.34 : 0.32,
          zoneEnd: isDanzante ? 0.66 : 0.68,
          hits: 0,
          needed: isDanzante ? 4 : 2,
        };
        void hapticTap('light');
        this.emitHud(true);
        return;
      }
    }

    if (era.missionMode === 'transmision_ritmo' || era.missionMode === 'diablada_ritmo') {
      for (const obj of this.objectives) {
        if (!obj.collected && this.targetDist(obj.spec) < 3.4) {
          this.timingGame = {
            target: obj,
            cursor: 0.08,
            dir: 1,
            speed: era.missionMode === 'diablada_ritmo' ? 0.96 : 0.92,
            zoneStart: 0.35,
            zoneEnd: 0.65,
            hits: 0,
            needed: 3,
          };
          void hapticTap('light');
          this.emitHud(true);
          return;
        }
      }
    }

    // B3. Interactive Ecuadorian Food Stall -> heals +1 HP with local phrase!
    if (
      this.hasOutdoorProps &&
      this.foodStallCooldown <= 0 &&
      Math.hypot(this.px - this.foodPos.x, this.pz - this.foodPos.z) < 3.5
    ) {
      this.foodStallCooldown = 18;
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 1);
      this.audio.playOnomatopoeia('aplauso');
      void hapticTap('medium');
      this.spawnParticleBurst(this.foodPos.x, 1.6, this.foodPos.z, 14, [0xfacc15, 0xf97316, 0xffffff], 3.8);
      const phrases = ['¡CON YAPA, VECI! +1 VIDA', '¡QUÉ RICO, CALIENTITO! +1 VIDA', '¡DE UNA, VECI! +1 VIDA'];
      this.showCallout(phrases[Math.floor(Math.random() * phrases.length)], '#22C55E');
      this.emitHud(true);
      return;
    }

    // 1.1 Interactive Espumilla Cart -> 12s Super Speed & Jump Boost!
    if (
      this.hasOutdoorProps &&
      this.espumillaCooldown <= 0 &&
      Math.hypot(this.px - this.espumillaPos.x, this.pz - this.espumillaPos.z) < 3.5
    ) {
      this.espumillaCooldown = 20;
      this.espumillaBoostTimer = 12;
      this.audio.playOnomatopoeia('aplauso');
      void hapticTap('medium');
      this.spawnParticleBurst(this.espumillaPos.x, 1.6, this.espumillaPos.z, 18, [0xf472b6, 0xfacc15, 0xffffff], 4.6);
      this.showCallout('¡ESPUMILLA CON GRAJEAS! TURBO 12s', '#F472B6');
      this.emitHud(true);
      return;
    }

    // 1.4 Street Musicians Duo -> First-Person Live Performance + Recruit 2 Allies!
    if (
      this.hasOutdoorProps &&
      this.musiciansCooldown <= 0 &&
      Math.hypot(this.px - this.musiciansPos.x, this.pz - this.musiciansPos.z) < 3.6
    ) {
      this.musiciansCooldown = 28;
      this.clearInputs();
      this.playerRig.root.visible = false;
      this.audio.playEraMotif(1940);
      this.spawnParticleBurst(this.musiciansPos.x, 1.8, this.musiciansPos.z, 20, [0xfacc15, 0x38bdf8, 0xf472b6], 4.5);
      this.cutscene = {
        kind: 'musicos_fp',
        timer: 3.0,
        caption: '¡SERENATA QUITEÑA EN VIVO!',
        subtext: 'Los músicos animan a los vecinos a unirse a tu marcha',
      };
      this.emitHud(true);
      return;
    }

    // 2.3 Interactive Street Hydrant -> Pressurized Water Fountain slows guards!
    if (
      this.hasOutdoorProps &&
      this.hydrantCooldown <= 0 &&
      Math.hypot(this.px - this.hydrantPos.x, this.pz - this.hydrantPos.z) < 3.4
    ) {
      this.activateHydrant();
      return;
    }

    // 2.3 Interactive Camaretas Fireworks Crate -> Lures all guards!
    if (
      this.hasOutdoorProps &&
      this.fireworksCooldown <= 0 &&
      Math.hypot(this.px - this.fireworksPos.x, this.pz - this.fireworksPos.z) < 3.4
    ) {
      this.activateFireworksCrate();
      return;
    }

    // E2 — Interactive Ecuadorian Easter Egg Secret!
    if (
      this.hasOutdoorProps &&
      !this.easterEggFound &&
      Math.hypot(this.px - this.easterEggPos.x, this.pz - this.easterEggPos.z) < 3.2
    ) {
      this.easterEggFound = true;
      if (this.easterEggMesh) this.easterEggMesh.visible = false;
      this.walletPlatica += 35;
      this.stats.platica += 35;
      this.callbacks.onWalletChange(35);
      this.audio.playOnomatopoeia('billete');
      void hapticTap('medium');
      this.spawnParticleBurst(this.easterEggPos.x, 1.2, this.easterEggPos.z, 22, [0xfacc15, 0x38bdf8, 0xf472b6], 5.6);
      this.spawnFloatingText(this.easterEggPos.x, 2.2, this.easterEggPos.z, '+$35 ¡SECRETO!', '#FACC15');
      const facts = [
        'DATO: Quito fue el 1.º Patrimonio de la Humanidad (1978)',
        'DATO: El sombrero de paja toquilla nace en Montecristi',
        'DATO: Ecuador es el país con más colibríes por km²',
        'DATO: Las Galápagos inspiraron la teoría de la evolución',
        'DATO: El Chimborazo es el punto más cercano al sol',
      ];
      this.showCallout(facts[Math.abs(era.index) % facts.length], '#FACC15', '¡SECRETO!');
      this.emitHud(true);
      return;
    }

    // E3 — Pet your 3D Companion in live gameplay (happy hearts + halves skill cooldown!)
    if (
      this.petRig &&
      this.petPetCooldown <= 0 &&
      Math.hypot(this.px - this.petX, this.pz - this.petZ) < 2.9
    ) {
      this.petPetCooldown = 8;
      this.petHappyTimer = 2.2;
      this.petSkillTimer = Math.max(1.0, this.petSkillTimer * 0.5);
      this.audio.playPickup();
      void hapticTap('light');
      this.spawnParticleBurst(this.petX, 1.1, this.petZ, 16, [0xf472b6, 0xef4444, 0xfacc15], 4.2);
      this.spawnFloatingText(this.petX, 1.85, this.petZ, '♥ ¡FELIZ!', '#F472B6');
      this.showCallout('¡MASCOTA FELIZ! HABILIDAD MÁS RÁPIDA', '#F472B6');
      return;
    }

    // 1. Check nearby Vigilia / Protest activation point (encender_protesta: hold [E] channels; tap starts channel!)
    if (era.missionMode === 'encender_protesta') {
      for (const obj of this.objectives) {
        if (!obj.collected && this.targetDist(obj.spec) < 3.0) {
          this.channelTarget = obj;
          if (!this.keysHeld.has('KeyE')) {
            // Canvas click instant progress boost (35% per click) so mouse players can also light memorials smoothly
            this.channelProgress = Math.min(1, this.channelProgress + 0.36);
            this.spawnParticleBurst(obj.spec.x, 1.2, obj.spec.z, 6, [0xf4c430, 0xc084fc], 3.2);
            if (this.channelProgress >= 1) {
              this.channelProgress = 0;
              this.channelTarget = null;
              this.completeObjective(obj);
            }
          }
          return;
        }
      }
    }

    // 2. Check Leader dialogue
    const distLeader = Math.hypot(this.px - LEADER_POS.x, this.pz - LEADER_POS.z);
    if (distLeader < 3.6) {
      const collected = this.objectives.filter((o) => o.collected).length;
      this.audio.playDialoguePop();
      if (collected >= this.objectives.length) {
        this.setDialogue({
          eraId: era.id,
          kind: 'era_decision',
          title: era.leaderName,
          subtitle: era.leaderRole,
          yearTag: era.yearLabel,
          locationLabel: era.locationLabel,
          beats: [
            {
              side: 'left',
              speaker: era.leaderName,
              role: era.leaderRole,
              portraitId: era.leaderPortrait,
              quote: era.leaderResolutionPrompt,
              sfxLabel: '¡DECISIÓN!',
              sfxType: 'justicia',
              accentHex: '#1D4ED8',
            },
          ],
          historicalNote: era.historicalFact,
          choices: era.choices,
        });
      } else {
        this.setDialogue({
          eraId: era.id,
          kind: 'npc_chat',
          title: era.leaderName,
          subtitle: era.leaderRole,
          yearTag: era.yearLabel,
          locationLabel: era.locationLabel,
          beats: era.leaderPreMissionBeats,
          historicalNote: era.historicalFact,
          missionGoal: era.missionSummary,
        });
      }
      return;
    }

    // 3. Check Informant dialogue
    const distInformant = Math.hypot(this.px - INFORMANT_POS.x, this.pz - INFORMANT_POS.z);
    if (distInformant < 3.3) {
      this.audio.playDialoguePop();
      const beatSet = era.informantBeats[this.informantQuoteIdx % era.informantBeats.length];
      this.informantQuoteIdx += 1;
      this.setDialogue({
        eraId: era.id,
        kind: 'npc_chat',
        title: era.informantName,
        subtitle: era.informantRole,
        yearTag: era.yearLabel,
        locationLabel: era.locationLabel,
        beats: beatSet,
      });
      return;
    }

    // 3b. Check interactive Role NPCs (vendedor, reportero, musico, ciudadano)
    for (const npc of this.roleNpcs) {
      if (npc.cooldown <= 0 && Math.hypot(this.px - npc.x, this.pz - npc.z) < 2.8) {
        this.interactWithRoleNpc(npc);
        return;
      }
    }

    // 4. Otherwise fire "¡DENUNCIA / CACEROLAZO!" shockwave (also smashes sabotage targets!)
    this.performDenuncia();
  }

  public openEraComicRecap(): void {
    if (this.phase !== 'playing' || this.activeDialogue || this.cutscene) return;

    // -1. Soccer kick / header in 2001 Atahualpa mode (and block ALL dialogues on the pitch!)
    if (this.getActiveEra().missionMode === 'partido_gol_2001') {
      if (this.soccerBall && !this.goalScored2001 && (this.playerHasBall || Math.hypot(this.px - this.bx, this.pz - this.bz) < 2.5)) {
        const isHeader = this.py > 0.22;
        this.playerHasBall = false;
        this.ballStealCooldown = 0.35;
        const toGoalX = 0 - this.bx;
        const toGoalZ = -10.2 - this.bz;
        const gLen = Math.max(0.01, Math.hypot(toGoalX, toGoalZ));
        const fx = Math.sin(this.pFacing);
        const fz = Math.cos(this.pFacing);
        const dirX = fz < 0.25 ? (fx * 0.4 + (toGoalX / gLen) * 0.6) : fx;
        const dirZ = fz < 0.25 ? (fz * 0.4 + (toGoalZ / gLen) * 0.6) : fz;
        const dLen = Math.max(0.01, Math.hypot(dirX, dirZ));
        const power = isHeader ? 23.0 : 19.0;
        this.bvx = (dirX / dLen) * power;
        this.bvz = (dirZ / dLen) * power;
        this.bvy = isHeader ? 4.8 : 2.5;
        if (isHeader) {
          this.slowMoTimer = 0.22;
          this.showCallout('¡CABEZAZO!', '#FACC15');
        }
        this.audio.playDenuncia(1);
        void hapticTap('heavy');
        this.spawnParticleBurst(this.bx, this.by, this.bz, 12, [0xfacc15, 0xffffff], 5.5);
      }
      return;
    }
    this.openEraIntroComic(this.getActiveEra());
  }

  private openEraIntroComic(era: EraDefinition): void {
    this.audio.playDialoguePop();
    this.setDialogue({
      eraId: era.id,
      kind: 'era_intro',
      title: era.title,
      subtitle: era.subtitle,
      yearTag: era.yearLabel,
      locationLabel: era.locationLabel,
      beats: era.introBeats,
      missionGoal: era.missionSummary,
      historicalNote: era.historicalFact,
    });
  }

  private setDialogue(dialogue: ActiveDialogue | null): void {
    this.activeDialogue = dialogue;
    this.clearInputs();
    if (!dialogue) {
      historicalAudio.stopNarration();
    }
    this.callbacks.onDialogueChange(dialogue);
  }

  private activateHydrant(): void {
    this.hydrantCooldown = 14;
    this.hydrantSprayTimer = 5.0;
    this.audio.playOnomatopoeia('boom');
    void hapticTap('medium');
    this.spawnParticleBurst(this.hydrantPos.x, 1.2, this.hydrantPos.z, 24, [0x38bdf8, 0xbae6fd, 0xffffff], 6.0);
    this.showCallout('¡CHORRO DE AGUA! GUARDIAS MOJADOS', '#38BDF8', '¡SPLASH!');
  }

  private activateFireworksCrate(): void {
    this.fireworksCooldown = 16;
    this.fireworksDistractTimer = 5.0;
    this.audio.playOnomatopoeia('boom');
    this.audio.playStadiumHorn();
    void hapticTap('heavy');
    this.spawnParticleBurst(this.fireworksPos.x, 1.8, this.fireworksPos.z, 28, [0xfacc15, 0x1d4ed8, 0xdc2626], 7.0);
    this.showCallout('¡CAMARETAS! GUARDIAS DISTRAÍDOS', '#FACC15', '¡PUM!');
  }

  private performDenuncia(): void {
    if (this.denunciaCooldown > 0) return;

    // 2.4 Ground Slam (Caída con Onda de Choque) when pressing VOZ in mid-air!
    if (!this.grounded && this.py > 0.35 && !this.groundSlamActive) {
      this.groundSlamActive = true;
      this.pvy = -22.5;
      this.denunciaCooldown = 0.55;
      this.audio.playDash();
      return;
    }

    const mods = getPlayerUpgradeModifiers(this.unlockedUpgrades);
    const passive = getSkinPassive(this.selectedSkinId);
    const radius = 4.4 * mods.denunciaRadiusMult * passive.radiusMult;

    this.denunciaCooldown = 0.48;
    this.shockwaveTimer = 0.36;
    this.shockwaveMaxScale = radius * 1.1;
    this.shockwaveRing.position.set(this.px, 0.09, this.pz);
    this.shockwaveRing.scale.setScalar(0.5);
    this.playerRig.scaleX = 1.24;
    this.playerRig.scaleY = 0.82;
    this.playerRig.scaleZ = 1.24;

    // 2.3 Also trigger Hydrant or Camaretas if hit by VOZ wave!
    if (this.hasOutdoorProps) {
      if (this.hydrantCooldown <= 0 && Math.hypot(this.px - this.hydrantPos.x, this.pz - this.hydrantPos.z) <= radius + 1.5) {
        this.activateHydrant();
      }
      if (this.fireworksCooldown <= 0 && Math.hypot(this.px - this.fireworksPos.x, this.pz - this.fireworksPos.z) <= radius + 1.5) {
        this.activateFireworksCrate();
      }
    }

    // 1.1 Short-circuit hovering Surveillance Drone with VOZ!
    if (
      this.droneActor &&
      this.droneActor.alive &&
      Math.hypot(this.droneActor.x - this.px, this.droneActor.z - this.pz) <= radius + 1.8
    ) {
      this.droneActor.alive = false;
      this.eraActorsGroup.remove(this.droneActor.rig.root);
      this.spawnParticleBurst(this.droneActor.x, 2.6, this.droneActor.z, 24, [0x38bdf8, 0xfacc15, 0xef4444], 6.5);
      this.spawnFloatingText(this.droneActor.x, 3.0, this.droneActor.z, '+$15 ¡HACKEADO!', '#38BDF8');
      this.walletPlatica += 15;
      this.callbacks.onWalletChange(15);
      this.audio.playOnomatopoeia('boom');
      this.showCallout('¡DRON HACKEADO! +15 PLATICA', '#38BDF8', '¡ZAP!');
    }

    let hitCount = 0;
    for (const enemy of [...this.enemies]) {
      const dx = enemy.x - this.px;
      const dz = enemy.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        hitCount += 1;
        this.damageEnemy(enemy, 1, dx, dz, 1.5);
      }
    }

    // Smash nearby sabotage targets if in sabotaje_corrupcion mode!
    let smashedObj = false;
    const era = this.getActiveEra();
    if (era.missionMode === 'sabotaje_corrupcion') {
      for (const obj of this.objectives) {
        if (!obj.collected && Math.hypot(obj.spec.x - this.px, obj.spec.z - this.pz) <= radius) {
          this.damageObjectiveTarget(obj, 1);
          smashedObj = true;
        }
      }
    }

    let deflectedCount = 0;
    for (const proj of this.projectiles) {
      if (!proj.active || proj.deflected) continue;
      if (Math.hypot(proj.x - this.px, proj.z - this.pz) <= radius + 1.1) {
        proj.deflected = true;
        proj.vx = -proj.vx * 1.55;
        proj.vz = -proj.vz * 1.55;
        proj.life = 2.0;
        deflectedCount += 1;
        this.spawnParticleBurst(proj.x, proj.y, proj.z, 10, [0x38bdf8, 0xfacc15], 5.0);
      }
    }
    if (deflectedCount > 0) {
      this.addCombo(2);
      this.slowMoTimer = 0.26;
      this.callbacks.onAchievement?.('parry_master');
      void hapticTap('heavy');
      this.showCallout('¡DEVUELTO!', '#38BDF8', '¡PARRY!');
    }

    this.audio.playDenuncia(hitCount + (smashedObj ? 1 : 0));
    this.spawnParticleBurst(this.px, 0.9, this.pz, hitCount > 0 ? 16 : 8, [0xf4c430, 0xffffff], 4.8);

    if (hitCount > 0) {
      this.addCombo(hitCount);
      if (this.comboCount >= 3) this.triggerPhotographerSnap();
      this.registerWaveStuns(hitCount);
      void hapticTap('medium');
      this.audio.playOnomatopoeia('zas');
      const prevPlatica = this.stats.platica;
      this.stats = applyDenunciaBonus(this.stats, hitCount, this.difficulty);
      const earned = Math.max(0, this.stats.platica - prevPlatica);
      if (earned > 0) {
        this.walletPlatica += earned;
        this.callbacks.onWalletChange(earned);
      }
      this.hitstopTimer = 0.05;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.42);
      const shouts = ['¡FUERA CORRUPTOS!', '¡EL PUEBLO MANDA!', '¡CACHADO!', '¡SIN IMPUNIDAD!'];
      this.showCallout(shouts[this.calloutId % shouts.length], '#F4C430', '¡ZAS!');
    } else if (!smashedObj) {
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.14);
      this.showCallout('¡YA BASTA!', '#1D4ED8', '¡FUA!');
    }
    this.emitHud(true);
  }

  // --- Input Listeners ---

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      if (this.phase === 'playing') {
        e.preventDefault();
      }
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' && !this.activeDialogue) {
        this.setPaused(true);
      } else if (this.phase === 'paused') {
        this.setPaused(false);
      }
      return;
    }

    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (code === 'KeyC' && !e.repeat && this.phase === 'playing' && !this.activeDialogue) {
      this.openEraComicRecap();
      return;
    }

    if (code === 'KeyR' && !e.repeat && this.phase === 'playing') {
      if (this.isFreeRoam) this.nextRadioStation();
      else this.toggleHistoricalAudio();
      return;
    }

    if ((code === 'KeyH' || code === 'KeyF') && this.phase === 'playing' && this.isDriving()) {
      if (e.repeat) return;
      if (code === 'KeyH') this.triggerVehicleHorn();
      else this.exitFreeRoamVehicle();
      return;
    }

    if ((code === 'KeyQ' || code === 'KeyE') && this.phase === 'playing' && !this.activeDialogue && this.isDriving()) {
      if (!e.repeat) {
        this.shiftVehicleGear(code === 'KeyQ' ? -1 : 1);
      }
      return;
    }

    if (code === 'KeyF' && !e.repeat && this.phase === 'playing' && this.isFreeRoam && !this.isDriving()) {
      if (this.boardNearbyVehicle()) return;
    }

    if (code === 'KeyH' && !e.repeat && this.phase === 'playing') {
      this.callbacks.onToggleSummary?.();
      return;
    }

    if (this.phase === 'playing' && !this.activeDialogue && !e.repeat) {
      if (code === 'Digit1') {
        this.triggerProtestAction(1);
        return;
      }
      if (code === 'Digit2') {
        this.triggerProtestAction(2);
        return;
      }
      if (code === 'Digit3') {
        this.triggerProtestAction(3);
        return;
      }
    }

    if (this.phase !== 'playing') return;

    if (!this.keysHeld.has(code)) {
      this.justPressed.add(code);
    }
    this.keysHeld.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysHeld.delete(code);
    if (code === 'Space' && this.pvy > 2.5) {
      this.pvy *= 0.48;
    }
  };

  private handleBlur = (): void => {
    this.clearInputs();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private handleCanvasClick = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (this.phase === 'playing' && !this.activeDialogue) {
      this.triggerInteractOrDenuncia();
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.mountEl.clientWidth || window.innerWidth);
    const height = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  // --- Main Loop (Software WebGL Safe via afterDraw) ---

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    }
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.65);

    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    }
    const timeScale = this.slowMoTimer > 0 ? 0.28 : 1.0;

    const simDt =
      this.phase === 'playing' &&
      !this.sceneLoading &&
      !this.activeDialogue &&
      !this.cutscene &&
      !this.photoMode &&
      this.hitstopTimer <= 0
        ? dt * timeScale
        : 0;

    if (this.cutscene && this.phase === 'playing' && !this.sceneLoading) {
      this.cutscene.timer -= dt;
      if (this.cutscene.kind === 'tiktok' || this.cutscene.kind === 'intro_dance') {
        if (this.leaderRig) {
          this.leaderRig.root.rotation.y = Math.sin(this.elapsed * 1.4) * 0.35;
          animateCharacterRig(this.leaderRig, dt, this.elapsed, 0, 0, { dancing: true, baseScale: 1.15 });
        }
        if (Math.random() < 0.22) {
          this.spawnParticleBurst(LEADER_POS.x + (Math.random() - 0.5) * 2, 2.2, LEADER_POS.z, 1, [0xf43f5e, 0x38bdf8, 0xfacc15], 2.5);
        }
      } else if (this.cutscene.kind === 'gol_2001') {
        // 2-shot TV celebration: 0..3.5s player running, 3.5..7.5s close-up pan on realistic cheering fans!
        const nextShot: 'player' | 'crowd' = this.cutscene.timer > 4.0 ? 'player' : 'crowd';
        if (nextShot !== this.cutscene.shot) {
          this.cutscene.shot = nextShot;
          this.cutscene.caption =
            nextShot === 'crowd' ? '¡EL ATAHUALPA EXPLOTA!' : '¡GOOOOOL! · 7 NOV 2001';
          this.emitHud(true);
        }

        // Animate realistic foreground fans jumping in the north stand
        for (let i = 0; i < this.celebrationFans.length; i++) {
          const fan = this.celebrationFans[i];
          animateCharacterRig(fan, dt, this.elapsed + i * 0.35, 0, 0, {
            cheering: true,
            baseScale: 1.02,
          });
        }

        if (nextShot === 'player') {
          const targetX = 12.5;
          const targetZ = -5.5;
          const dx = targetX - this.px;
          const dz = targetZ - this.pz;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.8) {
            this.px += (dx / dist) * 6.5 * dt;
            this.pz += (dz / dist) * 6.5 * dt;
            this.pFacing = Math.atan2(dx, dz);
          }
          this.playerRig.root.visible = true;
          this.playerRig.root.position.set(this.px, 0, this.pz);
          this.playerRig.root.rotation.y = this.pFacing;
          animateCharacterRig(this.playerRig, dt, this.elapsed, 7, this.elapsed * 14, {
            celebratingGoal: true,
            baseScale: 1.08,
          });
        }

        if (Math.random() < 0.72) {
          const cx = nextShot === 'crowd' ? (Math.random() - 0.5) * 18 : this.px + (Math.random() - 0.5) * 16;
          const cz = nextShot === 'crowd' ? -14.5 + (Math.random() - 0.5) * 5 : this.pz + (Math.random() - 0.5) * 16;
          this.spawnParticleBurst(cx, 7.2, cz, 2, [0xfacc15, 0x1d4ed8, 0xfacc15], 4.2);
        }
      }
      if (this.cutscene.timer <= 0) {
        this.skipCutscene();
      }
    }

    if (this.phase !== 'paused') {
      this.updateAmbientWorld(dt);
    }
    if (this.phase === 'shop') {
      if (this.previewUpgradeId === 'zapatos_marcha') {
        // Active running showcase + emerald speed sparks behind boots
        this.pFacing = 0.55 + Math.sin(this.elapsed * 0.9) * 0.35;
        this.playerRig.root.rotation.y = this.pFacing;
        animateCharacterRig(this.playerRig, dt, this.elapsed, 1.45, 0, { baseScale: 1.05 });
        if (Math.random() < 0.35) {
          this.spawnParticleBurst(
            this.px - Math.sin(this.pFacing) * 0.35,
            0.18,
            this.pz - Math.cos(this.pFacing) * 0.35,
            1,
            [0x4ade80, 0xfacc15],
            1.8,
          );
        }
      } else if (this.previewUpgradeId === 'megafono') {
        // Raising megaphone to shout + blue soundwave particles
        this.pFacing = -0.22 + Math.sin(this.elapsed * 0.8) * 0.25;
        this.playerRig.root.rotation.y = this.pFacing;
        animateCharacterRig(this.playerRig, dt, this.elapsed, 0, 0, { baseScale: 1.05 });
        this.playerRig.rightArm.rotation.x = -1.42 + Math.sin(this.elapsed * 9) * 0.08;
        this.playerRig.rightArm.rotation.z = -0.14;
        this.playerRig.headGroup.rotation.x = -0.08 + Math.sin(this.elapsed * 9) * 0.05;
        if (Math.random() < 0.22) {
          this.spawnParticleBurst(
            this.px + Math.sin(this.pFacing) * 0.45 + 0.15,
            1.52,
            this.pz + Math.cos(this.pFacing) * 0.45,
            1,
            [0x38bdf8, 0x93c5fd],
            2.4,
          );
        }
      } else if (this.previewUpgradeId === 'escudo_pueblo') {
        // Heroic Tricolor shield guard stance + golden aura sparkles
        this.pFacing = 0.38 + Math.sin(this.elapsed * 0.7) * 0.25;
        this.playerRig.root.rotation.y = this.pFacing;
        animateCharacterRig(this.playerRig, dt, this.elapsed, 0, 0, { baseScale: 1.05 });
        this.playerRig.leftArm.rotation.x = -1.05 + Math.sin(this.elapsed * 3.5) * 0.06;
        this.playerRig.leftArm.rotation.z = 0.24;
        if (Math.random() < 0.2) {
          const a = Math.random() * Math.PI * 2;
          this.spawnParticleBurst(
            this.px + Math.cos(a) * 0.55,
            0.35 + Math.random() * 1.1,
            this.pz + Math.sin(a) * 0.55,
            1,
            [0xfacc15, 0xef4444],
            1.4,
          );
        }
      } else if (this.previewUpgradeId === 'caja_cacerolas') {
        // Rhythmic cacerolazo pot-banging animation + golden musical sparks
        this.pFacing = 0.22 + Math.sin(this.elapsed * 0.7) * 0.22;
        this.playerRig.root.rotation.y = this.pFacing;
        animateCharacterRig(this.playerRig, dt, this.elapsed, 0, 0, { baseScale: 1.05 });
        this.playerRig.leftArm.rotation.x = -1.12;
        this.playerRig.leftArm.rotation.z = -0.18;
        this.playerRig.rightArm.rotation.x = -1.25 + Math.sin(this.elapsed * 15) * 0.34;
        this.playerRig.rightArm.rotation.z = 0.22;
        if (Math.random() < 0.25) {
          this.spawnParticleBurst(this.px, 1.35, this.pz + 0.32, 1, [0xfacc15, 0xf97316], 2.1);
        }
      } else {
        this.pFacing += dt * 0.65;
        this.playerRig.root.rotation.y = this.pFacing;
        animateCharacterRig(this.playerRig, dt, this.elapsed, 0, 0, { baseScale: 1.05 });
      }
    }
    this.updatePet(dt);

    if (simDt > 0) {
      if (this.foodStallCooldown > 0) this.foodStallCooldown = Math.max(0, this.foodStallCooldown - simDt);
      if (this.espumillaCooldown > 0) this.espumillaCooldown = Math.max(0, this.espumillaCooldown - simDt);
      if (this.espumillaBoostTimer > 0) this.espumillaBoostTimer = Math.max(0, this.espumillaBoostTimer - simDt);
      if (this.hydrantCooldown > 0) this.hydrantCooldown = Math.max(0, this.hydrantCooldown - simDt);
      if (this.hydrantSprayTimer > 0) this.hydrantSprayTimer = Math.max(0, this.hydrantSprayTimer - simDt);
      if (this.fireworksCooldown > 0) this.fireworksCooldown = Math.max(0, this.fireworksCooldown - simDt);
      if (this.fireworksDistractTimer > 0) this.fireworksDistractTimer = Math.max(0, this.fireworksDistractTimer - simDt);
      if (this.photographerCooldown > 0) this.photographerCooldown = Math.max(0, this.photographerCooldown - simDt);
      if (this.musiciansCooldown > 0) this.musiciansCooldown = Math.max(0, this.musiciansCooldown - simDt);
      if (this.petPetCooldown > 0) this.petPetCooldown = Math.max(0, this.petPetCooldown - simDt);
      if (this.petHappyTimer > 0) this.petHappyTimer = Math.max(0, this.petHappyTimer - simDt);
      if (this.fireworksShowTimer > 0) this.fireworksShowTimer = Math.max(0, this.fireworksShowTimer - simDt);
      if (this.crowdCheerTimer > 0) this.crowdCheerTimer = Math.max(0, this.crowdCheerTimer - simDt);
      this.stats.elapsedSeconds += simDt;
      if (this.speedBoostTimer > 0) {
        this.speedBoostTimer = Math.max(0, this.speedBoostTimer - simDt);
      }
      if (this.rainTimer > 0) {
        this.rainTimer = Math.max(0, this.rainTimer - simDt);
        if (this.rainTimer <= 0) {
          this.isRaining = false;
          this.audio.setRainAmbient(false);
        }
      }
      if (this.activeEventBanner) {
        this.activeEventBanner.timer -= simDt;
        if (this.activeEventBanner.timer <= 0) this.activeEventBanner = null;
      }
      if (this.stealthAlertRatio > 0) {
        this.stealthAlertRatio = Math.max(0, this.stealthAlertRatio - simDt * 0.28);
      }
      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - simDt);
        if (this.comboTimer <= 0) this.comboCount = 0;
      }
      if (this.timingGame) {
        const tg = this.timingGame;
        tg.cursor += tg.dir * tg.speed * simDt;
        if (tg.cursor >= 1) {
          tg.cursor = 1;
          tg.dir = -1;
        } else if (tg.cursor <= 0) {
          tg.cursor = 0;
          tg.dir = 1;
        }
        if (this.targetDist(tg.target.spec) > 4.2) {
          this.timingGame = null;
        }
      }
      this.updatePlayer(simDt);
      this.updateObjectives(simDt);
      this.updateSpecialModes(simDt);
      this.updateEcuavoley(simDt);
      this.updateSoccerAndRelic(simDt);
      this.updateRoleNpcsAndEvents(simDt);
      this.updateAllies(simDt);
      this.updateEnemies(simDt);
      this.updateProjectiles(simDt);
    } else if (this.phase === 'playing' && this.activeDialogue) {
      if (this.leaderRig) {
        animateCharacterRig(this.leaderRig, dt, this.elapsed, 0, 0, {
          talking: true,
          baseScale: 1.12,
        });
      }
      if (this.informantRig) {
        animateCharacterRig(this.informantRig, dt, this.elapsed, 0, 0, {
          talking: this.activeDialogue.title === this.getActiveEra().informantName,
          baseScale: 1.0,
        });
      }
    }

    this.updateParticles(dt);
    this.updateShockwave(dt);
    this.waterFx?.update(dt);
    this.updateCamera(dt);
    const cameraWater = this.waterSurfaceAt(this.camPos.x, this.camPos.z);
    if (cameraWater !== null && this.camera.position.y < cameraWater + 0.5) this.camera.position.y = cameraWater + 0.5;

    if (this.activeCallout) {
      this.activeCallout.timer -= dt;
      if (this.activeCallout.timer <= 0) {
        this.activeCallout = null;
        this.emitHud(true);
      }
    }

    this.justPressed.clear();

    // Adaptive FPS scaler in 'auto' mode so low-end Android phones stay smooth
    if (this.graphicsQuality === 'auto' && !this.isSoftwareGl && this.phase === 'playing' && !this.sceneLoading && rawDt < HITCH_SECONDS) {
      this.fpsAccum += rawDt;
      this.fpsFrames += 1;
      if (this.fpsAccum >= 1.5) {
        const avgFps = this.fpsFrames / this.fpsAccum;
        this.fpsAccum = 0;
        this.fpsFrames = 0;
        if (avgFps < 46) {
          this.lowFpsStrikes += 1;
          if (this.lowFpsStrikes >= 2) {
            this.renderer.setPixelRatio(0.92);
            this.setShadowsActive(false);
            this.handleResize();
            this.lowFpsStrikes = -99; // Done downgrading
          }
        } else {
          this.lowFpsStrikes = Math.max(0, this.lowFpsStrikes - 1);
        }
      }
    }

    this.hudAccumulator += dt;
    const hudInterval = this.timingGame ? 0.032 : 0.1;
    if (this.hudAccumulator >= hudInterval) {
      this.hudAccumulator = 0;
      this.emitHud(false);
    }

    if (this.photoMode && this.phase === 'playing') {
      const targetY = this.py + 1.35;
      const cx = this.px + Math.sin(this.photoYaw) * Math.cos(this.photoPitch) * this.photoDist;
      const cy = targetY + Math.sin(this.photoPitch) * this.photoDist;
      const cz = this.pz + Math.cos(this.photoYaw) * Math.cos(this.photoPitch) * this.photoDist;
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(this.px, targetY, this.pz);
    }

    syncCharacterSkeletons();
    if (!this.sceneLoading) this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  /** Keeps the shadow frustum centred on the player, snapped to shadow texels to avoid shimmer. */
  private followSun(): void {
    const texel = (this.keyLight.shadow.camera.right * 2) / this.keyLight.shadow.mapSize.x;
    const cx = Math.round(this.px / texel) * texel;
    const cz = Math.round(this.pz / texel) * texel;
    const cy = this.openWorld ? this.py : 0;
    this.keyLight.target.position.set(cx, cy, cz);
    this.keyLight.position.set(cx + SUN_OFFSET.x, cy + SUN_OFFSET.y, cz + SUN_OFFSET.z);
    this.keyLight.target.updateMatrixWorld();
  }

  private updateAmbientWorld(dt: number): void {
    const era = this.getActiveEra();
    if (era.isBlackoutEra && this.phase === 'playing' && !this.activeDialogue) {
      this.blackoutCycle += dt;
      const cyclePos = this.blackoutCycle % 12;
      const nextDark = cyclePos > 3.5 && cyclePos < 9.5;
      if (nextDark && !this.blackoutDark) {
        this.audio.playOnomatopoeia('apagon');
        this.showCallout('¡SE FUE LA LUZ!', '#F4C430', '¡BZZZT!');
      }
      this.blackoutDark = nextDark;
      const targetSun = this.blackoutDark ? 0.4 : era.sunIntensity * SUN_SCALE;
      this.keyLight.intensity += (targetSun - this.keyLight.intensity) * (1 - Math.exp(-5 * dt));
    } else {
      this.blackoutDark = false;
    }

    // A3 — Live Blackout Flashlight cone ahead of player!
    if (this.blackoutDark && this.phase === 'playing') {
      this.playerFlashlight.intensity = 6.2;
      this.playerFlashlight.position.set(this.px, 1.9, this.pz);
      this.blackoutLightTarget.position.set(
        this.px + Math.sin(this.pFacing) * 7.5,
        0.5,
        this.pz + Math.cos(this.pFacing) * 7.5,
      );
      this.blackoutLightTarget.updateMatrixWorld();
    } else {
      this.playerFlashlight.intensity = 0;
    }

    if (!this.openWorld) {
      this.followSun();
    }
    this.placeLandmarkTargets(era.venue);
    if (this.openWorld) {
      // Cinematic Slow-Motion on Mega-Ramp stunts
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
        dt *= 0.38;
      }
      // Progressive Day/Night cycle & regional weather in Open World (evaluated once per frame)
      this.openWorldHour = (this.openWorldHour + dt / 25) % 24;
      const region = this.openWorld.regionAt(this.px, this.pz);
      const dn = evaluateDayNight(this.openWorldHour, region, this.elapsed);
      this.dayNightSummary = {
        hour: dn.hour,
        clockText: dn.clockText,
        label: dn.label,
        weatherText: dn.weatherText,
        raining: dn.raining,
      };
      this.isRaining = dn.raining;

      const pSpeed = Math.hypot(this.pvx, this.pvz);
      const inMotorVehicle = this.isDriving() && this.freeRoamVehicle !== 'bike';
      this.openWorld.update(dt, this.elapsed, _v1.set(this.px, this.py, this.pz), this.pFacing, pSpeed, this.pvx, this.pvz, inMotorVehicle, this.isRaining);

      // 3D First-Person Interactive Cockpit Dashboard (live gauges, wipers, rain drops & Ecuador mirror charm)
      const hasCarCockpit =
        this.freeRoamVehicle === 'taxi' ||
        this.freeRoamVehicle === 'pickup' ||
        this.freeRoamVehicle === 'bus';
      const showCockpit =
        this.phase === 'playing' &&
        this.isDriving() &&
        hasCarCockpit &&
        this.cameraMode === 'first' &&
        !this.photoMode &&
        !this.cinematicCam &&
        !this.ridingMetro &&
        !this.ridingTrole;
      if (showCockpit && !this.cockpitInterior) {
        this.cockpitInterior = new CockpitInterior();
        this.camera.add(this.cockpitInterior.group);
        if (!this.camera.parent) this.scene.add(this.camera);
      }
      if (this.cockpitInterior) {
        const kbSteer =
          (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) -
          (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0);
        const effectiveSteer = clamp(kbSteer !== 0 ? kbSteer : -this.joyX, -1, 1);
        this.cockpitInput.speedMps = pSpeed;
        this.cockpitInput.gear = ambientDrivingAudio.getCurrentGear();
        this.cockpitInput.steerInput = effectiveSteer;
        this.cockpitInput.braking = this.vehicleBrake || this.keysHeld.has('Space');
        this.cockpitInput.nightFactor = this.activeEcuadorEvent === 'apagon' ? 1 : dn.nightFactor;
        this.cockpitInput.raining = this.isRaining;
        this.cockpitInput.visible = showCockpit;
        this.cockpitInterior.update(dt, this.elapsed, this.cockpitInput);
      }
      this.openWorld.chaos.update(dt, this.elapsed, this.px, this.pz, this.openWorldHour, {
        onDamaScare: () => {
          this.walletPlatica += 40;
          this.callbacks.onWalletChange(40);
          this.openWorld?.people.notifyCommotion(this.px, this.pz, 18);
          this.audio.playOnomatopoeia('sirena');
          this.showCallout('SOBREVIVISTE A LA DAMA TAPADA +$40', '#38BDF8');
          this.emitHud(true);
        },
        onDisasterSurvive: () => {
          this.walletPlatica += 120;
          this.callbacks.onWalletChange(120);
          this.audio.playPickup();
          this.showCallout('SOBREVIVISTE A LA ERUPCIÓN +$120', '#10B981');
          this.emitHud(true);
        },
      });

      // Mega-ramps removed per user request for grounded Ecuadorian realism

      // Party Mode (5934): keep nearby crowd dancing
      if (this.openWorld.chaos.cheats.partyMode) {
        this.partyPulse -= dt;
        if (this.partyPulse <= 0) {
          this.partyPulse = 2.4;
          this.openWorld.people.notifyEmote(this.px, this.pz);
        }
      }

      // Lunar Gravity (5931): soft floating air-time
      if (this.openWorld.chaos.cheats.lunarGravity && !this.grounded && this.pvy < 0) {
        this.pvy *= Math.exp(-2.4 * dt);
      }

      // Earthquake camera tremor during Cotopaxi Eruption
      if (this.openWorld.chaos.disasterTimer > 0) {
        this.cameraTrauma = Math.max(this.cameraTrauma, 0.45);
      }

      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(dn.skyColor);
      } else {
        this.scene.background = dn.skyColor.clone();
      }
      const fog = this.scene.fog as THREE.FogExp2;
      fog.color.copy(dn.fogColor);

      // Update TecniCar 593 Garage, Street Races & Night Streetlamps/Headlights
      this.openWorld.extras.update(
        dt,
        this.elapsed,
        this.openWorldHour,
        this.px,
        this.py,
        this.pz,
        this.pFacing,
        inMotorVehicle,
        (idx, total) => {
          this.audio.playPickup();
          const cp = this.openWorld?.extras.getNextCheckpointPos();
          if (cp) this.openWorld?.gps.setTarget(cp.x, cp.z, 0xfacc15);
          this.showCallout(`CHECKPOINT ${idx}/${total}`, '#38BDF8');
          this.emitHud(true);
        },
        (race, timeSec, isRecord) => {
          this.walletPlatica += race.reward;
          this.callbacks.onWalletChange(race.reward);
          this.openWorld?.gps.clear();
          this.audio.playStadiumHorn();
          this.spawnParticleBurst(this.px, this.py + 2, this.pz, 30, [0xfacc15, 0x38bdf8, 0x10b981], 6.0);
          this.showCallout(
            `${race.name.toUpperCase()} · ${timeSec.toFixed(1)}s ${isRecord ? '¡RÉCORD!' : ''} +$${race.reward}`,
            '#FACC15',
          );
          this.emitHud(true);
        },
      );

      // Update Bajada Extrema en Coches de Madera (Fiestas de Quito downhill race)
      if (this.openWorld.soapbox.isActive()) {
        this.openWorld.soapbox.update(dt, this.elapsed, this.px, this.pz, {
          onCheckpoint: (idx, total) => {
            this.audio.playPickup();
            const nextCp = this.openWorld?.soapbox.getNextCheckpoint();
            if (nextCp) this.openWorld?.gps.setTarget(nextCp.x, nextCp.z, 0xfacc15);
            this.showCallout(`BAJADA CP ${idx}/${total}`, '#FACC15');
            this.emitHud(true);
          },
          onPothole: () => {
            this.driveSpeed *= 0.62;
            this.pvy = 4.2;
            this.grounded = false;
            this.cameraTrauma = Math.max(this.cameraTrauma, 0.45);
            this.audio.playOnomatopoeia('chuta');
            this.spawnParticleBurst(this.px, this.py + 0.3, this.pz, 14, [0x78716c, 0xfacc15], 4.0);
            this.showCallout('¡BACHE QUITEÑO!', '#EF4444');
          },
          onBoost: () => {
            this.driveSpeed = Math.max(this.driveSpeed + 10, 26);
            this.audio.playDash();
            this.spawnParticleBurst(this.px, this.py + 0.4, this.pz, 20, [0xfacc15, 0xf97316, 0x38bdf8], 5.5);
            this.showCallout('¡TURBO FIESTAS DE QUITO!', '#FACC15');
          },
          onFinish: (res) => {
            this.walletPlatica += res.reward;
            this.callbacks.onWalletChange(res.reward);
            this.openWorld?.gps.clear();
            this.audio.playStadiumHorn();
            this.spawnParticleBurst(this.px, this.py + 2, this.pz, 34, [0xfacc15, 0xdc2626, 0x1d4ed8], 6.5);
            this.showCallout(
              `META COCHES DE MADERA · ${res.position}.º (${res.elapsedSec.toFixed(1)}s)${res.isRecord ? ' ¡RÉCORD!' : ''} +$${res.reward}`,
              '#FACC15',
            );
            this.emitHud(true);
          },
        });
      }

      // Terrain Drift Dust & Rain Splash Particles (plus wooden wheel sparks on Soapbox Kart!)
      this.dustCooldown = Math.max(0, this.dustCooldown - dt);
      if ((inMotorVehicle || this.freeRoamVehicle === 'kart') && pSpeed > 10 && this.grounded && this.dustCooldown <= 0) {
        this.dustCooldown = 0.14;
        const splashColor =
          this.freeRoamVehicle === 'kart'
            ? [0xfacc15, 0xf97316, 0xfef08a]
            : this.isRaining || region === 'costa'
              ? [0xbae6fd, 0xe0f2fe]
              : [0xd6b88e, 0xa88f6a];
        this.spawnParticleBurst(
          this.px - Math.sin(this.pFacing) * 1.8,
          this.py + 0.24,
          this.pz - Math.cos(this.pFacing) * 1.8,
          3,
          splashColor,
          1.9,
        );
      }

      // Seamless zero-teleport walk down/up the real Metro de Quito escalators & stairs!
      if (this.metroStairCooldown > 0) this.metroStairCooldown = Math.max(0, this.metroStairCooldown - dt);
      if (!this.ridingMetro && !this.ridingTrole && this.freeRoamVehicle === 'foot') {
        if (!this.inMetroStationId && this.metroStairCooldown <= 0) {
          const stairStation = this.openWorld.transit.findSurfaceStairwell(this.px, this.pz);
          if (stairStation) {
            // Engage underground ramp physics IN PLACE (no teleport — player walks naturally down every step!)
            this.inMetroStationId = stairStation.id;
            this.openWorld.activeMetroStationId = stairStation.id;
            this.openWorld.extras.cancelRace();
            this.openWorld.soapbox.cancel();
            this.showCallout(`BAJANDO A ${stairStation.name.toUpperCase()}`, '#38BDF8');
            this.emitHud(true);
          }
        } else if (this.inMetroStationId && this.openWorld.transit.isAtUndergroundExit(this.inMetroStationId, this.px, this.pz)) {
          // Player walked all the way back up the escalator onto street level (zero teleport!)
          this.inMetroStationId = null;
          this.openWorld.activeMetroStationId = null;
          this.metroStairCooldown = 0.6;
          this.emitHud(true);
        }
      }
      if (this.inMetroStationId && !this.ridingMetro) {
        this.interiorLight.color.setHex(0xe0f2fe);
        this.interiorLight.intensity = 4.6;
        this.interiorLight.distance = 44;
        this.interiorLight.position.set(this.px, this.py + 3.6, this.pz);
      }

      if (this.ridingMetro) {
        this.px = this.openWorld.transit.metroX;
        this.py = this.openWorld.transit.metroY + 1.35;
        this.pz = this.openWorld.transit.metroZ;
        this.pFacing = this.openWorld.transit.metroYaw;
        this.pvx = 0;
        this.pvz = 0;
        this.grounded = true;
        this.camera.position.set(this.px, this.py + 0.65, this.pz);
        this.camera.lookAt(
          this.px + Math.sin(this.pFacing + 0.28) * 14,
          this.py + 0.45,
          this.pz + Math.cos(this.pFacing + 0.28) * 14,
        );
      }

      // Ride inside the Articulated Trolebús cabin when boarded
      if (this.ridingTrole) {
        this.px = this.openWorld.transit.troleX;
        this.py = this.openWorld.transit.troleY + 0.72;
        this.pz = this.openWorld.transit.troleZ;
        this.pFacing = this.openWorld.transit.troleYaw;
        this.pvx = 0;
        this.pvz = 0;
        this.grounded = true;
      }

      // Cinematic Chase Camera override (sweeping low-angle film shots)
      if (this.cinematicCam) {
        const angle = this.pFacing + Math.PI * 0.72 + Math.sin(this.elapsed * 0.45) * 0.45;
        const dist = this.freeRoamVehicle === 'helicopter' ? 18 : 11.5;
        const height = this.freeRoamVehicle === 'helicopter' ? 5.5 : 3.2;
        this.camPos.lerp(
          _v2.set(this.px + Math.sin(angle) * dist, this.py + height, this.pz + Math.cos(angle) * dist),
          Math.min(1, dt * 4.5),
        );
        this.camLook.lerp(_v3.set(this.px, this.py + 1.4, this.pz), Math.min(1, dt * 6));
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
      }

      // Ride moving Andean Train or Chiva roof when standing on top
      const plat = this.openWorld.attractions.ridePlatformDelta(this.px, this.py, this.pz);
      if (plat && !this.isDriving()) {
        this.px += plat.dx * dt;
        this.pz += plat.dz * dt;
        this.py = plat.y;
        this.grounded = true;
      }

      // Active Ecuador calendar event countdown (Apagón / Carnaval / Año Viejo)
      if (this.ecuadorEventTimer > 0) {
        this.ecuadorEventTimer -= dt;
        if (this.ecuadorEventTimer <= 0) {
          this.activeEcuadorEvent = 'none';
          this.blackoutDark = false;
        }
      }
      const isApagon = this.activeEcuadorEvent === 'apagon';
      this.keyLight.intensity = isApagon ? 0.08 : dn.sunIntensity + this.lightningFlash * 2.8;
      this.hemiLight.intensity = isApagon ? 0.14 : dn.hemiIntensity + this.lightningFlash * 0.7;

      // Extreme Ecuadorian Weather: Amazonian thunderstorms (lightning + thunder) & Andean hail
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 5.5);
      if (dn.raining && (region === 'amazonia' || region === 'sierra')) {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = region === 'amazonia' ? 6 + Math.random() * 8 : 11 + Math.random() * 12;
          this.lightningFlash = 1.0;
          this.openWorld.atmosphere.triggerLightningFlash();
          ambientDrivingAudio.playThunder();
        }
        if (region === 'sierra' && Math.random() < 0.45) {
          this.spawnParticleBurst(
            this.px + (Math.random() - 0.5) * 18,
            this.py + 9,
            this.pz + (Math.random() - 0.5) * 18,
            2,
            [0xf8fafc, 0xe0f2fe],
            2.4,
          );
        }
      }
      this.openWorld.sky.update(this.px, this.pz, dn.hour, isApagon ? 1 : dn.nightFactor, dn.fogColor, dn.raining);
      this.openWorld.atmosphere.update(dt, dn, region, this.camera.position, this.openWorld.roadMesh, this.ridingMetro || this.inMetroStationId !== null);
      this.openWorld.atmosphere.updateSunShadow(this.keyLight, this.px, this.py, this.pz, dn);
      this.openWorld.urbanDetails.update(dt, this.elapsed, isApagon ? 1 : dn.nightFactor, dn.raining);
      setSettlementNightFactor(isApagon ? 0 : dn.nightFactor);
      const groundWaterY = this.openWorld.waterAt(this.px, this.pz);
      const groundSurf =
        groundWaterY !== null && this.py <= groundWaterY + 0.35
          ? 'water'
          : region === 'costa' || region === 'galapagos'
            ? surfaceAt(this.px, this.pz) === 'dirt'
              ? 'sand'
              : surfaceAt(this.px, this.pz)
            : surfaceAt(this.px, this.pz);
      this.openWorld.groundFx.update(dt, {
        x: this.px,
        y: this.py,
        z: this.pz,
        heading: this.pFacing,
        speed: pSpeed,
        grounded: this.grounded,
        inVehicle: this.isDriving(),
        surface: groundSurf,
        waterY: groundWaterY,
        raining: dn.raining,
      });
      this.openWorld.ocean.update(
        this.elapsed,
        dn,
        this.freeRoamVehicle === 'boat' ? this.px : 99999,
        this.freeRoamVehicle === 'boat' ? this.pz : 99999,
        this.freeRoamVehicle === 'boat' ? pSpeed : 0,
        fog.density,
      );
      this.openWorld.stalls.setNightFactor(isApagon ? 0 : dn.nightFactor);
      this.openWorld.traffic.setNightFactor(isApagon ? 1 : dn.nightFactor);
      if (this.playerVehicleBeams) {
        this.playerVehicleBeams.visible = dn.nightFactor > 0.35;
      }

      // Procedural engine RPM (4-gear), drift screech, Chapa siren & regional 3D soundscape
      const hardCorner = this.isDriving() && pSpeed > 10 && Math.abs(this.joyX) > 0.65;
      const skidIntensity =
        this.isDriving() && this.grounded && this.freeRoamVehicle !== 'helicopter' && this.freeRoamVehicle !== 'boat'
          ? Math.min(1, (this.vehicleBrake || this.keysHeld.has('Space') ? 0.9 : 0) + (hardCorner ? 0.65 : 0))
          : 0;
      ambientDrivingAudio.update({
        vehicle: this.freeRoamVehicle,
        speedMps: pSpeed,
        drifting: this.isDriving() && (this.vehicleBrake || this.keysHeld.has('Space')),
        skidIntensity,
        wantedStars: this.openWorld.wanted.getStars(),
        region,
        raining: dn.raining,
        elapsed: this.elapsed,
      });
      ambientDrivingAudio.updateEnvironment({
        region,
        raining: dn.raining,
        inVehicle: this.isDriving(),
        firstPerson: this.cameraMode === 'first',
        inSubway: this.ridingMetro || this.inMetroStationId !== null,
        speed: pSpeed,
        dt,
      });

      // Spin Helicopter rotor & handle vertical flight + Boat water wake
      if (this.freeRoamVehicle === 'helicopter' && this.playerBike) {
        const rotor = this.playerBike.getObjectByName('HELI_ROTOR');
        const ascend = this.vehicleGas || this.keysHeld.has('Space') || this.keysHeld.has('ShiftLeft');
        const descend = this.vehicleBrake || this.keysHeld.has('ControlLeft');
        const ground = this.openWorld.groundY(this.px, this.pz, this.py);
        const walk = this.openWorld.walkAt(this.px, this.pz);
        const rawRoof = walk && walk.covers(this.px, this.pz) ? walk.topAt(this.px, this.pz) : -Infinity;
        const floorY = Math.max(ground, Number.isFinite(rawRoof) ? rawRoof : -Infinity);
        const targetVy = ascend ? 14 : descend ? -12 : 0;
        // Smooth helicopter vertical lift/descent inertia (no instant vertical snapping)
        this.heliVy += (targetVy - this.heliVy) * (1 - Math.exp(-3.8 * dt));
        this.py = clamp(this.py + this.heliVy * dt, floorY + 0.15, ground + 95);
        this.pvy = 0;
        this.grounded = this.py <= floorY + 0.45;
        if (rotor) {
          const rpm = this.grounded && !ascend && pSpeed < 1 ? 8 : 26;
          rotor.rotation.y += dt * rpm;
        }
        // Realistic forward nose-tilt when flying fast
        const heliForwardPitch = clamp(pSpeed * 0.012, 0, 0.24);
        this.terrainSlopePitch = this.grounded ? 0 : heliForwardPitch;
      } else if (this.freeRoamVehicle === 'boat') {
        const waterY = this.openWorld.waterAt(this.px, this.pz);
        if (waterY !== null) {
          this.py = waterY - 0.12;
          this.grounded = true;
          if (pSpeed > 5 && Math.random() < 0.65) {
            this.spawnParticleBurst(
              this.px - Math.sin(this.driveHeading) * 2.4,
              waterY + 0.1,
              this.pz - Math.cos(this.driveHeading) * 2.4,
              2,
              [0xffffff, 0xbae6fd],
              2.2,
            );
          }
        } else {
          // Boats cannot drive on dry concrete!
          this.driveSpeed *= Math.exp(-5.5 * dt);
          this.pvx *= Math.exp(-5.5 * dt);
          this.pvz *= Math.exp(-5.5 * dt);
          if (this.vehicleGas && this.crashFxCooldown <= 0) {
            this.crashFxCooldown = 2.5;
            this.showCallout('LA LANCHA SOLO NAVEGA EN AGUA (COSTA / GALÁPAGOS)', '#38BDF8');
          }
        }
      }
      // Road dust / rain splash / damaged hood smoke while driving
      if (this.isDriving() && this.freeRoamVehicle !== 'helicopter' && this.freeRoamVehicle !== 'boat' && this.grounded) {
        if (pSpeed > 11 && Math.random() < (dn.raining ? 0.45 : 0.25)) {
          this.spawnParticleBurst(
            this.px - Math.sin(this.driveHeading) * 1.4,
            this.py + 0.18,
            this.pz - Math.cos(this.driveHeading) * 1.4,
            1,
            dn.raining ? [0xbae6fd, 0xe0f2fe] : [0xd6c7a9, 0xa89f8d],
            1.6,
          );
        }
        if (this.vehicleHealth < 55 && Math.random() < 0.28) {
          this.spawnParticleBurst(
            this.px + Math.sin(this.driveHeading) * 1.2,
            this.py + 1.05,
            this.pz + Math.cos(this.driveHeading) * 1.2,
            1,
            [0x475569, 0x94a3b8],
            1.2,
          );
        }
      }

      // Street Gig (Encargo) arrival check
      if (this.activeGig && this.activeGig.kind !== 'photo_quest') {
        const distGig = Math.hypot(this.activeGig.tx - this.px, this.activeGig.tz - this.pz);
        if (distGig < 26) {
          if (this.activeGig.kind === 'bus_route' && this.activeGig.stopsLeft > 1) {
            const nextStop =
              WORLD_VENUES.find((v) => {
                const d = Math.hypot(v.x - this.px, v.z - this.pz);
                return d > 160 && d < 900;
              }) ?? WORLD_VENUES[0];
            this.activeGig.stopsLeft = 1;
            this.activeGig.tx = nextStop.x;
            this.activeGig.tz = nextStop.z;
            this.activeGig.targetName = nextStop.name;
            this.activeGig.title = `Parada 2/2: ${nextStop.name}`;
            this.openWorld.gps.setTarget(nextStop.x, nextStop.z, 0x38bdf8);
            this.audio.playPickup();
            this.showCallout(`PASAJEROS ARRIBA · SIGUIENTE: ${nextStop.name.toUpperCase()}`, '#38BDF8');
            this.emitHud(true);
          } else {
            const reward = this.activeGig.reward;
            const targetName = this.activeGig.targetName;
            this.activeGig = null;
            this.openWorld.gps.clear();
            this.walletPlatica += reward;
            this.stats.platica += reward;
            this.callbacks.onWalletChange(reward);
            this.audio.playPickup();
            this.spawnParticleBurst(this.px, this.py + 1.5, this.pz, 22, [0x10b981, 0xfacc15], 4.5);
            this.showCallout(`¡ENCARGO COMPLETADO EN ${targetName.toUpperCase()}! +$${reward}`, '#10B981');
            this.emitHud(true);
          }
        }
      }
    } else {
      this.landmarkNpcs.update(era.venue, dt, this.elapsed, _v1.set(this.px, this.py, this.pz), this.eraActorsGroup, this.shadowTex, () => [
        ...this.objectives.map((o) => o.spec),
        ...this.relayWaypoints,
        LEADER_POS,
        INFORMANT_POS,
      ]);
    }
    this.world.updateAmbient(this.elapsed, this.blackoutDark, this.isRaining, this.goalScored2001);

    if (this.leaderRig && !this.activeDialogue) {
      animateCharacterRig(this.leaderRig, dt, this.elapsed, 0, 0, {
        talking: false,
        baseScale: 1.12,
      });
    }
    if (this.informantRig && !this.activeDialogue) {
      animateCharacterRig(this.informantRig, dt, this.elapsed, 0, 0, {
        talking: false,
        cheering: this.crowdCheerTimer > 0,
        baseScale: 1.0,
      });
    }
    if (this.leaderMarker) {
      const allDone = this.objectives.every((o) => o.collected);
      this.leaderMarker.position.y = 2.95 + Math.sin(this.elapsed * 3.8) * 0.18;
      this.leaderMarker.rotation.y += dt * 2.4;
      const mat = this.leaderMarker.material as THREE.MeshStandardMaterial;
      mat.color.setHex(allDone ? 0x22c55e : 0xf4c430);
      mat.emissive.setHex(allDone ? 0x22c55e : 0xf4c430);
    }

    // 3.1 Update Plaza Pigeons (peck peacefully, burst into flight when player runs near!)
    for (const p of this.pigeons) {
      p.phase += dt * (p.flying ? 18 : 5);
      const dist = Math.hypot(this.px - p.x, this.pz - p.z);
      if (!p.flying && dist < 3.6) {
        p.flying = true;
        const away = Math.atan2(p.x - this.px, p.z - this.pz) + (Math.random() - 0.5) * 0.9;
        p.vx = Math.sin(away) * (4.2 + Math.random() * 2.0);
        p.vz = Math.cos(away) * (4.2 + Math.random() * 2.0);
        p.vy = 2.8 + Math.random() * 1.4;
      }
      if (p.flying) {
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.y += p.vy * dt;
        p.vy -= 2.4 * dt;
        const flap = Math.sin(p.phase) * 0.85;
        p.rig.wingL.rotation.z = flap;
        p.rig.wingR.rotation.z = -flap;
        p.rig.wingL.scale.x = 1;
        p.rig.wingR.scale.x = 1;
        p.rig.root.rotation.y = Math.atan2(p.vx, p.vz);
        if (p.y <= 0 && p.vy < 0) {
          p.y = 0;
          p.vy = 0;
          p.vx = 0;
          p.vz = 0;
          p.flying = false;
          p.x = clamp(p.x, -16, 16);
          p.z = clamp(p.z, 3, 17);
        }
      } else {
        p.rig.wingL.rotation.z = 0;
        p.rig.wingR.rotation.z = 0;
        p.rig.wingL.scale.x = 0.28;
        p.rig.wingR.scale.x = 0.28;
        // Cute pecking bob
        p.rig.root.rotation.x = Math.max(0, Math.sin(p.phase) - 0.65) * 0.7;
      }
      p.rig.root.position.set(p.x, p.y, p.z);
    }

    // 1.2 Animate Street Photographer looking toward player
    if (this.photographerRig) {
      this.photographerRig.root.rotation.y = Math.atan2(
        this.px - this.photographerRig.root.position.x,
        this.pz - this.photographerRig.root.position.z,
      );
      animateCharacterRig(this.photographerRig, dt, this.elapsed, 0, 0, { baseScale: 0.96 });
    }

    // 1.4 Animate Street Musicians strumming guitars (extra lively during FP cutscene!)
    const musicBoost = this.cutscene?.kind === 'musicos_fp' ? 1.8 : 1.0;
    for (let m = 0; m < this.musicianRigs.length; m++) {
      const mr = this.musicianRigs[m];
      animateCharacterRig(mr, dt, this.elapsed, 0, 0, { baseScale: 0.98 });
      mr.leftArm.rotation.x = -0.95;
      mr.leftArm.rotation.z = -0.25;
      mr.rightArm.rotation.x = -0.9 + Math.sin(this.elapsed * 11 * musicBoost + m) * 0.32;
      mr.bodyPivot.rotation.z = Math.sin(this.elapsed * 3.5 * musicBoost + m) * 0.08;
    }
    if (this.cutscene?.kind === 'musicos_fp' && Math.random() < 0.45) {
      this.spawnParticleBurst(this.musiciansPos.x + (Math.random() - 0.5) * 1.4, 1.9, this.musiciansPos.z, 1, [0xfacc15, 0x38bdf8, 0xf472b6], 2.5);
    }

    // 2.3 Hydrant water spray & Camaretas firework sparks
    if (this.hydrantSprayTimer > 0 && Math.random() < 0.75) {
      this.spawnParticleBurst(this.hydrantPos.x, 1.0, this.hydrantPos.z, 3, [0x38bdf8, 0xbae6fd, 0xffffff], 5.2);
    }
    if (this.fireworksDistractTimer > 0 && Math.random() < 0.55) {
      this.spawnParticleBurst(this.fireworksPos.x, 2.2 + Math.random() * 2.5, this.fireworksPos.z, 4, [0xfacc15, 0x1d4ed8, 0xdc2626], 6.5);
    }

    // 1.1 Update Hovering Surveillance Drone
    if (this.droneActor && this.droneActor.alive) {
      this.droneActor.angle += dt * 0.65;
      this.droneActor.x = Math.cos(this.droneActor.angle) * 7.2;
      this.droneActor.z = 5.5 + Math.sin(this.droneActor.angle * 1.4) * 5.2;
      const y = 2.75 + Math.sin(this.elapsed * 3.5) * 0.22;
      this.droneActor.rig.root.position.set(this.droneActor.x, y, this.droneActor.z);
      this.droneActor.rig.root.rotation.y = -this.droneActor.angle;
      for (const r of this.droneActor.rig.rotors) r.rotation.y += dt * 32;
      if (
        this.phase === 'playing' &&
        Math.hypot(this.px - this.droneActor.x, this.pz - this.droneActor.z) < 1.9
      ) {
        this.stealthAlertRatio = clamp(this.stealthAlertRatio + dt * 0.9, 0, 1);
      }
    }

    // 2.1 Aerial Tricolor Victory Fireworks Show!
    if (this.fireworksShowTimer > 0 && Math.random() < 0.18) {
      const fx = this.px + (Math.random() - 0.5) * 18;
      const fy = 6.5 + Math.random() * 5.5;
      const fz = this.pz - 6 + (Math.random() - 0.5) * 12;
      this.spawnParticleBurst(fx, fy, fz, 26, [0xfacc15, 0x1d4ed8, 0xdc2626, 0xffffff], 8.2);
      this.audio.playPickup();
    }

    // 1.3 Update Floating 3D Damage & Coin Numbers
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.sprite.position.y += ft.vy * dt;
      ft.sprite.material.opacity = clamp(ft.life / ft.maxLife, 0, 1);
      if (ft.life <= 0) {
        this.scene.remove(ft.sprite);
        ft.sprite.material.map?.dispose();
        ft.sprite.material.dispose();
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private updatePlayer(dt: number): void {
    const mods = getPlayerUpgradeModifiers(this.unlockedUpgrades);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.denunciaCooldown = Math.max(0, this.denunciaCooldown - dt);
    this.marchCooldown = Math.max(0, this.marchCooldown - dt);
    this.megaCooldown = Math.max(0, this.megaCooldown - dt);
    this.healCooldown = Math.max(0, this.healCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    let ix = this.joyX;
    let iz = this.joyY;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iz -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iz += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;

    // Optional Q/E-like yaw turning with ArrowLeft/Right on keyboard when in 1st person
    if (this.cameraMode === 'first') {
      if (this.keysHeld.has('KeyQ')) this.rotateFirstPerson(-260 * dt, 0);
      if (this.keysHeld.has('KeyZ')) this.rotateFirstPerson(260 * dt, 0);
      // Transform input vector relative to first-person yaw
      const sinY = Math.sin(this.fpYaw);
      const cosY = Math.cos(this.fpYaw);
      const forward = -iz;
      const right = ix;
      ix = forward * sinY - right * cosY;
      iz = forward * cosY + right * sinY;
    } else {
      // Transform joystick input relative to the live camera's forward/right axes
      const camYaw = Math.atan2(this.camLook.x - this.camPos.x, this.camLook.z - this.camPos.z);
      const sinY = Math.sin(camYaw);
      const cosY = Math.cos(camYaw);
      const forward = -iz;
      const right = ix;
      ix = forward * sinY - right * cosY;
      iz = forward * cosY + right * sinY;
    }

    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }

    const driving = this.isDriving();
    if (this.openWorld) this.openWorld.dry = driving;
    const surface = this.waterSurfaceAt(this.px, this.pz);
    const depth = surface === null || driving ? 0 : surface - this.py;
    const swimming = depth > SWIM_FROM;
    const wading = !swimming && depth > WADE_FROM;

    if (driving || swimming) {
      this.jumpBufferTimer = 0;
    } else if (this.justPressed.has('Space')) {
      this.jumpBufferTimer = 0.13;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.grounded) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.pvy = this.espumillaBoostTimer > 0 ? 12.2 : 9.4;
      this.grounded = false;
      this.airJumpsLeft = 1;
      this.gliding = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.playerRig.scaleX = 0.84;
      this.playerRig.scaleY = 1.2;
      this.playerRig.scaleZ = 0.84;
      this.audio.playJump();
      this.spawnParticleBurst(this.px, this.py + 0.15, this.pz, 6, [0xe4dac6, 0xffffff], 2.5);
    } else if (!driving && !swimming && this.justPressed.has('Space') && !this.grounded && this.airJumpsLeft > 0) {
      // A1 — Double Jump + Open Andean Poncho Glide!
      this.airJumpsLeft = 0;
      this.gliding = true;
      this.pvy = 8.6;
      this.jumpBufferTimer = 0;
      this.playerRig.scaleX = 0.9;
      this.playerRig.scaleY = 1.15;
      this.playerRig.scaleZ = 0.9;
      this.audio.playDash();
      this.spawnParticleBurst(this.px, this.py + 0.6, this.pz, 14, [0xfacc15, 0x1d4ed8, 0xdc2626], 4.2);
      this.showCallout('¡PLANEO ANDINO!', '#38BDF8');
    }

    if (swimming || wading) this.dashTimer = 0;

    if (
      !driving &&
      !swimming &&
      !wading &&
      (this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight')) &&
      this.dashCooldown <= 0
    ) {
      this.dashTimer = 0.2;
      const passive = getSkinPassive(this.selectedSkinId);
      this.dashCooldown = 1.15 * mods.dashCooldownMult * passive.dashCdMult;
      this.invulnTimer = Math.max(this.invulnTimer, 0.28);
      const dx = len > 0 ? ix / Math.min(1, len) : Math.sin(this.pFacing);
      const dz = len > 0 ? iz / Math.min(1, len) : Math.cos(this.pFacing);
      // A3 — Rain slippery hydro-slide dash (+32% speed + water splash!)
      const dashSpd = this.isRaining ? 24.4 : 18.5;
      this.pvx = dx * dashSpd;
      this.pvz = dz * dashSpd;
      this.playerRig.scaleX = 0.82;
      this.playerRig.scaleY = 0.92;
      this.playerRig.scaleZ = 1.25;
      this.audio.playDash();
      this.spawnParticleBurst(
        this.px,
        0.5,
        this.pz,
        this.isRaining ? 14 : 8,
        this.isRaining ? [0x38bdf8, 0xbae6fd, 0xffffff] : [0xf4c430, 0x1d4ed8, 0xd62828],
        this.isRaining ? 5.2 : 3.8,
      );

      // 2.1 Perfect Dodge («¡PILAS!») when dashing right next to an active enemy!
      for (const en of this.enemies) {
        if (en.state !== 'stunned' && Math.hypot(en.x - this.px, en.z - this.pz) < 3.4) {
          this.slowMoTimer = 0.32;
          this.dashCooldown = 0;
          en.state = 'stunned';
          en.stateTimer = 3.2;
          en.hasToken = false;
          triggerCharacterHitFlash(en.rig, 0.16);
          this.spawnParticleBurst(en.x, 1.5, en.z, 18, [0xfacc15, 0x38bdf8, 0xffffff], 6.0);
          this.audio.playPickup();
          void hapticTap('heavy');
          this.triggerCrowdCheer();
          this.showCallout('¡PILAS! ESQUIVE PERFECTO', '#FACC15', '¡ZAS!');
          break;
        }
      }
    }

    if (this.justPressed.has('KeyE')) {
      this.triggerInteractOrDenuncia();
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
    } else if (driving) {
      const passive = getSkinPassive(this.selectedSkinId);
      this.updateDrive(dt, ix, iz, Math.min(1, len), 8.4 * mods.moveSpeedMult * passive.speedMult);
    } else {
      const boostMult =
        (this.speedBoostTimer > 0 ? 1.42 : 1.0) *
        (this.espumillaBoostTimer > 0 ? 1.35 : 1.0);
      const dailyMult = this.dailyModifier === 'double_speed' ? 1.38 : 1.0;
      const racePenalty = (this.raceSlowTimer > 0 ? 0.52 : 1.0) * (this.raceOffTrack ? 0.58 : 1.0);
      const passive = getSkinPassive(this.selectedSkinId);
      const waterPenalty = swimming ? 0.45 : wading ? 0.65 : 1;
      const moveSpeed = 8.4 * mods.moveSpeedMult * passive.speedMult * boostMult * dailyMult * racePenalty * waterPenalty;
      const targetVx = ix * moveSpeed;
      const targetVz = iz * moveSpeed;
      const accel = 1 - Math.exp(-15 * dt);
      this.pvx += (targetVx - this.pvx) * accel;
      this.pvz += (targetVz - this.pvz) * accel;
      if (this.espumillaBoostTimer > 0 && Math.random() < 0.35) {
        this.spawnParticleBurst(this.px, 0.35, this.pz, 1, [0xf472b6, 0xfacc15], 2.0);
      }
    }

    if (!this.grounded || this.pvy > 0) {
      this.pvy -= 26.5 * dt;
      // A1 — Cushioned glide fall while Poncho is open!
      if (this.gliding && this.pvy < -2.35 && !this.groundSlamActive) {
        this.pvy = -2.35;
      }
      const prevPy = this.py;
      this.py += this.pvy * dt;
      const landY = this.getGroundY(this.px, this.pz, prevPy);
      if (this.py <= landY) {
        this.py = landY;
        this.pvy = 0;
        this.grounded = true;
        this.airJumpsLeft = 1;
        this.gliding = false;
        if (this.glidePonchoRig) this.glidePonchoRig.root.visible = false;
        this.playerRig.scaleX = 1.22;
        this.playerRig.scaleY = 0.78;
        this.playerRig.scaleZ = 1.22;
        this.audio.playLand();

        // 2.4 Ground Slam shockwave on impact!
        if (this.groundSlamActive) {
          this.groundSlamActive = false;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
          this.shockwaveTimer = 0.42;
          this.shockwaveMaxScale = 7.2;
          this.shockwaveRing.position.set(this.px, 0.12, this.pz);
          this.audio.playOnomatopoeia('boom');
          void hapticTap('heavy');
          this.spawnParticleBurst(this.px, 0.3, this.pz, 26, [0xfacc15, 0x38bdf8, 0xffffff], 7.4);
          let slamHits = 0;
          for (const en of [...this.enemies]) {
            if (Math.hypot(en.x - this.px, en.z - this.pz) <= 6.2) {
              slamHits += 1;
              this.damageEnemy(en, 2, en.x - this.px, en.z - this.pz, 2.4, true);
            }
          }
          if (slamHits > 0) {
            this.addCombo(slamHits);
            this.registerWaveStuns(slamHits);
            this.triggerCrowdCheer();
          }
          this.showCallout('¡PISOTÓN CRIOLLO!', '#FACC15', '¡BOOM!');
        }
      }
    }

    const venue = this.getActiveEra().venue;
    const walk = getLandmarkWalk(venue);
    let resolved: { x: number; z: number };
    if (this.openWorld && driving) {
      resolved = this.moveVehicle(dt);
    } else if (this.openWorld) {
      resolved = this.openWorld.move(this.px, this.pz, this.py, this.px + this.pvx * dt, this.pz + this.pvz * dt, this.grounded ? LANDMARK_STEP : 0.05);
    } else if (walk) {
      resolved = this.resolveLandmarkMove(walk, venue, this.px + this.pvx * dt, this.pz + this.pvz * dt);
    } else {
      resolved = resolvePlazaPosition(this.px + this.pvx * dt, this.pz + this.pvz * dt, 0.65, venue, undefined, true);
    }
    const movedDist = Math.hypot(resolved.x - this.px, resolved.z - this.pz);
    this.px = resolved.x;
    this.pz = resolved.z;
    if (this.openWorld && this.grounded && this.pvy <= 0) {
      const g = this.openWorld.standAt(this.px, this.pz, this.py, LANDMARK_STEP);
      if (g !== null && g >= this.py - LANDMARK_STEP_DOWN) this.py = g;
      else if (g !== null) this.grounded = false;
    } else if (walk && this.grounded && this.pvy <= 0) {
      // Follow stairs, ramps and terraces; walk off a ledge → start falling.
      const g = this.landmarkStandY(walk, this.px, this.pz, this.py, LANDMARK_STEP);
      if (g !== null && g >= this.py - LANDMARK_STEP_DOWN) this.py = g;
      else this.grounded = false;
    } else if (VENUE_WATER[venue] && this.grounded && this.pvy <= 0) {
      this.py = 0 - venueWaterDepth(venue, this.px, this.pz);
    }

    const hSpeed = Math.hypot(this.pvx, this.pvz);
    if (this.cameraMode === 'first') {
      this.pFacing = this.fpYaw;
    } else if (driving) {
      this.pFacing = this.driveHeading;
    } else if (len > 0 || hSpeed > 0.65) {
      const steering = len > 0 && this.dashTimer <= 0;
      const targetAngle = Math.atan2(steering ? ix : this.pvx, steering ? iz : this.pvz);
      let diff = targetAngle - this.pFacing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pFacing += diff * (1 - Math.exp(-14 * dt));
    }

    this.walkPhase += movedDist * 3.1;
    // Animate from the distance actually covered, so pushing into a wall eases
    // back to the idle pose instead of freezing mid-stride.
    const coveredSpeed = dt > 0 ? Math.min(hSpeed, movedDist / dt) : 0;
    this.playerAnimSpeed += (coveredSpeed - this.playerAnimSpeed) * (1 - Math.exp(-12 * dt));
    const rideKind = this.playerBike?.userData.kind as RideKind | undefined;
    this.playerRig.root.position.set(this.px, this.playerBike ? this.py + 0.35 : this.py, this.pz);
    this.playerRig.root.rotation.y = this.pFacing;
    if (this.playerBike) {
      let dYaw = this.pFacing - this.prevPlayerFacing;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      const leanScale = rideKind === 'kart' ? 0.25 : 1;
      const targetLean = clamp((-dYaw / Math.max(0.016, dt)) * 0.11, -0.34, 0.34) * leanScale;
      this.bikeLean += (targetLean - this.bikeLean) * (1 - Math.exp(-10 * dt));
      const hSpd = Math.hypot(this.pvx, this.pvz);
      const { wFront, wBack, wheels, crank, pedals, steering, tailMat } = this.playerBike.userData as {
        wFront?: THREE.Object3D;
        wBack?: THREE.Object3D;
        wheels?: THREE.Object3D[];
        crank?: THREE.Object3D;
        pedals?: THREE.Object3D[];
        steering?: THREE.Object3D;
        tailMat?: THREE.MeshBasicMaterial;
      };
      const ride = this.rideState;
      const turbo = driving && (this.vehicleGas || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight'));
      const braking = driving && (this.vehicleBrake || this.keysHeld.has('Space'));
      if (tailMat) {
        tailMat.color.setHex(braking ? 0xff1e1e : 0x7f1d1d);
      }
      const targetPitch = this.terrainSlopePitch + (braking && hSpd > 2 ? -0.065 : turbo && hSpd > 3 ? 0.045 : 0);
      this.vehiclePitch += (targetPitch - this.vehiclePitch) * (1 - Math.exp(-8 * dt));
      if (braking && hSpd > 8 && this.grounded && this.freeRoamVehicle !== 'bike' && this.freeRoamVehicle !== 'helicopter' && this.freeRoamVehicle !== 'boat') {
        this.spawnSkidMark(this.px, this.py, this.pz, this.pFacing);
      }
      const pedaling = !braking && hSpd > 0.6 && (!driving || turbo || len > 0.05);
      if (pedaling) ride.crank = (ride.crank + Math.min(13, hSpd * 0.7) * dt) % (Math.PI * 2);
      else ride.crank += Math.sin(Math.PI / 2 - ride.crank) * Math.min(1, 5 * dt);
      const steer = clamp(dYaw / Math.max(0.016, dt) / 2.5, -1, 1);
      ride.steer += (steer - ride.steer) * (1 - Math.exp(-9 * dt));
      ride.speed = hSpd;
      ride.travel += movedDist;
      ride.elapsed = this.elapsed;
      ride.standing = turbo && !braking && hSpd > 0.6;
      if (crank && pedals) {
        crank.rotation.x = ride.crank;
        for (const pedal of pedals) pedal.rotation.x = -ride.crank;
      }
      if (steering) steering.rotation.z = -ride.steer * 0.7;
      if (hSpd > 0.2) {
        const spin = (hSpd * dt) / 0.36;
        if (wFront && wBack) {
          wFront.rotation.x += spin;
          wBack.rotation.x += spin;
        }
        if (wheels && wheels.length > 0) {
          for (const w of wheels) w.rotation.x += spin * 1.4;
        }
      }
      let suspBounceY = 0;
      let suspRoll = 0;
      let suspPitch = 0;
      if (this.openWorld && driving && this.freeRoamVehicle !== 'bike') {
        const vehSurface =
          this.freeRoamVehicle === 'helicopter' && !this.grounded
            ? 'air'
            : this.freeRoamVehicle === 'boat'
              ? 'water'
              : surfaceAt(this.px, this.pz);
        const kbSteer =
          (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) -
          (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0);
        const effectiveSteer = clamp(kbSteer !== 0 ? kbSteer : -this.joyX, -1, 1);
        const susp = this.openWorld.vehicleFx.update(dt, {
          x: this.px,
          y: this.py,
          z: this.pz,
          heading: this.pFacing,
          speed: hSpd,
          steerInput: effectiveSteer,
          throttleInput: turbo ? 1 : 0,
          braking,
          surface: vehSurface,
          raining: this.isRaining,
          active: true,
        });
        suspBounceY = susp.bounceY;
        suspRoll = this.freeRoamVehicle === 'helicopter' ? 0 : susp.rollRad;
        suspPitch = this.freeRoamVehicle === 'helicopter' ? 0 : susp.pitchRad;
      } else if (this.openWorld) {
        this.openWorld.vehicleFx.update(dt, {
          x: this.px,
          y: this.py,
          z: this.pz,
          heading: this.pFacing,
          speed: 0,
          steerInput: 0,
          throttleInput: 0,
          braking: false,
          surface: 'asphalt',
          raining: this.isRaining,
          active: false,
        });
      }
      this.playerBike.position.set(this.px, this.py + suspBounceY, this.pz);
      this.playerBike.rotation.y = this.pFacing;
      this.playerBike.rotation.x = this.vehiclePitch + suspPitch;
      this.playerBike.rotation.z = this.bikeLean + suspRoll;
      this.playerRig.root.rotation.z = this.bikeLean * 0.85;
      if (rideKind) poseRiderRig(this.playerRig, rideKind, this.playerBike, ride);
      if (
        this.freeRoamVehicle === 'taxi' ||
        this.freeRoamVehicle === 'pickup' ||
        this.freeRoamVehicle === 'bus' ||
        this.freeRoamVehicle === 'helicopter' ||
        this.freeRoamVehicle === 'boat'
      ) {
        // Seat driver realistically inside the left driver seat with hands forward on steering wheel
        const seatY = this.freeRoamVehicle === 'bus' ? 0.88 : this.freeRoamVehicle === 'pickup' ? 0.46 : 0.36;
        const sideOffset = this.freeRoamVehicle === 'boat' || this.freeRoamVehicle === 'helicopter' ? 0 : -0.34;
        this.playerRig.root.position.set(
          this.px + Math.cos(this.pFacing) * sideOffset,
          this.py + seatY,
          this.pz - Math.sin(this.pFacing) * sideOffset,
        );
      }
      this.playerBike.visible = this.cameraMode !== 'first' || this.phase !== 'playing';
    } else {
      this.playerRig.root.rotation.z = 0;
      if (this.openWorld) {
        this.openWorld.vehicleFx.update(dt, {
          x: this.px,
          y: this.py,
          z: this.pz,
          heading: this.pFacing,
          speed: 0,
          steerInput: 0,
          throttleInput: 0,
          braking: false,
          surface: 'asphalt',
          raining: this.isRaining,
          active: false,
        });
      }
    }
    this.prevPlayerFacing = this.pFacing;
    const lift = this.openWorld ? Math.max(0, this.py - this.openWorld.groundY(this.px, this.pz, this.py)) : this.py;
    this.playerRig.shadowMesh.position.y = 0.018 - lift;
    this.playerRig.shadowMesh.scale.setScalar(clamp(1 - lift * 0.14, 0.45, 1.05));

    if (this.quickEmoteTimer > 0) {
      this.quickEmoteTimer -= dt;
      if (this.quickEmoteTimer <= 0) {
        this.quickEmote = null;
        if (this.handFlagMesh) {
          this.handFlagMesh.parent?.remove(this.handFlagMesh);
          this.handFlagMesh = null;
        }
      }
    }

    const pose = this.isFreeRoam ? this.postcardPose : null;
    const emote = this.quickEmoteTimer > 0 ? this.quickEmote : null;
    if (!rideKind) {
      animateCharacterRig(this.playerRig, dt, this.elapsed, this.playerAnimSpeed, this.walkPhase, {
        swimming,
        wading,
        inAir: !this.grounded && !swimming,
        dashing: this.dashTimer > 0,
        cheering: pose === 'saludo' || pose === 'guitarra' || emote === 'saludo' || emote === 'bandera' || emote === 'carioca',
        celebratingGoal: pose === 'gol' || emote === 'gol' || emote === 'diablada',
        dancing: pose === 'baile' || emote === 'baile' || emote === 'marimba' || emote === 'salsa',
        baseScale: 1.05,
      });
    }
    this.updateWaterEffects(dt, swimming, wading);

    if (emote === 'bandera' && this.handFlagMesh) {
      this.playerRig.rightArm.rotation.x = -2.45 + Math.sin(this.elapsed * 9) * 0.14;
      this.handFlagMesh.rotation.y = Math.sin(this.elapsed * 12) * 0.28;
    }

    // A1 — Animate open fluttering Andean Poncho & condor arms while gliding!
    if (this.glidePonchoRig) {
      const showGlide = this.gliding && !this.grounded && !this.groundSlamActive;
      this.glidePonchoRig.root.visible = showGlide;
      if (showGlide) {
        const flutter = Math.sin(this.elapsed * 18) * 0.18;
        this.glidePonchoRig.wingL.rotation.z = 0.22 + flutter;
        this.glidePonchoRig.wingR.rotation.z = -0.22 - flutter;
        this.glidePonchoRig.tail.rotation.x = 0.28 + Math.cos(this.elapsed * 14) * 0.14;
        this.playerRig.leftArm.rotation.z = -1.05;
        this.playerRig.rightArm.rotation.z = 1.05;
        this.playerRig.leftArm.rotation.x = -0.25;
        this.playerRig.rightArm.rotation.x = -0.25;
        if (Math.random() < 0.3) {
          this.spawnParticleBurst(this.px, this.py + 1.0, this.pz, 1, [0xfacc15, 0x38bdf8], 1.6);
        }
      }
    }
  }

  private waterSurfaceAt(x: number, z: number): number | null {
    if (this.openWorld) return this.openWorld.waterAt(x, z);
    const venue = this.getActiveEra().venue;
    const lake = getLandmarkWalk(venue)?.waterAt(x, z) ?? null;
    if (lake !== null) return lake;
    return venueWaterDepth(venue, x, z) > 0 ? VENUE_SURFACE : null;
  }

  private updateWaterEffects(dt: number, swimming: boolean, wading: boolean): void {
    const surface = this.waterSurfaceAt(this.px, this.pz);
    const depth = surface === null || this.isDriving() ? 0 : surface - this.py;
    this.playerRig.shadowMesh.visible = depth <= WADE_FROM;
    if (swimming) this.playerRig.root.position.y += Math.sin(this.elapsed * 2.8) * 0.05;
    const previous = this.waterDepth;
    this.waterDepth = depth;
    this.splashTimer -= dt;
    if (surface === null || depth <= 0.05) return;
    if (previous <= 0.05 && !this.grounded) {
      this.spawnParticleBurst(this.px, surface, this.pz, 18, [0xffffff, 0xbae6fd, 0x7dd3fc], 3.6);
      this.waterFx?.ripple(this.px, surface, this.pz);
    }
    if (this.splashTimer > 0 || !(swimming || wading)) return;
    const moving = this.playerAnimSpeed > 0.35;
    this.splashTimer = moving ? 0.22 : 0.6;
    this.waterFx?.ripple(this.px, surface, this.pz);
    if (moving) this.spawnParticleBurst(this.px, surface, this.pz, swimming ? 3 : 2, [0xffffff, 0xbae6fd], 1.4);
  }

  private updateDrive(dt: number, _ix: number, _iz: number, _len: number, walkSpeed: number): void {
    const v = this.freeRoamVehicle as DriveVehicleType;
    const isCarLike = v === 'kart' || v === 'taxi' || v === 'pickup' || v === 'bus';
    this.crashFxCooldown = Math.max(0, this.crashFxCooldown - dt);

    // Sample real terrain slope ahead/behind for Andean hill gravity & 3D chassis tilt
    const slope =
      this.openWorld && v !== 'helicopter' && v !== 'boat'
        ? computeSlopeGrade((x, z) => this.openWorld!.groundY(x, z, this.py), this.px, this.pz, this.driveHeading)
        : { grade: 0, pitchRad: 0 };
    this.terrainSlopePitch = slope.pitchRad;

    const gas = this.vehicleGas || this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp');
    const brake = this.vehicleBrake || this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') || this.keysHeld.has('Space');
    const turbo = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
    const keySteer =
      (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) -
      (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0);
    const steerInput = clamp(keySteer !== 0 ? keySteer : -this.joyX, -1, 1);

    const next = stepVehicleKinematics(
      { driveSpeed: this.driveSpeed, driveHeading: this.driveHeading, vx: this.pvx, vz: this.pvz },
      {
        vehicle: v,
        walkSpeed,
        gas,
        brake,
        turbo,
        steerInput,
        slopeGrade: slope.grade,
        raining: this.isRaining,
        health: this.vehicleHealth,
        gear: this.selectedGear,
      },
      dt,
    );
    this.driveSpeed = next.driveSpeed;
    this.driveHeading = next.driveHeading;
    this.pvx = next.vx;
    this.pvz = next.vz;

    if (isCarLike && brake && this.grounded && this.driveSpeed > 9 && Math.random() < 0.4) {
      this.spawnParticleBurst(this.px, this.py + 0.2, this.pz, 1, this.isRaining ? [0xbae6fd, 0xffffff] : [0xe4dac6, 0xffffff], 2.2);
    }
    // Damaged engine dark smoke cue when health < 25%
    if (isCarLike && this.vehicleHealth < 25 && Math.random() < dt * 8) {
      this.spawnParticleBurst(
        this.px + Math.sin(this.driveHeading) * 1.4,
        this.py + 1.0,
        this.pz + Math.cos(this.driveHeading) * 1.4,
        1,
        [0x475569, 0x1e293b],
        1.5,
      );
    }
  }

  private moveVehicle(dt: number): { x: number; z: number } {
    const world = this.openWorld!;
    if (this.freeRoamVehicle === 'helicopter') {
      const terrain = (world as unknown as {
        terrain?: { blockedByTree(x: number, z: number, radius: number): boolean };
      }).terrain;
      const heliBlocked = (cx: number, cz: number): boolean => {
        const ground = world.groundY(cx, cz, this.py);
        // 3) Cannot clip into mountains, hills, or cliffs
        if (ground > this.py + 0.4) return true;
        // 1) Settlement buildings & tall trees (up to ground + 18m)
        if (this.py < ground + 18 && terrain?.blockedByTree(cx, cz, 2.2)) return true;
        // 2) Landmark solid 3D structures (check center + rotor envelope)
        const walk = world.walkAt(cx, cz);
        if (walk) {
          const r = 1.8;
          for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
            const sx = cx + dx;
            const sz = cz + dz;
            if (!walk.covers(sx, sz)) continue;
            if (walk.solidBetween(sx, sz, this.py, this.py + 2.6)) return true;
            const top = walk.topAt(sx, sz);
            if (Number.isFinite(top) && top > this.py + 0.5) return true;
          }
        }
        return false;
      };

      const intended = Math.hypot(this.pvx, this.pvz) * dt;
      const steps = Math.min(5, Math.max(1, Math.ceil(intended / 1.2)));
      const h = dt / steps;
      let x = this.px;
      let z = this.pz;
      let hit = false;
      for (let i = 0; i < steps; i++) {
        const nx = clamp(x + this.pvx * h, -1620, 880);
        const nz = clamp(z + this.pvz * h, -820, 1420);
        if (!heliBlocked(nx, nz)) {
          x = nx;
          z = nz;
        } else if (!heliBlocked(nx, z)) {
          x = nx;
          hit = true;
        } else if (!heliBlocked(x, nz)) {
          z = nz;
          hit = true;
        } else {
          hit = true;
          break;
        }
      }
      if (hit && Math.hypot(x - this.px, z - this.pz) < intended * 0.72) {
        this.driveSpeed *= -0.25;
        this.pvx = Math.sin(this.driveHeading) * this.driveSpeed;
        this.pvz = Math.cos(this.driveHeading) * this.driveSpeed;
        if (this.crashFxCooldown <= 0) {
          this.crashFxCooldown = 0.65;
          this.cameraTrauma = Math.max(this.cameraTrauma, 0.35);
          this.audio.playOnomatopoeia('boom');
          this.spawnParticleBurst(x, this.py + 1.0, z, 14, [0xfacc15, 0xf97316, 0x94a3b8], 4.2);
          this.showCallout('¡CUIDADO CON LA ESTRUCTURA!', '#F97316');
        }
      }
      return { x, z };
    }
    world.dry = this.freeRoamVehicle !== 'boat';
    const intended = Math.hypot(this.pvx, this.pvz) * dt;
    const stepSize = this.driveSpeed > 15 ? 0.65 : 0.35;
    const steps = Math.min(5, Math.max(1, Math.ceil(intended / stepSize)));
    const h = dt / steps;
    let x = this.px;
    let z = this.pz;
    for (let i = 0; i < steps; i++) {
      const next = world.move(x, z, this.py, x + this.pvx * h, z + this.pvz * h, this.grounded ? LANDMARK_STEP : 0.05);
      x = next.x;
      z = next.z;
      if (this.grounded && this.pvy <= 0) {
        const g = world.standAt(x, z, this.py, LANDMARK_STEP);
        if (g !== null && g >= this.py - LANDMARK_STEP_DOWN) this.py = g;
      }
    }
    const moved = Math.hypot(x - this.px, z - this.pz);
    if (dt > 0 && moved < intended * 0.72) {
      const intendedSpeed = intended / dt;
      const actualSpeed = moved / dt;
      const impact = computeCrashImpact(intendedSpeed, actualSpeed);
      if (impact.heavy && this.crashFxCooldown <= 0) {
        this.crashFxCooldown = 0.65;
        this.vehicleHealth = Math.max(5, this.vehicleHealth - impact.damage);
        this.cameraTrauma = Math.max(this.cameraTrauma, impact.cameraTrauma);
        this.driveSpeed = impact.reboundSpeed;
        this.pvx = Math.sin(this.driveHeading) * impact.reboundSpeed;
        this.pvz = Math.cos(this.driveHeading) * impact.reboundSpeed;
        this.audio.playOnomatopoeia('boom');
        this.spawnParticleBurst(x, this.py + 0.8, z, 14, [0xfacc15, 0xf97316, 0x94a3b8], 4.2);
        if (this.vehicleHealth < 20) {
          this.showCallout('MOTOR DAÑADO · REPÁRALO EN TECNICAR 593', '#EF4444');
        }
      } else {
        this.driveSpeed = Math.min(this.driveSpeed, actualSpeed);
        this.pvx = (x - this.px) / dt;
        this.pvz = (z - this.pz) / dt;
      }
    }
    return { x, z };
  }

  private updateObjectives(dt: number): void {
    const era = this.getActiveEra();

    // Mode: Defense Zone (hold perimeter 0% -> 100%)
    if (era.missionMode === 'defender_zona' && era.defenseZone) {
      const dz = era.defenseZone;
      const zoneObj = this.objectives[0];
      if (zoneObj && !zoneObj.collected) {
        const distPlayer = Math.hypot(this.px - dz.x, this.pz - dz.z);
        const inside = distPlayer <= dz.radius;
        if (inside) {
          const allyBonus =
            this.allies.filter((a) => Math.hypot(a.x - dz.x, a.z - dz.z) <= dz.radius + 1.5)
              .length * 0.12;
          this.defenseZoneProgress = clamp(
            this.defenseZoneProgress + (dt / dz.durationSec) * (1 + allyBonus),
            0,
            1,
          );
          if (Math.random() < 0.25) {
            this.spawnParticleBurst(
              dz.x + (Math.random() - 0.5) * dz.radius * 1.4,
              0.4,
              dz.z + (Math.random() - 0.5) * dz.radius * 1.4,
              1,
              [0x22c55e, 0xf4c430],
              1.6,
            );
          }
        } else if (this.defenseZoneProgress > 0) {
          this.defenseZoneProgress = Math.max(0, this.defenseZoneProgress - dt * 0.025);
        }

        if (this.defenseZoneRing) {
          const mat = this.defenseZoneRing.material as THREE.MeshBasicMaterial;
          mat.color.setHex(inside ? 0x22c55e : 0x38bdf8);
          this.defenseZoneRing.scale.setScalar(1 + Math.sin(this.elapsed * 4.5) * 0.025);
        }
        if (this.defenseZoneFill) {
          this.defenseZoneFill.scale.setScalar(Math.max(0.05, this.defenseZoneProgress));
        }

        if (this.defenseZoneProgress >= 1) {
          if (this.defenseZoneRing) {
            (this.defenseZoneRing.material as THREE.MeshBasicMaterial).color.setHex(0xf4c430);
          }
          this.completeObjective(zoneObj);
        }
      }
      return;
    }

    // Mode: Hold-[E] Vigil / Broadcast Channeling
    if (era.missionMode === 'encender_protesta') {
      const nearby = this.objectives.find(
        (o) => !o.collected && Math.hypot(this.px - o.spec.x, this.pz - o.spec.z) < 3.0,
      );
      if (nearby && (this.keysHeld.has('KeyE') || this.interactHeld)) {
        this.channelTarget = nearby;
        this.channelProgress = clamp(this.channelProgress + dt / 1.05, 0, 1);
        if (Math.random() < 0.35) {
          this.spawnParticleBurst(nearby.spec.x, 1.1, nearby.spec.z, 1, [0xf4c430, 0xc084fc], 2.5);
        }
        if (this.channelProgress >= 1) {
          this.channelProgress = 0;
          this.channelTarget = null;
          this.completeObjective(nearby);
        }
      } else if (!nearby) {
        this.channelTarget = null;
        this.channelProgress = Math.max(0, this.channelProgress - dt * 1.4);
      }
    } else {
      this.channelTarget = null;
      this.channelProgress = 0;
    }

    // Sequential visibility for tertulia_vasija_1950 so only the active creative station glows inside the house
    if (era.missionMode === 'tertulia_vasija_1950') {
      const nextStep = this.objectives.find((o) => !o.collected) ?? null;
      for (const o of this.objectives) {
        o.group.visible = !o.collected && o === nextStep;
      }
    }

    for (const obj of this.objectives) {
      if (obj.collected) continue;
      const pulse = 1 + Math.sin(this.elapsed * 4.5 + obj.spec.x) * 0.1;
      obj.beaconRing.scale.setScalar(obj.spec.y === undefined ? pulse : pulse * 0.65);

      if (obj.citizenRig) {
        animateCharacterRig(obj.citizenRig, dt, this.elapsed, 0, 0, {
          cheering: true,
          baseScale: 0.98,
        });
      } else {
        const body = obj.group.userData.bodyGroup as THREE.Group | undefined;
        if (body) {
          body.rotation.y += dt * (era.missionMode === 'sabotaje_corrupcion' ? 0.6 : 1.9);
          if (obj.spec.shape !== 'barrier' && obj.spec.shape !== 'candle') {
            body.position.y = 1.08 + Math.sin(this.elapsed * 3.2 + obj.spec.x) * 0.14;
          }
        }
      }

      const dist = this.targetDist(obj.spec);
      if ((era.missionMode === 'marcha_recoleccion' || era.missionMode === 'sigilo_archivo') && dist < 2.05) {
        if (era.missionMode === 'sigilo_archivo' && this.stealthAlertRatio < 0.25) {
          this.addCombo(2);
          this.showCallout('¡SIGILO PERFECTO!', '#10B981');
        }
        this.completeObjective(obj);
      } else if (era.missionMode === 'escolta_pueblo' && dist < 2.3) {
        this.completeObjective(obj);
      }
    }
  }

  private updateAllies(dt: number): void {
    const venue = this.getActiveEra().venue;
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      if (a.life > 0) {
        a.life -= dt;
        if (a.life <= 0) {
          this.eraActorsGroup.remove(a.rig.root);
          this.allies.splice(i, 1);
          continue;
        }
      }
      a.bumpCooldown = Math.max(0, a.bumpCooldown - dt);

      // Follow behind player in an energetic protest column!
      const slotAngle = this.pFacing + Math.PI + ((i % 3) - 1) * 0.65;
      const distBack = 2.0 + Math.floor(i / 3) * 1.5;
      const tx = this.px + Math.sin(slotAngle) * distBack;
      const tz = this.pz + Math.cos(slotAngle) * distBack;

      const dx = tx - a.x;
      const dz = tz - a.z;
      const dist = Math.hypot(dx, dz);
      let speed = 0;
      if (dist > 0.65) {
        speed = Math.min(8.2, dist * 4.2);
        const nx = a.x + (dx / dist) * speed * dt;
        const nz = a.z + (dz / dist) * speed * dt;
        const res = resolvePlazaPosition(nx, nz, 0.55, venue);
        a.x = res.x;
        a.z = res.z;
        a.facing = Math.atan2(dx, dz);
        a.walkPhase += speed * dt * 3.0;
      }

      // A5 — Subtle Ally Roles (empuje / distractor / apoyo)
      a.roleCd = Math.max(0, a.roleCd - dt);
      if (a.role === 'apoyo' && a.roleCd <= 0 && this.stats.hp === 1 && this.stats.hp < this.stats.maxHp) {
        a.roleCd = 35;
        this.stats.hp += 1;
        this.spawnParticleBurst(a.x, 1.4, a.z, 10, [0x22c55e, 0x86efac], 3.2);
        this.spawnFloatingText(a.x, 2.2, a.z, '¡Ánimo! +1', '#4ADE80');
      } else if (a.roleCd <= 0 && a.bumpCooldown <= 0) {
        for (const e of this.enemies) {
          if (e.state === 'stunned') continue;
          const ed = Math.hypot(e.x - a.x, e.z - a.z);
          if (ed < (a.role === 'distractor' ? 3.2 : 2.0)) {
            a.bumpCooldown = 2.0;
            a.roleCd = a.role === 'distractor' ? 11.0 : 9.5;
            e.state = 'stunned';
            e.stateTimer = a.role === 'distractor' ? 1.0 : 0.85;
            e.hasToken = false;
            if (a.role === 'empuje') {
              e.vx = ((e.x - a.x) / Math.max(0.1, ed)) * 7.5;
              e.vz = ((e.z - a.z) / Math.max(0.1, ed)) * 7.5;
              this.spawnFloatingText(a.x, 2.1, a.z, '¡Pasa!', '#FACC15');
            } else {
              this.spawnParticleBurst(e.x, 1.5, e.z, 10, [0xf8fafc, 0x38bdf8], 3.4);
              this.spawnFloatingText(a.x, 2.1, a.z, '¡Volantes!', '#38BDF8');
            }
            triggerCharacterHitFlash(e.rig, 0.08);
            break;
          }
        }
      }

      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = a.facing;
      animateCharacterRig(a.rig, dt, this.elapsed, speed, a.walkPhase, {
        cheering: speed < 1.0,
        baseScale: 0.96,
      });
    }
  }

  private updateEnemies(dt: number): void {
    const era = this.getActiveEra();
    const dCfg = getDifficultyConfig(this.difficulty);
    const speedMult =
      era.difficulty.enemySpeedMult * dCfg.enemySpeedMult * this.stats.enemySpeedModifier;
    const cdMult = era.difficulty.attackCooldownMult * dCfg.attackCooldownMult;
    const maxAttackers = era.difficulty.maxConcurrentAttackers;
    let activeTokens = this.enemies.filter((e) => e.hasToken).length;

    for (const e of this.enemies) {
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz);
      const nx = dist > 0.01 ? dx / dist : 0;
      const nz = dist > 0.01 ? dz / dist : 1;

      const ringMat = e.telegraphRing.material as THREE.MeshBasicMaterial;

      if (e.state === 'stunned') {
        e.stateTimer -= dt;
        e.vx *= Math.exp(-7 * dt);
        e.vz *= Math.exp(-7 * dt);
        if (e.stateTimer <= 0) e.state = 'patrol';
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        e.vx *= Math.exp(-10 * dt);
        e.vz *= Math.exp(-10 * dt);
        e.facing = Math.atan2(nx, nz);
        ringMat.opacity = 0.85;
        e.telegraphRing.scale.setScalar(1.1 + Math.sin(this.elapsed * 26) * 0.16);

        if (e.stateTimer <= 0) {
          ringMat.opacity = 0;
          if (e.archetype === 'contraloria') {
            e.state = 'attack';
            e.stateTimer = 0.55;
            e.vx = e.chargeDirX * 14.0 * speedMult;
            e.vz = e.chargeDirZ * 14.0 * speedMult;
          } else if (e.archetype === 'troll') {
            this.fireTrollProjectile(e.x, e.z, nx, nz, 10.2 * speedMult);
            e.state = 'recover';
            e.stateTimer = 0.7;
            e.attackCooldown = 2.4 * cdMult;
            e.hasToken = false;
            activeTokens = Math.max(0, activeTokens - 1);
          } else {
            e.state = 'attack';
            e.stateTimer = 0.32;
            e.vx = nx * 9.2 * speedMult;
            e.vz = nz * 9.2 * speedMult;
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (dist < 1.35 && this.py < 1.0) {
          this.damagePlayer(1, e.archetype === 'pipon' ? 25 : 12, e.x, e.z);
          e.state = 'recover';
          e.stateTimer = 0.85;
          e.attackCooldown = 2.0 * cdMult;
          e.hasToken = false;
          activeTokens = Math.max(0, activeTokens - 1);
        } else if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.75;
          e.attackCooldown = 2.1 * cdMult;
          e.hasToken = false;
          activeTokens = Math.max(0, activeTokens - 1);
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        e.vx *= Math.exp(-8 * dt);
        e.vz *= Math.exp(-8 * dt);
        if (e.stateTimer <= 0) e.state = 'patrol';
      } else {
        ringMat.opacity = 0;
        const detectRange = era.missionMode === 'defender_zona' ? 22.0 : 13.5;
        if (dist < detectRange) {
          e.facing = Math.atan2(nx, nz);
          if (e.archetype === 'pipon') {
            const spd = 4.1 * speedMult;
            e.vx = nx * spd;
            e.vz = nz * spd;
            if (dist < 2.8 && e.attackCooldown <= 0 && activeTokens < maxAttackers) {
              e.hasToken = true;
              activeTokens += 1;
              e.state = 'windup';
              e.stateTimer = 0.35;
              this.audio.playTelegraph();
            }
          } else if (e.archetype === 'troll') {
            const desiredSpd = 3.7 * speedMult;
            if (dist < 6.5) {
              e.vx = -nx * desiredSpd;
              e.vz = -nz * desiredSpd;
            } else if (dist > 11.5) {
              e.vx = nx * desiredSpd;
              e.vz = nz * desiredSpd;
            } else {
              e.vx = -nz * desiredSpd * 0.75;
              e.vz = nx * desiredSpd * 0.75;
            }
            if (dist < 12.5 && e.attackCooldown <= 0 && activeTokens < maxAttackers) {
              e.hasToken = true;
              activeTokens += 1;
              e.state = 'windup';
              e.stateTimer = 0.52;
              this.audio.playTelegraph();
            }
          } else {
            const spd = 3.5 * speedMult;
            e.vx = nx * spd;
            e.vz = nz * spd;
            if (dist < 9.5 && dist > 2.2 && e.attackCooldown <= 0 && activeTokens < maxAttackers) {
              e.hasToken = true;
              activeTokens += 1;
              e.chargeDirX = nx;
              e.chargeDirZ = nz;
              e.state = 'windup';
              e.stateTimer = 0.58;
              this.audio.playTelegraph();
            }
          }
        } else {
          e.patrolAngle += 0.55 * dt;
          const tx = e.homeX + Math.cos(e.patrolAngle) * (e.patrolRadius * 0.45);
          const tz = e.homeZ + Math.sin(e.patrolAngle) * (e.patrolRadius * 0.45);
          const pdx = tx - e.x;
          const pdz = tz - e.z;
          const plen = Math.hypot(pdx, pdz);
          if (plen > 0.2) {
            e.vx = (pdx / plen) * 2.4;
            e.vz = (pdz / plen) * 2.4;
            e.facing = Math.atan2(e.vx, e.vz);
          } else {
            e.vx = 0;
            e.vz = 0;
          }
        }
      }

      // 2.3 Hydrant water spray slows & pushes back enemies; Camaretas lure guards!
      if (this.hydrantSprayTimer > 0) {
        const hdx = e.x - this.hydrantPos.x;
        const hdz = e.z - this.hydrantPos.z;
        const hDist = Math.hypot(hdx, hdz);
        if (hDist < 6.5 && hDist > 0.01) {
          e.vx = (hdx / hDist) * 4.5;
          e.vz = (hdz / hDist) * 4.5;
        }
      } else if (this.fireworksDistractTimer > 0 && e.state !== 'stunned') {
        const fdx = this.fireworksPos.x - e.x;
        const fdz = this.fireworksPos.z - e.z;
        const fDist = Math.hypot(fdx, fdz);
        if (fDist > 1.8) {
          e.vx = (fdx / fDist) * 4.8;
          e.vz = (fdz / fDist) * 4.8;
          e.facing = Math.atan2(fdx, fdz);
        } else {
          e.vx = 0;
          e.vz = 0;
        }
      }

      const resolved = resolvePlazaPosition(e.x + e.vx * dt, e.z + e.vz * dt, 0.7, era.venue);
      const moved = Math.hypot(resolved.x - e.x, resolved.z - e.z);
      e.x = resolved.x;
      e.z = resolved.z;
      e.walkPhase += moved * 3.0;

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.facing;
      e.hpBarGroup.lookAt(this.camera.position);
      e.telegraphRing.position.set(e.x, 0.055, e.z);

      if (e.visionCone) {
        const activeCone = era.missionMode === 'sigilo_archivo' && e.state !== 'stunned';
        e.visionCone.visible = activeCone;
        if (activeCone) {
          e.visionCone.position.set(e.x, 0.045, e.z);
          e.visionCone.rotation.y = e.facing;
          const dxP = this.px - e.x;
          const dzP = this.pz - e.z;
          const distP = Math.hypot(dxP, dzP);
          let angleDiff = Math.atan2(dxP, dzP) - e.facing;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          const spotted = distP < 7.4 && Math.abs(angleDiff) < Math.PI * 0.19;
          const coneMat = e.visionCone.material as THREE.MeshBasicMaterial;
          if (spotted) {
            this.stealthAlertRatio = clamp(this.stealthAlertRatio + dt * 1.15, 0, 1);
            coneMat.color.setHex(0xef4444);
            coneMat.opacity = 0.38;
            if (this.stealthAlertRatio >= 0.99 && e.state === 'patrol') {
              e.state = 'chase';
              this.showCallout('¡DESCUBIERTO!', '#EF4444', '¡ALERTA!');
              void hapticTap('heavy');
            }
          } else {
            coneMat.color.setHex(0xfacc15);
            coneMat.opacity = 0.2;
          }
        }
      }

      animateCharacterRig(e.rig, dt, this.elapsed, Math.hypot(e.vx, e.vz), e.walkPhase, {
        charging: e.state === 'windup',
        stunned: e.state === 'stunned',
        baseScale: e.archetype === 'contraloria' ? 1.1 : 0.98,
      });
    }
  }

  private fireTrollProjectile(
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    speed: number,
  ): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.deflected = false;
    slot.x = x;
    slot.y = 1.25;
    slot.z = z;
    slot.vx = dirX * speed;
    slot.vz = dirZ * speed;
    slot.life = 2.3;
    slot.mesh.position.set(x, 1.25, z);
    slot.mesh.visible = true;
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.y += dt * 7;
      p.mesh.rotation.x += dt * 5;

      if (p.deflected) {
        let hitEnemy = false;
        for (const en of [...this.enemies]) {
          if (Math.hypot(p.x - en.x, p.z - en.z) < 1.35) {
            this.damageEnemy(en, 2, p.vx, p.vz, 2.2);
            hitEnemy = true;
            this.registerWaveStuns(1);
            break;
          }
        }
        if (hitEnemy) {
          p.active = false;
          p.deflected = false;
          p.mesh.visible = false;
          continue;
        }
      } else {
        const dist = Math.hypot(p.x - this.px, p.z - this.pz);
        if (dist < 1.05 && this.py < 1.45) {
          p.active = false;
          p.mesh.visible = false;
          this.damagePlayer(1, 10, p.x, p.z);
          continue;
        }
      }

      if (p.life <= 0 || Math.abs(p.x) > 25 || p.z < -14 || p.z > 25) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  private damagePlayer(damage: number, platicaLoss: number, fromX: number, fromZ: number): void {
    const mode = this.getActiveEra().missionMode;
    if (mode === 'partido_gol_2001') return;
    if (mode === 'marcha_olimpica' || mode === 'ciclismo_cumbre') {
      // Gentle bump instead of HP loss in sports races
      this.pz = Math.min(18.5, this.pz + 1.1);
      this.speedBoostTimer = 0;
      void hapticTap('light');
      return;
    }
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;
    // 2.2 Tortuga active shield absorbs 1 hit for 0 damage!
    if (this.selectedPetId === 'tortuga' && this.tortugaShieldReady) {
      this.tortugaShieldReady = false;
      this.petSkillTimer = 25;
      this.invulnTimer = 1.4;
      this.spawnParticleBurst(this.px, 1.2, this.pz, 22, [0x22c55e, 0x86efac, 0xfacc15], 5.5);
      this.audio.playPickup();
      void hapticTap('medium');
      this.showCallout('¡ESCUDO TORTUGA! 0 DAÑO', '#22C55E');
      return;
    }
    // Taking damage interrupts active vigil channeling or timing minigame!
    this.channelProgress = 0;
    this.channelTarget = null;
    this.timingGame = null;
    this.comboCount = 0;
    this.comboTimer = 0;
    void hapticTap('heavy');
    this.invulnTimer = 1.2;
    this.hitstopTimer = 0.055;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.62);

    const dx = this.px - fromX;
    const dz = this.pz - fromZ;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    this.pvx = (dx / len) * 11;
    this.pvz = (dz / len) * 11;

    triggerCharacterHitFlash(this.playerRig, 0.11);
    this.audio.playHurt();
    this.audio.playOnomatopoeia('chuta');
    this.spawnParticleBurst(this.px, 1.2, this.pz, 14, [0xd62828, 0xf4c430, 0xffffff], 5.2);
    this.showCallout('¡TE QUITARON AGUANTE!', '#D62828', '¡CHUTA!');

    const { nextStats, defeated } = applyPlayerDamage(this.stats, damage, platicaLoss);
    this.stats = nextStats;
    this.emitHud(true);

    if (defeated) {
      this.phase = 'gameover';
      this.outcome = 'defeat';
      this.setDialogue(null);
      this.audio.playDefeatSting();
      this.callbacks.onPhaseChange('gameover', 'defeat', { ...this.stats }, this.eraIndex);
    }
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 14.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.08, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(this.elapsed * 6 + i, this.elapsed * 4 + i, 0);
      _dummy.scale.setScalar(p.scale * ratio);
      _dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, _dummy.matrix);
      this.particleInstanced.setColorAt(i, _color.setHex(p.colorHex));
    }
    if (anyChanged) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
      if (this.particleInstanced.instanceColor) {
        this.particleInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateShockwave(dt: number): void {
    if (this.shockwaveTimer <= 0) return;
    this.shockwaveTimer = Math.max(0, this.shockwaveTimer - dt);
    const t = 1 - this.shockwaveTimer / 0.45;
    this.shockwaveRing.scale.setScalar(0.8 + t * this.shockwaveMaxScale);
    (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.85);
  }

  /**
   * Floor under the player at (x, z) when a walkable landmark is mounted: the landmark's layered
   * floor where it has one, the plaza floor (y = 0) elsewhere inside the plaza, null for walls/void.
   */
  private landmarkStandY(walk: LandmarkWalk, x: number, z: number, fromY: number, reach: number): number | null {
    const inPlaza = z >= PLAZA_BOUNDS.minZ;
    if (!walk.covers(x, z)) return inPlaza ? 0 : null;
    const g = walk.standAt(x, z, fromY, reach);
    if (g === null && inPlaza && fromY < LANDMARK_STEP) return 0;
    return g;
  }

  private targetDist(target: { x: number; z: number; y?: number }): number {
    if (target.y !== undefined && (this.py - target.y < -1.2 || this.py - target.y > 2.2)) return Infinity;
    return Math.hypot(this.px - target.x, this.pz - target.z);
  }

  private placeLandmarkTargets(venue: VenueTheme): void {
    const walk = this.openWorld || this.isFreeRoam ? null : getLandmarkWalk(venue);
    if (!walk || walk === this.placedWalk) return;
    this.placedWalk = walk;
    for (const obj of this.objectives) {
      if (!obj.spec.at) continue;
      const at = landmarkLocalToWorld(venue, ...obj.spec.at);
      if (!at) continue;
      obj.spec = { ...obj.spec, x: at.x, y: at.y, z: at.z };
      obj.group.position.copy(at);
    }
    const relay = LANDMARK_RELAYS[venue];
    if (!relay || !this.relayRing) return;
    this.relayWaypoints = relay.map(({ at, seconds }) => {
      const world = landmarkLocalToWorld(venue, ...at)!;
      return { x: world.x, y: world.y, z: world.z, seconds };
    });
    this.relayRing.scale.setScalar(0.55);
    this.placeRelayRing();
    if (this.relayIndex === 0 && this.missionTimerSec !== null) this.missionTimerSec = relay[0].seconds;
  }

  private placeRelayRing(): void {
    const wp = this.relayWaypoints[this.relayIndex];
    if (!wp || !this.relayRing) return;
    this.relayRing.position.set(wp.x, wp.y === undefined ? 1.8 : wp.y + 1.15, wp.z);
  }

  /** Height the player lands on at (x, z) (plaza floor when there is no landmark). */
  private getGroundY(x: number, z: number, fromY = this.py): number {
    if (this.openWorld) return this.openWorld.groundY(x, z, fromY);
    const venue = this.getActiveEra().venue;
    const walk = getLandmarkWalk(venue);
    if (!walk) return 0 - venueWaterDepth(venue, x, z);
    return this.landmarkStandY(walk, x, z, fromY, 0.05) ?? 0;
  }

  /** Player movement over a walkable landmark: climbs stair steps, slides along walls, columns and railings. */
  private resolveLandmarkMove(walk: LandmarkWalk, venue: VenueTheme, nx: number, nz: number): { x: number; z: number } {
    const bounds = {
      minX: Math.min(PLAZA_BOUNDS.minX, walk.minX),
      maxX: Math.max(PLAZA_BOUNDS.maxX, walk.maxX),
      minZ: Math.min(PLAZA_BOUNDS.minZ, walk.minZ),
      maxZ: PLAZA_BOUNDS.maxZ,
    };
    const reach = this.grounded ? LANDMARK_STEP : 0.05;
    const ok = (x: number, z: number): boolean => {
      // Probe the body footprint so the player can't clip half into a wall or railing.
      const r = 0.3;
      const pts: [number, number][] = [[x, z], [x + r, z], [x - r, z], [x, z + r], [x, z - r]];
      for (const [qx, qz] of pts) {
        if (this.landmarkStandY(walk, qx, qz, this.py, reach) === null) return false;
      }
      return true;
    };
    const target = resolvePlazaPosition(nx, nz, 0.65, venue, bounds);
    if (ok(target.x, target.z)) return target;
    if (ok(target.x, this.pz)) return { x: target.x, z: this.pz };
    if (ok(this.px, target.z)) return { x: this.px, z: target.z };
    return { x: this.px, z: this.pz };
  }

  /**
   * Fraction (0–1) of the segment from the look target to the desired camera position that is
   * free of landmark geometry; used to keep the camera inside rooms instead of behind walls.
   */
  private landmarkCamClearance(walk: LandmarkWalk, tx: number, ty: number, tz: number, cx: number, cy: number, cz: number): number {
    const dx = cx - tx, dy = cy - ty, dz = cz - tz;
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

  private cameraWalk(): LandmarkWalk | null {
    return this.openWorld ? this.openWorld.walkAt(this.px, this.pz) : getLandmarkWalk(this.getActiveEra().venue);
  }

  private updateCamera(dt: number): void {
    const damp = 1 - Math.exp(-6.5 * dt);

    // Inside a roofed landmark: warm fill light, brighter sky fill, camera kept under the ceiling.
    const roomWalk = this.phase === 'playing' || this.phase === 'paused' ? this.cameraWalk() : null;
    const ceilingY = roomWalk ? roomWalk.ceilingAbove(this.px, this.pz, this.py) : Infinity;
    const indoors = ceilingY < Infinity;
    this.indoorBlend += ((indoors ? 1 : 0) - this.indoorBlend) * (1 - Math.exp(-3 * dt));
    this.interiorLight.intensity = 7 * this.indoorBlend;
    this.interiorLight.position.set(this.px, Math.min(this.py + 5, indoors ? ceilingY - 0.6 : this.py + 5), this.pz + 1.5);
    this.hemiLight.intensity = 0.62 + 0.55 * this.indoorBlend;

    if (this.phase === 'title' || this.phase === 'episodes') {
      const orbit = this.elapsed * 0.16;
      _v1.set(
        15.5 + Math.sin(orbit) * 4.5,
        7.8 + Math.sin(orbit * 1.4) * 0.8,
        5.5 + Math.cos(orbit) * 3.5,
      );
      _v2.set(-4.5, 4.2, -10.5);
      this.camPos.lerp(_v1, damp);
      this.camLook.lerp(_v2, damp);
    } else if (this.phase === 'shop') {
      // Close-up showcase framing the player + pet on the LEFT side (since the floating shop panel is on the RIGHT!)
      _v1.set(this.px + 0.85, 1.55, this.pz + 4.55);
      _v2.set(this.px + 0.85, 1.12, this.pz);
      this.camPos.lerp(_v1, 1 - Math.exp(-9 * dt));
      this.camLook.lerp(_v2, 1 - Math.exp(-9 * dt));
    } else if (this.cutscene) {
      if (this.cutscene.kind === 'tiktok' || this.cutscene.kind === 'intro_dance') {
        _v1.set(LEADER_POS.x, 1.55, LEADER_POS.z + 3.4);
        _v2.set(LEADER_POS.x, 1.25, LEADER_POS.z);
        this.camPos.lerp(_v1, 1 - Math.exp(-8 * dt));
        this.camLook.lerp(_v2, 1 - Math.exp(-8 * dt));
      } else if (this.cutscene.kind === 'musicos_fp') {
        // 1.4 True First-Person close-up watching the street musicians strum their guitars!
        _v1.set(this.musiciansPos.x + Math.sin(this.elapsed * 0.9) * 0.45, 1.52, this.musiciansPos.z + 2.35);
        _v2.set(this.musiciansPos.x, 1.26, this.musiciansPos.z);
        this.camPos.lerp(_v1, 1 - Math.exp(-8 * dt));
        this.camLook.lerp(_v2, 1 - Math.exp(-8 * dt));
      } else if (this.cutscene.kind === 'gol_2001' && this.cutscene.shot === 'crowd') {
        // Close-up TV panning shot across the realistic yellow/blue cheering fans in the north stand!
        const pan = Math.sin(this.elapsed * 0.75) * 5.2;
        _v1.set(pan, 3.65, -10.8);
        _v2.set(pan * 0.85, 3.15, -15.6);
        this.camPos.lerp(_v1, 1 - Math.exp(-6 * dt));
        this.camLook.lerp(_v2, 1 - Math.exp(-6 * dt));
      } else if (this.cutscene.kind === 'story_pan' || this.cutscene.kind === 'memorial') {
        const sweep = this.elapsed * (this.cutscene.kind === 'memorial' ? 0.22 : 0.45);
        _v1.set(Math.sin(sweep) * 14, this.cutscene.kind === 'memorial' ? 10.5 : 8.2, 13 + Math.cos(sweep) * 4);
        _v2.set(0, 2.5, -4);
        this.camPos.lerp(_v1, 1 - Math.exp(-4.5 * dt));
        this.camLook.lerp(_v2, 1 - Math.exp(-4.5 * dt));
      } else {
        const a = this.elapsed * 0.9;
        _v1.set(this.px + Math.sin(a) * 6.5, 3.2, this.pz + Math.cos(a) * 6.5);
        _v2.set(this.px, 1.4, this.pz);
        this.camPos.lerp(_v1, 1 - Math.exp(-6 * dt));
        this.camLook.lerp(_v2, 1 - Math.exp(-6 * dt));
      }
    } else if (this.cameraMode === 'first') {
      const hSpeed = Math.hypot(this.pvx, this.pvz);
      const bob = this.grounded && hSpeed > 0.8 ? Math.sin(this.walkPhase * 2.1) * 0.055 : 0;
      const eyeY = this.py + 1.68 + bob;
      this.camPos.set(this.px, eyeY, this.pz);
      const lookDist = 10;
      const cosP = Math.cos(this.fpPitch);
      this.camLook.set(
        this.px + Math.sin(this.fpYaw) * cosP * lookDist,
        eyeY + Math.sin(this.fpPitch) * lookDist,
        this.pz + Math.cos(this.fpYaw) * cosP * lookDist,
      );
    } else if (this.cameraMode === 'free') {
      // 360° horizontal orbit + upper-hemisphere vertical pitch (never clips below the floor!)
      const isRace =
        this.phase === 'playing' &&
        (this.getActiveEra().missionMode === 'marcha_olimpica' ||
          this.getActiveEra().missionMode === 'ciclismo_cumbre' ||
          this.getActiveEra().missionMode === 'coches_madera');
      if (this.orbitManualTimer > 0) {
        this.orbitManualTimer = Math.max(0, this.orbitManualTimer - dt);
      } else if (isRace) {
        // Gently align behind the oval track tangent when not manually orbiting
        const theta = Math.atan2((this.pz - 7.0) / 10.5, this.px / 16.5);
        const rawFx = Math.sin(theta) * 16.5;
        const rawFz = -Math.cos(theta) * 10.5;
        const desiredYaw = Math.atan2(-rawFx, -rawFz);
        let diff = desiredYaw - this.orbitYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.orbitYaw += diff * (1 - Math.exp(-3.2 * dt));
      }
      let radius = (isRace ? 9.8 : 11.0) * (1 + 0.35 * this.driveCamBlend);
      const targetY = this.py + 1.55;
      // On a walkable landmark, lift the camera over walls and roofs between it and the player;
      // if no pitch clears the view, pull it in close.
      // Below the horizon the pitch becomes "look up": the camera sinks low behind the player and the
      // view tilts up to 90° so towers, vaults and the sky can be seen.
      const lookUpT = this.orbitPitch < FREE_CAM_MIN_ORBIT ? (FREE_CAM_MIN_ORBIT - this.orbitPitch) / (FREE_CAM_MIN_ORBIT + FREE_CAM_SKY_PITCH) : 0;
      let camPitch = lookUpT > 0 ? FREE_CAM_MIN_ORBIT - 0.2 * lookUpT : this.orbitPitch;
      radius *= 1 - 0.55 * lookUpT;
      const camWalk = this.cameraWalk();
      if (camWalk && indoors) {
        // Indoors: stay under the vault and pull in in front of walls, never lift through the roof.
        camPitch = Math.min(camPitch, Math.asin(Math.min(0.95, Math.max(0.05, (ceilingY - 0.6 - targetY) / radius))));
        const ch = Math.cos(camPitch);
        const free = this.landmarkCamClearance(
          camWalk,
          this.px, targetY, this.pz,
          this.px + Math.sin(this.orbitYaw) * ch * radius, targetY + Math.sin(camPitch) * radius, this.pz + Math.cos(this.orbitYaw) * ch * radius,
        );
        radius = Math.max(1.2, radius * free);
      } else if (camWalk) {
        const blockedAt = (pitch: number): number => {
          const ch = Math.cos(pitch);
          const sy = Math.sin(pitch);
          for (let t = 0.8; t <= radius; t += 0.4) {
            const sx = this.px + Math.sin(this.orbitYaw) * ch * t;
            const sz = this.pz + Math.cos(this.orbitYaw) * ch * t;
            if (camWalk.topAt(sx, sz) > targetY + sy * t - 0.35) return t;
          }
          return Infinity;
        };
        let hit = blockedAt(camPitch);
        while (hit !== Infinity && camPitch < 1.35) {
          camPitch = Math.min(1.35, camPitch + 0.12);
          hit = blockedAt(camPitch);
        }
        if (hit !== Infinity) radius = Math.max(1.2, hit - 0.5);
      }
      if (this.openWorld && this.inMetroStationId) {
        radius = Math.min(radius, 4.2);
      }
      const horiz = Math.cos(camPitch) * radius;
      let targetCamX = this.px + Math.sin(this.orbitYaw) * horiz;
      let targetCamZ = this.pz + Math.cos(this.orbitYaw) * horiz;
      const camFloor = this.openWorld ? this.openWorld.cameraFloor(targetCamX, targetCamZ) : 0.65;
      let targetCamY = Math.max(camFloor, this.py + 0.45, targetY + Math.sin(camPitch) * radius);
      if (this.openWorld && this.inMetroStationId) {
        const clamped = this.openWorld.transit.clampMetroCamera(
          this.inMetroStationId,
          targetCamX,
          targetCamY,
          targetCamZ,
        );
        targetCamX = clamped.x;
        targetCamY = clamped.y;
        targetCamZ = clamped.z;
      }
      _v1.set(targetCamX, targetCamY, targetCamZ);
      _v2.set(this.px, targetY, this.pz);
      if (lookUpT > 0) {
        const up = Math.min(Math.PI / 2 - 0.02, lookUpT * (Math.PI / 2));
        const lookDist = 12;
        _v3.set(
          targetCamX - Math.sin(this.orbitYaw) * Math.cos(up) * lookDist,
          targetCamY + Math.sin(up) * lookDist,
          targetCamZ - Math.cos(this.orbitYaw) * Math.cos(up) * lookDist,
        );
        _v2.lerp(_v3, Math.min(1, lookUpT * 2.2));
      }
      const freeDamp = 1 - Math.exp(-12 * dt);
      this.camPos.lerp(_v1, freeDamp);
      this.camLook.lerp(_v2, freeDamp);
    } else if (
      this.phase === 'playing' &&
      (this.getActiveEra().missionMode === 'marcha_olimpica' ||
        this.getActiveEra().missionMode === 'ciclismo_cumbre')
    ) {
      // Rock-steady chase camera following the oval track tangent counterclockwise (no twitch/spin on steer!)
      const chaseDist = 9.4;
      const chaseHeight = 5.8 + this.py * 0.35;
      const theta = Math.atan2((this.pz - 7.0) / 10.5, this.px / 16.5);
      const rawFx = Math.sin(theta) * 16.5;
      const rawFz = -Math.cos(theta) * 10.5;
      const fLen = Math.hypot(rawFx, rawFz) || 1;
      const fx = rawFx / fLen;
      const fz = rawFz / fLen;
      _v1.set(
        clamp(this.px - fx * chaseDist, -26, 26),
        chaseHeight,
        clamp(this.pz - fz * chaseDist, -14, 29),
      );
      _v2.set(this.px + fx * 6.0, 1.65 + this.py * 0.3, this.pz + fz * 6.0);
      const chaseDamp = 1 - Math.exp(-5.5 * dt);
      this.camPos.lerp(_v1, chaseDamp);
      this.camLook.lerp(_v2, chaseDamp);
    } else {
      const onLandmark = this.openWorld !== null || getLandmarkWalk(this.getActiveEra().venue) !== null;
      let targetCamX = onLandmark ? clamp(this.px * 0.9, -40, 40) : clamp(this.px * 0.9, -21, 21);
      let targetCamZ = onLandmark ? Math.min(27.5, this.pz + 10.6) : clamp(this.pz + 10.6, 0.5, 27.5);
      let targetCamY = onLandmark ? 9.4 + this.py : 9.4 + this.py * 0.35;

      const monDx = targetCamX - 0;
      const monDz = targetCamZ - 11.5;
      const monDist = Math.hypot(monDx, monDz);
      if (monDist < 5.0) {
        if (Math.abs(this.px) > 1.5) this.camSideSign = Math.sign(this.px);
        targetCamX += this.camSideSign * (5.0 - monDist);
        targetCamY += (5.0 - monDist) * 0.35;
      }

      if (this.openWorld) {
        targetCamX = this.px;
        targetCamZ = this.pz + 10.6 * (1 + 0.45 * this.driveCamBlend);
        targetCamY = this.py + 9.4 * (1 + 0.3 * this.driveCamBlend);
      }

      const lookY = 1.8 + (onLandmark ? this.py : this.py * 0.35);
      if (roomWalk && indoors) {
        // Indoors: a lower, closer follow camera under the ceiling that stops short of walls.
        targetCamX = this.px;
        targetCamY = Math.min(this.py + 5.2, ceilingY - 0.7);
        targetCamZ = this.pz + 7.5;
        const free = this.landmarkCamClearance(roomWalk, this.px, lookY, this.pz, targetCamX, targetCamY, targetCamZ);
        targetCamY = lookY + (targetCamY - lookY) * free;
        targetCamZ = this.pz + (targetCamZ - this.pz) * free;
      }
      _v1.set(targetCamX, targetCamY, targetCamZ);
      _v2.set(this.px, lookY, this.pz - 2.4);
      let followDamp = damp;
      if (this.isDriving()) {
        followDamp = 1 - Math.exp(-12 * dt);
        _v1.x += this.pvx / 12;
        _v1.z += this.pvz / 12;
        _v2.x += this.pvx / 12;
        _v2.z += this.pvz / 12;
      }
      this.camPos.lerp(_v1, followDamp);
      this.camLook.lerp(_v2, followDamp);
    }

    const shake = this.cameraTrauma * this.cameraTrauma * 0.45 * this.shakeScale;
    const sx = shake > 0.002 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.002 ? (Math.random() - 0.5) * shake : 0;

    const isRaceCam =
      this.phase === 'playing' &&
      !this.cutscene &&
      this.cameraMode !== 'first' &&
      (this.getActiveEra().missionMode === 'marcha_olimpica' ||
        this.getActiveEra().missionMode === 'ciclismo_cumbre');
    const pSpeed = Math.hypot(this.pvx, this.pvz);
    const driveRatio = this.isDriving() ? Math.min(1, pSpeed / 34) : 0;
    this.driveCamBlend += (driveRatio - this.driveCamBlend) * (1 - Math.exp(-3 * dt));

    if (!this.photoMode && !this.ridingMetro) {
      const baseFov = this.phase === 'shop'
        ? 38
        : this.openWorld
          ? (this.cameraMode === 'first' ? 68 : 54)
          : this.cameraMode === 'first'
            ? 66
            : isRaceCam
              ? 54
              : 46;
      const boostFov = this.dashTimer > 0 || this.speedBoostTimer > 0 ? baseFov + (isRaceCam ? 9 : 7) : baseFov;
      const turboOn = this.isDriving() && (this.vehicleGas || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight'));
      const nextFov = computeDynamicFov(this.camera.fov, boostFov, this.isDriving() ? pSpeed : 0, turboOn, dt);
      if (Math.abs(nextFov - this.camera.fov) > 0.05) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
  }

  private spawnRoleNpcs(era: EraDefinition): void {
    const configs: Array<{ kind: RoleNpcKind; label: string; color: number; x: number; z: number; look: CharacterLook }> = [
      {
        kind: 'vendedor',
        label: 'Encebollero (+1 Vida)',
        color: 0x10b981,
        x: -10.5,
        z: 1.5,
        look: { skinColor: 0xd9a17b, coatColor: 0xf8fafc, pantsColor: 0x1e293b, accentColor: 0x10b981, hatStyle: 'cap', hatColor: 0x10b981, propType: 'none' },
      },
      {
        kind: 'reportero',
        label: 'Reportero (+Pueblo)',
        color: 0x38bdf8,
        x: 10.2,
        z: 1.2,
        look: { skinColor: 0xe0b28e, coatColor: 0x334155, pantsColor: 0x0f172a, accentColor: 0x38bdf8, hatStyle: 'beanie', hatColor: 0x1e293b, propType: 'camera' },
      },
      {
        kind: 'musico',
        label: 'Músico (Turbo)',
        color: 0xfacc15,
        x: -9.5,
        z: 13.8,
        look: { skinColor: 0xc98b63, coatColor: 0x7c2d12, pantsColor: 0x1c1917, accentColor: 0xfacc15, hatStyle: 'andino', hatColor: 0x292524, outfitStyle: 'poncho', propType: 'guitar' },
      },
      {
        kind: 'ciudadano',
        label: era.isMemorial ? 'Vecino solidario' : 'Vecino (+$20)',
        color: 0xe2e8f0,
        x: 9.8,
        z: 14.0,
        look: { skinColor: 0xdfa984, coatColor: 0xfefce8, pantsColor: 0xbe123c, accentColor: 0xf4c430, hatStyle: 'panama', hatColor: 0xf7ecd2, outfitStyle: 'pollera', hairStyle: 'braids' },
      },
    ];
    for (const cfg of configs) {
      const safe = getSafeOutdoorAnchor(era.venue, cfg.x, cfg.z, 1.2);
      const rig = buildAnimatedCharacter(cfg.look, 'ally', this.shadowTex, 0.94);
      rig.root.position.set(safe.x, 0, safe.z);
      this.eraActorsGroup.add(rig.root);
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.88, 18),
        new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(safe.x, 0.04, safe.z);
      this.eraActorsGroup.add(halo);
      this.roleNpcs.push({
        kind: cfg.kind,
        label: cfg.label,
        rig,
        halo,
        x: safe.x,
        z: safe.z,
        homeX: safe.x,
        homeZ: safe.z,
        facing: Math.random() * Math.PI * 2,
        walkPhase: Math.random() * 6,
        cooldown: 0,
      });
    }
  }

  private interactWithRoleNpc(npc: RoleNpcActor): void {
    const era = this.getActiveEra();
    npc.cooldown = 18;
    void hapticTap('medium');
    this.audio.playPickup();
    this.spawnParticleBurst(npc.x, 1.3, npc.z, 12, [0xfacc15, 0x34d399, 0x38bdf8], 4.2);

    if (npc.kind === 'vendedor') {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 1);
      this.showCallout('+1 AGUANTE · ¡BUEN PROVECHO!', '#10B981');
    } else if (npc.kind === 'reportero') {
      this.stats.popularidad += 25;
      this.addCombo(1);
      this.showCallout('¡PORTADA! +25 PUEBLO', '#38BDF8', '¡FLASH!');
    } else if (npc.kind === 'musico') {
      this.speedBoostTimer = 7.5;
      this.dashCooldown = 0;
      this.showCallout('¡RITMO ANDINO! TURBO', '#FACC15', '¡ARRIBA!');
    } else {
      if (!era.isMemorial) {
        this.walletPlatica += 20;
        this.callbacks.onWalletChange(20);
        this.showCallout('¡APOYO VECINAL! +$20', '#F4C430');
      } else {
        this.stats.popularidad += 15;
        this.showCallout('Unidos en memoria', '#C084FC');
      }
    }
    this.emitHud(true);
  }

  private triggerEventBanner(title: string, color: string): void {
    this.eventId += 1;
    this.activeEventBanner = { title, color, id: this.eventId, timer: 3.4 };
    this.emitHud(true);
  }

  private spawnDynamicEnemy(scale = 1.0, label = 'Patrulla Extra'): void {
    if (this.isMinigame()) return;
    const era = this.getActiveEra();
    const angle = Math.random() * Math.PI * 2;
    const rawX = Math.cos(angle) * 16;
    const rawZ = 7 + Math.sin(angle) * 10;
    const pos = resolvePlazaPosition(rawX, rawZ, 0.8, era.venue);
    const archetypes: EnemyArchetype[] = ['pipon', 'troll', 'contraloria'];
    const arch = scale > 1.2 ? 'contraloria' : archetypes[Math.floor(Math.random() * archetypes.length)];
    const rig = buildAnimatedCharacter(FALLBACK_ENEMY_LOOKS[arch], 'enemy', this.shadowTex, scale);
    rig.root.position.set(pos.x, 0, pos.z);
    this.eraActorsGroup.add(rig.root);
    const telegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65 * scale, 1.0 * scale, 20),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false }),
    );
    telegraphRing.rotation.x = -Math.PI / 2;
    telegraphRing.position.set(pos.x, 0.055, pos.z);
    this.eraActorsGroup.add(telegraphRing);
    const waveHpBar = createEnemyHealthBar();
    rig.root.add(waveHpBar.group);
    const waveMaxHp = label.includes('Jefe') ? 5 : 3;
    this.enemies.push({
      archetype: arch,
      name: label,
      rig,
      x: pos.x,
      z: pos.z,
      vx: 0,
      vz: 0,
      homeX: pos.x,
      homeZ: pos.z,
      patrolRadius: 7,
      patrolAngle: Math.random() * Math.PI * 2,
      facing: 0,
      walkPhase: 0,
      state: 'chase',
      stateTimer: 0,
      attackCooldown: 1.4,
      chargeDirX: 0,
      chargeDirZ: 1,
      telegraphRing,
      hasToken: false,
      hp: waveMaxHp,
      maxHp: waveMaxHp,
      hpBarGroup: waveHpBar.group,
      hpBarFill: waveHpBar.fill,
      hpBarMat: waveHpBar.fillMat,
    });
    this.spawnParticleBurst(pos.x, 1.2, pos.z, 10, [0xef4444, 0xfacc15], 4.0);
  }

  private updateRoleNpcsAndEvents(dt: number): void {
    const era = this.getActiveEra();
    for (const npc of this.roleNpcs) {
      if (npc.cooldown > 0) npc.cooldown = Math.max(0, npc.cooldown - dt);
      npc.halo.visible = npc.cooldown <= 0;
      if (npc.halo.visible) {
        npc.halo.scale.setScalar(1 + Math.sin(this.elapsed * 4 + npc.homeX) * 0.08);
      }
      const wanderX = npc.homeX + Math.cos(this.elapsed * 0.55 + npc.homeZ) * 1.4;
      const wanderZ = npc.homeZ + Math.sin(this.elapsed * 0.45 + npc.homeX) * 1.4;
      const dx = wanderX - npc.x;
      const dz = wanderZ - npc.z;
      npc.x += dx * dt * 1.2;
      npc.z += dz * dt * 1.2;
      npc.facing = Math.atan2(dx, dz);
      npc.walkPhase += Math.hypot(dx, dz) * dt * 2.5;
      npc.rig.root.position.set(npc.x, 0, npc.z);
      npc.rig.root.rotation.y = npc.facing;
      npc.halo.position.set(npc.x, 0.04, npc.z);
      animateCharacterRig(npc.rig, dt, this.elapsed, 0.8, npc.walkPhase, {
        cheering: npc.kind === 'musico' || this.crowdCheerTimer > 0,
        baseScale: 0.94,
      });
    }

    // Dynamic bonus pickups (from events)
    for (const b of this.bonusPickups) {
      if (b.collected) continue;
      b.life -= dt;
      b.mesh.rotation.y += dt * 3.5;
      b.mesh.position.y = 0.9 + Math.sin(this.elapsed * 5 + b.x) * 0.2;
      if (Math.hypot(this.px - b.x, this.pz - b.z) < 1.8) {
        b.collected = true;
        b.mesh.visible = false;
        this.walletPlatica += 25;
        this.callbacks.onWalletChange(25);
        this.addCombo(1);
        this.audio.playPickup();
        this.showCallout('¡VOLANTE DORADO! +$25', '#FACC15');
      } else if (b.life <= 0) {
        b.collected = true;
        b.mesh.visible = false;
      }
    }

    if (this.isFreeRoam || this.isMinigame()) return;

    // Trigger dynamic world event every ~19–24 seconds
    this.eventCooldown -= dt;
    if (this.eventCooldown <= 0) {
      this.eventCooldown = 20 + Math.random() * 6;
      const roll = Math.floor(Math.random() * (era.isMemorial ? 2 : 4));
      if (roll === 0) {
        this.isRaining = true;
        this.rainTimer = 14;
        this.audio.setRainAmbient(true);
        this.triggerEventBanner('Llovizna andina en la plaza', '#38BDF8');
      } else if (roll === 1) {
        this.spawnAlly(this.px + (Math.random() > 0.5 ? 2.5 : -2.5), this.pz + 1.5, false, this.allies.length % 3);
        this.triggerEventBanner('¡Llegó un aliado voluntario!', '#10B981');
      } else if (roll === 2) {
        for (let i = 0; i < 3; i++) {
          const px = (Math.random() - 0.5) * 26;
          const pz = 2 + Math.random() * 14;
          const safe = resolvePlazaPosition(px, pz, 0.5, era.venue);
          const mesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.42, 0),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.9 }),
          );
          mesh.position.set(safe.x, 1.0, safe.z);
          this.eraActorsGroup.add(mesh);
          this.bonusPickups.push({ mesh, x: safe.x, z: safe.z, collected: false, life: 14 });
        }
        this.triggerEventBanner('¡Lluvia de volantes dorados!', '#FACC15');
      } else {
        this.spawnDynamicEnemy(1.05, 'Patrulla de Refuerzo');
        this.triggerEventBanner('¡Alerta! Patrulla de refuerzo', '#EF4444');
      }
    }
  }

  private completeAllMissionObjectives(calloutText: string): void {
    if (this.isFreeRoam) return;
    const era = this.getActiveEra();
    if (this.objectives.every((o) => o.collected)) return;
    this.objectives.forEach((o) => {
      o.collected = true;
      o.group.visible = false;
    });
    if (this.relayRing) this.relayRing.visible = false;
    this.missionTimerSec = null;
    this.fireworksShowTimer = 4.5;
    this.triggerCrowdCheer();
    if (!era.isMemorial) {
      this.walletPlatica += 60;
      this.callbacks.onWalletChange(60);
    }
    this.audio.playOnomatopoeia('aplauso');
    void hapticTap('heavy');
    this.showCallout(calloutText, '#10B981', '¡LOGRADO!');
    this.emitHud(true);
  }

  private registerWaveStuns(count: number): void {
    const era = this.getActiveEra();
    if (era.missionMode !== 'oleada_resistencia' || this.objectives.every((o) => o.collected)) return;
    this.waveDefeated += count;
    if (this.waveDefeated >= this.waveNeeded) {
      if (!this.isEndless && this.waveCurrent >= 3) {
        this.slowMoTimer = 0.32;
        this.completeAllMissionObjectives(`¡OLEADAS SUPERADAS! HABLA CON ${era.leaderName.toUpperCase()}`);
      } else {
        this.waveCurrent += 1;
        this.waveDefeated = 0;
        this.waveNeeded = 2 + this.waveCurrent;
        if (this.isEndless) {
          this.callbacks.onEndlessWave?.(this.waveCurrent);
          if (this.waveCurrent >= 5) this.callbacks.onAchievement?.('endless_5');
        }
        this.spawnDynamicEnemy(1.05, 'Refuerzo de Oleada');
        if (this.waveCurrent % 3 === 0) {
          this.spawnDynamicEnemy(1.48, 'Jefe de Operaciones');
          this.triggerEventBanner(`¡OLEADA ${this.waveCurrent} · MINI-JEFE!`, '#EF4444');
        } else {
          this.triggerEventBanner(
            this.isEndless ? `¡OLEADA ${this.waveCurrent}!` : `¡OLEADA ${this.waveCurrent}/3!`,
            '#F59E0B',
          );
        }
        this.emitHud(true);
      }
    }
  }

  private updateSpecialModes(dt: number): void {
    if (this.isFreeRoam) return;
    const era = this.getActiveEra();
    if (
      era.missionMode !== 'coches_madera' &&
      this.objectives.length > 0 &&
      this.objectives.every((o) => o.collected)
    ) return;

    if (this.missionTimerSec !== null) {
      this.missionTimerSec = Math.max(0, this.missionTimerSec - dt);
      if (this.missionTimerSec <= 0) {
        if (
          era.missionMode === 'marcha_olimpica' ||
          era.missionMode === 'ciclismo_cumbre' ||
          era.missionMode === 'coches_madera'
        ) {
          this.raceFinished = true;
          this.missionTimerSec = 0;
          this.showCallout('¡TIEMPO AGOTADO!', '#EF4444');
          if (era.missionMode === 'coches_madera') {
            this.callbacks.onArcadeComplete?.('coches', false, 4);
            window.setTimeout(() => {
              if (this.arcadeEraOverride?.missionMode === 'coches_madera') {
                this.returnToTitle();
              }
            }, 2000);
            return;
          }
          this.phase = 'gameover';
          this.outcome = 'defeat';
          this.callbacks.onPhaseChange('gameover', 'defeat', { ...this.stats }, this.eraIndex);
          return;
        }
        this.damagePlayer(1, 0, this.px, this.pz - 1);
        this.missionTimerSec = 12;
        this.showCallout('¡TIEMPO EXTRA +12s!', '#EF4444');
      }
    }

    if (
      era.missionMode === 'marcha_olimpica' ||
      era.missionMode === 'ciclismo_cumbre' ||
      era.missionMode === 'coches_madera'
    ) {
      const gatesPerLap = this.raceWaypoints.length || 8;
      const isBike = era.missionMode === 'ciclismo_cumbre' || era.missionMode === 'coches_madera';

      if (this.raceSlowTimer > 0) this.raceSlowTimer = Math.max(0, this.raceSlowTimer - dt);
      if (this.raceSprintCd > 0) this.raceSprintCd = Math.max(0, this.raceSprintCd - dt);

      // B1.2 — FÍSICA REAL DE COCHES DE MADERA EN CIRCUITO URBANO (COLISIONES CON CASAS Y COCHES + ERRORES IA)
      if (era.missionMode === 'coches_madera') {
        this.raceOffTrack = false;
    this.freeRoamVehicle = 'foot';
    this.airJumpsLeft = 1;
    this.gliding = false;
    if (this.glidePonchoRig) this.glidePonchoRig.root.visible = false;
    this.raceElapsedSec = 0;
    this.ghostSampleAccum = 0;
    this.ghostRecord = [];
    this.ghostPlayback = [];
    this.ghostBestTime = null;
    this.ghostMesh = null;
        let aheadCount = 0;

        // 1. Mover los 3 coches de madera rivales con física real y errores de manejo en curvas
        for (const kr of this.kartRivals) {
          if (kr.stunTimer > 0) {
            kr.stunTimer = Math.max(0, kr.stunTimer - dt);
          }
          const wp = this.raceWaypoints[kr.wpIndex % gatesPerLap];
          if (wp && !this.raceFinished && kr.totalGates < this.raceTotalGates) {
            // Desvío humano realista en curvas para que puedan rozar o chocar casas y otros coches
            const wobbleX = Math.sin(this.elapsed * 1.65 + kr.errPhase) * kr.errAmp;
            const wobbleZ = Math.cos(this.elapsed * 1.4 + kr.errPhase) * kr.errAmp;
            const tx = wp.x + wobbleX;
            const tz = wp.z + wobbleZ;
            const dx = tx - kr.x;
            const dz = tz - kr.z;
            const dist = Math.hypot(dx, dz) || 1;
            const desiredSpd = kr.stunTimer > 0 ? kr.baseSpeed * 0.35 : kr.baseSpeed;
            const ax = (dx / dist) * desiredSpd;
            const az = (dz / dist) * desiredSpd;
            const steerDamp = 1 - Math.exp(-3.6 * dt);
            kr.vx += (ax - kr.vx) * steerDamp;
            kr.vz += (az - kr.vz) * steerDamp;

            if (Math.hypot(wp.x - kr.x, wp.z - kr.z) < 3.4) {
              kr.wpIndex = (kr.wpIndex + 1) % gatesPerLap;
              kr.totalGates += 1;
            }
          } else {
            kr.vx *= Math.exp(-3 * dt);
            kr.vz *= Math.exp(-3 * dt);
          }

          // Resolver colisión real del coche rival contra las casas coloniales de Quito
          const nextX = kr.x + kr.vx * dt;
          const nextZ = kr.z + kr.vz * dt;
          const resolved = resolvePlazaPosition(nextX, nextZ, 0.95, 'bajada_coches_quito');
          const wallImpact = Math.hypot(resolved.x - nextX, resolved.z - nextZ);
          if (wallImpact > 0.08 && kr.stunTimer <= 0) {
            // ¡El rival chocó contra una casa colonial! Rebote real + chispas + pérdida de impulso
            kr.vx = (resolved.x - nextX) * 14;
            kr.vz = (resolved.z - nextZ) * 14;
            kr.stunTimer = 0.72;
            this.spawnParticleBurst(resolved.x, 0.55, resolved.z, 8, [0xa16207, 0xfacc15], 3.8);
          }
          kr.x = resolved.x;
          kr.z = resolved.z;

          const spd = Math.hypot(kr.vx, kr.vz);
          if (spd > 0.4) {
            kr.facing = Math.atan2(kr.vx, kr.vz);
          }
          kr.rig.root.position.set(kr.x, 0.35, kr.z);
          kr.rig.root.rotation.y = kr.facing;
          kr.kart.position.set(kr.x, 0, kr.z);
          kr.kart.rotation.y = kr.facing;
          const { wheels } = kr.kart.userData as { wheels?: THREE.Object3D[] };
          if (wheels && spd > 0.2) {
            const spin = (spd * dt) / 0.24;
            for (const w of wheels) w.rotation.x += spin;
          }
          animateCharacterRig(kr.rig, dt, this.elapsed, spd * 0.5, this.elapsed * 8, { baseScale: 1.0 });

          // Colisión coche jugador vs coche rival (rebote físico mutuo!)
          const pdx = this.px - kr.x;
          const pdz = this.pz - kr.z;
          const pDist = Math.hypot(pdx, pdz);
          if (pDist < 1.65 && pDist > 0.01) {
            const nx = pdx / pDist;
            const nz = pdz / pDist;
            const push = (1.65 - pDist) * 0.55;
            this.px += nx * push;
            this.pz += nz * push;
            kr.x -= nx * push;
            kr.z -= nz * push;
            this.pvx += nx * 4.5;
            this.pvz += nz * 4.5;
            kr.vx -= nx * 5.2;
            kr.vz -= nz * 5.2;
            kr.stunTimer = Math.max(kr.stunTimer, 0.35);
            this.audio.playOnomatopoeia('zas');
            void hapticTap('medium');
            this.spawnParticleBurst((this.px + kr.x) * 0.5, 0.6, (this.pz + kr.z) * 0.5, 10, [0xfacc15, 0xf97316], 4.2);
          }

          if (kr.totalGates > this.raceGateIndex) aheadCount++;
        }

        // 2. Colisiones coche rival vs coche rival (chocan entre sí en las esquinas!)
        for (let i = 0; i < this.kartRivals.length; i++) {
          for (let j = i + 1; j < this.kartRivals.length; j++) {
            const a = this.kartRivals[i];
            const b = this.kartRivals[j];
            const dx = a.x - b.x;
            const dz = a.z - b.z;
            const d = Math.hypot(dx, dz);
            if (d < 1.6 && d > 0.01) {
              const nx = dx / d;
              const nz = dz / d;
              a.x += nx * 0.45;
              a.z += nz * 0.45;
              b.x -= nx * 0.45;
              b.z -= nz * 0.45;
              a.vx += nx * 4.2;
              a.vz += nz * 4.2;
              b.vx -= nx * 4.2;
              b.vz -= nz * 4.2;
              a.stunTimer = Math.max(a.stunTimer, 0.3);
              b.stunTimer = Math.max(b.stunTimer, 0.3);
              this.spawnParticleBurst((a.x + b.x) * 0.5, 0.55, (a.z + b.z) * 0.5, 6, [0xfacc15, 0xffffff], 3.2);
            }
          }
        }
        this.racePlace = 1 + aheadCount;
      } else {
      // Off-track grass drag (prevents cutting across the oval infield)
      const normR = Math.hypot(this.px / 16.5, (this.pz - 7.0) / 10.5);
      this.raceOffTrack = normR < 0.76 || normR > 1.24;

      // Track hazards (cones / slick puddles)
      for (const h of this.raceHazards) {
        if (h.cd > 0) h.cd = Math.max(0, h.cd - dt);
        if (h.cd <= 0 && Math.hypot(this.px - h.x, this.pz - h.z) < 1.35) {
          h.cd = 2.4;
          this.speedBoostTimer = 0;
          this.raceSlowTimer = 1.25;
          void hapticTap('heavy');
          this.showCallout(isBike ? '¡CHARCO!' : '¡CONO!', '#F97316');
          this.spawnParticleBurst(h.x, 0.5, h.z, 10, isBike ? [0x38bdf8, 0xffffff] : [0xf97316, 0xfef08a], 4.0);
        }
      }

      // 1. Boost pads
      for (const pad of this.boostPads) {
        if (pad.cd > 0) pad.cd = Math.max(0, pad.cd - dt);
        pad.mesh.scale.setScalar(1 + Math.sin(this.elapsed * 6 + pad.x) * 0.09);
        if (pad.cd <= 0 && Math.hypot(this.px - pad.x, this.pz - pad.z) < 2.2) {
          pad.cd = 3.2;
          this.speedBoostTimer = 2.8;
          this.audio.playDash();
          void hapticTap('medium');
          this.spawnParticleBurst(pad.x, 0.5, pad.z, 12, [0xfacc15, 0xec4899], 4.8);
        }
      }

      // 2. Move & animate 3 AI racing rivals around the oval circuit
      const playerContinuous = this.raceGateIndex;
      let aheadCount = 0;
      for (const r of this.raceRivals) {
        if (!this.raceFinished && r.progress < this.raceTotalGates) {
          const gap = playerContinuous - r.progress;
          const rubber = clamp(1 + gap * 0.11, 0.94, 1.34);
          const onFinalLap = r.progress >= (this.raceTotalLaps - 1) * gatesPerLap;
          r.progress += r.speed * rubber * (onFinalLap ? 1.12 : 1.0) * dt;
        }
        const a = Math.PI / 2 - (r.progress / gatesPerLap) * Math.PI * 2;
        const rx = Math.cos(a) * (16.5 + r.laneOffset);
        const rz = 7.0 + Math.sin(a) * (10.5 + r.laneOffset);
        const tx = Math.sin(a) * (16.5 + r.laneOffset);
        const tz = -Math.cos(a) * (10.5 + r.laneOffset);
        const facing = Math.atan2(tx, tz);
        r.rig.root.position.set(rx, isBike ? 0.35 : 0, rz);
        r.rig.root.rotation.y = facing;
        r.walkPhase += dt * (isBike ? 13 : 11);
        animateCharacterRig(r.rig, dt, this.elapsed, isBike ? 6.5 : 5.8, r.walkPhase, { baseScale: 1.0 });
        if (r.bike) {
          r.bike.position.set(rx, 0, rz);
          r.bike.rotation.y = facing;
          r.bike.rotation.z = 0.2;
          r.rig.root.rotation.z = 0.18;
          const { wFront, wBack, wheels } = r.bike.userData as {
            wFront?: THREE.Object3D;
            wBack?: THREE.Object3D;
            wheels?: THREE.Object3D[];
          };
          const spin = 24 * dt;
          if (wFront && wBack) {
            wFront.rotation.x += spin;
            wBack.rotation.x += spin;
          }
          if (wheels && wheels.length > 0) {
            for (const w of wheels) w.rotation.x += spin;
          }
        }
        const dist = Math.hypot(this.px - rx, this.pz - rz);
        if (dist < 1.15 && dist > 0.01) {
          this.px += ((this.px - rx) / dist) * 0.14;
          this.pz += ((this.pz - rz) / dist) * 0.14;
        }
        if (r.progress > playerContinuous + 0.15) aheadCount++;
      }
      this.racePlace = 1 + aheadCount;
      }

      // 1.3 Visual trail: rear-wheel turbo sparks & colonial street dust behind the wooden kart
      if (era.missionMode === 'coches_madera' && !this.raceFinished) {
        const pSpeed = Math.hypot(this.pvx, this.pvz);
        const backX = this.px - Math.sin(this.pFacing) * 0.85;
        const backZ = this.pz - Math.cos(this.pFacing) * 0.85;
        if (this.speedBoostTimer > 0 && Math.random() < 0.65) {
          this.spawnParticleBurst(backX, 0.25, backZ, 2, [0xfacc15, 0xf97316, 0xef4444], 2.8);
        } else if (pSpeed > 5.2 && Math.random() < 0.25) {
          this.spawnParticleBurst(backX, 0.16, backZ, 1, [0xd6d3d1, 0xa8a29e], 1.5);
        }
      }

      // A6 — Record & replay Personal-Best Ghost Racer!
      if (!this.raceFinished) {
        this.raceElapsedSec += dt;
        this.ghostSampleAccum += dt;
        if (this.ghostSampleAccum >= 0.15) {
          this.ghostSampleAccum -= 0.15;
          this.ghostRecord.push([
            Math.round(this.px * 100) / 100,
            Math.round(this.pz * 100) / 100,
            Math.round(this.pFacing * 100) / 100,
          ]);
        }
        if (this.ghostMesh && this.ghostPlayback.length > 1) {
          const idxF = this.raceElapsedSec / 0.15;
          const i0 = Math.min(this.ghostPlayback.length - 1, Math.floor(idxF));
          const i1 = Math.min(this.ghostPlayback.length - 1, i0 + 1);
          const frac = idxF - Math.floor(idxF);
          const p0 = this.ghostPlayback[i0];
          const p1 = this.ghostPlayback[i1];
          this.ghostMesh.position.set(
            p0[0] + (p1[0] - p0[0]) * frac,
            0,
            p0[1] + (p1[1] - p0[1]) * frac,
          );
          this.ghostMesh.rotation.y = p0[2];
        }
      }

      // 3. Pulse active checkpoint gate & check player crossing
      if (!this.raceFinished && this.raceWaypoints.length > 0) {
        const activeSlot = this.raceGateIndex % gatesPerLap;
        for (let i = 0; i < this.raceWaypoints.length; i++) {
          const wp = this.raceWaypoints[i];
          const mat = wp.mesh.material as THREE.MeshBasicMaterial;
          if (i === activeSlot) {
            mat.opacity = 0.8 + Math.sin(this.elapsed * 8) * 0.18;
            wp.mesh.scale.setScalar(1 + Math.sin(this.elapsed * 6) * 0.07);
          } else {
            mat.opacity = i === (activeSlot + 1) % gatesPerLap ? 0.34 : 0.1;
            wp.mesh.scale.setScalar(0.92);
          }
        }
        const target = this.raceWaypoints[activeSlot];
        if (Math.hypot(this.px - target.x, this.pz - target.z) < 2.95) {
          this.raceGateIndex++;
          this.audio.playPickup();
          void hapticTap('light');
          this.spawnParticleBurst(target.x, 1.6, target.z, 10, [isBike ? 0xec4899 : 0xfacc15, 0x38bdf8], 4.2);

          if (this.raceGateIndex >= this.raceTotalGates) {
            this.raceFinished = true;
            this.missionTimerSec = null;
            if (this.racePlace >= 4) {
              this.showCallout('¡4.º · FUERA DEL PODIO!', '#EF4444');
              void hapticTap('heavy');
              this.phase = 'gameover';
              this.outcome = 'defeat';
              this.callbacks.onPhaseChange('gameover', 'defeat', { ...this.stats }, this.eraIndex);
              this.emitHud(true);
              return;
            }
            this.slowMoTimer = 0.35;
            this.fireworksShowTimer = 4.5;
            this.audio.playStadiumGoalRoar();
            // A6 — Save new personal-best Ghost Racer if faster!
            if (
              this.ghostRecord.length > 4 &&
              (this.ghostBestTime === null || this.raceElapsedSec < this.ghostBestTime)
            ) {
              this.ghostBestTime = this.raceElapsedSec;
              try {
                window.localStorage.setItem(
                  `cronicas_ghost_v1_${era.id}`,
                  JSON.stringify({ time: Math.round(this.raceElapsedSec * 10) / 10, pts: this.ghostRecord }),
                );
              } catch {
                // Ignore storage quota
              }
              this.spawnFloatingText(
                this.px,
                2.6,
                this.pz,
                `¡RÉCORD ${this.raceElapsedSec.toFixed(1)}s!`,
                '#38BDF8',
              );
            }
            this.spawnParticleBurst(this.px, 2.2, this.pz, 40, [0xfacc15, 0x1d4ed8, 0xdc2626], 7.5);
            const placeTag = this.racePlace === 1 ? '¡1.º LUGAR · ORO!' : this.racePlace === 2 ? '¡2.º LUGAR · PLATA!' : '¡3.º LUGAR · BRONCE!';
            this.showCallout(placeTag, '#FACC15');
            const stars = this.racePlace === 1 ? 3 : this.racePlace === 2 ? 2 : 1;
            if (era.missionMode === 'coches_madera') {
              const reward = this.racePlace === 1 ? 140 : this.racePlace === 2 ? 95 : 65;
              this.walletPlatica += reward;
              this.callbacks.onWalletChange(reward);
              this.callbacks.onArcadeComplete?.('coches', true, this.racePlace);
              this.showCallout(`${placeTag} +${reward} PLATICA`, '#22C55E');
              window.setTimeout(() => {
                if (this.arcadeEraOverride?.missionMode === 'coches_madera') {
                  this.returnToTitle();
                }
              }, 2400);
              this.emitHud(true);
              return;
            }
            this.objectives.forEach((o) => { o.collected = true; });
            this.missionTimerSec = null;
            this.callbacks.onProgressUnlock(this.eraIndex, this.stats.score + (400 - (this.racePlace - 1) * 75), stars);
            this.callbacks.onAchievement?.('first_era');
            this.setDialogue({
              eraId: era.id,
              kind: 'era_decision',
              title: era.title,
              subtitle: era.subtitle,
              yearTag: era.yearLabel,
              locationLabel: era.locationLabel,
              beats: [{ side: 'left', speaker: era.leaderName, role: era.leaderRole, portraitId: era.leaderPortrait, quote: `${placeTag} ${era.leaderResolutionPrompt}`, accentHex: '#FACC15' }],
              choices: era.choices,
            });
          } else if (this.raceGateIndex % gatesPerLap === 0) {
            const nextLap = Math.floor(this.raceGateIndex / gatesPerLap) + 1;
            this.showCallout(nextLap === this.raceTotalLaps ? '¡ÚLTIMA VUELTA!' : `¡VUELTA ${nextLap}/${this.raceTotalLaps}!`, '#FACC15');
            this.audio.playDash();
          }
          this.emitHud(true);
        }
      }
      return;
    }

    // Mini-Boss jumpable shockwave ring in wave/endless mode!
    if ((era.missionMode === 'oleada_resistencia' || this.isEndless) && this.waveCurrent >= 3) {
      if (!this.bossWaveActive) {
        this.bossWaveCooldown -= dt;
        const boss = this.enemies.find((e) => e.name.includes('Jefe') && e.state !== 'stunned');
        if (boss && this.bossWaveCooldown <= 0) {
          this.bossWaveCooldown = 4.8;
          this.bossWaveActive = true;
          this.bossWaveRadius = 1.0;
          this.bossWaveOriginX = boss.x;
          this.bossWaveOriginZ = boss.z;
          if (!this.bossWaveRing) {
            this.bossWaveRing = new THREE.Mesh(
              new THREE.RingGeometry(0.85, 1.0, 28),
              new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
            );
            this.bossWaveRing.rotation.x = -Math.PI / 2;
            this.eraActorsGroup.add(this.bossWaveRing);
          }
          this.bossWaveRing.position.set(boss.x, 0.12, boss.z);
          this.bossWaveRing.visible = true;
          this.audio.playTelegraph();
        }
      } else if (this.bossWaveRing) {
        const prevR = this.bossWaveRadius;
        this.bossWaveRadius += dt * 7.5;
        this.bossWaveRing.scale.setScalar(this.bossWaveRadius);
        const distP = Math.hypot(this.px - this.bossWaveOriginX, this.pz - this.bossWaveOriginZ);
        if (distP >= prevR - 0.3 && distP <= this.bossWaveRadius + 0.3) {
          if (this.py < 0.5) {
            this.damagePlayer(1, 0, this.bossWaveOriginX, this.bossWaveOriginZ);
          } else {
            this.addCombo(1);
            this.showCallout('¡SALTADO!', '#38BDF8');
          }
        }
        if (this.bossWaveRadius >= 14.5) {
          this.bossWaveActive = false;
          this.bossWaveRing.visible = false;
        }
      }
    }

    if (era.missionMode === 'escape_ciudad') {
      for (const pad of this.boostPads) {
        if (pad.cd > 0) pad.cd = Math.max(0, pad.cd - dt);
        pad.mesh.scale.setScalar(1 + Math.sin(this.elapsed * 6 + pad.x) * 0.08);
        if (pad.cd <= 0 && Math.hypot(this.px - pad.x, this.pz - pad.z) < 1.9) {
          pad.cd = 3.5;
          this.speedBoostTimer = 2.8;
          this.audio.playDash();
          void hapticTap('medium');
          this.spawnParticleBurst(pad.x, 0.4, pad.z, 12, [0x06b6d4, 0xffffff], 5.0);
          this.showCallout('¡TURBO!', '#06B6D4');
        }
      }
      if (this.extractionPortal) {
        this.extractionPortal.children[0].scale.setScalar(1 + Math.sin(this.elapsed * 5) * 0.05);
        if (Math.hypot(this.px - 0, this.pz - 19.2) < 2.8) {
          this.completeAllMissionObjectives(`¡ESCAPE EXITOSO! HABLA CON ${era.leaderName.toUpperCase()}`);
        }
      }
    } else if (era.missionMode === 'relevo_mensajero' && this.relayRing) {
      const wp = this.relayWaypoints[this.relayIndex];
      if (wp) {
        this.relayRing.rotation.y += dt * 2.2;
        if (this.targetDist(wp) < (wp.y === undefined ? 2.3 : 1.6)) {
          this.relayIndex += 1;
          this.speedBoostTimer = 2.2;
          this.audio.playPickup();
          void hapticTap('medium');
          this.spawnParticleBurst(wp.x, (wp.y ?? 0) + 1.8, wp.z, 14, [0xfacc15, 0xffffff], 5.2);
          if (this.relayIndex >= this.relayWaypoints.length) {
            this.completeAllMissionObjectives(`¡POSTA COMPLETA! HABLA CON ${era.leaderName.toUpperCase()}`);
          } else {
            const next = this.relayWaypoints[this.relayIndex];
            this.placeRelayRing();
            const bonus = next.seconds ?? 6;
            if (this.missionTimerSec !== null) this.missionTimerSec += bonus;
            this.addCombo(1);
            this.showCallout(`ANILLO ${this.relayIndex}/${this.relayWaypoints.length} · +${bonus}s`, '#FACC15');
          }
        }
      }
    }
  }

  private updateSoccerAndRelic(dt: number): void {
    const era = this.getActiveEra();

    // 1. Update 3D Flashlight in blackout eras
    if (era.isBlackoutEra && this.blackoutDark && this.phase === 'playing') {
      this.flashlight.intensity = 18;
      this.flashlight.position.set(this.px, this.py + 1.5, this.pz);
      this.flashlightTarget.position.set(
        this.px + Math.sin(this.pFacing) * 10,
        0.5,
        this.pz + Math.cos(this.pFacing) * 10,
      );
    } else {
      this.flashlight.intensity = 0;
    }

    // 2. Update Hidden Golden Relic
    if (this.relicMesh && !this.relicCollected) {
      this.relicMesh.rotation.y += dt * 2.8;
      this.relicMesh.position.y = 1.05 + Math.sin(this.elapsed * 4) * 0.18;
      if (Math.hypot(this.px - this.relicMesh.position.x, this.pz - this.relicMesh.position.z) < 1.8) {
        this.relicCollected = true;
        this.relicMesh.visible = false;
        this.callbacks.onRelicFound?.(era.id);
        this.stats.score += 200;
        this.audio.playPickup();
        void hapticTap('heavy');
        this.spawnParticleBurst(this.relicMesh.position.x, 1.2, this.relicMesh.position.z, 20, [0xfacc15, 0xffffff], 5.5);
        this.showCallout('¡RELIQUIA OCULTA! +200', '#FACC15');
      }
    }

    // 3. Update 2001 Atahualpa Soccer Ball Physics (magnet dribble + steal without damage + 2-shot celebration!)
    this.nearBall = false;
    if (this.ballStealCooldown > 0) this.ballStealCooldown = Math.max(0, this.ballStealCooldown - dt);
    if (this.soccerBall && !this.goalScored2001) {
      const distP = Math.hypot(this.px - this.bx, this.pz - this.bz);
      if (!this.playerHasBall && this.ballStealCooldown <= 0 && distP < 1.55 && this.by < 1.7) {
        this.playerHasBall = true;
        this.bvx = 0;
        this.bvy = 0;
        this.bvz = 0;
        void hapticTap('light');
      }
      this.nearBall = this.playerHasBall || distP < 2.5;

      if (this.playerHasBall) {
        // Magnetic dribble glued right in front of player's feet!
        const hSpd = Math.hypot(this.pvx, this.pvz);
        this.bx = this.px + Math.sin(this.pFacing) * 0.92;
        this.bz = this.pz + Math.cos(this.pFacing) * 0.92;
        this.by = 0.42 + (hSpd > 0.4 ? Math.abs(Math.sin(this.walkPhase * 1.6)) * 0.06 : 0);
        this.soccerBall.rotation.x += hSpd * dt * 1.8;

        // Defenders try to STEAL the ball (no HP damage!)
        for (let i = 0; i < 2; i++) {
          const def = this.enemies[i];
          if (def && def.state !== 'stunned' && Math.hypot(def.x - this.px, def.z - this.pz) < 1.35) {
            this.playerHasBall = false;
            this.ballStealCooldown = 0.95;
            this.bvx = (def.x - this.px) * 6 + (Math.random() - 0.5) * 6;
            this.bvz = 7.8;
            this.bvy = 1.6;
            def.state = 'recover';
            def.stateTimer = 1.1;
            this.audio.playLand();
            void hapticTap('medium');
            this.showCallout('¡TE LA QUITARON!', '#38BDF8');
            break;
          }
        }
      } else {
        this.bvy -= 18 * dt;
        this.bx += this.bvx * dt;
        this.by += this.bvy * dt;
        this.bz += this.bvz * dt;
        if (this.by <= 0.42) {
          this.by = 0.42;
          this.bvy = Math.abs(this.bvy) > 1.5 ? Math.abs(this.bvy) * 0.45 : 0;
          const drag = Math.exp(-3.2 * dt);
          this.bvx *= drag;
          this.bvz *= drag;
        }
      }

      // Goalkeeper AI (3rd enemy patrols goal mouth)
      const gk = this.enemies[2];
      if (gk) {
        const targetGx = clamp(this.bx * 0.72, -3.5, 3.5);
        gk.x += (targetGx - gk.x) * Math.min(1, dt * 3.8);
        gk.z = -8.4;
        if (!this.playerHasBall && Math.hypot(gk.x - this.bx, gk.z - this.bz) < 1.25 && this.bvz < 0 && this.by < 2.3) {
          this.bvz = Math.abs(this.bvz) * 0.7;
          this.bvx = (Math.random() - 0.5) * 10;
          this.audio.playLand();
          this.showCallout('¡ATAJADA!', '#38BDF8');
        }
      }

      // Check GOAL!
      if (this.bz < -9.85 && Math.abs(this.bx) < 4.35 && this.by < 3.25) {
        this.goalScored2001 = true;
        this.playerHasBall = false;
        this.soccerBall.visible = false;
        this.slowMoTimer = 0.32;
        this.clearInputs();
        this.world.setStadiumGoalScored(true, this.renderer.capabilities.getMaxAnisotropy());
        this.audio.playStadiumGoalRoar();
        this.audio.playStadiumHorn();
        this.fireworksShowTimer = 5.5;
        this.callbacks.onAchievement?.('gol_2001');
        void hapticTap('heavy');

        // Spawn 2 yellow teammates running to celebrate with player
        this.spawnAlly(this.px - 2.2, this.pz + 1.0, true, 0, true);
        this.spawnAlly(this.px + 2.2, this.pz + 1.0, true, 1, true);

        // Spawn 10 realistic full-body cheering fans in north stand front row (8 yellow, 2 blue!)
        const skins = [0xe0b28e, 0xd1946a, 0xc98b63, 0x9e6240, 0xd9a17b];
        const hats: CharacterLook['hatStyle'][] = ['none', 'cap', 'panama', 'none', 'cap'];
        for (let i = 0; i < 10; i++) {
          const isBlue = i === 3 || i === 7; // 8 yellow, 2 blue!
          const fanRig = buildAnimatedCharacter(
            {
              skinColor: skins[i % skins.length],
              coatColor: isBlue ? 0x1d4ed8 : 0xfacc15,
              pantsColor: isBlue ? 0xfacc15 : 0x1e3a8a,
              accentColor: 0xdc2626,
              hatStyle: hats[i % hats.length],
              hatColor: isBlue ? 0x1d4ed8 : 0xfacc15,
              hairStyle: i % 3 === 0 ? 'curly' : i % 3 === 1 ? 'short' : 'long',
            },
            'ally',
            this.shadowTex,
            1.02,
          );
          fanRig.root.position.set(-7.2 + i * 1.6, 2.08, -15.35);
          fanRig.root.rotation.y = 0; // Facing the pitch/camera!
          this.eraActorsGroup.add(fanRig.root);
          this.celebrationFans.push(fanRig);
        }

        this.cutscene = {
          kind: 'gol_2001',
          timer: 7.5,
          shot: 'player',
          caption: '¡GOOOOOL! · 7 NOV 2001',
          subtext: 'ECUADOR 1 - 1 URUGUAY · ¡CLASIFICADOS AL MUNDIAL!',
        };
        this.emitHud(true);
        return;
      }
      // Keep ball inside pitch walls
      if (Math.abs(this.bx) > 18.4) {
        this.bx = Math.sign(this.bx) * 18.4;
        this.bvx = -this.bvx * 0.7;
      }
      if (this.bz > 19.6) {
        this.bz = 19.6;
        this.bvz = -this.bvz * 0.7;
      } else if (this.bz < -9.8 && Math.abs(this.bx) >= 4.35) {
        this.bz = -9.8;
        this.bvz = Math.abs(this.bvz) * 0.65;
      }
      this.soccerBall.position.set(this.bx, this.by, this.bz);
      this.soccerBall.rotation.x += this.bvz * dt * 1.4;
      this.soccerBall.rotation.z -= this.bvx * dt * 1.4;
    }

    // 4. Update 3D Compass Arrow pointing to active target
    let tx: number | null = null;
    let tz: number | null = null;
    if (era.missionMode === 'marcha_olimpica' || era.missionMode === 'ciclismo_cumbre') {
      const wp = this.raceWaypoints[this.raceGateIndex % (this.raceWaypoints.length || 1)];
      if (wp) { tx = wp.x; tz = wp.z; }
    } else if (era.missionMode === 'partido_gol_2001' && !this.goalScored2001) {
      if (!this.playerHasBall) {
        tx = this.bx; tz = this.bz;
      } else {
        tx = 0; tz = -9.8;
      }
    } else if (era.missionMode === 'escape_ciudad' && !this.objectives.every((o) => o.collected)) {
      tx = 0; tz = 19.2;
    } else if (era.missionMode === 'relevo_mensajero' && this.relayWaypoints[this.relayIndex] && !this.objectives.every((o) => o.collected)) {
      tx = this.relayWaypoints[this.relayIndex].x;
      tz = this.relayWaypoints[this.relayIndex].z;
    } else {
      let bestDist = Infinity;
      for (const o of this.objectives) {
        if (o.collected) continue;
        const d = Math.hypot(this.px - o.spec.x, this.pz - o.spec.z);
        if (d < bestDist) {
          bestDist = d;
          tx = o.spec.x;
          tz = o.spec.z;
        }
        if (o.spec.y !== undefined) break;
      }
      if (tx === null && !this.isEndless) {
        tx = LEADER_POS.x;
        tz = LEADER_POS.z;
      }
    }
    if (tx !== null && tz !== null && this.phase === 'playing' && !this.activeDialogue && !this.cutscene && !this.isFreeRoam) {
      const ang = Math.atan2(tx - this.px, tz - this.pz);
      this.compassArrow.visible = true;
      this.compassArrow.position.set(this.px + Math.sin(ang) * 1.55, this.py + 0.35 + Math.sin(this.elapsed * 6) * 0.08, this.pz + Math.cos(ang) * 1.55);
      this.compassArrow.rotation.y = ang;
    } else {
      this.compassArrow.visible = false;
    }
  }

  private launchEraIntroCutscene(era: EraDefinition): void {
    this.clearInputs();
    // 4 solemn, name-free commemorative intros for Memoria Cívica chapters
    const memorials: Record<string, { caption: string; subtext: string }> = {
      era_1988_yambo_restrepo: {
        caption: 'En memoria de quienes buscaron la verdad',
        subtext: 'La persistencia ciudadana es más fuerte que el silencio.',
      },
      era_2018_nos_faltan_3: {
        caption: 'Que la voz libre nunca se apague',
        subtext: 'En homenaje a quienes informan con valentía.',
      },
      era_2022_pusuqui: {
        caption: 'Justicia, dignidad y no repetición',
        subtext: 'Que ninguna vida vuelva a ser silenciada.',
      },
      era_2024_malvinas: {
        caption: 'Cuidar la niñez es cuidar el futuro',
        subtext: 'Unidos en respeto, memoria y esperanza.',
      },
    };
    if (era.isMemorial && memorials[era.id]) {
      const m = memorials[era.id];
      this.audio.playMemorialChime();
      this.cutscene = { kind: 'memorial', timer: 3.8, caption: m.caption, subtext: m.subtext };
      this.emitHud(true);
      return;
    }

    this.audio.playEraMotif(era.sortYear);
    if (era.id === 'era_2024_quitofest_lolabum') {
      this.cutscene = {
        kind: 'tiktok',
        timer: 5.8,
        handle: '@DaniloNobita · Parodia',
        caption: 'Danilo Nobita: cuando se va la luz pero toca subir trend',
        subtext: '♪ Sonido original — Apagón Remix (Parodia)',
      };
    } else if (era.id === 'era_1996_abdala') {
      this.cutscene = {
        kind: 'intro_dance',
        timer: 3.8,
        caption: '¡Abdalón Búcaro prende la tarima!',
        subtext: 'Luces, micrófono y promesas en el malecón',
      };
    } else if (era.id === 'era_2001_clasificacion') {
      this.cutscene = {
        kind: 'story_pan',
        timer: 3.0,
        caption: '7 DE NOVIEMBRE DE 2001 · ATAHUALPA',
        subtext: 'Minuto 72 · Ecuador 0 - 1 Uruguay · ¡Un gol al Mundial!',
      };
    } else {
      this.cutscene = {
        kind: 'story_pan',
        timer: 2.7,
        caption: `${era.yearLabel} · ${era.title.toUpperCase()}`,
        subtext: era.missionModeLabel,
      };
    }
    this.emitHud(true);
  }

  private getNearbyPrompt(): string | null {
    if (this.phase !== 'playing' || this.activeDialogue || this.cutscene) return null;
    if (this.isFreeRoam) return this.openWorld?.people.prompt() ?? null;
    const era = this.getActiveEra();
    if (
      era.missionMode === 'partido_gol_2001' ||
      era.missionMode === 'marcha_olimpica' ||
      era.missionMode === 'ciclismo_cumbre' ||
      era.missionMode === 'coches_madera' ||
      era.missionMode === 'ecuavoley_arcade'
    ) return null;

    if (
      this.hasOutdoorProps &&
      this.foodStallCooldown <= 0 &&
      Math.hypot(this.px - this.foodPos.x, this.pz - this.foodPos.z) < 3.5
    ) {
      return 'Probar Comida Típica · +1 Vida';
    }
    if (
      this.hasOutdoorProps &&
      this.espumillaCooldown <= 0 &&
      Math.hypot(this.px - this.espumillaPos.x, this.pz - this.espumillaPos.z) < 3.5
    ) {
      return 'Probar Espumilla · Súper Velocidad';
    }
    if (
      this.hasOutdoorProps &&
      this.musiciansCooldown <= 0 &&
      Math.hypot(this.px - this.musiciansPos.x, this.pz - this.musiciansPos.z) < 3.6
    ) {
      return 'Escuchar Músicos · Reclutar Vecinos';
    }
    if (
      this.hasOutdoorProps &&
      this.hydrantCooldown <= 0 &&
      Math.hypot(this.px - this.hydrantPos.x, this.pz - this.hydrantPos.z) < 3.4
    ) {
      return 'Abrir Hidrante · Mojar Guardias';
    }
    if (
      this.hasOutdoorProps &&
      this.fireworksCooldown <= 0 &&
      Math.hypot(this.px - this.fireworksPos.x, this.pz - this.fireworksPos.z) < 3.4
    ) {
      return 'Encender Camaretas · Distraer Guardias';
    }
    if (
      this.hasOutdoorProps &&
      !this.easterEggFound &&
      Math.hypot(this.px - this.easterEggPos.x, this.pz - this.easterEggPos.z) < 3.2
    ) {
      return 'Explorar Secreto Ecuatoriano · +$35';
    }
    if (
      this.petRig &&
      this.petPetCooldown <= 0 &&
      Math.hypot(this.px - this.petX, this.pz - this.petZ) < 2.9
    ) {
      return 'Acariciar a tu Mascota · ♥';
    }

    if (era.missionMode === 'tertulia_vasija_1950') {
      const nextStep = this.objectives.find((o) => !o.collected);
      if (nextStep && Math.hypot(this.px - nextStep.spec.x, this.pz - nextStep.spec.z) < 3.6) {
        if (nextStep.spec.id === 'vasija_1_cuadro') return 'Contemplar · Cuadro «El Origen»';
        if (nextStep.spec.id === 'vasija_6_danzante') return 'Tocar · Danzante con Guitarra';
        return `Escribir · ${nextStep.spec.label}`;
      }
    } else if (era.missionMode === 'encender_protesta') {
      for (const obj of this.objectives) {
        if (!obj.collected && this.targetDist(obj.spec) < 3.0) {
          return `Mantén · ${obj.spec.label}`;
        }
      }
    } else if (era.missionMode === 'transmision_ritmo' || era.missionMode === 'diablada_ritmo') {
      for (const obj of this.objectives) {
        if (!obj.collected && this.targetDist(obj.spec) < 3.4) {
          return era.missionMode === 'diablada_ritmo'
            ? `Ritmo · ${obj.spec.label}`
            : `Calibrar · ${obj.spec.label}`;
        }
      }
    } else if (era.missionMode === 'sabotaje_corrupcion') {
      for (const obj of this.objectives) {
        if (!obj.collected && this.targetDist(obj.spec) < 3.6) {
          return `Desmantelar · ${obj.spec.label} (${obj.hp})`;
        }
      }
    }

    const distLeader = Math.hypot(this.px - LEADER_POS.x, this.pz - LEADER_POS.z);
    if (distLeader < 3.6) {
      const done = this.objectives.every((o) => o.collected);
      return done ? `Decidir · ${era.leaderName}` : `Hablar · ${era.leaderName}`;
    }
    const distInformant = Math.hypot(this.px - INFORMANT_POS.x, this.pz - INFORMANT_POS.z);
    if (distInformant < 3.3) {
      return `Hablar · ${era.informantName}`;
    }
    for (const npc of this.roleNpcs) {
      if (npc.cooldown <= 0 && Math.hypot(this.px - npc.x, this.pz - npc.z) < 2.8) {
        return npc.label;
      }
    }
    return null;
  }

  private resetEcuavoleyPoint(playerServes: boolean): void {
    this.vbx = 0;
    this.vby = 3.2;
    this.vbz = playerServes ? 9.8 : -0.5;
    this.vvx = (Math.random() - 0.5) * 2.0;
    this.vvy = 5.4;
    this.vvz = playerServes ? 0.3 : 5.4;
    this.ecuavoleyTouches = 0;
    this.ecuavoleyLastSide = playerServes ? 'player' : 'cpu';
    this.ecuavoleyLastTeam = playerServes ? 'player' : 'cpu';
    this.ecuavoleyServeTimer = 0.45;
    this.ecuavoleyTouchCd = 0.2;
  }

  private scoreEcuavoleyRally(rallyWinner: 'player' | 'cpu', reasonLabel?: string): void {
    // REGLA OFICIAL DE ECUAVÓLEY: solo el equipo que saca anota PUNTO; si gana el receptor es ¡CAMBIO!
    if (rallyWinner === this.ecuavoleyServing) {
      if (rallyWinner === 'player') {
        this.ecuavoleyPlayerPts += 1;
        this.showCallout(
          reasonLabel ? `${reasonLabel} · ¡PUNTO! (${this.ecuavoleyPlayerPts}-${this.ecuavoleyCpuPts})` : `¡PUNTO ECUADOR! (${this.ecuavoleyPlayerPts}-${this.ecuavoleyCpuPts})`,
          '#22C55E',
        );
        this.audio.playRefereeWhistle();
        this.audio.playStadiumGoalRoar();
      } else {
        this.ecuavoleyCpuPts += 1;
        this.showCallout(
          reasonLabel ? `${reasonLabel} · PUNTO RIVAL (${this.ecuavoleyPlayerPts}-${this.ecuavoleyCpuPts})` : `PUNTO RIVAL (${this.ecuavoleyPlayerPts}-${this.ecuavoleyCpuPts})`,
          '#EF4444',
        );
        this.audio.playRefereeWhistle();
        this.audio.playOnomatopoeia('chuta');
      }
    } else {
      this.ecuavoleyServing = rallyWinner;
      this.showCallout(
        rallyWinner === 'player' ? '¡CAMBIO · SACA TU EQUIPO!' : '¡CAMBIO · SACA EL RIVAL!',
        rallyWinner === 'player' ? '#FACC15' : '#F97316',
      );
      this.audio.playRefereeWhistle();
    }
    this.emitHud(true);

    // Set oficial a 12 puntos (con diferencia de 2 si empatan 11-11)
    const pWin = this.ecuavoleyPlayerPts >= 12 && this.ecuavoleyPlayerPts - this.ecuavoleyCpuPts >= 2;
    const cWin = this.ecuavoleyCpuPts >= 12 && this.ecuavoleyCpuPts - this.ecuavoleyPlayerPts >= 2;
    if (pWin || cWin) {
      if (pWin) {
        this.walletPlatica += 150;
        this.callbacks.onWalletChange(150);
        this.fireworksShowTimer = 4.5;
        this.spawnParticleBurst(this.px, 2.2, this.pz, 40, [0xfacc15, 0x1d4ed8, 0xdc2626], 6.8);
        this.showCallout('¡CAMPEÓN DE ECUAVÓLEY! +150 PLATICA', '#FACC15');
      } else {
        this.showCallout('¡SET PARA EL RIVAL! INTENTA LA REVANCHA', '#F97316');
      }
      this.callbacks.onArcadeComplete?.('ecuavoley', pWin);
      window.setTimeout(() => {
        if (this.arcadeEraOverride?.missionMode === 'ecuavoley_arcade') {
          this.returnToTitle();
        }
      }, 2400);
      this.vBall = null;
      return;
    }
    this.resetEcuavoleyPoint(this.ecuavoleyServing === 'player');
  }

  private hitEcuavoleyBall(isSpike: boolean): void {
    if (!this.vBall || this.ecuavoleyTouchCd > 0) return;
    const dist = Math.hypot(this.px - this.vbx, this.pz - this.vbz);
    if (dist > 3.8 || this.vby > 4.6) return;
    this.ecuavoleyTouchCd = 0.28;
    this.ecuavoleyTouches += 1;
    this.ecuavoleyLastTeam = 'player';
    if (this.ecuavoleyTouches > 3) {
      this.scoreEcuavoleyRally('cpu', '¡4 TOQUES!');
      return;
    }
    // Dynamic aim based on player position & joystick (always lands cleanly INSIDE opponent court!)
    const targetX = clamp(
      this.px * 0.55 + this.joyX * 4.8 + (Math.random() - 0.5) * 2.2,
      -7.2,
      7.2,
    );
    const targetZ = isSpike
      ? clamp(-2.2 + this.joyY * 2.4 + (Math.random() - 0.5) * 1.2, -4.6, 1.8)
      : clamp(-1.2 + this.joyY * 2.2 + (Math.random() - 0.5) * 1.4, -3.8, 2.2);

    // Exact ballistic parabola: clears the 2.85m net at z = 4.5 AND lands right on (targetX, targetZ)!
    const g = 9.8;
    const fNet = clamp((4.5 - this.vbz) / Math.min(-0.2, targetZ - this.vbz), 0.14, 0.86);
    const minNetHeight = isSpike ? 3.18 : 3.75;
    const linearYAtNet = this.vby + fNet * (0.36 - this.vby);
    const neededArc = Math.max(0.18, minNetHeight - linearYAtNet);
    const tClearNet = Math.sqrt(neededArc / Math.max(0.08, 0.5 * g * fNet * (1 - fNet)));
    const baseFlight = isSpike ? 0.78 : 1.28;
    const flightTime = clamp(Math.max(baseFlight, tClearNet), 0.65, 1.65);

    this.vvx = (targetX - this.vbx) / flightTime;
    this.vvz = (targetZ - this.vbz) / flightTime;
    this.vvy = (0.36 - this.vby + 0.5 * g * flightTime * flightTime) / flightTime;
    if (isSpike) {
      // 1.1 Game Juice (hitstop + camera punch) + 1.3 Visual comet trail!
      this.slowMoTimer = 0.14;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.34);
      this.ecuavoleySpikeTrailTimer = 0.9;
    }
    this.audio.playDenuncia(1);
    void hapticTap(isSpike ? 'heavy' : 'medium');
    this.spawnParticleBurst(this.vbx, this.vby, this.vbz, 10, [0xfacc15, 0x38bdf8], 4.2);
    this.showCallout(isSpike ? '¡GANCHO!' : '¡COLOCADA!', '#FACC15');
    this.emitHud(true);
  }

  private updateEcuavoley(dt: number): void {
    const era = this.getActiveEra();
    if (era.missionMode !== 'ecuavoley_arcade' || !this.vBall) return;
    if (this.ecuavoleyServeTimer > 0) this.ecuavoleyServeTimer = Math.max(0, this.ecuavoleyServeTimer - dt);
    if (this.ecuavoleyTouchCd > 0) this.ecuavoleyTouchCd = Math.max(0, this.ecuavoleyTouchCd - dt);

    this.vvy -= 9.8 * dt;
    this.vbx += this.vvx * dt;
    this.vby += this.vvy * dt;
    this.vbz += this.vvz * dt;

    // Reset touch counter when ball crosses net (z = 4.5)
    const curSide: 'player' | 'cpu' = this.vbz >= 4.5 ? 'player' : 'cpu';
    if (curSide !== this.ecuavoleyLastSide) {
      this.ecuavoleyLastSide = curSide;
      this.ecuavoleyTouches = 0;
    }

    if (Math.abs(this.vbz - 4.5) < 0.32 && this.vby < 2.85 && this.vby > 0.6) {
      this.vvz *= -0.45;
      this.vbz = this.vbz < 4.5 ? 4.1 : 4.9;
    }

    this.vBall.position.set(this.vbx, Math.max(0.36, this.vby), this.vbz);
    this.vBall.rotation.x += dt * 4.5;
    this.vBall.rotation.z += dt * 3.0;
    if (this.ecuavoleySpikeTrailTimer > 0) {
      this.ecuavoleySpikeTrailTimer = Math.max(0, this.ecuavoleySpikeTrailTimer - dt);
      if (Math.random() < 0.75) {
        this.spawnParticleBurst(this.vbx, this.vby, this.vbz, 2, [0xfacc15, 0x38bdf8, 0xffffff], 1.6);
      }
    }

    if (this.vLandingRing) {
      this.vLandingRing.position.set(clamp(this.vbx, -9.0, 9.0), 0.1, clamp(this.vbz, -6.2, 15.2));
      const inReach = Math.hypot(this.px - this.vbx, this.pz - this.vbz) < 3.6 && this.vbz > 4.5;
      (this.vLandingRing.material as THREE.MeshBasicMaterial).color.setHex(inReach ? 0x22c55e : 0xfacc15);
    }

    // 1. 3 RIVALES IA EN CANCHA NORTE (pasan entre ellos 1->2->3 y colocan/rematan!)
    let closestCpu = this.ecuavoleyCpuRigs[0];
    let bestCpuDist = Infinity;
    for (const c of this.ecuavoleyCpuRigs) {
      const d = Math.hypot(c.x - this.vbx, c.z - this.vbz);
      if (d < bestCpuDist) { bestCpuDist = d; closestCpu = c; }
    }
    for (const cpu of this.ecuavoleyCpuRigs) {
      const chase = this.vbz < 4.5 && cpu === closestCpu;
      const tx = chase ? clamp(this.vbx, -8.2, 8.2) : cpu.homeX;
      const tz = chase ? clamp(this.vbz, -5.6, 3.4) : cpu.homeZ;
      const dx = tx - cpu.x;
      const dz = tz - cpu.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.2) {
        const spd = Math.min(7.5, d * 4.8);
        cpu.x += (dx / d) * spd * dt;
        cpu.z += (dz / d) * spd * dt;
        cpu.rig.root.position.set(cpu.x, 0, cpu.z);
        cpu.rig.root.rotation.y = Math.atan2(dx, dz);
        animateCharacterRig(cpu.rig, dt, this.elapsed, spd, this.elapsed * 8, { baseScale: 1.0 });
      }
      if (
        this.ecuavoleyTouchCd <= 0 &&
        this.vbz < 4.3 &&
        this.vby < 2.6 &&
        this.vvy < 0 &&
        Math.hypot(cpu.x - this.vbx, cpu.z - this.vbz) < 2.2
      ) {
        this.ecuavoleyTouchCd = 0.34;
        this.ecuavoleyTouches += 1;
        this.ecuavoleyLastTeam = 'cpu';
        if (this.ecuavoleyTouches < 2 && this.ecuavoleyCpuRigs.length >= 2) {
          // Pase interno entre compañeros rivales (Servidor -> Colocador)
          const setter = this.ecuavoleyCpuRigs[0] === cpu ? this.ecuavoleyCpuRigs[1] : this.ecuavoleyCpuRigs[0];
          const ft = 0.95;
          this.vvx = (setter.homeX - this.vbx) / ft;
          this.vvz = (setter.homeZ - this.vbz) / ft;
          this.vvy = 6.2;
          this.audio.playPickup();
        } else {
          // Ataque rival sobre la red hacia cancha sur!
          const retX = clamp((Math.random() - 0.5) * 14.0, -7.8, 7.8);
          const retZ = 7.4 + Math.random() * 6.4;
          const ft = 1.42;
          this.vvx = (retX - this.vbx) / ft;
          this.vvz = (retZ - this.vbz) / ft;
          this.vvy = 8.6;
          this.audio.playPickup();
          this.spawnParticleBurst(this.vbx, this.vby, this.vbz, 6, [0xef4444, 0xffffff], 3.0);
        }
      }
    }

    // 2. 2 COMPAÑEROS IA ACTIVOS EN TU EQUIPO (Servidor y Volador — reciben, te alzan y rematan si les pasas!)
    let closestMate = this.ecuavoleyTeamRigs[0];
    let bestMateDist = Infinity;
    for (const m of this.ecuavoleyTeamRigs) {
      const d = Math.hypot(m.x - this.vbx, m.z - this.vbz);
      if (d < bestMateDist) { bestMateDist = d; closestMate = m; }
    }
    const playerDistToBall = Math.hypot(this.px - this.vbx, this.pz - this.vbz);
    for (const mate of this.ecuavoleyTeamRigs) {
      // El compañero persigue la bola si está más cerca que el jugador (o si el jugador le dio una asistencia!)
      const chase = this.vbz > 4.5 && mate === closestMate && (bestMateDist < playerDistToBall - 0.8 || this.ecuavoleyTouches >= 1);
      const tx = chase ? clamp(this.vbx, -8.2, 8.2) : mate.homeX;
      const tz = chase ? clamp(this.vbz, 6.0, 14.2) : mate.homeZ;
      const dx = tx - mate.x;
      const dz = tz - mate.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.2) {
        const spd = Math.min(7.4, d * 4.6);
        mate.x += (dx / d) * spd * dt;
        mate.z += (dz / d) * spd * dt;
        mate.rig.root.position.set(mate.x, 0, mate.z);
        mate.rig.root.rotation.y = Math.atan2(dx, dz);
        animateCharacterRig(mate.rig, dt, this.elapsed, spd, this.elapsed * 8, { baseScale: 1.0 });
      }
      if (
        this.ecuavoleyTouchCd <= 0 &&
        this.vbz > 4.7 &&
        this.vby < 2.35 &&
        this.vvy < 0 &&
        playerDistToBall > 2.4 &&
        Math.hypot(mate.x - this.vbx, mate.z - this.vbz) < 2.2
      ) {
        this.ecuavoleyTouchCd = 0.34;
        this.ecuavoleyTouches += 1;
        this.ecuavoleyLastTeam = 'player';
        if (this.ecuavoleyTouches < 3 && this.ecuavoleyTouches === 1) {
          // ¡Tu compañero recibe y te la alza alta para que coloques o hagas gancho!
          const ft = 1.08;
          this.vvx = (this.px - this.vbx) / ft;
          this.vvz = (clamp(this.pz - 0.6, 6.2, 13.5) - this.vbz) / ft;
          this.vvy = 7.0;
          this.audio.playPickup();
          this.showCallout(`${mate.role.toUpperCase()} TE LA ALZA (1/3)`, '#38BDF8');
        } else {
          // ¡Tu compañero remata / coloca al otro lado (tras tu asistencia o en el 3.er toque)!
          const targetX = clamp((Math.random() - 0.5) * 12.0, -7.2, 7.2);
          const targetZ = -2.2;
          const ft = 1.2;
          this.vvx = (targetX - this.vbx) / ft;
          this.vvz = (targetZ - this.vbz) / ft;
          this.vvy = 8.4;
          this.audio.playDenuncia(1);
          this.spawnParticleBurst(this.vbx, this.vby, this.vbz, 8, [0x22c55e, 0xfacc15], 3.8);
          this.showCallout(`¡${mate.role.toUpperCase()} COLOCA!`, '#22C55E');
        }
        this.emitHud(true);
      }
    }

    // Ground hit -> evaluar fuera de cancha y regla oficial de Cambio / Punto!
    if (this.vby <= 0.38) {
      const outOfBounds = Math.abs(this.vbx) > 9.15 || this.vbz < -6.4 || this.vbz > 15.4;
      if (outOfBounds) {
        const winner: 'player' | 'cpu' = this.ecuavoleyLastTeam === 'player' ? 'cpu' : 'player';
        this.scoreEcuavoleyRally(winner, '¡BOLA FUERA!');
      } else {
        const onCpuSide = this.vbz < 4.5;
        this.scoreEcuavoleyRally(onCpuSide ? 'player' : 'cpu');
      }
    }
  }

  private updatePet(dt: number): void {
    if (!this.petRig) return;
    const pet = this.petRig;
    if (this.phase === 'shop') {
      // Position pet on the LEFT side right next to the owner so the right-side Bazar panel never covers it
      const shopPetY = pet.petId === 'condor' ? 1.68 + Math.sin(this.elapsed * 3.0) * 0.1 : 0;
      pet.root.position.set(this.px - 0.88, shopPetY, this.pz + 0.35);
      pet.root.rotation.y = this.pFacing;
      if (pet.wingL && pet.wingR) {
        const flap = Math.sin(this.elapsed * 5.2) * 0.25;
        pet.wingL.rotation.z = flap;
        pet.wingR.rotation.z = -flap;
      }
      return;
    }

    if (pet.petId === 'condor') {
      this.petAngle += dt * 1.15;
      const r = 3.2;
      const cx = this.px + Math.cos(this.petAngle) * r;
      const cz = this.pz + Math.sin(this.petAngle) * r;
      pet.root.position.set(cx, (this.openWorld ? this.py : 0) + 4.4 + Math.sin(this.elapsed * 2.4) * 0.35, cz);
      pet.root.rotation.y = -this.petAngle;
      if (pet.wingL && pet.wingR) {
        const flap = Math.sin(this.elapsed * 6.5) * 0.28;
        pet.wingL.rotation.z = flap;
        pet.wingR.rotation.z = -flap;
      }
      // 2.2 Cóndor active skill: signals hidden Relic location with a golden beacon pillar!
      if (this.phase === 'playing' && !this.activeDialogue && !this.cutscene) {
        this.petSkillTimer -= dt;
        if (this.petSkillTimer <= 0) {
          this.petSkillTimer = 18;
          if (this.relicMesh && !this.relicCollected) {
            const rx = this.relicMesh.position.x;
            const rz = this.relicMesh.position.z;
            this.spawnParticleBurst(rx, 2.2, rz, 26, [0xfacc15, 0x38bdf8, 0xffffff], 6.0);
            this.audio.playPickup();
            this.showCallout('¡CÓNDOR SEÑALA LA RELIQUIA!', '#38BDF8');
          }
        }
      }
      if (this.gliding || this.freeRoamVehicle === 'helicopter') {
        const sideX = Math.cos(this.pFacing) * 2.6;
        const sideZ = -Math.sin(this.pFacing) * 2.6;
        this.petX += (this.px + sideX - this.petX) * Math.min(1, dt * 6);
        this.petZ += (this.pz + sideZ - this.petZ) * Math.min(1, dt * 6);
        pet.root.position.set(this.petX, this.py + 1.6 + Math.sin(this.elapsed * 4) * 0.25, this.petZ);
        pet.root.rotation.y = this.pFacing;
      }
      return;
    }

    // Interactive Open-World Pet behaviors:
    // 1) Co-pilot in vehicles (Firulais/Cuy/Tortuga sit beside you!)
    // 2) Firulais barks to warn you when Chapa is chasing
    this.petBarkCooldown = Math.max(0, this.petBarkCooldown - dt);
    if (pet.petId === 'firulais' && this.openWorld && this.openWorld.wanted.getStars() > 0 && this.petBarkCooldown <= 0) {
      this.petBarkCooldown = 7;
      ambientDrivingAudio.playDogBark();
      this.showCallout('FIRULAIS AVISA: CHAPA CERCA', '#FACC15');
    }
    if (this.isDriving() && this.freeRoamVehicle !== 'bike' && this.freeRoamVehicle !== 'moto') {
      const rightX = Math.cos(this.pFacing) * 0.55;
      const rightZ = -Math.sin(this.pFacing) * 0.55;
      this.petX = this.px + rightX;
      this.petZ = this.pz + rightZ;
      pet.root.position.set(this.petX, this.py + 1.05, this.petZ);
      pet.root.rotation.y = this.pFacing;
      if (pet.tail) pet.tail.rotation.z = Math.sin(this.elapsed * 18) * 0.55;
      return;
    }

    const tx = this.px - Math.sin(this.pFacing) * 1.55 + Math.cos(this.pFacing) * 0.9;
    const tz = this.pz - Math.cos(this.pFacing) * 1.55 - Math.sin(this.pFacing) * 0.9;
    const dx = tx - this.petX;
    const dz = tz - this.petZ;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.35) {
      const spd = pet.petId === 'tortuga' ? 4.2 : 7.8;
      this.petX += (dx / dist) * Math.min(dist, spd * dt);
      this.petZ += (dz / dist) * Math.min(dist, spd * dt);
      pet.root.rotation.y = Math.atan2(dx, dz);
    }
    const happyHop = this.petHappyTimer > 0 ? Math.abs(Math.sin(this.elapsed * 16)) * 0.42 : 0;
    const hop = happyHop > 0
      ? happyHop
      : dist > 0.45
        ? Math.abs(Math.sin(this.elapsed * (pet.petId === 'cuy' ? 14 : 10))) * (pet.petId === 'tortuga' ? 0.04 : 0.16)
        : 0;
    const petGround = this.openWorld ? this.openWorld.groundY(this.petX, this.petZ, this.py + 0.5) : 0;
    pet.root.position.set(this.petX, petGround + hop, this.petZ);
    if (pet.tail) {
      pet.tail.rotation.z = Math.sin(this.elapsed * (this.petHappyTimer > 0 ? 22 : 12)) * 0.5;
    }

    // 2.2 Active Pet Skills during live gameplay!
    if (this.phase === 'playing' && !this.activeDialogue && !this.cutscene) {
      this.petSkillTimer -= dt;
      if (this.petSkillTimer <= 0) {
        if (pet.petId === 'firulais') {
          let nearest: EnemyActor | null = null;
          let bestD = 9.5;
          for (const en of this.enemies) {
            if (en.state === 'stunned') continue;
            const d = Math.hypot(en.x - this.px, en.z - this.pz);
            if (d < bestD) { bestD = d; nearest = en; }
          }
          if (nearest) {
            this.petSkillTimer = 14;
            nearest.state = 'stunned';
            nearest.stateTimer = 2.4;
            nearest.hasToken = false;
            triggerCharacterHitFlash(nearest.rig, 0.14);
            this.spawnParticleBurst(nearest.x, 1.3, nearest.z, 14, [0xfacc15, 0xf97316], 4.8);
            this.audio.playPickup();
            this.showCallout('¡GUAU! FIRULAIS TE DEFIENDE', '#FACC15');
          } else {
            this.petSkillTimer = 3;
          }
        } else if (pet.petId === 'cuy') {
          this.petSkillTimer = 10;
          this.walletPlatica += 12;
          this.stats.platica += 12;
          this.callbacks.onWalletChange(12);
          this.spawnFloatingText(this.petX, 1.2, this.petZ, '+$12', '#FB923C');
          this.spawnParticleBurst(this.petX, 0.6, this.petZ, 12, [0xfacc15, 0x22c55e], 3.8);
          this.audio.playOnomatopoeia('billete');
          this.showCallout('¡CUY ENCONTRÓ PLATICA! +12', '#FB923C');
        } else if (pet.petId === 'tortuga') {
          this.petSkillTimer = 25;
          if (!this.tortugaShieldReady) {
            this.tortugaShieldReady = true;
            this.spawnParticleBurst(this.px, 1.0, this.pz, 14, [0x22c55e, 0x86efac], 4.0);
            this.showCallout('¡ESCUDO TORTUGA LISTO!', '#22C55E');
          }
        }
      }
    }
  }

  private emitHud(force: boolean): void {
    if (!force && this.phase !== 'playing') return;
    const era = this.getActiveEra();
    const mods = getPlayerUpgradeModifiers(this.unlockedUpgrades);
    const collected = this.objectives.filter((o) => o.collected).length;
    const dz = era.defenseZone;
    const zoneActive =
      era.missionMode === 'defender_zona' && Boolean(dz) && collected < this.objectives.length;
    const owSnap = this.openWorld?.snapshot(this.px, this.pz) ?? null;
    const nearGarage = this.openWorld?.extras.isNearGarage(this.px, this.pz) ?? false;

    this.callbacks.onHudUpdate({
      eraId: era.id,
      eraIndex: this.eraIndex,
      eraCount: ERAS.length,
      yearLabel: era.yearLabel,
      locationLabel: owSnap ? (owSnap.venueName ?? 'Caminos del Ecuador') : era.locationLabel,
      eraTitle: era.title,
      missionMode: era.missionMode,
      missionModeLabel: era.missionModeLabel,
      difficulty: this.difficulty,
      currencyUnit: era.currencyUnit,
      missionSummary:
        collected >= this.objectives.length
          ? `Objetivo cumplido. Regresa con ${era.leaderName} para tomar tu decisión.`
          : era.missionSummary,
      objectivesCollected: collected,
      objectivesTotal: this.objectives.length,
      zoneProgress: this.defenseZoneProgress,
      zoneActive,
      zoneLabel: dz?.label ?? null,
      channelProgress: this.channelProgress,
      channelTargetLabel: this.channelTarget?.spec.label ?? null,
      hp: Math.round(this.stats.hp),
      maxHp: this.stats.maxHp,
      integridad: Math.round(this.stats.integridad),
      platica: Math.round(this.stats.platica),
      walletPlatica: Math.round(this.walletPlatica),
      popularidad: Math.round(this.stats.popularidad),
      score: Math.round(this.stats.score),
      alliesCount: this.allies.length,
      honestChoices: this.stats.honestChoices,
      corruptChoices: this.stats.corruptChoices,
      protestCostModifier: this.stats.protestCostModifier,
      activeConsequenceLabel: this.stats.activeConsequenceLabel,
      dashReadyRatio: clamp(1 - this.dashCooldown / (1.15 * mods.dashCooldownMult), 0, 1),
      denunciaReadyRatio: clamp(1 - this.denunciaCooldown / 0.48, 0, 1),
      marchReadyRatio: clamp(1 - this.marchCooldown / (8.5 * mods.protestCooldownMult), 0, 1),
      megaReadyRatio: clamp(1 - this.megaCooldown / (10.5 * mods.protestCooldownMult), 0, 1),
      healReadyRatio: clamp(1 - this.healCooldown / 6.5, 0, 1),
      nearbyPrompt: this.getNearbyPrompt(),
      blackoutDark: this.blackoutDark,
      isMemorial: Boolean(era.isMemorial),
      cameraMode: this.cameraMode,
      comboCount: this.comboCount,
      comboTimerRatio: clamp(this.comboTimer / 4.6, 0, 1),
      stealthAlertRatio: this.stealthAlertRatio,
      speedBoostActive: this.speedBoostTimer > 0,
      ultimateRatio: this.ultimateCharge / 100,
      relicFound: this.relicCollected,
      isEndless: this.isEndless,
      isFreeRoam: this.isFreeRoam,
      freeRoamVehicle: this.freeRoamVehicle,
      vehicleSpeedKmh: this.isDriving() ? Math.round(Math.hypot(this.pvx, this.pvz) * 3.6) : 0,
      vehicleGear: this.isDriving() ? this.selectedGear : undefined,
      vehicleHealth: Math.round(this.vehicleHealth),
      wanted: this.openWorld ? this.openWorld.wanted.snapshot() : null,
      radio: this.isFreeRoam ? ecuadorRadio.getState() : null,
      timeOfDay: this.dayNightSummary,
      nearbyPed: this.openWorld ? this.openWorld.people.hasNearbyPed() : false,
      nearbyVehiclePrompt:
        this.openWorld && !this.isDriving()
          ? (() => {
              const found = this.openWorld.traffic.findBoardableVehicle(this.px, this.pz);
              return found ? `Subirse a ${found.label} (F)` : null;
            })()
          : null,
      nearbyStallPrompt: this.openWorld
        ? (() => {
            const stall = this.openWorld.stalls.findNearbyStall(this.px, this.pz);
            return stall ? `${stall.dishOrService} ($${stall.cost})` : null;
          })()
        : null,
      nearbyAttractionPrompt: this.openWorld
        ? (this.openWorld.attractions.findPrompt(this.px, this.pz)?.label ?? null)
        : null,
      nearbyChaosPrompt: this.openWorld
        ? (this.openWorld.chaos.findPrompt(this.px, this.pz, this.openWorldHour)?.label ?? null)
        : null,
      nearbyTransitPrompt: this.openWorld
        ? (this.ridingMetro
            ? `Salir del Metro (${this.openWorld.transit.metroCurrentStationName})`
            : this.ridingTrole
              ? 'Bajarse del Trolebús'
              : nearGarage
                ? 'TecniCar 593 · Repintar y Bajar Chapa ($25)'
                : (this.openWorld.transit.findPrompt(this.px, this.pz, this.inMetroStationId)?.label ?? null))
        : null,
      ridingTrole: this.ridingTrole,
      ridingMetro: this.ridingMetro,
      nearGarage,
      nearCoders: this.openWorld ? this.openWorld.lore.isNearCoders(this.px, this.pz) : false,
      codersRevealing: this.openWorld ? this.openWorld.lore.isCodersRevealing() : false,
      nearbyLorePlaque: this.openWorld ? this.openWorld.lore.findNearbyPlaque(this.px, this.pz) : null,
      cinematicCam: this.cinematicCam,
      photoMode: this.photoMode,
      activeRace: this.openWorld ? this.openWorld.extras.getActiveRaceHud() : null,
      nearSoapboxStart: this.openWorld ? this.openWorld.soapbox.isNearStart(this.px, this.pz) : false,
      soapboxRace: this.openWorld ? this.openWorld.soapbox.getHud(this.px, this.pz) : null,
      activeEcuadorEvent: this.activeEcuadorEvent,
      viral: this.openWorld ? this.openWorld.chaos.getViralState() : null,
      disasterActive: Boolean(this.openWorld && this.openWorld.chaos.disasterTimer > 0),
      slowMoActive: this.slowMoTimer > 0,
      activeGig: this.activeGig
        ? {
            title: this.activeGig.title,
            targetName: this.activeGig.targetName,
            distanceM: Math.round(Math.hypot(this.activeGig.tx - this.px, this.activeGig.tz - this.pz)),
            reward: this.activeGig.reward,
            kind: this.activeGig.kind,
          }
        : null,
      nearBall: this.nearBall,
      soccerScoreText:
        era.missionMode === 'partido_gol_2001'
          ? this.goalScored2001
            ? 'ECU 1 - 1 URU'
            : 'ECU 0 - 1 URU'
          : null,
      raceProgress:
        era.missionMode === 'marcha_olimpica' ||
        era.missionMode === 'ciclismo_cumbre' ||
        era.missionMode === 'coches_madera'
          ? clamp(this.raceGateIndex / Math.max(1, this.raceTotalGates), 0, 1)
          : null,
      raceLabel:
        era.missionMode === 'marcha_olimpica' ||
        era.missionMode === 'ciclismo_cumbre' ||
        era.missionMode === 'coches_madera'
          ? `V${Math.min(this.raceTotalLaps, Math.floor(this.raceGateIndex / Math.max(1, this.raceWaypoints.length)) + 1)}/${this.raceTotalLaps} · ${this.racePlace}.º/4`
          : null,
      arcadeScoreText:
        era.missionMode === 'ecuavoley_arcade'
          ? `${this.ecuavoleyTeamName.toUpperCase()} ${this.ecuavoleyPlayerPts} - ${this.ecuavoleyCpuPts} RIVAL · SAQUE: ${this.ecuavoleyServing === 'player' ? this.ecuavoleyTeamName.toUpperCase() : 'RIVAL'} · TOQUES ${this.ecuavoleyTouches}/3`
          : null,
      ecuavoleyMeta:
        era.missionMode === 'ecuavoley_arcade'
          ? {
              playerPts: this.ecuavoleyPlayerPts,
              cpuPts: this.ecuavoleyCpuPts,
              serving: this.ecuavoleyServing,
              touches: this.ecuavoleyTouches,
              targetPts: 12,
            }
          : null,
      weatherLabel: (() => {
        const c = getRegionalClimate(era.venue);
        if (c === 'galapagos') return 'Galápagos · Sol Encantado';
        if (c === 'amazonia') return 'Amazonía · Luciérnagas';
        if (c === 'costa') return 'Costa · Brisa y Gaviotas';
        return this.isRaining ? 'Sierra · Llovizna Andina' : 'Sierra · Aire Andino';
      })(),
      postcardPose: this.postcardPose,
      openWorld: owSnap && this.openWorld
        ? {
            ...owSnap,
            x: this.px,
            z: this.pz,
            facing: this.pFacing,
            gigTarget: this.activeGig ? { x: this.activeGig.tx, z: this.activeGig.tz } : null,
            chapaUnits: this.openWorld.wanted.getUnitPositions(),
          }
        : null,
      minimap:
        !this.openWorld && this.phase === 'playing' && !this.activeDialogue && !this.cutscene
          ? {
              px: this.px,
              pz: this.pz,
              facing: this.pFacing,
              enemies: this.enemies.map((e) => ({ x: e.x, z: e.z })),
              target: this.compassArrow.visible
                ? { x: this.compassArrow.position.x + Math.sin(this.compassArrow.rotation.y) * 8, z: this.compassArrow.position.z + Math.cos(this.compassArrow.rotation.y) * 8 }
                : null,
            }
          : null,
      cutscene: this.cutscene
        ? {
            kind: this.cutscene.kind,
            shot: this.cutscene.shot,
            handle: this.cutscene.handle,
            caption: this.cutscene.caption,
            subtext: this.cutscene.subtext,
          }
        : null,
      missionTimerSec: this.missionTimerSec !== null ? Math.ceil(this.missionTimerSec) : null,
      waveInfo:
        era.missionMode === 'oleada_resistencia' && collected < this.objectives.length
          ? { current: this.waveCurrent, total: 3, defeated: this.waveDefeated, needed: this.waveNeeded }
          : null,
      activeEventBanner: this.activeEventBanner
        ? { title: this.activeEventBanner.title, color: this.activeEventBanner.color, id: this.activeEventBanner.id }
        : null,
      timingGame: this.timingGame
        ? {
            active: true,
            label: this.timingGame.target.spec.label,
            cursor: this.timingGame.cursor,
            zoneStart: this.timingGame.zoneStart,
            zoneEnd: this.timingGame.zoneEnd,
            hits: this.timingGame.hits,
            needed: this.timingGame.needed,
          }
        : null,
      activeCallout: this.activeCallout
        ? {
            text: this.activeCallout.text,
            color: this.activeCallout.color,
            id: this.activeCallout.id,
            sfxLabel: this.activeCallout.sfxLabel,
          }
        : null,
    });
  }

  public dispose(): void {
    this.disposed = true;
    setHdVehicleShaderWarmup(null);
    this.cockpitInterior?.dispose();
    this.waterFx?.dispose();
    this.closeFreeWorld();
    this.baseEnvTarget?.dispose();
    this.baseEnvTarget = null;
    historicalAudio.stopAll();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCanvasClick);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.resizeObserver.disconnect();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
