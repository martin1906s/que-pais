import * as THREE from 'three';
import { ERAS } from '../eras';
import type { VenueTheme } from '../types';
import { SWIM_DEPTH, VENUE_SURFACE, venueWaterDepth } from '../water';
import { cancelVenueLandmark, LANDMARK_STEP, mountVenueLandmarkSteps, type BuildSteps, type LandmarkWalk } from './glbLandmarks';
import { disposeOwnedObject, isSharedTexture } from './assetCache';
import { LandmarkNpcs } from './landmarkNpcs';
import { batchStatic } from './openWorldBatch';
import { CAUSEWAY, coastX, ISLAND, WORLD_BOUNDS, WORLD_VENUES, type WorldRegion, type WorldVenue } from './openWorldLayout';
import { OpenWorldAttractions } from './openWorldAttractions';
import { OpenWorldAtmosphere } from './openWorldAtmosphere';
import { OpenWorldBirds } from './openWorldBirds';
import { OpenWorldChaos } from './openWorldChaos';
import { OpenWorldDestructibles, type DestructibleKind } from './openWorldDestructibles';
import { OpenWorldGps } from './openWorldGps';
import { OpenWorldGroundFx } from './openWorldGroundFx';
import { OpenWorldPeople } from './openWorldPeople';
import { createSilhouette, WorldFauna } from './openWorldScenery';
import { OpenWorldSky } from './openWorldSky';
import { OpenWorldStallsAndLights } from './openWorldStalls';
import { OpenWorldTransit, isNearMetroStation } from './openWorldTransit';
import { OpenWorldUrbanDetails } from './openWorldUrbanDetails';
import { OpenWorldOcean } from './openWorldWaterShader';
import { OpenWorldExtras } from './openWorldExtras';
import { CASA_MUSEO_POS, OpenWorldLoreAndCoders } from './openWorldLore';
import { OpenWorldSoapbox } from './openWorldSoapbox';
import { baseHeight, rectDistance, SEA_LEVEL, terrainHeight, WorldTerrain } from './openWorldTerrain';
import { OpenWorldTraffic } from './openWorldTraffic';
import { OpenWorldWanted } from './openWorldWanted';
import { WeatherPuddles } from './weatherPuddles';
import {
  isTrappedInStructure,
  safeLandmarkGroundY,
  sampleWalkableWithSeamTolerance,
} from './structureSafety';
import { VehicleVisualFx } from './vehicleVisualFx';
import { releaseGpuBuffers, type PlazaWorldHandles, type VenueDecor } from './plazaWorld';

const LOW_POWER = typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency <= 4);
// Monuments mount far enough that the HD model (never the silhouette) is what you see across a city.
const LOAD_DISTANCE = LOW_POWER ? 170 : 220;
const UNLOAD_DISTANCE = LOAD_DISTANCE + 80;
// Small decor (props, benches, stalls) only renders up close; the landmark itself stays visible while mounted.
const SHOW_DISTANCE = LOW_POWER ? 60 : 80;
const HIDE_DISTANCE = SHOW_DISTANCE + 20;
const MAX_MOUNTED = LOW_POWER ? 3 : 4;
const KEEP_BONUS = 30;
const NPC_RANGE = 24;
const FRAME_BUDGET_MS = 4;
const BOOST_BUDGET_MS = 120;
const BLOCK_CELL = 0.4;
const REVEAL_PER_FRAME = 3;
const VISITED_KEY = 'carondelet_openworld_visited';

export interface OpenWorldDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  plaza: PlazaWorldHandles;
  shadowTex: THREE.CanvasTexture;
  onArrive: (name: string) => void;
  onPeopleReward: (platica: number, title: string) => void;
  onWantedChange?: (stars: number, reason: string | null) => void;
  onBusted?: (finePlatica: number) => void;
  onEscaped?: (bonusPlatica: number) => void;
  onTrafficHorn?: (x: number, z: number) => void;
  onStreetGoal?: () => void;
  onTollSmash?: (tollName: string) => void;
  onRoadblockSmash?: () => void;
}

interface Mounted {
  root: THREE.Group;
  decor: VenueDecor;
  details: THREE.Object3D[];
  holder: THREE.Object3D | null;
  walk: LandmarkWalk | null;
  worldWalk: LandmarkWalk | null;
  blocked: Uint8Array;
  cols: number;
  npcs: LandmarkNpcs | null;
  decorVisible: boolean;
}

interface Slot {
  venue: WorldVenue;
  baseY: number;
  silhouette: THREE.Mesh;
  mounted: Mounted | null;
}

