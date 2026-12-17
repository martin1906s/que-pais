import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EcuadorAudioSynth } from '../audio';
import { ERAS } from '../eras';
import { historicalAudio } from '../historicalAudio';
import {
  applyDenunciaBonus,
  applyObjectiveReward,
  applyPlayerDamage,
  applyPoliticalChoice,
  clamp,
  computeAdjustedActionCost,
  createInitialRunStats,
  getNextEraIndex,
  INFORMANT_POS,
  LEADER_POS,
  PLAYER_SPAWN,
  resolvePlazaPosition,
} from '../rules';
import {
  getDifficultyConfig,
  getPlayerUpgradeModifiers,
  getSkinById,
} from '../skinsAndShop';
import type {
  ActiveDialogue,
  CharacterLook,
  DifficultyId,
  EnemyArchetype,
  EraDefinition,
  EraObjectiveSpec,
  GameOutcome,
  GamePhase,
  HudSnapshot,
  OnomatopoeiaSfx,
  PoliticalChoice,
  RunStats,
  ShopUpgradeId,
} from '../types';
import {
  animateCharacterRig,
  buildAnimatedCharacter,
  triggerCharacterHitFlash,
  type AnimatedCharacterRig,
} from './characters';
import { buildPlazaWorld, type PlazaWorldHandles } from './plazaWorld';
import { createContactShadowTexture } from './textures';

export interface EngineCallbacks {
  onPhaseChange: (phase: GamePhase, outcome: GameOutcome, stats: RunStats, eraIndex: number) => void;
  onHudUpdate: (hud: HudSnapshot) => void;
  onDialogueChange: (dialogue: ActiveDialogue | null) => void;
  onProgressUnlock: (completedEra: number, score: number) => void;
  onWalletChange: (deltaPlatica: number) => void;
  onToggleSummary?: () => void;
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
  hasToken: boolean;
}

interface AllyActor {
  rig: AnimatedCharacterRig;
  x: number;
  z: number;
  facing: number;
  walkPhase: number;
  life: number; // < 0 means permanent for this era (recruited citizen!)
  bumpCooldown: number;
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
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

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
  private world: PlazaWorldHandles;
  private shadowTex: THREE.CanvasTexture;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsed = 0;

  // Player Profile & Persistent Settings
  private difficulty: DifficultyId = 'normal';
  private selectedSkinId = 'chulla_quiteno';
  private unlockedUpgrades: ShopUpgradeId[] = [];
  private walletPlatica = 140;

  // Game State
  private phase: GamePhase = 'title';
  private outcome: GameOutcome = 'none';
  private eraIndex = 0;
  private stats: RunStats = createInitialRunStats('normal', []);
  private activeDialogue: ActiveDialogue | null = null;
  private informantQuoteIdx = 0;

  // Player state
  private playerRig: AnimatedCharacterRig;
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
  private dashTimer = 0;
  private dashCooldown = 0;
  private denunciaCooldown = 0;
  private marchCooldown = 0;
  private megaCooldown = 0;
  private healCooldown = 0;
  private invulnTimer = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private blackoutCycle = 0;
  private blackoutDark = false;