const local = new THREE.Vector3();
const seaSwimmable = (x: number, z: number): boolean =>
  x >= coastX(z) - 20 ||
  Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.radius + 40 ||
  (x > CAUSEWAY.minX && x < CAUSEWAY.maxX && Math.abs(z - CAUSEWAY.z) < 48);
const inPlaza = (lx: number, lz: number): boolean => Math.abs(lx) <= 26 && lz >= -7.7 && lz <= 29;

function translateWalk(walk: LandmarkWalk, ox: number, oy: number, oz: number): LandmarkWalk {
  return {
    venue: walk.venue,
    minX: walk.minX + ox,
    maxX: walk.maxX + ox,
    minZ: walk.minZ + oz,
    maxZ: walk.maxZ + oz,
    covers: (x, z) => walk.covers(x - ox, z - oz),
    standAt: (x, z, fromY, reach) => {
      const s = walk.standAt(x - ox, z - oz, fromY - oy, reach);
      return s === null ? null : s + oy;
    },
    topAt: (x, z) => walk.topAt(x - ox, z - oz) + oy,
    ceilingAbove: (x, z, y) => walk.ceilingAbove(x - ox, z - oz, y - oy) + oy,
    solidBetween: (x, z, y0, y1) => walk.solidBetween(x - ox, z - oz, y0 - oy, y1 - oy),
    waterAt: (x, z) => {
      const s = walk.waterAt(x - ox, z - oz);
      return s === null ? null : s + oy;
    },
  };
}

function* rasterizeBlocked(root: THREE.Object3D, venue: WorldVenue, out: Uint8Array, cols: number): BuildSteps<void> {
  const meshes: THREE.Mesh[] = [];
  root.traverseVisible((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  root.updateMatrixWorld(true);
  const rows = out.length / cols;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const p = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  let work = 0;
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) continue;
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : pos.count;
    const instanced = mesh as THREE.InstancedMesh;
    const instances = instanced.isInstancedMesh ? instanced.count : 1;
    for (let n = 0; n < instances; n++) {
      if (instanced.isInstancedMesh) {
        instanced.getMatrixAt(n, matrix);
        matrix.premultiply(mesh.matrixWorld);
      } else matrix.copy(mesh.matrixWorld);
      for (let t = 0; t + 2 < count; t += 3) {
        a.fromBufferAttribute(pos, index ? index.getX(t) : t).applyMatrix4(matrix);
        b.fromBufferAttribute(pos, index ? index.getX(t + 1) : t + 1).applyMatrix4(matrix);
        c.fromBufferAttribute(pos, index ? index.getX(t + 2) : t + 2).applyMatrix4(matrix);
        work += 1;
        if (Math.max(a.y, b.y, c.y) >= 0.7 && Math.min(a.y, b.y, c.y) <= 1.6) {
          const longest = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
          const steps = Math.min(120, Math.max(1, Math.ceil(longest / BLOCK_CELL)));
          for (let i = 0; i <= steps; i++) {
            for (let j = 0; j <= steps - i; j++) {
              p.copy(a).multiplyScalar(1 - (i + j) / steps).addScaledVector(b, i / steps).addScaledVector(c, j / steps);
              if (p.y < 0.7 || p.y > 1.6) continue;
              const xi = Math.floor((p.x + venue.halfX) / BLOCK_CELL);
              const zi = Math.floor((p.z - venue.zMin) / BLOCK_CELL);
              if (xi >= 0 && zi >= 0 && xi < cols && zi < rows) out[zi * cols + xi] = 1;
            }
            work += steps - i + 1;
            if (work > 3000) {
              work = 0;
              yield 'work';
            }
          }
        }
        if (work > 3000) {
          work = 0;
          yield 'work';
        }
      }
    }
  }
}