  // Shockwave visual ring
  private shockwaveRing: THREE.Mesh;
  private shockwaveTimer = 0;
  private shockwaveMaxScale = 5.0;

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
    this.renderer.toneMappingExposure = 0.95;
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
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 240);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.hemiLight = new THREE.HemisphereLight(
      ERAS[0].hemiSkyHex,
      ERAS[0].hemiGroundHex,
      0.8,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(ERAS[0].sunHex, ERAS[0].sunIntensity * 0.72);
    this.keyLight.position.set(22, 34, 20);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 28;
    this.keyLight.shadow.camera.bottom = -28;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0xa3c9ff, 0.6);
    rimLight.position.set(-22, 16, -24);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildPlazaWorld(this.scene, maxAniso);
    this.shadowTex = createContactShadowTexture();

    // Build player rig with selected Ecuadorian skin!
    this.playerRig = buildAnimatedCharacter(
      getSkinById(this.selectedSkinId).look,
      'hero',
      this.shadowTex,
      1.05,
    );
    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.playerRig.root.rotation.y = this.pFacing;
    this.scene.add(this.playerRig.root);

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
  }): void {
    this.difficulty = profile.difficulty;
    this.unlockedUpgrades = [...profile.upgrades];
    this.walletPlatica = profile.walletPlatica;

    if (profile.skinId !== this.selectedSkinId) {
      this.selectedSkinId = profile.skinId;
      this.scene.remove(this.playerRig.root);
      this.playerRig = buildAnimatedCharacter(
        getSkinById(this.selectedSkinId).look,
        'hero',
        this.shadowTex,
        1.05,
      );
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.pFacing;
      this.scene.add(this.playerRig.root);
    }
    this.emitHud(true);
  }

  public setMenuScreen(screen: 'title' | 'episodes' | 'shop'): void {
    this.phase = screen;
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

  private showCallout(text: string, color = '#F4C430', sfxLabel?: string): void {
    this.calloutId += 1;
    this.activeCallout = { text, color, id: this.calloutId, timer: 1.65, sfxLabel };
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

  private spawnAlly(x: number, z: number, permanent: boolean, lookIdx = 0): void {
    const rig = buildAnimatedCharacter(
      ALLY_LOOKS[lookIdx % ALLY_LOOKS.length],
      'ally',
      this.shadowTex,
      0.96,
    );
    rig.root.position.set(x, 0, z);
    this.eraActorsGroup.add(rig.root);
    this.allies.push({
      rig,
      x,
      z,
      facing: this.pFacing,
      walkPhase: Math.random() * 5,
      life: permanent ? -1 : 14.0,
      bumpCooldown: 0,
    });
  }

  private clearEraActors(): void {
    while (this.eraActorsGroup.children.length > 0) {
      this.eraActorsGroup.remove(this.eraActorsGroup.children[0]);
    }
    this.objectives = [];
    this.enemies = [];
    this.allies = [];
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
    this.eraIndex = clamp(index, 0, ERAS.length - 1);
    const era = ERAS[this.eraIndex];
    this.clearEraActors();

    this.scene.background = new THREE.Color(era.skyHex);
    (this.scene.fog as THREE.FogExp2).color.setHex(era.fogHex);
    (this.scene.fog as THREE.FogExp2).density = era.isBlackoutEra ? 0.011 : 0.0075;
    this.keyLight.color.setHex(era.sunHex);
    this.keyLight.intensity = era.sunIntensity * 0.72;
    this.hemiLight.color.setHex(era.hemiSkyHex);
    this.hemiLight.groundColor.setHex(era.hemiGroundHex);
    this.blackoutCycle = 0;
    this.blackoutDark = false;

    this.world.updateEraVisuals(era, this.renderer.capabilities.getMaxAnisotropy());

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

    // Apply persistent HONEST consequence: volunteer allies join you automatically!
    if (this.phase === 'playing' && this.stats.startingAlliesNextEra > 0) {
      for (let aIdx = 0; aIdx < this.stats.startingAlliesNextEra; aIdx++) {
        this.spawnAlly(PLAYER_SPAWN.x + (aIdx === 0 ? -2.2 : 2.2), PLAYER_SPAWN.z + 1.8, true, aIdx);
      }
    }

    // Spawn Era-Specific Enemies + persistent CORRUPT consequence (extra scandal enforcers!)
    const effectiveSpawns = [...era.enemies];
    if (this.phase === 'playing' && this.stats.scandalEnforcersNextEra > 0) {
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
        hasToken: false,
      });
    }

    this.px = PLAYER_SPAWN.x;
    this.py = 0;
    this.pz = PLAYER_SPAWN.z;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pFacing = Math.PI;
    this.invulnTimer = 1.8;
    this.marchCooldown = 0;
    this.megaCooldown = 0;
    this.healCooldown = 0;
    this.playerRig.root.position.set(this.px, 0, this.pz);
    this.playerRig.root.rotation.y = this.pFacing;
    this.informantQuoteIdx = 0;
  }

  // --- Public API ---

  public startNewGame(startEraIndex = 0, skipIntroComic = false): void {
    this.stats = createInitialRunStats(this.difficulty, this.unlockedUpgrades);
    this.outcome = 'none';
    this.phase = 'playing';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.loadEraScene(startEraIndex);
    this.callbacks.onPhaseChange('playing', 'none', { ...this.stats }, this.eraIndex);

    if (skipIntroComic) {
      this.setDialogue(null);
      this.showCallout(
        `¡${ERAS[this.eraIndex].yearLabel} · ${ERAS[this.eraIndex].locationLabel.toUpperCase()}!`,
        '#F4C430',
        '¡ACCIÓN!',
      );
    } else {
      this.openEraIntroComic(ERAS[this.eraIndex]);
    }
    // Snap camera immediately to gameplay framing and render first frame cleanly
    this.camPos.set(clamp(this.px * 0.9, -21, 21), 9.4, clamp(this.pz + 10.6, 0.5, 27.5));
    this.camLook.set(this.px, 1.8, this.pz - 2.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.renderer.render(this.scene, this.camera);
    this.emitHud(true);
  }

  public setPaused(paused: boolean): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = paused ? 'paused' : 'playing';
    if (paused) {
      this.keysHeld.clear();
      this.justPressed.clear();
      historicalAudio.stopNarration();
    }
    this.callbacks.onPhaseChange(this.phase, this.outcome, { ...this.stats }, this.eraIndex);
  }

  public returnToTitle(): void {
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
    if (this.phase !== 'playing' || this.activeDialogue) return;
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
    const era = ERAS[this.eraIndex];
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
      this.callbacks.onProgressUnlock(this.eraIndex, this.stats.score);
      const nextIdx = getNextEraIndex(this.eraIndex);
      if (nextIdx !== null) {
        this.loadEraScene(nextIdx);
        this.openEraIntroComic(ERAS[nextIdx]);
        this.emitHud(true);
      } else {
        this.phase = 'gameover';
        this.outcome = 'victory';
        this.audio.playVictoryFanfare();
        this.callbacks.onPhaseChange('gameover', 'victory', { ...this.stats }, this.eraIndex);
      }
    }
  }

  public selectPoliticalChoice(choice: PoliticalChoice): void {
    const era = ERAS[this.eraIndex];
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
    const era = ERAS[this.eraIndex];

    if (era.missionMode === 'encender_protesta') {
      // Keep memorial/altar lit in bright gold instead of hiding!
      (obj.beaconRing.material as THREE.MeshBasicMaterial).color.setHex(0x22c55e);
      this.spawnAlly(obj.spec.x + 1.2, obj.spec.z, true, this.allies.length);
    } else if (era.missionMode === 'escolta_pueblo') {
      // Citizen joins your live animated protest march!
      obj.group.visible = false;
      this.spawnAlly(obj.spec.x, obj.spec.z, true, this.allies.length);
    } else {
      obj.group.visible = false;
    }

    const prevPlatica = this.stats.platica;
    this.stats = applyObjectiveReward(this.stats, this.eraIndex, this.difficulty);
    const earned = Math.max(0, this.stats.platica - prevPlatica);
    if (earned > 0) {
      this.walletPlatica += earned;
      this.callbacks.onWalletChange(earned);
    }

    this.audio.playPickup();
    this.spawnParticleBurst(
      obj.spec.x,
      1.2,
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
    if (this.phase !== 'playing' || this.activeDialogue) return;

    const era = ERAS[this.eraIndex];

    // 1. Check nearby Vigilia / Protest activation point (encender_protesta: hold [E] channels; tap starts channel!)
    if (era.missionMode === 'encender_protesta') {
      for (const obj of this.objectives) {
        if (!obj.collected && Math.hypot(this.px - obj.spec.x, this.pz - obj.spec.z) < 3.0) {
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

    // 4. Otherwise fire "¡DENUNCIA / CACEROLAZO!" shockwave (also smashes sabotage targets!)
    this.performDenuncia();
  }

  public openEraComicRecap(): void {
    if (this.phase !== 'playing' || this.activeDialogue) return;
    this.openEraIntroComic(ERAS[this.eraIndex]);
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
    this.justPressed.clear();
    if (!dialogue) {
      historicalAudio.stopNarration();
    }
    this.callbacks.onDialogueChange(dialogue);
  }

  private performDenuncia(): void {
    if (this.denunciaCooldown > 0) return;
    const mods = getPlayerUpgradeModifiers(this.unlockedUpgrades);
    const radius = 4.4 * mods.denunciaRadiusMult;

    this.denunciaCooldown = 0.8;
    this.shockwaveTimer = 0.36;
    this.shockwaveMaxScale = radius * 1.1;
    this.shockwaveRing.position.set(this.px, 0.09, this.pz);
    this.shockwaveRing.scale.setScalar(0.5);
    this.playerRig.scaleX = 1.24;
    this.playerRig.scaleY = 0.82;
    this.playerRig.scaleZ = 1.24;

    let hitCount = 0;
    for (const enemy of this.enemies) {
      const dx = enemy.x - this.px;
      const dz = enemy.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        hitCount += 1;
        const nx = dist > 0.01 ? dx / dist : Math.sin(this.pFacing);
        const nz = dist > 0.01 ? dz / dist : Math.cos(this.pFacing);
        enemy.vx = nx * 13.5;
        enemy.vz = nz * 13.5;
        enemy.state = 'stunned';
        enemy.stateTimer = 1.5;
        enemy.hasToken = false;
        (enemy.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
        triggerCharacterHitFlash(enemy.rig, 0.09);
        this.spawnParticleBurst(enemy.x, 1.4, enemy.z, 12, [0xf4c430, 0xd62828, 0x1d4ed8], 5.2);
      }
    }

    // Smash nearby sabotage targets if in sabotaje_corrupcion mode!
    let smashedObj = false;
    const era = ERAS[this.eraIndex];
    if (era.missionMode === 'sabotaje_corrupcion') {
      for (const obj of this.objectives) {
        if (!obj.collected && Math.hypot(obj.spec.x - this.px, obj.spec.z - this.pz) <= radius) {
          this.damageObjectiveTarget(obj, 1);
          smashedObj = true;
        }
      }
    }

    for (const proj of this.projectiles) {
      if (!proj.active) continue;
      if (Math.hypot(proj.x - this.px, proj.z - this.pz) <= radius) {
        proj.active = false;
        proj.mesh.visible = false;
      }
    }

    this.audio.playDenuncia(hitCount + (smashedObj ? 1 : 0));
    this.spawnParticleBurst(this.px, 0.9, this.pz, hitCount > 0 ? 16 : 8, [0xf4c430, 0xffffff], 4.8);

    if (hitCount > 0) {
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
      this.toggleHistoricalAudio();
      return;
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
    this.keysHeld.clear();
    this.justPressed.clear();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.justPressed.clear();
    }
  };

  private handleCanvasClick = (): void => {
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

    const simDt =
      this.phase === 'playing' && !this.activeDialogue && this.hitstopTimer <= 0 ? dt : 0;

    if (this.phase !== 'paused') {
      this.updateAmbientWorld(dt);
    }

    if (simDt > 0) {
      this.stats.elapsedSeconds += simDt;
      this.updatePlayer(simDt);
      this.updateObjectives(simDt);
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
          talking: this.activeDialogue.title === ERAS[this.eraIndex].informantName,
          baseScale: 1.0,
        });
      }
    }

    this.updateParticles(dt);
    this.updateShockwave(dt);
    this.updateCamera(dt);

    if (this.activeCallout) {
      this.activeCallout.timer -= dt;
      if (this.activeCallout.timer <= 0) {
        this.activeCallout = null;
        this.emitHud(true);
      }
    }

    this.justPressed.clear();

    this.hudAccumulator += dt;
    if (this.hudAccumulator >= 0.12) {
      this.hudAccumulator = 0;
      this.emitHud(false);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  private updateAmbientWorld(dt: number): void {
    const era = ERAS[this.eraIndex];
    if (era.isBlackoutEra && this.phase === 'playing' && !this.activeDialogue) {
      this.blackoutCycle += dt;
      const cyclePos = this.blackoutCycle % 12;
      const nextDark = cyclePos > 3.5 && cyclePos < 9.5;
      if (nextDark && !this.blackoutDark) {
        this.audio.playOnomatopoeia('apagon');
        this.showCallout('¡SE FUE LA LUZ!', '#F4C430', '¡BZZZT!');
      }
      this.blackoutDark = nextDark;
      const targetSun = this.blackoutDark ? 0.52 : era.sunIntensity;
      this.keyLight.intensity += (targetSun - this.keyLight.intensity) * (1 - Math.exp(-5 * dt));
    } else {
      this.blackoutDark = false;
    }

    this.world.updateAmbient(this.elapsed, this.blackoutDark);

    if (this.leaderRig && !this.activeDialogue) {
      animateCharacterRig(this.leaderRig, dt, this.elapsed, 0, 0, {
        talking: false,
        baseScale: 1.12,
      });
    }
    if (this.informantRig && !this.activeDialogue) {
      animateCharacterRig(this.informantRig, dt, this.elapsed, 0, 0, {
        talking: false,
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
  }

  private updatePlayer(dt: number): void {
    const mods = getPlayerUpgradeModifiers(this.unlockedUpgrades);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.denunciaCooldown = Math.max(0, this.denunciaCooldown - dt);
    this.marchCooldown = Math.max(0, this.marchCooldown - dt);
    this.megaCooldown = Math.max(0, this.megaCooldown - dt);
    this.healCooldown = Math.max(0, this.healCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    let ix = 0;
    let iz = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iz -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iz += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;

    const len = Math.hypot(ix, iz);
    if (len > 0) {
      ix /= len;
      iz /= len;
    }

    if (this.justPressed.has('Space')) {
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
      this.pvy = 9.4;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.playerRig.scaleX = 0.84;
      this.playerRig.scaleY = 1.2;
      this.playerRig.scaleZ = 0.84;
      this.audio.playJump();
      this.spawnParticleBurst(this.px, 0.15, this.pz, 6, [0xe4dac6, 0xffffff], 2.5);
    }

    if (
      (this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight')) &&
      this.dashCooldown <= 0
    ) {
      this.dashTimer = 0.2;
      this.dashCooldown = 1.15 * mods.dashCooldownMult;
      this.invulnTimer = Math.max(this.invulnTimer, 0.28);
      const dx = len > 0 ? ix : Math.sin(this.pFacing);
      const dz = len > 0 ? iz : Math.cos(this.pFacing);
      this.pvx = dx * 18.5;
      this.pvz = dz * 18.5;
      this.playerRig.scaleX = 0.82;
      this.playerRig.scaleY = 0.92;
      this.playerRig.scaleZ = 1.25;
      this.audio.playDash();
      this.spawnParticleBurst(this.px, 0.5, this.pz, 8, [0xf4c430, 0x1d4ed8, 0xd62828], 3.8);
    }

    if (this.justPressed.has('KeyE')) {
      this.triggerInteractOrDenuncia();
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
    } else {
      const moveSpeed = 8.4 * mods.moveSpeedMult;
      const targetVx = ix * moveSpeed;
      const targetVz = iz * moveSpeed;
      const accel = 1 - Math.exp(-15 * dt);
      this.pvx += (targetVx - this.pvx) * accel;
      this.pvz += (targetVz - this.pvz) * accel;
    }

    if (!this.grounded || this.pvy > 0) {
      this.pvy -= 26.5 * dt;
      this.py += this.pvy * dt;
      if (this.py <= 0) {
        this.py = 0;
        this.pvy = 0;
        this.grounded = true;
        this.playerRig.scaleX = 1.22;
        this.playerRig.scaleY = 0.78;
        this.playerRig.scaleZ = 1.22;
        this.audio.playLand();
      }
    }

    const venue = ERAS[this.eraIndex].venue;
    const resolved = resolvePlazaPosition(
      this.px + this.pvx * dt,
      this.pz + this.pvz * dt,
      0.65,
      venue,
    );
    const movedDist = Math.hypot(resolved.x - this.px, resolved.z - this.pz);
    this.px = resolved.x;
    this.pz = resolved.z;

    const hSpeed = Math.hypot(this.pvx, this.pvz);
    if (hSpeed > 0.65) {
      const targetAngle = Math.atan2(this.pvx, this.pvz);
      let diff = targetAngle - this.pFacing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pFacing += diff * (1 - Math.exp(-14 * dt));
    }

    this.walkPhase += movedDist * 3.1;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pFacing;
    this.playerRig.shadowMesh.position.y = 0.018 - this.py;
    this.playerRig.shadowMesh.scale.setScalar(clamp(1 - this.py * 0.14, 0.45, 1.05));

    animateCharacterRig(this.playerRig, dt, this.elapsed, hSpeed, this.walkPhase, {
      inAir: !this.grounded,
      dashing: this.dashTimer > 0,
      baseScale: 1.05,
    });
  }

  private updateObjectives(dt: number): void {
    const era = ERAS[this.eraIndex];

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
      if (nearby && this.keysHeld.has('KeyE')) {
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

    for (const obj of this.objectives) {
      if (obj.collected) continue;
      const pulse = 1 + Math.sin(this.elapsed * 4.5 + obj.spec.x) * 0.1;
      obj.beaconRing.scale.setScalar(pulse);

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

      const dist = Math.hypot(this.px - obj.spec.x, this.pz - obj.spec.z);
      if (era.missionMode === 'marcha_recoleccion' && dist < 1.95) {
        this.completeObjective(obj);
      } else if (era.missionMode === 'escolta_pueblo' && dist < 2.3) {
        this.completeObjective(obj);
      }
    }
  }

  private updateAllies(dt: number): void {
    const venue = ERAS[this.eraIndex].venue;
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

      // Allies automatically push & stun enemies that get too close!
      if (a.bumpCooldown <= 0) {
        for (const e of this.enemies) {
          if (e.state === 'stunned') continue;
          const ed = Math.hypot(e.x - a.x, e.z - a.z);
          if (ed < 1.9) {
            a.bumpCooldown = 1.6;
            e.state = 'stunned';
            e.stateTimer = 1.3;
            e.hasToken = false;
            e.vx = ((e.x - a.x) / Math.max(0.1, ed)) * 10;
            e.vz = ((e.z - a.z) / Math.max(0.1, ed)) * 10;
            triggerCharacterHitFlash(e.rig, 0.09);
            this.spawnParticleBurst(e.x, 1.3, e.z, 8, [0xf4c430, 0x16a34a], 4.0);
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
    const era = ERAS[this.eraIndex];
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

      const resolved = resolvePlazaPosition(e.x + e.vx * dt, e.z + e.vz * dt, 0.7, era.venue);
      const moved = Math.hypot(resolved.x - e.x, resolved.z - e.z);
      e.x = resolved.x;
      e.z = resolved.z;
      e.walkPhase += moved * 3.0;

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.facing;
      e.telegraphRing.position.set(e.x, 0.055, e.z);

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

      const dist = Math.hypot(p.x - this.px, p.z - this.pz);
      if (dist < 1.05 && this.py < 1.45) {
        p.active = false;
        p.mesh.visible = false;
        this.damagePlayer(1, 10, p.x, p.z);
        continue;
      }

      if (p.life <= 0 || Math.abs(p.x) > 25 || p.z < -14 || p.z > 25) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  private damagePlayer(damage: number, platicaLoss: number, fromX: number, fromZ: number): void {
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;
    // Taking damage interrupts active vigil channeling!
    this.channelProgress = 0;
    this.channelTarget = null;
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

  private updateCamera(dt: number): void {
    const damp = 1 - Math.exp(-6.5 * dt);

    if (this.phase === 'title' || this.phase === 'episodes' || this.phase === 'shop') {
      const orbit = this.elapsed * 0.16;
      _v1.set(
        15.5 + Math.sin(orbit) * 4.5,
        7.8 + Math.sin(orbit * 1.4) * 0.8,
        5.5 + Math.cos(orbit) * 3.5,
      );
      _v2.set(-4.5, 4.2, -10.5);
      this.camPos.lerp(_v1, damp);
      this.camLook.lerp(_v2, damp);
    } else {
      let targetCamX = clamp(this.px * 0.9, -21, 21);
      let targetCamZ = clamp(this.pz + 10.6, 0.5, 27.5);
      let targetCamY = 9.4 + this.py * 0.35;

      const monDx = targetCamX - 0;
      const monDz = targetCamZ - 11.5;
      const monDist = Math.hypot(monDx, monDz);
      if (monDist < 5.0) {
        const sideSign = this.px >= 0 ? 1 : -1;
        targetCamX += sideSign * (5.0 - monDist);
        targetCamY += (5.0 - monDist) * 0.35;
      }

      _v1.set(targetCamX, targetCamY, targetCamZ);
      _v2.set(this.px, 1.8 + this.py * 0.35, this.pz - 2.4);
      this.camPos.lerp(_v1, damp);
      this.camLook.lerp(_v2, damp);
    }

    const shake = this.cameraTrauma * this.cameraTrauma * 0.45;
    const sx = shake > 0.002 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.002 ? (Math.random() - 0.5) * shake : 0;

    const targetFov = this.dashTimer > 0 ? 51 : 46;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-10 * dt));
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
  }

  private getNearbyPrompt(): string | null {
    if (this.phase !== 'playing' || this.activeDialogue) return null;
    const era = ERAS[this.eraIndex];

    if (era.missionMode === 'encender_protesta') {
      for (const obj of this.objectives) {
        if (!obj.collected && Math.hypot(this.px - obj.spec.x, this.pz - obj.spec.z) < 3.0) {
          return `[Mantén E] Encender ${obj.spec.label}`;
        }
      }
    } else if (era.missionMode === 'sabotaje_corrupcion') {
      for (const obj of this.objectives) {
        if (!obj.collected && Math.hypot(this.px - obj.spec.x, this.pz - obj.spec.z) < 3.6) {
          return `[E] Desmantelar ${obj.spec.label} (${obj.hp} golpes)`;
        }
      }
    }

    const distLeader = Math.hypot(this.px - LEADER_POS.x, this.pz - LEADER_POS.z);
    if (distLeader < 3.6) {
      const done = this.objectives.every((o) => o.collected);
      return done ? `[E] Decidir con ${era.leaderName}` : `[E] Hablar con ${era.leaderName}`;
    }
    const distInformant = Math.hypot(this.px - INFORMANT_POS.x, this.pz - INFORMANT_POS.z);
    if (distInformant < 3.3) {
      return `[E] Hablar con ${era.informantName}`;
    }
    return null;
  }

  private emitHud(force: boolean): void {
    if (!force && this.phase !== 'playing') return;
    const era = ERAS[this.eraIndex];
    const mods = getPlayerUpgradeModifiers(this.unlockedUpgrades);
    const collected = this.objectives.filter((o) => o.collected).length;
    const dz = era.defenseZone;
    const zoneActive =
      era.missionMode === 'defender_zona' && Boolean(dz) && collected < this.objectives.length;

    this.callbacks.onHudUpdate({
      eraId: era.id,
      eraIndex: this.eraIndex,
      eraCount: ERAS.length,
      yearLabel: era.yearLabel,
      locationLabel: era.locationLabel,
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
      denunciaReadyRatio: clamp(1 - this.denunciaCooldown / 0.8, 0, 1),
      marchReadyRatio: clamp(1 - this.marchCooldown / (8.5 * mods.protestCooldownMult), 0, 1),
      megaReadyRatio: clamp(1 - this.megaCooldown / (10.5 * mods.protestCooldownMult), 0, 1),
      healReadyRatio: clamp(1 - this.healCooldown / 6.5, 0, 1),
      nearbyPrompt: this.getNearbyPrompt(),
      blackoutDark: this.blackoutDark,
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