function readVisited(): VenueTheme[] {
  try {
    const raw = JSON.parse(localStorage.getItem(VISITED_KEY) ?? '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export class OpenWorld {
  private group = new THREE.Group();
  private terrain = new WorldTerrain();
  private fauna = new WorldFauna();
  readonly sky = new OpenWorldSky();
  readonly gps = new OpenWorldGps();
  readonly stalls: OpenWorldStallsAndLights;
  readonly attractions: OpenWorldAttractions;
  readonly chaos: OpenWorldChaos;
  readonly transit: OpenWorldTransit;
  readonly extras: OpenWorldExtras;
  readonly lore: OpenWorldLoreAndCoders;
  readonly soapbox: OpenWorldSoapbox;
  readonly atmosphere: OpenWorldAtmosphere;
  readonly urbanDetails: OpenWorldUrbanDetails;
  readonly vehicleFx: VehicleVisualFx;
  readonly ocean: OpenWorldOcean;
  readonly destructibles: OpenWorldDestructibles;
  readonly birds: OpenWorldBirds;
  readonly groundFx: OpenWorldGroundFx;
  readonly people: OpenWorldPeople;
  readonly traffic: OpenWorldTraffic;
  readonly wanted: OpenWorldWanted;
  readonly puddles: WeatherPuddles;
  private slots: Slot[];
  private job: { slot: Slot; steps: BuildSteps<void> } | null = null;
  private visited = new Set<VenueTheme>(['carondelet', ...readVisited()]);
  private current: VenueTheme | null = 'carondelet';
  private disposed = false;
  dry = false;
  activeMetroStationId: string | null = null;
  private boost = true;
  private frame = 0;
  private lastPlayerX = 0;
  private lastPlayerZ = 0;
  private readonly onDestructibleHit = (kind: DestructibleKind): void => {
    if (kind === 'hydrant') {
      this.wanted.addHeat(0.35, 'Hidrante destruido', { x: this.lastPlayerX, z: this.lastPlayerZ });
    }
  };
  private resolveReady: () => void = () => {};
  readonly spawnReady = new Promise<void>((resolve) => {
    this.resolveReady = resolve;
  });

  constructor(private deps: OpenWorldDeps) {
    this.slots = WORLD_VENUES.map((venue) => {
      const baseY = baseHeight(venue.x);
      const silhouette = createSilhouette(venue.silhouette);
      silhouette.position.set(venue.x, baseY - 0.5, venue.z);
      // Suppress duplicate procedural house at (160, 50) — OpenWorldLoreAndCoders renders the single grand Casa Museo facing the Basílica!
      if (venue.id === 'taller_guayasamin_1950') {
        silhouette.visible = false;
      }
      this.group.add(silhouette);
      return { venue, baseY, silhouette, mounted: null };
    });
    const walkable = (x: number, z: number, fromY: number) =>
      this.terrain.blockedByTree(x, z, 0.3) || this.waterAt(x, z) !== null ? null : this.standAt(x, z, fromY, 0.45);
    this.wanted = new OpenWorldWanted({
      shadowTex: deps.shadowTex,
      walkable,
      groundY: (x, z) => terrainHeight(x, z),
      onWantedChange: deps.onWantedChange,
      onBusted: deps.onBusted,
      onEscaped: deps.onEscaped,
      onRoadblockSmash: deps.onRoadblockSmash,
    });
    this.people = new OpenWorldPeople({
      shadowTex: deps.shadowTex,
      lowPower: LOW_POWER,
      onReward: deps.onPeopleReward,
      onChaos: (heat, reason) => this.wanted.addHeat(heat, reason),
      walkable,
    });
    this.traffic = new OpenWorldTraffic({
      groundY: (x, z) => terrainHeight(x, z),
      lowPower: LOW_POWER,
      onHorn: (x, z) => {
        this.people.notifyHorn(x, z);
        this.birds.startlePigeons(x, z);
        deps.onTrafficHorn?.(x, z);
      },
      onCrash: (heat, reason) => {
        this.wanted.addHeat(heat, reason);
      },
    });
    this.stalls = new OpenWorldStallsAndLights((x, z) => terrainHeight(x, z));
    this.attractions = new OpenWorldAttractions((x, z) => terrainHeight(x, z));
    this.chaos = new OpenWorldChaos((x, z) => terrainHeight(x, z));
    this.transit = new OpenWorldTransit((x, z) => terrainHeight(x, z));
    this.extras = new OpenWorldExtras((x, z) => terrainHeight(x, z));
    this.lore = new OpenWorldLoreAndCoders((x, z) => terrainHeight(x, z));
    this.soapbox = new OpenWorldSoapbox((x, z) => terrainHeight(x, z));
    this.atmosphere = new OpenWorldAtmosphere(deps.scene, deps.renderer);
    this.urbanDetails = new OpenWorldUrbanDetails(deps.scene);
    this.vehicleFx = new VehicleVisualFx(deps.scene);
    this.ocean = new OpenWorldOcean();
    this.terrain.setSeaMaterial(this.ocean.material);
    this.destructibles = new OpenWorldDestructibles(deps.scene);
    this.birds = new OpenWorldBirds(deps.scene);
    this.groundFx = new OpenWorldGroundFx(deps.scene);
    this.puddles = new WeatherPuddles();
    this.group.add(this.sky.group, this.gps.group, this.stalls.group, this.attractions.group, this.chaos.group, this.transit.group, this.extras.group, this.lore.group, this.soapbox.group, this.puddles.group, this.terrain.group, this.fauna.group, this.people.group, this.traffic.group, this.wanted.group);
    deps.scene.add(this.group);
    cancelVenueLandmark();
  }

  get roadMesh(): THREE.Mesh | null {
    return this.terrain.roadMesh;
  }

  get spawnY(): number {
    return baseHeight(0);
  }

  update(
    dt: number,
    elapsed: number,
    player: THREE.Vector3,
    playerYaw = 0,
    playerSpeed = 0,
    vx = 0,
    vz = 0,
    inMotorVehicle = false,
    raining = false,
  ): void {
    this.frame++;
    this.deps.plaza.setOpenWorld(player);
    this.terrain.update(player.x, player.z, this.boost ? BOOST_BUDGET_MS / 2 : FRAME_BUDGET_MS / 2, vx, vz, elapsed, raining);
    this.fauna.update(player.x, player.z, elapsed);

    const near: { slot: Slot; rank: number }[] = [];
    for (const slot of this.slots) {
      const d = rectDistance(player.x, player.z, slot.venue);
      if (slot.venue.id !== 'taller_guayasamin_1950' && d < (slot.mounted ? UNLOAD_DISTANCE : LOAD_DISTANCE)) {
        near.push({ slot, rank: slot.mounted ? d - KEEP_BONUS : d });
      }
      if (d === 0 && this.current !== slot.venue.id) this.arrive(slot.venue);
    }
    near.sort((a, b) => a.rank - b.rank);
    const wanted = near.slice(0, MAX_MOUNTED).map((n) => n.slot);

    for (const slot of this.slots) {
      const mounted = slot.mounted;
      if (!mounted) continue;
      if (wanted.includes(slot)) this.animate(slot, mounted, rectDistance(player.x, player.z, slot.venue), dt, elapsed, player);
      else this.unmount(slot);
    }

    if (this.boost) {
      // Mount all wanted nearby venues (Plaza Grande, Basílica, Panecillo, Hospital) within boost budget
      // before clearing the loading screen so zero low-poly silhouettes pop in late.
      const boostStart = performance.now();
      do {
        if (!this.job) {
          const next = wanted.find((slot) => !slot.mounted);
          if (!next) break;
          this.job = { slot: next, steps: this.mount(next) };
        }
        const before = this.job;
        this.runJob();
        // If the job is still waiting on async GLB/compileAsync, yield to the next frame
        if (this.job === before) break;
      } while (performance.now() - boostStart < BOOST_BUDGET_MS);
    } else {
      if (!this.job) {
        const next = wanted.find((slot) => !slot.mounted);
        if (next) this.job = { slot: next, steps: this.mount(next) };
      }
      this.runJob();
    }
    if (!this.boost) {
      this.people.update(dt, elapsed, player, playerYaw, inMotorVehicle, raining);
      this.traffic.update(dt, player, playerYaw, playerSpeed);
      this.wanted.update(dt, elapsed, player, playerYaw, playerSpeed);
      this.gps.update(player.x, player.y, player.z, elapsed, terrainHeight);
      this.attractions.update(dt, elapsed, player.x, player.z, vx, vz, this.deps.onStreetGoal);
      this.transit.update(dt, elapsed, player.x, player.z, playerSpeed, this.deps.onTollSmash, player.y);
      this.lore.update(dt, elapsed);
      this.birds.update(dt, elapsed, player.x, player.y, player.z, playerSpeed, false);
      this.lastPlayerX = player.x;
      this.lastPlayerZ = player.z;
      this.destructibles.update(dt, player.x, player.y, player.z, vx, vz, inMotorVehicle, this.onDestructibleHit);
    }
    if (this.boost && !this.job && !this.terrain.busy && wanted.every((slot) => slot.mounted !== null)) {
      this.boost = false;
      // Warm up all dynamic world layers once before revealing the scene so nothing pops in late
      this.people.update(0.016, elapsed, player, playerYaw, inMotorVehicle, raining);
      this.traffic.update(0.016, player, playerYaw, playerSpeed);
      this.wanted.update(0.016, elapsed, player, playerYaw, playerSpeed);
      this.gps.update(player.x, player.y, player.z, elapsed, terrainHeight);
      this.attractions.update(0.016, elapsed, player.x, player.z, vx, vz, this.deps.onStreetGoal);
      this.transit.update(0.016, elapsed, player.x, player.z, playerSpeed, this.deps.onTollSmash, player.y);
      this.lore.update(0.016, elapsed);
      this.birds.update(0.016, elapsed, player.x, player.y, player.z, playerSpeed, false);
      this.lastPlayerX = player.x;
      this.lastPlayerZ = player.z;
      this.destructibles.update(0.016, player.x, player.y, player.z, vx, vz, inMotorVehicle, this.onDestructibleHit);
      this.resolveReady();
    }
  }

  private runJob(): void {
    if (!this.job) return;
    const start = performance.now();
    const budget = this.boost ? BOOST_BUDGET_MS : FRAME_BUDGET_MS;
    do {
      const step = this.job.steps.next();
      if (step.done) {
        this.job = null;
        return;
      }
      if (step.value === 'wait') return;
    } while (performance.now() - start < budget);
  }

  private *mount(slot: Slot): BuildSteps<void> {
    const { venue, baseY } = slot;
    // Never mount the legacy duplicate procedural house at (160, 50) in Open World
    if (venue.id === 'taller_guayasamin_1950') return;
    const era = ERAS.find((e) => e.venue === venue.id);
    if (!era) return;
    const aniso = this.deps.renderer.capabilities.getMaxAnisotropy();
    const decor = this.deps.plaza.buildVenueDecor(era, aniso);
    const root = decor.group;
    yield 'work';
    const landmark = yield* mountVenueLandmarkSteps(venue.id, root, aniso);
    if (this.disposed) return;
    let holder = root.children.find((c) => c.name.startsWith('GLB_')) ?? null;
    const box = new THREE.Box3();
    const center = new THREE.Vector3();
    for (const child of [...root.children]) {
      if (child === holder) continue;
      box.setFromObject(child);
      box.getCenter(center);
      if (!child.visible || box.isEmpty() || Math.abs(center.x) > venue.halfX || center.z < Math.max(venue.zMin, -36) || center.z > venue.zMax) {
        root.remove(child);
      }
    }
    yield 'work';
    const cols = Math.ceil((venue.halfX * 2) / BLOCK_CELL);
    const blocked = new Uint8Array(cols * Math.ceil((venue.zMax - venue.zMin) / BLOCK_CELL));
    const walk = landmark?.walk ?? null;
    if (holder && !walk && box.setFromObject(holder).min.z < venue.zMin) {
      root.remove(holder);
      holder = null;
    }
    if (holder && walk) root.remove(holder);
    yield* rasterizeBlocked(root, venue, blocked, cols);
    if (this.disposed) return;
    const lights: THREE.Object3D[] = [];
    root.traverse((o) => {
      if ((o as THREE.Light).isLight) lights.push(o);
    });
    for (const light of lights) light.removeFromParent();
    const details = yield* batchStatic(root, root.children.filter((c) => c !== holder));
    if (this.disposed) return;
    if (holder && walk) root.add(holder);
    root.traverse((o) => {
      o.castShadow = false;
    });

    const floor = new THREE.Mesh(decor.floorGeometry, decor.floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 5);
    floor.receiveShadow = true;
    const curb = new THREE.Mesh(decor.curbGeometry, decor.curbMaterial);
    curb.position.set(0, -0.1, 5);
    curb.receiveShadow = true;
    root.add(floor, curb);
    root.position.set(venue.x, baseY, venue.z);
    root.updateMatrixWorld(true);

    const reveal = [floor, curb, ...details];
    if (holder) {
      const merged = holder.children.flatMap((c) => (c.children.length ? c.children : [c]));
      reveal.unshift(...merged);
    }
    const hidden = reveal.filter((o) => o.visible);

    this.deps.renderer.compile(root, this.deps.camera, this.deps.scene);
    if (this.disposed) return;

    if (!this.boost) {
      for (const o of hidden) o.visible = false;
    }
    this.group.add(root);
    let npcs: LandmarkNpcs | null = null;
    if (landmark && walk) {
      npcs = new LandmarkNpcs({
        walk: () => walk,
        range: NPC_RANGE,
        toWorld: (_venue, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(landmark.matrix),
      });
    }
    const mounted: Mounted = {
      root,
      decor,
      details,
      holder,
      walk,
      worldWalk: walk ? translateWalk(walk, venue.x, baseY, venue.z) : null,
      blocked,
      cols,
      npcs,
      decorVisible: true,
    };
    if (this.boost) {
      for (const o of hidden) o.visible = true;
      hidden.length = 0;
    } else {
      while (hidden.length) {
        for (const o of hidden.splice(0, REVEAL_PER_FRAME)) o.visible = true;
        yield 'wait';
      }
    }
    slot.silhouette.visible = false;
    slot.mounted = mounted;
  }

  private animate(slot: Slot, mounted: Mounted, distance: number, dt: number, elapsed: number, player: THREE.Vector3): void {
    const near = distance < (mounted.decorVisible ? HIDE_DISTANCE : SHOW_DISTANCE);
    if (near !== mounted.decorVisible) {
      mounted.decorVisible = near;
      for (const o of mounted.details) o.visible = near;
    }
    mounted.root.visible = true;
    slot.silhouette.visible = false;
    if (distance > 60) return;
    mounted.decor.animate(elapsed);
    local.set(player.x - slot.venue.x, player.y - slot.baseY, player.z - slot.venue.z);
    mounted.npcs?.update(slot.venue.id, dt, elapsed, local, mounted.root, this.deps.shadowTex, () => []);
  }

  private unmount(slot: Slot): void {
    const mounted = slot.mounted;
    if (!mounted) return;
    this.group.remove(mounted.root);
    for (const o of mounted.details) releaseGpuBuffers(o);
    if (mounted.holder) releaseGpuBuffers(mounted.holder);
    const npcGroup = mounted.root.getObjectByName('LandmarkNpcs');
    if (npcGroup) {
      disposeOwnedObject(npcGroup);
      npcGroup.removeFromParent();
    }
    for (const texture of mounted.decor.textures) {
      if (!isSharedTexture(texture)) texture.dispose();
    }
    slot.mounted = null;
    slot.silhouette.visible = true;
  }

  private arrive(venue: WorldVenue): void {
    this.current = venue.id;
    this.visited.add(venue.id);
    this.deps.onArrive(venue.name);
    try {
      localStorage.setItem(VISITED_KEY, JSON.stringify([...this.visited]));
    } catch {
      console.warn('[openWorld] Could not save visited venues');
    }
  }

  private slotAt(x: number, z: number, grow = 0): Slot | null {
    return this.slots.find((s) => rectDistance(x, z, s.venue, grow) === 0) ?? null;
  }

  standAt(x: number, z: number, fromY: number, reach: number): number | null {
    if (this.activeMetroStationId) {
      return this.transit.metroPlatformStandAt(this.activeMetroStationId, x, z);
    }
    if (x < WORLD_BOUNDS.minX || x > WORLD_BOUNDS.maxX || z < WORLD_BOUNDS.minZ || z > WORLD_BOUNDS.maxZ) return null;
    const slot = this.slotAt(x, z);
    const ground = terrainHeight(x, z);
    const sea = ground < 0.5;
    if (sea && (this.dry || !seaSwimmable(x, z))) return null;
    const seaFloor = Math.max(ground, SEA_LEVEL - SWIM_DEPTH);
    if (!slot) return sea ? seaFloor : ground;
    const { venue, baseY, mounted } = slot;
    const lx = x - venue.x;
    const lz = z - venue.z;
    const depth = venueWaterDepth(venue.id, lx, lz);
    if (this.dry && (depth > 0 || mounted?.worldWalk?.waterAt(x, z) != null)) return null;
    const floor = depth > 0 ? baseY + VENUE_SURFACE - depth : inPlaza(lx, lz) ? baseY : ground;
    const walk = mounted?.worldWalk;
    if (walk && walk.covers(x, z)) {
      const g = sampleWalkableWithSeamTolerance(walk, x, z, fromY, reach);
      if (g !== null) {
        if (walk.solidBetween(x, z, g + 0.35, g + 1.55)) return null;
        return g;
      }
      if (walk.solidBetween(x, z, fromY + 0.3, fromY + 1.55)) return null;
      const empty = walk.topAt(x, z) === -Infinity;
      if (!empty && (fromY > baseY + LANDMARK_STEP || !inPlaza(lx, lz))) return null;
    }
    if (mounted && fromY < baseY + 4.2) {
      const xi = Math.floor((lx + venue.halfX) / BLOCK_CELL);
      const zi = Math.floor((lz - venue.zMin) / BLOCK_CELL);
      if (mounted.blocked[zi * mounted.cols + xi]) return null;
    }
    const baseFloor = sea ? seaFloor : floor;
    const roof = this.terrain.rooftopAt(x, z, fromY);
    if (roof !== null) return Math.max(baseFloor, roof);
    return baseFloor;
  }

  waterAt(x: number, z: number): number | null {
    const slot = this.slotAt(x, z);
    if (slot) {
      const lake = slot.mounted?.worldWalk?.waterAt(x, z) ?? null;
      if (lake !== null) return lake;
      if (venueWaterDepth(slot.venue.id, x - slot.venue.x, z - slot.venue.z) > 0) return slot.baseY + VENUE_SURFACE;
    }
    return terrainHeight(x, z) < SEA_LEVEL ? SEA_LEVEL : null;
  }

  groundY(x: number, z: number, fromY: number): number {
    return safeLandmarkGroundY(
      this.walkAt(x, z),
      x,
      z,
      fromY,
      terrainHeight(x, z),
      (qx, qz, qy, r) => this.standAt(qx, qz, qy, r),
    );
  }

  /** True if the actor slipped below terrain or inside a hollow landmark shell (e.g. El Panecillo). */
  isTrappedAt(x: number, y: number, z: number): boolean {
    if (this.activeMetroStationId !== null) return false;
    return isTrappedInStructure(
      this.walkAt(x, z),
      x,
      y,
      z,
      terrainHeight(x, z),
      (qx, qz, qy, r) => this.standAt(qx, qz, qy, r),
    );
  }

  /** Returns a guaranteed walkable surface position if the player ever clips inside a structure. */
  rescuePosition(
    x: number,
    y: number,
    z: number,
    fallback: { x: number; y: number; z: number } | null,
  ): { x: number; y: number; z: number } {
    const walk = this.walkAt(x, z);
    if (walk && walk.covers(x, z)) {
      const top = walk.topAt(x, z);
      if (Number.isFinite(top) && top >= y - 0.5) {
        const landed = sampleWalkableWithSeamTolerance(walk, x, z, top + 0.5, 1.5);
        if (landed !== null) return { x, y: landed, z };
      }
    }
    if (fallback) return { ...fallback };
    const safeTerrain = terrainHeight(x, z);
    return { x, y: Math.max(safeTerrain, SEA_LEVEL + 0.5), z };
  }

  /** Suspends/resumes the entire open world without disposing GPU buffers or mounted landmarks. */
  setSuspended(suspended: boolean): void {
    this.group.visible = !suspended;
    this.urbanDetails.group.visible = !suspended;
    this.destructibles.group.visible = !suspended;
    this.birds.group.visible = !suspended;
    this.groundFx.group.visible = !suspended;
    this.puddles.group.visible = !suspended;
    this.vehicleFx.setVisible(!suspended);
    this.atmosphere.setSuspended(suspended);
    if (suspended) {
      this.deps.plaza.setOpenWorld(null);
    }
  }

  /** True if `(x, z)` is currently inside an active weather-driven puddle. */
  isInPuddle(x: number, z: number): boolean {
    return this.puddles.isInPuddle(x, z);
  }

  /** Syncs terrain PBR roughness & environment reflection with atmosphere wetness. */
  setTerrainWetness(wetness: number): void {
    this.terrain.setWetness(wetness);
  }

  /** Resets transient gameplay state on Reiniciar while keeping all 3D geometry warm in memory. */
  resetSession(): void {
    this.activeMetroStationId = null;
    this.wanted.clear();
    this.extras.cancelRace();
    this.soapbox.cancel();
    this.attractions.resetMonigotes();
    this.gps.clear();
    this.chaos.applySecretCode('5930');
    this.transit.resetSession();
    this.vehicleFx.reset();
    for (const slot of this.slots) {
      if (!slot.mounted) continue;
      slot.mounted.root.visible = true;
      slot.mounted.decorVisible = true;
      slot.silhouette.visible = false;
      for (const o of slot.mounted.details) o.visible = true;
    }
    this.setSuspended(false);
  }

  /** Returns a localized warning message if spawning or driving a vehicle is forbidden at (x, z, y). */
  isVehicleForbiddenAt(x: number, z: number, y: number): string | null {
    if (this.activeMetroStationId !== null || isNearMetroStation(x, z, 11.5)) {
      return 'NO SE PERMITEN VEHÍCULOS EN EL METRO DE QUITO';
    }
    if (this.lore.isInsideCasaMuseo(x, z)) {
      return 'NO SE PERMITEN VEHÍCULOS EN LA CASA MUSEO';
    }
    const walk = this.walkAt(x, z);
    if (walk && walk.covers(x, z) && walk.ceilingAbove(x, z, y) < Infinity) {
      return 'NO SE PERMITEN VEHÍCULOS DENTRO DE ESTA ESTRUCTURA';
    }
    return null;
  }

  move(px: number, pz: number, py: number, nx: number, nz: number, reach: number, airborne = false): { x: number; z: number } {
    const inMetro = this.activeMetroStationId !== null;
    const stepReach = inMetro ? 1.25 : reach;
    const free = (x: number, z: number): boolean => {
      if (inMetro) {
        const g = this.standAt(x, z, py, stepReach);
        if (g === null) return false;
        // Skip surface trees/buildings while underground inside the Metro tunnel/platform!
        return g - py <= stepReach + Math.hypot(x - px, z - pz) * 1.3;
      }
      const groundH = terrainHeight(x, z);
      const highGliding = airborne && py > groundH + 1.2;
      if (highGliding) {
        // When gliding/airborne above the ground, never get stopped by an invisible curb or roof step below,
        // but still block flying straight into solid landmark walls or hollow hills!
        if (this.terrain.blockedByTree(x, z, 0.3, py)) return false;
        const walk = this.walkAt(x, z);
        if (walk && walk.covers(x, z)) {
          if (walk.solidBetween(x, z, py + 0.15, py + 1.65)) return false;
          const top = walk.topAt(x, z);
          if (Number.isFinite(top) && py < top - 0.5 && walk.standAt(x, z, py, 0.5) === null && walk.ceilingAbove(x, z, py) === Infinity) {
            return false;
          }
        }
        return true;
      }
      const r = 0.3;
      for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        const g = this.standAt(x + dx, z + dz, py, stepReach);
        if (g === null) return false;
        if (g - py > stepReach + Math.hypot(x + dx - px, z + dz - pz) * 1.3) return false;
      }
      if (py < groundH + 7.5 && this.lore.blockedByCasaMuseoWall(x, z)) return false;
      return !this.terrain.blockedByTree(x, z, 0.3, py);
    };
    if (free(nx, nz)) return { x: nx, z: nz };
    if (free(nx, pz)) return { x: nx, z: pz };
    if (free(px, nz)) return { x: px, z: nz };
    if (
      !free(px, pz) &&
      this.standAt(nx, nz, py, stepReach) !== null &&
      !this.terrain.blockedByTree(nx, nz, 0.3, py) &&
      !this.lore.blockedByCasaMuseoWall(nx, nz)
    ) {
      return { x: nx, z: nz };
    }
    return { x: px, z: pz };
  }

  walkAt(x: number, z: number): LandmarkWalk | null {
    return this.slotAt(x, z, 20)?.mounted?.worldWalk ?? null;
  }

  cameraFloor(x: number, z: number): number {
    if (this.activeMetroStationId) {
      const floor = this.transit.metroPlatformStandAt(this.activeMetroStationId, x, z);
      return (floor ?? terrainHeight(x, z) - 8.65) + 0.55;
    }
    return terrainHeight(x, z) + 0.6;
  }

  regionAt(x: number, z: number): WorldRegion {
    let best = WORLD_VENUES[0];
    let bestD = Infinity;
    for (const v of WORLD_VENUES) {
      const d = (v.x - x) ** 2 + (v.z - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best.region;
  }

  fastTravel(id: VenueTheme, allowUnvisited = false): { x: number; y: number; z: number } | null {
    const slot = this.slots.find((s) => s.venue.id === id);
    if (!slot || (!allowUnvisited && !this.visited.has(id))) return null;
    this.current = id;
    this.visited.add(id);
    if (id === 'taller_guayasamin_1950') {
      const tx = CASA_MUSEO_POS.x;
      const tz = CASA_MUSEO_POS.z - 12;
      return { x: tx, y: terrainHeight(tx, tz), z: tz };
    }
    return { x: slot.venue.x, y: slot.baseY, z: slot.venue.z + 1.5 };
  }

  snapshot(x: number, z: number) {
    const slot = this.slotAt(x, z);
    return {
      venueId: slot?.venue.id ?? null,
      venueName: slot?.venue.name ?? null,
      visited: [...this.visited],
    };
  }

  stats() {
    return {
      mounted: this.slots.filter((s) => s.mounted).map((s) => s.venue.id),
      loading: this.job?.slot.venue.id ?? null,
      chunks: this.terrain.chunkCount,
      people: this.people.stats(),
    };
  }

  dispose(): void {
    this.disposed = true;
    this.job = null;
    this.resolveReady();
    for (const slot of this.slots) this.unmount(slot);
    this.sky.dispose();
    this.gps.dispose();
    this.stalls.dispose();
    this.attractions.dispose();
    this.chaos.dispose();
    this.transit.dispose();
    this.extras.dispose();
    this.lore.dispose();
    this.soapbox.dispose();
    this.atmosphere.dispose();
    this.urbanDetails.dispose();
    this.vehicleFx.dispose();
    this.ocean.dispose();
    this.destructibles.dispose();
    this.birds.dispose();
    this.groundFx.dispose();
    this.puddles.dispose();
    this.terrain.dispose();
    this.fauna.dispose();
    this.people.dispose();
    this.traffic.dispose();
    this.wanted.dispose();
    this.group.removeFromParent();
    this.deps.plaza.setOpenWorld(null);
  }
}
